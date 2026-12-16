import assert from 'node:assert/strict';
import { PELLETS } from '../logic/shot.js';
import { Lumihirvio, lumihirvioOsuma, lumihirvioPaikka, taysiPaa, syontiLoppu, OTSIKKO_KAATO, OTSIKKO_SYONTI, SYONTI_NAPIT, YETI_MAARA, AJO_LUOVUTUS_S, AJO_KARKI_M } from '../logic/lumihirvio.js';
import { Ufo, ufoAlku, ufoSadeArpa, UFO_MAARA, SADE_TN } from '../logic/ufo.js';
import { Hirvi, HIRVI_PELKO, HIRVI_KATSO, HIRVI_LAUKAUS } from '../logic/hirvi.js';
import { judgeShot } from '../logic/rules.js';
import { PISTE, yhteenveto } from '../logic/lopetus.js';
import { lisaa, lataa } from '../logic/paivakirja.js';

let n = 0;
const t = (name, f) => { f(); n++; console.log('ok', name); };
const world = { isForest: () => true, inBounds: () => true, cabin: { x: 0, z: 0 } };

t('lumihirviö: haulikko kaksi täyttä pään osumaa, vartalo vain suututtaa', () => {
  assert.equal(taysiPaa(13), true);
  assert.equal(taysiPaa(12), false);
  assert.ok(13 > PELLETS * 0.5 && 12 <= PELLETS * 0.5);
  const y = new Lumihirvio({ x: 0, z: 0, seed: 1 });
  let r = y.osuma('haulikko', 13, 0, 'h');
  assert.equal(r.kuoli, false);
  assert.equal(r.vihainen, true);
  assert.equal(y.paaLaukaukset, 1);
  assert.equal(y.tila, 'karjaisu');
  assert.equal(y.elossa, true);
  r = y.osuma('haulikko', 20, 4, 'h');
  assert.equal(r.kuoli, true);
  assert.equal(y.elossa, false);
  assert.equal(y.tila, 'kuollut');
  assert.equal(y.clip, 'kuolema');
  const b = new Lumihirvio({ x: 0, z: 0, seed: 2 });
  b.osuma('haulikko', 0, 25, 'h');
  b.osuma('haulikko', 4, 18, 'h');
  b.osuma('haulikko', 12, 10, 'h');
  assert.equal(b.elossa, true);
  assert.equal(b.paaLaukaukset, 0);
  assert.equal(b.ruumisLaukaukset, 0);
  assert.equal(b.tila, 'karjaisu');
  assert.equal(OTSIKKO_KAATO, 'Kollinmäen metsästäjä kaatoi lumihirviön');
});

t('lumihirviö: kivääri yksi päähän tai kolme vartaloon', () => {
  const paa = new Lumihirvio({ x: 0, z: 0, seed: 3 });
  assert.equal(paa.osuma('kivaari', 1, 0, 'v').kuoli, true);
  assert.equal(paa.elossa, false);
  const ru = new Lumihirvio({ x: 0, z: 0, seed: 4 });
  assert.equal(ru.osuma('kivaari', 0, 1, 'h').kuoli, false);
  assert.equal(ru.tila, 'karjaisu');
  assert.equal(ru.osuma('kivaari', 0, 1, 'h').kuoli, false);
  assert.equal(ru.ruumisLaukaukset, 2);
  assert.equal(ru.osuma('kivaari', 0, 1, 'h').kuoli, true);
  assert.equal(ru.ruumisLaukaukset, 3);
  assert.equal(ru.elossa, false);
  const ohitus = lumihirvioOsuma({ elossa: true, paaLaukaukset: 0, ruumisLaukaukset: 0 }, { ase: 'haulikko', paa: 0, ruumis: 0 });
  assert.equal(ohitus.vihainen, false);
});

t('lumihirviö luovuttaa autossa 60 s tai yli 150 m, jalan syö', () => {
  const auto = new Lumihirvio({ x: 0, z: 0, seed: 5 });
  auto.osuma('haulikko', 0, 8, 'h');
  auto.tila = 'ajo';
  for (let i = 0; i < AJO_LUOVUTUS_S; i++) auto.update(1, { pelaajat: [{ id: 'h', x: 8, z: 0, autossa: true }] });
  assert.equal(auto.tila, 'rauhallinen');
  assert.equal(auto.elossa, true);
  const kaukana = new Lumihirvio({ x: 0, z: 0, seed: 6 });
  kaukana.osuma('haulikko', 0, 8, 'h');
  kaukana.tila = 'ajo';
  kaukana.update(0.5, { pelaajat: [{ id: 'h', x: AJO_KARKI_M + 20, z: 0, autossa: true }] });
  assert.equal(kaukana.tila, 'rauhallinen');
  const syo = new Lumihirvio({ x: 0, z: 0, seed: 7 });
  syo.osuma('haulikko', 0, 3, 'v');
  syo.tila = 'ajo';
  syo.update(0.2, { pelaajat: [{ id: 'v', x: 1, z: 0, autossa: false }] });
  assert.equal(syo.tila, 'syo');
  assert.equal(syo.syoty, 'v');
  const loppu = syontiLoppu(syo);
  assert.equal(loppu.otsikko, OTSIKKO_SYONTI);
  assert.equal(loppu.otsikko, 'Lumihirviö söi metsästäjän Koppelontiellä');
  assert.deepEqual(loppu.napit, SYONTI_NAPIT);
  const jalan = new Lumihirvio({ x: 0, z: 0, seed: 8 });
  jalan.osuma('kivaari', 0, 1, 'h');
  jalan.tila = 'ajo';
  jalan.update(1, { pelaajat: [{ id: 'h', x: 400, z: 0, autossa: false }] });
  assert.equal(jalan.tila, 'ajo');
});

