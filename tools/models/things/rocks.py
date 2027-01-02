# Groups of rocks. Each has broken with flat faces, and shows the layers in which its stone was laid down. Snow and sand come to lie on them by the map.
from things.things import *
from vehicles.kit import area

def group(part, rocks, base, pale, dark, seed=0, snowy=False, size=512):
    """rocks: what `boulder` takes: (x, y, half its length, half its width, height, turn, {more})"""
    def make():
        v = Thing(size=size, side=.84 if snowy else .66, deep=.4, rim=.02, dusty=0.); v.on(part)
        for i, (x, y, a, b, h, turn, more) in enumerate(rocks): k = dict(more); tilt = k.pop('layers', (14. + 23 * i, 30. + 70 * i)); v.add(boulder(a, b, h, k.pop('seed', seed * 31 + i), **k), strata(base, pale, dark, seed + i, tilt, snowy), put((x, y, 0), turned(('z', turn))))
        return v
    return make

def strata(base, pale, dark, seed, tilt=(12., 30.), snowy=False, wide=1., moss=None, rough=1.):
    """Stone in layers that lean: (by how much, which way). Spots of lichen, pale where the light falls, dark at the foot. wide: how wide a layer is against those of a small rock. moss: its colour, if there is some. rough: how strong the streaks are."""
    n = turned(('y', tilt[0]), ('z', tilt[1]))
    def skin(c):
        q = c.L @ n; far = cloud(q * V(.2, .2, .55) / wide, 1., seed, 2); thin = cloud(q * V(.42, .42, 1.3) / wide, 1., seed + 5, 3); large = cloud(c.L, .13 / wide, seed + 3, 2); up = c.N[:, 2]; c.lay(c.all, base * (1 + 1.2 * (far[:, None] - .5) + 2.1 * rough * (thin[:, None] - .5) + .6 * (large[:, None] - .5)))
        c.lay(.8 * step(.56, .68, thin) * step(.35, .55, far), dark); c.lay(.55 * step(.3, 1.1, up + 1.6 * (thin - .5)), pale); c.lay(.5 * step(2.6, -.6, c.z + 2.2 * (thin - .5)), dark * .8); c.rough[:] = .95; c.lies -= .7 * step(.6, .7, thin)
        if moss is not None: c.lay(.4 * step(.52, .68, cloud(c.P, .3 / wide, seed + 30, 3)) * step(-.1, .6, up), moss); c.lay(.35 * step(.54, .68, cloud(c.P, .16 / wide, seed + 31, 2)), rgb(104, 97, 104))
        if snowy: lies = step(-.62, .1, up + 1.5 * (thin - .5) + .7 * (far - .5)) * step(-.5, 2.6, c.z + 2.4 * (thin - .2)); c.lay(.95 * lies, SNOW * (.8 + .36 * cloud(c.L, .3, seed + 20, 3))[:, None])
    return skin

SNOW = rgb(222, 227, 235)
OCHRE = rgb(118, 107, 75), rgb(178, 166, 122), rgb(38, 34, 24)
LARGE = [(6.5, -8.5, 9.5, 10., 21., 0, dict(top=.42, slope=(.3, .7), lean=(-1., -2.5), belt=.16)), (-9.5, -9.5, 6., 6.5, 22., 0, dict(top=.24, lean=(1.6, 1.4), belt=.35, sides=5)), (-5., 10.5, 8.5, 7.5, 8., 0, dict(top=.3, slope=(.2, -.2), lean=(2., -2.), belt=.35, sides=5))]
SMALL = [(1.5, 5.5, 9.5, 9.5, 11.5, 0, dict(top=.3, slope=(-.4, .4), lean=(1., 1.5), belt=.2)), (14., -7.5, 7., 7.5, 6.5, 0, dict(top=.34, slope=(.3, .4), belt=.2)), (-15., -4., 5.5, 5., 8.5, 0, dict(top=.12, lean=(1., 1.), belt=.35, sides=5))]
MIDDLE = [(3.5, 4.5, 9.5, 8.5, 7.5, 0, dict(top=.2, slope=(.4, .1), lean=(-4., -1.5), belt=.16, layers=(9., 20.))), (-7.5, -7., 6., 6.5, 6.5, 0, dict(top=.3, slope=(-.3, .4), belt=.22)), (-9., 7., 3.5, 4., 4.5, 0, dict(top=.3, slope=(.1, 0.), belt=.45, sides=5))]
ALL = {name: group(part, rocks, *OCHRE, seed, 'scluster' in name) for name, part, rocks, seed in (('pmlclusters', 'PMLCLUSTERS', LARGE, 3), ('pmlsclusters', 'PMLSCLUSTERS', LARGE, 3), ('pmcluster', 'PMCLUSTER', SMALL, 5), ('pmsscluster', 'PMSSCLUSTER', SMALL, 5), ('pmmcluster', 'PMMCLUSTER', MIDDLE, 7), ('pmmscluster', 'PMMSCLUSTER', MIDDLE, 7))}

