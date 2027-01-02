# The GLA's rebel with the poison: a black suit with yellow shins above pale grey rubber boots, shoulders and upper arms in the army's colour, belt, cuffs and straps, a mask with two large pale panes below the rebel's head cloth, on his back two large canisters in the army's colour whose pipes stand over his shoulders, from there a hose along his right arm to what he holds at his hip and sprays with in a slow sweep: a long flat gun of blue steel with a large yellow bottle slanting down below it.
from body import *
from gla_heroes_parts import arm_hose, army_gloves, canisters, filters, gas_mask, leggings, over, poison_gun, tighter

REPLACES, CARRIES = 'uirgrdtox_skn, uirgrdtoxf_skn', 'spray'
CHOICES = {'a': ('mask', 'one filter before his mouth', 'a filter on his left cheek', 'a small filter on each cheek')}
YELLOW, RUBBER = rgb(230, 212, 50), rgb(56, 56, 62)

def make():
    m = Man(cloth=(rgb(38, 38, 44), rgb(54, 54, 61), rgb(29, 29, 35)), web=YELLOW, vest=rgb(60, 58, 54), leather=rgb(200, 205, 206), sole=rgb(84, 88, 90), skin=RUBBER, hair=RUBBER, gun=rgb(88, 112, 130))
    m.trunk(vest=False); m.neck(); m.hands(); army_gloves(m); m.trousers(loose=1.0, seed=13, bloused=False); leggings(m, YELLOW * 1.45, 1.3); m.boots(length=.94, wide=.94, laced=False)
    def cuff(c): c.lay(step(5.14, 5.18, c.y), YELLOW, .7, .05); seam(c, c.y - 5.30, .03, .02, .10)
    m.sleeves(army=False, loose=.96); over(m, 'sleeve', cuff); over(m, 'sleeve', lambda c: c.lay(1 - step(4.16, 4.22, c.y), ARMY * .96, .9, .03, team=True))
    def strap(c): c.lay(c.all, YELLOW, .7); q = c.z - 9.24; c.lay(band(-.11, .11, q, .015), RUBBER, .6, .04); c.lay(band(-.05, .05, q, .012) * band(.14, .86, c.v, .02), YELLOW * .8, .7)
    for k, y in (('strap', 1), ('strap2', -1)): m.over_chest(k, [(y * 1.10, 8.62), (y * 1.12, 9.0), (y * 1.10, 9.45), (y * 1.06, 9.95), (y * 1.0, 10.5), (y * .95, 11.1), (y * .86, 11.9)], .46, strap)          # round the belt below
    m.wrap(army=True, tail=False); tighter(m, 'wrap'); m.scarf(colour=(RUBBER, RUBBER * 1.25, RUBBER * .85)); gas_mask(m)
    for i in (1, 2, 3): m.only = f'a:{i}'; filters(m, f'filter{i}', i)
    m.only = None; canisters(m); arm_hose(m); poison_gun(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', 1.1, -40), ('fire', 3.3, 30), ('walk_fire', .3, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
