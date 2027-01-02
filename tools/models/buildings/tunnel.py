# The GLA's tunnel network: a mound of earth with a gate of heavy timber, through which a ramp leads down into the dark, two bows of sandbags before it, and on top the gun's armoured turret, which turns (TURRET01 and BARREL01; the army's ring below it is a part of the turret, since half of the game's broken models have no bone for it).
# states: whole, damaged, ruin; `toxin`, `toxin_damaged`, `toxin_ruin`: that of the general of toxins
from buildings.gla_defense_parts import *

MODELS = dict(whole='', damaged='d', ruin='e')
REPLACES = {fort + (state if not fort or state != 'whole' else ''): [name + (f'_{s + w}' if s + w else '') for w in ('', 's', 'n', 'ns')] for fort, name in (('', 'ubundtunn'), ('toxin_', 'ubtoxtunn')) for state, s in MODELS.items()}
REPLACES['toxin'] = REPLACES.pop('toxin_')
GATE, FRONT, SOLE = 10.4, .6, 7.8                                        # half of its width; where its posts stand above, and below: they lean against the earth
WINGS = [([(-7, 17.6), (1, 20.2), (9, 20), (17, 17.2), (22, 9.4)], lambda t: 6 if t < .9 else 5), ([(4.8, -21.2), (16, -20.8), (20.6, -17.2), (24.9, -12.3)], lambda t: 6 if t < .16 or t > .84 else 7)]          # where they stand, and how many bags high: walls as high as a man, which hold the forecourt like two arms
STEEL, WEATHERED = rgb(144, 174, 198), rgb(168, 148, 112)
# high: where the turret stands; at: its axis. soot, bites: as in stinger_site.py. line: how far down the beam's lower edge has come, (at Y, by): one side of the gate has sunk into the earth, as people know it, the other still stands; beam: its pieces, (from, to, where it hangs, how far it has rolled, turned); lies: that post has been torn out and lies there (from, to); sunk: (x, y, radius, depth), craters in the mound; heaps: (x, y, radii, height, clods); gone: so many sheets lie about; burns: as `scar` has them, on the mound; cinders: (x, y, radius), on level ground; rows: how many rows of the wings still stand
CALM = dict(high=16.3, at=(-4.7, -.2))
HURT = dict(high=13.7, at=(-5.1, -.3), soot=[(-7, 15, 7, 13), (9, 4, 1, 9), (-15, -9, 7, 8), (11, 19, 3, 9), (20, -16, 2, 8)], bites=[(8, 20.4, 7), (15, -21, 4.5)], line=[(-10.4, 0), (10.4, -4.5)], beam=[(-12.5, 12.5, -10.4, -12.2, 2)], sunk=[(-9, 14.5, 6.5, 4.), (-15, -8, 5, 2.6)], heaps=[(4.4, 12.4, (4.6, 3.2), 2.6, 8), (-4, 19.5, (5, 3), 1.9, 8), (8.5, -13.5, (3.4, 2.6), 1.5, 7)], gone=3, rows=5, burns=[(-6, 6, 4.5, -11, 17, 9), (-9, -5, 3.5, -16, -11, 7)], cinders=[(11, 19, 8), (20, -16, 7)])
RUIN = dict(high=12.1, at=(-5.2, -.3), soot=[(4, 1, 2, 14), (-8, 14, 7, 15), (-13, -10, 8, 11), (12, 18, 3, 12), (18, -16, 2, 11)], bites=[(8, 20, 9), (16, -20, 7.5)], line=[(-10.4, 0), (1.6, -2.0), (10.4, -6.6)], beam=[(-12.5, 2.6, -10.4, -9.5, 2), (1.2, 13, 1.6, -27, -7)], lies=((1.6, 12.4, 1.4), (14.2, 9.4, .9)), sunk=[(-9, 14, 8, 5.5), (-13, -10, 7, 3.8), (3, -15, 5, 3.)], heaps=[(3.6, 8.4, (5.6, 4.2), 4.4, 10), (-3, 20.5, (6.5, 4), 2.4, 10), (12, 16.5, (4.5, 3.4), 1.6, 6)], gone=5, rows=4, fallen=True, burns=[(-6, 5, 6.5, -10, 17, 11.5), (-8, -5, 4, -15, -13, 10)], cinders=[(6, 2, 9), (12, 18, 11), (18, -16, 10)])
SIDE = lambda hurt, y: float(np.interp(y, *zip(*hurt['line']))) if hurt.get('line') else 0.