def cut(faces, n, d):
    """What is left of a body with flat faces behind the plane `at @ n = d`, closed again where it was cut. Nothing if nothing is left."""
    made, rim = [], []
    for f in faces:
        k = f @ n - d; out = []
        for p, q, s, t in zip(f, np.roll(f, -1, 0), k, np.roll(k, -1)):
            if s <= 0: out.append(p)
            if (s < 0) != (t < 0) and s != t: x = p + (q - p) * s / (s - t); out.append(x); rim.append(x)
        if len(out) > 2: made.append(np.array(out))
    if len(rim) > 2 and made:
        rim = np.array(rim); m = rim.mean(0); x = unit(np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0))); y = np.cross(n, x); rim = rim[np.argsort(np.arctan2((rim - m) @ y, (rim - m) @ x))]; rim = rim[np.linalg.norm(rim - np.roll(rim, 1, 0), axis=1) > 1e-4]
        if len(rim) > 2: made.append(rim)
    return made

def burst(a, b, h, seed, size, lie, loose=.1, gone=.16, top=.5):
    """A rock that has burst where it stood: half as long and wide as a and b, h high. It breaks along its layers and across them into pieces of about `size`, until none is larger; each has slid a little, so there are ledges, and it is dark between them. lie: the matrix whose third row looks across the layers.
    loose: how far pieces slide, in parts of one. gone: how many at its rim have fallen off. top: how wide its upper end is, near 0 a spire. Out: a list of sheets for each piece."""
    g = np.random.default_rng(seed); sq = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; ring = lambda z: np.array([(x, y, z) for x, y in sq], float); lo, hi = ring(-.12), ring(1.); whole = [lo[::-1], hi] + [np.array([lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]]) for i in range(4)]
    for i in range(7): w = i * 2 * np.pi / 7 + g.uniform(-.35, .35); z = (1 - top) * g.uniform(.3, 1.); whole = cut(whole, unit(V(np.cos(w), np.sin(w), z)), (g.uniform(.84, 1.) + z * g.uniform(.0, .22)) / np.hypot(1, z))
    for i in range(2): w = g.uniform(0, 6.3); whole = cut(whole, unit(V(.35 * np.cos(w), .35 * np.sin(w), 1)), g.uniform(.84, .96))
    whole = [f * V(a, b, h) for f in whole]; todo, done = [whole], []
    while todo:
        q = todo.pop(); P = np.concatenate(q); long = np.ptp(P @ lie.T, axis=0) / (size * V(1.3, 1., .72) * g.uniform(.9, 1.5)); k = long.argmax()
        if long[k] < 1 or len(done) + len(todo) > 90: done.append(q); continue
        n = unit(lie[k] + g.normal(0, .13 if k == 2 else .24, 3)); t = P @ n; d = t.min() + np.ptp(t) * g.uniform(.34, .66); todo += [x for x in (cut(q, n, d), cut(q, -n, -d)) if len(x) > 3]
    out, at = [], []
    for q in done:
        P = np.concatenate(q); m = P.mean(0); far = np.hypot(m[0] / a, m[1] / b); wide = np.ptp(P, axis=0).max()
        if g.uniform() < gone and len(done) > 3 and (far > .45 or m[2] > .6 * h): continue
        slid = g.normal(0, loose, 3) * V(1, 1, .3) * wide + V(m[0], m[1], 0) * g.uniform(-.06, .1); R = turned(('z', g.normal(0, 60 * loose)), ('x', g.normal(0, 34 * loose)), ('y', g.normal(0, 34 * loose)))
        for i in range(2 if len(done) > 5 else 4):                       # corners are knocked off
            n = unit(g.normal(0, 1, 3) + V(m[0] / a, m[1] / b, .7)); t = P @ n; q = cut(q, n, t.max() - np.ptp(t) * g.uniform(.05, .24))
        out.append([(f - m) @ R.T * (1 - min(.5 / wide, .1)) + m + slid for f in q])
    P = np.concatenate([f for q in out for f in q]); lo, hi = P.min(0), P.max(0); k = V(2 * a, 2 * b, h) / V(*(hi - lo)[:2], hi[2]); mid = V(*(lo + hi)[:2] / 2, 0); made = []
    for q in out:
        sheets = []
        for f in q:
            f = (f - mid) * k; f = f[np.linalg.norm(f - np.roll(f, 1, 0), axis=1) > .02]
            if len(f) < 3: continue
            n = area(f); w = np.linalg.norm(n)
            if w < .02 or n[2] / w < -.75: continue
            sheets.append(face(f, n / w))
        made.append(sheets)
    return [q for q in made if q]

