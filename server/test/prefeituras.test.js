// Várias prefeituras: cadastro, X-Prefeitura, recorte não carregado, acesso por usuário
// e ocorrências separadas por município.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { pastaTemporaria, subirApp, entrarComo, JOINVILLE, BLUMENAU, SENHA_TESTE } from './ajuda.js';
import { definirSenha } from '../dados/usuarios.js';

const tmp = pastaTemporaria();
delete process.env.IA_API_KEY;
const AVISO = 'Recorte do PNCP ainda não carregado para esta prefeitura.';
const CONTRATO_JOINVILLE = '83169623000110-2-000088/2026';

let app;
before(async () => { app = await subirApp({ limiteEnvios: { max: 1000, janelaMs: 60_000 } }); });
after(async () => { await app.fechar(); tmp.apagar(); });

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60)]);
function enviar(campos = {}) {
  const c = { descricao: 'Boca de lobo entupida', bairro: 'Centro', consentimento_versao: 'v1', municipio_ibge: JOINVILLE, ...campos };
  const f = new FormData();
  f.append('foto', new Blob([JPEG], { type: 'image/jpeg' }), 'foto.jpg');
  for (const [k, v] of Object.entries(c)) if (v !== null) f.append(k, v);
  return fetch(`${app.base}/ocorrencias`, { method: 'POST', body: f });
}

test('GET /api/prefeituras é pública e não expõe CNPJ nem caminho da fixture', async () => {
  const r = await fetch(`${app.base}/prefeituras`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), [
    { ibge: JOINVILLE, nome: 'Joinville', uf: 'SC', contratos_carregados: true },
    { ibge: BLUMENAU, nome: 'Blumenau', uf: 'SC', contratos_carregados: false },
  ]);
});

test('meta usa a prefeitura do X-Prefeitura', async () => {
  const meta = (ibge) => fetch(`${app.base}/meta`, { headers: ibge ? { 'X-Prefeitura': ibge } : {} });
  const j = await (await meta(JOINVILLE)).json();
  assert.deepEqual([j.municipio, j.cnpj_orgao, j.total_registros, j.contratos_carregados, j.aviso], ['Joinville', '83169623000110', 2723, true, null]);
  const b = await (await meta(BLUMENAU)).json();
  assert.deepEqual([b.municipio, b.cnpj_orgao, b.total_registros, b.data_recorte, b.contratos_carregados, b.aviso],
    ['Blumenau', '83108357000115', null, null, false, AVISO]);
  for (const ibge of [null, '9999999']) {
    const r = await meta(ibge);
    assert.equal(r.status, 400);
    assert.equal((await r.json()).codigo, 'prefeitura_invalida');
  }
});

test('Blumenau sem recorte: contratos e radar vazios com o aviso', async () => {
  const c = await (await app.comLogin('/contratos?categoria=drenagem', {}, BLUMENAU)).json();
  assert.deepEqual(c, { data_recorte: null, categoria: 'drenagem', total: 0, por_empresa: [], aviso: AVISO });
  const r = await (await app.comLogin('/radar', {}, BLUMENAU)).json();
  assert.deepEqual(r, { data_recorte: null, limite_dias: 90, linhas: [], aviso: AVISO });
  const jo = await (await app.comLogin('/radar', {}, JOINVILLE)).json();
  assert.equal(jo.linhas.length, 7);
  assert.equal(jo.aviso, null);
});

test('rota da Gestão sem X-Prefeitura ou com prefeitura desconhecida: 400', async () => {
  for (const ibge of ['', '1234567']) {
    const r = await app.comLogin('/radar', {}, ibge);
    assert.equal(r.status, 400);
    assert.equal((await r.json()).codigo, 'prefeitura_invalida');
  }
});

