# What China's two light tanks share, the Gattling tank and the Dragon tank: their paint, their star, their tracks and mudguards, made once and given each one's measures. Beside it shapes for whoever wants them: a burst tank, a wall along a path, a bundle of barrels and the plate that holds it, a channel for cartridges, a drum, a block of slanting plates, a vent with bars, slits to look out of, a track like a ladder.
from vehicles import kit
from vehicles.kit import *
from vehicles.crusader_parts import CHAR, GLOWED, NAKED, Tank, against, rivets, singe, star, worn

GREEN, PALE, DEEP = rgb(140, 152, 108), rgb(172, 181, 138), rgb(104, 117, 82)
OCHRE, STRAW, EARTH = rgb(200, 183, 112), rgb(220, 206, 142), rgb(166, 150, 92)
BLUE, FLASH = rgb(150, 178, 198), rgb(238, 246, 250)                    # steel of the thick root of a gun, and its bright edges
GUN, IRON, LAMP, RED, RIM = rgb(150, 152, 146), rgb(66, 68, 66), rgb(214, 212, 240), rgb(176, 38, 26), rgb(206, 196, 164)
def used(paint, pale, rub=.5, stain=.3, runs=(.45, 1, 1), seed=5):
    """A coat that has been driven: rubbed and stained, softly."""
    return lambda c: (paint(c), worn(c, pale, rub, stain, runs, seed))
main, dark, pale = used(coat(GREEN, PALE, DEEP, .12), PALE * 1.06), coat(DEEP, GREEN * .9, DEEP * .85, .2), used(coat(PALE, PALE * 1.06, GREEN, .2), PALE * 1.12, .5, .25, seed=9)
def ochre(c, paint=used(coat(OCHRE, STRAW, EARTH, .13, 8), STRAW * 1.05, .55, .35, (1, 1, .45), 12)):
    """The turret's paint. Its standing sides are lighter than what a shade by the sky leaves them, as people know them."""
    paint(c); c.col = c.col * (1 + .45 * step(.8, .3, np.abs(c.N[:, 2])))[:, None]
def red_star(c, x, y, r, on=1.):
    """China's vehicles wear it: a plain red star with a soft pale rim. x, y: to its right and up from its middle, r: to each point."""
    d = star(x, y, r); c.lay(on * step(.16, .06, d) * .8, RIM); c.lay(on * step(.03, -.05, d), RED); c.spared = .85 * on * step(.35, .1, d)          # it stays whole where all round it has burnt


