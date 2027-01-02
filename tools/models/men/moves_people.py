# moves_people.py: what the people of the maps do who carry something: a yoke with two buckets of water, a hoe, a basket of seed. moves.py brings these movements in among the others (SETS) and has what all men have in common.
# They work with it where they stand, or carry it, take it with them when they go, and lose it when they die. Each thing is on a bone of its own, which lies in the middle of it: x ahead of him, or along the handle to the blade, z up.
#   yoke    weapon: the pole, along y. pack, bag: the left and the right bucket. other, load: what has run out before the mouth of each, x away from it, 0 where its rim lies on the ground; its size is 0 until then and grows
#   hoe     weapon: 0 in the right hand, the blade at HOE_LONG, and it points to -z
#   sower, basket   weapon: the basket, 0 in its middle, at his right hip and at his left one. load: the two ends of its strap, as long as he has it where the basket is. other: the seed that has run out, as with the yoke
# Who lives on a map has no parachute and does not cheer. What is not here he does as `stand` (rust/draw/src/men_play.rs).
from moves import *

def put(m, **things):
    """Lays things where they are in each picture: name = (places, turns), or (places, turns, sizes)."""
    for b, (P, R, *_) in things.items(): m.holds[b] = (Hold('ground', P, R[:, :, 0], R[:, :, 2]), ())
    for b in ('weapon', 'other', 'load'): m.set(b + '.size', things[b][2] if len(things.get(b, ())) > 2 else float(b in things))
    m.solve()
    if 'bag' in things: m.W['bag'] = things['bag'][:2]; m.place_bones()          # solve() leaves it on the hips
    return m
def heading(R): return np.degrees(np.unwrap(np.arctan2(R[:, 1, 0], R[:, 0, 0])))
def falls(t, at, P, R, corners, end, throw, tips=(0, 1.3), slide=.2, springs=.25, keeps=.4, to=None):
    """A thing that nobody holds any more from the second `at` on: it goes on with a part of its pace (`keeps`) and `throw`, falls as things fall, and tips over until it lies as `end` says. None of its `corners` goes into the ground. tips: from when until when it tips, against the time that it falls. to: where it comes to lie, in place of the way that `throw` gives it."""
    i = int(round(at * RATE)); s = np.maximum(t - t[i], 0); v = (P[i] - P[max(i - 2, 0)]) * RATE / min(max(i, 1), 2) * keeps + V(*throw); low = lambda Q: -(Q[:, 2, :] @ np.asarray(corners, float).T).min(1) + .03; end = np.broadcast_to(end, (len(t), 3, 3))
    T = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(P[i, 2] - low(end[:1])[0], .01))) / G; on = np.maximum(s - T, 0); v[:2] = v[:2] if to is None else (V(*to) - P[i, :2]) / (T + slide); way = np.minimum(s, T) + slide * (1 - np.exp(-on / slide)); Q = part_way(np.repeat(R[i:i + 1], len(t), 0), end, soft((s / T - tips[0]) / (tips[1] - tips[0])))
    z = np.maximum(np.where(s < T, P[i, 2] + v[2] * s - G * s ** 2 / 2, 0), low(Q)) + np.maximum(springs * G * T * .5 * on - G * on ** 2 / 2, 0); on_ = (np.arange(len(t)) > i)[:, None]
    return np.where(on_, np.c_[P[i, :2] + v[:2] * way[:, None], z], P), np.where(on_[..., None], Q, R)
HAT = [(1.95 * np.cos(a), 1.95 * np.sin(a), 1.02 + .24 * np.cos(a)) for a in np.radians(np.arange(0, 360, 20))]          # the rim of a straw hat, from the bone of his head
def hat_up(make):
    """Who falls with a wide hat lies with his chin on his chest, or his face turned up, so far that its rim lies on the ground and not in it."""
    def made(c):
        m = make(c)
        for _ in range(5):
            m.solve(); p, R = m.W['head']; low = (p[:, 2:] + R[:, 2] @ np.asarray(HAT).T).min(1); need = np.maximum(.04 - low, 0)
            if need.max() < .05: break
            m.add('neck.turn', np.where(R[:, 2, 0] > 0, 1, -1) * 20 * smooth(need, .06), 1)
        return m
    return made
