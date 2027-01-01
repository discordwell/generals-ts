# The building site of China's supply center, and of her internet center, which has the same one, in three files: `site`, a fence of bamboo and what lies ready behind it (the game's _a4), which comes up out of the ground; `scaffold` (_a6), nine blocks of bamboo poles that rise one after the other round the house; `crane` (_a5, _ab). make.py supply_china_site OUT.glb --state site
# Scaffold and crane are those of the war factory (warfactory_china_site.py), with other blocks and at another place. What a file with the word `_low` is, and how the parts get to where the game's lie before they move, stands there.
from buildings.supply_china_parts import *
from buildings import warfactory_china_site as factory
from buildings.china_site import canes, container, crates, fence, generator, girders, pipes, posters, weight
from buildings.warfactory_china_site import way

kinds = lambda *names: ['nbsupcent_' + n for n in names]
REPLACES = {'site': kinds('a4', 'a4n', 'a4s', 'a4sn'), 'scaffold': kinds('a6', 'a6s'), 'scaffold_low': kinds('a6n', 'a6sn'), 'crane': kinds('a5', 'a5n', 'a5s', 'a5sn', 'ab', 'abn', 'abs', 'absn')}
BLOCK = ('BOX1064', 'BOX1063', 'BOX1062', 'BOX1061', 'BOX1060', 'BOX1059', 'BOX712', 'BOX711', 'BOX05')
SNOW = [q.replace('BOX', 'SCAFF') for q in BLOCK]                        # the game's own snow on its scaffold: the drawing lays its own on ours

# Torn posters in close, uneven rows along the fence, outside: (middle, which way they look, how long the row is, how high)
ROWS = [((64.9, 21.5, 10.9), (1, 0), 27, 8.6), ((64.9, 46, 10.2), (1, 0), 22, 7.4), ((-45, -67.6, 10.4), (0, -1), 42, 8.8), ((-12, -67.6, 11.2), (0, -1), 25, 7.4), ((7.5, -67.6, 9.8), (0, -1), 14, 8.6),
        ((38, 60.9, 10.6), (0, 1), 36, 8.4), ((-8, 60.9, 10.1), (0, 1), 30, 7.4), ((-46, 60.9, 10.9), (0, 1), 34, 8.6), ((-69.3, 34, 10.6), (-1, 0), 38, 8.4), ((-69.3, -6, 10.1), (-1, 0), 24, 7.4), ((-69.3, -42, 10.8), (-1, 0), 36, 8.6)]
