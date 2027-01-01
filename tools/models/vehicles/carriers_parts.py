# What China's carriers have in common, the Troop crawler, the Listening outpost and the ECM tank: wheels that the game turns, their green, and what lies on their plates.
import math
from vehicles import kit
from vehicles.kit import *
from vehicles.crusader_parts import GLOWED, NAKED, STAIN, Tank, hinged, rivets, sooty, star, worn
from vehicles.gattling_parts import PADS, joint


# ---------------------------------------------------------------- parts that roll
class Carrier(Tank):
    """A Tank whose pieces may belong to several parts of the game's. of: for each place the part it belongs to. rolls: it turns about its own X and is the same after so many parts of a turn, so none of it is hidden for ever, and its shade is the same all round.
    fires: ((x, y, z), radius, way, length): where it has burnt, and how far smoke and flames have been drawn from there; shots: (x, y, z, radius), holes that shells have made, and a fifth number for how much of the paint round it has been blown off, 1 if not said. folds: {part: matrix}, where the game has it at rest, if that is not where it is made. ash: how much of all paint has burnt away, 0 to 1, for a wreck, and left: how much of the army's colour is still on it, 1 or 0. What lies on a side that has burnt has a picture of its own there."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.fires, v.shots, v.folds, v.ash, v.left = [], [], None, 0, 1
    def add(v, sheets, paint=None, at=None, both=False, fine=1., of=None, rolls=0):
        places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); right, coat_ = [FLIP @ M for M in places] if both else [], v.painter(paint)
        if right and not rolls and v.burns_on(sheets, places + right): v.add([Sheet(q.at, q.normal, q.flat, q.tri, q.edge) for q in sheets], paint, right, False, fine); right = []
        fires, shots = v.fires, v.shots                                  # as they are now: a turret has its own
        def skin(c):
            coat_(c)
            if v.ash: c.col = c.col * (1 - .6 * c.team * (1 - v.left))[:, None]; c.team = c.team * v.left; burnt_out(c, v.ash)
            if fires and not rolls: blaze(c, fires); shot(c, shots)
            if rolls: all_round(c, p.places[0], rolls)
        Vehicle.add(v, sheets, skin, places + right, False, fine); p = v.pieces[-1]; p.of, p.rolls = of or [v.part] * len(p.places), rolls
    def burns_on(v, sheets, places):
        """Whether a fire or a shell has come near it."""
        P = np.concatenate([(sh.at @ M[:3, :3].T + M[:3, 3]) @ v.lean[:3, :3].T + v.lean[:3, 3] for sh in sheets for M in places]); lo, hi = P.min(0), P.max(0)
        return any(np.linalg.norm(np.maximum(np.maximum(lo - q, q - hi), 0)) < r * 1.5 for a, r, way, long in v.fires + [(h[:3], h[3], (1, 0, 0), 0) for h in v.shots] for q in (V(*a), V(*a) + unit(V(*way)) * long))

AHEAD = math.radians(30)                 # the place on a wheel whose shade all of it has
def all_round(c, M, n):
    """Each point is shaded as if it stood in the one nth of the wheel that looks ahead and up: else the dark below and the light above would turn with it."""
    way, half = np.arctan2(c.c, -c.b), math.pi / n; d = (way - AHEAD + half) % (2 * half) - half + AHEAD - way
    def turn(q): a, b = -q[:, 1], q[:, 2]; return np.c_[q[:, 0], b * np.sin(d) - a * np.cos(d), a * np.sin(d) + b * np.cos(d)]
    c.P, c.N = turn(c.L) @ M[:3, :3].T + M[:3, 3], unit(turn(c.LN) @ M[:3, :3].T)

drop_hidden, meshes, light = kit.drop_hidden, kit.meshes, kit.light
def dropped(v, sky):
    """A face of a wheel stays if one sees it in any position, and all of them stay on what the game folds together (`folds`)."""
    if v.folds: return
    rolling = [(p, p.places) for p in v.pieces if getattr(p, 'rolls', 0)]
    for p, at in rolling: p.places = [at[0] @ put(turn=about('x', 360 / p.rolls * i)) for i in range(p.rolls)]
    drop_hidden(v, kit.Sky(v) if rolling else sky)
    for p, at in rolling: p.places = at
def split(v):
    """Each part as the game has it at rest: one that `folds` names is moved there from where it was painted, so that it looks alike in all of its states."""
    pieces = v.pieces; v.pieces = [Piece(k, p.turns, p.sheets, [M for M, q in zip(p.places, p.of) if q == k], p.paint, p.fine) for p in pieces for k in dict.fromkeys(p.of)]; out = meshes(v); v.pieces = pieces
    for k, M in ((k, M) for k, M in (v.folds or {}).items() if k in out): out[k][:2] = out[k][0] @ M[:3, :3].T + M[:3, 3], out[k][1] @ M[:3, :3].T
    return out
def evenly(v, c, a):
    """`c.even`, from 0 to 1, is how much of the shade is left out: for what the game turns over, such as a dish that folds."""
    k, N = getattr(c, 'even', 0), c.N; c.N = mix(N, V(0, 0, 1), k); out = light(v, c, a + (1 - a) * k); c.N = N; return out
kit.drop_hidden, kit.meshes, kit.light = dropped, split, evenly


# ---------------------------------------------------------------- paint
GREEN, PALE, DEEP, CREAM = rgb(122, 140, 80), rgb(170, 186, 116), rgb(84, 100, 52), rgb(220, 230, 172)
BRIGHT, UNDER, IRON, LUG, BLACK = rgb(170, 182, 126), rgb(34, 36, 28), rgb(138, 140, 132), rgb(78, 72, 62), rgb(8, 8, 7)
def used(paint, light, rub=.55, stain=.3, runs=(.5, 1, 1), seed=5):
    """A coat that has been driven: rubbed pale at its edges, and stained, softly."""
    return lambda c: (paint(c), worn(c, light, rub, stain, runs, seed))
main, dark = used(coat(GREEN, PALE * .92, DEEP, .12), PALE * 1.12), coat(DEEP, GREEN * .85, DEEP * .8, .2)
pale = used(coat(PALE, PALE * 1.12, GREEN * 1.1, .15), CREAM, .6, .3, seed=9)
def burnt_out(c, much):
    """A wreck: paint gone, black with grey ash on what lies flat, rust along edges, and joints, holes and bars still to be seen. The army's colour is left, sooty, and the share `c.kept` of what he is known by."""
    tone = np.clip(c.col.mean(1, keepdims=True) * 2.1, .1, 1.3); ash = step(.42, .62, cloud(c.P * V(.5, 1, 1), .33, 81, 3)) * (.45 + .55 * step(.3, .9, c.N[:, 2])); rust = .5 * step(.4, .6, cloud(c.P * V(.6, 1, 1), .5, 82, 2)) * np.exp(-(c.edge / .6) ** 2)
    new = mix(mix(np.broadcast_to(BLACK * 3, c.col.shape), rgb(118, 114, 106), ash), rgb(96, 60, 36), rust) * tone; k = much * (1 - .55 * c.team) * (1 - .6 * np.maximum(getattr(c, 'spared', 0), getattr(c, 'kept', 0))); c.col = mix(c.col, new, k); c.bare = np.maximum(c.bare, .6 * k); c.rough[:] = .95
