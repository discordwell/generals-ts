# What the large works of the missions are made of, on top of works_parts.py and industry_parts.py: the space port's launch pads and hangar, the nuclear power station, the bunkers, the secret laboratory.
#
#   site        a building of these: `Works` with the names it stands for and what of the game's goes
#   pose        what the game's file has lying elsewhere than it is mostly seen (a gantry that is open there): it is built and shaded where one sees it, and moved at the end
#   hung        the body that throws the shadow of a part that moves: it goes along with the part
#   truss       a box of steel between two rectangles: a chord at each corner, and bars across its sides
#   scaffold    tubes set up as boxes one on the other, with boards
#   gusset      a plate where bars meet
#   treads      stairs of steel with real steps and rails
#   hose        a soft pipe that lies on the ground
#   hills, chunks   heaps of broken concrete, and their paint: flat pieces of many sizes
#   patchy      a paint whose snow lies in large soft patches, with the roof between them
#   unsnowed    a paint on which no snow lies, since a roof is or was above it
#   b.written   how finely the pictures of a heavy one are written, colour and the rest, of 100
#   b.loose     names of parts that are fixed to the house itself in the end, since not each of the game's looks has them
# Paint: dark_steel, pale_steel, slabs (plates of concrete with dirt in their joints), signs `trefoil_` and `hazard`
from buildings import kit as toolbox
_plain = toolbox.write
from houses.works_parts import *
import io, json, struct
from houses import weather
from houses.weather import weathered

box_ = gla.plain_box
DUSTGREY = rgb(128, 119, 108)                                            # the earth in heaps of concrete
def heaps(b, colour, *list_, **k): [rubble(b, at, r, high, colour, n, i + 1, **{'earth': DUSTGREY, **k}) for i, (at, r, high, n) in enumerate(list_)]
HOUSES = dict(cbbaikrock_a1='rocket_pad whole', cine_biak='rocket_pad whole', cbbaikrock_c='rocket_pad', cbbiorock_a1='rocket_pad whole', cbbiorock_c='rocket_pad', cbnukea='atom_works whole damaged fortified fortified-damaged', cbnukeb='atom_works whole damaged', cbnukec='atom_works whole damaged fortified fortified-damaged', cbnuked='atom_works whole damaged', cbnukee='atom_works whole damaged', cbnukebunk='hazard_bunker', cbchembunk='hazard_bunker whole damaged ruin rubble plain plain-damaged plain-ruin', cbbaikhang='space_hangar', ubrsrchlb='secret_lab whole damaged', cbusabldng01='flag_office whole', cine_biak01='rocket_pad whole', cine_biak02='rocket_pad whole', cine_biak03='rocket_pad whole')


# ---------------------------------------------------------------- the file
_Works = Works
class Works(_Works):
    """A paint may say itself how much closed snow is seen on what is level (`c.left`, 0 to 1, as `patchy` does), and which of its colours no soot covers (`c.signed`: how much, what): no rule comes after it"""
    def painter(b, paint):
        coat = super().painter(paint)
        def skin(c):
            coat(c); left, signed = getattr(c, 'left', None), getattr(c, 'signed', None); c.col = c.col if signed is None else mix(c.col, signed[1], signed[0]); c.lies = c.lies if left is None else np.where(c.N[:, 2] > .5, np.minimum(c.lies, thin(left) - .75), c.lies)          # .75 is what the toolbox lays on all that is level and open
        return skin
def site(b, replaces, hidden=(), points=1024): b.replaces, b.size, b.points = list(replaces), points, points; b.without += [q for q in hidden if q not in b.without]; b.pose, b.hangs = {}, {}; return b
def turn_about(at, axis, degrees):
    """All turned about a line through `at`"""
    x, y, z = unit(V(*axis)); t = math.radians(degrees); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return put(at, np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K) @ put(-V(*at))
def hung(b, part, at, *bodies):
    """Closed bodies (lists of sheets) that throw the shadow of `part`, whose bone lies at `at` while it is built"""
    b.hangs.setdefault(part, (V(*at), []))[1].extend(bodies)
def cast_box(a, e, wide, deep=None):
    """A bar from a to e as a body for the shadow"""
    w, d = wide / 2, (deep or wide) / 2; M = along(a, e); long = math.dist(a, e); return solid([(np.array([(x, -w, -d), (x, w, -d), (x, w, d), (x, -w, d)]) @ M[:3, :3].T + M[:3, 3]) for x in (0, long)], 0)
