# The conifers of our maps: firs, spruces, pines and cypresses, each with the habit by which one knows it, and under snow. It has the painters of their boughs, the ways they grow and the table CONIFERS, which trees.py takes into its own.
from trees_kit import *

# ---------------------------------------------------------------- painting
KITE = .40      # how far out a bough is widest
KITE_ROOM = lambda t: (t / KITE if t < KITE else (1 - t) / (1 - KITE)) * .97
def needled(canvas, r, a, b, z, count, long, tone, thin=.13, angle=(.45, 1.0)):
    """Needles on both sides of a twig, darker below and at its foot"""
    a, b = np.asarray(a, float), np.asarray(b, float); way = unit(b - a); side = np.array([-way[1], way[0]]); own = r.uniform(.88, 1.10)
    for _ in range(count):
        u = r.uniform(.02, 1) ** .9; w = r.choice((-1, 1)) * r.uniform(*angle) * (1 - .5 * u); d = way * math.cos(w) + side * math.sin(w); high = r.uniform(-.14, .12); l = long * r.uniform(.7, 1.2) * (1.15 - .35 * u)
        leaf(canvas, (*(mix(a, b, u)), z * u + high), (*d, r.uniform(-.2, .25)), (0, 0, 1), l, l * thin, tone(u, high) * own, fold=.2, steps=2, blunt=1, rib=.03)

def spruce_bough(seed, width=192, height=256, pairs=7, needles=170, long=.088, colour=(1.0, 1.04, .72), old=(.24, .31, .22), wood=(.36, .29, .22), snow=0., room=KITE_ROOM, lean=(.45, .80), uneven=.34, forks=(.24, .42, .58, .73, .87), cap=1.):
    """A bough of a spruce or a fir from above, its root below and its tip on top: branches of uneven length with many fine twigs of their own, that stand apart, so that from where one plays it is a bough and no fern. `snow`: how much lies on its outer part, in caps along the twigs, `cap` times as large"""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; colour, old = np.asarray(colour), np.asarray(old); y = lambda t: (2 * t - 1) * tall * .985; at = lambda p: (p[1] / tall / .985 + 1) / 2; bow = r.normal(0, .05); mid = lambda t: np.array([bow * math.sin(math.pi * t), y(t)])
    turn = lambda d, w: np.array([d[0] * math.cos(w) - d[1] * math.sin(w), d[0] * math.sin(w) + d[1] * math.cos(w)]); inside = lambda p, edge=.04: abs(p[0]) < room(min(max(at(p), 0), 1)) - edge and at(p) < .99; lumps = r.normal(0, 1, (7, 7)); twigs = []
    for k in range(6): twig(c, (*mid(k / 6), 0), (*mid((k + 1) / 6.3), 0), .036 * (1.1 - k / 6), wood, .8)
    def grow(a, d, far, z, forks):
        b = a + d * far; twigs.append((a, b, z)); twig(c, (*a, -.02), (*b, z), .016, wood, .3)
        for u in forks:
            for s in (-1, 1):
                e = turn(d, s * r.uniform(.55, .95)); l = .06; p = a + d * far * (u + r.uniform(-.06, .06))
                while l < far * .48 * (1.25 - u) and inside(p + e * l): l += .02
                if l > .07: twigs.append((p, p + e * l * r.uniform(.75, 1), z * u + r.uniform(-.08, .04)))
    for i in range(pairs):
        for side in (-1, 1):
            t = .07 + .74 * (i + .5 * (side > 0) + r.uniform(-.22, .22)) / (pairs - .5); q = r.uniform(*lean); far = .04; d = np.array([side * math.cos(q), math.sin(q)]); a = mid(t)
            while far < 2 and inside(a + d * far): far += .02
            grow(a, d, far * r.uniform(1 - uneven, 1), r.uniform(-.2, .1), forks)
    grow(mid(.42), unit(mid(1) - mid(.42)), y(.985) - y(.42), .04, (.30, .52, .72, .88))
    tone = lambda u, high: mix(old, colour, smooth(.0, .9, u) * .8 + .2 * r.random()) * mix(.38, 1.08, smooth(-.14, .10, high)) * (np.array([.62, .74, .44]) if snow else 1)
    for a, b, z in twigs: needled(c, r, a, b, z, int(needles * float(np.hypot(*(b - a)))) + 5, long, tone)
    for a, b, z in twigs if snow else ():
        l = float(np.hypot(*(b - a))); out = .5 * (a + b); g = ((out / (1, tall) + 1) / 2 * 6.99).clip(0, 6.99).astype(int)
        if abs(out[0]) * .8 + max(at(out) - .25, 0) > .24 and lumps[g[1], g[0]] > .25 - snow: needled(c, r, mix(a, b, .2), b, z + .13, int(.20 * needles * l) + 1, long * .9, lambda u, high: np.array([1.10, 1.13, 1.16]))      # white needles at their edge
        for u in np.arange(.12, 1.0, .026 / max(l, .05)):                       # none near the trunk, under the boughs above
            p = mix(a, b, u) + r.normal(0, .010, 2); g = ((p / (1, tall) + 1) / 2 * 6.99).clip(0, 6.99).astype(int); far_out = abs(p[0]) * .8 + max(at(p) - .25, 0)
            if far_out > .28 and lumps[g[1], g[0]] > .42 - snow - .6 * (far_out - .28): heap(c, r, p, z * u + .15, cap * r.uniform(.034, .052) * (1.25 - .55 * u))
    return c.done() if snow else exposed(c.done(), .86)

