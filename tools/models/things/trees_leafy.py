# The leaf trees of our maps, each with the habit by which one knows it. Two ways to grow: boughs in a spiral round a trunk that one sees all the way up (`leafy`), and hanging tufts round a dense crown (`dense`). It has the painters of both, their two pictures and the table LEAF_TREES, which trees.py takes into its own.
from trees_kit import *

# ---------------------------------------------------------------- painting and growing
RHOMB = .52     # how far out a bough of leaves is widest
def leafy_bough(seed, points=256, bare=.20, size=.084, wide=.36, twigs=6, gap=.042, odd=.24, ragged=.36, under=.30, stem=.030, forks=0, wood=(.50, .42, .36)):
    """A bough of a leaf tree from above, its root below and its tip on top, inside of a rhomb: a stem, twigs to both sides and small leaves along them, lighter towards the ends; darker ones lie under them. The stem is bare near the trunk, so one
    sees through there. `odd`: so many leaves are redder or greener than the others. `forks`: in place of twigs so many small boughs to each side, with twigs of their own, so that one sheet looks like several."""
    r = np.random.default_rng(seed); c = Canvas(points, points); room = lambda t: (t / RHOMB if t < RHOMB else (1 - t) / (1 - RHOMB)) * .95; bow = r.normal(0, .05); mid = lambda t: np.array([bow * math.sin(math.pi * t), (2 * t - 1) * .97])
    for a, b in zip(np.linspace(0, .96, 9), np.linspace(.12, 1, 9)): twig(c, (*mid(a), .0), (*mid(b), .0), stem * (1.1 - a), wood, .8)
    def one(foot, d, z, long, tone):
        tip = foot + d * long; t = (tip[1] / .97 + 1) / 2
        if abs(tip[0]) > room(min(max(t, 0), 1)) + .03 or abs(tip[1]) > .985: return
        k = r.random(); hue = (1.0, .60, .46) if k < odd * .55 else (.74, 1.0, .72) if k < odd else 1 + r.normal(0, .04, 3); leaf(c, (*foot, z), (*d, r.uniform(-.45, .25)), (r.normal(0, .35), .15 + r.normal(0, .35), 1), long, long * wide * r.uniform(.85, 1.15), np.ones(3) * tone * hue, steps=4, blunt=.84, rib=.10)
    ways = [(mid(bare * .8), mid(1.), 0., 1)]
    for i in range(forks or twigs):
        for side in (-1, 1):
            t = mix(bare, .86 if forks else .93, (i + .5 * (side > 0) + r.uniform(-.2, .2)) / (forks or twigs)); a = mid(t); lean = r.uniform(.55, .95) * mix(.85, 1.2, t); d = np.array([side * math.cos(lean), math.sin(lean)]); far = 0
            while far < 1.4 and abs((a + d * far)[0]) < room(min((a + d * far)[1] / 1.94 + .5, 1)): far += .02
            far *= 1 - abs(r.normal(0, ragged)); ways.append((a, a + d * far, r.uniform(-.12, .12), 0)); twig(c, (*a, .0), (*(a + d * far), ways[-1][2]), .011, wood, .5)
            for j in range(int(far / .16) if forks else 0):
                u = (j + .8 + r.uniform(-.2, .2)) * .16; w = (-1) ** j * r.uniform(.6, 1.0); e = np.array([d[0] * math.cos(w) - d[1] * math.sin(w), d[0] * math.sin(w) + d[1] * math.cos(w)]); long = .30 * (1 - .55 * u / far) * r.uniform(.7, 1.15); ways.append((a + d * u, a + d * u + e * long, ways[-1 - j][2], 0))
    for a, b, z, is_stem in ways:
        d = b - a; l = float(np.hypot(*d)); d = d / max(l, 1e-6); side = np.array([-d[1], d[0]]); n = max(int(l / gap), 2)
        for j in range(n + 1):
            t = (j + r.uniform(0, .7)) / (n + .5); p = a + d * l * t
            for s in ((-1, 1) if j < n else (0,)):
                way = d * r.uniform(.5, 1.3) + side * s * r.uniform(.5, 1.3); one(p + r.normal(0, .012, 2), way / np.hypot(*way), z * t + r.uniform(.02, .16), size * r.uniform(.75, 1.2), mix(.70, 1.08, t) * r.uniform(.52, 1.24))
                if r.random() < under: way = d * r.uniform(-.2, 1.2) + side * s * r.uniform(.4, 1.5); one(p + r.normal(0, .03, 2), way / np.hypot(*way), z * t - r.uniform(.15, .40), size * r.uniform(.9, 1.3), r.uniform(.26, .46))
    return exposed(c.done(), .71)

