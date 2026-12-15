import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kelpoVuorokausi, vuorokausiKayttoon, revontuletPaalla, VUOROKAUSI_OLETUS } from '../logic/vuorokausi.js';
import { lataaAsetukset, talletaAsetukset, oletusAsetukset } from '../logic/asetukset.js';
import { metsoPyrahtaa, METSO_FLUSH } from '../logic/metso.js';
import { hirviAjoAlkaa, hirviAjoLoppuu, hirviEsta, HIRVI_AJO_M, HIRVI_PALUU_M, HIRVI_KUULU } from '../logic/hirvi.js';
import { Dog, D, HEAR_CMD } from '../logic/dog.js';
import { gpsTapahtuma } from '../logic/gps.js';
import { sarviAsetus, sarviSiementa } from '../logic/sarvet.js';
import { kuulokeTila, KUULOKE_DB, KUULOKE_KERROIN } from '../logic/kuulokkeet.js';

let n = 0;
const t = (name, f) => { f(); n++; console.log('ok', name); };

t('vuorokausi: oletus päivä, muistetaan, isännän valinta voittaa', () => {
  assert.equal(VUOROKAUSI_OLETUS, 'paiva');
  assert.equal(kelpoVuorokausi('ilta'), 'ilta');
  assert.equal(kelpoVuorokausi('kuutamo'), 'kuutamo');
  assert.equal(kelpoVuorokausi('yo'), 'paiva');
  assert.equal(oletusAsetukset().vuorokausi, 'paiva');
  const mem = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); } };
  assert.equal(lataaAsetukset(mem).vuorokausi, 'paiva');
  const p = talletaAsetukset(mem, { vuorokausi: 'kuutamo', yleinen: 0.5 });
  assert.equal(p.vuorokausi, 'kuutamo');
  assert.equal(lataaAsetukset(mem).vuorokausi, 'kuutamo');
  assert.equal(talletaAsetukset(mem, { vuorokausi: 'keskiyö' }).vuorokausi, 'paiva');
  assert.equal(vuorokausiKayttoon({ oma: 'paiva', isanta: 'ilta', moninpeli: true }), 'ilta');
  assert.equal(vuorokausiKayttoon({ oma: 'kuutamo', isanta: 'paiva', moninpeli: true }), 'paiva');
  assert.equal(vuorokausiKayttoon({ oma: 'ilta', isanta: 'kuutamo', moninpeli: false }), 'ilta');
  assert.equal(vuorokausiKayttoon({ oma: 'ilta', moninpeli: true }), 'ilta');
});

t('revontulet: sama siemen sama tulos, noin puolet jahdeista', () => {
  assert.equal(revontuletPaalla(1), revontuletPaalla(1));
  assert.equal(revontuletPaalla(99), revontuletPaalla(99));
  let eri = false;
  const a = revontuletPaalla(1);
  for (let s = 2; s < 40 && !eri; s++) if (revontuletPaalla(s) !== a) eri = true;
  assert.ok(eri, 'siemen muuttaa tulosta');
  let on = 0;
  for (let s = 0; s < 200; s++) if (revontuletPaalla(s)) on++;
  assert.ok(on > 70 && on < 130, 'osuus ' + on);
});

t('metso pyrähtää noin 15 m pelaajasta tai koirasta', () => {
  assert.equal(METSO_FLUSH, 15);
  const b = { x: 0, z: 0, state: 'istuu', alive: true };
  assert.equal(metsoPyrahtaa(b, [{ x: 15, z: 0 }]), true);
  assert.equal(metsoPyrahtaa(b, [{ x: 15.2, z: 0 }]), false);
  assert.equal(metsoPyrahtaa(b, [null, { x: 0, z: 14 }]), true);
  assert.equal(metsoPyrahtaa(b, [{ x: 40, z: 0 }, { x: 3, z: 4 }]), true);
  b.state = 'lentaa';
  assert.equal(metsoPyrahtaa(b, [{ x: 1, z: 0 }]), false);
  b.state = 'istuu'; b.alive = false;
  assert.equal(metsoPyrahtaa(b, [{ x: 1, z: 0 }]), false);
});

