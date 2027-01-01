# A woman of the town: a blue dress to the knee with a red belt, bare arms, dark hair with a red band in it, red shoes. One is about thirty and has her hair down, the other is older and has it tied up.
from women_parts import *

REPLACES, CARRIES = 'ciafem01_skn', way('skirt')
CHOICES = {'a': ('head', 'her hair down', 'her hair tied up')}

def make():
    m = Man(skin=rgb(226, 172, 126), hair=rgb(44, 32, 60)); red = rgb(244, 16, 26); blue = (rgb(44, 160, 230), rgb(96, 210, 250), rgb(20, 116, 200)); navy = (rgb(24, 74, 192), rgb(44, 116, 232), rgb(11, 46, 142)); S = m.look['skin']
    def dress(c):          # open at the neck below a flat collar, a seam below the breast, the belt
        wide = .30 * np.clip((c.z - 11.16) / .72, 0, 1) ** .9; skin = np.maximum(step(-.035, .035, wide - np.abs(c.y)) * (c.x > 0) * (c.z > 11.16), step(.57, .54, np.hypot(c.x + .06, c.y)) * (c.z > 11.5)); c.H *= 1 - .8 * skin; c.lay(skin, S * .97, .7, -.05)
        seam(c, np.where(c.z > 9, c.z - 10.18 + .06 * np.cos(c.y * 3), 9), .035, .02, .12)
    figure(m, skirted=True, top=blue, below=navy, collar=0, belt=False, buttons=False, over=dress, waist=.90); collar(m, blue[1], top=12.14, wide=1.05, gap=24, points=.24); short_sleeves(m, blue, wide=.09); bare_arms(m); her_hands(m); neck(m)
    bare_legs(m, shorts=navy[2], hem=3.8); gown(m, 3.55, navy, flare=1.36, deep=.94, valley=.12, room=.21, sag=2., dusk=.2, n=7, pleats=6, cut=1.6); girdle(m, red, buckle=red * .7); pumps(m, red)
    m.only = 'a:1'; face(m, name='head1', mood=.15); locks(lights(flowing(hair(m, 'hair1', cut=11.9, nape=11.5, face=(40, 54), turned_in=0., bones=chain(('chest',), ('head', Z, 11.8, 12.9)))), rgb(140, 108, 128), .6), red)
    m.only = 'a:2'; brown = rgb(84, 52, 46); face(m, name='head2', mood=.05, age=.7, jaw=1.06, cheek=1.3, lips=.9, skin=S * V(.95, .92, .90), hair=brown, ears=True); locks(tied(m, 'hair2', colour=brown), red, .30); tail(m, 'bun2', knot=True, colour=brown, thick=.30)
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('cheer', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
