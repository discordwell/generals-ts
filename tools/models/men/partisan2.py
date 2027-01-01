# Another partisan of the campaign: a pale grey hood with a border in the army's colour, sleeves and a broad sash of the same, over a long coat as dark as a wood at night, trousers and soft boots of a dark grey-blue; an old rifle painted green.
from partisans_parts import *
from weapons import kalashnikov

REPLACES, CARRIES, WITHOUT = 'uipart2_skn', 'hip_held', 'muzzlefx01'          # he never shoots: no flash
CHOICES = {'a': ('head', 'dark brows', 'an older one, darker skin')}
GREY = rgb(138, 140, 136)

def make():
    m = Man(cloth=(rgb(24, 33, 29), rgb(40, 55, 45), rgb(18, 24, 23)), leather=rgb(32, 40, 55), sole=rgb(60, 60, 62), skin=rgb(198, 144, 102), hair=rgb(48, 40, 36), gun=rgb(28, 32, 33), wood=rgb(28, 42, 36)); L = m.look; coat = L['cloth']; pale = (rgb(70, 91, 118), rgb(85, 107, 135), rgb(58, 76, 101))
    torso(m); legs(m); over(m.leg, lambda c: c.lay(c.all, camo(c, *pale, seed=7))); low_boots(m, size=.88, toe=1.2); lean_hands(m); astride(m, .40 if CARRIES == 'rifle' else .05)
    def red(c):          # from the shoulder down; black bands round the lower arm
        y = along(c, 1); c.lay(step(1.71, 1.74, y), ARMY, .9, .03, team=True); [c.lay(band(a, b, y, .02), coat[2], .9, .02) for a, b in (*WRIST[:2], (5.60, 6.1))]
    over(arms(m, 1.04), red)
    coat_tails(m, coat, to=4.3, flare=1.30, cols=20, deep=.06, cleft=-.6, ahead=-.1, light_=.3, paint=lined(rgb(150, 44, 46))); leather = rgb(74, 50, 36)
    def border(c): c.col = c.col * (1 - .25 * step(.10, .02, edge_of(c, .05)))[..., None]; drape(c, .03, 1.2)
    over(m.pouch('bag', (.30, -2.5, 7.95), .92, .98, .34, on=m.tails, colour=leather, weights=W_TAILS), border)
    sash(m, 'army', high=.95); sash_ends(m, 'army'); cowl(m, GREY, front=9.9, back=9.9, wide=1.22); hood(m, GREY, hem='army'); mask(m, rgb(36, 36, 42))
    m.only = 'a:1'; m.head('head1', beard=.3, mood=-.3)
    m.only = 'a:2'; m.head('head2', beard=.3, mood=-.55, jaw=1.05, skin=rgb(172, 120, 84)); m.only = None; kalashnikov(m); return m
MOVES = [[('stand', 0, 30), ('stand', 1, 200), ('look_about', 1.5, 30), ('look_about', 3.9, 30)], [('walk', .3, 60), ('run', .1, 20), ('run', .3, -60), ('die_spin', 9, 30)], [('die_back', .3, 30), ('die_back', 9, 30), ('die_front', .6, 60), ('die_front', 9, 60)]]
