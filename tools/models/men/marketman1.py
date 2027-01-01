# An old man of the market: an open blue coat with a pale cape over a long green tunic with a belt, a bit of red at the neck, a cream cloth round his head, a grey beard.
from people_parts import *
from women_parts import way

REPLACES, CARRIES = 'ciumc01_skn', way('skirt')
CHOICES = {'a': ('head', 'a grey beard', 'a white beard, darker skin')}

def make():
    m = Man(skin=rgb(186, 128, 82), hair=rgb(120, 112, 104)); navy = rgb(46, 72, 140); pale = rgb(132, 198, 222); green = rgb(80, 164, 86)
    trousers(m, plain_cloth(navy * .8), hidden=True); robe(m, navy, pale, green, rgb(46, 40, 40), rgb(190, 44, 38)); sandals(m, rgb(196, 120, 52), rgb(120, 76, 40)); neck(m); arms(m, pale, hem=3.55, loose=1.22, lower=navy, on=m.part('mantle')); hands(m); wound_cloth(m, rgb(238, 226, 194), rgb(170, 150, 112))
    m.only = 'a:1'; somebody(m, 'head1', jaw=.95, nose=1.25, full=.97, long=1.03, age=1., beard=.9, moustache=.9, mood=.3, grey=rgb(170, 162, 150), covered=True)
    m.only = 'a:2'; somebody(m, 'head2', rgb(142, 94, 62), jaw=.9, nose=1.1, full=.95, age=1., beard=.7, moustache=.7, mood=.4, grey=rgb(206, 202, 194), covered=True, ears=False)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('run', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
