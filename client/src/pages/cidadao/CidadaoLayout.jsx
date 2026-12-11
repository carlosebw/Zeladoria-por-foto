import { Link, Outlet } from 'react-router-dom';
import { FaixaDemo, Logo } from '../../components/ui.jsx';

export default function CidadaoLayout() {
  return (
    <div className="cidadao">
      <FaixaDemo />
      <header className="cidadao-header">
        <Link to="/" aria-label="Início">
          <Logo variante="escura" tamanho={34} subtitulo="Cidadão" />
        </Link>
      </header>
      <main className="cidadao-main">
        <Outlet />
      </main>
      <footer className="cidadao-rodape">
        <Link to="/privacidade">Privacidade</Link>
        <Link to="/gestao">Acesso da prefeitura</Link>
      </footer>
    </div>
  );
}