def _posed(write):
    def written(path, b, made, name, extras):
        pose = getattr(b, 'pose', {}); move_ = lambda M, P: P @ M[:3, :3].T + M[:3, 3]
        made = [({p: q if p not in pose else [move_(pose[p], q[0]), np.asarray(q[1], float) @ pose[p][:3, :3].T, *q[2:]] for p, q in parts.items()}, pictures) for parts, pictures in made]; write(path, b, made, name, extras)
        if not getattr(b, 'hangs', None): return
        f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top, data = json.loads(f[20:20 + n]), bytearray(f[28 + n:]); lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]
        def give(a, kind, dtype, **k): a = np.ascontiguousarray(a, dtype); top['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes)); data.extend(a.tobytes()); data.extend(bytes(-len(data) % 4)); top['accessors'].append(dict(bufferView=len(top['bufferViews']) - 1, componentType={'<f4': 5126, '<u2': 5123}[dtype], count=len(a), type=kind, **k)); return len(top['accessors']) - 1
        for i, (part, (at, bodies)) in enumerate(b.hangs.items()):
            M = pose.get(part, np.eye(4)); o = move_(M, at[None])[0]; q = [s for body in bodies for s in body]; k = np.cumsum([0] + [len(s.at) for s in q]); P = lay(move_(M, np.concatenate([s.at for s in q])) - o).astype('<f4'); N = lay(np.concatenate([s.normal for s in q]) @ M[:3, :3].T); tri = np.concatenate([s.tri + j for s, j in zip(q, k)])
            top['meshes'].append(dict(name=f'shadow.{i + 1:03}', primitives=[dict(attributes=dict(POSITION=give(P, 'VEC3', '<f4', min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=give(N, 'VEC3', '<f4'), TEXCOORD_0=give(P[:, :2] * 0, 'VEC2', '<f4')), indices=give(tri.ravel(), 'SCALAR', '<u2'), material=0)])); nodes = top['nodes']
            nodes.append(dict(name=f'shadow.{i + 1:03}', mesh=len(top['meshes']) - 1)); nodes.append(dict(name=part, translation=lay(o[None])[0].tolist(), children=[len(nodes) - 1])); top.setdefault('skins', []).append(dict(joints=[len(nodes) - 1])); top['scenes'][0]['nodes'].append(len(nodes) - 1)
        top['buffers'] = [dict(byteLength=len(data))]; text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(data)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(data), b'BIN\0') + data)
    return written
def _short(write):
    """Places as numbers of two bytes: a building of bars has more corners than picture"""
    def written(path, b, made, name, extras):
        write(path, b, made, name, extras); f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top, old, new = json.loads(f[20:20 + n]), f[28 + n:], bytearray(); short = {}
        for i, node in enumerate(top['nodes']):
            if node.get('name') in getattr(b, 'loose', ()) and 'mesh' in node: node['name'] = top['meshes'][node['mesh']]['name'] = 'ledge'; top['nodes'][0]['children'].append(i); top['scenes'][0]['nodes'] = [q for q in top['scenes'][0]['nodes'] if q != i]          # it stands on the house itself: by night and in snow the game has no part of that name
        for node in top['nodes']:
            if 'mesh' in node and 'skin' not in node: a = top['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']; q = top['accessors'][a]; most = max(map(abs, q['min'] + q['max'])); short[q['bufferView']] = a, most; node['scale'] = [most] * 3
        views, number = [], {}
        for i in sorted({q['bufferView'] for q in (*top['accessors'], *top['images'])}):
            v = top['bufferViews'][i]; q = old[v['byteOffset']:v['byteOffset'] + v['byteLength']]
            if i in short: a, most = short[i]; P = np.rint(np.frombuffer(q, '<f4').reshape(-1, 3) / most * 32767).astype('<i2'); q = np.c_[P, P[:, :1] * 0].tobytes(); v['byteStride'] = 8; top['accessors'][a] |= dict(componentType=5122, normalized=True, min=(P.min(0) / 32767).tolist(), max=(P.max(0) / 32767).tolist())
            number[i] = len(views); views.append(v | dict(byteOffset=len(new), byteLength=len(q))); new += q + bytes(-len(q) % 4)
        for q in (*top['accessors'], *top['images']): q['bufferView'] = number[q['bufferView']]
        top['bufferViews'], top['buffers'] = views, [dict(byteLength=len(new))]; text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(new)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(new), b'BIN\0') + new)
    return written
