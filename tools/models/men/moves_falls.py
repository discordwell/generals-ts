# moves_falls.py: how a soldier falls who is shot. moves.py brings these in where its own begin to ask for them, and everybody has them who has no death of his own (folk: moves_folk.py, fire and poison: moves_dying.py).
#   die_front: hit in the breast, it throws his chest back and his knees give; doubled up he stumbles two steps ahead, goes on his knees, sways there, and falls on his face.          die_spin: hit in the shoulder, it whirls him round, he stumbles, goes on his knees and falls on his face, his head to where the shot went.
#   die_back: he runs backwards after his own weight, rows with his arms, and falls flat on his back.          die_back_2: his knees fold, he sits down hard, holds himself up on one arm, and his trunk goes over.          die_back_3: he bends over the wound, goes down on one knee, and tips over backwards to his left.
# A man has weight, and the blow comes at once: in the first tenth of a second his chest is thrown back and his knees are gone, whoever he is. What comes after he does himself as long as he can. First the knees, then the trunk, then the head; what he carries slips out of his hands a little later than the blow and falls by its own weight.
# So that they can be told from far above, each of them lies another way at the end: on his face with the head ahead or back, on his back straight or aslant, a knee bent or not, an arm up or along his side.
from moves import *

# How long he keeps himself up: so many times the seconds of the telling between its blow and the giving way of his knees, and again on his knees. Nobody falls slower for it. Who has a light thing in his hands is down sooner than who has to let go of a launcher.
# Three paces and no more: what several ways to carry have in common stands in the file once.
QUICK, USUAL, LONG_ = .5, 1.05, 1.65
HOLDS_OUT = {**dict.fromkeys(('bayonet', 'hip', 'worker', 'stinger', 'sniper'), QUICK), **dict.fromkeys(('tube', 'rpg', 'long', 'case', 'police'), LONG_)}
def opens_at(carry, late):
    """When what he carries slips out of his hands: at once what lies there loosely, soon what stands out so far that he cannot bend over the wound with it."""
    kind = carry.split('_')[0]; return .10 if kind in ('yoke', 'hoe', 'sower', 'basket') else .28 if kind in BIG or kind == 'case' else late
def telling(carry, seconds, *waits, least=0.):
    """A fall, and its clock: the second at which something happens that is told at another. waits: (from, until), the times in which he keeps himself up; they take at least `least` times as long as they are told."""
    much = max(HOLDS_OUT.get(carry.split('_')[0], USUAL), least); a = np.array(sorted({0., 9., *(x for w in waits for x in w)})); slow = [much if any(p <= x < q for p, q in waits) else 1. for x in a[:-1]]; b = np.r_[0, np.cumsum(np.diff(a) * slow)]; T = lambda x: float(np.interp(x, a, b)); m = begin(T(seconds), carry); m.about['told'] = T
    def k(name, *keys): m.key(name, *((T(x), v) for x, v in keys))
    return m, T, k
def steps(m, T, left=(), right=(), rolls=None):
    """His feet, by the same clock: from where he stands."""
    at = CARRY[m.about['carry']]['feet']; return m.feet((at[0], *((T(a), T(b), *x) for a, b, *x in left)), (at[1], *((T(a), T(b), *x) for a, b, *x in right)), {h: [(T(a), b) for a, b in r] for h, r in (rolls or {}).items()})
def hands(m, T, left, right):
    """Where his hands go: each (from, until, place in the space of his chest). Who has a charge before his chest has them before that."""
    before = V(1.0, 0, 0) if m.about['carry'] == 'bomber' else V(0, 0, 0); L = lambda way: tuple((T(a), T(b), Loose('chest', p + before * (p[0] > 1))) for a, b, p in way); return held_still(m, left=L(left), right=L(right))
