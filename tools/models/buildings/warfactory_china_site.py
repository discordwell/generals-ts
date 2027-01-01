# The building site of China's war factory, in three files: `site`, a fence of bamboo and what lies ready behind it (the game's _a4), which comes up out of the ground; `scaffold` (_a6), six blocks of bamboo poles that rise one after the other round the house, which one sees through them; `crane` (_a5, _ab). make.py warfactory_china_site OUT.glb --state site
# Each part hangs on the game's part of that name and moves with it. It is made and painted as it stands in the end; where the game's lies elsewhere before it moves, `LOW` says how it gets there, and a file whose name ends in `_low` or `_up` is for those of the game's models that begin otherwise.
from buildings.warfactory_china_parts import *
from buildings import china_site
from buildings.china_site import canes, cable, container, crates, deck, fence, generator, girders, lattice_mast, pipes, NET
from buildings.warfactory_china import PLOT, HALL, ground, ramp_, plate_

kinds = lambda *names: ['nbwarfact_' + n for n in names]
REPLACES = {'site': kinds('a4', 'a4n', 'a4s', 'a4sn'), 'scaffold_up': kinds('a6', 'a6s'), 'scaffold_low': kinds('a6n', 'a6sn'), 'crane_up': kinds('a5', 'ab'), 'crane_low': kinds('a5n', 'a5s', 'a5sn', 'abn', 'abs', 'absn')}
# The game's own snow on its scaffold: the drawing lays its own on ours.
SNOW = ['SCAFF10', 'SCAFF08', 'SCAFF07', 'SCAFF01']

china_site.SEA = rgb(168, 92, 72)                                        # the steel box of this site is an old red one

# ---------------------------------------------------------------- parts that lie elsewhere before they move
make_picture = toolbox.finish
def finish(b, grey=False):
    made = make_picture(b, grey)
    for parts, _ in made:
        for part, rows in parts.items():
            if part in getattr(b, 'low', {}): M = b.low[part]; rows[0], rows[1] = v_lean(M, rows[0]), rows[1] @ M[:3, :3].T
    return made
toolbox.finish = finish
way = lambda a, e, *turns: put(e, turned(*turns)) @ put(-V(*a))          # so that the place a comes to e, turned

def pasted(b, path, z, high, kinds=4):
    """A strip of old posters along the whole outer side of a fence (its left is inside), without a gap, as the original has it. A few pieces of it, each at several places."""
    places = [[] for _ in range(kinds)]; long = [math.dist(a, e) for a, e in zip(path, path[1:])]; n = [max(1, round(l / 25)) for l in long]; wide = max(l / k for l, k in zip(long, n)); i = 0
    for a, e, l, k in zip(path, path[1:], long, n):
        d = (V(*e) - V(*a)) / l
        for j in range(k): M = on_wall((*(V(*a) + d * l * (j + .5) / k), z), (d[1], -d[0])); M[:3, 0] *= l / k / wide; places[i % kinds].append(M); i += 1 + (j % 3 == 2)
    for i, at in enumerate(places): since = len(b.pieces); at and posters(b, at[0], wide, high, 11 + 7 * i); [setattr(p, 'places', [b.lean @ M for M in at]) for p in b.pieces[since:]]
