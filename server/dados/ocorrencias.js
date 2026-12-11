// Ocorrências em data/ocorrencias.json, sem banco.
// Escrita atômica: grava num arquivo temporário e troca pelo rename.
// As mudanças passam por uma fila, uma por vez, para duas requisições não se atropelarem.
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { gravarJsonAtomico } from './arquivo.js';
import { PRIORIDADES } from '../dominio.js';
import { agoraIsoBrasilia, hojeBrasilia, diasEntre } from './datas.js';
import { httpErro } from '../erros.js';
import { normalizar } from '../texto.js';

const PADRAO = fileURLToPath(new URL('../../data/ocorrencias.json', import.meta.url));
const arquivo = () => process.env.OCORRENCIAS_ARQUIVO || PADRAO;

export const DUPLICATA_DIAS = 7;
export const DUPLICATA_METROS = 150;

let estado = null; // { proximo_id, ocorrencias: [] }
let fila = Promise.resolve();

function carregar() {
  if (estado) return estado;
  const arq = arquivo();
  mkdirSync(path.dirname(arq), { recursive: true });
  if (!existsSync(arq)) {
    estado = { proximo_id: 1, ocorrencias: [] };
    return estado;
  }
  try {
    const j = JSON.parse(readFileSync(arq, 'utf8'));
    if (!Number.isInteger(j.proximo_id) || !Array.isArray(j.ocorrencias)) throw new Error('formato inesperado');
    estado = j;
  } catch (e) {
    // Não apaga nada: guarda o arquivo ilegível ao lado e começa vazio.
    const copia = `${arq}.ilegivel-${Date.now()}`;
    renameSync(arq, copia);
    console.error(`[ocorrencias] ${arq} ilegível (${e.message}). Guardado em ${copia}.`);
    estado = { proximo_id: 1, ocorrencias: [] };
  }
  return estado;
}

// Aplica a mudança numa cópia, grava e só então troca o estado em memória.
// Se a gravação falhar, a memória continua igual ao disco.
function mudar(fn) {
  const p = fila.then(async () => {
    const novo = structuredClone(carregar());
    const resultado = fn(novo);
    await gravarJsonAtomico(arquivo(), novo);
    estado = novo;
    return resultado;
  });
  fila = p.catch(() => {});
  return p;
}

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O e 1/I
function novoProtocolo(existentes) {
  for (;;) {
    let cod = '';
    for (let i = 0; i < 8; i++) cod += LETRAS[randomInt(LETRAS.length)];
    const p = `ZEL-${cod}`;
    if (!existentes.has(p)) return p;
  }
}

const tipoEfetivo = (o) => o.tipo ?? o.ia.tipo;

