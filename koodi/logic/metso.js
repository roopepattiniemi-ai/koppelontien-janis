// Metso on riistaa. Pelaaja tai koira noin 15 m päässä pudottaa sen lentoon.
// Kivääri ja haulikko kaatavat sen maassa ja lennossa.
export const METSO_FLUSH = 15;

export function metsoPyrahtaa(lintu, uhkat, raja = METSO_FLUSH) {
  if (!lintu || lintu.alive === false || lintu.state === 'lentaa') return false;
  const r = raja > 0 ? raja : METSO_FLUSH;
  for (const p of uhkat || []) {
    if (!p) continue;
    if (Math.hypot((p.x || 0) - lintu.x, (p.z || 0) - lintu.z) <= r) return true;
  }
  return false;
}
