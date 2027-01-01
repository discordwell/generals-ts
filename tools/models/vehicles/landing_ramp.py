# The ramp of the landing craft, down on the beach: one model for when it falls and one (landing_ramp_up.py) for when it rises. It is hinged at the edge of the deck.
# While it is shut, what lies below on the beach is the whole front of the craft: a door of the hull's own pale steel, with upright ribs, rivets round its edge and two black eyes for the ropes that hold it.
from vehicles.boats_parts import *
from vehicles.landing_craft import GRIME, SALT

REPLACES = DAMAGED = 'avamphib_a'
SCUFF = rgb(128, 124, 112)

def make(hurt=False, part='CARGODOOROPEN'):
    steel = navy(0, 8, plate=(4, 5)); v = Ship(steel, reach=4., below=True); v.on(part); M = along((29.9, .1, 6.1), (42, .1, .1)); long = math.dist((29.9, 6.1), (42, .1))
    def door_(c):          # the same on both sides, or it seems to be another part once it has fallen
        a_ = c.a + long / 2; flat = np.abs(c.LN[:, 2]) > .5; over, under = flat * (c.LN[:, 2] > 0), flat * (c.LN[:, 2] < 0); c.lay(c.all, mix(CREAM_ * .97, CREAM_ * .84, step(.42, .66, cloud(c.P * V(1, 1, 1), .13, 3, 3)))); c.lay(.35 * step(.52, .7, cloud(np.c_[a_ * .25, c.b, 0 * a_], .5, 9, 3)), STAIN); q = np.c_[a_, c.b, 0 * a_]; c.lay(.5 * step(.4, .72, cloud(q, .16, 51, 3)), SALT); c.lay(.5 * step(long - 7, long, a_ + 5 * (cloud(q, .3, 53, 3) - .5)), GRIME)          # as dirty as the walls beside it, most where it lies on the beach
        rib = every(c.b, 3.1); side_ = (c.b + 1.55) % 3.1 - 1.55; inside = (np.abs(c.b) < 9.4) * (a_ > 1.4) * (a_ < long - 1.5); dark(c, .58, under * inside * line(side_ + .1, .2)); dark(c, -.16, under * inside * line(side_ - .38, .2)); dark(c, .3, over * inside * line(rib, .14))
        c.lay(over * inside * band(2.6, 8, np.abs(c.b), .1) * step(.36, .22, every(a_, 1.5)) * .55, SCUFF); dark(c, .45, flat * line(np.maximum(np.abs(c.b) - 10, np.abs(a_ - long / 2) - long / 2 + .95), .13))
        edge = np.minimum(11.1 - np.abs(c.b), np.minimum(a_, long - a_)); head = np.where(11.1 - np.abs(c.b) <= np.minimum(a_, long - a_), every(a_, 1.55, .7), every(c.b, 1.55)); dark(c, .55, flat * step(.3, .18, np.hypot(edge - .55, head)))
        eye = np.maximum(np.abs(np.abs(c.b) - 7.4), np.abs(a_ - long + 3)); c.lay(flat * step(1.2, 1.08, eye), WALL * .9); c.lay(flat * step(.82, .7, eye), rgb(16, 17, 18)); dark(c, .12, over)
    v.box((0, long), (-11.1, 11.1), (-.55, .3), door_, w=.16, at=M, fine=1.3)
    for y in (10.7, -10.7): v.add(solid([[(.2, y + s, 0), (long - .5, y + s, 0), (long - .5, y + s, .5), (1.2, y + s, 1.3), (.2, y + s, 1.3)] for s in (-.35, .35)], .12), mix(PALE, SALT, .6) * .92, M)
    v.round([(0, 0), (0, .5), (22, .5), (22, 0)], put((30.35, -10.9, 6.1), LEFT), rgb(96, 100, 102), 8, w=0, fine=.5); return v
