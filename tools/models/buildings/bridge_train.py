# The railway bridge (docs/buildings.md, "Bridges"): an arched girder of steel on both sides of one track, on legs that stand against the banks. It is a thing of the map and no road: where it falls in a mission, each bar has the name of the game's bar that
# moves there, and goes with it.
from functools import partial
from buildings import bridge_steel
from buildings.bridge_steel import *

REPLACES = dict(whole=['cmtbridge_a1'], ruin=['cvtraincrsh'])
CRASH, TRAIN = put((-8.47, 0, 0)), ['box14', 'box32', 'box110', 'box111', 'mesh26', 'mesh28', 'ngon02']          # the film in which it falls with a train on it has a model of its own: there it stands a little to one side, and the train stays the game's
STEEL, PLATE, WOOD_ = rgb(54, 64, 71), rgb(80, 88, 93), rgb(98, 86, 70)
bars = partial(bridge_steel.bars, sharp=True)
BAY, SIDES = 38.1, (-16.6, 17.4)
TOP = {0: 65.6, 1: 64.2, 2: 61.2, 3: 54., 4: 43.}                         # of the arch, at each post from the middle on
def who(x, y, kind):
    """The game's name of the bar that stands there, or that of all that stays. kind: 'top', 'post', 'slant', 'across', 'deck'; x: its middle"""
    left = y < 0; bay = math.floor(x / BAY)
    if kind == 'deck': return 'MESH20' if -75 < x < -48.8 else 'OBJECT01' if -48.8 <= x < 0 else 'MESH01' if 0 <= x < 48.8 else 'OBJECT02' if 48.8 <= x < 75 else 'BOX03'
    if kind == 'top': return {(-2, 0): 'MESH13', (-2, 1): 'MESH23', (-1, 0): 'MESH12', (-1, 1): 'MESH10', (0, 0): 'MESH06', (0, 1): 'MESH07', (1, 0): 'MESH24', (1, 1): 'MESH16'}.get((bay, left), 'BOX03')
    if kind == 'slant': return {(-2, 0): 'MESH21', (-2, 1): 'MESH22', (-1, 0): 'MESH10', (-1, 1): 'MESH11', (0, 0): 'MESH08', (0, 1): 'MESH05', (1, 0): 'MESH25', (1, 1): 'MESH19'}.get((bay, left), 'BOX03')
    at = round(x / BAY)
    if kind == 'post': return {(-1, 0): 'MESH14', (-1, 1): 'MESH02', (0, 0): 'MESH10', (0, 1): 'MESH09', (1, 0): 'MESH18', (1, 1): 'MESH17'}.get((at, left), 'BOX03')
    return {-1: 'MESH03', 0: 'MESH03', 1: 'MESH15'}.get(at, 'BOX03')

