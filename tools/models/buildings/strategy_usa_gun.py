# The great gun of America's strategy center, which the plan of bombardment brings out of the pit: a howitzer on a platform of steel, which turns (TURRET01), rises (TURRETEL) and slides back when it fires (BARREL01). Beside it the two lids of the pit stand open.
# strategy_usa_lift.py has the same gun while it comes up. The game shows both in every state of the house, so they are made once.
from buildings.strategy_usa import *

REPLACES = {'whole': ['abstrategy_a8']}
AXIS_, TILT = V(20.47, -22.3, 10.54), 2.3                                 # about what the barrel rises, and how far it does at rest
LIDS = {'DOOR01': (7.4, 20.4), 'DOOR02': (20.5, 33.6)}                   # from where to where along X
GUNMETAL, DECKING, LID = rgb(226, 230, 236), rgb(176, 174, 164), rgb(112, 112, 84)
grey = metal(DARKSTEEL * 1.3)
def polished(c, tone=GUNMETAL, under=.5):
    """Bright steel, as people know this gun: a white light along its upper side, the dark ground mirrored in its lower one. under: how bright that is"""
    metal(tone)(c); up = c.N[:, 2]; c.col = c.col * (under + (.86 - under) * step(-.5, .1, up) - .2 * band(.12, .4, up, .14) + .26 * np.exp(-((up - .76) / .17) ** 2) - .1 * step(.9, 1., up))[:, None]; c.rough[:] = .32; c.lies -= 1
iron = polished
def riveted(c, tone=DECKING):
    """Grey plates with dark seams and a row of bolts along each"""
    metal(tone)(c); blotch(c, 1.06, .84, .2, 9); joints(c, (7.2, c.x, 20.4), (7.9, c.y, -22.6), dark=.5, wide=.2); near = lambda q, at, gap: np.abs((q - at + gap / 2) % gap - gap / 2); u, v = near(c.x, 20.4, 7.2), near(c.y, -22.6, 7.9)
    bolt = np.minimum(np.hypot(u - .75, near(c.y, 0, 2.63)), np.hypot(v - .75, near(c.x, 0, 2.4))); c.lay(.75 * (c.N[:, 2] > .8) * step(.3, .2, bolt), DARK * 1.6); c.lies -= .6


def opened(part): (hinge, t) = {'DOOR01': (7.44, -156.5), 'DOOR02': (33.46, 160.1)}[part]; return put((hinge, 0, 5.68), turned(('y', t))) @ put((-hinge, 0, -5.68))
def lid(b, part, on, side, away=0.):
    """Half of the pit's cover, dark olive steel: a raised frame with three heavy ribs across, whose inner beam lies against that of the other half. `above`, as it lies when it is shut; `below`, its other side as it stands when it is open. away: it is made so far to the left of its place."""
    x0, x1 = LIDS[part]; b.on(on, lean=put((0, away, 0)) if side == 'above' else opened(part)); y0, y1 = -32.6, -13.5; X = (x0 + .7, x1 - .7); Y = np.linspace(y0 + .6, y1 - .6, 5); way = 1 if side == 'above' else -1; z = 5.5 if way > 0 else 5.2
    def field(c):
        """Worn, darkest beside its ribs"""
        metal(LID * 1.22)(c); y = c.b; e = np.minimum(np.minimum(c.a - X[0], X[1] - c.a), np.abs(y[:, None] - Y).min(1)) - .6; flat = np.abs(c.LN[:, 2]) > .8; c.col = c.col * (1 - .45 * flat * step(1.5, .0, e) + .1 * flat * step(1.5, 2.6, e))[:, None]; blotch(c, 1.14, .8, .14, 5); c.rough[:] = .85; c.lies -= .55
    ribs = lambda c: (metal(LID * 1.12)(c), blotch(c, 1.1, .82, .2, 8), np.subtract(c.lies, .55, out=c.lies))
    b.box((x0 + .05, x1 - .05), (y0, y1), (5.2, 5.5), field, w=.1); between = lambda q, h: tuple(sorted((z - .1 * way, z + h * way)))
    for y in Y: b.box((x0 + .1, x1 - .1), (y - .5, y + .5), between(y, .55), ribs, w=.18)
    for x in X: b.box((x - .6, x + .6), (y0 + .05, y1 - .05), between(x, .75), ribs, w=.18)

def platform(b):
    """What comes up out of the pit: a deck of riveted steel, a bar behind, in one corner the post of the crew in the army's colour"""
    b.box((9.6, 31.2), (-30.5, -14.7), (3.9, 5.1), riveted); b.box((12.5, 28.5), (-28, -17.2), (1, 4), grey, fine=.5); b.box((10.9, 12.5), (-29.6, -15.7), (5, 6.5), lambda c: (metal(DARKSTEEL * 1.15)(c), joints(c, (3.3, c.y, -16), dark=.4)))
    b.box((27.9, 30.8), (-29.9, -27.4), (4.9, 6.9), army, w=.25); b.box((28.3, 30.4), (-29.5, -27.8), (6.8, 7.2), grey, w=.12)
