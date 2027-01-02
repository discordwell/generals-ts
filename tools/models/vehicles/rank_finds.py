# Who has lived long looks like it (the owner, 2 January 2027: "we can also have variants trigger on veterancy!"). Two things in two places:
# - The BARREL tells what this machine has shot: letter `m`, 1, 2 and 3 for one, three and six of them; each takes the place of the one before.
# - HULL and TURRET tell its rank: `v` is there from veteran on, `w` (worn) from elite on, and of `h` a heroic one has one, by its number. What it has stays. From which rank on is said in the table, which wins over the share in the name.
# These four letters belong to this file on every vehicle; what others have begins with `a` (finds.py). `crusader(v, hurt)` and its like only add pieces: a program's `various` runs them, and everybody else's, before `dealt`.
# One hand with the soldiers: America has cloth in the army's colour and things from home, the GLA brass, chains and booty, China red lacquer and gold.
# Nothing stands where somebody else's finds have their place, and nothing on the hull reaches up to a gun that turns over it. What is higher than the vehicle belongs to its turret.
from vehicles.finds import *
from vehicles.crusader_parts import NAKED, against, chevron

VETERAN, ELITE, heroic, shot = 'v:1/1', 'w:1/1', lambda i, n: f'h:{i}/{n}', lambda i: f'm:{i}/3'
CREAM, IVORY, TIP, BURLAP, LINK = rgb(236, 230, 212), rgb(232, 220, 190), rgb(74, 60, 46), rgb(222, 208, 174), rgb(92, 88, 79)
RED, GOLD, BRASS, COPPER, WOOD = rgb(178, 30, 24), rgb(250, 206, 96), rgb(250, 208, 108), rgb(170, 98, 60), rgb(122, 84, 52)
WHITE, INK, CHAIN, JET = rgb(240, 238, 230), rgb(28, 27, 26), rgb(222, 216, 202), rgb(182, 190, 198)

def mine(c): army(c); c.lies -= .7                                      # snow hides nobody's colour
def skyward(v, n, much=1.1):
    """Turns the light of all pieces made since there were n of them towards the sky: what stands upright is nearly black in the game on the side away from the sun."""
    for p in v.pieces[n:]:
        up = p.places[0][:3, :3].T @ V(0, 0, 1)
        for sh in p.sheets: sh.normal = unit(np.asarray(sh.normal) + up * much)
def white(c, tone): c.lay(c.all, tone); c.col = c.col * (1.25 + .9 * step(.8, -.3, c.N[:, 2]))[:, None]; c.bare, c.spared = c.all, .8 * c.all; c.lies -= 1          # as light at its sides as above
def metal(tone, seed=3): return lambda c: (c.lay(c.all, tone), np.multiply(c.col, (.82 + .36 * cloud(c.L, .9, seed, 2))[:, None], out=c.col), np.maximum(c.bare, .6, out=c.bare))
def ribbon(v, path, wide, paint, M=None, up=(.01, .02, 1), thick=.05, **k):
    """A flat band of cloth along a path; wide: half its width, one number or one for each point."""
    v.add(soft(men.pipe(path, [(w, thick) for w in np.broadcast_to(wide, len(path))], 4, up=up, close=(True, True)), True), paint, M, **k)
def bow_of(points, sag, n=7):
    """A way through places, hanging down between each two by `sag`, a vector."""
    out = []
    for a, b in zip(points, points[1:]): a, b = V(*a), V(*b); out += [a + (b - a) * t + V(*sag) * 4 * t * (1 - t) for t in np.linspace(0, 1, n, endpoint=False)]
    return np.array(out + [V(*points[-1])])
def stepped(path, step_):
    """The same way with its points equally far apart."""
    P = np.array(path, float); w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, w[-1], max(2, round(w[-1] / step_) + 1)); return np.stack([np.interp(t, w, P[:, i]) for i in range(3)], 1)


# ---------------------------------------------------------------- marks: what it has shot
def sleeve(v, gun, a, b, r, rings, wide, tone=WHITE, edge=INK, cols=12):
    """Dark rings on a pale coat round a barrel whose way is `gun`, one thin sleeve from a to b: bright enough on dark steel and dark enough on a pale barrel. r: how thick the barrel is at a and at b; rings: their middles, each `wide`."""
    def skin(c): white(c, tone); d = np.min([np.abs(c.a - x) for x in rings], 0); c.lay(step(wide / 2 + .04, wide / 2 - .04, d), edge); c.lay(step(.12, .06, np.minimum(c.a - a, b - c.a)), edge)
    v.round([(a, r[0] + .2), (b, r[1] + .2)], along(*gun), skin, cols, w=0, fine=1.3)
def rags(v, gun, a, b, r, rings, wide, ends=()):
    """White rags wound round a barrel, tied with dark cord at their edges, so that one sees them on dark steel and on bright: nobody in the GLA has a brush. ends: from which of them a short end hangs."""
    G = along(*gun); x, out = ([a, *rings, b], [r + .06, r + .34, r + .06]) if len(rings) == 1 else ([a, b], [r + .2] * 2)
    def skin(c): white(c, WHITE); on = np.max([step(wide / 2 + .02, wide / 2 - .04, np.abs(c.a - m)) for m in rings], 0); cord = np.max([step(.13, .07, np.abs(np.abs(c.a - m) - wide / 2 + .08)) for m in rings], 0); c.lay(1 - on, INK * 1.6); c.lay(cord, INK)
    v.add(soft(np.array([[(q, k * math.sin(t), k * math.cos(t)) for t in np.arange(8) * np.pi / 4] for q, k in zip(x, out)]), True), skin, G, fine=1.3)
    for m in ends: ribbon(v, [(m, r * .8, r * .9), (m + .15, r + .75, r * .3), (m + .2, r + .9, -r * 1.4)], [.2, .36, .4], lambda c: white(c, WHITE), G, up=(1, 0, .1), thick=.08)


def hoops(v, gun, r, at, wide=.55, tone=GOLD, edge=RED * .35):
    """Rings one by one round a bundle of barrels, so that one goes on seeing the barrels between them."""
    def skin(c): white(c, tone); c.lay(step(wide / 2 - .13, wide / 2 - .09, np.abs(c.a)), edge)
    G = along(*gun); v.round([(-wide / 2, r), (wide / 2, r)], [G @ put((x, 0, 0)) for x in at], skin, 14, w=0, fine=1.3)
