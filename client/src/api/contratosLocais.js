// Contratos guardados no próprio navegador, por município.
// - Joinville (caso da demo): fixture versionada no repositório.
// - Outras cidades: baixadas do PNCP pelo navegador (pncpNavegador.js) e guardadas no localStorage.
// O mock usa este módulo para tudo. O realApi usa para as cidades que o back ainda não carrega.
import FIXTURE_JOINVILLE from './mock/contratos_joinville_2026.json';
import { CATEGORIAS, LIMITACOES_PADRAO } from '../constants.js';
import { MUNICIPIOS_PADRAO, MUNICIPIO_DEMO } from '../municipios.js';
import { diasParaVencer, hojeISO, situacaoContrato } from '../utils.js';
import { identificarOrgao, importarDoPncp } from './pncpNavegador.js';

const CHAVE_CACHE = (ibge) => `olhovivo_contratos_${ibge}`;
const CHAVE_EXTRAS = 'olhovivo_municipios_extras';

function lerJson(chave, padrao) {
  try {
    return JSON.parse(localStorage.getItem(chave) || 'null') ?? padrao;
  } catch {
    return padrao;
  }
}

// ---------------- Municípios ----------------

export function listarMunicipiosLocais() {
  const extras = lerJson(CHAVE_EXTRAS, []);
  return [...MUNICIPIOS_PADRAO, ...extras].map((m) => ({
    ...m,
    carregado: m.carga === 'fixture' || Boolean(lerJson(CHAVE_CACHE(m.ibge), null)),
  }));
}

export const municipioPorIbge = (ibge) => listarMunicipiosLocais().find((m) => m.ibge === ibge) || null;

export async function adicionarMunicipioPorCnpj(cnpjDigitado) {
  const cnpj = String(cnpjDigitado || '').replace(/\D/g, '');
  if (cnpj.length !== 14) throw new Error('Informe o CNPJ do órgão com 14 dígitos.');
  const existente = listarMunicipiosLocais().find((m) => m.cnpj === cnpj);
  if (existente) return existente;
  const o = await identificarOrgao(cnpj);
  const novo = { ibge: o.ibge, nome: o.nome, uf: o.uf, cnpj, carga: 'navegador', orgao: o.orgao };
  const extras = lerJson(CHAVE_EXTRAS, []);
  if (!extras.some((m) => m.ibge === novo.ibge)) {
    localStorage.setItem(CHAVE_EXTRAS, JSON.stringify([...extras, novo]));
  }
  return { ...novo, carregado: false };
}

export async function importarMunicipio(ibge, aoProgresso) {
  const m = municipioPorIbge(ibge);
  if (!m) throw new Error('Município não configurado.');
  if (m.carga === 'fixture') return dadosDe(ibge);
  const dados = await importarDoPncp(m, aoProgresso);
  try {
    localStorage.setItem(CHAVE_CACHE(ibge), JSON.stringify(dados));
  } catch {
    throw new Error('O navegador não tem espaço para guardar esses contratos.');
  }
  return dados;
}

// { meta, contratos } ou null quando a cidade ainda não foi carregada.
export function dadosDe(ibge = MUNICIPIO_DEMO) {
  if (ibge === MUNICIPIO_DEMO) return FIXTURE_JOINVILLE;
  return lerJson(CHAVE_CACHE(ibge), null);
}

// ---------------- Consultas no formato da seção 4 ----------------

function vigentes(dados) {
  const hoje = hojeISO();
  return (dados?.contratos || [])
    .map((c) => {
      const dias = diasParaVencer(c.vigencia_fim, hoje);
      return { ...c, dias_para_vencer: dias, situacao: situacaoContrato(dias) };
    })
    .filter((c) => c.dias_para_vencer >= 0)
    .sort((a, b) => a.vigencia_fim.localeCompare(b.vigencia_fim) || a.id_pncp.localeCompare(b.id_pncp));
}

// O mesmo CNPJ aparece com grafias diferentes no PNCP: vale a mais frequente na base inteira.
function nomesPorCnpj(dados) {
  const contagem = {};
  for (const c of dados?.contratos || []) {
    const k = c.empresa.cnpj;
    contagem[k] = contagem[k] || {};
    contagem[k][c.empresa.nome] = (contagem[k][c.empresa.nome] || 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(contagem).map(([cnpj, porNome]) => [
      cnpj,
      Object.entries(porNome).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))[0][0],
    ]),
  );
}

