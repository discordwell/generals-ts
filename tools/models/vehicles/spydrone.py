# America's spy drone: the scout's airframe with broad bands over its wings, a black and white mark on each tip, and its camera: a round ball in a fork that looks out to the left, into the middle of the circle that it flies.
from vehicles.drones_parts import *

REPLACES, DAMAGED = 'avspydrone', 'avspydrone'

def make(hurt=False):
    v = Drone(drone(rgb(221, 214, 198), rgb(233, 228, 216), rgb(200, 189, 168))); v.look.update(side=.9, deep=.6)
    M = put((4.5, 6.2, 1.3), turned(('x', -15), ('z', 144)))             # the game's stands in the middle of its circle, and leans into it
    def head(c): c.lay(.6 * step(1.5, 3.2, c.a), WHITE); window(c, 2.95)
    def wings(c):
        y = np.abs(c.b); c.lay(band(2.95, 5.36, y, .03), ARMY * 1.06, team=True); seam(c, np.where(band(2.95, 5.36, y) > .5, c.a + .32 - .012 * y, 9), wide=.06, deep=.5); c.lay(band(2.85, 2.98, y, .03), DARK); wing_marks(c, 5.45, sign=True)
    airframe(v, M, wings, head, wide='HOUSECOLOR01'); v.on('CHASSIS')
    v.on('HOUSECOLOR01'); v.hull([(-4.3, 1.7), (-1.1, 1.7), (-1.2, 1.86), (-4.2, 1.86)], .25, army, .03, at=M); v.on('CHASSIS')
    # The camera: a ball between the two arms of a fork that hangs at its left cheek, with a light glass in a dark ring
    ball = V(2.55, 1.12, .56); look = M @ along(ball, ball + V(.12, 1, .24)); v.hull([(2.1, .5), (2.1, 1.0), (3.0, 1.0), (3.0, .5)], (.3, .62), GUN, .05, at=M)
    for x in (ball[0] - .62, ball[0] + .62): v.hull([(x - .07, .36), (x - .07, .8), (x + .07, .8), (x + .07, .36)], (.4, 1.3), GREY * .8, .03, at=M)
    eye(v, look, .55, WHITE * 1.15, V(.7, 2.8, 3.2), .56)
    return v
