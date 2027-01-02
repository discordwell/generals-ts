# The yellow hotel (AsianHotel01): a tall pale yellow house, balconies in even bands across both ends, a slanting front of six tall rows of windows under the roof, the roof in two steps. Its long sides are large calm walls: four windows in pale frames go down them in a slant, four more stand one above the other at the front edge, and behind is a green door; an awning of blue-green glass at its foot, and along the edge of the roof four plain red fields
from houses.asia_faces import *

REPLACES = replaces('cbnhotel01'); YELLOW, LIGHT_, ROOF_, BLUE, TEAL, RED_ = rgb(224, 217, 160), rgb(238, 233, 182), rgb(84, 80, 74), rgb(52, 74, 98), rgb(70, 104, 104), rgb(206, 44, 30)
LEVELS = [0, 12.5, 21.5, 30.5, 39.5, 48.5, 58]; BACK, MID, FRONT = (-22.4, -6), (-6, 11.2), (11.2, 22.4)
coat = lambda seed=3: (lambda c: (plaster(YELLOW, seed, None)(c), streaks(c, 70, .3, rgb(160, 150, 116), 30, seed)))
def flank(c, u, v, w, h): coat(4)(c)
def framed(blind, lit=0.):
    """A window of the long sides, in a broad frame with a sill: 5 by 6.6"""
    frame = rgb(214, 208, 184) if blind else rgb(150, 144, 122)
    def f(c): u, v = c.a, c.b; c.lay(c.all, frame, .8); glazed(c, u, v, (.75, 4.25, .9, 6.1), (1, 2), rgb(172, 168, 150) if blind else BLUE * .8, .3, frame * .9, lit, EVENING, seed=3, tone=1.15 if blind else 1.6, vary=.1); c.lay(step(.6, .5, v), LIGHT_ * 1.02); c.lay(.3 * step(5., 6.2, v) * step(.8, .9, u) * step(4.3, 4.1, u), DARK)
    return f
def green_door(c): u, v = c.a, c.b; c.lay(c.all, YELLOW * .7, .8); on = field(u, v, .6, 9.4, -1, 8.2); c.lay(on, rgb(58, 88, 52), .7); joints(c, (2.2, u, .6), dark=.3); c.lay(.35 * on * band(3.6, 4.4, v, .1), rgb(36, 58, 36)); c.lay(.5 * on * step(7.2, 8.2, v), DARK)
def storey(lit, seed):
    """Behind a balcony: glass from wall to wall"""
    def f(c, u, v, w, h): coat(seed)(c); glazed(c, u, v, (-1, w + 1, 1.2, h - .5), (5, 1), BLUE * .85, .28, YELLOW * .8, lit, seed=seed, tone=1.5, blind=.1, rooms=2)
    return f
def foot(c, u, v, w, h): plaster(TEAL * .9, 5)(c); glazed(c, u, v, (.6, w - .6, .8, 7.4), (4, 1), rgb(54, 72, 76), .35, TEAL * 1.35, .5, COOL, 3); c.lay(band(7.8, 12.6, v, .1), LIGHT_)
def yard(c, u, v, w, h): coat(6)(c); c.lay(field(u, v, .8, w - .8, .4, 9.4), rgb(164, 158, 136), .7); c.col = c.col * (1 - .16 * field(u, v, .8, w - .8, .4, 9.4) * ridges(v, 1.2))[:, None]; c.lay(.6 * field(u, v, .8, w - .8, 8.6, 9.5), DARK)
TILES = {'n': (flank, None), 'a': (storey(.55, 3), None), 'b': (storey(0., 4), None), 'f': (foot, None), 'y': (yard, None)}
def kind(who):
    def f(i, j, n, s):
        if i in (1, 3): return None if (who, i) in (('back', 1), ('mid', 3)) else 'n' if s > 5 else 'b' if who == 'mid' else {'front': 'f', 'back': 'y'}.get(who) if s == 0 else ('a' if who == 'back' and s % 2 else 'b')
        return 'n' if now['hurt'] else None                              # whole, its long sides are one piece each: `make`
    return f
