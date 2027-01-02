# What the houses of the small American towns have in common: shingles and barrel tiles, garage doors, lawns and hedges, flat roofs of gravel behind their fronts, awnings, painted steel, boards without a word on them, and how all that breaks. On top of german_parts.py (walls with a dark inside, torn tiles, soot) and of the toolbox for buildings, whose words hold here too.
from buildings import kit
from houses.german_parts import *

# Which program of this folder makes which house, and in which states where it has not all four (make.py)
HOUSES = dict(cmamhome1='stucco_home', cmamhome2='clapboard_home', cbamershp1='shops', cbamershp2='shops', cmfastfoo='roadside', cmamgasst='roadside', cbdriveinf='cinema', cbdriveins='cinema', cbdriveine='cinema', cbdriveinm='cinema whole', cbdriveinp='cinema whole', cbairport2='airfield_hall')
NAMES = dict(bags='SNDBG01,SNDBG02,SNDBG03')
# Parts of the game's own that are see-through and so are not solid, but have to go all the same, by house and state; and the houses into which no soldier goes
LOOSE = dict(cbamershp2_ruin='BOX02,TRANSP', cbamershp2_rubble='BOX02,TRANSP', cmfastfoo_ruin='CMFASTFOD', cmfastfoo_rubble='CMFASTFOD', cbdriveins_ruin='MESH01,CMDRIVEINS', cbdriveins_rubble='MESH01,CMDRIVEINS')
# How bright each is beside the original in a match; those below .9, but for the airport, are also the ones which a hit leaves nearly as pale as they were (calm)
BRIGHT = dict(cmamhome1=.91, cmamhome2=.90, cbamershp1=.68, cbamershp2=.85, cmfastfoo=.83, cmamgasst=.70, cbdriveins=.59, cbdriveinf=.66, cbdriveine=.66, cbdriveinm=.74, cbdriveinp=.74, cbairport2=.87)
PALER = dict(cbdriveinf=1.28, cbdriveins=1.24, cbamershp2=1.36, cbamershp1=1.07, cmamgasst=1.26, cbdriveins_ruin=1.45, cmamgasst_ruin=1.22, cbamershp2_ruin=1.32, cbamershp1_ruin=1.12)          # so many times brighter when hit: the original shows other pictures then
EMPTY = 'cbdriveinf', 'cbdriveinm', 'cbdriveinp'
F = np.array([(0, 0, 1), (1, 0, 0), (0, 1, 0)], float)                   # X along a wall, Y up, Z out of it, for a wall that looks ahead
TURN = dict(E=0, N=90, W=180, S=270)
def wall_at(x, y, z, side='E'): return put((x, y, z), turned(('z', TURN[side]))) @ put((0, 0, 0), F)          # a place on a wall that looks that way: X to the right of who looks at it, Y up
def level(pts, k):
    """A field of a roof, its eave first, that reaches so much further down along its own slope"""
    P = [V(*p) for p in pts]; a, e = (P[2], P[2]) if len(P) == 3 else (P[3], P[2]); return [P[0] + (P[0] - a) * k, P[1] + (P[1] - e) * k, *P[2:]]

