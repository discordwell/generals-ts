# What America's helpers have in common: the Ambulance, the Microwave tank, the Sentry drone, the truck for prisoners. Wheels, front and glass are the Humvee's (humvee_parts.py); here are the sign of those who heal, canvas over hoops, rust, and dishes that shine.
from vehicles.humvee_parts import *
from vehicles.crusader_parts import badge
import json, struct

CLOTH, RED = rgb(162, 150, 106), rgb(232, 10, 10)                                           # canvas over hoops; the red of a sign
def healing(c, on, a, b, r, field, frame=.45, k=1., ring=True):
    """The sign of those who heal: a red heart in a red ring, in a white field with a dark frame, which fire leaves alone. It is that of the hospital of the maps (buildings/hospital.py); the red cross is a protected emblem. a, b: to its right and up from its middle, r: how large the ring is, field: half the width of the field. ring=False: where it is so small that only a heart can be read.
    k: how much brighter it is painted than it should look, for walls, which lie in shade."""
    d = np.maximum(np.abs(a), np.abs(b)); q = np.hypot(a, b); u, w = a / r * (1.95 if ring else 1.16), b / r * (1.95 if ring else 1.16) + .12; heart = (u * u + w * w - 1) ** 3 - u * u * w ** 3; inside = on * step(.04, -.04, d - field)
    c.lay(on * step(.05, -.05, d - field - frame), DARK * .9); c.lay(inside, mix(np.broadcast_to(V(1.02, 1.02, .99) * k, c.col.shape), rgb(205, 203, 190) * k, .55 * step(.5, .68, cloud(c.P, .45, 81, 2)))); c.lay(inside * np.maximum(step(.05, -.05, heart) * (q < r * .95), band(r * .77, r, q, .06) * ring), RED * k)
    keep = on * step(.05, -.05, d - field - frame); c.spared = np.maximum(getattr(c, 'spared', 0), .93 * keep); c.bare = np.maximum(c.bare, keep); c.lies -= .7 * keep
def sagging(x, hoops, deep=.16):
    """How far canvas hangs down between its hoops."""
    h = np.array(hoops, float); i = np.clip(np.searchsorted(h, x) - 1, 0, len(h) - 2); t = np.clip((x - h[i]) / (h[i + 1] - h[i]), 0, 1); return -deep * np.sin(np.pi * t) ** .8
def canvas(c, hoops, along=None, colour=CLOTH, pale=None):
    """Canvas over hoops: pale and rubbed where a hoop lies below it, a little darker between them, with soft stains."""
    x = c.x if along is None else along; near = np.min([np.abs(x - h) for h in hoops], 0); pale = colour * 1.24 if pale is None else pale
    c.lay(c.all, colour); c.lay(.6 * step(.4, .62, cloud(c.P * V(.9, .45, 1), .36, 83, 2)), colour * .74); c.lay(.8 * step(.5, .1, near) * (.55 + .45 * step(.4, .55, cloud(c.P, .5, 84, 2))), pale); c.col = c.col * (1 - .22 * np.exp(-((near - .62) / .26) ** 2))[:, None]; c.bare = np.maximum(c.bare, .5)
def torn(sheets, far):
    """Opens a hole with a ragged edge in a surface. far: of places, how far each lies from the middle of the hole, 1 on its edge; and the middle. Corners within it that are still needed move out to the edge."""
    for sh in sheets:
        q, mid = far(sh.at); sh.tri = sh.tri[~(q[sh.tri] < 1).all(1)]; near = q < 1; sh.at = sh.at.copy(); sh.at[near] = mid[near] + (sh.at[near] - mid[near]) / np.maximum(q[near], .2)[:, None]
    return sheets
def ragged(way, seed=4, much=.2):
    """An edge that runs in and out, by the way round it."""
    g = np.random.default_rng(seed).uniform(0, 6.3, 4); return 1 + much * sum(w * np.sin(n * way + t) for w, n, t in zip((.5, .45, .4, .3), (2, 3, 5, 9), g))
