# What the Quad cannon and the Technical need beyond the toolbox: guns of which one sees one kind at a time and which rise against aircraft, wheels that are parts of their own and roll, and the paint of old trucks.
import copy, json, struct
import numpy as np
from vehicles import kit
from vehicles.kit import *

AHEAD = np.radians(25)                   # the place on a tyre whose shade all of it has: ahead, a little above the axle


class Vehicle(kit.Vehicle):
    """A vehicle some of whose parts are never seen together. What `on` is told belongs to a `set`, or to several, and each set is shaded, and loses the faces that nobody sees, as if the others were not there. What is in none (hull, tracks) has the shade of the first set. fires, singed: see `burn`; smoke: as singed, for what stands in a set."""
    def __init__(v, coat, ring=(0, 0)): super().__init__(coat, ring); v.painted, v.rubber, v.fires, v.singed, v.smoke = [], [], [], 0, 0; v.on('')
    def on(v, part, turns=False, lean=None, set=None, lifts=None, rolls=False, ring=None):
        """part: one name, or several that share what follows. lifts: (x, z) of the axis about which it is raised. rolls: it turns about the X of its own place. ring: the axis of this set's turret."""
        super().on(part, turns, lean); v.more = dict(sets=(set,) if isinstance(set, str) else set or (), lifts=lifts, rolls=rolls, ring=ring or v.ring)
    def add(v, sheets, paint=None, at=None, both=False, fine=1., of=None):
        """of: for each place the part it belongs to. both: what stands on the right leans with all the rest (the kit mirrors after it has leaned), and has a picture of its own where a fire has burnt one side more than the other."""
        if both and v.fires and uneven(sheets, [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at, v.fires): v.add([copy.copy(sh) for sh in sheets], paint, at, False, fine); return v.add(sheets, paint, [FLIP @ M for M in ([np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at)], False, fine)
        at = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); super().add(sheets, paint, at + [FLIP @ M for M in at if both], False, fine); p = v.pieces[-1]; names = (v.part,) if isinstance(v.part, str) else v.part; vars(p).update(v.more); coat = p.paint
        p.of, p.places = of or [k for k in names for _ in p.places], p.places * (1 if of else len(names))
        def paint_(c):
            coat(c); burn(c, v.fires, max(v.singed, v.smoke) if p.sets else v.singed); v.painted.append((p, len(c.P)))
            if p.rolls: all_round(c, p.places[0])
        p.paint = paint_

def uneven(sheets, places, fires):
    """Whether one of the fires reaches what stands at these places otherwise than what stands across from it."""
    P = np.concatenate([sh.at @ M[:3, :3].T + M[:3, 3] for sh in sheets for M in places]); near = lambda P: min(np.linalg.norm(P - V(*p), axis=1).min() - r for *p, r in fires); a, b = near(P), near(P * V(1, -1, 1)); return min(a, b) < .5 and abs(a - b) > .5

def all_round(c, M):
    """It rolls, so its shade must not roll along: each point has that of the place ahead."""
    t = AHEAD - np.arctan2(c.c, c.b); s, k = np.sin(t), np.cos(t); turn = lambda q: np.c_[q[:, 0], q[:, 1] * k - q[:, 2] * s, q[:, 1] * s + q[:, 2] * k]
    c.P, c.N = turn(c.L) @ M[:3, :3].T + M[:3, 3], unit(turn(c.LN) @ M[:3, :3].T); c.z = c.P[:, 2]

def posed(v, pieces, raised=0):
    """These alone, as a vehicle of the toolbox, with the guns raised by so many degrees."""
    one = kit.Vehicle(v.coat, next((p.ring for p in pieces if p.sets), v.ring)); one.tracks = v.tracks
    def places(p): axis = V(p.lifts[0], 0, p.lifts[1]); return [put(axis, about('y', -raised)) @ put(-axis) @ M for M in p.places]
    one.pieces = [Piece(p.part, p.turns, p.sheets, places(p) if p.lifts and raised else p.places, p.paint, p.fine) for p in pieces]; return one

Plain, plain_drop, plain_meshes, plain_extras = kit.Sky, kit.drop_hidden, kit.meshes, kit.extras
class Sky:
    """`kit.Sky` for each set. The kit asks for all painted points at once, one piece after the other."""
    def __init__(s, v): s.v, s.sets = v, list(dict.fromkeys(k for p in v.pieces for k in p.sets)) or [None]; s.skies = None
    def of(s, at, normal, turns):
        s.skies = s.skies or {k: Plain(posed(s.v, [p for p in s.v.pieces if not p.sets or k in p.sets])) for k in s.sets}; each = [(p, n) for p, n in s.v.painted if p.turns == turns]; assert sum(n for _, n in each) == len(at)
        of = np.concatenate([np.full(n, s.sets.index(p.sets[0]) if p.sets else 0) for p, n in each]); out = np.zeros(len(at))
        for i, k in enumerate(s.sets):
            on = of == i
            if on.any(): out[on] = s.skies[k].of(at[on], normal[on], turns)
        return out

def spots(pieces):
    """Of each face some spots, closer than half a unit, and where they look: (places, normals, the number of the face)."""
    items = [(sh, M) for p in pieces for sh in p.sheets for M in p.places]; T, N = (np.concatenate([(sh.at @ M[:3, :3].T + M[:3, 3] if k else sh.normal @ M[:3, :3].T)[sh.tri] for sh, M in items]) for k in (1, 0))
    parts = np.clip(np.ceil(np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1) / .4), 2, 40).astype(int); out = []
    for k in np.unique(parts): b = np.array([(i, j, k - i - j) for i in range(k + 1) for j in range(k + 1 - i)]) / k * .94 + .02; on = np.nonzero(parts == k)[0]; out.append((np.einsum('sk,tkj->tsj', b, T[on]).reshape(-1, 3), unit(np.einsum('sk,tkj->tsj', b, N[on]).reshape(-1, 3)), np.repeat(on, len(b))))
    return [np.concatenate(q) for q in zip(*out)]

