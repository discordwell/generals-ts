# moves_folk.py: what ordinary people do, who are no soldiers: they stand about and talk, stroll, flee with their arms over their heads, and fall as somebody does who was never taught to. moves.py brings in with one line behind SETS all who are not in an army:
#   SETS = __import__('moves_folk').mended(SETS)
#   folk       empty hands: the men and women of the maps. `skirt` and `handbag` (moves_women.py) do the same with cloth between the legs, or a bag on a strap
#   yoke, hoe, sower, basket (moves_people.py), angry, angry_throw (moves_mob.py), guns, hip_held, level, sentry (moves_stances.py), burning, gas (moves_dying.py)
# All that somebody does while he waits begins and ends in one and the same pose, so that each may follow each: `stand`, `stand_2` and `stand_3` take turns, and so do the two ways to flee (rust/draw/src/men_play.rs).
from moves import *

def hang_on(m, *bones):
    """These bones, and all that hangs on them, lie at rest on what they hang on: nothing is written of them. What the movement itself holds somewhere stays there."""
    K = SKELETON; todo = set(bones)
    for b in K.order:
        if b not in todo and K.parent[b] not in todo or b in m.holds and b not in bones: continue
        todo.add(b); p, R = m.W[K.parent[b]]; r = R @ back(K.turn[K.parent[b]]); m.W[b] = p + mul(r, K.way(K.parent[b], b)), r @ K.turn[b]
    return m

STRAPS = 'strap', 'strap2', 'strap3', 'spin'          # of other men's weapons
# ---------------------------------------------------------------- how somebody stands who waits for nothing: his weight on one leg, his arms hang
ARM = Loose('chest', (.35, 2.50, -2.60)); mirrored = lambda h: Loose(h.space, h.at * V(1, -1, 1))
CARRY['folk'] = {**CARRY['bare'], 'base': {**EMPTY_EASE, 'hips.place': (-.02, .20, 7.56), 'hips.turn': (-3, 0, -2), 'back.turn': (1, 3, 2), 'look.turn': (3, 2, 0), 'elbow_l': (-.75, .35, -.5), 'elbow_r': (-.75, -.35, -.5)}, 'feet': ((.25, .85, 15), (-.10, -.85, -17)), 'left': ARM, 'right': mirrored(ARM)}
C = CARRY['folk']
def waits(seconds):
    m = begin(seconds, 'folk', True); m.feet((C['feet'][0],), (C['feet'][1],)); return breathe(m, sway=.8).hold('hand_l', C['left']).hold('hand_r', C['right'])
def keys(m, **ch):
    """Adds to several channels at once: name with _ for the dot = ((second, value), ...); they begin and end at nothing."""
    o = V(0, 0, 0)
    for n, k in ch.items(): a, b = n.rsplit('_', 1); m.add(f'{a}.{b}', row(m, (0, o), *k, (m.seconds, o)))
    return m
def fingers(m, side, *k):
    """How far a hand is closed: (second, fist, index finger)."""
    for n, i in (('fist', 1), ('index', 2)): m.key(f'{n}_{side}', (0, None), *[(q[0], q[i]) for q in k], (m.seconds, None))
    return m

def waits_about(seconds=8., hand='r'):
    """From one foot to the other; then a hand goes up before the sun and he looks at the sky."""
    e, own = SIDES[hand], C['left' if hand == 'l' else 'right']
    m = waits(seconds); (lx, ly, la), (rx, ry, ra) = C['feet']
    keys(m, hips_place=((.5, (0, 0, 0)), (1.2, (0, -.48, -.03)), (2.6, (.02, -.46, -.03)), (3.3, (0, -.1, 0)), (6.0, (-.06, 0, -.02)), (6.5, (0, .1, 0))), hips_turn=((.5, (0, 0, 0)), (1.3, (5, 0, 5)), (2.6, (5, 0, 5)), (3.4, (0, -2, 0)), (5.9, (0, -3, 0))), back_turn=((.5, (0, 0, 0)), (1.3, (-5, 1, -5)), (2.6, (-4, 1, -5)), (3.6, (7, -8, 0)), (5.6, (-4, -9, 0)), (6.5, (0, 0, 0))),
         look_turn=((.4, (0, 0, 0)), (1.1, (-26, 2, 2)), (2.3, (-30, 3, 2)), (3.5, (22, -24, -4)), (4.3, (24, -28, -4)), (5.3, (-16, -27, 2)), (5.8, (-16, -24, 2)), (6.6, (0, 2, 0))))
    m.feet(((lx, ly, la), (1.25, 1.65, .75, ly + .15, 26, .3), (6.35, 6.8, lx, ly, la, .3)), None); m.hold(f'hand_{hand}', own, (2.9, 3.6, Hold('head', (1.42, .62 * e, 1.40), (.10, -.97 * e, .16), (-.95, -.1 * e, .25)), (.5, .5 * e, 0)), (5.75, 6.7, own, (.5, .4 * e, 0)))
    return fingers(m, hand, (2.9, .4, .35), (3.5, .12, .08), (5.8, .12, .08), (6.6, .4, .35))
