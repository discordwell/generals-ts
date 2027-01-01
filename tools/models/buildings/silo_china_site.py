# The building site of China's missile silo, in three files: `site`, a fence of bamboo and what lies ready behind it (the game's _a4), which comes up out of the ground; `scaffold` (_a6), five blocks of bamboo poles that rise one after the other round the house; `crane` (_a5, _ab). make.py silo_china_site OUT.glb --state site
# Each part hangs on the game's part of that name and moves with it. It is made and painted as it stands in the end; where the game's lies before it moves, `low` says. Not all of the game's models for one thing begin alike: `crane_up` lies less deep, `crane_night` stands already, and so does `scaffold`, but not `scaffold_low`.
from buildings.silo_china import *
from buildings.china_site import NET, canes, container, crates, deck, fence, generator, girders, lattice_mast, pipes, poster

REPLACES = {'site': kinds('', 'a4 a4n a4s a4sn'), 'scaffold': kinds('', 'a6 a6s'), 'scaffold_low': kinds('', 'a6n a6sn'), 'crane_up': kinds('', 'a5 ab'), 'crane_night': kinds('', 'a5n abn'), 'crane': kinds('', 'a5s a5sn abs absn')}
# What of the game's beside the solid parts goes: its own snow on the scaffold, since the drawing lays ours.
GOES = {'site': ['POSTERS'], 'scaffold': ['SCAFF01', 'SCAFF02', 'SCAFF07', 'SCAFF08', 'SCAFF09'], 'crane': []}
way = lambda a, e, *turns: put(e, turned(*turns)) @ put(-V(*a))          # so that the place a comes to e, turned

def site(b):
    b.on('LINE03'); fence(b, [(5, 60.6), (-59.6, 60.6), (-59.6, -68.6), (60.4, -68.6), (60.4, -17)], 18.6, 15)
    b.on('POSTERS'); [poster(b, *q) for q in (((61, -43, 11), (1, 0), 28, 8.6), ((-27, 61.2, 11), (0, 1), 28, 8.6), ((-27, -69.2, 11), (0, -1), 28, 8.6), ((28, -69.2, 11), (0, -1), 28, 8.6), ((-60.2, -36, 11), (-1, 0), 28, 8.6), ((-60.2, 28, 11), (-1, 0), 28, 8.6))]
    b.on('BOX02', lean=put((-53.4, -39.6, 0), turned(('z', 90)))); container(b, (-19, 19), (-5.2, 5.2), 10.6)
    b.on('PMCONSUP08'); pipes(b, (30.4, -62.6, 0), 18.4, 2.95, 4); b.on('PMCONSUP02'); pipes(b, (15.4, 47.4, 0), 18.2, 2.95, 88)
    for part, at, turn in (('PMCONSUP06', (55.4, -57.5, 0), 74), ('PMCONSUP03', (-19.5, -65.4, 0), 6), ('PMCONSUP24', (-54.2, 34.4, 0), 82)): b.on(part, lean=put(at, turned(('z', turn)))); [b.pipe([(-6.2, y, z), (6.2, y, z)], 1., steel(rgb(182, 122, 84), .4), 9, flanges=False) for y, z in ((-1.05, 1), (1.05, 1), (0, 2.75))]
    b.on('BOX710'); b.crate((57.8, 30.4, 0), (12, 12, 10.4), 35, rgb(156, 126, 100)); b.on('BOX00'); b.crate((-53.4, 50.4, 0), (11, 11, 10.4), 8, rgb(156, 126, 100))
    b.on('CARGOBOXES01'); crates(b, [(44.6, 23.4, .1, 30, 1.1), (49.4, 23.2, .1, 12, .9), (46.2, 19, .1, 44, .9), (48, 21.8, 2.8, 4, .85), (51.6, 18.8, .1, 20, .9)]); b.on('CARGOBOXES'); crates(b, [(62.4, 17.6, .1, 25, 1.1), (65.6, 13.8, .1, 32, .9), (61.4, 12.4, .1, 0, .95), (64.4, 10.2, .1, 25, .9), (63.4, 13.6, 2.9, 2, .9)])
    b.on('PMCONSUP07', lean=put((51.6, 9.4, 0), turned(('z', 64)))); canes(b, (0, 0, 0), 17.6, 9.2, 5); b.on('PMCONSUP22', lean=put((40.6, 27, 0), turned(('z', 62)))); b.box((-9.4, 9.4), (-4, 4), (.2, 6.3), lambda c: (planks(rgb(178, 148, 104), 1.9)(c), joints(c, (5.4, c.a, 0), dark=.3, wide=.3)), w=.2)
    red = steel(rgb(178, 98, 70), .5); b.on('PMCONSUP23'); girders(b, [((-6, -65.6, 1.2), (12, -62.4, 1.2)), ((-5.6, -61.6, 1.2), (12.4, -65.4, 1.2)), ((-5, -64.4, 3.7), (11.6, -63, 3.7))], paint=red); b.on('PMCONSUP21'); girders(b, [((-57.4, -6.4, 1.2), (-53.4, 12, 1.2)), ((-52.8, -6, 1.2), (-57, 12.4, 1.2)), ((-56, -5.4, 3.7), (-54.6, 11.8, 3.7))], paint=red)
    dark = planks(rgb(116, 92, 70), 1.1); b.on('PMCONSUP10'); [b.bar(a, e, [(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)], dark, w=.15) for a, e in (((54.6, -41.6, 1.3), (55.8, -22.4, 1.3)), ((58.6, -41.4, 1.3), (57.6, -22.2, 1.3)), ((56, -41.2, 3.9), (57, -22.6, 3.9)))]
    b.on('BOX09'); since = len(b.pieces); deck(b, (46.4, 66), (43.2, 58.8), 4.2); b.pieces[since].paint = boarded(rgb(122, 112, 100), 1.9); b.on('BOX70'); generator(b, (46.6, 51.8), (48.2, 54.8), (4.3, 12.8))
    stones = rubble(rgb(150, 118, 100), (3.4, 2.6)); b.on('SPHERE01'); b.heap((22.4, 16.6, 0), (11, 13), 7.6, stones, seed=3, n=18); b.heap((31.6, 28.4, 0), (4.8, 5), 3.6, stones, seed=5, n=12); debris(b, (23, 17, .2), (13, 16), 16, (1.4, 3.4), heavy(rgb(186, 160, 138), None), 4)


