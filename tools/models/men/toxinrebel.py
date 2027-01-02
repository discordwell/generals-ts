# The GLA's rebel with the poison: a black suit with yellow shins above boots of a dull ochre rubber, shoulders and upper arms in the army's colour, belt, cuffs and straps, a mask with two large pale panes below the rebel's head cloth, on his back two large canisters in the army's colour whose pipes stand over his shoulders, from there a hose along his right arm to what he holds at his hip and sprays with in a slow sweep: a long flat gun of blue steel with a large yellow bottle slanting down below it.
from body import *
from gla_heroes_parts import with_legs, arm_hose, army_gloves, canisters, filters, gas_mask, leggings, over, poison_gun, tighter
import gla_finds as gla
from gla_finds import with_
import rank_finds
from rank_finds import from_

REPLACES, CARRIES = 'uirgrdtox_skn, uirgrdtoxf_skn', 'spray'
YELLOW, RUBBER = rgb(230, 212, 50), rgb(56, 56, 62)

def on_mask(make):
    """A hat that sits closer over the brow, so that one sees the panes of his mask."""
    def hat(m):
        first = len(m.parts); make(m)
        for p in m.parts[first:]:
            if p.net[..., 2].max() > 14.2 or p.name.endswith('peak'): tighter(m, p.name, .84 if p.name != 'cap-peak' else .78)
    return hat
heads = gla.army_heads(('the cloth of the rebels wound round his head', lambda m: m.wrap(army=True, tail=False)))
def arms(m, cloth):
    m.sleeves(army=False, loose=1.14); gla.dyed(m, ['sleeve'], cloth)
    def cuff(c): c.lay(band(5.14, 5.44, c.y, .015), YELLOW, .7, .05)
    over(m, 'sleeve', cuff); over(m, 'sleeve', lambda c: c.lay(1 - step(2.80, 2.86, c.y), ARMY * .96, .9, .03, team=True))
def legs(m, cloth, stripe=None): m.trousers(loose=1.20, seed=13, bloused=False); gla.dyed(m, ['trouser'], cloth, stripe); leggings(m, YELLOW * 1.36, 1.0)
dim = lambda cloth, k: tuple(c * k for c in cloth)          # from the knee up and at the arms he is nearly black, whatever the cloth: so one finds him
SUIT = (rgb(38, 38, 44), rgb(54, 54, 61), rgb(29, 29, 35))
WEARS = dict([('a', ('mask', [(i, what, lambda m, i=i: filters(m, 'filter', i)) for i, what in ((1, 'one filter before his mouth'), (2, 'a filter on his left cheek'), (3, 'a small filter on each cheek'))])),
    (heads[0], (heads[1][0], [(i, what, on_mask(f)) for i, what, f in heads[1][1] if 'checked' not in what])),
    ('s', ('sleeves', [(1, 'black sleeves', with_(arms, SUIT)), (2, 'dark green ones', with_(arms, dim(gla.GREEN, .62))), (3, 'dark blue ones', with_(arms, dim(gla.JEANS, .58)))])),
    ('p', ('trousers', [(1, 'black trousers', with_(legs, SUIT)), (2, 'dark jeans', with_(legs, dim(gla.JEANS, .62))), (3, 'dark green ones', with_(legs, dim(gla.GREEN, .58))), (4, 'dark grey ones', with_(legs, dim(gla.GREYISH, .62)))]))])
EARNED = {
    'x:1': from_('veteran', 'belt', 'a second belt of cartridges, polished', rank_finds.bright_belt),
    't:1': from_('elite', 'pins', 'the rings of his grenades on a chain round his neck', rank_finds.pins),
    'u:1': from_('elite', 'arm-rounds', 'cartridges round both arms', rank_finds.arm_rounds),
    'r:1': from_('heroic', 'heroic', 'a helmet of the other side and a hub cap as guards on his shoulders', lambda m: rank_finds.guards(m, True))}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(gla.words(WEARS))})

def make():
    m = Man(cloth=(rgb(38, 38, 44), rgb(54, 54, 61), rgb(29, 29, 35)), web=RUBBER * .8, vest=rgb(60, 58, 54), leather=rgb(184, 166, 94), sole=rgb(72, 64, 46), skin=RUBBER, hair=RUBBER, gun=rgb(66, 92, 114))
    m.trunk(vest=False); m.skirt(to=6.5, flare=1.12); with_legs(m); m.neck(); m.hands(); army_gloves(m); m.boots(length=.94, wide=.94, laced=False)
    def strap(c): c.lay(c.all, YELLOW, .7); q = c.z - 9.24; c.lay(band(-.11, .11, q, .015), RUBBER, .6, .04); c.lay(band(-.05, .05, q, .012) * band(.14, .86, c.v, .02), YELLOW * .8, .7)
    for k, y in (('strap', 1), ('strap2', -1)): m.over_chest(k, [(y * 1.10, 8.62), (y * 1.12, 9.0), (y * 1.10, 9.45), (y * 1.06, 9.95), (y * 1.0, 10.5), (y * .95, 11.1), (y * .86, 11.9)], .46, strap)          # round the belt below
    m.scarf(army=True); gas_mask(m)
    canisters(m); gla.dress(m, WEARS); arm = m.part('sleeve-s1'); arm.name = 'sleeve'; arm_hose(m); arm.name = 'sleeve-s1'; poison_gun(m);          # the hose lies on his sleeve, which has one form in every cloth
    gla.lighter(m, CARRIES, 4900); rank_finds.wear(m, EARNED); rank_finds.healed(m, arm_at=(4.2, 4.85), head=None, leg=[p.name for p in m.parts if p.name.startswith('trouser')], arm=[p.name for p in m.parts if p.name.startswith('sleeve')]); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', 1.1, -40), ('fire', 3.3, 30), ('walk_fire', .3, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
