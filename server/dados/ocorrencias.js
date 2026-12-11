// Ocorrências em data/ocorrencias.json, sem banco.
// Escrita atômica: grava num arquivo temporário e troca pelo rename.
// As mudanças passam por uma fila, uma por vez, para duas requisições não se atropelarem.
import { existsSync, mkdirSync, readFileSync, renameSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomInt } from 'node:crypto';
import { PRIORIDADES } from '../dominio.js';
import { agoraIsoBrasilia } from './datas.js';
import { httpErro } from '../erros.js';

const PADRAO = fileURLToPath(new URL('../../data/ocorrencias.json', import.meta.url));
const arquivo = () => process.env.OCORRENCIAS_ARQUIVO || PADRAO;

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

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function gravarAtomico(texto) {
  const arq = arquivo();
  const tmp = `${arq}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  const fh = await fs.open(tmp, 'w');
  try {
    await fh.writeFile(texto, 'utf8');
    await fh.sync();
  } finally {
    await fh.close();
  }
  // No Windows, o rename falha por um instante se outro programa estiver lendo o arquivo.
  for (let tentativa = 0; ; tentativa++) {
    try {
      await fs.rename(tmp, arq);
      return;
    } catch (e) {
      if (tentativa < 5 && ['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) {
        await esperar(50 * (tentativa + 1));
        continue;
      }
      await fs.rm(tmp, { force: true });
      throw e;
    }
  }
}

// Aplica a mudança numa cópia, grava e só então troca o estado em memória.
// Se a gravação falhar, a memória continua igual ao disco.
function mudar(fn) {
  const p = fila.then(async () => {
    const novo = structuredClone(carregar());
    const resultado = fn(novo);
    await gravarAtomico(JSON.stringify(novo, null, 2));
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

export function criarOcorrencia({ foto, descricao, bairro, endereco, ia }) {
  return mudar((s) => {
    const agora = agoraIsoBrasilia();
    const protocolo = novoProtocolo(new Set(s.ocorrencias.map((o) => o.protocolo)));
    const id = s.proximo_id++;
    s.ocorrencias.push({
      id,
      protocolo,
      criada_em: agora,
      atualizada_em: agora,
      foto,
      descricao,
      bairro,
      endereco,
      status: 'recebida',
      ia,
      tipo: null,
      prioridade: null,
      contrato_id: null,
      status_contrato: null,
    });
    return { id, protocolo };
  });
}

export function buscarPorProtocolo(protocolo) {
  return carregar().ocorrencias.find((o) => o.protocolo === protocolo) || null;
}

export function buscarPorId(id) {
  return carregar().ocorrencias.find((o) => o.id === id) || null;
}

// Prioridade do fiscal ou, se ainda for null, a da IA. Depois, a mais antiga primeiro.
export function listarOcorrencias() {
  const peso = (o) => PRIORIDADES.indexOf(o.prioridade ?? o.ia.prioridade);
  return [...carregar().ocorrencias].sort(
    (a, b) => peso(a) - peso(b) || Date.parse(a.criada_em) - Date.parse(b.criada_em) || a.id - b.id,
  );
}

// `mudancas` já validadas. O campo `ia` nunca é tocado.
export function atualizarOcorrencia(id, mudancas) {
  return mudar((s) => {
    const o = s.ocorrencias.find((x) => x.id === id);
    if (!o) throw httpErro(404, 'Ocorrência não encontrada.');
    for (const campo of ['tipo', 'prioridade', 'contrato_id', 'status_contrato', 'status']) {
      if (campo in mudancas) o[campo] = mudancas[campo];
    }
    o.atualizada_em = agoraIsoBrasilia();
    return structuredClone(o);
  });
}
