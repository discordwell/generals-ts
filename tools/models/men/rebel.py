# The GLA's rebel: all in black, a cloth in the army's colour wound round head and neck and another round shins and feet, a waistcoat over a long shirt, a red sash, a belt of cartridges across his chest, an old rifle.
from body import *
from weapons import kalashnikov

REPLACES, CARRIES = 'uirgrd_skn, uirgrd_f_skn', 'rifle'
CHOICES = {'a': ('head', 'a full beard', 'the scarf over his face', 'young, a short beard'), 'b': ('shirt', 'sleeves down', 'sleeves rolled up')}

# The owner, 2027-01-01: the army's colour a little stronger from the usual camera than on the game's man.
def make():
    m = Man(cloth=(rgb(50, 47, 52), rgb(68, 63, 64), rgb(38, 36, 42)), web=rgb(104, 74, 48), vest=rgb(122, 92, 62), canvas=rgb(140, 120, 84), leather=rgb(84, 58, 40), lace=rgb(90, 72, 54), sole=rgb(58, 48, 40), skin=rgb(190, 138, 98), hair=rgb(66, 52, 42), wood=rgb(84, 50, 30), gun=rgb(44, 48, 52), scarf=(rgb(178, 168, 142), rgb(200, 192, 168), rgb(96, 88, 78)))
    L = m.look; dark = (rgb(80, 88, 102), rgb(100, 106, 118), rgb(62, 68, 82))
    def waistcoat(c):
        on = c.rows(7, 15, .004) * (1 - (c.x > 0) * step(-.03, .03, .34 + (c.z - 9.1) * .10 - np.abs(c.y))); c.H *= 1 - .3 * on; c.lay(on, camo(c, *dark, seed=9), .9, .05); drape(c, .03, 1.0, (1, 1, .5), 31); folds(c, c.p.lu * c.row(10), .8, 7, .05, .15, .9, (-.6, .6), seed=14)
    m.trunk(vest=False, over=waistcoat); m.skirt(to=6.1, flare=1.16); m.neck(); m.hands(glove=False)
    m.trousers(loose=1.08, seed=13, bloused=False, colour=(rgb(80, 88, 104), rgb(100, 108, 122), rgb(62, 70, 86))); leg = m.leg.paint
    def shins(c):          # cloth in the army's colour wound round the shins
        leg(c); c.lay(step(5.9, 6.2, c.z), L['cloth'][0], .9)          # below his shirt as dark as that, since it is seen there when he bends
        z = c.z + .12 * np.sin(c.v * 2 * np.pi); on = 1 - step(2.75, 2.81, z); c.H *= 1 - .5 * on; c.lay(on, ARMY, .9, .03, team=True); [seam(c, np.where(on > .5, z - q, 9), .04, .03, .10) for q in (1.5, 1.9, 2.3)]
    m.leg.paint = shins; m.boots(length=.94, wide=.94, laced=False)
    for name in ('shaft', 'foot'):          # and round his feet
        part = m.part(name); old = part.paint
        def wound(c, old=old): old(c); on = step(.24, .30, c.z); c.lay(on, ARMY * .94, .9, .02, team=True); d = (c.z + .55 * c.x) % .42; c.H += on * .03 * step(0, .07, d); c.col = c.col * (1 - on * .22 * np.exp(-(d / .05) ** 2))[..., None]
        part.paint = wound
    def rounds(c):          # cartridges side by side on leather
        c.lay(c.all, L['web'], .8); d = c.s % .21 - .105; on = (1 - step(.060, .080, np.abs(d))) * band(.16, .84, c.v, .03); c.lay(on, rgb(196, 158, 84), .45, .05); c.lay(on * step(.70, .74, c.v), rgb(150, 104, 66), .5)
    m.over_chest('rounds', [(-1.35, 9.0), (-.7, 9.7), (.05, 10.45), (.7, 11.2), (.95, 11.85)], .52, rounds, back_=[(-1.35, 9.0), (-.7, 9.7), (.05, 10.45), (.7, 11.2), (.95, 11.85)])
    def sash(c): c.lay(c.all, rgb(104, 40, 34), .9); folds(c, c.p.lu * .5, .3, 5, .05, .08, 1.2, (-.2, .2), seed=3)
    a = np.array(round_(16)); m.add('sash', np.array([ring((-.03, 0, z), f, b, w, w, 2.3, a) for z, f, b, w in [(8.26, 1.08, 1.16, 1.62), (8.32, 1.22, 1.30, 1.76), (8.76, 1.24, 1.29, 1.74), (9.26, 1.13, 1.15, 1.60), (9.32, .94, .96, 1.42)]]), W_TRUNK, sash)
    m.pouch('side', (-.05, 2, 9.0), .8, .9, .34, colour=L['canvas']); m.wrap(army=True)
    m.only = 'a:1'; m.scarf('scarf1', army=True); m.head('head1', skull=True, full=1., mood=-.2)
    m.only = 'a:2'; m.scarf('scarf2', army=True, face=True); m.head('head2', skull=True, beard=.3)
    m.only = 'a:3'; m.scarf('scarf3', army=True); m.head('head3', skull=True, beard=.95, jaw=.94)
    m.only = 'b:1'; m.sleeves(army=False, loose=1.12, name='sleeve1')
    m.only = 'b:2'; m.sleeves(until=3.95, army=False, loose=1.12, name='sleeve2'); m.forearms(3.6)
    m.only = None; kalashnikov(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
