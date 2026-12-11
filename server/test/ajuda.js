// Apoio dos testes: arquivos temporários (nunca o data/ de verdade), app numa porta livre e login.
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const SENHA_TESTE = 'senha-de-teste-123';

export function pastaTemporaria() {
  const pasta = mkdtempSync(path.join(tmpdir(), 'zel-test-'));
  process.env.OCORRENCIAS_ARQUIVO = path.join(pasta, 'ocorrencias.json');
  process.env.USUARIOS_ARQUIVO = path.join(pasta, 'usuarios.json');
  return { pasta, apagar: () => rmSync(pasta, { recursive: true, force: true }) };
}

export const json = (body, extra = {}) => ({
  method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(body),
});

// Sobe o app, cria o admin e já devolve um token válido.
export async function subirApp(opcoes = {}) {
  const { criarApp } = await import('../app.js');
  const { definirSenha } = await import('../dados/usuarios.js');
  await definirSenha('admin', SENHA_TESTE);
  const servidor = criarApp(opcoes).listen(0);
  await once(servidor, 'listening');
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  const r = await fetch(`${base}/login`, json({ usuario: 'admin', senha: SENHA_TESTE }));
  const { token } = await r.json();
  const comLogin = (caminho, op = {}) =>
    fetch(`${base}${caminho}`, { ...op, headers: { ...(op.headers || {}), Authorization: `Bearer ${token}` } });
  return { base, token, comLogin, fechar: () => new Promise((ok) => servidor.close(ok)) };
}
