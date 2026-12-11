import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const pasta = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(pasta, '.env'), quiet: true });

// Importa depois do dotenv, para os módulos já verem as variáveis.
const { criarApp } = await import('./app.js');
const { lerFixture } = await import('./dados/fixture.js');
const { estadoIa } = await import('./ia/index.js');

// Falha cedo se a fixture estiver ausente ou quebrada.
const { meta, contratos } = lerFixture();
const porta = Number(process.env.PORT) || 3001;

criarApp().listen(porta, () => {
  console.log(`Back em http://localhost:${porta}`);
  console.log(`Fixture: ${meta.municipio}, ${contratos.length} contratos, recorte ${meta.data_recorte}`);
  const ia = estadoIa();
  console.log(ia.ativa ? 'Triagem: IA ativa, com regra como reserva' : `Triagem: só regra (${ia.motivo})`);
});
