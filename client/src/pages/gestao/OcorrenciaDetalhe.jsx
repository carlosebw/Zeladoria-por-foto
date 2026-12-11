import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/index.js';
import { CATEGORIAS, CONFIANCA_MINIMA, DIAS_RETENCAO_APOS_RESOLUCAO, PRIORIDADES, STATUS } from '../../constants.js';
import {
  Carregando,
  Erro,
  Etiqueta,
  Icone,
  PrioridadeEtiqueta,
  SituacaoEtiqueta,
  StatusEtiqueta,
  categoriaNome,
  useMeta,
} from '../../components/ui.jsx';
import AvisoRecorte from './AvisoRecorte.jsx';
import {
  categoriaEfetiva,
  copiarTexto,
  fmtCnpj,
  fmtData,
  fmtDataHora,
  fmtMoeda,
  haQuanto,
  kmForaDaCidade,
  prioridadeEfetiva,
  somarDias,
} from '../../utils.js';
import { rascunhoParaEmpresa, rascunhoSemContrato } from './notificacao.js';
import { sugerirContratos } from './dados.js';

export default function OcorrenciaDetalhe() {
  const { id } = useParams();
  const meta = useMeta();
  const [o, setO] = useState(undefined);
  const [erro, setErro] = useState('');
  const [tipo, setTipo] = useState('outros');
  const [prioridade, setPrioridade] = useState('media');
  const [contratos, setContratos] = useState({ carregando: false, dados: null, erro: '' });
  const [escolhido, setEscolhido] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState('');
  const [ampliada, setAmpliada] = useState(false);
  const [outras, setOutras] = useState([]); // demais ocorrências: contratos já usados no mesmo bairro

  useEffect(() => {
    api.listarOcorrencias().then(setOutras).catch(() => setOutras([]));
  }, []);
  useEffect(() => {
    let ativo = true;
    api
      .obterOcorrencia(id)
      .then((r) => {
        if (!ativo) return;
        setO(r);
        if (r) {
          setTipo(categoriaEfetiva(r));
          setPrioridade(prioridadeEfetiva(r));
          setEscolhido(r.contrato_id || '');
        }
      })
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [id]);

  // Contratos vigentes do tipo escolhido (muda junto com o seletor de tipo).
  const ocorrenciaId = o?.id;
  useEffect(() => {
    if (!ocorrenciaId || tipo === 'outros') {
      setContratos({ carregando: false, dados: null, erro: '' });
      return;
    }
    let ativo = true;
    setContratos({ carregando: true, dados: null, erro: '' });
    api
      .listarContratos({ categoria: tipo })
      .then((d) => ativo && setContratos({ carregando: false, dados: d, erro: '' }))
      .catch((e) => ativo && setContratos({ carregando: false, dados: null, erro: e.message }));
    return () => {
      ativo = false;
    };
  }, [ocorrenciaId, tipo]);

  async function salvar(patch, mensagem) {
    setSalvando(true);
    setMsg('');
    try {
      setO(await api.atualizarOcorrencia(o.id, patch));
      setMsg(mensagem);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setSalvando(false);
    }
  }

  if (erro) return <Erro texto={erro} />;
  if (o === undefined) return <Carregando />;
  if (o === null)
    return (
      <div className="pagina">
        <Erro texto="Ocorrência não encontrada." />
        <Link to="/gestao/ocorrencias">Voltar às ocorrências</Link>
      </div>
    );

  const grupos = contratos.dados?.por_empresa || [];
  const todos = grupos.flatMap((g) => g.contratos);
  const contrato = todos.find((c) => c.id_pncp === escolhido) || null;
  const sugeridos = o && todos.length ? sugerirContratos(todos, outras, o, tipo) : [];
  const escolhidoForaDaSugestao = Boolean(escolhido) && !sugeridos.some((s) => s.contrato.id_pncp === escolhido);  const semContratoNoPncp = tipo === 'outros' || (contratos.dados && contratos.dados.total === 0);
  const classificacaoConfirmada = Boolean(o.tipo);
  const confianca = o.ia?.confianca;

  const rascunho = contrato
    ? rascunhoParaEmpresa(o, tipo, prioridade, contrato)
    : semContratoNoPncp
      ? rascunhoSemContrato(o, tipo, prioridade, meta?.data_recorte || '')
      : '';

  return (
    <div className="pagina">
      <Link className="voltar" to="/gestao/ocorrencias">
        ← Ocorrências
      </Link>
      <div className="pagina-titulo linha">
        <div>
          <h1>
            {categoriaNome(categoriaEfetiva(o))} · {o.bairro}
          </h1>
          <p className="dica">
            <span className="mono">{o.protocolo}</span> · aberta {haQuanto(o.criada_em)} ({fmtDataHora(o.criada_em)})
          </p>
        </div>
        <div className="etiquetas">
          <PrioridadeEtiqueta valor={prioridadeEfetiva(o)} />
          <StatusEtiqueta valor={o.status} />
        </div>
      </div>

      {msg && <p className="aviso aviso-ok">{msg}</p>}

      <div className="detalhe-grade">
        {/* Coluna da esquerda: o relato */}
        <div className="detalhe-coluna">
          <section className="cartao">
            {o.foto ? (
              <>
                <button type="button" className="foto-detalhe-botao" onClick={() => setAmpliada(true)} aria-label="Ampliar a foto">
                  <img className="foto-detalhe" src={o.foto} alt="Foto da ocorrência" />
                  <span className="foto-ampliar">
                    <Icone nome="lupa" tamanho={16} /> Ampliar
                  </span>
                </button>
                {o.foto_credito && <p className="dica foto-credito">{o.foto_credito}</p>}
                {ampliada && <FotoAmpliada src={o.foto} aoFechar={() => setAmpliada(false)} />}
              </>
            ) : (
              <div className="sem-foto">
                <Icone nome="semFoto" tamanho={32} />
                <strong>{o.eliminado_em ? 'Foto eliminada pela política de retenção' : 'Enviada sem foto'}</strong>
                {!o.eliminado_em && (
                  <span className="dica">A classificação usou só o texto. Confirme o tipo e, se precisar, peça uma vistoria antes de notificar.</span>
                )}
              </div>
            )}
            <p className="relato">“{o.descricao}”</p>
            <dl className="dados">
              <dt>Bairro</dt>
              <dd>{o.bairro}</dd>
              <dt>Referência</dt>
              <dd>{o.endereco || '—'}</dd>
              <dt>Localização</dt>
              <dd>
                {o.localizacao ? (
                  <>
                    {o.localizacao.lat}, {o.localizacao.lng}{' '}
                    <span className="dica">(precisão de {o.localizacao.precisao_m} m)</span>
                    {o.localizacao.precisao_m > 100 && (
                      <Etiqueta cor="laranja" title="Precisão do GPS acima de 100 m">
                        baixa precisão
                      </Etiqueta>
                    )}
                    {kmForaDaCidade(o.municipio_ibge, o.localizacao) != null && (
                      <Etiqueta cor="vermelho" title="O ponto do GPS fica fora da área do município">
                        fora da cidade ({kmForaDaCidade(o.municipio_ibge, o.localizacao)} km)
                      </Etiqueta>
                    )}
                  </>
                ) : (
                  'não informada'
                )}
              </dd>
              <dt>Confirmações</dt>
              <dd>{o.confirmacoes === 1 ? 'outra pessoa relatou o mesmo problema' : o.confirmacoes > 1 ? `${o.confirmacoes} pessoas relataram o mesmo problema` : 'nenhuma'}</dd>
              <dt>Aviso aceito</dt>
              <dd>{o.consentimento ? `versão ${o.consentimento.versao}, ${fmtDataHora(o.consentimento.em)}` : o.exemplo ? 'registro de exemplo' : '—'}</dd>
              <dt>Dados pessoais</dt>
              <dd>
                <span className="com-icone">
                  <Icone nome="escudo" tamanho={16} /> Sem nome, CPF ou contato. Telefone, e-mail, CPF e placa são removidos do texto.
                </span>
              </dd>
              <dt>Retenção</dt>
              <dd>{textoRetencao(o)}</dd>
            </dl>
          </section>

          <section className="cartao">
            <h2>Histórico</h2>
            <ol className="historico">
              {o.historico.map((h, i) => (
                <li key={i}>
                  {h.evento ? <strong>{h.evento}</strong> : <StatusEtiqueta valor={h.status} />} <span className="dica">{fmtDataHora(h.em)}</span>
                </li>
              ))}
            </ol>
            <p className="dica">O histórico só recebe novos passos. Nenhum passo é apagado.</p>
          </section>
        </div>

        {/* Coluna da direita: a decisão do fiscal */}
        <div className="detalhe-coluna">
          <section className="cartao">
            <h2>1. Classificação</h2>
            <div className="sugestao-ia">
              <p>
                <strong>Sugestão {o.ia?.modo === 'ia' ? 'da IA' : 'automática (regra)'}:</strong> {categoriaNome(o.ia?.tipo)} · prioridade{' '}
                {PRIORIDADES[o.ia?.prioridade]?.toLowerCase()}
              </p>
              <p className="dica">{o.ia?.justificativa}</p>
              {confianca != null && (
                <div className="confianca">
                  <span>Confiança</span>
                  <div className="barra">
                    <div className={`barra-valor ${confianca < CONFIANCA_MINIMA ? 'baixa' : ''}`} style={{ width: `${Math.round(confianca * 100)}%` }} />
                  </div>
                  <span>{Math.round(confianca * 100)}%</span>
                </div>
              )}
              {confianca != null && confianca < CONFIANCA_MINIMA && !classificacaoConfirmada && (
                <p className="aviso aviso-alerta">Confiança baixa: confira o tipo antes de seguir.</p>
              )}
            </div>
            <div className="grade-form">
              <label className="campo">
                <span className="campo-rotulo">Tipo</span>
                <select value={tipo} onChange={(e) => { setTipo(e.target.value); setEscolhido(''); }}>
                  {Object.entries(CATEGORIAS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="campo">
                <span className="campo-rotulo">Prioridade</span>
                <select value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
                  {Object.entries(PRIORIDADES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              className="btn btn-primario"
              disabled={salvando}
              onClick={() =>
                salvar(
                  { tipo, prioridade, ...(o.status === 'recebida' ? { status: 'em_analise' } : {}) },
                  'Classificação confirmada pelo fiscal.',
                )
              }
            >
              {classificacaoConfirmada ? 'Atualizar classificação' : 'Confirmar classificação'}
            </button>
            {classificacaoConfirmada && <p className="dica">Decisão do fiscal registrada. A sugestão original continua guardada.</p>}
          </section>

          <section className="cartao">
            <h2>2. Contrato responsável</h2>
            {tipo === 'outros' && <p className="dica">Escolha um tipo para ver os contratos.</p>}
            {contratos.carregando && <Carregando texto="Buscando contratos vigentes…" />}
            <Erro texto={contratos.erro} />
            {contratos.dados?.aviso && <AvisoRecorte aviso={contratos.dados.aviso} />}
            {contratos.dados && !contratos.dados.aviso && contratos.dados.total === 0 && (
              <div className="aviso aviso-cinza">
                <strong>Não encontrado no PNCP.</strong> Nenhum contrato vigente de {categoriaNome(tipo).toLowerCase()} entre os publicados até{' '}
                {fmtData(contratos.dados.data_recorte)}. Pode haver contrato anterior ao recorte.
              </div>
            )}
            {grupos.length > 0 && (
              <>
                <p className="dica">
                  O PNCP não informa a regional de cada contrato. Sugestão: o contrato já usado neste bairro e, de cada empresa, o de vigência
                  mais longa. Confira se cobre o local.
                </p>
                <ul className="lista-contratos sugeridos">
                  {sugeridos.map((s) => (
                    <ItemContrato key={s.contrato.id_pncp} c={s.contrato} motivo={s.motivo} escolhido={escolhido} aoEscolher={setEscolhido} />
                  ))}
                </ul>
                <details className="todos-contratos" open={escolhidoForaDaSugestao}>
                  <summary>
                    Ver todos os {contratos.dados.total} contratos de {categoriaNome(tipo).toLowerCase()} ({grupos.length}{' '}
                    {grupos.length === 1 ? 'empresa' : 'empresas'})
                  </summary>
                  <div className="empresas">
                    {grupos.map((g) => (
                      <details key={g.cnpj} className="empresa" open={g.contratos.some((c) => c.id_pncp === escolhido)}>
                        <summary>
                          <strong>{g.nome}</strong>
                          <span className="dica">
                            CNPJ {fmtCnpj(g.cnpj)} · {g.contratos.length} contratos
                          </span>
                        </summary>
                        <ul className="lista-contratos">
                          {g.contratos.map((c) => (
                            <ItemContrato key={c.id_pncp} c={c} escolhido={escolhido} aoEscolher={setEscolhido} />
                          ))}
                        </ul>
                      </details>
                    ))}
                  </div>
                </details>
              </>
            )}
            <div className="acoes">
              {contrato && (
                <button
                  type="button"
                  className="btn btn-primario"
                  disabled={salvando || o.contrato_id === contrato.id_pncp}
                  onClick={() => salvar({ contrato_id: contrato.id_pncp, status_contrato: 'encontrado' }, 'Contrato vinculado à ocorrência.')}
                >
                  {o.contrato_id === contrato.id_pncp ? 'Contrato vinculado' : 'Vincular contrato'}
                </button>
              )}
              {semContratoNoPncp && o.status_contrato !== 'nao_encontrado_no_pncp' && (
                <button
                  type="button"
                  className="btn btn-secundario"
                  disabled={salvando}
                  onClick={() => salvar({ contrato_id: null, status_contrato: 'nao_encontrado_no_pncp' }, 'Registrado como sem contrato no PNCP.')}
                >
                  Registrar sem contrato
                </button>
              )}
            </div>
          </section>

          <section className="cartao">
            <h2>3. Notificação</h2>
            {rascunho ? (
              <Rascunho texto={rascunho} chave={`${escolhido}-${tipo}-${prioridade}`} paraEmpresa={Boolean(contrato)} />
            ) : (
              <p className="dica">Escolha o contrato para gerar o rascunho de notificação à empresa.</p>
            )}
          </section>

          <section className="cartao">
            <h2>4. Andamento</h2>
            <p className="dica">Status atual: {STATUS[o.status]}. O cidadão vê cada mudança pelo protocolo.</p>
            <div className="acoes">
              {o.status !== 'em_analise' && o.status !== 'resolvida' && o.status !== 'encaminhada' && (
                <button type="button" className="btn btn-secundario" disabled={salvando} onClick={() => salvar({ status: 'em_analise' }, 'Status: em análise.')}>
                  Em análise
                </button>
              )}
              {o.status !== 'encaminhada' && o.status !== 'resolvida' && (
                <button
                  type="button"
                  className="btn btn-primario"
                  disabled={salvando}
                  onClick={() =>
                    salvar(
                      {
                        status: 'encaminhada',
                        ...(o.tipo ? {} : { tipo, prioridade }),
                        ...(contrato && o.contrato_id !== contrato.id_pncp ? { contrato_id: contrato.id_pncp, status_contrato: 'encontrado' } : {}),
                      },
                      'Ocorrência encaminhada.',
                    )
                  }
                >
                  <Icone nome="envio" tamanho={18} /> Encaminhar
                </button>
              )}
              {o.status !== 'resolvida' && (
                <button type="button" className="btn btn-secundario" disabled={salvando} onClick={() => salvar({ status: 'resolvida' }, 'Ocorrência marcada como resolvida.')}>
                  <Icone nome="check" tamanho={18} /> Marcar como resolvida
                </button>
              )}
              {o.status === 'resolvida' && <p className="dica">Ocorrência resolvida.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// Uma linha de contrato com o botão de escolha. `motivo` aparece nas sugestões.
function ItemContrato({ c, motivo, escolhido, aoEscolher }) {
  return (
    <li className={c.id_pncp === escolhido ? 'escolhido' : ''}>
      <label>
        {/* Nome de grupo diferente por lista: o mesmo contrato aparece nas sugestões e em "Ver todos",
            e o navegador só deixa um botão marcado por grupo. */}
        <input
          type="radio"
          name={motivo ? 'contrato-sugerido' : 'contrato'}
          checked={c.id_pncp === escolhido}
          onChange={() => aoEscolher(c.id_pncp)}
        />
        <span className="contrato-linha">
          {motivo && <strong>{c.empresa.nome}</strong>}
          <span>
            nº {c.numero} · {fmtMoeda(c.valor)}
          </span>
          <span className="dica">
            vence em {fmtData(c.vigencia_fim)} ({c.dias_para_vencer} dias){motivo ? ` · ${motivo}` : ''}
          </span>
        </span>
        <SituacaoEtiqueta valor={c.situacao} />
      </label>
      <a href={c.link} target="_blank" rel="noreferrer" title="Abrir a publicação no PNCP">
        <Icone nome="externo" tamanho={16} />
      </a>
    </li>
  );
}
// Política de retenção (LGPD, art. 15 e 16): o fiscal vê quando a foto e o texto deixam de existir.
function textoRetencao(o) {
  if (o.eliminado_em) return `Foto, descrição e localização eliminadas em ${fmtDataHora(o.eliminado_em)}.`;
  const resolvida = [...o.historico].reverse().find((h) => h.status === 'resolvida');
  if (!resolvida) return `Foto, descrição e localização ficam até ${DIAS_RETENCAO_APOS_RESOLUCAO} dias depois da resolução.`;
  return `Foto, descrição e localização serão eliminadas em ${fmtData(somarDias(resolvida.em, DIAS_RETENCAO_APOS_RESOLUCAO))}.`;
}

function Rascunho({ texto, chave, paraEmpresa }) {
  const [valor, setValor] = useState(texto);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    setValor(texto);
    setCopiado(false);
    // A chave muda quando o fiscal troca contrato, tipo ou prioridade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return (
    <>
      <p className="dica">
        {paraEmpresa ? 'Rascunho de notificação à empresa.' : 'Sem contrato: rascunho de memorando interno.'} Texto do time, editável antes de copiar.
      </p>
      <textarea className="rascunho" rows={14} value={valor} onChange={(e) => setValor(e.target.value)} />
      <button type="button" className="btn btn-secundario" onClick={async () => setCopiado(await copiarTexto(valor))}>
        <Icone nome="copiar" tamanho={18} /> {copiado ? 'Copiado' : 'Copiar texto'}
      </button>
    </>
  );
}

// Foto em tela cheia. Fecha com o botão, clicando fora da foto ou com Esc.
function FotoAmpliada({ src, aoFechar }) {
  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && aoFechar();
    window.addEventListener('keydown', tecla);
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = rolagem;
    };
  }, [aoFechar]);
  return (
    <div className="foto-ampliada" role="dialog" aria-modal="true" aria-label="Foto ampliada" onClick={aoFechar}>
      <img src={src} alt="Foto da ocorrência, ampliada" onClick={(e) => e.stopPropagation()} />
      <button type="button" className="btn btn-secundario foto-fechar" onClick={aoFechar} autoFocus>
        Fechar
      </button>
    </div>
  );
}