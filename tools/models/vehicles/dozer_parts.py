# What the dozers and the supply truck have in common, for whoever wants it too: a machine with parts that the game swings about or rolls, large tyres with lugs, glass, stripes of warning, slots, a pipe with a mouth.
import copy, json, struct
from vehicles import kit
from vehicles.kit import *
from vehicles.battlemaster_parts import BARE, CHAR, Hit, bent
from vehicles.crusader_parts import STAIN, hinged, rivets, star, worn
from vehicles.gattling_parts import joint, red_star, shot

YELLOW, AHEAD = rgb(244, 212, 34), np.radians(25)                        # AHEAD: the place on a tyre whose shade all of it has
LEAF = '.001'                                                            # behind the name of a part: what of it has two sides, in a material of its own
STACKED = rgb(168, 168, 164)                                             # steel of a pipe


class Machine(Hit):
    """A `Hit` that works. poses: the other ways in which the game holds what it moves, {part: matrix} each, so that no face is taken away that one sees then. shots: (x, y, z, radius) of holes, each torn another way (`shot`), in place of `holes`. loads: the parts that the game hides and shows, such as what lies on a bed: they lay no shade on the rest, and take no face of it away. Where a fire or a hole lies on one side only, both sides have a picture of their own. A paint may leave `c.after`, a function of nothing, for what it lays over fire and holes."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.poses, v.shots, v.loads, v.painted = [], [], (), []
    def add(v, sheets, paint=None, at=None, both=False, fine=1., of=None):
        """of: for each place the part it belongs to, for what rolls: then all of it has one shade all round, which does not go round with it."""
        places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at)
        if both and v.reached(sheets, places): v.add([copy.copy(sh) for sh in sheets], paint, places, False, fine); return v.add(sheets, paint, [FLIP @ M for M in places], False, fine)
        super().add(sheets, paint, places, both, fine); p = v.pieces[-1]; p.of = of; burnt, shots = p.paint, v.shots; p.paint = lambda c: (burnt(c), shot(c, shots), getattr(c, 'after', lambda: 0)(), v.painted.append((p, len(c.P))))
        if of: coat = p.paint; p.paint = lambda c: (coat(c), all_round(c, p.places[0]))
    def leaf(v, corners, paint, at=None, **k):
        """A thin plate of four corners that one sees from both sides, such as a mirror. A plate with a back of its own stands in the shadow of that back whenever the sun is behind it, and white paint is grey there; this one has no back, and throws none on itself."""
        P = np.array(corners, float).reshape(2, 2, 3); n = unit(np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0])); part, v.part = v.part, v.part + LEAF; v.add([grid(P, np.broadcast_to(n, P.shape))], paint, at, **k); v.part = part
    def reached(v, sheets, places):
        P = np.concatenate([(sh.at @ M[:3, :3].T + M[:3, 3]) * (1, s, 1) for sh in sheets for M in places for s in (1, -1)]); lo, hi = P.min(0) - 1, P.max(0) + 1
        return any(((V(x, y, z) + unit(V(*way)) * t > lo - r) & (V(x, y, z) + unit(V(*way)) * t < hi + r)).all() for x, y, z, r, way, long in v.hits + [(*h, (0, 0, 1), 0) for h in v.shots] for t in np.linspace(0, r * long, 4))

def all_round(c, M):
    """It rolls, so its shade must not roll along: each point has that of the place ahead."""
    t = AHEAD - np.arctan2(c.c, -c.b); s, k = np.sin(t), np.cos(t); turn = lambda q: np.c_[q[:, 0], q[:, 1] * k + q[:, 2] * s, q[:, 2] * k - q[:, 1] * s]
    c.P, c.N = turn(c.L) @ M[:3, :3].T + M[:3, 3], unit(turn(c.LN) @ M[:3, :3].T); c.z = c.P[:, 2]

plain_drop, plain_meshes, Plain = kit.drop_hidden, kit.meshes, kit.Sky
class Sky:
    """`kit.Sky`, in which the load is seen by nothing but the load. The kit asks for all painted points at once, one piece after the other."""
    def __init__(s, v): s.v, whole = v, v.pieces; s.full = Plain(v); v.pieces = [p for p in whole if p.part not in v.loads]; s.bare = Plain(v); v.pieces = whole
    def of(s, at, normal, turns):
        load = np.concatenate([np.full(n, p.part in s.v.loads) for p, n in s.v.painted]); out = np.zeros(len(at)); assert len(load) == len(at)
        for on, sky in ((load, s.full), (~load, s.bare)):
            if on.any(): out[on] = sky.of(at[on], normal[on], turns)
        return out
def drop_hidden(v, _):
    """A face stays if one sees it in any of the poses. Of what rolls all stay."""
    whole, of = v.pieces, {p: (p.places, p.sheets) for p in v.pieces}; tris = {sh: sh.tri for p in whole for sh in p.sheets}; kept = {sh: np.zeros(len(t), bool) for sh, t in tris.items()}
    for pose in [{}] + v.poses + [{k: put((0, 0, -999)) for k in v.loads}] * bool(v.loads):
        for p in whole: p.sheets = of[p][1]; p.places = [pose[p.part] @ M for M in of[p][0]] if p.part in pose else of[p][0]
        for sh, t in tris.items(): sh.tri = t
        v.pieces = whole; sky = Plain(v); v.pieces = [p for p in whole if not p.of]; plain_drop(v, sky)
        for p in v.pieces:
            for sh in p.sheets: left = set(map(tuple, sh.tri)); kept[sh] |= [tuple(t) in left for t in tris[sh]]
    for p in whole:
        p.places = of[p][0]; p.sheets = of[p][1]
        for sh in p.sheets: sh.tri = tris[sh] if p.of else tris[sh][kept[sh]]
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    v.pieces = [p for p in whole if p.sheets]
def meshes(v):
    """What rolls goes into the parts it belongs to."""
    whole, v.pieces = v.pieces, [Piece(k, p.turns, p.sheets, [M for M, q in zip(p.places, p.of or [k] * len(p.places)) if q == k], p.paint, p.fine) for p in v.pieces for k in dict.fromkeys(p.of or [p.part])]; out = plain_meshes(v); v.pieces = whole; return out
kit.drop_hidden = lambda v, sky: drop_hidden(v, sky) if isinstance(v, Machine) else plain_drop(v, sky)
kit.Sky = lambda v: Sky(v) if isinstance(v, Machine) and v.loads else Plain(v)
kit.meshes = lambda v: meshes(v) if isinstance(v, Machine) else plain_meshes(v)

def cleats(h, v):
    """The strip of a track with narrow bars of dark worn metal, of which only a raised edge shines, each at another length, and black gaps wider than they are. In place of `kit.links` for a vehicle with `steel` in its look, the colours of bar, edge and gap."""
    y, turn = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE, indexing='ij'); out, side = y < kit.OUTSIDE[1], y < kit.BESIDE[1]; x = turn * v.look['links'] % 1; across = y / kit.OUTSIDE[1]; bar, edge, gap = (np.array(q)[None, None] for q in v.look['steel'])
    wear = cloud(np.stack([3 * np.cos(turn * 2 * np.pi), 3 * np.sin(turn * 2 * np.pi), across * 4], -1).reshape(-1, 3), 1, 3, 2).reshape(x.shape)
    on = band(.27, .71, x, .06) * band(.05, .95, across, .05); bolt = np.maximum(*(step(.3, .16, np.hypot((x - .42) * 1.5, (across - q) * 3.5)) for q in (.25, .75))); col = mix(np.broadcast_to(gap, (*x.shape, 3)), bar, on * (1 - .3 * bolt)) * (.82 + .36 * wear)[..., None]
    col = mix(col, edge, np.exp(-((x - .63) / .055) ** 2) * on * (.35 + .6 * band(.2, .8, across, .12) * step(.3, .55, wear)))
    return np.where(out[..., None], col, mix(np.broadcast_to(gap, col.shape), bar, np.where(side, .6 * band(.3, .7, x, .08), .15 * band(.3, .7, x, .08)))), np.where(out, .6 * (1 - on), .4)
plain_links = kit.links
kit.links = lambda h, v: cleats(h, v) if 'steel' in v.look else plain_links(h, v)

def write(path, *a):
    """As the kit's, and then smaller by a tenth: places in the picture as whole numbers of 16 bits, but for the tracks. What is a `leaf` gets a material with two sides."""
    plain_write(path, *a)
    with open(path, 'rb') as f: b = f.read()
    n = struct.unpack('<I', b[12:16])[0]; J, rest, out = json.loads(b[20:20 + n]), b[28 + n:], bytearray(); flat = {q['bufferView']: q for q in J['accessors'] if q['type'] == 'VEC2'}
    for i, w in enumerate(J['bufferViews']):
        d = rest[w['byteOffset']:w['byteOffset'] + w['byteLength']]
        if i in flat:
            uv = np.frombuffer(d, '<f4')
            if uv.min() >= 0 and uv.max() <= 1: d = np.round(uv * 65535).astype('<u2').tobytes(); flat[i].update(componentType=5123, normalized=True)          # a track's picture goes on past 1
        w.update(byteOffset=len(out), byteLength=len(d)); out.extend(d); out.extend(bytes(-len(out) % 4))
    leaves = [m for m in J['meshes'] if m['name'].endswith(LEAF)]
    if leaves:
        J['materials'].append({**J['materials'][0], 'doubleSided': True})
        for m in leaves: m['primitives'][0]['material'] = 1
    J['buffers'] = [dict(byteLength=len(out))]; t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(t) + len(out) + 28) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