def aside(v):
    """`split`, and all of it beside the middle by `v.shift`: the game's Microwave tank does not stand on its own axis, and what shots and clicks find has to lie where his does."""
    out = split(v)
    for q in out.values(): q[0] = q[0] + V(0, getattr(v, 'shift', 0), 0)
    return out
kit.meshes = aside
def write(path, *a):
    """As the kit's, and then smaller by a tenth, which six tyres need: places in the picture as whole numbers of 16 bits, but for the tracks, whose picture goes on past 1 (as in dozer_parts.py)."""
    plain_write(path, *a)
    with open(path, 'rb') as f: b = f.read()
    n = struct.unpack('<I', b[12:16])[0]; J, rest, out = json.loads(b[20:20 + n]), b[28 + n:], bytearray(); flat = {q['bufferView']: q for q in J['accessors'] if q['type'] == 'VEC2'}
    for i, w in enumerate(J['bufferViews']):
        d = rest[w['byteOffset']:w['byteOffset'] + w['byteLength']]
        if i in flat:
            uv = np.frombuffer(d, '<f4')
            if uv.min() >= 0 and uv.max() <= 1: d = np.round(uv * 65535).astype('<u2').tobytes(); flat[i].update(componentType=5123, normalized=True)
        w.update(byteOffset=len(out), byteLength=len(d)); out.extend(d); out.extend(bytes(-len(out) % 4))
    J['buffers'] = [dict(byteLength=len(out))]; t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(t) + len(out) + 28) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
plain_write, kit.write = kit.write, write
def rusty(c, seams=(), much=.6, seed=7, colour=rgb(132, 98, 58)):
    """Brown that has run out of the seams of pale plates and lies soft along their edges, here more and there less. seams: how far each place is from a seam."""
    near = np.min([c.edge] + [np.abs(d) for d in seams], 0); k = np.exp(-(near / 1.1) ** 2) * step(.44, .64, cloud(c.P * V(.8, .8, .5), .4, seed + 60, 3)); c.lay(much * k, mix(c.col, colour, .8)); c.lay(.35 * step(.56, .72, cloud(c.P, .3, seed + 61, 2)), mix(c.col, colour, .5))
def reach(plan, way):
    """How far the sides of an outline lie from its middle, in each direction."""
    p = np.array(plan, float); q = np.roll(p, -1, 0); d = np.stack([np.cos(way), np.sin(way)], -1); e = q - p; den = d[:, None, 0] * e[:, 1] - d[:, None, 1] * e[:, 0]
    with np.errstate(all='ignore'): t = (p[:, 0] * e[:, 1] - p[:, 1] * e[:, 0]) / den; s = (p[:, 0] * d[:, None, 1] - p[:, 1] * d[:, None, 0]) / den
    return np.where((t > 0) & (s > -1e-6) & (s < 1 + 1e-6), t, np.inf).min(1)
def bowl(plan, deep, rows=6, cols=40):
    """A shallow dish that fills an outline, hollow towards +Z, its rim at 0."""
    way = np.linspace(0, 2 * np.pi, cols, endpoint=False); far = reach(plan, way); r = np.linspace(0, 1, rows + 1); net = np.stack([np.outer(r, np.cos(way) * far), np.outer(r, np.sin(way) * far), np.outer(-deep * (1 - r ** 2), np.ones(cols))], -1); sh = soft(net, True)
    for s in sh: s.normal = np.where(s.normal[:, 2:] < 0, -s.normal, s.normal); g = np.cross(s.at[s.tri[:, 1]] - s.at[s.tri[:, 0]], s.at[s.tri[:, 2]] - s.at[s.tri[:, 0]]); s.tri = np.where((g[:, 2] < 0)[:, None], s.tri[:, ::-1], s.tri); s.flat = s.at[:, :2].copy(); s.edge = lambda q: np.full(len(q), 9.)
    return sh
