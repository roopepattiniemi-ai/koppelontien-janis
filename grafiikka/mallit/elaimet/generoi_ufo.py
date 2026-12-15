#!/usr/bin/env python3
"""Lautasufo + pieni vihreä alien. Sopimus kuten muilla malleilla (generoi_elaimet.py): metrit, +Y ylös, eteen +Z,
COLOR_0, tasasävytys; jokainen node = oma mesh pivotinsa ympärillä.
ufo.glb   (origo lautasen keskellä, halkaisija ~6 m): runko (juuri) -> kupoli (läpikuultava alpha-materiaali),
          alien (pieni ohjaaja kupolin sisällä), valo_1..valo_10 (emissiiviset reunavalot), sade_kohta (tyhjä, pohjan keskellä).
          Materiaalit: 0 = perus (vertex-värit), 1 = kupoli (BLEND, alpha 0.35), 2 = reunavalo (emissive).
alien.glb (origo maassa, ~1,2 m): runko, paa, kasi_v, kasi_o, jalka_v, jalka_o; klipit idle, kavely.
Aja: python3 generoi_ufo.py -> ufo.glb, alien.glb + erikoiset_esikatselu.png (kauris, hirvi, lumihirviö idle+karjaisu, alien, ufo)"""
import os, sys, math, json, struct
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..")))
from generoi_elaimet import ell, box, C, write, OUT, BK
from generoi_metso import qx, qy, qz, q_mul, posed
from generoi_sarvet import cone
from generoi_lumihirvio import clip, add_clips, pose_at, posed_tr, lumihirvio, lumihirvio_clips, ease

G = C("#7CCB5A"); GD = C("#5A9E42"); GL = C("#A6E07E"); EYE = C("#0A0A0E")
HULL = C("#A9B1BD"); HULLD = C("#6C7480"); HULLL = C("#C9CFD8"); DARK = C("#2A2E36"); DOME = C("#CFEFFF"); LAMP = C("#FFD45A")
GLOWB = C("#8FE8FF")
PREV = os.path.join(OUT, "erikoiset_esikatselu.png")

# ================= ALIEN =================
def alien(sc=1.0, off=(0, 0, 0)):
    L = [(ell((0, .56, 0), (.12, .20, .09), G, 8, 4), "runko"), (ell((0, .40, 0), (.10, .07, .08), GD, 6, 3), "runko"),
         (cone((0, .70, 0), (0, .80, .01), .045, .04, G, 6), "runko"),
         (ell((0, .97, .02), (.20, .23, .19), G, 10, 5), "paa"), (ell((0, .83, .06), (.11, .09, .11), G, 8, 4), "paa"),
         (box((-.025, .795, .16), (.025, .802, .168), DARK), "paa")]
    for s, sv in ((1, "v"), (-1, "o")):
        L.append((ell((s * .085, .93, .165), (.075, .042, .03), EYE, 8, 3, rz=s * 28, ry=s * 22), "paa"))
        L += [(cone((s * .13, .70, 0), (s * .17, .50, .02), .032, .026, G, 5), "kasi_" + sv),
              (cone((s * .17, .50, .02), (s * .18, .34, .04), .026, .022, G, 5), "kasi_" + sv),
              (ell((s * .18, .31, .045), (.03, .035, .022), GD, 5, 3), "kasi_" + sv)]
        for k in range(3):
            x = s * .18 + (k - 1) * .016; L.append((cone((x, .29, .05), (x + (k - 1) * .008, .24, .055), .008, .004, GD, 4), "kasi_" + sv))
        L += [(cone((s * .06, .38, 0), (s * .07, .05, .01), .04, .03, G, 5), "jalka_" + sv),
              (ell((s * .07, .025, .04), (.04, .025, .07), GD, 6, 3), "jalka_" + sv)]
    N = {"runko": (None, (0, 0, 0)), "paa": ("runko", (0, .78, 0)), "kasi_v": ("runko", (.13, .70, 0)), "kasi_o": ("runko", (-.13, .70, 0)),
         "jalka_v": ("runko", (.06, .40, 0)), "jalka_o": ("runko", (-.06, .40, 0))}
    if sc != 1.0 or any(off):
        o = np.array(off, float)
        L = [((t * sc + o, np.asarray(c) * sc + o, col), n) for (t, c, col), n in L]
        N = {k: (p, tuple(np.array(v) * sc + o)) for k, (p, v) in N.items()}
    return L, N

