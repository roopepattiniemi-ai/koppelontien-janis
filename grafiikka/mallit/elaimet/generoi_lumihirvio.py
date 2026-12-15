#!/usr/bin/env python3
"""Lumihirviö (oma tulkinta laskettelupelien jetistä): valkoinen karvainen jeti, iso suu, pitkät kädet, korkeus ~2,6 m.
Sopimus kuten muilla eläimillä (generoi_elaimet.py): metrit, +Y ylös, eteen +Z, origo maassa, COLOR_0, tasasävytys,
yksi materiaali, ei luurankoa; jokainen node = oma mesh pivotinsa ympärillä.
Nodet: runko, paa, leuka (pivot leukanivelellä), kasi_v, kasi_o, jalka_v, jalka_o  (v = eläimen vasen, +X).
Pään osuma-alue = paa + leuka (omat meshinsä).
Upotetut klipit: idle, kavely, juoksu, karjaisu, syo, kuolema (rotaatio- ja runko-noden translaatiokanavat).
Aja: python3 generoi_lumihirvio.py -> lumihirvio.glb (tässä kansiossa)"""
import os, sys, math, json, struct, random
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..")))
from generoi_elaimet import ell, box, C, write, OUT, BK
from generoi_metso import qx, qy, qz, q_mul, q_mat, posed
from generoi_sarvet import cone

W1 = C("#F2F5FA"); W2 = C("#D8DFEA"); SKIN = C("#8E9FBC"); MOUTH = C("#6E1820"); TEETH = C("#FFFDF0")
CLAW = C("#3A3E48"); NOSE = C("#4A5A7A")

# ---------- yhteiset animaatioapurit (käyttää myös generoi_ufo.py) ----------
def clip(T, n, fn):
    """fn(t) -> {node: (quat, siirto_tai_None)}; palauttaa (ajat, {node: {"rotation": [...], "translation": [...]}})"""
    ts = np.linspace(0, T, n); ch = {}
    for t in ts:
        for nd, (q, off) in fn(t).items():
            d = ch.setdefault(nd, {"rotation": [], "translation": []}); d["rotation"].append(q)
            d["translation"].append(np.zeros(3) if off is None else np.array(off, float))
    for d in ch.values():
        if not np.any(np.abs(np.array(d["translation"])) > 1e-9): del d["translation"]
    return ts, ch

def add_clips(name, clips):
    """Lisää glb:hen animaatiot; translation-kanavan arvo = noden lepotranslaatio + siirto."""
    path = os.path.join(OUT, name + ".glb"); b = open(path, "rb").read()
    jl = struct.unpack("<I", b[12:16])[0]; gl = json.loads(b[20:20 + jl]); bins = bytearray(b[20 + jl + 8:])
    names = [n["name"] for n in gl["nodes"]]
    def add(arr, typ, mm=False):
        while len(bins) % 4: bins.append(0)
        d = np.asarray(arr, np.float32).tobytes()
        gl["bufferViews"].append({"buffer": 0, "byteOffset": len(bins), "byteLength": len(d)}); bins.extend(d)
        a = {"bufferView": len(gl["bufferViews"]) - 1, "componentType": 5126, "count": len(arr), "type": typ}
        if mm: a["min"] = [float(np.min(arr))]; a["max"] = [float(np.max(arr))]
        gl["accessors"].append(a); return len(gl["accessors"]) - 1
    gl["animations"] = []
    for an, (ts, ch) in clips.items():
        it = add(ts, "SCALAR", True); S = []; Cn = []
        for nd, d in ch.items():
            qs = np.array(d["rotation"], float)
            for i in range(1, len(qs)):
                if np.dot(qs[i], qs[i - 1]) < 0: qs[i] = -qs[i]
            S.append({"input": it, "output": add(qs, "VEC4"), "interpolation": "LINEAR"})
            Cn.append({"sampler": len(S) - 1, "target": {"node": names.index(nd), "path": "rotation"}})
            if "translation" in d:
                rest = np.array(gl["nodes"][names.index(nd)].get("translation", [0, 0, 0]), float)
                S.append({"input": it, "output": add(np.array(d["translation"]) + rest, "VEC3"), "interpolation": "LINEAR"})
                Cn.append({"sampler": len(S) - 1, "target": {"node": names.index(nd), "path": "translation"}})
        gl["animations"].append({"name": an, "samplers": S, "channels": Cn})
    gl["buffers"][0]["byteLength"] = len(bins)
    js = json.dumps(gl).encode(); js += b" " * ((4 - len(js) % 4) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bins)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bins), 0x004E4942) + bytes(bins))