def shimmering(plan, k=1., turn=.5, lit=1.):
    """The paint of a dish that sends out waves: mother of pearl, whose colours run softly into each other from its white middle over ice blue and lilac to a rim of grey green. No shade lies on it, or it would be a broken mirror. k: how bright."""
    def skin(c):
        way, r = np.arctan2(c.b, c.a), np.hypot(c.a, c.b); q = r / reach(plan, way); h = q + .13 * q * np.sin(2 * (way - turn)) + .07 * q * np.sin(3 * way + 1.3); col = np.broadcast_to(V(1.08, 1.08, 1.06), c.col.shape)
        for a, b, tone in ((.18, .6, rgb(196, 219, 242)), (.45, .8, rgb(219, 207, 234)), (.72, 1, rgb(170, 184, 182))): col = mix(col, np.broadcast_to(tone, c.col.shape), step(a, b, h))
        c.lay(c.all, col * k); c.col = c.col * (1 + .12 * q * np.cos(way - turn) - .3 * step(.94, 1, q))[:, None]; c.rough[:] = .42; c.bare = c.all; c.lit = c.all * lit; c.lies -= 1
    return skin
def cornered(points, cut=.16):
    """An outline with its corners cut off narrowly, for `hoop`, whose sides are then flat and only its corners round."""
    P = np.array(points, float); out = []
    for a, b, c in zip(np.roll(P, 1, 0), P, np.roll(P, -1, 0)): out += [b + unit(a - b) * cut, b + unit(c - b) * cut] + ([(b + c) / 2] if np.linalg.norm(c - b) > 3.3 else [])
    return np.array(out)
def hoop(rows, out, flat=False):
    """A surface through closed rings of corners, smooth in itself; `out`, a vector for all or one for each corner, says which side is outside. flat: it lies in the picture as it is seen from its Z."""
    P = np.array(rows, float); n = men.normals(P, True); n = n * np.sign((n * out).sum(-1, keepdims=True) + 1e-9); g = grid(*(np.concatenate([q, q[:, :1]], 1) for q in (P, n)))
    if flat: g.flat = g.at[:, :2].copy(); g.edge = lambda q: np.full(len(q), 9.)
    return [g]

# ---------------------------------------------------------------- shade
whole_light = kit.light
def light(v, c, a):
    """`kit.light`, but where `c.lit` says so (0 to 1) so much of the shade is taken off: what shines, and what stands upright in the shade and is to be seen all the same."""
    g = getattr(c, 'lit', None)
    if g is not None: c.N, a = unit(c.N * (1 - g)[:, None] + V(0, 0, 1) * g[:, None]), a + (1 - a) * g
    return whole_light(v, c, a)
kit.light = light
def evened(c, low, high=1.):
    """Paints walls, and what looks down, brighter than what looks up: `low` times as bright, for they stand in the shade."""
    c.col = c.col * (low + (high - low) * step(-.3, .95, c.N[:, 2]))[:, None]


# ---------------------------------------------------------------- flat wheels inside a track whose side is a broad band with teeth
TREAD, TEETH, WITHIN = (0, .5), (.5, .88), (.88, 1)                     # of the strip of a track, in parts of its height: what lies on the ground, its side, what looks at the wheels
def toothed(h, v):
    """The strip of such a track: bars with black gaps, which stand out at its side as teeth over a dark chain. No two of the links beside each other are alike: what drives fast moves by more than half a link from picture to picture, and would seem to run backwards if all were one. In place of `kit.links`. look['teeth']: how bright they are."""
    many = v.look['links']; y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE * many, indexing='ij'); tone = .9 + .24 * np.cos(2 * np.pi * np.floor(x) / many) + .07 * (np.floor(x) % 2); x = x % 1; out, side = y < TREAD[1], y < TEETH[1]; across, deep = (y - TREAD[0]) / (TREAD[1] - TREAD[0]), (y - TEETH[0]) / (TEETH[1] - TEETH[0])
    bar = band(.16, .74, x, .07) * band(.02, .98, across, .03); tread = .07 + (1.05 * bar + .4 * np.exp(-((x - .64) / .07) ** 2) * bar) * tone
    tooth = band(.14, .78, x, .06) * step(.7, .58, deep); teeth = .1 + v.look.get('teeth', 1.) * ((1.3 + .5 * step(.3, .08, deep)) * tooth * tone + .55 * step(.58, .7, deep) * (1 - .6 * band(.38, .54, x, .06)))
    return np.array(v.look['track'])[None, None] * np.where(out, tread, np.where(side, teeth, .14))[..., None], np.where(out, .9 - .9 * bar, np.where(side, .5 * (1 - tooth), .2))