AN_NODES = ["runko", "paa", "kasi_v", "kasi_o", "jalka_v", "jalka_o"]
def alien_clips():
    I = np.array((0, 0, 0, 1.0))
    def idle(t):
        w = 2 * math.pi * t / 2.4
        return {"runko": (qz(.02 * math.sin(w)), None), "paa": (q_mul(qy(.35 * math.sin(w)), qz(.12 * math.sin(2 * w))), None),
                "kasi_v": (q_mul(qz(.08), qx(.10 * math.sin(w))), None), "kasi_o": (q_mul(qz(-.08), qx(-.10 * math.sin(w))), None),
                "jalka_v": (I, None), "jalka_o": (I, None)}
    def walk(t):
        w = 2 * math.pi * t / 1.0; s = math.sin(w)
        return {"runko": (qz(.05 * s), (0, .025 * abs(math.cos(w)), 0)), "paa": (qz(-.06 * s), None),
                "kasi_v": (qx(-.45 * s), None), "kasi_o": (qx(.45 * s), None), "jalka_v": (qx(.45 * s), None), "jalka_o": (qx(-.45 * s), None)}
    return {"idle": clip(2.4, 25, idle), "kavely": clip(1.0, 17, walk)}

# ================= UFO =================
def hemi(c, r, col, seg=24, ring=6):
    """puolipallo (yläpuolisko, avoin pohja) -> (tris, c, col)"""
    V = []; T = []; c = np.array(c, float)
    for i in range(ring + 1):
        th = math.pi / 2 * i / ring
        V.append([c + np.array((r[0] * math.sin(th) * math.cos(2 * math.pi * j / seg), r[1] * math.cos(th), r[2] * math.sin(th) * math.sin(2 * math.pi * j / seg))) for j in range(seg)])
    for i in range(ring):
        for j in range(seg):
            j2 = (j + 1) % seg
            if i > 0: T.append((V[i][j], V[i][j2], V[i + 1][j]))
            T.append((V[i][j2], V[i + 1][j2], V[i + 1][j]))
    return (np.array(T), c, col)

NV = 10
def ufo():
    S = {}   # node -> (vanhempi, pivot, osat, materiaali)
    body = [ell((0, 0, 0), (3.0, .42, 3.0), HULL, 28, 6), ell((0, 0, 0), (3.06, .10, 3.06), HULLD, 28, 2),
            ell((0, .22, 0), (1.85, .50, 1.85), HULLL, 24, 5), ell((0, .62, 0), (1.32, .10, 1.32), HULLD, 24, 2),
            ell((0, -.34, 0), (1.15, .16, 1.15), DARK, 20, 3), ell((0, -.40, 0), (.55, .10, .55), GLOWB, 12, 3)]
    for k in range(16):                                    # paneelisaumat / ripat yläpinnalla
        a = 2 * math.pi * k / 16; ca, sa = math.cos(a), math.sin(a)
        body.append(cone((1.95 * ca, .30, 1.95 * sa), (2.75 * ca, .14, 2.75 * sa), .035, .03, HULLD, 4))
    for k in range(3):                                     # laskeutumisjalat (sisään vedettyinä) pohjassa
        a = 2 * math.pi * k / 3 + .5; p = np.array((1.7 * math.cos(a), -.28, 1.7 * math.sin(a)))
        body += [cone(p, p + (0, -.30, 0), .07, .05, DARK, 6), ell(tuple(p + (0, -.32, 0)), (.16, .04, .16), HULLD, 8, 2)]
    S["runko"] = (None, (0, 0, 0), body, 0)
    S["kupoli"] = ("runko", (0, .70, 0), [hemi((0, .70, 0), (1.25, 1.05, 1.25), DOME, 24, 7)], 1)
    aL, _ = alien(.72, (0, .70, -.05))
    seat = [ell((0, .78, -.30), (.32, .10, .22), DARK, 10, 3), cone((0, .70, .75), (0, .92, .78), .05, .05, DARK, 6),
            ell((0, .95, .78), (.18, .03, .06), HULLD, 8, 2)]          # istuin + ohjauspylväs
    S["alien"] = ("runko", (0, .70, 0), [p for p, n in aL] + seat, 0)
    for i in range(NV):
        a = 2 * math.pi * i / NV; p = (3.04 * math.cos(a), 0.0, 3.04 * math.sin(a))
        S[f"valo_{i + 1}"] = ("runko", p, [ell(p, (.14, .10, .14), LAMP, 8, 4)], 2)
    S["sade_kohta"] = ("runko", (0, -.50, 0), None, None)
    return S