def over_to(A, B, w): return (A[0] + (B[0] - A[0]) * w[:, None], part_way(A[1], B[1], w), *A[2:])
def whirls(m, at, pace=1., turned=0.):
    """It flies beside him and turns over, as `tumbling`."""
    return tumbling(m.t / m.seconds, pace, at, turned).world({}, m.n)
def first(things, n): return {b: tuple(np.repeat(x[:1], n, 0) for x in X) for b, X in things.items()}
def runs_out(t, P, R, top, wide, leans):
    """What was in a thing that tips over and lies: it spreads out of its mouth over the ground. x away from the mouth, 0 below its rim. top, wide: the height of the rim and half its width; leans: how many degrees the thing leans up as it lies."""
    u = R[:, 2, 2]; i = int(np.argmax(u < .35)) if (u < .35).any() else len(t) - 1; way = unit(R[-1][:, 2] * V(1, 1, 0)); rim = P + mul(R, V(0, 0, top)); grows = soft((t - t[max(i - 1, 0)]) / .35) * (np.arange(len(t)) >= i); return (rim * V(1, 1, 0) + way * (np.sin(np.radians(leans)) * wide - .7 * (1 - grows))[:, None], np.broadcast_to(turn(np.degrees(np.arctan2(way[1], way[0]))), R.shape), grows)

# ---------------------------------------------------------------- the yoke
POLE, END, ROPE = V(-.64, 0, 2.33), 7.28, 7.5          # where it lies in the space of his chest; from its middle to where the ropes hang; from there down to the middle of a bucket
BROAD, TOP, BOTTOM = 1.72, 1.65, -1.75          # of a bucket, from its middle: its half width, its rim and its foot, as in people_parts.py
BUCKET = [(k * BROAD * np.cos(a), k * BROAD * np.sin(a), z) for a in np.radians(np.arange(0, 360, 30)) for z, k in ((TOP, 1.02), (BOTTOM, .84), (TOP + 1.5, 0))]; BAR = [(0, y, z) for y in (-7.5, -4, 0, 4, 7.5) for z in (-.5, .15)]
YOKE_EASE = {**EMPTY_EASE, 'hips.turn': (-3, 0, 1), 'back.turn': (1, 5, -1), 'look.turn': (4, 3, 0), 'fist_l': .8, 'fist_r': .8, 'index_l': .8, 'index_r': .8, 'elbow_l': (.35, .6, -.8), 'elbow_r': (.35, -.6, -.8)}
carried('yoke', {}, YOKE_EASE, EASE_FEET, Hold('chest', POLE), left=Hold('weapon', (0, 4.2, -.1), (-.1, 0, 1), (0, -1, 0)), right=Hold('weapon', (0, -4.2, -.1), (-.1, 0, 1), (0, 1, 0)), rest=(0, .2), aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=Hold('chest', POLE),
    gait=dict(seconds=1., stride=9.5, lean=10, hips=dict(yaw=12, pitch=3, roll=6, sway=.3), back=dict(yaw=5, pitch=7, roll=3)),
    sprint=dict(seconds=.6, stride=12.6, lean=12, bob=.34, hips=dict(yaw=13, pitch=5, roll=6, sway=.2), back=dict(yaw=6, pitch=9, roll=3), swing=[(.2, -3.1, 2.3, 74), (.45, -1.2, 2.7, 60), (.68, 1.3, 2.1, 12), (.88, 2.2, .9, -10)], land=1.7))
def lags(x, loop, pace, damping):
    """What hangs on x (rows over time) by something soft: it stays behind and swings. pace: swings a second. A round closes."""
    if not loop: return spring(x, pace, damping)
    w = 2 * np.pi * pace; f = 2 * np.pi * np.fft.fftfreq(len(x) - 1, 1 / RATE)[:, None]; y = np.fft.ifft(np.fft.fft(x[:-1], axis=0) * w * w / (w * w - f * f + 2j * damping * w * f), axis=0).real; return np.r_[y, y[:1]]
def hangs_from(E, loop, long=ROPE, damping=.18):
    """A heavy thing on a rope of this length whose upper end goes the way E: where it is."""
    d = lags(E[:, :2], loop, np.sqrt(G / long) / 2 / np.pi, damping) - E[:, :2]; return E + np.c_[d, -np.sqrt(np.maximum(long ** 2 - (d ** 2).sum(1), .1))]
