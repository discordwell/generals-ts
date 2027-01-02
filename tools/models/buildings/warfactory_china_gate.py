# The two wings of the gate of China's war factory, which slide apart before a vehicle comes out: dark green plate with rows of studs in a battered grey frame. Damaged, the right one hangs out of its track; in ruins the left one has sunk too.
from buildings.warfactory_china_parts import *

REPLACES = {'whole': ['nbwarfact_a8'], 'damaged': ['nbwarfact_a8d'], 'ruin': ['nbwarfact_a8e']}
LEAF, EDGE_ = rgb(84, 100, 58), rgb(136, 136, 132)
MID, LOW, HIGH = -27.28, 2.45, 22.7
# How each wing has gone out of its place: where about, and the turns
GONE = {'damaged': {'DOOR01': ((21.4, -34.7, .4), (('x', 7), ('z', -8)))}, 'ruin': {'DOOR01': ((21.4, -34.7, .4), (('x', 7), ('z', -8))), 'DOOR02': ((21.4, -19.9, -1.6), (('x', -18.8), ('z', 7.6)))}}

STUD = (2.05, 2.02)
def leaf(c):
    """Plates side by side, in the middle of each a stud that catches light above and throws a shade below; greener and paler at its foot, black with smoke above"""
    steel(LEAF, .5)(c); front = np.abs(c.N[:, 0]) > .7; high = (c.z - LOW) / (HIGH - LOW); c.col = c.col * (1.15 - .6 * high + .5 * (cloud(c.P, .22, 5, 3) - .5))[:, None]; c.lay(.5 * step(.35, .9, high), rgb(56, 44, 36)); u, v = ((c.y - MID) / STUD[0]) % 1 - .5, ((c.z - LOW - 1.1) / STUD[1]) % 1 - .5; edge = .5 - np.maximum(np.abs(u), np.abs(v)); q, drop = np.hypot(u, v), np.hypot(u, v + .1)
    c.col = c.col * (1 - front * (.55 * step(.09, .03, edge) - .25 * band(.1, .16, edge, .03) * (u - v < 0)))[:, None]; c.col = c.col * (1 - front * .6 * step(.3, .14, drop))[:, None] * (1 + front * .55 * step(.2, .1, np.hypot(u + .03, (v - .09) * 1.5)))[:, None]; c.lay(.4 * step(.56, .7, cloud(c.P * V(1, 1, .4), .3, 9, 3)), rgb(104, 72, 50)); c.lies -= 1
def battered(c):
    """Grey steel with streaks across it, dark where it has been struck and rubbed"""
    steel(EDGE_, .45)(c); w = np.where(np.abs(c.a - c.a.mean()) < 99, c.a, 0); n = np.floor(w / .9); side = c.b * 1.1 + c.c * .7; c.col = c.col * (.72 + .5 * men.noise(np.c_[w * 1.5, side * .5, 0 * w + c.y.mean()], 1., 5))[:, None]; long = .5 + .9 * dice(np.c_[n, np.floor(side)], 3); c.lay(.8 * (dice(np.c_[n, np.floor(side)], 4) < .17) * step(.34, .2, np.abs(w / .9 - n - .5)) * step(long * .5, long * .4, np.abs(side % 1 - .5)), rgb(48, 46, 44)); c.lay(.4 * step(.55, .75, cloud(c.P, .4, 14, 3)), rgb(84, 80, 74)); c.lies -= .5
def beam(b, a, e, size, seed):
    """A bar of the frame that has been run into: no stretch of it is quite straight."""
    g = np.random.default_rng(seed); M, long = along(a, e), math.dist(a, e); x, y = size; b.add(solid([[(t * long, p * x + g.uniform(-.13, .13) * (0 < t < 1), q * y + g.uniform(-.13, .13) * (0 < t < 1)) for p, q in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))] for t in (0, .22, .47, .7, 1)], .16), battered, M)
def make(state='whole'):
    b = Building(steel(EDGE_, .3), state); b.soot = {'whole': [], 'damaged': [(22, -30, 6, 8), (22, -38, 18, 6), (22, -17, 20, 6)], 'ruin': [(22, -31, 8, 11), (22, -19, 15, 10), (22, -39, 20, 7)]}[state]; b.look |= dict(bright={'whole': 1.22, 'damaged': 1.04, 'ruin': .95}[state], side=1.)
    for part, (y0, y1) in {'DOOR01': (-42, MID - .05), 'DOOR02': (MID + .05, -12.6)}.items():
        at, turns = GONE.get(state, {}).get(part, ((0, 0, 0), (('z', 0),))); b.on(part, lean=put(at, turned(*turns)) @ put(-V(*at))); b.box((20.85, 21.95), (y0 + .3, y1 - .3), (LOW + .3, HIGH - .3), leaf, w=.1)
        for i, z in enumerate((LOW + .6, HIGH - .6)): beam(b, (21.4, y0, z), (21.4, y1, z), (2.1, 1.2), i + int(-y0))
        for i, y in enumerate((y0 + .65, y1 - .65)): beam(b, (21.4, y, LOW), (21.4, y, HIGH), (1.3, 2.1), i + 5 + int(-y0))
    b.on('body'); return b