RIM = lambda way: 27.8 + 7 * (cloud(np.c_[np.cos(np.ravel(way)), np.sin(np.ravel(way)), 0 * np.ravel(way)], 1.9, 5, 3) - .5)
def mound(hurt):
    """f(x, y) -> how high the earth lies. Whole it is a steep smooth cone; hit, it has slid down in steps, and where the gate has sunk it lies as low as its beam; below the turret a crib of logs holds it."""
    top = hurt['high'] - .1; gate = hurt['high'] - 2.3; wild = bool(hurt.get('sunk'))
    def high(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); P = np.c_[np.ravel(x), np.ravel(y), 0 * np.ravel(x)]; X, Y = P[:, 0], P[:, 1]; n = cloud(P, .15, 3, 3) - .5; m = cloud(P, .34, 6, 3) - .5
        s = (np.maximum((np.abs(Y + .2) - 9.2) / 10.8, 0) ** 2.4 + np.maximum((-8.8 - X) / 13.4, 0) ** 2.4) ** (1 / 2.4); out = step(.04, .35, s); s = s + ((.42 * n + .20 * m) if wild else (.16 * n + .06 * m)) * out
        h = top * np.interp(s, (0, .08, .25, .5, .75, 1, 1.25, 1.5), (1, .985, .86, .62, .32, .10, .03, -.15)); h -= wild * (1.5 * step(.34, .42, s + .16 * m) * step(.74, .46, s) + .8 * step(.70, .76, s - .2 * m) * step(1.06, .80, s)) * step(.42, .56, cloud(P, .09, 11, 2))          # slides: a sharp lip, and below it a hollow
        lower = np.interp(Y, *zip(*hurt['line'])) if hurt.get('line') else 0; ramp = (top + lower) * (1 - (X + .6) / 8.4) - .2; h = np.where(X > 0, np.minimum(h, np.maximum(ramp, -3)), h); h += (1.5 if wild else .6) * m * step(.1, .4, s) * step(1.25, .8, s)
        if hurt.get('line'): h = np.minimum(h, gate + 2.1 + lower + .95 * np.maximum(-2.4 - X, 0) + .6 * m)
        for a, e, r, deep in hurt.get('sunk', ()): q = np.hypot(X - a, Y - e) / r; h -= deep * step(1.05, .35, q + .5 * n) * (h > .5); h += .25 * deep * band(.95, 1.3, q + .5 * n, .2) * (h > .5)
        rim = RIM(np.arctan2(Y, X)) * .76; far = np.hypot(X, Y); flat = .92 + .3 * (cloud(P, .2, 7, 2) - .5)
        return np.reshape(np.maximum(np.maximum(h, flat) + .25 * np.exp(-((h - flat) / 1.) ** 2) * (h > .2) - 7. * step(rim - .6, rim + 2.6, far), -2.1), np.shape(x))          # it goes down steeply, below what is strewn there, so that no edge of it shows; but no deeper, or the toolbox measures shade too coarsely
    return high
def rills(c):
    """Where rain has run down the mound: long soft strokes downhill, pale and dark side by side, as on dry clay. Here the map's own sand and snow lie thin and even, or they would make spots of it"""
    way, slope = np.arctan2(c.y, c.x + 4) * 15, step(.96, .80, c.N[:, 2]); stroke = lambda k, wide, long, deep=2: cloud(np.c_[way / wide, c.z / long, c.z * 0], 1., k, deep) - .5
    c.col = c.col * (1 + slope * (.34 * stroke(15, 1.1, 7.) + .46 * stroke(17, .42, 3.2) - .20 * step(.12, .20, stroke(19, .8, 9.)) * step(.46, .6, cloud(c.P, .14, 16, 2))))[:, None]; c.snow = np.where(slope > .3, .22 + .50 * step(-.16, .18, .7 * stroke(23, .9, 5., 3) + .6 * (cloud(c.P, .22, 24, 2) - .5)), frozen(c))
def shines(c, hurt, top, r, k):
    """What the lamp over the gate throws on walls and ramp by night, also where the gate has sunk: by that light people find their tunnels. The game's own cone of light comes on top of it, but not always"""
    grain = c.col.mean(1) / max(c.col.mean(), .01); pool(c, FRONT - 1, 0, top - .8, r, k * (.35 if hurt.get('fallen') else .55 if hurt.get('sunk') else 1) * (.6 + .4 * np.clip(grain, 0, 2)), V(.86, .82, .70))
