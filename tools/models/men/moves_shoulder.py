# moves_shoulder.py: the Ranger at rest lays his rifle on his right shoulder: one hand ahead round its hand guard, stock and sight behind him across his back, the left arm hangs. So one sees from behind, too, that he has one.
# It is a way to carry of its own, `shoulder`, since the rebel, who else has all movements of `rifle`, waits with his low before him. What is not said here is that of `rifle`, and lies in the file once.
# moves.py brings it in with one line behind `rifle_night` and `rifle_pitch`, which it takes over: SETS = __import__('moves_shoulder').mended(SETS)
from moves import *

READY = CARRY['rifle']
def lies_on(bone, place, point, x, z):
    """The weapon so that its own `point` lies at `place` on a bone, its mouth along x and its upper side as near to z as can be."""
    x = unit(V(*x)); z = unit(V(*z) - x * (V(*z) @ x)); R = np.stack([x, np.cross(z, x), z], -1); return Hold(bone, V(*place) - R @ V(*point), x, z), R
ON_SHOULDER, R_ = lies_on('chest', (.02, -1.38, 2.24), (1.9, .27, .5), (.91, -.41, -.06), (.41, .90, .12))          # flat on its left side, the magazine away from his neck
FORE = Hold('weapon', (4.05, -.02, .50), R_.T @ V(.05, .50, .86), (-1, 0, 0))                                          # the right hand round the hand guard from outside, its thumb towards him
ALONG = Loose('weapon', (2.0, -.75, .10))                                                                             # and on its way between the grip and there it lets go
CARRY['shoulder'] = {**READY, 'weapon': ON_SHOULDER, 'right': FORE, 'aim_right': READY['right'], 'left': Loose('chest', (.50, 2.28, -2.45)),
    'base': {**READY['base'], 'hips.place': (-.04, .14, 7.38), 'hips.turn': (-5, 0, -2), 'back.turn': (1, 3, 2), 'look.turn': (5, 2, 0), 'elbow_r': (.45, -.75, -.55), 'elbow_r.own': .3, 'elbow_l': (-.75, .35, -.5), 'fist_l': .4, 'index_l': .35}}
AT_REST = CARRY['shoulder']; OFF, ONTO, ASIDE = (.5, -.35, .25), (.35, -.55, .45), (1.1, .9, .2)                                            # so far round his shoulder the rifle goes on its way off it and onto it, and the left hand round his chest
like_this = {n for n, v in STAND.items() if n in AT_REST['base'] or n in READY['base']}
def other(n, a, b): get = lambda c: np.asarray(c['base'].get(n, STAND[n]), float); return get(b) - get(a)
def set_right(seconds=.9):
    """Out of walking or running to rest: he comes up, sets one foot beside the other, his right hand goes ahead along the rifle, and he throws it onto his shoulder."""
    low = {**READY['base'], 'hips.place': (.2, .05, 7.15), 'hips.turn': (-6, 7, 0), 'back.turn': (4, 12, 0)}; (lx, ly, la), (rx, ry, ra) = AT_REST['feet']
    m = Move(seconds, False, low, READY['lie'], carry='shoulder').feet(((lx, ly, la),), ((-1.1, -.9, -14), (.02, .3, rx, ry, ra, .5)), dict(l=[(0, -12), (.1, 0)], r=[(0, 20), (.06, 0)])); q = soft(m.t / .62)
    for n in like_this: m.add(n, (np.asarray(AT_REST['base'].get(n, STAND[n]), float) - np.asarray(low.get(n, STAND[n]), float)) * (q if np.ndim(STAND[n]) == 0 else q[:, None]))
    throws = np.exp(-((m.t - .34) / .12) ** 2); m.add('hips.place', rows(0, 0, -.16 * throws)).add('back.turn', rows(0, 6 * throws, 0)).add('shoulder_r', rows(10 * np.exp(-((m.t - .6) / .1) ** 2), 0))
    return m.hold('weapon', READY['run'], (.18, .66, ON_SHOULDER, ONTO)).hold('hand_r', READY['right'], (.30, .44, ALONG), (.44, .64, FORE)).hold('hand_l', READY['left'], (.24, .64, AT_REST['left'], ASIDE))
def without_its_beginning(go, first):
    """Walking or running with the rifle in both hands, the round without so much of its first part."""
    def made(_):
        whole = go('rifle'); n = int(round(first * (whole.n - 1))); m = Move((whole.n - 1 - n) / RATE, False, whole.base, whole.lie, carry='rifle'); m.ch = {k: v[n:].copy() for k, v in whole.ch.items()}; h = whole.holds['weapon'][0]
        m.about |= {'way': whole.about['way'] * (1 - n / (whole.n - 1)), 'steps': [m.seconds, whole.about['steps'][1] - n / RATE]}; return hands_on(m.hold('weapon', Hold(h.space, h.at[n:], h.x[n:], h.z[n:])), READY)
    return made
