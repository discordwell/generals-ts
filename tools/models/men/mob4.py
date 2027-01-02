# The Angry Mob's stout one: a belly broader than his shoulders, bare heavy arms with a strip of the army's cloth round each, something in the army's colour on his head. He throws stones, half a brick or his own shoe, until he has a rifle. What is new on every one of them stands in WEARS (mob_finds.py).
from mob_finds import *
import rank_finds, gla_ideas as ideas
REPLACES, CARRIES, WITHOUT = 'uimob04_skn', 'angry_throw', 'muzzlefx01'          # the flash of a pistol that he does not have
BRINGS = {'armed': 'angry_rifle', 'g:1': 'angry_throw_aloft', 'g:2': 'angry_throw_aloft'}          # the upgrade that arms the mob; a thing in his left hand
grey = (rgb(104, 116, 126), rgb(120, 133, 143), rgb(85, 96, 105)); khaki = (rgb(106, 86, 40), rgb(122, 100, 52), rgb(86, 70, 32))
def knotted(m): head_cloth(m, army=True)
def baker(m): stout_shirt(m, three(rgb(104, 92, 76))); apron(m)
WEARS = {
    's': ('shirt', [(1, 'an undershirt', with_(stout_shirt, grey)), (2, 'one with stripes round his belly', with_(stout_shirt, BRICK, over=hoops(rgb(44, 52, 72)))), (3, "a baker's apron", baker), (4, 'a brown one', with_(stout_shirt, three(rgb(112, 82, 48))))]),
    'a': ('face', [(1, 'a moustache', yells(gla.moustache)), (2, 'a grey beard', with_(gla.full_beard, rgb(118, 110, 104), gla.GREY)), (3, 'bald, a grey moustache', yells(gla.bald)), (4, 'a full beard', gla.full_beard)]),
    'h': ('hat', [(1, 'a cloth knotted behind', knotted), (2, 'a woollen hat', gla.woollen_hat), (3, 'an old cap', gla.old_cap), (4, 'a band round his brow, a scarf', lambda m: (gla.headband(m), gla.small_scarf(m)))]),
    'p': ('trousers', [(1, 'khaki ones', with_(trousers, khaki, to=1.0, wide=.96)), (2, 'dark ones with a pale hem', with_(trousers, three(rgb(52, 54, 66)), to=1.0, wide=.96, cuff=rgb(178, 126, 70), high=1.4)), ('3/12', 'big-flowered ones', with_(ideas.big_flowers, colours=ideas.STREET_FLOWERS, fringe=rgb(196, 140, 84), wide=.84)), ('4/30', 'pyjamas', with_(ideas.pyjamas, form=lambda m, paint: ideas.wide_legs(m, paint, wide=.84)))]),
    'f': ('feet', [(1, 'light shoes', lambda m: street_shoes(m, rgb(222, 180, 118), rgb(74, 58, 44), lace=rgb(120, 92, 60))), (2, 'slippers', with_(gla.slippers, below=1.0)), (3, 'bare feet', with_(gla.bare, below=1.0))]),
    'b': ('throws', [(1, 'a stone', lambda m: stone(m, size=.72, seed=8, colour=rgb(188, 178, 158))), (2, 'half a brick', lambda m: brick(m, size=1.12, colour=rgb(190, 128, 96))), (3, 'his shoe', shoe)]),
    'g': ('thing', [('1/4', 'a pan', pan), ('2/25', 'a net of oranges', ideas.from_the_market(oranges))]),
}
CHOICES = {**rank_finds.HEALED, **(words(WEARS))}

def make():
    m = Man(cloth=grey, skin=rgb(210, 152, 108), hair=rgb(50, 40, 34))
    bare_hands(m); put_on(m, WEARS, (CARRIES, 3900, {'trunk': 1.8})); seat('muzzle', 'weapon', (2.35, 0, .50)); rank_finds.healed(m, **rank_finds.HAND, leg=None, head=None); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('ready', .75, 30), ('strike', .07, -40), ('strike', .35, 30), ('strike', 1.1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