def drop_hidden(v, _):
    """A face stays if one sees it in any of the states, also with the guns raised. Of a wheel that rolls all stay."""
    seen = {sh: np.full(len(sh.tri), bool(p.rolls)) for p in v.pieces for sh in p.sheets}; hull = [p for p in v.pieces if not p.sets]
    for k in dict.fromkeys(k for p in v.pieces for k in p.sets or (None,)):
        for raised in (0, 35, 75):
            test = [p for p in v.pieces if k in (p.sets or (None,)) and not p.rolls and (p.lifts or not raised)]
            if not test: continue
            sky = Plain(posed(v, hull if k is None else [p for p in v.pieces if not p.sets or k in p.sets], raised)); at, no, of = spots(posed(v, test, raised).pieces); on = np.bincount(of, sky.of(at, no, k is not None, 60, .03, .04, k is None, np.inf) > 0) > 0; i = 0
            for p in test:
                for sh in p.sheets:
                    for _ in p.places: seen[sh] |= on[i:i + len(sh.tri)]; i += len(sh.tri)
    for p in v.pieces: p.sheets = [sh for sh in p.sheets if seen[sh].any()]
    for sh, on in seen.items(): sh.tri = sh.tri[on]
    v.pieces = [p for p in v.pieces if p.sheets]

def meshes(v):
    """Each piece goes into all the parts that share it."""
    whole, v.pieces = v.pieces, [Piece(k, p.turns, p.sheets, [M for M, q in zip(p.places, p.of) if q == k], p.paint, p.fine) for p in v.pieces for k in dict.fromkeys(p.of)]; out = plain_meshes(v); v.pieces = whole; return out

def extras(v, replaces):
    """As the kit's; but it takes the tyres of a half-track, which stand in line with its tracks, for wheels in them."""
    out = plain_extras(v, replaces); near = lambda q: round(float(q), 3); x, y, wide, r = np.array(v.rubber).T
    treads = [out.pop('tread')] if 'tread' in out else out.pop('treads', []); treads.append(dict(width=near(wide[0]), apart=near(2 * y[0]), link=near(r[0] * np.pi / 12), pattern='tyre', axles=sorted(map(near, x), reverse=True)))
    return {**out, **({'tread': treads[0]} if len(treads) == 1 else {'treads': treads})}

