// Ajankohta valitaan aloitusruudussa ja muistetaan asetuksissa.
// Moninpelissä isännän valinta voittaa. Revontulet arvotaan jahdin siemenestä (50 %).
import { mulberry32 } from './rng.js';

export const VUOROKAUDET = [
  { id: 'paiva', nimi: 'Päivä' },
  { id: 'ilta', nimi: 'Ilta' },
  { id: 'kuutamo', nimi: 'Kuutamoyö' },
];
export const VUOROKAUSI_OLETUS = 'paiva';

export function kelpoVuorokausi(v) {
  return v === 'paiva' || v === 'ilta' || v === 'kuutamo' ? v : VUOROKAUSI_OLETUS;
}

// moninpeli: isännän arvo, jos se on annettu. Muuten oma (yksinpeli tai ennen ensimmäistä pakettia).
export function vuorokausiKayttoon({ oma, isanta, moninpeli } = {}) {
  if (moninpeli && isanta != null && isanta !== '') return kelpoVuorokausi(isanta);
  return kelpoVuorokausi(oma);
}

// Sama siemen → sama tulos molemmilla pelaajilla. Alle 0,5 = revontulet näkyvät.
export function revontuletPaalla(seed) {
  return mulberry32(seed >>> 0)() < 0.5;
}
