import { Router } from 'express';
import { lerFixture } from '../dados/fixture.js';

// Texto exato da seção 4 do ETAPAS.md.
export const LIMITACOES = [
  'Só contratos publicados no PNCP no recorte. Contratos antigos podem não estar no PNCP.',
  'A relação entre tipo de problema e contrato é feita por palavras-chave, portanto aproximada.',
  'O PNCP não informa a regional de cada contrato.',
];

export function rotasMeta() {
  const r = Router();

  r.get('/meta', (req, res) => {
    const m = lerFixture().meta;
    res.json({
      fonte: m.fonte,
      municipio: m.municipio,
      cnpj_orgao: m.cnpj_orgao,
      janela: m.janela,
      data_recorte: m.data_recorte,
      baixado_em: m.baixado_em,
      total_registros: m.total_registros,
      limitacoes: LIMITACOES,
    });
  });

  return r;
}
