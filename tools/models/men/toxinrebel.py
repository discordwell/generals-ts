# The GLA's rebel with the poison: a black suit with yellow shins, belt, cuffs and straps, a mask with two large pale panes below the rebel's head cloth, on his back two large canisters in the army's colour whose pipes stand over his shoulders, in his hands a long thick tube of blue steel.
from body import *
from gla_heroes_parts import army_boots, army_gloves, canisters, filters, gas_mask, leggings, over, poison_gun, tighter

REPLACES, CARRIES = 'uirgrdtox_skn, uirgrdtoxf_skn', 'rifle'
CHOICES = {'a': ('mask', 'one filter before his mouth', 'a filter on his left cheek', 'a small filter on each cheek')}
YELLOW, RUBBER = rgb(230, 212, 50), rgb(56, 56, 62)

def make():
    m = Man(cloth=(rgb(56, 56, 62), rgb(76, 76, 82), rgb(43, 43, 49)), web=YELLOW, vest=rgb(60, 58, 54), leather=rgb(70, 70, 70), sole=rgb(40, 40, 40), skin=RUBBER, hair=RUBBER, gun=rgb(88, 112, 130))
    m.trunk(vest=False); m.neck(); m.hands(); army_gloves(m); m.trousers(loose=1.0, seed=13, bloused=False); leggings(m, YELLOW, 1.85); m.boots(length=.94, wide=.94, laced=False); army_boots(m, top=1.85)
    def cuff(c): c.lay(step(5.14, 5.18, c.y), YELLOW, .7, .05); seam(c, c.y - 5.30, .03, .02, .10); on = band(1.95, 3.20, c.y, .03); c.H *= 1 - .5 * on; c.lay(on, ARMY, .9, .04, team=True)
    m.sleeves(army=False, loose=.96); over(m, 'sleeve', cuff)
    for k, y in (('strap', 1), ('strap2', -1)): m.over_chest(k, [(y * 1.16, 9.1), (y * 1.04, 10.0), (y * .95, 11.1), (y * .86, 11.9)], .46, plain(YELLOW, .7))
    m.wrap(army=True, tail=False); tighter(m, 'wrap'); m.scarf(colour=(RUBBER, RUBBER * 1.25, RUBBER * .85)); gas_mask(m)
    for i in (1, 2, 3): m.only = f'a:{i}'; filters(m, f'filter{i}', i)
    m.only = None; canisters(m); poison_gun(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