def sinks(m, start, seconds, **ankles):
    """From the second `start` on his legs bear him no more: ankles: {side: ((second, place in the space of his hips), ...)}."""
    R, P = turn(*m.of('hips.turn').T), m.of('hips.place'); q = soft((m.t - start) / seconds)
    for h, k in ankles.items(): n = f'foot_{h}.place'; y = m.of(n); m.ch[n] = y + (P + mul(R, curve(k, m.t)) - y) * q[:, None]; m.set(f'foot_{h}.limp', q)
    return m
def gives_way(m, T, start, seconds, **ankles): return sinks(m, T(start), seconds, **{h: tuple((T(a), p) for a, p in k) for h, k in ankles.items()})
def opens(m, T, go):
    """His left hand opens with the blow and closes over the wound, his right one opens when it lets go."""
    for h in ('fist', 'index'): m.key(h + '_l', (0, None), (.05, None), (.18, .15), (T(.4), .5), (T(1.3), .45), (T(1.7), .1), (T(2.1), .3)).key(h + '_r', (0, None), (T(go) - .03, None), (T(go) + .10, .2), (T(1.5), .15), (T(2.1), .35))
    return m
def along(yaw, fall, round_, tilt=0.):
    """A body by how far it has fallen ahead (0 upright, 90 flat), and then turned round its own length (0 on his face, 90 on his right side, 180 on his back): as numbers for `hips.turn`. tilt: leaned to the side."""
    R = turn(yaw, fall, tilt) @ about((0, 0, 1), round_); return R, np.degrees(np.stack([np.arctan2(R[:, 1, 0], R[:, 0, 0]), np.arcsin(np.clip(-R[:, 2, 0], -1, 1)), np.arctan2(R[:, 2, 1], R[:, 2, 2])], -1))
def out_of(m, q, until=.16):
    """Turns of the hips, out of how he stood."""
    at = np.broadcast_to(turn(*np.asarray(m.base['hips.turn'], float)), (m.n, 3, 3)); R = part_way(at, turn(*q.T), soft(m.t / until)); return m.set('hips.turn', np.degrees(np.stack([np.unwrap(np.arctan2(R[:, 1, 0], R[:, 0, 0])), np.arcsin(np.clip(-R[:, 2, 0], -1, 1)), np.arctan2(R[:, 2, 1], R[:, 2, 2])], -1)))
def slips_out(m, T, go, to, yaw):
    """What he carries slips out of his hands at the time `go`, falls by its own weight, strikes the ground, rocks and lies there: its middle at the place `to`, along `yaw` or the other way round, whichever is nearer."""
    at = round(T(go) * RATE) / RATE; m.about['lets_go'] = at; kind = m.about['carry']; c = CARRY[kind]
    if not c['weapon']: return m.settle()
    roll, high = c['rest']; m.solve(); i = int(round(at * RATE)); P, R = (x[i] for x in m.W['weapon']); middle = V(sum(m.lie['ends'][:2]) / 2, 0, 0); to = V(*to) - V(0, 2.4) * (m.lie['box'][0] > 0); c0 = P + R @ middle; up_ = 0. if kind.split('_')[0] in BIG else 5.; end = (up_ + np.sqrt(up_ ** 2 + 2 * G * max(c0[2] - high, .01))) / G
    if kind.split('_')[0] == 'pistol': hand, hips = (m.W[b][0][-1, :2] for b in ('hand_r', 'hips')); to = hand + 2.2 * unit(hand - hips)          # so light a thing drops beside his hand
    s = np.maximum(m.t - at, 0); air = np.minimum(s, end); on = s - air; way = (air + .22 * (1 - np.exp(-on / .22))) / (end + .22); bounce = G * .035 * end; z = np.maximum(c0[2] + up_ * air - G * air ** 2 / 2, high) + np.maximum(bounce * on - G * on ** 2 / 2, 0)
    was = np.degrees(np.arctan2(R[1, 0], R[0, 0])); yaw = was + (yaw - was + 90) % 180 - 90; Q = part_way(np.repeat(R[None], m.n, 0), turn(was + (yaw - was) * way, 0, np.full(m.n, float(roll))), soft(s / end)) @ turn(0, 9 * np.exp(-on / .12) * np.sin(on * 22) * (on > 0), 0)
    A = Hold('ground', np.c_[c0[:2] + (to - c0[:2]) * way[:, None], z] - mul(Q, middle), Q[:, :, 0], Q[:, :, 2]); first, then = m.holds['weapon']; m.hold('weapon', first, *then, (at - .5 / RATE, at + .5 / RATE, A)); m.about['gone'] = at; return m.settle()
