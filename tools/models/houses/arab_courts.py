# The low houses of the old town, one or two floors of sand-coloured plaster with flat roofs of beaten earth, doors in frames of tiles, windows behind lattices and arches hung with cloth. One program, and a list of numbers for each:
#   cbthouse07 (MogadishuHouse07)   a long house with a dark tiled edge, stairs up its roof to a high cube with a tiled foot and great blue doors
#   cbthouse06 (MogadishuHouse06)   one floor, a dark tiled edge, two arches hung with cloth in a corner that stands back
#   cbthouse10 (MogadishuHouse10)   the pale cube with brown doors, a tiled foot and a floor of tiles before it
#   cbthouse04 (MogadishuHouse04)   a broad house with blue doors between tiled pillars under small roofs, a low wing of arches, a ladder from the one roof to the other
#   cbthouse08 (MogadishuHouse08)   the great one of pale stone, a T with its corners cut off: a heavy edge, piers, tall pointed niches, a shed of sheet on its roof
from houses.arab_parts import *

SANDY, PALE_, ASHLAR = rgb(164, 142, 95), rgb(208, 193, 153), rgb(200, 190, 148)
EARTHEN, OLIVE_ = rgb(122, 90, 58), rgb(106, 103, 70)
at_ = lambda w, low, h, arch=0., x=0.: Opening(0, x, w, low, low + h, arch, None, 0., None)

BLUE_, BROWN_ = (rgb(66, 82, 98), rgb(196, 192, 178), rgb(108, 130, 140)), (rgb(122, 84, 58), rgb(214, 200, 172), rgb(166, 128, 96))          # the carved frames of gates: dark line, pale band, field
def gate(w, h, W, H, colour='blue', fan=0., cut=None): return dict(holes=[at_(w, .1, h, w * .5)], fill=lambda b: leaf(w, h, 'wood' if colour == 'brown' else colour, 2, fan if b.state != 'ruin' else 0.), size=(W, H), skin=carved(W, H, *(cut or (BLUE_ if colour == 'blue' else BROWN_))), deep=1.1)
def grated(light=True): return dict(holes=[at_(4.6, 1.2, 7.4, 2.3)], fill=lambda b: lattice(4.6, 7.4, light and b.state != 'ruin'), size=(7.4, 10), one=TERRA * .94, two=TERRA * 1.1, deep=.7, edge=1.1)
def great(light=True): return dict(holes=[at_(7.2, 1.4, 13.2, 3.6)], fill=lambda b: lattice(7.2, 13.2, light and b.state != 'ruin'), size=(9.8, 16), one=TERRA * .92, two=TERRA * 1.1, deep=.7, edge=1.1)
def twin(light=True): return dict(holes=[at_(4.3, 1.9, 8.4, 2.15, x) for x in (-2.75, 2.75)], fill=lambda b: shuttered(4.3, 8.4, light and b.state != 'ruin'), size=(13.4, 12.8), skin=carved(13.4, 12.8, rgb(118, 62, 46), rgb(206, 178, 134), rgb(140, 78, 56)), deep=.7)
def arcade(w, h, apart, W, H, n=2, pale=False): return dict(holes=[at_(w, .1, h, -w * .5, (i - (n - 1) / 2) * apart) for i in range(n)], fill=lambda b: trellis(w, h, b.state != 'ruin') if pale else screen(w, h, (.47, .37, .33), b.state != 'ruin'), size=(W, H), skin=plastered(SANDY * 1.08, seed=9, bare=.2, gain=1.15) if pale else turquoise, deep=1.2)
def blind(w, h, W, H): return dict(holes=[at_(w, .1, h, -w * .5)], fill=lambda b: wallfill(w, h), size=(W, H), deep=1.)
def four(light=True): return dict(holes=[at_(5.2, 0, 4.6)], fill=lambda b: crossed(5.2, 4.6, light and b.state != 'ruin'), size=None, deep=.5, frame=.55)
def bays(light=True): return dict(holes=[at_(8.4, .6, 21.5, -5)], fill=lambda b: bay(8.4, 21.5, 'brown', light and b.state != 'ruin'), size=(11.8, 25.4), one=rgb(206, 196, 156), two=rgb(226, 216, 176), deep=1.2, edge=1.)
@functools.cache
def shuttered(w, h, light=True):
    """A tall window: dark under its arch, and turquoise shutters below, through which light comes by night"""
    def fill(c, u, v):
        louvres(c, u, v, w, h * .66, PAINTS['sea'], 2); above = step(h * .64, h * .68, v); c.lay(above, rgb(26, 24, 24)); c.lay(.8 * band(h * .64, h * .70, v, .05), PAINTS['sea'] * 1.25); c.lies -= 1
        if light: c.glow = c.glow + GLOW_ * (.8 * above + .25 * (1 - above) * ridges(v, .95))[:, None]
    return fill
def turquoise(c):
    """Tiles of two dull blues and a little white round the two arches in the corner, with a dark line along them"""
    tile = glazed_tiles(rgb(38, 76, 90), rgb(98, 126, 130), 2.4, 1.15); tile(c); c.lay(step(.75, .6, c.edge), rgb(24, 32, 38)); c.lay(.7 * band(.75, 1.15, c.edge, .06), rgb(88, 126, 132)); c.lies -= .6
@functools.cache
def wallfill(w, h): return lambda c, u, v: (plastered(SANDY * .9, seed=8, bare=.6, gain=1.05)(c), c.lay(.5 * step(h * .5, h, v), DARK * 1.4))

