// Lumihirviö: tasan yksi, kaukana mökistä. Haulikon täysi pään osuma (suurin osa hauleista)
// lasketaan kahdesti tappavaksi. Haulikko vartaloon vain suututtaa. Kivääri: yksi päähän tai kolme vartaloon.
// Vitara on turvassa: ajo luovutetaan ~60 s tai kun matka kasvaa yli 150 m.
import { mulberry32 } from './rng.js';
import { turnBack } from './bounds.js';
import { PELLETS } from './shot.js';

export const YETI_MAARA = 1;
export const OTSIKKO_KAATO = 'Kollinmäen metsästäjä kaatoi lumihirviön';
export const OTSIKKO_SYONTI = 'Lumihirviö söi metsästäjän Koppelontiellä';
export const SYONTI_NAPIT = ['UUSI JAHTI', 'PÄÄVALIKKO'];
export const AJO_LUOVUTUS_S = 60;
export const AJO_KARKI_M = 150;
export const SYONTI_M = 1.8;
export const KARJAISU_S = 1.6;
export const KAVELY = 1.15;
export const JUOKSU = 7.4;

export function taysiPaa(n, pelletteja = PELLETS) {
  return n > pelletteja * 0.5;
}

// Palauttaa uuden laskurin ja sen, kuoliko vai suuttuiko. Ei muuta oliota.
export function lumihirvioOsuma(tila, { ase, paa = 0, ruumis = 0 } = {}) {
  const elossa = tila.elossa !== false && tila.tila !== 'kuollut';
  let paaL = tila.paaLaukaukset | 0, ruumisL = tila.ruumisLaukaukset | 0;
  if (!elossa || (paa <= 0 && ruumis <= 0)) return { kuoli: false, vihainen: false, paaLaukaukset: paaL, ruumisLaukaukset: ruumisL };
  if (ase === 'kivaari') {
    if (paa > 0) return { kuoli: true, vihainen: false, paaLaukaukset: paaL + 1, ruumisLaukaukset: ruumisL };
    ruumisL += 1;
    const kuoli = ruumisL >= 3;
    return { kuoli, vihainen: !kuoli, paaLaukaukset: paaL, ruumisLaukaukset: ruumisL };
  }
  if (taysiPaa(paa)) {
    paaL += 1;
    const kuoli = paaL >= 2;
    return { kuoli, vihainen: !kuoli, paaLaukaukset: paaL, ruumisLaukaukset: ruumisL };
  }
  return { kuoli: false, vihainen: true, paaLaukaukset: paaL, ruumisLaukaukset: ruumisL };
}

export function syontiLoppu(yeti) {
  if (!yeti || !yeti.syoty) return null;
  return { otsikko: OTSIKKO_SYONTI, ingressi: 'Koppelontie oli auki. Lumihirviö ei ollut.', napit: SYONTI_NAPIT.slice(), syoty: yeti.syoty };
}

export function lumihirvioPaikka(seed, world = {}) {
  const r = mulberry32((seed ^ 0x71E11) >>> 0);
  const isForest = world.isForest || (() => true);
  const sisalla = world.inBounds || (() => true);
  const cabin = world.cabin || { x: 0, z: 0 };
  for (let i = 0; i < 80; i++) {
    const a = r() * 6.283185307, d = 280 + r() * 220;
    const x = cabin.x + Math.cos(a) * d, z = cabin.z + Math.sin(a) * d;
    if (sisalla(x, z, 30) && isForest(x, z) && Math.hypot(x - cabin.x, z - cabin.z) > 250) return { x, z };
  }
  return { x: cabin.x + 320, z: cabin.z + 40 };
}

