import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import {
  Carregando,
  Erro,
  Etiqueta,
  Icone,
  PrioridadeEtiqueta,
  SituacaoEtiqueta,
  StatusEtiqueta,
  categoriaNome,
  useCarregar,
} from '../../components/ui.jsx';
import { BarrasHorizontais, Colunas } from '../../components/Graficos.jsx';
import { categoriaEfetiva, fmtData, fmtMoeda, haQuanto, precisaRevisao, prioridadeEfetiva } from '../../utils.js';
import {
  aberta,
  achatarContratos,
  categoriasSemContrato,
  ordenarFila,
  semContrato as semContratoNoRadar,
  vencimentosPorMes,
} from './dados.js';
import AvisoRecorte from './AvisoRecorte.jsx';

// Resumo da triagem como título; registros antigos sem resumo usam a descrição.
const tituloDe = (o) => o.ia?.resumo || (o.descricao || '').slice(0, 80) || categoriaNome(categoriaEfetiva(o));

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
  const todosContratos = achatarContratos(contratos);
  const vencendo = todosContratos.filter((c) => c.situacao === 'vence_90d');
  const valorVencendo = vencendo.reduce((s, c) => s + c.valor, 0);
  const abertasSemContrato = abertas.filter((o) => semContrato(o, semCategorias));
  const altasSemContrato = ordenarFila(altas.filter((o) => semContrato(o, semCategorias)));
  const paraRevisar = abertas.filter(precisaRevisao).length;
  const recentes = [...ocorrencias].sort((a, b) => b.criada_em.localeCompare(a.criada_em)).slice(0, 6);

  // Gráfico 1: abertas por tipo, cinza quando o tipo não tem contrato vigente.
  const porTipo = {};
  for (const o of abertas) porTipo[categoriaEfetiva(o)] = (porTipo[categoriaEfetiva(o)] || 0) + 1;
  const barrasTipo = Object.entries(porTipo)
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => {
      const sem = Boolean(radar.aviso) || c === 'outros' || semCategorias.has(c);
      return {
        chave: c,
        rotulo: categoriaNome(c),
        valor: n,
        cor: sem ? 'cinza' : 'azul',
        etiqueta: sem ? <Etiqueta cor="cinza">sem contrato</Etiqueta> : null,
        detalhe: `${n} abertas de ${categoriaNome(c)}${sem ? ', sem contrato vigente no PNCP' : ''}. Clique para ver.`,
        to: `/gestao/ocorrencias?categoria=${c}`,
      };
    });

  // Gráfico 2: bairros com mais ocorrências abertas (confirmações contam como relatos).
  const porBairro = {};
  for (const o of abertas) porBairro[o.bairro] = (porBairro[o.bairro] || 0) + 1 + (o.confirmacoes || 0);
  const barrasBairro = Object.entries(porBairro)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([b, n]) => ({
      chave: b,
      rotulo: b,
      valor: n,
      cor: 'marinho',
      detalhe: `${n} relatos em aberto no bairro ${b}, contando confirmações. Clique para ver.`,
      to: `/gestao/ocorrencias?bairro=${encodeURIComponent(b)}`,
    }));

  // Gráfico 3: vencimentos por mês nos próximos 6 meses.
  const meses = vencimentosPorMes(todosContratos, 6).map((m) => ({
    chave: m.mes,
    rotulo: m.rotulo,
    valor: m.quantidade,
    destaque: m.dentro90,
    detalhe: `${m.quantidade} contratos vencem em ${m.rotuloLongo} (${fmtMoeda(m.valor)}). Clique para ver.`,
    to: `/gestao/contratos?mes=${m.mes}`,
  }));

  const indicadores = [
    {
      icone: 'ocorrencias',
      cor: 'azul',
      numero: abertas.length,
      texto: 'Ocorrências abertas',
      sub: paraRevisar ? `${paraRevisar} para revisar a classificação` : 'todas com classificação confiável',
      to: '/gestao/ocorrencias',
    },
    {
      icone: 'alerta',
      cor: 'vermelho',
      numero: altas.length,
      texto: 'Prioridade alta',
      sub: 'risco, alagamento ou via bloqueada',
      to: '/gestao/ocorrencias?prioridade=alta',
    },
    {
      icone: 'relogio',
      cor: 'laranja',
      numero: vencendo.length,
      texto: 'Contratos vencendo em 90 dias',
      sub: `${fmtMoeda(valorVencendo)} em contratos`,
      to: '/gestao/contratos?situacao=vence_90d',
    },
    {
      icone: 'sem',
      cor: 'cinza',
      numero: abertasSemContrato.length,
      texto: 'Ocorrências sem contrato',
      sub: 'tipo sem contrato vigente no PNCP',
      to: '/gestao/ocorrencias?contrato=sem',
    },
  ];

  return (
    <div className="pagina">
      <div className="pagina-titulo">
        <h1>Painel</h1>
        <p className="dica">Visão geral das ocorrências e dos contratos de manutenção urbana. Clique em qualquer número ou barra para ver a lista.</p>
      </div>

      <AvisoRecorte aviso={radar.aviso} />

      <div className="indicadores">
        {indicadores.map((i) => (
          <Link key={i.texto} to={i.to} className="cartao indicador" title="Clique para ver a lista">
            <span className={`indicador-icone fundo-${i.cor}`}>
              <Icone nome={i.icone} tamanho={22} />
            </span>
            <span className="indicador-numero">{i.numero}</span>
            <span className="indicador-texto">{i.texto}</span>
            <span className="indicador-sub">{i.sub}</span>
          </Link>
        ))}
      </div>

      <div className="tres-colunas">
        <section className="cartao">
          <div className="cartao-titulo">
            <h2>Abertas por tipo</h2>
          </div>
          <BarrasHorizontais itens={barrasTipo} vazio="Nenhuma ocorrência aberta." />
          <p className="legenda">
            <span className="ponto cor-azul" /> com contrato vigente <span className="ponto cor-cinza" /> sem contrato no PNCP
          </p>
        </section>
        <section className="cartao">
          <div className="cartao-titulo">
            <h2>Vencimentos de contratos</h2>
            <Link to="/gestao/radar">Radar</Link>
          </div>
          <Colunas colunas={meses} vazio="Nenhum contrato vence nos próximos 6 meses." />
          <p className="legenda">
            <span className="ponto cor-laranja" /> mês com contrato vencendo em até 90 dias <span className="ponto cor-azul-claro" /> depois
          </p>
        </section>
        <section className="cartao">
          <div className="cartao-titulo">
            <h2>Bairros com mais relatos</h2>
          </div>
          <BarrasHorizontais itens={barrasBairro} vazio="Nenhuma ocorrência aberta." />
          <p className="legenda">Conta cada ocorrência aberta e as confirmações de outras pessoas.</p>
        </section>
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
                  <th>Ocorrência</th>
                  <th>Tipo</th>
                  <th>Bairro</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th>Aberta</th>
                </tr>
              </thead>
              <tbody>
                {recentes.length === 0 && (
                  <tr>
                    <td colSpan={6} className="dica centro">
                      Nenhuma ocorrência registrada nesta cidade.
                    </td>
                  </tr>
                )}
                {recentes.map((o) => (
                  <tr key={o.id} className="clicavel" onClick={() => navigate(`/gestao/ocorrencias/${o.id}`)}>
                    <td className="ocorrencia-titulo">
                      <strong>{tituloDe(o)}</strong>
                      <span className="mono dica">{o.protocolo}</span>
                    </td>
                    <td>
                      {categoriaNome(categoriaEfetiva(o))}
                      {!o.foto && <Etiqueta cor="cinza" title="Registro enviado sem foto">sem foto</Etiqueta>}
                    </td>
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
              {vencendo.slice(0, 4).map((c) => (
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
              {vencendo.length > 4 && (
                <li className="dica">
                  <Link to="/gestao/contratos?situacao=vence_90d">Mais {vencendo.length - 4} contratos vencendo</Link>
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
                    <strong>{tituloDe(o)}</strong>
                    <span>
                      {o.bairro} · {o.protocolo} · {haQuanto(o.criada_em)}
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
