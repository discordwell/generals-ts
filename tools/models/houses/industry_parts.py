# What the halls, works and tanks of the maps are made of, beside the toolbox (../buildings/kit.py): stone and brick fronts with piers and large windows, felt roofs, skylights, ducts, and how all of that falls down. First used by warehouse.py. Each takes the building `b` first.
#
#   Works       a building with four states: whole, damaged, ruin (the game's `_e`) and rubble (`_r`), and with a picture as large as it needs (size)
#   replaces    the names of the game's models one file stands for: day, night, snow, night in snow, each also fortified
#   rect        an outline from above: x from, to, y from, to
#   storeys     all windows of a side of a wall, `front` one row of them: openings at even distances in the side of a wall; near a fire they are burnt out
#   lights      a window of several lights between posts of stone, dusty by day, here and there lit by night; `grid_window`, one of many small panes in iron bars
#   piers       flat pillars before a wall
#   house       walls that break in steps of stones where they are bitten
#   army_band   a ledge in the colour of whoever holds the house
#   flight      stairs in one body
#   skylight, cowls, duct, downpipe, box_vent   what stands on and beside such roofs
#   plate       a piece of a roof that has come down, leaning
#   rubble      a heap of its own stones, `mound` its shape; `strewn` what has flown far out
#   slab        a piece of wall that still stands, leaning, its upper edge torn, its windows empty
#   stumps      what is left of a house: such pieces along its outline
# Paint: masonry (stone in courses), felt (a flat roof), sheet_metal; `burnt` what a fire leaves of any of them
# Snow lies on all of it as a closed sheet, and sand not at all: weather.py
from buildings import kit as toolbox, gla_parts as gla
from buildings.kit import *
from buildings.gla_parts import chances, cells, litter, ashes, torn_cast, scraps
from vehicles import kit as tank
from vehicles.kit import face, lathe
from houses import town
from houses.weather import weathered

toolbox.write = weathered(toolbox.write)
town.LEAST = 400.                                                        # square units of a wall or roof for which it is worth being cut up, so that a part of it comes from the picture of the town: with the 25 of town.py hit houses had up to a third more faces, and files a fifth heavier

# What looks up gets a quarter more light from the drawing than what stands upright: so roofs are painted darker than they seem.
STONE, OCHRE, FELT, COPING, TIN = rgb(150, 146, 142), rgb(178, 144, 94), rgb(89, 85, 84), rgb(112, 109, 110), rgb(104, 106, 108)
DUSTY, NIGHTLIGHT, BROWN_EARTH = rgb(158, 140, 124), rgb(255, 228, 142), rgb(122, 88, 60)
FORTS = [f'SNDBG{n}' for n in ('', 1, 2, 78, '_D', '_D1', '_D2', '_S', '_S1', '_S2', *(f'{k}{i:02}' for k in ('', '_D', '_S') for i in range(1, 30)))] + ['POLE', 'FLAGPOLE', 'BARRICADE', 'HOUSECOLOR'] + [f'HOUSECOLOR{i:02}' for i in range(1, 9)]          # what the game puts up when somebody holds a house: that stays its own
sunk = lambda b, f, low, high, pieces: gla.sunk(b, f, low, high, pieces, fine=.9)          # bends what is built already, in larger pieces than an army's ruin: a house of a map may weigh 250 KB
LETTER = {'whole': '', 'damaged': 'd', 'ruin': 'e', 'rubble': 'r'}
up_ = V(0, 0, 1.)
rect = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
EDGE_ = lambda q, w: rect(q[0] - w, q[1] + w, q[2] - w, q[3] + w)          # a rectangle (x from, to, y from, to), so much wider on all sides

def _cut(loops):
    """Ears off one outline to which each hole is joined by a cut. loops: the first against the clock, the holes with it. Out: triangles"""
    q = np.concatenate(loops); cross = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0]); first = np.cumsum([0] + [len(l) for l in loops]); rings = [list(range(a, b)) for a, b in zip(first, first[1:])]; ring, left = rings[0], sorted(rings[1:], key=lambda r: -q[r, 0].max())
    def within(r, i, v): p, u, n = (q[r[(i + k) % len(r)]] for k in (-1, 0, 1)); one, two = cross(u, n, v) > 0, cross(p, u, v) > 0; return one and two if cross(p, u, n) > 0 else one or two          # does the way to v begin on the inner side of this corner? At a corner that has been joined already only one of its copies is right
    while left:
        hole = left.pop(0); all_ = [ring, hole, *left]; a = np.array([x for r in all_ for x in r]); b = np.array([x for r in all_ for x in r[1:] + r[:1]])
        for k in np.argsort(np.linalg.norm(q[ring][:, None] - q[hole][None], axis=-1), axis=None):
            i, j = divmod(k, len(hole)); u, v = q[ring[i]], q[hole[j]]
            if within(ring, i, v) and within(hole, j, u) and not ((cross(u, v, q[a]) * cross(u, v, q[b]) < 0) & (cross(q[a], q[b], u) * cross(q[a], q[b], v) < 0) & (a != ring[i]) & (b != ring[i]) & (a != hole[j]) & (b != hole[j])).any(): break
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, at = [], 0
    while len(ring) > 3:
        for k in range(len(ring)):
            i = (at + k) % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1)); p = q[[x for x in ring if x not in (a, b, c)]]
            if cross(q[a], q[b], q[c]) > 0 and not ((cross(q[a], q[b], p) >= 0) & (cross(q[b], q[c], p) >= 0) & (cross(q[c], q[a], p) >= 0)).any(): break
        else: i = at % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1))
        tri.append((a, b, c)); ring.pop(i); at = i + 1
    return np.array(tri + [tuple(ring)])
_torn = [False]                                                          # while a torn wall is made: near a corner its upper line runs a little over its end
def triangles(outline, holes=()):
    """As the toolbox's, for a wall with rows of windows: there corners lie on one line and no ear comes off. So they are moved by a hair while it is cut up, and the areas are compared."""
    loops = [flatly(outline) * 1.] + [flatly(h) for h in holes]; loops[0][:, 0] = np.clip(loops[0][:, 0], *(sorted(loops[0][:2, 0]) if _torn[0] else (-1e9, 1e9))); loops = [q if (turning(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(loops)]; q = np.concatenate(loops); want = abs(turning(loops[0])) - sum(abs(turning(h)) for h in loops[1:]); cuts = np.cumsum([len(l) for l in loops])[:-1]; best = None
    for seed in range(6):
        tri = _cut(np.split(q + np.random.default_rng(seed).uniform(-1, 1, q.shape) * 1e-3, cuts)); u, v = q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]]; off = abs(np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]).sum() / 2 - want)
        if best is None or off < best[0]: best = off, tri
        if off < 1e-3 * want + .05: break
    else: best[0] > .01 * want and print('A FACE WITH HOLES IS NOT CUT UP RIGHT:', round(best[0], 2), 'of', round(want, 1))
    return q, best[1]
toolbox.triangles = triangles
def pack(b, top):
    """As the toolbox's, for a house with few large and many small pieces: each goes where the line of what lies there already is lowest, so less stays empty, and there is no least size at which it gives up."""
    N, P = tank.SIZE, tank.PAD; items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in b.pieces for sh in p.sheets]
    def fit(k):
        line, out = [(0, 0, N)], {}                                      # pieces of the upper line: from, how high, how long
        for long, short, i in sorted(((max(s), min(s), i) for i, (*_, s) in enumerate(items)), key=lambda r: (-r[1], -r[0])):
            w, h = math.ceil(long * k) + 2 * P, math.ceil(short * k) + 2 * P; best = None
            for j, (x, _, _) in enumerate(line):
                if x + w > N: break
                y, left, m = 0, w, j
                while left > 0: y = max(y, line[m][1]); left -= line[m][2]; m += 1
                if y + h <= N and (best is None or (y, x) < best[:2]): best = (y, x, j)
            if best is None: return None
            y, x, j = best; out[i] = x + P, y + P; new, left = [(x, y + h, w)], w
            while left > 0: a, e, l = line.pop(j); left -= l
            if left < 0: new.append((x + w, e, -left))
            line[j:j] = new
        return out
    lo, hi = 1., 60.
    for _ in range(13): m = (lo + hi) / 2; lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.1f} points a unit')
    for i, (p, sh, least, size) in enumerate(items): sh.spot = lambda q, o=V(*where[i]), least=least, k=lo * p.fine, lying=size[1] >= size[0]: o + (q - least)[:, ::-1 if lying else 1] * k
