import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import { EVENTO_SESSAO_ENCERRADA } from '../../api/sessao.js';
import { LIMITACOES_PADRAO, USE_MOCKS } from '../../constants.js';
import { FaixaDemo, Icone, Logo } from '../../components/ui.jsx';
import { fmtData } from '../../utils.js';

const MENU = [
  { to: '/gestao', fim: true, icone: 'painel', texto: 'Painel' },
  { to: '/gestao/ocorrencias', icone: 'ocorrencias', texto: 'Ocorrências' },
  { to: '/gestao/contratos', icone: 'contratos', texto: 'Contratos' },
  { to: '/gestao/radar', icone: 'radar', texto: 'Radar' },
  { to: '/gestao/lgpd', icone: 'escudo', texto: 'Privacidade e LGPD' },
];

function useRelogio() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  return agora;
}

export default function GestaoLayout() {
  const [ativaIbge, setAtivaIbge] = useState(() => api.prefeituraAtiva()?.ibge || null);
  const [meta, setMeta] = useState(null);
  const agora = useRelogio();
  const navigate = useNavigate();
  const location = useLocation();
  const [aoVivo, setAoVivo] = useState(null); // null | 'buscando' | resultado
  const [encerrada, setEncerrada] = useState(false);
  const sessao = api.sessaoAtual();

  // Metadados da prefeitura ativa (fonte, CNPJ, recorte). Recarrega ao trocar de prefeitura.
  useEffect(() => {
    if (!ativaIbge) return undefined;
    let ativo = true;
    setMeta(null);
    api.obterMeta().then((m) => ativo && setMeta(m)).catch(() => ativo && setMeta(null));
    return () => {
      ativo = false;
    };
  }, [ativaIbge]);

  // O back recusou o token (vencido ou o back reiniciou). O realApi já apagou a sessão;
  // aqui só marcamos o motivo, e a proteção abaixo leva para o login com o aviso.
  useEffect(() => {
    const aoEncerrar = () => setEncerrada(true);
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, aoEncerrar);
    return () => window.removeEventListener(EVENTO_SESSAO_ENCERRADA, aoEncerrar);
  }, []);

  if (!sessao) {
    return <Navigate to="/gestao/entrar" replace state={{ de: location.pathname, motivo: encerrada ? 'sessao' : undefined }} />;
  }

  const ativa = sessao.prefeituras.find((p) => p.ibge === ativaIbge) || api.prefeituraAtiva();

  // Troca a prefeitura ativa: todas as chamadas passam a mandar o novo X-Prefeitura.
  function trocarPrefeitura(ibge) {
    api.trocarPrefeitura(ibge);
    setAtivaIbge(ibge);
    setAoVivo(null);
    navigate('/gestao');
  }

  function sair() {
    api.sair();
    navigate('/gestao/entrar', { replace: true });
  }

  async function consultarPncp() {
    setAoVivo('buscando');
    setAoVivo(await api.consultarPncpAoVivo());
  }

  function reiniciar() {
    if (!window.confirm('Apagar as ocorrências criadas e voltar aos exemplos iniciais?')) return;
    api.reiniciarDemo();
    navigate('/gestao');
    window.location.reload();
  }

  const limitacoes = meta?.limitacoes || LIMITACOES_PADRAO;

  return (
    <div className="gestao">
      <aside className="gestao-lateral">
        <div className="gestao-marca">
          <Logo variante="escura" tamanho={30} subtitulo="Gestão" />
        </div>
        <nav className="gestao-menu">
          {MENU.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.fim}>
              <Icone nome={m.icone} /> {m.texto}
            </NavLink>
          ))}
        </nav>
        <div className="gestao-lateral-rodape">
          <a href="/" target="_blank" rel="noreferrer">
            <Icone nome="externo" tamanho={16} /> Abrir app do cidadão
          </a>
        </div>
      </aside>

      <div className="gestao-corpo">
        <FaixaDemo />
        <header className="gestao-cabecalho">
          <div>
            <div className="gestao-prefeitura">
              <strong className="gestao-orgao">Prefeitura de {ativa?.nome || '—'}</strong>
              {sessao.prefeituras.length > 1 && (
                <label className="seletor-prefeitura">
                  <span className="oculto-visual">Prefeitura</span>
                  <select value={ativaIbge || ''} onChange={(e) => trocarPrefeitura(e.target.value)} aria-label="Trocar de prefeitura">
                    {sessao.prefeituras.map((p) => (
                      <option key={p.ibge} value={p.ibge}>
                        {p.nome} · {p.uf}
                        {p.contratos_carregados ? '' : ' (sem recorte)'}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <span className="dica">
              Secretaria de obras ·{' '}
              {agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })} ·{' '}
              {agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <div className="gestao-fonte">
            <span>
              <strong>Fonte:</strong> PNCP · CNPJ {meta?.cnpj_orgao || '—'}
            </span>
            <span>
              <strong>Recorte:</strong>{' '}
              {!meta
                ? '—'
                : meta.contratos_carregados
                  ? `${meta.total_registros.toLocaleString('pt-BR')} contratos até ${fmtData(meta.data_recorte)}`
                  : 'ainda não carregado'}
            </span>
            <button type="button" className="btn btn-secundario btn-pequeno" onClick={consultarPncp} disabled={aoVivo === 'buscando'}>
              {aoVivo === 'buscando' ? 'Consultando…' : 'Consultar PNCP agora'}
            </button>
            {aoVivo && aoVivo !== 'buscando' && (
              <span className={`ao-vivo ${aoVivo.ok ? 'ok' : 'falha'}`}>
                {aoVivo.ok
                  ? `PNCP respondeu: ${aoVivo.total_registros.toLocaleString('pt-BR')} contratos (${(aoVivo.ms / 1000).toFixed(1)} s)`
                  : aoVivo.erro}
              </span>
            )}
          </div>
          <div className="gestao-sessao">
            <span className="dica">
              <Icone nome="usuarios" tamanho={16} /> {sessao.usuario}
            </span>
            <button type="button" className="btn btn-secundario btn-pequeno" onClick={sair}>
              Sair
            </button>
          </div>
        </header>

        <main className="gestao-main" key={ativaIbge || 'nenhuma'}>
          <Outlet />
        </main>

        <footer className="gestao-rodape">
          <span>
            <strong>Limitações do dado:</strong> {limitacoes.join(' ')}
          </span>
          {USE_MOCKS && api.reiniciarDemo && (
            <button type="button" className="botao-link" onClick={reiniciar}>
              Reiniciar demonstração
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