class Home(House):
    """A house of this town. calm: what is hit has holes and pits but little soot, as the shops and all with flat roofs. openings are given in the world's places by `windows`. sunk: so deep it has gone down into its cellar."""
    lit = .22
    def __init__(b, house, state, coat, bags=NAMES['bags'], sunk=0., weather=('',), calm=None, **k): calm = (BRIGHT.get(house, .93) < .9 and house != 'cbairport2') if calm is None else calm; super().__init__(house, state, coat, LOOSE.get(f'{house}_{state}', ''), bags, weather, **{'bright': BRIGHT.get(house, .93), **k}); b.sunk, b.gap = sunk, 5.6 if state != 'ruin' else 8.; b.look['bright'] *= PALER.get(house if state == 'damaged' else f'{house}_{state}', 1.); b.quality = (88, 80) if state == 'whole' else (80, 70); b.replaces = [q for q in b.replaces if house not in EMPTY or not q.endswith('g')]; b.char, b.upright = ({'damaged': (.30, .4), 'ruin': (.45, .45), 'rubble': (.55, .6)} if calm else {'damaged': (.95, .85), 'ruin': (1., .85), 'rubble': (.95, .9)}).get(state, (0., .5)); calm and b.fires.__setitem__(slice(None), [(x, y, z, .55 * r) for x, y, z, r in b.fires]); b.home()
    def home(b): b.on('body', lean=put((0, 0, -b.sunk)))
    def yard(b): b.on('body')                                            # what lies on the ground and has not gone down with the house
    spared = 0.                                                          # what is built while this is set takes so much less soot than the rest: a field of colour by which one knows a ruin
    dusty = .42                                                          # so much less lies on its roofs than on others': these towns stand in the desert, and sand would hide the colour of their roofs
    def add(b, sheets, paint=None, *a, **k):
        coat = b.painter(paint)
        def thin(c): coat(c); c.lies -= b.dusty * step(.25, .6, c.N[:, 2])
        if not (sheets := [s for s in sheets if len(s.tri)]): return
        super().add(sheets, thin, *a, **k)
        if b.spared:
            burnt, less = b.pieces[-1].paint, b.spared
            def cleaner(c): thin(c); own = c.col.copy(); burnt(c); c.col = mix(c.col, own, less)
            b.pieces[-1].paint = cleaner
    def share(b, sheets, *a, **k):
        if sheets := [s for s in sheets if len(s.tri)]: super().share(sheets, *a, **k)
    def sink(b, since, fold, low, high): z = b.lean[2, 3]; super().sink(since, fold, low + z, high + z)          # low and high as the house was built
    def walls(b, path, z, thick=1.2, openings=(), bites=(), paint=None, inside=None, **k):
        """As of House, but only what really lies open on top of a broken wall is brown, and not a little of it on the whole wall"""
        if inside is not None: thick = max(thick, 1.5); openings = [q if q.deep is None else q._replace(deep=min(q.deep, thick - .2)) for q in openings]
        coat, P, black = b.painter(paint), flatly(path), [q for q in openings if getattr(q.fill, 'burnt', False)]
        def skin(c):
            coat(c)
            if reveal(c) or not (bites or black): return
            if bites: c.lay((c.LN[:, 2] > .6) * np.any([np.hypot(c.L[:, 0] - q[0], c.L[:, 1] - q[1]) < q[2] * 1.1 for q in bites], 0), b.core * (.6 + .7 * cloud(c.P, 1.1, 6, 2))[:, None])
            k_ = np.zeros(len(c.a))
            for q in black: a = P[q.side]; d = unit(P[(q.side + 1) % len(P)] - a); u, up = np.abs((c.L[:, :2] - a) @ d - q.at) / q.wide, (c.c - q.high) / q.wide; k_ = np.maximum(k_, (c.LN[:, :2] @ V(d[1], -d[0]) > .7) * np.clip(1.55 - 1.5 * u * (1 - .3 * np.clip(up, 0, 1)) - np.where(up > 0, .62 * up, -.9 * up), 0, 1.2))
            sooty(c, k_ + (k_ > .05) * 1.3 * (streaky(c) - .5))
        Building.walls(b, path, z, thick, [q._replace(fill=q.fill.dark) if hasattr(q.fill, 'dark') and dice(q.side + .3, q.at * .37, q.low * .11) > b.lit else q for q in openings], bites, paint=skin, inside=inside, **k)
    core = BROKEN                                                        # what one sees where a wall is broken
    def spoil(b, at, r, high, tone, seed=1, n=17, fine=.9):
        """A heap of what has come down: edges and hollows, no round hill. tone: the colour of the walls that fell"""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); far = g.uniform(.68, 1.16, n); t = np.arange(n) * 2 * np.pi / n + g.uniform(-.12, .12, n); top = V(g.uniform(-.2, .2), g.uniform(-.2, .2)); rows = []
        for w, h in ((1.05, -1.2), (.95, .5), (.68, 2.4), (.40, 4.), (.16, 5.)): rows.append([(at[0] + rx * (top[0] * (1 - w) + math.cos(a) * w * f ** (w * 1.2) * g.uniform(.88, 1.12)), at[1] + ry * (top[1] * (1 - w) + math.sin(a) * w * f ** (w * 1.2) * g.uniform(.88, 1.12)), at[2] + (h / 5. * high * (g.uniform(.62, 1.18) if w > .5 else g.uniform(.84, 1.06)) if h > 1 else h)) for a, f in zip(t, far)])
        rows.append([(at[0] + rx * top[0], at[1] + ry * top[1], at[2] + high * .92)] * n); N = np.array(rows); T = []
        for i in range(len(N) - 1):
            for j in range(n): a, e, f, h = N[i, j], N[i, (j + 1) % n], N[i + 1, (j + 1) % n], N[i + 1, j]; T += [(a, e, f), (a, f, h)] if (i + j) % 2 else [(a, e, h), (e, f, h)]
        T = np.array([q for q in T if np.linalg.norm(np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0]))) > .02]); no = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); soft_ = unit(no + (0, 0, .5)); P = T.reshape(-1, 3); b.add([Sheet(P, np.repeat(soft_, 3, 0), P[:, :2] * 1.15, np.arange(len(P)).reshape(-1, 3))], rubbled(tone, seed, .80 / b.look['bright']), fine=fine)          # heaps are as bright beside each house
    def windows(b, path, rows, lost=0., seed=5):
        """rows: (side, where along it, in the world, width, middle, height, fill, more of `hole`), one or many places. lost: how many of them have burnt"""
        P, g, out = flatly(path), np.random.default_rng(seed), []
        for side, at, wide, mid, tall, fill, *more in rows:
            a, e = P[side], P[(side + 1) % len(P)]; k = int(abs(e[1] - a[1]) > abs(e[0] - a[0]))
            for u in np.atleast_1d(at): out.append(hole(side, abs(u - a[k]), wide, mid, tall, burnt_out(wide, tall) if g.uniform() < lost and hasattr(fill, 'dark') else fill, **(more[0] if more else {})))
        foot = b.sunk - 2.2; return [q if q.low > foot else q._replace(low=foot, fill=lambda c, u, v, q=q: q.fill(c, u, v + foot - q.low)) for q in out if q.high > foot + 2]          # what has gone below the ground with the house is not made
    def ridge(b, a, e, paint, r=.55, cut=(), **k):
        """As of House; on a hit house plain, since each fold of the roof cuts it"""
        if not b.hurt: return super().ridge(a, e, paint, r, cut, **k)
        a, e = V(*a), V(*e); t = np.linspace(0, 1, max(2, int(np.linalg.norm(e - a) / 1.2))); on = np.array([all(np.linalg.norm(a + (e - a) * s - p[:3]) > p[3] * .95 for p in cut) for s in t]); cuts = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2)
        for i, j in cuts:
            if j - i > 1: p, q = a + (e - a) * t[i], a + (e - a) * t[j - 1]; M = along(p, q); long = np.linalg.norm(q - p); P = np.array([[(x, y, z) for y, z in ((r * 1.15, -.15), (0, r * .8), (-r * 1.15, -.15))] for x in (0, long)]); b.add([grid(P, np.broadcast_to(unit(np.array([(0, .8, .6), (0, 0, 1.), (0, -.8, .6)])), (2, 3, 3)))], lambda c: paint(c, c.a), M, fine=.8)
    def settled(b):
        """The last word of a house: nothing of the body that throws its shadow stands out of it"""
        P = np.concatenate([(sh.at @ M[:3, :3].T + M[:3, 3])[np.unique(sh.tri)] for p in b.pieces for M in p.places for sh in p.sheets if len(sh.tri)]); lo, hi = P.min(0) + .3, P.max(0) - .5; b.cast = [[Sheet(np.clip(sh.at, lo, hi), sh.normal, sh.flat, sh.tri) for sh in body] for body in b.cast]; return b
    def fields(b, faces, tile, wounds=(), bites=(), reach=.02, **k):
        """The fields of a roof of any shape, each with its eave first. wounds: (x, y, z, radius) or (x, y, z, along, up): holes, each in the fields near it; bites: the same at edges."""
        if b.hurt and not isinstance(tile, coarse): tile = coarse(tile)
        for i, pts in enumerate(faces):
            q = level(pts, reach); n = unit(area(np.array(q) - q[0])); near = lambda w, r: abs((V(*w[:3]) - q[0]) @ n) < r * w[3]
            def over(w):
                p = V(*w[:3]); return all(np.cross(e - a, p - a) @ n > -.1 for a, e in zip(q, q[1:] + q[:1]))
            b.slope(q, tile, edges=(0,), holes=[w for w in wounds if near(w, .5) and over(w)], bites=[w for w in bites if near(w, .7)], seed=i + 1, **k)
    def framed_pane(b, places, wide, tall, paint, edge=None, fine=1.5, out=.25):
        """A window that is set onto a wall; places: wall_at"""
        q = box(-wide / 2, wide / 2, -tall / 2, tall / 2); M = put((0, 0, out)); b.share([panel(M, q), rim(M, q, out + .05)], lambda c: paint(c, c.a + wide / 2, c.b + tall / 2), places, fine=fine)
        if edge is not None: big = box(-wide / 2 - .6, wide / 2 + .6, -tall / 2 - .6, tall / 2 + .6); E = put((0, 0, out + .2)); b.share([panel(E, big, [q]), rim(E, big, .4)], edge, places, fine=fine * .8)
    def planting(b, x, y, z, paint, tuft=1.1, seed=2, step_=2.2, fine=.9):
        """Bushes and flowers in a bed: an uneven back, round towards its edges. x, y: from, to."""
        step_ *= 1.5 if b.hurt else 1; g = np.random.default_rng(seed); n, m = (max(3, round((q[1] - q[0]) / step_) + 1) for q in (x, y)); X, Y = np.meshgrid(np.linspace(*x, n), np.linspace(*y, m), indexing='ij'); s = lambda q, n: np.minimum(np.arange(n), np.arange(n)[::-1]) > 0; on = s(X, n)[:, None] & s(Y, m)[None]; Z = z[0] + np.where(on, (z[1] - z[0]) * g.uniform(.55, 1, X.shape) + 0, 0); j = tuft * .4 * on; b.add(sheet_up(np.stack([X + j * g.uniform(-1, 1, X.shape), Y + j * g.uniform(-1, 1, X.shape), Z], -1)), paint, fine=fine)

