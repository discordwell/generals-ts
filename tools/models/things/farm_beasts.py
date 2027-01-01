# Who works without an engine: a horse before a cart, an ox before a plough, a man on a rickshaw. The game moves them by its own bones: here are the joints of our beasts, each within half a unit of the bone whose name it has, and which of them carries what.
from things.farm_parts import *
from vehicles.kit import men

chain, pipe = men.chain, men.pipe
X, Y, Z = men.X, men.Y, men.Z
DUNG, HORN, HOOF = rgb(70, 56, 42), rgb(206, 192, 160), rgb(44, 38, 34)


def beast(size=512, joints=None, **look):
    """A `machine` with a skeleton. Its parts have names of their own, and `hold` says for each which joints carry it."""
    v = machine(size, **{**dict(side=.72, deep=.5, rim=.05, dusty=.05, snow=.3), **look}); v.joints, v.held = joints, {}; v.after = lambda path: hang(path, v.joints, v.held); return v

def part(v, name, hold): v.on(name); v.held[name] = hold if callable(hold) else men.solid(hold)

def skeleton(root, rows, above):
    """joints of `hang`: rows {name: place}; above {name: the joint that it hangs on}; a name without an entry hangs on the one before it."""
    out, last = {}, None
    for name, at in rows.items(): out[f'{root}{name}' if name[:1] != '!' else name[1:]] = (V(*at), None); last = name
    names = list(out); short = dict(zip(rows, names))
    for i, name in enumerate(rows): up = above.get(name, list(rows)[i - 1] if i else None); out[short[name]] = (out[short[name]][0], short[up] if up else None)
    return out

def body(rows, cols=12, n=2.2, more=1): return soft(rings(rows, cols, n, more), True)
def shut(rows, top=.3): """Rows of `body` closed at both ends: one sees them when the beast lies on its side. top: how far a leg goes on upwards, to a point within the trunk."""; return [*([(V(*rows[0][0]) + V(0, 0, top), .05, .05, .05)] if top else []), *rows, (rows[-1][0], .04, .04, .04)]
def rings(rows, cols=12, n=2.2, more=1):
    """The net of a limb or a trunk: rows of (place, how far it reaches ahead of its middle, behind it, to its sides), smooth from one to the next. What `ahead` is follows its course: for a leg that stands it is ahead, for a trunk that lies along X it is up."""
    c = np.array([r[0] for r in rows], float); t = unit(np.gradient(c, axis=0)); up = np.stack([-t[:, 2], t[:, 1] * 0, t[:, 0]], 1); up = np.where((np.abs(t[:, 2:]) > .7), np.stack([np.abs(t[:, 2]), t[:, 0] * 0, -t[:, 0] * np.sign(t[:, 2])], 1), up); turn = men.round_(cols)
    net = np.array([men.ring(c[i], r[1], r[2], r[3], r[3], n, turn, None, (unit(up[i]), (0, 1, 0))) for i, r in enumerate(rows)])
    if more > 1: k, _ = men.knots(net, False); net = men.curve(k, net, np.interp(np.arange((len(net) - 1) * more + 1) / more, np.arange(len(net)), k))
    return net

def section(top, low, side, widest=.45, n=2.1, cols=18):
    """A ring of a trunk, given as one draws it from the side: its highest and its lowest place, (x, z), half its width, and how far down from the top it is widest. n: how round its upper half is, 2 a circle, 1 a roof. The first corner lies below, the middle one on top."""
    top, low = V(top[0], 0, top[1]), V(low[0], 0, low[1]); mid = top + (low - top) * widest; up = unit(top - low); a = np.radians(np.array(men.round_(cols))); C, S = np.cos(a), np.sin(a); e = np.where(C > .01, 2 / n, 2 / 2.2); bend = lambda q: np.sign(q) * np.abs(q) ** e
    return mid + np.outer(bend(C) * np.where(C > 0, np.linalg.norm(top - mid), np.linalg.norm(low - mid)), up) + np.outer(bend(S) * side, V(0, 1, 0))

def grow(net, rows, cols, course, slant=(1, .6, .25)):
    """A leg that grows out of a trunk. rows, cols: which corners of its net, first and last, are the rim of the hole out of which it comes, three faces each way. course: (place, how far it reaches ahead, behind, to its sides), downwards; the first of them still follow the rim, by `slant`. Out: its net, whose first row is the rim."""
    (r, R), (c, C) = rows, cols; rim = np.array([net[R, j] for j in range(c, C + 1)] + [net[i, C] for i in range(R - 1, r, -1)] + [net[r, j] for j in range(C, c - 1, -1)] + [net[i, c] for i in range(r + 1, R)]); a = np.radians(45 - 30 * np.arange(12)); s = 1 if net[R, c, 1] > 0 else -1
    if s < 0: rim = np.roll(rim[::-1], 4, 0)                                  # on the right the outer side is the last column: both begin ahead and outside
    out = [rim]; mid = rim.mean(0)
    for k, (at, ahead, behind, side) in enumerate(course, 1): t = slant[k] if k < len(slant) else 0; out.append((V(*at) + np.stack([np.cos(a) * np.where(np.cos(a) > 0, ahead, behind), np.sin(a) * side * s, 0 * a], 1)) * (1 - t) + (rim - mid + V(*at)) * t)
    return np.array(out)

def one_skin(nets, holes=(), cuts=()):
    """Nets that touch, as one skin: where two of them have a corner in the same place, both look the same way there, so nobody sees a seam. holes: (rows, cols) of the first net that are left open for the others. cuts: rows at which the first one is cut into several sheets, so that each can have its own fineness. Out: a list of sheets, those of the first net first."""
    nets = [np.concatenate([q, q[:, :1]], 1) for q in nets]; sums, shown, key = {}, [], lambda p: tuple(np.round(p, 3))
    for k, q in enumerate(nets):
        mid = q[:, :-1].mean(1); mid = np.array([(mid[i] + mid[i + 1]) / 2 if 0 < i < len(q) - 2 else mid[2 if i == 0 else i - 1] for i in range(len(q) - 1)]); face_ = np.ones((q.shape[0] - 1, q.shape[1] - 1), bool)
        for (r, R), (c, C) in (holes if k == 0 else ()): face_[r:R, c:C] = False
        for i, j in zip(*np.nonzero(face_)):
            p = [q[i, j], q[i, j + 1], q[i + 1, j + 1], q[i + 1, j]]; n = kit.area(np.array(p)); n = n if n @ (np.mean(p, 0) - mid[i]) > 0 else -n
            for x in {key(x): x for x in p}.values(): sums[key(x)] = sums.get(key(x), 0) + n
        shown.append(face_)
    out = []
    for k, (q, on) in enumerate(zip(nets, shown)):
        N = np.array([[unit(sums.get(key(x), V(0, 0, 1e-9)) + V(0, 0, 1e-9)) for x in row] for row in q]); at = [0, *cuts, len(q) - 1] if k == 0 else [0, len(q) - 1]
        for a, b in zip(at, at[1:]):
            sh = grid(q[a:b + 1], N[a:b + 1]); i, j = np.divmod(sh.tri, q.shape[1]); sh.tri = sh.tri[on[a + i.min(1), j.min(1)]]; out.append(sh)
    return out

def spoked(v, name, at, r, n=12, wide=.56, wood=rgb(184, 138, 58)):
    """A cart's wheel of wood, open between its spokes, with a tyre of iron."""
    v.on(name); M = put(at, LEFT) if at[1] > 0 else FLIP @ put((at[0], -at[1], at[2]), LEFT); h = wide / 2; oak = old(wood, wood * 1.35, .1, .5, .2, .4, 5, rough=.9)
    v.add(lathe([(-h, r * .85), (-h, r), (h, r), (h, r * .85), (-h, r * .85)], 20, 0.), lambda c: (oak(c), c.lay(.8 * step(r * .985, r * .995, np.hypot(c.b, c.c)) * step(h * .8, h * .6, np.abs(c.a)), rgb(112, 98, 76)), seam(c, (np.arctan2(c.c, c.b) * 6 / np.pi % 1 - .5) * r * .5, w=.1, k=.35)), M)
    v.add(lathe([(-h * 1.5, 0), (-h * 1.3, .72), (h * 1.1, .72), (h * 1.5, .4), (h * 1.6, 0)], 7, 0.), lambda c: (oak(c), c.lay(step(h * 1.2, h * 1.35, c.a), IRON)), M)
    v.add(rod((0, 0, .5), (0, 0, r * .88), .3, 3, .22), oak, [M @ put(turn=turned(('x', 360 * i / n))) for i in range(n)])


