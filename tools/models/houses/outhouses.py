# Two small houses for one person: a blue cabin of plastic whose front ends in an arch under a pale lid, with white lines round its door and along its edges (pmouthouse01), and an old one of boards with a slanting roof, deep red inside, its door open (pmouthouse02). No sign on the door.
from houses.river_parts import *

BLUE, LID, GAP, LINE = rgb(30, 92, 160), rgb(212, 214, 212), rgb(20, 52, 92), rgb(206, 220, 226)
ARCH = [(3.65, .7), (3.65, 14.2), (2.5, 14.95), (1.2, 15.3), (-1.2, 15.3), (-2.5, 14.95), (-3.65, 14.2), (-3.65, .7)]          # its front, across and up
DOOR = [(-2.1, .9), (2.1, .9), (2.1, 12.4), (1.5, 13.4), (-1.5, 13.4), (-2.1, 12.4)]
def plastic(c):
    """Calm blue, paler where hands and rain have been; white edges, slots for air high up on the sides"""
    u, up = np.where(np.abs(c.N[:, 0]) > .5, c.y, c.x), np.abs(c.N[:, 2]) < .5; side = up * (np.abs(c.N[:, 0]) > .5); c.lay(c.all, BLUE, .5); blotch(c, 1.10, .88, .2, 4); c.lay(.28 * step(.50, .64, cloud(c.P * V(1, 1, .5), .3, 5, 3)) * step(11, 4, c.z), rgb(84, 156, 204)); c.col = c.col * (1 + .14 * side * ridges(u, 1.7) ** 2 * band(2., 11.6, c.z, .2))[:, None]
    c.lay(.9 * up * step(.42, .28, 3.58 - np.abs(u)), LINE); c.lay(.85 * side * band(12.6, 13.5, c.z, .08) * band(-2.5, 2.5, u, .1) * step(.3, .6, ridges(u, 1.25)), LINE); c.lay(.35 * step(2.6, .3, c.z + cloud(c.P, .6, 3, 2)), rgb(104, 92, 70))
def front_(c):
    """The front: one white line follows its arch, another goes round the door"""
    plastic(c); q = np.c_[np.abs(c.x), c.z]; d, door = ways([ARCH])(q), ways([DOOR])(q); c.lay(step(.44, .30, d) * (c.z > 1.2), LINE); inside = (q[:, 0] < 2.1) * (c.z < 13.4) * (c.z > .9) * (q[:, 0] * .62 + c.z * .38 < 6.35); c.lay(.20 * inside, GAP); c.lay(step(.34, .22, door) * (c.z > 1.2), LINE); c.lay(.7 * band(.34, .62, door, .06) * inside, GAP); c.lay(.45 * inside * band(5.9, 6.3, c.z, .1), GAP); c.lay(step(.62, .46, np.hypot((c.x - 1.35) * .9, c.z - 8.)), LID * .9)
def white(c): c.lay(c.all, LID, .5); blotch(c, 1.03, .88, .25, 5); c.col = c.col * (1 - .10 * ridges(c.x, 1.9) ** 3)[:, None]
def leaf(c):
    """The door by itself: a white line round it, a pale handle"""
    c.lay(c.all, BLUE * 1.05, .5); blotch(c, 1.06, .90, .3, 6); d = np.minimum(2.1 - np.abs(c.a), 5.6 - np.abs(c.b)); c.lay(step(.40, .26, d), LINE); c.lay(.6 * band(.5, .75, d, .06), GAP); c.lay(step(.5, .35, np.hypot(c.a - 1.3, c.b + .2)), LID * .9)
