# What the Paladin and the laser tank share, and others may use.
from vehicles.crusader_parts import CHAR, GLOWED, NAKED, STAIN, Tank
from vehicles.kit import *

def askew(at, move, *turns):
    """A matrix for what is bent or hangs: turned about the place `at` (('x', 5), ('z', 20): degrees) and moved."""
    return put(V(*at) + V(*move), turned(*turns)) @ put(-V(*at))

SUN = unit(V(.48, -.42, .77))                                            # whence the light falls in the game

class Burnt(Tank):
    """A Tank that has burnt at one, two or three places, each with a source that one sees, and whose soot is drawn out away from it (`blaze`), as smoke goes; the rest stays clean but for its edges. blazes: ((x, y, z), radius, way, length); way: whither it is drawn, or None for all sides, as round the heart of a wreck. dents: ((x, y, z), radius) of a hole, round which the plate is pressed in. grime: how much soot and rust lies along the edges and seams of all the rest, 0 to 1."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.blazes, v.dents, v.grime = [], [], 0.
    def add(v, sheets, paint=None, at=None, both=False, fine=1.):
        coat = v.painter(paint)
        def black(c): coat(c); dent(c, v.dents); blaze(c, v.blazes, v.grime)
        places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); right = [FLIP @ M for M in places] if both else []
        if right and v.reached(sheets, places + right): super().add(sheets, black, right, False, fine); right = []          # a picture of its own for each side, else what has burnt on the left has burnt on the right too
        super().add(sheets, black if v.blazes else coat, places + right, False, fine)
    def reached(v, sheets, places):
        """Whether any fire draws over it."""
        P = np.concatenate([(sh.at @ M[:3, :3].T + M[:3, 3]) @ v.lean[:3, :3].T + v.lean[:3, 3] for sh in sheets for M in places])
        for at, r, way, long in v.blazes:
            q = P - V(*at); d = V(0, 0, 0) if way is None else unit(V(*way)) * np.clip(q @ unit(V(*way)), 0, long)[:, None]
            if np.linalg.norm(q - d, axis=1).min() < (long if way is None else r * 1.6): return True
        return False

def dent(c, places):
    """A plate pressed in round a hole: dark on the side whence the light comes, bright on the other, its paint blown off in flakes. No soot lies there (`blown`), so that the black hole is seen from where one plays."""
    c.blown = np.zeros(len(c.x))
    for p, r in places:
        q = c.P - V(*p); far = np.linalg.norm(q, axis=1) + 1e-6; s = SUN - c.N * (c.N @ SUN)[:, None]; ring = step(1.75, 1.3, far / r + .9 * (cloud(c.P, .7, 51, 2) - .5)) * (1 - c.team) * (1 - getattr(c, 'spared', 0)); c.blown = np.maximum(c.blown, ring)
        c.lay(.55 * ring, NAKED * .8); c.col = c.col * (1 - .6 * (q * unit(s)).sum(1) / far * ring)[:, None]

def blaze(c, fires, grime):
    """See `Burnt`. Smoke darkens the paint and does not cover it, so that the lines of the plates stay; only the heart is black, and in it edges shine bare. The streaks are noise that is long in the way of the smoke and narrow across it."""
    on = (1 - .7 * c.team) * (1 - getattr(c, 'spared', 0)); seam = np.minimum(c.edge, getattr(c, 'seam', 9.)); rim = np.exp(-(seam / .55) ** 2); k = np.full(len(c.x), -1.)
    drawn = lambda seed: cloud(c.P * V(.3, 1, .55), .55, seed, 2)
    c.col = c.col * (1 - grime * on * (.1 + .8 * rim * step(.42, .6, drawn(81))))[:, None]; c.lay(.6 * grime * on * rim * step(.5, .62, drawn(83)) * (1 - c.team), STAIN)
    for at, r, way, long in fires:
        q = c.P - V(*at)
        if way is None: q = q * V(.75, 1.05, .7); f, g, rough = .62 * (1 - (np.linalg.norm(q, axis=1) - r) / (long - r)), cloud(unit(q + 1e-6) * 5 + q * .05, 1.1, 71, 2), .8
        else: d = unit(V(*way)); u = q @ d; w = q - np.outer(u, d); t = np.clip(u / long, 0, 1); f, g, rough = 1 - np.hypot(np.linalg.norm(w, axis=1) / (r * (1 + .5 * t)), np.where(u > 0, u / long, u / r)), cloud(w * 1.5 + np.outer(u, d) * .16, .7, 71, 2), .8 + 2.4 * t
        k = np.maximum(k, f + (g - .5) * rough + .12 * rim)
    k = k - .9 * getattr(c, 'blown', 0); c.col = c.col * (1 - .78 * on * step(-.05, .4, k))[:, None]; c.lay(.4 * on * band(.0, .34, k, .14) * (.15 + .85 * rim) * (1 - c.team), GLOWED * .75)
    black = on * step(.3, .54, k); new = mix(c.col, CHAR * 1.3, .94 * black); c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col); c.bare = np.maximum(c.bare, black)
    c.lay(.5 * black * np.exp(-(c.edge / .13) ** 2) * step(.42, .56, drawn(85)) * (1 - c.team), NAKED * .62)

def joints(c, on, u, v, lines, wide=.32, dark=.82):
    """Dark joints between plates, wide enough to be seen from where one plays, with a little rust beside them. u, v: two ways over the plate; lines: each through some places (u, v). on: where they may lie."""
    d = np.full(len(c.x), 9.)
    for line in lines:
        for (a, b), (e, f) in zip(line, line[1:]): q = np.c_[u - a, v - b]; w = V(e - a, f - b); d = np.minimum(d, np.linalg.norm(q - np.outer(np.clip(q @ w / (w @ w), 0, 1), w), axis=1))
    d = np.where(on, d, 9.); c.seam = np.minimum(getattr(c, 'seam', 9.), d); c.lay(.5 * np.exp(-((d - wide * .6) / .3) ** 2) * step(.44, .6, cloud(c.P, .6, 91, 2)), STAIN); c.col = c.col * (1 - dark * step(wide / 2 + .07, wide / 2 - .05, d))[:, None]

def lens(v, at, aim, r, **k):
    """Dark glass, bulging, with a dull gleam above. at: the middle of its rim; aim: a place to which it looks."""
    def glass(c): q = np.hypot(c.b, c.c) / r; c.lay(c.all, rgb(24, 32, 34)); c.lay(.85 * step(.6, .15, np.hypot(c.b / r - .2, c.c / r - .4)), rgb(178, 194, 186)); c.lay(.45 * band(.72, .9, q, .08) * step(.1, -.6, c.c / r), rgb(104, 116, 112)); c.lies -= 1; c.rough = c.all * .35
    v.round([(-.3, r), (.03 * r, r), (.22 * r, r * .68), (.3 * r, r * .3), (.31 * r, 0)], along(at, aim), glass, 14, w=.02, fine=1.4, **k)

def slot(v, x, y, z, bars, paint=None, lie='y', frame=.3, high=.18, at=None, tone=.8):
    """A vent that stays calm from afar: a raised frame, and in it a dark field with soft bars, painted. lie: the axis along which each bar goes."""
    def dark(c): t = c.a / (x[1] - x[0] - 2 * frame) if lie == 'y' else c.b / (y[1] - y[0] - 2 * frame); c.lay(c.all, DARK * .8); c.lay(.8 * band(.3, .7, (t + .5) * bars % 1, .14), STEEL * tone); c.lies -= 1; c.bare = c.all; c.spared = .5
    v.box(x, y, (z - .2, z + high), paint, w=.15, at=at); v.box((x[0] + frame, x[1] - frame), (y[0] + frame, y[1] - frame), (z, z + high + .03), dark, w=.02, fine=1.3, at=at)

def lid(v, at, r, paint=None, high=.16):
    """A low round lid whose rim and seam are painted, so that no bright edge breaks up into dots from afar."""
    coat = v.painter(paint)
    def skin(c): coat(c); q = np.hypot(c.b, c.c) / r; c.col = c.col * (1 - .55 * step(.8, .97, q) - .4 * np.exp(-((q - .62) / .06) ** 2))[:, None]; c.bare = c.all
    v.round([(-.1, r), (high * .5, r), (high, r * .84), (high + .02, 0)], put(at, UP), skin, 14, w=.05)

def breach(v, at, wide, high, torn=(1., .72, .9, .6, .97, .8, .62, 1.04, .7, .86, .58, .92, .76), petals=((2, .9), (5, .5), (9, .75)), lit=(0, -1), paint=STEEL):
    """A hole torn into a plate: an outline of unlike teeth, black, in it the broken edge of the plate, bright only where the light falls on it, and a bent bar; round it pieces of the plate, unlike each other, that are bent out. at: its middle, X and Y in the plate, Z off it. torn: how far each corner lies from the middle. petals: (which corner, how long). lit: the side of the hole that the light falls on. Say the place to `Burnt.dents` too."""
    n = len(torn); a = (np.arange(n) + .32 * np.sin(np.arange(n) * 2.4)) * 2 * np.pi / n; o = np.c_[torn * np.cos(a) * wide / 2, torn * np.sin(a) * high / 2]; side = unit(V(*lit)); low = lambda c: (c.a * side[0] + c.b * side[1]) / (.5 * np.hypot(wide * side[0], high * side[1]))
    def inside(c): c.lay(c.all, rgb(9, 8, 8)); c.lay(.8 * step(.1, .8, low(c)), rgb(66, 48, 34)); c.lay(step(.22, .12, c.edge) * step(.35, .7, low(c)), STEEL * 1.7); c.bare = c.all; c.spared = 1; c.lies -= 1
    def bent(c): c.lay(c.all, paint * .6); c.lay(step(.4, .9, c.N @ SUN) * .7, STEEL * 1.5); c.bare = c.all; c.spared = .9
    v.stack(o, [(-.06, 0), (.05, 0)], inside, at=at, w=.01, fine=1.2)
    v.box((-wide * .4, wide * .34), (-.11, .11), (.02, .14), lambda c: (c.lay(c.all, STEEL * .65), setattr(c, 'spared', .9)), w=.03, at=[at @ put((0, high * .04, 0), turned(('z', 24), ('y', 5)))], fine=.7)
    for i, long in petals: p, r = V(*o[i], 0), V(*o[(i + 1) % n], 0); m = (p + r) / 2; out = unit(m); tip = m + out * .55 * long + V(0, 0, .6 * long) + (r - p) * .2; t = unit(np.cross(r - p, tip - p)) * .1; v.add(solid([[p, r, tip], [p + t, r + t, tip + t]], .02), bent, at=at, fine=.8)
