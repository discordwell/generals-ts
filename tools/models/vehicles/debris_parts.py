# What single vehicles throw when they die: a turret, a barrel, a wheel, a door, a wing. Each comes out of the program of the living one (wreck_parts.py), so it is that vehicle's own, burnt where it was torn off: python3 tools/models/vehicles/make.py debris_parts FOLDER/uvmarauder_d4.glb
#
# They turn over in the air for two seconds and lie for some more, and there are many: 20 to 200 triangles and a picture of 128 points, a turret 400 and 256. One sees them from all sides, so nothing is left out below, and what was open on the living one gets a floor or a back.
from vehicles.fallen_parts import *
from vehicles.crusader_parts import CREAM, badge, star

RUBBER_ = rgb(46, 45, 43)


def spans(v):
    """Least and most of all that is there, as it lies now."""
    P = np.concatenate([sh.at[np.unique(sh.tri)] @ M[:3, :3].T + M[:3, 3] for p in v.pieces for sh in p.sheets for M in p.places]); return P.min(0), P.max(0)

def settled(v, way, at, size, scale=1., names=(), shines=()):
    """Turned as the game has it, its middle at `at` from the axis about which it turns over. names: the game's models in whose place it stands, if there are several. shines: parts of theirs that are half seen through and go as well."""
    v.lay((np.eye(4) if way is None else put(turn=turned(*way))) @ np.diag([scale] * 3 + [1.])); a, b = spans(v); v.size, v.shift = size, V(*at) - (a + b) / 2; v.without += [q.upper() for q in shines]
    if names: v.replaces = list(names)
    for p in v.pieces: p.paint = things.swept(p.paint)          # no snow stays on what turns over
    return v

def off(program, pick, torn=None, at=(0, 0, 0), way=None, cut=(), more=None, kept=1.1, black=.5, size=128, most=200, tol=.2, least=.6, scale=1., names=(), shines=(), **k):
    """Those pieces of the living one of which pick(part, middle, size) is true, or a list of names of its parts.
    torn: where on the living one it has come off; there it is black, `black` of its length far, and on the rest its old paint is dull, `kept` of its length far from the middle. way: how it is turned, as the game has it. at: where its middle lies from the axis about which it turns over.
    cut: (place, way, words for `snap`): broken there, and what lies that way is gone. more: f(v) adds what the living one does not show, a floor or a broken end. All places are those on the living one."""
    take = (lambda part, m, s: part in pick) if isinstance(pick, (list, tuple)) else pick
    def one():
        v = Fallen(program, turns=True, flies=True, runs=(GONE, GONE), moved=lambda part, m, s: None if take(part, m, s) else GONE, most=most, tol=tol, least=least, **dict(dict(bright=1.25, side=.78, deep=.3), **k)); wreck_parts.SCORCHED, wreck_parts.ASH = SCORCHED, ASH
        for p in v.pieces: p.now = [np.eye(4)] * len(p.places)
        for where, to, *words in cut: v.snap(where, V(*to) + V(1e-3, 0, 0), ahead=GONE, **dict(dict(rough=.5, deep=1., sectors=9), **(words[0] if words else {})))
        a, b = spans(v); long = np.linalg.norm(b - a) / 2; v.saved = v.saved or [(*((a + b) / 2), 2 * kept * long)]
        if torn is not None: v.soot = v.soot + [(*torn, 2 * black * long)]; v.black_on = v.soot
        if more: more(v)
        for p in v.pieces: p.now = getattr(p, 'now', [np.eye(4)] * len(p.places))
        return settled(v, way, at, size, scale, names, shines)
    return one
def only(part, x=None, y=None, z=None, least=0):
    """Picks the pieces of a part whose middle lies between these."""
    names = part.split(); return lambda p, m, s: any(p.startswith(n) for n in names) and s[0] >= least and all(w is None or w[0] <= q <= w[1] for w, q in zip((x, y, z), m))

def floor(at, r, deep=.5, cols=12):
    """The ring on which a turret stood, seen from below: a collar with teeth, and a dark floor in it."""
    def add(v):
        def skin(c): q = np.hypot(c.b, c.c) / r; c.lay(c.all, SMOKED * 1.6); c.lay(band(.84, .97, q, .03) * step(.2, .3, np.abs((np.arctan2(c.b, c.c) * 24 / 2 / np.pi) % 1 - .5)), IRON); c.lay(step(.8, .76, q), CHAR * 1.6)
        v.round([(-.1, r), (deep, r), (deep, r * .8), (.05, r * .74), (.05, 0)], along(at, (at[0], at[1], at[2] - 1)), skin, cols, w=0)
    return add

def loose(make, at=(0, 0, 0), way=None, size=128, bright=1.25, **k):
    """What the living one has only painted on it: make(v) builds it."""
    def one():
        v = Loose('body'); v.look.update(bright=bright, side=.78, deep=.3); make(v)
        for p in v.pieces: p.now = [np.eye(4)] * len(p.places)
        return settled(v, way, at, size, **k)
    return one
def scorched(c, colour, seed=1, much=.5, edge=True):
    """Sheet metal from a fire: its paint, black in large soft fields, bare along some edges."""
    c.lay(c.all, colour * (1 + .25 * (cloud(c.P, .3, seed + 5, 2)[:, None] - .5))); n = cloud(c.P, .3, seed, 3); c.lay(.92 * step(1 - much, 1.16 - much, n), CHAR * 1.6); c.lay(.5 * band(1 - much - .1, 1 - much + .04, n, .05), BROWN)
    if edge: c.lay(.7 * np.exp(-(c.edge / .16) ** 2) * step(.4, .55, cloud(c.P, .6, seed + 2, 2)), IRON * 1.5)
def pipe(r, long, colour=IRON, bend=0., seed=2, cols=7, way=(('y', 90),), **k):
    """An exhaust: a tube open at both ends, with holes in its shield."""
    def make(v): v.round([(0, r * .7), (-.01, r), (long * .55, r), (long * .56, r * .8), (long, r * .8), (long, r * .55), (long * .7, .01)], put(), lambda c: (scorched(c, colour, seed, .45), c.lay(step(.16 * r, .1 * r, np.hypot(c.a % (long / 9) - long / 18, r * ((np.arctan2(c.c, c.b) * 5 / 2 / np.pi) % 1 - .5))) * (c.a < long * .5), CHAR), c.lay((np.hypot(c.b, c.c) < r * .6), CHAR)), cols, w=0); bend and v.bend(lambda P: P + V(0, 0, 1) * (bend * (P[:, :1] / long) ** 2 * long * .25))
    return loose(make, way=way, **k)

def wheel(r, wide, dish=rgb(150, 140, 118), lugs=14, slant=0., holes=6, rim=.6, cols=12, twin=False, burst=.9, seed=1, bright=1.35, bars=1., names=()):
    """A wheel that has come off its axle, which is the Y of the game's. dish: the paint of the living one's. lugs: bars across its rubber, `slant` of a bar askew, `bars` how much they stand out. twin: two beside each other. burst: where the rubber has burnt off, so many radians wide."""
    def one():
        v = Loose('body'); v.size, v.shift, v.replaces = 128, 0., list(names) or None; v.look.update(bright=bright, side=.8, deep=.3); h, i = wide / 2, r * rim; waist = [(-.06 * wide, r), (-.03 * wide, r * .84), (.03 * wide, r * .84), (.06 * wide, r)] if twin else []
        def skin(c):
            q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); tread = step(r * .9, r * .97, q); way = turn / 2 / np.pi * lugs + slant * np.abs(c.a) / h; bar = np.abs(way % 1 - .5); c.lay(c.all, RUBBER_ / bars ** .5, .95); gone = step(0, .25, burst / 2 - np.abs((turn - 1 + np.pi) % (2 * np.pi) - np.pi) + .5 * (cloud(c.L, .9, seed, 3) - .5))
            c.lay(tread * step(.12, .36, bar) * .8, RUBBER_ * (1 + .95 * bars)); c.lay((1 - tread) * step(r * .78, r * .88, q) * step(.12, .36, bar) * .6 * min(bars, 1.5), RUBBER_ * (1 + .6 * bars)); c.lay(.8 * gone * step(i, i + .1, q), CHAR * 1.2); c.lay(.5 * gone * tread * step(.5, .6, cloud(c.L, 1.3, seed + 3, 2)), ASH)
            on, t = step(i + .04, i - .04, q), (turn / 2 / np.pi * holes) % 1 - .5; c.lay(on, dish * np.where(c.LN[:, 0] > 0, 1, .7)[:, None]); c.lay(on * band(i * .88, i * 1.02, q, .05), dish * 1.7); c.lay(on * step(.13, .1, np.hypot(q / r - rim * .6, t * 2 * np.pi / holes * q / r)) if holes else 0 * q, CHAR); c.lay(on * step(.2, .16, q / r), dish * .55); c.lay(on * step(.1, .07, q / r), IRON * 1.3)
            c.col = c.col * (1 - .6 * np.exp(-((q - i) / .12) ** 2))[:, None]; c.lay(.8 * step(.45, .7, cloud(c.L, .45, seed + 9, 3) + .25 * np.cos(turn - 1)) * on, CHAR * 2)
        v.round([(-h * .75, 0), (-h * .62, i * .9), (-h, i), (-h, r * .87), (-h * .72, r)] + waist + [(h * .72, r), (h, r * .87), (h, i), (h * .5, i * .88), (h * .6, 0)], put(turn=LEFT), things.swept(skin), cols, w=0); return v
    return one

