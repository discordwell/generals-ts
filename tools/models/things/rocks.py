# Groups of rocks. The grey ones have broken with flat faces, and show the layers in which their stone was laid down; snow and sand come to lie on them by the map. The brown ones (`outcrop`) are of several kinds: crags, blocks, boulders, stones.
from things.things import *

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

def cracks(P, size, seed):
    """How far a place is from the next crack, in parts of `size`: the walls between cells that lie about by chance."""
    p = P / size; cell = np.floor(p); least = np.full((2, len(p)), 9.)
    for i in range(27): q = cell + (i // 9 - 1, i // 3 % 3 - 1, i % 3 - 1); at = q + .5 + .8 * (np.c_[chance(q[:, 0] + seed, q[:, 1], q[:, 2]), chance(q[:, 0] + seed + 7.7, q[:, 1], q[:, 2]), chance(q[:, 0] + seed + 3.1, q[:, 1], q[:, 2])] - .5); d = np.linalg.norm(p - at, axis=1); least[1] = np.where(d < least[0], least[0], np.minimum(least[1], d)); least[0] = np.minimum(least[0], d)
    return least[1] - least[0]

BROWN = rgb(158, 142, 104), rgb(192, 176, 134), rgb(56, 48, 36), rgb(140, 138, 62), rgb(140, 130, 138)

def hewn(a, b, h, seed, form, faces=8, cols=40, tip=(0., 0.), slope=(0., 0.), clefts=3, ledges=.13, jag=.05, foot=1.5, crisp=40):
    """A rock that frost has split: half as long and wide as a and b, h high, flat broken faces that meet in edges, upright clefts between some of them, and ledges where a piece has come off.
    form: (height, width) in parts of one from foot to top, a crag goes in towards its top and a block overhangs. tip: how far its top stands aside, slope: how much its top falls along x and y, clefts: how many, ledges: how deep, jag: how ragged. foot: how far it goes into the ground, crisp: how clear its edges are, 10 for what is worn."""
    g = np.random.default_rng(seed); form = np.array(form, float); K = len(form); w = (np.arange(faces) + g.uniform(-.34, .34, faces)) * 2 * np.pi / faces; far = form[:, 1:] * g.uniform(.84, 1.06, (K, faces)) * g.uniform(.84, 1., faces); at = form[:, :1] + np.r_[np.zeros((1, faces)), g.uniform(-.09, .09, (max(K - 2, 0), faces)), np.zeros((1, faces))]
    steps = np.sort(g.uniform((.16, .42, .66), (.34, .6, .84))); mine = g.integers(0, 3, faces); deep = ledges * g.uniform(.2, 1.3, faces); rows = np.unique(np.r_[np.linspace(0, 1, max(6, cols // 4)), steps - .012, steps + .012] if ledges else np.linspace(0, 1, max(6, cols // 4)))
    c = (w[g.permutation(faces)[:clefts]] + np.pi / faces + g.uniform(-.12, .12, clefts)) % (2 * np.pi); c_deep, c_low, c_high = g.uniform(.14, .29, clefts), g.uniform(-.2, .25, clefts), g.uniform(.6, 1.2, clefts); az = np.sort(np.r_[np.arange(cols) * 2 * np.pi / cols, c, c - .12, c + .12])
    way, drop = g.uniform(0, 6.3), g.uniform(.05, .14) * (form[-1, 1] < .5)
    def ring(az, z):
        """All round at the height z, before it is made as long, wide and high as it should be."""
        d = np.array([np.interp(z, at[:, i], far[:, i]) for i in range(faces)]) * (1 - deep * (z > steps[mine])); off = np.abs((az[:, None] - c + np.pi) % (2 * np.pi) - np.pi); gap = c_deep * step(c_low - .08, c_low + .08, z) * step(c_high + .1, c_high - .25, z) * np.clip(1 - off / .12, 0, 1)
        r = ((np.maximum(np.cos(az[:, None] - w), 0) / d) ** crisp).sum(1) ** (-1 / crisp) * (1 - gap.sum(1)) * (1 + .03 * (z < .02)); q = az + .1 * np.sin(5 * z + seed) + .05 * np.sin(13 * z + 2 * seed); u = np.c_[np.cos(q) * r, np.sin(q) * r, np.full(len(q), z)]; u[:, :2] *= 1 + 2 * jag * (cloud(u * V(a, b, h) * .3 + seed, 1., seed, 2) - .5)[:, None]
        u[:, 2] -= drop * step(.72, 1., z) * (.5 - .5 * np.cos(az - way) + .35 * np.sin(3 * az + seed)); return u          # its point broke off aslant
    def bent(P): P = P - V(0, 0, 1) * (step(.3, 1., P[..., 2]) * (P[..., :2] @ V(*slope)))[..., None]; P[..., :2] += V(*tip) * np.maximum(P[..., 2:], 0) ** 1.4; return P
    net = [ring(az, z) for z in rows]; last = net[-1]; mid = last.mean(0); lid = [mid + (last - mid) * V(k, k, 1) + np.c_[np.zeros((len(az), 2)), .6 * jag * (cloud(last * V(a, b, h) * .25 * k + seed, 1., seed + 1, 2) - .3)] for k in (.9, .5)] + [np.tile(mid + V(0, 0, .2 * jag), (len(az), 1))]
    P = bent(np.array(net + lid)); lo, hi = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0); size = V(2 * a, 2 * b, h) / V(*(hi - lo)[:2], hi[2]); P = (P - V(*(lo + hi)[:2] / 2, 0)) * size; low = P[:1].copy(); low[..., 2] = -foot; P = np.concatenate([low, P]); made = soft(P, True)
    e = .006; n = np.cross(*(bent(np.array([ring(az + x, z + y) for z in rows])) * size - bent(np.array([ring(az - x, z - y) for z in rows])) * size for x, y in ((e, 0), (0, e)))); n = unit(n); hard = made[0].normal.reshape(len(P), -1, 3).copy(); near = hard[1:1 + len(rows), :-1]; hard[1:1 + len(rows), :-1] = unit(near + n * 4. * step(.45, .75, (near * n).sum(-1))[..., None]); hard[-1] = unit(hard[-2, :-1].mean(0)); hard[:, -1] = hard[:, 0]; made[0].normal = hard.reshape(-1, 3); return made          # faces stay flat up to their edges

def split_stone(colours, seed, h, upright=True, bright=.94):
    """The paint of stone that has split: each rock a little lighter or darker than the next one, streaks that run down a crag and along a block, a few cracks the same way, lighter towards its top and where it looks up, dark at its feet. bright: against the lightest stone."""
    base, pale, dark, moss, grey = colours; tone = np.random.default_rng(seed).uniform(.9, 1.06); long = V(1, 1, .2) if upright else V(.45, .45, 1.2)
    def skin(c):
        up = c.N[:, 2]; high = np.clip(c.z / h, 0, 1); large = cloud(c.P * V(1, 1, .5), .12, seed, 2); streak = cloud(c.P * long * .55, 1., seed + 1, 3); fine = cloud(c.P * (1 + long) * .5, .85, seed + 3, 3); rag = 4.5 * (cloud(c.P, .2, seed + 8, 3)[:, None] - .5); c.lay(c.all, base * tone * (1 + .6 * (large - .5) + 1.8 * (streak - .5) + 1.35 * (fine - .5) + .3 * (high - .5))[:, None])
        c.lay(.4 * step(.1, .9, up + .9 * (streak - .5)) + .25 * step(.45, 1., high), pale * tone); c.lay(.4 * step(.52, .68, cloud(c.P, .2, 30, 3)) * step(-.6, .5, up), moss); c.lay(.45 * step(.52, .7, cloud(c.P, .14, 31, 3)), grey)
        size = np.clip(.22 * h, 3.5, 9.) if upright else 9.; c.lay((.6 if upright else .42) * step(.085, .015, cracks(c.P * long + rag * (.4 + .6 * long), size, 5)) * step(.3, .55, cloud(c.P, .1, seed + 14, 2)) * (step(.9, .5, up) if upright else 1), dark); c.lay(.4 * step(.56, .7, fine) * step(.5, .62, streak), dark)
        c.lay(.4 * step(.3 * min(h, 30), 0., c.z + 4 * (large - .5)), dark); c.col = c.col * (.84 if upright else bright * (1 - .26 * step(.3, .95, up)[:, None])); c.lies -= 1; c.rough[:] = .95          # what looks up has the whole sun in a match
    return skin

def worn_rock(a, b, h, seed, edge=11.):
    """A boulder that wind and rain have rounded: half as long and wide as a and b, h high. Some broad flat places that run into each other without an edge, widest a little above the ground, drawn in at its foot, and one or two low ledges along its layers. edge: how clear the flat places are."""
    g = np.random.default_rng(seed); n = 15; w = np.arange(n) * 2.39996 + g.uniform(-.35, .35, n); z = np.where(np.arange(n) < 7, g.uniform(-.2, .25, n), g.uniform(.35, .9, n)); N = np.r_[np.c_[np.cos(w) * np.sqrt(1 - z * z), np.sin(w) * np.sqrt(1 - z * z), z], [(.1, -.06, .99)]] / np.r_[g.uniform(.8, 1.04, n), .92][:, None]
    low = .36; cols = 36; az = np.arange(cols) * 2 * np.pi / cols; ledges = np.sort(g.choice([.12, .34, .62], 2, False)); rows = np.unique(np.r_[np.linspace(-.85, 1.5, 15), ledges - .03, ledges + .03, np.pi / 2]); out = []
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
        c.lay(.62 * step(.34 * h, 0., c.z + .12 * h * (fine - .5)), dark); c.col = c.col * (.88 * (.66 + .34 * step(-.1, .8, up)))[:, None]; c.lies -= 1; c.rough[:] = .95          # it is its back that the light lies on
    return skin

KINDS = dict(                                                            # what a rock of each kind is made with: its outline from foot to top, and how finely
    spire=dict(form=((0, 1), (.46, .94), (.78, .7), (1, .22)), faces=9, cols=42, clefts=4), crag=dict(form=((0, 1), (.46, .9), (.78, .58), (1, .14)), faces=8, cols=38), needle=dict(form=((0, 1), (.34, .72), (.7, .38), (1, .08)), faces=7, cols=32, clefts=2),
    block=dict(form=((0, .9), (.5, .95), (.8, 1), (1, .82)), faces=9, cols=48, clefts=4, ledges=.06, jag=.1), bank=dict(form=((0, 1), (.4, .98), (.75, .8), (1, .5)), faces=8, cols=32, clefts=2, ledges=.07, jag=.12),
    dome=dict(form=((0, 1.2), (.14, 1.04), (.42, .93), (.76, .72), (1, .38)), faces=11, cols=54, clefts=2, ledges=.035, jag=.05, crisp=12),
    slab=dict(form=((0, .9), (.5, 1), (1, .92)), faces=9, cols=32, clefts=0, ledges=0, foot=.4, jag=.04))

def outcrop(part, rocks, size=512, gone=(), lean=(16., 40.)):
    """Brown rocks as they lie on dry maps, each of its kind: crags that stand upright and end in a broken point, steep blocks with slabs on them, boulders that wind and rain have rounded, and between them stones with a blunt point. rocks: (x, y, half its length, half its width, height, turn, kind, {more}); who has no kind is a `stone`, or a `bank` if it is large. More is what `hewn` takes, and `on`: (how high it lies, by how much it is tilted, which way).
    lean: by how much the layers of boulders lean, and which way."""
    def make():
        v = Thing(size=size, side=.88, deep=.36, rim=0., dusty=0., bright=.88); v.on(part); v.without = list(gone); v.whole = (part,); lie = turned(('y', lean[0]), ('z', lean[1])).T
        for i, (x, y, a, b, h, turn, *more) in enumerate(rocks):
            k = i * 13 + len(rocks) * 7; kind = more[0] if more else 'bank' if min(a, b) >= 10 and h < .8 * min(a, b) else 'stone'; own = dict(more[1]) if more[1:] else {}; z, tilt, way = own.pop('on', (0, 0, 0)); M = put((x, y, z), turned(('z', turn - way), ('y', tilt), ('z', way)))
            if kind == 'round': v.add(worn_rock(a, b, h, k), weathered(BROWN, k, lie, h, (a * b) ** .5), M)
            elif kind == 'stone': g = np.random.default_rng(k); v.add(boulder(.92 * a, .92 * b, h, k, **dict(top=g.uniform(.12, .36), slope=g.uniform(-.5, .5, 2), lean=g.uniform(-.25, .25, 2) * (a, b), belt=g.uniform(.2, .45), sides=6) | own), split_stone(BROWN, k, h, False, .78), M)
            else: v.add(hewn(a, b, h, own.pop('seed', k), **KINDS[kind] | (dict(slope=np.random.default_rng(k).uniform(-.35, .35, 2)) if kind == 'bank' else {}) | own), split_stone(BROWN, k, z + h, kind in ('spire', 'crag', 'needle'), dict(bank=.8, dome=1.08).get(kind, .94)), M)
        return v
    return make

ALL |= {f'prg{n:02d}': outcrop(f'PRG{n:02d}', rocks, size, ['PRG01_SHADOW'] if n == 15 else ()) for n, size, rocks in (
    (2, 512, [(-26, 15, 7, 5, 7, 20), (-16, -6, 6, 7, 5, 0), (9, 13, 4, 5, 4.5, 30), (-21, 10, 4, 3.5, 4.5, 0), (27, -4, 4, 3, 5, 10), (4, -9, 7, 5, 7, 10), (15, -12, 4, 4.5, 4.5, 40), (5, 7, 4, 3.5, 4.5, 0), (-15, 8, 3.5, 3.5, 4, 0), (-8, -7, 4, 4, 3.5, 20), (35, -4, 4, 3.5, 5, 0), (-10, 3.5, 4, 3.5, 4.5, 0), (20, 9.5, 4, 4.5, 5, 0), (12.5, 3, 4.5, 4, 5.5, 20), (20.5, -4.5, 4.5, 4.5, 6, 0), (4, -21.5, 4.5, 4.5, 6, 0)]),
    (3, 1024, [(-3, 0, 25, 32, 22.5, 0, 'block', dict(slope=(.1, -.05))), (14, -36, 30, 17, 16, 8, 'block', dict(slope=(.1, .1))), (3, 17, 16, 39, 4.5, -8, 'slab', dict(on=(22.6, 4, 80))), (-3, -26, 12, 18, 4.5, 14, 'slab', dict(on=(23.4, 11, -75))), (-41, 46, 11, 10, 6, 30)]),
    (4, 1024, [(-2, 1, 25, 33, 21, 0, 'block', dict(slope=(.06, -.1))), (12, -39, 25, 18, 15.5, 10, 'block', dict(slope=(.1, .1))), (10, 15, 17, 20, 4, 20, 'slab', dict(on=(20.5, 5, 60))), (-39, -5, 13, 15, 14, 0, 'bank'), (-59, -1, 9, 10, 9, 0), (-41, 44, 11, 11, 6, 30), (10, 48, 12, 8, 7, 45), (-15, -57, 7, 8, 5, 20)]),
    (5, 1024, [(-38, 5, 28, 19, 18, 15), (11, -31, 13, 14, 9, 30), (-51, 57, 13, 12, 4.5, 40), (21, -12, 10, 10, 5, 0), (23, 22, 14, 13, 4, 20), (-4, 18, 14, 21, 10, 15), (63, -3, 18, 15, 10, 20), (62, 33, 6, 8, 9, 0), (35, -27, 5, 6, 4.5, 0), (98, 46, 6, 5, 4.5, 0), (1, 62, 6, 5, 4.5, 20), (21, -37, 6, 5, 8, 0), (-9, 44, 10, 10, 11, 0), (-12, -3, 12, 12, 11, 20), (80, 12, 8, 8, 8, 0), (80, -19, 8, 7, 6, 0), (38, 20, 9, 9, 6, 0)]),
    (6, 1024, [(0, 0, 18, 21, 20.5, 0, 'block'), (-7, -1, 6.5, 7, 10, 12, 'block', dict(on=(19.5, 0, 0), cols=24, clefts=1)), (-30, 1, 15, 15, 15, 0, 'bank', dict(slope=(-.55, 0), tip=(.3, 0))), (-33, 26, 13, 8, 5.5, 40), (30, -22, 16, 8, 8, -35, 'bank', dict(on=(0, -11, 0), foot=1.)), (40, -3, 7, 8, 9, 0), (19, 15, 13, 9, 10, 20, 'bank', dict(slope=(.3, .3), tip=(-.3, -.3))), (-20, -18, 5, 6, 5, 0), (-14, -26, 5, 6, 8, 0)]),
    (7, 512, [(16, 20, 19, 13, 7, 15), (-38, 3, 11, 9, 9, 10), (28, -14, 7, 7, 6, 30), (39, -40, 6, 8, 9, 0), (18, 41, 5, 5.5, 5, 0), (21, -19, 5, 5, 5, 0), (5, -13, 5, 6, 4.5, 0), (-23, 20, 5.5, 5.5, 5, 0), (-37, -62, 5, 6, 5, 0), (-6, 16, 11, 9, 9.5, 0), (6, 2, 10, 9, 8.5, 0), (-11, 34, 8, 8, 8, 0), (43, 3, 16, 8, 9, 45)]),
    (8, 1024, [(20, -24, 25, 20, 14, 10, 'block', dict(slope=(.05, -.1))), (36, 12, 20, 22, 28, 20, 'bank', dict(form=((0, .96), (.4, 1), (.75, .8), (1, .26)), cols=42, clefts=3, tip=(.1, .25))), (18, 35, 12, 13, 11, 0), (50, 15, 9, 12, 13, 0), (6, -40, 7, 7, 9, 0), (4, 7, 7, 6.5, 6, 0), (-1, 18, 5, 5, 4.5, 0), (45, -31, 4.5, 4, 4, 0)]),
    (9, 1024, [(-8, 0, 21, 20, 66, 10, 'spire', dict(tip=(.05, .05), form=((0, 1), (.46, .95), (.78, .74), (1, .34)))), (-28, 5, 9.5, 11, 47, 0, 'crag', dict(tip=(-.1, .1))), (27, 11, 7.5, 11, 44, 30, 'crag', dict(tip=(.25, .45))), (4, -30, 10.5, 9, 41, 40, 'crag', dict(form=((0, 1), (.6, .9), (1, .42)))), (-5, -41, 9, 8.5, 37, 20, 'crag', dict(form=((0, 1), (.6, .82), (1, .2)), tip=(0., -.1))), (12, -44, 5.5, 5.5, 25, 0, 'needle', dict(tip=(.1, .2))), (-22, -18, 7.5, 8.5, 15, 0)]),
    (10, 1024, [(-3, -4, 17, 15, 71, 10, 'spire', dict(tip=(-.05, .08), form=((0, 1), (.46, .94), (.78, .72), (1, .3)))), (-17, -3, 9, 12, 46, 0, 'crag', dict(tip=(-.2, .1))), (27, 11, 8, 10.5, 34, 30, 'crag', dict(tip=(.15, .4), form=((0, 1), (.6, .84), (1, .28)))), (4, -33, 8.5, 15, 31, 20, 'crag', dict(tip=(0., .35))), (22, -16, 5.5, 5, 13, 0, 'needle'), (-2, 12, 6, 5, 12, 0), (-16, -17, 9, 8, 15, 0), (30, -17, 3, 3, 5, 0), (-15, 15, 3, 3, 5, 0)]),
    (11, 1024, [(-2, 1, 12.5, 12, 66, 10, 'spire', dict(form=((0, 1), (.4, .84), (.72, .55), (1, .17)))), (-12, 2, 10, 11, 42, 0, 'crag', dict(tip=(-.1, .1))), (15, -9, 6, 6, 49, 0, 'needle', dict(tip=(.1, .1))), (-4, 18, 5.5, 6, 30, 0, 'needle', dict(tip=(0., .15))), (10, 7, 6, 5, 14, 0), (18, -16, 6, 5, 12, 0), (-9, -16, 9, 8, 17, 0), (11, -20, 3, 3, 5, 0), (20, -3, 3, 3, 5, 0), (-21, -4, 3, 3, 5, 0)]),
    (12, 1024, [(-4, 1, 9, 8.5, 57, 0, 'needle', dict(form=((0, 1), (.4, .76), (.75, .4), (1, .09)), cols=38, clefts=3, tip=(-.1, .1))), (8, -3, 7.5, 8, 47, 0, 'needle', dict(tip=(.05, .05))), (-11, 2, 6, 7, 35, 0, 'needle', dict(tip=(-.1, 0.))), (13, 1, 6, 6.5, 33, 0, 'needle', dict(tip=(.2, .1))), (-23, 7, 7, 5.5, 29, 0, 'needle', dict(tip=(-.5, .2))), (5, -13, 5, 6, 13, 0), (10, 7, 6, 5, 13, 0), (-9, -13, 7.5, 8.5, 13, 0), (11, -20, 3, 3, 5, 0), (19, -3, 3, 3, 5, 0), (-21, -4, 3, 3, 5, 0)]),
    (13, 1024, [(2, 2, 34, 39, 36, 0, 'dome'), (9, 58, 16, 17, 14, 20, 'dome'), (-16, 48, 9, 9, 11, 0), (20, -28, 14, 11, 15, 0, 'dome')]),
    (14, 512, [(-52, 31, 12, 9, 13.5, 20), (-25, -7, 11, 12, 9.5, 20), (-20, 16, 7, 8, 9, 0), (-43, 21, 7, 6, 9, 0), (49, -17, 7, 5, 6.5, 10), (-2, -7, 12, 9, 10.5, 10), (30, -23, 7, 8, 9, 0), (10, 15, 6, 6, 6.5, 0), (71, -8, 6.5, 5.5, 7, 0), (-30, 17, 6, 6, 8, 0), (-12, -19, 4, 3.5, 4, 0), (-20, -29, 6, 6, 6.5, 0), (33, -10, 7, 6, 9, 0), (53, -31, 9, 9, 9, 0), (52, -5, 8, 7, 10, 0), (61, 1, 7, 7, 8, 0), (25, 6, 9, 7, 10, 20), (-31, 29.5, 8, 7, 9, 0)]),
    (15, 1024, [(-42, 10, 26, 46, 31, 12, 'round'), (12, -45, 46, 28, 30, -12, 'round'), (39, 32, 31, 25, 23, 50, 'round'), (86, -52, 18, 22, 21, 10, 'round'), (-85, 38, 21, 17, 20, 10, 'round'), (-47, -54, 12, 10, 11, 0), (62, -64, 8, 7, 7, 0)]),
    (16, 512, [(-11, -7, 18, 14, 10, 20), (45, -8, 12, 9, 12, 0), (-12, 28, 6, 8, 9, 0), (26, -20, 5, 6, 8, 0), (-14, -40, 6, 5, 8, 0), (17, 32, 6, 5, 8, 0), (-3, 32, 6, 5, 8, 0), (-47, 20, 6, 5, 8, 0), (9, -31, 8, 8, 6.5, 0), (-39, 12, 8, 8, 11, 0), (12, -10, 10, 9, 12.5, 0), (24, 3, 8, 8, 11, 0), (-28, 21, 10, 9, 10, 0), (5.5, 7.5, 8, 7, 10, 0)]),
    (17, 512, [(8, 5, 13, 10, 5, 10), (-30, -6, 8, 6, 6, 0), (16, -18, 4.5, 5, 4, 0), (2, 28, 4, 3.5, 3.5, 0), (-37, -28, 4, 3.5, 3.5, 0), (11, -22, 4, 3.5, 3.5, 0), (37, -5, 4, 3.5, 3.5, 0), (-20, 5, 4, 4, 3.5, 0), (-8, 3, 8, 6, 6.5, 0), (-14, -10, 6, 5.5, 5.5, 0), (1, -7, 7, 7, 6, 0), (-12, 15, 6, 6, 5.5, 0), (27, -6, 12, 7, 6.5, 55)]),
    (18, 512, [(16, 20, 19, 13, 7, 15), (-16, -15, 11, 9, 9, 10), (53, 29, 7, 7, 6, 30), (-12, 0, 6, 5, 5, 0), (-23, 9, 6, 5, 5, 0), (46, 23, 6, 5, 5, 0), (58, 5, 6, 5, 5, 0), (-23, 20, 5.5, 5.5, 5, 0), (-6, 16, 11, 9, 9.5, 0), (23, -5, 9, 8, 8, 0), (6, 2, 10, 9, 8.5, 0), (24, -22, 8, 8, 8, 0), (43, 2, 15, 9.5, 9.5, 50)]))}