def write(path, parts, *a):
    """As the kit's, and then smaller by a seventh: parts that share a piece lie in the file once, and places in the picture are whole numbers of 16 bits."""
    plain_write(path, parts, *a)
    with open(path, 'rb') as f: b = f.read()
    n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); rest, views, of, out = b[28 + n:], J['bufferViews'], {}, bytearray(); new = []
    def keep(data):
        if data not in of: of[data] = len(new); new.append(dict(buffer=0, byteOffset=len(out), byteLength=len(data))); out.extend(data); out.extend(bytes(-len(out) % 4))
        return of[data]
    data = lambda i: rest[views[i]['byteOffset']:views[i]['byteOffset'] + views[i]['byteLength']]
    for q in J['accessors']:
        d = data(q['bufferView'])
        if q['type'] == 'VEC2':
            uv = np.frombuffer(d, '<f4')
            if uv.min() >= 0 and uv.max() <= 1: d = np.round(uv * 65535).astype('<u2').tobytes(); q.update(componentType=5123, normalized=True)
        q['bufferView'] = keep(d)
    for q in J['images']: q['bufferView'] = keep(data(q['bufferView']))
    J['bufferViews'], J['buffers'] = new, [dict(byteLength=len(out))]; t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(t) + len(out) + 28) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
plain_write, kit.write = kit.write, write

Links = kit.links
def bars(h, v):
    """The strip of a track whose links each have one light bar across, so that one counts them from where one plays. For a vehicle with `bar` in its look: the colour of the bars."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(SIZE) + .5) / SIZE * v.look['links'], indexing='ij'); t = np.abs(x % 1 - .5) * 2; d = np.abs(y / OUTSIDE[1] - .5) * 2; out, side = y < OUTSIDE[1], y < BESIDE[1]
    bar = np.where(out, step(.56, .4, t) * step(1, .9, d), np.where(side, .5 * step(.56, .4, t), .12 * step(.56, .4, t))); k = .45 + .55 * step(.98, .8, t)
    return mix(np.array(v.look['track'])[None, None] * k[..., None], np.array(v.look['bar']), bar), np.where(out, .75 * (1 - bar), .4)
kit.links = lambda h, v: bars(h, v) if 'bar' in v.look else Links(h, v)
kit.Sky = lambda v: Sky(v) if isinstance(v, Vehicle) else Plain(v)
kit.drop_hidden = lambda v, sky: drop_hidden(v, sky) if isinstance(v, Vehicle) else plain_drop(v, sky)
kit.extras = lambda v, replaces: extras(v, replaces) if isinstance(v, Vehicle) else plain_extras(v, replaces)
kit.meshes = lambda v: meshes(v) if isinstance(v, Vehicle) else plain_meshes(v)


# ---------------------------------------------------------------- wheels
def tyres(v, at, r, wide, rim, cols=16, holes=6, skew=0):
    """Wheels with tyres, each a part of the game's that rolls about its axle and, in front, steers: {part: its middle}. rim: the colour of the dish. skew: degrees by which the first stands askew."""
    v.on(tuple(at), rolls=True); h = wide / 2; coat_ = v.painter(rim); v.rubber += [(x, y, wide, r) for x, y, _ in at.values() if y > 0]
    def skin(c):
        q = np.hypot(c.b, c.c); way = np.arctan2(c.c, c.b) / (2 * np.pi); coat_(c); front = c.a > 0
        c.lay(step(r * .15, r * .11, np.hypot(q - r * .41, ((way * holes) % 1 - .5) * 2 * np.pi / holes * q)) * front, DARK)
        c.col = c.col * (1 + .3 * band(r * .53, r * .62, q, .03) - .35 * np.exp(-((q - r * .5) / (r * .035)) ** 2) - .3 * np.exp(-((q - r * .25) / (r * .04)) ** 2))[:, None]
        rubber = np.maximum(step(r * .62, r * .645, q), 1. * ~front); c.lay(rubber, RUBBER * 1.1, .95)
        tread = step(r * .9, r * .95, q); lug = (way * 24 + np.sign(c.a) * .25 + np.abs(c.a) * .5 / h) % 1; c.col = c.col * (1 - .42 * tread * band(.0, .42, lug, .08) - .3 * tread * np.exp(-(c.a / .13) ** 2) + .22 * band(r * .7, r * .76, q, .03) * front)[:, None]; c.lies -= 1
    v.round([(-h, 0), (-h, r * .84), (-h * .66, r), (h * .66, r), (h, r * .84), (h - .05, r * .63), (h - .42, r * .5), (h - .42, r * .27), (h - .06, 0)],
            [put(p, about('z', (90 if p[1] > 0 else -90) + (skew if i == 0 else 0))) for i, p in enumerate(at.values())], skin, cols, w=0, of=list(at))


