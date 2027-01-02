# moves.py: what our men do. Each movement is a function with numbers to turn; rig.py makes the bones of it.
import numpy as np
from rig import *

def spline(k, v, t, d0, d1):
    """The softest curve through the points v at the times k that begins and ends with the paces d0 and d1."""
    k = np.asarray(k, float); v = np.array([np.atleast_1d(x) for x in v], float); n = len(k); h = np.diff(k); A = np.zeros((n, n)); r = np.zeros_like(v); A[0, 0] = A[-1, -1] = 1; r[0], r[-1] = d0, d1
    for i in range(1, n - 1): A[i, i - 1], A[i, i], A[i, i + 1] = h[i], 2 * (h[i - 1] + h[i]), h[i - 1]; r[i] = 3 * (h[i] * (v[i] - v[i - 1]) / h[i - 1] + h[i - 1] * (v[i + 1] - v[i]) / h[i])
    m = np.linalg.solve(A, r); i = np.clip(np.searchsorted(k, t, 'right') - 1, 0, n - 2); s = ((t - k[i]) / h[i])[:, None]; H = h[i][:, None]
    return (1 + 2 * s) * (1 - s) ** 2 * v[i] + s * (1 - s) ** 2 * H * m[i] + s * s * (3 - 2 * s) * v[i + 1] + s * s * (s - 1) * H * m[i + 1]

# ---------------------------------------------------------------- going and running
def gait(m, stride, on, land, heel, swing, bob, hips, back, high, low=.5, wide=.75, toe_out=8, first=0.):
    """One round of two steps over the way `stride`. on: the part of it in which a foot stands. land: how far ahead of the hips it comes down.
    heel: keys of the foot's roll while it stands. swing: the ankle on its way ahead: (part of the way, x, height over the ground, pitch). bob: how much he goes up and down, high: the middle of it, low: at which part of the time a foot stands he is lowest."""
    T = m.seconds; f = (m.t / T + first) % 1; v = stride / T; up = SKELETON.place['foot_l'][2]; m.about['way'] = stride
    for k, e in SIDES.items():
        p = (f + (0 if e > 0 else .5)) % 1; x = land - stride * p; r = curve([(a * on, b) for a, b in heel], p)[:, 0]; P, R, toe = foot_on_ground(k, np.stack([x, 0 * x + wide * e, 0 * x], -1), toe_out * e, r)
        q = lambda a: foot_on_ground(k, (land - stride * a, wide * e, 0), toe_out * e, curve([(a_ * on, b) for a_, b in heel], np.array([a]))[:, 0]); d = .004; off, was, on_, then = q(on), q(on - d), q(0), q(d)
        ks = [on] + [on + (1 - on) * a for a, *_ in swing] + [1]; pace = lambda A, B, i: (B[i] - A[i])[0] / d
        pts = [off[0][0]] + [V(x_, (wide - .12 * np.sin(np.pi * a)) * e, z_ + up) for a, x_, z_, _ in swing] + [on_[0][0]]; S = spline(ks, pts, np.maximum(p, on), pace(was, off, 0), pace(on_, then, 0)); pitch = spline(ks, [off[1][0, 1]] + [b for *_, b in swing] + [on_[1][0, 1]], np.maximum(p, on), pace(was, off, 1)[1], pace(on_, then, 1)[1])[:, 0]
        s_ = p >= on; m.ch[f'foot_{k}.place'] = np.where(s_[:, None], S, P); R = R.copy(); R[:, 1] = np.where(s_, pitch, R[:, 1]); m.ch[f'foot_{k}.turn'] = R; m.ch[f'foot_{k}.toe'] = np.where(s_, off[2][0] * (1 - soft((p - on) / (1 - on) / .35)), toe)
    w = 2 * np.pi * f; mid = on / 2; c2 = np.cos(2 * (w - 2 * np.pi * mid)); c1 = np.cos(w - 2 * np.pi * mid); side = np.cos(w)
    m.set('hips.place', np.stack([.08 * np.sin(2 * (w - 2 * np.pi * mid)), hips.get('sway', .1) * c1, high - bob * np.cos(2 * (w - 2 * np.pi * on * low))], -1)); m.set('hips.turn', np.stack([-hips['yaw'] * side, hips['pitch'] + 1.5 * c2, hips['roll'] * c1], -1))
    m.set('back.turn', np.stack([back['yaw'] * np.cos(w - .25) , back['pitch'] + 2 * np.cos(2 * (w - 2 * np.pi * mid) - .9), -back['roll'] * np.cos(w - 2 * np.pi * mid - .2)], -1)); m.set('look.turn', np.stack([0 * w, 3 + 1.2 * np.cos(2 * (w - 2 * np.pi * mid) - 1.2), 0 * w], -1)); m.about['steps'] = [((1 - first) % 1) * T, ((.5 - first) % 1) * T]
    return w, c1, c2
def running(seconds=.7333, stride=16., lean=25., **k):
    """He throws himself ahead: the trunk leans, hips and shoulders turn against each other, the heels fly up behind. His hips stay as high as those of who stands: the leg that pushes him off is nearly straight, then he is in the air for a moment, and he gives way in the knee only when he comes down."""
    m = Move(seconds, True); k = dict(on=.32, land=2., heel=[(0, -12), (.15, 0), (.42, 3), (1, 66)], swing=[(.2, -3.9, 3.3, 88), (.45, -1.5, 3.7, 76), (.68, 1.6, 2.8, 16), (.88, 2.75, 1.1, -12)], bob=.52, low=.3, hips=dict(yaw=12, pitch=lean * .5, roll=6, sway=.2), back=dict(yaw=30, pitch=lean * .75, roll=7), high=7.57) | k
    w, c1, c2 = gait(m, stride, **k); m.add('look.turn', np.stack([4 * c1, 3.5 * np.cos(2 * w - 2.6), 4 * np.cos(w - 1.6)], -1)); return m, (w, c1, c2)
def walking(seconds=1.1, stride=11.5, lean=7., **k):
    m = Move(seconds, True); k = dict(on=.61, land=2.95, heel=[(0, -20), (.13, 0), (.55, 1), (.8, 16), (1, 44)], swing=[(.25, -2.3, 1.45, 56), (.5, .1, 1.1, 14), (.8, 2.8, .8, -18)], bob=-.28, hips=dict(yaw=9, pitch=lean * .5, roll=5, sway=.28), back=dict(yaw=14, pitch=lean * .6, roll=5), high=7.38) | k
    w, c1, c2 = gait(m, stride, **k); m.add('look.turn', np.stack([4 * np.sin(w), 2 * np.cos(2 * w - 1), 2.5 * c1], -1)); return m, (w, c1, c2)

def breathe(m, deep=1., pace=.28, seed=1, sway=1.):
    """Who stands still is not still: breath, and the weight that wavers over the feet."""
    n = max(1, round(pace * m.seconds)); b = np.sin(2 * np.pi * n * m.t / m.seconds - .6); L = m.seconds if m.loop else None
    m.add('back.turn', -.9 * deep * b, 1).add('shoulder_l', 1.6 * deep * b, 0).add('shoulder_r', 1.3 * deep * b, 0).add('hips.place', .018 * deep * b, 2)
    m.add('hips.place', .05 * sway * wander(m.t, seed, .2, L), 0).add('hips.place', .06 * sway * wander(m.t, seed + 1, .17, L), 1).add('hips.turn', .7 * sway * wander(m.t, seed + 2, .2, L), 0).add('look.turn', 1.2 * sway * wander(m.t, seed + 3, .25, L), 0).add('look.turn', .7 * sway * wander(m.t, seed + 4, .3, L), 1); return m

# ---------------------------------------------------------------- how a launcher is carried on the right shoulder; the movements of the tube are in moves_tube.py
AIM = {'hips.place': (-.2, -.1, 7.2), 'hips.turn': (-24, 3, 0), 'back.turn': (4, 4, 1), 'look.turn': (0, 4, 10), 'elbow_r': (-.1, -.75, -.7), 'elbow_l': (.1, .6, -.8), 'knee_l.out': 4, 'knee_r.out': 8}
AIM_FEET = ((1.05, .95, -4), (-1.35, -1.0, -38))
EASE = {'hips.place': (-.05, -.16, 7.6), 'hips.turn': (-10, 0, 2), 'back.turn': (4, 1, -3), 'look.turn': (8, 2, -2), 'elbow_r': (-.1, -.7, -.7), 'elbow_l': (-.2, .6, -.8)}
EASE_FEET = ((.5, 1.0, 14), (-.25, -.95, -20))

def seen_from(base, feet, space, at, x=(1, 0, 0), z=(0, 0, 1)):
    """A place in front of him as he stands in a pose, said in the space of one of his bones."""
    m = Move(1 / RATE, base=base).feet((feet[0],), (feet[1],)).solve(); p, R = m.W[space][0][0], m.W[space][1][0]; return Hold(space, back(R) @ (V(*at) - p), back(R) @ V(*x), back(R) @ V(*z))
def to_sight(base, feet, eye, near=.12):
    """The weapon straight ahead, its sight before his right eye."""
    m = Move(1 / RATE, base=base).feet((feet[0],), (feet[1],)).solve(); p, R = m.W['head'][0][0], m.W['head'][1][0]; return seen_from(base, feet, 'chest', p + R @ V(.62, -.27, .68) + V(near, 0, 0) - eye)
def moved(h, at=(0, 0, 0), turn_=None):
    """The same hold, pushed and turned a little: rows over time, in the space it is in."""
    R = np.eye(3) if turn_ is None else turn_; return Hold(h.space, h.at + np.asarray(at), mul(R, h.x), mul(R, h.z))

# ---------------------------------------------------------------- what all men do, whatever they carry
CARRY = {}
G = 73.6                                                                                                    # how things fall: 9.81 m/s^2, a man of 1.8 m being 13.5 high

def begin(seconds, carry, loop=False, base=None, **about):
    """As he stands, with what he carries."""
    c = CARRY[carry]; return Move(seconds, loop, {**c['base'], **(base or {})}, c['lie'], carry=carry, **about)
def let_go(m, at, slide=.9, spin=40., heavy=.12, fall=0., throw=(0, 0, 0), flip=0.):
    """The weapon leaves his hands at the time `at`, falls as things fall and lies there. throw: the pace it gets besides, a heavy one half of it; flip: how many times it turns over in the air, which a heavy one does not, and it turns little to the side: else it would sweep through him."""
    if not CARRY[m.about['carry']]['weapon']: return m.settle()
    roll, high = CARRY[m.about['carry']]['rest']; m.solve(); i = int(round(at * RATE)); P, R = m.W['weapon']; p0, R0 = P[i], R[i]; v = (P[i] - P[max(i - 2, 0)]) * RATE / min(max(i, 1), 2) * slide + V(0, 0, fall) + V(*throw) * (.6 if m.about['carry'] in BIG else 1); big = m.about['carry'] in BIG; flip, spin = (0, .12 * spin) if big else (flip, spin); s = np.maximum(m.t - at, 0)
    end = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(p0[2] - high, .01))) / G
    if m.about['carry'] == 'pistol': hand = m.W['hand_r'][0][-1, :2]; v[:2] = (hand + 3.0 * unit(hand - m.W['hips'][0][-1, :2]) - p0[:2]) / (end + .22)          # so light a thing drops beside the hand, on the side away from him
    air = np.minimum(s, end); on = s - air; z = p0[2] + v[2] * air - G * air ** 2 / 2; b = G * .28 * end * heavy * 2; z = np.maximum(z, high) + np.maximum(b * on - G * on ** 2 / 2, 0)
    way = air + .22 * (1 - np.exp(-on / .22)); yaw = np.degrees(np.arctan2(R0[1, 0], R0[0, 0])); flat = turn(yaw + spin * way, 0, np.full(m.n, float(roll))); tip = 9 * np.exp(-on / .12) * np.sin(on * 22) * (on > 0)
    Q = part_way(np.repeat(R0[None], m.n, 0), flat, soft(s / max(end, .05)) ) @ turn(0, tip - 360 * flip * np.clip(s / max(end, .05), 0, 1) ** 1.6, 0); A = Hold('ground', np.stack([p0[0] + v[0] * way, p0[1] + v[1] * way, z], -1), Q[:, :, 0], Q[:, :, 2]); first, then = m.holds['weapon']; m.hold('weapon', first, *then, (at - .5 / RATE, at + .5 / RATE, A)); m.about['gone'] = at; return m.settle()
def torn_off(m, at, land, yaw, up_=4.):
    """Who strikes the ground with his back has no pack on it any more: its straps tear at the second `at`, it flies off him, turns over and lies at the place `land` on the side that was at his back, its upper end towards yaw. So each man lies on the ground with his own back, whether he had a pack or not, and one movement does for all."""
    m.solve(); P, R = m.W['pack']; i = int(round(at * RATE)); p0, s = P[i], np.maximum(m.t - at, 0); end = (up_ + np.sqrt(up_ ** 2 + 2 * G * (p0[2] - LOW_PACK))) / G; air = np.minimum(s, end); on = s - air; far = np.stack([.86 * (1 - np.exp(-k * air)) / (1 - np.exp(-k * end)) for k in (1.7, 4)], -1) + .14 * (1 - np.exp(-on / .09))[:, None]          # first of all to the side, out of the way of his head
    z = np.where(on > 0, LOW_PACK + np.maximum(2.6 * on - G * on ** 2 / 2, 0), p0[2] + up_ * air - G * air ** 2 / 2); y = np.radians(yaw); Q = part_way(np.repeat(R[i:i + 1], m.n, 0), np.repeat(frame(V(0, 0, -1), V(-np.sin(y), np.cos(y), 0))[None], m.n, 0), soft(s / end)) @ turn(0, 7 * np.exp(-on / .1) * np.sin(on * 24), 0)
    there = Hold('ground', np.c_[p0[:2] + (V(*land) - p0[:2]) * far, z], Q[:, :, 0], Q[:, :, 2]); return m.hold('pack', Hold('chest', SKELETON.way('chest', 'pack')), (at - .5 / RATE, at + .5 / RATE, there))
LOW_PACK = .12                                                                                               # how high its bone is when a pack lies so: the back of every man is as far from it
def held_still(m, **extra):
    c = CARRY[m.about['carry']]; m.hold('weapon', c['weapon']).hold('hand_l', c['left'], *extra.get('left', ())).hold('hand_r', c['right'], *extra.get('right', ())); return m

def slack(m, k, at, *keys):
    """From the second `at` a leg carries him no more and flies: (second, place of the ankle)."""
    n = f'foot_{k}.place'; y = m.of(n); c = curve([(at, y[int(round(at * RATE))]), *keys], m.t); m.ch[n] = np.where((m.t < at)[:, None], y, c); m.set(f'foot_{k}.limp', soft((m.t - at + .02) / .16)); return m
def hands_open(m):
    for h in 'lr': m.key(f'fist_{h}', (0, None), (.06, None), (.2, .2), (.9, .3), (1.4, .4)).key(f'index_{h}', (0, None), (.06, None), (.2, .15), (1.4, .3))
    return m
BIG = ('tube', 'rpg', 'stinger', 'hip')                                                                       # nobody throws these far
# How he comes to lie on his back, so that not everybody lies in the same star. All is seen from his hips, x to where his feet point, y to his left. swing: by so many degrees his fall goes off to the right (or to the left, below 0); hands; ankles; out: how far
# each knee falls to the side; back and neck: how trunk and head are turned; pack: where that lies, and its upper end
LIES = (dict(swing=0, hands=((-4.3, 5.25), (-3.5, -5.05)), ankles=((6., 2.45), (5.5, -2.45)), out=(26, 40), back=(0, 0, 3), neck=(30, -16, 8), pack=(-7.5, 5.15, 165)),          # all four spread
        dict(swing=24, hands=((-7.6, 2.8), (-.6, -3.3)), ankles=((3.3, 1.1), (6.4, -1.5)), out=(74, 12), back=(-8, 0, -3), neck=(-52, -8, -8), pack=(-3.8, 9.4, 120)),          # the left arm up beside his head, the right one along his side, the left knee bent out
        dict(swing=-27, hands=((-1.9, 3.5), (-6.3, -4.1)), ankles=((5.9, 3.1), (3.6, -1.6)), out=(16, 66), back=(9, 0, 4), neck=(54, -6, 10), pack=(-8.7, 5.3, 205)))          # the same to the other side, and no limb where the first two have it
def swung(m, by, start, until):
    """His fall goes off to one side: hips and feet go round the place where he stood."""
    w = by * soft((m.t - start) / (until - start)); m.add('hips.turn', w, 0); [m.set(n, mul(turn(w), m.of(n))) for n in ('hips.place', 'foot_l.place', 'foot_r.place')]; return m
def beside(m, by, until):
    """(x, y) from his hips as they lie at the end, as a hand or a pack needs it: there on the ground, at the height z."""
    R, p = turn(by), m.of('hips.place')[int(round(until * RATE))] * V(1, 1, 0); return lambda x, y, z=0.: p + R @ V(x, y, z)
def die_back(carry, seconds=2.2, way=0):
    """Shot from ahead: it tears the chest back and him off his feet, the arms fly ahead and then wide, he comes down flat on his back, bounces, slides and lies with his limbs spread. His weapon whirls away to the right. way: in which of LIES."""
    e = LIES[way]; (ll, lr), (al, ar) = e['hands'], e['ankles']
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.034, (-.5, -.1, 7.5)), (.18, (-2.3, -.1, 7.0)), (.4, (-5.0, 0, 4.1)), (.57, (-6.7, .1, 1.3)), (.68, (-7.5, .1, 1.95)), (.82, (-8.2, .15, 1.0)), (1.1, (-8.9, .15, 1.0)))
    k('hips.turn', (0, None), (.034, (-10, -6, 0)), (.18, (-14, -28, -3)), (.4, (-10, -66, -4)), (.57, (-8, -88, -3)), (.68, (-7, -80, -6)), (.84, (-6, -89, -4)), (1.1, (-6, -88, -4)))
    k('back.turn', (0, None), (.034, (-18, -16, 6)), (.14, (-16, -26, 8)), (.4, (-4, 2, 4)), (.57, (0, 12, 0)), (.68, (2, -12, 2)), (.84, V(0, 2, 0) + .7 * V(*e['back'])), (1.1, e['back']))
    k('look.own', (0, 1), (.06, .7), (.16, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (4, 24, 0)), (.18, (-6, -26, 6)), (.42, (-4, 18, 4)), (.57, (0, 36, 0)), (.68, (4, -26, 0)), (.84, V(0, 14, 0) + .47 * V(*e['neck'])), (1.15, e['neck']))
    L_, R_ = (lambda part, x, y, z, a=a, b=b: (x + part * (a[0] - b[0]), y + part * (a[1] - b[1]), z) for a, b in ((al, LIES[0]['ankles'][0]), (ar, LIES[0]['ankles'][1])))
    m.feet(((lx, ly, la),), ((rx, ry, ra),)); slack(m, 'l', .1, (.22, (.9, 1.1, 1.7)), (.42, (.6, 1.5, 5.2)), (.58, L_(.25, -1.0, 1.9, 6.4)), (.76, L_(.6, -1.9, 2.3, 2.9)), (.92, L_(.9, -2.4, 2.5, 1.2)), (1.1, L_(1, -2.9, 2.6, 1.05))); slack(m, 'r', .08, (.24, (.2, -1.2, 1.9)), (.46, (-.2, -1.5, 4.2)), (.64, R_(.3, -1.6, -1.8, 5.3)), (.84, R_(.7, -2.6, -2.1, 2.2)), (1.0, R_(1, -3.3, -2.3, 1.1)), (1.1, R_(1, -3.4, -2.3, 1.0))); k('knee_l.out', (0, None), (.8, .4 * e['out'][0]), (1.2, e['out'][0])); k('knee_r.out', (0, None), (.8, .35 * e['out'][1]), (1.2, e['out'][1])); swung(m, e['swing'], .1, .56); at = beside(m, e['swing'], 1.1)
    down = lambda h, short, z: Loose('ground', at(h[0] + short, h[1], z)); held_still(m, left=((.05, .17, L(3.0, 2.0, 1.6)), (.16, .42, L(1.9, 3.7, 3.2)), (.46, .6, down(ll, 1.3, 1.6)), (.6, .7, down(ll, .7, 1.9)), (.7, .84, down(ll, 0, .6))), right=((.05, .16, L(3.1, -2.2, 1.2)), (.18, .44, L(1.8, -3.9, 2.2)), (.46, .6, down(lr, 1.5, 1.2)), (.6, .7, down(lr, .7, 1.5)), (.7, .84, down(lr, 0, .6))))
    x, y, yaw = e['pack']; torn_off(m, .07, at(x, y)[:2], yaw + e['swing'], 5.); return let_go(m, .1, .4, 130, throw=(4, -24, 13) if carry in BIG else (6, -15, 10), flip=1)

def die_front(carry, seconds=2.3):
    """Shot from behind: he is pushed ahead, arches over it with both arms thrown up, his legs cannot follow, one step, and he falls full length on his face. His feet fly up behind him and drop."""
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.034, (.5, -.1, 7.5)), (.16, (1.9, 0, 7.35)), (.36, (3.9, .1, 6.6)), (.58, (6.0, .15, 4.5)), (.78, (7.9, .2, 1.6)), (.9, (8.8, .2, 2.1)), (1.04, (9.5, .25, 1.12)), (1.3, (9.9, .25, 1.12)))
    k('hips.turn', (0, None), (.034, (-6, 8, 0)), (.16, (-4, 2, 2)), (.36, (0, 12, 4)), (.58, (6, 46, 6)), (.78, (10, 86, 8)), (.9, (11, 79, 10)), (1.06, (12, 87, 8)), (1.3, (12, 86, 8)))
    k('back.turn', (0, None), (.034, (4, -12, -2)), (.14, (6, -27, -4)), (.34, (2, -22, 0)), (.56, (0, 8, 4)), (.78, (4, -14, 2)), (.9, (4, 8, 2)), (1.06, (4, -4, 4)), (1.3, (4, 0, 4)))
    k('look.own', (0, 1), (.06, .6), (.16, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, -24, 0)), (.16, (4, -32, 4)), (.36, (0, -8, 4)), (.56, (0, 22, 4)), (.78, (6, -24, 0)), (.9, (20, 10, 0)), (1.1, (42, -6, 0)))
    m.feet(((lx, ly, la), (.08, .32, 4.3, .8, 2, .7)), ((rx, ry, ra),), dict(l=[(0, 0), (.33, -6), (.44, 10), (.6, 52)], r=[(0, 0), (.05, 8), (.3, 54), (.4, 60)])); slack(m, 'r', .34, (.56, (1.4, -1.2, 2.2)), (.78, (2.1, -1.5, 4.7)), (.92, (3.3, -1.6, 5.6)), (1.12, (3.6, -1.7, 1.2)), (1.26, (3.8, -1.7, .75))); slack(m, 'l', .6, (.76, (3.7, 1.0, 2.3)), (.92, (3.2, 1.3, 2.9)), (1.08, (3.4, 1.6, .95)), (1.2, (3.5, 1.7, .72))); k('knee_r.out', (0, None), (.6, 8), (1.3, 26)); k('knee_l.out', (0, None), (1.3, 14))
    held_still(m, left=((.03, .2, L(-.3, 3.6, 4.4)), (.24, .52, L(2.0, 3.0, 4.6)), (.58, .8, g(14.9, 3.6, 1.2)), (.8, .9, g(15.8, 3.7, 1.5)), (.9, 1.04, g(16.6, 3.8, .6))), right=((.04, .22, L(-.9, -3.9, 3.6)), (.26, .54, L(1.6, -3.9, 3.4)), (.6, .82, g(13.2, -5.0, 1.1)), (.82, .92, g(14.0, -5.1, 1.4)), (.92, 1.06, g(14.7, -5.2, .6))))
    return let_go(m, .12, .5, -160, throw=(8, -21, 12) if carry in BIG else (12, -9, 9), flip=-1)

