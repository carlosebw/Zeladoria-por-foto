// Triagem: validação da resposta e reserva por regra. Não chama o Gemini de verdade.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { validarTriagem } from '../ia/validar.js';
import { triarPorRegra } from '../ia/regra.js';
import { triar } from '../ia/index.js';

const CHAVE = 'chave-falsa-de-teste-123';
const FOTO = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const fetchOriginal = globalThis.fetch;
const avisoOriginal = console.warn;

function ligarIa(respostaFalsa) {
  process.env.IA_PROVEDOR = 'gemini';
  process.env.IA_API_KEY = CHAVE;
  process.env.IA_MODELO = 'gemini-2.5-flash';
  globalThis.fetch = respostaFalsa;
}
const avisos = [];
console.warn = (m) => avisos.push(String(m));

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  delete process.env.IA_PROVEDOR;
  delete process.env.IA_API_KEY;
  delete process.env.IA_MODELO;
});
test.after(() => { console.warn = avisoOriginal; });

const gemini = (texto, status = 200) => async () => new Response(
  JSON.stringify(status === 200
    ? { candidates: [{ content: { parts: [{ text: texto }] }, finishReason: 'STOP' }] }
    : { error: { status: 'INVALID_ARGUMENT', message: `API key not valid: ${CHAVE}` } }),
  { status, headers: { 'Content-Type': 'application/json' } },
);

test('validação aceita só valores das listas e justificativa até 200', () => {
  assert.equal(validarTriagem('{"tipo":"drenagem","prioridade":"alta","justificativa":"ok"}').valida, true);
  assert.equal(validarTriagem('{"tipo":"asfalto","prioridade":"alta","justificativa":"ok"}').valida, false);
  assert.equal(validarTriagem('{"tipo":"lixo","prioridade":"urgente","justificativa":"ok"}').valida, false);
  assert.equal(validarTriagem(JSON.stringify({ tipo: 'lixo', prioridade: 'baixa', justificativa: 'x'.repeat(201) })).valida, false);
  assert.equal(validarTriagem('{"tipo":"lixo","prioridade":"baixa","justificativa":"  "}').valida, false);
  assert.equal(validarTriagem('não é json').valida, false);
});

test('regra segue as palavras combinadas', () => {
  const tipo = (d) => triarPorRegra(d).tipo;
  assert.equal(tipo('Boca de lobo entupida'), 'drenagem');
  assert.equal(tipo('Bueiro sem tampa'), 'drenagem');
  assert.equal(tipo('Rua escura, lâmpada queimada'), 'iluminacao');
  assert.equal(tipo('Lajota solta no calçamento'), 'buraco');
  assert.equal(tipo('Entulho na esquina'), 'lixo');
  assert.equal(tipo('Roçada atrasada, mato alto'), 'poda');
  assert.equal(tipo('Calçada quebrada'), 'calcada');
  assert.equal(tipo('Banco da praça pichado'), 'outros');
  assert.equal(triarPorRegra('Rua alagada').prioridade, 'alta');
});

test('sem chave usa regra, sem chamar a rede', async () => {
  globalThis.fetch = async () => { throw new Error('não deveria chamar'); };
  const r = await triar({ fotoBuffer: FOTO, mimeType: 'image/jpeg', descricao: 'Poste apagado' });
  assert.deepEqual([r.tipo, r.modo], ['iluminacao', 'regra']);
});

test('resposta válida do Gemini vira modo "ia"', async () => {
  ligarIa(gemini('{"tipo":"drenagem","prioridade":"alta","justificativa":"Boca de lobo obstruída com risco de alagamento."}'));
  const r = await triar({ fotoBuffer: FOTO, mimeType: 'image/jpeg', descricao: 'qualquer' });
  assert.deepEqual(r, { tipo: 'drenagem', prioridade: 'alta', justificativa: 'Boca de lobo obstruída com risco de alagamento.', modo: 'ia' });
});

test('resposta inválida, erro HTTP e timeout caem na regra sem vazar a chave', async () => {
  avisos.length = 0;
  ligarIa(gemini('{"tipo":"asfalto","prioridade":"alta","justificativa":"x"}'));
  assert.equal((await triar({ fotoBuffer: FOTO, mimeType: 'image/jpeg', descricao: 'Bueiro' })).modo, 'regra');

  ligarIa(gemini('', 400));
  assert.equal((await triar({ fotoBuffer: FOTO, mimeType: 'image/jpeg', descricao: 'Bueiro' })).modo, 'regra');

  ligarIa((url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason))));
  const t0 = Date.now();
  assert.equal((await triar({ fotoBuffer: FOTO, mimeType: 'image/jpeg', descricao: 'Bueiro', timeoutMs: 200 })).modo, 'regra');
  assert.ok(Date.now() - t0 < 2000);

  assert.equal(avisos.length, 3);
  assert.ok(avisos.every((a) => !a.includes(CHAVE)), 'a chave apareceu no log');
  assert.ok(avisos[1].includes('[chave]'));
});

test('a chave vai só no cabeçalho, nunca na URL', async () => {
  let pedido;
  ligarIa(async (url, opcoes) => {
    pedido = { url: String(url), opcoes };
    return gemini('{"tipo":"lixo","prioridade":"baixa","justificativa":"Lixo pontual."}')();
  });
  await triar({ fotoBuffer: FOTO, mimeType: 'image/jpeg', descricao: 'lixo' });
  assert.ok(!pedido.url.includes(CHAVE));
  assert.equal(pedido.opcoes.headers['x-goog-api-key'], CHAVE);
  const corpo = JSON.parse(pedido.opcoes.body);
  assert.equal(corpo.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(corpo.generationConfig.responseSchema.properties.tipo.enum,
    ['iluminacao', 'buraco', 'drenagem', 'lixo', 'poda', 'calcada', 'outros']);
  assert.equal(corpo.contents[0].parts[0].inline_data.mime_type, 'image/jpeg');
});