FOLDED = dict(l=Hold('chest', (2.06, -1.48, .88), (-.30, -.95, .10), (.08, .1, 1)), r=Hold('chest', (1.36, 1.60, -.02), (-.22, .95, -.12), (.1, .1, 1)))
def folds_his_arms(seconds=9.):
    """He folds his arms, looks on, nods, and taps with his foot."""
    m = waits(seconds); t = m.t; tap = sum(np.exp(-((t - a) / .10) ** 2) for a in (4.35, 4.75, 5.15, 5.55)); nod = sum(np.exp(-((t - a) / .12) ** 2) for a in (2.55, 2.95))
    keys(m, hips_place=((.5, (0, 0, 0)), (1.3, (-.10, -.05, .02)), (3.4, (-.08, .14, -.02)), (6.0, (-.08, .14, -.02)), (7.4, (0, 0, 0))), hips_turn=((.5, (0, 0, 0)), (1.3, (2, -4, 0)), (7.3, (2, -4, 0))), back_turn=((.5, (0, 0, 0)), (1.2, (0, -3, 0)), (3.2, (8, -3, -2)), (5.9, (-6, -3, 2)), (7.5, (0, 0, 0))), look_turn=((.6, (0, 0, 0)), (1.6, (16, 3, 0)), (3.1, (18, 2, 0)), (3.9, (-20, 6, 3)), (5.6, (-24, 7, 3)), (6.6, (28, -1, -2)), (7.3, (26, 0, -2))))
    m.add('look.turn', 9 * nod, 1); P, R, toe = foot_on_ground('r', (*C['feet'][1][:2], 0), C['feet'][1][2], -17 * tap); m.ch['foot_r.place'], m.ch['foot_r.turn'] = P, R
    m.key('elbow_l', (0, None), (.5, None), (1.2, (.1, .8, -.5)), (7.6, (.1, .8, -.5)), (8.4, None), (seconds, None)).key('elbow_r', (0, None), (.5, None), (1.2, (.1, -.8, -.5)), (7.6, (.1, -.8, -.5)), (8.4, None), (seconds, None))
    m.hold('hand_r', C['right'], (.45, 1.15, FOLDED['r'], (1.1, 0, .2)), (7.65, 8.5, C['right'], (.9, -.5, 0))).hold('hand_l', C['left'], (.6, 1.35, FOLDED['l'], (1.3, 0, .2)), (7.45, 8.3, C['left'], (1.2, .4, 0)))
    for s in 'lr': fingers(m, s, (.6, .4, .35), (1.2, .28, .22), (7.5, .28, .22), (8.3, .4, .35))
    return m
