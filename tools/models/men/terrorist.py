# The GLA's terrorist: a loose grey cloth over head and shoulders, a pale shirt under a dark waistcoat, a red block of explosive before his chest with thick sticks in it, more of them in a tall pack on his back with a broad yellow and black top, the trigger in his hand. Pack and hem have the army's colour, and so have most of the torn strips that are wound round his legs and feet; the others are undyed, and all are dusty below.
from body import *
from gla_heroes_parts import *

REPLACES, CARRIES = 'uitrst_skn', 'bomber'
CHOICES = {'a': ('head', 'a full beard', 'the cloth over his face', 'young, a short beard')}
CLOTH = (rgb(62, 65, 74), rgb(80, 84, 93), rgb(58, 61, 69))          # of his head

def make():
    m = Man(cloth=(rgb(206, 206, 202), rgb(220, 219, 214), rgb(184, 185, 184)), web=rgb(74, 66, 56), leather=rgb(92, 108, 62), lace=rgb(70, 76, 50), sole=rgb(50, 50, 42), skin=rgb(194, 138, 96), hair=rgb(58, 46, 38), glove=rgb(54, 50, 52), palm=rgb(40, 38, 40)); dark = (rgb(50, 47, 48), rgb(62, 59, 58), rgb(42, 40, 42))
    def waistcoat(c): on = c.rows(0, 15, .004) * (1 - c.rows(5, 7, .003)); c.H *= 1 - .3 * on; c.lay(on, camo(c, *dark, seed=9), .9, .04); drape(c, .03, 1.0, (1, 1, .5), 31); folds(c, c.p.lu * c.row(10), .8, 7, .045, .15, .9, (-.6, .6), seed=14)
    m.trunk(vest=False, over=waistcoat); m.skirt(to=7.15, flare=1.06, colour=dark, hem='army'); m.neck(); m.hands(); wrists(m)
    m.trousers(loose=1.04, seed=13, bloused=False); dyed(m, 'trouser', (rgb(196, 156, 56), rgb(212, 174, 80), rgb(164, 128, 46))); m.boots(length=.96, wide=.95, laced=False); m.rags(5.35, army=(1, 2, 3, 5, 6, 7), foot=(1, 2, 3)); slimmer(m.sleeves(army=False))
    def cuff_and_band(c): c.lay(step(4.86, 4.90, c.y), dark[0], .95, .04); on = band(2.20, 3.05, c.y + .10 * np.sin(c.v * 2 * np.pi), .03); c.H *= 1 - .5 * on; c.lay(on, ARMY, .95, .03, team=True)
    over(m, 'sleeve', cuff_and_band); sticks_before(m); sticks_behind(m); trigger(m); head_cloth(m, CLOTH)
    m.scarf(colour=CLOTH)
    m.only = 'a:1'; m.head('head1', full=1., mood=-.2)
    m.only = 'a:2'; m.scarf('cloth2', colour=CLOTH, face=True); m.parts.remove(m.part('cloth2')); m.head('head2', beard=.3)          # of this one only what is before his face
    m.only = 'a:3'; m.head('head3', beard=.9, jaw=.94)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, 200)], [('ready', .3, 30), ('ready', .8, -40), ('wounded', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
