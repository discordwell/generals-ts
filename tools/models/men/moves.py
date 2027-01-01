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
    m = Move(seconds, True); k = dict(on=.32, land=2., heel=[(0, -12), (.15, 0), (.42, 3), (1, 66)], swing=[(.2, -3.9, 3.3, 88), (.45, -1.5, 3.7, 76), (.68, 1.6, 2.8, 16), (.88, 2.75, 1.1, -12)], bob=.45, low=.3, hips=dict(yaw=12, pitch=lean * .5, roll=6, sway=.2), back=dict(yaw=30, pitch=lean * .75, roll=7), high=7.6) | k
    w, c1, c2 = gait(m, stride, **k); m.add('look.turn', np.stack([4 * c1, 3.5 * np.cos(2 * w - 2.6), 4 * np.cos(w - 1.6)], -1)); return m, (w, c1, c2)
def walking(seconds=1.1, stride=11.5, lean=7., **k):
    m = Move(seconds, True); k = dict(on=.61, land=2.95, heel=[(0, -20), (.13, 0), (.55, 1), (.8, 16), (1, 44)], swing=[(.25, -2.3, 1.45, 56), (.5, .1, 1.1, 14), (.8, 2.8, .8, -18)], bob=-.2, hips=dict(yaw=9, pitch=lean * .5, roll=5, sway=.28), back=dict(yaw=14, pitch=lean * .6, roll=5), high=7.42) | k
    w, c1, c2 = gait(m, stride, **k); m.add('look.turn', np.stack([4 * np.sin(w), 2 * np.cos(2 * w - 1), 2.5 * c1], -1)); return m, (w, c1, c2)

def breathe(m, deep=1., pace=.28, seed=1, sway=1.):
    """Who stands still is not still: breath, and the weight that wavers over the feet."""
    n = max(1, round(pace * m.seconds)); b = np.sin(2 * np.pi * n * m.t / m.seconds - .6); L = m.seconds if m.loop else None
    m.add('back.turn', -.9 * deep * b, 1).add('shoulder_l', 1.6 * deep * b, 0).add('shoulder_r', 1.3 * deep * b, 0).add('hips.place', .018 * deep * b, 2)
    m.add('hips.place', .05 * sway * wander(m.t, seed, .2, L), 0).add('hips.place', .06 * sway * wander(m.t, seed + 1, .17, L), 1).add('hips.turn', .7 * sway * wander(m.t, seed + 2, .2, L), 0).add('look.turn', 1.2 * sway * wander(m.t, seed + 3, .25, L), 0).add('look.turn', .7 * sway * wander(m.t, seed + 4, .3, L), 1); return m

# ---------------------------------------------------------------- the tube: a launcher that is carried on the right shoulder. Its space: x to the mouth, z up, 0 in the right grip
TUBE = dict(left=((0, 1.45, 0), (.2, -.98, 0), (-.3, 0, .95)), right=((0, 0, 0), (.8, .6, 0), (-.3, 0, .95)), below=((1.2, -.9, -.05), (0, -1, .15), (1, 0, 0)))
TUBE_EYE = V(-1.95, .68, 1.46)                                                                              # where his right eye looks into the sight
LIE_TUBE = {'load': (-2.48, -.95, .8), 'muzzle': (2.62, -.95, .8)}                                           # the middle of the tube, and its mouth
LEFT, RIGHT, BELOW = (Hold('weapon', *TUBE[k]) for k in ('left', 'right', 'below'))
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
TO_SIGHT = to_sight(AIM, AIM_FEET, TUBE_EYE)
ON_SHOULDER = seen_from(EASE, EASE_FEET, 'chest', (2.3, -1.25, 11.25), (1, .02, .1), (0, -.55, .85))
LOW = Hold('chest', (1.9, -.3, -.75), (.62, .75, .1), (-.2, .1, .97))                                          # before the belly, its mouth ahead to the left
def moved(h, at=(0, 0, 0), turn_=None):
    """The same hold, pushed and turned a little: rows over time, in the space it is in."""
    R = np.eye(3) if turn_ is None else turn_; return Hold(h.space, h.at + np.asarray(at), mul(R, h.x), mul(R, h.z))

def tube(seconds, base, loop=False): return Move(seconds, loop, base, LIE_TUBE)
def tube_aim(seconds=4., loop=True):
    m = tube(seconds, AIM, loop).feet((AIM_FEET[0],), (AIM_FEET[1],)); breathe(m, .5, sway=.45); m.hold('weapon', TO_SIGHT).hold('hand_l', LEFT).hold('hand_r', RIGHT); return m
def tube_stand(seconds=5., loop=True):
    m = tube(seconds, EASE, loop).feet((EASE_FEET[0],), (EASE_FEET[1],)); breathe(m); m.hold('weapon', ON_SHOULDER).hold('hand_l', BELOW).hold('hand_r', RIGHT); return m
def tube_run():
    m, (w, c1, c2) = running(); m.lie.update({k: V(*v) for k, v in LIE_TUBE.items()}); bounce = np.stack([0 * w, .05 * np.cos(w - .6), .13 * np.cos(2 * w - 2.0)], -1)
    m.hold('weapon', moved(Hold('chest', (2.0, -.7, -.5), (.62, .72, .12), (-.35, .1, .9)), bounce + V(0, 0, .15), turn(2 * np.cos(w), 1.6 * np.cos(2 * w - 1.6), 0))).hold('hand_l', LEFT); return m
def tube_walk():
    m, (w, c1, c2) = walking(); m.lie.update({k: V(*v) for k, v in LIE_TUBE.items()}); m.hold('weapon', ON_SHOULDER).hold('hand_l', BELOW).hold('hand_r', RIGHT); return m

def tube_fire(seconds=1., push=1.):
    """The shot leaves in the first picture. The tube is lighter by the missile: its mouth jumps up, it pushes him back, he catches it and his eye is at the sight again within half a second."""
    m = tube_aim(seconds, False); t = m.t; k = push * knock(t, -.012, 2.1, .42); late = push * knock(t, .03, 1.7, .5); after = push * knock(t, .07, 1.5, .5)
    m.add('hips.place', np.stack([-.34 * late, 0 * t, -.16 * late - .1 * after], -1)).add('hips.turn', np.stack([-3 * late, -2.5 * late, 0 * t], -1)).add('back.turn', np.stack([-5 * k, -7.5 * k, 1.5 * late], -1)).add('look.turn', np.stack([-2 * late, -5 * late, 2 * k], -1))
    m.add('shoulder_r', np.stack([5 * k, -8 * k], -1)).add('shoulder_l', np.stack([3 * k, 3 * k], -1)); m.hold('weapon', moved(TO_SIGHT, np.stack([-.34 * k, 0 * t, .1 * k], -1), turn(-1.5 * k, -6.5 * k, 2 * k))); return m

def round_bar(bone, along, way, thumb, thick=.64):
    """The right hand upon a thick bar that lies along x: from which side (degrees, 0 from its left, 90 from above), and whether the thumb points ahead."""
    n = V(0, np.cos(np.radians(way)), np.sin(np.radians(way))); return Hold(bone, V(along, 0, 0) + n * (thick - .4), np.cross(-n, V(thumb, 0, 0)), (thumb, 0, 0))
GRIPS = {'old': round_bar('load', -1.6, 85, 1), 'new': round_bar('other', -1, 84, 1)}
def tube_load(seconds=5.6):
    """In the quiet: down from the shoulder, the empty tube off the sight unit and away, a new one from behind his back, on with it, up again. The left hand holds the sight unit all the time."""
    m = tube_stand(seconds, True); T = seconds; f = T / 5.6; k = lambda name, *q, **w: m.key(name, *[(a * f, b) for a, b in q], **w); H = Hold; s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]
    gone = 1.72; grab = 2.78; on = 3.72; there = 4.05                                                          # he lets go of the old one; has the new one; it meets the sight unit; it is fast
    dip = lambda *q: curve([(a * f, b) for a, b in q], m.t)
    m.add('hips.place', dip((0, (0, 0, 0)), (.6, (.05, .1, -.22)), (1.3, (-.05, .1, -.2)), (1.7, (.0, .16, -.3)), (2.5, (.1, .05, -.16)), (3.1, (0, .1, -.3)), (3.75, (-.06, .1, -.26)), (4.1, (.05, .05, -.2)), (4.6, (.03, 0, -.28)), (5.1, (0, 0, .02)), (5.6, (0, 0, 0))))
    m.add('hips.turn', dip((0, (0, 0, 0)), (.6, (4, 2, 0)), (1.25, (-4, 2, -1)), (1.7, (-10, 2, 2)), (2.6, (-9, 0, 1)), (3.2, (-2, 3, 0)), (3.8, (4, 2, 0)), (4.6, (2, 1, 0)), (5.6, (0, 0, 0))))
    m.add('back.turn', dip((0, (0, 0, 0)), (.6, (4, 9, 2)), (1.25, (-4, 10, 1)), (1.65, (-16, 9, 6)), (2.1, (-12, 3, 3)), (2.65, (-14, -3, -4)), (3.2, (-6, 7, 0)), (3.75, (5, 11, 0)), (4.15, (4, 10, 0)), (4.7, (2, 3, 0)), (5.1, (0, -2, 0)), (5.6, (0, 0, 0))), None)
    m.add('look.turn', dip((0, (0, 0, 0)), (.5, (4, 24, 0)), (1.2, (-16, 27, 3)), (1.7, (-44, 26, 4)), (2.15, (-30, 12, 0)), (2.6, (2, 4, -3)), (3.1, (-14, 20, 0)), (3.7, (-4, 27, 0)), (4.15, (-6, 25, 0)), (4.6, (-8, 8, 0)), (5.2, (0, 0, 0)), (5.6, (0, 0, 0))))
    wob = 1.6 * knock(m.t, gone * .78 * f, 2.2, .4) - 2.6 * knock(m.t, on * f, 2.6, .4) - 1.2 * knock(m.t, there * f, 3, .4); low = moved(LOW, np.stack([0 * wob, 0 * wob, .05 * wob], -1), turn(wob, wob, 0))
    m.hold('weapon', ON_SHOULDER, *s_((.05, .78, low, (.5, 0, .25)), (4.5, 5.25, ON_SHOULDER, (.45, 0, .2))))
    lie = V(*LIE_TUBE['load'])
    m.hold('hand_l', BELOW, *s_((0, .35, LEFT, (.2, .5, 0)), (5.05, 5.55, BELOW, (.2, .4, 0))))
    # the old tube: a turn to loosen it, back off the sight unit, out to the side, and it falls and sinks away
    off = H('weapon', lie + V(-1.9, -.5, .1)); side = H('chest', (-1.2, -3.7, -2.3), (.75, .1, -.62), (.6, 0, .75)); t = m.t / f; fall = np.maximum(t - gone, 0); p0 = V(-2.0, -4.6, 6.9); down = np.minimum(fall, .36); z = np.maximum(p0[2] - 1. * down - 36 * down ** 2, .98) + .35 * np.sin(np.clip((fall - .36) / .22, 0, 1) * np.pi)
    z = z - 2.6 * soft((fall - 1.1) / .9); ground = H('ground', np.stack([p0[0] - 1.6 * (1 - np.exp(-2.2 * fall)), p0[1] - 2.0 * (1 - np.exp(-2. * fall)), z], -1), mul(turn(-25 * (1 - np.exp(-2 * fall)), 40 * (1 - soft(fall / .34)), 0), V(.95, -.3, 0)), V(0, 0, 1)); free = H('weapon', lie)
    m.hold('load', free, *s_((1.02, 1.12, H('weapon', lie, (1, 0, 0), (0, .35, .94))), (1.12, 1.45, off), (1.35, gone, side), (gone - .07, gone + .07, ground), (4.3, 4.31, free))); m.set('load.size', 1. - (t > 3.9) * (t < 4.33))
    # the new one
    hang = H('chest', (-2.0, -1.5, -.6), (.3, -.2, .93), (-.9, 0, .3)); over = H('chest', (.5, -3.3, -1.0), (.8, .15, .5), (-.5, 0, .85)); near = H('weapon', lie + V(-1.5, -.6, .05), (1, .03, 0), (0, .35, .94)); m.set('other.size', soft((t - 2.45) / .2) * (t < 4.33))
    m.hold('other', hang, *s_((grab, 3.25, over), (3.1, 3.6, near), (3.55, on, H('weapon', lie, (1, 0, 0), (0, .35, .94))), (on + .18, there, H('weapon', lie))))
    m.hold('hand_r', RIGHT, *s_((.55, .98, GRIPS['old'], (0, -.7, .9)), (gone - .03, 2.25, Loose('chest', (.6, -3.5, -.6))), (2.2, grab - .08, GRIPS['new'], (-.2, -1.0, -.2)), (there + .08, there + .5, RIGHT, (0, -.6, -.3))))
    m.key('fist_r', *[(a * f, b) for a, b in ((0, None), (.55, None), (.72, .15), (1.0, .55), (gone - .04, .55), (gone + .12, .12), (2.5, .1), (2.75, .6), (there, .6), (there + .2, .15), (there + .5, None), (T / f, None))]); return m

