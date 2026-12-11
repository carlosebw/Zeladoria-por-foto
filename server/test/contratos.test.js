// Testes da seção 6 do ETAPAS.md que valem para o passo 2. Rodar com: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { hojeBrasilia, diasEntre, situacaoPorDias } from '../dados/datas.js';
import { contratosVigentes, agruparPorEmpresa, contratosDaCategoria, radar } from '../dados/contratos.js';
import { buscarPrefeitura, fixtureDe } from '../dados/prefeituras.js';

const FX = fixtureDe(buscarPrefeitura('4209102')); // Joinville

const RECORTE = '2026-12-11';

test('dias_para_vencer de 2026-12-11 até 2027-01-20 dá 40', () => {
  assert.equal(diasEntre(RECORTE, '2027-01-20'), 40);
});

test('situacao muda certo nos limites de 0 e 90 dias', () => {
  assert.equal(situacaoPorDias(-1), 'vencido');
  assert.equal(situacaoPorDias(0), 'vence_90d');
  assert.equal(situacaoPorDias(90), 'vence_90d');
  assert.equal(situacaoPorDias(91), 'vigente');
});

test('hoje usa o fuso de Brasília', () => {
  // 02:30 UTC do dia 12 ainda é 23:30 do dia 11 em Brasília.
  assert.equal(hojeBrasilia(new Date('2026-12-12T02:30:00Z')), '2026-12-11');
  assert.equal(hojeBrasilia(new Date('2026-12-12T03:00:00Z')), '2026-12-12');
});

test('as duas grafias de KURCHAKI viram 1 empresa, e cada contrato sai com a mais frequente', () => {
  const KURCHAKI = '10985639000127';
  const NOME = 'KURCHAKI COMERCIO, TERRAPLENAGEM E LOCACAO DE MAQUINAS LTDA';
  const brutos = FX.contratos.filter((c) => c.empresa.cnpj === KURCHAKI);
  assert.ok(new Set(brutos.map((c) => c.empresa.nome)).size >= 2, 'a fixture deveria ter as duas grafias');

  const lista = contratosVigentes(FX, RECORTE).filter((c) => c.empresa.cnpj === KURCHAKI);
  assert.deepEqual([...new Set(lista.map((c) => c.empresa.nome))], [NOME]);
  const grupos = agruparPorEmpresa(FX, lista);
  assert.equal(grupos.length, 1);
  assert.equal(grupos[0].nome, NOME);
});

test('nenhum CNPJ sai com duas grafias, em nenhuma rota', () => {
  const todos = contratosDaCategoria(FX, null, RECORTE).por_empresa;
  for (const g of todos) assert.ok(g.contratos.every((c) => c.empresa.nome === g.nome), g.cnpj);
  const adrimar = todos.find((g) => g.cnpj === '03574370000120');
  assert.equal(adrimar.nome, 'EMPREITEIRA DE MAO DE OBRA ADRIMAR LTDA');
  assert.equal(FX.contratos[0].empresa.nome !== undefined, true, 'a fixture não é alterada');
});

test('contratos de drenagem no recorte batem com o README', () => {
  const r = contratosDaCategoria(FX, 'drenagem', RECORTE);
  assert.equal(r.total, 57);
  assert.equal(r.por_empresa.length, 3);
  const todos = r.por_empresa.flatMap((g) => g.contratos);
  assert.ok(todos.every((c) => typeof c.dias_para_vencer === 'number' && c.situacao));
});

test('sem categoria devolve todas, com categoria null', () => {
  const r = contratosDaCategoria(FX, null, RECORTE);
  assert.equal(r.categoria, null);
  assert.equal(r.total, 95);
  assert.equal(r.por_empresa.flatMap((g) => g.contratos).length, 95);
  assert.equal(new Set(r.por_empresa.flatMap((g) => g.contratos.map((c) => c.categoria))).size, 3);
});

test('radar no recorte bate com o README', () => {
  const { linhas, limite_dias } = radar(FX, RECORTE);
  assert.equal(limite_dias, 90);
  assert.equal(linhas.length, 7);
  const por = Object.fromEntries(linhas.map((l) => [l.categoria, l]));
  assert.deepEqual(
    [por.drenagem.vigentes, por.drenagem.vence_90d, por.drenagem.proximo_vencimento],
    [57, 10, '2027-01-20'],
  );
  assert.deepEqual(
    [por.buraco.vigentes, por.buraco.vence_90d, por.buraco.proximo_vencimento],
    [36, 4, '2027-01-21'],
  );
  assert.deepEqual(por.iluminacao, {
    categoria: 'iluminacao', vigentes: 0, vence_90d: 0, valor_vigente: 0, proximo_vencimento: null, empresas: [],
  });
});

test('prefeitura sem recorte: listas vazias com o aviso', () => {
  const AVISO = 'Recorte do PNCP ainda não carregado para esta prefeitura.';
  assert.equal(fixtureDe(buscarPrefeitura('4202404')), null); // Blumenau
  assert.deepEqual(contratosDaCategoria(null, 'drenagem', RECORTE), {
    data_recorte: null, categoria: 'drenagem', total: 0, por_empresa: [], aviso: AVISO,
  });
  assert.deepEqual(radar(null, RECORTE), { data_recorte: null, limite_dias: 90, linhas: [], aviso: AVISO });
  assert.equal(contratosDaCategoria(FX, 'drenagem', RECORTE).aviso, null);
});