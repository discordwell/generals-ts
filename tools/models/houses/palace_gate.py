# The great gate of the old palace (ForbiddenCityGates): one broad hall on a terrace of pale carved stone, red walls and a row of red columns in front, over all its length one huge double roof of golden tiles, the lower one going round the hall like a skirt, the upper one with gables at both ends, a ridge with a horn at each end; three stairs in front and one behind
from houses.palace_parts import *

SIZE = 1024; REPLACES = {'whole': ['cbnfcitysh', 'cbnfcitysh_g'], 'damaged': ['cbnfcitysh_d', 'cbnfcitysh_gd'], 'ruin': ['cbnfcitysh_e'], 'rubble': ['cbnfcitysh_r']}
LOW, HIGH, HALL = oblong(-35.3, 33.5, -84.6, 84.6), oblong(-30, 29.5, -80, 80), oblong(-25.4, 25.4, -76.8, 76.8)
def front(c):
    """Between the columns: dark halls behind doors of latticed gilt wood"""
    red(c); c.lay((c.N[:, 2] > .5) * 1., DARK * 1.3); w = 153.6 / 11; u = np.abs((c.y / w + .5) % 1 - .5) * w; k = np.round(c.y / w); open_ = (c.N[:, 0] > .5) * step(w * .36, w * .34, u) * band(13, 31, c.z, .1); c.lay(open_, DARK * 1.2); leaf = open_ * (np.abs(k) > 1.5); c.lay(leaf, rgb(92, 40, 28)); net = np.minimum(np.abs((c.y / 1.5) % 1 - .5) * 1.5, np.abs((c.z / 1.5) % 1 - .5) * 1.5); c.lay(leaf * band(20, 30, c.z, .1) * step(.3, .18, net), GILT * .8); c.lay(leaf * step(.3, .15, np.abs(u - 2.3)), DARK); c.lay(band(31.4, 36.4, c.z, .1), GREEN_); c.lay(band(31.4, 36.4, c.z, .1) * step(.5, .8, ridges(c.t, 5.2)), GILT * .8); c.lies -= open_
def back(c): front(c); behind = c.N[:, 0] < -.5; low = behind * band(13, 31.3, c.z, .1); c.col = mix(c.col, CRIMSON * np.ones(3), low); c.lay(low * step(5.2, 5., np.abs(c.y)) * step(28, 27.6, c.z), DARK * 1.2)
def beam(c): c.lay(c.all, CRIMSON * .9); c.lay((c.N[:, 2] > .5) * 1., DARK * 1.3); c.lay(band(.3, .8, (c.z - 45.5) / 9, .02), GREEN_); c.lay(band(.34, .76, (c.z - 45.5) / 9, .02) * step(.4, .7, ridges(c.t, 4.)), GILT * .85)
def stairs(b, y, wide, x0, x1, z0, z1):
    """Steps between two cheeks, from x0, z0 up to x1, z1"""
    b.bar((x0, y, z0 - 1.5), (x1, y, z1 - 1.5), [(-wide / 2, 0), (wide / 2, 0), (wide / 2, 1.4), (-wide / 2, 1.4)], lambda c: (plaster(STONE * 1.02, 5)(c), c.lay(.55 * (c.N[:, 2] > .3) * step(.3, .75, ridges(c.a, 2.6)), DARK)), w=0, fine=.8)
    for s in (-1, 1): b.bar((x0, y + s * (wide / 2 - .5), z0 - 2), (x1, y + s * (wide / 2 - .5), z1 - 2), [(-.8, 0), (.8, 0), (.8, 4.4), (-.8, 4.4)], plaster(STONE, 4), w=0, fine=.6)