def pine_bough(seed, width=192, height=256, bare=.26, limbs=3, needles=40, long=.34, colour=(1.0, 1.04, .74), old=(.46, .54, .36), wood=(.52, .38, .28), snow=0., inner=(.52,), under=0, uneven=.22):
    """A bough of a pine from above, its root below and its tip on top, in the same kite as that of a fir: bare wood, and at the ends of its twigs tufts of long needles that stand apart. `snow`: how much lies on the tufts. `under`: so many dark needles in the shade between them."""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; colour, old = np.asarray(colour), np.asarray(old); y = lambda t: (2 * t - 1) * tall * .985; at = lambda p: (p[1] / tall / .985 + 1) / 2
    bow = r.normal(0, .07); mid = lambda t: np.array([bow * math.sin(math.pi * t), y(t)]); tufts = [(mid(.86), np.array([0, 1.]), .05, 1.05)]
    for a, b in zip(np.linspace(0, .84, 7), np.linspace(.14, .96, 7)): twig(c, (*mid(a), 0), (*mid(b), 0), .042 * (1.1 - a), wood, .8)
    for i in range(limbs):
        for side in (-1, 1):
            t = bare + (.74 - bare) * (i + .5 * (side > 0) + r.uniform(-.12, .12)) / (limbs - .5); lean = r.uniform(.40, .75); d = np.array([side * math.cos(lean), math.sin(lean)]); far = .1; a = mid(t)
            while far < 2 and abs((a + d * far)[0]) < KITE_ROOM(min(at(a + d * far), 1)) - .16: far += .02
            far *= r.uniform(1 - uneven, 1); z = r.uniform(-.12, .10); b = a + d * far; twig(c, (*a, -.02), (*b, z), .022, wood, .4); tufts.append((b, d, z, 1))
            for u in inner if far > .45 else (): q = r.choice((-1, 1)) * r.uniform(.6, 1.0); e = np.array([d[0] * math.cos(q) - d[1] * math.sin(q), d[0] * math.sin(q) + d[1] * math.cos(q)]); p = a + d * far * u; twig(c, (*p, z * u), (*(p + e * .16), z * u), .014, wood, .4); tufts.append((p + e * .14, unit(e + d), z * u - .04, .8))
    tufts.append((mid(.60) + r.normal(0, .03, 2), np.array([0, 1.]), .03, .85))
    for p, d, z, big in tufts if under else (): needled(c, r, p - d * .30, p + d * .10, z - .22, under, .26, lambda u, high: (np.array([.40, .52, .34]) if snow else old * .70) * r.uniform(.7, 1.15), thin=.11)
    for p, d, z, big in tufts:
        own = r.uniform(.80, 1.14); big *= r.uniform(.78, 1.16)
        for j in range(int(needles * big)):
            w = r.normal(0, .95); e = np.array([d[0] * math.cos(w) - d[1] * math.sin(w), d[0] * math.sin(w) + d[1] * math.cos(w)]); l = long * big * r.uniform(.5, 1.1) * (1 - .16 * abs(w)); high = z + r.uniform(-.14, .14); foot = p - d * .07 + r.normal(0, .018, 2); edge = foot + e * l
            if abs(edge[0]) > KITE_ROOM(min(max(at(edge), 0), 1)) + .05: l *= .6
            tone = mix(old, colour, r.random()) * mix(.38, 1.08, smooth(-.14, .12, high - z)) * own; leaf(c, (*foot, high), (*e, r.uniform(-.1, .5)), (0, 0, 1), l, l * .070, tone * (np.array([.90, 1., .66]) * (1.28 if under else .95) if snow else 1), fold=.2, steps=2, blunt=1, rib=.03)
        if snow and at(p) > .34:                                                # a small cushion where they grow, and white needles that stand out from it
            for _ in range(7): heap(c, r, p + d * r.uniform(-.04, .10) + r.normal(0, .032, 2), z + .17, big * r.uniform(.040, .068))
            for _ in range(int(needles * 1.25 * big)): w = r.normal(0, .95); e = np.array([d[0] * math.cos(w) - d[1] * math.sin(w), d[0] * math.sin(w) + d[1] * math.cos(w)]); l = long * big * r.uniform(.55, 1.08) * (1 - .16 * abs(w)); leaf(c, (*(p - d * .05 + r.normal(0, .018, 2)), z + .15 + r.uniform(0, .05)), (*e, r.uniform(-.1, .3)), (0, 0, 1), l, l * .105, np.array([1.16, 1.18, 1.20]) * r.uniform(.90, 1.), fold=.15, steps=2, blunt=1, rib=.02)
    return c.done() if snow else exposed(c.done(), .86)

def bare_bough(seed, width=64, height=256, snow=.6, wood=(.56, .51, .49)):
    """A dead bough: wood that forks, and a line of snow on it that comes and goes, narrower than the wood: else thin wood is gone near by and its snow hangs in the air"""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; ways = []
    def grow(a, angle, long, thick, forks):
        p = np.asarray(a, float); n = max(int(long / .30), 3); sides = {round(n * (k + 1) / (forks + 1.3) + r.uniform(-.3, .3)): (-1) ** k for k in range(forks)}
        for k in range(n):
            angle += r.normal(0, .13) - .22 * angle * (forks > 2); q = p + np.array([math.sin(angle), math.cos(angle)]) * long / n
            if q[1] > tall * .985: return
            edge = KITE_ROOM(min(max((q[1] / tall + 1) / 2, 0), 1)) * .96; q[0] = np.clip(q[0], -edge, edge)
            w = thick * (1 - .42 * k / n); twig(c, (*p, 0), (*q, 0), w, wood, .92); ways.append((p, q, w)); p = q
            if k in sides: grow(p, angle + sides[k] * r.uniform(.45, .75), min(long * .46, 3.4) * r.uniform(.8, 1.1) * (1.2 - .5 * k / n), w * .88, 1 if forks > 2 else 0)
    grow((0, -tall * .99), 0., tall * 1.96, .100, 4); lumps = r.normal(0, 1, 12)
    for p, q, w in ways:
        for u in np.arange(0, 1, .10):
            m = mix(p, q, u) + (-w * .22, 0)
            if lumps[int((m[1] / tall + 1) * 5.9)] > .7 - 1.4 * snow: heap(c, r, m, .06, w * r.uniform(.42, .56))
    return c.done()