def cave(b, hurt, high, earth_):
    """What one sees through the gate: walls of planks, a second frame, and a ramp of boards that goes down and is lost in the dark. In truth it rises there, or the map would look through it on a slope"""
    end, upper, k = (-9.5, -7, .8) if not hurt.get('sunk') else (-7.6, -4, .42); tops = {s: hurt['high'] - 2.3 + SIDE(hurt, s * GATE) for s in (1, -1)}; top = min(tops.values()); night = lambda c: np.clip(1 - step(1.5, -9, c.x), .03, 1)
    def side(c): planks(WEATHERED, 1.5, 7)(c); c.col = c.col * (night(c) * (.45 + .55 * step(-1, 5, c.x)))[:, None]; c.lies -= 1; c.bare = c.all; shines(c, hurt, top, 11, 1.1)
    for s in (1, -1): b.hull([(end, -1.5), (SOLE + .9, -1.5), (FRONT + .4, tops[s] + .4), (upper, tops[s] + .4), (end, tops[s] * k)], tuple(sorted((s * GATE, s * (GATE + .9)))), side, w=0)
    b.add([face(np.array([(end + .1, -GATE, -1), (end + .1, GATE, -1), (end + .1, GATE, tops[1] * k), (end + .1, -GATE, tops[-1] * k)], float), V(1., 0, 0))], lambda c: (c.lay(c.all, DARK * .25), np.subtract(c.lies, 1, out=c.lies), setattr(c, 'bare', c.all)), fine=.3)
    def ramp(c):
        earth_(c); i = np.floor(c.x / 2.1); wood = step(4.2, 3.6, c.x + 1.2 * chances(3, i) + .8 * (np.abs(c.y) > 7)) * step(GATE - .5, GATE - 1.1, np.abs(c.y)); q = (c.x / 2.1) % 1; held = c.col.copy(); c.lay(c.all, WEATHERED * .95 * (.82 + .3 * chances(5, i))[:, None]); c.col = held * (1 - wood)[:, None] + c.col * (wood * (1 - .62 * step(.20, .04, q) + .12 * band(.2, .4, q, .06)))[:, None]
        lane = np.exp(-((np.abs(c.y) - 3.4) / 1.1) ** 2); c.col = c.col * (1 - .22 * lane)[:, None] * (np.clip(1 - step(4.5, -5.5, c.x) * 1.02, .025, 1) * (1 - .30 * step(7, 3, c.x) * (1 - step(4.5, -5.5, c.x))))[:, None]; c.snow = c.snow * step(4, 8, c.x); c.bare = np.maximum(c.bare, step(6, 3, c.x))
        shines(c, hurt, top, 12, 1.)
    u, v = np.meshgrid(np.linspace(-9.6, SOLE + 1.2, 8), np.linspace(-GATE - .3, GATE + .3, 12), indexing='ij'); w = high(u * 0 + SOLE + 1.2, v); b.add([grid(np.stack([u, v, np.where(u > SOLE + 1, w, .36 + (w - .36) * step(4.5, SOLE + 1.2, u) + 2. * step(2.6, -4, u))], -1), np.broadcast_to(up_, (8, 12, 3)))], ramp, fine=.95)
    dim = lambda c: (planks(TIMBER * .5, 1.4)(c), setattr(c, 'bare', c.all)); [b.box((-4.9, -3.4), sorted((s * GATE, s * (GATE - 1.5))), (0, tops[s] - 1.4), dim, fine=.5) for s in (1, -1)]; b.bar((-4.1, -GATE, tops[-1] - .7), (-4.1, GATE, tops[1] - .7), [(-.8, -.75), (.8, -.75), (.8, .75), (-.8, .75)], dim, fine=.5)
def scraped(c, long, ends, colour, much=1., seed=12):
    """Where paint has gone from wood: in long thin scrapes, along its edges, at its ends and round the nails. long: the place along it; ends: how far each point is from the next end"""
    across = np.where(np.abs(c.LN[:, 2]) > .6, c.b, c.c); fine = cloud(np.c_[long * .30, across * 3.4, c.LN[:, 2] * 3], 1., seed, 3); near = np.maximum(np.exp(-(c.edge / .34) ** 2), .8 * np.exp(-(ends / 1.5) ** 2)); k = much * step(.60, .68, fine + .17 * near - .045) * step(.02, .35, near + .30 * step(.50, .62, cloud(np.c_[long * .16, across, across * 0], 1., seed + 4, 2))); c.lay(k, colour)
