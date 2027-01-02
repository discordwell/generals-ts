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
            A, B, t = A[over], B[over], t[over, None]; off = np.zeros(len(tri)); np.maximum.at(off, over // 3, np.linalg.norm(moved(A + (B - A) * t) - moved(A) * (1 - t) - moved(B) * t, axis=1)); far = off > .3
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
