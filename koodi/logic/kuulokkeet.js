// Kuulokkeet jalkaisin: sama autoradio, ei autossa. Maailman äänet vaimenevat noin 4 dB.
export const KUULOKE_DB = -4;
export const KUULOKE_KERROIN = 10 ** (KUULOKE_DB / 20);

// jalassa = pelaaja ei ole autossa. vaihda = H-näppäin. autoon = juuri noustiin autoon.
export function kuulokeTila(paalla, { jalassa = true, vaihda = false, autoon = false } = {}) {
  if (autoon || !jalassa) return false;
  if (vaihda) return !paalla;
  return !!paalla;
}

// Lähellä korvaa, ei auton 3D-ketjua. Lievä nappikuuloke: yläbassot pois, kirkkaus talteen.
export function kuulokeSuodin() {
  return { hp: 180, lp: 8200, peakHz: 2700, peakDb: 2.2 };
}

// Kerrotaan olemassa olevalla radion voimakkuudella (aset.radio).
export function kuulokeVoimakkuus() {
  return 0.9;
}
