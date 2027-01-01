# What the larger vehicles of the GLA share: tyres, thick old paint that has lain in the sun, boxes with lids, lorry cabs. All of them are old and have been mended many times.
import os
from vehicles import quad_parts
from vehicles.quad_parts import *

SAND, PALE, OLIVE, WALL = rgb(240, 214, 150), rgb(250, 244, 212), rgb(208, 208, 146), rgb(190, 166, 108)
OCHRE, IRON, BROWN, BLACK = rgb(214, 160, 88), rgb(178, 172, 164), rgb(92, 72, 48), rgb(24, 22, 20)
LUG = rgb(140, 131, 112)

class Vehicle(quad_parts.Vehicle):
    """In the sun of a real match what looks up is paler, and what stands upright darker, than the toolbox takes them to be."""
    def __init__(v, *a, **k): super().__init__(*a, **k); v.look.update(bright=.93, side=.62)

rolling = kit.extras
kit.extras = lambda v, replaces: rolling(v, replaces) if getattr(v, 'rubber', True) else quad_parts.plain_extras(v, replaces)          # one whose wheels never turn again leaves no marks


# ---------------------------------------------------------------- paint
def weathered(top, wall, stain=.6, seed=1, rust=OCHRE, soil=BROWN):
    """Old paint: bleached where it looks up, with wide stains of rust that the sun has made orange; dull below, where rain has drawn dirt down the walls. Edges that one sees from above are rubbed pale, here and there."""
    def paint(c):
        up = step(.45, .8, c.N[:, 2]); q = cloud(c.P * V(.8, 1, 1), .30, seed, 2); c.lay(c.all, mix(np.broadcast_to(wall, c.P.shape), top, up)); c.col = c.col * (.86 + .28 * q)[:, None]
        c.lay(up * stain * step(.50, .68, cloud(c.P * V(.8, 1, 1), .34, seed + 20, 3)), rust)
        side = 1 - up; c.lay(side * .55 * step(.46, .66, cloud(c.P * V(.9, .9, .13), .75, seed + 31, 3)), mix(wall, soil, .75)); c.lay(side * .5 * step(6.5, 2.5, c.z + 2 * (cloud(c.P, .4, seed + 5, 2) - .5)), soil)
        c.lay(.55 * np.exp(-(c.edge / .34) ** 2) * step(.42, .58, cloud(c.P, .5, seed + 7, 2)), mix(c.col, PALE * 1.08, .8))
    return paint
def latches(c, half, r=.17, away=.5):
    """A dark square head at each corner of a plate (half: half its length and width, in its own space), larger than life, so that one still sees it from where one plays."""
    d = np.maximum(np.abs(np.abs(c.a) - half[0] + away), np.abs(np.abs(c.b) - half[1] + away)); on = step(.5, .8, np.abs(c.LN[:, 2])); c.lay(.8 * on * step(r + .04, r - .03, d), BLACK); c.lay(.6 * on * step(.09, .04, d), IRON)
def lid(v, x, y, z, colour, seed=1, high=.26, wall=WALL, stain=.6, at=None, marks=True, more=None, **k):
    """One of the plates that lie on all its boxes, each with a tone of its own and a dark joint all round. more: what else is painted on it."""
    half = (x[1] - x[0]) / 2, (y[1] - y[0]) / 2; M = put(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z)); coat_ = weathered(colour, wall, stain, seed)
    def paint(c): coat_(c); marks and latches(c, half); more and more(c); c.bare = c.all * .8          # no cut edge and no light on it: on thin plates it would be a row of dots
    v.box((-half[0], half[0]), (-half[1], half[1]), (-.1, high), paint, w=0, at=[(np.eye(4) if at is None else at) @ M], **k)
def dull(paint):
    """No light on its edges, which would be a row of dots."""
    return lambda c: (paint(c), np.maximum(c.bare, 1, out=c.bare))
def patch(c, x, y, z, half, colour, turn=0, seed=1):
    """A piece of other sheet iron, welded over a hole in a wall that looks to the side: its own tone, a dark seam all round, a bolt at each corner. half: half its length and height; turn: degrees by which it was put on askew."""
    a, b = c.x - x, c.z - z; s, k = np.sin(np.radians(turn)), np.cos(np.radians(turn)); a, b = a * k + b * s, b * k - a * s; on = step(.5, .8, np.abs(c.LN[:, 1])) * (np.sign(c.y) == np.sign(y)); d = np.maximum(np.abs(a) - half[0], np.abs(b) - half[1])
    c.lay(on * band(-.02, .12, d, .05), BLACK); c.lay(on * step(.02, -.04, d), colour); c.col = c.col * (1 + on * (d < 0) * .3 * (cloud(c.P, .5, seed, 3) - .5))[:, None]; c.lay(on * step(.2, .12, np.hypot(np.abs(a) - half[0] + .35, np.abs(b) - half[1] + .35)), BLACK)
