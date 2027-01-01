# What the Chinook and the Comanche have in common beside air.py: bodies drawn through cross sections with flat sides and round corners, the caps of rotors whose blades are the game's blur, a closed tail rotor, windows, seams, torn holes, and smoke that the wind draws back.
from vehicles.air import *

GREEN, LIGHT, DEEP = rgb(94, 122, 92), rgb(116, 143, 111), rgb(68, 92, 70)
BLADE, GREASE, GLOOM, SHINE = rgb(64, 64, 58), rgb(124, 126, 118), rgb(26, 36, 44), rgb(150, 178, 190)


# ---------------------------------------------------------------- round bodies
def ring(w, low, high, top=1., foot=.6, n=3, mid=True):
    """A cross section as (y, z) from the middle of its foot round the left to its top and down the right: half its width, its foot and its top, how round both are (a number or (across, upwards))."""
    (a, b), (c, d) = ((q, q) if np.isscalar(q) else q for q in (foot, top)); h = high - low; a, c, b, d = min(a, w * .98), min(c, w * .98), min(b, h * .49), min(d, h * .49); t = np.linspace(0, np.pi / 2, n + 1)
    left = [(0, low)] + [(w - a + a * np.sin(q), low + b - b * np.cos(q)) for q in t] + ([(w, (low + b + high - d) / 2)] if mid else []) + [(w - c + c * np.cos(q), high - d + d * np.sin(q)) for q in t] + [(0, high)]
    return np.array(left + [(-y, z) for y, z in left[-2:0:-1]])

def plan(x0, x1, w, nose=1., tail=.4, n=3):
    """The same lying flat, as (x, y): from x0 to x1, w to each side, how round it is in front and behind."""
    q = ring(w, x0, x1, nose, tail, n); return np.c_[q[:, 1], q[:, 0]]

def through(rings, close=(True, True), tight=.1):
    """A surface through cross sections, rows of points in space; what is closed gets an end that is flat but for a narrow round edge."""
    P = [np.asarray(r, float) for r in rings]
    def end(r, before):
        m = r.mean(0); out = unit(m - before.mean(0)); d = m - r; long = np.linalg.norm(d, axis=1)[:, None]; k = lambda q, up: r + d * np.minimum(q / long, .9) + out * up
        return [k(tight, tight * .6), k(tight * 3, tight * .7), np.broadcast_to(m + out * tight * .7, r.shape)]
    return soft(np.array((end(P[0], P[1])[::-1] if close[0] else []) + P + (end(P[-1], P[-2]) if close[1] else [])), True)

def long_body(rows, close=(True, True), tight=.1, side=None, **k):
    """Along X. rows: (x, half its width, foot, top, and how round top and foot are). side: how far to the left the middle of each row lies."""
    return through([np.c_[np.full(len(q), x), q[:, 0] + y, q[:, 1]] for (x, *r), y in zip(rows, side or [0] * len(rows)) for q in [ring(*r, **k)]], close, tight)

def tower(rows, lean=None, tight=.1, n=3):
    """Upwards. rows: (z, from x, to x, half its width, how round in front, how round behind). lean: f(x), what is added to the height of the last row."""
    out = [np.c_[q, np.full(len(q), z)] for z, *r in rows for q in [plan(*r, n=n)]]
    if lean: out[-1][:, 2] += lean(out[-1][:, 0])
    top = out[-1]; x0, x1, w = rows[-1][1:4]; spine = np.c_[np.clip(top[:, 0], x0 + w * .8, x1 - w * .8), np.zeros(len(top)), top[:, 2]]; d = spine - top; long = np.linalg.norm(d, axis=1)[:, None]          # the roof closes along its ridge
    P = np.array(out + [top + d * np.minimum(q / long, .9) + V(0, 0, up) for q, up in ((tight, tight * .6), (tight * 3, tight * .7))] + [spine + V(0, 0, tight * .7)]); n = men.normals(P, True); n = n * np.sign(((P - P.mean(1, keepdims=True)) * n).sum())
    slope = (lean(top[:, 0] + .01) - lean(top[:, 0] - .01)) / .02 if lean else np.zeros(len(top)); n[-2:] = unit(np.c_[-slope, slope * 0, slope * 0 + 1]); return [grid(*(np.concatenate([q, q[:, :1]], 1) for q in (P, n)))]