# ---------------------------------------------------------------- the horse and its cart
HORSE = skeleton('CVHRSE', {'!ROOTTRANSFORM': (0, 0, 0), '_MAINRT': (0, 0, 0), '': (2, 0, 8), ' SPINE MD': (2, 0, 9), ' SPINE FR': (3.5, 0, 8.5), ' FR PLVIS': (6.5, 0, 7.5), ' FR L HIP': (6.5, .5, 7), ' FR L THI': (5.5, .5, 6), ' FR L ANK': (5.5, .5, 3), ' FR L HOF': (5.5, .5, 1), ' FR R HIP': (6.5, -.5, 7), ' FR R THI': (5.5, -.5, 6), ' FR R ANK': (5.5, -.5, 3), ' FR R HOF': (5.5, -.5, 1),
    ' NECK 01': (6.5, 0, 9.5), ' NECK 02': (7.5, 0, 10), ' HEAD': (10, 0, 12), ' EAR LEF': (10.5, .5, 12.5), ' EAR RIG': (10.5, -.5, 12.5), ' SPINE BK': (.5, 0, 9), ' BK PLVIS': (-1.5, 0, 8.5), ' BK L HIP': (-1.5, .5, 8), ' BK L THI': (-1, .5, 5.5), ' BK L ANK': (-3, .5, 3.5), ' BK L HOF': (-3, .5, 1), ' BK R HIP': (-1.5, -.5, 8), ' BK R THI': (-1, -.5, 5.5), ' BK R ANK': (-3, -.5, 3.5), ' BK R HOF': (-3, -.5, 1),
    '!CVOXPL TAIL01': (-2.5, 0, 9.5), '!CVOXPL TAIL02': (-3, 0, 7.5), ' TIP RIG': (-10, -5, 0)}, {' FR R HIP': ' FR PLVIS', ' NECK 01': ' SPINE FR', ' EAR RIG': ' HEAD', ' SPINE BK': ' SPINE MD', ' BK R HIP': ' BK PLVIS', '!CVOXPL TAIL01': ' SPINE BK', ' TIP RIG': '_MAINRT'})

