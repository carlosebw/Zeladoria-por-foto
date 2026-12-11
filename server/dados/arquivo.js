// Gravação atômica de JSON: arquivo temporário com fsync e troca pelo rename.
// Usada pelas ocorrências e pelos usuários.
import { mkdirSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function gravarJsonAtomico(arq, obj) {
  mkdirSync(path.dirname(arq), { recursive: true });
  const tmp = `${arq}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  const fh = await fs.open(tmp, 'w');
  try {
    await fh.writeFile(JSON.stringify(obj, null, 2), 'utf8');
    await fh.sync();
  } finally {
    await fh.close();
  }
  // No Windows, o rename falha por um instante se outro programa estiver lendo o arquivo.
  for (let tentativa = 0; ; tentativa++) {
    try {
      await fs.rename(tmp, arq);
      return;
    } catch (e) {
      if (tentativa < 5 && ['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) {
        await esperar(50 * (tentativa + 1));
        continue;
      }
      await fs.rm(tmp, { force: true });
      throw e;
    }
  }
}
