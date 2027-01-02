# What the houses of the German and Alpine towns have in common: the names of their models, tiled roofs with ridges, kicked eaves and dormers, windows with shutters, half-timber, plaster, stone, what breaks. On top of the toolbox for buildings, whose words hold here too.
from buildings import kit
from buildings.kit import *

# Which program of this folder makes which house, and in which states where it has not all four (make.py)
HOUSES = dict(cbtownhs01='town_houses', cbtownhs02='town_houses', cbgpub02='pub', cbgshop='shop', cbgctage01='cottage', cbchalet='chalet', cbchurch01='town_hall',
              cbtownhs01bib='grounds whole', cbtownhs02bib='grounds whole', cbgctage01bib='grounds whole', cbgpub02bib='grounds whole')

# ---------------------------------------------------------------- summer and winter
WINTER = [False]                                                         # whether the house that is being built stands in snow
def seasons(make):
    """For make(house, state) of a program: in snow a house is a model of its own, its state is called `whole_snow`. There the snow is part of its paint, thick and in soft clumps, as people have known it: what the drawing lays on a house of the maps lets a quarter of the red roof shine through and is torn in hard flecks."""
    @functools.wraps(make)
    def made(house, state):
        state, _, snow = state.partition('_'); WINTER[0] = bool(snow)
        try: return make(house, state)
        finally: WINTER[0] = False
    return made

# ---------------------------------------------------------------- the toolbox, for small pictures and for rows of windows
def triangles(outline, holes=()):
    """As the toolbox's, for walls with many windows in line: each hole is joined to what lies round it only where the cut really begins inside the wall, which the toolbox does not ask where several cuts meet in one corner."""
    g = np.random.default_rng(1); loops = [flatly(q) for q in (outline, *holes)]; loops = [q[::-1] if (turning(q) > 0) != (i == 0) else q for i, q in enumerate(loops)]; q = np.concatenate(loops); p = q + g.uniform(-.004, .004, q.shape); at = np.cumsum([0] + [len(k) for k in loops]); rings = [list(range(a, e)) for a, e in zip(at, at[1:])]
    turn = lambda a, b, c: (p[b, 0] - p[a, 0]) * (p[c, 1] - p[a, 1]) - (p[b, 1] - p[a, 1]) * (p[c, 0] - p[a, 0])
    def inside(ring, i, v): a, b, c = ring[i - 1], ring[i], ring[(i + 1) % len(ring)]; return (turn(a, b, v) > 0 and turn(b, c, v) > 0) if turn(a, b, c) > 0 else (turn(a, b, v) > 0 or turn(b, c, v) > 0)
    ring, left = rings[0], sorted(rings[1:], key=lambda r: -p[r, 0].max())
    while left:
        k = min(range(len(left)), key=lambda k: np.linalg.norm(p[ring][:, None] - p[left[k]][None], axis=-1).min()); hole = left.pop(k); rest = [ring, hole, *left]; a = np.array([x for r in rest for x in r]); b = np.array([x for r in rest for x in r[1:] + r[:1]])
        for n in np.argsort(np.linalg.norm(p[ring][:, None] - p[hole][None], axis=-1), axis=None):
            i, j = divmod(int(n), len(hole)); u, v = ring[i], hole[j]
            if inside(ring, i, v) and inside(hole, j, u) and not ((a != u) & (b != u) & (a != v) & (b != v) & (turn(u, v, a) * turn(u, v, b) < 0) & (turn(a, b, u) * turn(a, b, v) < 0)).any(): break
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, start = [], 0
    while len(ring) > 3:
        r = np.array(ring); best = None
        for n in range(len(ring)):
            i = (start + n) % len(ring); a, b, c = ring[i - 1], ring[i], ring[(i + 1) % len(ring)]
            if turn(a, b, c) <= 0: continue
            o = r[(r != a) & (r != b) & (r != c)]
            if not ((turn(a, b, o) >= 0) & (turn(b, c, o) >= 0) & (turn(c, a, o) >= 0)).any(): best = i, a, b, c; break
        i, a, b, c = best or (start % len(ring), ring[start % len(ring) - 1], ring[start % len(ring)], ring[(start + 1) % len(ring)]); tri.append((a, b, c)); ring.pop(i); start = i + 1
    return q, np.array(tri + [tuple(ring)])
kit.triangles = triangles

def pack(v, top=0):
    """Lays all pieces on the picture as large as they fit, each as low as it goes: with few large pieces rows leave a third of a small picture empty."""
    N, pad = tank.SIZE, tank.PAD; items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in v.pieces for sh in p.sheets]; order = sorted(range(len(items)), key=lambda i: (-min(items[i][3]), -max(items[i][3])))
    def fit(k):
        high, out = np.zeros(N, int), {}
        for i in order:
            best = None
            for turn in (1, 0):
                w, h = (math.ceil(q * k) + 2 * pad for q in (items[i][3][::-1] if turn else items[i][3]))
                if w > N: continue
                x = np.unique(np.r_[0, np.nonzero(np.diff(high))[0] + 1]); x = np.unique(np.r_[x[x + w <= N], N - w]); y = np.array([high[a:a + w].max() for a in x]); j = np.argmin(y + h); best = min(best or (1e9,), (y[j] + h, x[j], y[j], w, turn))
            if best is None or best[0] > N: return None
            low, x, y, w, turn = best; high[x:x + w] = low; out[i] = x + pad, y + pad, turn
        return out
    lo, hi = .5, 80.
    for _ in range(13): m = math.sqrt(lo * hi); lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.1f} points a unit')
    for i, (p, sh, least, size) in enumerate(items): sh.spot = lambda q, o=V(*where[i][:2]), least=least, k=lo * p.fine, turn=where[i][2]: o + (q - least)[:, ::-1 if turn else 1] * k
tank.pack = pack

def kept(q, d):
    """What of a convex outline lies where d, a number for each corner, is not below 0"""
    out = []
    for i in range(len(q)):
        j = (i + 1) % len(q); d[i] >= 0 and out.append(q[i])
        if d[i] * d[j] < 0: out.append(q[i] + (q[j] - q[i]) * d[i] / (d[i] - d[j]))
    return np.array(out).reshape(-1, 2)
def clipped(q, axis, at, side):
    """What of a convex outline lies above (side 1) or below (-1) `at` along this axis"""
    return q if len(q) < 3 else kept(q, (q[:, axis] - at) * side)
