// Limites dos municípios (malha do IBGE), para conferir se a localização cai dentro da cidade.
// Cada malha é baixada uma vez e guardada em server/data/malhas/<ibge>.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PADRAO = fileURLToPath(new URL('../data/malhas/', import.meta.url));
const pasta = () => process.env.MALHAS_PASTA || PADRAO;
const url = (ibge) => `https://servicodados.ibge.gov.br/api/v3/malhas/municipios/${ibge}?formato=application/vnd.geo+json`;
const TIMEOUT_MS = 8_000;

const memoria = new Map(); // ibge -> geojson

function valida(j) {
  return j?.type === 'FeatureCollection' && Array.isArray(j.features) && j.features.length > 0
    && j.features.every((f) => ['Polygon', 'MultiPolygon'].includes(f?.geometry?.type));
}

// Devolve o GeoJSON do município, ou null se não houver arquivo e o download falhar.
export async function carregarMalha(ibge) {
  if (!/^\d{7}$/.test(String(ibge))) return null;
  if (memoria.has(ibge)) return memoria.get(ibge);
  const arq = path.join(pasta(), `${ibge}.json`);
  if (existsSync(arq)) {
    const j = JSON.parse(readFileSync(arq, 'utf8'));
    if (valida(j)) {
      memoria.set(ibge, j);
      return j;
    }
  }
  try {
    const r = await fetch(url(ibge), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    if (!valida(j)) throw new Error('formato inesperado');
    mkdirSync(pasta(), { recursive: true });
    writeFileSync(arq, JSON.stringify(j));
    memoria.set(ibge, j);
    return j;
  } catch (e) {
    console.warn(`[malhas] sem a malha de ${ibge} (${e.message}); a localização não será conferida`);
    return null;
  }
}

// Ray casting. `anel` é uma lista de [lng, lat].
function dentroDoAnel(anel, lng, lat) {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i];
    const [xj, yj] = anel[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
// Dentro do contorno externo e fora dos buracos.
const dentroDoPoligono = (aneis, lng, lat) =>
  dentroDoAnel(aneis[0], lng, lat) && !aneis.slice(1).some((b) => dentroDoAnel(b, lng, lat));

export function pontoNaMalha(geojson, lng, lat) {
  return geojson.features.some(({ geometry: g }) => (g.type === 'Polygon'
    ? dentroDoPoligono(g.coordinates, lng, lat)
    : g.coordinates.some((p) => dentroDoPoligono(p, lng, lat))));
}

// true/false; null quando a malha não está disponível (aí não bloqueia o envio).
export async function dentroDoMunicipio(ibge, { lat, lng }) {
  const malha = await carregarMalha(ibge);
  return malha ? pontoNaMalha(malha, lng, lat) : null;
}
