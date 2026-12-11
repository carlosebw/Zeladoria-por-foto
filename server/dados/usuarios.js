// Usuários da Gestão em data/usuarios.json. A senha nunca é guardada:
// só o hash scrypt com salt aleatório e os parâmetros usados.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { gravarJsonAtomico } from './arquivo.js';
import { agoraIsoBrasilia } from './datas.js';

const scrypt = promisify(scryptCb);
const PADRAO = fileURLToPath(new URL('../../data/usuarios.json', import.meta.url));
export const arquivoUsuarios = () => process.env.USUARIOS_ARQUIVO || PADRAO;

export const SENHA_MINIMA = 8;
const PARAMS = { N: 2 ** 15, r: 8, p: 1, keylen: 64 };
const MAXMEM = 64 * 1024 * 1024;

async function derivar(senha, saltHex, { N, r, p, keylen }) {
  return scrypt(senha, Buffer.from(saltHex, 'hex'), keylen, { N, r, p, maxmem: MAXMEM });
}

function ler() {
  const arq = arquivoUsuarios();
  if (!existsSync(arq)) return { usuarios: [] };
  const j = JSON.parse(readFileSync(arq, 'utf8'));
  if (!Array.isArray(j.usuarios)) throw new Error(`${arq} em formato inesperado`);
  return j;
}

// Cria ou troca a senha do usuário. Devolve "criado" ou "atualizado".
export async function definirSenha(usuario, senha) {
  if (typeof senha !== 'string' || senha.length < SENHA_MINIMA) {
    throw new Error(`A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`);
  }
  const dados = ler();
  const salt = randomBytes(16).toString('hex');
  const hash = (await derivar(senha, salt, PARAMS)).toString('hex');
  const registro = { usuario, salt, hash, params: { ...PARAMS }, atualizado_em: agoraIsoBrasilia() };
  const i = dados.usuarios.findIndex((u) => u.usuario === usuario);
  if (i >= 0) dados.usuarios[i] = registro;
  else dados.usuarios.push(registro);
  await gravarJsonAtomico(arquivoUsuarios(), dados);
  return i >= 0 ? 'atualizado' : 'criado';
}

// Lê o arquivo a cada login, para valer a senha nova sem reiniciar o back.
// Usuário inexistente também passa pelo scrypt, para o tempo de resposta não denunciar quem existe.
const FALSO = { salt: '00'.repeat(16), params: PARAMS, hash: '00'.repeat(PARAMS.keylen) };
export async function conferirSenha(usuario, senha) {
  const u = ler().usuarios.find((x) => x.usuario === usuario);
  const alvo = u || FALSO;
  const calculado = await derivar(senha, alvo.salt, alvo.params);
  const guardado = Buffer.from(alvo.hash, 'hex');
  return Boolean(u) && guardado.length === calculado.length && timingSafeEqual(guardado, calculado);
}