def cracks(P, size, seed):
    """How far a place is from the next crack, in parts of `size`: the walls between cells that lie about by chance."""
    p = P / size; cell = np.floor(p); least = np.full((2, len(p)), 9.)
    for i in range(27): q = cell + (i // 9 - 1, i // 3 % 3 - 1, i % 3 - 1); at = q + .5 + .8 * (np.c_[chance(q[:, 0] + seed, q[:, 1], q[:, 2]), chance(q[:, 0] + seed + 7.7, q[:, 1], q[:, 2]), chance(q[:, 0] + seed + 3.1, q[:, 1], q[:, 2])] - .5); d = np.linalg.norm(p - at, axis=1); least[1] = np.where(d < least[0], least[0], np.minimum(least[1], d)); least[0] = np.minimum(least[0], d)
    return least[1] - least[0]

BROWN = rgb(158, 142, 104), rgb(192, 176, 134), rgb(56, 48, 36), rgb(140, 138, 62), rgb(140, 130, 138)

def broken(colours, seed, lie, size):
    """The paint of a rock that has burst: each piece a little lighter or darker than the next one, layers, cracks that run mostly along them, lichen on what looks up, dark at the foot and where pieces meet."""
    tone = np.random.default_rng(seed).uniform(.76, 1.); base, pale, dark, moss, grey = colours
    def skin(c):
        q = c.P @ lie.T; up = c.N[:, 2]; far = cloud(q * V(.16, .16, .5), 1., seed, 2); thin = cloud(q * V(.5, .5, 1.5), 1., seed + 5, 3); rag = V(1, 1, 1) * 1.1 * (cloud(c.P, .5, seed + 8, 2)[:, None] - .5); c.lay(c.all, base * tone * (1 + .9 * (far[:, None] - .5) + 1.3 * (thin[:, None] - .5)))
        c.lay(.25 * step(.2, .95, up + 1.1 * (thin - .5)), pale * tone); c.lay(.55 * step(.5, .66, cloud(c.P, .3, 30, 3)) * step(-.3, .5, up), moss); c.lay(.5 * step(.54, .68, cloud(c.P, .2, 31, 3)), grey)
        gap = cracks(q * V(.7, .7, 1.5) + 2 * rag, size, 5); c.lay(.3 * step(.11, .02, cracks(q * V(.8, .8, 1.5) + 1.5 * rag, size * .42, 9)), dark); c.lay(.6 * step(.1, .02, gap), dark); c.lay(.4 * step(.56, .7, thin) * step(.4, .6, far), dark); c.lay(.45 * step(.9, .0, c.edge + 1.4 * (thin - .5)) * step(.6, .1, up), dark); c.lay(.5 * step(2.4, -.4, c.z + 2. * (thin - .5)), dark); c.rough[:] = .95; c.lies -= 1          # no snow stays on them, as on the old ones: in patches it is a cow's hide
    return skin

def worn_rock(a, b, h, seed, edge=11., tall=False):
    """A boulder that wind and rain have rounded: half as long and wide as a and b, h high. Some broad flat places that run into each other without an edge, widest a little above the ground, drawn in at its foot, and one or two low ledges along its layers. edge: how clear the flat places are; tall: it stays wide far up, a standing stone."""
    g = np.random.default_rng(seed); n = 15; w = np.arange(n) * 2.39996 + g.uniform(-.35, .35, n); z = g.uniform(.0, .2, n) if tall else np.where(np.arange(n) < 7, g.uniform(-.2, .25, n), g.uniform(.35, .9, n)); N = np.r_[np.c_[np.cos(w) * np.sqrt(1 - z * z), np.sin(w) * np.sqrt(1 - z * z), z], [(.1, -.06, .99)]] / np.r_[g.uniform(.8, 1.04, n), .92][:, None]
    low = .2 if tall else .36; cols = 36; az = np.arange(cols) * 2 * np.pi / cols; ledges = np.sort(g.choice([.12, .34, .62], 2, False)) if not tall else np.array([.3, .7]); rows = np.unique(np.r_[np.linspace(-.85, 1.5, 15), ledges - .03, ledges + .03, np.pi / 2]); out = []
    for e in rows:
        bow = np.clip(np.cos(e), 0, 1) * (.1 * np.sin(az + seed) + .05 * np.sin(3 * az + 2 * seed)); t = e + bow; low_ = np.minimum(t, 0) / .85; flat = np.where(t > 0, np.cos(t), 1 - .13 * low_ ** 2); u = np.c_[np.cos(az) * flat, np.sin(az) * flat, np.where(t > 0, np.sin(t), .3 * low_)]; far = (np.maximum(u @ N.T, 0) ** edge).sum(1) ** (-1 / edge); far = far * (1 + .1 * (cloud(u * 1.7 + seed, 1., seed, 2) - .5))
        for i, l in enumerate(ledges): far = far * (1 - .075 * (e > l) * step(-.3, .5, np.sin(az + 2.4 * i + seed)) * step(1.45, .8, e))
        out.append(u * far[:, None])
    P = np.array(out); P[-1] = P[-1].mean(0); k = np.abs(P[..., :2]).reshape(-1, 2).max(0); P[..., :2] = (P[..., :2] - (P[..., :2].reshape(-1, 2).max(0) + P[..., :2].reshape(-1, 2).min(0)) / 2) / np.ptp(P[..., :2].reshape(-1, 2), axis=0) * 2 * V(a, b); up = P[..., 2]; P[..., 2] = np.where(up > 0, up / up.max() * h * (1 - low), np.maximum(up / .3, -1.) * (h * low + 1.5)) + low * h
    return soft(P, True)

def weathered(colours, seed, lie, h, size):
    """The paint of a worn boulder: calm and dark, its layers as fine lines, a few of them open, one or two long cracks, soft light on its back, dark at its feet."""
    g = np.random.default_rng(seed); base, pale, dark, moss, grey = colours; cut = [(unit(V(*g.normal(0, 1, 2), g.normal(0, .5))), g.uniform(-.3, .3)) for _ in range(2)]
    def skin(c):
        q = c.P @ lie.T; up = c.N[:, 2]; large = cloud(c.P, .07, seed, 2); fine = cloud(q * V(.16, .16, 1.5), 1., seed + 1, 3); c.lay(c.all, base * (1 + .5 * (large - .5) + 1.8 * (fine - .5) + .7 * (cloud(q * V(.5, .5, 3.), 1., seed + 3, 2) - .5))[:, None])
        c.lay(.3 * step(.15, 1., up), pale); c.lay(.4 * step(.52, .68, cloud(c.P, .16, 30, 3)) * step(-.2, .6, up), moss); c.lay(.35 * step(.54, .7, cloud(c.P, .12, 31, 3)), grey)
        open_ = np.abs(cloud(q * V(.17, .17, .62), 1., seed + 7, 3) - .5); c.lay(.62 * step(.034, .01, open_), dark); across = np.abs(cloud(q * V(.5, .5, .2), 1., seed + 9, 3) - .5); c.lay(.45 * step(.026, .008, across), dark)
        for n, d in cut: way = np.abs(c.L @ n - d * size + size * .5 * (cloud(c.P, .5 / size * 3, seed + 12, 3) - .5)); c.lay(.62 * step(.5, .15, way) * step(.35, .55, cloud(c.P, .09, seed + 14, 2)), dark)
        c.lay(.62 * step(.34 * h, 0., c.z + .12 * h * (fine - .5)), dark); c.col = c.col * ((.88 if h < 32 else .74) * (.66 + .34 * step(-.1, .8, up)))[:, None]; c.lies -= 1; c.rough[:] = .95          # it is its back that the light lies on
    return skin

def boulders(part, groups, size=512, gone=(), lean=(16., 40.)):
    """Brown rocks as they lie on dry maps. The large ones, some as large as a house, are round and worn; the small ones between them have burst by heat and frost: flat faces, ledges, darkness between the pieces. All of one heap are of one stone: their layers lean the same way. groups: (x, y, half its length, half its width, height, turn): what is twice as high as wide is a spire.
    lean: by how much the layers lean, and which way."""
    def make():
        v = Thing(size=size, side=.88, deep=.36, rim=0., dusty=0., bright=.88); v.on(part); v.without = list(gone); lie = turned(('y', lean[0]), ('z', lean[1])).T
        for i, (x, y, a, b, h, turn) in enumerate(groups):
            k = i * 13 + len(groups) * 7; spire = h > 2.2 * min(a, b); R = turned(('z', turn)); wide = (a * b) ** .5; piece = max(wide * 1.3, 8.); mine = lie @ R
            if min(a, b) >= 10.5 or spire or h > 14:
                v.add(worn_rock(a, b, h, k, 9. if spire else 11., spire), weathered(BROWN, k, lie, h, wide), put((x, y, 0), R)); continue
            for j, sheets in enumerate(burst(1.05 * a, 1.05 * b, h, k, piece, mine, .075, .1)):
                mid = np.concatenate([sh.at for sh in sheets]).mean(0)
                for sh in sheets: sh.normal = unit(.66 * sh.normal + .34 * unit(sh.at - mid))          # its edges catch no hard light
                v.add(sheets, broken(BROWN, k * 31 + j, lie, piece * .55), put((x, y, 0), R))
        return v
    return make

ALL |= {f'prg{n:02d}': boulders(f'PRG{n:02d}', rocks, size, ['PRG01_SHADOW'] if n == 15 else ()) for n, size, rocks in (
    (2, 512, [(-26, 15, 7, 5, 7, 20), (-16, -6, 6, 7, 5, 0), (9, 13, 4, 5, 4.5, 30), (-21, 10, 4, 3.5, 4.5, 0), (27, -4, 4, 3, 5, 10), (4, -9, 7, 5, 7, 10), (15, -12, 4, 4.5, 4.5, 40), (5, 7, 4, 3.5, 4.5, 0), (-15, 8, 3.5, 3.5, 4, 0), (-8, -7, 4, 4, 3.5, 20), (35, -4, 4, 3.5, 5, 0), (-10, 3.5, 4, 3.5, 4.5, 0), (20, 9.5, 4, 4.5, 5, 0), (12.5, 3, 4.5, 4, 5.5, 20), (20.5, -4.5, 4.5, 4.5, 6, 0), (4, -21.5, 4.5, 4.5, 6, 0)]),
    (3, 1024, [(6, -11, 30, 40, 20, 12), (4, 18, 17, 34, 26, 0), (-3, -22, 11, 15, 30, 10), (28, -28, 16, 12, 15, 20), (-41, 46, 11, 10, 3.5, 30), (19, 18, 11, 10, 20, 0)]),
    (4, 1024, [(6, -11, 30, 40, 20, 12), (-46, -4, 22, 16, 14.5, 10), (13, 50, 11, 11, 7, 0), (-12, -57, 8, 8, 4, 20), (5, -37, 15, 16, 17, 0), (-41, 46, 11, 10, 3.5, 30), (19, 18, 11, 10, 20, 0), (-3, 15, 12, 17, 26, 0)]),
    (5, 1024, [(-38, 5, 28, 19, 18, 15), (11, -31, 13, 14, 9, 30), (-51, 57, 13, 12, 4.5, 40), (21, -12, 10, 10, 5, 0), (23, 22, 14, 13, 4, 20), (-4, 18, 14, 21, 10, 15), (63, -3, 18, 15, 10, 20), (62, 33, 6, 8, 9, 0), (35, -27, 5, 6, 4.5, 0), (98, 46, 6, 5, 4.5, 0), (1, 62, 6, 5, 4.5, 20), (21, -37, 6, 5, 8, 0), (-9, 44, 10, 10, 11, 0), (-12, -3, 12, 12, 11, 20), (80, 12, 8, 8, 8, 0), (80, -19, 8, 7, 6, 0), (38, 20, 9, 9, 6, 0)]),
    (6, 1024, [(1, 2, 19, 22, 21, 15), (28, -20, 15, 11, 9, 160), (-34, 25, 11, 9, 5, 20), (-27, 1, 17, 15, 10, 10), (41, -4, 6, 8, 9, 0), (-6, -2, 6, 8, 29, 0), (-21, -19, 5, 6, 4.5, 0), (-14, -26, 5, 6, 8, 0), (21, 15, 10, 10, 9, 0)]),
    (7, 512, [(16, 20, 19, 13, 7, 15), (-38, 3, 11, 9, 9, 10), (28, -14, 7, 7, 6, 30), (39, -40, 6, 8, 9, 0), (18, 41, 5, 5.5, 5, 0), (21, -19, 5, 5, 5, 0), (5, -13, 5, 6, 4.5, 0), (-23, 20, 5.5, 5.5, 5, 0), (-37, -62, 5, 6, 5, 0), (-6, 16, 11, 9, 9.5, 0), (6, 2, 10, 9, 8.5, 0), (-11, 34, 8, 8, 8, 0), (43, 3, 16, 8, 9, 45)]),
    (8, 1024, [(21, 29, 13, 19, 10.5, 0), (20, -20, 24, 18, 16.5, 15), (32, 7, 17, 24, 28, 0), (47, 19, 11, 12, 12, 0), (4, 10, 7, 6.5, 6, 0), (46, -28, 4.5, 4, 4, 0), (-1, 18, 5, 5, 4.5, 0), (5, -36, 7, 10, 9, 0)]),
    (9, 1024, [(-8, 0, 21, 19, 66, 10), (1, -36, 13, 13, 41, 0), (27, 11, 9, 9, 44, 0), (12, -43, 6, 5, 24, 0), (-22, -17, 7, 9, 14, 0), (-29, 6, 8, 10, 40, 0)]),
    (10, 1024, [(-5, -5, 18, 13, 71, 10), (5, -33, 9, 15, 31, 0), (27, 11, 9, 9, 34, 0), (22, -16, 6, 5, 12, 0), (-2, 11, 6, 5, 12, 0), (-16, -17, 9, 7.5, 14, 0), (30, -17, 3, 3, 4.5, 0), (-15, 15, 3, 3, 4.5, 0)]),
    (11, 1024, [(-4, 1, 14, 12, 66, 10), (16, -10, 5.5, 5, 49, 0), (-4, 18, 5, 5.5, 29, 0), (10, 7, 6, 5, 12, 0), (18, -16, 6, 5, 12, 0), (-8, -16, 8, 8, 14, 0), (11, -20, 3, 3, 4.5, 0), (19, -3, 3, 3, 4.5, 0), (-21, -4, 3, 3, 4.5, 0)]),
    (12, 1024, [(-4, 1, 9, 7.5, 57, 0), (8.5, -3, 8, 8, 47, 0), (-23, 7.5, 6.5, 5, 28, 0), (5, -13, 5, 6, 12, 0), (10, 7, 6, 5, 12, 0), (-9, -13, 6.5, 8, 9, 0), (11, -20, 3, 3, 4.5, 0), (19, -3, 3, 3, 4.5, 0), (-21, -4, 3, 3, 4.5, 0)]),
    (13, 1024, [(2, 2, 34, 39, 36, 0), (9, 58, 16, 17, 14, 20), (-16, 48, 9, 9, 11, 0), (20, -28, 14, 11, 15, 0)]),
    (14, 512, [(-52, 31, 12, 9, 13.5, 20), (-25, -7, 11, 12, 9.5, 20), (-20, 16, 7, 8, 9, 0), (-43, 21, 7, 6, 9, 0), (49, -17, 7, 5, 6.5, 10), (-2, -7, 12, 9, 10.5, 10), (30, -23, 7, 8, 9, 0), (10, 15, 6, 6, 6.5, 0), (71, -8, 6.5, 5.5, 7, 0), (-30, 17, 6, 6, 8, 0), (-12, -19, 4, 3.5, 4, 0), (-20, -29, 6, 6, 6.5, 0), (33, -10, 7, 6, 9, 0), (53, -31, 9, 9, 9, 0), (52, -5, 8, 7, 10, 0), (61, 1, 7, 7, 8, 0), (25, 6, 9, 7, 10, 20), (-31, 29.5, 8, 7, 9, 0)]),
    (15, 1024, [(-42, 10, 26, 46, 31, 12), (12, -45, 46, 28, 30, -12), (39, 32, 31, 25, 23, 50), (86, -52, 18, 22, 21, 10), (-85, 38, 21, 17, 20, 10), (-47, -54, 12, 10, 11, 0), (62, -64, 8, 7, 7, 0)]),
    (16, 512, [(-11, -7, 18, 14, 10, 20), (45, -8, 12, 9, 12, 0), (-12, 28, 6, 8, 9, 0), (26, -20, 5, 6, 8, 0), (-14, -40, 6, 5, 8, 0), (17, 32, 6, 5, 8, 0), (-3, 32, 6, 5, 8, 0), (-47, 20, 6, 5, 8, 0), (9, -31, 8, 8, 6.5, 0), (-39, 12, 8, 8, 11, 0), (12, -10, 10, 9, 12.5, 0), (24, 3, 8, 8, 11, 0), (-28, 21, 10, 9, 10, 0), (5.5, 7.5, 8, 7, 10, 0)]),
    (17, 512, [(8, 5, 13, 10, 5, 10), (-30, -6, 8, 6, 6, 0), (16, -18, 4.5, 5, 4, 0), (2, 28, 4, 3.5, 3.5, 0), (-37, -28, 4, 3.5, 3.5, 0), (11, -22, 4, 3.5, 3.5, 0), (37, -5, 4, 3.5, 3.5, 0), (-20, 5, 4, 4, 3.5, 0), (-8, 3, 8, 6, 6.5, 0), (-14, -10, 6, 5.5, 5.5, 0), (1, -7, 7, 7, 6, 0), (-12, 15, 6, 6, 5.5, 0), (27, -6, 12, 7, 6.5, 55)]),
    (18, 512, [(16, 20, 19, 13, 7, 15), (-16, -15, 11, 9, 9, 10), (53, 29, 7, 7, 6, 30), (-12, 0, 6, 5, 5, 0), (-23, 9, 6, 5, 5, 0), (46, 23, 6, 5, 5, 0), (58, 5, 6, 5, 5, 0), (-23, 20, 5.5, 5.5, 5, 0), (-6, 16, 11, 9, 9.5, 0), (23, -5, 9, 8, 8, 0), (6, 2, 10, 9, 8.5, 0), (24, -22, 8, 8, 8, 0), (43, 2, 15, 9.5, 9.5, 50)]))}
