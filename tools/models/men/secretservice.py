# The bodyguard of the secret service: broader than the man of the CIA, his hair cropped, a dark blue jacket over grey trousers, sunglasses that go round his temples, a tube from his ear into the collar, a black tie, and in the army's colour the large flat case in his hand and a small handkerchief.
# In the case he has a field telephone with keys, a map and papers.
from suits_parts import *
import rank_finds

REPLACES, CARRIES, WITHOUT = 'aissrv_skn', 'case', 'muzzlefx01'          # he never shoots: no flash
CHOICES = {**rank_finds.HEALED, **({'a': ('head', 'hair cropped to the skull, a broad chin', 'black hair cut close, a moustache', 'black, his head shaved, a short beard')})}

def make():
    m = Man(**{**SUIT, **dict(skin=rgb(226, 164, 120), cloth=(rgb(2, 5, 17), rgb(4, 8, 22), rgb(1, 3, 13)), gleam=rgb(168, 176, 196), sheen=1.5, slacks=(rgb(9, 10, 16), rgb(12, 13, 20), rgb(7, 8, 13)), shine=rgb(190, 191, 197), hair=rgb(102, 82, 54))}); black = rgb(44, 37, 35); brown = rgb(188, 128, 86); black_ = rgb(128, 84, 60)
    jacket(m, handkerchief=ARMY, open_=.06); shirt(m, wide=1.3); lapels(m); arms(m); slacks(m, light=1., wide=32); shoes(m, polish=.9); earpiece(m, 1); sunglasses(m, lens=rgb(38, 41, 50), frame=rgb(44, 42, 48), wrap=True)
    m.only = 'a:1'; neck(m); hands(m); face(m, 'head1', eyes=False, skull=True, bald=True, shaven=.45, jaw=1.14, mood=.3); cropped(m, 'head1', rgb(150, 112, 62)); low_ears(m, 'ear1')
    m.only = 'a:2'; neck(m, 'neck2', brown); hands(m, tag='2', skin=brown); face(m, 'head2', black, eyes=False, skull=True, bald=True, shaven=.4, jaw=1., mood=.35, skin=brown); hair(m, 'hair2', black, parting=None, thick=.35); low_ears(m, 'ear2', brown)
    m.only = 'a:3'; neck(m, 'neck3', black_); hands(m, tag='3', skin=black_); face(m, 'head3', rgb(74, 66, 60), eyes=False, skull=True, bald=True, shaven=.3, jaw=1.08, mood=.4, skin=black_, full=.2); low_ears(m, 'ear3', black_)
    m.only = None; case(m); rank_finds.healed(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('unpack', 1.2, 40), ('busy', .2, 30), ('cheer', 1.2, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