def lugged(r, wide, dish=rgb(150, 140, 118), n=14, high=.5, rim=.54, cols=12, ribs=0, names=(), bright=1., dust=rgb(168, 160, 138), seed=1):
    """A tractor's wheel. Behind, `n` bars to each side stand off its black rubber and over its shoulder, narrow and as far apart as they are wide, so its outline has teeth; each rises from the middle outwards, which wants few triangles. In front (ribs) it has so many pale rings in their place. Three bars in a row have burnt."""
    def one():
        v = Loose('body'); v.size, v.shift, v.replaces = 128, 0., list(names) or None; v.look.update(bright=bright, side=.85, deep=.25); h, i, base = wide / 2, r * rim, r - (0 if ribs else high); M = put(turn=LEFT); e = .94 if not ribs else 1
        def skin(c):
            q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); c.lay(c.all, RUBBER_ * .42, .95); c.lay(.5 * band(i * 1.1, i * 1.24, q, .08), RUBBER_ * 1.1)
            if ribs: c.lay(step(base * .93, base * .97, q) * band(.3, .74, (c.a / (wide - .1) * ribs + 30.5) % 1, .09) * step(h, h - .1, np.abs(c.a)), dust * (.55 + .45 * step(.3, .5, cloud(c.L, .5, seed, 2)))[:, None])
            on = step(i + .05, i - .05, q); c.lay(on, dish * np.where(c.LN[:, 0] > 0, 1, .7)[:, None] * .62); c.lay(on * band(i * .84, i * 1.02, q, .05), dish * 1.5); t = (turn / 2 / np.pi * 6) % 1 - .5; c.lay(on * step(.2, .14, np.hypot(q / i - .58, t * 2 * np.pi / 6 * q / i)), CHAR); c.lay(on * step(.34, .28, q / i), dish * .9); c.lay(on * step(.14, .1, q / i), IRON * 1.3)
            c.col = c.col * (1 - .6 * np.exp(-((q - i) / .12) ** 2))[:, None]; c.lay(.85 * step(.45, .7, cloud(c.L, .4, seed + 9, 3) + .25 * np.cos(turn - 1)) * on, CHAR * 2)
        half = [(h * e, base if not ribs else r * .9), (h * .96, i), (h * .55, i * .9), (h * .62, 0)]; half = [(h * .8, r)] + half if ribs else half; v.round([(-x, q) for x, q in half[::-1]] + half, M, things.swept(skin), cols, w=0)
        if ribs: return v
        step_, w = 2 * np.pi / n, .17
        for s in (1, -1):
            def ring(d): return [(s * x * h, q * np.cos((a + d * k) * step_), q * np.sin((a + d * k) * step_)) for x, q, a, k in ((.04, base - .04, -.16, 1), (.9, r, .04, 1), (1.02, r * .8, .06, .8))]
            for burnt, some in ((0, range(3, n)), (1, range(3))):
                def bar(c, burnt=burnt): up = step(.3, .5, c.LN[:, 1]); c.lay(c.all, dust * (.34 + .66 * up)[:, None] * (.3 if burnt else 1)); c.lay(.5 * step(.5, .7, cloud(c.P, .5, seed + burnt, 2)), RUBBER_); c.lay(step(r * .87, r * .8, np.hypot(c.b, c.c)), RUBBER_ * .6)
                wedge = CUBE[0]([ring(-w), ring(w)], 0)
                for sh in wedge: sh.tri = sh.tri[sh.normal[sh.tri].mean(1)[:, 1] > -.3]          # not what lies on the rubber
                v.add([sh for sh in wedge if len(sh.tri)], things.swept(bar), [M @ put(turn=turned(('x', 360 / n * (k + (.5 if s < 0 else 0)) - 60))) for k in some], fine=.8)
        return v
    return one

# ---------------------------------------------------------------- what the three armies throw
TAN_, EARTH_, GREEN_ = rgb(178, 146, 98), rgb(150, 128, 92), rgb(104, 108, 84)
def belt(v):
    """A torn length of a tank's track."""
    a = np.linspace(-.1, 1.15, 8); v.chain([(9.2 * (t - .5), 4.6 * np.sin(1.9 * t) - 2.4) for t in a], (-1.1, 1.1))
def muzzle(v):
    """The end of one of the Overlord's guns: its brake, and behind that the tube, which gets wider to where it has burst: one looks into it there, between long teeth."""
    from vehicles.overlord_parts import OCHRE
    def skin(c):
        q, x = np.hypot(c.b, c.c), c.a; inside = c.LN[:, 1] * c.b + c.LN[:, 2] * c.c < 0; n = cloud(c.P * V(.5, 1, 1), .5, 4, 3) - .5; c.lay(c.all, mix(OCHRE, rgb(168, 164, 148), .55) * 1.1); c.lay(step(.2, .8, x), rgb(112, 110, 100)); c.lay(.96 * step(.1, -2., x + 2. * n), CHAR * 1.5); c.lay(.9 * step(.1, .24, cloud(c.P, .6, 9, 2) - .5), CHAR * 2)
        c.lay(.9 * band(.55, .8, x, .06), CHAR); turn = np.arctan2(c.c, c.b); c.lay(.85 * band(1.25, 2.2, x, .06) * step(.35, .55, np.cos(6 * turn)), CHAR); c.lay(.8 * step(2.75, 3.1, x), CHAR * 2); c.lay(inside, CHAR * .7)
    v.round([(-1.1, 0), (-1.1, 1.6), (-2.3, 2.), (-2.35, 2.35), (-1., 2.), (.7, 1.3), (.85, 1.42), (2.6, 1.08), (2.75, .92), (2.75, .62), (2.1, .55), (2.1, 0)], put(), skin, 12, w=0)
    at = v.pieces[-1].sheets[0].at; k = at[:, 0] < -2; turn = np.arctan2(at[k, 2], at[k, 1]); at[k, 0] += np.interp(turn % (2 * np.pi), np.linspace(0, 2 * np.pi, 13), np.array([-.4, .7, -.1, .3, -.5, .8, .4, -.3, .2, -.5, .9, .3, -.4]))
