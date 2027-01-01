# A farmer who carries water: a pointed straw hat, an undyed shirt over green trousers, sandals, and across his shoulders a pole with a bucket at each end, which he holds with both hands. `yoke` in moves_people.py.
from people_parts import *

REPLACES, CARRIES = 'ciufrm1_skn', 'yoke'
CHOICES = {'a': ('head', 'young', 'older, a thin grey beard')}

def make():
    m = Man(skin=rgb(206, 150, 102), hair=rgb(40, 34, 34)); white = rgb(212, 170, 108); green = plain_cloth(rgb(44, 136, 74), .2)
    trousers(m, green, to=2.5, below=7.35); shirt(m, white, green, hem=7.35, opening=.6, over=buttons()); sandals(m); neck(m); yoke(m, staves=rgb(140, 94, 50)); arms(m, white, hem=2.95, shade=.1, raised=True); hands(m)
    straw_hat(m)
    m.only = 'a:1'; somebody(m, 'head1', jaw=.94, cheek=1.3, nose=.85, shaven=.08, mood=.3, crop=13.66, under=True, apart=1.04)
    m.only = 'a:2'; somebody(m, 'head2', jaw=.90, cheek=1.5, nose=.9, full=.97, age=1., shaven=.05, mood=.2, crop=13.80, under=True, hair=rgb(92, 86, 84), beard=.55, moustache=.6, grey=rgb(176, 170, 160), apart=1.04)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('look_about', 2.3, 40), ('walk', .3, 60), ('run', .1, 20)], [('run', .3, -60), ('die_back', .2, 60), ('die_back', .4, 60), ('die_back', 9, 30)], [('die_front', .3, 30), ('die_front', 9, 60), ('die_spin', 9, 30), ('flail', .3, 30)]]
