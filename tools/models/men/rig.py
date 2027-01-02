# rig.py: a man who can be posed: feet on the ground, hands on what they hold, the rest follows. Lengths and places come from skeleton.json.
# All is done for all pictures of a movement at once: a channel is a row of numbers, a turn a row of 3x3 matrices, a place a row of points.
# x is ahead, y is left, z is up; angles are degrees: yaw turns left, pitch leans ahead, roll leans right.
import json, os
import numpy as np

RATE = 30
HERE = os.path.dirname(os.path.abspath(__file__))
V = lambda *a: np.array(a, float)
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
soft = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
softer = lambda x: (lambda t: t ** 3 * (t * (6 * t - 15) + 10))(np.clip(x, 0, 1))
mul = lambda R, v: np.einsum('...ij,...j->...i', R, v)
back = lambda R: np.swapaxes(R, -1, -2)

def about(axis, degrees):
    """Turns about one axis."""
    a = np.radians(np.asarray(degrees, float)); u = unit(np.broadcast_to(np.asarray(axis, float), a.shape + (3,))); x, y, z = u[..., 0], u[..., 1], u[..., 2]; c, s = np.cos(a), np.sin(a); k = 1 - c
    return np.stack([np.stack([c + x * x * k, x * y * k - z * s, x * z * k + y * s], -1), np.stack([y * x * k + z * s, c + y * y * k, y * z * k - x * s], -1), np.stack([z * x * k - y * s, z * y * k + x * s, c + z * z * k], -1)], -2)
def turn(yaw=0., pitch=0., roll=0.):
    yaw, pitch, roll = np.broadcast_arrays(*(np.asarray(a, float) for a in (yaw, pitch, roll))); return about((0, 0, 1), yaw) @ about((0, 1, 0), pitch) @ about((1, 0, 0), roll)
def frame(x, y):
    """The turn whose first axis is x, and whose second is as near to y as it can be."""
    x = unit(x); y = unit(y - x * (x * y).sum(-1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)

def quat(R):
    """(x, y, z, w), neighbours on the same side."""
    R = np.asarray(R, float); m = [1 + R[..., 0, 0] - R[..., 1, 1] - R[..., 2, 2], 1 - R[..., 0, 0] + R[..., 1, 1] - R[..., 2, 2], 1 - R[..., 0, 0] - R[..., 1, 1] + R[..., 2, 2], 1 + R[..., 0, 0] + R[..., 1, 1] + R[..., 2, 2]]
    a, b, c = R[..., 2, 1] - R[..., 1, 2], R[..., 0, 2] - R[..., 2, 0], R[..., 1, 0] - R[..., 0, 1]; d, e, f = R[..., 0, 1] + R[..., 1, 0], R[..., 0, 2] + R[..., 2, 0], R[..., 1, 2] + R[..., 2, 1]
    Q = np.stack([np.stack(q, -1) for q in ((m[0], d, e, a), (d, m[1], f, b), (e, f, m[2], c), (a, b, c, m[3]))], -2); q = unit(np.take_along_axis(Q, np.argmax(np.stack(m, -1), -1)[..., None, None], -2)[..., 0, :])
    if q.ndim > 1: q = q * np.cumprod(np.r_[1, np.where((q[1:] * q[:-1]).sum(-1) < 0, -1, 1)])[:, None]
    return q
def matrix(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], -1), np.stack([2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], -1), np.stack([2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1)], -2)
def part_way(A, B, t):
    """From the turn A to B, t of the way."""
    q = quat(back(A) @ B); q = np.where(q[..., 3:] < 0, -q, q); n = np.linalg.norm(q[..., :3], axis=-1); a = 2 * np.arctan2(n, q[..., 3]); return A @ about(np.where(n[..., None] > 1e-9, q[..., :3], V(0, 0, 1)), np.degrees(a * t))

# ---------------------------------------------------------------- curves
def curve(keys, t, loop=None):
    """Soft curve through (time, value): it stands still at its turning points and never swings past them. loop: the length after which it comes again."""
    k = np.array([a for a, *_ in keys], float); v = np.array([np.atleast_1d(b) for _, b in keys], float)
    if loop:
        if k[-1] - k[0] > loop - 1e-6: k, v = k[:-1], v[:-1]
        k = np.concatenate([k - loop, k, k + loop]); v = np.concatenate([v] * 3)
    if len(k) == 1: return np.repeat(v, len(t), 0)
    h = np.diff(k); d = np.diff(v, axis=0) / h[:, None]; m = np.zeros_like(v)
    a, b = d[:-1], d[1:]; w1, w2 = (2 * h[1:] + h[:-1])[:, None], (h[1:] + 2 * h[:-1])[:, None]
    with np.errstate(divide='ignore', invalid='ignore'): m[1:-1] = np.where(a * b > 0, (w1 + w2) / (w1 / a + w2 / b), 0)
    i = np.clip(np.searchsorted(k, t, 'right') - 1, 0, len(k) - 2); s = np.clip((t - k[i]) / h[i], 0, 1)[:, None]; H = h[i][:, None]
    return (1 + 2 * s) * (1 - s) ** 2 * v[i] + s * (1 - s) ** 2 * H * m[i] + s * s * (3 - 2 * s) * v[i + 1] + s * s * (s - 1) * H * m[i + 1]
