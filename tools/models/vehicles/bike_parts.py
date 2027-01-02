# What the GLA's combat bikes have in common: a bike that stands beside the middle line and may lie on its side, wheels with knobs and spokes, round bodies by their sections, bags.
import json, struct
from vehicles import kit
from vehicles.buggy_parts import *

MID = -.4                                # the middle of the bike lies so far to the left
CREAM, PALE, TAN = rgb(222, 203, 153), rgb(234, 224, 192), rgb(190, 156, 90)
FLEECE, FRAME, ALU, IRON = rgb(222, 216, 204), rgb(62, 58, 52), rgb(168, 166, 160), rgb(96, 92, 86)
CANVAS_BAG = rgb(142, 116, 72)
ASH = rgb(150, 144, 134)
KNOB = rgb(80, 76, 68)                   # of the tyres, where the road has rubbed them


class Bike(Vehicle):
    """fires, dead: as `charred` has them. `both` mirrors about the bike and not about the map. A paint function has places on the bike as it stands on its wheels: c.X, c.Y (0 in its middle), c.Z, also where it lies on its side. pose: {part: how it has been moved}, '' for all that are not named."""
    def __init__(v, coat, pose={}, **k): super().__init__(coat, **k); v.pose, v.fires, v.dead = pose, [], False
    def on(v, part, set=None): v.stands = put((0, MID, 0)); super().on(part, lean=v.pose.get(part, v.pose.get('', np.eye(4))) @ v.stands, set=set)
    def add(v, sheets, paint=None, at=None, both=False, **k):
        at = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); skin, back = v.painter(paint), np.linalg.inv(v.lean)
        def placed(c): c.X, c.Y, c.Z = men.move(back, c.P).T; c.up = c.N @ back[:3, :3].T; skin(c); charred(c, v.fires, v.dead)
        super().add(sheets, placed, at + [FLIP @ M for M in at if both], **k)


def charred(c, fires, dead=False):
    """Where it has burnt: few and large, each out of its source, (x, y, z), and drawn out to where the wind has carried the flame, (its source, how wide, its far end): black, in tongues at that end, ash in its middle, and no wide brown rim, which would be a cow's skin. Round it the paint
    stays as it is. The army's colour keeps most of itself, and what has c.spared all of it. dead: a wreck. No paint is left on it: a black heart, grey ash round that, and rust."""
    q = np.c_[c.X, c.Y, c.Z]; spare = (1 - .8 * c.team) * (1 - getattr(c, 'spared', 0 * c.all))
    if dead:
        d = np.linalg.norm((q - V(.6, 0, 6.6)) * V(.62, .8, 1), axis=1) + 1.6 * (cloud(q, .3, 51, 2) - .5); up = step(.1, .8, c.N[:, 2])
        light_ = c.col.mean(1, keepdims=True); c.lay(.92 * spare, ASH * (.2 + .95 * light_)); c.col = mix(c.col, ASH * (.45 + .8 * light_), .65 * up * spare); c.col = mix(c.col, RUST * .8, .62 * step(.44, .6, cloud(q, .28, 57, 2)) * step(2.5, 4.5, d) * spare); c.col = mix(c.col, SOOT * .7, .95 * step(5.0, 2.4, d) * spare); c.rough = np.maximum(c.rough, .95 * spare); c.lies -= .9 * spare          # the dust of the map would make it clean and pale
    for i, (p, r, end) in enumerate(fires):
        p, way = V(*p), V(*end) - V(*p); long = np.linalg.norm(way); way = way / long; along_ = (q - p) @ way; off = q - p - np.maximum(along_, 0)[:, None] * way; streak = cloud(off + V(0, 0, 9 * i), 1.0, 41, 2); t = np.clip(along_ / long, 0, 1)
        k = np.maximum(np.linalg.norm(off, axis=1) / (r * (1 - .3 * t)) + .3 * (cloud(q, .5, 43 + i, 2) - .5), along_ / (long * (.62 + .76 * streak))); c.col = mix(c.col, ASH * .5, .8 * step(1.13, 1.02, k) * spare); c.col = mix(c.col, SOOT * (.45 + .45 * cloud(q, .9, 7, 2))[:, None], .97 * step(1.05, .92, k) * spare); c.rough = np.maximum(c.rough, .95 * step(1.05, .92, k) * spare); c.lies -= .8 * step(1.05, .92, k) * spare


def claw(c, up, side, r, on=1., colour=rgb(14, 14, 14)):
    """The GLA's sign, made up by us and nobody's: the head of a spear between two sickles. up, side: from its middle, in units; r: how far it reaches to each side."""
    u, s = up / r, np.abs(side) / r; low = (u - .30) / 1.18; a, q = np.arctan2(low, s), np.hypot(low, s); k = np.clip((a + 1.57) / 2.2, 0, 1); shaft = np.interp(u, [-1.1, -.6, .1, .36, 1.1], [0, .15, .12, .25, 0])
    horn = np.where(a < .7, np.maximum(np.abs(q - .80 - .06 * k) - .20 * (1 - k ** 3) ** .7 * (.55 + .6 * np.sin(np.pi * k ** .8)), shaft + .11 - s), 1.); c.lay(on * step(.09, -.09, np.minimum(horn, np.maximum(s - shaft, np.abs(u) - 1.1)) * r), colour, .9)


