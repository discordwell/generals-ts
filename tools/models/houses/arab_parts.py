# What the houses of the Arab and African towns are made of, on top of what the GLA's buildings have (../buildings/gla_parts.py): plaster and stone that are poorer and calmer, and no army's colour. Each takes the building `b` first.
#
#   spot        where something hangs on a wall: a matrix, X along the wall, Y up, Z out of it
#   shut, glazed, leaf, lattice, dark   what closes a window or a door; to be given to `opening` as its `fill`. What is alike shares one piece of the picture
#   windows     openings with their stone sills and, at some, the two wings of a shutter that stands open
#   roof_of     a flat roof behind a coping of pale stone, with holes and what one sees through them
#   spout       the gutter of a roof: a hopper and its pipe down the wall
#   hatch       the small raised lid over a shaft, as these roofs have them
#   washing     a line with cloths; `barrel`, water for the house; `mat`, a rug that airs
#   strewn      what lies before the foot of a house that was hit
# Paint: plastered (walls), tarred (roofs), louvres.
from buildings.gla_parts import *
import functools

# Windows in rows and columns stand in line with each other, and then the toolbox closes some of them, since its cuts run along their edges. Moved by a hair they are open: we move until the pieces cover what they should.
straight = toolbox.triangles
def triangles(outline, holes=()):
    """holes that lie outside the outline are left out (the inner side of a wall that begins above its doors): the toolbox would close them with a pane"""
    lo, hi = (getattr(flatly(outline), k)(0) for k in ('min', 'max')); holes = [h for h in holes if (flatly(h).mean(0) > lo).all() and (flatly(h).mean(0) < hi).all()]; loops = [flatly(q) for q in (outline, *holes)]; size = lambda q: abs((q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]).sum()) / 2; want, best = size(loops[0]) - sum(map(size, loops[1:])), (1e9, None)
    for n in range(60):
        g = np.random.default_rng(n); turn = g.uniform(0, 2 * np.pi) * (n > 20); R = np.array([[np.cos(turn), np.sin(turn)], [-np.sin(turn), np.cos(turn)]]); q = [(q + g.uniform(-.01, .01, q.shape) * (n > 0)) @ R for q in loops]; starts = [0] + [int(g.integers(len(q))) * (n > 8) for q in q[1:]]; at, tri = straight(q[0], [np.roll(h, -k, 0) for h, k in zip(q[1:], starts[1:])]); t = at[tri]; u, v = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; off = abs(np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]).sum() / 2 - want)
        if off < best[0]: best = off, np.concatenate([(np.roll(q_, -k, 0) if (turning(q_) > 0) == (i == 0) else np.roll(q_, -k, 0)[::-1]) for i, (q_, k) in enumerate(zip(loops, starts))]), tri
        if off < .004 * abs(want): break
    return best[1], best[2]
toolbox.triangles = triangles
def pack(v, top=0):
    """Lays all pieces on the picture as large as they fit, each as low as it goes: the vehicles' packer lays rows, and with a few large walls a third of a small picture stays empty."""
    N, pad = tank.SIZE, tank.PAD; items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in v.pieces for sh in p.sheets]
    def fit(k):
        high, out = np.zeros(N, int), {}
        for i in sorted(range(len(items)), key=lambda i: (-min(items[i][3]), -max(items[i][3]))):
            best = None
            for turn in (1, 0):
                w, h = (math.ceil(q * k) + 2 * pad for q in (items[i][3][::-1] if turn else items[i][3]))
                if w > N: continue
                x = np.unique(np.r_[0, np.nonzero(np.diff(high))[0] + 1, N - w]); x = x[x + w <= N]; y = np.array([high[a:a + w].max() for a in x]); j = np.argmin(y); best = min(best or (1e9,), (y[j] + h, x[j], y[j], w, turn))
            if best is None or best[0] > N: return None
            low, x, y, w, turn = best; high[x:x + w] = low; out[i] = x + pad, y + pad, turn
        return out
    lo, hi = .5, 80.
    for _ in range(13): m = math.sqrt(lo * hi); lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.1f} points a unit, {sum(np.prod(q[3]) for q in items) * lo * lo / N / N:.0%} of it used')
    for i, (p, sh, least, size) in enumerate(items): sh.spot = lambda q, o=V(*where[i][:2]), least=least, k=lo * p.fine, turn=where[i][2]: o + (q - least)[:, ::-1 if turn else 1] * k
tank.pack, tank.PAD = pack, 2
class House(Building):
    """A house of the town: nobody's, one small picture. gone: what is not solid in the game's model and goes all the same."""
    def __init__(b, house, coat, state, gone=(), points=512): super().__init__(coat, state, hidden=gone, keep=stays(house) if state in ('whole', 'damaged') else ()); b.replaces, b.points = names(house, state), points; b.look |= dict(rim=.12); House.now, b.sharp = b, 1.
    def walls(b, path, z, thick=1.2, openings=(), bites=(), closed=True, lean=0., low=None, paint=None, inside=None, seed=1, w=toolbox.EDGE, sharp=1.5, **k):
        """sharp: so much finer than the wall is the picture of its windows, of which many share one. Where a side is broken deeper than its inner face begins (low), the toolbox leaves that whole face out, and one looks through under the edge of the roof: here what still stands of it is there."""
        b.sharp = sharp; super().walls(path, z, thick, openings, bites, closed, lean, low, paint, inside, seed=seed, w=w, **k); b.sharp = 1.; o, floor, more = toolbox.Outline(path, z, closed, lean, bites, seed), z[0] if low is None else low, []
        for i in range(o.n if len(bites) else 0):
            u, H = o.columns(i, *(0 if o.is_end(j) else min(w, .3 * o.long[i]) for j in (i, i + 1))); on = H > floor + .1
            if on.all() or not on.any(): continue
            ends = [o.along(i, j, o.lean(h) + thick) for j, h in ((i, H[0]), (i + 1, H[-1]))]; x = np.clip(np.r_[ends[0], u[1:-1], ends[1]], *ends); M = o.frame(i) @ put((0, 0, -thick)); edge = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2)
            for a, e in edge:
                cross = lambda i, j: x[i] + (x[j] - x[i]) * np.clip((H[i] - floor) / max(H[i] - H[j], 1e-6), 0, 1); q = [(cross(a, a - 1) if a else x[a], floor), *zip(x[a:e], H[a:e]), (cross(e - 1, e) if e < len(x) else x[e - 1], floor)]; q = np.array([p for p, before in zip(q, [None] + q) if before is None or math.dist(p, before) > .02])
                if np.ptp(q[:, 0]) > .6: more.append(panel(M, (q - (0, z[0])) * (1, o.slope), (), True))
        if more: b.add(more, inside if inside is not None else paint, **{'fine': .6, **{n: k[n] for n in ('fine', 'at') if n in k}})
    def share(b, *a, fine=1., **k): super().share(*a, fine=fine * b.sharp, **k)
def lying(c, a):
    """Where snow comes to lie: a closed soft cover on all that looks up and sees the sky, as on the roofs of the original, through which here and there one sees a breath of what is below; a little less on edges. A paint takes some of it away with c.lies. The drawing lays sand by the same number, and sand made dark roofs as pale as the desert: what we write has holes for it (`write`), and on such things no sand lies."""
    thin = step(.50, .70, cloud(c.P * V(1, 1, .3), .075, 47, 3))
    return np.clip(step(.55, .9, c.N[:, 2]) * step(.12, .5, a) * (.99 - .32 * thin) * (1 - .3 * np.exp(-(c.edge / .2) ** 2)) + c.lies, 0, 1)
toolbox.lying = lying

# ---------------------------------------------------------------- a house that gives way, and how it is written
def table(xs, ys, *rows):
    """f(x, y) out of numbers at the crossings of a few lines; rows: one for each of ys, from the front to the back. Beside them it goes on as at the edge."""
    T = np.array(rows, float)
    def f(x, y): return float(np.interp(y, ys, [np.interp(x, xs, r) for r in T]))
    return f
def gives(b, xs, ys, zs, f, rough=0., seed=1):
    """The whole house gives way, as the ruins of 2003 do: it is built and painted upright, and at the end all that lies between these planes moves as f(x, y, z) says for their crossings, (dx, dy, dz), in straight folds from one plane to the next. So its roof sags with its edge and what stands on it, its walls lean and bulge, its gate is pulled crooked, and nothing comes apart. rough: how unlike its corners are, in units. Several of them work one after the other."""
    g = np.random.default_rng(seed); D = np.array([[[np.array(f(x, y, z), float) + rough * (z > 4) * g.uniform(-1, 1, 3) * (1, 1, .6) for z in zs] for y in ys] for x in xs]); b.folds = getattr(b, 'folds', []) + [([np.array(q, float) for q in (xs, ys, zs)], D)]
def folded_(at, no, uv, tri, fold):
    lines, D = fold; at, no, uv = (np.asarray(q, float) for q in (at, no, uv)); tri = np.asarray(tri); inner = [l[1:-1] for l in lines]; cells = lambda P: np.stack([np.searchsorted(l, P[:, a]) for a, l in enumerate(inner)], 1)
    def where(P, c): lo, hi = (np.stack([l[c[:, a] + k] for a, l in enumerate(lines)], 1) for k in (0, 1)); q = (P - lo) / (hi - lo); return np.clip(q, 0, 1), (q > -1e-4) & (q < 1 + 1e-4), hi - lo
    def moved(P):
        c = cells(P); t = where(P, c)[0]; out = np.zeros_like(P)
        for s in np.ndindex(2, 2, 2): out += D[c[:, 0] + s[0], c[:, 1] + s[1], c[:, 2] + s[2]] * np.prod([np.where(s[a], t[:, a], 1 - t[:, a]) for a in range(3)], axis=0)[:, None]
        return out
    for a in range(3):
        for v in inner[a]:          # cut is only what would stand off by a third of a unit from where it has to go; the corners of all else go there all the same
            A, B = at[tri].reshape(-1, 3), at[np.roll(tri, -1, 1)].reshape(-1, 3); t = (v - A[:, a]) / np.where(np.abs(B[:, a] - A[:, a]) < 1e-9, 1e-9, B[:, a] - A[:, a]); over = np.nonzero((t > .001) & (t < .999))[0]
            if not len(over): continue
            A, B, t = A[over], B[over], t[over, None]; off = np.zeros(len(tri)); np.maximum.at(off, over // 3, np.linalg.norm(moved(A + (B - A) * t) - moved(A) * (1 - t) - moved(B) * t, axis=1)); far = off > NEAR[0]
            if far.any(): (at, no, uv), cut = toolbox.parted((at, no, uv), tri[far], at[:, a] - v); tri = np.r_[tri[~far], cut]
    mid = cells(at[tri].mean(1)); key = np.ravel_multi_index(mid.T, [len(l) - 1 for l in lines]).repeat(3); use, first, new = np.unique(np.stack([tri.ravel(), key], 1), axis=0, return_index=True, return_inverse=True)
    at, no, uv, c, tri = at[use[:, 0]], no[use[:, 0]], uv[use[:, 0]], mid[first // 3], new.reshape(-1, 3); k, free, wide = where(at, c); J = np.zeros((len(at), 3, 3))
    for s in np.ndindex(2, 2, 2):
        slope = [np.where(s[a], k[:, a], 1 - k[:, a]) for a in range(3)]; d = D[c[:, 0] + s[0], c[:, 1] + s[1], c[:, 2] + s[2]]
        for a in range(3): J[:, :, a] += d * ((1 if s[a] else -1) * slope[(a + 1) % 3] * slope[(a + 2) % 3] / wide[:, a] * free[:, a])[:, None]
    at, no = at + moved(at), unit(np.linalg.solve(np.swapaxes(J + np.eye(3) * 1.0001, 1, 2), no[..., None])[..., 0]); _, first, new = np.unique(np.c_[np.rint(at * 200), np.rint(no * 16), np.rint(uv * 8192)], axis=0, return_index=True, return_inverse=True); return at[first], no[first], uv[first], new.ravel()[tri]
def coarse(fold):
    """The same for the body that throws the shadow: fewer lines, fewer triangles"""
    lines, D = fold; keep = [np.unique(np.r_[0, np.linspace(0, len(l) - 1, 3 if a < 2 else 4).round().astype(int)]) for a, l in enumerate(lines)]; return [l[k] for l, k in zip(lines, keep)], D[np.ix_(*keep)]
NEAR = [.3]          # a house with long straight walls that bend far says less (b.near), or hairlines gape where one piece is cut and its neighbour is not
ACROSS, LEAN_ = V(.66, .75), .385
def sheltered(at, no, uv, tri, size):
    """What is quite level loses a third of its snow to the wind of the drawing, in hard flakes, which goes by where the corners look. So those of level faces look a little aside, and a small picture of where the surface looks turns the light back: the snow lies closed, and a roof is as bright as before, whichever way its house stands. Out: corners, normals, places, triangles, and that picture, or None"""
    T, N = at[tri], no[tri]; g = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); own = unit(N.mean(1)); flat = (N[:, :, 2].min(1) > .925) & (np.linalg.norm(g, axis=1) > .02) & (np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1) > 3); turns = np.zeros((size, size, 3)) + (.5, .5, 1.)
    if not flat.any(): return at, no, uv, tri, None
    lean = np.tile(V(*unit(ACROSS) * LEAN_, math.sqrt(1 - LEAN_ ** 2)), (flat.sum(), 1)); k = len(at); new = np.arange(3 * flat.sum()).reshape(-1, 3) + k; full = np.zeros((size, size), bool); from PIL import Image, ImageDraw
    for P, q, u, n in zip(T[flat], uv[tri][flat], own[flat], lean):          # the shader's way from the picture to the world, and back from there
        e, d = np.stack([P[1] - P[0], P[2] - P[0], u]), np.stack([q[1] - q[0], q[2] - q[0]])
        if abs(np.linalg.det(d)) < 1e-12: continue
        G = np.linalg.solve(e, np.r_[d, [[0, 0]]]).T; G = G - np.outer(G @ n / (u @ n), u); G = G / max(np.linalg.norm(G, axis=1).max(), 1e-12); x = np.linalg.solve(np.stack([G[0], G[1], n], 1), u); x = x / np.linalg.norm(x)
        im = Image.new('1', (size, size)); ImageDraw.Draw(im).polygon([tuple(c * size - .5) for c in q], fill=1, outline=1); on = np.asarray(im); turns[on] = x * .5 + .5; full |= on
    for _ in range(2):
        for axis in (0, 1):
            for s in (1, -1): f = np.roll(full, s, axis) & ~full; turns[f] = np.roll(turns, s, axis)[f]; full |= f
    held = tri[flat].ravel(); tri = tri.copy(); tri[flat] = new; at, no, uv = np.r_[at, at[held]], np.r_[no, lean.repeat(3, 0)], np.r_[uv, uv[held]]; _, first, back = np.unique(np.c_[np.rint(at * 200), np.rint(no * 100), np.rint(uv * 8192)], axis=0, return_index=True, return_inverse=True); tri = back.ravel()[tri]; use, tri = np.unique(tri, return_inverse=True); first = first[use]; return at[first], no[first], uv[first], tri.reshape(-1, 3), turns
