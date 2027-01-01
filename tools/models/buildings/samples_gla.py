# Each piece of gla_parts.py once, to look at: python3 tools/models/buildings/make.py samples_gla OUT.glb --look FOLDER. It stands in the place of nothing.
from buildings.gla_parts import *

REPLACES = {s: ['samples_gla'] for s in ('whole', 'damaged', 'ruin')}
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

def make(state='whole'):
    b = Building(mud(), state, pages=2)
    def ground(c): c.lay(c.all, EARTH, .95); blotch(c, 1.07, .92, .06, 4); flags(c, step(2, -2, c.x), 7); paved(c, step(2, 4, c.x) * step(4, 0, c.y)); ashes(c, [(27, -4, 11, 5)]); pool(c, -14, 18, 1, 10)
    b.slab(box(-46, 46, -40, 40), .4, 3, ground, fine=.6)
    # A house with worn corners, a parapet with the army's strip, a dome, a boarded window, ends of beams, a sign, a lamp
    house = box(-40, -18, 8, 30); b.walls(house, (-1, 13), 1.6, [door(1, 11, 5, .4, 9, TIMBER), lit(0, 6, 3, 5, 9), boarded(0, 16, 3, 5, 9)], lean=.3, w=.5, paint=mud(top=13), trim=shining(mud(top=13))); nailed(b, house, (-1, 13), [lit(1, 18, 3, 5, 9)], .3); worn(b, house, (12, 16), 2, .4, .6, paint=mud(bare=0), low=13.4); worn(b, [(x * 1.0, y) for x, y in box(-40.3, -17.7, 7.7, 30.3)], (12.2, 14.6), 1.2, .3, .3, paint=sign, low=14, sky=.6)
    b.add([panel(put((0, 0, 13.4)), box(-39, -19, 9, 29))], packed()); clay_dome(b, (-31, 20, 13.4), 6, 6.5, mud(bare=0)); beams(b, (-39, 7.8, 11), (-19, 7.8, 11)); board(b, (-17.5, 19, 14), 0, 9, 3.6, tank_mark); lamp(b, (-16.4, 23, 11), (-18, 23, 12))
    # Sheet: a shed roof with one sheet gone, and one that has slipped. Cloth: an awning on the house, a tent
    b.walls(box(-8, 14, 12, 30), (-1, 8), 1.2, paint=mud(LIME, 8, bare=1)); tin(b, [(3, 31, 8), (-9, 31, 8), (-9, 11, 12), (3, 11, 12)], 2, 2, gone=(3,), moved={1: put((0, 1.5, .4), about('z', 6))}); tin(b, [(15, 31, 8), (3, 31, 8), (3, 11, 12), (15, 11, 12)], 2, 2, paint=burnt_tiles, lap=0, pitch=2.2, deep=.16); awning(b, (-39, 7.6, 10.5), (-20, 7.6, 10.5), (0, -7), 3, poles=3); tent(b, (24, 12, 13), (24, 34, 13), 14, 6, 3)
    # A yard wall, bitten, with a pillar; sandbags with wire, a hedgehog
    worn(b, [(-10, -6), (-42, -6), (-42, -36), (-10, -36)], (-2, 6), 2.6, .5, .8, .4, False, [(-42, -20, 6, 1.5)], paint=mud(LIME, 6, bare=0, flakes=1, splash=1.5)); pillar(b, (-8, -36, .4), 15, 2.2, head=clay(LIME)); rubble(b, (-38, -20, .3), (4, 5), 2, 12); bags(b, [(4, -36), (40, -36), (40, -12)], 3); bags(b, [(42.5, -34), (42.5, -14)], 4, high=1.45, rake=1.25); coils(b, [(4, -34.5), (38.5, -34.5), (38.5, -11)], 4.2); hedgehog(b, (10, -12, .4))
    # Broken: a wall that breaks in steps, with a heap below; ash, litter, torn sheets
    clay_walls(b, box(30, 44, 14, 32), (-1, 12), 1.5, [lit(0, 9, 3, 5, 9)], [(44, 32, 8, 3)], lean=.2, paint=mud(top=12)); rubble(b, (42.5, 32, .3), (5, 4.5), 3.2, 18); litter(b, (27, -4, .4), (10, 4), 16); scraps(b, [(20, -3, .4, 20, 6, 4), (34, -6, .4, -40, 5, 3.4)])
    # What lies about
    tyres(b, (-30, -28, .4)); tyres(b, (-24, -30, .4), 1); drums(b, [(-32, -14, .4), (-28, -12, .4)]); drums(b, [(-29, -16.5, .4)], rgb(74, 112, 116), open_=True); boxes(b, [(-20, -14, .4, 12), (-14, -16, .4, -8)]); long_box(b, (14, -24, .4), (26, -24, .4)); scrap(b, (-14, -26, .4)); scrap(b, (30, -20, .4), 4, 3, 8)
    return b
