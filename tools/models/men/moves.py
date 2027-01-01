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
def gait(m, stride, on, land, heel, swing, bob, hips, back, high, wide=.75, toe_out=8, first=0.):
    """One round of two steps over the way `stride`. on: the part of it in which a foot stands. land: how far ahead of the hips it comes down.
    heel: keys of the foot's roll while it stands. swing: the ankle on its way ahead: (part of the way, x, height over the ground, pitch). bob: how much he goes up and down."""
    T = m.seconds; f = (m.t / T + first) % 1; v = stride / T; up = SKELETON.place['foot_l'][2]; m.about['way'] = stride
    for k, e in SIDES.items():
        p = (f + (0 if e > 0 else .5)) % 1; x = land - stride * p; r = curve([(a * on, b) for a, b in heel], p)[:, 0]; P, R, toe = foot_on_ground(k, np.stack([x, 0 * x + wide * e, 0 * x], -1), toe_out * e, r)
        q = lambda a: foot_on_ground(k, (land - stride * a, wide * e, 0), toe_out * e, curve([(a_ * on, b) for a_, b in heel], np.array([a]))[:, 0]); d = .004; off, was, on_, then = q(on), q(on - d), q(0), q(d)
        ks = [on] + [on + (1 - on) * a for a, *_ in swing] + [1]; pace = lambda A, B, i: (B[i] - A[i])[0] / d
        pts = [off[0][0]] + [V(x_, (wide - .12 * np.sin(np.pi * a)) * e, z_ + up) for a, x_, z_, _ in swing] + [on_[0][0]]; S = spline(ks, pts, np.maximum(p, on), pace(was, off, 0), pace(on_, then, 0)); pitch = spline(ks, [off[1][0, 1]] + [b for *_, b in swing] + [on_[1][0, 1]], np.maximum(p, on), pace(was, off, 1)[1], pace(on_, then, 1)[1])[:, 0]
        s_ = p >= on; m.ch[f'foot_{k}.place'] = np.where(s_[:, None], S, P); R = R.copy(); R[:, 1] = np.where(s_, pitch, R[:, 1]); m.ch[f'foot_{k}.turn'] = R; m.ch[f'foot_{k}.toe'] = np.where(s_, off[2][0] * (1 - soft((p - on) / (1 - on) / .35)), toe)
    w = 2 * np.pi * f; mid = on / 2; c2 = np.cos(2 * (w - 2 * np.pi * mid)); c1 = np.cos(w - 2 * np.pi * mid); side = np.cos(w)
    m.set('hips.place', np.stack([.08 * np.sin(2 * (w - 2 * np.pi * mid)), hips.get('sway', .1) * c1, high - bob * c2], -1)); m.set('hips.turn', np.stack([-hips['yaw'] * side, hips['pitch'] + 1.5 * c2, hips['roll'] * c1], -1))
    m.set('back.turn', np.stack([back['yaw'] * np.cos(w - .25) , back['pitch'] + 2 * np.cos(2 * (w - 2 * np.pi * mid) - .9), -back['roll'] * np.cos(w - 2 * np.pi * mid - .2)], -1)); m.set('look.turn', np.stack([0 * w, 3 + 1.2 * np.cos(2 * (w - 2 * np.pi * mid) - 1.2), 0 * w], -1)); m.about['steps'] = [((1 - first) % 1) * T, ((.5 - first) % 1) * T]
    return w, c1, c2
def running(seconds=.7333, stride=16., lean=9., **k):
    m = Move(seconds, True); k = dict(on=.36, land=2.3, heel=[(0, -14), (.16, 0), (.45, 2), (1, 52)], swing=[(.2, -3.75, 2.5, 78), (.45, -1.5, 2.75, 66), (.68, 1.35, 2.05, 12), (.88, 2.75, .85, -12)], bob=.27, hips=dict(yaw=9, pitch=lean * .6, roll=4, sway=.12), back=dict(yaw=16, pitch=lean * .8, roll=5), high=7.0) | k
    return m, gait(m, stride, **k)
