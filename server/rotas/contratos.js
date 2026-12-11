import { Router } from 'express';
import { CATEGORIAS } from '../dominio.js';
import { contratosDaCategoria, radar } from '../dados/contratos.js';
import { consultarPncpAoVivo } from '../pncp/aoVivo.js';

// Rotas da Gestão: todas exigem login.
export function rotasContratos({ exigirLogin }) {
  const r = Router();

  r.get('/contratos', exigirLogin, (req, res) => {
    const bruto = req.query.categoria;
    // Sem categoria (ou vazia): todas, com "categoria": null.
    if (bruto === undefined || bruto === '') return res.json(contratosDaCategoria(null));
    const categoria = typeof bruto === 'string' ? bruto : '';
    if (!CATEGORIAS.includes(categoria)) {
      return res.status(400).json({ erro: `Categoria inválida. Use uma destas: ${CATEGORIAS.join(', ')}.` });
    }
    res.json(contratosDaCategoria(categoria));
  });

  r.get('/radar', exigirLogin, (req, res) => res.json(radar()));

  // Sempre 200: o resultado (ok ou falha) vai no corpo, como na seção 4.
  r.get('/pncp/ao-vivo', exigirLogin, async (req, res) => res.json(await consultarPncpAoVivo()));

  return r;
}
