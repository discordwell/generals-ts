# A thin man of the market: a long green shirt with short sleeves over pale trousers, a round green cap, sandals.
from people_parts import *
from women_parts import way

REPLACES, CARRIES = 'cistv01_skn', way('skirt')
CHOICES = {'a': ('head', 'clean shaven', 'a short beard')}

def make():
    m = Man(skin=rgb(200, 144, 94), hair=rgb(44, 36, 34)); green = rgb(64, 120, 74); pale = plain_cloth(rgb(212, 208, 198))
    trousers(m, pale, wide=.80, below=5.0, to=.95, under=.52, close=green)
    shirt(m, green, plain_cloth(green), hem=5.15, opening=.45, girth=.84, shoulders=1.13, flare=1.10, over=buttons(rgb(190, 196, 176)), hangs=lambda net: long_shirt(net, .12)); sandals(m, rgb(192, 92, 34), rgb(140, 64, 28)); neck(m); arms(m, green, hem=3.1, lean=.80, loose=1.05); hands(m); round_cap(m, rgb(92, 146, 84), rgb(214, 182, 96))
    m.only = 'a:1'; somebody(m, 'head1', jaw=.90, cheek=1.3, nose=1.1, full=.93, long=1.06, shaven=.15, mood=.3, crop=13.72, under=True)
    m.only = 'a:2'; somebody(m, 'head2', rgb(150, 100, 66), jaw=.92, nose=1., full=.94, long=1.05, beard=.5, moustache=.5, mood=.1, lips=1.3, crop=13.72, under=True)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('run', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