def frame(b, hurt):
    """The gate: two posts that lean on the earth, with a board in the army's colour nailed on each, and the beam over them"""
    top = hurt['high'] - 2.3; black = bool(hurt.get('soot')); wood = lambda c: (planks(WEATHERED * .92, 1.9, 5, False)(c), blotch(c, 1.1, .85, .4, 4), black and c.lay(.9 * step(.44, .54, cloud(c.P, .24, 9, 3)), ASH))
    def painted(x0, x1, way='a'):
        def paint(c): sign(c); q = getattr(c, way); ends = np.minimum(q - x0, x1 - q); c.col = c.col * (.94 + .12 * cloud(c.P, .5, 4, 2))[:, None]; scraped(c, q, ends, WEATHERED * .72, .85); black and c.lay(.9 * step(.64, .72, cloud(c.P, .20, 9, 3)), ASH); c.bare = c.all * .9          # soot takes little of it: whose tunnel it is has to be seen also when it burns
        return paint
    for s in (1, -1):
        t = top + SIDE(hurt, s * GATE); torn = s > 0 and hurt.get('lies'); a, e = (V(*q) for q in torn) if torn else (V(FRONT, s * (GATE + .45), t + .3), V(SOLE, s * (GATE + .45), -1.2)); S = along(a, e); l = np.linalg.norm(e - a); S = S @ np.diag([1, 1, 1 if S[2, 2] > 0 else -1, 1])
        if torn: S = S @ put((0, 0, 0), about('x', -14))
        b.box((-.6, l), (-1.15, 1.15), (-1.2, .55), wood, at=[S], w=.18); b.box((.3, l - .8), (-1.28, 1.28), (.5, .86), painted(.3, l - .8), at=[S], w=.12, fine=1.3); b.rods([(move(S, V(x, y, .7)[None])[0], move(S, V(x, y, 1.02)[None])[0]) for x in (1.1, l - 1.7) for y in (-.55, .55)], .2, IRON, 5, fine=.8); b.round([(-1, .95), (t + .6, .87)], put((-1.9, s * (GATE - .2), 0), UP), planks(TIMBER * 1.1, 1.1, 6, False), 8, w=.1)
    parts = hurt.get('beam', [(-12.5, 12.5, 0, 0, 0)])
    for k, (y0, y1, hangs, roll, turn) in enumerate(parts):
        L = put((FRONT - 1, hangs, top + 1.1 + SIDE(hurt, hangs)), turned(('x', roll), ('z', turn))) @ put((0, -hangs, 0)); spot = lambda *p: move(L, V(*p)[None])[0]
        b.box((-1.9, 1.0), (y0, y1), (-1.1, 1.), wood, at=[L], w=.25); b.box((.95, 1.35), (y0 + .4, y1 - .4), (-1.2, 1.1), painted(y0 + .4, y1 - .4, 'b'), at=[L], w=.12, fine=1.3); b.rods([(spot(1.1, y, z), spot(1.5, y, z)) for y in (-10.9, 10.9) if y0 < y < y1 for z in (-.4, .4)], .28, IRON, 6)
        if len(parts) > 1:                                               # it has broken there: splinters as long as a hand
            g = np.random.default_rng(4 + k); y, d = (y1, 1) if k == 0 else (y0, -1); [b.hull([(x - .3, z - .25), (x + .3, z - .25), (x + .3, z + .25), (x - .3, z + .25)], ((y - d * .5), (y + d * g.uniform(.7, 2.2))) if d > 0 else ((y - g.uniform(.7, 2.2)), (y + .5)), WEATHERED * 1.15, w=.1, at=L, fine=.8) for x in (-1.3, -.4, .5) for z in (-.6, .5)]
            b.box((-2., 1.05), (y0 + .5, y1 - .5), (1., 1.2), painted(y0 + .5, y1 - .5, 'b'), at=[L], w=.08, fine=1.1)          # so low that one looks on its upper side
        else: b.bar(spot(-1.1, y0 - .6, 1.5), spot(-1.3, y1 + .4, 1.5), [(-.95, -.6), (.95, -.6), (.95, .6), (-.95, .6)], lambda c: (planks(TIMBER * 1.2, 1.3)(c), black and c.lay(.9 * step(.46, .56, cloud(c.P, .24, 5, 3)), ASH)), w=.2)
    if hurt.get('line'): (x, y), z = hurt['at'], hurt['high']; [b.box((x + .6, x + 4.6), (y - 4.3, y + 4.3), (z - .05 - 1.2 * (i + 1), z - .1 - 1.2 * i), planks((ASH * 1.5, TIMBER * .8)[i % 2], 1.2), w=.15, fine=.5) for i in range(5)]
    if not hurt.get('fallen'): lamp(b, (FRONT + 1.5, -.1, top + SIDE(hurt, 0) - 1.1), (FRONT + .6, -.1, top + SIDE(hurt, 0) + .6), 1.)
