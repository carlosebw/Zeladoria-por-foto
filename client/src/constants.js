export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

export const PREFEITURA = 'Prefeitura de Joinville';
export const MUNICIPIO = 'Joinville';

// Valores fixos do formato de troca (ETAPAS.md, seção 4).
export const CATEGORIAS = {
  drenagem: 'Drenagem',
  buraco: 'Buraco e calçamento',
  calcada: 'Calçada',
  poda: 'Poda e roçada',
  iluminacao: 'Iluminação',
  lixo: 'Lixo e entulho',
  outros: 'Outros',
};

export const PRIORIDADES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
export const PESO_PRIORIDADE = { alta: 0, media: 1, baixa: 2 };

export const STATUS = {
  recebida: 'Recebida',
  em_analise: 'Em análise',
  encaminhada: 'Encaminhada',
  resolvida: 'Resolvida',
};
export const STATUS_ORDEM = ['recebida', 'em_analise', 'encaminhada', 'resolvida'];

export const SITUACOES_CONTRATO = {
  vigente: 'Vigente',
  vence_90d: 'Vence em 90 dias',
  vencido: 'Vencido',
  sem_contrato: 'Sem contrato no PNCP',
};

// Abaixo deste valor, a classificação vai para revisão humana (governança: acurácia).
export const CONFIANCA_MINIMA = 0.6;

// Versão do texto de consentimento mostrado ao cidadão (governança: consentimento versionado).
export const CONSENTIMENTO_VERSAO = 'v1-2026-12-11';
export const CONSENTIMENTO_TEXTO =
  'Confirmo que a foto mostra só o problema na rua, sem rostos, placas ou dados pessoais. Sei que a localização e os metadados da foto não são publicados.';

export const LIMITACOES_PADRAO = [
  'Só contratos publicados no PNCP no recorte. Contratos antigos podem não estar no PNCP.',
  'A relação entre tipo de problema e contrato é feita por palavras-chave, portanto aproximada.',
  'O PNCP não informa a regional de cada contrato.',
];
