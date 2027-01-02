# What the houses of villages and farms have in common: names of their models, poles of bamboo, roofs of poles, straw and boards, woven mats, walls with a gable, windows with awnings, stairs, what breaks. On top of the toolbox for buildings (docs/buildings.md), whose words hold here too.
from buildings import kit
from buildings.kit import *

HOUSES = dict(cbnfarmhse='bamboo_house', cbgrashut1='grass_huts', cbgrashut3='grass_huts', cbgrashut4='grass_huts', cbgrashut2='grass_huts', cbbrnshed='barns', cbnbarncoo='barns', cbgwmill1='wind_mill')                                 # which program makes which house (make.py)
HELD = 'cbnfarmhse', 'cbbrnshed', 'cbnbarncoo', 'cbgwmill1'                # on these one sees from far when soldiers are inside: boards across their openings, a loophole in the roof. They have files of their own then
HOUSES |= {house: HOUSES[house] + ' whole damaged ruin rubble held held_damaged' for house in HELD}
BAMBOO, PALE, BARK, STRAW, MAT, EARTH = rgb(192, 162, 128), rgb(222, 204, 174), rgb(98, 72, 54), rgb(196, 160, 98), rgb(126, 112, 96), rgb(116, 96, 72)
COAL, CHAR, ASHES, SINGED = rgb(23, 22, 22), rgb(50, 42, 37), rgb(146, 140, 132), rgb(104, 64, 34)

# ---------------------------------------------------------------- summer and winter
SNOWED, WINTER = ('cbnfarmhse', 'cbbrnshed', 'cbnbarncoo', 'cbgwmill1'), [False]      # these stand on maps with snow too; whether the house that is being built stands in it
def seasons(make):
    """For `make` of a program: in snow a house is a model of its own, its state is called `whole_snow` (village_snow_parts.py). There the snow is part of its paint, soft and with the wood showing through: what the drawing lays on a house of the maps is torn in hard flecks, and round soot most of all."""
    @functools.wraps(make)
    def made(*house_state):
        state = house_state[-1].removesuffix('_snow'); WINTER[0] = state != house_state[-1]
        try: return make(*house_state[:-1], state)
        finally: WINTER[0] = False
    return made

# ---------------------------------------------------------------- the toolbox, for small pictures and for rows of windows
def triangles(outline, holes=()):
    """As the toolbox's, for walls with several openings in line: each hole is joined to what lies round it only where the cut really begins inside the wall."""
    g = np.random.default_rng(1); loops = [flatly(q) for q in (outline, *holes)]; loops = [q[::-1] if (turning(q) > 0) != (i == 0) else q for i, q in enumerate(loops)]; q = np.concatenate(loops); p = q + g.uniform(-.004, .004, q.shape); at = np.cumsum([0] + [len(k) for k in loops]); rings = [list(range(a, e)) for a, e in zip(at, at[1:])]
    turn = lambda a, b, c: (p[b, 0] - p[a, 0]) * (p[c, 1] - p[a, 1]) - (p[b, 1] - p[a, 1]) * (p[c, 0] - p[a, 0])
    def inside(ring, i, v): a, b, c = ring[i - 1], ring[i], ring[(i + 1) % len(ring)]; return (turn(a, b, v) > 0 and turn(b, c, v) > 0) if turn(a, b, c) > 0 else (turn(a, b, v) > 0 or turn(b, c, v) > 0)
    ring, left = rings[0], rings[1:]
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
def panel(M, outline, holes=()): q, tri = triangles(outline, holes); at = np.c_[q, 0 * q[:, :1]] @ M[:3, :3].T + M[:3, 3]; return Sheet(at, np.broadcast_to(M[:3, 2], at.shape), q, tri, ways([outline, *holes]))

def pack(v, top=0):
    """Lays all pieces on the picture as large as they fit, each as low as it goes: with few large pieces rows leave a third of a small picture empty."""
    N, pad = tank.SIZE, 2; items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in v.pieces for sh in p.sheets]; order = sorted(range(len(items)), key=lambda i: (-min(items[i][3]), -max(items[i][3])))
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
    for _ in range(12): m = math.sqrt(lo * hi); lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.1f} points a unit')
    for i, (p, sh, least, size) in enumerate(items): sh.spot = lambda q, o=V(*where[i][:2]), least=least, k=lo * p.fine, turn=where[i][2]: o + (q - least)[:, ::-1 if turn else 1] * k
tank.pack = pack

# ---------------------------------------------------------------- the house
MODELS = {'whole': ('', '_g'), 'damaged': ('_d', '_dg'), 'ruin': ('_e',), 'rubble': ('_r',), 'held': ('_g',), 'held_damaged': ('_dg',)}
def names(house, state):
    """In whose place one file stands: by day, by night, in snow and by night in snow, and the same where soldiers have moved in. What has a form of its own for winter stands for two of them"""
    weather = ('', 'n', 's', 'sn') if house not in SNOWED else ('s', 'sn') if WINTER[0] else ('', 'n')
    return [house + (f'_{q}' if (q := k.strip('_').replace('g', '') + w + 'g' * ('g' in k)) else '') for k in (MODELS[state][:1] if house in HELD else MODELS[state]) for w in weather]
SOLDIERS = ['POLE', 'HOUSECOLOR01', 'HOUSECOLOR02', 'HOUSECOLOR03', 'HOUSECOLOR04']      # what soldiers bring with them stays the game's: flag, sandbags; their wire is no solid part and stays by itself
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
square = lambda wide, high: [(-wide / 2, 0), (wide / 2, 0), (wide / 2, high), (-wide / 2, high)]

