# What the Rocket buggy and the Toxin tractor have in common: tyres that the game turns, parts that are never seen together, and a metal that has lain in the sun for years.
import math
import numpy as np
from vehicles import kit
from vehicles.kit import *


# ---------------------------------------------------------------- parts that are never seen together, and parts that roll
class Vehicle(kit.Vehicle):
    """states: the sets that one sees together, as on(set=...) names them, the usual one first. What is in no set is always there, and is shaded as in the usual one. Each set is shaded, and its hidden faces are taken away, as if the others were not there.
    burns: (x, y, z, radius) where it has burnt, in place of `soot`: the army's colour and the glowing glass stay clean."""
    def __init__(v, coat, ring=(0, 0), states=('a',)): super().__init__(coat, ring); v.states, v.set, v.painted, v.burns = states, None, [], []
    def on(v, part, turns=False, lean=None, set=None): super().on(part, turns, lean); v.set = set
    def add(v, sheets, paint=None, at=None, both=False, fine=1., of=None, rolls=0):
        """of: for each place the part it belongs to. rolls: it turns about its own X and is the same after so many parts of a turn: none of it is hidden for ever, and its shade is the same all round."""
        super().add(sheets, paint, at, both, fine); p = v.pieces[-1]; p.set, p.rolls, p.of, coat = v.set, rolls, of or [v.part] * len(p.places), p.paint
        def painted(c): coat(c); burn(c, v.burns); v.painted.append((p, len(c.P))); rolls and all_round(c, p.places[0], rolls)
        p.paint = painted
    def seen(v, state): return [p for p in v.pieces if p.set in (None, state)]

SCORCHED = rgb(112, 82, 52)
LUG = rgb(116, 107, 86)                  # the bars of a tyre have the dust of the road on them, and so one counts them from far away
AHEAD = math.radians(30)                 # the place on a wheel whose shade all of it has
def all_round(c, M, n):
    """Each point is shaded as if it stood in the one nth of the wheel that looks ahead and up: else the dark below and the light above would turn with it."""
    way, half = np.arctan2(c.c, -c.b), math.pi / n; d = (way - AHEAD + half) % (2 * half) - half + AHEAD - way
    def turn(q): a, b = -q[:, 1], q[:, 2]; return np.c_[q[:, 0], b * np.sin(d) - a * np.cos(d), a * np.sin(d) + b * np.cos(d)]
    c.P, c.N = turn(c.L) @ M[:3, :3].T + M[:3, 3], unit(turn(c.LN) @ M[:3, :3].T)

WholeSky, whole_drop, whole_meshes, whole_light = kit.Sky, kit.drop_hidden, kit.meshes, kit.light
class Sky:
    """`kit.Sky` of each state. The kit asks for the points of all pieces at once, one piece after the other: so many are each one's."""
    def __init__(s, v):
        s.v, s.skies, pieces = v, {}, v.pieces
        for k in v.states: v.pieces = v.seen(k); s.skies[k] = WholeSky(v); v.pieces = pieces
    def of(s, at, normal, turns, *a, **k):
        of = np.concatenate([np.full(n, s.v.states.index(p.set or s.v.states[0])) for p, n in s.v.painted if p.turns == turns]); out = np.zeros(len(at)); assert len(of) == len(at)
        for i, sky in enumerate(s.skies.values()):
            if (of == i).any(): out[of == i] = sky.of(at[of == i], normal[of == i], turns, *a, **k)
        return out
def drop(v, sky):
    """A face stays if one sees it in any state, and on a wheel if one sees it in any position."""
    pieces, whole, kept = v.pieces, {sh: sh.tri for p in v.pieces for sh in p.sheets}, {}; rolling = [(p, p.places) for p in pieces if p.rolls]
    for p, at in rolling: p.places = [M @ put(turn=about('x', 360 / p.rolls * i)) for M in at[:1] for i in range(p.rolls)]
    for k in v.states:
        v.pieces = pieces; v.pieces = [Piece(p.part, p.turns, list(p.sheets), p.places, p.paint, p.fine) for p in v.seen(k)]
        for sh in whole: sh.tri = whole[sh]
        whole_drop(v, WholeSky(v)); [kept.setdefault(sh, set()).update(map(tuple, sh.tri)) for p in v.pieces for sh in p.sheets]
    for p, at in rolling: p.places = at
    for p in pieces:
        for sh in p.sheets: sh.tri = np.array([t for t in whole[sh] if tuple(t) in kept.get(sh, ())], int).reshape(-1, 3)
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    v.pieces = [p for p in pieces if p.sheets]
def split(v):
    pieces = v.pieces; v.pieces = [Piece(k, p.turns, p.sheets, [M for M, q in zip(p.places, p.of) if q == k], p.paint, p.fine) for p in pieces for k in dict.fromkeys(p.of)]; out = whole_meshes(v); v.pieces = pieces; return out
