// Login da Gestão, rotas protegidas, anti-spam e isca. Limites com os valores reais da seção 4.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pastaTemporaria, subirApp, json, SENHA_TESTE } from './ajuda.js';

const tmp = pastaTemporaria();
delete process.env.IA_API_KEY;

let app;
before(async () => { app = await subirApp(); });
after(async () => { await app.fechar(); tmp.apagar(); });

// O teste conecta pelo loopback, como o proxy do Vite. Por isso o back aceita o
// X-Forwarded-For, o que permite simular celulares diferentes.
const deIp = (ip) => ({ 'X-Forwarded-For': ip });
const login = (corpo, ip) => fetch(`${app.base}/login`, json(corpo, deIp(ip)));

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60)]);
let bairros = 0; // bairro diferente a cada envio, para nenhum virar duplicata
// eslint-disable-next-line no-unused-vars
function envio(ip, extra = {}, i = 0) {
  const f = new FormData();
  f.append('foto', new Blob([JPEG], { type: 'image/jpeg' }), 'foto.jpg');
  f.append('descricao', 'Lixo acumulado');
  f.append('bairro', `Bairro de teste ${++bairros}`);
  f.append('consentimento_versao', 'v1-2026-12-11');
  f.append('municipio_ibge', '4209102');
  for (const [k, v] of Object.entries(extra)) f.append(k, v);
  return fetch(`${app.base}/ocorrencias`, { method: 'POST', body: f, headers: deIp(ip) });
}
const totalGravado = () => (existsSync(process.env.OCORRENCIAS_ARQUIVO)
  ? JSON.parse(readFileSync(process.env.OCORRENCIAS_ARQUIVO, 'utf8')).ocorrencias.length : 0);

test('login certo devolve token, usuario e expira_em em 8 horas', async () => {
  const r = await login({ usuario: 'admin', senha: SENHA_TESTE }, '10.0.0.1');
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(Object.keys(j), ['token', 'usuario', 'expira_em', 'prefeituras']);
  assert.deepEqual(j.prefeituras.map((p) => p.ibge), ['4209102', '4202404']);
  assert.equal(j.usuario, 'admin');
  assert.ok(j.token.length >= 40);
  assert.match(j.expira_em, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
  const horas = (Date.parse(j.expira_em) - Date.now()) / 3_600_000;
  assert.ok(horas > 7.99 && horas <= 8, `expira em ${horas} h`);
});

test('login errado devolve 401; a 6ª tentativa errada do mesmo IP leva 429', async () => {
  for (let i = 0; i < 5; i++) {
    const r = await login({ usuario: 'admin', senha: 'errada' }, '10.0.0.2');
    assert.equal(r.status, 401);
    assert.deepEqual(await r.json(), { erro: 'Usuário ou senha inválidos.', codigo: 'login_invalido' });
  }
  const bloqueado = await login({ usuario: 'admin', senha: SENHA_TESTE }, '10.0.0.2');
  assert.equal(bloqueado.status, 429, 'bloqueia até a senha certa');
  assert.equal((await bloqueado.json()).codigo, 'limite_login');
  assert.ok(Number(bloqueado.headers.get('retry-after')) > 0);
  // Outro IP continua entrando.
  assert.equal((await login({ usuario: 'admin', senha: SENHA_TESTE }, '10.0.0.3')).status, 200);
});

test('usuário inexistente e corpo incompleto', async () => {
  assert.equal((await login({ usuario: 'ninguem', senha: 'qualquer' }, '10.0.0.4')).status, 401);
  assert.equal((await login({ usuario: 'admin' }, '10.0.0.4')).status, 400);
});

test('rotas da Gestão exigem token; rotas do cidadão continuam anônimas', async () => {
  const protegidas = [
    ['GET', '/ocorrencias'], ['GET', '/ocorrencias/1'], ['PATCH', '/ocorrencias/1'],
    ['GET', '/contratos'], ['GET', '/contratos?categoria=drenagem'], ['GET', '/radar'], ['GET', '/pncp/ao-vivo'],
  ];
  for (const [method, caminho] of protegidas) {
    for (const headers of [{}, { Authorization: 'Bearer token-inventado' }, { Authorization: app.token }]) {
      const r = await fetch(`${app.base}${caminho}`, { method, headers });
      assert.equal(r.status, 401, `${method} ${caminho} ${JSON.stringify(headers)}`);
      assert.deepEqual(await r.json(), { erro: 'Faça login para acessar a Gestão.', codigo: 'nao_autenticado' });
      assert.equal(r.headers.get('www-authenticate'), 'Bearer');
    }
  }
  for (const caminho of ['/ocorrencias', '/contratos', '/radar']) {
    assert.equal((await app.comLogin(caminho)).status, 200, caminho);
  }
  assert.equal((await fetch(`${app.base}/meta`, { headers: { 'X-Prefeitura': '4209102' } })).status, 200, 'meta sem login');
  assert.equal((await fetch(`${app.base}/prefeituras`)).status, 200, 'lista de cidades sem login');
  assert.equal((await fetch(`${app.base}/saude`)).status, 200);
  assert.equal((await fetch(`${app.base}/protocolos/ZEL-AAAAAAAA`)).status, 404, 'protocolo: 404, nunca 401');
  assert.equal((await envio('10.1.0.1')).status, 201, 'POST do cidadão sem login');
});

test('token vencido devolve 401', async () => {
  const curto = await subirApp({ validadeToken: 30 });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal((await curto.comLogin('/radar')).status, 401);
  await curto.fechar();
});

test('anti-spam: 5 envios por IP em 10 minutos; o 6º leva 429 limite_envios', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await envio('10.2.0.1', {}, i)).status, 201, `envio ${i + 1}`);
  const r = await envio('10.2.0.1', {}, 6);
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), {
    erro: 'Muitos envios em pouco tempo. Tente de novo em alguns minutos.', codigo: 'limite_envios',
  });
  assert.ok(Number(r.headers.get('retry-after')) > 0);
  assert.equal((await envio('10.2.0.2')).status, 201, 'outro IP segue normal');
});