def walking(seconds=1.1, stride=11.5, lean=3., **k):
    m = Move(seconds, True); k = dict(on=.61, land=2.95, heel=[(0, -20), (.13, 0), (.55, 1), (.8, 16), (1, 44)], swing=[(.25, -2.2, 1.15, 52), (.5, .1, .75, 12), (.8, 2.75, .6, -16)], bob=-.14, hips=dict(yaw=7, pitch=lean * .5, roll=3.5, sway=.2), back=dict(yaw=11, pitch=lean * .6, roll=3), high=7.33) | k
    return m, gait(m, stride, **k)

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
def let_go(m, at, slide=.9, spin=40., heavy=.12, fall=0.):
    """The weapon slips out of his hands at the time `at`, falls as things fall and lies there."""
    roll, high = CARRY[m.about['carry']]['rest']; m.solve(); i = int(round(at * RATE)); P, R = m.W['weapon']; p0, R0 = P[i], R[i]; v = (P[i] - P[max(i - 2, 0)]) * RATE / min(max(i, 1), 2) * slide + V(0, 0, fall); s = np.maximum(m.t - at, 0)
    end = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(p0[2] - high, .01))) / G; air = np.minimum(s, end); on = s - air; z = p0[2] + v[2] * air - G * air ** 2 / 2; b = G * .28 * end * heavy * 2; z = np.maximum(z, high) + np.maximum(b * on - G * on ** 2 / 2, 0)
    way = air + .22 * (1 - np.exp(-on / .22)); yaw = np.degrees(np.arctan2(R0[1, 0], R0[0, 0])); flat = turn(yaw + spin * way, 0, np.full(m.n, float(roll))); tip = 9 * np.exp(-on / .12) * np.sin(on * 22) * (on > 0)
    Q = part_way(np.repeat(R0[None], m.n, 0), flat, soft(s / max(end, .05)) ) @ turn(0, tip, 0); A = Hold('ground', np.stack([p0[0] + v[0] * way, p0[1] + v[1] * way, z], -1), Q[:, :, 0], Q[:, :, 2]); first, then = m.holds['weapon']; m.hold('weapon', first, *then, (at - .5 / RATE, at + .5 / RATE, A)); m.about['gone'] = at; return m.settle()
def held_still(m, **extra):
    c = CARRY[m.about['carry']]; m.hold('weapon', c['weapon']).hold('hand_l', c['left'], *extra.get('left', ())).hold('hand_r', c['right'], *extra.get('right', ())); return m

def die_back(carry, seconds=2.3):
    """Shot from ahead: the chest is thrown back, one foot tries to catch him, the knees give way, he sits down hard and lies on his back."""
    m = begin(seconds, carry); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.07, (-.2, -.05, 7.5)), (.3, (-1.1, -.1, 6.75)), (.5, (-2.0, -.1, 5.0)), (.78, (-3.1, -.05, 1.35)), (.88, (-3.3, -.05, 1.5)), (1.02, (-3.45, -.05, 1.3)), (1.2, (-3.5, -.05, 1.25)))
    k('hips.turn', (0, None), (.08, (-14, -4, -3)), (.3, (-16, -2, -3)), (.5, (-10, -12, -4)), (.78, (-6, -42, -3)), (1.02, (-5, -75, -4)), (1.15, (-5, -71, -5)), (1.32, (-5, -74, -6)))
    k('back.turn', (0, None), (.08, (-16, -14, 5)), (.28, (-10, -8, 6)), (.5, (-4, 14, 4)), (.78, (2, 24, 0)), (1.0, (2, 3, 0)), (1.12, (0, -4, 2)), (1.35, (0, -2, 2)))
    k('look.own', (0, 1), (.06, 1), (.2, 0)); k('neck.turn', (0, (0, 0, 0)), (.07, (4, 16, 0)), (.2, (-6, -20, 4)), (.5, (-4, 10, 4)), (.85, (0, 34, 0)), (1.02, (4, 16, 0)), (1.18, (10, -26, 0)), (1.28, (16, -18, 4)), (1.5, (26, -22, 8)))
    m.feet(((lx, ly, la), (.5, .85, 1.35, 1.25, 24, .25)), ((rx, ry, ra), (.1, .36, -2.0, -1.5, -34, .5)), dict(l=[(0, 0), (.3, -6), (.6, -24), (.85, -16)], r=[(0, 0), (.42, 0), (.7, 20), (1.0, 6)]))
    k('foot_l.limp', (0, 0), (.6, 0), (.95, .55), (1.3, .8)); k('foot_r.limp', (0, 0), (.9, 0), (1.3, .3), (1.7, .75)); k('knee_l.out', (0, None), (.9, 6), (1.5, 24)); k('knee_r.out', (0, None), (.6, 12), (1.0, 20), (1.6, 62))
    held_still(m, left=((.07, .26, L(2.6, 2.4, 1.0)), (.3, .6, L(3.0, 2.6, 2.0)), (.68, 1.06, L(1.1, 3.6, 3.1)), (.95, 1.2, g(-8.3, 4.6, .6))), right=((.1, .32, L(2.2, -3.2, .8)), (.34, .66, L(2.9, -2.4, 1.3)), (.74, 1.12, L(.6, -4.2, -.6)), (1.0, 1.24, g(-5.2, -4.4, .6))))
    for h in 'lr': k(f'fist_{h}', (0, None), (.1, None), (.3, .25), (.8, .5), (1.3, .35)); k(f'index_{h}', (0, None), (.1, None), (.3, .2), (1.3, .25))
    return let_go(m, .13)