held_write = toolbox.write
def write(path, b, made, name, extras):
    """As of the toolbox; what gives way does so now, and all materials say that they have holes, of which they have none: on such things the drawing lays snow but no sand, and the roofs keep their colour in the desert, as in 2003."""
    out, turned_ = [], []
    for parts, (colour, *more) in made:
        q = {}; turns = None
        for part, (at, no, uv, tri) in parts.items():
            for fold in getattr(b, 'folds', []): at, no, uv, tri = folded_(at, no, uv, tri, fold)
            tri = tri[(at[tri][:, :, 2] > -3).any(1)]
            if len(colour) > 2 and part == 'body': at, no, uv, tri, turns = sheltered(at, no, uv, tri, len(colour) // 2)
            q[part] = at, no, uv, tri
        if colour.shape[-1] > 3: colour = colour.copy(); colour[..., 3] = 1
        out.append((q, (colour, *more))); turned_.append(turns)
    for fold in getattr(b, 'folds', []): b.cast = [[Sheet(*folded_(s.at, s.normal, s.at[:, :2], s.tri, coarse(fold)), s.edge) for s in body] for body in b.cast]
    held_write(path, b, out, name, extras); import json, struct
    with open(path, 'rb') as f: q = f.read()
    n = struct.unpack('<I', q[12:16])[0]; top = json.loads(q[20:20 + n]); rest = bytearray(q[28 + n:])
    for m, turns in zip(top['materials'], turned_ + [None]):
        m |= dict(name=m['name'].removesuffix('_army'), alphaMode='MASK', alphaCutoff=.35)
        if turns is not None: kind, a = men.webp(turns, 90); top['bufferViews'].append(dict(buffer=0, byteOffset=len(rest), byteLength=len(a))); rest += a + bytes(-len(a) % 4); top['images'].append(dict(mimeType=kind, bufferView=len(top['bufferViews']) - 1)); top['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(top['images']) - 1)))); m['normalTexture'] = dict(index=len(top['textures']) - 1)
    top['buffers'] = [dict(byteLength=len(rest))]; text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(rest) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(rest), b'BIN\0') + rest)
toolbox.write = write

def o_loop(o, slope):
    """As in the toolbox, and with arch below 0 a pointed arch, so high"""
    if o.arch >= 0: return round_(o, slope)
    a, h, r = o.wide / 2, o.high - o.low, -o.arch; side = [(a, h - r), (a * .95, h - r * .66), (a * .78, h - r * .36), (a * .46, h - r * .14)]; return flatly([(-a, 0), (a, 0)] + side + [(0, h)] + [(-x, y) for x, y in side[::-1]]) * (1, slope)
round_ = toolbox.o_loop; toolbox.o_loop = o_loop

box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
shrink = lambda plan, t: inset(np.c_[flatly(plan), flatly(plan)[:, :1] * 0], up_, t, False)[:, :2]
# Which program makes which house
HOUSES = dict(cbmogdis08='arab_stone', cbmogdis07='arab_blocks', cbmogdis06='arab_blocks', cbmogdis01='arab_flats', cbthouse01='arab_loggia', cbthouse04='arab_courts', cbthouse06='arab_courts', cbthouse07='arab_courts', cbthouse08='arab_courts', cbthouse10='arab_courts', cbmogdis05='arab_garage', cbmogdis02='arab_garage')
# In whose place one file stands: by day, by night, in snow and by night in snow, and the same with soldiers inside, whose sandbags, wire and flag stay those of the game (`stays`)
def names(house, state): return [house + f'_{k}{w}{g}'.rstrip('_') for g in (('', 'g') if state in ('whole', 'damaged') else ('',)) for k in ({'whole': '', 'damaged': 'd', 'ruin': 'e', 'rubble': 'r'}[state],) for w in ('', 'n', 's', 'sn')]
BAGS = dict(cbmogdis08='03', cbmogdis07='1 2 03', cbmogdis06='1 2 03', cbmogdis01='2 03 04 05 06 07 08 09', cbthouse01='2 03 04', cbthouse04='_D _D1 _D01 _D02 _D03 _D04 _D05 _D06', cbthouse10='2 03 04 05', cbmogdis05='1', cbmogdis02='1 2 03 04 05 06',
            cbthouse06='1 ' + ' '.join(f'{i:02}' for i in (4, 5, 6, *range(16, 29))), cbthouse07='2 ' + ' '.join(f'{i:02}' for i in (1, *range(3, 15))), cbthouse08=' '.join(f'{i:02}' for i in (1, 5, *range(7, 12), 13, 14, 16, *range(18, 34))))
def stays(house): return ['POLE', *(f'HOUSECOLOR0{i}' for i in range(1, 5)), *(['HOUSECOLOR'] if house in ('cbthouse04', 'cbthouse06', 'cbthouse07', 'cbthouse08', 'cbthouse10', 'cbmogdis05') else []), *(['SNDBG'] if house == 'cbthouse07' else []), *(f'SNDBG{i}' for i in BAGS[house].split())]
COPE, SILL = rgb(158, 142, 110), rgb(170, 158, 130)
PAINTS = dict(wood=rgb(134, 90, 58), umber=rgb(98, 56, 34), sea=rgb(42, 108, 112), green=rgb(50, 76, 48), blue=rgb(44, 88, 98), brown=rgb(104, 76, 50), grey=rgb(128, 126, 116), pale=rgb(164, 160, 140))
GLOW_, PALER = rgb(255, 222, 78), rgb(255, 240, 140)


# ---------------------------------------------------------------- paint
def plastered(base, top=None, seed=3, bare=.5, brick=rgb(142, 96, 66), gain=1.25, foot=None, stain=.3, lime=.3):
    """Old plaster with large soft fields, off here and there so that one sees the bricks (bare: 0 to 1), with pale remains of lime. top: where rain begins to run down; foot: so high it is darker below. gain: what stands upright sees half of the sky, so it is painted brighter."""
    def paint(c):
        up = np.abs(c.N[:, 2]) < .6; c.lay(c.all, base, .95); blotch(c, 1.10, .86, .055, seed, .8); blotch(c, 1.07, .92, .2, seed + 2); c.lay(lime * up * step(.54, .68, cloud(c.P * V(1, 1, 1.4), .13, seed + 6, 4)), mix(base, rgb(214, 204, 180), .5)); c.lay(.42 * lime * up * step(.56, .7, cloud(c.P * V(1, 1, .6), .16, seed + 21, 4)), base * .5)
        n = cloud(c.P * V(1, 1, 1.25), .085, seed + 11, 3) + .05 * step(9, 1, c.z); k = .75 - .12 * bare; m = up * step(k, k + .035, n) * (bare > 0); held = c.col.copy(); row = np.floor(c.s / 1.7); c.lay(c.all, mix(brick, base, .3), .95); c.col = c.col * (.92 + .16 * men.noise(np.c_[np.floor(c.t / 3.2 + .5 * (row % 2)), row, row * 0] * 1., 1.37, seed))[:, None]; rows_of(c, dark=.16); c.col = held * (1 - m)[:, None] + c.col * m[:, None]
        c.col = c.col * (1 - .09 * up * (bare > 0) * band(k - .035, k + .005, n, .012))[:, None]; c.lay(.34 * up * step(6, .5, c.z + 3.5 * (cloud(c.P, .25, seed + 8, 2) - .5)), base * .58); top is not None and streaks(c, top, stain, base * .5, 9, seed)
        if foot: c.lay(.35 * up * step(foot + .25, foot - .25, c.z + .5 * (cloud(c.P, .3, seed + 9, 2) - .5)), base * .6)
        c.col = c.col * (1 + (gain - 1) * step(.8, .4, np.abs(c.N[:, 2])))[:, None]; c.col = c.col / np.maximum(c.col.max(1), 1)[:, None]
    return paint
def within(paint, roof):
    """The inner side of a house's walls: what stands above the roof is plastered, below it is a dark room. Through a hole one sees the wall behind it, and a pale one is no hole."""
    def both(c): paint(c); k = step(roof + .2, roof - .4, c.z); c.lay(k, rgb(27, 23, 19)); c.lies -= k
    return both
def aged(base, seed=8):
    """Stone along the edge of a roof: pale, in places dark from the rain."""
    return lambda c: (c.lay(c.all, base, .9), blotch(c, 1.08, .8, .12, seed, .8), c.lay(.45 * step(.52, .66, cloud(c.P, .16, seed + 3, 3)), base * .55), setattr(c, 'lies', c.lies - .25)) if not callable(base) else base(c)
def tarred(base, seed=5, seams=(12.5, 2), pale=None, bare=.1):
    """A roof of tar or beaten earth: calm, large soft fields, paler where feet go, the seams of what lies below, darker where water stands along the rim. bare: so much less sand and snow lies on it, or all roofs of the town are one."""
    def paint(c):
        c.lay(c.all, base * .93, .95); blotch(c, 1.16, .84, .05, seed, .9); blotch(c, 1.08, .92, .17, seed + 3, .8); c.lay(.5 * step(.60, .78, cloud(c.P, .09, seed + 8, 3)), pale if pale is not None else base * 1.3); joints(c, (seams[0], c.x + .3 * np.sin(c.y * .4), seams[1]), dark=.13, wide=.3); c.col = c.col * (1 - .18 * step(2.6, .2, c.edge))[:, None]; c.lies -= bare
    return paint


def tiled(base=rgb(150, 92, 46), pitch=1.7, row=2.1, bare=(), lath=rgb(70, 46, 28)):
    """Round tiles on a slope, which run down it. bare: (x, y, z, radius), where they have slid off the laths."""
    coat = tiles(base, pitch, row)
    def paint(c):
        a = unit(np.cross(V(0, 0, 1), c.LN) + 1e-12); c.t, c.s = (c.L * a).sum(1), (c.L * np.cross(c.LN, a)).sum(1); coat(c); c.col = c.col * (.93 + .14 * men.noise(np.c_[np.floor(c.t / pitch), np.floor(c.s / row), c.t * 0] * 1., 1.7, 5))[:, None]; n = cloud(c.L, .2, 9, 2)
        for x, y, z, r in bare: m = step(1.02, .98, np.hypot(np.round(c.t / pitch) * pitch - np.round((V(x, y, z) * a).sum(1) / pitch) * pitch, np.round(c.s / row) * row - (V(x, y, z) * np.cross(c.LN, a)).sum(1)) / r + .5 * (n - .5)); c.lay(m, lath); c.col = c.col * (1 - .5 * m * step(.5, .8, ridges(c.s, 2.1)))[:, None]; c.lies -= m * .6
        c.lies -= .12
    return paint


# ---------------------------------------------------------------- what closes an opening
def louvres(c, u, v, wide, high, colour, wings=2):
    """Slats in a frame, `wings` of them side by side"""
    a = u / wide * wings % 1 * wide / wings; e = np.minimum(np.minimum(a, wide / wings - a), np.minimum(v, high - v)); e = np.minimum(e, np.abs(v - high * .5) + .25); inside = step(.35, .55, e)
    c.lay(c.all, colour, .8); blotch(c, 1.1, .9, .2, 7); c.col = c.col * (1 + .12 * (1 - inside) - .34 * inside * ridges(v, .95) - .45 * np.exp(-(np.minimum(a, wide / wings - a) / .12) ** 2))[:, None]