kit.links = toothed
def running(v, parts, road, drive, y, paint, thick=.34, lip=.45, unseen=(), **k):
    """Flat wheels that lie inside a track, so that its edge with the teeth goes by in front of them, and a dark block close behind them that fills the track, or one sees the ground through it from ahead. parts: the game's names of its tracks; road: (x, z, radius) of the wheels, drive: that of the one with teeth, or None; y: of the track, from inside to outside; lip: how far its side reaches over the wheels; unseen: circles that it goes round where no wheel stands; paint and the rest: see `discs`."""
    a = np.radians(np.arange(0, 360, 24)); wheels = [*road, *unseen, *([drive] if drive else [])]; p = belt([(x + r * np.cos(t), z + r * np.sin(t), 0) for x, z, r in wheels for t in a]); after = np.roll(p, -1, 0); p = np.concatenate([q + (w - q) * np.linspace(0, 1, 3 if math.dist(q, w) > 3 else 1, endpoint=False)[:, None] for q, w in zip(p, after)]); after = np.roll(p, -1, 0)
    d = unit(after - np.roll(p, 1, 0)); n = np.c_[-d[:, 1], d[:, 0]]; way = np.r_[0, np.cumsum(np.linalg.norm(after - p, axis=1))]; many = v.look['links']; count = round(way[-1] / v.look['pitch'] / many) * many; u = way / way[-1] * count / many          # whole turns of the strip, whose links are unlike, or it has a joint that stands still
    v.treads.append(dict(width=y[1] - y[0], apart=y[0] + y[1], link=way[-1] / count, pattern='bars', links=many)); v.without += [q for q in parts if q not in v.without]
    ring = lambda q, y: np.c_[q[:, 0], np.full(len(q), y), q[:, 1]][np.r_[:len(q), 0]]; out, side = ring(n, 0), np.broadcast_to(V(0, 1., 0), (len(p) + 1, 3)); far, near = p + n * thick, p - n * lip
    for b, e, normal, (lo, hi) in ((ring(far, y[0]), ring(far, y[1]), out, TREAD), (ring(far, y[1]), ring(near, y[1]), side, TEETH), (ring(far, y[0]), ring(near, y[0]), -side, TEETH), (ring(near, y[1] - .5), ring(near, y[1]), -out, WITHIN)):
        v.tracks.append((('track_left', 'track_right'), grid(np.stack([b, e], 1), np.stack([normal, normal], 1)), np.stack([np.c_[u, np.full(len(u), k)] for k in (lo + .02, hi - .02)], 1).reshape(-1, 2) * (1, STRIP / SIZE)))
    v.add(solid([np.c_[p[:, 0], np.full(len(p), k), p[:, 1]] for k in (y[0] + .08, y[1] - .62)], 0), DARK * .7, both=True, fine=.25)
    discs(v, road, drive, y[1] - .1, paint, **k)
def discs(v, road, drive, face, paint, tyre=.17, deep=.07, both=True):
    """Flat wheels (x, z, radius) whose outer side lies at y = face, and one with teeth. paint: f(c, q), q the way from the axle in parts of the radius."""
    def skin(r):
        def coat_(c): q = np.hypot(c.b, c.c) / r; paint(c, q); c.lay(step(1 - tyre - .02, 1 - tyre + .03, q), RUBBER * .9); flat_ = step(.6, .9, c.LN[:, 0]); c.lay((1 - flat_) * step(.9, .97, q), RUBBER); c.lit = .45 * flat_; c.bare = c.all; c.lies -= .6
        return coat_
    for r in sorted({r for *_, r in road}):
        v.round([(-.5, r), (-.05, r), (0, r * .96), (0, r * (1 - tyre)), (-deep, r * .6), (-deep, r * .36), (0, r * .24), (0, 0)], [put((x, face, z), LEFT) for x, z, r_ in road if r_ == r], skin(r), 14, w=0, both=both, fine=1.3)
    if drive:
        x, z, r = drive; t = (np.arange(40) + .5) * np.pi / 20; q = np.where(np.arange(40) % 4 < 2, r + .2, r - .16); v.add(solid([np.c_[q * np.cos(t), np.full(40, k), q * np.sin(t)] for k in (-.5, -.18)], .03), STEEL * .9, put((x, face, z)), both=both, fine=.5); v.round([(-.3, r * .86), (0, r * .8), (0, r * .62), (-deep, r * .56), (-deep, r * .36), (-.02, r * .3), (-.02, 0)], put((x, face, z), LEFT), skin(r), 12, w=0, both=both, fine=1.3)
