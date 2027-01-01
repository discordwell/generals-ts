# The bodyguard of the secret service: a jacket nearly black over grey trousers, sunglasses, a tube from his ear into the collar, and in the army's colour a large flat case in his hand and his tie.
from suits_parts import *

REPLACES, CARRIES, WITHOUT = 'aissrv_skn', 'case', 'muzzlefx01'          # he never shoots: no flash
CHOICES = {'a': ('head', 'brown hair cut close, a broad chin', 'dark hair, parted')}

def make():
    m = Man(**{**SUIT, **dict(slacks=(rgb(56, 58, 66), rgb(61, 62, 71), rgb(52, 54, 62)), shine=rgb(186, 188, 195), hair=rgb(102, 82, 54))}); black = rgb(86, 73, 66); brown = rgb(200, 146, 106)
    jacket(m, handkerchief=ARMY, open_=.06); shirt(m, army=True, wide=1.4); lapels(m); arms(m); slacks(m); shoes(m); earpiece(m, 1); sunglasses(m)
    m.only = 'a:1'; neck(m); hands(m); face(m, 'head1', eyes=False, skull=True, bald=True, shaven=.3, jaw=1.12, mood=.3); hair(m, 'hair1', parting=None, thick=.55); m.ears('ear1')
    m.only = 'a:2'; neck(m, 'neck2', brown); hands(m, tag='2', skin=brown); face(m, 'head2', black, eyes=False, skull=True, bald=True, shaven=.4, jaw=1., mood=.35, skin=brown); hair(m, 'hair2', black, parting=-.34); m.ears('ear2', brown)
    m.only = None; case(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('unpack', 1.2, 40), ('busy', .2, 30), ('cheer', 1.2, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