def on_his_neck(m, still=.3):
    """The pole lies on both his shoulders and keeps its line while he turns below it; the buckets hang straight down from its ends."""
    m.solve(); p, C = m.W['chest']; yaw = heading(C); roll = np.degrees(np.arcsin(C[:, 2, 1])); R = turn(still * yaw, 0, .4 * roll); at = p + mul(C, POLE); out = {'weapon': (at, R)}
    for b, e in (('pack', 1), ('bag', -1)):
        E = at + mul(R, V(0, e * END, -.3)); B = hangs_from(E, m.loop); up_ = unit(E - B); x = R[:, :, 0]; y = unit(np.cross(up_, x)); out[b] = B, np.stack([np.cross(y, up_), y, up_], -1)
    return full(out)
def full(things, **gone):
    """Nothing has run out yet. gone: the parts of things by whose bucket it has."""
    for b, w in (('pack', 'other'), ('bag', 'load')): P, R = things[b]; things[w] = gone.get(b, (P, R, np.zeros(len(P))))
    return things
LEANS = np.degrees(np.arctan2((1.02 - .84) * BROAD, TOP - BOTTOM))          # a bucket is wider above: so it lies
def tips_over(t, P, R, start, way, seconds=.5):
    """A bucket that stands at P from the second `start` on and is pulled over by its rope to the side `way`: where it is and how it is turned, and the same of the water that runs out of it."""
    w = soft((t - start) / seconds) ** 1.6; yaw = np.degrees(np.arctan2(way[1], way[0])); flat = np.broadcast_to(turn(yaw), R.shape); Q = part_way(R, flat @ turn(0, 90 - LEANS) @ turn(-yaw), w); low = -(Q[:, 2, :] @ np.asarray(BUCKET).T).min(1)
    P = np.c_[P[:, :2] + np.outer(1.1 * w, way), low + .02 + np.maximum(P[:, 2] + BOTTOM - .02, 0) * (1 - w)]; return (P, Q), runs_out(t, P, Q, TOP, 1.02 * BROAD, LEANS)
def pulled(t, i, E, B, long=ROPE, rubs=9.):
    """A bucket whose rope hangs on a place that goes the way E and falls from picture i on: it drops, stands, and is dragged along when the rope gets tight. The way of its middle, and when it came down."""
    P = B.copy(); p = B[i].copy(); v = (B[i] - B[max(i - 1, 0)]) * RATE; n = 24; dt = 1 / RATE / n; down = None; foot = .02 - BOTTOM
    for k in range(i + 1, len(t)):
        for j in range(n):
            v[2] -= G * dt; p = p + v * dt; e = E[k - 1] + (E[k] - E[k - 1]) * (j + 1) / n
            if p[2] < foot: p[2] = foot; v[2] = max(0, -.2 * v[2]); v[:2] *= np.exp(-rubs * dt); down = down or k / RATE
            d = p - e; far = np.linalg.norm(d)
            if far > long: u = d / far; p = e + u * long; v = v - u * max(v @ u, 0); p[2] = max(p[2], foot)
        P[k] = p
    return P, down or t[-1]
def falls_with(m, i, pole, left, right):
    """The pole goes its way, and the buckets, which were at left and right, hang on it until they stand; then they tip over and spill."""
    out = {'weapon': pole}; gone = {}
    for b, e, (B, Q) in (('pack', 1, left), ('bag', -1, right)): E = pole[0] + mul(pole[1], V(0, e * END, -.24)); P, down = pulled(m.t, i, E, B); out[b], gone[b] = tips_over(m.t, P, Q, down + .12, unit((E[-1] - P[-1]) * V(1, 1, 0))[:2])
    return put(m, **full(out, **gone))
def yoke_at_his_nape(make, at=.067):
    """Who is thrown on his back: his hands let go, the pole stays behind his neck, comes down with him and lies below it."""
    def made(_):
        m = make('yoke'); c = on_his_neck(m); P, R = c['weapon']; z = np.maximum(P[:, 2], .24); on = smooth(np.maximum.accumulate((z < .9) * 1.), .05)          # once it is down it stays there, though he bounces
        return falls_with(m, int(round(at * RATE)), (np.c_[P[:, :2], z + (.24 - z) * on], part_way(R, turn(smooth(heading(R), .1)), np.maximum(soft((z.max() - z) / (z.max() - .24)), on))), c['pack'], c['bag'])
    return made
