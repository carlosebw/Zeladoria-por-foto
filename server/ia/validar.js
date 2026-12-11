import { CATEGORIAS, PRIORIDADES } from '../dominio.js';

export const MAX_JUSTIFICATIVA = 200;
export const MAX_RESUMO = 80;
export const MAX_DESCRICAO = 280;

// Título de até 80 caracteres. Se a IA passar do limite, corta na última palavra inteira
// (com reticências) em vez de descartar a classificação inteira.
export function cortarResumo(texto) {
  const t = (texto || '').replace(/\s+/g, ' ').trim();
  if (t.length <= MAX_RESUMO) return t;
  const corte = t.slice(0, MAX_RESUMO - 1);
  const espaco = corte.lastIndexOf(' ');
  return `${(espaco > 40 ? corte.slice(0, espaco) : corte).replace(/[\s,.;:–-]+$/, '')}…`;
}

// Confere a resposta da IA. Devolve { valida, triagem } ou { valida: false, motivo }.
export function validarTriagem(bruto) {
  let obj = bruto;
  if (typeof bruto === 'string') {
    try {
      obj = JSON.parse(bruto);
    } catch {
      return { valida: false, motivo: 'resposta não é JSON' };
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { valida: false, motivo: 'resposta não é um objeto' };
  if (!CATEGORIAS.includes(obj.tipo)) return { valida: false, motivo: 'tipo fora da lista' };
  if (!PRIORIDADES.includes(obj.prioridade)) return { valida: false, motivo: 'prioridade fora da lista' };
  const justificativa = typeof obj.justificativa === 'string' ? obj.justificativa.trim() : '';
  if (!justificativa) return { valida: false, motivo: 'justificativa vazia' };
  if (justificativa.length > MAX_JUSTIFICATIVA) return { valida: false, motivo: `justificativa com mais de ${MAX_JUSTIFICATIVA} caracteres` };
  if (typeof obj.confianca !== 'number' || !Number.isFinite(obj.confianca) || obj.confianca < 0 || obj.confianca > 1) {
    return { valida: false, motivo: 'confianca fora de 0 a 1' };
  }
  if (typeof obj.foto_valida !== 'boolean') return { valida: false, motivo: 'foto_valida não é booleano' };
  const resumo = typeof obj.resumo === 'string' ? cortarResumo(obj.resumo) : '';
  if (!resumo) return { valida: false, motivo: 'resumo vazio' };
  return {
    valida: true,
    triagem: {
      tipo: obj.tipo,
      prioridade: obj.prioridade,
      justificativa,
      confianca: Math.round(obj.confianca * 100) / 100,
      foto_valida: obj.foto_valida,
      resumo,
      // Vazia ou ausente: null, e quem chama limpa a descrição original por regra.
      descricao_anonimizada: typeof obj.descricao_anonimizada === 'string' && obj.descricao_anonimizada.trim()
        ? obj.descricao_anonimizada.trim().slice(0, MAX_DESCRICAO)
        : null,
    },
  };
}
