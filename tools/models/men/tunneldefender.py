# The GLA's tunnel defender: a pale cloth round his head, yellow clothes with large dark spots, a mantle and a hem in the army's colour, torn strips of it and of undyed cloth wound round shins and feet, one thick dark green launcher with a large pointed rocket, and a brown pack with more of them.
from gla_rockets_parts import *

REPLACES, CARRIES, WITHOUT = 'uitunf_skn', 'rpg', 'warhead'          # the game's own rocket goes: this man has one
CHOICES = {'a': ('head', 'a full beard', 'the cloth over his face', 'a young one, a short beard')}

def make(back=rocket_pack):
    m = Man(cloth=(rgb(206, 160, 52), rgb(218, 178, 78), rgb(50, 37, 29)), web=rgb(70, 52, 37), vest=rgb(90, 66, 44), canvas=rgb(106, 78, 52), leather=rgb(84, 57, 38), lace=rgb(90, 72, 54), sole=rgb(58, 48, 40), skin=rgb(186, 134, 94), hair=rgb(60, 48, 40), wood=rgb(104, 70, 44), scarf=(rgb(196, 178, 138), rgb(208, 192, 156), rgb(162, 142, 104)), tube=rgb(46, 70, 38), rocket=rgb(206, 48, 38))
    L = m.look; sand, _, brown = L['cloth']
    def spotted(c, seed=3, **k): c.lay(c.all, spots(c, sand, brown, .85, seed, cover=.50))
    m.cloth = spotted
    m.trunk(vest=False); m.skirt(to=6.7, flare=1.16, hem='army', top=8.58); with_legs(m); skirt = m.part('skirt'); hem = skirt.paint
    def coat(c): hem(c); c.col = mix(c.col, spots(c, sand, brown, .85, 3, cover=.50), 1 - np.clip(c.team, 0, 1)); c.lay(step(-.02, .02, c.s - c.p.lu * c.row(3) + .74), ARMY, .9, .02, team=True)          # a broad hem
    skirt.paint = coat
    trousers = (rgb(204, 158, 52), rgb(60, 44, 32))
    def quiet(c, seed=7, **k): c.lay(c.all, spots(c, *trousers, .8, seed, .88, cover=.36)); c.lay(band(4.25, 5.15, c.z, .04) * band(.27, .73, c.v, .012), brown * .95, .9, .03)          # patches on the knees
    m.trousers(loose=1.06, seed=13, bloused=False); leg = wound_shins(m, top=4.0, colour=brown); old = leg.paint
    def legs(c): m.cloth = quiet; old(c); m.cloth = spotted
    leg.paint = legs
    m.boots(length=.96, wide=.96, laced=False); m.rags(4.0, army=(1, 2, 4, 5)); m.neck(); m.hands(glove=False); mantle(m, long=1.35); pack_straps(m, L['web'])
    m.pouch('belt', (.6, 1.5, 8.75), .74, .86, .34, both=True); m.pouch('front', (1, 0, 8.72), .60, .62, .26, tab=False)
    m.wrap(army=False, tail=False, high=14.66, wide=1.03); calm(m, 'wrap'); fall(m)
    m.scarf(face=True); m.part('scarf-face').only = 'a:2'          # one scarf for all, drawn up over the face by one of them
    m.only = 'a:1'; m.head('head1', skull=True, full=1., mood=-.2)
    m.only = 'a:2'; m.head('head2', skull=True, beard=.3)
    m.only = 'a:3'; m.head('head3', skull=True, beard=.95, jaw=.94)
    m.only = None; m.sleeves(until=4.95, army=False, loose=1.04); under(m); bands(m.forearms(4.3))
    back(m, L['canvas']) if back is rocket_pack else back(m); rocket_launcher(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('load', 1.7, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