class House(Building):
    """loose: parts of the game's model that are not solid and go all the same, bags: what soldiers put before it, both as one text with commas. fires: (x, y, z, radius) where it has burnt; brown: how much of a brown edge a burn has, 1 for straw."""
    def __init__(b, house, state, coat, loose='', bags='', fires=(), points=512, brown=.25, **look):
        told = state; b.held = state.startswith('held'); state = dict(held='whole', held_damaged='damaged').get(state, state); super().__init__(coat, state, [q for q in loose.split(',') if q], keep=[*SOLDIERS, *(q for q in bags.split(',') if q)] if state in ('whole', 'damaged') else ()); b.replaces, b.points, b.fires, b.winter = names(house, told), points, list(fires), WINTER[0]; b.ledges, b.frost, b.cuts, b.slits = (), (1.9, .72), 0., (); b.look |= dict(rim=.08, dusty=.35, dusthigh=5., dust=rgb(132, 114, 86), deep=.42, bright=1.) | look; b.singed, b.brown = dict(damaged=.30, ruin=.40, rubble=.45).get(b.state, 0.), brown
    def add(b, sheets, paint=None, at=None, both=False, fine=1.):
        """As of the toolbox, and then `snowed` and `burn`. Straw and wood burn: no grey veil as on stone."""
        coat, how, winter, ledges = b.painter(paint), (b.fires, b.singed, b.state, b.brown), b.winter, (b.ledges, b.frost); super().add(sheets, lambda c: (coat(c), winter and snowed(c, *ledges), burn(c, *how)), at, both, fine)
    def spared(b, singed=.10):
        """with b.spared(): what the fire has hardly reached, as a pale piece of roof on a heap"""
        import contextlib
        @contextlib.contextmanager
        def held(): was = b.fires, b.singed; b.fires, b.singed = [], singed; yield; b.fires, b.singed = was
        return held()
    def share(b, sheets, paint, places, **k): b.add(sheets, paint, places, **k) if not b.fires else [b.add([Sheet(s.at, s.normal, s.flat, s.tri, s.edge) for s in sheets], paint, M, **k) for M in places]

    # ---- poles
    def pole(b, a, e, r=.5, paint=None, cols=6, **k): b.poles([(a, e)], r, paint, cols, **k)
    def poles(b, ends, r=.5, paint=None, cols=6, **k):
        """Round poles from (x, y, z) to (x, y, z), a little thinner at their end. Those of one length share their picture."""
        long = {}; [long.setdefault((round(math.dist(a, e) * 2) / 2, b.winter and round(2 * abs(e[2] - a[2]) / max(math.dist(a, e), .1))), []).append(along(a, e)) for a, e in ends]
        for (l, _), at in long.items(): b.share(soft(men.pipe([(0, 0, 0), (l, 0, 0)], [r, r * .85], cols, up=(.01, .02, 1), close=(True, True)), True), paint if paint is not None else cane(PALE), at, **{'fine': .7, **k})
    def field(b, pts, pitch=1.1, paint=None, bites=(), eave=.9, seed=1, lift=0., fine=1., rows=2, swing=.12):
        """A slope of canes that lie side by side and run down it, no two equally thick, with gaps between them through which the dark below shows (`under`). pts: its corners as one who looks at it from outside goes round them, against the clock, the eave first. Each cane ends where the slope does, at the eave up to `eave` further out. bites: (x, y, z, radius) where canes are broken away. lift: so far above the slope."""
        M, q = plane(pts); g = np.random.default_rng(seed); lo, hi = q[:, 0].min(), q[:, 0].max(); n = max(1, round((hi - lo) / pitch)); wide = g.uniform(.72, 1.28, n); wide *= (hi - lo) / wide.sum(); start = lo + np.r_[0, np.cumsum(wide)]; thick = wide * np.where(g.uniform(size=n) < .38, g.uniform(.36, .43, n), g.uniform(.45, .53, n)); s = np.radians((0, 58, 122, 180)); round_ = .13 if b.winter else .48; at, no, flat, tri = [], [], [], []; cut_ = [p[3] for p in b.slits]; near = [(*((V(*p[:3]) - M[:3, 3]) @ M[:3, :2]), p[3]) for p in bites]
        for i in range(n):
            w, r = wide[i], thick[i]; u = start[i] + w / 2; hit = [a[1] + (e[1] - a[1]) * (u - a[0]) / (e[0] - a[0]) for a, e in zip(q, np.roll(q, -1, 0)) if (a[0] - u) * (e[0] - u) < 0]
            if len(hit) < 2: continue
            pieces = [(min(hit) - g.uniform(0, eave), max(hit))]
            for x, y, rad in near:
                half = rad ** 2 - (u - x) ** 2
                if half > 0: h = math.sqrt(half); a, e = y - h * g.uniform(*(.6, 1.3) if rad not in cut_ else (.92, 1.06)), y + h * g.uniform(*(.6, 1.3) if rad not in cut_ else (.92, 1.06)); pieces = [p for v0, v1 in pieces for p in ((v0, min(v1, a)), (max(v0, e), v1)) if p[1] - p[0] > .8]
            for v0, v1 in pieces:
                m = rows if v1 - v0 > 9 or rows > 2 and v1 - v0 > 4 else 1; v = np.linspace(v0, v1, m + 1); off = np.r_[0, g.uniform(-swing, swing, m)] * (v > v0); up = lift + np.r_[g.uniform(-.10, .14), g.uniform(-.12, .12, m)]; rings = [(v0, 0., up[0], V(0, -1, .3))] + [(y, x, h, None) for y, x, h in zip(v, off, up)] + [(v1, off[-1], up[-1], V(0, 1, .3))] * int(v1 < max(hit) - .1); k = sum(map(len, at))
                for j, (y, x, h, way) in enumerate(rings): flatter = .15 if way is not None else 1.; at.append(np.c_[u + x + np.cos(s) * r, np.full(4, y), h + np.sin(s) * r * flatter]); no.append(np.tile(way, (4, 1)) if way is not None else np.c_[round_ * np.cos(s), 0 * s, .35 + .65 * np.sin(s)]); flat.append(np.c_[u + np.linspace(-.5, .5, 4) * w, np.full(4, y - (r if j == 0 else 0) + (r if way is not None and j else 0))])
                a = (np.arange(3) + 4 * np.arange(len(rings) - 1)[:, None]).ravel() + k; tri += [np.c_[a, a + 1, a + 5], np.c_[a, a + 5, a + 4]]
        rise = math.asin(min(1., M[2, 2])); tilt = min(max(0., math.asin(.80) - rise), math.radians(16)); N = unit(np.concatenate(no)) @ about('x', -math.degrees(tilt)).T          # a steep roof is lit as a less steep one: else the drawing lets the snow slide off it, which the game's own roofs keep
        def which(q_): i = np.clip(np.searchsorted(start, q_[:, 0], 'right') - 1, 0, n - 1); return i * 16 + 1 - 2 * np.abs(np.clip((q_[:, 0] - start[i]) / wide[i], 0, 1) - .5)
        b.add([Sheet(np.concatenate(at), N, np.concatenate(flat), np.concatenate(tri), which)], (paint or canes)(pitch, pitch / 2, seed), M, fine=fine); return M
    def under(b, pts, bites=(), deep=.8, seed=5, grid=(1, 1)):
        """The dark below a slope, which one sees between its canes and through its holes, and across those the poles that carry it, some of them broken. grid: pieces along it and up it, where the roof will come down and this with it"""
        bites = tuple(map(tuple, bites)); M, q = plane(pts); E4 = q if len(q) == 4 else np.r_[q, q[-1:]]; nx, ny = grid; x, y = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1)); x, y = x.ravel()[:, None], y.ravel()[:, None]; flat = (E4[0] * (1 - x) + E4[1] * x) * (1 - y) + (E4[3] * (1 - x) + E4[2] * x) * y; i = (np.arange(nx) + (nx + 1) * np.arange(ny)[:, None]).ravel(); tri = np.r_[np.c_[i, i + 1, i + nx + 2], np.c_[i, i + nx + 2, i + nx + 1]]
        near = [(*((V(*p[:3]) - M[:3, 3]) @ M[:3, :2]), p[3]) for p in bites + tuple(b.slits)]; white = b.winter and deep < 1
        def bed(c): black(c); c.col = c.col + rgb(62, 43, 31) * (not b.fires) * (deep < 1); c.snow = np.full(len(c.P), .93 * white) * np.min([step(r * .9, r * 1.1, np.hypot(c.a - x, c.b - y)) for x, y, r in near] + [np.ones(len(c.P))], 0)          # in winter snow fills the gaps between the canes, and not the holes
        b.add([Sheet(np.c_[flat, np.full(len(flat), -(.16 if white and not near else deep))], np.tile(V(0, 0, 1.), (len(flat), 1)), flat, tri)], bed, M, fine=.3); b.pieces[-1].large = True; g = np.random.default_rng(seed); E = lambda x, y: tuple(v_lean(M, V(x, y, -.45)[None])[0]); ends = []
        for p in bites:
            x, y = (V(*p[:3]) - M[:3, 3]) @ M[:3, :2]; r = p[3]
            for v in np.arange(math.ceil((y - r) / 3.2) * 3.2, y + r, 3.2):
                hit = [a[0] + (e[0] - a[0]) * (v - a[1]) / (e[1] - a[1]) for a, e in zip(q, np.roll(q, -1, 0)) if (a[1] - v) * (e[1] - v) < 0]
                if len(hit) > 1 and (x1 := min(max(hit) - .5, x + r)) > (x0 := max(min(hit) + .5, x - r)) + 2: ends.append((E(x0, v), E(x0 + (x1 - x0) * (g.uniform(.35, .6) if g.uniform() < .35 else 1), v - .2)))
        b.poles(ends, .38, cane(BARK * 1.1), 4, fine=.5)
    def roof_field(b, pts, bites=(), poles=True, grid=(1, 1), bands=(), **k): bites = [p for p in bites if abs((V(*p[:3]) - plane(pts)[0][:3, 3]) @ plane(pts)[0][:3, 2]) < 4]; b.winter and b.blanket(pts, bands, bites, 4. * (grid != (1, 1)), k.get('seed', 1)); b.field(pts, bites=bites, **k); b.under(pts, bites if poles else (), grid=grid)

    def blanket(b, pts, bands, bites=(), cuts=0., seed=1, lift=.62):
        """Snow that lies on a slope of canes, as thick as they are round, so that one sees them only where it has slid off: bands, (height up the slope, half its width), the first at the eave. Its edges are ragged, and there are holes where the roof has some"""
        M, q = plane(pts); q = q if len(q) == 4 else np.r_[q, q[-1:]]; g = np.random.default_rng(seed + 40); top = q[2:, 1].mean(); ends = [0., *[v + s * h for v, h in bands for s in (-1, 1)], top + .1]; slit = [p for p in bites if p in b.slits]; near = [(*((V(*p[:3]) - M[:3, 3]) @ M[:3, :2]), p[3] * 1.12) for p in bites if p not in slit]; side = lambda v: [a + (e - a) * np.clip(v / top, 0, 1) for a, e in ((q[0, 0], q[3, 0]), (q[1, 0], q[2, 0]))]
        def paint(c): u, v = c.a, c.b; o = 0 * u; n, m = men.noise(np.c_[u * 1.5, v * .55, o], 1., seed), cloud(c.P, .32, seed + 1, 2); c.run = np.c_[u, v]; c.lay(c.all, SNOW * 1.04, .9); c.col = c.col * (.84 + .22 * m + .16 * n)[:, None]; c.lay(.42 * step(.60, .78, n), rgb(128, 136, 158)); c.lay(.5 * step(.9, .1, c.edge), rgb(150, 142, 140)); c.snow = o
        for v0, v1 in zip(ends[::2], ends[1::2]):
            if v1 - v0 < 1.: continue
            (l0, r0), (l1, r1) = side(v0), side(v1); rag = lambda a, e, v, k: [(x, v + k * g.uniform(-.15, .75)) for x in np.linspace(a, e, max(2, round(abs(e - a) / 1.1)))]; out = flatly(rag(l0, r0, v0, 1) + (rag(r1, l1, v1, -1) if abs(r1 - l1) > 1.5 else [((l1 + r1) / 2, v1)])); holes = [ragged(x, y, r, seed + i, 12, .35) for i, (x, y, r) in enumerate(near) if v0 + r < y < v1 - r and side(y)[0] + r < x < side(y)[1] - r]
            if slit and v0 < (m := ((np.mean([p[:3] for p in slit], 0) - M[:3, 3]) @ M[:3, :2]))[1] < v1: holes.append(ragged(*m, (2.9, 4.6), seed, 14, .2))      # the loophole of soldiers is one hole in it
            for x, y, r in near:
                if not any(np.hypot(*(h.mean(0) - (x, y))) < .5 * r for h in holes) and v0 - r < y < v1 + r: out = bitten(out, [(x, y, r)], seed)
            sh = cross_cut(panel(np.eye(4), out, holes), cuts, cuts or 5.); sh.at = np.asarray(sh.at, float) + (0, 0, lift + .2 * (cuts > 0)); sh.normal = np.tile(V(0, .12, 1.) / math.hypot(.12, 1.), (len(sh.at), 1)); b.add([sh], paint, M, fine=.9)
    # ---- roofs of boards, shingles and sheets
    def slope(b, pts, paint, bites=(), edges=(0, 1, 3), thick=.6, fine=1., seed=1, beams=True, rim_paint=None):
        """A field of a roof, `pts` as of `field`. edges: numbers of its sides where one sees how thick it is, 0 the eave. bites: (x, y, z, radius) that are torn out, at its edge or in its middle; below one sees beams and the dark"""
        M, q = plane(pts); near = [(*((V(*p[:3]) - M[:3, 3]) @ M[:3, :2]), p[3]) for p in bites if abs((V(*p[:3]) - M[:3, 3]) @ M[:3, 2]) < 4]; side = lambda x, y: min(((V(x, y) - a) @ V(*(unit(e - a) @ np.array([(0., 1), (-1, 0)])))) for a, e in zip(q, np.roll(q, -1, 0)) if np.linalg.norm(e - a) > 1e-6); inner = [p for p in near if side(p[0], p[1]) > p[2] * .85]; outer = [p for p in near if p not in inner and side(p[0], p[1]) > -p[2] * .8]
        out = bitten(q, outer, seed) if outer else q; holes = [ragged(x, y, r, seed + i, 13, .4) for i, (x, y, r) in enumerate(inner)]; rise = math.asin(min(1., M[2, 2])); tilt = min(max(0., math.asin(.76) - rise), math.radians(14)); main = panel(np.eye(4), out, holes); main.normal = np.broadcast_to(V(0, math.sin(tilt), math.cos(tilt)), main.at.shape).copy(); far = ways([out] * bool(outer) + holes) if outer or holes else None
        ring = lambda i: rim(np.eye(4), [q[i], q[(i + 1) % len(q)], q[(i + 1) % len(q)] * .999 + q.mean(0) * .001], thick); sides = ([rim(np.eye(4), out, thick)] if outer else [Sheet(r.at, r.normal, r.flat, r.tri[:2], r.edge) for r in map(ring, edges)]) + [rim(np.eye(4), h, thick, False) for h in holes]
        def skin(c):
            paint(c); c.run = np.c_[c.a, c.b]
            if far is not None: c.lay(.7 * step(.9, .1, far(np.c_[c.a, c.b])), BARK * 1.2)
        b.add([main], skin, M, fine=fine); b.pieces[-1].large = True; b.add(sides, rim_paint if rim_paint is not None else BARK * .9, M, fine=.6)
        if near and beams: b.under(pts, [(*v_lean(M, V(x, y, 0)[None])[0], r) for x, y, r in near], 1.1, seed)
        return M
    def beam(b, a, e, wide=.8, high=None, paint=None, **k):
        """A squared piece of wood from a to e, twelve triangles"""
        h = (high or wide) / 2; w = wide / 2; b.bar(a, e, [(-w, -h), (w, -h), (w, h), (-w, h)], paint if paint is not None else BARK, w=0, **{'fine': .6, **k})
    def beams(b, ends, wide=.8, high=None, paint=None, **k):
        long = {}; h, w = (high or wide) / 2, wide / 2; [long.setdefault(round(math.dist(a, e) * 2) / 2, []).append(along(a, e)) for a, e in ends]
        for l, at in long.items(): o = flatly([(-w, -h), (w, -h), (w, h), (-w, h)]); b.share(solid([np.c_[np.full(4, x), o] for x in (0, l)], 0), paint if paint is not None else BARK, at, **{'fine': .6, **k})
    def rubble(b, at, r, n, tones, seed=1, size=(1.4, 4.), high=1.):
        """Broken boards and pieces of roof, flat and long, that lie over each other. tones: their paints by turns"""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2)
        for i in range(n): t, q, l = g.uniform(0, 2 * np.pi), g.uniform(0, 1) ** .6, g.uniform(*size); w = l * g.uniform(.25, .6); T = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + .25 + high * (1 - q)), turned(('x', g.uniform(-22, 22)), ('y', g.uniform(-22, 22)), ('z', g.uniform(0, 360)))); o = flatly([(-l, -w), (l, -w * g.uniform(.5, 1)), (l * g.uniform(.6, 1), w), (-l * g.uniform(.6, 1), w * g.uniform(.6, 1))]) * .7; b.add(solid([np.c_[o, np.full(4, z)] for z in (-.15, .15)], 0), tones[i % len(tones)], T, fine=.7)
    def lattice(b, path, high, gap=5., paint=None, lie=(), seed=1):
        """A fence of crossed laths between posts, along a path (x, y). lie: numbers of pieces that have come down and lie outside it; if there are any, the others lean"""
        p, at, k = flatly(path), [], 0; g = np.random.default_rng(seed); wood = paint if paint is not None else BARK; wide = np.mean([math.dist(a, e) / max(1, round(math.dist(a, e) / gap)) for a, e in zip(p, p[1:])]); posts = []
        for a, e in zip(p, p[1:]):
            n = max(1, round(math.dist(a, e) / gap)); d = V(*unit(e - a), 0)
            for i in range(n): m = a + (e - a) * (i + .5) / n; posts.append(a + (e - a) * i / n); M = put((*m, .2), np.stack([d, V(0, 0, 1), V(d[1], -d[0], 0)], 1)); at.append(M @ put((0, 0, 0), about('x', 82 if k in lie else g.uniform(4, 26) if lie else 0)) @ put((0, 0, 0), about('z', g.uniform(-5, 5) if lie else 0))); k += 1
        q, w = [], .17
        for s in (1, -1):
            for o in np.arange(-wide / 2 - high + 1., wide / 2, 2.):     # x = o + y, cut off where the piece ends
                y0, y1 = max(0, -wide / 2 - o), min(high - .3, wide / 2 - o)
                if y1 - y0 > .6: q.append([(s * (o + y + c), y - c, 0) for y, c in ((y0, w), (y0, -w), (y1, -w), (y1, w))])
        q = np.array(q, float).reshape(-1, 3); i = np.arange(0, len(q), 4)[:, None]; tri = np.r_[i + (0, 1, 2), i + (0, 2, 3)]; b.add([Sheet(q + (0, 0, z), np.tile(V(0, 0, z * 1.), (len(q), 1)), q[:, :2], tri) for z in (.04, -.04)], wood, at, fine=.6)
        rails = [((-wide / 2, y, 0), (wide / 2, y, 0)) for y in (.3, high - .2)]; b.beams([(tuple(v_lean(M, V(*a)[None])[0]), tuple(v_lean(M, V(*e)[None])[0])) for M in at for a, e in rails], .36, .36, wood, fine=.5); b.poles([((x, y, -1.5), (x + (g.uniform(-.8, .8) if lie else 0), y + (g.uniform(-.8, .8) if lie else 0), high + .5)) for x, y in [*posts, p[-1]]], .34, wood, 4, fine=.5)

    # ---- straw
    def thatch(b, rings, around, tones, bites=(), seed=1, lip=.9, bulge=.38, shag=.22, fringe=.24, fine=1., is_open=False):
        """A roof of straw, one thick soft cushion with a shaggy skin. rings: what it looks like from above, from the eave up to the ridge, each (height, half its length along X, along Y, how round its corners are); at the share `bulge` of its height it bulges, and there and on the ridge the sun has bleached it. around: so many columns along a side that lies along X, one along Y, and round a corner. shag: loose tufts on each square unit; fringe: one each so many units along the eave. bites: (x, y, z, radius) where it has burnt away: its edge is frayed, and one sees the poles below. is_open: it ends at its last ring, as what has fallen and lies round a heap."""
        R = np.array(rings, float); long = np.r_[0, np.cumsum(np.hypot(np.diff(R[:, 0]), np.diff(np.minimum(R[:, 1], R[:, 2]))))]; T = long[-1]; g = np.random.default_rng(seed); cols = len(rounded(1., 1., .5, around)); core = max(0., float(R[-1][2] - R[-1][1])); low, high = R[0][0], R[:, 0].max(); near = lambda P, k=1.: any(np.linalg.norm(P - V(*q[:3])) < q[3] * k for q in bites)
        def spots(t):                                                    # one ring of it, t from the eave; below 0: further down than it, above T: the line of the ridge
            z, a, e, r = (np.interp(np.clip(t, 0, T), long, R[:, k]) for k in range(4)); k = max(-t, 0.); loop = rounded(a, e, r, around) if t <= T else rounded(1e-6, core + 1e-6, 1e-6, around); return np.c_[loop + unit(loop) * k * .75, np.full(cols, z - k * .65 + .3 * (t > T))]
        lift = lambda P, h: P + unit(np.c_[unit(P[:, :2]) * .55, np.full(len(P), .8)]) * np.asarray(h)[..., None]; middle = float(np.interp(bulge, (R[:, 0] - low) / (high - low), long)) if not is_open else long[1]; swell = lambda t: lip * (.36 + .80 * math.exp(-((t - middle) / (.15 * T)) ** 2)); wave = np.array([np.interp(np.arange(cols), np.linspace(0, cols, 12), np.r_[q, q[:1]]) for q in g.uniform(-.22, .22, (9, 11))]); hang = g.uniform(-.45, .30, cols)
        steps_ = [.13, .24, .36, .5, .64, .8, .93]; net = np.array([lift(spots(1.), np.full(cols, -.7)), lift(spots(0.), hang * .5 - .1), lift(spots(.5), lip + hang), *(lift(spots(k * T), swell(k * T) + w) for k, w in zip(steps_, wave)), lift(spots(T), np.full(cols, .3)), *([] if is_open else [spots(T + 1)])]); sh = soft(net, True)[0]; sh.normal = unit(sh.normal + V(0, 0, .3)); sh.normal[-cols - 1:] = V(0, 0, 1); share = lambda z: (z - low) / (high - low); rows, U = share(net[..., 2].mean(1)), sh.flat[::cols + 1, 0].copy(); sh.edge = lambda q: np.interp(q[:, 0], U, rows); coat = stalks(core, bulge, tones, seed)
        ts = np.linspace(-2.6, T, 48); G = np.array([lift(spots(t), np.full(cols, swell(max(t, 0)) if t > .5 else lip * (.2 + 1.6 * max(t, 0)))) for t in ts])
        def at(t, k, h=0.):                                              # places on it: so far from the eave, in this column, so far above it
            i = np.clip((np.asarray(t) + 2.6) / (T + 2.6) * 47, 0, 46.999); j = np.asarray(k) % cols; a, e = np.floor(i).astype(int), np.floor(j).astype(int); u, w = (i - a)[:, None], (j - e)[:, None]; n = (e + 1) % cols; return lift((G[a, e] * (1 - w) + G[a, n] * w) * (1 - u) + (G[a + 1, e] * (1 - w) + G[a + 1, n] * w) * u, np.broadcast_to(h, len(a)))
        def tufts(t, k, l, half, rise=.2, drift=.5): n = len(t); side = k + g.uniform(-drift, drift, n) * cols / around_; root, tip = at(t, k, .02), at(t - l, side, rise); up = unit(np.c_[unit(root[:, :2]) * .55, np.full(n, .8)] + g.uniform(-.34, .34, (n, 3))); return blades(root, tip, half, up, share(.5 * (root + tip)[:, 2]))
        around_ = np.linalg.norm(np.roll(net[2], -1, 0) - net[2], axis=1).sum(); n = int(around_ / fringe); k = (np.arange(n) + g.uniform(-.5, .5, n)) / n * cols; some = [tufts(np.full(n, .35), k, .6 + 1.9 * g.uniform(0, 1, n) ** 1.7, g.uniform(.09, .21, n), g.uniform(-.3, .05, n)), tufts(g.uniform(.6, 2.4, n // 2), g.uniform(0, cols, n // 2), g.uniform(.9, 2.2, n // 2), g.uniform(.07, .16, n // 2), g.uniform(.05, .3, n // 2))]
        size = around_ * T * .62; n = int(size * shag); t = T * (1 - np.sqrt(1 - g.uniform(0, .96, n))); some.append(tufts(np.maximum(t, 1.5), g.uniform(0, cols, n), g.uniform(.8, 2., n), g.uniform(.08, .18, n), g.uniform(.1, .34, n)))
        if bites:                                                        # burnt away: cut along a ragged line round each hole, and frayed there
            off = lambda P, n=1.: np.min([np.linalg.norm(P - V(*q[:3]), axis=1) / q[3] for q in bites], 0) + n * (cloud(P, .45, seed, 2) - .5) - 1; (P, N, flat), tri = parted((sh.at, sh.normal, sh.flat), sh.tri, off(sh.at, 1.1)); sh = Sheet(P, N, flat, tri[off(P, 1.1)[tri].mean(1) > 0], sh.edge)
            t, k = g.uniform(.5, T, 6000), g.uniform(0, cols, 6000); d = off(at(t, k), 1.1); on = (d > .0) & (d < .16); t, k = t[on][:int(20 * sum(q[3] for q in bites))], k[on][:int(20 * sum(q[3] for q in bites))]; m = len(t)
            for q in some: q.tri = q.tri[off(q.at[q.tri].mean(1)) > 0]
            some.append(tufts(t, k, g.uniform(1., 3., m) * np.where(g.uniform(size=m) < .3, -1, 1), g.uniform(.10, .26, m), g.uniform(-.3, .35, m), 1.2))
        b.add([sh], coat, fine=fine); [b.add([q], lambda c: (coat(c), np.multiply(c.col, (.42 + 1.05 * men.noise(c.P * V(1, 1, .3), 1.1, seed + 3))[:, None], out=c.col)), fine=fine) for q in some if len(q.tri)]
        if bites:
            shell = np.array([lift(spots(t), np.full(cols, -1.3)) for t in (0, T / 2, T)]); b.add(soft(shell[:, ::2], True), black, fine=.3); paths = []
            for k in range(0, cols, 3):
                line = np.array([lift(spots(t), np.full(cols, -.2))[k] for t in np.linspace(0, T, 15)]); inside = [near(p, 1.15) for p in line]
                if sum(inside) > 2: i0 = inside.index(True); n = sum(inside); n = int(n * g.uniform(.4, .8)) if g.uniform() < .3 else n; paths.append((tuple(line[i0]), tuple(line[min(i0 + max(n, 2), 14)])))
            b.poles(paths, .36, cane(BARK), 4, fine=.5)

    def framed(b, a, e, z, fill, bays=3, slants='', low=-3., rails=(0., 1.), r=.38, paint=None, openings=(), bites=(), inside=None, **k):
        """A wall of a hut: panels of `fill` in a frame of poles. slants: for each bay `/`, `\\\\`, `x` or a blank; rails: where level poles lie, in parts of its height"""
        M = b.wall(a, e, z[1], low, openings, fill, bites, inside, trim=paint, **k); L = math.dist(a, e); p = np.linspace(0, L, bays + 1); z0, z1 = z; at = lambda u, h: tuple(v_lean(M, V(u, h, .15)[None])[0]); gone = lambda u, h: any(math.hypot(u - x, h - y) < q for x, y, q, *_ in bites); ends = [(at(u, low + 1), at(u, z1)) for u in p[:-1]] + [(at(-.2, z0 + (z1 - z0) * h), at(L + .2, z0 + (z1 - z0) * h)) for h in rails]
        for s, u0, u1 in zip(slants, p, p[1:]): ends += [(at(u0 + .3, z0 + .2), at(u1 - .3, z1 - .2))] * (s in '/x') + [(at(u0 + .3, z1 - .2), at(u1 - .3, z0 + .2))] * (s in '\\x')
        b.poles([(p_, q) for p_, q in ends if not gone(*((np.linalg.inv(M) @ (*(V(*p_) + V(*q)) / 2, 1))[:2]))], r, paint if paint is not None else cane(rgb(132, 82, 54), 5.), 4, fine=.5); return M
    def tuft(b, at, r, tones=None, seed=1):
        """An armful of straw on the ground"""
        g = np.random.default_rng(seed); n = 14; a = g.uniform(0, 2 * np.pi, n); d = np.c_[np.cos(a), np.sin(a), g.uniform(.0, .35, n)] * r * g.uniform(.5, 1, n)[:, None]; s_ = np.c_[-np.sin(a), np.cos(a), 0 * a] * r * .13; m = V(*at); P = np.stack([m - s_ + d * .1 + (0, 0, .5), m + s_ + d * .1 + (0, 0, .5), m + d], 1).reshape(-1, 3); k = np.arange(n); long = np.linalg.norm(d, axis=1); t = tones or (STRAW, PALE, rgb(150, 104, 52))
        b.add([Sheet(P, np.tile(V(0, 0, 1.), (3 * n, 1)), np.stack([np.c_[k * r * .28, 0 * k], np.c_[(k + 1) * r * .28, 0 * k], np.c_[(k + .5) * r * .28, long]], 1).reshape(-1, 2), np.arange(3 * n).reshape(-1, 3))], lambda c: (c.lay(c.all, t[0] * .8, .95), c.lay(.6 * step(.45, .7, cloud(c.P, .7, 4, 2)), t[2] * .7), np.subtract(c.lies, .6, out=c.lies)), fine=.6)
    def torch(b, x, y, high, lean=(0, 0), r=.42):
        """A torch on a pole of bamboo. By night they are dark, as people know them"""
        top = V(x + lean[0], y + lean[1], high - 3.2); d = unit(top - V(x, y, 0)); b.pole((x, y, -1.5), tuple(top), r, cane(BAMBOO * .8, 3.4), 5, fine=.5); b.round([(-.2, r * 1.3), (1.4, r * 2.9), (1.7, r * 2.7), (1.9, r * 1.4), (3.2, .1)], along(tuple(top), tuple(top + d)), lambda c: (c.lay(c.all, rgb(168, 124, 82), .95), c.lay(.8 * (c.a > 1.75), BARK * .7)), 7, w=.1, fine=.7)
    def stovepipe(b, x, y, z, high=4.5, r=.55, lean=(.3, 0)):
        b.tube([(x, y, z - 1.2), (x, y, z + high * .35), (x + lean[0] * 3, y + lean[1] * 3, z + high * .6), (x + lean[0] * 3, y + lean[1] * 3, z + high)], r, lambda c: (c.lay(c.all, rgb(214, 214, 212), .6), c.lay(.4 * step(.55, .7, cloud(c.P, .5, 3, 2)), RUST), c.lay(1. * (c.z > z + high - .15), COAL)), 7, fine=.7)

    # ---- walls
    def wall(b, a, e, top, low=-3., openings=(), paint=None, bites=(), inside=None, thick=.7, seed=1, fine=.9, trim=None, peeps=()):
        """One side of a house, from a to e (x, y), its outer side to the right of who walks there. top: its height, or [(way along it, height), ..] for a gable or a slope. Paint sees c.a: the way along, c.b: the height. openings: (middle, low, wide, high, paint(c, u, v), how deep), with a round head if the paint has `round`; bites: (way along, height, radius). inside: paint of its inner side, if one sees it. peeps: (way along, height, radius) of loopholes that soldiers have broken through it."""
        d = V(e[0] - a[0], e[1] - a[1]); L = np.linalg.norm(d); d = d / L; M = put((*a, 0), np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1)); top = [(0, top), (L, top)] if np.ndim(top) == 0 else list(top); out = [(0, low), (L, low), *top[::-1]]
        if bites: out = bitten(out, bites, seed)
        free = lambda u, z, w, h: all(np.hypot(u - x, z + h / 2 - y) > r + max(w, h) * .4 for x, y, r, *_ in bites); mine = [q for q in openings if free(*q[:4])]; holes = [hole_loop(w, h, getattr(more[0], 'round', False)) + (u, z) for u, z, w, h, *more in mine] + [ragged(x, y, r, seed + k, 11, .3) for k, (x, y, r) in enumerate(peeps)]; rag = ways(holes[len(mine):]) if peeps else None; b.add([cross_cut(panel(np.eye(4), out, holes), b.cuts)], paint if not peeps else lambda c: ((paint or b.coat)(c), c.lay(.75 * step(.8, .1, rag(np.c_[c.a, c.b])), COAL)), M, fine=fine); [b.add([panel(put((x, y, -.7)), flatly(square(2.6 * r, 2.6 * r)) - (0, 1.3 * r))], black, M, fine=.3) for x, y, r in peeps]
        if bites: b.add([rim(np.eye(4), out, thick)], lambda c: c.lay(c.all, BARK * .8), M, fine=.5)
        if inside is not None: b.add([panel(np.eye(4), flatly(out) * (-1, 1), [q * (-1, 1) for q in holes])], inside, M @ put((0, 0, -thick), np.diag([-1., 1, -1])), fine=.5)
        for u, z, w, h, *more in mine: b.hole(M @ put((u, z, 0)), w, h, *more, trim=trim)
        return M
    def hole(b, M, wide, high, fill=None, deep=.5, trim=None, frame=.5):
        """An opening in a wall: what closes it, `deep` behind the wall, and a frame of four poles round it"""
        loop = hole_loop(wide, high, getattr(fill, 'round', False)); b.add([rim(np.eye(4), loop, deep, False)], BARK * .7, M, fine=.5); b.add([panel(put((0, 0, -deep)), loop) if not getattr(fill, 'still', False) else folds(wide, high, deep)], lambda c: (fill or dark)(c, c.a + wide / 2, c.b), M, fine=1.); E = lambda *p: tuple(v_lean(b.lean @ M, V(*p)[None])[0]); held, b.lean = b.lean, np.eye(4)
        if getattr(fill, 'round', False): b.lean = held; F = put((0, 0, .2)); big = loop + unit(loop - (0, high / 2)) * frame; b.add([panel(F, big, [loop]), rim(F, big, .25)], trim, M, fine=.7); return
        for p, q in (((-wide / 2 - .2, -.2), (-wide / 2 - .2, high + .2)), ((wide / 2 + .2, -.2), (wide / 2 + .2, high + .2)), ((-wide / 2 - .7, high + .1), (wide / 2 + .7, high + .1)), ((-wide / 2 - .7, -.1), (wide / 2 + .7, -.1))): b.pole(E(*p, .1), E(*q, .1), frame * .6, trim, 4, fine=.6)
        b.lean = held
    def awning(b, M, wide, out=6., drop=4., props=True, paint=None, hang=0.):
        """A woven mat that is propped open above a window: M is the middle of its upper edge, X to the right along the wall, Y up, Z out of it. hang: it has come loose at one side and hangs so far down there."""
        long = math.hypot(out, drop); T = M @ put((0, 0, .2), about('x', -math.degrees(math.atan2(out, drop)))) @ put((0, 0, 0), about('z', -hang)); g = np.random.default_rng(3); n = max(4, round(wide / .9)); e = np.linspace(-wide / 2, wide / 2, n + 1); edge = [(x, -long + (.5 if i % 2 else 0) * g.uniform(.4, 1)) for i, x in enumerate(e)]; b.add(solid([np.c_[flatly([*edge, (wide / 2, .3), (-wide / 2, .3)]), np.full(n + 3, z)] for z in (-.15, .15)], 0), paint or plaited(), T, fine=1.2)
        E = lambda *p: v_lean(M, V(*p)[None])[0]; b.pole(v_lean(T, V(-wide / 2 - .3, .1, .2)[None])[0], v_lean(T, V(wide / 2 + .3, .1, .2)[None])[0], .3, cane(PALE), 4)
        for s in (-1, 1): props and not hang and b.pole(E(s * (wide / 2 - .5), -drop - 2.6, .1), v_lean(T, V(s * (wide / 2 - .5), -long + .7, -.1)[None])[0], .22, cane(BARK * 1.2), 4)
    def wing(b, hinge, wide, high, turn, base=rgb(120, 92, 64), trim=rgb(214, 208, 194), z=.3, rail=.8, tip=0.):
        """A wing of a gate that stands open: from its hinge (x, y) so many degrees round, seen from both sides, boards with a pale frame and a cross. tip: so many degrees it has tilted out of its hinges"""
        b.box((0, wide), (-.2, .2), (0, high), lambda c: crossed(wide, high, base, trim, rail)(c, c.a + wide / 2, c.c + high / 2), w=.06, at=[put((*hinge, z), turned(('y', tip), ('z', turn)))], fine=1.1)
    def nailed(b, M, wide, high, n=3, seed=1, across=.25, colour=None, out=.25):
        """Boards that soldiers have nailed across an opening, fresh and orange: M is the middle of its foot, X along the wall, Y up, Z outwards. One or two lie aslant"""
        g = np.random.default_rng(seed); fresh = colour if colour is not None else rgb(206, 128, 48); w = min(1.5, high / (n + .6))
        for i in range(n):
            tilt = g.uniform(-9, 9) + (g.choice((-1, 1)) * g.uniform(18, 32) if i == seed % n else 0); l = wide * (1 + across * g.uniform(.3, 1)) / math.cos(math.radians(tilt)); tone = fresh * g.uniform(.72, 1.12); b.add(solid([np.c_[flatly([(-l / 2, -w / 2), (l / 2, -w / 2 * g.uniform(.7, 1)), (l / 2 - g.uniform(0, .4), w / 2), (-l / 2, w / 2)]), np.full(4, z)] for z in (0, .28)], 0), lambda c, tone=tone: (c.lay(c.all, tone, .9), np.multiply(c.col, (.74 + .5 * men.noise(np.c_[c.a * .3, c.b * 2.6, 0 * c.a], 1., 5))[:, None], out=c.col), np.subtract(c.lies, .25, out=c.lies)), M @ put((g.uniform(-.3, .3), high * (i + .5) / n, out + .12 * i), about('z', tilt)), fine=.8)
    # ---- what has come down
    def wreck(b, at, r, n, seed=1, long=(3, 8), high=1., tones=None, mats=2):
        """Broken poles that lie across each other, with scraps of mat and straw between them. r: one number, or (along x, along y); high: of the heap in its middle"""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); tones = tones or (cane(BAMBOO), cane(PALE), cane(BARK), CHAR, COAL); by = [[] for _ in tones]
        for i in range(n): t, q, a, l = g.uniform(0, 2 * np.pi), g.uniform(0, 1) ** .6, g.uniform(0, np.pi), g.uniform(*long); m = V(at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + .3 + high * (1 - q) * g.uniform(.3, 1)); d = V(math.cos(a), math.sin(a), g.uniform(-.3, .3)) * l / 2; by[i % len(tones)].append((m - d, m + d))
        for q, tone in zip(by, tones):
            if q: b.poles([(a, e) for a, e in q], g.uniform(.3, .5), tone, 4, fine=.5)
        for i in range(mats): t, q = g.uniform(0, 2 * np.pi), g.uniform(.2, .9); s = g.uniform(3, 5.5); T = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + .5 + .6 * high * (1 - q)), turned(('x', g.uniform(-20, 20)), ('y', g.uniform(-16, 16)), ('z', g.uniform(0, 180)))); b.add(solid([np.c_[ragged(0, 0, (s, s * .7), seed + i, 8, .3) * .6, np.full(8, z)] for z in (-.12, .12)], 0), woven(MAT * (1.2 if i % 2 else .8)), T, fine=.7)
    def cinders(b, at, r, seed=1, high=.5, earth=.5):
        """A low heap of burnt straw and ash on the ground. earth: how much brown is in it"""
        g = np.random.default_rng(seed); n = 18; rx, ry = np.broadcast_to(r, 2); a = (np.arange(n) + g.uniform(-.25, .25, n)) * 2 * np.pi / n; way = .78 + .3 * g.uniform(-1, 1, n) + .12 * np.sin(3 * a + seed); net = np.array([np.c_[at[0] + np.cos(a) * q * rx * (way if q > .5 else 1), at[1] + np.sin(a) * q * ry * (way if q > .5 else 1), np.full(n, z * high) * (g.uniform(.5, 1.3, n) if z > 0 else 1)] for q, z in ((1.12, -1.2), (1., .0), (.72, .45), (.34, .9), (0., 1.))]); net[0, :, 2] = -.8; net[1, :, 2] = .06
        def skin(c): far = np.hypot((c.P[:, 0] - at[0]) / rx, (c.P[:, 1] - at[1]) / ry); c.lay(c.all, CHAR * .9, .95); c.lay(step(.4, .6, cloud(c.P, .35, seed, 3)), COAL); c.lay(earth * step(.84 - .5 * earth, .94 - .5 * earth, cloud(c.P, .9 - .6 * (earth > .6), seed + 3, 2)), EARTH * 1.1); c.lay(.8 * step(.55, 1., far + .5 * (cloud(c.P, .4, seed + 1, 2) - .5)), EARTH * .72); c.lies -= .5 * step(.9, .6, far); c.bare = c.all
        b.add(soft(net, True), skin, fine=.6)
    def fall(b, since, fold, low, high):
        """A roof comes down: its large fields break along the lines of `fold` (`sink` of the toolbox), all that lies on them goes along as it is (`sag`)"""
        mine, before = b.pieces[since[0]:], b.pieces[:since[0]]; cast, b.cast = b.cast, []; b.pieces = [p for p in mine if getattr(p, 'large', False)]; b.sink((0, 0), fold, low, high); fields = b.pieces; b.cast = cast; b.pieces = [p for p in mine if not getattr(p, 'large', False)]; b.sag((0, since[1]), fold, low, high); b.pieces = before + fields + b.pieces
    def twist(b, since, f):
        """All that was built since then leans or is twisted: f(places) -> where they are now. For what leans little, since it keeps its light"""
        made = []
        for p in b.pieces[since[0]:]:
            for M in p.places: new = copy.copy(p); new.places = [M]; new.sheets = [Sheet(v_lean(np.linalg.inv(M), f(v_lean(M, sh.at))), sh.normal, sh.flat, sh.tri, sh.edge) for sh in p.sheets]; new.large = getattr(p, 'large', False); made.append(new)
        b.pieces[since[0]:] = made; b.cast[since[1]:] = [[Sheet(f(sh.at), sh.normal, sh.flat, sh.tri) for sh in body] for body in b.cast[since[1]:]]
    def sag(b, since, fold, low, high):
        """As `sink` of the toolbox, for what bends and does not break: poles and straw. Nothing is cut, so it costs no triangles"""
        f = fold[0]
        def give(at, normal, M): P = v_lean(M, at); down, g, _ = f(P); k = np.clip((P[:, 2] - low) / (high - low), 0, 1); N = np.asarray(normal, float) @ M[:3, :3].T; back = np.linalg.inv(M); return v_lean(back, P - np.c_[0 * P[:, :2], down * k]), unit(np.c_[N[:, :2] + g * (k * N[:, 2])[:, None], N[:, 2]]) @ M[:3, :3]
        made = []
        for p in b.pieces[since[0]:]:
            for M in p.places: new = copy.copy(p); new.places = [M]; new.sheets = [Sheet(*give(sh.at, sh.normal, M), sh.flat, sh.tri, sh.edge) for sh in p.sheets]; made.append(new)
        b.pieces[since[0]:] = made; b.cast[since[1]:] = [[Sheet(*give(sh.at, sh.normal, np.eye(4)), sh.flat, sh.tri) for sh in body] for body in b.cast[since[1]:]]