# ---------------------------------------------------------------- paint
def rubbled(tone, seed=3, k=1.):
    """Rubble: broken blocks with straight edges, each another piece of wall, brick or earth, some of them with the courses they were laid in, dark gaps between them and dust over all"""
    def paint(c):
        p = np.c_[c.x + .55 * c.z, c.y - .35 * c.z] / 2.7 + .35 * np.c_[cloud(c.P, .3, seed + 40, 1) - .5, cloud(c.P, .3, seed + 41, 1) - .5]; i = np.floor(p); near = np.full((2, len(p)), 9.); who = np.zeros((len(p), 2))
        for a in (-1, 0, 1):
            for e in (-1, 0, 1):
                q = i + (a, e); u, v, w = (dice(q[:, 0], q[:, 1], seed + 7. * r) for r in range(3)); t = w * np.pi; x, y = (p - q - .15 - .7 * np.c_[u, v]).T; x, y = np.cos(t) * x + np.sin(t) * y, np.cos(t) * y - np.sin(t) * x; d = np.maximum(np.abs(x) * (.75 + .5 * u), np.abs(y) * (1.1 + .5 * v)); first = d < near[0]; near[1] = np.where(first, near[0], np.minimum(near[1], d)); near[0] = np.where(first, d, near[0]); who = np.where(first[:, None], q, who)
        n, m, r = (dice(who[:, 0], who[:, 1], seed + q) for q in (3, 11, 19)); t = r * np.pi; a, e = cloud(c.P, .42, seed + 30, 3), cloud(c.P, .13, seed + 31, 2); earth = mix(rgb(112, 82, 54) * k, rgb(150, 118, 80) * k, step(.34, .62, a)); c.lay(c.all, earth, .97); there = step(.42, .56, cloud(c.P, .19, seed + 33, 2) + .25 * (n - .5)); c.lay(.85 * there * (n < .60), mix(rgb(160, 130, 92) * k, tone * 1.02 * k, (n < .22) * 1.)); c.col = c.col * (1 + there * .42 * (m - .5))[:, None]
        rows = np.abs(((np.cos(t) * p[:, 0] + np.sin(t) * p[:, 1]) * 3.4) % 1 - .5); c.col = c.col * (1 - .30 * there * (m > .6) * step(.30, .46, rows))[:, None]; c.lay(.72 * there * step(.22, .02, near[1] - near[0]), rgb(52, 40, 30)); c.lay(.70 * step(.40, .30, a), rgb(50, 38, 29)); c.col = c.col * (.74 + .50 * e)[:, None]; c.lies -= .2
    return paint
def over(c, paint, k, *a):
    """Another paint only where k is 1, and between where it is less"""
    keep, rough, lies, glow = c.col.copy(), np.array(c.rough), np.array(c.lies), c.glow.copy(); paint(c, *a); k = np.clip(k, 0, 1); c.col = mix(keep, c.col, k); c.rough = rough + (c.rough - rough) * k; c.lies = lies + (c.lies - lies) * k; c.glow = glow + (c.glow - glow) * k[:, None]
class coarse:
    """The same tiles, torn off two by two: half as many corners round each hole"""
    def __init__(t, tile): t.tile = tile; t.pitch, t.row, t.flat = 2 * tile.pitch, 2 * tile.row, getattr(tile, 'flat', False); t.__dict__.update({k: getattr(tile, k) for k in ('snow', 'cap', 'base') if hasattr(tile, k)})
    def __call__(t, c, *a): t.tile(c, *a)
class barrel(tiles_):
    """Round tiles of burnt clay, no two alike: brown, tan, a few pale or rosy ones"""
    def __init__(t, base, tones=(rgb(176, 138, 108), rgb(122, 78, 56), rgb(172, 122, 104)), **k): super().__init__(base, **({'pitch': 1.6, 'row': 2.1, 'spread': .07, 'snow': .16} | k)); t.tones = tones          # little frost: these roofs are known by their colour
    def __call__(t, c, u=None, v=None):
        u, v = c.a if u is None else u, c.b if v is None else v
        if t.hit: v = v + 3.4 * t.hit * (cloud(np.c_[u * .05, v * .08, 0 * u + t.seed], 1., 7, 2) - .5)
        hit, t.hit = t.hit, 0.; super().__call__(c, u, v); t.hit = hit; i, j = np.floor(u / t.pitch), np.floor(v / t.row); n = dice(i, j, t.seed + 30); bright = c.col.mean(1, keepdims=True) / t.base.mean()
        for k, tone in enumerate(t.tones): on = (n > k * .17) & (n < k * .17 + .15); c.col = mix(c.col, tone * bright, .5 * on)
        d = (1 - (v / t.row - j)) * t.row; c.col = c.col * (1 - .26 * np.exp(-(d / .36) ** 2) + .07 * np.exp(-((d - 1.5) / .4) ** 2))[:, None]          # the shade below each row, by which one sees from afar that these are tiles
        if hit: gone = (dice(i, j, t.seed) < .05 * hit * step(.46, .6, cloud(np.c_[i * .17, j * .24, j * 0. + t.seed], 1., 5, 2))) * 1.; c.lay(gone * .8, rgb(34, 29, 27)); c.lies -= .5 * gone
        c.lies += .55 * step(2.6, .3, v + 1.8 * (cloud(c.P, .35, t.seed + 3, 2) - .5)) * step(.2, .5, c.N[:, 2])          # the frost that there is lies along the eaves
