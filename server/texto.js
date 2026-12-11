// Minúsculas, sem acento e com espaços simples. Usado nas regras e na comparação de bairros.
export const normalizar = (s) =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
