# What the houses of the towns of Central Asia have in common: names of their models, stone and plaster, windows, shutters, balconies, awnings, roofs of gravel and tar, what breaks. On top of the toolbox for buildings, whose words hold here too.
import itertools, types
from buildings import kit
from buildings.kit import *

def triangles(outline, holes=()):
    """As the toolbox's, for walls with many windows in rows and columns: there a cut may begin at the wrong side of an older cut, and then the wall lies over some windows."""
    loops = [flatly(outline)] + [flatly(h) for h in holes]; loops = [q if (turning(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(loops)]; whole = np.concatenate(loops); q = whole + np.random.default_rng(1).uniform(-.004, .004, whole.shape)     # by a hair out of line with each other
    first = np.cumsum([0] + [len(l) for l in loops]); ring, *left = [list(range(a, b)) for a, b in zip(first, first[1:])]; cross = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0]); left.sort(key=lambda r: -q[r, 0].max())
    def within(r, i, to): p, c, n = q[r[i - 1]], q[r[i]], q[r[(i + 1) % len(r)]]; a, b = cross(p, c, to) > 0, cross(c, n, to) > 0; return a and b if cross(p, c, n) > 0 else a or b
    while left:
        hole = left.pop(0); every = [ring, hole, *left]; a = np.array([x for r in every for x in r]); b = np.array([x for r in every for x in r[1:] + r[:1]])
        for k in np.argsort(np.linalg.norm(q[ring][:, None] - q[hole][None], axis=-1), axis=None):
            i, j = divmod(k, len(hole)); u, v = q[ring[i]], q[hole[j]]; free = (a != ring[i]) & (b != ring[i]) & (a != hole[j]) & (b != hole[j])
            if within(ring, i, v) and within(hole, j, u) and not (free & (cross(u, v, q[a]) * cross(u, v, q[b]) < 0) & (cross(q[a], q[b], u) * cross(q[a], q[b], v) < 0)).any(): break
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, at = [], 0
    while len(ring) > 3:
        for k in range(len(ring)):
            i = (at + k) % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1)); p = q[[x for x in ring if x not in (a, b, c)]]
            if cross(q[a], q[b], q[c]) > 0 and not ((cross(q[a], q[b], p) >= 0) & (cross(q[b], q[c], p) >= 0) & (cross(q[c], q[a], p) >= 0)).any(): break
        else: i = at % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1))
        tri.append((a, b, c)); ring.pop(i); at = i + 1
    return whole, np.array(tri + [tuple(ring)])
kit.triangles = triangles

def pack(v, top=0):
    """Lays all pieces on the picture as large as they fit, each as low as it goes (the vehicles' packer lays rows, and with few large walls a third of a small picture stays empty)."""
    N, pad = tank.SIZE, tank.PAD; items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in v.pieces for sh in p.sheets]
    def fit(k):
        high, out = np.zeros(N, int), {}
        for i in sorted(range(len(items)), key=lambda i: (-min(items[i][3]), -max(items[i][3]))):
            best = None
            for turn in (1, 0):
                w, h = (math.ceil(q * k) + 2 * pad for q in (items[i][3][::-1] if turn else items[i][3]))
                if w > N: continue
                x = np.unique(np.r_[0, np.nonzero(np.diff(high))[0] + 1]); x = x[x + w <= N]; x = np.unique(np.r_[x, N - w]); y = np.array([high[a:a + w].max() for a in x]); j = np.argmin(y + h); best = min(best or (1e9,), (y[j] + h, x[j], y[j], w, turn))
            if best is None or best[0] > N: return None
            low, x, y, w, turn = best; high[x:x + w] = low; out[i] = x + pad, y + pad, turn
        return out
    lo, hi = .5, 80.
    for _ in range(13): m = math.sqrt(lo * hi); lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.1f} points a unit')
    for i, (p, sh, least, size) in enumerate(items): sh.spot = lambda q, o=V(*where[i][:2]), least=least, k=lo * p.fine, turn=where[i][2]: o + (q - least)[:, ::-1 if turn else 1] * k
tank.pack = pack

def torn(o, i, a, b):
    """As the toolbox's, with wider steps along a broken edge where the house is large: a quarter of the corners for the same look."""
    L = o.long[i]; near = [u for q in o.bites for u in np.arange(0, L, 2.3 if L > 24 else 1.7) if np.linalg.norm(o.P[i] + o.d[i] * u - q[:2]) < q[2] * 1.1]; g = np.random.default_rng(o.seed + i); u = np.unique(np.clip(np.array([a, *near, L - b]) + np.r_[0, g.uniform(-.6, .6, len(near)), 0], a, L - b))
    u = np.r_[u[0], u[1:-1][(u[1:-1] - u[0] > .3) & (u[-1] - u[1:-1] > .3)], u[-1]]; u = u[np.r_[True, np.diff(u)[:-1] > .25, True]]; return u, o.top(i, u)
kit.Outline.columns = torn
toolbox_light = kit.light
kit.light = lambda b, c, a: np.clip(toolbox_light(b, c, a) * V(.99, 1., 1.05), 0, 1)     # the grey of these towns is a little cooler than the toolbox's shade
whole_webp = men.webp
men.webp = lambda a, quality=90: whole_webp(a, quality - 12)             # a background house is calm, and thinner pictures of it look the same

class Hole(Opening):
    """An opening that shares its picture with all alike in its wall, however high they are."""
    def like(o): return o.wide, round(o.high - o.low, 3), o.arch, o.deep, o.frame, o.fill
    def __eq__(o, e): return o.like() == e.like()
    def __hash__(o): return hash(o.like())
def hole(side, at, wide, low, tall, fill, deep=.55, frame=.45): return Hole(side, at, wide, low, low + tall, 0., deep, frame, fill)

HOUSES = {house: program for program, all_ in dict(stan_flats='cbtaprtmn1 cbtaprtmn2', stan_shops='cbtrestrn1 cbtrestrn2 cbtsmlrtl1 cbtsmlrtl03', stan_offices='cbtsvtofc1 cbtsvtofc2', stan_hotels='cbthotel01 cbthotel02', stan_halls='cbmectdrl1 cbmectdrl2', stan_sheds='cbthanger1 cbthanger2 cbquonset1',
    stan_corner='cbtschlhs cbtconvst1 cbtconvst2 cbtsmlrtl2', stan_columns='cbsovbld2 cboldmslm cbtaltower', stan_station='cbtgasstn cbtoutpost cbtoildepo', stan_town='cmtgovbuil_n cbtoxrepos cbsecrtlab').items() for house in all_.split()} | dict(cbtoxrepos='stan_town whole')     # which program makes which house; behind it the states, if it has not all four
HOUSES |= {house: HOUSES[house] + ' whole damaged ruin rubble held held_damaged' for house in HOUSES if ' ' not in HOUSES[house]}     # held: files of their own for the time when soldiers are inside
KEYS = {'whole': ('', '_g'), 'damaged': ('_d', '_dg'), 'ruin': ('_e',), 'rubble': ('_r',)}
def names(house, state, weather=True):
    """In whose place one file stands: by day, by night, in snow and by night in snow, and the same where soldiers have moved in. weather=False: a house that has only the first; or the letters of those that it has."""
    return [house + {'': k, '_g': f'_{w}g' if w else '_g', '_d': f'_d{w}', '_dg': f'_d{w}g', '_e': f'_e{w}', '_r': f'_r{w}'}[k] if k or not w else f'{house}_{w}' for k in KEYS[state] for w in (weather if isinstance(weather, tuple) else ('', 'n', 's', 'sn') if weather else ('',))]

