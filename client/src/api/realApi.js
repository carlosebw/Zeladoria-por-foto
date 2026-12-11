// Cliente do back real (VITE_USE_MOCKS=false). Mesmas funções e formatos de mock/mockApi.js.
// Rotas e JSONs: ETAPAS.md, seção 4. O proxy do Vite manda /api para http://localhost:3001.

async function chamar(caminho, { metodo = 'GET', json, form } = {}) {
  const opcoes = { method: metodo, headers: {} };
  if (json) {
    opcoes.headers['Content-Type'] = 'application/json';
    opcoes.body = JSON.stringify(json);
  }
  if (form) opcoes.body = form;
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
    throw e;
  }
  return corpo;
}

// Esperado: { fonte, municipio, cnpj_orgao, janela, data_recorte, baixado_em, total_registros, limitacoes }
export const obterMeta = () => chamar('/meta');

// Esperado: { data_recorte, categoria, total, por_empresa: [{ cnpj, nome, contratos: [contrato] }] }
// Sem categoria, devolve todas.
export const listarContratos = ({ categoria } = {}) =>
  chamar(categoria ? `/contratos?categoria=${encodeURIComponent(categoria)}` : '/contratos');

// Esperado: { data_recorte, limite_dias, linhas: [{ categoria, vigentes, vence_90d, valor_vigente, proximo_vencimento, empresas }] }
export const obterRadar = () => chamar('/radar');

// Esperado: { ok: true, total_registros, ms } ou { ok: false, erro }
export async function consultarPncpAoVivo() {
  try {
    return await chamar('/pncp/ao-vivo');
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// `foto` chega já preparada pela tela: { blob, dataUrl }, reduzida e sem EXIF.
// Esperado: { id, protocolo, confirmacao } (confirmacao = true quando o problema já estava registrado)
export function criarOcorrencia({ foto, descricao, bairro, endereco, localizacao, consentimentoVersao }) {
  const form = new FormData();
  form.append('foto', foto.blob, 'foto.jpg');
  form.append('descricao', descricao);
  form.append('bairro', bairro);
  form.append('endereco', endereco || '');
  form.append('consentimento_versao', consentimentoVersao);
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

// Esperado: [ocorrência]
export const listarOcorrencias = () => chamar('/ocorrencias');

// Esperado: ocorrência ou null
export const obterOcorrencia = (id) => chamar(`/ocorrencias/${id}`);

// patch: { tipo?, prioridade?, contrato_id?, status_contrato?, status? }. Esperado: ocorrência atualizada
export const atualizarOcorrencia = (id, patch) => chamar(`/ocorrencias/${id}`, { metodo: 'PATCH', json: patch });

// Só existe no modo demonstração.
export const reiniciarDemo = undefined;