def make(state):
    b = Bridge(iron(STEEL, rust=.3), (-195.2, -BAY, BAY, 195.3), state, size=.55); b.without += ['mesh03', 'mesh10', 'mesh15', 'mesh23', 'box03'];
    if state == 'ruin': b.keep, on = TRAIN, b.on; b.on = lambda part: on(part, lean=CRASH); b.on('body')
    steel, dark = iron(STEEL, rust=.3), iron(STEEL * .8, rust=.4); top = lambda i: TOP[abs(i)]; b.look |= dict(dusty=0.)
    def track(c):
        """A plate with sleepers on it, dark with oil between the rails"""
        y = c.y - .5; c.lay(c.all, PLATE, .7); c.col = c.col * (1 + .24 * (cloud(c.P, .07, 3, 2) - .5))[:, None]; joints(c, (9.52, c.x, 0), dark=.3); rivet = np.hypot(c.x % 3 - 1.5, np.minimum(np.abs(np.abs(y) - 16.6), np.abs(np.abs(y) - 9.4))); c.col = c.col * (1 - .3 * np.exp(-(rivet / .26) ** 2))[:, None]
        u = c.x % 4.76 - 2.38; on = step(6.9, 6.6, np.abs(y)) * step(1.25, 1.05, np.abs(u)); who_ = chance(np.floor(c.x / 4.76), c.x * 0, seed=4); c.lay(step(7.6, 7.2, np.abs(y)), rgb(50, 46, 41)); c.lay(on, WOOD_); c.col = np.where(on[:, None] > .5, c.col * (.78 + .44 * who_ + .3 * (cloud(c.P * V(1, .1, 1), 1.2, 6, 2) - .5))[:, None], c.col * (1 + .5 * (cloud(c.P, .9, 8, 2) - .5) * (np.abs(y) < 7.4))[:, None]); c.lay(.35 * np.exp(-(y / 2.) ** 2), SOOT); c.lay(.5 * step(.56, .8, cloud(c.P, .3, 9, 3)) * (np.abs(y) > 7.5), RUST)
    cuts = [-195.2, -75, -48.8, 0, 48.8, 75, 195.3]
    for x0, x1 in zip(cuts, cuts[1:]):
        b.on(who((x0 + x1) / 2, 0, 'deck')); b.hull([(x0, -4.9), (x1, -4.9), (x1, -.9), (x0, -.9)], (-18.5, 19.), dark, fine=.5); pieces = [(x0, x1)] if x1 - x0 < 70 else [(x0, (x0 + x1) / 2), ((x0 + x1) / 2, x1)]
        [b.add([panel(put((0, 0, -.35)), [(a, -18.5), (e, -18.5), (e, 19.), (a, 19.)])], track, fine=1.2) for a, e in pieces]; [b.add(stick([(x0, .5 + y, .2), (x1, .5 + y, .2)], .8, 1.), iron(rgb(150, 148, 146), 99., .12), fine=.8) for y in (-3.6, 3.6)]; [b.add(stick([(x0, y, .2), (x1, y, .2)], 1.1, 1.6), steel, fine=.8) for y in (-18.2, 18.7)]
    for i in range(-4, 5):
        x = i * BAY
        for y in SIDES: b.on(who(x, y, 'post')); bars(b, [((x, y, -1), (x, y, top(i)))], 1.9, steel); b.add(solid([[(x + u * 2.5, y + v, top(i) + w) for u, w in ((-1, -2.6), (1, -2.6), (1, 1.2), (-1, 1.2))] for v in (-1.3, 1.3)], .1), steel, fine=.5)
        b.on(who(x, 0, 'across')); bars(b, [((x, SIDES[0], top(i)), (x, SIDES[1], top(i))), ((x, SIDES[0], top(i) - 7.4), (x, SIDES[1], top(i) - 7.4))], 1.7, steel); n = 4; w = (SIDES[1] - SIDES[0]) / n; bars(b, [((x, SIDES[0] + k * w, top(i) - 7.4 * (k % 2)), (x, SIDES[0] + (k + 1) * w, top(i) - 7.4 * ((k + 1) % 2))) for k in range(n)], 1.1, dark, fine=.4)
    for i in range(-4, 4):
        a, e = i * BAY, (i + 1) * BAY
        for y in SIDES:
            b.on(who((a + e) / 2, y, 'top')); bars(b, [((a, y, top(i)), (e, y, top(i + 1)))], 3., steel, fine=.9)
            rise = {-4: 0, -3: 1, -2: 0, -1: 1, 0: 0, 1: 1, 2: 0, 3: 1}[i]; b.on(who((a + e) / 2, y, 'slant')); bars(b, [((a, y, 0), (e, y, top(i + 1))) if rise else ((a, y, top(i)), (e, y, 0))], 2.1, steel)
    b.on('BOX03')
    for d in (-1, 1):
        for y in SIDES: bars(b, [((d * 190.5, y, .5), (d * 4 * BAY, y, 43))], 3., steel, fine=.9); bars(b, [((d * 190.6, y, -94), (d * 190.6, y, -4))], 3.6, dark, fine=.4); bars(b, [((d * 176, y, -94), (d * 152.4, y, -40)), ((d * 152.4, y, -40), (d * 114.3, y, -18)), ((d * 114.3, y, -18), (d * 76, y, -5))], 2.8, dark, fine=.4); bars(b, [((d * 190, y, -40), (d * 152.4, y, -40)), ((d * 189, y, -5), (d * 152.4, y, -40)), ((d * 152.4, y, -40), (d * 152.4, y, -5)), ((d * 152.4, y, -5), (d * 114.3, y, -18)), ((d * 114.3, y, -18), (d * 114.3, y, -5))], 1.8, dark, fine=.35)
        bars(b, [((x, SIDES[0], z), (x, SIDES[1], z)) for x, z in ((d * 190.6, -40), (d * 190.6, -93), (d * 152.4, -40), (d * 114.3, -18), (d * 176, -93))], 1.8, dark, fine=.35); bars(b, [((d * 190.6, SIDES[0], -93), (d * 190.6, SIDES[1], -40)), ((d * 190.6, SIDES[1], -40), (d * 190.6, SIDES[0], -5))], 1.5, dark, fine=.3); b.box(tuple(sorted((d * 172, d * 194))), (-20, 21), (-97, -93), rgb(140, 138, 130), fine=.3)
    b.casts([(-194, -18), (194, -18), (194, 18.5), (-194, 18.5)], (-4.5, -1.2))
    for y in SIDES: pts = [(-190, .5)] + [(i * BAY, TOP[abs(i)]) for i in range(-4, 5)] + [(190, .5)]; [b.cast.append(solid([np.array([(p[0], h, p[1] - 1.2), (q[0], h, q[1] - 1.2), (q[0], h, q[1] + 1.2), (p[0], h, p[1] + 1.2)]) for h in (y - .9, y + .9)], 0)) for p, q in zip(pts, pts[1:])]; [b.casts([(i * BAY - .8, y - .8), (i * BAY + .8, y - .8), (i * BAY + .8, y + .8), (i * BAY - .8, y + .8)], (0, TOP[abs(i)])) for i in range(-4, 5)]
    if state == 'ruin': b.cast = []                                     # a body for the shadow would stand there after all has fallen
    return b