# ---------------------------------------------------------------- what all men do, whatever they carry
CARRY = {'tube': dict(base=EASE, feet=EASE_FEET, weapon=ON_SHOULDER, left=BELOW, right=RIGHT, lie=LIE_TUBE, rest=(90, 1.95))}
G = 73.6                                                                                                    # how things fall: 9.81 m/s^2, a man of 1.8 m being 13.5 high

def begin(seconds, carry, loop=False, base=None, **about):
    """As he stands, with what he carries."""
    c = CARRY[carry]; return Move(seconds, loop, {**c['base'], **(base or {})}, c['lie'], carry=carry, **about)
def let_go(m, at, slide=.9, spin=40., heavy=.12, fall=0., throw=(0, 0, 0), flip=0.):
    """The weapon leaves his hands at the time `at`, falls as things fall and lies there. throw: the pace it gets besides, a heavy one half of it; flip: how many times it turns over in the air."""
    if not CARRY[m.about['carry']]['weapon']: return m.settle()
    roll, high = CARRY[m.about['carry']]['rest']; m.solve(); i = int(round(at * RATE)); P, R = m.W['weapon']; p0, R0 = P[i], R[i]; v = (P[i] - P[max(i - 2, 0)]) * RATE / min(max(i, 1), 2) * slide + V(0, 0, fall) + V(*throw) * (.6 if m.about['carry'] in BIG else 1); flip = flip * (m.about['carry'] not in BIG); s = np.maximum(m.t - at, 0)
    end = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(p0[2] - high, .01))) / G; air = np.minimum(s, end); on = s - air; z = p0[2] + v[2] * air - G * air ** 2 / 2; b = G * .28 * end * heavy * 2; z = np.maximum(z, high) + np.maximum(b * on - G * on ** 2 / 2, 0)
    way = air + .22 * (1 - np.exp(-on / .22)); yaw = np.degrees(np.arctan2(R0[1, 0], R0[0, 0])); flat = turn(yaw + spin * way, 0, np.full(m.n, float(roll))); tip = 9 * np.exp(-on / .12) * np.sin(on * 22) * (on > 0)
    Q = part_way(np.repeat(R0[None], m.n, 0), flat, soft(s / max(end, .05)) ) @ turn(0, tip - 360 * flip * np.clip(s / max(end, .05), 0, 1), 0); A = Hold('ground', np.stack([p0[0] + v[0] * way, p0[1] + v[1] * way, z], -1), Q[:, :, 0], Q[:, :, 2]); first, then = m.holds['weapon']; m.hold('weapon', first, *then, (at - .5 / RATE, at + .5 / RATE, A)); m.about['gone'] = at; return m.settle()
def held_still(m, **extra):
    c = CARRY[m.about['carry']]; m.hold('weapon', c['weapon']).hold('hand_l', c['left'], *extra.get('left', ())).hold('hand_r', c['right'], *extra.get('right', ())); return m

def slack(m, k, at, *keys):
    """From the second `at` a leg carries him no more and flies: (second, place of the ankle)."""
    n = f'foot_{k}.place'; y = m.of(n); c = curve([(at, y[int(round(at * RATE))]), *keys], m.t); m.ch[n] = np.where((m.t < at)[:, None], y, c); m.set(f'foot_{k}.limp', soft((m.t - at + .02) / .16)); return m
def hands_open(m):
    for h in 'lr': m.key(f'fist_{h}', (0, None), (.06, None), (.2, .2), (.9, .3), (1.4, .4)).key(f'index_{h}', (0, None), (.06, None), (.2, .15), (1.4, .3))
    return m
BIG = ('tube', 'rpg', 'stinger', 'hip')                                                                       # nobody throws these far
def die_back(carry, seconds=2.2):
    """Shot from ahead: it tears the chest back and him off his feet, the arms fly ahead and then wide, he comes down flat on his back, bounces, slides and lies with his limbs spread. His weapon whirls away to the right."""
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.034, (-.5, -.1, 7.5)), (.18, (-2.3, -.1, 7.0)), (.4, (-5.0, 0, 4.1)), (.57, (-6.7, .1, 1.3)), (.68, (-7.5, .1, 1.95)), (.82, (-8.2, .15, 1.2)), (1.1, (-8.9, .15, 1.2)))
    k('hips.turn', (0, None), (.034, (-10, -6, 0)), (.18, (-14, -28, -3)), (.4, (-10, -66, -4)), (.57, (-8, -88, -3)), (.68, (-7, -80, -6)), (.84, (-6, -89, -4)), (1.1, (-6, -88, -4)))
    k('back.turn', (0, None), (.034, (-18, -16, 6)), (.14, (-16, -26, 8)), (.4, (-4, 2, 4)), (.57, (0, 12, 0)), (.68, (2, -12, 2)), (.84, (0, 2, 2)), (1.1, (0, 0, 3)))
    k('look.own', (0, 1), (.06, .7), (.16, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (4, 24, 0)), (.18, (-6, -26, 6)), (.42, (-4, 18, 4)), (.57, (0, 36, 0)), (.68, (4, -26, 0)), (.84, (14, 6, 4)), (1.15, (30, -16, 8)))
    m.feet(((lx, ly, la),), ((rx, ry, ra),)); slack(m, 'l', .1, (.22, (.9, 1.1, 1.7)), (.42, (.6, 1.5, 5.2)), (.58, (-1.0, 1.9, 6.4)), (.76, (-1.9, 2.3, 2.9)), (.92, (-2.4, 2.5, 1.2)), (1.1, (-2.9, 2.6, 1.05))); slack(m, 'r', .08, (.24, (.2, -1.2, 1.9)), (.46, (-.2, -1.5, 4.2)), (.64, (-1.6, -1.8, 5.3)), (.84, (-2.6, -2.1, 2.2)), (1.0, (-3.3, -2.3, 1.1)), (1.1, (-3.4, -2.3, 1.0))); k('knee_l.out', (0, None), (.8, 10), (1.2, 26)); k('knee_r.out', (0, None), (.8, 14), (1.2, 40))
    held_still(m, left=((.05, .17, L(3.0, 2.0, 1.6)), (.16, .42, L(1.9, 3.7, 3.2)), (.46, .6, g(-12.6, 5.6, 1.6)), (.6, .7, g(-13.2, 5.5, 1.9)), (.7, .84, g(-14.0, 5.4, .6))), right=((.05, .16, L(3.1, -2.2, 1.2)), (.18, .44, L(1.8, -3.9, 2.2)), (.46, .6, g(-10.9, -4.9, 1.2)), (.6, .7, g(-11.7, -4.9, 1.5)), (.7, .84, g(-12.4, -4.9, .6))))
    return let_go(m, .1, .4, 130, throw=(6, -15, 10), flip=1)

def die_front(carry, seconds=2.3):
    """Shot from behind: he is pushed ahead, arches over it with both arms thrown up, his legs cannot follow, one step, and he falls full length on his face. His feet fly up behind him and drop."""
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.034, (.5, -.1, 7.5)), (.16, (1.9, 0, 7.35)), (.36, (3.9, .1, 6.6)), (.58, (6.0, .15, 4.5)), (.78, (7.9, .2, 1.6)), (.9, (8.8, .2, 2.1)), (1.04, (9.5, .25, 1.35)), (1.3, (9.9, .25, 1.35)))
    k('hips.turn', (0, None), (.034, (-6, 8, 0)), (.16, (-4, 2, 2)), (.36, (0, 12, 4)), (.58, (6, 46, 6)), (.78, (10, 86, 8)), (.9, (11, 79, 10)), (1.06, (12, 87, 8)), (1.3, (12, 86, 8)))
    k('back.turn', (0, None), (.034, (4, -12, -2)), (.14, (6, -27, -4)), (.34, (2, -22, 0)), (.56, (0, 8, 4)), (.78, (4, -14, 2)), (.9, (4, 8, 2)), (1.06, (4, -4, 4)), (1.3, (4, 0, 4)))
    k('look.own', (0, 1), (.06, .6), (.16, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, -24, 0)), (.16, (4, -32, 4)), (.36, (0, -8, 4)), (.56, (0, 22, 4)), (.78, (6, -24, 0)), (.9, (20, 10, 0)), (1.1, (42, -6, 0)))
    m.feet(((lx, ly, la), (.08, .32, 4.3, .8, 2, .7)), ((rx, ry, ra),), dict(l=[(0, 0), (.33, -6), (.44, 10), (.6, 52)], r=[(0, 0), (.05, 8), (.3, 54), (.4, 60)])); slack(m, 'r', .34, (.56, (1.4, -1.2, 2.2)), (.78, (2.1, -1.5, 4.7)), (.92, (3.3, -1.6, 5.6)), (1.12, (3.6, -1.7, 1.2)), (1.26, (3.8, -1.7, .75))); slack(m, 'l', .6, (.76, (3.7, 1.0, 2.3)), (.92, (3.2, 1.3, 2.9)), (1.08, (3.4, 1.6, .95)), (1.2, (3.5, 1.7, .72))); k('knee_r.out', (0, None), (.6, 8), (1.3, 26)); k('knee_l.out', (0, None), (1.3, 14))
    held_still(m, left=((.03, .2, L(-.3, 3.6, 4.4)), (.24, .52, L(2.0, 3.0, 4.6)), (.58, .8, g(14.9, 3.6, 1.2)), (.8, .9, g(15.8, 3.7, 1.5)), (.9, 1.04, g(16.6, 3.8, .6))), right=((.04, .22, L(-.9, -3.9, 3.6)), (.26, .54, L(1.6, -3.9, 3.4)), (.6, .82, g(13.2, -5.0, 1.1)), (.82, .92, g(14.0, -5.1, 1.4)), (.92, 1.06, g(14.7, -5.2, .6))))
    return let_go(m, .12, .5, -160, throw=(12, -9, 9), flip=-1)

def die_spin(carry, seconds=2.2):
    """Shot in the shoulder: it whirls him round to the right, both arms fly out, his legs cross under him, and he falls with his back to where the shot came from."""
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.034, (-.35, -.2, 7.5)), (.2, (-1.3, -.1, 7.1)), (.42, (-2.7, .6, 6.6)), (.62, (-4.3, 1.7, 4.4)), (.8, (-5.9, 2.8, 1.5)), (.91, (-6.5, 3.2, 2.05)), (1.06, (-7.0, 3.5, 1.35)), (1.3, (-7.2, 3.6, 1.35)))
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
FLIGHT = V(0, 0, 8.2); BESIDE = V(1.5, -5.2, 7.4)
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
def crash(carry, seconds=1.4):
    """He comes down out of `flail`: chest first, and with such force that it throws him up once more and over his head; he strikes flat on his back, and his legs fall down last."""
    m = begin(seconds, carry, False, AIRBORNE); f = flail(carry); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); at0 = lambda n: f.of(n)[0]
    k('hips.place', (0, at0('hips.place')), (.06, (.5, 0, 6.3)), (.13, (1.1, 0, 1.7)), (.26, (2.2, -.1, 4.3)), (.4, (3.5, -.2, 5.7)), (.54, (4.8, -.3, 4.3)), (.68, (6.0, -.4, 1.3)), (.78, (6.6, -.4, 2.1)), (.9, (7.1, -.45, 1.25)), (1.16, (7.4, -.45, 1.25)))
    k('hips.turn', (0, at0('hips.turn')), (.13, (3, 96, 4)), (.26, (6, 140, 8)), (.4, (9, 196, 10)), (.54, (11, 244, 6)), (.68, (12, 273, 2)), (.78, (12, 264, 5)), (.9, (12, 272, 3)), (1.16, (12, 271, 3)))
    k('back.turn', (0, at0('back.turn')), (.13, (0, -26, 4)), (.26, (-8, 20, 6)), (.42, (-6, 36, 4)), (.58, (0, 18, 0)), (.7, (0, -4, 0)), (.79, (2, -12, 0)), (.92, (0, 4, 2)), (1.16, (0, 0, 3))); k('neck.turn', (0, at0('neck.turn')), (.13, (0, -34, 0)), (.26, (0, 26, 0)), (.46, (6, 30, 4)), (.68, (0, 34, 0)), (.79, (0, -26, 0)), (.94, (-14, 8, 4)), (1.21, (-32, -12, 8)))
    legs(m, ((0, f.about['legs'][0]), (.14, (-1.6, 1.3, -6.0)), (.28, (-2.4, 1.3, -5.2)), (.44, (2.6, 1.1, -4.4)), (.6, (4.2, 1.2, -4.4)), (.72, (4.6, 1.4, -4.2)), (.86, (2.4, 1.8, -5.6)), (1, (.3, 2.3, -6.0)), (1.1, (-.05, 2.4, -5.9))), ((0, f.about['legs'][1]), (.15, (-1.0, -1.1, -6.1)), (.3, (-2.0, -1.1, -4.6)), (.46, (3.0, -1.0, -3.4)), (.62, (4.0, -1.1, -3.9)), (.76, (4.9, -1.3, -3.6)), (.94, (2.6, -1.8, -4.6)), (1.1, (.1, -2.2, -5.4)), (1.18, (-.05, -2.3, -5.4)))); k('knee_r.out', (0, None), (.8, 10), (1.15, 30))
    a = lambda h: f.holds[h][0].at[0]
    m.hold('hand_l', Loose('chest', a('hand_l')), (.0, .15, L(1.4, 3.9, 2.2)), (.16, .32, L(-.6, 4.2, 2.6)), (.36, .56, L(2.6, 3.0, 3.4)), (.56, .7, g(2.4, 4.3, 1.2)), (.7, .79, g(2.8, 4.3, 1.7)), (.79, .92, g(2.8, 4.3, .6))).hold('hand_r', Loose('chest', a('hand_r')), (.0, .15, L(1.2, -3.9, 2.6)), (.16, .32, L(-1.0, -4.1, 2.0)), (.36, .56, L(1.8, -3.9, 2.6)), (.56, .7, g(1.2, -4.5, 1.2)), (.7, .79, g(1.6, -4.7, 1.6)), (.79, .92, g(1.1, -4.7, .6)))
    if CARRY[carry]['weapon']: w = f.holds['weapon'][0]; m.hold('weapon', Hold('ground', w.at[0], w.x[0], w.z[0]))
    return let_go(m, 0, 0, 60, fall=-22, throw=(9, -7, 0), flip=.5)

