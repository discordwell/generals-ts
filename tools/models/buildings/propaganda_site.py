# The building sites of China's propaganda center and of her speaker tower (`tower_..`), each in three kinds of file: `site`, a fence of bamboo with red boards and what lies ready behind it (the game's _a4); `scaffold` (_a6), blocks of bamboo poles; `crane` (_a5, _ab). make.py propaganda_site OUT.glb --state site
# Scaffold and crane are those of the war factory and the supply center (warfactory_china_site.py, supply_china_site.py), with other blocks and at other places. What a file with the word `_low` is, and how the parts get to where the game's lie before they move, stands there; the crane lies folded as the supply center's.
from buildings.propaganda_parts import *
from buildings import china_site, supply_china_site as supply, warfactory_china_site as factory
from buildings.china_site import canes, container, crates, fence, generator, girders, pipes, posters
from buildings.warfactory_china_site import way

center, tower = (lambda *names: ['nbpcenter_' + n for n in names]), (lambda *names: ['nbptower_' + n for n in names])
# By night in snow the game's center has the crane of the tower. What rises on a snowy day (_abs) begins half turned: it stays the game's.
REPLACES = {'site': center('a4n', 'a4s', 'a4sn'), 'site_low': center('a4'), 'scaffold': center('a6', 'a6n', 'a6s'), 'scaffold_low': center('a6sn'), 'crane': center('a5', 'a5n', 'a5s', 'abn'), 'crane_low': center('ab'),
            'tower_site_low': tower('a4', 'a4n', 'a4s', 'a4sn'), 'tower_scaffold': tower('a6s'), 'tower_scaffold_low': tower('a6', 'a6n', 'a6sn'), 'tower_crane': tower('a5', 'a5n', 'a5s'), 'tower_crane_low': tower('ab', 'a5sn', 'absn') + center('a5sn', 'absn'), 'tower_crane_deep': tower('abn')}
FLOODS = [f'FLOOD{q}{n}' for q in ('POST', 'BASE') for n in ('', '02', '03', '04')]      # the posts of the game's lamps on the fence, by night
SNOW = ['SCAFF96', 'SCAFF94', 'SCAFF92', 'SCAFF09', 'SCAFF02', 'SCAFF05', 'NBPTOWER']      # the game's own snow on its scaffold: the drawing lays its own on ours

SEA_ = rgb(44, 146, 156)                                                 # the steel box of this site is turquoise, as people know it
def placards(b, places):
    """Torn posters over each other along the fence, each strip another: (middle, which way they look, how long, how high)."""
    for i, (at, out, wide, high) in enumerate(places): posters(b, on_wall(at, out), wide, high, 5 + 7 * i)
def block(b, x, y, high):
    """What a crane of this height stands on: a heavy block of grey concrete, cast in two, closed on all sides and sunk into the ground, its edges chipped."""
    def cast(c): heavy(rgb(150, 150, 146), None, None, 8)(c); blotch(c, 1.12, .76, .14, 9, .9); streaks(c, high, .35, rgb(92, 84, 74), 5); c.lay(.5 * step(.6, .72, cloud(c.P, .5, 21, 2)), rgb(112, 110, 104)); joints(c, (40, c.z - high * .5 + 20, 0), dark=.3, wide=.25); c.lies -= .35
    m = (y[0] + y[1]) / 2; [b.box(x, q, (-2.5, high), cast, w=.35) for q in ((y[0], m - .12), (m + .12, y[1]))]; b.rods([((u, v, high - .2), (u, v, high + 1.1)) for u in (x[0] + 1.2, x[1] - 1.2) for v in (y[0] + 1.2, y[1] - 1.2)], .3, IRON, 5)
