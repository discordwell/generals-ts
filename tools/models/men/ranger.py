# The American ranger: a vest in the army's colour, one calm field before and behind from the belt to the shoulders, lower arms bare, a grey helmet, a short rifle with a sight.
from body import *
from weapons import carbine

REPLACES, CARRIES = 'airngr_skn, airngr_f_skn', 'rifle'
CHOICES = {'a': ('head', 'dark glasses and night vision', 'an open face', 'an open face, darker, night vision with one tube'), 'b': ('gear', 'a radio on his back', 'a small bag for water')}

def cuffs(m):
    """Pale linings where his sleeves are rolled up, and a pale edge above his boots, as the game's man has them."""
    PALE = rgb(226, 222, 202); sleeve = m.part('sleeve'); rolled = sleeve.paint; leg = m.leg; cloth = leg.paint
    def arm(c): rolled(c); c.col = c.col * .72; on = step(3.38, 3.42, c.y); c.H *= 1 - .4 * on; c.lay(on, PALE, .9, .02)
    def shin(c): cloth(c); c.lay(1 - step(2.58, 2.62, c.z), PALE, .9, .02)
    sleeve.paint = arm; leg.paint = shin
CLEAR = np.minimum(ARMY * 1.12, 1)          # the army's colour as light as it goes
def calm_vest(m):
    """His vest is one piece of cloth in the army's colour, before and behind: no straps and no pockets on it, only folds, a seam down each side and a dark hem."""
    p = m.body; old = p.paint; m.braces(army=True); b = m.part('braces')
    def vest(c):
        old(c); on = step(-.03, .03, np.minimum(c.s - c.p.lu * c.row(9) - .12, c.p.lu * c.row(14) - c.s)); c.H *= 1 - on; c.lay(on, CLEAR, .9, .04, team=True); drape(c, .04, .8, (1, 1, .6), 9)
        folds(c, c.p.lu * c.row(10), .5, 6, .04, .18, .9, (-.4, .4), seed=8); seam(c, np.where(on > .5, c.x + .05, 9), .04, .03, .16); c.open = .6 * on          # no shade of arms and straps on it: from above a dark blue is black
    def cloth(c): c.lay(c.all, CLEAR, .9, team=True); c.open = .6
    p.paint, b.paint = vest, cloth
def make():
    m = Man(cloth=(rgb(12, 80, 116), rgb(40, 112, 146), rgb(6, 62, 94)), cover=(rgb(150, 152, 150), rgb(168, 169, 165), rgb(122, 126, 124)), vest=rgb(50, 48, 52), web=rgb(40, 38, 42), canvas=rgb(46, 42, 42), strap=rgb(52, 50, 50), gun=rgb(34, 37, 42), leather=rgb(100, 40, 28), lace=rgb(208, 196, 164), sole=rgb(58, 40, 34))
    m.trunk(girth=.95); calm_vest(m); m.trousers(loose=.93); m.boots(length=.93, wide=.92); m.cargo(); m.neck(); m.sleeves(until=3.75, loose=.90); m.hands(); cuffs(m); L = m.look; brown = rgb(58, 38, 32)
    m.pouch('mag', (1, 0, 9.14), .56, .70, .34, colour=brown); m.pouch('mags', (1, .64, 9.12), .56, .70, .34, both=True, colour=brown); m.pouch('side', (-.05, 2, 9.14), .80, .68, .34, both=True, colour=brown)          # low, so that his chest is one field of the army's colour
    m.helmet(wide=1.12, front=1.21, back=1.33, top=14.56); dark = rgb(128, 86, 62)
    m.only = 'a:1'; m.head('head1', eyes=False, beard=.4); m.goggles('goggles1'); m.night_vision('nv1', 2); m.forearms(3.4, 'forearm1')
    m.only = 'a:2'; m.head('head2', beard=.3, jaw=1.08, mood=-.3); m.night_vision('nv2', 0); m.forearms(3.4, 'forearm2')
    m.only = 'a:3'; m.head('head3', beard=.15, jaw=1.02, skin=dark); m.night_vision('nv3', 1); m.forearms(3.4, 'forearm3', dark)
    def flat(c): c.lay(c.all, CLEAR, .9, team=True); c.open = .6; drape(c, .03, 1.1, (1, 1, .6), 12); seam(c, edge_of(c) - .14, .03, .03, .12)          # what lies on his back is of the vest's cloth: no dark patch in it
    m.only = 'b:1'; B = solid('pack'); m.add('radio', pillow((-1.2, 0, 10.5), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.1, 1.3, .6, .12, wall=.7), B, flat, loop=False, flat=2.5); m.add('aerial', pipe([(-1.5, .42, 11.0), (-1.55, .44, 12.2), (-1.7, .46, 13.4)], [.05, .035, .025], 4), B, plain(L['gun'] * .8, .7), fine=.4)
    m.only = 'b:2'; m.add('water', pillow((-1.2, 0, 10.55), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.1, 1.9, .42, .2, rows=2, bulge=.1, wall=.5), B, flat, loop=False, flat=1.6)
    m.only = None; carbine(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('helmet', 1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
