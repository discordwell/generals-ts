# Colonel Burton: his hair cropped, his strong arms bare, an open waistcoat with pouches, green trousers with pads in the army's colour, a large knife at his leg, a heavy rifle with a drum. There is only one of him.
from usa_field_parts import *

REPLACES, CARRIES = 'aihero_skn', 'commando'
CHOICES = {}

def make():
    green = (rgb(82, 116, 48), rgb(98, 130, 60), rgb(68, 98, 44)); brown = rgb(118, 92, 58); cream = rgb(200, 190, 160)
    m = Man(cloth=green, vest=brown, web=rgb(78, 92, 52), canvas=rgb(66, 100, 70), leather=rgb(100, 76, 46), lace=rgb(146, 124, 82), skin=rgb(202, 144, 90), hair=rgb(112, 78, 52), gun=rgb(68, 72, 66))
    coarse(m, sleeves=False, trousers=False, collar=False, bull=1.2); singlet(m, rgb(138, 118, 90)); m.trousers(); m.knees(); shin_guards(m); m.boots(); bull_neck(m, 1.2); sash_belt(m, cream); bare_arms(m, strong=1.06); bare_hands(m)
    coat = waistcoat(m); armholes(m); m.pouch('breast', (1, .86, 10.75), .74, .80, .26, both=True, on=coat); m.pouch('mags', (1, .84, 9.55), .78, 1.10, .36, both=True, on=coat); m.pouch('hip', (-.3, -2, 8.3), .8, 1.0, .36)
    small_pack(m); sheath(m); bare_head(m, crop=rgb(160, 114, 76), beard=.3, mood=.4); m.ears(); knife(m); heavy(m, rgb(38, 50, 40)); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('strike_b', .12, 60)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('climb', .3, 200)]]