def twiggy_bough(seed, width=176, height=256, leaves=90, size=.13, wide=.40, stem=.034, wood=(.72, .66, .58), sides=5, fork=.55, ragged=.5, forks=3):
    """A bough with few leaves or none, its root below and its tip on top: a stem that forks and forks again. Its wood is thick enough to be seen from where one plays."""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; room = lambda t: (t / RHOMB if t < RHOMB else (1 - t) / (1 - RHOMB)) * .94; ends = []
    def grow(a, way, long, thick, depth):
        bend = r.normal(0, .16); p = np.asarray(a, float); n = 4
        for k in range(n):
            w = way + bend * (k + .5) / n; q = p + np.array([math.sin(w), math.cos(w)]) * long / n; t = (q[1] / tall / .985 + 1) / 2
            if not 0 <= t <= 1 or abs(q[0]) > room(t) + .02: break
            twig(c, (*p, .02 * depth), (*q, .02 * depth), thick * (1 - .62 * k / n), np.asarray(wood) * r.uniform(.85, 1.1), .84); p = q; ends.append((p, w, depth + k / n))
            if depth < forks and (depth or k): s = (-1) ** (k + depth) * r.uniform(.45, .95); grow(p, w + s, long * fork * r.uniform(.7, 1.1), thick * .60, depth + 1)
    y = lambda t: (2 * t - 1) * tall * .985; twig(c, (0, y(0), 0), (0, y(.5), 0), stem, wood, .7); twig(c, (0, y(.5), 0), (.02, y(.97), 0), stem * .7, wood, .3)
    for i in range(sides):
        for s in (-1, 1): t = mix(.12, .84, (i + .5 * (s > 0) + r.uniform(-.2, .2)) / sides); grow((0, y(t)), s * r.uniform(.45, 1.15), 1.5 * max(room(t), room(min(t + .2, 1))) * r.uniform(1.15 - ragged * 1.5, 1.15), stem * .66, 1); ends.append((np.array([0, y(t)]), s * .8, .5))
    for _ in range(leaves):
        p, w, depth = ends[r.integers(len(ends))]; w += r.normal(0, .8); long = size * r.uniform(.7, 1.2); tip = p + np.array([math.sin(w), math.cos(w)]) * long; t = (tip[1] / tall / .985 + 1) / 2
        if depth < 1 or not .02 <= t <= 1 or abs(tip[0]) > room(t) + .05: continue
        k = r.random(); hue = (1.0, .66, .50) if k < .14 else (.80, 1.0, .74) if k < .26 else 1 + r.normal(0, .04, 3); leaf(c, (*p, .1 + r.uniform(0, .1)), (math.sin(w), math.cos(w), r.uniform(-.4, .25)), (r.normal(0, .35), .15 + r.normal(0, .35), 1), long, long * wide, np.ones(3) * r.uniform(.72, 1.25) * hue, steps=4, blunt=.84, rib=.10)
    return exposed(c.done(), .80)

