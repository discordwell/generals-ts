# What the old buildings of Beijing that stand on maps have in common, on top of ../buildings/kit.py: curved roofs of glazed tiles, painted beams under them, red walls between columns, white marble.
#
# Landmark                     the building: it knows where it has burnt, and all paint on it takes the soot of its place
# Roof                         the form of a curved roof over a rectangle, hipped or (gable=) with a gable at both ends; `at` says where each of its places lies
# roofed                       a whole roof of that form: tiles, eaves with the ends of the tiles and of the rafters, hips with their small beasts, ridge
# Cone, coned                  the same for a round hall
# glazed, beams, red_wall      paint: tiles of one colour, the painted beams below the eaves, old red plaster
# marble, brickwork            paint: white stone, courses of grey bricks
# bays                         columns and doors along a wall
# balustrade                   posts and carved panels of marble along a path
# stairs                       a flight between two cheeks of marble
# burnt                        what fire leaves on any paint: tongues up a wall, black hearts with ash on a roof
# scarred, grimed              and over whole surfaces: roofs burnt through in pale patches, walls black with smoke (`scars`, `grime` of a Landmark)
# battered                     a few large places where a shell has burst, broken stone in them and soot round it, and groups of small pale holes of bullets, calm wall between (`blasts`, `shots` of a Landmark)
# patched                      these places once more with more points of the picture
# seasons, wintry, icy         a house in snow as a model of its own, `whole_snow`: tiles nearly black, closed drifts with a soft torn edge, a fringe on the eaves, all of it painted
# below                        for `under` of a roof: it stays below a flat strip that the game lays on it, so that one sees all of the strip
# drum, signs, around          a round wall out of pieces that are alike, its painted beams, and paint laid round an axis
# drifts                       where snow and sand stay on tiles
# droop                        a roof that gives way at some places (`sag` of both roofs); holes in it: `holes=`
# mound, hill, chunks          a large heap over a whole floor, or what pours out through a wall; loose pieces on it
# heaped, strewn, timbers      a heap of what has fallen, pieces on the ground round a house, charred beams
# lumps, tiled, posts          large blocks of wall, fields of a roof with their tiles still on, red columns: they stick out of a heap and say which house has fallen
# wreckage, ruins_of, torn     paint: broken pieces of several tones, a large heap of pieces of very unlike size with black hollows and fields of tiles in it, the broken side of a wall
from buildings import kit as toolbox
from buildings.kit import *

HOUSES = dict(cbnfcitych='forbidden_tower', cmtiangate='red_gate', cmgspyra='giza_sphinx whole', cmsmpyra='giza_pyramids whole', cmgrpyra='giza_pyramids whole', cmbaghdadv='sword_memorial', cmbaghdadv2='sword_memorial')
YELLOW, BLUE, RED, MARBLE, BRICK, GOLD, COAL = rgb(144, 105, 33), rgb(66, 104, 150), rgb(172, 40, 30), rgb(218, 218, 212), rgb(176, 180, 178), rgb(236, 188, 74), rgb(23, 22, 22)
LETTER = {'whole': '', 'damaged': 'd', 'ruin': 'e', 'rubble': 'r'}
rect = lambda a, b, m=(0, 0): [(m[0] - a, m[1] - b), (m[0] + a, m[1] - b), (m[0] + a, m[1] + b), (m[0] - a, m[1] + b)]
ngon = lambda r, n=12, turn=0., m=(0, 0): [(m[0] + r * math.cos(a), m[1] + r * math.sin(a)) for a in np.linspace(0, 2 * np.pi, n, endpoint=False) + math.radians(turn)]


# ---------------------------------------------------------------- faces with several holes (by the maker of the works, industry_parts.py)
def _cut(loops):
    """Ears off one outline to which each hole is joined by a cut. loops: the first against the clock, the holes with it. Out: triangles"""
    q = np.concatenate(loops); cross = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0]); first = np.cumsum([0] + [len(l) for l in loops]); rings = [list(range(a, b)) for a, b in zip(first, first[1:])]; ring, left = rings[0], sorted(rings[1:], key=lambda r: -q[r, 0].max())
    def within(r, i, v): p, u, n = (q[r[(i + k) % len(r)]] for k in (-1, 0, 1)); one, two = cross(u, n, v) > 0, cross(p, u, v) > 0; return one and two if cross(p, u, n) > 0 else one or two          # does the way to v begin on the inner side of this corner? At a corner that has been joined already only one of its copies is right
    while left:
        hole = left.pop(0); all_ = [ring, hole, *left]; a = np.array([x for r in all_ for x in r]); b = np.array([x for r in all_ for x in r[1:] + r[:1]])
        for k in np.argsort(np.linalg.norm(q[ring][:, None] - q[hole][None], axis=-1), axis=None):
            i, j = divmod(k, len(hole)); u, v = q[ring[i]], q[hole[j]]
            if within(ring, i, v) and within(hole, j, u) and not ((cross(u, v, q[a]) * cross(u, v, q[b]) < 0) & (cross(q[a], q[b], u) * cross(q[a], q[b], v) < 0) & (a != ring[i]) & (b != ring[i]) & (a != hole[j]) & (b != hole[j])).any(): break
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, at = [], 0
    while len(ring) > 3:
        for k in range(len(ring)):
            i = (at + k) % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1)); p = q[[x for x in ring if x not in (a, b, c)]]
            if cross(q[a], q[b], q[c]) > 0 and not ((cross(q[a], q[b], p) >= 0) & (cross(q[b], q[c], p) >= 0) & (cross(q[c], q[a], p) >= 0)).any(): break
        else: i = at % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1))
        tri.append((a, b, c)); ring.pop(i); at = i + 1
    return np.array(tri + [tuple(ring)])
_torn = [False]                                                          # while walls are made: near a corner the upper line of a torn one runs a little over its end
def triangles(outline, holes=()):
    """As the toolbox's, for a wall with rows of windows: there corners lie on one line and no ear comes off. So they are moved by a hair while it is cut up, and the areas are compared."""
    loops = [flatly(outline) * 1.] + [flatly(h) for h in holes]; loops[0][:, 0] = np.clip(loops[0][:, 0], *(sorted(loops[0][:2, 0]) if _torn[0] else (-1e9, 1e9))); loops = [q if (turning(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(loops)]; q = np.concatenate(loops); want = abs(turning(loops[0])) - sum(abs(turning(h)) for h in loops[1:]); cuts = np.cumsum([len(l) for l in loops])[:-1]; best = None
    for seed in range(6):
        tri = _cut(np.split(q + np.random.default_rng(seed).uniform(-1, 1, q.shape) * 1e-3, cuts)); u, v = q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]]; off = abs(np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]).sum() / 2 - want)
        if best is None or off < best[0]: best = off, tri
        if off < 1e-3 * want + .05: break
    else: best[0] > .01 * want and print('A FACE WITH HOLES IS NOT CUT UP RIGHT:', round(best[0], 2), 'of', round(want, 1))
    return q, best[1]
toolbox.triangles = triangles


# ---------------------------------------------------------------- winter
WINTER, SNOW_, DARKER = [False], rgb(168, 166, 172), .46                # DARKER: the tiles in snow, for 1 in summer
def seasons(make):
    """For make(.., state) of a program: in snow a house is a model of its own, its state is called `whole_snow`. The snow is painted there, and the drawing lays none: on a roof of tiles it would be either a white field or a dust of grains."""
    @functools.wraps(make)
    def made(*a):
        state, _, snow = a[-1].partition('_'); WINTER[0] = bool(snow)
        try: return make(*a[:-1], state)
        finally: WINTER[0] = False
    return made
def icy(c, far, much=1., pitch=2.1, seed=71):
    """Snow that hangs down a slope: closed above, `far` is how far below its edge a point lies (below 0: on it). Its edge goes in soft waves, and from it hang icicles, each another length. 0 to 1"""
    k = np.round(c.t / pitch); u = np.abs(c.t / pitch - k) * pitch + .25 * (cloud(np.c_[c.t, c.s, 0 * c.t], .9, seed + 3, 2) - .5); long = (chance(k, seed=seed) ** 1.6 * 4.2 + .3) * much; soft = 1.5 * (cloud(np.c_[c.t, c.s, 0 * c.t], .34, seed + 1, 3) - .5); return np.maximum(step(.55, -.45, far + soft), .85 * (far > -.2) * step(.16, -.12, u - .62 * np.clip(1 - far / long, 0, 1) ** .8) * step(long, long * .8, far))
def winter_roof(c):
    """How closed the snow lies on a place of a curved roof: thick below the ridge in scallops with icicles, along the hips, a fringe on the eaves that reaches up in waves, and here and there a soft patch between them. c.snow above 1.5: a cap, closed from the top down"""
    down_, low = (1 - c.up) * c.long, c.up * c.long; n = np.floor(c.t / 7.4); u = (c.t / 7.4 - n - .5) * 2; arch = np.sqrt(np.clip(1 - u * u, 0, 1)); size = getattr(c, 'snow', 1.)
    k = icy(c, down_ - (.46 * c.long if size > 1.5 else min(1., c.long / 13) * (1.3 + (1.0 + 1.5 * chance(n, seed=72)) * (1 - arch) * 1.3))); k = np.maximum(k, step(.95, .25, c.hip + .9 * (cloud(c.P, .5, 73, 2) - .5)) * .95)
    wave = .9 + 2.3 * (1 - arch) ** 1.5 * (.35 + .9 * chance(n, seed=74)); k = np.maximum(k, .92 * step(.9, -.5, low - wave + 1.5 * (cloud(np.c_[c.t, c.s, 0 * c.t], .4, 75, 3) - .5))); blot = cloud(np.c_[c.t * .8, c.s, 0 * c.t], .1, 76, 3); return np.maximum(k, .30 * step(.56, .74, blot) * step(.2, .5, c.up))
def wintry(c, soot):
    """The last coat of all that stands in snow. What lies on a roof says `winter_roof`; on all else it lies where it is level, thin and torn, and least where it has burnt (`soot`)"""
    if hasattr(c, 'up'): k = winter_roof(c) * (1 - .25 * soot)
    else: k = step(.62, .93, c.N[:, 2]) * step(.34, .62, cloud(c.P, .32, 77, 3) + .10) * np.clip(1 + c.lies, 0, 1) * (1 - .8 * soot); k = np.maximum(k, getattr(c, 'drift', 0.) * np.ones(len(c.P)))
    tone = SNOW_ * (.80 + .30 * cloud(c.P, .5, 78, 3))[:, None] * (1 - .24 * soot)[:, None]; c.col = mix(c.col, tone, .94 * k); c.rough = np.maximum(c.rough, .85 * k); c.glow = c.glow * (1 - k)[:, None]; c.lies = c.lies * 0 - 9