def yoke_thrown(make, throw, turned, at=.067):
    """Who is pushed or whirled out from below it: the pole falls where it was."""
    def made(_): m = make('yoke'); c = on_his_neck(m); return falls_with(m, int(round(at * RATE)), falls(m.t, at, *c['weapon'], BAR, turn(turned), throw, keeps=0), c['pack'], c['bag'])
    return made
def yoke_flies(m): return full({'weapon': whirls(m, V(-5.4, -2.0, 13.0), 1, 40), 'pack': whirls(m, V(1., 6.4, 8.4), 1, 90), 'bag': whirls(m, V(-1., -7.2, 7.2), 1, 200)})
def yoke_crashes(_): m = hat_up(crash)('yoke'); a = first(yoke_flies(flail('yoke')), m.n); return falls_with(m, 0, falls(m.t, 0, *a['weapon'], BAR, turn(0), (-4, -2, -12)), a['pack'], a['bag'])

# ---------------------------------------------------------------- the hoe
HOE_LONG, HOE_BACK, BLADE = 5.6, -3.2, 1.7          # from the right hand to the blade, and to the other end; how far the blade reaches away from the handle
HOE = [(HOE_BACK, 0, 0), (HOE_LONG, 0, .2), (0, 0, -.2), (HOE_LONG, .7, -BLADE), (HOE_LONG, -.7, -BLADE)]
ON_HOE = dict(left=Hold('weapon', (-2.7, 0, 0), (0, -1, -.3), (-1, 0, 0)), right=Hold('weapon', (-.6, 0, 0), (0, 1, -.3), (-1, 0, 0)))
HOEING = {**EMPTY_EASE, 'hips.place': (-.9, -.1, 7.0), 'hips.turn': (-14, 20, 0), 'back.turn': (-6, 24, 2), 'look.turn': (-2, 34, 0), 'fist_l': .74, 'index_l': .74, 'fist_r': .74, 'index_r': .74, 'elbow_l': (-.3, .7, -.4), 'elbow_r': (-.5, -.8, -.3), 'knee_l.out': 6, 'knee_r.out': 10}
SHOULDERED = Hold('chest', (2.45, -1.55, 1.15), (-.89, .04, .45), (.45, 0, .89))
carried('hoe', {}, {**EMPTY_EASE, 'fist_r': .78, 'index_r': .78, 'elbow_r': (.1, -.5, -.9)}, EASE_FEET, SHOULDERED, left=SIDE, right=Hold('weapon', (0, 0, 0), (0, .1, 1), (1, 0, 0)), rest=(75, .5), aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=SHOULDERED, swing='l', sprint=dict(lean=20, bob=.5))
CARRY['hoeing'] = {**CARRY['hoe'], 'base': HOEING, 'feet': ((1.5, 1.05, 2), (-1.5, -1.1, -34)), 'weapon': Hold('ground', (0, 0, 5)), **ON_HOE}
FACES = -18.          # so far to the right he looks while he hoes
def hoe_at(tip, dip, yaw=0.):
    """The hoe with the edge of its blade at `tip`, its handle `dip` degrees down, seen from him."""
    mid = V(-.9, -.1, 0); F = turn(FACES); R = np.broadcast_to(F @ turn(yaw, dip, 0), (len(tip), 3, 3)); return mid + mul(np.broadcast_to(F, R.shape), tip - mid) - mul(R, V(HOE_LONG, 0, -BLADE)), R
def hoes(_, seconds=5.4):
    """He hoes his field, bent over, both hands at the handle: up with it, a blow into the earth, and he draws it to himself. Two strokes a round, the second beside the first."""
    m = held_still(waiting('hoeing', seconds)); h = seconds / 2; two = lambda *k: [(a + h * j, b) for j in (0, 1) for a, b in k] + [(seconds, k[0][1])]
    x, z = (curve(two(*k), m.t, seconds)[:, 0] for k in (((0, 5.9), (.25, 5.9), (1.05, 4.5), (1.5, 7.6), (1.95, 9.6), (2.2, 5.9)), ((0, -.08), (.25, -.06), (1.05, .02), (1.5, 3.4), (1.95, 7.0), (2.19, -.1)))); dip = curve(two((0, 41), (.25, 41), (1.05, 47), (1.5, 24), (1.95, -14), (2.2, 41)), m.t, seconds)[:, 0]
    y = curve([(0, .1), (1., .1), (1.7, -1.1), (1. + h, -1.1), (1.7 + h, .1), (seconds, .1)], m.t, seconds)[:, 0]; up_ = curve(two((0, 0), (.25, .05), (1.05, .25), (1.5, .6), (1.95, 1), (2.2, -.08)), m.t, seconds)[:, 0]
    m.add('back.turn', rows(3 * (y + .5), -19 * up_, 0)).add('hips.place', rows(.28 * up_, 0, .25 * up_)).add('hips.turn', rows(0, -7 * up_, 0)).add('look.turn', rows(2 * (y + .5), -6 * up_, 0)); return put(m, weapon=hoe_at(rows(x, y, z), dip, 4 * y - 13 * up_))
