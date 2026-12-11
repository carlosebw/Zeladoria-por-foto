// Fila de envios do cidadão sem internet, no IndexedDB do celular (sem service worker).
// Cada item guarda a ocorrência completa (inclusive a foto em Blob), na ordem em que foi registrada.
import { api } from './index.js';

const BANCO = 'olho-vivo';
const LOJA = 'fila-envios';
export const EVENTO_FILA = 'olhovivo:fila-mudou'; // detail: { total, avisos? }

function abrir() {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(LOJA, { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}
async function operar(modo, fn) {
  const db = await abrir();
  return new Promise((ok, falha) => {
    const tx = db.transaction(LOJA, modo);
    const req = fn(tx.objectStore(LOJA));
    tx.oncomplete = () => { db.close(); ok(req?.result); };
    tx.onerror = () => { db.close(); falha(tx.error); };
  });
}
const listar = () => operar('readonly', (s) => s.getAll()); // em ordem de id = ordem de registro
const remover = (id) => operar('readwrite', (s) => s.delete(id));
export const contarFila = () => operar('readonly', (s) => s.count());

function avisar(total, avisos = []) {
  window.dispatchEvent(new CustomEvent(EVENTO_FILA, { detail: { total, avisos } }));
}

// Falha de rede (sem resposta) ou erro do servidor (5xx): vale guardar e tentar depois.
// Erro 4xx: o back recusou, não adianta repetir.
export const falhaDeRede = (err) => Boolean(err?.rede) || (err?.status ?? 0) >= 500;

export async function guardarNaFila(dados) {
  await operar('readwrite', (s) => s.add({ dados, em: new Date().toISOString() }));
  avisar(await contarFila());
}

// Envia a fila em ordem. Para no primeiro erro de rede (a conexão caiu de novo).
let enviando = false;
export async function enviarFila() {
  if (enviando || !navigator.onLine) return;
  enviando = true;
  const avisos = [];
  try {
    for (const item of await listar()) {
      try {
        const r = await api.criarOcorrencia(item.dados);
        await remover(item.id);
        avisos.push({ tipo: 'ok', texto: r.confirmacao
          ? `Registro guardado enviado: o problema já estava registrado, protocolo ${r.protocolo}.`
          : `Registro guardado enviado. Protocolo ${r.protocolo}.`, protocolo: r.protocolo });
      } catch (err) {
        if (falhaDeRede(err)) break;
        await remover(item.id);
        avisos.push({ tipo: 'erro', texto: `Um registro guardado foi recusado: ${err.message}` });
      }
    }
  } finally {
    enviando = false;
    avisar(await contarFila(), avisos);
  }
}
