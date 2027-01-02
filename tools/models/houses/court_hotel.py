# The great hotel of Hong Kong (AsianMegaHotel01): a broad plinth of three banded storeys, on it seven towers of unlike height right round a court, all in one dress: rows of red-brown windows between pale lines; the court a deck with a place for cars, ducts and fans; over the way in a pale frame as wide as the gap between the towers
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnhongk02', False, 'gd'); PALE_, PANE, ROOF_, EDGE_, DECK, DOOR, GREY = rgb(238, 228, 202), rgb(132, 100, 90), rgb(150, 139, 122), rgb(98, 84, 74), rgb(136, 129, 120), rgb(112, 76, 54), rgb(112, 122, 112)
PLINTH = [(-171, -126), (172, -126), (182, -116), (182, 66), (121, 126), (-153, 126), (-181, 76), (-181, -116)]
TOWERS = {'nw': ([(-179, 5.2), (-130, 5.2), (-110, 25), (-90, 75), (-99, 125), (-152, 125), (-179.5, 75.6)], 147), 'w': ([(-179, 4.8), (-179, -65), (-120.4, -124), (-91, -75.4), (-130, -35), (-130, 4.8)], 117.4), 'sw': ([(-119.6, -124.2), (-50, -124.2), (-50, -75), (-90.2, -75)], 87), 's': ([(30, -124.2), (119.6, -124.2), (90.2, -75), (51, -75), (30, -94)], 57.2), 'se': ([(120.4, -124), (179, -65), (179, 4.8), (130, 4.8), (130, -35), (91, -75.4)], 77.4), 'e': ([(130, 5.2), (179, 5.2), (179, 64.4), (130, 54.4)], 97.3), 'ne': ([(10, 125), (10, 85), (101, 85), (130, 55.4), (179.4, 65.6), (121, 125)], 116.8)}
def rows(lit, seed):
    """Three storeys of windows: long panes between pale lines, the upright ones fainter"""
    def f(c, u, v, w, h):
        plaster(PALE_, seed)(c)
        for k in range(3): z = k * h / 3; glazed(c, u, v, (-.1, w + .1, z + 1.25, z + h / 3 + .05), (round(w / 4.6), 1), PANE, .5, mix(PALE_, PANE, .5), lit, PALE, seed + 7 * k, 1.2, .07, PALE_ * .8, .75, 2, .3, .14)
    return f
def plinth(door, seed):
    """Three storeys: below doors of brown slats and glass between pale posts, above them two dark bands"""
    def f(c, u, v, w, h):
        plaster(PALE_ * 1.06, seed, h, .35)(c); joints(c, (w / 2, u, 0), dark=.2)
        for z in (14.2, 22.2): glazed(c, u, v, (-.1, w + .1, z, z + 4.6), (round(w / 4.4), 1), rgb(72, 80, 76), .36, mix(PALE_, PANE, .6), .5, PALE, seed + z, 1.35)
        on = field(u, v, 1.6, w - 1.6, 0, 9.); c.lay(on, DOOR, .7); c.lay(.4 * on * ridges(v, 1.6), DARK)
        if not door: glazed(c, u, v, (1.6, w - 1.6, .3, 9), (4, 1), rgb(64, 70, 70), .4, PALE_ * .8, .9, PALE, seed, 1.5)
        c.lay(.5 * band(9., 9.8, v, .1), DARK)
    return f
TILES = {'a': (rows(.34, 3), None), 'b': (rows(.12, 5), None), 'c': (rows(.55, 8), None), 'p': (plinth(True, 3), None), 'P': (plinth(False, 5), None)}
def kind(k0): return lambda i, j, n, s: 'abbc'[int(dice(i, j, s, k0) * 3.99)]
def deck(c): concrete(DECK, (16, 16), None, 5)(c); blotch(c, 1.1, .8, .03, 7)
def cars(c):
    """A place for cars, its bays marked in yellow"""
    plaster(DECK * .62, 4)(c); x, y = c.x - 46, c.y - 12; e = np.minimum(42 - np.abs(x), 32 - np.abs(y)); c.lay(step(1.9, 1.5, e), DECK * 1.25); k = np.abs(((x + 3) / 6) % 1 - .5) * 6
    for y0, l in ((0, 7.4), (-25.4, 4.8), (25.4, 4.8)): c.lay(.85 * step(2.45, 2.6, k) * step(l, l - .4, np.abs(y - y0)) * (np.abs(x) < 37), rgb(192, 164, 66))
    c.lay(.85 * step(.6, .35, np.abs(y)) * (np.abs(x) < 37), rgb(192, 164, 66))