CUBE = lambda x0, x1, y0, y1: box(x0, x1, y0, y1)
HOUSES = {
    'cbthouse07': dict(wall=SANDY * .96, brick=rgb(150, 108, 72), points=768, blocks=[
        dict(plan=[(-54, -25.8), (9.4, -25.8), (9.4, 13.8), (-16, 13.8), (-16, 8.2), (-54, 8.2)], roof=21, top=24.5, tar=EARTHEN, band=(21, 24.3), open=[(0, -23, 0, gate(10.6, 13.6, 17, 18.6)), (0, -7.4, 6.4, grated()), (0, 2.8, 9.3, four()), (0, -38.6, 6.4, grated()), (0, -48.6, 9.3, four()), (2, -3.6, 1.5, twin()), (4, -35, 0, arcade(14, 14.4, 17, 37, 18.6)), (5, -9, 0, blind(13, 15, 19, 18.6))]),
        dict(plan=CUBE(9, 53, -26.2, 14.2), roof=35.5, top=39.5, tar=rgb(116, 90, 52), foot=8, open=[(0, 31, 0, gate(12.4, 18, 20.4, 24)), (0, 15.8, 17.6, great()), (0, 46.2, 17.6, great()), (0, 15.8, 11, four()), (0, 46.2, 11, four()), (1, -6, 0, gate(8.6, 12.6, 13, 16.6)), (1, -15.4, 21.6, four()), (1, 3.4, 21.6, four(False)), (2, 31, 0, gate(11.4, 15, 17, 19.6)), (2, 30, 20.6, great()), (2, 45.6, 9, great()), (2, 45.4, 26, four(False)), (3, -18, 26, four())])]),
    'cbthouse06': dict(wall=SANDY * 1.12, brick=rgb(150, 108, 72), blocks=[
        dict(plan=[(-30.8, -19.3), (-6.2, -19.3), (-6.2, -13.6), (30.8, -13.6), (30.8, 19.2), (-30.8, 19.2)], roof=21, top=24.5, tar=EARTHEN * .98, band=(21, 24.3), open=[(0, -18.5, 1.5, twin()), (2, 12.5, 0, arcade(14, 14.4, 17, 36, 18.6)), (4, 0, 0, gate(10.6, 13.6, 16.6, 18)), (4, -17, 5.5, grated()), (4, 16.4, 5.5, grated()), (4, 25.4, 9, four()), (3, 2, 0, blind(13, 15, 19, 18.6)), (5, 0, 0, blind(13, 15, 19, 18.6))])]),
    'cbthouse10': dict(wall=PALE_, bare=.3, brick=rgb(146, 110, 80), blocks=[
        dict(plan=CUBE(-22.4, 22.2, -26.2, 14.2), roof=35.5, top=39.5, tar=OLIVE_, foot=8, open=[(0, 0, 0, gate(12.4, 18, 20.4, 24, 'brown')), (0, -15.3, 17.6, great()), (0, 15.1, 17.6, great()), (0, -15.3, 11, four()), (0, 15.1, 11, four()), (1, -6, 0, gate(8.6, 14.6, 14, 18.8, 'brown')), (1, -15.4, 23, four(False)), (1, 3.4, 23, four()),
              (2, 0, 0, gate(11.4, 15, 17.6, 19.8, 'brown')), (2, 0, 20.6, great()), (2, 14.4, 9, great()), (2, -14, 26, four()), (3, -6, 0, gate(8.6, 14.6, 14, 18.8, 'brown')), (3, -15.4, 23, four()), (3, 3.4, 23, four(False))])]),
    'cbthouse04': dict(wall=SANDY * .98, brick=rgb(152, 110, 72), blocks=[
        dict(plan=CUBE(-36, 9, -20, 20), roof=25.5, top=29.5, tar=rgb(122, 98, 60), open=[(0, -13.5, 0, gate(10, 17.6, 14.2, 21.4, fan=.62, cut=(rgb(96, 70, 62), rgb(196, 178, 160), rgb(138, 104, 92)))), (2, -13.5, 0, gate(10, 17.6, 14.2, 21.4, fan=.62, cut=(rgb(96, 70, 62), rgb(196, 178, 160), rgb(138, 104, 92)))), (0, 3.6, 8.4, four()), (0, -31, 8.4, four(False)), (2, 3.6, 8.4, four(False)), (2, -31, 8.4, four()), (3, 0, 0, gate(8, 13, 13, 16.6, 'brown')), (1, 14.6, 17, four()), (1, -14.6, 17, four(False))]),
        dict(plan=[(8.4, -9.8), (39.7, -9.8), (39.7, 9.8), (8.4, 9.8)], roof=17.4, top=19.9, tar=rgb(122, 98, 60), wing=True, open=[(0, 24.4, 0, arcade(11, 12.6, 13.6, 28.6, 15.8, 2, True)), (2, 24.4, 0, arcade(11, 12.6, 13.6, 28.6, 15.8, 2, True)), (1, 0, 0, blind(10, 12.6, 14, 15.6))])]),
    'cbthouse08': dict(wall=ASHLAR, brick=rgb(150, 138, 110), points=768, stone=True, blocks=[
        dict(plan=[(-56, -.4), (-33, -.4), (-33, -36), (-25, -44), (23.6, -44), (31.6, -36), (31.6, -.4), (55.4, -.4), (55.4, 39.8), (-56, 39.8)], roof=30, top=35.5, tar=rgb(104, 102, 74), heavy=True, open=[(0, -44.6, 0, bays()), (1, -18, 0, bays(False)), (3, -12.6, 0, bays()), (3, 10.8, 0, bays()), (5, -18, 0, bays()), (6, 43.4, 0, bays(False)), (7, 9.6, 0, bays()), (7, 29.6, 0, bays())] + [(8, x, 0, bays(i % 3 != 1)) for i, x in enumerate((46, 27.4, 9, -9.6, -28, -46.6))] + [(9, 9.6, 0, bays(False)), (9, 29.6, 0, bays())])]),
}
# What is broken. hurt: (block, x, y, radius, down to); holes: (block, outline); fallen: (radius of the walls that are gone ..), slabs: (x, y, z, long, wide, leans along x, along y, turned)
R = ragged
STATES = {
    ('cbthouse07', 'damaged'): dict(hurt=[(1, 53, -26.2, 9, 27), (1, 9, 14.2, 6, 31), (0, -54, -25.8, 8, 13), (0, -2, 13.8, 5, 18)], holes=[(1, R(27, -9, (7.5, 6), 4, 12)), (0, R(-37, -10, (7, 5), 7, 11))], scars=[(30, 14.2, 27, 5), (-8, -25.8, 17, 4.5), (53, 6, 15, 5), (-26, 8.2, 20, 4)], soot=[(27, -9, 36, 15), (50, -23, 34, 14), (-37, -10, 22, 14), (-51, -23, 18, 12), (30, 15, 30, 12), (-8, -27, 19, 10), (54, 6, 18, 11), (-2, 12, 22, 9), (12, 12, 37, 9), (-26, 8, 22, 9)], strewn=[(55, -28, (7, 6), 2.8, 15), (-56, -27, (7, 6), 2.4, 14), (-3, 17, (6, 4), 1.6, 9)]),
    ('cbthouse07', 'ruin'): dict(hurt=[(1, 53, -26.2, 8, 29), (0, -54, 8.2, 13, 8), (0, -33, -25.8, 5, 18)], holes=[(1, R(27, -9, (8, 6), 4, 14)), (0, R(-36, -9, (8, 6), 7, 12))], scars=[(38, 14.2, 16, 5), (53, 4, 20, 5.5), (-22, -25.8, 16, 4.5)], soot=[(27, -9, 36, 23), (47, -22, 30, 20), (-37, -10, 21, 21), (-51, -20, 16, 16), (20, 14, 30, 15), (-7, -26, 18, 13), (54, 6, 24, 13), (-33, 8, 18, 12), (38, 15, 20, 11), (-10, 6, 21, 10)], strewn=[(54, -28, (12, 9), 4.4, 24), (-57, -22, (8, 11), 3.4, 20), (19, 18, (10, 5), 2.8, 14), (-7, -29, (8, 4), 2.2, 12), (-33, 11, (8, 4), 1.9, 10)]),
    ('cbthouse07', 'rubble'): dict(low=[(0, 17), (1, 25)], hurt=[(1, 53, -26.2, 34, 3), (1, 22, 14.2, 20, 5), (0, -6, -25.8, 32, 2.5), (0, -36, 8.2, 18, 3), (0, 4, 13.8, 20, 3)], slabs=[(28, -6, 9, 26, 20, 14, -9, 20), (-20, -8, 5.6, 24, 17, -12, 8, -15), (-42, -8, 5, 15, 17, 9, 12, 40)], strewn=[(28, -6, (19, 17), 8, 44), (-20, -8, (19, 14), 5, 34), (-44, -10, (11, 13), 4.4, 22), (54, -28, (10, 8), 3, 16), (10, 17, (12, 5), 2.4, 12)], soot=[(28, -6, 8, 22), (14, 8, 20, 13), (-20, -8, 5, 18), (-48, -14, 10, 14), (48, 10, 14, 12)], doors=[(33, -24, 2, 20, 12, 'blue'), (-24, -27, 1.4, 80, -10, 'blue'), (40, 2, 8, 130, 20, 'blue')]),
    ('cbthouse06', 'damaged'): dict(hurt=[(0, -30.8, -19.3, 8, 13), (0, 30.8, 19.2, 9, 12), (0, 2, -13.6, 5, 20.2)], holes=[(0, R(14, 3, (8, 6), 4, 12)), (0, R(-16, 8, (4, 3.4), 7, 9))], scars=[(-14, 19.2, 18, 4.5), (-30.8, 10, 14, 4.5)], soot=[(14, 3, 22, 17), (-27, -16, 20, 14), (27, 16, 20, 15), (-16, 8, 22, 9), (2, -14, 22, 10), (-14, 20, 20, 10), (-31, 10, 17, 10), (20, -14, 12, 8)], strewn=[(32, 21, (7, 6), 2.6, 15), (-32, -21, (7, 6), 2.2, 13), (2, -16.5, (5, 3), 1.4, 8)]),
    ('cbthouse06', 'ruin'): dict(hurt=[(0, -30.8, -19.3, 7, 14), (0, 30.8, 19.2, 14, 7), (0, -10, 19.2, 6, 15)], holes=[(0, R(15, 4, (8.4, 6.4), 4, 13))], scars=[(20, -13.6, 18, 4)], soot=[(15, 5, 21, 24), (-25, -8, 20, 20), (27, 15, 16, 18), (3, -14, 18, 13), (-10, 19, 19, 13), (21, -14, 19, 11), (-8, 4, 22, 14)], strewn=[(31, 22, (11, 8), 3.8, 22), (-33, -12, (7, 11), 3.2, 18), (4, -17, (8, 4), 2, 11), (-10, 22, (8, 4), 2, 11)]),
    ('cbthouse06', 'rubble'): dict(low=[(0, 21)], hurt=[(0, 30.8, 19.2, 34, 2.5), (0, -6, -19, 15, 3), (0, -14, 19.2, 15, 3)], slabs=[(10, 3, 5.4, 25, 18, 10, -9, 15), (-16, 2, 5, 17, 20, -12, 8, -25)], strewn=[(10, 2, (18, 14), 5.4, 36), (-16, 1, (13, 13), 4.6, 26), (30, 21, (10, 8), 2.8, 16), (-6, -20, (10, 6), 2.4, 12)], soot=[(8, 2, 6, 19), (-22, -10, 14, 13), (24, -10, 14, 11), (-26, 14, 8, 11)], doors=[(4, 21, 1.6, 10, 14, 'blue'), (-2, -2, 6, 60, -16, 'blue')]),
    ('cbthouse10', 'damaged'): dict(hurt=[(0, 22.2, -26.2, 10, 25), (0, -22.4, 14.2, 8, 29), (0, -22.4, -18, 5, 33)], holes=[(0, R(1, -2, (8, 6.6), 4, 12))], scars=[(4, 14.2, 29, 4.6), (22.2, 8, 17, 5), (-10, -26.2, 27, 4.6)], soot=[(1, -2, 36, 17), (19, -23, 33, 15), (-20, 12, 35, 13), (4, 15, 32, 11), (23, 8, 20, 12), (-10, -27, 30, 11), (-22, -18, 36, 9), (8, -27, 12, 8)], strewn=[(24, -28.5, (8, 7), 3, 17), (-24, 16, (6, 6), 2.2, 12)]),
    ('cbthouse10', 'ruin'): dict(hurt=[(0, 22.2, 14.2, 12, 20)], holes=[(0, R(2, -3, (8.4, 6.6), 4, 14))], scars=[(12, 14.2, 15, 5), (4, -26.2, 31, 3.6)], soot=[(2, -3, 35, 20), (18, -20, 30, 21), (-17, 12, 30, 19), (12, 15, 20, 12), (4, -27, 34, 12), (-23, -8, 24, 12), (4, -27, 14, 10)], strewn=[(25, -25, (10, 11), 4.6, 26), (-19, 18, (10, 6), 3.2, 17), (-25, -20, (4, 7), 1.8, 9)]),
    ('cbthouse10', 'rubble'): dict(low=[(0, 27)], hurt=[(0, 22.2, -26.2, 36, 3), (0, -4, 14.2, 15, 7), (0, -22.4, -26.2, 9, 12)], slabs=[(0, -4, 10, 27, 20, 13, -11, 20), (10, -16, 6, 15, 17, -14, 12, -30)], strewn=[(0, -6, (18, 16), 9, 46), (20, -26, (11, 9), 4, 22), (-4, 17, (12, 5), 2.6, 13)], soot=[(0, -6, 9, 22), (-18, 8, 20, 14), (14, 10, 14, 12)], doors=[(6, -28, 2, 20, 12, 'brown'), (4, 4, 10, 110, -18, 'brown')]),
    ('cbthouse04', 'damaged'): dict(hurt=[(0, -36, -20, 9, 18), (0, 9, 20, 7, 21), (1, 39.7, 9.8, 8, 8)], holes=[(0, R(-1, -9, (7, 6), 4, 12)), (1, R(29, 1, (5, 4), 7, 10))], scars=[(-26, 20, 21, 4.6), (-36, 12, 15, 4.6), (16, -9.8, 15, 3.4)], soot=[(-1, -9, 26, 15), (-33, -17, 25, 14), (7, 18, 26, 12), (30, 2, 18, 13), (38, 9, 14, 11), (-26, 21, 24, 11), (-37, 12, 18, 10), (16, -10, 17, 8), (-20, 6, 26, 8)], strewn=[(-38, -22, (7, 6), 2.8, 15), (41, 11, (6, 6), 2, 12), (11, 22, (5, 4), 1.6, 8)]),
    ('cbthouse04', 'ruin'): dict(hurt=[(0, -36, -20, 8, 19), (0, 4, 20, 10, 13), (1, 39.7, 9.8, 8, 7)], holes=[(0, R(-4, -6, (8, 6.4), 4, 13)), (1, R(26, -1, (5, 4), 7, 10))], scars=[(-24, 20, 20, 4.6)], soot=[(-4, -6, 26, 23), (-31, -15, 22, 19), (4, 18, 24, 17), (30, 1, 17, 19), (38, 6, 10, 13), (-24, 21, 23, 12), (9, -19, 24, 12)], strewn=[(-38, -17, (8, 11), 4, 22), (4, 23, (11, 5), 2.8, 15), (41, 7, (7, 9), 2.8, 16), (11, -22, (6, 5), 2, 10)]),
    ('cbthouse04', 'rubble'): dict(low=[(0, 23), (1, 13)], hurt=[(0, -36, -20, 24, 3), (0, 9, 6, 26, 4), (1, 39.7, 0, 24, 2)], slabs=[(-12, 0, 8, 25, 20, -12, 10, 15), (22, 0, 4, 17, 13, 9, -6, -12)], strewn=[(-13, 0, (20, 17), 7.4, 42), (22, 0, (14, 9), 3.8, 22), (-36, -22, (10, 8), 3, 16), (8, 21, (10, 6), 2.8, 13)], soot=[(-12, 0, 8, 22), (-28, 14, 17, 13), (24, 0, 4, 13), (0, -18, 12, 10)], doors=[(-13, -23, 1.6, 12, 12, 'blue'), (-18, 6, 8.4, 70, -16, 'blue')]),
    ('cbthouse08', 'damaged'): dict(hurt=[(0, -56, 39.8, 11, 18), (0, 31.6, -36, 8, 22), (0, 55.4, 14, 7, 25), (0, -33, -14, 6, 25)], holes=[(0, R(-15, -14, (9, 7), 4, 13)), (0, R(16, 12, (6, 5), 7, 10))], scars=[(-8, 39.8, 24, 5.4), (0, -44, 26, 5), (40, 39.8, 18, 5)], soot=[(-15, -14, 31, 20), (-51, 35, 28, 19), (28, -36, 28, 15), (55, 14, 30, 13), (16, 12, 31, 13), (-8, 41, 27, 13), (0, -45, 29, 12), (-33, -14, 30, 11), (40, 41, 21, 12)], strewn=[(-58, 42, (10, 8), 3.4, 20), (34, -39, (8, 7), 2.6, 14), (58, 14, (5, 8), 2, 11)]),
    ('cbthouse08', 'ruin'): dict(hurt=[(0, -56, 36, 17, 12), (0, 31.6, -36, 11, 15), (0, 55.4, 18, 10, 18), (0, 10, 39.8, 8, 22)], holes=[(0, R(-15, -14, (11, 9), 4, 15)), (0, R(22, 14, (7, 5), 3, 11))], scars=[(-20, 39.8, 20, 5.4)], soot=[(-15, -14, 30, 30), (-47, 30, 26, 28), (12, -32, 28, 22), (50, 16, 28, 20), (22, 14, 30, 16), (-20, 41, 24, 14), (10, 39, 30, 15), (-33, -12, 26, 15)], strewn=[(-57, 38, (14, 12), 5, 32), (14, -47, (14, 7), 3.6, 22), (58, 18, (7, 12), 3, 18), (-36, -12, (6, 9), 2.6, 14), (10, 43, (9, 4), 2, 10)]),
    ('cbthouse08', 'rubble'): dict(low=[(0, 24)], hurt=[(0, -56, 30, 42, 3), (0, 10, -44, 42, 3), (0, 48, 2, 24, 3)], slabs=[(-22, 18, 8, 34, 26, 9, -10, 15), (6, -20, 8, 28, 24, -12, 9, -20), (34, 20, 7, 22, 24, 9, 12, 35)], strewn=[(-26, 18, (28, 18), 7.4, 54), (2, -20, (24, 20), 7.4, 50), (36, 18, (16, 16), 6.6, 34), (-56, 34, (10, 12), 3, 20), (8, -46, (15, 7), 2.8, 18)], soot=[(-22, 16, 8, 26), (4, -20, 8, 24), (36, 18, 8, 18), (30, 36, 18, 14), (0, 38, 14, 14)], doors=[(12, -42, 2, 15, 12, 'brown'), (-40, 4, 3, 70, -12, 'brown')]),
}
# How a ruin gives way: lines along x and y, and at their crossings how far its top has come down, one row for each y, from the front to the back. high: the heights at which it folds; to: the height at which all of that is reached, a number or f(x); aside(x, y, h): how far it is pushed aside, h: 0 at the ground to 1 at the top
hump = lambda h: math.sin(math.pi * min(h, 1.))
GIVES = {
    'cbthouse10': dict(xs=(-22.5, -9, 8, 22.3), ys=(-26.3, -12, 2, 14.3), rows=((-5, -9, -9.5, -7), (-3.5, -7.5, -8, -5.5), (-3, -6, -6, -2.5), (-4, -3, -2, -3)), high=(0, 10, 22, 35.5, 40), to=36., aside=lambda x, y, h: (1.5 * h + 3.2 * hump(h) * (abs(x) < 12), -3. * hump(h) * (y < -20) * (1 - abs(x - 4) / 30))),
    'cbthouse07': dict(xs=(-54, -38, -22, -8, 9.2, 22, 38, 53), ys=(-26.3, -14, 0, 14.2), rows=((-4, -3.5, -2, -1.5, -1.5, -4.5, -9, -5.5), (-2, -6, -6.5, -2.5, -2.5, -6, -8, -5), (-2.5, -6, -6.5, -2.5, -2.5, -5, -5.5, -3), (-4, -4.5, -5, -2.5, -2, -3.5, -4, -3)), high=(0, 10, 21, 24.5, 35.5, 40), to=lambda x: 22. if x < 9 else 36., aside=lambda x, y, h: ((-2.2 * h - 3. * hump(h) * (20 < x < 40)) * (x > 9) + 1.6 * hump(h) * (x < 9), -2.6 * hump(h) * (y < -20) * (x > 20))),
    'cbthouse06': dict(xs=(-30.8, -6.2, 12, 30.8), ys=(-19.3, -13.6, 4, 19.2), rows=((-5.5, -1.5, -3, -2), (-4.5, -2, -5, -2), (-2, -4.5, -6, -2.5), (-3.5, -2, -1.5, -5)), high=(0, 9, 21, 25), to=22., aside=lambda x, y, h: (2. * h, 1.6 * hump(h) * (y < -10))),
    'cbthouse04': dict(xs=(-36, -20, -4, 8.8, 24, 39.7), ys=(-20, -9.8, 4, 20), rows=((-3.5, -5, -7.5, -6, -4, -6), (-3.5, -8, -8, -5, -4, -7), (-3, -5, -5, -3, -5.5, -3.5), (-4, -3, -2, -1.5, -1.5, -1.5)), high=(0, 9, 19.9, 29.5), to=lambda x: 28. if x < 9 else 19., aside=lambda x, y, h: (-2. * h * (x < 10) + 2.2 * hump(h) * (-25 < x < 0), -2. * hump(h) * (y < -15))),
    'cbthouse08': dict(xs=(-56, -33, -14, 10, 31.6, 55.4), ys=(-44, -30, -14, 0, 20, 39.8), rows=((-1, -1, -3, -5, -6.5, -4), (-2, -2, -3, -4.5, -5, -3), (-3, -2, -4, -3.5, -2.5, -1.5), (-4, -3, -3.5, -3.5, -2, -1), (-4, -4.5, -5.5, -6, -4, -1), (-1, -2, -3.5, -5, -5.5, -7)), high=(0, 12, 24, 30, 36), to=33., aside=lambda x, y, h: (-1.4 * h, -2. * hump(h) * (y < -30))),
}
def collapse(b, house):
    """Bends the whole house as `GIVES` says"""
    G = GIVES[house]; T = table(G['xs'], G['ys'], *G['rows'])
    def f(x, y, z): h = max(z, 0) / (G['to'](x) if callable(G['to']) else G['to']); return (*G['aside'](x, y, h), T(x, y) * min(h, 1.1))
    gives(b, G['xs'], G['ys'], G['high'], f, .35, 3)