def die_spin(carry, seconds=2.2):
    """Shot in the shoulder: it whirls him round to the right, both arms fly out, his legs cross under him, and he falls with his back to where the shot came from."""
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.034, (-.35, -.2, 7.5)), (.2, (-1.3, -.1, 7.1)), (.42, (-2.7, .6, 6.6)), (.62, (-4.3, 1.7, 4.4)), (.8, (-5.9, 2.8, 1.5)), (.91, (-6.5, 3.2, 2.05)), (1.06, (-7.0, 3.5, 1.12)), (1.3, (-7.2, 3.6, 1.12)))
    k('hips.turn', (0, None), (.034, (-20, -4, 2)), (.2, (-80, -4, 4)), (.42, (-164, 4, 4)), (.62, (-204, 44, 10)), (.8, (-214, 86, 14)), (.91, (-216, 78, 20)), (1.06, (-217, 86, 15)), (1.3, (-217, 86, 15)))
    k('back.turn', (0, None), (.034, (-16, -8, 6)), (.14, (-34, -12, 12)), (.4, (-16, 4, 8)), (.62, (4, 10, 2)), (.8, (10, -12, 0)), (.91, (10, 8, 4)), (1.06, (10, -2, 4)))
    k('look.own', (0, 1), (.05, .5), (.12, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (22, 6, -10)), (.16, (34, 2, -14)), (.42, (12, 8, -6)), (.62, (0, 14, 0)), (.8, (0, -24, 0)), (.92, (-20, 10, 0)), (1.12, (-46, -4, 0)))
    m.feet(((lx, ly, la), (.06, .32, 1.1, -2.0, -120, .6)), ((rx, ry, ra), (.24, .5, -3.3, .9, -205, .7)), dict(l=[(0, 0), (.34, 0), (.5, 40), (.6, 56)], r=[(0, 0), (.1, 20), (.24, 8), (.5, 0), (.62, 30)]))
    slack(m, 'l', .46, (.64, (-.2, -1.4, 2.0)), (.84, (-.9, -.7, 3.7)), (.98, (-1.4, -.5, 2.4)), (1.12, (-1.7, -.5, .9)), (1.24, (-1.8, -.5, .72))); slack(m, 'r', .62, (.78, (-2.2, .9, 2.3)), (.92, (-1.7, 1.6, 2.6)), (1.06, (-1.5, 1.9, .95)), (1.18, (-1.5, 2.0, .72))); k('knee_l.out', (0, None), (1.2, 20)); k('knee_r.out', (0, None), (1.2, 26))
    held_still(m, left=((.05, .2, L(1.6, 4.0, 2.4)), (.22, .5, L(-.4, 4.4, 2.2)), (.6, .82, g(-11.4, 3.2, 1.1)), (.82, .92, g(-12.0, 3.4, 1.5)), (.92, 1.06, g(-12.5, 3.6, .6))), right=((.03, .14, L(-.8, -4.2, 1.6)), (.18, .5, L(-.2, -4.5, 2.6)), (.62, .82, g(-9.0, 10.2, 1.1)), (.82, .92, g(-9.5, 10.7, 1.4)), (.92, 1.06, g(-9.9, 11.1, .6))))
    return let_go(m, .1, .5, 260, throw=(5, -13, 10), flip=1)

AIRBORNE = {'look.own': 0, 'foot_l.limp': 1, 'foot_r.limp': 1, 'fist_l': .3, 'fist_r': .3, 'index_l': .25, 'index_r': .25}
def tumbling(t, pace, at, turned=0.):
    """The weapon flies beside him and turns over."""
    a = 360 * pace * t + turned; R = turn(-35 + 12 * np.sin(2 * np.pi * pace * t), a, 20); return Hold('ground', V(*at) + np.stack([.3 * np.sin(2 * np.pi * pace * t), 0 * t, .4 * np.cos(2 * np.pi * pace * t)], -1), R[:, :, 0], R[:, :, 2])
FLIGHT = V(0, 0, 8.2); BESIDE = V(1.5, -6.6, 7.4)          # so far out that no long gun goes through his arm
def legs(m, left, right):
    """Legs that carry nobody: the place of each ankle in the space of the hips, as rows or as keys (second, place)."""
    R = turn(*m.of('hips.turn').T); P = m.of('hips.place')
    for k, y in (('l', left), ('r', right)): y = curve(y, m.t) if isinstance(y, tuple) else y; m.about.setdefault('legs', []).append(y[0]); m.set(f'foot_{k}.place', P + mul(R, y)); m.set(f'foot_{k}.limp', 1.)
    return m
def flail_pose(m, p):
    """In the air he turns head over heels, once a round, and arms and legs grasp for a hold. p: how many rounds."""
    w = 2 * np.pi * p; S = np.sin; C = np.cos; m.set('hips.place', FLIGHT + np.stack([.5 * C(w), 0 * w, .45 * S(w)], -1)); m.set('hips.turn', np.stack([16 * S(w), 78 + 360 * p, 14 * S(w + .7)], -1)); m.set('back.turn', np.stack([-22 * S(2 * w + .3), -4 + 24 * C(w + .4), 12 * S(w)], -1)); m.set('neck.turn', np.stack([18 * S(w + 1), -8 + 20 * C(w + .6), 0 * w], -1))
    leg = lambda e, q: np.stack([.5 + 3.3 * S(q), e * (1.3 + .5 * C(q)), -4.9 + 1.0 * C(2 * q)], -1); legs(m, leg(1, 2 * w + .4), leg(-1, 2 * w + 3.3))
    hand = lambda e, q: Loose('chest', np.stack([1.0 + 2.0 * S(q), e * (3.4 + .7 * C(q + .8)), 2.2 + 2.0 * C(q)], -1)); return hand(1, 2 * w + .5), hand(-1, 2 * w + 3.4)
def flail(carry, seconds=.9333):
    m = begin(seconds, carry, True, AIRBORNE); p = m.t / m.seconds; l, r = flail_pose(m, p); return m.hold('hand_l', l).hold('hand_r', r).hold('weapon', tumbling(p, 1, BESIDE) if CARRY[carry]['weapon'] else None)
def blown_up(carry, seconds=.2):
    """The blast lifts him off his feet: into the first picture of `flail`."""
    f = flail(carry); m = begin(seconds, carry, False, {'look.own': 1}); c = CARRY[carry]; m.feet((c['feet'][0],), (c['feet'][1],)); w = softer(m.t / m.seconds); fast = np.sin(np.clip(m.t / m.seconds, 0, 1) * np.pi / 2)
    for n in ('hips.place', 'hips.turn', 'back.turn', 'neck.turn', 'look.own', 'foot_l.place', 'foot_r.place', 'foot_l.turn', 'foot_r.turn', 'foot_l.limp', 'foot_r.limp', 'foot_l.toe', 'foot_r.toe', 'fist_l', 'fist_r', 'index_l', 'index_r'): a, b = m.of(n), f.of(n)[0]; q = fast if n.startswith('hips') or 'limp' in n else w; m.ch[n] = a + (b - a) * (q[:, None] if a.ndim > 1 else q)
    l, r = f.holds['hand_l'][0], f.holds['hand_r'][0]; first = lambda h, K=Loose: K(h.space, h.at[0], *((h.x[0], h.z[0]) if K is Hold else ())); held_still(m, left=((.02, seconds, first(l)),), right=((.02, seconds, first(r)),)); return m.hold('weapon', c['weapon'], (.03, seconds, first(f.holds['weapon'][0], Hold))) if c['weapon'] else m
def crash(carry, seconds=1.4, way=0):
    """He comes down out of `flail`: chest first, and with such force that it throws him up once more and over his head; he strikes flat on his back, and his legs fall down last. way: in which of LIES he lies then."""
    e = LIES[way]; (ll, lr), (al, ar), face = e['hands'], e['ankles'], V(*e['neck']) * V(-1, 1, 1)
    m = begin(seconds, carry, False, AIRBORNE); f = flail(carry); k = m.key; L = lambda *a: Loose('chest', a); at0 = lambda n: f.of(n)[0]
    k('hips.place', (0, at0('hips.place')), (.06, (.5, 0, 6.3)), (.13, (1.1, 0, 1.7)), (.26, (2.2, -.1, 4.3)), (.4, (3.5, -.2, 5.7)), (.54, (4.8, -.3, 4.3)), (.68, (6.0, -.4, 1.3)), (.78, (6.6, -.4, 2.1)), (.9, (7.1, -.45, 1.0)), (1.16, (7.4, -.45, 1.0)))
    k('hips.turn', (0, at0('hips.turn')), (.13, (3, 96, 4)), (.26, (6, 140, 8)), (.4, (9, 196, 10)), (.54, (11, 244, 6)), (.68, (12, 273, 2)), (.78, (12, 264, 5)), (.9, (12, 272, 3)), (1.16, (12, 271, 3)))
    k('back.turn', (0, at0('back.turn')), (.13, (0, -26, 4)), (.26, (-8, 20, 6)), (.42, (-6, 36, 4)), (.58, (0, 18, 0)), (.7, (0, -4, 0)), (.79, (2, -12, 0)), (.92, V(0, 4, 0) + .7 * V(*e['back'])), (1.16, e['back'])); k('neck.turn', (0, at0('neck.turn')), (.13, (0, -34, 0)), (.26, (0, 26, 0)), (.46, (6, 30, 4)), (.68, (0, 34, 0)), (.79, (0, -26, 0)), (.94, V(0, 14, 0) + .45 * face), (1.21, face)); swung(m, -e['swing'], .2, .7); at = beside(m, 18 - e['swing'], 1.16)          # his face to the other side than behind a shot
    legs(m, ((0, f.about['legs'][0]), (.14, (-1.6, 1.3, -6.0)), (.28, (-2.4, 1.3, -5.2)), (.44, (2.6, 1.1, -4.4)), (.6, (4.2, 1.2, -4.4)), (.72, (4.6, 1.4, -4.2)), (.86, (2.4, 1.8 + .6 * (al[1] - 2.45), -5.6 + .6 * (6. - al[0]))), (1, (.3, al[1] - .1, -al[0])), (1.1, (-.05, al[1], .1 - al[0]))), ((0, f.about['legs'][1]), (.15, (-1.0, -1.1, -6.1)), (.3, (-2.0, -1.1, -4.6)), (.46, (3.0, -1.0, -3.4)), (.62, (4.0, -1.1, -3.9)), (.76, (4.9, -1.3, -3.6)), (.94, (2.6, -1.8 + .6 * (ar[1] + 2.45), -4.6 + .6 * (5.5 - ar[0]))), (1.1, (.1, ar[1] + .1, .1 - ar[0])), (1.18, (-.05, ar[1], .1 - ar[0])))); k('knee_r.out', (0, None), (.8, .3 * e['out'][1]), (1.15, .8 * e['out'][1])); k('knee_l.out', (0, None), (.8, 0), (1.15, .8 * e['out'][0] * (way == 1)))
    a = lambda h: f.holds[h][0].at[0]; down = lambda h, short, z: Loose('ground', at(h[0] + short, h[1], z))
    m.hold('hand_l', Loose('chest', a('hand_l')), (.0, .15, L(1.4, 3.9, 2.2)), (.16, .32, L(-.6, 4.2, 2.6)), (.36, .56, L(2.6, 3.0, 3.4)), (.56, .7, down(ll, .4, 1.2)), (.7, .79, down(ll, 0, 1.7)), (.79, .92, down(ll, 0, .6))).hold('hand_r', Loose('chest', a('hand_r')), (.0, .15, L(1.2, -3.9, 2.6)), (.16, .32, L(-1.0, -4.1, 2.0)), (.36, .56, L(1.8, -3.9, 2.6)), (.56, .7, down(lr, -1.1, 1.2)), (.7, .79, down(lr, -.5, 1.6)), (.79, .92, down(lr, 0, .6)))
    if CARRY[carry]['weapon']: w = f.holds['weapon'][0]; m.hold('weapon', Hold('ground', w.at[0], w.x[0], w.z[0]))
    x, y, yaw = e['pack']; torn_off(m, .035, beside(m, -e['swing'], 1.16)(x - 1.2, y + 2.4)[:2], yaw - 15 - e['swing'], 8.); return let_go(m, 0, 0, 60, fall=-22, throw=(9, -7 - 7 * (way == 1), 0), flip=.5)          # farther where his arm comes to lie on that side

# ---------------------------------------------------------------- out of the air
SLUNG = Hold('chest', (2.6, -1.55, -4.85), (1, .12, -.08), (.08, -.05, 1)); STRAP = Hold('weapon', (-2.48, -.95, 1.95), (0, 0, -1), (1, 0, 0)); FALL = Hold('chest', (3.4, -2.2, -2.3), (.72, .41, .52), (-.68, .43, .59)); HANGING = V(-.1, 0, 7.2)
def free_fall(carry, seconds=1.2):
    """He falls face ahead, rolls from side to side and rows with arms and legs."""
    m = begin(seconds, carry, True, AIRBORNE if 'hang_free' in CARRY[carry] else {**AIRBORNE, **GRASPS}); p = m.t / m.seconds; w = 2 * np.pi * p; S, C = np.sin, np.cos; m.set('hips.place', V(0, 0, 7.0) + np.stack([.3 * C(w), .7 * S(w), .55 * S(w + 1)], -1)).set('hips.turn', np.stack([7 * S(w), 70 + 9 * C(w), 15 * S(w + .6)], -1)).set('back.turn', np.stack([-12 * S(w), -20 + 8 * C(w + .8), 8 * S(w)], -1)).set('neck.turn', np.stack([14 * S(w + .5), -30 + 6 * C(w), 0 * w], -1))
    leg = lambda e, q: np.stack([-1.6 + 2.3 * S(q), e * (1.5 + .4 * C(q)), -4.7 + .7 * C(q)], -1); legs(m, leg(1, w * 2), leg(-1, w * 2 + 2.6)); arm = lambda e, q: Loose('chest', np.stack([1.0 + 1.9 * S(q), e * (3.7 + .5 * C(q)), 2.7 + 2.0 * C(q)], -1)); m.hold('hand_l', arm(1, 2 * w))
    c = CARRY[carry]; return m.hold('weapon', None if 'hang_free' in c else moved(c.get('fall', FALL), np.stack([.35 * S(w), 0 * w, .5 * C(w)], -1), turn(3 * S(w), 2 * C(2 * w), 3 * C(w)))).hold('hand_r', arm(-1, 2 * w + 2.2) if 'hang_free' in c else c.get('strap', STRAP))
GRASPS = {'fist_r': .9, 'index_r': .85}                                                                     # the right hand round what it carries
RISER = Loose('chest', (.45, 2.35, 5.75))
def hang_pose(m, p):
    w = 2 * np.pi * p; S, C = np.sin, np.cos; m.set('hips.place', HANGING + np.stack([.22 * S(w), .16 * S(w + 1.1), 0 * w], -1)).set('hips.turn', np.stack([5 * S(w + .4), -7 - 3.5 * S(w), 3 * S(w + 1.1)], -1)).set('back.turn', np.stack([0 * w, 5 + 1 * S(w - .7), 0 * w], -1)).set('look.turn', np.stack([14 * S(w + .2), 20 + 4 * C(w), 0 * w], -1)).set('look.own', .8)
    at = lambda e, a, q: np.stack([.75 + a + .95 * S(q), .85 * e + .2 * C(q), 1.3 + .3 * a + .3 * C(q)], -1); m.set('foot_l.place', at(1, .35, w - .7)).set('foot_r.place', at(-1, -.45, w - 1.1)).set('foot_l.limp', .9).set('foot_r.limp', .9)
def hang(carry, seconds=2.1333):
    """Below the parachute: he swings a little, his left hand on the riser, and looks where he will come down."""
    m = begin(seconds, carry, True, {**AIRBORNE, 'fist_l': .9, **GRASPS}, air=True); hang_pose(m, m.t / m.seconds); c = CARRY[carry]; return m.hold('weapon', None if 'hang_free' in c else c.get('slung', SLUNG)).hold('hand_l', RISER).hold('hand_r', c.get('strap', STRAP))
def hang_dead(carry, seconds=2.1333):
    """Shot below his parachute: he hangs in its straps, his head on his breast and arms and legs straight down, and sways on. Only what he has in his right hand he holds yet."""
    m = begin(seconds, carry, True, {**AIRBORNE, 'fist_l': .35, 'index_l': .3, **(GRASPS if CARRY[carry]['weapon'] else {})}, air=True); w = 2 * np.pi * m.t / m.seconds; S, C = np.sin, np.cos; hang_pose(m, m.t / m.seconds); c = CARRY[carry]
    m.set('hips.turn', rows(8 * S(w + .4), -2 - 3.5 * S(w), 5 * S(w + 1.1))).set('back.turn', rows(0, 17 + 2 * S(w - .9), 4 * S(w))).set('look.own', 0.).set('neck.turn', rows(8 * S(w - .6), 42 + 4 * S(w - 1.2), 10 + 5 * S(w - .8)))
    for k, e in SIDES.items(): m.set(f'foot_{k}.place', rows(-.35 + .25 * e + .55 * S(w - 1.1 - .3 * e), .72 * e + .25 * C(w - .9), .95 + .08 * C(w + e))).set(f'foot_{k}.limp', 1.)
    limp = lambda e: Loose('chest', rows(1.35 + .45 * S(w - .8), e * (2.15 + .12 * C(w)), -2.75)); return m.hold('weapon', None if 'hang_free' in c else c.get('slung', SLUNG)).hold('hand_l', limp(1)).hold('hand_r', limp(-1) if 'hang_free' in c else c.get('strap', STRAP))
def die_landed(carry, seconds=1.9):
    """What the parachute sets down is dead: his knees fold, he sits down on them, and his trunk goes over ahead and to the left, face to the ground."""
    b = hang_dead(carry); c = CARRY[carry]; m = hands_open(begin(seconds, carry, False, {'look.own': 0., 'foot_l.limp': 1., 'foot_r.limp': 1.})); k = m.key; at0 = lambda n: b.of(n)[0]; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); end = seconds
    k('hips.place', (0, at0('hips.place')), (.10, (-.2, 0, 6.6)), (.30, (-.5, .1, 4.3)), (.42, (-.7, .2, 3.3)), (.52, (-.7, .2, 3.5)), (.72, (-.5, .5, 2.9)), (.96, (.5, 1.1, 1.5)), (1.06, (.6, 1.2, 1.75)), (1.22, (.7, 1.25, 1.1)), (end, (.7, 1.25, 1.1)))
    k('hips.turn', (0, at0('hips.turn')), (.12, (4, 6, 2)), (.32, (8, 12, -2)), (.44, (10, 8, -4)), (.72, (16, 38, -14)), (.96, (26, 78, -22)), (1.06, (26, 74, -18)), (1.22, (28, 84, -24)), (end, (28, 84, -24)))
    k('back.turn', (0, at0('back.turn')), (.14, (0, 12, 0)), (.34, (0, 34, 0)), (.46, (0, 42, -4)), (.72, (4, 36, -10)), (.96, (6, 2, -4)), (1.08, (6, 12, -4)), (1.26, (8, 2, -6)), (end, (8, 2, -6))); k('neck.turn', (0, at0('neck.turn')), (.16, (0, 20, 6)), (.40, (4, 46, 4)), (.72, (0, 30, 0)), (.98, (-10, -20, 0)), (1.12, (-28, 6, 0)), (1.4, (-38, -4, 0)), (end, (-38, -4, 0)))
    legs_ = lambda e, y: ((0, at0(f"foot_{'l' if e > 0 else 'r'}.place")), (.10, (-.15, .75 * e, .9)), (.34, (-1.0, 1.05 * e, .85)), (.48, (-1.9, 1.1 * e, .8)), (.9, (-3.2, y, .8)), (1.02, (-4.4, y, 1.7)), (1.2, (-5.0, y, .75)), (end, (-5.0, y, .72)))
    for h, e, y in (('l', 1, 1.3), ('r', -1, -1.9)): m.ch[f'foot_{h}.place'] = curve(legs_(e, y), m.t); k(f'knee_{h}.out', (0, 0), (.45, 16), (1.2, 26 if e > 0 else 12), (end, 26 if e > 0 else 12))
    m.hold('weapon', c.get('slung', SLUNG) if c['weapon'] else None).hold('hand_l', Loose('chest', b.holds['hand_l'][0].at[0]), (.2, .46, L(1.5, 3.1, -2.3)), (.6, .96, g(5.2, 5.2, .9)), (1.04, 1.22, g(5.6, 5.5, .5))).hold('hand_r', Loose('chest', (1.35, -2.15, -2.75)) if 'hang_free' in c else c.get('strap', STRAP), (.1, .46, L(1.5, -3.1, -2.2)), (.62, 1.0, g(4.9, -.7, .9)), (1.06, 1.26, g(5.1, -1.0, .5)))
    return let_go(m, .14, .2, -30, throw=(0, -12, 2))
def chute_opens(carry, seconds=1.5):
    """Out of `free_fall` into `hang`: the straps tear him upright, his legs swing through."""
    a, b = free_fall(carry), hang(carry); m = begin(seconds, carry, False, {**AIRBORNE, **GRASPS}, air=True); t = m.t; w = softer((t - .12) / .42); hang_pose(m, t / b.seconds - seconds / b.seconds)
    for n in ('hips.place', 'hips.turn', 'back.turn', 'neck.turn', 'look.turn', 'look.own', 'foot_l.place', 'foot_r.place', 'foot_l.turn', 'foot_r.turn', 'foot_l.limp', 'foot_r.limp', 'fist_l', 'index_l'): x, y = a.of(n)[0], (m.of(n) if n in m.ch else b.of(n)[0]); q = w if n != 'fist_l' else soft((t - .5) / .3); m.ch[n] = x + (y - x) * (q[:, None] if np.ndim(x) else q)
    sw = knock(t, .3, .95, .28) * (t > .3); m.add('hips.turn', np.stack([5 * sw, -25 * sw, 8 * sw], -1)).add('foot_l.place', np.stack([5.4 * sw, 0 * t, 1.6 * np.abs(sw)], -1)).add('foot_r.place', np.stack([4.1 * sw, 0 * t, 1. * np.abs(sw)], -1)).add('hips.place', np.stack([.5 * sw, 0 * t, 2. * knock(t, .22, 1.8, .4)], -1)); fl = a.holds['hand_l'][0]
    c = CARRY[carry]; m.hold('hand_l', Loose('chest', fl.at[0]), (.35, .75, RISER))
    if 'hang_free' in c: return m.hold('hand_r', Loose('chest', a.holds['hand_r'][0].at[0]), (.4, .85, c['strap']))
    fw = a.holds['weapon'][0]; return m.hold('weapon', Hold('chest', fw.at[0], fw.x[0], fw.z[0]), (.15, .7, c.get('slung', SLUNG))).hold('hand_r', c.get('strap', STRAP))
