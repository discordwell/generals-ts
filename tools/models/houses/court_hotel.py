# The great hotel of Hong Kong (AsianMegaHotel01): a broad plinth of three banded storeys, on it seven towers of unlike height right round a court, all in one dress: long cream lines over calm bands of brown-violet glass; the plinth cream, with bands and below large panes of pale green glass; the court a deck with a place for cars, ducts and fans; over the way in a pale frame as wide as the gap between the towers
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnhongk02', False, 'gd'); PALE_, PANE, ROOF_, EDGE_, DECK, DOOR, GREY, LIME = rgb(244, 237, 212), rgb(112, 90, 90), rgb(150, 147, 135), rgb(98, 84, 74), rgb(128, 124, 117), rgb(112, 76, 54), rgb(112, 122, 112), rgb(160, 180, 156)
PLINTH = [(-171, -126), (172, -126), (182, -116), (182, 66), (121, 126), (-153, 126), (-181, 76), (-181, -116)]
TOWERS = {'nw': ([(-179, 5.2), (-130, 5.2), (-110, 25), (-90, 75), (-99, 125), (-152, 125), (-179.5, 75.6)], 147), 'w': ([(-179, 4.8), (-179, -65), (-120.4, -124), (-91, -75.4), (-130, -35), (-130, 4.8)], 117.4), 'sw': ([(-119.6, -124.2), (-50, -124.2), (-50, -75), (-90.2, -75)], 87), 's': ([(30, -124.2), (119.6, -124.2), (90.2, -75), (51, -75), (30, -94)], 57.2), 'se': ([(120.4, -124), (179, -65), (179, 4.8), (130, 4.8), (130, -35), (91, -75.4)], 77.4), 'e': ([(130, 5.2), (179, 5.2), (179, 64.4), (130, 54.4)], 97.3), 'ne': ([(10, 125), (10, 85), (101, 85), (130, 55.4), (179.4, 65.6), (121, 125)], 116.8)}
def rows(lit, seed):
    """Three storeys: of each one long line of cream and one long band of glass, which is calm: its panes are hardly told apart"""
    def f(c, u, v, w, h):
        k = v / h * 3; i, y = np.clip(np.floor(k), 0, 2), k % 1; n = round(w / 4.6); x = u / w * n; j = np.clip(np.floor(x), 0, n - 1); c.lay(c.all, mix(PANE * .92, PANE * 1.12, y) * (.985 + .03 * one(j, i, seed))[:, None], .45); c.lay(.42 * step(.5, .25, np.abs(x - np.round(x)) * w / n), PALE_ * .8, .6)
        if now['much']: gone = broken(c, c.all, j + 3, i, x - j, y, w / n, h / 3, seed + round(float(np.abs(c.P).mean()), 1), PANE * 1.4, 0.)
        c.lay(.5 * step(.84, .98, y), DARK); c.lay(step(.335, .3, y), PALE_ * 1.03, .85); c.lies -= step(.3, .34, y)
    return f
def plinth(door, seed):
    """Three storeys: below large panes of pale green glass between cream posts, here and there a gate of slats, above them two bands of the same glass between broad cream ones"""
    def f(c, u, v, w, h):
        plaster(PALE_ * 1.06, seed, h, .2)(c)
        for z in (14.4, 22.4): glazed(c, u, v, (-.1, w + .1, z, z + 4.2), (round(w / 4.4), 1), LIME * .84, .26, mix(PALE_, LIME, .6), .5, PALE, seed + z, 1.16, vary=.05)
        if door: on = field(u, v, 1.6, w * .44, 0, 8.6); c.lay(on, mix(DOOR, PALE_, .45), .7); c.lay(.25 * on * ridges(v, 1.6), DARK)
        glazed(c, u, v, (1.3 if not door else w * .5, w - 1.3, .4, 10.2), (4 if not door else 2, 1), LIME, .34, PALE_ * .92, .9, PALE, seed, 1.2, vary=.1); c.lay(.4 * band(10.2, 11.2, v, .2), DARK)
    return f
TILES = {'a': (rows(.34, 3), None), 'b': (rows(.12, 5), None), 'c': (rows(.55, 8), None), 'p': (plinth(True, 3), None), 'P': (plinth(False, 5), None)}
def kind(k0): return lambda i, j, n, s: 'abbc'[int(dice(i, j, s, k0) * 3.99)]
deck = sheet(DECK, DECK * .8, 5, .55, 18., joint=.28, patches=[(-34, -4, 52, 84), (-90, -46, -44, -24), (100, 120, 8, 36), (-110, -96, -30, 20)], stains=[(-52, 26, 22), (-26, -26, 18), (4, -66, 20)])
def cars(c):
    """A place for cars, its bays marked in yellow"""
    plaster(DECK * .62, 4)(c); x, y = c.x - 46, c.y - 12; e = np.minimum(42 - np.abs(x), 32 - np.abs(y)); c.lay(step(1.9, 1.5, e), DECK * 1.25); k = np.abs(((x + 3) / 6) % 1 - .5) * 6
    for y0, l in ((0, 7.4), (-25.4, 4.8), (25.4, 4.8)): c.lay(.85 * step(2.45, 2.6, k) * step(l, l - .4, np.abs(y - y0)) * (np.abs(x) < 37), rgb(192, 164, 66))
    c.lay(.85 * step(.6, .35, np.abs(y)) * (np.abs(x) < 37), rgb(192, 164, 66))