tank.pack = pack

toolbox.SOOT, toolbox.RUST = rgb(15, 14, 13), rgb(84, 62, 46)                 # of fires: as black as the original's, or a burnt house is only brown in the sun of a desert

BOARDED = {'cbindwhs01', 'cbindwhs02', 'cbsovbldg', 'cbsovrdio', 'cbvhanger1', 'cbwrfwhrs1'}          # when somebody holds these the game nails planks over their windows: they have two files more, `--state fortified` and `fortified-damaged`
WITHOUT_WEATHER = {'cbtoiltnk1', 'cbnukebunk2', 'cbbaikgrnd', 'cbdam'}          # the game has one model of these for day, night and snow
FORT = [False]
def replaces(name, state):
    """One file stands for the same house by day, by night, in snow and by night in snow, and whole and damaged also for the fortified one: then the game's sandbags and its flag stay (Works.keep)."""
    return ['_'.join(filter(None, (name, LETTER[state] + w + g))) for g in (('g',) if FORT[0] else ('', 'g') if state in ('whole', 'damaged') and name not in BOARDED | WITHOUT_WEATHER else ('',)) for w in (('', 'n', 's', 'sn') if name not in WITHOUT_WEATHER else ('',))]

# What goes of the game's beside all that is solid: walls, pipes and gratings with holes in their pictures are not, and in many a hit house that is all of it. By house: whole, damaged, ruin, rubble. `DB` is DAMAGE BITS. Wire and lamps stay.
HIDES = {
    'cbindwhs01': ('', 'DEBRIS01, CBINDWHS01_DN, CBINDWHS01_DSN', 'DEBRIS01, DEBRIS02, WAREHOUSE01', 'DEBRIS01, DEBRIS02, WAREHOUSE01'),
    'cbindwhs02': ('', 'DEBRIS01', 'DEBRIS01, DEBRIS02, DEFAULT', 'DEBRIS01, DEFAULT'),
    'cbh2oplnt': ('OBJECT01', 'OBJECT01, DEBRIS01, BOX01', 'DEBRIS01, LIGHTS, A_9-7_H2OPLANT0', 'DEBRIS01, A_9-7_H2OPLANT0'),
    'cbchemfact': ('GRATING', 'GRATING, OBJECT04, METAL, DB03, DB04, DB05, DB06, DB07, DB08, DB09', 'GRATING, BUILDING, ROOF, TOP, HOUSE S01, OBJECT04, OBJECT09, OBJECT16, DB03, DB04, DB05, DB06, DB07, DB08, DB09, DB010, DB012, DB17', 'OBJECT03, HOUSE 01, HOUSE 2, HOUSE2, ROOF, ROOF01, DB03, DB04, DB05, DB06, DB07, DB08, DB09, DB25, DB34, DB35, DB36, DB37, DB38'),
    'cbsovbldg': ('RAILS', 'DEBRIS01, RAILS, A RAILS', 'DEBRIS01, RAILS, ARAILS, ASOVIET BLDG, SOVIET BLDG', 'DEBRIS01, RAILS, SOVIET BLDG, OBJECT01, OBJECT02, OBJECT03'),
    'cbsovrdio': ('', 'DEBRIS01', 'DEBRIS01, SOVIETRADIO', 'DEBRIS01, SOVIETRADIO'),
    'cboilrfny': ('PIPES, OBJECT04', 'PIPES, DEBRIS01', 'BUILDING, DEBRIS01', 'BUILDING, DEBRIS01'),
    'cbgasfacl': ('TANK TOPS, OBJECT01, MESH01', 'OBJECT01, MESH01, DEBRIS01, DEBRIS03', 'OBJECT01, MESH01, DEBRIS01, GAS FACILITY', 'OBJECT01, MESH01, DEBRIS01, PIPES, GAS FACILITY'),
    'cbtoiltnk1': ('CBTOILTNK1', 'DEBRIS01, CBTOILTANK01', 'DEBRIS01, CBTOILTANK01', 'DEBRIS01, CBTOILTANK01 RU'),
    'cbvhanger1': ('', 'DB03', 'DB03', 'DB03, MESH01, BOX01, BOX02'),
    'cbnukebunk2': ('OUTTER RAILING, INNER RAILING', 'OUTTER RAILING, INNER RAILING, DEBRIS01', 'OUTTER RAILING, INNER RAILING, DEBRIS01', 'OUTTER RAILING, INNER RAILING, DEBRIS01'),
    'cbbaikgrnd': ('GRATING', 'GRATING, PLANE01', 'GRATING, PLANE10', 'OBJECT07, PLANE01'),
    'cbwrfwhrs1': ('', 'DB03', 'DB01, DB03, HOUSE1', 'DB01, DB03, ROOF, HOUSE, DEFAULT'),
    'cbdam': ('BOX07, CBDAM', 'BOX07, CBDAM', 'BONEFX_SPLASH02, BONEFX_SPLASH05, BONEFX_SPLASH06, WATERSPRAY03, BOX07, CBDAM', 'CBDAM_FRAG01, CBDAM_FRAG02, CBDAM_FRAG03, CBDAM_FRAG04, CBDAM01, CBDAM03, OBJECT09, OBJECT10, OBJECT11, OBJECT12, OBJECT13, OBJECT14, OBJECT15, SPRAY01, BOX01')}
def hides(name, state): return [q.replace('DB', 'DAMAGE BITS') if q.startswith('DB') else q for q in HIDES[name][list(LETTER).index(state)].split(', ') if q]

# Which program makes which house, and its states beside the four (make.py)
HOUSES = {name: f'{program} whole damaged ruin rubble' + ' fortified fortified-damaged' * (name in BOARDED) for name, program in dict(cbwrfwhrs1='wharf', cbindwhs01='warehouse', cbindwhs02='warehouse', cbh2oplnt='waterworks', cbchemfact='chemical', cbsovbldg='soviet', cbsovrdio='soviet', cboilrfny='refinery', cbgasfacl='gasworks', cbtoiltnk1='oiltank', cbvhanger1='garage', cbnukebunk2='bunker', cbbaikgrnd='spaceport', cbdam='dam').items()}
def kinds(**programs):
    """For KINDS of a program: f(state) for each of its houses, which also says for which of the game's models it stands and what of them goes"""
    def made(name, program):
        def make(state):
            base = {'fortified': 'whole', 'fortified-damaged': 'damaged'}.get(state, state); FORT[0] = base != state
            try: b = program(base); b.soot = []; b.without += hides(name, base); b.replaces = replaces(name, base); return b
            finally: FORT[0] = False
        return make
    return {name: made(name, program) for name, program in programs.items()}

