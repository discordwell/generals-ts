# The GLA's rebel: black clothes, a cloth in the army's colour wound round head and neck, his shoulders and the whole of his back of the same, two broad yellow straps before and behind with pale pouches between them, a yellow sash, yellow cloth wound round his shins above boots of pale suede, a long old rifle of pale bare steel.
from body import *
from weapons import kalashnikov, longer

REPLACES, CARRIES = 'uirgrd_skn, uirgrd_f_skn', 'rifle'
CHOICES = {'a': ('head', 'a full beard', 'the scarf over his face', 'young, a short beard'), 'b': ('shirt', 'sleeves down', 'sleeves rolled up')}

# The owner, 2027-01-01: the army's colour a little stronger from the usual camera than on the game's man.
def make():
    m = Man(cloth=(rgb(34, 33, 38), rgb(48, 46, 50), rgb(26, 25, 30)), web=rgb(104, 74, 48), vest=rgb(122, 92, 62), canvas=rgb(184, 180, 172), leather=rgb(206, 190, 158), lace=rgb(150, 124, 86), sole=rgb(84, 68, 52), skin=rgb(190, 138, 98), hair=rgb(66, 52, 42), wood=rgb(116, 126, 134), gun=rgb(140, 154, 166), scarf=(rgb(178, 168, 142), rgb(200, 192, 168), rgb(96, 88, 78)))
    L = m.look; YELLOW = rgb(216, 214, 48)
    def back(c):          # the whole of his back is one field of the army's colour
        on = c.rows(7, 15, .004) * step(.05, -.05, c.x); c.H *= 1 - .3 * on; c.lay(on, ARMY * .96, .9, .05, team=True); drape(c, .03, 1.0, (1, 1, .5), 31); folds(c, c.p.lu * c.row(10), .8, 7, .05, .15, .9, (-.6, .6), seed=14)
    m.trunk(vest=False, over=back); m.skirt(to=6.1, flare=1.16); m.neck(); m.hands(glove=False)
    m.trousers(loose=1.08, seed=13, bloused=False, colour=(rgb(44, 46, 56), rgb(60, 62, 72), rgb(34, 36, 46))); leg = m.leg.paint
    def shins(c):          # yellow cloth wound round the shins
        leg(c); c.lay(step(5.9, 6.2, c.z), L['cloth'][0], .9)          # below his shirt as dark as that, since it is seen there when he bends
        z = c.z + .12 * np.sin(c.v * 2 * np.pi); on = 1 - step(3.85, 3.91, z); c.H *= 1 - .5 * on; c.lay(on, YELLOW, .9, .03); [seam(c, np.where(on > .5, z - q, 9), .04, .03, .10) for q in (1.9, 2.4, 2.9, 3.4)]
    m.leg.paint = shins; m.boots(length=.92, wide=.90, laced=False)
    def strap(c): c.lay(c.all, YELLOW, .8); seam(c, edge_of(c) - .05, .02, .02, .12)
    for name, y in (('strap', 1), ('strap2', -1)): m.over_chest(name, [(y * .98, 9.2), (y * 1.0, 9.8), (y * .97, 10.5), (y * .92, 11.1), (y * .84, 11.9)], .50, strap, back_=[(y * 1.12, 9.2), (y * 1.14, 9.8), (y * 1.10, 10.5), (y * 1.02, 11.1), (y * .88, 11.9)])          # two broad yellow straps, straight down as in 2003: between them pale pouches before him, and behind him the army's colour
    for i, z in enumerate((9.78, 10.52)): m.pouch(f'mag{i}', (1, 0, z), 1.28, .62, .30, colour=L['canvas'], flap=.34, tab=False)
    def sash(c): c.lay(c.all, YELLOW * .96, .9); folds(c, c.p.lu * .5, .3, 5, .05, .08, 1.2, (-.2, .2), seed=3)
    a = np.array(round_(16)); m.add('sash', np.array([ring((-.03, 0, z), f, b, w, w, 2.3, a) for z, f, b, w in [(8.26, 1.08, 1.16, 1.62), (8.32, 1.22, 1.30, 1.76), (8.76, 1.24, 1.29, 1.74), (9.26, 1.13, 1.15, 1.60), (9.32, .94, .96, 1.42)]]), W_TRUNK, sash)
    m.wrap(army=True)
    m.only = 'a:1'; m.scarf('scarf1', army=True); m.head('head1', skull=True, full=1., mood=-.2)
    m.only = 'a:2'; m.scarf('scarf2', army=True, face=True); m.head('head2', skull=True, beard=.3)
    m.only = 'a:3'; m.scarf('scarf3', army=True); m.head('head3', skull=True, beard=.95, jaw=.94)
    m.only = 'b:1'; m.sleeves(army=False, loose=1.12, name='sleeve1')
    m.only = 'b:2'; m.sleeves(until=3.95, army=False, loose=1.12, name='sleeve2'); m.forearms(3.6)
    for name in ('sleeve1', 'sleeve2'):          # his shoulders, and yellow cuffs
        p = m.part(name); old = p.paint
        def shoulder(c, old=old): old(c); c.lay(band(5.30, 5.84, c.y, .02), YELLOW, .9, .03); on = 1 - step(2.68, 2.74, c.y + .08 * np.sin(c.v * 12.6)); c.H *= 1 - .5 * on; c.lay(on, ARMY * .96, .9, .03, team=True)
        p.paint = shoulder
    m.only = None; kalashnikov(m); longer(m, 1.7, 2.); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