AT_HIS_SIDE = Hold('chest', (2.5, -2.9, -.9), (.92, -.20, -.32), (.33, 0, .94))          # a rifle in the right hand alone: who doubles up over his wound has it clear of his legs
def takes_it_aside(m, T, a, b):
    c = CARRY[m.about['carry']]; long = c['weapon'] and m.lie['ends'][0] > 5 and m.about['carry'].split('_')[0] not in BIG
    if long: first, then = m.holds['weapon']; m.hold('weapon', first, *then, (T(a), T(b), AT_HIS_SIDE))
    return m
def pack_beside(m, T, at, x, y, yaw, aside=8):
    """The straps slip off his shoulders as he goes over backwards: his pack lies beside him, and he on his own back. x, y: from his hips as they lie, as one sees him from above with his head up: x to his head, y to his left."""
    R = turn(*m.of('hips.turn')[-1]); up_, left_ = (unit((R @ V(*v)) * V(1, 1, 0)) for v in ((0, 0, 1), (0, 1, 0))); p = m.of('hips.place')[-1] + up_ * x + left_ * y; return torn_off(m, T(at), p[:2], np.degrees(np.arctan2(up_[1], up_[0])) + yaw, 1.5, aside)

FACE_DOWN = .20, .22          # how far he is pressed into the ground (`lies_low`): on his face he lies flatter of himself
def die_front(carry, seconds=2.6):
    go = opens_at(carry, .52); m, T, k = telling(carry, seconds, (.18, .80), (1.14, 1.32), least=.5)
    k('hips.place', (0, None), (.05, (-.6, -.1, 7.35)), (.16, (-1.1, -.2, 6.95)), (.36, (.2, .15, 6.95)), (.58, (2.3, .3, 6.7)), (.82, (4.5, .1, 6.1)), (1.08, (5.6, 0, 4.05)), (1.16, (5.6, 0, 4.3)), (1.34, (5.5, .1, 4.1)), (1.52, (6.5, .15, 3.2)), (1.70, (8.1, .2, 1.3)), (1.79, (8.4, .2, 1.6)), (1.93, (8.7, .2, .9)), (seconds, (8.7, .2, .9)))
    k('hips.turn', (0, None), (.05, (-6, -10, 0)), (.16, (-12, -16, -4)), (.36, (4, 12, 5)), (.58, (8, 26, -2)), (.82, (4, 20, 2)), (1.08, (2, 2, -2)), (1.16, (2, 9, 0)), (1.34, (0, 1, 4)), (1.52, (4, 40, 5)), (1.70, (8, 88, 4)), (1.79, (9, 80, 7)), (1.93, (10, 88, 6)), (seconds, (10, 88, 6)))
    k('back.turn', (0, None), (.05, (-10, -14, 3)), (.16, (-14, -24, 6)), (.36, (8, 30, -5)), (.58, (6, 38, 5)), (.82, (2, 28, 4)), (1.08, (0, 36, 0)), (1.17, (0, 24, 0)), (1.34, (-4, -8, -4)), (1.52, (0, 14, 2)), (1.70, (2, -12, 2)), (1.79, (2, 7, 2)), (1.93, (4, 0, 3)))
    k('look.own', (0, 1), (.06, .6), (.18, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, 22, 0)), (.16, (0, -26, 6)), (.36, (4, 26, 0)), (.58, (0, 18, -6)), (.82, (0, 10, 0)), (1.08, (0, 38, 0)), (1.18, (0, 20, 4)), (1.34, (-8, -28, -8)), (1.52, (0, 12, 0)), (1.70, (10, -28, 0)), (1.79, (22, 8, 0)), (2.0, (48, -4, 0)))
    steps(m, T, ((.18, .42, 2.5, 1.2, 12, .8), (.72, .92, 2.8, 1.1, 8, .15)), ((.44, .70, 2.9, -1.3, -14, .7),), dict(l=[(0, 0), (.44, 0), (.7, 24), (1.08, 64)], r=[(0, 0), (.20, 0), (.42, 34), (.56, 6), (.72, 0), (.86, 24), (1.06, 62)]))
    gives_way(m, T, 1.38, .28, l=((1.38, (-2.9, 1.0, -3.2)), (1.70, (-2.8, 1.0, -4.7)), (1.82, (-3.0, 1.1, -4.1)), (2.05, (.35, 1.4, -5.85))), r=((1.38, (-3.3, -1.1, -3.1)), (1.72, (-2.6, -1.1, -4.9)), (1.88, (-3.2, -1.2, -3.9)), (2.12, (.35, -1.6, -5.7)))); k('knee_l.out', (0, None), (1.1, 6), (1.6, 0), (2.1, 14)); k('knee_r.out', (0, None), (1.1, 6), (1.6, 0), (2.1, 34))
    hands(m, T, ((.05, .2, (1.6, .5, -.2)), (1.34, 1.56, (2.0, 2.2, 2.4)), (1.62, 1.86, (.7, 2.3, 3.9))), ((go - .02, go + .2, (1.3, -2.9, -1.2)), (.82, 1.08, (.8, -2.5, -2.5)), (1.30, 1.56, (1.4, -3.3, .2)), (1.62, 1.90, (.7, -2.4, -2.6))))
    m.about |= dict(presses=FACE_DOWN, down=T(1.7)); return slips_out(takes_it_aside(opens(m, T, go), T, .1, .36), T, go, (5.2, -6.2), -8)

