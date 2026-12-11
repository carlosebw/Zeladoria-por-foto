import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import {
  Carregando,
  Erro,
  Icone,
  PrioridadeEtiqueta,
  SituacaoEtiqueta,
  StatusEtiqueta,
  categoriaNome,
  useCarregar,
} from '../../components/ui.jsx';
import { categoriaEfetiva, fmtData, haQuanto, prioridadeEfetiva } from '../../utils.js';
import { aberta, achatarContratos, categoriasSemContrato, ordenarFila, semContrato as semContratoNoRadar } from './dados.js';
import AvisoRecorte from './AvisoRecorte.jsx';

export default function Painel() {
  const navigate = useNavigate();
  const { dados, erro, carregando } = useCarregar(() =>
    Promise.all([api.listarOcorrencias(), api.obterRadar(), api.listarContratos()]),
  );

  if (carregando) return <Carregando />;
  if (erro) return <Erro texto={erro} />;

  const [ocorrencias, radar, contratos] = dados;
  const semCategorias = categoriasSemContrato(radar);
  // Sem recorte carregado, nenhuma ocorrência tem contrato conhecido.
  const semContrato = (o, cats) => Boolean(radar.aviso) || semContratoNoRadar(o, cats);
  const abertas = ocorrencias.filter(aberta);
  const altas = abertas.filter((o) => prioridadeEfetiva(o) === 'alta');
  const vencendo = achatarContratos(contratos).filter((c) => c.situacao === 'vence_90d');
  const abertasSemContrato = abertas.filter((o) => semContrato(o, semCategorias));
  const altasSemContrato = ordenarFila(altas.filter((o) => semContrato(o, semCategorias)));
  const recentes = [...ocorrencias].sort((a, b) => b.criada_em.localeCompare(a.criada_em)).slice(0, 6);

  const indicadores = [
    { icone: 'ocorrencias', cor: 'azul', numero: abertas.length, texto: 'Ocorrências abertas', to: '/gestao/ocorrencias' },
    { icone: 'alerta', cor: 'vermelho', numero: altas.length, texto: 'Prioridade alta', to: '/gestao/ocorrencias?prioridade=alta' },
    { icone: 'relogio', cor: 'laranja', numero: vencendo.length, texto: 'Contratos vencendo em 90 dias', to: '/gestao/contratos?situacao=vence_90d' },
    { icone: 'sem', cor: 'cinza', numero: abertasSemContrato.length, texto: 'Ocorrências sem contrato', to: '/gestao/ocorrencias?contrato=sem' },
  ];

  return (
    <div className="pagina">
      <div className="pagina-titulo">
        <h1>Painel</h1>
        <p className="dica">Visão geral das ocorrências e dos contratos de manutenção urbana.</p>
      </div>

      <AvisoRecorte aviso={radar.aviso} />

      <div className="indicadores">
        {indicadores.map((i) => (
          <Link key={i.texto} to={i.to} className="cartao indicador">
            <span className={`indicador-icone fundo-${i.cor}`}>
              <Icone nome={i.icone} tamanho={22} />
            </span>
            <span className="indicador-numero">{i.numero}</span>
            <span className="indicador-texto">{i.texto}</span>
          </Link>
        ))}
      </div>

      <div className="duas-colunas">
        <section className="cartao">
          <div className="cartao-titulo">
            <h2>Ocorrências recentes</h2>
            <Link to="/gestao/ocorrencias">Ver todas</Link>
          </div>
          <div className="tabela-wrap">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Protocolo</th>
                  <th>Tipo</th>
                  <th>Bairro</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th>Aberta</th>
                </tr>
              </thead>
              <tbody>
                {recentes.map((o) => (
                  <tr key={o.id} className="clicavel" onClick={() => navigate(`/gestao/ocorrencias/${o.id}`)}>
                    <td className="mono">{o.protocolo}</td>
                    <td>{categoriaNome(categoriaEfetiva(o))}</td>
                    <td>{o.bairro}</td>
                    <td>
                      <PrioridadeEtiqueta valor={prioridadeEfetiva(o)} />
                    </td>
                    <td>
                      <StatusEtiqueta valor={o.status} />
                    </td>
                    <td className="dica">{haQuanto(o.criada_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="cartao">
          <div className="cartao-titulo">
            <h2>Alertas</h2>
          </div>

          <h3 className="alerta-grupo">
            <Icone nome="relogio" tamanho={18} /> Contratos que vencem em breve
          </h3>
          {radar.aviso ? (
            <p className="dica">{radar.aviso}</p>
          ) : vencendo.length === 0 ? (
            <p className="dica">Nenhum contrato vence nos próximos 90 dias.</p>
          ) : (
            <ul className="lista-alertas">
              {vencendo.slice(0, 5).map((c) => (
                <li key={c.id_pncp}>
                  <Link to={`/gestao/contratos?id=${encodeURIComponent(c.id_pncp)}`}>
                    <strong>{c.empresa.nome}</strong>
                    <span>
                      {categoriaNome(c.categoria)} · nº {c.numero} · vence em {fmtData(c.vigencia_fim)} ({c.dias_para_vencer} dias)
                    </span>
                  </Link>
                  <SituacaoEtiqueta valor={c.situacao} />
                </li>
              ))}
              {vencendo.length > 5 && (
                <li className="dica">
                  <Link to="/gestao/contratos?situacao=vence_90d">Mais {vencendo.length - 5} contratos vencendo</Link>
                </li>
              )}
            </ul>
          )}

          <h3 className="alerta-grupo">
            <Icone nome="alerta" tamanho={18} /> Prioridade alta sem contrato
          </h3>
          {altasSemContrato.length === 0 ? (
            <p className="dica">Nenhuma ocorrência de prioridade alta sem contrato.</p>
          ) : (
            <ul className="lista-alertas">
              {altasSemContrato.map((o) => (
                <li key={o.id}>
                  <Link to={`/gestao/ocorrencias/${o.id}`}>
                    <strong>
                      {categoriaNome(categoriaEfetiva(o))} · {o.bairro}
                    </strong>
                    <span>
                      {o.protocolo} · {haQuanto(o.criada_em)}
                    </span>
                  </Link>
                  <SituacaoEtiqueta valor="sem_contrato" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
