# The radar that an upgrade lifts out of the stone block of China's command center: a dark lattice tower, two boxes of instruments one over the other, three dishes that fold out to the sides, two aerials.
# Each piece is made and painted as it stands when it is up, and then laid back to where the game has it before it rises: deep in the ground, one in another, the dishes flat.
from buildings import kit as toolbox
from buildings.command_china_parts import *

REPLACES = {'whole': ['nbconyard_a2'], 'damaged': ['nbconyard_a2d'], 'ruin': ['nbconyard_a2e']}
AXIS = -50, -.18
# How far each part rises; the dishes turn as well: (where its joint is when it is up, how far it has moved, degrees, about which axis)
RISES = {'RADAR TOWER': 43.51, 'RADAR PART01': 43.5, 'RADAR PART02': 49.41, 'RADAR PART03': 52.46, 'ANTENNA01': 93.27, 'ANTENNA02': 93.27}
FOLDS = {'RADARDISH01': ((-47.99, 2.53, 46.63), (2.02, 2.28, 43.51), 88.3, (.79, -.61, .01)), 'RADARDISH02': ((-47.91, -3.46, 41.39), (2.12, -3.06, 43.5), 96.5, (-.4, -.92, .07)), 'RADARDISH03': ((-48.47, 3.41, 36.76), (3.07, 4.42, 43.51), 93., (1., 0, 0))}
DEEPER = {'whole': 0, 'damaged': 14.27, 'ruin': 14.27}                   # so much further down all of it lies in the damaged forms
BURNT = {'whole': [], 'damaged': [(-47, -3, 40, 6), (-51, 2, 49, 4), (-50, 0, 20, 5)], 'ruin': [(-46, -4, 42, 8), (-50, 2, 48, 7), (-50, 0, 17, 8), (-50, 0, 30, 6)]}

def round_(axis, degrees):
    """The turn about any axis, as a matrix of 3 by 3."""
    k, t = unit(V(*axis)), math.radians(degrees); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
def laid(part, deeper):
    """Where a part lies before it rises: (turn, way)."""
    if part in RISES: return np.eye(3), V(0, 0, -RISES[part] - deeper)
    at, moved, degrees, axis = FOLDS[part]; R = round_(axis, degrees).T; return R, V(*at) - V(*moved) - (0, 0, deeper) - R @ V(*at)
make_picture = toolbox.finish
def finish(b, grey=False):
    made = make_picture(b, grey)
    for parts, _ in made:
        for part, rows in parts.items(): R, way = laid(part, DEEPER[b.state]); rows[0], rows[1] = rows[0] @ R.T + way, rows[1] @ R.T
    return made
toolbox.finish = finish

def case(c): steel(rgb(172, 174, 166), .3)(c); up = c.N[:, 2] > .7; c.col = c.col * (1 - .4 * (~up) * band(.35, .55, np.minimum(c.z - 36.5, 43.7 - c.z) * (c.z < 45) + np.minimum(c.z - 46.7, 51.3 - c.z) * (c.z > 45), .06))[:, None]; joints(c, (2.9, c.t, .2), dark=.3, wide=.14)
def bowl(c):
    """Pale, with a ring of small plates."""
    q, a = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); r = c.reach; steel(rgb(214, 204, 184), .2)(c); c.lay(.75 * band(r * .62, r * .8, q, .1) * step(.3, .4, np.abs((a * 12 / np.pi) % 1 - .5) * -2 + 1.3), rgb(140, 112, 96)); c.lay(step(r * .17, r * .13, q), DARK)
def dish(b, part, at, r, turn, pitch, joint):
    b.on(part); M = put(at, turned(('y', -pitch), ('z', turn))); tip = (M @ (-.5, 0, 0, 1))[:3]; since = len(b.pieces); b.dish(at, r, turn, pitch, .26, lambda c: (setattr(c, 'reach', r), bowl(c)), steel(rgb(120, 118, 112), .35), 18)
    if b.hurt and r > 5: pierce(b, since, [(*(M @ (1, r * .55, r * .5, 1))[:3], r * (.3 if b.state == 'damaged' else .5))], 3)
    b.round([(0, 0), (0, 1.), (1.1, 1.3), (1.1, 0)], along(tip - M[:3, 0] * 1.1, tip), BLACK_, 10, w=.1); b.rod(V(*joint), tip - M[:3, 0] * .6, .55, BLACK_, 6)

def make(state='whole'):
    b = Building(heavy(), state, pages=1); b.soot = list(BURNT[state]); b.look |= dict(bright={'whole': 1.22, 'damaged': 1., 'ruin': .9}[state], side=.95, dusty=0.); x, y = AXIS; iron = steel(rgb(88, 88, 90), .25)
    b.on('RADAR TOWER'); b.truss((x, y, 10.6), (x, y, 36.8), 3.7, None, 5, .38, iron); b.rod((x, y, 10.6), (x, y, 36.6), .55, BLACK_, 6); b.box((x - 2.3, x + 2.3), (y - 2.3, y + 2.3), (35.9, 36.7), iron, w=.15)
    b.on('RADAR PART01'); b.box((-52.7, -47.2), (-3.1, 2.8), (36.5, 43.7), case, w=.25); b.vent((-48.3, 1.2, 43.7), (1.8, 2.2, .8)); b.box((-52.95, -52.6), (-1.7, 1.4), (38.2, 42), lambda c: (c.lay(c.all, BLACK_), np.multiply(c.col, (.7 + .5 * ridges(c.z, .95))[:, None], out=c.col)), w=.08)
    b.on('RADAR PART02'); b.round([(0, 1.6), (3.2, 1.6), (3.2, 0)], put((-51.3, -.15, 43.7), UP), iron, 12, w=.1)
    b.on('RADAR PART03'); b.box((-53.7, -48.3), (-3.3, 2.6), (46.7, 51.3), case, w=.25); b.box((-53.3, -48.7), (-2.9, 2.2), (51.1, 51.6), steel(rgb(130, 132, 128), .2), w=.12)
    for part, q, z, r in (('ANTENNA01', -1.26, 59.2, .34), ('ANTENNA02', .93, 67.6, .4)): b.on(part); b.mast((-51.6, q, 51.3), z - 51.3, r, steel(rgb(206, 206, 200), .1))
    dish(b, 'RADARDISH02', (-45.9, -4.6, 41.3), 6.3, -19, 6, FOLDS['RADARDISH02'][0]); dish(b, 'RADARDISH03', (-48.15, 4.2, 36.6), 3.9, 90, 3, FOLDS['RADARDISH03'][0]); dish(b, 'RADARDISH01', (-47.2, 3.5, 46.5), 3.9, 52, 0, FOLDS['RADARDISH01'][0]); return b
