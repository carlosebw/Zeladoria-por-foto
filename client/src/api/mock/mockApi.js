// API do modo demonstração. Mesmas funções e formatos de realApi.js (ETAPAS.md, seção 4).
// Contratos: reais (fixture do PNCP). Ocorrências: localStorage, relido a cada operação,
// para as telas do cidadão e da gestão verem os mesmos dados em abas do mesmo navegador.
import {
  FIXTURE_CONTRATOS,
  REGRAS_TRIAGEM,
  PALAVRAS_RISCO,
  PALAVRAS_FOTO_INVALIDA,
  OCORRENCIAS_SEED,
  fotoExemplo,
  fotoDemo,
} from './mockData.js';
import {
  CATEGORIAS,
  LIMITACOES_PADRAO,
  STATUS,
  PRIORIDADES,
  DIAS_RETENCAO_APOS_RESOLUCAO,
  FATOR_CONFIANCA_SEM_FOTO,
} from '../../constants.js';
import { apagarSessao, definirPrefeituraAtiva, guardarSessao, IBGE_PADRAO, lerPrefeituraAtiva, lerSessao } from '../sessao.js';
import { AVISO_SEM_RECORTE, PREFEITURAS, buscar as buscarPrefeitura, resumo as resumoPrefeitura } from './prefeituras.js';

// Prefeitura ativa da Gestão. Sem login (ex.: teste automático), vale Joinville.
const ativa = () => buscarPrefeitura(lerPrefeituraAtiva()?.ibge || IBGE_PADRAO);
const municipioDe = (o) => o.municipio_ibge || IBGE_PADRAO; // ocorrências antigas do localStorage eram de Joinville
import {
  agoraISO,
  diasParaVencer,
  situacaoContrato,
  semAcento,
  distanciaMetros,
  diasEntre,
  hojeISO,
  categoriaEfetiva,
  mascararDadosPessoais,
  arredondarCoordenada,
  kmForaDaCidade,
} from '../../utils.js';

const KEY = 'olhovivo_mock_v3'; // v3: exemplos com fotos reais (a chave nova recria a demo no navegador)
const esperar = (ms = 200) => new Promise((r) => setTimeout(r, ms));

// ---------------- Estado das ocorrências ----------------

function isoDiasAtras(dias, hora = '09:00:00') {
  const d = new Date(Date.now() - dias * 86400000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  return `${d}T${hora}-03:00`;
}

function estadoInicial() {
  const ocorrencias = OCORRENCIAS_SEED.map((s) => {
    const historico = s.passos.map(([status, dias], i) => ({ status, em: isoDiasAtras(dias, `${String(9 + i).padStart(2, '0')}:15:00`) }));
    return {
      id: s.id,
      protocolo: s.protocolo,
      criada_em: historico[0].em,
      atualizada_em: historico[historico.length - 1].em,
      foto: s.semFoto ? null : s.fotoArquivo ? fotoDemo(s.fotoArquivo) : fotoExemplo(s.ia.tipo, CATEGORIAS[s.ia.tipo]),
      foto_credito: s.fotoCredito ? `Foto: ${s.fotoCredito}, Wikimedia Commons` : null,
      descricao: s.descricao,
      bairro: s.bairro,
      endereco: s.endereco,
      localizacao: null,
      status: s.status,
      ia: s.ia,
      tipo: s.tipo || null,
      prioridade: s.prioridade || null,
      contrato_id: s.contrato_id || null,
      status_contrato: s.status_contrato || null,
      confirmacoes: s.confirmacoes,
      historico,
      consentimento: null,
      municipio_ibge: IBGE_PADRAO,
      exemplo: true,
    };
  });
  return { ocorrencias, proximoId: 100 };
}

export const TEXTO_ELIMINADO = '[eliminado pela política de retenção]';

// Retenção (LGPD, art. 15 e 16): X dias depois da resolução, apaga foto, descrição, referência e localização.
// Ficam protocolo, tipo, bairro e datas, sem dado pessoal, para estatística e prestação de contas.
function aplicarRetencao(estado) {
  let mudou = false;
  const hoje = hojeISO();
  for (const o of estado.ocorrencias) {
    if (o.status !== 'resolvida' || o.eliminado_em) continue;
    const resolvida = [...o.historico].reverse().find((h) => h.status === 'resolvida');
    if (!resolvida || diasEntre(resolvida.em.slice(0, 10), hoje) < DIAS_RETENCAO_APOS_RESOLUCAO) continue;
    Object.assign(o, { foto: null, descricao: TEXTO_ELIMINADO, endereco: '', localizacao: null, eliminado_em: agoraISO() });
    mudou = true;
  }
  return mudou;
}

function ler() {
  let estado = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) estado = JSON.parse(raw);
  } catch {
    /* estado corrompido: recria abaixo */
  }
  if (!estado) {
    estado = estadoInicial();
    gravar(estado);
  }
  if (aplicarRetencao(estado)) gravar(estado);
  return estado;
}

