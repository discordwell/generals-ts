# What the trains of the maps are made with, beyond the toolbox (docs/vehicles.md): bodies drawn along the track, wheels that roll, bogies, couplings, ladders, and old paint with rust that has run down. X is ahead, along the track.
import json, struct
import numpy as np
from vehicles import kit
from vehicles.kit import DARK, LEFT, UP, V, Sheet, about, along, band, cloud, face, grid, lathe, mix, put, rgb, soft, solid, step, turned, unit
from things import things
from things.things import Thing, chance

IRON, BLACK, PALE_RUST, SOIL = rgb(92, 88, 84), rgb(26, 25, 24), rgb(176, 112, 66), rgb(132, 112, 84); BOGIE = rgb(122, 76, 60)
WHEEL = 2.5                              # the radius of nearly all wheels; axles lie as high
HIDDEN = ('MESH05',)                     # where the game has a flat picture of a ladder, ours is a ladder


class Train(Thing):
    """A Thing of 1,024 points that rolls. strip: how high the piece of the picture with its wheels is. quality: how finely the picture is written, of 100. Whoever drives is swept by the wind: a third of the sand or snow of the map stays, or all trains of a desert have yellow roofs."""
    def __init__(v, coat, strip=64, hides=HIDDEN, quality=86, **look):
        super().__init__(coat, size=1024, **dict(dict(side=.9, snow=.3), **look)); kit.STRIP = strip; v.rims, v.quality, v.shade = [], quality, []; v.without += list(hides)

    # Its edges are sharp (w=0): both faces have corners of their own in the same place, and the paint has the light on the edge. Of an edge that is cut off the drawing folds up the cut when the car is small on the screen (enhance_fewer.rs). When these were made a whole wall was then lit as its underside is, a bright patch with a hard edge; now it keeps its light.
    def box(v, *a, w=0, **k): super().box(*a, w=w, **k)
    def hull(v, outline, wide, paint=None, w=0, **k): super().hull(outline, wide, paint, w, **k)
    def stack(v, plan, levels, paint=None, w=0, **k): super().stack(plan, levels, paint, w, **k)
    def round(v, profile, at, paint=None, cols=16, w=0, **k): super().round(profile, at, paint, cols, w, **k)
    def long(v, section, x0, x1, paint=None, w=0, **k):
        """A body out of its outline from ahead, (y, z), from x0 to x1."""
        s = np.array(section, float); v.add(solid([np.c_[np.full(len(s), x), s] for x in (x0, x1)], w), paint, **k)
    def rods(v, ways, r, paint=None, cols=4, fine=.5, **k):
        """Struts, rails and rungs, each from one place to another: [(a, b), ..]. All share one piece of the picture."""
        v.add(lathe([(0, r), (1, r)], cols, 0.), paint, [along(a, b) @ np.diag([float(np.linalg.norm(V(*b) - V(*a))), 1, 1, 1]) for a, b in ways], fine=fine, **k)
    def ladder(v, foot, high, across, rungs, paint=IRON, r=.13, **k):
        """Two rails and so many rungs. foot: the middle of its lower end. high: how far up. across: a vector, half its width."""
        a, u, h = V(*foot), V(*across), V(0, 0, high); v.rods([(a - u, a - u + h), (a + u, a + u + h)], r, paint, **k); v.rods([(a - u + h * (i + .6) / rungs, a + u + h * (i + .6) / rungs) for i in range(rungs)], r * .9, paint, **k)

    # ---- its shadow: closed bodies that nobody sees, a little inside of what is seen, in place of all that is (`shadow` in docs/own-models.md). Nothing thin is among them: the shadow of a ladder or a rail on the car's own wall is a stain.
    def casts(v, *rings): v.shade.append(np.array(rings, float))          # rings of equally many corners, one behind the other; neighbours have parallel sides, so that all its faces are flat
    def cast_box(v, x, y, z, both=False, g=.1):
        for s in (1, -1)[:2 if both else 1]: (a, b), (c, d), (e, f) = ((q[0] + g, q[1] - g) for q in (x, sorted((y[0] * s, y[1] * s)), z)); v.casts(*[[(a, c, h), (b, c, h), (b, d, h), (a, d, h)] for h in (e, f)])
    def cast_long(v, section, x0, x1): v.casts(*[at_x(x, section) for x in (x0, x1)])
    def cast_side(v, outline, wide, both=False):
        """Out of its outline from the side, (x, z); wide: half its width, or from where to where at the left."""
        lo, hi = wide if isinstance(wide, tuple) else (-wide, wide); [v.casts(*[[(x, s * y, z) for x, z in outline] for y in (lo, hi)]) for s in (1, -1)[:2 if both else 1]]
    def cast_round(v, x_r, mid=(0, 0), cols=12, M=np.eye(4)): a = np.radians((np.arange(cols) + .5) * 360 / cols); v.casts(*[np.c_[np.full(cols, x), mid[0] + np.cos(a) * r, mid[1] + np.sin(a) * r] @ M[:3, :3].T + M[:3, 3] for x, r in x_r])

    # ---- what it rolls on
    def roll(v, axles, r=WHEEL, y=(4.3, 5.5), cols=12, rim=0, hub=True):
        """Wheels at these places along the track, on both sides. Nothing in the game's model turns them, so their shape stands still and their picture goes round: it runs once round the wheel, and the drawing moves it as it moves that of a track. rim: which of `v.rims` they have."""
        big, low, high, _ = v.rims[rim]; scale = kit.STRIP / kit.SIZE; a = np.radians(np.linspace(-90, 270, cols + 1) + 180 / cols); u = a * r / (2 * np.pi * big); ring = np.stack([np.cos(a), 0 * a, np.sin(a)], 1); row = lambda q: np.full(cols + 1, low + (high - low) * q) * scale
        for x in axles:
            at = lambda k, y: V(x, y, r) + ring * r * k; out = np.broadcast_to(V(0, 1., 0), ring.shape); slant = unit(ring * .5 + V(0, 1, 0))
            for P, N, T in (([at(1, y[0]), at(1, y[1])], [ring, ring], [row(.02), row(.1)]), ([at(1, y[1]), at(.8, y[1] - .06), at(.3 if hub else .06, y[1] - .1)], [out] * 3, [row(.14), row(.32), row(.76 if hub else .97)]), ([at(.3, y[1] - .1), at(.13, y[1] + .25)], [slant, slant], [row(.78), row(.97)]))[:3 if hub else 2]:
                v.tracks.append((('track_left', 'track_right'), grid(np.stack(P), np.stack(N)), np.concatenate([np.c_[u, t] for t in T])))
    def bogie(v, x, paint=IRON, half=2.85, wide=5.75):
        """Two axles in a frame that lies outside of their upper half, with their boxes and the springs between them. x: its middle."""
        o = [(-half - 1.5, 3.4), (-half - 1.5, 4.1), (-half + .6, 4.65), (half - .6, 4.65), (half + 1.5, 4.1), (half + 1.5, 3.4), (1.6, 3.), (1.2, 1.9), (-1.2, 1.9), (-1.6, 3.)]
        v.hull([(x + a, b) for a, b in o], (wide - .25, wide + .25), paint, both=True, fine=.8); v.box((-.62, .62), (-.2, .3), (-.75, .8), paint, at=[put((x + s * half, wide + .2, WHEEL)) for s in (-1, 1)], both=True, fine=.8)
        v.round([(-.75, .55), (.75, .55)], put((x, wide + .1, 3.)) @ put(turn=UP), lambda c: (c.lay(c.all, IRON * .9), np.multiply(c.col, (.7 + .45 * np.sin(c.a * 12))[:, None], out=c.col)), 7, both=True, fine=.6)
        v.box((x - half - 1.9, x + half + 1.9), (-3.6, 3.6), (1.3, 5.), DARK, fine=.15); v.cast_side([(x - half - 2.3, 2.5), (x - half - 1.2, .6), (x + half + 1.2, .6), (x + half + 2.3, 2.5), (x + half + 1.8, 4.8), (x - half - 1.8, 4.8)], 5.2)
    def coupling(v, x, z=3.2, paint=None, back=6.):
        """A bar with a claw at its end, hooked to one side, so that it lies beside that of the next car. x: where it ends; it looks the way x lies. back: how far its bar reaches under the car."""
        s = np.sign(x); M = put((x, 0, z), None if s > 0 else turned(('z', 180))); skin = paint or rusted(rgb(78, 50, 40), .4, 4, rust=rgb(112, 66, 46))
        v.box((-4.6, -2.7), (-2.5, 2.5), (-1., 1.), skin, at=[M], fine=.7); v.box((-back, -4.5), (-1.1, 1.1), (-.8, .8), skin, at=[M], fine=.5); v.box((-2.9, -1.1), (-.62, .62), (-.55, .55), skin, at=[M], fine=.7)
        v.stack([(-1.5, -.75), (-.9, -1.15), (-.1, -1.1), (0, -.7), (-.55, -.45), (-.6, .1), (-.15, .45), (-.3, 1.), (-1.1, 1.05), (-1.5, .7)], [(-.85, 0), (.85, 0)], skin, at=[M], fine=.7)
        v.cast_box(sorted((x, x - s * (back - .2))), (-1, 1), (z - .7, z + .7)); v.cast_box(sorted((x - s * 2.8, x - s * 4.5)), (-2.4, 2.4), (z - .9, z + .9))
        v.tube([M[:3, :3] @ V(*p) + M[:3, 3] for p in ((-2.8, 1.7, -.2), (-1.7, 1.8, -.5), (-.8, 1.7, -1.5), (-.1, 1.3, -1.3))], .17, BLACK, 4)
    def drawn(v, a, b, z=3.5, paint=None):
        """What holds two cars together that are one model: a flat block under the end of each (they end at a and b), a fork that goes from the one to the other, and the bar between its tongues. Black: in the colour of old iron the sun makes it as light as the ground, and the train has come apart."""
        skin = paint or rusted(rgb(40, 33, 31), .25, 4, rust=rgb(74, 46, 36), dirt=0)
        for lo, hi in ((a - 2.6, a), (b, b + 2.6)): v.box((lo, hi), (-2.8, 2.8), (z - .8, z + .75), skin, fine=.7); v.cast_box((lo, hi), (-2.8, 2.8), (z - .8, z + .75))
        v.box((a - .1, b + .1), (-.5, .5), (z - .45, z + .35), skin, fine=.7); v.box((a - .1, b + .1), (.95, 1.75), (z - .6, z + .55), skin, both=True, fine=.7); v.cast_box((a - .1, b + .1), (-1.75, 1.75), (z - .55, z + .5))
    def fan(v, at, r, turn=0., n=4):
        """Long blades of one size with round ends that grow out of the hub, seen from above in a dark pot."""
        o = [(.1, -.3), (.34, -.24), (.62, -.34), (.84, -.35), (.97, -.2), (1, 0), (.97, .2), (.84, .35), (.62, .34), (.34, .24), (.1, .3)]; blade = face(np.array([(x * r, y * r, .05 - .1 * y * r) for x, y in o]), unit(V(0, .1, 1)))
        def paint(c): q = np.hypot(c.a, c.b) / r; c.lay(c.all, rgb(178, 182, 182)); c.col = c.col * (.62 + .5 * step(.25, .75, q) + .2 * (c.b / r))[:, None]; c.lay(.35 * step(.5, .68, cloud(c.P, .9, 121, 3)), rgb(104, 92, 82))
        v.add([blade], dull(paint), [put(at, about('z', 360 / n * i + turn)) for i in range(n)], fine=.9); v.round([(0, .25 * r), (.18, .2 * r), (.2, 0)], put(at, UP), rgb(120, 122, 122), 8, fine=.7)
    def sill(v, x0, x1, paint=IRON):
        """What hangs below the floor: a beam along the middle, an air tank, a box and the brake's cylinder."""
        v.long([(-1.6, 2.6), (1.6, 2.6), (2.4, 5.), (-2.4, 5.)], x0, x1, paint, fine=.4); m = (x0 + x1) / 2; v.cast_box((x0, x1), (-4.6, 4.6), (2.7, 5))
        v.round([(-3.2, 0), (-3.1, .8), (-2.7, 1.), (2.7, 1.), (3.1, .8), (3.2, 0)], put((m - 3.4, 4.2, 3.7)), paint, 10, fine=.6); v.round([(-3.2, 0), (-3.1, .8), (-2.7, 1.), (2.7, 1.), (3.1, .8), (3.2, 0)], put((m + 3.4, -4.2, 3.7)), paint, 10, fine=.6)
        v.box((m + 2, m + 6.5), (3.2, 5.2), (2.7, 4.9), paint, fine=.6); v.box((m - 6.5, m - 2), (-5.2, -3.2), (2.7, 4.9), paint, fine=.6)