def pose_at(clipdata, t):
    """klipin asento hetkellä t (lähin avainruutu) -> ({node: quat}, {node: siirto})"""
    ts, ch = clipdata; i = int(np.argmin(np.abs(ts - t)))
    return {nd: d["rotation"][i] for nd, d in ch.items()}, {nd: d["translation"][i] for nd, d in ch.items() if "translation" in d}

def posed_tr(L, N, rots, offs):
    t, c = posed(L, N, rots)
    if "runko" in offs: t = t + np.array(offs["runko"])
    return t, c

# ---------- karvatupsut ----------
def tufts(L, node, c, r, n, seed, length=.10, rad=.05, cols=(W1, W2), ymin=-1.0, zmin=-9.0):
    length *= .75; rad *= 1.25
    rnd = random.Random(seed); c = np.array(c, float); r = np.array(r, float); k = 0; tries = 0
    while k < n and tries < 5000:
        tries += 1
        v = np.array([rnd.gauss(0, 1) for _ in range(3)]); v /= np.linalg.norm(v)
        if v[1] < ymin or v[2] < zmin: continue
        p = c + v * r * .97; nrm = v / r; nrm /= np.linalg.norm(nrm)
        d = nrm + np.array((0, -.9, 0)); d /= np.linalg.norm(d)
        L.append((cone(p, p + d * length * rnd.uniform(.7, 1.2), rad, 0.0, cols[k % len(cols)], 3), node)); k += 1