function gravar(estado) {
  try {
    localStorage.setItem(KEY, JSON.stringify(estado));
  } catch (e) {
    throw new Error('O navegador não tem espaço para guardar a foto. Use "Reiniciar demonstração" no painel.', { cause: e });
  }
}

export function reiniciarDemo() {
  localStorage.removeItem(KEY);
  ler();
}

// ---------------- Classificação (simula a IA) ----------------

// Como no back em modo regra: os primeiros 80 caracteres da descrição.
const resumoDe = (d) => (d || '').replace(/\s+/g, ' ').trim().slice(0, 80);

function classificar(descricao, temFoto = true) {
  const texto = semAcento(descricao);
  if (temFoto && PALAVRAS_FOTO_INVALIDA.test(texto)) return { valida: false };
  const regra = REGRAS_TRIAGEM.find((r) => r.re.test(texto));
  const risco = PALAVRAS_RISCO.test(texto);
  const ia = regra
    ? {
        tipo: regra.categoria,
        prioridade: risco ? 'alta' : regra.prioridade,
        justificativa: risco ? `${regra.justificativa} Há sinal de risco na descrição.` : regra.justificativa,
        modo: 'regra',
        confianca: risco ? 0.86 : 0.74,
        resumo: resumoDe(descricao),
      }
    : {
        tipo: 'outros',
        prioridade: risco ? 'alta' : 'media',
        justificativa: 'A descrição não permite identificar o tipo de problema com segurança.',
        modo: 'regra',
        confianca: 0.3,
        resumo: resumoDe(descricao),
      };
  if (!temFoto) {
    // Sem foto a classificação depende só do texto: confiança menor e revisão do fiscal.
    ia.confianca = Math.round(ia.confianca * FATOR_CONFIANCA_SEM_FOTO * 100) / 100;
    ia.justificativa = `${ia.justificativa} Registro sem foto: classificado só pelo texto.`;
  }
  return { valida: true, ia };
}

// Mesmo problema já registrado? (governança: unicidade)
// Critério: mesmo tipo, ainda aberta, nos últimos 7 dias, e mesmo bairro ou a até 150 m.
function acharDuplicada(ocorrencias, nova) {
  return ocorrencias.find((o) => {
    if (municipioDe(o) !== nova.municipio_ibge) return false; // só no mesmo município
    if (o.status === 'resolvida') return false;
    if (categoriaEfetiva(o) !== nova.ia.tipo || nova.ia.tipo === 'outros') return false;
    if (diasEntre(o.criada_em.slice(0, 10), hojeISO()) > 7) return false;
    if (o.localizacao && nova.localizacao) return distanciaMetros(o.localizacao, nova.localizacao) <= 150;
    return semAcento(o.bairro) === semAcento(nova.bairro);
  });
}

function protocoloNovo() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let cod = '';
  for (let i = 0; i < 8; i++) cod += letras[Math.floor(Math.random() * letras.length)];
  return `ZEL-${cod}`;
}

// ---------------- Contratos ----------------

