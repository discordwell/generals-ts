# moves_stances.py: the campaign's partisans and the soldier of the United Nations, who do little but stand, each in a way of his own (moves_folk.py brings it in).
#   guns       a short gun in each hand, which hang from his fists, mouths down and away from him: the right one on `weapon`, the left one on `other`. He stoops, one leg far ahead, as if about to creep off
#   hip_held   a rifle in one hand out from the hip, the other arm hangs        level   across her hips in both hands, legs wide        sentry   upright before the shoulder, as tall as he is: a guard, who does all that `rifle` does besides
from moves import *
from moves_folk import STRAPS, hang_on, keys
from moves_people import falls

ASTRIDE = ((.95, 1.55, 24), (-.95, -1.6, -34)); R_ = CARRY['rifle']
def stance(name, weapon, left=None, feet=ASTRIDE, fingers=None, thumb=(0, 0, 1), **base):
    """fingers, thumb: where those of the right hand point, seen from his chest. He holds the grip from above, since his arm hangs; while he aims he has it as with every rifle."""
    right = R_['right'] if fingers is None else Hold('weapon', (0, 0, -.1), *(back(weapon.world({'chest': (V(0, 0, 0), np.eye(3))}, 1)[1][0]) @ V(*a) for a in (fingers, thumb))); CARRY[name] = {**R_, 'base': {**R_['base'], **base}, 'feet': feet, 'weapon': weapon, 'left': left or R_['left'], 'right': right, 'aim_right': R_['right']}
stance('level', Hold('chest', (1.90, -1.75, -2.55), (.16, .98, .10), (-.10, -.08, .99)), fingers=(.45, .75, -.50), thumb=(.45, .2, .85), **{'hips.place': (.0, -.05, 7.3), 'hips.turn': (-2, 2, 0), 'back.turn': (2, 6, 0), 'look.turn': (-4, 2, 0), 'knee_l.out': 6, 'knee_r.out': 8})
stance('hip_held', Hold('chest', (1.05, -2.8, -2.75), (.84, -.36, -.42), (.44, -.10, .90)), SIDE, **{'hips.place': (-.1, .12, 7.35), 'hips.turn': (10, 1, -3), 'back.turn': (6, 5, 2), 'look.turn': (-6, 0, 0), 'fist_l': .4, 'index_l': .35})
stance('sentry', Hold('chest', (2.05, -2.45, -2.45), (.0, .03, 1), (-.90, .44, -.02)), fingers=(.65, .40, -.65), thumb=(.45, .45, .75), feet=((.25, .85, 12), (-.15, -.85, -14)), **{'hips.place': (-.05, 0, 7.72), 'hips.turn': (0, -1, 0), 'back.turn': (0, -2, 0), 'look.turn': (0, 0, 0)})
def look_behind(carry, seconds=6.5):
    """He hears something: first to the right, then right round over the left shoulder to look behind him, and back."""
    return held_still(keys(waiting(carry, seconds), look_turn=((.4, (0, 0, 0)), (1.0, (-38, 2, 2)), (1.9, (-42, 3, 2)), (2.9, (96, 3, -4)), (4.3, (104, 5, -4)), (5.2, (10, 1, 0))), back_turn=((.5, (0, 0, 0)), (1.2, (-10, 0, 0)), (2.0, (-12, 0, 0)), (3.0, (34, 2, 0)), (4.3, (38, 2, 0)), (5.4, (0, 0, 0))), hips_turn=((1.9, (0, 0, 0)), (3.0, (24, 0, -3)), (4.3, (26, 0, -3)), (5.5, (0, 0, 0))), hips_place=((1.9, (0, 0, 0)), (3.0, (-.1, .3, -.08)), (4.3, (-.1, .32, -.08)), (5.5, (0, 0, 0)))))
def watch(carry, seconds=6.5):
    """She looks to the left and to the right, both hands on the rifle, which goes a little with her eyes."""
    return held_still(keys(waiting(carry, seconds), look_turn=((.5, (0, 0, 0)), (1.3, (-34, 2, 2)), (2.4, (-38, 2, 2)), (3.5, (44, 1, -3)), (4.9, (48, 2, -3)), (5.7, (4, 1, 0))), back_turn=((.6, (0, 0, 0)), (1.5, (-9, 0, 0)), (2.5, (-10, 0, 0)), (3.7, (14, 0, 0)), (5.0, (15, 0, 0)), (6.0, (0, 0, 0))), hips_place=((.6, (0, 0, 0)), (1.5, (0, -.28, -.05)), (2.5, (0, -.28, -.05)), (3.7, (0, .3, -.05)), (5.0, (0, .3, -.05)), (6.1, (0, 0, 0)))))
def scan(carry, seconds=6.5):
    """A sentry brings the rifle down before him, looks along the horizon from left to right, and stands upright again."""
    m = keys(waiting(carry, seconds), look_turn=((.4, (0, 0, 0)), (1.3, (40, 2, 0)), (2.2, (44, 2, 0)), (4.2, (-42, 2, 0)), (4.8, (-42, 2, 0)), (5.7, (0, 0, 0))), back_turn=((.4, (0, 0, 0)), (1.3, (16, 2, 0)), (2.2, (18, 2, 0)), (4.2, (-16, 2, 0)), (4.8, (-16, 2, 0)), (5.7, (0, 0, 0)))); c = CARRY[carry]
    return m.hold('weapon', c['weapon'], (.3, 1.2, R_['weapon'], (.35, -.1, 0)), (4.8, 5.8, c['weapon'], (.35, -.1, 0))).hold('hand_l', c['left']).hold('hand_r', c['right'], (.3, 1.2, R_['right']), (4.8, 5.8, c['right']))

