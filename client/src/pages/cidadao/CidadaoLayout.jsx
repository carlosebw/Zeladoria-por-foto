import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { api } from '../../api/index.js';
import { guardarCidade, lerCidade } from '../../api/sessao.js';
import { Carregando, Erro, FaixaDemo, Icone, Logo } from '../../components/ui.jsx';

// Primeira tela do cidadão: escolher a cidade. A escolha fica no navegador para a próxima visita.
function EscolherCidade({ aoEscolher }) {
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    api.listarPrefeituras().then(setLista).catch((e) => setErro(e.message));
  }, []);
  return (
    <section className="escolher-cidade">
      <h1>Qual é a sua cidade?</h1>
      <p className="dica">O registro vai para a prefeitura da cidade escolhida.</p>
      <Erro texto={erro} />
      {!lista && !erro && <Carregando />}
      <ul className="lista-cidades">
        {(lista || []).map((c) => (
          <li key={c.ibge}>
            <button type="button" className="btn btn-secundario btn-grande btn-bloco" onClick={() => aoEscolher(c)}>
              <Icone nome="pin" tamanho={20} /> {c.nome} · {c.uf}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function CidadaoLayout() {
  const [cidade, setCidade] = useState(() => lerCidade());
  // O aviso de privacidade abre mesmo antes de escolher a cidade (link do checkbox e do rodapé).
  const livre = useLocation().pathname === '/privacidade';

  function escolher(c) {
    guardarCidade(c);
    setCidade(lerCidade());
  }
  function trocar() {
    guardarCidade(null);
    setCidade(null);
  }

  return (
    <div className="cidadao">
      <FaixaDemo />
      <header className="cidadao-header">
        <Link to="/" aria-label="Início">
          <Logo variante="escura" tamanho={34} subtitulo="Cidadão" />
        </Link>
        {cidade && (
          <button type="button" className="cidade-atual" onClick={trocar} title="Trocar de cidade">
            <Icone nome="pin" tamanho={16} /> {cidade.nome} · trocar
          </button>
        )}
      </header>
      <main className="cidadao-main">
        {cidade || livre ? <Outlet context={{ cidade }} /> : <EscolherCidade aoEscolher={escolher} />}
      </main>
      <footer className="cidadao-rodape">
        <span>{cidade ? `Prefeitura de ${cidade.nome}` : 'Olho Vivo'}</span>
        <Link to="/privacidade">Privacidade</Link>
        <Link to="/gestao">Acesso da prefeitura</Link>
      </footer>
    </div>
  );
}