class Works(Building):
    """size: points of its one picture, 512 or, above 100 units of length, 1,024. burns: (x, y, z, radius). keep: parts of the game's that stay when it is fortified; of a hit house not the plate of colour below its roof, or one would see that through the holes."""
    def __init__(b, coat, state, size=512, burns=(), hidden=(), keep=()): super().__init__(coat, state, hidden, 1, [q for q in keep if state == 'whole' or q not in ('HOUSECOLOR', 'HOUSECOLOR01')]); b.look['bright'] = {'whole': 1., 'damaged': 1.11, 'ruin': 1.08, 'rubble': 1.04}[state]; b.size, b.soot, b.ruin, b.down = size, [(x, y, z, r * {'damaged': 1.05, 'ruin': .88}.get(state, .8)) for x, y, z, r in burns], state == 'ruin', state == 'rubble'; b.fires = b.soot
    grime = 1.                                                           # how much of a hurt house is grimed beside its burns: 0 where no fire was
    def painter(b, paint):
        coat = super().painter(paint); much = {'damaged': .32, 'ruin': .46, 'rubble': .46}.get(b.state, 0) * b.grime; lain = {'damaged': .02, 'ruin': -.14, 'rubble': -.20}.get(b.state, .24)
        def skin(c): coat(c); held = getattr(c, 'holds', 0); c.lies += (lain * (1 - held) + .24 * held) * (step(.90, .97, c.N[:, 2]) if lain > 0 else step(.3, .6, c.N[:, 2])); much and burnt(c, b.fires, much)          # the toolbox's rule stops at .75 of snow in the open. Where it has burnt less has come down since, or black and white would be camouflage
        return skin
    def floor(b, plan, z, paint=None, holes=(), **k):
        """Under a roof with holes no snow lies, or each would be a white field"""
        coat = super().painter(paint if paint is not None else rgb(66, 58, 48)); super().floor(plan, z, (lambda c: (coat(c), np.subtract(c.lies, 1.3, out=c.lies))) if b.hurt and z > 1 else paint, holes, **k)
    def roof(b, plan, z, rim_=1.2, high=1.2, skirt=1., bites=(), holes=(), *a, **k):
        """Holes that would reach over the edge or into a bite are made smaller, or left out"""
        left = ways([plan]); good = []
        for h in map(flatly, holes):
            m = h.mean(0)
            for size in (1, .85, .7, .55):
                q = m + (h - m) * size; ok = left(q).min() > rim_ + .6 and all(np.linalg.norm(q - b_[:2], axis=1).min() > b_[2] * 1.08 + .6 for b_ in bites)
                if ok: good.append(q); break
        super().roof(plan, z, rim_, high, skirt, bites, good, *a, **k)
    def tube(b, path, r, paint=None, cols=5, **k):
        """A pipe that bends upright as well: the toolbox's turns its rings about the vertical, and where a pipe goes straight up they twist, so that it is as thin as a neck there"""
        p = np.array(path, float); d = unit(np.diff(p, axis=0)); level = d[np.abs(d[:, 2]) < .95]; side = V(-level[0][1], level[0][0], 0) if len(level) else None
        if side is None or len(level) == len(d) or np.abs(d @ side).max() > .02: return super().tube(path, r, paint, cols, **k)
        b.add(soft(tank.men.pipe(path, np.broadcast_to(r, len(path)), cols, up=tuple(unit(side)), close=(True, True)), True), paint, fine=k.pop('fine', .5), **k)
    def burnt(b, *p, k=1.): return any(np.linalg.norm(V(*p) - V(*q[:3])) < k * q[3] for q in b.soot)


# ---------------------------------------------------------------- paint
def upright(c): return step(.8, .4, np.abs(c.N[:, 2]))
def masonry(base=OCHRE, course=2.2, long=4.6, top=None, seed=3, dark=.10, gain=1.2, stain=.3, worn=0.):
    """Dressed stone in calm courses. gain: what stands upright sees half of the sky, so it is painted brighter. worn: how much of it is an old wall: dark with soot in broad fields that reach down from the eaves, and pale where somebody has mended it"""
    def paint(c):
        row = np.floor(c.s / course); q = c.t / long + .5 * (row % 2); c.lay(c.all, base, .9); blotch(c, 1.08, .91, .07, seed); c.col = c.col * (1 + .12 * (chances(seed, np.floor(q), row) - .5))[:, None]; joints(c, (course, c.s, 0), (long, c.t + long / 2 * (row % 2), 0), dark=dark, wide=.24)
        if top is not None: streaks(c, top, stain, base * .5, 8, seed)
        if worn: n = cloud(c.P * V(1, 1, .35), .075, seed + 11, 4); c.col = c.col * (1 - worn * .55 * step(.47, .66, n) - worn * .22 * step(.52, .62, cloud(c.P, .4, seed + 13, 3)))[:, None]; c.lay(worn * .5 * step(.60, .66, cloud(c.P * V(1, 1, 1.6), .17, seed + 12, 3)), mix(base, V(.66, .62, .55), .45) * 1.12)
        c.col = c.col * (1 + (gain - 1) * upright(c))[:, None]
    return paint
def felt(base=FELT, seed=5, strip=8.5, along='x', stain=.2, gain=1.2, bare_=0., worn=0., sooty=1.):
    """A flat roof of tarred felt under dust: faint seams, large soft fields, paler where water has dried, black with soot along its edge, where it stands. In winter snow lies on it from edge to edge, thinner than on the coping, which so stays its white edge; bare_: so much less of it. worn: how blotched it is, black and pale, an old roof. sooty: how black and how wide its rim is"""
    def paint(c):
        q = c.y if along == 'x' else c.x; c.lay(c.all, base, .95); blotch(c, 1.13, .84, .045, seed); blotch(c, 1.07, .93, .3, seed + 1); c.col = c.col * (1 + .05 * (chances(seed, np.floor(q / strip), q * 0) - .5))[:, None]; joints(c, (strip, q, 0), dark=.10, wide=.22)
        if worn: n = .4 * cloud(c.P, .07, seed + 15, 4) + .6 * cloud(c.P * V(1, 1.7, 1), .36, seed + 16, 4); c.col = c.col * (1 - worn * .55 * step(.52, .36, n) + worn * .5 * step(.50, .68, n))[:, None]
        n = cloud(c.P, .09, seed + 3, 3); c.lay(stain * step(.56, .70, n), base * .62); c.lay(.5 * stain * band(.52, .56, n, .012), base * 1.15); wide = (3.2 + 4.5 * cloud(c.P, .16, seed + 7, 2)) * sooty; c.lay(min(.58 * sooty, .9) * step(wide, .4, c.edge), base * .38)
        c.lies -= .10 + bare_ + .18 * (cloud(c.P, .05, seed + 5, 2) - .5); c.col = c.col * (1 + (gain - 1) * upright(c))[:, None]
    return paint
def sheet_metal(base=TIN, rust=.35, seed=4, gain=1.15, seams=None):
    def paint(c): metal(base, seed, 0)(c); n = cloud(c.P, .22, seed + 5, 3); c.lay(rust * step(.52, .72, n), RUST * 1.15); seams and joints(c, (seams, c.s if seams > 0 else c.t, 0), dark=.2, wide=.16); c.col = c.col * (1 + (gain - 1) * upright(c))[:, None]
    return paint


_LIES = np.linspace(.1, .6, 60); _SHOWN = step(0, .6, .874 * step(0, .5, _LIES) - .16) * (.6 + .4 * step(.2, .5, _LIES))
def thin(left):
    """How much has to lie (the red of the second picture) so that the drawing shows `left` of closed snow, 0 to 1: it is white from .5 on and gone at .1 (`covered`, rust/draw/src/enhance_lain.rs), and only between them grey"""
    return np.where(left > .02, np.interp(left, _SHOWN, _LIES), 0)
