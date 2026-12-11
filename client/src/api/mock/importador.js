// Importa contratos de um município direto do PNCP pelo navegador (o PNCP libera CORS).
// Usa as MESMAS regras de scripts/gerar-fixture-pncp.ps1. Se mudar uma, mude a outra.
// No back real esta carga é feita pelo servidor; aqui ela existe só no modo demonstração.

const BASE = 'https://pncp.gov.br/api/consulta/v1/contratos';

const RE_MATERIAL = /^\s*(Aquisi|Fornecimento|Registro de Pre)/i;
const RE_OBRA = /execu[cç][aã]o (de|da) (obra|pavimenta)|Pavimenta[cç][aã]o .* da Rua/i;
const CATEGORIAS_REGRA = [
  ['drenagem', /reparos? em redes? de drenagem|manuten[cç][aã]o (de|da|das) (rede|redes|galerias?) de drenagem|limpeza de (bocas? de lobo|galerias)/i],
  ['buraco', /manuten[cç][aã]o (do|de) cal[cç]amento|manuten[cç][aã]o corretiva em vias|tapa.?buraco|recapeamento|manuten[cç][aã]o de vias/i],
  ['sinalizacao', /placas de sinaliza[cç][aã]o|sinaliza[cç][aã]o (vi[aá]ria|indicativa|vertical|horizontal)/i],
  ['calcada', /passeios?|cal[cç]adas?|meio.?fio/i],
  ['poda', /poda|ro[cç]ada|supress[aã]o de [aá]rvores|arboriza/i],
  ['iluminacao', /ilumina[cç][aã]o p[uú]blica|luminot[eé]cnic/i],
  ['lixo', /coleta de (lixo|res[ií]duos)|limpeza urbana|varri[cç][aã]o/i],
];
const EXCLUIR = [/Secretaria de Educa/i];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

async function baixarPagina(url, aoAguardar) {
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    let r;
    try {
      r = await fetch(url);
    } catch {
      r = null;
    }
    if (r?.ok) return r.json();
    if (r && r.status !== 429 && r.status !== 504 && r.status !== 503) throw new Error(`PNCP respondeu ${r.status}.`);
    // 429 (excesso de chamadas) e 504 (timeout) são comuns: espera e tenta de novo.
    const espera = 15000 * 2 ** (tentativa - 1);
    aoAguardar?.(Math.round(espera / 1000), r?.status || 'sem resposta');
    await esperar(espera);
  }
  throw new Error('O PNCP não respondeu depois de 4 tentativas. Tente de novo em alguns minutos.');
}

export function normalizar(registros, dataRecorte) {
  const contratos = [];
  const descartados = { nao_pessoa_juridica: 0, sem_categoria: 0, material: 0, obra: 0, manual: 0, vencido: 0 };
  for (const r of registros) {
    const obj = String(r.objetoContrato || '').trim();
    if (r.tipoPessoa !== 'PJ') { descartados.nao_pessoa_juridica++; continue; }
    let categoria = null;
    let trecho = null;
    for (const [c, re] of CATEGORIAS_REGRA) {
      const m = obj.match(re);
      if (m) { categoria = c; trecho = m[0]; break; }
    }
    if (!categoria) { descartados.sem_categoria++; continue; }
    if (RE_MATERIAL.test(obj)) { descartados.material++; continue; }
    if (RE_OBRA.test(obj)) { descartados.obra++; continue; }
    if (EXCLUIR.some((re) => re.test(obj))) { descartados.manual++; continue; }
    if (!r.dataVigenciaFim || r.dataVigenciaFim < dataRecorte) { descartados.vencido++; continue; }
    const p = String(r.numeroControlePNCP).match(/^(\d{14})-\d-(\d+)\/(\d{4})$/);
    contratos.push({
      id_pncp: r.numeroControlePNCP,
      numero: r.numeroContratoEmpenho,
      objeto: obj,
      categoria,
      natureza: 'servico',
      regional: null,
      empresa: { nome: String(r.nomeRazaoSocialFornecedor || '').trim(), cnpj: r.niFornecedor },
      valor: Number(r.valorGlobal) || 0,
      vigencia_inicio: r.dataVigenciaInicio,
      vigencia_fim: r.dataVigenciaFim,
      compra_id_pncp: r.numeroControlePncpCompra,
      trecho_casado: trecho,
      link: p ? `https://pncp.gov.br/app/contratos/${p[1]}/${p[3]}/${Number(p[2])}` : null,
    });
  }
  return { contratos, descartados };
}

// aoProgresso({ pagina, totalPaginas, mensagem })
export async function importarDoPncp({ cnpj, nome, ibge, dataInicial = '20260101' }, aoProgresso) {
  const fim = hoje().replaceAll('-', '');
  const registros = [];
  let pagina = 1;
  let totalPaginas = 1;
  let totalRegistros = 0;
  while (pagina <= totalPaginas) {
    aoProgresso?.({ pagina, totalPaginas, mensagem: `Baixando página ${pagina} de ${totalPaginas}…` });
    const url = `${BASE}?dataInicial=${dataInicial}&dataFinal=${fim}&cnpjOrgao=${cnpj}&pagina=${pagina}&tamanhoPagina=500`;
    const j = await baixarPagina(url, (s, status) =>
      aoProgresso?.({ pagina, totalPaginas, mensagem: `PNCP respondeu ${status}. Nova tentativa em ${s} s…` }),
    );
    totalPaginas = j.totalPaginas || 1;
    totalRegistros = j.totalRegistros || 0;
    registros.push(...(j.data || []));
    pagina++;
    if (pagina <= totalPaginas) await esperar(4000); // pausa entre páginas para reduzir a chance de 429
  }
  const dataRecorte = hoje();
  const { contratos, descartados } = normalizar(registros, dataRecorte);
  aoProgresso?.({ pagina: totalPaginas, totalPaginas, mensagem: 'Concluído.' });
  return {
    meta: {
      fonte: 'PNCP, API de consulta de contratos',
      municipio: nome,
      municipio_ibge: ibge,
      cnpj_orgao: cnpj,
      janela: [`${dataInicial.slice(0, 4)}-${dataInicial.slice(4, 6)}-${dataInicial.slice(6)}`, dataRecorte],
      data_recorte: dataRecorte,
      baixado_em: new Date().toISOString(),
      total_registros: totalRegistros,
      total_fixture: contratos.length,
      descartados,
      carga: 'navegador',
    },
    contratos,
  };
}

// Confere um CNPJ no PNCP e descobre o nome e o código IBGE do órgão.
export async function identificarOrgao(cnpj) {
  const fim = hoje().replaceAll('-', '');
  const j = await baixarPagina(`${BASE}?dataInicial=20260101&dataFinal=${fim}&cnpjOrgao=${cnpj}&pagina=1&tamanhoPagina=10`);
  const r = j.data?.[0];
  if (!r) throw new Error('Nenhum contrato publicado no PNCP em 2026 para este CNPJ.');
  return {
    ibge: r.unidadeOrgao?.codigoIbge || `cnpj-${cnpj}`,
    nome: r.unidadeOrgao?.municipioNome || r.orgaoEntidade?.razaoSocial || cnpj,
    uf: r.unidadeOrgao?.ufSigla || '',
    cnpj,
    orgao: r.orgaoEntidade?.razaoSocial || '',
    total_registros: j.totalRegistros,
  };
}
