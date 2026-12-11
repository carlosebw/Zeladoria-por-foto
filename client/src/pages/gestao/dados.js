// Cálculos da Gestão feitos sobre os dados das rotas (sem rota nova no back).
import { PESO_PRIORIDADE } from '../../constants.js';
import { categoriaEfetiva, prioridadeEfetiva } from '../../utils.js';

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

export function achatarContratos(resposta) {
  return (resposta?.por_empresa || [])
    .flatMap((g) => g.contratos)
    .sort((a, b) => a.vigencia_fim.localeCompare(b.vigencia_fim) || a.id_pncp.localeCompare(b.id_pncp));
}