def rag_pole(v, foot, high, n, lean=(-.06, 0), blow=200):
    """What has no barrel of its own in the GLA gets a whip aerial with a strip in the army's colour at its tip, and below that a white rag for each. blow: whither they stream, away from the army's colour."""
    top = V(*foot) + V(lean[0] * high, lean[1] * high, high); v.tube([foot, top + V(0, 0, .9)], .1, INK * 1.3, 4); tied(v, top + V(0, 0, .75), 2., True); g = np.random.default_rng(n + 3)
    for i in range(n):
        p = top + (V(*foot) - top) * (i * (.11 if n > 3 else .2) + .02); w = math.radians(blow + g.uniform(-50, 50)); d = V(math.cos(w), math.sin(w), 0); q = V(-d[1], d[0], 0) * .06; rows = [(.0, .42, 0), (1.5, .6, -.1), (2.8, .5, -.8)]
        v.add(solid([[p + d * a + q * k + V(0, 0, z + h * t) for k, t in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for a, h, z in rows], 0), lambda c: white(c, WHITE)); skyward(v, len(v.pieces) - 1, 1.)


# ---------------------------------------------------------------- America: cloth in the army's colour, and things from home
def tied(v, at, long=2.4, few=False):
    """A strip of cloth in the army's colour, knotted to a rail; both ends stream back. few: with a third of the faces."""
    M = put(at)
    if few: v.add(solid([[(-x * long, y + k * w, z + h) for k, h in ((1, .05), (-1, .05), (-1, -.05), (1, -.05))] for x, y, z, w in ((-.06, 0, .1, .2), (.45, .5, .3, .45), (1, .8, .1, .55))], 0), mine, M); return
    for s, l in ((1, 1.), (-1, .78)): ribbon(v, [(.1, 0, .1), (-.5 * l, s * .25, .34), (-.5 * long * l, s * .55, .2), (-.78 * long * l, s * .6, .42), (-long * l, s * .95, .16)], [.16, .34, .42, .44, .5], mine, M)
    v.round([(-.22, .1), (-.1, .32), (.12, .3), (.22, .1)], M @ put((.05, 0, .08), about('z', 90)), mine, 7)
def bags(v, places, size=(1.9, 1.15, .92)):
    """Sandbags, each as it has been thrown down."""
    a, b, c_ = V(*size) / 2; x = np.array([-1, -.8, .8, 1]) * a; k = np.array([.3, .96, .96, .3]); t = np.radians(np.arange(6) * 60.); sq = lambda q: np.sign(q) * np.abs(q) ** .62
    def skin(c): cloth(c, BURLAP); c.col = c.col * (1 - .3 * np.exp(-((np.abs(c.a) - a * .8) / .08) ** 2) + .12 * cloud(c.L, 1.4, 8, 2))[:, None]
    v.add(soft(np.stack([np.stack([0 * t + p, b * q * sq(np.cos(t)), c_ * q ** .5 * sq(np.sin(t))], -1) for p, q in zip(x, k)]), True), skin, places)
def spare_links(v, places, wide=1.42, long=1.9):
    """Spare links of a track, each with its two worn pads."""
    a, b = long / 2, wide / 2
    def skin(c): metal(LINK)(c); top = step(.5, .8, c.LN[:, 2]); c.lay(top * step(.06, -.04, np.maximum(np.abs(np.abs(c.b) - b * .5) - b * .34, np.abs(c.a) - a * .6)), rgb(164, 157, 142)); c.col = c.col * (1 - .6 * np.exp(-((np.abs(c.a) - a * .84) / .07) ** 2) * top)[:, None]
    v.add(solid([[(a, b, z), (-a, b, z), (-a, -b, z), (a, -b, z)] for z in (-.16, .22)], 0), skin, places)
def rubbed(v, path, n, deep=.5, seed=4, share=.55, lift=.035):
    """Paint worn to the metal along an edge: ragged patches, flat on the plate that looks along n, each from the edge inwards."""
    P, n, g = np.array(path, float), unit(V(*n)), np.random.default_rng(seed)
    def skin(c): c.lay(c.all, NAKED * .84); c.lay(.7 * step(.5, .68, cloud(c.P, 1.1, seed, 2)), rgb(140, 116, 88)); c.bare = c.all * .8; c.lies += .2
    for a, b in zip(P, P[1:]):
        d = b - a; long = np.linalg.norm(d); d = d / long; into = np.cross(n, d); w = long * share * g.uniform(.7, 1.2); o = g.uniform(0, max(long - w, .01)); t = np.sort(np.r_[0, g.uniform(.08, .92, 4), 1]) * w + o
        v.add([face(np.array([a + d * t[0] + n * lift, *(a + d * q + into * deep * g.uniform(.25, 1) + n * lift for q in t[1:-1]), a + d * t[-1] + n * lift])[::-1], n)], skin)

def parasol(v, foot, mid, r=3.7, hurt=False, lean=(('y', 9), ('x', -5)), folds=8):
    """A garden parasol over the commander's lid, in the army's colour and cream by turns. foot: where its pole stands; mid: the middle of its rim. Hit: one panel has burnt away and another hangs in rags."""
    M = put(mid, turned(*lean)); n = folds * 2; t = np.arange(n + 1) * 2 * np.pi / n; rib = np.arange(n + 1) % 2 == 0; q = np.array([.04, .36, .7, 1.]); gone = (3,) if hurt else ()
    net = [np.stack([r * k * np.cos(t) * np.where(rib, 1, 1 - .05 * k), r * k * np.sin(t) * np.where(rib, 1, 1 - .05 * k), 1.5 * (1 - k ** 1.7) - np.where(rib, 0, .16 * k)], -1) for k in q]; net.append(net[-1] * V(1.005, 1.005, 1) + V(0, 0, -1) * np.where(rib, .25, .5)[:, None])
    def skin(c):
        w = np.arctan2(c.b, c.a) * folds / 2 / np.pi; cream = np.floor(w) % 2 < 1; mine(c); c.lay(cream * 1., CREAM); d = np.abs((w + .5) % 1 - .5) * 2 * np.pi / folds * np.hypot(c.a, c.b); c.col = c.col * (1 - .3 * np.exp(-(d / .07) ** 2))[:, None]
        if hurt: c.col = c.col * .62; c.lay(.9 * step(.5, .3, np.abs(w - 5.5) + .5 * (cloud(c.L, .9, 5, 2) - .5)) * step(r * .45, r * .8, np.hypot(c.a, c.b)), INK)
    N = np.stack(net); whole = soft(N[:, :-1], True)[0]
    if gone: middle = whole.at[whole.tri].mean(1); way = np.floor(np.degrees(np.arctan2(middle[:, 1], middle[:, 0])) % 360 / (360 / folds)); far = np.hypot(middle[:, 0], middle[:, 1]) > r * .2; whole.tri = whole.tri[~(far & np.isin(way, gone))]
    v.add([whole], skin, M, fine=.8); top = (M @ V(0, 0, 1.5, 1))[:3]; v.tube([foot, top + unit(top - V(*foot)) * .3], .13, WOOD, 4)

def horns(v, at, span=5.9, hurt=False, turn=None):
    """The horns of a longhorn across the front, their root wound with cloth in the army's colour. span: how far each reaches. Hit: one is broken off."""
    M = put(at, turn); path = [(0, .5, 0), (-.25, .2 * span, .1), (-.2, .45 * span, .05), (.35, .7 * span, .15), (1.15, .88 * span, .6), (1.7, .97 * span, 1.35), (1.95, span, 2.)]; r = [.86, .84, .76, .62, .44, .25, .06]
    def skin(c): c.lay(c.all, IVORY); c.lay(step(.72 * span, .95 * span, np.abs(c.b) + .5 * (cloud(c.L, .8, 3, 2) - .5)), TIP); c.col = c.col * (1 - .16 * step(.3, .7, np.sin(c.b * 5.5)) * step(.5 * span, .1 * span, c.b))[:, None]; c.lies -= .6; c.spared = .85 * c.all
    horn = lambda n: soft(men.pipe(path[:n], r[:n], 6, up=(0, .01, 1), close=(False, True)), True)
    v.add(horn(7), skin, M @ FLIP if hurt else [M, M @ FLIP])
    if hurt: v.add(horn(3), skin, M)
    v.round([(-1.2, .7), (-1.1, .98), (-.3, 1.04), (.3, 1.04), (1.1, .98), (1.2, .7)], M @ put((0, 0, 0), about('z', 90)), mine, 10)

def armchair(v, M, hurt=False):
    """Somebody's armchair, in the army's colour with cream piping, as worn as it is loved. It looks along X. Hit: its back is torn open and the stuffing hangs out."""
    def skin(c):
        mine(c); c.lay(step(.16, .09, c.edge), CREAM); c.bare = c.all; c.col = c.col * (1 + .5 * step(.8, 0, c.N[:, 2]))[:, None]; c.col = c.col * (1 - .12 * step(.5, .7, cloud(c.L, .7, 6, 2)) * (c.team > .5))[:, None]
        if hurt: q = np.hypot(c.b - .3, c.c - 2.3) * (1 + .5 * (cloud(c.L, 1.2, 4, 2) - .5)); c.lay((c.a < .2) * step(.72, .6, q), INK); c.lay((c.a < .2) * step(.5, .36, q), CREAM)
    n = len(v.pieces); B = lambda x, y, z, **k: v.box(x, y, z, skin, .17, at=[M], **k)
    B((-1.5, 1.35), (-1.45, 1.45), (.25, .95)); v.box((-.75, 1.45), (-.92, .92), (.95, 1.45), CREAM, .2, at=[M], top=.06); B((-1.6, -.75), (-1.35, 1.35), (.7, 3.15), turn=turned(('y', -10)), top=.1)
    for s in (1, -1): v.box((-1.3, 1.35), (s * 1.3 - .32, s * 1.3 + .32), (.5, 1.95), skin, .2, at=[M], top=.05)
    skyward(v, n, .8)


def surfboard(v, M, long=11.5, wide=2.5):
    """Somebody's surfboard, in the army's colour with one narrow pale stripe along it, well off its middle. X of M along it, Z off its upper side."""
    a, b = long / 2, wide / 2; half = [(-a, .3), (-.8 * a, .62), (-.3 * a, .97), (.25 * a, 1), (.65 * a, .78), (.88 * a, .42), (a, .06)]; o = [(x, b * k) for x, k in half] + [(x, -b * k) for x, k in half[::-1]]
    def skin(c): mine(c); c.bare = c.all; c.lay(np.maximum(step(.16, .1, np.abs(c.b - .5)), step(.2, .1, c.edge)), CREAM * 1.1)          # a cross, or stripes that lie evenly, would be a country's flag in one army's colour or another
    v.add(solid([[(x, y, z + .05 * (x / a * 3) ** 2) for x, y in o] for z in (-.12, .12)], 0), skin, M, fine=1.1); skyward(v, len(v.pieces) - 1, .6)


def straw_hat(v, M, r=2.5):
    """A straw hat with a ribbon in the army's colour, for a machine that has no head."""
    def skin(c): q = np.hypot(c.a, c.b); c.lay(c.all, rgb(226, 198, 128)); c.col = c.col * (1 - .18 * step(.5, .7, np.sin(q * 14)))[:, None]; c.lay(band(.16, .55, c.c, .04) * step(r * .62, r * .56, q), ARMY, team=True); c.bare = c.all
    k = np.array([(1, -.12), (.97, .06), (.52, .12), (.5, .6), (.42, 1.05), (.05, 1.15)]); t = np.radians(np.arange(14) * 360 / 14); v.add(soft(np.array([[(r * a * math.cos(w), r * a * math.sin(w), r * .42 * z + .1 * math.cos(2 * w) * (a > .9)) for w in t] for a, z in k]), True), skin, M)
def wing_badge(v, places, size=1.5):
    """One pale spread wing, flat on the skin: what an American crew paints below its cockpit. Nobody's real one."""
    o = [(-1, .1), (-.55, .42), (.1, .5), (.95, .34), (.5, .2), (.7, .02), (.25, -.02), (.35, -.2), (-.1, -.2), (-.2, -.38), (-.75, -.25)]; v.add([face(np.array([(x * size, y * size, 0) for x, y in o]), V(0, 0, 1))], lambda c: white(c, CREAM), places, fine=1.3)
def stripes(v, f, rows, paint, wide=.5):
    """A tiger's stripes over both wings: each from one place to another (x, y), thickest in its middle, with a bend."""
    for s in (1, -1):
        for (a, b), (c, d) in rows: draped(v, f, [(a, s * b), (a + (c - a) * .45, s * (b + (d - b) * .45 + .35)), (c, s * d)], [.06, wide, .04], paint)
def flash(v, f, path, wide=.7, hurt=False):
    """A stroke of lightning over each wing, in the army's colour between pale edges."""
    for s in (1, -1): P = [(x, s * y) for x, y in path]; w = [.05, *[wide] * (len(P) - 2), .05]; draped(v, f, P, np.array(w) * (1.25 if hurt else 1.7), lambda c: white(c, CREAM * (.45 if hurt else 1))); draped(v, f, P, w, mine, off=.09)
def jaws(v, f, x, z, eye, size=.62):
    """A shark's mouth on both sides of a nose, from x[0] ahead to x[1], and eyes that one sees from above. z: how high its front and its corner lie."""
    for s in (1, -1):
        line = lambda q: z[0] + (z[1] - z[0]) * (q - x[0]) / (x[1] - x[0])
        def mouth_(c): c.lay(c.all, rgb(120, 24, 22)); d = (c.z - line(c.x)) / size; t = np.abs(c.x / .95 % 1 - .5) * 2; white_ = np.maximum(step(0, .1, d - .95 * t), step(0, .1, -d - .95 * (1 - t))); c.lay(white_, WHITE * 1.4); c.lay(step(.82, .92, np.abs(d)), INK); c.bare, c.spared = c.all, .8 * c.all
        draped(v, f, [(x[0], z[0]), ((x[0] + x[1]) / 2, line((x[0] + x[1]) / 2) - .12), (x[1], z[1])], [size * .6, size, size * .5], mouth_, (0, s, 0), .06, .7)
        M = f.on((eye[0], 0, eye[1]), (0, s, .9), .07); t = np.radians(np.arange(12) * 30); look = lambda c: (white(c, WHITE * 1.3), c.lay(step(.78, .86, np.hypot(c.a, c.b) / eye[2]), INK), c.lay(step(.44, .36, np.hypot(c.a - s * .2 * eye[2], c.b) / eye[2]), INK)); v.add([face(np.array([(eye[2] * math.cos(a), eye[2] * math.sin(a) * .8, 0) for a in t]), V(0, 0, 1))], look, M, fine=1.4)


# ---------------------------------------------------------------- China: red lacquer and gold
def flat_rhomb(a, b, r):
    """China's filled rhomb, clearly wider than high: how far outside it a point lies, over r. Never a star in a disc or a ring here: that is a real air force's."""
    return np.abs(a) / r + np.abs(b) / (r * .6) - 1
def medals(v, places, r=.72):
    """A gold disc with a red rhomb on a red ribbon: X of each place to the right, Y up, Z off the wall."""
    def skin(c):
        q = np.hypot(c.a, c.b + .35); ribbon_ = c.b > .25; c.lay(c.all, GOLD); c.lay(ribbon_ * step(.42, .36, np.abs(c.a)), RED); c.lay(ribbon_ * step(.14, .09, np.abs(c.a)), GOLD); c.lay(~ribbon_ * step(.1, -.06, flat_rhomb(c.a, c.b + .35, r * .68)), RED); c.col = c.col * (1 - .35 * np.exp(-((q - r * .8) / .06) ** 2) * ~ribbon_)[:, None]; c.lies -= 1; c.bare, c.spared = c.all, c.all
    t = np.radians(np.arange(10) * 36 + 108); v.add(solid([[(r * math.cos(a), r * math.sin(a) - .35, z) for a in t] for z in (0, .15)], 0), skin, places, fine=1.6); v.add(solid([[(x, y, z) for x, y in ((.45, 1.2), (-.45, 1.2), (-.3, .2), (.3, .2))] for z in (0, .1)], 0), skin, places, fine=1.6)
def gold_ring(v, M, r, wide=.3, high=.14):
    """A rim of gold round something whose axis is the X of M."""
    def skin(c): c.lay(c.all, GOLD); c.bare, c.spared = c.all, c.all; c.lies -= 1
    v.round([(-high, r), (high, r), (high + .02, r - wide)], M, skin, 18, w=0)
def flower(v, M, r=2.2, hurt=False):
    """The large flower of red silk that China hangs on whoever has earned it, man, tractor or engine. Z of M out of its middle. Its petals have an edge of gold, or one would not find it in a red army. Hit: half of it is singed."""
    def skin(c):
        q = np.hypot(c.a, c.b); c.lay(c.all, RED * 1.35); c.lay(.6 * step(.55, .05, q / r) + .5 * step(.45, .1, (q / r * 3) % 1), RED * .55); c.lay(.5 * step(.7, .98, (q / r * 3) % 1), rgb(240, 92, 72)); c.lay(step(.81, .87, q / c.reach), GOLD * 1.35); c.lies -= .8; c.bare, c.spared = c.all, .6 * c.all
        if hurt: c.lay(.9 * step(-.3, .7, (c.b - c.a * .4) / r + 1.4 * (cloud(c.L, .7, 9, 2) - .5)), SOOT)
    for k, n, high, turn in ((1, 8, 0, 0), (.72, 7, .42, 20), (.44, 5, .8, 5)):
        t = np.arange(n * 2) * np.pi / n; tip = np.arange(n * 2) % 2; rows = [(.12, .1, .1), (.62, .36, .08), (1., .08, -.22)]
        v.add(soft(np.stack([np.stack([r * k * q * (1 - .13 * tip * (q > .6)) * np.cos(t), r * k * q * (1 - .13 * tip * (q > .6)) * np.sin(t), high * r * .5 + r * k * (h + d * tip)], -1) for q, h, d in rows]), True), lambda c, k=k: (setattr(c, 'reach', r * k), skin(c)), M @ put(turn=about('z', turn)))
    v.round([(0, r * .27), (r * .08, r * .22), (r * .12, 0)], M @ put((0, 0, r * .6), UP), lambda c: (c.lay(c.all, GOLD), np.subtract(c.lies, 1, out=c.lies)), 8)
def silk(c): mine(c); c.bare = c.all; c.col = c.col * (1 + .25 * step(.8, 0, c.N[:, 2]))[:, None]; c.spared = .7 * c.all


def body(v):
    """The part that has most of its faces, whatever the game calls it: whole and hit it may have two names."""
    n = {}; [n.__setitem__(p.part, n.get(p.part, 0) + len(sh.tri) * len(p.places)) for p in v.pieces if isinstance(p.part, str) and not p.part.startswith('HOUSECOLOR') for sh in p.sheets]; return max(n, key=n.get)
class Feel:
    """Where the surface of these parts is, for what has to lie on it: `at(from, way)`: the outermost place on a straight line through `from` along `way`."""
    def __init__(s, v, *parts): s.T = np.concatenate([(sh.at @ M[:3, :3].T + M[:3, 3])[sh.tri] for p in v.pieces if p.part in parts and not tags(p) for sh in p.sheets for M in p.places])
    def at(s, o, way):
        o, d = V(*o), unit(V(*way)); a, e, f = s.T[:, 0], s.T[:, 1] - s.T[:, 0], s.T[:, 2] - s.T[:, 0]; h = np.cross(d, f); k = (e * h).sum(1)
        with np.errstate(all='ignore'): q = o - a; u = (q * h).sum(1) / k; g = np.cross(q, e); w = (g @ d) / k; t = (f * g).sum(1) / k
        on = (np.abs(k) > 1e-9) & (u > -1e-4) & (w > -1e-4) & (u + w < 1.0001) & (t > 0); i = np.nonzero(on)[0]
        if not len(i): return None
        i = i[t[i].argmax()]; n = unit(np.cross(e[i], f[i])); return o + d * t[i], n * np.sign(n @ d)
    def on(s, o, way, off=.03): p, n = s.at(o, way); x = unit(np.cross((0, 0, 1), n)) if abs(n[2]) < .98 else V(0, -1, 0); return put(p + n * off, np.stack([x, np.cross(n, x), n], 1))          # X to the right as one looks at it, Y up, Z off it
def draped(v, f, path, wide, paint, way=(0, 0, 1), off=.05, each=.9, **k):
    """A band that lies on the surface under it, as it is seen along `way`. path: places (x, y) from above, (x, z) from a side; wide: half its width, one number or one for each place."""
    side = abs(way[2]) < .9; P = np.array(path, float); w = np.broadcast_to(wide, len(P)).astype(float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = np.unique(np.r_[t, np.linspace(0, t[-1], max(2, round(t[-1] / each) + 1))]); Q = np.stack([np.interp(n, t, P[:, i]) for i in (0, 1)], 1); w = np.interp(n, t, w)
    d = unit(np.gradient(Q, axis=0)); q = np.c_[-d[:, 1], d[:, 0]]; d_ = unit(V(*way)); rows = []; last = None
    for p, m, h in zip(Q, q, w):
        row = []
        for s in (-1, 0, 1): a, b = p + m * h * s; hit = f.at((a, 0, b) if side else (a, b, 0), way); last = hit[0] if hit else last if last is None else V(a, last[1], b) if side else V(a, b, last[2]); row.append(last)
        rows.append(row)
    rows = [r for r in rows if all(c is not None for c in r)]; N = np.array(rows) + d_ * off; m = men.normals(N, False); v.add([grid(N, m * np.sign((m @ d_).sum()))], paint, **k)
def wrapped(v, f, xs, axis, paint, off=.07, cols=14, **k):
    """A skin round what is long and lies along X, at these places along it. axis: y and z of its middle, or a function of x."""
    a = np.radians(np.linspace(0, 360, cols, endpoint=False)); rows = []
    for x in xs:
        y, z = axis(x) if callable(axis) else axis; row = [(f.at((x, y, z), (0, math.cos(t), math.sin(t))), V(0, math.cos(t), math.sin(t))) for t in a]; near = np.median([np.linalg.norm(h[0][1:] - V(y, z)) for h, _ in row if h] or [1]); rows.append([(h[0] if h and np.linalg.norm(h[0][1:] - V(y, z)) < near * 1.9 else V(x, y, z) + d * near) + d * off for h, d in row])
    v.add(soft(np.array(rows), True), paint, **k)
def ring_paint(xs, wide, base, tone, edge):
    """Rings at these places along X on a pale coat, dark ones, as `sleeve` has them."""
    return lambda c: (white(c, tone), c.lay(step(wide / 2 + .04, wide / 2 - .04, np.min([np.abs(c.x - x) for x in xs], 0)), edge))
def ringed(v, f, axis, xs, wide, tone=GOLD, edge=RED * .35):
    """Marks round a barrel or the boom of a helicopter that is no straight tube: each ring by itself, pale with a dark edge."""
    for x in xs: wrapped(v, f, (x - wide / 2, x + wide / 2), axis, lambda c, x=x: (white(c, tone), c.lay(step(wide / 2 - .2, wide / 2 - .14, np.abs(c.x - x)), edge)), .1, 12)
def bars(v, f, x, y, n, tone=WHITE, ground=INK):
    """Marks for jets and launchers: bars across its back, side by side between x[0] and x[1], on a field of their own. y: half their length, and the middle."""
    (a, b), (h, mid) = x, y; pitch = 1.25 if n < 6 else (b - a) / 6.4; long = pitch * n + .35; a = (a + b - long) / 2
    def skin(c): white(c, ground); d = np.abs((c.x - a - .175) / pitch % 1 - .5) * pitch; c.lay(step(pitch * .32, pitch * .32 - .08, d) * step(h - .2, h - .3, np.abs(c.y - mid)), tone)
    draped(v, f, [(a, mid), (a + long, mid)], h, skin)
def sash(v, feel, mid, z, turns, paint=None, off=.14):
    """A band of silk round a turret, in the army's colour between two edges of gold, as high as z[0] to z[1]. turns: at which angles round `mid` it touches."""
    lo, hi = z; rows = []; at = lambda t, h: feel.at((*mid, h), (math.cos(math.radians(t)), math.sin(math.radians(t)), 0)); runs = [[]]
    for t in turns: runs = [*runs[:-1], runs[-1] + [t]] if at(t, lo) and at(t, hi) else [*runs, []]          # a wall that a shell has torn open carries it as far as it stands
    for h, o in ((lo, off), (hi - .1, off + .02), (hi, -.05)): far = [at(t, h)[0] for t in max(runs, key=len)]; rows.append([p + unit(p - V(*mid, h)) * o for p in far])
    wide = min(.42, (hi - lo) * .3)
    def skin(c): silk(c); c.lay(step(wide, wide - .06, np.minimum(np.abs(c.c - lo), np.abs(c.c - hi))), GOLD * 1.25)
    v.add(soft(np.array(rows)), paint or skin)
def bow(v, B):
    """The sash tied behind: two loops, two ends, a knot of gold. Y of B up, Z off the wall."""
    for s in (1, -1): ribbon(v, [(0, 0, .1), (s * 1., .5, .5), (s * 2., .62, .45), (s * 2.35, .1, .2), (s * 1.8, -.4, .15), (0, -.05, .1)], [.3, .62, .8, .7, .5, .3], silk, B, up=(0, .3, 1)); ribbon(v, [(0, 0, .2), (s * .7, -.8, .4), (s * 1.1, -1.9, .5), (s * 1.5, -2.7, .7)], [.3, .45, .5, .55], silk, B, up=(0, .2, 1))
    v.round([(-.3, .1), (-.2, .42), (.2, .42), (.3, .1)], B @ put((0, 0, .25)), lambda c: c.lay(c.all, GOLD), 8)


# ---------------------------------------------------------------- the GLA: brass, chains and booty
def chain(v, path, r=.38, tone=CHAIN):
    """A heavy chain, one link flat and the next upright."""
    P = stepped(path, r * 1.9); n = len(P); k = np.arange(n) % 2
    def skin(c): metal(tone)(c); c.lay(.5 * step(.5, .66, cloud(c.P, 1.2, 12, 2)), rgb(128, 90, 58)); c.lies -= 1; c.spared = .5 * c.all
    v.add(soft(men.pipe(P, [(r * (1.15 if q else .42), r * (.42 if q else 1.15)) for q in k], 4, up=(.01, .02, 1), close=(True, True), turn=45), True), skin, fine=.9)
def garland(v, plan, low, high, long, skip=(), r=.6, off=.05, rise=0.):
    """Large brass shells that stand side by side round the walls of a turret (a `stack`: its plan, and its two levels), held by two wires. skip: sides that stay free, such as the one with the gun. rise: how far they stand up over the middle of the wall, so that their tips are a crown."""
    def skin(c):
        t = np.abs(c.a / (2 * r) % 1 - .5) * 2; y = c.b / long + .5; c.lay(c.all, BRASS); c.lay(step(.62, .66, y), COPPER * 1.25); c.col = c.col * (1.12 + .5 * np.exp(-((t - .25) / .25) ** 2) - .7 * step(.72, .98, t) - .3 * np.exp(-((y - .63) / .03) ** 2))[:, None]
        c.lay(.7 * step(.03, .015, np.abs(y - .3)), INK * 2)
        c.bare, c.spared = c.all, .7 * c.all; c.lies -= 1
    for i in range(len(plan)):
        if i in skip: continue
        M = against(plan, i, low, high) @ put((0, rise, 0)); wide = math.dist(plan[i], plan[(i + 1) % len(plan)]) - .5 * (low[1] + high[1]); n = max(1, round(wide / (2 * r))); k = wide / (2 * r * n); x = (np.arange(2 * n + 1) * r - n * r) * k; out = np.arange(2 * n + 1) % 2
        row = lambda y, d, o: np.stack([x * d, 0 * x + y, off + o * out], -1); at = np.array([row(-long / 2, 1, r * 1.5), row(long * .18, .98, r * 1.5), row(long / 2, .94, r * .5)]); v.add([grid(at, men.normals(at, False) * np.sign(men.normals(at, False)[:, :, 2:].sum()))], skin, M, fine=1.1)
def fins(v, M, hurt=False, high=4.1, apart=.75, lean=30, sides=(1, -1)):
    """The two fins of an American jet, welded on as it wore them: leaning apart, so that from wherever one looks one of them shows its face. X of M ahead along their roots, Z up. Hit: one is shot off halfway."""
    whole, short = [(1.9, 0), (-.6, high), (-2.4, high), (-2.8, high * .82), (-2.3, .3), (-.5, .42)], [(1.9, 0), (.75, high * .46), (0, high * .4), (-.6, high * .62), (-1.3, high * .44), (-2.5, high * .52), (-2.3, .3), (-.5, .42)]
    def skin(c):
        metal(JET, 5)(c); c.col = c.col * (1 + .5 * step(.75, .1, c.N[:, 2]))[:, None]; c.col = c.col * (1 - .5 * np.exp(-((c.a - (-1.1 - .24 * c.c)) / .07) ** 2))[:, None]; c.lay(step(high - .8, high - .74, c.c), INK * 3)
        d = c.a + .95 + .5 * (c.c - high * .45); c.lay(band(high * .38, high * .55, c.c, .03) * step(.16, .24, np.abs(d)), CREAM * 1.2); c.lay(.8 * step(.75, .2, c.c + .7 * (cloud(c.L, .9, 7, 2) - .5)), rgb(128, 88, 58)); c.lay(step(.3, .2, c.c) * step(.4, .55, cloud(c.L, 1.6, 3, 1)), BEAD); c.bare, c.spared = c.all, .5 * c.all
    n = len(v.pieces)
    for s in sides: v.add(solid([[(x, y, z) for x, z in (short if hurt and s < 0 else whole)] for y in (-.15, .15)], 0), skin, M @ put((0, s * apart, 0), about('x', -s * lean)), fine=1.1)
    skyward(v, n, 1.3)
def shell_rows(v, rows, long=2.6, r=.58, few=False):
    """Large brass shells side by side from a to b of each of these rows, all equally long, standing, seen from both sides. few: their inner side is one flat face that is painted so."""
    wide = math.dist(*rows[0]); n = max(2, round(wide / (2 * r))); k = wide / (2 * n); x = np.arange(2 * n + 1) * k; out = np.arange(2 * n + 1) % 2
    def skin(c):
        t = np.abs(c.a / (2 * k) % 1 - .5) * 2; y = c.c / long; white(c, BRASS); c.lay(step(.7, .74, y), COPPER * 1.6); c.col = c.col * (1 + .4 * np.exp(-((t - .25) / .25) ** 2) - .7 * step(.74, .98, t) - .3 * np.exp(-((y - .71) / .03) ** 2))[:, None]; c.lay(.7 * step(.03, .015, np.abs(y - .3)), INK * 2)
    P = np.array([np.stack([x, .1 + o * out, 0 * x + z], -1) for o, z in ((r * .9, 0), (r * .9, long * .7), (0, long))]); m = men.normals(P, False)
    out_ = lambda a, b: (along(a, b), along(b, a))[:: 1 if a[1] + b[1] > 0 else -1]          # first the one that looks away from the vehicle
    v.add([grid(P, m * np.sign(m[:, :, 1].sum()))], skin, [M for a, b in rows for M in out_(a, b)[:1 if few else 2]], fine=1.1); skyward(v, len(v.pieces) - 1, .9)
    if few: Q = np.array([[(0, .05, z), (wide, .05, z)] for z in (0, long)]); v.add([grid(Q, np.broadcast_to(V(0, 1., 0), Q.shape))], skin, [out_(a, b)[1] for a, b in rows], fine=.8); skyward(v, len(v.pieces) - 1, .9)
def hung(v, rail, sag=1.1, r=.38, bows=2, few=False):
    """A chain in bows along the outside of a bed, its ends bound with the army's cloth. rail: from where to where."""
    a, b = V(*rail[0]), V(*rail[1]); chain(v, bow_of([a + (b - a) * t for t in np.linspace(0, 1, bows + 1)], (0, .12 * np.sign(a[1]), -sag), 6), r); [tied(v, p, 2.4 + .6 * few, few) for p in rail]

def dish(v, M, r=1.4, few=False):
    """A road wheel of an American tank, pale and round, bolted on."""
    def skin(c): q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) * 3 / np.pi; c.lay(c.all, rgb(244, 238, 218)); c.lay(step(r * .7, r * .74, q), RUBBER); holes = np.hypot(q - r * .46, ((turn + .5) % 1 - .5) * np.pi / 3 * q); c.lay(step(r * .14, r * .08, holes), DARK); c.col = c.col * (1 - .4 * np.exp(-((q - r * .72) / .06) ** 2))[:, None]
    if few: t = np.radians(np.arange(10) * 36); v.add(solid([[(.0 + z, r * math.cos(a), r * math.sin(a)) for a in t] for z in (0, .4)], 0)[::2], skin, M @ put(turn=UP)); return
    v.round([(0, r), (.45, r), (.5, r * .74), (.28, r * .66), (.28, 0)], M @ put(turn=UP), skin, 14, w=0)


# ---------------------------------------------------------------- who has what
def crusader(v, hurt):
    from vehicles.crusader import LEVELS, PLAN
    L, gun = v.leans, v.leans['gun']; turret = lambda: v.on('TURRET', turns=True, lean=L['turret']); hull = lambda: v.on('CHASSIS', lean=L['hull'])
    turret()
    with choice(v, VETERAN): tied(v, (-9.3, 3.1, 8.05))
    with choice(v, ELITE):
        roof = about_roof(PLAN, LEVELS); rubbed(v, [roof[i % len(roof)] for i in (12, 13, 14)], (0, 0, 1), .8); rubbed(v, [roof[i] for i in (1, 2, 3)], (0, 0, 1), .7, 9); rubbed(v, [roof[i] for i in (8, 9, 10, 11)], (0, 0, 1), .8, 14)
        hull(); g = np.random.default_rng(5); row = lambda n, x, z, tilt: [put((x + g.uniform(-.07, .07), (i - (n - 1) / 2) * 1.9 + g.uniform(-.08, .08), z), turned(('x', g.uniform(-5, 5)), ('z', 90 + g.uniform(-9, 9)), ('y', tilt))) for i in range(n)]
        bags(v, row(5, 9.2, 6.05, 12) + row(4, 8.85, 6.72, 5)); spare_links(v, [put((12.8, (i - 2.5) * 1.5, 4.62), turned(('x', 0), ('y', 52), ('z', (-2, 1, 0, 2, -1, 1)[i]))) for i in range(5 if hurt else 6)])
    turret()
    with choice(v, heroic(1, 3)): parasol(v, (-5.9, -3.3, 10.5), (-3.6, -3.2, 12.5), 3.7, hurt)
    with choice(v, heroic(2, 3)): horns(v, (6.7, 0, 10.45), 5.9, hurt)
    with choice(v, heroic(3, 3)): armchair(v, put((3.1, 3.3, 9.6), about('z', 52)) @ np.diag([1.36, 1.36, 1.36, 1]), hurt)
    v.on('BARREL01', turns=True)
    with choice(v, shot(1)): sleeve(v, gun, 13.3, 16.1, (.63, .61), [14.7], 1.)
    with choice(v, shot(2)): sleeve(v, gun, 13.1, 17.4, (.63, .6), [13.85, 15.25, 16.65], .7)
    with choice(v, shot(3)): sleeve(v, gun, 13.1, 17.4, (.63, .6), [13.85, 15.25, 16.65], .7); sleeve(v, gun, 5.1, 9.4, (.68, .67), [5.85, 7.25, 8.65], .7)
    return v
def about_roof(plan, levels): o = np.c_[np.array(plan, float), np.zeros(len(plan))]; return inset(o, unit(area(o)), levels[-1][1], False) + V(0, 0, levels[-1][0])

def battlemaster(v, hurt, nuclear=False):
    from vehicles.battlemaster import MUZZLE, ROOF, high, outline
    T = v.leans['turret']; turret = lambda: v.on('TURRET01', turns=True, lean=T); mid = V(1.7, 0)
    def wall(turn, z, off=0.):
        """A place on the turret at this angle and height: X to the right as one looks at it, Y up along the wall, Z off it."""
        def at(a, z): k = np.interp(z, *zip(*((h, k) for k, h in ROOF[2:]))); return np.r_[(outline(np.array([a]))[0] - mid) * k + mid, z]
        a = math.radians(turn); p = at(a, z); x = unit(at(a + .02, z) - at(a - .02, z)); y = unit(at(a, z + .1) - at(a, z - .1)); n = unit(np.cross(x, y)); return put(p + n * off, np.stack([unit(np.cross(y, n)), y, n], 1))
    turret()
    with choice(v, VETERAN): medals(v, [wall(s * 33, 9.72, .03) for s in (1, -1)])
    with choice(v, ELITE):
        medals(v, [wall(s * a, 9.72, .03) for s in (1, -1) for a in (47, 60)]); gold_ring(v, put((2.1, 2.6, 11.6), UP), 2.06); v.on('CHASSIS', lean=v.leans['hull'])
        def gilt(c): c.lay(c.all, GOLD); c.lay(step(.16, .1, np.abs(np.abs(c.y) - 6.7)), RED); c.bare, c.spared = c.all, .7 * c.all
        corner = [(12.9, 4.72), (13.15, 4.42), (13.47, 3.5), (13.36, 3.5), (13.05, 4.35), (12.82, 4.64)]
        for s in (1,) if hurt else (1, -1): v.hull(corner, (5.12, 8.28), gilt, 0, at=None if s > 0 else FLIP)
    turret()
    with choice(v, heroic(1, 1)):
        n = len(v.pieces); t = np.radians(np.linspace(20, 250 if hurt else 340, 19 if hurt else 27)); rows = [[wall(math.degrees(a), z, off)[:3, 3] for a in t] for z, off in ((8.1, .16), (9.15, .18), (9.3, .05))]
        def sash(c): silk(c); c.lay(step(.42, .36, np.minimum(np.abs(c.c - 8.05), np.abs(c.c - 9.3))), GOLD * 1.25)
        v.add(soft(np.array(rows)), sash)
        for s in (1, -1): ribbon(v, [(7.4, s * .9, 10.7), (7.9, s * 2.2, 10.2), (7.9, s * 3.2, 9.35), (7.6, s * 4.1, 8.5)], [.4, .7, .75, .8], lambda c: (silk(c), c.lay(step(-.1, .1, np.abs(c.y) - 3.75), GOLD * 1.2)), up=(1, 0, .6), thick=.07)
        flower(v, put((7.25, 0, 10.75), about('y', 32)), 2.25, hurt)
        if not hurt and not nuclear:                                     # behind, the sash is tied in a bow; where the reactor stands there is no room
            bow(v, wall(180, 8.75, .35))
        skyward(v, n, .7)
    v.on('BARREL01', turns=True); gun = ((7.4, 0, 9), MUZZLE); gold = lambda *a: sleeve(v, gun, *a, GOLD, RED * .35)          # gold, since red would melt into the sleeve of a red army
    if nuclear: marks = [(2.9, 5.5, (.78, .74), [4.2], 1.)], [(2.7, 5.6, (.78, .74), [3.2, 4.15, 5.1], .45)], [(2.7, 5.6, (.78, .74), [3.1, 3.8, 4.5, 5.2], .36)]          # his own white rings stay free
    else: marks = [(12.6, 15.4, (.57, .54), [14.], 1.)], [(11.9, 16.2, (.58, .53), [12.65, 14.05, 15.45], .7)], [(11.9, 16.2, (.58, .53), [12.65, 14.05, 15.45], .7), (2.6, 6.4, (.76, .69), [3.2, 4.5, 5.8], .62)]
    for i, rows in enumerate(marks, 1):
        with choice(v, shot(i)): [gold(*q) for q in rows]
    return v

def scorpion(v, hurt):
    from vehicles.scorpion import BOX, CABIN, LARGE, ROOT, ROOT2, SMALL, WALLS, WALLS2, bow
    T = v.leans['turret']; over = lambda x, y, h=.5: (bow(x, y) @ V(0, 0, h, 1))[:3]; v.on('CHASSIS')
    with choice(v, VETERAN): chain(v, bow_of([over(5.6, 5.3), over(6.3, 0), over(5.6, -5.3)], (1.7, 0, -.34))); [tied(v, (5.5, y, 7.75), 2.6) for y in (5.6, -6.2)]          # its ends are bound with the army's cloth
    with choice(v, ELITE):
        chain(v, bow_of([over(8.3, 5.2), over(8.9, 0), over(8.3, -5.2)], (1.5, 0, -.72))); chain(v, bow_of([(12.4, 5.4, 4.9), (12.45, 0, 4.75), (12.4, -5.4, 4.9)], (.5, 0, -.9)))
        def plate_(c): c.lay(c.all, rgb(196, 188, 164)); c.lay(.5 * step(.5, .64, cloud(c.P, .5, 7, 2)), rgb(222, 214, 190)); c.col = c.col * (1 + .6 * step(.8, 0, c.N[:, 2]))[:, None]; chevron(c, 2.72, 5.7, 3.2, 2.3, .85); c.lay(.5 * np.exp(-(c.edge / .2) ** 2), rgb(104, 78, 54)); c.spared = .4 * c.all
        v.hull([(.45, 6.4), (.45, 3.2), (.9, 2.7), (4.5, 2.7), (5., 3.2), (5., 6.4)], (8.3, 8.42), plate_, 0, at=FLIP if hurt else [put(), FLIP])
        for s in (-1,) if hurt else (1, -1): bead(v, [(.45, s * 8.3, 6.42), (5., s * 8.3, 6.42)], .14, 4, .9)
        dish(v, against(BOX, 1, *CABIN) @ put((0, -.1, .1)), 1.2)
    for sets, part, plan, walls, back in (('small', 'TURRET01', SMALL, WALLS, 4), ('large', 'TURRETUP01', LARGE, WALLS2, 5)):
        v.on(part, turns=True, lean=T, set=sets); x = against(plan, back, *walls)[0, 3]
        with choice(v, heroic(1, 2)): fins(v, put((x - .6, .1, walls[1][0] - .75)), hurt)
        with choice(v, heroic(2, 2)): garland(v, plan, *walls, walls[1][0] - walls[0][0] + .9, skip=(0, *((2,) if hurt else ())), r=.85, rise=.75)
    for sets, part, gun, r, ways in (('small', 'BARREL01', (ROOT, (12.5, .1, 11.6)), .55, ([4.9], [4.2, 5.7, 7.3], [4., 5.1, 6.2, 7.3, 8.4, 9.5])), ('large', 'BARREL02', (ROOT2, (14.7, .1, 11.9)), .78, ([6.2], [4.6, 6.1, 7.6], [4.3, 5.2, 6.1, 7., 7.9]))):
        v.on(part, turns=True, lean=T, set=sets)
        for i, at in enumerate(ways, 1):
            with choice(v, shot(i)):
                wide = (1.9, 1.05, .84)[i - 1]
                for group in ([at] if i == 3 else [[x] for x in at]): rags(v, gun, group[0] - wide / 2 - .03, group[-1] + wide / 2 + .03, r, group, wide, group if i < 3 and group[0] == at[len(at) // 2] else ())
    return v

def humvee(v, hurt):
    G = ('TURRET', 'TURRETUP01'); gun = ((1.6, 0, 12.85), (8.7, 0, 12.85)); v.on('CHASSIS'); f = Feel(v, 'CHASSIS', 'HOUSECOLOR01'); rest = lambda x, y, turn: put(f.at((x, y, 0), (0, 0, 1))[0] + V(0, 0, .42), turned(('z', turn), ('y', 4)))
    with choice(v, VETERAN), v.aerial(): tied(v, (-10.75, 5.4, 10.4) if hurt else (-10.2, 6.05, 12.6), 1.7)
    with choice(v, ELITE): bags(v, [rest(12.3, y, 90 + t) for y, t in ((2.6, 5), (.75, -4), (-1.1, 3), (-2.95, -6))] + [rest(x, y, t) for x, y, t in ((11.9, 5.3, 8), (9.9, 5.35, -5), (11.9, -5.3, -7), (9.9, -5.35, 4))])
    with choice(v, heroic(1, 2)): horns(v, (13.5, 0, 7.9), 6.4, hurt)
    with choice(v, heroic(2, 2)): surfboard(v, put((-.4, 6.5, 10.75), turned(('x', -38), ('y', -2))))
    v.on(G, turns=True)
    with choice(v, shot(1)): sleeve(v, gun, 1.8, 4.2, (.42, .4), [3.], .8, cols=9)
    with choice(v, shot(2)): sleeve(v, gun, 1.2, 4.8, (.42, .4), [1.8, 3., 4.2], .55, cols=9)
    with choice(v, shot(3)): sleeve(v, gun, 1., 4.95, (.42, .4), [1.35, 2., 2.65, 3.3, 3.95, 4.6], .33, cols=9)
    return v

def paladin(v, hurt):
    X = -1.1 if hurt else 0; gun = ((5.5, 0, 9.3), (31.7, 0, 10.9)); at = put((X, 0, 0)); g = np.random.default_rng(5); v.on('TURRET01', turns=True, lean=at)
    with choice(v, VETERAN): tied(v, (-12.9, 6.3, 9.6), 2.8)
    with choice(v, ELITE):
        v.on('CHASSIS', lean=at); bags(v, [put((x + g.uniform(-.08, .08), y, 6.5), turned(('z', 90 + g.uniform(-9, 9)))) for x, ys in ((10.9, (-3.8, -1.9, 0, 1.9, 3.8)), (9.5, (-2.9, -.9, 1., 2.9))) for y in ys]); spare_links(v, [put((12.1, (i - 2.5) * 1.55, 5.2), turned(('y', 62), ('z', (-2, 1, 0, 2, -1, 1)[i]))) for i in range(6)])
    v.on('TURRET01', turns=True, lean=at)
    with choice(v, heroic(1, 3)): parasol(v, (-.6, -6., 10.9), (1.2, -3.9, 13.6), 3.9, hurt)
    with choice(v, heroic(2, 3)): horns(v, (7.3, 0, 11.75), 6.4, hurt)
    with choice(v, heroic(3, 3)): armchair(v, put((.9, 4., 11.1), about('z', 52)) @ np.diag([1.4, 1.4, 1.4, 1]), hurt)
    v.on('BARREL01', turns=True, lean=at)
    with choice(v, shot(1)): sleeve(v, gun, 14.4, 17.6, (.92, .88), [16.], 1.2)
    with choice(v, shot(2)): sleeve(v, gun, 13.3, 18.7, (.94, .87), [14.2, 16., 17.8], .9)
    with choice(v, shot(3)): sleeve(v, gun, 12.4, 19.1, (.95, .86), [12.95, 14.05, 15.15, 16.25, 17.35, 18.45], .55)
    return v

def gattling(v, hurt):
    from vehicles.gattling import AXIS
    L = v.leans['hull']; mid = (-5.8, .1); f = Feel(v, 'TURRET01'); round_ = list(range(96, 265, 12)); v.lean = np.eye(4); M = lambda x, s: (np.eye(4) if L is None else L) @ put((x, s * 4.35, 8.33), turned(('z', -90)))
    v.on('CHASSIS')
    with choice(v, VETERAN): medals(v, [M(6.3, s) for s in (1, -1)], .9)
    with choice(v, ELITE): medals(v, [M(x, s) for x in (4.1, 1.9) for s in (1, -1)], .9); v.on('TURRET01', turns=True); sash(v, f, mid, (13.1, 13.65), round_, lambda c: (c.lay(c.all, GOLD * 1.2), setattr(c, 'bare', c.all)))
    with choice(v, heroic(1, 1)): n = len(v.pieces); sash(v, f, mid, (11.9, 13.1), round_); hurt or bow(v, f.on((*mid, 12.5), (-1, 0, 0), .24)); skyward(v, n, .7); v.on('TURRETEL01', turns=True); flower(v, put((-3.2, AXIS[0], 19.6), turned(('y', -8))), 2.2, hurt); [ribbon(v, [(-3.5, AXIS[0] + s * .8, 19.75), (-3.7, AXIS[0] + s * 2.3, 19.65), (-3.9, AXIS[0] + s * 2.9, 18.6), (-4.1, AXIS[0] + s * 3.3, 17.4)], [.4, .7, .8, .85], silk, up=(1, 0, .6), thick=.07) for s in (1, -1)]
    v.on('BARREL01', turns=True); gun = ((0, *AXIS), (10.5, *AXIS))
    for i, at in enumerate(([5.1], [3.5, 5.1, 6.7], [2.8, 3.8, 4.8, 5.8, 6.8, 7.7]), 1):
        with choice(v, shot(i)): hoops(v, gun, 1.72, at, (1.1, .8, .55)[i - 1])
    return v

def bed(v, hurt, x, y, z, wall, wheels, pole=None, high=3.9, long=2.9, few=False):
    """What the GLA's lorries and Technicals earn, round their beds. x: from its tail to the cab; y, z: its rail on the left; wall: how far out its side is; wheels: where two road wheels of American tanks hang on it, (x, z). pole: where the aerial stands, if not at its tail; high, long: of the fins and the shells. few: with fewer faces, for the largest."""
    v.on('CHASSIS'); tail, cab = x; out = wall + .3
    k = dict(r=.8, few=True) if few else {}
    with choice(v, VETERAN): hung(v, ((cab - .8, out, z - .1), (tail + .9, out, z - .1)), **k)
    with choice(v, ELITE):
        if hurt: tied(v, (cab - .8, -out, z - .1), 3.4); tied(v, (cab - 2.6, -out, z - .1), 2.6)          # that side of the bed is torn off
        else: hung(v, ((cab - .8, -out, z - .1), (tail + .9, -out, z - .1)), **k)
        for s in (1, -1) if wheels else (): dish(v, onside(wheels[0], wheels[1], s * (wall + .02)), 1.05, few)
    with choice(v, heroic(1, 2)): fins(v, put((tail + 1.6, 0, z - .35)), False, high, y, 20, (1,) if hurt else (1, -1))
    with choice(v, heroic(2, 2)): shell_rows(v, [((tail + .6, s * (out + .25), z - 1.8), (cab - .4, s * (out + .25), z - 1.8)) for s in ((1,) if hurt else (1, -1))], long, .9 if few else .58, few)
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)), v.aerial(): rag_pole(v, pole or (tail + .35, y, z), 6.5, n)
    return v

def quadcannon(v, hurt): return bed(v, hurt, (-16.9, 4.6), 6.6, 6.3, 7.2, (4.05, 7.6), (17., 6.9, 5.9), 4.6, 3.8, True)          # its guns reach over the bed, and no aerial may stand in their way


# ---- China
def honours(v, f, one, more, r=1.):
    """Medals that lie on what looks up, on both sides: one from veteran on, more from elite on. one, more: places (x, y)."""
    at = lambda places: [f.on((x, s * y, 0), (0, 0, 1), .04) for x, y in places for s in (1, -1)]
    with choice(v, VETERAN): medals(v, at(one), r)
    with choice(v, ELITE): medals(v, at(more), r)
def overlord(v, hurt):
    f = Feel(v, 'CHASSIS', 'TURRET01'); v.on('CHASSIS'); honours(v, f, [(20.2, 4.9)], [(20.2, 2.9), (20.2, .95)], 1.15)
    with choice(v, ELITE): gold_ring(v, f.on((17.6, 3.5, 0), (0, 0, 1), .1) @ put(turn=UP), 1.95)
    v.on('TURRET01', turns=True)
    with choice(v, heroic(1, 1)): n = len(v.pieces); flower(v, f.on((7.6, 0, 0), (0, 0, 1), .25), 3., hurt); [draped(v, f, [(6.4, s * 1.9), (4., s * 4.3), (1.5, s * 5.6)], [.6, .85, .95], silk, off=.14) for s in (1, -1)]; sash(v, f, (-12, 0), (12.4, 13.9), list(range(112, 250, 9)), off=.16); hurt or bow(v, f.on((-12, 0, 13.1), (-1, 0, 0), .3)); skyward(v, n, .6)
    return tank_marks(v, [('BARREL01', -7.3, 12.6), ('BARREL02', 7.3, 12.6)], [19.6], [17, 19.6, 22.2], [9.2, 11.8, 14.4, 17, 19.6, 22.2], 1.2)
def emperor(v, hurt):
    f = Feel(v, 'CHASSIS01', 'HANK'); v.on('CHASSIS01'); honours(v, f, [(21., 4.9)], [(21., 2.9), (21., .95)], 1.15); v.on('HANK', turns=True)
    with choice(v, heroic(1, 1)): n = len(v.pieces); flower(v, f.on((-1.6, -.5, 0), (0, 0, 1), .25), 3., hurt); [draped(v, f, [(-8.6, s * y - .5) for y in (6.2, 8.2, 10.2, 11.8)], 1.3, lambda c: (silk(c), c.lay(step(.8, .86, np.abs(c.x + 8.6)), GOLD * 1.25)), off=.16) for s in ((1, -1) if not hurt else (-1,))]; skyward(v, n, .6)
    return tank_marks(v, [('BARREL01', 8.5, 12.3), ('BARREL02', -9.5, 12.3)], [19.6], [17, 19.6, 22.2], [9.2, 11.8, 14.4, 17, 19.6, 22.2], 1.2)
def tank_marks(v, barrels, one, three, six, wide, tone=GOLD, edge=RED * .35):
    """Rings by `ringed` round each of these barrels: (its part, y and z of its middle)."""
    for part, y, z in barrels:
        f = Feel(v, part); v.on(part, turns=True)
        for i, at in enumerate((one, three, six), 1):
            with choice(v, shot(i)): ringed(v, f, (y, z), at, wide * (1.3, 1, .9)[i - 1], tone, edge)
    return v
def dragon(v, hurt):
    f = Feel(v, 'CHASSIS', 'HOUSECOLOR01'); v.on('CHASSIS'); honours(v, f, [(2.2, 8.9)], [(4.4, 5.9), (6.6, 5.9)], .95)
    with choice(v, heroic(1, 1)): n = len(v.pieces); draped(v, f, [(-6.6, y) for y in (6.6, 4.4, 2.2, 0, -2.2, -4.4, -6.6)[2 if hurt else 0:]], 1.1, lambda c: (silk(c), c.lay(step(.66, .72, np.abs(c.x + 6.6)), GOLD * 1.25)), off=.12, each=.7); flower(v, f.on((-6.6, 0, 0), (0, 0, 1), .12) @ np.diag([1, 1, .75, 1]), 2.3, hurt); skyward(v, n, .5)
    return tank_marks(v, [('TURRETEL', .2, 13.6)], [8.4], [6.9, 8.4, 9.9], [6.6, 7.4, 8.2, 9., 9.8, 10.6], .75)
def inferno(v, hurt):
    f = Feel(v, 'CHASSIS', 'TURRET'); v.on('CHASSIS'); honours(v, f, [(10.5, 6.2)], [(8.2, 6.2), (5.9, 6.2)], .95); v.on('TURRET', turns=True)
    with choice(v, heroic(1, 1)): n = len(v.pieces); flower(v, f.on((-8.3, 4.55, 0), (0, 0, 1), .15), 2.5, hurt); draped(v, f, [(-4.2, -3.4), (-2.2, -3.8), (.4, -4.)], [.9, 1., 1.], silk, off=.12); skyward(v, n, .6)
    return tank_marks(v, [('BARREL01', 0, 12.8)], [23.9], [22.4, 23.9, 25.4], [21.8, 22.65, 23.5, 24.35, 25.2, 26.05], .8)
def nukecannon(v, hurt):
    f = Feel(v, 'CHASSIS'); v.on('CHASSIS'); honours(v, f, [(28.6, 5.)], [(28.6, 2.9), (28.6, .95)], 1.1)
    with choice(v, heroic(1, 1)): n = len(v.pieces); flower(v, f.on((26., -2.5, 0), (0, 0, 1), .15), 2.4, hurt); draped(v, f, [(25.9, -4.1), (26., -5.1), (26., -6.)], .95, lambda c: (silk(c), c.lay(step(.6, .66, np.abs(c.x - 25.97)), GOLD * 1.25)), off=.12); skyward(v, n, .5)
    return v
def mig(v, hurt, k=1.):
    parts = ('CHASSIS', 'HOUSECOLOR01'); f = Feel(v, *parts); v.on('CHASSIS'); gold = lambda c: (white(c, GOLD)); wing = lambda y: (silk, y)
    def sign(c): white(c, RED); c.lay(step(.06, -.06, flat_rhomb(c.a, c.b, .62)), GOLD * 1.5)
    def place(x, s): return f.on((x, 0, 2.9), (0, s, .55), .05)
    t = np.radians(np.arange(10) * 36); disc = lambda xs: v.add([face(np.array([(.72 * math.cos(a), .72 * math.sin(a), 0) for a in t]), V(0, 0, 1))], sign, [place(x, s) for x in xs for s in (1, -1)], fine=1.5)
    with choice(v, VETERAN): disc([8.6])
    with choice(v, ELITE): disc([7., 5.4]); wrapped(v, f, (11.1, 11.7), (0, 2.6), gold, .05)
    with choice(v, heroic(1, 1)):
        wrapped(v, f, (11.9, 13.2, 14.5, 15.8, 16.9), (0, 2.6), lambda c: (white(c, RED * 1.1), c.lay(step(.24, .18, np.min([np.abs(c.x - x) for x in (12.3, 15.)], 0)), GOLD * 1.3)), .05)
        for s in ((1, -1) if not hurt else (1,)): draped(v, f, [(-.6, s * 4.6), (-5.2, s * 4.6), (-9.6, s * 4.6)], .95, lambda c, s=s: (silk(c), c.lay(step(.58, .64, np.abs(c.y - s * 4.6)), GOLD * 1.25)))
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)): [bars(v, f, (-.5, 5.6), (.8, s * 2.1), n, GOLD, RED * .4) for s in (1, -1)]
    return v
