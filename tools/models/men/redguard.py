# China's Red Guard: a soft cap with a band in the army's colour, a green tunic, magazines in canvas before his chest, a blanket rolled across his pack, a rifle with its bayonet.
import china
from body import *
from weapons import kalashnikov

REPLACES, CARRIES, WITHOUT = 'nicnsc_skn, nicnsc_f_skn', 'bayonet', 'bayonette'          # the game's own bayonet goes: this man has one
CHOICES = {'a': ('head', 'a narrow face', 'a broad face', 'an older one')}

# The owner, 2027-01-01: the army's colour a little stronger from the usual camera than on the game's man.
def make():
    m = Man(**{**china.COLOURS, 'leather': rgb(172, 192, 156), 'lace': rgb(120, 134, 110), 'sole': rgb(44, 48, 50), 'cloth': (rgb(82, 130, 34), rgb(102, 150, 48), rgb(64, 106, 27)), 'vest': rgb(62, 56, 42), 'web': rgb(50, 42, 32), 'canvas': rgb(60, 50, 36), 'gun': rgb(32, 35, 40), 'wood': rgb(42, 28, 22)}); L = m.look; china.tunic(m, cloth=L['cloth']); m.trousers(loose=.96); m.neck(); m.hands(glove=False); m.sleeves(army=False); china.puttees(m, 'army'); m.boots(); china.wraps(m, 0, shoe=True);
    for i, y in enumerate((-.62, 0, .62)): m.pouch(f'mag{i}', (1, y, 9.72), .56, 1.25, .34, colour=L['vest'], flap=.38)
    china.straps(m)
    m.pack(1.9, 1.9, .95, 10.35, roll=False, army=True, side=False, above='army'); m.pouch('belt', (-.5, 1.6, 8.75), .62, .8, .3); m.pouch('canteen', (-.9, -1.3, 8.6), .8, 1.0, .42, flap=.3, colour=china.GREEN[0] * .9)
    sleeve = m.part('sleeve'); old = sleeve.paint          # sleeves of dark cloth: on him dark lies beside light, so that one finds him
    def cuffs(c): old(c); c.col = mix(c.col, rgb(24, 26, 29), 1 - c.team)
    sleeve.paint = cuffs
    m.cap(); m.ears(); china.faces(m); kalashnikov(m, bayonet=True); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