def site(b):
    b.on('LINE03'); fence(b, [(69, 14.6), (69, 71.4), (-40.2, 71.4), (-40.2, -63.9), (22.8, -63.9)], 18, 15)
    b.on('POSTERS'); placards(b, (((69.6, 55.5, 10.6), (1, 0), 27, 8.4), ((69.6, 29, 10.2), (1, 0), 26, 7.6), ((43.5, 72, 10.6), (0, 1), 26, 8.4), ((-12, 72, 10.2), (0, 1), 34, 7.6), ((-40.8, 46, 10.6), (-1, 0), 36, 8.4), ((-40.8, 1, 10.2), (-1, 0), 30, 7.6), ((-15, -64.5, 10.6), (0, -1), 38, 8.4), ((12, -64.5, 10.2), (0, -1), 15, 7.6)))
    china_site.SEA = SEA_; b.on('BOX02', lean=put((60.9, 9, 0), turned(('z', 90)))); container(b, (-19.2, 19.2), (-5.4, 5.4), 10.9); b.on('PMCONSUP08'); pipes(b, (58.2, 37.6, 0), 18.4, 2.95, 0)
    for part, at, turn in (('BOX710', (45.3, -4.3, 0), 2.6), ('BOX00', (44.8, 16.8, 0), 31)): b.on(part); b.crate(at, (11.6, 11.4, 10.5), turn, rgb(176, 148, 106))
    b.on('CARGOBOXES01'); crates(b, [(39.7, 39.2, .1, 30, 1.1), (44.5, 41.5, .1, 25, .9), (44.9, 38, .1, 2, .95), (45.8, 33.2, .1, 15, .9), (44.6, 39.8, 2.9, 12, .85)]); b.on('CARGOBOXES02'); crates(b, [(42.5, -50.6, .1, 25, 1.15), (36.8, -57.4, .1, 12, .9), (41.9, -56.2, .1, 34, .9), (45.4, -55.2, .1, 20, .95), (43.8, -55.8, 2.9, 4, .85)])
    b.on('BOX09'); block(b, (49.6, 66), (-57.9, -38.2), 4.2); b.on('BOX70'); generator(b, (55, 61.8), (-43.7, -37.8), (4.2, 13)); heaps(b, ((56, 58.6), (11.5, 11), 7.4), ((38.8, 60.2), (5, 5), 4), ((48.6, 47.4), (3.4, 3.2), 2.6))
def heaps(b, *places):
    stone = rubble(rgb(178, 146, 124), (3.4, 2.6)); b.on('SPHERE01'); [b.heap((*at, 0), r, high, stone, seed=3 + i, n=18 - 4 * (i > 0)) for i, (at, r, high) in enumerate(places)]; (x, y), *_ = places[0]; debris(b, (x - 4, y - 2, .2), (13, 12), 14, (1.4, 3.2), heavy(rgb(186, 160, 138), None), 4)
def tower_site(b):
    b.on('LINE03'); fence(b, [(39.3, 20), (-11.2, 20), (-11.2, -26.9), (27.2, -26.9)], 18, 15); b.on('POSTERS'); placards(b, (((14, 20.6, 10.6), (0, 1), 40, 8.4), ((-11.8, -3.5, 10.2), (-1, 0), 36, 7.6), ((8, -27.5, 10.6), (0, -1), 32, 8.4)))
    b.on('PMCONSUP21'); girders(b, [((-9, 16.6, 1.2), (10.4, 18.1, 1.2)), ((-8.9, 14, 1.2), (10.7, 12.8, 1.2)), ((-8.6, 12.3, 3.7), (10.5, 17.4, 3.7))], paint=steel(rgb(178, 98, 70), .5)); dark = planks(rgb(116, 92, 70), 1.1)
    b.on('PMCONSUP10'); [b.bar(a, e, [(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)], dark, w=.15) for a, e in (((-9, -19.8, 1.3), (10.6, -20.6, 1.3)), ((-8.8, -24.8, 1.3), (10.8, -23.1, 1.3)), ((-9, -21.2, 3.9), (10.4, -21.4, 3.9)))]
    b.on('PMCONSUP03', lean=put((-2.4, -14.5, 0), turned(('z', 6)))); [b.pipe([(-6.3, y, z), (6.3, y, z)], 1., steel(rgb(182, 122, 84), .4), 9, flanges=False) for y, z in ((-1.05, 1), (1.05, 1), (0, 2.75))]
    b.on('CARGOBOXES'); crates(b, [(6.8, -13.8, .1, 32, .9), (15.2, -12.5, .1, 25, 1.15), (11.1, -16.3, .1, 0, .9), (14.7, -17.5, .1, 25, .9), (12.9, -17.3, 2.8, 2, .9)]); b.on('BOX09'); block(b, (18.1, 34.6), (-25.6, -5.9), 4.2); b.on('BOX70'); generator(b, (23.5, 30.3), (-11.4, -5.6), (4.2, 13))

