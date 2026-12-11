import { Link, NavLink, Outlet } from 'react-router-dom';
import { api } from '../../api/index.js';
import { ModoBanner, useMeta } from '../../components/ui.jsx';

export default function CitizenLayout() {
  const meta = useMeta();
  // Quem já entrou no painel nesta aba vai direto para ele.
  const destinoPainel = api.estaAutenticado() ? '/painel' : '/painel/entrar';
  return (
    <div className="cidadao">
      <ModoBanner meta={meta} />
      <header className="cidadao-header">
        <div className="cidadao-topo">
          <h1>Zeladoria por Foto</h1>
          <Link className="link-secretaria" to={destinoPainel}>Acessar painel da secretaria</Link>
        </div>
        <nav>
          <NavLink to="/" end>Enviar</NavLink>
          <NavLink to="/consultar">Consultar protocolo</NavLink>
        </nav>
      </header>
      <main className="cidadao-main">
        <Outlet />
      </main>
    </div>
  );
}
