# What the Helix carries as a bunker: an armoured box on each side of his hull, before the struts, out of whose two slits his soldiers shoot.
from vehicles.helix_parts import *

REPLACES, DAMAGED = 'nvhelix_b', 'nvhelix_bd'
WALL, EDGE_ = rgb(150, 150, 112), rgb(206, 202, 164)

def make(hurt=False):
    wall = used(coat(WALL, WALL * 1.14, WALL * .84, .14), EDGE_, .6, .25, (1, 1, .5), 19); v = Heavy(wall)
    if hurt: v.blazes, v.dents, v.grime = [((9, 7.8, 11), 2.1, (-1, 0, .1), 7), ((4, -7.8, 11), 1.9, (-1, 0, .1), 5), ((3.4, 8.7, 7.6), 1.3, (-.5, 0, 1), 3)], [((9, 7.8, 11), .8)], .6
    v.on('BUNKER01')
    def box(c):
        wall(c); slant, face_ = (np.abs(c.N[:, 2]) > .35) & (np.abs(c.N[:, 1]) > .2), np.abs(c.N[:, 1]) > .9; up = np.hypot(np.abs(c.y) - 8.7, c.z - np.where(c.z > 8, 9.4, 6.6))
        c.col = c.col * (1 + .25 * step(.3, .5, c.N[:, 2]))[:, None]; sheeted(c, c.x, up, (2.3, 11), (.85, 3.3), .9, slant, .16, .55); rivets(c, [(x, s * y, z) for x in (3, 10.3) for y, z in ((8.05, 10.45), (7.1, 12)) for s in (1, -1)], .24)
        for a, b in ((2, 6.3), (7, 11.3)): d = window(c.x, c.z, (a, b), (7.35, 8.65), .1); c.lay(face_ * step(.34, .2, d), DEEP * .55); c.lay(face_ * step(.06, -.06, d), BLACK * .7); c.bare = np.maximum(c.bare, face_ * step(.1, -.1, d))
        ends = np.abs(c.N[:, 0]) > .9; [c.lay(ends * step(.1, -.02, window(np.abs(c.y), c.z, (7.3, 7.9), (z, z + 1), .1)), BLACK) for z in (5.2, 7.6, 10)]
    half = [(5.9, 13), (6.7, 13), (8.75, 9.4), (8.75, 6.6), (6.7, 3.1), (5.9, 3.1)]
    for s in (1, -1): v.add(solid([[(x, s * y, z) for y, z in half] for x in (1.1, 12.2)], .2), box)
    def hood(c): wall(c); c.col = c.col * 1.12
    v.box((1.6, 11.7), (8.55, 9.), (8.75, 9.2), hood, w=.1, both=True) if not hurt else [v.box((1.6, 11.7), (8.55, 9.), (8.75, 9.2), hood, w=.1, at=[FLIP]), v.box((6.5, 11.7), (8.55, 9.), (8.75, 9.2), hood, w=.1, at=[hinged((11.5, 8.7, 9), ('y', -16))])]
    if hurt: breach(v, put((9, 7.78, 11.05), turned(('x', -60.5))), 2.4, 1.9, petals=((2, .8), (6, .6), (10, .8)), lit=(0, 1))
    return v
