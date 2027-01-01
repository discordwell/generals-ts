# China's Black Lotus, a hacker in the field: a slim woman in a short near-black jacket, open over a shirt in the army's colour, black hair cut to the chin, a headset with a microphone, a dark case with keys and a picture in it.
from lotus_parts import *

REPLACES, CARRIES = 'nihero_skn', 'case'
CHOICES = {}

def make():
    m = Man(cloth=(rgb(8, 25, 66), rgb(11, 46, 92), rgb(4, 15, 46)), web=rgb(40, 40, 50), leather=rgb(14, 40, 76), lace=rgb(32, 62, 98), sole=rgb(26, 30, 40), skin=rgb(218, 170, 132), hair=rgb(29, 27, 44))
    blue = (rgb(9, 19, 78), rgb(12, 34, 98), rgb(5, 11, 56)); teal = rgb(17, 72, 106); light = rgb(32, 124, 164)
    trunk(m, top='army', below=blue, waist=.86); jacket(m, to=8.32, flare=1.02, yoke=teal, lapel=teal, trim=teal, band_='army', gap=((8.2, 20), (8.9, 14), (9.6, 15), (10.3, 21), (11.1, 32), (11.6, 46), (12., 60))); collar(m, 'army', out=.04)
    sheen(sleeves(m, cuff='army', cap=teal), light, .7, lambda c: np.exp(-((((c.v + .5) % 1 - .5) + .02) / .13) ** 2) * band(2.2, 5.4, c.y, .6))          # along the outer side of the arm
    sheen(trousers(m, blue, slim=True), light, .5, lambda c: np.exp(-((c.v - .53) / .09) ** 2) * (band(5.0, 6.7, c.z, .5) + .8 * band(2.8, 4.4, c.z, .4)))          # down the thigh and the shin
    boots(m); hands(m); neck(m, size=1.16); head(m); hair(m, cut=12.42, nape=12.34, bell=.19, turned_in=.05); headset(m, cups='army'); case(m, colour=rgb(28, 38, 94)); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('unpack', 1.0, 30), ('unpack', 2.3, 60), ('busy', 1.2, 200), ('busy', .1, 40)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
