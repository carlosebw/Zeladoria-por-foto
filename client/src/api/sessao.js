// Estado guardado no navegador. Usado pelo realApi.js e pelo mockApi.js.
// - Sessão da Gestão (sessionStorage): some ao fechar a aba. { token, usuario, expira_em, prefeituras }.
// - Prefeitura ativa da Gestão (sessionStorage): código IBGE mandado no cabeçalho X-Prefeitura.
// - Cidade do cidadão (localStorage): fica guardada para a próxima visita.
const CHAVE = 'olhovivo_sessao';
const CHAVE_ATIVA = 'olhovivo_prefeitura';
const CHAVE_CIDADE = 'olhovivo_cidade';
export const EVENTO_SESSAO_ENCERRADA = 'olhovivo:sessao-encerrada';
export const IBGE_PADRAO = '4209102'; // Joinville: primeira prefeitura da demo

const sessaoArm = () => (typeof sessionStorage === 'undefined' ? null : sessionStorage);
const localArm = () => (typeof localStorage === 'undefined' ? null : localStorage);

function lerJson(arm, chave) {
  try {
    return JSON.parse(arm?.getItem(chave) || 'null');
  } catch {
    arm?.removeItem(chave);
    return null;
  }
}

export function lerSessao() {
  const s = lerJson(sessaoArm(), CHAVE);
  if (!s?.token) return null;
  if (s.expira_em && Date.parse(s.expira_em) <= Date.now()) {
    apagarSessao();
    return null;
  }
  return { ...s, prefeituras: Array.isArray(s.prefeituras) ? s.prefeituras : [] };
}

// Guarda a sessão e escolhe a prefeitura ativa: Joinville se o usuário tiver, senão a primeira.
export function guardarSessao({ token, usuario, expira_em, prefeituras = [] }) {
  sessaoArm()?.setItem(CHAVE, JSON.stringify({ token, usuario, expira_em, prefeituras }));
  const atual = sessaoArm()?.getItem(CHAVE_ATIVA);
  if (!prefeituras.some((p) => p.ibge === atual)) {
    const padrao = prefeituras.find((p) => p.ibge === IBGE_PADRAO) || prefeituras[0];
    if (padrao) sessaoArm()?.setItem(CHAVE_ATIVA, padrao.ibge);
  }
}

export function apagarSessao() {
  sessaoArm()?.removeItem(CHAVE);
  sessaoArm()?.removeItem(CHAVE_ATIVA);
}

// Prefeitura ativa da Gestão: { ibge, nome, uf, contratos_carregados } ou null.
export function lerPrefeituraAtiva() {
  const s = lerSessao();
  if (!s) return null;
  const ibge = sessaoArm()?.getItem(CHAVE_ATIVA);
  return s.prefeituras.find((p) => p.ibge === ibge) || s.prefeituras[0] || null;
}

export function definirPrefeituraAtiva(ibge) {
  if (lerSessao()?.prefeituras.some((p) => p.ibge === ibge)) sessaoArm()?.setItem(CHAVE_ATIVA, ibge);
}

// Login por prefeitura: a pessoa escolhe a prefeitura antes de entrar e a sessão fica presa a ela.
// Devolve false (e apaga a sessão) quando o usuário não tem acesso a essa prefeitura.
export function fixarPrefeitura(ibge) {
  const s = lerSessao();
  const p = s?.prefeituras.find((x) => x.ibge === ibge);
  if (!p) {
    apagarSessao();
    return false;
  }
  sessaoArm()?.setItem(CHAVE, JSON.stringify({ ...s, prefeituras: [p] }));
  sessaoArm()?.setItem(CHAVE_ATIVA, ibge);
  return true;
}

// Cidade escolhida pelo cidadão: { ibge, nome, uf } ou null.
export const lerCidade = () => lerJson(localArm(), CHAVE_CIDADE);
export function guardarCidade(c) {
  if (c) localArm()?.setItem(CHAVE_CIDADE, JSON.stringify({ ibge: c.ibge, nome: c.nome, uf: c.uf }));
  else localArm()?.removeItem(CHAVE_CIDADE);
}

// O back recusou o token (vencido ou o back reiniciou): a Gestão escuta e volta ao login.
export function avisarSessaoEncerrada() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_SESSAO_ENCERRADA));
}