# ---------------------------------------------------------------- where it has burnt
def burnt(c, fires, film=0., seed=7):
    """fires: (x, y, z, radius). On what is level or slopes a black heart with pale ash in it and a torn edge, no veil as wide as the fire; up a wall tongues. film: smoke that lies on all of it. No dust and no snow where it is black."""
    if film: c.col = c.col * (1 - film * (.55 + .9 * cloud(c.P, .07, seed + 3, 3)))[:, None]
    if not len(fires): return 0 * c.x
    upright = np.abs(c.N[:, 2]) < .35; far = np.full(len(c.P), 9.); least = np.full(len(c.P), 9.)
    for x, y, z, r in fires: q = c.P - V(x, y, z); q[:, 2] = np.where(upright & (q[:, 2] > 0), q[:, 2] * .42, q[:, 2]); d = np.linalg.norm(q, axis=1) / r; least = np.where(d < far, r, least); far = np.minimum(far, d)
    stretch = np.where(upright[:, None], V(1, 1, .22), V(1, 1, 1)); wild = far + 1.9 * (cloud(c.P * stretch, .2, seed, 4) - .5); heart, veil = step(1.02, .74, wild), step(1.75, .9, wild); fine = cloud(c.P, .9, seed + 5, 2)
    if (c.N[:, 2] > .97).mean() > .9: wild = far + 1.5 * (cloud(c.P, .5, seed, 4) - .5) + .5 * (cloud(c.P, .12, seed + 3, 2) - .5); heart, veil = step(.78, .35, wild), .75 * step(1.25, .5, wild); c.lay(.35 * step(1.5, 1.1, wild) * step(.8, 1.05, wild), rgb(196, 184, 164)); joint, who = splinters(c, 3.4, seed, .3); c.col = c.col * (1 - .6 * joint * step(.95, .6, wild))[:, None]
    c.col = c.col * (1 - .62 * veil)[:, None]; grey = c.col @ V(.3, .5, .2); c.col = mix(c.col, (COAL * (.55 + .7 * fine)[:, None]) + .30 * grey[:, None] * V(1, .97, .94), .95 * heart); c.lay(.34 * heart * step(.56, .74, cloud(c.P * V(1, 1, .5), .3, seed + 8, 3)), rgb(112, 106, 100)); c.lies -= 1.1 * step(.1, .7, veil); c.glow = c.glow * (1 - step(.2, .6, veil))[:, None]; c.rough = np.maximum(c.rough, .9 * veil); return heart
def scarred(c, much=.3, seed=17, tone=rgb(146, 138, 126)):
    """A roof that has burnt through here and there: large patches of pale broken tiles and ash with black between the pieces, a black ring round each, black runs below them. much: the share of the roof"""
    k = step(.42, .66, c.N[:, 2]); q = c.P * V(1, 1, .6); field = .72 * cloud(q, .062, seed, 3) + .28 * cloud(q, .3, seed + 1, 3); least = .635 - .30 * much; patch = k * step(least, least + .035, field); ring = k * step(least - .055, least - .005, field); c.col = c.col * (1 - .80 * ring)[:, None]; total = np.zeros(len(c.P))
    for big, part, n in ((1.7, .66, 0), (.95, .50, 1)): joint, who = splinters(c, big, seed + 2 + n, .30 * big); there = (who > 1 - part) * step(.85, .25, joint) * patch; c.col = mix(c.col, tone * (.50 + .66 * chance(np.floor(who * 977), seed=seed))[:, None], .92 * there); total = np.maximum(total, there)
    c.lies -= 1.3 * ring; c.rough = np.maximum(c.rough, .92 * ring); return ring
def grimed(c, much=.5, seed=27):
    """Walls in the smoke of a fire: black from below and above in fields without an edge, some of the colour between them"""
    up = np.abs(c.N[:, 2]) < .5; field = .7 * cloud(c.P * V(1, 1, .55), .085, seed, 3) + .3 * cloud(c.P * V(1, 1, .4), .4, seed + 1, 3); k = up * step(.64 - .34 * much, .76 - .34 * much, field); c.col = c.col * (1 - .88 * k)[:, None]; grey = up * step(.60, .68, cloud(c.P, .30, seed + 2, 3)) * k; c.lay(.42 * grey, rgb(122, 116, 110)); c.lies -= k; c.rough = np.maximum(c.rough, .92 * k); return k
def battered(c, blasts=(), shots=(), seed=37):
    """What shells and bullets leave, all else stays calm. blasts: (x, y, z, radius), a few, of unlike size: broken stone lies bare in the middle, its edge burst, a ragged burn round it, drawn out into rays, that goes up a wall. shots: (x, y, z, how far they lie apart, how many): a burst of bullets, small pale holes with a dark middle."""
    upright = np.abs(c.N[:, 2]) < .35; total = np.zeros(len(c.P)); rough, fine = cloud(c.P, .11, seed, 4) - .5, cloud(c.P, .55, seed + 1, 3) - .5
    def near(x, y, z, far): d = c.P - V(x, y, z); d[:, 2] = np.where(upright, d[:, 2], 0.); on = (np.abs(d).max(1) < far) & (np.abs(c.z - z) < np.where(upright, far, 16.)); return d, on
    for i, (x, y, z, r) in enumerate(blasts):
        d, on = near(x, y, z, 3.2 * r)
        if not on.any(): continue
        d = d[on]; up = upright[on]; a, f, P = rough[on], fine[on], c.P[on]; d[:, 2] *= np.where(up & (d[:, 2] > 0), .5, 1.); far = np.linalg.norm(d, axis=1) / r; k = np.argsort(far)[:30]; way = np.arctan2(c.s[on] - np.median(c.s[on][k]), c.t[on] - np.median(c.t[on][k])); ray = cloud(np.c_[2.1 * np.cos(way), 2.1 * np.sin(way), .35 * far + 9 * i], 1., seed + 7, 3) - .5; wild = far * np.clip(1.04 + 1.3 * ray, .68, 1.7) + 1.6 * a + .6 * f;  soot = step(1.45, .55, wild) ** 1.3; film = .5 * step(2.1, 1., wild + .5 * a); gap = far * np.clip(1 + .8 * ray, .7, 1.5) + 1.5 * a + .8 * f; open_ = step(.44, .37, gap); burst = step(.56, .45, gap) * (1 - open_)
        col = c.col[on] * (1 - .55 * film)[:, None]; col = mix(col, COAL * (.9 + .9 * (f + .5))[:, None], .93 * soot); flat = type('', (), dict(x=c.t[on], y=c.s[on], P=np.c_[c.t[on], c.s[on], 0 * f]))(); joint, who = splinters(flat, 2.7, seed + i, .22); stone = rgb(138, 124, 110) * (.26 + .62 * chance(np.floor(who * 977), seed=seed) ** 1.4 + .30 * (cloud(P, .8, seed + 9, 2) - .5))[:, None]; stone = stone * (1 - .6 * joint)[:, None]
        col = mix(col, stone, open_ * .95); col = mix(col, np.broadcast_to(rgb(206, 190, 168), col.shape), .46 * burst * step(-.06, .10, cloud(P, .8, seed + 5, 2) - .5)); c.col[on] = col; k = np.maximum(soot, .9 * open_); total[on] = np.maximum(total[on], k); c.lies[on] -= 1.3 * k; c.rough[on] = np.maximum(c.rough[on], .93 * k)
    for i, (x, y, z, apart, n) in enumerate(shots):
        g = np.random.default_rng(seed + 50 + i); d, on = near(x, y, z, 2.6 * apart + 3)
        if not on.any(): continue
        who = np.nonzero(on)[0]; t0, s0 = (np.median(q[who][np.argsort(np.linalg.norm(d[who], axis=1))[:40]]) for q in (c.t, c.s)); t, v = c.t[who] - t0, c.s[who] - s0; best = np.full(len(who), 9.)
        for _ in range(n): r = g.uniform(.6, 1.15); q = g.normal(0, apart * .62, 2) * (1.5, .8); best = np.minimum(best, np.hypot(t - q[0], v - q[1]) / r)
        best = best + .9 * fine[who]; clean = (1 - np.clip(1.6 * total[who], 0, 1)) * np.where(upright[who], 1, .6); c.col[who] = mix(c.col[who], np.broadcast_to(rgb(214, 186, 164), (len(who), 3)), .84 * clean * step(1.35, 1.0, best)); c.col[who] = mix(c.col[who], np.broadcast_to(COAL * 1.6, (len(who), 3)), .9 * step(.62, .42, best))
    return total
def patched(b, paint, sides, grow=1.55, fine=1.25, off=.1):
    """A wall or a deck as large as a street has few points of the picture for a unit, and a burn on it is a blur. So where a shell has burst (b.blasts) the same paint lies once more on a ragged field just before it, with more points; what is painted by place goes on over its edge unseen. sides: [(f(x, y, z), whether that blast is on this side, M: X along it, Y up, Z out of it, (from, to along X), (from, to along Y))]"""
    for on, M, wide, high in sides:
        back = np.linalg.inv(M)
        for i, (x, y, z, r) in enumerate(b.blasts):
            if not on(x, y, z): continue
            q = (back @ (x, y, z, 1))[:2]; o = q + ragged(0, 0, (r * grow * 1.15, r * grow), 3 + i, 12, .16); o = np.c_[np.clip(o[:, 0], *wide), np.clip(o[:, 1], *high)]; b.add([panel(M @ put((0, 0, off)), o)], lambda c: (paint(c), setattr(c, 'edge', c.edge * 0 + 9)), fine=fine)