class Torn:
    """A field of tiles, a convex outline q, out of which shells have torn pieces. spots: (along it, up it, how far along, how far up), in its own units. Row by row the break runs another way, through the tiles and between them, as a roof breaks: no square steps."""
    def __init__(f, q, spots, pitch, row, seed=1, flat=False):
        g = np.random.default_rng(seed + 40); f.q, f.row, f.pitch, f.spots, f.gone = flatly(q), row, pitch, spots, {}; spans = {}
        for u, v, ru, rv in spots:
            lo = math.floor((v - rv) / row + .5); hi = max(lo + 1, math.floor((v + rv) / row + .5)); at = np.arange(lo, hi + 1); k = np.clip((at * row - v) / (rv + .4 * row), -.94, .94); half, mid = ru * np.sqrt(1 - k * k) * g.uniform(.66, 1.2, len(at)), u + ru * g.uniform(-.2, .2, len(at)); rag = lambda: g.uniform(-.55, .55) * pitch
            for i, j in enumerate(at[:-1]): spans.setdefault(int(j), []).append([mid[i] - half[i] + rag(), mid[i + 1] - half[i + 1] + rag(), mid[i] + half[i] + rag(), mid[i + 1] + half[i + 1] + rag()])
        for j, all_ in spans.items():
            rows = []
            for r in sorted(all_):
                r[2], r[3] = max(r[2], r[0] + pitch), max(r[3], r[1] + pitch)
                if rows and (r[0] <= rows[-1][2] + .3 or r[1] <= rows[-1][3] + .3): w = rows[-1]; rows[-1] = [min(w[0], r[0]), min(w[1], r[1]), max(w[2], r[2]), max(w[3], r[3])]
                else: rows.append(r)
            if rows := [r for r in rows if (w := f.wide((j + .5) * row)) and r[2] + r[3] > 2 * w[0] and r[0] + r[1] < 2 * w[1]]: f.gone[j] = rows
    def wide(f, v):
        """From where to where it reaches at this height"""
        u = [a[0] + (e[0] - a[0]) * (v - a[1]) / (e[1] - a[1]) for a, e in zip(f.q, np.roll(f.q, -1, 0)) if (a[1] - v) * (e[1] - v) < 0]; return (min(u), max(u)) if len(u) > 1 else None
    def is_gone(f, u, v): j = math.floor(v / f.row); t = v / f.row - j; return any(a0 + (a1 - a0) * t < u < e0 + (e1 - e0) * t for a0, a1, e0, e1 in f.gone.get(j, ()))
    def sheet(f):
        """All that is left, as one"""
        pieces, last = [], f.q[:, 1].min() - 1
        for j in sorted(f.gone):
            lo, hi = j * f.row, (j + 1) * f.row; lo > last + 1e-6 and pieces.append(clipped(clipped(f.q, 1, last, 1), 1, lo, -1)); last = hi; strip = clipped(clipped(f.q, 1, lo, 1), 1, hi, -1); far = lambda q, x0, x1: q[:, 0] - x0 - (x1 - x0) * (q[:, 1] - lo) / f.row; cuts = [(-1e6, -1e6), *((r[k], r[k + 1]) for r in f.gone[j] for k in (0, 2)), (1e6, 1e6)]
            for a, e in zip(cuts[::2], cuts[1::2]):
                piece = kept(strip, far(strip, *a)) if len(strip) > 2 else strip; len(piece) > 2 and pieces.append(kept(piece, -far(piece, *e)))
        pieces.append(clipped(f.q, 1, last, 1)); pieces = [p for p in pieces if len(p) > 2 and abs(turning(p)) > .02]; at = np.cumsum([0] + [len(p) for p in pieces]); q = np.concatenate(pieces); return Sheet(np.c_[q, 0 * q[:, :1]], np.tile(V(0, 0, 1.), (len(q), 1)), q, np.array([(o, o + i, o + i + 1) for o, p in zip(at, pieces) for i in range(1, len(p) - 1)]))
    def borders(f):
        """The sides of what is gone that one sees from above: (from, to, where the hole lies)"""
        out = []
        for j, rows in f.gone.items():
            v0, v1 = j * f.row, (j + 1) * f.row; w = f.wide(v0 + f.row / 2)
            for r in rows: out += [((x0, v0), (x1, v1), tuple(unit(V(f.row, x0 - x1)) * s)) for x0, x1, s in ((r[0], r[1], 1), (r[2], r[3], -1)) if w[0] < (x0 + x1) / 2 < w[1]]
            low = f.wide(v0 + .01)
            if not low or v0 <= f.q[:, 1].min() + .1: continue
            for a, _, e, _ in rows:
                free = [(max(a, low[0]), min(e, low[1]))]
                for _, x, _, y in f.gone.get(j - 1, ()): free = [q for p, r in free for q in ((p, min(r, x)), (max(p, y), r))]
                out += [((p, v0), (r, v0), (0, 1)) for p, r in free if r - p > .2]
        return out
    def rims(f, thick, all_round):
        """How thick the tiles are, round each hole and, if asked for, along the sides of the field"""
        rows = [(V(*a), V(*e), V(*n)) for a, e, n in f.borders()]
        if all_round:
            for a, e in zip(f.q, np.roll(f.q, -1, 0)):
                n = unit(V(e[1] - a[1], a[0] - e[0])); m = max(2, int(np.linalg.norm(e - a) / .6)) if f.gone else 1; on = np.array([not f.is_gone(u, v) for u, v in (a + (e - a) * ((np.arange(m) + .5) / m)[:, None] - n * .1)]); cuts = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2); rows += [(a + (e - a) * i / m, a + (e - a) * k / m, n) for i, k in cuts]
        if not rows: return []
        side = [Sheet(np.array([(*a, 0), (*e, 0), (*e, -thick), (*a, -thick)]), np.tile(V(*n, 0), (4, 1)), np.array([(0, 0), (long, 0), (long, thick), (0, thick)]), np.array([(0, 1, 2), (0, 2, 3)])) for a, e, n in rows for long in [np.linalg.norm(e - a)]]; holes_ = len(f.borders()); inner, outer = side[:holes_], side[holes_:]; n = np.arange(len(inner)) * 4
        return outer + ([Sheet(np.concatenate([q.at for q in inner]), np.concatenate([q.normal for q in inner]), np.concatenate([q.flat for q in inner]), np.concatenate([q.tri + k for q, k in zip(inner, n)]))] if inner else [])          # those of holes lie on one place of the picture
    def askew(f, seed=1):
        """Where single tiles hang crooked over the edges of the holes, or have slid down below them: matrices in the plane of the field"""
        g = np.random.default_rng(seed + 60); out = []
        for a, e, n in f.borders():
            if n[1] == 1 or g.uniform() < .35: continue
            m = (V(*a) + V(*e)) / 2 + V(*n) * f.pitch * g.uniform(-.25, .5); out.append(put((*m, .1 + .25 * g.uniform()), turned(('x', g.uniform(-14, 4)), ('y', g.uniform(-9, 9)), ('z', g.uniform(-34, 34)))))
        for u, v, ru, rv in f.spots:
            for _ in range(2):
                x, y = u + ru * g.uniform(-1.1, 1.1), v - rv * g.uniform(1.15, 2.1) - 1; w = f.wide(y)
                if w and w[0] + 1 < x < w[1] - 1 and not f.is_gone(x, y): out.append(put((x, y, .22), turned(('x', g.uniform(-8, 2)), ('z', g.uniform(-60, 60)))))
        return out
    def below(f, deep):
        """Boards below what is gone, a little wider than it"""
        out = []
        for i, (u, v, ru, rv) in enumerate(f.spots):
            q = f.q
            for axis, at, r in ((0, u, ru), (1, v, rv)): q = clipped(clipped(q, axis, at - r * 1.25 - 3, 1), axis, at + r * 1.25 + 3, -1)
            len(q) > 2 and out.append(panel(put((0, 0, -deep - .06 * i)), q))
        return out
    def near(f, p):
        """How far each place is from the next hole"""
        d = np.full(len(p), 9.)
        for a, e, _ in f.borders(): a, e = V(*a), V(*e); v = e - a; t = np.clip(((p - a) @ v) / (v @ v), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(p - a - t * v, axis=1))
        return d

class Hole(Opening):
    """An opening that shares its picture with all alike in its wall, however high they are."""
    def like(o): return o.wide, round(o.high - o.low, 3), o.arch, o.deep, o.frame, o.fill
    def __eq__(o, e): return o.like() == e.like()
    def __hash__(o): return hash(o.like())
def hole(side, at, wide, mid, tall, fill, deep=.7, frame=.0, arch=0.): return Hole(side, at, wide, mid - tall / 2, mid + tall / 2, arch, deep, frame, fill)

# ---------------------------------------------------------------- names
STATES = {'whole': ('', '_g'), 'damaged': ('_d', '_dg'), 'ruin': ('_e',), 'rubble': ('_r',)}
def names(house, state, weather=('', 'n', 's', 'sn')):
    """In whose place one file stands: by day, by night, in snow and by night in snow, and the same where soldiers have moved in."""
    return [house + (lambda q: f'_{q}' if q else '')(k.strip('_').replace('g', '') + w + ('g' if 'g' in k else '')) for k in STATES[state] for w in weather]
# What soldiers inside bring with them stays the game's: sandbags, the flag and its pole. Their wire is no solid part and stays by itself.
SOLDIERS = ['POLE', *(f'HOUSECOLOR{i:02}' for i in range(1, 5))]
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
WHITE, CREAM, OAK = rgb(236, 237, 240), rgb(246, 226, 186), rgb(104, 70, 44)
BURNT, GLOOM, BROKEN = rgb(40, 36, 34), rgb(46, 39, 34), rgb(104, 80, 64)          # what has burnt, the inside of a hit house, a wall where it is broken
LIFT, SLOPE = .27, .80                                                   # how far walls look up, and how far steep roofs do (House.faced)

