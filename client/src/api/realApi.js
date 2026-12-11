// Cliente do back real (VITE_USE_MOCKS=false). Mesmas funções e formatos de mock/mockApi.js.
// Rotas e JSONs: ETAPAS.md, seção 4. O proxy do Vite manda /api para http://localhost:3001.

import {
  apagarSessao, avisarSessaoEncerrada, definirPrefeituraAtiva, guardarSessao, lerPrefeituraAtiva, lerSessao,
} from './sessao.js';

// `gestao: true` manda o token do login. `prefeitura: true` manda o X-Prefeitura da prefeitura
// ativa da Gestão. Um 401 "nao_autenticado" apaga a sessão e avisa a Gestão, que volta ao login.
async function chamar(caminho, { metodo = 'GET', json, form, gestao = false, prefeitura = gestao } = {}) {
  const opcoes = { method: metodo, headers: {} };
  if (json) {
    opcoes.headers['Content-Type'] = 'application/json';
    opcoes.body = JSON.stringify(json);
  }
  if (form) opcoes.body = form;
  if (gestao) {
    const sessao = lerSessao();
    if (sessao) opcoes.headers.Authorization = `Bearer ${sessao.token}`;
  }
  if (prefeitura) {
    const ativa = lerPrefeituraAtiva();
    if (ativa) opcoes.headers['X-Prefeitura'] = ativa.ibge;
  }
  let r;
  try {
    r = await fetch(`/api${caminho}`, opcoes);
  } catch {
    const e = new Error('Não foi possível falar com o servidor. Verifique a conexão.');
    e.rede = true; // sem resposta: a tela do cidadão guarda o envio na fila offline
    throw e;
  }
  if (r.status === 404) return null;
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(corpo.erro || `Erro ${r.status} no servidor.`);
    e.status = r.status;
    if (corpo.codigo) e.codigo = corpo.codigo;
    if (gestao && corpo.codigo === 'nao_autenticado') {
      apagarSessao();
      avisarSessaoEncerrada();
    }
    throw e;
  }
  return corpo;
}

// ---------------- Prefeituras ----------------

// Esperado: [{ ibge, nome, uf, contratos_carregados }]. Pública: a tela do cidadão usa para escolher a cidade.
export const listarPrefeituras = async () => (await chamar('/prefeituras')) || [];

// Prefeitura ativa da Gestão e troca (a tela recarrega os dados depois de trocar).
export const prefeituraAtiva = () => lerPrefeituraAtiva();
export const trocarPrefeitura = (ibge) => definirPrefeituraAtiva(ibge);

// ---------------- Login da Gestão ----------------

// Esperado: { token, usuario, expira_em, prefeituras }. Erros: 401 login_invalido, 429 limite_login,
// 403 sem_acesso_prefeitura.
export async function entrar({ usuario, senha }) {
  const sessao = await chamar('/login', { metodo: 'POST', json: { usuario, senha } });
  guardarSessao(sessao);
  return { usuario: sessao.usuario, expira_em: sessao.expira_em, prefeituras: sessao.prefeituras };
}

export const sair = () => apagarSessao();
export const sessaoAtual = () => lerSessao();

// Esperado: { fonte, municipio, cnpj_orgao, janela, data_recorte, baixado_em, total_registros, limitacoes,
//             ibge, uf, contratos_carregados, aviso }
export const obterMeta = () => chamar('/meta', { prefeitura: true });

// Esperado: { data_recorte, categoria, total, por_empresa: [{ cnpj, nome, contratos: [contrato] }], aviso }
// Sem categoria, devolve todas.
export const listarContratos = ({ categoria } = {}) =>
  chamar(categoria ? `/contratos?categoria=${encodeURIComponent(categoria)}` : '/contratos', { gestao: true });

// Esperado: { data_recorte, limite_dias, linhas: [{ categoria, vigentes, vence_90d, valor_vigente, proximo_vencimento, empresas }], aviso }
export const obterRadar = () => chamar('/radar', { gestao: true });

// Esperado: { ok: true, total_registros, ms } ou { ok: false, erro }
export async function consultarPncpAoVivo() {
  try {
    return (await chamar('/pncp/ao-vivo', { gestao: true })) || { ok: false, erro: 'Consulta ao PNCP indisponível no servidor.' };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// `foto` chega já preparada pela tela ({ blob, dataUrl }, reduzida e sem EXIF) ou null quando a pessoa envia sem foto.
// `municipioIbge` é a cidade escolhida pelo cidadão. `site` é a isca: campo escondido, normalmente vazio.
// Esperado: { id, protocolo, confirmacao } (confirmacao = true quando o problema já estava registrado)
// Erros: 422 foto_invalida, 429 limite_envios, 400 prefeitura_invalida (a mensagem vem do back).
export function criarOcorrencia({ foto, descricao, bairro, endereco, localizacao, consentimentoVersao, municipioIbge, site = '' }) {
  const form = new FormData();
  if (foto?.blob) form.append('foto', foto.blob, 'foto.jpg');
  form.append('descricao', descricao);
  form.append('bairro', bairro);
  form.append('endereco', endereco || '');
  form.append('consentimento_versao', consentimentoVersao);
  form.append('municipio_ibge', municipioIbge || '');
  form.append('site', site);
  if (localizacao) {
    form.append('lat', String(localizacao.lat));
    form.append('lng', String(localizacao.lng));
    form.append('precisao_m', String(localizacao.precisao_m));
  }
  return chamar('/ocorrencias', { metodo: 'POST', form });
}

// Esperado: { protocolo, status, criada_em, atualizada_em, historico, confirmacoes } ou null
export const consultarProtocolo = (protocolo) =>
  chamar(`/protocolos/${encodeURIComponent((protocolo || '').trim().toUpperCase())}`);

// Esperado: [ocorrência] da prefeitura ativa
export const listarOcorrencias = () => chamar('/ocorrencias', { gestao: true });

// Esperado: ocorrência ou null
export const obterOcorrencia = (id) => chamar(`/ocorrencias/${id}`, { gestao: true });

// patch: { tipo?, prioridade?, contrato_id?, status_contrato?, status? }. Esperado: ocorrência atualizada
export const atualizarOcorrencia = (id, patch) =>
  chamar(`/ocorrencias/${id}`, { metodo: 'PATCH', json: patch, gestao: true });

// Só existe no modo demonstração.
export const reiniciarDemo = undefined;