class Landmark(Building):
    """fires: where it has burnt, (x, y, z, radius); film: how much smoke lies on all of it. Soot is laid by place on whatever paint follows. scars, grime: what `scarred` and `grimed` are to do with every surface, None for nothing; blasts, shots: as `battered` has them. tears: (x, y, z, radius) where a roof is torn open: what stood below it, its painted beams, is charred wood there."""
    scars = grime = None; blasts = shots = tears = ()
    def __init__(b, coat, state, fires=(), film=0., points=512, **k): super().__init__(coat, state, **k); b.fires, b.film, b.points = list(fires), film, points; b.ruin, b.down = state == 'ruin', state == 'rubble'
    def painter(b, paint):
        if getattr(paint, 'sooted', False): return paint
        coat = super().painter(paint)
        scars, grime, blasts, shots, tears, snow = b.scars, b.grime, b.blasts, b.shots, b.tears, WINTER[0]
        def skin(c):
            coat(c); before = c.col.sum(1); scars and scarred(c, **scars); grime and grimed(c, **grime); k = battered(c, blasts, shots) if len(blasts) or len(shots) else 0.; k = np.maximum(k, burnt(c, b.fires, b.film))
            for x, y, z, r in tears:
                far = np.hypot(c.x - x, c.y - y) / r + np.maximum(c.z - z, 0) + .6 * np.maximum(z - 8 - c.z, 0) + 1.1 * (cloud(c.P, .3, 91, 3) - .5); on = step(2.5, 1.9, far) * (not hasattr(c, 'up')); c.lay(.96 * on, rgb(50, 41, 35) * (.45 + 1.1 * cloud(c.P * V(1, 1, .3), .9, 92, 2))[:, None]); c.lies -= on
            if b.down and not snow: c.lies = np.minimum(c.lies, 0) - .66      # on what has fallen a breath of frost and no more: the game has no winter for it
            snow and wintry(c, np.clip(1 - c.col.sum(1) / np.maximum(before, .02) + .5 * k, 0, 1))
        skin.sooted = True; return skin
    def share(b, sheets, paint, places, **k):
        """Where a fire comes near, a piece has a picture of its own"""
        at = np.concatenate([sh.at for sh in sheets]); mid, size = at.mean(0), np.linalg.norm(at - at.mean(0), axis=1).max(); near = [any(np.linalg.norm(((b.lean @ M @ (*mid, 1))[:3] - V(*q[:3])) * (1, 1, q[4])) < 1.35 * q[3] + size for q in [(*f[:4], 1) for f in (*b.fires, *b.blasts)] + [(*f[:4], .25) for f in b.tears]) for M in places]; new = lambda: [Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets]
        for group in [[M for M, on in zip(places, near) if not on]] + [[M] for M, on in zip(places, near) if on]:
            if group: b.add(new(), paint, group, **k)
    def walls(b, *a, **k): _torn[0] = True; super().walls(*a, **k); _torn[0] = False
    def throws(b, body):
        """A simple closed body that throws a shadow; it leans as what stands there does"""
        b.cast.append([Sheet(v_lean(b.lean, sh.at), sh.normal @ b.lean[:3, :3].T, sh.flat, sh.tri) for sh in body])
    def casts(b, plan, z): super().casts(plan, z); b.throws(b.cast.pop())


# ---------------------------------------------------------------- paint. All of it finds its place in the piece's own space, so that what leans takes it along
def glazed(base=YELLOW, pitch=2.2, seed=3, row=2.5, bare=0., eaves=None, reach=18., deep=1., odd=(rgb(152, 94, 32), rgb(128, 110, 42), rgb(170, 138, 66))):
    """Round glazed tiles in rows that run down a slope: a light ridge, a dark furrow, here and there a tile of another firing. c.t across the slope, c.s up it. Where the picture has few points for a row, its furrows get weaker: of rows that are finer than that only bent waves are left, as on watered silk, and they crawl. bare: the share of them that a blast has swept off, so that one sees the clay they lay in. eaves: another tone that they have below and lose within `reach` up the slope."""
    winter = DARKER if WINTER[0] else 1.; base, eaves, odd = base * winter, None if eaves is None else eaves * winter, [q * winter for q in odd]
    def paint(c):
        wide = np.median(np.linalg.norm(np.diff(c.P, axis=0), axis=1)) if len(c.P) > 9 else .3; clear = np.clip((pitch / max(wide, 1e-3) - 2.2) / 3.2, 0, 1); n = np.round(c.t / pitch); up = np.floor(c.s / row + .5 * (n % 2)); own, tile = chance(n, seed=seed), chance(n, up, seed=seed + 1); r = ridges(c.t, pitch); r = .5 + deep * clear * (r - .5); lip = (c.s / row + .5 * (n % 2)) % 1
        c.lay(c.all, base, .5); broad = cloud(c.P, .055, seed + 3, 3); c.lay(0 if eaves is None else step(1.15, .0, c.s / reach + .9 * (broad - .5)), base if eaves is None else eaves, .5); c.col = mix(c.col, odd[0], .5 * step(.5, .66, broad)); c.col = mix(c.col, odd[2], .45 * step(.5, .36, broad)); [c.lay(.42 * (tile > a) * (tile < e), q) for a, e, q in ((.88, .94, odd[0]), (.94, 1.1, odd[1]), (-.1, .06, odd[2]))]
        c.col = c.col * ((.5 + .66 * r ** .7) * (.93 + .14 * own) * (1 - .2 * np.exp(-(lip / .13) ** 2) * (r > .3)) * (1 + .10 * np.exp(-((lip - .2) / .1) ** 2)))[:, None]; c.lies += 0 if winter < 1 else drifts(c, r)
        if bare: q = np.c_[n * pitch, up * row, 0 * n] * 1.; field = .5 * cloud(q, .075, seed + 11, 3) + .5 * cloud(q, .34, seed + 12, 3); gone = (field > np.quantile(field, 1 - bare)) * 1.; bed = cloud(c.P, .8, seed + 13, 3); c.lay(gone, rgb(92, 86, 78) * (.25 + 1.1 * bed)[:, None], .95); c.lay(gone * step(.3, .12, np.abs(r - .5)) * .5, COAL * 2); c.lay(gone * step(.62, .7, cloud(c.P, .5, seed + 14, 2)), rgb(124, 120, 112)); c.lies -= .5 * gone
    return paint
def drifts(c, r):
    """Where snow stays on a roof: a narrow drift below the ridge that hangs down in scallops, a narrow one along the hips, a fringe on the eaves; the tiles between them stay bare and dark. To be added to what the toolbox lays there by itself. c.long: how long the slope is, c.hip: how far the next hip"""
    if not hasattr(c, 'up'): return -1.3 * step(.55, .92, c.N[:, 2])
    down_, low, n = (1 - c.up) * c.long, c.up * c.long, np.floor(c.t / 6.4); u = (c.t / 6.4 - n - .5) * 2; hang = np.sqrt(np.clip(1 - u * u, 0, 1)); wave = cloud(np.c_[c.t, c.s, 0 * c.t], .35, 31, 2) - .5; deep = (.8 + (1.3 + 2.9 * chance(n, seed=33)) * hang) * min(1., c.long / 16) * getattr(c, 'snow', 1.) + 1.2 * wave; want = step(deep + .35, deep - .35, down_)
    want = np.maximum(want, .85 * step(.75, .25, c.hip + 1.8 * wave)); want = np.maximum(want, .85 * step(.8, .3, low - .7 * hang * chance(n, seed=34) + 1.8 * wave)); want = want * (.46 + .5 * step(.3, .6, cloud(c.P, .5, 36, 2))) * (.8 + .2 * (r < .6)); return np.maximum(want, .62 * (getattr(c, 'snow', 1.) > 1.5) * step(.08, .5, c.up + .5 * wave)) - 1.15 * step(.55, .92, c.N[:, 2])
def bare(paint):
    """The same roof without any snow on it"""
    def coat(c): paint(c); c.lies = c.lies * 0 - 2
    return coat
def eave_ends(base=YELLOW, pitch=2.2, rafters=rgb(54, 96, 84), seed=3):
    """The edge of a roof: the round ends of its tiles, below them the painted ends of its rafters. c.s from the upper edge down."""
    snow = WINTER[0]; base = base * (DARKER if snow else 1)
    def paint(c):
        if snow: k = np.round(c.t / 1.25); c.drift = np.maximum(step(.62, .3, c.s + .5 * (cloud(c.P, .6, 81, 2) - .5)), step(.42, .2, np.abs(c.t / 1.25 - k) * 1.25 + .42 * c.s / (.35 + 1.5 * chance(k, seed=82))) * .9) * .9
        u = np.abs(c.t / pitch - np.round(c.t / pitch)) * pitch; q = np.hypot(u, c.s - .55); c.lay(c.all, base * .5, .6); c.lay(step(.8, .62, q), base * 1.12); c.lay(.45 * step(.34, .2, q), base * .62); low = step(1.0, 1.1, c.s); c.lay(low, rafters * .42); c.lay(low * step(.56, .42, u) * step(1.15, 1.25, c.s), rafters * 1.15); c.lay(low * step(.3, .18, np.hypot(u, c.s - 1.62)), GOLD); c.lies -= .6; c.edge = c.edge * 0 + 9
    return paint
def beams(seed=3, wide=8.6, foot=0., high=4., bright=1.):
    """Painted beams: long fields of blue and green by turns with white and golden lines round them, a golden sign in each, and above them a row of brackets. c.s from `foot`, `high` in all."""
    blue, green = rgb(44, 84, 148) * bright, rgb(40, 116, 92) * bright
    def paint(c):
        v = (c.c - foot) / high; n = np.floor(c.t / wide); u = np.abs(c.t / wide - n - .5) * wide; low = v < .5; h = np.where(low, v / .5, (v - .5) / .5); odd = (n % 2 == 0); c.lay(c.all, np.where(odd[:, None], blue, green), .7); inner = low * step(.14, .2, h) * step(.92, .84, h); k = wide / 2
        c.lay(low * step(.34, .2, np.abs(u - k + .2)), GOLD * bright); c.lay(inner * step(.2, .1, np.abs(u - k * .62 + .5 * np.abs(h - .52) * 2)), rgb(236, 230, 206) * bright); c.lay(inner * (u < k * .5), np.where(odd[:, None], green, blue)); c.lay(inner * step(.5, .3, np.hypot(u * .42, (h - .52) * 1.1) ) * .95, GOLD * bright); c.lay(low * np.maximum(step(.13, .08, h), step(.9, .95, h)), GOLD * .9 * bright)
        b_ = np.abs(c.t / 2.15 - np.round(c.t / 2.15)) * 2.15; on = ~low; c.lay(on, green * .5); c.lay(on * step(.25, .1, b_ - .25 - .62 * h), np.where((np.round(c.t / 2.15) % 2 == 0)[:, None], blue * 1.15, green * 1.2)); c.lay(on * step(.16, .06, np.abs(b_ - .25 - .62 * h)), rgb(214, 206, 170) * bright); c.lies -= 1; c.edge = c.edge * 0 + 9
    return paint
def signs(seed=3, wide=4., foot=0., high=4., bright=1.):
    """Painted beams of a round hall: green, in each field an upright golden sign between thin lines, brackets in blue above"""
    green, blue = rgb(34, 92, 76) * bright, rgb(40, 74, 128) * bright
    def paint(c):
        v = (c.c - foot) / high; u = np.abs(c.t / wide - np.floor(c.t / wide) - .5) * wide; c.lay(c.all, green, .7); low = v < .62; h = v / .62; c.lay(low * step(.3, .18, np.abs(u - wide * .44)), rgb(20, 54, 52) * bright); c.lay(low * step(1., .8, np.maximum(u / (wide * .2), np.abs(h - .5) / .34)), GOLD * .9 * bright); c.lay(low * step(1., .7, np.maximum(u / (wide * .1), np.abs(h - .5) / .2)), green * .7)
        c.lay(low * np.maximum(step(.1, .05, h), step(.93, .98, h)), GOLD * .85 * bright); b_ = np.abs(c.t / (wide / 2) - np.round(c.t / (wide / 2))) * wide / 2; w = (v - .62) / .38; c.lay(~low * 1., green * .45); c.lay(~low * step(.24, .1, b_ - .2 - .5 * w), np.where((np.round(c.t * 2 / wide) % 2 == 0)[:, None], blue, green * 1.1)); c.edge = c.edge * 0 + 9
    return paint