def site(b):
    b.on('LINE03'); fence(b, [(77, 6), (77, 86.6), (-69.7, 86.6), (-69.7, -82.9), (6, -82.9)], 17, 15)
    b.on('POSTERS'); pasted(b, [(77.5, 6), (77.5, 87.1), (-70.2, 87.1), (-70.2, -83.4), (6, -83.4)], 9.7, 10.4)
    b.on('BOX02', lean=put((71.7, 29.2, 0), turned(('z', 90)))); container(b, (-19, 19), (-5.3, 5.3), 10.8)
    b.on('PMCONSUP02'); pipes(b, (64.8, 75.6, 0), 19, 2.95, 136); b.on('PMCONSUP08'); pipes(b, (-60.2, -57.4, 0), 18.2, 2.95, 85); b.on('PMCONSUP23'); pipes(b, (-60.2, -4.2, 0), 18.2, 2.95, 85)
    for part, at, turn in (('PMCONSUP06', (60.2, 67.5, 0), -46), ('PMCONSUP03', (-62.4, -34, 0), 33)): b.on(part, lean=put(at, turned(('z', turn)))); [b.pipe([(-6.3, y, z), (6.3, y, z)], 1., steel(rgb(182, 122, 84), .4), 9, flanges=False) for y, z in ((-1.05, 1), (1.05, 1), (0, 2.75))]
    for part, at, turn in (('BOX710', (17.3, 76.4, 0), -35), ('BOX00', (-43, -73.4, 0), 27.5)): b.on(part); b.crate(at, (12, 12, 10.5), turn, rgb(176, 148, 106))
    b.on('CARGOBOXES02'); crates(b, [(28, 74.6, .1, 30, 1.1), (28.6, 79.4, .1, 30, .9), (32, 78.8, .1, 8, .9), (30, 79.4, 2.8, 4, .85), (36.2, 76.7, .1, 42, .9)]); b.on('CARGOBOXES'); crates(b, [(28.3, -71, .1, 25, 1.15), (20, -72.2, .1, 32, .9), (24.3, -74.6, .1, 0, .95), (27.9, -76.2, .1, 25, .9), (26, -75.6, 2.9, 2, .9)])
    b.on('PMCONSUP07', lean=put((-59.6, 36.4, 0), turned(('z', 75)))); canes(b, (0, 0, 0), 18.6, 9.6, 5); b.on('PMCONSUP22'); b.box((-22.7, -6.5), (72.2, 79.8), (.2, 5.9), lambda c: (planks(rgb(178, 148, 104), 1.9)(c), joints(c, (5.4, c.x, 0), dark=.3, wide=.3)), w=.2); b.rods([((-11, 69, .7), (-8.4, 70, .7)), ((-5.6, 71.4, .7), (-3, 69.6, .7))], .6, WOOD)
    red = steel(rgb(178, 98, 70), .5); b.on('PMCONSUP21'); girders(b, [((56.4, -26.2, 1.2), (64.6, -8.6, 1.2)), ((59.6, -27.4, 1.2), (69.2, -11, 1.2)), ((61, -27.6, 3.7), (65, -8.9, 3.7))], paint=red); dark = planks(rgb(116, 92, 70), 1.1)
    for part, ends in (('PMCONSUP24', [((-12.2, -65.8, 1.3), (7.4, -65.2, 1.3)), ((-11.6, -70.2, 1.3), (7.8, -67.8, 1.3)), ((-12.2, -65, 3.9), (7.3, -64.9, 3.9))]), ('PMCONSUP25', [((-14.5, -78.4, 1.3), (5.1, -77.6, 1.3)), ((-15, -76.2, 1.3), (4.4, -72.9, 1.3)), ((-14.4, -77.5, 3.9), (4.9, -76.8, 3.9))])): b.on(part); [b.bar(a, e, [(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)], dark, w=.15) for a, e in ends]
    b.on('BOX09'); deck(b, (37.2, 56.8), (-82.2, -65.8), 4.2); b.on('BOX70'); generator(b, (51.4, 57.1), (-77.8, -71.2), (4.3, 12.8)); b.on('BOX71'); b.pipe([(53.7, -75, 12), (53.7, -75, 18)], .7, steel(rgb(96, 96, 94), .5), 8)
    stone = rubble(rgb(178, 146, 124), (3.4, 2.6)); b.on('SPHERE01'); b.heap((-58.5, 73, 0), (11.5, 13), 7.2, stone, seed=3, n=18); b.heap((-59.3, 56.6, 0), (5.4, 5.2), 4, stone, seed=5, n=12); b.heap((-46.6, 66.4, 0), (3.7, 3.6), 2.8, stone, seed=6, n=10); debris(b, (-55, 66, .2), (14, 15), 18, (1.4, 3.4), heavy(rgb(186, 160, 138), None), 4)
    for hole, heap, (x, y) in (('PLANE01', 'GEOSPHERE01', (64.2, -45.7)), ('PLANE04', 'GEOSPHERE02', (-32.6, 77.2))): b.on(hole); b.floor([(x + 3.6 * math.cos(t), y + 3.6 * math.sin(t)) for t in np.radians(np.arange(0, 360, 36))], .2, rgb(38, 33, 30)); b.on(heap); debris(b, (x, y, .2), (4.6, 4.6), 15, (1.1, 2.4), heavy(rgb(150, 138, 118), None), 7)