# ---------------------------------------------------------------- out of the air
SLUNG = Hold('chest', (2.6, -1.55, -4.85), (1, .12, -.08), (.08, -.05, 1)); STRAP = Hold('weapon', (-2.48, -.95, 1.95), (0, 0, -1), (1, 0, 0)); FALL = Hold('chest', (3.4, -2.2, -2.3), (.72, .41, .52), (-.68, .43, .59)); HANGING = V(-.1, 0, 6.5)
def free_fall(carry, seconds=1.2):
    """He falls face ahead, rolls from side to side and rows with arms and legs."""
    m = begin(seconds, carry, True, AIRBORNE); p = m.t / m.seconds; w = 2 * np.pi * p; S, C = np.sin, np.cos; m.set('hips.place', V(0, 0, 7.0) + np.stack([.3 * C(w), .7 * S(w), .55 * S(w + 1)], -1)).set('hips.turn', np.stack([7 * S(w), 70 + 9 * C(w), 15 * S(w + .6)], -1)).set('back.turn', np.stack([-12 * S(w), -20 + 8 * C(w + .8), 8 * S(w)], -1)).set('neck.turn', np.stack([14 * S(w + .5), -30 + 6 * C(w), 0 * w], -1))
    leg = lambda e, q: np.stack([-1.6 + 2.3 * S(q), e * (1.5 + .4 * C(q)), -4.7 + .7 * C(q)], -1); legs(m, leg(1, w * 2), leg(-1, w * 2 + 2.6)); arm = lambda e, q: Loose('chest', np.stack([1.0 + 1.9 * S(q), e * (3.7 + .5 * C(q)), 2.7 + 2.0 * C(q)], -1)); m.hold('hand_l', arm(1, 2 * w))
    c = CARRY[carry]; return m.hold('weapon', None if 'hang_free' in c else moved(c.get('fall', FALL), np.stack([.35 * S(w), 0 * w, .5 * C(w)], -1), turn(3 * S(w), 2 * C(2 * w), 3 * C(w)))).hold('hand_r', arm(-1, 2 * w + 2.2) if 'hang_free' in c else c.get('strap', STRAP))
RISER = Loose('chest', (.55, 1.5, 5.3))
def hang_pose(m, p):
    w = 2 * np.pi * p; S, C = np.sin, np.cos; m.set('hips.place', HANGING + np.stack([.22 * S(w), .16 * S(w + 1.1), 0 * w], -1)).set('hips.turn', np.stack([5 * S(w + .4), -7 - 3.5 * S(w), 3 * S(w + 1.1)], -1)).set('back.turn', np.stack([0 * w, 5 + 1 * S(w - .7), 0 * w], -1)).set('look.turn', np.stack([14 * S(w + .2), 20 + 4 * C(w), 0 * w], -1)).set('look.own', .8)
    at = lambda e, a, q: np.stack([.75 + a + .95 * S(q), .85 * e + .2 * C(q), -.05 + .3 * a + .3 * C(q)], -1); m.set('foot_l.place', at(1, .35, w - .7)).set('foot_r.place', at(-1, -.45, w - 1.1)).set('foot_l.limp', .9).set('foot_r.limp', .9)
def hang(carry, seconds=2.1333):
    """Below the parachute: he swings a little, his left hand on the riser, and looks where he will come down."""
    m = begin(seconds, carry, True, {**AIRBORNE, 'fist_l': .9, 'fist_r': .9}, air=True); hang_pose(m, m.t / m.seconds); c = CARRY[carry]; return m.hold('weapon', None if 'hang_free' in c else c.get('slung', SLUNG)).hold('hand_l', RISER).hold('hand_r', c.get('strap', STRAP))
def chute_opens(carry, seconds=1.5):
    """Out of `free_fall` into `hang`: the straps tear him upright, his legs swing through."""
    a, b = free_fall(carry), hang(carry); m = begin(seconds, carry, False, {**AIRBORNE, 'fist_r': .9}, air=True); t = m.t; w = softer((t - .12) / .42); hang_pose(m, t / b.seconds - seconds / b.seconds)
    for n in ('hips.place', 'hips.turn', 'back.turn', 'neck.turn', 'look.turn', 'look.own', 'foot_l.place', 'foot_r.place', 'foot_l.turn', 'foot_r.turn', 'foot_l.limp', 'foot_r.limp', 'fist_l', 'index_l'): x, y = a.of(n)[0], (m.of(n) if n in m.ch else b.of(n)[0]); q = w if n != 'fist_l' else soft((t - .5) / .3); m.ch[n] = x + (y - x) * (q[:, None] if np.ndim(x) else q)
    sw = knock(t, .3, .95, .28) * (t > .3); m.add('hips.turn', np.stack([5 * sw, -25 * sw, 8 * sw], -1)).add('foot_l.place', np.stack([4.3 * sw, 0 * t, 1.5 * np.abs(sw)], -1)).add('foot_r.place', np.stack([3.3 * sw, 0 * t, .9 * np.abs(sw)], -1)).add('hips.place', np.stack([.5 * sw, 0 * t, 1.1 * knock(t, .22, 1.8, .4)], -1)); fl = a.holds['hand_l'][0]
    c = CARRY[carry]; m.hold('hand_l', Loose('chest', fl.at[0]), (.35, .75, RISER))
    if 'hang_free' in c: return m.hold('hand_r', Loose('chest', a.holds['hand_r'][0].at[0]), (.4, .85, c['strap']))
    fw = a.holds['weapon'][0]; return m.hold('weapon', Hold('chest', fw.at[0], fw.x[0], fw.z[0]), (.15, .7, c.get('slung', SLUNG))).hold('hand_r', c.get('strap', STRAP))
