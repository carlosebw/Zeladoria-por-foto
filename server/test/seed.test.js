// npm run seed-demo: roda o script de verdade, com arquivo temporário e triagem por regra.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pastaTemporaria } from './ajuda.js';

const tmp = pastaTemporaria();
test.after(() => tmp.apagar());
const SCRIPT = fileURLToPath(new URL('../scripts/seedDemo.js', import.meta.url));
// Porta sem back, para a checagem "back no ar" não travar o teste; sem chave, a triagem é por regra.
const rodar = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], {
  env: { ...process.env, PORT: '3999', IA_API_KEY: '', IA_PROVEDOR: 'gemini' }, encoding: 'utf8',
});
const lerArquivo = () => JSON.parse(readFileSync(process.env.OCORRENCIAS_ARQUIVO, 'utf8'));

test('seed cria as 7 ocorrências da demo, 2 já encaminhadas com contrato', () => {
  const r = rodar();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /7 ocorrências criadas, 2 já encaminhadas/);
  assert.match(r.stdout, /Troque pelas fotos do time/);
  const { ocorrencias } = lerArquivo();
  assert.equal(ocorrencias.length, 7);
  assert.ok(ocorrencias.every((o) => o.municipio_ibge === '4209102' && o.foto.startsWith('data:image/jpeg;base64,') && o.ia.resumo));
  const encaminhadas = ocorrencias.filter((o) => o.status === 'encaminhada');
  assert.deepEqual(encaminhadas.map((o) => o.contrato_id).sort(), ['83169623000110-2-000088/2026', '83169623000110-2-000093/2026']);
  for (const o of encaminhadas) {
    assert.equal(o.status_contrato, 'encontrado');
    assert.deepEqual(o.historico.map((h) => h.status), ['recebida', 'em_analise', 'encaminhada']);
    assert.ok(o.tipo && o.prioridade, 'tipo e prioridade confirmados pelo fiscal');
  }
  assert.equal(ocorrencias.filter((o) => o.status === 'recebida').length, 5);
});

test('com ocorrências no arquivo, sem --limpar e sem terminal, não mexe em nada', () => {
  const antes = readFileSync(process.env.OCORRENCIAS_ARQUIVO, 'utf8');
  const r = rodar();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /já tem 7 ocorrências\. Rode com --limpar/);
  assert.equal(readFileSync(process.env.OCORRENCIAS_ARQUIVO, 'utf8'), antes);
});

test('--limpar começa do zero', () => {
  const r = rodar('--limpar');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Apaguei as 7 ocorrências/);
  const { ocorrencias, proximo_id } = lerArquivo();
  assert.equal(ocorrencias.length, 7);
  assert.equal(proximo_id, 8, 'ids recomeçam do 1');
});