def raised(sheets, k, which=lambda n: n[:, 2] > .2, up=V(0, 0, 1)):
    """Faces look up a little more than they do, k of the way, so that the light finds them as it finds a flat roof."""
    for s in sheets: s.normal = np.where(which(s.normal)[:, None], unit(s.normal * (1 - k) + up * k), s.normal)
    return sheets
def painted(seed=1, k=1., worn=.3):
    """The army's colour, laid on by hand over the old paint: uneven, rubbed through at its edges, and lighter (k) where it stands upright, since the light is multiplied onto it."""
    def paint(c):
        army(c); c.col = c.col * (k * (.86 + .26 * cloud(c.P * V(.6, 1, 1), .5, seed, 3)))[:, None]; old = worn * np.exp(-(c.edge / .3) ** 2) * step(.46, .6, cloud(c.P, .6, seed + 3, 2)); c.lay(old, PALE)
    return paint
def outline(a, b, P):
    """How far a place (a, b) lies outside of a figure with straight sides, given by its corners: for signs with points that a stencil has."""
    P = np.array(P, float); q = np.c_[a, b]; d = np.roll(P, -1, 0) - P; t = np.clip(((q[:, None] - P) * d).sum(-1) / (d * d).sum(-1), 0, 1); far = np.linalg.norm(q[:, None] - P - t[..., None] * d, axis=-1).min(1); inside = np.zeros(len(q), bool)
    for (x, y), (u, w) in zip(P, np.roll(P, -1, 0)): inside ^= ((y > b) != (w > b)) & (a < (u - x) * (b - y) / (w - y + 1e-12) + x)
    return np.where(inside, -far, far)
def rag(a, b, at, long, wide, turn=0, seed=1):
    """How far a place (a, b) lies outside of a hole or a burn about `at`, half as long and as wide as said, askew by `turn` degrees: two torn rags that hang together, with arms of unlike length that bend and run to a point. A smooth one is an eye, an even star a sticker, one with straight sides a plank."""
    g = np.random.default_rng(seed); P = np.c_[a, b, 0 * a + seed * 3.7]; w = lambda size, k: cloud(P, size, 90 + k + seed, 2) - .5; a, b = a + wide * (1.4 * w(.5, 0) + .5 * w(1.5, 1)), b + wide * (1.4 * w(.5, 2) + .5 * w(1.5, 3)); k = np.radians(turn); out = []
    for s in (-1, 1):
        n = 12; t = (np.arange(n) + g.uniform(-.35, .35, n)) * 2 * np.pi / n; r = np.where(np.arange(n) % 2, g.uniform(.4, .8, n), g.uniform(.65, 1.25, n)); q = np.c_[long * .66 * r * np.cos(t), wide * g.uniform(.72, 1.05) * r * np.sin(t) + s * wide * g.uniform(-.2, .3)] + V(s * long * .44, 0)
        out.append(outline(a, b, q @ np.array([[np.cos(k), np.sin(k)], [-np.sin(k), np.cos(k)]]) + np.array(at, float)))
    return np.minimum(*out)
