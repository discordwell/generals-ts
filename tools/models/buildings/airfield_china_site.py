# The building site of China's airfield, in files of their own: `site`, a fence of bamboo and what lies ready behind it (the game's _a4), which comes up out of the ground; `scaffold` (_a6), six blocks of bamboo poles round the hall, over the runways and round the small hangar, and below them the plates with their marks: by runways and star one knows what is being built; `crane` (_a5, _ab). make.py airfield_china_site OUT.glb --state site
# Scaffold and crane are those of the war factory (warfactory_china_site.py) with other blocks and at another place; how the parts get to where the game's lie before they move stands there. The same part begins at another depth by day and by night: so `_night`, and `crane_stands` for the one model in which the crane is up from the beginning.
from buildings.airfield_china import *
from buildings import china_site, warfactory_china_site as factory
from buildings.china_site import canes, container, crates, deck, fence, generator, girders, pipes, poster
from buildings.warfactory_china_site import way

kinds_ = lambda *names: ['nbairfield_' + n for n in names]
REPLACES = {'site': kinds_('a4', 'a4n', 'a4s', 'a4sn'), 'scaffold': kinds_('a6', 'a6s', 'a6sn'), 'scaffold_night': kinds_('a6n'), 'crane': kinds_('a5', 'ab'), 'crane_night': kinds_('a5n', 'a5s', 'a5sn', 'abs', 'absn'), 'crane_stands': kinds_('abn')}
china_site.SEA = rgb(62, 130, 144)                                         # the steel box of this site is blue
SNOW = ['SCAFF713', 'SCAFF712', 'SCAFF711', 'SCAFF03', 'SCAFF04', 'SCAFF05']     # the game's own snow on its scaffold: the drawing lays its own on ours
BOARDS = rgb(178, 148, 104)

def planks_(b, x, y, high, loose):
    """A stack of boards, and some that have slid off it: (x, y, turn)"""
    def stack_(c): planks(BOARDS, 1.9)(c); joints(c, (5.4, c.x, 0), dark=.3, wide=.3)
    b.box(x, y, (.1, high), stack_, w=.2); b.box((-2.6, 2.6), (-.7, .7), (0, .5), planks(BOARDS * .9, 1.9), at=[put((u, v, .15), turned(('z', t))) for u, v, t in loose], w=.1)
