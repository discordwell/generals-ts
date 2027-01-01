# The GLA's Stinger site: three bows of sandbags on a heap of earth, a camouflage net on four poles, crates of rockets in the middle. Three soldiers stand in it, whom the game puts there: round SOLDIERS nothing lies.
# states: whole, damaged, ruin
from buildings.gla_defense_parts import *

MODELS = dict(whole='', damaged='d', ruin='e')
REPLACES = {state: ['ubstingers' + (f'_{s + w}' if s + w else '') for w in ('', 's', 'n', 'ns')] for state, s in MODELS.items()}
SOLDIERS = [(14.2, 6.7), (6.6, -15), (-15, .4)]
BOWS = [([(-18, 16.5), (-22, 8), (-22.6, -3), (-20, -13), (-11.5, -19.5)], 7), ([(-2.5, 21), (8, 21), (17, 15.5), (21.6, 8), (23, -.5)], 7), ([(2.5, -22.3), (11, -20.5), (16.5, -16.5), (20.4, -11.5)], 7)]          # where the walls stand, and how many bags high
NET, TURN = V(0, .9), 10.                                                # its middle, how far it is turned
POLES = [(-14.6, -14.6), (14.6, -14.6), (14.6, 14.6), (-14.6, 14.6)]
# What is broken, most of it on the two sides that one sees when nobody has turned the site before building it: ahead and left. soot: (x, y, z, radius); bites: (x, y, radius), where bags are missing; poles: {number: how far it leans (x, y), how high it still is}; holes: (u, v, radius) in the net; rim: (where, how wide) its hem has gaps
CALM = dict()
HURT = dict(soot=[(16, 16, 1, 15), (-4, 3, 3, 9), (-21, 8, 4, 9), (21, -15, 2, 9), (4, 4, 20, 6)], bites=[(15.5, 16.5, 6.5), (-22, 6, 5)], poles={1: (.6, 3.2, 13.5), 3: (5., -1.5, 11.6), 0: (1.5, .8, 22.7)}, holes=[(.60, .42, .08), (.84, .72, .06), (.24, .34, .06)], rim=[(2.45, .16), (3.3, .12)])
RUIN = dict(soot=[(3, 3, 1, 16), (17, 15, 2, 12), (-21, 2, 3, 12), (9, -20, 3, 10), (21, -3, 4, 7)], bites=[(13, 18, 9.5), (-22, 4, 7), (12, -20, 6)], holes=[(.62, .30, .07), (.80, .66, .08), (.34, .55, .06)], rim=[(.58, .11), (1.62, .10), (2.35, .12), (3.45, .13)], fallen=True)
# The ruin: its poles, each from its foot to its tip. One still stands askew, high above the ring, with a torn point of the net on it: by that one knows it. One leans in, one lies on the crates, one is a stump
WRECKED = [((-12.6, -15.6, -.5), (-8.4, -17.6, 6.6)), ((17.4, -9.4, -.3), (-5.6, -11.8, 9.2)), ((14.2, 17.2, -.6), (7.4, 6.4, 14.6)), ((-12.4, 11.4, -1.), (-20.2, 13.4, 16.0))]


RIM = lambda way: 33.6 + 2.4 * (cloud(np.c_[np.cos(np.ravel(way)), np.sin(np.ravel(way)), 0 * np.ravel(way)], 1.7, 5, 3) - .5) * 2
def ground(x, y):
    """A flat heap: level inside, higher along the foot of the walls. Inside nowhere below 1.4: the map comes through what is lower, since it rises by steps of .625 under a building too"""
    x, y = np.asarray(x, float), np.asarray(y, float); P = np.c_[np.ravel(x), np.ravel(y), 0 * np.ravel(x)]; far = np.hypot(P[:, 0], P[:, 1]); way = np.arctan2(P[:, 1], P[:, 0]); rim = RIM(way) - 6
    wall = np.zeros(len(P))
    for path, _ in BOWS:
        q = rounder(path); near = np.min([np.hypot(*(P[:, :2] - a - np.clip(((P[:, :2] - a) @ (e - a)) / ((e - a) @ (e - a)), 0, 1)[:, None] * (e - a)).T) for a, e in zip(q, q[1:])], 0); wall = np.maximum(wall, np.exp(-(near / 3.9) ** 2) * np.where(far > 20, 1, .6))
    return np.reshape((1.62 + 1.9 * wall + .5 * (cloud(P, .18, 7, 2) - .5)) * step(rim + 1, rim - 5, far) - 1.9 * step(rim - 2.5, rim + 1, far), np.shape(x))
