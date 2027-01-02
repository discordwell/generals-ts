# The yellow hotel (AsianHotel01): a tall pale yellow house, balconies in even bands across both ends, a slanting front of six tall rows of windows under the roof, the roof in two steps, few windows in its long sides, an awning at its foot, and along the edge of the roof four plain red fields
from houses.asia_faces import *

REPLACES = replaces('cbnhotel01'); YELLOW, LIGHT_, ROOF_, BLUE, TEAL, RED_ = rgb(224, 217, 160), rgb(238, 233, 182), rgb(84, 80, 74), rgb(52, 74, 98), rgb(70, 104, 104), rgb(206, 44, 30)
LEVELS = [0, 12.5, 21.5, 30.5, 39.5, 48.5, 58]; BACK, MID, FRONT = (-22.4, -6), (-6, 11.2), (11.2, 22.4)
coat = lambda seed=3: (lambda c: (plaster(YELLOW, seed, None)(c), streaks(c, 70, .3, rgb(160, 150, 116), 30, seed)))
def flank(win, lit=0., door=False):
    """The long side: smooth, here and there a small window"""
    def f(c, u, v, w, h):
        coat(4)(c)
        if win: glazed(c, u, v, (w / 2 - 2., w / 2 + 2., 2.4, 7.1), (2, 1), BLUE * .9, .36, rgb(168, 166, 148), lit, seed=3, tone=1.6); c.lay(field(u, v, w / 2 - 2.5, w / 2 + 2.5, 1.7, 2.2), LIGHT_)
        if door: c.lay(field(u, v, w / 2 - 2.4, w / 2 + 2.4, 0, 7.6), rgb(92, 84, 70), .7); joints(c, (1.1, c.b, 0), dark=.15)
    return f
def storey(lit, seed):
    """Behind a balcony: glass from wall to wall"""
    def f(c, u, v, w, h): coat(seed)(c); glazed(c, u, v, (-1, w + 1, 1.2, h - .5), (5, 1), BLUE * .85, .28, YELLOW * .8, lit, seed=seed, tone=1.5, blind=.18, rooms=2)
    return f
def foot(c, u, v, w, h): plaster(TEAL * .9, 5)(c); glazed(c, u, v, (.6, w - .6, .8, 7.4), (4, 1), rgb(54, 72, 76), .35, TEAL * 1.35, .5, COOL, 3); c.lay(band(7.8, 12.6, v, .1), LIGHT_)
def yard(c, u, v, w, h): coat(6)(c); c.lay(field(u, v, .8, w - .8, .4, 9.4), rgb(164, 158, 136), .7); c.col = c.col * (1 - .16 * field(u, v, .8, w - .8, .4, 9.4) * ridges(v, 1.2))[:, None]; c.lay(.6 * field(u, v, .8, w - .8, 8.6, 9.5), DARK)
TILES = {'n': (flank(False), None), 'w': (flank(True), None), 'W': (flank(True, 1.), None), 'd': (flank(False, door=True), None), 'a': (storey(.55, 3), None), 'b': (storey(0., 4), None), 'f': (foot, None), 'y': (yard, None)}
def kind(who):
    def f(i, j, n, s):
        if i in (1, 3): return None if (who, i) in (('back', 1), ('mid', 3)) else 'n' if s > 5 else 'b' if who == 'mid' else {'front': 'f', 'back': 'y'}.get(who) if s == 0 else ('a' if who == 'back' and s % 2 else 'b')
        if s == 0: return 'd' if who == 'front' else 'n'
        k = dice(i, j, s, 2); return 'n' if k < .3 or (who == 'mid' and (j + s) % 2) or (who == 'back' and j != (0 if i else 1)) else 'wW'[k > .55]
    return f
BLOCKS = {'front': Block(oblong(*FRONT, -18.7, 18.7), LEVELS, kind('front'), TILES, 9.3, ROOF_, YELLOW, .05, rooms=False, inside=rgb(150, 138, 100)), 'mid': Block(oblong(*MID, -18.7, 18.7), [*LEVELS, 66, 74], kind('mid'), TILES, 8.6, sheet(ROOF_, ROOF_ * .7, 5), LIGHT_, 1.3, inside=rgb(150, 138, 100)), 'back': Block(oblong(*BACK, -18.7, 18.7), [*LEVELS, 67.6], kind('back'), TILES, 8.2, sheet(ROOF_, ROOF_ * .7, 7), LIGHT_, 1.3, rooms=False, inside=rgb(150, 138, 100))}
WOUNDS = {'damaged': dict(back=[(-23, -19, 12, 46)], mid=[(6, 19, 7, 60)]), 'ruin': dict(back=[(-23, -19, 21, 26)], mid=[(0, -21, 13, 46), (10, 20, 9, 52)], front=[(23, 19, 13, 24)])}
BURNT = {'damaged': [(0, -19, 34, 9), (16, -19, 16, 8), (-14, 19, 44, 9), (8, 19, 20, 9), (22, -4, 44, 8), (22, 10, 24, 7), (-22, 6, 30, 8), (2, 0, 74, 9)], 'ruin': [(4, -19, 30, 13), (16, -19, 50, 10), (-10, 19, 40, 13), (22, -6, 40, 12), (22, 2, 16, 10), (-22, 8, 36, 13), (2, 4, 74, 12), (-14, 2, 68, 10)]}
SLANT = math.hypot(11.2, 16)
def slope(c):
    """The slanting front: six tall windows side by side, their cross bars of yellow"""
    u, v = c.a, c.b; plaster(LIGHT_, 3)(c)
    for i in range(6): x = 3.4 + i * 6.12; glazed(c, u, v, (x - 2., x + 2., 1.8, SLANT - 1.8), (1, 5), BLUE * .5, .22, LIGHT_ * .84, 1., PALE, i, 1.5, rooms=1)
