import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/index.js';
import AvisoRecorte from './AvisoRecorte.jsx';
import { CATEGORIAS, SITUACOES_CONTRATO } from '../../constants.js';
import { Carregando, Erro, Icone, SituacaoEtiqueta, categoriaNome, useCarregar } from '../../components/ui.jsx';
import { fmtCnpj, fmtData, fmtMoeda } from '../../utils.js';
import { achatarContratos } from './dados.js';

export default function Contratos() {
  const [params, setParams] = useSearchParams();
  const categoria = params.get('categoria') || '';
  const situacao = params.get('situacao') || '';
  const busca = params.get('q') || '';
  const selecionado = params.get('id') || '';
  const mes = params.get('mes') || '';
  const { dados, erro, carregando } = useCarregar(() => api.listarContratos(), []);

  function mudar(campo, valor) {
    const p = new URLSearchParams(params);
    if (valor) p.set(campo, valor);
    else p.delete(campo);
    setParams(p, { replace: true });
  }

  if (carregando) return <Carregando />;
  if (erro) return <Erro texto={erro} />;

  const todos = achatarContratos(dados);
  const termo = busca.trim().toLowerCase();
  const lista = todos.filter((c) => {
    if (categoria && c.categoria !== categoria) return false;
    if (situacao && c.situacao !== situacao) return false;
    if (mes && c.vigencia_fim.slice(0, 7) !== mes) return false;
    if (termo && !`${c.empresa.nome} ${c.numero} ${c.objeto} ${c.id_pncp}`.toLowerCase().includes(termo)) return false;
    return true;
  });
  const atual = todos.find((c) => c.id_pncp === selecionado) || null;
  const valorTotal = lista.reduce((s, c) => s + c.valor, 0);

  if (dados.aviso) {
    return (
      <div className="pagina">
        <div className="pagina-titulo">
          <h1>Contratos</h1>
        </div>
        <AvisoRecorte aviso={dados.aviso} titulo="Sem contratos para mostrar" />
      </div>
    );
  }

  return (
    <div className="pagina">
      <div className="pagina-titulo">
        <h1>Contratos</h1>
        <p className="dica">
          Contratos de serviço de manutenção urbana vigentes, publicados no PNCP até {fmtData(dados.data_recorte)}.
        </p>
      </div>

      <div className="filtros cartao">
        <label>
          Tipo
          <select value={categoria} onChange={(e) => mudar('categoria', e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(CATEGORIAS)
              .filter(([k]) => k !== 'outros')
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
        <label>
          Situação
          <select value={situacao} onChange={(e) => mudar('situacao', e.target.value)}>
            <option value="">Todas</option>
            <option value="vigente">{SITUACOES_CONTRATO.vigente}</option>
            <option value="vence_90d">{SITUACOES_CONTRATO.vence_90d}</option>
          </select>
        </label>
        <label className="filtro-busca">
          Buscar
          <input value={busca} onChange={(e) => mudar('q', e.target.value)} placeholder="Empresa, número ou objeto" />
        </label>
        <span className="filtros-total">
          {lista.length} contratos · {fmtMoeda(valorTotal)}
        </span>
      </div>

      <div className={`contratos-grade ${atual ? 'com-detalhe' : ''}`}>
        <section className="cartao sem-padding">
          <div className="tabela-wrap alta">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nº</th>
                  <th>Empresa</th>
                  <th>Tipo</th>
                  <th className="num">Valor</th>
                  <th>Fim da vigência</th>
                  <th className="num">Dias</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {lista.length === 0 && (
                  <tr>
                    <td colSpan={7} className="dica centro">
                      Nenhum contrato com esses filtros.
                    </td>
                  </tr>
                )}
                {lista.map((c) => (
                  <tr
                    key={c.id_pncp}
                    className={`clicavel ${c.id_pncp === selecionado ? 'selecionada' : ''}`}
                    onClick={() => mudar('id', c.id_pncp === selecionado ? '' : c.id_pncp)}
                  >
                    <td className="mono">{c.numero}</td>
                    <td>{c.empresa.nome}</td>
                    <td>{categoriaNome(c.categoria)}</td>
                    <td className="num">{fmtMoeda(c.valor)}</td>
                    <td>{fmtData(c.vigencia_fim)}</td>
                    <td className="num">{c.dias_para_vencer}</td>
                    <td>
                      <SituacaoEtiqueta valor={c.situacao} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {atual && (
          <aside className="cartao detalhe-contrato">
            <div className="cartao-titulo">
              <h2>Contrato nº {atual.numero}</h2>
              <button type="button" className="botao-link" onClick={() => mudar('id', '')}>
                Fechar
              </button>
            </div>
            <SituacaoEtiqueta valor={atual.situacao} />
            <dl className="dados">
              <dt>Empresa</dt>
              <dd>
                {atual.empresa.nome}
                <br />
                <span className="dica">CNPJ {fmtCnpj(atual.empresa.cnpj)}</span>
              </dd>
              <dt>Objeto</dt>
              <dd>{atual.objeto}</dd>
              <dt>Tipo</dt>
              <dd>
                {categoriaNome(atual.categoria)} <span className="dica">(casou com “{atual.trecho_casado}”)</span>
              </dd>
              <dt>Valor</dt>
              <dd>{fmtMoeda(atual.valor)}</dd>
              <dt>Vigência</dt>
              <dd>
                {fmtData(atual.vigencia_inicio)} a {fmtData(atual.vigencia_fim)} ({atual.dias_para_vencer} dias restantes)
              </dd>
              <dt>Regional</dt>
              <dd>{atual.regional || 'não informada no PNCP'}</dd>
              <dt>Compra de origem</dt>
              <dd className="mono">{atual.compra_id_pncp}</dd>
              <dt>Controle PNCP</dt>
              <dd className="mono">{atual.id_pncp}</dd>
            </dl>
            <a className="btn btn-primario" href={atual.link} target="_blank" rel="noreferrer">
              <Icone nome="externo" tamanho={18} /> Abrir no PNCP
            </a>
          </aside>
        )}
      </div>
    </div>
  );
}