def helix(v, hurt):
    f = Feel(v, 'CHASSIS'); v.on('CHASSIS'); honours(v, f, [(19.5, 3.6)], [(17.4, 3.6), (15.3, 3.6)], 1.2)
    with choice(v, ELITE): draped(v, f, [(13.4, y) for y in (6.4, 4.2, 2, 0, -2, -4.2, -6.4)], .4, lambda c: white(c, GOLD))
    with choice(v, heroic(1, 1)): n = len(v.pieces); flower(v, f.on((-15.4, 0, 0), (0, 0, 1), .2), 3.3, hurt); [draped(v, f, [(-15.4, s * 2.), (-15.6, s * 3.6), (-15.8, s * 5.6)], 1.25, lambda c: (silk(c), c.lay(step(.8, .86, np.abs(c.x + 15.6)), GOLD * 1.25)), off=.12, each=.7) for s in (1, -1)]; skyward(v, n, .5)          # on its back, behind the shaft: its nose lies in the shade of its roof
    boom = lambda x: (0, 10.6 + (-24 - x) * .1)
    for i, at in enumerate(([-27.5], [-30.3, -27.5, -24.7], [-31.7, -30., -28.3, -26.6, -24.9, -23.2]), 1):
        with choice(v, shot(i)): ringed(v, f, boom, at, (1.9, 1.5, 1.)[i - 1])
    return v


