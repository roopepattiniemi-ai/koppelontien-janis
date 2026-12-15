#!/usr/bin/env python3
"""Hirvisonni nodeiksi, sama sopimus ja solmut kuin kauris.glb / peura.glb (generoi_kauris.py, generoi_elaimet.py):
metrit, +Y ylös, edessä +Z, origo maassa, COLOR_0, tasasävytys, ei luurankoa; jokainen node = oma mesh pivotin suhteen.
Solmut: runko, kaula, paa, korva_v, korva_o, jalka_ev, jalka_eo, jalka_tv, jalka_to, hanta (järjestys = peura/kauris).
Säkäkorkeus ~1,9 m, pitkät jalat, kyttyräinen säkä, roikkuva turpa, kaulaparta, lapiosarvet.
Lisäksi upotetut node-animaatiot: 'idle' ja 'kavely' (sama askelkuvio kuin v09.js animQuad-kävely).
Aja: python3 generoi_hirvi.py -> hirvi.glb (tässä kansiossa) + elaimet_esikatselu.png (kauris, metso istuva + lento, hirvi)"""
import os, sys, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..")))
from generoi_elaimet import ell, box, C, legs4, write, peura, OUT, BK, WH
from generoi_metso import add_animations, posed, qx, metso, flight_pose
from generoi_kauris import kauris

MO = C("#3E3028"); MOD = C("#2C221C"); MOL = C("#5A4838"); LEGL = C("#A39888"); AN = C("#C2B497"); NOSE = C("#4A3A30")
PREV = os.path.join(OUT, "elaimet_esikatselu.png")

def hirvi():
    L = [(ell((0, 1.42, -.05), (.34, .40, .82), MO, 8, 4), "runko"),
         (ell((0, 1.60, .40), (.29, .32, .40), MOD, 8, 4), "runko"),       # kyttyräinen säkä (huippu ~1,92)
         (ell((0, 1.47, -.62), (.30, .33, .32), MO, 7, 4), "runko"),        # lautaset
         (ell((0, 1.12, .05), (.24, .10, .55), MOL, 6, 2), "runko"),        # vatsa
         (ell((0, 1.55, .86), (.16, .28, .22), MOD, 6, 3, rx=50), "kaula"),
         (ell((0, 1.32, 1.00), (.04, .17, .05), MOD, 4, 3, rx=-8), "kaula"),  # kaulaparta (kello)
         (ell((0, 1.62, 1.20), (.12, .15, .30), MO, 7, 4, rx=28), "paa"),    # pitkä pää
         (ell((0, 1.44, 1.42), (.12, .13, .15), NOSE, 6, 4), "paa"),          # roikkuva turpa
         (ell((0, 1.36, 1.40), (.08, .05, .10), NOSE, 5, 2), "paa")]          # alahuuli
    for s, sv in ((1, "v"), (-1, "o")):
        L.append((box((s * .07 - .012, 1.40, 1.52), (s * .07 + .012, 1.44, 1.545), BK), "paa"))  # sieraimet
        L.append((box((s * .115 - .008, 1.68, 1.18), (s * .115 + .008, 1.70, 1.20), BK), "paa"))   # silmä
        L.append((ell((s * .19, 1.80, 1.04), (.10, .035, .025), MO, 4, 3, rz=s * 25), "korva_" + sv))
        # lapiosarvet: tyvi + lapio + piikit + kulmahaara
        L.append((box((s * .09 - .025, 1.78, 1.02), (s * .09 + .025, 1.88, 1.07), AN, rz=-s * 40), "paa"))
        L.append((box((s * .22 - .02, 1.86, 1.00), (s * .22 + .02, 1.90, 1.08), AN, rz=s * 10), "paa"))
        L.append((ell((s * .48, 1.98, .98), (.26, .035, .17), AN, 8, 3, rz=s * 22, ry=-s * 8), "paa"))
        L.append((ell((s * .32, 1.92, 1.16), (.11, .03, .08), AN, 6, 2, rz=s * 15, ry=s * 25), "paa"))  # etulapio
        for k in range(6):
            a = math.radians(-60 + k * 24)
            px, pz = .48 + math.cos(a) * .22, .98 + math.sin(a) * .16
            py = 1.98 + (px - .48) * math.tan(math.radians(22))
            L.append((box((s * px - .015, py, pz - .015), (s * px + .015, py + .13, pz + .015), AN, rz=-s * 20), "paa"))
    # pitkät jalat: vaalea sääri + tumma reisi samaan nodeen
    legs4(L, .24, .60, -.62, 1.28, LEGL, rx=.055, rz=.065, seg=5, ring=3)
    for s, sv in ((1, "v"), (-1, "o")):
        L.append((ell((s * .24, 1.10, .60), (.09, .26, .14), MO, 6, 3), "jalka_e" + sv))
        L.append((ell((s * .24, 1.12, -.64), (.10, .28, .17), MO, 6, 3), "jalka_t" + sv))
        for z, e in ((.60, "e"), (-.62, "t")):
            L.append((box((s * .24 - .05, 0, z - .045), (s * .24 + .05, .09, z + .07), BK), f"jalka_{e}{sv}"))
    L.append((ell((0, 1.60, -.94), (.06, .08, .04), MO, 4, 3, rx=-20), "hanta"))
    N = {"runko": (None, (0, 0, 0)), "kaula": ("runko", (0, 1.70, .62)), "paa": ("kaula", (0, 1.74, 1.02)),
         "korva_v": ("paa", (.12, 1.80, 1.04)), "korva_o": ("paa", (-.12, 1.80, 1.04)),
         "jalka_ev": ("runko", (.24, 1.28, .60)), "jalka_eo": ("runko", (-.24, 1.28, .60)),
         "jalka_tv": ("runko", (.24, 1.30, -.62)), "jalka_to": ("runko", (-.24, 1.30, -.62)),
         "hanta": ("runko", (0, 1.66, -.92))}
    assert list(N) == list(peura()[1]), "solmujärjestys poikkeaa peurasta/kauriista"
    return L, N