test('o IP não vai para o arquivo nem para o log', async () => {
  const logs = [];
  const originais = { log: console.log, warn: console.warn, error: console.error };
  for (const k of Object.keys(originais)) console[k] = (...a) => logs.push(a.join(' '));
  try {
    await envio('10.9.8.7');
    await login({ usuario: 'admin', senha: 'errada' }, '10.9.8.7');
  } finally {
    Object.assign(console, originais);
  }
  const arquivos = readFileSync(process.env.OCORRENCIAS_ARQUIVO, 'utf8') + readFileSync(process.env.USUARIOS_ARQUIVO, 'utf8');
  for (const ip of ['10.9.8.7', '10.2.0.1', '127.0.0.1', '::1']) {
    assert.ok(!arquivos.includes(ip), `IP ${ip} gravado em arquivo`);
    assert.ok(!logs.some((l) => l.includes(ip)), `IP ${ip} no log`);
  }
});

test('isca "site" preenchida: 201 com protocolo falso, nada gravado e sem chamar a IA', async () => {
  const fetchReal = globalThis.fetch;
  process.env.IA_PROVEDOR = 'gemini';
  process.env.IA_API_KEY = 'chave-falsa';
  let chamouIa = false;
  globalThis.fetch = (url, op) => {
    if (String(url).includes('generativelanguage')) chamouIa = true;
    return fetchReal(url, op);
  };
  try {
    const antes = totalGravado();
    const r = await envio('10.3.0.1', { site: 'http://spam.example' });
    assert.equal(r.status, 201);
    const j = await r.json();
    assert.deepEqual(Object.keys(j), ['id', 'protocolo', 'confirmacao']);
    assert.match(j.protocolo, /^ZEL-[A-Z2-9]{8}$/);
    assert.equal(totalGravado(), antes);
    assert.equal(chamouIa, false);
    assert.equal((await fetch(`${app.base}/protocolos/${j.protocolo}`)).status, 404);
  } finally {
    globalThis.fetch = fetchReal;
    delete process.env.IA_PROVEDOR;
    delete process.env.IA_API_KEY;
  }
});

test('senha guardada só como hash scrypt com salt', () => {
  const texto = readFileSync(process.env.USUARIOS_ARQUIVO, 'utf8');
  assert.ok(!texto.includes(SENHA_TESTE));
  const [u] = JSON.parse(texto).usuarios;
  assert.equal(u.usuario, 'admin');
  assert.match(u.salt, /^[0-9a-f]{32}$/);
  assert.match(u.hash, /^[0-9a-f]{128}$/);
  assert.deepEqual(u.params, { N: 32768, r: 8, p: 1, keylen: 64 });
});

test('script criarAdmin lê ADMIN_SENHA, não imprime a senha e recusa senha vazia ou curta', async () => {
  const script = fileURLToPath(new URL('../scripts/criarAdmin.js', import.meta.url));
  const rodar = (senha) => spawnSync(process.execPath, [script], {
    env: { ...process.env, ADMIN_SENHA: senha }, encoding: 'utf8',
  });
  const nova = 'outra-senha-forte-456';
  const ok = rodar(nova);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Usuário admin atualizado/);
  assert.ok(!(ok.stdout + ok.stderr).includes(nova));
  assert.equal((await login({ usuario: 'admin', senha: nova }, '10.4.0.1')).status, 200, 'senha nova vale sem reiniciar');
  assert.equal((await login({ usuario: 'admin', senha: SENHA_TESTE }, '10.4.0.1')).status, 401, 'senha antiga deixa de valer');

  assert.equal(rodar('').status, 1);
  const curta = rodar('1234');
  assert.equal(curta.status, 1);
  assert.ok(!curta.stderr.includes('1234'));
});