def rollers(v, at, r, wide, paint, cols=10):
    """Wheels in a track, (x, y, z) of each, on both sides: a rim, and a dish with a hub that lies a little deeper."""
    h = wide / 2; coat_ = v.painter(paint)
    def skin(c): q = np.hypot(c.b, c.c) / r; coat_(c); c.lay(step(.78, .82, q), RUBBER); c.col = c.col * (1 - .4 * np.exp(-((q - .7) / .07) ** 2) + .25 * band(.72, .8, q, .03) - .35 * np.exp(-((q - .33) / .06) ** 2))[:, None]
    v.round([(0, r), (h, r), (h - .25, r * .7), (h - .25, r * .34), (h, r * .24), (h, 0)], [put(p, LEFT) for p in at], skin, cols, w=0, both=True)
def lid(v, at, r, paint=None, high=.25, cols=10): v.round([(-.1, r), (high, r), (high + .1, r * .6), (high + .1, 0)], put(at, UP), paint, cols, w=0)


def lamp(v, at, size, state='lit', round_=True):
    """A lamp that one sees as an eye: a dark surround, a bright narrow rim, and glass with flutes and a glint, as bright as white gets, since the kit darkens what looks ahead. at: its middle, X out of it. size: half its width and height. state: `lit`, or `dead`, with cracks and smoke."""
    (w, h), lit = size, state == 'lit'
    def skin(c):
        d = 1 - np.hypot(c.b / w, c.c / h) if round_ else np.minimum(1 - np.abs(c.b) / w, 1 - np.abs(c.c) / h); d = d * min(w, h); front = c.a > .03; c.lay(c.all, DARK * .7, .6); c.lay(front * band(.13, .25, d, .04), rgb(196, 196, 190) * (1.9 if lit else .9), .3)
        glass = front * step(.24, .3, d); flutes = 1 - .16 * step(.5, .9, np.abs(c.b / .17 % 1 - .5) * 2); up = c.c / h
        c.lay(glass, (V(1.75, 1.7, 1.55) * ((.62 + .38 * step(-.7, .5, up)) * flutes)[:, None]) if lit else rgb(64, 68, 66) * 1.1, .15 if lit else .9)
        if lit: c.lay(glass * step(.42, .2, np.hypot(c.b / w + .25, up - .3)), V(3, 3, 3), .1)
        else: star(c, glass, c.b + .3 * w, c.c - .15 * h, h * .95, 5)
        c.bare = c.all * 1.; c.lies -= 1; c.team[:] = 0
    if round_: v.round([(-.4, w), (.12, w), (.18, w * .7), (.2, 0)], at, skin, 12, w=0, fine=1.5)
    else: v.box((-.4, .16), (-w, w), (-h, h), skin, w=0, at=[at], fine=1.5)

def bent(sheets, x, turn):
    """A round body whose end beyond x, along its own axis, is bent."""
    for sh in sheets: on = sh.at[:, 0] > x + .01; sh.at, sh.normal = sh.at.copy(), np.array(sh.normal); sh.at[on] = (sh.at[on] - V(x, 0, 0)) @ turn.T + V(x, 0, 0); sh.normal[on] = sh.normal[on] @ turn.T
    return sheets


# ---------------------------------------------------------------- paint
def rounded(a, b, at, r=.3):
    """How far a place lies outside of a field with round corners, at = (a from, a to, b from, b to)."""
    p, q = np.abs(a - (at[0] + at[1]) / 2) - (at[1] - at[0]) / 2 + r, np.abs(b - (at[2] + at[3]) / 2) - (at[3] - at[2]) / 2 + r; return np.hypot(np.maximum(p, 0), np.maximum(q, 0)) + np.minimum(np.maximum(p, q), 0) - r
def seam(c, on, d, w=.07, k=.42): c.col = c.col * (1 - k * on * np.exp(-(d / w) ** 2))[:, None]
def pane(c, on, d, high, glass=GLASS):
    """Glass where d is below 0, in a rubber frame; `high` from 0 to 1 up the pane: the sky lies in its upper part."""
    c.lay(on * band(-.06, .14, d, .04) * .7, DARK); c.lay(on * step(.0, -.08, d), mix(glass * .6, glass * 1.3, step(.1, 1.1, high)), .15); c.lies -= on * step(.1, 0, d)
