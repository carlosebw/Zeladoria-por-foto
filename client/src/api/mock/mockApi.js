// API mockada. Mesmas funções e formatos de retorno de realApi.js.
// O estado fica no localStorage e é relido a cada operação, então o app do cidadão
// e o painel, em abas do mesmo navegador, enxergam as mesmas ocorrências.
import {
  MUNICIPIOS_MOCK,
  MUNICIPIOS_PAINEL_MOCK,
  CONTRATACOES_MOCK,
  OCORRENCIAS_SEED,
  REGRAS_TRIAGEM_MOCK,
  PALAVRAS_FOTO_INVALIDA_MOCK,
  PALAVRA_PENDENTE_MOCK,
  SENHA_PAINEL_MOCK,
} from './mockData.js';
import { LIMITE_LACUNA_PADRAO, CATEGORIAS, LIMITACAO } from '../../constants.js';

// v2: corrige o código IBGE de Araranguá (4201406). Trocar a chave descarta o estado antigo.
const KEY = 'zel_mock_db_v2';
const AUTH_KEY = 'zel_painel_ok';

function carregar() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* banco corrompido: recria abaixo */
  }
  const novo = { ocorrencias: OCORRENCIAS_SEED(), previas: {}, proximoId: 100 };
  gravar(novo);
  return novo;
}
function gravar(estado) {
  try {
    localStorage.setItem(KEY, JSON.stringify(estado));
  } catch (e) {
    console.warn('[mock] não foi possível gravar no localStorage', e);
  }
}
// Cada operação relê o localStorage. Assim uma aba não sobrescreve o que a outra gravou.
const lerDb = () => carregar();
const PREVIA_VALIDADE_MS = 30 * 60 * 1000;

const esperar = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// MOCK: reduz a foto para caber no localStorage. NÃO borra rostos nem placas.
function arquivoParaDataUrl(arquivo, maximo = 640) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, maximo / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler a imagem.'));
    };
    img.src = url;
  });
}

function triarMock(descricao) {
  const texto = semAcento(descricao || '');
  if (PALAVRAS_FOTO_INVALIDA_MOCK.test(texto)) {
    return { fotoValida: false };
  }
  if (PALAVRA_PENDENTE_MOCK.test(texto)) {
    return { fotoValida: true, pendente: true };
  }
  const regra = REGRAS_TRIAGEM_MOCK.find((r) => r.re.test(texto));
  return regra
    ? { fotoValida: true, categoria: regra.categoria, prioridade: regra.prioridade, justificativa: regra.justificativa }
    : { fotoValida: true, categoria: 'outros', prioridade: 'baixa', justificativa: 'Não foi possível identificar o tipo de problema com segurança.' };
}

function protocoloNovo() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let cod = '';
  for (let i = 0; i < 8; i++) cod += letras[Math.floor(Math.random() * letras.length)];
  return `ZEL-${cod}`;
}

const categoriaEfetiva = (o) => o.triagem.categoriaFinal || o.triagem.categoriaIa;
const prioridadeEfetiva = (o) => o.triagem.prioridadeFinal || o.triagem.prioridadeIa;

function contratacaoDe(municipioIbge, categoria) {
  const achada = CONTRATACOES_MOCK[`${municipioIbge}:${categoria}`];
  if (achada) return achada;
  return {
    situacao: 'sem_contratacao',
    nota: categoria === 'outros' ? 'Categoria sem relação automática com contratações.' : null,
    mock: true,
  };
}

function itemLista(o) {
  return {
    id: o.id,
    protocolo: o.protocolo,
    municipioIbge: o.municipioIbge,
    descricao: o.descricao,
    fotoUrl: o.fotoUrl,
    status: o.status,
    criadaEm: o.criadaEm,
    categoria: categoriaEfetiva(o),
    prioridade: prioridadeEfetiva(o),
    triagemPendente: o.triagemPendente,
    revisada: o.triagem.revisada,
  };
}

const PESO = { alta: 0, media: 1, baixa: 2 };

// ---------------- Público ----------------

export async function obterMeta() {
  await esperar(100);
  return {
    modoSimulado: true,
    fonte: 'PNCP e IBGE (no modo mock, os dados de contratação são de exemplo)',
    dataRecorte: new Date().toISOString(),
    limitacao: LIMITACAO,
    dadosMockados: true,
  };
}

export async function listarMunicipios(uf) {
  await esperar(150);
  return MUNICIPIOS_MOCK[uf] || [];
}

export async function criarPrevia({ foto, descricao, municipioIbge }) {
  await esperar(900);
  const triagem = triarMock(descricao);
  if (!triagem.fotoValida) {
    return {
      rejeitada: true,
      aviso: 'Esta foto não parece mostrar um problema urbano. Tire outra foto do local e envie de novo.',
    };
  }
  const fotoUrl = await arquivoParaDataUrl(foto);
  const previaId = `previa-${Date.now()}`;
  const previa = {
    previaId,
    fotoUrl,
    descricao,
    municipioIbge,
    triagemPendente: !!triagem.pendente,
    triagem: triagem.pendente
      ? { categoria: 'outros', prioridade: 'media', justificativa: 'Triagem pendente: análise manual.' }
      : { categoria: triagem.categoria, prioridade: triagem.prioridade, justificativa: triagem.justificativa },
  };
  const db = lerDb();
  const agora = Date.now();
  // Prévias não confirmadas expiram, como no back (design.md, seção 8).
  for (const [k, p] of Object.entries(db.previas)) {
    if (!p.criadaEm || agora - p.criadaEm > PREVIA_VALIDADE_MS) delete db.previas[k];
  }
  db.previas[previaId] = { ...previa, criadaEm: agora };
  gravar(db);
  return previa;
}