@functools.cache
def shut(wide, high, colour='green', wings=2, light=False):
    """A window behind closed shutters. light: by night it comes through the slats."""
    def fill(c, u, v):
        louvres(c, u, v, wide, high, PAINTS[colour], wings); c.lies -= 1
        if light: c.glow = c.glow + GLOW_ * (.55 * ridges(v, .95) * step(.3, .6, np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v))))[:, None]
    return fill
@functools.cache
def glazed(wide, high, panes=(2, 2), light=True, frame='pale'):
    """Panes in a painted frame, dark by day."""
    def fill(c, u, v):
        glass(c, u, v, wide, high, panes, light, GLOW_); bar = c.rough > .6; c.lay(.85 * bar, PAINTS[frame] * .8)
    return fill
@functools.cache
def crossed(wide, high, light=True):
    """A small window of four panes behind stout pale bars, as the low houses have them"""
    def fill(c, u, v): bar = step(.44, .30, np.minimum(np.minimum(np.abs(u - wide / 2), np.abs(v - high / 2)), np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)) + .1)); c.lay(c.all, rgb(36, 36, 34), .5); c.lay(bar, rgb(202, 192, 162)); c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (1 - bar)[:, None])
    return fill
@functools.cache
def sash(wide, high, kind='plain', light=True, frame='brown'):
    """A window of two halves, one over the other. kind: `plain`, `blind` (drawn half way down), `up` (the lower half pushed up)."""
    def fill(c, u, v):
        glass(c, u, v, wide, high, (1, 1), light, PALER); col = PAINTS[frame]; m = high * (.5 if kind != 'up' else .62); e = np.minimum(np.minimum(u, wide - u), np.minimum(high - v, np.abs(v - m) + (9 * (v < m * .9) if kind == 'up' else 0))); bar = np.maximum(step(.62, .48, e), step(.3, .2, v))
        if kind == 'up': c.lay(.8 * step(m - .2, m - .5, v), DARK * .8)
        if kind == 'blind': k = step(m + .6, m + .8, v); c.lay(.85 * k, rgb(150, 126, 84) * (.92 + .1 * 1)); c.glow = c.glow * (1 - .35 * k)[:, None]
        c.lay(bar, col * .8); c.glow = c.glow * (1 - bar)[:, None]; c.lay(.35 * step(high - 1.5, high - .5, v), DARK)
    return fill
@functools.cache
def entry(wide, high, colour='pale'):
    """The way into a house of flats: a double door between two narrow panes, lit by night, under a dark lintel"""
    def fill(c, u, v):
        x = np.abs(u - wide / 2); w = wide * .28; d = high * .72; c.lay(c.all, PAINTS['grey'] * .6); pane = (x > w + .5) * (x < wide / 2 - .6) * band(2.2, d, v, .1) + (x < w - .4) * (x > .5) * band(d * .42, d - .7, v, .1); c.lay(step(w + .25, w, x) * (v < d + .4), PAINTS[colour]); c.lay(pane, rgb(44, 52, 56)); c.glow = c.glow + GLOW_ * (.7 * pane)[:, None]
        c.col = c.col * (1 - .5 * np.exp(-(x / .14) ** 2) * (v < d))[:, None]; c.lay(.5 * step(d + .8, d + 2, v), DARK); c.lies -= 1
    return fill
@functools.cache
def leaf(wide, high, colour='green', wings=2, light=0.):
    """A door of boards in `wings`, with cross pieces. light: from this share of its height on it is a window, lit by night"""
    def fill(c, u, v):
        a = u / wide * wings % 1 * wide / wings; e = np.minimum(np.minimum(a, wide / wings - a), np.minimum(v, high - v)); c.lay(c.all, PAINTS[colour], .8); blotch(c, 1.1, .88, .15, 9); joints(c, (1.1, a, 0), dark=.2, wide=.14)
        cross = sum(band(h - .5, h + .5, v / high * 10, .1) for h in (1.2, 5.2, 9.)); c.col = c.col * (1 + .14 * cross * step(.1, .3, e) - .5 * np.exp(-(np.minimum(a, wide / wings - a) / .13) ** 2) * (wings > 1))[:, None]; c.lies -= 1
        if light: m = step(high * light - .1, high * light + .1, v) * step(.45, .6, np.minimum(np.minimum(u, wide - u), np.abs(v - high * light) + .1)) * step(.14, .28, np.abs((u / wide * 4) % 1 - .5) * wide / 4 * -1 + wide / 8); c.lay(m, rgb(50, 62, 66)); c.glow = c.glow + GLOW_ * m[:, None]
    return fill
@functools.cache
def dark(wide, high, light=False):
    """An opening with nothing in it: the room behind it."""
    def fill(c, u, v): c.lay(c.all, DARK * .75); c.lay(.5 * step(1.6, 0, high - v), DARK * .4); c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (.8 * step(-.5, .6, v / high))[:, None])
    return fill


@functools.cache
def lattice(wide, high, light=True):
    """A window with a horseshoe over it behind a lattice of turned wood: a dark hole by day, all yellow by night but for its few stout bars"""
    def fill(c, u, v):
        x = np.abs(u - wide / 2); neck = high - wide / 2; stout = np.maximum(step(.34, .2, x), np.maximum(step(.34, .2, np.abs(v - neck)), step(.3, .18, np.abs(v - neck * .5)))); stout = np.maximum(stout, step(.55, .4, wide / 2 - x) * (v < neck)); f = np.minimum(np.abs((u / .95) % 1 - .5), np.abs((v / .95) % 1 - .5)) * .95; fine_ = step(.2, .1, f) * (v < neck)
        pinch = step(-.1, .1, .42 * wide - x); pinch = np.where(np.abs(v - neck) < .9, pinch, 1.); c.lay(c.all, rgb(30, 25, 21)); c.lay(.55 * fine_, rgb(66, 46, 30)); c.lay(.5 * step(neck + .2, neck + 1, v), DARK * .35); c.lay(.9 * stout, rgb(78, 52, 33)); c.lay(1 - pinch, TERRA * .8); c.lies -= 1
        if light: c.glow = c.glow + GLOW_ * (pinch * (1 - stout) * (1 - .3 * fine_))[:, None]
    return fill
@functools.cache
def trellis(wide, high, light=True):
    """A lattice of pale blue and cream tiles that closes an arch, as high as it is wide"""
    def fill(c, u, v):
        a, h = (np.abs((q / 2.1) % 1 - .5) * 2 for q in (u, v)); star = step(.62, .46, np.abs(a + h - 1)); c.lay(c.all, rgb(150, 168, 176)); c.lay(.9 * star, rgb(206, 200, 176)); c.lay(.85 * step(.34, .2, np.maximum(a, h)), rgb(62, 92, 120)); c.lay(.55 * step(high * .62, high, v), rgb(58, 66, 74)); edge = np.minimum(u, wide - u); c.lay(.7 * step(.7, .3, edge), rgb(40, 46, 52)); c.lies -= 1
        if light: c.glow = c.glow + GLOW_ * (.55 * (1 - .7 * star) * step(.5, .9, edge))[:, None]
    return fill
@functools.cache
def screen(wide, high, colour=(.50, .42, .37), light=True):
    """Woven cloth across an arch, in dull squares, in the shade of it"""
    def fill(c, u, v):
        k = (np.floor(u / 2.6) + np.floor(v / 2.6)) % 2; c.lay(c.all, V(*colour) * 1.0); c.lay(.5 * k, V(*colour) * V(.62, .74, .95)); c.lay(.6 * step(high * .5, high * .95, v), DARK * .8); c.lies -= 1; joints(c, (wide / 2, u, 0), dark=.4, wide=.25)
        if light: c.glow = c.glow + GLOW_ * (.42 * step(high * .9, high * .2, v))[:, None]
    return fill
@functools.cache
def bay(wide, high, light=True, down=1.5):
    """What stands in a tall pointed niche of cream stone: a carved pale field, in it a smaller pointed arch with its moulding and a closed door of pale olive wood, and over that a small window of pale tracery. down: so far its foot is in the ground, or one sees a bright sill before the door"""
    def fill(c, u, v):
        v, high_ = v - down, high - down; x = np.abs(u - wide / 2); field = rgb(198, 186, 146); c.lay(c.all, field); blotch(c, 1.06, .92, .2, 5); dw, dh = wide * .40, high_ * .56
        def far(w, h, r): k = np.clip((v - (h - r)) / r, 0, 1); return np.maximum(x - w * np.sqrt(np.clip(1 - k ** 1.5, 0, 1)), v - h)
        d = far(dw, dh, dw * 1.35); c.lay(.75 * band(.15, .75, d, .1), rgb(226, 216, 178)); c.lay(.6 * band(.75, 1.05, d, .1), rgb(112, 98, 64)); c.lay(.35 * step(.44, .3, np.abs(((u + v) / 1.5) % 1 - .5) + np.abs(((u - v) / 1.5) % 1 - .5)) * step(1.2, 1.5, d) * (v > dh * .55), rgb(140, 126, 88))
        inside = step(.15, 0, d); c.lay(inside, rgb(148, 133, 92)); joints_ = np.abs((u / .9) % 1 - .5) * .9; c.col = c.col * (1 - inside * (.13 * step(.14, .05, joints_) + .30 * np.exp(-(x / .16) ** 2) + .12 * band(dh * .30, dh * .36, v, .1)))[:, None]; c.lay(.85 * inside * band(-.75, -.02, d, .12) * step(dh * .42, dh * .55, v), rgb(44, 36, 22)); c.lay(.35 * inside * step(dh * .5, dh * .95, v), rgb(66, 54, 32))
        m = high_ * .735; w, h = wide * .25, high_ * .085; e = np.maximum(x - w, np.where(v > m, np.hypot(x, v - m) - w, m - h - v)); pane = step(-.05, -.2, e) * step(.12, .26, np.minimum(np.abs(x), np.abs(v - m))); c.lay(.8 * step(.5, .35, e), rgb(222, 214, 180)); c.lay(pane, rgb(74, 76, 68)); light and setattr(c, 'glow', c.glow + GLOW_ * (.9 * pane)[:, None]); c.lay(.22 * step(high_ * .86, high_, v), DARK); c.lies -= 1
    return fill


# ---------------------------------------------------------------- tiles and frames round doors and windows
INDIGO, MILK, TERRA = rgb(86, 94, 98), rgb(146, 150, 142), rgb(134, 96, 68)
def glazed_tiles(one=INDIGO, two=MILK, pitch=2.6, gain=1.15):
    """Small tiles in a pattern of stars that from afar is one dull colour"""
    def paint(c):
        a, h = (np.abs((q / pitch) % 1 - .5) * 2 for q in (c.t, c.s)); c.lay(c.all, one, .7); c.lay(.55 * step(.52, .40, np.abs(a + h - 1)), mix(one, two, .6)); c.lay(.6 * step(.42, .3, np.maximum(a, h)), two * .9); blotch(c, 1.08, .86, .15, 4); c.lay(.35 * step(3, 0, c.z), EARTH * .7); c.col = c.col * (1 + (gain - 1) * (np.abs(c.N[:, 2]) < .5))[:, None]
    return paint
@functools.cache
def _carved(wide, high, *tones): return carved_(wide, high, *(np.array(q) for q in tones))
def carved(wide, high, *tones): return _carved(wide, high, *(tuple(map(float, q)) for q in tones))
def carved_(wide, high, line, pale, field, mark=None):
    """A carved frame of pale stone round a gate: a dark line, a broad pale band with small marks in it, and a field of dull colour up to the arch, which has a pale ring of its own"""
    mark = line if mark is None else mark
    def plate(c):
        side = wide / 2 - np.abs(c.a); e = np.minimum(side, high - c.b); along = np.where(side < high - c.b, c.b, c.a + wide); c.lay(c.all, field); q = np.abs((c.a / 2) % 1 - .5) + np.abs((c.b / 2) % 1 - .5); c.lay(.30 * step(.34, .2, np.abs(q - .5)), pale); blotch(c, 1.06, .9, .2, 6); ring = c.edge * (e > 3.2) + 9. * (e <= 3.2)
        c.lay(.92 * band(.15, .95, ring, .08), pale); c.lay(.6 * band(.95, 1.3, ring, .08), line); c.lay(step(2.9, 2.7, e), pale); c.lay(.5 * step(2.9, 2.7, e) * step(.32, .2, np.abs((along / 1.5) % 1 - .5) + np.abs(e - 1.8) * .55), mark); c.lay(band(2.7, 3.05, e, .06), line); c.lay(step(.85, .7, e), line); c.lay(.3 * step(3, 0, c.z), EARTH * .7); c.col = c.col * (1 + .16 * (np.abs(c.N[:, 2]) < .5))[:, None]; c.lies -= .6
    return plate
