# The artillery platform of the maps: a six-sided tower of concrete and steel lattice on a square plate, and on it the large gun that fires for whoever holds it. The gun turns, rises and recoils on the game's bones, and stays fit to fire as long as the tower stands.
from buildings.tech_parts import *

REPLACES = models('zbartplat') | {'damaged': ['zbartplat_d', 'zbartplat_ds', 'zbartplat_dns'], 'ruin': ['zbartplat_e', 'zbartplat_es', 'zbartplat_ens', 'zbartplat_r', 'zbartplat_rs']}
LOW, SHAFT, GUN = ring(18.5), ring(14.8), rgb(190, 188, 182)
# (x, y, radius, height to which the wall is down)
BITES = {'whole': [], 'damaged': [(13, -8, 8.5, 18)], 'ruin': [(14, -5, 9.5, 15.5), (-9, 11.5, 8, 18)]}
BURNT = {'whole': [], 'damaged': [(13, -8, 20, 9), (4, -17, 6, 8), (-10, 12, 27, 7), (20, -19, 3, 7), (-20, 4, 3, 7)], 'ruin': [(12, -7, 17, 10), (-9, 12, 20, 9), (2, -15, 9, 9), (18, -18, 3, 9), (-19, 15, 3, 9), (-18, -14, 3, 7)]}

def ground(c):
    """Worn flags inside the rim, a dark hatch with a grating beside the tower"""
    stained(OLD * .68, (6.5, 6.5), 5)(c); d = np.maximum(np.abs(c.x + 13.2) - 5.6, np.abs(c.y - 9.6) - 6.6); c.lay(step(.1, -.1, d), rgb(44, 42, 40)); c.lay(.7 * step(.1, -.1, d) * (ridges(c.x, 1.8) > .7), rgb(108, 102, 88)); c.lay(.8 * band(-.1, .7, d, .1), rgb(190, 178, 148))
def skirt(c): worn_steel(OLIVE_, 4, .7, (4.6, 40.))(c); c.lay(.85 * band(9., 10.3, c.z, .1), CREAM * .8); c.lay(.85 * band(3., 4.3, c.z, .1), CREAM * .72)
def breech(c):
    """Grey steel, pale rings, soot where the smoke comes out"""
    metal(GUN)(c); joints(c, (3.1, c.x, .4), dark=.35, wide=.25); c.lay(.5 * step(.5, .9, c.N[:, 2]), rgb(206, 208, 204)); c.rough[:] = .5
def cheek(c): metal(rgb(186, 182, 158), rust=.3)(c); joints(c, (2.9, c.x, 0), dark=.2); c.lay(1. * (np.minimum(np.hypot(c.x - 1.8, c.z - 31.6), np.hypot(c.x + 2., c.z - 31.6)) < .55) * (np.abs(c.N[:, 1]) > .8), DARK)

