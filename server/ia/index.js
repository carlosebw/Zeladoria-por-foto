import { triarPorRegra } from './regra.js';
import { chamarGemini, TIMEOUT_MS, ESPERA_REPETIR_MS } from './gemini.js';
import { validarTriagem } from './validar.js';

// Tempo mínimo que precisa sobrar no limite total para valer a pena chamar o modelo reserva.
export const MIN_RESERVA_MS = 1_500;

// Lido a cada chamada, para o .env valer sem depender da ordem dos imports.
function config() {
  return {
    provedor: (process.env.IA_PROVEDOR || '').trim().toLowerCase(),
    chave: (process.env.IA_API_KEY || '').trim(),
    modelo: (process.env.IA_MODELO || 'gemini-3.5-flash-lite').trim(),
    reserva: (process.env.IA_MODELO_RESERVA || '').trim(),
  };
}

// Só diz se a IA está ligada. Não expõe nenhum valor do .env.
export function estadoIa() {
  const { provedor, chave } = config();
  if (!chave) return { ativa: false, motivo: 'IA_API_KEY vazia' };
  if (provedor !== 'gemini') return { ativa: false, motivo: 'IA_PROVEDOR não suportado' };
  return { ativa: true };
}

// Interface única da triagem: { tipo, prioridade, justificativa, modo, confianca, foto_valida, resumo }.
// Ordem: modelo principal (com uma nova tentativa em 429/503); se ele seguir sobrecarregado,
// uma vez o modelo reserva; sem chave, com erro, timeout ou resposta inválida, regra (modo "regra").
// Tudo dentro do mesmo limite total (`timeoutMs`).
export async function triar({ fotoBuffer, mimeType, descricao, prefeitura = 'sua cidade', timeoutMs = TIMEOUT_MS, esperaMs = ESPERA_REPETIR_MS }) {
  if (!estadoIa().ativa) return triarPorRegra(descricao);
  const { chave, modelo, reserva } = config();
  const limite = Date.now() + timeoutMs;
  const pedido = { fotoBuffer, mimeType, descricao, prefeitura, chave, esperaMs };
  try {
    let texto;
    try {
      texto = await chamarGemini({ ...pedido, modelo, timeoutMs });
    } catch (e) {
      const resto = limite - Date.now();
      if (!e.sobrecarga || !reserva || reserva === modelo || resto < MIN_RESERVA_MS) throw e;
      console.warn(`[ia] ${modelo} sobrecarregado; tentando uma vez o reserva ${reserva}`);
      texto = await chamarGemini({ ...pedido, modelo: reserva, timeoutMs: resto, tentativas: 1 });
    }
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