plain_write, kit.write = kit.write, write


# ---------------------------------------------------------------- wheels
def tyres(v, at, r, wide, dish, lugs=12, high=.32, deep=.5, cols=16, pale=rgb(176, 160, 122), rim=.56, skew={}, twin=0.):
    """Large tyres whose lugs stand off in a V that points ahead, each a part of its own which the game rolls: {part: its middle}. dish: the paint of the wheel. skew: {part: degrees}, for those that a hit has bent. twin: two tyres side by side on each, with a gap of so much."""
    v.on(next(iter(at))); w = (wide - twin) / 2 if twin else wide; h, base = w / 2, r - high; coat_ = v.painter(dish); v.tyres += [(x, abs(y), wide, r) for x, y, _ in at.values() if y > 0]
    M = [(FLIP if y < 0 else np.eye(4)) @ put((x, abs(y), z), turned(('z', 90 + skew.get(k, 0)))) for k, (x, y, z) in at.items()]; names = list(at); shifts = (h + twin / 2, -h - twin / 2) if twin else (0,)
    def skin(c):
        q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); out = c.a > 0; coat_(c)
        c.col = c.col * (1 - .6 * np.exp(-((q - r * rim * .9) / (r * .035)) ** 2) + .4 * band(r * rim * .94, r * rim * 1.02, q, .03) - .45 * np.exp(-((q - r * .25) / (r * .035)) ** 2))[:, None]
        bolt = np.hypot(q - r * .36, ((turn * 8 / 2 / np.pi) % 1 - .5) * 2 * np.pi / 8 * q); c.lay(step(r * .055, r * .03, bolt) * out, DARK)
        c.lay(np.maximum(step(r * rim * 1.01, r * rim * 1.04, q), 1. * ~out), RUBBER * .95, .95); c.col = c.col * (1 + .45 * band(r * .74, r * .79, q, .04) * out)[:, None]; c.lies -= 1
    dish_ = [(h * .96, r * rim), (h * .96 - deep, r * rim * .88), (h * .96 - deep, r * .26), (h * .96 - deep * .35, r * .2), (h * .96 - deep * .35, 0)]
    body = [(-h, 0), (-h, r * .8), (-h * .74, base), (h * .74, base), (h, r * .8)]
    v.add(lathe(body + dish_, cols, 0), skin, [m @ put((s, 0, 0)) for m in M for s in shifts[:1]], of=names)
    def inner(c): bars = band(.2, .8, np.arctan2(c.b, c.c) * lugs / 2 / np.pi % 1, .1) * step(base - .15, base, np.hypot(c.b, c.c)); c.lay(c.all, RUBBER * .6, .95); c.lay(bars, pale * .8, .95); c.lies -= 1
    if twin: v.add(lathe([(-h, 0), (-h, r * .8), (-h * .74, base), (h * .74, base), (h, r * .8), (h, 0)], cols - 2, 0), inner, [m @ put((shifts[1], 0, 0)) for m in M], of=names, fine=.4)
    t, lean = np.pi / lugs * .5, np.pi / lugs * .8
    def lug(s):                                                          # one net of few corners, round along its edges, and it ends in the wall of the tyre
        rows, normal = [], []
        for a, top, low, turn, out in ((.06 * h, r, base - .1, 0, -.4), (.72 * h, r, base - .1, lean, .3), (h * 1.02, r * .86, r * .78, lean * 1.25, 1.1), (h * .99, r * .775, r * .765, lean * 1.3, 2)):
            w_ = [(turn + k * t, k, q, up_) for k, q, up_ in ((-1, low, .25), (-1, top, 1.5), (1, top, 1.5), (1, low, .25))]; rows.append([(s * a, q * np.sin(w_), q * np.cos(w_)) for w_, k, q, up_ in w_]); normal.append([(s * out, up_ * np.sin(w_) + k * np.cos(w_), up_ * np.cos(w_) - k * np.sin(w_)) for w_, k, q, up_ in w_])
        out = grid(np.array(rows), unit(np.array(normal))); a, b, c = out.at[out.tri].transpose(1, 0, 2); out.tri = out.tri[(np.cross(b - a, c - a) * out.normal[out.tri[:, 0]]).sum(1) > 0]; return [out]          # without the sliver at its foot that looks inwards, a tenth of a unit long
    def rubber(c): q = np.hypot(c.b, c.c); c.lay(c.all, RUBBER * .55, .95); c.lay(step(base + high * .45, base + high * .8, q + .5 * high * (np.abs(c.a) > .74 * h)), pale * (.86 + .28 * cloud(c.P, .9, 4, 2))[:, None], .95); c.lies -= 1
    for s, half in ((1, 0), (-1, np.pi / lugs)):
        v.add(lug(s), rubber, [m @ put((shifts[0], 0, 0), about('x', -np.degrees(half + 2 * np.pi / lugs * i))) for m in M for i in range(lugs)], of=[k for k in names for _ in range(lugs)], fine=.55)