# What is not solid in some of the game's models and goes all the same: walls with holes painted in them, bits on the ground. whole, damaged, ruin, rubble
GONE = {house: dict(zip(('whole', 'damaged', 'ruin', 'rubble'), (q.split(',') for q in parts))) for house, parts in {
    'cbthouse07': ('06_,OBJECT01,OBJECT02,STAIRS,PLANE01', '06_,OBJECT01,STAIRS,PLANE01', 'OBJECT01,PLANE01,PLANE03,WALL', 'OBJECT10,OBJECT14,PLANE04'), 'cbthouse06': ('06,06_2,PLANE01,OBJECT03', 'OBJECT02,PLANE01', '06,06_DBRIS,OBJECT01', 'BOX02,CYLINDER01,OBJECT01,OBJECT04'), 'cbthouse10': ('PLANE01', 'PLANE01', 'PLANE01', 'OBJECT02,PLANE01'),
    'cbthouse04': ('PLANE01,TRANS,MESH01,OBJECT01,OBJECT03,SIDE', 'DAMAGE BITS03,OBJECT01,OBJECT03,PLANE01,SIDE,TRANS', 'MESH01,MESH02,OBJECT02,PLANE01,PLANE02', 'CYLINDER03,MESH01,OBJECT01,OBJECT08,PLANE02'), 'cbthouse08': ('PLANE01', 'PLANE01', 'DBRIS', 'PLANE05,PLANE07')}.items()}

