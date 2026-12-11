// ============================================================
// DADOS MOCKADOS. Nada aqui é real. Veja client/MOCKS.md.
// Todo item que imita dado do PNCP leva `mock: true` e aparece
// na tela com a etiqueta "dado de exemplo".
// ============================================================

// MOCK-1: municípios de SC. Os nomes e códigos IBGE são reais, mas a lista é parcial.
// Real: GET /api/ibge/ufs/SC/municipios (back, que consulta a API do IBGE).
export const MUNICIPIOS_MOCK = {
  SC: [
    { ibge: '4201406', nome: 'Araranguá' },
    { ibge: '4202404', nome: 'Blumenau' },
    { ibge: '4205407', nome: 'Florianópolis' },
    { ibge: '4209102', nome: 'Joinville' },
  ],
};

// MOCK-2: municípios que aparecem no seletor do painel (os dois da demo).
export const MUNICIPIOS_PAINEL_MOCK = [
  { ibge: '4205407', nome: 'Florianópolis' },
  { ibge: '4201406', nome: 'Araranguá' },
];

// MOCK-3: contratações. Só Araranguá/iluminação tem registro, para reproduzir o caso da demo.
// Os textos e links são de exemplo. Real: tabela `contratacao` preenchida pela coleta do PNCP.
export const CONTRATACOES_MOCK = {
  '4201406:iluminacao': {
    situacao: 'licitacao_em_andamento',
    tipo: 'licitacao',
    objeto: '[EXEMPLO] Aquisição de luminárias públicas LED para a rede de iluminação pública',
    trechoCasado: 'luminárias públicas LED',
    link: 'https://pncp.gov.br/app/editais',
    consultadoEm: '2025-01-01T12:00:00.000Z',
    mock: true,
  },
};

// MOCK-4: fotos de exemplo geradas como SVG. Real: fotos de /seed/fotos, borradas pelo back.
function placeholderFoto(rotulo, cor) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">` +
    `<rect width="100%" height="100%" fill="${cor}"/>` +
    `<text x="50%" y="46%" font-family="sans-serif" font-size="28" fill="#fff" text-anchor="middle">FOTO DE EXEMPLO</text>` +
    `<text x="50%" y="56%" font-family="sans-serif" font-size="22" fill="#fff" text-anchor="middle">${rotulo}</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const COR = {
  iluminacao: '#5b6b8a',
  buraco: '#7a5c3e',
  lixo: '#5f7a4a',
  poda: '#3f7a5f',
  calcada: '#8a6b5b',
  outros: '#666666',
};

const diasAtras = (d) => new Date(Date.now() - d * 86400000).toISOString();

function mk(id, ibge, descricao, cat, prio, status, dias, extra = {}) {
  const pendente = extra.pendente === true;
  return {
    id,
    protocolo: `ZEL-EXEMPLO${String(id).padStart(2, '0')}`,
    municipioIbge: ibge,
    descricao,
    fotoUrl: placeholderFoto(cat, COR[cat]),
    status,
    criadaEm: diasAtras(dias),
    atualizadaEm: diasAtras(dias),
    triagemPendente: pendente,
    triagem: {
      categoriaIa: pendente ? 'outros' : cat,
      prioridadeIa: pendente ? 'media' : prio,
      justificativaIa: pendente
        ? 'Triagem pendente: resposta da IA inválida. Análise manual necessária.'
        : extra.justificativa || 'Justificativa de exemplo da IA.',
      categoriaFinal: null,
      prioridadeFinal: null,
      modo: 'simulado',
      revisada: false,
    },
  };
}

// MOCK-5: ocorrências iniciais. Real: tabelas `ocorrencia` e `triagem`, criadas pelo fluxo do cidadão e pelo seed.
export function OCORRENCIAS_SEED() {
  const F = '4205407';
  const A = '4201406';
  return [
    mk(1, F, 'Buraco grande na rua, carros desviam para a contramão.', 'buraco', 'alta', 'recebida', 1, { justificativa: 'Buraco profundo em via com tráfego, risco de acidente.' }),
    mk(2, F, 'Asfalto afundado perto da escola.', 'buraco', 'alta', 'em_analise', 3, { justificativa: 'Afundamento perto de escola aumenta o risco.' }),
    mk(3, F, 'Buraco pequeno na esquina.', 'buraco', 'media', 'recebida', 5, { justificativa: 'Buraco raso, sem risco imediato.' }),
    mk(4, F, 'Lixo acumulado na calçada há uma semana.', 'lixo', 'media', 'recebida', 6, { justificativa: 'Acúmulo de lixo atrai pragas, sem bloqueio de via.' }),
    mk(5, F, 'Entulho jogado no terreno baldio.', 'lixo', 'baixa', 'encaminhada', 9, { justificativa: 'Descarte irregular sem risco imediato.' }),
    mk(6, F, 'Galho grande ameaça cair na fiação.', 'poda', 'alta', 'recebida', 2, { justificativa: 'Galho próximo da fiação pode causar queda de energia.' }),
    mk(7, F, 'Foto sem descrição clara.', 'outros', 'media', 'recebida', 0, { pendente: true }),
    mk(8, A, 'Poste apagado na rua principal do bairro.', 'iluminacao', 'alta', 'recebida', 1, { justificativa: 'Poste apagado em via principal prejudica a segurança à noite.' }),
    mk(9, A, 'Duas lâmpadas queimadas na praça.', 'iluminacao', 'media', 'em_analise', 4, { justificativa: 'Iluminação parcial na praça, uso noturno reduzido.' }),
    mk(10, A, 'Calçada quebrada em frente ao posto de saúde.', 'calcada', 'media', 'recebida', 7, { justificativa: 'Calçada quebrada dificulta acesso de idosos e cadeirantes.' }),
  ];
}

// MOCK-6: regras da triagem simulada. Real: provedor de visão no back (ou triagem fixa do modo simulado).
export const REGRAS_TRIAGEM_MOCK = [
  { re: /poste|luz|lampada|luminaria|escuro|apagad/, categoria: 'iluminacao', prioridade: 'alta', justificativa: 'Falha de iluminação pública afeta a segurança à noite.' },
  { re: /buraco|asfalto|cratera|via afundada/, categoria: 'buraco', prioridade: 'alta', justificativa: 'Buraco em via pública pode causar acidentes.' },
  { re: /lixo|entulho|sujeira|residuo/, categoria: 'lixo', prioridade: 'media', justificativa: 'Acúmulo de lixo atrai pragas e prejudica a limpeza urbana.' },
  { re: /arvore|galho|poda|mato/, categoria: 'poda', prioridade: 'media', justificativa: 'Vegetação fora de controle pode atrapalhar a via ou a fiação.' },
  { re: /calcada|passeio/, categoria: 'calcada', prioridade: 'baixa', justificativa: 'Calçada danificada dificulta a circulação de pedestres.' },
];
// Palavras que fazem o mock devolver foto_valida = false. Real: decisão da IA.
export const PALAVRAS_FOTO_INVALIDA_MOCK = /selfie|festa|comida|gato|cachorro|churrasco/;
// Palavra que faz o mock devolver "triagem pendente". Real: JSON inválido ou erro da IA.
export const PALAVRA_PENDENTE_MOCK = /pendente/;

// MOCK-7: senha do painel no modo mock. Real: senha do .env do back (questão aberta 1).
export const SENHA_PAINEL_MOCK = 'demo';