HITS = [((4.1, 1.0, 1.9), .6), ((1.0, 4.7, 2.5), .75), ((3.6, -3.3, 2.5), .7), ((-1.9, -4.6, 2.9), .65), ((-4.3, 1.4, 2.6), .75), ((1.9, 2.0, 4.4), .5)]          # where a shell has gone through its plates: place, radius
def charred(c, bare, hits=(), much=.47):
    """Plates that have burnt out: large black fields, brown at their rim, the edges scraped bright, and holes with torn lips"""
    n = cloud(c.P, .17, 6, 3) + .10 * (cloud(c.P, 1.1, 8, 2) - .5); c.lay(.75 * step(much + .09, much + .01, n), RUSTY * .5); c.lay(.96 * step(much + .03, much - .03, n), ASH * V(.9, .97, 1.08) * (.5 + .7 * cloud(c.P, .8, 3, 2))[:, None]); c.lay(.85 * np.exp(-(c.edge / .19) ** 2) * step(.36, .48, cloud(c.P, .5, 7, 2)), bare)
    for p, r in hits: d = np.linalg.norm((c.L - V(*p)) * (1, 1, 1.3), axis=1) + 1.1 * (cloud(c.P, 1.1, 9, 2) - .5); c.lay(.7 * band(r, r + .16, d, .05) * step(.42, .56, cloud(c.P, .9, 19, 2)), bare); c.lay(step(r + .05, r - .07, d), DARK * .2)
    c.bare = c.all * .9; c.lies -= 1; c.snow = c.all * .12
def frost(c): c.snow = np.where(c.N[:, 2] > .86, .62, .5 * step(.25, .45, c.N[:, 2]))          # in the desert one hardly sees it, in winter the roof is white and the sides are dull
def frosted(b, since):
    """Its sides have the light of something a little less steep, or no snow would stay on them"""
    for p in b.pieces[since:]:
        for sh in p.sheets: no = sh.normal; side = (no[:, 2] > .05) & (no[:, 2] < .75); sh.normal = unit(no + side[:, None] * V(0, 0, .28))
def turret(b, hurt, toxin=False):
    """A cupola of thick plates that somebody has welded together, its hatch, and the gun. All stand on the game's bones, so they turn and lift with it."""
    z = hurt['high']; cx, cy = hurt['at']; black = bool(hurt.get('soot')); b.ring = (cx, cy); plan = [(4.9, 2.3), (2.9, 5.2), (-3.0, 5.2), (-4.8, 3.2), (-4.8, -3.2), (-3.0, -5.2), (2.9, -5.2), (4.9, -2.3)]; lean = put((cx, cy, z)); wide = [(x * 1.05, y * 1.05) for x, y in plan]
    def plate(c):
        metal(STEEL, 4, .28)(c); up = c.LN[:, 2]; c.col = c.col * (1 - .20 * step(.9, .97, up))[:, None]; c.lay(.55 * step(.52, .66, cloud(c.P, .30, 8, 3)) * step(3.6, .6, c.c), RUSTY); ang = np.arctan2(c.b, c.a); c.col = c.col * (1 + .07 * step(3, 5, c.c))[:, None]
        seam = np.min([np.abs((ang - t + np.pi) % (2 * np.pi) - np.pi) for t in [math.atan2(y, x) for x, y in plan]], 0) * np.hypot(c.a, c.b); c.col = c.col * (1 - .22 * step(.9, .6, up) * np.exp(-((seam - .42) / .09) ** 2) + .04 * step(.3, .1, seam))[:, None]; top = step(.9, .97, up); q = np.hypot(c.a + .6, c.b); c.col = c.col * (1 - .30 * top * np.exp(-((q - 2.35) / .16) ** 2))[:, None]
        c.col = c.col * (1 - .42 * band(.42, .62, c.edge, .05) * step(.985, .9, np.abs(up) * (up < .9)))[:, None]; c.lay(.5 * step(.5, .62, cloud(c.P * V(1, 1, .25), .9, 11, 2)) * (1 - top), STEEL * .68); c.rough = c.all * .85; frost(c)
        if black: charred(c, STEEL * 1.05, HITS)
    b.on('TURRET01', True, lean); b.stack(wide, [(-.15, 0), (1.15, .05)], lambda c: (sign(c), setattr(c, 'bare', c.all * .9)), w=.15, fine=1.3)
    if toxin: return sprayer(b, lean, black)
    lid = lambda c: (metal(STEEL * (.86 if not black else .40), 6, .15)(c), frost(c), black and charred(c, STEEL)); n = len(b.pieces); b.stack(plan, [(.85, .05), (2.5, .55), (4.15, 1.45)], plate, w=.22, fine=1.6); frosted(b, n); cover = [(1.9 * math.cos(a) - .7, 1.9 * math.sin(a)) for a in np.arange(12) * np.pi / 6]
    if black: b.stack(cover, [(4.1, 0), (4.35, .1)], lambda c: (metal(STEEL * .7, 6, .15)(c), c.lay(step(1.65, 1.5, np.hypot(c.a + .7, c.b)), DARK * .2), setattr(c, 'lies', c.lies - 1)), w=.1, fine=1.2); b.stack([(x + .7, y) for x, y in cover], [(0, 0), (.35, .1)], lid, w=.1, fine=1.2, at=put((-3.5, .8, 4.45), turned(('y', -17), ('x', -9))))          # its lid has been blown off and lies on the rear edge: upright it was taken for a dish
    else: b.stack(cover, [(4.1, 0), (4.5, .12)], lid, w=.14, fine=1.5); b.handle((-1.6, -.5, 4.5), (-1.6, .5, 4.5), (0, 0, .28), IRON, .12)
    bolts_ = [(V(*p, 0) * (1 - t) + V(*q, 0) * t) * .985 for p, q in zip(plan, plan[1:] + plan[:1]) for t in (.25, .75)]; b.rods([(p * .97 + (0, 0, 1.25), p * 1.03 + (0, 0, 1.25)) for p in bolts_], .2, STEEL * (.7 if not black else .4), 5, fine=.6)
    b.round([(3.1, 1.62), (3.9, 1.5), (4.2, 1.2), (4.2, 0)], put((0, 0, 2.55)), lambda c: (metal(STEEL * .5, 5, .2)(c), black and charred(c, STEEL)), 10, w=.15, fine=1.4); b.box((-4.9, -3.9), (-1.5, 1.5), (1.2, 2.7), metal(OLIVE if not black else ASH, 3, .3), w=.15, fine=1.2)
    b.on('BARREL01', True, lean)
    def gun(c): c.lay(c.all, rgb(22, 23, 26), .8); c.lay(band(5.15, 6.2, c.a, .05), rgb(70, 74, 78) if not black else rgb(58, 54, 50)); c.bare = c.all * .6; c.lies -= 1          # one dark piece as thick as an arm: from where one plays it tells that this hole shoots, and where to
    b.gun((3.0, 0, 2.6), (9.4, 0, 2.6), [(0, 1.16), (.12, 1.02), (.78, .92), (.79, 1.16), (.97, 1.16), (1, 1.02)], gun, .6, 12); b.on('body')
