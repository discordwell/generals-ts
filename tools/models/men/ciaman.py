# The man of the intelligence service: a dark suit, white shirt and dark tie, sunglasses, a thin tube from his ear into the collar, a pistol.
from suits_parts import *

REPLACES, CARRIES = 'aiciaoff_skn', 'pistol'
CHOICES = {'a': ('head', 'brown hair, parted', 'dark skin, hair cut close')}

def make():
    m = Man(**{**SUIT, **dict(hair=rgb(105, 82, 60))}); dark, black = rgb(156, 108, 78), rgb(79, 68, 65)
    jacket(m); shirt(m); lapels(m); arms(m); slacks(m); shoes(m); earpiece(m); sunglasses(m)
    m.only = 'a:1'; neck(m); hands(m); face(m, 'head1', eyes=False, skull=True, bald=True, shaven=.35, jaw=1.04, mood=.35); hair(m, 'hair1'); m.ears('ear1')
    m.only = 'a:2'; neck(m, 'neck2', dark); hands(m, tag='2', skin=dark); face(m, 'head2', black, eyes=False, skull=True, bald=True, shaven=.2, jaw=.98, mood=.35, skin=dark); hair(m, 'hair2', black, parting=None, thick=.45); m.ears('ear2', dark)
    m.only = None; pistol(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', .8, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