GONE = dict(                                                             # the names of the game's parts in whose place a house stands, over all its models; what belongs to soldiers inside is not among them
    cbthanger1='CBTHANGER1|CBTHANGER1_D|DAMAGE BITS03|CYLINDER01|OBJECT01|MESH01|HANGER1_R INNER|HANGER1_R|CBTHANGER1_N|CBTHANGER1_DN|FLOOR|CBTHANGER1_S|CBTHANGER1_DS|OBJECT02|CBTHANGER1_SN|CBTHANGER1_DSN',
    cbthanger2='CBTHANGER2|CBTHANGER2_D|DAMAGE BITS03|CBTOUTPOST|MESH01|CBTHANGER2_N|CBTHANGER2_DN|FLOOR|CBTHANGER2_S|CBTHANGER2_DS|CBTHANGER2_SN|CBTHANGER2_DSN',
    cbquonset1='CYLINDER01|INNER|DEBRIS01|CBQUONSET1_N|CBQUONSET1_S|CBQUONSET1_SN',
    cbtschlhs='CBTSCHLHS|DAMAGE BITS03|SCHLHSE #1|DAMAGE BITS04|OBJECT01|CBTSCHLHS_N|CBTSCHLHS_S|CBTSCHLHS_SN',
    cbtconvst1='OBJECT01|MESH08|DAMAGE BITS03|OBJECT02|OBJECT011|CYLINDER01', cbtconvst2='MESH02|TRANSPARENCY|MESH08|OBJECT01|DAMAGE BITS03|OBJECT02|PIECE',
    cbtsmlrtl2='SKYLIGHT03|DUCT03|BOX01|DEBRIS01|BUILDING|BUILDING01|RUBBLE|MESH01|RUBBLE23', cbsovbld2='CBSOVBLD2|DEBRIS01|SOVIET BLDG|FIREM01|RUBBLE02|RUBBLE04|OBJECT06|OBJECT01|CBSOVBLD2_N|CBSOVBLD2_S|CBSOVBLD2_SN',
    cbtaltower='CBTALTOWER|SPHERE02|PLANE03|OBJECT01', cboldmslm='CBOLDMSLM|DEBRIS|MASOLEUM|OBJECT01|RUBBLE01|OBJECT03|CBOLDMSLM_N|CBOLDMSLM_S|OBJECT02|CBOLDMSLM_SN',
    cbtgasstn='VENT01|DUCT01|SPIN01|SPIN VENT01|MESH08|SMOKEM01|SMOKES01|DEBRIS01|GAS_STATION|FIREM01|RUBBLE|OBJECT01', cbtoutpost='CBTOUTPOST RADI|CBTOUTPOST|INNER RADIOTOWE|DEBRIS01|CBTOUTPOST_D|CBTOUTPOST_D01|INNER RADIO TOW',
    cbtoildepo='CBTOILDEPO|DEBRIS01|OBJECT02|MESH01|CBTOILDEPO01|CBTOILDEPO_N|MESH02', cmtgovbuil='BOX01|OBJECT03|SMOKEM01|ROUND|PLANE08|OBJECT01|OBJECT12', cbtoxrepos='MESH02|BOX03|DRUMS|BOX01',
    cbsecrtlab='LINE03|SMOKES02|OBJECT07|OBJECT06|OBJECT05|OBJECT04|TRASH|TRANZ1|OBJECT03|TRANZ|DAMAGE BITS04|DAMAGE BITS03|OBJECT01')

SANDSTONE, PALE, GRAVEL, TAR = rgb(236, 217, 174), rgb(204, 189, 158), rgb(130, 115, 90), rgb(46, 41, 34)
EVENING = rgb(255, 226, 138)                                            # lit windows of these towns: pale yellow
SLATE, BLACK, WINE, FRAME = rgb(80, 84, 90), rgb(40, 40, 42), rgb(120, 46, 44), rgb(70, 60, 48)
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

class House(Building):
    """A background: matt, a little dust at its foot, one small picture (points: on a side while it is alone, with the town's picture half as many; one number or one for each state). bright: measured in a match beside the game's, one number or one for each state. gone: the names of the game's parts in whose place it stands (sandbags, wire and flag of soldiers inside stay)."""
    def __init__(b, house, coat, state, gone=None, weather=True, points=512, bright=1., **k):
        house = house.removesuffix('_n'); super().__init__(coat, state, **k); gone = gone or GONE[house.removesuffix('_n')]; b.without, b.replaces, b.points = gone.split('|' if '|' in gone else None), names(house, state, weather), points.get(state, 768) if isinstance(points, dict) else points if state == 'whole' else min(points, 768); b.look |= dict(rim=.12, dusty=.3, dust=rgb(158, 147, 124), deep=.48, side=1., bright=(bright.get(state, 1.) if isinstance(bright, dict) else bright) * {'damaged': 1.06, 'ruin': .84, 'rubble': .78}.get(state, 1.14)); b.sharp = 1
    def walls(b, *a, sharp=2.2, **k):
        """sharp: so much finer than the wall is the picture of its windows."""
        b.sharp = sharp; super().walls(*a, **k); b.sharp = 1
    def share(b, *a, fine=1., **k): super().share(*a, fine=fine * b.sharp, **k)
    def sink(b, since, *a): b.pieces[since[0]:] = [p for p in b.pieces[since[0]:] if p.sheets]; super().sink(since, *a)      # a wall that is broken down everywhere leaves a piece without a face


# ---------------------------------------------------------------- paint
def stone(base=SANDSTONE, top=None, foot=None, size=(4.6, 2.3), seed=3, stain=.3, worn=.6):
    """Blocks that one only half sees, each a little paler or darker, warm brown where the joints have washed out, rain stains below `top`, darker up to the height `foot`. worn: how much of the brown."""
    def paint(c):
        flat = np.abs(c.N[:, 2]) < .5; c.lay(c.all, base, .9); blotch(c, 1.06, .9, .06, seed); row = np.floor(c.s / size[1]); q = np.c_[np.floor(c.t / size[0] + .5 * (row % 2)), row, row * 0]; c.col = c.col * (1 + flat * (.2 * men.noise(q * 1., 1.37, seed) - .1))[:, None]; rough = step(.36, .6, cloud(c.P * V(1, 1, 1.9), .2, seed + 9, 3))
        for d in (np.abs(c.s % size[1] - size[1] / 2) - size[1] / 2, np.abs((c.t + size[0] / 2 * (row % 2)) % size[0] - size[0] / 2) - size[0] / 2): c.lay(worn * .75 * flat * rough * np.exp(-(d / .3) ** 2), base * V(.74, .6, .42))
        brown = step(.52, .7, cloud(c.P * V(1, 1, 1.9), .34, seed + 9, 3)) * (.3 + .7 * step(.44, .6, cloud(c.P, .07, seed + 4, 2))) * flat; c.lay(.8 * worn * brown, base * V(.82, .68, .48)); foot and c.lay(.25 * step(foot + 1, foot - 2, c.z + 3 * (cloud(c.P, .12, seed, 2) - .5)) * flat, base * .66); top is not None and streaks(c, top, stain, rgb(104, 86, 60), 9, seed)
    return paint
def smeared(base, top=None, foot=9, seed=4, stain=.34, dirt=.3, colour=rgb(92, 76, 58)):
    """Old plaster on concrete: large pale fields, dark water stains below the roof, dirt along the ground, cracks that one just sees."""
    def paint(c):
        up = np.abs(c.N[:, 2]) < .5; c.lay(c.all, base, .9); blotch(c, 1.05, .88, .05, seed, .8); blotch(c, 1.05, .93, .22, seed + 2, .6); c.lay(.28 * step(.6, .78, cloud(c.P * V(1, 1, .45), .17, seed + 5, 3)) * up, colour); top is not None and streaks(c, top, stain, colour, 7, seed)
        n = cloud(c.P, .05, seed + 8, 3); c.lay(.3 * np.exp(-((n - .5) / .003) ** 2) * up * step(.56, .66, cloud(c.P, .06, seed + 12, 2)), DARK); c.lay(dirt * step(foot, 0, c.z + 5 * (cloud(c.P * V(1, 1, .5), .2, seed, 2) - .5)) * up, colour)
    return paint
def tarred(base=rgb(84, 78, 62), seed=5, walk=.9, pale=PALE, seams=None):
    """A flat roof of felt or concrete: dark, blotched, paler where it dries, darker in its corners."""
    def paint(c): c.lay(c.all, base, .95); blotch(c, 1.28, .74, .1, seed, .9); blotch(c, 1.16, .84, .4, seed + 2, .7); seams and joints(c, (seams, c.x, 0), (seams * 1.3, c.y, 0), dark=.25, wide=.3); c.lay(.5 * np.exp(-((c.edge - walk) / .6) ** 2), DARK); c.lies = c.lies + .25 * (c.N[:, 2] > .9)
    return paint
