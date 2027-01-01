# The GLA's terrorist: a loose grey cloth over head and shoulders, a pale shirt under a dark waistcoat, a red block of explosive before his chest with thick sticks in it, more of them in a tall pack on his back with a broad yellow and black top, the trigger in his hand. Pack, hem, cuffs and the torn strips that are wound round his legs and feet have the army's colour; here and there an undyed one looks out, and all are dusty below. A cable goes from the block over his shoulder into the face of the pack.
from body import *
from gla_heroes_parts import *

REPLACES, CARRIES = 'uitrst_skn', 'bomber'
CHOICES = {'a': ('head', 'a full beard', 'the cloth over his face', 'young, a short beard')}
BROWN = (rgb(54, 43, 33), rgb(68, 55, 42), rgb(43, 34, 27))          # of his trousers
CLOTH = (rgb(88, 92, 102), rgb(112, 116, 126), rgb(88, 92, 102))          # of his head

def make():
    m = Man(cloth=(rgb(222, 222, 220), rgb(238, 237, 233), rgb(196, 197, 199)), web=rgb(74, 66, 56), leather=rgb(92, 108, 62), lace=rgb(70, 76, 50), sole=rgb(50, 48, 42), skin=rgb(194, 138, 96), hair=rgb(58, 46, 38)); dark = (rgb(34, 32, 34), rgb(44, 42, 42), rgb(28, 27, 29))
    def waistcoat(c): on = c.rows(0, 15, .004) * (1 - c.rows(5, 7, .003)); c.H *= 1 - .3 * on; c.lay(on, camo(c, *dark, seed=9), .9, .04); drape(c, .03, 1.0, (1, 1, .5), 31); folds(c, c.p.lu * c.row(10), .8, 7, .045, .15, .9, (-.6, .6), seed=14)
    m.trunk(vest=False, over=waistcoat); m.skirt(to=7.15, flare=1.06, colour=dark, hem='army'); with_legs(m); m.neck(); m.hands(glove=False); wrists(m)
    m.trousers(loose=.98, seed=13, bloused=False); dyed(m, 'trouser', BROWN); trouser_seat(m, BROWN); m.boots(length=.91, wide=.90, laced=False); m.rags(5.35, army=(0, 1, 2, 3, 4, 5, 6, 7), foot=(0, 1, 2, 3, 4), dusty=.35); slimmer(m.sleeves(army=False)); worn(m, warm=(.98, .945, .885))
    def cuff_and_band(c): c.lay(step(5.16, 5.20, c.y), ARMY * .85, .95, .04, team=True); on = band(2.20, 3.05, c.y + .10 * np.sin(c.v * 2 * np.pi), .03); c.H *= 1 - .5 * on; c.lay(on, ARMY, .95, .03, team=True)
    over(m, 'sleeve', cuff_and_band); sticks_before(m); sticks_behind(m, high=13.25, lean=.11); trigger(m); head_cloth(m, CLOTH)
    m.scarf(colour=CLOTH)
    m.only = 'a:1'; m.head('head1', beard=.9, mood=-.2); calm_face(m, 'head1'); long_beard(m, m.look['hair'], 'beard1', long=.64)
    m.only = 'a:2'; m.scarf('cloth2', colour=CLOTH, face=True); m.parts.remove(m.part('cloth2')); m.head('head2', beard=.3); calm_face(m, 'head2')          # of this one only what is before his face
    m.only = 'a:3'; m.head('head3', beard=.9, jaw=.94); calm_face(m, 'head3')
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, 200)], [('ready', .3, 30), ('ready', .8, -40), ('wounded', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