def light(v, c, a): return whole_light(v, c, np.where(getattr(c, 'shine', False), 1, a))
kit.Sky, kit.drop_hidden, kit.meshes, kit.light = Sky, drop, split, light


# ---------------------------------------------------------------- tyres
def tyres(v, at, r, wide, dish, lugs=14, slant=0., rim=.58, high=.28, long=.5, deep=.45, ribs=0, across=False, dust=LUG):
    """Tyres on a dish, each a part of its own that the game turns: {part: its middle, or (its middle, a turn) for one that stands askew}, the left ones first. lugs: so many bars on each half, `high` above the rubber, `long` of the way to the next, `slant` degrees further
    at the shoulder than in the middle. across: each goes over the whole width. ribs: in their place, so many rings round it, painted. rim: the part of the radius that is the dish; dish: f(Canvas, way from the axle in parts of the rim, turn). The side that looks at the vehicle has a dark dish with
    a hub, into which the axle runs: the game draws a face from its front only, so without it one would see the ground through the wheel."""
    names, M = list(at), []
    for q in at.values():
        (x, y, z), turn = q if len(q) == 2 else (q, np.eye(3)); m = put((x, abs(y), z), turn @ LEFT); M.append(m if y > 0 else FLIP @ m)
        if y > 0: v.tyres.append((x, y, wide, r))
    h, base = wide / 2, r - high; cols = max(lugs, 16); rim_ = r * rim; step_ = 360 / lugs; wide_ = step_ * long / 2
    def skin(c):
        q, way = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); dish(c, q / rim_, way); rubber = step(rim_ - .03, rim_ + .05, q); c.lay(rubber, RUBBER * .9, .95)
        c.col = c.col * (1 + .3 * rubber * band(rim_ + .18, rim_ + .36, q, .04) + .5 * rubber * band(r * .9, r * .95, q, .06) - .45 * np.exp(-((q - rim_) / .08) ** 2))[:, None]; c.lies -= 1
        if ribs: c.lay(rubber * band(.28, .78, (c.a / (wide - .3) * ribs + 30.5) % 1, .1) * (q > base - .1), dust, .95)
        elif not across:          # each bar goes on down the shoulder, where one sees it from the side
            beside = np.abs(((np.degrees(way) - slant) / step_ + .5 * (c.a < 0) + .5) % 1 - .5); c.lay(.8 * step(long * .5 + .05, long * .5 - .05, beside + .18 * step(r * .86, r * .74, q)) * step(r * .73, r * .8, q) * (np.abs(c.a) > h - .25), dust * .8, .95)
    def rubber(c): c.lay(c.all, dust, .95); c.lay(step(.9, .6, c.LN[:, 2] * (np.abs(c.a) < h - .1)), dust * .7); c.lies -= .6
    v.add(lathe([(-h, rim_ * .96), (-h, r * .9), (-h + .2, base), *([(0, r)] if ribs else []), (h - .2, base), (h, r * .9), (h - .04, rim_), (h - deep, rim_ * .9), (h - deep * .8, rim_ * .42), (h - .06, rim_ * .3), (h, 0)], cols, 0), skin, M, of=names, rolls=cols, fine=.7)
    def back(c):
        q = np.hypot(c.b, c.c) / rim_; c.lay(c.all, mix(DARK, dust, .3)); c.lay(step(.34, .28, q), mix(DARK, dust, .55)); c.lay(band(.84, .98, q, .03), mix(DARK, dust, .5)); c.col = c.col * (1 - .55 * np.exp(-((q - .38) / .07) ** 2))[:, None]; c.lies -= 1
    v.add(lathe([(-h + .12, 0), (-h + .12, rim_ * .26), (-h + deep, rim_ * .38), (-h + deep, rim_ * .84), (-h + .02, rim_ * 1.07)], 8, 0), back, M, of=names, rolls=8, fine=.4)
    if ribs: return
    def ring(x, a): return [(x, k * math.sin(math.radians(a + s * wide_)), k * math.cos(math.radians(a + s * wide_))) for k, s in ((base - .12, -1), (r, -.86), (r, .86), (base - .12, 1))]
    for inner, outer, off in ((-h - .02, h + .02, 0),) if across else ((.06, h + .02, 0), (-.06, -h - .02, .5)):
        bar = solid([ring(inner, 0), ring(outer, slant)], 0); v.add(bar, rubber, [m @ put(turn=about('x', -(i + off) * step_)) for m in M for i in range(lugs)], of=[k for k in names for _ in range(lugs)], fine=.5)


