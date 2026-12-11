// GET /api/pncp/ao-vivo com um PNCP falso. Nunca devolve 404: a falha vai no corpo.
import test, { before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { consultarPncpAoVivo, urlAoVivo } from '../pncp/aoVivo.js';
import { pastaTemporaria, subirApp } from './ajuda.js';
import { buscarPrefeitura, fixtureDe } from '../dados/prefeituras.js';

const JOINVILLE = buscarPrefeitura('4209102');
const BLUMENAU = buscarPrefeitura('4202404');

const tmp = pastaTemporaria();
const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

let app;
before(async () => { app = await subirApp(); });
after(async () => { await app.fechar(); tmp.apagar(); });

// Troca só as chamadas ao PNCP; as chamadas ao servidor de teste seguem reais.
function pncpFalso(fn) {
  globalThis.fetch = (url, op) => (String(url).startsWith('https://pncp.gov.br') ? fn(url, op) : fetchReal(url, op));
}

test('a URL usa a janela e o CNPJ da fixture, com tamanhoPagina=10', () => {
  assert.equal(
    urlAoVivo({ prefeitura: JOINVILLE, fixture: fixtureDe(JOINVILLE) }),
    'https://pncp.gov.br/api/consulta/v1/contratos?dataInicial=20260101&dataFinal=20261211&cnpjOrgao=83169623000110&pagina=1&tamanhoPagina=10',
  );
});

test('sucesso devolve ok, total_registros e ms', async () => {
  pncpFalso(async () => new Response(JSON.stringify({ totalRegistros: 2723, data: [] }), { status: 200 }));
  const r = await app.comLogin('/pncp/ao-vivo');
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
    const r = await app.comLogin('/pncp/ao-vivo');
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.deepEqual(Object.keys(j), ['ok', 'erro']);
    assert.equal(j.ok, false);
    assert.match(j.erro, re);
  }
});

test('timeout devolve a mensagem da seção 4', async () => {
  pncpFalso((url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason))));
  const r = await consultarPncpAoVivo({ prefeitura: JOINVILLE, fixture: fixtureDe(JOINVILLE), timeoutMs: 100 });
  assert.deepEqual(r, { ok: false, erro: 'PNCP não respondeu em 0.1 s. Usando o cache de 11/12/2026.' });
});

test('prefeitura sem recorte: usa o CNPJ dela e a janela do ano, com o aviso na falha', async () => {
  const url = urlAoVivo({ prefeitura: BLUMENAU, fixture: null });
  assert.match(url, /cnpjOrgao=83108357000115/);
  assert.match(url, /dataInicial=\d{4}0101&dataFinal=\d{8}&/);
  let pedida = '';
  pncpFalso(async (u) => { pedida = String(u); return new Response('erro', { status: 503 }); });
  const r = await app.comLogin('/pncp/ao-vivo', {}, '4202404');
  assert.deepEqual(await r.json(), { ok: false, erro: 'PNCP respondeu 503. Recorte do PNCP ainda não carregado para esta prefeitura.' });
  assert.match(pedida, /cnpjOrgao=83108357000115/);
});