def write_multi(name, S, materials):
    order = list(S); bins = b""; views = []; accs = []; meshes = []; gn = []; tris = {}; allt = []
    def add(arr, typ, mm=False):
        nonlocal bins
        d = arr.astype(np.float32).tobytes(); views.append({"buffer": 0, "byteOffset": len(bins), "byteLength": len(d), "target": 34962}); bins += d
        a = {"bufferView": len(views) - 1, "componentType": 5126, "count": len(arr), "type": typ}
        if mm: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    for nd in order:
        par, piv, parts, mat = S[nd]; pp = np.array(S[par][1], float) if par else np.zeros(3)
        node = {"name": nd, "translation": [round(float(v), 6) for v in np.array(piv, float) - pp]}
        if parts:
            T = []; Cc = []
            for (t, c, col) in parts:
                t = t.copy(); nr = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
                flip = (nr * (t.mean(1) - c)).sum(1) < 0; t[flip] = t[flip][:, [0, 2, 1]]
                T.append(t); Cc += [col] * len(t)
            t = np.concatenate(T); tris[nd] = len(t); allt.append(t)
            n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            col = np.repeat(np.array([list(np.array(c) / 255) + [1] for c in Cc]), 3, 0)
            ip = add((t - np.array(piv)).reshape(-1, 3), "VEC3", True); inn = add(np.repeat(n, 3, 0), "VEC3"); ic = add(col, "VEC4")
            meshes.append({"name": nd, "primitives": [{"attributes": {"POSITION": ip, "NORMAL": inn, "COLOR_0": ic}, "material": mat}]})
            node["mesh"] = len(meshes) - 1
        gn.append(node)
    for i, nd in enumerate(order):
        ch = [order.index(c) for c in order if S[c][0] == nd]
        if ch: gn[i]["children"] = ch
    gl = {"asset": {"version": "2.0", "generator": "generoi_ufo.py"}, "scene": 0, "scenes": [{"name": name, "nodes": [0]}],
          "nodes": gn, "meshes": meshes, "materials": materials, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bins)}]}
    js = json.dumps(gl).encode(); js += b" " * ((4 - len(js) % 4) % 4)
    with open(os.path.join(OUT, name + ".glb"), "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bins)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bins), 0x004E4942) + bins)
    a = np.concatenate(allt); print(f"{name}: {sum(tris.values())} tris, mitat x{np.ptp(a[..., 0]):.2f} y{a[..., 1].min():.2f}..{a[..., 1].max():.2f} z{np.ptp(a[..., 2]):.2f}", tris)

MATS = [{"name": "perus", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0, "roughnessFactor": 1}},
        {"name": "kupoli", "alphaMode": "BLEND", "doubleSided": True,
         "pbrMetallicRoughness": {"baseColorFactor": [0.75, 0.92, 1.0, 0.35], "metallicFactor": 0, "roughnessFactor": 0.2}},
        {"name": "reunavalo", "emissiveFactor": [1.0, 0.82, 0.35],
         "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0, "roughnessFactor": 1}}]

# ================= esikatselu (painter, alpha-tuki kupolille) =================
def render(t, cols, alphas, yaw, s, W, H, ground=30, elev=0.0, bg=(236, 236, 230)):
    from PIL import Image, ImageDraw
    a = math.radians(yaw); R = np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]])
    e = math.radians(elev); Rx = np.array([[1, 0, 0], [0, math.cos(e), -math.sin(e)], [0, math.sin(e), math.cos(e)]])
    p = t @ R.T @ Rx.T; im = Image.new("RGB", (W, H), bg); d = ImageDraw.Draw(im, "RGBA")
    n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    lv = np.array([.5, .7, .5]); lv /= np.linalg.norm(lv); cx = W / 2 - (p[..., 0].max() + p[..., 0].min()) / 2 * s
    for i in np.argsort(-p[..., 2].mean(1)):
        k = .5 + .5 * abs(n[i] @ lv) if alphas[i] < 2 else 1.0
        col = tuple(int(min(255, v * k)) for v in cols[i]) + (int(255 * min(1, alphas[i])),)
        d.polygon([(cx + q[0] * s, H - ground - q[1] * s) for q in p[i]], fill=col)
    return im

