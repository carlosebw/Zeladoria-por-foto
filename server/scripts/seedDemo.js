// Seed da demo: cria as ocorrências de seed/ocorrencias-demo.json com as fotos de seed/fotos/,
// pelo mesmo caminho do POST /api/ocorrencias (triagem real da IA, duplicata, gravação atômica),
// sem passar pelo limite anti-spam. Algumas já saem encaminhadas com o contrato escolhido.
//
// Uso (em server/, com o back PARADO):
//   npm run seed-demo              pergunta antes de apagar ocorrências que já existam
//   npm run seed-demo -- --limpar  apaga e começa do zero, sem perguntar
import path from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import dotenv from 'dotenv';

const PASTA = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(PASTA, '..', '..');
dotenv.config({ path: path.join(PASTA, '..', '.env'), quiet: true });

const { prepararEnvio, gravarEnvio, validarPatch } = await import('../rotas/ocorrencias.js');

// Quando a triagem cai na regra (IA sobrecarregada), espera e refaz só aquela foto.
const NOVAS_TENTATIVAS = 4;
const ESPERA_NOVA_TENTATIVA_MS = Number(process.env.SEED_ESPERA_MS) || 5_000;
const { totalOcorrencias, limparOcorrencias, atualizarOcorrencia, buscarPorId } = await import('../dados/ocorrencias.js');
const { buscarPrefeitura, fixtureDe } = await import('../dados/prefeituras.js');
const { estadoIa } = await import('../ia/index.js');

const sair = (msg, codigo = 1) => {
  console.error(msg);
  process.exit(codigo);
};
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const limpar = process.argv.includes('--limpar');

// 1. O back guarda as ocorrências em memória e regravaria o arquivo por cima do seed.
const porta = Number(process.env.PORT) || 3001;
const backNoAr = await fetch(`http://localhost:${porta}/api/saude`, { signal: AbortSignal.timeout(1500) })
  .then((r) => r.ok)
  .catch(() => false);
if (backNoAr) {
  sair(`O back está rodando na porta ${porta}. Pare o back (Ctrl+C) antes do seed e suba de novo depois.`);
}

// 2. Lista da demo e fotos.
const arqLista = path.join(RAIZ, 'seed', 'ocorrencias-demo.json');
const pastaFotos = path.join(RAIZ, 'seed', 'fotos');
if (!existsSync(arqLista)) sair(`Não achei ${arqLista}.`);
const { consentimento_versao: consentimento, ocorrencias: lista } = JSON.parse(readFileSync(arqLista, 'utf8'));
const faltando = lista.filter((o) => !existsSync(path.join(pastaFotos, o.foto))).map((o) => o.foto);
if (faltando.length) sair(`Fotos que faltam em seed/fotos/: ${faltando.join(', ')}`);

// 3. Ocorrências que já existem: só apaga com --limpar ou com o "s" da pessoa.
const existentes = totalOcorrencias();
if (existentes > 0) {
  if (!limpar) {
    if (!process.stdin.isTTY) sair(`data/ocorrencias.json já tem ${existentes} ocorrências. Rode com --limpar para começar do zero.`);
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const resp = (await rl.question(`data/ocorrencias.json já tem ${existentes} ocorrências. Apagar tudo e começar do zero? (s/N) `)).trim().toLowerCase();
    rl.close();
    if (resp !== 's' && resp !== 'sim') sair('Nada foi alterado.', 0);
  }
  await limparOcorrencias();
  console.log(`Apaguei as ${existentes} ocorrências que existiam.`);
}

const ia = estadoIa();
console.log(ia.ativa ? 'Triagem: IA ativa (cada foto leva alguns segundos).' : `Triagem: só regra (${ia.motivo}).`);

// 4. Cria cada ocorrência e, quando pedido, leva adiante como o fiscal faria.
const linhas = [];
for (const item of lista) {
  const body = {
    municipio_ibge: item.municipio_ibge,
    descricao: item.descricao,
    bairro: item.bairro,
    endereco: item.endereco || '',
    consentimento_versao: consentimento,
  };
  if (item.localizacao) {
    body.lat = String(item.localizacao.lat);
    body.lng = String(item.localizacao.lng);
    body.precisao_m = String(item.localizacao.precisao_m);
  }
  const t0 = Date.now();
  const buffer = readFileSync(path.join(pastaFotos, item.foto));
  let r;
  try {
    // Triagem sem gravar. Se cair na regra com a IA ligada, espera e refaz só esta foto.
    let preparado = await prepararEnvio(buffer, body);
    for (let n = 1; ia.ativa && preparado.ia.modo === 'regra' && n <= NOVAS_TENTATIVAS; n++) {
      console.log(`  ${item.foto}: caiu na regra; nova tentativa ${n} de ${NOVAS_TENTATIVAS} em ${ESPERA_NOVA_TENTATIVA_MS / 1000} s`);
      await esperar(ESPERA_NOVA_TENTATIVA_MS);
      preparado = await prepararEnvio(buffer, body);
    }
    r = await gravarEnvio(preparado);
  } catch (e) {
    console.log(`  ${item.foto}: recusada (${e.codigo || e.status}: ${e.message})`);
    continue;
  }
  const segundos = ((Date.now() - t0) / 1000).toFixed(1);
  const prefeitura = buscarPrefeitura(item.municipio_ibge);
  let o = buscarPorId(r.id, prefeitura.ibge);
  if (r.confirmacao) console.log(`  ${item.foto}: virou confirmação de ${r.protocolo} (mesmo problema no mesmo bairro)`);

  if (item.andamento && !r.confirmacao) {
    const fx = fixtureDe(prefeitura);
    const contrato = fx?.contratos.find((c) => c.id_pncp === item.andamento.contrato_id);
    // O fiscal confirma o tipo do contrato escolhido e a prioridade sugerida, analisa e encaminha.
    const tipo = contrato?.categoria || o.ia.tipo;
    await atualizarOcorrencia(o.id, validarPatch({ tipo, prioridade: o.ia.prioridade, status: 'em_analise' }, fx), prefeitura.ibge);
    await esperar(1100); // passos do histórico com horários diferentes
    const final = { status: item.andamento.status };
    if (item.andamento.contrato_id) final.contrato_id = item.andamento.contrato_id;
    o = await atualizarOcorrencia(o.id, validarPatch(final, fx), prefeitura.ibge);
  }
  linhas.push({ foto: item.foto, protocolo: r.protocolo, tipo: o.ia.tipo, prioridade: o.ia.prioridade, modo: o.ia.modo, status: o.status, contrato: o.contrato_id || '—', segundos });
  console.log(`  ${item.foto}: ${r.protocolo} · ${o.ia.tipo} · ${o.ia.prioridade} · ${o.ia.modo} · ${o.status} (${segundos} s)`);
}

console.log(`\n${linhas.length} ocorrências criadas, ${linhas.filter((l) => l.status === 'encaminhada').length} já encaminhadas com contrato.`);
const emRegra = linhas.filter((l) => l.modo === 'regra').map((l) => l.foto);
if (ia.ativa) {
  console.log(emRegra.length
    ? `Atenção: ficaram na regra depois de ${NOVAS_TENTATIVAS} novas tentativas: ${emRegra.join(', ')}. Rode de novo com --limpar se quiser tentar outra vez.`
    : 'Todas as ocorrências foram classificadas pela IA.');
}
console.log('\nLembrete: as fotos são provisórias, do Wikimedia Commons (seed/fotos/CREDITOS.md).');
console.log('Troque pelas fotos do time quando forem tiradas: sem rostos, sem placas de carro e sem EXIF.');
console.log('Suba o back de novo: npm run dev');
