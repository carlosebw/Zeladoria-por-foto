// Testes da seção 6 do ETAPAS.md para ocorrências. Usam um arquivo temporário, não o data/.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const pasta = mkdtempSync(path.join(tmpdir(), 'zel-test-'));
const ARQ = path.join(pasta, 'ocorrencias.json');
process.env.OCORRENCIAS_ARQUIVO = ARQ;
const { criarApp } = await import('../app.js');

let base;
let servidor;
before(async () => {
  servidor = criarApp().listen(0);
  await once(servidor, 'listening');
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});
after(() => {
  servidor.close();
  rmSync(pasta, { recursive: true, force: true });
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60)]);
const CONTRATO = '83169623000110-2-000088/2026';

function formulario(campos = {}) {
  const c = { foto: JPEG, mime: 'image/jpeg', descricao: 'Lixo acumulado na praça', bairro: 'Centro', endereco: 'Rua do Príncipe, 100', ...campos };
  const f = new FormData();
  if (c.foto) f.append('foto', new Blob([c.foto], { type: c.mime }), 'foto.jpg');
  for (const k of ['descricao', 'bairro', 'endereco']) if (c[k] !== null) f.append(k, c[k]);
  return f;
}
const criar = (campos) => fetch(`${base}/ocorrencias`, { method: 'POST', body: formulario(campos) });
const patch = (id, body) => fetch(`${base}/ocorrencias/${id}`, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

let media; // { id, protocolo }
let alta;

test('POST cria a ocorrência com protocolo ZEL- e 8 caracteres', async () => {
  const r = await criar();
  assert.equal(r.status, 201);
  media = await r.json();
  assert.deepEqual(Object.keys(media).sort(), ['id', 'protocolo']);
  assert.match(media.protocolo, /^ZEL-[A-Z2-9]{8}$/);

  alta = await (await criar({ descricao: 'Rua alagada depois da chuva, carros parados' })).json();
  assert.notEqual(alta.protocolo, media.protocolo);
});

test('POST recusa envio inválido', async () => {
  assert.equal((await criar({ foto: Buffer.from('não sou imagem'), mime: 'image/jpeg' })).status, 400);
  assert.equal((await criar({ foto: Buffer.from('texto'), mime: 'text/plain' })).status, 400);
  assert.equal((await criar({ foto: null })).status, 400);
  assert.equal((await criar({ descricao: 'x'.repeat(281) })).status, 400);
  assert.equal((await criar({ bairro: null })).status, 400);
  const r = await criar({ foto: Buffer.concat([JPEG, Buffer.alloc(8 * 1024 * 1024)]) });
  assert.equal(r.status, 413);
  assert.ok((await r.json()).erro);
});

test('ocorrência gravada no formato da seção 4, com triagem por regra', async () => {
  const o = await (await fetch(`${base}/ocorrencias/${alta.id}`)).json();
  assert.deepEqual(Object.keys(o), [
    'id', 'protocolo', 'criada_em', 'atualizada_em', 'foto', 'descricao', 'bairro', 'endereco',
    'status', 'ia', 'tipo', 'prioridade', 'contrato_id', 'status_contrato',
  ]);
  assert.match(o.criada_em, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
  assert.match(o.foto, /^data:image\/jpeg;base64,/);
  assert.equal(o.status, 'recebida');
  assert.deepEqual([o.ia.tipo, o.ia.prioridade, o.ia.modo], ['drenagem', 'alta', 'regra']);
  assert.deepEqual([o.tipo, o.prioridade, o.contrato_id, o.status_contrato], [null, null, null, null]);
});

test('consulta por protocolo devolve só protocolo, status e atualizada_em', async () => {
  const r = await fetch(`${base}/protocolos/${media.protocolo.toLowerCase()}`);
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(await r.json()).sort(), ['atualizada_em', 'protocolo', 'status']);
  assert.equal((await fetch(`${base}/protocolos/ZEL-AAAAAAAA`)).status, 404);
  assert.equal((await fetch(`${base}/protocolos/qualquer-coisa`)).status, 404);
});

test('lista ordenada por prioridade (fiscal ou IA) e depois por data', async () => {
  let lista = await (await fetch(`${base}/ocorrencias`)).json();
  assert.deepEqual(lista.map((o) => o.id), [alta.id, media.id]);
  await patch(media.id, { prioridade: 'alta' }); // agora as duas são alta: vale a mais antiga
  lista = await (await fetch(`${base}/ocorrencias`)).json();
  assert.deepEqual(lista.map((o) => o.id), [media.id, alta.id]);
});

test('PATCH recusa valores fora das listas e campos não permitidos', async () => {
  for (const body of [
    { tipo: 'asfalto' }, { prioridade: 'urgente' }, { status: 'cancelada' },
    { contrato_id: 'nao-existe' }, { status_contrato: 'talvez' }, { status_contrato: 'encontrado' },
    { contrato_id: CONTRATO, status_contrato: 'nao_encontrado_no_pncp' },
    { ia: { tipo: 'lixo' } }, {},
  ]) {
    const r = await patch(alta.id, body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok((await r.json()).erro);
  }
  assert.equal((await patch(9999, { status: 'resolvida' })).status, 404);
});

test('PATCH grava a decisão do fiscal e nunca muda o campo ia', async () => {
  const antes = await (await fetch(`${base}/ocorrencias/${alta.id}`)).json();

  let o = await (await patch(alta.id, { tipo: 'drenagem', prioridade: 'alta', contrato_id: CONTRATO, status: 'encaminhada' })).json();
  assert.deepEqual([o.tipo, o.contrato_id, o.status_contrato, o.status], ['drenagem', CONTRATO, 'encontrado', 'encaminhada']);
  assert.deepEqual(o.ia, antes.ia);

  o = await (await patch(alta.id, { status_contrato: 'nao_encontrado_no_pncp' })).json();
  assert.deepEqual([o.contrato_id, o.status_contrato], [null, 'nao_encontrado_no_pncp']);
  assert.deepEqual(o.ia, antes.ia);

  const cidadao = await (await fetch(`${base}/protocolos/${alta.protocolo}`)).json();
  assert.equal(cidadao.status, 'encaminhada');
});

test('arquivo em disco é JSON válido e sem temporários sobrando', () => {
  const j = JSON.parse(readFileSync(ARQ, 'utf8'));
  assert.equal(j.ocorrencias.length, 2);
  assert.equal(j.proximo_id, 3);
  assert.deepEqual(readdirSync(pasta), ['ocorrencias.json']);
});

test('gravações simultâneas não se perdem', async () => {
  const respostas = await Promise.all(Array.from({ length: 10 }, () => criar()));
  assert.ok(respostas.every((r) => r.status === 201));
  const j = JSON.parse(readFileSync(ARQ, 'utf8'));
  assert.equal(j.ocorrencias.length, 12);
  assert.equal(new Set(j.ocorrencias.map((o) => o.protocolo)).size, 12);
});