// Distância em metros entre dois pontos (fórmula de haversine).
export function distanciaMetros(a, b) {
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

// Igual ao mock do front: mesmo tipo (exceto "outros"), ainda aberta, criada nos últimos 7 dias.
// Se as duas têm localização, vale só a distância de até 150 m; senão, o mesmo bairro
// (sem acento e sem diferenciar maiúsculas). Vale a mais antiga.
export function acharDuplicada(ocorrencias, nova, hoje = hojeBrasilia()) {
  if (nova.tipo === 'outros') return null;
  const bairro = normalizar(nova.bairro);
  return ocorrencias.find((o) => {
    if (o.municipio_ibge !== nova.municipio_ibge) return false; // só no mesmo município
    if (o.status === 'resolvida') return false;
    if (tipoEfetivo(o) !== nova.tipo) return false;
    const dias = diasEntre(o.criada_em.slice(0, 10), hoje);
    if (!(dias >= 0 && dias <= DUPLICATA_DIAS)) return false;
    if (o.localizacao && nova.localizacao) return distanciaMetros(o.localizacao, nova.localizacao) <= DUPLICATA_METROS;
    return normalizar(o.bairro) === bairro;
  }) || null;
}

// Cria a ocorrência ou, se o mesmo problema já estiver registrado, soma uma confirmação
// nele e não grava a foto nova (a não ser que a existente esteja sem foto). Devolve { id, protocolo, confirmacao }.
export function registrarOcorrencia({ municipioIbge, foto, descricao, bairro, endereco, localizacao, ia, consentimentoVersao }) {
  return mudar((s) => {
    const agora = agoraIsoBrasilia();
    const existente = acharDuplicada(s.ocorrencias, { municipio_ibge: municipioIbge, tipo: ia.tipo, bairro, localizacao });
    if (existente) {
      existente.confirmacoes += 1;
      existente.atualizada_em = agora;
      // Uma confirmação com foto completa um registro que chegou sem foto (igual ao mock).
      if (!existente.foto && foto) existente.foto = foto;
      return { id: existente.id, protocolo: existente.protocolo, confirmacao: true };
    }
    const protocolo = novoProtocolo(new Set(s.ocorrencias.map((o) => o.protocolo)));
    const id = s.proximo_id++;
    s.ocorrencias.push({
      id,
      protocolo,
      municipio_ibge: municipioIbge,
      criada_em: agora,
      atualizada_em: agora,
      foto,
      descricao,
      bairro,
      endereco,
      localizacao,
      status: 'recebida',
      ia,
      tipo: null,
      prioridade: null,
      contrato_id: null,
      status_contrato: null,
      confirmacoes: 0,
      historico: [{ status: 'recebida', em: agora }],
      consentimento: { versao: consentimentoVersao, em: agora },
    });
    return { id, protocolo, confirmacao: false };
  });
}

// Retenção (LGPD): 90 dias depois de resolvida, apaga foto, descrição, ponto de referência e
// localização. Ficam tipo, bairro, datas, status e triagem, sem dado pessoal, para os indicadores.
// Igual ao mock do front (mesmos campos e o mesmo texto no lugar da descrição).
export const DIAS_RETENCAO = 90;
export const TEXTO_ELIMINADO = '[eliminado pela política de retenção]';
export const EVENTO_RETENCAO = 'dados pessoais apagados (retenção de 90 dias)';
const precisaEliminar = (o, hoje) => {
  if (o.status !== 'resolvida' || o.eliminado_em) return false;
  const resolvida = [...o.historico].reverse().find((h) => h.status === 'resolvida' && !h.evento);
  return Boolean(resolvida) && diasEntre(resolvida.em.slice(0, 10), hoje) > DIAS_RETENCAO;
};
// Devolve quantas ocorrências foram limpas. Só grava se houver alguma.
export async function aplicarRetencao(hoje = hojeBrasilia()) {
  if (!carregar().ocorrencias.some((o) => precisaEliminar(o, hoje))) return 0;
  return mudar((s) => {
    const agora = agoraIsoBrasilia();
    let n = 0;
    for (const o of s.ocorrencias) {
      if (!precisaEliminar(o, hoje)) continue;
      Object.assign(o, { foto: null, descricao: TEXTO_ELIMINADO, endereco: '', localizacao: null, eliminado_em: agora });
      o.historico.push({ status: o.status, em: agora, evento: EVENTO_RETENCAO });
      n++;
    }
    return n;
  });
}

// Para o seed da demo.
export const totalOcorrencias = () => carregar().ocorrencias.length;
export function limparOcorrencias() {
  return mudar((s) => {
    s.proximo_id = 1;
    s.ocorrencias = [];
    return true;
  });
}

// Para a resposta falsa da isca: um protocolo com o mesmo formato, que não existe.
export function protocoloFalso() {
  return novoProtocolo(new Set(carregar().ocorrencias.map((o) => o.protocolo)));
}
export const proximoId = () => carregar().proximo_id;

export function buscarPorProtocolo(protocolo) {
  return carregar().ocorrencias.find((o) => o.protocolo === protocolo) || null;
}

// Só devolve a ocorrência se ela for da prefeitura pedida.
export function buscarPorId(id, municipioIbge) {
  return carregar().ocorrencias.find((o) => o.id === id && o.municipio_ibge === municipioIbge) || null;
}

// Prioridade do fiscal ou, se ainda for null, a da IA. Depois, a mais antiga primeiro.
export function listarOcorrencias(municipioIbge) {
  const peso = (o) => PRIORIDADES.indexOf(o.prioridade ?? o.ia.prioridade);
  return carregar().ocorrencias.filter((o) => o.municipio_ibge === municipioIbge).sort(
    (a, b) => peso(a) - peso(b) || Date.parse(a.criada_em) - Date.parse(b.criada_em) || a.id - b.id,
  );
}

// `mudancas` já validadas. O campo `ia` nunca é tocado, e o histórico só cresce.
export function atualizarOcorrencia(id, mudancas, municipioIbge) {
  return mudar((s) => {
    const o = s.ocorrencias.find((x) => x.id === id && x.municipio_ibge === municipioIbge);
    if (!o) throw httpErro(404, 'Ocorrência não encontrada.');
    const agora = agoraIsoBrasilia();
    if ('status' in mudancas && mudancas.status !== o.status) {
      o.historico.push({ status: mudancas.status, em: agora });
    }
    for (const campo of ['tipo', 'prioridade', 'contrato_id', 'status_contrato', 'status']) {
      if (campo in mudancas) o[campo] = mudancas[campo];
    }
    o.atualizada_em = agora;
    return structuredClone(o);
  });
}