def blades(root, tip, half, up, share):
    """Tufts of straw, a triangle each, from its root (`half` of its width to both sides) to its tip; up: where each looks; share: how high on the roof it lies, for its paint (c.edge). On the picture they lie in rows"""
    n = len(root); d = tip - root; long = np.linalg.norm(d, axis=1); side = unit(np.cross(d, up)) * np.asarray(half)[:, None]; w, h = 2 * np.max(half) + .3, long.max() + .3; m = max(1, math.ceil(math.sqrt(n * h / w))); i = np.arange(n); o = np.c_[i % m * w, i // m * h]; return Sheet(np.stack([root - side, root + side, tip], 1).reshape(-1, 3), np.repeat(up, 3, 0), np.stack([o, o + np.c_[2 * np.asarray(half), 0 * long], o + np.c_[half, long]], 1).reshape(-1, 2), np.arange(3 * n).reshape(-1, 3), lambda q: share[np.clip(np.floor(q[:, 0] / w + 1e-6).astype(int) + m * np.floor(q[:, 1] / h + 1e-6).astype(int), 0, n - 1)])
def cross_cut(sh, each, up=5.):
    """A flat piece cut across each so many units along it and up it, so that it can bend. 0: as it is"""
    if not each: return sh
    at, no, flat, tri = np.asarray(sh.at, float), np.array(sh.normal, float), np.asarray(sh.flat, float), sh.tri; lo, hi = flat.min(0), flat.max(0)
    for k, step_ in ((0, each), (1, up)):
        for x in np.arange(lo[k] + step_ / 2, hi[k] - step_ / 4, step_): (at, no, flat), tri = parted((at, no, flat), tri, flat[:, k] - x)
    return Sheet(at, no, flat, tri, sh.edge)
def along_wall(a, e): d = unit(V(e[0] - a[0], e[1] - a[1])); return put((*a, 0), np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1))      # X along a wall from a to e, Y up, Z out of it
def folds(wide, high, deep):
    """What closes an opening, in level folds of 31 degrees, which nobody sees. The drawing throws light on the ground before what shines and stands upright, and so none before this: for a lamp that only glows"""
    n = max(2, round(high / 1.5)); y = np.linspace(0, high, n + 1); z = -deep - .6 * high / n * (np.arange(n + 1) % 2); at = np.array([(x, v, w) for v, w in zip(y, z) for x in (-wide / 2, wide / 2)]); i = np.arange(n)[:, None] * 2; return Sheet(at, np.tile(V(0, 0, 1.), (len(at), 1)), at[:, :2], np.r_[i + (0, 1, 3), i + (0, 3, 2)])