def red_wall(base=RED, top=None, seed=5):
    """Old plaster, washed red many times: large fields a little paler or browner, rain below the eaves, its foot bleached"""
    def paint(c): c.lay(c.all, base, .9); blotch(c, 1.13, .84, .09, seed, .8); blotch(c, 1.06, .94, .4, seed + 2, .6); c.lay(.28 * step(4, 0, c.s + 2.5 * (cloud(c.P, .5, seed, 2) - .5)) * (np.abs(c.N[:, 2]) < .5), rgb(196, 126, 104)); top is not None and streaks(c, top, .3, base * .5, 7., seed); c.lay(step(.4, .6, c.N[:, 2]), rgb(156, 146, 136) * (.30 + 1.3 * step(.35, .65, cloud(c.P, .9, seed + 9, 2)))[:, None]); c.lies -= .55 * step(.4, .6, c.N[:, 2])
    return paint
def marble(base=MARBLE, seed=3, joint=(7.5, 99.)):
    """White stone, old: grey where rain runs, warm in its corners"""
    def paint(c): c.lay(c.all, base, .8); blotch(c, 1.05, .9, .1, seed, .8); run = cloud(np.c_[c.t * 1.1, c.s * .15, 0 * c.t], 1., seed + 5, 2); c.lay(.34 * step(.52, .72, run) * (np.abs(c.N[:, 2]) < .5), base * V(.66, .64, .58)); joints(c, (joint[0], c.t, 0), (joint[1], c.s, 0), dark=.25, wide=.14)
    return paint
def brickwork(base=BRICK, size=(4.2, 1.7), seed=3, bond=.5):
    """Large grey bricks with pale joints, each of its own tone"""
    def paint(c):
        row = np.floor(c.s / size[1]); u = c.t / size[0] + bond * (row % 2); k = np.floor(u); tone = chance(k, row, seed=seed); d = np.minimum(np.abs(u - np.round(u)) * size[0], np.abs(c.s / size[1] - np.round(c.s / size[1])) * size[1]); c.lay(c.all, base, .9); c.col = c.col * (.86 + .24 * tone)[:, None] * mix(V(1, 1, 1.), V(1.03, .99, .92), tone); c.col = c.col * (1 - .34 * step(.2, .06, d))[:, None]; blotch(c, 1.06, .88, .09, seed)
    return paint
def paved(base=MARBLE * .93, size=(5.5, 4.), seed=4):
    def paint(c): row = np.floor(c.y / size[1]); u = c.x / size[0] + .5 * (row % 2); k = np.floor(u); c.lay(c.all, base, .85); d = np.minimum(np.abs(u - np.round(u)) * size[0], np.abs(c.y / size[1] - np.round(c.y / size[1])) * size[1]); c.col = c.col * ((.88 + .2 * chance(k, row, seed=seed)) * (1 - .3 * step(.2, .06, d)))[:, None]; blotch(c, 1.05, .9, .1, seed)
    return paint
def wood(base=rgb(124, 34, 26)): return lambda c: (c.lay(c.all, base, .6), blotch(c, 1.12, .86, .3, 4))
def charred(seed=2): return lambda c: (c.lay(c.all, rgb(52, 42, 36), .95), blotch(c, 1.5, .5, .5, seed), np.subtract(c.lies, 1, out=c.lies))


# ---------------------------------------------------------------- roofs
def _rise(inside, steep): return np.where(inside > 0, 1.9, steep) * inside      # only beside the strip: further up a roof may be as steep as it likes
def below(xs, ys, z, band=2.1, steep=.74, ends=True):
    """For `under` of a roof. The game lays a flat strip of the owner's colour on a house that soldiers hold, as a plate (xs: from, to; ys; z, each one pair, or two pairs for its two ends along y) whose middle lies inside the roof: what one sees of it is as wide as the roof stays away from its edge. ends: False where a gable stands in front of both ends. Out: f(x, y), the height that the roof may have there so that `band` of it is seen."""
    (a0, a1), (b0, b1) = (np.broadcast_to(np.array(xs, float), (2, 2))); z0, z1 = np.broadcast_to(np.array(z, float), 2)
    def high(x, y): t = (y - ys[0]) / (ys[1] - ys[0]); q = np.clip(t, 0, 1); inside = np.minimum(x - (a0 + (b0 - a0) * q), a1 + (b1 - a1) * q - x); inside = np.minimum(inside, np.minimum(y - ys[0], ys[1] - y)) if ends else inside; return z0 + (z1 - z0) * t + _rise(inside - band, steep)
    return high
def below_ring(r, z, band=1.7, steep=.66, mid=(0., 0.)): return lambda x, y: z + _rise(r - band - np.hypot(x - mid[0], y - mid[1]), steep)
def turned_half(mid): return put((*mid, 0), turned(('z', 180))) @ put((-mid[0], -mid[1], 0))
class Roof:
    """low, top: (half along x, half along y, height) of its eaves and of its upper end, a wall or (gable=) the ridge; the ridge runs along y. gable: the same where the slope at both ends stops and the gable stands on it. out: how much further the corners of the eaves stand out, along x and y; lift: how much higher. bend: how hollow it is. calm: from where on up the slope, 0 to 1, its corners no longer stand higher than the rest. sag: f(x, y) -> how far it has come down there, but nowhere below the height `least`, where it lies on a floor. under: f(x, y), a height that it does not pass (`below`). Sides: 0 looks to +x, 1 to +y, 2 to -x, 3 to -y."""
    def __init__(o, low, top, out=(3., 3.), lift=4., gable=None, bend=1.3, mid=(0., 0.), sag=None, sharp=1.9, least=-99., calm=1., under=None):
        o.calm, o.under = calm, under; o.low, o.top, o.out, o.lift, o.gable, o.mid, o.sag, o.sharp, o.least = low, top, out, lift, gable, mid, sag, sharp, least; full = low[0] - top[0]; o.part = (low[0] - gable[0]) / full if gable else 1.
        if gable: h, H = gable[2] - low[2], top[2] - low[2]; b = (H - h / o.part) / (1 - o.part); o.up = lambda v: (H - b) * v + b * v * v
        else: o.up = lambda v: (top[2] - low[2]) * v ** bend
        o.slope = math.hypot(1, (top[2] - low[2]) / full); o.end = [1., o.part, 1., o.part]
    def half(o, v):
        """How far it reaches along x and y, v of the way up"""
        a = o.low[0] + (o.top[0] - o.low[0]) * v; g = o.gable
        if not g: return a, o.low[1] + (o.top[1] - o.low[1]) * v
        return a, np.where(v < o.part, o.low[1] + (g[1] - o.low[1]) * np.minimum(v / o.part, 1), g[1] + (o.top[1] - g[1]) * np.clip((v - o.part) / (1 - o.part), 0, 1))
    def at(o, side, s, v, up=0., inn=0.):
        """On a side, s from -1 to 1 along it (against the clock), v of the way up, `up` above it"""
        s, v, up = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float), up); a, b = o.half(np.maximum(v, 0)); fade = np.clip(1 - v / (o.part * o.calm), 0, 1) ** 1.5; w = np.clip((np.abs(s) - .36) / .64, 0, 1) ** o.sharp * fade; ox, oy = o.out; over = np.minimum(v, 0) * (o.low[0] - o.top[0])
        x, y = (a + ox * w - over - inn, s * (b + oy * fade - over)) if side % 2 == 0 else (-s * (a + ox * fade - over), b + oy * w - over - inn); k = 1 if side < 2 else -1; x, y = o.mid[0] + k * x, o.mid[1] + k * y; z = o.low[2] + o.up(np.maximum(v, 0)) + o.lift * w + up; z = z if o.sag is None else np.maximum(z - o.sag(x, y), o.least + np.maximum(up, 0)); return np.stack([x, y, z if o.under is None else np.minimum(z, o.under(x, y) + up)], -1)
    def skin(o, side, paint):
        """c.t runs along the side, c.s up the slope from the eaves"""
        k = 1 if side < 2 else -1
        def coat(c): x, y = k * (c.a - o.mid[0]), k * (c.b - o.mid[1]); c.long = ((o.low[0] - o.top[0]) if side % 2 == 0 else (o.low[1] - (o.gable or o.top)[1]) / o.part) * o.slope; c.up = (o.low[0] - x) / (o.low[0] - o.top[0]) if side % 2 == 0 else (o.low[1] - y) / (o.low[1] - (o.gable or o.top)[1]) * o.part; c.hip = np.maximum(o.half(np.clip(c.up, 0, 1))[1 - side % 2] - np.abs(y if side % 2 == 0 else x), 0); c.t, c.s = (y, (o.low[0] + 3 - x) * o.slope) if side % 2 == 0 else (-x, (o.low[1] + 3 - y) * o.slope); paint(c)
        return coat
class Cone:
    """A round roof: from the radius r0 at z0 up to r1 at z1, hollow by `bend`, its edge turned up by `lift`; or by its outline, `form`: (radius, height) from the edge to the top, as a bell has it."""
    def __init__(o, low, top, bend=1.6, lift=.6, mid=(0., 0.), sag=None, form=None, under=None):
        o.under = under; (o.r0, o.z0), (o.r1, o.z1), o.mid, o.sag = low, top, mid, sag; v = np.linspace(0, 1, 80)
        if form is None: q = np.c_[o.r0 + (o.r1 - o.r0) * v, o.z0 + (o.z1 - o.z0) * v ** bend + lift * (1 - v) ** 6]
        else: p = np.array([low, *form, top], float); q = men.curve(np.linspace(0, 1, len(p)), np.c_[p, 0 * p[:, 0]][:, None, :], v)[:, 0, :2]; q[:, 0] = np.minimum.accumulate(q[:, 0])
        way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; o.long, o.v = way[-1], way / way[-1]; o.r, o.z = q.T
    def up(o, r): return np.interp(-r, -o.r, o.v)                        # how far up its slope this radius is, 0 to 1
    def at(o, a, v, up=0.):
        """a in turns"""
        a, v, up = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float), up); r, z = np.interp(v, o.v, o.r), np.interp(v, o.v, o.z) + up; x, y = o.mid[0] + r * np.cos(a * 2 * np.pi), o.mid[1] + r * np.sin(a * 2 * np.pi); z = z if o.sag is None else z - o.sag(x, y); return np.stack([x, y, z if o.under is None else np.minimum(z, o.under(x, y) + up)], -1)