def boughs(tree, seed, count, middle, wide, high, colours, parts, plump=.88, rise=(-.22, .55), astray=.42, between=3, droop=.16, roll=.30, deep=.46, far_out=.18, hue=.03, lift=.75, low=-.77, ragged=.12, spin=0, form=None, storeys=0, foot=6.5, upper=.80):
    """An airy crown in the shape of an egg: boughs in a spiral up the trunk, level or hanging a little below and steep at the top, each two triangles with the stem between them. `wide` and `high` are half of its breadth and height; every fifth bough
    stands out beyond the others by `far_out`. `astray`: so far they look past the trunk; two of `between` go out from it, and the third is a smaller one that fills the crown between them. `form`: another shape than the egg, pairs of height (-1 to 1) and breadth
    (0 to 1); `storeys`: the boughs stand in so many layers with air between them; `foot`: none begins below this; `deep`: how dark, or of which colour, what lies inside is, and `upper` how dark it is below."""
    r = np.random.default_rng(seed + 1000 * spin); mid = np.asarray(middle, float); colours = np.atleast_2d(np.asarray(colours, float)); egg = (lambda q: wide * float(np.interp(q, *zip(*form)))) if form else lambda q: wide * max(1 - abs(q + .18) ** 2.2 / (1.18 if q > -.18 else .82) ** 2.2, .02) ** .62
    def light(p): return unit(unit((p - mid) / (wide, wide, high)) * .8 + (0, 0, lift))
    for i in range(count):
        q = mix(low, .97, ((i + .5) / count) ** .88); q = (mix(low, .97, (round((q - low) / (.97 - low) * (storeys - 1)) + r.uniform(-.16, .16)) / (storeys - 1)) if storeys else q) + r.uniform(-.05, .03); steep = mix(*rise, smooth(-.6, 1, q) ** 1.4) + r.normal(0, .10) + .6 * (i >= count - 2); a = math.pi * (3 - 5 ** .5) * i + r.uniform(-.3, .3); small = between and i % between == between - 1; reach = egg(q) * (1 - abs(r.normal(0, ragged)) + (far_out if i % 5 == 2 else 0)); tip = mid + np.array([math.cos(a), math.sin(a), 0]) * max(reach, 2.5) * (r.uniform(.55, .92) if small else 1) + (0, 0, q * high); a += r.normal(0, astray) * (1.5 if small else 1); out = np.array([math.cos(a), math.sin(a), 0]); side = np.array([-math.sin(a), math.cos(a), 0])
        long = max(reach / max(math.cos(steep), .30), 7.) * (.62 if small else 1); root = tip - (out * math.cos(steep) + np.array([0, 0, math.sin(steep)])) * long; root[:2] *= min(1, .42 * reach / max(math.hypot(*root[:2]), .1)); root[2] = max(root[2], foot); long = float(np.linalg.norm(tip - root)); broad = long * plump * r.uniform(.88, 1.12) * (1.15 if q > .5 else 1); x = r.normal(0, roll); s = side * math.cos(x) + np.array([0, 0, math.sin(x)]); rib = mix(root, tip, RHOMB) + (0, 0, long * .05); sag = np.array([0, 0, -broad * droop])
        own = colours[i % len(colours)] * (1 + r.normal(0, hue, 3)) * r.uniform(.93, 1.05)
        def shade(p): o = np.linalg.norm((p - mid) / (wide, wide, high)); return own * mix(deep, 1, smooth(.15, .85, o)) * mix(upper, 1, smooth(-1, .5, (p[2] - mid[2]) / high))
        P = np.array([root, rib + s * broad / 2 + sag, tip, rib - s * broad / 2 + sag]); flip = r.random() < .5; tree.bough = i % 10
        tree.add(P, [light(p) for p in P], tree.page.uv(parts[r.integers(len(parts))], (.5, 1 - flip, .5, 0 + flip), (0, RHOMB, 1, RHOMB)), [shade(p) for p in P], [(0, 1, 2), (0, 2, 3)])
    tree.bough = 255

def tuft(seed, width=256, height=256, count=78, size=.245, wide=.36, odd=.10, spread=.60, ragged=.12, under=.20, tones=(.44, 1.40), wood=(.46, .38, .32), twigs=6, thick=.018):
    """A hanging tuft of leaves as one sees it from outside the crown: single leaves with air between them, light ones over dark ones, so that each is told from its neighbours and from what lies behind. It fills its field evenly up to a ragged edge, so tufts that
    lie over each other run into one crown. Above is the side towards the trunk."""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; k = r.uniform(0, 7, 8); done = []
    for i in range(twigs): a = mix(-1.15, 1.15, i / (twigs - 1)) + r.normal(0, .1); foot, knee, tip = (np.array([q * math.sin(a), (.94 - v * math.cos(a * .8)) * tall, -.5]) for q, v in ((.15, 0), (.62, .55), (.86 * r.uniform(.8, 1.05), r.uniform(1.3, 1.8)))); twig(c, foot, knee, thick, wood, .7); twig(c, knee, tip, thick * .7, wood, .4)
    edge = lambda a: (1 - ragged * (1 + .6 * math.sin(3 * a + k[0]) + .5 * math.sin(5 * a + k[1]) + .5 * math.sin(9 * a + k[2])) / 1.6) / max(abs(math.cos(a)), abs(math.sin(a))) ** .72
    for i in range(count + int(count * under)):
        below = i >= count
        for _ in range(14):                                                     # as far from the others as it finds room
            x, y = r.uniform(-.95, .95, 2); a = math.atan2(y, x); d = math.hypot(x, y) / edge(a)
            if d < 1 and (below or all((x - u) ** 2 + (y - v) ** 2 > (size * .56) ** 2 for u, v in done)): break
        else: continue
        done += [] if below else [(x, y)]; y *= tall; way = math.atan2(mix(-1, math.sin(a), .8 * d ** 2) - .35, mix(x, math.cos(a), .8 * d ** 2)) + r.normal(0, spread); long = size * r.uniform(.75, 1.25); foot = np.array([x - .5 * long * math.cos(way), y - .5 * long * math.sin(way)]); tip = foot + long * np.array([math.cos(way), math.sin(way)])
        if max(abs(tip[0]), abs(foot[0])) > .98 or max(abs(tip[1]), abs(foot[1])) > .98 * tall: continue
        q = r.random(); hue = (1.0, .74, .55) if q < odd * .4 else (.76, 1.0, .72) if q < odd else 1 + r.normal(0, .05, 3); tone = r.uniform(.20, .36) if below else mix(*tones, r.random())
        leaf(c, (*foot, (-.5 if below else 0) + r.uniform(-.12, .12)), (math.cos(way), math.sin(way), r.uniform(-.35, .15)), (r.normal(0, .4), .15 + r.normal(0, .4), 1), long, long * wide * r.uniform(.8, 1.15), np.ones(3) * tone * hue, steps=4, blunt=.80, rib=.12)
    return exposed(c.done(), .66)