def plain(state): return dict(held='whole', held_damaged='damaged').get(state, state)      # how broken a house is, soldiers or not
def rounded(a, e, r, around):
    """A rectangle from above with round corners, half its sides a and e (one number, or one for each column), against the clock from its side ahead. around: (columns along a side that lies along X, along Y, round a corner)"""
    nx, ny, nc = around; a, e = np.broadcast_arrays(np.asarray(a, float), np.asarray(e, float)); r = np.minimum(r, np.minimum(a, e)); spots = []
    for k, (sx, sy, side, n, turn) in enumerate(((1, -1, (0, 1), ny, 0), (1, 1, (-1, 0), nx, 90), (-1, 1, (0, -1), ny, 180), (-1, -1, (1, 0), nx, 270))):
        for t in np.linspace(0, 1, n, endpoint=False): spots.append((sx if k % 2 == 0 else sx * (1 - 2 * t), sy * (1 - 2 * t) if k % 2 == 0 else sy, turn))
        for t in np.linspace(0, 90, nc, endpoint=False): spots.append(((1, 1), (-1, 1), (-1, -1), (1, -1))[k] + (turn + t,))
    q = np.array(spots, float); s = np.radians(q[:, 2]); return np.c_[q[:, 0] * (a - r) + np.cos(s) * r, q[:, 1] * (e - r) + np.sin(s) * r]