def blaze(c, fires):
    """What a fire leaves, few and large, each from a source that one sees: black at its heart, drawn out in streaks the way the smoke went, rust where the paint has only been scorched, and bare edges within the black. Smoke darkens the paint and does not cover it, so the joints of the plates stay. The army's colour stays clean, and so does the share `c.spared` of what a paint says."""
    on = (1 - c.team) * (1 - getattr(c, 'spared', 0)); rim = np.exp(-(c.edge / .2) ** 2); k = np.full(len(c.P), -1.)
    c.col = c.col * (1 - .42 * on * step(.4, .62, cloud(c.P * V(.35, 1, .8), .3, 66, 2)))[:, None]
    for at, r, way, long in fires:
        d = unit(V(*way)); q = c.P - V(*at); u = q @ d; w = q - np.outer(u, d); t = np.clip(u / long, 0, 1); k = np.maximum(k, 1 - np.hypot(np.linalg.norm(w, axis=1) / (r * (1 + .4 * t)), np.where(u > 0, u / long, u / r)) + (cloud(w * 1.4 + np.outer(u, d) * .18, .6, 71, 3) - .5) * (1. + 2.2 * t))
    c.col = c.col * (1 - .55 * on * step(-.3, .2, k))[:, None]; c.lay(.6 * on * band(-.02, .16, k, .1) * step(.42, .6, cloud(c.P, .7, 73, 2)), GLOWED * .62)
    black = on * step(.1, .36, k); sooty(c, BLACK * 1.5, .96 * black); c.lay(.7 * black * rim * step(.42, .56, cloud(c.P, .8, 74, 2)), NAKED * .55); c.bare = np.maximum(c.bare, black)
