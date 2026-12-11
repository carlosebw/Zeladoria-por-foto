// Prefeituras do modo demonstração: o mesmo cadastro de server/config/prefeituras.json.
// Só Joinville tem recorte do PNCP carregado (a fixture de contratos_joinville_2026.json).
export const PREFEITURAS = [
  { ibge: '4209102', nome: 'Joinville', uf: 'SC', cnpj: '83169623000110', contratos_carregados: true },
  { ibge: '4202404', nome: 'Blumenau', uf: 'SC', cnpj: '83108357000115', contratos_carregados: false },
];

export const AVISO_SEM_RECORTE = 'Recorte do PNCP ainda não carregado para esta prefeitura.';

export const resumo = ({ ibge, nome, uf, contratos_carregados }) => ({ ibge, nome, uf, contratos_carregados });
export const buscar = (ibge) => PREFEITURAS.find((p) => p.ibge === ibge) || null;
