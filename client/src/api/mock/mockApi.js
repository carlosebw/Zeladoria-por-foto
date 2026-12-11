// API do modo demonstração. Mesmas funções e formatos de realApi.js (ETAPAS.md, seção 4).
// Contratos: reais (contratosLocais.js). Ocorrências: localStorage, relido a cada operação,
// para as telas do cidadão e da gestão verem os mesmos dados em abas do mesmo navegador.
import { REGRAS_TRIAGEM, PALAVRAS_RISCO, PALAVRAS_FOTO_INVALIDA, OCORRENCIAS_SEED, fotoExemplo } from './mockData.js';
import {
  CATEGORIAS,
  DIAS_RETENCAO_APOS_RESOLUCAO,
  FATOR_CONFIANCA_SEM_FOTO,
  PRIORIDADES,
  STATUS,
} from '../../constants.js';
import { MUNICIPIO_DEMO } from '../../municipios.js';
import { apagarSessao, guardarSessao, lerSessao } from '../sessao.js';
import {
  adicionarMunicipioPorCnpj as adicionarLocal,
  contratosLocais,
  importarMunicipio as importarLocal,
  listarMunicipiosLocais,
  metaLocal,
  pncpAoVivoLocal,
  radarLocal,
} from '../contratosLocais.js';
import {
  agoraISO,
  arredondarCoordenada,
  categoriaEfetiva,
  diasEntre,
  distanciaMetros,
  hojeISO,
  mascararDadosPessoais,
  semAcento,
} from '../../utils.js';

const KEY = 'olhovivo_mock_v2';
const esperar = (ms = 200) => new Promise((r) => setTimeout(r, ms));
export const TEXTO_ELIMINADO = '[eliminado pela política de retenção]';

// ---------------- Estado das ocorrências ----------------

function isoDiasAtras(dias, hora = '09:00:00') {
  const d = new Date(Date.now() - dias * 86400000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  return `${d}T${hora}-03:00`;
}

function estadoInicial() {
  const ocorrencias = OCORRENCIAS_SEED.map((s) => {
    const historico = s.passos.map(([status, dias], i) => ({ status, em: isoDiasAtras(dias, `${String(9 + i).padStart(2, '0')}:15:00`) }));
    return {
      id: s.id,
      protocolo: s.protocolo,
      municipio: MUNICIPIO_DEMO,
      criada_em: historico[0].em,
      atualizada_em: historico[historico.length - 1].em,
      foto: s.semFoto ? null : fotoExemplo(s.ia.tipo, CATEGORIAS[s.ia.tipo]),
      descricao: s.descricao,
      bairro: s.bairro,
      endereco: s.endereco,
      localizacao: null,
      status: s.status,
      ia: s.ia,
      tipo: s.tipo || null,
      prioridade: s.prioridade || null,
      contrato_id: s.contrato_id || null,
      status_contrato: s.status_contrato || null,
      confirmacoes: s.confirmacoes,
      historico,
      consentimento: null,
      exemplo: true,
    };
  });
  return { ocorrencias, proximoId: 100 };
}

// Retenção (LGPD, art. 15 e 16): depois de X dias da resolução, apaga foto, descrição, referência e localização.
// Ficam protocolo, tipo, bairro e datas, sem dado pessoal, para estatística e prestação de contas.
function aplicarRetencao(estado) {
  let mudou = false;
  const hoje = hojeISO();
  for (const o of estado.ocorrencias) {
    if (o.status !== 'resolvida' || o.eliminado_em) continue;
    const resolvida = [...o.historico].reverse().find((h) => h.status === 'resolvida');
    if (!resolvida || diasEntre(resolvida.em.slice(0, 10), hoje) < DIAS_RETENCAO_APOS_RESOLUCAO) continue;
    Object.assign(o, { foto: null, descricao: TEXTO_ELIMINADO, endereco: '', localizacao: null, eliminado_em: agoraISO() });
    mudou = true;
  }
  return mudou;
}

function ler() {
  let estado = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) estado = JSON.parse(raw);
  } catch {
    /* estado corrompido: recria abaixo */
  }
  if (!estado) {
    estado = estadoInicial();
    gravar(estado);
  }
  if (aplicarRetencao(estado)) gravar(estado);
  return estado;
}

function gravar(estado) {
  try {
    localStorage.setItem(KEY, JSON.stringify(estado));
  } catch (e) {
    throw new Error('O navegador não tem espaço para guardar a foto. Use "Reiniciar demonstração" no painel.', { cause: e });
  }
}

export function reiniciarDemo() {
  localStorage.removeItem(KEY);
  ler();
}

