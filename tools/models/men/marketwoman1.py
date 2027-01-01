# A woman of the market: white cloth over head and shoulders, a faded red dress down to her feet, deep red at its hem, and over it a long green coat without sleeves. One is old, the other about forty.
from women_parts import *

REPLACES, CARRIES = 'ciuc01_skn', way('skirt')
CHOICES = {'a': ('head', 'old', 'about forty')}

def make():
    m = Man(skin=rgb(224, 168, 128), hair=rgb(120, 112, 108)); rose = (rgb(206, 104, 104), rgb(232, 146, 140), rgb(166, 66, 72)); wine = rgb(208, 36, 52); green = (rgb(84, 192, 76), rgb(156, 236, 112), rgb(44, 140, 58)); white = (rgb(222, 218, 214), rgb(240, 236, 230), rgb(194, 190, 196)); S = m.look['skin']
    figure(m, skirted=True, top=rose, below=rose, collar=0, belt=False, buttons=False, waist=1.08, hips=1.04)
    def skirt(c): c.lay(step(4.9, 1.9, c.z) * .9, wine)
    long_sleeves(m, rose, wide=.10, cuff=wine, cap=white[2], cap_at=1.45, slim=.16); her_hands(m); girdle(m, rgb(48, 30, 32)); gown(m, 1.25, rose, flare=1.80, deep=1.18, valley=.12, room=.30, n=7, dusk=.12, pleats=7, over=skirt, cut=1.6); mantle(m, 2.9, green, gap=(45, 45))
    head_cloth(m, white, breast=10.55, back=10.9); fall(m, white, 9.9, wide=(.98, .86, .62, .22), tip=.35); soft_boots(m, rgb(166, 122, 88), top=2.3, stocking=lambda c: mix(np.broadcast_to(rose[0], c.P.shape), wine, step(4.9, 1.9, c.z) * .9) * .85)
    m.only = 'a:1'; face(m, under=white[2] * .9, name='head1', mood=.15, age=1.3, jaw=1.10, cheek=1.6, eyes=.84, nose=1.15, lips=.7)
    m.only = 'a:2'; face(m, under=white[2] * .9, name='head2', mood=.05, age=.4, cheek=1.2, skin=S * V(1.05, 1.06, 1.06), hair=rgb(52, 40, 36))
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('run', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