WIND = math.radians(24)                                                  # all burns of a house run out to this side, in streaks
def burnt(c, fires, much, seed=7):
    """What a fire leaves. Upright: black tongues that rise from where it was, frayed, and grime in long runs over all of the wall, `much` of it. Level: soot that is black only in its heart, pales over a long way and is drawn out to one side, and broad grey veils over the rest. On a roof in winter the snow thins with it from white over grey to none: cut off at once it was a black patch on white, a cow's hide. c.holds: what keeps its snow beside the burns, as pipes do"""
    up = upright(c); tall = c.P * V(1, 1, .22); wave, run, fine = cloud(tall, .13, seed, 3), cloud(tall, .62, seed + 3, 3), cloud(c.P, .8, seed + 6, 2); rough = 1.1 * (wave - .5) + 1.3 * (run - .5) + .8 * (fine - .5); calm = (1 - .8 * getattr(c, 'heap', 0)) * (1 - .75 * getattr(c, 'holds', 0)); much = much * calm
    along_, over = c.x * math.cos(WIND) + c.y * math.sin(WIND), c.y * math.cos(WIND) - c.x * math.sin(WIND); drawn = cloud(np.c_[along_ * .06, over * .16, c.z * .05], 1., seed + 14, 3) - .5; hair = cloud(np.c_[along_ * .22, over * .62, c.z * .05], 1., seed + 15, 3) - .5; soft = cloud(c.P, .10, seed + 9, 3) - .5
    wall = much * step(.34, .74, .55 * wave + .45 * run + .12 * much); veil = np.clip(much / .4, 0, 1.2) * step(-.10, .22, .6 * soft + .9 * drawn + .25 * hair); heat = np.zeros(len(c.x))
    for i, (x, y, z, r) in enumerate(fires):
        dx, dy, dz = c.x - x, c.y - y, c.z - z; u, v = dx * math.cos(WIND) + dy * math.sin(WIND), dy * math.cos(WIND) - dx * math.sin(WIND); q = np.where(up > .5, np.hypot(np.hypot(dx, dy) / .66, dz / np.where(dz > 0, 1.2, .55)), np.hypot(np.hypot(u / np.where(u > 0, 1.35, .95), v / .88), dz / .8)) / r; on = np.nonzero(q < 2)[0]
        if not len(on): continue
        wall[on] = np.maximum(wall[on], np.clip(1.10 - .90 * q[on] + .55 * rough[on], 0, 1) * step(1.9, 1.1, q[on])); heat[on] = np.maximum(heat[on], np.clip(1.02 - .74 * q[on] + (.7 * drawn[on] + .9 * hair[on]) * step(.1, .7, q[on]) + .5 * soft[on], 0, 1) * step(1.9, 1.1, q[on]))
    level = step(.3, .7, np.abs(c.N[:, 2])); film, core = step(.02, .74, wall) * (1 - level) + np.maximum(step(.02, .80, heat), .42 * veil) * level, .74 * step(.46, 1.05, wall - .04) * (1 - level) + .90 * step(.54, 1.02, heat) * level; c.col = c.col * (1 - film[:, None] * V(.60, .63, .65)); c.lay(core, toolbox.SOOT * (.8 + .8 * fine)[:, None])
    chip = step(.57, .69, cloud(c.P, .55, seed + 12, 3)) * step(.12, .4, wall) * (1 - core) * up; c.col = c.col * (1 + .32 * chip)[:, None]          # plaster that the heat has thrown off
    left = 1 - np.maximum(.97 * step(.04, .86, heat), .5 * veil); c.lies = np.where(level > .5, np.where(left < .97, np.minimum(c.lies, thin(left) - .75), c.lies), c.lies - .7 * film - .3 * core)          # .75 is what the toolbox lays on all that is level and open
    c.team = c.team * (1 - .7 * core); c.glow = c.glow * (1 - step(.3, .6, np.maximum(wall * (1 - level), heat * level)))[:, None]; c.bare = np.maximum(c.bare, .7 * film)


# ---------------------------------------------------------------- windows
@functools.cache
def _lights(wide, high, cols, rows, lit, out, post, stone, glass_, seed, tones, lamp):
    stone, glass_ = V(*stone), V(*glass_)
    def fill(c, u, v):
        i, j = np.clip(np.floor(u / wide * cols), 0, cols - 1), np.clip(np.floor(v / high * rows), 0, rows - 1); k = np.round(u / wide * cols); m = step(post / 2 + .15, post / 2 - .1, np.abs(u - k * wide / cols)) * (k > 0) * (k < cols)
        r = np.round(v / high * rows); bar = step(.34, .16, np.abs(v - r * high / rows)) * (r > 0) * (r < rows); who = chances(seed, i, j); up = v / high; sky = step(.1, 1.1, up + .25 * who)
        c.lay(c.all, (glass_ * 1. if not tones else np.array(tones)[np.minimum(chances(seed + 21, i * 3 + 1, j * 5 + 2) * len(tones), len(tones) - 1).astype(int)]) if not out else DARK * .75, .55); c.col = c.col * ((.74 + .34 * who + .22 * sky) if not out else 1 + .5 * sky)[:, None]
        if out: c.lay((who > .55) * step(.5, .35, np.abs(u - (i + .5) * wide / cols) * .8 + np.abs(v - (j + .2) * high / rows) * .35), glass_ * .7)
        c.col = c.col * (1 - .30 * step(1.1, .2, high - v))[:, None]; c.lay(bar, glass_ * .5); c.lay(m, stone); c.lies -= 1
        for a, e in lit: c.glow = c.glow + ((i == a) * (j == e) * (1 - m) * (1 - .35 * bar) * (.86 + .14 * sky))[:, None] * V(*lamp)
    return fill
def lights(wide, high, cols=3, rows=1, lit=(), out=False, post=1.3, stone=OCHRE * .78, glass_=DUSTY, seed=2, tones=(), lamp=NIGHTLIGHT):
    """tones: colours that its panes have by chance, in place of glass_; lamp: that of the light behind them"""
    return _lights(round(wide, 2), round(high, 2), cols, rows, tuple(lit), out, post, tuple(stone), tuple(glass_), seed, tuple(map(tuple, tones)), tuple(lamp))
@functools.cache
def _rowed(wide, high, seed, pale, lit, out, brick, frame, tones, lamp, share):
    brick, frame, tones = V(*brick), V(*frame), np.array(tones); g = np.random.default_rng([seed, pale]); pick, far_ = g.integers(len(tones), size=4), g.uniform(.82, 1.14, 4); blind = g.permutation(4)[:1 + seed % 2]; white = np.array([rgb(246, 243, 240), rgb(226, 226, 230), rgb(250, 242, 232), rgb(206, 210, 212)]) * 1.18
    def fill(c, u, v):
        w, h = wide * share / 2, high / 2 - .1; a, e = u - wide / 2, v - high / 2; d = np.maximum(np.abs(a) - w, np.abs(e) - h); inside = step(.05, -.12, d + .34); k = ((a > 0) * 1 + (e > h * .1) * 2).astype(int); bar = np.minimum(np.abs(a), np.abs(e - h * .1)); bar = np.maximum(step(.36, .16, bar), .8 * step(-.75, -.42, d)); up = e / h; slope = .5 + .5 * np.clip(.6 * a / w - .8 * up, -1, 1); who = cloud(np.c_[u, v, u * 0 + seed], .5, 3, 2)
        tone = tones[pick[k]]; clear = {0: .08, 1: .40, 2: .97}[pale] * (.68 + .32 * slope) * (1 - .6 * (pale == 2) * np.isin(k, blind)) * (.7 + .6 * who); tone = mix(tone, white[(pick[k] + seed) % 4], np.clip(clear, 0, 1)) * far_[k][:, None]          # its lower corner mirrors the sky
        c.lay(c.all, brick * (.9 + .2 * chances(seed + 2, np.floor(u / 3.2 + .5 * (np.floor(v / 1.5) % 2)), np.floor(v / 1.5)))[:, None], .9); c.col = c.col * (1 - .22 * step(1.1, .1, d) * (d > 0))[:, None]; c.lay(step(.05, -.1, d), frame * (.9 if not out else .5)); c.lay(inside, tone if not out else tone * .25); c.col = c.col * (1 - .42 * inside * step(h - 1.5, h, e))[:, None]; c.lay(inside * bar, mix(DARK, brick, .35) * (1 if not out else .5)); c.lies -= 1
        if lit: some = (k % 2 == seed % 2) if lit < 0 else c.all; soft = .78 + .30 * who + .14 * slope; c.glow = c.glow + (inside * (1 - .62 * bar) * soft * (.2 + .8 * some) * abs(lit))[:, None] * V(*lamp) * V(1, 1 - .05 * (abs(lit) < .6), 1 - .25 * (abs(lit) < .6))
    return fill