export class Lumihirvio {
  constructor({ x = 0, z = 0, seed = 1 } = {}) {
    this.kind = 'lumihirvio';
    this.rand = mulberry32(seed >>> 0);
    this.x = x; this.z = z;
    this.heading = this.rand() * 6.283185307;
    this.tila = 'rauhallinen';
    this.elossa = true;
    this.alive = true;
    this.speed = 0;
    this.clip = 'idle';
    this.paaLaukaukset = 0;
    this.ruumisLaukaukset = 0;
    this.ampujat = new Set();
    this.autossaAika = 0;
    this.ajastin = 0;
    this.syoty = null;
    this.kohdeId = null;
    this.owner = null;
    this.murinaT = 8 + this.rand() * 14;
    this.pause = 1 + this.rand() * 3;
  }
  osuma(ase, paa, ruumis, ampuja) {
    const r = lumihirvioOsuma(this, { ase, paa, ruumis });
    if (!this.elossa) return r;
    this.paaLaukaukset = r.paaLaukaukset;
    this.ruumisLaukaukset = r.ruumisLaukaukset;
    if (r.kuoli) {
      this.elossa = false; this.alive = false; this.tila = 'kuollut'; this.speed = 0; this.clip = 'kuolema'; this.owner = ampuja || this.owner;
      return r;
    }
    if (r.vihainen) {
      if (ampuja) this.ampujat.add(ampuja);
      if (this.tila === 'rauhallinen') { this.tila = 'karjaisu'; this.clip = 'karjaisu'; this.ajastin = KARJAISU_S; this.speed = 0; this.autossaAika = 0; }
    }
    return r;
  }
  _lahin(pelaajat) {
    let best = null, bd = 1e9;
    for (const p of pelaajat || []) {
      if (!p || !this.ampujat.has(p.id)) continue;
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  _rauhoitu() {
    this.tila = 'rauhallinen'; this.clip = 'idle'; this.speed = 0; this.autossaAika = 0; this.ampujat.clear(); this.kohdeId = null; this.pause = 2;
  }
  _liiku(dt, nopeus, ok) {
    this.speed = nopeus;
    this.heading = turnBack(this.x, this.z, this.heading);
    const nx = this.x + Math.cos(this.heading) * nopeus * dt;
    const nz = this.z + Math.sin(this.heading) * nopeus * dt;
    if (!ok || ok(nx, nz)) { this.x = nx; this.z = nz; }
    else this.heading += 1.4;
  }
  update(dt, { pelaajat = [], ok = () => true, vieras = false } = {}) {
    if (vieras || !this.elossa) return;
    if (this.tila === 'karjaisu') {
      this.speed = 0; this.clip = 'karjaisu'; this.ajastin -= dt;
      if (this.ajastin <= 0) { this.tila = 'ajo'; this.autossaAika = 0; this.clip = 'juoksu'; }
      return;
    }
    if (this.tila === 'ajo') {
      const p = this._lahin(pelaajat);
      if (!p) { this._rauhoitu(); return; }
      this.kohdeId = p.id;
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      this.heading = Math.atan2(p.z - this.z, p.x - this.x);
      if (p.autossa) {
        this.autossaAika += dt;
        if (this.autossaAika >= AJO_LUOVUTUS_S || d > AJO_KARKI_M) { this._rauhoitu(); return; }
        this.clip = 'juoksu';
        if (d > 3) this._liiku(dt, JUOKSU, ok);
        else this.speed = 0;
        return;
      }
      this.autossaAika = 0;
      if (d <= SYONTI_M) { this.tila = 'syo'; this.syoty = p.id; this.clip = 'syo'; this.speed = 0; this.ajastin = 2.3; return; }
      this.clip = 'juoksu';
      this._liiku(dt, JUOKSU, ok);
      return;
    }
    if (this.tila === 'syo') { this.speed = 0; this.clip = 'syo'; this.ajastin -= dt; return; }
    if (this.pause > 0) { this.pause -= dt; this.speed = 0; this.clip = 'idle'; return; }
    this.clip = 'kavely';
    this.heading += (this.rand() - 0.5) * dt * 0.7;
    this._liiku(dt, KAVELY, ok);
    if (this.rand() < dt * 0.12) this.pause = 2 + this.rand() * 4;
  }
}