def sprayer(b, lean, black):
    """The general of toxins has a nozzle there in place of the gun, as on his tractors: cream, with rust where the poison has run"""
    def cream(c):
        metal(rgb(246, 228, 172), 4, .2)(c); up = c.LN[:, 2]; c.lay(.55 * step(.50, .66, cloud(c.P, .36, 8, 3)) * step(4.6, 1.4, c.c), rgb(190, 136, 48)); c.col = c.col * (1 - .40 * band(.42, .62, c.edge, .05))[:, None]; c.lay((up < .5) * step(.62, .5, np.abs(c.c - 2.9)) * step(.5, .38, np.abs((c.b * (np.abs(c.LN[:, 0]) > .8) + c.a * (np.abs(c.LN[:, 0]) <= .8)) % 2.6 - 1.3)), DARK)
        frost(c); black and charred(c, rgb(226, 204, 150), [(V(*p) * (1, .98, 1.12), r) for p, r in HITS], .475)
    plan = [(4.9, 3.6), (0, 5.2), (-4.9, 3.6), (-4.9, -3.6), (0, -5.2), (4.9, -3.6)]; b.on('TURRET01', True, lean); n = len(b.pieces); b.stack(plan, [(.85, .1), (3.9, .7), (4.9, 1.2)], cream, w=.25, fine=1.6); b.stack([(x * .42, y * .42) for x, y in plan], [(4.8, 0), (5.1, .1)], cream if not black else lambda c: (c.lay(c.all, ASH * .8, .9), setattr(c, 'bare', c.all), setattr(c, 'snow', c.all * .12)), w=.1, fine=1.5); frosted(b, n)          # burnt it is plain: its scraped edges were a letter on the roof
    def hose(c): metal(rgb(214, 214, 206), 6, .1)(c); c.lay(band(7.2, 7.8, c.a, .05) + band(9.2, 9.8, c.a, .05) + band(11.2, 11.8, c.a, .05), IRON * .7); c.lay(.6 * step(6.6, 6.9, c.a), rgb(216, 190, 110)); c.lies -= .7; black and charred(c, rgb(190, 180, 150), [(V(x, 0, 1.3), .5) for x in (5.4, 8.6, 12.4)], .475)
    b.on('BARREL01', True, lean); b.gun((4.4, .1, 2.9), (19.4, .1, 2.9), [(0, 1.15), (.44, 1.15), (.45, 1.42), (.97, 1.42), (1, 1.2)], hose, .62, 11); b.on('body')