def talks(seconds=8.4):
    """He tells somebody something, and his hands tell it with him: they weigh it, open, point over there, and he shrugs."""
    m = waits(seconds); t = m.t; L = lambda *q: Loose('chest', curve([(a, V(*p)) for a, p in q], t)); l, r = C['left'].at, C['right'].at; shrug = np.exp(-((t - 6.35) / .32) ** 2)
    keys(m, hips_place=((.6, (.05, -.10, 0)), (2.2, (.05, -.35, -.02)), (4.6, (.08, -.40, -.02)), (6.3, (-.05, -.05, -.06)), (7.6, (0, 0, 0))), hips_turn=((.6, (4, 2, 0)), (2.2, (8, 2, 3)), (4.2, (-10, 1, 3)), (5.2, (-10, 1, 3)), (6.3, (2, 0, 0))),
         back_turn=((.4, (3, 2, 0)), (.9, (6, 7, 0)), (1.35, (4, 3, 0)), (1.8, (-4, 8, 0)), (2.3, (-4, 3, 0)), (3.0, (8, 5, 2)), (3.9, (-16, 1, 0)), (5.0, (-17, 2, 0)), (6.3, (2, -5, 0)), (7.3, (0, 0, 0))), look_turn=((.5, (14, 2, 0)), (.9, (14, 9, 4)), (1.35, (12, 1, 2)), (1.8, (10, 8, -4)), (2.3, (12, 1, -2)), (3.2, (20, 2, 0)), (4.0, (-44, -3, 0)), (4.9, (-40, 0, 0)), (5.4, (18, 1, 0)), (6.35, (16, 5, 13)), (7.3, (6, 1, 0))))
    (lx, ly, la), (rx, ry, ra) = C['feet']; near = curve([(0, 0), (.35, 0), (1.1, 1), (4.9, 1), (5.9, 0), (seconds, 0)], t)[:, 0]; m.add('hips.place', rows(1.25 * near, 0, -.04 * near)); m.feet(((lx, ly, la), (.35, .75, lx + 1.7, ly, 6, .45), (5.4, 5.8, lx, ly, la, .45)), ((rx, ry, ra), (.8, 1.15, rx + 1.1, ry, ra, .4), (4.95, 5.3, rx, ry, ra, .4)))
    m.add('shoulder_l', rows(20 * shrug, 6 * shrug)).add('shoulder_r', rows(20 * shrug, 6 * shrug)); m.set('elbow_l.own', .4).set('elbow_r.own', .4)
    m.hold('hand_l', L((0, l), (.25, l), (.75, (2.7, 1.7, -.5)), (1.05, (2.9, 2.4, .35)), (1.4, (2.6, 1.5, -.5)), (1.8, (3.0, 2.7, .5)), (2.25, (2.6, 1.5, -.6)), (2.75, (2.9, 2.9, .5)), (3.3, (2.3, 1.7, -.9)), (5.2, (1.7, 2.1, -1.5)), (5.75, (2.3, 2.2, -.4)), (6.25, (1.9, 3.7, .35)), (6.6, (1.9, 3.7, .30)), (7.5, l), (seconds, l)))
    m.hold('hand_r', L((0, r), (.4, r), (.95, (2.9, -1.3, -.3)), (1.35, (3.0, -2.2, .4)), (1.8, (2.7, -1.3, -.5)), (2.3, (3.0, -2.5, .5)), (2.8, (2.6, -1.6, -.3)), (3.35, (2.2, -2.6, .6)), (3.85, (2.0, -4.6, 1.75)), (4.1, (1.9, -4.5, 1.6)), (4.35, (2.0, -4.7, 1.95)), (4.95, (2.0, -4.6, 1.75)), (5.7, (2.4, -2.1, -.4)), (6.25, (1.9, -3.7, .35)), (6.6, (1.9, -3.7, .30)), (7.6, r), (seconds, r)))
    fingers(m, 'l', (.3, .4, .35), (.8, .2, .12), (3.2, .25, .2), (6.2, .1, .05), (7.4, .4, .35)); return fingers(m, 'r', (.4, .4, .35), (.9, .2, .12), (3.3, .5, .2), (3.8, .85, .0), (5.0, .85, .0), (5.8, .2, .1), (7.5, .4, .35))
def looks_about(seconds=7.):
    """Something is behind him: he turns round to it on three steps, looks after it with his head stretched, and turns back again."""
    m = waits(seconds); feet = dict(zip('lr', C['feet'])); to = lambda k, yaw: (*(turn(yaw) @ V(*feet[k][:2], 0))[:2], feet[k][2] + yaw); t = m.t
    yaw = curve([(0, 0), (.45, 0), (1.6, 118), (3.6, 122), (4.75, 0), (seconds, 0)], t)[:, 0]; m.add('hips.turn', yaw, 0); m.set('hips.place', mul(turn(yaw), m.of('hips.place')))
    m.feet((feet['l'], (.45, .8, *to('l', 74), .5), (1.25, 1.6, *to('l', 120), .4), (4.05, 4.4, *to('l', 0), .5)), (feet['r'], (.85, 1.2, *to('r', 118), .5), (3.6, 4.0, *to('r', 50), .5), (4.45, 4.8, *to('r', 0), .5)))
    return keys(m, look_turn=((.15, (0, 0, 0)), (.75, (92, 1, -4)), (1.5, (150, 0, -3)), (2.3, (112, -4, 0)), (3.1, (146, -3, 2)), (3.7, (104, 0, 2)), (4.5, (-12, 1, 0)), (5.3, (-30, 2, 2)), (6.1, (-26, 2, 2))), back_turn=((.35, (0, 0, 0)), (1.0, (16, 0, 0)), (1.9, (6, -5, 2)), (3.3, (-4, -5, -2)), (4.1, (-15, 0, 0)), (4.9, (0, 0, 0))), hips_place=((1.5, (0, 0, 0)), (2.1, (0, 0, .05)), (3.3, (0, 0, .05)), (3.7, (0, 0, 0))))
