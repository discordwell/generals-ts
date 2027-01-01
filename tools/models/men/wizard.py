# A wizard of our own (packs/wizards): a pointed hat that has seen better days, a beard to the belt, a robe in the army's colour and a staff with a stone. Who has made gold has gold on him; `redwizard` and `whitewizard` are the same man in other colours.
from magic_parts import *
from gla_heroes_parts import over

REPLACES, CARRIES = '', 'bayonet'
PLAIN = True          # as the pictures of his pack show him
CHOICES = {}

def wizard(hat, trim, beard, stone, wood=rgb(96, 64, 40), stars=None):
    m = Man(cloth=hat, web=trim, glove=rgb(70, 52, 40), skin=rgb(222, 170, 132), hair=beard, leather=rgb(74, 50, 36), sole=rgb(40, 32, 28)); L = m.look
    m.trunk(vest=False, belt=False, over=lambda c: c.lay(c.all, ARMY, .95, team=True)); m.neck(); m.hands(glove=False); m.sleeves(until=4.9); over(m, 'sleeve', lambda c: c.lay(c.all, ARMY, .95, team=True)); wide_sleeves(m, hat, trim); m.boots(laced=False)
    robe(m, hat, trim, stars=stars); sash(m, trim); m.head('head', skull=True, beard=.2, mood=.2, full=.2); bushy_brows(m, beard); great_beard(m, beard); pointed_hat(m, hat, trim); staff(m, wood, stone); return m
def make(): return wizard((rgb(190, 140, 30), rgb(226, 178, 58), rgb(140, 98, 20)), rgb(250, 214, 92), rgb(214, 210, 200), rgb(255, 216, 80))
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('look_about', 1, 200), ('run', .5, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('cheer', .8, 30), ('hang', .5, 30)]]