LOOKS = dict(left=(1, 1, 0, 2), right=(1, -1, 0, 2), top=(2, 1, 0, 1), behind=(0, -1, 1, 2), ahead=(0, 1, 1, 2))          # the axis along which a face looks, to which side, and the two that lie in it
def scorched(paint, burns, lean=None, white=0., rim=1., dim=1.):
    """This paint, and in a few places a fire that has eaten it away: quite black with a hard torn outline, here a pale blistered edge, there soot that runs out, and the old paint stays right beside it. Soft brown shadows all over are dust and no fire. burns: {where it looks (`LOOKS`): [`rag`, ..]}, in the space of the vehicle before it leans. white: how far the heat has bleached the rest; dim: how bright that is; rim: how bright the edge is."""
    if not burns: return paint
    back = np.eye(4) if lean is None else np.linalg.inv(lean)
    def paint_(c):
        paint(c); q, n = c.P @ back[:3, :3].T + back[:3, 3], c.N @ back[:3, :3].T; c.col = mix(c.col, c.col.max(1, keepdims=True) * V(1, .985, .93), white) * dim; d = np.full(len(q), 9.)
        for way, places in burns.items():
            k, side, i, j = LOOKS[way]; on = n[:, k] * side > .5
            if on.any(): d[on] = np.minimum(d[on], np.min([rag(q[on, i], q[on, j], *p) for p in places], 0))
        blown = step(.47, .56, cloud(q, .42, 85, 2)); near = d + .8 * (cloud(q, 1.1, 84, 3) - .5)          # along one stretch of its edge the paint is blown off and pale, along the next soot and rust run out into it: pale all round, it is the hide of a cow
        c.col = np.minimum(c.col, mix(mix(c.col, rgb(122, 76, 42), .55 * (1 - blown) * step(2.4, .8, near)), BLACK * .8, .85 * (1 - blown) * step(1.5, .1, near))); c.lay(.8 * blown * band(.0, .32, d, .08), PALE * 1.1 * rim)
        c.lay(step(.07, -.05, d), BLACK * .3, .95); c.spared = np.maximum(getattr(c, 'spared', 0), step(1.6, .5, d)); c.bare = np.maximum(c.bare, step(.5, .2, d))
    return paint_
def slots(c, on, a, b, size, many, tone=.35):
    """`many` dark slots side by side along a, in a field whose half length and height are `size`, where a and b are 0 its middle."""
    t = (a / (2 * size[0]) + .5) * many; c.lay(on * step(.34, .24, np.abs(t % 1 - .5)) * (np.abs(a) < size[0]) * step(size[1], size[1] - .12, np.abs(b)), BLACK * tone)
def hinge(at, *turns):
    """Turned about this place, which stays where it is."""
    return put(at, turned(*turns)) @ put(-V(*at))


# ---------------------------------------------------------------- wheels
def lorry_tyre(r, wide, dish=IRON, lugs=15, rim=.6, seed=3, bars=1.):
    """A wheel of a lorry about its X: (its outline, its paint). Broad bars on the rubber that one counts from behind, a pale ring, a dark dish with holes, a hub. Closed on the inner side as well. bars: how pale the rubber is."""
    h, inner = wide / 2, r * rim
    def skin(c):
        q = np.hypot(c.b, c.c); way = np.arctan2(c.c, c.b) / (2 * np.pi); front = step(0, .1, c.a); c.lay(c.all, RUBBER * (.55 + .7 * bars), .95)
        beside = np.abs((way * lugs + .5 * (c.a < 0) + .16 * np.abs(c.a) / h) % 1 - .5); c.lay(step(.34, .24, beside + .1 * step(r * .86, r * .78, q)) * step(r * .78, r * .84, q) * step(.03, .12, np.abs(c.a) / h), LUG * bars, .95)
        c.lay(.5 * front * band(inner + .12, inner + .3, q, .05), RUBBER * 2.3); c.lay(front * step(inner + .03, inner - .03, q), dish * .7, .6); c.lay(front * band(inner * .84, inner * .98, q, .05), dish * 2.3, .5)
        c.lay(front * step(r * .1, r * .07, np.hypot(q - inner * .6, ((way * 8) % 1 - .5) * 2 * np.pi / 8 * q)), BLACK * .4); c.lay(front * step(inner * .36, inner * .3, q), dish * 2); c.lay(front * step(inner * .15, inner * .1, q), dish * .7)
        c.lay(front * .4 * step(.5, .68, cloud(c.L, .9, seed, 2)) * step(inner, inner - .05, q), RUST); back = (1 - front) * step(-h + .02, -h - .01, c.a); c.lay(back * step(inner, inner - .06, q), DARK); c.lay(back * step(inner * .36, inner * .3, q), RUBBER); c.lies -= 1
    return [(-h, 0), (-h, r * .87), (-h * .74, r), (h * .74, r), (h, r * .87), (h - .05, inner), (h - .5, inner * .84), (h - .5, inner * .38), (h - .08, inner * .32), (h - .08, 0)], skin
