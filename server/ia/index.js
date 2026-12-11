import { triarPorRegra } from './regra.js';
import { chamarGemini, TIMEOUT_MS } from './gemini.js';
import { validarTriagem } from './validar.js';

// Lido a cada chamada, para o .env valer sem depender da ordem dos imports.
function config() {
  return {
    provedor: (process.env.IA_PROVEDOR || '').trim().toLowerCase(),
    chave: (process.env.IA_API_KEY || '').trim(),
    modelo: (process.env.IA_MODELO || 'gemini-2.5-flash').trim(),
  };
}

// Só diz se a IA está ligada. Não expõe nenhum valor do .env.
export function estadoIa() {
  const { provedor, chave } = config();
  if (!chave) return { ativa: false, motivo: 'IA_API_KEY vazia' };
  if (provedor !== 'gemini') return { ativa: false, motivo: 'IA_PROVEDOR não suportado' };
  return { ativa: true };
}

// Interface única da triagem: { tipo, prioridade, justificativa, modo }.
// Sem chave, com erro, timeout ou resposta inválida, classifica por regra (modo "regra").
export async function triar({ fotoBuffer, mimeType, descricao, timeoutMs = TIMEOUT_MS }) {
  if (!estadoIa().ativa) return triarPorRegra(descricao);
  const { chave, modelo } = config();
  try {
    const texto = await chamarGemini({ fotoBuffer, mimeType, descricao, chave, modelo, timeoutMs });
    const r = validarTriagem(texto);
    if (!r.valida) throw new Error(`resposta inválida: ${r.motivo}`);
    return { ...r.triagem, modo: 'ia' };
  } catch (e) {
    console.warn(`[ia] usando regra: ${e.message}`);
    return triarPorRegra(descricao);
  }
}
