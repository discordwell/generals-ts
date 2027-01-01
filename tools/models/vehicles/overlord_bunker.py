# What stands on the Overlord with his bunker: low slanted walls with slits all round, a smaller storey on top, and bags of sand round its roof.
from vehicles.overlord_parts import *

REPLACES, DAMAGED = 'nvovrlrd_b', 'nvovrlrd_bd'
WALL, SACK, RUSTY = used(coat(rgb(172, 168, 126), rgb(190, 186, 146), rgb(142, 142, 104), .12), rgb(204, 200, 160), .6, .5, (1, 1, .5), 19), rgb(186, 170, 128), rgb(140, 120, 88)

def sacks(v, path, z, n, wide=.82, seed=1):
    """A row of sand bags along a way (x, y): each a little askew."""
    p = np.array(path, float); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; g = np.random.default_rng(seed); places = []
    for t in (np.arange(n) + .5) / n * way[-1]:
        i = min(np.searchsorted(way, t, 'right') - 1, len(p) - 2); d = p[i + 1] - p[i]; q = p[i] + d * (t - way[i]) / (way[i + 1] - way[i]); places.append(put((*q, z), turned(('x', g.uniform(-9, 9)), ('z', math.degrees(math.atan2(d[1], d[0])) + g.uniform(-7, 7)))))
    half = way[-1] / n * .54; net = [[(half * x, wide * k * math.cos(a), wide * .62 * k * math.sin(a)) for a in np.radians(np.arange(0, 360, 60) + 30)] for x, k in ((-1, .45), (-.72, .95), (.72, .95), (1, .45))]
    v.add(soft(net, True), lambda c: (cloth(c, SACK), setattr(c, 'spared', c.all)), places)          # they share one picture: what burns one would burn all

def make(hurt=False):
    v = Giant(WALL); v.look.update(RIDES, bright=1.045)
    if hurt: v.hits, v.haze = [(5, 7, 3.4, 3, 1.4), (-2, -2.2, 5, 2.1, .8), (-6.4, -5, 2, 1.8, 0)], .5; v.look['bright'] = .88
    v.on('BUNKER01'); slope = math.degrees(math.atan2(5.6, 7.5))
    casemate(v, [(8.8, 9.6), (-1.2, 9.6), (-8.7, 4), (-8.7, -4), (-1.2, -9.6), (8.8, -9.6)], [(-.3, 0), (2.7, .85), (3.5, 1.9)], [(3.7, s * 9.2, 3.6, s * 90) for s in (1, -1)] + [(-5, s * 6.45, 3.2, s * (90 + slope)) for s in (1, -1)] + [(-8.35, 0, 2.8, 180)] + [(8.45, s * 6.6, 1.7, 0) for s in (1, -1)])
    def ramp(c): c.lay(c.all, camo(c, RUSTY, RUSTY * 1.25, RUSTY * .75, .2, 5, .8)); [c.lay(band(x, x + .55, c.x, .06) * (np.abs(c.y) < 2.4) * (c.N[:, 2] > .6), BLACK) for x in (8.3, 9.4, 10.5)]
    v.hull([(7, 2.9), (8.9, 2.6), (11.9, .9), (11.9, .3), (7, .3)], 3.9, ramp, w=.24)
    casemate(v, [(4.6, 4.2), (-3.4, 4.2), (-3.4, -4.2), (4.6, -4.2)], [(3.2, 0), (4.9, .5), (5.5, 1.1)], [(4.3, 0, 2.9, 0), (-3.1, 0, 2.9, 180)] + [(.6, s * 3.95, 2.8, s * 90) for s in (1, -1)])
    lid(v, put((.6, 0, 5.42)), 1.5, .26)
    sacks(v, [(6.3, 5.6), (-.8, 5.9), (-5.3, 2.8), (-5.3, -2.8), (-.8, -5.9), (6.3, -5.6)] if not hurt else [(1.5, 5.9), (-.8, 5.9), (-5.3, 2.8), (-5.3, -2.8), (-.8, -5.9), (2.5, -5.8)], 3.85, 15 if not hurt else 10)
    if hurt: crater(v, put((4.6, 6.6, 3.4)), 1.6); crater(v, put((-1.6, -2.2, 5)), .8, 5, 3)
    return v
