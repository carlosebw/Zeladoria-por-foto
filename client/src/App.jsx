import { Navigate, Route, Routes } from 'react-router-dom';
import CidadaoLayout from './pages/cidadao/CidadaoLayout.jsx';
import Inicio from './pages/cidadao/Inicio.jsx';
import Registrar from './pages/cidadao/Registrar.jsx';
import Acompanhar from './pages/cidadao/Acompanhar.jsx';
import GestaoLayout from './pages/gestao/GestaoLayout.jsx';
import Painel from './pages/gestao/Painel.jsx';
import Ocorrencias from './pages/gestao/Ocorrencias.jsx';
import OcorrenciaDetalhe from './pages/gestao/OcorrenciaDetalhe.jsx';
import Contratos from './pages/gestao/Contratos.jsx';
import Radar from './pages/gestao/Radar.jsx';
import Entrar from './pages/gestao/Entrar.jsx';
import Lgpd from './pages/gestao/Lgpd.jsx';
import Privacidade from './pages/cidadao/Privacidade.jsx';

export default function App() {
  return (
    <Routes>
      {/* Olho Vivo Cidadão (celular) */}
      <Route element={<CidadaoLayout />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/registrar" element={<Registrar />} />
        <Route path="/protocolo" element={<Acompanhar />} />
        <Route path="/protocolo/:codigo" element={<Acompanhar />} />
        <Route path="/privacidade" element={<Privacidade />} />
      </Route>

      {/* Olho Vivo Gestão (notebook). O layout manda para /gestao/entrar quem não fez login. */}
      <Route path="/gestao/entrar" element={<Entrar />} />
      <Route path="/gestao" element={<GestaoLayout />}>
        <Route index element={<Painel />} />
        <Route path="ocorrencias" element={<Ocorrencias />} />
        <Route path="ocorrencias/:id" element={<OcorrenciaDetalhe />} />
        <Route path="contratos" element={<Contratos />} />
        <Route path="radar" element={<Radar />} />
        <Route path="lgpd" element={<Lgpd />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