def horse_cart():
    """A chestnut with white feet, in a bridle, with a worn blue cloth on its back and a collar, before a black cart with a row of red lozenges ahead and behind and two high yellow wheels."""
    v = beast(joints=HORSE, bright=1.17); v.whole = ('horse', 'head', 'mane', 'tail', 'collar', *(f'{a} {b}' for a in ('fore', 'hind') for b in 'lr'), 'TIRE01', 'TIRE02', 'axle'); K = 'CVHRSE '; coat_, deep, shine, mane, white = rgb(136, 76, 42), rgb(84, 44, 27), rgb(178, 112, 66), rgb(44, 32, 28), rgb(226, 220, 208); leather = rgb(48, 38, 32); strand = lambda c, ways: (c.lay(c.all, mane), c.lay(.55 * step(.45, .7, cloud(c.P * V(*ways), 1, 4, 2)), mane * 1.8))
    def hair(c, base=coat_):
        """A coat that shines where the sky meets it and is dark below, with soft patches: no muscle has a line of its own."""
        k = cloud(c.P * V(1, 1, .7), .34, 3, 3); c.lay(c.all, base * (.86 + .28 * k[:, None])); c.lay(.5 * step(.1, .85, c.N[:, 2]) * step(.35, .65, k), shine); c.lay(.65 * step(.1, -.8, c.N[:, 2]), deep); c.lay(.35 * step(.52, .72, cloud(c.P, .22, 6, 2)), deep); c.rough[:] = .7
    # Trunk and neck are one skin, so that no seam runs across its chest
    nape = [((6.1, 0, 9), 2.1, 2.05, 1.32), ((7.15, 0, 9.75), 1.68, 1.8, 1.02), ((8.2, 0, 10.6), 1.32, 1.36, .77), ((9.3, 0, 11.5), 1, .98, .58), ((10.35, 0, 12.2), .6, .7, .46)]; way = unit(V(3.4, 0, 2.5)); up = lambda P: (P - V(6.4, 0, 9.3)) @ way
    def trunk(c):
        hair(c); s = up(c.P); flank = np.abs(c.N[:, 1]); low = step(9.6, 7.4, c.z); dip = lambda x, lean, w: np.exp(-((c.x - x + lean * (c.z - 8)) / w) ** 2)
        c.lay(step(6.4, 6.9, c.x) * step(.34, .2, c.y) * step(.62, .4, np.interp(c.x, crest[:, 0], crest[:, 2]) - c.z), mane)          # what shows between the hairs of the mane
        c.lay(.55 * dip(.7, .12, .5) * low + .6 * dip(4.5, -.25, .45) * low * flank, deep); c.lay(.4 * np.exp(-((c.x + 1.2) / 1.3) ** 2 - ((c.z - 9.3) / .9) ** 2) * flank, shine); c.lay(.35 * np.exp(-((c.x - 5.6 - .2 * (c.z - 8)) / .8) ** 2 - ((c.z - 8.9) / 1.1) ** 2) * flank, shine); c.lay(.4 * step(.4, 2, s) * step(10.9, 9.6, c.z - .62 * (c.x - 7)), deep); c.lay(.8 * band(3.5, 3.95, c.x, .05) * (c.z < 10), leather)
    net = rings([((-3.18, 0, 9.1), .04, .04, .04), ((-3, 0, 9), .9, 1, .85), ((-2.1, 0, 8.8), 1.6, 1.7, 1.45), ((-.7, 0, 8.6), 1.95, 1.9, 1.7), ((1.1, 0, 8.3), 1.95, 2.15, 1.62), ((2.9, 0, 8.1), 1.95, 2.3, 1.68), ((4.6, 0, 8.25), 2.22, 2.25, 1.58), *nape], 14); crest = net[6:, 7]
    trunk_ = chain((K + 'BK PLVIS', None), (K + 'SPINE BK', X, -2.2, -.6), (K + 'SPINE MD', X, .6, 2), (K + 'SPINE FR', X, 2.6, 4.4)); neck_ = [(K + 'NECK 01', up, .1, 1), (K + 'NECK 02', up, 1.1, 1.9), (K + 'HEAD', up, 3.6, 4.5)]; spine = trunk_
    part(v, 'horse', chain((K + 'BK PLVIS', None), (K + 'SPINE BK', X, -2.2, -.6), (K + 'SPINE MD', X, .6, 2), (K + 'SPINE FR', X, 2.6, 4.4), *neck_)); v.add(soft(net, True), trunk, fine=1.15)
    # Its head: a broad brow, deep cheeks, a straight nose and a dark muzzle. `s` runs from the poll to the lips, `e` across to the brow
    poll, down, brow = V(9.9, 0, 12.55), unit(V(2.45, 0, -3.35)), unit(V(3.35, 0, 2.45)); skull = [(0, .25, .3, .28), (.35, .56, .85, .5), (.9, .7, 1.15, .6), (1.5, .62, 1.18, .56), (2.1, .48, .8, .41), (2.7, .4, .52, .33), (3.2, .38, .46, .33), (3.6, .43, .5, .4), (3.95, .34, .46, .36), (4.15, .12, .18, .15)]
    def face(c):
        hair(c); q = c.P - poll; s, e, y = q @ down, q @ brow, np.abs(c.y); side = np.abs(c.N[:, 1]) > .45; strap = lambda d, w=.085: step(w + .03, w - .03, np.abs(d))
        c.lay(.5 * np.exp(-((s - 1.5) / .5) ** 2 - ((e + .55) / .3) ** 2), shine); c.lay(.5 * np.exp(-((s - 2.35) / .4) ** 2) * side, deep); c.lay(.9 * step(.24, .14, y + .05 * np.sin(s * 5)) * (c.N @ brow > .5) * band(.75, 2.75, s, .12), white)
        c.lay(.9 * step(2.85, 3.45, s + .25 * (cloud(c.P, 1.6, 8, 2) - .5)), rgb(52, 39, 36)); c.lay(step(.15, .09, np.hypot(s - 3.62, (e - .14) * 1.3)) * (y > .15), rgb(14, 11, 11)); c.lay(.85 * step(.07, .03, np.abs(e + .17 + .1 * (s - 3.6))) * step(3.15, 3.3, s), rgb(18, 13, 13))
        eye = np.hypot((s - .95) * .85, e - .2); c.lay(.7 * step(.36, .2, eye) * side, deep); c.lay(step(.2, .15, eye) * side, rgb(14, 11, 10)); c.lay(step(.07, .04, np.hypot(s - .9, e - .26)) * side, rgb(190, 184, 176))
        c.lay(np.maximum.reduce([strap(s - 2.55), strap(s - .5) * (e > -.35), strap(e + .22 - .04 * (s - 1.5)) * band(.45, 2.55, s, .03) * side]), leather); c.lay(step(.15, .1, np.hypot(s - 2.55, e + .2)) * side, rgb(176, 142, 74)); c.lay(.5 * step(.3, .05, s), deep); c.lay(step(.34, .24, y) * step(1.25, 1.1, s + .5 * y) * (c.N @ brow > .2), mane)
    part(v, 'head', K + 'HEAD'); v.add(body(shut([(tuple(poll + down * s + brow * .05 * np.sin(s * .8)), a, b, w) for s, a, b, w in skull], .02), 12), face, fine=2.1)
    for s, e in ((1, 'EAR LEF'), (-1, 'EAR RIG')): part(v, 'ear ' + e[-3:].lower(), chain((K + 'HEAD', None), (K + e, Z, 12.5, 12.8))); v.add(soft(pipe([(10.3, .32 * s, 12.5), (10.4, .42 * s, 12.95), (10.62, .44 * s, 13.4)], [.2, (.14, .22), .03], 6), True), lambda c: hair(c))
    # The mane is a strip along the crest that falls over to the right, in locks of unlike length. It lies on the corners of the neck's own net, so the neck nowhere comes through
    def on_neck(row, degrees, off):
        i = min(int(row), len(net) - 2); t, k = row - i, (degrees + 180) * 14 / 360; j = int(k); k -= j; at = lambda i: net[i, j % 14] * (1 - k) + net[i, (j + 1) % 14] * k; p = at(i) * (1 - t) + at(i + 1) * t; mid = net[i].mean(0) * (1 - t) + net[i + 1].mean(0) * t; return p + unit(p - mid) * off
    locks = [(row, 50 + 13 * (i % 2) + 5 * np.sin(i * 2.3)) for i, row in enumerate(np.linspace(7.05, 10.95, 14))]; part(v, 'mane', chain((K + 'SPINE FR', None), *neck_))
    v.add(soft(np.array([[on_neck(row, a, h) for a, h in ((15, -.03), (9, .15), (-3, .26), (-20, .2), (-.6 * long, .15), (-long, .04))] for row, long in locks])), lambda c: strand(c, (2.6, .5, .6)))
    part(v, 'tail', chain((K + 'SPINE BK', None), ('CVOXPL TAIL01', Z, 9.9, 9.3), ('CVOXPL TAIL02', Z, 8, 7))); v.add(soft(pipe([(-2.7, 0, 9.8), (-3.2, 0, 9.5), (-3.55, 0, 8.4), (-3.6, 0, 6.8), (-3.5, 0, 5.4), (-3.45, 0, 4.4)], [.26, .3, .38, .42, .3, .08], 7), True), lambda c: strand(c, (2.5, 2.5, .3)))
    def leg(c): hair(c, coat_ * .92); c.lay(.6 * band(2.6, 4.4, c.z, .6), deep); c.lay(.92 * step(3, 2.3, c.z + .9 * (cloud(c.P, 1.1, 9, 2) - .5)), white); c.lay(.3 * step(1.7, .8, c.z), rgb(150, 128, 102)); c.lay(step(.62, .55, c.z), HOOF)
    for s, side in ((1, 'L'), (-1, 'R')):
        y = .82 * s; fore, hind = f'{K}FR {side} ', f'{K}BK {side} '
        part(v, 'fore ' + side.lower(), chain((fore + 'HIP', None), (fore + 'THI', Z, 6.4, 5.6), (fore + 'ANK', Z, 3.6, 2.9), (fore + 'HOF', Z, 1.25, .85))); v.add(body(shut([((5.9, y, 8.1), 1.05, 1.1, .5), ((5.75, y, 6.9), .95, .95, .56), ((5.6, y, 5.5), .55, .62, .44), ((5.5, y, 4.2), .36, .4, .33), ((5.5, y, 3.3), .4, .38, .36), ((5.48, y, 2.3), .26, .3, .25), ((5.5, y, 1.2), .33, .36, .31), ((5.7, y, .6), .42, .4, .38), ((5.85, y, .02), .58, .5, .48)]), 8), leg)
        part(v, 'hind ' + side.lower(), chain((hind + 'HIP', None), (hind + 'THI', Z, 6.2, 5.2), (hind + 'ANK', Z, 4, 3.3), (hind + 'HOF', Z, 1.25, .85))); v.add(body(shut([((-1.35, y, 9), 1.3, 1.4, .62), ((-1.35, y, 7.5), 1.45, 1.4, .78), ((-1.5, y, 6.1), 1.05, 1, .6), ((-2.2, y, 4.9), .6, .62, .4), ((-2.85, y, 3.8), .42, .48, .34), ((-2.9, y, 2.8), .3, .34, .27), ((-2.88, y, 1.3), .33, .36, .31), ((-2.7, y, .6), .42, .4, .38), ((-2.5, y, .02), .58, .5, .48)]), 8), leg)
    # Blanket and collar go with its chest; the shafts hang on them ahead and on the cart behind
    a = np.radians(np.linspace(-78, 78, 9)); part(v, 'blanket', spine); rug = [(x, 8.3 + .05 * (x < 2), h, w) for x, h, w in ((1.88, 1.8, 1.5), (1.9, 2.05, 1.72), (2.8, 2.02, 1.8), (3.9, 2.12, 1.8), (4.9, 2.38, 1.74), (4.92, 2.1, 1.5))]
    def cloth_(c): c.lay(c.all, rgb(34, 47, 64) * (.8 + .4 * cloud(c.P, .8, 5, 2)[:, None])); q = np.minimum(np.minimum(c.x - 1.9, 4.9 - c.x), c.z - 8.55); c.lay(.55 * step(.52, .7, cloud(c.P, .55, 12, 3) + .2 * step(.3, 0, q)), rgb(70, 78, 84)); c.lay(.55 * band(.2, .34, q, .05), rgb(116, 98, 68)); c.rough[:] = .95
    v.add(soft(np.array([[(x, w * np.sin(t) * 1.02, z + h * np.cos(t)) for t in a] for x, z, h, w in rug])), cloth_); part(v, 'collar', K + 'SPINE FR')
    t = np.radians(np.arange(11) * 36); v.add(soft(pipe([(5.75 + .55 * np.cos(q) + .5, 1.64 * np.sin(q), 8.7 + 2.17 * np.cos(q)) for q in t], [.3] * 11, 5, up=(1, 0, 0), close=(False, False)), True), lambda c: (c.lay(c.all, leather * 1.2), c.lay(.5 * step(.9, .6, np.abs(c.N[:, 0])), leather)))
    part(v, 'reins', chain((K + 'SPINE FR', None), (K + 'HEAD', X, 6.8, 10.9))); v.add(soft(pipe([(11.28, .37, 10.35), (9.6, .78, 9.9), (8, 1.15, 9.5), (6.3, 1.6, 9.5)], [.07] * 4, 3), True), leather, both=True, fine=.5)
    # The cart: black boards in an iron frame with pale rivets, a row of red lozenges ahead and behind, its floor of pale planks worn by loads
    part(v, 'cart', K + 'TIP RIG'); dark, rivet = rgb(44, 41, 37), rgb(186, 180, 164)
    def wall(c):
        end = np.abs(c.N[:, 0]) > .7; along_ = np.where(np.abs(c.N[:, 1]) > .7, c.x, c.y); boards(c, c.z - 6.6, along_, 1.2, dark, 7, .1, .3); c.lay(np.exp(-(c.edge / .2) ** 2) * .4, dark * 1.6); c.lay(~end * step(.2, .12, np.abs((along_ / 2.9 + .5) % 1 - .5) * 2.9), IRON * .8); c.rough[:] = .9
        u, w = ((along_ / 2.1) % 1 - .5) * 2.1, c.z - 8.02; field = end * (np.abs(along_) < 4.15); sq = np.maximum(np.abs(u), np.abs(w)); c.lay(field * step(.9, .84, sq), rgb(146, 116, 66)); c.lay(field * step(.78, .72, sq), rgb(74, 24, 20)); c.lay(field * step(.8, .7, np.abs(u) + np.abs(w)), rgb(186, 46, 34)); c.lay(field * step(.27, .19, np.hypot(u, w)), rgb(224, 184, 104))
        k = np.where(end, 2.1, 1.45); c.lay(step(.2, .12, np.hypot((along_ / k + .5) % 1 * k - k / 2, np.abs(c.z - 8.05) - 1.45)), rivet)
    def planks(c): boards(c, c.y + 12, c.x, 1.28, rgb(142, 102, 62), 3, .1, .5); c.lay(.5 * step(.52, .66, cloud(c.P * V(.3, 1, 1), .6, 9, 2)), rgb(104, 72, 44)); c.rough[:] = .95
    v.box((-15.6, -4.9), (-3.95, 3.95), (6.45, 6.9), planks, w=.05); v.box((-15.9, -4.58), (4, 4.4), (6.1, 10.1), wall, w=.1, both=True); [v.box(q, (-4.35, 4.35), (6.1, 10.1), wall, w=.1) for q in ((-16, -15.6), (-4.9, -4.5))]
    rail = old(rgb(50, 45, 39), rgb(98, 88, 74), .2, .4, .06, .3, 8, rough=.9); v.box((-16.2, -4.3), (3.9, 4.6), (9.9, 10.25), rail, w=.08, both=True); [v.box(q, (-4.55, 4.55), (9.85, 10.19), rail, w=.08) for q in ((-16.25, -15.5), (-5, -4.25))]
    v.box((-16.4, -3.95), (-4.85, 4.85), (5.75, 6.15), rail, w=.08); v.hull([(-11.6, 4.9), (-8.8, 4.9), (-7.4, 5.9), (-13, 5.9)], (3, 3.7), rail, .1, both=True); part(v, 'axle', K + 'TIP RIG'); v.add(lathe([(0, 0), (0, .35), (9.8, .35), (9.8, 0)], 6, 0.), IRON * .8, put((-10.2, -4.9, 5.1), LEFT), fine=.3)
    part(v, 'shafts', chain((K + 'TIP RIG', None), (K + 'SPINE FR', X, -2.5, 4))); v.add(soft(pipe([(-4.6, 3.1, 6.2), (-3, 2.7, 6.5), (0, 2.15, 7), (3.5, 1.95, 7.6), (6.3, 1.72, 8.2)], [.2, .22, .2, .18, .14], 5), True), old(rgb(112, 82, 50), rgb(160, 126, 86), .1, .5, seed=10, rough=.9), both=True)
    spoked(v, 'TIRE02', (-10.2, 4.92, 5.05), 5.0); spoked(v, 'TIRE01', (-10.2, -4.92, 5.05), 5.0); return v