# ---- the GLA
def marauder(v, hurt):
    f = Feel(v, 'CHASSIS', 'HOUSECOLOR01'); v.on('CHASSIS'); up = lambda x, y, h=.5: f.at((x, y, 0), (0, 0, 1))[0] + V(0, 0, h)
    with choice(v, VETERAN): chain(v, bow_of([up(12.4, 5.4), up(13., 0), up(12.4, -5.4)], (1.2, 0, -.5)), .5); [tied(v, up(12.2, s * 5.6), 3.6, True) for s in (1, -1)]
    with choice(v, ELITE): chain(v, bow_of([up(10.4, 5.4), up(11., 0), up(10.4, -5.4)], (1., 0, -.3)), .5); [dish(v, f.on((-8.9, s * 3.4, 0), (0, 0, 1), .05), 1.4, True) for s in (1, -1)]
    for part, x, row, z in (('TURRET', 2.4, (4.2, 9.2), 8.6), ('TURRETUP01', .2, (2., 9.2), 8.8), ('TURRETUP02', -7.2, (-3.6, 6.), 8.9)):
        g = Feel(v, part); v.on(part, turns=True); m = sum(row) / 2; out = lambda s: abs(g.at((m, 0, z + .8), (0, s, 0))[0][1]) + .1
        with choice(v, heroic(1, 2)): fins(v, put((x + 1.9, 0, g.at((x + 1.2, .9, 0), (0, 0, 1))[0][2] - .5)), hurt, 4.4, .9)
        with choice(v, heroic(2, 2)): shell_rows(v, [((row[0], s * out(s), z), (row[1], s * out(s), z)) for s in ((1,) if hurt else (1, -1))], 3.1, .8, True)
    for part, y, z, a, b, r in (('BARREL01', .05, 9.85, 18., 26.6, .55), ('BARRELUP0101', .31, 9.6, 21.5, 31.5, .82), ('BARRELUP0201', -3.58, 8.8, 20.5, 29.8, .8), ('BARRELUP0202', 3.47, 8.8, 20.5, 29.8, .8)):
        v.on(part, turns=True); long = b - a; gun = ((a, y, z), (b, y, z))
        for i, n in enumerate((1, 3, 6), 1):
            wide = (2., 1.25, .95)[i - 1]; at = [long * (j + .5) / n for j in range(n)]
            with choice(v, shot(i)): [rags(v, gun, x0 - wide / 2, x0 + wide / 2, r, [x0], wide, (x0,) if n < 4 and j == n // 2 else ()) for j, x0 in enumerate(at)] if n < 6 else rags(v, gun, at[0] - wide / 2, at[-1] + wide / 2, r, at, wide)
    return v
def rocketbuggy(v, hurt):
    f = Feel(v, 'CHASSIS', 'HOUSECOLOR01'); v.on('CHASSIS')
    with choice(v, VETERAN): chain(v, bow_of([(9.6, 3.2, 5.6), (10.2, 0, 5.5), (9.6, -3.2, 5.6)], (.5, 0, -1.)), .3); [tied(v, (9.3, s * 3.3, 5.7), 2.4) for s in (1, -1)]
    with choice(v, ELITE): [dish(v, onside(-.4, 5.2, s * 4.3), 1.) for s in (1, -1)]
    with choice(v, heroic(1, 2)): horns(v, (9.7, 0, 6.9), 4.9, hurt)
    with choice(v, heroic(2, 2)): shell_rows(v, [((-2.6, s * 4.5, 5.2), (4., s * 4.3, 5.2)) for s in ((1,) if hurt else (1, -1))], 3.)
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)), v.aerial(): rag_pole(v, (8.2, 3.3, 5.4), 6.2, n, blow=75)
    return v