def die_front(carry, seconds=2.6):
    """Shot in the body: he folds over it, drops to his knees, stays there for a breath and falls on his face."""
    m = begin(seconds, carry); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.1, (-.45, 0, 7.35)), (.3, (.1, .05, 6.7)), (.6, (3.0, .1, 4.2)), (.68, (3.1, .1, 4.32)), (.84, (3.1, .1, 4.1)), (1.05, (3.5, .15, 3.95)), (1.4, (6.0, .2, 1.45)), (1.5, (6.15, .2, 1.65)), (1.66, (6.2, .2, 1.4)))
    k('hips.turn', (0, None), (.1, (4, 10, 0)), (.35, (6, 4, 0)), (.6, (6, -6, 2)), (.75, (6, 2, 2)), (1.05, (8, 20, 4)), (1.4, (10, 82, 6)), (1.52, (10, 78, 8)), (1.72, (10, 82, 9)))
    k('back.turn', (0, None), (.1, (-4, 26, 2)), (.35, (-4, 32, 4)), (.64, (-2, 24, 2)), (.76, (0, 36, 2)), (1.05, (4, 30, 6)), (1.34, (6, 10, 4)), (1.46, (4, -6, 2)), (1.7, (4, 0, 4)))
    k('look.own', (0, 1), (.05, 1), (.25, 0)); k('neck.turn', (0, (0, 0, 0)), (.1, (0, 14, 0)), (.35, (0, 20, 6)), (.66, (0, 12, 4)), (.78, (0, 34, 6)), (1.05, (6, 30, 8)), (1.4, (20, -14, 0)), (1.5, (34, 2, 0)), (1.75, (44, -4, 0)))
    m.feet(((lx, ly, la), (.3, .6, -.1, 1.05, 12, .05), (1.1, 1.42, -.6, 1.2, 16, .02)), ((rx, ry, ra), (.28, .6, -.35, -1.05, -16, .05), (1.12, 1.45, -.75, -1.15, -20, .02)), dict(l=[(0, 0), (.2, 4), (.55, 62), (1.1, 70), (1.5, 80)], r=[(0, 0), (.2, 4), (.55, 62), (1.1, 70), (1.5, 80)]))
    k('foot_l.limp', (0, 0), (1.15, 0), (1.6, .9)); k('foot_r.limp', (0, 0), (1.15, 0), (1.6, .9)); k('knee_l.out', (0, None), (.6, 10), (1.6, 22)); k('knee_r.out', (0, None), (.6, 8), (1.6, 12))
    held_still(m, left=((.08, .3, L(1.75, -.3, -.9)), (.62, .8, L(1.8, -.2, -1.2)), (1.0, 1.36, L(2.6, 2.6, .2)), (1.24, 1.46, g(9.0, 4.3, 1.0))), right=((.34, .6, L(2.4, -2.4, -1.9)), (.62, .84, L(2.7, -2.5, -2.2)), (1.02, 1.4, L(1.8, -3.0, 2.6)), (1.28, 1.5, g(13.0, -3.4, 1.0))))
    for h in 'lr': k(f'fist_{h}', (0, None), (.1, None), (.35, .55), (1.0, .4), (1.5, .3)); k(f'index_{h}', (0, None), (.3, .5), (1.5, .3))
    return let_go(m, .36, .5)