def hole_loop(wide, high, is_round=False): r = wide / 2; return flatly([(-r, 0), (r, 0)] + [(r * math.cos(t), high - r + r * math.sin(t)) for t in np.linspace(0, np.pi, 9)]) if is_round else flatly(square(wide, high))
def plane(pts):
    """The plane of a slope: X along its first side, Y up it, Z outwards"""
    P = np.array(pts, float); x = unit(P[1] - P[0]); z = unit(area(P - P[0])); M = np.eye(4); M[:3, :3] = np.stack([x, np.cross(z, x), z], 1); M[:3, 3] = P[0]
    if z[2] < -.01: raise ValueError('this slope looks down: its corners go round the wrong way')
    return M, (P - P[0]) @ M[:3, :2]
def cut(a, e, holes, n=24, long=None):
    """What is left of a pole from a to e that goes over holes (x, y, z, radius). long: in pieces of this length, so that it can come down with its roof"""
    a, e = V(*a), V(*e); t = np.linspace(0, 1, n + 1); p = a + (e - a) * t[:, None]; out, start = [], None; free = [all(np.linalg.norm(q - h[:3]) > h[3] * .9 for h in holes) for q in p]
    for i, f in enumerate([*free, False]):
        if f and start is None: start = i
        if not f and start is not None: start < i - 2 and out.append((tuple(p[start]), tuple(p[i - 1]))); start = None
    if long: out = [(tuple(V(*p) + (V(*q) - V(*p)) * i / k), tuple(V(*p) + (V(*q) - V(*p)) * (i + 1) / k)) for p, q in out for k in [max(1, round(math.dist(p, q) / long))] for i in range(k)]
    return out
