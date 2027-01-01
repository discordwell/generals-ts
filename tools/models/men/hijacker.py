# The GLA's hijacker: a flat cap in the army's colour, a shawl of the same over a long pale coat that is open in front, an old satchel on his back, and in it the long iron with which he opens other people's cars. No rifle.
from gla_street_parts import *

REPLACES, CARRIES = 'uihjck_skn', 'bare'
CHOICES = {'a': ('head', 'a full beard', 'an older one, a grey beard', 'young, unshaven')}

def make():
    pale = (rgb(146, 146, 142), rgb(160, 160, 155), rgb(129, 128, 123)); blue = (rgb(46, 50, 82), rgb(58, 62, 96), rgb(36, 39, 66)); shirt = rgb(76, 56, 42)
    m = Man(cloth=pale, web=rgb(78, 56, 40), leather=rgb(80, 57, 37), lace=rgb(82, 64, 46), sole=rgb(54, 44, 36), skin=rgb(186, 132, 92), hair=rgb(56, 44, 38), scarf=(rgb(178, 168, 142), rgb(200, 192, 168), rgb(70, 62, 60))); L = m.look
    def breast(c):          # what one sees between the two halves of the coat
        on = (c.x > 0) * (1 - step(-.02, .02, np.abs(c.y) - .56)) * (c.u < c.row(15)) * (c.u > c.row(6)); c.H *= 1 - .4 * on; c.lay(on, shirt, .9, -.02); seam(c, np.where(on > .5, c.y, 9), .03, .02, .2); low = 1 - step(8.60, 8.64, c.z); c.lay(low * (1 - c.rows(5, 7, .003)), blue[0]); buckle = (c.x > 0) * c.rows(5, 7, .003); c.lay(buckle * band(-.2, .2, c.y), rgb(160, 140, 92), .5, .03)
    m.trunk(vest=False, over=breast); m.neck(); m.hands(glove=False); m.sleeves(army=False, loose=1.16)
    def cuff(c): on = band(5.30, 5.95, c.y, .015); c.H *= 1 - .6 * on; c.lay(on, ARMY, .9, .05, team=True)
    repaint(m.part('sleeve'), cuff)
    with_look(m, m.trousers(loose=.98, seed=13), cloth=blue); m.boots(wide=.96)
    coat(m); worn = [m.worn, m.body]; lapels(m, worn, pale[1]); shawl(m, worn); bones = satchel(m, (-1.20, .05, 10.22), 3.0, 2.85, 1.14); iron_bar(m, bones, (-1.66, .98, 8.45), thick=.215)
    lay_on(m, 'strap', worn, [(1.5, .86, 12.0), (1.9, .78, 11.5), (2.1, .55, 10.95), (2.3, .15, 10.4), (2.1, -.75, 9.8), (1.1, -2.0, 9.35), (-.35, -2.5, 9.1), (-1.6, -1.9, 9.25)], .27, plain(L['web'], .8), (.02, .11, .25, .24, .17, .12, .12, .10), fine_=2, aim=True); flat_cap(m, colour=(pale[0], pale[1], rgb(58, 50, 47))); m.ears()
    m.only = 'a:1'; m.head('head1', skull=True, full=1., mood=-.2)
    m.only = 'a:2'; m.head('head2', skull=True, full=.5, beard=.5, jaw=1.06, mood=.2); with_look(m, m.part('head2'), hair=rgb(112, 104, 98))
    m.only = 'a:3'; m.head('head3', skull=True, beard=.95, jaw=.94)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 200), ('cheer', 1, 30), ('wounded', 1, 60), ('hurt', .2, 40)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