SET_DOWN = Hold('ground', (2.6, -3.1, 3.72), (1, -.06, 0))                                                         # the heavy case strikes the ground before he does, stands there, and he leans on its handle
def touch_down(carry, seconds=2.):
    """He strikes the ground: his knees give way, he pitches ahead into a long step, catches himself there, and comes up again with the weapon where it belongs."""
    b = hang(carry); m = begin(seconds, carry, air_until=.13); k = m.key; (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']; c = CARRY[carry]; h0 = lambda n: b.of(n)[0]
    k('hips.place', (0, h0('hips.place')), (.07, (-.1, 0, 6.5)), (.2, (.4, 0, 5.0)), (.36, (1.9, -.05, 5.2)), (.5, (2.5, -.05, 4.75)), (.66, (2.3, -.05, 5.1)), (.95, (1.1, -.05, 6.3)), (1.2, (.1, -.05, 7.3)), (1.5, None), (seconds, None)); k('hips.turn', (0, h0('hips.turn')), (.07, (-2, 4, 0)), (.22, (-4, 30, 3)), (.5, (-10, 38, 4)), (.68, (-12, 28, 3)), (.95, (-14, 14, 1)), (1.45, None)); k('back.turn', (0, h0('back.turn')), (.08, (0, 8, 0)), (.26, (0, 34, 3)), (.52, (-8, 30, 4)), (.7, (-6, 18, 3)), (1.0, (2, 10, 0)), (1.25, (2, -6, 0)), (1.6, None)); k('look.turn', (0, h0('look.turn')), (.22, (0, 44, 0)), (.5, (0, 30, 6)), (.7, (4, 2, 0)), (.95, (34, 2, 0)), (1.3, (-22, 2, 0)), (1.65, (4, 2, 0)), (seconds, None)); k('look.own', (0, .8), (.5, 1))
    m.feet(((.35, .8, 8), (.16, .42, 4.9, 1.05, 6, .6), (.86, 1.24, lx, ly, la, .5)), ((-.05, -.8, -8), (1.2, 1.5, rx, ry, ra, .3)), dict(l=[(0, 12), (.1, 0), (.42, -8), (.5, 0), (1.4, 0)], r=[(0, 12), (.1, 0), (.24, 22), (.45, 52), (.66, 50), (.95, 20), (1.2, 4), (1.5, 0)])); q = soft(1 - m.t / .1)[:, None]
    for f in ('foot_l', 'foot_r'): m.ch[f + '.place'] += (b.of(f + '.place')[0] - m.ch[f + '.place'][0]) * q; m.ch[f + '.limp'] = .9 * q[:, 0]
    down = (3.0, -3.1, -.3) if c.get('strap', STRAP).x[2] < -.9 else (3.6, -2.6, -.4); ahead = level(m, Hold('chest', down), rows(0, 0, 0), 0, 0 if down[0] == 3. else 35)          # while he crouches it is ahead of his right knee, a long gun's mouth to the ground before him
    return m.hold('weapon', *((None,) if 'hang_free' in c else (c.get('slung', SLUNG), (.0, .28, SET_DOWN), (.56, 1.05, c['weapon'], (0, -.5, 0))) if carry == 'case' else (c.get('slung', SLUNG), (.03, .24, ahead), (.6, 1.4, c['weapon'], (.5, 0, .2))))).hold('hand_l', RISER, (.04, .3, Loose('chest', (2.6, 3.4, .6))), (.3, .52, Loose('chest', (.4, 4.0, -.6))), (.6, .95, Loose('chest', (2.2, 2.6, -1.2))), (1.0, 1.6, c['left'])).hold('hand_r', c.get('strap', STRAP), (.7, 1.15, c['right'])).key('fist_l', (0, .9), (.2, .25), (1.2, .3), (1.55, None))

def both_hands(make):
    """Below the parachute the right hand does what the left one does: both are on the lines, for who has nothing in them."""
    def made(carry):
        m = make(carry); first, then = m.holds['hand_l']; over = lambda h: Loose(h.space, h.at * V(1, -1, 1)); m.holds.pop('weapon', None); m.hold('hand_r', over(first), *((a, b, over(h)) for a, b, h, *_ in then))
        for h in ('fist', 'index'): m.ch[h + '_l'] = np.maximum(m.of(h + '_l'), .85 * soft((m.of('fist_l') - .6) / .25)); m.ch[h + '_r'] = m.of(h + '_l').copy()
        return m
    return made

def the_other_way(make):
    """The same to the other side, for who has nothing in his hands: left is right."""
    def made(carry):
        m = make(carry); hasattr(m, 'W') or m.solve(); K, M = SKELETON, np.diag([1., -1, 1]); swap = lambda n: n.replace('_l', '_#').replace('_r', '_l').replace('_#', '_r'); W = {}
        for b in K.names:
            q = K.parent[b]
            if abs(K.place[swap(b)][1] + K.place[b][1]) < 1e-3 and b not in ('weapon', 'load', 'other', 'muzzle'): p, R = m.W[swap(b)]; W[b] = (p @ M, M @ R @ M)
            else: p, R = m.local[b]; W[b] = (W[q][0] + mul(W[q][1], p), W[q][1] @ R)
        m.ch = {swap(k): v * (V(1, -1, 1) if k.endswith('.place') else V(-1, 1, -1) if k.endswith('.turn') else 1) for k, v in m.ch.items()}; m.W = W; return m.place_bones()
    return made

# ---------------------------------------------------------------- what he does while he waits. All begin and end as `stand` does, so each may follow each.
def waiting(carry, seconds):
    m = begin(seconds, carry, True); c = CARRY[carry]; m.feet((c['feet'][0],), (c['feet'][1],)); breathe(m); return m
def row(m, *keys): return curve(keys, m.t)
SIDE = Loose('chest', (.15, 2.75, -2.55))                                                                     # an arm that hangs
def look_about(carry, seconds=6.5):
    """He takes the left hand off, looks to the left and then over the right shoulder, and his weight goes from one leg to the other."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0)
    m.add('look.turn', row(m, (0, o), (.35, o), (1.0, (46, 1, -3)), (2.2, (52, 2, -3)), (3.1, (-34, 0, 3)), (4.4, (-44, 3, 3)), (5.3, (6, 1, 0)), (6.5, o))); m.add('back.turn', row(m, (0, o), (.5, o), (1.25, (11, 0, 0)), (2.3, (12, 0, 0)), (3.35, (-11, 0, 0)), (4.5, (-13, 0, 0)), (5.5, o), (6.5, o)))
    m.add('hips.place', row(m, (0, o), (.5, o), (1.4, (0, .34, -.03)), (2.6, (0, .36, -.03)), (3.6, (0, -.06, -.02)), (5.2, o), (6.5, o))).add('hips.turn', row(m, (0, o), (.6, o), (1.5, (5, 0, -5)), (2.7, (5, 0, -5)), (3.7, (-5, 0, 1)), (4.6, (-5, 0, 1)), (5.6, o), (6.5, o)))
    held_still(m, left=((.3, 1.1, SIDE, (.1, .6, 0)), (4.9, 5.9, c['left'], (.1, .6, 0)))); return m.key('fist_l', (0, None), (.3, None), (.9, .35), (5.1, .3), (5.8, None), (seconds, None)).key('index_l', (0, None), (.3, None), (.9, .25), (5.1, .25), (5.8, None), (seconds, None))
def shift_weight(carry, seconds=3.6):
    """What he carries is heavy: he goes down a little, throws it up and catches it higher on the shoulder, and steps from one foot to the other."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); up = row(m, (0, 0), (.55, 0), (.85, -.25), (1.05, .55), (1.22, .1), (1.4, -.12), (1.7, 0), (seconds, 0))[:, 0]
    m.add('hips.place', row(m, (0, o), (.4, o), (.85, (0, 0, -.5)), (1.06, (0, 0, .03)), (1.3, (0, 0, -.24)), (1.6, (0, 0, -.02)), (2.3, (0, .3, -.03)), (2.9, (0, .1, 0)), (seconds, o))).add('back.turn', row(m, (0, o), (.4, o), (.85, (0, 6, 0)), (1.06, (0, -4, 0)), (1.32, (0, 3, 0)), (1.7, o), (seconds, o))).add('look.turn', row(m, (0, o), (.4, o), (.9, (-12, 5, 3)), (1.3, (-10, 3, 3)), (1.9, o), (seconds, o)))
    m.add('shoulder_r', np.stack([14 * up, 0 * up], -1)); held_still(m); return m.hold('weapon', moved(c['weapon'], np.stack([0 * up, 0 * up, .75 * np.maximum(up, -.1)], -1), turn(0, -7 * up, 0)))
def helmet(carry, seconds=4.6):
    """The left hand goes up to the edge of what he wears on his head and sets it right."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); push = row(m, (0, 0), (1.3, 0), (1.5, 1), (1.72, .1), (1.95, .9), (2.3, 0), (seconds, 0))[:, 0]
    at = np.stack([1.15 - .18 * push, .95 - .1 * push, 1.45 + .12 * push], -1); m.add('look.turn', row(m, (0, o), (.3, o), (1.1, (3, 15, 4)), (2.3, (3, 13, 4)), (3.2, (12, -1, 0)), (4., (4, 0, 0)), (seconds, o)) + np.stack([0 * push, 5 * push, -2 * push], -1)).add('back.turn', row(m, (0, o), (.3, o), (1.2, (3, 3, 0)), (2.5, (2, 2, 0)), (3.4, o), (seconds, o)))
    free = Loose('chest', (2.1, 2.3, .6)); held_still(m, left=((.25, .7, free, (.3, .4, 0)), (.65, 1.2, Hold('head', at, (-.25, -.75, .6), (-.85, .1, -.35)), (.3, .2, 0)), (2.45, 2.9, free), (2.85, 3.5, c['left'], (.3, .3, 0)))); return m.key('fist_l', (0, None), (.3, None), (1.0, .35), (2.5, .35), (3.3, None), (seconds, None)).key('index_l', (0, None), (.3, None), (1.0, .2), (2.5, .2), (3.3, None), (seconds, None))
def hurt(carry, seconds=.5):
    """A blow that does not fell him."""
    m = begin(seconds, carry); c = CARRY[carry]; m.feet((c['feet'][0],), (c['feet'][1],)); a = knock(m.t, 0, 1.9, .55) * soft((seconds - m.t) / .15); b = knock(m.t, .03, 1.6, .6) * soft((seconds - m.t) / .15)
    m.add('back.turn', np.stack([-15 * a, -11 * a, 6 * a], -1)).add('hips.place', np.stack([-.3 * b, -.1 * b, -.3 * b], -1)).add('hips.turn', np.stack([-5 * b, 3 * b, 0 * b], -1)).add('look.turn', np.stack([10 * b, 14 * b, -6 * b], -1)).add('shoulder_l', np.stack([12 * a, 8 * a], -1)).add('shoulder_r', np.stack([8 * a, -8 * a], -1)); return held_still(m)

# ---------------------------------------------------------------- the rifle. Its space: x to the mouth, z up, 0 in the grip
def carried(name, lie, ease, ease_feet, weapon, left, right, rest, aim, aim_feet, eye, run, walk=None, **more):
    """One way to carry something: how he stands with it, how he aims, how he runs."""
    CARRY[name] = dict(base=ease, feet=ease_feet, weapon=weapon, left=left, right=right, lie=lie, rest=rest, aim=aim, aim_feet=aim_feet, sight=to_sight(aim, aim_feet, V(*eye)), run=run, walk=walk or weapon, **more)
IN_SIGHT = (-1.55, .16, 1.32)                                                                              # his right eye over the stock. With each `aim` from the shoulder the butt lies in its pocket: trunk nearly square behind it, the shoulder up and ahead, the head down on the stock
RIFLE_HANDS = dict(left=Hold('weapon', (2.6, .02, .3), (-.15, -.97, -.1), (.95, .15, .25)), right=Hold('weapon', (0, 0, 0), (.95, .3, 0), (-.12, 0, 1)))
carried('rifle', {'load': (1.0, 0, -.35), 'muzzle': (6, 0, .58), 'ends': (6.9, -2.7, .3)}, {'hips.place': (-.05, -.14, 7.6), 'hips.turn': (-8, 0, 2), 'back.turn': (2, 2, -2), 'look.turn': (5, 2, 0), 'elbow_r': (-.25, -1, -.25), 'elbow_r.own': .25}, EASE_FEET,
    Hold('chest', (1.65, -.74, -.8), (.72, .54, -.42), (.3, .25, .92)), rest=(88, .35), **RIFLE_HANDS,
    aim={'hips.place': (.2, -.05, 6.75), 'hips.turn': (-29, 8, 0), 'back.turn': (11, 14, 1), 'look.turn': (0, 15, 26), 'shoulder_r': (12, -11), 'elbow_r': (-.3, -.9, -.45), 'elbow_l': (.1, .35, -.95), 'knee_r.out': 8}, aim_feet=((2.25, .85, -4), (-2.05, -1.05, -50)), eye=IN_SIGHT, aim_left=Hold('weapon', (2.3, .04, .28), (.5, -.8, .4), (.8, .6, .1)), strap=RIFLE_HANDS['right'], slung=Hold('chest', (.95, -2.75, -2.75), (.74, -.1, -.66), (.66, .1, .74)), fall=Hold('chest', (3.0, -2.6, -.3), (.84, .1, .53), (-.5, .5, .7)),
    run=Hold('chest', (1.75, -1.0, -.5), (.5, .78, .38), (-.3, -.1, .95)))
def bounced(h, w, much=1.): return moved(h, much * np.stack([.05 * np.cos(2 * w - 1.2), .09 * np.cos(w - .6), .17 * np.cos(2 * w - 2.0)], -1), turn(2.4 * much * np.cos(w), 2.2 * much * np.cos(2 * w - 1.6), 1.5 * much * np.cos(w - .8)))
def hands_on(m, c, aims=False): return m.hold('hand_l', c.get('aim_left', c['left']) if aims else c['left']).hold('hand_r', c.get('aim_right', c['right']) if aims else c['right'])
def stand(carry, seconds=5.): return held_still(waiting(carry, seconds))
def aim(carry, seconds=4., loop=True):
    c = CARRY[carry]; m = Move(seconds, loop, c['aim'], c['lie'], carry=carry).feet((c['aim_feet'][0],), (c['aim_feet'][1],)); breathe(m, .5, sway=.45); m.about |= {'butt': V(c['lie']['ends'][1], 0, .25)} if carry in ('rifle', 'bayonet', 'long') else {}; return hands_on(m.hold('weapon', c['sight']), c, True)
def swinging(w, e, way, much=1., wide=0.):
    """An empty hand while he goes: ahead when the other foot is."""
    a = .5 - .5 * np.cos(w + (0 if e > 0 else np.pi) - .15); a = .5 + (a - .5) * much
    if way == 'run': return Loose('chest', np.stack([-1.55 + 3.9 * a, e * (2.55 - 1.35 * a), -1.35 + 1.25 * a ** 2 + .5 * (1 - a) ** 2], -1))
    return Loose('chest', np.stack([-1.05 + 2.7 * a, e * (2.5 + wide - .5 * a), -2.75 + .75 * a ** 2 + .15 * (1 - a) ** 2], -1))
def spread(h, e, far): return h if far is None else Loose(h.space, h.at + V(far[0], e * far[1], far[2]))          # the arms stand off from him
def going(f, carry, way, **k):
    c = CARRY[carry]; m, (w, c1, c2) = f(**({**c.get('sprint' if way == 'run' else 'gait', {}), **k})); m.about['carry'] = carry; m.lie.update({a: V(*b) for a, b in c['lie'].items()}); free = c.get('swing', '')
    if 'elbow_r.own' in c['base']: m.set('elbow_r', (-.3, -1, .1) if way == 'run' else c['base']['elbow_r']).set('elbow_r.own', .4 if way == 'run' else c['base']['elbow_r.own'])          # outside of the stock
    for h, e in SIDES.items():
        if h in free: m.set(f'elbow_{h}', (-.95, .22 * e, -.3) if way == 'run' else (-.9, .3 * e, -.5)).hold(f'hand_{h}', spread(swinging(w, e, way), e, c.get('spread') if way == 'run' else None)).set(f'fist_{h}', max(.5, c['base'][f'fist_{h}'])).set(f'index_{h}', max(.45, c['base'][f'index_{h}']))
    if free: m.hold('weapon', c['weapon'] if 'r' in free else bounced(c[way], w)); return m if 'r' in free else m.hold('hand_r', c['right'])
    return hands_on(m.hold('weapon', bounced(c[way], w, 2.5 if way == 'run' else .8)), c)
def run(carry, **k): return going(running, carry, 'run', **k)
def walk(carry, **k): return going(walking, carry, 'walk', **k)
def run_across(carry):
    """With a long launcher: both hands hold it across him, its tail high over the right shoulder and the red tip low on his left, and it stays so while his shoulders turn below it. So one sees its whole length, from wherever one looks."""
    m = run(carry); w = 2 * np.pi * m.t / m.seconds; m.about['side'] = 0.; return m.hold('weapon', level(m, CARRY[carry]['run'], rows(0, .09 * np.cos(w - .6), .15 * np.cos(2 * w - 2.0)), 60 + 2 * np.cos(w), 30 + 2.5 * np.cos(2 * w - 1.6), 16, .3))
def snap(t, at=0., rise=.034, hold=.02, fall=.1):
    """A blow: nearly all of it is there in the first picture, it stays as long as `hold`, and goes back softly."""
    s = t - at; x = np.clip(s / rise, 0, 1); return (1 - (1 - x) ** 2) * (1 - soft((s - rise - hold) / fall))
def rows(*a): return np.stack(np.broadcast_arrays(*a), -1)
FOLLOW = .4
def level(m, h, off, yaw=0., pitch=0., roll=0., follow=0., about_=(0, 0, 0)):
    """The weapon rides on his chest and yet stays on its line: where it lies is said in the space of the chest, its turn in that of the ground (pitch below 0: the mouth goes up). So one sees a push along the barrel and not a man who is knocked about. follow: how much of the chest's turning to the side the weapon goes along with. about_: the point of it that stays where it is on him, the butt in his shoulder."""
    deg = lambda a: turn(*a.T); b = m.of('back.turn'); C = deg(m.of('hips.turn')) @ deg(b * .45) @ deg(b * .55); side = np.degrees(np.arctan2(C[:, 1, 0], C[:, 0, 0])); R = back(C) @ turn(yaw + follow * (side - m.about.setdefault('side', side[0])), pitch, roll); z = unit(h.z); y = unit(np.cross(z, h.x)); return Hold('chest', h.at + off + np.stack([np.cross(y, z), y, z], -1) @ V(*about_) - mul(R, V(*about_)), R[:, :, 0], R[:, :, 2])
def shot(carry, seconds=.8, gun=.6, mouth=12., lean=12., twist=9., duck=10., hips=.4, dip=.2, hold=.1, fall=.5, rattle=0., rides=None):
    """One shot, and the whole man takes it: the weapon is thrown straight back in the first picture, shoulder and chest give way behind it, his head goes down onto it, hips and the knee behind catch the rest. The body stays back for `hold`, so that three shots, each of which begins this anew, are one burst that he leans into.
    gun, hips, dip: how far these are thrown back, and how far he goes into his knees. mouth, lean, twist, duck: degrees of the barrel, the chest, its right shoulder, the head. rattle: the weapon shakes on, as one with many barrels does. rides: how much of its turning up goes round the butt and not round the grip: 1, and the butt does not leave the shoulder."""
    m = aim(carry, seconds, False); t = m.t; k = snap(t, 0, .034, .02, .14); a = snap(t, 0, .06, hold, fall); b = snap(t, .01, .11, hold * .8, fall * .9); h = snap(t, 0, .05, .06, .34); r = rattle * np.cos(np.pi * RATE * t) * soft(t * RATE) * (1 - soft((t - .2) / .3)); up_ = mouth * (.7 * k + .3 * a) - .3 * mouth * snap(t, .2, .12, .02, .3)
    m.add('back.turn', rows(-twist * a, -lean * a, .25 * lean * a)).add('look.turn', rows(-.3 * duck * h, .8 * duck * h, .5 * duck * h)).add('hips.turn', rows(-.3 * twist * b, -.2 * lean * b, 0)).add('hips.place', rows(-hips * b, 0, -dip * snap(t, .03, .14, hold * .5, fall)))
    m.add('shoulder_r', rows(4 * k, -14 * k)).add('shoulder_l', rows(2 * k, 4 * k)); return m.hold('weapon', level(m, CARRY[carry]['sight'], rows(-gun * (.75 * k + .25 * a) - .5 * r, .3 * r - .35 * (gun > 1) * k, .1 * k + .4 * r), 0, -up_ - 3 * r, .2 * up_, about_=V(*m.about.get('butt', (0, 0, 0))) * (min(1, 9 / mouth) if rides is None else rides)))
def new_magazine(carry, seconds=3.):
    """In the quiet: the left hand takes the magazine out, puts it away at the belt, takes a full one there, sets it in and strikes it home."""
    m = waiting(carry, seconds); c = CARRY[carry]; T = seconds; f = T / 3.; s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; t = m.t / f; r = lambda *q: curve([(a * f, b) for a, b in q], m.t); o = (0, 0, 0); H = Hold; lie = V(*c['lie']['load'])
    hit = knock(m.t, 2.0 * f, 3., .5); m.add('look.turn', r((0, o), (.35, (6, 24, 4)), (1.0, (8, 28, 4)), (2.1, (6, 25, 4)), (2.6, (2, 4, 0)), (3., o))).add('back.turn', r((0, o), (.4, (3, 6, 0)), (2.1, (3, 6, 0)), (2.7, o), (3., o))).add('hips.place', r((0, o), (.5, (0, .05, -.12)), (2.1, (0, .05, -.12)), (2.7, o), (3., o)))
    up = H('chest', (1.95, -.95, -.35), (.72, .55, .42), (-.35, -.35, .85)); m.hold('weapon', c['weapon'], *s_((.05, .45, moved(up, np.stack([0 * hit, 0 * hit, .1 * hit], -1), turn(0, -2. * hit, 0))), (2.3, 2.85, c['weapon'])))
    take = lambda b: H(b, (0, .05, -.1), (.35, -.9, .2), (.1, .2, 1)); belt = H('hips', (1.5, 1.5, .5), (.1, -.3, -1), (.3, 1, 0)); belt2 = H('hips', (1.5, 1.35, .55), (.1, -.3, -1), (.3, 1, 0)); PICK = H('hips', (1.5, 1.6, .75), (.3, -.3, -.9), (.9, .35, .2)); m.key('elbow_l', (0, None), (.6 * f, (-.1, 1, -.3)), (1.7 * f, (-.1, 1, -.3)), (2.5 * f, None), (T, None))
    free = H('weapon', lie); below = H('weapon', lie + V(-.1, .1, -1.0), (1, 0, .12)); m.hold('load', free, *s_((.62, .78, below), (.78, 1.1, belt), (1.14, 1.16, belt2), (1.3, 1.72, below), (1.72, 1.98, free))).set('load.size', 1. - soft((t - 1.04) / .1) * (t < 1.16) - (1 - soft((t - 1.2) / .08)) * (t >= 1.16))          # the old one is gone at his belt, and the new one is the same thing
    m.hold('hand_l', c['left'], *s_((.2, .58, take('load'), (.2, .2, -.5)), (1.06, 1.14, PICK), (1.18, 1.26, take('load')), (2.0, 2.14, H('weapon', lie + V(0, .05, -1.2), (.3, -.9, .3), (.3, .3, .9))), (2.14, 2.24, H('weapon', lie + V(0, .05, -.72), (.3, -.9, .3), (.3, .3, .9))), (2.3, 2.75, c['left']))); return hands_right(m, c)
def hands_right(m, c): return m.hold('hand_r', c['right'])

# ---------------------------------------------------------------- the other ways to carry something
LONG = {**CARRY['rifle']}
HUNTER_FEET = ((1.95, .75, 6), (-2.15, -1.05, -40))          # bent over a long step, as one who goes after game and has stopped to listen
carried('long', {'load': (.85, 0, -.1), 'muzzle': (8, 0, .6), 'ends': (8.7, -3, .3)}, {'hips.place': (-.25, -.1, 7.0), 'hips.turn': (-12, 12, 2), 'back.turn': (4, 33, -2), 'look.turn': (10, 3, 0), 'elbow_r': (-.25, -1, -.25), 'elbow_r.own': .25}, HUNTER_FEET,
    Hold('chest', (1.8, -1.15, -1.25), (.3, .7, .65), (-.2, -.65, .7)), left=Hold('weapon', (2.35, .02, .25), (-.15, -.95, .3), (1, .05, .05)), right=Hold('weapon', (0, 0, 0), (.98, -.1, .1), (.5, .2, .8)), aim_right=RIFLE_HANDS['right'], rest=(88, .35),
    aim={**CARRY['rifle']['aim'], 'hips.place': (-.25, -.15, 6.5), 'hips.turn': (-40, 13, 0), 'back.turn': (0, 18, 0), 'look.turn': (0, 11, 21), 'shoulder_r': (3, -10), 'knee_l.out': 10, 'knee_r.out': 16}, aim_feet=((2.55, 1.15, 0), (-2.35, -1.45, -58)), eye=(-1.35, .16, 1.42), aim_left=Hold('weapon', (2.2, .04, .2), (.5, -.8, .4), (.8, .6, .1)),
    run=Hold('chest', (1.75, -1.1, -.6), (.42, .74, .52), (-.4, -.1, .9)), strap=RIFLE_HANDS['right'], slung=Hold('chest', (.95, -2.75, -2.75), (.74, -.1, -.66), (.66, .1, .74)), fall=Hold('chest', (3.0, -2.6, -.3), (.84, .1, .53), (-.5, .5, .7)))
# a launcher with both grips below it, one behind the other: rocket launchers of the east. The rocket in its mouth is the `load`
RPG_AIM = {'hips.place': (-.05, -.1, 7.25), 'hips.turn': (-32, 4, 0), 'back.turn': (4, 8, 1), 'look.turn': (0, 5, 12), 'elbow_r': (-.1, -.75, -.7), 'elbow_l': (.1, .4, -.9), 'knee_l.out': 6, 'knee_r.out': 10}; RPG_FEET = ((1.9, .95, -4), (-1.75, -1.1, -46))
RPG_ON_SHOULDER = seen_from(EASE, EASE_FEET, 'chest', (2.0, -1.75, 11.95), (1, .05, -.27), (.25, -.1, 1))          # its tail high behind his head, its mouth low: so one sees the whole tube from above, also while he goes and runs
carried('rpg', {'load': (4.2, 0, .62), 'muzzle': (5.3, 0, .62), 'ends': (7.1, -7.9, .4)}, EASE, EASE_FEET, RPG_ON_SHOULDER,
    left=Hold('weapon', (1.3, 0, -.05), (.75, -.65, 0), (-.25, 0, .97)), right=Hold('weapon', (0, 0, -.05), (.9, .45, 0), (-.2, 0, .98)), rest=(80, 1.), aim=RPG_AIM, aim_feet=RPG_FEET, eye=(-1.1, .95, 1.15), run=Hold('chest', (2.85, .6, 2.0), (.66, .71, -.19), (.35, -.05, 1)),          # as in `run_across`
    strap=Hold('weapon', (-.6, 0, 1.3), (0, 0, -1), (1, 0, 0)), slung=Hold('chest', (1.2, -3.0, -4.1), (1, -.12, -.06), (.06, 0, 1)), fall=Hold('chest', (3.2, -2.5, -1.2), (.1, .8, .6), (-.95, -.1, .3)))
# a heavy gun that is fired from the hip
carried('hip', {'load': (.9, 0, -.5), 'muzzle': (5.2, 0, .2), 'ends': (7.4, -1.1, .5)}, {'hips.place': (-.05, -.1, 7.55), 'hips.turn': (-14, 0, 1), 'back.turn': (-4, 1, -1), 'look.turn': (4, 1, 0), 'elbow_r': (-.3, -1, -.3), 'elbow_r.own': .2}, EASE_FEET,
    Hold('chest', (1.6, -1.75, -1.75), (.6, .62, .5), (-.5, -.15, .85)), left=Hold('weapon', (1.7, .15, 1.0), (.2, -1, -.2), (1, .2, .1)), right=Hold('weapon', (0, 0, 0), (.93, .35, -.1), (.3, .32, .9)), aim_right=RIFLE_HANDS['right'], rest=(60, .5),
    aim={'hips.place': (-.1, -.1, 6.9), 'hips.turn': (-30, 2, 0), 'back.turn': (2, 11, 0), 'look.turn': (0, 4, 0), 'elbow_r': (-.9, -.5, -.2), 'knee_l.out': 8, 'knee_r.out': 12}, aim_feet=((2.1, 1.15, 0), (-2.0, -1.3, -50)), eye=(0, 0, 0),
    run=Hold('chest', (1.75, -1.6, -1.35), (.66, .62, .42), (-.4, -.1, .9)), strap=RIFLE_HANDS['right'], slung=Hold('chest', (.95, -2.75, -2.75), (.74, -.1, -.66), (.66, .1, .74)), fall=Hold('chest', (3.0, -2.6, -.3), (.84, .1, .53), (-.5, .5, .7)))
CARRY['hip']['sight'] = seen_from(CARRY['hip']['aim'], CARRY['hip']['aim_feet'], 'chest', (1.35, -1.95, 7.2), (1, .02, .02))
# what lies in the right hand goes with it
IN_HAND = Hold('hand_r', SKELETON.way('hand_r', 'weapon'), SKELETON.turn['weapon'][:, 0], SKELETON.turn['weapon'][:, 2]); EMPTY_EASE = {'hips.place': (-.05, -.16, 7.6), 'hips.turn': (-5, 0, 2), 'back.turn': (3, 1, -2), 'look.turn': (4, 1, 0), 'fist_l': .4, 'index_l': .35, 'fist_r': .4, 'index_r': .35}
PISTOL_AIM = {'hips.place': (-.05, 0, 7.35), 'hips.turn': (-16, 3, 0), 'back.turn': (4, 9, 0), 'look.turn': (0, 3, 3), 'fist_r': .9, 'index_r': .5, 'elbow_l': (-.1, .6, -.8), 'elbow_r': (-.1, -.6, -.8)}
carried('pistol', {'load': (0, 0, -.3), 'muzzle': (1.5, 0, .45)}, {**EMPTY_EASE, 'fist_r': .9, 'index_r': .3}, EASE_FEET, IN_HAND, left=SIDE, right=Hold('chest', (1.2, -2.45, -3.0), (.72, .1, -.68), (.68, 0, .73)), rest=(88, .2),
    aim=PISTOL_AIM, aim_feet=((1.5, 1.05, 4), (-1.5, -1.1, -34)), eye=(-3.3, 0, .62), aim_left=Hold('weapon', (.12, .22, -.1), (.55, -.8, .1), (0, .1, 1)), aim_right=Hold('weapon', (0, 0, 0)), run=None, walk=IN_HAND, swing='lr', strap=Loose('chest', (.3, -2.75, -2.5)), hang_free=True)
carried('bare', {}, EMPTY_EASE, EASE_FEET, None, left=SIDE, right=Loose('chest', SIDE.at * V(1, -1, 1)), rest=None, aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=None, walk=None, swing='lr', strap=Loose('chest', (.3, -2.75, -2.5)), hang_free=True)
CARRY['long']['sprint'] = dict(lean=40, high=7.2); CARRY['hip']['sprint'] = dict(lean=17, wide=.95, high=7.45)            # a hunter bent low; a man under a heavy gun
# the Red Guard's rifle with its bayonet, aimed out of a lunge; Burton's heavy rifle, fired from below the arm with legs wide apart
CARRY['bayonet'] = {**CARRY['rifle'], 'lie': {**CARRY['rifle']['lie'], 'ends': (8, -2.7, .3)}, 'aim': {**CARRY['rifle']['aim'], 'hips.place': (.55, -.05, 6.8), 'hips.turn': (-27, 11, 0), 'back.turn': (10, 17, 2), 'look.turn': (0, 13, 25), 'shoulder_r': (10, -10)}, 'aim_feet': ((2.9, .85, -4), (-2.5, -1.05, -52))}; CARRY['bayonet']['sight'] = to_sight(CARRY['bayonet']['aim'], CARRY['bayonet']['aim_feet'], V(*IN_SIGHT))
CARRY['commando'] = {**CARRY['rifle'], 'aim': {**CARRY['rifle']['aim'], 'hips.place': (-.05, -.1, 7.1), 'hips.turn': (-30, 2, 0), 'back.turn': (6, 9, 0), 'look.turn': (0, 6, 0), 'shoulder_r': (0, 0), 'elbow_r': (-.9, -.6, 0), 'knee_l.out': 8, 'knee_r.out': 12}, 'aim_feet': ((2.2, 1.2, 2), (-2.1, -1.35, -54))}; CARRY['commando']['sight'] = seen_from(CARRY['commando']['aim'], CARRY['commando']['aim_feet'], 'chest', (1.5, -1.75, 8.35), (1, .03, .03)); CARRY['commando'] |= dict(aim_left=CARRY['rifle']['left'], right=Hold('weapon', (0, 0, 0), (.88, .47, -.05), (.25, .3, .92)), aim_right=RIFLE_HANDS['right'], weapon=Hold('chest', (1.75, -1.35, -.7), (.42, .2, .88), (-.88, .1, .42)), walk=Hold('chest', (1.8, -1.3, -.75), (.5, .22, .84), (-.84, .1, .5)), run=Hold('chest', (1.95, -1.15, -.55), (.5, .52, .69), (-.7, -.1, .7)), sprint=dict(lean=25))
def bolt(carry, seconds=1.):
    """A heavy shot that throws him back, and the right hand works the bolt: up, back, ahead, down. His eye is at the sight again before the next."""
    m = shot(carry, seconds, 1.15, 20, 15, 24, 20, .65, .4, .06, .42); c = CARRY[carry]; f = min(1., seconds); K = V(.58, -.40, .36); h = lambda x, z=.0, y=0.: Hold('weapon', K + V(x, y, z), (.35, .75, -.1), (.2, 0, 1)); s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]
    wob = knock(m.t, .56 * f, 3.5, .5) - .8 * knock(m.t, .72 * f, 3.5, .5); m.add('look.turn', rows(0, 1.5 * wob, 2 * wob)).add('back.turn', rows(-3 * wob, 1.5 * wob, 0)); w = m.holds['weapon'][0]; m.hold('weapon', moved(w, rows(-.12 * wob, 0, 0), turn(1.5 * wob, 0, -6 * wob)))
    return m.hold('hand_r', c['aim_right'], *s_((.26, .40, h(0, -.05)), (.40, .46, h(-.05, .22)), (.46, .56, h(-.95, .24)), (.60, .71, h(-.05, .22)), (.71, .78, h(0, -.05)), (.79, .94, c['aim_right'])))