CHIPPED = rgb(186, 188, 158)
def shot(c, places):
    """Holes that shells have made, (x, y, z, radius, and how much paint is blown off, 1 if not said): a ragged black middle, round it the paint blown off in an uneven soft field, so that one sees it on a dark wall too, and bare metal only on a part of the lower lip. A bright rim all round it would be a flower that somebody has stuck on."""
    for i, (x, y, z, r, *bare) in enumerate(places):
        q = c.P - V(x, y, z); far = np.linalg.norm(q, axis=1) / r; n = c.N[far.argmin()]; side = unit(np.cross((0, 0, 1), n)) if abs(n[2]) < .95 else V(0, 1, 0); up = np.cross(n, side); turn = np.arctan2(q @ up, q @ side); on = (far < 4) * (c.N @ n > .3) * (1 - c.team) * (1 - .8 * (np.minimum(getattr(c, 'spared', 0), 1)))
        way = np.stack([np.cos(turn), np.sin(turn), 0 * turn + 2.3 * i], 1); edge = .8 + 1.2 * (cloud(way, 1.5, 61, 3) - .5) + .16 * np.abs((turn * 7 / 2 / np.pi + .3 * i) % 1 - .5); rays = cloud(way * 2.6 + far[:, None] * .25, 1.4, 62, 2); lit = step(.1, .9, np.sin(turn + (2.5 if abs(n[2]) < .95 else .9) + .7 * i))
        blown = step(2.7, 1.2, far + 2.2 * (rays - .5)); c.lay(.8 * (bare[0] if bare else 1) * on * blown * (.4 + .6 * step(.34, .6, cloud(c.P, .9, 63, 2))), CHIPPED); c.col = c.col * (1 - .6 * on * step(edge + .55, edge, far))[:, None]
        c.lay(on * step(edge + .05 + .22 * lit, edge + .22 * lit, far) * lit, NAKED * .8); c.lay(on * step(edge + .07, edge - .05, far), BLACK * .5); c.bare = np.maximum(c.bare, on * (far < 1.6)); c.lies -= on * (far < edge)
def rounded(a, b, at, r=.25):
    """How far a place lies outside of a field with round corners: at = (a from, to, b from, to)."""
    p, q = np.abs(a - (at[0] + at[1]) / 2) - (at[1] - at[0]) / 2 + r, np.abs(b - (at[2] + at[3]) / 2) - (at[3] - at[2]) / 2 + r; return np.hypot(np.maximum(p, 0), np.maximum(q, 0)) + np.minimum(np.maximum(p, q), 0) - r
