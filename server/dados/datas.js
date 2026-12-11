import { FUSO, LIMITE_DIAS } from '../dominio.js';

const DIA_MS = 86_400_000;

// Data de hoje (AAAA-MM-DD) no fuso de Brasília, no momento da chamada.
export function hojeBrasilia(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(agora);
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

function diaUtc(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
}

// Dias de calendário entre duas datas AAAA-MM-DD. NaN se alguma data for inválida.
export function diasEntre(de, ate) {
  return Math.round((diaUtc(ate) - diaUtc(de)) / DIA_MS);
}

export function situacaoPorDias(dias) {
  if (dias < 0) return 'vencido';
  if (dias <= LIMITE_DIAS) return 'vence_90d';
  return 'vigente';
}
