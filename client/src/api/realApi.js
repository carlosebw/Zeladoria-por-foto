// Cliente do back real (design.md, seção 4). Ainda NÃO testado: o back não existe.
// Mesmas funções e formatos de retorno de mock/mockApi.js. Para usar: VITE_USE_MOCKS=false.
const AUTH_KEY = 'zel_painel_senha';

async function chamar(caminho, { metodo = 'GET', json, formData, painel = false } = {}) {
  const headers = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (painel) headers['X-Painel-Senha'] = sessionStorage.getItem(AUTH_KEY) || '';
  const resp = await fetch(`/api${caminho}`, {
    method: metodo,
    headers,
    body: formData || (json ? JSON.stringify(json) : undefined),
  });
  if (resp.status === 404) return null;
  const corpo = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(corpo.erro || 'Erro ao falar com o servidor.');
  return corpo;
}

// Esperado: { modoSimulado, fonte, dataRecorte, limitacao }
export const obterMeta = () => chamar('/painel/meta');

// Esperado: [{ ibge, nome }]
export const listarMunicipios = (uf) => chamar(`/ibge/ufs/${encodeURIComponent(uf)}/municipios`);

// Esperado: { previaId, fotoUrl, triagemPendente, triagem: { categoria, prioridade, justificativa } }
// ou { rejeitada: true, aviso }
export function criarPrevia({ foto, descricao, municipioIbge }) {
  const form = new FormData();
  form.append('foto', foto);
  form.append('descricao', descricao);
  form.append('municipioIbge', municipioIbge);
  return chamar('/ocorrencias/previa', { metodo: 'POST', formData: form });
}

// Esperado: { protocolo }
export const confirmarPrevia = (previaId) =>
  chamar(`/ocorrencias/${encodeURIComponent(previaId)}/confirmar`, { metodo: 'POST' });

// Esperado: { protocolo, status, atualizadaEm } ou null
export const consultarProtocolo = (protocolo) =>
  chamar(`/protocolos/${encodeURIComponent((protocolo || '').trim())}`);

export const estaAutenticado = () => !!sessionStorage.getItem(AUTH_KEY);
export async function entrar(senha) {
  sessionStorage.setItem(AUTH_KEY, senha);
  try {
    await chamar('/painel/meta', { painel: true });
  } catch (e) {
    sessionStorage.removeItem(AUTH_KEY);
    throw new Error('Senha incorreta.');
  }
}
export const sair = () => sessionStorage.removeItem(AUTH_KEY);

// Esperado: [{ ibge, nome }]
export const listarMunicipiosPainel = () => chamar('/painel/municipios', { painel: true });

// Esperado: [{ id, protocolo, municipioIbge, descricao, fotoUrl, status, criadaEm, categoria, prioridade, triagemPendente, revisada }]
export const listarOcorrencias = ({ municipioIbge }) =>
  chamar(`/painel/ocorrencias?municipio=${encodeURIComponent(municipioIbge)}`, { painel: true });

// Esperado: item da lista + { atualizadaEm, triagem: {...}, contratacao: { situacao, tipo, objeto, trechoCasado, link, consultadoEm, nota } }
export const obterOcorrencia = (id) => chamar(`/painel/ocorrencias/${id}`, { painel: true });

export const atualizarOcorrencia = (id, patch) =>
  chamar(`/painel/ocorrencias/${id}`, { metodo: 'PATCH', json: patch, painel: true });

// Esperado: { limite, linhas: [{ categoria, abertas, situacao, nota, lacuna }] }
export const obterResumo = ({ municipioIbge }) =>
  chamar(`/painel/resumo?municipio=${encodeURIComponent(municipioIbge)}`, { painel: true });
