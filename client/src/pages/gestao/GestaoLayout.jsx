import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import { EVENTO_SESSAO_ENCERRADA } from '../../api/sessao.js';
import { LIMITACOES_PADRAO, USE_MOCKS } from '../../constants.js';
import { municipioSalvo, salvarMunicipio } from '../../municipios.js';
import { Erro, FaixaDemo, Icone, Logo, useMeta } from '../../components/ui.jsx';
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
  const [municipio, setMunicipio] = useState(municipioSalvo);
  const [versao, setVersao] = useState(0); // muda depois de importar uma cidade
  const [municipios, setMunicipios] = useState([]);
  const meta = useMeta(municipio, versao);
  const agora = useRelogio();
  const navigate = useNavigate();
  const location = useLocation();
  const [aoVivo, setAoVivo] = useState(null); // null | 'buscando' | resultado
  const [encerrada, setEncerrada] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const sessao = api.sessaoAtual();

  // O back recusou o token (vencido ou o back reiniciou). O realApi já apagou a sessão;
  // aqui só marcamos o motivo, e a proteção abaixo leva para o login com o aviso.
  useEffect(() => {
    const aoEncerrar = () => setEncerrada(true);
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, aoEncerrar);
    return () => window.removeEventListener(EVENTO_SESSAO_ENCERRADA, aoEncerrar);
  }, []);

  useEffect(() => {
    api.listarMunicipios().then(setMunicipios).catch(() => setMunicipios([]));
  }, [versao]);

  if (!sessao) {
    return <Navigate to="/gestao/entrar" replace state={{ de: location.pathname, motivo: encerrada ? 'sessao' : undefined }} />;
  }

  const cidade = municipios.find((m) => m.ibge === municipio) || { ibge: municipio, nome: meta?.municipio || 'Joinville', uf: 'SC' };
  const prefeitura = `Prefeitura de ${cidade.nome}`;

  function trocarMunicipio(ibge) {
    if (ibge === '__novo') {
      setAdicionando(true);
      return;
    }
    setMunicipio(ibge);
    salvarMunicipio(ibge);
    setAoVivo(null);
    // Detalhe de ocorrência é de uma cidade só: volta para o painel ao trocar.
    if (/\/gestao\/ocorrencias\/\d+/.test(location.pathname)) navigate('/gestao');
  }

  function sair() {
    api.sair();
    navigate('/gestao/entrar', { replace: true });
  }

  async function consultarPncp() {
    setAoVivo('buscando');
    setAoVivo(await api.consultarPncpAoVivo({ municipio }));
  }

  function reiniciar() {
    if (!window.confirm('Apagar as ocorrências criadas e voltar aos exemplos iniciais?')) return;
    api.reiniciarDemo();
    navigate('/gestao');
    window.location.reload();
  }

  const limitacoes = meta?.limitacoes || LIMITACOES_PADRAO;
  const semDados = meta && meta.carregado === false;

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
            <label className="seletor-cidade">
              <Icone nome="cidade" tamanho={18} />
              <span className="oculto-visual">Município</span>
              <strong className="gestao-orgao">Prefeitura de</strong>
              <select value={municipio} onChange={(e) => trocarMunicipio(e.target.value)} aria-label="Município">
                {(municipios.length ? municipios : [cidade]).map((m) => (
                  <option key={m.ibge} value={m.ibge}>
                    {m.nome}/{m.uf}
                    {m.carregado === false ? ' (sem dados)' : ''}
                  </option>
                ))}
                <option value="__novo">+ Adicionar pelo CNPJ…</option>
              </select>
            </label>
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
              {meta?.carregado ? `${meta.total_registros.toLocaleString('pt-BR')} contratos até ${fmtData(meta.data_recorte)}` : 'não carregado'}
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

        {adicionando && (
          <AdicionarCidade
            aoFechar={() => setAdicionando(false)}
            aoAdicionar={(m) => {
              setAdicionando(false);
              setVersao((v) => v + 1);
              trocarMunicipio(m.ibge);
            }}
          />
        )}

        <main className="gestao-main" key={`${municipio}-${versao}`}>
          {semDados && location.pathname !== '/gestao/lgpd' ? (
            <CidadeSemDados cidade={cidade} meta={meta} aoImportar={() => setVersao((v) => v + 1)} />
          ) : (
            <Outlet context={{ municipio, cidade, prefeitura, meta }} />
          )}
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

// Cidade configurada, mas sem contratos carregados: baixa do PNCP agora, pelo navegador.
function CidadeSemDados({ cidade, meta, aoImportar }) {
  const [progresso, setProgresso] = useState(null);
  const [erro, setErro] = useState('');
  async function importar() {
    setErro('');
    setProgresso({ pagina: 0, totalPaginas: 1, mensagem: 'Conectando ao PNCP…' });
    try {
      await api.importarMunicipio(cidade.ibge, setProgresso);
      aoImportar();
    } catch (e) {
      setErro(e.message);
      setProgresso(null);
    }
  }
  const pct = progresso ? Math.round((progresso.pagina / Math.max(1, progresso.totalPaginas)) * 100) : 0;
  return (
    <div className="pagina">
      <section className="cartao sem-dados">
        <span className="indicador-icone fundo-azul">
          <Icone nome="cidade" tamanho={26} />
        </span>
        <h1>
          {cidade.nome}/{cidade.uf} ainda não tem contratos carregados
        </h1>
        <p>
          O Olho Vivo é o mesmo para qualquer prefeitura: muda só o CNPJ do órgão no PNCP ({meta?.cnpj_orgao || cidade.cnpj}). Baixe os contratos
          publicados em 2026 e aplique as mesmas regras usadas em Joinville.
        </p>
        <p className="dica">
          A carga leva de 1 a 4 minutos (até 500 contratos por página, com pausa entre páginas para o PNCP não bloquear). As regras de categoria foram
          ajustadas com os dados de Joinville: em outra cidade elas podem achar menos contratos.
        </p>
        {progresso ? (
          <div className="progresso" role="status" aria-live="polite">
            <div className="barra">
              <div className="barra-valor" style={{ width: `${pct}%` }} />
            </div>
            <span className="dica">{progresso.mensagem}</span>
          </div>
        ) : (
          <button type="button" className="btn btn-primario" onClick={importar}>
            <Icone nome="download" tamanho={18} /> Baixar contratos do PNCP agora
          </button>
        )}
        <Erro texto={erro} />
      </section>
    </div>
  );
}

function AdicionarCidade({ aoFechar, aoAdicionar }) {
  const [cnpj, setCnpj] = useState('');
  const [erro, setErro] = useState('');
  const [buscando, setBuscando] = useState(false);
  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setBuscando(true);
    try {
      aoAdicionar(await api.adicionarMunicipioPorCnpj(cnpj));
    } catch (err) {
      setErro(err.message);
    } finally {
      setBuscando(false);
    }
  }
  return (
    <div className="faixa-adicionar">
      <form onSubmit={enviar} className="cartao form-linha">
        <label className="campo">
          <span className="campo-rotulo">CNPJ do órgão no PNCP</span>
          <input value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="Ex.: 83.169.623/0001-10" inputMode="numeric" autoFocus />
        </label>
        <button className="btn btn-primario" disabled={buscando}>
          {buscando ? 'Conferindo no PNCP…' : 'Adicionar cidade'}
        </button>
        <button type="button" className="btn btn-secundario" onClick={aoFechar}>
          Cancelar
        </button>
        <Erro texto={erro} />
        <p className="dica">O PNCP confirma o nome e o código IBGE do órgão. Depois é só baixar os contratos.</p>
      </form>
    </div>
  );
}
