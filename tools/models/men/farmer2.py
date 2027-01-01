# A farmer who sows: a pointed straw hat, a straw-coloured shirt over dark red trousers, and a wide basket of seed on a dark strap across his breast, on his right hip or beside him where he squats and plants. `sower` in moves_people.py.
from people_parts import *

REPLACES, CARRIES = 'ciufrm2_skn', 'sower'
CHOICES = {'a': ('head', 'round and young', 'older, lean')}

def make():
    m = Man(skin=rgb(200, 144, 98), hair=rgb(38, 33, 34)); white = rgb(220, 174, 104); red = plain_cloth(rgb(124, 46, 36), .2); black = rgb(50, 42, 40)
    trousers(m, red, to=3.3, below=7.5); shirt(m, white, red, hem=7.5, opening=.5, over=buttons()); sandals(m); neck(m); arms(m, white, hem=2.95); hands(m); basket(m, rgb(214, 186, 78), colour=rgb(98, 62, 36))
    sling(m, [(.75, -1.35, 9.3), (1.3, -.70, 9.8), (1.5, .10, 10.5), (1.1, .56, 11.3), (.4, .74, 12.0), (-.1, .76, 12.3), (-.6, .74, 12.0), (-1.3, .56, 11.3), (-1.7, .10, 10.5), (-1.5, -.70, 9.8), (-1.0, -1.35, 9.3)], .34, black, ((.95, .86, 1.16), (-.95, .86, 1.16)))
    straw_hat(m)
    m.only = 'a:1'; nape_hair(m); somebody(m, 'head1', jaw=1.04, cheek=1.4, nose=.8, full=1.05, shaven=.05, mood=.45, crop=13.68, under=True, apart=1.06)
    m.only = 'a:2'; somebody(m, 'head2', jaw=.90, cheek=1.5, nose=1., long=1.06, full=.95, age=.8, shaven=.2, mood=.1, crop=13.80, under=True, hair=rgb(70, 64, 64), moustache=.5)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('look_about', 2.3, 40), ('walk', .3, 60), ('run', .1, 20)], [('run', .3, -60), ('die_back', .2, 60), ('die_back', .4, 60), ('die_back', 9, 30)], [('die_front', .3, 30), ('die_front', 9, 60), ('die_spin', 9, 30), ('flail', .3, 30)]]