def slope_(b, rows, side, paint, holes=()):
    """A curved slope: rows from the eaves up, each (distance from the middle, half its length, height); side: 0 +X, 1 +Y, 2 -X, 3 -Y. Its corners rise a little"""
    n = 13; s = np.linspace(-1, 1, n); R = np.array([(1, 0), (0, 1)]) if side == 0 else np.array([(0, 1), (-1, 0)]) if side == 1 else np.array([(-1, 0), (0, -1)]) if side == 2 else np.array([(0, -1), (1, 0)]); net = np.array([[(*(V(d, t * l) @ R), z + 2.4 * abs(t) ** 7 * (1 - k / (len(rows) - 1)) ** 2) for t in s] for k, (d, l, z) in enumerate(rows)]); way = np.r_[0, np.cumsum([math.dist((a[0], a[2]), (e[0], e[2])) for a, e in zip(rows, rows[1:])])]; d0, z_ = [r[0] for r in rows], [r[2] for r in rows]
    def skin(c): m = np.c_[c.x, c.y] @ R.T; c.t = m[:, 1]; c.s = np.interp(-m[:, 0], [-d for d in d0], way); paint(c); c.lay(.5 * step(.9, .3, c.s), DARK)
    P = net; no = men.normals(P, False); b.add([grid(P, no * np.where(no[..., 2:] < 0, -1, 1))], skin, fine=.72); e = net[0]; out = V(*(V(1., 0) @ R), 0); b.add([grid(np.stack([e - (0, 0, 1.6), e + (0, 0, .05)]), np.broadcast_to(out, (2, n, 3)))], lambda c: (c.lay(c.all, TILES_ * .8), c.lay(step(.4, .7, ridges(np.c_[c.x, c.y] @ R.T @ V(0, 1.), 2.)), CRIMSON * .5)), fine=.5)
RIM = lambda c: (c.lay(c.all, RIDGE_, .6), joints(c, (3.2, c.a, 0), dark=.28, wide=.3))