def sheet_(path, y, paint, thick=.24, bends=()):
    """Bodywork: a band of metal along `path`, (x, z), from y[0] to y[1]. paint(c, t): t is how far along it, 0 to 1. bends: dents, (x, y, z, r, deep), upwards if deep is above 0. Both its faces are bent by the same net: with one net for each, one of them came through the other and the lid had a black hole."""
    def make(v):
        q = np.array(path, float); d = unit(np.gradient(q, axis=0)); n = np.c_[-d[:, 1], d[:, 0]] * thick / 2; row = lambda k, w: np.c_[k[:, 0], np.full(len(k), w), k[:, 1]]; a, b = q + n, q - n; long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        def skin(c): w = ((c.a[:, None] - q[:, 0]) ** 2 + (c.c[:, None] - q[:, 1]) ** 2).argmin(1); paint(c, np.clip(long[w] / long[-1], 0, 1))
        if not bends: v.add(CUBE[0]([[row(a, y[0])[i], row(a, y[1])[i], row(b, y[1])[i], row(b, y[0])[i]] for i in range(len(q))], 0), skin, raw=True); return
        across = np.linspace(y[0], y[1], int(np.ceil((y[1] - y[0]) / 1.7)) + 1); middle = np.stack([row(q, w) for w in across], 1); deep = sum(far * np.clip(1 - np.linalg.norm(middle - V(x, w, z), axis=-1) / r, 0, 1) ** 1.3 for x, w, z, r, far in bends)[..., None] * V(0, 0, 1)
        top, low = (np.stack([row(k, w) for w in across], 1) + deep for k in (a, b)); g = unit(np.cross(np.diff(middle + deep, axis=0)[:, :-1], np.diff(middle + deep, axis=1)[:-1]))          # of each quad
        g = np.concatenate([g[:, :1], unit(g[:, 1:] + g[:, :-1]), g[:, -1:]], 1); fold = (g[1:] * g[:-1]).sum(-1).mean(1) < .8; ends = [0, *(i + 1 for i in np.flatnonzero(fold)), len(q) - 1]          # where it is folded hard it keeps its edge
        for face_, s in ((top, 1), (low, -1)):
            for i, j in zip(ends, ends[1:]):
                m = np.concatenate([g[i:i + 1], unit(g[i + 1:j] + g[i:j - 1]), g[j - 1:j]]); sh = CUBE[2](face_[i:j + 1], s * m); u = np.linalg.norm(np.diff(face_[i:j + 1], axis=0), axis=-1).mean(1).sum(); w_ = np.linalg.norm(np.diff(face_[i:j + 1], axis=1), axis=-1).mean(0).sum()
                sh.edge = lambda k, u=u, w_=w_, a_=int(i == 0), b_=int(j == len(q) - 1): np.min([k[:, 1], w_ - k[:, 1]] + [k[:, 0]] * a_ + [u - k[:, 0]] * b_, 0).clip(0); v.add([sh], skin, raw=True)
        for one, two in ((top[0], low[0]), (top[-1], low[-1]), (top[:, 0], low[:, 0]), (top[:, -1], low[:, -1])):
            m = unit(one.mean(0) - middle.mean((0, 1))) * np.ones((2, len(one), 1)); way = np.cross(np.gradient(one, axis=0), one - two); way = unit(way) * np.sign((way * m[0]).sum(-1, keepdims=True)); v.add([CUBE[2](np.stack([one, two]), np.stack([way, way]))], skin, raw=True, fine=.6)
    return make
def slab(v, x, y, z, skin): v.add(CUBE[0]([[V(x[i], y[j], h) for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))] for h in z], 0), skin, raw=True)
def arc(x, z, r, a, b, n=7): w = np.radians(np.linspace(a, b, n)); return [(x + r * np.cos(t), z + r * np.sin(t)) for t in w]
def metal(colour, seed=1, much=.5, more=None):
    def paint(c, t): scorched(c, colour, seed, much); more and more(c, t); c.lay(.55 * step(1 - much + .02, 1.2 - much, cloud(c.P, .3, seed, 3)), CHAR * 1.6)
    return paint
def bars(v):
    """The aerial of the Radar van as one knows it: cool pale bars, and between them it is nearly black, with thin slats."""
    COOL = rgb(150, 172, 184)
    def net(c):
        c.lay(c.all, CHAR * 2.2); c.lay(.8 * step(.32, .18, np.abs((c.c / .48) % 1 - .5)), COOL * .42)
        for d in [np.abs(c.c - z) for z in (-2.5, -1.15, .15, 1.4, 2.5)] + [np.abs(c.b - y) for y in (-3.3, -1.7, 1.7, 3.3)]: c.lay(step(.44, .28, d), COOL * .72)
    def bar(c): c.lay(c.all, COOL * (.66 + .26 * cloud(c.P, .4, 6, 2))[:, None])
    for p in v.pieces:
        P = np.concatenate([sh.at for sh in p.sheets]); first = np.ptp(P, axis=0); paint = net if first[0] < 2.6 and first[1] > 9 and first[2] > 5 else bar
        def skin(c, paint=paint): paint(c); c.lay(.85 * step(.52, .72, cloud(c.P, .3, 7, 3)), CHAR * 2); c.lies -= 2
        p.paint = skin
def sensor(v):
    """The face of the sentry drone, dead: a grey plate, and in it its one eye, dark."""
    for p in v.pieces:
        size = np.ptp(np.concatenate([sh.at for sh in p.sheets]), axis=0)
        if size[0] < .6 and size[1] > 4:
            def skin(c): c.lay(c.all, rgb(88, 90, 92)); c.lay(.5 * step(.45, .65, cloud(c.P, .5, 4, 2)), CHAR * 2); q = np.hypot(c.b, c.c); c.lay(step(.9, .84, q), CHAR * .6); c.lay(band(.76, .92, q, .04), rgb(150, 150, 148)); c.lay(.6 * step(.3, .2, np.hypot(c.b - .25, c.c - .3)), rgb(120, 132, 142)); c.lies -= 2
            p.paint = skin
def horseshoe(v):
    """The plate of the Sentry drone's turret, out of which its head has been torn: two arms with an open gap between them that goes past the middle, pale above and below; the star is on both sides of its cheeks."""
    o = V(2.95, -1.6, 0), V(.8, -4.7, 0), V(-5.2, -4.7, 0), V(-7.6, -1.1, 0), V(-7.6, 1.1, 0), V(-5.2, 4.7, 0), V(.8, 4.7, 0), V(2.3, 2.6, 0), V(2.75, 1.6, 0), V(-4.7, 1.6, 0), V(-4.7, -1.6, 0); o = np.array(o)
    def skin(c):
        x, y = c.a, np.abs(c.b); flat_ = np.abs(c.LN[:, 2]) > .7; gap = np.hypot(np.maximum(-4.7 - x, 0), np.maximum(y - 1.6, 0)); c.lay(c.all, rgb(120, 112, 84)); c.lay(flat_, rgb(200, 194, 176) * np.where(c.LN[:, 2] > 0, .84, 1.75)[:, None]); wall = ~flat_ * (y < 1.7) * (x < 2.7) * (x > -4.8); c.lay(wall, SMOKED * 1.5)
        c.lay(flat_ * .8 * step(.5, .3, c.edge), rgb(92, 88, 66)); n = cloud(c.P, .35, 11, 3); c.lay(flat_ * .9 * step(1.5, .2, gap + 2.2 * (n - .4) + 1.2 * step(-3, -1, x)), CHAR * 2); c.lay(.6 * flat_ * step(.56, .7, n), SMOKED * 1.6)
        c.lay(.6 * flat_ * (y > 1.9) * step(.15, .07, np.abs(x + .6)), CHAR * 2)
    up = V(0, 0, 1.); v.add(CUBE[0]([inset(o, up, g, False) + V(0, 0, z) for z, g in ((4.9, 0), (5.3, 0), (5.85, .3))], 0), skin, raw=True)
    for s, cheek in zip((1, -1), v.pieces[:4:2]):
        badge(v, cheek.places[0] @ put((-2.25, s * 3.5, 7.35), np.stack([V(s, 0, 0), V(0, 0, 1), V(0, -s, 0)], 1)), 2.35, 2.3)
        v.pieces[-1].paint = lambda c: (c.lay(c.all, CHAR * 1.2), c.lay(step(.03, -.03, star(c.a, c.b - .16, .92)), CREAM * .95))          # inside the fire has spared it
def flank(v):
    """One side of the Sentry drone: the long housing in its dark camouflage, slanted at both ends, and under it the track, whose pads one sees before and behind it and along its side."""
    run = np.array([(-8.8, 1.7), (-7.2, .05), (6.6, .05), (8.8, 1.9), (8.4, 2.9), (7.2, 3.1), (-7.3, 3.1), (-8.5, 2.7), (-8.8, 1.7)]); wheels_ = np.array([-5.7, -2.85, 0, 2.85, 5.7])
    def track(c):
        links(c, np.c_[run[:, 0], np.zeros(len(run)), run[:, 1]], 1.3); side = np.abs(c.LN[:, 1]) > .5; q = np.min([np.hypot(c.a - x, c.c - 1.5) for x in wheels_], 0); d = np.diff(run, axis=0); t = np.clip(((np.c_[c.a, c.c][:, None] - run[:-1]) * d).sum(-1) / (d * d).sum(-1), 0, 1); far = np.linalg.norm(np.c_[c.a, c.c][:, None] - run[:-1] - t[..., None] * d, axis=-1).min(1)
        c.lay(side * (far > .42), CHAR * 1.3); c.lay(side * step(1.2, 1., q), rgb(124, 113, 88)); c.lay(side * step(.55, .35, q), CHAR * 2)
    v.add(CUBE[0]([[V(x, y, z) for x, z in run[:-1]] for y in (-1.6, 1.6)], 0), track, raw=True, fine=1.3)
    def pad(c): c.lay(c.all, mix(IRON, rgb(132, 104, 76), .5) * 1.05); c.lay(.6 * step(.5, .65, cloud(c.P, .5, 4, 2)), CHAR * 2); c.lies -= 1
    places = [(p + (q - p) * k, q - p) for i, ks in ((0, (.1, .62)), (2, (.25, .8)), (3, (.5,)), (4, (.6,)), (6, (.4,)), (7, (.5,))) for p, q in [(run[i], run[i + 1])] for k in ks]
    v.add(CUBE[0]([[V(x, y, z) for x, y in ((-.38, -1.7), (.38, -1.7), (.38, 1.7), (-.38, 1.7))] for z in (-.05, .24)], 0), pad, [put((p[0], 0, p[1]), np.stack([unit(V(d[0], 0, d[1])), V(0, -1., 0), np.cross(unit(V(d[0], 0, d[1])), V(0, -1., 0))], 1)) for p, d in places], raw=True, fine=.8)
    def housing(c):
        n, m = cloud(c.P, .42, 21, 3), cloud(c.P, .34, 5, 2); c.lay(c.all, mix(rgb(108, 97, 66), rgb(78, 83, 58), step(.44, .56, m))); c.lay(.94 * step(.41, .53, n + .16 * step(4.5, 7.5, np.abs(c.a + .5))), CHAR * 1.7); c.lay(.5 * np.exp(-(c.edge / .2) ** 2), CHAR * 1.6)
        for x in (-3.1, 2.7): c.lay(step(.16, .08, np.abs(c.a - x)), CHAR)
        up = c.LN[:, 2] > .8; c.col = c.col * np.where(up, .84, 1.25)[:, None]; c.lay(.55 * up * step(.5, .3, np.hypot(c.a - 3.9, c.b - .4) - .5), CHAR); c.lay(.5 * step(.3, .2, n), rgb(150, 142, 110))
    v.add(CUBE[0]([[V(x, y, z) for x, z in ((-7.7, 2.5), (-6.9, 4.25), (6.3, 4.25), (7.6, 2.95), (7.5, 2.3), (-7.6, 2.2))] for y in (-2.05, 2.05)], 0), housing, raw=True)