def scales(seed, width=64, height=256, count=26, colour=(.86, 1.0, .60), old=(.16, .25, .12)):
    """A spray of a cypress that stands upright: short blunt twigs close together, light at their ends and black between them"""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; y = lambda t: (2 * t - 1) * tall * .985; colour, old = np.asarray(colour), np.asarray(old)
    for i in range(count):
        for side in (-1, 1):
            t = .02 + .93 * (i + .5 * (side > 0)) / count; q = r.uniform(.75, 1.15); d = np.array([side * math.cos(q), math.sin(q)]); far = max((KITE_ROOM(t + .04) - .10) / math.cos(q), .10) * r.uniform(.6, 1.05); a = np.array([r.normal(0, .05), y(t)]); z = .25 * r.random()
            for k in range(max(int(far / .22), 1)): needled(c, r, a + d * far * k / max(int(far / .22), 1) + r.normal(0, .05, 2), a + d * far * (k + 1) / max(int(far / .22), 1), z + .3 * r.random(), 9, .24, lambda u, high: mix(old, colour, smooth(.25, 1, u) * r.uniform(.5, 1)) * mix(.45, 1.05, smooth(-.14, .1, high)), thin=.20, angle=(.15, .7))
    return exposed(c.done(), .86)

def heap(canvas, r, p, high, big):
    """A little snow: a flat cushion, white, with a breath of blue at its foot; many of them flow into a cap"""
    n = 9; w = 2 * math.pi * np.arange(n) / n; k = big * r.uniform(.82, 1.18, n); ring = lambda f, up: [(p[0] + k[i] * f * math.cos(w[i]), p[1] + k[i] * f * math.sin(w[i]), high + big * up) for i in range(n)]; lit = [1.] + [.985 + .015 * math.sin(q + .5) for q in w] + [.90 + .05 * math.sin(q + .5) for q in w]
    canvas.faces([(*p, high + big * .5)] + ring(.75, .36) + ring(1.25, 0), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + (i + 1) % n, 1 + n + i, 1 + n + (i + 1) % n) for i in range(n)], [mix((.90, .95, 1.0), (1.0, 1.0, .98), smooth(.85, .98, v)) * v for v in lit])

def spruces():
    """Two boughs of a spruce or a fir and a top, green above and with snow below; brown bark and grey"""
    page = Page()
    for row, snow in ((0, 0), (256, .62)): name = 's' if snow else ''; page.put('a' + name, 0, row, spruce_bough(3, snow=snow)).put('b' + name, 192, row, spruce_bough(8, snow=snow)).put('top' + name, 384, row, spruce_bough(5, 64, 256, pairs=13, needles=90, long=.24, uneven=.12, forks=(), snow=snow and .95, cap=2.6)).put('bark' + name, 464, row, bark(2, 48, 256, (.56, .50, .47) if snow else (.46, .37, .31)), True)
    return page

def pines():
    """Two boughs of pines, an open one and a full one, green above and with snow below; a spray of a cypress; a dead bough with snow; red bark and grey"""
    page = Page()
    for row, snow in ((0, 0), (256, .9)): name = 's' if snow else ''; page.put('a' + name, 0, row, pine_bough(3, snow=snow)).put('b' + name, 192, row, pine_bough(8, limbs=4, bare=.16, inner=(.32, .66), long=.29, needles=46, under=26, uneven=.50, snow=snow)).put('bark' + name, 464, row, bark(2, 48, 256, (.76, .73, .71) if snow else (.56, .43, .36)), True)
    return page.put('scales', 384, 0, scales(5)).put('bare', 384, 256, bare_bough(2))

