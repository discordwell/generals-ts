# Colonel Burton: his hair cropped, his strong arms bare, an open waistcoat with pouches, green trousers with pads in the army's colour, a large knife at his leg, a heavy rifle with a drum. There is only one of him.
from usa_field_parts import *
import rank_finds

REPLACES, CARRIES = 'aihero_skn', 'commando'
CHOICES = {**rank_finds.HEALED, **({})}

def make():
    green = (rgb(66, 112, 34), rgb(80, 126, 44), rgb(54, 94, 30)); brown = rgb(136, 102, 64); cream = rgb(200, 190, 160)
    m = Man(cloth=green, vest=brown, web=rgb(78, 92, 52), canvas=rgb(66, 100, 70), leather=rgb(206, 174, 98), lace=rgb(84, 66, 42), skin=rgb(198, 136, 76), hair=rgb(112, 78, 52), gun=rgb(68, 72, 66))
    coarse(m, sleeves=False, trousers=False, collar=False, bull=1.2); singlet(m, rgb(166, 148, 116)); m.trousers(); m.knees(); shin_guards(m); m.boots(); bull_neck(m, 1.2); sash_belt(m, cream); bare_arms(m, strong=1.06); bare_hands(m)
    coat = waistcoat(m); armholes(m, coat); shoulder_straps(m, coat, rgb(78, 74, 50)); m.pouch('breast', (1, .86, 10.75), .74, .80, .26, on=coat); m.pouch('mags', (1, .84, 9.55), .78, 1.10, .36, both=True, on=coat); m.pouch('hip', (-.3, -2, 8.3), .8, 1.0, .36)
    small_pack(m); sheath(m); bare_head(m, crop=rgb(168, 122, 80), beard=.3, mood=.4); m.ears(); knife(m); heavy(m); charge(m); rank_finds.healed(m, arm='arm', arm_at=(4.4, 5.05)); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('shift_weight', 3.75, 30), ('strike_b', .12, 60)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('climb', .3, 40)]]