def poison(b, hurt, high):
    """His two drums behind the mound, and the hose from them up to the nozzle"""
    z = hurt['high']; black = bool(hurt.get('soot')); lids = []
    def drum(c): sign(c); top = c.a > 7.9; c.col = c.col * (1 - .35 * sum(band(h - .25, h + .25, c.a, .08) for h in (2.9, 5.6)) * ~top)[:, None]; q = np.hypot(c.b, c.c); c.lay(top * step(2.9, 2.7, q), rgb(214, 196, 140)); c.lay(top * step(1.9, 1.5, q + 1.2 * (cloud(c.L, .6, 3, 2) - .5)), rgb(150, 180, 40)); black and c.lay(.6 * step(.54, .66, cloud(c.P, .3, 4, 3)), ASH); c.bare = c.all * .8; c.lies -= .3
    for s, tilt in ((1, (0, 0)), (-1, (0, 0) if not hurt.get('fallen') else (38, -10))): M = put((-24, s * 8.4, .2), turned(('x', tilt[0]), ('y', tilt[1])) @ UP); b.round([(-1.2, 3.2), (8.1, 3.2), (8.1, 2.9), (7.95, 0)], M, drum, 14, w=.15, fine=1.1); lids.append(move(M, V(8.1, 0, 0)[None])[0])
    joint = V(-23.6, 0, 8.6 if not hurt.get('fallen') else 4); steel = lambda c: (metal(rgb(150, 168, 168), 3, .2)(c), c.lay(.7 * black * step(.45, .6, cloud(c.P, .4, 2, 2)), ASH))
    for lid in lids: b.pipe([lid, lid + (-1.6, 0, 1.3), (lid + joint) / 2 + (-1.8, 0, .9), joint], .48, steel, 7)
    up = [joint, (-17, 0, max(high(-17, 0) + .9, 9.6 * z / 16.3)), (-12.6, 0, max(high(-12.6, 0) + .9, z - 1.6)), (-9.2, -.1, z + 1.)]; b.pipe(up, .55, steel, 7); b.hose = [(V(*p), V(*q)) for p, q in [(lid + (0, 0, .8), joint) for lid in lids[:1 if hurt.get('fallen') else 2]] + list(zip(up, up[1:]))]
def wreck(b, hurt, ground):
    """Earth that has slid down with what it lay on: heaps, boards that stick out of them, and sheets torn from the gun"""
    g = np.random.default_rng(8)
    for i, (x, y, r, high, n) in enumerate(hurt.get('heaps', ())):
        slide(b, (x, y, min(float(ground(x, y)), 1.2) - .3), r, high, n, 20 + i); q = [V(x + g.uniform(-.5, .5) * r[0], y + g.uniform(-.5, .5) * r[1], high * .35 + .4) for _ in range(3)]
        for p in q: d = unit(V(*g.uniform(-1, 1, 2), g.uniform(.15, .8))) * g.uniform(2.2, 4.4); b.bar(p - d * .4, p + d, [(-.75, -.2), (.75, -.2), (.75, .2), (-.75, .2)], planks((WEATHERED if g.uniform() > .4 else ASH * 1.4), 1.5), w=.08, fine=.7)
    if hurt.get('gone'): scraps(b, [(13.5, 2.5, .6, 30, 4.6, 2.8), (-17, -20, .7, 80, 4, 2.6), (9, -23.6, .5, -20, 3.6, 2.4), (20, 3, .6, 130, 3.4, 2.)][:hurt['gone']], colours=(STEEL * .8, RUSTY, IRON))
def stores(b, hurt, ground):
    """Crates round the forecourt, three of them in the army's colour. In the ruin few are left: some lie on a corner and are black, one has burst"""
    fallen = bool(hurt.get('fallen')); burnt = .42 * fallen or .2 * bool(hurt.get('soot')); at = lambda x, y, z=-.15: (x, y, ground(x, y) + z)
    wood = [(8.9, 14.6, 8, (3.9, 3.9, 3.6)), (9.6, 10.9, 64, (3.5, 3.5, 3.4)), (19.6, -12.4, 30, (3.7, 3.7, 3.4)), (10.2, -12.0, 50, (3.7, 3.7, 3.6)), (21.4, 15.6, 66, (4.6, 4.6, 4.1))] if not fallen else [(11.4, -13.0, 84, (4.3, 3.7, 3.2)), (21.2, 14.6, 21, (4.5, 4.5, 4.0))]
    for i, (x, y, t, size) in enumerate(wood): lean = put(at(x, y, .1), turned(('x', 21), ('y', -14), ('z', t))) if fallen and i == 0 else put(at(x, y)); b.on('body', lean=lean); b.crate((0, 0, 0), size, 0 if fallen and i == 0 else t, ASH * 1.9 if fallen and i == 0 else OLD); b.on('body')
    steel = [(14.8, 9.8, -6, None), (15.2, -14.6, 26, None), (13.6, -17.2, 8, None), (-15.6, 18.2, 32, None)] if not fallen else [(18.4, 5.4, 40, (0, 24)), (17.4, -13.4, 26, None), (-15.6, 18.2, 32, (16, 0))]
    for x, y, t, tilt in steel: ammo(b, at(x, y), t, (4.3, 3.7, 3.0), tilt=tilt, burnt=burnt)
    if fallen: g = np.random.default_rng(5); [b.bar(p, p + d, [(-.62, -.16), (.62, -.16), (.62, .16), (-.62, .16)], planks((WEATHERED, ASH * 1.5, TIMBER)[i % 3], 1.5), w=.06, fine=.7) for i in range(7) for p, d in [(V(*at(12.6 + g.uniform(-2.2, 2.2), 1.5 + g.uniform(-2, 2), .25)), unit(V(*g.uniform(-1, 1, 2), g.uniform(-.02, .25))) * g.uniform(2.4, 4))]]          # boards of the one that has burst

