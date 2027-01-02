# The Angry Mob's first man with a pistol, the one who has lived longest: a long shirt down to the knee, and round his waist and each arm a cloth in the army's colour; a pale cloth over his hair, a beard. An old pistol, and a rifle once the mob is armed. What is new on every one of them stands in WEARS (mob_finds.py).
from mob_finds import *
import rank_finds, gla_ideas as ideas
REPLACES, CARRIES = 'uimob01_skn', 'angry'
BRINGS = {'armed': 'angry_rifle', 'g:1': 'angry_aloft', 'g:2': 'angry_aloft'}          # the upgrade that arms the mob; a thing in his left hand
brown = (rgb(110, 65, 2), rgb(126, 79, 6), rgb(90, 51, 0)); cream = (rgb(228, 212, 172), rgb(240, 226, 192), rgb(188, 170, 130)); STRIPE = rgb(132, 92, 56)
def striped_cloth(m): head_cloth(m, stripe=STRIPE)
WEARS = {
    's': ('shirt', [(1, 'a long brown shirt', with_(long_shirt, brown)), (2, 'a long rust-brown one with stripes', with_(long_shirt, RUST, stripes(rgb(54, 40, 40), .34, .07))), (3, 'an old waistcoat over the long shirt', with_(long_shirt, OLIVE, old_waistcoat)), (4, 'the jacket of a suit over it', with_(long_shirt, INK, jacket=suit_jacket, sleeves=three(rgb(134, 84, 22))))]),
    'a': ('face', [(1, 'a full beard', gla.full_beard), (2, 'an older one, a grey beard', with_(gla.full_beard, rgb(118, 110, 104), gla.GREY)), (3, 'bald, a grey moustache', gla.bald), (4, 'a beard of some days', yells(gla.stubble)), ('5/30', 'half shaved', half_shaved)]),
    'h': ('hat', [(1, 'a striped cloth over his hair, a shawl', with_shawl(striped_cloth)), (2, 'a cloth wound round his head', gla.turban), (3, 'a hat of brown wool, a shawl', with_shawl(wool)), (4, 'an old cap, a shawl', with_shawl(with_(street_cap, rgb(150, 104, 62))))]),
    'p': ('trousers', [(1, 'green ones with pale hems', with_(trousers, (rgb(58, 96, 74), rgb(76, 114, 92), rgb(42, 76, 58)), to=1.6, wide=.74, cuff=rgb(226, 206, 168), high=2.0)), (2, 'black ones, dusty at the hems', with_(dusty, three(rgb(42, 42, 50)), to=1.6, wide=.74)), ('3/30', 'pyjamas', with_(ideas.pyjamas, form=lambda m, paint: folk.trousers(m, paint, to=1.6, wide=.84)))]),
    'f': ('feet', [(1, 'sandals', lambda m: sandals(m, 1.6, leather=rgb(236, 192, 116), broad=True)), (2, 'brown sandals', lambda m: sandals(m, 1.6, leather=rgb(206, 128, 44), broad=True)), (3, 'trainers', gla.trainers)]),
    'g': ('thing', [('1/5', 'a broom', broom), ('2/25', 'a fish from the market', ideas.from_the_market(fish))]),
}
CHOICES = {**rank_finds.HEALED, **(words(WEARS))}

def make():
    m = Man(cloth=brown, scarf=cream, skin=rgb(206, 146, 100), hair=rgb(48, 38, 32), gun=rgb(50, 52, 56))
    m.neck(); bare_hands(m); old_pistol(m, 2.3); put_on(m, WEARS, (CARRIES, 3900, {'trunk': 1.5, 'sash': 6., 'cloth': 1.4})); rank_finds.healed(m, **rank_finds.HAND, leg=None); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('aim', 0, 30), ('fire', .04, -40), ('reload', 1.2, 30), ('stand_3', 1.5, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