def tyres(v, at, r, wide, cols=16, skew=(), **k):
    """Wheels that are parts of the game's: each rolls about its axle and, in front, steers: {part: its middle}. skew: {part: degrees} by which one stands askew."""
    v.on(tuple(at), rolls=True); v.rubber += [(x, y, wide, r) for x, y, _ in at.values() if y > 0]; out, skin = lorry_tyre(r, wide, **k)
    v.round(out, [put(p, about('z', (90 if p[1] > 0 else -90) + dict(skew).get(name, 0))) for name, p in at.items()], skin, cols, w=0, of=list(at))
def spare(v, M, r, wide, cols=16, **k):
    """A wheel that is carried, or that has come off: it looks along the X of M."""
    out, skin = lorry_tyre(r, wide, **k); v.round(out, M, skin, cols, w=0)
def arch(x, r, low, top):
    """The cut for a wheel in the outline of a side, from ahead to behind: (x, z)."""
    return [(x + r * 1.18 * k, low + (top - low) * h) for k, h in ((1, 0), (.92, .5), (.55, 1), (-.55, 1), (-.92, .5), (-1, 0))]

# ---------------------------------------------------------------- shapes
def leaf(outline, edge, out=0., thick=.35, axis='y', w=.1):
    """A piece of a leaning wall: its outline (along, z), `out` in front of the wall and `thick`. edge: f(z), how far out the wall stands at each height; axis: the one it looks along, `y`, `x` or `-x`."""
    ring = lambda far: [(a, edge(z) + far, z) if axis == 'y' else (edge(z) + far * (-1 if axis == '-x' else 1), a, z) for a, z in outline]; return solid([ring(out - thick), ring(out)], w)
def splinters(v, lo, hi, low, high, edge, axis='y', corners=(0, 2), seed=1, M=None, deep=1.):
    """What is left of a pane that men have knocked out: dull glass in two corners of its frame, thinning out to a ragged line along both sides of each, and nothing anywhere else. Even teeth all round a frame are the jaws of a shark. From lo to hi and from low to high in a leaning wall (`leaf`); corners: 0 behind and below, 1 ahead and below, 2 ahead and above, 3 behind and above; deep: how far the glass reaches into the corner."""
    g = np.random.default_rng(seed); wide, tall = hi - lo, high - low; skin = lambda c: (c.lay(c.all, rgb(62, 72, 70), .95), c.lay(step(.1, .03, c.edge), rgb(104, 114, 110), .95), np.subtract(c.lies, 1, out=c.lies), np.maximum(c.bare, 1, out=c.bare))
    for k in corners:
        a, b = min(wide * g.uniform(.42, .66), 4.2), tall * g.uniform(.5, .8); rim = [(a * t, .05 + deep * g.uniform(.0, .3) * (1 - t)) for t in (1, .8, .68, .5, .36)] + [(deep * g.uniform(.7, .95), deep * g.uniform(.45, .8)), (deep * g.uniform(.3, .45), deep * g.uniform(.5, .62)), (deep * g.uniform(.3, .6), deep * g.uniform(1, 1.3))] + [(.05 + deep * g.uniform(.0, .3) * (1 - t), b * t) for t in (.62, .78, 1)]
        flat = [(lo + p if k in (0, 3) else hi - p, low + q if k < 2 else high - q) for p, q in [(-.15, -.15), (a, -.15), *rim, (-.15, b)]]; s = -1 if axis == '-x' else 1; P = np.array([(p, edge(q) - .14, q) if axis == 'y' else (edge(q) - .14 * s, p, q) for p, q in flat]); n = unit(area(P)); out = n[1] if axis == 'y' else n[0] * s
        if out < 0: P, n = P[::-1], -n
        v.add([face(P, n)], skin, M, fine=.8)