t('yksi lumihirviö ja yksi ufo, sama siemen sama paikka', () => {
  assert.equal(YETI_MAARA, 1);
  assert.equal(UFO_MAARA, 1);
  const a = lumihirvioPaikka(11, world), b = lumihirvioPaikka(11, world);
  assert.deepEqual(a, b);
  assert.ok(Math.hypot(a.x, a.z) > 250);
  assert.notDeepEqual(lumihirvioPaikka(12, world), a);
  const u1 = ufoAlku(11), u2 = ufoAlku(11);
  assert.deepEqual(u1, u2);
  assert.notDeepEqual(ufoAlku(12), u1);
  assert.ok(u1.y >= 40 && u1.y <= 80);
  assert.equal(ufoSadeArpa(3, 1), ufoSadeArpa(3, 1));
  let eri = false;
  for (let k = 1; k < 40 && !eri; k++) if (ufoSadeArpa(3, k) !== ufoSadeArpa(3, 1)) eri = true;
  assert.ok(eri, 'säteen arpa vaihtuu');
  let osumia = 0;
  for (let k = 1; k <= 80; k++) if (ufoSadeArpa(9, k)) osumia++;
  assert.ok(osumia > 0 && osumia < 80 * (SADE_TN + 0.2), 'säde on harvinainen, ' + osumia);
  const u = new Ufo({ ...u1, seed: 11 });
  assert.equal(u.vaihe, 'lento');
});

t('hirvi ja metso ovat saalista molemmilla aseilla, hirvi pakenee', () => {
  for (const ase of ['kivaari', 'haulikko']) {
    assert.deepEqual(judgeShot('hirvi', ase), { saalis: true, huomautus: null });
    assert.deepEqual(judgeShot('metso', ase), { saalis: true, huomautus: null });
  }
  assert.ok(PISTE.hirvi > PISTE.peura && PISTE.hirvi > PISTE.lumihirvio);
  assert.ok(PISTE.metso >= PISTE.teeri && PISTE.metso <= PISTE.teeri + 4);
  const h = new Hirvi({ x: 0, z: 0, seed: 3 });
  h.update(0.2, { threats: [{ x: 36, z: 0 }] });
  assert.equal(h.state, 'katsoo');
  assert.equal(h.speed, 0);
  h.update(2, { threats: [{ x: 36, z: 0 }] });
  assert.equal(h.state, 'pakenee');
  const x0 = h.x;
  h.update(0.4, { threats: [{ x: 36, z: 0 }] });
  assert.ok(h.x < x0, 'pakenee poispäin');
  const lahella = new Hirvi({ x: 0, z: 0, seed: 4 });
  lahella.update(0.2, { threats: [{ x: HIRVI_PELKO - 2, z: 0 }] });
  assert.equal(lahella.state, 'pakenee');
  const kaukana = new Hirvi({ x: 0, z: 0, seed: 5 });
  kaukana.update(0.3, { threats: [{ x: HIRVI_KATSO + 8, z: 0 }] });
  assert.equal(kaukana.state, 'vaeltaa');
  const ammuttu = new Hirvi({ x: 0, z: 0, seed: 6 });
  ammuttu.savyke({ x: HIRVI_LAUKAUS - 5, z: 0 });
  assert.equal(ammuttu.state, 'katsoo');
  ammuttu.savyke({ x: 8, z: 0 });
  assert.equal(ammuttu.state, 'pakenee');
  ammuttu.shoot();
  assert.equal(ammuttu.alive, false);
  assert.equal(ammuttu.state, 'kuollut');
  const y = yhteenveto({ elaimet: [{ kind: 'hirvi', alive: false, owner: 'h' }, { kind: 'metso', alive: false, owner: 'h' }] });
  assert.equal(y.pelaajat.h.hirvi, 1);
  assert.equal(y.pelaajat.h.metso, 1);
  assert.equal(y.pelaajat.h.pisteet, PISTE.hirvi + PISTE.metso);
  const mem = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); } };
  assert.equal(lisaa(mem, { laji: 'hirvi', paiva: '2026-12-16', matka: 40, osumat: 1, pisteet: PISTE.hirvi, ampuja: 'h', jahti: 't' }).laji, 'hirvi');
  assert.equal(lisaa(mem, { laji: 'metso', paiva: '2026-12-16', matka: 12, osumat: 4, pisteet: PISTE.metso, ampuja: 'h', jahti: 't' }).laji, 'metso');
  assert.equal(lataa(mem).length, 2);
});

console.log(n + ' v1.9-testiä ok');
