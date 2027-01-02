# The net below a Chinook that fetches supplies: avchinook_a hangs there full while it flies, avchinook_a1msh is let down on the stock, filled and pulled up again, or opens at the supply centre and lets the goods fall.
# The game moves rope, net, the two halves of its bottom and the goods by bones of their own.
from things.hung import after
from things.things import *

HEMP, CORD = rgb(206, 138, 92), rgb(208, 112, 60)
UPPER, RING = V(0, -.1, -11), -51.5
AROUND, HIGH = 20, 1.75         # so many cords run down it, and so far lie those apart that go round it
def width(z): t = np.clip((-11 - z) / 38.5, 0, 1); low = np.clip((-50. - z) / 3, 0, 1); return .3 + 3.45 * t - .25 * low, .3 + 5.2 * t - .4 * low
HALF = [put((0, -.3, 0)), put((0, -.3, 0), turned(('z', 180)))]          # two halves of one picture

def knotted(c, u, w, wide, high, half=.17):
    """Cords knotted into squares: what lies between them one sees through. u, w: across and along, whole numbers at a cord. wide, high: how far apart they lie."""
    a, b = np.abs(u - np.round(u)) * wide, np.abs(w - np.round(w)) * high; half = np.minimum(half, .2 * wide); d, knot = np.minimum(a, b), np.hypot(a, b); c.lay(c.all, CORD * (1 - .42 * step(half * .2, half, d))[:, None]); c.col = c.col * (.9 + .2 * np.sin(c.z * 6. + u * 9))[:, None]
    c.team = step(-.05, .05, np.minimum(d - half, knot - half * 2.)); c.rough[:] = .95; c.lies -= 1

def rope(z0, z1, r=.3):
    def paint(c): t = np.sin(c.a * 5.2 + np.arctan2(c.c, c.b)); c.lay(c.all, HEMP * (.95 + .1 * t)[:, None]); c.rough[:] = .95; c.lies -= 1
    return lathe([(0, r), (z1 - z0, r)], 6, 0.), paint, put((.05, -.05, z0), UP)

def goods(v):
    """Two large crates that fill the foot of the net, and what was thrown in on top of them."""
    def box(a, b, c, x, y, z, turn, paint, tip=0): v.add(block(a, b, c, .14), paint, put((x, y, z), turned(('z', turn), ('x', tip))))
    v.on('BOX01'); box(5.3, 4.4, 4.1, -.1, -2.4, -50.4, 2, timber((2.65, 2.2, 2.05), rgb(214, 172, 112), wide=.6, board=.95)); box(5., 3.9, 3.2, .1, 2., -50.4, -3, timber((2.5, 1.95, 1.6), rgb(168, 168, 118), rgb(206, 206, 154), wide=.5, board=.9, seed=4))
    box(3.2, 2.8, 2.5, .3, -2., -46.3, 24, timber((1.6, 1.4, 1.25), rgb(190, 148, 96), wide=.42, board=.8, seed=7)); v.add(sack(4., 2.5, 2.2, 3), lambda c: kit.cloth(c, rgb(190, 178, 128)), put((-.1, 2.3, -46.2), turned(('z', 12)))); v.add(sack(3.4, 2.2, 1.9, 5), lambda c: kit.cloth(c, rgb(232, 212, 160)), put((-1.5, .1, -46.), turned(('z', 76), ('x', 12))))

def net(let_down):
    def make():
        parts = ['NETROPE01'] if not let_down else [f'NETROPE{i:02d}' for i in range(1, 9)]; v = Thing(size=256, holes=True, moving=('body', 'NET', 'BOX01', 'NETFLAP01', 'NETFLAP02', *parts), side=.8, deep=.5, rim=.2, dusty=0., snow=0.)
        square = lambda a, z: (lambda p: (np.sign(np.cos(a)) * np.abs(np.cos(a)) ** p, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** p))(.95 - .45 * np.clip((-11 - z) / 30, 0, 1)); a = np.linspace(0, np.pi, 11); rows = []          # round at the rope, four-cornered at the foot
        for i, z in enumerate((-11., -15., -20., -26., -32., -38., -43., -47., -50., -53.)): x, y = width(z); u, w = square(a, z); sag = .22 * np.sin(4 * a + i * 1.1) * (i > 2) * (i < 9); rows.append(np.c_[u * (x + .5 * sag), w * (y + sag), np.full(len(a), z) + .35 * np.cos(2 * a + i) * (1 < i < 9)])
        def round_light(sheets):          # a cord is round, so it takes its light from above on every side of the net
            for sh in sheets: sh.normal = unit(.7 * sh.normal + V(0, 0, .6))
            return sheets
        def cords(c): w = np.arctan2(c.b / 1.45, c.a) * AROUND / 2 / np.pi; x, y = width(c.z); knotted(c, w + .12 * np.sin(c.z * .9 + 2 * np.round(w)), c.z / HIGH + .1 * np.sin(w * 2.1), np.pi * (x + y) / AROUND * 1.1, HIGH)
        v.on('body' if let_down else 'NET'); v.add(round_light(soft(np.array(rows))), cords, HALF)
        b = np.linspace(0, np.pi, 9); x, y = width(-53.); u, w = square(b, -53.); v.each(('NETFLAP02', 'NETFLAP01'), v.add, round_light(soft(np.array([np.c_[u * x * (.35 + .65 * k), w * y * k, -53. - 1.7 * (1 - k ** 2) + 0 * b] for k in (.02, .5, 1.)]))), lambda c: knotted(c, c.a / 1.7, c.b / 1.7, 1.7, 1.7), HALF)          # the bottom, open along its middle
        ropes = [(-16.2, 9.2)] if not let_down else [(.1, 7.3), (1., 8.3), (-15.7, -8.1), (-6.2, 1.1), (-13.4, -6.2), (.1, 7.4), (0., 7.3), (2.6, 9.8)]
        for name, (z0, z1) in zip(parts, ropes): sheets, paint, at = rope(max(z0, -11.6) if not let_down else z0, z1); v.on(name); v.add(sheets, paint, at, fine=.7)
        goods(v)
        ring = {'BONE01': (-4, 4.5), 'BONE02': (-.5, 5), 'BONE03': (2.5, 4.5), 'BONE07': (3, -.5), 'BONE04': (2, -5), 'BONE05': (-.5, -5.5), 'BONE06': (-3, -5), 'BONE08': (-4.5, -.5)}; joints = {'ROOTTRANSFORM': ((0, 0, 0), None), 'DUMMY02': ((0, -.5, -23), 'ROOTTRANSFORM'), **{k: ((x, y, RING), 'ROOTTRANSFORM') for k, (x, y) in ring.items()}}
        def held(P):
            t = np.clip((-11.5 - P[:, 2]) / 37.5, 0, 1); far = np.stack([np.hypot(P[:, 0] - x * t, P[:, 1] - y * t) for x, y in ring.values()], 1); w = 1 / (far + .25) ** 3; w /= w.sum(1, keepdims=True); return {'DUMMY02': 1 - t} | {k: w[:, i] * t for i, k in enumerate(ring)}
        v.after = after(joints, {'body': held}) if let_down else after(); return v
    return make
ALL = dict(avchinook_a=net(False), avchinook_a1msh=net(True))