def die_spin(carry, seconds=2.4):
    """Shot in the shoulder: it tears him round to the right, his legs cross and he falls on his side."""
    m = begin(seconds, carry); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.1, (-.35, -.2, 7.45)), (.4, (-1.1, -.35, 6.9)), (.65, (-2.3, -.1, 5.5)), (.98, (-4.3, .5, 1.75)), (1.1, (-4.5, .55, 1.95)), (1.28, (-4.6, .6, 1.6)))
    k('hips.turn', (0, None), (.1, (-22, -4, 4)), (.4, (-62, -2, 8)), (.65, (-88, 4, 24)), (.98, (-100, 8, 76)), (1.12, (-101, 8, 71)), (1.35, (-103, 8, 77)))
    k('back.turn', (0, None), (.08, (-26, -8, 8)), (.35, (-18, 8, 10)), (.65, (-6, 20, 6)), (.95, (4, 22, -8)), (1.12, (4, 16, 10)), (1.4, (4, 18, 6)))
    k('look.own', (0, 1), (.05, 1), (.25, 0)); k('neck.turn', (0, (0, 0, 0)), (.08, (18, 0, -6)), (.35, (22, -6, -8)), (.7, (0, 14, -4)), (1.0, (0, 10, -16)), (1.15, (0, 16, 14)), (1.45, (0, 20, 8)))
    m.feet(((lx, ly, la), (.14, .44, .5, .1, -52, .45), (.74, 1.02, .9, -1.1, -84, .3)), ((rx, ry, ra), (.34, .66, -1.5, .1, -92, .4), (.8, 1.15, .6, .1, -100, .1)), dict(l=[(0, 0), (.6, 6), (1.0, 20)], r=[(0, 0), (.3, 24), (.7, 10), (1.0, 16)]))
    k('foot_l.limp', (0, 0), (.8, 0), (1.15, .9)); k('foot_r.limp', (0, 0), (.7, 0), (1.1, .9));
    held_still(m, left=((.1, .36, L(2.6, 2.6, .8)), (.4, .8, L(2.4, 2.6, 1.6)), (.8, 1.14, L(2.9, .4, .6))), right=((.08, .3, L(.4, -4.0, .6)), (.34, .7, L(1.6, -3.4, 1.2)), (.7, 1.06, L(2.7, -2.6, 2.3))))
    for h in 'lr': k(f'fist_{h}', (0, None), (.1, None), (.35, .25), (1.0, .4), (1.5, .35)); k(f'index_{h}', (0, None), (.3, .2), (1.5, .3))
    return let_go(m, .12, 1., 70)

AIRBORNE = {'look.own': 0, 'foot_l.limp': 1, 'foot_r.limp': 1, 'fist_l': .3, 'fist_r': .3, 'index_l': .25, 'index_r': .25}
def tumbling(t, pace, at, turned=0.):
    """The weapon flies beside him and turns over."""
    a = 360 * pace * t + turned; R = turn(-35 + 12 * np.sin(2 * np.pi * pace * t), a, 20); return Hold('ground', V(*at) + np.stack([.3 * np.sin(2 * np.pi * pace * t), 0 * t, .4 * np.cos(2 * np.pi * pace * t)], -1), R[:, :, 0], R[:, :, 2])
FLIGHT = V(0, 0, 5.4); BESIDE = V(1.5, -4.4, 5.9)
def flail_pose(m, p):
    """In the air, face down, arms and legs grasping for a hold. p: how many rounds."""
    w = 2 * np.pi * p; S = np.sin; C = np.cos; m.set('hips.place', FLIGHT + np.stack([0 * w, 0 * w, .25 * S(w)], -1)); m.set('hips.turn', np.stack([6 * S(w), 78 + 9 * C(w), 9 * S(w + .7)], -1)); m.set('back.turn', np.stack([-12 * S(w + .3), -13 + 10 * C(w + .4), 6 * S(w)], -1)); m.set('neck.turn', np.stack([10 * S(w + 1), -18 + 8 * C(w + .6), 0 * w], -1))
    at = lambda k, e, q: FLIGHT + np.stack([-5.6 + .9 * C(q), .95 * e + .55 * e * S(q + .5), .7 + 1.9 * S(q)], -1); m.set('foot_l.place', at('l', 1, w)); m.set('foot_r.place', at('r', -1, w + 2.7)); m.set('foot_l.turn', (0, 60, 0)); m.set('foot_r.turn', (0, 60, 0))
    hand = lambda e, q: Loose('chest', np.stack([1.1 + 2.0 * S(q), e * (3.7 + .7 * C(q + .8)), 2.2 + 1.6 * C(q)], -1)); return hand(1, w + .5), hand(-1, w + 3.4)