def carriage(b):
    """The round table and the two cheeks that hold the gun"""
    b.round([(0, 7.5), (.75, 7.5), (1, 7.2), (1, 0)], put((20.45, -22.3, 4.9), UP), lambda c: (riveted(c, DECKING * .92), c.lay(.75 * band(6.9, 7.3, np.hypot(c.b, c.c), .08), DARK), c.lay(1. * (np.abs(c.LN[:, 0]) < .3), DARKSTEEL * .8)), 28, w=.2)
    def hub(c): metal(rgb(224, 218, 200))(c); q, a = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); near = np.abs((a / (np.pi / 3)) % 1 - .5) * q * np.pi / 3; c.lay(.85 * (c.LN[:, 0] > .7) * step(.3, .18, np.hypot(near, q - 1.5)), DARK); c.lay(.7 * (c.LN[:, 0] > .7) * band(.5, .75, q, .08), DARK); c.lies -= 1
    cheek = [(14.6, 5.4), (15.2, 7.6), (17.2, 7.9), (18.6, 12), (19.2, 12.6), (21.9, 12.6), (22.6, 12), (23.4, 8), (25.4, 7.4), (26.1, 5.4)]
    for s in (1, -1):
        y = sorted((-22.3 + s * 2.55, -22.3 + s * 4)); b.hull(cheek, tuple(y), lambda c: (metal(rgb(200, 198, 188))(c), blotch(c, 1.05, .82, .3, 4), c.lay((np.abs(c.N[:, 1]) > .8) * band(.9, 1.2, c.edge, .06) * .5, DARK)), w=.25)
        b.round([(0, 2.1), (.9, 2.1), (1.6, 1.3), (1.6, 0)], put((AXIS_[0] - .1, -22.3 + s * 4, AXIS_[2]), about('z', s * 90)), hub, 18, w=.15)
    b.box((15.8, 19), (-29.4, -26.4), (5.7, 8), metal(CASE * .85), top=.3); b.round([(0, 1.15), (.45, 1.15), (.45, .8), (.45, 0)], put((22.2, -26.4, 8), about('z', -90)), metal(CASE), 14, w=.1); b.box((23.4, 25.2), (-19, -17), (7, 8.6), metal(CASE * .85), w=.18)
def gun(b, M, parts=('TURRETEL', 'BARREL01'), iron=iron):
    """X lies along the barrel, 0 is the axis on which it rises. M: where that stands. iron: its steel"""
    at = lambda x=0, y=0, z=0: M @ put((x, y, z)); ring = lambda x0, x1, r, paint=iron, z=.62: b.round([(x0, r - .25), (x0 + .2, r), (x1 - .2, r), (x1, r - .25)], at(0, 0, z), paint, 18, w=.12)
    b.on(parts[0]); b.round([(-2.2, 0), (-2.2, 1.7), (-1.8, 2), (.6, 2), (12.4, 1.72), (12.4, 0)], at(0, 0, .62), lambda c: (iron(c), joints(c, (3.1, c.a, .4), dark=.45, wide=.16)), 18, w=.18)
    for x0, x1, r in ((-.4, .6, 2.35), (4.6, 5.3, 2.15), (9.8, 10.6, 2.15), (11.4, 13.2, 2.3)): ring(x0, x1, r, lambda c, x0=x0, x1=x1: (iron(c), c.lay(.7 * (1 - band(x0 + .22, x1 - .22, c.a, .06)), DARKSTEEL * .8)))
    b.box((-2.35, 0), (-1.6, 1.6), (-1.2, 2.3), grey, at=[M], w=.3); b.hull([(-1.5, -1), (-1.2, -2.4), (2.5, -2.9), (10.6, -1.7), (11, -1)], (-1.15, 1.15), grey, at=M, w=.2)
    b.round([(-1.4, 0), (-1.4, .85), (-1, 1.12), (5.1, 1.12), (5.5, .85), (5.5, 0)], at(0, 0, 3.72), lambda c: (colour(c), joints(c, (2.2, c.a, .9), dark=.25, wide=.14)), 16, w=.15); [b.box((x, x + .7), (-.7, .7), (2.2, 3.3), grey, at=[M], w=.1) for x in (-.6, 3.9)]
    b.box((.8, 3.6), (-2.5, -1.5), (1.6, 3.9), metal(CASE * .9), at=[M], w=.18); [b.rod((M @ V(3, s * 2.4, -1.5, 1))[:3], (M @ V(11.6, s * 1.9, -.3, 1))[:3], .3, metal(CASE), 7) for s in (1, -1)]
    b.on(parts[1]); long = 26.97; b.round([(11, 1.15), (long - 3.5, .92)], at(0, 0, .62), lambda c: (iron(c), [c.lay(.85 * band(x, x + .55, c.a, .06), DARKSTEEL * .7) for x in (14.1, 17.2, 20.2)]), 18, w=0)
    def brake(c): colour(c); side = np.abs(c.LN[:, 1]) > .55; c.lay(side * (np.abs((c.a - long + 1.6) % 1.1 - .55) < .3) * (c.a > long - 2.9) * (c.a < long - .6), DARK); inner = np.hypot(c.b, c.c) < .6; c.lay(inner * (c.a > long - 1.2), DARK * .6); c.lies -= inner
    b.round([(long - 3.5, .92), (long - 3.5, 1.38), (long - .2, 1.15), (long, 1.), (long, .55), (long - 1, .5), (long - 1, 0)], at(0, 0, .62), brake, 16, w=.1); b.on('body')

def make(state='whole'):
    b = Building(iron, state, pages=1); b.look |= dict(dusty=0); b.on('CHASSIS'); platform(b); [lid(b, part, 'CHASSIS', 'below') for part in LIDS]
    b.on('TURRET01'); carriage(b); gun(b, put(AXIS_, turned(('y', -TILT)))); return b