# ---------------------------------------------------------------- rotors
def head(v, at, cap, blades, reach, chord, turn, way, paint, top, cuff=STEEL * .55, cols=12, under=.12):
    """The broad cap of a rotor about the Z of `at`, its grips, and the roots of its blades. While it turns one sees a blade only beside the cap, where it is slow: the rest is the game's own blur, a part of its own, and a whole blade in it would stand still. cap: (height, radius) from below to above. reach: how far out the roots go, one number, or one for each blade (shot off).
    paint: f(Canvas, how far this root goes), c.b is how far out. turn: the middle of the first of the game's blurred blades; way: 1 if it turns to the left as seen from above, -1 to the right. under: how far the roots lie below the blur, which so softens them."""
    wide = max(r for _, r in cap); M, first = (at, turn - 90) if way < 0 else (at @ FLIP, -turn - 90); far = np.broadcast_to(reach, blades); stands = [M @ put((0, 0, -under), turned(('z', first + k * 360 / blades))) for k in range(blades)]
    for r in sorted(set(far)): w = blade((wide * .7, r), chord, .16, (7, 4), .03 * r, .5, .45, count=3); v.add(w.sheets, lambda c, r=r: paint(c, r), [S for S, q in zip(stands, far) if q == r], fine=.7)
    v.box((-chord * .4, chord * .4), (wide * .6, wide + .75), (-.17, .17), cuff, w=.06, at=stands, fine=.6); v.round(cap, at @ put((0, 0, 0), UP), top, cols, w=.05)

def duct(v, outline, at, r, wide, paint=None, inside=None, cols=24, slim=.6):
    """A plate that stands upright along X with a round hole, in which a rotor turns. outline: (x, z) from the middle of the hole, which sees all of it, and keeps its corners; slim: how thick it is at its edge, as a share of what it is at the hole."""
    q = np.array(outline, float); e = np.roll(q, -1, 0) - q; corners = np.arctan2(q[:, 1], q[:, 0]) % (2 * np.pi); a = np.radians(np.arange(cols) * 360 / cols); a = a[np.abs((a[:, None] - corners + np.pi) % (2 * np.pi) - np.pi).min(1) > .5 * np.pi / cols]; a = np.sort(np.r_[a, corners]); a = np.r_[a, a[0] + 2 * np.pi]; d, far = np.c_[np.cos(a), np.sin(a)], []
    for w in d: k = w[0] * e[:, 1] - w[1] * e[:, 0]; k = np.where(np.abs(k) < 1e-9, 1e-9, k); t, m = (q[:, 0] * e[:, 1] - q[:, 1] * e[:, 0]) / k, (q[:, 0] * w[1] - q[:, 1] * w[0]) / k; far.append(t[(t > 0) & (m >= -1e-6) & (m <= 1 + 1e-6)].max())
    far = np.array(far)[:, None]; X = np.array([V(1, 0, 0), V(0, 0, 1)]); flat = lambda k, y: (d * k) @ X + V(0, y, 0); h = wide / 2; rim = (d * far) @ X; n = len(a) - 1; pair = np.c_[np.arange(n), np.arange(1, n + 1)].ravel()          # around its edge each face is flat
    side = rim[1:] - rim[:-1]; out = unit(np.stack([side[:, 2], 0 * side[:, 0], -side[:, 0]], 1)); out = (out * np.sign((out * (rim[1:] + rim[:-1])).sum(1))[:, None]).repeat(2, 0)
    for s in (1, -1): v.add([grid(np.array([flat(r, h * s), flat(r * 1.16, h * s), flat(far, h * slim * s)]), np.broadcast_to(V(0, s, 0), (3, n + 1, 3)))], paint, put(at))
    v.add([grid(np.array([flat(far, h * slim)[pair], flat(far, -h * slim)[pair]]), np.array([out, out]))], paint, put(at)); ring_ = (d * r) @ X; v.add([grid(np.array([ring_ + V(0, h, 0), ring_ - V(0, h, 0)]), np.array([-ring_ / r] * 2))], inside or paint, put(at), fine=.6)