class House(Building):
    """A background: matt, calm, one small picture. loose: parts of the game's model that are not solid and go all the same. bags: the names of the sandbags that soldiers put before it. soot: (x, y, z, radius) where it has burnt; b.char: how much soot lies on all the rest of it, b.blots: in how large fields, b.upright: what share of it on walls; b.mouths: (x, y, z, width) of openings out of which smoke has gone up; b.patchy: on rough stone, where soot lies in ragged patches and not in streaks, and the stone between them is pale."""
    def __init__(b, house, state, coat, loose='', bags='SNDBG1', weather=None, points=512, soot=(), **look):
        super().__init__(coat, state, [q for q in loose.split(',') if q], keep=[*SOLDIERS, *bags.split(',')] if state in ('whole', 'damaged') else ()); b.winter = WINTER[0]; b.replaces, b.points, b.fires = names(house, state, weather or (('s', 'sn') if b.winter else ('', 'n'))), points, list(soot); b.look |= dict(rim=.1, dusty=.3, dusthigh=6., dust=rgb(120, 108, 90), deep=.55, bright=1.15) | look; b.char = {'damaged': .55, 'ruin': .85, 'rubble': .8}.get(state, 0.); b.lift, b.blots, b.mouths, b.upright, b.patchy = LIFT, 1.9, [], .5, False

    def add(b, sheets, paint=None, at=None, both=False, fine=1.):
        """As of the toolbox; and where it has burnt there is soot, and no snow."""
        coat = b.painter(paint)
        def warm(c): c.winter = b.winter; coat(c); b.char and burn(c, b.fires, b.char, b.blots, b.mouths, b.upright, b.patchy); b.winter and snowed(c)
        super().add(b.faced(sheets, [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at), warm, at, both, fine)
    def share(b, sheets, paint, places, **k):
        """As of the toolbox, which asks b.soot what fire has reached; else that stays empty, or it would paint its own round spots there."""
        b.soot = [(x, y, z, .7 * r) for x, y, z, r in b.fires]; super().share(sheets, paint, places, **k); b.soot = []
    def faced(b, sheets, places):
        """In the shade the drawing makes a wall darker than the original's, so walls look up a little and take light from the sky. On a slope steeper than 37 degrees it lets the snow slide off in hard flecks, so steep roofs are lit as such a slope, and how much lies there is ours to paint."""
        ups = np.array([(b.lean @ M)[2, :3] for M in places])
        if not b.lift or len(ups) == 0 or np.abs(ups - ups[0]).max() > .05: return sheets
        up, out = unit(ups[0]), []
        for sh in sheets: n = np.array(sh.normal, float); s = n @ up; flat = n - s[:, None] * up; n = np.where((np.abs(s) < .2)[:, None], unit(n + b.lift * up), np.where(((s >= .2) & (s < SLOPE))[:, None], unit(flat + 1e-9) * math.sqrt(1 - SLOPE ** 2) + SLOPE * up, n)); out.append(Sheet(sh.at, n, sh.flat, sh.tri, sh.edge))
        return out

    def casts(b, plan, z): super().casts(plan, z); b.cast[-1] = [b.leant(sh) for sh in b.cast[-1]]
    def casts_body(b, rings): b.cast.append([b.leant(sh) for sh in solid(rings, 0)])
    def leant(b, sh): return Sheet(sh.at @ b.lean[:3, :3].T + b.lean[:3, 3], sh.normal @ b.lean[:3, :3].T, sh.flat, sh.tri)

    gap = 3.2                                                            # from one beam of a roof to the next
    lit = .62                                                            # the share of its windows that are lit by night
    def walls(b, path, z, thick=1.2, openings=(), bites=(), paint=None, inside=None, **k):
        """As of the toolbox; some of its windows are dark by night. inside: one sees into it, so it is dark there. A broken edge shows its bricks, and soot goes up from each window that has burnt."""
        if inside is not None: thick = max(thick, 1.5); inside = gloom; openings = [q if q.deep is None else q._replace(deep=min(q.deep, thick - .2)) for q in openings]       # what lies behind the inner face nobody sees, and it is left out
        coat, P, black = b.painter(paint), flatly(path), [q for q in openings if getattr(q.fill, 'burnt', False)]
        def skin(c):
            coat(c)
            if reveal(c) or not (bites or black): return
            if bites: c.lay(step(.15, .45, c.LN[:, 2]) * step(-.3, -.8, c.c - z[1] - 9 * (b.state == 'rubble')), BROKEN * (.55 + .8 * cloud(c.P, 1.1, 6, 2))[:, None])
            k_ = np.zeros(len(c.a))
            for q in black: a = P[q.side]; d = unit(P[(q.side + 1) % len(P)] - a); u, up = np.abs((c.L[:, :2] - a) @ d - q.at) / q.wide, (c.c - q.high) / q.wide; k_ = np.maximum(k_, (c.LN[:, :2] @ V(d[1], -d[0]) > .7) * np.clip(1.55 - 1.5 * u * (1 - .3 * np.clip(up, 0, 1)) - np.where(up > 0, .62 * up, -.9 * up), 0, 1.2))
            sooty(c, k_ + (k_ > .05) * 1.3 * (streaky(c) - .5))
        super().walls(path, z, thick, [q._replace(fill=q.fill.dark) if hasattr(q.fill, 'dark') and dice(q.side + .3, q.at * .37, q.low * .11) > b.lit else q for q in openings], bites, paint=skin, inside=inside, **k)
    def rooms(b, plan, *heights, less=1.2):
        """Dark floors, one in each storey, so that nobody looks through a hole onto the lawn on which the house stands."""
        q = np.c_[flatly(plan), 0 * flatly(plan)[:, :1]]; q = inset(q, V(0, 0, 1), less, False)[:, :2]
        for z in heights: b.floor(q, z, gloom, fine=.3)

    # ---- roofs
    def plane(b, pts):
        """The plane of a slope: X along its first side, Y up, Z outwards. pts go round it against the clock for who looks at it from outside, the eave first."""
        P = np.array(pts, float); x = unit(P[1] - P[0]); z = unit(area(P - P[0])); M = np.eye(4); M[:3, :3] = np.stack([x, np.cross(z, x), z], 1); M[:3, 3] = P[0]
        if z[2] < -.01: raise ValueError('this slope looks down: its corners go round the wrong way')
        return M, (P - P[0]) @ M[:3, :2]
    def slope(b, pts, paint, mirrors=(), holes=(), bites=(), edges=(), fine=1.25, thick=.5, seed=1, kicked=None, only=False, snowy=False, ribs=()):
        """A field of a roof. mirrors: matrices of other places where the same field lies, with one picture. holes, bites: (x, y, z, radius, or along it and up it) where a shell has torn off tiles, whole ones, in the middle or at an edge; below it one sees charred boards and never through the house. edges: numbers of its sides where one sees how thick it is. kicked: pts of the strip below that bends out to the eave; its tiles go on. snowy: it stands upright, a gable hung with tiles, and thin snow sticks to it all the same. ribs: numbers of its sides along which a heavy rib of round tiles runs: it is dark there."""
        pts = [p for i, p in enumerate(pts) if math.dist(p, pts[i - 1]) > 1e-6]; M, q = b.plane(pts); local = lambda p: (V(*p[:3]) - M[:3, 3]) @ M[:3, :2]; at = [M] + [m @ M for m in mirrors]; eye = np.eye(4); torn = Torn(q, [(*local(p), *np.broadcast_to(p[3:], 2)) for p in (*holes, *bites)], getattr(paint, 'pitch', 1.8), getattr(paint, 'row', 2.2), seed, getattr(paint, 'flat', False)); main = torn.sheet()
        sides = np.concatenate([np.c_[q[i], q[(i + 1) % len(q)]] .reshape(1, 2, 2) for i in edges]) if len(edges) else np.zeros((0, 2, 2))
        def edge(p, sides=sides):
            d = np.full(len(p), 9.)
            for a, e in sides: v = e - a; t = np.clip(((p - a) @ v) / (v @ v), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(p - a - t * v, axis=1))
            return d
        main.edge = edge if not torn.gone else lambda p: (lambda d: np.where(d < 4, 10 + d, edge(p)))(torn.near(p)); sheets = [main]; ribbed = [(q[i], q[(i + 1) % len(q)]) for i in ribs]          # the way to the next side, and from 10 on that to the next hole: both hold when the roof sags later
        if snowy: main.normal = np.broadcast_to(unit(V(0, 0, 1) * math.sqrt(1 - SLOPE ** 2) + M[2, :3] * SLOPE), main.at.shape).copy()
        if kicked is not None:                                           # the strip at the eave, which begins with the slant of the roof and ends flatter
            K, k = b.plane(kicked); I = np.linalg.inv(M); P = (np.array(kicked, float) - M[:3, 3]) @ M[:3, :3]; no = np.array([V(0, 0, 1.) if i >= len(P) - 2 else I[:3, :3] @ K[:3, 2] for i in range(len(P))]); no[:2] = unit(no[:2] * 1.6 - V(0, 0, .6)); long = np.linalg.norm(k[2] - k[1]); flat = np.c_[P[:, 0], [-long, -long, 0, 0]] if len(P) == 4 else P[:, :2]; strip = Sheet(P, no, flat, np.array([(0, 1, 2), (0, 2, 3)]), lambda p, low=-long: p[:, 1] - low); low = P[:2]; sheets += [strip, Sheet(np.concatenate([low, low - V(0, 0, 1) * thick]), np.tile((I[:3, :3] @ unit(V(*K[:3, 2][:2], 0)))[None], (4, 1)), np.c_[np.r_[low[:, 0], low[:, 0]], [-long, -long, -long - thick, -long - thick]], np.array([(0, 1, 3), (0, 3, 2)]))]
        if only: sheets = sheets[1:]
        sheets += torn.rims(thick, bool(len(edges))); top = q[:, 1].max()
        def skin(c):
            paint(c); rim_ = np.abs(c.LN[:, 2]) < .55; on = ~rim_                    # by where it looks and not by its place, which is another one once the roof has sagged
            if ribs: c.lay(.86 * on * step(3.0, .9, edge(np.c_[c.a, c.b], ribbed) + .8 * (cloud(c.P, .5, seed, 2) - .5)), paint.cap * .5)
            if hasattr(paint, 'pitch'): c.col = c.col * (1 - .55 * rim_ * (1 - np.abs(np.sin(np.pi * c.a / paint.pitch))))[:, None]          # the round ends of its tiles
            if hasattr(paint, 'snow') and not b.winter: thaw = step(3.6, .6, np.minimum(c.b + 1.5, top - c.b) + 5 * (cloud(c.P, .16, seed + 30, 2) - .5)); c.lies -= .30 * thaw * on
            if torn.gone: d = np.where(c.edge >= 10, c.edge - 10, 9.); c.lay(on * .5 * step(.7, .15, d), rgb(140, 104, 82)); c.lay(on * .35 * step(3.2, .6, d + 2.4 * (cloud(c.P, .5, seed, 2) - .5)), BURNT); c.lay(rim_ * .7, BURNT)
        b.share(sheets, skin, at, fine=fine)
        if torn.gone and hasattr(paint, 'pitch') and (loose := torn.askew(seed)): w, h = paint.pitch * .48, paint.row * .5; b.add([panel(np.eye(4), [(-w, -h), (w, -h), (w, h), (-w, h)])], lambda c: (paint(c, c.a + w, c.b + h), np.multiply(c.col, .92, out=c.col)), [m @ k for m in at for k in loose], fine=1.4)
        if torn.gone: b.share(torn.below(2.1), charred, at, fine=fine * .5); b.rafters(M, q, [(*local(p), np.max(p[3:])) for p in (*holes, *bites)], seed)
        return M
    def rafters(b, M, q, torn, seed=1):
        """The beams below the tiles, where these are gone, some of them broken."""
        gap = b.gap; g = np.random.default_rng(seed + 20); lo, hi = q.min(0), q.max(0); rows = []
        def span(x):
            s = [a[1] + (e[1] - a[1]) * (x - a[0]) / (e[0] - a[0]) for a, e in zip(q, np.roll(q, -1, 0)) if (a[0] - x) * (e[0] - x) < 0]; return (min(s), max(s)) if len(s) > 1 else None
        for x in np.arange(lo[0] + gap / 2, hi[0], gap):
            near = [(u, v, r) for u, v, r in torn if abs(x - u) < r * 1.05]
            if not near or span(x) is None: continue
            y0, y1 = span(x); u, v, r = near[0]; a, e = max(y0, v - r * 1.1), min(y1, v + r * 1.1)
            if g.uniform() < .45: e = a + (e - a) * g.uniform(.3, .65)
            if e - a > 1: rows.append((a, e, x))
        for a, e, x in rows: b.bar((x, a, -1.), (x, e, -1. - .4 * g.uniform(0, 1)), [(-.4, -.45), (.4, -.45), (.4, .45), (-.4, .45)], lambda c: (c.lay(c.all, OAK * .8), c.lay(.5 * cloud(c.P, .3, 3, 2), BURNT)), w=0, at=M, fine=.6)
        for v in np.arange(lo[1] + 5, hi[1] - 1, 2.2 * gap):
            for u, w, r in torn:
                row = [a[0] + (e[0] - a[0]) * (v - a[1]) / (e[1] - a[1]) for a, e in zip(q, np.roll(q, -1, 0)) if (a[1] - v) * (e[1] - v) < 0]
                if abs(v - w) < r and len(row) > 1 and (x1 := min(max(row) - .6, u + r)) > (x0 := max(min(row) + .6, u - r)) + 1: b.bar((x0, v, -1.9), (x1, v, -1.9), [(-.45, -.5), (.45, -.5), (.45, .5), (-.45, .5)], OAK * .6, w=0, at=M, fine=.6)
    def roofing(b, x, y, z, tile, hips=(0, 0), kick=(2.3, 1.2), wounds={}, r=.58, fine=1.25, flat=0., thick=.5, alike=True):
        """A roof over the rectangle x, y, its ridge along X: z are the heights of its eaves and its ridge. hips: how far in from each end the ridge stops, 0: a gable. flat: the roof is cut off level at the height of its ridge, so wide to each side. alike: its left and its right side have one picture; not where a chimney stands on one of them only, or its shade lies on the other too. kick: so far out and down its lowest strip bends. wounds: holes as (place along, height, radius) on the left `L`, the right `R`, the hip ahead `A` and behind `B`; `bites`, (x, y, z, radius), take away what is near. Out: f(along, height, side) -> where a dormer stands on it."""
        (x0, x1), (y0, y1), (z0, z1), (h0, h1) = x, y, z, hips; mid, half = (y0 + y1) / 2, (y1 - y0) / 2 - flat; slant = half / (z1 - z0); r0, r1 = x0 + h0, x1 - h1; bites = wounds.get('bites', ()); o, d = kick or (0, 0); X0, X1 = x0 - o * bool(h0), x1 + o * bool(h1)
        fields = {'L': ([(x1, y1, z0), (x0, y1, z0), (r0, mid + flat, z1), (r1, mid + flat, z1)], ((X1, y1 + o), (X0, y1 + o))), 'R': ([(x0, y0, z0), (x1, y0, z0), (r1, mid - flat, z1), (r0, mid - flat, z1)], ((X0, y0 - o), (X1, y0 - o)))}
        if h1: fields['A'] = [(x1, y0, z0), (x1, y1, z0), *dict.fromkeys(((r1, mid + flat, z1), (r1, mid - flat, z1)))], ((X1, y0 - o), (X1, y1 + o))
        if h0: fields['B'] = [(x0, y1, z0), (x0, y0, z0), *dict.fromkeys(((r0, mid - flat, z1), (r0, mid + flat, z1)))], ((X0, y1 + o), (X0, y0 - o))
        def spot(k, q, h):                                               # a place on one of the fields
            t = (h - z0) / (z1 - z0); return (q, mid + (flat + half * (1 - t)) * (1 if k == 'L' else -1), h) if k in 'LR' else ((x1 - h1 * t) if k == 'A' else (x0 + h0 * t), q, h)
        hurt = {k: dict(holes=[(*spot(k, q, h), *rest) for q, h, *rest in wounds.get(k, ())], bites=[q for q in bites if abs((V(*q[:3]) - V(*pts[0])) @ unit(area(np.array(pts) - V(*pts[0])))) < q[3] * .8]) for k, (pts, _) in fields.items()}; hurt = {k: {n: v for n, v in w.items() if v} for k, w in hurt.items()}
        M = np.diag([1., -1, 1, 1]); M[1, 3] = 2 * mid; edges = [i for i, on in ((0, not kick), (1, not h0), (3, not h1)) if on]; whole = alike and not hurt['L'] and not hurt['R']
        for k, (pts, low) in fields.items():
            if k == 'R' and whole: continue
            mine = edges if k != 'R' else [{1: 3, 3: 1}.get(i, i) for i in edges]; strip = None
            if kick: strip = [(*low[0], z0 - d), (*low[1], z0 - d), pts[1], pts[0]]
            near = [q for q in hurt[k].get('bites', ()) if strip and q[2] - q[3] * .6 < z0]
            b.slope(pts, tile, [M] if k == 'L' and whole else (), edges=mine if k in 'LR' else [0] * (not kick), kicked=strip if not near else None, fine=fine, thick=thick, **hurt[k])
            if near:                                                     # what is left of the strip at the eave
                a, e, f, g = (V(*q) for q in strip); t = np.linspace(0, 1, 60); on = np.array([all(np.linalg.norm(a + (e - a) * s - V(*q[:3])) > q[3] * .9 for q in near) for s in t]); cuts = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2)
                for i, j in cuts:
                    if j - i > 4: s, u = t[i], t[j - 1]; b.slope(pts, tile, kicked=[a + (e - a) * s, a + (e - a) * u, g + (f - g) * u, g + (f - g) * s], only=True, fine=fine)
        for f in {flat, -flat}: b.ridge((r0 - .1 * (not h0), mid + f, z1), (r1 + .1 * (not h1), mid + f, z1), tile.ridge, r, bites)
        for on, tip, x_, X_ in ((h1, r1, x1, X1), (h0, r0, x0, X0)):
            for y_, Y_ in ((y1, y1 + o), (y0, y0 - o)):
                if on: b.ridge((tip, mid + (flat if y_ == y1 else -flat), z1 - .1), (x_, y_, z0 + .1), tile.ridge, r * .85, bites); kick and b.ridge((x_, y_, z0 + .1), (X_ - .2 * np.sign(X_ - x_), Y_ - .2 * np.sign(Y_ - y_), z0 - d + .2), tile.ridge, r * .8, bites)
        turn = {'L': 90, 'R': -90, 'A': 0, 'B': 180}; stand = lambda q, h, k: put((*spot(k, q, h)[:2], 0), turned(('z', turn[k]))); stand.slant = slant; stand.hip = (h1 or h0) / (z1 - z0); return stand
    def ridge(b, a, e, paint, r=.55, cut=(), **k):
        """Round tiles along a ridge or a hip from a to e. cut: (x, y, z, radius) where they are gone."""
        a, e = V(*a), V(*e); long = np.linalg.norm(e - a)
        if long < .5: return
        t = np.linspace(0, 1, max(2, int(long / .8))); on = np.array([all(np.linalg.norm(a + (e - a) * s - p[:3]) > p[3] * .95 for p in cut) for s in t]); i = 0
        while i < len(t):
            if not on[i]: i += 1; continue
            j = i
            while j + 1 < len(t) and on[j + 1]: j += 1
            if j > i: p, q = a + (e - a) * t[i], a + (e - a) * t[j]; net = men.pipe([p, q], [r, r], 6, up=(.01, .02, 1)); b.add(soft(net, True), lambda c, p=p, d=unit(e - a): paint(c, (c.P - p) @ d), fine=.8, **k)
            i = j + 1
    def collar(b, x, y, corners, r, z, tile, turn=0., wounds=(), hips=0., **k):
        """A roof round a tower at x, y: so many corners; r: from its middle to its sides, below and above (0: a spire); z: the same heights. wounds: (holes, bites) in the world's places, then no side shares its picture. hips: so thick are the tiles along its edges."""
        (r0, r1), (z0, z1), half = r, z, math.tan(math.pi / corners); pts = [V(r0, -r0 * half, z0), V(r0, r0 * half, z0)] + ([V(r1, r1 * half, z1), V(r1, -r1 * half, z1)] if r1 > .1 else [V(0, 0, z1)]); M = [put((x, y, 0), turned(('z', turn + i * 360 / corners))) for i in range(corners)]; k = {'edges': (0,), 'fine': 1.1, 'thick': .7} | k; lay = lambda m: [tuple(move(m, p[None])[0]) for p in pts]
        if not wounds: b.slope(lay(M[0]), tile, [m @ np.linalg.inv(M[0]) for m in M[1:]], **k)
        else:
            def near(q, rows, hole=False):
                if hole: n = V(*q[0]) + V(*q[1]) - 2 * V(x, y, z0); return [w for w in rows if w[0] - x and (V(w[0] - x, w[1] - y) @ n[:2]) / np.linalg.norm(n[:2]) / math.hypot(w[0] - x, w[1] - y) > math.cos(math.pi / corners)]
                return [w for w in rows if abs((V(*w[:3]) - V(*q[0])) @ unit(area(np.array(q) - V(*q[0])))) < w[3] * .7 and min(np.linalg.norm(V(*q[0]) + (V(*q[1]) - V(*q[0])) * u + (np.mean(q[2:], 0) - (V(*q[0]) + V(*q[1])) / 2) * v - V(*w[:3])) for u in np.linspace(0, 1, 9) for v in np.linspace(0, 1, 9)) < w[3]]
            for i, m in enumerate(M): q = lay(m); b.slope(q, tile, **{n: w for n, w in (('holes', near(q, wounds[0], True)), ('bites', near(q, wounds[1]))) if w}, seed=i + 2, **k)
        if hips: [b.ridge(lay(m)[0], lay(m)[-1], tile.ridge, hips, wounds[1] if wounds else ()) for m in M]
    def dormer(b, places, wide, low, eave, top, deep, slant, tile, face, light=None, over=.55, out=.5, flank=None, curve=None, fine=1.2):
        """A small house on a roof, alike at all its places: matrices whose X looks out of the roof and whose 0 is its foot. wide; low, eave, top: heights of its foot, its eaves and its ridge; deep, slant: how far back it reaches at its foot, and how much farther for each unit of height. face: paint of its front; light: its window, (wide, middle, tall, paint, shutters). curve: the outline of its front on one side, (half width, height), from below to the eaves."""
        half = wide / 2; side = curve or [(half, low), (half, eave)]; front = [(y, z) for y, z in side] + [(0, top - .35)] + [(-y, z) for y, z in side[::-1]]; F = np.eye(4); F[:3, :3] = np.array([(0, 0, 1), (1, 0, 0), (0, 1, 0)], float); b.share([panel(F, front)], face, places, fine=fine)
        cheek = []
        for (y0, z0), (y1, z1) in zip(side, side[1:]): P = np.array([(0, y0, z0), (-deep - slant * (z0 - low), y0, z0), (-deep - slant * (z1 - low), y1, z1), (0, y1, z1)]); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); n = n * (1 if n[1] > 0 else -1); cheek.append(Sheet(P, np.broadcast_to(n, P.shape), np.c_[-P[:, 0], np.r_[0, 0, 1, 1] * math.dist((y0, z0), (y1, z1)) + math.dist((y0, z0), side[0])], np.array([(0, 1, 2), (0, 2, 3)])))
        MIRROR = np.diag([1., -1, 1, 1]); b.share(cheek, flank or face, [M @ m for M in places for m in (np.eye(4), MIRROR)], fine=fine * .7)
        y = side[-1][0]; rise = (top - eave) / y; ye, ze = y + over, eave - over * rise; back = lambda z: -deep - slant * (z - low) - .3; P = [(out, ye, ze), (back(ze), ye, ze), (back(top), 0, top), (out, 0, top)]; M, q = b.plane(P)
        b.share([panel(np.eye(4), q), rim(np.eye(4), q, .4)], lambda c: tile(c), [m @ k @ M for m in places for k in (np.eye(4), MIRROR)], fine=fine); b.share(soft(men.pipe([(out + .05, 0, top), (back(top), 0, top)], [.4, .4], 5, up=(.01, .02, 1)), True), lambda c: c.lay(c.all, tile.cap), places, fine=.7)
        if light: w, mid, tall, paint, *wing = light; b.share([panel(F @ put((0, mid, .22)), [(-w / 2, -tall / 2), (w / 2, -tall / 2), (w / 2, tall / 2), (-w / 2, tall / 2)]), rim(F @ put((0, mid, .22)), [(-w / 2, -tall / 2), (w / 2, -tall / 2), (w / 2, tall / 2), (-w / 2, tall / 2)], .25)], lambda c: paint(c, c.b + w / 2, c.c - mid + tall / 2), places, fine=1.9); wing and b.shutters(places, w, tall, wing[0], wing[1], at=F @ put((0, mid, 0)))

    def shed(b, places, wide, low, eave, rise, slant, tile, face, light=None, over=.4, out=.5, fine=1.2, cheek=None):
        """A dormer under one sloping field of tiles, which rises backwards by `rise` for each unit. The rest as of dormer."""
        deep = (eave - low) / (1 / slant - rise); y = wide / 2; F = np.eye(4); F[:3, :3] = np.array([(0, 0, 1), (1, 0, 0), (0, 1, 0)], float); MIRROR = np.diag([1., -1, 1, 1]); b.share([panel(F, [(-y, low), (y, low), (y, eave), (-y, eave)])], face, places, fine=fine)
        P = np.array([(0, y, low), (-deep, y, eave + rise * deep), (0, y, eave)]); b.share([Sheet(P, np.broadcast_to(V(0, 1., 0), P.shape), P[:, [0, 2]], np.array([(0, 1, 2)]))], cheek or face, [M @ m for M in places for m in (np.eye(4), MIRROR)], fine=fine * .8)
        top = eave + rise * (deep + .4); M, q = b.plane([(out, -y - over, eave - rise * out), (out, y + over, eave - rise * out), (-deep - .4, y + over, top), (-deep - .4, -y - over, top)]); b.share([panel(np.eye(4), q), rim(np.eye(4), q, .45)], tile, [m @ M for m in places], fine=fine)
        if light: w, mid, tall, paint = light; G = F @ put((0, mid, .22)); q = [(-w / 2, -tall / 2), (w / 2, -tall / 2), (w / 2, tall / 2), (-w / 2, tall / 2)]; b.share([panel(G, q), rim(G, q, .25)], lambda c: paint(c, c.b + w / 2, c.c - mid + tall / 2), places, fine=1.9)

    def stack_of(b, x, y, z, paint, lip=.45, pots=0):
        """A square chimney, its head a little wider, black above. pots: so many clay pots on it."""
        b.box(x, y, (z[0], z[1] - 1.3), paint, w=.15, fine=.9); head = (x[0] - lip, x[1] + lip), (y[0] - lip, y[1] + lip); b.box(*head, (z[1] - 1.5, z[1]), lambda c: (c.lay(c.all, rgb(166, 158, 146)), c.lay((c.N[:, 2] > .9) * step(-.55, -.75, np.maximum(np.abs(c.a) - (x[1] - x[0]) / 2, np.abs(c.b) - (y[1] - y[0]) / 2)), DARK * .7), np.subtract(c.lies, (c.N[:, 2] > .9) * .6, out=c.lies)), w=.2, fine=1.)
        for i in range(pots): u = (i + .5) / pots; long = y[1] - y[0] > x[1] - x[0]; b.round([(0, .7), (1.5, .6), (1.5, .4), (1., 0)], put((sum(x) / 2 if long else x[0] + (x[1] - x[0]) * u, y[0] + (y[1] - y[0]) * u if long else sum(y) / 2, z[1] - .2), UP), rgb(150, 92, 66), 8, w=0, fine=.7)
    def flue(b, at, high, r=.9, paint=rgb(176, 176, 172)): b.round([(-1.5, r), (high, r), (high, r * .75), (high - 1, 0)], put(at, UP), lambda c: (c.lay(c.all, paint, .6), c.lay(step(high - .3, high - .6, c.a) * (np.hypot(c.b, c.c) < r * .8), DARK), np.subtract(c.lies, 1, out=c.lies)), 9, w=0, fine=.7)

    # ---- on walls
    def on_wall(b, path, side, at, high, out=0.):
        """A place on a wall: X along it to the right of who looks at it, Y up, Z outwards."""
        P = flatly(path); a, e = P[side % len(P)], P[(side + 1) % len(P)]; d = unit(e - a); return put((*(a + d * at), high), np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1)) @ put((0, 0, out))
    def shutters(b, places, wide, tall, paint, broad=None, at=None, gone=()):
        """Two open wings beside each window; places as of on_wall, in the middle of the window."""
        s = broad or wide * .55; at = np.eye(4) if at is None else at; q = [(-s / 2, -tall / 2), (s / 2, -tall / 2), (s / 2, tall / 2), (-s / 2, tall / 2)]; E = put((0, 0, .34)); M = [m @ at @ put((k * (wide / 2 + s / 2 + .1), 0, 0)) for i, m in enumerate(places) for k in (1, -1) if (i, k) not in gone]; M and b.share([panel(E, q), rim(E, q, .34)], paint, M, fine=1.5)

    def flowers(b, places, wide, colour=rgb(150, 104, 58)):
        """A box of flowers below a window; places as of on_wall, at its upper edge."""
        h = wide / 2; b.share(solid([[(x, y, z) for x, y in ((-h, -1.5), (h, -1.5), (h, -.2), (-h, -.2))] for z in (0, 1.5)], .1), colour, places, fine=1.); b.share(solid([[(x, y, z) for x, y in ((-h - .1, -.5), (h + .1, -.5), (h - .2, .9), (-h + .2, .9))] for z in (.1, 1.9)], .2), blooms, places, fine=1.3)
    def balustrade(b, path, high=4.2, paint=None, gap=6., boards=rgb(196, 146, 78)):
        """A railing of boards with gaps between them, seen from both sides, a rail on it and posts. path: (x, y, z) at its foot."""
        wood = paint or boards
        for a, e in zip(path, path[1:]):
            long = math.dist(a, e); L = np.linalg.norm(V(*e)[:2] - V(*a)[:2])
            def slats(c): c.lay(c.all, wood, .9); k = step(.24, .30, np.abs((c.a / 1.5) % 1 - .5)) * (c.b > .6) * (c.b < high - .7) * (np.abs(c.c) > .05); c.lay(k * .9, wood * .22)
            M = along(a, e) @ put((0, 0, 0), turned(('x', 90))); b.add(solid([[(x, y, z) for x, y in ((0, .2), (long, .2), (long, high - .3), (0, high - .3))] for z in (-.15, .15)], 0), slats, M, fine=1.); b.bar(V(*a) + V(0, 0, high - .2), V(*e) + V(0, 0, high - .2), [(-.45, -.3), (.45, -.3), (.45, .3), (-.45, .3)], wood * 1.06, w=.1, fine=.7)
        pts = [V(*a) + (V(*e) - V(*a)) * i / n for a, e in zip(path, path[1:]) for n in [max(1, round(math.dist(a, e) / gap))] for i in range(n + 1)]; seen = []
        for p in pts:
            if all(np.linalg.norm(p - q) > 1 for q in seen): seen.append(p); b.box((p[0] - .4, p[0] + .4), (p[1] - .4, p[1] + .4), (p[2] - .6, p[2] + high + .3), wood * .9, w=.1, fine=.6)

    # ---- what is broken
    def sag(b, since, line, low, high):
        """A roof has given way: all that was built since `since` (b.now(), taken before) comes down with its ridge, which lies along X, and what is as low as its eaves stays. line: [(x, how far down), ..]; low, high: heights of its eaves and its ridge."""
        R, X, D = b.lean, *np.array(line, float).T; ax, o = R[:2, 0], R[:2, 3]; G = np.diff(D) / np.diff(X)
        def f(at): u = (np.asarray(at)[:, :2] - o) @ ax; i = np.clip(np.searchsorted(X, u) - 1, 0, len(G) - 1); on = (u > X[0]) * (u < X[-1]); return np.interp(u, X, D), (G[i] * on)[:, None] * ax, i
        b.sink(since, (f, [(o + ax * x, ax) for x in X]), low, high)
    def crooked(b, M, z, *turns, down=0.): return M @ put((0, 0, z - down), turned(*turns)) @ put((0, 0, -z))          # a dormer that has come loose at its foot
    def litter(b, at, r, n, wall, tile=None, high=1.5, size=(1.2, 2.8), seed=1, beams=2, slabs=2):
        """What has come down at the foot of a wall: a low heap, pieces of wall, pieces of roof with their tiles, beams."""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); high and b.heap(at, (rx, ry), high * .8, lambda c: b.broken(c, tile), seed=seed, n=12, fine=1.); q = [[], []]
        for i in range(n): k, t, s = g.uniform(0, 1) ** .7, g.uniform(0, 6.283), g.uniform(*size); M = put((at[0] + rx * 1.15 * k * math.cos(t), at[1] + ry * 1.15 * k * math.sin(t), at[2] + high * (1 - k) + .12 * s), turned(('x', g.uniform(-40, 40)), ('y', g.uniform(-40, 40)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; q[i % 2].append(M)
        for i, places in enumerate(q): o = ragged(0, 0, (.62, .45), seed + i, 4, .4); b.add([sh for sh in solid([np.c_[o * k, np.full(4, z)] for z, k in ((-.26, .9), (.26, 1))], 0) if sh.normal[:, 2].mean() > -.5], (lambda c: (wall(c), c.lay(.5 * c.all, rgb(100, 84, 68)))) if i or tile is None else lambda c: c.lay(c.all, tile.base * .95), places, fine=1.6)
        spot = lambda k=.8: V(at[0] + rx * k * g.uniform(-1, 1), at[1] + ry * k * g.uniform(-1, 1), at[2] + high * .7)
        for i in range(slabs * (tile is not None)): b.slab_of_roof(spot(.9), (g.uniform(5, 7.5), g.uniform(3.6, 5.2)), tile, ('x', g.uniform(-28, 28)), ('y', g.uniform(-28, 28)), ('z', g.uniform(0, 360)), seed=seed + i, beams=False)
        for i in range(beams): p = spot(); a = g.uniform(0, 6.3); l = g.uniform(3.5, 7); b.bar(p - V(math.cos(a), math.sin(a), g.uniform(-.1, .3)) * l / 2, p + V(math.cos(a), math.sin(a), g.uniform(-.1, .3)) * l / 2, [(-.4, -.4), (.4, -.4), (.4, .4), (-.4, .4)], lambda c: (c.lay(c.all, OAK * .7), c.lay(.6 * cloud(c.P, .4, seed, 2), BURNT)), w=0, fine=.6)
    def strewn(b, x, y, plans, n=70, high=.5, tones=(rgb(214, 200, 190), rgb(58, 58, 66), OAK), seed=1, lie=.6):
        """What a blast has thrown out: small flat pieces, pale and dark, loosely in groups on the ground all round the house, out to the edges x, y; most of them near its walls, none inside `plans`. high: how high the ground lies there (its garden). tones: of stone or plaster, of tiles or slate, of boards."""
        g = np.random.default_rng(seed + 90); inside = lambda p: any(q[0] - .6 < p[0] < q[1] + .6 and q[2] - .6 < p[1] < q[3] + .6 for q in plans); places, lo, hi = [[] for _ in range(5)], V(x[0], y[0]), V(x[1], y[1]); x0, x1, y0, y1 = (f(q[i] for q in plans) for f, i in ((min, 0), (max, 1), (min, 2), (max, 3)))
        def spot():                                                      # beside one of its sides, in the order of their length
            t, far = g.uniform(0, 1), g.uniform(0, 1) ** 1.1; wide, long = x1 - x0, y1 - y0; k = g.uniform(0, 2 * (wide + long))
            if k < 2 * wide: return V(x0 - 4 + (wide + 8) * t, (y0 - 1 - far * (y0 - lo[1])) if k < wide else (y1 + 1 + far * (hi[1] - y1)))
            return V((x0 - 1 - far * (x0 - lo[0])) if k < 2 * wide + long else (x1 + 1 + far * (hi[0] - x1)), y0 - 4 + (long + 8) * t)
        while sum(map(len, places)) < n:
            mid = spot()
            for _ in range(g.integers(2, 7)):
                p = mid + g.normal(0, 2.2, 2); kind = g.choice(5, p=(.30, .24, .20, .16, .10)); s = (.5 + 1.25 * g.uniform(0, 1) ** 1.7) * (1.25 if kind in (0, 2) else 1)
                if inside(p) or not (lo < p).all() or not (p < hi).all(): continue
                M = put((*p, high + .05 + .1 * s), turned(('x', g.uniform(-7, 7)), ('y', g.uniform(-7, 7)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; places[kind].append(M)
        for i, rows in enumerate(places):
            o = ragged(0, 0, ((1.15, .95), (.9, .8), (1.2, .8), (.9, .9), (2.3, .22))[i], seed + i, (5, 4, 5, 4, 4)[i], .45 if i < 4 else .1); tone = tones[(0, 0, 1, 1, 2)[i]]; rows and b.add([panel(np.eye(4), o)], lambda c, tone=tone: (c.lay(c.all, tone, .9), np.multiply(c.col, (.78 + .4 * cloud(c.L, .9, 3, 2) - .3 * step(.3, 0, c.edge))[:, None], out=c.col), np.subtract(c.lies, lie, out=c.lies), c.__setattr__('bare', c.all * 1.)), rows, fine=1.1)
    def slab_of_roof(b, at, size, tile, *turns, seed=4, beams=True):
        """A large piece of a roof that came down in one: its rows of tiles still on it, broken off in steps, the beams of it looking out below"""
        M = put(at, turned(*turns)); g = np.random.default_rng(seed); pitch, row = tile.pitch, tile.row; n, half = max(2, round(size[1] / row)), size[0] / 2; rows = []
        for j in range(n): off = pitch / 2 * (tile.flat and j % 2); x, y = (round((k * half * g.uniform(.72, 1.1) + off) / pitch) * pitch - off for k in (-1, 1)); rows.append((x, y, (j - n / 2) * row))
        line = [(y, v + d) for x, y, v in rows for d in (0, row)] + [(x, v + d) for x, y, v in rows[::-1] for d in (row, 0)]; line = [p for p, q in zip(line, line[1:] + line[:1]) if math.dist(p, q) > 1e-6]; quads = np.array([(x0, v, y0, v + row) for x0, y0, v in rows]); P = np.concatenate([[(a, v), (e, v), (e, w), (a, w)] for a, v, e, w in quads]); k = np.arange(n)[:, None, None] * 4
        b.add([Sheet(np.c_[P, 0 * P[:, :1] - .5], np.tile(V(0, 0, -1.), (len(P), 1)), P, (np.array([(0, 2, 1), (0, 3, 2)]) + k).reshape(-1, 3))], charred, M, fine=.3); b.add([Sheet(np.c_[P, 0 * P[:, :1]], np.tile(V(0, 0, 1.), (len(P), 1)), P, (np.array([(0, 1, 2), (0, 2, 3)]) + k).reshape(-1, 3), ways([line])), rim(np.eye(4), line, .5)], lambda c: (tile(c, c.a, c.b + n / 2 * row), c.lay((c.c < -.05) * .7, BURNT)), M, fine=1.1)
        if beams:
            for x in np.arange(-size[0] * .36, size[0] * .4, 4.2): b.bar((x, -size[1] * .45, -.9), (x, size[1] * g.uniform(.46, .68), -.9), [(-.35, -.4), (.35, -.4), (.35, .4), (-.35, .4)], OAK * .6, w=0, at=M, fine=.6)
    def broken(b, c, tile=None):
        """Rubble as one sees it from afar: brown dust, lumps of plaster, and shards of the tiles that fell"""
        c.lay(c.all, rgb(96, 78, 62)); n = cloud(c.P, .75, 31, 2); c.lay(.4 * step(.56, .68, n), rgb(146, 130, 112)); c.lay(.6 * step(.46, .36, n), rgb(78, 56, 44) if tile is None else tile.base * .7); c.col = c.col * (.72 + .5 * cloud(c.P, 1.6, 8, 1))[:, None]
    def attic(b, plan, z, seed=3, bites=()):
        """The floor below a roof that is open, dark, with what fell on it."""
        b.floor(bitten(plan, bites, seed) if bites else plan, z, lambda c: (planks(rgb(78, 62, 48), 1.4, seed)(c), c.lay(.8 * step(.3, .55, cloud(c.P, .16, seed, 3)), BURNT), np.subtract(c.lies, .6, out=c.lies)), fine=.5)

# ---------------------------------------------------------------- paint
def dice(*q): return (np.sin(sum(np.asarray(a) * k for a, k in zip(q, (12.9898, 78.233, 37.719)))) * 43758.5453) % 1      # one number for each tile, 0 to 1
def covered(c, much=1., seed=5, gap=0.):
    """Snow that lies thin and soft on a roof, a little thicker here than there, and lets one see the rows of tiles: the drawing takes this number as it is. gap: where two tiles meet."""
    c.lies += much * (.92 + .50 * (cloud(c.P, .10, seed + 2, 3) - .5) + .26 * (cloud(c.P, .6, seed + 4, 2) - .5) - .20 * gap) * step(.2, .5, c.N[:, 2]) - .75 * step(.55, .92, c.N[:, 2])
SNOW = rgb(184, 192, 199)
def snowed(c):
    """Winter: the snow that else the drawing lays is painted, and the drawing lays none. How much lies somewhere stands in c.lies, as in summer. It is thick and lies in soft clumps, a little blue between them; what is below looks out in few places and where it has burnt; where smoke lay it is grey. Its clumps go by the place on the roof and not in space, so that all roofs of a town have them from one place of its picture."""
    much = np.clip(.75 * step(.38, .86, c.N[:, 2]) + c.lies, 0, 1.1); soil = c.__dict__.get('soil', 0 * much); clump, small = cloud(c.L, .36, 61, 2), cloud(c.L, .95, 62, 2); k = step(.10, .78, much + .5 * (clump - .5) + .18 * (small - .5)) * step(.05, .30, much)
    c.col = mix(c.col, SNOW * ((.66 + .36 * clump + .32 * small)[:, None] * (1 - (1 - step(.3, .6, clump))[:, None] * V(.05, .03, 0))) * (1 - .60 * soil)[:, None], .95 * k); c.glow = c.glow * (1 - k)[:, None]; c.rough = np.maximum(c.rough, .85 * k); c.lies[:] = -9.
def streaky(c):
    """Soft stripes that run up a wall or along the slope of a roof, as rain and smoke draw them, 0 to 1"""
    flat = np.abs(c.N[:, 2]) > .95; return np.where(flat, cloud(c.P, .2, 51, 3), cloud(np.c_[c.t * .34, c.s * .06, 0 * c.t + 5], 1., 51, 3))
def sooty(c, k):
    """Soot, k of it: below .1 none, a veil at .5, black from 1 on"""
    fine = cloud(c.P, .55, 53, 1); k = np.where(k > .02, k + .35 * (fine - .5), 0); film, core = step(.10, .75, k), step(.50, 1.05, k); c.col = c.col * (1 - film[:, None] * V(.52, .53, .53)); c.lay(.9 * core, rgb(30, 28, 27) * (.75 + .7 * fine)[:, None]); c.lies -= .7 * core if c.winter else .8 * film; c.soil = film; c.bare = np.maximum(c.bare, film); c.glow = c.glow * (1 - step(.25, .6, k))[:, None]
def burn(c, fires, char, blots=1.9, mouths=(), upright=.5, patchy=False):
    """What fire has done to a house: soot in streaks that go up from each fire (x, y, z, radius), and fields of it on all the rest, `char` in the mean. blots: how much these differ, below 1 they are small and ragged, as on rough stone; mouths: openings, each with a black tongue above it. What stands upright burns less: people know a hit house by walls that are still light between black windows."""
    run = streaky(c) - .5; run = run if blots > 1 else 1.1 * run + .9 * (cloud(c.P * V(1, 1, .4), .5, 57, 2) - .5); char = np.where(np.abs(c.N[:, 2]) < .5, upright, 1.) * char
    if patchy: run = 1.3 * (cloud(c.P * V(1, 1, .8), .09, 57, 3) - .5) + 1.5 * (cloud(c.P, .33, 58, 3) - .5); k = char * (.33 + 2.5 * (cloud(c.P, .045, 50, 3) - .5)) + 1.1 * run
    else: k = char * (.42 + blots * (cloud(c.P, .055, 50, 2) - .5)) + 1.2 * char * run
    for x, y, z, r in fires: up = (c.z - z) / r; d = np.hypot(c.x - x, c.y - y) / r; k = np.maximum(k, 1.28 - d * (1 - .25 * np.clip(up, 0, 1)) - np.where(up > 0, .32 * up, -1.1 * up) + 1.7 * run - .25 * (1 - upright) * (np.abs(c.N[:, 2]) < .5))
    for x, y, z, w in mouths: up = (c.z - z) / w; d = np.hypot(c.x - x, c.y - y) / w; k = np.maximum(k, (up > -.6) * (1.5 - 1.2 * d * (1 - .25 * np.clip(up, 0, 1)) - .34 * np.maximum(up, 0) + 1.7 * run))
    c.col = c.col * (1 - (.06 if patchy else .11) * np.minimum(char, 1))[:, None]; sooty(c, np.maximum(k, 0))
def gloom(c): c.lay(c.all, GLOOM); c.col = c.col * (.6 + .8 * cloud(c.P, .35, 3, 2))[:, None] * (1 - .35 * step(.16, .05, np.abs((c.t / 2.6) % 1 - .5)))[:, None]; c.bare = c.all * 1.; c.lies -= 9          # the inside of a house in which it has burnt
def charred(c): c.lay(c.all, rgb(25, 22, 21)); row = np.floor(c.b / 1.3); c.col = c.col * (.6 + .8 * dice(row, np.floor(c.a / 6 + .4 * row), 4))[:, None] * (1 - .6 * step(.14, .04, np.abs((c.b / 1.3) % 1 - .5) * 1.3 - .5 + .14))[:, None]; c.bare = c.all * 1.; c.lies -= .5          # boards below the tiles
class tiles_:
    """A roof of clay tiles in rows: each tile round across, a little other than its neighbours, deep dark joints between them, each row with its light lower edge and the shade below it. base: their colour; cap: of ridges. flat: plain tiles (beaver tails), moved by half a tile from row to row. snow: how much lies on it in winter; relief: how deep the shade between them is. hit: how much the roof has suffered, 0 to 1: its rows bend, here and there a single tile is missing; the holes are torn by `slope`."""
    def __init__(t, base, pitch=1.75, row=2.3, seed=3, spread=.13, flat=False, cap=None, snow=1., hit=0., relief=1.): t.relief = relief; t.base, t.pitch, t.row, t.seed, t.spread, t.flat, t.snow, t.hit = base, pitch, row, seed, spread, flat, snow, hit; t.cap = base * .9 if cap is None else cap
    def __call__(t, c, u=None, v=None):
        u, v = c.a if u is None else u, c.b if v is None else v
        if t.hit: v = v + 3.4 * t.hit * (cloud(np.c_[u * .05, v * .08, 0 * u + t.seed], 1., 7, 2) - .5)
        j = np.floor(v / t.row); u = u + (t.pitch / 2 * (j % 2) if t.flat else 0); i = np.floor(u / t.pitch); a, b = u / t.pitch - i, v / t.row - j; n, m = dice(i, j, t.seed), dice(i, j, t.seed + 9); c.lay(c.all, t.base, .85)
        c.col = c.col * (1 + t.spread * (2 * n - 1) - .16 * (m > .9) + .08 * (m < .1))[:, None] * (1 + V(.05, 0, -.06) * (2 * m - 1)[:, None]); blotch(c, 1.07, .87, .055, t.seed, .8)
        joint = np.exp(-(np.minimum(a, 1 - a) * t.pitch / .17) ** 2); side = 1 - .26 * joint * (b < .85) if t.flat else (.68 + .48 * np.clip(np.sin(a * np.pi), 0, 1) ** .8 - .05 * np.sin(a * 2 * np.pi)) * (1 - .34 * joint); below = 1 + .15 * np.exp(-((b - .13) * t.row / .30) ** 2) - .52 * np.exp(-((1 - b) * t.row / .42) ** 2)
        c.col = c.col * np.clip(1 + t.relief * (side * below - 1), .14, 2)[:, None]; covered(c, t.snow, t.seed, np.exp(-(np.minimum(b, 1 - b) * t.row / .45) ** 2))
        if t.hit: gone = (n < .05 * t.hit * step(.46, .6, cloud(np.c_[i * .17, j * .24, j * 0. + t.seed], 1., 5, 2))) * 1.; c.lay(gone * .8, rgb(34, 29, 27)); c.lies -= .5 * gone
    def ridge(t, c, way): c.lay(c.all, t.cap, .85); i = np.floor(way / 1.9); d = np.abs((way / 1.9) % 1 - .5) * 1.9; c.col = c.col * (1 + .16 * (dice(i, i * 0, 3) - .5) - .38 * step(.62, .95, d))[:, None]; covered(c, t.snow * .8, t.seed)
def stucco(base, foot=None, top=None, seed=3, stain=.22, foot_high=6.):
    """Smooth plaster with soft fields; foot: the colour of its base, up to foot_high."""
    def paint(c): c.lay(c.all, base, .92); blotch(c, 1.04, .94, .07, seed, .7); foot is not None and (c.lay(step(foot_high + .1, foot_high - .1, c.z), foot), c.lay(band(foot_high - .1, foot_high + .5, c.z, .12), foot * .8)); top is not None and streaks(c, top, stain, rgb(120, 104, 84), 9, seed)
    return paint
@functools.cache
def casement(wide, high, across=2, up=3, lit=True, bars=(.86, .82, .74), glow=(.90, .77, .15), curtain=True):
    """A window of wood with so many panes; behind the glass pale curtains at both sides. By night it is lit; paint.dark is the same where nobody is at home."""
    def paint(c, u, v):
        frame = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); a, b = np.abs((u / wide * across + .5) % 1 - .5) * wide / across, np.abs((v / high * up + .5) % 1 - .5) * high / up; bar = np.maximum(step(.52, .36, frame), np.maximum(step(.26, .14, a), step(.24, .12, b)))
        sky = step(.1, 1, v / high * .8 + .3 * u / wide); c.lay(c.all, mix(rgb(70, 72, 82), rgb(150, 152, 162), .8 * sky)); side = step(.24, .17, np.minimum(u, wide - u) / wide) * curtain; c.lay(.6 * side, rgb(206, 196, 188)); c.lay(bar, V(*bars)); c.col = c.col * (1 - .35 * step(.7, .1, high - v))[:, None]; c.rough = .75 - .25 * (1 - bar); c.lies -= 1
        if lit: c.glow = c.glow + V(*glow) * ((1 - .36 * bar) * (.95 + .1 * step(0, .8, v / high) - .1 * side))[:, None]
    if lit: paint.dark = casement(wide, high, across, up, False, bars, glow, curtain)
    return paint
@functools.cache
def burnt_out(wide, high, across=2, up=3, bars=(.5, .44, .38), seed=1):
    """The same window when it has burnt: black, a few bars still in it."""
    def paint(c, u, v): frame = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); i, j = np.floor(u / wide * across + .5), np.floor(v / high * up); a, b = np.abs((u / wide * across + .5) % 1 - .5) * wide / across, np.abs((v / high * up + .5) % 1 - .5) * high / up; bar = np.maximum(step(.5, .36, frame), np.maximum(step(.26, .14, a) * (dice(i, j, seed) > .5), step(.24, .12, b) * (dice(np.floor(u / wide * across), np.floor(v / high * up + .5), seed + 3) > .6))); c.lay(c.all, rgb(24, 21, 20) * (1 + .5 * cloud(c.P, .6, 3, 2))[:, None]); c.lay(bar, V(*bars)); c.lies -= 1
    paint.burnt = True; return paint
def reveal(c): return c.c.max() < .5 and c.c.min() > -2.5                    # the sides of an opening, and not the wall itself
def weathered(c, windows, foot=8., much=1., colour=rgb(112, 104, 92)):
    """What rain and years leave on an old wall: grey streaks below each window, dirt that rises from the ground, large pale and grey fields. windows: (side: 0 looks to -Y, 1 to X, 2 to Y, 3 to -X; its middle along X or Y; the height of its sill; half its width); foot: how high the dirt goes."""
    wall = np.abs(c.N[:, 2]) < .6; side = np.where(np.abs(c.N[:, 1]) > np.abs(c.N[:, 0]), np.where(c.N[:, 1] < 0, 0, 2), np.where(c.N[:, 0] > 0, 1, 3)); u = np.where(side % 2 == 0, c.x, c.y); k, run = np.zeros(len(u)), cloud(np.c_[u * .9, c.z * .08, side * 7.], 1., 71, 2)
    for s, at, sill, half in windows: below = sill - c.z; k = np.maximum(k, (side == s) * step(-.1, .3, below) * np.exp(-np.maximum(below, 0) / 3.2) * step(half + .5, half - .5, np.abs(u - at)))
    k = .62 * k * step(.30, .62, run) + .5 * step(foot, 0, c.z + 9 * (cloud(c.P, .16, 72, 3) - .5)) ** 1.3 + .34 * step(.50, .74, cloud(c.P, .055, 73, 3)); c.lay(np.clip(much * k * wall, 0, .75), colour)
def louvred(base, pitch=.95): return lambda c: (c.lay(c.all, base, .8), c.__setattr__('col', c.col * (.93 + .14 * ridges(c.b, pitch))[:, None]), c.__setattr__('col', c.col * (1 - .22 * step(.5, .25, np.abs(c.edge - .45)) + .1 * step(.3, .1, c.edge))[:, None]))
def timber(c, mask, u, v, beams, colour=OAK, soft_=.12):
    """Beams on a plastered wall: (u0, v0, u1, v1, half their width), with a light upper edge and a shade below."""
    d = np.full(len(u), 9.); low = np.full(len(u), 9.)
    for a, b, e, f, w in beams:
        x, y = e - a, f - b; t = np.clip(((u - a) * x + (v - b) * y) / max(x * x + y * y, 1e-9), 0, 1); q = np.hypot(u - a - t * x, v - b - t * y) - w; d = np.minimum(d, q); q = np.hypot(u - a - t * x - .25, v + .35 - b - t * y) - w; low = np.minimum(low, q)
    c.col = c.col * (1 - .28 * mask * step(.3, -.1, low))[:, None]; on = mask * step(soft_, -soft_, d); tone = .9 + .22 * cloud(np.c_[u, v, u * 0], .5, 9, 2); c.lay(on, colour[None] * tone[:, None]); c.col = c.col * (1 + .1 * on * step(-.35, -.05, d))[:, None]
def fieldstone(base=rgb(146, 148, 156), size=3.2, seed=3, joint=rgb(196, 192, 184), spread=.32):
    """A wall of rough stones of all sizes in pale mortar. u, v: along it and up."""
    def paint(c, u=None, v=None):
        u, v = c.t if u is None else u, c.s if v is None else v; p = np.c_[u / size, v / size * 1.45]; i = np.floor(p); near, next_, tone = np.full(len(p), 9.), np.full(len(p), 9.), np.zeros(len(p))
        for a in (-1, 0, 1):
            for e in (-1, 0, 1): q = i + (a, e); h = np.c_[dice(q[:, 0], q[:, 1], seed), dice(q[:, 0], q[:, 1], seed + 5)] * .8 + .1; d = np.abs(p - q - h).max(1) * .6 + np.linalg.norm(p - q - h, axis=1) * .5; on = d < near; next_ = np.where(on, near, np.minimum(next_, d)); tone = np.where(on, dice(q[:, 0], q[:, 1], seed + 8), tone); near = np.where(on, d, near)
        gap = (next_ - near) * size; c.lay(c.all, base, .95); c.col = c.col * (1 + spread * (tone - .5))[:, None] * (1 + V(.05, .01, -.06) * (2 * tone - 1)[:, None]); c.col = c.col * (1 + .1 * band(.45, .9, gap, .2))[:, None]; c.lay(.75 * step(.42, .18, gap), joint)
    return paint
def framing(long, floors, windows=(), posts=(), w=.42, sill=True, braces=()):
    """The beams of a half-timbered wall from 0 to long: one at each floor, posts at its ends, beside its windows, (place, width, middle, height), and at `posts`, a rail below and above each window. braces: (u0, v0, u1, v1)."""
    out = [(0, z, long, z, w * 1.15) for z in floors] + [(*q, w * .9) for q in braces]
    for lo, hi in zip(floors, floors[1:]):
        mine = [q for q in windows if lo < q[2] < hi]; u = sorted([w, long - w, *posts] + [q[0] + k * (q[1] / 2 + w * .8) for q in mine for k in (1, -1)]); kept = []
        for a in u: kept and a - kept[-1] < w * 2.6 or kept.append(a)
        out += [(a, lo, a, hi, w) for a in kept]
        for z in {round(q[2] - q[3] / 2 - w, 1) for q in mine} if sill else (): out.append((0, z, long, z, w * .8))
        out += [(q[0] - q[1] / 2, q[2] + q[3] / 2 + w, q[0] + q[1] / 2, q[2] + q[3] / 2 + w, w * .8) for q in mine]
    return out
def framed(sides, plaster_, colour=OAK, foot=None):
    """Paint of half-timbered walls. sides: {number of the side: (its first corner, its direction, beams)}."""
    def paint(c):
        plaster_(c)
        if reveal(c): c.lay(c.all, colour * .8); return
        for (x, y), d, beams in sides: n = V(d[1], -d[0]); mask = ((c.LN[:, :2] @ n) > .9) * (np.abs((c.L[:, :2] - V(x, y)) @ n) < 1.5); mask.any() and timber(c, mask * 1., (c.L[:, :2] - V(x, y)) @ V(*d), c.c, beams, colour)
        foot is not None and foot(c)
    return paint
def sides_of(plan, beams):
    """For framed: {side: beams} on the walls of an outline."""
    P = flatly(plan); return [(P[i], unit(P[(i + 1) % len(P)] - P[i]), q) for i, q in beams.items()]
def ashlar(base=rgb(150, 146, 138), size=(3.4, 1.8), seed=3, spread=.12, joint=.24, wide=.18):
    """Cut stone in rows, each a little other"""
    def paint(c, u=None, v=None): u, v = c.t if u is None else u, c.s if v is None else v; j = np.floor(v / size[1]); u = u + size[0] * .5 * (j % 2); i = np.floor(u / size[0]); c.lay(c.all, base, .95); c.col = c.col * (1 + spread * (2 * dice(i, j, seed) - 1))[:, None]; blotch(c, 1.06, .9, .08, seed); d = np.minimum(np.abs((u / size[0] + .5) % 1 - .5) * size[0], np.abs((v / size[1] + .5) % 1 - .5) * size[1]); c.col = c.col * (1 - joint * np.exp(-(d / wide) ** 2))[:, None]
    return paint

# ---------------------------------------------------------------- what grows
def blooms(c):
    """Flowers in a box, seen from afar: green with red and a few yellow spots"""
    g = cloud(c.P, 1.1, 4, 2); c.lay(c.all, rgb(66, 92, 44), .9); c.lay(step(.5, .58, g), rgb(190, 44, 40)); c.lay(step(.62, .66, cloud(c.P, 1.3, 9, 2)), rgb(232, 190, 70))
