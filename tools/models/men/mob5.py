# The Angry Mob's boy, some sixteen years old, clearly smaller and slighter than the rest: thick dark hair, a cloth in the army's colour over mouth and nose and knotted behind, a green jacket with short sleeves over a shirt of undyed linen with brown sleeves, that hangs out, pale ochre trousers that are too wide for him, undyed canvas shoes. A small old pistol, and a rifle once the mob is armed.
from mob_parts import *
from usa_crew_parts import smaller
import women_parts as slight

REPLACES, CARRIES = 'uimob05_skn', 'angry'
BRINGS = {'armed': 'angry_rifle'}          # the upgrade that arms the mob
CHOICES = {'a': ('head', 'hair parted on his left', 'longer hair, browner')}

def make():
    linen = (rgb(156, 140, 110), rgb(170, 154, 124), rgb(132, 118, 92)); green = (rgb(8, 104, 56), rgb(22, 122, 72), rgb(2, 82, 42)); ochre = (rgb(214, 128, 0), rgb(232, 144, 6), rgb(180, 104, 0)); red = rgb(104, 52, 44)
    m = Man(cloth=linen, skin=rgb(214, 158, 114), hair=rgb(18, 14, 15), gun=rgb(50, 52, 58))
    m.neck(); slight.her_hands(m, .98); shirt(m, to=6.9, tails=.5, lean=.80, broad=.88, flare=1.06, collar=.15, buttons=False)
    def sleeves(c): c.lay(step(3.66, 3.60, c.y), camo(c, *green, size=.6, seed=5, k=.6), .9, .05); c.lay(step(3.66, 3.72, c.y), red, .9, .02)
    jacket = open_jacket(m, green); arms(m, lean=.70, loose=1.10, shoulder=.84, over=sleeves, onto=[jacket], begin=1.0); trousers(m, ochre, to=1.0, wide=.72); street_shoes(m, rgb(196, 182, 152), rgb(222, 218, 205), lace=rgb(150, 138, 116), size=1.0, dirt=.25); mask(m)
    m.only = 'a:1'; face(m, 'head1', jaw=.90, mood=-.8); parted(m, 'hair1', streaks=.35)
    m.only = 'a:2'; face(m, 'head2', jaw=.88, mood=-.5, skin=rgb(196, 138, 96)); parted(m, 'hair2', rgb(36, 24, 19), -.28, .8, .22, 9)
    m.only = None; old_pistol(m, 1.9); lighter(m, CARRIES, 3000); rifle(m); lined(m, m.body, ochre[2] * .5); smaller(m, .93); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('aim', 0, 30), ('fire', .04, -40), ('reload', 1.2, 30), ('stand_3', 1.5, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
