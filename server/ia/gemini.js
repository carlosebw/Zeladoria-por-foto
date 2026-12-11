// Provedor Gemini via fetch, sem SDK. A chave vai só no cabeçalho x-goog-api-key
// e nunca entra em log, erro ou resposta.
import { CATEGORIAS, PRIORIDADES } from '../dominio.js';

export const TIMEOUT_MS = 10_000;

export const INSTRUCAO =
  'Você faz a triagem de ocorrências de zeladoria urbana da Prefeitura de Joinville. ' +
  'Analise a foto e a descrição do cidadão. Classifique o tipo do problema e a prioridade. ' +
  'Prioridade alta quando há risco à segurança ou ao trânsito, como buraco em via movimentada, fio exposto ou alagamento. ' +
  'Média quando atrapalha mas não oferece risco imediato. Baixa quando é estético ou pontual. ' +
  'Justificativa em português, uma frase, até 200 caracteres. ' +
  'Se a foto não mostrar um problema urbano, use tipo outros e explique na justificativa.';

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    tipo: { type: 'STRING', enum: CATEGORIAS },
    prioridade: { type: 'STRING', enum: PRIORIDADES },
    justificativa: { type: 'STRING' },
  },
  required: ['tipo', 'prioridade', 'justificativa'],
  propertyOrdering: ['tipo', 'prioridade', 'justificativa'],
};

// Tira qualquer cópia da chave de um texto antes de ele ir para o log.
const semChave = (texto, chave) => (chave ? String(texto).split(chave).join('[chave]') : String(texto));

// Devolve o texto JSON gerado pelo modelo. Lança erro (sem a chave) em qualquer falha.
export async function chamarGemini({ fotoBuffer, mimeType, descricao, chave, modelo, timeoutMs = TIMEOUT_MS }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`;
  const generationConfig = {
    responseMimeType: 'application/json',
    responseSchema: SCHEMA,
    temperature: 0.2,
  };
  // No 2.5 Flash o "raciocínio" pode ser desligado, o que corta a espera.
  if (/2\.5-flash/.test(modelo)) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  const corpo = {
    system_instruction: { parts: [{ text: INSTRUCAO }] },
    contents: [{
      role: 'user',
      parts: [
        { inline_data: { mime_type: mimeType, data: fotoBuffer.toString('base64') } },
        { text: `Descrição do cidadão: """${descricao}"""` },
      ],
    }],
    generationConfig,
  };

  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Error(`sem resposta em ${timeoutMs / 1000} s`);
    throw new Error(semChave(`falha de rede: ${e.cause?.code || e.message}`, chave));
  }

  const json = await resp.json().catch(() => null);
  if (!resp.ok) {
    const det = json?.error ? `${json.error.status || ''} ${json.error.message || ''}`.trim() : '';
    throw new Error(semChave(`HTTP ${resp.status}${det ? `: ${det.slice(0, 200)}` : ''}`, chave));
  }
  if (json?.promptFeedback?.blockReason) throw new Error(`bloqueado: ${json.promptFeedback.blockReason}`);
  const cand = json?.candidates?.[0];
  const texto = cand?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!texto) throw new Error(`resposta vazia (finishReason: ${cand?.finishReason || 'nenhum'})`);
  return texto;
}