def slates(base=rgb(92, 102, 102), size=(1.9, 1.5), seed=4):
    """Slates in rows, each a little lighter or darker than the next."""
    def paint(c): row = np.floor(c.s / size[1]); q = np.c_[np.floor(c.t / size[0] + .5 * (row % 2)), row, row * 0]; c.lay(c.all, base, .6); blotch(c, 1.12, .86, .12, seed); c.col = c.col * (.86 + .28 * men.noise(q * 1., 1.37, seed))[:, None]; joints(c, (size[1], c.s, 0), dark=.24, wide=.22)
    return paint
def gold(at, ribs=16, colour=rgb(196, 164, 88), rough=.45):
    """Sheet metal on a dome round the place `at`, in ribs."""
    def paint(c): a = np.arctan2(c.y - at[1], c.x - at[0]); c.lay(c.all, colour, rough); blotch(c, 1.12, .84, .14, 6, .8); c.col = c.col * (.82 + .26 * ridges(a * ribs / (2 * np.pi), 1))[:, None]
    return paint
def quoins(paint, corners, colour=PALE, wide=2.3, row=2.4):
    """A wall whose corners (x, y) are bound by paler blocks, long and short in turn."""
    def bound(c):
        paint(c); n = np.floor(c.z / row); up = np.abs(c.N[:, 2]) < .5; d = np.min([np.maximum(np.abs(c.x - x), np.abs(c.y - y)) for x, y in corners], 0); on = up * step(.1, -.1, d - wide * np.where(n % 2, 1.25, .75)); tone = .92 + .16 * men.noise(np.c_[n, np.floor(c.x / 9), np.floor(c.y / 9)] * 1., 1.37, 4); c.lay(.85 * on, colour); c.col = c.col * np.where(on > .5, tone, 1)[:, None]; c.lay(.35 * on * np.exp(-((np.abs(c.z / row % 1 - .5) - .5) * row / .2) ** 2), DARK)
    return bound
def banded(paint, *bands, colour=PALE, shade=True):
    """A wall with level bands: (from, to) in heights; a dark line below each."""
    def over(c):
        paint(c); up = np.abs(c.N[:, 2]) < .5
        for lo, hi in bands: c.lay(.85 * up * band(lo, hi, c.z, .12), colour); shade and c.lay(.4 * up * np.exp(-np.maximum(lo - c.z, 0) / .5) * (c.z < lo), DARK)
    return over
def shot_at(paint, *spots, n=9, r=.5):
    """A wall with the marks of bullets and splinters round these places (x, y, z, how far they are strewn)."""
    g = np.random.default_rng(len(spots)); marks = [(V(*p) + g.normal(0, .5, 3) * far, r * g.uniform(.6, 1.5)) for *p, far in spots for _ in range(n)]
    def hit(c):
        paint(c)
        for p, w in marks: d = np.linalg.norm(c.P - p - c.N * ((c.P - p) * c.N).sum(1, keepdims=True), axis=1); on = np.abs(((c.P - p) * c.N).sum(1)) < 3; c.lay(.8 * step(w, w * .5, d) * on, DARK * 1.4); c.lay(.3 * step(w * 2, w, d) * on, PALE)
    return hit
def gravel(base=GRAVEL, seams=(13, 0), seed=5, walk=1.5, oil=()):
    """A flat roof: gravel in soft patches, seams of tar each so many units along X, along the parapet a paler border and a dark line. oil: (x, y, r), dark spots."""
    def paint(c):
        c.lay(c.all, base, .95); blotch(c, 1.12, .84, .1, seed, .9); blotch(c, 1.13, .78, .7, seed + 2, .7); joints(c, (seams[0], c.x, seams[1]), dark=.34, wide=.3); c.lay(.45 * step(walk, walk - .4, c.edge), PALE * .82); c.lay(.7 * np.exp(-((c.edge - walk - .25) / .34) ** 2) * step(.3, .5, cloud(c.P, .5, seed, 2)), TAR)
        for x, y, r in oil: c.lay(.6 * step(1.1, .3, np.hypot(c.x - x, c.y - y) / r + .9 * (cloud(c.P, .35, seed + 8, 3) - .5)), TAR)
        c.lies = c.lies + .25 * (c.N[:, 2] > .9)                         # snow lies on all of a flat roof
    return paint
def rolled(base=SLATE): return lambda c: (c.lay(c.all, base, .6), blotch(c, 1.06, .9, .1, 4), np.multiply(c.col, (.84 + .26 * ridges(c.z, 1.25))[:, None], out=c.col))


# ---------------------------------------------------------------- openings
@functools.cache
def twin(wide, high, kind, frame=PALE.tobytes()):
    """Two windows with round heads in one frame of pale stone. kind: 'lit' at night, 'dark', 'drawn' (a curtain), 'out' (broken)."""
    def paint(c, u, v):
        pale = np.frombuffer(frame); half = wide / 2; x = np.abs(np.abs(u - half) - half / 2 - .08); r = half / 2 - .42; d = np.maximum(x - r, np.where(v > high - r - .5, np.hypot(x, v - (high - r - .5)) - r, -9)); d = np.maximum(d, .35 - v); inside = step(.08, -.08, d)
        c.lay(c.all, pale * .98, .9); c.lay(.35 * np.exp(-(d / .22) ** 2), pale * .5); k = step(.1, 1, v / high); pane = mix(rgb(34, 42, 48), rgb(88, 104, 112), .7 * k)
        if kind == 'out': pane = pane * 0 + rgb(20, 19, 18)
        c.lay(inside, pane); bars = inside * step(.24, .1, np.minimum(np.abs(v - high * .58), np.abs(d))) * (kind != 'out'); c.lay(bars, FRAME); c.rough = c.rough - .4 * inside * (kind != 'out'); c.lies -= 1
        if kind == 'drawn': c.lay(.72 * inside * (1 - bars) * np.where(u < half, step(.1, .16, v / high), step(.5, .56, v / high)), rgb(190, 182, 164))
        if kind == 'lit': c.glow = c.glow + EVENING * (inside * (1 - bars) * (.8 + .2 * k))[:, None]
    return paint
@functools.cache
def sash(wide, high, kind):
    """A small square window with a cross of wood."""
    def paint(c, u, v):
        x, y = np.minimum(u, wide - u), np.minimum(v, high - v); k = step(.1, 1, v / high); pane = mix(rgb(34, 42, 48), rgb(88, 104, 112), .7 * k); c.lay(c.all, pane if kind != 'out' else rgb(20, 19, 18), .5); c.lies -= 1; bars = step(.42, .26, np.minimum(np.minimum(x, y), np.abs(u - wide / 2) + .1)) * (kind != 'out'); c.lay(bars, FRAME)
        if kind == 'drawn': c.lay(.75 * (1 - bars) * (u > wide / 2), rgb(190, 182, 164))
        if kind == 'lit': c.glow = c.glow + EVENING * ((1 - bars) * (.8 + .2 * k))[:, None]
    return paint
@functools.cache
def leaf(colour): return lambda c, u, v: (c.lay(c.all, V(*colour), .8), c.lay(.5 * (np.abs(u % 2. - 1) > .85), DARK), c.lay(.5 * step(.5, .2, v), DARK))
def doorway(side, at, low, wide=3.6, tall=7.6, colour=rgb(92, 62, 50), **k): return hole(side, at, wide, low, tall, leaf(tuple(colour)), **{'deep': .8, **k})
@functools.cache
def shut(colour): return lambda c, u, v: (rolled(V(*colour))(c), c.lay(.8 * step(.7, .5, v), DARK))
def shutter(side, at, wide=9.2, high=7.8, colour=SLATE, **k): return hole(side, at, wide, .5, high - .5, shut(tuple(colour)), **{'deep': .9, 'frame': 0., **k})


SEEN = ('drawn', 'lit', 'dark', 'drawn', 'dark', 'lit', 'drawn', 'dark', 'drawn', 'lit', 'dark')
def windows(hurt=False):
    """Two makers of windows, each call the next kind in a row: pair(side, at, low), small(side, at, low)"""
    kinds, others = (itertools.cycle(q if not hurt else ('out', 'dark', 'out', 'drawn', 'out')) for q in (SEEN, ('dark', 'lit', 'drawn', 'dark', 'lit', 'dark', 'dark')))
    return (lambda side, at, low, wide=5., tall=5.7: hole(side, at, wide, low, tall, twin(wide, tall, next(kinds)))), (lambda side, at, low, wide=3.4, tall=3.5: hole(side, at, wide, low, tall, sash(wide, tall, next(others)), .6))


