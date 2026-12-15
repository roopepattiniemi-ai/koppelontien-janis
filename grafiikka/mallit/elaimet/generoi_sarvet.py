#!/usr/bin/env python3
"""Sarvipalat (hirvi + kauris) yhteen glb:hen; peli kokoaa sarvet siemenluvusta ja kiinnittää ne
hirvi.glb / kauris.glb -mallien tyhjiin nodeihin sarvi_v / sarvi_o.
Sopimus kuten muissa eläimissä: metrit, +Y ylös, eteenpäin +Z, COLOR_0, tasasävytys, yksi materiaali.
Jokainen pala = oma node + mesh, origo palan TYVESSÄ. Palat on mallinnettu VASEMMALLE puolelle (+X = ulospäin);
oikealle puolelle peilataan (scale.x = -1). Piikit: tyvi origossa, kasvu +Y-akselia pitkin.
Rungoissa/lapioissa nodella extras.piikkikohdat = suositellut piikkien kiinnityskohdat palan omissa koordinaateissa:
  {"p":[x,y,z], "euler_xyz":[rx,0,rz]}  (radiaaneja, three.js Euler 'XYZ' -> rotation.set(rx,0,rz) suuntaa +Y:n kasvusuuntaan)
Aja: python3 generoi_sarvet.py -> sarvet.glb + sarvet_esikatselu.png (tässä kansiossa)"""
import os, sys, math, json, struct, random
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..")))
from generoi_elaimet import ell, C, OUT
import generoi_kauris as gk
import generoi_hirvi as gh
from generoi_metso import q_mat, qx, qz, q_mul, posed

AN_H = gh.AN          # hirven sarvien väri (#C2B497), sama kuin aiemmassa hirvi.glb:ssä
AN_K = gk.AN          # kauriin sarvien väri (#B49E7A), sama kuin aiemmassa kauris.glb:ssä
PREV = os.path.join(OUT, "sarvet_esikatselu.png")