def claps(seconds=3.6):
    """He cheers: claps his hands above his head, waves with both arms, and hops from foot to foot."""
    m = waits(seconds); t = m.t; (lx, ly, la), (rx, ry, ra) = C['feet']; u = curve([(0, 0), (.1, 0), (.5, 1), (2.9, 1), (3.5, 0), (seconds, 0)], t)[:, 0]; c = curve([(0, .4), (.5, .4), (.66, 0), (.82, .45), (.98, 0), (1.14, .45), (1.3, 0), (1.55, 1.2), (1.85, .9), (2.1, 1.3), (2.35, .8), (2.6, 1.25), (2.9, .9), (seconds, .4)], t)[:, 0]; w = np.sin(2 * np.pi * (t - 1.55) / .5) * soft((t - 1.4) / .2) * (1 - soft((t - 2.7) / .3))
    at = lambda e: Loose('chest', rows(1.1 - .3 * u + .5 * w, e * (.35 + 2.1 * c), .6 + 5.0 * u - .5 * c)); hop = lambda a: np.exp(-((t - a) / .13) ** 2)
    m.add('hips.place', rows(.1 * u, .25 * (hop(.75) + hop(2.0) - hop(1.35) - hop(2.6)), .32 * sum(hop(a) for a in (.75, 1.35, 2.0, 2.6)) - .1 * u)).add('back.turn', rows(7 * w, -9 * u, 5 * w)).add('look.turn', rows(8 * w, -14 * u, 3 * w)).add('shoulder_l', rows(12 * u, 0)).add('shoulder_r', rows(12 * u, 0))
    m.feet(((lx, ly, la), (1.15, 1.45, lx, ly, la, .9), (2.4, 2.7, lx, ly, la, .9)), ((rx, ry, ra), (.55, .9, rx, ry, ra, .9), (1.8, 2.15, rx, ry, ra, .9))); m.hold('hand_l', C['left'], (.05, .45, at(1)), (2.95, 3.5, C['left'], (.4, .5, 0))).hold('hand_r', C['right'], (.05, .45, at(-1)), (2.95, 3.5, C['right'], (.4, -.5, 0)))
    for s in 'lr': fingers(m, s, (.1, .4, .35), (.45, .1, .06), (2.9, .1, .06), (3.4, .4, .35))
    return m

# ---------------------------------------------------------------- going and fleeing
def strolls(seconds=1.1333, stride=10.2):
    """He goes somewhere and has time: upright, on his whole sole, the arms hang and swing a little."""
    m, (w, c1, c2) = walking(seconds, stride, 3., land=2.45, heel=[(0, -15), (.13, 0), (.6, 1), (.82, 14), (1, 40)], swing=[(.25, -2.1, 1.15, 50), (.5, .0, .9, 12), (.8, 2.35, .6, -14)], bob=-.20, hips=dict(yaw=7, pitch=1, roll=5.5, sway=.30), back=dict(yaw=9, pitch=2, roll=4), high=7.44, wide=.62, toe_out=11)
    return m.set('fist_l', .42).set('index_l', .36).set('fist_r', .42).set('index_r', .36).set('elbow_l', (-.9, .3, -.5)).set('elbow_r', (-.9, -.3, -.5)).add('look.turn', rows(3 * np.sin(w), -1, 0)).hold('hand_l', hanging_arm(w, 1)).hold('hand_r', hanging_arm(w, -1))
def jogs(seconds=.6333, stride=12.8):
    """He is in a hurry and nothing more: upright, his arms bent, not very fast."""
    m, (w, c1, c2) = running(seconds, stride, 17., on=.35, land=1.75, high=7.52, bob=.36, heel=[(0, -8), (.15, 0), (.45, 4), (1, 58)], swing=[(.2, -3.0, 2.4, 72), (.45, -1.2, 2.8, 58), (.68, 1.3, 2.1, 14), (.88, 2.15, .9, -10)], hips=dict(yaw=10, pitch=7, roll=6, sway=.2), back=dict(yaw=19, pitch=9, roll=5))
    return m.set('fist_l', .5).set('index_l', .45).set('fist_r', .5).set('index_r', .45).set('elbow_l', (-.95, .3, -.3)).set('elbow_r', (-.95, -.3, -.3)).hold('hand_l', swinging(w, 1, 'run', .72)).hold('hand_r', swinging(w, -1, 'run', .72))
def hanging_arm(w, e, much=.66):
    a = .5 - .5 * np.cos(w + (0 if e > 0 else np.pi) - .25); a = .5 + (a - .5) * much; return Loose('chest', rows(-.95 + 2.6 * a, e * (2.62 - .42 * a), -2.72 + .6 * a ** 2 + .15 * (1 - a) ** 2))
def rounds(m, k):
    """The same round k times, so that the trunk may do something on it that takes longer than two steps."""
    M = Move((m.n - 1) * k / RATE, True, m.base, m.lie, carry='folk'); more = lambda y: np.concatenate([y[:-1]] * (k - 1) + [y]); M.ch = {n: more(y) for n, y in m.ch.items()}; M.about |= {'way': m.about['way'] * k, 'steps': [s + j * m.seconds for j in range(k) for s in m.about['steps']]}; return M