def arch(outer, inner, y, w=.06):
    """A mudguard: a strip of sheet round two arcs of equally many points (x, z), from y[0] to y[1], where one sees it. `bent` cannot do it: its side is one outline with inward corners, which the kit's `face` closes over the wheel."""
    o, i = (np.array(q, float) for q in (outer, inner)); d = unit(np.gradient(o, axis=0)); n = np.c_[-d[:, 1], d[:, 0]]; n = n * np.sign(((o - i) * n).sum()); at = lambda p, y: np.c_[p[:, 0], np.full(len(p), y), p[:, 1]]; side = np.broadcast_to(V(0, 1., 0), (len(o), 3))
    return [grid(np.stack([at(o, y[0]), at(o, y[1] - w), at(o - n * w, y[1]), at(i, y[1]), at(i, y[1]), at(i, y[0])], 1), np.stack([at(n, 0), at(n, 0), side, side, at(-n, 0), at(-n, 0)], 1), ((), (1,)))]
def skyward(sheets, k, up=V(0, 0, 1)):
    """Faces that look up to the sky by so much, 0 to 1, whichever way they stand: lamps and mirrors, so that they are about as bright from every side. up: the sky in the space of the shape. It does not help where a real shadow lies: a white pane under a roof that reaches over stays grey."""
    for sh in sheets: sh.normal = unit(sh.normal * (1 - k) + up * k)
    return sheets