TOP = sheet(ROOF_, ROOF_ * .78, 4, .6); RIM = plaster(PALE_ * 1.04, 4)
BLOCKS = {'plinth': Block(PLINTH, [0, 30.4], lambda i, j, n, s: 'pP'[dice(i, j, 2) > .62], TILES, 18, deck, RIM, 3.4, rooms=False, inside=rgb(120, 108, 96))} | {k: Block(q if turning(flatly(q)) > 0 else q[::-1], [30.4 + (z - 30.4) * t for t in np.linspace(0, 1, round((z - 30.4) / 14.6) + 1)], kind(len(k) + ord(k[0])), TILES, 18, TOP, RIM, 3., seed=i + 3, inside=rgb(120, 106, 96), rooms=False) for i, (k, (q, z)) in enumerate(TOWERS.items())}
WOUNDS = {'damaged': dict(sw=[(-50, -78, 24, 54)], s=[(32, -120, 20, 34)], nw=[(-92, 74, 26, 112)], plinth=[(-10, -128, 26, 12)], e=[(178, 62, 18, 70)]), 'ruin': dict(sw=[(-52, -80, 44, 36)], s=[(36, -118, 40, 32)], nw=[(-96, 72, 50, 76)], w=[(-176, -60, 34, 70)], plinth=[(-10, -130, 40, 4)], se=[(104, -98, 30, 40)], ne=[(14, 88, 32, 60)])}
BURNT = {'damaged': [(-110, -124, 50, 17), (-179, -30, 80, 19), (-179, 40, 60, 19), (80, -124, 44, 17), (179, -30, 50, 17), (150, -95, 60, 14), (130, 20, 70, 14), (60, 86, 70, 17), (60, 125, 60, 19), (-130, 125, 70, 19), (-10, -40, 30, 26), (60, 20, 30, 17), (-60, 40, 30, 19), (-130, -60, 120, 14), (-140, 60, 150, 14), (150, -20, 80, 13), (60, 104, 120, 14), (-80, -126, 16, 13), (100, -126, 16, 13)], 'ruin': [(-110, -124, 60, 24), (-179, -30, 70, 24), (-179, 50, 70, 24), (80, -124, 44, 22), (179, -30, 50, 22), (150, -95, 60, 20), (130, 20, 70, 22), (70, 86, 80, 24), (60, 125, 60, 26), (-130, 125, 90, 26), (-10, -40, 30, 36), (60, 20, 30, 29), (-60, 40, 30, 33), (-140, -40, 120, 22), (-140, 90, 150, 22), (150, -20, 80, 19), (80, 104, 120, 22), (-90, -126, 16, 19), (110, -126, 16, 19), (150, 125, 20, 14)]}