def flees(seconds=.6, stride=14.6, k=3):
    """He runs bent for his life: both arms over his head, and now and then he ducks still lower and stumbles on."""
    m = rounds(running(seconds, stride, 44., high=7.1, bob=.42, back=dict(yaw=13, pitch=24, roll=6), swing=[(.2, -3.6, 2.6, 80), (.45, -1.4, 3.1, 66), (.68, 1.6, 2.5, 14), (.88, 2.5, 1.0, -12)], land=1.75)[0], k); t = m.t; p = t / m.seconds; S = lambda n, a=0.: np.sin(2 * np.pi * (n * p + a)); duck = soft(.5 + .9 * S(1)); w = 2 * np.pi * k * p
    m.add('hips.place', rows(0, .22 * S(1, .2), -.38 * duck)).add('hips.turn', rows(6 * S(1, .1), 5 * duck, 3 * S(1, .3))).add('back.turn', rows(7 * S(1, .15), 11 * duck, 5 * S(1, .2))).add('look.turn', rows(24 * S(1, .62), 16 + 7 * duck, 9 * S(1, .4)))
    over = lambda e, a: Hold('head', rows(-.18 + .16 * S(k, a), e * (.66 + .10 * S(k, a)) - .08 * e, 2.02 + .10 * S(2 * k, a) - .12 * duck), (-.34, -.93 * e, -.10), (-.92, .30 * e, .25)); m.set('elbow_l', (.75, .75, -.1)).set('elbow_r', (.75, -.75, -.1)).set('elbow_l.own', .5).set('elbow_r.own', .5)
    return m.set('fist_l', .22).set('fist_r', .22).set('index_l', .16).set('index_r', .16).hold('hand_l', over(1, 0)).hold('hand_r', over(-1, .4))
GATHERS = Hold('hips', (1.22, 1.32, -1.05), (.25, -.35, -.9), (.95, .1, .2))          # a fist in the cloth before the left thigh
def hurries(seconds=.5, stride=11.6, k=4):
    """Short quick steps, upright: one hand gathers up robe or skirt, the other one is flung out before him, and he looks back at what is behind him."""
    m = rounds(running(seconds, stride, 15., on=.36, land=1.6, high=7.5, bob=.26, wide=.58, heel=[(0, -4), (.15, 0), (.5, 8), (1, 52)], swing=[(.2, -2.7, 1.9, 62), (.45, -1.1, 2.2, 50), (.68, 1.1, 1.7, 14), (.88, 1.95, .8, -8)], hips=dict(yaw=12, pitch=6, roll=6, sway=.16), back=dict(yaw=13, pitch=8, roll=4))[0], k); t = m.t; p = t / m.seconds; w = 2 * np.pi * k * p
    back_ = curve([(0, 0), (.30, 0), (.42, 1), (.70, 1), (.84, 0), (1, 0)], p)[:, 0]; m.add('look.turn', rows(-138 * back_, 2 + 4 * back_, 6 * back_)).add('back.turn', rows(-36 * back_, -5 * back_, 4 * back_)).add('hips.turn', rows(-10 * back_, 0, 0)).set('look.own', 1 - .12 * back_)
    lift = .22 * np.sin(2 * w); m.hold('hand_l', moved(GATHERS, rows(0 * w, 0 * w, .12 * np.sin(2 * w + .6)))).set('fist_l', .92).set('index_l', .9).set('elbow_l', (-.55, .9, -.2)).set('elbow_l.own', .3)
    return m.set('fist_r', .15).set('index_r', .1).set('elbow_r', (-.2, -.9, -.4)).hold('hand_r', Loose('chest', rows(3.0 - 2.1 * back_ + .45 * np.sin(w), -2.5 - 1.4 * back_ + .25 * np.cos(w), .9 + .5 * back_ + lift + .35 * np.cos(w + 1))))

# ---------------------------------------------------------------- falling: nobody has taught them how. They clutch where it hurts, their knees give way, and they go down where they stand
def sinks(m, start, seconds, **ankles):
    """From the second `start` on his legs bear him no more: ankles: {side: ((second, place in the space of his hips), ...)}."""
    R, P = turn(*m.of('hips.turn').T), m.of('hips.place'); q = soft((m.t - start) / seconds)
    for h, k in ankles.items(): n = f'foot_{h}.place'; y = m.of(n); m.ch[n] = y + (P + mul(R, curve(k, m.t)) - y) * q[:, None]; m.set(f'foot_{h}.limp', q)
    return m
def lies_at(m, when, bone, *places):
    """Where places of his body come to lie: on the ground below them as he lies at the second `when`."""
    m.solve(); p, R = (x[int(round(when * RATE))] for x in m.W[bone]); return [Loose('ground', np.r_[(p + R @ V(*q))[:2], .5]) for q in places]
def then(m, name, *steps):
    """What a hand or a thing holds on to after all that it holds on to already."""
    first, before = m.holds[name]; return m.hold(name, first, *before, *steps)
def clutches(m, *k):
    for s in 'lr': fingers(m, s, *k)
    return m
