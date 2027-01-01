# First made for the B-3, the B-52 and the Spectre gunship: one skin over a whole flying wing, a skin that bends and tears, and marks that stand on large calm fields.
import copy
from vehicles.air import *
from vehicles.paladin_parts import Burnt, blaze
from vehicles.kit import men
noise = men.noise
from vehicles import shadow_parts


def naca(u):
    """How thick a wing is so far behind its leading edge (0 to 1): 1 at its thickest place, round ahead, sharp behind."""
    u = np.clip(u, 0, 1); return 9.95 * (.2969 * np.sqrt(u) - .126 * u - .3516 * u ** 2 + .2843 * u ** 3 - .1015 * u ** 4)

def skin_over(y, lead, trail, height, at, sign=1, warp=None):
    """One smooth sheet over (sign 1) or under (-1) a flying wing, from the middle to the left tip. y: where its rows lie; lead, trail: f(y), x of its edges; at: how far ahead its columns lie, 0 the trailing edge, 1 the leading one; height: f(x, y, u), u as in `naca`. warp: f(places), what a hit has bent. It lies flat in the picture as one sees it from above, and its two sides do not touch: else the drawing takes faces away from its edge when it is far off."""
    y, t = np.array(y, float), np.array(at, float); Y = np.broadcast_to(y[:, None], (len(y), len(t))); a, b = lead(y)[:, None], trail(y)[:, None]; X = b + (a - b) * t; P = np.stack([X, Y, height(X, Y, 1 - t[None] + 0 * X) + .003 * sign], -1); flat = P[..., :2].copy()
    n = men.normals(P, False); n = n * np.where(n[..., 2:] * sign > 0, 1, -1); n[0, :, 1] = 0; n[0] = unit(n[0]); e = np.gradient(a[:, 0], y); n[:, -1] = unit(np.c_[np.ones(len(y)), -e, sign * .7 * np.ones(len(y))])
    if warp: q = warp(P.reshape(-1, 3)).reshape(P.shape); m = men.normals(q, False); P, n = q, np.where((np.linalg.norm(q - P, axis=-1) > .01)[..., None], m * np.where((m * n).sum(-1, keepdims=True) > 0, 1, -1), n)
    sh = grid(P, n); sh.flat = flat.reshape(-1, 2); o = np.r_[np.c_[trail(y), y], [[lead(y[-1:])[0], y[-1]]]]
    def edge(q): a, d = o[:-1], np.diff(o, axis=0); s = np.clip(((q[:, None] - a) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1); return np.linalg.norm(q[:, None] - a - s[..., None] * d, axis=-1).min(1)
    sh.edge = edge; return sh

def way(c, a, b):
    """Of a line on the upper side from a to b, both (x, y): how far a point lies to its left, and how far along it."""
    a, b = V(*a), V(*b); d = unit(b - a); q = np.c_[c.x, c.y] - a; return q @ V(-d[1], d[0]), q @ d

def strip(c, a, b, lo, hi, colour, soft=.06, deep=.0, team=False, much=1.):
    """A painted plate along that line, from lo to hi to its left, with a dark joint round it if `deep`."""
    side, along_ = way(c, a, b); long = np.linalg.norm(V(*b) - V(*a)); d = np.maximum(np.abs(side - (lo + hi) / 2) - (hi - lo) / 2, np.abs(along_ - long / 2) - long / 2); c.lay(much * step(soft, -soft, d), colour, team=team)
    if deep: c.col = c.col * (1 - deep * np.exp(-(d / .13) ** 2))[:, None]
    return d

def joint(c, d, deep=.3, wide=.12, on=1.):
    """A joint between plates where d is 0: dark, and pale beside it where its edge takes the light."""
    c.col = c.col * (1 - deep * on * np.exp(-(d / wide) ** 2) + .35 * deep * on * np.exp(-((d - 2.2 * wide) / (.9 * wide)) ** 2))[:, None]

def sheeted(c, a, b, wide, seed=1, tone=.07, deep=.2, on=1., shift=0., line=.11):
    """A large field made of plates: a and b say where a point lies on it, wide = (along a, along b) how large a plate is. Each plate has a tone of its own, and every second row is moved by `shift`."""
    i = np.floor(a / wide[0]); q = b + i * shift * wide[1]; j = np.floor(q / wide[1]); h = np.sin(i * 12.99 + j * 78.23 + seed * 3.7) * 43758.5; h = h - np.floor(h); c.col = c.col * (1 + tone * (h - .5) * 2 * on)[:, None]
    for d, w in ((a / wide[0], wide[0]), (q / wide[1], wide[1])): d = (d - np.round(d)) * w; joint(c, d, deep, line, on)

def streaks(c, a, b, much=.16, long=.09, thin=1.1, seed=4, on=1.):
    """What wind and rain have drawn along a, lighter and darker, soft."""
    k = cloud(np.c_[a * long, b * thin, a * 0], 1, seed, 3) - .5; c.col = c.col * (1 + much * 2.4 * k * on)[:, None]

def dashed(c, a, b, lo, hi, colour, dash=.62, wide=.16, deep=.9):
    """A frame of short strokes, painted: a in lo[0]..hi[0], b in lo[1]..hi[1]."""
    x, y = np.abs(a - (lo[0] + hi[0]) / 2) - (hi[0] - lo[0]) / 2, np.abs(b - (lo[1] + hi[1]) / 2) - (hi[1] - lo[1]) / 2; d = np.maximum(x, y); s = np.where(x > y, b, a) / dash % 1; c.lay(deep * step(wide + .05, wide - .05, np.abs(d)) * band(.2, .8, s, .1), colour)

def triangle(c, x, y, r, colour, ahead=1, wide=.14):
    """The outline of a small triangle that points ahead (or back), painted."""
    a, b = (c.x - x) * ahead, c.y - y; d = np.max([-a - r * .5, a * .5 + .866 * b - r * .5, a * .5 - .866 * b - r * .5], 0); c.lay(.85 * step(wide + .05, wide - .05, np.abs(d)), colour)

class Flown(Craft):
    """A Craft that has burnt in flight: `blazes` as `Burnt` in paladin_parts.py has them, each fire with its source and drawn out backwards by the wind. hits: ((x, y, z), radius, `crater`'s words) where a shell has burst (`hit`); lips: the colour of the metal it has laid bare. smoked: how much of its own smoke has settled on all the rest, in long streaks. What burns on one side only gets a picture of its own there."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.blazes, v.hits, v.lips, v.grime, v.smoked, v.cast = [], [], STEEL * 1.7, 0., 0., {}
    def add(v, sheets, paint=None, at=None, both=False, fine=1., under=None):
        coat = v.painter(paint)
        def black(c): coat(c); smoke(c, v.smoked); blaze(c, v.blazes, v.grime); hit(c, v.hits, v.lips)
        places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); right = [FLIP @ M for M in places] if both else []
        if right and v.reached(sheets, places + right): super().add([copy.copy(sh) for sh in sheets], black, right, False, fine, under); right = []
        super().add(sheets, black if v.blazes else coat, places + right, False, fine, under)
    def reached(v, sheets, places): P = np.concatenate([sh.at @ M[:3, :3].T + M[:3, 3] for sh in sheets for M in places]); return Burnt.reached(v, sheets, places) or any(np.linalg.norm(P - V(*p), axis=1).min() < 3 * r + 3 for p, r, _ in v.hits)

def hit(c, hits, metal):
    """The holes of `Flown.hits`. flank: 1 for one in its left side, -1 in its right one; else it looks up. On a flank the lower lip lies in the sun."""
    for i, (p, r, words) in enumerate(hits):
        flank = words.get('flank', 0); q, free = c.P - V(*p), 1 - getattr(c, 'spared', 0); on = step(.35, .6, c.N[:, 1] * flank) * (np.abs(q[:, 1]) < 4) if flank else step(.05, .3, c.N[:, 2]) * (np.abs(q[:, 2]) < 3.5)
        crater(c, q[:, 0], q[:, 2 if flank else 1], r, **{'seed': i + 1, 'metal': metal, 'lit': (-.45, -.9) if flank else (-.66, .75), **{k: w for k, w in words.items() if k != 'flank'}, 'on': on * free})

def lifted(sheets, k=.45):
    """The same sheets, whose light is that of something flatter: the flanks of a tube do not go black when the sun stands behind it. For bodies whose roundness is painted (`polish`)."""
    for sh in sheets: sh.normal = unit(sh.normal + np.where(sh.normal[:, 2:] > -.2, k, 0) * V(0, 0, 1))
    return sheets

def ridge(c, y, wide, on=1., much=.3):
    """The light along the back of a long round body, painted soft: brighter where y is 0, darker beyond `wide`."""
    c.col = c.col * (1 + on * (much * np.exp(-(y / (wide * .62)) ** 2) - much * .55 * step(.9 * wide, 1.6 * wide, np.abs(y))))[:, None]

def bend(P, at, way, out, droop, twist=0., soft=1.2):
    """A wing that has folded: all that lies beyond the line through `at` along `way` (both from above), in the direction `out`, hangs by `droop` degrees (up if above 0) and is turned about its own length by `twist`. soft: how far the bend reaches."""
    q = P.copy(); s = (P[:, :2] - at) @ out; d = soft * np.logaddexp(0, s / soft * 3) / 3; a = np.radians(droop); q[:, :2] -= out * (d * (1 - np.cos(a)))[:, None]; q[:, 2] += d * np.sin(a) + np.tan(np.radians(twist)) * ((P[:, :2] - at) @ way) * np.clip(s / 6, 0, 1); return q

def smoke(c, much):
    """Smoke that the wind has drawn over all of it, in long thin streaks from front to back: no spots, which would be camouflage."""
    k = step(.38, .68, cloud(np.c_[c.x * .06, c.y * .6, c.z * .6], 1, 77, 2)); c.col = c.col * (1 - much * (.24 + .46 * k) * (1 - c.team) * (1 - .6 * getattr(c, 'spared', 0)))[:, None]

def crater(c, x, y, r, seed=1, on=1., metal=STEEL * 1.9, long=1.6, turn=35., keep=0., lit=(-.66, .75), lip=.25):
    """Where a shell has burst on a wing or a back: a few unlike lumps that have run together, black and deep, soft soot round them, and on ONE side a thick broken lip of bare metal that stands up into the sun, with a faint glow of bare metal below it. x, y: how far each point is from its middle; r: half its width; long: how much longer it is than wide, along `turn`. lit: on which side the lip stands; lip: how thick it is at its thickest, against r. keep: how much of the army's colour stays.
    The lip is the outline of the hole itself moved to that side: so it is thick in the middle, runs out to both ends, and is never a line of even width."""
    near = np.nonzero(np.hypot(x, y) < r * (long + 1.3))[0]
    if not len(near): return
    x, y = x[near], y[near]; on = np.broadcast_to(on, len(c.x))[near] * (1 - keep * c.team[near]); k, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); g = np.random.default_rng(700 + seed); n = 4 + (long > 1.8); lumps = [(t * (long - .5) + g.uniform(-.1, .1), g.uniform(-.34, .34), g.uniform(.44, .76) * (1 - .2 * abs(t))) for t in np.linspace(-1, 1, n)] + [(side * (long + g.uniform(.0, .3)), g.uniform(-.7, .7), g.uniform(.13, .22)) for side in (1 - 2 * (seed % 2),)]
    def hole(x, y):                                                      # below 0 inside, in parts of r
        a, b = (x * k + y * s) / r, (y * k - x * s) / r; P = np.c_[a + 9.7 * seed, b, 0 * a]; a, b = a + .9 * (noise(P, .9, 90) - .5), b + .9 * (noise(P, .9, 95) - .5); return np.min([np.hypot(a - p, b - q) - m for p, q, m in lumps], 0) + .34 * (noise(P, 2.3, 190) - .5) + .24 * (noise(P, 5.1, 191) - .5)
    L = unit(V(*lit)); wide = np.clip(lip * r, .42, 1.); rough = lambda k: cloud(np.c_[(x + k * L[0]) / r, (y + k * L[1]) / r, 0 * x] + 3.3 * seed, 2.1, 290, 3); d = hole(x, y); moved = hole(x - wide * L[0], y - wide * L[1]); broken = noise(np.c_[x / r, y / r, 0 * x] + 3.3 * seed, 1.5, 290); col = c.col[near]; team = c.team[near]
    def lay(m, colour): nonlocal col, team; m = np.clip(on * m, 0, 1); col = mix(col, colour, m); team = team * (1 - m)
    col = col * (1 - .62 * on * np.exp(-(np.maximum(d, 0) / .5) ** 1.3) * step(1.2, .7, d))[:, None]; lay(.5 * step(.42, .0, d + .5 * (broken - .5)), SOOT)
    lay(step(.14, -.1, moved) * step(.2, .36, broken) * step(1.25 * wide / r, .1 * wide / r, d), metal); lay(step(.07, -.07, d), rgb(8, 8, 8))
    lay(.8 * step(-.01, -.09, d) * step(-.62, -.1, d) * step(.05, .22, rough(.16 * r) - rough(-.16 * r)), mix(metal * .34, rgb(52, 40, 28), .5))          # lumps of what is bent and melted down in it, lit from the same side, far darker than the lip
    c.col, c.team = c.col.copy(), c.team.copy(); c.col[near], c.team[near] = col, team; bare = np.array(np.broadcast_to(c.bare, len(c.x)), float); bare[near] = np.maximum(bare[near], on * step(.1, 0, np.minimum(d, moved))); c.bare = bare

def polish(c, turn, along_, tones, seed=3, bands=((0, .96), (.12, .9), (.26, .5), (.44, .27), (.66, .3), (.84, .66), (.98, .76), (1.12, .6), (1.36, .2), (1.7, .08), (3.15, .05)), lift=0.):
    """Polished metal, painted: what a tube mirrors lies along it in bands, a bright one on its back, a dark one beside it and a second bright one low on each flank. turn: how far round it a point lies from its top, in radians; along_: how far along it. tones: from the darkest to the brightest. The bands waver a little, since its plates are never quite even, and fine lines run with them. lift: how much brighter than that."""
    q = lambda a, b: np.c_[along_ * a, turn * b, 0 * turn]; t = np.abs(turn + .1 * (cloud(q(.07, 0), 1, seed, 2) - .5)) + .14 * (cloud(q(.11, .6), 1, seed + 3, 2) - .5); k = np.interp(t, *zip(*bands)) + .3 * (cloud(q(.05, 9), 1, seed + 1, 3) - .5) + .34 * (cloud(q(.16, 1.7), 1, seed + 2, 3) - .5) + lift
    tones = np.array(tones); at = np.linspace(0, 1, len(tones)); c.col = np.stack([np.interp(k, at, tones[:, i]) for i in range(3)], 1); c.team = c.team * 0

def burner(v, at, r, hot=1.):
    """A jet engine that burns, seen from behind and above: a disc of yellow fire with an orange rim, close behind the mouth of its nozzle. at: that mouth, X looking out of it. hot: less than 1 is an engine that dies. It looks up as the drawing lights it, for what stands upright would be dull, and nothing shines by itself by day."""
    def fire(c): q = np.hypot(c.b, c.c) / r; c.lay(c.all, mix(mix(np.broadcast_to(rgb(255, 232, 132) * 1.5, c.col.shape), rgb(255, 196, 52) * 1.5, step(.15, .62, q)), rgb(244, 104, 20) * 1.3, step(.66, .92, q)) * hot); c.bare = c.all; c.edge = c.edge * 0 + 9; c.rough = c.all
    sheets = lathe([(-.3, r), (-.24, r * .55), (-.22, 0)], 16)
    for sh in sheets: sh.normal = np.broadcast_to(unit(V(.45, 0, .9)), sh.normal.shape).copy()
    v.add(sheets, fire, at, fine=1.4)

def chevrons(c, x, y, wide, stroke, colour, count=2, apart=None, much=.85, slope=.75):
    """Pale angles behind each other that point ahead, painted large: what one counts on a wing in place of a number, since nothing of ours has writing. x, y: how far a point lies ahead of the tip of the first one, and to its left."""
    for k in range(count): d = np.maximum(np.abs(x + k * (apart or 2.2 * stroke) + slope * np.abs(y)) / math.hypot(1, slope) - stroke / 2, np.abs(y) - wide / 2); c.lay(much * step(.08, -.08, d), colour)

def gap(c, d, on=1., wide=.27, deep=.86, lip=.6):
    """The joint before a flap, as one sees it from far above: deep and dark, and behind it a pale lip where the flap's round nose takes the light. d: how far a point is behind it."""
    c.col = c.col * (1 - deep * on * np.exp(-(d / wide) ** 2) - .3 * on * np.exp(-((d + 2.4 * wide) / (2 * wide)) ** 2) + lip * on * np.exp(-((d - 2.6 * wide) / (1.3 * wide)) ** 2))[:, None]

class Ripped(Wing):
    """A Wing whose end has been torn away. line: [(how far back along its depth, 0 to 1, y where it ends there), ..], front first: uneven, with one or two deep narrow rips. curl: how far the shreds between them are bent up and down. `sheets` has a third one: the dark inside that one sees from its end."""
    def __init__(w, stations, line, curl=.5, seed=0):
        super().__init__(stations); s, l = w.whole, np.array(line, float); t = np.unique(np.r_[[q[0] for q in Wing.SHAPE], l[:, 0]]); end = np.interp(t, *l.T); first = end.min() - 2.; root = s[s[:, 0] < first - 1, 0]; f = np.linspace(0, 1, 5)[:, None]
        Y = np.concatenate([np.broadcast_to(root[:, None], (len(root), len(t))), first + (end - first) * f]); lead, trail, z, thick = (np.interp(Y, s[:, 0], s[:, k]) for k in (1, 2, 3, 4)); X = lead - (lead - trail) * t; h = np.interp(t, *zip(*Wing.SHAPE)) / 2 * thick
        z = z + curl * np.maximum((Y - first) / (end.max() - first), 0) ** 2 * np.sin(t * 9 + seed); w.cuts = [np.c_[X[-1], Y[-1]]]; flat = np.c_[X.ravel(), Y.ravel()]; outline = lambda q: np.min([np.interp(q[:, 1], s[:, 0], s[:, 1]) - q[:, 0], q[:, 0] - np.interp(q[:, 1], s[:, 0], s[:, 2])], 0); w.sheets = []
        for up in (1, -1): P = np.stack([X, Y, z + up * (h + .003)], -1); n = men.normals(P, False); n = n * np.where(n[..., 2:] * up > 0, 1, -1); sh = grid(P, unit(n * V(.3, .3, 1) + V(0, 0, .6 * up))); w.sheets.append(Sheet(sh.at, sh.normal, flat, sh.tri, outline))
        w.top, w.under = w.sheets; ends = np.stack([np.stack([X[-1], Y[-1], z[-1] + up * (h[-1] + .003)], -1) for up in (1, -1)]); w.sheets.append(grid(ends, np.broadcast_to(V(0, .8, .6), ends.shape)))

def scorched(w, skin, black=2.4, metal=STEEL * 1.9):
    """The paint of a wing that has been torn (`Ripped`, or a Wing with bites): soot that grows thin unevenly, and at the edge itself bare metal, thick here and gone there: no line of even width."""
    def torn(c):
        skin(c); d = w.torn(c); k, m = cloud(c.P, .5, 71, 3), cloud(c.P, .9, 72, 2); sooty(c, CHAR * .8, .94 * step(black, .25 * black, d + 3 * (k - .5))); c.lay(step(.42, .22, d + 1.5 * (m - .5)), mix(np.broadcast_to(metal, c.col.shape), metal * .5, step(.4, .6, k))); c.team = c.team * step(0, .8, d + 2 * (k - .5)); c.bare = np.maximum(c.bare, step(black, 0, d))
    return torn

def end_of(w, colour=CHAR * .9):
    """The paint of its inside (the third of `Ripped.sheets`): black, with a few ribs in the light."""
    return lambda c: (c.lay(c.all, colour), c.lay(.6 * step(.6, .7, cloud(c.P, .8, 12, 2)), STEEL * .8), setattr(c, 'bare', c.all))

def spar(v, a, b, r, M=None, colour=STEEL * .8):
    """The end of a beam that stands out of a torn wing: thinner to its end, burnt at its root. M: where it stands, for the right side FLIP."""
    long = math.dist(a, b); ring = lambda x, k: [(x, k * r, .9 * k * r), (x, -k * r, .9 * k * r), (x, -k * r, -.9 * k * r), (x, k * r, -.9 * k * r)]; tip = ring(long, .5); tip = [(long - .8 * r * i, y, z) for i, (_, y, z) in enumerate(tip)]
    def skin(c): c.lay(c.all, colour); c.lay(.9 * step(.75 * long, .1 * long, c.a + 2 * (cloud(c.P, .8, 5, 2) - .5)), CHAR * 1.5); c.bare = c.all
    v.add(solid([ring(0, 1), tip], .03), skin, (np.eye(4) if M is None else M) @ along(a, b), fine=.5)

class Apart(base.Sky):
    """For wings that swing (`v.on(.., turns=True)`): they throw no painted shade on the body, and it none on them, since that would stay where they were; and nothing of them is thrown away that only shows when they are out."""
    def of(s, at, normal, turns, *more, **k):
        if not turns: return super().of(at, normal, turns, *more, **{**k, 'alone': True})
        hull, s.hull = s.hull, s.hull[:0]; out = super().of(at, normal, turns, *more, **k); s.hull = hull; return out

def calm(w):
    """A Wing whose light is that of a nearly flat plate: seen from behind, a round front edge that looks away would else be a black line along the whole wing."""
    for sh, up in zip(w.sheets, (1, -1)): sh.normal = unit(sh.normal * V(.3, .3, 1) + V(0, 0, .6 * up))
    return w
