// Sarvikokoonpano siemenestä. Sama siemen → sama sarvi molemmille pelaajille ja molemmille puolille.
// Palojen kiinnityskohdat tulevat mallin userData.piikkikohdat-listasta; tänne jää vain valinta.
import { mulberry32 } from './rng.js';

export const HIRVI_LAPIO = ['hirvi_lapio_1', 'hirvi_lapio_2', 'hirvi_lapio_3', 'hirvi_lapio_4'];
export const HIRVI_PIIKKI = ['hirvi_piikki_1', 'hirvi_piikki_2', 'hirvi_piikki_3'];
export const KAURIS_RUNKO = ['kauris_runko_1', 'kauris_runko_2', 'kauris_runko_3'];
export const KAURIS_PIIKKI = ['kauris_piikki_1', 'kauris_piikki_2'];
// Montako suositeltua piikkikohtaa kussakin pohjapalassa (sarvet.glb).
export const PIIKKEJA = {
  hirvi_lapio_1: 6, hirvi_lapio_2: 5, hirvi_lapio_3: 8, hirvi_lapio_4: 5,
  kauris_runko_1: 1, kauris_runko_2: 2, kauris_runko_3: 2,
};

// Jahtisiemen ja eläimen järjestysnumero. Molemmat asiakkaat laskevat saman luvun.
export function sarviSiementa(jahti, id) {
  let h = (jahti >>> 0) ^ Math.imul((id | 0) + 1, 0x9E3779B1);
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D);
  h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
  return (h ^ (h >>> 16)) >>> 0;
}

function poimi(rnd, n, k) {
  const idx = [];
  for (let i = 0; i < n; i++) idx.push(i);
  const m = Math.max(0, Math.min(k, n));
  for (let i = 0; i < m; i++) {
    const j = i + ((rnd() * (n - i)) | 0);
    const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
  }
  return idx.slice(0, m).sort((a, b) => a - b);
}

// Yksi puoli. Oikea puoli on sama kokoonpano peilattuna, plus pieni epäsymmetria.
export function sarviAsetus(laji, seed) {
  const hirvi = laji === 'hirvi';
  const rnd = mulberry32(seed >>> 0);
  const pohjat = hirvi ? HIRVI_LAPIO : KAURIS_RUNKO;
  const palat = hirvi ? HIRVI_PIIKKI : KAURIS_PIIKKI;
  const pohja = pohjat[(rnd() * pohjat.length) | 0];
  const max = PIIKKEJA[pohja] || 0;
  let maara;
  if (hirvi) maara = Math.min(max, 3 + ((rnd() * 4) | 0));
  else maara = max <= 1 ? max : 1 + ((rnd() * 2) | 0);
  const piikit = poimi(rnd, max, maara).map(i => ({
    i,
    pala: palat[(rnd() * palat.length) | 0],
    drx: Math.round((rnd() - 0.5) * 0.3 * 1000) / 1000,
    drz: Math.round((rnd() - 0.5) * 0.3 * 1000) / 1000,
    s: Math.round((0.82 + rnd() * 0.36) * 1000) / 1000,
  }));
  return {
    laji: hirvi ? 'hirvi' : 'kauris',
    pohja,
    mittakaava: Math.round(((hirvi ? 0.88 : 0.92) + rnd() * 0.24) * 1000) / 1000,
    epasym: Math.round((rnd() - 0.5) * 0.14 * 1000) / 1000,
    kallistus: Math.round((rnd() - 0.5) * 0.16 * 1000) / 1000,
    piikit,
  };
}