NO_PACK = Hold('chest', SKELETON.way('chest', 'pack'))
def falls_back(_, seconds=3.):
    """Hit from ahead: both hands go to his belly, he reels two steps back, goes to his knees, kneels there for a breath, and topples over to his right onto his back. His limbs fall apart, so that one sees from above that he is dead."""
    m = begin(seconds, 'folk'); k = m.key; t = m.t; L = lambda *a: Loose('chest', a); (lx, ly, la), (rx, ry, ra) = C['feet']; sob = knock(t, 1.14, 2.2, .5)
    k('hips.place', (0, None), (.05, (-.45, .1, 7.42)), (.28, (-1.6, .25, 7.05)), (.55, (-2.6, -.2, 6.9)), (.78, (-2.2, 0, 5.7)), (.98, (-1.5, 0, 3.95)), (1.1, (-1.45, 0, 4.15)), (1.4, (-1.5, -.4, 4.0)), (1.6, (-1.6, -1.6, 3.35)), (1.74, (-1.75, -2.9, 2.2)), (1.88, (-1.85, -3.6, 1.0)), (2.02, (-1.9, -3.7, 1.3)), (2.3, (-2.0, -3.8, .9)), (seconds, (-2.0, -3.8, .9)))
    k('hips.turn', (0, None), (.05, (8, -10, 0)), (.28, (14, -5, 3)), (.55, (-8, 6, -4)), (.78, (-3, 10, 0)), (.98, (0, 15, 2)), (1.12, (0, 5, 2)), (1.4, (4, 8, 12)), (1.6, (6, 4, 38)), (1.74, (9, -2, 64)), (1.88, (12, -18, 88)), (2.3, (16, -66, 92)), (seconds, (16, -68, 92)))
    k('back.turn', (0, None), (.05, (6, -12, 0)), (.16, (8, 16, 2)), (.5, (-6, 30, -4)), (.95, (0, 38, 2)), (1.15, (0, 26, 2)), (1.4, (4, 34, 10)), (1.8, (-4, 20, 8)), (1.96, (-4, 2, -6)), (2.35, (-10, -4, 0)), (seconds, (-10, -4, 0))); m.add('back.turn', 7 * sob, 1)
    k('look.own', (0, 1), (.1, .4), (.5, .2), (1.3, 0)); k('neck.turn', (0, (0, 0, 0)), (.08, (0, -22, 0)), (.3, (0, 12, 0)), (1.0, (0, 20, 4)), (1.25, (0, -18, 6)), (1.5, (4, 6, 8)), (1.95, (0, 4, -14)), (2.1, (-8, -8, -4)), (2.5, (-34, -4, 0)), (seconds, (-36, -2, 0)))
    m.feet(((lx, ly, la), (.3, .52, -3.5, 1.1, 20, .5), (.74, .92, -4.4, 1.0, 8, .12)), ((rx, ry, ra), (.03, .27, -3.0, -1.2, -24, .6), (.56, .78, -4.6, -1.0, -8, .3)), dict(l=[(0, 0), (.55, 4), (.95, 64)], r=[(0, 0), (.55, 8), (.95, 64)]))
    sinks(m, 1.66, .34, l=((1.66, (-2.4, 1.3, -3.6)), (1.9, (-.2, 1.5, -4.7)), (2.1, (1.4, 1.5, -5.0)), (2.5, (.3, 2.5, -5.4))), r=((1.66, (-2.7, -1.0, -3.6)), (1.95, (-1.7, -.9, -4.8)), (2.5, (.0, -2.0, -5.4)))); k('knee_l.out', (0, None), (1.9, 0), (2.5, 34)); k('knee_r.out', (0, None), (1.9, 0), (2.5, 22))
    belly = dict(l=L(1.75, .6, -1.15), r=L(1.8, -.5, -.85)); m.hold('hand_l', C['left'], (.02, .16, belly['l'], (.5, .2, .2))).hold('hand_r', C['right'], (.02, .18, belly['r'], (.5, -.2, .2))).hold('pack', NO_PACK, (-1, -.9, NO_PACK)).settle(); far, out = lies_at(m, 2.6, 'chest', (.3, -3.3, 2.9), (.3, 4.1, .3))
    then(m, 'hand_r', (1.5, 1.86, far, (.9, -.4, .3))); then(m, 'hand_l', (1.98, 2.55, out, (1.2, 0, 0))); return clutches(m, (.04, .3, .2), (.2, .6, .5), (1.5, .55, .45), (1.9, .25, .2), (2.4, .4, .3)).settle()