def man(v, M, cloth_, scarf, aims=None):
    """One of those who ride in it, from the waist up, with a scarf round his head. He looks along the X of M, which is the middle of his shoulders. aims: where the muzzle of his rifle is, or nothing."""
    dress = lambda c: (c.lay(c.all, cloth_ * 1.35), np.maximum(c.bare, 1, out=c.bare))
    v.stack([(.15, 1.15), (.6, .7), (.6, -.7), (.15, -1.15), (-.5, -.75), (-.5, .75)], [(-3, .1), (-1.1, 0), (-.55, .12), (-.2, .48)], dress, at=[M], w=0, fine=.7)
    def head(c): c.lay(c.all, rgb(150, 108, 76) * 1.25); c.lay(np.maximum(step(.12, .22, c.a), step(-.3, -.4, c.a)), scarf * 1.1)          # no paler, or three heads behind three windows are a row of dots
    v.round([(-.55, 0), (-.5, .42), (-.05, .6), (.35, .6), (.66, .4), (.76, 0)], M @ put((0, 0, .2), UP), head, 8, w=0, fine=.8)
    if aims is None: return
    at = lambda *p: (M @ np.array([*p, 1.]))[:3]; a, b = at(.1, -.55, -.75), V(*aims); way = lambda t: tuple(a + (b - a) * t)
    for shoulder, elbow, hand in ((at(0, -1.05, -.7), at(.75, -1.15, -1.1), way(.42)), (at(0, .95, -.7), at(.7, .3, -1.15), way(.1))): v.tube([tuple(shoulder), tuple(elbow), hand], .22, cloth_ * 1.35, 4)
    v.round([(0, .17), (1.1, .17), (1.15, .1), (np.linalg.norm(b - a), .09), (np.linalg.norm(b - a), 0)], along(a, b), lambda c: c.lay(c.all, mix(rgb(112, 74, 44), rgb(60, 60, 62), step(.5, .7, c.a)) * 1.3, .4), 5, w=0)
def guard(hub, r, y, a, b, thick=.25):
    """A mudguard over a wheel: a sheet that is round without a kink, from the angle a (ahead is 0, above 90) to b. hub: (x, z); y: from, to."""
    t = np.radians(np.linspace(a, b, max(round(abs(b - a) / 15), 3) + 1)); d = np.c_[np.cos(t), 0 * t, np.sin(t)]; O, Y_ = V(hub[0], 0, hub[1]), V(0, 1., 0); w = .12; out = []
    low = [(r - thick, y[0], -Y_), (r - w, y[0], -Y_), (r, y[0] + w, None), (r, y[1] - w, None), (r - w, y[1], Y_), (r - thick, y[1], Y_)]; at = np.stack([O + d * q + Y_ * p for q, p, _ in low], 1); no = np.stack([d if n is None else np.broadcast_to(n, d.shape) for *_, n in low], 1)
    for i, s in ((0, -1), (-1, 1)): n = V(-math.sin(t[i]), 0, math.cos(t[i])) * s; q = at[i]; out.append(face(q if area(q - q[0]) @ n > 0 else q[::-1], n))
    return [grid(at, no, ((), (1, 3))), grid(at[:, [5, 0]], np.stack([-d, -d], 1))] + out
def wedge(v, ends, tip, low, high, back, paint, M=None, both=True):
    """A plough: two plates that meet ahead. ends: (x, y) where each ends, tip: x where they meet, both at their lower edge; back: how much further back the upper edge lies."""
    v.add(solid([[(x - q - (back if top else 0), y, z) for q, z, top in ((.35, low, 0), (0, low, 0), (0, high, 1), (.35, high, 1))] for x, y in (ends, (tip, 0))], .08), paint, M, both=both)


# ---------------------------------------------------------------- the file
heavy = kit.write
def write(path, *a):
    """As before, and then smaller: where a corner looks is three numbers of 8 bits, which is half a degree; and its picture as fine as fits into `MOST` bytes."""
    plain = kit.men.webp
    for fine in (88, 85, 82, 79, 76):
        kit.men.webp = lambda im, quality: plain(im, min(quality, fine)); heavy(path, *a); kit.men.webp = plain; short(path)
        if os.path.getsize(path) <= MOST: break
    print(f'its picture is written at {fine} of 100')
MOST = 396_000
def short(path):
    with open(path, 'rb') as f: b = f.read()
    n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); rest, views, out = b[28 + n:], J['bufferViews'], bytearray(); looks = {J['accessors'][p['attributes']['NORMAL']]['bufferView'] for m in J['meshes'] for p in m['primitives']}
    for i, q in enumerate(views):
        d = rest[q['byteOffset']:q['byteOffset'] + q['byteLength']]
        if i in looks: t = np.frombuffer(d, '<f4').reshape(-1, 3); d = np.pad(np.round(t * 127), ((0, 0), (0, 1))).astype('i1').tobytes(); q['byteStride'] = 4
        q.update(byteOffset=len(out), byteLength=len(d)); out.extend(d); out.extend(bytes(-len(out) % 4))
    for q in J['accessors']:
        if q['bufferView'] in looks: q.update(componentType=5120, normalized=True)
    J['buffers'] = [dict(byteLength=len(out))]; t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(t) + len(out) + 28) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
kit.write = write
