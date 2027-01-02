# China's Black Lotus, a hacker in the field: a slim woman in a short dark jacket with light shoulders, open over a shirt in the army's colour, deep blue trousers with a lighter edge down the side, dark blue boots with light toes and edges, black hair cut to the chin and parted, a headset with a microphone, a large dark case with keys and a picture in it.
from lotus_parts import *
import rank_finds

REPLACES, CARRIES = 'nihero_skn', way('lotus', 'case')          # her own movements are in moves_lotus.py
CHOICES = {**rank_finds.HEALED, **({})}

def make():
    m = Man(cloth=(rgb(12, 46, 88), rgb(18, 60, 104), rgb(8, 34, 70)), web=rgb(40, 40, 50), leather=rgb(26, 88, 176), lace=rgb(52, 110, 184), sole=rgb(28, 46, 84), skin=rgb(218, 170, 132), hair=rgb(28, 27, 56))
    blue = (rgb(28, 76, 200), rgb(36, 92, 220), rgb(20, 60, 172)); teal = rgb(62, 150, 176); light, edge = rgb(98, 178, 204), rgb(70, 146, 236)          # light shoulders and light edges along arms and legs: by them one tells her limbs apart from above
    def side(c): c.col = mix(c.col, edge, .68 * band(-.20, .28, c.x, .04) * (np.abs(c.y) > .6) * (c.z < 8.5))          # the edge along her leg begins below the jacket
    trunk(m, top='army', collar=0, below=blue, waist=.83, hips=1.03, over=side); jacket(m, to=8.32, flare=1.02, cloth=(rgb(10, 34, 88), rgb(14, 46, 104), rgb(6, 24, 68)), yoke=teal, lapel=teal, trim=teal, band_='army', band_high=.24, gap=((8.2, 20), (8.9, 14), (9.6, 15), (10.3, 21), (11.1, 32), (11.6, 46), (12., 60))); collar(m, 'army', out=.04, gap=0, spread=16)
    sheen(sleeves(m, cuff='army', cap=teal, coat=m.coat), light, .75, lambda c: np.exp(-((c.v - .5) / .13) ** 2) * band(2.0, 5.5, c.y, .5))          # along the outer side of the arm
    sheen(trousers(m, blue, slim=True, size=1.09), edge, .85, lambda c: band(.675, .80, c.v, .02))          # down the outer side of the leg
    boots(m, size=1.07, light=rgb(82, 158, 250), top='army'); hands(m, grips=True); neck(m, size=1.16); head(m); hair(m, cut=12.44, nape=12.46, bell=.28, turned_in=.05, part=-.24, tips=.18, sway=.25, streaks=rgb(76, 78, 174)); headset(m, shell=rgb(70, 82, 116), cups='army', back=.16); case(m, edge=rgb(64, 84, 130)); aerial(m); rank_finds.healed(m, head=None, leg=None); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('unpack', 1.0, 30), ('unpack', 2.4, 60), ('unpack', 2.8, -30), ('busy', 1.8, 40)], [('die_back', 9, 30), ('die_front', 9, 60), ('look_about', 1.5, 30), ('helmet' if CARRIES == 'lotus' else 'cheer', 2, 30)]] + ([[('die_back', 1., 30), ('die_spin', 1.8, 30), ('die_at_work', .3, 20), ('die_at_work', 3.4, 20)]] if CARRIES == 'lotus' else [])