def ashlar(c):
    """Courses of large pale stones that one only half sees"""
    row = np.floor(c.s / 3.4); up = np.abs(c.N[:, 2]) < .6; c.col = c.col * (1 + up * (.10 * men.noise(np.c_[np.floor(c.t / 6.4 + .5 * (row % 2)), row, row * 0] * 1., 1.37, 4) - .05))[:, None]; joints(c, (3.4, c.s, 0), (6.4, c.t + 3.2 * (row % 2), 0), dark=.10, wide=.2)
def coursed(c):
    """Courses of small stones that show through worn plaster, in clouds: here one sees them, there not"""
    row = np.floor(c.s / 2.1); up = np.abs(c.N[:, 2]) < .6; seen = up * step(.36, .58, cloud(c.P * V(1, 1, 1.4), .09, 33, 3)); q = np.c_[np.floor(c.t / 4.6 + .5 * (row % 2)), row, row * 0] * 1.; near = np.minimum(np.abs(c.s / 2.1 - np.round(c.s / 2.1)) * 2.1, np.abs(c.t / 4.6 + .5 * (row % 2) - np.round(c.t / 4.6 + .5 * (row % 2))) * 4.6)
    c.col = c.col * (1 + seen * (.17 * men.noise(q, 1.37, 6) - .06) - .12 * seen * step(.24, .1, near))[:, None]