def glow(v, at, r, state='lit', k=.75):
    """The round glass of a lamp at these places, its X out of it, in a dark rim. What looks away from the sun would be grey, so its faces look up to the sky more than they do. state: `lit` or `dead`."""
    def skin(c):
        q = np.hypot(c.b, c.c) / r; c.lay(c.all, DARK * .5); c.lay(step(.9, .78, q), V(3, 3, 2.9) if state == 'lit' else GLASS * .6); c.bare = c.all; c.lies -= 1; c.rough[:] = .5 if state == 'lit' else .95
        if state != 'lit': c.lay(step(.07, .03, np.abs(np.sin(np.arctan2(c.b, c.c) * 2.5 + .6)) * q) * step(.85, .7, q), rgb(200, 206, 204))
    for M in at:
        v.add(skyward(lathe([(-.05, r), (.08, r), (.12, r * .8), (.14, 0)], 12, 0), k, M[:3, :3].T @ V(0, 0, 1)), skin, M, fine=1.5)


# ---------------------------------------------------------------- paint
def rounded(a, b, at, r=.25):
    """How far a place lies outside of a field with round corners, at = (a from, a to, b from, b to)."""
    p, q = np.abs(a - (at[0] + at[1]) / 2) - (at[1] - at[0]) / 2 + r, np.abs(b - (at[2] + at[3]) / 2) - (at[3] - at[2]) / 2 + r; return np.hypot(np.maximum(p, 0), np.maximum(q, 0)) + np.minimum(np.maximum(p, q), 0) - r