# ---------------------------------------------------------------- shapes
def loft(rings, crease=34, ends=(True, True), closed=True):
    """A body through rings of equally many corners, one behind the other: round where they bend softly, with an edge where they bend by more than `crease` degrees. ends: which of its ends are shut."""
    P = np.array(rings, float); P = np.concatenate([P, P[:, :1]], 1) if closed else P; R, N = P.shape[:2]; n = np.cross(P[1:, 1:] - P[:-1, :-1], P[1:, :-1] - P[:-1, 1:])          # of each field, as long as it is large
    mid = P.mean(1, keepdims=True); mid = (mid[1:] + mid[:-1]) / 2; n = n * (1 if (n * (P[1:, 1:] + P[:-1, :-1] - 2 * mid)).sum() > 0 or not closed else -1); sharp = np.cos(np.radians(crease))
    rows = [(i, a, b) for i in range(R) for a, b in ([(i - 1, i)] if 0 < i < R - 1 and not hard(n[i - 1], n[i], sharp) else [(i - 1, i - 1), (i, i)] if 0 < i < R - 1 else [(0, 0) if i == 0 else (R - 2, R - 2)])]
    last = N - 1; cols = [(j, a, b) for j in range(N) for a, b in ([(j - 1, j)] if 0 < j < last and not hard(n[:, j - 1], n[:, j], sharp) else [(j - 1, j - 1), (j, j)] if 0 < j < last else [((last - 1, 0) if closed and not hard(n[:, last - 1], n[:, 0], sharp) else (0, 0) if j == 0 else (last - 1, last - 1))])]
    at = np.array([[P[i, j] for j, *_ in cols] for i, *_ in rows]); no = unit(np.array([[sum(n[a, c] for a in set(r) for c in set(k)) for _, *k in cols] for _, *r in rows])); twice = lambda q: [i for i in range(len(q) - 1) if q[i][0] == q[i + 1][0]]
    out = [grid(at, no, (twice(rows), twice(cols)))]; Q = P[:, :-1] if closed else P
    for on, q, far in zip(ends, (Q[0], Q[-1]), (Q[1], Q[-2])):
        if on: m = unit(kit.area(q - q[0])); m = m * (1 if m @ (q.mean(0) - far.mean(0)) > 0 else -1); out.append(face(q if kit.area(q - q[0]) @ m > 0 else q[::-1], m))
    return out