def holed(sheets, holes, seed=1, least=4):
    """Takes whole fields out of nets where a hole (x, y, radius) is; none is left that holds on to fewer than `least` others"""
    for sh in sheets:
        n = len(sh.tri) // 2; mid = sh.at[sh.tri].mean(1); mid = (mid[:n] + mid[n:]) / 2; gone = np.zeros(n, bool)
        for x, y, r in holes: gone |= np.hypot(mid[:, 0] - x, mid[:, 1] - y) < r * (.74 + .52 * men.noise(mid * 1., .9, seed))
        left = ~gone; corners = [set(sh.tri[k]) | set(sh.tri[k + n]) for k in range(n)]; group = np.full(n, -1)
        for k in np.nonzero(left)[0]:
            if group[k] >= 0: continue
            todo, found = [k], []; group[k] = k
            while todo:
                i = todo.pop(); found.append(i)
                for j in np.nonzero(left & (group < 0))[0]:
                    if corners[i] & corners[j]: group[j] = k; todo.append(j)
            if len(found) < least: left[found] = False
        sh.tri = sh.tri[np.r_[left, left]]
    return [sh for sh in sheets if len(sh.tri)]
def under(seed=3, gap=2.6):
    """What one sees in a hole of a roof: charred rafters over the dark, bits of board on them"""
    def paint(c): on = step(.62, .42, np.abs(c.t / gap - np.round(c.t / gap)) * gap); bits = step(.56, .6, cloud(c.P, .33, seed, 2)); c.lay(c.all, DARK * .35, .95); c.lay(bits, rgb(84, 72, 60)); c.lay(on, rgb(136, 116, 96) * 1.15 * (.6 + .8 * chance(np.round(c.t / gap), seed=seed))[:, None]); c.lies -= 1.2; c.bare = c.all; c.edge = c.edge * 0 + 9
    paint.sooted = True; return paint