def smooth(x, seconds, loop=False):
    """Takes the hardness out of a row."""
    s = seconds * RATE
    if s < .2: return x
    n = int(3 * s) + 1; w = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2); w /= w.sum(); x = np.asarray(x, float); c = x[:-1] if loop else x
    p = np.take(c, np.arange(-n, len(c) + n) % len(c), 0) if loop else np.concatenate([2 * x[:1] - x[n:0:-1], x, 2 * x[-1:] - x[-2:-n - 2:-1]]) if len(x) > n else np.pad(x, [(n, n)] + [(0, 0)] * (x.ndim - 1), 'edge')
    y = sum(w[j] * p[j:j + len(c)] for j in range(2 * n + 1)); return np.concatenate([y, y[:1]]) if loop else y
def spring(x, pace=3., damping=.5, loop=False):
    """What hangs on x by something soft: it lags, swings past and settles. pace in swings a second."""
    x = np.asarray(x, float); w = 2 * np.pi * pace; n = 8; dt = 1 / RATE / n; y = x[0].copy() if x.ndim > 1 else float(x[0]); v = y * 0; out = np.empty_like(x)
    for _ in range(4 if loop else 1):
        out[0] = y
        for i in range(1, len(x)):
            for j in range(n):
                goal = x[i - 1] + (x[i] - x[i - 1]) * (j + 1) / n; v = v + dt * (w * w * (goal - y) - 2 * damping * w * v); y = y + dt * v
            out[i] = y
    return out
def knock(t, at, pace=3., damping=.35):
    """The answer of something springy to a blow at the time `at`: 0 before, its first swing is 1 high."""
    w = 2 * np.pi * pace; s = np.maximum(t - at, 0); d = w * np.sqrt(1 - damping ** 2); y = np.exp(-damping * w * s) * np.sin(d * s); top = np.arctan2(d, damping * w) / d; return y / (np.exp(-damping * w * top) * np.sin(d * top))
def wander(t, seed, pace=.3, loop=None):
    """Slow aimless wavering between -1 and 1, as anybody has who stands. loop: whole waves only."""
    g = np.random.default_rng(seed); y = 0
    for k, a in ((1, 1), (1.7, .6), (2.9, .35)):
        f = pace * k; f = max(1, round(f * loop)) / loop if loop else f; y = y + a * np.sin(2 * np.pi * (f * t + g.random()))
    return y / 1.6

# ---------------------------------------------------------------- the skeleton
SIDES = {'l': 1, 'r': -1}
class Skeleton:
    def __init__(s, path=None):
        B = json.load(open(path or os.path.join(HERE, 'skeleton.json')))['bones']; s.names = [b['name'] for b in B]; s.parent = {b['name']: b['parent'] for b in B}; s.place = {b['name']: V(*b['place']) for b in B}; s.turn = {b['name']: matrix(b.get('turn', (0, 0, 0, 1))) for b in B}; s.near = {b['name'] for b in B if b.get('near')}
        s.order = []
        while len(s.order) < len(B): s.order += [n for n in s.names if n not in s.order and (s.parent[n] is None or s.parent[n] in s.order)]
    def way(s, a, b): return s.place[b] - s.place[a]
    def far(s, a, b): return float(np.linalg.norm(s.way(a, b)))
SKELETON = Skeleton()
THICK = {'shin': .68, 'forearm': .6, 'hand': .5}                       # half as thick as these are, in clothes
# Where he touches the ground when he lies: (bone, place from it, half as thick). Behind his back all men are alike, and in front nearly; what differs is the pack, and who falls on it loses it (`torn_off` in moves.py)
TRUNK = [('hips', (-.15, .75, -.2), 1.05), ('hips', (-.15, -.75, -.2), 1.05), ('spine', (-.1, 0, .5), 1.05), ('chest', (-.1, .95, 1.1), 1.0), ('chest', (-.1, -.95, 1.1), 1.0), ('head', (-.1, 0, .95), 1.05), ('pack', (-.3, .3, 0), 1.0), ('pack', (-.3, -.3, 0), 1.0), ('shoulder_l', (0, 1.25, -.1), .65), ('shoulder_r', (0, -1.25, -.1), .65), ('arm_l', (0, 1.3, 0), .5), ('arm_r', (0, -1.3, 0), .5)]
SOLE = V((-.8, .3, -.9), (-.8, -.3, -.9), (1.9, .35, -.75), (1.9, -.35, -.75), (1.9, 0, -.2))     # heel and toes of a boot, from the ankle
PRESSED_IN = .66                                                       # so much deeper than that the dead lie at last (`lies_low` in moves_falls.py)
FINGERS = 1.75                                                         # from the wrist to where they end
HELD = {'r': 'weapon', 'l': 'other'}                                  # what lies in each hand, as it lies there at rest