# ---------------------------------------------------------------- the scaffold: for each part its blocks, from and to along X, Y and Z
BLOCKS = {'OBJECT01': [((-47.9, 8), (-57.9, 58.7), (0, 15.8)), ((8, 47), (-57.9, -.2), (0, 15.8))], 'OBJECT07': [((-47.7, 7.6), (-57.7, -.4), (16, 31))], 'OBJECT02': [((-47.7, 7.8), (0, 58.4), (16, 31))], 'OBJECT09': [((8, 46.8), (-57.7, -.4), (16, 31))], 'OBJECT08': [((20.8, 34.4), (-39.9, -20), (31, 47.6))]}
def cane_(c): c.lay(c.all, rgb(222, 200, 132), .75); joints(c, (3.1, c.a, 1.2), dark=.34, wide=.2); blotch(c, 1.08, .86, .2, 4)
def scaffold(b):
    """Poles, bars and braces through which one sees the house grow, a walk of planks round the top, a green net here and there."""
    g = np.random.default_rng(7); plank = lambda c: (planks(rgb(182, 152, 108), 1.3)(c), blotch(c, 1.1, .84, .12, 4))
    for part, blocks in BLOCKS.items():
        b.on(part); posts, bars, braces = [], [], []
        for x, y, z in blocks:
            P, top = np.array(area_(*x, *y), float), z[1] - .6
            for a, e in zip(P, np.roll(P, -1, 0)):
                long = math.dist(a, e); n = max(2, round(long / 11.8)); q = [a + (e - a) * t for t in np.linspace(0, 1, n + 1)]; levels = np.arange(top, z[0] + 2, -7.2); d = unit(e - a); inn = V(-d[1], d[0]); posts += [((*p, z[0]), (*p, z[1] + 1.2)) for p in q[:-1]]; bars += [((*a, h), (*e, h)) for h in levels]; braces += [((*q[i], z[0] + .3), (*q[i + 1], top)) for i in range(g.integers(0, 2), n, 3)]
                b.bar((*(a + inn * 1.3), z[1] - .3), (*(e + inn * 1.3), z[1] - .3), [(-1.2, -.15), (1.2, -.15), (1.2, .15), (-1.2, .15)], plank, w=.05, fine=.7)
                for i in range(n):
                    if g.uniform() < .13: M, w = on_wall((*(q[i] + q[i + 1]) / 2, 0), -inn), long / n / 2; o = np.array([(-w, top - 7), (w, top - 7), (w, top), (-w, top)]); b.add([panel(M, o), panel(M, o, back=True)], lambda c, i=i: (c.lay(c.all, NET * 1.2, .95), np.multiply(c.col, (.78 + .4 * cloud(np.c_[c.t * .35, c.z * .05, c.t * 0 + i], 1., i, 2))[:, None], out=c.col)), fine=.5)
            nx, ny = (max(1, round((q[1] - q[0]) / 11.6)) for q in (x, y)); bars += [((u, y[0], top), (u, y[1], top)) for u in np.linspace(*x, nx + 1)[1:-1]] + [((x[0], v, top + .5), (x[1], v, top + .5)) for v in np.linspace(*y, ny + 1)[1:-1]]
        sticks(b, posts, .52, cane_, 5); sticks(b, bars, .43, cane_); sticks(b, braces, .36, cane_, 3)