def falls_ahead(_, seconds=2.9):
    """Hit from behind: he throws up his arms, stumbles two steps ahead, falls on his knees and over his own hands onto his face."""
    m = begin(seconds, 'folk'); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = C['feet']
    k('hips.place', (0, None), (.05, (.5, .1, 7.46)), (.25, (1.9, .15, 7.15)), (.5, (3.7, -.1, 6.7)), (.72, (4.9, 0, 5.2)), (.88, (5.5, 0, 3.95)), (.99, (5.8, 0, 4.15)), (1.25, (6.9, .1, 2.5)), (1.42, (7.5, .15, .9)), (1.54, (7.7, .15, 1.2)), (1.75, (7.9, .2, .9)), (seconds, (7.9, .2, .9)))
    k('hips.turn', (0, None), (.05, (-4, 9, 0)), (.25, (-7, 3, 2)), (.5, (6, 20, -2)), (.72, (4, 25, 0)), (.88, (2, 20, 0)), (1., (2, 32, 0)), (1.25, (5, 66, 3)), (1.42, (8, 93, 5)), (1.54, (9, 85, 8)), (1.75, (10, 90, 7)), (seconds, (10, 90, 7)))
    k('back.turn', (0, None), (.05, (-4, -15, 0)), (.25, (-7, -22, -3)), (.5, (4, 8, 3)), (.72, (0, 4, 0)), (.9, (0, 18, 0)), (1.2, (2, 2, 0)), (1.42, (3, -14, 0)), (1.56, (3, 6, 0)), (1.75, (4, -2, 3)), (seconds, (4, -2, 3))); k('look.own', (0, 1), (.08, .4), (.5, .5), (.95, 0)); k('neck.turn', (0, (0, 0, 0)), (.07, (0, -26, 0)), (.3, (0, -14, 0)), (.9, (0, 8, 0)), (1.25, (6, -24, 0)), (1.45, (14, -10, 0)), (1.56, (24, 8, 0)), (1.85, (44, -4, 0)), (seconds, (45, -4, 0)))
    m.feet(((lx, ly, la), (.06, .3, 3.3, 1.0, 10, .5), (.62, .82, 2.5, 1.0, 6, .1)), ((rx, ry, ra), (.30, .52, 4.0, -1.1, -12, .5), (.66, .88, 2.7, -1.0, -8, .1)), dict(l=[(0, 0), (.3, 0), (.6, 34), (.86, 64)], r=[(0, 0), (.1, 10), (.3, 40), (.52, 0), (.66, 20), (.9, 64)]))
    sinks(m, 1.02, .3, l=((1., (-2.9, 1.0, -3.2)), (1.3, (-2.8, 1.1, -4.6)), (1.46, (-3.0, 1.2, -4.3)), (1.72, (-.2, 2.2, -5.6))), r=((1., (-2.9, -1.0, -3.2)), (1.34, (-2.6, -1.1, -4.9)), (1.5, (-3.5, -1.3, -3.9)), (1.82, (-.1, -2.0, -5.7)))); k('knee_l.out', (0, None), (1.3, 0), (1.8, 12)); k('knee_r.out', (0, None), (1.3, 0), (1.9, 30))
    m.hold('hand_l', C['left'], (.03, .22, L(.6, 3.2, 4.0)), (.28, .6, L(2.3, 3.0, 1.0)), (.9, 1.2, g(9.7, 2.1, .55)), (1.3, 1.5, g(12.9, 3.5, .5))).hold('hand_r', C['right'], (.02, .2, L(.2, -3.4, 3.5)), (.3, .62, L(2.5, -2.6, .6)), (.94, 1.24, g(9.9, -1.9, .55)), (1.34, 1.56, g(11.9, -4.1, .5))).hold('pack', NO_PACK, (-1, -.9, NO_PACK))
    return clutches(m, (.05, .2, .1), (1., .1, .1), (1.6, .3, .25)).settle()
