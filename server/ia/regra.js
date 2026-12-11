// Classificação por palavras da descrição. Usada quando a IA não está disponível.
// As regras são decisão do time e aproximadas. Confiança fixa em 0,5 e nunca rejeita a foto.
import { normalizar } from '../texto.js';

export const CONFIANCA_REGRA = 0.5;

// A primeira que casar vence.
// - "placa" vem primeiro: placa de rua ou de trânsito ainda não tem categoria e vai para outros,
//   mesmo que a descrição cite outra coisa ("placa jogada no mato").
// - "calcada" vem antes de "buraco" para "buraco na calçada" cair em calçada, e não em calçamento de via.
// - "mato" sozinho não é poda (o mato pode ser só o lugar); vale "mato alto" ou "roçada".
// - "calcada" sozinha não vence lixo, entulho ou sacos: "sacos de lixo na calçada" é lixo.
const LIXO = /\b(lixo|entulho|sacos?)\b/;
const TIPOS = [
  ['outros', /\bplacas?\b/],
  ['drenagem', /\b(boca de lobo|bocas de lobo|bueiro|alaga)/],
  ['iluminacao', /\b(poste|lampada|escur)/],
  ['calcada', (t) => /\bcalcada/.test(t) && !LIXO.test(t)],
  ['buraco', /\b(buraco|asfalto|lajota|calcamento)/],
  ['lixo', LIXO],
  ['poda', /\b(galho|arvore|mato alto|rocada)/],
];
const casa = (regra, texto) => (typeof regra === 'function' ? regra(texto) : regra.test(texto));

// Regra de prioridade do README: alta = risco à segurança, alagamento ou via bloqueada.
const ALTA = /\b(alaga|fio|risco|acidente|perigo|bloque|interdit|cratera)/;
const BAIXA = /\b(pichac|estetic)/;

export function triarPorRegra(descricao) {
  const texto = normalizar(descricao);
  const achado = TIPOS.find(([, regra]) => casa(regra, texto));
  const tipo = achado ? achado[0] : 'outros';
  let prioridade = 'media';
  let justificativa = 'Classificado por regra a partir das palavras da descrição.';
  if (ALTA.test(texto)) {
    prioridade = 'alta';
    justificativa = 'Classificado por regra: a descrição indica risco, alagamento ou via bloqueada.';
  } else if (BAIXA.test(texto)) {
    prioridade = 'baixa';
    justificativa = 'Classificado por regra: a descrição indica problema estético.';
  }
  if (tipo === 'outros') {
    justificativa = achado
      ? 'Classificado por regra: placa de rua ou de trânsito, que ainda não tem categoria própria.'
      : 'Classificado por regra: a descrição não indica um tipo conhecido.';
  }
  // Sem IA, o resumo são os primeiros 80 caracteres da descrição do cidadão.
  const resumo = (descricao || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return { tipo, prioridade, justificativa, modo: 'regra', confianca: CONFIANCA_REGRA, foto_valida: true, resumo };
}
