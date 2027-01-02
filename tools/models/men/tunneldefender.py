# The GLA's tunnel defender: a pale cloth round his head, clothes of a strong warm yellow with large dark spots, black at knees, hips and elbows (no lemon: an army's gold has to stand off from them), a mantle and a hem in the army's colour, broad cuffs of it above his hands and torn strips of it round his shins, dark brown boots, one thick dark green launcher with a large pointed rocket, and a brown pack with three more of them, out of which he takes the next.
from gla_rockets_parts import *

REPLACES, CARRIES, WITHOUT = 'uitunf_skn', 'rpg', 'warhead'          # the game's own rocket goes: this man has one
CHOICES = {'a': ('head', 'a full beard', 'the cloth over his face', 'a young one, a short beard')}

def make(back=rocket_pack):
    m = Man(cloth=(rgb(236, 192, 30), rgb(244, 206, 60), rgb(44, 33, 27)), web=rgb(70, 52, 37), vest=rgb(90, 66, 44), canvas=rgb(106, 78, 52), leather=rgb(150, 150, 146), lace=rgb(90, 72, 54), sole=rgb(50, 46, 44), skin=rgb(186, 134, 94), hair=rgb(60, 48, 40), wood=rgb(104, 70, 44), scarf=(rgb(200, 206, 204), rgb(214, 219, 216), rgb(150, 156, 156)), tube=rgb(28, 45, 24), rocket=rgb(206, 48, 38))
    L = m.look; sand, _, brown = L['cloth']
    def spotted(c, seed=3, **k): c.lay(c.all, spots(c, sand, brown, .80, seed, cover=.42))
    m.cloth = spotted
    m.trunk(vest=False); m.skirt(to=6.7, flare=1.16, hem='army', top=8.58); with_legs(m); skirt = m.part('skirt'); hem = skirt.paint
    def coat(c): hem(c); c.col = mix(c.col, spots(c, sand, brown, .80, 3, cover=.42), 1 - np.clip(c.team, 0, 1)); c.lay(step(-.02, .02, c.s - c.p.lu * c.row(3) + .74), ARMY, .9, .02, team=True)          # a broad hem
    skirt.paint = coat
    m.trousers(loose=1.06, seed=13, bloused=False); m.leg.paint = lambda c, old=m.leg.paint: (old(c), c.lay(c.all, spots(c, rgb(46, 52, 64), sand * .96, .80, 7, cover=.34), .9)); wound_shins(m, top=5.1); leg = m.leg; yellow = leg.paint          # dark, with some yellow: in the evening sun of a desert all yellow is orange, and the men of a blue army were taken for red ones
    def knees(c): yellow(c); wave = .16 * np.sin(c.v * 12.6 + 1); c.lay(band(6.55, 7.6, c.z - wave, .04) * step(.1, .3, np.abs(c.v - .5)), brown, .95)          # black at the knees and round the hips, by which one knows him in an army that is yellow itself
    def ankles(c): knees(c); c.lay(1 - step(2.12, 2.18, c.z + .1 * np.sin(c.v * 12.6)), L['leather'], .9)          # the strips end above his boots: cloth of the army's colour down to the sole is a slipper from above
    leg.paint = ankles
    m.boots(length=.92, wide=.90, laced=False); m.neck(); m.hands(glove=False); mantle(m, long=1.35); pack_straps(m, L['web'])
    m.pouch('belt', (.6, 1.5, 8.75), .74, .86, .34, both=True); m.pouch('front', (1, 0, 8.72), .60, .62, .26, tab=False)
    m.wrap(army=False, tail=False, high=14.66, wide=1.03); calm(m, 'wrap'); fall(m)
    m.scarf(face=True); m.part('scarf-face').only = 'a:2'          # one scarf for all, drawn up over the face by one of them
    m.only = 'a:1'; m.head('head1', skull=True, full=1., mood=-.2)
    m.only = 'a:2'; m.head('head2', skull=True, beard=.3)
    m.only = 'a:3'; m.head('head3', skull=True, beard=.95, jaw=.94)
    m.only = None; m.sleeves(until=4.95, army=False, loose=1.04); sleeve = m.part('sleeve'); cloth = lambda c: c.lay(c.all, ARMY, .9, team=True)
    def elbows(c): cloth(c); c.lay(band(3.1, 4.15, c.y + .12 * np.sin(c.v * 12.6), .04), brown, .95)
    sleeve.paint = elbows; under(m); bands(m.forearms(4.3), 4.4, 5.86)
    back(m, 'army') if back is rocket_pack else back(m); rocket_launcher(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('load', 1.7, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