def seat_rocket(carry, seconds=3.2, wide=.66):
    """In the quiet: the launcher comes down before him, the left hand goes to the rocket in its mouth, strikes it home and turns it fast. It is there already: he has taken it from his bag behind the shot (`next_rocket`)."""
    m = waiting(carry, seconds); c = CARRY[carry]; f = seconds / 3.2; s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; t = m.t / f; r = lambda *q: curve([(a * f, b) for a, b in q], m.t); o = (0, 0, 0); H = Hold; lie = V(*c['lie']['load']); hit = knock(m.t, 1.4 * f, 3., .5); fast = r((0, 0), (1.6, 0), (1.85, 1), (2.0, 1), (3.2, 0))[:, 0]
    m.add('look.turn', r((0, o), (.45, (12, 18, 0)), (1.0, (24, 21, -3)), (2.0, (22, 20, 0)), (2.5, (4, 4, 0)), (3.2, o))).add('back.turn', r((0, o), (.5, (-2, 6, 0)), (1.2, (-5, 8, 0)), (1.42, (-9, 10, 0)), (2.0, (-5, 8, 0)), (2.7, o), (3.2, o))).add('hips.place', r((0, o), (.6, (0, .05, -.25)), (2.0, (0, .08, -.28)), (2.7, o), (3.2, o)))
    m.key('elbow_r', (0, None), (.6 * f, TUCKED), (2.3 * f, TUCKED), (2.9 * f, None), (seconds, None)).key('elbow_r.own', (0, 0), (.6 * f, .5), (2.3 * f, .5), (2.9 * f, 0), (seconds, 0))
    m.hold('weapon', c['weapon'], *s_((.05, .6, moved(LOW_LAUNCHER, turn_=turn(0, -2 * hit, 0)), (.3, 0, .3)), (2.2, 2.9, c['weapon'], (.4, 0, .2)))); nose = lambda x, roll: H('weapon', lie + V(x, wide, .05), np.stack([.35 + 0 * t, -.75 * np.cos(roll), .45 - .9 * np.sin(roll)], -1), (.9, .4, 0))
    return hands_right(m.hold('hand_l', c['left'], *s_((.35, .95, nose(.7, 0 * t), (.3, .5, 0)), (1.12, 1.3, nose(1.1, 0 * t)), (1.3, 1.4, nose(.6, 1.1 * fast)), (2.1, 2.65, c['left'], (.2, .3, 0)))), c)
TUCKED = (-.7, .35, -.7)                                                                                  # an elbow close behind him, inside of the tube
LOW_LAUNCHER = Hold('chest', (1.3, -2.4, .2), (.61, .37, .38), (-.25, -.1, .95))                         # beside his chest, its mouth ahead to the left
RIM = Hold('chest', (-1.7, .65, 1.9), (.05, .1, 1), (1, 0, 0))                                            # the next rocket in the pack on his back, behind the left shoulder
IN_BAG = Hold('chest', (-1.25, 1.57, .1), (.02, .02, 1), (1, 0, 0))                                         # the same in the bag behind the Stinger soldier's left hip
def next_rocket(m, carry, d, f=1.):
    """He has just fired his last one: the launcher tips down, he looks for the next one in the bag at his left hip, draws it up and sets it into the mouth. d: when it begins, f: how slow."""
    c = CARRY[carry]; t = m.t; H = Hold; lie = V(*c['lie']['load']); hit = knock(t, 1.1 * f + d, 3.2, .5); o = (0, 0, 0); end = (m.seconds, o); r = lambda *q: curve([(0, o), (max(d - .02, .001), o), *((a * f + d, b) for a, b in q), end], t); s_ = lambda *q: [(a * f + d, b * f + d, *x) for a, b, *x in q]
    m.add('look.turn', r((.26, (62, 26, -8)), (.5, (58, 26, -8)), (.95, (8, 16, -6)), (1.5, o))).add('back.turn', r((.3, (20, 4, -9)), (.48, (18, 3, -9)), (.72, (4, -3, 0)), (1.1, (-5, 6, 0)), (1.5, o)))
    m.key('elbow_r', (0, None), (d, None), (.4 * f + d, TUCKED), (1.2 * f + d, TUCKED), (1.56 * f + d, None), (m.seconds + .01, None)).key('elbow_r.own', (0, 0), (d, 0), (.4 * f + d, .5), (1.2 * f + d, .5), (1.56 * f + d, 0), (m.seconds + .01, 0))
    w = m.holds['weapon'][0] if not m.holds['weapon'][1] else m.holds['weapon'][1][-1][2]; first, then = m.holds['weapon']; m.hold('weapon', first, *then, *s_((.02, .4, moved(Hold('chest', (1.75, -2.15, .2), (.78, .55, .13), (-.15, 0, 1)), turn_=turn(0, -2 * hit, 0))), (1.18, 1.56, w)))
    done = 1.2 * f + d; m.set('load.size', 1. * (t < .01) * (m.ch['load.size'][0] > .5) + 1. * (t > done)).set('other.size', soft((t - .4 * f - d) / .05) * (t <= done)); on = lambda x: H('weapon', lie + V(x, 0, .1 * (x > 0)))
    left = m.holds['hand_l'][0]; grasp = H('other', (-.9, .3, -.1), (.5, -.75, .4), (.9, .4, 0)); L = lambda *a: Loose('chest', a)
    way = (.46, .64, H('chest', (-.85, 2.6, 1.7), (.2, .12, 1), (1, 0, -.2))), (.6, .8, H('chest', (2.4, 2.5, 1.9), (.95, -.1, .25), (-.25, 0, .97))); reach = (-.05, .38, L(-1.05, 2.15, 1.0), (0, .8, 0)), (.46, .64, L(-.55, 3.05, 3.1)), (.6, .76, L(1.7, 2.9, 2.0)); m.key('elbow_l', (0, None), (d, None), (.4 * f + d, (-.2, 1, 0)), (.75 * f + d, (-.2, 1, 0)), (1.2 * f + d, None), (m.seconds + .01, None))
    return m.hold('other', IN_BAG, *s_(*way, (.74, .94, on(1.3)), (.94, 1.1, on(0)))).hold('hand_l', left, *m.holds['hand_l'][1], *s_(*reach, (.7, .84, grasp), (1.14, 1.5, left, (.2, .3, 0))))

def feed_rocket(carry, seconds=4.):
    """In the quiet he fills up what he has shot away: the launcher comes down before him, the left hand goes over the left shoulder, pulls a rocket out of the pack and pushes the one in the mouth back into the tube with it, strikes it home and turns it fast. So the mouth is never empty."""
    m = waiting(carry, seconds); c = CARRY[carry]; t = m.t; r = lambda *q: curve([(0, o), *q, (seconds, o)], t); o = (0, 0, 0); H = Hold; L = lambda *a: Loose('chest', a); lie = V(*c['lie']['load']); push, blow, shut = 1.12, 1.96, 2.2; hit = .5 * knock(t, push + .1, 3.2, .5) + knock(t, blow, 3., .5); fast = curve([(0, 0), (shut, 0), (shut + .25, 1), (shut + .4, 1), (seconds, 0)], t)[:, 0]
    m.add('look.turn', r((.38, (22, 8, -6)), (.72, (22, 12, -8)), (1.05, (22, 20, -3)), (shut + .4, (22, 20, 0)), (shut + 1., (4, 4, 0)))).add('back.turn', r((.45, (9, -3, -4)), (.72, (7, -1, -3)), (push, (-6, 4, 0)), (push + .2, (-9, 10, 0)), (1.6, (-5, 7, 0)), (blow + .02, (-9, 10, 0)), (shut + .4, (-5, 8, 0)), (shut + 1.1, o))).add('hips.place', r((.6, (0, .05, -.25)), (shut + .4, (0, .08, -.28)), (shut + 1.1, o)))
    m.key('elbow_r', (0, None), (.6, TUCKED), (shut + .7, TUCKED), (shut + 1.3, None), (seconds, None)).key('elbow_r.own', (0, 0), (.6, .5), (shut + .7, .5), (shut + 1.3, 0), (seconds, 0))
    m.hold('weapon', c['weapon'], (.05, .6, moved(LOW_LAUNCHER, turn_=turn(0, -2 * hit, 0)), (.3, 0, .3)), (shut + .6, shut + 1.3, c['weapon'], (.4, 0, .2))); nose = lambda x, roll=0 * t: H('weapon', lie + V(x, .66, .05), np.stack([.35 + 0 * t, -.75 * np.cos(roll), .45 - .9 * np.sin(roll)], -1), (.9, .4, 0))
    far = 1.8; on = lambda x: H('weapon', lie + V(x, 0, 0)); new = far * (1 - softer((t - push) / .2)); done = push + .22; old = np.minimum(new - far, 0) * (t <= done)          # the one that was in the mouth gives way to it
    m.hold('load', H('weapon', lie + rows(old, 0, 0))).set('load.size', size_inside(old)).hold('other', RIM, (.56, .72, H('chest', (-1.3, 1.0, 3.9), (.15, .1, 1), (1, 0, 0))), (.68, .9, H('chest', (1.6, 2.2, 3.4), (.9, 0, .3), (-.3, 0, .95))), (.84, push - .02, on(far)), (push, push + .2, on(0))).set('other.size', soft((t - .5) / .05) * (t <= done))
    return hands_right(m.hold('hand_l', c['left'], (.1, .52, L(-1.15, 1.25, 3.1), (.5, .9, .6)), (.56, .7, L(-.7, 1.7, 4.7)), (.67, .86, L(1.3, 2.5, 3.6)), (.82, .98, H('other', (-.9, .3, -.1), (.5, -.75, .4), (.9, .4, 0))), (push + .22, 1.56, nose(1.1), (0, .9, .2)), (blow - .1, blow, nose(.6, 1.1 * fast)), (shut + .5, shut + 1.05, c['left'], (.2, .3, 0))), c)

def in_the_fight(carry, seconds):
    """As he aims, for what he does between two shots when his weapon has a pause."""
    c = CARRY[carry]; m = Move(seconds, False, c['aim'], c['lie'], carry=carry).feet((c['aim_feet'][0],), (c['aim_feet'][1],)); return m, c, (lambda *q: curve(q, m.t)), c.get('aim_left', c['left']), c.get('aim_right', c['right'])
# A launcher on the shoulder throws its man off his feet: back onto the right foot, and there he stays braced while he fires on; behind the last shot he steps ahead again.
BRACED = {'hips.place': (-1.75, -.45, 6.45), 'hips.turn': (-50, -1, 0), 'back.turn': (8, 2, 2), 'look.turn': (0, 4, 12), 'knee_l.out': 4, 'knee_r.out': 14}; BRACED_FEET = (RPG_FEET[0], (-5.15, -1.8, -74))
for c_ in ('rpg',): CARRY[c_] |= dict(braced={**CARRY[c_]['aim'], **BRACED}, braced_feet=BRACED_FEET); CARRY[c_]['braced_sight'] = to_sight(CARRY[c_]['braced'], BRACED_FEET, V(-1.1, .95, 1.15))
# (second, pose) from `aim`: the blow, thrown back, down on the right foot, caught
KICK = {'hips.place': ((.034, (-.3, -.1, 7.23)), (.12, (-1.0, -.15, 7.15)), (.32, (-2.3, -.35, 6.6)), (.48, (-2.6, -.5, 5.9)), (.7, (-1.85, -.45, 6.25))), 'hips.turn': ((.034, (-36, 0, 1)), (.14, (-42, -10, 3)), (.34, (-54, -15, 4)), (.5, (-56, -6, 2)), (.72, (-49, 2, 0))),
        'back.turn': ((.034, (-5, -5, 4)), (.1, (-10, -12, 7)), (.24, (-11, -13, 6)), (.46, (0, 9, 2)), (.66, (10, 8, 1))), 'look.turn': ((.034, (8, -12, 6)), (.1, (24, -38, -4)), (.2, (17, -20, 0)), (.38, (6, 30, 2)), (.58, (2, 11, 8)), (.8, (0, 4, 12))), 'shoulder_r': ((.034, (8, -20)), (.12, (10, -16)), (.4, (-4, 2)), (.7, (0, 0))), 'shoulder_l': ((.034, (4, 8)), (.14, (6, 4)), (.45, (0, 0)))}
