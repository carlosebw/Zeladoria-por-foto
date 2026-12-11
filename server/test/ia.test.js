// Triagem: validação da resposta, nova tentativa e reserva por regra. Não chama o Gemini de verdade.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { validarTriagem } from '../ia/validar.js';
import { triarPorRegra } from '../ia/regra.js';
import { triar, CONFIANCA_MAX_SEM_FOTO } from '../ia/index.js';
import { anonimizarPorRegra } from '../ia/anonimizar.js';

const CHAVE = 'chave-falsa-de-teste-123';
const FOTO = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const fetchOriginal = globalThis.fetch;
const avisoOriginal = console.warn;
const BOA = { tipo: 'drenagem', prioridade: 'alta', justificativa: 'Boca de lobo obstruída com risco de alagamento.', confianca: 0.86, foto_valida: true, resumo: 'Boca de lobo obstruída com água na pista' };

function ligarIa(respostaFalsa) {
  process.env.IA_PROVEDOR = 'gemini';
  process.env.IA_API_KEY = CHAVE;
  process.env.IA_MODELO = 'gemini-3.5-flash-lite';
  globalThis.fetch = respostaFalsa;
}
const avisos = [];
console.warn = (m) => avisos.push(String(m));

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  delete process.env.IA_PROVEDOR;
  delete process.env.IA_API_KEY;
  delete process.env.IA_MODELO;
  delete process.env.IA_MODELO_RESERVA;
});
test.after(() => { console.warn = avisoOriginal; });