@functools.cache
def niche(wide, tall, kind, colour=(.36, .27, .18), frame=(.62, .56, .46), round_=True, sill=.5, bars=True, tint=None):
    """A window painted whole, with its frame, its depth and its sill, for houses that have very many. kind as of `twin`, and 'wood': its shutters are closed."""
    colour, frame = V(*colour), V(*frame)
    def paint(c, u, v):
        edge = .42; x = np.abs(u - wide / 2); r = wide / 2 - edge if round_ else 0; high = tall - edge; y = v - high + r; d = np.where((y > 0) & round_, np.hypot(x, y) - r, np.maximum(x - wide / 2 + edge, v - high)); d = np.maximum(d, sill + .1 - v); inside = step(.07, -.07, d); k = step(.1, 1, v / tall)
        c.lay(c.all, frame, .9); c.lay(.35 * step(sill * .8, sill * .3, v), frame * .55); pane = {'out': rgb(18, 17, 16), 'wood': colour}.get(kind, None); pane = (mix(rgb(30, 36, 42), rgb(82, 98, 106), .7 * k) if tint is None else mix(V(*tint) * .4, V(*tint), .25 + .75 * k)) if pane is None else np.broadcast_to(pane, c.P.shape); c.lay(inside, pane); c.rough = c.rough - .35 * inside * (kind in ('dark', 'lit', 'drawn'))
        shade = inside * np.exp(-np.maximum(high - v - (r - np.sqrt(np.maximum(r * r - x * x, 0)) if round_ else 0), 0) / .8); c.lay(.6 * shade, DARK)
        if kind == 'wood': c.lay(.6 * inside * (step(.14, .06, np.abs(x)) + .5 * step(.12, .05, np.abs(v % 1.5 - .75))), colour * .45)
        elif bars and kind != 'out': c.lay(inside * step(.16, .08, np.minimum(x, np.abs(v - tall * .55))), colour * .8)
        if kind == 'drawn': c.lay(.7 * inside * (u < wide / 2), rgb(186, 176, 156))
        if kind == 'lit': c.glow = c.glow + EVENING * (inside * step(.06, .16, np.minimum(x, np.abs(v - tall * .55))) * (.8 + .2 * k))[:, None]
        c.lies -= 1; c.lies = c.lies + 1.6 * step(sill + .05, sill - .1, v)
    return paint
@functools.cache
def casement(wide, tall, kind, leaf=(.42, .5, .54), frame=(.78, .72, .6), glass_=.5, sill=.5):
    """A tall window between two open shutters. glass_: how much of its width is the window."""
    leaf, frame = V(*leaf), V(*frame); w = wide * glass_
    def paint(c, u, v):
        x = np.abs(u - wide / 2); niche(w, tall, kind, tuple(frame * .6), tuple(frame), False, sill)(c, u - (wide - w) / 2, v); side = step(w / 2 - .02, w / 2 + .06, x); y = np.abs(v - tall / 2 - .2) - tall / 2 + .45; on = side * step(.06, -.06, np.maximum(y, x - wide / 2 + .1)); c.glow = c.glow * (1 - side)[:, None]
        c.lay(side, frame * .55); c.lay(on, leaf, .8); c.lay(.35 * on * ridges(v, .8), leaf * .5); c.lay(.5 * on * (step(.3, .2, np.abs(v - tall * .5)) + step(-.25, -.1, np.maximum(y, x - wide / 2 + .1))), leaf * 1.15)
    return paint
@functools.cache
def shopfront(wide, tall, doors=(.5,), board=(.36, .3, .24), pane=3.2, lit=True):
    """The ground floor of a shop: dark glass between posts under a plain board, and doors at these shares of its width."""
    board = V(*board)
    def paint(c, u, v):
        gap = wide / max(1, round(wide / pane)); k = step(0, 1, v / tall); head = step(tall - 1.9, tall - 1.8, v); base = step(1.3, 1.2, v); post = step(.3, .2, np.minimum(u % gap, gap - u % gap)); door = np.max([step(1.7, 1.6, np.abs(u - wide * q)) for q in doors] or [u * 0], 0)
        c.lay(c.all, mix(rgb(24, 29, 34), rgb(66, 80, 88), .7 * k + .15 * men.noise(np.c_[np.floor(u / gap), u * 0, u * 0] * 1., 1.7, 3)), .5); c.lay(.35 * step(.3, .5, cloud(c.P, .5, 9, 2)) * step(tall * .55, tall * .2, v), rgb(140, 118, 90)); c.lay(np.maximum(post, base * (1 - door)), board); c.lay(door * step(.2, .12, np.abs(np.abs(u[:, None] - wide * np.array(doors or (9,))).min(1) - 1.6)), board * 1.3); c.lay(head, board * .8); c.lay(.6 * step(tall - 1.9, tall - 2.6, v) * step(tall - 3.4, tall - 2.4, v), DARK); c.lies -= 1
        if lit: c.glow = c.glow + EVENING * ((1 - np.maximum(post, np.maximum(head, base))) * .45 * (1 - k * .5))[:, None]
    return paint
def open_late(front, much=2.1):
    """A shop front that is brightly lit at night"""
    return lambda c, u, v: (front(c, u, v), np.multiply(c.glow, much, out=c.glow))
def flat(b, spots, wide, tall, fill, out=.2, fine=1.5, **k):
    """Something painted that lies on a wall: two triangles for each place. spots: matrices whose X goes along the wall, Y into it, 0 is the middle of its lower edge."""
    if spots: b.share([panel(put((0, -out, 0), about('x', 90)), [(-wide / 2, 0), (wide / 2, 0), (wide / 2, tall), (-wide / 2, tall)])], lambda c: fill(c, c.a + wide / 2, c.c), spots, fine=fine, **k)
def many(b, places, wide, tall, kinds, make=niche, **k):
    """So many windows at these places, one after the other of the kinds in a row: each kind has one piece of the picture."""
    ways = {}; [ways.setdefault(q, []).append(M) for M, q in zip(places, itertools.cycle(kinds))]
    for kind, spots in ways.items(): flat(b, spots, wide, tall, make(wide, tall, kind, **k))
def wall_spots(looks, at, along, heights, bites=(), top=999., tall=5.):
    """Places on a straight wall. looks: 0, 90, 180 or -90, where it looks; at: its X or Y; along: places on it; heights: of the lower edges. Where the wall is broken down there is none."""
    spots = [(x, z) for z in heights for x in along if z + tall < top]; lie = lambda x: (at, x) if looks in (0, 180) else (x, at); free = lambda x, z: all(np.hypot(*(V(*lie(x)) - q[:2])) > q[2] * 1.15 + 1.5 or z + tall + 1 < q[3] for q in bites); return [on_wall(*lie(x), z, looks) for x, z in spots if free(x, z)]


# ---------------------------------------------------------------- what hangs on walls
def balcony(b, spots, wide=6.6, deep=2.7, high=3.7, paint=BLACK, floor=None, bars=6):
    """Iron rails round a slab. spots: matrices whose X goes along the wall, Y into it and 0 is the slab. One piece of the picture for all."""
    a = wide / 2; iron, stone_ = b.painter(paint), b.painter(floor if floor is not None else PALE * .55); thin = lambda p, q, r: soft(np.array([[V(*e) + r * (x * math.cos(t) + y * math.sin(t)) for t in (.5, 2.6, 4.7)] for e in (p, q) for x, y in [(lambda d: (unit(np.cross(d, V(.3, .5, .8))), unit(np.cross(d, np.cross(d, V(.3, .5, .8))))))(unit(V(*q) - V(*p)))]]), True)
    b.share(solid([[(*p, z) for p in box(-a, a, -deep, .3)] for z in (-.5, 0)], 0), stone_, spots, fine=.8)
    b.share([s for z, r in ((high, .24), (.6, .17)) for p, q in (((-a, -deep), (a, -deep)), ((-a, .2), (-a, -deep)), ((a, -deep), (a, .2))) for s in thin((*p, z), (*q, z), r)], iron, spots, fine=.5)
    b.share([s for x, y in [(x, -deep) for x in np.linspace(-a, a, bars + 2)] + [(x, -deep / 2) for x in (-a, a)] for s in thin((x, y, .1), (x, y, high), .18)], iron, spots, fine=.4)
