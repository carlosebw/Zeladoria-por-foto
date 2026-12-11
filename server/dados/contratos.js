import { lerFixture } from './fixture.js';
import { CATEGORIAS, LIMITE_DIAS } from '../dominio.js';
import { hojeBrasilia, diasEntre, situacaoPorDias } from './datas.js';

// Contrato normalizado da fixture, mais os dois campos calculados no dia da chamada.
// empresa.nome sai com a grafia mais frequente do CNPJ, como no mock do front.
export function comPrazo(contrato, hoje) {
  const dias = diasEntre(hoje, contrato.vigencia_fim);
  const empresa = { nome: nomeDaEmpresa(contrato.empresa.cnpj), cnpj: contrato.empresa.cnpj };
  return { ...contrato, empresa, dias_para_vencer: dias, situacao: situacaoPorDias(dias) };
}

// "Vigentes" = ainda não venceram (situacao "vigente" ou "vence_90d").
export function contratosVigentes(hoje = hojeBrasilia()) {
  return lerFixture().contratos
    .map((c) => comPrazo(c, hoje))
    .filter((c) => Number.isFinite(c.dias_para_vencer) && c.dias_para_vencer >= 0);
}

let ids = null;
export function contratoExiste(idPncp) {
  if (!ids) ids = new Set(lerFixture().contratos.map((c) => c.id_pncp));
  return ids.has(idPncp);
}

const porFim = (a, b) =>
  a.vigencia_fim.localeCompare(b.vigencia_fim) || a.id_pncp.localeCompare(b.id_pncp);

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
let nomes = null;
export function nomeDaEmpresa(cnpj) {
  if (!nomes) {
    const porCnpj = new Map();
    for (const c of lerFixture().contratos) {
      if (!porCnpj.has(c.empresa.cnpj)) porCnpj.set(c.empresa.cnpj, []);
      porCnpj.get(c.empresa.cnpj).push(c.empresa.nome);
    }
    nomes = new Map([...porCnpj].map(([k, lista]) => [k, nomeMaisFrequente(lista)]));
  }
  return nomes.get(cnpj);
}

// Agrupa por CNPJ. Contratos de cada empresa pelo fim da vigência;
// empresas pela vigência que acaba primeiro.
export function agruparPorEmpresa(contratos) {
  const grupos = new Map();
  for (const c of contratos) {
    const cnpj = c.empresa.cnpj;
    if (!grupos.has(cnpj)) grupos.set(cnpj, []);
    grupos.get(cnpj).push(c);
  }
  return [...grupos.entries()]
    .map(([cnpj, lista]) => ({
      cnpj,
      nome: nomeDaEmpresa(cnpj),
      contratos: [...lista].sort(porFim),
    }))
    .sort((a, b) => porFim(a.contratos[0], b.contratos[0]) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

// `categoria` null = todas as categorias.
export function contratosDaCategoria(categoria, hoje = hojeBrasilia()) {
  const lista = contratosVigentes(hoje).filter((c) => !categoria || c.categoria === categoria);
  return {
    data_recorte: lerFixture().meta.data_recorte,
    categoria: categoria || null,
    total: lista.length,
    por_empresa: agruparPorEmpresa(lista),
  };
}

// Uma linha por categoria, inclusive as vazias. Ordem: próximo vencimento primeiro,
// categorias sem contrato no fim, empate pela ordem fixa das categorias.
export function radar(hoje = hojeBrasilia()) {
  const vigentes = contratosVigentes(hoje);
  const linhas = CATEGORIAS.map((categoria) => {
    const lista = vigentes.filter((c) => c.categoria === categoria).sort(porFim);
    const soma = lista.reduce((s, c) => s + (Number(c.valor) || 0), 0);
    return {
      categoria,
      vigentes: lista.length,
      vence_90d: lista.filter((c) => c.situacao === 'vence_90d').length,
      valor_vigente: Math.round(soma * 100) / 100,
      proximo_vencimento: lista.length ? lista[0].vigencia_fim : null,
      empresas: agruparPorEmpresa(lista).map((g) => g.nome).sort((a, b) => a.localeCompare(b, 'pt-BR')),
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
  return { data_recorte: lerFixture().meta.data_recorte, limite_dias: LIMITE_DIAS, linhas };
}
