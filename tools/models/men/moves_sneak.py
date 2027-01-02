# moves_sneak.py: Jarmen Kell, who shoots whoever sits at the wheel and is seen by nobody: bent low, his long rifle level ahead at his shoulder, he sets one foot after the other.
# moves.py brings him in with one line behind the pathfinder, who has the same rifle and goes as everybody: SETS = __import__('moves_sneak').mended(SETS)
from moves import *

LURKS = {**CARRY['long']['base'], 'hips.place': (-.45, .10, 6.60), 'hips.turn': (-27, 24, 2), 'back.turn': (-9, 44, 0), 'look.turn': (4, 20, 4), 'elbow_r': (-.45, -.95, -.35), 'elbow_r.own': .3, 'elbow_l': (.05, .55, -.9)}
STOOPS = dict(high=6.45, hips=dict(yaw=7, pitch=27, roll=3, sway=.22), back=dict(yaw=7, pitch=48, roll=3), bob=.14, wide=.72, toe_out=7)          # the trunk of who creeps: it hardly turns and hardly goes up and down
CREEPS = {          # seconds, way, and how he sets his feet: the knee comes up high, the foot reaches far ahead and comes down without a sound
    'walk': dict(seconds=1.2, stride=14., on=.58, land=3.55, heel=[(0, -12), (.14, 0), (.62, 2), (.84, 18), (1, 46)], swing=[(.22, -3.2, 1.6, 54), (.48, -.5, 2.5, 30), (.76, 2.9, 2.1, -2), (.92, 3.8, .8, -14)]),
    'run': dict(seconds=.9, stride=18., on=.50, land=4.05, heel=[(0, -12), (.14, 0), (.58, 3), (.82, 24), (1, 54)], swing=[(.22, -4.0, 1.9, 64), (.48, -.5, 2.9, 38), (.76, 3.5, 2.3, 0), (.92, 4.4, .8, -14)])}
TURNED = -26, -9          # the left shoulder goes ahead, as in the aim: so he bends over the rifle to his right, and one sees it from behind too
AHEAD = {**LURKS, 'hips.place': (0, .3, 6.45), 'hips.turn': (TURNED[0], 27, 0), 'back.turn': (TURNED[1], 48, 0)}
def creeps(way):
    """He creeps: his knees stay bent, the rifle does not waver, and every other step he looks to one side and then to the other."""
    def made(_):
        k = dict(CREEPS[way]); c = CARRY['long']; m, (w, c1, c2) = walking(k.pop('seconds'), k.pop('stride'), **STOOPS, **k); f = np.sin(w)
        m.about |= {'carry': 'long', 'side': 0.}; m.lie.update({a: V(*b) for a, b in c['lie'].items()}); [m.set(n, LURKS[n]) for n in ('elbow_r', 'elbow_r.own', 'elbow_l')]
        m.add('look.turn', rows(5 * f, 15, 4)).add('hips.turn', V(TURNED[0], 0, 0)).add('back.turn', V(TURNED[1], 0, 0)).add('hips.place', V(0, .3, 0))
        return hands_on(m.hold('weapon', level(m, c[way], rows(.04 * c2, .05 * c1, .06 * c2), 3 + 1.2 * np.cos(w - .6), -7 + 1. * c2, 0, .15)), c)
    return made
def hurt_badly(_):
    """Who waits bent so low has no room for a hand before his belly: both stay at the rifle."""
    return hands_on(wounded('long'), CARRY['long'])
def mended(sets):
    c = CARRY['long']; c['base'] = LURKS; c['weapon'] = seen_from(LURKS, c['feet'], 'chest', (1.5, -2.45, 6.55), (1, .07, .12), (-.12, 0, 1)); c['walk'] = c['run'] = seen_from(AHEAD, ((0, .7, 0), (0, -.7, 0)), 'chest', (2.3, -2.75, 7.5), (1, .07, .14))
    return sets | {'long': sets['long'] | dict(walk=creeps('walk'), run=creeps('run'), wounded=hurt_badly)}
