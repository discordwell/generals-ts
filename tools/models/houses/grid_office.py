# The office with the net of pale bars (AsianOffice01): a narrow block with cut corners in front, its storeys bands of lilac glass between pale ones, a parapet like a box on its roof, a step back at its foot, and at the back two plain boards over the pavement
from houses.asia_faces import *

REPLACES = replaces('cbnoffice1'); CREAM, LILAC, ROOF_, FOOT_ = rgb(206, 200, 180), rgb(152, 156, 178), rgb(112, 104, 96), rgb(150, 146, 138)
PLAN = [(-20, -17.5), (16.5, -17.5), (27.9, -8.4), (27.9, 8.4), (16.5, 17.5), (-20, 17.5)]; LOW = [(-20, -17.3), (13, -17.3), (23.6, -7.2), (23.6, 7.2), (13, 17.3), (-20, 17.3)]; LEVELS = [12.4 + 8.55 * k for k in range(7)]
def storey(lit, seed, solid_=0):
    def f(c, u, v, w, h):
        plaster(CREAM, seed, None)(c); streaks(c, c.z.max(), .25, seed=seed); joints(c, (w / 2, u, 0), dark=.2, wide=.2); glazed(c, u, v, (-.1, w + .1, 2.1, h - .3), (round(w / 4.4), 1), LILAC, .34, CREAM * .9, lit, seed=seed, tone=1.3, rooms=1, blind=.06, vary=.12)
    return f
def foot(door, seed=3):
    def f(c, u, v, w, h): plaster(FOOT_, seed, h)(c); c.lay(band(h * .7, h + 1, v, .1), CREAM * .9); glazed(c, u, v, (.5, w - .5, .4 if door else 1.8, h * .66), (3, 1), rgb(66, 76, 84), .35, FOOT_ * .7, .8, seed=seed, tone=1.5)
    return f
TILES = {'a': (storey(.75, 3), None), 'b': (storey(.6, 5), None), 'c': (storey(0., 8), None), 'f': (foot(False), None), 'F': (foot(True, 6), None), 'n': (lambda c, u, v, w, h: plaster(FOOT_, 4, h)(c), None), 'p': (lambda c, u, v, w, h: plaster(CREAM, 5)(c), None)}
BLOCKS = {'foot': Block(LOW, [0, 12.5], lambda i, j, n, s: 'F' if i in (1, 2, 3) else 'n' if i == 5 or j % 2 == 0 else 'f', TILES, 8., CREAM, CREAM, .05, rooms=False), 'house': Block(PLAN, LEVELS, lambda i, j, n, s: 'abc'[int(dice(i, j, s, 5) * 2.99)], TILES, 9., sheet(CREAM * .86, CREAM * .66, 5), plaster(CREAM * .96, 4), .5, seed=4, inside=rgb(112, 108, 110)), 'crown': Block(oblong(-18.5, 20, -11.8, 11.8), [63.6, 64.4], lambda *q: 'p', TILES, 40, sheet(ROOF_, ROOF_ * .68, 6, .8), lambda c: plaster(CREAM * 1.04, 4, 70, .5)(c), 5.7, rooms=False)}
WOUNDS = {'damaged': dict(house=[(21, -15, 12, 44)], crown=[(20, -12, 8, 64)]), 'ruin': dict(house=[(22, -14, 20, 24), (-20, 17, 12, 44)], crown=[(20, -12, 17, 64), (-18, 12, 8, 64)])}
BURNT = {'damaged': [(-8, -17, 30, 10), (6, -17, 50, 8), (26, 4, 26, 9), (4, 17, 36, 10), (-12, 17, 20, 8), (-20, 0, 44, 10), (-4, 0, 65, 9)], 'ruin': [(-8, -17, 34, 14), (8, -17, 20, 10), (26, 6, 40, 13), (6, 17, 44, 14), (-8, 17, 20, 12), (-20, -4, 40, 15), (-4, 0, 65, 14), (10, 16, 20, 10)]}

def make(state='whole'):
    b, up = house('cbnoffice1', state, BLOCKS, WOUNDS, (PLAN, None), BURNT.get(state, ()), colour=CREAM * .9)
    if state == 'rubble': strew(b, LOW, 26, 4); return b
    ruin = state == 'ruin'
    up('crown', -5, -6.5, 5) and plant(b, (-5.4, -6.7, 64.4), (15.4, 5.6, 3.8), 0, rgb(150, 150, 142))
    for x in (2.2, 9.3):
        if up('crown', x, 5.6, 4): p = np.array([(x - 3, 2.8, 64.4), (x + 3, 2.8, 64.4), (x + 3, 8.4, 64.4), (x - 3, 8.4, 64.4)], float); t = V(x, 5.6, 67.6); b.add([Sheet(np.array([p[i], p[(i + 1) % 4], t]), np.broadcast_to(unit(np.cross(p[(i + 1) % 4] - p[i], t - p[i])), (3, 3)), np.array([(0, 0), (6, 0), (3, 4)], float), np.array([(0, 1, 2)])) for i in range(4)], lambda c: (c.lay(c.all, mix(rgb(110, 124, 138), rgb(190, 200, 208), step(64, 68, c.z)), .35), c.lies.__isub__(1)))
    for y, colour, ink in ((-6.2, rgb(198, 194, 180), rgb(172, 48, 40)), (6.2, rgb(198, 194, 180), rgb(52, 74, 138))):     # the boards over the pavement behind, aslant
        if not (ruin and y > 0): b.add([panel(np.eye(4), oblong(0, 11.6, 0, 7.6)), panel(put((0, 0, -.5)), oblong(0, 11.6, 0, 7.6), (), True)], lambda c, colour=colour, ink=ink: (plainly(c, c.a, c.b, 11.6, 7.6, colour, ink, ('bar',), (c.LN[:, 2] > 0) * 1., .6), c.lay((c.LN[:, 2] < 0) * 1., STEELY)), put((-24.3, y + 5.8, 11.4), turned(('x', 90), ('y', 0), ('z', -90))) @ put((0, 0, 0), turned(('x', -31))))
    b.hurt and strew(b, LOW, 30 if not ruin else 42, 5, tones=(CREAM * .9, LILAC * .7, SOOT * 1.3)); return b