FORTH = {'hips.place': ((.24, (-1.35, -.4, 6.7)), (.5, (.15, -.1, 7.4)), (.74, (.1, -.1, 7.13))), 'hips.turn': ((.25, (-46, 6, 0)), (.55, (-30, 6, 0))), 'back.turn': ((.2, (8, 11, 2)), (.46, (4, 13, 0)), (.74, (4, 0, 1))), 'look.turn': ((.3, (2, 10, 6)), (.72, (8, -2, 2))), 'shoulder_r': ((.45, (-2, 0)), (.76, (11, 0)), (1., (-2, 0))), 'shoulder_l': ((.45, (-2, 0)), (.76, (11, 0)), (1., (-2, 0)))}
def gone(m, kick=True):
    """The rocket is out of the mouth in the first picture, and the mouth stays empty: for who takes the next one in his hand (`next_rocket`), and for who is hit before it is there. kick: one was in it."""
    return m.set('load.size', 1. * (m.t < .01) * kick)
PUSHED = ((0, 0), (.034, 0), (.05, -2.6), (.1, -2.6), (.14, -1.5), (.2, .16), (.26, -.04), (.32, 0))                     # (second behind the shot, how far the next rocket is from its place in the mouth). In 2003 it was away for a single picture, and one knows him by it: so it is there again before the flash is out. men_play.rs knows when (NEXT_ROCKET)
IN_TUBE = .57                                                                                              # so large is a rocket while it is inside: its warhead is thicker than the tube
def size_inside(x): return IN_TUBE + (1 - IN_TUBE) * soft((x + 1.25) / 1.1)
def pushed(m, carry):
    """The rocket is out of the mouth in the first picture, and behind the flash the next one is pushed forward out of the tube into the mouth: one knows him by it, so it is hardly ever away. Inside it is smaller, or it would come through the tube's wall."""
    x = curve(PUSHED, m.t)[:, 0]; return m.hold('load', Hold('weapon', V(*CARRY[carry]['lie']['load']) + rows(x, 0, 0))).set('load.size', np.where(m.t < .01, 1., size_inside(x) * (m.t > .095)))
def nod(t):
    """How far he goes forward with the rocket that comes into the mouth: his trunk, his head and the mouth of the launcher."""
    return curve([(0, 0), (.38, 0), (.54, 1), (.6, 1), (.8, 0)], t)[:, 0]
def turn_grip(m, c, s):
    """The left hand turns about the grip while the launcher is thrown back at him, so that his wrist is spared. s: how far."""
    h = c.get('aim_left', c['left']); return m.hold('hand_l', Hold('weapon', h.at, h.x + (V(1, 0, 0) - h.x) * s[:, None], h.z))
def launcher(carry, seconds, kick=True, forth=None, first=1., wait=0., late=0., away=0.):
    """What a launcher does to him. kick: he begins in `aim` and is thrown back, else he begins braced. forth: the second in which he begins to step ahead again. first: how strong the blow in the first picture is; wait: how long until the rest of it comes; away: he turns his face from the blast."""
    c = CARRY[carry]; A, B = c['aim'], c['braced']; m = Move(seconds, False, A if kick else B, c['lie'], carry=carry); at = lambda t: t if t <= .034 else t + wait
    for n in KICK:
        rest = lambda P: V(*P.get(n, STAND[n])); K = [(0, rest(A if kick else B))]
        if kick: K += [(at(t), rest(A) + (V(*v) - rest(A)) * (first if t <= .034 else 1) + (V(away, 0, 0) if n == 'look.turn' and .05 < t < .3 else 0)) for t, v in KICK[n]] + ([(at(1.), rest(B))] if forth is None else [])
        if forth is not None: K += [(forth, rest(B))] * (forth > 0) + [(forth + t, V(*v)) for t, v in FORTH[n]] + [(forth + 1.15, rest(A))]
        m.key(n, *K)
    lx, ly, la = c['aim_feet'][0]; (x0, y0, a0), (x1, y1, a1) = c['aim_feet'][1], c['braced_feet'][1]; step = [(at(.09), at(.42), x1, y1, a1, .6)] * kick + ([] if forth is None else [(forth + .1, forth + .5, x0, y0, a0, .5)]); w = wait * kick
    n = nod(m.t) if forth is None else 0 * m.t; m.add('back.turn', 6 * n, 1).add('look.turn', 8 * n, 1)
    m.feet(((lx, ly, la),), ((x0, y0, a0) if kick else (x1, y1, a1), *step), dict(l=[(0, 0), (.08 + w, 0), (.24 + w, -13), (.46 + w, 0), (9, 0)] if kick else [(0, 0)], r=[(0, 0), (.36 + w, 0), (.43 + w, 16), (.6 + w, 0), (9, 0)] if kick else [(0, 0)])); hands_on(m, c, True); breathe(m, .5, sway=.3)
    t = m.t; g = curve([(0, 0), (.034, -.95 * first), (at(.1), -1.1), (at(.26), -.75), (at(.46), .1), (at(.62), -.15), (at(.85), 0)], t)[:, 0] if kick else 0 * t; up_ = curve([(0, 0), (.034, -15 * first), (at(.1), -30), (at(.22), -26), (at(.44), 8), (at(.54), 13), (at(.72), -4), (at(.9), 0)], t)[:, 0] if kick else 0 * t
    if forth is not None: up_ = up_ + curve([(forth - .01, 0), (forth + .38, 12), (forth + .78, -5), (forth + 1.1, 0)], t)[:, 0]
    g = g + .25 * n; up_ = up_ + 4 * n; aside_ = kick * curve([(0, 0), (.034, -.7), (at(.08), -.7), (at(.42), -.7), (at(.75), 0)], t)[:, 0]          # and it goes past his cheek, not into it
    s_, b_ = (level(m, h, rows(g, aside_, -.1 * g), (.15 * up_), up_, -.3 * up_, FOLLOW) for h in (c['sight'], c['braced_sight'])); then = [(.3 + w, .7 + w, b_)] * kick + ([] if forth is None else [(forth + .15, forth + .75, s_)])
    if kick: turn_grip(pushed(m, carry) if forth is None else gone(m), c, snap(t, w, .05, .3, .3))
    return m.hold('weapon', s_ if kick else b_, *then)
def launch(carry, seconds=1.): return launcher(carry, seconds)
def brace(carry, seconds=4., loop=True):
    """He stands braced, a step behind where he stood, and aims on."""
    c = CARRY[carry]; m = Move(seconds, loop, c['braced'], c['lie'], carry=carry).feet((c['braced_feet'][0],), (c['braced_feet'][1],)); breathe(m, .8, .5, sway=.45); return hands_on(m.hold('weapon', c['braced_sight']), c, True)
def launch_on(carry, seconds=1., hard=1., side=1., deep=1., shuffle=0.):
    """The next shot finds him braced: it drives him down into the knee behind him, the mouth jumps up, and he comes back to where he was. No two in a row need be alike: hard: how strong; side: to which side trunk and head give way; deep: how far down; shuffle: how far the foot behind him is pushed on and set again."""
    c = CARRY[carry]; m = pushed(brace(carry, seconds, False), carry); t = m.t; n = nod(t); turn_grip(m, c, snap(t, 0, .05, .2, .3)); k = snap(t, 0, .034, .04, .2); a = snap(t, 0, .07, .08, .5); b = snap(t, .01, .16, .06, .55); h = snap(t, 0, .07, .03, .2) - .4 * snap(t, .19, .1, .04, .34); low = snap(t, .3, .18, .08, .3)          # the mouth comes down past the line, and with that the next rocket slides into it
    m.add('hips.place', rows(-1.05 * hard * b - .5 * shuffle * b, -.1 * b, -.62 * deep * snap(t, .03, .2, .06, .55))).add('hips.turn', rows(-10 * side * b, -7 * b, 3 * b)).add('back.turn', rows(-11 * side * a, -19 * hard * a + 7 * n, 6 * side * a)).add('look.turn', rows((14 + 8 * side) * h, -42 * h * (1.5 - .5 * deep) + 3 * n, -(8 + 8 * side) * h)).add('shoulder_r', rows(8 * k, -18 * k)).add('shoulder_l', rows(5 * k, 6 * k))
    (lx, ly, la), (rx, ry, ra) = c['braced_feet']; m.feet(((lx, ly, la),), ((rx, ry, ra), (.06, .26, rx - shuffle, ry - .2 * shuffle, ra, .3), (.56, .84, rx, ry, ra, .25)) if shuffle else None); m.ch['foot_l.place'], m.ch['foot_l.turn'], m.ch['foot_l.toe'] = foot_on_ground('l', (lx, ly, 0), la, -12 * deep * snap(t, .05, .14, .02, .26))
    return m.hold('weapon', level(m, c['braced_sight'], rows(-1.0 * k + .3 * n, -1.05 * np.maximum(a, k) - .55 * n, .1 * k), -3 * k, -27 * hard * (.5 * k + .5 * a) + 14 * low / deep, 6 * side * k, FOLLOW))
def into_aim(carry, seconds=.5, ran=False, back_=False):
    """From standing into the aim: one foot is set and then the other, and the weapon comes up. ran: out of the run, and the foot in front stands already. back_: out of the aim, and he stands at ease again. A shot waits for none of it."""
    c = CARRY[carry]; A, B, (l0, r0), (l1, r1) = c['base'], c['aim'], c['feet'], c['aim_feet']; T = seconds; get = lambda P, n: V(*P[n]) if n in P and np.ndim(P[n]) else np.asarray(P.get(n, STAND[n]), float)
    if ran: A = {**B, 'hips.place': get(B, 'hips.place') + V(.35, .1, .3), 'hips.turn': get(B, 'hips.turn') * V(.3, 1, 1) + V(0, 6, 0), 'back.turn': get(B, 'back.turn') + V(0, 6, 0)}; l0, r0 = l1, (-.7, -.95, -20)
    one, two = (A, B) if not back_ else (B, A); f0, f1 = ((l0, r0), (l1, r1)) if not back_ else ((l1, r1), (l0, r0)); m = Move(T, False, one, c['lie'], carry=carry); t = m.t / T
    for n in {*A, *B}: m.key(n, (0, None), (.78 * T, get(two, n)), (T, get(two, n)))
    m.add('hips.place', rows(0, .12 * np.sin(2 * np.pi * t) * (-1 if back_ else 1), -.22 * np.sin(np.pi * t) ** 2)).add('back.turn', rows(0, 4 * np.sin(np.pi * t) ** 2, 0)); first, second = (.02 * T, .48 * T), (.42 * T, .92 * T); step = lambda a, b, when, high: (a, (*when, *b, high)) if a != b else (a,)
    m.feet(step(f0[0], f1[0], second if back_ else first, .4), step(f0[1], f1[1], first if back_ else (.0, .5 * T) if ran else second, .4)); way_ = (.05 * T, .8 * T); free = c['weapon'] is IN_HAND; on = lambda a, b, x=(.25, 0, .1): (a, (*way_, b, x)) if not back_ else (b, (*way_, a, x))
    m.hold('weapon', *(on((c['run'] if ran else None) or c['weapon'], c['sight']) if not free else (c['sight'],))); return m.hold('hand_l', *on(c['left'], c.get('aim_left', c['left']), (0, .2, 0))).hold('hand_r', *on(c['right'], c.get('aim_right', c['right']), (0, 0, 0)))
def recover(carry, seconds=1.2):
    """Behind the last shot: he steps ahead again, straightens up and takes aim. The next rocket is in the mouth already."""
    return launcher(carry, seconds, kick=False, forth=0.)
def quick_rocket(carry, seconds=1.95):
    """One rocket and a pause of two seconds, which begins in the picture of the shot. So the blow is the beginning of it: he is thrown back, the launcher tips down, and while he steps ahead again the next rocket goes in."""
    return next_rocket(launcher(carry, seconds, True, .8, .55, .09, 12), carry, .36)
def quick_clip(carry, seconds=2.4):
    """A pistol is empty: near the chest with it, a full magazine from the belt, struck home, and up again."""
    m, c, r, left, right = in_the_fight(carry, seconds); t = m.t; H = Hold; o = (0, 0, 0); lie = V(*c['lie']['load']); hit = knock(t, 1.42, 3.4, .5)
    m.add('look.turn', r((0, o), (.4, (-14, 28, -6)), (1.5, (-10, 30, -6)), (1.75, (-26, 4, 0)), (2.15, o), (seconds, o))).add('back.turn', r((0, o), (.4, (-16, 20, 4)), (1.36, (-14, 22, 4)), (1.46, (-10, 28, 2)), (2.1, o), (seconds, o))).add('hips.place', r((0, o), (.4, (-.5, -.1, -1.1)), (1.4, (-.5, -.1, -1.2)), (2.1, o), (seconds, o))).add('hips.turn', r((0, o), (.4, (-20, 6, 0)), (1.5, (-18, 6, 0)), (2.1, o), (seconds, o))); near = moved(H('chest', (1.95, -.45, .2), (.7, .35, .5), (-.45, -.25, .8)), np.stack([0 * hit, 0 * hit, .08 * hit], -1)); m.hold('weapon', c['sight'], (.05, .4, near), (1.6, 2.1, c['sight']))
    belt = H('hips', (1.5, 1.5, .35), (.1, -.3, -1), (.3, 1, 0)); pick = H('hips', (1.45, 1.6, .55), (.3, -.3, -.9), (.9, .35, .2)); m.key('elbow_l', (0, None), (.5, (-.1, 1, -.3)), (1.3, (-.1, 1, -.3)), (1.9, None)); free = H('weapon', lie); below = H('weapon', lie + V(-.1, 0, -.9))
    m.hold('load', free, (.34, .44, below), (.44, .76, belt), (.9, 1.24, below), (1.26, 1.42, free)).set('load.size', 1. - (t > .78) * (t < .88)); take = H('load', (0, .05, -.15), (.5, -.85, .1), (.1, .1, 1))          # one thing: the empty one is gone in the pouch at his belt, and the full one is the same again
    return m.hold('hand_l', left, (.14, .33, take, (.1, .2, -.4)), (.78, .83, pick), (.84, .9, take), (1.5, 1.95, left)).hold('hand_r', right)

# ---------------------------------------------------------------- joy, fear, wounds
def up(x, y, z): return Loose('chest', (x, y, z))
def cheer(carry, seconds=3.2):
    """He leaps for joy with fist and weapon in the air, and when he is down again he thrusts them up twice more."""
    m = begin(seconds, carry, True); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; f = seconds / 3.2; t = m.t / f; big = carry in BIG[:3]; r_ = lambda *q: curve(q, t); j = .6 if big else 1.
    m.add('hips.place', r_((0, (0, 0, 0)), (.3, (-.2, 0, -1.5)), (.48, (.1, 0, .1)), (.72, (.3, 0, 2.5 * j)), (.96, (.2, 0, .1)), (1.12, (0, 0, -1.4)), (1.4, (0, .15, -.1)), (1.62, (0, .2, -.75)), (1.82, (0, .1, 0)), (2.05, (0, -.3, -.75)), (2.25, (0, -.2, 0)), (2.6, (0, 0, -.25)), (3.2, (0, 0, 0))))
    m.add('hips.turn', r_((0, (0, 0, 0)), (.3, (-32, 16, 0)), (.55, (20, -2, 0)), (.75, (52, -6, 0)), (1.12, (34, 12, 0)), (1.6, (-16, 6, 3)), (1.82, (-34, -2, 3)), (2.05, (6, 6, -3)), (2.25, (34, -2, -3)), (2.7, (6, 0, 0)), (3.2, (0, 0, 0)))).add('back.turn', r_((0, (0, 0, 0)), (.3, (-12, 24, 0)), (.55, (8, -12, 0)), (.75, (18, -17, 0)), (1.12, (4, 18, 0)), (1.6, (-10, 10, 4)), (1.82, (-16, -12, 5)), (2.05, (6, 10, -4)), (2.25, (16, -12, -5)), (2.7, (2, 2, 0)), (3.2, (0, 0, 0))))
    m.add('look.turn', r_((0, (0, 0, 0)), (.3, (0, 16, 0)), (.6, (6, -28, 0)), (.8, (14, -30, 6)), (1.12, (0, 4, 0)), (1.82, (-22, -24, -8)), (2.05, (0, 2, 0)), (2.25, (24, -24, 8)), (2.7, (0, -6, 0)), (3.2, (0, 0, 0))))
    stoop = r_((0, 0), (.45, 1), (2.5, 1), (3.2, 0)); m.add('back.turn', V(0, -max(c['base']['back.turn'][1] - 2, 0), 0) * stoop).add('hips.turn', V(0, -max(c['base']['hips.turn'][1], 0), 0) * stoop)          # who waits bent straightens up for joy
    hop = (.44 * f, 1.0 * f); m.feet(((lx, ly, la), (*hop, lx, ly, la, 3.0 * j)), ((rx, ry, ra), (*hop, rx, ry, ra, 2.5 * j)), dict(l=[(0, 0), (.3 * f, 0), (.46 * f, 42), (.7 * f, 40), (.96 * f, 22), (1.1 * f, 0), (3.2 * f, 0)], r=[(0, 0), (.3 * f, 0), (.46 * f, 44), (.72 * f, 58), (.96 * f, 24), (1.12 * f, 0), (3.2 * f, 0)]))
    u = r_((0, 0), (.28, .05), (.52, 1), (.95, 1.), (1.16, .5), (1.4, .75), (1.62, .35), (1.8, 1), (2.05, .35), (2.24, 1), (2.5, .85), (3.2, 0))[:, 0]; m.add('shoulder_l', rows(12 * u, 0)).add('shoulder_r', rows(0 if big else 12 * u, 0)); T = lambda a, b, h, *w: (a * f, b * f, h, *w)
    fist = lambda e: Loose('chest', rows(1.3 - .7 * u, e * (3.0 - .9 * u), 1.0 + 5.3 * u)); m.hold('hand_l', c['left'], T(.1, .42, fist(1), (.3, .6, 0)), T(2.5, 3.1, c['left'], (.3, .6, 0))); grip_ = lambda h: m.key(h, (0, None), (.14 * f, None), (.35 * f, .95), (2.6 * f, .95), (3.0 * f, None), (seconds, None)); [grip_(h) for h in ('fist_l', 'index_l')]
    if big: return hands_right(m.hold('weapon', bounced(c['weapon'], 0 * t)), c)
    if carry == 'hip': return hands_right(m.hold('weapon', c['weapon'], T(.14, .48, Hold('chest', rows(1.7 - .3 * u, -1.9, -1.8 + 3.6 * u), (.75, .62, .25), (-.2, 0, 1)), (.9, 0, 0)), T(2.45, 3.1, c['weapon'], (.9, 0, 0))).hold('hand_l', c['left']), c)
    if c['weapon'] and carry not in ('pistol', 'case'): m.key('elbow_r', (0, None), (.3 * f, (.5, -1, -.3)), (2.6 * f, (.5, -1, -.3)), (3.05 * f, None), (seconds, None)); return hands_right(m.hold('weapon', c['weapon'], T(.12, .46, Hold('chest', rows(1.3 - .5 * u, -2.5 + .5 * u, .8 + 4.6 * u), rows(.5 - .2 * u, .6 + .3 * u, .6 - .2 * u), (-.8, -.2, .5)), (.5, -.5, 0)), T(2.45, 3.1, c['weapon'], (.5, -.4, 0))), c)
    if carry == 'case': return hands_right(m.hold('weapon', c['weapon'], T(.05, .3, Hold('chest', (.3, -3.7, -2.5), (.9, -.4, .1))), T(2.7, 3.15, c['weapon'])), c)
    [grip_(h) for h in ('fist_r', 'index_r')]; return m.hold('hand_r', c['right'], T(.1, .42, fist(-1), (.3, -.6, 0)), T(2.5, 3.1, c['right'], (.3, -.6, 0))).hold('weapon', c['weapon'])
FLINCH = 1 / 3.
def flinch(m, sight, on=None):
    """A blow that does not fell him while he aims: the shoulder that is hit is thrown back, his head ducks away to the side, he gives way in his knees, the mouth sinks, and within a third of a second he is where he was. His feet do not move, so he may aim or stand braced. m: he in that stance, sight: where he has the weapon in it, on: the point of it that stays where it is on him, else the butt of a long gun."""
    t = m.t; k = snap(t, 0, .034, .03, .2); a = snap(t, 0, .06, .04, .22); b = snap(t, .01, .1, .02, .19)
    m.add('back.turn', rows(19 * a, -9 * a, -10 * a)).add('look.turn', rows(14 * k, 12 * k, -20 * k)).add('hips.turn', rows(8 * b, 4 * b, 0)).add('hips.place', rows(-.55 * b, .25 * b, -.5 * b)).add('shoulder_l', rows(3 * k, -3 * k)).add('shoulder_r', rows(9 * k, 0))
    return m.hold('weapon', level(m, sight, rows(-.1 * k, 0, -.25 * k), 0, 11 * a, -7 * a, .8, m.about.get('butt', V(0, 0, 0)) if on is None else on))

def give_up(carry='bare', seconds=4.):
    """On both knees, hands behind the head."""
    m = Move(seconds, True, {**EMPTY_EASE, 'hips.place': (2.9, 0, 4.05), 'hips.turn': (0, 0, 0), 'back.turn': (0, 4, 0), 'look.turn': (0, 22, 0), 'elbow_l': (-.25, 1, .1), 'elbow_r': (-.25, -1, .1)}, carry=carry).feet(((-.1, .95, 6),), ((-.1, -.95, -6),), dict(l=[(0, 66)], r=[(0, 66)])); breathe(m, 1.3, sway=.4)
    return m.hold('hand_l', Hold('head', (-1.0, .45, .5), (-.3, -.95, 0), (0, 0, -1))).hold('hand_r', Hold('head', (-1.0, -.45, .5), (-.3, .95, 0), (0, 0, -1)))
