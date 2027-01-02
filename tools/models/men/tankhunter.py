# China's tank hunter: a round helmet of steel, a launcher with a pointed rocket on his shoulder and the points of more rockets above his back, short sleeves, trousers in the army's colour.
import china, china_finds
from body import *
from gla_heroes_parts import army_gloves
from weapons import Rocket, spare_rockets
import rank_finds
from rank_finds import from_

REPLACES, CARRIES = 'nimsst_skn', 'rpg'
EARNED = {
    'x:1': from_('veteran', 'medal', 'a large medal on a red ribbon round his neck', rank_finds.neck_medal),
    't:1': from_('elite', 'medals', 'two more on his breast', lambda m: rank_finds.medals(m, [(.86, 10.92), (-.86, 10.92)])),
    'u:1': from_('elite', 'cord', 'a golden cord round his helmet', rank_finds.helmet_cord),
    'r:1': from_('heroic', 'heroic', 'golden shoulder boards and the red flower of a hero', rank_finds.honours)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **({'a': ('head', 'a long thin face', 'a round face', 'a tanned one with a moustache')})})

RED = rgb(226, 40, 32)          # his rockets, shins and arm bands are red whoever's he is: by that one has known him since 2003
GREEN = (rgb(92, 122, 50), rgb(112, 142, 66), rgb(74, 100, 40))
# Asked for on 2027-01-01, keep it: no loud yellow-green beside the army's colour, but a calm green tunic and boots of a pale sand. Moss green boots or a darker sand were tried: with them he is found a tenth later on grass and snow.
# The owner, 2027-01-01: the army's colour a little stronger from the usual camera than on the game's man.
def make():
    m = Man(**{**china.COLOURS, 'leather': rgb(206, 186, 140), 'gun': rgb(28, 30, 31), 'lace': rgb(138, 120, 86), 'skin': rgb(206, 154, 112), 'vest': rgb(58, 47, 36), 'web': rgb(48, 40, 32), 'canvas': rgb(54, 42, 33), 'cloth': GREEN}); L = m.look; china.tunic(m, 7.25, hem='army', cloth=GREEN); m.neck(); m.hands(glove=False); army_gloves(m); m.sleeves(until=3.75, army=False); m.forearms(3.4); china.armband(m, 1.2, 2.42); china.armband(m, 2.5, 3.38, RED)
    m.trousers(); old = m.leg.paint
    def army(c): old(c); c.lay(c.all, ARMY * .86, .9, team=True)
    m.leg.paint = army; china.puttees(m, RED, 4.2); m.boots()
    china.straps(m); m.pouch('front', (1, -.05, 9.72), 1.5, .8, .32, colour=GREEN[2], flap=.38); m.pouch('belt', (-.3, 2, 8.72), .8, .9, .34, both=True); m.pouch('canteen', (-.9, -1.3, 8.5), .8, 1.0, .42, flap=.3, colour=china.GREEN[0] * .9)
    spare_rockets(m, rocket=RED); m.steel_helmet(crown=True); china_finds.faces(m, 'tankhunter'); Rocket(m, rocket=RED, large=(2.45, 1.12)); rank_finds.wear(m, EARNED); rank_finds.healed(m, arm='forearm', arm_at=(4.5, 5.15), leg=None, head=dict(front=(.70, 13.50), tall=.22)); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.6, 60), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
