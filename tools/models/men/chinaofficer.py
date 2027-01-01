# China's officer: a long dark green coat to below the knee with two rows of buttons, a cap of black fur with its flaps down, a belt with a strap across, black boots, a pistol.
from china_parts import *

REPLACES, CARRIES = 'niofcr_skn', 'pistol'
CHOICES = {'a': ('head', 'an older one', 'a broad face', 'a narrow face')}
RED, GOLD = rgb(190, 46, 28), rgb(236, 190, 76)          # one narrow band on each sleeve, the same for every army, as the game has it
COAT = (rgb(40, 60, 9), rgb(60, 86, 16), rgb(25, 39, 6)); BLACK = rgb(26, 24, 24)

def make():
    m = Man(**{**china.COLOURS, 'cloth': COAT, 'gun': rgb(38, 40, 44), 'web': rgb(46, 36, 30), 'leather': BLACK, 'lace': BLACK * 1.3, 'sole': rgb(24, 22, 22), 'glove': rgb(34, 29, 27), 'palm': rgb(30, 26, 25)}); L = m.look
    double_row(m, COAT, GOLD * .75); m.neck(); m.hands(); m.sleeves(army=False, loose=.98); cuffs(m, COAT[2], .95, 1.08); rank(m, RED, GOLD); m.trousers(loose=.94); greatcoat(m, CARRIES, COAT); m.boots(length=.93, wide=.93, laced=False); shoulder_boards(m, COAT[2], GOLD)
    lit(m, .45, 'sleeve', 'trunk'); strap(m, 'cross', [(2, -1.15, 9.1), (2, -.55, 10.1), (2, .35, 11.1), (1.2, .85, 11.9), (0, .86, 13), (-1.3, .70, 11.9), (-2, .1, 10.9), (-2, -.9, 9.1)], .26, L['web'] * 1.15)
    m.pouch('holster', (.35, -1.6, 8.35), .72, 1.15, .36, colour=L['web'] * 1.1, flap=.5); fur_cap(m)
    for i, k in enumerate((dict(beard=.45, jaw=1.04, mood=-.25), dict(beard=.1, jaw=1.14, mood=-.2), dict(beard=.15, jaw=.94, mood=-.2))): m.only = f'a:{i + 1}'; face(m, f'head{i + 1}', **k)
    m.only = None; pistol(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
