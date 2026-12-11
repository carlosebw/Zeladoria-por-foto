import { Link } from 'react-router-dom';
import { Icone } from '../../components/ui.jsx';

export default function Inicio() {
  return (
    <section className="inicio">
      <h1>Viu um problema na rua?</h1>
      <p className="inicio-texto">
        Tire uma foto, ou só descreva, e envie para a prefeitura. Você recebe um protocolo para acompanhar o atendimento.
      </p>
      <Link className="btn btn-primario btn-grande btn-bloco" to="/registrar">
        <Icone nome="camera" tamanho={22} /> Registrar problema
      </Link>
      <Link className="link-secundario" to="/protocolo">
        Acompanhar protocolo
      </Link>

      <ul className="inicio-passos">
        <li>
          <span className="passo-num">1</span> Foto (opcional) e descrição do problema
        </li>
        <li>
          <span className="passo-num">2</span> A prefeitura identifica o tipo e a empresa responsável
        </li>
        <li>
          <span className="passo-num">3</span> Você acompanha cada etapa pelo protocolo
        </li>
      </ul>
      <p className="dica centro">
        Não pedimos nome, CPF, telefone nem e-mail. <Link to="/privacidade">Aviso de privacidade</Link>
      </p>
    </section>
  );
}