def around(Q):
    """The triangles between places (x, y), each such that no other place lies in the circle round it (Delaunay)"""
    from itertools import combinations
    tri = []
    for t in combinations(range(len(Q)), 3):
        a, b, c = Q[list(t)]; d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]))
        if abs(d) < .5: continue
        m = V((a @ a) * (b[1] - c[1]) + (b @ b) * (c[1] - a[1]) + (c @ c) * (a[1] - b[1]), (a @ a) * (c[0] - b[0]) + (b @ b) * (a[0] - c[0]) + (c @ c) * (b[0] - a[0])) / d
        if all(np.linalg.norm(Q[i] - m) > np.linalg.norm(a - m) - 1e-9 for i in range(len(Q)) if i not in t): tri.append(t)
    return tri
def racked(x, y, z=0.):
    """A house that leans: everything stands so much further ahead and to the left for each unit that it is higher (from the height z on)"""
    M = np.eye(4); M[:2, 2] = x, y; M[:2, 3] = -x * z, -y * z; return M
def on(pts, t, lift=0.):
    """On a slope with four corners (or three), the two places at the share t of its way up, left and right, `lift` above it: where a pole lies across it"""
    P = np.array(pts, float); P = P if len(P) == 4 else np.r_[P, P[-1:]]; n = plane(pts)[0][:3, 2] * lift; return tuple(P[0] + (P[3] - P[0]) * t + n), tuple(P[1] + (P[2] - P[1]) * t + n)

# ---------------------------------------------------------------- paint
def run_of(c): return c.run.T if 'run' in c.__dict__ else (c.t, c.s)     # across and along the straw, the boards and the way of the rain
def snowed(c, ledges=(), frost=(1.9, .72)):
    """Winter: the snow that else the drawing lays is painted, and the drawing lays none. How much lies somewhere stands in c.lies, as in summer, or in c.snow, 0 to 1, where a paint knows it. It lies in long soft clumps that slide down a roof, and what is below shows through between them. Walls are paler for the frost, the darker the more (frost: so many times at most, and no brighter than this), and keep their pattern and their warm colour; snow is heaped up at their foot and on their ledges (ledges: at these heights)."""
    u, v = run_of(c); o = 0 * u; long, clump, fine = cloud(np.c_[u * .55, v * .10, o], 1., 61, 3), cloud(c.P, .30, 62, 2), men.noise(np.c_[u * 2.1, v * .9, o], 1., 63); k = step(.30, .80, .62 * step(.30, .64, c.N[:, 2]) + .5 * np.clip(c.lies, -2, .6) + 1.05 * (long - .5) + .5 * (clump - .5) + .45 * (fine - .5) + .05) * step(.22, .45, c.N[:, 2])
    if 'snow' in c.__dict__: k = np.clip(c.snow + .35 * (fine - .5) * step(1.05, .6, c.snow) - .10 * step(.55, .75, fine), 0, 1)
    wall = step(.40, .15, c.N[:, 2]) * (c.lies > -.45) * (1 - k); light = (c.col @ V(.3, .6, .1))[wall > .5]; c.col = c.col * (1 + wall * (np.clip(frost[1] / max(light.mean() if len(light) else 1., 1e-3), 1.15, frost[0]) - 1))[:, None]; c.lay(wall * (.08 + .22 * step(.5, .8, fine * .5 + clump * .5)), rgb(186, 178, 168)); heap = step(3.1, .5, c.z + 2.2 * (clump - .5)); over = np.max([step(h + 1.5, h + .2, c.z + 1.1 * (fine - .5)) * (c.z > h - .3) for h in ledges], 0) if len(ledges) else 0.
    c.lay(.88 * wall * np.maximum(heap, over), SNOW * .92); c.col = mix(c.col, SNOW * (.74 + .30 * clump + .22 * fine)[:, None], .94 * k); c.glow = c.glow * (1 - k)[:, None]; c.rough = np.maximum(c.rough, .85 * k); c.lies[:] = -9.
SNOW = rgb(178, 182, 192)
def burn(c, fires, singed, state, much=1.):
    """Soot as a fire leaves it: a few large clouds, each (x, y, z, radius) black at its heart, its edge soft and drawn out into rays that run with the straw, the boards and the rows (c.run, where a paint has left it: across them, along them), longer down a roof and up a wall. Between them the house is clean. singed: how much of a thin grey veil lies here and there besides. Snow melts there."""
    if not singed and not fires: return
    u, v = run_of(c); o = 0 * u; low, ray, grain = cloud(c.P, .10, 31, 3), men.noise(np.c_[u * .8, v * .09, o], 1., 33), men.noise(np.c_[u * 2.1, v * .6, o], 1., 35); rough = 1.5 * (low - .5) + .44 * (ray - .5) + .34 * (grain - .5); heat = o - 1.
    n = np.hypot(c.N[:, 0], c.N[:, 1]); way = c.N[:, :2] / np.maximum(n, 1e-6)[:, None]; roof, wall = (n > .15) * (c.N[:, 2] > .3), np.abs(c.N[:, 2]) < .3
    for x, y, z, r in fires:
        d = c.P - V(x, y, z); down = np.maximum(0, (d[:, :2] * way).sum(1)); far = (d ** 2).sum(1) - .46 * roof * (down ** 2 + np.minimum(d[:, 2], 0) ** 2) - .55 * wall * np.maximum(d[:, 2], 0) ** 2; heat = np.maximum(heat, 1.12 - np.sqrt(np.maximum(far, 0)) / r + rough)
    veil = singed * step(.54, .76, cloud(c.P, .055, 37, 2)) * (.4 + 1.2 * grain); film, core, rim = step(-.02, .80, heat), step(.62, 1.10, heat), step(-.16, .12, heat) * step(.55, .15, heat); c.lay(np.clip(veil, 0, .6), rgb(74, 70, 66)); c.lay(.26 * much * rim, SINGED); c.lay(.90 * film, mix(rgb(56, 53, 51), rgb(30, 29, 29), step(.2, .9, film))); c.lay(.80 * core, COAL * (.6 + .7 * grain)[:, None]); c.lay(.28 * core * step(.66, .80, grain), ASHES * .7)
    c.lies -= .5 * veil + 1.3 * film; c.glow = c.glow * ((state in ('whole', 'damaged')) * (1 - step(.45, .8, heat)))[:, None]; c.bare = np.maximum(c.bare, film)