def die_spin(carry, seconds=2.6):
    go = .12; m, T, k = telling(carry, seconds, (.18, .84), (1.16, 1.30)); t = m.t; line = lambda *q: curve([(T(a), b) for a, b in q], t)[:, 0]
    k('hips.place', (0, None), (.05, (-.4, -.2, 7.45)), (.16, (-1.1, -.3, 6.95)), (.38, (-1.5, .3, 7.0)), (.62, (-1.7, -.2, 6.7)), (.86, (-2.6, -.3, 6.1)), (1.10, (-4.5, .1, 4.05)), (1.18, (-4.5, .1, 4.3)), (1.32, (-4.5, .15, 4.1)), (1.50, (-5.4, .4, 3.1)), (1.68, (-6.9, .8, 1.3)), (1.77, (-7.2, .9, 1.6)), (1.92, (-7.5, 1.0, .9)), (seconds, (-7.5, 1.0, .9)))
    yaw = line((0, 0), (.05, -12), (.16, -48), (.38, -104), (.62, -150), (.86, -182), (1.10, -194), (1.7, -200), (2., -203)); fall = line((0, 0), (.05, 2), (.16, -8), (.38, 10), (.62, -6), (.86, 14), (1.10, 4), (1.18, 11), (1.32, 1), (1.50, 42), (1.68, 88), (1.77, 80), (1.92, 88)); tilt = line((0, 0), (.16, 9), (.38, -8), (.62, 7), (.86, -4), (1.1, 0)); out_of(m, along(yaw, fall, line((0, 0), (1.5, 0), (1.95, 8)), tilt)[1])
    k('back.turn', (0, None), (.05, (-16, -8, 6)), (.14, (-34, -14, 12)), (.38, (-20, 22, 8)), (.62, (14, 4, -6)), (.86, (4, 30, 4)), (1.10, (0, 36, 0)), (1.18, (0, 24, 0)), (1.32, (6, -6, 4)), (1.50, (0, 14, 2)), (1.68, (4, -12, 0)), (1.77, (6, 7, 2)), (1.92, (8, 0, 2)))
    k('look.own', (0, 1), (.05, .5), (.14, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (22, 6, -10)), (.16, (34, -6, -14)), (.38, (14, 20, -6)), (.62, (-10, -14, 6)), (.86, (0, 16, 0)), (1.10, (0, 36, 0)), (1.32, (8, -26, 8)), (1.50, (0, 12, 0)), (1.68, (0, -28, 0)), (1.77, (-20, 8, 0)), (2.0, (-50, -4, 0)))
    steps(m, T, ((.05, .28, .3, -1.3, -110, .7), (.60, .82, -1.8, -1.5, -190, .5)), ((.28, .56, -1.4, .35, -196, .8),), dict(l=[(0, 0), (.84, 8), (1.10, 64)], r=[(0, 0), (.1, 20), (.28, 8), (.56, 0), (.84, 16), (1.08, 62)]))
    gives_way(m, T, 1.36, .28, l=((1.36, (-2.9, 1.0, -3.2)), (1.68, (-2.6, 1.1, -4.9)), (1.84, (-3.4, 1.2, -3.8)), (2.08, (.35, 1.9, -5.5))), r=((1.36, (-3.1, -1.0, -3.1)), (1.66, (-2.8, -1.0, -4.7)), (1.80, (-2.9, -1.2, -4.2)), (2.0, (.35, -1.8, -5.0)))); k('knee_l.out', (0, None), (1.1, 6), (1.6, 0), (2.1, 16)); k('knee_r.out', (0, None), (1.1, 6), (1.6, 10), (2.1, 46))
    hands(m, T, ((.05, .18, (1.4, 4.0, 2.6)), (.20, .46, (-.2, 4.3, 2.0)), (.58, .86, (1.7, -.5, 1.0)), (1.34, 1.56, (1.6, 2.8, .8)), (1.62, 1.88, (.7, 2.5, -2.4))), ((.03, .14, (-.8, -4.2, 1.8)), (.20, .46, (-.4, -4.2, 2.2)), (.58, .86, (.4, -2.6, -2.5)), (1.30, 1.56, (1.5, -3.2, 2.0)), (1.60, 1.84, (.7, -2.5, 3.9))))
    m.about |= dict(presses=FACE_DOWN, down=T(1.68)); return slips_out(opens(m, T, go), T, go, (-5.6, -7.6), -24)

