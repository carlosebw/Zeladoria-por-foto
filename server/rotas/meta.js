import { Router } from 'express';
import { listarPrefeituras, resumoPrefeitura, AVISO_SEM_RECORTE } from '../dados/prefeituras.js';
import { prefeituraAtiva } from '../prefeitura.js';

// Texto exato da seção 4 do ETAPAS.md.
export const LIMITACOES = [
  'Só contratos publicados no PNCP no recorte. Contratos antigos podem não estar no PNCP.',
  'A relação entre tipo de problema e contrato é feita por palavras-chave, portanto aproximada.',
  'O PNCP não informa a regional de cada contrato.',
];

export function rotasMeta() {
  const r = Router();

  // Pública: a tela do cidadão usa para a pessoa escolher a cidade.
  r.get('/prefeituras', (req, res) => res.json(listarPrefeituras().map(resumoPrefeitura)));

  r.get('/meta', prefeituraAtiva, (req, res) => {
    const p = req.prefeitura;
    const m = req.fixture?.meta;
    res.json({
      fonte: m?.fonte || 'PNCP, API de consulta de contratos',
      municipio: p.nome,
      cnpj_orgao: p.cnpj,
      janela: m ? m.janela : null,
      data_recorte: m ? m.data_recorte : null,
      baixado_em: m ? m.baixado_em : null,
      total_registros: m ? m.total_registros : null,
      limitacoes: LIMITACOES,
      ibge: p.ibge,
      uf: p.uf,
      contratos_carregados: Boolean(m),
      aviso: m ? null : AVISO_SEM_RECORTE,
    });
  });

  return r;
}