def site(b):
    b.on('LINE03'); fence(b, [(16.8, 95.3), (-103.8, 95.3), (-103.8, -91), (95.3, -91), (95.3, 10.4)], 15.5, 15)
    b.on('OBJECT08'); [poster(b, *q) for q in (((95.9, -18, 10), (1, 0), 30, 8.4), ((95.9, -62, 10), (1, 0), 30, 8.4), ((66, -91.6, 10), (0, -1), 30, 8.4), ((18, -91.6, 10), (0, -1), 30, 8.4), ((-30, -91.6, 10), (0, -1), 30, 8.4), ((-76, -91.6, 10), (0, -1), 30, 8.4), ((-104.4, -46, 10), (-1, 0), 30, 8.4), ((-104.4, 46, 10), (-1, 0), 30, 8.4), ((-44, 95.9, 10), (0, 1), 30, 8.4))]
    b.on('BOX02'); container(b, (-28.3, 10.2), (80.8, 91.6), 10.9); b.on('PMCONSUP08'); pipes(b, (23.7, -81.9, 0), 18.4, 2.95, 88); b.on('PMCONSUP02'); pipes(b, (-62.8, 48.6, 0), 18.4, 2.95, 2)
    for part, at, turn in (('PMCONSUP06', (-51.9, 64.3, 0), -46), ('PMCONSUP03', (-25.7, -80.6, 0), 79)): b.on(part, lean=put(at, turned(('z', turn)))); [b.pipe([(-6.3, y, z), (6.3, y, z)], 1., steel(rgb(182, 122, 84), .4), 9, flanges=False) for y, z in ((-1.05, 1), (1.05, 1), (0, 2.75))]
    for part, at, turn in (('BOX710', (-90.6, 80.1, 0), 1), ('BOX00', (-76.1, 80.7, 0), 5)): b.on(part); b.crate(at, (11.8, 11.4, 10.5), turn, rgb(176, 148, 106))
    b.on('CARGOBOXES'); crates(b, [(50, 85, .1, 28, 1.1), (54.6, 83.8, .1, 10, .9), (55.4, 88.6, .1, 40, .95), (47.4, 89.4, .1, 16, .85), (52.6, 86.2, 2.8, 4, .8)]); b.on('CARGOBOXES01'); crates(b, [(-90.6, 62.4, .1, 22, 1.1), (-86, 61, .1, 5, .9), (-88.6, 57.8, .1, 34, .9), (-84.9, 56.2, .1, 12, .9), (-88.4, 60.6, 2.9, 2, .85)])
    b.on('PMCONSUP07', lean=put((80.4, -79.6, 0), turned(('z', 108)))); canes(b, (0, 0, 0), 18.6, 9.6, 5); b.on('PMCONSUP11', lean=put((-93.4, -77, 0), turned(('z', 76)))); canes(b, (0, 0, 0), 18.6, 9.6, 5)
    def block(c): bricks(rgb(214, 206, 184), (3.2, 1.6))(c); blotch(c, 1.06, .86, .2, 5)
    b.on('PMCONSUP05'); b.box((-98.6, -90.4), (26.6, 42.8), (0, 6.4), block, w=.15); b.box((-1.6, 1.6), (-.8, .8), (0, 1.5), block, at=[put((x, y, 0), turned(('z', t))) for x, y, t in ((-86.8, 39, -50), (-84.4, 34.4, 66))], w=.12)
    b.on('PMCONSUP12'); planks_(b, (-58.4, -41.6), (-87.8, -79.4), 6.3, [(-59.4, -77.6, 34), (-55, -76.8, -38)]); b.on('PMCONSUP22'); planks_(b, (39.4, 56), (-85.6, -77.4), 6.3, [(50.6, -87.4, -24), (57, -87, 36)])
    b.on('PMCONSUP21'); girders(b, [((-62.6, 81.6, 1.2), (-43.9, 82.4, 1.2)), ((-62.4, 76.9, 1.2), (-43.7, 78.4, 1.2)), ((-62.8, 78.7, 3.7), (-44, 80.8, 3.7))], paint=steel(rgb(178, 98, 70), .5)); dark = planks(rgb(116, 92, 70), 1.1)
    b.on('PMCONSUP10'); [b.bar(a, e, [(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)], dark, w=.15) for a, e in (((19, 83.3, 1.3), (38.2, 81.9, 1.3)), ((18.9, 78.8, 1.3), (38, 79, 1.3)), ((19, 82.6, 3.9), (38, 79.8, 3.9)))]
    b.on('BOX09'); deck(b, (69.6, 85.9), (35.5, 55), 4.2); b.on('BOX70'); generator(b, (75, 81.6), (49.7, 55.4), (4.2, 13))

ALONG = (-72.3, 33.7)
BLOCKS = {'BOX713': ((57.5, 86), ALONG, (-.3, 17.2)), 'BOX712': ((8.8, 56.9), ALONG, (-.3, 17.2)), 'BOX711': ((-31.1, 8.2), ALONG, (-.3, 32.3)), 'BOX03': ((26.8, 57), (38.5, 67.8), (0, 44.2)), 'BOX04': ((-32.5, 9.1), (34.4, 78.3), (-.1, 32.2)), 'BOX05': ((-85.8, -31.8), ALONG, (0, 48.2))}
def bare(c):
    """Concrete that has just been poured: joints, damp patches, nothing painted on it yet"""
    heavy(CEMENT * .94, (11.57, 11.2), None, 6)(c); blotch(c, 1.06, .84, .06, 7, .9); c.lies -= .8
# The plates below the scaffold, a little lower than those of the airfield that comes up through them: part by day, part by night, field along X and Y, height, paint
PLATES = (('GROUND SLAB', 'GROUND SLAB', area_(-82.2, -40.5, -69.6, 28.9), PLATE - .1, bare), ('GROUND SLAB', 'GROUND SLAB', area_(-40.5, 21.2, -69.6, -31.7), PLATE - .1, apron), ('GROUND SLAB', 'GROUND SLAB', area_(-40.5, 21.2, -8.2, 28.9), PLATE - .1, apron), ('GROUND SLAB', 'GROUND SLAB', area_(-40.5, 21.2, -31.7, -8.2), PLATE - .1, middle), ('OBJECT02', 'OBJECT01', area_(-40.5, 82.4, LANES[1] - HALF + .1, LANES[1] + HALF - .1), RUNWAY - .1, apron), ('OBJECT03', 'OBJECT02', area_(-40.5, 82.4, LANES[0] - HALF + .1, LANES[0] + HALF - .1), RUNWAY - .1, apron), ('OBJECT56', 'OBJECT03', area_(-34.5, 6.5, 28.9, 76.5), FLOOR - .04, smallground))
# How far elsewhere each lies before it rises, by day and by night
SUNK = {False: {'BOX713': (-119.2, 0, -34.2), 'BOX712': (-91.2, 0, -34.2), 'BOX711': (-40.9, 0, -34.3), 'BOX03': (-89, -38.1, -53.3), 'BOX04': (-41, -45.3, -31.4), 'BOX05': (.1, 0, -31), **{q[0]: (.1, 0, -30.9) for q in PLATES}},
        True: {'BOX713': (-119.2, 0, -45.8), 'BOX712': (-91.2, 0, -46), 'BOX711': (-40.7, 0, -46.5), 'BOX03': (-81.1, -34.7, -62.4), 'BOX04': (-38.1, -45.3, -32.7), 'BOX05': (.1, 0, -25.3), **{q[1]: (.1, 0, -25.3) for q in PLATES}}}