# ---------------------------------------------------------------- what lies on a skin, and what is torn out of it
def skyward(sheets, k, M=None):
    """The same pieces, but the light falls on them as if they looked up by so much (0 to 1): for what has to shine on the side away from the sun too, glass and white marks. M: where they stand."""
    up = V(0, 0, 1) if M is None else V(0, 0, 1) @ M[:3, :3]; return [Sheet(sh.at, unit(sh.normal * (1 - k) + up * k), sh.flat, sh.tri, sh.edge) for sh in sheets]

def decal(v, outline, at, paint, k=.6, thick=.05, **q):
    """A mark as a thin plate that lies on a wall: outline (x, y) in the X and Y of `at`, whose Z looks off the wall."""
    o = np.array(outline, float); v.add(skyward(solid([np.c_[o, np.full(len(o), z)] for z in (-.03, thick)], .01), k, at), paint, at, **q)

def petal(v, at, wide, long, turn, bend, paint, lean=.2, thick=.09, curl=35, **k):
    """A tongue of sheet metal, torn and bent outwards at the rim of a hole. at: the place on the rim, Y looking out of the wall and Z up; turn: which way it points, in degrees about Y from straight up; bend: how far it is bent out of the wall at its root; curl: and once more in its middle. In the paint c.LN[:, 1] is above 0 on its outer side."""
    M = at @ put((0, 0, 0), turned(('x', -bend), ('y', turn))); o = np.array([(-.5, 0), (.5, 0), (.34, .5), (-.3, .46)]) * (wide, long); rings = [[(x, y, z) for x, z in o] for y in (-thick / 2, thick / 2)]
    v.add(solid(rings, 0), paint, M, **k); tip = np.array([(-.3, 0), (.34, .02), (lean, .52)]) * (wide, long); v.add(solid([[(x, y, z) for x, z in tip] for y in (-thick / 2, thick / 2)], 0), paint, M @ put((0, 0, .46 * long), turned(('x', -curl))), **k)

def arch(x, wide, high, foot, thick=.5, broad=1., steps=12, n=2.6):
    """A hoop that lies round a back: half its width at its foot, how high its top is, where its feet stand (z). n: 2 is half an ellipse, more has shoulders. Flat faces along X, `broad` wide. For `v.add`."""
    a = np.linspace(0, np.pi, steps + 1); f = lambda q: np.sign(q) * np.abs(np.round(q, 9)) ** (2 / n); p = np.c_[wide * f(np.cos(a)), foot + (high - foot) * f(np.sin(a))]; t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)); t[0], t[-1] = (0, 1), (0, -1); m = np.c_[t[:, 1], -t[:, 0]]
    return solid([[(x + b, *(q + w * g)) for b, g in ((-broad / 2, 0), (broad / 2, 0), (broad / 2, thick), (-broad / 2, thick))] for q, w in zip(p, m)], .09)

def porthole(v, places, r, paint, both=True, k=.55):
    """Round windows in a wall that looks to the left: a raised ring and a pane set into it, on which the light of the sky falls. places: their middles on the wall."""
    M = [put(p, LEFT) for p in places]; v.add(skyward(lathe([(-.05, r * 1.42), (.1, r * 1.42), (.13, r * 1.06), (.05, r), (.05, 0)], 12, .03), k, M[0]), paint, M, both=both)