# ---------------------------------------------------------------- paint
def worn(base, light, dark, rust=.5, seed=3, size=.16):
    """Farm paint that has lain in the sun: large soft fields, brown stains wide enough to be seen from where one plays, edges rubbed pale, and rust by edges low down."""
    under = coat(base, light, dark, size, seed)
    def paint(c):
        under(c); c.lay(rust * .75 * step(.5, .66, cloud(c.P * V(.8, 1, .7), .36, seed + 20, 3)), mix(c.col, RUST, .75)); c.lay(.4 * np.exp(-(c.edge / .5) ** 2) * step(.38, .56, cloud(c.P, .5, seed + 2, 2)), light * 1.12)
        c.col = mix(c.col, RUST, rust * step(.6, .82, cloud(c.P * V(1, 1, .6), .33, seed + 9, 3)) * step(.9, .1, c.edge) * (.55 + .45 * step(.3, -.2, c.N[:, 2])))
    return paint
def runs(c, along, across, long, wide=.45, k=.8, colour=RUST, seed=5, on=1.):
    """Rust that the rain has washed out of an edge: streaks of unlike length, `wide` enough to be seen from where one plays. along: how far a point is from that edge, across: where along it."""
    n = cloud(np.c_[across / wide, along * .2, 0 * across], 1, seed, 2); far = long * (.3 + 1.1 * men.noise(np.c_[across / wide * .8, 0 * across, 0 * across], 1, seed + 3)); c.lay(k * on * step(.44, .62, n) * step(far, far * .1, along) * (along > -.05), colour)
def weeps(c, places, way, long=1.6, k=.85, colour=RUST, on=1.):
    """The same out of bolts: one streak below each. way: where it runs to."""
    for i, p in enumerate(places): q = c.P - V(*p); a = q @ V(*way); far = long * (.7 + .6 * ((i * .618) % 1)); c.lay(k * on * np.exp(-(np.linalg.norm(q - a[:, None] * V(*way), axis=1) / (.17 + .05 * np.maximum(a, 0))) ** 2) * step(-.1, .1, a) * step(far, far * .2, a), colour)
def shines(c, on=None):
    """No shade lies on it, or where `on` says so: it has light of its own."""
    on = c.all > 0 if on is None else on; c.shine = on; c.N = np.where(on[:, None], V(0, 0, 1), c.N); c.lies -= on; c.bare = np.maximum(c.bare, on)
def burn(c, spots):
    """Soot, soft and drawn out along the vehicle, with a brown edge, darkest in its middle. It leaves alone what is darker already."""
    for *p, r in spots:
        k = step(1.35, .05, np.linalg.norm((c.P - V(*p)) * V(.7, 1, 1), axis=1) / r + 1.1 * (cloud(c.P * V(.5, 1.2, 1), .55, 40, 3) - .5)); new = mix(c.col, mix(np.broadcast_to(SCORCHED, c.col.shape), SOOT, step(.3, .85, k)), .88 * step(0, .7, k) * (1 - c.team) * (1 - .8 * np.clip(c.bare, 0, 1)))
        c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col)
def hinged(at, *turns):
    """Turns about a place on the vehicle, which stays where it is: a plate that hangs on one corner."""
    return put(at, turned(*turns)) @ put(-V(*at))
def bright(k):
    """The army's colour on what leans away from the light: painted lighter by so much, since it is multiplied onto the paint."""
    def paint(c): army(c); c.col = c.col * k
    return paint
def raised(sheets, k, which=lambda n: n[:, 2] > .2, up=V(0, 0, 1)):
    """Faces that look up a little more than they do (k: how much of the way), so that the light finds them as it finds a flat roof. which: f(normals), those it is for. All of them, and nearly all of the way: glass that shines, as light on the side away from the sun. up: where that is in the shape's own space."""
    for s in sheets: s.normal = np.where(which(s.normal)[:, None], unit(s.normal * (1 - k) + up * k), s.normal)
    return sheets