def plate(c, on, d, tone=1., wide=.17, deep=.66, lip=.12):
    """A plate let into another one, where d is below 0: a dark joint round it, as wide as one point of the screen from where one plays, and a soft pale lip outside. tone: how much lighter or darker it is."""
    c.col = c.col * (1 + on * ((tone - 1) * step(.05, -.05, d) + lip * np.exp(-((d - wide * 1.7) / (wide * .7)) ** 2)))[:, None]; c.col = c.col * (1 - deep * on * step(wide, wide * .4, np.abs(d)))[:, None]
def hole(c, on, d, deep=.35):
    """A black opening where d is below 0, in a frame that is darker than what lies round it."""
    c.col = c.col * (1 - .5 * on * step(deep + .08, deep - .08, d) * step(-.05, .05, d))[:, None]; k = on * step(.05, -.05, d); c.lay(k, BLACK, 1.); c.lies -= k; c.bare = np.maximum(c.bare, on * (d < deep))
def red_star(c, x, y, r, on=1., lift=1., burnt=False):
    """China's red star with a soft pale rim, painted. x, y: to its right and up from its middle, r: to each point. It stays where all round it has burnt. burnt: it has been in the fire itself: no rim, one side of it black, and the rest under soot."""
    d = star(x, y, r)
    if burnt: k = on * step(.03, -.05, d) * step(.7, .54, cloud(np.stack([x, y, 0 * x], 1), .8 / r, 94, 3) + .14 * (x - y) / r); c.lay(k, rgb(140, 24, 18) * lift); c.spared = np.maximum(getattr(c, 'spared', 0), .6 * k); return
    c.lay(on * step(.18, .06, d) * .7, CREAM * .9); c.lay(on * step(.03, -.05, d), rgb(168, 26, 20) * lift); c.spared = np.maximum(getattr(c, 'spared', 0), .85 * on * step(.2, .1, d))
def glass(c, on, d, high, a=None, clear=rgb(74, 84, 82)):
    """A dark pane where d is below 0, in a black seal: above it a breath of sky, below it the brown of the seats and the board, with two dark backs before it. high: how far up it a place lies, 0 to 1. a: the way along it, in units from the middle of a seat."""
    c.col = c.col * (1 - .6 * on * np.exp(-((d - .05) / .12) ** 2))[:, None]; k = on * step(.04, -.04, d); inside = mix(np.broadcast_to(rgb(11, 12, 12), c.P.shape), rgb(92, 66, 48), .75 * step(.62, .1, high + .25 * (cloud(c.P, .8, 95, 2) - .5)))
    if a is not None: inside = mix(inside, rgb(8, 8, 8), step(.08, -.08, np.minimum(rounded(a, high, (-.62, .62, -.2, .4), .18), np.hypot(a / 1.6, high - .52) - .15)))
    c.lay(k, mix(inside, clear, .8 * step(.7, 1.1, high + .1 * np.sin(c.y * 1.7 + c.x))), .8); c.lies -= k; c.bare = np.maximum(c.bare, k)
