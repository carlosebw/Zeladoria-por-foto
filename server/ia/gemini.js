// Provedor Gemini via fetch, sem SDK. A chave vai só no cabeçalho x-goog-api-key
// e nunca entra em log, erro ou resposta.
import { CATEGORIAS, PRIORIDADES } from '../dominio.js';

export const TIMEOUT_MS = 15_000; // limite total, somando as tentativas
export const ESPERA_REPETIR_MS = 1_000;
const REPETIR_EM = new Set([429, 503]); // excesso de chamadas e sobrecarga do Google

// O nome da prefeitura vem de cada envio; o resto do texto é o mesmo para todas.
export const instrucao = (prefeitura) =>
  `Você faz a triagem de ocorrências de zeladoria urbana da Prefeitura de ${prefeitura}. ` +
  'Analise a foto e a descrição do cidadão. Classifique o tipo do problema e a prioridade. ' +
  'Prioridade alta quando há risco à segurança ou ao trânsito, como buraco em via movimentada, fio exposto ou alagamento. ' +
  'Falta de iluminação pública em via ou praça é risco à segurança: prioridade alta. ' +
  'Média quando atrapalha mas não oferece risco imediato. Baixa quando é estético ou pontual. ' +
  'Justificativa em português, uma frase, até 200 caracteres. ' +
  'Se a foto não mostrar um problema urbano, use tipo outros e explique na justificativa. ' +
  // Acréscimo para os campos novos da seção 4:
  'Em confianca, informe de 0 a 1 o quanto você tem certeza da classificação. ' +
  'Se a foto não confirma o que a descrição diz, ou as duas divergem, use confiança abaixo de 0,6. ' +
  'Use foto_valida false quando a foto não mostrar um problema urbano. ' +
  'Escreva a justificativa em português correto, com acentuação. ' +
  'Em resumo, escreva um título objetivo de até 80 caracteres para o fiscal, em português correto, ' +
  'sem nomes de pessoas, telefones, placas de veículos ou outros dados pessoais. ' +
  'Exemplo: "Boca de lobo obstruída com água na pista". ' +
  'Em descricao_anonimizada, devolva a descrição do cidadão sem nomes de pessoas, telefones, e-mails, CPF, ' +
  'placas de veículos e números de casa, trocando cada um por [removido]; o resto fica igual. ' +
  'Nunca repita nomes, telefones, documentos ou placas no resumo nem na justificativa. ' +
  'Quando não houver foto, classifique só pela descrição e use foto_valida true.';

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    tipo: { type: 'STRING', enum: CATEGORIAS },
    prioridade: { type: 'STRING', enum: PRIORIDADES },
    justificativa: { type: 'STRING' },
    confianca: { type: 'NUMBER', minimum: 0, maximum: 1 },
    foto_valida: { type: 'BOOLEAN' },
    resumo: { type: 'STRING' },
    descricao_anonimizada: { type: 'STRING' },
  },
  required: ['tipo', 'prioridade', 'justificativa', 'confianca', 'foto_valida', 'resumo', 'descricao_anonimizada'],
  propertyOrdering: ['tipo', 'prioridade', 'resumo', 'justificativa', 'confianca', 'foto_valida', 'descricao_anonimizada'],
};

// Tira qualquer cópia da chave de um texto antes de ele ir para o log.
const semChave = (texto, chave) => (chave ? String(texto).split(chave).join('[chave]') : String(texto));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function montarCorpo({ fotoBuffer, mimeType, descricao, modelo, prefeitura }) {
  const generationConfig = { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.2 };
  // No 2.5 Flash o "raciocínio" pode ser desligado, o que corta a espera.
  if (/2\.5-flash/.test(modelo)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  return {
    system_instruction: { parts: [{ text: instrucao(prefeitura) }] },
    contents: [{
      role: 'user',
      // Sem foto, vai só o texto.
      parts: [
        ...(fotoBuffer ? [{ inline_data: { mime_type: mimeType, data: fotoBuffer.toString('base64') } }] : []),
        { text: `Descrição do cidadão: """${descricao}"""${fotoBuffer ? '' : '\n(Enviada sem foto.)'}` },
      ],
    }],
    generationConfig,
  };
}

// Devolve o texto JSON gerado pelo modelo. Em 429 ou 503, espera 1 s e tenta de novo, até
// `tentativas` vezes, dentro do limite. Lança erro (sem a chave) em qualquer falha; quando a
// última resposta foi 429 ou 503, o erro vem com `sobrecarga: true` (aí vale tentar o reserva).
export async function chamarGemini({
  fotoBuffer, mimeType, descricao, prefeitura = 'sua cidade', chave, modelo,
  timeoutMs = TIMEOUT_MS, esperaMs = ESPERA_REPETIR_MS, tentativas = 2,
}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`;
  const body = JSON.stringify(montarCorpo({ fotoBuffer, mimeType, descricao, modelo, prefeitura }));
  const limite = Date.now() + timeoutMs;
  const estourou = () => new Error(`sem resposta em ${timeoutMs / 1000} s`);

  for (let tentativa = 1; ; tentativa++) {
    const resto = limite - Date.now();
    if (resto <= 0) throw estourou();

    let resp;
    let json;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
        body,
        signal: AbortSignal.timeout(resto),
      });
      json = await resp.json().catch(() => null);
    } catch (e) {
      if (e.name === 'TimeoutError' || e.name === 'AbortError') throw estourou();
      throw new Error(semChave(`falha de rede: ${e.cause?.code || e.message}`, chave));
    }

    if (REPETIR_EM.has(resp.status) && tentativa < tentativas && limite - Date.now() > esperaMs) {
      console.warn(`[ia] HTTP ${resp.status} do ${modelo}, nova tentativa em ${esperaMs / 1000} s`);
      await esperar(esperaMs);
      continue;
    }
    if (!resp.ok) {
      const det = json?.error ? `${json.error.status || ''} ${json.error.message || ''}`.trim() : '';
      const e = new Error(semChave(`HTTP ${resp.status} do ${modelo}${tentativa > 1 ? ` (${tentativa}ª tentativa)` : ''}${det ? `: ${det.slice(0, 200)}` : ''}`, chave));
      e.sobrecarga = REPETIR_EM.has(resp.status);
      throw e;
    }
    if (json?.promptFeedback?.blockReason) throw new Error(`bloqueado: ${json.promptFeedback.blockReason}`);
    const cand = json?.candidates?.[0];
    const texto = cand?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!texto) throw new Error(`resposta vazia (finishReason: ${cand?.finishReason || 'nenhum'})`);
    return texto;
  }
}
