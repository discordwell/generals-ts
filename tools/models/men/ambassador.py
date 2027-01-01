# China's ambassador: a dark jacket over pale grey trousers, a broad red tie, black hair that is grey at the temples and a bald crown, which one sees from above. His hands are empty.
from suits_parts import *

REPLACES, CARRIES = 'niambsdr_skn', 'bare'
CHOICES = {}

def make():
    m = Man(**{**SUIT, **dict(shoe=rgb(12, 18, 36), cloth=(rgb(2, 12, 42), rgb(4, 15, 48), rgb(1, 9, 36)), slacks=(rgb(170, 168, 162), rgb(175, 173, 167), rgb(165, 163, 157)), shine=rgb(240, 239, 232), skin=rgb(213, 152, 100), hair=rgb(52, 48, 50), tie=rgb(220, 30, 28))})
    L = m.look; jacket(m, handkerchief=rgb(214, 214, 210), open_=.13); shirt(m, wide=1.75); lapels(m); arms(m); slacks(m, light=1.3, wide=42); shoes(m, .6); neck(m); hands(m)
    face(m, east=True, skull=True, bald=True, shaven=.06, jaw=1.02, mood=.5); hair(m, temples=rgb(182, 180, 180), parting=None, crown=L['skin'] * .74); low_ears(m, 'earlobe'); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('give_up', 2, 40), ('hurt', .2, 30), ('cheer', 1.2, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
