// Ufo: tasan yksi. Liitää hitaasti 40–80 m:ssä, laskeutuu muutaman minuutin välein aukealle,
// alien kävelee ulos ja takaisin. Harvoin, siemenestä, säde nostaa jäniksen.
import { mulberry32 } from './rng.js';

export const UFO_MAARA = 1;
export const UFO_KORKEUS_MIN = 40;
export const UFO_KORKEUS_MAX = 80;
export const UFO_LEIJUNTA = 8;
export const SADE_TN = 0.12;

export function ufoAlku(seed) {
  const r = mulberry32((seed ^ 0x0F00) >>> 0);
  return { x: (r() - 0.5) * 700, z: (r() - 0.5) * 700, y: UFO_KORKEUS_MIN + r() * (UFO_KORKEUS_MAX - UFO_KORKEUS_MIN) };
}

export function ufoSadeArpa(seed, kerta) {
  const r = mulberry32(((seed ^ 0x5ADE) + (kerta | 0) * 0x9e3779b9) >>> 0);
  return r() < SADE_TN;
}

export class Ufo {
  constructor({ x = 0, z = 0, y = 55, seed = 1 } = {}) {
    this.kind = 'ufo';
    this.seed = seed >>> 0;
    this.rand = mulberry32((seed ^ 0xA11) >>> 0);
    this.x = x; this.z = z; this.y = y;
    this.heading = this.rand() * 6.283185307;
    this.vaihe = 'lento';
    this.ajastin = 100 + this.rand() * 80;
    this.kerta = 0;
    this.kohde = null;
    this.alienX = x; this.alienZ = z;
    this.ulkona = false;
    this.sade = null;
    this.nosto = 0;
    this.puheT = 4;
  }
  _aukea(aukea) {
    for (let i = 0; i < 24; i++) {
      const a = this.rand() * 6.283185307, d = 40 + this.rand() * 180;
      const x = this.x + Math.cos(a) * d, z = this.z + Math.sin(a) * d;
      if (!aukea || aukea(x, z)) return { x, z };
    }
    return { x: this.x, z: this.z };
  }
  _janis(janikset) {
    let best = null, bd = 55;
    for (let i = 0; i < (janikset || []).length; i++) {
      const h = janikset[i];
      if (!h || !h.alive || h.sade || h.laji === 'kettu') continue;
      const d = Math.hypot(h.x - this.x, h.z - this.z);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  update(dt, { aukea, korkeus = () => 0, janikset = [], ok = () => true, vieras = false } = {}) {
    if (vieras) return;
    const maa = () => (korkeus(this.x, this.z) || 0);
    if (this.vaihe === 'lento') {
      this.ulkona = false; this.sade = null; this.nosto = 0;
      this.heading += (this.rand() - 0.5) * dt * 0.15;
      const nx = this.x + Math.cos(this.heading) * 3.2 * dt, nz = this.z + Math.sin(this.heading) * 3.2 * dt;
      if (!ok || ok(nx, nz)) { this.x = nx; this.z = nz; }
      else this.heading += 1.2;
      const tavo = UFO_KORKEUS_MIN + (0.5 + 0.5 * Math.sin(this.ajastin * 0.02)) * (UFO_KORKEUS_MAX - UFO_KORKEUS_MIN);
      this.y += (tavo - this.y) * Math.min(1, dt * 0.15);
      this.ajastin -= dt;
      if (this.ajastin > 0) return;
      this.kerta++;
      const i = this._janis(janikset);
      if (ufoSadeArpa(this.seed, this.kerta) && i != null) {
        this.vaihe = 'sade'; this.sade = i; this.nosto = 0; this.ajastin = 4.2; return;
      }
      this.kohde = this._aukea(aukea); this.vaihe = 'lasku'; this.ajastin = 0;
      return;
    }
    if (this.vaihe === 'lasku' || this.vaihe === 'nousu') {
      const alas = this.vaihe === 'lasku';
      const tx = alas ? this.kohde.x : this.x, tz = alas ? this.kohde.z : this.z;
      if (alas) {
        const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
        if (d > 1.5) { this.x += dx / d * 8 * dt; this.z += dz / d * 8 * dt; }
      }
      const tavoY = alas ? maa() + UFO_LEIJUNTA : Math.max(this.y, UFO_KORKEUS_MIN + 10);
      this.y += (tavoY - this.y) * Math.min(1, dt * (alas ? 0.6 : 0.45));
      const perilla = alas ? Math.hypot(this.x - tx, this.z - tz) < 3 && Math.abs(this.y - tavoY) < 1.2 : this.y > UFO_KORKEUS_MIN + 6;
      if (perilla) {
        if (alas) { this.vaihe = 'keiju'; this.ajastin = 16; this.ulkona = true; this.alienX = this.x + 3.2; this.alienZ = this.z; }
        else { this.vaihe = 'lento'; this.ajastin = 130 + this.rand() * 70; this.ulkona = false; }
      }
      return;
    }
    if (this.vaihe === 'keiju') {
      this.y += (maa() + UFO_LEIJUNTA - this.y) * Math.min(1, dt * 0.8);
      this.ajastin -= dt;
      const koti = this.ajastin < 5;
      const tx = koti ? this.x : this.x + Math.cos(this.ajastin * 0.45) * 6;
      const tz = koti ? this.z : this.z + Math.sin(this.ajastin * 0.45) * 6;
      const dx = tx - this.alienX, dz = tz - this.alienZ, d = Math.hypot(dx, dz) || 1;
      this.alienX += dx / d * Math.min(d, 0.9 * dt * (koti ? 1.4 : 1));
      this.alienZ += dz / d * Math.min(d, 0.9 * dt * (koti ? 1.4 : 1));
      this.ulkona = true;
      if (this.ajastin <= 0 && d < 1.4) { this.ulkona = false; this.vaihe = 'nousu'; }
      return;
    }
    if (this.vaihe === 'sade') {
      this.nosto = Math.min(1, this.nosto + dt / 4.2);
      this.ajastin -= dt;
      const h = janikset[this.sade];
      if (h && h.alive && !h.sade) h.nosto = this.nosto;
      if (this.ajastin <= 0) {
        if (h && h.alive) { h.sade = true; h.alive = false; h.held = true; h.nosto = 1; }
        this.sade = null; this.nosto = 0; this.vaihe = 'lento'; this.ajastin = 130 + this.rand() * 70;
      }
    }
  }
}