# ---------------------------------------------------------------- the ox and its plough
OX = skeleton('CVOXPL', {'!ROOTTRANSFORM': (0, 0, 0), '_MAINRT': (0, 0, 0), '': (10, 0, 5), ' SPINE MD': (10, 0, 6.5), ' SPINE BK': (8, 0, 6.5), ' TAIL01': (4, 0, 7.5), ' TAIL02': (3.5, -.5, 7), ' TAIL03': (3, -1, 5), ' TAIL04': (3.5, .5, 4.5), ' BK PLVIS': (5.5, 0, 8), ' BK L HIP': (5.5, 1, 7), ' BK L THI': (7, 1.5, 5), ' BK L ANK': (5.5, 1, 2.5), ' BK L HOF': (5.5, 1, 1), ' BK R HIP': (5.5, -1, 7), ' BK R THI': (6, -1, 4.5), ' BK R ANK': (4, -1, 2.5), ' BK R HOF': (4, -1, 1),
    ' SPINE FR': (12, 0, 6.5), ' FR PLVIS': (13.5, 0, 7.5), ' FR L HIP': (15, 1, 5.5), ' FR L THI': (14, 1, 4), ' FR L ANK': (14, 1, 2.5), ' FR L HOF': (14, 1, 1), ' FR R HIP': (15, -1, 5.5), ' FR R THI': (14, -1, 4), ' FR R ANK': (15, -1, 2), ' FR R HOF': (15, -1, 1), ' NECK': (15, 0, 7.5), ' HEAD': (16.5, 0, 7.5)}, {' BK PLVIS': ' SPINE BK', ' BK R HIP': ' BK PLVIS', ' SPINE FR': ' SPINE MD', ' FR R HIP': ' FR PLVIS', ' NECK': ' SPINE FR'})