# ---------------------------------------------------------------- building
def whorls(tree, seed, tiers, colour, parts, axis=lambda z: np.array([0, 0, z]), deep=.56, dim=.93, warm=(1.05, 1.02, .86), hue=.05, lift=.72, roll=.12, astray=.16, uneven=.14, jitter=1.0, arch=.10, sides=.13, start=0., widest=KITE, flat=.6):
    """Boughs round a trunk, whorl by whorl, each two triangles with its rib between them. `tiers`: for each whorl the height at which it leaves the trunk, or the place, how far it reaches, how many boughs it has, how steeply they hang (below 0: they rise), and how broad they are for
    their length. `axis`: where the trunk is at a height. `deep` and `dim`: how dark it is at the trunk, and low down. `arch`, `sides`: how much a bough is bent upward in its middle, and how much its sides hang. `start`: so much of its way from the trunk is left out, where one would see nothing of it."""
    r = np.random.default_rng(seed); colour = np.asarray(colour, float); places = [axis(q[0]) if np.isscalar(q[0]) else np.asarray(q[0], float) for q in tiers]; low, high = (f(p[2] for p in places) for f in (min, max))
    for i, (place, (_, reach, n, hang, plump)) in enumerate(zip(places, tiers)):
        a0, z = r.uniform(0, 7), place[2]; tree.bough = (3 * i) % 10
        for j in range(n):
            a = a0 + 2 * math.pi * (j + r.uniform(-astray, astray)) / n; long = reach * r.uniform(1 - uneven, 1 + .4 * uneven); h = hang + r.normal(0, .08); out = np.array([math.cos(a), math.sin(a), 0]); side = np.array([-math.sin(a), math.cos(a), 0]); foot = place + (0, 0, r.uniform(-jitter, jitter)); root = foot + out * .2
            way = out * math.cos(h) - (0, 0, math.sin(h)); tip = root + way * long; root = root + way * long * start; long *= 1 - start; broad = long * plump * r.uniform(.92, 1.08); x = r.normal(0, roll); s = side * math.cos(x) + np.array([0, 0, math.sin(x)]); rib = mix(root, tip, widest) + (0, 0, long * arch); P = np.array([root, rib + s * broad / 2 - (0, 0, broad * sides), tip, rib - s * broad / 2 - (0, 0, broad * sides)])
            own = colour * (1 + r.normal(0, hue, 3)) * r.uniform(.90, 1.06) * mix(dim, 1, smooth(low, high, z)); away = lambda p: unit(unit((p - foot + (0, 0, .25 * long)) * (1, 1, flat)) + (0, 0, lift)); N = [away(p) for p in P]; N[1], N[3] = unit(N[1] + side * .35), unit(N[3] - side * .35); flip = r.random() < .5
            tree.add(P, N, tree.page.uv(parts[r.integers(len(parts))], (.5, 1 - flip, .5, 0 + flip), (0, widest, 1, widest)), [own * mix(deep, 1, smooth(.10, .95, q)) * mix((1, 1, 1), warm, q) for q in (0, .62, 1, .62)], [(0, 1, 2), (0, 2, 3)])
    tree.bough = 255

def tip(tree, foot, high, wide, part, colour, turns=2, widest=KITE, deep=.7, bough=7):
    """The top of a conifer: narrow kites that cross, each two triangles"""
    tree.bough = bough; foot = np.asarray(foot, float); colour = np.asarray(colour, float); up = np.array([0, 0, high])
    for i in range(turns):
        a = math.pi * i / turns + .4; s = np.array([math.cos(a), math.sin(a), 0]); P = [foot, foot + up * widest + s * wide / 2, foot + up, foot + up * widest - s * wide / 2]
        tree.add(P, [unit((0, 0, 1)), unit(s + (0, 0, .5)), unit((0, 0, 1)), unit((0, 0, .5) - s)], tree.page.uv(part, (.5, 1, .5, 0), (0, widest, 1, widest)), [colour * deep, colour * .9, colour * .9, colour * .9], [(0, 1, 2), (0, 2, 3)])
    tree.bough = 255

def dome(middle, wide, high, rows, count, plump=.85, low=-.45, up=1.15, root=.30, least=3):
    """Whorls whose tips lie on a dome: the round crown of a pine, or one cloud of several. `count`: how many boughs the widest whorl has. `low`, `up`: from which angle over the level of its middle to which. `root`: from so low in it the boughs come."""
    middle = np.asarray(middle, float); out = []
    for e in np.linspace(low, up, rows): x, z = wide * math.cos(e), high * math.sin(e); foot = z * root - (1 - root) * high * .25; out.append((middle + (0, 0, foot), math.hypot(x, z - foot), max(round(count * math.cos(e) ** .8), least), -math.atan2(z - foot, x), plump * (1 + .25 * (e > .6))))
    return out

def column(high, wide, colour, count=54, long=.21, broad=7.3, foot=0., wood='bark'):
    """A cypress: a dark drop, widest in its lower third, pointed, out of short sprays that stand upright and lie over each other like scales"""
    def make(page, seed, sheet=None, turn=0):
        t = Tree(page); r = np.random.default_rng(seed + 1000 * turn); c = np.asarray(colour, float); body = lambda q: wide * math.sin(math.pi * min(max(q, 0), 1) ** .60) ** .9; n = 15 if sheet else count; l = long * (1.75 if sheet else 1); tall = high - foot; last = 1.02 - l
        for i in range(n):
            q = last * ((i + .5) / n) ** .92 + r.uniform(-.015, .015); a = math.pi * (3 - 5 ** .5) * i + r.uniform(-.25, .25); d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); own = l * r.uniform(.92, 1.1) if i < n - 3 else 1 - q; root, end = d * (body(q) * .80 + .2) + (0, 0, foot + q * tall), d * (body(q + own) * 1.02 + (.35 if i < n - 3 else 0)) + (0, 0, foot + (q + own) * tall); w = broad * (sheet * 1.5 if sheet else 1) * r.uniform(.9, 1.1) * mix(.75, 1, body(q + own * .4) / wide); rib = mix(root, end, KITE); rib[:2] = d[:2] * (body(q + own * KITE) + .5)
            k = c * (1 + r.normal(0, .01 if sheet else .05, 3)) * r.uniform(.84, 1.10) * mix(.74, 1, smooth(0, .6, q)); t.bough = i % 10; t.add([root, rib + s * w / 2 - d * w * .12, end, rib - s * w / 2 - d * w * .12], [unit(d + (0, 0, .1)), unit(d + s * .6 + (0, 0, .35)), unit(d + (0, 0, .6)), unit(d - s * .6 + (0, 0, .35))], page.uv('scales', (.5, 1, .5, 0), (0, KITE, 1, KITE)), [k * p for p in (.45, .85, 1, .85)], [(0, 1, 2), (0, 2, 3)])
        t.bough = 255; t.tube([(0, 0, -.5), (0, 0, foot + tall * .2)], [.9, .5], wood, 3, (.5,) * 3); return t
    return make

