import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import { ModoBanner, fmtDia, useMeta } from '../../components/ui.jsx';
import { LIMITACAO } from '../../constants.js';

export default function PainelLayout() {
  const meta = useMeta();
  const navigate = useNavigate();
  const [municipios, setMunicipios] = useState([]);
  const [municipioIbge, setMunicipioIbge] = useState('');
  const autenticado = api.estaAutenticado();

  useEffect(() => {
    if (!autenticado) return;
    api.listarMunicipiosPainel().then((lista) => {
      setMunicipios(lista || []);
      if (lista?.length) setMunicipioIbge((atual) => atual || lista[0].ibge);
    });
  }, [autenticado]);

  if (!autenticado) return <Navigate to="/painel/entrar" replace />;

  // Ao sair, volta para a tela padrão (app do cidadão).
  function sair() {
    api.sair();
    navigate('/');
  }

  return (
    <div className="painel">
      <ModoBanner meta={meta} />
      <header className="painel-header">
        <h1>Painel · Zeladoria por Foto</h1>
        <label className="seletor-municipio">
          Município
          <select value={municipioIbge} onChange={(e) => { setMunicipioIbge(e.target.value); navigate('/painel/ocorrencias'); }}>
            {municipios.map((m) => <option key={m.ibge} value={m.ibge}>{m.nome}</option>)}
          </select>
        </label>
        <nav>
          <NavLink to="/painel/ocorrencias">Ocorrências</NavLink>
          <NavLink to="/painel/resumo">Resumo por categoria</NavLink>
          <button className="link" onClick={sair}>Sair</button>
        </nav>
      </header>

      <main className="painel-main">
        {municipioIbge ? <Outlet context={{ municipioIbge }} /> : <p>Carregando…</p>}
      </main>

      <footer className="painel-rodape">
        <span><strong>Fonte:</strong> {meta?.fonte || 'PNCP e IBGE'}</span>
        <span><strong>Recorte:</strong> {fmtDia(meta?.dataRecorte)}</span>
        <span className="limitacao"><strong>Limitação:</strong> {LIMITACAO}</span>
      </footer>
    </div>
  );
}