def lumihirvio():
    L = []
    # runko: lantio, vatsa, rintakehä/hartiat
    for cc, rr, col in (((0, 1.55, 0), (.50, .60, .40), W1), ((0, 2.0, .02), (.58, .26, .38), W1),
                        ((0, 1.45, .22), (.34, .40, .22), W2), ((0, 1.02, 0), (.42, .20, .32), W1)):
        L.append((ell(cc, rr, col, 10, 5), "runko"))
    tufts(L, "runko", (0, 1.55, 0), (.50, .60, .40), 34, 1, .13, .07)
    tufts(L, "runko", (0, 2.0, .02), (.58, .26, .38), 16, 2, .11, .06, ymin=-.2)
    # pää (kallo + kasvot + ylähuuli/kuono + suun sisus + yläkulmahampaat)
    L += [(ell((0, 2.44, .05), (.30, .22, .28), W1, 10, 5), "paa"), (ell((0, 2.44, .26), (.20, .13, .07), SKIN, 8, 4), "paa"),
          (ell((0, 2.54, .26), (.23, .05, .08), W2, 8, 3), "paa"), (ell((0, 2.40, .335), (.05, .035, .04), NOSE, 6, 3), "paa"),
          (ell((0, 2.31, .18), (.27, .08, .22), W1, 10, 4), "paa"), (ell((0, 2.225, .16), (.22, .06, .18), MOUTH, 8, 3), "paa")]
    for s in (1, -1):
        L.append((box((s * .085 - .022, 2.475, .315), (s * .085 + .022, 2.505, .33), BK), "paa"))     # silmät
    for k in range(7):
        a = math.radians(-60 + k * 20); p = (math.sin(a) * .24, 2.25, .18 + math.cos(a) * .19)
        L.append((cone(p, (p[0], 2.165 if k in (1, 5) else 2.19, p[2]), .022, 0.0, TEETH, 4), "paa"))
    tufts(L, "paa", (0, 2.44, .05), (.30, .22, .28), 16, 3, .10, .05, ymin=-.1, zmin=-.9)
    L.append((cone((0, 2.62, .05), (0, 2.67, -.03), .06, 0.0, W2, 4), "paa"))                          # päälaen tupsu
    # leuka (alaleuka + alahampaat + leukaparta)
    L.append((ell((0, 2.165, .15), (.25, .07, .22), W1, 10, 4), "leuka"))
    for k in range(6):
        a = math.radians(-55 + k * 22); p = (math.sin(a) * .21, 2.20, .15 + math.cos(a) * .17)
        L.append((cone(p, (p[0], 2.255, p[2]), .018, 0.0, TEETH, 4), "leuka"))
    for k in range(5):
        x = -.16 + k * .08; L.append((cone((x, 2.12, .25 - abs(x) * .4), (x * 1.1, 2.0, .24 - abs(x) * .4), .045, 0.0, W2, 4), "leuka"))
    # kädet (pitkät, kämmen ja kynnet polven tasolla)
    for s, sv in ((1, "v"), (-1, "o")):
        nd = "kasi_" + sv
        L += [(ell((s * .70, 1.72, 0), (.16, .34, .16), W1, 8, 4), nd), (ell((s * .74, 1.12, .03), (.15, .34, .15), W2, 8, 4), nd),
              (ell((s * .75, .70, .06), (.12, .13, .10), SKIN, 7, 4), nd)]
        tufts(L, nd, (s * .70, 1.72, 0), (.16, .34, .16), 9, 10 + s, .09, .045)
        tufts(L, nd, (s * .74, 1.12, .03), (.15, .34, .15), 8, 20 + s, .09, .045, cols=(W2, W1))
        for k in range(3):
            x = s * .75 + (k - 1) * .06; L.append((cone((x, .60, .10), (x, .50, .16), .022, 0.0, CLAW, 4), nd))
        nd = "jalka_" + sv
        L += [(ell((s * .27, .72, 0), (.19, .28, .20), W1, 8, 4), nd), (ell((s * .27, .32, .02), (.16, .30, .17), W2, 8, 4), nd),
              (ell((s * .27, .07, .10), (.15, .07, .24), SKIN, 8, 3), nd)]
        tufts(L, nd, (s * .27, .72, 0), (.19, .28, .20), 8, 30 + s, .09, .05)
        tufts(L, nd, (s * .27, .36, .02), (.16, .26, .17), 7, 40 + s, .08, .05, cols=(W2, W1), ymin=-.3)
        for k in range(3):
            x = s * .27 + (k - 1) * .07; L.append((cone((x, .05, .30), (x, .02, .40), .025, 0.0, CLAW, 4), nd))
    N = {"runko": (None, (0, 0, 0)), "paa": ("runko", (0, 2.15, .02)), "leuka": ("paa", (0, 2.27, -.04)),
         "kasi_v": ("runko", (.60, 2.02, 0)), "kasi_o": ("runko", (-.60, 2.02, 0)),
         "jalka_v": ("runko", (.27, .98, 0)), "jalka_o": ("runko", (-.27, .98, 0))}
    return L, N

# ---------- klipit ----------
NODES = ["runko", "paa", "leuka", "kasi_v", "kasi_o", "jalka_v", "jalka_o"]
I = np.array((0, 0, 0, 1.0))
def base(): return {n: [I, None] for n in NODES}
def fin(d): return {k: (v[0], v[1]) for k, v in d.items()}
def arm(rx, rz, s): return q_mul(qz(s * rz), qx(rx))
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)

