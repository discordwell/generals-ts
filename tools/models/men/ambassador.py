# China's ambassador: a dark jacket over light grey trousers, a broad red tie, grey streaks in his hair and a bald crown, which one sees from above. His hands are empty.
from suits_parts import *

REPLACES, CARRIES = 'niambsdr_skn', 'bare'
CHOICES = {}

def make():
    m = Man(**{**SUIT, **dict(slacks=(rgb(125, 127, 137), rgb(130, 133, 142), rgb(119, 122, 131)), shine=rgb(219, 221, 226), skin=rgb(232, 178, 136), hair=rgb(90, 82, 79), tie=rgb(220, 30, 28))})
    L = m.look; jacket(m, handkerchief=rgb(214, 214, 210), open_=.13); shirt(m, wide=1.75); lapels(m); arms(m); slacks(m); shoes(m); neck(m); hands(m)
    face(m, skull=True, bald=True, shaven=.06, jaw=1.02, mood=.5); hair(m, temples=rgb(169, 165, 161), parting=None, streaks=rgb(174, 167, 160), crown=L['skin']); m.ears(); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('give_up', 2, 40), ('hurt', .2, 30), ('cheer', 1.2, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
