import express from 'express';
import cors from 'cors';
import { rotasMeta } from './rotas/meta.js';
import { rotasContratos } from './rotas/contratos.js';

export function criarApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/saude', (req, res) => res.json({ ok: true }));
  app.use('/api', rotasMeta());
  app.use('/api', rotasContratos());

  // Rota inexistente em /api: mesmo formato de erro da seção 4.
  app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

  // Erros: { erro } com 4xx ou 5xx. Detalhe interno só no log do servidor.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ erro: status >= 500 ? 'Erro interno no servidor.' : err.message });
  });

  return app;
}
