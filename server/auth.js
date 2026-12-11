// Login da Gestão: POST /api/login devolve um token aleatório, guardado só em memória.
// As rotas da Gestão exigem "Authorization: Bearer <token>".
import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { httpErro } from './erros.js';
import { conferirSenha } from './dados/usuarios.js';
import { buscarPrefeitura, resumoPrefeitura } from './dados/prefeituras.js';
import { criarLimitador } from './limite.js';
import { agoraIsoBrasilia } from './dados/datas.js';

export const VALIDADE_TOKEN_MS = 8 * 60 * 60 * 1000;
export const LIMITE_LOGIN = { max: 5, janelaMs: 15 * 60 * 1000 };

export function criarAuth({ validadeMs = VALIDADE_TOKEN_MS, limiteLogin = LIMITE_LOGIN } = {}) {
  const sessoes = new Map(); // token -> { usuario, prefeituras: [ibge], expira }
  const falhas = criarLimitador(limiteLogin);

  const faxina = setInterval(() => {
    const agora = Date.now();
    for (const [t, s] of sessoes) if (s.expira <= agora) sessoes.delete(t);
  }, 10 * 60 * 1000);
  faxina.unref();

  function criarToken(usuario, prefeituras, validade = validadeMs) {
    const token = randomBytes(32).toString('base64url');
    const expira = Date.now() + validade;
    sessoes.set(token, { usuario, prefeituras, expira });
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

    const conta = await conferirSenha(usuario.trim(), senha);
    if (!conta) {
      falhas.registrar(ip);
      throw httpErro(401, 'Usuário ou senha inválidos.', 'login_invalido');
    }
    falhas.zerar(ip);
    // Só as prefeituras que ainda estão cadastradas, na ordem do cadastro do usuário.
    const prefeituras = conta.prefeituras.map(buscarPrefeitura).filter(Boolean);
    if (!prefeituras.length) {
      throw httpErro(403, 'Seu usuário não tem acesso a nenhuma prefeitura.', 'sem_acesso_prefeitura');
    }
    const { token, expira } = criarToken(conta.usuario, prefeituras.map((p) => p.ibge));
    res.json({
      token,
      usuario: conta.usuario,
      expira_em: agoraIsoBrasilia(new Date(expira)),
      prefeituras: prefeituras.map(resumoPrefeitura),
    });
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
    req.sessao = sessao;
    next();
  }

  return { rotas, exigirLogin, criarToken };
}
