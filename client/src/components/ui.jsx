import { useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { CATEGORIAS, PRIORIDADES, STATUS, SITUACOES_CONTRATO, USE_MOCKS } from '../constants.js';

// ---------------- Dados compartilhados ----------------

export function useMeta(municipio, versao = 0) {
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    let ativo = true;
    api
      .obterMeta({ municipio })
      .then((m) => ativo && setMeta(m))
      .catch(() => ativo && setMeta(null));
    return () => {
      ativo = false;
    };
  }, [municipio, versao]);
  return meta;
}

// Carrega uma função assíncrona e devolve { dados, erro, carregando, recarregar }.
export function useCarregar(fn, deps = []) {
  const [estado, setEstado] = useState({ dados: null, erro: '', carregando: true });
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    let ativo = true;
    setEstado((e) => ({ ...e, carregando: true, erro: '' }));
    fn()
      .then((dados) => ativo && setEstado({ dados, erro: '', carregando: false }))
      .catch((e) => ativo && setEstado({ dados: null, erro: e.message, carregando: false }));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao]);
  return { ...estado, recarregar: () => setVersao((v) => v + 1) };
}

// ---------------- Marca ----------------

export function LogoIcone({ tamanho = 32, cor = '#0F2747' }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2C9.9 2 5 6.9 5 13c0 7.6 11 17 11 17s11-9.4 11-17C27 6.9 22.1 2 16 2z" fill={cor} />
      <path d="M8.5 13c2-3.3 4.6-5 7.5-5s5.5 1.7 7.5 5c-2 3.3-4.6 5-7.5 5s-5.5-1.7-7.5-5z" fill="#fff" />
      <circle cx="16" cy="13" r="3.2" fill="#3B82F6" />
      <circle cx="16" cy="13" r="1.4" fill={cor} />
    </svg>
  );
}

// variante "clara" para fundo branco, "escura" para fundo azul-marinho.
export function Logo({ variante = 'clara', tamanho = 30, subtitulo }) {
  const escura = variante === 'escura';
  return (
    <span className="logo">
      <LogoIcone tamanho={tamanho} cor={escura ? '#FFFFFF' : '#0F2747'} />
      <span className="logo-texto">
        <span className="logo-nome" style={{ fontSize: tamanho * 0.7 }}>
          <span style={{ color: escura ? '#FFFFFF' : '#0F2747' }}>Olho</span>
          <span style={{ color: '#3B82F6' }}>Vivo</span>
        </span>
        {subtitulo && <span className={`logo-sub ${escura ? 'logo-sub-escura' : ''}`}>{subtitulo}</span>}
      </span>
    </span>
  );
}

// ---------------- Ícones (traço simples, 24x24) ----------------

const ICONES = {
  painel: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  ocorrencias: <><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  contratos: <><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /><path d="M10 13h6M10 17h6" /></>,
  radar: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><path d="M12 12l6-6" /></>,
  alerta: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.5" /></>,
  relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  envio: <><path d="M4 12l16-8-6 16-2.5-6.5z" /><path d="M11.5 13.5L20 4" /></>,
  inbox: <><path d="M3 13l3-8h12l3 8v6H3z" /><path d="M3 13h5l1.5 2.5h5L16 13h5" /></>,
  lupa: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  copiar: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  microfone: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>,
  externo: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></>,
  usuarios: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></>,
  escudo: <><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  cidade: <><path d="M3 21h18" /><path d="M5 21V8l5-3v16" /><path d="M10 21V11h9v10" /><path d="M13 14h3M13 17h3M7 10h1M7 13h1M7 16h1" /></>,
  download: <><path d="M12 4v11" /><path d="M7.5 10.5L12 15l4.5-4.5" /><path d="M4 19h16" /></>,
  semFoto: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><path d="M3 3l18 18" /></>,
  sem: <><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></>,
};

export function Icone({ nome, tamanho = 20, className = '' }) {
  return (
    <svg
      className={`icone ${className}`}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONES[nome]}
    </svg>
  );
}

// ---------------- Etiquetas ----------------

const COR_STATUS = { recebida: 'azul', em_analise: 'laranja', encaminhada: 'azul-forte', resolvida: 'verde' };
const COR_PRIORIDADE = { alta: 'vermelho', media: 'laranja', baixa: 'cinza' };
const COR_SITUACAO = { vigente: 'verde', vence_90d: 'laranja', vencido: 'vermelho', sem_contrato: 'cinza' };

export const Etiqueta = ({ cor = 'cinza', children, title }) => (
  <span className={`etiqueta etiqueta-${cor}`} title={title}>
    {children}
  </span>
);
export const StatusEtiqueta = ({ valor }) => <Etiqueta cor={COR_STATUS[valor]}>{STATUS[valor] || valor}</Etiqueta>;
export const PrioridadeEtiqueta = ({ valor }) => (
  <Etiqueta cor={COR_PRIORIDADE[valor]}>{PRIORIDADES[valor] || valor}</Etiqueta>
);
export const SituacaoEtiqueta = ({ valor }) => (
  <Etiqueta cor={COR_SITUACAO[valor]}>{SITUACOES_CONTRATO[valor] || valor}</Etiqueta>
);
export const categoriaNome = (c) => CATEGORIAS[c] || c;

export function FaixaDemo() {
  if (!USE_MOCKS) return null;
  return (
    <div className="faixa-demo" role="status">
      Modo demonstração: ocorrências de exemplo. Contratos reais do PNCP.
    </div>
  );
}

export function Carregando({ texto = 'Carregando…' }) {
  return <p className="dica">{texto}</p>;
}

export function Erro({ texto }) {
  return texto ? (
    <p className="aviso aviso-erro" role="alert">
      {texto}
    </p>
  ) : null;
}
