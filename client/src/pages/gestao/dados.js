// Cálculos da Gestão feitos sobre os dados das rotas (sem rota nova no back).
import { PESO_PRIORIDADE } from '../../constants.js';
import { categoriaEfetiva, hojeISO, prioridadeEfetiva, semAcento, somarDias } from '../../utils.js';

export const aberta = (o) => o.status !== 'resolvida';

// Ordem da fila: prioridade (alta, média, baixa) e, dentro dela, a mais antiga primeiro.
// Confirmações não mudam a ordem, para bairros com mais gente não passarem na frente (governança: viés geográfico).
export function ordenarFila(lista) {
  return [...lista].sort((a, b) => {
    const p = PESO_PRIORIDADE[prioridadeEfetiva(a)] - PESO_PRIORIDADE[prioridadeEfetiva(b)];
    return p !== 0 ? p : a.criada_em.localeCompare(b.criada_em);
  });
}

// Categorias sem nenhum contrato vigente no radar.
export function categoriasSemContrato(radar) {
  return new Set((radar?.linhas || []).filter((l) => l.vigentes === 0).map((l) => l.categoria));
}

export function semContrato(o, semCategorias) {
  if (o.status_contrato === 'nao_encontrado_no_pncp') return true;
  if (o.status_contrato === 'encontrado') return false;
  const c = categoriaEfetiva(o);
  return c === 'outros' || semCategorias.has(c);
}

const NOMES_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const NOMES_MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// Contratos que vencem em cada um dos próximos `quantos` meses (a partir do mês atual).
export function vencimentosPorMes(contratos, quantos = 6, hoje = hojeISO()) {
  const [y, m] = hoje.split('-').map(Number);
  const limite90 = somarDias(hoje, 90);
  return Array.from({ length: quantos }, (_, i) => {
    const data = new Date(Date.UTC(y, m - 1 + i, 1));
    const mes = data.toISOString().slice(0, 7);
    const doMes = contratos.filter((c) => c.vigencia_fim.slice(0, 7) === mes);
    const ano = String(data.getUTCFullYear()).slice(2);
    return {
      mes,
      rotulo: `${NOMES_MES[data.getUTCMonth()]}/${ano}`,
      rotuloLongo: `${NOMES_MES_LONGO[data.getUTCMonth()]} de ${data.getUTCFullYear()}`,
      quantidade: doMes.length,
      valor: doMes.reduce((s, c) => s + c.valor, 0),
      dentro90: doMes.some((c) => c.situacao === 'vence_90d') || (!doMes.length && `${mes}-01` <= limite90),
    };
  });
}

export function achatarContratos(resposta) {
  return (resposta?.por_empresa || [])
    .flatMap((g) => g.contratos)
    .sort((a, b) => a.vigencia_fim.localeCompare(b.vigencia_fim) || a.id_pncp.localeCompare(b.id_pncp));
}

// Contratos sugeridos para uma ocorrência. O PNCP não informa a regional de cada contrato,
// então a sugestão usa o que dá para saber:
// 1. contrato que o fiscal já vinculou a outra ocorrência do mesmo tipo no mesmo bairro;
// 2. depois, um por empresa: o de vigência mais longa (menos risco de vencer antes do serviço).
export function sugerirContratos(contratos, ocorrencias, o, tipo, max = 3) {
  const porId = new Map(contratos.map((c) => [c.id_pncp, c]));
  const usos = {};
  for (const x of ocorrencias) {
    if (x.id === o.id || !porId.has(x.contrato_id) || categoriaEfetiva(x) !== tipo) continue;
    if (semAcento(x.bairro || '') !== semAcento(o.bairro || '')) continue;
    usos[x.contrato_id] = (usos[x.contrato_id] || 0) + 1;
  }
  const sugestoes = Object.entries(usos)
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => ({
      contrato: porId.get(id),
      motivo: `já usado em ${n} ${n === 1 ? 'ocorrência' : 'ocorrências'} deste tipo no bairro ${o.bairro}`,
    }));
  const empresas = new Set(sugestoes.map((s) => s.contrato.empresa.cnpj));
  const porVigencia = [...contratos].sort((a, b) => b.vigencia_fim.localeCompare(a.vigencia_fim));
  for (const c of porVigencia) {
    if (empresas.has(c.empresa.cnpj)) continue;
    empresas.add(c.empresa.cnpj);
    sugestoes.push({ contrato: c, motivo: 'contrato da empresa com vigência mais longa' });
  }
  return sugestoes.slice(0, max);
}