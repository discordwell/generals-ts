# The arm of America's battle drone: three tubes, one in the other, that come down out of its body when it mends something, with a torch at their end. At rest it is hidden in the body, all but its tip.
from vehicles.drones_parts import *

REPLACES, DAMAGED = 'avbattledr_a', 'avbattledr_a'

def make(hurt=False):
    v = Drone(drone()); v.on('ARCWELDER01', about=((0, 0, 0), 'z'))
    def tube(c): c.lay(c.all, PALE * 1.75); c.lay(step(2.5, 2.4, c.a), GREY * 1.5); c.lay(sum(band(z, z + .22, c.a, .03) for z in (3.1, 3.9, 5.65, 7.4)), GUN); c.lies -= 1
    v.round([(1.5, .24), (2.35, .24), (2.42, .44), (5.05, .46), (5.15, .57), (8.35, .57), (8.35, 0)], put(turn=UP), tube, 10, .03)
    def knee(c): c.lay(c.all, ARMY * 1.25, team=True); seam(c, c.a - 1.42)
    v.round([(1.05, .26), (1.1, .5), (1.75, .5), (1.85, .22)], put(turn=UP), knee, 12, .05)
    def torch(c): c.lay(c.all, GUN); c.lay(step(.5, .36, c.a), rgb(196, 124, 64) * 1.6); c.lay(step(.14, .08, c.a), FLAME); c.bare = np.maximum(c.bare, step(.2, .1, c.a)); c.lies -= 1
    v.round([(0, 0), (.02, .12), (.45, .2), (.5, .32), (1.08, .34), (1.1, 0)], put(turn=UP), torch, 10, .03)
    for s in (1, -1): v.tube([(.1, .36 * s, 2.9), (.3, .5 * s, 2.1), (.34, .42 * s, 1.2), (.1, .26 * s, .6)], .07, DARK * 1.6, 4)
    v.box((.2, .62), (-.2, .2), (1.15, 1.7), GUN, .05)
    return v
