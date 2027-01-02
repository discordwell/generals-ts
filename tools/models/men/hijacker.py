# The GLA's hijacker: a flat cap in the army's colour, a shawl of the same over a long pale coat that is open in front, an old satchel on his back, and in it the long iron with which he opens other people's cars. No rifle.
from gla_street_parts import *
import gla_finds as gla
from gla_finds import with_
import rank_finds
from rank_finds import from_

REPLACES, CARRIES = 'uihjck_skn', carries('thief')

DARK_BLUE = (rgb(28, 32, 74), rgb(36, 41, 90), rgb(22, 25, 58)); PALE = (rgb(182, 183, 181), rgb(196, 197, 194), rgb(166, 166, 162))
def his_coat(m, cloth):
    """The long coat with its lapels and wide sleeves."""
    coat_sleeves(m, cuff=ARMY); gla.dyed(m, ['sleeve'], cloth); coat(m, colour=cloth); lapels(m, [m.worn, m.body], cloth[1])
def legs(m, cloth): m.trousers(loose=.90, seed=13); gla.dyed(m, ['trouser'], cloth)
def wound_boots(m):
    """Boots, and cloth wound round his shins above them."""
    m.boots(wide=.96, laced=False)
    def wraps(c): c.H *= .3; c.lay(c.all, rgb(212, 190, 140), .9); q = (c.z + .10 * np.cos(c.v * 2 * np.pi)) % .46 - .23; c.H += .05 * np.sqrt(np.clip(1 - (q / .23) ** 2, 0, 1)); c.col = c.col * (1 - .55 * step(.14, .22, np.abs(q)))[..., None]
    repaint(m.part('shaft'), wraps)
WEARS = dict([gla.faces(), ('c', ('coat', [(1, 'a pale coat', with_(his_coat, PALE)), (2, 'a grey one', with_(his_coat, tuple(c * 1.15 for c in gla.GREYISH))), (3, 'one washed blue', with_(his_coat, tuple(c * .86 for c in gla.WASHED))), (4, 'one the colour of sand', with_(his_coat, tuple(c * .92 for c in gla.SAND)))])),
    ('h', ('hat', [(1, 'a flat cap', with_(flat_cap, colour=(PALE[0], PALE[1], rgb(58, 50, 47)))), (2, 'a cloth tied behind', with_(gla.tied_behind, scarf=False)), (3, 'a woollen hat', with_(gla.woollen_hat, scarf=False)), (4, 'a checked cloth tied behind', with_(gla.checked_cloth, scarf=False))])),
    ('p', ('trousers', [(1, 'dark blue trousers', with_(legs, DARK_BLUE)), (2, 'black ones', with_(legs, gla.BLACK)), (3, 'green ones', with_(legs, gla.GREEN))])),
    ('f', ('feet', [(1, 'boots', wound_boots), (2, 'sandals', gla.sandals), (3, 'trainers', gla.trainers)]))])
EARNED = {
    'x:1': from_('veteran', 'disc', 'the polished cap of a wheel on each shoulder', lambda m: rank_finds.car_discs(m, rank_finds.TWO)),
    't:1': from_('elite', 'disc', 'four more', lambda m: rank_finds.car_discs(m, rank_finds.SIX)),
    'u:1': from_('elite', 'bag', 'a large hub cap on his bag', rank_finds.bag_cap),
    'r:1': from_('heroic', 'heroic', 'the caps of many wheels round his neck', rank_finds.car_discs)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(gla.words(WEARS))})

def make():
    pale, blue = PALE, DARK_BLUE; shirt = rgb(76, 56, 42)
    m = Man(cloth=pale, web=rgb(78, 56, 40), leather=rgb(104, 73, 42), lace=rgb(82, 64, 46), sole=rgb(54, 44, 36), skin=rgb(186, 132, 92), hair=rgb(56, 44, 38), scarf=(rgb(178, 168, 142), rgb(200, 192, 168), rgb(70, 62, 60))); L = m.look
    def breast(c):          # what one sees between the two halves of the coat
        on = (c.x > 0) * (1 - step(-.02, .02, np.abs(c.y) - .56)) * (c.u < c.row(15)) * (c.u > c.row(6)); c.H *= 1 - .4 * on; c.lay(on, shirt, .9, -.02); seam(c, np.where(on > .5, c.y, 9), .03, .02, .2); low = 1 - step(8.60, 8.64, c.z); c.lay(low * (1 - c.rows(5, 7, .003)), blue[0]); buckle = (c.x > 0) * c.rows(5, 7, .003); c.lay(buckle * band(-.2, .2, c.y), rgb(160, 140, 92), .5, .03)
    m.trunk(vest=False, over=breast); m.neck(); m.hands(glove=False);
    gla.dress(m, {'c': WEARS['c']}); worn = [m.worn, m.body]; shawl(m, worn); satchel(m, colour=rgb(126, 112, 84)); iron_bar(m)
    sling(m, 'strap', worn, [(-1.25, .95, 11.4), (-.5, 1.0, 11.8), (.35, .95, 11.7), (42, 11.15), (26, 10.8), (8, 10.45), (-10, 10.15), (-28, 9.9), (-50, 9.68), (-75, 9.5), (-105, 9.35), (-135, 9.25), (-1.35, -.75, 9.2)], .32, plain(rgb(104, 92, 70), .8), lift=[-.06, -.06, -.04, .08, .12, .15, .15, .10, .02, 0, 0, 0, 0]); sling(m, 'strap-end', worn, [(-1.35, -.75, 9.2), (-135, 9.25), (-120, 9.3), (-105, 9.35)], .36, plain(rgb(104, 92, 70), .8), lift=[.03, .05, .05, .04], bones=solid('pack')); gla.dress(m, {k: w for k, w in WEARS.items() if k != 'c'}); gla.lighter(m, CARRIES, 4700); rank_finds.wear(m, EARNED); rank_finds.healed(m, arm_at=(4.2, 4.85), leg=None, arm=[p.name for p in m.parts if p.name.startswith('sleeve')]); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 200), ('cheer', 1, 30), ('wounded', 1, 60), ('hurt', .2, 40)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