def cracked(c, on, a, b, at, reach, seed=4):
    """Cracks in a pane: from the place `at` rays of very unlike length, each bent once, thin and grey, and broken here and there; where they meet a piece of the pane has fallen out, black with a few teeth."""
    g, mask, q = np.random.default_rng(seed), np.zeros(len(a)), np.stack([a, b], -1); way = lambda w: V(np.cos(w), .75 * np.sin(w)); w = g.uniform(0, 6.3)
    def ray(p, e, t0, t1): d = e - p; k = np.clip((q - p) @ d / (d @ d), 0, 1); np.maximum(mask, step(.03, -.03, np.linalg.norm(q - p - k[:, None] * d, axis=1) - t0 - (t1 - t0) * k), out=mask)
    for turn, share in ((.5, .3), (1.9, 1.), (.55, .4), (.9, .6), (1.3, .85), (.6, .3), (.5, .5)):
        w += turn; bend = w + g.choice((-.5, .5)); p = V(*at); e = p + reach * share * .55 * way(w); ray(p, e, .05, .035); ray(e, e + reach * share * .45 * way(bend), .035, .005)
        if share > .7: ray(e, e + reach * share * .35 * way(2 * w - bend + .3), .03, .005)
    r = q - V(*at); turn = np.arctan2(r[:, 1], r[:, 0]); far = np.linalg.norm(r, axis=1) / reach; gone = .2 + .62 * (cloud(np.stack([np.cos(turn), np.sin(turn), 0 * turn + seed], 1), 1.3, 96, 3) - .42) + .1 * np.abs((turn * 5 / 2 / np.pi + .2 * seed) % 1 - .5)
    k = on * mask * step(.3, .5, cloud(c.P, 1.1, 97, 2)); c.lay(.8 * k, rgb(150, 156, 150)); c.lay(.55 * on * band(gone, gone + .03, far, .02) * step(.45, .55, cloud(c.P, .9, 98, 2)), rgb(150, 156, 150)); c.lay(on * step(gone + .01, gone - .01, far), BLACK * .5)
    c.rough = np.where(on > .5, .95, c.rough); c.spared = np.maximum(getattr(c, 'spared', 0), on); c.bare = np.maximum(c.bare, on)
def louvre(c, on, a, b, at, n, colour=PALE, share=(.3, .8)):
    """A grille in a pale frame, painted: n bars that follow each other along `a`, before a black hole. Bars of their own would flicker."""
    d = rounded(a, b, at, .15); c.lay(on * step(.06, -.02, d), colour * 1.05); plate(c, on, d, 1, .2, .5); k = on * step(-.3, -.42, d); t = (a - at[0] - .4) / (at[1] - at[0] - .8) * n % 1; c.lay(k, BLACK, 1.); c.lay(k * band(*share, t, .1), colour * .8); c.lies -= k

def dusted(c, on, low, high, much=.5):
    """What the wheels throw up: pale dust on a wall, thick at `low` and gone at `high`, in broad uneven tongues."""
    c.lay(much * on * step(high, low, c.z + 2.2 * (cloud(c.P * V(.7, .7, .3), .5, 91, 2) - .5)), rgb(150, 138, 104))
def licked(c, at, r=.5, long=4.):
    """A tank in the army's colour that a shell has gone through, on a round body along its own X: a torn hole at `at`, and soot drawn back from it over a part of it. The rest keeps its colour."""
    q = c.L - at; u, w = -q[:, 0], np.hypot(q[:, 1], q[:, 2]); d = np.hypot(q[:, 0], w) / r * (1 + .9 * (cloud(c.L, 1.3, 92, 2) - .5)); smoke = step(1.25, .5, w / r / 1.9 + .8 * (cloud(c.L * V(.3, 1, 1), .9, 93, 2) - .5)) * step(-.5, .3, u) * step(long, long * .3, u)
    c.col = c.col * (1 - .8 * smoke)[:, None]; c.lay(step(1.45, 1.25, d), NAKED * .8); c.lay(step(1.02, .9, d), BLACK * .6); c.bare = np.maximum(c.bare, d < 1.5)


# ---------------------------------------------------------------- shapes
def sheet(outline, thick=.1):
    """A torn piece of plate, flat on X and Y: its two faces and no sides, for such things are small and many."""
    o = np.array(outline, float); return [face(np.c_[o, np.full(len(o), s * thick / 2)][::s], V(0, 0, s)) for s in (1, -1)]