def shutter_door(wide, high, rows=4, lights=5, base=rgb(168, 163, 160), glass_=rgb(40, 44, 54)):
    """A garage door of ribbed plates that rolls up, its uppermost with a row of tall dark panes"""
    def paint(c, u, v):
        c.lay(c.all, base, .7); r = v / high * rows; top = r > rows - 1; rib = high / rows / 3; d = np.abs(v / rib - np.round(v / rib)) * rib; c.col = c.col * (1 - .46 * np.exp(-((d - .1) / .34) ** 2) * (~top) + .06 * step(.6, .9, d))[:, None]; s = (r - (rows - 1)) * high / rows; a = np.abs((u / wide * lights) % 1 - .5) * wide / lights; half = wide / lights / 2
        on = top * step(half - .45, half - .65, a) * band(.5, high / rows - .5, s, .12); c.lay(on, mix(glass_, glass_ * 1.9, step(1, 5, s))); c.col = c.col * (1 - .45 * top * on * step(.22, .1, np.abs(a - half * .4) * (a < half)))[:, None]; c.lies -= 1
    return paint
def leaves(base=rgb(78, 92, 44), flowers=(rgb(196, 92, 84), rgb(214, 186, 84)), much=.5):
    """Bushes with flowers, as one sees them from above: clumps with light tops and dark gaps"""
    def paint(c):
        n, m = cloud(c.P, .9, 4, 2), cloud(c.P, .28, 9, 2); c.lay(c.all, base, .95); c.col = c.col * (.55 + .95 * n)[:, None] * (1 + V(.16, .04, -.10) * (2 * m - 1)[:, None])
        for i, f in enumerate(flowers): q = cloud(c.P + 7 * i, 1.5, 14 + i, 1); c.lay(.85 * step(.72 - .1 * much, .78 - .1 * much, q) * step(.42, .55, cloud(c.P, .22, 24 + i, 2)), f)
        c.lies -= .25
    return paint
def blossoms(base=rgb(74, 96, 38), flowers=(rgb(206, 44, 48), rgb(238, 196, 62), rgb(214, 74, 96)), much=.5, size=1.55, seed=3):
    """A bed in flower, as one sees it from above: dark green leaves, and on them round red and yellow blooms, each as wide as a hand can hold, in groups"""
    def paint(c):
        n, m = cloud(c.P, .9, 4, 2), cloud(c.P, .5, 9, 2); c.lay(c.all, base, .95); c.col = c.col * (.50 + .95 * n)[:, None] * (1 + V(.18, .04, -.10) * (2 * m - 1)[:, None]); p = np.where((c.N[:, 2] > .62)[:, None], np.c_[c.x, c.y], np.c_[np.where(np.abs(c.N[:, 0]) > np.abs(c.N[:, 1]), c.y, c.x), c.z + 40.]) / size; i = np.floor(p); far, who, on = np.full(len(p), 9.), np.zeros(len(p)), np.zeros(len(p))
        for a in (-1, 0, 1):
            for e in (-1, 0, 1): q = i + (a, e); u, v = dice(q[:, 0], q[:, 1], seed), dice(q[:, 0], q[:, 1], seed + 5); d = np.linalg.norm(p - q - .25 - .5 * np.c_[u, v], axis=1); near = d < far; far = np.where(near, d, far); who = np.where(near, dice(np.floor(q[:, 0] / 2.5), np.floor(q[:, 1] / 2.5), seed + 2) * .7 + .3 * dice(q[:, 0], q[:, 1], seed + 9), who); on = np.where(near, dice(q[:, 0], q[:, 1], seed + 13) < much, on)
        for k, f in enumerate(flowers): c.lay(.95 * on * step(.46, .34, far) * (np.floor(who * len(flowers)) == k), f); c.col = c.col * (1 - .35 * on * band(.40, .58, far, .06) * (k == 0))[:, None]
        c.lies -= .25
    return paint
def slabs_(base=rgb(186, 184, 178), gap=(8., 8.), seed=3):
    """A terrace of large plates, no two quite alike"""
    def paint(c): i, j = np.floor(c.x / gap[0]), np.floor(c.y / gap[1]); c.lay(c.all, base, .9); c.col = c.col * (.96 + .08 * dice(i, j, seed))[:, None]; blotch(c, 1.05, .92, .09, seed); flat = np.abs(c.N[:, 2]) > .9; d = np.minimum(np.abs(c.x / gap[0] - np.round(c.x / gap[0])) * gap[0], np.abs(c.y / gap[1] - np.round(c.y / gap[1])) * gap[1]); c.col = c.col * (1 - .28 * flat * np.exp(-(d / .2) ** 2))[:, None]
    return paint
def masonry(base=rgb(152, 149, 141), size=(4.4, 2.2), seed=5, joint=.18):
    """Large blocks of concrete in rows, their joints hardly darker, a stain here and there"""
    A = ashlar(base, size, seed, .07, joint, .2); return lambda c: (A(c), blotch(c, 1.06, .86, .11, seed + 4, .8))
def clapboard(base=rgb(214, 208, 196), row=1.9, seed=5, foot=8.):
    """Boards painted white that lie one over the other like scales: each a hair other than the next, a soft shade below it; rain has greyed them towards the ground"""
    def paint(c): j = np.floor(c.c / row); d = (c.c / row - j) * row; piece = np.floor(c.t / 13. + .41 * j); c.lay(c.all, base, .9); c.col = c.col * (.965 + .07 * dice(j, piece, seed))[:, None]; upright = np.abs(c.LN[:, 2]) < .6; c.col = c.col * (1 - upright * (.20 * np.exp(-(d / .26) ** 2) - .05 * band(.5, 1., d, .2)))[:, None]; blotch(c, 1.03, .93, .06, seed, .7); c.lay(.22 * upright * step(foot, 1., c.c) * step(.3, .6, cloud(np.c_[c.t * .3, c.s * .08, 0 * c.t], 1., seed + 2, 2)), rgb(150, 142, 122)); reveal(c) and c.lay(c.all, base * .78)
    return paint
def old_bricks(base=rgb(104, 88, 72), size=(4.4, 2.), seed=4, joint=rgb(132, 120, 104), spread=.22):
    """Dark bricks of all browns in pale mortar"""
    def paint(c, u=None, v=None):
        u, v = c.t if u is None else u, c.s if v is None else v; j = np.floor(v / size[1]); u = u + size[0] / 2 * (j % 2); i = np.floor(u / size[0]); n, m = dice(i, j, seed), dice(i, j, seed + 6); c.lay(c.all, base, .95); c.col = c.col * (1 + spread * (2 * n - 1))[:, None] * (1 + V(.12, .0, -.12) * (2 * m - 1)[:, None]); d = np.minimum(np.abs((u / size[0] + .5) % 1 - .5) * size[0], np.abs((v / size[1] + .5) % 1 - .5) * size[1]); c.lay(.7 * step(.24, .08, d), joint); blotch(c, 1.06, .88, .08, seed)
    return paint