def hard(a, b, sharp): d = (unit(a) * unit(b)).sum(-1); w = np.minimum(np.linalg.norm(a, axis=-1), np.linalg.norm(b, axis=-1)); return (d * w).sum() < sharp * w.sum()
def facets(net, flat=.6):
    """A surface through rows by columns of points that keeps its folds: each field looks its own way, `flat` of the way, and is else as round as a cloth. For what lies in a heap."""
    one = soft(net)[0]; n = unit(np.cross(one.at[one.tri[:, 1]] - one.at[one.tri[:, 0]], one.at[one.tri[:, 2]] - one.at[one.tri[:, 0]])); n = n * np.sign((n * one.normal[one.tri[:, 0]]).sum(1))[:, None]; q = one.tri.ravel()
    return [Sheet(one.at[q], unit(one.normal[q] * (1 - flat) + np.repeat(n, 3, 0) * flat), one.flat[q], np.arange(len(q)).reshape(-1, 3))]
def arch(half, low, spring, top, n=6, power=2.):
    """An outline from ahead: upright walls from `low` to `spring`, then a vault up to `top`, in 2 n steps. power: 2 a circle, more a box."""
    a = np.radians(np.linspace(0, 180, 2 * n + 1)); p = lambda q: np.sign(q) * np.abs(q) ** (2 / power); return np.r_[[(half, low)], np.c_[half * p(np.cos(a)), spring + (top - spring) * p(np.sin(a))], [(-half, low)]]