def falls_aside(_, seconds=3.):
    """Hit in the side: he bends over it with both hands, turns away half round on short steps, goes down on one knee, and lets himself down on his side, one arm under his head."""
    m = begin(seconds, 'folk'); k = m.key; t = m.t; L = lambda *a: Loose('chest', a); (lx, ly, la), (rx, ry, ra) = C['feet']; yaw = -128.; way = turn(yaw); at = lambda x, y, z=0., o=(-.9, .2): V(*o, 0) + way @ V(x, y, z); xy = lambda x, y, more=0.: (*at(x, y)[:2], yaw + more); H = lambda x, y, z: tuple(at(x, y, z))
    k('hips.place', (0, None), (.05, (-.2, .15, 7.42)), (.28, (-.55, .25, 6.95)), (.6, (-.85, .2, 6.85)), (.9, H(.1, 0, 5.5)), (1.08, H(.2, 0, 4.1)), (1.2, H(.2, .05, 4.3)), (1.45, H(.15, .6, 3.9)), (1.78, H(.1, 2.3, 1.9)), (1.95, H(.05, 2.9, .9)), (2.06, H(.05, 2.95, 1.2)), (2.3, H(0, 3.0, .9)), (seconds, H(0, 3.0, .9)))
    k('hips.turn', (0, None), (.05, (-14, 2, 6)), (.28, (-52, 10, 8)), (.6, (-108, 10, 2)), (.9, (yaw, 12, 0)), (1.1, (yaw, 16, 0)), (1.45, (yaw, 12, -14)), (1.78, (yaw - 4, 8, -64)), (1.95, (yaw - 6, 4, -88)), (2.08, (yaw - 6, 4, -82)), (2.3, (yaw - 7, 8, -88)), (seconds, (yaw - 7, 8, -88)))
    k('back.turn', (0, None), (.05, (-8, 6, 16)), (.25, (-10, 30, 16)), (.7, (-4, 34, 10)), (1.1, (2, 40, 6)), (1.45, (6, 30, -4)), (1.8, (2, 26, 2)), (1.96, (0, 30, 10)), (2.4, (0, 36, 4)), (seconds, (0, 36, 4))); k('look.own', (0, 1), (.1, .5), (.5, .1), (1.3, 0)); k('neck.turn', (0, (0, 0, 0)), (.07, (-10, -16, 10)), (.35, (-6, 14, 6)), (1.0, (0, 10, 4)), (1.3, (0, -14, -4)), (1.8, (0, 8, 16)), (1.96, (0, 10, -4)), (2.4, (4, 20, -10)), (seconds, (4, 21, -10)))
    m.feet(((lx, ly, la), (.06, .28, *(V(-.9, .2, 0) + turn(-64) @ V(.2, 1.1, 0))[:2], -58, .4), (.52, .76, *xy(2.9, 1.35), .5)), ((rx, ry, ra), (.27, .52, *xy(-.3, -1.1, 6), .5), (.78, .98, *xy(-2.1, -.95, -4), .15)), dict(l=[(0, 0)], r=[(0, 0), (.76, 10), (1.05, 60), (1.5, 64)]))
    sinks(m, 1.42, .4, l=((1.4, (2.8, .9, -3.4)), (1.8, (2.5, .7, -4.0)), (2.3, (2.3, .8, -4.2))), r=((1.4, (-2.3, -.9, -3.4)), (1.85, (.6, -.8, -4.6)), (2.3, (.8, -.7, -5.2)))); k('knee_l.out', (0, None), (1.4, 4), (2., 0)); k('knee_r.out', (0, None), (1.4, 4), (2., 0))
    m.hold('hand_r', C['right'], (.02, .16, L(1.5, -1.55, -.95), (.3, -.2, 0)), (2.0, 2.4, L(2.2, -.9, -.4))).hold('hand_l', C['left'], (.03, .22, L(2.2, -.35, -.5), (.8, .2, .1)), (.58, .9, L(2.5, 2.5, 1.1), (.6, .3, .5)), (1.3, 1.6, Loose('ground', at(2.0, 3.1, .5))), (1.62, 1.95, L(2.4, 1.9, 3.0))).hold('pack', NO_PACK, (-1, -.9, NO_PACK))
    return clutches(m, (.05, .3, .2), (.2, .6, .5), (1.9, .5, .4), (2.4, .6, .5)).settle()

# ---------------------------------------------------------------- all of them
def empty_hands(make, skirted=False):
    """Who has nothing in his right hand has nothing beside it either: the bone goes along at rest, and no row is written for it."""
    def made(c):
        m = make(c); hasattr(m, 'W') or m.solve()
        if 'load' in m.holds: hang_on(m, *STRAPS)          # the handbag's strap hangs on that bone
        if not skirted: m.holds.pop('pack', None); hang_on(m, 'pack')
        return hang_on(m, 'weapon').place_bones()
    return made
def mended(sets):
    """All the ways to carry, and with them those who are in no army. They have what the game asks of them, and no parachute."""
    import moves_dying, moves_mob, moves_people, moves_stances, moves_women
    as_folk = lambda f: lambda _: f('folk')
    flies = dict(blown_up=blown_up, flail=flail, crash=crash); falls_ = dict(die_back=falls_back, die_front=falls_ahead, die_spin=falls_aside)
    folk = dict(stand=lambda _: waits_about(), stand_2=lambda _: folds_his_arms(), stand_3=lambda _: talks(), look_about=lambda _: looks_about(), cheer=as_folk(cheer), cheer_2=lambda _: claps(), walk=lambda _: strolls(), run=lambda _: jogs(), panic=lambda _: flees(), panic_2=lambda _: hurries()) | falls_ | {n: as_folk(f) for n, f in flies.items()}
    dressed = {n: f for n, f in folk.items() if n != 'cheer_2'} | dict(cheer=folk['cheer_2'])          # nobody leaps in a long skirt
    ways = {'folk': folk, 'skirt': moves_women.with_skirt(dressed), 'handbag': moves_women.with_bag(dressed | dict(stand=lambda _: waits_about(hand='l')))}          # her right hand is at the strap
    ways = {c: {n: empty_hands(f, c == 'skirt') for n, f in fs.items()} for c, fs in ways.items()}
    P = moves_people; people = {c: dict(fs) for c, fs in P.SETS_OF_PEOPLE.items()}; people['basket']['cheer'] = lambda _: P.waits(cheer('basket').hold('hand_l', P.AT_STRAP).set('fist_l', .8).set('index_l', .8), P.at_his_hip('basket'))          # one hand stays at the strap
    sets = moves_dying.mended(sets); return sets | ways | moves_stances.brought_in(sets) | people | moves_mob.brought_in(sets['bare'], dict(die_back=die_back, die_front=die_front, die_spin=die_spin) | flies)