def leans_on_hoe(_, seconds=6.):
    """He straightens his back, wipes his brow and looks over the field, the hoe before him."""
    m = held_still(waiting('hoeing', seconds)); o = (0, 0, 0); up_ = row(m, (0, 0), (.3, 0), (1.1, 1), (4.8, 1), (5.7, 0), (seconds, 0))[:, 0]; wipe = row(m, (0, 0), (1.7, 0), (2.1, 1), (2.5, -1), (2.9, .8), (3.3, 0), (seconds, 0))[:, 0]
    m.add('back.turn', rows(0, -25 * up_, 0)).add('hips.turn', rows(0, -19 * up_, 0)).add('hips.place', rows(.55 * up_, 0, .5 * up_)).add('look.turn', rows(0, -33 * up_, 0) + row(m, (0, o), (1.2, o), (1.8, (6, 12, -4)), (3.2, (6, 12, -4)), (3.8, (34, 0, 0)), (4.4, (-14, 0, 0)), (5.1, o), (seconds, o)))
    brow = Hold('head', rows(.95, .25 + .35 * wipe, 1.0 + .05 * wipe), (-.35, -.9, .2), (-.3, .1, .95)); m.hold('hand_r', Hold('weapon', rows(-.6 - 1.6 * up_, 0, 0), rows(0 * up_, 1 - .6 * up_, -.3 + 1.3 * up_), (-1, 0, 0))).hold('hand_l', CARRY['hoeing']['left'], (.9, 1.7, brow, (.9, .5, 0)), (3.3, 4.1, Loose('chest', (1.2, 2.5, -2.2)), (.6, .5, 0)), (4.9, 5.7, CARRY['hoeing']['left'])).key('fist_l', (0, None), (.9, None), (1.5, .25), (3.4, .3), (5.2, .3), (5.7, None), (seconds, None)).key('index_l', (0, None), (.9, None), (1.5, .2), (5.2, .25), (5.7, None), (seconds, None))
    return put(m, weapon=hoe_at(rows(5.9 - 2.7 * up_, .1 - 1.5 * up_, -.08 + .06 * up_), 41 + 28 * up_, 8 * up_))
def hoe_lost(make, at, throw, yaw, to=None):
    """It lay loosely on his shoulder: it slides off behind and falls beside him."""
    def made(_):
        m = make('hoe'); m.solve(); lie = about((1, 0, 0), 76.); a = np.array(HOE) @ lie.T; tip = np.degrees(np.arcsin((a[3:, 2].min() - a[0, 2] + .2) / (HOE_LONG - HOE_BACK)))          # on the edge of its blade and the end of its handle
        return put(m, weapon=falls(m.t, at, *hoe_on_him(m), HOE, turn(yaw) @ turn(0, tip) @ lie, throw, (0, 1.1), to=to))
    return made
def hoe_on_him(m): p, C = m.W['chest']; return Hold('chest', SHOULDERED.at, SHOULDERED.x, SHOULDERED.z).world({'chest': (p, C)}, m.n)

