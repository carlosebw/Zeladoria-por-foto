// Erro com status HTTP. O tratador de erros do app devolve { erro: mensagem }.
export function httpErro(status, mensagem) {
  const e = new Error(mensagem);
  e.status = status;
  return e;
}
