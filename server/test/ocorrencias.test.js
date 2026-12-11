// Testes da seção 6 do ETAPAS.md para ocorrências. Usam um arquivo temporário, não o data/.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pastaTemporaria, subirApp } from './ajuda.js';

const tmp = pastaTemporaria();
const pasta = tmp.pasta;
const ARQ = process.env.OCORRENCIAS_ARQUIVO;
delete process.env.IA_API_KEY; // aqui a triagem é sempre por regra

let base;
let comLogin;
let app;
before(async () => {
  // Limite de envios alto: estes testes criam muitas ocorrências do mesmo IP.
  app = await subirApp({ limiteEnvios: { max: 1000, janelaMs: 60_000 } });
  ({ base, comLogin } = app);
});
after(async () => {
  await app.fechar();
  tmp.apagar();
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60)]);
const CONTRATO = '83169623000110-2-000088/2026';
const VERSAO = 'v1-2026-12-11';

function formulario(campos = {}) {
  const c = {
    foto: JPEG, mime: 'image/jpeg', descricao: 'Lixo acumulado na praça', bairro: 'Centro',
    endereco: 'Rua do Príncipe, 100', consentimento_versao: VERSAO, municipio_ibge: '4209102', ...campos,
  };
  const f = new FormData();
  if (c.foto) f.append('foto', new Blob([c.foto], { type: c.mime }), 'foto.jpg');
  for (const k of ['descricao', 'bairro', 'endereco', 'consentimento_versao', 'municipio_ibge', 'lat', 'lng', 'precisao_m']) {
    if (c[k] !== undefined && c[k] !== null) f.append(k, String(c[k]));
  }
  return f;
}
const criar = (campos) => fetch(`${base}/ocorrencias`, { method: 'POST', body: formulario(campos) });
const criarJson = async (campos) => (await criar(campos)).json();
const obter = async (id) => (await comLogin(`/ocorrencias/${id}`)).json();
const patch = (id, body) => comLogin(`/ocorrencias/${id}`, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

let media; // { id, protocolo }
let alta;

test('POST cria a ocorrência com protocolo ZEL- e confirmacao false', async () => {
  const r = await criar();
  assert.equal(r.status, 201);
  media = await r.json();
  assert.deepEqual(Object.keys(media), ['id', 'protocolo', 'confirmacao']);
  assert.match(media.protocolo, /^ZEL-[A-Z2-9]{8}$/);
  assert.equal(media.confirmacao, false);

  alta = await criarJson({ descricao: 'Rua alagada depois da chuva, carros parados', endereco: null });
  assert.notEqual(alta.protocolo, media.protocolo);
});

test('POST recusa envio inválido com 400 ou 413', async () => {
  const casos = [
    [{ foto: Buffer.from('não sou imagem') }, 400],
    [{ foto: Buffer.from('texto'), mime: 'text/plain' }, 400],
    [{ descricao: 'x'.repeat(281) }, 400],
    [{ bairro: null }, 400],
    [{ consentimento_versao: null }, 400],
    [{ lat: -26.3, lng: -48.8 }, 400], // falta precisao_m
    [{ lat: 'abc', lng: -48.8, precisao_m: 10 }, 400],
    [{ lat: -26.3, lng: 200, precisao_m: 10 }, 400],
    [{ foto: Buffer.concat([JPEG, Buffer.alloc(8 * 1024 * 1024)]) }, 413],
  ];
  for (const [campos, status] of casos) {
    const r = await criar(campos);
    assert.equal(r.status, status, JSON.stringify(Object.keys(campos)));
    assert.ok((await r.json()).erro);
  }
});

test('ocorrência gravada no formato da seção 4', async () => {
  const o = await obter(alta.id);
  assert.deepEqual(Object.keys(o), [
    'id', 'protocolo', 'municipio_ibge', 'criada_em', 'atualizada_em', 'foto', 'descricao', 'bairro', 'endereco',
    'localizacao', 'status', 'ia', 'tipo', 'prioridade', 'contrato_id', 'status_contrato',
    'confirmacoes', 'historico', 'consentimento',
  ]);
  assert.match(o.criada_em, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
  assert.match(o.foto, /^data:image\/jpeg;base64,/);
  assert.equal(o.endereco, '');
  assert.equal(o.localizacao, null);
  assert.equal(o.status, 'recebida');
  assert.deepEqual(o.ia, {
    tipo: 'drenagem', prioridade: 'alta',
    justificativa: 'Classificado por regra: a descrição indica risco, alagamento ou via bloqueada.',
    modo: 'regra', confianca: 0.5, resumo: 'Rua alagada depois da chuva, carros parados',
  });
  assert.deepEqual([o.tipo, o.prioridade, o.contrato_id, o.status_contrato, o.confirmacoes], [null, null, null, null, 0]);
  assert.deepEqual(o.historico, [{ status: 'recebida', em: o.criada_em }]);
  assert.deepEqual(o.consentimento, { versao: VERSAO, em: o.criada_em });
});

test('localização opcional é gravada quando vem completa', async () => {
  const r = await criarJson({ descricao: 'Poste apagado', bairro: 'América', lat: '-26.30441', lng: '-48.84612', precisao_m: '12' });
  const o = await obter(r.id);
  assert.deepEqual(o.localizacao, { lat: -26.30441, lng: -48.84612, precisao_m: 12 });
});

test('modo regra nunca rejeita a foto', async () => {
  const r = await criar({ descricao: 'selfie na praia', bairro: 'Glória' });
  assert.equal(r.status, 201);
});

test('consulta por protocolo devolve só o que o cidadão vê', async () => {
  const r = await fetch(`${base}/protocolos/${media.protocolo.toLowerCase()}`);
  assert.equal(r.status, 200);
  const p = await r.json();
  assert.deepEqual(Object.keys(p), ['protocolo', 'status', 'criada_em', 'atualizada_em', 'historico', 'confirmacoes']);
  assert.equal((await fetch(`${base}/protocolos/ZEL-AAAAAAAA`)).status, 404);
  assert.equal((await fetch(`${base}/protocolos/qualquer-coisa`)).status, 404);
});

test('duplicata: mesmo tipo e bairro (sem acento e maiúsculas) soma confirmação', async () => {
  const r = await criar({ descricao: 'Bueiro entupido, rua alagada', bairro: '  centro ', foto: Buffer.concat([JPEG, Buffer.from('outra')]) });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { id: alta.id, protocolo: alta.protocolo, confirmacao: true });
  const o = await obter(alta.id);
  assert.equal(o.confirmacoes, 1);
  assert.match(o.foto, /^data:image\/jpeg;base64,/);
  assert.ok(!o.foto.includes(Buffer.from('outra').toString('base64')), 'a foto nova não deve ser gravada');
  const p = await (await fetch(`${base}/protocolos/${alta.protocolo}`)).json();
  assert.equal(p.confirmacoes, 1);
});

test('duplicata: com as duas localizações vale só a distância de até 150 m', async () => {
  // O poste do teste de localização fica no bairro América, em -26.30441, -48.84612.
  const perto = await criarJson({ descricao: 'Poste apagado na esquina', bairro: 'Bucarein', lat: '-26.30500', lng: '-48.84612', precisao_m: '10' });
  assert.equal(perto.confirmacao, true, '~65 m: conta mesmo em outro bairro');
  const longeMesmoBairro = await criarJson({ descricao: 'Poste apagado', bairro: 'América', lat: '-26.32000', lng: '-48.84612', precisao_m: '10' });
  assert.equal(longeMesmoBairro.confirmacao, false, '~1,7 km: não conta, mesmo no mesmo bairro');
});

test('duplicata: sem localização em uma delas, vale o bairro', async () => {
  // O poste novo (longeMesmoBairro) e o original ficam no América. Sem GPS, o bairro decide.
  const semGps = await criarJson({ descricao: 'Lâmpada do poste queimada', bairro: 'AMERICA' });
  assert.equal(semGps.confirmacao, true);
  const outroBairro = await criarJson({ descricao: 'Poste apagado', bairro: 'Bucarein' });
  assert.equal(outroBairro.confirmacao, false);
});

test('duplicata: outro tipo e tipo "outros" não contam', async () => {
  const outroTipo = await criarJson({ descricao: 'Galho caído', bairro: 'Centro' });
  assert.equal(outroTipo.confirmacao, false);
  const outroTipo2 = await criarJson({ descricao: 'Calçada quebrada', bairro: 'Centro' });
  assert.equal(outroTipo2.confirmacao, false);
  const outros = await criarJson({ descricao: 'Banco quebrado na praça', bairro: 'Centro' });
  const outros2 = await criarJson({ descricao: 'Banco quebrado na praça', bairro: 'Centro' });
  assert.equal(outros2.confirmacao, false, 'tipo outros nunca é duplicata');
  assert.notEqual(outros.id, outros2.id);
});

test('duplicata: ocorrência resolvida não recebe confirmação', async () => {
  const lixo = await criarJson({ descricao: 'Entulho na calçada da escola', bairro: 'Saguaçu' });
  await patch(lixo.id, { status: 'resolvida' });
  const nova = await criarJson({ descricao: 'Entulho na rua', bairro: 'Saguaçu' });
  assert.equal(nova.confirmacao, false);
});

test('lista ordenada por prioridade (fiscal ou IA) e depois por data', async () => {
  let lista = await (await comLogin('/ocorrencias')).json();
  assert.equal(lista[0].id, alta.id);
  await patch(media.id, { prioridade: 'alta' }); // duas alta: vale a mais antiga
  lista = await (await comLogin('/ocorrencias')).json();
  assert.deepEqual(lista.slice(0, 2).map((o) => o.id), [media.id, alta.id]);
});

test('PATCH recusa valores fora das listas e campos não permitidos', async () => {
  for (const body of [
    { tipo: 'asfalto' }, { prioridade: 'urgente' }, { status: 'cancelada' },
    { contrato_id: 'nao-existe' }, { status_contrato: 'talvez' }, { status_contrato: 'encontrado' },
    { contrato_id: CONTRATO, status_contrato: 'nao_encontrado_no_pncp' },
    { ia: { tipo: 'lixo' } }, { historico: [] }, { confirmacoes: 9 }, {},
  ]) {
    const r = await patch(alta.id, body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok((await r.json()).erro);
  }
  assert.equal((await patch(9999, { status: 'resolvida' })).status, 404);
});

test('PATCH grava a decisão do fiscal, nunca muda ia e o histórico só cresce', async () => {
  const antes = await obter(alta.id);

  let o = await (await patch(alta.id, { tipo: 'drenagem', prioridade: 'alta', contrato_id: CONTRATO, status: 'encaminhada' })).json();
  assert.deepEqual([o.tipo, o.contrato_id, o.status_contrato, o.status], ['drenagem', CONTRATO, 'encontrado', 'encaminhada']);
  assert.deepEqual(o.ia, antes.ia);
  assert.deepEqual(o.historico.map((h) => h.status), ['recebida', 'encaminhada']);

  o = await (await patch(alta.id, { status: 'encaminhada', status_contrato: 'nao_encontrado_no_pncp' })).json();
  assert.deepEqual([o.contrato_id, o.status_contrato], [null, 'nao_encontrado_no_pncp']);
  assert.equal(o.historico.length, 2, 'mesmo status não cria passo novo');

  o = await (await patch(alta.id, { status: 'resolvida' })).json();
  assert.deepEqual(o.historico.map((h) => h.status), ['recebida', 'encaminhada', 'resolvida']);
  assert.deepEqual(o.historico.slice(0, 2), (await obter(alta.id)).historico.slice(0, 2));
  assert.deepEqual(o.ia, antes.ia);

  const cidadao = await (await fetch(`${base}/protocolos/${alta.protocolo}`)).json();
  assert.equal(cidadao.status, 'resolvida');
  assert.deepEqual(cidadao.historico, o.historico);
});

test('arquivo em disco é JSON válido e sem temporários sobrando', () => {
  const j = JSON.parse(readFileSync(ARQ, 'utf8'));
  assert.equal(j.ocorrencias.length, j.proximo_id - 1);
  assert.deepEqual(readdirSync(pasta).sort(), ['ocorrencias.json', 'usuarios.json']);
});

test('gravações simultâneas não se perdem', async () => {
  const antes = JSON.parse(readFileSync(ARQ, 'utf8')).ocorrencias.length;
  const respostas = await Promise.all(
    Array.from({ length: 10 }, (_, i) => criar({ descricao: 'Lixo acumulado', bairro: `Bairro Teste ${i}` })),
  );
  assert.ok(respostas.every((r) => r.status === 201));
  const j = JSON.parse(readFileSync(ARQ, 'utf8'));
  assert.equal(j.ocorrencias.length, antes + 10);
  assert.equal(new Set(j.ocorrencias.map((o) => o.protocolo)).size, j.ocorrencias.length);
});

test('foto_valida false da IA devolve 422 foto_invalida e não grava nada', async () => {
  const fetchReal = globalThis.fetch;
  const avisoReal = console.warn;
  process.env.IA_PROVEDOR = 'gemini';
  process.env.IA_API_KEY = 'chave-falsa';
  console.warn = () => {};
  globalThis.fetch = (url, opcoes) => (String(url).includes('generativelanguage')
    ? Promise.resolve(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      tipo: 'outros', prioridade: 'baixa', justificativa: 'A foto mostra um prato de comida, não um problema urbano.',
      confianca: 0.95, foto_valida: false, resumo: 'Foto de prato de comida, sem problema urbano',
    }) }] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    : fetchReal(url, opcoes));
  try {
    const antes = JSON.parse(readFileSync(ARQ, 'utf8')).ocorrencias.length;
    const r = await criar({ descricao: 'Buraco na rua', bairro: 'Iririú' });
    assert.equal(r.status, 422);
    const corpo = await r.json();
    assert.equal(corpo.codigo, 'foto_invalida');
    assert.ok(corpo.erro);
    assert.equal(JSON.parse(readFileSync(ARQ, 'utf8')).ocorrencias.length, antes);
  } finally {
    globalThis.fetch = fetchReal;
    console.warn = avisoReal;
    delete process.env.IA_PROVEDOR;
    delete process.env.IA_API_KEY;
  }
});