def star(c, on, a, b, r, seed=0):
    """A bullet has gone through the pane where a and b are 0: a small black hole in a chipped pale ring, and round it a few cracks as thin as hair, each of its own length and with a bend of its own, one of them long. With thick short rays all round it is a daisy."""
    q, t = np.hypot(a, b), np.arctan2(b, a); g = np.random.default_rng(seed * 7 + int(r * 100)); n = g.integers(4, 7); ways = (np.arange(n) + g.uniform(-.38, .38, n)) * 2 * np.pi / n + g.uniform(0, 6); long = r * g.uniform(.9, 1.8, n); long[0] = r * g.uniform(2.6, 3.8)
    for w, l, k in zip(ways, long, g.uniform(-.5, .5, n)): far, off = q * np.cos(t - w), q * np.sin(t - w); c.lay(on * step(.075, .03, np.abs(off - k * np.maximum(far - l * .4, 0))) * (far > 0) * step(l, l * .6, far) * .9, rgb(206, 212, 210), .9)
    chip = q / r * (1 + 1.5 * (cloud(np.c_[a, b, a * 0 + seed] / r, 1.5, 9 + seed, 2) - .5)); c.lay(on * step(.66, .44, chip) * .95, rgb(214, 220, 218), .9); c.lay(on * step(.24, .15, np.hypot(a - .06 * r, b + .05 * r) / r), DARK * .2, .9)
def smashed(c, on, d, a, b, deep=.3, seed=3):
    """The pane is gone: a black hole, and round it in the frame what is left of the glass, in long and short teeth with bright edges. d: how far a place is outside of the pane; a and b: the place on it from its middle, in parts of its half width and height."""
    g = np.random.default_rng(seed); n = 46; at = np.sort(g.uniform(-np.pi, np.pi, n)); teeth = np.where(np.arange(n) % 2, g.uniform(.35, 1, n) ** 2 * 1.7, g.uniform(.02, .3, n)) * deep; k = d + np.interp(np.arctan2(b, a), at, teeth, period=2 * np.pi)
    c.lay(on * step(.0, -.07, k), V(0, 0, 0), 1); c.lay(on * step(-.02, .03, k) * step(.0, -.08, d) * .5, rgb(112, 126, 128), .2); c.lay(on * band(-.02, .05, k, .03) * step(.0, -.08, d) * .7, rgb(168, 182, 182), .2); c.lies -= on * step(.1, 0, d)
def grooves(c, across, wide, pale, deep, broad=.3):
    """A floor of sheet iron pressed into ribs: pale and round on top, a dark groove between each two, `broad` of the way."""
    t = np.abs(across / wide % 1 - .5) * 2; c.lay(c.all, pale); c.col = c.col * ((1 - deep * step(1 - 1.5 * broad, 1 - .5 * broad, t)) * (1 + .12 * step(.5, .1, t)) * (.86 + .24 * cloud(c.P * V(.3, 1, 1), .5, 9, 3)))[:, None]; c.lay(.35 * step(.6, .76, cloud(c.P * V(.5, 1, 1), .4, 23, 2)), RUST)
def aged(base, light, dark, much=.5, seed=11, size=.3, rust=RUST):
    """Old paint. What is seen from where one plays is wider than a unit: bleached fields, brown stains, more of them low down, and edges rubbed pale."""
    paint = coat(base, light, dark)
    def old(c):
        paint(c); low = step(6, 2, c.z); c.lay(.5 * step(.44, .60, cloud(c.P * V(.8, 1, 1), .36, seed + 50, 2)), light * 1.04); c.lay(much * step(.50, .66, cloud(c.P * V(.7, 1, 1), .42, seed + 20, 3) + .09 * low), mix(c.col, rust * .85, .8))
        c.lay(.5 * np.exp(-(c.edge / .5) ** 2) * step(.38, .58, cloud(c.P, .6, seed, 2)), light * 1.1)
    return old