def hirvi_anims():
    out = {}
    T = 3.0; ts = np.linspace(0, T, 25); w = 2 * math.pi / T
    out["idle"] = (ts, {"paa": [qx(0.08 * math.sin(w * t)) for t in ts], "hanta": [qx(0.05 * math.sin(2 * w * t)) for t in ts],
                        "korva_v": [qx(0.15 * max(0, math.sin(2 * w * t))) for t in ts], "korva_o": [qx(0.0) for t in ts]})
    T = 1.4; ts = np.linspace(0, T, 17); w = 2 * math.pi / T; a = 0.28
    s = [math.sin(w * t) for t in ts]; c = [math.sin(w * t + math.pi) for t in ts]
    # animQuad-kävely: ev & to samassa vaiheessa, eo & tv vastavaiheessa
    out["kavely"] = (ts, {"jalka_ev": [qx(v * a) for v in s], "jalka_to": [qx(v * a) for v in s],
                          "jalka_eo": [qx(v * a) for v in c], "jalka_tv": [qx(v * a) for v in c],
                          "paa": [qx(0.05 * math.sin(2 * w * t)) for t in ts], "kaula": [qx(0.03 * math.sin(2 * w * t)) for t in ts],
                          "hanta": [qx(0.1 * v) for v in s]})
    return out

def render(t, c, yaw, s, W, H, ground=30, elev=0.0):
    from PIL import Image, ImageDraw
    a = math.radians(yaw); R = np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]])
    e = math.radians(elev); Rx = np.array([[1, 0, 0], [0, math.cos(e), -math.sin(e)], [0, math.sin(e), math.cos(e)]])
    p = t @ R.T @ Rx.T; im = Image.new("RGB", (W, H), (236, 236, 230)); d = ImageDraw.Draw(im)
    n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    lv = np.array([.5, .7, .5]); lv /= np.linalg.norm(lv)
    cx = W / 2 - (p[..., 0].max() + p[..., 0].min()) / 2 * s
    for i in np.argsort(-p[..., 2].mean(1)):
        k = .5 + .5 * abs(n[i] @ lv); col = tuple(int(min(255, v * k)) for v in c[i])
        d.polygon([(cx + q[0] * s, H - ground - q[1] * s) for q in p[i]], fill=col)
    return im

if __name__ == "__main__":
    from PIL import Image, ImageDraw
    L, N = hirvi(); th, ch = write("hirvi", L, N); add_animations("hirvi", hirvi_anims())
    kt, kc = posed(*kauris(True), {})
    mL, mN = metso(); ms, msc = posed(mL, mN, {}); mf, mfc = posed(mL, mN, flight_pose(0.25))
    mf = mf + np.array([0, 0.9, 0])                       # lentoasento ilmaan (0,9 m maasta)
    S = 220; H = 560; yaw = -70                          # sama mittakaava kaikille: 1 m = 220 px
    tiles = [(kt, kc, 420, 0), (ms, msc, 300, 0), (mf, mfc, 360, 55), (th, ch, 720, 0)]   # lentoasento hieman yläviistosta
    out = Image.new("RGB", (sum(tl[2] for tl in tiles), H), (236, 236, 230)); x = 0
    for t, c, w, el in tiles:
        out.paste(render(t, np.array(c), yaw if not el else -35, S, w, H, elev=el), (x, 0)); x += w
    d = ImageDraw.Draw(out); gy = H - 30
    d.line([(0, gy), (out.width, gy)], fill=(150, 150, 140), width=2)
    for m in range(0, 3):                                  # metriasteikko vasempaan reunaan (ei tekstiä)
        d.line([(6, gy - m * S), (22, gy - m * S)], fill=(90, 90, 90), width=2)
    d.line([(14, gy), (14, gy - 2 * S)], fill=(90, 90, 90), width=1)
    for xx in range(0, out.width, S // 2): d.line([(xx, gy), (xx, gy + 6)], fill=(120, 120, 110))
    out.save(PREV); print(PREV, out.size)
