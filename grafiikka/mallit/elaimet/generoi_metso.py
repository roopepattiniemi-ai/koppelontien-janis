#!/usr/bin/env python3
"""Metsokoiras nodeiksi, sama sopimus kuin teeri.glb / kauris.glb (generoi_elaimet.py, generoi_kauris.py):
metrit, +Y ylös, edessä +Z, origo maassa, COLOR_0, tasasävytys, ei luurankoa; jokainen node = oma mesh pivotin suhteen.
Solmut kuten teerellä: runko, paa, siipi_v, siipi_o, pyrsto, jalka_v, jalka_o
(siipi mallinnettu kokoon taitettuna selän sivulle -> v09.js animBird toimii sellaisenaan).
Lisäksi glb:hen upotetut node-animaatiot (rotaatio-kanavat): 'idle' (maassa seisova) ja 'lento' (räpytyssykli).
Mitat: pituus nokka->pyrstön kärki ~0,86 m, siipiväli lentoasennossa ~1,2 m.
Aja: python3 generoi_metso.py  -> metso.glb (tässä kansiossa)"""
import os, sys, math, json, struct
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..")))   # grafiikka/
from generoi_elaimet import ell, box, C, write, OUT, BK, WH, RED

MG = C("#2C2E33"); MGL = C("#4A4C52"); GRN = C("#1F5442"); WNG = C("#4E4234"); WNGD = C("#3A3128")
BEAK = C("#DCD4B4"); LEG = C("#5A5650"); TL = C("#202226")

# ---------- yhteiset apufunktiot (käytetään myös generoi_hirvi.py:ssä) ----------
def q_axis(ax, a):
    s = math.sin(a / 2); x, y, z = ax
    return np.array([x * s, y * s, z * s, math.cos(a / 2)])
def q_mul(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
                     w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2])
def qx(a): return q_axis((1, 0, 0), a)
def qy(a): return q_axis((0, 1, 0), a)
def qz(a): return q_axis((0, 0, 1), a)
def q_mat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def add_animations(name, anims):
    """Lisää write():n tuottamaan glb:hen animaatiot. anims = {nimi: (ajat[], {node: [quat,...]})}."""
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
    for an, (times, chans) in anims.items():
        it = add(times, "SCALAR", True); samplers = []; channels = []
        for nd, qs in chans.items():
            qs = np.array(qs, float)
            for i in range(1, len(qs)):          # sama pallonpuolisko -> ei kiepahduksia
                if np.dot(qs[i], qs[i - 1]) < 0: qs[i] = -qs[i]
            samplers.append({"input": it, "output": add(qs, "VEC4"), "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers) - 1, "target": {"node": names.index(nd), "path": "rotation"}})
        gl["animations"].append({"name": an, "samplers": samplers, "channels": channels})
    gl["buffers"][0]["byteLength"] = len(bins)
    js = json.dumps(gl).encode(); js += b" " * ((4 - len(js) % 4) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bins)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bins), 0x004E4942) + bytes(bins))

def posed(L, N, rots):
    """Maailmakoordinaatin kolmiot, kun nodeille annetaan rotaatiot (quat) -> esikatselua varten."""
    Mw = {}
    def M(nd):
        if nd in Mw: return Mw[nd]
        par, piv = N[nd]; R = q_mat(rots.get(nd, (0, 0, 0, 1)))
        if par is None: Rw, tw = R, np.array(piv, float)
        else:
            Rp, tp = M(par); Rw = Rp @ R; tw = tp + Rp @ (np.array(piv, float) - np.array(N[par][1], float))
        Mw[nd] = (Rw, tw); return Mw[nd]
    T, Cc = [], []
    for (t, c, col), n in L:
        Rw, tw = M(n); T.append((t - np.array(N[n][1])) @ Rw.T + tw); Cc += [col] * len(t)
    return np.concatenate(T), Cc