// ---------------- Classificação (simula a IA) ----------------

function classificar(descricao, temFoto) {
  const texto = semAcento(descricao);
  if (temFoto && PALAVRAS_FOTO_INVALIDA.test(texto)) return { valida: false };
  const regra = REGRAS_TRIAGEM.find((r) => r.re.test(texto));
  const risco = PALAVRAS_RISCO.test(texto);
  const ia = regra
    ? {
        tipo: regra.categoria,
        prioridade: risco ? 'alta' : regra.prioridade,
        justificativa: risco ? `${regra.justificativa} Há sinal de risco na descrição.` : regra.justificativa,
        modo: 'regra',
        confianca: risco ? 0.86 : 0.74,
      }
    : {
        tipo: 'outros',
        prioridade: risco ? 'alta' : 'media',
        justificativa: 'A descrição não permite identificar o tipo de problema com segurança.',
        modo: 'regra',
        confianca: 0.3,
      };
  if (!temFoto) {
    // Sem foto a classificação depende só do texto: confiança menor e revisão do fiscal.
    ia.confianca = Math.round(ia.confianca * FATOR_CONFIANCA_SEM_FOTO * 100) / 100;
    ia.justificativa = `${ia.justificativa} Registro sem foto: classificado só pelo texto.`;
  }
  return { valida: true, ia };
}

// Mesmo problema já registrado? (governança: unicidade)
// Critério: mesma cidade, mesmo tipo, ainda aberta, nos últimos 7 dias, e mesmo bairro ou a até 150 m.
function acharDuplicada(ocorrencias, nova) {
  return ocorrencias.find((o) => {
    if ((o.municipio || MUNICIPIO_DEMO) !== nova.municipio) return false;
    if (o.status === 'resolvida') return false;
    if (categoriaEfetiva(o) !== nova.ia.tipo || nova.ia.tipo === 'outros') return false;
    if (diasEntre(o.criada_em.slice(0, 10), hojeISO()) > 7) return false;
    if (o.localizacao && nova.localizacao) return distanciaMetros(o.localizacao, nova.localizacao) <= 150;
    return semAcento(o.bairro) === semAcento(nova.bairro);
  });
}

function protocoloNovo() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let cod = '';
  for (let i = 0; i < 8; i++) cod += letras[Math.floor(Math.random() * letras.length)];
  return `ZEL-${cod}`;
}

// ---------------- Municípios e contratos ----------------

// No modo demonstração todas as cidades recebem ocorrências (ficam no navegador).
export async function listarMunicipios() {
  await esperar(50);
  return listarMunicipiosLocais().map((m) => ({ ...m, ocorrencias: true }));
}

export const importarMunicipio = (ibge, aoProgresso) => importarLocal(ibge, aoProgresso);
export const adicionarMunicipioPorCnpj = (cnpj) => adicionarLocal(cnpj);

export async function obterMeta({ municipio = MUNICIPIO_DEMO } = {}) {
  await esperar(80);
  return { ...metaLocal(municipio), modo_demo: true };
}

export async function listarContratos({ categoria, municipio = MUNICIPIO_DEMO } = {}) {
  await esperar(150);
  return contratosLocais(municipio, categoria);
}

export async function obterRadar({ municipio = MUNICIPIO_DEMO } = {}) {
  await esperar(150);
  return radarLocal(municipio);
}

// O PNCP aceita chamadas do navegador (CORS liberado), então esta chamada é real mesmo no modo demonstração.
export const consultarPncpAoVivo = ({ municipio = MUNICIPIO_DEMO } = {}) => pncpAoVivoLocal(municipio);

// ---------------- Cidadão ----------------