function contratosVigentes() {
  const hoje = hojeISO();
  return FIXTURE_CONTRATOS.contratos
    .map((c) => {
      const dias = diasParaVencer(c.vigencia_fim, hoje);
      return { ...c, dias_para_vencer: dias, situacao: situacaoContrato(dias) };
    })
    .filter((c) => c.dias_para_vencer >= 0)
    .sort((a, b) => a.vigencia_fim.localeCompare(b.vigencia_fim) || a.id_pncp.localeCompare(b.id_pncp));
}

// O mesmo CNPJ aparece com grafias diferentes no PNCP: usa a mais frequente.
function nomePorCnpj(contratos) {
  const contagem = {};
  for (const c of contratos) {
    const k = c.empresa.cnpj;
    contagem[k] = contagem[k] || {};
    contagem[k][c.empresa.nome] = (contagem[k][c.empresa.nome] || 0) + 1;
  }
  const nomes = {};
  for (const [cnpj, porNome] of Object.entries(contagem)) {
    nomes[cnpj] = Object.entries(porNome).sort((a, b) => b[1] - a[1])[0][0];
  }
  return nomes;
}

function agruparPorEmpresa(contratos) {
  const nomes = nomePorCnpj(contratos);
  const grupos = new Map();
  for (const c of contratos) {
    const cnpj = c.empresa.cnpj;
    if (!grupos.has(cnpj)) grupos.set(cnpj, { cnpj, nome: nomes[cnpj], contratos: [] });
    grupos.get(cnpj).contratos.push({ ...c, empresa: { nome: nomes[cnpj], cnpj } });
  }
  return [...grupos.values()];
}

// ---------------- Público (metadados e contratos) ----------------

export async function listarPrefeituras() {
  await esperar(80);
  return PREFEITURAS.map(resumoPrefeitura);
}
export const prefeituraAtiva = () => lerPrefeituraAtiva();
export const trocarPrefeitura = (ibge) => definirPrefeituraAtiva(ibge);

export async function obterMeta() {
  await esperar(80);
  const p = ativa();
  const m = p.contratos_carregados ? FIXTURE_CONTRATOS.meta : null;
  return {
    fonte: m?.fonte || 'PNCP, API de consulta de contratos',
    municipio: p.nome,
    cnpj_orgao: p.cnpj,
    janela: m ? m.janela : null,
    data_recorte: m ? m.data_recorte : null,
    baixado_em: m ? m.baixado_em : null,
    total_registros: m ? m.total_registros : null,
    limitacoes: LIMITACOES_PADRAO,
    ibge: p.ibge,
    uf: p.uf,
    contratos_carregados: Boolean(m),
    aviso: m ? null : AVISO_SEM_RECORTE,
    modo_demo: true,
  };
}

export async function listarContratos({ categoria } = {}) {
  await esperar(150);
  if (categoria && !CATEGORIAS[categoria]) throw new Error('Categoria inválida.');
  if (!ativa().contratos_carregados) {
    return { data_recorte: null, categoria: categoria || null, total: 0, por_empresa: [], aviso: AVISO_SEM_RECORTE };
  }
  const lista = contratosVigentes().filter((c) => !categoria || c.categoria === categoria);
  return {
    data_recorte: FIXTURE_CONTRATOS.meta.data_recorte,
    categoria: categoria || null,
    total: lista.length,
    por_empresa: agruparPorEmpresa(lista),
    aviso: null,
  };
}

export async function obterRadar() {
  await esperar(150);
  if (!ativa().contratos_carregados) return { data_recorte: null, limite_dias: 90, linhas: [], aviso: AVISO_SEM_RECORTE };
  const vigentes = contratosVigentes();
  const nomes = nomePorCnpj(vigentes);
  const linhas = Object.keys(CATEGORIAS)
    .filter((c) => c !== 'outros')
    .map((categoria) => {
      const lista = vigentes.filter((c) => c.categoria === categoria);
      return {
        categoria,
        vigentes: lista.length,
        vence_90d: lista.filter((c) => c.situacao === 'vence_90d').length,
        valor_vigente: Math.round(lista.reduce((s, c) => s + c.valor, 0) * 100) / 100,
        proximo_vencimento: lista[0]?.vigencia_fim || null,
        empresas: [...new Set(lista.map((c) => nomes[c.empresa.cnpj]))],
      };
    });
  return { data_recorte: FIXTURE_CONTRATOS.meta.data_recorte, limite_dias: 90, linhas, aviso: null };
}