FINE = [84]
def _picture(a):
    from PIL import Image
    f = io.BytesIO(); Image.fromarray(np.rint(np.clip(a, 0, 1) * 255).astype(np.uint8)[::-1]).save(f, 'WEBP', quality=FINE[0], method=6); return f.getvalue()
weather.picture = _picture
def _fine(write):
    def written(path, b, *a):
        if getattr(b, 'as_made', False): b.quality = (80, 70); return _short(_posed(_plain))(path, b, *a)
        b.quality = (82, 72) if not b.hurt else (72, 64) if b.state != 'rubble' else (64, 58); b.quality = getattr(b, 'written', b.quality); FINE[0] = b.quality[0]; write(path, b, *a)          # soot and rubble weigh much and show little
    return written
toolbox.write = _fine(_short(weathered(_posed(_plain))))


# ---------------------------------------------------------------- paint
INK, SILVER_, CEMENT, BAND_RED = rgb(58, 57, 57), rgb(172, 172, 174), rgb(150, 142, 130), rgb(168, 34, 28)
def dark_steel(base=INK, rust=.4, seed=4):
    """Old girders: nearly black, a light edge above, rust in patches"""
    def paint(c): c.lay(c.all, base, .6); blotch(c, 1.18, .82, .12, seed); c.lay(rust * step(.5, .68, cloud(c.P, .2, seed + 2, 3)), rgb(104, 72, 50)); c.col = c.col * (1 + .45 * step(.3, .9, c.N[:, 2]) + .12 * upright(c))[:, None]; c.lies -= .2
    return paint
def pale_steel(base=SILVER_, rust=.25, seed=6, long=9.):
    """Zinc: pale, with the joint of each length, dull spots and a little rust below the joints"""
    def paint(c): c.lay(c.all, base, .5); blotch(c, 1.1, .84, .16, seed); joints(c, (long, c.z, 2), dark=.35, wide=.25); c.lay(rust * step(.5, .7, cloud(c.P * V(1, 1, .4), .24, seed + 2, 3)), rgb(122, 92, 68)); c.col = c.col * (1 + .15 * upright(c))[:, None]
    return paint
def slabs(base=CEMENT, size=(11.6, 11.6), at=(0, 0), seed=3, dirt=.5, tone=.10):
    """A yard or a deck of plates: each a little other than its neighbours, dirt in the joints, oil and water in large fields"""
    def paint(c):
        i, j = np.floor((c.x - at[0]) / size[0]), np.floor((c.y - at[1]) / size[1]); c.lay(c.all, base, .9); c.col = c.col * (1 + 2 * tone * (chances(seed, i, j) - .5))[:, None]; n = cloud(c.P, .055, seed + 1, 4); c.col = c.col * (1 - .6 * dirt * step(.44, .74, n))[:, None]; blotch(c, 1.08, .9, .4, seed + 2)
        for q, s, o in ((c.x, size[0], at[0]), (c.y, size[1], at[1])): d = np.abs((q - o + s / 2) % s - s / 2); c.col = c.col * (1 - .45 * step(.3, .1, d) - .18 * step(1.4, .2, d + 1.3 * (cloud(c.P, .5, seed + 4, 2) - .5)))[:, None]
    return paint
def cast_wall(base=CEMENT, course=6., wide=11., top=None, seed=5, gain=1.2, stain=.5):
    """Concrete as it came out of its boards: wide even fields, a dark joint, water that has run down from the edge"""
    def paint(c):
        i, j = np.floor(c.t / wide), np.floor(c.s / course); c.lay(c.all, base, .9); c.col = c.col * (1 + .1 * (chances(seed, i, j) - .5))[:, None]; blotch(c, 1.08, .9, .09, seed); joints(c, (course, c.s, 0), (wide, c.t, 0), dark=.22, wide=.2)
        if top is not None: streaks(c, top, stain, base * .45, 9, seed); streaks(c, top, stain * .5, base * 1.3, 14, seed + 8)
        c.lay(.3 * step(5, 0, c.z + 3 * (cloud(c.P, .3, seed + 3, 2) - .5)) * upright(c), base * .45); c.col = c.col * (1 + (gain - 1) * upright(c))[:, None]
    return paint
