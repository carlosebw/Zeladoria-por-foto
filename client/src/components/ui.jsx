import { useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { CATEGORIAS, PRIORIDADES, STATUS, SITUACOES } from '../constants.js';

export function useMeta() {
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    api.obterMeta().then(setMeta).catch(() => setMeta(null));
  }, []);
  return meta;
}

export function ModoBanner({ meta }) {
  if (!meta?.modoSimulado && !meta?.dadosMockados) return null;
  return (
    <div className="banner" role="status">
      {meta.modoSimulado && <strong>Modo simulado</strong>}
      {meta.dadosMockados && <span> · dados de exemplo (mock)</span>}
    </div>
  );
}

export const Badge = ({ tipo, valor, children }) => (
  <span className={`badge badge-${tipo}-${valor}`}>{children}</span>
);

export const PrioridadeBadge = ({ valor }) => <Badge tipo="prio" valor={valor}>{PRIORIDADES[valor] || valor}</Badge>;
export const StatusBadge = ({ valor }) => <Badge tipo="status" valor={valor}>{STATUS[valor] || valor}</Badge>;
export const SituacaoBadge = ({ valor }) => <Badge tipo="sit" valor={valor}>{SITUACOES[valor] || valor}</Badge>;
export const categoriaNome = (c) => CATEGORIAS[c] || c;

export const fmtData = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
export const fmtDia = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