def at_x(x, outline): return np.c_[np.broadcast_to(x, len(outline)), outline]


# ---------------------------------------------------------------- paint
def rusted(base, much=.5, seed=1, rust=PALE_RUST, tone=.16, dirt=.5, foot=6.5, sheets=None, ridge=True):
    """Old paint in the sun. Rust has run down, in broad soft streaks that begin at an edge: down the walls, and from the ridge of a roof to its eaves; soil lies low down. Spots would be camouflage. sheets: (width, [colours], where they begin): plates side by side along the track, each of another age, some of bare iron. ridge: whether what looks up falls to both sides."""
    def paint(c):
        up = step(.45, .85, c.N[:, 2]); ahead = step(.6, .8, np.abs(c.N[:, 0])); left = ridge * (c.y > 0); u, down = np.where(ahead > .5, c.y, c.x), np.where(up > .5, 20 - np.abs(c.y) if ridge else c.y, c.z); flow = lambda k, f=.5, g=.05: cloud(np.c_[u * f, down * g, 9. * left + 20. * up], 1, seed + k, 3)
        c.lay(c.all, base)
        if sheets:
            wide, colours, start = sheets; n = np.floor((u - start) / wide) + 40 * left + 90 * (up > .5); pick = np.minimum((chance(n, seed) * (len(colours) + 1)).astype(int), len(colours)); tone_ = np.array([base, *colours])[pick]; c.col = np.where((ahead > .5)[:, None], c.col, tone_ * (.92 + .16 * chance(n, seed + 3))[:, None])
        c.col = c.col * (1 - tone / 2 + tone * cloud(c.P, .12, seed, 2))[:, None]; c.lay(much * step(.5, .68, flow(11)), rust); c.lay(much * .45 * step(.5, .34, flow(11)), c.col * .6); c.lay(.35 * step(.54, .7, flow(17, .33, .03)), c.col * 1.22)
        c.lay((1 - up) * dirt * step(foot, foot - 3.2, c.z + 2 * (cloud(c.P, .35, seed + 31, 2) - .5)), SOIL * .8)
    return paint