def touch_down(carry, seconds=2.):
    """He strikes the ground: his knees give way, he pitches ahead into a long step, catches himself there, and comes up again with the weapon where it belongs."""
    b = hang(carry); m = begin(seconds, carry, air_until=.13); k = m.key; (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']; c = CARRY[carry]; h0 = lambda n: b.of(n)[0]
    k('hips.place', (0, h0('hips.place')), (.07, (-.1, 0, 6.5)), (.2, (.4, 0, 4.9)), (.36, (1.9, -.05, 5.0)), (.5, (2.5, -.05, 4.45)), (.66, (2.3, -.05, 4.8)), (.95, (1.1, -.05, 6.3)), (1.2, (.1, -.05, 7.3)), (1.5, None), (seconds, None)); k('hips.turn', (0, h0('hips.turn')), (.07, (-2, 4, 0)), (.22, (-4, 30, 3)), (.5, (-10, 38, 4)), (.68, (-12, 28, 3)), (.95, (-14, 14, 1)), (1.45, None)); k('back.turn', (0, h0('back.turn')), (.08, (0, 8, 0)), (.26, (0, 34, 3)), (.52, (-8, 30, 4)), (.7, (-6, 18, 3)), (1.0, (2, 10, 0)), (1.25, (2, -6, 0)), (1.6, None)); k('look.turn', (0, h0('look.turn')), (.22, (0, 44, 0)), (.5, (0, 30, 6)), (.7, (4, 2, 0)), (.95, (34, 2, 0)), (1.3, (-22, 2, 0)), (1.65, (4, 2, 0)), (seconds, None)); k('look.own', (0, .8), (.5, 1))
    m.feet(((.35, .8, 8), (.16, .42, 4.9, 1.05, 6, .6), (.86, 1.24, lx, ly, la, .5)), ((-.05, -.8, -8), (1.2, 1.5, rx, ry, ra, .3)), dict(l=[(0, 12), (.1, 0), (.42, -8), (.5, 0), (1.4, 0)], r=[(0, 12), (.1, 0), (.24, 22), (.45, 52), (.66, 50), (.95, 20), (1.2, 4), (1.5, 0)])); q = soft(1 - m.t / .1)[:, None]
    for f in ('foot_l', 'foot_r'): m.ch[f + '.place'] += (b.of(f + '.place')[0] - m.ch[f + '.place'][0]) * q; m.ch[f + '.limp'] = .9 * q[:, 0]
    low = soft(m.t / .2) * soft((.95 - m.t) / .5); return m.hold('weapon', *((None,) if 'hang_free' in c else (moved(c.get('slung', SLUNG), turn_=turn(0, -28 * low, 0)), (.75, 1.5, c['weapon'], (.5, 0, .2))))).hold('hand_l', RISER, (.04, .3, Loose('chest', (2.6, 3.4, .6))), (.3, .52, Loose('chest', (.4, 4.0, -.6))), (.6, .95, Loose('chest', (2.2, 2.6, -1.2))), (1.0, 1.6, c['left'])).hold('hand_r', c.get('strap', STRAP), (.7, 1.15, c['right'])).key('fist_l', (0, .9), (.2, .25), (1.2, .3), (1.55, None))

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
    held_still(m, left=((.3, 1.2, Hold('head', at, (-.25, -.75, .6), (-.85, .1, -.35)), (.9, .5, 0)), (2.5, 3.5, c['left'], (.8, .4, 0)))); return m.key('fist_l', (0, None), (.3, None), (1.0, .35), (2.5, .35), (3.3, None), (seconds, None)).key('index_l', (0, None), (.3, None), (1.0, .2), (2.5, .2), (3.3, None), (seconds, None))
def hurt(carry, seconds=.5):
    """A blow that does not fell him."""
    m = begin(seconds, carry); c = CARRY[carry]; m.feet((c['feet'][0],), (c['feet'][1],)); a = knock(m.t, 0, 1.9, .55) * soft((seconds - m.t) / .15); b = knock(m.t, .03, 1.6, .6) * soft((seconds - m.t) / .15)
    m.add('back.turn', np.stack([-15 * a, -11 * a, 6 * a], -1)).add('hips.place', np.stack([-.3 * b, -.1 * b, -.3 * b], -1)).add('hips.turn', np.stack([-5 * b, 3 * b, 0 * b], -1)).add('look.turn', np.stack([10 * b, 14 * b, -6 * b], -1)).add('shoulder_l', np.stack([12 * a, 8 * a], -1)).add('shoulder_r', np.stack([8 * a, -8 * a], -1)); return held_still(m)

# ---------------------------------------------------------------- the rifle. Its space: x to the mouth, z up, 0 in the grip
def carried(name, lie, ease, ease_feet, weapon, left, right, rest, aim, aim_feet, eye, run, walk=None, **more):
    """One way to carry something: how he stands with it, how he aims, how he runs."""
    CARRY[name] = dict(base=ease, feet=ease_feet, weapon=weapon, left=left, right=right, lie=lie, rest=rest, aim=aim, aim_feet=aim_feet, sight=to_sight(aim, aim_feet, V(*eye)), run=run, walk=walk or weapon, **more)
RIFLE_HANDS = dict(left=Hold('weapon', (2.5, .02, .3), (-.25, -1, .25), (1, -.2, .1)), right=Hold('weapon', (0, 0, 0), (.95, .3, 0), (-.12, 0, 1)))
carried('rifle', {'load': (1.0, 0, -.35), 'muzzle': (6, 0, .58)}, {'hips.place': (-.05, -.14, 7.6), 'hips.turn': (-8, 0, 2), 'back.turn': (2, 2, -2), 'look.turn': (5, 2, 0)}, EASE_FEET,
    Hold('chest', (1.35, -1.0, -.75), (.62, .66, -.42), (.25, .3, .92)), rest=(88, .35), **RIFLE_HANDS,
    aim={'hips.place': (.2, -.05, 6.75), 'hips.turn': (-34, 7, 0), 'back.turn': (4, 13, 2), 'look.turn': (0, 9, 14), 'elbow_r': (-.3, -.9, -.45), 'elbow_l': (.1, .35, -.95), 'knee_r.out': 8}, aim_feet=((2.25, .85, -4), (-2.05, -1.05, -50)), eye=(-1.55, 0, 1.2), aim_left=Hold('weapon', (2.3, .04, .28), (.5, -.8, .4), (.8, .6, .1)), strap=RIFLE_HANDS['right'], slung=Hold('chest', (.95, -2.5, -2.85), (.72, .2, -.66), (.66, .1, .72)), fall=Hold('chest', (3.0, -2.6, -.3), (.95, .1, -.2), (-.4, .6, .7)),
    run=Hold('chest', (1.75, -1.0, -.5), (.5, .78, .38), (-.3, -.1, .95)))
def bounced(h, w, much=1.): return moved(h, much * np.stack([.05 * np.cos(2 * w - 1.2), .09 * np.cos(w - .6), .17 * np.cos(2 * w - 2.0)], -1), turn(2.4 * much * np.cos(w), 2.2 * much * np.cos(2 * w - 1.6), 1.5 * much * np.cos(w - .8)))
def hands_on(m, c, aims=False): return m.hold('hand_l', c.get('aim_left', c['left']) if aims else c['left']).hold('hand_r', c.get('aim_right', c['right']) if aims else c['right'])
def stand(carry, seconds=5.): return held_still(waiting(carry, seconds))
def aim(carry, seconds=4., loop=True):
    c = CARRY[carry]; m = Move(seconds, loop, c['aim'], c['lie'], carry=carry).feet((c['aim_feet'][0],), (c['aim_feet'][1],)); breathe(m, .5, sway=.45); return hands_on(m.hold('weapon', c['sight']), c, True)
def swinging(w, e, way, much=1.):
    """An empty hand while he goes: ahead when the other foot is."""
    a = .5 - .5 * np.cos(w + (0 if e > 0 else np.pi) - .15); a = .5 + (a - .5) * much
    if way == 'run': return Loose('chest', np.stack([-1.55 + 3.9 * a, e * (2.55 - 1.35 * a), -1.35 + 1.25 * a ** 2 + .5 * (1 - a) ** 2], -1))
    return Loose('chest', np.stack([-1.05 + 2.7 * a, e * (2.5 - .5 * a), -2.75 + .75 * a ** 2 + .15 * (1 - a) ** 2], -1))
def going(f, carry, way, **k):
    c = CARRY[carry]; m, (w, c1, c2) = f(**({**c.get('sprint' if way == 'run' else 'gait', {}), **k})); m.about['carry'] = carry; m.lie.update({a: V(*b) for a, b in c['lie'].items()}); free = c.get('swing', '')
    for h, e in SIDES.items():
        if h in free: m.set(f'elbow_{h}', (-.95, .22 * e, -.3) if way == 'run' else (-.9, .3 * e, -.5)).hold(f'hand_{h}', swinging(w, e, way)).set(f'fist_{h}', .5).set(f'index_{h}', .45)
    if free: m.hold('weapon', c['weapon'] if 'r' in free else bounced(c[way], w)); return m if 'r' in free else m.hold('hand_r', c['right'])
    return hands_on(m.hold('weapon', bounced(c[way], w, 2.5 if way == 'run' else .8)), c)
def run(carry, **k): return going(running, carry, 'run', **k)
def walk(carry, **k): return going(walking, carry, 'walk', **k)
def snap(t, at=0., rise=.034, hold=.02, fall=.1):
    """A blow: nearly all of it is there in the first picture, it stays as long as `hold`, and goes back softly."""
    s = t - at; x = np.clip(s / rise, 0, 1); return (1 - (1 - x) ** 2) * (1 - soft((s - rise - hold) / fall))
def rows(*a): return np.stack(np.broadcast_arrays(*a), -1)
FOLLOW = .4
def level(m, h, off, yaw=0., pitch=0., roll=0., follow=0.):
    """The weapon rides on his chest and yet stays on its line: where it lies is said in the space of the chest, its turn in that of the ground (pitch below 0: the mouth goes up). So one sees a push along the barrel and not a man who is knocked about. follow: how much of the chest's turning to the side the weapon goes along with."""
    deg = lambda a: turn(*a.T); b = m.of('back.turn'); C = deg(m.of('hips.turn')) @ deg(b * .45) @ deg(b * .55); side = np.degrees(np.arctan2(C[:, 1, 0], C[:, 0, 0])); R = back(C) @ turn(yaw + follow * (side - m.about.setdefault('side', side[0])), pitch, roll); return Hold('chest', h.at + off, R[:, :, 0], R[:, :, 2])
def shot(carry, seconds=.8, gun=.6, mouth=12., lean=12., twist=9., duck=10., hips=.4, dip=.2, hold=.1, fall=.5, rattle=0.):
    """One shot, and the whole man takes it: the weapon is thrown straight back in the first picture, shoulder and chest give way behind it, his head goes down onto it, hips and the knee behind catch the rest. The body stays back for `hold`, so that three shots, each of which begins this anew, are one burst that he leans into.
    gun, hips, dip: how far these are thrown back, and how far he goes into his knees. mouth, lean, twist, duck: degrees of the barrel, the chest, its right shoulder, the head. rattle: the weapon shakes on, as one with many barrels does."""
    m = aim(carry, seconds, False); t = m.t; k = snap(t, 0, .034, .02, .14); a = snap(t, 0, .06, hold, fall); b = snap(t, .01, .11, hold * .8, fall * .9); h = snap(t, 0, .05, .06, .34); r = rattle * np.cos(np.pi * RATE * t) * soft(t * RATE) * (1 - soft((t - .2) / .3)); up_ = mouth * (.7 * k + .3 * a) - .3 * mouth * snap(t, .2, .12, .02, .3)
    m.add('back.turn', rows(-twist * a, -lean * a, .25 * lean * a)).add('look.turn', rows(-.3 * duck * h, .8 * duck * h, .5 * duck * h)).add('hips.turn', rows(-.3 * twist * b, -.2 * lean * b, 0)).add('hips.place', rows(-hips * b, 0, -dip * snap(t, .03, .14, hold * .5, fall)))
    m.add('shoulder_r', rows(4 * k, -14 * k)).add('shoulder_l', rows(2 * k, 4 * k)); return m.hold('weapon', level(m, CARRY[carry]['sight'], rows(-gun * (.75 * k + .25 * a) - .5 * r, .3 * r, .1 * k + .4 * r), 0, -up_ - 3 * r, .2 * up_))
def new_magazine(carry, seconds=3.):
    """In the quiet: the left hand takes the magazine out, puts it away at the belt, takes a full one there, sets it in and strikes it home."""
    m = waiting(carry, seconds); c = CARRY[carry]; T = seconds; f = T / 3.; s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; t = m.t / f; r = lambda *q: curve([(a * f, b) for a, b in q], m.t); o = (0, 0, 0); H = Hold; lie = V(*c['lie']['load'])
    hit = knock(m.t, 2.0 * f, 3., .5); m.add('look.turn', r((0, o), (.35, (6, 24, 4)), (1.0, (8, 28, 4)), (2.1, (6, 25, 4)), (2.6, (2, 4, 0)), (3., o))).add('back.turn', r((0, o), (.4, (3, 6, 0)), (2.1, (3, 6, 0)), (2.7, o), (3., o))).add('hips.place', r((0, o), (.5, (0, .05, -.12)), (2.1, (0, .05, -.12)), (2.7, o), (3., o)))
    up = H('chest', (1.95, -.95, -.35), (.72, .55, .42), (-.35, -.35, .85)); m.hold('weapon', c['weapon'], *s_((.05, .45, moved(up, np.stack([0 * hit, 0 * hit, .1 * hit], -1), turn(0, -2. * hit, 0))), (2.3, 2.85, c['weapon'])))
    take = lambda b: H(b, (0, .05, -.1), (.35, -.9, .2), (.1, .2, 1)); belt = H('hips', (1.5, .95, 1.1), (.1, -.3, -1), (.3, 1, 0)); belt2 = H('hips', (1.55, .5, 1.2), (.1, -.3, -1), (.3, 1, 0))
    free = H('weapon', lie); below = H('weapon', lie + V(-.1, .1, -1.0), (1, 0, .12)); m.hold('load', free, *s_((.62, .78, below), (.78, 1.1, belt), (2.3, 2.31, free))).set('load.size', 1. - soft((t - 1.04) / .1) * (t < 2.34)); m.hold('other', belt2, *s_((1.3, 1.72, below), (1.72, 1.98, free))).set('other.size', soft((t - 1.2) / .08) * (t < 2.34))
    m.hold('hand_l', c['left'], *s_((.2, .58, take('load'), (.2, .2, -.5)), (1.06, 1.24, take('other')), (2.0, 2.14, H('weapon', lie + V(0, .05, -1.2), (.3, -.9, .3), (.3, .3, .9))), (2.14, 2.24, H('weapon', lie + V(0, .05, -.72), (.3, -.9, .3), (.3, .3, .9))), (2.3, 2.75, c['left']))); return hands_right(m, c)
def hands_right(m, c): return m.hold('hand_r', c['right'])
CARRY['tube'] |= dict(aim=AIM, aim_feet=AIM_FEET, sight=TO_SIGHT, run=Hold('chest', (2.0, -.7, -.35), (.62, .72, .12), (-.35, .1, .9)), walk=ON_SHOULDER)

# ---------------------------------------------------------------- the other ways to carry something
LONG = {**CARRY['rifle']}
carried('long', {'load': (.85, 0, -.1), 'muzzle': (8, 0, .6)}, {'hips.place': (-.05, -.16, 7.6), 'hips.turn': (-6, 0, 2), 'back.turn': (2, 1, -2), 'look.turn': (8, 1, 0)}, EASE_FEET,
    Hold('chest', (1.55, -1.1, -1.35), (.3, .7, .65), (-.95, .19, .23)), left=Hold('weapon', (2.5, .02, .25), (-.25, -1, .25), (1, -.2, .1)), right=RIFLE_HANDS['right'], rest=(88, .35),
    aim={**CARRY['rifle']['aim'], 'hips.place': (-.25, -.15, 5.75), 'hips.turn': (-36, 12, 0), 'back.turn': (4, 17, 2), 'knee_l.out': 10, 'knee_r.out': 16}, aim_feet=((2.55, 1.15, 0), (-2.35, -1.45, -58)), eye=(-1.35, 0, 1.3), aim_left=Hold('weapon', (2.2, .04, .2), (.5, -.8, .4), (.8, .6, .1)),
    run=Hold('chest', (1.75, -1.1, -.6), (.42, .74, .52), (-.4, -.1, .9)), strap=RIFLE_HANDS['right'], slung=Hold('chest', (.95, -2.5, -2.85), (.72, .2, -.66), (.66, .1, .72)), fall=Hold('chest', (3.0, -2.6, -.3), (.95, .1, -.2), (-.4, .6, .7)))
# a launcher with both grips below it, one behind the other: rocket launchers of the east. The rocket in its mouth is the `load`
RPG_AIM = {'hips.place': (-.05, -.1, 6.9), 'hips.turn': (-32, 4, 0), 'back.turn': (4, 8, 1), 'look.turn': (0, 5, 12), 'elbow_r': (-.1, -.75, -.7), 'elbow_l': (.1, .4, -.9), 'knee_l.out': 6, 'knee_r.out': 10}; RPG_FEET = ((1.9, .95, -4), (-1.75, -1.1, -46))
carried('rpg', {'load': (4.2, 0, .62), 'muzzle': (5.3, 0, .62)}, EASE, EASE_FEET, seen_from(EASE, EASE_FEET, 'chest', (2.0, -1.75, 11.45), (1, .03, .14), (0, -.1, 1)),
    left=Hold('weapon', (1.3, 0, -.05), (.75, -.65, 0), (-.25, 0, .97)), right=Hold('weapon', (0, 0, -.05), (.9, .45, 0), (-.2, 0, .98)), rest=(80, .5), aim=RPG_AIM, aim_feet=RPG_FEET, eye=(-1.1, .95, 1.15),
    run=Hold('chest', (1.95, -.9, -.9), (.55, .74, .3), (-.3, -.1, .95)), walk=seen_from(EASE, EASE_FEET, 'chest', (2.0, -1.75, 11.45), (1, .03, .14), (0, -.1, 1)),
    strap=Hold('weapon', (-.6, 0, 1.3), (0, 0, -1), (1, 0, 0)), slung=Hold('chest', (1.2, -2.5, -4.2), (1, .12, -.1), (.1, 0, 1)), fall=Hold('chest', (2.6, -2.4, -1.5), (.1, .8, .6), (-.95, -.1, .3)))
# a heavy gun that is fired from the hip
carried('hip', {'load': (.9, 0, -.5), 'muzzle': (5.2, 0, .2)}, {'hips.place': (-.05, -.1, 7.55), 'hips.turn': (-14, 0, 1), 'back.turn': (-4, 1, -1), 'look.turn': (4, 1, 0)}, EASE_FEET,
    Hold('chest', (.95, -2.0, -2.35), (.86, .3, -.4), (.35, 0, .93)), left=Hold('weapon', (1.7, .15, 1.0), (.2, -1, -.2), (1, .2, .1)), right=RIFLE_HANDS['right'], rest=(60, .5),
    aim={'hips.place': (-.1, -.1, 6.5), 'hips.turn': (-30, 2, 0), 'back.turn': (2, 11, 0), 'look.turn': (0, 4, 0), 'elbow_r': (-.9, -.5, -.2), 'knee_l.out': 8, 'knee_r.out': 12}, aim_feet=((2.1, 1.15, 0), (-2.0, -1.3, -50)), eye=(0, 0, 0),
    run=Hold('chest', (1.35, -1.5, -1.5), (.72, .62, .1), (-.1, 0, 1)), strap=RIFLE_HANDS['right'], slung=Hold('chest', (.95, -2.5, -2.85), (.72, .2, -.66), (.66, .1, .72)), fall=Hold('chest', (3.0, -2.6, -.3), (.95, .1, -.2), (-.4, .6, .7)))
CARRY['hip']['sight'] = seen_from(CARRY['hip']['aim'], CARRY['hip']['aim_feet'], 'chest', (1.35, -1.95, 7.2), (1, .02, .02))
# what lies in the right hand goes with it
IN_HAND = Hold('hand_r', SKELETON.way('hand_r', 'weapon'), SKELETON.turn['weapon'][:, 0], SKELETON.turn['weapon'][:, 2]); EMPTY_EASE = {'hips.place': (-.05, -.16, 7.6), 'hips.turn': (-5, 0, 2), 'back.turn': (3, 1, -2), 'look.turn': (4, 1, 0), 'fist_l': .4, 'index_l': .35, 'fist_r': .4, 'index_r': .35}
PISTOL_AIM = {'hips.place': (-.05, 0, 7.0), 'hips.turn': (-16, 3, 0), 'back.turn': (4, 9, 0), 'look.turn': (0, 3, 3), 'fist_r': .9, 'index_r': .5, 'elbow_l': (-.1, .6, -.8), 'elbow_r': (-.1, -.6, -.8)}
carried('pistol', {'load': (0, 0, -.3), 'muzzle': (1.5, 0, .45)}, {**EMPTY_EASE, 'fist_r': .9, 'index_r': .3}, EASE_FEET, IN_HAND, left=SIDE, right=Hold('chest', (1.2, -2.45, -3.0), (.72, .1, -.68), (.68, 0, .73)), rest=(88, .2),
    aim=PISTOL_AIM, aim_feet=((1.5, 1.05, 4), (-1.5, -1.1, -34)), eye=(-3.3, 0, .62), aim_left=Hold('weapon', (.12, .22, -.1), (.55, -.8, .1), (0, .1, 1)), aim_right=Hold('weapon', (0, 0, 0)), run=None, walk=IN_HAND, swing='lr', strap=Loose('chest', (.3, -2.75, -2.5)), hang_free=True)
carried('bare', {}, EMPTY_EASE, EASE_FEET, None, left=SIDE, right=Loose('chest', SIDE.at * V(1, -1, 1)), rest=None, aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=None, walk=None, swing='lr', strap=Loose('chest', (.3, -2.75, -2.5)), hang_free=True)
CARRY['long']['sprint'] = dict(lean=40, high=7.2); CARRY['hip']['sprint'] = dict(lean=17, wide=.95, high=7.45)            # a hunter bent low; a man under a heavy gun
# the Red Guard's rifle with its bayonet, aimed out of a lunge; Burton's heavy rifle, fired from below the arm with legs wide apart
CARRY['bayonet'] = {**CARRY['rifle'], 'aim': {**CARRY['rifle']['aim'], 'hips.place': (.55, -.05, 6.35), 'hips.turn': (-34, 10, 0), 'back.turn': (4, 17, 2)}, 'aim_feet': ((2.9, .85, -4), (-2.5, -1.05, -52))}; CARRY['bayonet']['sight'] = to_sight(CARRY['bayonet']['aim'], CARRY['bayonet']['aim_feet'], V(-1.55, 0, 1.2))
CARRY['commando'] = {**CARRY['rifle'], 'aim': {**CARRY['rifle']['aim'], 'hips.place': (-.05, -.1, 6.5), 'hips.turn': (-30, 2, 0), 'back.turn': (6, 9, 0), 'look.turn': (0, 6, 0), 'elbow_r': (-.9, -.6, 0), 'knee_l.out': 8, 'knee_r.out': 12}, 'aim_feet': ((2.2, 1.2, 2), (-2.1, -1.35, -54))}; CARRY['commando']['sight'] = seen_from(CARRY['commando']['aim'], CARRY['commando']['aim_feet'], 'chest', (1.5, -1.75, 8.35), (1, .03, .03)); CARRY['commando'] |= dict(aim_left=CARRY['rifle']['left'], sprint=dict(lean=25))
def bolt(carry, seconds=1.):
    """A heavy shot that throws him back, and the right hand works the bolt: up, back, ahead, down. His eye is at the sight again before the next."""
    m = shot(carry, seconds, 1.15, 20, 15, 24, 20, .65, .4, .06, .42); c = CARRY[carry]; f = min(1., seconds); K = V(.05, -.42, .62); h = lambda x, z=.0, y=0.: Hold('weapon', K + V(x, y, z), (.35, .75, -.1), (.2, 0, 1)); s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]
    wob = knock(m.t, .56 * f, 3.5, .5) - .8 * knock(m.t, .72 * f, 3.5, .5); m.add('look.turn', rows(0, 1.5 * wob, 2 * wob)).add('back.turn', rows(-3 * wob, 1.5 * wob, 0)); w = m.holds['weapon'][0]; m.hold('weapon', moved(w, rows(-.12 * wob, 0, 0), turn(1.5 * wob, 0, -6 * wob)))
    return m.hold('hand_r', c['right'], *s_((.26, .40, h(0, -.05)), (.40, .46, h(-.05, .22)), (.46, .56, h(-.95, .24)), (.60, .71, h(-.05, .22)), (.71, .78, h(0, -.05)), (.79, .94, c['right'])))