def limp(carry, seconds=.9, stride=9.):
    """A badly wounded man still goes: bent over, one leg drags, the left hand is pressed on the wound."""
    c = CARRY[carry]; m = going(walking, carry, 'walk', seconds=seconds, stride=stride, land=2.2, lean=26, high=7.4, hips=dict(yaw=9, pitch=12, roll=8, sway=.42), back=dict(yaw=22, pitch=16, roll=8)); w = 2 * np.pi * m.t / m.seconds; s1 = np.sin(w - .5)
    m.add('hips.place', np.stack([.12 * s1, 0 * w, -.34 * (1 + s1)], -1)).add('back.turn', np.stack([-5 * s1, 18 + 10 * s1, 7 + 5 * s1], -1)).add('look.turn', np.stack([-7 * s1, 8 + 9 * s1, 9 * s1], -1))
    if carry in ('rifle', 'bayonet'): m.hold('weapon', bounced(Hold('chest', (2.7, -2.65, -1.4), (.99, -.08, .11), (-.1, 0, 1)), w, 1.5))          # in the right hand alone, beside the thigh
    elif c['weapon'] and 'swing' not in c: m.hold('weapon', moved(bounced(c['walk'], w, 3.), {'commando': (.6, 0, .9), 'hip': (.95, 0, 1.)}.get(carry, (.6, 0, .3))))          # clear of the thigh over which he bends
    if 'r' in c.get('swing', ''): m.hold('hand_r', swinging(w, -1, 'walk', wide=.45))
    return m if c['weapon'] and carry in BIG[:3] else m.set('fist_l', .45).set('index_l', .4).hold('hand_l', Loose('chest', (1.75, .7, -.3)))
def wounded(carry, seconds=4.):
    """He waits, bent over his wound, and breathes hard. Who stands bent already bends little more."""
    m = waiting(carry, seconds); breathe(m, 2.2, .75, 9, .6); more = .2 if CARRY[carry]['base']['back.turn'][1] > 25 else 1; m.add('back.turn', V(0, 15 * more, 4)).add('hips.place', V(-.25, .05, -.3)).add('look.turn', V(0, 9 * more, 5)); held_still(m); return m if carry in BIG[:3] else m.set('fist_l', .45).set('index_l', .4).hold('hand_l', Loose('chest', (1.5, .35, -1.15)))
def burning(carry='bare', seconds=1.4667):
    """Two rounds of a mad run: he beats at the flames and throws himself from side to side."""
    a = running(seconds / 2, 15.); one = a[0]; m = Move(seconds, True, {**EMPTY_EASE}, carry=carry); n = one.n - 1; twice = lambda y: np.concatenate([y[:-1], y])
    for k, y in one.ch.items(): m.ch[k] = twice(y)
    m.about |= dict(way=30., steps=[0., seconds / 4, seconds / 2, seconds * .75]); w = 2 * np.pi * m.t / m.seconds; S, C = np.sin, np.cos; m.add('back.turn', np.stack([20 * S(w), 9 * C(w * 2 + .5), 11 * S(w + .8)], -1)).add('hips.turn', np.stack([7 * S(w + .3), 0 * w, 0 * w], -1)).set('look.own', .3).set('neck.turn', np.stack([-16 * S(w + .5), -20 + 14 * C(w), 9 * S(w + 1)], -1))
    hand = lambda e, q: Loose('chest', np.stack([1.5 + 1.1 * S(3 * w + q), e * (1.9 + 1.3 * C(2 * w + q)), 1.9 + 2.3 * S(2 * w + q + .6)], -1)); return m.set('fist_l', .2).set('fist_r', .2).set('elbow_l', (-.1, .9, .1)).set('elbow_r', (-.1, -.9, .1)).hold('hand_l', hand(1, 0)).hold('hand_r', hand(-1, 2.1))
def die_poison(carry='bare', seconds=4.6):
    """The gas: both hands at the throat, he coughs, goes to his knees, sinks on his side and draws up his legs."""
    m = begin(seconds, carry); k = m.key; c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; t = m.t; cough = sum(a * knock(t, b, 2.6, .45) for a, b in ((1, .55), (1.2, .95), (.8, 1.25), (1, 1.95), (.7, 2.3))); L = up
    k('hips.place', (0, None), (.1, (-.7, .1, 7.3)), (.42, (-1.9, .7, 7.0)), (.72, (-2.0, -.6, 7.1)), (1.05, (-.3, -.7, 6.8)), (1.35, (1.3, .2, 6.3)), (1.75, (3.0, .1, 4.15)), (1.9, (3.0, .1, 4.25)), (2.7, (3.0, .0, 4.0)), (3.15, (3.4, -1.5, 1.9)), (3.3, (3.45, -1.7, 2.0)), (3.5, (3.45, -1.8, 1.7)), (seconds, (3.4, -1.8, 1.7)))
    k('hips.turn', (0, None), (.1, (10, -4, 0)), (.45, (46, 6, 6)), (.95, (-38, 10, -6)), (1.35, (4, 16, 2)), (1.75, (4, 6, 2)), (2.6, (4, 16, 8)), (3.15, (14, 20, 70)), (3.3, (14, 18, 66)), (3.6, (16, 20, 72)), (seconds, (16, 20, 72))); k('back.turn', (0, None), (.1, (6, -14, 0)), (.45, (14, 22, 6)), (.95, (-14, 30, -6)), (1.35, (4, 36, 2)), (1.8, (0, 28, 2)), (2.7, (4, 33, 6)), (3.2, (4, 28, 10)), (4.0, (4, 34, 8)), (seconds, (4, 32, 8)))
    m.add('back.turn', np.stack([0 * t, 9 * cough, 0 * t], -1)).add('hips.place', np.stack([-.1 * cough, 0 * t, -.14 * cough * (t < 2.6)], -1)); k('look.own', (0, 1), (.5, .3), (1.6, 0)); k('neck.turn', (0, (0, 0, 0)), (.5, (0, -10, 0)), (1.3, (0, 14, 4)), (2.6, (0, 22, 6)), (3.2, (0, 6, 16)), (4., (0, 24, 10))); m.add('neck.turn', np.stack([0 * t, 9 * cough, 0 * t], -1))
    m.feet(((lx, ly, la), (.14, .4, -2.7, 1.5, 50, .6), (.8, 1.1, .9, 1.0, 0, .6), (2.9, 3.6, 1.3, 2.6, 10, .05)), ((rx, ry, ra), (.42, .72, -3.0, -1.5, -30, .6), (1.1, 1.42, -.2, -1.05, -14, .4), (2.2, 2.8, 1.7, .6, 0, .05)), dict(l=[(0, 0), (1.3, 6), (1.7, 64), (3., 70)], r=[(0, 0), (1.3, 6), (1.7, 64), (3., 70)])); k('foot_l.limp', (0, 0), (2.9, 0), (3.5, .9)); k('foot_r.limp', (0, 0), (2.15, 0), (2.35, .5), (3.5, .9))
    m.add('foot_l.place', 1.5 * soft((t - 3.1) / .5), 2); held_still(m, left=((.05, .4, L(1.45, .3, 1.75), (1.1, .2, 0)), (1.5, 1.9, L(2.9, 1.3, -1.0)), (2.0, 2.4, L(1.35, .3, 1.7)), (3.3, 3.9, L(2.3, .6, .4))), right=((.08, .46, L(1.5, -.35, 1.5), (1.1, -.2, 0)), (2.9, 3.25, L(2.4, -1.4, 1.2)), (3.5, 4.1, L(2.5, -.6, .2))))
    for h in 'lr': k(f'fist_{h}', (0, None), (.45, .45), (3.3, .5), (4.2, .7)); k(f'index_{h}', (0, None), (.45, .4), (4.2, .6))
    return let_go(m, .14, throw=(-12, -15, 3) if carry == 'case' else (10, 26, 8) if carry == 'hip' else (-14, -27, 6) if carry in BIG else (9, 11, 4))          # out of his way, for he comes back to where he stood

# ---------------------------------------------------------------- what single ones do
def aside(carry): return Hold('chest', (1.95, .1, -.8), (.35, .76, -.55), (.3, .35, .88))                    # a rifle that the left hand alone holds, so that the right one is free
def throw_ready(carry, seconds=.5):
    """He steps back with the right foot, and the arm goes back."""
    m = begin(seconds, carry); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; f = seconds / .5; k = lambda n, *q: m.key(n, *[(a * f, b) for a, b in q]); k('hips.place', (0, None), (.24, (-.6, -.25, 7.0)), (.5, (-1.75, -.35, 6.15))); k('hips.turn', (0, None), (.5, (-62, -6, 6))); k('back.turn', (0, None), (.5, (-26, -18, 16))); k('look.turn', (0, None), (.5, (-6, -12, 0)))
    m.feet(((lx, ly, la), (.14 * f, .47 * f, 1.9, .8, -2, 2.4)), ((rx, ry, ra), (0, .24 * f, -3.1, -1.1, -72, .5)), dict(l=[(0, 0), (.3, 0), (.5, -24)], r=[(0, 0)])); return thrown(m, c, ((.02 * f, .46 * f, Loose('chest', (-2.1, -3.2, 2.5)), (.3, -.9, 0)),), ((.02 * f, .46 * f, Loose('chest', (2.9, 2.6, 3.2))),), 'start')
def throw(carry, seconds=1.3):
    """It leaves his hand in the first pictures: the body unwinds from the hips, the arm follows, and its force drags him a long step ahead and down before he comes back to stand."""
    a = throw_ready(carry).solve(); m = begin(seconds, carry); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k = m.key; was = lambda n: a.of(n)[-1]
    k('hips.place', (0, was('hips.place')), (.12, (.6, .05, 6.7)), (.34, (2.4, .1, 5.9)), (.5, (2.9, .05, 5.75)), (.85, (1.0, 0, 7.0)), (1.2, None), (seconds, None)); k('hips.turn', (0, was('hips.turn')), (.1, (2, 4, 0)), (.32, (30, 22, 0)), (.5, (32, 24, 0)), (.9, (6, 4, 0)), (1.25, None)); k('back.turn', (0, was('back.turn')), (.06, (2, -6, 6)), (.16, (22, 18, 0)), (.34, (34, 40, -6)), (.5, (34, 40, -6)), (.95, (6, 8, 0)), (1.25, None)); k('look.turn', (0, was('look.turn')), (.14, (0, 10, 0)), (.4, (-4, 20, 0)), (.75, (0, -6, 0)), (1.2, None))
    m.feet(((1.9, .8, -2), (.72, 1.08, lx, ly, la, .35)), ((-3.1, -1.1, -72), (.1, .36, 4.4, -1.0, 0, .9), (.78, 1.15, rx, ry, ra, .4)), dict(l=[(0, -24), (.1, 0), (.3, 20), (.5, 34), (.7, 20), (1.08, 0), (1.3, 0)], r=[(0, 0), (.1, 30), (.3, 4), (.5, 0)])); m.hold('hand_r', a.holds['hand_r'][1][-1][2], (.0, .1, Loose('chest', (1.2, -2.4, 4.8))), (.09, .2, Loose('chest', (3.6, -.6, 2.0))), (.24, .56, Loose('chest', (2.6, 1.2, -1.2))), (.7, 1.15, c['right'])).set('weapon.size', 1. if c['weapon'] and carry != 'pistol' else (m.t < .1) * 1.)
    if c['weapon'] and carry != 'pistol': m.hold('weapon', aside(carry), (.55, 1.1, c['weapon'])).hold('hand_l', c['left'])
    else: m.hold('hand_l', a.holds['hand_l'][1][-1][2], (.05, .3, Loose('chest', (-2.0, 3.6, .4))), (.5, 1.1, c['left']))
    k('fist_r', (0, .7), (.1, .1), (.5, .3), (1.1, None)); return m
def thrown(m, c, right, left, _):
    if c['weapon'] and m.about['carry'] != 'pistol': m.hold('weapon', c['weapon'], (.0, m.seconds * .6, aside(None))).hold('hand_l', c['left'])
    else: m.hold('hand_l', c['left'], *left)
    return m.hold('hand_r', c['right'], *right).key('fist_r', (0, None), (.2, .7), (m.seconds, .7))
ONE_KNEE = dict(hips=(.35, -.1, 4.25), feet=((3.2, .95, 2), (-1.9, -.95, -8)))
def kneel(m, down, up_, lean=8):
    """Down on the right knee, and up again: (from, until) each."""
    (lx, ly, la), (rx, ry, ra) = CARRY[m.about['carry']]['feet']; a, b = down; c, d = up_; T = m.seconds; f = b - a; m.key('hips.place', (0, None), (a, None), (a + f * .4, (.3, 0, 6.9)), (b, ONE_KNEE['hips']), (b + .12, V(*ONE_KNEE['hips']) + V(0, 0, -.1)), (c, ONE_KNEE['hips']), (d - (d - c) * .3, (.3, 0, 7.0)), (d, None), (max(T, d + .01), None))
    m.key('hips.turn', (0, None), (a, None), (b, (-4, 6, 0)), (c, (-4, 6, 0)), (c + (d - c) * .4, (-4, 16, 0)), (d, None), (max(T, d + .01), None)); m.key('back.turn', (0, None), (a, None), (a + f * .5, (0, 14, 0)), (b, (0, lean, 0)), (c, (0, lean, 0)), (c + (d - c) * .45, (0, lean + 12, 0)), (d, None), (max(T, d + .01), None))
    l, r = ONE_KNEE['feet']; m.feet(((lx, ly, la), (a + f * .05, a + f * .6, *l, .5), (c + (d - c) * .45, d, lx, ly, la, .45)), ((rx, ry, ra), (a + f * .5, b, *r, .1), (c + (d - c) * .15, c + (d - c) * .6, rx, ry, ra, .25)), dict(l=[(0, 0)], r=[(0, 0), (a + f * .45, 0), (b, 58), (c, 58), (c + (d - c) * .55, 0), (T + .01, 0)])); return m
def lay_charge(carry, seconds=4.8):
    """He kneels down, the left hand takes the charge from behind, presses it on, sets it, and he is up again."""
    m = begin(seconds, carry); c = CARRY[carry]; breathe(m, .6, sway=.3); kneel(m, (.1, .85), (3.9, 4.7), 14); H = Hold; o = (0, 0, 0); t = m.t; press = knock(t, 2.05, 2.8, .5); m.add('back.turn', np.stack([0 * t, 3 * press, 0 * t], -1)).add('look.turn', row(m, (0, o), (.6, (6, 24, 0)), (1.2, (36, 20, 0)), (1.8, (8, 30, 0)), (2.45, (4, 30, 0)), (2.75, (-78, 4, 0)), (3.05, (-84, 2, 0)), (3.35, (4, 32, 0)), (3.7, (8, 30, 0)), (4.2, o), (seconds, o))).add('back.turn', row(m, (0, o), (2.45, o), (2.75, (-26, -6, 0)), (3.05, (-28, -6, 0)), (3.35, o), (seconds, o)))
    spot = (4.5, .55, 3.5); m.hold('weapon', c['weapon'], (.2, .9, H('chest', (1.5, -2.1, -1.5), (.72, .35, .6), (-.6, 0, .8))), (3.9, 4.6, c['weapon']))
    touch = H('ground', V(*spot) + V(-.25, .1, .35), (.75, -.6, .2), (0, 0, 1)); tap = .16 * (np.sin(2 * np.pi * 3.4 * t) > .3) * (t > 2.5) * (t < 3.5); tap = smooth(tap, .03)
    return hands_right(m.hold('hand_l', c['left'], (.75, 1.3, Loose('chest', (-1.2, 2.3, -1.5)), (.2, .6, 0)), (1.45, 1.98, H('ground', V(*spot) + V(-.45, .05, 0), (.7, -.7, 0), (0, 0, 1)), (.3, .7, 0)), (2.3, 2.5, H('ground', np.stack([spot[0] - .5 + tap, spot[1] + .1 + 0 * t, spot[2] + .2 + 0 * t], -1), (.8, -.6, 0), (0, 0, 1))), (3.55, 4.15, c['left'], (.5, .5, .6))), c)