def cone(low, high, wide, tiers, most, least, hang, plump, end=.24, curve=.9, rise=.82):
    """The whorls of a cone from `low` to `high`. `hang`, `plump`: below and above. `end`: the breadth of the highest one as a part of the lowest's. `curve`: below 1 it is hollow. `rise`: below 1 they lie closer above, where they are small"""
    return [(mix(low, high, t ** rise), wide * mix(1, end, t ** curve), round(float(mix(most, least, t))), float(mix(*hang, t)), float(mix(*plump, t))) for t in np.linspace(0, 1, tiers)]

def grown(tiers, colour, parts='ab', top=None, trunk=((0, 0, -.5), (0, 0, 20)), thick=(1.3, .5), far=(), snow='', wood='bark', woods=(.9, .8, .45), **shape):
    """A kind: `tiers` for near by and `far` for afar, the top as (height of its foot, its height, its breadth, its part), a trunk along a path. `snow`: the letter of the parts with snow."""
    def make(page, seed, sheet=None, turn=0):
        t = Tree(page); c = np.asarray(colour, float); path = np.asarray(trunk, float); axis = lambda z: np.array([np.interp(z, path[:, 2], path[:, 0]), np.interp(z, path[:, 2], path[:, 1]), z]); rows = [(z, reach, n, hang, plump * sheet) for z, reach, n, hang, plump in far] if sheet else tiers
        whorls(t, seed + 1000 * turn, rows, c, [p + snow for p in parts], axis, **{**shape, **(dict(hue=.012, uneven=.06) if sheet else {})})
        if top: tip(t, axis(top[0]), top[1], top[2] * (1.25 if sheet else 1), top[3] + snow, c)
        keep = sorted({0, len(path) // 2, len(path) - 1} if len(path) > 3 else {0, len(path) - 1}) if sheet else range(len(path)); w = np.interp(np.linspace(0, 1, len(path)), np.linspace(0, 1, len(thick)), thick); k = np.interp(np.linspace(0, 1, len(path)), np.linspace(0, 1, len(woods)), woods); t.tube(path[list(keep)], w[list(keep)], wood + snow, 3 if sheet else 4, np.repeat(k[list(keep)][:, None], 3, 1)); return t
    return make

def stump(high, foot, top, colour, cut, roots=4, uneven=.35):
    """What is left of a felled tree: roots that spread, bark, and a pale cut, slanting a little, with a darker heart. `foot`, `top`: how far its roots and its cut reach"""
    def make(page, seed, sheet=None, turn=0):
        t = Tree(page); r = np.random.default_rng(seed); n = 5 if sheet else 2 * roots; w = 2 * math.pi * np.arange(n + 1) / n; w[-1] = w[0]; rings = [(-.3, foot * 1.04), (high * .42, None), (high, top)] if not sheet else [(-.3, foot * .82), (high, top)]; lean = r.normal(0, .10, 2); P, N, uv, C, T = [], [], [], [], []
        out = np.stack([np.cos(w), np.sin(w), 0 * w], -1); star = np.where(np.arange(n + 1) % 2 == 0, 1, .58) * r.uniform(1 - uneven, 1, n + 1) if not sheet else np.ones(n + 1); star[-1] = star[0]; round_ = r.uniform(.90, 1.06, n + 1); round_[-1] = round_[0]
        for k, (z, far) in enumerate(rings):
            reach = far * star if k == 0 else far * round_ if far else mix(top, foot, .16) * mix(1, star, .35)
            for i in range(n + 1): p = out[i] * reach[i] + (0, 0, z); p[2] += (p[:2] @ lean) * (k == len(rings) - 1); P.append(p); N.append(out[i] + (0, 0, .45)); uv.append(page.uv('bark', 1 - abs(1 - 2 * i / n), .06 + .80 * max(z, 0) / high)); C.append(np.asarray(colour) * ((.62, .88, 1)[k] if not sheet else (.72, 1)[k]))
        for k in range(len(rings) - 1):
            for i in range(n): a, b = k * (n + 1) + i, (k + 1) * (n + 1) + i; T += [(a, a + 1, b), (b, a + 1, b + 1)]
        m = len(P); last = m - n - 1; heart = [] if sheet else [mix((0, 0, high), P[last + i], .45) for i in range(n)]; face = [P[last + i] for i in range(n)] + heart + [np.array([0, 0, high])]; c = np.asarray(cut, float)
        P += face; N += [(0, 0, 1)] * len(face); uv += [page.uv('barks', .5 + q[0] / top * .3, .80 + q[1] / top * .05) for q in face]; C += [c] * n + [c * .90] * len(heart) + [c * .70]
        for i in range(n): j = (i + 1) % n; T += [(m + i, m + j, m + n)] if sheet else [(m + i, m + j, m + n + i), (m + n + i, m + j, m + n + j), (m + n + i, m + n + j, m + 2 * n)]
        t.add(P, N, uv, C, T); return t
    return make

# ---------------------------------------------------------------- the kinds
OLIVE, DEEP, DARK, PALE = (.91, .97, .76), (.77, .94, .40), (.88, 1., .80), (1., 1., .95)
LADEN = dict(deep=1., dim=1., hue=.012, lift=2.4, warm=(1, 1, 1))          # under snow: white takes no colour, and the light comes back from the ground
SNOW = dict(LADEN, deep=.70)          # and one sees into the dark between the boughs
ROUND = dict(parts='b', lift=1.15, arch=.16, sides=.18, start=.30, jitter=.7, deep=.62, dim=.96, uneven=.20, roll=.25)
CONIFERS = {}
def kind(name, family, seed, covers, middle, make, is_snowy=False, **says): CONIFERS[name] = ((f'trees-{family}', seed, covers, make, (0, 0, middle), 'snow' if is_snowy else 'green'), dict(dict(hue=(.02, .02, .02), loose=.4) if is_snowy else dict(hue=(.07, .05, .07), loose=.5), **says))
def both(name, snowy, family, seeds, covers, middle, tiers, colour, white=(1, 1, 1), slim=1., also=None, **more):
    """A kind and its sister under snow, whose colour is `white`, and whose boughs are so much slimmer, since snow fills them. `also`: one more name that has the snowy one"""
    for n, seed, c, s in ((name, seeds[0], covers[0], ''), (snowy, seeds[-1], covers[-1], 's')): kind(n, family, seed, c, middle, grown([(*q, p * slim) for *q, p in tiers] if s else tiers, white if s else colour, snow=s, **{**more, **((SNOW if family == 'fir' else LADEN) if s else {})}), bool(s), **(dict(replaces=[n, also]) if s and also else {}))

# The fir: a broad cone, its boughs nearly level; and a younger, slimmer one, since no conifer stands more often on maps
kind('ptpine01_hi', 'fir', 11, 5150, 23, grown(cone(13.6, 40, 16.2, 8, 8, 5, (.46, .24), (.68, .78), end=.25, curve=1.), (.86, .98, .47), top=(38, 8.7, 4.2, 'top'), trunk=((0, 0, -.5), (0, 0, 3), (0, 0, 28)), thick=(1.35, .95, .4), far=cone(13.6, 37, 15.8, 4, 4, 3, (.46, .24), (.95, .95), end=.33)))
kind('ptpine01', 'fir', 11, 4420, 23, grown(cone(12.6, 39.5, 14.3, 8, 7, 5, (.38, .16), (.74, .80), end=.25, curve=1.06), (.88, .98, .50), top=(37.6, 8.4, 4., 'top'), trunk=((0, 0, -.5), (0, 0, 3), (0, 0, 28)), thick=(1.25, .9, .4), far=cone(12.6, 36.5, 14., 4, 4, 3, (.38, .16), (.95, .95), end=.33)))
kind('ptpine01_s', 'fir', 24, 3640, 22, grown(cone(13, 37.5, 13.4, 8, 7, 4, (.46, .24), (.60, .66), end=.28, curve=1.), (1, 1, 1), top=(35.2, 8.2, 4., 'top'), trunk=((0, 0, -.5), (0, 0, 3), (0, 0, 26)), thick=(1.3, .95, .4), snow='s', far=cone(13, 35, 13.4, 4, 4, 3, (.46, .24), (1., 1.), end=.33), **LADEN), True)
# Spruces: narrow, with hanging boughs; the second is older and fuller, the third stands in snow.
kind('ptspruce01', 'fir', 8, 4163, 23, grown(cone(18, 42, 14.2, 8, 8, 4, (.62, .45), (.63, .70), end=.30, curve=1.), OLIVE, top=(40, 8.5, 3.6, 'top'), trunk=((0, 0, -.5), (0, 0, 4), (0, 0, 30)), thick=(1.35, 1.0, .4), far=cone(17, 39, 14.2, 4, 4, 3, (.62, .45), (.95, .95), end=.35), lift=1.3))
kind('ptspruce01_hi', 'fir', 32, 5253, 23, grown(cone(17, 40.5, 16.8, 8, 8, 5, (.66, .45), (.74, .84), end=.27, curve=.9), OLIVE, top=(38.5, 9, 4.4, 'top'), trunk=((0, 0, -.5), (0, 0, 4), (0, 0, 30)), thick=(1.35, 1.0, .4), far=cone(16, 38, 16.4, 4, 4, 3, (.66, .45), (.95, .95), end=.35), lift=1.3))
kind('ptspruce01_s', 'fir', 32, 2844, 20, grown(cone(15.5, 34.5, 12.4, 8, 7, 4, (.62, .45), (.62, .68), end=.30, curve=1.), (1, 1, 1), top=(31.5, 8.5, 3.6, 'top'), trunk=((0, 0, -.5), (0, 0, 4), (0, 0, 26)), thick=(1.35, 1.0, .4), snow='s', far=cone(15, 32, 12.4, 4, 4, 3, (.62, .45), (.95, .95), end=.35), **SNOW), True)
# A spruce like a column, green down to the ground, and a smaller one on a trunk, which stands only in snow
both('ptpine04', 'ptpine04_s', 'fir', (39, 4), (3643,), 25, cone(9, 46.5, 10.6, 12, 5, 4, (.70, .45), (.92, .95), end=.42, curve=.8, rise=.90), DEEP, (.99, 1, .95), top=(44, 8, 3.6, 'top'), trunk=((0, 0, -.5), (0, 0, 30)), thick=(1.1, .5), far=cone(8.5, 43.5, 11., 6, 3, 2, (.66, .45), (1.1, 1.2), end=.44, curve=.8))
kind('ptpine04_s2', 'fir', 32, 3040, 21, grown(cone(16, 37, 11.2, 8, 6, 5, (.55, .4), (.80, .84), end=.36, curve=1.), (.99, 1, .95), top=(35.5, 7.5, 3.6, 'top'), trunk=((0, 0, -.5), (0, 0, 30)), thick=(1.2, .5), snow='s', far=cone(16, 35, 11., 4, 4, 3, (.55, .4), (1., 1.), end=.4), **SNOW), True)
# A tall pine: a bare red trunk, and high up boughs in a few flat storeys
both('ptpine02', 'ptpine02_s', 'pine', (38, 26), (2845, 2817), 26, [(28, 14, 5, .30, .66), (31, 12, 2, .05, .66), (38, 12.5, 6, .22, .64), (45, 9.5, 5, .15, .70), (50, 7.5, 5, -.25, .76)], DARK, slim=.90, also='ptpine03', parts='aab', trunk=((0, 0, -.5), (.3, 0, 14), (-.2, .3, 30), (0, 0, 50)), thick=(1.25, 1.0, .8, .35), woods=(.8, .9, .9, .6), arch=.05, jitter=.8, far=[(29.5, 13, 5, .25, .85), (38.5, 11, 4, .22, .85), (47, 8.5, 4, -.10, .9)])
# Small pines with round crowns: one cloud on a short trunk, two over each other on a tall one, and two that wind and weather have bent
both('ptxpine03', 'ptxpine06', 'pine', (13, 37), (2638, 2548), 15, dome((0, 0, 18), 12.6, 11.7, 5, 8, .88), PALE, (.92, .92, .90), trunk=((0, 0, -.5), (.4, 0, 8), (-.3, .2, 20)), thick=(.9, .7, .3), far=dome((0, 0, 18), 12.6, 11, 3, 5, 1.2), **ROUND)
both('ptxpine04', 'ptxpine07', 'pine', (22, 22), (2477, 2503), 21, dome((0, 0, 26), 11.8, 8, 3, 9, .92, up=.7) + dome((-.5, 0, 35.5), 8, 6.5, 3, 7, .95), PALE, (.74, .75, .64), slim=.96, trunk=((0, 0, -.5), (.4, 0, 14), (-.5, .2, 37)), thick=(.95, .75, .3), far=dome((0, 0, 26), 12, 8, 2, 5, 1.2, up=.6) + dome((-.5, 0, 35.5), 8, 6.5, 2, 4, 1.2), **ROUND)
kind('ptxfir05', 'pine', 12, 2259, 15, grown(dome((0, -2.5, 14), 12.5, 8, 4, 8, .88, up=1.) + dome((1.5, -8, 21.5), 8, 5.5, 3, 5, .95, up=.9), (.74, .78, .64), trunk=((0, 0, -.5), (0, -2.2, 9), (1.2, -7, 20)), thick=(.85, .6, .25), far=dome((0, -2.5, 14), 12.5, 8, 2, 5, 1.2, up=.7) + dome((1.5, -8, 21.5), 8, 5.5, 2, 4, 1.2), **ROUND))
kind('ptxfir01', 'pine', 21, 2912, 13, grown(dome((-1, -3.5, 10.5), 12.5, 8, 4, 9, .90, up=1.) + dome((6, -13, 15.5), 10.5, 7, 3, 7, .92), (.97, 1., .92), trunk=((0, 0, -.5), (.5, -3, 6), (5, -11.5, 15)), thick=(.85, .6, .25), far=dome((-1, -3.5, 11), 12.5, 8, 2, 5, 1.2, up=.7) + dome((6, -13, 15.5), 10.5, 7, 2, 5, 1.2), **ROUND))
# Cypresses: a dark drop, and a taller, narrower one
kind('ptcypress01', 'pine', 12, 2850, 22, column(43.5, 5.3, (.97, 1, .68)), loose=.15); kind('ptcypress02', 'pine', 31, 3464, 28, column(56.5, 4.9, (.97, 1, .68)), loose=.15)

# ---------------- the second ten, which maps have less often
# The tall pine dead: only wood, with lines of snow; upright, and a lower one that leans
for n, seed, covers, k, lean in (('ptpine03_s', 20, 1641, 1., 0.), ('ptpine03_s2', 0, 823, .76, .17)):
    at = lambda z, k=k, lean=lean: (lean * .2 * z * k, lean * z * k, z * k)
    kind(n, 'pine', seed, covers, 26 * k, grown([(at(z), q * k, c - (k < 1), h, .58) for z, q, c, h in ((27, 14, 4, .45), (30, 14.5, 5, .15), (38, 12.5, 6, .12), (48, 10, 6, -.15))], (1, 1, 1), parts=['bare'], trunk=[at(z) for z in (-.5, 14, 30, 50)], thick=(1.10 * k * k, .84 * k * k, .60 * k * k, .22 * k), snow='', wood='barks', woods=(.85, .95, .95, .8), far=[(at(z), q * k, c, h, .9) for z, q, c, h in ((28.5, 14, 5, .25), (38, 12, 4, .1), (47.5, 9, 4, -.2))], **{**LADEN, 'uneven': .3, 'roll': .5, 'jitter': 1.6 * k}), True, is_bare=True)
# A silver fir: old, broad and pale, in flat storeys with air between them
kind('ptfir01', 'pine', 23, 6978, 26, grown([(z, q, c, h, .64) for z, q, c, h in ((15, 12, 4, .15), (20, 17, 6, .12), (26, 17.5, 7, .05), (32, 17.5, 7, .0), (38, 15.5, 6, -.05), (44, 12.5, 6, -.15), (48, 9, 5, -.35))], (1., 1., .90), parts='ba', trunk=((0, 0, -.5), (.2, 0, 14), (-.3, .2, 30), (0, 0, 50)), thick=(1.5, 1.2, .9, .4), snow='s', far=[(19, 16, 5, .12, 1.), (30, 17.5, 5, .03, 1.), (42, 14.5, 4, -.12, 1.)], deep=1., dim=1., lift=4., warm=(1, 1, 1), hue=.03, uneven=.22, jitter=1.4))
# More of the small pines: bent ones, one of three storeys, and those that stand only in snow
def clouds(crowns, trunk, thick, colour, snow='', **more):
    """Several round crowns on one trunk. Afar the widest has five boughs in its widest whorl, each other one fewer."""
    widest = max((q[1], i) for i, q in enumerate(crowns))[1]; far = [dome(m, w, h, 2, 3 if len(crowns) > 2 else 4 + (i == widest), 1.2, up=.8, least=2) for i, (m, w, h, *_) in enumerate(crowns)]
    return grown(sum((dome(*q) for q in crowns), []), colour, trunk=trunk, thick=thick, snow=snow, far=sum(far, []), **{**ROUND, **(LADEN if snow else {}), **more})
kind('ptxfir02', 'pine', 29, 2803, 15, clouds([((0, 0, 14), 11, 7.5, 3, 8, .92), ((7, 1.5, 18), 11, 7.5, 4, 9, .90)], ((0, 0, -.5), (1, 0, 7), (6, 1, 19)), (.85, .6, .25), PALE))
kind('ptxfir03', 'pine', 22, 2745, 13, clouds([((0, -.5, 10), 11, 7, 3, 7, .86), ((9, -9, 14), 11.5, 7.5, 4, 9, .84)], ((0, 0, -.5), (1.5, -1.5, 6), (8, -8, 15)), (.85, .6, .25), (.78, .84, .68)))
kind('ptxfir04', 'pine', 38, 2136, 14, clouds([((0, 0, 15), 11.5, 7.5, 4, 9, .86), ((1, .5, 20.5), 7.5, 5.5, 2, 6, .90)], ((0, 0, -.5), (-.4, 0, 8), (.6, .3, 20)), (.85, .65, .25), (.92, 1, .90)))
kind('ptxpine05', 'pine', 11, 2921, 24, clouds([((-.5, 0, 25), 10.5, 5, 2, 9, .96), ((-2, -.5, 33.5), 11.8, 7, 3, 10, .96), ((-3, -.5, 42.5), 8.2, 5, 2, 7, 1.)], ((0, 0, -.5), (-.4, 0, 18), (-2.8, -.5, 42)), (1., .8, .3), PALE))
kind('ptxpine08', 'pine', 11, 2946, 24, clouds([((-.5, 0, 25), 10.5, 5, 2, 9, .96), ((-2, -.5, 33.5), 11.8, 7, 3, 10, .96), ((-3, -.5, 42.5), 8.2, 5, 2, 7, 1.)], ((0, 0, -.5), (-.4, 0, 18), (-2.8, -.5, 42)), (1., .8, .3), (1, 1, 1), 's'), True)
kind('ptxfir06', 'pine', 1, 3090, 23, clouds([((0, 0, 30), 12.5, 8.5, 4, 10, .84), ((0, .5, 38.5), 9, 6, 2, 7, .90)], ((0, 0, -.5), (.4, 0, 18), (-.2, .3, 38)), (1.1, .9, .35), (1, 1, 1), 's'), True)
kind('ptxfir07', 'pine', 16, 3987, 24, clouds([((0, 0, 30), 16, 8, 3, 12, .80), ((-2.5, -1, 41.5), 9.5, 4.5, 3, 7, .84)], ((0, 0, -.5), (.3, 0, 18), (-2.5, -1, 41)), (1.2, 1., .35), (1, 1, 1), 's'), True)
kind('ptxfir09', 'pine', 21, 3936, 24, clouds([((-1, 0, 26), 12.5, 7, 3, 10, 1.06), ((1, 0, 35.5), 12.2, 6, 2, 10, 1.1), ((1.5, 0, 43.5), 9.4, 5, 2, 8, 1.05)], ((0, 0, -.5), (0, 0, 20), (1.5, 0, 43)), (1.1, .9, .35), (1, 1, 1), 's'), True)
kind('ptxfir08', 'pine', 19, 2514, 13, clouds([((2, -2.5, 10.5), 11.5, 7.5, 3, 9, .96), ((8, -10, 15.5), 11, 7, 3, 9, .96)], ((0, 0, -.5), (2, -2.5, 6), (7.5, -9, 15)), (.9, .65, .25), (1, 1, 1), 's'), True)
kind('ptxfir10', 'pine', 11, 2184, 20, clouds([((.5, -2, 22.5), 10.5, 7.5, 4, 8, .94), ((1.5, -4.5, 31.5), 8, 5, 2, 7, 1.)], ((0, 0, -.5), (.3, -1, 12), (1.5, -4.2, 31)), (.9, .7, .25), (1, 1, 1), 's'), True)
# Stumps: of a pine, a spruce, a maple, an oak, and a burnt one
for n, covers, *shape in (('ptstumppine', 175, 3.3, 2.9, 1.5, (1, 1, 1), (1, .95, .82)), ('ptstumpspr', 116, 3.6, 1.9, 1.15, (.62, .66, .68), (.84, .72, .55), 3, .15), ('ptstumpmpl', 286, 4.2, 3.7, 2.0, (.74, .92, 1), (1, .98, .88)), ('ptstumpoak', 312, 4.4, 3.9, 2.05, (.84, .84, .84), (1, .86, .68), 5), ('ptstumpburn', 93, 2.4, 2.1, 1.05, (.40, .50, .58), (.36, .36, .37))): kind(n, 'pine', 3, covers, 1.5, stump(*shape), loose=0, hue=(.04, .04, .04))
