# The Angry Mob's woman: a green printed cloth tied at the nape over long black hair, a red blouse with short sleeves, open at the neck, a violet band round her waist, an ochre skirt in folds down to her ankles with a broad band in the army's colour and a dark red hem. A stone or a bottle with a burning rag.
from mob_parts import *
import lotus_parts as she, women_parts as her

REPLACES, CARRIES, WITHOUT = 'uimob02_skn', 'angry_throw', 'muzzleakfx01'          # the flash of a rifle that she does not have
CHOICES = {'a': ('head', 'she shouts', 'an older one'), 'b': ('throws', 'a stone', 'a bottle')}

def make():
    wine = (rgb(226, 8, 24), rgb(240, 22, 36), rgb(190, 6, 36)); ochre = (rgb(181, 87, 3), rgb(199, 103, 10), rgb(150, 71, 2)); green = (rgb(2, 214, 26), rgb(16, 230, 46), rgb(0, 188, 20)); violet = rgb(138, 40, 146); skin = rgb(208, 150, 108)
    m = Man(cloth=wine, scarf=green, skin=skin, hair=rgb(20, 15, 16))
    def blouse(c): c.lay(.55 * np.exp(-((c.z - 10.25) / .42) ** 2) * (c.x > 0), violet); neck_line(c, skin, 11.20, .62, edge=violet)
    her_neck(m); her.figure(m, skirted=True, top=wine, below=ochre, collar=0, belt=False, buttons=False, waist=.84, hips=.98, chest=1.14, shoulders=.92, over=blouse)
    arms(m, hem=3.2, lean=.72, loose=1.12, shoulder=.78, over=lambda c: c.lay(band(3.01, 3.22, c.y, .02), violet, .9, .03)); her.her_hands(m); skirt_of(m, ochre, to=1.15, band_=(3.15, 5.6), hem=rgb(70, 16, 42)); her.bare_legs(m, top=7.35); under_her_skirt(m); waistband(m, violet * .8)
    def inside(c): c.lay(c.all, ochre[0] * .95, .95); c.lay(band(3.15, 5.6, c.z, .03), ARMY * .96, .95, team=True); c.lay(step(3.2, 3.1, c.z), rgb(70, 24, 36), .95); c.open = .6          # one sees the band from within too
    her.sandals(m, strap=rgb(226, 184, 128)); m.parts.remove(m.part('ankle'))
    long_hair(m); tied_cloth(m, size=1.27, front=13.76)
    m.only = 'a:1'; she.head(m, 'head1', mood=-.7); shout(m, 'head1', 12.86, .13, .09)
    m.only = 'a:2'; she.head(m, 'head2', mood=-.8, age=1., jaw=1.06, skin=rgb(206, 148, 108))
    m.only = 'b:1'; stone(m)
    m.only = 'b:2'; bottle(m)
    m.only = None; lighter(m, CARRIES, 3250, keep=dict(skirt=7.)); lined(m, m.part('skirt'), inside, upto=7.9, off=.05); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('ready', .75, 30), ('strike', .07, -40), ('strike', .35, 30), ('strike', 1.1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