def fork(v):
    """The fork of a bike: two legs, two clamps, and a dark mudguard: what would wear the army's colour is black on the pieces that the game throws."""
    def leg(c): c.lay(c.all, IRON * 1.1); c.lay(step(3.9, 4.1, c.a), SMOKED * 1.8); c.lay(.7 * step(.5, .64, cloud(c.P, .4, 3, 2)), CHAR * 1.5)
    v.round([(0, .01), (0, .34), (4, .34), (4.05, .48), (8.6, .48), (8.6, .01)], [put((-4.3, .9 * s, 0)) for s in (1, -1)], leg, 7, w=0)
    def dark(c): c.lay(c.all, rgb(74, 72, 70)); k = step(.62, .5, cloud(c.P, .45, 5, 2)); c.lay(1 - k, CHAR * 1.6)
    for x in (2.2, 4.1): v.box((x, x + .7), (-1.5, 1.5), (-.35, .35), dark, w=0)
    v.add(CUBE[0]([[V(x, .5, z + .1), V(x, -.5, z + .1), V(x, -.5, z - .1), V(x, .5, z - .1)] for x, z in arc(-3.9, -.4, 3., 20, 150, 7)], 0), dark, raw=True)
def crate(v):
    """A case from the load of a lorry, its lid burst."""
    def skin(c): scorched(c, rgb(186, 182, 168), 5, .36); k = np.abs(c.LN).argmax(1); u, w = np.where(k == 0, c.b / 2.4, c.a / 2.1), np.where(k == 2, c.b / 2.4, c.c / 1.3); c.lay(.5 * step(.8, .9, np.maximum(np.abs(u), np.abs(w))), c.col * .55); c.lay(.8 * band(-.12, .12, u, .04), c.col * .6)
    slab(v, (-2.1, 2.1), (-2.4, 2.4), (-1.3, 1.), skin); v.add(CUBE[0]([[V(-2.2, -2.5, 1.05 + z), V(2., -2.5, 1.05 + z), V(2.1, 2.3, 1.5 + z), V(-2.1, 2.5, 1.2 + z)] for z in (0, .2)], 0), skin, raw=True)
def door(v):
    """The door of a jeep: its window, its frame and the cross that stiffens it."""
    o = [(-2.6, -3), (1.9, -3), (2.5, .2), (1.5, 3), (-2.2, 3)]
    def skin(c):
        x, y = c.a, c.b; c.lay(c.all, TAN_ * .85); lower = y < .1; c.lay((np.minimum(np.abs(y + 1.45 - (x + .1) * .62), np.abs(y + 1.45 + (x + .1) * .62)) < .2) * lower * (np.abs(x + .1) < 2.1), TAN_ * .72); c.lay(step(.1, .02, np.hypot(x - 1.4, (y + .25) * 2)), CHAR); window = (y > .6) * (y < 2.5) * (x > -1.9) * (x < 2.1 - (y - .2) * .36); c.lay(window, CHAR * .9); n = cloud(c.L, .3, 4, 3); c.lay(.92 * step(.44, .6, n + .14 * (x < -1)), CHAR * 1.6); c.lay(.6 * np.exp(-(c.edge / .15) ** 2), IRON * 1.3)
    v.plate(o, put(turn=turned(('x', 90))), .5, 12, skin)

# ---------------------------------------------------------------- the towns' own: police car, limousine, lorry and tanker
POLICE, WHITE_, BLACK_, RED, BLUE, CHROME, GREY_ = rgb(38, 84, 130), rgb(188, 190, 186), rgb(40, 42, 46), rgb(168, 48, 32), rgb(44, 62, 128), rgb(196, 200, 204), rgb(132, 140, 142)
def from_(file, name, bright=1.):
    """One that the makers of the wrecks have made, and how much brighter it is here."""
    def one(): v = importlib.import_module(f'vehicles.{file}').ALL[name](); v.look['bright'] *= bright; return v
    return one
def among(name):
    """A program for `off`, out of a file that makes many."""
    import types
    from vehicles import lorries
    m = types.ModuleType(f'vehicles.{name}'); m.make = lambda hurt: lorries.make(name, hurt)[0]; sys.modules[m.__name__] = m; return name
def town(name, *a, **k): return lambda: off(among(name), *a, **k)()
def glass(y0, y1, t0, t1, lit=False):
    """On a `sheet_`: a pane from t0 to t1 of its way."""
    return lambda c, t: (c.lay((c.b > y0) * (c.b < y1) * (t > t0) * (t < t1), rgb(34, 40, 46)), c.lay(.6 * (c.b > y0) * (c.b < y1) * (t > t0) * (t < t1) * band(.3, .5, (c.b * .5 + t * 3) % 1, .1), rgb(120, 134, 142)))
def lines(*at, colour=CHAR, wide=.1):
    """On a `sheet_`: joints across its way."""
    return lambda c, t: [c.lay(.7 * step(wide + .05, wide, np.abs(c.b - y)), colour) for y in at]
def hollow(paint):
    """Of a tank or a box: black inside, where it has burnt. One sees that side half of the time, and bright metal on both is lost on snow."""
    def skin(c, t): paint(c, t); c.lay(.92 * ((c.LN[:, 2] < -.3) | (c.LN[:, 0] * c.a < -.5)), CHAR * 1.5)
    return skin
def lacquer(x, seed, more):
    """The black paint of a limousine, burnt: one narrow gleam along the crease at `x` and no other, or it looks like a sheet of corrugated iron."""
    def paint(c, t): n = cloud(c.P, .3, seed, 3); c.lay(c.all, BLACK_ * V(.38, .41, .48)); c.lay(.8 * step(.45, .65, n), CHAR); more(c); c.lay(.7 * np.exp(-((c.a - x) / .17) ** 2) * step(4.2, 2.6, np.abs(c.b - .8)) * (c.LN[:, 2] > 0), rgb(150, 158, 168)); c.lay(.5 * step(.5, .65, n), CHAR * 1.2)
    return paint
def drum(r, long, colour, belts=(.3, .7), seed=4, lid=None, band_=None):
    """A barrel, its axis the X."""
    def make(v):
        rows = [(0, 0), (0, r)] + [q for k in belts for q in ((long * k - .25, r), (long * k, r * 1.05), (long * k + .25, r))] + [(long, r), (long, 0)]
        def skin(c): band_ is not None and c.lay(c.all, colour); scorched(c, colour, seed, .5); band_ is not None and c.lay(.8 * band(.42, .58, c.a / long, .02) * step(.3, .6, cloud(c.P, .5, seed, 2)), band_)
        v.round(rows, put((-long / 2, 0, 0)), skin, 10, w=0)
    return make