def wheel(v, part, x, z, r, wide, disc=1):
    """A wheel of its own that the game turns: a round tyre with knobs in rows, one in the middle, then one at each shoulder; a bright rim, spokes that cross, a hub, and a brake disc on one side (1 the left one)."""
    n, rim, h = 14, r * .70, wide / 2; base = r - .26; v.tyres.append((x, 0, wide, r)); at = put((x, 0, z)) @ put(turn=LEFT)
    def skin(c):
        q, way = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) * n / 2 / np.pi; k = q / rim; c.lay(c.all, IRON * .95, .8); out = step(rim - .02, rim + .06, q); edge = np.abs(c.LN[:, 0])
        for s in (1, -1): d = np.abs((way + s * (k - .6) * 1.05 + .25 * (s > 0)) % 1 - .5) * 2 * np.pi * q / n; c.lay((1 - out) * step(.3, .36, k) * step(.19, .05, d), ALU * .95)
        c.lay((1 - out) * band(.82, 1.1, k, .03), ALU * 1.15, .5); c.lay(step(.34, .29, k), ALU * 1.2, .5); c.col = c.col * (1 - .5 * np.exp(-((k - .15) / .03) ** 2))[:, None]
        if disc: c.lay((c.a * disc > 0) * band(.30, .54, k, .025) * (1 - .55 * step(.2, .12, np.hypot(k - .42, ((way * .5 + .5) % 1 - .5) * .42 * 1.6))), ALU * 1.2, .4)
        c.lay(out, RUBBER * 1.05, .95); c.col = c.col * (1 + .32 * out * band(rim + .3, rim + .42, q, .04) - .5 * np.exp(-((q - rim - .04) / .07) ** 2))[:, None]; c.lies -= 1
    v.add(lathe([(-.5, 0), (-.5, rim * .24), (-.1, rim * .9), (-h * .62, rim), (-h * .96, r * .84), (-h * .6, base), (h * .6, base), (h * .96, r * .84), (h * .62, rim), (.1, rim * .9), (.5, rim * .24), (.5, 0)], n, 0), skin, at, rolls=n // 2)
    def knob(c): c.lay(c.all, KNOB, .95); c.lay(step(.5, .2, c.LN[:, 2]), RUBBER * 1.1); c.lies -= .8
    def block(a, b, long):          # of the way round, from a to b across
        ring = lambda y, top: [(y, k * math.sin(t), k * math.cos(t)) for k, t in ((base - .16, -long * 1.1), (top, -long), (top, long), (base - .16, long * 1.1))]
        return ring(a[0], a[1]), ring(b[0], b[1])
    turn = lambda i: at @ put(turn=about('x', i * 360 / n)); w = .52 * math.pi / n
    v.add(solid(block((-h * .42, r), (h * .42, r), w), 0), knob, [turn(i) for i in range(0, n, 2)], rolls=n // 2)
    for s in (1, -1): v.add(solid(block((s * h * .36, r - .03), (s * h, r * .945), w), 0), knob, [turn(i) for i in range(1, n, 2)], rolls=n // 2)


def sect(x, low, high, half, n=10, full=2.3, mid=None, lean=0.):
    """A section across: from low to high, `half` wide to each side. full: more is squarer. lean: its upper end lies so much further ahead."""
    a = np.radians(np.linspace(-90, 270, n, endpoint=False)); p = lambda q: np.sign(q) * np.abs(q) ** (2 / full); m, h = (low + high) / 2 if mid is None else mid, 0; z = np.where(p(np.sin(a)) > 0, m + p(np.sin(a)) * (high - m), m + p(np.sin(a)) * (m - low))
    return np.c_[x + lean * (z - m), p(np.cos(a)) * half, z]
def body(sections):
    """A smooth body through such sections, closed at both ends."""
    q = [np.asarray(s, float) for s in sections]; return soft([np.repeat(q[0].mean(0)[None], len(q[0]), 0), *q, np.repeat(q[-1].mean(0)[None], len(q[-1]), 0)], True)
def strip(path, wide, thick=.14, ahead=(1, 0, 0)):
    """A bent sheet, such as a mudguard: (x, z) along its middle, its half width at each, with its rims drawn down by `thick` and a back."""
    p = np.array(path, float); w = np.broadcast_to(wide, len(p)); d = unit(np.gradient(p, axis=0)); n = np.c_[-d[:, 1], d[:, 0]]; n *= np.sign(n[:, 1:]); at = lambda y, k: np.c_[p[:, 0] + n[:, 0] * k, w * y, p[:, 1] + n[:, 1] * k]
    top = np.stack([at(1, -thick * 1.4), at(.86, 0), at(0, thick * .7), at(-.86, 0), at(-1, -thick * 1.4)], 1); low = np.stack([at(-1, -thick * 1.4), at(0, -thick * .4), at(1, -thick * 1.4)], 1); out = np.stack([n[:, 0], 0 * p[:, 0], n[:, 1]], 1)
    no = np.stack([unit(out * a + V(0, b, 0)) for a, b in ((.3, 1), (1, .35), (1, 0), (1, -.35), (.3, -1))], 1); return [grid(top, no), grid(low, np.stack([-out] * 3, 1))]
def bag(c, colour, flap=None, strap=rgb(74, 58, 42), at=.0):
    """Canvas with a flap above and two straps, in the space of the shape: c.a along, c.c up from its middle."""
    cloth(c, colour); d = c.c - at + .12 * np.sin(c.a * 2.2); on = step(-.05, .05, d)
    if flap is not None: c.lay(on, flap, team=flap is ARMY); c.col = c.col * (.9 + .2 * cloud(c.P, .8, 5, 2))[:, None]
    c.col = c.col * (1 - .5 * np.exp(-((d + .03) / .1) ** 2))[:, None]; c.lay(band(-.11, .11, np.abs(np.abs(c.a) - .95), .03) * (c.c > at - .9), strap); c.lay(band(-.14, .14, np.abs(np.abs(c.a) - .95), .03) * band(at - .75, at - .5, c.c, .03), ALU)


# ---------------------------------------------------------------- the handlebar, on which the hands of whoever rides stay
def through(knots, y):
    """A calm curve through (x, z) at 1, 2, 3 .. beside the middle, read at y."""
    q = np.array(knots, float); n = len(q); y = np.asarray(y, float); A = np.eye(n); b = np.zeros((n, 2))
    for i in range(1, n - 1): A[i, i - 1:i + 2] = 1, 4, 1; b[i] = 6 * (q[i + 1] - 2 * q[i] + q[i - 1])
    m = np.linalg.solve(A, b); i = np.clip((y - 1).astype(int), 0, n - 2); t = (y - 1 - i)[..., None]; return q[i] * (1 - t) + q[i + 1] * t + ((1 - t) ** 3 - 1 + t) * m[i] / 6 + (t ** 3 - t) * m[i + 1] / 6

STEERS, LEANS = ('HANDLEBAR', (6.0, -.35, 10.05)), ('CHASIS', (-1.3, -.45, 7.3))          # two bones of the game's, and where they are, to a twentieth of a unit
PLAIN = kit.write
def hung(share):
    """What hangs elsewhere than on the bone of its own part. The tail hangs on the frame: in two of the game's models (the hit one with guns, and that with the rocket in a right bend) its own bone slides away from the seat by three units. And the fork turns by half a right angle in a bend, where the game's riders do not follow it: their fists would hang in the air. So the ends of the bar do not go all the way: `share`, of the left and the right one, hangs on what steers, the rest on what leans. Nobody sees it, since all of it moves there."""
    def write(path, parts, *more):
        PLAIN(path, parts, *more); b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); out = bytearray(b[28 + n:])
        def store(a, dtype, number, kind):
            a = np.ascontiguousarray(a, dtype); out.extend(bytes(-len(out) % 4)); j['bufferViews'].append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes)); out.extend(a.tobytes()); j['accessors'].append(dict(bufferView=len(j['bufferViews']) - 1, componentType=number, count=len(a), type=kind)); return len(j['accessors']) - 1
        first = len(j['nodes']); at = [(x, z, -y) for _, (x, y, z) in (STEERS, LEANS)]; j['nodes'] += [dict(name=name, translation=p) for (name, _), p in zip((STEERS, LEANS), at)]; j['scenes'][0]['nodes'] += [first, first + 1]
        j.setdefault('skins', []).append(dict(joints=[first, first + 1], inverseBindMatrices=store([[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1] for x, y, z in at], '<f4', 5126, 'MAT4')))
        for node in j['nodes']:
            part = node['name'].split(' ')[-1]          # `c:1/6 HANDLEBAR` is what only some have
            if part not in ('HANDLEBAR', 'HOUSECOLOR02', 'HOUSECOLOR03') or 'mesh' not in node: continue
            P = parts[node['name']][0]; side = P[:, 1] - MID; w = (1 - np.where(side > 0, *share)) * np.interp(np.abs(side), [1.05, 2.4], [0, 1]) * (P[:, 2] > 9.6) if part != 'HOUSECOLOR03' else np.ones(len(P)); node['skin'] = len(j['skins']) - 1
            j['meshes'][node['mesh']]['primitives'][0]['attributes'].update(JOINTS_0=store(np.tile([0, 1, 0, 0], (len(P), 1)), 'u1', 5121, 'VEC4'), WEIGHTS_0=store(np.c_[1 - w, w, 0 * w, 0 * w], '<f4', 5126, 'VEC4'))
        out.extend(bytes(-len(out) % 4)); j['buffers'][0]['byteLength'] = len(out); text = json.dumps(j, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
        with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
    kit.write = write