class Light(Tank):
    """A Tank that has been hit in few places which one sees have been hit. hits: where it has burnt (`charred`), shots: the holes (`shot`), both in place of `burns` and `holes`."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.hits, v.shots = [], []
    def add(v, sheets, paint=None, at=None, both=False, fine=1.):
        coat = v.painter(paint)
        def hurt(c): coat(c); singe(c, v.singed); charred(c, v.hits); shot(c, v.shots)
        super().add(sheets, hurt if v.hits else coat, at, both, fine)

def charred(c, hits):
    """Where it has been hit: few places, black at their heart, a little rust and smoke round them, and the paint between them clean. hits: (x, y, z, radius) of the fire, which is drawn out along the vehicle."""
    on = (1 - c.team) * (1 - getattr(c, 'spared', 0)); fray = 1.15 * (cloud(c.P * V(.6, 1.2, 1), .6, 71, 4) - .5); streak = step(.44, .66, cloud(c.P * V(.4, 1.4, .8), .9, 72, 3))
    for *p, r in hits:
        d = np.linalg.norm((c.P - V(*p)) * V(.7, 1, 1), axis=1) / r + fray; c.col = c.col * (1 - .4 * on * step(1.45, .85, d))[:, None]
        c.lay(.45 * on * band(.8, .98, d, .1) * streak, GLOWED * .7); c.lay(.96 * on * step(.95, .74, d), mix(np.broadcast_to(CHAR, c.col.shape), SOOT * 1.5, streak)); c.bare = np.maximum(c.bare, on * step(.95, .75, d))

def shot(c, places):
    """Holes that shells have made: a black, uneven middle, and the metal torn open round it, bright and broad on the lip that the sky falls on, rusty and thin on the other. places: (x, y, z, radius)."""
    for i, (*p, r) in enumerate(places):
        q = c.P - V(*p); far = np.linalg.norm(q, axis=1) / r; n = c.N[far.argmin()]; side = unit(np.cross((0, 0, 1), n)) if abs(n[2]) < .95 else V(0, 1, 0); up = np.cross(n, side); turn = np.arctan2(q @ up, q @ side); on = (far < 4) * (c.N @ n > .3) * (1 - c.team)
        teeth = lambda n, k: np.abs((turn * n / 2 / np.pi + k) % 1 - .5) * 2; hole = .68 + .16 * np.sin(2 * turn + 2 * i) + .34 * teeth(5, .3 * i) + .22 * teeth(8, .7 * i + .2); lit = step(-.1, .75, np.sin(turn + (2.4 if abs(n[2]) < .95 else .8) + .5 * i)); lip = hole + .1 + lit * (.18 + .5 * teeth(7, .4 * i))
        c.lay(.5 * on * step(2.3, 1.3, far), SOOT); c.lay(on * step(lip + .08, lip - .04, far), mix(np.broadcast_to(RUST, c.col.shape), NAKED * .9, .15 + .85 * lit)); c.lay(on * step(hole + .06, hole - .06, far), CHAR * .3); c.bare = np.maximum(c.bare, on * (far < 2))


# ---------------------------------------------------------------- shapes
def wall(path, thick, low, high, lean=0., w=.14):
    """A standing plate along a path of corners (x, y), which goes to the left of what it shields. thick: how far it reaches to the left. low, high: z, one for all or one for each corner. lean: how far its upper edge lies to the left."""
    p = np.array(path, float); n = len(p); d = unit(np.diff(p, axis=0)); m = np.c_[-d[:, 1], d[:, 0]]; before, after = np.r_[m[:1], m], np.r_[m, m[-1:]]; to = (before + after) / (1 + (before * after).sum(1))[:, None]
    low, high = np.broadcast_to(low, n), np.broadcast_to(high, n); at = lambda k, z: np.c_[p + to * np.reshape(k, (-1, 1)), z]; lean = np.broadcast_to(lean, n)
    return solid(np.stack([at(np.zeros(n), low), at(lean, high), at(lean + thick, high), at(np.full(n, thick), low)], 1), w)

def beside(c, path):
    """How far each place is from a path of corners (x, y), seen from above: for the paint on top of a wall."""
    p = np.array(path, float); a, d = p[:-1], np.diff(p, axis=0); q = np.c_[c.x, c.y][:, None] - a; t = np.clip((q * d).sum(-1) / (d * d).sum(-1), 0, 1); return np.linalg.norm(q - t[..., None] * d, axis=-1).min(1)

def bundle(v, a, b, r, far, paint, count=6, cols=9, bore=.62):
    """Barrels side by side round one axis, from a to b: r thick each, `far` from the axis. They share one piece of the picture."""
    M, long = along(a, b), np.linalg.norm(V(*b) - V(*a)); turn = [about('x', 360 / count * (i + .5))[:3, :3] @ V(0, 0, far) for i in range(count)]
    def skin(c): v.painter(paint)(c); c.lay(step(r * bore + .05, r * bore - .03, np.hypot(c.b, c.c)) * (c.a > long - 1), DARK); c.bare = np.maximum(c.bare, 1. * (c.a > long - 1)); c.lies -= 1
    v.round([(0, r), (long, r), (long, r * bore), (long - .5, 0)], [M @ put(t) for t in turn], skin, cols, w=.07)

def clasp(v, a, b, r, far, paint, count=6):
    """The plate that holds such barrels together: round where each of them lies and narrower between, so that one sees it turn."""
    M, long = along(a, b), np.linalg.norm(V(*b) - V(*a)); t = np.radians(360 / count * (np.arange(count) + .5)); o = np.concatenate([[(-far * np.sin(q) - r * np.sin(q + k), far * np.cos(q) + r * np.cos(q + k)) for k in (-.7, 0, .7)] for q in t])
    v.add(solid([np.c_[np.full(len(o), x), o] for x in (0, long)], .1), paint, M)

def chute(v, path, size, paint=None, **k):
    """The bending channel in which cartridges go from their drum to the gun: flat, of many links."""
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(path, float), axis=0), axis=1))]; n = max(6, round(way[-1] / .75)); t = np.linspace(0, way[-1], n); q = np.stack([np.interp(t, way, np.array(path, float)[:, k]) for k in range(3)], 1)
    for _ in range(2): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    d = unit(np.gradient(q, axis=0)); side = unit(np.cross(d, V(1, 0, .01))); up = np.cross(side, d); a, b = size; g = 1 + .07 * (np.arange(n) % 2)[:, None]
    v.add(soft(np.stack([q + side * x * a * g + up * y * b * g for x, y in ((.5, .25), (.3, .5), (-.3, .5), (-.5, .25), (-.3, -.5), (.3, -.5))], 1), True), STEEL * 1.1 if paint is None else paint, fine=.8, **k)

def drum(v, a, b, r, paint, rings=3, cols=18, rib=.09, rim=True, at=None, **k):
    """A drum or a tank for fuel from a to b, with rings pressed out between its ends, so low that they stay round: an edge on them breaks up into dots. rim: these lie a little inwards."""
    M, long, coat = (np.eye(4) if at is None else at) @ along(a, b), np.linalg.norm(V(*b) - V(*a)), v.painter(paint); end = [(.07 * r, 0), (.07 * r, r * .8), (0, r * .88), (.1 * r, r)] if rim else [(0, 0), (0, r)]; p, ring = list(end), np.linspace(.1 * r, long - .1 * r, rings + 2)[1:-1]
    def skin(c):
        coat(c); round_ = np.abs(c.LN[:, 0]) < .8
        for x in ring: d = np.abs(c.a - x); c.col = c.col * (1 + round_ * (.12 * np.exp(-(d / .22) ** 2) - .26 * np.exp(-((d - .44) / .13) ** 2)))[:, None]
    for x in ring: p += [(x - .36, r), (x, r + rib), (x + .36, r)]
    v.round(p + [(long - x, q) for x, q in end[::-1]], M, skin, cols, w=.06, **k)


class Burst:
    """A hole torn into a drum from inside, for `drum`: at `a` along it, `turn` degrees from its top to the left, half so long and half so wide as `half` says. `paint` lays it on the drum: black, with a ragged edge of bare metal; `plates` are what has been bent outwards, low and of unlike size."""
    def __init__(s, a, turn, half, r, seed=3, n=14):
        g = np.random.default_rng(seed); s.a, s.turn, s.half, s.r, s.g, s.n = a, math.radians(turn), half, r, g, n; s.at = (np.arange(n) + g.uniform(-.28, .28, n)) * 2 * np.pi / n; s.far = np.where(np.arange(n) % 2, .74, 1.02) * g.uniform(.85, 1.12, n)
    def paint(s, coat):
        def skin(c):
            coat(c); round_ = np.abs(c.LN[:, 0]) < .8; arc = ((np.arctan2(c.b, c.c) - s.turn + np.pi) % (2 * np.pi) - np.pi) * s.r; x, y = (c.a - s.a) / s.half[0], arc / s.half[1]; q = np.interp(np.arctan2(y, x) % (2 * np.pi), np.r_[s.at, s.at[:1] + 2 * np.pi], np.r_[s.far, s.far[:1]]); d = np.hypot(x, y) / q
            c.lay(.75 * round_ * band(1.1, 1.5, d + .5 * (cloud(c.P, .9, 33, 2) - .5), .1), RUST * 1.15); c.lay(round_ * step(1.3, 1.16, d + .3 * (cloud(c.P, 1.3, 34, 2) - .5)), NAKED * 1.1); c.lay(round_ * step(1.03, .95, d), CHAR * .35); c.bare = np.maximum(c.bare, round_ * (d < 1.4)); c.lies -= round_ * (d < 1.1)
        return skin
    def plates(s, v, M, which):
        """M: where the drum stands. which: {corner of the outline: (length, degrees between the plate and the skin of the drum)}."""
        place = lambda along_, arc: V(s.a + along_ * s.half[0], s.r * math.sin(s.turn + arc * s.half[1] / s.r), s.r * math.cos(s.turn + arc * s.half[1] / s.r)); corner = lambda k: s.far[k % s.n] * V(math.cos(s.at[k % s.n]), math.sin(s.at[k % s.n]))
        def torn(c): c.lay(c.all, NAKED * .62); c.lay(.8 * step(.28, .12, c.edge), NAKED * 1.1); c.lay(.85 * step(.5, .15, c.a), SOOT); c.lay(.5 * step(.45, .6, cloud(c.P, .9, 35, 2)) * step(.1, .5, c.a), RUST); c.bare, c.spared = c.all, 1
        for k, (long, bend) in which.items():
            a, b, m = (place(*corner(k + i)) for i in (-1, 1, 0)); up = unit(m * V(0, 1, 1)); out = m - place(0, 0); out = unit(out - up * (out @ up)); way = out * math.cos(math.radians(bend)) + up * math.sin(math.radians(bend)); side = b - a; side = unit(side - way * (side @ way)); wide = (b - a) @ side / 2; skew = s.g.uniform(-.35, .35) * wide
            o = [(0, -wide), (long * .55, -wide * .8 + skew * .5), (long * .8, -wide * .25 + skew), (long, wide * .2 + skew), (long * .62, wide * .7 + skew * .4), (0, wide)]; v.add(solid([[(x, y, z) for x, y in o] for z in (-.07, .07)], .02), torn, at=M @ put((a + b) / 2 - way * .12, np.stack([way, side, np.cross(way, side)], 1)))

# ---------------------------------------------------------------- the hull
def ladder(h, v):
    """The strip of a track like a ladder: pads of worn brass with a bright edge and two dark holes, and between them black gaps as wide as they are. In place of `kit.links` for a vehicle with `brass` in its look, the colours of pad, edge and gap."""
    y, turn = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE, indexing='ij'); out, side = y < kit.OUTSIDE[1], y < kit.BESIDE[1]; x = turn * v.look['links'] % 1; across = y / kit.OUTSIDE[1]; pad_, edge, gap = (np.array(q)[None, None] for q in v.look['brass'])
    wear = .84 + .32 * cloud(np.stack([3 * np.cos(turn * 2 * np.pi), 3 * np.sin(turn * 2 * np.pi), across * 4], -1).reshape(-1, 3), 1, 3, 2).reshape(x.shape)
    pad = band(.25, .75, x, .07) * band(.05, .95, across, .05); hole = np.maximum(*(step(.3, .16, np.hypot((x - .47) * 1.5, (across - q) * 3.5)) for q in (.27, .73)))
    col = mix(np.broadcast_to(gap, (*x.shape, 3)), pad_, pad * (1 - .75 * hole)) * wear[..., None]; col = mix(col, edge, np.maximum(.9 * np.exp(-((x - .67) / .06) ** 2), .5 * np.exp(-((np.abs(across - .5) - .41) / .05) ** 2)) * pad)
    return np.where(out[..., None], col, mix(np.broadcast_to(gap, col.shape), pad_, np.where(side, .5 * band(.3, .7, x, .08), .12 * band(.3, .7, x, .08)))), np.where(out, .6 * (1 - pad), .4)
Links = kit.links
kit.links = lambda h, v: ladder(h, v) if 'brass' in v.look else Links(h, v)
PADS = rgb(200, 170, 106), rgb(250, 234, 186), rgb(21, 19, 15)

def slot(v, size, at, hood=.35, lid=.2):
    """Slits to look out of: black, under a lid that stands out over them, with a glint at most. size: half its width and height, lid: how thick that is: thinner than .3 its edge breaks up into dots from where one plays, unless it leans back. X of `at` looks out."""
    a, b = size
    def skin(c): c.lay(c.all, DARK * .55, .75); c.lay(.35 * step(.13, .05, np.abs(c.b - c.c * .8 - a * .45)) * (c.LN[:, 0] > .9), GLASS * 1.5); c.lies -= 1
    v.box((-.15, .12), (-a, a), (-b, b), skin, w=.05, at=at); v.hull([(-.1, b), (hood, b - .05), (hood, b - .06 + lid), (-.1, b + .04 + lid)], a + .2, lambda c: (main(c), np.maximum(c.bare, 1, out=c.bare)), at=at, w=.06)

def vent(v, x, y, z, across=False, paint=pale, **k):
    """A dark slot with narrow bars in a pale frame, painted on a flat box: bars of their own would flicker. across: they lie along y."""
    def skin(c): v.painter(paint)(c); hole = (c.LN[:, 2] > .9) * step(.16, .26, c.edge); c.lay(hole, DARK); c.lay(hole * band(.3, .72, (c.a if across else c.b) * 2 % 1, .12), DEEP * .9); c.lies -= hole
    v.box(x, y, z, skin, w=.1, **k)

def running(v, parts, road, idler, drive, r, y, paint=pale, lost=None):
    """Tracks of both sides: wheels that all look alike on both tanks, and the belt round them. road: x of each, idler and drive: (x, z, radius), r: of the road wheels, y: from, to, lost: the x of one that is gone on the right."""
    mid, wide = sum(y) / 2, y[1] - y[0]; z = r + .43; v.on(v.part)                # they stand on the ground, also when the hull leans
    for at, both in (([x for x in road if x != lost], True), ([x for x in road if x == lost], False)):
        if at: v.wheel([(x, mid, z) for x in at], r, wide - .5, paint, tyre=.17, cols=12, deep=.35, both=both)
    v.wheel([(idler[0], mid, idler[1])], idler[2], wide - .5, paint, tyre=.17, cols=12, deep=.3); v.cog((drive[0], mid, drive[1]), drive[2], wide - .5, teeth=9, cols=12)
    v.track(parts, [(x, z, r) for x in road] + [idler, drive], y)

def sunk(c, x, y, tone=.84, wide=.2, on=None):
    """A panel let into a plate that looks up: a dark joint all round it, wide enough to be seen from where one plays, a floor a little darker, and a soft light on the edge that the sky falls on. on: where it may lie, all that looks up if not said."""
    on = (c.N[:, 2] > .8) if on is None else on; d = np.maximum(np.abs(c.x - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(c.y - sum(y) / 2) - (y[1] - y[0]) / 2)
    c.lay(.5 * on * band(.12, .5, d, .12), PALE * 1.08); c.col = c.col * np.where(on, (1 + (tone - 1) * step(.05, -.05, d)) * (1 - .66 * step(wide, wide * .3, np.abs(d + wide * .3))), 1)[:, None]

def joint(c, *ways, wide=.17, deep=.75, on=1.):
    """Seams that one sees from where one plays: dark, and as wide as a point of the screen there, where one of these ways is 0."""
    for d in ways: c.col = c.col * (1 - deep * on * step(wide, wide * .4, np.abs(d)))[:, None]

def guards(v, x, y, z, seams=(), panels=()):
    """Flat mudguards over the inner part of the tracks, so that one sees the outer part run from bow to stern. seams: x of the joints across; panels: (from, to) along x, sunk between them. Their edge has no light of its own, for it would break up into dots."""
    def skin(c):
        main(c); top = c.N[:, 2] > .8; c.lay(.45 * top * step(y[1] - .5, y[1] - .25, np.abs(c.y)), PALE); c.lay(~top * 1., DEEP * .8); c.bare = c.all; joint(c, *(c.x - s for s in seams), on=top)
        for p in panels: sunk(c, p, (y[0] + 1.1, y[1] - .55))
        rivets(c, [(s - .55, y[1] - .5, z) for s in (*seams, x[1])], .24)
    v.hull([(x[0], z - .3), (x[1], z - .3), (x[1], z), (x[0], z)], y, skin, both=True, w=.05)

def block(levels, cut):
    """A body of slanting plates: at each level (z, from x, to x, half its width), its corners cut off by `cut` (behind, in front)."""
    return solid([[(a, y - cut[0], z), (a + cut[0], y, z), (b - cut[1], y, z), (b, y - cut[1], z), (b, cut[1] - y, z), (b - cut[1], -y, z), (a + cut[0], -y, z), (a, cut[0] - y, z)] for z, a, b, y in levels])

def warned(paint, places, r, wide=1.35, count=10, yellow=rgb(244, 216, 30)):
    """Bands of yellow and black across a tank or a drum for fuel, r thick, at these places along it. count: of the yellow stripes all round it."""
    def skin(c):
        paint(c); turn = np.arctan2(c.b, c.c) * count / 2 / np.pi
        for x in places: on = band(x - wide / 2, x + wide / 2, c.a, .05) * (np.abs(c.LN[:, 0]) < .8); c.lay(on, yellow); c.lay(on * band(.25, .75, (turn + (c.a - x) * count / 2 / np.pi / r) % 1, .07), DARK)
    return skin