def scudlauncher(v, hurt): return bed(v, hurt, (-25.2, -6.6), 6.9, 8.3, 7.7, None, (20.6, 7.1, 11.6), 4.6, 3.4, True)
def toxintractor(v, hurt):
    v.on('CHASSIS')
    with choice(v, VETERAN): chain(v, bow_of([(12.3, 2.3, 9.2), (12.6, 0, 9.), (12.3, -2.3, 9.2)], (.2, 0, -1.2)), .3); [tied(v, (12., s * 2.4, 9.3), 2.4) for s in (1, -1)]
    with choice(v, ELITE): [dish(v, onside(-7.2, 5.1, s * 6.85), 2.) for s in (1, -1)]
    with choice(v, heroic(1, 2)): horns(v, (12.2, 0, 10.4), 5.6, hurt)
    with choice(v, heroic(2, 2)): fins(v, put((-6.4, 0, 11.)), False, 5., 5.2, 24, (1,) if hurt else (1, -1))
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)), v.aerial(): rag_pole(v, (11., 2.1, 9.4), 6.4, n, blow=75)
    return v
def battlebus(v, hurt):
    v.on('CHASSIS'); z = Feel(v, 'CHASSIS').at((-17, 4.9, 0), (0, 0, 1))[0][2]
    with choice(v, VETERAN): hung(v, ((7., 8.2, 9.4), (-15., 8.2, 9.4)), 1.3)
    with choice(v, ELITE): hurt or hung(v, ((7., -8.2, 9.4), (-15., -8.2, 9.4)), 1.3); [dish(v, onside(-3.2, 6., s * 7.9), 1.3) for s in (1, -1)]
    with choice(v, heroic(1, 2)): fins(v, put((-16.4, 0, z - .3)), False, 4.6, 5.6, 20, (1,) if hurt else (1, -1))
    with choice(v, heroic(2, 2)): horns(v, (15.2, 0, 11.4), 6.9, hurt)
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)), v.aerial(): rag_pole(v, (13.4, 6.3, 10.6), 7., n)
    return v