TOP = sheet(ROOF_, ROOF_ * .84, 4, .6, 15., joint=.24, patches=[(-166, -146, 76, 92), (-112, -98, -118, -104), (60, 84, 106, 118), (142, 168, -40, -28), (78, 92, -116, -96)], stains=[(-138, 104, 20), (-152, 34, 18), (-162, -24, 18), (66, -96, 16), (158, 28, 18), (-75, -98, 12)]); RIM = plaster(PALE_ * 1.04, 4)
BLOCKS = {'plinth': Block(PLINTH, [0, 30.4], lambda i, j, n, s: 'pP'[dice(i, j, 2) > .62], TILES, 18, deck, RIM, 3.4, rooms=False, inside=rgb(120, 108, 96))} | {k: Block(q if turning(flatly(q)) > 0 else q[::-1], [30.4 + (z - 30.4) * t for t in np.linspace(0, 1, round((z - 30.4) / 14.6) + 1)], kind(len(k) + ord(k[0])), TILES, 18, TOP, RIM, 3., seed=i + 3, inside=rgb(120, 106, 96), rooms=False) for i, (k, (q, z)) in enumerate(TOWERS.items())}
WOUNDS = {'damaged': dict(sw=[(-50, -78, 24, 54)], s=[(32, -120, 20, 34)], nw=[(-92, 74, 26, 112)], plinth=[(-10, -128, 26, 12)], e=[(178, 62, 18, 70)]), 'ruin': dict(sw=[(-52, -80, 44, 36)], s=[(36, -118, 40, 32)], nw=[(-96, 72, 50, 76)], w=[(-176, -60, 34, 70)], plinth=[(-10, -130, 40, 4)], se=[(104, -98, 30, 40)], ne=[(14, 88, 32, 60)])}
BURNT = {'damaged': [(-112, -124, 40, 22), (-152, -92, 30, 17), (-179, 24, 74, 22), (84, -124, 14, 19), (179, -28, 44, 19), (-130, 125, 60, 22), (66, 125, 52, 20), (-10, -40, 30, 26), (130, 20, 60, 17), (-140, 60, 147, 18)], 'ruin': [(-112, -124, 44, 30), (-150, -94, 38, 27), (-179, 40, 54, 32), (84, -124, 14, 26), (-60, -125, 12, 22), (179, -24, 40, 30), (150, -95, 36, 22), (-130, 125, 54, 32), (66, 125, 50, 30), (-10, -40, 30, 36), (130, 20, 56, 22), (-50, 40, 30, 28), (-140, 90, 130, 24)]}