def cabin(state):
    """A cabin of plastic"""
    fires = dict(whole=(), damaged=[(2.5, 3.5, 10, 4.5), (-3, -2, 2, 4)], ruin=[(1, 1, 1, 7)])[state]; b = House('pmouthouse01', state, plastic, 'PISS N SHIT', fires, points=256, bare=.5, dusthigh=2.5); b.replaces = dict(whole=['pmouthouse01', 'pmouthouse01_g'], damaged=['pmouthouse01_d'], ruin=['pmouthouse01_e'])[state]; lid = [(-3.85, 14.1), (-2.55, 14.95), (-1.25, 15.3), (1.25, 15.3), (2.55, 14.95), (3.85, 14.1), (3.85, 14.45), (2.6, 15.3), (1.3, 15.65), (-1.3, 15.65), (-2.6, 15.3), (-3.85, 14.45)]
    slab = lambda a, h, M, paint: b.add(solid([[(x, y, z) for x, y in ((-a, -h), (a, -h), (a, h), (-a, h))] for z in (-.2, .2)], .12), paint, M, fine=1.)
    if state == 'ruin':
        flat = lambda c: (c.lay(c.all, BLUE, .5), blotch(c, 1.1, .85, .3, 4), c.__setattr__('col', c.col * (.92 + .16 * ridges(c.a, 1.35) ** 2)[:, None]), c.lay(.6 * step(.5, .6, cloud(c.L, .5, 5, 3)), CHAR))
        for a, h, at, t in ((3.5, 6.6, (-3.4, 2.6, 1.2), (('x', 12), ('z', 28))), (3.4, 6.4, (3.8, 3.4, 1.5), (('y', -14), ('z', -40))), (3.5, 5.2, (1, -4, 2.2), (('x', -24), ('y', 12), ('z', 64))), (3.2, 4, (-4.4, -4.6, 2.8), (('x', 38), ('z', 110)))): slab(a, h, put(at, turned(*t)), flat)
        slab(2.1, 5.6, put((.6, -6.4, 1.8), turned(('x', -18), ('z', 15))), leaf); b.bar((-3.5, 0, -14.4), (3.5, 0, -14.4), [(-3.9, 0), (-1.4, 1.1), (1.4, 1.1), (3.9, 0), (3.9, .5), (1.4, 1.5), (-1.4, 1.5), (-3.9, .5)], white, at=put((4.6, .6, 4), turned(('x', 28), ('y', 9), ('z', 70))) @ put((0, 0, 14.4))); b.cinders((0, 0), (9, 8), 3, .5); b.strew((0, 0, 0), (7, 7), 7, (plank(DARKWOOD, 3), CHAR), (2, 5), .5, 4, wide=.9); b.casts(box(-4, 4, -4, 4), (-1, 2)); return b
    hurt = state != 'whole'; b.on('body', lean=racked(.035 * hurt, .05 * hurt)); b.stack(box(-3.75, 3.75, -3.5, 3.5), [(-1.5, 0), (.9, 0)], lambda c: c.lay(c.all, GAP * 1.2, .7), w=.15)
    b.add(solid([[(x, y, z) for x, z in ARCH] for y in (-3.4, 3.4)], .12), plastic, fine=1.)
    for s in (-1, 1): b.add([panel(put((0, s * 3.43, 0), np.stack([V(-s, 0, 0), V(0, 0, 1), V(0, s, 0)], 1)), flatly(ARCH) * (-s, 1))], front_, fine=1.5)
    b.add(solid([[(x, y, z) for x, z in lid[::-1]] for y in (-3.6, 3.6)], .05), white, fine=.9)
    if hurt: slab(2.1, 5.6, put((-1.9, -5.7, 7.), turned(('x', 90), ('y', 4), ('z', -72))), leaf); b.add([panel(put((0, -3.5, 0), np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1)), flatly(DOOR) * (1, 1))], void, fine=.8)
    b.casts(box(-3.5, 3.5, -3.2, 3.2), (-1, 14.6)); return b
def red(c, u, v):
    """The red inside, by which one knows it from above: brighter where the light falls in, a seat of boards below"""
    c.lay(c.all, rgb(112, 14, 14), .9); blotch(c, 1.15, .75, .3, 5); c.col = c.col * (.62 + .5 * step(12, 3, v) - .2 * np.exp(-(np.minimum(u, 4.2 - u) / .5) ** 2))[:, None]; c.lay(.85 * band(2.4, 3.3, v, .1), rgb(96, 48, 36)); c.lay(.7 * step(2.4, 2.2, v), rgb(52, 14, 12)); c.lies -= 2; c.bare = c.all
