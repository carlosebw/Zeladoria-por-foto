import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/index.js';
import { CATEGORIAS, PRIORIDADES, STATUS } from '../../constants.js';
import {
  Carregando,
  Erro,
  Etiqueta,
  Icone,
  PrioridadeEtiqueta,
  StatusEtiqueta,
  categoriaNome,
  useCarregar,
} from '../../components/ui.jsx';
import { categoriaEfetiva, haQuanto, precisaRevisao, prioridadeEfetiva } from '../../utils.js';
import { categoriasSemContrato, ordenarFila, semContrato } from './dados.js';

export default function Ocorrencias() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filtro = {
    categoria: params.get('categoria') || '',
    status: params.get('status') || 'abertas',
    prioridade: params.get('prioridade') || '',
    contrato: params.get('contrato') || '',
    bairro: params.get('bairro') || '',
    foto: params.get('foto') || '',
  };
  const { dados, erro, carregando } = useCarregar(() => Promise.all([api.listarOcorrencias(), api.obterRadar()]));

  function mudar(campo, valor) {
    const p = new URLSearchParams(params);
    if (valor) p.set(campo, valor);
    else p.delete(campo);
    setParams(p, { replace: true });
  }

  if (carregando) return <Carregando />;
  if (erro) return <Erro texto={erro} />;

  const [ocorrencias, radar] = dados;
  const semCategorias = categoriasSemContrato(radar);
  const lista = ordenarFila(
    ocorrencias.filter((o) => {
      if (filtro.categoria && categoriaEfetiva(o) !== filtro.categoria) return false;
      if (filtro.status === 'abertas' && o.status === 'resolvida') return false;
      if (filtro.status && filtro.status !== 'abertas' && filtro.status !== 'todas' && o.status !== filtro.status) return false;
      if (filtro.prioridade && prioridadeEfetiva(o) !== filtro.prioridade) return false;
      if (filtro.contrato === 'sem' && !semContrato(o, semCategorias)) return false;
      if (filtro.bairro && o.bairro !== filtro.bairro) return false;
      if (filtro.foto === 'sem' && o.foto) return false;
      return true;
    }),
  );
  const bairros = [...new Set(ocorrencias.map((o) => o.bairro))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return (
    <div className="pagina">
      <div className="pagina-titulo">
        <h1>Ocorrências</h1>
        <p className="dica">Fila por prioridade e, dentro dela, da mais antiga para a mais nova.</p>
      </div>

      <div className="filtros cartao">
        <label>
          Tipo
          <select value={filtro.categoria} onChange={(e) => mudar('categoria', e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(CATEGORIAS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select value={filtro.status} onChange={(e) => mudar('status', e.target.value)}>
            <option value="abertas">Abertas</option>
            <option value="todas">Todas</option>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Prioridade
          <select value={filtro.prioridade} onChange={(e) => mudar('prioridade', e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(PRIORIDADES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Contrato
          <select value={filtro.contrato} onChange={(e) => mudar('contrato', e.target.value)}>
            <option value="">Todos</option>
            <option value="sem">Sem contrato no PNCP</option>
          </select>
        </label>
        <label>
          Bairro
          <select value={filtro.bairro} onChange={(e) => mudar('bairro', e.target.value)}>
            <option value="">Todos</option>
            {bairros.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label>
          Foto
          <select value={filtro.foto} onChange={(e) => mudar('foto', e.target.value)}>
            <option value="">Com e sem foto</option>
            <option value="sem">Só sem foto</option>
          </select>
        </label>
        <span className="filtros-total">
          {lista.length} ocorrências
          {(filtro.categoria || filtro.prioridade || filtro.contrato || filtro.bairro || filtro.foto || filtro.status !== 'abertas') && (
            <button type="button" className="botao-link" onClick={() => setParams({}, { replace: true })}>
              Limpar filtros
            </button>
          )}
        </span>
      </div>

      <section className="cartao sem-padding">
        <div className="tabela-wrap alta">
          <table className="tabela tabela-ocorrencias">
            <thead>
              <tr>
                <th>Ocorrência</th>
                <th>Tipo</th>
                <th>Bairro</th>
                <th>Prioridade</th>
                <th>Status</th>
                <th>Contrato</th>
                <th title="Outras pessoas que relataram o mesmo problema">Confirmações</th>
                <th>Aberta</th>
              </tr>
            </thead>
            <tbody>
              {lista.length === 0 && (
                <tr>
                  <td colSpan={8} className="dica centro">
                    Nenhuma ocorrência com esses filtros.
                  </td>
                </tr>
              )}
              {lista.map((o) => (
                <tr key={o.id} className="clicavel" onClick={() => navigate(`/gestao/ocorrencias/${o.id}`)}>
                  <td className="ocorrencia-titulo">
                    {/* Resumo da triagem como título; registros antigos sem resumo usam a descrição. */}
                    <strong>{o.ia?.resumo || (o.descricao || '').slice(0, 80) || categoriaNome(categoriaEfetiva(o))}</strong>
                    <span className="mono dica">{o.protocolo}</span>
                  </td>
                  <td>
                    {categoriaNome(categoriaEfetiva(o))}
                    {precisaRevisao(o) && (
                      <Etiqueta cor="laranja" title="Confiança baixa da classificação: confirme o tipo">
                        revisar
                      </Etiqueta>
                    )}
                    {!o.foto && (
                      <Etiqueta cor="cinza" title="Registro enviado sem foto: classificado só pelo texto">
                        sem foto
                      </Etiqueta>
                    )}
                  </td>
                  <td>{o.bairro}</td>
                  <td>
                    <PrioridadeEtiqueta valor={prioridadeEfetiva(o)} />
                  </td>
                  <td>
                    <StatusEtiqueta valor={o.status} />
                  </td>
                  <td>
                    {o.status_contrato === 'encontrado' ? (
                      <Etiqueta cor="verde">vinculado</Etiqueta>
                    ) : semContrato(o, semCategorias) ? (
                      <Etiqueta cor="cinza">sem contrato</Etiqueta>
                    ) : (
                      <span className="dica">a escolher</span>
                    )}
                  </td>
                  <td>
                    {o.confirmacoes > 0 ? (
                      <span className="com-icone">
                        <Icone nome="usuarios" tamanho={16} /> {o.confirmacoes}
                      </span>
                    ) : (
                      <span className="dica">—</span>
                    )}
                  </td>
                  <td className="dica">{haQuanto(o.criada_em)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