def strands(seed, width=124, height=250, count=4, size=.235, wide=.36, gap=.115, ragged=.34, odd=0., taper=.5, tones=(.50, 1.35), wood=(.56, .48, .36), stem=.022):
    """Thin twigs that hang side by side, small narrow leaves along each, as a willow or a birch has them: few, so that from where one plays there is air between them. Above is where they grow; below they run together like a lock of hair (`taper`), and each ends where it likes."""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width
    for i in range(count):
        x = .90 * (2 * (i + .5) / count - 1) + r.normal(0, .02); long = 2 * tall * .985 * r.uniform(1 - ragged, 1) * (1 - .22 * abs(x)); z = .2 * (-1) ** i; bow, swing = r.normal(0, .10), r.uniform(0, 7); at = lambda t: np.array([np.clip(x * (.72 + .28 * min(4 * t, 1)) * (1 - taper * t) + .5 * bow * math.sin(3 * t + swing), -.9, .9), tall * .985 - long * t]); own = r.uniform(.84, 1.14)
        for k in range(8): twig(c, (*at(k / 8), z), (*at((k + 1) / 8), z), stem * (1.3 - .9 * k / 8), wood, .9)
        for k in range(int(long / gap)):
            t = (k + r.uniform(.2, .8)) * gap / long
            for s in (-1, 1):
                if t < .05 or t > 1 or r.random() < .10: continue
                foot = at(t); way = unit((s * r.uniform(.35, .95), -1)); far = size * r.uniform(.75, 1.25) * mix(1.1, .8, t); tip = foot + way * far
                if abs(tip[0]) > .97 or tip[1] < -.985 * tall: continue
                q = r.random(); hue = (1., .80, .55) if q < odd else 1 + r.normal(0, .02, 3); leaf(c, (*foot, z + r.uniform(-.1, .1)), (*way, r.uniform(-.3, .2)), (r.normal(0, .5), .15, 1), far, far * wide, np.ones(3) * mix(*tones, r.random()) * own * hue, steps=3, blunt=.85, rib=.10)
    return exposed(c.done(), .80)

def blossom(seed, width=184, height=248, count=230, size=.080, twigs=7, thick=.030, wood=(.34, .25, .21)):
    """A branch in blossom: dark twigs that fork, and round them heaps of small pale flowers with air between them. Above is the side towards the trunk."""
    r = np.random.default_rng(seed); c = Canvas(width, height); tall = height / width; ends = []
    for i in range(twigs):
        a = mix(-1.1, 1.1, i / (twigs - 1)) + r.normal(0, .1); foot, knee, tip = (np.array([q * math.sin(a), (.95 - v * math.cos(a * .8)) * tall]) for q, v in ((.10, 0), (.58, .70), (.88 * r.uniform(.75, 1.05), r.uniform(1.25, 1.85)))); twig(c, (*foot, 0), (*knee, 0), thick, wood, .7); twig(c, (*knee, 0), (*tip, 0), thick * .7, wood, .4); ends += [(foot, knee)] + [(knee, tip)] * 3
        for s in (-1, 1): d = tip - knee; e = knee + d * .4 + .42 * np.array([d[0] * math.cos(s * .9) - d[1] * math.sin(s * .9), d[0] * math.sin(s * .9) + d[1] * math.cos(s * .9)]); twig(c, (*(knee + d * .4), 0), (*e, 0), thick * .45, wood, .4); ends.append((knee + d * .4, e))
    for i in range(count):
        a, b = ends[r.integers(len(ends))]; p = mix(a, b, r.uniform(.15, 1.08)) + r.normal(0, .07, 2); big = size * r.uniform(.7, 1.3); high = r.uniform(.02, .3)
        if max(abs(p[0]) + big, abs(p[1]) / tall + big) > .97: continue
        tone = mix(.58, 1.1, high / .3) * r.uniform(.85, 1.12); hue = mix((1., .80, .86), (1., .97, .95), r.random())
        for k in range(5): w = 2 * math.pi * k / 5 + r.uniform(0, 1); leaf(c, (*p, high), (math.cos(w), math.sin(w), .15), (r.normal(0, .25), r.normal(0, .25), 1), big, big * .48, tone * hue, fold=.15, steps=3, blunt=.62, rib=-.06)
    return exposed(c.done(), .70)

