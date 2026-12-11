// ============================================================
// DADOS DO MODO DEMONSTRAÇÃO. Veja client/MOCKS.md.
// - Contratos: REAIS, tirados do PNCP por scripts/gerar-fixture-pncp.ps1.
// - Ocorrências, fotos e classificação: de exemplo.
// ============================================================
import FIXTURE from './contratos_joinville_2026.json';

export const FIXTURE_CONTRATOS = FIXTURE;

// MOCK-1: classificação por regras de palavras na descrição. Real: IA no back.
// A ordem importa: a primeira regra que casar vence.
export const REGRAS_TRIAGEM = [
  {
    categoria: 'drenagem',
    re: /boca de lobo|bueiro|alag|enchent|drenag|galeria|agua parada|escoamento|esgoto pluvial/,
    prioridade: 'media',
    justificativa: 'Problema na rede de drenagem: pode causar alagamento quando chover.',
  },
  {
    categoria: 'iluminacao',
    re: /poste|lampada|luminaria|iluminacao|apagad|escuro|sem luz/,
    prioridade: 'media',
    justificativa: 'Falha de iluminação pública reduz a segurança à noite.',
  },
  {
    categoria: 'calcada',
    re: /calcada|passeio|meio.?fio/,
    prioridade: 'baixa',
    justificativa: 'Calçada danificada dificulta a passagem de pedestres.',
  },
  {
    categoria: 'buraco',
    re: /buraco|asfalto|cratera|lajota|paralelep|calcamento|pavimento|afundad/,
    prioridade: 'media',
    justificativa: 'Dano no calçamento da via pode causar acidentes e piora com o tempo.',
  },
  {
    categoria: 'poda',
    re: /arvore|galho|poda|mato|rocada|vegetacao|capim/,
    prioridade: 'baixa',
    justificativa: 'Vegetação sem manutenção atrapalha a via ou a visibilidade.',
  },
  {
    categoria: 'lixo',
    re: /lixo|entulho|residuo|descarte|sujeira/,
    prioridade: 'baixa',
    justificativa: 'Descarte irregular atrai pragas e suja o espaço público.',
  },
];

// Palavras que sobem a prioridade para alta (risco à segurança, alagamento ou via bloqueada).
export const PALAVRAS_RISCO = /risco|perigo|acidente|bloque|interdit|crianca|escola|hospital|fiacao|caindo|caiu|invadindo|alagando|idoso|cadeirante/;

// Palavras que fazem o mock recusar a foto. Real: decisão da IA (foto não é problema urbano).
export const PALAVRAS_FOTO_INVALIDA = /selfie|festa|comida|gato|cachorro|churrasco/;

// MOCK-2: fotos de exemplo geradas em SVG. Real: foto enviada pelo cidadão.
const COR = {
  drenagem: '#1E5A8A',
  buraco: '#6B4F2E',
  calcada: '#7A6455',
  poda: '#2F6B4A',
  iluminacao: '#3B4A6B',
  lixo: '#5A6B2F',
  outros: '#64748B',
};
// Fotos reais do Wikimedia Commons (as mesmas do seed do back, seed/fotos/). Créditos: public/fotos-demo/CREDITOS.md.
export const fotoDemo = (arquivo) => `/fotos-demo/${arquivo}`;

