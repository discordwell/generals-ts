# America's scout drone: long narrow wings, a round bright nose, the lightest place of it, and below its chin the ball with a light eye with which it looks down.
from vehicles.drones_parts import *

REPLACES, DAMAGED = 'avscoutdr', 'avscoutdr_d'

def make(hurt=False):
    v = Drone(drone(rgb(208, 201, 186), rgb(219, 214, 203), rgb(188, 178, 158))); v.look.update(side=.9, deep=.6, rim=.06); bend = None
    if hurt:
        v.burnt = [(-.3, 4.5, 1.3, 2.5, 0), (-3, .2, 1.5, 2.2, 0), (1.9, -.6, 1.3, 1.1, 0)]
        def bend(P): x, y, z = P.T; k = np.clip(y - 2.4, 0, 9); return np.c_[x - .05 * k, y - .02 * k * k, z - .07 * k * k * .6]
    def head(c): c.lay(.75 * step(1.4, 3.1, c.a), WHITE); window(c, 2.95)
    def wings(c): wing_marks(c, 5.75, GREY * .45)
    airframe(v, wings=wings, body=head, bend=bend, broken=(1,) if hurt else (), torn=5.5 if hurt else None); v.on('CHASSIS')
    v.round([(0, .3), (.3, .3)], put((3.45, 0, .62), UP), GUN, 10); eye(v, put((3.45, 0, .6), turned(('y', 16))), .5, PALE * 1.3, V(.6, 2.6, 3.), .5)
    v.box((.5, 1.7), (-.2, .2), (.55, .9), GUN, .05)
    v.on('HOUSECOLOR01'); v.hull([(-4.3, 1.7), (-.8, 1.7), (-.9, 1.86), (-4.2, 1.86)], .27, army, .03)
    return v