// O PNCP aceita chamadas do navegador (CORS liberado), então esta chamada é real mesmo no modo demonstração.
// Usa o CNPJ da prefeitura ativa; sem recorte, a janela vai de 1º de janeiro até hoje.
export async function consultarPncpAoVivo() {
  const p = ativa();
  const m = p.contratos_carregados ? FIXTURE_CONTRATOS.meta : null;
  const janela = m ? m.janela : [`${hojeISO().slice(0, 4)}-01-01`, hojeISO()];
  const [ini, fim] = janela.map((d) => d.replaceAll('-', ''));
  const url = `https://pncp.gov.br/api/consulta/v1/contratos?dataInicial=${ini}&dataFinal=${fim}&cnpjOrgao=${p.cnpj}&pagina=1&tamanhoPagina=10`;
  const sufixo = m ? `Usando o cache de ${m.data_recorte.split('-').reverse().join('/')}.` : AVISO_SEM_RECORTE;
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), 15000);
  const inicio = performance.now();
  try {
    const r = await fetch(url, { signal: controle.signal });
    if (!r.ok) throw new Error(`PNCP respondeu ${r.status}`);
    const j = await r.json();
    return { ok: true, total_registros: j.totalRegistros, ms: Math.round(performance.now() - inicio) };
  } catch (e) {
    const motivo = e.name === 'AbortError' ? 'PNCP não respondeu em 15 s' : e.message;
    return { ok: false, erro: `${motivo}. ${sufixo}` };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------- Cidadão ----------------

// `foto` chega já preparada pela tela: { blob, dataUrl }, reduzida e sem EXIF.
export async function criarOcorrencia({ foto, descricao, bairro, endereco, localizacao, consentimentoVersao, municipioIbge, site = '' }) {
  await esperar(500);
  // Isca preenchida (robô): finge que deu certo e não grava nada, como o back.
  if (site.trim()) return { id: 0, protocolo: protocoloNovo(), confirmacao: false };
  if (!descricao?.trim()) throw new Error('Descreva o problema em poucas palavras.');
  if (!bairro?.trim()) throw new Error('Informe o bairro.');
  if (!Number.isFinite(localizacao?.lat) || !Number.isFinite(localizacao?.lng)) {
    const e = new Error('Informe a localização do problema.');
    e.codigo = 'localizacao_obrigatoria';
    throw e;
  }
  if (!consentimentoVersao) throw new Error('Confirme o aviso de privacidade.');
  if (!buscarPrefeitura(municipioIbge)) {
    const e = new Error('Cidade não atendida. Escolha uma cidade da lista.');
    e.codigo = 'prefeitura_invalida';
    throw e;
  }
  const km = kmForaDaCidade(municipioIbge, localizacao);
  if (km != null) {
    const e = new Error(`A localização está a cerca de ${km} km de ${buscarPrefeitura(municipioIbge).nome}, fora da cidade.`);
    e.codigo = 'fora_da_cidade';
    throw e;
  }
  const temFoto = Boolean(foto?.dataUrl);
  // Defesa em profundidade: a tela já mascara, o mock mascara de novo (como o back deve fazer).
  const desc = mascararDadosPessoais(descricao.trim()).texto.slice(0, 280);
  const ref = mascararDadosPessoais((endereco || '').trim()).texto;

  const triagem = classificar(desc, temFoto);
  if (!triagem.valida) {
    const e = new Error('Esta foto não parece mostrar um problema na rua. Tire outra foto do local ou envie sem foto.');
    e.codigo = 'foto_invalida';
    throw e;
  }

  const estado = ler();
  const agora = agoraISO();
  const local = localizacao
    ? { lat: arredondarCoordenada(localizacao.lat), lng: arredondarCoordenada(localizacao.lng), precisao_m: localizacao.precisao_m }
    : null;
  const nova = { municipio_ibge: municipioIbge, ia: triagem.ia, bairro: bairro.trim(), localizacao: local };

  const mae = acharDuplicada(estado.ocorrencias, nova);
  if (mae) {
    mae.confirmacoes = (mae.confirmacoes || 0) + 1;
    mae.atualizada_em = agora;
    // Uma confirmação com foto completa um registro que chegou sem foto.
    if (!mae.foto && temFoto) mae.foto = foto.dataUrl;
    gravar(estado);
    return { id: mae.id, protocolo: mae.protocolo, confirmacao: true };
  }

  const id = estado.proximoId++;
  const protocolo = protocoloNovo();
  estado.ocorrencias.unshift({
    id,
    protocolo,
    municipio_ibge: municipioIbge,
    criada_em: agora,
    atualizada_em: agora,
    foto: temFoto ? foto.dataUrl : null,
    descricao: desc,
    bairro: bairro.trim(),
    endereco: ref,
    localizacao: local,
    status: 'recebida',
    ia: triagem.ia,
    tipo: null,
    prioridade: null,
    contrato_id: null,
    status_contrato: null,
    confirmacoes: 0,
    historico: [{ status: 'recebida', em: agora }],
    consentimento: { versao: consentimentoVersao, em: agora },
    exemplo: false,
  });
  gravar(estado);
  return { id, protocolo, confirmacao: false };
}

export async function consultarProtocolo(protocolo) {
  await esperar(250);
  const alvo = (protocolo || '').trim().toUpperCase();
  const o = ler().ocorrencias.find((x) => x.protocolo === alvo);
  if (!o) return null;
  // Só o que o cidadão precisa ver: nada de triagem interna nem de contrato.
  return {
    protocolo: o.protocolo,
    status: o.status,
    criada_em: o.criada_em,
    atualizada_em: o.atualizada_em,
    historico: o.historico,
    confirmacoes: o.confirmacoes,
  };
}

// ---------------- Login da Gestão ----------------

// Modo demonstração: aceita o usuário admin com qualquer senha.
export async function entrar({ usuario, senha }) {
  await esperar(250);
  if ((usuario || '').trim() !== 'admin' || !senha) {
    const e = new Error('Usuário ou senha inválidos.');
    e.codigo = 'login_invalido';
    throw e;
  }
  const expira_em = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
  const prefeituras = PREFEITURAS.map(resumoPrefeitura);
  guardarSessao({ token: 'token-do-modo-demonstracao', usuario: 'admin', expira_em, prefeituras });
  return { usuario: 'admin', expira_em, prefeituras };
}

export const sair = () => apagarSessao();
export const sessaoAtual = () => lerSessao();

// ---------------- Gestão ----------------

export async function listarOcorrencias() {
  await esperar(150);
  return ler().ocorrencias.filter((o) => municipioDe(o) === ativa().ibge);
}

export async function obterOcorrencia(id) {
  await esperar(100);
  return ler().ocorrencias.find((x) => x.id === Number(id) && municipioDe(x) === ativa().ibge) || null;
}

export async function atualizarOcorrencia(id, patch) {
  await esperar(200);
  const estado = ler();
  const o = estado.ocorrencias.find((x) => x.id === Number(id) && municipioDe(x) === ativa().ibge);
  if (!o) throw new Error('Ocorrência não encontrada.');
  if (patch.tipo && !CATEGORIAS[patch.tipo]) throw new Error('Tipo inválido.');
  if (patch.prioridade && !PRIORIDADES[patch.prioridade]) throw new Error('Prioridade inválida.');
  if (patch.status && !STATUS[patch.status]) throw new Error('Status inválido.');
  const agora = agoraISO();
  for (const campo of ['tipo', 'prioridade', 'contrato_id', 'status_contrato']) {
    if (campo in patch) o[campo] = patch[campo];
  }
  if (patch.status && patch.status !== o.status) {
    o.status = patch.status;
    o.historico.push({ status: patch.status, em: agora });
  }
  o.atualizada_em = agora;
  gravar(estado);
  return o;
}

