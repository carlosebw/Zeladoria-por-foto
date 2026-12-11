// Busca de endereço para quem não está no local do problema (ex.: tirou a foto ontem).
// Usa o Nominatim do OpenStreetMap, chamado pelo navegador só quando a pessoa toca em "Buscar".
// Só o texto digitado vai para o OpenStreetMap; foto e descrição não.
import { AREAS_MUNICIPIO } from '../constants.js';
import { arredondarCoordenada } from '../utils.js';

// Endereço digitado não tem precisão de GPS: 50 m é a ordem de grandeza de uma quadra.
export const PRECISAO_ENDERECO_M = 50;

export async function buscarEndereco(texto, cidade) {
  const area = AREAS_MUNICIPIO[cidade.ibge];
  const p = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: '4',
    countrycodes: 'br',
    'accept-language': 'pt-BR',
    q: `${texto}, ${cidade.nome}, ${cidade.uf}`,
  });
  if (area) {
    // Só resultados dentro da área do município.
    p.set('viewbox', `${area.lng[0]},${area.lat[1]},${area.lng[1]},${area.lat[0]}`);
    p.set('bounded', '1');
  }
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), 10000);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${p}`, { signal: controle.signal });
    if (!r.ok) throw new Error(`OpenStreetMap respondeu ${r.status}`);
    const lista = await r.json();
    return lista.map((x) => {
      const a = x.address || {};
      const rua = [a.road || a.pedestrian || a.footway || x.name, a.house_number].filter(Boolean).join(', ');
      return {
        lat: arredondarCoordenada(Number(x.lat)),
        lng: arredondarCoordenada(Number(x.lon)),
        rotulo: x.display_name.split(', ').slice(0, 3).join(', '),
        rua,
        bairro: a.suburb || a.neighbourhood || a.quarter || a.city_district || '',
      };
    });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'A busca de endereço não respondeu. Tente de novo ou informe só o bairro.' : e.message, {
      cause: e,
    });
  } finally {
    clearTimeout(timer);
  }
}
