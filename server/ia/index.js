import { triarPorRegra } from './regra.js';
import { chamarGemini, TIMEOUT_MS, ESPERA_REPETIR_MS } from './gemini.js';
import { validarTriagem } from './validar.js';

// Lido a cada chamada, para o .env valer sem depender da ordem dos imports.
function config() {
  return {
    provedor: (process.env.IA_PROVEDOR || '').trim().toLowerCase(),
    chave: (process.env.IA_API_KEY || '').trim(),
    modelo: (process.env.IA_MODELO || 'gemini-3.5-flash-lite').trim(),
  };
}

// Só diz se a IA está ligada. Não expõe nenhum valor do .env.
export function estadoIa() {
  const { provedor, chave } = config();
  if (!chave) return { ativa: false, motivo: 'IA_API_KEY vazia' };
  if (provedor !== 'gemini') return { ativa: false, motivo: 'IA_PROVEDOR não suportado' };
  return { ativa: true };
}

// Interface única da triagem: { tipo, prioridade, justificativa, modo, confianca, foto_valida }.
// Sem chave, com erro, timeout ou resposta inválida, classifica por regra (modo "regra").
export async function triar({ fotoBuffer, mimeType, descricao, prefeitura = 'sua cidade', timeoutMs = TIMEOUT_MS, esperaMs = ESPERA_REPETIR_MS }) {
  if (!estadoIa().ativa) return triarPorRegra(descricao);
  const { chave, modelo } = config();
  try {
    const texto = await chamarGemini({ fotoBuffer, mimeType, descricao, prefeitura, chave, modelo, timeoutMs, esperaMs });
    const r = validarTriagem(texto);
    if (!r.valida) throw new Error(`resposta inválida: ${r.motivo}`);
    const t = r.triagem;
    return {
      tipo: t.tipo, prioridade: t.prioridade, justificativa: t.justificativa, modo: 'ia',
      confianca: t.confianca, foto_valida: t.foto_valida, resumo: t.resumo,
    };
  } catch (e) {
    console.warn(`[ia] usando regra: ${e.message}`);
    return triarPorRegra(descricao);
  }
}