def fitted(b, B, P, z, hurt):
    """The openings of one block that its broken wall still has, and the frames round them"""
    every, frames = [], []
    for side, x, low, K in B['open']:
        d = P[(side + 1) % len(P)] - P[side]; k = 0 if abs(d[0]) > abs(d[1]) else 1; at = (x - P[side][k]) * np.sign(d[k]); mine = [opening(side, at + q.at, q.wide, low + q.low, low + q.high, q.arch, K['deep'], K['fill'](b), K.get('frame', 0.)) for q in K['holes']]
        if K['size'] is not None and not left(P, z, [opening(side, at, K['size'][0], low, low + K['size'][1])], hurt): mine = mine if b.state == 'damaged' else mine[:0]; every += mine; continue
        every += mine; K['size'] is not None and frames.append((K, spot(P, z, side, at, low), (side, at - K['size'][0] / 2, at + K['size'][0] / 2) if low == 0 else None))
    return left(P, z, every, hurt), frames
def below(c): c.lay(c.all, rgb(30, 26, 21)); blotch(c, 1.3, .7, .15, 4); c.lies -= 1
def block(b, K, B, hurt, holes, scars, top=None, whole=True):
    P = flatly(B['plan']); cap = top or B['top']; z = (-2, cap - (.8 if whole else 0)); openings, frames = fitted(b, B, P, z, hurt); coat = plastered(K['wall'], cap - 1, 5, K.get('bare', .3 if K.get('stone') else .55), K['brick'], 1.22, None, .36, .5); skin = lambda c: (coat(c), (ashlar if K.get('stone') else coursed)(c)); deep = 1.2 if not whole else min(B['roof'] - 9, 17) if b.hurt else B['roof']
    b.walls(P, z, 1.3, openings, hurt, low=deep, w=.6, paint=torn(skin, hurt, cap, K['brick'], scars) if b.hurt else skin, inside=within(plastered(K['wall'] * .7, bare=.4, brick=K['brick']), B['roof'] if whole else -9), trim=mix(K['wall'], rgb(222, 212, 184), .55), sharp=1.25)
    groups = {}; [groups.setdefault(id(k), (k, []))[1].append(M) for k, M, _ in frames]; same = {}
    for k, at in groups.values(): key = (k['size'], id(k.get('skin')), k.get('one', INDIGO).tobytes(), len(k['holes']), k['holes'][0].wide); same.setdefault(key, (k, []))[1].extend(at)
    for k, at in same.values(): surround(b, at, *k['size'], k['holes'], k.get('one', INDIGO), k.get('two', MILK), edge=k.get('edge', 1.7), skin=k.get('skin'))
    tile = glazed_tiles(rgb(70, 72, 88), rgb(188, 180, 166), 2.2)
    if B.get('foot'): foot_(b, P, B['foot'], .45, [q for _, _, q in frames if q], hurt, cap, tile)
    if not whole: return
    if B.get('band'): storey(b, shrink(P, -.3), B['band'], .8, hurt, cap, paint=glazed_tiles(rgb(70, 66, 70), rgb(146, 138, 130), 2.2), w=.15)
    if B.get('heavy'):
        for h, out, paint in (((30.6, 34.9), .9, None),): storey(b, shrink(P, -out), h, out + .6, hurt, cap, paint=lambda c: (aged(K['wall'] * 1.1)(c), ashlar(c)), w=.35)
        n = len(P); posts = []
        for i in range(n):
            d = P[(i + 1) % n] - P[i]; l = np.linalg.norm(d); k = {0: (1.7, 21), 1: (1.9, 33.7), 3: (1.9, 24.3, 46.7), 5: (1.9, 33.7), 6: (1.7, 22), 7: (1.9, 20, 38.3), 9: (1.9, 20, 38.3)}.get(i, ()) if i != 8 else (1.9, 18.6, 37.2, 55.7, 74.2, 92.6, 109.5); posts += [spot(P, z, i, a, 0) for a in k]
        posts = [M for M in posts if all(np.hypot(M[0, 3] - x, M[1, 3] - y) > r * .8 for x, y, r, h in hurt)]; standing(b, posts, (-1.7, 1.7), (-1.5, 30.8), (-.3, 1.2), lambda c: (aged(K['wall'] * 1.1)(c), ashlar(c), np.multiply(c.col, 1.22, out=c.col)), .25, fine=1.)
    roof_of(b, P, B['roof'], cap + (.15 if B.get('band') else 0), 1.5 if not B.get('heavy') else 2., hurt, holes, tarred(B['tar'], 6, (13, 2), bare=0.), (rgb(98, 94, 98) if B.get('band') else K['wall'] * .99 if B.get('heavy') else None), over=.35 if not B.get('heavy') else .9)
    if b.hurt: b.floor(bitten(shrink(P, 1.3), reach(hurt, deep, cap, .9), 5), deep, below, fine=.4); b.floor(shrink(P, 1.3), .4, below, fine=.3); [pile(b, (*h.mean(0), deep), np.ptp(h, axis=0) * .48, 3.6, K['wall'] * .26, 8 + i, 9) for i, h in enumerate(holes)]
