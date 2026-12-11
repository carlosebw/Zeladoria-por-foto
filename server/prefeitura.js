// Prefeitura ativa da requisição, pelo cabeçalho X-Prefeitura (código IBGE).
import { httpErro } from './erros.js';
import { buscarPrefeitura, fixtureDe } from './dados/prefeituras.js';

export function prefeituraAtiva(req, res, next) {
  const ibge = (req.get('x-prefeitura') || '').trim();
  if (!ibge) return next(httpErro(400, 'Informe a prefeitura no cabeçalho X-Prefeitura.', 'prefeitura_invalida'));
  const p = buscarPrefeitura(ibge);
  if (!p) return next(httpErro(400, 'Prefeitura não cadastrada.', 'prefeitura_invalida'));
  req.prefeitura = p;
  req.fixture = fixtureDe(p);
  next();
}

// Depois do login: o usuário só vê as prefeituras da lista dele.
export function exigirAcesso(req, res, next) {
  if (!req.sessao?.prefeituras.includes(req.prefeitura.ibge)) {
    return next(httpErro(403, 'Seu usuário não tem acesso a esta prefeitura.', 'sem_acesso_prefeitura'));
  }
  next();
}