def birch_bark(seed, width=32, height=512):
    """White, with dark marks across it, more of them near the ground"""
    r = np.random.default_rng(seed); out = bark(seed, width, height, (.90, .89, .86), rough=.10, across=True, scale=4); y, x = np.mgrid[0:height, 0:width]
    for _ in range(64): h = height * (1 - r.random() ** 1.5); w, t, m = r.uniform(4, width * .7), r.uniform(1.0, 4.5), r.uniform(0, width); d = np.minimum(abs(x - m), width - abs(x - m)) / w; out[..., :3] *= (1 - .78 * np.clip(1.3 * (1 - d ** 2 - ((y - h) / t) ** 2), 0, 1))[..., None]
    return out

def shell(tree, seed, count, middle, wide, high, colours, parts, plump=1., form=None, lobes=6, bulge=.14, tilt=.90, size=.50, deep=.50, upper=.80, lift=1.5, hue=.04, ragged=.09, low=-.86, inner=4, spin=0, foot=1., bend=.22, hang=.60, crest=3, slim=1., rises=False, taper=0):
    """A dense crown: hanging tufts round it like shingles, each two triangles, the lower half of each lying over what comes below. `form` as in `boughs`; it bulges out in so many `lobes` by `bulge`. One in `inner` lies deep inside, so that one looks through a gap into the crown and not through it; `deep` says how dark
    that one is, or of which colour. `hang`: how dark a tuft is above, where the next one lies over it. `crest`: so many stand upright on top. `tilt`: how far they lie back, also as a pair, below and above; where those above lie flatter the crown is a closed dome. `slim`: how much narrower than high a tuft is. `rises`: they do not hang but stand, from the trunk up and out."""
    r = np.random.default_rng(seed + 1000 * spin); mid = np.asarray(middle, float); colours = np.atleast_2d(np.asarray(colours, float)); breadth = lambda q: wide * float(np.interp(q, *zip(*(form or BALL)))); shape = np.random.default_rng(seed); L = [(shape.uniform(-.7, .7), 2 * math.pi * (i + shape.uniform(-.25, .25)) / lobes) for i in range(lobes)]
    def light(p): return unit(unit((p - mid) / (wide, wide, high)) * .8 + (0, 0, lift))
    leans = tilt if isinstance(tilt, tuple) else (tilt * 1.1, tilt * .75); lies = leans[1] > leans[0]
    out_by = lambda q, a: 1 + bulge * (2 * max(math.exp(-((q - z) / .45) ** 2 - ((a - b + math.pi) % (2 * math.pi) - math.pi) ** 2 / .5) for z, b in L) - 1)
    share = np.cumsum([breadth(q) + .2 * wide for q in np.linspace(low, .92, 40)]); inside = count // inner if inner else 0; around = count - crest - inside       # as many as there is room at each height
    for i in range(count):
        on_top, is_deep = i >= count - crest, i < inside; k = (i + .5) / max(inside, 1) if is_deep else (i - inside + .5) / around; q = 1. if on_top else mix(-.55, .6, k) if is_deep else float(np.interp(k * share[-1], share, np.linspace(low, .92, 40))) + r.uniform(-.05, .05); a = math.pi * (3 - 5 ** .5) * i + r.uniform(-.3, .3); R = breadth(q) * out_by(q, a) * (.42 if is_deep else 1); s = wide * size * plump * r.uniform(.88, 1.12)
        e = r.uniform(.1, .3) if on_top and not lies else mix(*leans, smooth(-.2, 1, q)) + r.normal(0, .12); d = np.array([math.cos(a), math.sin(a), 0]); side = np.array([-math.sin(a), math.cos(a), 0]); out = d * math.cos(e) + side * r.normal(0, .22) + np.array([0, 0, math.sin(e) * (-1 if rises else 1)]); tall = s * math.cos(e)
        at = mid + d * (r.uniform(.1, .5) * breadth(.9) if on_top else max(R - .25 * s * math.sin(e), .1 * s) * (1 - abs(r.normal(0, ragged)))) + np.array([0, 0, high - .42 * tall if on_top else min(q * high, high - .40 * tall)]); at[2] = max(at[2], foot + .42 * tall)
        own = colours[i % len(colours)] * (1 + r.normal(0, hue, 3)) * r.uniform(.92, 1.05) * (deep if is_deep else 1); roll = r.normal(0, .25); up = (*(side * math.sin(roll))[:2], -1. if rises else 1.); top = at[2] + .5 * tall; above = 1. if on_top else hang
        shade = lambda p: own * mix(1, above, smooth(-.9 * tall, 0, p[2] - top)) * mix(upper, 1, smooth(-1, .4, (p[2] - mid[2]) / high)); tree.bough = i % 10
        tree.sheet(at, out, up, s * slim ** .5, s / slim ** .5 * r.uniform(*((.95, 1.1) if slim > .5 else (.72, 1.15))), parts[r.integers(len(parts))], s * bend, light, shade, flip=r.random() < .5, taper=taper)
    tree.bough = 255