test('envio sem foto: 201, foto null, confiança para revisar e duplicata com foto completa', async () => {
  const r = await criar({ foto: null, descricao: 'Boca de lobo entupida na frente da padaria', bairro: 'Pirabeiraba' });
  assert.equal(r.status, 201);
  const { id, protocolo } = await r.json();
  const o = await obter(id);
  assert.equal(o.foto, null);
  assert.ok(o.ia.confianca < 0.6);
  assert.equal(o.ia.tipo, 'drenagem');
  const dup = await criar({ descricao: 'Bueiro entupido', bairro: 'pirabeiraba' });
  assert.deepEqual(await dup.json(), { id, protocolo, confirmacao: true });
  const depois = await obter(id);
  assert.equal(depois.confirmacoes, 1);
  assert.match(depois.foto, /^data:image\/jpeg;base64,/, 'a confirmação com foto completa o registro');
});

test('descrição gravada sem telefone, e-mail, CPF nem placa', async () => {
  const r = await criarJson({ descricao: 'Lixo na calçada. Falar com 47 98888-7777 ou ana@x.com, CPF 12345678909, carro BRA2E19', bairro: 'Vila Nova' });
  const o = await obter(r.id);
  assert.equal(o.descricao, 'Lixo na calçada. Falar com [removido] ou [removido], CPF [removido], carro [removido]');
  assert.ok(!o.ia.resumo.includes('98888'));
  assert.equal(o.ia.tipo, 'lixo');
});

