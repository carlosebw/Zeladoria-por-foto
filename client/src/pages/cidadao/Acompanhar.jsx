import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/index.js';
import { STATUS, STATUS_ORDEM } from '../../constants.js';
import { Erro, Icone } from '../../components/ui.jsx';
import { fmtDataHora } from '../../utils.js';

const DESCRICAO_STATUS = {
  recebida: 'A prefeitura recebeu seu registro.',
  em_analise: 'Um fiscal está analisando o problema.',
  encaminhada: 'O problema foi encaminhado para a equipe ou empresa responsável.',
  resolvida: 'O atendimento foi concluído.',
};
const ICONE_STATUS = { recebida: 'inbox', em_analise: 'lupa', encaminhada: 'envio', resolvida: 'check' };

export default function Acompanhar() {
  const { codigo } = useParams();
  const navigate = useNavigate();
  const [entrada, setEntrada] = useState(codigo || '');
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!codigo) {
      setDados(null);
      return;
    }
    let ativo = true;
    setCarregando(true);
    setErro('');
    api
      .consultarProtocolo(codigo)
      .then((r) => {
        if (!ativo) return;
        if (!r) {
          setDados(null);
          setErro('Protocolo não encontrado. Confira as letras e os números.');
        } else setDados(r);
      })
      .catch((e) => ativo && setErro(e.message))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [codigo]);

  function buscar(e) {
    e.preventDefault();
    const alvo = entrada.trim().toUpperCase();
    if (alvo) navigate(`/protocolo/${alvo}`);
  }

  return (
    <section className="acompanhar">
      <h1>Acompanhar protocolo</h1>
      <form className="busca-protocolo" onSubmit={buscar}>
        <input
          value={entrada}
          onChange={(e) => setEntrada(e.target.value)}
          placeholder="ZEL-XXXXXXXX"
          aria-label="Número do protocolo"
          autoCapitalize="characters"
        />
        <button className="btn btn-primario">Buscar</button>
      </form>

      {carregando && <p className="dica">Buscando…</p>}
      <Erro texto={erro} />
      {dados && !carregando && <LinhaDoTempo dados={dados} />}

      <Link className="link-secundario" to="/">
        Voltar ao início
      </Link>
    </section>
  );
}

function LinhaDoTempo({ dados }) {
  const atual = STATUS_ORDEM.indexOf(dados.status);
  const quando = Object.fromEntries((dados.historico || []).map((h) => [h.status, h.em]));
  return (
    <div className="cartao">
      <p className="protocolo-codigo pequeno">{dados.protocolo}</p>
      <ol className="linha-tempo">
        {STATUS_ORDEM.map((s, i) => {
          const classe = i < atual ? 'feito' : i === atual ? 'atual' : 'futuro';
          return (
            <li key={s} className={`passo ${classe}`}>
              <span className="passo-icone">
                <Icone nome={ICONE_STATUS[s]} tamanho={18} />
              </span>
              <div className="passo-texto">
                <strong>{STATUS[s]}</strong>
                <span>{i <= atual ? DESCRICAO_STATUS[s] : 'Aguardando'}</span>
                {quando[s] && <time>{fmtDataHora(quando[s])}</time>}
              </div>
            </li>
          );
        })}
      </ol>
      {dados.confirmacoes > 0 && (
        <p className="dica">
          <Icone nome="usuarios" tamanho={16} /> {dados.confirmacoes}{' '}
          {dados.confirmacoes === 1 ? 'pessoa confirmou' : 'pessoas confirmaram'} este problema.
        </p>
      )}
    </div>
  );
}
