# His neighbour: a pointed straw hat, an undyed shirt over dark green trousers, and at his left hip a deep basket of seed on a dark strap over that shoulder, which his hand holds. `basket` in moves_people.py.
from people_parts import *

REPLACES, CARRIES = 'ciufrm3_skn', 'basket'
CHOICES = {'a': ('head', 'broad, a moustache', 'young, narrow')}

def make():
    m = Man(skin=rgb(204, 146, 98), hair=rgb(38, 33, 34)); white = rgb(212, 182, 136); dark = plain_cloth(rgb(22, 84, 68), .2); black = rgb(50, 42, 40)
    trousers(m, dark, to=2.9, below=7.4); shirt(m, white, dark, hem=7.4, opening=.5, over=buttons()); sandals(m); neck(m); basket(m, rgb(214, 186, 78), r=1.2, half=1.45, colour=rgb(98, 62, 36), foot=.68)
    sling(m, [(.9, 1.5, 9.2), (1.4, 1.15, 9.9), (1.5, .92, 10.7), (1.1, .76, 11.4), (.4, .72, 12.0), (-.1, .72, 12.3), (-.6, .72, 12.0), (-1.2, .78, 11.4), (-1.6, .95, 10.7), (-1.5, 1.2, 9.9), (-1.1, 1.5, 9.2)], .34, black, ((.86, -.80, 1.36), (-.86, -.80, 1.36)))
    arms(m, white, hem=2.95); hands(m); straw_hat(m)
    nape_hair(m); m.only = 'a:1'; somebody(m, 'head1', jaw=1.1, cheek=1.3, nose=.95, full=1.03, shaven=.2, mood=.2, age=.3, crop=13.70, under=True, moustache=.8, apart=1.04)
    m.only = 'a:2'; somebody(m, 'head2', jaw=.88, cheek=1.2, nose=.85, long=1.04, full=.95, shaven=.06, mood=.35, crop=13.68, under=True, apart=1.03)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('look_about', 1, 200), ('walk', .3, 60), ('run', .1, 20)], [('run', .3, -60), ('run', .5, 60), ('die_back', .3, 60), ('die_back', 9, 30)], [('die_front', .5, 30), ('die_front', 9, 60), ('die_spin', 9, 30), ('flail', .3, 30)]]