export function metaLocal(ibge) {
  const m = municipioPorIbge(ibge) || MUNICIPIOS_PADRAO[0];
  const dados = dadosDe(ibge);
  if (!dados) {
    return {
      fonte: 'PNCP, API de consulta de contratos',
      municipio: m.nome,
      municipio_ibge: m.ibge,
      cnpj_orgao: m.cnpj,
      carregado: false,
      limitacoes: LIMITACOES_PADRAO,
    };
  }
  const d = dados.meta;
  return {
    fonte: d.fonte,
    municipio: d.municipio || m.nome,
    municipio_ibge: m.ibge,
    cnpj_orgao: d.cnpj_orgao,
    janela: d.janela,
    data_recorte: d.data_recorte,
    baixado_em: d.baixado_em,
    total_registros: d.total_registros,
    carga: d.carga || 'fixture',
    carregado: true,
    limitacoes: LIMITACOES_PADRAO,
  };
}

export function contratosLocais(ibge, categoria) {
  if (categoria && !CATEGORIAS[categoria]) throw new Error('Categoria inválida.');
  const dados = dadosDe(ibge);
  const nomes = nomesPorCnpj(dados);
  const lista = vigentes(dados).filter((c) => !categoria || c.categoria === categoria);
  const grupos = new Map();
  for (const c of lista) {
    const cnpj = c.empresa.cnpj;
    if (!grupos.has(cnpj)) grupos.set(cnpj, { cnpj, nome: nomes[cnpj], contratos: [] });
    grupos.get(cnpj).contratos.push({ ...c, empresa: { nome: nomes[cnpj], cnpj } });
  }
  return {
    data_recorte: dados?.meta?.data_recorte || null,
    categoria: categoria || null,
    total: lista.length,
    por_empresa: [...grupos.values()],
  };
}

export function radarLocal(ibge) {
  const dados = dadosDe(ibge);
  const nomes = nomesPorCnpj(dados);
  const todos = vigentes(dados);
  const linhas = Object.keys(CATEGORIAS)
    .filter((c) => c !== 'outros')
    .map((categoria) => {
      const lista = todos.filter((c) => c.categoria === categoria);
      return {
        categoria,
        vigentes: lista.length,
        vence_90d: lista.filter((c) => c.situacao === 'vence_90d').length,
        valor_vigente: Math.round(lista.reduce((s, c) => s + (Number(c.valor) || 0), 0) * 100) / 100,
        proximo_vencimento: lista[0]?.vigencia_fim || null,
        empresas: [...new Set(lista.map((c) => nomes[c.empresa.cnpj]))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
      };
    });
  return { data_recorte: dados?.meta?.data_recorte || null, limite_dias: 90, linhas };
}

// Chamada pequena ao PNCP direto do navegador (o PNCP libera CORS), com timeout de 15 s.
export async function pncpAoVivoLocal(ibge) {
  const m = municipioPorIbge(ibge) || MUNICIPIOS_PADRAO[0];
  const recorte = dadosDe(ibge)?.meta;
  const ini = (recorte?.janela?.[0] || '2026-01-01').replaceAll('-', '');
  const fim = (recorte?.janela?.[1] || hojeISO()).replaceAll('-', '');
  const url = `https://pncp.gov.br/api/consulta/v1/contratos?dataInicial=${ini}&dataFinal=${fim}&cnpjOrgao=${m.cnpj}&pagina=1&tamanhoPagina=10`;
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), 15000);
  const inicio = performance.now();
  const cache = recorte?.data_recorte ? ` Usando o cache de ${recorte.data_recorte.split('-').reverse().join('/')}.` : '';
  try {
    const r = await fetch(url, { signal: controle.signal });
    if (!r.ok) throw new Error(`PNCP respondeu ${r.status}`);
    const j = await r.json();
    return { ok: true, total_registros: j.totalRegistros, ms: Math.round(performance.now() - inicio) };
  } catch (e) {
    const motivo = e.name === 'AbortError' ? 'PNCP não respondeu em 15 s' : e.message;
    return { ok: false, erro: `${motivo}.${cache}` };
  } finally {
    clearTimeout(timer);
  }
}