def awning_stripes(one, two, wide=2.6, across=False):
    """Striped cloth over a terrace or a shop window, a little faded"""
    def paint(c): u = c.x if across else c.y; k = step(-.04, .04, np.abs((u / wide / 2) % 1 - .5) - .25); c.lay(c.all, mix(one, two, k), .95); blotch(c, 1.05, .9, .1, 3); c.bare = c.all * .6; c.lies -= .15
    return paint
def railing_white(wide, high=6.6, n=6):
    """The white grating of a small balcony, a picture on one plate: what is behind it is a dark room"""
    def paint(c): u, v = (c.a / wide + .5) * n, c.b / high + .5; bar = np.maximum(step(.17, .24, np.abs(u % 1 - .5)), np.maximum(step(.13, .1, v), step(.84, .87, v))); c.lay(c.all, rgb(74, 78, 82)); c.lay(bar, rgb(226, 224, 216)); c.lies -= 1
    return paint
@functools.cache
def fan_light(wide, high, lit=True):
    """A tall window with a fan of bars in its round head"""
    def paint(c, u, v):
        r = wide / 2; x, y = u - r, v - (high - r); a = np.arctan2(y, x); q = np.hypot(x, y); head = y > 0; edge = np.where(head, r - q, np.minimum(u, wide - u)); bar = np.maximum(step(.5, .38, edge), np.maximum(step(.22, .12, np.abs(y)), np.where(head, np.maximum(step(.2, .1, np.abs((a / np.pi * 5) % 1 - .5) * np.pi * q / 5), step(.2, .1, np.abs(q - r * .42))), np.maximum(step(.2, .1, np.abs(x)), step(.2, .1, np.abs((y / 2.6) % 1 - .5) * 2.6)))))
        c.lay(c.all, mix(rgb(64, 70, 80), rgb(142, 148, 158), step(.1, 1, v / high * .8 + .3 * u / wide))); c.lay(bar, rgb(226, 224, 216)); c.lies -= 1
        if lit: c.glow = c.glow + V(.90, .77, .15) * (1 - .5 * bar)[:, None]
    if lit: paint.dark = fan_light(wide, high, False)
    return paint

# ---------------------------------------------------------------- flat roofs and fronts
def nine(X, Y, d):
    """For `sink`: how far a roof came down at nine places, d along x and then along y, and so where it has folded"""
    return folded([(x, y, d[i * 3 + j]) for i, x in enumerate(X) for j, y in enumerate(Y)], [t for i in range(2) for j in range(2) for a in [i * 3 + j] for t in ((a, a + 3, a + 4), (a, a + 4, a + 1))])
def moulding(b, plan, profile, paint, gone=(), fine=.7):
    """A ledge that runs round a house. plan: its outline, against the clock; profile: (how far out, how high) from below to above and in again; gone: (number of the side, from, to) in parts of its length, where it has broken off."""
    P = np.c_[flatly(plan), 0 * flatly(plan)[:, :1]]; rings = [np.c_[inset(P, V(0, 0, 1), -o, False)[:, :2], np.full(len(P), z)] for o, z in profile]; n = len(P); way = np.r_[0, np.cumsum([math.dist(a, e) for a, e in zip(profile, profile[1:])])]
    for i in range(n):
        j = (i + 1) % n; cuts = [0., *(x for s, x, y in sorted(gone) if s == i for x in (x, y)), 1.]; d = unit(P[j] - P[i])
        for a, e in zip(cuts[::2], cuts[1::2]):
            if e - a < .01: continue
            at, no, flat, tri = [], [], [], []
            for k in range(len(rings) - 1):
                q = [rings[k][i] + (rings[k][j] - rings[k][i]) * a, rings[k][i] + (rings[k][j] - rings[k][i]) * e, rings[k + 1][i] + (rings[k + 1][j] - rings[k + 1][i]) * e, rings[k + 1][i] + (rings[k + 1][j] - rings[k + 1][i]) * a]; m = len(at); at += q; no += [unit(np.cross(d, q[3] - q[0]))] * 4; flat += [(p @ d, v) for p, v in zip(q, way[[k, k, k + 1, k + 1]])]; tri += [(m, m + 1, m + 2), (m, m + 2, m + 3)]
            b.add([Sheet(np.array(at), np.array(no), np.array(flat), np.array(tri))], paint, fine=fine)
def flat_top(b, plan, z, paint, holes=(), deep=2.2, fine=.8, seed=3):
    """A flat roof. holes: (x, y, radius or (along x, along y)): one sees charred beams and a dark floor below"""
    loops = [ragged(x, y, np.broadcast_to(r, 2) * 1.18, seed + i, 17, .52) for i, (x, y, r) in enumerate(holes)]
    def skin(c):
        paint(c)
        for (x, y, r), l in zip(holes, loops): d = ways([l])(np.c_[c.x, c.y]); c.lay(.8 * step(.8, .2, d), rgb(150, 140, 126)); c.lay(.55 * step(5., .6, d + 7. * (cloud(c.P, .33, seed, 3) - .5)), BURNT)
    b.floor(plan, z, skin, loops, fine=fine)
    for i, ((x, y, r), l) in enumerate(zip(holes, loops)):
        rx, ry = np.broadcast_to(r, 2) * 1.15; b.add([rim(put((0, 0, z)), l, 1., False)], lambda c: c.lay(c.all, rgb(96, 88, 78)), fine=.8); b.floor(box(x - rx - 2, x + rx + 2, y - ry - 2, y + ry + 2), z - deep - .05 * i, charred, fine=.4)
        g = np.random.default_rng(seed + i); [b.bar((x - rx, v, z - 1.3), (x + rx * g.uniform(-.2, 1), v, z - 1.3 - g.uniform(0, .8)), [(-.4, -.5), (.4, -.5), (.4, .5), (-.4, .5)], lambda c: c.lay(c.all, rgb(84, 68, 52)), w=0, fine=.5) for v in np.arange(y - ry + 1, y + ry, 3.4)]
def gravel(base=rgb(150, 130, 104), rim_=rgb(84, 72, 58), seed=3, rough=.5):
    """Old gravel on tar: large soft fields, darker along its edge where water stands"""
    def paint(c): c.lay(c.all, base, .95); blotch(c, 1.08, .88, .05, seed, .9); c.col = c.col * (1 + .16 * rough * (cloud(c.P, .8, seed + 4, 2) - .5))[:, None]; c.lay(.55 * step(3.2, .2, c.edge + 1.6 * (cloud(c.P, .25, seed + 2, 2) - .5)), rim_); c.lies -= .25
    return paint
