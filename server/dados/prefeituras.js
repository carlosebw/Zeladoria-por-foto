// Prefeituras atendidas, em server/config/prefeituras.json.
// `fixture` é o caminho (a partir da raiz do repositório) do recorte do PNCP já baixado,
// ou null quando o recorte ainda não foi carregado.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const CONFIG = fileURLToPath(new URL('../config/prefeituras.json', import.meta.url));

export const AVISO_SEM_RECORTE = 'Recorte do PNCP ainda não carregado para esta prefeitura.';

const lerJson = (arq) => JSON.parse(readFileSync(arq, 'utf8').replace(/^\uFEFF/, ''));

let lista = null;
export function listarPrefeituras() {
  if (lista) return lista;
  const arq = process.env.PREFEITURAS_ARQUIVO || CONFIG;
  const j = lerJson(arq);
  if (!Array.isArray(j) || !j.length) throw new Error(`${arq}: esperava uma lista de prefeituras`);
  const vistos = new Set();
  for (const p of j) {
    const ok = /^\d{7}$/.test(p.ibge) && p.nome && /^[A-Z]{2}$/.test(p.uf) && /^\d{14}$/.test(p.cnpj)
      && (p.fixture === null || typeof p.fixture === 'string');
    if (!ok) throw new Error(`${arq}: prefeitura inválida ${JSON.stringify(p)}`);
    if (vistos.has(p.ibge)) throw new Error(`${arq}: IBGE repetido ${p.ibge}`);
    vistos.add(p.ibge);
  }
  lista = j;
  return lista;
}

export const buscarPrefeitura = (ibge) => listarPrefeituras().find((p) => p.ibge === ibge) || null;

// O que pode ir para o front sem login.
export const resumoPrefeitura = (p) => ({ ibge: p.ibge, nome: p.nome, uf: p.uf, contratos_carregados: Boolean(p.fixture) });

// Recorte da prefeitura, lido uma vez. null quando ainda não foi carregado.
const fixtures = new Map();
export function fixtureDe(p) {
  if (!p?.fixture) return null;
  if (!fixtures.has(p.ibge)) {
    const arq = path.resolve(RAIZ, p.fixture);
    const j = lerJson(arq);
    if (!j.meta || !Array.isArray(j.contratos)) throw new Error(`Fixture de contratos inválida: ${arq}`);
    if (j.meta.cnpj_orgao !== p.cnpj) {
      throw new Error(`Fixture de ${p.nome} é de outro órgão (CNPJ ${j.meta.cnpj_orgao}, esperado ${p.cnpj})`);
    }
    fixtures.set(p.ibge, j);
  }
  return fixtures.get(p.ibge);
}
