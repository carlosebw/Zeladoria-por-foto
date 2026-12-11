import { Link } from 'react-router-dom';
import { api } from '../../api/index.js';
import { Carregando, Erro, Etiqueta, categoriaNome, useCarregar } from '../../components/ui.jsx';
import { categoriaEfetiva, fmtData, fmtMoeda, diasParaVencer } from '../../utils.js';
import { Colunas } from '../../components/Graficos.jsx';
import { aberta, achatarContratos, vencimentosPorMes } from './dados.js';
import AvisoRecorte from './AvisoRecorte.jsx';

export default function Radar() {
  const { dados, erro, carregando } = useCarregar(() =>
    Promise.all([api.obterRadar(), api.listarOcorrencias(), api.listarContratos()]),
  );

  if (carregando) return <Carregando />;
  if (erro) return <Erro texto={erro} />;

  const [radar, ocorrencias, contratos] = dados;
  if (radar.aviso) {
    return (
      <div className="pagina">
        <div className="pagina-titulo">
          <h1>Radar de contratos</h1>
        </div>
        <AvisoRecorte aviso={radar.aviso} titulo="Sem contratos para mostrar" />
      </div>
    );
  }
  const meses = vencimentosPorMes(achatarContratos(contratos), 12).map((m) => ({
    chave: m.mes,
    rotulo: m.rotulo,
    valor: m.quantidade,
    destaque: m.dentro90,
    detalhe: `${m.quantidade} contratos vencem em ${m.rotuloLongo} (${fmtMoeda(m.valor)}). Clique para ver.`,
    to: `/gestao/contratos?mes=${m.mes}`,
  }));
  const abertasPorTipo = {};
  for (const o of ocorrencias.filter(aberta)) {
    const c = categoriaEfetiva(o);
    abertasPorTipo[c] = (abertasPorTipo[c] || 0) + 1;
  }
  const linhas = [...radar.linhas].sort((a, b) => b.vence_90d - a.vence_90d || b.vigentes - a.vigentes);
  const totalVence = linhas.reduce((s, l) => s + l.vence_90d, 0);
  const lacunas = linhas.filter((l) => l.vigentes === 0 && (abertasPorTipo[l.categoria] || 0) > 0);

  return (
    <div className="pagina">
      <div className="pagina-titulo">
        <h1>Radar de contratos</h1>
        <p className="dica">
          Por tipo de serviço: contratos vigentes e os que vencem em até {radar.limite_dias} dias. Recorte do PNCP até {fmtData(radar.data_recorte)}.
        </p>
      </div>

      <div className="resumo-radar">
        <div className="cartao destaque-laranja">
          <span className="indicador-numero">{totalVence}</span>
          <span>contratos vencem em até {radar.limite_dias} dias</span>
        </div>
        <div className="cartao destaque-cinza">
          <span className="indicador-numero">{lacunas.length}</span>
          <span>tipos com ocorrências abertas e nenhum contrato no PNCP</span>
        </div>
      </div>

      <section className="cartao">
        <div className="cartao-titulo">
          <h2>Calendário de vencimentos (12 meses)</h2>
          <span className="dica">Clique em um mês para ver os contratos</span>
        </div>
        <Colunas colunas={meses} altura={120} vazio="Nenhum contrato vence nos próximos 12 meses." />
        <p className="legenda">
          <span className="ponto cor-laranja" /> mês com contratos vencendo em até 90 dias <span className="ponto cor-azul-claro" /> depois de 90 dias
        </p>
      </section>

      <section className="cartao sem-padding">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr>
                <th>Tipo de serviço</th>
                <th className="num">Vigentes</th>
                <th className="num">Vencem em 90 dias</th>
                <th>Próximo vencimento</th>
                <th className="num">Valor vigente</th>
                <th>Empresas</th>
                <th className="num">Ocorrências abertas</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const abertas = abertasPorTipo[l.categoria] || 0;
                const classe = l.vigentes === 0 ? (abertas > 0 ? 'linha-lacuna' : 'linha-vazia') : l.vence_90d > 0 ? 'linha-alerta' : '';
                return (
                  <tr key={l.categoria} className={classe}>
                    <td>
                      <Link to={`/gestao/contratos?categoria=${l.categoria}`}>{categoriaNome(l.categoria)}</Link>
                    </td>
                    <td className="num">{l.vigentes}</td>
                    <td className="num">
                      {l.vence_90d > 0 ? (
                        <Link to={`/gestao/contratos?categoria=${l.categoria}&situacao=vence_90d`}>
                          <Etiqueta cor="laranja">{l.vence_90d}</Etiqueta>
                        </Link>
                      ) : (
                        0
                      )}
                    </td>
                    <td>
                      {l.proximo_vencimento ? (
                        <>
                          {fmtData(l.proximo_vencimento)} <span className="dica">({diasParaVencer(l.proximo_vencimento)} dias)</span>
                        </>
                      ) : (
                        <Etiqueta cor="cinza">sem contrato no PNCP</Etiqueta>
                      )}
                    </td>
                    <td className="num">{l.vigentes ? fmtMoeda(l.valor_vigente) : '—'}</td>
                    <td className="empresas-celula">{l.empresas.length ? l.empresas.join(', ') : '—'}</td>
                    <td className="num">
                      {abertas > 0 ? <Link to={`/gestao/ocorrencias?categoria=${l.categoria}`}>{abertas}</Link> : 0}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <p className="dica">
        Laranja: há contratos vencendo. Cinza com borda: há ocorrências abertas e nenhum contrato vigente no recorte. Pode haver contrato anterior ao
        recorte.
      </p>
    </div>
  );
}
