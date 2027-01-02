# The barrier at a checkpoint: an arm with yellow and black stripes on a grey steel post, with a red lamp on both sides of it. The arm is the game's OBJECT01, which rises when somebody may pass: so its underside is painted as if it stood free, its stripes carry no snow, and its own faces throw the shadow, which goes up with it.
from houses.yards_parts import *

def make(state):
    b = Works(sheet_metal(rgb(176, 176, 172), .2), state, 256); b.look |= dict(dusty=.3, rim=.2)
    def arm(c): c.lay(c.all, rgb(204, 190, 96), .6); c.lay(step(-.05, .05, np.sin((c.y + c.z * .8) * 2 * np.pi / 4.6)), rgb(34, 33, 31)); blotch(c, 1.07, .9, .4, 3); c.lay(band(-24, -22.3, c.y, .1), rgb(168, 44, 34)); c.lies -= .9; c.free = .92 * (c.N[:, 2] < -.2)
    def post(c):
        sheet_metal(rgb(168, 168, 164), .25, 3)(c); q = np.hypot(c.y - .6, c.z - 4.4); side = np.abs(c.N[:, 0]) > .6; c.lay(side * step(1.02, .9, q), rgb(44, 42, 42)); c.lay(side * step(.84, .74, q), rgb(206, 34, 26)); c.glow = c.glow + (side * step(.84, .6, q))[:, None] * rgb(255, 60, 36); c.lay(side * step(.35, .1, np.hypot(c.y - .4, c.z - 4.7)) * .7, rgb(255, 150, 130)); c.lay(band(6.6, 6.9, c.z, .06) * (1 - side * step(1.02, .9, q)), rgb(92, 90, 88)); c.lay(step(.9, .6, c.z), rgb(110, 102, 90))
    b.stack([(-1.5, -1.9), (1.5, -1.9), (1.5, 3.1), (-1.5, 3.1)], [(-.7, 0), (.3, 0)], concrete(rgb(150, 144, 132), ()), w=.1); b.stack([(-1.15, -1.1), (1.15, -1.1), (1.15, 2.3), (-1.15, 2.3)], [(.2, 0), (4, .05), (7.2, .22)], post, w=.18, fine=1.6)
    b.on('OBJECT01'); b.box((-.34, .34), (-23.4, 1.4), (4.85, 6.45), arm, w=.12, fine=1.4); b.box((-.9, .9), (1.2, 4.1), (4.7, 6.5), concrete(rgb(112, 108, 102), ()), w=.15); b.rods([((0, -21.8, 5.0), (0, -21.8, .2))], .16, rgb(150, 148, 142)); b.on('body'); b.replaces = ['pmchkpnt02']; return b
