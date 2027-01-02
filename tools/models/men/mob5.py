# The Angry Mob's boy, some sixteen years old, clearly smaller and slighter than the rest: a cloth in the army's colour over mouth and nose and knotted behind, trousers that are too wide for him. A small old pistol, and a rifle once the mob is armed. What is new on every one of them stands in WEARS (mob_finds.py).
from mob_finds import *
from usa_crew_parts import smaller
import women_parts as slight
import rank_finds, gla_ideas as ideas
REPLACES, CARRIES = 'uimob05_skn', 'angry'
BRINGS = {'armed': 'angry_rifle', 'g:1': 'angry_aloft', 'k:1': 'angry_keeper'}          # the upgrade that arms the mob; a placard
linen = (rgb(156, 140, 110), rgb(170, 154, 124), rgb(132, 118, 92)); green = (rgb(8, 104, 56), rgb(22, 122, 72), rgb(2, 82, 42)); ochre = three(rgb(166, 96, 36))
def two_sleeves(cloth):
    """The jacket's short ones, their shoulders patched with the army's cloth, and out of them come those of his shirt, in the army's colour."""
    return lambda c: (c.lay(step(3.66, 3.60, c.y), camo(c, *cloth, size=.6, seed=5, k=.6), .9, .05), c.lay(step(2.66, 2.60, c.y) + step(3.66, 3.72, c.y), ARMY * .96, .9, .02, team=True))
def patched(c): c.lay(step(10.62, 10.68, c.z + .05 * np.sin(c.y * 4)), ARMY * .96, .9, .03, team=True)          # the jacket's shoulders, before and behind
def knitted(m, colour, over, arm):
    """A shirt or a pullover with long sleeves, made for somebody larger: one shape, whatever is on it."""
    shirt(m, to=6.9, lean=.84, broad=.90, flare=1.05, collar=.15, buttons=False, colour=colour, over=over); inside(m, m.body, rgb(66, 48, 8))
    with dressed(m, cloth=colour): arms(m, lean=.70, loose=1.16, shoulder=.86, begin=1.0, over=arm)
def pullover(m, colour=three(rgb(44, 46, 56)), hoop=LINEN[0]):
    """A pullover, a broad hoop in the army's colour round breast, back and arms and a narrow pale one below."""
    knitted(m, colour, lambda c: (c.lay(band(9.45, 11.10, c.z, .012), ARMY * .96, .95, team=True), c.lay(band(9.02, 9.18, c.z, .012), hoop, .95), setattr(c, 'H', c.H + .020 * np.sin(c.v * 2 * np.pi * 60))), lambda c: c.lay(band(1.70, 3.40, c.y, .012), ARMY * .96, .95, team=True))
def football_shirt(m):
    """A football shirt in the army's colour, washed out, with long sleeves and pale stripes: of no club."""
    knitted(m, three(ARMY), lambda c: (gla.striped(c), setattr(c, 'col', c.col * .96)), lambda c: (c.lay(c.all, ARMY * .96, .8, team=True), c.lay(step(5.35, 5.39, c.y), LINEN[0], .9)))
def masked_cap(m): mask(m); flat_cap(m, army=True)
def masked_hat(m): mask(m); n = len(m.parts); gla.woollen_hat(m); m.parts = [p for p in m.parts if not p.name.startswith('scarf')]
WEARS = {
    's': ('shirt', [(1, 'a green jacket, open', with_(boys_jacket, green, two_sleeves(green), over=patched)), (2, 'a pullover, too large', pullover), (3, 'a football shirt', football_shirt), (4, 'a rust-brown jacket over dark linen', with_(boys_jacket, RUST, two_sleeves(RUST), linen=three(rgb(66, 70, 80)), over=patched))]),
    'a': ('face', [(1, 'smooth, black hair', gla.smooth), (2, 'curls', gla.curls), (3, 'brown hair', with_(gla.smooth, rgb(96, 66, 40))), (4, 'brown curls', with_(gla.curls, rgb(112, 74, 42)))]),
    'h': ('mask', [(1, 'a cloth over mouth and nose, a shawl', with_shawl(mask, .86)), (2, 'a cap as well', masked_cap), (3, 'a woollen hat as well', masked_hat), (4, 'a band round his brow, the cloth round his neck', gla.bare_headed)]),
    'p': ('trousers', [(1, 'dull ochre ones, too wide', with_(trousers, ochre, to=1.0, wide=.72)), (2, 'dull ochre ones with a dark stripe', with_(side_stripe, ochre, to=1.0, wide=.72)), ('3/9', 'big-flowered ones', with_(ideas.big_flowers, colours=ideas.STREET_FLOWERS, fringe=rgb(196, 140, 84), wide=.84))]),
    'f': ('feet', [(1, 'canvas shoes', lambda m: street_shoes(m, rgb(196, 182, 152), rgb(222, 218, 205), lace=rgb(150, 138, 116), size=1.0, dirt=.25)), (2, 'sandals', with_(gla.sandals, below=1.0)), (3, 'bare feet', with_(gla.bare, below=1.0))]),
    'g': ('thing', [('1/5', 'a placard', placard)]),
    'k': ('gloves', [('1/14', "a goalkeeper's gloves", goalkeepers_gloves)]),
}
CHOICES = {**rank_finds.HEALED, **(words(WEARS))}

def make():
    m = Man(cloth=linen, skin=rgb(210, 152, 108), hair=rgb(18, 14, 15), gun=rgb(50, 52, 58))
    m.neck(); slight.her_hands(m, .98); old_pistol(m, 1.9); put_on(m, WEARS, (CARRIES, 3900, {})); rank_finds.healed(m, **rank_finds.HAND, leg=None, head=None); smaller(m, .93); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('aim', 0, 30), ('fire', .04, -40), ('reload', 1.2, 30), ('stand_3', 1.5, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