def rowed(u, row, often, k, octaves=3): return cloud(np.c_[u * often, row * 7.31, 0 * u + 5.3 * k], 1, 400 + k, octaves)          # a noise that runs along one rib and knows nothing of the next one
def ribbed(tones, groove, bare, seed=1, wide=.92, much=.4, soot=.3, crest=.45, under=None):
    """Sheets of iron with narrow ribs, as all box cars here have on their roof. Each rib has aged by itself, in lengths: one of `tones` after the other. Where the last paint has come off, `much` of it, bare iron shows, rib by rib too, long and thin and with pointed ends: what spans several ribs and is closed all round is a camouflage. under(c): what else lies on the sheets (rust that has run down). The ribs themselves, dark between and light on top, go over all of it last and never stop."""
    tones = np.array(tones)
    def paint(c):
        up = step(.45, .85, c.N[:, 2]); ahead = np.abs(c.N[:, 0]) > .7; u, q = np.where(ahead, c.y, c.x), np.where(up > .5, c.y, c.z) / wide; row = np.round(q); t = 2 * np.abs(q - row); row = row + 41. * (c.y > 0) * (up > .5) + 90 * ahead + 170 * (up > .5); n = len(tones); noise = lambda often, k, o=3: rowed(u, row, often, k + seed, o)
        one, two = (tones[np.minimum((chance(row, seed + k) * n).astype(int), n - 1)] for k in (0, 6)); c.col = mix(one, two, step(.46, .56, noise(.045, 1) - .05 * t)) * ((.86 + .28 * noise(.11, 2)) * (.72 + .56 * cloud(c.P * V(.07, .1, .1), 1, seed + 19, 3)))[:, None]; c.rough[:] = .85
        off = .62 * noise(.036, 3, 2) + .38 * cloud(c.P * V(.03, .1, .1), 1, seed + 9, 2) + .3 * (much - .5) - .05 * t; c.lay(.35 * band(.46, .52, off, .03), groove); c.lay(.68 * step(.49, .57, off), bare * (.9 + .2 * chance(row, seed + 8))[:, None]); c.col = c.col * (1 - soot * step(.5, .7, noise(.05, 4)))[:, None]
        c.lay(.75 * step(.5, .62, noise(.3, 5, 4)) * step(.3, .7, t), groove); c.lay(.3 * up * step(.55, .7, noise(.16, 6, 3)), groove * 1.5)          # the dark between two ribs is now wide, now narrow; what cuts a rib across makes a weave of it
        if under: under(c)
        c.col = c.col * (1 + crest * (step(.6, .3, t) - .5))[:, None]; c.lay(.8 * step(.7, .84, t), groove)
        c.lay((1 - up) * .5 * step(7., 5., c.z + 2 * (cloud(c.P, .35, seed + 31, 2) - .5)), SOIL * .6)
    return paint
