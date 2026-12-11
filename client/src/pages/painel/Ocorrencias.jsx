import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { api } from '../../api/index.js';
import { CATEGORIAS, PRIORIDADES, STATUS } from '../../constants.js';
import {
  PrioridadeBadge, StatusBadge, SituacaoBadge, categoriaNome, fmtData,
} from '../../components/ui.jsx';

function Lista({ itens, selecionado }) {
  if (!itens) return <p>Carregando…</p>;
  if (itens.length === 0) return <p className="dica">Nenhuma ocorrência neste município.</p>;
  return (
    <ul className="lista">
      {itens.map((o) => (
        <li key={o.id}>
          <Link to={`/painel/ocorrencias/${o.id}`} className={`item ${String(o.id) === selecionado ? 'ativo' : ''}`}>
            <img src={o.fotoUrl} alt="" />
            <div className="item-corpo">
              <div className="item-topo">
                <PrioridadeBadge valor={o.prioridade} />
                <StatusBadge valor={o.status} />
                {o.triagemPendente && <span className="badge badge-pendente">Triagem pendente</span>}
              </div>
              <strong>{categoriaNome(o.categoria)}</strong>
              <span className="item-desc">{o.descricao}</span>
              <span className="dica">{o.protocolo} · {fmtData(o.criadaEm)}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Detalhe({ id, aoAtualizar }) {
  const [o, setO] = useState(undefined);
  const [categoria, setCategoria] = useState('');
  const [prioridade, setPrioridade] = useState('');
  const [status, setStatus] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState('');

  const aplicar = useCallback((dados) => {
    setO(dados);
    if (dados) {
      setCategoria(dados.categoria);
      setPrioridade(dados.prioridade);
      setStatus(dados.status);
    }
  }, []);

  useEffect(() => {
    setO(undefined);
    setMsg('');
    api.obterOcorrencia(id).then(aplicar);
  }, [id, aplicar]);

  if (o === undefined) return <p>Carregando…</p>;
  if (o === null) return <p>Ocorrência não encontrada.</p>;

  const t = o.triagem;
  const c = o.contratacao;

  async function salvar(patch, mensagem) {
    setSalvando(true);
    setMsg('');
    try {
      aplicar(await api.atualizarOcorrencia(o.id, patch));
      setMsg(mensagem);
      aoAtualizar();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <article className="detalhe">
      <Link className="voltar" to="/painel/ocorrencias">← Voltar à lista</Link>
      <img className="foto-detalhe" src={o.fotoUrl} alt="Foto da ocorrência" />
      <h2>{categoriaNome(o.categoria)} <PrioridadeBadge valor={o.prioridade} /></h2>
      <p>{o.descricao}</p>
      <p className="dica">{o.protocolo} · enviada em {fmtData(o.criadaEm)} · <StatusBadge valor={o.status} /></p>

      <section className="bloco">
        <h3>Triagem da IA {t.modo === 'simulado' && <span className="badge badge-sim">simulada</span>}</h3>
        {o.triagemPendente && <p className="aviso-info">Triagem pendente: confirme categoria e prioridade manualmente.</p>}
        <p><strong>Sugestão:</strong> {categoriaNome(t.categoriaIa)} · prioridade {PRIORIDADES[t.prioridadeIa]}</p>
        <p className="dica">{t.justificativaIa}</p>
        {t.revisada && <p className="dica">Revisada pelo servidor.</p>}
      </section>

      <section className="bloco">
        <h3>Contratação da categoria no município</h3>
        <p><SituacaoBadge valor={c.situacao} /> {c.mock && <span className="badge badge-sim">dado de exemplo</span>}</p>
        {c.objeto && <p>{c.objeto}</p>}
        {c.trechoCasado && <p className="dica">Trecho que casou com a palavra-chave: “{c.trechoCasado}”</p>}
        {c.nota && <p className="dica">{c.nota}</p>}
        {c.link && (
          <p className="dica">
            <a href={c.link} target="_blank" rel="noreferrer">Ver publicação no PNCP</a> · consultado em {fmtData(c.consultadoEm)}
          </p>
        )}
      </section>

      <section className="bloco">
        <h3>Decisão do servidor</h3>
        <div className="grade-form">
          <label className="campo">Categoria
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="campo">Prioridade
            <select value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
              {Object.entries(PRIORIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="campo">Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        <div className="acoes">
          <button className="btn" disabled={salvando} onClick={() => salvar({ aceitar: true, status }, 'Triagem aceita.')}>
            Aceitar sugestão da IA
          </button>
          <button
            className="btn btn-sec"
            disabled={salvando}
            onClick={() => salvar({ categoriaFinal: categoria, prioridadeFinal: prioridade, status }, 'Alterações salvas.')}
          >
            Salvar correção
          </button>
        </div>
        {msg && <p className="dica" role="status">{msg}</p>}
      </section>
    </article>
  );
}

export default function Ocorrencias() {
  const { municipioIbge } = useOutletContext();
  const { id } = useParams();
  const [itens, setItens] = useState(null);

  const carregar = useCallback(() => {
    api.listarOcorrencias({ municipioIbge }).then(setItens);
  }, [municipioIbge]);

  useEffect(() => {
    setItens(null);
    carregar();
  }, [carregar]);

  return (
    <div className={`duas-colunas ${id ? 'com-detalhe' : ''}`}>
      <aside className="coluna-lista">
        <h2>Ocorrências por prioridade</h2>
        <Lista itens={itens} selecionado={id} />
      </aside>
      <section className="coluna-detalhe">
        {id ? <Detalhe id={id} aoAtualizar={carregar} /> : <p className="dica vazio">Selecione uma ocorrência para ver os detalhes.</p>}
      </section>
    </div>
  );
}
