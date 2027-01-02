# The GLA's terrorist: a loose grey cloth over head and shoulders, a pale shirt under a dark waistcoat, a red block of explosive before his chest with thick sticks in it, more of them in a tall pack on his back with a broad yellow and black top, the trigger in his hand. Pack, hem, cuffs, his shoulders, the cloth round his neck and the torn strips below his knees have the army's colour; those round his ankles and feet are undyed and dusty. A cable goes from the block over his shoulder into the face of the pack.
from body import *
from gla_heroes_parts import *
import gla_finds as gla
from gla_finds import with_
import rank_finds

REPLACES, CARRIES = 'uitrst_skn', 'bomber'
BROWN = (rgb(54, 43, 33), rgb(68, 55, 42), rgb(43, 34, 27))          # of his trousers
CLOTH = (rgb(88, 92, 102), rgb(112, 116, 126), rgb(88, 92, 102))          # of his head

WHITE = (rgb(222, 222, 220), rgb(238, 237, 233), rgb(196, 197, 199))
def grey_cloth(m, face=False):
    head_cloth(m, CLOTH); m.scarf(army=True)
    if face: m.scarf('veil', colour=CLOTH, face=True); m.parts = [p for p in m.parts if p.name != 'veil']
def legs(m, colours, stripe=None):
    """Trousers in this cloth, and the torn strips that are wound round them: in the army's colour below the knee, undyed at ankle and foot, or from above one sees slippers."""
    gla.only(m, lambda: (m.trousers(loose=.98, seed=13, bloused=False), gla.dyed(m, ['trouser'], colours, stripe), m.boots(length=.91, wide=.90, laced=False), m.rags(5.35, army=(4, 5, 6, 7), foot=(), dusty=.35)), 'trouser')
def shirt(m, colours, more=None):
    slimmer(m.sleeves(army=False)); gla.dyed(m, ['sleeve'], colours); worn(m, warm=(.98, .945, .885)); more and over(m, 'sleeve', more)
    def cuff_and_band(c): c.lay(step(5.16, 5.20, c.y), ARMY * .85, .95, .04, team=True); on = band(1.2, 3.05, c.y + .10 * np.sin(c.v * 2 * np.pi), .03); c.H *= 1 - .5 * on; c.lay(on, ARMY, .95, .03, team=True)
    over(m, 'sleeve', cuff_and_band)
lines = lambda c: c.lay(.8 * step(.55, .85, np.cos(c.y * 15)), rgb(88, 118, 166), .9)
checks = lambda c: [c.lay(.45 * step(.1, .5, np.cos(q)), rgb(70, 92, 84), .9) for q in (c.y * 11, c.v * 12 * np.pi)]
WEARS = dict([gla.faces(), ('h', ('hat', [(1, 'a loose grey cloth over head and shoulders', grey_cloth), (2, 'the same over mouth and nose', with_(grey_cloth, True)), (3, 'a pale cloth tied behind', with_(gla.tied_behind, gla.SAND)), (4, 'a dark woollen hat', with_(gla.woollen_hat, gla.GREY_BLUE, scarf=CLOTH)), (5, 'an old cap', with_(gla.old_cap, gla.OLIVE, scarf=CLOTH, close=.84))])),
    ('s', ('shirt', [(1, 'a white shirt', with_(shirt, WHITE)), (2, 'one with blue lines', with_(shirt, WHITE, lines)), (3, 'one washed green', with_(shirt, tuple(c * V(.70, .80, .66) for c in WHITE))), (4, 'a checked one', with_(shirt, tuple(c * V(.92, .90, .78) for c in WHITE), checks))])),
    ('p', ('trousers', [(1, 'brown trousers', with_(legs, BROWN)), (2, 'jeans', with_(legs, gla.JEANS)), (3, 'those of a tracksuit', with_(legs, gla.BLACK, rgb(222, 216, 200))), (4, 'olive ones', with_(legs, gla.OLIVE))]))])
CHOICES = {**rank_finds.HEALED, **(gla.words(WEARS))}

def make():
    m = Man(cloth=(rgb(222, 222, 220), rgb(238, 237, 233), rgb(196, 197, 199)), web=rgb(74, 66, 56), leather=rgb(92, 108, 62), lace=rgb(70, 76, 50), sole=rgb(50, 48, 42), skin=rgb(194, 138, 96), hair=rgb(58, 46, 38)); dark = (rgb(34, 32, 34), rgb(44, 42, 42), rgb(28, 27, 29))
    def waistcoat(c): on = c.rows(0, 15, .004) * (1 - c.rows(5, 7, .003)); c.H *= 1 - .3 * on; c.lay(on, camo(c, *dark, seed=9), .9, .04); drape(c, .03, 1.0, (1, 1, .5), 31); folds(c, c.p.lu * c.row(10), .8, 7, .045, .15, .9, (-.6, .6), seed=14)
    m.trunk(vest=False, over=waistcoat); m.skirt(to=7.15, flare=1.06, colour=dark, hem='army'); with_legs(m); m.neck(); m.hands(glove=False); wrists(m)
    trouser_seat(m, BROWN); gla.only(m, lambda: (m.trousers(loose=.98, seed=13, bloused=False), m.boots(length=.91, wide=.90, laced=False), m.rags(5.35, army=(4, 5, 6, 7), foot=(), dusty=.35)), 'shaft', 'foot')
    sticks_before(m); sticks_behind(m, high=13.25, lean=.11); trigger(m); gla.dress(m, WEARS); gla.lighter(m, CARRIES, 4600); rank_finds.healed(m, **rank_finds.HAND, head=None, leg=[p.name for p in m.parts if p.name.startswith('trouser')]); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, 200)], [('ready', .3, 30), ('ready', .8, -40), ('wounded', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