def runs(c, colour, much=.8, seed=1, tops=(18.6,), wide=1.1, long=8.):
    """Rust or dirt that has run down a wall from each of these heights, in ragged streaks, each of its own width and length."""
    u, wall = np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x), 1 - step(.4, .8, c.N[:, 2])
    for i, top in enumerate(tops): n = step(.5, .72, cloud(np.c_[u / wide, .05 * c.z + 3.3 * i, 9. * (np.abs(c.N[:, 0]) > .7)], 1, seed + i, 3)); fall = (top - c.z) / long; c.lay(much * wall * step(.12, .3, n) * (fall > 0) * step(1, .45, fall / (.15 + 1.1 * n)), colour)
def dull(paint):
    """No light on its edges: on what is narrow that would be a row of dots."""
    return lambda c: (paint(c), np.maximum(c.bare, 1, out=c.bare))
def seams(c, d, wide=.2, deep=.5, lip=.16):
    """A joint between two plates: a soft dark line where d is 0, with a little light on the side where d is above it."""
    c.col = c.col * (1 - deep * np.exp(-(d / wide) ** 2) + lip * np.exp(-((d - 2.1 * wide) / wide) ** 2))[:, None]
def hatched(c, x, round_, on, seed, wide=2.2, arc=2.5, colour=rgb(30, 30, 34), share=.6):
    """Rows of dark hatches round a body, each of its own size, some missing: nearly a unit wide, or from above nobody sees them. x: along it, round_: the way round it."""
    n = np.floor(x / wide); q = round_ / arc + .5 * (n % 2); m = np.floor(q); h = .3 + .32 * chance(n, m, seed); d = np.maximum(np.abs(x - (n + .5) * wide) - h, np.abs((q - m - .5) * arc) - h * .9); c.lay(.92 * on * (chance(n, m, seed + 5) < share) * step(.1, -.08, d), colour)
def every(x, wide, shift=0.): q = (x - shift) / wide; return (q - np.round(q)) * wide          # the way to the nearest of lines that lie `wide` apart
def rivets(c, d, along_, on=1., far=1.1, r=.2):
    """Heads of rivets along a line, where d is 0, `far` apart."""
    q = np.hypot(d, every(along_, far)); c.col = c.col * (1 + on * (.3 * step(r, r * .4, q) - .35 * band(r * .8, r * 1.7, q, r * .3)))[:, None]
def slats(c, d, across, wide=.7):
    """A grille where d, the way to its edge, is below 0: narrow slats that lie along the vehicle, in little contrast. A few dark bars across a pale plate are letters from where one plays."""
    c.lay(.8 * step(.1, -.1, d), rgb(92, 92, 90)); c.lay(.7 * step(0, -.15, d) * step(.25, .6, np.abs(every(across, wide)) / wide * 2), rgb(44, 44, 46)); seams(c, d - .12, .14, .35)
def planks(c, u, v, wide, colour, seed=0, tone=.3):
    """Boards along v, each of another age."""
    n = np.floor(u / wide); k = 1 - tone / 2 + tone * chance(n, seed) + .14 * (cloud(np.c_[u * .7, v * .12 + n * 5, 0 * u], 1, seed, 2) - .5); c.lay(c.all, colour); c.col = c.col * k[:, None]; seams(c, every(u, wide), .1, .45, .0)
def pane(c, d, glass=rgb(44, 54, 60), frame=rgb(196, 190, 176), wide=.34, shine=.8):
    """A window where d, the way to its edge, is below 0: a pale frame round dark glass in which there is some sky above."""
    c.lay(step(wide + .05, wide - .05, d), frame); on = step(.04, -.04, d); c.lay(on, glass); c.rough = np.where(on > .5, .25, c.rough); c.lies -= on
def inside(a, b, half): return np.maximum(np.abs(a) - half[0], np.abs(b) - half[1])          # how far outside of a rectangle

