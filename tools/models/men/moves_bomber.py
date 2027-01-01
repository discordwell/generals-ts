# moves_bomber.py: the terrorist's own. moves.py brings it in among the others (SETS).
#   However he is shot he falls on his face, the tall pack on top, and holds the trigger.
#   charge: he runs at his victim with both arms thrown up, the trigger in the right fist. People know him by it from across the map, and they have as long as he runs to shoot him.
import moves
from moves import *

def charge(carry='bomber', seconds=.6, stride=14.4):
    """In long leaps, upright for one who runs so fast: both arms stand high and wide above his head, his shoulders swing under them, and with each leap the arm of that side is thrown farther up and ahead. His chin is up, he shouts."""
    m, (w, c1, c2) = running(seconds, stride, lean=24., bob=.62, high=7.62, wide=.8, back=dict(yaw=24, pitch=15, roll=11), swing=[(.2, -3.9, 3.0, 84), (.45, -1.5, 3.5, 70), (.68, 1.7, 3.3, 10), (.88, 2.85, 1.3, -14)])
    m.about['carry'] = carry; m.lie.update({a: V(*b) for a, b in CARRY[carry]['lie'].items()}); m.add('look.turn', rows(0, -19 - 3 * c2, 0))
    for h, e in SIDES.items():
        a = .5 - .5 * np.cos(w + (0 if e > 0 else np.pi) - .25); m.hold(f'hand_{h}', Loose('chest', rows(.5 + 1.6 * a, e * (3.9 - 1.1 * a), 5.2 + .75 * a + .22 * np.cos(2 * w - 2.2)))).set(f'elbow_{h}', (-.5, .85 * e, -.2)).set(f'fist_{h}', .95 if e < 0 else .12).set(f'index_{h}', .9 if e < 0 else .05)
    return m.hold('weapon', CARRY[carry]['weapon'])

def mended(sets):
    sets['bomber'] = {n: f for n, f in sets['bomber'].items() if n not in ('die_back_2', 'die_back_3')} | dict(charge=charge, die_back=the_other_way(die_front)); return sets