def gun(b, hurt):
    """A plate that turns, two cheeks, the breech between them, the long barrel, and its brake in the army's colour"""
    b.on('TURRET01', True); b.stack(ring(7.4), [(28.4, 0), (29.5, 0), (29.9, .5)], lambda c: (worn_steel(rgb(150, 142, 118), 6, .5, (40., 40.))(c), c.lay(band(.4, 1.1, c.edge, .1) * (c.N[:, 2] > .8), ARMY), c.__dict__.update(team=np.maximum(c.team, band(.4, 1.1, c.edge, .1) * (c.N[:, 2] > .8)))))
    for s in (1, -1):
        b.hull([(-5.4, 29.8), (5.4, 29.8), (4.6, 31.4), (1.9, 35.9), (-1.1, 35.9), (-4.2, 31.4)], (3.1, 4.6) if s > 0 else (-4.6, -3.1), cheek); b.round([(0, 2.1), (.9, 1.9), (1., 0)], along((.4, s * 4.5, 33.9), (.4, s * 9, 33.9)), lambda c: (metal(rgb(170, 168, 150))(c), c.lay(step(.9, .6, np.hypot(c.b, c.c)), DARK)), 12)
        b.box((-4.4, 3.2), (s * 5.4 - 1., s * 5.4 + 1.), (29.8, 31.3), metal(rgb(120, 116, 98), rust=.4))
    b.on('TURRETEL', True); b.round([(-6.2, 0), (-6.2, 2.2), (-5.5, 2.5), (2.6, 2.5), (3.4, 2.1), (9.6, 1.7), (10.2, 2.1), (11.2, 2.1), (11.4, 1.3)], put((0, 0, 34.2)), breech, 16); b.box((-5.6, -2.2), (-1.3, 1.3), (36.5, 37.8), metal(rgb(120, 120, 116)))
    b.round([(0, 0), (0, .8), (9., .8), (9.2, 0)], put((1.5, 0, 31.9), turned(('y', -6))), metal(rgb(112, 112, 108)), 8)
    b.on('BARREL01', True); b.round([(9.5, 0), (9.5, 1.15), (16, 1.), (16.2, 1.2), (16.9, 1.2), (17.1, .95), (24.2, .85), (24.4, 0)], put((0, 0, 34.5), turned(('y', -2.2))) @ put((0, 0, 0)), breech, 12)
    b.on('HOUSECOLOR04', True); b.round([(23.6, 0), (23.6, 1.15), (24.2, 1.5), (26.9, 1.3), (27.2, .7), (26.6, 0)], put((0, 0, 34.5), turned(('y', -2.2))), army, 12); b.on('HOUSECOLOR02', True); b.round([(-1.3, 0), (-1.3, 1.), (-1., 1.25), (5.4, 1.25), (5.7, 1.), (5.3, 0)], put((0, .2, 37.)), army, 12)

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(stained(), state, ['ALPHAGUN']); b.soot = BURNT[state]; b.look |= {'whole': dict(bright=1.), 'damaged': dict(bright=.94, dusty=.4), 'ruin': dict(bright=.94, dusty=.4)}[state]; g = np.random.default_rng(3); bites = BITES[state]
    b.walls(box(-23, 23, -23, 23), (-3, 3.8), 3.2, lean=1.4, bites=[(23, -12, 5, .6), (-9, -23, 4, 1.5)] * ruin + [(23, -16, 4, 1.2)] * hurt, paint=stained(OLD * .84, (5.5, 30), 4)); b.floor(box(-21, 21, -21, 21), 2.5, lambda c: (ground(c), scorched(c, [(14, -16, 9, 6), (-17, -3, 6, 9)] * hurt + [(-12, 17, 10, 7)] * ruin)), fine=.8)
    # The tower: a skirt of steel plates that draws in, and the shaft with its lattice
    b.stack(LOW, [(2, 0), (9.7, 0), (13.8, 3.3)], skirt); near = lambda x, y, more=0.: any(math.hypot(x - q[0], y - q[1]) < q[2] + more for q in bites)
    b.walls(ring(12.4), (13.4, 28), 1, (), bites, paint=lambda c: (c.lay(c.all, mix(rgb(74, 62, 46), rgb(26, 26, 28), step(14, 21, c.z))), blotch(c, 1.2, .8)), inside=rgb(52, 46, 38)); P = np.array(ring(14.4)); bars = []
    for i in range(6):                                                   # one looks through a lattice into the dark
        a, e = P[i], P[(i + 1) % 6]; at = lambda t, z: (*(a + (e - a) * t), z); bars += [(at(t0, z0), at(t1, z1)) for z in (14.5, 20.6, 21.9) for t0, z0, t1, z1 in ((0, z, .5, z), (.5, z, 1, z))] + [(at(t, z0), at(t, z1)) for t in (.33, .67) for z0, z1 in ((14.3, 20.6), (21.9, 27.6))] + [(at(t0, z0), at(t1, z1)) for z0, z1 in ((14.5, 20.6), (21.9, 27.6)) for t0, t1 in ((.02, .33), (.33, .02), (.33, .67), (.67, .33), (.67, .98), (.98, .67))]
    b.rods([(p, q) for p, q in bars if not near(*((np.array(p) + q) / 2)[:2], .5)], .3, metal(rgb(204, 204, 196), rust=.4), 4); hurt and b.floor(ring(12.), 14.2); ruin and mound(b, (6, -3, 14), 6, 3, rgb(112, 102, 84)); hurt and b.chunks((7, -4, 14.2), 5, 10 + 6 * ruin, (1.2, 2.8), stained(CREAM * .8), high=2)
    hurt and b.rods([((*(P[5] * k), 14.5), (*(P[5] * k + V(*d)), h)) for k, d, h in ((.95, (2, 1), 19), (1.05, (-4, -3), 17.5), (1., (3, 4), 16.5))], .3, metal(rgb(150, 140, 120), rust=.9), 4)
    b.roof(SHAFT, 28.1, 2.1, .9, .6, [q[:3] for q in bites], paint=stained(OLD * .78, (5.2, 5.2), 8), edge=stained(CREAM * 1.04, None, 3));
    for i, (x, y) in enumerate(ring(1.)):                                # a post along each edge, bent where it is hit
        if any(math.hypot(x * 14.8 - q[0], y * 14.8 - q[1]) < q[2] for q in bites): b.tube([(x * 18.7, y * 18.7, 2.5), (x * 18.7, y * 18.7, 9.7), (x * 15.2, y * 15.2, 13.8), (x * 15.4, y * 15.4, 16.5), (x * 18.5, y * 17.5, 20.5)], .75, worn_steel(POST_, 3, .8, (40., 40.)), 6)
        else: b.tube([(x * 18.7, y * 18.7, 2.5), (x * 18.7, y * 18.7, 9.7), (x * 15.1, y * 15.1, 13.8), (x * 15.1, y * 15.1, 29.9)], .78, stained(POST_ * 1.08, None), 6)
    gun(b, hurt); b.on('HOUSECOLOR01'); b.box((7.4, 10.8), (-9., -6.2), (28.8, 30.9), army, turn=turned(('z', -30))) if not any(math.hypot(9 - q[0], -7.5 - q[1]) < q[2] for q in bites) else b.box((16.8, 20.2), (-13.2, -10.4), (2.6, 4.7), army, turn=turned(('z', 20))); b.on('body')
    # Bollards, a tall pole with a lamp
    for i, (x, y) in enumerate(((11.4, 16), (15.6, 12.6), (-11, -15.8), (17, -15.8))):
        tip = [None, None, None, None] if not hurt else [turned(('y', 12)), turned(('x', 14)), turned(('y', -70 if ruin else -14), ('z', 30)), turned(('x', 78), ('z', 25))]; b.round([(0, 2), (3.2, 2), (3.4, 2.25), (4.1, 2.1), (4.4, 0)], put((x, y, 2.4 if tip[i] is None or i < 2 or i == 2 and not ruin else 3.6), tip[i]) @ put((0, 0, 0), UP), lambda c: (metal(rgb(58, 98, 80), rust=.4)(c), joints(c, (1.6, c.a, 0), dark=.35)), 12)
    b.tube([(18.3, 17, 2), (18.3, 17, 31)], .45, POST_, 6)          # the owner's flag flies from it in every state
    hurt or flood(b, (17.6, 16.3, 30.4), -135)
    if hurt: mound(b, (18, -8, 2.5), (4.5, 7), 1.8, rgb(126, 114, 92), seed=2); b.chunks((18, -9, 2.6), (5, 9), 16 + 8 * ruin, (1.1, 3.2), stained(CREAM * .8), high=1.6); b.chunks((23, -14, .1), (5, 9), 8 + 8 * ruin, (1., 2.4), stained(OLD), high=0); b.bent([(12.5, -9, 19), (14, -2, 18)], 3)
    if ruin: mound(b, (-13, 16, 2.5), (6, 4), 2., rgb(126, 114, 92), seed=4); b.chunks((-13, 17, 2.6), (7, 5), 16, (1.1, 3.), stained(CREAM * .8), high=1.8); b.bent([(-7, 12.5, 18), (-11, 9, 18)], 3)
    hurt and sooted(b, .2 if not ruin else .34, 6, parts=('body', 'TURRET01', 'TURRETEL', 'BARREL01'))
    leaning(b, 0)
    b.casts(box(-22, 22, -22, 22), (-1, 3.4)); b.casts(ring(18), (3, 10)); b.casts(ring(14.2), (9, 28.4 if not ruin else 22)); b.casts(box(18, 18.6, 16.7, 17.3), (3, 30 if not hurt else 12)); return b
