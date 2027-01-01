# Fences: wire on steel posts, some with strands of barbed wire on top, and a white one of pales. Wire is painted, and what lies between is a hole. Each can have been run into.
from things.things import *

WIRE, POST, DARK_WIRE, DARK_POST = rgb(150, 154, 156), rgb(168, 170, 168), rgb(46, 48, 52), rgb(58, 60, 64)

def pane(x, z, y=0., tip=0., bend=None, cols=1, rows=1):
    """A pane from x[0] to x[1] and z[0] to z[1], seen from both sides. tip: how far its upper edge stands over to +y. bend: f(places) -> places, for one that is no longer flat."""
    u, w = np.linspace(*x, cols + 1), np.linspace(*z, rows + 1); X, Z = np.meshgrid(u, w); P = np.stack([X, y + tip * (Z - z[0]) / (z[1] - z[0]), Z], -1); P = P if bend is None else bend(P); n = kit.men.normals(P, False); out = []
    for s in (1, -1): q = grid(P + n * s * .03, unit(n * s + V(0, 0, .5))); out.append(q)
    return out

def torn(c, spots):
    """Holes with ragged edges: (x, z, half as wide, half as high)."""
    gone = np.zeros(len(c.a))
    for x, z, a, b in spots: w = np.arctan2(c.c - z, c.a - x); gone = np.maximum(gone, step(1.06, .94, np.hypot((c.a - x) / a, (c.c - z) / b) + .16 * np.sin(5 * w + x) + .1 * np.sin(11 * w)))
    return gone

def net(c, wire, half=.25, holes=()):
    """Woven wire in large diamonds, with a cord along its rim. half: half as wide as a wire."""
    c.lay(c.all, wire); u, w = c.a / 2.7, c.c / 2.7; d = np.minimum(np.abs((u + w + .5) % 1 - .5), np.abs((u - w + .5) % 1 - .5)) * 2.7 / 2 ** .5; rim = np.minimum(np.abs(c.c - c.c.min()), np.abs(c.c - c.c.max()))
    on = np.maximum(step(half + .06, half - .06, d), step(.34, .2, rim)) * (1 - torn(c, holes)); c.team = 1 - on; c.bare = c.all; c.rough[:] = .6; c.lies -= 1

def barbs(c, wire, holes=()):
    """Three thin strands, with a short barb on each now and then."""
    c.lay(c.all, wire); long = np.ptp(c.c); z = .14 + (c.c - c.c.min()) / long * 1.9; n = np.floor(z + .5); d = (z - n) * long / 1.9; s = (c.a + n * 1.7) % 4.4 - 2.2
    c.team = 1 - np.maximum(step(.2, .1, np.abs(d)), step(.2, .1, np.abs(s - d * .5)) * step(.62, .5, np.abs(d))) * (1 - torn(c, holes)); c.bare = c.all; c.rough[:] = .6; c.lies -= 1

def chain(part, x, high=18.3, barbed=None, dark=False, hurt=False):
    """x: where its two posts stand. The next piece of a fence brings a post to the same place, so that one sees one. barbed: height and overhang of the strands. hurt: somebody drove into it: wire torn and pushed out, one post bent, the rail down."""
    def make():
        v = Thing(size=512, holes=True); v.on(part); a, b = x; wire, post = (DARK_WIRE, DARK_POST) if dark else (WIRE, POST); steel = lambda c: (c.lay(c.all, post), c.__setattr__('rough', np.full(len(c.a), .6)))
        mid, long = (a + b) / 2, b - a; push = (lambda x, z: 3.6 * np.exp(-((x - mid - 2.) / 6.5) ** 2) * (z / high) ** .8) if hurt else (lambda x, z: 0. * x); drop = (lambda x, z: 4.2 * np.exp(-((x - mid - 2.) / 6.) ** 2) * (z / high) ** 2) if hurt else (lambda x, z: 0. * x)
        bend = None if not hurt else lambda P: P + np.stack([0 * P[..., 0], push(P[..., 0], P[..., 2]), -drop(P[..., 0], P[..., 2])], -1); cols, rows = (8, 3) if hurt else (1, 1)
        v.round([(0, .56), (high - 1., .56), (high - .8, .74), (high - .2, .62), (high, 0)], [put((p, 0, 0)) @ put((0, 0, 0), UP) for p in (a, b)], steel, 7, 0., fine=.7)
        if hurt:
            way = [(q, float(push(q, high - 1.6)), high - 1.6 - float(drop(q, high - 1.6))) for q in np.linspace(a, b, 8)]; v.tube(way, .26, steel, 5); v.tube([(mid + 1.5, 0, 0), (mid + 1.7, .3, 5.), (mid + 2.1, 2.2, 10.), (mid + 2.6, 4., 13.)], .5, steel, 6)
        else: v.round([(0, 0), (0, .24), (long, .24), (long, 0)], [put((a, 0, high - 1.6))], steel, 5, 0., fine=.5)
        holes = [(mid + 2.5, 4.8, 4.2, 5.4)] if hurt else []; v.add(pane((a + .3, b - .3), (.5, high - 1.5), bend=bend, cols=cols, rows=rows), lambda c: net(c, wire, .25 if dark else .23, holes))
        if barbed:
            z, tip = barbed; v.add(pane((a, b), (high - .4, z), 0, tip, bend, cols), lambda c: barbs(c, wire, [(mid + 5, z - 2, 5., 9.)] if hurt else []), fine=1.5)
            for p in (a, b): v.round([(0, .32), (1, .24), (1, 0)], along((p, 0, high - .6), (p, tip * .96, z - .1)) @ np.diag([float(np.hypot(tip, z - high + .6)), 1, 1, 1]), steel, 5, 0., fine=.5)
        return v
    return make