def striped(c, on, way, wide=1.1, light=1., spared=.75):
    """Stripes of warning, `wide` across each, at 45 degrees if `way` is the sum of the two ways over the plate. light: how much brighter they are painted, for what stands upright, where the kit lays shade."""
    c.lay(on, YELLOW * light); c.lay(on * band(.25, .75, way / (2.828 * wide) % 1, .04), DARK * .7); c.spared = np.maximum(getattr(c, 'spared', 0), spared * on)
def slots(c, on, u, w, at, n, share=.55, light=.35):
    """n black slots side by side along u in the field at = (u from, to, w from, to), each with a light edge where the sky falls on it."""
    pitch = (at[1] - at[0]) / n; t = (u - at[0]) / pitch; k = t % 1 - .5; inside = on * (t > 0) * (t < n); d = rounded(k * pitch, w, (-share * pitch / 2, share * pitch / 2, at[2], at[3]), .12)
    c.col = c.col * (1 + light * inside * band(.0, .16, d, .05))[:, None]; c.lay(inside * step(.05, -.05, d), DARK * .35); c.lies -= inside * step(.1, 0, d)
def scored(c, on, u, w, low, high, n=40, seed=91, wide=(.05, .1), lean=.12, light=.6, deep=.45):
    """Sharp scratches on bare metal, as stones draw them on a blade: along w, each of its own length between low and high and a little askew, some bright, some dark. u: the way across."""
    g = np.random.default_rng(seed); k = np.zeros(len(u)); high = high - low
    for at, slant, half, rest, long, tone in zip(g.uniform(u.min(), u.max(), n), g.uniform(-lean, lean, n), g.uniform(*wide, n), g.uniform(0, .7, n), g.uniform(.3, 1, n), g.random(n)):
        a = low + high * (1 - long) * rest; k += (light if tone > .4 else -deep) * step(half, half * .4, np.abs(u - at - slant * (w - low))) * band(a, a + high * long, w, .12)
    c.col = c.col * (1 + on * np.clip(k, -.6, .8))[:, None]
def pane(c, on, d, high, glass=rgb(140, 158, 168), frame=None):
    """Glass where d is below 0: pale above, where the sky lies in it, and dark below. high: from 0 to 1 up the pane. frame: the colour of a narrow one round it."""
    if frame is not None: c.lay(on * step(.3, .22, d), frame)
    c.lay(on * band(-.06, .1, d, .04) * .85, DARK); c.lay(on * step(.0, -.07, d), mix(glass * .34, glass * 1.25, step(-.05, 1.1, high)), .3); c.lies -= on * step(.1, 0, d); c.bare = np.maximum(c.bare, on * step(.1, 0, d))