def plates(b, night):
    for *parts, plan, high, paint in PLATES:
        b.on(parts[night]); b.floor(plan, high, paint, fine=.3 if paint is bare else .6 if paint is smallground else 1.)
        for p, q in zip(plan, plan[1:] + plan[:1]): out = unit(V(q[1] - p[1], p[0] - q[0], 0)); line = np.array([(*p, high), (*q, high)]); b.add([grid(np.stack([line, line - (0, 0, high + .6)]), np.broadcast_to(out, (2, 2, 3)))], bare, fine=.3)          # each side by itself: in one strip they are longer than the picture

def moonlit(b):
    """By night the poles shine pale, as the original's do: by them one sees from afar that an airfield is being built there"""
    def over(paint): return lambda c: (paint(c), setattr(c, 'glow', c.glow + rgb(206, 208, 176) * .23))
    for p in b.pieces: p.paint = over(b.painter(p.paint))

MAST = (77.4, 44.7); CRANE = put((*MAST, 0), turned(('z', 133.3))) @ put((-factory.TOWER[0], -factory.TOWER[1], 0))
# Each part of it before it moves: this place of it lies at that one, turned so; by day it begins 20.9 higher
DOWN = {'BOX14': ((47.4, 9.3, 30.1), (75.7, 42.8, -132.2), ('y', 1.9)), 'BOX66': ((46.8, 9.6, 55.2), (76, 43.1, -107.1), ('y', 1.9)), 'BOX08': ((91.1, 60.7, 51.9), (73.6, 40.7, -174.7), ('x', -90), ('y', 41.1), ('z', -41.1)), 'BOX13': ((94.2, 64, 59.8), (79, 46.6, -179.2), ('x', -54.2), ('y', 35.3), ('z', -18.5)),
        'BOX65': ((46.9, 9.8, 60), (79.1, 46.7, -107.3), ('x', -110.2), ('y', 39.3), ('z', -54.2)), 'BOX64': ((*MAST, 57.4), (*MAST, -153.7), ('x', -90), ('y', 41.1), ('z', -41.1)), 'BOX03': ((*MAST, -.4), (*MAST, -104.5)), 'BOX07': ((77.1, 44.4, 10), (77.1, 44.4, -30.7)), 'CYLINDER01': ((77.2, 44.6, 4), (77.2, 44.6, -20.8))}

def make(state='site'):
    kind, _, when = state.partition('_'); STATE[0] = 'whole'; b = Building(heavy(), state, hidden=(SNOW if not when else []) if kind == 'scaffold' else ['OBJECT08'] if kind == 'site' else [], pages=2 if kind == 'site' else 1); b.hurt = False; b.quality = (82, 74) if kind != 'scaffold' else (78, 70); b.look |= dict(bright={'site': 1., 'scaffold': .92, 'crane': 1.1}[kind], side=.92, deep=.36 if kind != 'scaffold' else .6)
    if kind == 'site': site(b); b.low = {p.part: put((0, 0, -20.95)) for p in b.pieces}
    elif kind == 'scaffold': factory.BLOCKS, factory.foundation = BLOCKS, lambda b: None; factory.scaffold(b); moonlit(b); plates(b, when == 'night'); laid(b, parts=[q[when == 'night'] for q in PLATES]); b.on('body'); b.casts(area_(-1, 1, -1, 1), (-30, -29)); b.low = {k: put(w) for k, w in SUNK[when == 'night'].items()}          # its poles throw no shadow, as the game's do not: it would lie as a net over the ground
    else:
        factory.crane(b); b.low = {} if when == 'stands' else {k: way(a, V(*e) + (0, 0, 0 if when else 20.9), *turns) for k, (a, e, *turns) in DOWN.items()}
        for p in b.pieces: p.places = [CRANE @ M for M in p.places]
    b.on('body'); return b