const resposta = (obj, status = 200) => new Response(
  JSON.stringify(status === 200
    ? { candidates: [{ content: { parts: [{ text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] }, finishReason: 'STOP' }] }
    : { error: { status: 'ERRO', message: `falhou para ${CHAVE}` } }),
  { status, headers: { 'Content-Type': 'application/json' } },
);
// Devolve as respostas na ordem e conta as chamadas.
function sequencia(...respostas) {
  const f = async () => respostas[Math.min(f.chamadas++, respostas.length - 1)]();
  f.chamadas = 0;
  return f;
}
const opcoes = { fotoBuffer: FOTO, mimeType: 'image/jpeg', descricao: 'Bueiro', esperaMs: 20 };

test('validação confere tipo, prioridade, justificativa, confianca e foto_valida', () => {
  const ok = (o) => validarTriagem(JSON.stringify(o)).valida;
  assert.equal(ok(BOA), true);
  assert.equal(ok({ ...BOA, tipo: 'asfalto' }), false);
  assert.equal(ok({ ...BOA, prioridade: 'urgente' }), false);
  assert.equal(ok({ ...BOA, justificativa: 'x'.repeat(201) }), false);
  assert.equal(ok({ ...BOA, justificativa: '  ' }), false);
  assert.equal(ok({ ...BOA, confianca: 1.2 }), false);
  assert.equal(ok({ ...BOA, confianca: '0.8' }), false);
  assert.equal(ok({ ...BOA, foto_valida: 'sim' }), false);
  assert.equal(validarTriagem('não é json').valida, false);
  assert.equal(ok({ ...BOA, resumo: '  ' }), false);
  assert.equal(ok({ ...BOA, resumo: undefined }), false);
  const longo = validarTriagem(JSON.stringify({ ...BOA, resumo: 'Boca de lobo totalmente obstruída por folhas e lixo, com água acumulando na pista e na calçada' })).triagem.resumo;
  assert.ok(longo.length <= 80, longo);
  assert.ok(longo.endsWith('…'));
  assert.equal(validarTriagem(JSON.stringify({ ...BOA, confianca: 0.8567 })).triagem.confianca, 0.86);
});

test('regra segue as palavras combinadas, com confiança 0,5 e sem rejeitar foto', () => {
  const tipo = (d) => triarPorRegra(d).tipo;
  assert.equal(tipo('Boca de lobo entupida'), 'drenagem');
  assert.equal(tipo('Bueiro sem tampa'), 'drenagem');
  assert.equal(tipo('Rua escura, lâmpada queimada'), 'iluminacao');
  assert.equal(tipo('Lajota solta no calçamento'), 'buraco');
  assert.equal(tipo('Entulho na esquina'), 'lixo');
  assert.equal(tipo('Roçada atrasada, mato alto'), 'poda');
  assert.equal(tipo('Terreno com mato alto na esquina'), 'poda');
  assert.equal(tipo('Sofá abandonado no meio do mato'), 'outros', 'mato sozinho não é poda');
  assert.equal(tipo('Placa com o nome da rua arrancada e jogada no mato'), 'outros');
  assert.equal(tipo('Placa de pare caída no cruzamento, risco de acidente'), 'outros');
  assert.equal(tipo('Placas de trânsito pichadas'), 'outros');
  assert.match(triarPorRegra('Placa de rua torta').justificativa, /placa de rua ou de trânsito/);
  assert.equal(tipo('Calçada quebrada'), 'calcada');
  assert.equal(tipo('Sacos de lixo na calçada'), 'lixo', 'calçada sozinha não vence lixo');
  assert.equal(tipo('Entulho em cima da calçada'), 'lixo');
  assert.equal(tipo('Deixaram um saco na calçada'), 'lixo');
  assert.equal(tipo('Buraco na calçada'), 'calcada');
  assert.equal(tipo('Banco da praça pichado'), 'outros');
  assert.equal(triarPorRegra('Rua alagada').prioridade, 'alta');
  const r = triarPorRegra('selfie');
  assert.deepEqual([r.modo, r.confianca, r.foto_valida], ['regra', 0.5, true]);
  const d = 'Boca de lobo entupida na esquina da escola, a água já invade a calçada e a pista da rua toda';
  assert.equal(triarPorRegra(d).resumo, d.slice(0, 80));
  assert.equal(triarPorRegra('  Poste   apagado ').resumo, 'Poste apagado');
});

test('sem chave usa regra, sem chamar a rede', async () => {
  globalThis.fetch = async () => { throw new Error('não deveria chamar'); };
  const r = await triar({ ...opcoes, descricao: 'Poste apagado' });
  assert.deepEqual([r.tipo, r.modo], ['iluminacao', 'regra']);
});

test('resposta válida do Gemini vira modo "ia" com confianca e foto_valida', async () => {
  ligarIa(sequencia(() => resposta(BOA)));
  assert.deepEqual(await triar(opcoes), { tipo: 'drenagem', prioridade: 'alta', justificativa: BOA.justificativa, modo: 'ia', confianca: 0.86, foto_valida: true, resumo: BOA.resumo, descricao_anonimizada: 'Bueiro' });
});

test('foto_valida false passa adiante para a rota recusar', async () => {
  ligarIa(sequencia(() => resposta({ ...BOA, tipo: 'outros', foto_valida: false })));
  const r = await triar(opcoes);
  assert.deepEqual([r.modo, r.foto_valida], ['ia', false]);
});

test('503 ou 429 na primeira chamada: espera e tenta mais uma vez', async () => {
  for (const status of [503, 429]) {
    const f = sequencia(() => resposta(null, status), () => resposta(BOA));
    ligarIa(f);
    const r = await triar(opcoes);
    assert.equal(r.modo, 'ia', `status ${status}`);
    assert.equal(f.chamadas, 2);
  }
});

test('503 duas vezes cai na regra, sem terceira tentativa', async () => {
  const f = sequencia(() => resposta(null, 503));
  ligarIa(f);
  assert.equal((await triar(opcoes)).modo, 'regra');
  assert.equal(f.chamadas, 2);
});

test('outros erros HTTP não repetem', async () => {
  const f = sequencia(() => resposta(null, 400));
  ligarIa(f);
  assert.equal((await triar(opcoes)).modo, 'regra');
  assert.equal(f.chamadas, 1);
});

test('a nova tentativa respeita o limite total', async () => {
  // Limite de 300 ms e espera de 1 s: não sobra tempo para repetir.
  const f = sequencia(() => resposta(null, 503), () => resposta(BOA));
  ligarIa(f);
  const t0 = Date.now();
  assert.equal((await triar({ ...opcoes, timeoutMs: 300, esperaMs: 1000 })).modo, 'regra');
  assert.equal(f.chamadas, 1);
  assert.ok(Date.now() - t0 < 1000);

  // Gemini que nunca responde: corta no limite.
  ligarIa((url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason))));
  const t1 = Date.now();
  assert.equal((await triar({ ...opcoes, timeoutMs: 200 })).modo, 'regra');
  assert.ok(Date.now() - t1 < 2000);
});

