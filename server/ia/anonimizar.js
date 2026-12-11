// Limpeza de dados pessoais por expressão regular. Vale no modo regra e também por cima da
// versão anonimizada pela IA, caso ela deixe passar algo. Nomes e números de casa só a IA tira.
export const REMOVIDO = '[removido]';

const PADROES = [
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, // e-mail
  /(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g, // CPF
  /(?<![\w])(?:\+?55[\s.-]?)?(?:\(?\d{2}\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\d)/g, // telefone
  /\b[A-Z]{3}\d[A-Z]\d{2}\b/gi, // placa Mercosul (ABC1D23)
  /\b[A-Z]{3}-?\d{4}\b/gi, // placa antiga (ABC-1234)
];

export function anonimizarPorRegra(texto) {
  let t = String(texto || '');
  for (const re of PADROES) t = t.replace(re, REMOVIDO);
  return t;
}