def with_tubes(m, a, more=lambda y: y):
    """The night vision is as far down on his helmet as in the movement `a` out of which m is made."""
    if not hasattr(a, 'W'): return m
    (p, R), (q, Q) = a.W['nv'], a.W['hat']; at, T = more(mul(back(Q), p - q)), more(back(Q) @ R); m.solve(); q, Q = m.W['hat']; m.W['nv'] = (q + mul(Q, at), Q @ T); return m.place_bones()
def comes_off(f, until):
    """Who sets off takes the rifle down off his shoulder meanwhile, by the second `until`. What his left hand has to do on its way to it, it does."""
    def made(_):
        a = f('rifle'); m = Move(a.seconds, False, a.base, a.lie, **{**a.about, 'carry': 'shoulder'}); m.ch = {n: v.copy() for n, v in a.ch.items()}; m.holds = dict(a.holds); q = soft(m.t / until)[:, None]; m.set('elbow_r', V(*AT_REST['base']['elbow_r']) * (1 - q) + m.of('elbow_r') * q)
        (gun, _), (right, _), (left, then) = (a.holds[n] for n in ('weapon', 'hand_r', 'hand_l')); m.hold('weapon', ON_SHOULDER, (.0, until, gun, OFF)).hold('hand_r', FORE, (.35 * until, until, right)).hold('hand_l', AT_REST['left'], *(then or ((.02, .7 * until, left, ASIDE),)))
        return with_tubes(m, a)
    return made
def out_of_it(f, before=.5, after=.7):
    """A movement of `rifle` that begins or ends with the rifle in both hands, and before it, or behind it, the way down from his shoulder or up onto it."""
    def made(_):
        a = f('rifle'); p, q = (int(round(s * RATE)) for s in (before, after)); more = lambda y: np.concatenate([np.repeat(y[:1], p, 0), y, np.repeat(y[-1:], q, 0)]); m = Move((a.n - 1 + p + q) / RATE, False, a.base, a.lie, **a.about); T = m.seconds; m.about['carry'] = 'shoulder'
        longer = lambda v: more(v) if np.ndim(v) == 2 and len(v) == a.n else v; put = lambda h: type(h)(h.space, longer(h.at), *(() if isinstance(h, Loose) else (longer(h.x), longer(h.z)))); m.ch = {n: more(v) for n, v in a.ch.items()}
        w = (1 - soft(m.t / before) if p else 0 * m.t) + (soft((m.t - T + after) / (after * .9)) if q else 0 * m.t)
        for n in like_this: m.add(n, other(n, READY, AT_REST) * (w if np.ndim(STAND[n]) == 0 else w[:, None]))
        for n, (first, then) in a.holds.items():
            then = [(s + before * (p > 0), e + before * (p > 0), put(h), *way) for s, e, h, *way in then]; first = put(first)
            if n in ('weapon', 'hand_r', 'hand_l'):
                rest = dict(weapon=ON_SHOULDER, hand_r=FORE, hand_l=AT_REST['left'])[n]
                if p: s, e, *way = dict(weapon=(.02, .92, OFF), hand_r=(.4, .96), hand_l=(.05, .7, ASIDE))[n]; then.insert(0, (s * before, e * before, first, *way)); first = rest
                if q and n == 'hand_r': then.append((T - after * .68, T - after * .48, ALONG))
                if q: s, e, *way = dict(weapon=(.05, .74, ONTO), hand_r=(.52, .78), hand_l=(.14, .66, ASIDE))[n]; then.append((T - after + s * after, T - after + e * after, rest, *way))
            m.holds[n] = (first, tuple(then))
        return with_tubes(m, a, more)
    return made
def mended(sets):
    """`shoulder`, and what the Ranger has of night vision (`rifle_night`) and of a pitcher (`rifle_pitch`): nobody else has these, so they begin and end on his shoulder."""
    his = sets['rifle']; night = sets.pop('rifle_night'); pitch = sets.pop('rifle_pitch'); so = lambda f, **k: lambda _: f('shoulder', **k); load = out_of_it(his['load'])
    return sets | {'shoulder': his | {n: so(f) for n, f in dict(stand=stand, look_about=look_about, shift_weight=shift_weight, helmet=helmet, hurt=hurt, wounded=wounded).items()} | {'raise': so(into_aim), 'lower': so(into_aim, seconds=.8, back_=True)}
        | dict(halt=lambda _: set_right(), set_off=comes_off(without_its_beginning(walk, .21), .55), dash_off=comes_off(without_its_beginning(run, .1), .42), load=load, touch_down=out_of_it(his['touch_down'], 0), strike_b=out_of_it(his['strike_b'], 0)),
        'shoulder_night': night | {'raise': out_of_it(night['raise'], .35, 0), 'lower': out_of_it(night['lower'], 0), 'halt': out_of_it(night['halt'], 0), 'look_about': out_of_it(night['look_about']), 'load': load, 'strike_b': out_of_it(night['strike_b'], 0)} | {n: comes_off(night[n], s) for n, s in dict(dash_off=.42, dash_off_2=.46, dash_off_3=.5, set_off=.55).items()},
        'shoulder_pitch': pitch | dict(strike_b=out_of_it(pitch['strike_b'], 0))}