def dished(pale, dark):
    """The paint of such a wheel: a broad pale ring, a dark dish with holes, a pale hub. They stand upright in the shade, so they are painted brighter than they should look."""
    def paint(c, q): turn = np.arctan2(c.b, c.c) * 3 / np.pi; hole = np.hypot((q - .46) * 1., ((turn + .5) % 1 - .5) * np.pi / 3 * q); c.lay(c.all, dark); c.lay(band(.6, .86, q, .03), pale); c.lay(step(.34, .3, q), pale * .8); c.lay(step(.1, .06, hole), DARK * .6); c.col = c.col * (1 - .5 * np.exp(-((q - .34) / .05) ** 2) - .4 * np.exp(-((q - .585) / .04) ** 2))[:, None]
    return paint


# ---------------------------------------------------------------- lorries
def drawn(c, on, a, b, at, pale, high=None):
    """Draws a door in pale lines, so that one sees it on the side away from the sun: its frame, and the crossed ribs pressed into it from its foot up to `high`. at: (a from, to, b from, to)."""
    d = rounded(a, b, at, .35); c.lay(on * band(-.42, -.14, d, .05) * .75, pale); a0, a1, b0, b1 = at[0] + .5, at[1] - .5, at[2] + .5, high or at[3] - .5; u, w = (a - (a0 + a1) / 2) / (a1 - a0) * 2, (b - (b0 + b1) / 2) / (b1 - b0) * 2; inside = on * step(1.04, .96, np.maximum(np.abs(u), np.abs(w))); slope = math.hypot(2 / (a1 - a0), 2 / (b1 - b0))
    for s in (1, -1): k = (w - s * u) / slope; c.lay(inside * band(-.17, .17, k, .05) * .85, pale); c.lay(inside * np.exp(-((k + .27) / .09) ** 2) * .55, DARK)
def barred(c, on, a, b, at, wide=.27):
    """A window with bars, painted, which one can count on the side in shade too: a black slot with two thin bars in a pale rim on which no shade lies. at: (a from, to, b from, to)."""
    d = rounded(a, b, at, .1); rim = on * step(wide + .04, wide - .04, d); c.lay(on * step(wide + .22, wide + .06, d) * .45, DARK); c.lay(rim, V(.93, .92, .86)); c.lay(on * step(.04, -.04, d), DARK * .15); mid, half = (at[0] + at[1]) / 2, (at[1] - at[0]) / 2
    c.lay(on * step(-.02, -.08, d) * step(.08, .04, np.abs(np.abs(a - mid) - half / 3)), DARK * 1.1); c.spared = np.maximum(getattr(c, 'spared', 0), .95 * rim); c.lit = np.maximum(getattr(c, 'lit', 0), rim); c.lies -= on * step(.04, -.04, d)
def lifted(sheets, k, up=V(0, 0, 1)):
    """Walls that look up by so much of the way: on the side away from the sun the drawing leaves only a third of what is painted, and white paint is as dark there as the wall. up: where that is in the shape's own space."""
    for s in sheets: s.normal = np.where((np.abs(s.normal @ up) < .4)[:, None], unit(s.normal * (1 - k) + up * k), s.normal)
    return sheets
def window(v, places, wide, high, rim=.22):
    """Such windows on a wall, each a thin field of its own, whose rim takes the light: X along the wall, Y up, Z off it."""
    a, b = wide / 2 + rim, high / 2 + rim; o = np.array([(a, b - .12, 0), (a - .12, b, 0), (.12 - a, b, 0), (-a, b - .12, 0), (-a, .12 - b, 0), (.12 - a, -b, 0), (a - .12, -b, 0), (a, .12 - b, 0)])
    def skin(c): barred(c, c.all, c.a, c.b, (-wide / 2, wide / 2, -high / 2, high / 2), rim); c.bare = c.all
    v.add(lifted([face(o, V(0, 0, 1.))], .6, V(0, 1, 0)), skin, at=places, fine=1.6)