# ---- America
def tomahawk(v, hurt):
    f = Feel(v, 'CHASSIS', 'HOUSECOLOR01'); t = Feel(v, 'TURRET'); v.on('TURRET', turns=True); top = t.at((-7.2, 2.2, 0), (0, 0, 1))[0]
    with choice(v, VETERAN): tied(v, t.at((-8.4, 6.2, 0), (0, 0, 1))[0] + V(0, 0, .15), 2.8)
    with choice(v, heroic(1, 2)): parasol(v, top, (-6.3, 2.1, 15.2), 3.3, hurt)
    v.on('CHASSIS'); g = np.random.default_rng(4)
    with choice(v, ELITE): bags(v, [put(f.at((x, y, 0), (0, 0, 1))[0] + V(0, 0, .42), turned(('z', 90 + g.uniform(-8, 8)))) for x, ys in ((9.6, (-1.9, 0, 1.9)), (8.3, (-2.8, -.9, 1.))) for y in ys])
    with choice(v, heroic(2, 2)): horns(v, (12.8, 0, 6.4), 6.6, hurt)
    v.on('TURRET', turns=True)
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)): bars(v, t, (-5.6, .6), (1.3, 2.6), n)
    return v
def lasertank(v, hurt):
    f = Feel(v, 'CHASSIS', 'BOX01', 'HOUSECOLOR04'); v.on('CHASSIS'); g = np.random.default_rng(6); up = lambda x, y, h: f.at((x, y, 0), (0, 0, 1))[0] + V(0, 0, h)
    with choice(v, VETERAN): tied(v, up(-10.6, 7.3, .2), 2.8)
    with choice(v, ELITE): bags(v, [put(up(10.4, y, .42), turned(('z', 90 + g.uniform(-8, 8)))) for y in (-4.4, 4.4, -6.3, 6.3)])
    with choice(v, heroic(1, 2)): horns(v, (12.5, 0, 7.5), 6.6, hurt)
    with choice(v, heroic(2, 2)): surfboard(v, put(up(1., -7.3, .45), turned(('x', 8))), 12.5, 2.7)
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)): [bars(v, f, (-5., 5.6), (.75, s * 7.4 if s > 0 else 7.4), n) for s in (1,)]
    return v