def pales(part, w=32.1, high=8.7, n=24, paint=(224, 222, 214), hurt=False):
    """A white fence of pales, pointed, before two rails. hurt: some are gone, some lean, one rail hangs."""
    def make():
        v = Thing(rgb(222, 220, 212)); v.on(part); s = w / n; g = np.random.default_rng(4); t = s * .34; pale = [(-t, .1), (t, .1), (t, high - .9), (0, high), (-t, high - .9)]
        def white(c): c.lay(c.all, rgb(*paint) * (1 - .1 * cloud(c.P, .5, 4, 2))[:, None]); c.lay(step(1.6, .1, c.z + .8 * (cloud(c.P, .6, 2, 2) - .5)) * .5, rgb(132, 122, 96))
        gone = {7, 8, 9, 12, 16} if hurt else set(); lean = lambda i: turned(('y', g.uniform(-14, 14)), ('x', g.uniform(-9, 5))) if hurt and 4 < i < 19 else None
        for q in range(4): v.add(solid([[(x, y, z) for x, z in pale] for y in (-.16, .14)], 0.), white, [put((-w / 2 + s * (i + .5), 0, 0), lean(i)) for i in range(q, n, 4) if i not in gone])
        if hurt: v.add(block(w * .6, .22, .8, .05), white, [put((-w * .2, .22, .22 * high), turned(('y', 4))), put((w * .2, .24, .22 * high))], fine=.6); v.add(block(w * .36, .22, .8, .05), white, [put((-w * .32, .22, .68 * high)), put((w * .32, .22, .68 * high - .8), turned(('y', 9)))], fine=.6)
        else: v.add(block(w, .22, .8, .05), white, [put((0, .22, z * high)) for z in (.22, .68)], fine=.6)
        return v
    return make

IRON_BLUE = rgb(26, 74, 108)
def railings(hurt=False):
    """A fence of blue iron bars with a point on each, every third one a post with a ball. hurt: a car went through its middle: bars gone, others bent, the lower rail hangs."""
    def make():
        v = Thing(size=256, side=.86, rim=.1); v.on('body'); v.without = ['PMWALPCKT2' + q for q in (('_D', '_DS') if hurt else ('', '_S'))]; v.replaces = ['pmwalpckt2' + '_d' * hurt, 'pmwalpckt2_ds' if hurt else 'pmwalpckt2_s']; g = np.random.default_rng(6); paint = lambda c: (c.lay(c.all, IRON_BLUE * (1 + .3 * (cloud(c.P, .5, 3, 2)[:, None] - .5))), c.lay(.5 * step(.58, .7, cloud(c.P, .5, 9, 3)), RUST), c.__setattr__('rough', np.full(len(c.a), .6))); gone = {4, 5, 6} if hurt else set()
        for i in range(12):
            x = -15 + 2.5 * (i + .5) - 1.2; post = i % 3 == 0; r = .66 if post else .42; M = put((x, 0, 0), turned(('y', g.uniform(-16, 16)), ('x', g.uniform(-14, 14))) if hurt and i in (3, 7, 8) else None)
            if i not in gone: v.round([(0, r), (8.3, r), (8.5, r * 1.5), (8.8, r * 1.5), (9., r * .7), (10., 0)] if not post else [(0, r), (8.2, r), (8.4, r * 1.45), (9.2, r * 1.5), (9.8, r * .6), (10., 0)], M @ put((0, 0, 0), UP), paint, 5, 0., fine=.8)
        for z in (2.4, 6.6): v.rods([((-15, 0, z), (15, 0, z))] if not hurt else [((-15, 0, z), (-5.4, .4, z + .2)), ((-5.4, .4, z + .2), (-.8, 1.6, z - 2. if z > 3 else .4)), ((3.4, 0, z), (15, 0, z))], .5, paint, 5, .8)
        return v
    return make

ALL = {}
for name, x, barbed, dark in (('1', (.2, 27.5), None, True), ('2', (.2, 27.5), None, False), ('t', (-13.7, 13.7), None, True), ('3', (-13.7, 13.7), (22.5, 1.5), True), ('4', (-13.7, 13.7), (22.5, 1.5), False), ('5', (-14.1, 13.3), (22.4, -3.2), True), ('6', (-14.1, 13.3), (22.4, -3.2), False)):
    for hurt in (False, True) if name != 't' else (False,): ALL[f'pmwallchn{name}' + '_d' * hurt] = chain(f'PMWALLCHN{name}'.upper() + '_D' * hurt, x, barbed=barbed, dark=dark, hurt=hurt)          # without the sign 't' falls back to '1_d'
ALL |= {'pmwalpckt1': pales('PMWALPCKT1'), 'pmwalpckt1_d': pales('PMWALPCKT1_D', hurt=True), 'pmwalpckt2': railings(), 'pmwalpckt2_d': railings(True)}