def dent(c, deep, tone, hole, big=.7, k=1., dark=.62):
    """What a blow has left in plaster, tin or a screen, with light and shade. deep: f(u, v), how deep it is at c.t, c.s, from 0 on, 1 where it has torn open; dark: how deep the shade on its upper edge is; tone, hole: its colour where it is dented and where it is open. The sun stands above to the left, so the upper left edge of each dent is dark and the lower right one light, as on everything of 2003"""
    a, up, low = deep(c.t, c.s), deep(c.t - big, c.s + big), deep(c.t + big, c.s - big); k = k * (1 - reveal(c)); crumb = .74 + .52 * cloud(np.c_[c.t, c.s, 0 * c.t], .9, 41, 2)[:, None]
    c.lay(.80 * k * step(.06, .65, a), tone); c.col = mix(c.col, np.asarray(hole) * crumb, .92 * k * step(.66, .9, a)); c.col = c.col * (1 - dark * k * step(.03, .42, a - up))[:, None]; c.col = mix(c.col, np.clip(c.col * 1.5 + .12, 0, .96), .9 * k * step(.05, .5, a - low) * step(1.5, .6, a)); return a
@functools.cache
def level_of(f, share, wide=240., high=120.):
    """Above which height of a noise so much of a large field lies"""
    g = np.random.default_rng(1); return float(np.quantile(f(g.uniform(-wide, wide, 9000), g.uniform(-high, high, 9000)), 1 - share))
@functools.cache
def rags(seed, size=9., share=.08, long=(1., 1.)):
    """For `dent`: torn places up to `size` across, with ragged arms, a few together and wide empty fields between them. share: how much of a wall they take; long: drawn out so much along and across"""
    def n(u, v): p = np.c_[u / long[0], v / long[1], 0 * u + 7.3 * seed] / size; q = p + .9 * np.c_[cloud(p, .9, seed + 1, 3) - .5, cloud(p, .9, seed + 2, 3) - .5, 0 * u]; return cloud(q, 1.05, seed, 3) + .16 * (1 - np.abs(2 * cloud(q, 1.6, seed + 3, 2) - 1)) + .24 * cloud(p, .17, seed + 5, 1)
    edge = level_of(n, share); return lambda u, v: 1.1 * step(edge - .03, edge + .10, n(u, v))
def pocked(paint, much=1., seed=3, dark=rgb(70, 64, 58), pit=1.7):
    """Where splinters have struck a wall: a few torn places with a dark and a light edge, as wide as a man or a door, and soft dust round them; none of the small round dots that one takes for cheese"""
    f = rags(seed, 4.2 * pit, .065 * much)
    def skin(c): paint(c); base = c.col.copy(); c.col = c.col * (1 - .17 * min(much, 1.2) * step(.50, .70, cloud(c.P, .06, seed + 40, 3)) * (1 - reveal(c)))[:, None]; dent(c, f, base * .55 + dark * .15, dark * .75 + base * .12, .42)
    return skin
def struck(paint, much=1., seed=4, stain=rgb(92, 72, 54), black=rgb(40, 34, 30), share=.30, tears=1.):
    """A flat roof after a shelling: a few large soft stains that run into each other, crumbled inside, black in the middle of the largest, a pale scoured field beside them, and some torn places"""
    n = lambda u, v: cloud(np.c_[u, v, 0 * u + seed], .036, seed, 4); m = lambda u, v: cloud(np.c_[u, v, 0 * u + seed], .040, seed + 11, 3); share = min(.6, share * much); f = rags(seed + 9, 7.5, .085 * much * tears, (1.4, 1.)); lo, top, pale = level_of(n, share, 60., 45.), level_of(n, share * .3, 60., 45.), level_of(m, .35, 60., 45.)
    def skin(c):
        paint(c); base = c.col.copy(); p = np.c_[c.a, c.b, 0 * c.a + seed]; a, crumb = n(c.a, c.b), step(.36, .66, cloud(p, .42, seed + 4, 3))
        c.col = mix(c.col, np.clip(c.col * 1.20 + .02, 0, 1), .42 * step(pale, pale + .08, m(c.a, c.b))); k = step(lo - .05, lo + .07, a + .05 * (crumb - .5)); c.lay(k * (.44 + .34 * crumb), stain); c.lay(.80 * step(top, top + .10, a + .05 * crumb), black); dent(c, f, base * .70, base * .34 + stain * .18, .5, .85)
    return skin
def burst(b, plan, z, paint, loop, flaps, beams=(), seed=3, sheet=rgb(112, 84, 60), inner=True):
    """A flat roof that has burst open: through the torn middle one sees what lies below it, the ground too if nothing is laid there. loop: the outline of the hole, against the clock; flaps: (how far round it, 0 to 1, how wide, how long, by how many degrees it hangs down): torn sheets of the roof at its edge; beams: (x, y, x, y) from edge to edge"""
    g = np.random.default_rng(seed); q = flatly(loop); fine_ = np.concatenate([[a, (a + e) / 2 + g.uniform(-1.3, 1.3, 2)] for a, e in zip(q, np.roll(q, -1, 0))]); far = ways([fine_])
    def torn(c): paint(c); d = far(np.c_[c.a, c.b]); n = cloud(c.P, .16, seed, 3) - .5; c.lay(.60 * step(6., 1.5, d + 15. * n), sheet * .8); c.lay(.80 * step(2.6, .4, d + 11. * n), BURNT); c.lay(.9 * step(1.3, .5, d) * step(.35, .5, cloud(c.P, .3, seed + 2, 2)), rgb(206, 192, 168))
    def rag(c): c.lay(c.all, mix(sheet, rgb(190, 172, 146), .9 * step(.34, .54, cloud(c.P, .045, seed + 9, 1))), .8); blotch(c, 1.25, .6, .16, seed, .9); up = c.LN[:, 2] > .5; c.lay(.8 * step(.40, .58, cloud(c.P, .22, seed + 4, 3)) * up, sheet * .5); c.lay(.5 * step(.60, .70, cloud(c.P, .2, seed + 6, 3)) * up, rgb(176, 158, 134)); c.lies -= .6
    b.floor(plan, z, torn, [fine_], fine=.8); b.add([rim(put((0, 0, z)), fine_, 1.1, False)], lambda c: c.lay(c.all, sheet * .5), fine=.6); edge = fine_ - np.roll(fine_, 1, 0); way = np.r_[0, np.cumsum(np.linalg.norm(np.roll(fine_, -1, 0) - fine_, axis=1))]; mid = fine_.mean(0)
    for at, wide, long, down in flaps:
        s = at * way[-1]; i = min(np.searchsorted(way, s, 'right') - 1, len(fine_) - 1); a, e = fine_[i], fine_[(i + 1) % len(fine_)]; p = a + (e - a) * (s - way[i]) / (way[i + 1] - way[i]); head = math.degrees(math.atan2(*(mid - p)[::-1])) + g.uniform(-16, 16); w = wide / 2; line = [(-1.5, -w), (long * g.uniform(.5, .8), -w * g.uniform(.6, 1.)), (long * g.uniform(.85, 1.), -w * g.uniform(0, .4)), (long * g.uniform(.6, .8), w * g.uniform(.0, .3)), (long, w * g.uniform(.4, .9)), (long * g.uniform(.3, .5), w), (-1.5, w * g.uniform(.8, 1.))]
        b.add(solid([[(x, y, h) for x, y in line] for h in (-.35, .1)], .05), rag, put((*p, z + .1), turned(('x', g.uniform(-9, 9)), ('y', down), ('z', head))), fine=.8)
    b.rods([((x, y, z - 1.5), (u, v, z - 1.5 - g.uniform(0, 5))) for x, y, u, v in beams], .5, rgb(74, 58, 46), 4, fine=.5)