def flail(carry, seconds=.9333):
    m = begin(seconds, carry, True, AIRBORNE); p = m.t / m.seconds; l, r = flail_pose(m, p); return m.hold('hand_l', l).hold('hand_r', r).hold('weapon', tumbling(p, 1, BESIDE))
def blown_up(carry, seconds=.3):
    """The blast lifts him off his feet: into the first picture of `flail`."""
    f = flail(carry); m = begin(seconds, carry, False, {'look.own': 1}); c = CARRY[carry]; m.feet((c['feet'][0],), (c['feet'][1],)); w = softer(m.t / m.seconds); fast = np.sin(np.clip(m.t / m.seconds, 0, 1) * np.pi / 2)
    for n in ('hips.place', 'hips.turn', 'back.turn', 'neck.turn', 'look.own', 'foot_l.place', 'foot_r.place', 'foot_l.turn', 'foot_r.turn', 'foot_l.limp', 'foot_r.limp', 'foot_l.toe', 'foot_r.toe', 'fist_l', 'fist_r', 'index_l', 'index_r'): a, b = m.of(n), f.of(n)[0]; q = fast if n.startswith('hips') or 'limp' in n else w; m.ch[n] = a + (b - a) * (q[:, None] if a.ndim > 1 else q)
    l, r, t = f.holds['hand_l'][0], f.holds['hand_r'][0], f.holds['weapon'][0]; first = lambda h, K=Loose: K(h.space, h.at[0], *((h.x[0], h.z[0]) if K is Hold else ())); held_still(m, left=((.02, seconds, first(l)),), right=((.02, seconds, first(r)),)); m.hold('weapon', c['weapon'], (.03, seconds, first(t, Hold))); return m
def crash(carry, seconds=1.5):
    """He comes down out of `flail`: chest first, thrown up once more, over on his side, and lies."""
    m = begin(seconds, carry, False, AIRBORNE); f = flail(carry); k = m.key; L = lambda *a: Loose('chest', a); at0 = lambda n: f.of(n)[0]
    k('hips.place', (0, at0('hips.place')), (.1, (.2, 0, 1.5)), (.23, (.9, -.1, 2.9)), (.4, (1.5, -.2, 1.35)), (.5, (1.75, -.25, 1.75)), (.64, (1.9, -.3, 1.4)), (1.0, (2.0, -.3, 1.35)))
    k('hips.turn', (0, at0('hips.turn')), (.1, (4, 92, 6)), (.24, (14, 96, 24)), (.42, (24, 88, 44)), (.64, (28, 86, 60)), (1.0, (29, 86, 64)))
    k('back.turn', (0, at0('back.turn')), (.1, (0, -24, 4)), (.24, (-10, 4, 8)), (.42, (-12, -4, 4)), (.66, (-16, 12, 4)), (1.0, (-16, 14, 4))); k('neck.turn', (0, at0('neck.turn')), (.1, (0, -34, 0)), (.24, (0, 10, 0)), (.42, (10, -10, 0)), (.66, (14, 10, 6)), (1., (14, 14, 6)))
    k('foot_l.place', (0, at0('foot_l.place')), (.13, (-5.4, 1.4, 1.1)), (.26, (-4.2, 1.5, 3.4)), (.44, (-3.9, 1.7, .9)), (.7, (-3.6, 2.2, .75)), (1., (-3.5, 2.3, .75))); k('foot_r.place', (0, at0('foot_r.place')), (.13, (-5.2, -1.1, 1.6)), (.3, (-3.4, -1.0, 2.8)), (.5, (-2.4, -.9, 1.7)), (.72, (-1.7, -1.1, .75)), (1., (-1.6, -1.1, .75)))
    k('foot_l.turn', (0, (0, 60, 0))); k('foot_r.turn', (0, (0, 60, 0))); a = lambda h: f.holds[h][0].at[0]
    m.hold('hand_l', Loose('chest', a('hand_l')), (.02, .14, L(1.6, 3.9, 1.2)), (.14, .34, L(1.0, 4.0, 2.2)), (.36, .6, L(2.3, 2.6, 2.6)), (.6, .9, L(2.0, 2.2, 3.0))).hold('hand_r', Loose('chest', a('hand_r')), (.02, .14, L(1.3, -3.9, 1.6)), (.14, .36, L(2.1, -3.2, 2.0)), (.4, .66, L(2.6, -2.2, .2)), (.66, 1., L(2.5, -2.4, -.4)))
    w = f.holds['weapon'][0]; m.hold('weapon', Hold('ground', w.at[0], w.x[0], w.z[0])); return let_go(m, 0, 0, 60, fall=-18)

