# The flag of every building of the maps that players fight for: a yellow cloth with a black wrench, which says that here is something to be had, and below it on the same pole a cloth in the colour of whoever holds it, pale while nobody does. Each is a model of its own in the game, which waves it by three bones a cloth.
# One cloth for all five, in two sizes: `--state derrick` and so on, and `derrick_torn` for the one over a building that is nearly done: scorched, its free edge in rags and a hole burnt through.
from buildings.tech_parts import *

# For each: its size, the three bones of the upper cloth from the pole on, those of the lower one, where each cloth ends, and how high its middle hangs at the pole. The torn one of a building whose pole leans lies a little beside.
AT = {
    'derrick': (1., [(18.35, 16.62, 27.71), (16.8, 12.7, 26.51), (16.27, 9.04, 25.29)], [(18.35, 16.58, 18.8), (17.87, 12.38, 17.61), (16.1, 9.14, 16.99)], (16.5, 5.75), (13.95, 6.65), (27.3, 18.4)),
    'derrick_torn': (1., [(17.73, 16.57, 27.71), (16.19, 12.68, 26.53), (15.67, 9.05, 25.32)], [(17.73, 16.52, 18.89), (17.26, 12.36, 17.7), (15.5, 9.15, 17.09)], (15.9, 5.8), (13.4, 6.7), (27.3, 18.5)),
    'hospital': (1.265, [(18.05, 54.88, 78.8), (17.88, 49.54, 77.28), (16.63, 45.03, 75.74)], [(18.05, 54.82, 67.51), (18.16, 49.47, 65.99), (19.95, 45.14, 65.22)], (16.57, 40.8), (20.95, 41.4), (78.3, 67.)),
    'refinery': (1.265, [(34.04, 37.87, 37.14), (33.87, 32.53, 35.62), (32.62, 28.02, 34.08)], [(34.04, 37.81, 25.85), (34.15, 32.46, 24.34), (35.94, 28.13, 23.56)], (32.56, 23.8), (36.95, 24.4), (36.64, 25.35)),
    'pad': (1., [(15.46, 25.8, 27.71), (15.33, 21.58, 26.51), (14.35, 18.02, 25.29)], [(15.47, 25.75, 18.8), (15.55, 21.53, 17.61), (16.96, 18.11, 16.99)], (14.3, 14.7), (17.75, 15.), (27.3, 18.4)),
    'pad_torn': (1., [(15.45, 25.79, 27.71), (15.32, 21.61, 26.53), (14.35, 18.08, 25.32)], [(15.46, 25.75, 18.89), (15.54, 21.56, 17.7), (16.94, 18.17, 17.09)], (14.3, 14.8), (17.7, 15.1), (27.3, 18.5)),
    'repair': (1., [(-44.49, 23.35, 36.88), (-44.62, 19.13, 35.68), (-45.61, 15.57, 34.47)], [(-44.49, 23.3, 27.98), (-44.4, 19.08, 26.78), (-42.99, 15.66, 26.17)], (-45.66, 12.3), (-42.2, 12.6), (36.48, 27.58)),
    'repair_torn': (1., [(-44.47, 23.35, 37.05), (-44.6, 19.17, 35.86), (-45.58, 15.64, 34.66)], [(-44.46, 23.31, 28.22), (-44.38, 19.12, 27.03), (-42.98, 15.73, 26.42)], (-45.63, 12.35), (-42.2, 12.65), (36.66, 27.83)),
}
MODEL = {'derrick': 'zboderrick', 'hospital': 'zbhospital', 'refinery': 'zbrefinery', 'pad': 'zblndbay', 'repair': 'zbrprbay'}
REPLACES = {k + torn: [f'{m}_f{"e" * bool(torn)}'] for k, m in MODEL.items() for torn in ('', '_torn')}
CLOTH, INK, LONG, HIGH = rgb(236, 192, 34), rgb(30, 28, 26), 11.3, 7.

def spanner(u, v):
    """A wrench from the upper corner at the pole to the lower one that flies, both its jaws open: how much of it is at each place."""
    w = math.radians(-35); a, e = u * math.cos(w) + v * math.sin(w), -u * math.sin(w) + v * math.cos(w); on = step(.1, -.1, np.maximum(np.abs(e) - .62, np.abs(a) - 2.5))
    for s in (1, -1): p, q = s * a - 3.05, s * e; gap = np.maximum(np.abs(q * .94 - p * .34) - .68, .1 - (p * .94 + q * .34)); on = np.maximum(on, step(.1, -.1, np.maximum(np.hypot(p, q) - 1.6, -gap)))
    return on

