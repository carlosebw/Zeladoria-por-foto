import express from 'express';
import cors from 'cors';
import { criarAuth } from './auth.js';
import { prefeituraAtiva, exigirAcesso } from './prefeitura.js';
import { rotasMeta } from './rotas/meta.js';
import { rotasContratos } from './rotas/contratos.js';
import { rotasOcorrencias } from './rotas/ocorrencias.js';

// Opções servem só para os testes (limites e validade menores). O padrão é o da seção 4.
export function criarApp({ limiteEnvios, limiteLogin, validadeToken } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // O front fala com o back pelo proxy do Vite, na mesma máquina. O IP do cidadão só é
  // lido do X-Forwarded-For quando quem conecta é o loopback, para ninguém forjar o cabeçalho de fora.
  app.set('trust proxy', 'loopback');
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  const auth = criarAuth({ validadeMs: validadeToken, limiteLogin });
  // Rotas da Gestão: login, prefeitura ativa (X-Prefeitura) e acesso do usuário a ela.
  const gestao = [auth.exigirLogin, prefeituraAtiva, exigirAcesso];

  app.get('/api/saude', (req, res) => res.json({ ok: true }));
  app.use('/api', auth.rotas);
  app.use('/api', rotasMeta());
  app.use('/api', rotasContratos({ gestao }));
  app.use('/api', rotasOcorrencias({ gestao, limiteEnvios }));

  // Rota inexistente em /api: mesmo formato de erro da seção 4.
  app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

  // Erros: { erro } com 4xx ou 5xx (e `codigo` quando houver). Detalhe interno só no log do servidor.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ erro: 'Corpo da requisição grande demais.' });
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    if (status >= 500) console.error(err);
    if (status >= 500) return res.status(status).json({ erro: 'Erro interno no servidor.' });
    res.status(status).json(err.codigo ? { erro: err.message, codigo: err.codigo } : { erro: err.message });
  });

  return app;
}