# ---------------------------------------------------------------- the scaffold
BLOCKS = {'OBJECT01': ((-49.4, 56), (-65, 66.3), (0, 18)), 'OBJECT02': ((-49.3, 21), (-65.2, 1.1), (18, 58.8)), 'OBJECT09': ((-49.2, 20.5), (1.5, 66.1), (18, 37.4)), 'OBJECT08': ((-48.9, 20), (1.7, 65.9), (37.2, 58.8)), 'OBJECT10': ((20.9, 55.7), (.7, 66.1), (18, 38.4)), 'OBJECT07': ((20, 55.6), (-64.8, .1), (18, 38.4))}
def cane_(c): c.lay(c.all, rgb(222, 200, 132), .75); joints(c, (3.1, c.a, 1.2), dark=.34, wide=.2); blotch(c, 1.08, .86, .2, 4)
def net_(seed): return lambda c: (c.lay(c.all, NET * 1.25, .95), np.multiply(c.col, (.78 + .4 * cloud(np.c_[c.t * .35, c.z * .05, c.t * 0 + seed], 1., seed, 2))[:, None], out=c.col), joints(c, (3.2, c.z, 0), dark=.12, wide=.3))
def foundation(b):
    """The plate on which all of it stands from the first day, as the yard will be: pale, with its red lines, dark where the hall will stand. It ends just below that of the finished house."""
    (x0, x1), (y0, y1) = ((min(q), max(q)) for q in zip(*HALL)); paler = lambda paint: lambda c: (paint(c), np.multiply(c.col, .93, out=c.col))
    def bare(c): ground(c); u, v = np.abs(c.x - (x0 + x1) / 2) - (x1 - x0) / 2, np.abs(c.y - (y0 + y1) / 2) - (y1 - y0) / 2; d = np.maximum(np.maximum(u, v), ((u + 12.6) / 12.6 + (v + 10) / 10 - 1) * 7.8); on = step(.3, -.3, d); c.lay(.84 * on, rgb(84, 76, 66)); c.lay(.5 * np.exp(-(d / 1.3) ** 2), rgb(60, 54, 48))
    b.on('SLAB'); start = len(b.pieces); b.floor(PLOT, 1.3, paler(bare), fine=.9); [b.add([panel(on_wall((*(V(*a) + V(*e)) / 2, .2), (V(*e) - V(*a))[::-1] * (1, -1)), area_(-math.dist(a, e) / 2, math.dist(a, e) / 2, -1.1, 1.1))], heavy(rgb(158, 148, 122), None), fine=.6) for a, e in zip(PLOT, PLOT[1:] + PLOT[:1])]; b.floor(area_(18, 44.9, -43.2, -10.7), 1.6, paler(ramp_), fine=1.1); b.floor(area_(15.3, 47.3, 15.6, 57.8), 1.6, paler(plate_), fine=.9); leaning(b, start)
def scaffold(b):
    """Poles, bars and braces, a walk of planks round the top, green nets before some of the bays"""
    foundation(b); g = np.random.default_rng(12); plank = lambda c: (planks(rgb(182, 152, 108), 1.3)(c), blotch(c, 1.1, .84, .12, 4))
    for part, (x, y, z) in BLOCKS.items():
        b.on(part); P = np.array(area_(*x, *y), float); posts, bars, braces, top = [], [], [], z[1] - .6
        for a, e in zip(P, np.roll(P, -1, 0)):
            long = math.dist(a, e); n = max(3, round(long / 11.8)); q = [a + (e - a) * t for t in np.linspace(0, 1, n + 1)]; levels = [*np.arange(top, z[0] + 2, -7.2)]; posts += [((*p, z[0]), (*p, z[1] + 1.6)) for p in q[:-1]]; bars += [((*a, h), (*e, h)) for h in levels] + [((*a, z[1] + 1.3), (*e, z[1] + 1.3))]
            braces += [((*q[i], z[0] + .3), (*q[i + 1], min(top, z[0] + 14.4))) for i in range(0, n, 3)]; d = unit(e - a); inn = V(-d[1], d[0]); b.bar((*(a + inn * 1.3), z[1] - .3), (*(e + inn * 1.3), z[1] - .3), [(-1.25, -.15), (1.25, -.15), (1.25, .15), (-1.25, .15)], plank, w=.05, fine=.7)
            for i in range(n):
                if g.uniform() < .16: M = on_wall((*(q[i] + q[i + 1]) / 2, 0), -inn); h = levels[g.integers(0, max(1, len(levels) - 1))]; w = long / n / 2; o = np.array([(-w, h - 7), (w, h - 7), (w, h), (-w, h)]); b.add([panel(M, o), panel(M, o, back=True)], net_(3 + i), fine=.5)
        inside = [((*(x[0] + (x[1] - x[0]) * t, y[0]), top), (*(x[0] + (x[1] - x[0]) * t, y[1]), top)) for t in np.linspace(0, 1, max(3, round((x[1] - x[0]) / 11.5) + 1))[1:-1]] + [((x[0], y[0] + (y[1] - y[0]) * t, top + .5), (x[1], y[0] + (y[1] - y[0]) * t, top + .5)) for t in np.linspace(0, 1, max(3, round((y[1] - y[0]) / 11.5) + 1))[1:-1]]
        sticks(b, posts, .56, cane_, 5); sticks(b, bars + inside, .46, cane_); sticks(b, braces, .36, cane_)
# How far elsewhere the blocks lie in the ground before they rise
SUNK_ = {'SLAB': (0, 0, -18), 'OBJECT10': (-64.8, -66.5, -48.2), 'OBJECT09': (0, 0, -48.3), 'OBJECT08': (.1, 0, -90.2), 'OBJECT07': (-60.4, .6, -46.1), 'OBJECT01': (0, 0, -18), 'OBJECT02': (.1, .9, -64.8)}