# How broad a crown is at each height, from -1 below to 1 on top; without one it is an egg
BALL = ((-1, .30), (-.65, .82), (-.25, 1), (.3, .92), (.7, .74), (1, .42))
SKIRT = ((-1, .62), (-.78, .88), (-.5, 1), (0, .86), (.5, .70), (.85, .54), (1, .28))     # dense, broad near the ground, with a blunt top
ROUND = ((-1, .46), (-.7, .80), (-.2, 1), (.4, .98), (.75, .80), (1, .44))
APPLE = ((-1, .50), (-.7, .86), (-.2, 1), (.3, .88), (.65, .60), (1, .24))
EGG = ((-1, .40), (-.7, .80), (-.3, 1), (.3, .88), (.7, .58), (1, .22))
COLUMN = ((-1, .50), (-.6, .94), (0, 1), (.5, .94), (1, .60))
DOME = ((-1, 1), (-.4, .97), (.1, .86), (.5, .66), (.8, .42), (1, .14))
CAP = ((-1, .96), (-.6, 1), (0, .78), (.5, .50), (1, .12))                                # a low roof


# ---------------------------------------------------------------- the two pictures, and a tree of each
def broadleaf():
    fork = dict(forks=3, size=.062, gap=.036, ragged=.22)
    return Page().put('a', 0, 0, leafy_bough(3, **fork)).put('b', 256, 0, leafy_bough(8, bare=.28, **fork)).put('c', 0, 256, leafy_bough(12, bare=.24, **{**fork, 'forks': 4})).put('bark', 448, 256, bark(1, 64, 256, (.66, .59, .51)), True)

def fork(tree, count, seed, middle, wide, high, thick, tones):
    """So many branches that fork from the trunk, one higher than the other"""
    for i in range(count): a = 2.4 * i + seed; z = middle[2] + high * (-.5 + .42 * i / max(count - 1, 1)); tree.tube([(.1, 0, z), (math.cos(a) * wide * .56, math.sin(a) * wide * .56, z + high * .42)], [thick, thick * .3], 'bark', 3, tones)

def leafy(colours, wide=17., high=16.6, middle=(0, 0, 23.8), count=50, parts='abc', trunk=1., wood=1., top=.78, limbs=0, **more):
    """A leaf tree: an airy egg of boughs round a trunk that one sees all the way up, or another `form`. `wide` and `high` are half of its crown's breadth and height; `parts`: which boughs of the picture it has in turn; `trunk` and `wood`: how thick and of which colour its trunk is; `limbs`: so many thick branches fork from it."""
    def make(page, seed, far=None, turn=0):
        t = Tree(page); k, end = trunk * wide / 17, middle[2] + high * top; shape = {**dict(rise=(-.18, .66), plump=.96), **more, **(dict(plump=far, spin=turn, far_out=.08, ragged=.04, between=0, astray=.2) if far else {})}; boughs(t, seed, round(count * .32) if far else count, middle, wide, high, colours, parts, **shape)
        bark = lambda *tones: [tuple(np.clip(np.multiply(wood, q), 0, 1) * np.ones(3)) for q in tones]
        t.tube([(0, 0, -.5), (.2, 0, end)] if far else [(0, 0, -.5), (.1, 0, 4 * k), (.2, 0, end)], [1.1 * k, .22 * k] if far else [1.25 * k, .85 * k, .22 * k], 'bark', 3 if far else 4, bark(.95, .55) if far else bark(.85, .95, .55))
        if not far: fork(t, limbs, seed, middle, wide, high, .5 * k, bark(.9, .6))
        return t
    return make

def crowns():
    """Leaf trees with a dense crown, and those with few leaves: two hanging tufts, a bough with few leaves, one with many thin twigs and small leaves, and a bare one"""
    page = Page(); page.QUALITY = 80      # nobody sees a difference, and it is a sixth smaller
    page.put('a', 0, 0, tuft(3)).put('b', 256, 0, tuft(9, spread=1.0)).put('bark', 464, 276, bark(1, 48, 236, (.66, .63, .60), rough=.8), True)
    return page.put('few', 0, 256, twiggy_bough(5, 144, leaves=80, size=.22, stem=.040, wood=(.50, .45, .41))).put('fine', 144, 256, tuft(6, 144, count=64, size=.23, wide=.42, odd=.04, under=0, tones=(.60, 1.35), ragged=.30, twigs=5, thick=.045, wood=(.80, .74, .66))).put('bare', 288, 256, twiggy_bough(8, 144, leaves=0, stem=.048))