t('hirvi-ajo alkaa irti narusta 40 m sisällä ja päättyy 30 m tai tänne', () => {
  assert.equal(HIRVI_AJO_M, 40);
  assert.equal(HIRVI_PALUU_M, 30);
  assert.equal(HIRVI_KUULU, HEAR_CMD);
  assert.equal(hirviAjoAlkaa({ irti: false, etaisyys: 10, arpa: 0 }), false);
  assert.equal(hirviAjoAlkaa({ irti: true, etaisyys: 40.5, arpa: 0 }), false);
  assert.equal(hirviAjoAlkaa({ irti: true, etaisyys: 40, arpa: 0.9 }), false);
  assert.equal(hirviAjoAlkaa({ irti: true, etaisyys: 40, arpa: 0 }), true);
  assert.equal(hirviAjoLoppuu({ etaisyysKoiraan: 30, komento: 'etsi', kuuluvuus: 30 }), 'lahella');
  assert.equal(hirviAjoLoppuu({ etaisyysKoiraan: 31, komento: 'tanne', kuuluvuus: 31 }), 'tanne');
  assert.equal(hirviAjoLoppuu({ etaisyysKoiraan: 150, komento: 'tanne', kuuluvuus: 150 }), 'tanne');
  assert.equal(hirviAjoLoppuu({ etaisyysKoiraan: 151, komento: 'tanne', kuuluvuus: 151 }), null);
  assert.equal(hirviAjoLoppuu({ etaisyysKoiraan: 80, komento: 'etsi', kuuluvuus: 80 }), null);
  assert.equal(gpsTapahtuma(null, 'hirvi').teksti, 'Koira hirven perässä');
  const hirvi = { kind: 'hirvi', x: 10, z: 0, alive: true };
  assert.equal(hirviEsta(12, 0, [hirvi]), true);
  assert.equal(hirviEsta(14, 0, [hirvi]), false);
  const g = new Dog({ x: 0, z: 0, seed: 1 });
  g.state = D.HAKU; g.rand = () => 0;
  g.update(0.1, { player: { x: 200, z: 0 }, hares: [], hirvet: [{ x: 20, z: 0, alive: true }] });
  assert.equal(g.state, D.HIRVI);
  g.update(0.1, { player: { x: g.x, z: g.z }, hares: [], hirvet: [g.hirvi] });
  assert.notEqual(g.state, D.HIRVI);
  const g2 = new Dog({ x: 0, z: 0, seed: 2 });
  g2.state = D.HIRVI; g2.hirvi = { x: 5, z: 0, alive: true };
  assert.equal(g2.command('etsi', { x: 80, z: 0 }).ok, false);
  assert.equal(g2.state, D.HIRVI);
  assert.equal(g2.command('tanne', { x: 80, z: 0 }).ok, true);
  assert.equal(g2.state, D.TANNE);
  assert.equal(g2.command('tanne', { x: 200, z: 0 }).ok, false);
  const naru = new Dog({ x: 0, z: 0, leashed: true, seed: 3 });
  naru.rand = () => 0;
  naru.update(0.2, { player: { x: 1, z: 0 }, hares: [], hirvet: [{ x: 8, z: 0, alive: true }] });
  assert.equal(naru.state, D.NARUSSA);
  const ei = new Dog({ x: 0, z: 0, seed: 4 });
  ei.state = D.HAKU; ei.rand = () => 0.95;
  ei.update(0.1, { player: { x: 300, z: 0 }, hares: [], hirvet: [{ x: 15, z: 0, alive: true }] });
  assert.equal(ei.state, D.HAKU);
});

t('sarvet: sama siemen sama kokoonpano, eri siemen eri', () => {
  const a = sarviAsetus('hirvi', 1);
  assert.deepEqual(sarviAsetus('hirvi', 1), a);
  assert.deepEqual(sarviAsetus('hirvi', sarviSiementa(99, 1)), sarviAsetus('hirvi', sarviSiementa(99, 1)));
  assert.equal(sarviSiementa(10, 3), sarviSiementa(10, 3));
  assert.notEqual(sarviSiementa(10, 3), sarviSiementa(11, 3));
  assert.notEqual(sarviSiementa(10, 3), sarviSiementa(10, 4));
  let eriH = false, eriK = false;
  for (let s = 2; s < 40; s++) {
    assert.deepEqual(sarviAsetus('hirvi', s), sarviAsetus('hirvi', s));
    assert.deepEqual(sarviAsetus('kauris', s), sarviAsetus('kauris', s));
    if (JSON.stringify(sarviAsetus('hirvi', s)) !== JSON.stringify(a)) eriH = true;
    if (JSON.stringify(sarviAsetus('kauris', s)) !== JSON.stringify(sarviAsetus('kauris', 1))) eriK = true;
  }
  assert.ok(eriH, 'hirven sarvet eivät vaihdu');
  assert.ok(eriK, 'kauriin sarvet eivät vaihdu');
  assert.ok(a.piikit.length >= 3 && a.piikit.length <= 6, 'piikkejä ' + a.piikit.length);
  assert.match(a.pohja, /^hirvi_lapio_/);
  const k = sarviAsetus('kauris', 5);
  assert.match(k.pohja, /^kauris_runko_/);
  assert.ok(k.piikit.length <= 2);
  assert.notEqual(a.laji, k.laji);
});

t('kuulokkeet: vain jalkaisin, autoon noustessa pois', () => {
  assert.equal(kuulokeTila(false, { jalassa: true, vaihda: true }), true);
  assert.equal(kuulokeTila(true, { jalassa: true, vaihda: true }), false);
  assert.equal(kuulokeTila(true, { jalassa: true }), true);
  assert.equal(kuulokeTila(false, { jalassa: false, vaihda: true }), false);
  assert.equal(kuulokeTila(true, { jalassa: false }), false);
  assert.equal(kuulokeTila(true, { jalassa: true, autoon: true }), false);
  assert.equal(kuulokeTila(true, { jalassa: false, autoon: true, vaihda: true }), false);
  assert.equal(KUULOKE_DB, -4);
  assert.ok(Math.abs(KUULOKE_KERROIN - 10 ** (-4 / 20)) < 1e-9);
  const src = fs.readFileSync(new URL('../public/main.js', import.meta.url), 'utf8');
  assert.match(src, /e\.code==='KeyO'/);
  assert.match(src, /e\.code==='KeyL'/);
  assert.match(src, /e\.code==='KeyH'/);
  assert.match(src, /kuulokeTila\(kuulokkeet,\{jalassa:false,autoon:true\}\)/);
});

console.log(n + ' tests');
