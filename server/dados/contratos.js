// Contratos de uma prefeitura, a partir do recorte (fixture) dela. `fx` é a fixture;
// null quando o recorte ainda não foi carregado, e aí as respostas vêm vazias com aviso.
import { CATEGORIAS, LIMITE_DIAS } from '../dominio.js';
import { hojeBrasilia, diasEntre, situacaoPorDias } from './datas.js';
import { AVISO_SEM_RECORTE } from './prefeituras.js';

// O PNCP grava o mesmo CNPJ com grafias diferentes. Vence a mais frequente;
// no empate, a primeira em ordem alfabética, para o resultado ser sempre o mesmo.
export function nomeMaisFrequente(nomes) {
  const contagem = new Map();
  for (const n of nomes) contagem.set(n, (contagem.get(n) || 0) + 1);
  return [...contagem.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))[0][0];
}

// Grafia de cada CNPJ, calculada sobre a fixture inteira. Assim a mesma empresa
// sai com o mesmo nome em qualquer filtro (categoria, radar, notificação).
const nomesPorFixture = new WeakMap();
export function nomeDaEmpresa(fx, cnpj) {
  if (!nomesPorFixture.has(fx)) {
    const porCnpj = new Map();
    for (const c of fx.contratos) {
      if (!porCnpj.has(c.empresa.cnpj)) porCnpj.set(c.empresa.cnpj, []);
      porCnpj.get(c.empresa.cnpj).push(c.empresa.nome);
    }
    nomesPorFixture.set(fx, new Map([...porCnpj].map(([k, l]) => [k, nomeMaisFrequente(l)])));
  }
  return nomesPorFixture.get(fx).get(cnpj);
}

// Contrato normalizado da fixture, mais os dois campos calculados no dia da chamada.
// empresa.nome sai com a grafia mais frequente do CNPJ, como no mock do front.
export function comPrazo(fx, contrato, hoje) {
  const dias = diasEntre(hoje, contrato.vigencia_fim);
  const empresa = { nome: nomeDaEmpresa(fx, contrato.empresa.cnpj), cnpj: contrato.empresa.cnpj };
  return { ...contrato, empresa, dias_para_vencer: dias, situacao: situacaoPorDias(dias) };
}

// "Vigentes" = ainda não venceram (situacao "vigente" ou "vence_90d").
export function contratosVigentes(fx, hoje = hojeBrasilia()) {
  if (!fx) return [];
  return fx.contratos
    .map((c) => comPrazo(fx, c, hoje))
    .filter((c) => Number.isFinite(c.dias_para_vencer) && c.dias_para_vencer >= 0);
}

const idsPorFixture = new WeakMap();
export function contratoExiste(fx, idPncp) {
  if (!fx) return false;
  if (!idsPorFixture.has(fx)) idsPorFixture.set(fx, new Set(fx.contratos.map((c) => c.id_pncp)));
  return idsPorFixture.get(fx).has(idPncp);
}

const porFim = (a, b) =>
  a.vigencia_fim.localeCompare(b.vigencia_fim) || a.id_pncp.localeCompare(b.id_pncp);

// Agrupa por CNPJ. Contratos de cada empresa pelo fim da vigência;
// empresas pela vigência que acaba primeiro.
export function agruparPorEmpresa(fx, contratos) {
  const grupos = new Map();
  for (const c of contratos) {
    const cnpj = c.empresa.cnpj;
    if (!grupos.has(cnpj)) grupos.set(cnpj, []);
    grupos.get(cnpj).push(c);
  }
  return [...grupos.entries()]
    .map(([cnpj, lista]) => ({ cnpj, nome: nomeDaEmpresa(fx, cnpj), contratos: [...lista].sort(porFim) }))
    .sort((a, b) => porFim(a.contratos[0], b.contratos[0]) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

// `categoria` null = todas as categorias.
export function contratosDaCategoria(fx, categoria, hoje = hojeBrasilia()) {
  const lista = contratosVigentes(fx, hoje).filter((c) => !categoria || c.categoria === categoria);
  return {
    data_recorte: fx ? fx.meta.data_recorte : null,
    categoria: categoria || null,
    total: lista.length,
    por_empresa: fx ? agruparPorEmpresa(fx, lista) : [],
    aviso: fx ? null : AVISO_SEM_RECORTE,
  };
}

// Uma linha por categoria, inclusive as vazias. Ordem: próximo vencimento primeiro,
// categorias sem contrato no fim, empate pela ordem fixa das categorias.
// Sem recorte carregado: nenhuma linha, e o aviso.
export function radar(fx, hoje = hojeBrasilia()) {
  if (!fx) return { data_recorte: null, limite_dias: LIMITE_DIAS, linhas: [], aviso: AVISO_SEM_RECORTE };
  const vigentes = contratosVigentes(fx, hoje);
  const linhas = CATEGORIAS.map((categoria) => {
    const lista = vigentes.filter((c) => c.categoria === categoria).sort(porFim);
    const soma = lista.reduce((s, c) => s + (Number(c.valor) || 0), 0);
    return {
      categoria,
      vigentes: lista.length,
      vence_90d: lista.filter((c) => c.situacao === 'vence_90d').length,
      valor_vigente: Math.round(soma * 100) / 100,
      proximo_vencimento: lista.length ? lista[0].vigencia_fim : null,
      empresas: agruparPorEmpresa(fx, lista).map((g) => g.nome).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    };
  });
  const ordem = (l) => CATEGORIAS.indexOf(l.categoria);
  linhas.sort((a, b) => {
    if (a.proximo_vencimento && b.proximo_vencimento) {
      return a.proximo_vencimento.localeCompare(b.proximo_vencimento) || ordem(a) - ordem(b);
    }
    if (a.proximo_vencimento) return -1;
    if (b.proximo_vencimento) return 1;
    return ordem(a) - ordem(b);
  });
  return { data_recorte: fx.meta.data_recorte, limite_dias: LIMITE_DIAS, linhas, aviso: null };
}