# ---------------------------------------------------------------- out of the air
SLUNG = Hold('chest', (2.6, -1.55, -4.85), (1, .12, -.08), (.08, -.05, 1)); STRAP = Hold('weapon', (-2.48, -.95, 1.95), (0, 0, -1), (1, 0, 0)); FALL = Hold('chest', (3.4, -2.2, -2.3), (.45, .85, -.2), (-.55, .45, .7)); HANGING = V(-.1, 0, 6.5)
def free_fall(carry, seconds=1.2):
    m = begin(seconds, carry, True, AIRBORNE); p = m.t / m.seconds; w = 2 * np.pi * p; S, C = np.sin, np.cos; m.set('hips.place', V(0, 0, 7.0) + np.stack([0 * w, .1 * S(w), .15 * S(w + 1)], -1)).set('hips.turn', np.stack([3 * S(w), 74 + 3 * C(w), 5 * S(w + .6)], -1)).set('back.turn', np.stack([-4 * S(w), -20 + 3 * C(w + .8), 3 * S(w)], -1)).set('neck.turn', np.stack([6 * S(w + .5), -32 + 2 * C(w), 0 * w], -1))
    at = lambda e, q: np.stack([-4.2 + .2 * C(q), 1.7 * e + .2 * S(q), 8.9 + .45 * S(q)], -1); m.set('foot_l.place', at(1, w * 2)).set('foot_r.place', at(-1, w * 2 + 1.9)); m.hold('hand_l', Loose('chest', np.stack([.5 + .3 * S(2 * w), 4.0 + 0 * w, 2.9 + .35 * C(2 * w)], -1)))
    c = CARRY[carry]; return m.hold('weapon', moved(c.get('fall', FALL), np.stack([.1 * S(w), 0 * w, .15 * C(w)], -1), turn(3 * S(w), 0, 4 * C(w)))).hold('hand_r', c.get('strap', STRAP))
RISER = Loose('chest', (.55, 1.5, 5.3))
def hang_pose(m, p):
    w = 2 * np.pi * p; S, C = np.sin, np.cos; m.set('hips.place', HANGING + np.stack([.22 * S(w), .16 * S(w + 1.1), 0 * w], -1)).set('hips.turn', np.stack([5 * S(w + .4), -7 - 3.5 * S(w), 3 * S(w + 1.1)], -1)).set('back.turn', np.stack([0 * w, 5 + 1 * S(w - .7), 0 * w], -1)).set('look.turn', np.stack([14 * S(w + .2), 20 + 4 * C(w), 0 * w], -1)).set('look.own', .8)
    at = lambda e, a, q: np.stack([.75 + a + .45 * S(q), .85 * e + .1 * C(q), -.05 + .3 * a + .12 * C(q)], -1); m.set('foot_l.place', at(1, .35, w - .7)).set('foot_r.place', at(-1, -.45, w - 1.1)).set('foot_l.limp', .9).set('foot_r.limp', .9)
def hang(carry, seconds=2.1333):
    """Below the parachute: he swings a little, his left hand on the riser, and looks where he will come down."""
    m = begin(seconds, carry, True, {**AIRBORNE, 'fist_l': .9, 'fist_r': .9}, air=True); hang_pose(m, m.t / m.seconds); c = CARRY[carry]; return m.hold('weapon', c.get('slung', SLUNG)).hold('hand_l', RISER).hold('hand_r', c.get('strap', STRAP))
