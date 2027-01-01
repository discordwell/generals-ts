# The American pilot: a white flying helmet with a dark visor and a mask, a blue suit with shoulders in the army's colour, and on his back the pack of his parachute. His pistol stays in its holster; with the radio from his belt he calls for help.
from usa_crew_parts import *

REPLACES, CARRIES = 'airplt_skn', carries('pilot', 'bare')
CHOICES = {'a': ('head', 'a dark visor', 'an amber visor', 'darker, a dark visor'), 'b': ('leg', 'a pad for notes on the thigh', 'a pocket')}

def make():
    m = Man(cloth=(rgb(54, 104, 126), rgb(68, 120, 140), rgb(44, 90, 112)), web=rgb(164, 166, 154), leather=rgb(72, 74, 78), lace=rgb(98, 100, 102), sole=rgb(46, 46, 48), glove=rgb(78, 84, 88), palm=rgb(62, 66, 70), strap=rgb(74, 80, 82), rubber=rgb(60, 64, 66), gun=rgb(74, 76, 78))
    def yoke(c):          # shoulders, sleeves and shins in the army's colour
        on = step(10.36, 10.40, c.z + .06 * np.abs(c.y)) * (c.u < c.row(15)); c.H *= 1 - .5 * on; c.lay(on, ARMY, .9, .015, team=True); c.lay(band(-.045, .045, c.y, .01) * (c.x > 0) * (c.u > c.row(7)) * (1 - on), rgb(150, 156, 156), .6, .015)
    m.trunk(girth=.95, vest=False, over=yoke); m.trousers(loose=.84); slip(m, 'trouser', .86, 2, (0, .8), lambda z: step(6.9, 7.3, z)); m.boots(length=.84, wide=.76); slip(m, 'shaft', .86, 2, (-.04, .8), np.ones_like); m.neck(); m.hands(); m.sleeves(army=False, loose=.86); sleeve = m.part('sleeve'); cloth = sleeve.paint; leg = m.leg.paint
    def arm(c): cloth(c); c.H *= .7; c.lay(1 - step(5.78, 5.82, c.y), ARMY, .9, .015, team=True)
    def shins(c):          # and a pale strip down each thigh, from the strap of the harness to the knee
        leg(c); c.lay((1 - step(-.03, .03, np.abs((c.v - .5) * c.p.lv) - .11 - .06 * (c.z - 4.6))) * (1 - step(-.06, -.02, c.z - loop_at(c.v))), rgb(146, 166, 172), .9, .012); on = 1 - step(4.84, 4.88, c.z); c.H *= 1 - .3 * on; c.lay(on, ARMY, .9, .015, team=True)
    sleeve.paint = arm; m.leg.paint = shins
    harness(m); parachute(m); holster(m); flying_helmet(m); mask(m); radio_pouch(m)
    if CARRIES == 'pilot': radio(m)          # only there is a movement in which he takes it
    m.only = 'a:1'; m.head('head1', beard=.2); visor(m, 'visor1')
    m.only = 'a:2'; m.head('head2', beard=.4, jaw=1.06); visor(m, 'visor2', lens=(rgb(74, 46, 26), rgb(150, 104, 58)))
    m.only = 'a:3'; m.head('head3', beard=.1, jaw=.94, skin=rgb(128, 86, 62)); visor(m, 'visor3')
    m.only = 'b:1'; board(m)
    m.only = 'b:2'; pocket(m)
    m.only = None; smaller(m, .92); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 3, 30), ('look_about', 4.6, 60), ('look_about', 5.9, 30), ('shift_weight', 1.3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
