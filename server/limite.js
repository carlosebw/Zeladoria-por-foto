// Contador por chave (o IP) numa janela de tempo. Fica só em memória:
// nada vai para arquivo nem para log, e as chaves antigas são apagadas sozinhas.
export function criarLimitador({ max, janelaMs }) {
  const marcas = new Map(); // chave -> horários (ms) dentro da janela

  function recentes(chave, agora) {
    const lista = (marcas.get(chave) || []).filter((t) => agora - t < janelaMs);
    if (lista.length) marcas.set(chave, lista);
    else marcas.delete(chave);
    return lista;
  }

  const faxina = setInterval(() => {
    const agora = Date.now();
    for (const chave of [...marcas.keys()]) recentes(chave, agora);
  }, Math.min(janelaMs, 60_000));
  faxina.unref();

  return {
    // Segundos até liberar, ou 0 se ainda pode.
    espera(chave) {
      const agora = Date.now();
      const lista = recentes(chave, agora);
      return lista.length >= max ? Math.max(1, Math.ceil((lista[0] + janelaMs - agora) / 1000)) : 0;
    },
    registrar(chave) {
      const agora = Date.now();
      const lista = recentes(chave, agora);
      lista.push(agora);
      marcas.set(chave, lista);
    },
    zerar(chave) {
      marcas.delete(chave);
    },
  };
}