def hinge(a, b, l1, l2, pole):
    """Two bones from a to b, their joint towards the pole. The joint, and how far b is out of reach."""
    d = b - a; n = np.linalg.norm(d, axis=-1); far = np.maximum(n - (l1 + l2) * .9995, 0); m = np.clip(n, abs(l1 - l2) * 1.001, (l1 + l2) * .9995); u = d / np.maximum(n, 1e-9)[..., None]
    x = (l1 * l1 - l2 * l2 + m * m) / (2 * m); p = unit(pole - u * (pole * u).sum(-1, keepdims=True)); return a + u * x[..., None] + p * np.sqrt(np.maximum(l1 * l1 - x * x, 0))[..., None], far

def cheapest(cost, hop, first=None):
    """The way through all pictures that costs least: cost (pictures, choices), hop (to, from) what a change from one to the next costs. first: where it begins and ends. The choices, and what it costs."""
    n, m = cost.shape; best = cost[0].copy() if first is None else np.where(np.arange(m) == first, 0, 1e6); came = np.zeros((n, m), int)
    for i in range(1, n): all_ = best[None] + hop; came[i] = all_.argmin(1); best = all_.min(1) + cost[i]
    i = np.empty(n, int); i[-1] = best.argmin() if first is None else first
    for k in range(n - 1, 0, -1): i[k - 1] = came[k, i[k]]
    return i, best[i[-1]]

class Hold:
    """Where a hand or a thing is held: `at` in the space of a bone (or 'ground'). x: where the fingers, or the barrel, point; z: the thumb's side, or the thing's upper side."""
    def __init__(s, space, at, x=(1, 0, 0), z=(0, 0, 1)): s.space, s.at, s.x, s.z = space, np.asarray(at, float), np.asarray(x, float), np.asarray(z, float)
    def world(s, where, n):
        z = unit(np.broadcast_to(s.z, (n, 3))); y = unit(np.cross(z, np.broadcast_to(s.x, (n, 3)))); R = np.stack([np.cross(y, z), y, z], -1); P = np.broadcast_to(s.at, (n, 3))
        if s.space == 'ground': return P, R
        p, r = where[s.space]; return p + mul(r, P), r @ R
class Loose(Hold):
    """Where the wrist of an empty hand is: the hand hangs on the arm as it likes."""

# How he stands if nobody says otherwise
STAND = {'root.place': (0, 0, 0), 'root.turn': (0, 0, 0), 'hips.place': (0, 0, 7.58), 'hips.turn': (0, 0, 0), 'back.turn': (0, 0, 0), 'neck.turn': (0, 0, 0), 'look.turn': (0, 0, 0), 'look.own': 1,
         'foot_l.place': (.1, .95, .9), 'foot_r.place': (-.1, -.95, .9), 'foot_l.turn': (10, 0, 0), 'foot_r.turn': (-10, 0, 0), 'foot_l.toe': 0, 'foot_r.toe': 0, 'foot_l.limp': 0, 'foot_r.limp': 0, 'knee_l.out': 0, 'knee_r.out': 0,
         'shoulder_l': (0, 0), 'shoulder_r': (0, 0), 'elbow_l': (-.3, .5, -.8), 'elbow_r': (-.3, -.5, -.8), 'elbow_l.own': 0, 'elbow_r.own': 0, 'fist_l': .85, 'fist_r': .9, 'index_l': .8, 'index_r': .55, 'pack.turn': (0, 0, 0), 'bag.turn': (0, 0, 0), 'weapon.size': 1, 'load.size': 1, 'other.size': 0}
LIE = {'load': (0, 0, 0), 'muzzle': (6, 0, .5), 'ends': (0, 0, 0), 'box': (0, 0, 0)}          # where these lie on the weapon, in its own space; each way to carry something says it anew
# ends: how far it reaches ahead and behind, with the longest that anybody carries so, and half as thick: while he holds it neither end goes into the ground, it tips up. box: half as long, half as wide, and how far below the handle its bottom is: it is lifted