def welded(wall, top, joint, seed=3, wide=5.5):
    """A thing welded together at home out of sheets of steel: each of its own tone, dark seams between them with a bright bead, dirt that has run down, rust, edges hard and chipped. Walls dark, and pale what looks up. joint: how high the long seam lies."""
    tones = np.random.default_rng(seed).uniform(.84, 1.16, 64)
    def paint(c):
        up = step(.66, .84, c.N[:, 2]); way = np.where(np.abs(c.N[:, 0]) > .6, c.y + wide / 2, c.x); row = np.floor((c.z - joint) / 9) * (1 - up); t = way / wide; n = np.floor(t); off = np.where(row < 0, 9, np.minimum(t - n, 1 - t + n) * wide)          # below the long seam one sheet, or it looks like masonry
        c.lay(c.all, mix(np.broadcast_to(wall, c.col.shape), top, up)); c.col = c.col * tones[((n * 7 + row * 13) % 64).astype(int)][:, None]
        c.lay(.45 * up * step(.5, .72, cloud(c.P * V(.7, 1, 1), .45, seed + 3, 3)), mix(top, rgb(112, 96, 78), .6)); c.lay(.45 * (1 - up) * step(.45, .7, cloud(c.P * V(1, 1, .14), .9, seed + 2, 3)), wall * .45); c.lay(.5 * (1 - up) * step(.56, .7, cloud(c.P * V(1, 1, .4), .55, seed + 4, 3)), rgb(128, 82, 54))
        for d in (np.where(up > .5, 9, np.abs(c.z - joint)), off): c.col = c.col * (1 - .5 * np.exp(-(d / .08) ** 2) + .12 * np.exp(-((d - .2) / .08) ** 2))[:, None]
        c.lay(.45 * np.exp(-(c.edge / .11) ** 2) * step(.47, .62, cloud(c.P, .8, seed, 2)), top)
    return paint
def burn(c, fires, singed=0):
    """What a fire leaves, in place of the kit's `soot`: soft black at a few places with a source, through which one still sees what is painted below, drawn out along the vehicle and up its walls, and a breath of brown round it. All the rest keeps its paint, or it looks like camouflage. singed: how much thin smoke lies over that. The army's colour stays clean, so that one sees whose it is, and so does what `c.spared` names. fires: (x, y, z, radius)."""
    if not fires: return
    on = (1 - c.team) * (1 - getattr(c, 'spared', 0)); wall = step(.75, .5, np.abs(c.N[:, 2])); near = np.max([1 - np.sqrt(((c.x - x) * .8) ** 2 + (c.y - y) ** 2 + ((c.z - z) * np.where(c.z > z, .6, 1)) ** 2) / r for x, y, z, r in fires], 0)
    k = near + .9 * (np.where(wall > .5, cloud(c.P * V(1, 1, .3), .55, 62, 3), cloud(c.P * V(.6, 1, 1), .42, 61, 3)) - .5); thin = step(-.1, .5, k); black = step(.18, .62, k)
    c.col = np.minimum(c.col, mix(c.col, rgb(122, 78, 44), .4 * on * band(-.12, .22, k, .12))); c.col = c.col * (1 - on * (.55 * thin + singed * step(.35, .8, cloud(c.P * V(.5, 1, .6), .22, 77, 2))))[:, None]; c.col = mix(c.col, rgb(22, 20, 18), .86 * on * black); c.bare = np.maximum(c.bare, .7 * on * black)
def shots(c, places, r=.34):
    """Where bullets have gone through sheet iron: torn holes of unlike sizes, with bright bent metal at one side only, since a whole bright ring is an eye or a washer. places: in the shape's own space, near the sheet they have hit."""
    for i, p in enumerate(places):
        t = c.L - V(*p); deep = (t * c.LN).sum(1); t = t - c.LN * deep[:, None]; size = r * (.7 + .8 * (i * .618 % 1)); d = np.linalg.norm(t, axis=1) / size * (1 + 1.1 * (cloud(c.P, 2, 31 + i, 2) - .5)) + 9 * (np.abs(deep) > .75); way = unit(V(np.cos(i * 2.4), np.cos(i * 2.4), np.sin(i * 2.4)))
        c.lay(step(1.6, 1.05, d) * step(-.1, .6, t @ way / size) * .9, rgb(190, 184, 170) * 1.25); c.lay(step(1, .7, d), DARK * .3); c.bare = np.maximum(c.bare, step(1.5, 1, d))