def runs_backwards(carry, seconds=2.1):
    go = opens_at(carry, .34); m, T, k = telling(carry, seconds, (.20, .68), least=.7)
    k('hips.place', (0, None), (.05, (-.7, -.1, 7.35)), (.18, (-1.8, -.2, 6.95)), (.42, (-3.2, .1, 7.0)), (.66, (-4.6, 0, 6.6)), (.84, (-5.5, 0, 5.3)), (1.04, (-6.6, .05, 2.8)), (1.18, (-7.3, .1, 1.1)), (1.27, (-7.6, .1, 1.5)), (1.42, (-7.9, .1, .9)), (seconds, (-7.9, .1, .9)))
    k('hips.turn', (0, None), (.05, (-8, -6, 0)), (.20, (-14, -20, -4)), (.42, (6, -12, 3)), (.66, (-6, -22, -2)), (.84, (-5, -38, -3)), (1.04, (-5, -68, -4)), (1.18, (-6, -90, -3)), (1.27, (-6, -82, -6)), (1.42, (-6, -89, -4)), (seconds, (-6, -89, -4)))
    k('back.turn', (0, None), (.05, (-14, -12, 5)), (.16, (-12, -24, 6)), (.42, (10, 16, -4)), (.66, (-4, -8, 2)), (.84, (0, 16, 0)), (1.04, (0, 20, 0)), (1.18, (0, 4, 0)), (1.27, (2, -11, 2)), (1.42, (0, 2, 3)))
    k('look.own', (0, 1), (.06, .7), (.18, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, 22, 0)), (.18, (0, -28, 4)), (.42, (0, 22, 0)), (.66, (0, -12, 0)), (.90, (0, 26, 0)), (1.16, (0, 36, 0)), (1.25, (0, -14, 0)), (1.34, (0, 10, 0)), (1.55, (34, -8, 6)))
    steps(m, T, ((.24, .46, -5.4, 1.2, 16, .9),), ((.05, .22, -3.9, -1.3, -22, .7), (.47, .67, -5.9, -1.5, -20, .5)), dict(l=[(0, 0), (.2, 20), (.5, 0), (.8, -14)], r=[(0, 0), (.4, 20), (.7, -8)]))
    gives_way(m, T, .70, .26, l=((.70, (.6, 1.1, -5.9)), (.95, (2.0, 1.2, -5.5)), (1.18, (2.8, 1.3, -5.1)), (1.32, (1.4, 1.4, -5.7)), (1.50, (-.3, 1.7, -5.9))), r=((.70, (.2, -1.1, -6.1)), (1.0, (1.1, -1.2, -6.0)), (1.18, (1.7, -1.3, -5.8)), (1.30, (.7, -1.4, -6.0)), (1.44, (-.35, -1.5, -5.9)))); k('knee_l.out', (0, None), (.9, 0), (1.5, 62)); k('knee_r.out', (0, None), (.9, 0), (1.45, 52))
    hands(m, T, ((.05, .18, (2.7, 2.6, 1.6)), (.22, .44, (-.2, 4.2, 2.8)), (.46, .68, (2.5, 3.3, 2.2)), (.78, 1.02, (1.2, 3.9, 3.2)), (1.06, 1.20, (-.5, 3.6, 2.4)), (1.20, 1.42, (-.8, 3.2, 2.6))), ((go - .02, go + .18, (1.4, -3.9, 2.6)), (.56, .80, (2.6, -3.0, .6)), (.84, 1.04, (1.6, -3.6, 1.2)), (1.06, 1.20, (-.5, -3.0, -1.4)), (1.20, 1.42, (-.8, -2.6, -2.3))))
    m.about['down'] = T(1.18); pack_beside(opens(m, T, go), T, .58, -.6, 3.9, 8); return slips_out(m, T, go, *(((-1.5, -6.6), -6) if go < .34 else ((2.6, -2.2), -66)))

