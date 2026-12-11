// Cria (ou troca a senha do) usuário "admin" da Gestão, lendo ADMIN_SENHA do server/.env.
// Uso: cd server && npm run criar-admin
// A senha nunca é impressa nem gravada: só o hash scrypt vai para data/usuarios.json.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const pasta = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(pasta, '..', '.env'), quiet: true });

const { definirSenha, arquivoUsuarios, SENHA_MINIMA } = await import('../dados/usuarios.js');

const senha = process.env.ADMIN_SENHA || '';
if (!senha) {
  console.error('ADMIN_SENHA está vazia no server/.env. Preencha e rode de novo.');
  process.exit(1);
}
if (senha.length < SENHA_MINIMA) {
  console.error(`ADMIN_SENHA precisa ter pelo menos ${SENHA_MINIMA} caracteres.`);
  process.exit(1);
}

try {
  const resultado = await definirSenha('admin', senha);
  console.log(`Usuário admin ${resultado} em ${arquivoUsuarios()}.`);
} catch (e) {
  console.error(`Não foi possível gravar o usuário: ${e.message}`);
  process.exit(1);
}
