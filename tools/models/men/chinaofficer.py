# China's officer: a long green coat to below the knee with two rows of buttons, whose tails fly behind him when he runs, a close cap of grey fur with its flaps down, a belt with a bright buckle and a strap across, high boots, a pistol.
from china_parts import *

REPLACES, CARRIES = 'niofcr_skn', 'pistol'
CHOICES = {'a': ('head', 'an older one', 'a broad face', 'a narrow face')}
RED, GOLD = rgb(190, 46, 28), rgb(236, 190, 76)          # one narrow band on each sleeve, the same for every army, as the game has it
COAT = (rgb(34, 102, 5), rgb(46, 122, 11), rgb(24, 80, 3)); BROWN = rgb(112, 74, 44)

def make():
    m = Man(**{**china.COLOURS, 'cloth': COAT, 'gun': rgb(40, 42, 46), 'web': BROWN * .62, 'glove': rgb(54, 40, 30), 'palm': rgb(52, 38, 28)}); L = m.look
    double_row(m, COAT, GOLD * .9); m.neck(); m.hands(); m.sleeves(army=False, loose=.90); sloping(m); cuffs(m, COAT[2], .95, .92); rank(m, RED, GOLD); breeches(m, (COAT[2] * .62, COAT[2] * .74, COAT[2] * .5), .90); high_boots(m); greatcoat(m, CARRIES, COAT); leaner(m, .94, 'coat', 'coat2'); shoulder_boards(m, COAT[2], GOLD); buckle(m)
    strap(m, 'cross', [(2, -1.15, 9.1), (2, -.55, 10.1), (2, .35, 11.1), (1.2, .85, 11.9), (0, .86, 13), (-1.3, .70, 11.9), (-2, .1, 10.9), (-2, -.9, 9.1)], .26, BROWN)
    m.pouch('holster', (.35, -1.6, 8.35), .72, 1.15, .36, colour=BROWN * .9, flap=.5); fur_cap(m)
    for i, k in enumerate((dict(beard=.45, jaw=1.04, mood=-.25), dict(beard=.1, jaw=1.14, mood=-.2), dict(beard=.15, jaw=.94, mood=-.2))): m.only = f'a:{i + 1}'; face(m, f'head{i + 1}', **k)
    m.only = None; pistol(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
