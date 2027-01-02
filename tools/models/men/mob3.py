# The Angry Mob's second man with a pistol: a shirt whose fronts fly when he runs, open over an undershirt, with short sleeves that end in the army's colour; a thick cloth in the army's colour wound round his head, dark trousers with the dust of the street on them. He shouts. An old revolver, and a rifle once the mob is armed. What is new on every one of them stands in WEARS (mob_finds.py).
from mob_finds import *
import rank_finds, gla_ideas as ideas
REPLACES, CARRIES = 'uimob03_skn', 'angry'
BRINGS = {'armed': 'angry_rifle', 'g:1': 'angry_loud', 'g:2': 'angry_aloft', 'k:1': 'angry_keeper'}          # the upgrade that arms the mob; what he has in his left hand
ochre = (rgb(152, 80, 2), rgb(169, 95, 9), rgb(125, 63, 0)); blue = (rgb(18, 44, 104), rgb(28, 56, 122), rgb(10, 32, 80))
def wound_cloth(m): m.wrap(army=True, high=14.62, wide=.97, tail=False); rounder(m.part('wrap')); loose_end(m); calmer(m.part('wrap'))
def brown_shoes(m): gla.trainers(m, colour=rgb(200, 170, 116), stripe=rgb(150, 124, 84))
WEARS = {
    's': ('shirt', [(1, 'an ochre shirt, open', with_(over_undershirt, ochre)), (2, 'a checked one', with_(over_undershirt, RUST, vest=three(rgb(52, 52, 60)), over=checked(rgb(40, 38, 44), rgb(74, 50, 36)))), (3, 'an olive one with stripes', with_(over_undershirt, OLIVE, vest=three(rgb(66, 70, 78)), over=stripes(rgb(52, 44, 36), .40, .08)))]),
    'a': ('face', [(1, 'a moustache', yells(gla.moustache)), (2, 'a beard of some days', yells(days_of_beard)), (3, 'young, curls', yells(gla.curls)), (4, 'a full beard', with_(gla.full_beard, rgb(74, 52, 38))), (5, 'long hair', yells(gla.long_hair))]),
    'h': ('hat', [(1, 'a thick cloth round his head', wound_cloth), (2, 'an old cap', gla.old_cap), (3, 'a woollen hat', gla.woollen_hat), (4, 'a cloth tied behind', gla.tied_behind)]),
    'p': ('trousers', [(1, 'dark blue ones, dusty', with_(trousers, blue, to=1.0, wide=.77, dust=rgb(104, 82, 56))), (2, 'wide black ones with a pale hem', with_(trousers, three(rgb(40, 38, 42)), to=1.0, wide=.77, cuff=rgb(178, 126, 70), high=1.9)), ('3/9', 'big-flowered ones', with_(ideas.big_flowers, colours=ideas.STREET_FLOWERS, fringe=rgb(196, 140, 84), wide=.84))]),
    'f': ('feet', [(1, 'street shoes', brown_shoes), (2, 'pale sandals', lambda m: sandals(m, 1.0, leather=rgb(228, 204, 160), broad=True)), (3, 'trainers', gla.trainers)]),
    'g': ('thing', [('1/6', 'a loudhailer', loudhailer), ('2/10', 'a placard', placard)]),
    'k': ('gloves', [('1/14', "a goalkeeper's gloves", goalkeepers_gloves)]),
}
CHOICES = {**rank_finds.HEALED, **(words(WEARS))}

def make():
    m = Man(cloth=ochre, skin=rgb(206, 148, 102), hair=rgb(44, 34, 28), gun=rgb(54, 56, 62))
    bare_hands(m); old_pistol(m, 2.3, revolver=True); put_on(m, WEARS, (CARRIES, 4000, {'shirt': 1.5, 'wrap': 2.4})); rank_finds.healed(m, **rank_finds.HAND, leg=None); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('aim', 0, 30), ('fire', .04, -40), ('reload', 1.2, 30), ('stand_3', 1.5, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