def relief(c, high, deep=1.):
    """Light and shade of something low that is pressed into a plate one sees from above. high: f(a, b) -> how high, on the plate. The light falls from ahead on the left, as the game's does on a vehicle that drives to where one looks from."""
    c.col = c.col * np.clip(1 - deep * (high(c.a + .12, c.b + .08) - high(c.a - .12, c.b - .08)) / .29, .5, 1.5)[:, None]
def roof(x0, x1, half, strip=0, ribs=(), dents=(), seed=1):
    """The roof of a cab in the army's colour, the first thing that one sees from above: a sheet of iron and no lid of plastic. Bright ahead, darker towards the back and the sides, faint streaks across it, ribs and dents, and along its edge the paint is rubbed off and dust lies. x0, x1, half: where it ends behind and ahead, and half its width. strip: how wide the bare metal is over the windscreen. ribs: where they lie, along the vehicle. dents: (x, y, radius)."""
    def paint(c):
        army(c); up = step(.7, .9, c.LN[:, 2]); t = np.clip((c.a - x0) / (x1 - x0), 0, 1); rim = np.min([c.a - x0, x1 - c.a, half - np.abs(c.b)], 0)
        c.col = c.col * (1 - .1 * (1 - up) + up * ((.70 + .44 * t ** .8) * (1 - .26 * np.exp(-np.maximum(rim, 0) / .55)) - 1))[:, None]
        c.col = c.col * (1 + up * (.20 * (cloud(c.L * V(3.2, .16, 1), .8, seed, 2) - .5) + .22 * (cloud(c.L * V(.7, .5, 1), .5, seed + 7, 2) - .5)))[:, None]
        relief(c, lambda a, b: sum([.13 * np.exp(-((b - y) / .2) ** 2) * step(x0 + .5, x0 + 1, a) * step(x1 - .5, x1 - 1, a) for y in ribs] + [-.24 * np.exp(-((a - x) ** 2 + (b - y) ** 2) / r ** 2) for x, y, r in dents] + [0 * a]), up)
        c.lay(up * .34 * np.exp(-np.maximum(rim, 0) / .5) * step(.48, .66, cloud(c.P, .55, seed + 3, 2)), rgb(150, 134, 104)); c.lay(step(.34, .14, rim) * step(.56, .68, cloud(c.P, .5, seed + 5, 2)) * .6, rgb(160, 152, 138))          # as wide as a point of the screen, or it glitters
        if strip: on = step(x1 - strip - .05, x1 - strip + .05, c.a); c.lay(on, TIN_ * 1.45, .45); c.lay(on * step(.52, .68, cloud(c.P, .7, seed + 9, 2)) * .5, RUST); c.col = c.col * (1 - .5 * up * np.exp(-((c.a - x1 + strip + .07) / .07) ** 2))[:, None]
        c.bare = c.all * .85
    return paint
TIN_ = rgb(158, 154, 146)
def tread_plate(c, a, b, size, pale, dark):
    """Sheet iron with short raised bars, each across the next, against slipping."""
    i, j = np.floor(a / size), np.floor(b / size); p, q = a / size - i - .5, b / size - j - .5; s = np.where((i + j) % 2, 1, -1); far, off = (p + s * q) * .707, (p - s * q) * .707
    c.lay(c.all, dark); c.lay(step(.22, .12, np.abs(off)) * step(.44, .32, np.abs(far)), pale); c.col = c.col * (.8 + .4 * cloud(c.P, .5, 14, 2))[:, None]
def brushed(a, b, strokes, wide, seed=5):
    """How much paint a broad brush has left along these strokes, each a list of points (a, b): uneven in width, its hairs seen where it ran dry, and worn since. 0 to 1."""
    P = np.c_[a, b, a * 0]; a, b = a + .3 * (cloud(P, .8, seed, 2) - .5), b + .3 * (cloud(P, .8, seed + 1, 2) - .5); q, on = np.c_[a, b], np.zeros(len(a)); g = np.random.default_rng(seed)
    for line in strokes:
        long = sum(math.dist(p, r) for p, r in zip(line, line[1:])); way, full = 0, g.uniform(.85, 1.15)
        for p, r in zip(line, line[1:]):
            d = V(*r) - V(*p); n = np.linalg.norm(d); t = np.clip((q - V(*p)) @ d / n ** 2, 0, 1); far = way + t * n; e = q - V(*p); off = np.linalg.norm(e - t[:, None] * d, axis=1); side = (e[:, 1] * d[0] - e[:, 0] * d[1]) / n; way += n
            dry = step(.35, 1, far / long) * .6; hair = cloud(np.c_[side * 7, far * .5, side * 0 + full * 9], .9, seed + 3, 2); on = np.maximum(on, step(wide * full * 1.08, wide * full * .8, off) * (1 - dry * step(.42, .6, hair)))
    return on * (1 - .75 * step(.56, .68, cloud(P, 1.1, seed + 8, 3)))