def glow(c, d, size, colour, far=.7):
    """Poison behind glass where d is below 0: brighter in its middle, and a little of its light on the metal around."""
    if far: c.col = mix(c.col, colour, .35 * np.exp(-np.maximum(d, 0) / far) * (d > 0))
    c.col = c.col * (1 - .5 * np.exp(-((d - .05) / .09) ** 2))[:, None]; on = step(.03, -.05, d); c.lay(on, mix(colour * .62, mix(colour, V(1, 1, 1), .25), step(0, 1, -d / size)), .15); c.lies -= on; c.bare = np.maximum(c.bare, on)
def poison(c, way, edge=V(.28, .66, .07), colour=V(.6, 1, .2), core=V(.88, 1, .46)):
    """What shines: pale in its middle (way 0), fading to a deep green at its edge (1). On a surface that is `raised`, for a file of ours has no light of its own."""
    c.lay(c.all, mix(mix(np.broadcast_to(edge, c.P.shape), colour, step(1.25, .8, way)), core, step(.95, .15, way)), .3); shines(c)
def horn(v, root, tip, wide, deep, paint, torn=0., **k):
    """A flat plate that runs to a point, `wide` where it leaves its corner, with a keel below it, `deep` there. torn: this part of it is gone, and it ends in a ragged edge."""
    a, b = V(*root), V(*tip); x = unit(b - a); y = unit(np.cross((0, 0, 1), x)); z = np.cross(x, y); long = np.linalg.norm(b - a); end = 1 - torn
    ring = lambda t, s: [a + x * long * t * f + y * q * wide / 2 * s - z * d * s for q, d, f in ((1, 0, 1), (-1, 0, 1 - .3 * (torn > 0)), (0, deep, 1 - .1 * (torn > 0)))]
    v.add(raised(solid([ring(0, 1), ring(end, max(torn, .07))], .04), .35), paint, **k)
def sickle(hub, r, thick, side, y, a, b, end=True):
    """A mudguard round a wheel: one sheet, round without a kink, from the angle a (ahead is 0, above 90) to b, where it grows narrow if it is its end. hub: x and z of the axle; y: from, to; side: 1 on the left."""
    t, w, Y = np.radians(np.linspace(a, b, max(round(abs(b - a) / 12), 3) + 1)), .1, V(0, side, 0); d = np.c_[np.cos(t), 0 * t, np.sin(t)]; hi = y[0] + (y[1] - y[0]) * (1 - .45 * step(b - 45, b, np.degrees(t)) * end)
    low = [(0 * t + r - thick, 0 * t + y[0], -Y), (0 * t + r - w, 0 * t + y[0], -Y), (0 * t + r, 0 * t + y[0] + w, None), (0 * t + r, hi - w, None), (0 * t + r - w, hi, Y), (0 * t + r - thick, hi, Y)]
    at = np.stack([V(hub[0], 0, hub[1]) + d * far[:, None] + Y * out[:, None] for far, out, _ in low], 1); no = np.stack([d if n is None else np.broadcast_to(n, d.shape) for *_, n in low], 1); ends = []
    for i, s in ((0, -1), (-1, 1)):
        n = V(-math.sin(t[i]), 0, math.cos(t[i])) * s; q = at[i]; ends.append(face(q if area(q - q[0]) @ n > 0 else q[::-1], n))
    return [grid(at, no, ((), (1, 3))), grid(at[:, [5, 0]], np.stack([-d, -d], 1))] + ends
def rounded(a, b, at, r=.25):
    """How far a place (a, b) lies outside of a field with round corners: at = (a from, to, b from, to)."""
    p, q = np.abs(a - (at[0] + at[1]) / 2) - (at[1] - at[0]) / 2 + r, np.abs(b - (at[2] + at[3]) / 2) - (at[3] - at[2]) / 2 + r; return np.hypot(np.maximum(p, 0), np.maximum(q, 0)) + np.minimum(np.maximum(p, q), 0) - r
def pane(c, on, d):
    """Glass where d is below 0, in a frame that catches a little light."""
    c.col = c.col * (1 + .14 * on * np.exp(-((d - .24) / .1) ** 2) - .3 * on * np.exp(-((d - .05) / .08) ** 2))[:, None]; c.lay(on * step(.04, -.04, d), GLASS * .7, .15); c.lies -= on * step(.1, 0, d)