# ---------- METSO ----------
def metso():
    L = [(ell((0, .40, 0), (.14, .15, .27), MG, 8, 4), "runko"),
         (ell((0, .40, .15), (.115, .125, .11), GRN, 7, 4), "runko"),          # vihreähohtoinen rinta
         (ell((0, .30, -.02), (.10, .07, .17), MGL, 6, 3), "runko"),           # vatsa
         (ell((0, .27, .02), (.04, .03, .05), WH, 4, 2), "runko"),             # vaaleat vatsatäplät
         (ell((0, .52, .19), (.075, .11, .075), MG, 6, 3, rx=25), "runko"),    # kaula
         (ell((0, .64, .25), (.058, .062, .072), MG, 6, 4), "paa"),
         (ell((0, .575, .28), (.035, .06, .03), BK, 5, 3, rx=-10), "paa"),     # kurkun "parta"
         (ell((0, .625, .325), (.024, .024, .042), BEAK, 5, 3, rx=18), "paa")] # vaalea nokka
    for s, sv in ((1, "v"), (-1, "o")):
        L.append((ell((s * .042, .66, .265), (.012, .014, .026), RED, 4, 2), "paa"))     # punainen kulmaheltta
        L.append((box((s * .05 - .004, .645, .285), (s * .05 + .004, .655, .293), BK), "paa"))  # silmä
        # siipi kokoon taitettuna kyljelle: olkapää (pivot) z=.10, kärki z~-.38
        L.append((ell((s * .145, .45, -.165), (.07, .02, .30), WNG, 6, 3), "siipi_" + sv))
        L.append((ell((s * .15, .435, -.22), (.05, .016, .16), WNGD, 5, 2), "siipi_" + sv))
        L.append((ell((s * .16, .47, .05), (.02, .015, .025), WH, 4, 2), "siipi_" + sv))  # valkoinen olkatäplä
        # jalat: höyhenpeitteinen sääri + jalkaterä
        L.append((ell((s * .06, .2, .0), (.03, .09, .03), MGL, 5, 3), "jalka_" + sv))
        L.append((box((s * .06 - .008, 0, -.005), (s * .06 + .008, .14, .008), LEG), "jalka_" + sv))
        L.append((box((s * .06 - .025, 0, -.02), (s * .06 + .025, .01, .07), LEG), "jalka_" + sv))
    # viuhkapyrstö: 9 sulkaa viuhkassa, kallistettu ~28° ylös taaksepäin, kärjissä valkeat täplät
    for k in range(9):
        a = math.radians(-56 + k * 14)
        r = .27; dx, dz = math.sin(a) * r * .5, -math.cos(a) * r * .5
        c = np.array((dx, 0, dz))
        ry = -math.degrees(a)
        tri = ell((0, 0, 0), (.032, .008, .125), TL, 4, 3, ry=ry)
        L.append(((tri[0] + c, tri[1] + c, TL), "pyrsto"))
        tip = np.array((math.sin(a) * r * .98, 0, -math.cos(a) * r * .98))
        L.append(((ell(tuple(tip), (.014, .009, .012), WH, 4, 2)[0], tip, WH), "pyrsto"))
    # pyrsto-osat: kallistus + siirto paikalleen
    base = np.array((0, .40, -.24)); Rt = q_mat(qx(math.radians(28)))   # +x-kierto nostaa -z-suuntaa ylös
    out = []
    for (t, c, col), n in L:
        if n == "pyrsto": t = t @ Rt.T + base; c = np.asarray(c) @ Rt.T + base
        out.append(((t, c, col), n))
    L = out
    N = {"runko": (None, (0, 0, 0)), "paa": ("runko", (0, .58, .22)),
         "siipi_v": ("runko", (.12, .45, .10)), "siipi_o": ("runko", (-.12, .45, .10)),
         "pyrsto": ("runko", (0, .40, -.24)), "jalka_v": ("runko", (.06, .27, 0)), "jalka_o": ("runko", (-.06, .27, 0))}
    return L, N

# animaatiot: samat liikkeet kuin pelin animBird (v09.js), upotettuna klippeinä
def metso_anims():
    out = {}
    n = 25; T = 2.4; ts = np.linspace(0, T, n)
    out["idle"] = (ts, {"paa": [qx(0.15 * max(0.0, math.sin(2 * math.pi * t / T))) for t in ts],
                        "pyrsto": [qx(-0.06 * math.sin(2 * math.pi * t / T)) for t in ts],
                        "jalka_v": [qx(0.0) for t in ts], "jalka_o": [qx(0.0) for t in ts]})
    n = 13; T = 0.32; ts = np.linspace(0, T, n); amp = 0.75
    ch = {}
    for nd, sg in (("siipi_v", 1), ("siipi_o", -1)):
        # three.js Euler order 'ZYX' (y=-sg*pi/2, z=sg*z) -> q = qz * qy
        ch[nd] = [q_mul(qz(sg * amp * math.sin(2 * math.pi * t / T)), qy(-sg * math.pi / 2)) for t in ts]
    ch["jalka_v"] = [qx(1.3) for t in ts]; ch["jalka_o"] = [qx(1.3) for t in ts]
    ch["pyrsto"] = [qx(-0.35) for t in ts]                      # pyrstö laskettu vaakaan lennossa
    ch["paa"] = [qx(0.0) for t in ts]
    out["lento"] = (ts, ch)
    return out

def flight_pose(z=0.5):
    return {"siipi_v": q_mul(qz(z), qy(-math.pi / 2)), "siipi_o": q_mul(qz(-z), qy(math.pi / 2)),
            "jalka_v": qx(1.3), "jalka_o": qx(1.3), "pyrsto": qx(-0.35)}

if __name__ == "__main__":
    L, N = metso()
    write("metso", L, N)
    add_animations("metso", metso_anims())
    t, _ = posed(L, N, flight_pose(0.0))
    print(f"metso lentoasento (siivet vaakatasossa): siipiväli {np.ptp(t[..., 0]):.2f} m, pituus {np.ptp(t[..., 2]):.2f} m")