def canopy(hurt):
    """Where the net hangs: f(u, v) -> places"""
    a = math.radians(TURN); R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]); moved = [(0, 0, 0)] * 4
    for i, (dx, dy, high) in hurt.get('poles', {}).items(): moved[i] = (dx, dy, high - 24.6)
    def fallen(u, v):
        u, v = np.clip(u, -.01, 1.01), np.clip(v, -.01, 1.01); tip = V(-19.2, 12.9, 13.2); x, y = (u - .5) * 28.5, (v - .5) * 28.5; x, y = np.c_[x, y] @ R.T @ (1, 0), np.c_[x, y] @ R.T @ (0, 1) + .6; n = cloud(np.c_[u * 9, v * 9, u * 0], .45, 8, 2) - .5
        z = 2.5 + 4.2 * n + 5.2 * np.exp(-((x - .6) / 7.5) ** 2 - ((y - 1.) / 9.) ** 2) + 3.4 * np.exp(-((x - 8.5) / 4.) ** 2 - ((y - 7.5) / 4.5) ** 2); far = np.hypot(1.0 * u, 1 - v); pull = np.exp(-(far / .33) ** 1.3); q = np.c_[x, y, z]; return q + (tip - q) * (pull * (1 - .12 * np.sin(np.pi * np.clip(far / .5, 0, 1)) * np.sin(4 * np.arctan2(u, 1 - v + 1e-6)) ** 2))[:, None]          # it lies over crates and earth, and runs up to the pole that still stands
    def lay(u, v):
        u, v = np.clip(u, -.01, 1.01), np.clip(v, -.01, 1.01); s, t = 4 * u * (1 - u), 4 * v * (1 - v); w = np.stack([(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v]); q = np.stack([(u - .5) * 32.4 * (1 - .05 * t), (v - .5) * 32.4 * (1 - .05 * s)], -1) + sum(np.outer(w[i], moved[i][:2]) for i in range(4)); z = 24.6 - 3.9 * (s + t) + 1.9 * s * t + sum(w[i] ** 1.7 * moved[i][2] for i in range(4)) + .5 * (cloud(np.c_[u * 9, v * 9, u * 0], .5, 3, 2) - .5)
        return np.c_[q @ R.T + NET, z]
    return fallen if hurt.get('fallen') else lay
def crates(b, hurt):
    """Rockets in the middle: crates, tubes laid over them, boxes in the army's colour"""
    z = 1.; black = .25 * bool(hurt); fallen = bool(hurt.get('fallen'))
    b.crate((-2.2, -5.2, z), (5.6, 4.6, 3.9), 12); b.crate((3.4, 7.4, z), (5.2, 5.2, 4.1), -24); b.crate((-2.6, 7.2, z), (4.6, 4.4, 3.6), 8)
    if not fallen: b.crate((3.1, 7.1, z + 4.1), (4.4, 4.2, 3.8), -12); [rocket(b, p, q, .78, c) for p, q, c in (((-6.6, -4.0, 5.7), (4.6, -6.0, 5.7), OLIVE), ((-5.6, -6.0, 5.7), (4.4, -3.4, 7.0), OLIVE * .8))]
    else: b.crate((8.8, 1.2, z + .4), (4.4, 4.2, 3.8), 31); rocket(b, (-7, 2.4, 2.0), (2.2, 6.0, 5.4), .78); rocket(b, (4, -9.5, 2.), (-5.5, -8, 2.2), .78, OLIVE * .8)
    [ammo(b, p, t, size, tilt, black) for p, t, size, tilt in (((4.9, -1.4, z), 38, (3.6, 2.9, 2.5), None), ((9.6, -7.4, z), -28, (3.6, 2.9, 2.5), None), ((-16.8, 6.2, z + .4), 64, (3.6, 2.9, 2.5), None), ((-8.4, -12.4, z + .1), 15, (3.2, 2.7, 2.2), None))[2 * fallen:]]
    if fallen: ammo(b, (15.5, -3.6, z), 70, tilt=(0, 24), burnt=.5)
def poles(b, hurt):
    a = math.radians(TURN); moved = hurt.get('poles', {}); b.poles = WRECKED if hurt.get('fallen') else []; R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
    if hurt.get('fallen'): [b.tube([foot, (V(*foot) + V(*tip)) / 2, tip], [.52, .48, .40], lambda c, i=i: (planks(TIMBER * (1.15, .9, .8, 1.15)[i], 1.2)(c), c.lay(.9 * step(.50, .60, cloud(c.P, .22, 3 + i, 3)), ASH)), 6, fine=.7) for i, (foot, tip) in enumerate(WRECKED)]; return
    for i, p in enumerate(POLES):
        x, y = R @ V(*p) + NET; dx, dy, high = moved.get(i, (.6 * np.sign(p[0]), .5 * np.sign(p[1]), 24.6)); top = V(x + dx, y + dy, high + 1.5); foot = V(x - .3 * np.sign(x), y - .3 * np.sign(y), -.5)
        if np.linalg.norm(top - foot) > 29: top = foot + unit(top - foot) * 29
        b.poles.append((foot, top)); b.tube([foot, (foot + top) / 2, top], [.46, .42, .36], lambda c: (planks(TIMBER * 1.15, 1.2)(c), c.lay(band(22.6, 23.7, c.z, .1), ROPE)), 6, fine=.7)
ROPE = rgb(190, 172, 126)
def trodden(c):
    """Inside it is darker: many feet, and the shade of the net"""
    far = np.hypot(c.x, c.y); m = step(21, 15, far + 5 * (cloud(c.P, .2, 31, 2) - .5)); c.col = c.col * (1 - .20 * m)[:, None]; c.lies -= .2 * m

def make(state='whole'):
    lighter_pictures(82); hurt = dict(whole=CALM, damaged=HURT, ruin=RUIN)[state]; b = Building(clay(), state, hidden=['PLANE01', 'OILTANK01']); b.soot = list(hurt.get('soot', [])); b.look |= dict(bright=dict(whole=.95, damaged=.83, ruin=1.)[state]); fallen = bool(hurt.get('fallen')); bites = hurt.get('bites', []); lay = canopy(hurt)
    at = lambda x, y: float(ground(x, y)); burnt = lambda c: (trodden(c), fading(c, RIM), hurt and cinders(c, [(x, y, r * .8) for x, y, z, r in b.soot if z < 5])); dirt = soil(more=burnt); earth(b, ground, (-33, 33), (-33, 33), 2.2, paint=dirt, fine=.9); apron(b, dirt, 37, RIM, 21.); clods(b, at, RIM, 60, (.8, 2.0), (.78, 1.04))
    def left(x, y): d = min([math.hypot(x - q[0], y - q[1]) / q[2] for q in bites] or [9.]); return 9. if d > 1.15 else (1.2 if fallen else 2.4) + 7 * max(d - .55, 0)
    for i, (path, rows) in enumerate(BOWS): sacks(b, path, lambda t, rows=rows: rows if .2 < t < .78 else rows - 1, at, seed=3 + i, left=left, rake=.27)
    if hurt: loose(b, [(x + r * .8 * math.cos(a), y + r * .8 * math.sin(a), 57 * a) for x, y, r in bites for a in np.arange(3 if not fallen else 5) * 1.9 + x], at)
    lay_sacks(b); crates(b, hurt); poles(b, hurt); holes = hurt.get('holes', [])
    rough = lambda u, v: 6.8 * (cloud(np.c_[np.ravel(u) * 30, np.ravel(v) * 30, np.ravel(u) * 0], .33, 9, 2).reshape(np.shape(u)) - .5); men_ = lambda u, v: np.min([np.hypot(*(lay(np.ravel(u), np.ravel(v))[:, :2] - q).T) for q in SOLDIERS], 0).reshape(np.shape(u)) - 3.4; torn = (lambda u, v: np.minimum(np.min([(np.hypot(u - x, v - y) - r) * 30 for x, y, r in holes], 0) - rough(u, v), men_(u, v) if fallen else 9.)) if hurt else None          # where it has come down it is open round each soldier
    rim = (lambda t: min(abs((t - q + 2) % 4 - 2) - w for q, w in hurt['rim'])) if hurt else None
    net(b, lay, torn=torn, rim=rim, burnt=(.6 if not fallen else .4) if hurt else 0., both=bool(hurt), open_=.66 if fallen else .8, **(dict(clean=1., hem=1.8, rags=.62, colours=[rgb(84, 106, 34), rgb(128, 124, 50), rgb(54, 56, 30), rgb(150, 128, 74)]) if fallen else {})); net_cast(b, lay); [torn_cast(b, [(b_[0], b_[-1])], thick=.35) for b_ in b.poles]
    for path, rows in BOWS:
        q = rounder(path, 1)
        for p, e in zip(q, q[1:]): h = min(left(*((p + e) / 2)), rows) * 1.36 + 1.4; d = unit(e - p); o = V(-d[1], d[0]) * 1.3; b.casts([p + o, p - o, e - o, e + o], (0, h))
    if not fallen: b.round([(0, 0), (.2, .6), (1.3, .55), (1.7, .2), (1.75, 0)], put((0, .6, 18.1 if not hurt else 17.4), UP), lambda c: (metal(IRON, 3)(c), c.lay(step(1.3, 1.1, c.a), rgb(40, 34, 32)), setattr(c, 'bare', c.all), setattr(c, 'glow', c.glow + np.outer(step(1.3, 1.1, c.a), (.7, .12, .07)))), 9, w=.08)
    return b