# ---------------------------------------------------------------- paint
def torn(c, at, out, outline, ribs=1.3, seed=5, raw=1.5, skin=GREASE, lip=.3, shreds=0.):
    """A hole that a shell has torn into the skin, painted: black, in it the pale frames of the body; round it the paint is blown off, and the lip on the side of the light is bare. at: its middle; out: where the skin looks there; outline: (along X, upwards), ragged by itself; raw: how far the paint is gone; skin: what one sees there; lip: how far up the bare lip goes, 3 all round; shreds: how much bright torn metal lies in it."""
    n = unit(V(*out)); u = unit(V(1, 0, 0) - n * n[0]); w = np.cross(n, u); w = w * (1 if w[2] >= 0 else -1); q = c.P - V(*at); a, b = q @ u, q @ w; on = step(.2, .45, c.N @ n) * step(4, 3, np.abs(q @ n)); flat = np.c_[a, b, a * 0]
    d = figure(outline, a, b) + .6 * (cloud(flat, 1.3, seed, 3) - .5); hole = on * step(.03, -.05, d); blown = on * step(raw, .1, d + 1.1 * (cloud(flat * V(.6, 1, 1), .9, seed + 1, 2) - .5)) * (1 - hole) * (1 - .9 * c.team)
    c.lay(blown * (.75 if not shreds else .2 + .6 * step(.42, .6, cloud(flat * V(.7, 1, 1), .8, seed + 7, 2))), skin); c.col = c.col * (1 - .45 * blown * step(0, 1, b) * step(.8, .1, d))[:, None]; c.lay(band(-.02, .42, d, .08) * on * step(lip, lip - .8, b + .35 * a) * step(.36 - .05 * lip, .48 - .05 * lip, cloud(flat, 1.1, seed + 2, 1)), NAKED * 1.35)
    c.lay(hole, CHAR * .45); k = hole * step(-.1, -.3, d); c.lay(k * np.exp(-((a / ribs + .5) % 1 - .5) ** 2 * ribs ** 2 / .016) * .75, GREASE * .9); c.lay(k * np.exp(-((b / (ribs * 1.2) + .3) % 1 - .5) ** 2 * ribs ** 2 * 1.4 / .012) * .5, GREASE * .7)
    if shreds: g = cloud(np.c_[a * .8 + b * .5, b * 1.5 - a * .4, a * 0], 1.15, seed + 3, 2); c.lay(hole * shreds * step(-.02, -.12, d) * step(.45, .52, g) * step(.9, -.1, b), mix(np.broadcast_to(NAKED * 1.15, c.col.shape), STEEL, step(.6, .72, g)))
    c.rough = np.where(hole > .5, 1, c.rough); c.bare = np.maximum(c.bare, hole); c.team = c.team * (1 - hole); c.spared = np.maximum(getattr(c, 'spared', 0), np.maximum(hole, .95 * blown))

def smoke(c, at, long, wide, much=.9, side=None, seed=9):
    """Soot that the wind has drawn back along the body from a place that burns: black where it begins, wider and thinner behind. side: where the skin has to look."""
    t = (at[0] - c.x) / long; q = np.hypot((c.y - at[1]) * .8, c.z - at[2] - .6 * np.clip(t, 0, 1)) / (wide * (.7 + .7 * np.clip(t, 0, 1))); grain = cloud(c.P * V(.16, 1, 1), .8, seed, 3) - .5
    k = step(1.2, .4, q + 1.1 * grain) * step(-.14, .02, t) * step(1, .3, t + .5 * grain) * (1 if side is None else step(0, .3, c.N @ unit(V(*side)))) * (1 - getattr(c, 'spared', 0)) * (1 - .75 * c.team); c.col = mix(c.col, np.minimum(c.col, CHAR * 1.3), much * k); c.bare = np.maximum(c.bare, k * .8)

def clean(c, fire, dull=.3):
    """Runs a paint of soot, and lets the army's colour stay what it is: darker where it has burnt, never paler, since a part of its share gone makes it pink or pale blue."""
    col, team = c.col.copy(), c.team.copy(); fire(); lost = np.clip(1 - c.col.sum(1) / np.maximum(col.sum(1), 1e-6), 0, 1); k = np.clip(team, 0, 1)[:, None]; c.col = c.col * (1 - k) + col * (1 - dull * lost)[:, None] * k; c.team = team

def tones(c, xs, rows, much=.07, seed=1):
    """Each sheet between two seams along X is a little lighter or darker than the next. rows: a number for each point, which row of sheets it lies in."""
    i = np.digitize(c.x, sorted(xs)) * 7 + np.asarray(rows, int) * 3 + seed; c.col = c.col * (1 + much * np.sin(i * 12.9898))[:, None]

