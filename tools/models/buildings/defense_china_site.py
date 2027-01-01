# The building sites of China's gattling cannon and of her bunker: for each a fence of bamboo (the game's _a4), which comes up out of the ground, and a scaffold of bamboo poles (_a6), and for the bunker the crane (_a5, _ab). make.py defense_china_site OUT.glb --state cannon_site
# Poles, crane and what a file is for whose name ends in `_low` are those of the war factory (warfactory_china_site.py), with other blocks and at another place.
from buildings.defense_china_parts import *
from buildings import warfactory_china_site as factory
from buildings.china_site import deck, fence, generator, poster
from buildings.warfactory_china_site import way

cannon, bunker = (lambda *names, of=of: [f'{of}_{n}' for n in names] for of in ('nbgattling', 'nbbunker'))
REPLACES = {'cannon_site_low': cannon('a4', 'a4n', 'a4s', 'a4sn'), 'cannon_scaffold': cannon('a6', 'a6n', 'a6s'), 'cannon_scaffold_low': cannon('a6sn'),
            'bunker_site': bunker('a4n', 'a4s'), 'bunker_site_low': bunker('a4', 'a4sn'), 'bunker_scaffold': bunker('a6', 'a6sn'), 'bunker_scaffold_low': bunker('a6n', 'a6s'), 'bunker_crane': bunker('a5', 'a5n', 'ab'), 'bunker_crane_low': bunker('a5s', 'a5sn', 'abn', 'abs'), 'bunker_crane_half': bunker('absn')}
# What goes of the game's beside all that is solid: posters with writing on them, its own snow on the scaffold, for the drawing lays snow on ours
HIDDEN = {'site': ['POSTERS'], 'cannon_scaffold': ['SCAFF01'], 'bunker_scaffold': ['SCAFF02', 'SCAFF03', 'SCAFF04', 'SCAFF05'], 'crane': []}

def cannon_site(b):
    b.on('LINE03'); fence(b, [(7.8, -18.6), (-11.4, -18.6), (-11.4, 13.4), (23.2, 13.4), (23.2, -10.1)], 15.6, 11); b.on('POSTERS'); [poster(b, *q) for q in (((-12, -3, 9.4), (-1, 0), 22, 8), ((7, 14, 9.4), (0, 1), 22, 8), ((23.8, 3, 9.4), (1, 0), 16, 8))]
def bunker_site(b):
    b.on('LINE03'); fence(b, [(7, 28.4), (-27.6, 28.4), (-27.6, -28.6), (30, -28.6), (30, 3.8)], 15.6, 14); b.on('POSTERS'); [poster(b, *q) for q in (((-28.2, -12, 9.4), (-1, 0), 24, 8), ((-27, 11, 9.4), (1, 0), 24, 8), ((-10, 29, 9.4), (0, 1), 24, 8), ((3, -29.2, 9.4), (0, -1), 26, 8), ((30.6, -12, 9.4), (1, 0), 24, 8))]
    b.on('BOX09'); deck(b, (-1.3, 18.4), (39.5, 56), 4.2); b.on('BOX70'); generator(b, (-1.4, 4.2), (45, 51.6), (4.3, 12.9)); b.on('BOX71'); b.pipe([(1.8, 48.6, 12), (1.8, 48.6, 18)], .7, steel(rgb(96, 96, 94), .5), 8)

BLOCKS = {'cannon': {'BOX01': ((-9.8, 21.3), (-17, 11.8), (-.2, 22.6))}, 'bunker': {'BOX03': ((.6, 23.3), (.3, 21.9), (0, 20.2)), 'BOX02': ((-22.3, .4), (.3, 21.9), (0, 20.2)), 'BOX04': ((-22.3, .4), (-21.7, .1), (0, 20.2)), 'BOX05': ((.6, 23.3), (-21.7, .1), (0, 20.2))}}
# How far elsewhere the blocks lie in the ground before they rise, and the parts of the crane: (from, to, turns)
SUNK = {'cannon': {'BOX01': (0, 0, -29.2)}, 'bunker': {'BOX03': (-8.1, -7.4, -24.5), 'BOX02': (7.3, -7.4, -24.5), 'BOX04': (7.3, 7.2, -24.5), 'BOX05': (-8.2, 7.3, -24.5)}}
DOWN = {'BOX14': ((10.9, 1.9, 30.1), (10.5, 45.8, -132.8), ('x', -1.1), ('y', 1.1)), 'BOX66': ((10.5, 1.8, 55.2), (10.5, 46.2, -107.7), ('x', 180)), 'BOX08': ((10.4, 69.3, 51.9), (10.4, 42.8, -175.3), ('x', -90)), 'BOX13': ((10.6, 73.9, 59.8), (10.6, 50.8, -179.8), ('x', -61.5)), 'BOX65': ((10.5, 2, 60), (10.6, 50.9, -107.9), ('x', 156), ('z', 180)),
        'BOX64': ((10.6, 48.4, 57.4), (10.6, 48.4, -154.3), ('x', -90)), 'BOX03': ((10.6, 48.3, -.4), (10.6, 48.3, -105.1)), 'BOX07': ((10.5, 47.9, 10), (10.5, 47.9, -31.3)), 'CYLINDER01': ((10.5, 48.1, 4), (10.5, 48.1, -21.4))}
CRANE = put((10.6, 48.4, 0), turned(('z', -90 - factory.TURN_))) @ put((-factory.TOWER[0], -factory.TOWER[1], 0))

def make(state='cannon_site_low'):
    whose, kind, *how = state.split('_'); b = Building(heavy(), state, hidden=HIDDEN[kind if kind != 'scaffold' else f'{whose}_{kind}']); b.hurt = False; b.look |= dict(bright={'site': 1., 'scaffold': .92, 'crane': 1.1}[kind], side=.92, deep=.36 if kind != 'scaffold' else .6)
    if kind == 'site': dict(cannon=cannon_site, bunker=bunker_site)[whose](b)
    elif kind == 'scaffold': factory.BLOCKS, factory.foundation = BLOCKS[whose], lambda b: None; factory.scaffold(b); b.on('body'); b.casts(area_(-1, 1, -1, 1), (-30, -29))      # its poles throw no shadow, as the game's do not: it would lie as a net over the ground
    else:
        factory.crane(b)
        for p in b.pieces: p.places = [CRANE @ M for M in p.places]
    low = {p.part: put((0, 0, -21.5)) for p in b.pieces} if kind == 'site' else {k: put(w) for k, w in SUNK[whose].items()} if kind == 'scaffold' else {k: way(a, e, *turns) for k, (a, e, *turns) in DOWN.items()}
    b.on('body'); b.low = low if how == ['low'] else {k: put((0, 0, 21.55)) @ M for k, M in low.items()} if how == ['half'] else {}; return b