# ---------------------------------------------------------------- the basket of seed
HAS = {'sower': dict(e=-1, wide=1.3, deep=1.25, at=V(-.7, -2.8, -.5)), 'basket': dict(e=1, wide=1.2, deep=1.45, at=V(-.15, 2.95, -1.0))}          # e: at his left or right side; half as wide as it is and half as high, as in people_parts.py; where it hangs, from his hips
def corners(c): k = HAS[c]; return [(q * k['wide'] * np.cos(a), q * k['wide'] * np.sin(a), z) for a in np.radians(np.arange(0, 360, 30)) for q, z in ((1.06, k['deep']), (.68, -k['deep']))]
def leaning(c): k = HAS[c]; return np.degrees(np.arctan2(.38 * k['wide'], 2 * k['deep']))
RIM = Hold('weapon', (1.2, -.1, HAS['sower']['deep'] + .12), (.66, -.1, -.5), (.6, .7, .4))
SQUAT = {**EMPTY_EASE, 'hips.place': (-1.5, .1, 2.75), 'hips.turn': (-8, 14, 0), 'back.turn': (-6, 30, 0), 'look.turn': (-6, 34, 0), 'knee_l.out': 16, 'knee_r.out': 20, 'elbow_l': (-.2, .9, -.3), 'elbow_r': (-.3, -.8, -.5)}
AT_STRAP = Hold('chest', V(1.72, .98, 10.35) - SKELETON.place['chest'], (-.1, -.95, .3), (.1, .3, .95))          # his left hand before his breast, closed round the strap
for c_, hands_, more in (('sower', dict(left=SIDE, right=RIM), dict(swing='l', ease={'fist_r': .75, 'index_r': .7, 'elbow_r': (-.7, -.7, -.2)})), ('basket', dict(left=AT_STRAP, right=Loose('chest', SIDE.at * V(1, -1, 1))), dict(swing='r', ease={'fist_l': .8, 'index_l': .8, 'elbow_l': (-.2, .9, -.5)}))):
    carried(c_, {}, {**EMPTY_EASE, **more.pop('ease')}, EASE_FEET, Hold('hips', HAS[c_]['at']), **hands_, rest=(0, .5), aim=EMPTY_EASE, aim_feet=EASE_FEET, eye=(0, 0, 0), run=Hold('hips', HAS[c_]['at']), sprint=dict(lean=24, bob=.5), **more)
CARRY['sowing'] = {**CARRY['sower'], 'base': SQUAT, 'feet': ((.35, 1.35, 16), (-.35, -1.25, -24)), 'left': Loose('shin_l', (.9, -.1, .75)), 'weapon': Hold('ground', (-.9, -3.5, HAS['sower']['deep'] + .02))}
def whole(P, R): return {'weapon': (P, R), 'load': (P, R), 'other': (P, R, np.zeros(len(P)))}
def at_his_hip(c):
    """It hangs upright at his hip by its strap. When he goes it lags behind, swings with each step and knocks against him."""
    def on(m):
        if 'way' in m.about and c == 'basket': m.hold('hand_l', AT_STRAP)
        m.solve(); k = HAS[c]; e = k['e']; p, H = m.W['hips']; yaw = turn(.8 * heading(H)); at = p + mul(yaw, k['at']); lag = (lags(p[:, 2:], m.loop, 2.2, .35) - p[:, 2:])[:, 0]; much = 0. if 'way' not in m.about else .4 if m.seconds > .9 else 1.
        w = 2 * np.pi * (m.t / m.seconds) + (0 if e > 0 else np.pi); swing = much * (-.42 + .48 * np.sin(w + .5)); out = much * .30 * (1 - np.abs(np.sin(w - .6))) + much * .06          # ahead and back once a round; away from him and against him with every step
        return whole(at + mul(yaw, rows(swing, e * out, 0)) + rows(0, 0, .5 * np.clip(lag, -.5, .5)), yaw @ turn(0, -17 * swing, -e * 22 * out))
    return on
def torn_strap(m, P, R, c, at, lies=True):
    """The ends of the strap tear off the basket at the second `at`: they stay at his hip, and with who falls they come to lie on the ground beside it."""
    i = int(round(at * RATE)); p, H = m.W['hips']; e = HAS[c]['e']; A = back(H[i]) @ (P[i] - p[i]); B = back(H[i]) @ R[i]; Q, S = p + mul(H, A + V(0, .3 * e, 0) * (np.ones(m.n) if m.loop else soft((m.t - at) / .15))[:, None]), H @ B
    if lies: side = unit(H[:, :, 1] * V(1, 1, 0)) * e; w = soft((m.t - at - .2) / .5); there = np.c_[(p + 2.45 * side)[:, :2], np.full(m.n, .10 - .93 * HAS[c]['deep'])]; flat = np.broadcast_to(turn(heading(R[i:i + 1])[0]), S.shape); Q, S = Q + (there - Q) * w[:, None], part_way(S, flat, w)
    on = (np.arange(m.n) <= i) & (not m.loop); return np.where(on[:, None], P, Q), np.where(on[:, None, None], R, S)