def rowed(b, plan, side, n, floors, margin=1.5, night=.34, seed=0, skip=lambda i, j: False, brick=OCHRE, frame=STONE, tones=(DUSTY,), lamp=NIGHTLIGHT, share=.8, mirror=lambda s, j: 0, top=99.):
    """A side full of windows with four panes each, n a storey. They lie before the wall, which has no holes: 200 windows are 400 triangles, and no light edge runs round them. mirror(how far along, 0 to 1, storey): 0 to 2, how much of the pale sky stands in them. night: how many of them burn, in loose groups, some dim, some only on one side, few near the ground. Say b.bites before: where the wall is gone there are none. It gives back no openings"""
    long = side_of(plan, side); wide = round((long - 2 * margin) / n, 2); places = {}; p = flatly(plan); a, d = p[side], unit(p[(side + 1) % len(p)] - p[side]); chance_ = lambda i, j, k: float(np.random.default_rng([i, j, k, seed, side]).uniform())
    for j, (low, high) in enumerate(floors):
        for i, at in enumerate(spread(long, n, margin)):
            edge = [a + d * (at + wide * t) for t in np.linspace(-.5, .5, 3)]
            if skip(i, j) or any(h + (top - h) * step(.3, 1., math.hypot(*(q - (x, y))) / (r * 1.2)) < high + 1 for x, y, r, h in getattr(b, 'bites', ()) for q in edge if h < high): continue
            gone = b.burnt(*(a + d * at), (low + high) / 2, k=.9); k = int(np.random.default_rng([i, j, seed, side]).integers(5)); group = float(cloud(np.array([[i * .62, j * .80, seed * 3.7 + side * 1.9]]), 1., 9, 1)[0]); share_ = night * (1.7 if group > .5 else .5) * (.5 if low < 6 else 1); who = chance_(i, j, 31); on = 0 if gone or chance_(i, j, 3) > share_ else 1. if who > .52 else .66 if who > .30 else .34 if who > .14 else -.9; nailed = FORT[0] and not gone and (i * 7 + j * 3 + side * 5) % 4
            places.setdefault((round(high - low, 2), k, int(np.clip(round(mirror((i + .5) / n, j) + 1.1 * (chance_(i, j, 17) - .5)), 0, 2)), on, gone, bool(nailed)), []).append(wall_at(plan, side, at, low, .22) @ np.array([(0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1.)]))
    for (high, k, pale, on, gone, nailed), M in places.items():
        fill = _nailed(wide, high, 1, k, tuple(brick), share) if nailed else _rowed(wide, high, k, pale, on, gone, tuple(brick), tuple(frame), tuple(map(tuple, tones)), tuple(lamp), share)
        b.share([panel(np.eye(4), [(-wide / 2, 0), (wide / 2, 0), (wide / 2, high), (-wide / 2, high)])], lambda c, fill=fill: (fill(c, c.a + wide / 2, c.b), c.edge.fill(9.)), M, fine=1.5)
    return []
@functools.cache
def _nailed(wide, high, n, k, brick, share):
    one = planks_over(wide / n * share, high, k); brick = V(*brick)
    def fill(c, u, v): p = wide / n; w = p * share; i = np.floor(u / p); q = u - i * p - (p - w) / 2; one(c, q, v); c.lay((q < 0) | (q > w), brick)
    return fill
def planks_over(wide, high, seed): return _planks(round(wide, 2), round(high, 2), seed % 4)
@functools.cache
def _planks(wide, high, seed):
    """A window nailed up with boards, no two alike, dark between them"""
    g = np.random.default_rng(seed + 5); n = max(3, round(high / 1.9)); rows = [((k + .5) * high / n + g.uniform(-.1, .1) * high / n, g.uniform(-.10, .10), high / n * g.uniform(.41, .50), g.uniform(.72, 1.15), g.uniform() < .14) for k in range(n)]
    def fill(c, u, v):
        c.lay(c.all, DARK * .8, .9)
        for mid, lean, half, tone, gone in rows: d = np.abs(v - mid - lean * (u - wide / 2)); on = step(half + .08, half - .08, d) * (not gone); c.lay(on, rgb(196, 138, 80) * tone); c.col = c.col * (1 - .28 * on * step(half - .35, half, d))[:, None]
        c.lies -= 1
    return fill
def front(b, plan, side, places, wide, low, high, cols=3, rows=1, lit=lambda i: (), deep=.55, arch=0., hollow=False, frame=0., **k):
    """One row of windows in a side of `plan`, their middles at `places` along it. lit(i): which of its lights, (column, row), burn at night. Near a fire they are burnt out. hollow: one looks through them."""
    p = flatly(plan); a, d = p[side], unit(p[(side + 1) % len(p)] - p[side]); out = []
    for i, q in enumerate(places):
        gone = b.burnt(*(a + d * q), (low + high) / 2, k=.95)
        if FORT[0] and not gone and (i * 7 + int(low) * 3 + side * 5) % 4: out.append(opening(side, q, wide, low, high, arch, .18, planks_over(wide, high - low, i * 3 + side + int(low)), frame)); continue
        out.append(opening(side, q, wide, low, high, arch, None if hollow else deep, lights(wide, high - low, cols, rows, () if gone else lit(i), gone, **k), frame))
    return out
def grid_window(wide, high, cols, rows, colour=rgb(66, 84, 84), bar=rgb(96, 92, 82), lit=(), out=False, thick=.3): return _small(round(wide, 2), round(high, 2), cols, rows, tuple(colour), tuple(bar), tuple(lit), out, thick)
@functools.cache
def _small(wide, high, cols, rows, colour, bar, lit, out, thick):
    """Many small panes in iron bars, some of them blind"""
    colour, bar = V(*colour), V(*bar)
    def fill(c, u, v):
        a, e = u / wide * cols, v / high * rows; i, j = np.clip(np.floor(a), 0, cols - 1), np.clip(np.floor(e), 0, rows - 1); d = np.minimum(np.abs(a - np.round(a)) * wide / cols, np.abs(e - np.round(e)) * high / rows); m = step(thick, thick * .4, d); who = chances(3, i, j)
        c.lay(c.all, colour if not out else DARK * .8, .5); c.col = c.col * (.8 + (.5 if not out else .2) * who + .2 * v / high)[:, None]; c.lay((who > .8) * (.0 if out else .6), colour * 1.7 + .08); c.lay(m, bar); c.lies -= 1
        for p, q in lit: c.glow = c.glow + ((i == p) * (j == q) * (1 - .6 * m))[:, None] * NIGHTLIGHT
    return fill


# ---------------------------------------------------------------- walls
def wall_at(plan, side, at, z=0., off=0.):
    """A place on the side of an outline, `at` along it: X looks out of the wall, Y along it, Z up."""
    p = flatly(plan); a = p[side]; d = unit(p[(side + 1) % len(p)] - a); o = V(d[1], -d[0]); return put((*(a + d * at + o * off), z), np.stack([V(*o, 0), V(*d, 0), up_], 1))
def strip(wide, deep, z0, z1, e=.3, top=True):
    """A flat pillar, its face, both flanks and the cut edges between them: 10 triangles, and 2 for its top"""
    w = wide / 2; line = [(0, -w, 0, -1), (deep - e, -w, 0, -1), (deep, -w + e, 1, 0), (deep, w - e, 1, 0), (deep - e, w, 0, 1), (0, w, 0, 1)]; at = np.array([[(x, y, z) for x, y, *_ in line] for z in (z0, z1)]); no = np.array([[(a, b, 0) for *_, a, b in line]] * 2, float)
    return [grid(at, no, ((), (1, 3)))] + ([face(np.array([(0, -w, z1), (deep, -w, z1), (deep, w, z1), (0, w, z1)]), up_)] if top else [])
def spread(long, n, margin=2.): return [margin + (long - 2 * margin) * (i + .5) / n for i in range(n)]
def side_of(plan, side): p = flatly(plan); return float(np.linalg.norm(p[(side + 1) % len(p)] - p[side]))
def storeys(b, plan, side, n, floors, share=.8, margin=2., lit=7, seed=0, skip=lambda i, j: False, hollow=False, **k):
    """All windows of a side: n bays, floors [(from, to), ..]. share: how much of a bay the window takes. lit: one window in so many is wholly lit at night, and one partly; 0: none"""
    long = side_of(plan, side); wide = (long - 2 * margin) / n * share; out = []; cols = k.get('cols', 3)
    def burn(j):
        def one(i): who = (((i + 3) * 7919 ^ (j + 5) * 104729 ^ (seed + 7) * 1299709 ^ (side + 2) * 15485863) >> 3) % 101 / 101; rows = range(k.get('rows', 1)); return () if not lit or who > 1.5 / lit else tuple((c, r) for c in range(cols) for r in rows) if who < 1 / lit else tuple((0, r) for r in rows)
        return one
    for j, (low, high) in enumerate(floors): out += front(b, plan, side, [q for i, q in enumerate(spread(long, n, margin)) if not skip(i, j)], round(wide, 2), low, high, lit=burn(j), hollow=hollow, **k)
    return out