def make(state='whole'):
    b, up = house('cbnhongk02', state, BLOCKS, WOUNDS, (PLINTH, None), BURNT.get(state, ()), dark=True, burns=.66, module=(18., 14.6), kinds=3, every=2, colour=PALE_ * .85)
    if state == 'rubble': strew(b, PLINTH, 60, 8, (1.8, 5)); coarsen(b, .55); return b
    b.floor(oblong(4, 88, -20, 44), 30.7, cars, fine=.5); ruin = state == 'ruin'; wood = rgb(160, 138, 100)
    frame = lambda c: (plaster(PALE_ * 1.1, 6, 38)(c), joints(c, (7, c.z, 0), dark=.14))
    if not ruin: b.bar((-72, -122.6, 31), (55.4, -122.6, 31), [(-6.4, 0), (6.4, 0), (6.4, 6.6), (-6.4, 6.6)], frame, w=.2, fine=.6) if state == 'whole' else [b.bar(a, e, [(-6.4, 0), (6.4, 0), (6.4, 6.6), (-6.4, 6.6)], frame, w=.2, fine=.6) for a, e in (((-72, -122.6, 31), (-22, -122.6, 24)), ((55.4, -122.6, 31), (2, -122.6, 20)))]
    else: [b.bar(a, e, [(-6.4, 0), (6.4, 0), (6.4, 6.6), (-6.4, 6.6)], frame, w=.2, fine=.6) for a, e in (((-72, -122.6, 31), (-34, -123, 14)), ((55.4, -122.6, 31), (20, -123, 9)), ((-22, -125, 2), (6, -119, 7)))]
    for x in (-68.4, 51.8): b.add(slabby((x - 3.6, x + 3.6), (-129, -116.2), (-1, 31)), frame, fine=.6); b.casts(oblong(x - 3, x + 3, -128.6, -117), (-1, 36))
    def unit_(who, x, y, turn=0):                                        # what stands on the roof of a tower: a long flat house, two boxes, a duct
        z = TOWERS[who][1]; d = V(math.cos(math.radians(turn)), math.sin(math.radians(turn)))
        if not up(who, x, y, 12): return
        plant(b, (x, y, z), (30, 12, 6.4), turn, GREY); p = V(x, y) + d * 20; up(who, *p, 6) and (plant(b, (*p, z), (8, 11, 4.6), turn, GREY * 1.15), duct(b, (*(V(x, y) + d * 12), z), (*(V(x, y) + d * 17), z), 4, 3.4))
    unit_('nw', -138, 104); unit_('nw', -152, 34, 90); unit_('w', -162, -24, 90); unit_('s', 66, -96); unit_('e', 158, 28, 90)
    for who, x, y, w, l, h, t, q in (('w', -119, -83, 11, 8, 5, -45, GREY), ('sw', -75, -98, 16, 8, 4, 0, wood), ('se', 118, -76, 9, 9, 4, 45, GREY), ('se', 143, -73, 9, 10, 5, 45, GREY), ('se', 163, -18, 5, 22, 3.4, 0, wood), ('ne', 128, 88, 22, 7, 4, -45, wood), ('ne', 46, 104, 18, 10, 5, 0, GREY), ('nw', -148, 58, 10, 10, 4, 0, GREY)): up(who, x, y, 8) and plant(b, (x, y, TOWERS[who][1]), (w, l, h), t, q)
    if not ruin: b.rods([((x, y, TOWERS[w][1] - 1), (x, y, TOWERS[w][1] + 27)) for w, x, y in (('nw', -145, 103), ('nw', -149, 96), ('ne', 29, 108.6), ('ne', 21.5, 113), ('ne', 44, 113))], .55, STEELY, 4)
    for x, y, w, l, h, t, q in ((-52, 26, 34, 24, 3.4, 0, GREY * .8), (-54, 26, 16, 10, 7.4, 0, GREY), (-26, -26, 22, 18, 5, 0, rgb(150, 138, 112)), (-64, -18, 20, 7, 4, 90, GREY * 1.1), (-98, -2, 9, 26, 4, 0, GREY * .9), (-40, 76, 50, 8, 4.4, 0, GREY * .85), (-44, 96, 18, 12, 6, 0, GREY), (4, -66, 30, 9, 4, 0, GREY * .9), (76, -44, 16, 12, 5, 30, GREY), (-76, 112, 12, 9, 5, 0, GREY)):       # on the deck of the court
        up('plinth', x, y, 10) and plant(b, (x, y, 30.4), (w, l, h), t, q)
    for x, y, t in ((-26, -2, 0), (-84, 92, 90), (-12, 44, 0)): up('plinth', x, y, 10) and coolers(b, (x, y, 30.4), 4, 7, t, 4.6)
    up('plinth', -70, -52, 10) and duct(b, (-86, -52, 30.4), (-58, -52, 30.4), 6, 5)
    if b.hurt: fallen(b, [(-14, -96, 30.5, 22, 16, 7, 24), (-76, 46, 30.5, 14, 16, 7, 18)] if not ruin else [(-14, -84, 30.5, 34, 28, 12, 14), (-70, 46, 30.5, 22, 26, 12, 12), (110, 0, 30.5, 16, 22, 8, 8)], PALE_ * .7, (2.4, 6.5)); strew(b, PLINTH, 46 if not ruin else 40, 9, (2, 5.5), (PALE_ * .9, PANE, SOOT * 1.3))
    b.soot = [(*q, r * .9) for *q, r in b.soot]; coarsen(b, .85 if not b.hurt else .6 if state == 'damaged' else .5); b.look |= dict(wide=.6, dusthigh=7.); return b
