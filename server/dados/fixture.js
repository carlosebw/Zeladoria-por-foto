// Lê a fixture oficial do recorte do PNCP. Ela é gerada por scripts/gerar-fixture-pncp.ps1
// e não é editada aqui: o back só lê.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CAMINHO = fileURLToPath(
  new URL('../../client/src/api/mock/contratos_joinville_2026.json', import.meta.url),
);

let cache = null;

export function lerFixture() {
  if (!cache) {
    const texto = readFileSync(CAMINHO, 'utf8').replace(/^\uFEFF/, '');
    const json = JSON.parse(texto);
    if (!json.meta || !Array.isArray(json.contratos)) {
      throw new Error(`Fixture de contratos inválida: ${CAMINHO}`);
    }
    cache = json;
  }
  return cache;
}