def surround(b, places, wide, high, holes, one=INDIGO, two=MILK, field=None, out=.55, edge=1.7, skin=None):
    """A flat frame that stands out of a wall round openings. places: matrices as of `spot`, in the middle of its lower edge; holes: openings by their place in it (at, low .. high). skin: another paint for it (`carved`)"""
    rect = [(-wide / 2, 0), (wide / 2, 0), (wide / 2, high), (-wide / 2, high)]; loops = [o_loop(q, 1) + (q.at, q.low) for q in holes]; F = put((0, 0, out)); tile = glazed_tiles(one, two, 1.9)
    def plate(c):
        e = np.minimum(wide / 2 - np.abs(c.a), high - c.b); c.lay(c.all, field if field is not None else mix(one, two, .35), .8); blotch(c, 1.06, .9, .2, 6); held = c.col.copy(); tile(c); m = step(edge + .05, edge - .05, e)[:, None]; c.col = held * 1.12 * (1 - m) + c.col * m; c.lay(.8 * band(.0, .75, c.edge, .06) * (1 - m[:, 0]), two * .96); c.col = c.col * (1 - .28 * np.exp(-((e - edge) / .16) ** 2))[:, None]
    b.share([panel(F, rect, loops), rim(F, rect, out + .1)] + [rim(F, l, out + .1, False) for l in loops], skin or plate, places, fine=1.15)


# ---------------------------------------------------------------- walls
def spot(plan, z, side, at, high, lean=0., out=0., closed=True):
    """On the side `side` of walls round `plan` from z[0] to z[1], `at` from where it begins, at the height `high`."""
    o = toolbox.Outline(plan, z, closed, lean, (), 1); return o.frame(side) @ put((at, (high - z[0]) * o.slope, out))
def standing(b, places, x, y, z, paint=None, w=.15, **k):
    """The same small box at several places on walls (matrices as of `spot`)"""
    r = lambda h: [(x[0], y[0], h), (x[1], y[0], h), (x[1], y[1], h), (x[0], y[1], h)]; b.share(solid([r(z[0]), r(z[1])], w), b.painter(paint), places, **{'fine': .8, **k})
def left(plan, z, holes, hurt, lean=0., seed=1, closed=True):
    """Those of the windows that the wall still has where it is broken"""
    o = toolbox.Outline(plan, z, closed, lean, hurt, seed); return [q for q in holes if (o.top(q.side, np.linspace(q.at - q.wide / 2, q.at + q.wide / 2, 9)) > q.high + .5).all()]
def torn(paint, hurt, top, brick=rgb(142, 96, 66), scars=()):
    """A wall's paint, and where it is broken its bricks, paler along the edge: a hole and a roof are both dark from above. scars: (x, y, z, radius), where a shell has gone through a wall: painted."""
    def both(c):
        paint(c)
        for i, (x, y, z, r) in enumerate(scars):
            w = np.linalg.norm(c.P - V(x, y, z), axis=1) / (r * .86) + .9 * (cloud(c.P, .42, 51 + i, 3) - .5); c.lay(.9 * step(1.12, 1., w), brick * 1.1); c.lay(.3 * band(.84, .98, w, .05), brick * 1.3); c.lay(step(.86, .80, w), DARK * .5); c.glow = c.glow * step(1., 1.3, w)[:, None]; c.lies -= step(1., .8, w)
        for x, y, r, least in hurt:
            w = np.hypot(c.x - x, c.y - y) / r + .25 * (cloud(c.P, .35, 31, 2) - .5); m = step(1.32, 1.16, w) * step(least - 3, least + 1, c.z); edge = m * (c.N[:, 2] > .5) * (c.z < top - .7); c.lay(.8 * m, brick * .86); c.lay(.7 * edge, brick * (.9 + .5 * cloud(c.P, .8, 33, 2))[:, None])
    return both
def sills(b, plan, z, holes, lean=0., paint=SILL, over=.7, high=.7, out=.8):
    """A bar of pale stone below each window"""
    kinds = {}
    for q in holes: kinds.setdefault(round(q.wide, 1), []).append(spot(plan, z, q.side, q.at, q.low, lean))
    for wide, at in kinds.items(): standing(b, at, (-wide / 2 - over, wide / 2 + over), (-high, .05), (-.3, out), paint)
def wings(b, plan, z, holes, colour='green', lean=0., hangs=()):
    """The two wings of a shutter that stands open beside each of these windows. hangs: numbers of windows of which one has come off and hangs askew, the other is gone."""
    kinds = {}
    for n, q in enumerate(holes):
        w, h = q.wide / 2, q.high - q.low
        for s in (-1, 1):
            if n in hangs and s > 0: continue
            kinds.setdefault((round(w, 2), round(h, 2)), []).append(spot(plan, z, q.side, q.at + s * (q.wide / 2 + w / 2 + .1), (q.low + q.high) / 2, lean, .05) @ (np.eye(4) if n not in hangs else put((-.6, -1.2, .3), about('z', 17))))
    for (w, h), at in kinds.items(): standing(b, at, (-w / 2, w / 2), (-h / 2, h / 2), (0, .45), lambda c, w=w, h=h: louvres(c, c.a + w / 2, c.b + h / 2, w, h, PAINTS[colour], 1), .1, fine=1.)


# ---------------------------------------------------------------- roofs, and what stands on them
def roof_of(b, plan, z, top, thick=1.5, hurt=(), holes=(), paint=None, cope=None, over=.2, wave=.25, seed=5, below=None, r=.7):
    """The field of a flat roof at z inside walls that go up to `top`, and the coping on them. hurt: as the bites of the walls. holes: outlines, with rafters in them."""
    edge = aged(cope if cope is not None else COPE); line = shrink(plan, -over); gone = [(x, y, r_ * 1.02) for x, y, r_, h in hurt if h < top - .8]; runs_ = toolbox.runs(line, gone) if gone else None
    for path in [line] if runs_ is None else runs_: worn(b, path, (top - .9, top), thick + over * 2, 0, .35, 0, runs_ is None, (), wave, 9., r, edge, low=max(z, top - 1.4), seed=seed)
    M = put((0, 0, z)); low = [(x, y, r_ * .95) for x, y, r_, h in hurt if h < z]; field = bitten(shrink(plan, min(thick - .1, 1.)), low, 2); b.add([panel(M, field, holes)] + [rim(M, h, 1., False) for h in holes] + ([rim(M, field, 1.)] if low else []), paint)
    for h in holes: m, s = h.mean(0), np.ptp(h, axis=0) / 2; b.rods([((m[0] - s[0] * 1.15, m[1] + q * s[1], z - 1), (m[0] + s[0] * (1.15 if i != 1 else .2), m[1] + q * s[1] * .7, z - (1 if i != 1 else 5))) for i, q in enumerate((-.55, .05, .6))], .45, TIMBER * .7, 5)
def hip(b, x, y, z, high, over=.6, paint=None, ridge=None, holes={}, at=None, seed=1):
    """A roof of four slopes that meet in a point. holes: {number of the slope (0: -Y, 1: +X, 2: +Y, 3: -X): outlines in it, x along its eaves from the middle, y up it}"""
    c = np.array(box(x[0] - over, x[1] + over, y[0] - over, y[1] + over)); m = c.mean(0); top = V(*m, z + high); A = np.eye(4) if at is None else at; coat = paint if paint is not None else tiled()
    for i in range(4):
        a, e = V(*c[i], z), V(*c[(i + 1) % 4], z); mid = (a + e) / 2; u = unit(e - a); v = unit(top - mid); M = np.eye(4); M[:3, :3] = np.stack([u, v, np.cross(u, v)], 1); M[:3, 3] = mid; w, h = np.linalg.norm(e - a) / 2, np.linalg.norm(top - mid); mine = holes.get(i, []); b.add([panel(M, [(-w, 0), (w, 0), (0, h)], mine)] + [rim(M, q, .8, False) for q in mine] + [rim(M @ put((0, 0, 0)), [(-w, 0), (w, 0), (0, h)], .7)], coat, A, fine=1.1)
        b.add(soft(men.pipe([a + (0, 0, .15), top + (0, 0, .15)], [.55, .55], 6, up=(.01, .02, 1), close=(True, True)), True), ridge if ridge is not None else rgb(120, 78, 40), A, fine=.6)
def spout(b, plan, z, side, at, top, lean=0., foot=1., colour=ZINC * .72, size=(5., 2.4), broken=False, r=.5, to=None):
    """A hopper below the roof's edge, its pipe down the wall, and the bend at the ground. broken: its lower half is gone. to: the pipe goes across to there before it goes down."""
    p = lambda h, out, a=None: spot(plan, z, side, a if a is not None else at if to is None else to, h, lean, out)[:3, 3]; w, d = size; M = spot(plan, z, side, at, top, lean); coat = metal(colour, 4, .3)
    b.add(solid([[(x, h, o) for x, h in ((-w / 2, -2.9 * .55), (-.7, -2.9), (.7, -2.9), (w / 2, -2.9 * .55), (w / 2, 0), (-w / 2, 0))] for o in (0, d)], .15), coat, M, fine=.8)
    b.pipe([p(top - 2.6, .9, at)] + ([p(top - 5, .9, at), p(top - 9, .9)] if to is not None else []) + [p(14 if broken else foot + 1.6, .9), p(13 if broken else foot, 2.3)], r, coat, 6, False)
def reach(hurt, z, top, share=1.):
    """The bites of a house that goes up to `top`, as they are at the height z: (x, y, radius), for a floor or a band that ends there"""
    t = np.linspace(0, 1, 41); return [(x, y, r * share * (.45 + .55 * float(np.interp((z - h) / (top - h), t * t * (3 - 2 * t), t)))) for x, y, r, h in hurt if h < z]
def storey(b, plan, z, thick, hurt, top, **k):
    """One floor's part of a wall, or a band, from z[0] to z[1], which ends where the house is broken at this height"""
    gone = reach(hurt, sum(z) / 2, top); parts = toolbox.runs(flatly(plan), gone) if gone else None; tip = lambda p: (*p, 1.6, z[0] + .6)
    for path in [plan] if parts is None else parts: b.walls(path, z, thick, (), [] if parts is None else [tip(path[0]), tip(path[-1])], closed=parts is None, **k)
def belt_(b, plan, z, out, hurt=(), paint=None, thick=None):
    """A band of stone or wood that runs round a house, from z[0] to z[1], and ends where the wall is broken"""
    line = shrink(plan, -out); gone = [(x, y, r * 1.02) for x, y, r, h in hurt if h < z[1]]; left_ = toolbox.runs(line, gone) if gone else None
    for path in [line] if left_ is None else left_: b.walls(path, z, thick or out + .3, closed=left_ is None, paint=paint, w=.2)
def pieces(plan, gaps=(), gone=()):
    """What is left of a closed outline without `gaps`, (side, from, to) along it, and without circles (x, y, radius): open paths"""
    P = flatly(plan); n = len(P); q, ok, corner = [], [], []
    for i in range(n):
        d = P[(i + 1) % n] - P[i]; l = np.linalg.norm(d); cuts = [x for s, a, e in gaps if s == i for x in (a - .01, a + .01, e - .01, e + .01)]
        for t in sorted({*np.arange(0, l, .6), *cuts}):
            if 0 <= t < l: p = P[i] + d * t / l; q.append(p); ok.append(not any(s == i and a <= t <= e for s, a, e in gaps) and all(np.hypot(*(p - g[:2])) > g[2] for g in gone)); corner.append(t == 0)
    ok = np.array(ok)
    if ok.all(): return None
    k = np.nonzero(~ok)[0][0]; q, ok, corner = (q[k:] + q[:k], np.roll(ok, -k), np.roll(corner, -k)); edge = np.nonzero(np.diff(np.r_[0, ok, 0]))[0].reshape(-1, 2); return [np.array([q[i] for i in range(a, e) if corner[i] or i in (a, e - 1)]) for a, e in edge if e - a > 2]
def foot_(b, plan, high, out, gaps, hurt, top, paint):
    """A foot of tiles round a house, that leaves its doors free"""
    line = shrink(plan, -out); parts = pieces(line, [(s, a - .2, e + .2 + 2 * out) for s, a, e in gaps], reach(hurt, high * .6, top))
    for path in [line] if parts is None else parts: b.walls(path, (-1, high), out + .4, closed=parts is None, paint=paint, w=.2)
PALE_SHEET = rgb(190, 190, 182)
def cooler(b, at, size=(6, 5.4, 5.2), turn=0, paint=ZINC * .95, lean=None, fan=.74):
    """A box that cools the air, on two bars: slats round it, and a fan in its lid"""
    x, y, h = V(*size) / (2, 2, 1); coat = metal(paint, 5, .2); M = (np.eye(4) if lean is None else lean) @ put(at, turned(('z', turn)))
    def skin(c):
        coat(c); side = np.abs(c.LN[:, 2]) < .5; e = np.where(np.abs(c.LN[:, 0]) > .5, y - np.abs(c.b), x - np.abs(c.a)); on = side * band(.7, h - .9, c.c + h / 2 - .3, .1) * step(.6, .85, e); c.lay(on * (.3 + .45 * ridges(c.c, 1.)), DARK)
        q = np.hypot(c.a, c.b); r = min(x, y) * fan; top = c.LN[:, 2] > .5; c.lay(top * step(r, r - .2, q), DARK); c.lay(top * step(r - .25, r - .4, q) * step(.2, .5, np.sin(np.arctan2(c.b, c.a) * 4 + q)), IRON); c.lay(top * step(r * .3, r * .22, q), paint); c.lies -= .3 * top
    b.box((-x, x), (-y, y), (.3, h), skin, at=[M], w=.25, fine=1.2); b.box((-x * .8, x * .8), (-y * .9, -y * .6), (-.3, .35), IRON * .7, at=[M, M @ put((0, y * 1.5, 0))], w=.08, fine=.5)
