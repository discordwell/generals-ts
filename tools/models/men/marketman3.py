# A man of the market in the cool of the morning: a pale grey jacket, a red cloth round his neck with one end over the shoulder, green breeches over pale stockings, a round green cap, dark gloves, orange shoes.
from people_parts import *

REPLACES, CARRIES = 'cisciv02_skn', 'folk'
CHOICES = {'a': ('head', 'a moustache', 'young, darker skin')}

def make():
    m = Man(skin=rgb(196, 138, 88), hair=rgb(42, 35, 33), glove=rgb(56, 50, 50), palm=rgb(44, 40, 40), web=rgb(40, 36, 36)); pale = rgb(192, 184, 170); red = rgb(196, 52, 44); green = plain_cloth(rgb(48, 112, 74), .2)
    trousers(m, green, to=3.55, below=7.75, bare=rgb(190, 188, 186)); shirt(m, pale, green, hem=7.75, girth=1.05, folded=.3, over=zipped(rgb(120, 44, 42))); neckcloth(m, red); shoes(m, rgb(214, 104, 42)); neck(m); arms(m, pale, hem=5.75, loose=1.08, soft_=.4, cuff=rgb(120, 44, 42), skin_=rgb(56, 50, 50)); hands(m, glove=True); round_cap(m, rgb(74, 136, 78), rgb(206, 176, 88))
    m.only = 'a:1'; somebody(m, 'head1', jaw=1.04, nose=1.15, shaven=.4, moustache=1., age=.3, mood=.2, crop=13.72, under=True)
    m.only = 'a:2'; somebody(m, 'head2', rgb(140, 94, 62), jaw=.98, nose=.95, lips=1.4, shaven=.1, mood=.4, beard=.25, crop=13.72, under=True)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('run', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
