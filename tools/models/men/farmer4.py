# A farmer in America: blue overalls over a pale yellow shirt, brown hair, pale heavy shoes, and a hoe. `hoe` in moves_people.py.
from people_parts import *

REPLACES, CARRIES = 'ciefmr1_skn', 'hoe'
CHOICES = {'a': ('head', 'brown hair, a broad chin', 'grey, a full moustache')}

def make():
    m = Man(skin=rgb(208, 148, 106), hair=rgb(44, 28, 22), eye=rgb(92, 100, 84)); straw = rgb(222, 200, 116); blue = rgb(8, 42, 116)
    shirt(m, straw, denim(blue), over=bib(blue, straw), girth=1.03); trousers(m, denim(blue), wide=1.06, belted=True); shoes(m, rgb(184, 166, 126)); neck(m); hoe(m); arms(m, straw, hem=3.0, lean=1.05); hands(m)
    m.only = 'a:1'; somebody(m, 'head1', jaw=1.14, nose=1.1, full=1.03, shaven=.5, mood=.2, age=.3); hair(m, 'hair1', rim=(13.98, 13.96, 13.90, 13.56, 13.36, 13.12, 13.00, 12.96), thick=.7, sweep=.05, tint=rgb(84, 58, 42))
    m.only = 'a:2'; grey = rgb(108, 98, 92); somebody(m, 'head2', hair=grey, jaw=1.05, nose=1.2, full=1.04, age=1., moustache=1., shaven=.25); hair(m, 'hair2', grey, rim=(14.10, 14.04, 13.94, 13.56, 13.36, 13.12, 13.00, 12.96), thick=.6, tint=rgb(140, 130, 122))
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('look_about', 2.3, 40), ('walk', .3, 60), ('run', .1, 20)], [('run', .3, -60), ('die_back', .2, 60), ('die_back', .4, 60), ('die_back', 9, 30)], [('die_front', .3, 30), ('die_front', 9, 60), ('die_spin', 9, 30), ('flail', .3, 30)]]