def black(c, *_): c.lay(c.all, COAL * .7, .95); c.lies -= 1; c.bare = c.all      # the inside of a house, seen through a hole
def cane(base=BAMBOO, knot=4.2, seed=3):
    """One pole of bamboo, its X along it: soft rings, paler on its back"""
    def paint(c): c.run = np.c_[c.b, c.a]; c.lies += .35; q = (c.a / knot + .37 * seed) % 1; d = np.abs(q - .5) * knot; c.lay(c.all, base, .8); c.col = c.col * (.9 + .2 * cloud(c.P, .35, seed, 2))[:, None]; c.col = c.col * (1 - .22 * np.exp(-(d / .24) ** 2))[:, None]; c.lay(.45 * step(.55, .75, cloud(c.P, .22, seed + 4, 3)), BARK); c.bare = c.all * .8
    return paint
def under_snow(paint, much=.95):
    """A pole that lies on a roof in winter: white above, its own colour below"""
    return lambda c: (paint(c), setattr(c, 'snow', much * step(.0, .40, c.N[:, 2])))
def canes(w, r, seed, tones=(rgb(214, 188, 152), rgb(236, 218, 190), rgb(194, 162, 126), rgb(226, 202, 168)), dark=.62, knot=5.2, stain=.55, snow=.5, bare=False):
    """Paint of `House.field`, whose sheets say in c.edge which cane a place lies on and how near to its back: so it is right also where the roof has come down. Each cane is round to the eye, its back bright and its sides dark; it has a tone of its own, rings at places of its own and brown stains that run along it. bare: in winter, wet and dark below the snow that lies on it (`House.blanket`)"""
    def paint(c):
        c.run = np.c_[c.a, c.b]; i = np.floor(c.edge / 16); back = np.sin(np.pi / 2 * (c.edge - 16 * i)); c.edge = c.edge * 0 + 9; who = chance(i, seed=seed); k = np.clip(who * len(tones), 0, len(tones) - 1e-6); j = k.astype(int); T = np.array([*tones, tones[0]]); c.lay(c.all, V(0, 0, 0), .85); c.col = mix(T[j], T[j + 1], step(.55, .95, k - j)); c.col = c.col * (.80 + .40 * cloud(np.c_[i * 3.1, c.b * .22, i * 0], 1., seed + 2, 2))[:, None]
        d = np.abs((c.b / knot + 5 * chance(i, seed=seed + 9)) % 1 - .5) * knot; c.col = c.col * (1 - .26 * np.exp(-(d / .26) ** 2) + .08 * np.exp(-((d - .7) / .35) ** 2))[:, None]; c.lay(stain * step(.50, .70, cloud(np.c_[i * 1.7, c.b * .20, c.a * 0], 1., seed + 4, 3)), BARK * .9); c.col = c.col * (1 - dark + dark * step(.05, .80, back) + .14 * step(.80, 1., back))[:, None]; c.lies += snow * step(.1, .7, back) - .55 * step(.45, .05, back); c.bare = c.all * .6
        if bare: c.col = c.col * .58; c.lay(.45 * c.all, rgb(112, 74, 58)); c.snow = 1 - .96 * step(.15, .55, .55 * who + .6 * back)
    return paint
def stalks(core, bulge, tones, seed=1):
    """Straw that runs down from a ridge along Y (half of it `core` long): fine uneven stalks, bleached on the ridge and where it bulges (at the share `bulge` of its way up), rust-brown in the hollows, with short dark gaps between the stalks, most of them at the eave. tones: as it is, where the sun has bleached it, in the hollows, in the gaps. c.edge says how high a place lies, 0 the eave and 1 the ridge, also where the roof has come down"""
    straw, pale, rust, gap = tones
    def paint(c):
        y = np.clip(c.b, -core, core); dx, dy = c.a, c.b - y; far = np.hypot(dx, dy); u = y * np.sign(dx) + np.arctan2(dy, np.abs(dx) + 1e-6) * 11; s = np.sign(dx) * 31; h = c.edge + .30 * (cloud(c.P, .16, seed + 1, 2) - .5); c.run = np.c_[u, far]; row = lambda a, e, k: men.noise(np.c_[u * a, far * e, s], 1., seed + k); fine, thin, stem = row(1.3, .30, 3), row(2.6, .62, 4), row(4.2, 1.1, 5)
        sun = np.maximum(.85 * step(.62, .95, h), np.exp(-((h - bulge) / .075) ** 2)); hollow = np.exp(-((h - bulge - .21) / .13) ** 2); foot = step(bulge - .05, bulge - .22, h); c.lay(c.all, straw, .95); c.lay(.88 * hollow * (.35 + 1.1 * fine), rust); c.lay(.60 * foot * (.25 + 1.1 * fine), rust); c.lay(.95 * sun * (.25 + 1.0 * thin), pale); c.col = c.col * (.48 + .44 * fine + .40 * thin + .24 * stem)[:, None]
        least = .58 - .05 * hollow - .23 * foot + .09 * sun; c.lay(.86 * step(least, least + .30, .7 * row(2.9, .85, 8) + .3 * stem), gap); c.lay(.55 * step(.58, .84, .7 * row(3.1, .75, 12) + .3 * thin), pale); c.col = c.col * (1 - .66 * step(.13, -.06, h) * step(.66, .34, fine))[:, None]; c.lies -= .55; c.bare = c.all * .8; c.edge = c.edge * 0 + 9
    return paint
def woven(base=MAT, seed=3, cell=1.7, pale=rgb(196, 186, 176), much=.30):
    """A wall of wicker: bundles of three split canes that go over and under each other, no two alike, crooked, with dark holes where they meet and pale patches where newer ones were put in. Along c.a and c.b"""
    def paint(c):
        o = 0 * c.a; u, v = (q + .55 * (men.noise(np.c_[c.a * .7, c.b * .7, o], 1., seed + k) - .5) for q, k in ((c.a, 21), (c.b, 22))); u, v = u / cell, v / (cell * .72); i, j = np.floor(u), np.floor(v); f, g = u - i, v - j; level = (i + j) % 2 > 0; e = np.where(level, g, f) * 3; n = np.floor(e); who = chance(i * 3 + n, j, seed=seed + 1); way = np.where(level, f, g); c.lay(c.all, base, .95); c.col = c.col * (.70 + .52 * who)[:, None]; c.lay(.66 * (chance(np.floor(i / 2 + .3 * (j % 3)), np.floor(j / 1.5), seed=seed + 6) > 1 - much), pale * (.86 + .22 * who)[:, None])
        c.col = c.col * ((1 - .34 * np.exp(-(np.minimum(e - n, 1 - e + n) / .17) ** 2)) * (.60 + .46 * np.sin(np.pi * np.clip(way, 0, 1)) ** .6))[:, None]; hole = (np.minimum(f, 1 - f) < .16) & (np.minimum(g, 1 - g) < .20); c.lay(.75 * hole * step(.3, .6, chance(i, j, seed=seed + 9)), BARK * .45); c.lay(.50 * step(.50, .74, cloud(np.c_[c.a * .22, c.b * .12, o], 1., seed + 5, 3)), BARK * .75); c.bare = c.all * .5
    return paint
def plaited(light=rgb(224, 196, 160), dark=rgb(158, 112, 78), size=1.15, seed=5):
    """A mat of broad split canes, one over the next like a chessboard, its edge dark and frayed"""
    def paint(c): i, j = np.floor(c.a / size), np.floor(c.b / size); f, g = c.a / size - i, c.b / size - j; over = (i + j) % 2; c.lay(c.all, mix(dark, light, np.clip(.52 * over + .75 * chance(i, j, seed=seed) - .05, 0, 1)), .95); c.col = c.col * (1 - .42 * np.exp(-(np.minimum(np.minimum(f, 1 - f), np.minimum(g, 1 - g)) * size / .13) ** 2))[:, None]; c.lay(.7 * step(.50, .10, c.edge + .5 * (men.noise(c.P, 1.7, 3) - .5)), BARK * .5); c.bare = c.all * .6; c.lies += .1
    return paint
def debris(tones, size=1.9, seed=3):
    """What is left of boards and roofs where it lies in a heap: crooked pieces by the hundred, each with a tone of its own, dark between them"""
    def paint(c): joint, who = splinters(c, size, seed, .3); fine, who_ = splinters(c, size * .5, seed + 5, .2); T = np.array(tones); k = np.clip(who * len(T), 0, len(T) - 1e-6).astype(int); c.lay(c.all, V(0, 0, 0), .95); c.col = T[k] * (.72 + .5 * who_)[:, None] * (1 - .68 * joint)[:, None] * (1 - .35 * fine)[:, None]; c.lay(.6 * step(.52, .74, cloud(c.P, .22, seed + 3, 3)), rgb(52, 42, 34)); c.bare = c.all; c.lies -= .35
    return paint