def make(house, state='whole'):
    K, H = HOUSES[house], STATES.get((house, state), {}); b = House(house, plastered(K['wall'], brick=K['brick']), state, GONE[house][state], K.get('points', 512)); b.soot = [(x, y, z, r * (.88 if state != 'damaged' else 1)) for x, y, z, r in H.get('soot', [])]; strewn(b, [(x, y, r, high, int(n * (1 if state == 'damaged' else .62) * (.55 if b.points > 512 else 1))) for x, y, r, high, n in H.get('strewn', [])], K['wall'] * .82); scars = H.get('scars', []); low = dict(H.get('low', []))
    for i, B in enumerate(K['blocks']):
        hurt = [q[1:] for q in H.get('hurt', []) if q[0] == i]; block(b, K, B, hurt, [q[1] for q in H.get('holes', []) if q[0] == i], scars, low.get(i), state != 'rubble'); P = flatly(B['plan'])
        if state != 'rubble': b.casts(shrink(P, .8), (0, B['top'] - 2.5))
    if state == 'rubble': return fallen(b, K, H)
    {'cbthouse07': stairs_house, 'cbthouse06': low_house, 'cbthouse10': pale_cube, 'cbthouse04': ladder_house, 'cbthouse08': great_house}[house](b, K, H, state == 'ruin')
    if b.hurt: grimy(b, K['blocks'][0]['top'] if len(K['blocks']) == 1 else lambda P: np.where((P[:, 0] > 9) == (house == 'cbthouse07'), max(B['top'] for B in K['blocks']), min(B['top'] for B in K['blocks'])), (.6 if state == 'ruin' else .5) * (.65 if K.get('stone') else 1), 1. if state == 'ruin' and not K.get('stone') else .76)
    if state == 'ruin': collapse(b, house)
    return b