def torn(c, line, out, wide=.24):
    """Where a sheet is torn off: along `line`, its points (a, b) in the sheet's own space (`c.u`, `c.v`), the paint is off and the iron bright, and no soot hides that. out: the axis that goes through the sheet; what the tear has laid open between its two faces is black, or it is a slab of stone."""
    q = np.c_[c.u, c.v]; off = np.min([np.linalg.norm(q - V(*p) - np.clip((q - V(*p)) @ (V(*r) - V(*p)) / math.dist(p, r) ** 2, 0, 1)[:, None] * (V(*r) - V(*p)), axis=1) for p, r in zip(line, line[1:])], 0)
    flat = step(.4, .7, np.abs(c.LN[:, out])); near = step(wide, wide * .5, off + .12 * (cloud(c.P, 1.5, 6, 2) - .5)); c.lay(near * (1 - flat), DARK * .5, .95); on = near * flat; c.lay(on, rgb(176, 168, 152) * 1.15, .6); c.spared = np.maximum(getattr(c, 'spared', 0), .8 * on); c.bare = np.maximum(c.bare, on)
def gash(c, on, a, b, p, r, wide):
    """A scar that a splinter has cut from p to r on a plate, (a, b) on it: longer than wide, ragged and black, with bare iron here and there on the one lip that the light falls on. A smooth one is an eye."""
    p, r = V(*p), V(*r); d = r - p; n = np.linalg.norm(d); q = np.c_[a, b] - p; t = q @ d / n ** 2; off = (q[:, 1] * d[0] - q[:, 0] * d[1]) / n; line = lambda k, size: cloud(np.c_[t * n, off * .35, off * 0 + k], size, k, 2) - .5
    off = off - .5 * wide * line(5, .5); w = wide * np.clip(np.minimum(t + .04, 1.04 - t) * 5, 0, 1) * (.75 + 1.9 * np.where(off > 0, line(8, 1.9), line(11, 1.9))) + 1e-3
    far = np.abs(off) / np.maximum(w, 1e-3); lip = on * step(.0, .12, off) * step(1.9, 1.2, far) * step(-.05, .12, line(14, 1.2)) * (w > .05); c.lay(lip * .8, rgb(178, 172, 158) * 1.1); hole = on * step(1.1, .8, far) * (w > .05); c.lay(hole, DARK * .25, .95); c.spared = np.maximum(getattr(c, 'spared', 0), np.maximum(lip, hole))
def charred(c, places):
    """Holes that a fire has eaten into sheet iron, over edges and corners too: ragged, black, brown round it. places: (x, y, z, radius) in the shape's own space."""
    for i, (*p, r) in enumerate(places): d = np.linalg.norm(c.L - V(*p), axis=1) / r * (1 + 1.7 * (cloud(c.L / r, 1, 61 + i, 3) - .5)); c.lay(step(1.5, 1, d) * .75, rgb(96, 66, 40)); c.lay(step(1.08, .92, d), DARK * .25, .95)
def planks(c, across, wide, wood, seed=5, gone=()):
    """Boards, each of its own tone, with dark gaps between them. across: the way over them. gone: (number of a board, from x, to x), where it is broken out."""
    n = np.floor(across / wide); t = across / wide - n; tone = np.random.default_rng(seed).uniform(.86, 1.14, 64)[(n.astype(int) + 32) % 64]
    c.lay(c.all, wood); c.col = c.col * (tone * (.93 + .14 * cloud(c.P * V(.25, 1.5, 1), .8, seed, 2)) * (1 - .55 * np.exp(-(np.minimum(t, 1 - t) * wide / .1) ** 2)))[:, None]; c.rough = c.all * .95
    for i, a, b in gone: k = (n == i) * step(.1, -.1, rounded(c.x + .5 * np.sin(across * 9), t * wide, (a, b, .06, wide - .06), .05)); c.lay(k, DARK * .8); c.lies -= k
