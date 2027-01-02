# The man of the intelligence service: a dark blue jacket over grey trousers, white shirt and dark tie, sunglasses, a thin tube from his ear into the collar, a pistol, and below his jacket a charge that he lays.
from suits_parts import *
import rank_finds

REPLACES, CARRIES = 'aiciaoff_skn', 'pistol'
CHOICES = {**rank_finds.HEALED, **({'a': ('head', 'brown hair, parted', 'dark skin, grey hair cut close')})}

def make():
    m = Man(**{**SUIT, **dict(skin=rgb(236, 168, 110), hair=rgb(150, 108, 56), cloth=(rgb(2, 5, 17), rgb(4, 8, 22), rgb(1, 3, 13)), gleam=rgb(172, 180, 200), sheen=1.6, slacks=(rgb(9, 10, 16), rgb(12, 13, 20), rgb(7, 8, 13)), shine=rgb(206, 207, 212))}); dark, grey = rgb(172, 108, 68), rgb(150, 146, 138)
    jacket(m, open_=.07); shirt(m, wide=.9); lapels(m); arms(m); slacks(m, light=1., wide=35); shoes(m, polish=.9); earpiece(m, 1); sunglasses(m)
    m.only = 'a:1'; neck(m); hands(m); face(m, 'head1', eyes=False, skull=True, bald=True, shaven=.35, jaw=1.04, mood=.35); hair(m, 'hair1'); low_ears(m, 'ear1')
    m.only = 'a:2'; neck(m, 'neck2', dark); hands(m, tag='2', skin=dark); face(m, 'head2', grey, eyes=False, skull=True, bald=True, shaven=.2, jaw=.98, mood=.35, skin=dark); hair(m, 'hair2', grey, parting=None, thick=.45); low_ears(m, 'ear2', dark)
    m.only = None; pistol(m, charge=True); rank_finds.healed(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', .8, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