def trefoil_(u, v, r):
    """The warning of radiation: 1 on its three blades and its middle"""
    q, a = np.hypot(u, v) / r, np.degrees(np.arctan2(v, u)) % 120; e = .09 / max(r, .2); return np.maximum(step(.19 + e, .19 - e, q), step(.30 - e, .30 + e, q) * step(1 + e, 1 - e, q) * step(31, 28.5, np.abs(a - 90)))
def biohazard(u, v, r):
    """The warning of germs: three open rings round a small one"""
    q, e, out = np.hypot(u, v) / r, .05, np.zeros_like(u)
    for t in np.radians((90, 210, 330)):
        x, y = u / r - .46 * math.cos(t), v / r - .46 * math.sin(t); d = np.hypot(x, y); gap = np.abs((np.degrees(np.arctan2(y, x)) - math.degrees(t) + 180) % 360 - 180); out = np.maximum(out, band(.34, .53, d, e) * step(20, 26, gap))
    hub = np.maximum(step(.15 + e, .15, q), band(.38, .48, q, e)); return np.clip(np.maximum(out * (step(.15, .2, q)), hub), 0, 1)
def chevrons(c, mask, one, two, wide=4.4, way=None): q = ((c.t + c.s if way is None else way) / wide) % 1; c.lay(mask, two); c.lay(mask * step(.46, .5, np.abs(q - .5) * 2), one)

def patchy(paint, much=.5, seed=31, size=.055, rim_=0., bare=None):
    """In winter the roof shows through its snow in large soft patches, and streaks run from them: `much` of it is white. rim_: so wide along its edge the wind has swept it. bare(c): where else none lies, 0 to 1"""
    def skin(c):
        paint(c); q = np.c_[c.x + .4 * c.y, 1.5 * (c.y - .4 * c.x), c.z * .2]; n = .62 * cloud(q, size, seed, 3) + .26 * cloud(q * V(.6, 1.5, 1), size * 3.4, seed + 3, 2) + .12 * cloud(c.P, .8, seed + 5, 2); cut = np.interp(much, (0, .25, .5, .75, 1), (.66, .56, .50, .44, .34))
        left = .95 * step(cut - .10, cut + .12, n + .25 * (cloud(c.P, 1.7, seed + 9, 2) - .5)); left = left * step(rim_ * .2, rim_, c.edge + 3 * (cloud(c.P, .2, seed + 7, 2) - .5)) if rim_ else left; c.left = left * (1 - bare(c)) if bare else left
    return skin
def unsnowed(paint, much=1.): return lambda c: (paint(c), np.subtract(c.lies, much, out=c.lies))
def chunks(colour, size=2.9):
    """Broken concrete: flat pieces of many sizes, each of another grey, dark gaps between them. In snow only a frost lies on it"""
    def paint(c):
        at = np.c_[c.x + .5 * c.z, c.y - .5 * c.z]; gap, who = gla.cells(c, size, 21, .12 * size, at); small, who2 = gla.cells(c, size * .4, 22, .07 * size, at); fine_ = chances(23, who * 97) > .55; who = np.where(fine_, who2, who); gap = np.where(fine_, np.maximum(small, gap * .6), gap)
        tones = np.array([colour * 1.08, colour * .80, colour * .56, rgb(112, 103, 90), rgb(78, 71, 63), colour * .92]); c.lay(c.all, tones[np.minimum(chances(24, who * 91) * 6, 5).astype(int)], .97); c.col = c.col * (.86 + .3 * chances(25, who * 57))[:, None]; c.col = c.col * (1 - .66 * gap)[:, None]; blotch(c, 1.1, .78, .1, 26); c.bare = c.all * .6; c.lies -= .6; c.heap = 1
    return paint
def hills(b, colour, *list_, grain=2.9, snow=0., **k):
    """As heaps, under that paint, its pieces so large (`grain`). snow: how much less of it lies there"""
    first = len(b.pieces); heaps(b, colour, *list_, **k); skin = b.painter(chunks(colour, grain))
    for p in b.pieces[first:]:
        if len(p.places) == 1 and max(len(sh.tri) for sh in p.sheets) > 60: p.paint = skin          # the mound itself; what lies on it stays
        if snow: p.paint = unsnowed(p.paint, snow)