def jumble(tones, wide=1.3, long=5.5, patch=6.5, seed=3):
    """A heap of broken boards: patches in which they lie side by side, each patch another way, each board with a tone of its own, dark between them, earth and dust over some"""
    def paint(c):
        edge, who = splinters(c, patch, seed, .35); t = who * 3.1 + .9; x, y = c.P[:, 0] + .5 * c.P[:, 2], c.P[:, 1] + .3 * c.P[:, 2]; u, v = x * np.cos(t * 3) + y * np.sin(t * 3), y * np.cos(t * 3) - x * np.sin(t * 3); i = np.floor(v / wide); k = np.floor(u / long + chance(i, np.floor(who * 97), seed=seed)); each = chance(i, k, np.floor(who * 97), seed=seed + 1); T = np.array(tones); f = v / wide - i; g = u / long + chance(i, np.floor(who * 97), seed=seed); g = g - np.floor(g); c.lay(c.all, V(0, 0, 0), .95); c.col = T[np.clip(each * len(T), 0, len(T) - 1e-6).astype(int)] * (.76 + .48 * men.noise(np.c_[u * .25, v * 2.4, who * 9], 1., seed + 2))[:, None]
        c.col = c.col * (1 - .62 * np.exp(-(np.minimum(f, 1 - f) * wide / .17) ** 2))[:, None] * (1 - .55 * np.exp(-(np.minimum(g, 1 - g) * long / .2) ** 2))[:, None] * (1 - .5 * edge)[:, None]; n = cloud(c.P, .13, seed + 3, 3); c.lay(.72 * step(.50, .62, n), rgb(134, 98, 64)); c.lay(.5 * step(.44, .32, n), rgb(50, 38, 30)); c.bare = c.all; c.lies -= .3
    return paint
def staves(base=BAMBOO, pitch=1.3, seed=3):
    """Poles that stand side by side, painted. Along c.a"""
    def paint(c): i = np.floor(c.a / pitch); f = c.a / pitch - i; c.lay(c.all, base, .9); c.col = c.col * (.80 + .36 * chance(i, seed=seed))[:, None] * (.62 + .46 * np.sin(np.pi * f) ** .7)[:, None]; d = np.abs((c.b / 3.9 + 5 * chance(i, seed=seed + 1)) % 1 - .5) * 3.9; c.col = c.col * (1 - .25 * np.exp(-(d / .2) ** 2))[:, None]; c.bare = c.all * .5
    return paint
def boards(base=rgb(104, 82, 60), wide=1.7, seed=3, foot=5., pale=rgb(152, 136, 114)):
    """Old boards that stand, each with a tone of its own, bleached by the sun, dark at the foot and in the joints. Along c.a, up c.b"""
    def paint(c):
        i = np.floor(c.a / wide); f = c.a / wide - i; who = chance(i, seed=seed); grain = cloud(np.c_[c.a * 1.1, c.b * .10, c.a * 0], 1., seed + 3, 2); c.lay(c.all, base, .9); c.col = c.col * (.58 + .52 * who + .28 * grain)[:, None]; c.lay(.6 * step(.52, .72, cloud(np.c_[i * 2.3, c.b * .12, i * 0], 1., seed + 1, 2)), pale); c.lay(.5 * step(.56, .78, cloud(c.P * V(1, 1, .4), .16, seed + 6, 3)), BARK * .7); c.col = c.col * (1 - .62 * np.exp(-(np.minimum(f, 1 - f) * wide / .21) ** 2))[:, None]; c.bare = c.all * .5
        c.col = c.col * (.66 + .34 * step(-.5, foot, c.z + 2 * (grain - .5)))[:, None]
    return paint
def shingles(base=rgb(104, 106, 106), pale=rgb(166, 168, 168), row=1.3, wide=1.7, seed=3, much=.55):
    """Wooden shingles in rows across a slope, weathered, no two alike: the lower edge of each row catches the light, below it lies a deep ragged shade. Along c.a, up c.b"""
    def paint(c):
        q = c.b / row + .05 * np.sin(c.a * .9 + seed) + .10 * (men.noise(np.c_[c.a * .8, np.floor(c.b / row), 0 * c.a], 1., seed + 5) - .5); i = np.floor(q); f = q - i; u = c.a / wide + .5 * (i % 2) + .35 * chance(i, seed=seed + 1); j = np.floor(u); g = u - j; who = chance(i, j, seed=seed); c.run = np.c_[c.a, c.b]; c.lay(c.all, base, .9); c.col = c.col * (.72 + .46 * who)[:, None]; worn = step(.40, .66, cloud(np.c_[c.a * .12, c.b * .20, c.a * 0], 1., seed + 2, 3) + .35 * (who - .5)); c.lay(much * worn * step(0, .2, f), pale); c.lay(much * (.35 + .6 * who) * step(.50, .12, f) * step(.02, .14, f), pale)
        c.col = c.col * (1 - (.50 + .38 * chance(i, j, seed=seed + 7)) * step(.60, .95, f) - .30 * np.exp(-(np.minimum(g, 1 - g) * wide / .16) ** 2)).clip(.1)[:, None]; c.lay(.45 * step(.54, .72, cloud(c.P, .10, seed + 8, 3)), rgb(58, 56, 52)); c.lies += .3 - .5 * step(.55, .75, cloud(np.c_[c.a * .7, c.b * .16, c.a * 0], 1., seed + 9, 3))
    return paint
def weathered(long=20., base=rgb(112, 120, 118), pale=rgb(176, 194, 200), brown=rgb(122, 102, 84), wide=2.7, seed=3):
    """Long old boards that run down a roof, bleached blue and white by the sun towards the ridge, brown towards the eave, with dark grain, dark stains that the rain has drawn down them, and joints that gape only here and there. long: of the slope. Along c.a, up c.b"""
    def paint(c):
        u, v = c.a, c.b; h = np.clip(v / long, 0, 1); q = u / wide + .25 * np.sin(u * .83 + seed); i = np.floor(q); f = q - i; who = chance(i, seed=seed); o = i * 7.3; run = lambda a, e, k, n=3: cloud(np.c_[u * a, v * e, o], 1., seed + k, n); grain, broad = run(1.5, .07, 2), cloud(np.c_[u * .15, v * .09, u * 0], 1., seed + 3, 3); c.run = np.c_[u, v]; c.lay(c.all, base, .95); c.col = c.col * (.82 + .32 * who)[:, None]
        c.lay(.80 * step(.44, .66, .40 * grain + .60 * broad + .26 * (h - .5)), pale); c.lay(.60 * step(.50, .70, run(.6, .08, 5) + .22 * (.45 - h)), brown); c.lay(.70 * step(.56, .74, run(.9, .06, 7) + .05 * broad), rgb(54, 60, 60)); c.col = c.col * (.86 + .28 * men.noise(np.c_[u * 3.4, v * .22, o], 1., seed + 9))[:, None]
        gape = step(.38, .62, cloud(np.c_[i * 3.1, v * .17, i * 0], 1., seed + 11, 2)); d = np.minimum(f, 1 - f) * wide; c.col = c.col * (1 - .68 * np.exp(-(d / .15) ** 2) * (.25 + .75 * gape))[:, None]; g = np.abs((v / 11. + 5 * who) % 1 - .5) * 11.; c.col = c.col * (1 - .40 * np.exp(-(g / .12) ** 2) * (who > .55))[:, None]; c.lay(.6 * step(.82, .88, men.noise(np.c_[u * .9, v * .5, o], 1., seed + 13)), rgb(50, 46, 42)); c.lies += .32 - .75 * step(.52, .70, run(.8, .08, 15)); c.bare = c.all * .6
    return paint
def crossed(wide, high, base=rgb(122, 90, 62), trim=rgb(206, 202, 190), rail=.8, seed=3, n=1):
    """A door or a shutter of boards with a pale frame and a cross on it; n: so many wings beside each other"""
    def paint(c, u, v):
        w = wide / n; u_ = u % w; i = np.floor(u / 1.2); c.lay(c.all, base, .9); c.col = c.col * (.82 + .3 * chance(i, seed=seed))[:, None] * (1 - .4 * np.exp(-(np.minimum(u / 1.2 - i, 1 - u / 1.2 + i) * 1.2 / .14) ** 2))[:, None]; d = np.minimum(np.minimum(u_, w - u_), np.minimum(v, high - v)); L = math.hypot(w, high); k = np.minimum(np.abs(u_ * high - v * w), np.abs((w - u_) * high - v * w)) / L; on = np.maximum(step(rail + .1, rail - .1, d), step(rail * .5 + .1, rail * .5 - .1, k)); c.lay(on, trim * (.86 + .2 * cloud(c.P, .6, seed + 2, 2))[:, None]); c.lies -= .5
    return paint
def small_window(wide, high, trim=rgb(206, 202, 190), lit=True, panes=(2, 2), colour=LAMP, much=1.3):
    """Dark panes behind bars; lit: at night a warm light stands in it"""
    def paint(c, u, v): a, e = u / wide * panes[0] % 1, v / high * panes[1] % 1; bar = np.minimum(np.minimum(a, 1 - a) * wide / panes[0], np.minimum(e, 1 - e) * high / panes[1]); on = step(.10, .24, bar); c.lay(c.all, mix(rgb(34, 40, 44), rgb(84, 96, 100), .6 * step(.2, 1, v / high))); c.lay(1 - on, trim * .9); c.lies -= 1; c.glow = c.glow + (lit * much) * colour * (on * (.6 + .4 * np.exp(-((v / high - .4) / .5) ** 2)))[:, None]
    return paint
def zones(*rows, ground=True):
    """Paint of a wall in zones one above the other: (from this height on, paint), from below"""
    def paint(c):
        for low, p in rows:
            held = copy.copy(c); p(held); m = c.b >= low
            for k in ('col', 'rough', 'lies', 'bare', 'glow', 'team'): q = getattr(c, k).copy(); q[m] = getattr(held, k)[m]; setattr(c, k, q)
        if ground: c.col = c.col * (.62 + .38 * step(0, 3.2, c.z + 1.4 * (cloud(c.P, .3, 8, 2) - .5)))[:, None]
    return paint
def dark(c, u, v): c.lay(c.all, rgb(26, 22, 19), .95); c.lies -= 1
def lamp(c, u, v, wide=6., high=4., much=1.): dark(c, u, v); c.glow = c.glow + rgb(255, 230, 150) * (much * np.exp(-((u / wide - .5) / .8) ** 4 - ((v / high - .4) / .75) ** 4))[:, None]
def planked(base=BARK, wide=1.1, seed=3):
    """A door of boards that stand"""
    def paint(c, u, v): i = np.floor(u / wide); f = u / wide - i; c.lay(c.all, base, .9); c.col = c.col * (.85 + .3 * chance(i, seed=seed))[:, None] * (1 - .4 * np.exp(-(np.minimum(f, 1 - f) * wide / .14) ** 2))[:, None]
    return paint