def ox_plough():
    """A dappled ox with heavy shoulders, a black hump that stands up to a peak, a dark throat, a white face and wide horns. Two ropes go from its yoke to the beam of a wooden plough that stands in the earth it has thrown up."""
    v = beast(joints=OX, bright=1.13); v.whole = ('ox', 'tail', 'horns', 'yoke'); K = 'CVOXPL '; rose, brown, pale, dark = rgb(178, 134, 111), rgb(116, 72, 54), rgb(216, 192, 173), rgb(36, 31, 28)
    # From rump to lips one skin, drawn from the side: its back and its belly, how wide it is, where it is widest, how round its back is
    SIDE = [((3.55, 7.2), (3.55, 6.9), .1), ((3.6, 7.95), (3.68, 5.8), 1), ((4.3, 8.4), (4.4, 5.05), 1.7, .42), ((5.2, 8.5), (5.25, 4.85), 2.15, .42), ((6.05, 8.5), (6.1, 4.58), 2.38, .42), ((6.9, 8.42), (6.95, 4.25), 2.44, .42), ((7.7, 8.25), (7.75, 3.98), 2.14, .47), ((8.6, 8.12), (8.65, 3.72), 1.98, .5), ((9.6, 8.05), (9.65, 3.48), 2, .52), ((10.6, 8.05), (10.7, 3.25), 2.03, .52), ((11.4, 8.15), (11.5, 3.13), 2.07, .5, 1.9),
            ((12, 8.6), (12.15, 3.08), 2.2, .5, 1.55), ((12.55, 9.2), (12.75, 3.05), 2.4, .52, 1.28), ((13.08, 9.8), (13.3, 3.08), 2.5, .55, 1.15), ((13.7, 9.1), (13.95, 3.2), 2.44, .5, 1.3), ((14.4, 8.45), (14.7, 3.4), 2.28, .46, 1.7), ((15, 8.35), (15.5, 3.95), 1.9, .45), ((15.5, 8.5), (16.05, 4.8), 1.55, .42), ((16, 8.95), (16.6, 5.65), 1.3, .4), ((16.5, 9.35), (17, 6.45), 1.1, .4),
            ((17, 9.55), (17.3, 6.95), 1, .42, 2.5), ((17.45, 9.3), (17.55, 6.95), .94, .42, 2.6), ((18, 8.92), (17.95, 6.9), .84, .42, 2.6), ((18.6, 8.48), (18.45, 6.8), .68, .45, 2.5), ((19.15, 8.06), (19, 6.7), .6, .5, 2.5), ((19.55, 7.74), (19.45, 6.62), .64, .5, 2.5), ((19.78, 7.35), (19.72, 6.75), .48, .5, 2.4), ((19.82, 7.05), (19.81, 7), .03)]
    net = np.array([section(*q) for q in SIDE])
    for x, y, z, r, d in ((6.85, 1.5, 8.1, .75, .22), (4.1, .9, 7.9, .7, .16), (8.3, 1.9, 7, .8, -.2), (13.3, 2.3, 6.4, 1.1, .12), (12.1, 2.1, 5, .8, -.12)):          # hip bones, the hollow before them, shoulder blades
        for s in (1, -1): q = net - V(x, y * s, z); net += unit(net - net.mean(1, keepdims=True)) * (d * np.exp(-(q ** 2).sum(-1) / r ** 2))[..., None]
    fore = [((14.15, 1.6, 3.85), 1.05, 1.05, .88), ((14.2, 1.48, 3.25), .84, .84, .72), ((14.25, 1.32, 2.72), .62, .62, .57), ((14.25, 1.22, 2.25), .54, .55, .51), ((14.2, 1.15, 1.65), .4, .43, .38), ((14.2, 1.15, 1), .48, .48, .45), ((14.25, 1.15, .58), .52, .5, .52), ((14.35, 1.15, .02), .62, .55, .57), ((14.35, 1.15, .02), .04, .04, .04)]
    hind = [((5.6, 1.6, 4.95), 1.25, 1.25, .95), ((5.5, 1.5, 4.25), 1.06, 1.04, .82), ((5.15, 1.36, 3.6), .8, .82, .64), ((4.65, 1.22, 2.95), .58, .64, .5), ((4.25, 1.15, 2.35), .48, .54, .44), ((4.15, 1.15, 1.65), .4, .43, .38), ((4.15, 1.15, 1), .48, .48, .45), ((4.2, 1.15, .58), .52, .5, .52), ((4.3, 1.15, .02), .62, .55, .57), ((4.3, 1.15, .02), .04, .04, .04)]
    holes = [((2, 5), (14, 17)), ((2, 5), (1, 4)), ((13, 16), (14, 17)), ((13, 16), (1, 4))]; stride = lambda way, s, d: [((x + d * step(4, 2.6, z), y * s, z), *r) for (x, y, z), *r in way]
    fore, hind = ([(at, *(.93 * q for q in reach)) for at, *reach in way] for way in (fore, hind)); legs = [grow(net, *holes[0], stride(hind, 1, .25)), grow(net, *holes[1], stride(hind, -1, -.25)), grow(net, *holes[2], stride(fore, 1, -.15)), grow(net, *holes[3], stride(fore, -1, .15))]
    spine = chain((K + 'BK PLVIS', None), (K + 'SPINE BK', X, 5.2, 6.8), (K + 'SPINE MD', X, 8.4, 10), (K + 'SPINE FR', X, 10.6, 12.4), (K + 'NECK', X, 14.8, 15.8), (K + 'HEAD', X, 16, 16.9))
    LEGS = [(s, x, high, low_, chain(*((f'{K}{end} {side} {q}', *way) for q, way in (('HIP', (None,)), ('THI', (Z, *knee)), ('ANK', (Z, *hock)), ('HOF', (Z, 1.25, .8)))))) for end, x, high, low_, knee, hock in (('BK', 5.6, (7.9, 5), (3.7, 3.1), (5.2, 4.2), (3, 2.2)), ('FR', 14.2, (6.4, 4.1), (2.85, 2.4), (4.6, 3.7), (2.7, 1.9))) for s, side in ((1, 'L'), (-1, 'R'))]          # low_: above this height there is belly between the legs
    def hold(P):
        """The spine carries it, and round each leg that leg does, more and more downwards and outwards: so a shoulder goes along with its leg, and nothing tears."""
        out, rest = {}, np.ones(len(P))
        for s, x, (top, low), low_, joints in LEGS:
            k = step(.1, .7, P[:, 1] * s) * np.maximum(step(*low_, P[:, 2]) * (np.abs(P[:, 0] - x) < 4), step(top, low, P[:, 2]) * step(2.3, 1, np.abs(P[:, 0] - x))); rest = rest - k
            for bone, w in joints(P).items(): out[bone] = k * w
        for bone, w in spine(P).items(): out[bone] = out.get(bone, 0) + np.maximum(rest, 0) * w
        return out
    def hide(c):
        """Rose-coloured skin under short hair, in brown patches with an edge, pale along the belly and behind the thighs; the black of the hump falls to a point on each shoulder."""
        x, y, z = c.P.T; q = np.abs(y); n = cloud(c.P * V(1, 1, .8), .42, 13, 3); c.lay(c.all, rose * (.84 + .32 * cloud(c.P, .24, 17, 2)[:, None])); c.lay(.55 * step(.52, .34, n), pale); c.lay(.4 * step(.56, .64, cloud(c.P, 1.1, 18, 2)), brown * 1.2)
        on = .55 + .25 * np.exp(-((x - 6.2) / 1.9) ** 2 - ((z - 7) / 1.6) ** 2) + .16 * np.exp(-((x - 13) / 1.6) ** 2 - ((z - 5.2) / 1.5) ** 2) - .12 * step(5, 3.9, z) * (x > 7) - .15 * step(4.9, 4.1, x); c.lay(.62 * step(.99 - on, 1.1 - on, n), brown)
        fold = lambda at, lean, w: np.exp(-((x - at - lean * (z - 6)) / w) ** 2); c.lay(.5 * fold(7.55, .42, .3) * band(4.2, 7.6, z, .5) * (q > 1), brown * .7); c.lay(.45 * fold(12.2, .2, .28) * band(3.6, 6.6, z, .5) * (q > 1), brown * .7); c.lay(.45 * step(0, -.9, c.N[:, 2]), brown)
        m = cloud(c.P, .9, 14, 2) - .5; c.lay(step(1.05, .95, np.abs(x - 13.1) / 1.85 + np.maximum(9.5 - z, 0) / 2.9 + .3 * m), dark)
        under = step(.22, -.12, c.N[:, 2] + .7 * m) * step(14.5, 15, x + .5 * m) * step(17.9, 17.4, x + .5 * m); near = step(3.9, 4.6, z + .8 * m); c.lay(.8 * step(.5, -.1, c.N[:, 2] + .7 * m) * step(14.1, 14.9, x + .5 * m) * step(17.9, 17.4, x) * near, brown * .75); c.lay(under * step(1.6, 1.15, q + .6 * m) * near, dark * 1.15)
        c.lay(.6 * step(3, 1.9, z + .8 * m), pale * .92); c.lay(step(.62, .54, z), HOOF); c.rough[:] = .85
        face_ = step(16.95, 17.35, x + .7 * m); c.lay(face_ * step(6.7, 7.1, z + .5 * m + .35 * (x - 17.5)), rgb(200, 190, 175)); c.lay(step(.5, .3, np.hypot((x - 17.55) * .8, z - 8.3) + .5 * m) * (q > .45), dark * 1.3); c.lay(.9 * step(19.15, 19.45, x + .3 * (z - 7.3)), rgb(92, 70, 64))
        c.lay(step(.13, .08, np.hypot(q - .24, z - 7.42)) * (x > 19.4), rgb(16, 13, 12)); c.lay(step(.2, .14, np.hypot(x - 17.72, (z - 8.42) * 1.2)) * (q > .4), rgb(14, 11, 10)); c.lay(step(.07, .03, np.hypot(x - 17.67, z - 8.5)) * (q > .4), rgb(190, 184, 176))
    part(v, 'ox', hold); skins = one_skin([net, *legs], holes, (20,)); v.add([skins[0]], hide, fine=1.25); v.add([skins[1]], hide, fine=1.9); [v.add([q], hide) for q in skins[2:]]
    part(v, 'horns', K + 'HEAD'); v.add(soft(pipe([(17.1, .6, 9.2), (17, 1.3, 9.5), (17.15, 1.85, 9.9), (17.5, 2.05, 10.5), (17.75, 1.9, 10.9)], [.32, .29, .22, .14, .03], 6), True), lambda c: (c.lay(c.all, rgb(174, 148, 104)), c.lay(.6 * step(1, .6, np.abs(c.y)), brown), c.lay(step(10, 10.7, c.z), dark)), both=True); v.add(soft(pipe([(16.95, .85, 8.75), (16.75, 1.5, 8.7), (16.6, 2.1, 8.4)], [(.16, .3), (.14, .42), (.04, .1)], 6), True), lambda c: (c.lay(c.all, brown * 1.15), c.lay(.6 * step(.2, .9, c.N[:, 0]), pale * .8)), both=True)
    part(v, 'tail', chain((K + 'SPINE BK', None), (K + 'TAIL01', Z, 7.5, 7), (K + 'TAIL02', Z, 6.6, 5.9), (K + 'TAIL03', Z, 4.8, 4.2), (K + 'TAIL04', Z, 3.7, 3.2))); v.add(soft(pipe([(3.9, 0, 7.7), (3.35, 0, 7.2), (3, 0, 6), (2.7, 0, 4.7), (2.35, 0, 3.7), (2.1, 0, 2.9)], [.24, .19, .16, .15, .3, .06], 5), True), lambda c: (c.lay(c.all, brown * (.8 + .4 * cloud(c.P, .8, 19, 2)[:, None])), c.lay(step(4.3, 3.9, c.z), dark)))
    # The yoke behind its hump is wood; the ropes end at the beam
    wood, rope = old(rgb(92, 64, 45), rgb(140, 106, 78), .1, .5, .2, .4, 11, rough=.9), rgb(150, 128, 92)
    part(v, 'yoke', K + 'SPINE FR'); t = np.radians(np.linspace(-115, 115, 11)); v.add(soft(pipe([(14.95 - .35 * np.cos(q), 2.28 * np.sin(q), 6.35 + 2.6 * np.cos(q)) for q in t], [.19] * 11, 5, up=(1, 0, 0), close=(True, True)), True), wood)
    part(v, 'ropes', chain((K + 'SPINE BK', None), (K + 'SPINE FR', X, 7.5, 13))); v.add(soft(pipe([(.9, .2, 4.5), (3, 1.9, 4.95), (5.6, 2.52, 5.5), (7, 2.62, 5.65), (11, 2.5, 5.85), (15, 2.22, 5.95)], [.13] * 6, 4), True), rope, both=True)
    part(v, 'plough', 'ROOTTRANSFORM'); v.add(solid([[(x, w, z - h), (x, w, z + h), (x, -w, z + h), (x, -w, z - h)] for x, z, w, h in ((1.15, 4.45, .22, .22), (-6, 4.45, .28, .28), (-14.6, 4.55, .34, .32))], .12), wood); v.round([(0, 0), (0, .2), (.5, .5), (.6, .5), (.7, .2), (.7, 0)], put((.5, 0, 4.45), LEFT), IRON, 8, 0.)
    v.hull([(-9.6, 4.6), (-8.8, 4.6), (-9.4, 1.3), (-8, .5), (-13, .5), (-11.4, 1.5)], .42, wood, .12); v.hull([(-8.1, .2), (-9.6, 1.9), (-11.5, 2.5), (-11.6, .2)], .8, steel(rgb(108, 104, 98), .6, 12), .1)
    v.tube([(-12, 1.05, 1.2), (-19.3, 1.5, 5.75), (-21.1, 1.62, 6.3)], .21, wood, 5, both=True, fine=1.); rods(v, [((x, -1.3, z), (x, 1.3, z)) for x, z in ((-14, 2.45), (-15.9, 3.6), (-17.8, 4.8))], .17, wood); rods(v, [((-14.3, .2, 4.4), (-16, .8, 3.7)), ((-14.3, -.2, 4.4), (-16, -.8, 3.7))], .16, wood)
    # Earth that the share has just turned over: dark, red and in clods
    g = np.random.default_rng(4); n = 18; q = np.radians(np.arange(n) * 360 / n); ring_ = lambda k, z, j, l: np.c_[-9.9 + 2.85 * k * np.cos(q) * (1 + j * g.uniform(-1, 1, n)), 2.45 * k * np.sin(q) * (1 + j * g.uniform(-1, 1, n)), np.maximum(z + l * g.uniform(-1, 1, n), 0)]
    def soil(c): k = cloud(c.P, 1.1, 16, 3); c.lay(c.all, rgb(72, 45, 34) * (.75 + .5 * k[:, None])); c.lay(step(.48, .62, cloud(c.P, 1, 18, 3)), rgb(50, 31, 25)); c.lay(.45 * step(.3, .9, c.N[:, 2]) * step(.55, .7, k), rgb(112, 70, 50)); c.rough[:] = 1
    v.add(soft(np.array([ring_(1, 0, .16, 0), ring_(.84, .5, .12, .3), ring_(.62, .95, .14, .4), ring_(.38, 1.35, .2, .45), ring_(.15, 1.5, .2, .3), ring_(.01, 1.6, 0, 0)]), True), soil); lump = lambda x, y, z, k, a, t: put((x, y, z), turned(('x', t), ('z', a))) @ np.diag([k, k, k, 1])
    v.add(stone(.85, .62, .5, 5, cuts=6), soil, [lump(-12.2, 1.1, .2, 1, 20, 12), lump(-8, 1.5, .35, .9, 95, -14), lump(-10.6, -1.7, .45, 1.1, 200, 18), lump(-7.4, -1, .15, .8, 300, 8), lump(-9, 2.1, .05, .7, 140, 0), lump(-12, -1.3, .15, .75, 250, -10), lump(-9.2, -.8, 1.1, .8, 60, 20), lump(-11, .7, 1, .9, 170, -16)]); return v


