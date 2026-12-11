// GET /api/pncp/ao-vivo com um PNCP falso. Nunca devolve 404: a falha vai no corpo.
import test, { before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { consultarPncpAoVivo, urlAoVivo } from '../pncp/aoVivo.js';
import { criarApp } from '../app.js';

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

let base;
let servidor;
before(async () => {
  servidor = criarApp().listen(0);
  await once(servidor, 'listening');
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});
after(() => servidor.close());

// Troca só as chamadas ao PNCP; as chamadas ao servidor de teste seguem reais.
function pncpFalso(fn) {
  globalThis.fetch = (url, op) => (String(url).startsWith('https://pncp.gov.br') ? fn(url, op) : fetchReal(url, op));
}

test('a URL usa a janela e o CNPJ da fixture, com tamanhoPagina=10', () => {
  assert.equal(
    urlAoVivo(),
    'https://pncp.gov.br/api/consulta/v1/contratos?dataInicial=20260101&dataFinal=20261211&cnpjOrgao=83169623000110&pagina=1&tamanhoPagina=10',
  );
});

test('sucesso devolve ok, total_registros e ms', async () => {
  pncpFalso(async () => new Response(JSON.stringify({ totalRegistros: 2723, data: [] }), { status: 200 }));
  const r = await fetch(`${base}/pncp/ao-vivo`);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(Object.keys(j), ['ok', 'total_registros', 'ms']);
  assert.equal(j.ok, true);
  assert.equal(j.total_registros, 2723);
  assert.ok(Number.isInteger(j.ms));
});

test('falhas devolvem 200 com { ok: false, erro } citando o cache', async () => {
  const casos = [
    [async () => new Response('erro', { status: 504 }), /PNCP respondeu 504\. Usando o cache de 11\/12\/2026\./],
    [async () => new Response('{"x":1}', { status: 200 }), /Resposta inesperada/],
    [async () => { throw new TypeError('fetch failed'); }, /Não foi possível falar com o PNCP/],
  ];
  for (const [fn, re] of casos) {
    pncpFalso(fn);
    const r = await fetch(`${base}/pncp/ao-vivo`);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.deepEqual(Object.keys(j), ['ok', 'erro']);
    assert.equal(j.ok, false);
    assert.match(j.erro, re);
  }
});

test('timeout devolve a mensagem da seção 4', async () => {
  pncpFalso((url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason))));
  const r = await consultarPncpAoVivo({ timeoutMs: 100 });
  assert.deepEqual(r, { ok: false, erro: 'PNCP não respondeu em 0.1 s. Usando o cache de 11/12/2026.' });
});