if __name__ == "__main__":
    from PIL import Image, ImageDraw
    import generoi_kauris as gk, generoi_hirvi as gh
    aL, aN = alien(); write("alien", aL, aN); add_clips("alien", alien_clips())
    S = ufo(); write_multi("ufo", S, MATS)
    # --- esikatselu: 1 m = 220 px, maa samassa kohdassa; ufo ilmassa (pohja 2,6 m) ---
    SC = 220; H = 1180; yaw = 145; tiles = []
    def tile(t, c, w, alph=None, yw=yaw, el=0):
        al = np.ones(len(t)) if alph is None else alph
        tiles.append(render(t, np.array(c), al, yw, SC, w, H, elev=el))
    t, c = posed(*gk.kauris(True), {}); tile(t, c, 330, yw=-70)
    t, c = posed(*gh.hirvi(), {}); tile(t, c, 700, yw=-70)
    L, N = lumihirvio(); cl = lumihirvio_clips()
    for nm, tt in (("idle", 0.0), ("karjaisu", 0.9)):
        r, o = pose_at(cl[nm], tt); t, c = posed_tr(L, N, r, o); tile(t, c, 520)
    t, c = posed(aL, aN, {}); tile(t, c, 300)
    T = []; Cc = []; A = []
    for nd, (par, piv, parts, mat) in S.items():
        if not parts: continue
        for (tr, cc, col) in parts:
            T.append(tr); Cc += [col] * len(tr); A += [.38 if mat == 1 else (3 if mat == 2 else 1)] * len(tr)
    T = np.concatenate(T) + np.array((0, 3.2, 0))
    # valonsäde sade_kohdasta maahan (vain esikatselussa)
    beam = []; 
    for j in range(16):
        a0, a1 = 2 * math.pi * j / 16, 2 * math.pi * (j + 1) / 16
        top = [np.array((.5 * math.cos(a), 3.2 - .5, .5 * math.sin(a))) for a in (a0, a1)]
        bot = [np.array((1.4 * math.cos(a), 0, 1.4 * math.sin(a))) for a in (a0, a1)]
        beam += [(top[0], top[1], bot[1]), (top[0], bot[1], bot[0])]
    T = np.concatenate([np.array(beam), T]); Cc = [GLOWB] * len(beam) + Cc; A = np.array([.10] * len(beam) + A)
    tiles.append(render(T, np.array(Cc), A, yaw, SC, 1500, H, elev=-10))
    out = Image.new("RGB", (sum(i.width for i in tiles), H), (236, 236, 230)); x = 0
    for im in tiles: out.paste(im, (x, 0)); x += im.width
    d = ImageDraw.Draw(out); gy = H - 30
    d.line([(0, gy), (out.width, gy)], fill=(150, 150, 140), width=2)
    for m in range(0, 5): d.line([(6, gy - m * SC), (22, gy - m * SC)], fill=(90, 90, 90), width=2)
    d.line([(14, gy), (14, gy - 4 * SC)], fill=(90, 90, 90), width=1)
    out.save(PREV); print(PREV, out.size)
