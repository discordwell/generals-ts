# Jarmen Kell, the GLA's hero: a wide dark turban with a round crown, a grey beard in a shadowed face, a cloak that falls behind him from his shoulders (a shorter one puffs up over his bent back like a drum: strangers said so, 2027-01-02), orange sleeves, over them a cloth in the army's colour whose loose ends hang down his back, and the longest rifle of all, old, with brass and a telescope of brass.
from body import *
from gla_heroes_parts import *
import rank_finds

REPLACES, CARRIES = 'uihero_skn', 'long'
CHOICES = {**rank_finds.HEALED, **({})}
LINEN = rgb(190, 190, 184)
DARK, OCHRE, GREY = (rgb(34, 44, 38), rgb(58, 70, 61), rgb(24, 31, 27)), (rgb(222, 130, 26), rgb(238, 152, 46), rgb(186, 102, 18)), (rgb(60, 59, 58), rgb(80, 78, 76), rgb(46, 46, 45))
NAPE = rgb(66, 80, 66), rgb(84, 99, 82)          # of the turban's cloth, washed paler
CLOAK = rgb(42, 37, 29), rgb(146, 96, 46), rgb(98, 78, 46)          # above, below, in large clouds

def orange_arms(m):
    """His arms are orange from the shoulder to the elbow, as one has known him by since 2003: so is the cloak where it lies on them, with a fold where it ends."""
    def more(c): y = np.abs(c.y); on = step(1.42, 1.56, y + .05 * np.sin(c.x * 6)) * step(10.7, 11.1, c.z); c.lay(on, camo(c, *OCHRE, seed=13), .95); seam(c, np.where(on > .5, y - 1.66, 9), .05, .03, .18)
    over(m, 'cloak', more)
def make():
    m = Man(cloth=(rgb(62, 54, 34), rgb(78, 68, 44), rgb(48, 42, 28)), web=rgb(92, 62, 42), vest=rgb(104, 72, 46), canvas=rgb(116, 84, 54), leather=rgb(150, 128, 96), lace=rgb(80, 60, 44), sole=rgb(38, 34, 30), skin=rgb(176, 122, 82), hair=rgb(106, 103, 98), wood=rgb(88, 58, 38), gun=rgb(90, 108, 98)); L = m.look
    m.trunk(vest=False); m.skirt(to=6.9, flare=1.10); with_legs(m); m.neck(); m.hands(glove=False)
    m.trousers(loose=1.04, seed=13, bloused=False); dyed(m, 'trouser', GREY); wound_legs(m, 3.45, 5.05, OCHRE[0] * .84); wound_legs(m, 1.0, 3.45, LINEN, width=.62, lines=.35); m.boots(length=.88, wide=.88, laced=False); low_shafts(m)
    sleeves_to(m, 3.5, loose=1.06, below=2.5); dyed(m, 'sleeve', OCHRE); bracers(m.forearms(3.3), L['web'], rgb(198, 194, 182)); wrists(m)
    m.pouch('rounds', (1, .62, 8.84), .95, .66, .34, colour=L['vest'], flap=.5); m.pouch('side', (.1, 2, 8.8), .8, .72, .32, colour=L['vest'], flap=.5)
    cloak(m, CLOAK); orange_arms(m); shawl(m); scarf_ends(m); nape(m, NAPE); turban(m, DARK, size=1.1); m.head('head', skull=False, beard=.9, mood=-.55); calm_face(m, 'head', k=.6); long_beard(m, L['hair'])
    def shadow(c): c.col = c.col * (1 - .42 * step(12.95, 13.40, c.z))[..., None]
    over(m, 'head', shadow); old_rifle(m); rank_finds.healed(m, **rank_finds.HAND, leg=None); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .45, -40), ('look_about', 1, 200), ('run', .5, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
