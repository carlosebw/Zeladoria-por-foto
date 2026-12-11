// Funções puras usadas pelas telas e pelo mock.
import { AREAS_MUNICIPIO, CONFIANCA_MINIMA } from './constants.js';

const FUSO = 'America/Sao_Paulo';

// Data de hoje (AAAA-MM-DD) no fuso de Brasília.
export function hojeISO() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: FUSO });
}

// Data e hora atual em ISO com o fuso de Brasília, por exemplo 2026-12-11T14:30:00-03:00.
export function agoraISO() {
  const d = new Date();
  const data = d.toLocaleDateString('sv-SE', { timeZone: FUSO });
  const hora = d.toLocaleTimeString('sv-SE', { timeZone: FUSO, hour12: false });
  return `${data}T${hora}-03:00`;
}

// Diferença em dias entre duas datas AAAA-MM-DD (b - a).
export function diasEntre(a, b) {
  const [ya, ma, da] = a.slice(0, 10).split('-').map(Number);
  const [yb, mb, db] = b.slice(0, 10).split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

export function diasParaVencer(vigenciaFim, hoje = hojeISO()) {
  return diasEntre(hoje, vigenciaFim);
}

export function situacaoContrato(dias) {
  if (dias < 0) return 'vencido';
  if (dias <= 90) return 'vence_90d';
  return 'vigente';
}

export const semAcento = (s) =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmtMoeda = (v) => (v == null ? '—' : moeda.format(v));

// AAAA-MM-DD para DD/MM/AAAA, sem passar por Date (evita erro de fuso).
export const fmtData = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');

export const fmtCnpj = (c) =>
  c && c.length === 14 ? `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}` : c || '—';

export const fmtDataHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('pt-BR', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' })
    : '—';

export function haQuanto(iso) {
  if (!iso) return '';
  const dias = diasEntre(iso.slice(0, 10), hojeISO());
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'há 1 dia';
  return `há ${dias} dias`;
}

// Distância em metros entre dois pontos {lat, lng} (fórmula de haversine).
export function distanciaMetros(a, b) {
  const R = 6371000;
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Localização fora da área do município? Devolve a distância em km até o centro, ou null quando está
// dentro (ou quando a cidade não tem área cadastrada).
export function kmForaDaCidade(ibge, local) {
  const area = AREAS_MUNICIPIO[ibge];
  if (!area || !local) return null;
  const dentro = local.lat >= area.lat[0] && local.lat <= area.lat[1] && local.lng >= area.lng[0] && local.lng <= area.lng[1];
  return dentro ? null : Math.round(distanciaMetros(area.centro, local) / 1000);
}

// Redesenha a foto num canvas: reduz o tamanho e apaga os metadados EXIF (inclusive GPS).
export function prepararFoto(arquivo, maximo = 1024) {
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
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
      canvas.toBlob((blob) => resolve({ blob, dataUrl }), 'image/jpeg', 0.7);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler a imagem. Tente outra foto.'));
    };
    img.src = url;
  });
}

// Remove da descrição dados pessoais fáceis de reconhecer (LGPD: necessidade e prevenção).
// Nomes de pessoas não são detectados com segurança por regra: o aviso pede para não escrever.
const PADROES_PESSOAIS = [
  { tipo: 'CPF', marca: '[CPF removido]', re: /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g },
  { tipo: 'e-mail', marca: '[e-mail removido]', re: /\b[\w.+-]+@[\w-]+\.[\w.]+\b/gi },
  { tipo: 'telefone', marca: '[telefone removido]', re: /(?:\(?\b\d{2}\)?\s?)?\b9?\d{4}[-\s]?\d{4}\b/g },
  { tipo: 'placa', marca: '[placa removida]', re: /\b[A-Z]{3}-?\d[A-Z0-9]\d{2}\b/gi },
];

export function mascararDadosPessoais(texto) {
  let saida = texto || '';
  const encontrados = [];
  for (const { tipo, marca, re } of PADROES_PESSOAIS) {
    saida = saida.replace(re, () => {
      encontrados.push(tipo);
      return marca;
    });
  }
  return { texto: saida, encontrados };
}

// Localização do problema com 4 casas decimais (cerca de 11 m): basta para achar o local e expõe menos.
export const arredondarCoordenada = (v) => Math.round(v * 10000) / 10000;

export function somarDias(isoData, dias) {
  const [y, m, d] = isoData.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Sem HTTPS o navegador bloqueia a área de transferência: usa o método antigo.
    const area = document.createElement('textarea');
    area.value = texto;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

// Classificação com confiança baixa e ainda sem decisão do fiscal (governança: acurácia).
export const precisaRevisao = (o) => !o.tipo && (o.ia?.confianca ?? 1) < CONFIANCA_MINIMA;

export const categoriaEfetiva = (o) => o.tipo || o.ia?.tipo || 'outros';
export const prioridadeEfetiva = (o) => o.prioridade || o.ia?.prioridade || 'media';