export async function confirmarPrevia(previaId) {
  await esperar(500);
  const db = lerDb();
  const previa = db.previas[previaId];
  if (!previa) throw new Error('Esta prévia expirou. Envie a foto de novo.');
  const id = db.proximoId++;
  const agora = new Date().toISOString();
  const protocolo = protocoloNovo();
  db.ocorrencias.unshift({
    id,
    protocolo,
    municipioIbge: previa.municipioIbge,
    descricao: previa.descricao,
    fotoUrl: previa.fotoUrl,
    status: 'recebida',
    criadaEm: agora,
    atualizadaEm: agora,
    triagemPendente: previa.triagemPendente,
    triagem: {
      categoriaIa: previa.triagem.categoria,
      prioridadeIa: previa.triagem.prioridade,
      justificativaIa: previa.triagem.justificativa,
      categoriaFinal: null,
      prioridadeFinal: null,
      modo: 'simulado',
      revisada: false,
    },
  });
  delete db.previas[previaId];
  gravar(db);
  return { protocolo };
}

export async function consultarProtocolo(protocolo) {
  await esperar(300);
  const alvo = (protocolo || '').trim().toUpperCase();
  const o = lerDb().ocorrencias.find((x) => x.protocolo === alvo);
  if (!o) return null;
  return { protocolo: o.protocolo, status: o.status, atualizadaEm: o.atualizadaEm };
}

// ---------------- Painel ----------------

export function estaAutenticado() {
  return sessionStorage.getItem(AUTH_KEY) === '1';
}
export async function entrar(senha) {
  await esperar(300);
  if (senha !== SENHA_PAINEL_MOCK) throw new Error('Senha incorreta.');
  sessionStorage.setItem(AUTH_KEY, '1');
}
export function sair() {
  sessionStorage.removeItem(AUTH_KEY);
}

export async function listarMunicipiosPainel() {
  return MUNICIPIOS_PAINEL_MOCK;
}

export async function listarOcorrencias({ municipioIbge }) {
  await esperar(200);
  return lerDb().ocorrencias
    .filter((o) => o.municipioIbge === municipioIbge)
    .map(itemLista)
    .sort((a, b) => {
      const dp = PESO[a.prioridade] - PESO[b.prioridade];
      return dp !== 0 ? dp : new Date(a.criadaEm) - new Date(b.criadaEm);
    });
}

export async function obterOcorrencia(id) {
  await esperar(150);
  const o = lerDb().ocorrencias.find((x) => x.id === Number(id));
  if (!o) return null;
  return {
    ...itemLista(o),
    atualizadaEm: o.atualizadaEm,
    triagem: o.triagem,
    contratacao: contratacaoDe(o.municipioIbge, categoriaEfetiva(o)),
  };
}

export async function atualizarOcorrencia(id, { aceitar, categoriaFinal, prioridadeFinal, status }) {
  await esperar(300);
  const db = lerDb();
  const o = db.ocorrencias.find((x) => x.id === Number(id));
  if (!o) throw new Error('Ocorrência não encontrada.');
  if (aceitar) {
    o.triagem.categoriaFinal = o.triagem.categoriaIa;
    o.triagem.prioridadeFinal = o.triagem.prioridadeIa;
    o.triagem.revisada = true;
    o.triagemPendente = false;
  }
  if (categoriaFinal || prioridadeFinal) {
    if (categoriaFinal) o.triagem.categoriaFinal = categoriaFinal;
    if (prioridadeFinal) o.triagem.prioridadeFinal = prioridadeFinal;
    o.triagem.revisada = true;
    o.triagemPendente = false;
  }
  if (status) o.status = status;
  o.atualizadaEm = new Date().toISOString();
  gravar(db);
  return obterOcorrencia(id);
}

export async function obterResumo({ municipioIbge }) {
  await esperar(200);
  const abertas = lerDb().ocorrencias.filter((o) => o.municipioIbge === municipioIbge && o.status !== 'resolvida');
  const linhas = Object.keys(CATEGORIAS).map((categoria) => {
    const total = abertas.filter((o) => categoriaEfetiva(o) === categoria).length;
    const contratacao = contratacaoDe(municipioIbge, categoria);
    return {
      categoria,
      abertas: total,
      situacao: contratacao.situacao,
      nota: contratacao.nota || null,
      lacuna: categoria !== 'outros' && total >= LIMITE_LACUNA_PADRAO && contratacao.situacao === 'sem_contratacao',
    };
  });
  return { limite: LIMITE_LACUNA_PADRAO, linhas };
}

// Apenas para testes manuais: apaga o estado mockado e volta ao seed.
export function reiniciarMock() {
  localStorage.removeItem(KEY);
  carregar();
}