# ---------------------------------------------------------------- the crane
TOWER, TURN_ = (59.4, 51.2), 226.7                                       # where it stands, and where its arm looks in the end
def crane(b):
    X, Y = TOWER; u = V(math.cos(math.radians(TURN_)), math.sin(math.radians(TURN_))); at = lambda s, z: (X + u[0] * s, Y + u[1] * s, z); iron, side = steel(rgb(190, 92, 50), .35), V(-u[1], u[0], 0); ends = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    b.on('CYLINDER01'); b.round([(4, 6.3), (6.4, 6.), (6.4, 3)], put((X, Y, 0), tank.UP), heavy(CONCRETE_ * .95, None), 10, w=.3); b.on('BOX07'); lattice_mast(b, X, Y, (0, 20), 6, .6, 5, 45 + TURN_); b.on('BOX03'); lattice_mast(b, X, Y, (0, 71.6), 4.2, .42, 5.2, 45 + TURN_)
    b.on('BOX64'); q = lambda s, i: V(*at(s, 57.4)) + side * ends[i % 4][0] * 1.9 + V(0, 0, 1) * ends[i % 4][1] * 2.3; s = np.linspace(-26, 47, 14); sticks(b, [(q(-26, i), q(47, i)) for i in range(4)], .45, iron, 4); sticks(b, [(q(a, i + j % 2), q(e, i + 1 - j % 2)) for j, (a, e) in enumerate(zip(s, s[1:])) for i in range(4)] + [(q(a, i), q(a, i + 1)) for a in s for i in range(4)], .3, iron, 3)
    b.on('BOX08'); b.add(solid([[V(*at(s_, z)) + side * w for w, z in ((-6.4, 52), (6.4, 52), (6.4, 57), (-6.4, 57))] for s_ in (-24.6, -16)], .3), lambda c: (c.lay(c.all, rgb(206, 176, 60), .8), blotch(c, 1.1, .8, .14, 5), joints(c, (4.3, c.t, 2), dark=.3)))
    b.on('BOX13'); b.rod(at(-25, 59.8), at(-2, 71.6), .26, BLACK_); b.on('BOX65'); b.rod(at(46.4, 59.8), at(2, 71.6), .26, BLACK_); b.on('BOX66'); b.rod((27.3, 17, 55.2), (27.3, 17, 30), .26, BLACK_); b.on('BOX14'); b.round([(-3, 0), (-2.8, .8), (-1, 1.2), (.1, .5), (.1, 0)], put((27.3, 17, 30), tank.UP), rgb(226, 178, 44), 9, w=.06)
SUNK_ = {'OBJECT01': (0, 0, -16.8), 'OBJECT07': (0, 54.1, -55.6), 'OBJECT02': (0, 0, -55), 'OBJECT09': (0, 0, -36.1), 'OBJECT08': (0, 0, -49.5)}
TILTED = (('x', -90), ('y', 43.1), ('z', -43.1))
# The place of each part in the end, where it lies in the game's files with the word `crane`, how it is turned there
DOWN = {'CYLINDER01': ((58.9, 50.9, 4), (58.9, 50.9, -20.8)), 'BOX07': ((58.8, 50.8, 10), (58.8, 50.8, -30.7)), 'BOX03': ((59.1, 51, 0), (59.1, 51, -104.1)), 'BOX64': ((59.1, 51, 57.4), (59.1, 51, -153.7), *TILTED), 'BOX08': ((73.3, 66.5, 51.9), (55.2, 47.1, -174.7), *TILTED), 'BOX66': ((27.3, 17, 55.2), (57.6, 49.5, -107.1)), 'BOX14': ((27.3, 17, 30.1), (57.3, 49.2, -132.2)),
        'BOX65': ((27.4, 17.2, 60), (60.8, 52.9, -107.3), ('x', -110.8), ('y', 41.2), ('z', -57.1)), 'BOX13': ((76.5, 69.7, 59.8), (60.7, 52.8, -179.2), ('x', -53.4), ('y', 36.9), ('z', -19))}

def make(state='site'):
    kind = state.split('_')[0]; b = Building(heavy(), 'whole', hidden=GOES[kind], pages=2 if kind == 'site' else 1); b.look |= dict(bright={'site': 1., 'scaffold': .92, 'crane': 1.1}[kind], side=.92, deep=.36 if kind != 'scaffold' else .6); dict(site=site, scaffold=scaffold, crane=crane)[kind](b); b.on('body'); kind == 'scaffold' and b.casts(area_(-1, 1, -1, 1), (.2, .8) if state == 'scaffold' else (-30, -29))      # its poles throw no shadow, or it would lie as a net over the ground
    low = {p.part: put((0, 0, -20.9)) for p in b.pieces} if kind == 'site' else {k: put(w) for k, w in SUNK_.items()} if state == 'scaffold_low' else {} if state in ('scaffold', 'crane_night') else {k: put((0, 0, 20.9 if state == 'crane_up' else 0)) @ way(a, e, *turns) for k, (a, e, *turns) in DOWN.items()}; shown(b, **{k: ((0, 0, 0), M) for k, M in low.items()}); return b