def avenger(v, hurt):
    v.on(body(v))
    with choice(v, VETERAN): tied(v, (-10.2, 6.05, 9.2), 3.)
    with choice(v, heroic(1, 1)): horns(v, (13.5, 0, 7.9), 6.4, hurt)
    return v
def avenger_gun(v, arms):
    """What it has shot, its turret has shot: the game counts it there. arms: where each of its two lasers lies, X along it."""
    for i, (a, b, at, w) in enumerate(((1.9, 3.9, [2.9], 1.), (.95, 4.85, [1.9, 2.95, 4.], .6), (.95, 4.85, [1.35, 1.97, 2.59, 3.21, 3.83, 4.45], .33)), 1):
        with choice(v, shot(i)): [sleeve(v, [(M @ (x, 0, 0, 1))[:3] for x in (0, 9)], a, b, (.98, .88), at, w, cols=9) for M in arms]
    return v
def sentry(v, hurt):
    t = Feel(v, 'TURRET01'); v.on('TURRET01', turns=True); q = t.at((-1.6, 0, 0), (0, 0, 1))[0]
    with choice(v, VETERAN): tied(v, (-4.2, 3., 9.6), 2.6)
    with choice(v, heroic(1, 1)): straw_hat(v, put(q + V(0, 0, .15), turned(('y', 6), ('x', -5))), 2.7)
    f = Feel(v, 'TURRETUP09'); v.on('TURRETUP09', turns=True)
    for i, at in enumerate(([7.6], [5.6, 7.3, 9.], [4.9, 5.75, 6.6, 7.45, 8.3, 9.1]), 1):
        with choice(v, shot(i)): ringed(v, f, (0, 8.9), at, (1.3, 1., .6)[i - 1], WHITE, INK)
    return v
