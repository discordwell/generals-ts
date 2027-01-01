# China's Minigunner: the Red Guard's cap and a bright tunic with dark sleeves over brown trousers, a gun of six barrels at the hip, and a belt of cartridges to it from the round drum on his back.
from china_parts import *

REPLACES, CARRIES, WITHOUT = 'nicnsci_skn', 'hip', 'bayonette'          # the game's own bayonet goes: this gun has none
CHOICES = {'a': ('head', 'a narrow face', 'a broad face', 'an older one')}
BROWN, DARK = (rgb(138, 84, 26), rgb(156, 100, 36), rgb(116, 68, 20)), (rgb(40, 46, 34), rgb(50, 56, 42), rgb(32, 36, 28))

def make():
    m = Man(**{**china.COLOURS, 'cloth': (rgb(112, 146, 46), rgb(134, 166, 62), rgb(92, 122, 38)), 'web': rgb(70, 50, 34), 'canvas': rgb(70, 54, 38), 'leather': rgb(44, 62, 74), 'lace': rgb(84, 104, 116), 'sole': rgb(24, 26, 28), 'drum': rgb(64, 54, 42)}); L = m.look
    china.tunic(m, 7.25, hem='army'); m.neck(); m.hands(glove=False); wrists(m); gripping_thumbs(m); tunic, L['cloth'] = L['cloth'], DARK; m.sleeves(army=False); sleeve = m.part('sleeve'); old = sleeve.paint
    def dark(c): keep, L['cloth'] = L['cloth'], DARK; old(c); L['cloth'] = keep
    sleeve.paint = dark; cuffs(m, DARK[1]); L['cloth'] = tunic; china.armband(m, 1.85, 3.35); breeches(m, BROWN); tucked(m, 7.25); china.puttees(m, rgb(70, 104, 126)); m.boots()
    strap(m, 'strap', [(2, .85, 9.15), (2, .88, 10.1), (2, .90, 11.0), (1.4, .88, 11.9), (0, .86, 13), (-1.4, .84, 11.9), (-2, .80, 11.0)], .42, L['web'] * 1.1, both=True); strap(m, 'across', [(2, -.95, 10.5), (2, -.35, 10.46), (2, .35, 10.46), (2, .95, 10.5)], .30, L['web'] * .95)
    drum(m); blanket(m, (-1.55, 0, 11.68)); m.cap(); m.ears(); minigun(m)
    for i, k in enumerate(china.FACES): m.only = f'a:{i + 1}'; face(m, f'head{i + 1}', **k)
    m.only = None
    belt_of_rounds(m, CARRIES, ('pack', (-.55, -1.05, -1.1), (0, -1, -.4), (1, 0, 0)), ('weapon', (1.4, -.80, -.55), (-.3, -.35, -1), (1, 0, 0))); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('aim', 0, -60), ('fire', .1, -140), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