def fitting(c, on, x, y, r=.52, pale=None):
    """A worn bolt head as large as a hand, painted: filled, a soft dark ring only on the side away from the sun. Even rings with a pale middle are eyes."""
    q = np.hypot(x, y) / r; away = np.clip(.5 + (-.75 * x + .65 * y) / r * .9, 0, 1); pale = c.col * .9 if pale is None else pale; c.lay(on * band(.7, 1.35, q, .22) * (.18 + .62 * away), DARK * 1.2); c.lay(on * step(.95, .7, q) * .8, mix(np.broadcast_to(pale, c.col.shape), c.col * .55, .75 * away * step(.1, .8, q)))
def shield(v, at, wide, high):
    """`badge` for a wall in shade: a star on a black shield with a pale rim, and no shade on it."""
    half = [(0, -.5), (.3, -.27), (.47, .02), (.5, .5)]; outline = [(x * wide, y * high) for x, y in half + [(-x, y) for x, y in half[:0:-1]]]
    def skin(c): c.lay(c.all, V(1, .99, .93) * .9); c.lay(step(.2, .28, c.edge), DARK * .3); c.lay(step(.04, -.04, star(c.a, c.b - high * .07, wide * .35)), V(1, .99, .95)); c.bare, c.spared, c.lit = c.all, .9, c.all
    v.add(lifted(solid([[(x, y, z) for x, y in outline] for z in (-.05, .05)], .02), .6, V(0, 1, 0)), skin, at=at, fine=2)
def wheels_lit(v, first, r, k):
    """Makes the dishes of tyres `k` times as bright: they stand upright in the shade of the body. first: how many pieces there were before the tyres."""
    for p in v.pieces[first:]:
        def paint(c, old=p.paint): old(c); q = np.hypot(c.b, c.c) if c.a.size else c.b; c.col = c.col * (1 + (k - 1) * step(r * .6, r * .56, q))[:, None]
        p.paint = paint
def shot_through(v, at, wide, high, seed=3, teeth=13, bent=.38):
    """A hole that a shell has torn into a plate, X and Y of `at` in the plate and Z off it: black, longer than wide, no two of its teeth alike (or it is a star), one lip bent outwards (so far) and bare where the sun finds it. `blown` paints the plate round it."""
    g = np.random.default_rng(seed); w = (np.arange(teeth) + g.uniform(-.33, .33, teeth)) * 2 * np.pi / teeth; r = (.84 + .2 * np.sin(2 * w + g.uniform(0, 6))) * g.uniform(.62, 1.12, teeth); o = np.c_[r * np.cos(w) * wide / 2, r * np.sin(w) * high / 2]; lit = np.clip(np.cos(w - g.uniform(.2, 1.4)) + .25, 0, 1)
    def dark(c): c.lay(c.all, CHAR * .35); c.bare = c.all; c.spared = 1; c.lies -= 1; c.rough[:] = 1
    def bare(c): c.lay(c.all, NAKED); c.lay(.8 * step(.47, .56, cloud(c.P, 1.1, seed, 2)), BROWNED * .8); c.bare = c.all; c.spared = .9; evened(c, 1.35)
    v.add([face(np.c_[o * 1.05, np.full(teeth, .04)], V(0, 0, 1.))], dark, at=at, fine=.5)
    rim = np.stack([np.c_[o * (1.04 + .2 * lit[:, None]), np.full(teeth, .03)], np.c_[o * (1.0 + .04 * lit[:, None]), .05 + bent * lit * g.uniform(.5, 1.1, teeth)], np.c_[o * .9, np.full(teeth, .03)]])
    v.add(hoop(rim[:2], V(0, 0, 1)), bare, at=at); v.add(hoop(rim[1:], V(0, 0, 1)), lambda c: (bare(c), np.multiply(c.col, .4, out=c.col)), at=at, fine=.6)