def lamps(colour):
    """Half of the bar with the lamps on the roof of a police car."""
    def make(v): v.box((-.75, .75), (-1.9, 1.9), (-.4, .4), lambda c: (c.lay(c.all, colour), c.lay(.5 * band(.4, .6, (c.b * .9) % 1, .1), colour * 1.6), c.lay(c.b > 1.2, CHROME * .7), c.lay(.9 * step(.5, .62, cloud(c.P, .6, 2, 2) + .3 * (c.b < -1.2)), CHAR * 1.6)), w=.2)
    return make
def corner(v):
    """A corner of a lorry's box: its floor, its wall, and the ribs inside."""
    def skin(c, t): scorched(c, GREY_, 6, .45); c.lay(.5 * step(.16, .1, np.abs((c.b + 20) % 2.5 - 1.25)), c.col * .55); c.lay(.8 * (t > .62) * (t < .74) * step(.35, .5, cloud(c.P, .3, 4, 2)), BLUE)
    sheet_([(-2.6, -2.9), (-.4, -2.9), (2.3, -2.9), (2.6, -2.6), (2.6, .4), (2.6, 3.1)], (-10.2, 10.2), skin, .35, [(0, 9, -3, 6, 1.4), (2.6, -8, 3, 5, -1.5)])(v)
def box_(v):
    """The battery box below a lorry's cab, its lid gone."""
    def skin(c): scorched(c, GREY_, 5, .5); c.lay(.6 * step(.14, .08, np.abs((c.a + 20) % 2 - 1)) * (np.abs(c.LN[:, 2]) < .5), c.col * .5)
    def inside(c): c.lay(c.all, CHAR * 1.4); c.lay(.5 * (np.hypot((c.a + 20) % 2.6 - 1.3, c.b) < .8), SMOKED * 1.6)
    slab(v, (-4.1, 4.1), (-2.2, 2.2), (-1.5, .9), skin); [slab(v, x, y, (.9, 1.5), skin) for x, y in (((-4.1, 4.1), (1.9, 2.2)), ((-4.1, 4.1), (-2.2, -1.9)), ((3.8, 4.1), (-1.9, 1.9)))]; v.add([face(np.array([(-4, -1.9, .95), (3.8, -1.9, .95), (3.8, 1.9, .95), (-4, 1.9, .95)]), V(0, 0, 1.))], inside, raw=True)
def tail(v):
    """The bar behind a lorry with its lamps, red and white as the law wants it."""
    def bar(c): c.lay(c.all, WHITE_); c.lay(step(.48, .52, ((c.b + 20) / 1.9) % 1), RED); c.lay(.8 * step(.5, .64, cloud(c.P, .4, 3, 2)), CHAR * 1.5)
    slab(v, (-.35, .35), (-5.6, 5.6), (-.5, .3), bar)
    for y in (-3.7, 3.9): slab(v, (-.5, .3), (y - .7, y + .7), (.3, 1.7), lambda c, y=y: (scorched(c, GREY_, 7, .4), c.lay((c.a < -.4) * (np.hypot(c.b - y, c.c - 1) < .45), RED * 1.2)))
def nose(v):
    """A corner of a lorry's nose: half of the grille, a lamp, and a strip of its paint."""
    def skin(c):
        scorched(c, CHROME * .8, 3, .4); g = (c.a > 1.2) * (c.b < 1) * (np.abs(c.c) < 2); c.lay(g * band(.3, .7, (c.c * 1.6) % 1, .1), CHAR); c.lay((c.a > 1.2) * step(.72, .66, np.hypot(c.b - .5 - 1., c.c + 1.4)), rgb(226, 220, 196))
    slab(v, (.9, 1.5), (-1.9, 1.9), (-2.7, 2.6), skin); v.add(CUBE[0]([[V(x, 1.9, z + .12), V(x, -1.9, z + .12), V(x, -1.9, z - .12), V(x, 1.9, z - .12)] for x, z in ((1.5, 2.3), (.4, 2.8), (-1.6, 2.7))], 0), lambda c: scorched(c, BLUE, 4, .4), raw=True)
def front(v):
    """The front of an army lorry: its grille between two lamps."""
    def skin(c): y, z = c.b, c.c; scorched(c, rgb(104, 112, 92), 6, .42); f = c.LN[:, 0] > .5; c.lay(f * (np.abs(y) < 2.9) * (np.abs(z) < 1.5) * band(.28, .72, (z * 1.5) % 1, .1), CHAR * .9); c.lay(f * step(.95, .88, np.hypot(np.abs(y) - 4.2, z + .2)), rgb(214, 208, 176)); c.lay(f * band(.9, 1.1, np.hypot(np.abs(y) - 4.2, z + .2), .05), CHAR)
    v.add(CUBE[0]([[V(x, -w, -2.9), V(x, w, -2.9), V(x - .5, w, 1.9), V(x - 1.2, w * .9, 2.9), V(x - 1.2, -w * .9, 2.9), V(x - .5, -w, 1.9)] for x, w in ((-1.6, 5.6), (2.3, 5.9))], 0), skin, raw=True); v.caved(2, 3, 1, 3.4, .9, (-1, 0, -.4))
def camouflage(c): k = step(.47, .53, cloud(c.P, .16, 5, 2)); scorched(c, mix(rgb(176, 158, 108), rgb(104, 112, 70), k), 8, .58); c.lay(.6 * step(.62, .4, cloud(c.P, .5, 3, 3)), CHAR * 1.6)
def plates(v):
    """The turret of the militia's tank, burnt: flat plates whose edges one sees, a dark opening where the gun was, the large hatch of its commander, and black from below."""
    def skin(c):
        k = step(.47, .53, cloud(c.P, .16, 5, 2)); c.lay(c.all, mix(rgb(148, 142, 118), rgb(100, 105, 80), k)); x, y = c.P[:, 0], c.P[:, 1]; n = cloud(c.P, .3, 8, 3) - .3 * np.exp(-((x - 3.6) / 2.) ** 2 - ((y - 3.) / 1.7) ** 2) - .25 * np.exp(-((x + 4) / 1.6) ** 2 - ((y + 2) / 2.2) ** 2) + .24 * step(2.7, 1.9, c.P[:, 2]) * (c.P[:, 2] < 2.8); c.lay(.96 * step(.31, .45, n), CHAR * 1.4); c.lay(.6 * step(.26, .14, n), rgb(176, 170, 150))
        c.lay(.45 * band(.14, .34, c.edge, .1), CHAR * 1.4); c.lay(.42 * np.exp(-(c.edge / .13) ** 2) * step(.5, .64, cloud(c.P, .35, 3, 2)), IRON); c.lay(step(-.1, -.3, c.N[:, 2]), CHAR * 1.5)
    wide = np.array([(5.9, -2.3), (5.9, 2.3), (2.3, 5.4), (-2.6, 5.5), (-5.9, 2.6), (-5.9, -2.2), (-3, -5.5), (2.6, -5.5)]); ring = lambda k, z, x=0.: np.c_[wide * k + V(x, 0), np.full(len(wide), z)]
    v.add(CUBE[0]([ring(.7, 0), ring(1, 1.4), ring(.9, 2.5), ring(.5, 3.9, -.5)], 0), skin, raw=True)
    def opening(c): skin(c); ahead = c.LN[:, 0] > .6; c.lay(c.all * .5, CHAR * 2); c.lay(ahead * .8, IRON * .8); c.lay(ahead * (np.abs(c.b) < 1.35) * (np.abs(c.c - 1.95) < .85), CHAR * .5)
    v.add(CUBE[0]([[V(x, -1.8, z0), V(x, 1.8, z0), V(x, 1.6, z1), V(x, -1.6, z1)] for x, z0, z1 in ((3, .8, 3.1), (6., .8, 3.))], 0), opening, raw=True)
    def lid(c): q = np.hypot(c.b, c.c); skin(c); c.lay(band(1.15, 1.45, q, .06) * (c.LN[:, 0] > .5), CHAR); c.lay(.8 * band(1.5, 1.8, q, .05) * (c.LN[:, 0] > .5), IRON); c.lay(.7 * (q < 1.1) * step(.35, .55, cloud(c.P, .5, 12, 2)), SMOKED * 1.5)
    v.round([(0, 2.05), (1.5, 1.95), (1.75, 1.6), (1.75, 0)], put((-1.1, 1.5, 3.), UP), lid, 10, w=0)
    def sight(c): skin(c); c.lay((c.LN[:, 0] > .6) * (np.abs(c.c - 3.45) < .3), CHAR * .6)
    for x, y in ((2.1, 1.9), (1.3, -1.6)): slab(v, (x - 1, x + .5), (y - .75, y + .75), (2.6, 3.9), sight)
    v.round([(0, 3.5), (.4, 3.3), (.4, 2.7), (.05, 2.4), (.05, 0)], along((-.3, 0, .1), (-.3, 0, -1)), lambda c: (c.lay(c.all, CHAR * 2), c.lay((np.hypot(c.b, c.c) < 2.4), CHAR * .8)), 10, w=0)
