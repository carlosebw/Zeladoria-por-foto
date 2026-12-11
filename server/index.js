import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const pasta = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(pasta, '.env'), quiet: true });

// Importa depois do dotenv, para os módulos já verem as variáveis.
const { criarApp } = await import('./app.js');
const { listarPrefeituras, fixtureDe } = await import('./dados/prefeituras.js');
const { estadoIa } = await import('./ia/index.js');

// Falha cedo se o cadastro de prefeituras ou alguma fixture estiver quebrada.
const resumo = listarPrefeituras().map((p) => {
  const fx = fixtureDe(p);
  return fx ? `${p.nome} (${fx.contratos.length} contratos, recorte ${fx.meta.data_recorte})` : `${p.nome} (sem recorte)`;
});
const porta = Number(process.env.PORT) || 3001;

criarApp().listen(porta, () => {
  console.log(`Back em http://localhost:${porta}`);
  console.log(`Prefeituras: ${resumo.join(', ')}`);
  const ia = estadoIa();
  console.log(ia.ativa ? 'Triagem: IA ativa, com regra como reserva' : `Triagem: só regra (${ia.motivo})`);
});