def new_rocket(carry, seconds=3.6):
    """In the quiet: the launcher comes down before him, the left hand fetches a rocket from behind and sets it into the mouth."""
    m = waiting(carry, seconds); c = CARRY[carry]; T = seconds; f = T / 3.6; s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; t = m.t / f; r = lambda *q: curve([(a * f, b) for a, b in q], m.t); o = (0, 0, 0); H = Hold; lie = V(*c['lie']['load']); hit = knock(m.t, 2.05 * f, 3., .5)
    m.add('look.turn', r((0, o), (.45, (8, 18, 0)), (1.0, (34, 20, -3)), (1.5, (26, 18, 0)), (2.3, (22, 20, 0)), (2.9, (4, 4, 0)), (3.6, o))).add('back.turn', r((0, o), (.5, (0, 7, 0)), (1.05, (14, 5, -4)), (1.6, (0, 9, 0)), (2.2, (-6, 9, 0)), (3., o), (3.6, o))).add('hips.place', r((0, o), (.6, (0, .05, -.25)), (1.1, (0, -.1, -.2)), (2.2, (0, .08, -.28)), (3., o), (3.6, o)))
    low = Hold('chest', (1.3, -1.4, -1.9), (.66, .6, .42), (-.4, -.1, .9)); m.hold('weapon', c['weapon'], *s_((.05, .6, moved(low, turn_=turn(0, -1.5 * hit, 0) ), (.3, 0, .3)), (2.6, 3.3, c['weapon'], (.4, 0, .2))))
    m.set('load.size', 1 - soft((t - .2) / .1) * (t < 2.34)); m.set('other.size', soft((t - 1.02) / .12) * (t < 2.34)); quiver = H('chest', (-1.5, 1.5, -1.6), (.1, .1, 1), (1, 0, 0)); ahead = H('weapon', lie + V(1.5, 0, .1)); m.hold('other', quiver, *s_((1.15, 1.75, ahead, (.5, .9, .1)), (1.78, 2.05, H('weapon', lie))))
    grab = lambda b: H(b, (-.3, .3, -.1), (.5, -.75, .4), (.9, .4, 0)); return hands_right(m.hold('hand_l', c['left'], *s_((.5, 1.05, H('other', (-.9, .15, .1), (0, -.9, .3), (1, 0, 0)), (.3, .8, 0)), (1.3, 1.6, grab('other')), (2.1, 2.55, c['left'], (.2, .3, 0)))), c)

def in_the_fight(carry, seconds):
    """As he aims, for what he does between two shots when his weapon has a pause."""
    c = CARRY[carry]; m = Move(seconds, False, c['aim'], c['lie'], carry=carry).feet((c['aim_feet'][0],), (c['aim_feet'][1],)); return m, c, (lambda *q: curve(q, m.t)), c.get('aim_left', c['left']), c.get('aim_right', c['right'])
# A launcher on the shoulder throws its man off his feet: back onto the right foot, and there he stays braced while he fires on; behind the last shot he steps ahead again.
BRACED = {'hips.place': (-1.75, -.45, 6.15), 'hips.turn': (-50, -1, 0), 'back.turn': (8, 2, 2), 'look.turn': (0, 4, 12), 'knee_l.out': 4, 'knee_r.out': 14}; BRACED_FEET = (RPG_FEET[0], (-5.15, -1.8, -74))
for c_ in ('rpg',): CARRY[c_] |= dict(braced={**CARRY[c_]['aim'], **BRACED}, braced_feet=BRACED_FEET); CARRY[c_]['braced_sight'] = to_sight(CARRY[c_]['braced'], BRACED_FEET, V(-1.1, .95, 1.15))
# (second, pose) from `aim`: the blow, thrown back, down on the right foot, caught
KICK = {'hips.place': ((.034, (-.3, -.1, 6.88)), (.12, (-1.0, -.15, 6.85)), (.32, (-2.3, -.35, 6.35)), (.48, (-2.6, -.5, 5.7)), (.7, (-1.85, -.45, 5.95))), 'hips.turn': ((.034, (-36, 0, 1)), (.14, (-42, -10, 3)), (.34, (-54, -15, 4)), (.5, (-56, -6, 2)), (.72, (-49, 2, 0))),
        'back.turn': ((.034, (-5, -5, 4)), (.1, (-10, -12, 7)), (.24, (-11, -13, 6)), (.46, (0, 9, 2)), (.66, (10, 8, 1))), 'look.turn': ((.034, (-6, -10, 18)), (.1, (-22, -37, 32)), (.2, (-15, -20, 24)), (.38, (6, 30, 2)), (.58, (2, 11, 8)), (.8, (0, 4, 12))), 'shoulder_r': ((.034, (8, -20)), (.12, (10, -16)), (.4, (-4, 2)), (.7, (0, 0))), 'shoulder_l': ((.034, (4, 8)), (.14, (6, 4)), (.45, (0, 0)))}
FORTH = {'hips.place': ((.24, (-1.35, -.4, 6.4)), (.5, (.15, -.1, 7.1)), (.74, (.1, -.1, 6.78))), 'hips.turn': ((.25, (-46, 6, 0)), (.55, (-30, 6, 0))), 'back.turn': ((.2, (8, 11, 2)), (.46, (4, 13, 0)), (.74, (4, 0, 1))), 'look.turn': ((.3, (2, 10, 6)), (.72, (8, -2, 2))), 'shoulder_r': ((.45, (-2, 0)), (.76, (11, 0)), (1., (-2, 0))), 'shoulder_l': ((.45, (-2, 0)), (.76, (11, 0)), (1., (-2, 0)))}
def gone(m, back_):
    """The rocket is out of the mouth in the first picture; when the launcher has come down the next one is there. So fast he cannot load, and from above one sees only that it was gone."""
    return m.set('load.size', np.where(m.t < .01, 1, soft((m.t - back_) / .15)))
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
    m.feet(((lx, ly, la),), ((x0, y0, a0) if kick else (x1, y1, a1), *step), dict(l=[(0, 0), (.08 + w, 0), (.24 + w, -13), (.46 + w, 0), (9, 0)] if kick else [(0, 0)], r=[(0, 0), (.36 + w, 0), (.43 + w, 16), (.6 + w, 0), (9, 0)] if kick else [(0, 0)])); hands_on(m, c, True); breathe(m, .5, sway=.3)
    t = m.t; g = curve([(0, 0), (.034, -.95 * first), (at(.1), -1.1), (at(.26), -.75), (at(.46), .1), (at(.62), -.15), (at(.85), 0)], t)[:, 0] if kick else 0 * t; up_ = curve([(0, 0), (.034, -15 * first), (at(.1), -30), (at(.22), -26), (at(.44), 8), (at(.54), 13), (at(.72), -4), (at(.9), 0)], t)[:, 0] if kick else 0 * t
    if forth is not None: up_ = up_ + curve([(forth - .01, 0), (forth + .38, 12), (forth + .78, -5), (forth + 1.1, 0)], t)[:, 0]
    s_, b_ = (level(m, h, rows(g, 0, -.1 * g), (.15 * up_), up_, -.3 * up_, FOLLOW) for h in (c['sight'], c['braced_sight'])); then = [(.3 + w, .7 + w, b_)] * kick + ([] if forth is None else [(forth + .15, forth + .75, s_)])
    if kick: gone(m, .66 + w); turn_grip(m, c, snap(t, w, .05, .3, .3))
    return m.hold('weapon', s_ if kick else b_, *then)