BLOCKS = {'OBJECT01': ((-38.9, 38.8), (-60.6, 70.2), (0, 12)), 'OBJECT09': ((-24.3, 25.3), (-44.3, 69.4), (12, 23.7)), 'OBJECT96': ((-20.4, 21.7), (-27.2, 5.2), (23.8, 36.3)), 'OBJECT92': ((-8, 9), (-26.9, 5), (36.2, 49.4)), 'OBJECT94': ((-38.8, -8), (-60.3, -43.6), (12.5, 61.8))}
SUNK = {'OBJECT01': -14.5, 'OBJECT09': -26.1, 'OBJECT96': -43.6, 'OBJECT92': -55.2, 'OBJECT94': -96.8}      # how deep in the ground they lie before they rise
# Where the crane stands, and how far its arm is turned against the war factory's
stands = lambda at, turn: put((*at, 0), turned(('z', turn))) @ put((-factory.TOWER[0], -factory.TOWER[1], 0))
CRANES = {'crane': stands((60.5, -51.2), 35), 'tower_crane': stands((25.3, -17.3), -8)}

def make(state='site'):
    at_tower, kind, low = state.startswith('tower_'), state.replace('tower_', '').split('_')[0], state.endswith(('_low', '_deep')); b = Building(heavy(), state, hidden=SNOW if kind == 'scaffold' else ['POSTERS', 'SPHERE01'] if kind == 'site' else [], pages=1 if kind != 'site' or at_tower else 2, keep=FLOODS if kind == 'site' else ()); b.hurt, b.low = False, {}; b.look |= dict(bright={'site': 1., 'scaffold': .92, 'crane': 1.1}[kind], side=.92, deep=.36 if kind != 'scaffold' else .6)
    if kind == 'site': (tower_site if at_tower else site)(b)
    elif kind == 'scaffold': factory.BLOCKS = BLOCKS if not at_tower else {'BOX05': ((-9.5, 10), (-10, 9.5), (0, 67.8))}; factory.foundation = lambda b: None; factory.scaffold(b); b.on('body'); b.casts(area_(-1, 1, -1, 1), (-30, -29) if state.endswith('low') else (.2, 1))      # its poles throw no shadow, as the game's do not: it would lie as a net over the ground
    else:
        C = CRANES['tower_' * at_tower + 'crane']; supply.crane(b)
        for p in b.pieces: p.places = [C @ np.linalg.inv(supply.CRANE) @ M for M in p.places]
    b.on('body')
    if low and kind == 'site': b.low = {p.part: put((0, 0, -20.95)) for p in b.pieces}
    elif low and kind == 'scaffold': b.low = {k: put((0, 0, SUNK.get(k, -67.7))) for k in factory.BLOCKS}
    elif low: T = C @ np.linalg.inv(supply.CRANE); b.low = {k: put((0, 0, 20.95 if state[-3:] == 'low' else -.55)) @ T @ way(a, e, *turns) @ np.linalg.inv(T) for k, (a, e, *turns) in supply.DOWN.items()}
    return b