def privy(state):
    """One of boards"""
    fires = dict(whole=(), damaged=[(2.5, 3.5, 9, 5), (-3, -2, 15, 4)], ruin=[(1, 0, 1, 7)])[state]; b = House('pmouthouse02', state, boarded(), 'PISS N SHIT', fires, points=256, bare=.5, dusthigh=2.5); b.replaces = dict(whole=['pmouthouse02', 'pmouthouse02_g'], damaged=['pmouthouse02_d'], ruin=['pmouthouse02_e'])[state]; old, lath, roof = rgb(118, 108, 98), plank(rgb(128, 100, 80), 5), (plank(rgb(140, 104, 80), 3), plank(rgb(128, 96, 74), 4), plank(rgb(150, 116, 92), 5)); skin = boarded(old, 1.45, 5, second=rgb(122, 92, 74), much=.35, damp=2.)
    if state == 'ruin':
        b.cinders((0, -1), (8, 7.5), 3, .5); b.strew((.5, -1, 0), (6, 6), 16, (*roof, plank(old, 7), CHAR), (4, 10), 2.4, 4, wide=1.4); part = [(-3.4, -4.5), (3.4, -4.5), (3.4, 4.5), (-3.4, 4.5)]
        for at, t in (((-2.6, 2.2, 1.6), (('x', 14), ('z', 32))), ((3, -3, 2.4), (('y', -22), ('z', -50)))): b.add(solid([np.c_[part, np.full(4, z)] for z in (-.25, .25)], .1), boarded(old * .85, 1.45, 6, damp=0), put(at, turned(*t)), fine=1.)
        b.piles([(-3.2, 4, -1, 6.4, -.8, .4), (3.2, 3.6, -1, 4, .5, .6)], .4, plank(DARKWOOD, 4), 5); b.casts(box(-4, 4, -4, 4), (-1, 2)); return b
    hurt = state != 'whole'; b.on('body', lean=racked(-.03 * hurt, -.05 * hurt)); c = box(-3.5, 3.5, -2.9, 4.5); high, low = 17.3, 15.4           # its roof slants away from the door
    b.side(c[0], c[1], high, -1.5, [(3.5, .9, 4.2, 13.4, red, .55)], skin, trim=lath); b.side(c[1], c[2], [(0, high), (7.4, low)], -1.5, paint=skin); b.side(c[2], c[3], low, -1.5, paint=skin); b.side(c[3], c[0], [(0, low), (7.4, high)], -1.5, paint=skin); b.beams([((x, y, -1.5), (x, y, h)) for x in (-3.5, 3.5) for y, h in ((-2.9, high), (4.5, low))], .6, lath)
    b.add(solid([[(x, y, z) for x, y in ((0, -6.2), (4.1, -6.2), (4.1, 6.2), (0, 6.2))] for z in (-.2, .15)], .1), boarded(old * 1.06, 1.35, 8, damp=0), put((-3.95, -3., 7.3), turned(('x', 90), ('z', 86))) if not hurt else put((-2.1, -3.3, 7.3), turned(('x', 90), ('z', -96))), fine=1.)          # its door lies back against the wall
    M, q = plane([(4.1, 5.3, low - .1), (-4.1, 5.3, low - .1), (-4.1, -3.5, high + .5), (4.1, -3.5, high + .5)]); long = q[:, 1].max(); n = 5; w = 8.2 / n
    for i in range(n):
        if hurt and i == 1: continue
        b.add(board(long + (.3 if i % 2 else 0), w + .06, .4), roof[i % 3], M @ put(((i + .5) * w, long / 2, .35 + .08 * (i % 2)), turned(('z', 90 + (7 if hurt and i == 2 else 0)))), fine=1.)
    b.add([panel(put((0, 0, -.15)), q)], BED, M, fine=.4); b.casts(box(-3.3, 3.3, -2.7, 4.3), (-1, 15.4)); hurt and b.strew((3, -6, 0), (3, 2.5), 5, (roof[0], CHAR), (2, 5), .3, 5, wide=1.3); return b

KINDS = kinds(pmouthouse01=cabin, pmouthouse02=privy)
SIZE = 256