def awning(b, spots, wide, deep=2.5, drop=2.2, colour=WINE, valance=.7, stripes=None, hem=None):
    """Cloth over a shop, its upper edge at the wall. spots: matrices whose X goes along the wall and Y into it, 0 is its upper edge. valance: how far it hangs down in front. stripes: (colour, width) that run down; hem: the colour of two lines along its lower edge."""
    o = [(.3, 0), (-deep, -drop), (-deep, -drop - valance), (-deep + .25, -drop - valance), (-deep + .25, -drop - .35), (.3, -.5)]
    def cloth_(c):
        c.lay(c.all, V(*colour), .95); stripes and c.lay(step(.24, .22, np.abs((c.a / stripes[1]) % 1 - .5)) * (np.abs(c.LN[:, 0]) < .5), stripes[0]); c.col = c.col * (.9 + .2 * cloud(c.L * V(1, .3, .3), .5, 7, 2))[:, None]; t = np.where(c.c < -drop - .05, deep + (-drop - c.c), -c.b)
        if hem is not None: c.lay(step(.45, .3, np.abs(t - deep + .55)) + .9 * step(.3, .2, np.abs(t - deep + 1.6)), hem)
        else: c.lay(.35 * step(-drop - .05, -drop - .25, c.c), V(*colour) * .6)
        c.lay(.3 * (np.abs(c.LN[:, 0]) > .5), DARK)
    b.share(solid([[(x, y, z) for y, z in o] for x in (-wide / 2, wide / 2)], .08), cloth_, spots)
def sign(b, x, y, z, colour, frame=FRAME):
    """A board that stands out from a wall, one plain field of colour on each side: no writing. x, y, z: from and to."""
    flat_ = 0 if x[1] - x[0] < y[1] - y[0] else 1
    b.box(x, y, z, lambda c: (c.lay(c.all, frame, .7), c.lay((np.abs(c.LN[:, flat_]) > .5) * step(.3, .45, np.minimum(np.minimum(c.z - z[0], z[1] - c.z), np.minimum(c.y - y[0], y[1] - c.y) if flat_ == 0 else np.minimum(c.x - x[0], x[1] - c.x))), colour)), w=.1)
def rails(b, paths, high, gap=2.2, paint=BLACK, r=.15):
    """An iron fence on a roof or a terrace: paths of (x, y, z)."""
    bars, rows = [], []
    for path in paths:
        q = np.array(path, float)
        for a, e in zip(q, q[1:]): n = max(1, round(np.linalg.norm(e - a) / gap)); bars += [put(a + (e - a) * i / n) for i in range(n)]; rows += [(a, e)]
        bars.append(put(q[-1]))
    tube = lambda l: [grid(np.array([[(r * 1.15 * math.cos(t), r * 1.15 * math.sin(t), z) for t in np.radians((45, 135, 225, 315, 405))] for z in (0, l)]), np.array([[(math.cos(t), math.sin(t), 0) for t in np.radians((45, 135, 225, 315, 405))]] * 2))]
    b.share(tube(high), paint, bars, fine=.5)
    for a, e in rows: b.share([grid(np.array([[(x, d, h) for d, h in ((-r, -r), (-r, r), (r, r), (r, -r))] for x in (0, np.linalg.norm(e - a))]), np.array([[(0, -.7, 0), (0, -.5, .8), (0, .5, .8), (0, .7, 0)]] * 2))], paint, [along(a + (0, 0, z), e + (0, 0, z)) for z in (high, .7)], fine=.5)
def cooler(b, spots, wide=3.4, high=1.8):
    """An air conditioner on a wall. spots: matrices as of `balcony`."""
    def skin(c): metal(rgb(150, 150, 144), rust=.2)(c); c.lay((np.abs(c.LN[:, 1]) > .5) * step(.75, .6, np.abs(c.a) / wide * 2) * (.5 + .4 * ridges(c.c, .6)), DARK)
    b.share(solid([[(x, y, z) for y, z in ((.2, 0), (-1.3, 0), (-1.3, high), (.2, high))] for x in (-wide / 2, wide / 2)], .1), skin, spots)
# ---------------------------------------------------------------- what breaks
DIRT, INSIDE = rgb(104, 90, 70), rgb(124, 110, 86)
def storey(b, plan, z, bites=(), paint=None, thick=1.1, seed=5):
    """A floor of concrete between two storeys, as far as it still holds."""
    q = bitten(plan, bites, seed) if bites else flatly(plan); M = put((0, 0, z)); b.add([panel(M, q), rim(M, q, thick)], paint if paint is not None else lambda c: (concrete(rgb(112, 101, 84), None)(c), c.lay(.5 * np.exp(-(c.edge / .6) ** 2), PALE)), fine=.5)
def fallen(b, a, e, wide, paint=None, thick=1., twist=0.):
    """A piece of a floor or a wall that lies aslant from a to e."""
    M = along(a, e); long, w = np.linalg.norm(V(*e) - V(*a)), wide / 2; g = np.random.default_rng(int(long * 7 + wide)); end = lambda x, s: [(x + g.uniform(-.12, .05) * long * s, y * w) for y in np.array([-1, -.1 + g.uniform(-.4, .4), 1]) * s]; q = np.array(end(long, 1) + end(0, -1))
    b.add(solid([np.c_[q, np.full(len(q), z)] for z in (-thick, 0)], 0), paint if paint is not None else stone(SANDSTONE * .92, size=(4, 2.3)), M @ put((0, 0, 0), about('x', twist)), fine=.6)
def stones(b, spots, size=(1.5, 3.7), paint=None, seed=2):
    """Broken pieces of wall, some of them lying aslant, at these places (x, y, z)."""
    g = np.random.default_rng(seed); ways = [[], [], []]; [ways[i % 3].append(put(p, turned(('x', g.uniform(-35, 35)), ('y', g.uniform(-35, 35)), ('z', g.uniform(0, 360)))) @ np.diag([*(g.uniform(*size) * g.uniform(.7, 1.1, 3)), 1])) for i, p in enumerate(spots)]
    for i, q in enumerate(ways):
        o = np.array([(-.5, -.42), (.55, -.3), (.35, .45), (-.4, .38)]) * (1 + .12 * i); q and b.add([grid(np.array([np.c_[np.r_[o, o[:1]] * k, np.full(5, z)] for z, k in ((-.35, 1.1), (.28, .95))]), np.array([np.c_[unit(np.r_[o, o[:1]]) * k, np.full(5, z)] for z, k in ((0, 1), (.6, .8))])), panel(put((0, 0, .28)), o * .95)], paint, q, fine=1.2)
def pile(b, at, r, high, pieces, seed=1, colour=None, paint=None, slabs=0, flags=None):
    """Rubble on a field round `at`, r: half its length along X and Y: uneven, steep at its border, with pieces of wall on it. slabs: so many pieces of floors, flags: their paint."""
    g = np.random.default_rng(seed); (x, y, z), (rx, ry) = at, np.broadcast_to(r, 2); colour = DIRT if colour is None else colour; paint = paint if paint is not None else plaster(SANDSTONE * .92)
    def over(p): u, v = np.abs((p[..., 0] - x) / rx), np.abs((p[..., 1] - y) / ry); e = np.clip((1 - (u ** 4 + v ** 4) ** .25) / .42, 0, 1) ** .8; n = cloud(np.c_[p.reshape(-1, 2), np.zeros(p[..., 0].size)], min(.16, 1.1 / max(rx, ry)), seed, 3).reshape(e.shape); return z + high * e * np.clip(.1 + 1.7 * (n - .18), .25, 1.35) - .7 * (e < .02)
    n, m = (int(np.clip(q / 2.3, 4, 12)) for q in (rx, ry)); u, v = np.meshgrid(np.linspace(-1, 1, n + 1), np.linspace(-1, 1, m + 1), indexing='ij'); k = np.sqrt(np.clip(1 - .5 * np.minimum(u * u, v * v), .5, 1)); net = np.stack([x + rx * u * k, y + ry * v * k], -1); net = net + g.uniform(-.32, .32, net.shape) * (2 * rx / n, 2 * ry / m); net = np.dstack([net, over(net)])
    def earth(c): c.lay(c.all, colour, .95); blotch(c, 1.2, .74, .2, seed, .9); blotch(c, 1.3, .7, .8, seed + 1, .8); c.lay(.5 * step(.62, .72, cloud(c.P, .42, seed + 3, 2)), SANDSTONE * .7)
    b.add(sheet_up(net), earth, fine=.5); pieces = int(pieces * .62); q = g.uniform(-1, 1, (pieces, 2)) * (rx, ry) * np.sqrt(g.uniform(.2, 1, (pieces, 1))) + (x, y); stones(b, np.c_[q, over(q) + .1], paint=paint, seed=seed)
    for i in range(slabs):
        a = g.uniform(0, 2 * np.pi); L = g.uniform(6, min(12, 1.2 * max(rx, ry) + 4)); d = V(math.cos(a), math.sin(a)) * L / 2; p = V(x + g.uniform(-.62, .62) * rx, y + g.uniform(-.62, .62) * ry); u, v = p - d, p + d; fallen(b, (*u, over(u[None])[0] + .7), (*v, over(v[None])[0] + 1 + g.uniform(0, .28 * L)), g.uniform(.45, .8) * L, flags[i % len(flags)] if flags else None, twist=g.uniform(-9, 9))