def shot_up(paint, seed=5, share=.47):
    """A wall that has been shot to pieces: large black holes side by side with what is left of its white coat"""
    black, white = rags(seed, 6.5, share, (1.5, .8)), rags(seed + 20, 5., .28, (1.5, .8))
    def skin(c): paint(c); side = np.abs(c.LN[:, 2]) < .6; c.col = mix(c.col, c.col * V(.70, .71, .72), side * step(.36, .58, cloud(c.P, .10, seed + 50, 3))); c.lay(.70 * side * np.clip(white(c.t, c.s), 0, 1), rgb(168, 162, 152)); dent(c, black, rgb(74, 66, 60), rgb(24, 22, 22), .6, 1. * side)
    return skin
def gritty(base, stain, seed=3, rim_=None):
    """Pale gravel as one sees it from above: grains, a field of moss and rain water in its middle, soft streaks, darker along the edge"""
    def paint(c): c.lay(c.all, base, .95); p = np.c_[c.a, c.b, 0 * c.a + seed]; c.col = c.col * (1 + .30 * (cloud(p, 1.3, seed, 2) - .5) + .16 * (cloud(p, .35, seed + 1, 2) - .5))[:, None]; n = cloud(p, .045, seed + 2, 3) + .16 * (cloud(p, .9, seed + 3, 2) - .5); c.lay(.34 * step(.50, .76, n), stain); c.lay(.42 * step(.60, .76, n) * step(.45, .6, cloud(p, .55, seed + 7, 2)), stain * .8); c.lay(.10 * step(.62, .74, n + .1 * cloud(p, .5, seed + 5, 2)), stain * .6); c.lay(.5 * step(.44, .32, n), np.clip(base * 1.12, 0, 1)); rim_ is not None and c.lay(.6 * step(3., .2, c.edge + 2.4 * (cloud(p, .22, seed + 4, 2) - .5)), rim_); c.lies -= .25
    return paint
@functools.cache
def crammed(wide, high, rows=3, bars=(.20, .24, .24), seed=3, lit=True):
    """A shop window full of pale goods: shelves with boxes, tins and bottles of all sizes, sheets of paper hanging above them, and two thin bars before it"""
    def paint(c, u, v):
        c.lay(c.all, rgb(38, 38, 42), .5); tall = high / rows; j = np.clip(np.floor(v / tall), 0, rows - 1); y = v - j * tall; tones = np.array([(214, 206, 188), (196, 190, 180), (226, 222, 212), (176, 160, 136), (150, 158, 160), (188, 148, 98)]) / 255.
        for k, off in enumerate((0., 1.13)):
            w = 2.5 - .5 * k; i = np.floor((u + off + .7 * dice(j, 3., seed)) / w); x = (u + off + .7 * dice(j, 3., seed)) / w - i; n, m, h = dice(i, j + 9 * k, seed), dice(i, j + 9 * k, seed + 4), tall * (.42 + .46 * dice(i, j + 9 * k, seed + 8)); there = (n > .10 + .1 * k); body = there * step(0, .1, x - .06 * m) * step(1., .9, x + .12 * n) * step(h, h - .15, y) * (y > .3); tone = tones[np.clip((m * 6).astype(int), 0, 5)]; c.lay(body, tone * (.84 + .36 * np.clip(y / h, 0, 1) - .22 * (x > .72))[:, None]); c.lay(.7 * body * band(.32, .55, y / h, .05) * (n > .55), tone * .55)
        c.lay(.9 * step(.38, .22, y), rgb(74, 66, 58)); c.col = c.col * (.80 + .32 * step(0, high * .5, v) - .25 * step(high * .8, high, v))[:, None]; a = np.abs(u / wide * 3 - np.round(u / wide * 3)) * wide / 3; e = np.minimum(v, high - v); c.lay(np.maximum(step(.34, .22, a), step(.5, .35, e)), V(*bars)); c.lay(.10 * step(.2, 0, np.abs((u - v * .6 + 3) % 9 - 1.5) - 1.2), rgb(190, 205, 210)); c.lies -= 1
        if lit: c.glow = c.glow + V(.90, .74, .36) * (.62 * step(.34, .48, a) * (.35 + .9 * c.col.mean(1)))[:, None]
    if lit: paint.dark = crammed(wide, high, rows, bars, seed, False)
    return paint
def aircon(b, at, size=(9., 11., 3.4), fans=2, turn=0., tilt=(), colour=rgb(176, 176, 168), fine=1.1):
    """A cooling machine on a roof: a pale box with slats, dark round fans on its top"""
    x, y, h = size[0] / 2, size[1] / 2, size[2]; r = min(x, y / fans) * .78; M = put(at, turned(('z', turn), *tilt))
    def paint(c):
        up = c.LN[:, 2] > .8; c.lay(c.all, colour, .6); blotch(c, 1.05, .86, .2, 5); d = np.min([np.hypot(c.a, c.b - q) for q in (np.arange(fans) - (fans - 1) / 2) * 2 * y / fans], 0); c.lay(up * step(r, r - .2, d), rgb(44, 46, 48)); c.lay(up * .6 * step(.62, .7, np.abs((d / 1.1) % 1 - .5) * 2) * step(r, r - .2, d), rgb(122, 124, 122)); side = (~up) * step(.5, .7, c.c) * step(h - .4, h - .6, c.c); c.col = c.col * (1 - .45 * side * (.5 + .5 * np.cos(c.c * 2 * np.pi / 1.1)))[:, None]; c.lies -= up * step(r, r - .2, d) * 1.
    b.box((-x, x), (-y, y), (-.2, h), paint, w=.25, at=[M], fine=fine)