def basket_gone(m, c, at, P, R, yaw, throw, to, tips=(.1, 1.3)):
    """It falls beside him, tips over and spills."""
    k = HAS[c]; A, B = falls(m.t, at, P, R, corners(c), turn(yaw) @ turn(0, 90 - leaning(c)), throw, tips, to=to); return put(m, weapon=(A, B), load=torn_strap(m, P, R, c, at), other=runs_out(m.t, A, B, k['deep'], 1.06 * k['wide'], leaning(c)))
def basket_lost(make, c, at, to, yaw):
    """The strap tears, the basket falls beside his hip and spills."""
    def made(_): m = make(c); P, R = at_his_hip(c)(m)['weapon'][:2]; return basket_gone(m, c, at, P, R, yaw, (0, 0, 3), to)
    return made
def basket_flies(c):
    """(blown_up, flail, crash): it flies up and turns over beside him, and comes down."""
    fly = lambda m: whirls(m, V(1., 5.2 * HAS[c]['e'], 6.4))
    def up_(_): m = blown_up(c); w = softer(m.t / m.seconds); a = at_his_hip(c)(m)['weapon'][:2]; f = flail(c); b = tuple(np.repeat(x[:1], m.n, 0) for x in fly(f)); P, R = over_to(a, b, w); return put(m, **{**whole(P, R), 'load': torn_strap(m, P, R, c, 0., False)})
    def air(_): m = flail(c); m.solve(); P, R = fly(m); return put(m, **{**whole(P, R), 'load': torn_strap(m, *at_his_hip(c)(m)['weapon'][:2], c, 0., False)})
    def down(_): f = flail(c); f.solve(); m = hat_up(crash)(c); m.solve(); P, R = (np.repeat(x[:1], m.n, 0) for x in fly(f)); S = torn_strap(m, *at_his_hip(c)(m)['weapon'][:2], c, 0.); m = basket_gone(m, c, 0., P, R, -60, (4, 3. * HAS[c]['e'], -12), (8.6, 4.8 * HAS[c]['e'])); m.holds['load'] = (Hold('ground', S[0], S[1][:, :, 0], S[1][:, :, 2]), ()); return m.solve()
    return up_, air, down
def sows(_, seconds=5.2):
    """He squats in his field and plants: the hand goes into the basket, then to the ground before him, where it presses twice. Two places a round."""
    m = waiting('sowing', seconds); c = CARRY['sowing']; h = seconds / 2; g = lambda *a: Loose('ground', a); dip = g(-.5, -2.9, 3.4); over, before = g(1.1, -3.2, 5.7), g(2.6, -1.4, 4.9); steps = []
    for j, (x, y) in enumerate(((2.7, -.8), (2.5, 0))): s = h * j; steps += [(s + .25, s + .5, over), (s + .42, s + .7, before), (s + .64, s + .95, g(x, y, 1.15)), (s + 1.05, s + 1.2, g(x, y, .55)), (s + 1.25, s + 1.4, g(x + .1, y, .95)), (s + 1.45, s + 1.6, g(x + .1, y, .55)), (s + 1.64, s + 1.9, before), (s + 1.84, s + 2.12, over), (s + 2.08, s + 2.48, dip)]
    w = curve([(h * j + a, b) for j in (0, 1) for a, b in ((0, 0), (.35, 0), (.95, 1), (1.72, 1), (2.42, 0))] + [(seconds, 0)], m.t, seconds)[:, 0]; press = sum(np.exp(-((m.t - h * j - a) / .09) ** 2) for j in (0, 1) for a in (1.2, 1.6))
    m.add('back.turn', rows(12 * w, 13 * w + 3 * press, 4 * w)).add('look.turn', rows(-26 * (1 - w) + 4 * w, 6 * w - 6 * (1 - w), 0)).add('hips.place', rows(.34 * w, 0, 0)); m.hold('weapon', c['weapon']).hold('hand_l', c['left']).hold('hand_r', dip, *steps); m.set('fist_r', .55 - .2 * w).set('index_r', .5 - .15 * w); return put(m, **whole(*c['weapon'].world({}, m.n)))
