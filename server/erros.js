// Erro com status HTTP. O tratador de erros do app devolve { erro: mensagem }
// e, quando houver, o `codigo` (ex.: "foto_invalida").
export function httpErro(status, mensagem, codigo) {
  const e = new Error(mensagem);
  e.status = status;
  if (codigo) e.codigo = codigo;
  return e;
}