def comanche(v, hurt, part='CHASSIS'):
    f = Feel(v, part); v.on(part)
    with choice(v, VETERAN): wing_badge(v, [f.on((8.6, 0, 4.4), (0, s, .5), .08) @ put(turn=np.diag([s, 1, 1]) if s > 0 else np.eye(3)) for s in (1, -1)], 1.3)
    with choice(v, ELITE): wrapped(v, f, (13.5, 14.1), (0, 3.2), lambda c: white(c, CREAM), .05)
    with choice(v, heroic(1, 2)): jaws(v, f, (15.6, 10.4), (2.6, 3.1), (11.8, 3.6, 1.15))
    with choice(v, heroic(2, 2)): flash(v, f, [(7.6, 1.1), (.6, 3.1), (1.8, 2.1), (-10.5, 1.5)], .5, hurt)
    for i, at in enumerate(([-12.], [-13.8, -12., -10.2], [-14.1, -13.1, -12.1, -11.1, -10.1, -9.1]), 1):
        with choice(v, shot(i)): ringed(v, f, lambda x: (0, 4.6), at, (1.4, 1.1, .7)[i - 1], WHITE, INK)
    return v
def raptor(v, hurt, k=1.):
    part = body(v); f = Feel(v, part); v.on(part); S = lambda P: [(x * k, y * k) for x, y in P]
    with choice(v, VETERAN): wing_badge(v, [f.on((11.6 * k, 0, .6), (0, s, .8), .08) for s in (1, -1)], 1.1)
    with choice(v, ELITE): wrapped(v, f, (14.6 * k, 15.3 * k), (0, .2), lambda c: white(c, CREAM), .05)
    with choice(v, heroic(1, 2)): stripes(v, f, [(S([(-6.6, 4.9), (.6, 4.7)])), (S([(-7., 6.7), (-1.6, 6.3)])), (S([(-7.4, 10.3), (-5., 9.9)])), (S([(3.6, 1.9), (6.2, .9)])), (S([(.6, 2.6), (3.8, 1.3)]))], mine, .52)
    with choice(v, heroic(2, 2)): flash(v, f, S([(2.2, 3.2), (-2.6, 4.6), (-1.9, 5.8), (-7.2, 10.8)]), .48, hurt)
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)): bars(v, f, (-4.6 * k, 2.4 * k), (.95, 0), n)
    return v
def stealth(v, hurt):
    f = Feel(v, 'CHASSIS'); v.on('CHASSIS')
    with choice(v, VETERAN): wing_badge(v, [f.on((10.6, s * 1.6, 0), (0, 0, 1), .08) for s in (1, -1)], 1.1)
    with choice(v, ELITE): [draped(v, f, [(16.6, s * .1), (14.2, s * 1.35)], .22, lambda c: white(c, CREAM * (.4 if hurt else .6))) for s in (1, -1)]
    with choice(v, heroic(1, 1)): stripes(v, f, [((-3.8, 6.), (.8, 5.6)), ((-6.2, 7.9), (-2.4, 7.4)), ((-8.6, 9.8), (-5.6, 9.2))], mine, .36)          # pale ones made so dark a machine an eighth brighter
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)): bars(v, f, (-3.4, 4.6), (.85, 0), n)
    return v
def aurora(v, hurt):
    part = 'MESH01'; f = Feel(v, part); v.on(part)
    with choice(v, VETERAN): wing_badge(v, [f.on((9.6, s * 2.2, 0), (0, 0, 1), .08) for s in (1, -1)], 1.2)
    with choice(v, ELITE): [draped(v, f, [(17.4, s * .3), (15.4, s * 1.7)], .25, lambda c: white(c, INK * 2)) for s in (1, -1)]
    with choice(v, heroic(1, 1)): flash(v, f, [(8.6, 3.2), (1., 5.), (2.2, 6.4), (-7.6, 10.6)], .75, hurt)
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)): bars(v, f, (-4.6, 3.), (1.1, 0), n)
    return v
def microwave(v, hurt):
    part = body(v); f = Feel(v, part); v.on(part); g = np.random.default_rng(8)          # its middle lies at -.8
    with choice(v, VETERAN): tied(v, f.at((-11.6, 5.6, 0), (0, 0, 1))[0] + V(0, 0, .15), 2.8)
    with choice(v, ELITE): bags(v, [put(f.at((9.8, y, 0), (0, 0, 1))[0] + V(0, 0, .42), turned(('z', 90 + g.uniform(-8, 8)))) for y in (-1.8, .2, -6.6, 5.)])
    with choice(v, heroic(1, 1)): horns(v, (10.4, -.8, f.at((10.2, -.8, 0), (0, 0, 1))[0][2] + 1.5), 6.6, hurt)
    return v
def bike(v, hurt):
    v.on('CHASIS')
    with choice(v, VETERAN): tied(v, (-7.9, -.4, 9.6), 2.6)
    with choice(v, heroic(1, 1)): fins(v, put((-6.6, -.4, 9.5)), hurt, 3.6, .7, 34)          # behind its seat; on the handlebar they would need the bone that steers
    for i, n in enumerate((1, 3, 6), 1):
        with choice(v, shot(i)), v.aerial(): rag_pole(v, (-8.3, -.4, 9.2), 6., n)
    return v
