import { Router } from 'express';
import { CATEGORIAS } from '../dominio.js';
import { contratosDaCategoria, radar } from '../dados/contratos.js';
import { consultarPncpAoVivo } from '../pncp/aoVivo.js';

// Rotas da Gestão: `gestao` = login + prefeitura ativa + acesso a ela.
export function rotasContratos({ gestao }) {
  const r = Router();

  r.get('/contratos', ...gestao, (req, res) => {
    const bruto = req.query.categoria;
    // Sem categoria (ou vazia): todas, com "categoria": null.
    if (bruto === undefined || bruto === '') return res.json(contratosDaCategoria(req.fixture, null));
    const categoria = typeof bruto === 'string' ? bruto : '';
    if (!CATEGORIAS.includes(categoria)) {
      return res.status(400).json({ erro: `Categoria inválida. Use uma destas: ${CATEGORIAS.join(', ')}.` });
    }
    res.json(contratosDaCategoria(req.fixture, categoria));
  });

  r.get('/radar', ...gestao, (req, res) => res.json(radar(req.fixture)));

  // Sempre 200: o resultado (ok ou falha) vai no corpo, como na seção 4.
  r.get('/pncp/ao-vivo', ...gestao, async (req, res) =>
    res.json(await consultarPncpAoVivo({ prefeitura: req.prefeitura, fixture: req.fixture })));

  return r;
}