def beam(b, a, e, r=.55, colour=rgb(92, 72, 52)): b.bar(a, e, [(-r, -r), (r, -r), (r, r), (-r, r)], planks(colour, 1.4), w=.1, fine=.6)

def inside_(plan, by=.8): return inset(np.c_[flatly(plan), 0 * flatly(plan)[:, :1]], V(0, 0, 1), by, False)[:, :2]
def block(plan, top, **k):
    """A house with a flat roof, or one of its parts. top: the upper edge of its parapet, which is `deep` above the roof. coat, edge, cover: paint of walls, parapet and roof. bites: where walls and roof are broken down, (x, y, radius, height); pits: holes in the roof, (x, y, (r, r)).
    left: in the ruin its walls stand so high and the roof is gone; floors: heights of what is left of them; fill: how high the rubble lies. openings: real holes (`hole`)."""
    return types.SimpleNamespace(**(dict(plan=[tuple(map(float, q)) for q in plan], top=top, low=-.5, deep=1.3, rim=.7, skirt=1., coat=None, edge=None, cover=None, trim=None, openings=(), bites=(), pits=(), left=None, floors=(), fill=5., fine=.6, seed=3, casts=True, roofed=True) | k))
def raise_(b, blocks):
    """Builds them, whole or as they are broken. Say before it where else it has burnt (b.soot)."""
    b.soot = list(b.soot) + [(x, y, h + (o.top - h) * .35 if o.left is None else (h + o.left) / 2, r * 1.25) for o in blocks for x, y, r, h in o.bites] + [(x, y, o.top - o.deep, 1.5 * max(np.broadcast_to(r, 2))) for o in blocks for x, y, r in o.pits]
    if b.hurt and b.state != 'rubble':                                     # smoke and splinters have marked it all over
        g = np.random.default_rng(len(blocks))
        for o in blocks:
            q = flatly(o.plan); top = o.top if o.left is None else o.left; low = max(o.low, 0)
            for a, e in zip(q, np.roll(q, -1, 0)): b.soot += [(*(a + (e - a) * g.uniform(.05, .95)), g.uniform(low + .25 * (top - low), top), g.uniform(4, 8)) for _ in range(int(np.linalg.norm(e - a) * (top - low) / 1100 + g.uniform(0, .8)))]
            if o.left is None: lo, hi = q.min(0), q.max(0); b.soot += [(*g.uniform(lo, hi), top, g.uniform(5, 9)) for _ in range(int(np.prod(hi - lo) / 700 + .4))]
    for n, o in enumerate(blocks):
        high, gone = (o.top - o.deep if o.roofed else o.top) if o.left is None else o.left, o.left is not None; (x0, y0), (x1, y1) = flatly(o.plan).min(0), flatly(o.plan).max(0); mid, half = ((x0 + x1) / 2, (y0 + y1) / 2), ((x1 - x0) / 2, (y1 - y0) / 2); rubble = plaster(SANDSTONE * .8)
        b.walls(o.plan, (o.low, high), 1, o.openings, o.bites, paint=o.coat, trim=o.trim, inside=INSIDE, fine=o.fine, low=max(o.low, high - 16) if not gone else None, seed=o.seed + n)
        if gone:
            for z in o.floors: storey(b, inside_(o.plan), z, [(x, y, r * 1.45) for x, y, r, _ in o.bites], seed=o.seed + n)
            if o.fill: pile(b, (*mid, max(o.low, 0) + .3), (half[0] * .96, half[1] * .96), o.fill, int(8 + half[0] * half[1] * .06), o.seed + n, paint=rubble, slabs=2 + int(half[0] * half[1] / 200))
        elif o.roofed:
            b.roof(o.plan, o.top - o.deep, o.rim, o.deep, o.skirt, o.bites, [ragged(*q, o.seed + i, 11) for i, q in enumerate(o.pits)], o.cover, o.edge if o.edge is not None else o.coat, fine=.55)
            if o.bites or o.pits: b.floor(inside_(o.plan), o.top - o.deep - 7.5, INSIDE * .5, fine=.25)
            for i, (x, y, r) in enumerate(o.pits): r = np.broadcast_to(r, 2); pile(b, (x, y, o.top - o.deep - 7.5), r * 1.1, 3.4, 9, o.seed + i, paint=rubble); beam(b, (x - r[0], y + .3 * r[1], o.top - o.deep - 1), (x + .8 * r[0], y - .5 * r[1], o.top - o.deep - 4))
        if o.casts: b.casts(o.plan, (-1 if o.low < 1 else o.low, high + .5 if not gone else high * .8))
def gable(b, x, y, eaves, high, along_='y', over=.6, roof=None, ends=None, thick=.7, bite=None):
    """A roof of two slopes over the rectangle x, y, its ridge along X or Y, `high` above the eaves. ends: the paint of the walls under it."""
    (x0, x1), (y0, y1) = x, y; half = ((x1 - x0) if along_ == 'y' else (y1 - y0)) / 2; mid = ((x0 + x1) if along_ == 'y' else (y0 + y1)) / 2; a, e = ((mid, y0, eaves), (mid, y1, eaves)) if along_ == 'y' else ((x0, mid, eaves), (x1, mid, eaves)); k = high / half; coat, skin = b.painter(ends), b.painter(roof)
    b.bar(a, e, [(-half, -.4), (half, -.4), (half, 0), (0, high - .1), (-half, 0)], lambda c: coat(c), w=.05, fine=.6); d = V(*e) - V(*a); d = d / np.linalg.norm(d) * over
    for s in (-1, 1): b.bar(V(*a) - d, V(*e) + d, [(s * (half + over), -k * over), (0, high), (0, high + thick), (s * (half + over), thick - k * over)], lambda c: (skin(c), c.lay(.25 * (np.abs(c.N[:, 2]) < .5), DARK)), w=.12, fine=.6)
def facets(b, faces, paint, fine=.55, edge=True):
    """Flat pieces of a roof or of the walls under it, each a polygon of (x, y, z); those that are not upright look up, others outwards from `mid`, the middle of all."""
    faces = [np.array(f, float) for f in faces]; mid = np.concatenate(faces).mean(0); sheets = []
    for P in faces: n = unit(tank.area(P)); n = n * (1 if (n[2] > 0 if abs(n[2]) > .05 else n @ (P.mean(0) - mid) > 0) else -1); sheets.append(tank.face(P if tank.area(P) @ n > 0 else P[::-1], n))
    b.add(sheets, paint, fine=fine)
def seamed(base=rgb(150, 142, 126), pitch=3.4, seed=4):
    """Roof of sheet metal with upright seams that run down."""
    def paint(c): d = np.abs(c.t % pitch - pitch / 2); c.lay(c.all, base, .6); blotch(c, 1.12, .84, .1, seed, .9); c.lay(.3 * step(.55, .75, cloud(np.c_[c.t * .5, c.s * .08, c.t * 0], 1., seed, 2)), rgb(96, 84, 66)); c.col = c.col * (1 + .24 * np.exp(-(d / .4) ** 2) - .42 * np.exp(-((d - .8) / .4) ** 2))[:, None]; joints(c, (14, c.s, 2), dark=.16, wide=.2)
    return paint