def band_(c):
    top = c.LN[:, 2] > .5; plaster(LIGHT_, 5)(c); streaks(c, 99, .2); c.lay(top * step(.5, .7, np.minimum(np.abs(np.abs(c.b) - 18.7), 2. - c.a)) * (c.a > .05), DARK * 1.7); c.lay(.45 * (c.LN[:, 2] < .5) * band(0, .8, c.c, .1), DARK)

def make(state='whole'):
    b, up = house('cbnhotel01', state, BLOCKS, WOUNDS, (oblong(-22.4, 22.4, -18.7, 18.7), None), BURNT.get(state, ()), colour=YELLOW * .92)
    if state == 'rubble': [lying(b, x, y, 11, 40, t, 7.1, 7.2, RED_, None, None, r, edge=RED_ * .8) for x, y, t, r in ((6, -6, 20, 14), (-4, 7, 140, -18))]; strew(b, oblong(-22, 22, -18, 18), 28, 4, tones=(YELLOW * .9, BROKEN * .6, SOOT)); return b
    ruin = state == 'ruin'; gone = WOUNDS.get(state, {}); free = lambda who, x, z: not any(z + 5 > q[3] and abs(x - q[0]) < 6 for q in gone.get(who, ()))
    for s in (1, -1): tri = [(0, 0), (11.2, 0), (0, 16)] if s < 0 else [(-11.2, 0), (0, 0), (0, 16)]; b.add([panel(put((11.2, s * 18.7, 58), turned(('x', 90), ('z', 0 if s < 0 else 180))), tri)], coat(4))
    M = np.eye(4); n = unit(V(16, 0, 11.2)); M[:3, :3] = np.stack([V(0, 1, 0), unit(V(-11.2, 0, 16)), n], 1); M[:3, 3] = (22.4, -18.7, 58); since = len(b.pieces); b.add([panel(np.eye(4), oblong(0, 37.4, 0, SLANT))], slope, M)
    if ruin: tear(b, since, [(18, 15, 64, 7.5), (14, -12, 70, 4)], 3)
    for who, x, s in (('front', 22.4, 1), ('back', -22.4, -1)):
        since = len(b.pieces); b.share(slabby((-.1, 2.), (-18.7, 18.7), (0, 5)), band_, [put((x, 0, 12.5 + 9 * k), turned(('z', 0 if s > 0 else 180))) for k in range(5)], fine=.9)
        if b.hurt: cut = [(q[0], q[1], z, q[2] * .9) for q in gone.get(who, ()) for z in np.arange(q[3] + 4, 62, 5)]; cut and tear(b, since, cut, 2)
    top = grid(np.array([[(22.4, -17.5, 12.3), (22.4, 17.5, 12.3)], [(27.2, -16, 9.6), (27.2, 16, 9.6)]], float), np.broadcast_to(unit(V(2.7, 0, 4.8)), (2, 2, 3))); hem = grid(np.array([[(27.2, -16, 9.6), (27.2, 16, 9.6)], [(27.2, -16, 7.4), (27.2, 16, 7.4)]], float), np.broadcast_to(V(1., 0, 0), (2, 2, 3))); sides = [Sheet(np.array([(22.4, s * 17.5, 12.3), (27.2, s * 16, 9.6), (27.2, s * 16, 7.4), (22.4, s * 17.5, 7.4)], float), np.broadcast_to(V(0, s, 0.), (4, 3)), np.array([(0, 4.9), (4.8, 2.2), (4.8, 0), (0, 0)], float), np.array([(0, 1, 2), (0, 2, 3)])) for s in (1, -1)]
    b.add([top, hem, *sides], lambda c: (plaster(LIGHT_ * .92, 6)(c), c.lay(band(7.3, 8.1, c.z, .1), TEAL)))
    for i, y in enumerate((-11.8, -3.9, 4, 11.9)):
        if state == 'whole' or (i != 1 if state == 'damaged' else i == 2): b.lean = put((11.4, y, 74.5), turned(('y', -24), ('x', 14))) @ put((-11.4, -y, -74.5)) if b.hurt and i == 2 else np.eye(4); sign(b, 11.5, y, 75.1, 0, 7.1, 7.2, RED_, legs=2, deep=2.6, thick=.5, shine=1.1, edge=RED_ * .8, frame=.3)
    b.lean = np.eye(4)
    if state != 'ruin': b.rods([((11, -15.6, 76.2), (11, 15.9, 76.2)), ((11, -15.6, 81.2), (11, 15.9, 81.2))], .22, STEELY * .6, 3)
    up('mid', 0, -8, 4) and plant(b, (.3, -8.4, 74), (5.6, 10, 1.8), 0, rgb(150, 152, 146)); up('mid', 5, 10, 3) and plant(b, (5.2, 10.6, 74), (5.4, 5.4, 2.1), 0, rgb(164, 166, 160)); up('back', -14, 6, 3) and b.box((-17, -12), (2, 9), (67.4, 68.5), rgb(120, 120, 112), w=.15)
    b.hurt and strew(b, oblong(-22.4, 24, -18.7, 18.7), 30 if not ruin else 44, 5, tones=(YELLOW * .9, BROKEN * .6, SOOT)); b.look |= dict(wide=.4); return b