BLOCKS = {'front': Block(oblong(*FRONT, -18.7, 18.7), LEVELS, kind('front'), TILES, 11.2, ROOF_, YELLOW, .05, rooms=False, inside=rgb(150, 138, 100)), 'mid': Block(oblong(*MID, -18.7, 18.7), [*LEVELS, 66, 74], kind('mid'), TILES, 8.6, sheet(ROOF_, ROOF_ * .8, 5, .7, 5., patches=[(-4, 2, 3, 16)]), LIGHT_, 1.3, inside=rgb(150, 138, 100)), 'back': Block(oblong(*BACK, -18.7, 18.7), [*LEVELS, 67.6], kind('back'), TILES, 8.2, sheet(ROOF_, ROOF_ * .8, 7, .7, 5., patches=[(-20, -9, -15, -6)]), LIGHT_, 1.3, rooms=False, inside=rgb(150, 138, 100))}
WOUNDS = {'damaged': dict(back=[(-23, -19, 12, 46)], mid=[(6, 19, 7, 60)]), 'ruin': dict(back=[(-23, -19, 21, 26)], mid=[(0, -21, 13, 46), (10, 20, 9, 52)], front=[(23, 19, 13, 24)])}
BURNT = {'damaged': [(-4, -19, 41, 9), (15, -19, 18, 7), (-10, 19, 30, 9), (22, -6, 26, 8), (-22, 8, 32, 8), (2, 0, 74, 8)], 'ruin': [(2, -19, 30, 12), (16, -19, 12, 8), (-8, 19, 34, 12), (22, -6, 24, 10), (-22, 8, 32, 11), (2, 4, 74, 11)]}
SLANT = math.hypot(11.2, 16)
def slope(c):
    """The slanting front: six tall windows side by side, their cross bars of yellow"""
    u, v = c.a, c.b; plaster(LIGHT_, 3)(c)
    for i in range(6): x = 3.4 + i * 6.12; glazed(c, u, v, (x - 2., x + 2., 1.8, SLANT - 1.8), (1, 5), BLUE * .5, .22, LIGHT_ * .84, 1., PALE, i, 1.5, rooms=1)
def band_(c):
    top = c.LN[:, 2] > .5; plaster(LIGHT_, 5)(c); streaks(c, 99, .2); c.lay(top * step(.5, .7, np.minimum(np.abs(np.abs(c.b) - 18.7), 2. - c.a)) * (c.a > .05), DARK * 1.7); c.lay(.45 * (c.LN[:, 2] < .5) * band(0, .8, c.c, .1), DARK)