def boxes_(b, places, size=(2.6, 1.7, 1.9), paint=ZINC):
    """Coolers that hang below windows: matrices as of `spot`"""
    w, h, d = size; standing(b, places, (-w / 2, w / 2), (-h, 0), (-.1, d), lambda c: (metal(paint, 4, .25)(c), c.lay(.6 * (c.LN[:, 2] > .5) * step(.55, .45, np.hypot(c.a + w * .12, c.b + h / 2)) , DARK)), .12)
def bench(b, at, size=(7, 3.6, 2.6), turn=0, colour=rgb(150, 136, 104)):
    """A cage of slats that stands on a roof, for hens or for wood"""
    w, l, h = size
    def slats(c): c.lay(c.all, colour, .9); q = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a); c.lay(.75 * step(.42, .58, ridges(q, 1.25)) * band(.35, h - .4, c.c + h / 2, .1) * (np.abs(c.LN[:, 2]) < .5), DARK); c.lay(.3 * step(.42, .58, ridges(c.b, 1.2)) * (c.LN[:, 2] > .5), colour * .5)
    b.box((-w / 2, w / 2), (-l / 2, l / 2), (0, h), slats, at=[put(at, turned(('z', turn)))], w=.15)
def hatch(b, at, size=4.6, high=1.5, turn=0, paint=ZINC * .8):
    """A lid over a shaft: a low frame, and a plate that slopes a little. Dark under its edge."""
    x, y, z = at; M = put(at, turned(('z', turn))); s = size / 2; coat = metal(paint, 6, .35)
    def plate(c): coat(c); top = c.LN[:, 2] > .6; e = np.maximum(np.abs(c.a), np.abs(c.b)); c.col = c.col * (1 - .32 * top * band(s * .60, s * .78, e, .12) + .10 * top * step(s * .58, s * .5, e))[:, None]
    b.box((-s * .84, s * .84), (-s * .84, s * .84), (-.5, high - .3), paint * .5, at=[M], w=.1, fine=.6); b.add(solid([[(-s, -s, h), (s, -s, h), (s, s, h), (-s, s, h)] for h in (high - .55, high)], .2), plate, M)
def cloths(b, a, e, sizes, sag=.8, colours=(CREAM * .98, rgb(150, 74, 58), rgb(206, 200, 184), rgb(92, 116, 132)), seed=2):
    """What hangs on a line from a to e: (from, wide, high) along it. Seen from both sides."""
    a, e = V(*a), V(*e); long = np.linalg.norm(e - a); d = (e - a) / long; o = unit(np.cross(d, up_)); at = lambda t: a + d * t - up_ * sag * 4 * (t / long) * (1 - t / long); g = np.random.default_rng(seed)
    for i, (t, w, h) in enumerate(sizes):
        u = np.linspace(0, 1, 5); k = g.uniform(-.5, .5); net = np.stack([np.array([at(t + w * q) + o * (k * s * s * (.4 + .6 * np.sin(3 * q + i)) + .15 * np.sin(q * 9 + i) * s) - up_ * h * s for q in u]) for s in (0, .5, 1)]); n = men.normals(net, False); colour = colours[i % len(colours)]
        b.add([Sheet(*(lambda g_: (g_.at, g_.normal * m, g_.flat, g_.tri, g_.edge))(grid(net, n))) for m in (1, -1)], lambda c, colour=colour: (c.lay(c.all, colour, .95), blotch(c, 1.06, .9, .3, 3), setattr(c, 'lies', c.lies - 1)), fine=.8)
def washing(b, a, e, high, sizes, pole=.22, **k):
    """Two poles on a roof and a line between them with cloths."""
    a, e = V(*a), V(*e); b.rods([(p - up_ * .4, p + up_ * high) for p in (a, e)], pole, TIMBER, 5); q = np.linspace(0, 1, 7); top = lambda p: p + up_ * (high - .25); sag = k.get('sag', .8); b.tube([top(a) + (top(e) - top(a)) * t - up_ * sag * 4 * t * (1 - t) for t in q], .1, IRON * .8, 3, fine=.3); cloths(b, top(a), top(e), sizes, **k)
def barrel(b, at, r=1.9, high=3.6, colour=ZINC * .9):
    """A tank for water, of sheet"""
    def skin(c): metal(colour, 3, .3)(c); q = np.hypot(c.b, c.c); top = c.LN[:, 0] > .5; c.lay(.45 * top * band(r * .30, r * .42, q, .1), IRON); c.col = c.col * (1 - .16 * sum(band(h - .2, h + .2, c.a, .15) for h in (high * .33, high * .66)) * ~top)[:, None]
    b.round([(0, r), (high - .3, r), (high, r * .9), (high + .15, 0)], put(at, UP), skin, 14, w=.12)
def mat(b, at, size, turn, one=rgb(136, 66, 52), two=rgb(180, 154, 110)):
    w, l = size; M = put(at, turned(('z', turn)))
    def paint(c): e = np.minimum(w / 2 - np.abs(c.a), l / 2 - np.abs(c.b)); c.lay(c.all, one, .95); c.lay(band(.5, 1., e, .1) + band(.35, .6, np.abs((c.b / 2.4 % 1) - .5) * 2, .1) * step(1.2, 1.4, e), two); blotch(c, 1.06, .9, .3, 4)
    b.box((-w / 2, w / 2), (-l / 2, l / 2), (0, .2), paint, at=[M], w=.06)