def joints(c, *ways, wide=.1, deep=.42):
    """Seams between sheets, wide enough to be seen from where one plays."""
    for d in ways: c.col = c.col * (1 - deep * np.exp(-(d / wide) ** 2))[:, None]
def faded(c, pale, much=.3, seed=5, stretch=(.5, 1, 1)):
    """Large soft fields bleached by the sun, and rain streaks on walls."""
    c.lay(much * step(.42, .62, cloud(c.P * V(*stretch), .22, seed, 3)), pale); wall = step(.5, .2, np.abs(c.N[:, 2])); c.col = c.col * (1 - .1 * wall * step(.45, .7, cloud(c.P * V(1, 1, .12), .9, seed + 3, 2)))[:, None]
def window(c, on, frame=None, low=None, high=None):
    """Glass: dark, paler towards its upper edge, where the sky lies in it. on: 0 to 1. frame: a pale frame round it, 0 to 1."""
    if frame is not None: c.lay(frame, mix(c.col, LIGHT * 1.15, .7))
    t = np.zeros(len(c.P)) + .3 if low is None else np.clip((c.z - low) / (high - low), 0, 1); c.lay(on, mix(np.broadcast_to(GLOOM, c.col.shape), SHINE, .12 + .5 * t ** 2)); c.rough = np.where(on > .5, .5, c.rough); c.bare = np.maximum(c.bare, on)
def figure(outline, x, y):
    """How far (x, y) is from a figure with this outline, below 0 inside."""
    q, P = np.array(outline, float), np.c_[x, y]; d = np.roll(q, -1, 0) - q; best, inside = np.full(len(P), 1e9), np.zeros(len(P), bool)
    for a, e in zip(q, d):
        w = P - a; t = np.clip(w @ e / (e @ e), 0, 1); best = np.minimum(best, np.linalg.norm(w - t[:, None] * e, axis=1)); up = (w[:, 1] >= 0) != (w[:, 1] >= e[1]); inside ^= up & (w[:, 0] < e[0] * w[:, 1] / (e[1] or 1))
    return np.where(inside, -best, best)
WINGS = [(0, .62), (.32, .3), (.8, .42), (1.6, .86), (2.6, 1.3), (2.42, .86), (2.02, .72), (2.02, .42), (1.58, .34), (1.52, .04), (1.06, .02), (.92, -.24), (.48, -.2), (.34, -.8), (0, -1.15)]
def wings(x, y): return figure(WINGS + [(-a, b) for a, b in WINGS[-2:0:-1]], x, y)          # a bird with raised wings, made up, nobody's real one
def cracks(c, on, a, b, x, y, far, seed=4, thick=.07):
    """A blow on a pane, at (x, y): a small hole and seven thin white cracks of very unlike length, each bent once. Broken glass shines no more."""
    g, at, out = np.random.default_rng(seed), np.stack([a, b], -1), np.full(len(a), 9.)
    for i, share in enumerate((1, .35, .8, .25, .95, .45, .7)):
        w = (i + g.uniform(-.35, .35)) * 2 * np.pi / 7; p = V(x, y); long = far * share
        for turn, t in ((0, .45), (g.choice((-.45, .45)), .55)): d = V(np.cos(w + turn), np.sin(w + turn)) * long * t; k = np.clip((at - p) @ d / (d @ d), 0, 1); out = np.minimum(out, np.linalg.norm(at - p - k[:, None] * d, axis=1) + .5 * thick * np.linalg.norm(at - V(x, y), axis=1) / far); p = p + d
    c.lay(on * step(thick, thick * .3, out), rgb(214, 218, 212)); c.lay(on * step(thick * 2.4, thick * 1.6, np.hypot(a - x, b - y)), CHAR); c.rough = np.where(on > .5, .95, c.rough)
def outside(x, y, a, b, r=.3):
    """How far (x, y) is outside of a field of half widths a and b with round corners, below 0 inside."""
    q, p = np.abs(x) - a + r, np.abs(y) - b + r; return np.hypot(np.maximum(q, 0), np.maximum(p, 0)) + np.minimum(np.maximum(q, p), 0) - r