def piers(b, plan, side, places, wide, deep, z, paint=None, top=True, **k):
    """Flat pillars before a wall, from z[0] to z[1]. Where a bite has taken the wall they are gone as well (b.bites)."""
    at = [wall_at(plan, side, q) for q in places]; at = [M for M in at if not any(math.hypot(M[0, 3] - x, M[1, 3] - y) < r * 1.05 + 1 for x, y, r, h in getattr(b, 'bites', ()) if h < z[1] - 3)]
    if at: b.share(strip(wide, deep, *z, top=top), paint, at, **k)
def breaks(course=2.2, long=4.6, colour=STONE):
    """How walls of `house` break: in stones so high and so long, and of this colour inside. They tear in small pieces, whatever the stone: whole ones were the teeth of a toy castle"""
    gla.COURSE, gla.LONG_ = min(course, 1.4), min(long, 2.7)
    def core(c, t, z, seed=5): row = np.floor(z / course); q = t / long + .5 * (row % 2); return mix(colour * .82, colour * 1.12, chances(seed, np.floor(q), row)) * (1 - .3 * np.exp(-(np.abs(z / course - np.round(z / course)) * course / .25) ** 2))[:, None]
    gla.brickwork = core
def army_band(b, plan, z, high=1.7, deep=2., bites=(), part='HOUSECOLOR01'):
    """The colour of whoever holds the house: a ledge round it, `deep` wide and `high` thick, whose upper side lies at z. It is the game's part, which has the colour; where the wall is broken down it is gone"""
    p = flatly(plan); out = inset(np.c_[p, 0 * p[:, :1]], up_, -deep, False)[:, :2]; sheets = []; b.on(part)
    def paint(c): army(c); c.col = c.col * 1.22; c.lies -= .6
    for i in range(len(p)):
        a, e, s, t = p[i], p[(i + 1) % len(p)], out[i], out[(i + 1) % len(p)]; long = np.linalg.norm(e - a); w = (e - a) / long; o = V(w[1], -w[0]); far = lambda q: float(np.linalg.norm(a + w * np.clip((V(*q[:2]) - a) @ w, 0, long) - q[:2])); cuts = sorted((max((V(*q[:2]) - a) @ w - math.sqrt((q[2] * 1.05) ** 2 - far(q) ** 2), 0) / long, min((V(*q[:2]) - a) @ w + math.sqrt((q[2] * 1.05) ** 2 - far(q) ** 2), long) / long) for q in bites if far(q) < q[2] and q[3] < z); at = [0, *[x for c_ in cuts for x in c_], 1]
        for u, v in zip(at[::2], at[1::2]):
            if (v - u) * long > 1: q = [a + (e - a) * u, a + (e - a) * v, s + (t - s) * v, s + (t - s) * u]; sheets += [face(np.array([(*x, z) for x in q[::-1]]), up_), face(np.array([(*q[3], z - high), (*q[2], z - high), (*q[2], z), (*q[3], z)]), V(*o, 0))]
    b.add(sheets, paint); b.on('body')
def flight(b, a, e, wide, n=8, paint=None, wide2=None):
    """Stairs from the lower edge a up to e, as one body: 4 triangles a step. wide2: how wide they are below"""
    a, e = V(*a), V(*e); M = along((*a[:2], 0), (*e[:2], 0)); long = np.linalg.norm((e - a)[:2]); r = (e[2] - a[2]) / n; w = lambda x: (wide + ((wide2 or wide) - wide) * (1 - x / long)) / 2; q = lambda *p: np.array(p, float); out = []
    for i in range(n): x, x1, z = long * i / n, long * (i + 1) / n, a[2] + r * (i + 1); out += [face(q((x, -w(x), z), (x1, -w(x1), z), (x1, w(x1), z), (x, w(x), z)), up_), face(q((x, -w(x), z - r), (x, -w(x), z), (x, w(x), z), (x, w(x), z - r)), V(-1., 0, 0))]
    for s in (-1, 1): line = [p for i in range(n) for p in ((long * i / n, a[2] + r * i), (long * i / n, a[2] + r * (i + 1)))] + [(long, e[2]), (long, a[2] - 2), (0, a[2] - 2)]; out.append(face(q(*[(x, s * w(x), z) for x, z in line][::-s]), V(0, float(s), 0)))
    coat = b.painter(paint); b.add(out, lambda c: (coat(c), np.multiply(c.col, (1 + .35 * upright(c))[:, None], out=c.col)), M)          # the fronts of steps stand in the shade of the next one and would be black bars
def _as_it_was(paint, now, c): gla.COURSE, gla.LONG_, gla.brickwork = now; paint(c)          # a house is painted when others have been built: the stones of its breaks are still its own
def house(b, plan, z, thick=1.2, openings=(), bites=(), paint=None, inside=None, bare=2.2, fine=.85, **k):
    """Walls round an outline. bites: (x, y, radius, height) where they are broken down to that height, in steps of stones (`breaks`)."""
    now = gla.COURSE, gla.LONG_, gla.brickwork; _torn[0] = True; g = np.random.default_rng(int(z[1] * 7) + len(bites)); bites = [q for q in bites if q[3] < z[1]]; bites = bites + [(x + r * .8 * math.cos(a), y + r * .8 * math.sin(a), r * g.uniform(.26, .5), h + (z[1] - h) * g.uniform(-.2, .55)) for x, y, r, h in bites for a in g.uniform(0, 2 * np.pi, 3)]
    gla.clay_walls(b, plan, z, thick, openings, bites, paint=paint, inside=inside, bare=bare, **k); b.pieces[-2].fine, b.pieces[-1].fine = fine, .4; _torn[0] = False
    for p in b.pieces[-2:]: p.paint = functools.partial(_as_it_was, p.paint, now)


# ---------------------------------------------------------------- roofs and what stands on them
def skylight(b, places, wide, long, high, panes=5, curb=1., out=False, frame=rgb(112, 92, 80), glass_=rgb(38, 56, 66)):
    """A ridge of glass over its curb, the ridge along Y of each place."""
    w, l, p = wide / 2, long / 2, long / panes
    def skin(c):
        on = c.LN[:, 2] > .25; d = np.minimum(np.abs((c.b + l) / p - np.round((c.b + l) / p)) * p, np.minimum(np.abs(c.c - curb - high * .5) * 1.3, 9)); rim = np.minimum(l - np.abs(c.b), np.minimum(c.c - curb, curb + high - c.c) * 1.4); m = on * step(.18, .42, d) * step(.35, .6, rim); who = chances(4, np.floor((c.b + l) / p), np.sign(c.a) * 2 + (c.c > curb + high / 2)); gone = out * (who > .42)
        c.lay(c.all, frame, .7); blotch(c, 1.1, .85, .3, 4); c.lay(m, glass_, .7); c.col = c.col * (1 + m * (.5 * who - .2 + .22 * step(curb, curb + high, c.c)))[:, None]; c.lay(m * gone, DARK * .7); c.lies -= .55 * m
    b.share(solid([np.array([(-w, y, curb), (w, y, curb), (0, y, curb + high)]) for y in (-l, l)], .2), skin, places)
    b.share(solid([[(x, y, z) for x, y in rect(-w - .5, w + .5, -l - .5, l + .5)] for z in (-.5, curb)], .2), COPING * .86, places)
def cowls(b, places, r=.9, high=4.5, paint=None, cols=8):
    """Short pipes with a hood"""
    b.share(lathe([(-.8, r), (high - 1.1, r), (high - 1.1, r * 1.6), (high - .3, r * 1.6), (high, r * .7), (high, 0)], cols, .15), paint if paint is not None else sheet_metal(TIN * .8), [put(p, UP) for p in places], fine=.7)