def ear(carry, seconds=4.2):
    """Somebody speaks to him: the left hand goes up to his ear, to the thing in it or to the edge of his cap, he bends his head to it, listens, looks round and lets the hand sink."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); free = Loose('chest', (1.7, 2.7, .2)); m.add('look.turn', row(m, (0, o), (.3, o), (1.0, (14, 12, -9)), (2.0, (12, 14, -10)), (2.4, (-22, 2, -6)), (3.0, (-26, 1, -5)), (3.6, o), (seconds, o))).add('back.turn', row(m, (0, o), (.3, o), (1.1, (4, 4, -2)), (2.6, (-3, 1, -2)), (3.7, o), (seconds, o)))
    held_still(m, left=((.2, .65, free, (.3, .5, 0)), (.6, 1.05, AT_EAR, (.1, .5, 0)), (2.95, 3.35, free, (.1, .5, 0)), (3.3, 4.0, c['left'], (.3, .4, 0)))); return m.key('fist_l', (0, None), (.3, None), (.9, .3), (3.0, .3), (3.7, None), (seconds, None)).key('index_l', (0, None), (.3, None), (.9, .12), (3.0, .12), (3.7, None), (seconds, None))
AT_EAR = Hold('head', (.30, 1.52, -.10), (-.34, -.56, .75), (-.85, .1, -.35))
def plant(carry='pistol', seconds=5.5):
    """Who works in secret lays a charge: hand at his ear he makes sure that nobody looks, the pistol goes under his jacket, the same hand brings out the charge, he steps up, presses it against what stands before him and sets it with the left; then the pistol is in his hand again. The charge is the `other`; from where his hand leaves it on, the one that the game lays there is seen."""
    m = begin(seconds, carry); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; breathe(m, .6, sway=.3); t = m.t; o = (0, 0, 0); H = Hold; r = lambda *q: row(m, *q); press = knock(t, 2.5, 3., .5)
    m.feet(((lx, ly, la), (1.75, 2.2, lx + 1.7, ly, 6, .45), (4.0, 4.5, lx, ly, la, .4)), ((rx, ry, ra),), dict(l=[(0, 0)], r=[(0, 0), (1.8, 0), (2.3, 24), (3.9, 24), (4.4, 0), (seconds, 0)]))
    m.add('hips.place', r((0, o), (1.65, o), (2.3, (1.25, .1, -.55)), (3.8, (1.25, .1, -.6)), (4.55, o), (seconds, o)) + np.stack([.12 * press, 0 * t, 0 * t], -1)).add('hips.turn', r((0, o), (1.65, o), (2.3, (12, 8, 0)), (3.8, (8, 8, 0)), (4.55, o), (seconds, o))).add('back.turn', r((0, o), (.6, (6, 2, 0)), (1.2, (12, 8, 2)), (1.7, (10, 6, 0)), (2.3, (14, 14, 0)), (3.0, (2, 18, 0)), (3.7, (2, 16, 0)), (4.3, (12, 8, 2)), (5.0, o), (seconds, o)))
    m.add('look.turn', r((0, o), (.35, (34, 4, -6)), (.75, (38, 6, -8)), (1.05, (-30, 2, -4)), (1.45, (-36, 2, 0)), (1.8, (0, 12, 0)), (2.4, (-6, 20, 0)), (3.5, (-4, 24, 0)), (3.75, (44, 2, 0)), (4.15, (50, 0, 0)), (4.6, (-8, 2, 0)), (5.1, o), (seconds, o)))
    spot = V(4.75, -.35, 8.15); under = H('chest', (1.45, .55, .55), (-.12, 1, -.1), (.1, .1, 1)); edge = H('chest', (1.85, -.55, .45), (-.05, .95, .1), (.1, -.1, 1)); wall = H('ground', spot, (0, 1, 0), (0, 0, 1)); grip = H('other', (0, .30, -.05), (0, -1, 0), (0, 0, 1))
    m.hold('other', H('chest', (1.35, .85, .6), (-1, -.12, 0), (.1, .1, 1)), (1.35, 1.62, H('chest', (2.05, -.25, .5), (-1, .1, 0), (.1, -.1, 1))), (1.7, 2.5, wall)).set('other.size', soft((t - 1.28) / .05) * (1 - soft((t - 3.58) / .05))).set('weapon.size', 1 - soft((t - 1.03) / .05) * (1 - soft((t - 4.42) / .05)))
    for b in ('load', 'muzzle'): b in m.lie and b + '.size' in m.base and m.set(b + '.size', m.of('weapon.size'))
    m.hold('hand_r', c['right'], (.35, .85, edge, (.3, 0, .1)), (.85, 1.12, under), (1.2, 1.3, grip), (2.85, 3.5, Loose('chest', (2.0, -1.5, -.6)), (-.2, 0, 0)), (3.9, 4.3, under, (.25, 0, 0)), (4.45, 4.7, edge), (4.72, 5.3, c['right'], (.3, 0, .1)))
    tap = smooth(.13 * (np.sin(2 * np.pi * 3.2 * t) > .2) * (t > 2.95) * (t < 3.6), .03); dial = H('ground', np.stack([spot[0] - .72 + tap, spot[1] + .62 + 0 * t, spot[2] - .05 + 0 * t], -1), (.75, -.62, .1), (.1, 0, 1))
    m.hold('hand_l', c['left'], (.02, .32, AT_EAR, (.4, .6, 0)), (1.3, 1.9, Loose('chest', (1.5, 2.5, -1.6)), (.2, .5, 0)), (2.55, 2.95, dial, (-.2, .3, .1)), (3.65, 4.4, c['left'], (-.2, .5, 0)))
    for n, a, b in (('fist_l', .3, .45), ('index_l', .12, .1)): m.key(n, (0, None), (.3, a), (1.2, a), (2.6, b), (3.7, b), (4.4, None), (seconds, None))
    return m.key('fist_r', (0, None), (2.6, None), (2.9, .45), (3.9, .4), (4.3, None), (seconds, None)).key('index_r', (0, None), (1.1, .8), (2.6, .8), (2.9, .4), (4.2, .8), (4.7, None), (seconds, None))
def stab_ready(carry, seconds=.8333):
    """Low and near, the knife in the left hand goes back."""
    m = begin(seconds, carry); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k = m.key; k('hips.place', (0, None), (.3, (-1.2, .1, 6.9)), (.6, (-1.0, .1, 5.7)), (.83, (-1.5, .1, 5.45))); k('hips.turn', (0, None), (.4, (34, 4, 0)), (.83, (48, 14, 0))); k('back.turn', (0, None), (.4, (18, 6, 4)), (.83, (36, 20, 6))); k('look.turn', (0, None), (.5, (10, 10, 0)), (.83, (0, 12, -6)))
    m.feet(((lx, ly, la), (.04, .36, -3.3, 1.2, 48, .6)), ((rx, ry, ra), (.34, .7, 1.7, -1.0, -2, .7))); m.hold('weapon', c['weapon'], (.05, .6, Hold('chest', (1.0, -2.3, -2.3), (.7, .3, -.62), (.6, 0, .78)))); m.set('other.size', soft((m.t - .12) / .08)); return hands_right(m.hold('hand_l', c['left'], (.0, .25, Loose('chest', (.6, 2.4, -2.2))), (.3, .8, Hold('chest', (-1.3, 3.4, .6), (1, -.1, -.1), (.1, .3, 1)))), c)
def stab(carry, seconds=1.3667):
    """The blow is in the first pictures, the whole weight behind it; he draws it back and is himself again."""
    a = stab_ready(carry).solve(); m = begin(seconds, carry); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k = m.key; was = lambda n: a.of(n)[-1]
    k('hips.place', (0, was('hips.place')), (.1, (1.6, .1, 5.9)), (.22, (3.1, .1, 5.6)), (.42, (3.2, .1, 5.5)), (.8, (1.0, 0, 6.9)), (1.18, None), (seconds, None)); k('hips.turn', (0, was('hips.turn')), (.1, (-26, 12, 0)), (.3, (-42, 14, 0)), (.46, (-40, 14, 0)), (.85, (-8, 6, 0)), (1.2, None)); k('back.turn', (0, was('back.turn')), (.1, (-28, 8, 0)), (.28, (-36, 10, 0)), (.46, (-32, 12, 0)), (.85, (-4, 6, 0)), (1.2, None)); k('look.turn', (0, was('look.turn')), (1.2, None))
    m.feet(((-3.3, 1.2, 48), (.0, .24, 5.2, 1.0, 4, .7), (.55, 1.0, lx, ly, la, .5)), ((1.7, -1.0, -2), (.66, 1.08, rx, ry, ra, .3)), dict(l=[(0, 0)], r=[(0, 0), (.1, 0), (.28, 40), (.5, 40), (.75, 0), (1.3, 0)])); m.hold('weapon', a.holds['weapon'][1][-1][2], (.45, 1.1, c['weapon'])); m.set('other.size', 1 - soft((m.t - .95) / .08))
    return hands_right(m.hold('hand_l', a.holds['hand_l'][1][-1][2], (.0, .15, Hold('chest', (4.3, 1.1, 1.3), (1, .1, 0), (.1, .5, .85))), (.42, .66, Hold('chest', (1.8, 2.2, -.4), (1, 0, .1), (0, .3, 1))), (.6, .95, Loose('chest', (.6, 2.4, -2.2))), (.95, 1.3, c['left'])), c)
def round_the_shaft(m, hands, rounds=2):
    """Fists that hold a shaft along z turn about it as it suits the wrists best, from picture to picture. hands: {side: place on the shaft}."""
    ways = np.radians(np.arange(0, 360, 15)); cost = {k: [] for k in hands}; x = lambda w: rows(np.cos(w), np.sin(w), 0 * w)
    for w in ways:
        for k, at in hands.items(): m.hold(f'hand_{k}', Hold('weapon', at, x(np.full(m.n, w)), (0, 0, 1)))
        m.solve(3)
        for k in hands: tw, bend, side = m.about['_wrist'][k]; cost[k].append((tw / 70) ** 2 + 8 * np.maximum(np.abs(tw) / 90 - 1, 0) + (bend / 55) ** 2 + (side / 40) ** 2)
    gap = np.abs((ways[:, None] - ways[None] + np.pi) % (2 * np.pi) - np.pi); way = {}
    for k in hands: c = np.stack(cost[k], -1); m.about.setdefault('ways', {})[k] = c; i, _ = min((cheapest(c, (gap / .26) ** 2 * .06, x0) for x0 in {int(c[0].argmin()), int(c[-1].argmin()), int(c[m.n // 2].argmin())}), key=lambda r: r[1]); r = np.unwrap(ways[i]); way[k] = smooth(r, .05, m.loop and abs(r[0] - r[-1]) < .8)
    for k, at in hands.items(): m.hold(f'hand_{k}', Hold('weapon', at, x(way[k]), (0, 0, 1)))
    return m
def hammer(carry='bare', seconds=1.9):
    """He builds: with both hands he drags the great hammer off the ground, bent back against its weight, past his right side and over the shoulder, and at once throws it and himself ahead and down; it strikes, springs back and lies for a breath. One blow a round. The hammer: its shaft along Z, its head at z 3.1, half of it 1.6 long and 1 thick."""
    f = seconds / 1.9; hit = 1.36 * f; HEAD, LEFT_, RIM = 3.1, -5.2, (1.6, 1.); K = lambda *q: curve([(a * f, b) for a, b in q], m.t, m.seconds)
    m = Move(seconds, True, {**EMPTY_EASE, 'fist_l': .95, 'index_l': .9, 'fist_r': .95, 'index_r': .9, 'knee_l.out': 26, 'knee_r.out': 14, 'elbow_l': (.1, .8, -.5), 'elbow_r': (-.2, -.8, -.5)}, carry=carry).feet(((1.9, 1.5, 12),), ((-1.6, -1.5, -34),), dict(l=[(0, 0)], r=[(0, 16 * f), (.5 * f, 2), (1.1 * f, 2), (hit, 26), (1.56 * f, 20)])); t = m.t
    end = 1 - soft((t - 1.58 * f) / (.28 * f)); jolt = knock(t, hit, 3.4, .32) * end; late = knock(t, hit + .03, 3.0, .35) * end
    #                  it lies               he leans back against it, and it gives way slowly                  it is up                 he throws himself after it         it strikes               it lies
    m.set('hips.place', K((0, (.15, -.05, 6.2)), (.2, (.1, -.05, 6.05)), (.5, (-.9, -.15, 6.35)), (.8, (-1.0, -.3, 6.85)), (1.05, (-.75, -.35, 7.5)), (1.13, (-.55, -.3, 7.5)), (1.26, (.3, -.1, 6.8)), (1.39, (.5, 0, 5.75)), (1.6, (.25, 0, 6.05)), (1.9, (.15, -.05, 6.2)))).set('hips.turn', K((0, (4, 27, 0)), (.2, (4, 22, 0)), (.5, (-10, 8, 3)), (.8, (-24, 0, 5)), (1.05, (-36, -8, 5)), (1.24, (-8, 8, 2)), (1.38, (10, 34, 0)), (1.6, (5, 28, 0)), (1.9, (4, 27, 0))))
    m.set('back.turn', K((0, (5, 42, 0)), (.2, (5, 38, 0)), (.5, (-8, 24, 5)), (.8, (-20, 4, 8)), (1.06, (-28, -14, 9)), (1.24, (-6, 12, 3)), (1.38, (9, 53, 0)), (1.6, (6, 45, 0)), (1.9, (5, 42, 0)))).set('look.turn', K((0, (0, 34, 0)), (.5, (4, 30, -5)), (.85, (0, 14, -4)), (1.08, (0, 8, 4)), (1.36, (0, 34, 0)), (1.9, (0, 34, 0)))); m.add('back.turn', -5 * jolt, 1).add('hips.place', .12 * jolt, 2).add('look.turn', 9 * late, 1)
    w = curve([(a * f, b) for a, b in ((0, 0.), (.1, .01), (.3, .13), (.55, .33), (.8, .60), (.98, .88), (1.08, 1.0), (1.14, 1.04), (1.9, 1.04))], t)[:, 0] + .96 * np.clip((t - 1.11 * f) / (hit - 1.11 * f), 0, 1) ** 1.8; path = lambda *q: curve(q, w)          # 0 it lies, 1 it is behind his shoulder, 2 it strikes; what comes after 2 is only there so that it does not slow down before the blow
    z = unit(path((0, (.98, -.03, -.2)), (.15, (.95, -.22, -.02)), (.3, (.80, -.56, .2)), (.65, (.1, -.72, .7)), (1, (-.72, -.34, .6)), (1.3, (-.6, -.22, .75)), (1.55, (.0, -.1, 1)), (1.8, (.80, -.03, .6)), (2, (.98, -.03, -.2)), (2.25, (.7, -.03, -.9))))
    at = path((0, (3.75, -.1, 3.48)), (.15, (2.7, .0, 4.15)), (.3, (1.75, -.15, 5.35)), (.65, (1.6, -.1, 8.4)), (1, (1.8, -1.15, 11.4)), (1.3, (2.95, -1.25, 11.4)), (1.55, (4.1, -.75, 9.3)), (1.8, (4.3, -.1, 5.9)), (2, (3.75, -.1, 3.48)), (2.25, (3.1, -.1, 2.0))); right = path((0, -4.1), (.2, -4.0), (.4, -3.5), (.65, -2.8), (1, -3.9), (2, -4.1))[:, 0]
    s_ = np.maximum(t - hit, 0) / f; air = lambda a, b, h: h * np.clip(4 * (s_ - a) * (b - s_) / (b - a) ** 2, 0, 1); z = unit(z + V(0, 0, 1) * ((air(0, .2, 1.1) + air(.2, .31, .3)) / (HEAD - LEFT_))[:, None])
    low = (at + z * (HEAD - LEFT_))[:, 2] - RIM[0] * np.sqrt(1 - z[:, 2] ** 2) - RIM[1] * np.abs(z[:, 2]); z = unit(z + V(0, 0, 1) * (np.maximum(-low, 0) / (HEAD - LEFT_))[:, None]); m.about['low'] = low          # not into the ground
    face = np.cross(V(0, 1, 0), z); m.hold('weapon', Hold('ground', at - z * LEFT_, face, z)); round_the_shaft(m, dict(l=rows(0, 0, np.full(m.n, LEFT_)), r=rows(0, 0, right))); return m.solve()
def sweep(carry='bare', seconds=2.4):
    """He goes over the ground before him with what he holds, from side to side."""
    m = Move(seconds, True, {**EMPTY_EASE, 'hips.place': (-.2, 0, 7.4), 'look.turn': (0, 30, 0), 'fist_r': .95, 'fist_l': .9, 'index_r': .9, 'index_l': .85}, carry=carry).feet(((.9, 1.0, 8),), ((-.9, -1.0, -24),)); w = 2 * np.pi * m.t / seconds; s_ = np.sin(w); m.set('hips.turn', np.stack([-8 + 24 * s_, 8 + 0 * w, 4 * s_], -1)).set('back.turn', np.stack([30 * np.sin(w - .2), 20 + 0 * w, 5 * s_], -1)).add('look.turn', np.stack([34 * np.sin(w + .2), 0 * w, 0 * w], -1)).add('hips.place', np.stack([0 * w, .45 * s_, -.2 - .15 * np.cos(2 * w)], -1))
    h = Hold('chest', (1.9, -1.2, -2.3), (.8, .1, -.6), (.6, 0, .8)); return m.hold('hand_r', h).hold('hand_l', Hold('chest', (2.6, .3, -2.2), (.6, -.75, 0), (.6, .3, .7)))
def prime(carry='bare', seconds=.8):
    """He ducks over the trigger, and then he leaps up with it, both arms flung wide and his head back, and that is the last one sees."""
    m = begin(seconds, carry); k = m.key; c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k('hips.place', (0, None), (.28, (.2, -.1, 5.6)), (.46, (.7, 0, 7.7)), (.68, (1.2, 0, 9.3)), (.8, (1.4, 0, 9.4))); k('hips.turn', (0, None), (.28, (-26, 20, 0)), (.55, (10, -8, 0)), (.8, (22, -12, 0))); k('back.turn', (0, None), (.28, (-18, 36, 0)), (.52, (8, -14, 0)), (.8, (14, -24, 0))); k('look.turn', (0, None), (.28, (0, 34, 0)), (.55, (0, -26, 0)), (.8, (0, -34, 0)))
    m.feet(((lx, ly, la), (.02, .24, 1.4, 1.1, 6, .4), (.44, .96, 1.6, 1.5, 10, 2.4)), ((rx, ry, ra), (.45, 1.0, -.6, -1.5, -30, 2.9)), dict(l=[(0, 0), (.3, 0), (.46, 44), (.8, 50)], r=[(0, 0), (.3, 10), (.46, 50), (.8, 62)])); k('fist_r', (0, None), (.2, .95)); k('index_r', (0, None), (.2, .9)); m.about['air_until'] = 9.
    return m.hold('hand_l', c['left'], (.0, .26, Loose('chest', (2.3, 1.2, -.6))), (.3, .54, Loose('chest', (-.2, 4.3, 3.2)))).hold('hand_r', c['right'], (.0, .26, Loose('chest', (2.3, -.6, -.3))), (.3, .54, Loose('chest', (.2, -2.9, 5.6))))
# a box before the belly, both arms round it
# his crate lies on both hands and lower arms before his chest, and he leans back against its weight
BOX = Hold('chest', (2.55, 0, -.95)); carried('box', {}, {**EMPTY_EASE, 'hips.place': (-.3, 0, 7.45), 'hips.turn': (0, -5, 0), 'back.turn': (0, -6, 0), 'look.turn': (0, 0, 0), 'fist_l': .12, 'index_l': .1, 'fist_r': .12, 'index_r': .1, 'elbow_l': (-.5, .5, -.7), 'elbow_r': (-.5, -.5, -.7)}, EASE_FEET, BOX, left=Hold('weapon', (.45, 1.5, -.12), (1, -.12, .06), (.1, 1, -.1)), right=Hold('weapon', (.45, -1.5, -.12), (1, .12, .06), (.1, -1, -.1)), rest=(0, 1.2), aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=BOX, gait=dict(lean=-6))
LAID = Hold('ground', (2.7, -2.5, .42), (.97, .2, .02), (.2, -.95, .15)); POLE = V(7.9, -.3, 0)                                # his rifle beside him on the ground; where the flag goes up
def laid(carry): return moved(LAID, (0, -.4, .65)) if carry == 'hip' else LAID                                # a heavy gun is thicker
def flag_hands(m, t, pace=0.):
    """Both hands on the pole. pace: the right one pulls the line, so often a second."""
    w = 2 * np.pi * pace * t; pull = .75 * np.sin(w) if pace else 0 * t; return Hold('ground', POLE + np.stack([-.25 + 0 * t, .15 + 0 * t, 4.6 + .08 * np.sin(w)], -1), (.75, -.65, 0), (0, 0, 1)), Hold('ground', POLE + np.stack([-.75 - .05 * np.cos(w), -.75 + 0 * t, 5.2 + pull], -1), (.9, .4, 0), (.1, 0, 1)), pull
FLAG_KNEE = {'hips.place': (2.6, 0, 4.15), 'hips.turn': (0, 10, 0), 'back.turn': (0, 20, 0), 'look.turn': (0, -8, 0)}; FLAG_FEET = ((5.2, 1.05, 4), (-.2, -1.0, -8))
def plant_flag(carry, seconds=3.4333):
    """His weapon goes to the ground, he kneels, takes the pole from behind his shoulder, swings it over and sets it up."""
    m = begin(seconds, carry); f = seconds / 3.4333; t = m.t / f; (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']; c = CARRY[carry]; k = lambda n, *q: m.key(n, *[(a * f, b) for a, b in q]); s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; F = FLAG_KNEE
    k('hips.place', (0, None), (.3, (.4, 0, 6.8)), (.72, (.9, -.35, 3.75)), (1.0, (.9, -.35, 3.7)), (1.25, (1.3, -.05, 4.15)), (1.7, (1.3, -.1, 4.5)), (2.2, (1.4, 0, 4.6)), (2.75, (2.6, 0, 4.05)), (3.43, F['hips.place'])); k('hips.turn', (0, None), (.4, (10, 10, 0)), (.75, (-14, 36, 8)), (1.0, (-14, 36, 8)), (1.5, (-10, 0, 0)), (2.1, (-4, -4, 0)), (2.75, (0, 12, 0)), (3.43, F['hips.turn']))
    k('back.turn', (0, None), (.4, (-4, 24, 4)), (.75, (-12, 50, 16)), (1.0, (-12, 50, 16)), (1.35, (-4, 14, 4)), (1.6, (-16, -4, -6)), (2.1, (-8, -12, -2)), (2.72, (0, 26, 0)), (3.43, F['back.turn'])); k('look.turn', (0, None), (.4, (-20, 24, 0)), (.9, (-30, 32, 0)), (1.5, (-12, -4, 0)), (2.2, (0, -12, 0)), (2.8, (0, 12, 0)), (3.43, F['look.turn']))
    a, b = FLAG_FEET; m.feet(((lx, ly, la), (.05 * f, .55 * f, 3.8, 1.05, 4, .5), (2.3 * f, 2.7 * f, *a, .15)), ((rx, ry, ra), (.45 * f, .8 * f, -1.3, -1.0, -8, .1), (2.35 * f, 2.75 * f, *b, .04)), dict(r=[(0, 0), (.4 * f, 0), (.8 * f, 58), (seconds, 58)])); l, r, _ = flag_hands(m, m.t)
    swing = Loose('ground', (1.9, -2.2, 11.2)); over = Loose('ground', (4.2, -1.2, 9.6)); m.hold('weapon', c['weapon'], *s_((.3, .95, laid(carry), (.9, -.9, .5)))); m.hold('hand_l', c['left'], *s_((.1, .45, Loose('chest', (2.0, 2.0, -2.2))), (.95, 1.4, Loose('chest', (1.2, 2.5, -1.2))), (1.85, 2.3, Loose('ground', (4.7, .7, 9.5))), (2.4, 2.83, l)))
    k('fist_l', (0, None), (1.0, None), (1.3, .3), (2.2, .9), (3.43, .9)); k('fist_r', (0, None), (.95, .9), (1.15, .3), (1.55, .9), (3.43, .9)); return m.hold('hand_r', c['right'], *s_((.98, 1.5, Loose('chest', (-1.0, -2.1, 3.0)), (.3, -1, .6)), (1.55, 1.95, swing), (2.0, 2.4, over), (2.45, 2.83, r)))
def raise_flag(carry, seconds=1.6):
    """The left hand holds the pole, the right one hauls the flag up, pull after pull, and he looks after it."""
    m = Move(seconds, True, {**CARRY[carry]['base'], **FLAG_KNEE, 'fist_l': .9, 'fist_r': .9}, CARRY[carry]['lie'], carry=carry).feet((FLAG_FEET[0],), (FLAG_FEET[1],), dict(l=[(0, 0)], r=[(0, 58)])); l, r, pull = flag_hands(m, m.t, 2 / seconds); m.add('back.turn', np.stack([5 * pull, -4 * pull, 0 * pull], -1)).add('hips.place', np.stack([0 * pull, 0 * pull, .12 * pull], -1)).add('look.turn', np.stack([0 * pull, -7 + 2 * pull, 0 * pull], -1)); return m.hold('weapon', laid(carry)).hold('hand_l', l).hold('hand_r', r)

# a case with a lid: 0 in the handle, x along it, its bottom at z -2.9. The lid is the `load`, its hinge the edge at the bottom
CASE_GRIP = Hold('weapon', (0, 0, 0), (.1, 0, -1), (1, 0, .1)); TYPING = {'hips.place': (-.6, 0, 2.75), 'hips.turn': (0, 16, 0), 'back.turn': (0, 36, 0), 'look.turn': (0, 26, 0), 'fist_l': .45, 'fist_r': .45, 'index_l': .35, 'index_r': .35, 'elbow_l': (-.5, .8, .2), 'elbow_r': (-.5, -.8, .2), 'knee_l.out': 14, 'knee_r.out': 14}; TYPING_FEET = ((-1.9, .8, 24), (-2.1, -.8, -24))
carried('case', {'load': (0, 0, -2.9), 'muzzle': (2.2, 0, -1.6), 'box': (3.2, .45, 3.7)}, {**EMPTY_EASE, 'fist_r': .9, 'index_r': .85, 'hips.turn': (-3, 0, 1), 'back.turn': (1, 0, 2)}, EASE_FEET, Hold('chest', (.15, -2.7, -3.35), (1, .05, 0)), left=SIDE, right=CASE_GRIP, rest=(88, .5), aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=Hold('chest', (.1, -3.3, -3.05), (.95, -.3, .05)), walk=Hold('chest', (.1, -3.0, -3.25), (.95, -.3, 0)),
    swing='l', strap=CASE_GRIP, slung=Hold('chest', (.15, -2.75, -3.6), (1, .05, 0)), fall=Hold('chest', (2.2, -2.9, -1.7), (.5, .85, .1), (-.75, .45, .45)))
CARRY['case']['sprint'] = CARRY['bare']['sprint'] = CARRY['pistol']['sprint'] = dict(lean=34, bob=.54); CARRY['bomber'] = {**CARRY['bare'], 'sprint': dict(seconds=.6667, stride=14.8, lean=46), 'base': {**EMPTY_EASE, 'hips.place': (-.1, .05, 7.3), 'hips.turn': (8, 8, -1), 'back.turn': (-4, 15, 2), 'look.turn': (-3, 2, 0), 'fist_r': .85, 'index_r': .6}, 'feet': ((-1.35, 1.35, 26), (1.3, -1.15, -10))}      # free hands: a sprint; the bomber throws himself at his end
def like_bare(base, **more): return {**CARRY['bare'], 'base': {**EMPTY_EASE, **base}, **more}
# the hijacker stands bent, one hand in the other before his belly, looks up from below and runs low with his arms wide; the saboteur stands with his legs apart and his hands ready, and runs with his head down, as small as he can
CARRY['thief'] = like_bare({'hips.place': (-.35, -.12, 7.35), 'hips.turn': (-4, 13, 2), 'back.turn': (5, 22, -3), 'look.turn': (12, 3, 0), 'fist_l': .55, 'index_l': .5, 'fist_r': .75, 'index_r': .6, 'elbow_l': (-.5, 1, -.5), 'elbow_r': (-.5, -1, -.5)}, feet=((.55, .9, 12), (-.55, -.95, -24)), left=Loose('chest', (2.0, 1.05, -1.35)), right=Loose('chest', (1.95, -1.1, -.95)), spread=(.3, 1.0, .6),
    sprint=dict(seconds=.6, stride=12.4, lean=41, high=7.35, bob=.34, on=.36, land=1.35, wide=.48, toe_out=13, heel=[(0, 16), (.2, 10), (.5, 18), (1, 58)], swing=[(.2, -3.1, 2.3, 66), (.45, -1.3, 2.6, 54), (.7, 1.1, 2.0, 24), (.9, 1.75, .8, 16)]))          # many short steps on his toes
CARRY['sneak'] = like_bare({'hips.place': (-.1, -.1, 7.05), 'hips.turn': (-12, 9, 0), 'back.turn': (6, 15, 0), 'look.turn': (2, 3, 0), 'fist_l': .3, 'index_l': .25, 'fist_r': .3, 'index_r': .25, 'elbow_l': (-.9, .7, -.3), 'elbow_r': (-.9, -.7, -.3)}, feet=((1.3, 1.35, 14), (-1.15, -1.35, -32)), left=Loose('chest', (1.35, 2.1, -2.2)), right=Loose('chest', (1.0, -2.15, -2.4)), spread=(.45, .7, -.45),
    sprint=dict(seconds=.8667, stride=17.6, lean=46, high=7.1, bob=.2, on=.42, land=3.0, wide=.95, toe_out=10, heel=[(0, 8), (.2, 2), (.5, 5), (1, 54)], swing=[(.2, -3.7, 2.4, 66), (.48, -.7, 3.9, 38), (.74, 2.3, 3.2, 6), (.92, 3.2, 1.1, 2)]))          # long low strides, the knee high before him, the foot set down softly
CARRY['worker'] = like_bare({}, left=Loose('chest', (1.15, 1.6, -1.6)), right=Loose('chest', (1.1, -1.65, -1.75)), sprint=dict(seconds=.7333, stride=15., lean=15, high=7.7, bob=.6, on=.34, land=1.9, wide=.98, toe_out=17, heel=[(0, -3), (.1, 0), (.5, 2), (1, 46)], swing=[(.22, -3.1, 1.9, 50), (.45, -1.3, 2.4, 42), (.7, 1.5, 2.2, 4), (.9, 2.3, .9, -4)]), spread=(-.2, .5, .1))          # upright and with his legs apart, as one runs without shoes: the whole sole comes down at once
def wary(carry, seconds=5.):
    """Who should not be here: he kneads his hands, looks over one shoulder, then over the other, and never for long to one side."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); m.add('look.turn', row(m, (0, o), (.16, o), (.42, (58, -2, -4)), (.95, (64, 1, -4)), (1.25, (18, 5, 0)), (1.7, (10, 6, 0)), (1.98, (-58, 0, 4)), (2.7, (-66, 2, 4)), (3.05, (-12, 3, 0)), (3.5, (34, 1, -2)), (3.9, (30, 2, -2)), (4.35, o), (5., o)))
    m.add('back.turn', row(m, (0, o), (.2, o), (.55, (17, -3, 0)), (1.0, (18, -2, 0)), (1.5, (2, 3, 0)), (2.15, (-17, -2, 0)), (2.75, (-18, 0, 0)), (3.4, (4, 1, 0)), (4.2, o), (5., o))).add('hips.place', row(m, (0, o), (.3, o), (.8, (.1, .26, -.04)), (1.5, (0, .1, -.12)), (2.3, (.05, -.26, -.03)), (3.1, (0, -.1, -.1)), (4.2, o), (5., o)))
    w = 2 * np.pi * np.round(1.2 * seconds) * m.t / seconds; rub = lambda a: np.stack([.10 * np.sin(w + a), .05 * np.cos(w + a), .12 * np.sin(w + a + .6)], -1); return held_still(m).hold('hand_l', Loose('chest', c['left'].at + rub(0))).hold('hand_r', Loose('chest', c['right'].at + rub(2.4)))