def gun(v):
    def burnt_(c): camouflage(c); c.lay(.8 * step(5.2, 7, c.P[:, 0]), rgb(150, 150, 140)); c.lay(.94 * step(.5, .62, cloud(c.P, .5, 3, 3) + .4 * step(5.6, 4, c.P[:, 0]) * step(-2.6, -1, c.P[:, 0])), CHAR * 1.6)
    v.round([(0, 0), (0, .62), (5.4, .55), (5.5, .8), (7.2, .8), (7.3, .5), (10.2, .46), (10.2, .3), (9.6, 0)], put((-1, 0, 0)), burnt_, 8, w=0); v.box((-5.2, -.9), (-1.35, 1.35), (-1.15, 1.15), burnt_, w=.3)
TWINS = [f'cvbigrig_d{i}' for i in (11, 12, 13, 14, 33, 34, 35, 36)] + [f'cvtanker_d{i}' for i in (11, 12, 13, 14, 22, 23, 24, 25)]
def shell(seed, high=False): return sheet_(arc(0, -3.6, 4., 128, 52, 7) if not high else arc(0, -2.9, 3.4, 140, 40, 7), (-3.9, 3.9) if not high else (-2.7, 2.7), hollow(metal(CHROME * .62, seed, .5, lines(-2.6, 2.4, colour=SMOKED))), .2, [(1, 3, .4, 3, -1.2), (-1, -3.4, .4, 2.4, .9)])
SPLIT = lambda *i: [f'cvtanker_d{k}' for k in i]

