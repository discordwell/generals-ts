# What the Helix carries with his speaker tower: on both struts of his wheels a six-sided box with two square white horns, one ahead and one behind, as on the Overlord's mast. Over it the game's red light shines.
from vehicles.helix_parts import *

REPLACES, DAMAGED = 'nvhelix_s', 'nvhelix_sd'
CREAM_, BRASS, PAPER = rgb(206, 206, 182), rgb(190, 160, 102), rgb(214, 214, 219)

def horns(v, x, y, z, ways, loose=None):
    """A box with horns, its middle at (x, y), its foot at z. ways: where each horn looks, in degrees from ahead. loose: which of them hangs down, broken."""
    M0 = put((x, y, z)); six = lambda r: [(r * math.cos(a), r * math.sin(a)) for a in np.radians(np.arange(0, 360, 60) + 30)]; pale = used(coat(CREAM_, CREAM_ * 1.1, PALE, .3), CREAM_ * 1.15, .4, .25)
    def head(c): pale(c); wall = np.abs(c.N[:, 2]) < .5; turn = np.degrees(np.arctan2(c.b, c.a)) % 60 - 30; c.lay(wall * band(.45, 1.05, c.c, .07) * band(-12, 12, turn, 1) * band(.3, .72, turn / 8 % 1, .1), BLACK)
    v.stack(six(1.75), [(0, .3), (.3, 0), (1.35, 0), (1.65, .4)], head, fine=1.3, at=M0); v.box((-.78, .78), (-.78, .78), (1.6, 3.2), used(coat(BRASS, BRASS * 1.15, BRASS * .8, .4), CREAM_), top=.3, at=[M0])
    ring = lambda a, w, h: [(a, w, h), (a, -w, h), (a, -w, -h), (a, w, -h)]
    def horn(c): c.lay(c.all, PAPER); c.col = c.col * (.7 + .3 * step(.3, 2, c.a))[:, None]; c.bare = c.all
    def lip(c): inside = c.LN[:, 0] > .9; c.lay(c.all, PAPER * 1.15); c.lay(inside * step(.16, .24, c.edge), BLACK * .6); c.lay(inside * step(.75, .35, np.hypot(c.b * .8, c.c)) * .5, IRON * .7); c.bare = c.all
    for n, a in enumerate(ways):
        M = M0 @ put((0, 0, .75), turned(('z', a))) @ put((1.35, 0, 0))
        if n == loose: v.tube([(-.2, .2, .2), (.5, .3, .1), (.9, .1, -.7)], .12, IRON, 4, at=M); M = M @ put((.8, 0, -.8), turned(('y', 48), ('x', 18)))
        v.add(solid([ring(-.2, .42, .38), ring(.7, .5, .46), ring(1.5, .85, .76), ring(2.3, 1.42, 1.22)], .04), horn, M); v.add(solid([ring(2.25, 1.5, 1.3), ring(2.55, 1.55, 1.35)], .05), lip, M, fine=1.6)

def make(hurt=False):
    v = Heavy(used(coat(GREEN, PALE, DEEP, .2), PALE * 1.1))
    if hurt: v.blazes, v.grime = [((-.1, 9.6, 3), 1.7, (-.3, 0, 1), 3.4), ((-.1, -9.6, 4), 1.5, (-.3, 0, 1), 2.6), ((-2, 10, 3.4), 1.1, (-1, 0, 0), 2)], .7
    for s, part in ((1, 'SPEAKERUP01'), (-1, 'SPEAKERUP02')):
        v.on(part); horns(v, -.1, s * 9.75, 2.75, [s * q for q in (30, 150)], {1: 1, -1: 0}[s] if hurt else None)
        v.box((-.75, .55), (min(s * 6.3, s * 9.5), max(s * 6.3, s * 9.5)), (2.35, 2.8), IRON * 1.2, top=.1)
    return v