def dense(colours, wide, high, middle, count=54, trunk=1., wood=1., top=.3, limbs=0, parts='ab', skin='bark', **more):
    """A leaf tree with a dense crown of hanging tufts; one sees only the foot of its trunk. `skin`: which bark it has."""
    def make(page, seed, far=None, turn=0):
        t = Tree(page); shape = {**more, **(dict(plump=far, spin=turn, crest=1, hang=.85, ragged=.03) if far else {})}; shell(t, seed, 15 if far else count, middle, wide, high, colours, parts, **shape); tone = lambda q: tuple(np.clip(np.multiply(wood, q), 0, 1) * np.ones(3))
        t.tube([(0, 0, -.5), (.1, 0, middle[2] + high * top)], [1.3 * trunk, (.3 if top > .5 else .8) * trunk], skin, 3 if far else 5, [tone(.9), tone(.9 if top > .5 else .3)])
        if not far: fork(t, limbs, seed, middle, wide, high, .5 * trunk, [tone(.9), tone(.7)])
        return t
    return make

def weepers():
    """Trees whose twigs hang, those in blossom and those with hardly a leaf: two curtains of strands, two bare boughs, one of them with its last leaves, two branches in blossom, the white bark of a birch and a dark one"""
    page = Page(); page.QUALITY = 72; limb = dict(stem=.075, sides=4, fork=.42, ragged=.45, forks=2)
    page.put('strand', 0, 0, strands(3)).put('strand 2', 0, 256, strands(9, ragged=.48)).put('limb', 126, 0, twiggy_bough(21, 112, leaves=0, wood=(.80, .78, .74), **limb)).put('limb 2', 126, 256, twiggy_bough(27, 112, leaves=84, size=.25, wood=(.34, .34, .36), **limb)).put('bloom', 240, 0, blossom(5)).put('bloom 2', 240, 256, blossom(12))
    return page.put('birch', 440, 0, birch_bark(4), True).put('bark', 472, 0, bark(6, 32, 512, (.74, .70, .62), rough=.8), True)

def willow(colours, wide, high, middle, **more):
    """A willow: a wide dome of thin twigs that lie over its top and hang down all round, uneven at their ends; a bare trunk in the middle"""
    return dense(colours, wide, high, middle, **{**dict(parts=('strand', 'strand 2'), slim=.40, taper=.5, tilt=(.16, 1.05), count=54, inner=6, crest=5, lobes=6, bulge=.10, ragged=.08, hang=.9, upper=.9, deep=.55, bend=.3, form=DOME, trunk=1.0, top=.5), **more})

def birch(colours, wide, high, middle, **more):
    """A birch: a white trunk, and twigs that hang round a slender crown"""
    return dense(colours, wide, high, middle, **{**dict(parts=('strand', 'strand 2'), slim=.42, taper=.5, skin='birch', tilt=.42, count=38, inner=5, crest=5, lobes=5, bulge=.14, ragged=.07, hang=.8, bend=.3, form=EGG, trunk=.72, top=.7, limbs=2), **more})

def bamboo(colours, wide, high, middle, **more):
    """A giant bamboo: one bare cane, and from half its height on a narrow plume"""
    return dense(colours, wide, high, middle, **{**dict(parts=('strand', 'strand 2'), slim=.50, taper=.5, tilt=(.35, .8), count=44, inner=4, crest=5, lobes=4, bulge=.16, ragged=.10, hang=.9, upper=.85, bend=.3, form=COLUMN, trunk=.72, top=.7, wood=(1, .98, .42)), **more})