def pit(v, M, outline, tongues=(), deep=.05):
    """A hole that has been torn into a plate, on the place M (Z off the plate): black, with an uneven rim of bare metal. outline: its corners, against the clock. tongues: (corner, length, degrees off the plate) of what stands up at the side that begins at that corner."""
    o = np.array(outline, float); v.stack([tuple(p * (1 + .22 / np.hypot(*p))) for p in o], [(-.05, 0), (deep, .0)], lambda c: (c.lay(c.all, NAKED * .8), c.lay(step(.44, .58, cloud(c.P, .9, 41, 2)), SOOT * 1.6), setattr(c, 'spared', .8)), at=M, w=0, fine=.7)
    v.stack(list(map(tuple, o)), [(0, 0), (deep + .05, 0)], lambda c: (c.lay(c.all, BLACK * .5, 1.), setattr(c, 'bare', c.all), np.subtract(c.lies, 1, out=c.lies)), at=M, w=0, fine=.4)
    def torn(c): dark(c); c.lay(c.all * .6, NAKED * .6); c.lay(step(.5, .1, c.a), SOOT); c.lay(.8 * step(.25, .1, c.edge), NAKED); c.spared, c.bare = .8, c.all
    for i, long, bend in tongues:
        a, b = o[i], o[(i + 1) % len(o)]; y = V(*unit(b - a), 0); x = V(y[1], -y[0], 0); wide = np.hypot(*(b - a)) / 2; T = put(V(*(a + b) / 2, deep), np.stack([x, y, V(0, 0, 1)], 1)) @ put(turn=about('y', -bend))
        v.add(sheet([(0, -wide), (long * .6, -wide * .75), (long, -wide * .1), (long * .7, wide * .5), (0, wide)]), torn, M @ T)

def lamp(v, places, r, white=V(3, 3, 2.9), cross=False, lit=True, **k):
    """Lamps whose X looks out: so white that no shade dims them, in a black rim. cross: with the iron cross before the glass that guards it. Broken ones are dull, with a star of cracks."""
    lit = lit and not v.ash
    def skin(c):
        q, way = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); c.lay(c.all, BLACK); on = (c.LN[:, 0] > .3) * step(r * .86, r * .74, q); c.lay(on, white if lit else rgb(96, 102, 98)); c.bare = c.all; c.lies -= 1; c.rough[:] = .4 if lit else .95; c.spared = 1
        if cross: c.lay(on * step(.13, .07, np.minimum(np.abs(c.b), np.abs(c.c))), BLACK)
        if not lit: c.lay(on * step(.1, .04, np.abs(np.sin(way * 2.5 + .6)) * q), BLACK)
    v.round([(-.45, 0), (-.45, r * .8), (.12, r), (.2, r * .8), (.24, 0)], places, skin, 10, w=.04, fine=1.4, **k)

def plates(rings, w=EDGE):
    """`solid`, but each of its sides has a place of its own in the picture: in one strip all round it a hull as long as this would have few points."""
    body, *ends = solid(rings, w); R, N = 2 * len(rings), len(rings[0]); at, no = (q.reshape(R, 2 * N + 1, 3) for q in (body.at, body.normal)); rows = [i for i in range(0, R - 1) if ((no[i] * no[i + 1]).sum(-1) < .94).mean() > .3]; out = []
    for j in range(N):
        k = slice(2 * j, 2 * j + 3); sh = grid(at[:, k], no[:, k], (rows, (1,))); sh.edge = lambda q, old=sh.edge: np.minimum(old(q), np.abs(q[:, 1])); out.append(sh)
    return out + ends