def looks_up(_, seconds=5.2):
    """He lifts his head from the work and looks over the field, his hand on the rim of the basket."""
    m = waiting('sowing', seconds); c = CARRY['sowing']; o = (0, 0, 0); dip = Loose('ground', (-.5, -2.9, 3.4)); u = row(m, (0, 0), (.3, 0), (1.1, 1), (4.1, 1), (4.9, 0), (seconds, 0))[:, 0]
    m.add('back.turn', rows(0, -20 * u, 0)).add('look.turn', rows(-26 * (1 - u), -6 * (1 - u) - 34 * u, 0) + row(m, (0, o), (1., o), (1.7, (40, 0, 0)), (2.5, (44, 0, 0)), (3.4, (-30, 0, 0)), (4.1, (-30, 0, 0)), (4.9, o), (seconds, o))); m.hold('weapon', c['weapon']).hold('hand_l', c['left']).hold('hand_r', dip); m.set('fist_r', .55).set('index_r', .5); return put(m, **whole(*c['weapon'].world({}, m.n)))
# ---------------------------------------------------------------- all of them
def waits(m, carried_): return put(m, **carried_(m))
def going_with(f, carried_): return lambda c: waits(f(c), carried_)
def blown(c, flies, on_him):
    """(blown_up, flail): what he carried flies up and turns over beside him."""
    def up_(_): m = blown_up(c); w = softer(m.t / m.seconds); a, b = on_him(m), first(flies(flail(c)), m.n); return put(m, **{k: over_to(a[k], b[k], w) for k in a})
    def air(_): m = flail(c); return put(m, **flies(m))
    return up_, air
def hoe_crashes(_): m = crash('hoe'); return put(m, weapon=falls(m.t, 0, *first(hoe_flies(flail('hoe')), m.n)['weapon'], HOE, turn(-60) @ about((1, 0, 0), 76.), (5, -8, -12), (0, 1.2)))
hoe_flies = lambda m: {'weapon': whirls(m, V(1.5, -8.8, 7.6))}; hoe_on = lambda m: (m.solve(), {'weapon': hoe_on_him(m)})[1]
SETS_OF_PEOPLE = {
    'yoke': dict(stand=lambda c: waits(stand('yoke'), on_his_neck), look_about=lambda c: waits(both_hands(look_about('yoke')), on_his_neck), shift_weight=lambda c: waits(shift_weight('yoke'), on_his_neck), walk=going_with(walk, on_his_neck), run=going_with(run, on_his_neck),
                 die_back=yoke_at_his_nape(hat_up(die_back)), die_front=yoke_thrown(hat_up(die_front), (-3, .5, 4), -16), die_spin=yoke_at_his_nape(hat_up(die_spin))),
    'hoe': dict(stand=hoes, look_about=leans_on_hoe, walk=walk, run=run, die_back=hoe_lost(die_back, .034, (0, 0, 2), 200, (-6.4, -5.8)), die_front=hoe_lost(die_front, .067, (-3, -9, -2), 190), die_spin=hoe_lost(die_spin, .067, (-6, -11, 2), 220)),
    'sower': dict(stand=sows, look_about=looks_up, die_back=basket_lost(hat_up(die_back), 'sower', .1, (-8.4, -4.7), -50), die_front=basket_lost(hat_up(die_front), 'sower', .1, (8.6, -5.0), -30), die_spin=basket_lost(hat_up(die_spin), 'sower', .1, (-5.0, -4.4), -100)),
    'basket': dict(stand=lambda c: waits(stand('basket'), at_his_hip('basket')), look_about=lambda c: waits(look_about('basket').hold('hand_l', AT_STRAP), at_his_hip('basket')), die_back=basket_lost(hat_up(die_back), 'basket', .1, (-7.0, 5.4), 50), die_front=basket_lost(hat_up(die_front), 'basket', .1, (7.8, 5.3), 60), die_spin=basket_lost(hat_up(die_spin), 'basket', .1, (-2.2, 6.4), 70))}
def both_hands(m): c = CARRY['yoke']; return m.hold('hand_l', c['left']).set('fist_l', .8).set('index_l', .8)
SETS_OF_PEOPLE['yoke'] |= dict(zip(('blown_up', 'flail'), blown('yoke', yoke_flies, on_his_neck))) | dict(crash=yoke_crashes)
SETS_OF_PEOPLE['hoe'] |= dict(zip(('blown_up', 'flail'), blown('hoe', hoe_flies, hoe_on))) | dict(crash=hoe_crashes)
for c_ in HAS: SETS_OF_PEOPLE[c_] |= dict(walk=going_with(walk, at_his_hip(c_)), run=going_with(run, at_his_hip(c_))) | dict(zip(('blown_up', 'flail', 'crash'), basket_flies(c_)))