def duct(b, path, wide, deep, side, paint=None, flange=True):
    """A square pipe of sheet along a path; side: the level way across it."""
    p = np.array(path, float); s = unit(V(*side)); d = unit(np.diff(p, axis=0)); t = unit(np.r_[d[:1], d[:-1] + d[1:], d[-1:]]); rings = []
    for q, m, e in zip(p, t, np.r_[d[:1], d]): n = np.cross(s, m); k = 1 / max(m @ e, .5); rings.append([q + s * a * wide / 2 + n * o * deep / 2 * k for a, o in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    b.add(solid(rings, .2), paint if paint is not None else sheet_metal(seams=3.1))
def box_vent(b, at, size=(5, 4, 3.5), turn=0, paint=None, lid=True):
    """An air box with slats on two sides and a hood"""
    x, y, h = V(*size) / (2, 2, 1); coat = b.painter(paint if paint is not None else sheet_metal())
    def skin(c): coat(c); side = np.abs(c.LN[:, 0]) > .6; c.lay(side * step(.25, .5, np.minimum(y - np.abs(c.b), h / 2 - np.abs(c.c))) * (.3 + .6 * ridges(c.c, 1.05)), DARK)
    M = put(at, turned(('z', turn))); b.box((-x, x), (-y, y), (-.5, h), skin, at=[M], w=.2)
    if lid: b.box((-x - .35, x + .35), (-y - .35, y + .35), (h, h + .45), coat, at=[M], w=.15)
def air_box(b, at, size=(9, 9, 8.4), paint=None, turn=0):
    """A large air machine: a box with slats all round, a dark fan under its rim"""
    x, y, h = V(*size) / (2, 2, 1); coat = paint if paint is not None else sheet_metal(rgb(92, 100, 92), .3)
    def skin(c):
        coat(c); side = np.abs(c.LN[:, 2]) < .5; e = np.minimum(np.where(np.abs(c.LN[:, 0]) > .5, y - np.abs(c.b), x - np.abs(c.a)), np.minimum(c.c + h / 2, h / 2 - c.c)); c.lay(side * step(1., 1.3, e) * (.25 + .6 * ridges(c.c, 1.5)), DARK); q = np.hypot(c.a, c.b); r = min(x, y); top = c.LN[:, 2] > .6
        c.lay(top * step(r * .72, r * .66, q), DARK * .9); c.lay(top * step(r * .66, r * .6, q) * (np.sin(np.arctan2(c.b, c.a) * 5) > .2), IRON * .9); c.lay(top * step(r * .2, r * .16, q), IRON * 1.1); c.lies -= top * step(r * .76, r * .7, q)
    b.box((-x, x), (-y, y), (-.4, h), skin, at=[put(at, turned(('z', turn)))], w=.3)
def hood(b, places, size=(7, 6.6, 4.4), paint=None):
    """A box whose lid slopes to all sides, over a shaft"""
    x, y, h = V(*size) / (2, 2, 1); r = lambda k, z: [(a * k, e * k, z) for a, e in rect(-x, x, -y, y)]; b.share(solid([r(.94, -.4), r(.94, h * .5)], .15) + solid([r(1, h * .45), r(1, h * .58), r(.12, h)], .15), paint if paint is not None else sheet_metal(TIN * 1.15, .2), places)
def downpipe(b, x, y, z0, z1, r=.8, paint=None, out=(0, -1)):
    """A rain pipe with its box above and clamps"""
    coat = paint if paint is not None else sheet_metal(TIN * .7); b.tube([(x, y, z0), (x, y, z1)], r, coat, 7, fine=.6); b.box((x - r * 1.8, x + r * 1.8), (y - r * 1.8, y + r * 1.8), (z1 - 2.6, z1), coat, w=.25); b.share(lathe([(-.35, r * 1.35), (.35, r * 1.35)], 7, .1), coat, [put((x, y, z), UP) for z in np.linspace(z0 + 5, z1 - 9, 3)], fine=.5)


# ---------------------------------------------------------------- how it falls down
def plate(b, plan, M, thick=1., paint=None, holes=(), bites=(), under=None, seed=3):
    """A piece of a roof or a floor that has come down and leans: plan round 0, M where it lies."""
    q = bitten(plan, bites, seed) if bites else flatly(plan); b.add([panel(np.eye(4), q, holes)], paint, M); b.add([rim(np.eye(4), q, thick)] + [rim(np.eye(4), h, thick, False) for h in holes] + [panel(put((0, 0, -thick)), q, holes, True)], under if under is not None else STONE * .8, M, fine=.5)
    at = np.c_[q, 0 * q[:, 0]] @ M[:3, :3].T + M[:3, 3]; b.cast.append(solid([at - up_ * thick * .8, at - up_ * .25], 0) if len(q) < 12 else solid([np.array([(*p, 0) for p in flatly(plan)]) @ M[:3, :3].T + M[:3, 3] - up_ * h for h in (thick * .8, .3)], 0))
def mound(b, at, r, high, paint=None, seed=1, cols=15, **k):
    """A heap with crags and hollows, its foot ragged. r: one number, or (along x, along y)."""
    rx, ry = np.broadcast_to(r, 2); a = np.arange(cols) * 2 * np.pi / cols; g = np.random.default_rng(seed); foot = g.uniform(.66, 1.22, cols); rows = []
    for q, h in ((1.03, -.05), (.84, .24), (.62, .56), (.38, .86), (.14, 1.), (0, .94)):
        x, y = np.cos(a) * q * (1 + (foot - 1) * q), np.sin(a) * q * (1 + (foot - 1) * q); n = cloud(np.c_[x * 2.1, y * 2.1, 0 * x + seed], 1., seed, 3) - .5; rows.append(np.c_[at[0] + x * rx, at[1] + y * ry, at[2] + high * np.maximum(h + (1.5 * n + g.uniform(-.09, .09, cols)) * (h > .1) * (1 if q else 0), h * .25)] - (0, 0, .5 * (h < 0)))
    b.add(soft(np.array(rows), True), paint, **k)
def shards(c, colour, earth, size, seed, burnt_=.3):
    """The skin of a heap: broken pieces that lie over each other like leaves, each of another colour and light at one edge, dust between them"""
    w = .7 * np.sin(c.x * .09 + seed) + .6 * np.cos(c.y * .11 + 2 * seed); u, v = c.x * np.cos(w) + c.y * np.sin(w), c.y * np.cos(w) - c.x * np.sin(w); joint, who = cells(c, size, seed, .16 * size, np.c_[u, v * 2.1 + 1.3 * c.z]); tone = chances(seed + 5, who * 91); tones = np.array([earth * .62, colour * .82, earth * 1.18, mix(colour, SOOT, .62), colour * 1.05, earth * .9])
    c.lay(c.all, tones[np.minimum(tone * 6, 5).astype(int)], .97); c.col = c.col * (.86 + .70 * chances(seed + 8, who * 57))[:, None]; fine, _ = cells(c, size * .42, seed + 2, .3, np.c_[u * 1.2, v * 2.4]); c.col = c.col * (1 - .58 * joint - .22 * fine)[:, None]; blotch(c, 1.2, .72, .12, seed)
    c.lay(burnt_ * step(.44, .62, cloud(c.P, .13, seed + 4, 3)), toolbox.SOOT * 1.3); c.bare = c.all * .6; c.lies -= .25; c.heap = 1
def rubble(b, at, r, high, colour=STONE, n=12, seed=1, earth=BROWN_EARTH, burnt=.3, size=(1.3, 3.8)):
    """A heap of what the house was made of: pieces of its walls, its floors and its roof, and some that stick out of it"""
    g = np.random.default_rng(seed + 70); rx, ry = np.broadcast_to(r, 2); mound(b, at, r, high, lambda c: shards(c, colour, earth, float(np.clip(.15 * min(rx, ry), 1.3, 2.6)), seed, burnt), seed); litter(b, at, r, math.ceil(n * .65), size, (colour * .9, colour * .58, mix(colour, SOOT, .7)), high * .85, seed + 3)
    if high > 5:
        ends = []
        for _ in range(3): a, q = g.uniform(0, 2 * np.pi), g.uniform(.2, .7); p = V(at[0] + rx * q * math.cos(a), at[1] + ry * q * math.sin(a), at[2] + high * (.9 - q)); d = unit(V(math.cos(a) + g.uniform(-.6, .6), math.sin(a) + g.uniform(-.6, .6), g.uniform(.15, 1.1))); ends.append((p - d * 2, p + d * g.uniform(.3, .65) * high))
        for a, e in ends: gla.plain_box(b, (0, math.dist(a, e)), (-.45, .45), (-.3, .3), rgb(50, 42, 36), at=[along(a, e)], fine=.4)
def strewn(b, plan, n=26, far=13., tones=(STONE, TIN * .7, OCHRE), seed=3, size=(.8, 2.6), free=(), flat=False, ground=lambda x, y: 0.):
    """Splinters round a house, most of them near its walls, some far out. free: (x, y, radius) where none lie. flat: torn sheets of steel that lie on the ground, three faces each. ground(x, y): the height of what they lie on, a slab perhaps"""
    g = np.random.default_rng(seed); p = flatly(plan); long = np.linalg.norm(np.roll(p, -1, 0) - p, axis=1); places = [[] for _ in tones]; inside = ways([plan])
    for i in range(n):
        s = g.choice(len(p), p=long / long.sum()); d = unit(p[(s + 1) % len(p)] - p[s]); q = p[s] + d * long[s] * g.uniform() + V(d[1], -d[0]) * (1.5 + far * g.uniform() ** 1.7); k = g.uniform(*size)
        if not any(math.hypot(q[0] - x, q[1] - y) < r for x, y, r in free): M = put((*q, .12 * k + ground(*q)), turned(('x', g.uniform(-14, 14)), ('y', g.uniform(-14, 14)), ('z', g.uniform(0, 360)))); M[:3, :3] *= k * V(g.uniform(.8, 1.7), g.uniform(.5, 1), 1); places[i % len(tones)].append(M)
    for i, (q, tone) in enumerate(zip(places, tones)):
        if q: b.add([gla.shard(seed + i, 4, .3) if not flat else panel(np.eye(4), ragged(0, 0, (.62, .5), seed + i, 5, .35))], lambda c, tone=tone, i=i: (c.lay(c.all, tone, .95), np.multiply(c.col, (.7 + .5 * cloud(c.L, 2.6, seed + i, 2))[:, None], out=c.col), np.subtract(c.lies, .4, out=c.lies), setattr(c, 'bare', c.all)), q, fine=1.4)
def inside_of(b, plan, levels=(), bites=(), ground=.6, colour=rgb(84, 76, 66), back=2.5, seed=4):
    """What one sees through a breach: a dirty floor and the floors above it, torn back behind the break"""
    p = inset(np.c_[flatly(plan), 0 * flatly(plan)[:, :1]], up_, 1.25, False)[:, :2]; stone = concrete(colour, (7, 7)); dirty = lambda c: (stone(c), np.subtract(c.lies, 1.3, out=c.lies)) if c.P[:, 2].min() > 1 or not (b.ruin or b.down) else (stone(c), np.minimum(c.lies, thin(.34) - .75, out=c.lies)); b.floor(p, ground, dirty, fine=.5)
    for i, z in enumerate(levels): q = bitten(p, [(x, y, r + back, 0) for x, y, r, h in bites if h < z], seed + i); M = put((0, 0, z)); b.add([panel(M, q), rim(M, q, 1.1)], dirty, fine=.5)
def heaps(b, colour, *list_, **k): [rubble(b, at, r, high, colour, n, i + 1, **k) for i, (at, r, high, n) in enumerate(list_)]
def slab(b, a, e, high, lean=0., windows=(), paint=None, inside=None, z0=-1., thick=1.3, seed=1, rough=1.3, cast=True, **k):
    """A piece of a wall from a to e (x, y), its outer side to the right, which stands by itself. high: how high it is, at even distances along it. lean: how many degrees it leans inwards. windows: (middle along it, how wide, from, to): empty holes with frayed edges, and a gap where the wall ends below their head"""
    a, e = V(*a), V(*e); long = math.dist(a, e); d = (e - a) / long; g = np.random.default_rng(seed); t = math.radians(lean); y = V(-d[1] * math.sin(t), d[0] * math.sin(t), math.cos(t)); x = V(*d, 0); M = np.eye(4); M[:3, :3] = np.stack([x, y, np.cross(x, y)], 1); M[:3, 3] = (*a, z0)
    u = np.r_[0, np.sort(g.uniform(.3, long - .3, max(2, round(long / 2.1)))), long]; u = u[np.r_[True, np.diff(u) > .45]]; h = np.interp(u, np.linspace(0, long, len(high)), high) + rough * g.uniform(-1, 1, len(u)) * np.where(g.uniform(size=len(u)) < .22, 2.2, 1); holes = []
    for m, w, lo, hi in windows:
        if m - w / 2 < .9 or m + w / 2 > long - .9: continue
        top = np.interp(np.r_[m - w / 2 - .8, m, m + w / 2 + .8, u[np.abs(u - m) < w / 2 + .8]], np.r_[u], h).min()
        if top > hi + 1.1: q = np.array([(-.5, 0), (-.1, .0), (.5, .0), (.5, .55), (.5, 1), (.1, 1), (-.5, 1), (-.5, .5)]) * (w, hi - lo) + g.uniform(-.28, .28, (8, 2)); holes.append(q + (m, lo - z0))
        elif top > lo + .8 and g.uniform() < .5: gone = (u > m - w / 2 - .2) & (u < m + w / 2 + .2); u, h = np.r_[u[~gone], m - w / 2 - .06, m - w / 2, m + w / 2, m + w / 2 + .06], np.r_[h[~gone], top, lo + .3, lo + .5, top]; o = np.argsort(u, kind='stable'); u, h = u[o], h[o]
    h = np.maximum(h, 1.) - z0; line = np.r_[[(0, 0), (long, 0)], np.c_[u, h][::-1]]; coat = b.painter(paint); inner = b.painter(inside) if inside is not None else coat; edge = lambda c: (coat(c), np.multiply(c.col, .8, out=c.col))
    b.add([panel(M, line, holes)], coat, **{'fine': .8, **k}); b.add([panel(M @ put((0, 0, -thick)), line, holes, True)], inner, **{'fine': .45, **k}); b.add([rim(M, line, thick)] + [rim(M, q, thick, False) for q in holes], edge, **{'fine': .4, **k})
    if cast: low = np.minimum(np.interp((0, long / 2), u, h), np.interp((long / 2, long), u, h)) * .9; b.cast.append(solid([(M[:3, :3] @ np.array([(.3, .3, q), (long - .3, .3, q), (long - .3, low[1], q), (.3, low[0], q)]).T).T + M[:3, 3] for q in (-thick * .9, -.1)], 0))
def stumps(b, plan, high=(3, 11), z0=-1., thick=1.3, gap=11., openings=(), paint=None, inside=None, seed=1, gone=(), lean=7., windows=None, heights=None, **k):
    """Walls of a house that are left standing, from high[0] to high[1], in pieces that lean each its own way, torn along their upper edge. gone: (x, y, radius) where nothing is left of them. windows: (distance, how wide, [(from, to), ..]) all along; heights: {side: those of `slab`} where chance shall not say it"""
    g = np.random.default_rng(seed); p = flatly(plan)
    for s, (a, e) in enumerate(zip(p, np.roll(p, -1, 0))):
        long = np.linalg.norm(e - a); d = (e - a) / long; n = max(1, round(long / (gap * 2.3))); cuts = np.r_[0, (np.arange(1, n) + g.uniform(-.25, .25, n - 1)) / n, 1] * long; spans = [(u, v) for u, v in zip(cuts, cuts[1:])]
        for x, y, r in gone:
            m, off = (V(x, y) - a) @ d, abs((V(x, y) - a) @ V(-d[1], d[0]))
            if off < r: w = math.sqrt(r * r - off * off); spans = [q for u, v in spans for q in ((u, min(v, m - w)), (max(u, m + w), v)) if q[1] - q[0] > 2.5]
        ends = g.uniform(.55, 1, n + 1) * high[1]
        for i, (u, v) in enumerate(spans):
            at = lambda t: np.interp(t, np.linspace(0, long, len(heights[s])), heights[s]) if heights and s in heights else np.interp(t, cuts, ends) * (1 - .55 * math.sin(math.pi * np.clip((t - u) / (v - u), 0, 1)) * (1 - high[0] / high[1])); tall = [at(t) for t in np.linspace(u, v, max(2, round((v - u) / 5)))]
            wide = [(q.at - u, q.wide, q.low, q.high) for q in openings if q.side == s] + ([((j + .5) * windows[0] - u, windows[1], lo, hi) for j in range(int(long / windows[0])) for lo, hi in windows[2]] if windows else [])
            slab(b, a + d * u, a + d * v, tall, g.uniform(-.25, 1) * lean * (1 if max(tall) < 20 else .7), wide, paint, inside, z0, thick, seed * 31 + s * 7 + i, **k)
