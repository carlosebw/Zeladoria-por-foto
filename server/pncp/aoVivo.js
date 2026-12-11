// Uma chamada pequena e real ao PNCP, só para mostrar que a fonte responde.
// A tela continua lendo o cache (a fixture). Em qualquer falha devolve { ok: false, erro }.
import { lerFixture } from '../dados/fixture.js';

export const TIMEOUT_PNCP_MS = 15_000;
const BASE = 'https://pncp.gov.br/api/consulta/v1/contratos';

const dataBr = (iso) => iso.split('-').reverse().join('/');

export function urlAoVivo() {
  const { janela, cnpj_orgao: cnpj } = lerFixture().meta;
  const [ini, fim] = janela.map((d) => d.replaceAll('-', ''));
  return `${BASE}?dataInicial=${ini}&dataFinal=${fim}&cnpjOrgao=${cnpj}&pagina=1&tamanhoPagina=10`;
}

export async function consultarPncpAoVivo({ timeoutMs = TIMEOUT_PNCP_MS } = {}) {
  const cache = `Usando o cache de ${dataBr(lerFixture().meta.data_recorte)}.`;
  const inicio = performance.now();
  try {
    const r = await fetch(urlAoVivo(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) return { ok: false, erro: `PNCP respondeu ${r.status}. ${cache}` };
    const j = await r.json();
    if (!Number.isInteger(j?.totalRegistros)) return { ok: false, erro: `Resposta inesperada do PNCP. ${cache}` };
    return { ok: true, total_registros: j.totalRegistros, ms: Math.round(performance.now() - inicio) };
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return { ok: false, erro: `PNCP não respondeu em ${timeoutMs / 1000} s. ${cache}` };
    }
    return { ok: false, erro: `Não foi possível falar com o PNCP. ${cache}` };
  }
}
