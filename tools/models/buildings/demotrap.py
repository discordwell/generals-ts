# The GLA's demo trap: an oil drum full of explosives that stands half in the sand, bundles of dynamite tied round it, a clock that counts on its side, and a red lamp that blinks.
from buildings.scud_parts import *

REPLACES = {'whole': ['exhidebomb']}
R, HIGH = 3.4, 9.0
DRUM = rgb(122, 124, 120)

def drum(c):
    """Bare steel with two bands of the army's colour, rust in its grooves and low down where the sand eats it"""
    z = c.a; side = np.abs(c.LN[:, 0]) < .6; n = cloud(c.L, .8, 4, 3); c.lay(c.all, DRUM, .5); c.col = c.col * (1 + .3 * (n - .5))[:, None]; c.lay(.7 * step(.60, .74, n + .2 * step(4, .5, z)), RUSTY * .8); m = side * (band(7.25, 8.75, z, .04) + band(3.35, 4.9, z, .04)); c.lay(m, ARMY * 1.13, team=True)
    c.col = c.col * (1 - .3 * side * (np.exp(-((z - 6.1) / .16) ** 2) + np.exp(-((z - 3) / .16) ** 2)))[:, None]; top = c.LN[:, 0] > .6; q = np.hypot(c.b, c.c); c.col = c.col * (1 - .35 * top * np.exp(-((q - 2.9) / .14) ** 2))[:, None]; c.lay(top * .5 * step(.5, .64, cloud(c.L, 1.1, 8, 3)), rgb(84, 66, 56)); c.col = c.col * (1 + .22 * top)[:, None]; c.lies -= .5
def stick(c):
    """Red paper, its ends pale, a strap of brown tape about the middle"""
    z = c.a; c.lay(c.all, rgb(196, 34, 26), .6); c.lay(c.LN[:, 0] > .6, rgb(226, 190, 160)); c.lay(band(.95, 1.45, z, .05), rgb(190, 152, 74)); c.col = c.col * (1 - .25 * np.exp(-((z - 2.35) / .1) ** 2))[:, None]; c.bare = c.all
def clock(c):
    c.lay(c.all, rgb(206, 200, 180), .6); front = c.LN[:, 0] > .6; d = np.maximum(np.abs(c.b + .12) - .62, np.abs(c.c - .05) - .3); c.lay(front * step(.05, -.05, d), rgb(40, 12, 10)); on = front * step(.03, -.03, np.maximum(np.abs(np.abs(c.b + .12) - .28) - .16, np.abs(c.c - .05) - .17)); c.lay(on, rgb(240, 52, 36)); c.glow = c.glow + rgb(255, 60, 40) * on[:, None]; c.lay(front * step(.16, .1, np.hypot(c.b - .78, c.c - .1)), rgb(200, 40, 30)); c.bare = c.all; c.lies -= 1

def make(state='whole'):
    b = Building(mud(), 'whole', keep=['REDLIGHT03']); b.look |= dict(wide=.14, dusthigh=1., dusty=.12, reach=3.)
    b.round([(-.25, R), (2.7, R), (2.9, R + .16), (3.1, R + .16), (3.3, R), (5.8, R), (6, R + .16), (6.2, R + .16), (6.4, R), (8.55, R), (8.6, R + .2), (HIGH, R + .2), (HIGH, R - .15), (HIGH - .28, R - .2), (HIGH - .28, 0)], put((0, 0, 0), UP), drum, 20, w=.06)
    b.round([(HIGH - .35, .62), (HIGH + .05, .62), (HIGH + .05, 0)], put((1.5, 1.3, 0), UP), metal(IRON * 1.3), 8, w=.08)
    # It stands straight in the ground: a heap of sand about its foot is a brown plate on snow, and an even one the base of a toy figure
    sticks, n = [], 5; boxes_ = []
    for t in (22.5, 112.5, 202.5, 292.5):
        T = about('z', t); sticks += [put(T @ V(3.75, (i - 2) * .68, 3.05 + .09 * ((i * 7 + int(t)) % 3)), T @ UP) for i in range(n)]
    b.share(lathe([(0, .36), (2.5, .36), (2.5, 0)], 7, .06), stick, sticks, fine=1.2)
    for t in (112.5, 292.5): T = about('z', t); b.box((-.2, .3), (-1.15, 1.15), (-.62, .62), clock, at=[put(T @ V(R + .1, 0, 6.95), T)], w=.08, fine=1.6)
    # Wires from each bundle over the rim to the fuse in the middle of the lid
    for i, t in enumerate((22.5, 112.5, 202.5, 292.5)):
        T = about('z', t); p = [T @ V(*q) for q in ((3.9, 1.1, 5.5), (3.66, 1.45, 7.4), (3.55, .9, 9.02), (2.6, -.2 - .5 * (i % 2), 8.9), (.8, .2, 8.9))]; b.tube(p, .085, [rgb(190, 44, 34), rgb(44, 44, 48), rgb(206, 176, 60), rgb(44, 44, 48)][i], 4, fine=.7)
    b.round([(0, .95), (.45, .95), (.6, .6), (.6, 0)], put((0, 0, 8.5), UP), metal(rgb(70, 72, 66)), 9, w=.08); b.casts([(3.3 * math.cos(t), 3.3 * math.sin(t)) for t in np.radians(np.arange(0, 360, 30))], (-.4, 9)); return b
