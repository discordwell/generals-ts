# The Angry Mob's first man with a pistol, the one who has lived longest: a long brown shirt down to the knee, a pale cloth tied over his hair, a dark beard, green trousers with broad undyed hems, sandals; round his waist and each arm a cloth in the army's colour. An old pistol, and a rifle once the mob is armed.
from mob_parts import *

REPLACES, CARRIES = 'uimob01_skn', 'angry'
BRINGS = {'armed': 'angry_rifle'}          # the upgrade that arms the mob
CHOICES = {'a': ('head', 'a full dark beard', 'an older one, a grey beard')}

def make():
    brown = (rgb(110, 65, 2), rgb(126, 79, 6), rgb(90, 51, 0)); green = (rgb(58, 96, 74), rgb(76, 114, 92), rgb(42, 76, 58)); cream = (rgb(230, 208, 132), rgb(242, 224, 158), rgb(188, 164, 98))
    m = Man(cloth=brown, scarf=cream, skin=rgb(206, 146, 100), hair=rgb(48, 38, 32), gun=rgb(50, 52, 56))
    m.neck(); bare_hands(m); shirt(m, to=4.55, tails=.9, lean=.90, flare=1.06, open_=.35, fold=.45); sash(m, 8.42, 9.28)
    arms(m, lean=.88, over=lambda c: band_on(c, 2.05, 3.3)); trousers(m, green, to=1.6, wide=.74, cuff=rgb(230, 190, 116), high=2.0); sandals(m, 1.6, leather=rgb(236, 192, 116), broad=True)
    head_cloth(m, stripe=rgb(150, 112, 52))
    m.only = 'a:1'; face(m, 'head1', full=.7, mood=-.7)
    m.only = 'a:2'; face(m, 'head2', full=.6, jaw=1.05, mood=-.5, colour=rgb(112, 102, 92), grey=(rgb(122, 109, 96), rgb(156, 144, 128), rgb(196, 186, 168)))
    m.only = None; old_pistol(m, 2.3); lighter(m, CARRIES, 3000, keep={'trunk': 1.5, 'sash-end': 9., 'cloth': 1.4}); rifle(m); lined(m, m.body, brown[2] * .62, off=.05); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('aim', 0, 30), ('fire', .04, -40), ('reload', 1.2, 30), ('stand_3', 1.5, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
