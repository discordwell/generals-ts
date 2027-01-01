# A woman of the market: pale cloth over her head that hangs down her back and before her, a long blue coat without sleeves with a dark border, white sleeves, a lilac skirt and brown boots. One is young, the other about fifty.
from women_parts import *

REPLACES, CARRIES = 'ciumc3s_skn', way('skirt')
CHOICES = {'a': ('head', 'young', 'about fifty')}

def make():
    m = Man(skin=rgb(214, 156, 112), hair=rgb(44, 34, 32)); blue = (rgb(66, 80, 208), rgb(112, 126, 240), rgb(38, 46, 154)); night = rgb(22, 24, 72); lilac = (rgb(206, 116, 198), rgb(234, 156, 222), rgb(158, 78, 152)); white = (rgb(214, 210, 226), rgb(238, 234, 240), rgb(190, 184, 204)); pale = (rgb(182, 178, 170), rgb(212, 208, 198), rgb(134, 132, 134)); rim = rgb(112, 52, 120); S = m.look['skin']
    figure(m, skirted=True, top=(night, night * 1.3, night * .8), below=lilac, collar=0, belt=False, buttons=False, waist=.92)
    long_sleeves(m, white, wide=.09, cuff=rgb(70, 66, 44), cap=blue[0], deep=.5); her_hands(m); girdle(m, night * 1.2); gown(m, 2.75, lilac, flare=1.16, deep=1.0, valley=.12, room=.22, n=7, pleats=6, dusk=.25, cut=1.6); mantle(m, 3.95, blue, gap=(32, 32), edge=night)
    neck(m); head_cloth(m, pale, front=13.96, shoulders=False, hem=rim); fall(m, pale, 8.5, wide=(.84, .92, .90, .86), hem=rim, tip=.25)
    hanging(m, pale, [(11.3, 32), (10.5, 29), (9.6, 27), (8.7, 24), (7.8, 22), (6.9, 21)], out=.19, hem=rim); hanging(m, pale, [(11.3, 32), (10.5, 30), (9.6, 28), (8.8, 26)], side=-1, out=.19, name='end2', hem=rim)
    soft_boots(m, rgb(46, 28, 14), top=3.9, stocking=lilac[0] * .8)
    m.only = 'a:1'; face(m, under=m.look['hair'] * 1.3, parted=True, name='head1', mood=.2, cheek=1.1, eyes=1.06, nose=.95)
    m.only = 'a:2'; face(m, under=rgb(70, 62, 60), parted=True, name='head2', mood=.0, age=.75, jaw=1.08, cheek=1.4, nose=1.1, eyes=.92, skin=S * V(.94, .93, .92), hair=rgb(70, 62, 60))
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('run', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
