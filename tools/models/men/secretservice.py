# The bodyguard of the secret service: broader than the man of the CIA, his hair cropped, a nearly black jacket over dark trousers, sunglasses that go round his temples, a tube from his ear into the collar, a black tie, and in the army's colour the large flat case in his hand and a small handkerchief.
# In the case he has a field telephone with keys, a map and papers.
from suits_parts import *

REPLACES, CARRIES, WITHOUT = 'aissrv_skn', 'case', 'muzzlefx01'          # he never shoots: no flash
CHOICES = {'a': ('head', 'hair cropped to the skull, a broad chin', 'black hair cut close, a moustache')}

def make():
    m = Man(**{**SUIT, **dict(skin=rgb(226, 164, 120), cloth=(rgb(8, 11, 21), rgb(12, 15, 26), rgb(6, 8, 17)), gleam=rgb(96, 102, 122), slacks=(rgb(18, 23, 48), rgb(21, 26, 53), rgb(15, 20, 43)), shine=rgb(168, 175, 200), hair=rgb(102, 82, 54))}); black = rgb(44, 37, 35); brown = rgb(188, 128, 86)
    jacket(m, handkerchief=ARMY, open_=.06); shirt(m, wide=1.3); lapels(m); arms(m); slacks(m); shoes(m); earpiece(m, 1); sunglasses(m, lens=rgb(38, 41, 50), frame=rgb(44, 42, 48), wrap=True)
    m.only = 'a:1'; neck(m); hands(m); face(m, 'head1', eyes=False, skull=True, bald=True, shaven=.45, jaw=1.14, mood=.3); cropped(m, 'head1', rgb(40, 33, 29)); low_ears(m, 'ear1')
    m.only = 'a:2'; neck(m, 'neck2', brown); hands(m, tag='2', skin=brown); face(m, 'head2', black, eyes=False, skull=True, bald=True, shaven=.4, jaw=1., mood=.35, skin=brown); hair(m, 'hair2', black, parting=None, thick=.35); low_ears(m, 'ear2', brown)
    m.only = None; case(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('unpack', 1.2, 40), ('busy', .2, 30), ('cheer', 1.2, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