test('usuário só com Joinville: login devolve só ela e Blumenau dá 403', async () => {
  await definirSenha('fiscal', SENHA_TESTE, [JOINVILLE]);
  const f = await entrarComo(app.base, 'fiscal');
  assert.equal(f.status, 200);
  assert.deepEqual(f.corpo.prefeituras, [{ ibge: JOINVILLE, nome: 'Joinville', uf: 'SC', contratos_carregados: true }]);
  assert.equal((await f.comLogin('/radar', {}, JOINVILLE)).status, 200);
  for (const caminho of ['/radar', '/contratos', '/ocorrencias', '/pncp/ao-vivo']) {
    const r = await f.comLogin(caminho, {}, BLUMENAU);
    assert.equal(r.status, 403, caminho);
    assert.deepEqual(await r.json(), { erro: 'Seu usuário não tem acesso a esta prefeitura.', codigo: 'sem_acesso_prefeitura' });
  }
});

test('POST exige municipio_ibge de uma prefeitura cadastrada', async () => {
  for (const municipio_ibge of [null, '', '9999999']) {
    const r = await enviar({ municipio_ibge });
    assert.equal(r.status, 400, String(municipio_ibge));
    assert.ok((await r.json()).erro);
  }
});

test('ocorrências ficam separadas por município, inclusive na duplicata', async () => {
  const jo = await (await enviar({ municipio_ibge: JOINVILLE })).json();
  assert.equal(jo.confirmacao, false);
  // Mesmo tipo e mesmo bairro, mas em Blumenau: não é duplicata.
  const bl = await (await enviar({ municipio_ibge: BLUMENAU })).json();
  assert.equal(bl.confirmacao, false);
  assert.notEqual(bl.id, jo.id);
  // De novo em Joinville: aí sim é duplicata.
  assert.equal((await (await enviar({ municipio_ibge: JOINVILLE })).json()).confirmacao, true);

  const listaJo = await (await app.comLogin('/ocorrencias', {}, JOINVILLE)).json();
  const listaBl = await (await app.comLogin('/ocorrencias', {}, BLUMENAU)).json();
  assert.deepEqual(listaJo.map((o) => o.id), [jo.id]);
  assert.deepEqual(listaBl.map((o) => o.id), [bl.id]);
  assert.equal(listaJo[0].municipio_ibge, JOINVILLE);
  assert.equal(listaBl[0].municipio_ibge, BLUMENAU);

  // Detalhe e PATCH só dentro da prefeitura ativa.
  assert.equal((await app.comLogin(`/ocorrencias/${jo.id}`, {}, BLUMENAU)).status, 404);
  const patch = (id, body, ibge) => app.comLogin(`/ocorrencias/${id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }, ibge);
  assert.equal((await patch(jo.id, { status: 'em_analise' }, BLUMENAU)).status, 404);
  assert.equal((await patch(jo.id, { contrato_id: CONTRATO_JOINVILLE }, JOINVILLE)).status, 200);
  // Contrato de Joinville não vale para ocorrência de Blumenau, que não tem recorte.
  assert.equal((await patch(bl.id, { contrato_id: CONTRATO_JOINVILLE }, BLUMENAU)).status, 400);
  assert.equal((await patch(bl.id, { status_contrato: 'nao_encontrado_no_pncp' }, BLUMENAU)).status, 200);
});

test('pontoNaMalha: Polygon com buraco e MultiPolygon', async () => {
  const { pontoNaMalha } = await import('../dados/malhas.js');
  const quadrado = (x, y, l) => [[x, y], [x + l, y], [x + l, y + l], [x, y + l], [x, y]];
  const poly = { features: [{ geometry: { type: 'Polygon', coordinates: [quadrado(0, 0, 10), quadrado(4, 4, 2)] } }] };
  assert.equal(pontoNaMalha(poly, 1, 1), true);
  assert.equal(pontoNaMalha(poly, 5, 5), false, 'dentro do buraco');
  assert.equal(pontoNaMalha(poly, 11, 1), false);
  const multi = { features: [{ geometry: { type: 'MultiPolygon', coordinates: [[quadrado(0, 0, 1)], [[...quadrado(5, 5, 1)]]] } }] };
  assert.equal(pontoNaMalha(multi, 5.5, 5.5), true);
  assert.equal(pontoNaMalha(multi, 3, 3), false);
});
