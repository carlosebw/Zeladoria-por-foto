// Login da Gestão: POST /api/login devolve um token aleatório, guardado só em memória.
// As rotas da Gestão exigem "Authorization: Bearer <token>".
import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { httpErro } from './erros.js';
import { conferirSenha } from './dados/usuarios.js';
import { criarLimitador } from './limite.js';
import { agoraIsoBrasilia } from './dados/datas.js';

export const VALIDADE_TOKEN_MS = 8 * 60 * 60 * 1000;
export const LIMITE_LOGIN = { max: 5, janelaMs: 15 * 60 * 1000 };

export function criarAuth({ validadeMs = VALIDADE_TOKEN_MS, limiteLogin = LIMITE_LOGIN } = {}) {
  const sessoes = new Map(); // token -> { usuario, expira }
  const falhas = criarLimitador(limiteLogin);

  const faxina = setInterval(() => {
    const agora = Date.now();
    for (const [t, s] of sessoes) if (s.expira <= agora) sessoes.delete(t);
  }, 10 * 60 * 1000);
  faxina.unref();

  function criarToken(usuario, validade = validadeMs) {
    const token = randomBytes(32).toString('base64url');
    const expira = Date.now() + validade;
    sessoes.set(token, { usuario, expira });
    return { token, expira };
  }

  const rotas = Router();
  rotas.post('/login', async (req, res) => {
    const ip = req.ip || 'desconhecido';
    const espera = falhas.espera(ip);
    if (espera) {
      res.set('Retry-After', String(espera));
      throw httpErro(429, 'Muitas tentativas de login. Tente de novo em alguns minutos.', 'limite_login');
    }
    const { usuario, senha } = req.body || {};
    if (typeof usuario !== 'string' || !usuario.trim() || typeof senha !== 'string' || !senha) {
      throw httpErro(400, 'Informe usuário e senha.');
    }
    if (usuario.length > 64 || senha.length > 256) throw httpErro(400, 'Usuário ou senha longos demais.');

    if (!(await conferirSenha(usuario.trim(), senha))) {
      falhas.registrar(ip);
      throw httpErro(401, 'Usuário ou senha inválidos.', 'login_invalido');
    }
    falhas.zerar(ip);
    const { token, expira } = criarToken(usuario.trim());
    res.json({ token, usuario: usuario.trim(), expira_em: agoraIsoBrasilia(new Date(expira)) });
  });

  function exigirLogin(req, res, next) {
    const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
    const sessao = m ? sessoes.get(m[1]) : null;
    if (!sessao || sessao.expira <= Date.now()) {
      if (sessao) sessoes.delete(m[1]);
      res.set('WWW-Authenticate', 'Bearer');
      return next(httpErro(401, 'Faça login para acessar a Gestão.', 'nao_autenticado'));
    }
    req.usuario = sessao.usuario;
    next();
  }

  return { rotas, exigirLogin, criarToken };
}