def chute_opens(carry, seconds=1.5):
    """Out of `free_fall` into `hang`: the straps tear him upright, his legs swing through."""
    a, b = free_fall(carry), hang(carry); m = begin(seconds, carry, False, {**AIRBORNE, 'fist_r': .9}, air=True); t = m.t; w = softer((t - .12) / .42); hang_pose(m, t / b.seconds - seconds / b.seconds)
    for n in ('hips.place', 'hips.turn', 'back.turn', 'neck.turn', 'look.turn', 'look.own', 'foot_l.place', 'foot_r.place', 'foot_l.turn', 'foot_r.turn', 'foot_l.limp', 'foot_r.limp', 'fist_l', 'index_l'): x, y = a.of(n)[0], (m.of(n) if n in m.ch else b.of(n)[0]); q = w if n != 'fist_l' else soft((t - .5) / .3); m.ch[n] = x + (y - x) * (q[:, None] if np.ndim(x) else q)
    sw = knock(t, .3, .95, .28) * (t > .3); m.add('hips.turn', np.stack([0 * t, -17 * sw, 4 * sw], -1)).add('foot_l.place', np.stack([2.6 * sw, 0 * t, .75 * sw], -1)).add('foot_r.place', np.stack([2.0 * sw, 0 * t, .5 * sw], -1)).add('hips.place', np.stack([.35 * sw, 0 * t, .5 * knock(t, .22, 1.8, .4)], -1)); fw, fl = a.holds['weapon'][0], a.holds['hand_l'][0]
    c = CARRY[carry]; return m.hold('weapon', Hold('chest', fw.at[0], fw.x[0], fw.z[0]), (.15, .7, c.get('slung', SLUNG))).hold('hand_l', Loose('chest', fl.at[0]), (.35, .75, RISER)).hold('hand_r', c.get('strap', STRAP))
def touch_down(carry, seconds=2.):
    """Feet together, knees that take the blow, up again and the weapon where it belongs."""
    b = hang(carry); m = begin(seconds, carry); k = m.key; (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']; c = CARRY[carry]; h0 = lambda n: b.of(n)[0]
    k('hips.place', (0, h0('hips.place')), (.1, (-.1, 0, 7.1)), (.34, (-.35, 0, 4.9)), (.5, (-.3, 0, 4.7)), (.95, (-.1, -.05, 6.5)), (1.35, None), (seconds, None)); k('hips.turn', (0, h0('hips.turn')), (.1, (-2, 0, 0)), (.34, (-4, 26, 2)), (.5, (-5, 28, 2)), (.95, (-8, 12, 1)), (1.4, None)); k('back.turn', (0, h0('back.turn')), (.12, (0, 6, 0)), (.38, (0, 26, 3)), (.52, (0, 28, 3)), (1.0, (2, 9, 0)), (1.45, None)); k('look.turn', (0, h0('look.turn')), (.35, (0, 24, 0)), (.6, (0, 14, 0)), (.95, (22, 4, 0)), (1.4, (12, 2, 0)), (seconds, None)); k('look.own', (0, .8), (.5, 1))
    m.feet(((.35, .7, 6), (.72, 1.0, lx, ly, la)), ((-.05, -.7, -6), (.95, 1.25, rx, ry, ra)), dict(l=[(0, 12), (.12, 0), (.36, 14), (.6, 10), (.9, 0)], r=[(0, 12), (.12, 0), (.36, 20), (.6, 16), (.95, 0)])); q = soft(1 - m.t / .1)[:, None]
    for f in ('foot_l', 'foot_r'): m.ch[f + '.place'] += (b.of(f + '.place')[0] - m.ch[f + '.place'][0]) * q; m.ch[f + '.limp'] = .9 * q[:, 0]
    low = soft(m.t / .3) * soft((.95 - m.t) / .5); return m.hold('weapon', moved(c.get('slung', SLUNG), turn_=turn(0, -30 * low, 0)), (.75, 1.5, c['weapon'], (.5, 0, .2))).hold('hand_l', RISER, (.1, .42, Loose('chest', (2.7, 2.6, -.6))), (.9, 1.55, c['left'])).hold('hand_r', c.get('strap', STRAP), (.7, 1.15, c['right'])).key('fist_l', (0, .9), (.2, .25), (1.2, .3), (1.55, None))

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
    aim={'hips.place': (-.05, -.05, 7.3), 'hips.turn': (-34, 4, 0), 'back.turn': (4, 7, 2), 'look.turn': (0, 9, 14), 'elbow_r': (-.3, -.9, -.45), 'elbow_l': (.1, .35, -.95), 'knee_r.out': 8}, aim_feet=((1.2, .8, -6), (-1.3, -.95, -48)), eye=(-1.55, 0, 1.2), aim_left=Hold('weapon', (2.3, .04, .28), (.5, -.8, .4), (.8, .6, .1)), strap=RIFLE_HANDS['right'], slung=Hold('chest', (.95, -2.5, -2.85), (.72, .2, -.66), (.66, .1, .72)), fall=Hold('chest', (3.0, -2.6, -.3), (.55, .7, -.45), (-.4, .2, .9)),
    run=Hold('chest', (1.75, -1.0, -.5), (.5, .78, .38), (-.3, -.1, .95)))
