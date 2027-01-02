# The wall of the old palace (ForbiddenCityWall): a low foot of pale carved stone, the red wall, and over its whole length one plain gable of golden tiles with its ridge. Several stand end to end, or against a corner tower
from houses.palace_parts import *

REPLACES = replaces('cbnfcitywh', False, 'gd'); SIZE = 1024; Y = (-71.6, 71.2); EAVE, TOP, HALF = 23.6, 34., 15.9
WOUNDS = {'damaged': [(0, 30, 31, 9), (4, -34, 32, 7), (-14, -62, 26, 5)], 'ruin': [(2, 34, 31, 17), (-3, -4, 31, 12), (6, -44, 30, 14), (14, 64, 26, 8)]}
def make(state='whole'):
    keep, hidden = parts_of('cbnfcitywh', state); b = Building(plaster(STONE), state, hidden, 1, keep); b.unlit, b.grime, b.quality = True, 3. if state == 'ruin' else 2.2, (76, 66) if state != 'whole' else b.quality; b.look |= BRIGHT.get(state, {}); b.soot = b.fires = [(x, y, z, r * 1.3) for x, y, z, r in WOUNDS.get(state, [])] + {'damaged': [(13, 4, 18, 9), (-13, 40, 16, 9)], 'ruin': [(13, 8, 18, 12), (-13, 40, 16, 13), (-13, -30, 18, 13)]}.get(state, []); long = Y[1] - Y[0]; flat = state == 'rubble'; X = lambda k: oblong(-k, k, *Y)
    if flat:
        b.walls(X(15.3), (0, 11), 2, (), [(15, -20, 26, 3), (-15, 30, 30, 2), (0, 71, 16, 2)], paint=carved(0, 11), fine=.5); b.floor(X(14), .6, STONE * .6, fine=.3); mound(b, oblong(-13, 13, Y[0] + 3, Y[1] - 3), 9, (STONE * .9, CRIMSON * .7, TILES_ * .7, STONE * .6), 4, posts=0)
        for i, y in enumerate((-52, -28, -6, 18, 40, 60)): b.add([grid(np.array([[(-9, -6, 0), (9, -6, 0)], [(-9, 6, 0), (9, 6, 0)]], float), np.broadcast_to(V(0, 0, 1.), (2, 2, 3)))], lambda c: (c.__dict__.update(t=c.a, s=c.b), glazed_tiles()(c)), put(((-4, 5)[i % 2], y, 7.5), turned(('x', (24, -20, 15)[i % 3]), ('y', (12, -26)[i % 2]), ('z', 70 + 31 * i))), fine=.8)
        b.casts(X(12), (-1, 5)); strew(b, X(15), 34, 4, (1, 2.8), (TILES_ * .8, CRIMSON, STONE * .8)); return b
    bites = {'damaged': [(15, 30, 12, 15)], 'ruin': [(14, 34, 22, 8), (-14, -6, 15, 14), (15, -44, 17, 11)]}.get(state, [])
    b.stack(X(15.4), [(-1, 0), (11, 0)], carved(0, 11), w=0, fine=.55)
    if b.hurt: b.walls(X(13.2), (10.5, 24.5), 1.4, (), bites, paint=red, inside=rgb(44, 26, 24), fine=.5)
    else: b.stack(X(13.2), [(10.5, 0), (24.4, 0)], red, w=0, fine=.5)
    since = len(b.pieces); tilt = math.atan2(TOP - EAVE, HALF); far = math.hypot(TOP - EAVE, HALF); n = (13, 3) if b.hurt else (2, 2)
    for s in (1, -1):
        up = V(-s * math.cos(tilt), 0, math.sin(tilt)); R = np.eye(4); R[:3, :3] = np.stack([V(0, s, 0.), up, np.cross(V(0, s, 0.), up)], 1); R[:3, 3] = (HALF * s, sum(Y) / 2, EAVE); u, v = np.linspace(-long / 2, long / 2, n[0]), np.linspace(0, far, n[1]); net = np.stack([*np.meshgrid(u, v), np.zeros((n[1], n[0]))], -1)
        b.add([grid(net, np.broadcast_to(V(0, 0, 1.), net.shape))], lambda c: (c.__dict__.update(t=c.a, s=c.b), glazed_tiles()(c), c.lay(.5 * band(-1, .7, c.b, .1), DARK)), R, fine=.9); b.add([panel(np.eye(4), oblong(-long / 2, long / 2, -1.1, .05))], lambda c: (c.lay(c.all, TILES_ * .8), c.lay(step(.4, .7, ridges(c.a, 2.)), CRIMSON * .5)), R @ put((0, 0, 0), turned(('x', 90))), fine=.5)
    b.bar((0, Y[0], TOP - .5), (0, Y[1], TOP - .5), [(-1.3, 0), (1.3, 0), (1., 2.1), (-1., 2.1)], lambda c: (c.lay(c.all, RIDGE_, .6), joints(c, (3.4, c.a, 0), dark=.3, wide=.3)), w=0, fine=.7)
    for y, s in ((Y[0], -1), (Y[1], 1)): b.add([Sheet(np.array([(-13.2, y, 23.5), (13.2, y, 23.5), (0, y, TOP - .6)], float), np.broadcast_to(V(0, s, 0.), (3, 3)), np.array([(0, 0), (26.4, 0), (13.2, 10)], float), np.array([(0, 1, 2)]))], red, fine=.5)
    b.casts(X(14.6), (-1, 23)); b.cast.append(solid([[(-14.6, y, 22.5), (14.6, y, 22.5), (0, y, TOP - 1.)] for y in (Y[0] + .4, Y[1] - .4)], 0))
    if b.hurt:
        tear(b, since, WOUNDS[state], 4); ruin = state == 'ruin'; b.floor(oblong(-12.6, 12.6, Y[0] + 1, Y[1] - 1), 12, DARK * 1.3, fine=.3)
        for x, y, z, r in WOUNDS[state]: fallen(b, [(x * .5, y, 12, min(r * .8, 10), r * .8, r * .7, int(r * .8))], STONE * .85, (1.2, 2.8)); b.rods([((-12 * k, y + d, 24.6), (-3.5 * k, y + d * 1.1, 32.)) for k in (1, -1) for d in (-r * .5, 0, r * .45)], .4, WOOD * .5, 4)
        if ruin: sag(b, [(-16, -72, 0), (16, -72, 0), (16, 71, 0), (-16, 71, 2), (16, -2, 3), (-16, 20, 6), (0, 6, 8)], [(0, 1, 6), (1, 4, 6), (4, 2, 6), (2, 3, 6), (3, 5, 6), (5, 0, 6)], 12, 33, since)
        strew(b, X(15.4), 30 if not ruin else 34, 5, (1, 2.8), (TILES_ * .8, STONE * .8, CRIMSON * .8))
    b.look |= dict(wide=.4); return b
