# What the Helix and what he carries are made with, for other heavy helicopters too: a hull with flat sides and round corners, sheets riveted onto it, louvres and windows.
import copy
from vehicles.air import *
from vehicles.crusader_parts import CHAR, rivets, sooty, worn
from vehicles.gattling_parts import RED, RIM, joint, red_star, used
from vehicles.paladin_parts import breach, dent

GREEN, PALE, DEEP = rgb(126, 138, 84), rgb(166, 175, 126), rgb(86, 99, 55)
CHROME, IRON, BLACK = rgb(176, 180, 182), rgb(84, 88, 82), rgb(11, 12, 12)
MURK, GLEAM, SCORCH = rgb(44, 50, 48), rgb(212, 214, 206), rgb(66, 48, 30)


class Heavy(Craft):
    """A Craft that has burnt where a shell hit it. blazes: ((x, y, z), radius, way, length), one broad trail of soot for each source (`plume`); dents: ((x, y, z), radius) of a hole, round which the plate is pressed in; grime: how sooty all the rest is along its edges, 0 to 1; wounds: the torn black burns on top of all that (`wound`)."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.blazes, v.dents, v.grime, v.wounds = [], [], 0., []
    def add(v, sheets, paint=None, at=None, both=False, fine=1., under=None):
        kept, v.under = v.under, v.under if under is None else under; places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); coat = v.painter(paint)
        def black(c): coat(c); dent(c, v.dents); plume(c, v.blazes, v.grime); wound(c, v.wounds)
        sides = [(sheets, places), ([copy.copy(sh) for sh in sheets], [FLIP @ M for M in places])] if both and v.blazes else [(sheets, places + [FLIP @ M for M in places if both])]          # what has burnt on the left has not on the right, so each side has sheets of its own
        for q, where in sides: super().add(q, black if v.blazes else paint, where, False, fine)
        v.under = kept


class Loose(base.Sky):
    """For parts that turn, or that the game hides (`v.on(.., turns=True)`): they leave no shade on the hull, which would stay when they are gone, and it none on them."""
    def of(s, at, normal, turns, *more, **k):
        if not turns: return super().of(at, normal, turns, *more, **{**k, 'alone': True})
        hull, s.hull = s.hull, s.hull[:0]; out = super().of(at, normal, turns, *more, **k); s.hull = hull; return out


def trunk(stations, arc=3, ends=(True, True)):
    """A hull along X with flat sides and round corners. stations: (x, half its width, low, high, radius of its shoulders, radius of its belly[, y of its middle]), one behind the other. ends: whether the first and the last are closed by a flat face."""
    rows, nos = [], []; t = np.radians(np.linspace(0, 90, arc + 1))
    for x, w, lo, hi, up, down, *mid in stations:
        y0 = mid[0] if mid else 0; up, down = min(up, w, (hi - lo) * .6), min(down, w, (hi - lo) * .5)
        right = [((0, lo), (0, -1))] + [((w - down + down * math.sin(a), lo + down - down * math.cos(a)), (math.sin(a), -math.cos(a))) for a in t] + [((w - up + up * math.cos(a), hi - up + up * math.sin(a)), (math.cos(a), math.sin(a))) for a in t] + [((0, hi), (0, 1))]
        ring = right + [((-y, z), (-m, n)) for (y, z), (m, n) in right[-2:0:-1]]; ring.append(ring[0]); rows.append([(x, y0 + y, z) for (y, z), _ in ring]); nos.append([(0, m, n) for _, (m, n) in ring])
    P, N = np.array(rows, float), np.array(nos, float); d = np.gradient(P, P[:, 0, 0], axis=0); N = unit(N - (N * d).sum(-1, keepdims=True) / (d * d).sum(-1, keepdims=True) * d)
    half = (P.shape[1] + 1) // 2; below = [grid(P[:, k], N[:, k]) for k in (slice(0, 3), slice(-3, None))]; above = [grid(P[:, 2:half], N[:, 2:half]), grid(P[:, half - 1:-2], N[:, half - 1:-2])]          # its belly apart, so that it gets fewer points of the picture
    for sh in below + above: sh.edge = lambda q: np.full(len(q), 9.)
    return above + below + [face(P[i, :-1], V(np.sign(P[i, 0, 0] - P[j, 0, 0]), 0, 0)) for i, j, on in ((0, -1, ends[0]), (-1, 0, ends[1])) if on]


# ---------------------------------------------------------------- paint
def sheeted(c, a, b, x, y, tone=1., on=1., wide=.12, deep=.5, light_=.12):
    """A sheet of metal riveted onto a body: where a lies in x and b in y it has a tone of its own, a dark joint round it, and a little light inside of that."""
    d = np.maximum(np.abs(a - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(b - sum(y) / 2) - (y[1] - y[0]) / 2); on = np.clip(on * np.ones(len(d)), 0, 1)
    c.col = c.col * (1 + on * ((tone - 1) * step(.05, -.05, d) - deep * np.exp(-(d / wide) ** 2) + light_ * np.exp(-((d + 2.2 * wide) / wide) ** 2)))[:, None]; return d

def louvres(c, a, b, x, y, n, on=1., rim=PALE * 1.25, bar=DEEP * .8):
    """A black opening with n slats across b in a pale frame, painted."""
    d = np.maximum(np.abs(a - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(b - sum(y) / 2) - (y[1] - y[0]) / 2); t = (b - y[0]) / (y[1] - y[0]) * n % 1; c.lay(on * step(.3, .2, d), rim); c.lay(on * step(.05, -.02, d), BLACK, .9); c.lay(on * step(.0, -.08, d) * band(.55, .95, t, .12), bar)

def window(a, b, x, y, r=.3):
    """How far a place is from a window with round corners; inside it is below 0."""
    q = np.stack([np.abs(a - sum(x) / 2) - (x[1] - x[0]) / 2 + r, np.abs(b - sum(y) / 2) - (y[1] - y[0]) / 2 + r]); return np.linalg.norm(np.maximum(q, 0), axis=0) + np.minimum(q.max(0), 0) - r

def glass(c, d, frame=DEEP * .45, shine=0., broken=0., low=8.3, high=10.5):
    """Windows of an armoured cab: dull grey glass, dark at its foot and pale above, with one soft slanted gleam. d: how far from the edge of one, below 0 inside. broken: where they are smashed, a mask: black, with short teeth of glass along the frame. low, high: between which heights it goes from dark to pale."""
    t = .5 + .5 * np.sin(c.y * 1.1 + c.z * 1.6 + shine); up = step(low, high, c.z); c.lay(step(.36, .24, d), frame); k = step(.05, -.07, d); c.lay(k, mix(mix(np.broadcast_to(MURK, c.col.shape), GLEAM, .25 + .6 * up), WHITE, .7 * step(.55, .9, t) * step(0, .35, up)), .35); c.bare = np.maximum(c.bare, k)
    teeth = .06 + 1.5 * step(.5, .78, cloud(c.P * V(1, 1, .6), 1.5, 4, 2)) + .3 * np.abs((np.arctan2(c.z - 9.1, c.y + c.x * .7) * 3.7) % 1 - .5); gone = k * broken * step(-.02, -.14, d + teeth); c.lay(gone, BLACK * .6, .95); c.spared = np.maximum(getattr(c, 'spared', 0), .7 * k)

def plume(c, fires, grime=0.):
    """What one fire leaves on an aircraft that flew on: one broad trail out of its source, black there, brown and ever thinner behind, with soft sides and no stripes. `c.spared` keeps a share of what lies below."""
    on = (1 - .75 * c.team) * (1 - getattr(c, 'spared', 0)); rim = np.exp(-(c.edge / .5) ** 2); k = np.zeros(len(c.x)); c.col = c.col * (1 - grime * on * (.14 + .26 * step(.36, .66, cloud(c.P * V(.13, .5, .5), .5, 82, 2)) + .2 * rim * step(.42, .6, cloud(c.P * V(.4, 1, .6), .5, 81, 2))))[:, None]
    for at, r, way, long in fires:
        q = c.P - V(*at); d = unit(V(*way)); u = q @ d; w = np.linalg.norm(q - np.outer(u, d), axis=1); t = np.clip(u / long, 0, 1); wide = r * (1 + .5 * t); f = 1 - np.hypot(w / wide, np.minimum(u, 0) / (.8 * r)) + .38 * (cloud(c.P * V(.16, .55, .5), .9, 71, 2) - .5)
        k = np.maximum(k, step(0, .62, f) * (1 - t) ** .75 * step(1, .7, t))
    k = k * on * (1 - .85 * getattr(c, 'blown', 0)); sooty(c, mix(np.broadcast_to(SCORCH, c.col.shape), CHAR * 1.2, step(.45, .9, k)), .88 * step(0, .8, k)); c.bare = np.maximum(c.bare, step(.3, .7, k))

def wound(c, hits):
    """Torn black burns, which one sees from where one plays: a ragged outline with points of unlike length, black at the heart, here and there the pale edge of the skin, thin brown smoke round it and drawn out behind. hits: ((x, y, z), radius, way, how much longer it is that way[, how much smoke]). Few, unlike in size, and lying unlike ways: of one size and one way they are a cow's hide or a zebra. The army's colour stays, and of a mark that `c.spared` keeps a little."""
    if not hits: return
    spared = getattr(c, 'spared', 0) * np.ones(len(c.x)); on = (1 - .9 * c.team) * np.where(spared > .95, 0, 1 - .3 * spared); heart = np.zeros(len(c.x))
    for i, (at, r, way, long, *smoky) in enumerate(hits):
        q = c.P - V(*at); d = unit(V(*way)); u = q @ d; far = np.hypot(u / long, np.linalg.norm(q - np.outer(u, d), axis=1)) / r; near = far < 1.5
        if not near.any(): continue
        dice = np.random.default_rng(7 + i); turn = np.arctan2(q @ unit(np.cross(unit(c.N[near].mean(0)), d)), u / long); points = (np.arange(11) + dice.uniform(-.4, .4, 11)) * 2 * np.pi / 11          # points of unlike length all round it, and between them it goes in
        reach = .66 + np.max([(.05 + .62 * h * h) * np.maximum(1 - np.abs((turn - k + np.pi) % (2 * np.pi) - np.pi) / w, 0) for k, h, w in zip(points, dice.uniform(0, 1, 11), dice.uniform(.3, .6, 11))], 0)
        size = r ** .7; f = 1.1 * (reach + 1.5 * (cloud(c.P, .85 / size, 90 + i, 4) - .5) * step(.1, .6, far) - far)
        back = (at[0] - c.x) / (6 * r); side = np.linalg.norm(q[:, 1:], axis=1) / (r * (.55 + .5 * np.clip(back, 0, 1))); drawn = step(-.05, .06, back) * np.maximum(1 - back, 0) ** 1.3 * np.exp(-side ** 2 * (.7 + 1.2 * cloud(c.P * V(.3, 1.2, 1), 1, 15 + i, 2))); smoke_ = np.maximum(.55 * step(-.6, .1, f), .95 * drawn) * (smoky[0] if smoky else 1.)
        sooty(c, mix(np.broadcast_to(SCORCH * .8, c.col.shape), CHAR * 2, step(.4, .9, smoke_)), on * .72 * smoke_); lip = band(-.13, .03, f, .04) * step(.5, .58, cloud(c.P, .7 / size, 20 + i, 2)) * step(-.5, .3, (q @ V(.5, .2, .6)) / r); c.lay(on * .75 * lip, NAKED * .74)
        k = step(-.03, .1, f); c.lay(on * k * .97, mix(np.broadcast_to(CHAR * .9, c.col.shape), rgb(36, 32, 27), .7 * step(.75, .3, f) * step(.48, .66, cloud(c.P, 1.1, 30 + i, 2)))); heart = np.maximum(heart, k)
    c.bare = np.maximum(c.bare, heart)

def field(c, at, way, long, wide, colour, k=.9, seed=0, on=1.):
    """One large soft-edged field of camouflage, seen from above: at (x, y), its length lying `way` degrees from ahead. Few and large: many small ones are dirt."""
    a = math.radians(way); x, y = c.x - at[0], c.y - at[1]; u, w = x * math.cos(a) + y * math.sin(a), y * math.cos(a) - x * math.sin(a); d = (np.abs(u / long) ** 3 + np.abs(w / wide) ** 3) ** (1 / 3) + .55 * (cloud(c.P * V(1, 1, .4), .33, 60 + seed, 2) - .5); c.lay(k * on * step(1.1, .84, d), colour)

def war_star(c, x, y, r, on=1., lift=1., burnt=None):
    """China's red star with a narrow pale rim. lift: how much brighter, where it stands in the shade. burnt: (x, y), on which side of it a third has been scorched away: brown and without a rim there."""
    d = star(x, y, r); gone = 0. if burnt is None else step(-.1, .3, (x * burnt[0] + y * burnt[1]) / (math.hypot(*burnt) * r) + .8 * (cloud(c.P, .8, 73, 2) - .5)); inside = on * step(.03, -.05, d)
    c.lay(on * step(.15, .05, d) * .75 * (1 - gone), RIM); c.lay(inside, RED * np.reshape(lift * np.ones(1), (-1, 1))); c.col = c.col * (1 - .74 * inside * gone)[:, None]; c.spared = np.maximum(getattr(c, 'spared', 0), on * step(.3, .1, d) * (.9 - .55 * gone))

def lifted(sheets, k=.5, low=-.5, at=None):
    """Upright walls that take some of the light from above: in the game the side away from the sun is nearly black, and nobody would see what is painted on it. at: where the piece stands, if it is turned."""
    R = np.eye(3) if at is None else at[:3, :3]; out = []
    for sh in sheets: n = np.array(sh.normal) @ R.T; wall = (n[:, 2] > low) & (n[:, 2] < .5); n[wall] = unit(n[wall] + V(0, 0, k)); out.append(copy.copy(sh)); out[-1].normal = n @ R
    return out
