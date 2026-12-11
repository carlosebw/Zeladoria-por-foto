import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import { USE_MOCKS } from '../../constants.js';

export default function Entrar() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function aoEnviar(e) {
    e.preventDefault();
    setErro('');
    setCarregando(true);
    try {
      await api.entrar(senha);
      navigate('/painel/ocorrencias');
    } catch (err) {
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="login">
      <form className="cartao" onSubmit={aoEnviar}>
        <h1>Painel da prefeitura</h1>
        <label className="campo">
          Senha de acesso
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoFocus />
        </label>
        {USE_MOCKS && <p className="dica">Modo mock: a senha é <code>demo</code>.</p>}
        {erro && <p className="aviso-erro" role="alert">{erro}</p>}
        <button className="btn btn-grande" disabled={carregando || !senha}>Entrar</button>
      </form>
    </div>
  );
}