# ---------------------------------------------------------------- steel
_square = bars
def bars(b, ends, t=.45, paint=None, wide=None, **k):
    """As in works_parts.py; what is thinner than half a unit has three sides and not four, which nobody can tell"""
    if t >= .5 or wide: return _square(b, ends, t, paint, wide, **k)
    a = np.radians((90, 210, 330)); ring = np.c_[np.cos(a), np.sin(a)] * t * .62; P = np.array([(x, *q) for x in (0, 1) for q in ring]); sheets = [Sheet(P, unit(P * (0, 1, 1)), np.array([(x, i * t) for x in (0, 1) for i in range(3)], float), np.array([q for i in range(3) for j in [(i + 1) % 3] for q in ((i, j, 3 + j), (i, 3 + j, 3 + i))]))]; at = []
    for a, e in ends: M = along(a, e); M[:3, 0] *= math.dist(a, e); at.append(M)
    if at: b.share(sheets, paint if paint is not None else sheet_metal(rgb(84, 82, 78), .5), at, **{'fine': 2., **k})
def truss(b, low, high, bays=5, chord=.7, brace=.4, paint=None, sides=(0, 1, 2, 3), cross=(), chords=None, hold=True, chord_=True):
    """A box of steel between two rectangles, each four places in the same order: a chord at each corner, on each of `sides` (0 lies between the first and the second corner) bars across in `bays` fields, one aslant in each, or two where `cross` names the side"""
    A, E = np.array(low, float), np.array(high, float); q = lambda t, i: A[i % 4] + (E[i % 4] - A[i % 4]) * t; chord_ and bars(b, [(q(0, i), q(1, i)) for i in range(4)], chord, chords if chords is not None else paint); ends = []
    for s in sides:
        for j in range(bays):
            t, u = j / bays, (j + 1) / bays; ends.append((q(t, s + j % 2), q(u, s + 1 - j % 2)))
            if s in cross: ends.append((q(t, s + 1 - j % 2), q(u, s + j % 2)))
            if hold or j < bays - 1: ends.append((q(u, s), q(u, s + 1)))
        ends.append((q(0, s), q(0, s + 1)))
    bars(b, ends, brace, paint)
def gusset(b, places, size, n, paint, thick=.3):
    """Plates of steel where bars meet, standing on a corner; n: the way they look"""
    M = []; z = unit(V(*n)); x = unit(np.cross(up_, z)); y = np.cross(z, x)
    for p in places: M.append(put(p, np.stack([x, y, z], 1) @ about('z', 45)))
    box_(b, (-size / 2, size / 2), (-size / 2, size / 2), (-thick, thick), paint, at=M, fine=1.2)
def boards(base=rgb(120, 110, 95), wide=1.5, seed=3, along_='x'):
    def paint(c): q = c.b if along_ == 'x' else c.a; c.lay(c.all, base, .9); c.col = c.col * (.72 + .5 * chances(seed, np.floor(q / wide), q * 0))[:, None]; joints(c, (wide, q, 0), dark=.55, wide=.16); blotch(c, 1.1, .8, .2, seed)
    return paint
