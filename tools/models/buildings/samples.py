# Each piece of the toolbox once, to look at: python3 tools/models/buildings/make.py samples OUT.glb --look FOLDER. It stands in the place of nothing.
from buildings.kit import *

REPLACES = {s: ['samples'] for s in ('whole', 'damaged', 'ruin')}
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

def make(state='whole'):
    b = Building(plaster(), state, pages=2); b.soot = [(32, 32, 14, 8), (28, 38, 0, 7)]
    b.slab(box(-52, 52, -50, 50), .3, 3, concrete(rgb(176, 168, 146), (12, 12)), fine=.5)
    # China: a hall with a curved roof on a red wall, steps, a chimney, a tank
    b.walls(box(-46, -22, 24, 42), (0, 9), 1, [door(0, 12, 5, .3, 7, rgb(150, 50, 36), 'double'), window(0, 5, 4, 3, 7, (3, 2)), window(0, 19, 4, 3, 7, (3, 2)), window(1, 9, 4, 3, 7)], paint=plaster(rgb(168, 62, 46), top=9)); b.sweep((-46, -22), (24, 42), 9, 8, paint=tiles(), beam=rgb(196, 150, 70)); b.steps((-34, 20, 0), (-34, 23.5, 1), 7, 3, concrete())
    b.chimney((-12, 38, 0), 26, 3, 2.3, bricks()); b.tank((-16, 27, 3), (-4, 27, 3), 2.6, metal(rgb(150, 160, 150))); b.pipe([(-4, 27, 3), (-1, 27, 3), (-1, 27, 8), (-1, 38, 8), (-9, 38, 8)], .6)
    # What is broken: a bitten house with a hole in its roof
    b.walls(box(16, 44, 22, 44), (0, 12), 1.2, [window(0, 6, 3.5, 4, 8.5), window(0, 13, 3.5, 4, 8.5), window(3, 11, 3.5, 4, 8.5)], [(44, 22, 11, 2)], paint=concrete(top=12), inside=rgb(120, 110, 90)); b.roof(box(16, 44, 22, 44), 11.6, 1, 1.4, bites=[(44, 22, 11, 2)], holes=[ragged(27, 33, (5, 4), 3)], paint=concrete(rgb(150, 146, 134), (9, 7)), edge=army)
    b.floor(box(17, 43, 23, 43), .6); b.heap((43, 21, 0), 7, 2.5, rgb(140, 130, 108)); b.chunks((43, 21, 0), 9, 26, paint=concrete(gap=None), high=2); b.bent([(40, 22.6, 7), (43.4, 26, 7)], 3)
    # The GLA: a dome on a clay house with an arch, cloth, sandbags, crates
    b.walls(box(-46, -28, -8, 8), (0, 9), 1.5, [door(0, 9, 5, .3, 7.5, kind='open', arch=2.5), window(1, 8, 2.5, 4, 7, arch=1.25, lit=False, frame=0)], lean=1.2, paint=clay(top=9)); b.roof(box(-45, -29, -7, 7), 8.6, 1.2, 1, paint=clay(CLAY * 1.08)); b.dome((-37, 0, 8.6), 5.4, 6, clay(rgb(200, 172, 128)), foot=1, point=1)
    b.canopy([(-24, -9, 6.5), (-12, -9, 6), (-12, 4, 8), (-24, 4, 8)], 1, fabric(CANVAS, rgb(150, 60, 44))); b.sandbags([(-24, -14), (-10, -14), (-8, -6)], 4); [b.crate((x, y, z), turn=t, size=(3.4, 3.4, 3.4)) for x, y, z, t in ((-20, -2, .3, 10), (-16, -1, .3, -20), (-18, -2, 3.7, 4))]
    # Steel and glass: a hangar, a tower with a dish, rails, vents, a fan, a flag
    b.vault((6, -2, 0), (36, -2, 0), 9, 9, corrugated(), concrete()); b.truss((44, 0, 0), (44, 0, 26), 6, 3); b.dish((44, 0, 30), 7, -60, 35, paint=PALE_, back=IRON); b.ladder((40.6, 0, 0), (42.2, 0, 26))
    b.walls(box(-46, -20, -44, -24), (0, 11), 1, [window(0, 13, 22, 3.5, 8.5, (7, 1)), window(1, 10, 15, 3.5, 8.5, (5, 1)), door(3, 10, 9, .3, 8, kind='roller')], paint=concrete(top=11)); b.roof(box(-46, -20, -44, -24), 11, paint=concrete(rgb(168, 164, 150), (9, 7)), edge=army); b.vent((-40, -34, 11)); b.vent((-34, -30, 11), (6, 2.5, 2), 90); b.fan((-26, -38, 11), 2.6); b.railing([(-45, -25, 12), (-21, -25, 12), (-21, -43, 12)]); b.mast((-42, -28, 11), 22, arms=[(17, 5, 20), (14, 3.5, 20)])
    b.mast((0, -40, 0), 34); b.flag({'FLAG': (0, -40, 29), 'FLAG2': (5, -41, 29), None: (12, -42, 28)}, 7); b.fence([(6, -46, 0), (46, -46, 0), (46, -18, 0)], 9); b.walls([(10, -40), (26, -40), (34, -32)], (0, 5), 1.4, closed=False, bites=[(26, -40, 6, 1)], paint=bricks()); b.box((14, 20), (-30, -24), (0, 4), lambda c: (c.lay(c.all, CONCRETE), warning(c, band(2.6, 3.8, c.z))))
    return b
PALE_ = rgb(214, 210, 198)
