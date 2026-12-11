// Teste do modo demonstração: `npm run teste` (dentro de client/).
// Carrega o mock pelo Vite (resolve import.meta.env e o JSON) e confere o formato da seção 4 do ETAPAS.md.
// A última verificação chama o PNCP de verdade, então precisa de internet.
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const raiz = process.argv[2];
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const vite = await createServer({ root: raiz, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const api = await vite.ssrLoadModule('/src/api/mock/mockApi.js');
const ok = (m) => console.log('OK  ', m);

const meta = await api.obterMeta();
assert.equal(meta.total_registros, 2723);
ok(`meta: ${meta.total_registros} registros, recorte ${meta.data_recorte}`);

const dren = await api.listarContratos({ categoria: 'drenagem' });
assert.equal(dren.total, 57);
assert.equal(dren.por_empresa.length, 3);
const kur = dren.por_empresa.find((g) => g.cnpj === '10985639000127');
assert.equal(new Set(kur.contratos.map((c) => c.empresa.nome)).size, 1);
ok(`drenagem: ${dren.total} contratos, ${dren.por_empresa.length} empresas, KURCHAKI com 1 grafia (${kur.contratos.length} contratos)`);

const c88 = dren.por_empresa.flatMap((g) => g.contratos).find((c) => c.id_pncp === '83169623000110-2-000088/2026');
ok(`contrato 88: vence ${c88.vigencia_fim}, ${c88.dias_para_vencer} dias, ${c88.situacao}`);

const todos = await api.listarContratos();
assert.equal(todos.total, 95);
ok(`todos: ${todos.total}`);

await assert.rejects(() => api.listarContratos({ categoria: 'xyz' }));
ok('categoria inválida recusada');

const radar = await api.obterRadar();
const rd = radar.linhas.find((l) => l.categoria === 'drenagem');
ok(`radar drenagem: ${rd.vigentes} vigentes, ${rd.vence_90d} vencem em 90 dias, próximo ${rd.proximo_vencimento}`);
assert.equal(radar.linhas.find((l) => l.categoria === 'iluminacao').vigentes, 0);

const foto = { blob: null, dataUrl: 'data:image/jpeg;base64,AAAA' };
const base = { foto, consentimentoVersao: 'v1', municipioIbge: '4209102', localizacao: { lat: -26.293, lng: -48.877, precisao_m: 15 } }; // Glória

const n1 = await api.criarOcorrencia({ ...base, descricao: 'Bueiro entupido alagando a rua perto da escola', bairro: 'Glória', endereco: 'esquina' });
assert.equal(n1.confirmacao, false);
const o1 = await api.obterOcorrencia(n1.id);
assert.equal(o1.ia.tipo, 'drenagem');
assert.equal(o1.ia.prioridade, 'alta');
ok(`nova: ${n1.protocolo} -> ${o1.ia.tipo}/${o1.ia.prioridade} (confiança ${o1.ia.confianca})`);

const n2 = await api.criarOcorrencia({ ...base, descricao: 'Boca de lobo cheia de lixo', bairro: 'gloria' });
assert.equal(n2.confirmacao, true);
assert.equal(n2.protocolo, n1.protocolo);
ok(`repetida: somada ao ${n2.protocolo} (confirmações: ${(await api.obterOcorrencia(n1.id)).confirmacoes})`);

const n3 = await api.criarOcorrencia({ ...base, descricao: 'Poste apagado', bairro: 'Glória' });
assert.equal(n3.confirmacao, false);
ok(`outro tipo no mesmo bairro: novo protocolo ${n3.protocolo}`);

await assert.rejects(() => api.criarOcorrencia({ ...base, descricao: 'selfie na festa', bairro: 'Centro' }), /não parece/);
ok('foto inválida recusada');
await assert.rejects(() => api.criarOcorrencia({ ...base, descricao: 'buraco', bairro: '' }), /bairro/);
ok('bairro obrigatório');
await assert.rejects(() => api.criarOcorrencia({ ...base, localizacao: null, descricao: 'buraco', bairro: 'Centro' }), (e) => e.codigo === 'localizacao_obrigatoria');
ok('localização obrigatória');

await api.atualizarOcorrencia(n1.id, { tipo: 'drenagem', prioridade: 'alta', status: 'em_analise' });
await api.atualizarOcorrencia(n1.id, { contrato_id: c88.id_pncp, status_contrato: 'encontrado', status: 'encaminhada' });
await assert.rejects(() => api.atualizarOcorrencia(n1.id, { status: 'xyz' }));
const pub = await api.consultarProtocolo(n1.protocolo.toLowerCase());
assert.equal(pub.status, 'encaminhada');
assert.deepEqual(pub.historico.map((h) => h.status), ['recebida', 'em_analise', 'encaminhada']);
assert.equal(pub.ia, undefined);
assert.equal(pub.contrato_id, undefined);
assert.equal(pub.foto, undefined);
ok(`protocolo público: ${pub.status}, histórico ${pub.historico.map((h) => h.status).join(' > ')}, sem triagem/contrato/foto`);
assert.equal(await api.consultarProtocolo('ZEL-NAOEXISTE'), null);
ok('protocolo inexistente: null');
// Sem foto: entra, com confiança menor (fator 0,7) e aviso na justificativa.
const s1 = await api.criarOcorrencia({ ...base, foto: null, descricao: 'Buraco no asfalto, risco de acidente', bairro: 'Boehmerwald' });
const os1 = await api.obterOcorrencia(s1.id);
assert.equal(os1.foto, null);
assert.equal(os1.ia.tipo, 'buraco');
assert.ok(os1.ia.confianca < 0.86 && os1.ia.confianca > 0.5, `confiança sem foto ${os1.ia.confianca}`);
assert.match(os1.ia.justificativa, /sem foto/);
ok(`sem foto: ${s1.protocolo} -> ${os1.ia.tipo}, confiança ${os1.ia.confianca}`);
// Dados pessoais no texto e localização arredondada (LGPD).
const p1 = await api.criarOcorrencia({
  ...base,
  descricao: 'Poste apagado, me liga (47) 99123-4567 ou joao@exemplo.com, carro ABC1D23 parado, CPF 123.456.789-09',
  bairro: 'Saguaçu',
  localizacao: { lat: -26.304419876, lng: -48.846123456, precisao_m: 12 },
});
const op1 = await api.obterOcorrencia(p1.id);
assert.doesNotMatch(op1.descricao, /99123|joao@|ABC1D23|123\.456/);
for (const m of [/\[telefone removido\]/, /\[e-mail removido\]/, /\[placa removida\]/, /\[CPF removido\]/]) assert.match(op1.descricao, m);
assert.deepEqual([op1.localizacao.lat, op1.localizacao.lng], [-26.3044, -48.8461]);
ok(`dados pessoais removidos: "${op1.descricao}" e localização ${op1.localizacao.lat}, ${op1.localizacao.lng}`);

// Localização fora da cidade escolhida (GPS em Florianópolis, registro para Joinville): recusada.
await assert.rejects(
  () => api.criarOcorrencia({ ...base, descricao: 'Buraco na rua', bairro: 'Centro', localizacao: { lat: -27.5954, lng: -48.548, precisao_m: 10 } }),
  (e) => e.codigo === 'fora_da_cidade' && /km de Joinville/.test(e.message),
);
ok('localização em Florianópolis recusada para Joinville');
// Contratos sugeridos: o já usado no bairro vem primeiro, depois um por empresa.
const { sugerirContratos } = await vite.ssrLoadModule('/src/pages/gestao/dados.js');
const contratosDren = dren.por_empresa.flatMap((g) => g.contratos);
const sug = sugerirContratos(contratosDren, [{ ...o1, id: -1, contrato_id: c88.id_pncp }], { id: 999, bairro: 'GLORIA' }, 'drenagem');
assert.equal(sug[0].contrato.id_pncp, c88.id_pncp);
assert.match(sug[0].motivo, /bairro/);
assert.equal(new Set(sug.map((s) => s.contrato.empresa.cnpj)).size, sug.length);
assert.ok(sug.length <= 3);
ok(`sugestão de contrato: ${sug.map((s) => `${s.contrato.numero} (${s.motivo})`).join('; ')}`);const vivo = await api.consultarPncpAoVivo();
ok(`PNCP ao vivo: ${JSON.stringify(vivo)}`);

await vite.close();
console.log('TUDO OK');