# ---------------------------------------------------------------- the rickshaw and its driver
DRIVER = skeleton('CVRKSH', {'!ROOTTRANSFORM': (0, 0, 0), '_MAINRT': (0, 0, 0), '': (13.5, 0, 7), ' PELVIS': (13.5, 0, 7), ' SPINE': (13.5, 0, 8), ' SPINE1': (13.5, 0, 9.5), ' NECK': (13.5, 0, 11), ' HEAD': (13.5, 0, 11.5), ' L CLAVIC': (13.5, .5, 11), ' L UPPERA': (13.5, 1.5, 11), ' L FOREAR': (14, 4, 10.5), ' L HAND': (14.5, 5.5, 10.5), ' R CLAVIC': (13.5, -.5, 11), ' R UPPERA': (13.5, -1.5, 11), ' R FOREAR': (14, -4, 10.5), ' R HAND': (14.5, -5.5, 10.5),
    ' L THIGH': (13.5, .5, 7), ' L CALF': (14, .5, 3.5), ' L FOOT': (14, .5, .5), ' L TOE0': (15, .5, 0), ' R THIGH': (13.5, -.5, 7), ' R CALF': (14, -.5, 3.5), ' R FOOT': (14, -.5, .5), ' R TOE0': (15, -.5, 0)}, {' L CLAVIC': ' NECK', ' R CLAVIC': ' NECK', ' L THIGH': ' SPINE', ' R THIGH': ' SPINE'})