test('retenção: resolvida há mais de 90 dias perde foto, descrição e localização', async () => {
  const { aplicarRetencao, TEXTO_ELIMINADO, EVENTO_RETENCAO } = await import('../dados/ocorrencias.js');
  const r = await criarJson({ descricao: 'Galho caído, fone 47 3433-1234', bairro: 'Itaum', lat: '-26.33', lng: '-48.85', precisao_m: '9' });
  const aberta = await criarJson({ descricao: 'Galho caído na rua', bairro: 'Floresta' });
  assert.equal((await patch(r.id, { status: 'resolvida' })).status, 200);
  const somar = (d) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
  assert.equal(await aplicarRetencao(somar(90)), 0, 'com 90 dias ainda não apaga');
  assert.ok(await aplicarRetencao(somar(91)) >= 1);
  const o = await obter(r.id);
  assert.deepEqual([o.foto, o.descricao, o.endereco, o.localizacao], [null, TEXTO_ELIMINADO, '', null]);
  assert.deepEqual([o.ia.tipo, o.bairro, o.status], ['poda', 'Itaum', 'resolvida']);
  assert.ok(o.eliminado_em);
  assert.deepEqual(o.historico.at(-1), { status: 'resolvida', em: o.eliminado_em, evento: EVENTO_RETENCAO });
  assert.match((await obter(aberta.id)).foto, /^data:image/, 'aberta não é tocada');
  assert.equal(await aplicarRetencao(somar(200)), 0, 'não repete');
});

test('localização fora do município: 422 fora_do_municipio; sem localização não confere', async () => {
  const r = await criar({ descricao: 'Poste apagado', bairro: 'Centro', lat: '-26.9194', lng: '-49.0661', precisao_m: '10' }); // centro de Blumenau
  assert.equal(r.status, 422);
  assert.deepEqual(await r.json(), { erro: 'Essa localização fica fora de Joinville. Confira a cidade escolhida.', codigo: 'fora_do_municipio' });
  const blu = await criar({ descricao: 'Poste apagado', bairro: 'Centro', lat: '-26.9194', lng: '-49.0661', precisao_m: '10', municipio_ibge: '4202404' });
  assert.equal(blu.status, 201);
  assert.equal((await criar({ descricao: 'Poste apagado', bairro: 'Velha', municipio_ibge: '4202404' })).status, 201);
});