def tyres(v, at, r, wide, dish, lugs=13, rim=.62, high=.26, long=.58, deep=.5, askew={}):
    """Tyres with bars, each a part of its own that the game turns: {part: its middle}, the left ones first. lugs: so many bars on each half, `high` above the rubber, `long` of the way to the next. rim: the share of the radius that is the dish; dish: f(Canvas, way from the axle in parts of the rim, turn). Their inner side is a plain dark disc, since the drawing shows a face from its front only. askew: {part: turns about its middle, or a matrix by which it has been moved}, for a wreck."""
    names, M = list(at), [put((x, abs(y), z), LEFT) if y > 0 else FLIP @ put((x, abs(y), z), LEFT) for x, y, z in at.values()]; off = {k: q if isinstance(q, np.ndarray) else hinged(at[k], *q) for k, q in askew.items()}; M = [off.get(k, np.eye(4)) @ m for k, m in zip(names, M)]; v.tyres += [(x, y, wide, r) for x, y, _ in at.values() if y > 0]
    h, base, rim_, gap = wide / 2, r - high, r * rim, 360 / lugs; half = gap * long / 2
    def skin(c):
        q, way = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); dish(c, q / rim_, way); rubber = np.maximum(step(rim_ - .03, rim_ + .05, q), c.a < -h + .05); c.lay(rubber, RUBBER * .8, .95)
        c.col = c.col * (1 + .45 * rubber * band(rim_ + .16, rim_ + .38, q, .05) - .5 * np.exp(-((q - rim_) / .09) ** 2))[:, None]; c.lies -= 1
        beside = np.abs((np.degrees(way) / gap + .5) % 1 - .5); c.lay(.85 * step(long * .5 + .05, long * .5 - .05, beside) * step(r * .78, r * .84, q) * (c.a > h - .25), LUG, .95)          # each bar goes on down the shoulder, where one sees it from the side
    v.add(lathe([(-h, 0), (-h, r * .8), (-h + .2, base), (h - .25, base), (h, r * .88), (h - .04, rim_), (h - deep, rim_ * .9), (h - deep * .8, rim_ * .42), (h - .08, 0)], lugs, 0), skin, M, of=names, rolls=lugs, fine=.75)
    def rubber(c): c.lay(c.all, LUG, .95); c.lay(step(.9, .6, c.LN[:, 2]), LUG * .6); c.lies -= .6
    way = np.radians(half) * V(-1, -.84, .84, 1); far = V(base - .1, r, r, base - .1); skew = way + V(-.9, -.45, .45, .9); ring = lambda x: np.stack([0 * way + x, far * np.sin(way), far * np.cos(way)], 1)          # four corners round each bar, and it looks as if it were round
    for inner, outer, off in ((.05, h + .02, 0), (-.05, -h - .02, .5)):
        no = np.stack([0 * way, np.sin(skew), np.cos(skew)], 1); bar = [grid(np.stack([ring(inner), ring(outer)]), np.stack([no, no])), face(ring(outer)[::1 if outer < 0 else -1], V(np.sign(outer), 0, 0))]
        v.add(bar, rubber, [m @ put(turn=about('x', -(i + off) * gap)) for m in M for i in range(lugs)], of=[k for k in names for _ in range(lugs)], fine=.6)

TYRE, DISC, TEETH = rgb(132, 108, 78), rgb(188, 186, 172), rgb(206, 200, 170)
def ringed(v, at, r, **k):
    """Flat wheels of a tank, `at` their inner side, X out: a brown tyre, a broad pale ring that fills most of the disc, and a hub, so that one counts them from where one plays."""
    def skin(c):
        q = np.hypot(c.b, c.c) / r; way = np.arctan2(c.b, c.c) * 3 / np.pi; c.lay(c.all, TYRE * 1.45); c.lay(step(.8, .76, q), BLACK * 2); c.lay(band(.38, .76, q, .03), DISC * 2.3); c.col = c.col * (1 - .6 * step(.09, .05, np.hypot(q - .58, ((way + .5) % 1 - .5) * np.pi / 3 * q)))[:, None]; c.lay(step(.3, .26, q), TYRE * 2.1)
        c.lay(c.LN[:, 0] < .5, RUBBER * .6, .95); c.lies -= 1; c.bare = c.all
    v.round([(0, r), (.37, r), (.42, r - .08), (.42, r * .78), (.3, r * .72), (.3, 0)] if r > .6 else [(0, r), (.42, r), (.42, 0)], at, skin, 12, w=0, **k)