def foot_on_ground(k, at, yaw, roll, bank=0.):
    """A foot that stands at `at` (the ground below its ankle) and rolls: above 0 the heel is up and the toes stay, below 0 it stands on the heel. Place of the ankle, turn, bend of the toes."""
    n = max(len(np.atleast_2d(at)), np.size(yaw), np.size(roll)); at = np.broadcast_to(np.asarray(at, float), (n, 3)); yaw, roll, bank = (np.broadcast_to(np.asarray(a, float), (n,)) for a in (yaw, roll, bank)); up = SKELETON.place[f'foot_{k}'][2]
    toe = V(SKELETON.way(f'foot_{k}', f'toes_{k}')[0], 0, .3 - up); heel = V(-.8, 0, -up); flat = turn(yaw); pivot = np.where((roll > 0)[:, None], toe, heel); return at + V(0, 0, up) + mul(flat, pivot) - mul(flat @ turn(0, roll, bank), pivot), np.stack([yaw, roll, bank], -1), np.maximum(roll, 0)

class Move:
    """One movement: channels over time, and what each hand and thing holds on to. solve() makes the bones."""
    def __init__(s, seconds, loop=False, base=None, lie=None, **about):
        s.n = int(round(seconds * RATE)) + 1; s.seconds = (s.n - 1) / RATE; s.loop = loop; s.t = np.arange(s.n) / RATE; s.about = about; s.base = {**STAND, **(base or {})}; s.ch = {}; s.holds = {}; s.lie = {k: V(*v) for k, v in {**LIE, **(lie or {})}.items()}
    def of(s, name):
        if name not in s.ch: v = np.asarray(s.base[name], float); s.ch[name] = np.repeat(v[None], s.n, 0)
        return s.ch[name]
    def key(s, name, *keys, late=0., soften=0.):
        """Channel by (time, value). A value None is the base's. late: all of it later by so much."""
        b = s.base[name]; k = [(a + late, b if v is None else v) for a, v in keys]; y = curve(k, s.t, s.seconds if s.loop else None); y = smooth(y, soften, s.loop); s.ch[name] = y if np.ndim(b) else y[:, 0]; return s
    def set(s, name, row): b = np.asarray(s.base[name], float); s.ch[name] = np.broadcast_to(np.asarray(row, float), (s.n,) + b.shape).copy(); return s
    def add(s, name, row, part=None):
        y = s.of(name)
        if part is None: s.ch[name] = y + row
        else: y[:, part] += row
        return s
    def pass_through(s, f, *names):
        for n in names: s.ch[n] = f(s.of(n))
        return s
    def feet(s, left=None, right=None, rolls=None):
        """Feet that stand and step. Each: first (x, y, yaw), then steps (from, until, x, y, yaw[, height]). rolls: {side: keys of the heel}."""
        for k, way in (('l', left), ('r', right)):
            if way is None: continue
            (x, y, yaw), at, lift, r = way[0], None, np.zeros(s.n), np.zeros(s.n); at = np.repeat(V(x, y, yaw)[None], s.n, 0)
            for a, b, x, y, yaw, *high in way[1:]:
                q = (s.t - a) / (b - a); w = softer(q); far = np.hypot(*(V(x, y) - at[-1, :2])); at = at + (V(x, y, yaw) - at) * w[:, None]; q = np.clip(q, 0, 1); lift = lift + np.sin(np.pi * q) ** 2 * (high[0] if high else .35 + .12 * far); r = r + 26 * np.exp(-((q - .22) / .16) ** 2) * (q > 0) * (q < 1) - 12 * np.exp(-((q - .88) / .1) ** 2) * (q < 1)
            if rolls and k in rolls: r = r + curve(rolls[k], s.t, s.seconds if s.loop else None)[:, 0]
            r = smooth(r, .03, s.loop); s.ch[f'foot_{k}.place'], s.ch[f'foot_{k}.turn'], s.ch[f'foot_{k}.toe'] = foot_on_ground(k, np.c_[at[:, :2], lift], at[:, 2], r)
        return s
    def hold(s, name, first, *then):
        """What a hand or a thing holds on to: a Hold from the beginning, then (from, until, Hold) or (from, until, Hold, way round): by then it is there."""
        if first is not None: s.holds[name] = (first, then)
        return s

    def solve(s, rounds=5):
        K, n = SKELETON, s.n; W = {}; c = s.of; one = np.repeat(np.eye(3)[None], n, 0); deg = lambda a: turn(a[:, 0], a[:, 1], a[:, 2])
        hang = lambda b, p, R: (W[p][0] + mul(W[p][1], K.way(p, b)), R)
        W['root'] = (c('root.place'), deg(c('root.turn'))); rp, rR = W['root']
        feet = {k: [rp + mul(rR, c(f'foot_{k}.place')), rR @ deg(c(f'foot_{k}.turn')), c(f'foot_{k}.toe'), c(f'foot_{k}.limp')] for k in SIDES}
        # the hips are never so high that a leg is too short
        hp = c('hips.place'); hR = deg(c('hips.turn')); drop = np.zeros(n); L = K.far('leg_l', 'shin_l') + K.far('shin_l', 'foot_l')
        for k in SIDES:
            q = rp + mul(rR, hp + mul(hR, K.way('hips', f'leg_{k}'))) - feet[k][0]; flat = np.linalg.norm(q[:, :2], axis=1); most = np.sqrt(np.maximum((L * .994) ** 2 - flat ** 2, 0)); drop = np.maximum(drop, np.where(feet[k][3] < .5, q[:, 2] - most, 0))
        s.dropped = drop; drop = np.maximum(drop, smooth(drop, .05, s.loop)); hp = hp - np.stack([0 * drop, 0 * drop, np.minimum(drop, 1.5)], -1)
        W['hips'] = (rp + mul(rR, hp), rR @ hR)
        b = c('back.turn'); W['spine'] = hang('spine', 'hips', W['hips'][1] @ deg(b * .45)); W['chest'] = hang('chest', 'spine', W['spine'][1] @ deg(b * .55))
        free = W['chest'][1] @ deg(c('neck.turn')); own = rR @ deg(c('look.turn')); H = part_way(free, own, c('look.own')); W['neck'] = hang('neck', 'chest', part_way(W['chest'][1], H, np.full(n, .45))); W['head'] = hang('head', 'neck', H)
        h = mul(back(W['chest'][1]), H[:, :, 2]); bent = np.degrees(np.arctan2(-h[:, 0], h[:, 2])); tip = smooth(4 * np.tanh(.1 * np.maximum(bent - 30, 0)), .04, s.loop); low = V(0, 0, -1.8); T = deg(c('pack.turn')) @ turn(0, -tip, 0)          # a head that is thrown back pushes what sticks up out of the pack before it
        W['pack'] = hang('pack', 'chest', W['chest'][1] @ T); W['pack'] = (W['pack'][0] + mul(W['chest'][1], low - mul(T, low)) * (tip > .01)[:, None], W['pack'][1]); W['bag'] = hang('bag', 'hips', W['hips'][1] @ deg(c('bag.turn')))
        s.reach = {}
        for k, e in SIDES.items():
            f, leg, shin = f'foot_{k}', f'leg_{k}', f'shin_{k}'; p, R, r, limp = feet[k]; a = W['hips'][0] + mul(W['hips'][1], K.way('hips', leg)); ahead = unit(W['hips'][1][:, :, 0] * .9 + (rR @ turn(c(f + '.turn')[:, 0]))[:, :, 0] * 1.1)
            ahead = mul(rR @ turn(c(f'knee_{k}.out') * e) @ back(rR), ahead); down = unit(p - a); pole = ahead + W['hips'][1][:, :, 2] * .25
            j, far = hinge(a, p, K.far(leg, shin), K.far(shin, f), pole); s.reach[leg] = far
            if (j[:, 2] < THICK['shin']).any():                                          # the knee lies on the ground and not in it
                e0 = unit(pole - down * (pole * down).sum(-1, keepdims=True)); e1 = np.cross(down, e0); q = np.radians(np.arange(-120, 121, 5)); P = e0[:, None] * np.cos(q)[None, :, None] + e1[:, None] * np.sin(q)[None, :, None]; J, _ = hinge(np.broadcast_to(a[:, None], P.shape), np.broadcast_to(p[:, None], P.shape), K.far(leg, shin), K.far(shin, f), P)
                i, _ = cheapest(12 * np.maximum(THICK['shin'] - J[..., 2], 0) + .25 * (1 - np.cos(q)) + .02 * np.abs(q + .3 * e), .6 * (q[:, None] - q[None]) ** 2); z = smooth(q[i], .04); pole = e0 * np.cos(z)[:, None] + e1 * np.sin(z)[:, None]; j, _ = hinge(a, p, K.far(leg, shin), K.far(shin, f), pole)
            u1, u2 = unit(a - j), unit(j - p); side = np.cross(unit(pole - (pole * down).sum(-1, keepdims=True) * down), down)
            lie = lambda u, x, y: np.stack([np.cross(side, u), side, u], -1) @ turn(0, np.degrees(np.arctan2(K.way(x, y)[0], -K.way(x, y)[2])))
            W[leg] = (a, lie(u1, leg, shin)); W[shin] = (j, lie(u2, shin, f)); q = j + mul(W[shin][1], K.way(shin, f))
            droop = np.full(n, 20.)
            if limp.max() > .5:                                                          # a slack foot that lies on the ground gives way to it
                tip = [(q + mul(W[shin][1] @ turn(0, x, 0), V(1.9, 0, -.5)))[:, 2] for x in range(20, -61, -4)]; droop = smooth(20. - 4 * np.argmax(np.stack(tip, -1) > .1, -1), .05, s.loop)
            R = part_way(R, W[shin][1] @ turn(0, droop, 0), limp); W[f] = (q, R); W[f'toes_{k}'] = (q + mul(R, K.way(f, f'toes_{k}')), R @ turn(0, -r, 0))
        # hands and things hold on to each other: some rounds until all agree
        for k, e in SIDES.items():
            sh = f'shoulder_{k}'; W[sh] = hang(sh, 'chest', W['chest'][1]); rest = W[sh][0] + mul(W['chest'][1], V(1.5, 3. * e, -2.5)); W[f'hand_{k}'] = (rest, W['chest'][1]); W[HELD[k]] = (rest, W['chest'][1] @ K.turn[HELD[k]])
        on_it = lambda b: (W['weapon'][0] + mul(W['weapon'][1], s.lie[b]), W['weapon'][1])
        W['load'] = on_it('load')
        def held(name):
            first, then = s.holds[name]; p, R = first.world(W, n); free = isinstance(first, Loose); loose = np.full(n, float(free))
            for step_ in then:
                a, b, h, *way = step_; w = softer((s.t - a) / max(b - a, 1e-6)); q, Q = h.world(W, n); p = p + (q - p) * w[:, None]; R = R if isinstance(h, Loose) else np.where((w > 0)[:, None, None], Q, R) if free else part_way(R, Q, w); free = isinstance(h, Loose); loose = loose + (free - loose) * w          # a loose hand has no turn of its own from which or to which it would have to come
                if way: p = p + mul(W['chest'][1], np.asarray(way[0], float)) * (4 * w * (1 - w))[:, None]
            s.loose[name] = loose
            if name in s.loose and name.startswith('hand'): p = np.concatenate([p[:, :2], np.maximum(p[:, 2], THICK['hand'] * loose + .25 * (1 - loose))[:, None]], 1)
            return p, R
        s.loose = {'hand_l': np.zeros(n), 'hand_r': np.zeros(n)}
        for _ in range(rounds):
            for k in SIDES:
                h, g = f'hand_{k}', HELD[k]; lie = K.way(h, g)
                if h in s.holds: p, R = held(h); R = R @ back(K.turn[g]); W[h] = (p - mul(R, lie) * (1 - s.loose[h])[:, None], R)
                elif g in s.holds: p, R = W[g]; R = R @ back(K.turn[g]); W[h] = (p - mul(R, lie), R)
                if g in s.holds: W[g] = s.off_the_ground(*held(g)) if g == 'weapon' else held(g)
                else: W[g] = (W[h][0] + mul(W[h][1], lie), W[h][1] @ K.turn[g])
            W['load'] = held('load') if 'load' in s.holds else on_it('load')
        if 'pack' in s.holds: W['pack'] = held('pack')
        W['muzzle'] = on_it('muzzle')
        for k in SIDES: s.arm(W, k)
        s.follows = {}
        for b in K.names:
            if b not in W: W[b] = s.follows[b] = s.on_parent(W, b)          # what nothing here moves goes with its parent
        s.W = W; s.place_bones()
        return s
    def on_parent(s, W, b): K = SKELETON; q = K.parent[b]; r = W[q][1] @ back(K.turn[q]); return W[q][0] + mul(r, K.way(q, b)), r @ K.turn[b]
    def place_bones(s):
        """Each bone on the one it hangs on, out of where all are in the model. What goes with its parent does so too when somebody has moved that one since: the night vision on a helmet that he takes off."""
        K, W = SKELETON, s.W; s.local = {}
        for b, was in s.follows.items():
            if W[b] is was: W[b] = s.follows[b] = s.on_parent(W, b)
        for b in K.names:
            p, R = W[b]; q = K.parent[b]
            if q: p = mul(back(W[q][1]), p - W[q][0]); R = back(W[q][1]) @ R
            s.local[b] = (p, R)
        return s

    def off_the_ground(s, p, R):
        """What he holds stays above the ground: a long thing tips up about his hand, a box is lifted."""
        mine = s.t < s.about.get('gone', np.inf); ahead, behind, thick = s.lie['ends']; long, wide, deep = s.lie['box']
        for x in (ahead, behind):
            if not x: continue
            u = R[:, 2, 0]; most = np.clip((thick - p[:, 2]) / x, -.97, .97); lift = np.maximum((np.degrees(np.arcsin(most)) - np.degrees(np.arcsin(np.clip(u, -1, 1)))) * np.sign(x), 0) * mine
            if lift.max() > .1: lift = np.maximum(lift, smooth(lift, .05, s.loop)) * np.sign(x); side = np.cross(R[:, :, 0], V(0, 0, 1)); R = about(np.where(np.linalg.norm(side, axis=1, keepdims=True) > 1e-3, side, V(1, 0, 0)), lift) @ R
        if deep: low = np.min([mul(R, V(x, y, z))[:, 2] for x in (-long, long) for y in (-wide, wide) for z in (0, -deep)], 0) + p[:, 2]; need = np.maximum(.02 - low, 0) * mine; p = p + np.maximum(need, smooth(need, .05, s.loop))[:, None] * V(0, 0, 1)
        return p, R
    def settle(s):
        """Who falls lies upon the ground and not in it: lifts the hips, and the boots that carry him no more."""
        torn = s.holds['pack'][1][0][0] if 'pack' in s.holds else np.inf
        for _ in range(4):
            s.solve(); need = np.zeros(s.n); most = 0.; up = lambda x: np.maximum(x, smooth(x, .03))
            for b, at, r in TRUNK: p, R = s.W[b]; need = np.maximum(need, (r - (p + mul(R, V(*at)))[:, 2]) * (b != 'pack' or s.t < torn))
            s.add('hips.place', up(need), 2)
            for k in SIDES:
                p, R = s.W[f'foot_{k}']; low = np.maximum(-np.stack([(p + mul(R, q))[:, 2] for q in SOLE]).min(0), 0) * (s.of(f'foot_{k}.limp') > .02); s.add(f'foot_{k}.place', up(low), 2); most = max(most, low.max())
            if max(need.max(), most) < .03: break
        return s
    def arm(s, W, k):
        """Shoulder, elbow and the twist of the lower arm for a hand that is where it is. The elbow goes where wrist and lower arm are least bent, and it does not go through the body."""
        K, n, e = SKELETON, s.n, SIDES[k]; sh, a, f, h = (f'{b}_{k}' for b in ('shoulder', 'arm', 'forearm', 'hand')); C = W['chest'][1]; w, Rh = W[h]; l1, l2 = K.far(a, f), K.far(f, h); root = W[sh][0]; lie = K.way(sh, a)
        to = mul(back(C), w - root - mul(C, lie)) / (l1 + l2); own = s.of(sh); up = np.clip(4 + 16 * to[:, 2], -2, 26) + own[:, 0]; ahead = np.clip(14 * to[:, 0] - 9 * to[:, 1] * e - 2, -14, 24) + own[:, 1]
        up, ahead = smooth(up, .04, s.loop), smooth(ahead, .04, s.loop); R = C @ turn(-ahead * e, 0, up * e); W[sh] = (root, R); p = root + mul(R, lie); d = w - p; reach = np.linalg.norm(d, axis=1); s.reach[a] = np.maximum(reach - (l1 + l2) * .9995, 0); u = unit(d)
        # all ways round for the elbow
        m = 72; ang = np.arange(m) * 360. / m; want = mul(C, s.of(f'elbow_{k}')); e0 = unit(want - u * (want * u).sum(-1, keepdims=True)); e1 = np.cross(u, e0); cs, sn = np.cos(np.radians(ang)), np.sin(np.radians(ang))
        pole = e0[:, None] * cs[None, :, None] + e1[:, None] * sn[None, :, None]; A = np.broadcast_to(p[:, None], pole.shape); B = np.broadcast_to(w[:, None], pole.shape); j, _ = hinge(A, B, l1, l2, pole)
        turned = lambda j_, pole_, p_, w_: s.bent(j_, pole_, p_, w_, e)
        _, F = turned(j, pole, A, B); tw, bend, side = s.wrist(F, np.broadcast_to(Rh[:, None], F.shape), e); q = mul(back(C)[:, None], j - W['spine'][0][:, None]); near = np.hypot(q[..., 0] / 1.15, q[..., 1] / 1.75); own_w = np.maximum(s.of(f'elbow_{k}.own'), s.loose[h])[:, None]
        cost = (1 - own_w) * ((tw / 80) ** 2 + 8 * np.maximum(np.abs(tw) / 90 - 1, 0) + (bend / 60) ** 2 + (side / 45) ** 2) + 2 * np.maximum(q[..., 2] - 1.2, 0) + (1.1 + 8 * own_w) * (1 - cs[None]) + 12 * np.maximum(THICK['forearm'] - j[..., 2], 0) + 6 * np.maximum(1.25 - near, 0) * (q[..., 2] < 3.2) * (q[..., 2] > -2)
        gap = np.abs((ang[:, None] - ang[None] + 180) % 360 - 180); hop = np.minimum((gap / 9.) ** 2 * .05, 4) + np.where(gap > 60, 50, 0)
        i, _ = cheapest(cost, hop)
        if s.loop: i, _ = min((cheapest(cost, hop, x) for x in {int(i[n // 2]), int(i[0]), int(i[-1])}), key=lambda r: r[1])
        z = smooth(np.unwrap(np.radians(ang[i])), .09, False)
        if s.loop: r = np.unwrap(np.radians(ang[i])); z = smooth(r, .09, True) if abs(r[0] - r[-1]) < .01 else z
        P = e0 * np.cos(z)[:, None] + e1 * np.sin(z)[:, None]; j, _ = hinge(p, w, l1, l2, P); U, F = turned(j, P, p, w); W[a] = (p, U); W[f] = (j, F); end = j + mul(F, K.way(f, h)); Rh = part_way(Rh, F @ about((1, 0, 0), -14. * e) @ about((0, 1, 0), 25.), s.loose[h]); Rh, flat = s.lies(Rh, end, e, s.loose[h]); tw, bend, side = s.wrist(F, Rh, e); s.about.setdefault('_wrist', {})[k] = (tw, bend, side); tw = np.degrees(np.unwrap(np.radians(tw)))
        W[h] = (end, Rh); W[f'twist_{k}'] = (j + mul(F, K.way(f, f'twist_{k}')), F @ about((0, 1, 0), tw / 2))
        fist, index = (s.of(f'{b}_{k}') * (1 - .85 * flat) for b in ('fist', 'index')); curl = lambda a_: about((1, 0, 0), -a_ * e)
        for b, x, y in (('fist', fist, 78), ('index', index, 78)):
            W[f'{b}_{k}'] = (end + mul(Rh, K.way(h, f'{b}_{k}')), Rh @ curl(x * y)); W[f'{b}2_{k}'] = (W[f'{b}_{k}'][0] + mul(W[f'{b}_{k}'][1], K.way(f'{b}_{k}', f'{b}2_{k}')), W[f'{b}_{k}'][1] @ curl(x * 88))
        W[f'thumb_{k}'] = (end + mul(Rh, K.way(h, f'thumb_{k}')), Rh @ curl(fist * 42) @ about((0, 0, 1), fist * 12 * e))
    def lies(s, R, wrist, e, loose):
        """An empty hand that comes down to the ground lies on it with its palm or its back: its fingers do not go into it, and they do not stand up from it. Its turn, and how much its fingers lie stretched out because the palm is below."""
        u = R[:, :, 1] * e; most = np.clip((.28 - wrist[:, 2]) / FINGERS, -1, 1); need = np.degrees(np.arcsin(most) - np.arcsin(np.clip(u[:, 2], -1, 1))); lift = np.maximum(need, 0) * loose; lift = np.maximum(lift, smooth(lift, .04, s.loop)); lift = np.where(need < 0, np.maximum(need, -75) * soft((1.1 - wrist[:, 2]) / .45) * loose, lift); side = np.cross(u, V(0, 0, 1)); R = about(np.where(np.linalg.norm(side, axis=1, keepdims=True) > 1e-3, side, V(1, 0, 0)), lift) @ R
        u = R[:, :, 1] * e; near = soft((1.5 - wrist[:, 2]) / .8) * loose; z = R[:, :, 2]; palm = 1. if (near * z[:, 2]).sum() > 0 else -1.          # the side that is nearer to the ground while he lies: a hand on its edge falls over to it too
        to = unit(V(0, 0, 1) - u * u[:, 2:]) * palm; a = np.degrees(np.unwrap(np.arctan2((np.cross(z, to) * u).sum(-1), (z * to).sum(-1)))); a = a - 360 * np.round(a[near.argmax()] / 360); near = smooth(near, .04, s.loop); return about(u, a * near) @ R, near * (palm > 0)
    @staticmethod
    def bent(j, pole, a, b, e):
        """The turns of upper and lower arm: at rest the arm lies along y and bends ahead, about z."""
        u1, u2 = unit(j - a) * e, unit(b - j) * e; z = unit(np.cross(pole, u1)) * 1.; z = -z
        return np.stack([np.cross(u1, z), u1, z], -1), np.stack([np.cross(u2, z), u2, z], -1)
    @staticmethod
    def wrist(F, R, e):
        """How the hand is turned against the lower arm: twist about it, and how far it is bent towards the palm and towards the thumb. All from the position in which the thumb lies on the side to which the elbow bends."""
        q = quat(back(F).reshape(-1, 3, 3) @ R.reshape(-1, 3, 3)); tw = np.degrees(2 * np.arctan2(q[:, 1], q[:, 3])); tw = (tw + 180) % 360 - 180; S = about((0, 1, 0), tw); T = (back(F).reshape(-1, 3, 3) @ R.reshape(-1, 3, 3)); y = mul(back(S), (T)[..., :, 1]) * e; z = np.clip(y, -1, 1)
        g = F.shape[:-2]; return tw.reshape(g), np.degrees(np.arctan2(-z[:, 2], z[:, 1] * e)).reshape(g), np.degrees(np.arctan2(z[:, 0], np.hypot(z[:, 1], z[:, 2]))).reshape(g)