export function fotoExemplo(categoria, rotulo) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420">` +
    `<rect width="100%" height="100%" fill="${COR[categoria] || COR.outros}"/>` +
    `<text x="50%" y="45%" font-family="sans-serif" font-size="26" fill="#fff" text-anchor="middle">FOTO DE EXEMPLO</text>` +
    `<text x="50%" y="56%" font-family="sans-serif" font-size="20" fill="#fff" text-anchor="middle">${rotulo}</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// MOCK-3: ocorrências iniciais (de exemplo). Real: data/ocorrencias.json no back.
// `diasAtras` e os passos do histórico são convertidos em datas reais ao criar o estado.
export const OCORRENCIAS_SEED = [
  {
    id: 1,
    fotoArquivo: 'bueiro.jpg',
    fotoCredito: 'Ellin Beltz, CC BY-SA 3.0',
    protocolo: 'ZEL-EXEMPLO1',
    diasAtras: 2,
    descricao: 'Boca de lobo entupida, a água está invadindo a calçada quando chove.',
    bairro: 'Iririú',
    endereco: 'Em frente ao ponto de ônibus',
    status: 'em_analise',
    passos: [['recebida', 2], ['em_analise', 1]],
    confirmacoes: 3,
    ia: { tipo: 'drenagem', prioridade: 'alta', justificativa: 'Boca de lobo obstruída com risco de alagamento.', modo: 'regra', confianca: 0.86 },
  },
  {
    id: 2,
    fotoArquivo: 'buraco.jpg',
    fotoCredito: 'Santeri Viinamäki, CC BY-SA 4.0',
    protocolo: 'ZEL-EXEMPLO2',
    diasAtras: 4,
    descricao: 'Lajotas soltas no meio da rua, carros desviando.',
    bairro: 'Costa e Silva',
    endereco: 'Perto da escola',
    status: 'recebida',
    passos: [['recebida', 4]],
    confirmacoes: 1,
    ia: { tipo: 'buraco', prioridade: 'alta', justificativa: 'Calçamento solto em via com tráfego, perto de escola.', modo: 'regra', confianca: 0.84 },
  },
  {
    id: 3,
    fotoArquivo: 'poste.jpg',
    fotoCredito: 'Joydeep, CC BY-SA 3.0',
    protocolo: 'ZEL-EXEMPLO3',
    diasAtras: 1,
    descricao: 'Poste apagado na esquina, rua muito escura à noite.',
    bairro: 'Aventureiro',
    endereco: 'Esquina com a praça',
    status: 'recebida',
    passos: [['recebida', 1]],
    confirmacoes: 0,
    ia: { tipo: 'iluminacao', prioridade: 'media', justificativa: 'Falha de iluminação pública reduz a segurança à noite.', modo: 'regra', confianca: 0.78 },
  },
  {
    id: 4,
    fotoArquivo: 'placa.jpg',
    fotoCredito: 'Kenneth Allen, CC BY-SA 2.0',
    protocolo: 'ZEL-EXEMPLO4',
    diasAtras: 6,
    descricao: 'Mato alto na margem da via, cobrindo a placa de pare.',
    bairro: 'Floresta',
    endereco: 'Margem da avenida',
    status: 'encaminhada',
    passos: [['recebida', 6], ['em_analise', 5], ['encaminhada', 4]],
    confirmacoes: 2,
    tipo: 'poda',
    prioridade: 'media',
    contrato_id: '83169623000110-2-000138/2026',
    status_contrato: 'encontrado',
    ia: { tipo: 'poda', prioridade: 'baixa', justificativa: 'Vegetação sem manutenção atrapalha a via ou a visibilidade.', modo: 'regra', confianca: 0.72 },
  },
  {
    id: 5,
    fotoArquivo: 'lajota.jpg',
    fotoCredito: 'Alan Stanton, CC BY-SA 2.0',
    protocolo: 'ZEL-EXEMPLO5',
    diasAtras: 3,
    descricao: 'Calçada quebrada, idosos tropeçando.',
    bairro: 'Centro',
    endereco: 'Em frente à farmácia',
    status: 'recebida',
    passos: [['recebida', 3]],
    confirmacoes: 0,
    ia: { tipo: 'calcada', prioridade: 'alta', justificativa: 'Calçada danificada com risco de queda para idosos.', modo: 'regra', confianca: 0.81 },
  },
  {
    id: 6,
    fotoArquivo: 'lixo.jpg',
    fotoCredito: 'Syced, CC0',
    protocolo: 'ZEL-EXEMPLO6',
    diasAtras: 10,
    descricao: 'Entulho descartado na beira da rua.',
    bairro: 'Itaum',
    endereco: 'Terreno ao lado do mercado',
    status: 'resolvida',
    passos: [['recebida', 10], ['em_analise', 9], ['encaminhada', 8], ['resolvida', 5]],
    confirmacoes: 0,
    tipo: 'lixo',
    prioridade: 'baixa',
    status_contrato: 'nao_encontrado_no_pncp',
    ia: { tipo: 'lixo', prioridade: 'baixa', justificativa: 'Descarte irregular atrai pragas e suja o espaço público.', modo: 'regra', confianca: 0.74 },
  },
  {
    id: 7,
    fotoArquivo: 'arvore.jpg',
    fotoCredito: 'Retired electrician, CC0',
    protocolo: 'ZEL-EXEMPLO7',
    diasAtras: 0,
    descricao: 'Tem alguma coisa estranha na rua.',
    bairro: 'Glória',
    endereco: '',
    status: 'recebida',
    passos: [['recebida', 0]],
    confirmacoes: 0,
    ia: { tipo: 'outros', prioridade: 'media', justificativa: 'A descrição não permite identificar o tipo de problema com segurança.', modo: 'regra', confianca: 0.3 },
  },
  {
    id: 8,
    protocolo: 'ZEL-EXEMPLO8',
    diasAtras: 1,
    semFoto: true,
    descricao: 'Buraco grande no asfalto da avenida, carros freando em cima. Estou dirigindo, não deu para tirar foto.',
    bairro: 'Boa Vista',
    endereco: 'Avenida, sentido centro',
    status: 'recebida',
    passos: [['recebida', 1]],
    confirmacoes: 1,
    ia: { tipo: 'buraco', prioridade: 'alta', justificativa: 'Buraco em via com tráfego, com risco de acidente. Registro sem foto: classificado só pelo texto.', modo: 'regra', confianca: 0.52 },
  },
];
