# A partisan of the campaign: a peaked hood in the army's colour, whose cloth falls to a point before and behind him, over a long near-black coat with a belt of olive cloth; shins wound in cloth of the army's colour down to the ankle, worn shoes of light brown leather; a dark cloth over mouth and nose, and a short gun in each hand.
from partisans_parts import *

REPLACES, CARRIES, WITHOUT = 'uipart_skn', 'guns', 'muzzlefx01, muzzlefx02'          # he never shoots: no flash
CHOICES = {'a': ('head', 'dark brows', 'an older one, grey brows')}
OLIVE = rgb(134, 114, 64)

def make():
    OWN = CARRIES == 'guns'          # his own way to stand with them, once movements.glb has it; until then his legs are set apart here
    m = Man(cloth=(rgb(22, 22, 26), rgb(44, 46, 52), rgb(14, 14, 17)), leather=rgb(160, 138, 104), sole=rgb(60, 58, 58), skin=rgb(196, 142, 100), hair=rgb(52, 42, 36), gun=rgb(60, 64, 66)); L = m.look; coat = L['cloth']
    torso(m); navy = (rgb(24, 30, 98), rgb(36, 44, 116), rgb(18, 22, 78)); L['cloth'] = navy; legs(m, low=2.75); L['cloth'] = coat
    over(m.leg, lambda c: c.lay(c.all, camo(c, *navy, seed=7))); low_boots(m, size=.88, toe=.28, wound=True); puttees(m, high=3.5); lean_hands(m); grasping(m); astride(m, .10 if OWN else .75)
    def bands(c): [c.lay(band(a, b, along(c, 1), .02), OLIVE, .9, .03) for a, b in ((2.50, 2.80), *WRIST[1:])]
    over(arms(m, 1.10), bands); coat_tails(m, coat, to=3.9, flare=1.44, cols=20, deep=.055, cleft=-.65, ahead=.1, light_=.5); sash(m, OLIVE)
    sash_ends(m, OLIVE, y=-.95)
    cowl(m, 'army', wide=1.40, back=9.2); hood(m, 'army'); mask(m, rgb(84, 34, 36)); short_guns(m, rgb(70, 114, 90), out=0, free=True) if OWN else short_guns(m, rgb(70, 114, 90), out=20, aside=25)
    m.only = 'a:1'; m.head('head1', beard=.3, mood=-.5)
    m.only = 'a:2'; m.head('head2', beard=.3, mood=-.1, jaw=1.05, skin=rgb(178, 124, 86)); m.only = None; bowed(m); return m
MOVES = [[('stand', 0, 30), ('stand', 1, 200), ('look_about', 1.5, 30), ('look_about', 3.9, 30)], [('walk', .3, 60), ('run', .1, 20), ('run', .3, -60), ('die_spin', 9, 30)], [('die_back', .3, 30), ('die_back', 9, 30), ('die_front', .6, 60), ('die_front', 9, 60)]]