def scaffold(b, x, y, z, step_=(6., 6., 5.4), paint=None, decks=(), M=None, t=.49, inner=False, seed=1, gone=0., cross=True, deck=None):
    """Tubes set up as boxes: uprights, level tubes, here and there one aslant, boards on the storeys `decks`. x, y, z: from, to. M: how it leans. gone: what share of its tubes is missing"""
    g = np.random.default_rng(seed); nx, ny, nz = (max(1, round((q[1] - q[0]) / s)) for q, s in zip((x, y, z), step_)); X, Y, Z = (np.linspace(*q, n + 1) for q, n in zip((x, y, z), (nx, ny, nz))); ends = []; M = np.eye(4) if M is None else M; rim_ = lambda i, j: inner or i in (0, nx) or j in (0, ny)
    for i, u in enumerate(X):
        for j, v in enumerate(Y):
            if rim_(i, j): ends.append(((u, v, z[0]), (u, v, z[1])))
    for k, w in enumerate(Z):
        for j, v in enumerate(Y):
            if inner or j in (0, ny): ends.append(((x[0] - .8, v, w), (x[1] + .8, v, w)))
        for i, u in enumerate(X):
            if inner or i in (0, nx): ends.append(((u, y[0] - .8, w), (u, y[1] + .8, w)))
    if cross:
        for k in range(nz):
            s = (k + seed) % 2; (ends.append(((X[0], y[s * -1], Z[k]), (X[-1], y[s * -1], Z[k + 1])))) if (x[1] - x[0]) < 3.2 * (z[1] - z[0]) else None; ends.append(((x[-s], Y[0], Z[k]), (x[-s], Y[-1], Z[k + 1]))) if (y[1] - y[0]) < 3.2 * (z[1] - z[0]) else None
    ends = [(v_(M, a), v_(M, e)) for a, e in ends if g.uniform() >= gone]; coat = paint if paint is not None else scaffold_paint(); bars(b, ends[::2], t, coat); bars(b, ends[1::2], t, lambda c: (coat(c), np.multiply(c.col, .78, out=c.col)))
    for k in decks: box_(b, (x[0] + .2, x[1] - .2), (y[0] + .2, y[0] + (y[1] - y[0]) * (1 if (k + seed) % 3 else .5)), (Z[k] + .2, Z[k] + .6), deck if deck is not None else boards(), at=[M], fine=.6)
def v_(M, p): return (np.asarray(M) @ np.array([*p, 1.]))[:3]
def scaffold_paint(base=rgb(150, 145, 134)):
    def paint(c): c.lay(c.all, base, .7); c.lay(.45 * step(.48, .66, cloud(c.P, .3, 5, 3)), rgb(122, 88, 62)); c.col = c.col * (1 + .25 * step(.2, .9, c.N[:, 2]))[:, None]; c.lies -= .2
    return paint
def treads(b, a, e, wide, n=13, paint=None, rail=3.2, M=None, both=True):
    """Stairs of steel from the lower end a up to e (x, y, z): two stringers, steps one sees through, a rail on both sides"""
    a, e = V(*a), V(*e); M = np.eye(4) if M is None else M; d = e - a; F = along((*a[:2], 0), (*e[:2], 0)); s = F[:3, 1] * wide / 2; coat = paint if paint is not None else dark_steel(rgb(92, 92, 92)); q = lambda p: v_(M, p)
    bars(b, [(q(a + s * k), q(e + s * k)) for k in (1, -1)], .4, coat, 1.1); w = np.linalg.norm(d[:2]) / n
    box_(b, (-w * .46, w * .46), (-wide / 2, wide / 2), (-.14, .14), coat, at=[M @ put(a + d * (i + .6) / n) @ put(turn=F[:3, :3]) for i in range(n)], fine=.8)
    for k in (1, -1) if both else (1,): m = max(2, round(np.linalg.norm(d) / 7)); bars(b, [(q(a + d * i / m + s * k), q(a + d * i / m + s * k + up_ * rail)) for i in range(m + 1)] + [(q(a + s * k + up_ * h), q(e + s * k + up_ * h)) for h in (rail, rail * .5)], .3, coat)
def hose(b, path, r, paint, cols=5, n=5):
    """A soft pipe through places (x, y, z)"""
    P = np.array(path, float); P = np.r_[2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]; out = []
    for p0, p1, p2, p3 in zip(P, P[1:], P[2:], P[3:]):
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    b.tube([*out, P[-2]], r, paint, cols, fine=.6)
def rail_(b, path, high=5.2, gap=7.6, paint=None, t=.45, foot=.9):
    """A rail of steel along a path: posts, a tube above and one in the middle, a plate at its foot"""
    p = np.array(path, float); coat = paint if paint is not None else dark_steel(rgb(70, 68, 66)); ends, plates = [], []
    for a, e in zip(p, p[1:]): n = max(1, round(math.dist(a, e) / gap)); ends += [(a + (e - a) * i / n, a + (e - a) * i / n + up_ * high) for i in range(n + 1)] + [(a + up_ * h, e + up_ * h) for h in (high, high * .55)]; plates.append((a + up_ * foot / 2, e + up_ * foot / 2))
    bars(b, ends, t, coat); foot and bars(b, plates, .2, coat, foot)