# ---------------------------------------------------------------- the kinds
def leaf_tree(seed, covers, colours, middle=(0, 0, 21), centre=(0, 0, 23.8), hue=(.05, .05, .06), loose=.5, light='green', family='trees-leaf', make=leafy, says={}, **shape): return (family, seed, covers, make(colours, middle=centre, **shape)), dict(middle=middle, light=light, hue=hue, loose=loose, **says)
def dense_tree(*which, **more): return leaf_tree(*which, family='trees-crown', make=dense, **more)
def hanging_tree(*which, make=dense, **more): return leaf_tree(*which, family='trees-hang', make=make, **more)
LEAF_TREES = {
    'ptdogwod07': leaf_tree(19, 5970, [(.49, .6, .38), (.43, .55, .32), (.59, .68, .48)], centre=(0, 0, 23.7), wide=19., high=18.6, count=42, limbs=2, wood=.82, parts='aabc', form=ROUND, rise=(-.2, .34), astray=.85, far_out=.16, between=4, ragged=.18, roll=.5, lift=1.3, trunk=1.05, plump=.94, middle=(0, 0, 19.1)),
    'ptdogwod08': dense_tree(25, 6050, [(.49, .63, .18), (.45, .6, .15), (.53, .67, .23)], centre=(0, 0, 24.8), wide=12.1, high=15.3, form=SKIRT, size=.636, middle=(0, 0, 18.9)),
    'ptdogwod05': dense_tree(9, 5410, [(.83, .74, .57), (.79, .7, .53), (.83, .77, .52)], centre=(0, 0, 23.2), wide=15.6, high=17.2, form=ROUND, parts=['fine'], slim=.6, rises=True, tilt=.7, count=46, inner=3, deep=.8, hang=1., upper=.85, limbs=3, top=.8, trunk=.95, wood=(1, .94, .86), size=.635, middle=(0, 0, 19.9)),
    'ptdogwod01': dense_tree(11, 3900, [(.79, .82, .14), (.7, .74, .12), (.87, .84, .18)], centre=(0, 0, 19.9), wide=10.1, high=11.6, form=SKIRT, lobes=5, size=.592, middle=(0, 0, 15.1)),
    'ptdogwod02': dense_tree(39, 4230, [(.8, .82, .14), (.7, .75, .13), (.91, .84, .18)], centre=(0, 0, 12.9), wide=14.1, high=7.55, form=CAP, count=46, inner=0, foot=.3, size=.442, middle=(0, 0, 8.5)),
    'ptdogwod04': leaf_tree(6, 3050, [(1., .82, .29), (1., .71, .26), (1., .90, .31), (1., .62, .24), (1., .83, .29)], centre=(0, 0, 21.8), wide=11.5, high=15.4, count=42, form=COLUMN, rise=(-.14, .36), astray=.6, far_out=.24, trunk=1.2, lift=1., plump=1.04, middle=(0, 0, 17.5), upper=.9, deep=.52),
    'ptoakfall4': dense_tree(27, 5040, [(1., 1., .08), (1., 1., .06), (1., 1., .1)], hang=(.98, .66, .5), deep=(.92, .52, .4), centre=(0, 0, 22.7), wide=11.5, high=14., form=SKIRT, wood=(.62, .68, .76), size=.593, middle=(0, 0, 17.2)),
    'ptxmaple02': dense_tree(16, 3630, [(1., 1., .41), (1., 1., .39), (1., 1., .49)], centre=(0, 0, 24.3), wide=11.1, high=13.2, form=BALL, parts=['a', 'fine', 'fine'], count=46, inner=5, tilt=.8, lobes=7, bulge=.07, ragged=.04, crest=8, hang=.8, upper=.9, size=.628, middle=(0, 0, 17.9)),
    'ptoakfall1': leaf_tree(21, 3830, [(.87, .74, .62), (.8, .68, .6), (.92, .78, .6)], centre=(0, 0, 21.), wide=13.8, high=15.9, form=SKIRT, count=50, parts=['few'], family='trees-crown', rise=(-.45, .25), astray=.5, roll=.5, far_out=.16, foot=4., wood=(.62, .68, .76), trunk=1.2, lift=1.1, plump=.842, middle=(0, 0, 18.5)),
    'ptoakfall6': dense_tree(11, 5040, [(1., .72, .36), (1., .66, .32), (1., .79, .43)], centre=(0, 0, 22.6), wide=11.4, high=13.4, form=SKIRT, wood=(.62, .68, .76), lobes=5, size=.611, middle=(0, 0, 17.2)),
    'ptoakfall2': dense_tree(17, 5040, [(.93, .39, .22), (.84, .34, .2), (.96, .52, .25)], centre=(0, 0, 22.6), wide=10.7, high=14.2, form=SKIRT, wood=(.62, .68, .76), lobes=7, bulge=.24, count=50, size=.697, middle=(0, 0, 17.2)),
    'ptoakfall3': dense_tree(20, 5040, [(.74, 1., .07), (.64, 1., .06), (.86, 1., .1)], deep=(.95, .55, .8), centre=(0, 0, 21.6), wide=11.3, high=14.1, form=COLUMN, wood=(.62, .68, .76), lobes=4, bulge=.18, count=56, size=.593, middle=(0, 0, 17.2)),
    'ptoakfall8': leaf_tree(20, 2770, [(.99, .95, .46), (.91, .88, .42), (1., .97, .49)], centre=(0, 0, 17.4), wide=12.3, high=14.1, form=ROUND, count=52, parts=['few'], family='trees-crown', rise=(-.15, .5), astray=.6, roll=.5, foot=5., wood=(.62, .68, .76), trunk=1.1, lift=1.1, plump=.614, middle=(0, 0, 16.)),
    'ptoak01': dense_tree(19, 4010, [(1., 1., .24), (1., 1., .2), (1., 1., .3)], centre=(0, 0, 30.2), wide=11.4, high=12.8, form=SKIRT, parts=['b', 'fine'], tilt=.48, inner=5, crest=5, bulge=.08, ragged=.05, count=38, wood=(.78, .66, .46), trunk=1.05, top=.5, size=.626, middle=(0, 0, 23.2)),
}