def wheels(h, v):
    """The strip with the picture of all wheels: their tread, and from rim to hub their rim, spokes and hub."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE, indexing='ij'); col = np.zeros((h, kit.SIZE, 3)) + .2
    for big, low, high, (spokes, weight) in v.rims:
        q = (y - low) / (high - low); on = (q >= 0) & (q <= 1); t = np.abs((x * spokes) % 1 - .5) * 2; r = 1 - (q - .14) / .83; thick = .30 + .22 * step(.55, .25, r)          # near the hub spokes lie closer
        k = np.where(q < .12, .3, .2 + .8 * step(.79, .84, r) + step(.84, .78, r) * .48 * step(thick + .12, thick - .12, 1 - t) + .55 * step(.34, .28, r)); k = np.where(q < .12, k, k * (1 - .5 * np.exp(-((r - .82) / .035) ** 2)) * (1 + .5 * band(.95, 1.05, r, .02)))
        if weight: k = np.maximum(k, .62 * step(.17, .15, np.abs(x - .5)) * step(.5, .55, r) * step(.82, .78, r))
        col = np.where(on[..., None], rgb(216, 200, 180) * k[..., None], col)
    return col, np.zeros((h, kit.SIZE))

def severed(sh, k, at):
    """Both halves of a piece of surface, cut where its place k in the picture is `at`. Long walls are two triangles each, and no choice of those makes a shorter piece."""
    d = sh.flat[:, k] - at; rows = [list(q) for q in (sh.at, sh.normal, sh.flat)]; sides = [], []
    for t in sh.tri:
        parts = [], []
        for a, b in zip(t, np.roll(t, -1)):
            for side, s in zip(parts, (-1, 1)):
                if d[a] * s >= 0: side.append(a)
            if d[a] * d[b] < 0:
                w = d[a] / (d[a] - d[b]); [q.append(q[a] * (1 - w) + q[b] * w) for q in rows]; [side.append(len(rows[0]) - 1) for side in parts]
        for side, q in zip(sides, parts): side += [(q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1)]
    out = []
    for tri in sides:
        q = Sheet.__new__(Sheet); q.at, q.normal, q.flat, q.edge, q.tri = *(np.array(r) for r in rows), sh.edge, np.array(tri, int).reshape(-1, 3); g = np.cross(q.at[q.tri[:, 1]] - q.at[q.tri[:, 0]], q.at[q.tri[:, 2]] - q.at[q.tri[:, 0]]); q.tri = q.tri[np.linalg.norm(g, axis=1) > 1e-5]
        if len(q.tri): out.append(q)
    return out
def pieces(sh):
    """What no longer hangs together since the faces that nobody sees are gone: each piece by itself takes less room in the picture."""
    of = np.arange(len(sh.at))
    while True:
        low = of[sh.tri].min(1); new = of.copy(); np.minimum.at(new, sh.tri.ravel(), np.repeat(low, 3)); new = new[new]
        if (new == of).all(): break
        of = new
    out = []
    for k in np.unique(of[sh.tri[:, 0]]): q = Sheet.__new__(Sheet); q.at, q.normal, q.flat, q.edge, q.tri = sh.at, sh.normal, sh.flat, sh.edge, sh.tri[of[sh.tri[:, 0]] == k]; out.append(q)
    return out
def shortened(v):
    """What is longer than the picture is wide, at the fineness that all of it could have, is cut."""
    for p in v.pieces: p.sheets = [q for sh in p.sheets for q in pieces(sh)]
    size = lambda sh: np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0); room = .93 * np.sqrt(sum(np.prod(size(sh)) * p.fine ** 2 for p in v.pieces for sh in p.sheets) / .8)
    for p in v.pieces:
        done = []
        for sh in p.sheets:
            k = size(sh).argmax(); n = int(np.ceil(size(sh)[k] * p.fine / room)); low = sh.flat[sh.tri][:, :, k].min(); long = size(sh)[k]; left = [sh]
            for i in range(1, n): left = left[:-1] + severed(left[-1], k, low + long * i / n)
            done += left
        p.sheets = done

def packed(path):
    """Makes the file smaller: where a corner stands is three numbers of 16 bits (a hundredth of a unit at most, over the longest train), where it looks three of 8, which is half a degree, and its place in the picture two of 16. Of wheels that place stays as it is, since it goes round more than once."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); rest, out, small = b[28 + n:], bytearray(), {}
    for m in J['meshes']:
        for p in m['primitives']: small[p['attributes']['NORMAL']] = 5120; small[p['attributes']['POSITION']] = 5122; small.update({} if m['name'].startswith('track_') else {p['attributes']['TEXCOORD_0']: 5123})
    of = {J['accessors'][i]['bufferView']: kind for i, kind in small.items()}; far = float(max(abs(q) for i, kind in small.items() if kind == 5122 for q in J['accessors'][i]['min'] + J['accessors'][i]['max'])); wide = lambda q: np.pad(q, ((0, 0), (0, 1)))
    for i, q in enumerate(J['bufferViews']):
        d = rest[q['byteOffset']:q['byteOffset'] + q['byteLength']]; t = np.frombuffer(d, '<f4') if i in of else None
        if i in of: d = {5120: lambda: wide(np.round(t.reshape(-1, 3) * 127)).astype('i1'), 5122: lambda: wide(np.round(t.reshape(-1, 3) / far * 32767)).astype('<i2'), 5123: lambda: np.round(np.clip(t, 0, 1) * 65535).astype('<u2')}[of[i]]().tobytes(); q['byteStride'] = 8 if of[i] == 5122 else 4
        q.update(byteOffset=len(out), byteLength=len(d)); out.extend(d); out.extend(bytes(-len(out) % 4))
    for i, kind in small.items():
        a = J['accessors'][i]; a.update(componentType=kind, normalized=True)
        if kind == 5122: a.update({k: np.round(np.array(a[k]) / far * 32767).astype(int).tolist() for k in ('min', 'max')})
    for q in J['nodes']: q.update(scale=[far] * 3) if 'mesh' in q else None
    J['buffers'] = [dict(byteLength=len(out))]; t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(t) + len(out) + 28) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
