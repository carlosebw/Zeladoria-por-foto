import { Router } from 'express';
import { CATEGORIAS } from '../dominio.js';
import { contratosDaCategoria, radar } from '../dados/contratos.js';

export function rotasContratos() {
  const r = Router();

  r.get('/contratos', (req, res) => {
    const categoria = typeof req.query.categoria === 'string' ? req.query.categoria : '';
    if (!CATEGORIAS.includes(categoria)) {
      return res.status(400).json({ erro: `Categoria inválida. Use uma destas: ${CATEGORIAS.join(', ')}.` });
    }
    res.json(contratosDaCategoria(categoria));
  });

  r.get('/radar', (req, res) => res.json(radar()));

  return r;
}
