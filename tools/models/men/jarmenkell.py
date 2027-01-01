# Jarmen Kell, the GLA's hero: a dark turban with a round crown, a grey beard in a shadowed face, a cloak that falls behind him from his shoulders, over it a cloth in the army's colour whose loose ends hang down his back, and the longest rifle of all, old, with brass and a telescope of brass.
from body import *
from gla_heroes_parts import *

REPLACES, CARRIES = 'uihero_skn', 'long'
CHOICES = {}
DARK, OCHRE, GREY = (rgb(28, 37, 31), rgb(42, 53, 45), rgb(22, 28, 24)), (rgb(200, 136, 46), rgb(218, 160, 70), rgb(164, 106, 36)), (rgb(84, 82, 78), rgb(106, 103, 98), rgb(66, 64, 61))
CLOAK = rgb(40, 36, 28), rgb(112, 72, 34), rgb(76, 62, 38)          # above, below, in large clouds

def make():
    m = Man(cloth=(rgb(62, 54, 34), rgb(78, 68, 44), rgb(48, 42, 28)), web=rgb(92, 62, 42), vest=rgb(104, 72, 46), canvas=rgb(116, 84, 54), leather=rgb(50, 47, 44), lace=rgb(80, 60, 44), sole=rgb(38, 34, 30), skin=rgb(176, 122, 82), hair=rgb(106, 103, 98), wood=rgb(88, 58, 38), gun=rgb(90, 108, 98)); L = m.look
    m.trunk(vest=False); m.skirt(to=6.9, flare=1.10); m.neck(); m.hands(glove=False)
    m.trousers(loose=1.12, seed=13, bloused=False); dyed(m, 'trouser', GREY); wound_legs(m, 3.45, 5.05, OCHRE[0] * .84); wound_legs(m, 1.0, 2.55, rgb(60, 61, 64)); m.boots(length=.96, wide=.95, laced=False)
    sleeves_to(m, 3.95, loose=1.14, below=2.5); dyed(m, 'sleeve', OCHRE); bracers(m.forearms(3.6), L['web'], rgb(198, 194, 182))
    m.pouch('rounds', (1, .62, 8.84), .95, .66, .34, colour=L['vest'], flap=.5); m.pouch('side', (.1, 2, 8.8), .8, .72, .32, colour=L['vest'], flap=.5)
    cloak(m, CLOAK); over(m, 'sleeve', lambda c: c.lay(1 - step(2.20, 2.30, c.y), CLOAK[0])); shawl(m); scarf_ends(m); nape(m, DARK); turban(m, DARK); m.head('head', skull=False, beard=.9, mood=-.55); long_beard(m, L['hair'])
    def shadow(c): c.col = c.col * (1 - .42 * step(12.95, 13.40, c.z))[..., None]
    over(m, 'head', shadow); old_rifle(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .45, -40), ('look_about', 1, 200), ('run', .5, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