def columns(b, spots, r, high, paint=None, cols=8):
    """Columns with foot and head at these places (x, y, z)."""
    b.share(lathe([(0, r * 1.3), (r * .8, r * 1.3), (r * .85, r), (high - r * .9, r * .86), (high, r * 1.3)], cols, .02), paint, [put(p, UP) for p in spots], fine=.8)
def vents(b, *spots, paint=None):
    """Air conditioners on a roof: (x, y, z, length along X, along Y, height, where its duct goes: 0, 90, 180, -90 or None, how far)"""
    grey = paint if paint is not None else metal(rgb(136, 132, 120), rust=.25)
    for x, y, z, l, w, h, turn, far in spots:
        b.box((x - l / 2, x + l / 2), (y - w / 2, y + w / 2), (z - .5, z + h), lambda c: (grey(c), c.lay((np.abs(c.LN[:, 2]) < .5) * band(-h * .2, h * .3, c.c) * (.3 + .5 * ridges(c.c, .8)), DARK)), top=.1)
        if turn is not None: d = V(math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0); b.bar(V(x, y, z) + d * 1, V(x, y, z) + d * far, [(-1.3, -.5), (1.3, -.5), (1.3, h * .55), (-1.3, h * .55)], lambda c: (grey(c), joints(c, (2.6, c.a, 0), dark=.3)))
def foot(b, plan, out=.6, high=.8, colour=None):
    """The plinth on which walls stand; it goes into the earth, since ground is never quite even."""
    b.stack(inside_(plan, -out), [(-3, 0), (high, 0)], colour if colour is not None else PALE * .6, fine=.15)
def street(b, *heaps, paint=None):
    """Rubble that has fallen before the walls: (x, y, r, high, pieces). Low, since units go over it."""
    for i, (x, y, r, h, n) in enumerate(heaps): pile(b, (x, y, 0), np.array(r) * .84, min(h * .7, 1.8), n, 11 + i, paint=paint)
def stump(plan, top, seed=1, share_=.26, **k):
    """A block of which only the foot of its walls stands, broken down at two of its corners, full of rubble."""
    g = np.random.default_rng(seed); q = flatly(plan); size = np.ptp(q, axis=0); left = min(17, max(7, top * share_ * g.uniform(.85, 1.2))); bites = [(*q[i], min(size) * g.uniform(.38, .6), g.uniform(.5, 2.5)) for i in g.permutation(len(q))[:2]]
    for a, e in zip(q, np.roll(q, -1, 0)):
        L = np.linalg.norm(e - a)
        for n in range(int(L / 24)): t = (n + g.uniform(.25, .75)) / int(L / 24); bites.append((*(a + (e - a) * t), g.uniform(4, 10), left * g.uniform(.1, .6)))
    return block(plan, top, **(dict(left=left, bites=bites, floors=(), fill=left * .62, roofed=True, deep=0) | k))
def razed(b, plans, paint, seed=1, high=.14, walls=(), slabs=None, beams=True, most=8.5):
    """What is left of a house that has come down: a heap for each of its parts (x0, x1, y0, y1, top), slabs and beams on them, and some stumps of its walls: (path, height). slabs: paints of the slabs."""
    g = np.random.default_rng(seed)
    for n, (x0, x1, y0, y1, top) in enumerate(plans):
        w, d = (x1 - x0) / 2, (y1 - y0) / 2; cx, cy, h = (x0 + x1) / 2, (y0 + y1) / 2, min(most, max(2.2, top * high)); pile(b, (cx, cy, -.1), (w * 1.08, d * 1.08), h * 1.15, int(14 + w * d * .09), seed + 7 * n, paint=plaster(paint * .86), slabs=int(2 + w * d / 110), flags=slabs)
        for _ in range(1 + (w * d > 300)): a = g.uniform(0, 2 * np.pi); q = V(math.cos(a) * w, math.sin(a) * d) * .6; beams and beam(b, (cx + q[0], cy + q[1], h * .5), (cx - q[0] * .6, cy - q[1] * .6, h * 1.2), .5)
        b.bent([(cx + g.uniform(-.6, .6) * w, cy + g.uniform(-.6, .6) * d, h * .7) for _ in range(2)], 4); b.soot += [(cx + .3 * w, cy, h * .6, .5 * min(w, d)), (cx - .5 * w, cy - .5 * d, h * .4, .4 * min(w, d))]
    for i, (path, h) in enumerate(walls): p = flatly(path); b.walls(p, (-1, h), 1, [], [(*p[0], h * .8, 1.5), (*p[-1], h * .8, 2)], False, inside=INSIDE, fine=.7, seed=seed + i)

def on_wall(x, y, z, looks):
    """A place on a wall for what hangs there. looks: degrees where the wall looks, 0 is +X."""
    return put((x, y, z), turned(('z', looks + 90)))


# ---------------------------------------------------------------- shells: hangars, huts, domes of sheet
def vaulted(b, x, arc, thick=1.2, paint=None, inside=None, holes=(), step_=4.5, at=None, seed=1, fine=.6, closed=False, brim=None):
    """A shell from x[0] to x[1] along X over the line `arc`, points (y, z) from its left foot over its top to the right one. Its paint finds in c.a how far along a place is, in c.way how far round the line from its middle.
    holes: (along X, way round from the middle, half its size along, and round) where it is torn open: one sees its thickness and what lies below. closed: the line is a ring. brim: paint of its thickness."""
    line = np.array(arc, float); d = np.diff(line, axis=0); way = np.r_[0, np.cumsum(np.linalg.norm(d, axis=1))]; way -= way[-1] / 2; n = unit(np.c_[-d[:, 1], d[:, 0]]); n = n * np.sign((n * ((line[:-1] + line[1:]) / 2 - line.mean(0))).sum())
    look = [n[0]] + [unit(p + q) if p @ q > .7 else q for p, q in zip(n, n[1:])] + [n[-1]]; look = np.array(look if not closed else [unit(n[0] + n[-1]), *look[1:-1], unit(n[0] + n[-1])]); g = np.random.default_rng(seed); u, v = V(*x), way
    if holes: u = np.linspace(x[0], x[1], max(1, round((x[1] - x[0]) / step_)) + 1); v = np.unique(np.round(np.concatenate([np.linspace(p, q, max(1, round((q - p) / step_)) + 1) for p, q in zip(way, way[1:])]), 4))
    U, W = (q.copy() for q in np.meshgrid(u, v, indexing='ij')); r, c = len(u) - 1, len(v) - 1; keep = np.ones((r, c), bool); parts = [(slice(i, r + i), slice(j, c + j)) for i, j in ((0, 0), (0, 1), (1, 1), (1, 0))]
    for hx, hw, rx, rw in holes:                                         # cells whose middle lies in it go, and the corners beside them come onto its ragged line
        ragged_ = lambda p, q: 1 + .26 * np.sin(3 * np.arctan2(q, p) + seed) + .16 * np.sin(5 * np.arctan2(q, p) + 2.3 * seed); p, q = ((sum(Z[s] for s in parts) / 4 - h) / k for Z, h, k in ((U, hx, rx), (W, hw, rw))); gone = np.hypot(p, q) < ragged_(p, q); keep &= ~gone; near = np.zeros(U.shape, int)
        for s in parts: near[s] += gone
        p, q = (U - hx) / rx, (W - hw) / rw; far = np.maximum(np.hypot(p, q), 1e-6); k = .5 * step_ / (far * min(rx, rw)); k = np.clip(ragged_(p, q) * g.uniform(.84, 1.16, far.shape) / far, 1 - k, 1 + k); edge = (near > 0) & (near < 4); inner_u, inner_w = edge.copy(), edge.copy(); inner_u[[0, -1]] = False; inner_w[:, [0, -1]] = False
        U, W = np.where(inner_u, np.clip(hx + p * k * rx, *x), U), np.where(inner_w, np.clip(hw + q * k * rw, way[0], way[-1]), W)
    held = np.zeros((r, c), bool); held[:, [0, -1]] = keep[:, [0, -1]]; held |= closed * keep
    while holes:                                                         # what no longer hangs together with its feet has come down
        more = held.copy(); more[1:] |= held[:-1]; more[:-1] |= held[1:]; more[:, 1:] |= held[:, :-1]; more[:, :-1] |= held[:, 1:]; more &= keep
        if (more == held).all(): break
        held = more
    keep = held if holes else keep
    on = lambda table: np.stack([np.interp(W, way, table[:, 0]), np.interp(W, way, table[:, 1])], -1); P = np.dstack([U, on(line)]).reshape(-1, 3); N = unit(np.dstack([U * 0, on(look)]).reshape(-1, 3)); I = P - N * thick; flat_ = np.stack([U, W], -1).reshape(-1, 2); num = np.arange(U.size).reshape(U.shape); A, B, C, D = (num[s][keep] for s in parts); tri = np.r_[np.c_[A, B, C], np.c_[A, C, D]]
    coat = b.painter(paint); M = [np.eye(4)] if at is None else at; rim_ = lambda q: np.minimum(q[:, 0] - x[0], x[1] - q[:, 0])
    def over(c): c.way = _way(c, line, way); coat(c)
    b.add([Sheet(P, N, flat_, tri, rim_)], over, M, fine=fine); b.add([Sheet(I, -N, flat_, tri, rim_)], inside if inside is not None else DARK * 1.6, M, fine=.3)
    full = np.pad(keep, 1); sides = [(num[i, j], num[i + 1, j], (i, j - (not full[i + 1, j + 1]))) for i in range(r) for j in range(c + 1) if full[i + 1, j] != full[i + 1, j + 1] and not (closed and j in (0, c))] + [(num[i, j], num[i, j + 1], (i - (not full[i + 1, j + 1]), j)) for i in range(r + 1) for j in range(c) if full[i, j + 1] != full[i + 1, j + 1]]
    at_, no, lie, tri, z = [], [], [], [], 0.
    for i, e, (k, l) in sides: away = unit((P[i] + P[e]) / 2 - sum(P[num[s][k, l]] for s in parts) / 4); long = np.linalg.norm(P[e] - P[i]); m = len(at_); at_ += [P[i], P[e], I[e], I[i]]; no += [away] * 4; row, o = z // 70 * (thick + .6), z % 70; z += long; lie += [(o, row), (o + long, row), (o + long, row + thick), (o, row + thick)]; tri += [(m, m + 1, m + 2), (m, m + 2, m + 3)]
    b.add([Sheet(np.array(at_), np.array(no), np.array(lie), np.array(tri))], brim if brim is not None else PALE * .6, M, fine=.5)