def bogies(v, parts, road, r, rise, ends, y, rollers=(), thick=.56):
    """A tank's running gear as one reads it from the side: a closed track, whose teeth run along above and below, and in it flat wheels close before a dark wall. Wheels as wide as the track stand under it like barrels. road: x of the road wheels, r thick, their axles at `rise`; ends: (x, z, radius) of the way round idler and drive wheel; rollers: x of those that carry the upper run."""
    circles, out = [(x, rise, rise - thick - .02) for x in road] + list(ends), y[1]; p = belt(circles); top = max(z + q for _, z, q in ends)
    v.add(solid([np.c_[p[:, 0], np.full(len(p), k), p[:, 1]] for k in (y[0] + .6, out - .56)], 0), lambda c: (c.lay(c.all, rgb(36, 32, 26)), np.subtract(c.lies, 1, out=c.lies)), both=True, fine=.4); place = lambda x, z: put((x, out - .56, z), LEFT)
    ringed(v, [place(x, rise) for x in road], r, both=True); ringed(v, [place(x, z) for x, z, _ in ends], ends[0][2] - .06, both=True); ringed(v, [place(x, top - .32) for x in rollers], .5, both=True, fine=1.6); v.look['teeth'] = 2; v.track(parts, circles, y, thick)
Links = kit.links
def toothed(h, v):
    """The strip of a track whose outer edge is a row of pale teeth, `teeth` in its look on each link."""
    colour, lies = Links(h, v)
    if 'teeth' not in v.look: return colour, lies
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(SIZE) + .5) / SIZE * v.look['links'] * v.look['teeth'] % 1, indexing='ij'); a, b = kit.BESIDE; q = (y - a) / (b - a); on = (q > 0) & (q < 1)
    return np.where(on[..., None], mix(np.broadcast_to(BLACK * 1.6, colour.shape), TEETH, band(.2, .8, x, .1) * band(.14, .8, q, .12)), colour), lies
kit.links = toothed

def chain(v, path, y, thick, at=None, tone=1., pitch=1.5):
    """A track that will not run again, a piece of the wreck: along the path (x, z), which goes round like that of `kit.belt` if its ends meet, from y[0] to y[1]. Pads on both of its faces, and teeth along its edges."""
    p = np.array(path, float); loop = math.dist(p[0], p[-1]) < 2; ahead, back = (np.roll(p, -1, 0), np.roll(p, 1, 0)) if loop else (np.r_[p[1:], p[-1:]], np.r_[p[:1], p[:-1]]); d = unit(ahead - back); n = np.c_[-d[:, 1], d[:, 0]]; i = np.r_[:len(p), 0] if loop else np.arange(len(p)); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[i], axis=0), axis=1))]
    a, e = p[i][:-1], np.diff(p[i], axis=0); q = p + n * thick; line = lambda o, w: np.c_[o[:, 0], np.full(len(o), w), o[:, 1]][i]; out, side = line(n, 0), np.broadcast_to(V(0, 1., 0), (len(i), 3)); pad, edge, gap = (k * tone for k in PADS)
    def skin(c):
        o = np.c_[c.a, c.c][:, None] - a; t = np.clip((o * e).sum(-1) / (e * e).sum(-1), 0, 1); far = np.linalg.norm(o - t[..., None] * e, axis=-1); k = far.argmin(1); u = way[k] + t[np.arange(len(k)), k] * np.linalg.norm(e[k], axis=1); x, across = u / pitch % 1, (c.b - y[0]) / (y[1] - y[0]); beside = np.abs(c.LN[:, 1]) > .7
        c.lay(c.all, gap); c.lay(~beside * band(.22, .78, x, .07) * band(.04, .96, across, .04), pad); c.lay(~beside * .8 * band(.64, .76, x, .05), edge); c.lay(beside * band(.2, .8, x * 2 % 1, .1) * band(.1, .5, far.min(1), .08), TEETH * tone * 1.6); c.bare = c.all
    v.add([grid(np.stack([line(o, b), line(w, f)], 1), np.stack([m, m], 1)) for o, b, w, f, m in ((q, y[0], q, y[1], out), (q, y[1], p, y[1], side), (q, y[0], p, y[0], -side), (p, y[0], p, y[1], -out))], skin, at, fine=.8)