def ragged_(c, p, r, seed, squeeze=(1, 1, 1)):
    """How far a place lies from the middle of a blot without a form of its own, 1 at its edge."""
    return np.linalg.norm((c.P - V(*p)) * V(*squeeze), axis=1) / r + 1.5 * (cloud(c.P * V(.8, 1, 1), .85, seed, 3) - .5)
def blown(c, places):
    """The plate round such holes: (x, y, z, radius) of each. Its paint has come off in flakes, most to one side, a few splinters have gone through beside it, and no smoke lies there, or one would not see the hole."""
    on = 1 - c.team
    for i, (*p, r) in enumerate(places):
        d = ragged_(c, V(*p) + V(.35, 0, .2) * r, r * 1.5, 51 + i); flakes = step(1.02, .94, d) * on; c.lay(.8 * flakes, NAKED * .95); c.lay(.7 * band(.9, 1.06, d, .03) * step(.5, .6, cloud(c.P, .9, 71 + i, 2)) * on, BROWNED * .8); c.spared = np.maximum(getattr(c, 'spared', 0), .9 * step(1.25, 1.05, d)); g = np.random.default_rng(81 + i)
        for k in range(4): q = g.normal(size=3); q = V(*p) + unit(q - c.N.mean(0) * (q @ c.N.mean(0))) * r * g.uniform(1.5, 2.3); e = np.linalg.norm((c.P - q) * V(*g.uniform(.7, 1.3, 3)), axis=1) / g.uniform(.16, .42); c.lay(step(1.5, 1.2, e) * on * .7, NAKED); c.lay(step(1.05, .9, e) * on, CHAR * .5)
def eaten(c, places):
    """Where a fire has burnt the paint away, the army's too: a black heart with a ragged edge that smoke has drawn out to the back, brown and here and there bare beside it, and thin smoke round all of it. Few and unlike, each at a hole, or it is the hide of a cow. places: (place, radius, seed)."""
    free = 1 - getattr(c, 'spared', 0) * (1 - c.team)
    for p, r, seed in places:
        q = (c.P - V(*p)) * np.where(c.P[:, :1] < p[0], V(.5, 1, 1), V(.95, 1, 1)); d = np.linalg.norm(q, axis=1) / r + 1.3 * (cloud(c.P * V(.45, 1.1, 1), .9, seed, 3) - .5) + .7 * (cloud(c.P * V(.7, 1.2, 1), 2.1, seed + 5, 2) - .5)
        c.col = c.col * (1 - .5 * free * step(1.75, .95, d) * (1 - c.team))[:, None]; c.lay(free * step(1.12, .98, d) * .85, BROWNED * .6); c.lay(free * band(.98, 1.1, d, .03) * step(.5, .58, cloud(c.P, 1.2, seed + 1, 2)), NAKED); c.lay(free * step(.98, .84, d), CHAR * (.7 + 1.1 * step(.5, .62, cloud(c.P * V(.4, 1.2, 1), 1, seed + 2, 2)))[:, None])
def bent_pipe(v, at, *turns):
    """The air pipe of the Humvee's front, hit: kinked low down, its upper part hangs outwards and is open and burnt at its end. at: its foot; turns: of the upper part."""
    def grey(c): c.lay(c.all, camo(c, SAND * 1.15, CREAM * 1.1, SAND * .9, .3, 14)); c.lay(step(1.3, 2.9, c.a + .8 * (cloud(c.P, .8, 15, 2) - .5)) * .9, CHAR * 1.5); c.lay(band(1.15, 1.45, c.a, .1) * .7, BROWNED); evened(c, 1.3); c.spared, c.bare = .9, c.all
    v.round([(-.3, .84), (.14, .84), (.2, .58), (.85, .58), (.95, 0)], at @ put(turn=UP), grey, 10, w=.05); top = at @ put((0, 0, .75), turned(*turns)) @ put(turn=UP)
    v.round([(-.35, 0), (-.3, .5), (.1, .6), (2.5, .58), (2.75, .7), (2.75, .5), (2.1, .46), (2.1, 0)], top, grey, 10, w=.03)
