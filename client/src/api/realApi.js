// Cliente do back real (VITE_USE_MOCKS=false). Mesmas funções e formatos de mock/mockApi.js.
// Rotas e JSONs: ETAPAS.md, seção 4. O proxy do Vite manda /api para http://localhost:3001.
//
// Várias cidades: o back atende Joinville (caso da demo). As outras cidades têm os contratos
// baixados do PNCP pelo próprio navegador (contratosLocais.js) e ainda não recebem ocorrências.

import { apagarSessao, avisarSessaoEncerrada, guardarSessao, lerSessao } from './sessao.js';
import { MUNICIPIO_DEMO } from '../municipios.js';
import {
  adicionarMunicipioPorCnpj as adicionarLocal,
  contratosLocais,
  importarMunicipio as importarLocal,
  listarMunicipiosLocais,
  metaLocal,
  pncpAoVivoLocal,
  radarLocal,
} from './contratosLocais.js';

const doBack = (municipio) => !municipio || municipio === MUNICIPIO_DEMO;

// `gestao: true` manda o token do login. Um 401 "nao_autenticado" apaga a sessão
// e avisa a Gestão, que volta para a tela de login.
async function chamar(caminho, { metodo = 'GET', json, form, gestao = false } = {}) {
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
  let r;
  try {
    r = await fetch(`/api${caminho}`, opcoes);
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique a conexão.');
  }
  if (r.status === 404) return null;
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(corpo.erro || `Erro ${r.status} no servidor.`);
    if (corpo.codigo) e.codigo = corpo.codigo;
    if (gestao && corpo.codigo === 'nao_autenticado') {
      apagarSessao();
      avisarSessaoEncerrada();
    }
    throw e;
  }
  return corpo;
}

// ---------------- Login da Gestão ----------------

// Esperado: { token, usuario, expira_em }. Erros: 401 login_invalido, 429 limite_login.
export async function entrar({ usuario, senha }) {
  const sessao = await chamar('/login', { metodo: 'POST', json: { usuario, senha } });
  guardarSessao(sessao);
  return { usuario: sessao.usuario, expira_em: sessao.expira_em };
}

export const sair = () => apagarSessao();
export const sessaoAtual = () => lerSessao();

// ---------------- Municípios ----------------

// Lista local (municipios.js + cidades adicionadas pelo CNPJ). Só Joinville recebe ocorrências pelo back.
export async function listarMunicipios() {
  return listarMunicipiosLocais().map((m) => ({ ...m, ocorrencias: m.ibge === MUNICIPIO_DEMO }));
}
export const importarMunicipio = (ibge, aoProgresso) => importarLocal(ibge, aoProgresso);
export const adicionarMunicipioPorCnpj = (cnpj) => adicionarLocal(cnpj);

// Esperado: { fonte, municipio, cnpj_orgao, janela, data_recorte, baixado_em, total_registros, limitacoes }
export async function obterMeta({ municipio } = {}) {
  if (!doBack(municipio)) return metaLocal(municipio);
  const m = await chamar('/meta');
  return m ? { ...m, municipio_ibge: MUNICIPIO_DEMO, carregado: true } : metaLocal(MUNICIPIO_DEMO);
}

// Esperado: { data_recorte, categoria, total, por_empresa: [{ cnpj, nome, contratos: [contrato] }] }
// Sem categoria, devolve todas.
export async function listarContratos({ categoria, municipio } = {}) {
  if (!doBack(municipio)) return contratosLocais(municipio, categoria);
  return chamar(categoria ? `/contratos?categoria=${encodeURIComponent(categoria)}` : '/contratos', { gestao: true });
}

// Esperado: { data_recorte, limite_dias, linhas: [{ categoria, vigentes, vence_90d, valor_vigente, proximo_vencimento, empresas }] }
export async function obterRadar({ municipio } = {}) {
  if (!doBack(municipio)) return radarLocal(municipio);
  return chamar('/radar', { gestao: true });
}

// Esperado: { ok: true, total_registros, ms } ou { ok: false, erro }
export async function consultarPncpAoVivo({ municipio } = {}) {
  if (!doBack(municipio)) return pncpAoVivoLocal(municipio);
  try {
    return (await chamar('/pncp/ao-vivo', { gestao: true })) || { ok: false, erro: 'Consulta ao PNCP indisponível no servidor.' };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// `foto` chega já preparada pela tela ({ blob, dataUrl }, reduzida e sem EXIF) ou null quando a pessoa envia sem foto.
// `site` é a isca: campo escondido que pessoa não preenche. Vai sempre, normalmente vazio.
// Esperado: { id, protocolo, confirmacao } (confirmacao = true quando o problema já estava registrado)
// Erros: 422 foto_invalida, 429 limite_envios (a mensagem vem do back).
export function criarOcorrencia({ foto, descricao, bairro, endereco, localizacao, consentimentoVersao, site = '' }) {
  const form = new FormData();
  if (foto?.blob) form.append('foto', foto.blob, 'foto.jpg');
  form.append('descricao', descricao);
  form.append('bairro', bairro);
  form.append('endereco', endereco || '');
  form.append('consentimento_versao', consentimentoVersao);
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

// Esperado: [ocorrência]. Outras cidades ainda não recebem ocorrências pelo back.
export async function listarOcorrencias({ municipio } = {}) {
  if (!doBack(municipio)) return [];
  return chamar('/ocorrencias', { gestao: true });
}

// Esperado: ocorrência ou null
export const obterOcorrencia = (id) => chamar(`/ocorrencias/${id}`, { gestao: true });

// patch: { tipo?, prioridade?, contrato_id?, status_contrato?, status? }. Esperado: ocorrência atualizada
export const atualizarOcorrencia = (id, patch) =>
  chamar(`/ocorrencias/${id}`, { metodo: 'PATCH', json: patch, gestao: true });

// Só existe no modo demonstração.
export const reiniciarDemo = undefined;