def _way(c, line, way):
    """How far round the line a point lies, from the middle of it"""
    a, d = line[:-1], np.diff(line, axis=0); q = np.stack([c.b, c.c], 1)[:, None] - a; t = np.clip((q * d).sum(-1) / (d * d).sum(-1), 0, 1); k = np.linalg.norm(q - t[..., None] * d, axis=-1).argmin(1); i = np.arange(len(k)); return way[k] + t[i, k] * (way[k + 1] - way[k])
def arched(half, high, n=12, fat=2.3, foot=0.):
    """The line of a vault for `vaulted`: half its width, its height; fat: 2 is an ellipse, more is fuller at the shoulders"""
    t = np.linspace(0, np.pi, n + 1); return [(half * np.sign(math.cos(a)) * abs(math.cos(a)) ** (2 / fat), foot + (high - foot) * math.sin(a) ** (2 / fat)) for a in t]
def scraps(b, spots, paint, size=(4, 7), seed=3, high=.3):
    """Torn pieces of its own sheet or wall that lie about on the ground: (x, y)"""
    g = np.random.default_rng(seed); places = [put((x, y, high + g.uniform(0, .5)), turned(('x', g.uniform(-9, 9)), ('y', g.uniform(-9, 9)), ('z', g.uniform(0, 360)))) for x, y in spots]; w, d = g.uniform(.8, 1.2, 2) * size; q = np.array([(-.5, -.5), (.1, -.44), (.5, -.52), (.46, .1), (.52, .5), (-.1, .42), (-.5, .5), (-.42, 0)]) * (w, d); n = len(q)
    b.share(solid([np.c_[q, np.full(n, z)] for z in (0, .28)], 0), paint, places, fine=.8)
def clipped(P, a, c):
    """What of the outline P lies where x @ a <= c"""
    out = []; s = P @ a - c
    for p, q, u, v in zip(P, np.roll(P, -1, 0), s, np.roll(s, -1)):
        if u <= 1e-6: out.append(p)
        if (u < -1e-6 and v > 1e-6) or (u > 1e-6 and v < -1e-6): out.append(p + (q - p) * u / (u - v))
    return np.array(out).reshape(-1, 2)
def lid(b, plan, low, planes, coat, cover, bites=(), pits=(), over=0., thick=.7, seed=1, ends=None, fine=.6, skip=(), tears=()):
    """What stands on walls that end level at the height `low`: a roof of one or more slopes and the walls below it. planes: (height at 0, 0; how much it rises with X; with Y), and at each place the lowest of them is the roof. over: how far it stands out. bites: (x, y, radius, ..), corners broken off; pits: (x, y, r), holes; tears: holes as outlines.
    coat: paint of the walls, cover: of the roof, where c.up is the way up its slope. ends: of the roof's thickness. skip: sides of the plan without a wall."""
    whole = flatly(plan); q = bitten(whole, bites, seed) if bites else whole; planes = [V(*p) for p in planes]; f = lambda p: min(k[0] + k[1:] @ p for k in planes); sheets = []
    for i, (a, e) in enumerate(zip(q, np.roll(q, -1, 0))):
        mid = (a + e) / 2; side = [j for j, (u, v) in enumerate(zip(whole, np.roll(whole, -1, 0))) if all(abs(unit(V(u[1] - v[1], v[0] - u[0])) @ (p - u)) < .02 for p in (a, mid, e))]
        if not side or side[0] in skip: continue
        t = sorted({0., 1.} | {float(u) for k in planes for m in planes if abs((k - m)[1:] @ (e - a)) > 1e-9 and 1e-3 < (u := -((k - m)[0] + (k - m)[1:] @ a) / ((k - m)[1:] @ (e - a))) < 1 - 1e-3}); d = unit(e - a); o = V(d[1], -d[0]) * .03; P = np.array([(*(a + o), low - .5), (*(e + o), low - .5)] + [(*(a + (e - a) * u + o), max(f(a + (e - a) * u), low)) for u in t[::-1]]); sh = tank.face(P, V(d[1], -d[0], 0)); far = sh.edge; sh.edge = lambda q, sh=sh, far=far, lo=sh.flat[0], up=unit(np.cross(V(*(sh.flat[1] - sh.flat[0]), 0), V(0, 0, 1.))[:2]): np.where(np.abs((q - lo) @ up) < 1.2, 9., far(q)); sheets.append(sh)
    sheets and b.add(sheets, coat, fine=fine); out = inset(np.c_[q, 0 * q[:, :1]], V(0, 0, 1), -over, False)[:, :2] if over else q; holes = [ragged(x, y, r, seed + 3 + i, 11) for i, (x, y, r) in enumerate(pits)] + [flatly(q) for q in tears]; skin = b.painter(cover)
    for k in planes:
        P = out
        for m in planes: P = clipped(P, (k - m)[1:], (m - k)[0]) if m is not k and len(P) else P
        if len(P) < 3: continue
        n = unit(V(-k[1], -k[2], 1)); x = unit(V(1, 0, k[1])); M = np.eye(4); M[:3, :3] = np.stack([x, np.cross(n, x), n], 1); M[:3, 3] = (0, 0, k[0]); lie = lambda p: np.array([(V(*u, k[0] + k[1:] @ u) - M[:3, 3]) @ M[:3, :2] for u in p]); mine = [h for h in holes if all(k[0] + k[1:] @ u <= f(u) + .3 for u in h)]
        top = panel(M, lie(P), [lie(h) for h in mine]); top.edge = lambda q, M=M, far=ways([out, *holes]): far((M[:3, :2] @ q.T).T[:, :2] + M[:2, 3]); b.add([top] + [rim(M, lie(h), thick, False) for h in mine], skin, fine=fine); b.add([rim(M, lie(P), thick)], ends if ends is not None else skin, fine=.5)