def make(state='whole'):
    lighter_pictures(84); toxin, state = state.startswith('toxin'), (state.replace('toxin', '').strip('_') or 'whole'); hurt = dict(whole=CALM, damaged=HURT, ruin=RUIN)[state]; b = Building(clay(), state, hidden=['DIRT']); b.soot = list(hurt.get('soot', [])); b.look |= dict(bright=dict(whole=1.04, damaged=1.15, ruin=1.17)[state]); fallen = bool(hurt.get('fallen')); bites = hurt.get('bites', []); high = mound(hurt); at = lambda x, y: max(float(high(x, y)), .5)
    burns = hurt.get('burns'); burnt = lambda c: rills(c) or fading(c, RIM) or setattr(c, 'bare', c.all) or burns and (scar(c, burns), swept(c, ashes(c, hurt['cinders'], 7, .45))); dirt = soil(SAND * 1.04, more=burnt, calm=.72, crack=.72); earth(b, high, (-29, 29), (-29, 29), 1.8, (-1.2, SOLE + 1.2, -GATE - .3, GATE + .3), dirt, fine=1.1); apron(b, dirt, 33, RIM, 17., (1.34, .85), 16, closed=.88, ends=1.13, low=lambda a: .6 * step(1.1, .5, np.abs((a + np.pi) % (2 * np.pi) - np.pi))); clods(b, at, RIM, 50 if burns else 24, (.5, 1.2) if not burns else (.6, 1.8), (.72, .98), free=lambda x, y: x > 6 and abs(y) < 9.5)
    def left(x, y): d = min([math.hypot(x - q[0], y - q[1]) / q[2] for q in bites] or [9.]); return 9. if d > 1.15 else (1.2 if fallen else 2.) + 6 * max(d - .55, 0)
    many = hurt.get('rows', 9)
    for i, (path, rows) in enumerate(WINGS): sacks(b, path, lambda t, rows=rows: min(rows(t), many), at, seed=13 + i, left=left, rake=.2, level=.4)
    if b.soot: loose(b, [(x + r * .8 * math.cos(a), y + r * .8 * math.sin(a), 57 * a) for x, y, r in bites for a in np.arange(3 if not fallen else 5) * 1.9 + x], at)
    lay_sacks(b); cave(b, hurt, high, dirt); frame(b, hurt); stores(b, hurt, at); wreck(b, hurt, at); turret(b, hurt, toxin); toxin and poison(b, hurt, at); h = hurt['high']
    b.cast.append(solid([[(x0, -y, z), (x1, -y, z), (x1, y, z), (x0, y, z)] for x0, x1, y, z in ((-19, 5, 15.5, 0), (-15, 1, 12.6, h * .5), (-11, -.5, 9, h * .78), (-7.8, -1.8, 5, h - .4))], 0)) if not fallen else b.cast.append(solid([[(x0, -y, z), (x1, -y, z), (x1, y, z), (x0, y, z)] for x0, x1, y, z in ((-17, 5, 13.5, 0), (-9, 0, 8.5, h * .8))], 0)); b.casts([(-4.7 + 4.7 * math.cos(a), 4.9 * math.sin(a)) for a in (np.arange(8) + .5) * np.pi / 4], (h - 1, h + 3.9))          # the turret stands out of it on all sides, or the shadow is one plain cone
    if toxin:                                                            # by these one knows his tunnel, in its shadow too: the high turret, both drums, the hose
        b.casts([(-4.7 + 5.3 * math.cos(a), 5.3 * math.sin(a)) for a in np.arange(8) * np.pi / 4], (h + .8, h + 4.9)); torn_cast(b, b.hose, thick=.6)
        for s_ in ((1, -1) if not fallen else (1,)): b.casts([(-24 + 3.1 * math.cos(a), s_ * 8.4 + 3.1 * math.sin(a)) for a in np.arange(8) * np.pi / 4], (0, 8.1))
    for path, rows in WINGS:
        q = rounder(path, 1)
        for p, e in zip(q, q[1:]): z = min(left(*((p + e) / 2)), 6, many) * 1.36 - .2; d = unit(e - p); o = V(-d[1], d[0]) * 1.3; b.casts([p + o, p - o, e - o, e + o], (0, z))
    return b
