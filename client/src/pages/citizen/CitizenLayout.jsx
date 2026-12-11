import { NavLink, Outlet } from 'react-router-dom';
import { ModoBanner, useMeta } from '../../components/ui.jsx';

export default function CitizenLayout() {
  const meta = useMeta();
  return (
    <div className="cidadao">
      <ModoBanner meta={meta} />
      <header className="cidadao-header">
        <h1>Zeladoria por Foto</h1>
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