ALL = {
    # ---- the Scorpion, which in the game throws the wheel, the door and the cupola of a lorry
    'avpowtruck_d4': off('scorpion', ('TURRET01', 'TURRETEL', 'BARREL01'), (-1.5, 0, 9), at=(2.4, 0, 0), size=256, most=400, more=floor((-.4, .1, 9.9), 2.9), cut=[((8.6, 0, 11.6), (1, 0, 0), dict(rough=.3))], black=0.35, bright=1.6),
    'avpowtruck_d2': wheel(2.9, 1.9, rgb(168, 146, 104), lugs=0, holes=5, rim=.78, bright=1.1),
    'avpowtruck_d3': from_('wrecks_gla', 'avpowtruck_d3', 1.2),
    # ---- the Marauder
    'uvmarauder_d4': off('marauder', ('TURRET',), (6.3, 0, 7), size=256, most=400, more=floor((6.3, 0, 7.2), 3.9), cut=[((12, 0, 9.8), (1, 0, 0), dict(rough=.4))], black=0.4, bright=1.6),
    'uvmarauder_d2': off('marauder', ('BARREL01', 'HOUSECOLOR02'), (19, 0, 9.9), cut=[((19.6, 0, 9.85), (-1, 0, 0), dict(rough=.3))], black=0.35, bright=1.9),
    'uvmarauder_d3': off('marauder', only('CHASSIS', x=(-16, -11), y=(-10, -6), z=(8, 11)), (-13.5, -9, 5)),
    # ---- the Quad cannon: a board of its bed, a wheel, and one of the four barrels
    'uvquadcann_d2': from_('wrecks_gla', 'uvquadcann_d2', 1.1),
    'uvquadcann_d3': wheel(2.5, 2.3, rgb(140, 128, 112), slant=.5, bright=1.6),
    'uvquadcann_d4': off('quadcannon', only('BARREL01', y=(1, 9), z=(0, 13.4)), (-5, 4, 12.8), way=(('z', 90),)),
    # ---- the Toxin tractor
    'uvtoxintrk_d2': off('toxintractor', ('TURRET', 'TURRETEL'), (-5, 0, 16), at=(3.6, 0, 1), most=300, more=floor((-3.9, 0, 16.2), 2.1), bright=1.45),
    'uvtoxintrk_d3': lugged(2.7, 1.8, rgb(176, 128, 62), ribs=3),
    'uvtoxintrk_d4': lugged(5.4, 2.9, rgb(176, 128, 62)),
    'uvtoxintrk_d5': off('toxintractor', only('TOXTANKS01 HOUSECOLOR01', x=(0, 6), y=(1, 9), least=3), (3, 4, 6.5), most=340, cut=[((3, 5, 6.3), (0, 0, -1), dict(rough=.7))], scale=0.9, bright=1.05),
    # ---- the Radar van
    'uvradarvan_d2': from_('wrecks_gla', 'uvradarvan_d2', 1.35),
    'uvradarvan_d3': off('radarvan', lambda p, m, s: p == 'RADAR' and m[2] > 14.5, (8, 0, 14), most=320, least=1.5, more=bars, shines=('uvradarvan_d3',), bright=1.65),
    'uvradarvan_d4': wheel(2.5, 2., rgb(150, 142, 126), lugs=16, names=('uvradarvan_d4', 'nvpowtrck_d3', 'nvpowtrck_d4', 'nvpowtrck_d5', 'uvpowtruck_d3'), bright=1.7),
    # ---- the Bomb truck
    'uvbmbtruk_d2': wheel(2.9, 2.4, rgb(206, 178, 128), lugs=14, bright=0.75),
    'uvbmbtruk_d3': off('bombtruck', only('CHASSIS', x=(17.6, 20)), (18.7, 0, 4)),
    'uvbmbtruk_d4': off('bombtruck', only('CHASSIS', x=(-21, -19), y=(-1, 1)), (-20, -5, 8), cut=[((-19.6, 0, 9.4), (0, 0, -1), dict(rough=.9, deep=0, sectors=12))], bright=0.7),
    # ---- the SCUD launcher: the front of one of its two cabs, a wheel, the tip of a missile
    'uvscudlchr_d2': off('scudlauncher', only('CHASSIS', x=(20, 28.4), y=(3.4, 7.7), z=(3, 13)), (22, 5.5, 8), most=300, cut=[((24, 5.5, 8.2), (0, 0, -1), dict(rough=.6, deep=.6))], scale=.8, black=0.35, bright=2.0),
    'uvscudlchr_d3': wheel(3.5, 2.8, lugs=14, rim=.56, cols=14, bright=1.7),
    'uvscudlchr_d4': off('scudlauncher', ('HOUSECOLOR02',), (18.5, 0, 12), way=(('y', -90),), cut=[((19.2, 0, 12), (-1, 0, 0), dict(rough=.3))], bright=2.4, black=0.22),
    # ---- the Battle bus
    'uvbattbus_d2': off('battlebus', only('CHASSIS', x=(12, 13.5), y=(-1, 1), z=(9.5, 10)), (10.5, 3, 9.7), at=(3.5, 0, .1)),
    'uvbattbus_d3': wheel(3., 2.4, lugs=14, bright=0.8),
    'uvbattbus_d4': off('battlebus', only('CHASSIS', x=(16, 17.5), y=(-.5, .5), z=(3, 4.5), least=10), (17, 5, 3.7)),
    # ---- the Rocket buggy, and the Technicals, which throw the same
    'uvrockbug_d2': wheel(2.7, 2.7, rgb(196, 190, 176), lugs=13, bars=1.9),
    'uvrockbug_d3': loose(sheet_([(-3.9, -2.2), (-3.5, -.2)] + arc(0, -1.6, 3.4, 150, 20, 6) + [(4, -.9)], (-1.1, 1.1), metal(rgb(206, 166, 84), 3, .55), bends=[(.5, 1, 2, 2.4, -.8)]), bright=1.0),
    # ---- the combat bike: its fork, and a wheel
    'uvcombike_d2': loose(fork, bright=1.15),
    'uvcombike_d3': wheel(3.2, 1.4, rgb(170, 166, 158), lugs=18, holes=7, rim=.72, cols=14, bright=1.6),
    # ---- the Overlord and the Emperor: a panel of the aerial, the muzzle of one gun, a length of track
    'nvovrlrd_d2': off('overlord', ('RADARDISH01',), (-2, -2, 18)),
    'nvovrlrd_d3': loose(muzzle, at=(-.45, 0, 0), way=(('y', 25),), bright=1.35),
    'nvovrlrd_d4': loose(belt, scale=.82, bright=0.95),
    'nvgatttank_d3': off('gattling', lambda p, m, s: p == 'TURRET01' and -8.6 < m[0] < -7.6 and -2.8 < m[1] < -2.1 and 11.5 < m[2] < 12.5, (-8, -3, 11), at=(0, 1.5, 0), scale=1.25, bright=1.0),
    'nvinferno_d3': off('inferno', only('HOUSECOLOR02', y=(-2, -1)), (-13.5, -2, 11), scale=1.1, bright=0.6),
    'nvnukecn_d3': off('nukecannon', only('ARM01'), (11, -10, 6.3), way=(('z', 135),), at=(0, 2.2, -.1), more=None, bright=1.6),
    'nvnukecn_d4': off('nukecannon', only('ARM03 HOUSECOLOR03'), (11, 10, 6.3), way=(('z', -45),), black=0.4, bright=1.3),
    'nvconstdoz_d3': off('dozer_china', only('ARMS', y=(3, 6)), (8, 4.7, 15), at=(.3, -.2, -2), most=260, scale=0.88),
    'nvconstdoz_d4': off('dozer_china', only('CHASSIS', x=(-4, -1), y=(9, 11), z=(2.5, 5)), (-12, 9.7, 3.6)),
    'nvssupplytk_d2': off('supplytruck', only('HOUSECOLOR01', y=(-8, -6), z=(9, 11.6)), (-16, -7, 11)),
    'nvssupplytk_d4': loose(crate, bright=1.35),
    'nvssupplytk_d5': pipe(.9, 10, IRON * .9),
    'nvbanshee_d2': off('ecm', ('TURRET01',), (-6, 0, 9), at=(-5.2, .2, 4.8), size=256, most=400, black=0.4, bright=1.9),
    'nvloutpost_d2': off('outpost_dish', only('BOX31 HOUSECOLOR03'), (-20, -6, 18), size=256, most=300, scale=0.88),
    'nvloutpost_d3': off('outpost', lambda p, m, s: p.startswith(('CHASSIS', 'HOUSECOLOR02')) and m[0] > 9.5 and (m[0] > 16 or m[2] > 2.9), (8.8, 0, 8), at=(.1, 0, 2.), size=256, most=700, black=.36, kept=1.15, bright=1.42, left=.9, field=1.1, soot=((10.4, 3.6, 13.6, 3.2), (15.6, -3.4, 13.4, 2.2), (12.2, -5.4, 6.4, 2.6), (14.8, 5.3, 8.6, 2.2), (18., 2.6, 5.4, 2.4))),          # the whole cab without its wheels, its mudguards still in the army's colour: it lies where it falls, and sinks
    'nvloutpost_d4': off('outpost_dish', only('ARM05'), (0, -4, 3.5), way=(('z', 45),), bright=1.6),
    'nvloutpost_d5': off('outpost_dish', only('TURRET01 LINE27'), (-16, 0, 14.5), at=(-30.2, -.4, 1), most=300, bright=1.6),
    'nvmig_d2': off('mig', only('CHASSIS', x=(-12, -10), y=(3.6, 4.3), z=(3, 6)), (-9, 3.5, 3), black=.35, bright=1.5),
    'nvmig_d3': off('mig', only('CHASSIS', x=(-11, -9), y=(3.2, 4.3), z=(.8, 2)), (-9, 3.5, 2.4), black=.3, bright=1.5),
    'nvmig_d4': off('mig', only('CHASSIS', x=(6, 8), y=(3, 5), z=(2.5, 3.4)), (6, 1, 3), black=.35),
    # ---- America
    'avconstdoz_d3': off('dozer_usa', ('BUCKET',), (12, 2, 12), at=(4.4, -.3, -.6), size=256, most=340),
    'avconstdoz_d4': off('dozer_usa', only('ARMS', y=(2.8, 4)), (3, 3.3, 5), at=(1, -.1, -.3)),
    'avconstdoz_d5': pipe(.75, 4.3, bright=1.0),
    'avhummer_d3': loose(door, at=(-2.1, 0, 0), way=(('y', 8),), bright=1.0, scale=0.92),
    'avambulance_d2': off('ambulance', ('BACKDOOR01',), (-12, -3, 6), bright=1.0),
    'avscoutdr_d2': off('scoutdrone', ('PROPELLER',), None, at=(-.4, 0, .2), least=.3),
    'avscoutdr_d3': off('scoutdrone', lambda p, m, s: p == 'CHASSIS' and s[0] > 11, (0, 0, 1.2), cut=[((0, -.3, 1.2), (0, -1, 0), dict(rough=.3, deep=0))], bright=1.0),
    'avscoutdr_d4': off('scoutdrone', only('CHASSIS', x=(-5, -4)), (-4, 0, 1), cut=[((-4.5, .2, 1), (0, -1, 0), dict(rough=.2, deep=0))], black=0.3, bright=2.0),
    'avbattledr_d2': off('battledrone', lambda p, m, s: p == 'CHASSIS' and m[2] < 4.2, (0, 0, 4), at=(0, 0, .3)),
    'avbattledr_d3': off('battledrone', ('TURRETEL01',), (1, 0, 2)),
    'avraptor_d2': off('raptor', only('CHASSIS', x=(-7, -6), y=(3, 5), z=(1, 4)), (-7, 2.5, .8), at=(.5, 0, 0), bright=1.6),
    'avraptor_d3': off('raptor', only('CHASSIS', x=(-13, -11), y=(4, 7), z=(-1, .5)), (-10, 2.5, 0), at=(1.3, .8, .2), scale=1.12, black=0.35, bright=2.1),
    'avraptor_d4': off('raptor', only('CHASSIS', x=(-4, -1), y=(6, 9.5), z=(-.3, .4), least=9), (-2, 4, 0), at=(2.2, -.2, 0), bright=1.6),
    'avwarthog_d2': from_('wrecks_air', 'avwarthog_d2', 1.7),
    'avwarthog_d3': off('warthog', only('CHASSIS', x=(-10, -2.5), y=(3, 4), z=(3, 3.7)), (-6, 2, 2.5), most=260, black=0.35, bright=1.9),
    'avthundrblt_d3': off('microwave', only('HOUSECOLOR01', y=(4, 6)), (-3, 5, 8.5), hurt=False, at=(.3, 0, .6), bright=1.45),
    'avthundrblt_d4': off('microwave', lambda p, m, s: p == 'BOX01' and -10 < m[0] < -8 and 8.5 < m[2] < 9.8 and 5 < s[0] < 9, (-9, 0, 8), hurt=False, at=(2.2, -.7, .2), most=260, scale=0.66, bright=0.9),
    'avtomahawk_d2': off('tomahawk', lambda p, m, s: p == 'HOUSECOLOR03' and m[0] < -8 or p == 'MISSILE' and s[0] > 15, (-8, -4, 11), cut=[((-9, -4, 11.3), (1, 0, 0), dict(rough=.3))], scale=.72),
    'avtomahawk_d3': off('tomahawk', only('TURRET', x=(-1.5, 1.5), y=(-.8, -.2), z=(9, 11), least=12), (-8, -.4, 7.5), bright=1.0),
    'avsentry_d2': off('sentry', lambda p, m, s: p == 'TURRET01' and (m[2] > 11.5 or m[1] > 3 and m[2] > 10), (-2, 0, 10.5), cut=[((-2, 3.3, 9.9), (0, 0, -1), dict(rough=.3, deep=0))], more=sensor, at=(-1.5, .15, -.4), scale=.8),
    'avsentry_d3': loose(flank, at=(2.05, -.35, 2), size=256, bright=1.12),
    'avsentry_d4': off('sentry', lambda p, m, s: p == 'TURRET01' and 5.8 < m[2] < 9 and abs(m[1]) > 3.5 and m[0] > -3, (-7, 0, 5.5), black=.35, more=horseshoe, most=260, at=(0, 0, 1.4), scale=.65, bright=.9),
    'avcomanche_d5': loose(lambda v: v.blade(put(), 16.5, 1.5, 9), at=(8.3, 0, .1)),
    # ---- the police car: blue, its doors and its roof white
    'cvpolicecar_x01': loose(sheet_([(-2.8, .9), (-.6, .8), (1.6, .3), (2.6, -.4), (2.9, -1.7)], (-2.1, 2.1), metal(POLICE, 2, .5, lines(-1.5)), bends=[(0, 1.5, .6, 3, 1.3)]), names=('cvpolicecar_x01', 'cvpolicecar_x02'), bright=1.48),
    'cvpolicecar_x03': loose(sheet_([(-2.6, .7), (-.4, .9), (1.4, .8), (2, -.2), (2.2, -2)], (-2.3, 2.3), metal(POLICE, 5, .55, glass(1.2, 2.2, .74, .9)), bends=[(-1, -1.6, .8, 2.8, -1.)]), names=('cvpolicecar_x03', 'cvpolicecar_x07'), bright=1.42),
    'cvpolicecar_x04': wheel(1.55, 1.15, CHROME * .9, lugs=0, holes=8, cols=10, rim=.66, names=('cvpolicecar_x04', 'cvpolicecar_x05', 'cvpolicecar_x06', 'cvpolicecar_x08'), bright=1.5),
    'cvpolicecar_x09': loose(sheet_([(-.2, -2.7), (.1, -1), (.1, .4), (-.35, 1.7), (-.9, 2.7)], (-3.6, 3.6), metal(WHITE_, 3, .45, lambda c, t: (glass(-2.7, 2.7, .66, .95)(c, t), c.lay(.9 * (t > .3) * (t < .4), POLICE), lines(-3.2, 3.2)(c, t))), bends=[(0, 2.6, -2, 2.6, .9)]), way=(('z', 90),), names=('cvpolicecar_x09', 'cvpolicecar_x15'), bright=1.25),
    'cvpolicecar_x11': loose(sheet_([(0, -1.8), (.25, -1.2), (.25, .6), (0, 1.8)], (-4.7, 4.7), metal(WHITE_, 6, .5, lambda c, t: (c.lay(.9 * (t > .55) * (t < .75), POLICE), lines(-.4, 4)(c, t))), bends=[(0, -3.4, -1, 2.8, 1)]), way=(('z', 90),), bright=1.2),
    'cvpolicecar_x10': loose(sheet_([(-3.7, -.9), (-2.6, 0), (-.8, .5), (1.2, .5), (2.8, 0)], (-3.3, 3.3), metal(WHITE_, 4, .5, lines(-2.9, 2.9)), bends=[(1, 1.6, .5, 3, -1.1)]), names=('cvpolicecar_x10', 'cvpolicecar_x14'), bright=1.05),
    'cvpolicecar_x12': loose(lamps(rgb(206, 44, 34)), bright=1.5), 'cvpolicecar_x13': loose(lamps(rgb(50, 92, 214)), bright=1.5),
    'cvpolicecar_x16': loose(sheet_([(-3.3, 1.9), (-1.8, .7), (-1.5, .5), (1.6, .4), (2.6, .1), (2.9, -1.7)], (-3.2, 3.2), metal(POLICE, 8, .5, lambda c, t: (glass(-2.6, 2.6, .03, .22)(c, t), c.lay((t > .86) * (np.abs(c.b) > 1.9), RED))), bends=[(1, -1.5, .4, 3, 1.1)]), at=(1.7, 1.9, .3), bright=1.4),
    # ---- the long limousine, black
    'cvlimo3_d2': loose(sheet_([(-2.5, .9), (-.4, 1.1), (1.6, .9), (2.3, .1), (2.5, -1.7)], (-4.9, 4.9), lacquer(1.75, 2, lambda c: c.lay((c.c < -.3) * (np.abs(c.b) > 3.2), RED)), bends=[(0, 2.6, 1, 3.6, 1.4)]), way=(('z', 180),), bright=0.95),
    'cvlimo3_d3': wheel(2.1, 1.3, CHROME, lugs=0, holes=9, rim=.66, names=('cvlimo3_d3', 'cvlimo3_d4')),
    'cvlimo3_d5': loose(sheet_([(-3.9, -.3), (-2, .25), (0, .4), (2, .25), (3.9, -.4)], (-4.9, 4.9), lacquer(-1.3, 7, lambda c: lines(-4.2, 4.2)(c, 0)), bends=[(1, -2, .4, 3.6, -.9)]), bright=1.0),
    # ---- the blue lorry and the red tanker, which share most
    'cvbigrig_d11': wheel(2.3, 2.9, CHROME * .8, lugs=15, rim=.58, twin=True, names=TWINS, bright=1.0),
    'cvbigrig_d16': wheel(2.3, 1.6, CHROME * .9, lugs=15, rim=.58, names=('cvbigrig_d16', 'cvbigrig_d17', 'cvtanker_d16', 'cvtanker_d17'), bright=1.0),
    'cvbigrig_d09': loose(drum(1.6, 6.2, CHROME, (.12, .88)), names=('cvbigrig_d09', 'cvbigrig_d10', 'cvtanker_d09', 'cvtanker_d10'), bright=1.0),
    'cvbigrig_d01': town('cvbigrig', lambda p, m, s: p == 'CAB' and 13 < m[0] < 16 and abs(m[1]) < 1 and 8 < s[0] < 10 and m[2] > 8, (15, 0, 9), cut=[((15, .2, 9), (0, -1, 0), dict(rough=.5)), ((13, 2, 9), (-1, 0, 0), dict(rough=.5))], names=('cvbigrig_d01', 'cvbigrig_d02'), most=260, hurt=False),
    'cvbigrig_d03': loose(sheet_([(-1.5, .9), (.2, 1), (1.2, .7), (1.4, -.4), (1.3, -2)], (-1.9, 1.9), metal(BLUE, 3, .5, lines(1.3)), bends=[(0, -1, 1, 2, .6)]), names=('cvbigrig_d03', 'cvbigrig_d05')),
    'cvbigrig_d04': loose(nose, names=('cvbigrig_d04', 'cvbigrig_d06'), bright=0.7),
    'cvbigrig_d07': loose(sheet_([(-3.9, -2.2), (-3.6, -.8)] + arc(-.6, -1.4, 2.9, 165, 40, 5) + [(2.4, 1.1), (3.8, .9)], (-1.3, 1.3), metal(BLUE, 5, .5), bends=[(1, .8, 1, 2.4, -.7)]), names=('cvbigrig_d07', 'cvbigrig_d08'), bright=1.0),
    'cvbigrig_d15': loose(sheet_([(-2.3, -.9), (-2.35, .5), (-2.1, .9), (2.1, .9), (2.35, .5), (2.3, -.9)], (-4, 4), hollow(metal(GREY_ * .75, 9, .5, lines(-3, 0, 3))), bends=[(0, 2.6, .9, 2.6, -.8)]), way=(('z', 90),), names=('cvbigrig_d15', 'cvtanker_d15', 'cvtanker_d20')),
    'cvbigrig_d18': pipe(.45, 5.6, CHROME * .8, bright=1.0), 'cvbigrig_d19': pipe(.9, 5.6, CHROME * .9, seed=5),
    'cvbigrig_d27': loose(corner, way=(('z', 90),), names=('cvbigrig_d27', 'cvbigrig_d38')),
    'cvbigrig_d28': loose(box_, names=('cvbigrig_d28', 'cvtanker_d21')), 'cvbigrig_d37': loose(tail, names=('cvbigrig_d37', 'cvtanker_d26'), bright=1.0),
    'cvtanker_d03': loose(sheet_([(-1.5, .9), (.2, 1), (1.2, .7), (1.4, -.4), (1.3, -2)], (-1.9, 1.9), metal(RED, 3, .5, lines(1.3)), bends=[(0, -1, 1, 2, .6)]), bright=0.5),
    'cvtanker_d27': loose(shell(3, True), names=SPLIT(27, 28, 34), shines=SPLIT(27, 28, 34), bright=1.0), 'cvtanker_d29': loose(shell(5), way=(('z', 90),), names=SPLIT(29, 30, 31, 32, 33), shines=SPLIT(29, 30, 31, 32, 33), bright=0.9),
    # ---- the lorry with poison of the missions
    'cvtoxspplytk_d2': loose(drum(2.7, 6.2, rgb(96, 104, 84), band_=rgb(150, 176, 62))), 'cvtoxspplytk_d4': wheel(2.9, 3.1, rgb(150, 130, 92), lugs=15, twin=True, bright=1.0),
    'cvtoxspplytk_d3': loose(lambda v: slab(v, (-.6, .6), (-6.8, 6.8), (-1.2, 1.2), lambda c: (scorched(c, GREY_, 4, .45), c.lay(.7 * band(.3, .7, (c.b * .5) % 1, .1) * (np.abs(c.b) > 4.4), rgb(214, 190, 90)))), way=(('x', 6),), at=(1.2, 3.3, 0), bright=0.95),
    'cvtoxspplytk_d5': loose(front, at=(0, 3.2, .3), bright=1.05),
    # ---- the tank of the militia
    'cvtank_d2': loose(plates, at=(-.3, 0, 2.35), size=256, bright=1.25), 'cvtank_d3': loose(gun, at=(1.6, 0, -.1), bright=1.6), 'cvtank_d4': loose(lambda v: v.round([(-.2, 0), (-.2, 1.6), (.15, 1.7), (.45, 1.2), (.45, 0)], put(), lambda c: (camouflage(c), c.lay(band(.9, 1.1, np.hypot(c.b, c.c), .05), CHAR)), 9, w=0), at=(-.5, 0, 0), bright=1.5),
}