def site(b):
    b.on('LINE03'); fence(b, [(64.3, -9), (64.3, 60.3), (-68.7, 60.3), (-68.7, -67), (18, -67)], 18, 15)
    b.on('POSTERS'); [posters(b, on_wall(at, out), wide, high, 11 + 7 * i) for i, (at, out, wide, high) in enumerate(ROWS)]
    b.on('BOX02'); container(b, (-24.1, 14.1), (-64.7, -54), 10.8); b.on('PMCONSUP08'); pipes(b, (-44.4, -57, 0), 18.2, 2.9, 90); b.on('PMCONSUP02'); pipes(b, (10.4, 54, 0), 18.4, 2.95, -1)
    for part, at, turn in (('PMCONSUP06', (60, -17, 0), -46), ('PMCONSUP03', (58.3, -66.5, 0), 80)): b.on(part, lean=put(at, turned(('z', turn)))); [b.pipe([(-6.3, y, z), (6.3, y, z)], 1., steel(rgb(182, 122, 84), .4), 9, flanges=False) for y, z in ((-1.05, 1), (1.05, 1), (0, 2.75))]
    for part, at, turn in (('BOX1059', (-61, -58.9, 0), .5), ('BOX710', (55, 27.5, 0), .5), ('BOX00', (54.4, 42, 0), 4.5)): b.on(part); b.crate(at, (11.8, 11.4, 10.5), turn, rgb(176, 148, 106))
    b.on('CARGOBOXES'); crates(b, [(49.8, 13, .1, 32, .85), (58.1, 14.2, .1, 25, 1.15), (54.1, 10.6, .1, 0, .9), (57.5, 9, .1, 25, .9), (55.9, 9.6, 2.8, 2, .9)]); b.on('PMCONSUP07', lean=put((-59.1, -28.1, 0), turned(('z', 76)))); canes(b, (0, 0, 0), 18.6, 9.6, 5)
    b.on('PMCONSUP22'); b.box((-67, -59.3), (19.4, 35.8), (.2, 6.2), lambda c: (planks(rgb(178, 148, 104), 1.9)(c), joints(c, (5.4, c.y, 0), dark=.3, wide=.3)), w=.2); planks_(b, (-57, 35, .1), (1.6, 3), 3, 4, rgb(178, 148, 104))
    def block(c): bricks(rgb(214, 206, 184), (3.2, 1.6))(c); blotch(c, 1.06, .86, .2, 5)
    b.on('PMCONSUP23'); b.box((-23.9, -7.5), (50.5, 57.9), (0, 6.4), block, w=.15); [b.box((-1.6, 1.6), (-.8, .8), (0, 1.5), block, at=[put((x, y, 0), turned(('z', t)))], w=.12) for x, y, t in ((-15.7, 44, -32), (-11.2, 47.3, 28), (-19.6, 46.6, 74))]
    red = steel(rgb(178, 98, 70), .5); dark = planks(rgb(116, 92, 70), 1.1)
    for part, ends in (('PMCONSUP21', [((26, 53.4, 1.2), (45.6, 55, 1.2)), ((26.3, 50.7, 1.2), (45.8, 49.8, 1.2)), ((26.8, 49.6, 3.7), (45.4, 53.8, 3.7))]), ('PMCONSUP10', [((-48.7, 53.9, 1.2), (-29, 53.5, 1.2)), ((-48.4, 49.7, 1.2), (-28.9, 51.1, 1.2)), ((-48.7, 52.4, 3.7), (-29, 51.9, 3.7))])): b.on(part); girders(b, ends, paint=red)
    b.on('PMCONSUP24'); [b.bar(a, e, [(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)], dark, w=.15) for a, e in (((-62.5, 12, 1.3), (-62.4, -7.4, 1.3)), ((-60.3, 12.5, 1.3), (-57.6, -6.8, 1.3)), ((-64.5, 11.6, 3.9), (-58.6, -7, 3.9)))]
    b.on('BOX09'); timbers(b, (49, 65.5), (-68, -48.6), 4.2); b.on('BOX70'); generator(b, (54.5, 61.1), (-54, -48.3), (4.2, 13))
    stone = wreckage((rgb(222, 190, 162), rgb(176, 142, 118), rgb(146, 130, 116), rgb(198, 154, 126)), 2.3, 5, .9, rgb(66, 54, 46)); b.on('SPHERE01'); b.heap((31.4, -56.4, 0), (10, 8.6), 7.4, stone, seed=3, n=18); b.heap((20.4, -56, 0), (4, 4), 3.8, stone, seed=5, n=12); b.heap((28, -65.2, 0), (3.2, 3), 2.5, stone, seed=6, n=10); debris(b, (30.5, -56.4, .2), (10.5, 9), 26, (1.6, 3.4), heavy(rgb(206, 174, 150), None), 4, 6.2); debris(b, (27, -58, .2), (13, 10), 12, (1.2, 2.4), heavy(rgb(186, 160, 138), None), 5)

# ---------------------------------------------------------------- the scaffold, ahead lower than behind
AHEAD, MID, BACK, LEFT_, RIGHT_ = (17.9, 43.1), (-11.7, 18.9), (-51.9, -11.4), (19.4, 59.9), (-61.3, -20.8)
BLOCKS = dict(zip(BLOCK, ((AHEAD, LEFT_, (-.3, 15.2)), (AHEAD, RIGHT_, (-.3, 15.2)), (BACK, LEFT_, (0, 30.2)), (MID, LEFT_, (-.3, 26.5)), (MID, RIGHT_, (-.3, 26.5)), (BACK, RIGHT_, (0, 30.2)), ((18, 55), (-20.3, 19.9), (-.3, 15.2)), (MID, (-20.3, 19.9), (-.3, 26.5)), (BACK, (-20.6, 20), (0, 30.2)))))
# How far elsewhere the blocks lie in the ground before they rise
SUNK = dict(zip(BLOCK, ((-67.8, -.2, -32), (-67.8, 0, -32), (.1, -.1, -36.4), (-30.3, -.1, -36.3), (-30.3, 0, -36.3), (.1, 0, -36.4), (-68, 0, -31.4), (-30.6, 0, -31.4), (.1, 0, -31.4))))