# ---------------------------------------------------------------- the crane
TOWER, TURN_ = (44.4, -74.2), 96.4                                       # where it stands, and where its arm looks
def crane(b):
    X, Y = TOWER; u = V(math.cos(math.radians(TURN_)), math.sin(math.radians(TURN_))); at = lambda s, z: (X + u[0] * s, Y + u[1] * s, z); iron = steel(rgb(190, 92, 50), .35); b.on('CYLINDER01'); b.round([(4, 6.4), (6.4, 6.1), (6.4, 3)], put((X, Y, 0), UP), heavy(CONCRETE_ * .95, None), 10, w=.3)
    b.on('BOX07'); lattice_mast(b, X + 1, Y - .4, (0, 20), 6, .6, 5, 45 + TURN_); b.on('BOX03'); lattice_mast(b, X, Y, (0, 72), 4.2, .42, 5.2, 45 + TURN_)
    b.on('BOX64'); ends = [(1, 1), (-1, 1), (-1, -1), (1, -1)]; side = V(-u[1], u[0], 0); q = lambda s, i: V(*at(s, 57.4)) + side * ends[i % 4][0] * 1.9 + V(0, 0, 1) * ends[i % 4][1] * 2.3; s = np.linspace(-25, 47, 14); sticks(b, [(q(-25, i), q(47, i)) for i in range(4)], .45, iron, 4); sticks(b, [(q(a, i + j % 2), q(e, i + 1 - j % 2)) for j, (a, e) in enumerate(zip(s, s[1:])) for i in range(4)] + [(q(a, i), q(a, i + 1)) for a in s for i in range(4)], .3, iron, 3)
    b.on('BOX08'); b.add(solid([[V(*at(s_, z)) + side * w for w, z in ((-6.6, 52), (6.6, 52), (6.6, 57), (-6.6, 57))] for s_ in (-25.4, -16.6)], .3), lambda c: (c.lay(c.all, rgb(206, 176, 60), .8), blotch(c, 1.1, .8, .14, 5), joints(c, (4.3, c.t, 2), dark=.3)))
    b.on('BOX13'); b.rod(at(-25.4, 59.8), at(-2, 72), .26, BLACK_); b.on('BOX65'); b.rod(at(46.4, 59.8), at(2, 72), .26, BLACK_); b.on('BOX66'); b.rod((39.2, -27.8, 55.2), (38.6, -27.8, 30), .26, BLACK_); b.on('BOX14'); b.round([(-3, 0), (-2.8, .8), (-1, 1.2), (.1, .5), (.1, 0)], put((38.6, -27.7, 30), UP), rgb(226, 178, 44), 9, w=.06)
DOWN = {'BOX14': ((38.6, -28.1, 30.1), (44.2, -71.6, -132.8)), 'BOX66': ((39.2, -27.9, 55.2), (44.2, -72, -107.7)), 'BOX08': ((47, -95, 51.9), (44, -68.6, -175.3), ('x', 90), ('y', 6.4), ('z', 6.4)), 'BOX13': ((47.3, -99.5, 59.8), (44.7, -76.6, -179.8), ('x', 61.3), ('y', 5.6), ('z', 3.3)), 'BOX65': ((39.2, -28.1, 60), (44.7, -76.7, -107.9), ('x', -.5), ('y', 4.3), ('z', -9.3)),
        'BOX64': ((44.4, -74.2, 57.4), (44.4, -74.2, -154.3), ('x', 90), ('y', 6.4), ('z', 6.4)), 'BOX03': ((44.4, -74.2, -.4), (44.4, -74.2, -105.1)), 'BOX07': ((44.4, -73.8, 10), (44.4, -73.8, -31.3)), 'CYLINDER01': ((44.4, -74, 4), (44.4, -74, -21.4))}

def make(state='site'):
    kind = state.split('_')[0]; b = Building(heavy(), state, hidden=SNOW if kind == 'scaffold' else ['POSTERS'] if kind == 'site' else [], pages=2 if kind == 'site' else 1); b.hurt = False; b.look |= dict(bright={'site': 1., 'scaffold': .92, 'crane': 1.1}[kind], side=.92, deep=.36 if kind != 'scaffold' else .6); dict(site=site, scaffold=scaffold, crane=crane)[kind](b); b.on('body'); kind == 'scaffold' and b.casts(area_(-1, 1, -1, 1), (.2, 1))      # its poles throw no shadow, as the game's do not: it would lie as a net over the ground
   
    b.low = {p.part: put((0, 0, -21.5)) for p in b.pieces} if kind == 'site' else {k: put(w) for k, w in SUNK_.items()} if state == 'scaffold_low' else {k: way(a, e, *turns) for k, (a, e, *turns) in DOWN.items()} if state == 'crane_low' else {}; return b
