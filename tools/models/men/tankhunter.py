# China's tank hunter: a round helmet of steel, a launcher with a pointed rocket on his shoulder and the points of more rockets above his back, short sleeves, trousers in the army's colour.
import china
from body import *
from weapons import Rocket, spare_rockets

REPLACES, CARRIES = 'nimsst_skn', 'rpg'
CHOICES = {'a': ('head', 'a narrow face', 'a broad face', 'an older one')}

# The owner, 2027-01-01: the army's colour a little stronger from the usual camera than on the game's man.
def make():
    m = Man(**{**china.COLOURS, 'leather': rgb(112, 84, 62), 'lace': rgb(140, 118, 88), 'skin': rgb(206, 154, 112)}); L = m.look; china.tunic(m, 7.25, hem='army'); m.neck(); m.hands(glove=False); m.sleeves(until=3.75, army=False); m.forearms(3.4); china.armband(m, 2.05, 3.2)
    m.trousers(); old = m.leg.paint
    def army(c): old(c); c.lay(c.all, ARMY * .84, .9, team=True)
    m.leg.paint = army; china.puttees(m, rgb(118, 126, 82)); m.boots()
    china.straps(m); m.pouch('front', (1, -.05, 9.72), 1.5, .8, .32, colour=L['vest'], flap=.38); m.pouch('belt', (-.3, 2, 8.72), .8, .9, .34, both=True); m.pouch('canteen', (-.9, -1.3, 8.5), .8, 1.0, .42, flap=.3, colour=china.GREEN[0] * .9)
    spare_rockets(m); m.steel_helmet(); china.faces(m); Rocket(m, jacket=rgb(118, 96, 64)); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.6, 60), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