# ---------------------------------------------------------------- the crane
def crane(b):
    """That of the war factory, on a darker drum, with a weight that is one closed block. The game lays arm and weight down while they wait in the ground: so they keep all their sides."""
    factory.crane(b); b.pieces = [p for p in b.pieces if p.part != 'BOX08']; drum = heavy(rgb(116, 112, 104), None, None, 8)
    for p in b.pieces:
        if p.part == 'CYLINDER01': p.paint = b.painter(lambda c: (drum(c), blotch(c, 1.1, .74, .2, 9, .9)))
    t = math.radians(factory.TURN_); b.on('BOX08'); weight(b, put((factory.TOWER[0] - 21 * math.cos(t), factory.TOWER[1] - 21 * math.sin(t), 54.5), turned(('z', factory.TURN_))), (8.6, 13.6, 5.2)); b.closed = ('BOX08', 'BOX64', 'BOX14')
    for p in b.pieces: p.places = [CRANE @ M for M in p.places]
CRANE = put((57.5, -61, 0), turned(('z', 35.5))) @ put((-factory.TOWER[0], -factory.TOWER[1], 0))
DOWN = {'BOX14': ((26.1, -26.7, 30.1), (55.8, -59.1, -132.2), ('x', 1.5)), 'BOX66': ((26.4, -26.3, 55.2), (56, -59.4, -107.1), ('x', 1.5)), 'BOX08': ((71.7, -76.5, 51.9), (53.9, -56.8, -174.7), ('x', 90), ('y', 41.9), ('z', 41.9)), 'BOX13': ((74.6, -80, 59.8), (59.1, -62.8, -179.2), ('x', 53.9), ('y', 35.9), ('z', 18.7)),
        'BOX65': ((26.5, -26.5, 60), (59.2, -62.9, -107.3), ('x', 110.4), ('y', 40.1), ('z', 55.4)), 'BOX64': ((57.5, -61, 57.4), (57.5, -61, -153.7), ('x', 90), ('y', 41.9), ('z', 41.9)), 'BOX03': ((57.5, -61, -.4), (57.5, -61, -104.5)), 'BOX07': ((57.2, -60.7, 10), (57.2, -60.7, -30.7)), 'CYLINDER01': ((57.4, -60.8, 4), (57.4, -60.8, -20.8))}

def make(state='site'):
    kind = state.split('_')[0]; b = Building(heavy(), state, hidden=SNOW if kind == 'scaffold' else ['POSTERS', 'SPHERE01'] if kind == 'site' else [], pages=2 if kind == 'site' else 1); b.hurt = False; b.look |= dict(bright={'site': 1., 'scaffold': .92, 'crane': 1.1}[kind], side=.92, deep=.36 if kind != 'scaffold' else .6)
    if kind == 'site': site(b)
    elif kind == 'scaffold': factory.BLOCKS, factory.foundation = BLOCKS, lambda b: None; factory.scaffold(b); b.on('body'); b.casts(area_(-20, -18, 30, 32) if state != 'scaffold' else area_(-1, 1, -1, 1), (-30, -29) if state != 'scaffold' else (.2, 1))      # its poles throw no shadow, as the game's do not: it would lie as a net over the ground
    else: crane(b)
    b.on('body'); b.low = {p.part: put((0, 0, -20.95)) for p in b.pieces} if kind == 'site' else {k: put(w) for k, w in SUNK.items()} if state == 'scaffold_low' else {k: way(a, e, *turns) for k, (a, e, *turns) in DOWN.items()} if kind == 'crane' else {}; return b