def swings(make, length=2.3, damping=.5, thick=1.0):
    """What hangs on the bone `bag` at his right hip swings there by its weight, is pushed out by the thigh, and lies on the ground with who lies there."""
    def made(carry):
        m = make(carry)
        if not hasattr(m, 'W'): m.solve()
        K = SKELETON; n = m.n; (h, R), (leg, L), (bag, _) = m.W['hips'], m.W['leg_r'], m.W['bag']; top = bag + mul(R, V(0, 0, 1.1)); k = 6; dt = 1 / RATE / k
        pace = np.gradient(smooth(top, .03, m.loop), 1 / RATE, axis=0); push = np.clip(smooth(np.gradient(pace, 1 / RATE, axis=0), .03, m.loop), -150, 150); joint, knee = K.way('hips', 'leg_r') - K.way('hips', 'bag'), K.way('leg_r', 'shin_r'); far = np.linalg.norm(knee); thigh = mul(back(R), mul(L, knee)) / far; ends = np.array([(.35, -.5, -1.15), (-.35, -.5, -1.15), (0, -.48, -.5)])
        def about_hip(d): roll, pitch = np.arcsin(np.clip(d[1], -1, 1)), np.arctan2(-d[0], -d[2]); (sr, cr), (sp, cp) = (np.sin(roll), np.cos(roll)), (np.sin(pitch), np.cos(pitch)); return np.array([(cp, sp * sr, sp * cr), (0, cr, -sr), (-sp, cp * sr, cp * cr)])
        def free(i, u):          # where it may hang: not in the thigh, not below the ground
            d = R[i].T @ u; up_ = R[i].T @ V(0, 0, 1)
            for _ in range(2):
                for e in ends:
                    q = about_hip(d) @ e; c = joint + thigh[i] * np.clip((q - joint) @ thigh[i], 0, far); o = q - c; deep = thick - np.linalg.norm(o - thigh[i] * (o @ thigh[i]))
                    if deep > 0: d = unit(d + unit(o * V(.35, 1, .35) + V(0, -.05, 0)) * deep / 1.25)
                    low = .16 - (bag[i, 2] + R[i][2] @ (about_hip(d) @ e))
                    if low > 0: d = unit(d + up_ * low / 1.25)
            return R[i] @ d
        u = free(0, V(0, 0, -1)); v = np.zeros(3); U = np.zeros((n, 3)); w = np.sqrt(G / length)
        for i in ([*range(n)] * 4 if m.loop else range(n)):
            for _ in range(k): f = (V(0, 0, -G) - push[i]) / length; f = f - u * (f @ u); v = v + (f - 2 * damping * w * v) * dt; q = free(i, unit(u + v * dt)); v = np.clip((q - u) / dt, -14, 14); v -= q * (v @ q); u = q
            U[i] = u
        U = unit(smooth(U, .03, m.loop)); d = mul(back(R), U); roll = np.degrees(np.arcsin(np.clip(d[:, 1], -1, 1))); pitch = np.degrees(np.unwrap(np.arctan2(-d[:, 0], -d[:, 2]))); T = turn(0 * pitch, pitch, roll); assert np.abs(mul(T, V(0, 0, -1)) - d).max() < .02
        m.W['bag'] = (bag, R @ T); m.local['bag'] = (m.local['bag'][0], T); return m
    return made
ON_GROUND = Hold('ground', (2.35, 0, .47), (0, -1, 0), (-1, 0, 0))
def lid(open_): a = -108 * open_; R = turn(0, 0, a); return Hold('weapon', CARRY['case']['lie']['load'], R[:, :, 0], R[:, :, 2])
def keys(t, e, wake=1.):
    """The hand over the keys, its fingers at work."""
    g = np.random.default_rng(3 + e); w = sum(a * np.sin(2 * np.pi * (f * t + g.random())) for a, f in ((.06, 2.5), (.05, 4.1666667), (.04, 5.8333333))); return Hold('ground', np.stack([3.55 + .14 * np.sin(2 * np.pi * t / 1.2 + e) * wake, .66 * e + .16 * np.sin(2 * np.pi * t / 2.4 + e) * wake, 1.3 + np.maximum(1.6 * w, -.05) * wake], -1), (.96, -.28 * e, -.05), (.05, -e, .3))
def open_case(carry='case', seconds=4.):
    """He goes down on his knees, lays the case before him, opens the lid and puts his hands on the keys."""
    m = begin(seconds, carry); f = seconds / 4.; t = m.t / f; (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']; c = CARRY[carry]; k = lambda n, *q: m.key(n, *[(a * f, b) for a, b in q]); s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; T = TYPING
    k('hips.place', (0, None), (.35, (-.1, 0, 6.6)), (.95, (.0, 0, 3.9)), (1.15, (-.1, 0, 3.5)), (1.45, (-.1, 0, 3.4)), (1.9, (-.4, 0, 3.0)), (2.3, T['hips.place']), (4, T['hips.place'])); k('hips.turn', (0, None), (.5, (-4, 8, 2)), (1.1, (-4, 34, 2)), (1.45, (-4, 34, 2)), (1.9, (0, 18, 0)), (2.5, T['hips.turn'])); k('back.turn', (0, None), (.5, (-8, 18, 4)), (1.15, (2, 52, 4)), (1.45, (2, 52, 4)), (1.9, (0, 42, 0)), (2.5, (4, 40, 0)), (3.2, T['back.turn'])); k('look.turn', (0, None), (.5, (-12, 24, 0)), (1.2, (-6, 34, 0)), (2.4, (0, 30, 0)), (3.2, T['look.turn'])); k('look.own', (0, 1), (4, 1))
    a, b = TYPING_FEET; m.feet(((lx, ly, la), (.4 * f, .85 * f, *a, .25)), ((rx, ry, ra), (.15 * f, .6 * f, *b, .3)), dict(l=[(0, 0), (.4 * f, 0), (.9 * f, 62), (1.6 * f, 72), (4 * f, 72)], r=[(0, 0), (.15 * f, 0), (.7 * f, 62), (1.6 * f, 72), (4 * f, 72)])); o = curve([(0, 0), (2.1 * f, 0), (2.75 * f, .92), (2.95 * f, 1), (4 * f, 1)], m.t)[:, 0]
    edge = lambda e: Hold('load', (.7 * -e, .15, 2.75), (0, 0, -1), (-e, 0, 0)); m.hold('weapon', c['weapon'], *s_((.3, .85, Hold('ground', (4.1, -3.0, 3.9), (.7, -.7, 0)), (.9, -1.5, .6)), (.8, 1.35, ON_GROUND))).hold('load', lid(o)); m.hold('hand_r', CASE_GRIP, *s_((1.38, 1.75, Loose('ground', (1.9, -1.6, 2.2))), (3.0, 3.6, keys(m.t, -1))))
    for n in ('fist_l', 'index_l', 'fist_r', 'index_r'): k(n, (0, None), (1.35, None), (1.7, .3), (3.4, T[n]))
    k('elbow_l', (0, None), (2., T['elbow_l'])); k('elbow_r', (0, None), (2., T['elbow_r'])); k('knee_l.out', (0, None), (1.6, 14)); k('knee_r.out', (0, None), (1.6, 14)); return m.hold('hand_l', c['left'], *s_((.7, 1.3, Loose('ground', (2.9, 1.9, 1.9))), (1.6, 2.05, Loose('ground', (2.15, .5, 1.35))), (2.1, 2.7, Loose('ground', (4.2, .7, 3.4))), (2.85, 3.5, keys(m.t, 1))))
def hack(carry='case', seconds=4.8):
    """His hands run over the keys; now and then he looks up at the picture."""
    m = Move(seconds, True, {**CARRY[carry]['base'], **TYPING}, CARRY[carry]['lie'], carry=carry).feet((TYPING_FEET[0],), (TYPING_FEET[1],), dict(l=[(0, 72)], r=[(0, 72)])); breathe(m, .8, sway=.5); nod = row(m, (0, 0), (1.9, 0), (2.3, 1), (3.1, 1), (3.5, 0), (4.8, 0))[:, 0]; m.add('look.turn', np.stack([12 * nod, -24 * nod, 0 * nod], -1)).add('back.turn', np.stack([0 * nod, -5 * nod, 0 * nod], -1))
    return m.hold('weapon', ON_GROUND).hold('load', lid(np.ones(m.n))).hold('hand_l', keys(m.t, 1)).hold('hand_r', keys(m.t, -1))
def backwards(f):
    """The same from its end to its beginning."""
    def turned_(carry):
        m = f(carry).solve(); m.W = {b: (p[::-1], R[::-1]) for b, (p, R) in m.W.items()}; m.local = {b: (p[::-1], R[::-1]) for b, (p, R) in m.local.items()}; m.ch = {k: v[::-1] for k, v in m.ch.items()}; return m
    return turned_

# ---------------------------------------------------------------- up a wall, down a rope
AT_HIS_SIDE = Hold('chest', (-.4, -2.2, -1.0), (-.05, -.08, -1), (1, 0, 0))                               # slung along his right side, mouth down: clear of back and pack, whatever he has there
def climb(carry='bare', seconds=1.7, way=7.):
    """Hand over hand up a wall that stands close before him. A round carries him up by `way`."""
    m = Move(seconds, True, {**EMPTY_EASE, 'look.turn': (0, -28, 0), 'fist_l': .55, 'fist_r': .55}, CARRY[carry]['lie'], carry=carry, climbs=way); w = 2 * np.pi * m.t / seconds; m.set('hips.place', np.stack([-1.15 + .3 * np.cos(2 * w), .95 * np.cos(w), 7.0 + .8 * np.cos(2 * w - .6)], -1)).set('hips.turn', np.stack([10 * np.cos(w), 8 + 0 * w, 14 * np.cos(w)], -1)).set('back.turn', np.stack([13 * np.cos(w), 4 + 4 * np.cos(2 * w), -19 * np.cos(w)], -1)).add('look.turn', np.stack([14 * np.cos(w + .5), 5 * np.cos(2 * w), 0 * w], -1))
    def grip(p, top, on=.62): p = p % 1; u = softer((p - on) / (1 - on)); z = np.where(p < on, top - way * p, top - way * on + (way * on) * u); return z, np.where(p < on, 0, np.sin(np.pi * np.clip((p - on) / (1 - on), 0, 1)))
    f = m.t / seconds
    for k, e in SIDES.items():
        z, off = grip(f + (0 if e > 0 else .5), 14.6); m.hold(f'hand_{k}', Hold('ground', np.stack([1.55 - .7 * off, 1.35 * e + 0 * z, z], -1), (.25, 0, 1), (.1, -e, 0))); z, off = grip(f + (.5 if e > 0 else 0), 5.7); m.set(f'foot_{k}.place', np.stack([.35 - .8 * off, 1.05 * e + 0 * z, z], -1)).set(f'foot_{k}.turn', np.stack([8. * e + 0 * z, -18 + 30 * off, 0 * z], -1)).set(f'foot_{k}.toe', 8 * (1 - off)).set(f'knee_{k}.out', 22)
    if CARRY[carry]['weapon']: m.hold('weapon', AT_HIS_SIDE)
    m.about['air'] = True; return m
def slide_down(carry, seconds=2.):
    """Down a rope: hand below hand, the feet hold it, and he sways."""
    m = Move(seconds, True, {**EMPTY_EASE, 'fist_l': .95, 'fist_r': .95, 'index_l': .9, 'index_r': .9}, CARRY[carry]['lie'], carry=carry, air=True); w = 2 * np.pi * m.t / seconds; S, C = np.sin, np.cos; m.set('hips.place', np.stack([-1.5 + .45 * S(w), .5 * C(w), 7.1 + .35 * S(2 * w)], -1)).set('hips.turn', np.stack([14 * S(w), -10 + 7 * C(w), 7 * S(w)], -1)).set('back.turn', np.stack([-9 * S(w), 12 - 7 * C(w), 3 * S(w)], -1)).set('look.turn', np.stack([16 * S(w + 1), 24 + 8 * C(w), 0 * w], -1))
    for k, e in SIDES.items(): m.set(f'foot_{k}.place', np.stack([.15 + .7 * S(w + .6 * e), .42 * e + .25 * C(w), 2.2 + .5 * (e < 0) + .7 * S(2 * w + e)], -1)).set(f'foot_{k}.limp', .6).set(f'knee_{k}.out', 26)
    if CARRY[carry]['weapon']: m.hold('weapon', AT_HIS_SIDE)
    q = m.t / seconds; grab = lambda a: .9 - 2.2 * ((q + a) % 1) + 2.2 * softer((((q + a) % 1) - .72) / .28); return m.hold('hand_l', Hold('ground', rows(.25, .05, 12.6 + grab(0)), (.55, -.8, .2), (0, .1, 1))).hold('hand_r', Hold('ground', rows(.25, -.05, 11.0 + grab(.5)), (.55, .8, .2), (0, -.1, 1)))

LAST = {f'{f.__name__}_{way + 1}': (lambda c, f=f, way=way: f(c, way=way)) for f in (die_back, crash) for way in (1, 2)}          # die_back_2, die_back_3, crash_2, crash_3: the ways to lie that take turns
ALL = LAST | dict(cheer=cheer, limp=limp, wounded=wounded, die_poison=die_poison, stand=stand, walk=walk, run=run, aim=aim, look_about=look_about, hurt=hurt, die_back=die_back, die_front=die_front, die_spin=die_spin, blown_up=blown_up, flail=flail, crash=crash, free_fall=free_fall, chute_opens=chute_opens, hang=hang, hang_dead=hang_dead, die_landed=die_landed, touch_down=touch_down)
burst = lambda c: shot(c, .8, .8, 10, 13, 8, 12, .55, .3)
def but(fs, *names): return {k: f for k, f in fs.items() if k not in names}
# Names are those that rust/draw/src/men_play.rs asks for: unpack, pack, ready, strike, busy and so on are what the states of the game's units are called there.
SETS = {'tube': __import__('moves_tube').MOVES_OF_THE_TUBE,
        'rpg': ALL | dict(run=run_across, fire=launch, brace=brace, fire_on=launch_on, fire_on_2=lambda c: launch_on(c, 1., 1.1, -.5, .75), fire_on_3=lambda c: launch_on(c, 1., .95, .6, 1.3, .7), recover=recover, load=feed_rocket, shift_weight=shift_weight, helmet=helmet),
        'rifle': ALL | dict(fire=burst, load=new_magazine, helmet=helmet, unpack=plant_flag, raise_flag=raise_flag, pack=backwards(plant_flag), ready_b=throw_ready, strike_b=throw, slide_down=slide_down),
        'bayonet': ALL | dict(fire=lambda c: shot(c, .95, .6, 14, 20, 8, 20, 1.5, .6, .08, .55, rides=1.), load=new_magazine, helmet=helmet, unpack=plant_flag, raise_flag=raise_flag, pack=backwards(plant_flag), slide_down=slide_down),
        'commando': ALL | dict(fire=lambda c: shot(c, .9, 1.25, 24, 19, 9, 27, .85, .5, .12, .55), load=new_magazine, unpack=lay_charge, ready_b=stab_ready, strike_b=stab, climb=climb, slide_down=slide_down),
        'long': ALL | dict(fire=bolt, helmet=helmet), 'hip': ALL | dict(fire=lambda c: shot(c, .95, 1.55, 18, 17, 8, 22, .85, .45, .2, .55, .25), unpack=plant_flag, raise_flag=raise_flag, pack=backwards(plant_flag)),
        'stinger': ALL | dict(fire=lambda c: launcher(c, 2., True, .8, .55, .09, 12), load=lambda c: seat_rocket(c, wide=1.05), reload=quick_rocket, shift_weight=shift_weight), 'pistol': ALL | dict(fire=lambda c: shot(c, .7, .9, 38, 10, 14, 10, .4, .18, .05, .42), reload=quick_clip), 'bare': but(ALL, 'aim') | dict(give_up=give_up), 'thrower': but(ALL, 'aim') | dict(ready=throw_ready, strike=throw), 'bomber': but(ALL, 'aim') | dict(ready=prime),
        'worker': ALL | dict(aim=sweep, hammer=hammer, carry=lambda c: walk('box'), hold=lambda c: stand('box')), 'case': but(ALL, 'aim') | dict(unpack=open_case, busy=hack, pack=backwards(open_case)),
        'burning': dict(stand=burning, **{k: f for k, f in ALL.items() if k.startswith('die_') and k != 'die_poison'}), 'gas': dict(stand=die_poison)}
SETS['pistol'] |= dict(unpack=plant, helmet=ear); SETS['case']['helmet'] = ear          # the agent's charge; who has something in his ear or a cap on his head
for c_ in ('bare', 'thrower', 'bomber', 'worker'): SETS[c_] |= {n: both_hands(SETS[c_][n]) for n in ('hang', 'chute_opens', 'touch_down')}
# of the three from the street each has his own run and falls in his own way: the hijacker whirls round onto his face with the bag on top, the saboteur goes down ahead, the worker on his back. These falls are meant so: none of LIES takes turns with them
STREET = but(SETS['bare'], 'die_back_2', 'die_back_3'); SETS |= {'thief': STREET | dict(stand=wary, die_back=die_spin), 'sneak': {n: swings(f) for n, f in (STREET | dict(die_back=die_front)).items()}}
def with_tool(make, shown):
    """A worker has three things, each on a bone of its own, and shows one: the hammer (`weapon`), the crate (`other`), what he looks for mines with (`load`). None: his hands are empty."""
    def made(c):
        m = make(c)
        for b in ('weapon', 'load', 'other'): m.set(b + '.size', float(b == shown))
        if shown in ('load', 'other'): m.hold(shown, Hold('weapon', (0, 0, 0)))
        return m
    return made
def sweep_ring(c):
    """The same with the mine detector: its ring goes from side to side close over the ground, both hands on the pole."""
    m = sweep(c).add('back.turn', V(0, 9, 0)).add('hips.place', V(.15, 0, -.2)); s_ = np.sin(2 * np.pi * m.t / m.seconds); a, p = np.radians(3 + 44 * s_), np.radians(52); ca, sa = np.cos(a), np.sin(a)          # the pole always points down by p, so the ring lies flat and close over the ground wherever it is
    return m.hold('weapon', Hold('ground', rows(2.1 - .6 * s_ ** 2, -.4 + 1.4 * s_, 6.0), rows(ca * np.cos(p), sa * np.cos(p), -np.sin(p)), rows(ca * np.sin(p), sa * np.sin(p), np.cos(p)))).hold('hand_r', Hold('weapon', (0, 0, 0))).hold('hand_l', Hold('weapon', (1.05, .66, .35), (1, 0, -.25), (0, -1, 0)))
SETS['worker'] = {n: with_tool(f, {'hammer': 'weapon', 'aim': 'load', 'carry': 'other', 'hold': 'other'}.get(n)) for n, f in {**SETS['worker'], 'aim': sweep_ring}.items()}
CARRY['stinger'] = {**CARRY['rpg'], 'run': seen_from(EASE, EASE_FEET, 'chest', (2.0, -1.8, 12.2), (1, .05, -.03), (0, -.1, 1))}          # a heavy square box stays on the shoulder while he runs
LIKE = {'thrower': 'bare', 'burning': 'bare', 'gas': 'bare'}          # they carry it in the same way
def empty(make):
    """The same for who has just fired and not loaded yet: no rocket is in the mouth, and none comes back into it while he falls."""
    return lambda c: gone(make(c), False)
for c_ in ('rpg', 'stinger'): SETS[c_] |= {n + '_empty': empty(f) for n, f in SETS[c_].items() if n in ('blown_up', 'flail') or n.startswith(('die_', 'crash')) and n != 'die_poison'}
for c_ in ('rpg', 'stinger', 'rifle', 'bayonet', 'commando', 'long', 'hip'): SETS[c_] |= {'raise': into_aim, 'take_aim': lambda c: into_aim(c, .45, ran=True), 'lower': lambda c: into_aim(c, .8, back_=True)}
TUBE = __import__('moves_tube')
for c_ in ('rpg', 'stinger', 'rifle', 'bayonet', 'commando', 'long', 'hip', 'pistol'): SETS[c_]['hurt_aim'] = lambda c: flinch(aim(c, FLINCH, False), CARRY[c]['sight'])
SETS['rpg']['hurt_brace'] = lambda c: flinch(brace(c, FLINCH, False), CARRY[c]['braced_sight'])
SETS['tube'] |= dict(hurt_aim=TUBE.with_strap(lambda c: flinch(TUBE.tube_aim(FLINCH, False), TUBE.TO_SIGHT, TUBE.SADDLE)), hurt_brace=TUBE.with_strap(lambda c: flinch(TUBE.braced(FLINCH), TUBE.BRACED_SIGHT, TUBE.SADDLE)))
SETS = __import__('moves_field').mended(SETS)          # Colonel Burton's knife
SETS = __import__('moves_usa_crew').mended(SETS)          # the pilot with his radio, the man with the long lance and its hose
SETS = __import__('moves_china').mended(SETS)          # the gun of many barrels, the hacker's aerial and dish, an officer's sign
SETS['lotus'] = __import__('moves_lotus').hers(ALL)          # China's heroine: the case, and an aerial out of it
SETS = __import__('moves_bomber').mended(SETS)          # the terrorist's charge
SETS = __import__('moves_march').mended(SETS)          # on parade, and who gives himself up
SETS = __import__('moves_folk').mended(SETS)          # who is in no army: the people of the maps, the angry mob, partisans, who burns or dies of poison
SETS = __import__('moves_hat').mended(SETS)          # two of China's soldiers: who holds his hat on, and who has too large a helmet
LIKE |= {c: c.split('_')[0] for c in SETS if c.endswith(('_hat', '_helmet', '_goose'))}
SETS = __import__('moves_usa_traits').mended(SETS)          # America's: who steers on without a car, who throws like a pitcher, who sits on his helmet
LIKE |= {'pilot_wheel': 'pilot', 'rifle_pitch': 'rifle', 'tube_seat': 'tube'}
MOVES = {f'{c}/{n}': (lambda f=f, c=c: f(LIKE.get(c, c))) for c, fs in SETS.items() for n, f in fs.items()}