def hung(b, names, bones, end, top, drop, k, paint, torn, seed, hole=None):
    """A cloth on the game's bones, tied along the pole. It falls by `drop` towards its free edge, its folds run from the upper corner at the pole, its lower corner hangs in a point. torn: in rags, with a `hole` burnt through at that row and column."""
    at = [V(*p) for p in bones]; line = np.array([p[:2] for p in at] + [V(*end)]); x = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; n, rows = 16, 7; g = np.random.default_rng(seed); out = V(*unit(V(line[-1, 1] - line[0, 1], line[0, 0] - line[-1, 0], 0)))
    smooth = lambda s: np.mean([[np.interp(np.clip(s + d, 0, x[-1]) , x, line[:, i]) for i in (0, 1)] for d in np.linspace(-.9, .9, 5) * k], 0).T; net = []
    for i, v in enumerate(np.linspace(-1, 1, rows)):
        far = 1 - .05 * (1 - v) / 2 - .02 * (i % 2) - (torn * (.02 + .17 * g.uniform() ** 1.3)); s = x[-1] * np.linspace(0, 1, n) * far; t = s / x[-1]; fall = (drop * t * (.6 + .4 * t) + .32 * t * t * (1 - v)) * k; wave = (.42 * np.sin(6.6 * t + .8 * (1 - v)) + .17 * np.sin(13 * t - 2.4 * v)) * np.minimum(t * 2.2, 1) * k
        net.append(np.c_[smooth(s), top + v * k * HIGH / 2 * (1 - .05 * t) - fall + 0 * s] + np.outer(wave, out))
    net = np.array(net); normal = men.normals(net, False); normal = normal * np.sign((normal @ out).sum()); hold = np.stack([np.interp(x[-1] * np.linspace(0, 1, n), [(x[i] + x[i + 1]) / 2 for i in range(3)], np.eye(3)[i]) for i in range(3)], -1); both = [grid(net, normal * m) for m in (1, -1)]
    if torn and hole:                                                    # what is round the hole is drawn to its rim
        mid = net[hole]; r = .8 * k; d = np.linalg.norm(net - mid, axis=2).ravel(); lost = d < r * .9
        for q in both: q.tri = q.tri[~lost[q.tri].any(1)]; used = np.unique(q.tri); rim = used[d[used] < r * 2.1]; way = q.at[rim] - mid; q.at[rim] = mid + way / np.linalg.norm(way, axis=1)[:, None] * (r + .55 * (d[rim] - r))[:, None]
    def skin(c):
        u = np.interp(-c.y, -np.interp(np.linspace(0, x[-1], 40), x, line[:, 1]), np.linspace(0, x[-1], 40)) / k; t = u * k / x[-1]; v = (c.z - top) / k + drop * t * (.6 + .4 * t); paint(c, u - LONG / 2, v); c.col = c.col * (1 + .13 * np.sin(6.6 * t + 1.4) + .07 * np.sin(13 * t - 2.4 * v / 3.5 + 1.2))[:, None] * (1 - .16 * step(1.1, .2, u))[:, None]; c.bare = c.all; c.rough[:] = .9
        if torn:
            smoke = step(.52, 1.02, t + .7 * (cloud(c.P, .32 / k, seed + 4, 3) - .5)); way = np.linalg.norm(c.P - net[hole], axis=1) / k + 1.5 * (cloud(c.P, .5 / k, seed, 3) - .5) if hole else smoke * 0 + 9; smoke = np.maximum(smoke, step(2.6, .9, way)); c.col = c.col * (1 - .7 * smoke)[:, None]; burnt = np.maximum(step(1.2, .85, way), step(.985, 1.03, t + .2 * (cloud(c.P, .6 / k, seed + 9, 2) - .5))); c.lay(burnt, rgb(34, 29, 26)); c.team = c.team * (1 - burnt)
        c.lies -= 1
    b.on(names[0]); b.add(both, skin, fine=1.6 / k); b.on('body'); b.without += names[1:]; b.cloths.append((names, at, [(q, np.tile(hold, (rows, 1))) for q in both])); b.cast.append([grid(np.array([net[i, ::3] + out * w for i, w in ((0, .03), (-1, .03))]), np.broadcast_to(out, (2, 6, 3))), grid(np.array([net[i, ::3] - out * .03 for i in (-1, 0)]), np.broadcast_to(-out, (2, 6, 3)))])

def yellow(c, u, v):
    """Faded by the sun, with a black wrench and a hem of black patches."""
    c.lay(c.all, CLOTH); blotch(c, 1.06, .92, .2, 4); c.lay(spanner(u, v), INK); rim = np.minimum(LONG / 2 - .1 - np.abs(u), HIGH / 2 - np.abs(v)); way = np.where(LONG / 2 - .1 - np.abs(u) < HIGH / 2 - np.abs(v), v + .58, u); corner = np.maximum(LONG / 2 - .1 - np.abs(u), HIGH / 2 - np.abs(v)) < .9; c.lay(step(.78, .66, rim) * step(.3, .36, np.abs((way / 1.16) % 1 - .5)) * ~corner, INK)
def whose(c, u, v):
    """Plain cloth in the colour of its army, sewn together of two lengths, with a hem."""
    c.lay(c.all, rgb(226, 226, 224), team=True); blotch(c, 1.05, .93, .22, 6); rim = np.minimum(LONG / 2 - .1 - np.abs(u), HIGH / 2 - np.abs(v)); c.col = c.col * (1 - .16 * band(.42, .56, rim, .07) - .1 * band(-.06, .06, v - .35, .1))[:, None]

def make(state='derrick'):
    torn = state.endswith('_torn'); k, high, low, end, last, (top, second) = AT.get(state) or AT[state[:-5]]; b = Building(metal(IRON), 'whole'); tank.SIZE = 512; b.look |= dict(dusty=0, rim=.06)
    hung(b, ['FLAG01A', 'FLAG01B', 'FLAG01C'], high, end, top, 2.1, k, yellow, torn, 5, (4, 10)); hung(b, ['HOUSECOLOR04', 'HOUSECOLOR02', 'HOUSECOLOR03'], low, last, second, .5, k, whose, torn, 8); return b