test('resposta inválida cai na regra e nenhum log mostra a chave', async () => {
  avisos.length = 0;
  ligarIa(sequencia(() => resposta({ ...BOA, tipo: 'asfalto' })));
  assert.equal((await triar(opcoes)).modo, 'regra');
  ligarIa(sequencia(() => resposta(null, 400)));
  assert.equal((await triar(opcoes)).modo, 'regra');
  ligarIa(sequencia(() => resposta(null, 503)));
  await triar(opcoes);
  assert.ok(avisos.length >= 3);
  assert.ok(avisos.every((a) => !a.includes(CHAVE)), 'a chave apareceu no log');
  assert.ok(avisos.some((a) => a.includes('[chave]')));
});

test('a chave vai só no cabeçalho e o schema pede os 5 campos', async () => {
  let pedido;
  ligarIa(async (url, op) => {
    pedido = { url: String(url), op };
    return resposta(BOA);
  });
  await triar(opcoes);
  assert.ok(!pedido.url.includes(CHAVE));
  assert.ok(pedido.url.includes('/models/gemini-3.5-flash-lite:generateContent'));
  assert.equal(pedido.op.headers['x-goog-api-key'], CHAVE);
  const corpo = JSON.parse(pedido.op.body);
  const s = corpo.generationConfig.responseSchema;
  assert.equal(corpo.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(s.required, ['tipo', 'prioridade', 'justificativa', 'confianca', 'foto_valida', 'resumo', 'descricao_anonimizada']);
  assert.equal(s.properties.resumo.type, 'STRING');
  assert.match(corpo.system_instruction.parts[0].text, /resumo.*até 80 caracteres/);
  assert.deepEqual(s.properties.tipo.enum, ['iluminacao', 'buraco', 'drenagem', 'lixo', 'poda', 'calcada', 'outros']);
  assert.deepEqual([s.properties.confianca.type, s.properties.foto_valida.type], ['NUMBER', 'BOOLEAN']);
  assert.equal(corpo.contents[0].parts[0].inline_data.mime_type, 'image/jpeg');
});

// Modelo reserva: depois do 503 (ou 429) duplo no principal, uma tentativa no reserva.
function porModelo(respostas) {
  const f = async (url) => {
    const modelo = /models\/([^:]+):/.exec(String(url))[1];
    f.chamadas.push(modelo);
    const fila = respostas[modelo] || [() => resposta(null, 500)];
    return fila[Math.min(f.chamadas.filter((m) => m === modelo).length - 1, fila.length - 1)]();
  };
  f.chamadas = [];
  return f;
}
const ligarComReserva = (f, reserva = 'gemini-3.1-flash-lite') => { ligarIa(f); process.env.IA_MODELO_RESERVA = reserva; };

test('503 duplo no principal: tenta uma vez o reserva e fica em modo "ia"', async () => {
  const f = porModelo({
    'gemini-3.5-flash-lite': [() => resposta(null, 503)],
    'gemini-3.1-flash-lite': [() => resposta(BOA)],
  });
  ligarComReserva(f);
  const r = await triar(opcoes);
  assert.equal(r.modo, 'ia');
  assert.deepEqual(f.chamadas, ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
});

test('429 duplo também passa para o reserva', async () => {
  const f = porModelo({ 'gemini-3.5-flash-lite': [() => resposta(null, 429)], 'gemini-3.1-flash-lite': [() => resposta(BOA)] });
  ligarComReserva(f);
  assert.equal((await triar(opcoes)).modo, 'ia');
  assert.equal(f.chamadas.at(-1), 'gemini-3.1-flash-lite');
});

test('reserva também sobrecarregado: uma tentativa só, depois regra', async () => {
  const f = porModelo({ 'gemini-3.5-flash-lite': [() => resposta(null, 503)], 'gemini-3.1-flash-lite': [() => resposta(null, 503)] });
  ligarComReserva(f);
  assert.equal((await triar(opcoes)).modo, 'regra');
  assert.deepEqual(f.chamadas, ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
});

test('sem reserva configurado, igual ao reserva do próprio principal ou erro que não é sobrecarga: não chama o reserva', async () => {
  let f = porModelo({ 'gemini-3.5-flash-lite': [() => resposta(null, 503)] });
  ligarIa(f);
  assert.equal((await triar(opcoes)).modo, 'regra');
  assert.equal(f.chamadas.length, 2);

  f = porModelo({ 'gemini-3.5-flash-lite': [() => resposta(null, 503)] });
  ligarComReserva(f, 'gemini-3.5-flash-lite');
  assert.equal((await triar(opcoes)).modo, 'regra');
  assert.equal(f.chamadas.length, 2);

  f = porModelo({ 'gemini-3.5-flash-lite': [() => resposta(null, 400)], 'gemini-3.1-flash-lite': [() => resposta(BOA)] });
  ligarComReserva(f);
  assert.equal((await triar(opcoes)).modo, 'regra');
  assert.deepEqual(f.chamadas, ['gemini-3.5-flash-lite']);
});

test('o reserva respeita o limite total', async () => {
  // Limite de 1 s com espera de 900 ms entre as tentativas do principal: não sobra tempo para o reserva.
  const f = porModelo({ 'gemini-3.5-flash-lite': [() => resposta(null, 503)], 'gemini-3.1-flash-lite': [() => resposta(BOA)] });
  ligarComReserva(f);
  const t0 = Date.now();
  assert.equal((await triar({ ...opcoes, timeoutMs: 1000, esperaMs: 900 })).modo, 'regra');
  assert.ok(!f.chamadas.includes('gemini-3.1-flash-lite'));
  assert.ok(Date.now() - t0 < 1500);
});
test('limpeza por regex troca telefone, e-mail, CPF e placas por [removido]', () => {
  const d = 'Ligue (47) 99999-8888 ou 4733334444, joao.silva@mail.com, CPF 123.456.789-09, carro ABC1D23 e ABC-1234 na rua 15';
  assert.equal(anonimizarPorRegra(d), 'Ligue [removido] ou [removido], [removido], CPF [removido], carro [removido] e [removido] na rua 15');
  assert.equal(anonimizarPorRegra('Buraco perto do CEP 89201-100'), 'Buraco perto do CEP 89201-100');
});

test('modo regra grava a descrição limpa e o resumo sem os dados', async () => {
  const r = await triar({ ...opcoes, descricao: 'Poste apagado, me liga 47 99999-8888' });
  assert.equal(r.descricao_anonimizada, 'Poste apagado, me liga [removido]');
  assert.equal(r.resumo, 'Poste apagado, me liga [removido]');
});

test('IA: usa descricao_anonimizada e ainda passa a regex por cima', async () => {
  ligarIa(sequencia(() => resposta({ ...BOA, descricao_anonimizada: 'Bueiro na frente da casa do [removido], placa ABC1D23' })));
  const r = await triar({ ...opcoes, descricao: 'Bueiro na frente da casa do Pedro, placa ABC1D23' });
  assert.equal(r.descricao_anonimizada, 'Bueiro na frente da casa do [removido], placa [removido]');
  // Sem o campo, limpa a original por regra.
  ligarIa(sequencia(() => resposta(BOA)));
  assert.equal((await triar({ ...opcoes, descricao: 'Bueiro, fone 47 3433-1234' })).descricao_anonimizada, 'Bueiro, fone [removido]');
});

test('sem foto: IA recebe só o texto e a confiança fica abaixo de 0,6', async () => {
  let corpo;
  ligarIa(async (url, init) => { corpo = JSON.parse(init.body); return resposta({ ...BOA, confianca: 0.95 }); });
  const r = await triar({ ...opcoes, fotoBuffer: null, mimeType: null });
  assert.equal(r.modo, 'ia');
  assert.equal(r.confianca, CONFIANCA_MAX_SEM_FOTO);
  assert.ok(r.confianca < 0.6);
  assert.equal(r.foto_valida, true);
  assert.match(r.justificativa, /sem foto/);
  assert.ok(!corpo.contents[0].parts.some((p) => p.inline_data), 'não deveria mandar imagem');
  assert.match(corpo.system_instruction.parts[0].text, /Nunca repita nomes, telefones, documentos ou placas no resumo nem na justificativa\./);
  delete process.env.IA_API_KEY;
  const regra = await triar({ ...opcoes, fotoBuffer: null, mimeType: null, descricao: 'Poste apagado' });
  assert.deepEqual([regra.modo, regra.confianca <= 0.6, regra.foto_valida], ['regra', true, true]);
});
