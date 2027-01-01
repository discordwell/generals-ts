# The American missile defender.
from body import *
from weapons import Javelin

REPLACES, CARRIES = 'nithnt_skn', 'tube'          # the game's model in whose place he stands; which movements are his
CHOICES = {'a': ('head', 'dark glasses and two tubes of night vision', 'an open face and the bracket alone', 'dark glasses and one tube')}

def make():
    m = Man(vest=rgb(76, 70, 50), web=rgb(64, 58, 42), cloth=(rgb(72, 92, 52), rgb(96, 110, 68), rgb(54, 72, 40)), cover=(rgb(186, 186, 158), rgb(210, 206, 184), rgb(146, 150, 122)), olive=rgb(38, 46, 34), iron=rgb(42, 46, 42), rubber=rgb(34, 36, 34), leather=rgb(190, 184, 154), lace=rgb(140, 134, 110), sole=rgb(64, 60, 50)); m.trunk(); m.braces()
    m.trousers(colour=(rgb(100, 144, 60), rgb(126, 164, 82), rgb(78, 118, 46))); m.knees(); m.boots(); m.cargo(); m.neck(); m.sleeves(); m.hands()
    V_ = m.look['vest']
    m.pouch('mag', (1, 0, 10.05), .70, 1.10, .34); m.pouch('mags', (1, .74, 10.03), .70, 1.10, .34, both=True); m.pouch('chest', (1, 0, 11.08), 1.25, .50, .16, flap=.5, tab=False)
    m.pouch('side', (-.05, 2, 9.9), .95, .95, .34, both=True); m.pouch('belt', (-.6, 1.6, 8.7), .72, .80, .34, flap=.45)
    m.pack(); m.bag(); m.helmet()
    m.only = 'a:1'; m.head('head1', eyes=False); m.goggles('goggles1'); m.night_vision('nv1', 2)
    m.only = 'a:2'; m.head('head2', eyes=True, beard=.3, jaw=1.08, mood=-.3); m.night_vision('nv2', 0)
    m.only = 'a:3'; m.head('head3', eyes=False, beard=.75, jaw=.94); m.goggles('goggles3'); m.night_vision('nv3', 1)
    m.only = None; Javelin(m); return m

MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.5, 30), ('load', 3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