def sits_down(carry, seconds=2.5):
    go = opens_at(carry, .44); m, T, k = telling(carry, seconds, (.20, .64), (1.05, 1.34))
    k('hips.place', (0, None), (.05, (-.6, -.1, 7.35)), (.18, (-1.5, -.2, 6.95)), (.42, (-2.9, .1, 6.5)), (.64, (-3.8, .1, 5.9)), (.82, (-4.6, .1, 3.5)), (.95, (-5.1, .1, 1.5)), (1.03, (-5.2, .1, 1.9)), (1.14, (-5.3, .1, 1.5)), (1.34, (-5.4, .1, 1.5)), (1.50, (-5.6, .1, 1.2)), (1.66, (-5.8, .1, 1.1)), (1.82, (-6.0, .05, .9)), (seconds, (-6.0, .05, .9)))
    k('hips.turn', (0, None), (.05, (-6, -6, 0)), (.20, (-10, -12, -3)), (.42, (2, 10, 2)), (.64, (4, 4, 0)), (.82, (4, -8, 0)), (.95, (5, -16, 0)), (1.03, (5, -8, 0)), (1.14, (6, -14, 2)), (1.34, (8, -22, 6)), (1.50, (12, -54, 5)), (1.64, (14, -91, 3)), (1.73, (14, -83, 3)), (1.88, (15, -89, 2)), (seconds, (15, -89, 2)))
    k('back.turn', (0, None), (.05, (-12, -12, 4)), (.20, (-10, -20, 6)), (.42, (6, 34, -3)), (.64, (4, 38, 0)), (.82, (0, 34, 0)), (.95, (0, 38, 0)), (1.03, (0, 28, 0)), (1.14, (0, 35, 4)), (1.34, (0, 30, 8)), (1.50, (0, 22, 4)), (1.64, (0, 2, 2)), (1.73, (2, -11, 0)), (1.88, (-6, 0, -3)))
    k('look.own', (0, 1), (.06, .7), (.18, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, 20, 0)), (.20, (0, -24, 0)), (.42, (0, 24, 0)), (.95, (0, 40, 0)), (1.10, (0, 24, 6)), (1.34, (-10, 36, 10)), (1.50, (-10, 28, 0)), (1.64, (-8, 22, 0)), (1.73, (-12, -16, 0)), (1.95, (-48, -8, -6)))
    steps(m, T, ((.26, .50, -3.4, 1.2, 16, .7), (.72, .94, -.2, 1.4, 16, .15)), ((.05, .23, -3.1, -1.3, -24, .7), (.62, .88, -.9, -1.5, -14, .2)), dict(l=[(0, 0), (.2, 16), (.5, 0), (.9, 0), (1.0, -10), (1.14, 0)], r=[(0, 0), (.5, 12), (.66, 20), (.9, -10), (1.1, 0)]))
    gives_way(m, T, 1.36, .24, l=((1.36, (3.4, 1.0, -2.1)), (1.50, (2.0, 1.1, -3.3)), (1.64, (-.1, 1.2, -3.9)), (2.05, (-.3, 1.9, -4.3))), r=((1.36, (3.2, -1.5, -2.6)), (1.50, (2.2, -1.5, -4.0)), (1.66, (.5, -1.5, -5.4)), (1.92, (-.35, -1.6, -5.9)))); k('knee_l.out', (0, None), (1.4, 4), (1.64, 24), (2.0, 76)); k('knee_r.out', (0, None), (1.5, 0), (1.95, 54))
    hands(m, T, ((.05, .2, (1.6, .5, .6)), (1.46, 1.70, (1.9, 3.2, 1.0)), (1.72, 1.96, (-.8, 3.0, -.8))), ((go - .02, go + .2, (1.2, -2.9, -1.4)), (.76, .96, (-1.3, -2.6, -2.2)), (1.34, 1.56, (-.2, -3.6, .8)), (1.60, 1.84, (-.8, -2.8, 3.7))))
    m.about['down'] = T(1.64); pack_beside(takes_it_aside(opens(m, T, go), T, .1, .34), T, .70, -.4, -3.9, -10); return slips_out(m, T, go, (-3.4, -7.0), 6)

