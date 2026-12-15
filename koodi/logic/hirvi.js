// Hirvi vaeltaa hitaasti ja ylittää joskus Koppelontien. Ei ole riistaa.
// Irti oleva koira voi lähteä hirven perään ~40 m sisältä. Takaisin, kun pelaaja on ~30 m
// päässä tai kutsuu "tänne" komentokuuluvuuden (GPS-hukka, 150 m) sisältä.
import { mulberry32 } from './rng.js';
import { turnBack } from './bounds.js';

export const HIRVI_AJO_M = 40;
export const HIRVI_PALUU_M = 30;
export const HIRVI_KUULU = 150;
export const HIRVI_TN = 0.35;
export const HIRVI_ESTE = 2.8;

export function hirviLahin(koira, hirvet, max = HIRVI_AJO_M) {
  let best = null, bd = max;
  for (const h of hirvet || []) {
    if (!h || h.alive === false) continue;
    const d = Math.hypot(h.x - koira.x, h.z - koira.z);
    if (d <= bd) { bd = d; best = h; }
  }
  return best ? { hirvi: best, etaisyys: bd } : null;
}

export function hirviAjoAlkaa({ irti, etaisyys, arpa, tn = HIRVI_TN } = {}) {
  if (!irti) return false;
  if (!(etaisyys <= HIRVI_AJO_M)) return false;
  return arpa < tn;
}

// 'lahella' = pelaaja ~30 m sisällä, 'tanne' = kuuluvuuden sisällä huudettu tänne, muuten null.
export function hirviAjoLoppuu({ etaisyysKoiraan, komento, kuuluvuus } = {}) {
  if (etaisyysKoiraan <= HIRVI_PALUU_M) return 'lahella';
  if (komento === 'tanne' && kuuluvuus <= HIRVI_KUULU) return 'tanne';
  return null;
}

export function hirviEsta(x, z, lista, r = HIRVI_ESTE) {
  if (!lista) return false;
  for (const h of lista) {
    if (!h || h.kind !== 'hirvi' || h.alive === false) continue;
    if (Math.hypot(h.x - x, h.z - z) < r) return true;
  }
  return false;
}

// Piste tien toisella puolella, jotta reitti ylittää tien.
export function tienYlitys(x, z, pts, rand) {
  if (!pts || pts.length < 2 || typeof rand !== 'function') return null;
  let best = null, bd = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / L2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; best = { px, pz, dx, dz, L: Math.sqrt(L2) }; }
  }
  if (!best || best.L < 0.5) return null;
  const nx = -best.dz / best.L, nz = best.dx / best.L;
  const side = (x - best.px) * nx + (z - best.pz) * nz >= 0 ? -1 : 1;
  const yli = 8 + rand() * 14;
  const pitkin = (rand() - 0.5) * 24;
  return {
    x: best.px + best.dx / best.L * pitkin + nx * side * yli,
    z: best.pz + best.dz / best.L * pitkin + nz * side * yli,
  };
}

export class Hirvi {
  constructor({ x = 0, z = 0, seed = 1 } = {}) {
    this.kind = 'hirvi';
    this.rand = mulberry32(seed);
    this.x = x; this.z = z; this.home = { x, z };
    this.heading = this.rand() * 6.28;
    this.state = 'vaeltaa';
    this.t = 0; this.speed = 0; this.alive = true;
    this.pause = 2 + this.rand() * 4;
    this.trail = [];
    this.kohde = null;
    this.sndT = 8 + this.rand() * 20;
  }
  update(dt, { ok = () => true, vieras = false, tiePts = null } = {}) {
    if (vieras || !this.alive) return;
    this.t += dt;
    if (this.kohde) {
      const dx = this.kohde.x - this.x, dz = this.kohde.z - this.z, d = Math.hypot(dx, dz);
      if (d < 2.5) { this.kohde = null; this.pause = 4 + this.rand() * 6; this.speed = 0; }
      else { this.heading = Math.atan2(dz, dx); this.speed = 0.72; }
    } else if (this.pause > 0) {
      this.pause -= dt; this.speed = 0;
    } else {
      this.speed = 0.5;
      this.heading += (this.rand() - 0.5) * dt * 0.55;
      const hd = Math.hypot(this.x - this.home.x, this.z - this.home.z);
      if (hd > 110) this.heading = Math.atan2(this.home.z - this.z, this.home.x - this.x);
      if (tiePts && this.rand() < dt * 0.02) {
        const p = tienYlitys(this.x, this.z, tiePts, this.rand);
        if (p && Math.hypot(p.x - this.x, p.z - this.z) < 160) this.kohde = p;
      }
      if (this.rand() < dt * 0.07) this.pause = 3 + this.rand() * 7;
    }
    if (this.speed > 0) {
      this.heading = turnBack(this.x, this.z, this.heading);
      const nx = this.x + Math.cos(this.heading) * this.speed * dt;
      const nz = this.z + Math.sin(this.heading) * this.speed * dt;
      if (ok(nx, nz)) { this.x = nx; this.z = nz; }
      else { this.heading += 1.4; this.kohde = null; }
    }
  }
}