def launch(carry, seconds=1.): return launcher(carry, seconds)
def brace(carry, seconds=4.):
    """He stands braced, a step behind where he stood, and aims on."""
    c = CARRY[carry]; m = Move(seconds, True, c['braced'], c['lie'], carry=carry).feet((c['braced_feet'][0],), (c['braced_feet'][1],)); breathe(m, .8, .5, sway=.45); return hands_on(m.hold('weapon', c['braced_sight']), c, True)
def launch_on(carry, seconds=1., hard=1., side=1., deep=1., shuffle=0.):
    """The next shot finds him braced: it drives him down into the knee behind him, the mouth jumps up, and he comes back to where he was. No two in a row need be alike: hard: how strong; side: to which side trunk and head give way; deep: how far down; shuffle: how far the foot behind him is pushed on and set again."""
    c = CARRY[carry]; m = gone(brace(carry, seconds), .62); m.loop = False; t = m.t; turn_grip(m, c, snap(t, 0, .05, .2, .3)); k = snap(t, 0, .034, .04, .2); a = snap(t, 0, .07, .08, .5); b = snap(t, .01, .16, .06, .55); h = snap(t, 0, .07, .03, .2) - .7 * snap(t, .19, .1, .04, .34); low = snap(t, .22, .12, .02, .34)
    m.add('hips.place', rows(-1.05 * hard * b - .5 * shuffle * b, -.1 * b, -.62 * deep * snap(t, .03, .2, .06, .55))).add('hips.turn', rows(-10 * side * b, -7 * b, 3 * b)).add('back.turn', rows(-11 * side * a, -19 * hard * a, 6 * side * a)).add('look.turn', rows(-18 * side * h, -42 * h * (1.5 - .5 * deep), 14 * side * h)).add('shoulder_r', rows(8 * k, -18 * k)).add('shoulder_l', rows(5 * k, 6 * k))
    (lx, ly, la), (rx, ry, ra) = c['braced_feet']; m.feet(((lx, ly, la),), ((rx, ry, ra), (.06, .26, rx - shuffle, ry - .2 * shuffle, ra, .3), (.56, .84, rx, ry, ra, .25)) if shuffle else None); m.ch['foot_l.place'], m.ch['foot_l.turn'], m.ch['foot_l.toe'] = foot_on_ground('l', (lx, ly, 0), la, -12 * deep * snap(t, .05, .14, .02, .26))
    return m.hold('weapon', level(m, c['braced_sight'], rows(-1.0 * k, 0, .1 * k), -3 * k, -27 * hard * (.5 * k + .5 * a) + 14 * low / deep, 6 * side * k, FOLLOW))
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
    """Behind the last shot: he steps ahead again, straightens up, breathes and takes aim."""
    return launcher(carry, seconds, kick=False, forth=0.)
def quick_rocket(carry, seconds=1.95):
    """One rocket and a pause of two seconds, which begins in the picture of the shot. So the blow is the beginning of it: he is thrown back, the launcher tips down, and while he steps ahead again the next rocket goes in."""
    m = launcher(carry, seconds, True, .8, .55, .09, -16); c = CARRY[carry]; t = m.t; d = .36; H = Hold; lie = V(*c['lie']['load']); hit = knock(t, 1.08 + d, 3.2, .5); r = lambda *q: curve(q, t); o = (0, 0, 0); s_ = lambda *q: [(a + d, b + d, *x) for a, b, *x in q]
    m.add('look.turn', r((0, o), (.34, o), (.3 + d, (14, 10, -6)), (.7 + d, (18, 14, -8)), (1.15 + d, (4, 12, -8)), (1.5 + d, o), (seconds, o))).add('back.turn', r((0, o), (.34, o), (.5 + d, (6, 5, 0)), (1.1 + d, (-6, 6, 0)), (1.5 + d, o), (seconds, o)))
    low = moved(Hold('chest', (1.5, -1.5, -.9), (.74, .6, .1), (-.15, 0, 1)), turn_=turn(0, -2 * hit, 0)); w = m.holds['weapon'][0]; m.hold('weapon', w, *s_((.02, .4, low), (1.16, 1.55, w))); ahead = H('weapon', lie + V(1.5, 0, .1)); m.set('load.size', 1. * (t < .01) + 1. * (t > 1.2 + d)).set('other.size', soft((t - .42 - d) / .08) * (t <= 1.2 + d))
    m.hold('other', H('chest', (-1.2, 1.9, -1.9), (.3, .1, 1), (1, 0, 0)), *s_((.5, .84, ahead, (.5, .9, .1)), (.86, 1.08, H('weapon', lie)))); grab = H('other', (-.3, .3, -.1), (.5, -.75, .4), (.9, .4, 0)); left = m.holds['hand_l'][0]
    return m.hold('hand_l', left, *s_((.08, .46, H('other', (-.9, .15, .1), (0, -.9, .3), (1, 0, 0)), (.3, .8, 0)), (.55, .75, grab), (1.12, 1.45, left, (.2, .3, 0))))
def quick_clip(carry, seconds=2.4):
    """A pistol is empty: near the chest with it, a full magazine from the belt, struck home, and up again."""
    m, c, r, left, right = in_the_fight(carry, seconds); t = m.t; H = Hold; o = (0, 0, 0); lie = V(*c['lie']['load']); hit = knock(t, 1.42, 3.4, .5)
    m.add('look.turn', r((0, o), (.4, (-14, 28, -6)), (1.5, (-10, 30, -6)), (1.75, (-26, 4, 0)), (2.15, o), (seconds, o))).add('back.turn', r((0, o), (.4, (-16, 20, 4)), (1.36, (-14, 22, 4)), (1.46, (-10, 28, 2)), (2.1, o), (seconds, o))).add('hips.place', r((0, o), (.4, (-.5, -.1, -1.1)), (1.4, (-.5, -.1, -1.2)), (2.1, o), (seconds, o))).add('hips.turn', r((0, o), (.4, (-20, 6, 0)), (1.5, (-18, 6, 0)), (2.1, o), (seconds, o))); near = moved(H('chest', (1.95, -.45, .2), (.7, .35, .5), (-.45, -.25, .8)), np.stack([0 * hit, 0 * hit, .08 * hit], -1)); m.hold('weapon', c['sight'], (.05, .4, near), (1.6, 2.1, c['sight']))
    belt = H('hips', (1.5, .7, 1.1), (.1, -.3, -1), (.3, 1, 0)); below = H('weapon', lie + V(-.1, 0, -.8)); m.hold('load', H('weapon', lie), (.38, .62, H('weapon', lie + V(-.2, 0, -2.6)))).set('load.size', 1. * (t < .58) + 1. * (t > 1.6)); m.hold('other', belt, (.88, 1.24, below), (1.26, 1.42, H('weapon', lie))).set('other.size', soft((t - .78) / .06) * (t <= 1.6))
    take = H('other', (0, .05, -.15), (.5, -.85, .1), (.1, .1, 1)); return m.hold('hand_l', left, (.25, .7, H('hips', (1.4, .9, 1.1), (.1, -.3, -1), (.3, 1, 0)), (.3, .3, 0)), (.72, .84, take), (1.5, 1.95, left)).hold('hand_r', right)

# ---------------------------------------------------------------- joy, fear, wounds
def up(x, y, z): return Loose('chest', (x, y, z))
def cheer(carry, seconds=3.2):
    """He leaps for joy with fist and weapon in the air, and when he is down again he thrusts them up twice more."""
    m = begin(seconds, carry, True); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; f = seconds / 3.2; t = m.t / f; big = carry in BIG[:3]; r_ = lambda *q: curve(q, t); j = .6 if big else 1.
    m.add('hips.place', r_((0, (0, 0, 0)), (.3, (-.2, 0, -1.5)), (.48, (.1, 0, .1)), (.72, (.3, 0, 2.5 * j)), (.96, (.2, 0, .1)), (1.12, (0, 0, -1.4)), (1.4, (0, .15, -.1)), (1.62, (0, .2, -.75)), (1.82, (0, .1, 0)), (2.05, (0, -.3, -.75)), (2.25, (0, -.2, 0)), (2.6, (0, 0, -.25)), (3.2, (0, 0, 0))))
    m.add('hips.turn', r_((0, (0, 0, 0)), (.3, (-32, 16, 0)), (.55, (20, -2, 0)), (.75, (52, -6, 0)), (1.12, (34, 12, 0)), (1.6, (-16, 6, 3)), (1.82, (-34, -2, 3)), (2.05, (6, 6, -3)), (2.25, (34, -2, -3)), (2.7, (6, 0, 0)), (3.2, (0, 0, 0)))).add('back.turn', r_((0, (0, 0, 0)), (.3, (-12, 24, 0)), (.55, (8, -12, 0)), (.75, (18, -17, 0)), (1.12, (4, 18, 0)), (1.6, (-10, 10, 4)), (1.82, (-16, -12, 5)), (2.05, (6, 10, -4)), (2.25, (16, -12, -5)), (2.7, (2, 2, 0)), (3.2, (0, 0, 0))))
    m.add('look.turn', r_((0, (0, 0, 0)), (.3, (0, 16, 0)), (.6, (6, -28, 0)), (.8, (14, -30, 6)), (1.12, (0, 4, 0)), (1.82, (-22, -24, -8)), (2.05, (0, 2, 0)), (2.25, (24, -24, 8)), (2.7, (0, -6, 0)), (3.2, (0, 0, 0))))
    hop = (.44 * f, 1.0 * f); m.feet(((lx, ly, la), (*hop, lx, ly, la, 3.0 * j)), ((rx, ry, ra), (*hop, rx, ry, ra, 2.5 * j)), dict(l=[(0, 0), (.3 * f, 0), (.46 * f, 42), (.7 * f, 40), (.96 * f, 22), (1.1 * f, 0), (3.2 * f, 0)], r=[(0, 0), (.3 * f, 0), (.46 * f, 44), (.72 * f, 58), (.96 * f, 24), (1.12 * f, 0), (3.2 * f, 0)]))
    u = r_((0, 0), (.28, .05), (.52, 1), (.95, 1.), (1.16, .5), (1.4, .75), (1.62, .35), (1.8, 1), (2.05, .35), (2.24, 1), (2.5, .85), (3.2, 0))[:, 0]; m.add('shoulder_l', rows(12 * u, 0)).add('shoulder_r', rows(0 if big else 12 * u, 0)); T = lambda a, b, h, *w: (a * f, b * f, h, *w)
    fist = lambda e: Loose('chest', rows(1.3 - .7 * u, e * (3.0 - .9 * u), 1.0 + 5.3 * u)); m.hold('hand_l', c['left'], T(.1, .42, fist(1), (.3, .6, 0)), T(2.5, 3.1, c['left'], (.3, .6, 0))); grip_ = lambda h: m.key(h, (0, None), (.14 * f, None), (.35 * f, .95), (2.6 * f, .95), (3.0 * f, None), (seconds, None)); [grip_(h) for h in ('fist_l', 'index_l')]
    if big: return hands_right(m.hold('weapon', bounced(c['weapon'], 0 * t)), c)
    if carry == 'hip': return hands_right(m.hold('weapon', c['weapon'], T(.14, .48, Hold('chest', rows(1.7 - .3 * u, -1.9, -1.8 + 3.6 * u), (.75, .62, .25), (-.2, 0, 1)), (.9, 0, 0)), T(2.45, 3.1, c['weapon'], (.9, 0, 0))).hold('hand_l', c['left']), c)
    if c['weapon'] and carry not in ('pistol', 'case'): return hands_right(m.hold('weapon', c['weapon'], T(.12, .46, Hold('chest', rows(1.3 - .5 * u, -2.5 + .5 * u, .8 + 4.6 * u), rows(.5 - .25 * u, .3, .8), (-.8, 0, .5)), (.5, -.5, 0)), T(2.45, 3.1, c['weapon'], (.5, -.4, 0))), c)
    if carry == 'case': return hands_right(m.hold('weapon', c['weapon']), c)
    [grip_(h) for h in ('fist_r', 'index_r')]; return m.hold('hand_r', c['right'], T(.1, .42, fist(-1), (.3, -.6, 0)), T(2.5, 3.1, c['right'], (.3, -.6, 0))).hold('weapon', c['weapon'])