def throws(path, bodies):
    """Writes the object `shadow` into the file, out of closed bodies of rings."""
    at, tri = [], []
    for P in bodies:
        R, N = P.shape[:2]; n = np.arange(R * N).reshape(R, N) + sum(map(len, at)); nn = np.roll(n, -1, 1); q = P.reshape(-1, 3); mid = q - q.mean(0); T = np.concatenate([np.c_[n[:-1].ravel(), nn[:-1].ravel(), nn[1:].ravel()], np.c_[n[:-1].ravel(), nn[1:].ravel(), n[1:].ravel()], *[np.c_[np.full(N - 2, r[0]), r[1:-1], r[2:]] for r in (n[0, ::-1], n[-1])]])
        t = mid[T - n[0, 0]]; T = T if (np.cross(t[:, 0], t[:, 1]) * t[:, 2]).sum() > 0 else T[:, ::-1]; at.append(q); tri.append(T)
    b = open(path, 'rb').read(); k = struct.unpack('<I', b[12:16])[0]; J, out = json.loads(b[20:20 + k]), bytearray(b[28 + k:]); P, tri = np.concatenate(at), np.concatenate(tri); P = np.c_[P[:, 0], P[:, 2], -P[:, 1]].astype('<f4')
    N = np.zeros_like(P); [np.add.at(N, tri[:, k], np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])) for k in range(3)]; N = np.pad(np.round(unit(N) * 127), ((0, 0), (0, 1))).astype('i1')
    def store(a, kind, code, stride={}, **k): J['bufferViews'].append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes, **stride)); out.extend(a.tobytes()); out.extend(bytes(-len(out) % 4)); J['accessors'].append(dict(bufferView=len(J['bufferViews']) - 1, componentType=code, count=len(a), type=kind, **k)); return len(J['accessors']) - 1
    J['materials'].append(dict(name='shadow')); J['meshes'].append(dict(name='shadow', primitives=[dict(attributes=dict(POSITION=store(P, 'VEC3', 5126, min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=store(N, 'VEC3', 5120, dict(byteStride=4), normalized=True)), indices=store(tri.ravel().astype('<u2'), 'SCALAR', 5123), material=len(J['materials']) - 1)]))
    J['nodes'].append(dict(name='shadow', mesh=len(J['meshes']) - 1)); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1); J['buffers'] = [dict(byteLength=len(out))]; t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); print('shadow:', len(tri), 'triangles')
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(t) + len(out) + 28) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))

links, halved, finish = kit.links, things.halved, things.finish
kit.links = lambda h, v: wheels(h, v) if isinstance(v, Train) else links(h, v)
things.halved = lambda v: shortened(v) if isinstance(v, Train) else halved(v)
def finished(v, path, *a):
    if not isinstance(v, Train): return finish(v, path, *a)
    plain = kit.men.webp; kit.men.webp = lambda im, quality: plain(im, min(quality, v.quality))
    try: out = finish(v, path, *a)
    finally: kit.men.webp, kit.STRIP = plain, 64
    packed(path); throws(path, v.shade); return out
things.finish = finished