def broken(c, on, d, u, w, seed=3, deep=.5):
    """The pane is gone: a black hole with what is left of the glass in its frame, in teeth of unlike length. u, w: the place from its middle."""
    g = np.random.default_rng(seed); n = 20; at = np.sort(g.uniform(-np.pi, np.pi, n)); long = np.where(np.arange(n) % 2, g.uniform(.2, 1, n) ** 2 * 1.6, g.uniform(.02, .25, n)) * deep; k = d + np.interp(np.arctan2(w, u), at, long, period=2 * np.pi)
    c.lay(on * step(0, -.07, k), DARK * .15, .95); c.lay(on * band(-.05, .06, k, .03) * step(0, -.06, d) * .8, rgb(190, 204, 206), .9); c.spared = np.maximum(getattr(c, 'spared', 0), on * step(.05, -.05, d)); c.rough = np.where(on * (d < 0) > .5, .95, c.rough)
def chipped(c, hits, dull=rgb(146, 142, 126), wide=.07, seed=45):
    """For what has many edges close together, as the corner of a cab. `charred` scrapes the edges beside a fire bare, and there they would stand as a net of pale wires. So it finds none, and narrow, broken lines of dull metal come after it, only close to the fire."""
    edge, c.edge = c.edge, np.full(len(c.P), 9.); heat = np.max([1.3 - np.linalg.norm(c.P - V(x, y, z), axis=1) / r for x, y, z, r, *_ in hits], 0)
    def after(): c.edge = edge; c.lay(.6 * step(0, .35, heat) * np.exp(-(edge / wide) ** 2) * step(.56, .64, cloud(c.P, 1.2, seed, 2)), dull)
    c.after = after
def livery(pale=.25, seed=6):
    """The army's colour on sheet iron that is used: brighter and darker in soft fields, and its edges rubbed down to dusty metal."""
    def paint(c): army(c); c.col = c.col * (.9 + .24 * cloud(c.P * V(.5, 1, 1), .5, seed, 2))[:, None]; c.lay(pale * 2.2 * np.exp(-(c.edge / .2) ** 2) * step(.5, .66, cloud(c.P, .6, seed + 1, 2)), rgb(170, 160, 138))
    return paint
def chimney(v, at, r, high, lean=None, soot=0., cols=12, light=1., holes=()):
    """A pipe for the exhaust: bright steel with two rings, black inside, its rim burnt. soot: how black it is all over. light: brighter, for one that stands in the shade. holes: (from, to) along it, where its jacket has four rows of them."""
    def skin(c):
        q = np.hypot(c.b, c.c); c.lay(c.all, STACKED * light * (1.5 + .3 * cloud(c.L * V(.3, 1, 1), 1, 8, 2))[:, None], .5); c.lay(.7 * step(high - .9, high - .1, c.a + .5 * (cloud(c.P, .9, 9, 2) - .5)), rgb(84, 70, 56)); c.lay(.5 * step(.9, .2, c.a), rgb(120, 84, 54)); c.lay(soot * step(.3, .6, cloud(c.P, .5, 7, 2) + .2), CHAR * 1.4)
        for a, b in [holes] if holes else []: turn = np.arctan2(c.b, c.c) * 8 / 2 / np.pi; c.lay(band(a, b, c.a, .03) * step(.3, .2, np.hypot((turn % 1 - .5) * 2 * np.pi / 8 * r / .55, ((c.a - a) / 1.1 % 1 - .5) * 1.1 * .8)), DARK * .5)
        c.col = c.col * (1 - .5 * np.exp(-((c.a - high * .36) / .09) ** 2) - .5 * np.exp(-((c.a - high * .72) / .09) ** 2))[:, None]; c.lay(step(r * .78, r * .7, q) * (c.a > high * .5), DARK * .2); c.lies -= 1
    v.round([(-.3, r), (high, r), (high, r * .76), (high - 1, r * .7), (high - 1, 0)], put(at, UP if lean is None else lean @ UP), skin, cols, w=.05)
