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

// Registro de que o cidadão viu o aviso de privacidade (versão do texto).
// A base legal do tratamento é a execução de políticas públicas (LGPD, art. 7º, III, e art. 23), não o consentimento:
// a caixa registra ciência do aviso e a declaração de que a foto não traz pessoas nem placas.
export const CONSENTIMENTO_VERSAO = 'v2-2026-12-11';
export const CONSENTIMENTO_TEXTO =
  'Li o aviso de privacidade. Confirmo que a foto mostra só o problema na rua, sem rostos, placas ou dados pessoais.';

// Sem foto a classificação depende só do texto: a confiança cai e o fiscal revisa.
export const FATOR_CONFIANCA_SEM_FOTO = 0.7;

// Área aproximada de cada município (retângulo com folga), por código IBGE. Serve para recusar
// localização fora da cidade escolhida (ex.: GPS em Florianópolis num registro para Joinville).
export const AREAS_MUNICIPIO = {
  '4209102': { nome: 'Joinville', centro: { lat: -26.3045, lng: -48.8487 }, lat: [-26.5, -26.0], lng: [-49.3, -48.65] },
  '4202404': { nome: 'Blumenau', centro: { lat: -26.9194, lng: -49.0661 }, lat: [-27.12, -26.68], lng: [-49.35, -48.9] },
};
// Política de retenção (LGPD, art. 15 e 16): foto e descrição são eliminadas depois da resolução.
// O protocolo, o tipo, o bairro e as datas ficam, sem dado pessoal, para estatística e prestação de contas.
export const DIAS_RETENCAO_APOS_RESOLUCAO = 90;

// Contato do encarregado de dados da prefeitura (LGPD, art. 41). Preencher com o canal oficial.
export const CONTATO_ENCARREGADO = '[canal do encarregado de dados da prefeitura]';

export const LIMITACOES_PADRAO = [
  'Só contratos publicados no PNCP no recorte. Contratos antigos podem não estar no PNCP.',
  'A relação entre tipo de problema e contrato é feita por palavras-chave, portanto aproximada.',
  'O PNCP não informa a regional de cada contrato.',
];