// `foto` chega preparada pela tela ({ blob, dataUrl }, reduzida e sem EXIF) ou null quando a pessoa envia sem foto.
export async function criarOcorrencia({
  foto,
  descricao,
  bairro,
  endereco,
  localizacao,
  consentimentoVersao,
  municipio = MUNICIPIO_DEMO,
  site = '',
}) {
  await esperar(500);
  // Isca preenchida (robô): finge que deu certo e não grava nada, como o back.
  if (site.trim()) return { id: 0, protocolo: protocoloNovo(), confirmacao: false };
  if (!descricao?.trim()) throw new Error('Descreva o problema em poucas palavras.');
  if (!bairro?.trim()) throw new Error('Informe o bairro.');
  if (!consentimentoVersao) throw new Error('Confirme o aviso de privacidade.');

  const temFoto = Boolean(foto?.dataUrl);
  // Defesa em profundidade: a tela já mascara, o mock mascara de novo (como o back deve fazer).
  const desc = mascararDadosPessoais(descricao.trim()).texto.slice(0, 280);
  const ref = mascararDadosPessoais((endereco || '').trim()).texto;
  const triagem = classificar(desc, temFoto);
  if (!triagem.valida) {
    const e = new Error('Esta foto não parece mostrar um problema na rua. Tire outra foto do local ou envie sem foto.');
    e.codigo = 'foto_invalida';
    throw e;
  }

  const estado = ler();
  const agora = agoraISO();
  const local = localizacao
    ? { lat: arredondarCoordenada(localizacao.lat), lng: arredondarCoordenada(localizacao.lng), precisao_m: localizacao.precisao_m }
    : null;
  const nova = { ia: triagem.ia, bairro: bairro.trim(), localizacao: local, municipio };

  const mae = acharDuplicada(estado.ocorrencias, nova);
  if (mae) {
    mae.confirmacoes = (mae.confirmacoes || 0) + 1;
    mae.atualizada_em = agora;
    // Uma confirmação com foto completa um registro que chegou sem foto.
    if (!mae.foto && temFoto) mae.foto = foto.dataUrl;
    gravar(estado);
    return { id: mae.id, protocolo: mae.protocolo, confirmacao: true };
  }

  const id = estado.proximoId++;
  const protocolo = protocoloNovo();
  estado.ocorrencias.unshift({
    id,
    protocolo,
    municipio,
    criada_em: agora,
    atualizada_em: agora,
    foto: temFoto ? foto.dataUrl : null,
    descricao: desc,
    bairro: bairro.trim(),
    endereco: ref,
    localizacao: local,
    status: 'recebida',
    ia: triagem.ia,
    tipo: null,
    prioridade: null,
    contrato_id: null,
    status_contrato: null,
    confirmacoes: 0,
    historico: [{ status: 'recebida', em: agora }],
    consentimento: { versao: consentimentoVersao, em: agora },
    exemplo: false,
  });
  gravar(estado);
  return { id, protocolo, confirmacao: false };
}

export async function consultarProtocolo(protocolo) {
  await esperar(250);
  const alvo = (protocolo || '').trim().toUpperCase();
  const o = ler().ocorrencias.find((x) => x.protocolo === alvo);
  if (!o) return null;
  // Só o que o cidadão precisa ver: nada de triagem interna, contrato, foto ou localização.
  return {
    protocolo: o.protocolo,
    status: o.status,
    criada_em: o.criada_em,
    atualizada_em: o.atualizada_em,
    historico: o.historico,
    confirmacoes: o.confirmacoes,
  };
}

// ---------------- Login da Gestão ----------------

// Modo demonstração: aceita o usuário admin com qualquer senha.
export async function entrar({ usuario, senha }) {
  await esperar(250);
  if ((usuario || '').trim() !== 'admin' || !senha) {
    const e = new Error('Usuário ou senha inválidos.');
    e.codigo = 'login_invalido';
    throw e;
  }
  const expira_em = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
  guardarSessao({ token: 'token-do-modo-demonstracao', usuario: 'admin', expira_em });
  return { usuario: 'admin', expira_em };
}

export const sair = () => apagarSessao();
export const sessaoAtual = () => lerSessao();

// ---------------- Gestão ----------------

export async function listarOcorrencias({ municipio = MUNICIPIO_DEMO } = {}) {
  await esperar(150);
  return ler().ocorrencias.filter((o) => (o.municipio || MUNICIPIO_DEMO) === municipio);
}

export async function obterOcorrencia(id) {
  await esperar(100);
  return ler().ocorrencias.find((x) => x.id === Number(id)) || null;
}

export async function atualizarOcorrencia(id, patch) {
  await esperar(200);
  const estado = ler();
  const o = estado.ocorrencias.find((x) => x.id === Number(id));
  if (!o) throw new Error('Ocorrência não encontrada.');
  if (patch.tipo && !CATEGORIAS[patch.tipo]) throw new Error('Tipo inválido.');
  if (patch.prioridade && !PRIORIDADES[patch.prioridade]) throw new Error('Prioridade inválida.');
  if (patch.status && !STATUS[patch.status]) throw new Error('Status inválido.');
  const agora = agoraISO();
  for (const campo of ['tipo', 'prioridade', 'contrato_id', 'status_contrato']) {
    if (campo in patch) o[campo] = patch[campo];
  }
  if (patch.status && patch.status !== o.status) {
    o.status = patch.status;
    o.historico.push({ status: patch.status, em: agora });
  }
  o.atualizada_em = agora;
  gravar(estado);
  return o;
}