def bounced(h, w, much=1.): return moved(h, much * np.stack([0 * w, .05 * np.cos(w - .6), .13 * np.cos(2 * w - 2.0)], -1), turn(2 * much * np.cos(w), 1.6 * much * np.cos(2 * w - 1.6), 0))
def hands_on(m, c, aims=False): return m.hold('hand_l', c.get('aim_left', c['left']) if aims else c['left']).hold('hand_r', c['right'])
def stand(carry, seconds=5.): return held_still(waiting(carry, seconds))
def aim(carry, seconds=4., loop=True):
    c = CARRY[carry]; m = Move(seconds, loop, c['aim'], c['lie'], carry=carry).feet((c['aim_feet'][0],), (c['aim_feet'][1],)); breathe(m, .5, sway=.45); return hands_on(m.hold('weapon', c['sight']), c, True)
def going(f, carry, way, **k):
    m, (w, c1, c2) = f(**k); c = CARRY[carry]; m.about['carry'] = carry; m.lie.update({a: V(*b) for a, b in c['lie'].items()}); return hands_on(m.hold('weapon', bounced(c[way], w, 1. if way == 'run' else .5)), c)
def run(carry, **k): return going(running, carry, 'run', **k)
def walk(carry, **k): return going(walking, carry, 'walk', **k)
def shots(carry, seconds=1., at=(0., .1, .2), push=1., mouth=2.2):
    """One or some shots, the first in the first picture: the weapon jumps back into the shoulder and its mouth up, and he holds it down again."""
    m = aim(carry, seconds, False); t = m.t; k = push * sum(knock(t, a - .012, 4.2, .55) for a in at); late = push * sum(knock(t, a + .01, 2.2, .7) for a in at)
    m.add('back.turn', np.stack([-1.6 * late, -2.2 * late, .3 * late], -1)).add('hips.place', np.stack([-.07 * late, 0 * t, -.03 * late], -1)).add('shoulder_r', np.stack([1.5 * k, -5 * k], -1)).add('look.turn', np.stack([0 * t, -1.4 * late, .6 * k], -1)); return m.hold('weapon', moved(CARRY[carry]['sight'], np.stack([-.2 * k, 0 * t, .03 * k], -1), turn(-.5 * k, -mouth * k, 0)))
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

ALL = dict(stand=stand, walk=walk, run=run, aim=aim, look_about=look_about, hurt=hurt, die_back=die_back, die_front=die_front, die_spin=die_spin, blown_up=blown_up, flail=flail, crash=crash, free_fall=free_fall, chute_opens=chute_opens, hang=hang, touch_down=touch_down)
SETS = {'tube': ALL | dict(walk=lambda c: tube_walk(), run=lambda c: tube_run(), stand=lambda c: tube_stand(), aim=lambda c: tube_aim(), fire=lambda c: tube_fire(), load=lambda c: tube_load(), shift_weight=shift_weight, helmet=helmet),
        'rifle': ALL | dict(fire=lambda c: shots(c, .3, (0,)), burst=shots, load=new_magazine, helmet=helmet)}
MOVES = {f'{c}/{n}': (lambda f=f, c=c: f(c)) for c, fs in SETS.items() for n, f in fs.items()}