def give_up(carry='bare', seconds=4.):
    """On both knees, hands behind the head."""
    m = Move(seconds, True, {**EMPTY_EASE, 'hips.place': (2.9, 0, 4.05), 'hips.turn': (0, 0, 0), 'back.turn': (0, 4, 0), 'look.turn': (0, 22, 0), 'elbow_l': (-.25, 1, .1), 'elbow_r': (-.25, -1, .1)}, carry=carry).feet(((-.1, .95, 6),), ((-.1, -.95, -6),), dict(l=[(0, 66)], r=[(0, 66)])); breathe(m, 1.3, sway=.4)
    return m.hold('hand_l', Hold('head', (-1.0, .45, .5), (-.3, -.95, 0), (0, 0, -1))).hold('hand_r', Hold('head', (-1.0, -.45, .5), (-.3, .95, 0), (0, 0, -1)))
def limp(carry, seconds=.9, stride=9.):
    """A badly wounded man still goes: bent over, one leg drags, the left hand is pressed on the wound."""
    c = CARRY[carry]; m = going(walking, carry, 'walk', seconds=seconds, stride=stride, land=2.2, lean=26, high=7.4, hips=dict(yaw=9, pitch=12, roll=8, sway=.42), back=dict(yaw=22, pitch=16, roll=8)); w = 2 * np.pi * m.t / m.seconds; s1 = np.sin(w - .5)
    m.add('hips.place', np.stack([.12 * s1, 0 * w, -.3 * (1 + s1)], -1)).add('back.turn', np.stack([-5 * s1, 18 + 10 * s1, 7 + 5 * s1], -1)).add('look.turn', np.stack([-7 * s1, 8 + 9 * s1, 9 * s1], -1))
    if c['weapon'] and 'swing' not in c: m.hold('weapon', bounced(c['walk'], w, 3.))
    return m if c['weapon'] and carry in BIG[:3] else m.set('fist_l', .45).set('index_l', .4).hold('hand_l', Loose('chest', (1.85, .5, -.75)))
def wounded(carry, seconds=4.):
    """He waits, bent over his wound, and breathes hard."""
    m = waiting(carry, seconds); breathe(m, 2.2, .75, 9, .6); m.add('back.turn', V(0, 15, 4)).add('hips.place', V(-.25, .05, -.3)).add('look.turn', V(0, 9, 5)); held_still(m); return m if carry in BIG[:3] else m.set('fist_l', .45).set('index_l', .4).hold('hand_l', Loose('chest', (1.5, .35, -1.15)))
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
    k('hips.turn', (0, None), (.1, (10, -4, 0)), (.45, (46, 6, 6)), (.95, (-38, 10, -6)), (1.35, (4, 16, 2)), (1.75, (4, 6, 2)), (2.6, (4, 16, 8)), (3.15, (14, 20, 70)), (3.3, (14, 18, 66)), (3.6, (16, 20, 72)), (seconds, (16, 20, 72))); k('back.turn', (0, None), (.1, (6, -14, 0)), (.45, (14, 22, 6)), (.95, (-14, 30, -6)), (1.35, (4, 36, 2)), (1.8, (0, 28, 2)), (2.7, (4, 42, 6)), (3.2, (4, 34, 10)), (4.0, (4, 44, 8)), (seconds, (4, 42, 8)))
    m.add('back.turn', np.stack([0 * t, 9 * cough, 0 * t], -1)).add('hips.place', np.stack([-.1 * cough, 0 * t, -.14 * cough * (t < 2.6)], -1)); k('look.own', (0, 1), (.5, .3), (1.6, 0)); k('neck.turn', (0, (0, 0, 0)), (.5, (0, -10, 0)), (1.3, (0, 14, 4)), (2.6, (0, 22, 6)), (3.2, (0, 6, 16)), (4., (0, 24, 10))); m.add('neck.turn', np.stack([0 * t, 9 * cough, 0 * t], -1))
    m.feet(((lx, ly, la), (.14, .4, -2.7, 1.5, 50, .6), (.8, 1.1, .9, 1.0, 0, .6), (3.2, 4.0, 1.7, 1.5, 10, .05)), ((rx, ry, ra), (.42, .72, -3.0, -1.5, -30, .6), (1.1, 1.42, -.2, -1.05, -14, .4), (3.1, 3.9, 2.3, .6, 0, .05)), dict(l=[(0, 0), (1.3, 6), (1.7, 64), (3., 70)], r=[(0, 0), (1.3, 6), (1.7, 64), (3., 70)])); k('foot_l.limp', (0, 0), (2.9, 0), (3.5, .9)); k('foot_r.limp', (0, 0), (2.9, 0), (3.5, .9))
    m.add('foot_l.place', 1.1 * soft((t - 3.1) / .5), 2); held_still(m, left=((.15, .5, L(1.35, .3, 1.75)), (1.5, 1.9, L(2.3, .9, -1.6)), (2.0, 2.4, L(1.35, .3, 1.7)), (3.3, 3.9, L(1.7, .5, .4))), right=((.2, .55, L(1.4, -.35, 1.5)), (2.9, 3.25, L(2.4, -1.4, 1.2)), (3.5, 4.1, L(2.0, -.6, .2))))
    for h in 'lr': k(f'fist_{h}', (0, None), (.45, .45), (3.3, .5), (4.2, .7)); k(f'index_{h}', (0, None), (.45, .4), (4.2, .6))
    return let_go(m, .3)

# ---------------------------------------------------------------- what single ones do
def aside(carry): return Hold('chest', (.9, -.3, -.75), (.45, .7, -.55), (.3, .35, .88))                    # a rifle that the left hand alone holds, so that the right one is free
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
    spot = (4.5, .55, 3.5); there = H('ground', spot, (.2, -1, 0), (0, 0, 1)); m.hold('weapon', c['weapon'], (.2, .9, H('chest', (1.5, -2.1, -1.5), (.72, .35, .6), (-.6, 0, .8))), (3.9, 4.6, c['weapon']))
    m.hold('other', H('chest', (-1.1, 1.9, -1.9), (.2, -1, 0)), (1.45, 1.98, there, (.3, .7, 0))).set('other.size', soft((t - 1.22) / .1)); touch = H('ground', V(*spot) + V(-.25, .1, .35), (.75, -.6, .2), (0, 0, 1)); tap = .16 * (np.sin(2 * np.pi * 3.4 * t) > .3) * (t > 2.5) * (t < 3.5); tap = smooth(tap, .03)
    return hands_right(m.hold('hand_l', c['left'], (.75, 1.3, Loose('chest', (-1.2, 2.3, -1.5)), (.2, .6, 0)), (1.45, 1.98, H('ground', V(*spot) + V(-.45, .05, 0), (.7, -.7, 0), (0, 0, 1)), (.3, .7, 0)), (2.3, 2.5, H('ground', np.stack([spot[0] - .5 + tap, spot[1] + .1 + 0 * t, spot[2] + .2 + 0 * t], -1), (.8, -.6, 0), (0, 0, 1))), (3.55, 4.15, c['left'], (.5, .5, .6))), c)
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
def hammer(carry='bare', seconds=1.1):
    """He builds: the hammer goes far back over his shoulder, the whole man straightens up after it and then throws himself behind the blow, down to his knees. One blow a round."""
    m = Move(seconds, True, {**EMPTY_EASE, 'fist_r': .95, 'index_r': .9, 'elbow_r': (-.6, -.7, -.2)}, carry=carry).feet(((1.9, 1.0, 4),), ((-1.7, -1.1, -42),), dict(l=[(0, 0)], r=[(0, 14)])); f = seconds; T = lambda *q: curve([(a * f, b) for a, b in q], m.t, m.seconds)
    lift = T((0, 0), (.1, .05), (.42, 1), (.49, 1), (.66, 0), (.74, .12), (.82, 0))[:, 0]; m.set('hips.place', rows(.75 - 1.5 * lift, -.1, 5.9 + 1.15 * lift)).set('hips.turn', rows(4 - 34 * lift, 24 - 28 * lift, 0)).set('back.turn', rows(18 - 38 * lift, 40 - 58 * lift, 6 * lift)).set('look.turn', rows(0, 30 - 22 * lift, 0))
    return m.hold('hand_r', Hold('chest', rows(3.3 - 4.3 * lift, -.5 - 2.1 * lift, .1 + 4.1 * lift), rows(.95 - 1.1 * lift, .2, -.2 + .8 * lift), rows(.3 - 1.2 * lift, 0, .9 - .1 * lift))).hold('hand_l', Loose('chest', rows(2.6 + .4 * lift, 2.0 + .6 * lift, -1.9 + 3.6 * lift)))
def sweep(carry='bare', seconds=2.4):
    """He goes over the ground before him with what he holds, from side to side."""
    m = Move(seconds, True, {**EMPTY_EASE, 'hips.place': (-.2, 0, 7.1), 'look.turn': (0, 30, 0), 'fist_r': .95, 'fist_l': .9, 'index_r': .9, 'index_l': .85}, carry=carry).feet(((.9, 1.0, 8),), ((-.9, -1.0, -24),)); w = 2 * np.pi * m.t / seconds; s_ = np.sin(w); m.set('hips.turn', np.stack([-8 + 16 * s_, 8 + 0 * w, 4 * s_], -1)).set('back.turn', np.stack([24 * np.sin(w - .25), 20 + 0 * w, 5 * s_], -1)).add('look.turn', np.stack([34 * np.sin(w + .2), 0 * w, 0 * w], -1)).add('hips.place', np.stack([0 * w, .45 * s_, -.2 - .15 * np.cos(2 * w)], -1))
    h = Hold('chest', (1.9, -1.2, -2.3), (.8, .1, -.6), (.6, 0, .8)); return m.hold('hand_r', h).hold('hand_l', Hold('chest', (2.6, .3, -2.2), (.6, -.75, 0), (.6, .3, .7)))
def prime(carry='bare', seconds=.8):
    """He ducks over the trigger, and then he leaps up with it, both arms flung wide and his head back, and that is the last one sees."""
    m = begin(seconds, carry); k = m.key; c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k('hips.place', (0, None), (.28, (.2, -.1, 5.6)), (.46, (.7, 0, 7.7)), (.68, (1.2, 0, 9.3)), (.8, (1.4, 0, 9.4))); k('hips.turn', (0, None), (.28, (-26, 20, 0)), (.55, (10, -8, 0)), (.8, (22, -12, 0))); k('back.turn', (0, None), (.28, (-18, 36, 0)), (.52, (8, -14, 0)), (.8, (14, -24, 0))); k('look.turn', (0, None), (.28, (0, 34, 0)), (.55, (0, -26, 0)), (.8, (0, -34, 0)))
    m.feet(((lx, ly, la), (.02, .24, 1.4, 1.1, 6, .4), (.44, .96, 1.6, 1.5, 10, 2.4)), ((rx, ry, ra), (.45, 1.0, -.6, -1.5, -30, 2.9)), dict(l=[(0, 0), (.3, 0), (.46, 44), (.8, 50)], r=[(0, 0), (.3, 10), (.46, 50), (.8, 62)])); k('fist_r', (0, None), (.2, .95)); k('index_r', (0, None), (.2, .9)); m.about['air_until'] = 9.
    return m.hold('hand_l', c['left'], (.0, .26, Loose('chest', (2.3, 1.2, -.6))), (.3, .54, Loose('chest', (-.2, 4.3, 3.2)))).hold('hand_r', c['right'], (.0, .26, Loose('chest', (2.3, -.6, -.3))), (.3, .54, Loose('chest', (.2, -2.9, 5.6))))