def lumihirvio_clips():
    out = {}
    def idle(t):
        w = 2 * math.pi * t / 3.0; d = base()
        d["runko"][0] = qx(.025 * math.sin(w)); d["paa"][0] = q_mul(qy(.30 * math.sin(w)), qx(-.04 * math.sin(2 * w)))
        d["leuka"][0] = qx(.06 + .05 * max(0, math.sin(2 * w)))
        d["kasi_v"][0] = arm(.06 * math.sin(w), .05, 1); d["kasi_o"][0] = arm(-.06 * math.sin(w), .05, -1)
        return fin(d)
    out["idle"] = clip(3.0, 31, idle)
    def walk(T, la, aa, lean, bob, sway):
        def f(t):
            w = 2 * math.pi * t / T; s = math.sin(w); d = base()
            d["jalka_v"][0] = qx(la * s); d["jalka_o"][0] = qx(-la * s)
            d["kasi_v"][0] = arm(-aa * s - lean * .6, .06, 1); d["kasi_o"][0] = arm(aa * s - lean * .6, .06, -1)
            d["runko"] = [q_mul(qz(sway * s), qx(lean)), (0, bob * abs(math.cos(w)) - bob * .5, 0)]
            d["paa"][0] = qx(-lean * .7 + .04 * math.sin(2 * w)); d["leuka"][0] = qx(.08 + (.12 if T < 1 else 0) * abs(s))
            return fin(d)
        return f
    out["kavely"] = clip(1.4, 21, walk(1.4, .38, .30, .06, .05, .04))
    out["juoksu"] = clip(0.7, 15, walk(0.7, .75, .85, .30, .12, .03))
    def roar(t):
        k = ease(t / .45) * (1 - ease((t - 1.6) / .45)); d = base()
        shake = .12 * math.sin(2 * math.pi * t * 4) * k if .5 < t < 1.6 else 0
        d["runko"][0] = qx(-.18 * k); d["paa"][0] = q_mul(qy(shake), qx(-.35 * k)); d["leuka"][0] = qx(.08 + .62 * k)
        d["kasi_v"][0] = arm(-2.55 * k, -.45 * k, 1); d["kasi_o"][0] = arm(-2.55 * k, -.45 * k, -1)
        d["jalka_v"][0] = qx(.10 * k); d["jalka_o"][0] = qx(-.10 * k)
        return fin(d)
    out["karjaisu"] = clip(2.2, 23, roar)
    def eat(t):
        k = ease(t / .6) * (1 - ease((t - 2.4) / .6)); d = base()
        chew = max(0, math.sin(2 * math.pi * (t - .6) * 2.2)) if .6 < t < 2.4 else 0
        d["kasi_v"][0] = q_mul(qy(-.62 * k), qx(-1.85 * k)); d["kasi_o"][0] = q_mul(qy(.62 * k), qx(-1.85 * k))
        d["paa"][0] = qx(.12 * k + .05 * chew); d["leuka"][0] = qx(.08 + .35 * k * (1 if t < .7 else 0) + .30 * chew)
        d["runko"][0] = qx(.05 * k)
        return fin(d)
    out["syo"] = clip(3.0, 46, eat)
    def die(t):
        d = base(); a = ease((t - .35) / 1.05); st = math.sin(t * 9) * .08 * (1 - ease(t / .5))
        d["runko"] = [q_mul(qz(st), qx(-1.57 * a)), (0, .40 * a, 0)]
        d["paa"][0] = q_mul(qy(.5 * ease((t - 1.2) / .4)), qx(-.3 * a)); d["leuka"][0] = qx(.08 + .5 * a)
        d["kasi_v"][0] = arm(-.4 * a, .9 * a, 1); d["kasi_o"][0] = arm(-.3 * a, .7 * a, -1)
        d["jalka_v"][0] = qx(-.25 * a); d["jalka_o"][0] = qx(.1 * a)
        return fin(d)
    out["kuolema"] = clip(1.8, 28, die)
    return out

if __name__ == "__main__":
    L, N = lumihirvio(); write("lumihirvio", L, N); add_clips("lumihirvio", lumihirvio_clips())