def make(state='whole'):
    now['hurt'] = state != 'whole'; b, up = house('cbnhotel01', state, BLOCKS, WOUNDS, (oblong(-22.4, 22.4, -18.7, 18.7), None), BURNT.get(state, ()), colour=YELLOW * .92)
    if state == 'rubble':
        mound(b, oblong(-20, 20, -16.5, 16.5), 13, (YELLOW * .9, rgb(120, 110, 92), ROOF_), 3, posts=5, tall=(15, 24), rust=rgb(120, 72, 50)); [lying(b, x, y, 15, 40, t, 7.1, 7.2, RED_, None, None, r) for x, y, t, r in ((6, -6, 20, 14), (-4, 7, 140, -18))]
        for path, top, bites in (([(-21.6, -4), (-21.6, 17.9), (0, 17.9)], 21, [(-21.6, -6, 15, 4), (2, 18, 15, 3)]), ([(4, -17.9), (21.6, -17.9), (21.6, -2)], 14, [(2, -18, 12, 2), (21.6, 0, 12, 2)])): b.walls(path, (-.5, top), 1.2, closed=False, bites=bites, paint=coat(4), seed=4, fine=.8)
        strew(b, oblong(-22, 22, -18, 18), 34, 4, (1.1, 3.), (YELLOW * .9, BROKEN * .6, SOOT)); return b
    ruin = state == 'ruin'; gone = WOUNDS.get(state, {}); free = lambda who, x, z: not any(z + 5 > q[3] and abs(x - q[0]) < 6 for q in gone.get(who, ()))
    for s in (1, -1) if b.hurt else (): tri = [(0, 0), (11.2, 0), (0, 16)] if s < 0 else [(-11.2, 0), (0, 0), (0, 16)]; b.add([panel(put((11.2, s * 18.7, 58), turned(('x', 90), ('z', 0 if s < 0 else 180))), tri)], coat(4))
    hit = [(*q[:2], q[2], q[3]) for w in gone.values() for q in w]
    for s in (1, -1):                                                    # the windows of the long sides and the door, each a little before the wall
        at = lambda x, z, half: put((x + half * s, s * 18.75, z), turned(('x', 90), ('z', 0 if s < 0 else 180))); ok = lambda x, z: all(math.hypot(x - q[0], s * 18.7 - q[1]) > q[2] + 1 or z + 7 < q[3] for q in hit)
        slantwise, edge_ = [(-16.4, 58.), (-8, 44.2), (-.6, 28), (-1, 9.4)], [(17.4, 46.), (17.4, 32.4), (17.4, 18.6), (17.4, 4.4)]
        for spots, f in ((slantwise[::2], framed(True, 1.)), (slantwise[1::2], framed(True)), (edge_[1:], framed(False)), (edge_[:1], framed(False, 1.))): places = [at(x, z, 2.5) for x, z in spots if ok(x, z)]; places and b.share(slabby((0, 5), (0, 6.6), (-.1, .22)), f, places, fine=1.1)
        ok(-15, 2) and b.add(slabby((0, 10), (-.3, 8.8), (-.1, .24)), green_door, at(-15, 0, 5), fine=1.); ok(8, 20) and b.add(slabby((-.15, .15), (0, 57), (-.1, .16)), YELLOW * .78, at(10.8, 0, 0), fine=.5)
    for s in (1, -1) if not b.hurt else (): side = [(-22.4, 0), (22.4, 0), (22.4, 58), (11.2, 74), (-6, 74), (-6, 67.6), (-22.4, 67.6)]; b.add([panel(np.eye(4), side if s < 0 else [(-x, z) for x, z in side[::-1]])], coat(4), put((0, s * 18.7, 0), turned(('x', 90), ('z', 0 if s < 0 else 180))))
    M = np.eye(4); n = unit(V(16, 0, 11.2)); M[:3, :3] = np.stack([V(0, 1, 0), unit(V(-11.2, 0, 16)), n], 1); M[:3, 3] = (22.4, -18.7, 58); since = len(b.pieces); b.add([panel(np.eye(4), oblong(0, 37.4, 0, SLANT))], slope, M)
    if ruin: tear(b, since, [(18, 15, 64, 7.5), (14, -12, 70, 4)], 3)
    for who, x, s in (('front', 22.4, 1), ('back', -22.4, -1)):
        since = len(b.pieces); b.share(slabby((-.1, 2.), (-18.7, 18.7), (0, 5)), band_, [put((x, 0, 12.5 + 9 * k), turned(('z', 0 if s > 0 else 180))) for k in range(5)], fine=.9)
        if b.hurt: cut = [(q[0], q[1], z, q[2] * .9) for q in gone.get(who, ()) for z in np.arange(q[3] + 4, 62, 5)]; cut and tear(b, since, cut, 2)
    top = grid(np.array([[(22.4, -17.5, 12.3), (22.4, 17.5, 12.3)], [(27.2, -16, 9.6), (27.2, 16, 9.6)]], float), np.broadcast_to(unit(V(2.7, 0, 4.8)), (2, 2, 3))); hem = grid(np.array([[(27.2, -16, 9.6), (27.2, 16, 9.6)], [(27.2, -16, 7.4), (27.2, 16, 7.4)]], float), np.broadcast_to(V(1., 0, 0), (2, 2, 3))); sides = [Sheet(np.array([(22.4, s * 17.5, 12.3), (27.2, s * 16, 9.6), (27.2, s * 16, 7.4), (22.4, s * 17.5, 7.4)], float), np.broadcast_to(V(0, s, 0.), (4, 3)), np.array([(0, 4.9), (4.8, 2.2), (4.8, 0), (0, 0)], float), np.array([(0, 1, 2), (0, 2, 3)])) for s in (1, -1)]
    b.add([top, hem, *sides], lambda c: (c.lay(c.all, rgb(78, 122, 122), .5), c.lay(.45 * step(.5, .8, ridges(c.y, 1.9)), rgb(48, 78, 82)), c.lay(.4 * step(9.6, 12.3, c.z), rgb(120, 160, 156)), c.lay(band(7.3, 7.9, c.z, .1), TEAL * .7), c.lies.__isub__(.6)))
    for i, y in enumerate((-11.8, -3.9, 4, 11.9)):
        if state == 'whole' or (i != 1 if state == 'damaged' else i == 2): b.lean = put((11.4, y, 74.5), turned(('y', -24), ('x', 14))) @ put((-11.4, -y, -74.5)) if b.hurt and i == 2 else np.eye(4); sign(b, 11.5, y, 75.1, 0, 7.1, 7.2, RED_, legs=2, deep=2.6, thick=.5, shine=1.1)
    b.lean = np.eye(4)
    if state != 'ruin': b.rods([((11, -15.6, 76.2), (11, 15.9, 76.2)), ((11, -15.6, 81.2), (11, 15.9, 81.2))], .22, STEELY * .6, 3)
    up('mid', 0, -8, 4) and coolers(b, (.3, -8.4, 74), 2, 5, 90, 1.9, rgb(160, 162, 154)); up('mid', 5, 10, 3) and plant(b, (5.2, 10.6, 74), (5.4, 5.4, 2.1), 0, rgb(174, 176, 170)); up('back', -14, 6, 3) and [skylight(b, (-15, y, 67.6), (4.4, 3.), 0, rgb(70, 74, 78), rgb(120, 120, 112)) for y in (3.4, 8.)]
    b.hurt or (parapet_casts(b, BLOCKS['back'].plan, 67.6, 1.3, 1.), parapet_casts(b, BLOCKS['mid'].plan, 74, 1.3, 1.))
    b.hurt and strew(b, oblong(-22.4, 24, -18.7, 18.7), 36 if not ruin else 46, 5, tones=(YELLOW * .9, BROKEN * .6, SOOT)); b.look |= dict(wide=.4); return b
