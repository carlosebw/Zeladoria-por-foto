// Municípios configurados. O produto é genérico: cada prefeitura entra pelo CNPJ do órgão no PNCP.
// CNPJ e código IBGE conferidos na API do PNCP (orgaoEntidade e unidadeOrgao) em 11/12/2026.
// `carga: 'fixture'` = contratos já baixados e versionados no repositório (caso da demo).
// `carga: 'navegador'` = contratos baixados do PNCP pelo próprio navegador, sob demanda (modo demonstração).
export const MUNICIPIOS_PADRAO = [
  { ibge: '4209102', nome: 'Joinville', uf: 'SC', cnpj: '83169623000110', carga: 'fixture' },
  { ibge: '4202404', nome: 'Blumenau', uf: 'SC', cnpj: '83108357000115', carga: 'navegador' },
  { ibge: '4205407', nome: 'Florianópolis', uf: 'SC', cnpj: '82892282000143', carga: 'navegador' },
  { ibge: '4208203', nome: 'Itajaí', uf: 'SC', cnpj: '83102277000152', carga: 'navegador' },
  { ibge: '4204202', nome: 'Chapecó', uf: 'SC', cnpj: '83021808000182', carga: 'navegador' },
  { ibge: '4201406', nome: 'Araranguá', uf: 'SC', cnpj: '82911249000113', carga: 'navegador' },
];

export const MUNICIPIO_DEMO = '4209102';

const CHAVE_SELECIONADO = 'olhovivo_municipio';

export function municipioSalvo() {
  try {
    return localStorage.getItem(CHAVE_SELECIONADO) || MUNICIPIO_DEMO;
  } catch {
    return MUNICIPIO_DEMO;
  }
}

export function salvarMunicipio(ibge) {
  try {
    localStorage.setItem(CHAVE_SELECIONADO, ibge);
  } catch {
    /* sem localStorage: usa o padrão */
  }
}
