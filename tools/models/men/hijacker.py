# The GLA's hijacker: a flat cap in the army's colour, a shawl of the same over a long pale coat that is open in front, an old satchel on his back, and in it the long iron with which he opens other people's cars. No rifle.
from gla_street_parts import *

REPLACES, CARRIES = 'uihjck_skn', carries('thief')
CHOICES = {'a': ('head', 'a full beard', 'an older one, a grey beard', 'young, unshaven')}

def make():
    pale = (rgb(182, 183, 181), rgb(196, 197, 194), rgb(166, 166, 162)); blue = (rgb(28, 32, 74), rgb(36, 41, 90), rgb(22, 25, 58)); shirt = rgb(76, 56, 42)
    m = Man(cloth=pale, web=rgb(78, 56, 40), leather=rgb(104, 73, 42), lace=rgb(82, 64, 46), sole=rgb(54, 44, 36), skin=rgb(186, 132, 92), hair=rgb(56, 44, 38), scarf=(rgb(178, 168, 142), rgb(200, 192, 168), rgb(70, 62, 60))); L = m.look
    def breast(c):          # what one sees between the two halves of the coat
        on = (c.x > 0) * (1 - step(-.02, .02, np.abs(c.y) - .56)) * (c.u < c.row(15)) * (c.u > c.row(6)); c.H *= 1 - .4 * on; c.lay(on, shirt, .9, -.02); seam(c, np.where(on > .5, c.y, 9), .03, .02, .2); low = 1 - step(8.60, 8.64, c.z); c.lay(low * (1 - c.rows(5, 7, .003)), blue[0]); buckle = (c.x > 0) * c.rows(5, 7, .003); c.lay(buckle * band(-.2, .2, c.y), rgb(160, 140, 92), .5, .03)
    m.trunk(vest=False, over=breast); m.neck(); m.hands(glove=False); coat_sleeves(m, cuff=ARMY)
    with_look(m, m.trousers(loose=.90, seed=13), cloth=blue); m.boots(wide=.96, laced=False)
    def wraps(c): c.H *= .3; c.lay(c.all, rgb(212, 176, 112), .9); q = (c.z + .10 * np.cos(c.v * 2 * np.pi)) % .46 - .23; c.H += .05 * np.sqrt(np.clip(1 - (q / .23) ** 2, 0, 1)); c.col = c.col * (1 - .55 * step(.14, .22, np.abs(q)))[..., None]          # cloth wound round his shins
    repaint(m.part('shaft'), wraps)
    coat(m); worn = [m.worn, m.body]; lapels(m, worn, pale[1]); shawl(m, worn); satchel(m); iron_bar(m)
    sling(m, 'strap', worn, [(-1.25, .95, 11.4), (-.5, 1.0, 11.8), (.35, .95, 11.7), (42, 11.15), (26, 10.8), (8, 10.45), (-10, 10.15), (-28, 9.9), (-50, 9.68), (-75, 9.5), (-105, 9.35), (-135, 9.25), (-1.35, -.75, 9.2)], .32, plain(rgb(150, 92, 42), .8), lift=[-.06, -.06, -.04, .08, .12, .15, .15, .10, .02, 0, 0, 0, 0]); sling(m, 'strap-end', worn, [(-1.35, -.75, 9.2), (-135, 9.25), (-120, 9.3), (-105, 9.35)], .36, plain(rgb(150, 92, 42), .8), lift=[.03, .05, .05, .04], bones=solid('pack')); flat_cap(m, colour=(pale[0], pale[1], rgb(58, 50, 47))); m.ears()
    m.only = 'a:1'; m.head('head1', skull=True, full=1., mood=-.2)
    m.only = 'a:2'; m.head('head2', skull=True, full=.5, beard=.5, jaw=1.06, mood=.2); with_look(m, m.part('head2'), hair=rgb(112, 104, 98))
    m.only = 'a:3'; m.head('head3', skull=True, beard=.95, jaw=.94)
    m.only = None; calm_face(m, 'head1', 'head2', 'head3'); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 200), ('cheer', 1, 30), ('wounded', 1, 60), ('hurt', .2, 40)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
