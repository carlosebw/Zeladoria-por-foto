import { Navigate, Route, Routes } from 'react-router-dom';
import CitizenLayout from './pages/citizen/CitizenLayout.jsx';
import Enviar from './pages/citizen/Enviar.jsx';
import Consultar from './pages/citizen/Consultar.jsx';
import PainelLayout from './pages/painel/PainelLayout.jsx';
import Entrar from './pages/painel/Entrar.jsx';
import Ocorrencias from './pages/painel/Ocorrencias.jsx';
import Resumo from './pages/painel/Resumo.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<CitizenLayout />}>
        <Route path="/" element={<Enviar />} />
        <Route path="/consultar" element={<Consultar />} />
      </Route>

      <Route path="/painel/entrar" element={<Entrar />} />
      <Route path="/painel" element={<PainelLayout />}>
        <Route index element={<Navigate to="ocorrencias" replace />} />
        <Route path="ocorrencias" element={<Ocorrencias />} />
        <Route path="ocorrencias/:id" element={<Ocorrencias />} />
        <Route path="resumo" element={<Resumo />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