# ---------------------------------------------------------------- what each has for itself
def paved(b, x, y):
    def paint(c): glazed_tiles(rgb(146, 146, 126), rgb(112, 128, 136), 4.4)(c); c.lay(.4 * step(.5, .7, cloud(c.P, .1, 3, 3)), EARTH * .9); c.lies += .2
    b.slab(box(*x, *y), .5, 1.5, paint, w=.15, fine=.9)
def stairs_house(b, K, H, ruin):
    paved(b, (15, 47), (14, 26.8)); n = 8; step_ = lambda i: b.box((-7.6 + 2.05 * i, -7.6 + 2.05 * (i + 1) + (.6 if i < n - 1 else .9)), (-9, -1.2), (20.6, 21 + 2.05 * (i + 1)), plaster(SANDY * .88), w=.2, fine=.8)
    [step_(i) for i in range(n) if not (ruin and i in (2, 3))]
    ruin or bench(b, (-45.5, -15.4, 21)); bench(b, (40.6, -15.6, 35.5)) if not b.hurt else None
    b.hurt or barrel(b, (-50, 3.6, 21), 2.1, 3.3, ZINC * .8)
def low_house(b, K, H, ruin):
    ruin or bench(b, (22.5, 9.6, 21), turn=3)
    if not b.hurt: drums(b, [(-26.5, 14.4, 21)], rgb(116, 82, 58), 1.5, 3, True); washing(b, (-25, 2, 21), (-7, 9, 21), 3.6, [(2, 3.4, 2.6), (7.4, 4.6, 2.9), (13.6, 2.4, 2.2)], seed=6, colours=(rgb(150, 138, 112), rgb(96, 84, 66), rgb(132, 104, 80)))
