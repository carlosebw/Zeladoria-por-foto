// Sessão da Gestão no sessionStorage: some ao fechar a aba e não passa para outras abas.
// Guarda { token, usuario, expira_em }. Usada pelo realApi.js e pelo mockApi.js.
const CHAVE = 'olhovivo_sessao';
export const EVENTO_SESSAO_ENCERRADA = 'olhovivo:sessao-encerrada';

const armazenamento = () => (typeof sessionStorage === 'undefined' ? null : sessionStorage);

export function lerSessao() {
  try {
    const s = JSON.parse(armazenamento()?.getItem(CHAVE) || 'null');
    if (!s?.token) return null;
    if (s.expira_em && Date.parse(s.expira_em) <= Date.now()) {
      apagarSessao();
      return null;
    }
    return s;
  } catch {
    apagarSessao();
    return null;
  }
}

export function guardarSessao({ token, usuario, expira_em }) {
  armazenamento()?.setItem(CHAVE, JSON.stringify({ token, usuario, expira_em }));
}

export function apagarSessao() {
  armazenamento()?.removeItem(CHAVE);
}

// O back recusou o token (vencido ou o back reiniciou): a Gestão escuta e volta ao login.
export function avisarSessaoEncerrada() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_SESSAO_ENCERRADA));
}
