# The GLA's terrorist: a loose grey cloth over head and shoulders, a pale shirt under a dark waistcoat, a red block of explosive before his chest with thick sticks in it, more of them in a tall pack on his back with a broad yellow and black top, the trigger in his hand. Pack, hem, and the legs below the knee have the army's colour, darker towards the boots.
from body import *
from gla_heroes_parts import *

REPLACES, CARRIES = 'uitrst_skn', 'bomber'
CHOICES = {'a': ('head', 'a full beard', 'the cloth over his face', 'young, a short beard')}
CLOTH = (rgb(114, 117, 124), rgb(138, 141, 146), rgb(114, 117, 124))          # of his head

def make():
    m = Man(cloth=(rgb(186, 186, 184), rgb(204, 203, 200), rgb(164, 165, 166)), web=rgb(74, 66, 56), leather=rgb(92, 108, 62), lace=rgb(70, 76, 50), sole=rgb(50, 50, 42), skin=rgb(194, 138, 96), hair=rgb(58, 46, 38)); dark = (rgb(50, 47, 48), rgb(62, 59, 58), rgb(42, 40, 42))
    def waistcoat(c): on = c.rows(0, 15, .004) * (1 - c.rows(5, 7, .003)); c.H *= 1 - .3 * on; c.lay(on, camo(c, *dark, seed=9), .9, .04); drape(c, .03, 1.0, (1, 1, .5), 31); folds(c, c.p.lu * c.row(10), .8, 7, .045, .15, .9, (-.6, .6), seed=14)
    m.trunk(vest=False, over=waistcoat); m.skirt(to=7.15, flare=1.06, colour=dark, hem='army'); m.neck(); m.hands(glove=False); wrists(m)
    m.trousers(loose=1.04, seed=13, bloused=False); dyed(m, 'trouser', (rgb(182, 138, 66), rgb(200, 158, 84), rgb(154, 114, 54))); wound_legs(m, 1.0, 5.35, width=.62, down=.34); m.boots(length=.96, wide=.95, laced=False); army_boots(m, k=.30); slimmer(m.sleeves(army=False))
    def cuff_and_band(c): c.lay(step(5.36, 5.40, c.y), dark[0], .95, .04); on = band(2.20, 3.05, c.y + .10 * np.sin(c.v * 2 * np.pi), .03); c.H *= 1 - .5 * on; c.lay(on, ARMY, .95, .03, team=True)
    over(m, 'sleeve', cuff_and_band); sticks_before(m); sticks_behind(m); trigger(m); head_cloth(m, CLOTH)
    m.scarf(colour=CLOTH)
    m.only = 'a:1'; m.head('head1', full=1., mood=-.2)
    m.only = 'a:2'; m.scarf('cloth2', colour=CLOTH, face=True); m.parts.remove(m.part('cloth2')); m.head('head2', beard=.3)          # of this one only what is before his face
    m.only = 'a:3'; m.head('head3', beard=.9, jaw=.94)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, 200)], [('ready', .3, 30), ('ready', .8, -40), ('wounded', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