# ---------- geometria ----------
def cone(p0, p1, r0, r1, col, seg=5):
    """katkaistu kartio p0->p1 (päätykansineen) -> (tris, keskipiste, väri)"""
    p0, p1 = np.array(p0, float), np.array(p1, float); a = p1 - p0; a /= np.linalg.norm(a)
    u = np.cross(a, (0, 0, 1) if abs(a[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(a, u)
    ring = lambda p, r: [p + r * (math.cos(2 * math.pi * k / seg) * u + math.sin(2 * math.pi * k / seg) * v) for k in range(seg)]
    A, B = ring(p0, r0), ring(p1, max(r1, 1e-4)); T = []
    for k in range(seg):
        k2 = (k + 1) % seg; T += [(A[k], A[k2], B[k2]), (A[k], B[k2], B[k])]
        T.append((p0, A[k2], A[k]))
        if r1 > 1e-4: T.append((p1, B[k], B[k2]))
    return (np.array(T), (p0 + p1) / 2, col)

def plate(poly, th, M, t, col):
    """litteä monikulmiolevy (u=ulospäin, w=eteenpäin) paksuus th, kierto M (3x3) + siirto t."""
    P = np.array(poly, float); cu = P.mean(0)
    top = [M @ np.array((u, th / 2, w)) + t for u, w in P]; bot = [M @ np.array((u, -th / 2, w)) + t for u, w in P]
    ct, cb = M @ np.array((cu[0], th / 2, cu[1])) + t, M @ np.array((cu[0], -th / 2, cu[1])) + t
    n = len(P); T = []
    for k in range(n):
        k2 = (k + 1) % n
        T += [(ct, top[k], top[k2]), (cb, bot[k2], bot[k]), (top[k], bot[k], bot[k2]), (top[k], bot[k2], top[k2])]
    return (np.array(T), M @ np.array((cu[0], 0, cu[1])) + t, col)

def euler_for(d):
    """suunta d -> (rx, rz) siten että Rx(rx)·Rz(rz)·(0,1,0) = d  (three.js Euler 'XYZ')."""
    d = np.array(d, float); d /= np.linalg.norm(d)
    return float(math.atan2(d[2], d[1] if abs(d[1]) > 1e-6 else 1e-6)), float(-math.asin(max(-1, min(1, d[0]))))

def rotz(a): return q_mat(qz(math.radians(a)))
def roty(a): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

# ---------- HIRVI: lapiot ----------
def lapio(poly, edge_idx, beam_end, tilt, sweep, beam_r=(.034, .028), extra=()):
    """ruusuke + varsi origosta beam_end:iin + lapio. edge_idx = reunapisteiden indeksit piikeille."""
    R = np.array(beam_end, float); M = roty(sweep) @ rotz(tilt)
    parts = [ell((0, .005, 0), (.048, .02, .048), AN_H, 6, 2), cone((0, 0, 0), R, *beam_r, AN_H, 6),
             plate(poly, .026, M, R, AN_H)]
    nrm = M @ np.array((0, 1, 0)); P = np.array(poly, float); cu = P.mean(0); kohdat = []
    for i in edge_idx:
        u, w = P[i]; p = M @ np.array((u * .96 + cu[0] * .04, .012, w * .96 + cu[1] * .04)) + R
        e = M @ np.array((u - cu[0], 0, w - cu[1])); e /= np.linalg.norm(e)
        rx, rz = euler_for(.8 * nrm + .6 * e)
        kohdat.append({"p": [round(float(x), 4) for x in p], "euler_xyz": [round(rx, 4), 0.0, round(rz, 4)]})
    for (pl, idx, Mx, Rx) in extra:     # lisälevy (esim. etulapio)
        parts.append(plate(pl, .024, Mx, Rx, AN_H)); P2 = np.array(pl, float); c2 = P2.mean(0); n2 = Mx @ np.array((0, 1, 0))
        for i in idx:
            u, w = P2[i]; p = Mx @ np.array((u * .96 + c2[0] * .04, .012, w * .96 + c2[1] * .04)) + Rx
            e = Mx @ np.array((u - c2[0], 0, w - c2[1])); e /= np.linalg.norm(e); rx, rz = euler_for(.8 * n2 + .6 * e)
            kohdat.append({"p": [round(float(x), 4) for x in p], "euler_xyz": [round(rx, 4), 0.0, round(rz, 4)]})
    return parts, kohdat

def scallop(cx, rx, rw, a0, a1, n, depth):
    out = []
    for k in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * k / n); f = 1.0 if k % 2 == 0 else 1 - depth
        out.append((cx + rx * f * math.cos(a), rw * f * math.sin(a)))
    return out

def hirvi_lapiot():
    L = {}
    p1 = [(0, .05), (0, -.05), (.08, -.14), (.22, -.20), (.38, -.19), (.48, -.10), (.51, .02), (.47, .14), (.35, .20), (.19, .18), (.07, .10)]
    L["hirvi_lapio_1"] = lapio(p1, [3, 4, 5, 6, 7, 8], (.15, .05, -.01), 24, 6)                      # leveä pyöreä lapio
    p2 = [(0, .04), (0, -.04), (.14, -.10)] + scallop(.36, .24, .13, -110, 110, 10, .28) + [(.12, .08)]
    L["hirvi_lapio_2"] = lapio(p2, [], (.16, .06, -.02), 20, 12)                                      # pitkä, sormireunainen
    P2 = np.array(p2); M2 = roty(12) @ rotz(20); R2 = np.array((.16, .06, -.02))                     # piikkikohdat lovien väliin
    for i in range(4, 4 + 9, 2):
        u, w = P2[i]; p = M2 @ np.array((u, .012, w)) + R2; e = M2 @ np.array((u - .36, 0, w)); e /= np.linalg.norm(e)
        rx, rz = euler_for(.8 * (M2 @ np.array((0, 1, 0))) + .6 * e)
        L["hirvi_lapio_2"][1].append({"p": [round(float(x), 4) for x in p], "euler_xyz": [round(rx, 4), 0.0, round(rz, 4)]})
    p3 = [(0, .03), (0, -.05), (.10, -.16), (.26, -.22), (.40, -.18), (.46, -.07), (.42, .03), (.30, .06), (.14, .05)]
    brow = [(0, 0), (.06, -.02), (.16, .04), (.20, .14), (.14, .22), (.05, .16)]
    Mb = roty(-30) @ rotz(38); Rb = np.array((.06, .03, .015))
    L["hirvi_lapio_3"] = lapio(p3, [2, 3, 4, 5, 6], (.17, .06, -.03), 26, 10, extra=[(brow, [2, 3, 4], Mb, Rb)])  # kaksoislapio
    p4 = [(0, .03), (0, -.03), (.10, -.08), (.24, -.09), (.33, -.03), (.31, .05), (.20, .09), (.08, .07)]
    L["hirvi_lapio_4"] = lapio(p4, [2, 3, 4, 5, 6], (.12, .05, 0), 30, 4, beam_r=(.028, .022))        # nuoren sonnin kapea lapio
    return L

def hirvi_piikit():
    return {f"hirvi_piikki_{i}": ([cone((0, -.01, 0), (0, l * .55, 0), r, r * .62, AN_H, 5), cone((0, l * .55, 0), (0, l, 0), r * .62, 0, AN_H, 5)], [])
            for i, (l, r) in enumerate(((.10, .020), (.15, .024), (.20, .028)), 1)}

# ---------- KAURIS: rungot + piikit ----------
def kauris_runko(pts, r0, r1, kohdat_f, pearl=False):
    pts = [np.array(p, float) for p in pts]; n = len(pts) - 1
    parts = [ell((0, .004, 0), (.017, .009, .017), AN_K, 6, 2)]                  # ruusuke
    for i in range(n):
        ra = r0 + (r1 - r0) * i / n; rb = r0 + (r1 - r0) * (i + 1) / n
        parts.append(cone(pts[i], pts[i + 1], ra, rb if i < n - 1 else 0.0, AN_K, 5))
    if pearl:                                                                   # helmeily tyvessä
        for k in range(5):
            a = k * 2 * math.pi / 5; y = .015 + .012 * (k % 2)
            parts.append(ell((math.cos(a) * r0 * .95, y, math.sin(a) * r0 * .95), (.004, .005, .004), AN_K, 4, 2))
    seglen = [np.linalg.norm(pts[i + 1] - pts[i]) for i in range(n)]; Ltot = sum(seglen); kohdat = []
    for f, suunta in kohdat_f:
        d = f * Ltot
        for i in range(n):
            if d <= seglen[i]:
                t = d / seglen[i]; p = pts[i] + (pts[i + 1] - pts[i]) * t; ax = (pts[i + 1] - pts[i]) / seglen[i]; break
            d -= seglen[i]
        dr = ax * .45 + np.array(suunta, float); rx, rz = euler_for(dr)
        kohdat.append({"p": [round(float(x), 4) for x in p], "euler_xyz": [round(rx, 4), 0.0, round(rz, 4)]})
    return parts, kohdat

ETU, TAKA = (0, .35, .9), (0, .3, -.95)
def kauris_palat():
    K = {}
    K["kauris_runko_1"] = kauris_runko([(0, 0, 0), (.008, .08, -.004), (.012, .16, .002)], .011, .004, [(.55, ETU)])
    K["kauris_runko_2"] = kauris_runko([(0, 0, 0), (.012, .07, -.01), (.02, .14, -.006), (.014, .21, .012)], .012, .004, [(.50, ETU), (.78, TAKA)])
    K["kauris_runko_3"] = kauris_runko([(0, 0, 0), (.014, .08, -.012), (.022, .17, -.008), (.016, .25, .014)], .013, .004, [(.45, ETU), (.75, TAKA)], pearl=True)
    for i, (l, r) in enumerate(((.045, .007), (.07, .009)), 1):
        K[f"kauris_piikki_{i}"] = ([cone((0, -.004, 0), (0, l, 0), r, 0.0, AN_K, 5)], [])
    return K

def kaikki_palat():
    P = {}; P.update(hirvi_lapiot()); P.update(hirvi_piikit()); P.update(kauris_palat()); return P

# ---------- glb-kirjoitus (sama attribuuttiasettelu kuin generoi_elaimet.write) ----------
def write_pieces(name, pieces):
    bins = b""; views = []; accs = []; meshes = []; nodes = [{"name": "sarvet", "children": []}]; info = {}
    def add(arr, typ, mm=False):
        nonlocal bins
        d = arr.astype(np.float32).tobytes(); views.append({"buffer": 0, "byteOffset": len(bins), "byteLength": len(d), "target": 34962}); bins += d
        a = {"bufferView": len(views) - 1, "componentType": 5126, "count": len(arr), "type": typ}
        if mm: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    for nm, (parts, kohdat) in pieces.items():
        T = []; Cc = []
        for (t, c, col) in parts:
            t = t.copy(); nr = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
            flip = (nr * (t.mean(1) - c)).sum(1) < 0; t[flip] = t[flip][:, [0, 2, 1]]
            T.append(t); Cc += [col] * len(t)
        t = np.concatenate(T); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        col = np.repeat(np.array([list(np.array(c) / 255) + [1] for c in Cc]), 3, 0)
        ip = add(t.reshape(-1, 3), "VEC3", True); inn = add(np.repeat(n, 3, 0), "VEC3"); ic = add(col, "VEC4")
        meshes.append({"name": nm, "primitives": [{"attributes": {"POSITION": ip, "NORMAL": inn, "COLOR_0": ic}, "material": 0}]})
        nd = {"name": nm, "mesh": len(meshes) - 1, "translation": [0.0, 0.0, 0.0]}
        if kohdat: nd["extras"] = {"piikkikohdat": kohdat}
        nodes.append(nd); nodes[0]["children"].append(len(nodes) - 1)
        P = t.reshape(-1, 3); info[nm] = (len(t), P.min(0), P.max(0), len(kohdat))
    gl = {"asset": {"version": "2.0", "generator": "generoi_sarvet.py"}, "scene": 0, "scenes": [{"name": name, "nodes": [0]}],
          "nodes": nodes, "meshes": meshes, "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0, "roughnessFactor": 1}}],
          "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bins)}]}
    js = json.dumps(gl).encode(); js += b" " * ((4 - len(js) % 4) % 4)
    with open(os.path.join(OUT, name + ".glb"), "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bins)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bins), 0x004E4942) + bins)
    for nm, (tr, mn, mx, k) in info.items():
        print(f"{nm:16s} {tr:4d} tris  x {mn[0]:+.3f}..{mx[0]:+.3f}  y {mn[1]:+.3f}..{mx[1]:+.3f}  z {mn[2]:+.3f}..{mx[2]:+.3f}  piikkikohtia {k}")

# ---------- esimerkkikokoonpano (kuten peli tekisi) + esikatselu ----------
def kokoa(P, laji, seed, pohja=None):
    """palauttaa sarvi-osat (tris,col) palan omissa koordinaateissa yhdelle puolelle; sama siemen molemmille puolille."""
    rnd = random.Random(seed)
    if laji == "hirvi":
        base = pohja or rnd.choice([k for k in P if k.startswith("hirvi_lapio")]); tines = [k for k in P if k.startswith("hirvi_piikki")]
    else:
        base = pohja or rnd.choice([k for k in P if k.startswith("kauris_runko")]); tines = [k for k in P if k.startswith("kauris_piikki")]
    parts, kohdat = P[base]; out = [(t, col) for t, c, col in parts]
    for k in kohdat:
        if laji == "hirvi" and rnd.random() < .25: continue
        tp = P[rnd.choice(tines)][0]; R = q_mat(q_mul(qx(k["euler_xyz"][0]), qz(k["euler_xyz"][2]))); p = np.array(k["p"])
        out += [((t @ R.T) + p, col) for t, c, col in tp]
    return out

def eläin_sarvilla(L, N, sarvet, osat, vain=None):
    if vain: L = [x for x in L if x[1] in vain]
    t, c = posed(L, N, {}); T = [t]; Cc = list(c)
    for nm, (par, pos) in sarvet.items():
        sx = 1 if nm.endswith("v") else -1
        for tri, col in osat:
            q = tri * np.array((sx, 1, 1)) + np.array(pos); T.append(q); Cc += [col] * len(q)
    return np.concatenate(T), Cc

if __name__ == "__main__":
    from PIL import Image
    P = kaikki_palat(); write_pieces("sarvet", P)
    render = gh.render
    # 1) palat edestä yläviistosta (yaw 180, elev 40), mittakaava 1 m = 420 px (hirvi), 1 m = 1000 px (kauris)
    tiles = []
    for nm, (parts, k) in P.items():
        t = np.concatenate([p[0] for p in parts]); c = sum([[p[2]] * len(p[0]) for p in parts], [])
        s = 1000 if nm.startswith("kauris") else 420
        w = int(max(.12, np.ptp(t[..., 0]) + .08) * s) + 20
        tiles.append(render(t, np.array(c), 180, s, w, 200, ground=40, elev=40))
    row1 = Image.new("RGB", (sum(i.width for i in tiles) + 8 * len(tiles), 200), (236, 236, 230)); x = 0
    for im in tiles: row1.paste(im, (x, 0)); x += im.width + 8
    # 2) esimerkkikokoonpanot eläimiin (3/4 edestä), sama mittakaava 1 m = 220 px
    hL, hN = gh.hirvi(); kL, kN = gk.kauris(True); row2 = []
    ESIM = (("hirvi", 1, "hirvi_lapio_1"), ("hirvi", 4, "hirvi_lapio_3"), ("hirvi", 7, "hirvi_lapio_4"),
            ("kauris", 2, "kauris_runko_2"), ("kauris", 5, "kauris_runko_3"))
    PAA = {"paa", "korva_v", "korva_o"}; row3 = []
    for laji, seed, pohja in ESIM:
        if laji == "hirvi": args = (hL, hN, gh.SARVI_HIRVI, kokoa(P, "hirvi", seed, pohja)); w = 520
        else: args = (kL, kN, gk.SARVI_KAURIS, kokoa(P, "kauris", seed, pohja)); w = 300
        t, c = eläin_sarvilla(*args); row2.append(render(t, np.array(c), 145, 220, w, 560, elev=18))
        t, c = eläin_sarvilla(*args, vain=PAA); t = t - np.array((0, t[..., 1].min() - .02, 0))   # lähikuva päästä edestä
        sc = 290 if laji == "hirvi" else 600
        row3.append(render(t, np.array(c), 180 if laji == "hirvi" else 215, sc, 456 if laji == "hirvi" else 300, 330, ground=10, elev=12))
    row2im = Image.new("RGB", (sum(i.width for i in row2), 560), (236, 236, 230)); x = 0
    for im in row2: row2im.paste(im, (x, 0)); x += im.width
    row3im = Image.new("RGB", (sum(i.width for i in row3), 330), (236, 236, 230)); x = 0
    for im in row3: row3im.paste(im, (x, 0)); x += im.width
    W = max(row1.width, row2im.width, row3im.width); out = Image.new("RGB", (W, 200 + 560 + 330 + 20), (200, 200, 192))
    out.paste(row1, (0, 0)); out.paste(row2im, (0, 210)); out.paste(row3im, (0, 780)); out.save(PREV); print(PREV, out.size)
