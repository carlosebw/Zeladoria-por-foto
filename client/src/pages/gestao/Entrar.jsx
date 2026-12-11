import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import { PREFEITURA, USE_MOCKS } from '../../constants.js';
import { Erro, Logo } from '../../components/ui.jsx';

// Tela de entrada da Gestão. As mensagens de erro (login_invalido, limite_login) vêm do back.
export default function Entrar() {
  const navigate = useNavigate();
  const location = useLocation();
  const destino = location.state?.de || '/gestao';
  const [usuario, setUsuario] = useState('admin');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (api.sessaoAtual()) return <Navigate to={destino} replace />;

  async function aoEntrar(e) {
    e.preventDefault();
    setErro('');
    if (!usuario.trim() || !senha) return setErro('Informe usuário e senha.');
    setEnviando(true);
    try {
      await api.entrar({ usuario: usuario.trim(), senha });
      navigate(destino, { replace: true });
    } catch (err) {
      setSenha('');
      setErro(err.message || 'Não foi possível entrar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="entrar">
      <form className="cartao entrar-cartao" onSubmit={aoEntrar} noValidate>
        <div className="entrar-marca">
          <Logo tamanho={34} subtitulo="Gestão" />
        </div>
        <p className="dica">{PREFEITURA} · Secretaria de obras</p>
        {location.state?.motivo === 'sessao' && (
          <p className="aviso aviso-alerta" role="status">Sua sessão terminou. Entre de novo.</p>
        )}

        <label className="campo">
          <span className="campo-rotulo">Usuário</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" />
        </label>
        <label className="campo">
          <span className="campo-rotulo">Senha</span>
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" autoFocus />
        </label>

        <Erro texto={erro} />
        {USE_MOCKS && <p className="dica">Modo demonstração: usuário admin, qualquer senha.</p>}

        <button className="btn btn-primario btn-grande btn-bloco" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <Link className="link-secundario" to="/">
          Ir para o app do cidadão
        </Link>
      </form>
    </div>
  );
}