def tips_over(carry, seconds=2.6):
    go = opens_at(carry, .56); m, T, k = telling(carry, seconds, (.20, .74), (1.08, 1.34)); t = m.t; line = lambda *q: curve([(T(a), b) for a, b in q], t)[:, 0]
    k('hips.place', (0, None), (.05, (-.6, 0, 7.35)), (.16, (-1.3, -.2, 6.95)), (.40, (-2.6, -.6, 6.8)), (.62, (-3.4, -.9, 6.6)), (.78, (-3.6, -1.0, 6.1)), (1.0, (-3.6, -.9, 4.2)), (1.08, (-3.6, -.9, 4.45)), (1.34, (-3.8, -.7, 4.1)), (1.50, (-4.9, -.1, 2.8)), (1.64, (-6.0, .4, 1.3)), (1.73, (-6.3, .5, 1.6)), (1.88, (-6.5, .6, 1.1)), (2.12, (-6.7, .7, .9)), (seconds, (-6.7, .7, .9)))
    fall = line((0, 0), (.05, 9), (.16, 17), (.42, -10), (.75, -4), (1.0, -8), (1.08, 2), (1.34, 10), (1.50, 48), (1.64, 92), (1.73, 84), (1.88, 90)); round_ = line((0, -138), (1.5, -134), (1.66, -140), (1.86, -158), (2.12, -178)); turns = line((0, 0), (.2, 10), (.5, -4), (1.0, 4), (1.6, 8)); out_of(m, along(138 + turns, fall, round_)[1])
    k('back.turn', (0, None), (.05, (-8, -14, 4)), (.16, (-8, -24, 6)), (.42, (0, 34, 4)), (.75, (0, 30, 0)), (1.0, (0, 44, 0)), (1.08, (0, 32, 0)), (1.34, (0, 26, -10)), (1.50, (0, 14, -8)), (1.64, (0, 8, 8)), (1.88, (0, 4, 0)), (2.12, (0, 0, 0)))
    k('look.own', (0, 1), (.06, .6), (.18, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, 22, 0)), (.16, (0, -26, -6)), (.42, (0, 24, 0)), (1.0, (0, 38, 0)), (1.32, (0, -10, -14)), (1.50, (0, 10, 14)), (1.64, (0, 6, -10)), (1.9, (0, 8, 0)), (2.2, (-32, -6, 0)))
    steps(m, T, ((.28, .56, -6.4, -.1, 16, .8),), ((.05, .25, -1.7, -1.9, -18, .7),), dict(l=[(0, 0), (.24, 20), (.56, 10), (.7, 16), (1.0, 62)], r=[(0, 0)]))
    gives_way(m, T, 1.38, .24, l=((1.38, (-3.0, .3, -3.0)), (1.64, (-1.4, .9, -5.0)), (2.12, (-.3, 2.0, -4.8))), r=((1.38, (2.2, -1.2, -3.3)), (1.64, (1.8, -1.2, -5.0)), (1.88, (1.3, -1.2, -5.2)), (2.16, (-.3, -1.8, -5.4)))); k('knee_l.out', (0, None), (1.6, 0), (2.12, 70)); k('knee_r.out', (0, None), (1.6, 0), (2.16, 66))
    hands(m, T, ((.05, .22, (1.6, .5, -.8)), (1.30, 1.58, (.9, 3.0, 4.0)), (1.86, 2.12, (-.7, 2.2, 4.9))), ((go - .02, go + .2, (1.3, -2.8, -1.6)), (1.34, 1.60, (2.2, -2.2, .6)), (1.80, 2.14, (-.8, -3.0, -1.5))))
    m.about['down'] = T(1.64); pack_beside(takes_it_aside(opens(m, T, go), T, .1, .36), T, 1.06, 5.9, -3.6, 12); return slips_out(m, T, go, (-1.4, -6.8), -10)