def rickshaw():
    """A yellow rickshaw with an engine: one wheel ahead and two behind, a bench under a brown folding hood, and its driver in a straw hat, who is made standing with his arms out and sits on the saddle in all that the game lets him do."""
    v = beast(joints=DRIVER, rim=.1, side=.78, bright=1.36); v.whole = ('driver', 'head', 'hat', 'arm l', 'arm r'); K = 'CVRKSH '; skin_, hair_, shirt, legs, straw = rgb(168, 112, 74), rgb(34, 28, 26), rgb(198, 190, 174), rgb(44, 72, 70), rgb(204, 188, 126)
    def cloth_(base, k=.24): return lambda c: (c.lay(c.all, base), np.multiply(c.col, (1 - k / 2 + k * cloud(c.P * V(1, 1, .6), .9, 21, 2))[:, None], out=c.col))
    # The driver
    part(v, 'driver', chain((K + 'PELVIS', None), (K + 'SPINE', Z, 7.6, 8.4), (K + 'SPINE1', Z, 9, 9.9), (K + 'NECK', Z, 10.8, 11.3))); front = V(0, 1, 0)
    def torso(c): cloth_(shirt)(c); c.lay(step(8.05, 7.95, c.z), legs); d = (c.y * .8 + (c.z - 9.4)); c.lay(np.exp(-((d - .05) / .16) ** 2) * (c.z > 8), rgb(56, 46, 40)); c.lay(step(11.02, 11.1, c.z), skin_)
    section = lambda rows, cols=10, n=2.2: soft(np.array([men.ring(p, f, b, w, w, n, men.round_(cols)) for p, f, b, w in rows]), True)
    v.add(section([((13.6, 0, 6.5), .2, .2, .3), ((13.6, 0, 6.8), .75, .85, .95), ((13.6, 0, 7.6), .72, .78, .98), ((13.6, 0, 8.4), .66, .66, .88), ((13.6, 0, 9.5), .78, .72, 1.06), ((13.6, 0, 10.4), .76, .76, 1.22), ((13.62, 0, 10.9), .5, .6, 1), ((13.68, 0, 11.15), .36, .4, .42), ((13.75, 0, 11.6), .34, .36, .34), ((13.8, 0, 12), .04, .04, .04)]), torso)
    def face(c): c.lay(c.all, skin_); c.lay(step(13.6, 13.4, c.x + .1 * np.sin(c.y * 9)) * step(11.9, 12.1, c.z), hair_); c.lay((c.x > 14) * step(.14, .08, np.hypot(np.abs(c.y) - .26, c.z - 12.5)), rgb(30, 22, 20)); c.lay((c.x > 14) * step(.06, .03, np.abs(c.z - 11.98)) * (np.abs(c.y) < .25), skin_ * .6)
    part(v, 'head', K + 'HEAD'); v.add(section([((13.85, 0, 11.5), .2, .2, .2), ((13.9, 0, 11.65), .5, .4, .4), ((13.85, 0, 12.2), .68, .66, .56), ((13.8, 0, 12.8), .68, .74, .6), ((13.75, 0, 13.25), .4, .5, .4), ((13.75, 0, 13.4), .1, .1, .1)]), face)
    part(v, 'hat', K + 'HEAD'); v.add(lathe([(12.75, 1.78), (12.86, 1.8), (13.55, .8), (14.02, .1), (14.05, 0)], 12, 0.), lambda c: (c.lay(c.all, straw), np.multiply(c.col, (1 - .14 * (np.sin(np.hypot(c.b, c.c) * 13) > .3))[:, None], out=c.col)), put((13.7, 0, 0), UP))
    v.add(lathe([(13.34, 0), (12.76, 1.78)], 12, 0.), lambda c: (c.lay(c.all, rgb(104, 88, 54)), np.multiply(c.col, (1 - .22 * (np.sin(np.hypot(c.b, c.c) * 13) > .3))[:, None], out=c.col), c.lay(step(1.1, .5, np.hypot(c.b, c.c)), rgb(48, 38, 26))), put((13.7, 0, 0), UP), fine=.6)          # its inner side, plaited and dark: one sees it when he has fallen forward
    for s, side in ((1, 'L '), (-1, 'R ')):
        k = K + side; reach = lambda P, s=s: P[:, 1] * s; out = lambda c: np.abs(c.y)
        part(v, 'arm ' + side[0].lower(), chain((k + 'CLAVIC', None), (k + 'UPPERA', reach, 1.1, 1.9), (k + 'FOREAR', reach, 3.5, 4.3), (k + 'HAND', reach, 5.4, 5.8))); v.add(soft(pipe([(13.6, .7 * s, 10.6), (13.65, 1.5 * s, 10.68), (13.75, 2.5 * s, 10.62), (13.9, 3.8 * s, 10.52), (14.1, 4.7 * s, 10.46), (14.3, 5.6 * s, 10.4), (14.4, 6.1 * s, 10.36), (14.45, 6.5 * s, 10.34)], [.44, .46, .4, .32, .28, .2, (.3, .17), (.2, .12)], 6), True), lambda c: (c.lay(c.all, skin_), c.lay(step(2.75, 2.65, out(c)), shirt * .97), c.lay(band(2.6, 2.75, out(c), .03), shirt * .6)))
        part(v, 'leg ' + side[0].lower(), chain((K + 'PELVIS', None), (k + 'THIGH', Z, 7.3, 6.5), (k + 'CALF', Z, 3.8, 3), (k + 'FOOT', Z, .95, .55))); v.add(section([((13.6, .55 * s, 7.5), .6, .65, .46), ((13.7, .58 * s, 6.4), .62, .66, .5), ((13.95, .6 * s, 4.6), .5, .5, .42), ((14.05, .6 * s, 3.4), .44, .44, .4), ((13.95, .62 * s, 2.1), .4, .42, .38), ((13.9, .62 * s, 1.9), .27, .32, .26), ((13.85, .62 * s, .9), .2, .24, .2), ((13.85, .62 * s, .3), .2, .26, .22)], 8), lambda c: (cloth_(legs)(c), c.lay(step(2.05, 1.95, c.z), skin_)))
        part(v, 'foot ' + side[0].lower(), chain((k + 'FOOT', None), (k + 'TOE0', X, 14.6, 15))); v.add(solid([[(x, (.62 + w) * s, z0), (x, (.62 + w) * s, z1), (x, (.62 - w) * s, z1), (x, (.62 - w) * s, z0)] for x, w, z0, z1 in ((13.4, .22, .02, .45), (14.7, .32, .02, .36), (15.5, .22, .02, .15))], .05), lambda c: (c.lay(c.all, skin_), c.lay(step(.12, .08, c.z), rgb(50, 38, 32))))
    # The rickshaw: a yellow tub over two wheels with a bench in it, a low step, a spine that rises to the fork
    v.on('CHASSIS'); yellow, dark = old(rgb(228, 158, 34), rgb(240, 192, 92), seed=23, rust=.15, dirt=.4, rub=.4), steel(rgb(60, 60, 58), .3, 24); red = old(rgb(126, 62, 44), rgb(160, 96, 74), .1, .4, seed=25, rough=.8)
    def paint(c):
        """Warm yellow that many people have painted over: orange fields, and along its edges chips down to brown metal."""
        yellow(c); k = cloud(c.P, .5, 27, 3); c.lay(.5 * step(.5, .62, k), rgb(194, 112, 28)); c.lay(.3 * step(.42, .34, k), rgb(236, 184, 88)); chip = cloud(c.P, 1.3, 28, 2) + .24 * np.exp(-(c.edge / .22) ** 2); c.lay(.75 * step(.79, .84, chip), rgb(104, 70, 44))
    arch = [(-4.3 + 2.75 * np.cos(np.radians(a)), 2.1 + 2.75 * np.sin(np.radians(a))) for a in (165, 130, 90, 50, 15)]; side_ = [(-7.9, 2.2), *arch, (-1.1, 1.5), (-.5, 2.2), (-.7, 5.6), (-1.4, 6.4), (-8.1, 6.4)]
    def tub(c): paint(c); c.lay((np.abs(c.N[:, 1]) > .8) * band(5.3, 5.6, c.z, .05) * (.35 + .65 * step(.4, .5, cloud(c.P, .7, 31, 2))), rgb(122, 46, 34)); c.lay(.55 * step(3.1, 2, c.z + 1.6 * (cloud(c.P * V(1, 1, .3), .7, 33, 2) - .5)), BROWN * .8)
    v.hull(side_, (3, 3.5), tub, .1, both=True); v.hull([(-7.9, 1.7), (-7.4, 1.7), (-7.5, 6.4), (-8.15, 6.4)], 3.4, tub, .1); v.hull([(-7.6, 1.5), (4.6, 1.3), (4.6, 1.75), (-7.6, 2.1)], 2.3, dark, .1); v.hull([(-7.4, 1.9), (-.6, 1.7), (-.6, 2.1), (-7.4, 2.3)], 3.1, dark, .05)
    # Behind: a bumper of pale metal and two red lamps, each in a pale ring
    chrome = old(rgb(176, 174, 164), rgb(214, 212, 204), .45, .4, seed=29, dirt=.5, rough=.5); v.hull([(-8.3, 1.25), (-7.5, 1.15), (-7.5, 2), (-8.1, 2.05)], 3.55, chrome, .1)
    def lamp(c): q = np.hypot(c.b, c.c); c.lay(c.all, rgb(206, 200, 186)); c.lay(step(.63, .57, q), rgb(96, 18, 14)); c.lay(step(.53, .47, q), rgb(186, 40, 28)); c.lay(.5 * step(.22, .1, np.hypot(c.b + .16, c.c - .16)), rgb(236, 170, 150)); c.rough[:] = .5
    v.round([(0, .82), (.2, .76), (.24, 0)], put((-7.98, 2.35, 3.55), about('z', 180)), lamp, 10, 0., both=True, fine=1.5)
    fend = [(-4.3 + r * np.cos(np.radians(a)), 2.1 + r * np.sin(np.radians(a))) for r, angles in ((3.05, (172, 132, 92, 52, 12)), (2.7, (12, 52, 92, 132, 172))) for a in angles]; v.hull(fend, (3.4, 4.5), paint, .07, both=True)
    v.box((-5.9, -2.3), (-2.9, 2.9), (2, 4.4), red, w=.2); v.add(solid([[(-7.3, y, 4.2), (-6.1, y, 4.2), (-6.8, y, 7.6), (-7.6, y, 7.6)] for y in (-2.9, 2.9)], .2), lambda c: (red(c), seam(c, (c.y / 1.45 % 1 - .5) * 1.45, w=.12)))
    # Its hood: brown cloth over ribs that fan out from one hinge on each side, open ahead. Behind it comes down to the box, with a small window in it
    brown, seamed = rgb(124, 66, 41), rgb(158, 112, 78); ribs = [(181, 4.75), (142, 6.15), (117, 6.2), (92, 5.95), (67, 6.1), (43, 6.6)]; hinge = V(-3.3, 6.5); bow = [hinge + r * V(np.cos(np.radians(a)), np.sin(np.radians(a))) for a, r in ribs]
    def hood(c):
        m = cloud(c.P, .5, 26, 3); c.lay(c.all, brown * (1 + .34 * (m[:, None] - .5))); c.lay(.5 * step(.56, .66, cloud(c.P, .8, 34, 2)), brown * .6); c.lay(.35 * step(.44, .34, m), seamed); w = np.degrees(np.arctan2(c.z - hinge[1], c.x - hinge[0])); k = np.min([np.abs(w - a) for a, _ in ribs], 0)
        c.lay(.45 * step(3, 11, k), brown * .5); c.lay(step(2.2, 1, k) * (.25 + .5 * step(.4, .62, cloud(c.P, .9, 35, 2))), seamed); c.lay(np.exp(-(c.edge / .16) ** 2) * (.2 + .5 * step(.4, .6, cloud(c.P, .9, 36, 2))), seamed); c.rough[:] = .95          # a hem, rubbed pale here and there
        back = (c.N[:, 0] < -.7) * (np.abs(c.y) < 2.6); q = np.hypot(np.maximum(np.abs(c.y) - 1.25, 0), c.z - 8.7) - .42; c.lay(back * step(.34, .24, q), seamed); c.lay(back * step(.05, -.05, q), rgb(26, 22, 20))
    mid = lambda p, q, s: (p + q) / 2 - unit((p + q) / 2 - hinge) * s; line = [q for i, p in enumerate(bow) for q in ([p] if i == 5 else [p, mid(p, bow[i + 1], .14 * (i > 0))])]; across = [-3.3, -3.05, -1.6, 0, 1.6, 3.05, 3.3]; sag = [-.4, -.06, 0, .06, 0, -.06, -.4]
    top = np.array([[(*(p + unit(p - hinge) * h)[:1], y, (p + unit(p - hinge) * h)[1]) for y, h in zip(across, sag)] for p in line]); v.add(soft(top), hood); inner = V(hinge[0], 0, hinge[1]) + (top[::2, ::-3] - V(hinge[0], 0, hinge[1])) * V(.965, .97, .965); v.add([Sheet(s.at, -s.normal, s.flat, s.tri, s.edge) for s in soft(inner)], brown * .45, fine=.4)
    fan = [tuple(hinge + (p - hinge) * .97) for p in line] + [(hinge[0] + 2.2, hinge[1] - .2), (hinge[0] - 4.2, hinge[1] - .25)]; v.hull(fan[::-1], (3.16, 3.3), hood, .03, both=True)
    # Ahead: saddle, tank, fork, bars and lamp
    v.hull([(-.8, 1.6), (4.4, 1.6), (6.6, 4.9), (7.9, 6.2), (7.3, 7.4), (6.4, 7.2), (4.9, 5.2), (2.8, 4), (-.4, 2.4)], .8, paint, .3); v.hull([(2.1, 4), (4.9, 4.7), (4.9, 5.1), (4.2, 5.3), (2, 4.75)], .72, rgb(48, 42, 40), .2)
    v.hull([(6.2, 3.7), (7.6, 4.9), (9.3, 5.1), (10.9, 3.9), (11.1, 4.15), (9.5, 5.45), (7.4, 5.3), (6, 4)], .55, paint, .1); rods(v, [((7.3, .5, 7), (8.8, .5, 2.4)), ((7.3, -.5, 7), (8.8, -.5, 2.4))], .17, PALE_IRON, 5); v.round([(-.7, .3), (-.2, .62), (.3, .66), (.36, .5), (.36, 0)], put((8.5, 0, 6.6)), lambda c: (c.lay(c.all, PALE_IRON), c.lay(step(.34, .36, c.a), rgb(232, 226, 200))), 9, .04)
    v.tube([(6.5, 3.3, 7.3), (7, 2.1, 7.5), (7.4, .6, 7.3), (7.4, -.6, 7.3), (7, -2.1, 7.5), (6.5, -3.3, 7.3)], [.2, .16, .15, .15, .16, .2], lambda c: (c.lay(c.all, PALE_IRON * .8), c.lay(step(2.3, 2.4, np.abs(c.y)), INSIDE)), 5)
    def wheel(r, wide, inner=True):
        rim = r * .72
        def skin(c): q = np.hypot(c.b, c.c); w = np.arctan2(c.c, c.b) * 9 / np.pi; c.lay(c.all, rgb(40, 39, 37)); c.lay(step(.2, .12, np.abs((w + .5) % 1 - .5) * q * np.pi / 9), rgb(150, 148, 140)); c.lay(band(rim * .86, rim * 1.02, q, .04), rgb(158, 156, 148)); c.lay(step(r * .2, r * .17, q), rgb(140, 138, 130)); c.lay(step(rim * 1.02, rim * 1.06, q), RUBBER * .9); c.lay(step(r * .93, r * .96, q) * band(.3, .7, np.arctan2(c.c, c.b) * 14 / np.pi % 1, .1), RUBBER * .6)
        h = wide / 2; return lathe([*([(-h * 1.2, 0), (-h * .2, rim), (-h * .8, rim * 1.08), (-h, r * .88)] if inner else [(-h, 0), (-h, r * .88)]), (-h * .5, r), (h * .5, r), (h, r * .88), (h * .8, rim * 1.08), (h * .2, rim), (h * 1.2, 0)], 12, 0.), skin
    v.on('TIRE01'); v.add(*wheel(2.4, .8), put((8.8, 0, 2.4), LEFT)); v.on('TIRE02'); v.add(*wheel(2.1, .9, False), put((-4.3, 3.95, 2.1), LEFT), both=True); return v