def make(state='whole'):
    b, up = house('cbnhongk02', state, BLOCKS, WOUNDS, (PLINTH, None), BURNT.get(state, ()), dark=True, module=(18., 14.6), kinds=4, panes=.1 if state == 'damaged' else .4, grime=.8 if state == 'damaged' else 1.7, every=2, colour=PALE_ * .85 if state != 'rubble' else rgb(104, 100, 94)); b.quality = (64, 54) if b.hurt else b.quality
    if state == 'rubble':
        for plan, high, at, q in ((oblong(-172, -96, 8, 118), 46, (-136, 60), 3), (oblong(-172, -96, -116, -4), 36, (-140, -50), 5), (oblong(112, 174, -108, 58), 30, (150, -20), 7), (oblong(16, 110, 62, 118), 30, (70, 96), 9), (oblong(-90, 110, -118, -60), 20, (40, -96), 11)): mound(b, plan, high, (PALE_ * .9, PANE, ROOF_ * .8, LIME * .7), q, cell=11., posts=4, tall=(20, 34), peak=at, grain=2.6)
        for x, y, z, l, h, t, k in ((-138, 62, 34, 52, 44, 150, 38), (-118, 92, 26, 40, 29, 250, 50), (-150, -46, 30, 46, 44, 130, 34), (-112, -92, 24, 44, 29, 20, 46), (148, -24, 24, 48, 44, 290, 36), (140, 30, 22, 40, 29, 200, 52), (72, 94, 24, 54, 44, 70, 40), (54, -98, 18, 40, 29, 340, 44), (-52, -98, 16, 40, 29, 190, 50)): b.add([panel(np.eye(4), [(-l / 2, -h / 2), (l * .44, -h / 2), (l / 2, h * .2), (l * .1, h / 2), (-l * .3, h * .36)]), panel(put((0, 0, -2)), [(-l / 2, -h / 2), (l * .44, -h / 2), (l / 2, h * .2), (l * .1, h / 2), (-l * .3, h * .36)], (), True)], lambda c: rows(0, 3)(c, c.a % 18, (c.b + 44) % 14.6, 18, 14.6), put((x, y, z), turned(('x', k), ('z', t))), fine=1.6)
        strew(b, PLINTH, 90, 8, (2, 5.5), (PALE_ * .9, PANE, SOOT * 1.3)); coarsen(b, .5); return b
    for q in b.pieces:                                                   # its walls look a little up to the sky, or they are duller in the sun than those that people know
        if getattr(q.paint, '__qualname__', '').startswith('block.') and all(len(sh.tri) and abs(sh.normal[0][2] - 1) < 1e-6 for sh in q.sheets):
            for sh in q.sheets: sh.normal = unit(np.asarray(sh.normal, float) + (0, .42 if np.ptp(sh.at[:, 1]) > 20 else .12, 0))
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
    for who, x, y, w, l, h, t, q in (('w', -119, -83, 11, 8, 5, -45, GREY), ('se', 118, -76, 9, 9, 4, 45, GREY), ('se', 143, -73, 9, 10, 5, 45, GREY), ('se', 163, -18, 5, 22, 3.4, 0, wood), ('ne', 46, 104, 18, 10, 5, 0, GREY), ('nw', -148, 58, 10, 10, 4, 0, GREY)): up(who, x, y, 8) and plant(b, (x, y, TOWERS[who][1]), (w, l, h), t, q)
    up('sw', -75, -98, 8) and crates(b, (-75, -98, TOWERS['sw'][1]), 20, 3, rgb(176, 146, 98), 8.); up('ne', 128, 88, 8) and crates(b, (128, 88, TOWERS['ne'][1]), -40, 5, rgb(176, 146, 98), 8.)
    for who, path in (('e', [(158, -2), (158, 8), (168, 8)]), ('ne', [(70, 104), (84, 104), (84, 94)]), ('w', [(-150, -70), (-150, -56), (-140, -56)])): up(who, *path[1], 8) and ducts(b, path, TOWERS[who][1], 4.6, 4.2, rgb(178, 182, 174))
    for x, y in ((155, -105), (165.5, -94.5), (-168.5, -95), (-157.5, -106)): skylight(b, (x, y, 30.4), (9.5, 9.5), 45, high=1.6, frame=rgb(112, 108, 98))      # black glass in the corners of the plinth
    for x, y in ((112, 112), (-160, 112)): up('plinth', x, y, 8) and skylight(b, (x, y, 30.4), (8, 8), 45 if x > 0 else -45, high=1.4, frame=rgb(112, 108, 98))
    whole_ = state == 'whole'; [whole_ and parapet_casts(b, k.plan, k.levels[-1], 3., 1.1) for n, k in BLOCKS.items() if n != 'plinth']
    if not ruin: b.rods([((x, y, TOWERS[w][1] - 1), (x, y, TOWERS[w][1] + 27)) for w, x, y in (('nw', -145, 103), ('nw', -149, 96), ('ne', 29, 108.6), ('ne', 21.5, 113), ('ne', 44, 113))], .55, STEELY, 4)
    for x, y, w, l, h, t, q in ((-52, 26, 34, 24, 3.4, 0, GREY * .8), (-54, 26, 16, 10, 7.4, 0, GREY), (-26, -26, 22, 18, 5, 0, rgb(150, 138, 112)), (-64, -18, 20, 7, 4, 90, GREY * 1.1), (-98, -2, 9, 26, 4, 0, GREY * .9), (-40, 76, 50, 8, 4.4, 0, GREY * .85), (-44, 96, 18, 12, 6, 0, GREY), (4, -66, 30, 9, 4, 0, GREY * .9), (76, -44, 16, 12, 5, 30, GREY), (-76, 112, 12, 9, 5, 0, GREY)):       # on the deck of the court
        up('plinth', x, y, 10) and plant(b, (x, y, 30.4), (w, l, h), t, q)
    for x, y, t in ((-26, -2, 0), (-84, 92, 90), (-12, 44, 0)): up('plinth', x, y, 10) and coolers(b, (x, y, 30.4), 4, 7, t, 4.6)
    up('plinth', -70, -52, 10) and duct(b, (-86, -52, 30.4), (-58, -52, 30.4), 6, 5)
    if b.hurt: fallen(b, [(-14, -96, 30.5, 22, 16, 7, 24), (-76, 46, 30.5, 14, 16, 7, 18)] if not ruin else [(-14, -84, 30.5, 34, 28, 12, 8), (-70, 46, 30.5, 22, 26, 12, 6), (110, 0, 30.5, 16, 22, 8, 4)], PALE_ * .7, (2.4, 6.5)); strew(b, PLINTH, 60 if not ruin else 48, 9, (2, 5.5), (PALE_ * .9, PANE, SOOT * 1.3))
    coarsen(b, .85 if not b.hurt else .6 if state == 'damaged' else .5); b.look |= dict(wide=.6, dusthigh=7.); return b