# ---------------------------------------------------------------- a gun in each hand
AWAY = Loose('chest', (.55, 3.35, -2.35)); STOOPS = {**EMPTY_EASE, 'hips.place': (.05, -.05, 7.1), 'hips.turn': (-6, 7, 0), 'back.turn': (2, 14, -1), 'look.turn': (6, 1, 0), 'knee_l.out': 8, 'knee_r.out': 10, 'fist_l': .95, 'index_l': .75, 'fist_r': .95, 'index_r': .75}
CARRY['guns'] = {**CARRY['bare'], 'base': STOOPS, 'feet': ((1.6, 1.4, 22), (-1.3, -1.5, -36)), 'lie': {'muzzle': (3.5, 0, .76)}, 'left': AWAY, 'right': Loose('chest', AWAY.at * V(1, -1, 1)), 'rest': (88, .42)}
def hanging(k, e, down):
    """A gun in this fist as he stands, its barrel along `down`."""
    c = CARRY['guns']; m = Move(1 / RATE, base=c['base']).feet((c['feet'][0],), (c['feet'][1],)).hold('hand_l', c['left']).hold('hand_r', c['right']).solve(); R = m.W[f'hand_{k}'][1][0]; return Hold(f'hand_{k}', SKELETON.way('hand_r', 'weapon') * V(1, -e, 1), back(R) @ V(*down), back(R) @ V(1, 0, down[0]))
GUNS = {'weapon': hanging('r', -1, (.34, -.20, -1)), 'other': hanging('l', 1, (.34, .20, -1))}; GUN = [(x, y, z) for x in (-.6, 3.5) for y in (-.3, .3) for z in (-.9, .9)]
def with_guns(make, at=None, whirled=False):
    """What he does with empty hands, with a gun in each. at: the second at which the blow opens his hands: each gun falls to its own side."""
    def made(c):
        m = make(c)
        if at is None: w = 2 * np.pi * m.t / m.seconds; much = .55 * ('way' in m.about); [m.hold(f'hand_{k}', Loose('chest', AWAY.at * V(1, e, 1) + rows(-e * much * np.cos(w - .15), e * .25 * much, .3 * much * np.cos(2 * w)))) for k, e in SIDES.items()]          # he keeps them away from his coat
        open_ = soft((m.t - (99 if at is None else at)) / .3)
        for k, v in dict(fist_l=.95, fist_r=.95, index_l=.75, index_r=.75).items(): m.set(k, v - (v - .35) * open_)
        m.set('other.size', 1.); [m.hold(b, h) for b, h in GUNS.items()]; m.solve()
        for b, h, e in (('weapon', 'hand_r', -1), ('other', 'hand_l', 1)):
            P, R = GUNS[b].world(m.W, m.n)
            if at is not None: i = int(round(at * RATE)); yaw = np.degrees(np.arctan2(R[i][1, 0], R[i][0, 0])); P, R = falls(m.t, at, P, R, GUN, turn(yaw + 40 * e) @ turn(0, 0, 88), (0, 1.5 * e, 0), (.1, 1.1), keeps=.15, to=P[i][:2] + 1.5 * unit((P[i] - m.W['hips'][0][i]) * V(1, 1, 0))[:2] if whirled else m.W[h][0][-1][:2] * .75 + P[i][:2] * .25, springs=.12); m.about['gone'] = at
            m.W[b] = P, R
        return hang_on(m, 'load', 'muzzle', *STRAPS).place_bones()
    return made

def brought_in(sets):
    """What the game asks of them: the partisans stand, and everybody can walk, run and fall."""
    some = lambda fs, *names: {n: fs[n] for n in names}; falls_ = ('die_back', 'die_front', 'die_spin'); rifle = sets['rifle']; as_rifle = lambda *names: {n: lambda _, f=rifle[n]: f('rifle') for n in names}          # no one sees in these how he stands
    guard = but(rifle, 'helmet', 'cheer', 'unpack', 'raise_flag', 'pack', 'ready_b', 'strike_b', 'slide_down', 'give_up', 'die_poison', 'shift_weight', 'load', 'limp', 'wounded', 'die_back_2', 'die_back_3', 'crash_2', 'crash_3'); guard |= as_rifle('walk', 'run', 'aim', 'fire', 'hurt_aim', 'take_aim', 'flail', 'crash', 'free_fall', 'chute_opens', 'hang')
    return {'guns': {n: with_guns(f, .067 if n.startswith('die_') else None, n == 'die_spin') for n, f in some(sets['bare'], 'stand', 'look_about', 'walk', 'run', *falls_).items()},
            'hip_held': some(rifle, 'stand', *falls_) | as_rifle('walk', 'run') | dict(look_about=look_behind), 'level': some(rifle, 'stand', *falls_) | as_rifle('walk', 'run') | dict(look_about=watch), 'sentry': guard | dict(look_about=scan)}