BEAST = solid([[(x * k, y * k, z) for x, y in ((-.42, -.36), (.5, -.36), (.5, .36), (-.42, .36))] for z, k in ((-.3, 1.), (.55, .8), (1.15, .5))], 0)
OWL = [(-1.7, -.4), (1.25, -.4), (1.5, 1.4), (1.35, 2.7), (.75, 3.8), (-.3, 4.4), (-1.25, 4.2), (-1.6, 3.5), (-1.05, 3.35), (-.55, 2.8), (-.75, 1.9), (-1.9, 1.3)]
def roofed(b, o, paint=None, edge=None, rim=None, holes=(), beasts=3, ridge=True, owls=(1, 1), crest_={}, sides=(0, 1, 2, 3), thick=1.7, fine=1., wall=None, lost={}, hip=.62, cols=None, rows=None):
    """lost: {hip: from where on it is left, 0 to 1}; a hip lies between side i and the next. holes: (x, y, radius) in the tiles. rim: paint of ridges and hips. wall: (half along x, half along y), where the boards below the eaves begin. cols, rows: how fine its nets are."""
    paint, edge, rim = paint or glazed(), edge or eave_ends(), rim if rim is not None else YELLOW * .9; fineness = bool(holes) or o.sag is not None; s0 = np.array([-1, -.86, -.7, -.5, 0, .5, .7, .86, 1]) if not fineness else np.linspace(-1, 1, cols or 23); half_turn = turned_half(o.mid); plain = not fineness and not b.fires
    for side in sides:
        if plain and side > 1 and side - 2 in sides: continue            # both sides that look away from each other have one picture
        places = [np.eye(4), half_turn] if plain and (side + 2) % 4 in sides else [np.eye(4)]; v = np.linspace(0, o.part, rows or (7 if fineness else 5)); v = np.r_[v, np.linspace(o.part, 1, 6 if fineness else 4)[1:]] if side % 2 == 0 and o.gable else v; s = s0 if side % 2 == 0 or not fineness else np.linspace(-1, 1, max(9, int(len(s0) * o.low[0] / o.low[1]) | 1)); net = sheet_up(o.at(side, s[None], v[:, None]))
        if holes: net = holed(net, holes); below = sheet_up(o.at(side, s[None], v[:, None], -.9)); mid = below[0].at[below[0].tri].mean(1); below[0].tri = below[0].tri[np.any([np.hypot(mid[:, 0] - x, mid[:, 1] - y) < 1.5 * r + 1.5 for x, y, r in holes], 0)]; len(below[0].tri) and b.add(below, o.skin(side, under()), fine=.7 * fine)
        b.add(net, o.skin(side, paint), places, fine=fine); line = o.at(side, s, 0.); w = o.at(side, s, .08); out = unit((line - w) * (1, 1, 0)); gone = [any(math.hypot(*(q[:2] - h[:2])) < h[2] * .9 for h in holes) for q in (line[:-1] + line[1:]) / 2]
        strips = [grid(np.stack([line[i:j + 1], line[i:j + 1] - (0, 0, thick)]), np.stack([out[i:j + 1]] * 2)) for i, j in stretches(gone)]
        def ends(c, side=side): k = 1 if side < 2 else -1; c.t = k * (c.b - o.mid[1] if side % 2 == 0 else o.mid[0] - c.a); edge(c)
        for sh in strips: b.add([sh], lambda c, sh=sh, ends=ends: (setattr(c, 's', down(c, sh)), ends(c)), places, fine=fine)
        if wall: a, e = wall; W = np.array([(o.mid[0] + (1 if side < 2 else -1) * (a if side % 2 == 0 else -q * a), o.mid[1] + (1 if side < 2 else -1) * (q * e if side % 2 == 0 else e), o.low[2] - .3) for q in s]); b.add([grid(np.stack([line - (0, 0, thick - .1), W]), np.broadcast_to(V(0, 0, -1.), (2, len(s), 3)))], lambda c: (c.lay(c.all, rgb(40, 62, 54)), np.subtract(c.lies, 1, out=c.lies)), places, fine=.35)
    for i in range(4):                                                   # the hips, and with a gable its edge up to the ridge
        if lost.get(i, 0) >= 1: continue
        long = o.part; v = np.linspace(lost.get(i, 0) * long, long, 6); path = o.at(i, 1., v, .3); tip = path[0] + unit((path[0] - path[1]) * (1, 1, 0)) * .9 + (0, 0, 1.3 if i not in lost else -.8); b.tube(np.r_[tip[None], path], np.r_[hip * .45, np.full(6, hip)], ridge_tiles(rim), 5, fine=.7)
        if beasts and i not in lost: d = unit((path[0] - path[2]) * (1, 1, 0)); R = np.stack([d, V(-d[1], d[0], 0), V(0, 0, 1)], 1); M = [put(o.at(i, 1., (.05 + .085 * k) * long, .8), R) for k in range(beasts)]; b.share(BEAST, rim, M, fine=.8)
    if o.gable:
        for i in range(4): v = np.linspace(o.part, 1, 4); side = (i // 2) * 2; s = 1. if i % 2 == 0 else -1.; b.tube(o.at(side, s * 1.0, v, .25), np.full(4, hip * 1.05), rim, 5, fine=.7)
        for y in (1, -1):                                                # the gables, set back below the edge of the tiles
            v = np.linspace(o.part, 1, 5); g = o.at(0 if y > 0 else 2, 1., v, -.5); h = o.at(2 if y > 0 else 0, -1., v, -.5); at = np.r_[h, g[::-1]]; at[:, 1] = o.mid[1] + y * (o.gable[1] - 1.); q = np.c_[-y * (at[:, 0] - o.mid[0]), at[:, 2]]; M = np.eye(4); M[:3, :3] = np.stack([V(-y, 0, 0), V(0, 0, 1), V(0, y, 0)], 1); M[:3, 3] = (o.mid[0], o.mid[1] + y * (o.gable[1] - 1.), 0); b.add([panel(M, q)], gable_board(o.gable[2], o.top[2], o.gable[0], o.mid[0]), fine=1.2); foot = [o.mid[0] - o.gable[0] * .96, o.mid[0] + o.gable[0] * .96]; f = o.at(0 if y > 0 else 2, 1., o.part)[2], o.at(2 if y > 0 else 0, -1., o.part)[2]; f = f if y < 0 else f[::-1]; b.bar((foot[0], o.mid[1] + y * (o.gable[1] - .35), f[0] - .6), (foot[1], o.mid[1] + y * (o.gable[1] - .35), f[1] - .6), [(-.8, 0), (.8, 0), (.6, 1.7), (-.6, 1.7)], rim, w=.15, fine=.7)
            for e in (g, h): e = e.copy(); e[:, 1] = o.mid[1] + y * (np.abs(e[:, 1] - o.mid[1]) + .05); b.add([grid(np.stack([e + (0, 0, .4), e - (0, 0, 1.2)]), np.broadcast_to(V(0, y, 0), (2, 5, 3)))], wood(rgb(128, 32, 24)), fine=.8)
    if ridge: crest(b, o, rim, owls, **crest_)
def body(b, o, less=.7):
    """The simple body of a roof that throws its shadow, a little below its tiles"""
    v = np.array([.05, o.part * .97]); a, e = o.half(v); z = o.low[2] + o.up(v); rings = [[(x, y, h) for x, y in rect(a[i] - .8, e[i] - .6, o.mid)] for i, h in enumerate(z - less)] + ([[(x, y, o.top[2] - 1.) for x, y in rect(.8, o.top[1] - .6, o.mid)]] if o.gable else []); sag = o.sag or (lambda x, y: 0)
    b.throws(solid([[(x, y, h - sag(x, y)) for x, y, h in r] for r in rings], 0))
def down(c, sh):
    """How far below the upper edge of a strip a point is"""
    up = sh.at[:len(sh.at) // 2]; q = np.stack([c.a, c.b, c.c], -1); d = np.diff(up, axis=0); best = np.full(len(q), 1e9); out = np.zeros(len(q))
    for a, e in zip(up, d): t = np.clip(((q - a)[:, :2] @ e[:2]) / max(e[:2] @ e[:2], 1e-9), 0, 1); p = a + t[:, None] * e; r = np.linalg.norm((q - p)[:, :2], axis=1); new = r < best; out = np.where(new, p[:, 2] - q[:, 2], out); best = np.where(new, r, best)
    return out
def stretches(gone):
    """Runs of fields that are left: (first corner, last corner)"""
    k = np.nonzero(np.diff(np.r_[1, np.array(gone, int), 1]))[0].reshape(-1, 2); return [(a, e) for a, e in k]
def gable_board(z0, z1, wide, mid=0.):
    """Red boards, on them golden knots round a ring, and a golden line along the edge"""
    def paint(c): c.lay(c.all, rgb(150, 40, 30) * 1.15, .7); u, v = c.a - mid, c.c - z0; m = (z1 - z0) * .36; k = np.minimum(.8, 9 / (z1 - z0)); ring = np.hypot(u, v - m); a = np.arctan2(v - m, u); c.lay(step(.3, .12, np.abs(ring - 2.5)), GOLD); c.lay(step(.85, .6, ring), GOLD); c.lay(step(.62, .4, np.hypot((ring - 2.5) * 1., ((a * 6 / 2 / np.pi) % 1 - .5) * 2 * np.pi / 6 * 2.5)), GOLD * 1.05); [c.lay(step(.6, .35, np.hypot(np.abs(u) - x, v - y)), GOLD * .95) for x, y in ((wide * .45, 1.5), (wide * .68, 1.3), (wide * .22, 1.6), (wide * .18, m + 4.2))]; c.lay(.5 * step(1.2, .2, c.edge), rgb(96, 24, 20))
    return paint
def ridge_tiles(base): return lambda c: (c.lay(c.all, base, .55), blotch(c, 1.16, .8, .28, 5, .8), c.lay(.3 * step(.56, .68, cloud(c.P, .5, 12, 2)), base * V(.62, .8, .8)))
def crest(b, o, rim, owls=(1, 1), high=1.9, wide=.85, rise=.5, owl=1.):
    """The ridge: a low wall of tiles with a pale lid, and at each end the beast that bites into it"""
    L = o.top[1]; ys = np.linspace(-L, L, 7 if o.sag is None else 11); z = lambda y: o.at(0, y / L * .999, 1.)[2]; prof = [(-wide, -.5), (wide, -.5), (wide * .86, high * .72), (wide * 1.12, high * .74), (wide * 1.12, high), (-wide * 1.12, high), (-wide * 1.12, high * .74), (-wide * .86, high * .72)]
    def lid(c): ridge_tiles(rim)(c); joints(c, (2.6, c.b, 0), dark=.28, wide=.2); blotch(c, 1.12, .88, .2, 3); c.lay(.35 * (c.LN[:, 2] > .7), np.minimum(rim * 1.25, 1))
    b.add(solid([[(o.mid[0] + x, o.mid[1] + y, z(y) + h + rise * abs(y / L) ** 4) for x, h in prof] for y in ys], .12), lid, fine=.9)
    for k, on in zip((1, -1), owls):
        if on: y = k * (L - .9); b.add(solid([[(o.mid[0] + x, o.mid[1] + y + k * u * owl, z(y) + .5 + h * owl) for u, h in OWL[::1]] for x in (-.75, .75)], .16), lambda c: (c.lay(c.all, rim, .5), blotch(c, 1.2, .74, .5, 9), c.lay(.3 * step(.5, .62, cloud(c.P, .8, 4, 2)), rgb(88, 118, 70))), fine=1.1)


# ---------------------------------------------------------------- round halls
def around(paint, turn, mid=(0., 0.)):
    """The same paint laid round an upright axis: c.t goes round, `turn` long in all; c.s and c.c are heights"""
    def skin(c): c.t, c.s = (np.arctan2(c.b - mid[1], c.a - mid[0]) / 2 / np.pi) % 1 * turn, c.c; paint(c)
    return skin
def turning_(n, k, mid=(0., 0.)): return put((*mid, 0)) @ put(turn=turned(('z', 360. * k / n))) @ put((-mid[0], -mid[1], 0))
def drum(b, profile, paint, n=12, cols=3, mid=(0., 0.), gone=(), **k):
    """A round wall: (height, radius) from below to above, made of n pieces that share a picture. gone: pieces that are missing"""
    p = np.array(profile, float); a = np.linspace(0, 1. / n, cols + 1) * 2 * np.pi; net = np.array([np.c_[mid[0] + r * np.cos(a), mid[1] + r * np.sin(a), np.full(cols + 1, z)] for z, r in p]); d = np.gradient(p, axis=0); no = np.array([unit(np.c_[np.cos(a) * dz, np.sin(a) * dz, np.full(cols + 1, -dr)]) for dz, dr in d]); b.share([grid(net, no)], paint, [turning_(n, i, mid) for i in range(n) if i not in gone], **k)
def coned(b, o, count, paint=None, edge=None, holes=(), n=12, cols=3, rows=5, thick=1.7, wall=None, fine=1.):
    """A whole round roof with `count` rows of tiles on it. wall: the radius where the boards below the eaves begin"""
    pitch = 2 * np.pi * o.r0 / count; turn = count * pitch; paint, edge = paint or glazed(BLUE, pitch), edge or eave_ends(BLUE, pitch); torn_ = bool(holes) or o.sag is not None; v = np.linspace(0, 1, rows if not torn_ else 10)[:, None]
    def skin(c): r = np.hypot(c.a - o.mid[0], c.b - o.mid[1]); c.up, c.long, c.hip = o.up(r), o.long, 99.; c.t, c.s = (np.arctan2(c.b - o.mid[1], c.a - o.mid[0]) / 2 / np.pi) % 1 * turn, c.up * o.long; paint(c)
    def rim_(a): c_ = o.at(a, 0.); out = np.stack([np.cos(a * 2 * np.pi), np.sin(a * 2 * np.pi), 0 * a], -1); return grid(np.stack([c_, c_ - (0, 0, thick)]), np.stack([out, out])), c_
    def ends(c, sh): c.t = (np.arctan2(c.b - o.mid[1], c.a - o.mid[0]) / 2 / np.pi) % 1 * turn; c.s = down(c, sh); edge(c)
    if not torn_: a = np.linspace(0, 1. / n, cols + 1); at = [turning_(n, k, o.mid) for k in range(n)]; pieces = [(a, at)]
    else: pieces = [(np.linspace(k / 4., (k + 1) / 4., 13), [np.eye(4)]) for k in range(4)]
    for a, at in pieces:
        net = sheet_up(o.at(a[None], v))
        if holes: net = holed(net, holes); below = sheet_up(o.at(a[None], v, -.9)); mid = below[0].at[below[0].tri].mean(1); below[0].tri = below[0].tri[np.any([np.hypot(mid[:, 0] - x, mid[:, 1] - y) < 1.5 * r + 1.5 for x, y, r in holes], 0)]; len(below[0].tri) and b.add(below, lambda c: (setattr(c, 't', np.arctan2(c.b - o.mid[1], c.a - o.mid[0]) * o.r0 * .7), under()(c)), fine=.7 * fine)
        net and b.share(net, skin, at, fine=fine); sh, line = rim_(a); gone = [any(math.hypot(*(q[:2] - h[:2])) < h[2] * .9 for h in holes) for q in (line[:-1] + line[1:]) / 2]
        for i, j in stretches(gone): sh, _ = rim_(a[i:j + 1]); b.share([sh], lambda c, sh=sh: ends(c, sh), at, fine=fine)
        if wall: W = np.stack([o.mid[0] + wall * np.cos(a * 2 * np.pi), o.mid[1] + wall * np.sin(a * 2 * np.pi), 0 * a + o.z0 - .3], -1); b.share([grid(np.stack([line - (0, 0, thick - .1), W]), np.broadcast_to(V(0, 0, -1.), (2, len(a), 3)))], lambda c: (c.lay(c.all, rgb(40, 62, 54)), np.subtract(c.lies, 1, out=c.lies)), at, fine=.35)
def round_body(b, o, less=.7, n=14):
    sag = o.sag or (lambda x, y: 0); q = []
    for v in (.05, .5, .97): p = o.at(np.arange(n) / n, v) - (0, 0, less); mid = V(*o.mid, 0); p[:, :2] = mid[:2] + (p[:, :2] - mid[:2]) * .97; q.append(p)
    b.throws(solid(q, 0))


# ---------------------------------------------------------------- walls, columns, marble
def balustrade(b, runs_, z, high=3., gap=6.5, paint=None, free=None, gone=0., seed=3):
    """Marble railings along paths of (x, y): posts with caps, a carved slab between them, a hand rail. free: f(x, y), whether it still stands there. gone: the share of its slabs that a blast has thrown out, and a third as many of its posts; the others lean"""
    white = paint or marble(MARBLE * 1.02); free = free or (lambda x, y: True); posts, n, luck = [], 0, np.random.default_rng(seed)
    def carved(c): white(c); u = np.abs(c.t / 2.1 - np.round(c.t / 2.1)) * 2.1; h = c.z - z; c.lay(.86 * (np.abs(c.N[:, 2]) < .5) * step(.86, .7, np.maximum(u / .84, np.abs(h - high * .42) / (high * .3))), MARBLE * .34)
    for path in runs_:
        for a, e in zip(path, path[1:]):
            a, e = V(*a), V(*e); long = math.dist(a, e); k = max(1, round(long / gap)); at = [a + (e - a) * i / k for i in range(k + 1)]; posts += [q for q in at if free(*q) and not luck.uniform() < gone * .34]; out_ = luck.uniform(0, 1, k) < gone; i = 0
            while i < k:
                j = i
                while j < k and not out_[j] and free(*((at[j] + at[j + 1]) / 2)): j += 1
                if j > i: d = at[j] - at[i]; M = along((*at[i], 0), (*at[j], 0)); l = np.linalg.norm(d); b.box((0, l), (-.28, .28), (z - .3, z + high * .74), carved, at=[M], w=.06, fine=1.1); b.box((0, l), (-.42, .42), (z + high * .76, z + high * .94), white, at=[M], w=.08, fine=.8)
                i = max(j, i + 1)
    posts = np.unique(np.round(np.array(posts).reshape(-1, 2), 2), axis=0); len(posts) and b.share(solid([[(x * q, y * q, h) for x, y in ((-.55, -.55), (.55, -.55), (.55, .55), (-.55, .55))] for h, q in ((-.3, 1), (high * .98, 1), (high * 1.0, .7), (high * 1.16, .45))], 0), white, [put((*q, z), turned(('x', luck.normal(0, 9)), ('y', luck.normal(0, 9)))) if gone else put((*q, z)) for q in posts], fine=.9)
def stairs(b, M, wide, high, deep, n=6, rail=3.):
    """A flight that goes up along X of M, between two cheeks of marble with a rail on each. M: its foot, in the middle"""
    white = marble(MARBLE * 1.02); tread = lambda c: (marble(MARBLE * .97, joint=(3.1, 99))(c), np.multiply(c.col, np.where(np.abs(c.LN[:, 0]) > .6, .62, 1.)[:, None], out=c.col))
    b.add(solid([[(x, y, h) for x, h in [(0, -2.)] + [q for i in range(n) for q in ((deep * i / n, high * (i + 1) / n), (deep * (i + 1) / n, high * (i + 1) / n))] + [(deep, -2.)]] for y in (-wide / 2 + .5, wide / 2 - .5)], 0), tread, M, fine=.9)
    for s in (-1, 1): b.add(solid([[(x, s * (wide / 2 - .1) + y, h) for x, h in ((-.2, -2), (deep, -2), (deep, high + rail), (deep - 1, high + rail), (.9, rail * .95), (-.2, rail * .95))] for y in (-.4, .4)], .12), lambda c: (white(c), c.lay(.6 * (np.abs(c.LN[:, 1]) > .7) * step(.55, .35, np.abs(c.c - 1.9 - np.maximum(c.a - .9, 0) * high / (deep - 1.9) + .35)) * (c.a > .8) * (c.a < deep - .8), MARBLE * .5)), M, fine=.9)
def on_side(plan, side, at, z=0., off=0.):
    """A place on a side of an outline: X along it, Y up, Z out of it"""
    q = flatly(plan); a, e = q[side], q[(side + 1) % len(q)]; d = unit(e - a); M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1); M[:3, 3] = (*(a + d * at + V(d[1], -d[0]) * off), z); return M
def leafed(wide, high, kind='lattice', wood_=rgb(146, 38, 28)):
    """What fills a bay between two columns, u from its left and v from below: `door`, two wings with golden studs; `open`, one looks into the dark between two wings; `lattice`, four wings with a fine grating above and a carved panel below"""
    def paint(c, u, v):
        if kind == 'open': k = np.abs(u / wide - .5) * 2; c.lay(c.all, rgb(44, 26, 22) * (.5 + .7 * v / high)[:, None], .9); c.lay(step(.16, .1, v / high + .1 * k), rgb(150, 142, 130) * .8); c.lay(step(.74, .8, k) * (v < high * .93), wood_ * .8); c.lay(step(high * .9, high * .93, v), rgb(36, 88, 92)); c.lay(step(.24, .1, np.abs(v - high * .9)), GOLD * .9); c.lies -= .6; return
        c.lay(c.all, wood_, .6); n = 2 if kind == 'door' else 4; w = wide / n; a = u % w; near = np.minimum(a, w - a); c.col = c.col * (1 - .55 * step(.22, .1, near))[:, None]
        if kind == 'door': q = np.hypot((a - .7) % 1.25 - .62, (v - .4) % 1.25 - .62); c.lay(step(.36, .24, q) * (near > .35) * (v < high - .6), GOLD * 1.05); c.lay(step(.5, .36, np.hypot(np.abs(u - wide / 2) - .75, v - high * .45)), GOLD * .7)
        else: top = (v > high * .36) * (v < high - .55) * (near > .42); bars = np.minimum(np.abs(a / .95 - np.round(a / .95)), np.abs(v / .95 - np.round(v / .95))) * .95; c.lay(top, rgb(76, 24, 20)); c.lay(top * step(.26, .14, bars), rgb(162, 62, 40)); low = (v > .7) * (v < high * .3) * (near > .5); c.lay(low * step(.16, .06, np.abs(np.minimum(np.minimum(v - .7, high * .3 - v), near - .5) - .2)), GOLD * .9)
        c.lies -= .5
    return paint
def bays(b, plan, side, n, z, doors=(), wide=None, r=.8, gap=0., col=None, kinds=None, free=None):
    """n bays along a side of an outline, a column between each two and at its ends; doors: which bays have one, the others (kinds=) `lattice` or None, bare wall. gap: how far the first column stands from the corner."""
    q = flatly(plan); long = np.linalg.norm(q[(side + 1) % len(q)] - q[side]) - 2 * gap; w = long / n; posts = [on_side(plan, side, gap + w * i, z[0], .1) for i in range(n + 1)]; free = free or (lambda M: True)
    b.share(soft(men.pipe([(0, 0, 0), (z[1] - z[0], 0, 0)], [r, r], 7, up=(.01, .02, 1), close=(False, False)), True), col or wood(rgb(150, 36, 28)), [M @ put(turn=turned(('z', 90))) for M in posts if free(M)], fine=.8)
    for i in range(n):
        kind = 'door' if i in doors else kinds[i] if isinstance(kinds, (list, tuple)) else kinds; M = on_side(plan, side, gap + w * (i + .5), z[0], .18); h = z[1] - z[0] - .3; a = w / 2 - r * .7
        if kind and free(M): b.share([panel(np.eye(4), [(-a, .2), (a, .2), (a, h), (-a, h)])], lambda c, a=a, h=h, kind=kind: leafed(2 * a, h - .2, kind)(c, c.a + a, c.b - .2), [M], fine=1.15)


# ---------------------------------------------------------------- what is broken
def droop(*spots):
    """For `sag`: (x, y, radius, how deep) where a roof has come down"""
    return lambda x, y: sum(d * np.exp(-((x - u) ** 2 + (y - w) ** 2) / r ** 2) for u, w, r, d in spots)
def wreckage(tones, seed=3, size=2.2, dark=.9, dust=.38, deep=0.):
    """Broken tiles, bricks and plaster heaped up: crooked pieces of these tones, black between them. dust: how much of the same grey lies on all; deep: how dark some of its fields are"""
    def paint(c):
        c.lay(c.all, COAL * 2.2, .95)
        for k, (big, part) in enumerate(((size, .95), (size * .55, .5))): joint, who = splinters(c, big, seed + k, max(.3, .13 * big)); there = (who > 1 - part) * step(.9, .3, joint); tone = np.array(tones)[np.clip((who - 1 + part) / part * len(tones), 0, len(tones) - 1).astype(int)]; c.col = mix(c.col, tone * (.7 + .5 * chance(np.floor(who * 977), seed=seed))[:, None], dark * there)
        if deep: joint, who = splinters(c, size * .27, seed + 5, size * .09); c.col = mix(c.col, c.col * 0 + rgb(150, 147, 140) * (.25 + 1.05 * chance(np.floor(who * 977), seed=seed + 6))[:, None], .85 * (who > .58) * step(.9, .3, joint)); c.col = c.col * (.55 + .9 * cloud(c.P, 1.1, seed + 7, 2))[:, None]
        c.col = mix(c.col, rgb(126, 114, 98), dust) * ((.55 + .8 * cloud(c.P, .16, seed + 3, 3)) * (1 - deep * step(.56, .42, cloud(c.P, .075, seed + 9, 3))))[:, None]; c.lies -= .55; c.bare = c.all * .8
    return paint
def ruins_of(tones, tile, seed=3, sizes=((9.5, .46), (5.2, .46), (2.7, .42))):
    """A great heap as one knows it: blocks as large as a door beside crumbs, each lit from its own side, black hollows between them, and all through it fields of the roof that has come down, rows of tiles at every angle. tones: of the blocks; tile: of the tiles"""
    def paint(c):
        c.lay(c.all, COAL * 1.5, .95); hollow = cloud(c.P, .085, seed + 9, 3); there_ = cloud(c.P, .05, seed + 4, 2)
        for k, (big, part) in enumerate(sizes):
            joint, who = splinters(c, big, seed + k, .07 * big); pick = np.floor(who * 977); on = (who > 1 - part - .25 * (there_ - .5) * (-1) ** k) * step(.62, .38, joint); tone = np.array(tones)[(chance(pick, seed=seed + 20) * len(tones) * .999).astype(int)]; a = chance(pick, seed=seed + 21) * 2 * np.pi; way = c.x * np.cos(a) + c.y * np.sin(a) + c.z * .4; lit = .62 + .62 * chance(pick, seed=seed + 22) + .20 * np.sin(way * 3.4 / big + who * 40)
            col = tone * (lit * (.82 + .36 * cloud(c.P, .9, seed + 6, 2)))[:, None]; roof = (chance(pick, seed=seed + 23) > (.76 if big > 3 else .88)); rows = ridges(way, 2.3 if big > 3 else 1.5); col = np.where(roof[:, None], tile * ((.34 + .80 * rows ** .7) * (.75 + .5 * chance(pick, seed=seed + 24)))[:, None], col); c.col = mix(c.col, col, .96 * on)
        c.col = c.col * (1 - .78 * step(.47, .36, hollow))[:, None]; c.col = mix(c.col, rgb(132, 124, 112) * (.5 + .9 * cloud(c.P, .5, seed + 7, 2))[:, None], .34 * step(.58, .7, hollow)); c.lies -= .55; c.bare = c.all * .8
    return paint
def lumps(b, spots, paint, seed=1, n=3):
    """Blocks of wall with corners broken off, each at a place (x, y, z) and so large: n shapes by turns. paint: one, or one for each shape"""
    g = np.random.default_rng(seed); places = [[] for _ in range(n)]
    for i, (x, y, z, w) in enumerate(spots): M = put((x, y, z), turned(('x', g.uniform(-38, 38)), ('y', g.uniform(-38, 38)), ('z', g.uniform(0, 360)))); M[:3, :3] *= V(w, w * g.uniform(.55, .95), w * g.uniform(.5, .9)); places[i % n].append(M)
    for i, q in enumerate(places):
        if q: o = ragged(0, 0, (.66, .56), seed + i, 6, .42); a, e = g.uniform(-.14, .14, (2, 2)); b.add(solid([np.c_[o * k + d, np.full(6, z) + .07 * g.uniform(-1, 1, 6)] for z, k, d in ((-.42, .8, a), (.05, 1., 0 * a), (.44, .68, e))], .06 * .5), paint[i % len(paint)] if isinstance(paint, (list, tuple)) else paint, q, fine=.8)
def tiled(b, spots, paint, size=(11., 8.), seed=1, n=3, pitch=2.7, thick=.9, sag=1.2):
    """Broken fields of a roof with their tiles on: (x, y, z, how large, turned about z, leaning along its rows, leaning across them). paint: as `glazed` makes it; below and at the broken edge charred boards"""
    places = [[] for _ in range(n)]
    for i, (x, y, z, w, turn, down_, side) in enumerate(spots): M = put((x, y, z), turned(('x', side), ('y', down_), ('z', turn))); M[:3, :3] *= V(w, w, w); places[i % n].append(M)
    for i, q in enumerate(places):
        if not q: continue
        g = np.random.default_rng(seed + i); a, e = size; u, v = np.linspace(-1, 1, 7), np.linspace(-1, 1, 6); bend = lambda x, y: -sag * ((x / a * 2) ** 2 * .6 + (y / e * 2) ** 2 * .5) + .5 * np.sin(x * .7 + i); net = np.array([[(x * a / 2 * (1 + .30 * g.uniform(-1, .6) * (abs(x) > .9)), y * e / 2 * (1 + .30 * g.uniform(-1, .6) * (abs(y) > .9)), 0.) for y in v] for x in u]); net[..., 2] = bend(net[..., 0], net[..., 1]); top = sheet_up(net)
        for sh in top: k = len(sh.tri) // 2; gone = np.zeros(k, bool); gone[[0, 4 - i, k - 1 - i]] = True; sh.tri = sh.tri[~np.r_[gone, gone]]
        def skin(c): c.t, c.s = c.b, c.a; paint(c); c.col = c.col * (.5 + .7 * cloud(c.P, .22, seed + 5, 3))[:, None]; c.lay(.8 * step(.62, .7, cloud(c.P, .3, seed + 6, 3)), COAL * 1.4)
        b.add(top, skin, q, fine=1.); ring = np.concatenate([net[0, :-1], net[:-1, -1], net[-1, :0:-1], net[:0:-1, 0]]); ring = np.r_[ring, ring[:1]]; out = unit((ring - (0, 0, 0)) * (1, 1, 0)); b.add([grid(np.stack([ring, ring - (0, 0, thick)]), np.stack([out, out]))], charred(seed), q, both=True, fine=.6)
def posts(b, ends, r=1.05, paint=None):
    """Columns that lie and lean in a heap, from a to e; their ends are burnt"""
    groups = {}
    for a, e in ends: groups.setdefault(round(math.dist(a, e)), []).append(along(a, e))
    red = paint or wood(rgb(160, 40, 32))
    for l, q in groups.items(): b.add(soft(men.pipe([(0, 0, 0), (l, 0, 0)], [r, r], 7, up=(.01, .02, 1)), True), lambda c, l=l: (red(c), c.lay(step(l - 3.5, l - .5, c.a + 2. * (cloud(c.P, .5, 3, 2) - .5)) + step(2.5, .5, c.a), COAL * 1.5), np.subtract(c.lies, .6, out=c.lies)), q, fine=.9)
def timbers(b, at, r, n, long=(7., 15.), z=(0., 5.), seed=5, thick=.45, rise=.5, paint=None):
    """Charred beams that stick out of a heap"""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = {}
    for i in range(n): a = g.uniform(0, 2 * np.pi); q = g.uniform(.1, .9); p = V(at[0] + rx * q * math.cos(a), at[1] + ry * q * math.sin(a), at[2] + g.uniform(*z)); d = unit(V(*g.uniform(-1, 1, 2), g.uniform(-.1, rise))); l = round(g.uniform(*long)); places.setdefault(l, []).append(along(p - d * l / 2, p + d * l / 2))
    for l, q in places.items(): b.add(solid([[(x, y, w) for y, w in ((-thick, -thick), (thick, -thick), (thick, thick), (-thick, thick))] for x in (0, l)], 0), paint or charred(seed), q, fine=.5)
def strewn(b, plan, n, tones, out=(1., 9.), z=.1, size=(1.2, 3.), seed=2):
    """Broken pieces on the ground round a house, in clumps"""
    g = np.random.default_rng(seed); q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); end = np.cumsum(long); mid = g.uniform(0, end[-1], max(3, n // 9)); places = [[] for _ in tones]
    for i in range(n): s = (g.uniform(0, end[-1]) if i % 3 == 0 else mid[i % len(mid)] + g.normal(0, 4.5)) % end[-1]; k = min(int(np.searchsorted(end, s)), len(q) - 1); u = unit(d[k]); far = out[0] + (out[1] - out[0]) * g.uniform(0, 1) ** 1.6; w = g.uniform(*size); M = put((*(q[k] + u * (s - end[k] + long[k]) + V(u[1], -u[0]) * far), z + .1 * w), turned(('x', g.uniform(-28, 28)), ('y', g.uniform(-28, 28)), ('z', g.uniform(0, 360)))); M[:3, :3] *= V(w, w * g.uniform(.45, 1), 1); places[i % len(tones)].append(M)
    for i, (q, tone) in enumerate(zip(places, tones)):
        if q: o = ragged(0, 0, (.62, .5), seed + i, 4, .25); b.add([panel(put((0, 0, .3)), o), rim(put((0, 0, .3)), o, .6)], lambda c, tone=tone, i=i: (c.lay(c.all, mix(tone, rgb(120, 108, 94), .4), .9), np.multiply(c.col, (.72 + .5 * cloud(c.L, 2.2, seed + i, 2))[:, None], out=c.col), np.subtract(c.lies, .7, out=c.lies), setattr(c, 'bare', c.all * .8)), q, fine=1.2)
def heaped(b, at, r, high, tones, seed=1, pieces=10, size=(1.4, 3.4), n=14, grain=2.2):
    """A heap of what has fallen, with loose pieces on it. grain: how large the painted ones between them are"""
    g = np.random.default_rng(seed + 5); rx, ry = np.broadcast_to(r, 2); a = np.arange(n) * 2 * np.pi / n; edge = g.uniform(.72, 1.12, n); net = []
    for q in (1., .78, .55, .32, .12, 0.): w = g.uniform(.55, 1.25, n) if q else np.full(n, 1.); k = q * (edge * q + 1 - q) * (g.uniform(.9, 1.1, n) if 0 < q < 1 else 1); net.append(np.c_[at[0] + np.cos(a) * rx * k, at[1] + np.sin(a) * ry * k, at[2] - .5 * (q == 1) + high * (1 - q) ** 1.15 * w])
    b.add(soft(np.array(net), True), wreckage(tones, seed, grain), fine=.9)
    for i, tone in enumerate(tones):
        q = []
        for _ in range(max(1, pieces // len(tones))): a, k, w = g.uniform(0, 2 * np.pi), g.uniform(.1, 1.05), g.uniform(*size); M = put((at[0] + rx * k * math.cos(a), at[1] + ry * k * math.sin(a), at[2] + high * max(0, 1 - k) ** .8 + .25 * w), turned(('x', g.uniform(-50, 50)), ('y', g.uniform(-50, 50)), ('z', g.uniform(0, 360)))); M[:3, :3] *= V(w, w * g.uniform(.5, 1), 1); q.append(M)
        o = ragged(0, 0, (.62, .5), seed + i, 4, .25); b.add([panel(put((0, 0, .35)), o), rim(put((0, 0, .35)), o, .7)], lambda c, tone=tone, i=i: (c.lay(c.all, mix(tone, rgb(120, 108, 94), .4), .9), np.multiply(c.col, (.72 + .5 * cloud(c.L, 2.2, seed + i, 2))[:, None], out=c.col), np.subtract(c.lies, .7, out=c.lies), setattr(c, 'bare', c.all * .8)), q, fine=1.2)
def chunks(b, spots, tones, seed=1, flat=.35):
    """Loose pieces, each at a place (x, y, z) and so large"""
    g = np.random.default_rng(seed); places = [[] for _ in tones]
    for i, (x, y, z, w) in enumerate(spots): M = put((x, y, z), turned(('x', g.uniform(-40, 40)), ('y', g.uniform(-40, 40)), ('z', g.uniform(0, 360)))); M[:3, :3] *= V(w, w * g.uniform(.5, 1), 1); places[i % len(tones)].append(M)
    for i, (q, tone) in enumerate(zip(places, tones)):
        if q: o = ragged(0, 0, (.62, .5), seed + i, 4, .25); b.add([panel(put((0, 0, flat)), o), rim(put((0, 0, flat)), o, 2 * flat)], lambda c, tone=tone, i=i: (c.lay(c.all, tone, .92), np.multiply(c.col, (.66 + .6 * cloud(c.L, 2.2, seed + i, 2))[:, None], out=c.col), np.subtract(c.lies, .7, out=c.lies), setattr(c, 'bare', c.all * .8)), q, fine=1.)
def mound(b, plan, z, high, tones, seed=1, ridge=((0, 0), (0, 0)), pieces=30, size=(1.6, 4.), grain=2.6, n=30, rough=1., full=.9, dark=.9, dust=.38, deep=0., fine=.9, paint=None):
    """A heap that covers a whole floor. Out: the places of its net, from its edge to its top. plan: its edge, an outline round against the clock; ridge: the line on which it is `high`; full: below 1 it is round, above it runs out flat; rough: how uneven it is. Pieces of these tones, black between them, and some loose ones on it"""
    g = np.random.default_rng(seed + 5); q = flatly(plan); q = np.r_[q, q[:1]]; way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, way[-1], n, endpoint=False); edge = np.stack([np.interp(t, way, q[:, k]) for k in (0, 1)], 1); a, e = flatly(ridge); d = e - a; s = np.clip(((edge - a) @ d) / max(d @ d, 1e-9), 0, 1)[:, None]; mid = a + s * d; rows = []
    for k in (1., .9, .74, .56, .38, .2, .06): p = mid + (edge - mid) * k * (1 + .05 * g.uniform(-1, 1, (n, 1)) * (k < 1)); f = np.c_[p, 0 * p[:, :1]]; rows.append(np.c_[p, z - .6 * (k == 1) + high * (1 - k) ** full * (1 + .30 * (cloud(f, .07, seed, 2) - .5)) + (k < 1) * rough * (2.6 * (cloud(f, .16, seed + 1, 2) - .5) + g.uniform(-.5, .5, n))])
    net = np.array(rows); b.add(soft(net, True), paint or wreckage(tones, seed, grain, dark, dust, deep), fine=fine); i, j = g.integers(1, 6, pieces), g.integers(0, n, pieces); at = net[i, j]; chunks(b, np.c_[at[:, :2], at[:, 2] + .2, g.uniform(*size, pieces)], tones, seed); return net
def hill(b, mid, half, z, high, paint, seed=1, n=(13, 21), peak=(-.2, 0.), full=.9, rough=1.6, round_=3.4, fine=1.3):
    """The same as one sheet over the ground, for a large heap on which one wants to see single pieces: from above no part of its picture is drawn out. half: how far it reaches along x and y; peak: where its top lies, of these. Out: its net"""
    u, v = np.meshgrid(np.linspace(-1, 1, n[0]), np.linspace(-1, 1, n[1]), indexing='ij'); far = (np.abs(u) ** round_ + np.abs(v) ** round_) ** (1 / round_); s, t = u - peak[0] * (1 - u * u), v - peak[1] * (1 - v * v); k = (np.abs(s) ** round_ + np.abs(t) ** round_) ** (1 / round_); g = np.random.default_rng(seed); f = np.stack([mid[0] + half[0] * u, mid[1] + half[1] * v, 0 * u], -1); wild = (cloud(f.reshape(-1, 3), .055, seed, 2).reshape(u.shape) - .5) * .5 * high + rough * (2.4 * (cloud(f.reshape(-1, 3), .15, seed + 1, 2).reshape(u.shape) - .5) + g.uniform(-.5, .5, u.shape))
    f[..., 2] = z + high * np.clip(1 - k, 0, 1) ** full + wild * np.clip(2.6 * (1 - far), 0, 1) - 1.6 * (far > .999) - 3. * np.clip(far - 1, 0, 1); b.add(sheet_up(f), paint, fine=fine); return f
def torn(base=rgb(120, 84, 66), seed=5): return lambda c: (c.lay(c.all, base, .95), blotch(c, 1.2, .55, .22, seed, .9), np.subtract(c.lies, .8, out=c.lies), setattr(c, 'edge', c.edge * 0 + 9))
