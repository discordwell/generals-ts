# The radar of America's command center, a model of its own in the game: a tower of steel that stands in the pit before the hall, and on it the large grey dish that turns (RADARDISH). By this dish people know the house from afar.
from buildings.command_usa import *

EVENLY = False
REPLACES = {'whole': ['abbtcmdhq_ac'], 'damaged': ['abbtcmdhq_acd'], 'ruin': ['abbtcmdhq_ace']}
AT, HUB, TURN, PITCH = (30.05, -49.1), (30.11, -49.97, 58.44), 50.2, 61.3    # the tower's middle; where the dish turns; where it looks at rest
WHITE, RED = rgb(199, 198, 189), rgb(255, 60, 40)

HOLES = {'whole': [], 'damaged': [(.3, .96, .24)], 'ruin': [(.1, .56, .36), (.24, .86, .24), (-.5, -.34, .1), (-.7, .3, .08)]}   # where a shell went through the bowl, across, up and how large, in parts of its radius

def dish(b, M, r, deep, state):
    """Front and back of the bowl, in panels; broken: a shell went through it, the steel round the hole is torn, bent and burnt black, and soot lies far round it"""
    hurt = state != 'whole'; rows, cols = (7, 28) if not hurt else (14, 60); t = np.linspace(.07, 1, rows)[:, None]; a = np.linspace(0, 2 * np.pi, cols + 1)[None]; g = np.random.default_rng(8); u, v = t * np.cos(a), t * np.sin(a)
    def away(u, v, wild=.0):
        """How far a place lies from the nearest hole, in radii of it: its edge is at 1, and ragged"""
        d = np.full(np.shape(u), 9.)
        for k, (x, y, w) in enumerate(HOLES[state]): q = np.arctan2(v - y, u - x); d = np.minimum(d, np.hypot(u - x, v - y) / w * (1 + .24 * np.sin(3 * q + k) + .2 * np.sin(5 * q + 2 * k) + .16 * np.sin(11 * q)))
        return d + wild
    q = away(u, v); gone = q < 1; near = (q >= 1) * (q < 1.5); jolt = lambda w: np.c_[(w * g.uniform(-1, 1, (rows, cols))), np.zeros(rows)] * near; u, v = u + jolt(.05), v + jolt(.05); dent = 2.2 * hurt * t ** 2 * np.exp(-((np.angle(np.exp(1j * (a - 3.9)))) / .45) ** 2) + jolt(.9) + near * .5
    P = np.stack([deep * r * (u * u + v * v) - dent, r * u, r * v], -1); N = unit(np.stack([0 * u + 1., -2 * deep * u, -2 * deep * v], -1)); whole = (gone[:-1, :-1].astype(int) + gone[1:, :-1] + gone[:-1, 1:] + gone[1:, 1:] < 2).ravel()
    def fire(c): q = away(c.b / r, c.c / r, 1.1 * (cloud(c.P, .35, 9, 3) - .5)) if hurt else c.all * 9; c.lay(.6 * step(3.4, 1.8, q), rgb(74, 62, 50)); c.lay(.97 * step(2.5, 1.4, q), SOOT * .4)
    def panels(c):
        """Rings of plates, each ring with more of them, no two beside each other alike; dull, and darker where rain runs down"""
        q, way = np.hypot(c.b, c.c) / r, np.arctan2(c.c, c.b) / 2 / np.pi; edges = V(0, .3, .47, .64, .81, 1.02); i = np.clip(np.searchsorted(edges, q, 'right') - 1, 0, 4); many = V(5, 9, 12, 16, 20)[i]; u = (way + .5 + .137 * i) * many; tone, other, *_ = chance(np.c_[i, np.floor(u) % many, i * 0 + 3], 6)
        metal(WHITE)(c); c.col = c.col * (.8 + .26 * tone - .24 * (other > .78))[:, None]; gap = np.minimum(np.abs(u % 1 - np.round(u % 1)) / many * 2 * np.pi * q * r, np.min([np.abs(q - e) for e in edges[1:-1]], 0) * r); c.col = c.col * (1 - .34 * np.exp(-(gap / .13) ** 2))[:, None]; c.lay(.3 * step(.5, .68, cloud(np.c_[way * 14, q * 1.2, q * 0], 1., 5, 2)), rgb(96, 88, 74)); c.lay(.6 * step(1 - .7 / r, 1 - .42 / r, q), STEEL * .9); c.lies -= .7; fire(c)
    for k, paint in ((1, panels), (-1, lambda c: (metal(rgb(178, 180, 174))(c), joints(c, (2 * np.pi / 14, np.arctan2(c.c, c.b), 0), dark=.3, wide=.04), fire(c)))):
        sh = grid(P - V(0 if k > 0 else .35, 0, 0), N * k); sh.tri = sh.tri[np.r_[whole, whole]]; b.add([sh], paint, M, fine=1. if k > 0 else .6)

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(steel, state, pages=1); fires = {'whole': [], 'damaged': [(30, -49, 30, 6, 2), (32, -47, 60, 4.2, 1), (40, -41, 73, 4, 1), (28, -52, 4, 5, 2)], 'ruin': [(30, -49, 26, 9, 2), (33, -46, 64, 9, 1), (30, -49, 6, 7, 2), (30, -49, 50, 6, 1.5)]}[state]; b.look |= {'whole': {}, 'damaged': dict(bright=1.06), 'ruin': dict(bright=1.24)}[state]
    x, y = AT; pale, dark = rgb(172, 176, 174), rgb(92, 98, 102)
    # A dark core with a ladder, round it the legs and crossed bars, wide below and narrow above
    b.stack([(x + 1.9 * p, y + 1.9 * q) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 0), (52, .3)], lambda c: (c.lay(c.all, rgb(52, 56, 60)), joints(c, (3, c.z, 0), dark=.3, wide=.3)), fine=.5)
    for s in (1, -1):
        for t in (1, -1): b.box((x + 4.6 * s - 1.1, x + 4.6 * s + 1.1), (y + 4.6 * t - 1.1, y + 4.6 * t + 1.1), (-.5, 2), wall)
    b.truss((x, y, 1), (x, y, 35.4), 9.4, 9.4, 4, .52, pale); b.truss((x, y, 35.4), (x, y, 41), 9.4, 5.8, 1, .5, pale); b.truss((x, y, 41), (x, y, 52.4), 5.8, 5.8, 2, .46, pale)
    for z, r in ((35.2, 5.3), (52.2, 3.5)): b.box((x - r, x + r), (y - r, y + r), (z, z + .8), dark, w=.2)
    lamp = lambda c: (c.lay(c.all, rgb(170, 40, 30)), c.__dict__.update(glow=c.glow + RED))
    for s in (1, -1): b.box((x + 5 * s - .45, x + 5 * s + .45), (y + 5 * s - .45, y + 5 * s + .45), (36, 37.1), lamp, w=.15)
    b.round([(0, 2.5), (3.4, 2.1), (4.2, 1.6), (5.6, 1.6)], put((*HUB[:2], 52.6), UP), dark, 12, w=.2)
    # The dish, on the game's bone: hub, ribs behind it, the feed on three legs and the long needle
    b.on('RADARDISH'); M = put(HUB, turned(('y', -PITCH), ('z', TURN))); deep, r = .53, 11.5; b.round([(-.9, 0), (-.9, 1.5), (1, 1.9), (3.2, 3.6), (3.6, 0)], M, dark, 12, w=.2)
    C = M @ put((3, 0, 0)); dish(b, C, r, deep, state)
    for a in np.radians(np.arange(6) * 60 + 30): q = [(deep * r * t * t - .5, r * t * math.cos(a), r * t * math.sin(a)) for t in ((.28, .55, .82) if not (ruin and 1 < a < 2) else (.18, .22, .26))]; b.tube(move(C, np.array(q)), .34, dark, 4, fine=.4)
    tip = move(C, V(8.6, 0, 0)[None])[0]; [b.rod(move(C, V(deep * r * .55, r * .74 * math.cos(a), r * .74 * math.sin(a))[None])[0], tip, .24, dark, 4) for a in np.radians((90, 210, 330))[1 if ruin else 0:]]
    b.round([(.2, 1.1), (1.6, .55), (7.4, .5), (7.6, 1.1), (9.4, 1.1), (9.8, .5)], C, pale, 10, w=.15, fine=.6); b.tube(move(C, np.array([(9.6, 0, 0), (20, 0, 0), (29, 2.5 * hurt, 0)])), [.42, .34, .22], pale, 5, fine=.4); b.on('body')
    if hurt:
        for p in b.pieces: p.paint = scorched(p.paint, fires, .2 if not ruin else .35, .3, cell=5.5)
    return b
