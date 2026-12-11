import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import { fixarPrefeitura } from '../../api/sessao.js';
import { USE_MOCKS } from '../../constants.js';
import { Carregando, Erro, Icone, Logo } from '../../components/ui.jsx';

// Tela de entrada da Gestão em dois passos: primeiro a prefeitura, depois usuário e senha.
// A sessão fica presa à prefeitura escolhida; para trocar, a pessoa sai e entra de novo.
// As mensagens de erro (login_invalido, limite_login) vêm do back.
export default function Entrar() {
  const navigate = useNavigate();
  const location = useLocation();
  const destino = location.state?.de || '/gestao';
  const [prefeituras, setPrefeituras] = useState(null);
  const [prefeitura, setPrefeitura] = useState(null);
  const [usuario, setUsuario] = useState('admin');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api
      .listarPrefeituras()
      .then((lista) => {
        setPrefeituras(lista);
        if (lista.length === 1) setPrefeitura(lista[0]);
      })
      .catch((e) => setErro(e.message));
  }, []);

  if (api.sessaoAtual()) return <Navigate to={destino} replace />;

  async function aoEntrar(e) {
    e.preventDefault();
    setErro('');
    if (!usuario.trim() || !senha) return setErro('Informe usuário e senha.');
    setEnviando(true);
    try {
      await api.entrar({ usuario: usuario.trim(), senha });
      if (!fixarPrefeitura(prefeitura.ibge)) {
        setSenha('');
        return setErro(`Este usuário não tem acesso à Prefeitura de ${prefeitura.nome}.`);
      }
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
        {location.state?.motivo === 'sessao' && (
          <p className="aviso aviso-alerta" role="status">Sua sessão terminou. Entre de novo.</p>
        )}

        {!prefeitura ? (
          <>
            <p className="dica">Qual prefeitura?</p>
            {!prefeituras && !erro && <Carregando />}
            <ul className="lista-cidades">
              {(prefeituras || []).map((p) => (
                <li key={p.ibge}>
                  <button type="button" className="btn btn-secundario btn-grande btn-bloco" onClick={() => setPrefeitura(p)}>
                    <Icone nome="cidade" tamanho={20} /> Prefeitura de {p.nome} · {p.uf}
                  </button>
                </li>
              ))}
            </ul>
            <Erro texto={erro} />
          </>
        ) : (
          <>
            <p className="dica">
              <strong>Prefeitura de {prefeitura.nome}</strong> · Secretaria de obras
              {prefeituras && prefeituras.length > 1 && (
                <>
                  {' '}
                  ·{' '}
                  <button
                    type="button"
                    className="botao-link"
                    onClick={() => {
                      setPrefeitura(null);
                      setErro('');
                    }}
                  >
                    trocar
                  </button>
                </>
              )}
            </p>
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
          </>
        )}
        <Link className="link-secundario" to="/">
          Ir para o app do cidadão
        </Link>
      </form>
    </div>
  );
}