def die_back(carry, way=0): return (runs_backwards, sits_down, tips_over)[way](carry)

BULKY = dict(sniper=.7)          # a suit of rags stands off from who lies in it: so much more
AT_THE_KEYS = dict(down=2., presses=(.2, 1.4), bears_him=True)          # who falls over the open case lies high on it: it is pressed into the ground with him
def lies_low(m):
    """Who has fallen presses himself into the ground, at once when he strikes it and a little more as the life goes out of him, and what lies beside him half as much (what he lies upon goes down with him: `bears_him`; what has rolled or fallen away by itself stays: `beside_him`). The logic lets the dead sink away slowly, and who lay on the ground like a board would be seen long after the others are gone."""
    hasattr(m, 'W') or m.solve(); W = m.W; high = np.max([W[b][0][:, 2] for b in ('hips', 'chest', 'head')], 0); i = int(np.nonzero(high > 3.2)[0].max(initial=-1)) + 1
    if i >= m.n - 1:
        if 'down' not in m.about: return m
        i = int(round(m.about['down'] * RATE))
    (hard, soft_), s = m.about.get('presses', (.28, PRESSED_IN - .28)), m.t - m.t[i]; deep = hard * soft(s / .10) + (soft_ + BULKY.get(m.about.get('carry'), 0.)) * soft(s / 1.3); K = SKELETON; there = m.about.get('beside_him', ()); loose = lambda b: b in ('weapon', 'other') or K.parent[b] is not None and loose(K.parent[b])
    for b, (p, R) in W.items():
        if b != 'root': W[b] = (p - np.outer(deep * (0. if b in there or b == 'nv' and 'hat' in there else .5 if loose(b) and not m.about.get('bears_him') else 1.), V(0, 0, 1)), R)
    return m.place_bones()