# ---------------------------------------------------------------- what is broken
def pile(b, at, r, high, colour, seed=1, n=16, size=(1.2, 3.4), rows=5, cols=15):
    """What was a wall: a low uneven mound of its dust and stones, with pieces of it on top and around."""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); a = np.arange(cols) * 2 * np.pi / cols; net = []
    for i, q in enumerate(np.linspace(1, 0, rows)): k = q * (g.uniform(.72, 1.12, cols) if 0 < i < rows - 1 else np.full(cols, 1.) if i else g.uniform(.85, 1.15, cols)); h = high * (1 - q ** .8) * (g.uniform(.55, 1.25, cols) if 0 < i < rows - 1 else 1) - .5 * (i == 0); net.append(np.stack([at[0] + np.cos(a) * rx * k, at[1] + np.sin(a) * ry * k, at[2] + np.broadcast_to(h, cols)], -1))
    def dust(c):
        c.lay(c.all, colour * .8, .95); blotch(c, 1.2, .72, .35, seed, .9)
        for size, part in ((2.4, .8), (1.2, .5)): joint, who = toolbox.splinters(c, size, seed + int(size * 7)); there = (who > 1 - part) * 1.; c.col = c.col * (1 - .34 * there * joint)[:, None]; c.lay(.62 * there * step(.55, .15, joint), colour * (.66 + .5 * (who - 1 + part) / part)[:, None])
        c.lies -= .35
    b.add(soft(np.array(net), True), dust, fine=.7); b.chunks(at, (rx * .95, ry * .95), n, size, lambda c: (c.lay(c.all, colour * 1.18, .9), blotch(c, 1.1, .8, .4, seed)), high=high * .8, seed=seed + 3); b.chunks((at[0], at[1], at[2] + .1), (rx * 1.6, ry * 1.6), max(5, n // 2), (.6, 1.5), colour * 1.1, seed + 20)
def grimy(b, top, much=.55, reach=1., seed=8, level=.36):
    """Said once at the end of a house that was hit: soot where b.soot says that it has burnt, in tongues that go up twice as far as down, with ash that the wind has drawn on what is level; and everywhere dirt, clouds of it on the roofs, dark that has run down from the edge of the roof. level: how much of that dirt there is on what is level. top: how high that is, a number or f(P). Then b.soot is empty, for the toolbox would lay its round clouds there, and clean walls between black spots are a cow."""
    fires, b.soot = list(b.soot), []; way = np.eye(4)
    def over(paint):
        def skin(c):
            paint(c); w = step(.8, .5, np.abs(c.N[:, 2])); P = c.P; run, wave, fine = cloud(P * V(1, 1, .10), .5, seed, 3), cloud(P * V(1, 1, .42), .16, seed + 3, 3), cloud(P, .9, seed + 6, 2); blown = cloud(np.c_[(c.x + .7 * c.y) * .30, c.y - .7 * c.x, c.x * 0], .26, seed + 9, 3); k = np.full(len(c.x), -1.); high = top(P) if callable(top) else top
            for x, y, z, r in fires: r = r * reach; h, d = np.hypot(c.x - x, c.y - y) / r, (c.z - z) / r; k = np.maximum(k, 1 - np.where(w > .5, np.hypot(h * (1 + .35 * np.clip(d, 0, 1.5)), np.where(d > 0, d / 1.8, d / -.85)), np.hypot(h, d)))
            k = np.clip(k, -1, .8) + np.where(w > .5, 2.1 * (run - .5), 1.25 * (blown - .5)) + (.7 + .8 * w) * (wave - .5) + .6 * (fine - .5); film, core = step(-.25, .75, k), .9 * step(.44, 1.0, k)
            rain = step(15, 0, high - c.z + 22 * (run - .42)) * (c.z > 2); clouds = np.clip(.46 + 2.7 * (wave - .48) + .7 * (fine - .5), 0, 1); foot = step(7, 0, c.z + 5 * (wave - .5)); dirt = much * np.clip(w * (.42 * clouds + .62 * rain + .3 * foot) + (1 - w) * level * (.34 + .5 * clouds + .9 * (blown - .5)), 0, 1.05)
            c.col = c.col * (1 - dirt[:, None] * V(.56, .60, .64)) * (1 - film[:, None] * V(.50, .54, .57)); c.col = mix(c.col, np.minimum(SOOT * (.7 + .8 * fine)[:, None], c.col), core); c.glow = c.glow * (1 - .55 * core)[:, None]; c.lies -= .34 * film + .38 * core + .16 * dirt
        return skin
    for p in b.pieces: p.paint = over(p.paint)
def flaked(paint, pale=rgb(210, 196, 166), much=1., seed=3, flat=True):
    """A wall or a roof that was hit: its plaster has come off in patches with sharp pale edges, and one sees the lime below"""
    def skin(c):
        paint(c); w = np.abs(c.N[:, 2]) < .6; n = cloud(c.P * V(1, 1, 1.5), .25, seed + 50, 2) + .16 * (cloud(c.P, .8, seed + 51, 2) - .5); k = .635 - .05 * much; m = step(k, k + .012, n) * (1 if flat else w); rim_ = band(k - .016, k + .004, n, .006) * (1 if flat else w); c.lay(.6 * rim_, c.col * .45); c.lay(.9 * m, pale * (.80 + .26 * cloud(c.P, .5, seed + 52, 2))[:, None] * (1 + .12 * w)[:, None]); c.col = np.clip(c.col, 0, 1)
    return skin
def sunny(paint, k):
    """For what lies back in a wall and is light all the same: the shade that the toolbox lays there is taken back"""
    def skin(*a): paint(*a); c = a[0]; c.col = c.col * k; c.col = c.col / np.maximum(c.col.max(1), 1)[:, None]
    return skin
def strewn(b, places, colour, seed=3, size=(1.2, 3.2)):
    """(x, y, radius or (along x, along y), how high, how many pieces): rubble before the foot of a wall, and broken pieces that lie farther out."""
    for i, (x, y, r, high, n) in enumerate(places): pile(b, (x, y, 0), r, high, colour, seed + i, n, size)


# ---------------------------------------------------------------- the second half of these towns (arab_shops, arab_cubes, arab_domes, arab_small, arab_khan, and those of arab_courts in other colours)
HOUSES.update(cbmogdis03='arab_shops', cbmogdis04='arab_shops', cbthouse16='arab_cubes', cbthouse15='arab_cubes', cbthouse17='arab_domes', cbtdome='arab_domes', cbthouse13='arab_khan', cbtsmlapt='arab_small', cbtarchse='arab_small',
              cbthouse11='arab_sisters', cbthouse05='arab_sisters', cbthouse09='arab_sisters', cbthouse12='arab_sisters', cbthouse03='arab_sisters')
# Not each of them has all 24 models: the ends of the names of those that it has
ENDS = dict(cbthouse16='d e r g dg n dn ng dng s ds es rs sn dsn', cbthouse15='d e r g dg n dn s ds es rs dsn', cbthouse17='d e r g dg n dn s ds es rs dsn', cbthouse13='d e r g dg n dn en ng dng s ds es rs sg dsg sn dsn esn dsng',
            cbtsmlapt='d e r g gd n dn en gn gdn', cbtarchse='d e r g gd n dn en ng dng gdn', cbtdome='d e r g gd n dn en gn gdn')
# These get files of their own, in the states held and held_damaged, as soon as soldiers sit in them: in six the sandbags are of one piece with the house then; on the others the original nails boards over shop windows and doors, by which one sees from above that they are held, and its bags stay
OF_ONE_PIECE = 'cbthouse16', 'cbthouse15', 'cbthouse17', 'cbtsmlapt', 'cbtarchse', 'cbtdome'
HELD = *OF_ONE_PIECE, 'cbmogdis03', 'cbmogdis04', 'cbthouse05', 'cbthouse11', 'cbthouse09', 'cbthouse12', 'cbmogdis07', 'cbmogdis06', 'cbthouse10', 'cbthouse06'
HOUSES.update({house: HOUSES[house] + ' whole damaged ruin rubble held held_damaged' for house in HELD})
# What of the game's stays when soldiers hold one of the others, beside the pole with its flag and the lines of the army's colour
numbered = lambda name, *a: ' '.join(f'{name}{i:02}' for i in a)
KEEPS = dict(cbmogdis03='HOUSECOLOR ' + numbered('SNDBG_D', *range(3, 8)), cbmogdis04=numbered('SNDBG_D', *range(3, 8)), cbthouse13='06_BAGS', cbthouse11='HOUSECOLOR SANDBAGS SNDBG1 SNDBG2 ' + numbered('SNDBG', *range(3, 9)), cbthouse05='SNDBG1 ' + numbered('SNDBG', 4, 5, 6, *range(17, 27)),
             cbthouse09='HOUSECOLOR SNDBG2 ' + numbered('SNDBG', 3, 4, 5, 6), cbthouse12='HOUSECOLOR SNDBG1 SNDBG2 ' + numbered('SNDBG', *range(3, 11)), cbthouse03='SNDBG SNDBG1 SNDBG2 SNDBG3 SNDBG21 ' + numbered('SNDBG', 4, 5, 6, *range(8, 17)), **dict.fromkeys(OF_ONE_PIECE, ''))
of_others = stays
def stays(house): return ['POLE', *(f'HOUSECOLOR0{i}' for i in range(1, 5)), *KEEPS[house].split()] if house in KEEPS else of_others(house)
def forms(house, state):
    """In whose place a file stands, for a house that has not all the models, or has one for its soldiers"""
    men, kind = state.startswith('held'), dict(whole='', damaged='d', ruin='e', rubble='r', held='', held_damaged='d')[state]
    return [f'{house}_{q}'.rstrip('_') for q in ('', *ENDS[house].split()) if ''.join(k for k in q if k in 'der') == kind and ('g' in q) == men or (house not in HELD and 'g' in q and ''.join(k for k in q if k in 'der') == kind)]
def plain_(state): return {'held': 'whole', 'held_damaged': 'damaged'}.get(state, state)
of_both = names
def names(house, state):
    """As above, and where soldiers have a file of their own, each of the two names only its own models"""
    return [q for q in of_both(house, plain_(state)) if house not in HELD or ('g' in q[len(house):]) == state.startswith('held')]
# ---------------------------------------------------------------- how masonry breaks: stone by stone
smooth_top, smooth_columns = toolbox.Outline.top, toolbox.Outline.columns
def steps_of(o, i, course=1.9):
    """What bites leave of the side i: places along it and its height there, in steps of whole courses, each of another width, none quite level. At a corner both its sides are as high, for that height goes by the place alone."""
    held = o.__dict__.setdefault('steps', {})
    if i in held: return held[i]
    L, g = o.long[i], np.random.default_rng(o.seed * 17 + i); s = np.linspace(0, L, max(2, int(L / .5) + 1)); H = smooth_top(o, i, s); gone = H < o.z1 - .4; line = [(0., o.z1)]
    def level(h, u): h = max(o.z0 + round((h - o.z0) / course) * course, min((q[3] for q in o.bites if np.linalg.norm(o.P[i] + o.d[i] * u - q[:2]) < q[2] * 1.6), default=h)); return o.z1 if h > o.z1 - .6 else max(h, o.z0 + .4)          # never lower than the bite says: a window may lie just below
    for a, e in np.nonzero(np.diff(np.r_[0, gone, 0]))[0].reshape(-1, 2):
        ua, ue = s[a], s[e - 1]; cuts, last = [ua], None; ua > 0 and line.append((ua - .05, o.z1))
        while cuts[-1] < ue - 1e-6: w = g.uniform(1.6, 4.8) + (1.4 if cuts[-1] == 0 else 0); cuts.append(ue if cuts[-1] + w > ue - (3. if ue > L - .01 else 1.6) else cuts[-1] + w)
        for u, v in zip(cuts, cuts[1:]):
            h = level(H[0] if u == 0 else H[-1] if v > L - .01 else np.interp(np.linspace(u, v, 5), s, H).mean() + g.uniform(-1.2, .6), (u + v) / 2); tilt = g.uniform(0, .5, 2) * (h < o.z1) * ((u > 0), (v < L - .01))
            if u == 0: line = []
            if h == last: line[-1] = (v - .05 * (v < L - .01), h + tilt[1]); continue
            line += [(u + .05 * (u > 0), h + tilt[0]), (v - .05 * (v < L - .01), h + tilt[1])]; last = h
        if ue < L - .01: line.append((ue + .05, o.z1))
    if line[-1][0] < L - .1: line.append((L, o.z1))
    q = np.array(line if len(line) > 1 else line + [(L, o.z1)]); held[i] = q[np.r_[True, np.diff(q[:, 0]) > 1e-3]]; return held[i]
def stepping(o): return getattr(getattr(House, 'now', None), 'stepped', False) and len(o.bites) > 0 and o.z1 - o.z0 > 5
def top(o, i, u):
    if not stepping(o): return smooth_top(o, i, u)
    q = steps_of(o, i); return np.interp(np.atleast_1d(u), *q.T)
def columns(o, i, a, b):
    if not stepping(o): return smooth_columns(o, i, a, b)
    q, L = steps_of(o, i), o.long[i]; u = np.r_[a, q[(q[:, 0] > a + .2) & (q[:, 0] < L - b - .2), 0], L - b]; return u, o.top(i, u)
toolbox.Outline.top, toolbox.Outline.columns = top, columns; level_grid = toolbox.grid
def facets(at, normal, hard=((), ())):
    """The broken upper edge of a wall: each step lies level and each riser stands, where the toolbox lights all of it as if it lay level"""
    if at.shape[0] != 3 or at.shape[1] < 3 or normal[1:, :, 2].min() < .999 or np.ptp(at[1, :, 2]) < .5: return level_grid(at, normal, hard)
    c = np.repeat(np.arange(at.shape[1]), 2)[1:-1]; P, N = at[:, c], np.array(normal[:, c]); d = P[1, 1::2] - P[1, ::2]; flat_ = np.linalg.norm(d[:, :2], axis=1); steep = np.abs(d[:, 2]) > .6 * flat_; way = unit(np.c_[d[:, :2], flat_ * 0] + 1e-9); n = unit(np.c_[way[:, :2] * -d[:, 2:], flat_]); N[1:, ::2][:, steep] = n[steep]; N[1:, 1::2][:, steep] = n[steep]; return level_grid(P, N, hard)
House.stepped, walls_of = True, House.walls
def walls(b, *a, **k):
    """As above, and where they are broken they break in steps along their courses"""
    toolbox.grid = facets
    try: walls_of(b, *a, **k)
    finally: toolbox.grid = level_grid
House.walls, scarred = walls, torn
def torn(paint, hurt, top, brick=rgb(142, 96, 66), scars=()):
    """A wall's paint, its `scars` as above, and along its broken edge its stones, one bared three courses deep and the next not at all, no two of one tone; the same on the steps, some of which are black"""
    rest = scarred(paint, (), top, brick, scars)
    def skin(c):
        rest(c)
        if not len(hurt): return
        t = np.where(np.abs(c.N[:, 0]) > .6, c.y, c.x); row = np.floor(c.z / 1.9); who = lambda k: men.noise(np.c_[np.floor(t / 3.1 + .5 * (row % 2)), row, row * 0] * 1., 1.37, k); d = np.full(len(c.x), 99.)
        for x, y, r, least in hurt: q = np.hypot(c.x - x, c.y - y) / r; edge = least + (top - least) * step(.45, 1, q); d = np.minimum(d, np.where(q < 1, np.maximum(edge - c.z, 0), np.hypot((q - 1) * r, np.maximum(least + (top - least) * .7 - c.z, 0))))
        level = c.N[:, 2] > .5; upright = np.abs(c.N[:, 2]) < .5; tone = mix(brick, V(1, 1, 1) * brick.mean(), .3) * (.50 + .55 * who(7))[:, None]; m = upright * step(.35, -.35, d - 6.5 * np.maximum(who(5) - .42, 0)) + level * step(4, 2.4, d); m = np.clip(m * (c.z < top - .7), 0, 1)
        c.lay(.88 * m, tone); joint = np.minimum(np.abs(c.z / 1.9 - np.round(c.z / 1.9)) * 1.9, np.abs((t / 3.1 + .5 * (row % 2)) - np.round(t / 3.1 + .5 * (row % 2))) * 3.1); c.col = c.col * (1 - .34 * m * upright * step(.3, .1, joint))[:, None]; c.lay(.7 * m * level * (who(9) > .6), SOOT); c.lies -= .4 * m * level
    return skin
def spared(b, plan, z, openings, hurt, closed=True, when=('damaged',)):
    """Doors, gates and shop fronts of a house that was hit: every one of them is still there. A bite that reaches one would leave a smooth wall in its place, so then the house is not made at all."""
    still = left(plan, z, openings, hurt, closed=closed)
    if b.state in when and len(still) < len(openings): raise ValueError(f'{b.replaces[0]}: a bite takes away the door or front at {[(q.side, q.at) for q in openings if q not in still]}: move it, or end it above {max(q.high for q in openings) + .6:.1f}')
    return still
class Home(House):
    """A house of the second half. What state it is in says b.state as ever, also when soldiers hold it: that says b.held."""
    def __init__(b, house, coat, state, gone=(), points=512):
        super().__init__(house, coat, plain_(state), gone, points); b.held = state.startswith('held')
        b.replaces = forms(house, state) if house in ENDS else names(house, state)
def coursed(base, high=1.9, wide=3.6, seed=4, much=.16, bare=.3, lime=.4, top=None, gain=1.22, light=None, seam=.2, hide=.5):
    """A wall of dressed stones laid in courses, each of its own tone, that from afar is one calm sandstone; in places a smooth old skin lies over it. light: the colour of the paler stones."""
    coat = plastered(base, top, seed, 0, base, gain, None, .3, lime)
    def paint(c):
        coat(c); up = np.abs(c.N[:, 2]) < .6; row = np.floor(c.s / high); q = np.c_[np.floor(c.t / wide + .5 * (row % 2)), row, row * 0] * 1.; over = 1 - bare * step(hide, hide + .12, cloud(c.P, .1, seed + 15, 3)); n = men.noise(q, 1.37, seed); c.col = c.col * (1 + up * over * much * (n - .5) * 1.3)[:, None]; c.lay(.3 * up * over * (n > .8), light if light is not None else mix(base, rgb(222, 204, 160), .5)); held = c.col.copy(); joints(c, (high, c.s, 0), (wide, c.t + wide / 2 * (row % 2), 0), dark=seam, wide=.17); c.col = held + (c.col - held) * (up * over)[:, None]
    return paint
def cracked(paint, where=.5, seed=3, colour=rgb(96, 88, 82)):
    """Old plaster that has cracked: a few long fine lines, and none where it is hale"""
    def both(c): paint(c); up = np.abs(c.N[:, 2]) < .6; n = cloud(c.P * V(1, 1, .8), .045, seed + 31, 4); c.lay(.62 * up * step(.006, .002, np.abs(n - .5)) * step(where, where + .1, cloud(c.P, .06, seed + 37, 2)), colour)
    return both
@functools.cache
def panes_(wide, high, frame='blue', light=True, leaves=2):
    """A narrow window with a round head: dark above, below two small shutters of dull blue that are half shut"""
    def fill(c, u, v):
        m = high * .62; c.lay(c.all, rgb(30, 30, 30), .5); low = step(m + .1, m - .1, v); c.lay(low, mix(PAINTS[frame], rgb(104, 128, 130), .35)); c.col = c.col * (1 - .38 * low * ridges(v, 1.) - .5 * np.exp(-((u - wide / 2) / .14) ** 2) * low * (leaves > 1) - .5 * np.exp(-((v - m) / .15) ** 2))[:, None]; c.lies -= 1
        if light: c.glow = c.glow + GLOW_ * (step(m - .1, m + .3, v) * .95 + .30 * low * ridges(v, 1.))[:, None]
    return fill
def pair(side, at, low, wide=2.7, high=5.6, apart=3.3, frame='blue', light=True, deep=.9, lit_=True):
    """Two narrow windows side by side with a slender pier between them"""
    return [opening(side, at + s * apart / 2, wide, low, low + high, wide * .5, deep, panes_(wide, high, frame, light) if lit_ else smashed(wide, high, light, 'grey', 2 + s, arch=1, shutter=frame), .0) for s in (-1, 1)]
def few(o, slope):
    """A narrow window's round head has five corners in place of nine: nobody counts them, and a house has forty of them"""
    if o.arch <= 0 or o.wide > 3.6: return any_(o, slope)
    a, h, r = o.wide / 2, o.high - o.low, o.arch; return flatly([(-a, 0), (a, 0)] + [(a * math.cos(s), h - r + r * math.sin(s)) for s in np.linspace(0, np.pi, 5)]) * (1, slope)
any_ = toolbox.o_loop; toolbox.o_loop = few
hump = lambda h: math.sin(math.pi * min(max(h, 0), 1.))
def gloom(c): c.lay(c.all, rgb(30, 26, 21)); blotch(c, 1.3, .7, .15, 4); c.lies -= 1
def yields(b, xs, ys, rows, high, to, aside=lambda x, y, h: (0, 0), over=None, rough=.35, seed=3, at=None):
    """A house in ruins as it gives way (`gives`). rows: at the crossings of the lines xs and ys so far its roof has come down, from the front to the back. high: the heights at which it folds; to: where all of that is reached. aside(x, y, h): how far it is pushed aside, h from 0 at the ground to 1 up there. over(x, y, z): so much more for what stands on the roof. at: the lines (xs, ys) along which it is really folded, where fewer are enough: each costs its triangles."""
    T = table(xs, ys, *rows)
    def f(x, y, z): h = max(z, 0) / to; q = aside(x, y, h); o = over(x, y, z) if over and z > to else (0, 0, 0); return q[0] + o[0], q[1] + o[1], T(x, y) * min(h, 1.) + o[2]
    gives(b, *(at or (xs, ys)), high, f, rough, seed)
def heaps(b, places, colour, seed=3):
    """`strewn` for half the triangles, and its pieces lie nearer to the wall"""
    for i, (x, y, r, high, n) in enumerate(places): pile(b, (x, y, 0), np.broadcast_to(r, 2) * .84, high, colour, seed + i, max(6, int(n * .62)), rows=5, cols=12)
def toppled(b, plan, top, lean=(3., -2.), much=.62):
    """The end of a house of which only stumps and heaps are left: dark from the fire, and its walls out of the upright"""
    grimy(b, top, much); P = flatly(plan); (x0, y0), (x1, y1) = P.min(0), P.max(0); m = (x0 + x1) / 2; gives(b, (x0, m, x1), (y0, y1), (0, top, top + 12), lambda x, y, z: (lean[0] * (1 if x < m else -.3 if x > m else .4) * min(z / top, 1.4), lean[1] * (1 if y > y0 else -.4) * min(z / top, 1.4), 0), .5, 5)
def toned(b, since, much):
    """All that has been built since b.pieces had so many entries becomes darker, or paler, by this"""
    def over(paint):
        def skin(c): (paint(c) if callable(paint) else b.painter(paint)(c)); c.col = c.col * much
        return skin
    for p in b.pieces[since:]: p.paint = over(p.paint)
SACKS = rgb(150, 138, 104)
PAINTS.update(ochre=rgb(146, 116, 52), red=rgb(122, 62, 42), teal=rgb(50, 78, 84))
def manned(b, runs_, rows=4, high=1.42, **k):
    """Sandbags that soldiers have laid before the foot of a house: runs_, each (x0, y0, x1, y1) or a longer path"""
    for q in runs_: bags(b, [(q[i], q[i + 1]) for i in range(0, len(q), 2)], rows, high=high, colour=SACKS, inner=False, **k)

# ---------------------------------------------------------------- more of what the second half has
import copy
HELD_BY = ('P', 'N', 'x', 'y', 'z', 't', 's')
def as_wall(paint, base=0., shade=.92):
    """A wall's paint for a piece of it that leans or lies: painted as it stood, with its courses, stains and bands, its foot at the height `base` of the house"""
    def skin(c):
        q = copy.copy(c); L, N = c.L, c.LN; q.P = np.c_[L[:, 0], -L[:, 2], L[:, 1] + base]; q.N = np.c_[N[:, 0], -N[:, 2], N[:, 1]]; q.x, q.y, q.z = q.P.T; q.t, q.s = np.where(np.abs(N[:, 0]) > .7, L[:, 2], L[:, 0]), L[:, 1] + base; paint(q); c.__dict__.update({k: v for k, v in q.__dict__.items() if k not in HELD_BY}); c.col = c.col * shade
    return skin
def burnt(paint, much=.5, seed=3, size=.085):
    """What has burnt as the ruins of 2003 have: great black patches with a soft brown edge on what is still pale. much: 0 to 1, how much of it is black"""
    def skin(c):
        paint(c); n = cloud(c.P * V(1, 1, .8), size, seed + 70, 4) + .10 * (cloud(c.P, .8, seed + 71, 2) - .5); k = .635 - .26 * much; film, core = step(k - .10, k + .03, n), step(k, k + .035, n); c.col = c.col * (1 - .55 * film[:, None] * V(.84, .93, 1.)); c.lay(.93 * core, SOOT * (.62 + .5 * cloud(c.P, .5, seed + 72, 2))[:, None]); c.lies -= .5 * core; c.glow = c.glow * (1 - core)[:, None]
    return skin
def all_burnt(b, much, seed=3, since=0, size=.085, spare=()):
    """Everything that stands there has burnt so, but for the pieces in `spare`"""
    for i, p in enumerate(b.pieces[since:]): i in spare or setattr(p, 'paint', burnt(p.paint, much, seed, size))
def lobed(one, pale, field, low, high, pitch=3.6, up=lambda c: c.z):
    """The ornament of this town: dark lobed shapes that hang from the upper edge of a band and stand on its lower one, each with a pale outline, close side by side, and small crosses between them"""
    def paint(c):
        h = (high - low) / 2; e = h - np.abs(up(c) - (low + high) / 2); u = np.abs((c.t / pitch) % 1 - .5) * pitch; r = min(pitch * .34, h * .40); d = np.minimum.reduce([np.hypot(u, e - r * 1.25) - r * .58, np.hypot(u - r * .72, e - r * .55) - r * .46, np.maximum(u - r * .36, e - r * 1.2)]); c.lay(c.all, field, .9); blotch(c, 1.10, .84, .14, 5); c.lay(.85 * step(.46, .26, d), pale); c.lay(step(.10, -.10, d), one); v = pitch / 2 - u; c.lay(.8 * step(.34, .18, np.minimum(v, np.abs(e - h)) + .25 * np.maximum(v, np.abs(e - h))), one); c.lay(.9 * step(.34, .2, e), pale); c.col = c.col * (1 + .14 * (np.abs(c.N[:, 2]) < .6))[:, None]
    return paint
BOARD, OLD_PLANK = rgb(214, 138, 44), rgb(128, 114, 92)
def boarded(b, plan, z, openings, bites=(), colour=BOARD, cross=False, seed=3, closed=True, how=None):
    """What soldiers nail over doors and windows, as in 2003: new orange boards, one over the other, over the glass of shops and doors; cross: two old planks crosswise. how: for each opening a word: `level` three boards, `crossed` one more aslant over them, `grid` two more upright, `one` a single board aslant, `two` two upright, `` none"""
    o = toolbox.Outline(plan, z, closed, 0, bites, 1); places = {}; g = np.random.default_rng(seed)
    def one(M, x, y, long, turn, out): places.setdefault(round(long * 2) / 2, []).append(M @ put((x, y, out), about('z', turn)))
    for i, q in enumerate(openings):
        if not (o.top(q.side, np.array([q.at])) > q.high + .5).all() or how and not how[i]: continue
        w, h = q.wide, q.high - q.low; M = o.frame(q.side) @ put((q.at, (q.low + q.high) / 2 - z[0], .15)); r = lambda a: float(g.uniform(-a, a))
        if cross: a = math.degrees(math.atan2(min(h, w * 1.5), w)) * .9; l = math.hypot(w, min(h, w * 1.5)) * .98; one(M, 0, -h * .06, l, a + r(4), 0); one(M, 0, -h * .06, l, -a + r(4), .34); continue
        if how and w < 12:
            kind = how[i]
            if kind in ('level', 'crossed', 'grid'): [one(M, r(.5), h * y, w * 1.55 + r(.6), r(7), 0) for y in (-.29, .0, .27)]
            if kind == 'crossed': one(M, 0, 0, w * 1.6, 22 * g.choice([-1, 1]) + r(5), .34)
            if kind == 'grid': [one(M, w * x, 0, h * .96 + r(.5), 90 + r(9), .34) for x in (-.2, .24)]
            if kind == 'one': one(M, 0, 0, h * .98, 58 + r(6), 0)
            if kind == 'two': [one(M, w * x, r(.3), h * 1.06, 90 + r(6), 0) for x in (-.2, .24)]
            continue
        if w > 12:
            m = h * .20; [one(M, x + r(.3), m + r(.6), 9.5 + r(1), 90 + r(13), 0) for x in (-w * .41, -w * .32, -w * .11, -w * .02, w * .07, w * .36, w * .43)]; [one(M, w * .0 + r(.5), m + y, 9 + r(1), t, .34) for y, t in ((2.2, 14), (-1.8, -11))]; one(M, -w * .36, m - 1, 5.5, -16, .34); one(M, w * .39, m + 1, 5.5, 12, .34)
        else: [one(M, r(.5), h * y, w * 1.16 + r(.4), r(9), 0) for y in (-.26, .0, .27)]; [one(M, w * x, r(.5), h * .86 + r(.6), 90 + r(11), .34) for x in (-.17, .2)]
    n_ = unit(np.array([(0, -1, .25), (0, -.5, 1), (0, .5, 1), (0, 1, .25)])); w = 1.15 if cross else .95
    for long, at in places.items(): b.share([grid(np.array([[(x, y, z_) for y, z_ in ((-w, 0), (-w + .06, .36), (w - .06, .36), (w, 0))] for x in (-long / 2, long / 2)]), np.stack([n_, n_]))], lambda c: (planks(colour, 9)(c), np.multiply(c.col, (.86 + .28 * cloud(c.P, .35, 5, 2))[:, None], out=c.col), c.lay(step(.45, .25, np.hypot(np.abs(c.a) - np.ptp(c.a) / 2 + .6, c.b)), DARK), c.lay(.5 * step(.25, .1, np.abs(np.abs(c.b) - w)), DARK)), at, fine=1.2)
def caved(b, at, r, height, paint, dents=(), cols=12, rows=5, seed=3, rough=.7, tip=(0, 0), crease=.65, fine=1., down=0.):
    """A dome in broad soft facets, none quite like the next, or what is left of it when it has fallen in. height(s): how high it is, s from 0 in its middle to 1 at its foot; dents: (x, y, radius, so deep), from its middle; tip: so far its peak has gone aside; rough: how uneven; crease: 0 smooth, 1 sharp folds"""
    g = np.random.default_rng(seed); t = np.linspace(0, 1, 101); way = np.r_[0, np.cumsum(np.hypot(np.diff(t) * r, np.diff([height(q) for q in t])))]; at_s = np.interp(np.linspace(0, way[-1], rows + 1), way, t); P, flat = [V(*tip, height(0.))], [(0., 0.)]; ring = lambda i: 1 + (i - 1) * cols
    for i in range(1, rows + 1):
        s, last = at_s[i], i == rows; calm = rough * (.25 + .75 * s) if rough < .5 else rough          # near its flat top the smallest bump is a dark fold
        for j in range(cols): a = 2 * np.pi * (j + .5 * (i % 2) + (0 if last else g.uniform(-.14, .14) * min(calm * 2, 1.5))) / cols; k = s * r * (1 if last else 1 + g.uniform(-.06, .06) * min(calm, 1)); P.append(V(tip[0] * (1 - s) + k * math.cos(a), tip[1] * (1 - s) + k * math.sin(a), height(s) + (0 if last else g.uniform(-1, 1) * calm))); l = way[-1] * i / rows; flat.append((l * math.cos(a), l * math.sin(a)))
    P, flat = np.array(P), np.array(flat)
    for x, y, rad, deep in dents: P[:, 2] -= deep * step(1, .25, np.hypot(P[:, 0] - x, P[:, 1] - y) / rad)
    tri = [(0, ring(1) + j, ring(1) + (j + 1) % cols) for j in range(cols)]
    for i in range(1, rows):
        for j in range(cols):
            a, e, c, d = ring(i) + j, ring(i) + (j + 1) % cols, ring(i + 1) + j, ring(i + 1) + (j + 1) % cols
            tri += [(a, c, e), (e, c, d)] if i % 2 == 0 else [(a, c, d), (a, d, e)]
    tri = np.array(tri); T = P[tri]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); flip = n[:, 2] < 0; n = unit(np.where(flip[:, None], -n, n)); m = np.zeros_like(P); [np.add.at(m, tri[:, k], n) for k in range(3)]; N = unit(n[:, None] * crease + unit(m)[tri] * (1 - crease)).reshape(-1, 3); k = np.arange(3 * len(tri)).reshape(-1, 3); k[flip] = k[flip][:, ::-1]
    b.add([Sheet(T.reshape(-1, 3), N, flat[tri].reshape(-1, 2), k)], paint, put(at), fine=fine)
def patched(paint, base, seed=5, much=1.):
    """Old plaster that has been mended: large soft stains, a few repairs of a slightly other tone, thin runs of dirt"""
    def skin(c):
        paint(c); n = cloud(c.P, .075, seed + 40, 3); c.col = c.col * (1 + much * (.42 * (n - .5) - .10 * step(.48, .70, cloud(c.P, .12, seed + 41, 4))))[:, None]; m = cloud(c.P, .15, seed + 43, 3) + .07 * (cloud(c.P, .9, seed + 44, 2) - .5); c.lay(.22 * much * step(.58, .66, m), base * 1.22); c.lay(.22 * much * step(.40, .32, m), base * V(.72, .66, .60)); c.col = np.clip(c.col * (1 + much * (.42 * (cloud(c.P, .42, seed + 45, 3) - .5) + .16 * (cloud(c.P, 1.3, seed + 46, 2) - .5)))[:, None], 0, 1)
    return skin
def moved(b, since, M):
    """All that has been built since then goes by this matrix"""
    for p in b.pieces[since:]: p.places = [M @ q for q in p.places]
def tumbled(b, M, size, deep, coat, roof, cope, openings=(), edge=1.9, thick=1.3, hurt=()):
    """A whole storey that has come down in one piece: its roof with the edge round it, and its walls down to so `deep` below. M: where the middle of its roof lies now"""
    n, (w, l) = len(b.pieces), size; P = box(-w / 2, w / 2, -l / 2, l / 2); z = (-deep, edge); b.walls(P, z, thick, openings, hurt, low=0, w=.4, paint=coat, inside=coat, sharp=1.2); roof_of(b, P, 0, edge, thick, hurt, [], roof, cope); moved(b, n, M)
    p = flatly(shrink(P, .5)); b.cast.append([Sheet(s.at @ M[:3, :3].T + M[:3, 3], s.normal @ M[:3, :3].T, s.flat, s.tri, s.edge) for s in toolbox.solid([np.c_[p, np.full(len(p), h)] for h in (-deep, edge - .8)], 0)])
def sooted(paint, at, r, seed=3):
    """Black from the fire round a hole in a roof: dense at its edge, and drawn out by the wind"""
    def skin(c): paint(c); d = np.hypot(c.x - at[0], (c.y - at[1]) * .9) / r + 1.5 * (cloud(c.P, .13, seed, 3) - .5); c.col = c.col * (1 - .62 * step(1.35, .35, d))[:, None]; c.lay(.95 * step(.78, .46, d), SOOT * .7); c.lies -= .8 * step(1.2, .5, d)
    return skin
def grille(b, M, wide=9.4, long=9.4, colour=rgb(158, 108, 46), seed=3, gone=()):
    """A lid of slats, splintered: some of them are broken off or charred at one end"""
    g = np.random.default_rng(seed); n = max(3, int(long / 1.5)); by = {}
    for i in range(n):
        if i in gone: continue
        short = float(g.choice([0, 0, 0, 2.2, 4.])); by.setdefault(short, []).append(M @ put((-short / 2 * g.choice([-1, 1]) + g.uniform(-.2, .2), (i - (n - 1) / 2) * 1.5, g.uniform(0, .12)), turned(('z', g.uniform(-2.5, 2.5)))))
    def wood(c): c.lay(c.all, colour, .9); c.col = c.col * (.72 + .5 * cloud(c.P * V(1, 1, 1), .5, seed, 3))[:, None]; c.lay(.7 * step(.6, .1, np.ptp(c.a) / 2 - np.abs(c.a)), DARK)
    for short, at in by.items(): l = (wide - short) / 2; b.share(solid([[(x, y, z) for y, z in ((-.52, 0), (.52, 0), (.52, .34), (-.52, .34))] for x in (-l, l)], 0), wood, at, fine=1.)
    b.share(solid([[(x, y, z) for y, z in ((-.4, -.4), (.4, -.4), (.4, .0), (-.4, .0))] for x in (-long / 2, long / 2)], 0), lambda c: c.lay(c.all, colour * .5), [M @ put((x, 0, 0), turned(('z', 90))) for x in (-wide * .33, wide * .33)], fine=.6)
def apart(b, pieces=0, casts=0):
    """All pieces and shadow bodies from these numbers on stand as they are said, however the house gives way (`gives`)"""
    for p in b.pieces[pieces:]: p.part = 'body+'
    b.stands = b.cast[casts:]; b.cast = b.cast[:casts]
bent_write = toolbox.write
def write(path, b, made, name, extras):
    """What gives way does so here, and what stands apart from it comes together with it"""
    NEAR[0] = getattr(b, 'near', .3)
    if hasattr(b, 'stands'):
        both = []
        for parts, more in made:
            q = {}
            for part, at in parts.items():
                if not part.endswith('+'):
                    for fold in b.folds: at = folded_(*at, fold)
                q.setdefault(part.rstrip('+'), []).append(at)
            out = {}
            for part, all_ in q.items(): first = np.cumsum([0] + [len(a[0]) for a in all_]); out[part] = (*(np.concatenate([np.asarray(a[i], float) for a in all_]) for i in range(3)), np.concatenate([np.asarray(a[3]) + n for a, n in zip(all_, first)]))
            both.append((out, more))
        for fold in b.folds: b.cast = [[Sheet(*folded_(s.at, s.normal, s.at[:, :2], s.tri, coarse(fold)), s.edge) for s in body] for body in b.cast]
        b.cast, b.folds, made = b.cast + b.stands, [], both
    bent_write(path, b, made, name, extras); NEAR[0] = .3
toolbox.write = write
open_roof = roof_of
def roof_of(b, *a, shut=False, **k):
    """As above. Just below the roofs of a house with soldiers in it the original has a level sheet in the army's colour, of which one sees only the edge outside the walls; so there a hole is black at once, or the sheet shines out of it. shut: also without soldiers, where one file stands for both"""
    open_roof(b, *a, **k); z, holes = a[1], k.get('holes', a[5] if len(a) > 5 else ())
    if shut or getattr(b, 'held', False): [b.floor(h.mean(0) + (h - h.mean(0)) * 1.08, z - .16, black_, fine=.3) for h in map(flatly, holes)]
def black_(c): c.lay(c.all, rgb(14, 12, 11)); c.lies -= 1

# ---------------------------------------------------------------- what a hit does to windows, domes, roofs and pipes
def tinged(fill, tint):
    """The same window, which shines in another colour by night"""
    return _tinged(fill, tuple(map(float, tint)))
@functools.cache
def _tinged(fill, tint):
    def other(c, u, v): had = c.glow.copy(); fill(c, u, v); c.glow = had + (c.glow - had) * V(*tint)
    return other
AMBER = V(.84, .54, .10)          # on PALER: the deep yellow of a lamp behind a blind
def shards_of(u, v, wide, high, seed, long=1.5):
    """Where glass still sticks in a frame: teeth that stand in from its four sides, each of its own length, some gone"""
    g = np.random.default_rng(seed); out = np.zeros(len(u), bool)
    for a, e, l in ((u, v, wide), (u, high - v, wide), (v, u, high), (v, wide - u, high)): n = max(2, int(l / 1.15)); k = np.clip((a / l * n).astype(int), 0, n - 1); deep = g.uniform(.1, 1, n) * long * (g.uniform(size=n) < .7); f = (a / l * n) % 1; out |= e < deep[k] * (1 - np.abs(f - g.uniform(.2, .8, n)[k]) * 1.5)
    return out
@functools.cache
def smashed(wide, high, light=False, frame='brown', seed=1, arch=0., shutter=None, rest=.52):
    """A window whose panes are out: a black room, a burnt frame with splinters in it, half of its bar. arch: as of its opening; shutter: the colour of what is left of its shutters, at one side below, up to this share `rest` of its height"""
    def fill(c, u, v):
        m = high * .5; c.lay(c.all, rgb(15, 13, 12)); c.lies -= 1; top = high - (wide / 2 - np.sqrt(np.clip(wide ** 2 / 4 - (u - wide / 2) ** 2, 0, None)) if arch else 0.); bar = np.maximum(step(.5, .36, np.minimum(np.minimum(u, wide - u), np.minimum(v, top - v))), step(.24, .14, np.abs(v - m + .1 * (u - wide / 2))) * (u < wide * .58) * (shutter is None)); inside = np.minimum(top - v, v) > .3
        c.lay(.85 * shards_of(u, np.minimum(v, v + high - top), wide, high, seed, min(1.5, wide * .3)) * inside, rgb(112, 126, 132)); c.lay(.9 * bar, PAINTS[frame] * .42)
        if shutter is not None: low = (v < high * (rest - .5 * np.abs(u / wide - .1 * seed % 1) )) & (u > wide * .08); c.lay(.85 * low, mix(PAINTS[shutter], rgb(70, 78, 78), .5) * (.6 + .5 * ridges(v, 1.))[:, None])
        if light: c.glow = c.glow + GLOW_ * (.55 * (1 - bar) * step(-.2, .7, v / high))[:, None]
    return fill
def smoked(paint, foot, high, holes=(), seed=3, much=.42, grey=.5, spread=1.):
    """A dome that was hit, and stays one calm shape: smoke has greyed it softly, more towards its top, with faint streaks that run down it, and below each hole soot has run down. holes: (x, y, z, radius); foot, high: where it begins and ends; grey: how much of its own colour it has lost; spread: how wide the soot below a hole runs, for a mark without a hole"""
    def skin(c):
        paint(c); a = np.arctan2(c.y, c.x); s = np.clip((c.z - foot) / (high - foot), 0, 1); run = cloud(np.c_[np.cos(a) * 2.6, np.sin(a) * 2.6, s * .55], 1.5, seed, 3); soft = cloud(c.P, .055, seed + 4, 2); way = np.maximum(np.hypot(c.x, c.y), 3.)
        c.col = mix(c.col, c.col.mean(1)[:, None] * V(1.03, 1., .92), grey); feather = cloud(np.c_[np.cos(a) * 7, np.sin(a) * 7, s * .5], 1.5, seed + 9, 2); dark_ = np.clip(much * (.35 + .65 * step(.05, .95, s + .7 * (soft - .5))) + .55 * (run - .5), 0, .8); c.col = c.col * (1 - dark_)[:, None]; soot = np.zeros(len(c.x))
        for x, y, z, r in holes:
            da = np.abs((a - math.atan2(y, x) + np.pi) % (2 * np.pi) - np.pi) * way; below = (z - c.z) / (z - foot); near = np.linalg.norm(c.P - V(x, y, z), axis=1) / r; soot = np.maximum.reduce([soot, .7 * step(1.55, 1., near + .7 * (feather - .5)), .94 * step(1.5, -.1, da / (r * spread * (.50 + .75 * np.clip(below, 0, 1))) + 2.1 * (feather - .5)) * step(-.5, .05, below) * step(1.25, .30, below + .6 * (feather - .5))])
        c.col = mix(c.col, np.minimum(SOOT * 1.1, c.col), soot); c.glow = c.glow * 0
    return skin
def fissured(paint, at, long, seed=3, n=6, wide=.75):
    """A roof that has cracked where the shell came down: black lines that go out from there, each narrower the farther it goes, with a pale lip"""
    g = np.random.default_rng(seed); lines = []
    for i in range(n):
        p, turn, w, k = V(*at[:2]), 2 * np.pi * (i + g.uniform(-.3, .3)) / n, wide, int(g.integers(3, 6))
        for j in range(k): turn += g.uniform(-.75, .75); e = p + long * g.uniform(.7, 1.2) / k * V(math.cos(turn), math.sin(turn)); lines.append((p, e, w, w * (1 - (j + 1) / k) + .12)); j == 1 and lines.append((p, p + (e - p) @ np.array([(.6, .7), (-.7, .6)]), w * .6, .1)); p, w = e, w * (1 - 1 / k)
    def skin(c):
        paint(c); q = np.c_[c.x, c.y] + .5 * np.c_[cloud(c.P, .5, seed + 3, 2) - .5, cloud(c.P, .5, seed + 5, 2) - .5] * 2; m = np.full(len(q), -9.)
        for a, e, w0, w1 in lines: d = e - a; t = np.clip((q - a) @ d / (d @ d), 0, 1); m = np.maximum(m, w0 + (w1 - w0) * t - np.linalg.norm(q - a - t[:, None] * d, axis=1))
        c.lay(.30 * step(-.75, -.3, m), c.col * 1.35); c.lay(.92 * step(-.18, .12, m), rgb(18, 15, 13)); c.lies -= step(-.2, .1, m)
    return skin
def hanging(b, plan, z, side, at, top, to, colour, long=10.5, turn=17., r=.5):
    """The gutter of a house that was hit: its hopper still hangs below the edge, its pipe has broken off and dangles from it before the wall, and its foot stands"""
    p = lambda a, h, out: spot(plan, z, side, a, h, 0, out)[:3, 3]; M = spot(plan, z, side, at, top) @ put((0, 0, 0), about('z', -6)); coat = metal(colour, 4, .3); w, d = 5., 2.4; t = math.radians(turn)
    b.add(solid([[(x, h, o) for x, h in ((-w / 2, -2.9 * .55), (-.7, -2.9), (.7, -2.9), (w / 2, -2.9 * .55), (w / 2, 0), (-w / 2, 0))] for o in (0, d)], .15), coat, M, fine=.8)
    b.pipe([p(at + .1, top - 2.4, 1.2), p(at + .2, top - 4., 1.5), p(at + .2 + long * math.sin(t), top - 4. - long * math.cos(t), 2.5)], r * 1.1, metal(PALE_SHEET * 1.1, 4, .1), 6, False); b.pipe([p(to, 11.4, .9), p(to, 2.6, .9), p(to, 1, 2.3)], r, coat, 6, False)