def make(state='whole'):
    keep, hidden = parts_of('cbnfcitysh', state); b = Building(plaster(STONE), state, hidden, 1, keep); b.unlit, b.grime, b.quality = True, 3.6 if state == 'ruin' else 2.2, (76, 66) if state != 'whole' else b.quality; b.look |= BRIGHT.get(state, {}); ruin, flat = state == 'ruin', state == 'rubble'; tiles_ = glazed_tiles(1.85, 2.9)
    holes = {'damaged': [(20, 34, 57, 9), (-16, -30, 60, 8), (30, -40, 41, 7), (4, 70, 62, 6)], 'ruin': [(14, 26, 62, 17), (-16, -34, 60, 15), (30, -24, 41, 13), (-28, 30, 42, 11), (12, -60, 60, 10), (30, 66, 42, 9)]}.get(state, [])
    b.soot = b.fires = [(x, y, z, r * 1.3) for x, y, z, r in holes] + {'damaged': [(25, 10, 22, 12), (25, -50, 22, 10), (-25, 40, 22, 12)], 'ruin': [(25, 10, 24, 17), (25, -50, 24, 15), (-25, 30, 24, 17), (0, 77, 24, 14)]}.get(state, [])
    plain_ = lambda c: (carved(0, 5, 6)(c), (c.N[:, 2] > .5).any() and (c.lay((c.N[:, 2] > .5) * 1., STONE * .96), joints(c, (6, c.x * (c.N[:, 2] > .5), 0), (6, c.y * (c.N[:, 2] > .5), 0), dark=.16)))
    b.stack(LOW, [(-1, 0), (5, 0)], plain_, fine=.45); b.stack(HIGH, [(4.5, 0), (14, 0)], carved(5, 14, 5.4), fine=.5); b.casts(inset(np.c_[flatly(LOW), np.zeros(4)], V(0, 0, 1), .5, False)[:, :2], (-1, 4.6)); b.casts(oblong(-29.5, 29, -79.5, 79.5), (4, 13.6))
    for y, w in ((19.2, 11.6), (0, 15.2), (-19.2, 11.6)): stairs(b, y, w, 56.4, 29.2, 2.6, 14)
    stairs(b, 0, 15.2, -57.4, -29.6, 2.6, 14)
    for path in ([(29, -24.8), (29, -79.5), (-29.5, -79.5), (-29.5, -7.8)], [(-29.5, 7.8), (-29.5, 79.5), (29, 79.5), (29, 24.8)], [(29, 13.4), (29, 7.8)], [(29, -7.8), (29, -13.4)]): b.walls(path, (13.8, 16.8), .9, (), [(30, -44, 9, 14), (-30, 50, 12, 14)] if b.hurt else (), closed=False, paint=lambda c: (plaster(STONE * 1.06, 4)(c), c.lay(.45 * (np.abs(c.N[:, 2]) < .5) * band(14.6, 16., c.z, .1) * step(.5, .7, ridges(c.t, 1.7)), DARK)), fine=.5)
    if flat:
        b.walls(HALL, (14, 30), 2, (), [(20, 20, 52, 1), (-22, -40, 40, 5), (20, -60, 34, 3)], paint=red, inside=rgb(44, 26, 24), fine=.5); mound(b, oblong(-23, 23, -74, 74), 14, (STONE * .9, CRIMSON * .7, TILES_ * .7, STONE * .6), 6, z=13.6, posts=0)
        for i, (x, y) in enumerate(((8, -58), (-10, -36), (12, -16), (-6, 6), (10, 30), (-12, 50), (6, 66))): b.add([grid(np.array([[(-13, -9, 0), (13, -9, 0)], [(-13, 9, 0), (13, 9, 0)]], float), np.broadcast_to(V(0, 0, 1.), (2, 2, 3)))], lambda c: (c.__dict__.update(t=c.a, s=c.b), tiles_(c)), put((x, y, 24), turned(('x', (22, -18, 14)[i % 3]), ('y', (14, -24)[i % 2]), ('z', 60 + 37 * i))), fine=.6)
        b.casts(oblong(-22, 22, -70, 70), (12, 22)); strew(b, LOW, 40, 5, (1.2, 3.4), (TILES_ * .8, CRIMSON, STONE * .8)); return b
    bites = [(25, -40, 16, 20)] if state == 'damaged' else [(26, -24, 26, 15), (-26, 32, 24, 17), (26, 64, 15, 18)] if ruin else []
    b.walls(HALL, (13.8, 38), 1.6, (), bites, low=14, paint=back, inside=rgb(44, 26, 24), fine=.62) if b.hurt else b.stack(HALL, [(13.8, 0), (38, 0)], back, fine=.62)
    w = 153.6 / 11; at = [(27, y) for y in np.arange(-5, 7) * w - w / 2 if not (b.hurt and any(math.hypot(27 - q[0], y - q[1]) < q[2] * .7 for q in bites))]; b.share(lathe([(0, 2), (.8, 2), (1.1, 1.35), (23.4, 1.25), (23.4, 0)], 9, 0), lambda c: (c.lay(c.all, CRIMSON * 1.25, .5), c.lay(step(1.2, .9, c.a), STONE)), [put((x, y, 14), UP) for x, y in at], fine=.6)
    since = len(b.pieces)
    b.stack(oblong(-16.4, 16.4, -71.6, 71.6), [(45.5, 0), (57, 0)], beam, fine=.5)
    roofs = len(b.pieces); skirt_ = [(34.4, 88.6, 38.4), (28.6, 83.2, 40.6), (22.6, 77.6, 43.8), (17, 72, 48.4)]; ends = [(l, d, z) for d, l, z in skirt_]; [slope_(b, skirt_ if k % 2 == 0 else ends, k, tiles_) for k in range(4)]
    upper = [(28.8, 79, 55.2), (23.6, 73.8, 56.8), (18.4, 68.8, 59.), (13.6, 64, 62.)]; gable_ = [*upper, (6.6, 62.6, 69.2), (0, 62.2, 77.2)]; hips = [(l, d, z) for d, l, z in upper]
    for k in range(4): slope_(b, gable_ if k % 2 == 0 else hips, k, tiles_)
    for s in (1, -1): b.add([Sheet(np.array([(x, s * 62.4, z) for x, z in ((-13.6, 61.6), (13.6, 61.6), (6.6, 69), (0, 77), (-6.6, 69))], float), np.broadcast_to(V(0, s, 0.), (5, 3)), np.array([(-13.6, 0), (13.6, 0), (6.6, 7.4), (0, 15.4), (-6.6, 7.4)], float), np.array([(0, 1, 2), (0, 2, 4), (2, 3, 4)]))], lambda c: (c.lay(c.all, rgb(176, 78, 50)), c.lay(.8 * step(3.6, 3.3, np.hypot(c.x, c.z - 67)), GILT), c.lay(step(2.4, 2.1, np.hypot(c.x, c.z - 67)), CRIMSON)), fine=.8)
    b.bar((0, -62.6, 76.8), (0, 62.6, 76.8), [(-1.5, 0), (1.5, 0), (1.1, 2.3), (-1.1, 2.3)], RIM, w=0, fine=.6)
    for s in (1, -1):
        b.add(solid([[(x, s * (62.9 - u), 77.8 + v) for u, v in ((0, 0), (6.4, 0), (5.4, 2.4), (3.4, 2.6), (2.6, 5.2), (-.4, 4.4))][::s if s * 1 > 0 else -1] for x in (-.9, .9)], 0), RIDGE_ * .92, fine=.6)
        for x in (1, -1):
            b.tube([(x * d, s * l, z + .5 + (2.2 if i == 0 else 0)) for i, (d, l, z) in enumerate(upper)], .75, RIM, 4, fine=.5); b.tube([(x * 13.4, s * 63.4, 62.6), (x * 6.6, s * 62.8, 69.8), (0, s * 62.6, 77.8)], .7, RIM, 4, fine=.5); b.tube([(x * d, s * l, z + .5 + (2.2 if i == 0 else 0)) for i, (d, l, z) in enumerate(skirt_)], .75, RIM, 4, fine=.5)
    b.casts(oblong(-25, 25, -76, 76), (13, 40)); rect = lambda d, l, z: [(-d, -l, z), (d, -l, z), (d, l, z), (-d, l, z)]; b.cast += [solid([rect(32.5, 86.6, 38), rect(33.6, 87.6, 38.6), rect(16.5, 71.6, 47.6)], 0), solid([rect(27.4, 77.4, 55), rect(28.2, 78.2, 55.6), rect(12.8, 63.4, 61.4), rect(.6, 61.6, 76.6)], 0)]; b.casts(oblong(-16, 16, -71, 71), (46, 57))
    if b.hurt:
        tear(b, roofs, holes, 4, 5.)
        for x, y, z, r in holes: fallen(b, [(x * .7, y, 50 if z > 50 and not ruin else 46 if z > 50 else 37, r * .6, r * .7, r * .5, int(r))], STONE * .48, (1.4, 3.4)) if z > 50 or ruin else None
        b.floor(oblong(-15.5, 15.5, -70, 70), 56 if not ruin else 47, DARK * 1.2, fine=.25); b.floor(oblong(-24, 24, -75, 75), 37.5 if not ruin else 32, DARK * 1.2, fine=.25)
        if ruin: sag(b, [(-35, -90, 1), (35, -90, 2), (35, 90, 1), (-35, 90, 3), (35, 14, 7), (-35, 6, 5), (0, 16, 15), (0, -34, 5)], [(0, 1, 7), (1, 4, 7), (4, 6, 7), (4, 2, 6), (2, 3, 6), (3, 5, 6), (5, 7, 6), (5, 0, 7)], 28, 76, since); slabs(b, [(38, 28, 4, 16, 9, 28, 20), (40, -40, 3.4, 13, 8, -24, 70), (-40, 36, 3.4, 14, 8, 20, 130)], TILES_ * .8)
        strew(b, LOW, 44 if not ruin else 60, 6, (1.2, 3.4), (TILES_ * .8, STONE * .8, CRIMSON * .9))
    b.look |= dict(wide=.45); return b