def skylight(b, places, wide=5.6, long=5.6, high=1.3, skin=None):
    """Low hatches with a dark pane, all alike. skin: another paint for them"""
    def paint(c): up = c.LN[:, 2] > .8; c.lay(c.all, rgb(118, 110, 96), .8); d = np.minimum(wide / 2 - np.abs(c.a), long / 2 - np.abs(c.b)); c.lay(up * step(.5, .7, d), mix(rgb(44, 48, 52), rgb(84, 92, 96), step(-3, 3, c.a + c.b))); c.lies -= .6 * up * step(.5, .7, d)
    b.share(solid([[(x, y, z) for x, y in box(-wide / 2, wide / 2, -long / 2, long / 2)] for z in (-.3, high)], .2), skin or paint, [q if np.shape(q) == (4, 4) else put(q) for q in places], fine=1.)
def mosaic(c):
    """Small tiles of glass on an upright board, green in the middle and blue towards the edges"""
    side = np.abs(c.LN[:, 0]) > .7; t, s = np.where(side, c.b, c.a), c.c; u, v = np.floor(t / 1.5 + .5), np.floor(s / 1.9); n, m = dice(u, v, 4), dice(u, v, 9); k = np.maximum(side * 1., step(1.2, 6.6, np.abs(t) + 3. * (n - .5))); c.lay(c.all, mix(rgb(104, 152, 118), rgb(92, 122, 158), k), .5); c.col = c.col * (.82 + .36 * m)[:, None] * (1 + .08 * step(20, 70, c.z))[:, None]; d = np.minimum(np.abs(t / 1.5 + .5 - np.round(t / 1.5 + .5)) * 1.5, np.abs(s / 1.9 - np.round(s / 1.9)) * 1.9); c.col = c.col * (1 - .2 * np.exp(-(d / .14) ** 2))[:, None]; c.lies -= 1          # snow does not stay on glass, also where the board leans
@functools.cache
def shop_glass(wide, high, n=4, bars=(.34, .22, .22), warm=.5, seed=3, lit=True):
    """A shop window in n panes: dark glass with the sky in it, and behind it, soft, what is for sale. warm: how much of its own light one sees by day"""
    def paint(c, u, v):
        k = v / high; c.lay(c.all, mix(rgb(54, 62, 62), rgb(138, 156, 154), step(.35, 1., k + .12 * np.sin(u * .5))), .5); g = cloud(np.c_[u * .9, v * .9, 0 * u + seed], .33, seed, 1); h = cloud(np.c_[u, v, 0 * u + seed], .30, seed + 7, 1); low = step(.66, .5, k); c.lay(.75 * low * step(.5, .56, g), mix(rgb(150, 96, 60), rgb(196, 176, 150), step(.45, .55, h))); c.lay(.6 * low * step(.42, .36, g), rgb(40, 42, 44)); c.lay(warm * step(.55, .75, k), rgb(232, 184, 100)); a = np.abs(u / wide * n - np.round(u / wide * n)) * wide / n; e = np.minimum(v, high - v); c.lay(np.maximum(step(.42, .28, a), step(.5, .35, e)), V(*bars)); c.lies -= 1
        if lit: c.glow = c.glow + V(.90, .74, .36) * (.75 * step(.42, .55, a) * (.55 + .45 * k))[:, None]
    if lit: paint.dark = shop_glass(wide, high, n, bars, warm, seed, False)
    return paint
def beam_lies(b, a, e, wide, paint, fine=.8):
    """A pillar that has fallen, from a to e"""
    h = wide / 2; b.bar(a, e, [(-h, -h), (h, -h), (h, h), (-h, h)], paint, w=.3, fine=fine)
def burger(c, u, v, size, tilt=-.20):
    """A picture of something to eat between two halves of a bun, u and v from its middle; size: half its width. Bright: one knows it from the usual height by the yellow bun and the line of green. Out: where it is"""
    x, y = u / size, v / size; s = y + tilt * -x; e = lambda y0, h, w=1.: 1 - np.hypot(x / w, (s - y0) / h); top = (e(.06, .88) > 0) * (s > .10); low = (e(-.16, .66) > 0) * (s < -.34); meat = (np.abs(s + .22) < .14) * (np.abs(x) < .98); green = (np.abs(s - .01 - .04 * np.sin(x * 12)) < .125) * (np.abs(x) < 1.10); all_ = top | low | meat | green
    c.lay(((np.hypot(x / 1.16, (s + .02) / 1.02) < 1) & ~all_) * .55, rgb(120, 34, 22)); c.lay((top | low) * 1., rgb(246, 166, 48)); c.lay(top * step(.25, .7, s + .3 * x) * .8, rgb(255, 212, 104)); c.lay(top * step(.34, .12, s) * .5, rgb(214, 116, 32)); c.lay(low * step(-.48, -.8, s) * .55, rgb(190, 96, 30)); c.lay(meat * 1., rgb(96, 42, 24)); c.lay(green * 1., rgb(124, 226, 46)); return all_ * 1.
def pebbled(base, foot=None, high=5.5, seed=4):
    """Rough plaster with small stones in it, calm from afar; foot: paint of the rough stones it stands on, up to `high`"""
    stones = fieldstone(foot, 2.6, 6, rgb(86, 86, 84)) if foot is not None else None
    def paint(c): c.lay(c.all, base, .92); blotch(c, 1.05, .93, .09, seed, .8); c.col = c.col * (1 + .07 * (cloud(c.P, 1.1, seed + 3, 1) - .5))[:, None]; c.lay(.25 * step(high + 5, 0, c.c), rgb(140, 128, 112)); stones and over(c, stones, step(high + .1, high - .1, c.c) * (np.abs(c.LN[:, 2]) < .6))
    return paint
def striped(*rows, seed=3, old=.5):
    """Painted plates with level stripes: (up to what height, colour), from below"""
    def paint(c):
        c.lay(c.all, rows[-1][1], .55)
        for (top, colour) in rows[-2::-1]: c.lay(step(top + .08, top - .08, c.c), colour)
        blotch(c, 1.06, .9, .12, seed, .8); c.col = c.col * (1 - .10 * old * (cloud(np.c_[c.t * .4, c.s * .1, 0 * c.t], 1., seed, 2)))[:, None]
    return paint
def enamel(base, rust=.25, seed=3, chip=.33):
    """Painted steel that has stood outside for twenty years: faded in soft fields, rust at its edges and where it chips"""
    def paint(c): c.lay(c.all, base, .6); blotch(c, 1.07, .88, .13, seed, .9); n = cloud(c.P, chip, seed + 5, 3); c.lay(rust * step(.60, .72, n + .10 * step(.8, .1, c.edge)), RUST * 1.1); c.lies -= .25
    return paint