# a box before the belly, both arms round it
carried('box', {}, {**EMPTY_EASE, 'hips.place': (-.25, 0, 7.5), 'hips.turn': (0, -4, 0), 'back.turn': (0, -3, 0), 'look.turn': (0, 3, 0)}, EASE_FEET, Hold('chest', (2.6, 0, -1.9)), left=Hold('weapon', (.1, 1.5, -.2), (.95, -.3, 0), (.1, -.5, .85)), right=Hold('weapon', (.1, -1.5, -.2), (.95, .3, 0), (.1, .5, .85)), rest=(0, 1.2), aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=Hold('chest', (2.6, 0, -1.9)), gait=dict(lean=-4))
LAID = Hold('ground', (2.7, -2.5, .42), (.97, .2, .02), (.2, -.95, .15)); POLE = V(7.9, -.3, 0)                                # his rifle beside him on the ground; where the flag goes up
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
    swing = Hold('ground', (1.9, -2.0, 11.2), (.5, -.3, .8), (-.8, 0, .5)); over = Hold('ground', (4.3, -1.0, 9.6), (.8, .1, .55), (-.5, 0, .85)); m.hold('weapon', c['weapon'], *s_((.2, .85, LAID, (.3, 0, .3)))); m.hold('hand_l', c['left'], *s_((.1, .45, Loose('chest', (2.0, 2.0, -2.2))), (.95, 1.4, Loose('chest', (1.2, 2.5, -1.2))), (1.85, 2.3, Hold('ground', (4.6, -.5, 10.2), (.8, -.3, .5), (-.5, 0, .85))), (2.4, 2.83, l)))
    k('fist_l', (0, None), (1.0, None), (1.3, .3), (2.2, .9), (3.43, .9)); k('fist_r', (0, None), (.95, .9), (1.15, .3), (1.55, .9), (3.43, .9)); return m.hold('hand_r', c['right'], *s_((.98, 1.5, Hold('chest', (-1.2, -1.9, 2.9), (-.4, .2, .9), (-.9, 0, -.4)), (.3, -1, .6)), (1.55, 1.95, swing), (2.0, 2.4, over), (2.45, 2.83, r)))
def raise_flag(carry, seconds=1.6):
    """The left hand holds the pole, the right one hauls the flag up, pull after pull, and he looks after it."""
    m = Move(seconds, True, {**CARRY[carry]['base'], **FLAG_KNEE, 'fist_l': .9, 'fist_r': .9}, CARRY[carry]['lie'], carry=carry).feet((FLAG_FEET[0],), (FLAG_FEET[1],), dict(l=[(0, 0)], r=[(0, 58)])); l, r, pull = flag_hands(m, m.t, 2 / seconds); m.add('back.turn', np.stack([5 * pull, -4 * pull, 0 * pull], -1)).add('hips.place', np.stack([0 * pull, 0 * pull, .12 * pull], -1)).add('look.turn', np.stack([0 * pull, -7 + 2 * pull, 0 * pull], -1)); return m.hold('weapon', LAID).hold('hand_l', l).hold('hand_r', r)

# a case with a lid: 0 in the handle, x along it, its bottom at z -2.9. The lid is the `load`, its hinge the edge at the bottom
CASE_GRIP = Hold('weapon', (0, 0, 0), (.1, 0, -1), (1, 0, .1)); TYPING = {'hips.place': (-.6, 0, 2.75), 'hips.turn': (0, 16, 0), 'back.turn': (0, 36, 0), 'look.turn': (0, 26, 0), 'fist_l': .45, 'fist_r': .45, 'index_l': .35, 'index_r': .35, 'elbow_l': (-.5, .8, .2), 'elbow_r': (-.5, -.8, .2), 'knee_l.out': 14, 'knee_r.out': 14}; TYPING_FEET = ((-1.9, .8, 24), (-2.1, -.8, -24))
carried('case', {'load': (0, 0, -2.9), 'muzzle': (2.2, 0, -1.6)}, {**EMPTY_EASE, 'fist_r': .9, 'index_r': .85, 'hips.turn': (-3, 0, 1), 'back.turn': (1, 0, 2)}, EASE_FEET, Hold('chest', (.15, -2.7, -3.35), (1, .05, 0)), left=SIDE, right=CASE_GRIP, rest=(88, .5), aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=Hold('chest', (.1, -2.75, -3.25), (1, .05, .05)), walk=Hold('chest', (.1, -2.7, -3.3), (1, .05, 0)),
    swing='l', strap=CASE_GRIP, slung=Hold('chest', (.15, -2.75, -3.6), (1, .05, 0)), fall=Hold('chest', (2.2, -2.9, -1.7), (.5, .85, .1), (-.75, .45, .45)))
CARRY['case']['sprint'] = CARRY['bare']['sprint'] = CARRY['pistol']['sprint'] = dict(lean=34, bob=.48); CARRY['bomber'] = {**CARRY['bare'], 'sprint': dict(seconds=.6667, stride=14.8, lean=46)}      # free hands: a sprint; the bomber throws himself at his end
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
    edge = lambda e: Hold('load', (.7 * -e, .15, 2.75), (0, 0, -1), (-e, 0, 0)); m.hold('weapon', c['weapon'], *s_((.5, 1.35, ON_GROUND, (.5, -.2, .5)))).hold('load', lid(o)); m.hold('hand_r', CASE_GRIP, *s_((1.38, 1.75, Loose('ground', (1.9, -1.6, 2.2))), (3.0, 3.6, keys(m.t, -1))))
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
def climb(carry='bare', seconds=1.7, way=7.):
    """Hand over hand up a wall that stands close before him. A round carries him up by `way`."""
    m = Move(seconds, True, {**EMPTY_EASE, 'look.turn': (0, -28, 0), 'fist_l': .55, 'fist_r': .55}, CARRY[carry]['lie'], carry=carry, climbs=way); w = 2 * np.pi * m.t / seconds; m.set('hips.place', np.stack([-1.15 + .3 * np.cos(2 * w), .95 * np.cos(w), 7.0 + .8 * np.cos(2 * w - .6)], -1)).set('hips.turn', np.stack([10 * np.cos(w), 8 + 0 * w, 14 * np.cos(w)], -1)).set('back.turn', np.stack([13 * np.cos(w), 4 + 4 * np.cos(2 * w), -19 * np.cos(w)], -1)).add('look.turn', np.stack([14 * np.cos(w + .5), 5 * np.cos(2 * w), 0 * w], -1))
    def grip(p, top, on=.62): p = p % 1; u = softer((p - on) / (1 - on)); z = np.where(p < on, top - way * p, top - way * on + (way * on) * u); return z, np.where(p < on, 0, np.sin(np.pi * np.clip((p - on) / (1 - on), 0, 1)))
    f = m.t / seconds
    for k, e in SIDES.items():
        z, off = grip(f + (0 if e > 0 else .5), 14.6); m.hold(f'hand_{k}', Hold('ground', np.stack([1.55 - .7 * off, 1.35 * e + 0 * z, z], -1), (.25, 0, 1), (.1, -e, 0))); z, off = grip(f + (.5 if e > 0 else 0), 5.7); m.set(f'foot_{k}.place', np.stack([.35 - .8 * off, 1.05 * e + 0 * z, z], -1)).set(f'foot_{k}.turn', np.stack([8. * e + 0 * z, -18 + 30 * off, 0 * z], -1)).set(f'foot_{k}.toe', 8 * (1 - off)).set(f'knee_{k}.out', 22)
    if CARRY[carry]['weapon']: m.hold('weapon', Hold('chest', (-1.45, .9, 3.0), (.1, -.55, -.85), (-1, 0, 0)))
    m.about['air'] = True; return m
def slide_down(carry, seconds=2.):
    """Down a rope: hand below hand, the feet hold it, and he sways."""
    m = Move(seconds, True, {**EMPTY_EASE, 'fist_l': .95, 'fist_r': .95, 'index_l': .9, 'index_r': .9}, CARRY[carry]['lie'], carry=carry, air=True); w = 2 * np.pi * m.t / seconds; S, C = np.sin, np.cos; m.set('hips.place', np.stack([-1.5 + .45 * S(w), .5 * C(w), 7.1 + .35 * S(2 * w)], -1)).set('hips.turn', np.stack([14 * S(w), -10 + 7 * C(w), 7 * S(w)], -1)).set('back.turn', np.stack([-9 * S(w), 12 - 7 * C(w), 3 * S(w)], -1)).set('look.turn', np.stack([16 * S(w + 1), 24 + 8 * C(w), 0 * w], -1))
    for k, e in SIDES.items(): m.set(f'foot_{k}.place', np.stack([.15 + .7 * S(w + .6 * e), .42 * e + .25 * C(w), 2.2 + .5 * (e < 0) + .7 * S(2 * w + e)], -1)).set(f'foot_{k}.limp', .6).set(f'knee_{k}.out', 26)
    if CARRY[carry]['weapon']: m.hold('weapon', Hold('chest', (-1.45, .9, 3.0), (.1, -.55, -.85), (-1, 0, 0)))
    q = m.t / seconds; grab = lambda a: .9 - 2.2 * ((q + a) % 1) + 2.2 * softer((((q + a) % 1) - .72) / .28); return m.hold('hand_l', Hold('ground', rows(.25, .05, 12.6 + grab(0)), (.55, -.8, .2), (0, .1, 1))).hold('hand_r', Hold('ground', rows(.25, -.05, 11.0 + grab(.5)), (.55, .8, .2), (0, -.1, 1)))

ALL = dict(cheer=cheer, limp=limp, wounded=wounded, die_poison=die_poison, stand=stand, walk=walk, run=run, aim=aim, look_about=look_about, hurt=hurt, die_back=die_back, die_front=die_front, die_spin=die_spin, blown_up=blown_up, flail=flail, crash=crash, free_fall=free_fall, chute_opens=chute_opens, hang=hang, touch_down=touch_down)
burst = lambda c: shot(c, .8, .8, 10, 13, 8, 12, .55, .3)
def but(fs, *names): return {k: f for k, f in fs.items() if k not in names}
# Names are those that rust/draw/src/men_play.rs asks for: unpack, pack, ready, strike, busy and so on are what the states of the game's units are called there.
SETS = {'tube': ALL | dict(walk=lambda c: tube_walk(), run=lambda c: tube_run(), stand=lambda c: tube_stand(), aim=lambda c: tube_aim(), fire=lambda c: tube_fire(), load=lambda c: tube_load(), shift_weight=shift_weight, helmet=helmet),
        'rpg': ALL | dict(fire=launch, brace=brace, fire_on=launch_on, fire_on_2=lambda c: launch_on(c, 1., 1.1, -.5, .75), fire_on_3=lambda c: launch_on(c, 1., .95, .6, 1.3, .7), recover=recover, load=new_rocket, shift_weight=shift_weight, helmet=helmet),
        'rifle': ALL | dict(fire=burst, load=new_magazine, helmet=helmet, unpack=plant_flag, raise_flag=raise_flag, pack=backwards(plant_flag), ready_b=throw_ready, strike_b=throw, slide_down=slide_down),
        'bayonet': ALL | dict(fire=lambda c: shot(c, .95, 1.15, 14, 17, 5, 20, 1.15, .6, .08, .55), load=new_magazine, helmet=helmet, unpack=plant_flag, raise_flag=raise_flag, pack=backwards(plant_flag), slide_down=slide_down),
        'commando': ALL | dict(fire=lambda c: shot(c, .9, 1.25, 24, 19, 9, 27, .85, .5, .12, .55), load=new_magazine, unpack=lay_charge, ready_b=stab_ready, strike_b=stab, climb=climb, slide_down=slide_down),
        'long': ALL | dict(fire=bolt, helmet=helmet), 'hip': ALL | dict(fire=lambda c: shot(c, .95, 1.3, 18, 17, 8, 22, .85, .45, .2, .55, .25), unpack=plant_flag, raise_flag=raise_flag, pack=backwards(plant_flag)),
        'stinger': ALL | dict(fire=lambda c: launcher(c, 2., True, .8, .55, .09, -16), load=new_rocket, reload=quick_rocket, shift_weight=shift_weight), 'pistol': ALL | dict(fire=lambda c: shot(c, .7, .9, 38, 10, 14, 10, .4, .18, .05, .42), reload=quick_clip), 'bare': but(ALL, 'aim') | dict(give_up=give_up), 'thrower': but(ALL, 'aim') | dict(ready=throw_ready, strike=throw), 'bomber': but(ALL, 'aim') | dict(ready=prime),
        'worker': ALL | dict(aim=sweep, hammer=hammer, carry=lambda c: walk('box'), hold=lambda c: stand('box')), 'case': but(ALL, 'aim') | dict(unpack=open_case, busy=hack, pack=backwards(open_case)),
        'burning': dict(stand=burning, **{k: ALL[k] for k in ('die_back', 'die_front', 'die_spin')}), 'gas': dict(stand=die_poison)}
LIKE = {'stinger': 'rpg', 'thrower': 'bare', 'worker': 'bare', 'burning': 'bare', 'gas': 'bare'}          # they carry it in the same way
for c_ in ('rpg', 'stinger', 'rifle', 'bayonet', 'commando', 'long', 'hip'): SETS[c_] |= {'raise': into_aim, 'take_aim': lambda c: into_aim(c, .45, ran=True), 'lower': lambda c: into_aim(c, .8, back_=True)}
MOVES = {f'{c}/{n}': (lambda f=f, c=c: f(LIKE.get(c, c))) for c, fs in SETS.items() for n, f in fs.items()}
