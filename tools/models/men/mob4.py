# The Angry Mob's stout one: a cloth in the army's colour knotted over his bald head, a blue-grey undershirt over a belly broader than his shoulders, bare heavy arms, dark trousers, light shoes. He throws stones, until he has a rifle.
from mob_parts import *

REPLACES, CARRIES, WITHOUT = 'uimob04_skn', 'angry_throw', 'muzzlefx01'          # the flash of a pistol that he does not have
BRINGS = {'armed': 'angry_rifle'}          # the upgrade that arms the mob
CHOICES = {'a': ('head', 'a moustache', 'a grey beard'), 'b': ('throws', 'a stone', 'half a brick')}

def make():
    grey = (rgb(104, 116, 126), rgb(120, 133, 143), rgb(85, 96, 105)); khaki = (rgb(106, 86, 40), rgb(122, 100, 52), rgb(86, 70, 32)); skin = rgb(210, 152, 108)
    m = Man(cloth=grey, skin=skin, hair=rgb(50, 40, 34))
    bare_hands(m); shirt(m, to=7.15, lean=1.05, belly=.80, stout=.54, broad=.97, flare=1.0, collar=0, buttons=False, over=lambda c: undershirt(m, c)); arms(m, hem=0, lean=1.06, shoulder=1.02, name='arm', over=lambda c: band_on(c, 2.45, 3.0), begin=.94)
    trousers(m, khaki, to=1.0, wide=.95); street_shoes(m, rgb(222, 180, 118), rgb(74, 58, 44), lace=rgb(120, 92, 60)); head_cloth(m, army=True)
    m.only = 'a:1'; face(m, 'head1', mood=-.8, bald=True, shaven=.18); shout(m, 'head1')
    m.only = 'a:2'; face(m, 'head2', full=.6, mood=-.6, bald=True, colour=rgb(112, 102, 92), grey=(rgb(122, 109, 96), rgb(156, 144, 128), rgb(196, 186, 168)))
    m.only = 'b:1'; stone(m, size=.72, seed=8, colour=rgb(188, 178, 158))
    m.only = 'b:2'; brick(m, size=1.12, colour=rgb(214, 124, 84))
    m.only = None; lighter(m, CARRIES, 3000, keep=dict(trunk=1.8)); rifle(m); seat('muzzle', 'weapon', (2.35, 0, .50)); lined(m, m.body, khaki[2] * .5); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('ready', .75, 30), ('strike', .07, -40), ('strike', .35, 30), ('strike', 1.1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