def pale_cube(b, K, H, ruin):
    paved(b, (-15, 16), (-39.6, -26.4)); ruin or b.hurt or bench(b, (9.6, -15.4, 35.5))
    if not b.hurt: barrel(b, (-17.6, 9.6, 35.5), 2.3, 3.5, ZINC * .85)
def canopy_(b, M, wide, deep, drop):
    """A small roof of tiles over a door: M: its upper edge at the wall, as of `spot`"""
    stripes_ = lambda c: (c.lay(c.all, rgb(166, 124, 100), .8), c.lay(step(.45, .55, ridges(c.a, 3.)), rgb(190, 168, 138)), np.multiply(c.col, (.9 + .14 * ridges(c.a, 1.5))[:, None], out=c.col), c.lay(.4 * (c.LN[:, 1] < -.5), DARK)); b.share(solid([[(x, y, o) for o, y in ((-.3, 0), (deep, -drop), (deep, -drop - .9), (-.3, -1.4))] for x in (-wide / 2, wide / 2)], .12), stripes_, M)
def ladder_house(b, K, H, ruin):
    P = flatly(K['blocks'][0]['plan']); z = (-2, 28.7); at = [spot(P, z, 0, 22.5, 29.2), spot(P, z, 2, 22.5, 29.2)]; canopy_(b, at if not ruin else at[:1], 26.6, 3.9, 2.5); canopy_(b, [spot(P, z, 3, 20, 20.6)], 18.6, 3.7, 2)
    tile = glazed_tiles(pitch=2.2); standing(b, [put((x, y, 0), turned(('z', t)) @ about('x', 90)) for y, t in ((-20, 0), (20, 180)) for x in (-22.8, -4.2) if not (ruin and (x, y) == (-4.2, 20))], (-2, 2), (-1.5, 26.6), (-.3, 2.5), tile, .25, fine=1.)
    if not ruin: b.ladder((17.4, 0, 17.4), (7.4, 0, 31.6), 5, TIMBER * .8, 2.2); bench(b, (-21.5, 7.4, 25.5)) if not b.hurt else None
    for x, y, t in ((-31, -20, 0), (3.6, -20, 0), (3.6, 20, 180), (-31, 20, 180)): b.hurt or standing(b, [put((x, y, 7.2), turned(('z', t)) @ about('x', 90))], (-2.5, 2.5), (-1.5, 0), (-.1, 1.5), lambda c: (c.lay(c.all, TERRA * 1.1), c.lay(step(.4, .6, c.LN[:, 1]), rgb(72, 88, 44))), .15)
    if not b.hurt: washing(b, (-31, 12, 25.5), (-10, 15, 25.5), 4.4, [(2, 4.4, 3.2), (7.6, 2.6, 2.8), (12.4, 3.6, 3.)], seed=8, colours=(CREAM * .9, rgb(110, 126, 132)))
def great_house(b, K, H, ruin):
    if not ruin:
        b.walls(box(23.4, 31.6, 15.6, 24.4), (29.8, 38.6), .6, [opening(0, 4.1, 3.6, 30, 36.6, 0., .5, leaf(3.6, 6.6, 'grey', 1), .3)], paint=corrugated(ZINC * .72, 1.6), w=.15); tin(b, [(33, 14.4, 38.2), (33, 25.6, 38.2), (22, 25.6, 39.6), (22, 14.4, 39.6)], 3, 1, seed=3, rust=.6); b.box((15, 22), (16, 23.6), (30, 34.4), lambda c: (c.lay(c.all, rgb(142, 130, 124)), blotch(c, 1.15, .8, .3, 3)), top=.5, w=.5)
        bench(b, (-30, 25, 30), (8, 4, 3))
    if not b.hurt:
        cooler(b, (44, 30, 30), (6.4, 5.4, 3.6), 90); cooler(b, (44, 21, 30), (6.4, 5.4, 3.6), 90)
        for x, y in ((10, -36), (16.6, -36)): hatch(b, (x, y, 30), 4.6, 1.6)
def fallen(b, K, H):
    """What is left: stumps of its walls with the frames of some doors, heaps in which pieces of the roof and its beams lie, and its doors by whose colour one knows it"""
    tar = tarred(K['blocks'][0]['tar'], 6, (13, 2)); g = np.random.default_rng(5)
    for B in K['blocks']: b.floor(shrink(flatly(B['plan']), 1.3), .35, lambda c: (c.lay(c.all, K['wall'] * .66), blotch(c, 1.2, .7, .2, 4)), fine=.35)
    for i, (x, y, z, l, w, tx, ty, t) in enumerate(H['slabs']): o = ragged(0, 0, (l / 2, w / 2), 3 + i, 11, .25); b.add(solid([np.c_[o, np.full(len(o), h)] for h in (-1., 0)], .12), lambda c: (tar(c), c.lay(c.LN[:, 2] < .5, K['brick'] * .8)), put((x, y, z), turned(('x', tx), ('y', ty), ('z', t)))); b.rods([((x + a * l * .5, y + k * w * .3, z - 2), (x + a * l * .5 + g.uniform(-4, 9), y + k * w * .3 + g.uniform(-6, 6), z + g.uniform(4, 8))) for a, k in ((-.8, 1), (.5, -1), (.9, .8))], .5, TIMBER * .7, 5)
    for x, y, z, t, lean, colour in H['doors']: b.box((-2.8, 2.8), (-6.4, 6.4), (0, .5), lambda c: leaf(5.6, 12.8, colour, 1)(c, c.a + 2.8, c.b + 6.4), at=[put((x, y, z), turned(('x', lean), ('y', lean * .4), ('z', t)))], w=.1)
    for x, y, r, high, n in H['strewn'][:2]: b.casts(box(x - r[0] * .6, x + r[0] * .6, y - r[1] * .6, y + r[1] * .6), (0, high * .6))
    return b
