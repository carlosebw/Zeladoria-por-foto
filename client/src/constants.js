export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

export const CATEGORIAS = {
  iluminacao: 'Iluminação',
  buraco: 'Buraco',
  lixo: 'Lixo',
  poda: 'Poda',
  calcada: 'Calçada',
  outros: 'Outros',
};

export const PRIORIDADES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

export const STATUS = {
  recebida: 'Recebida',
  em_analise: 'Em análise',
  encaminhada: 'Encaminhada',
  resolvida: 'Resolvida',
};
export const STATUS_ORDEM = ['recebida', 'em_analise', 'encaminhada', 'resolvida'];

export const SITUACOES = {
  contrato_vigente: 'Contrato vigente',
  licitacao_em_andamento: 'Licitação em andamento',
  sem_contratacao: 'Sem contratação publicada',
};

// Limite de "muitas ocorrências" para destacar lacuna (R4.4). O valor real vem do back (resumo.limite).
export const LIMITE_LACUNA_PADRAO = 3;

// Texto exigido pelo pedido (R4.6). Manter idêntico.
export const LIMITACAO =
  'Nem todo município publica suas contratações no PNCP e a relação categoria x contrato é feita por palavras-chave, portanto aproximada.';

export const UFS = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO',
];
