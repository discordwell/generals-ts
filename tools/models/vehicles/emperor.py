# The Emperor, the Overlord of the tank general: the same hull with armour hoods over its four tracks. His turret is three things with dark gaps between them: two shoulders with pale collars, out of which the guns come, and in the middle a tower that rises in steps to a raised stern and the mast with loudspeakers; before it a steep wedge with a belt of brass.
from vehicles.overlord_parts import *

REPLACES, DAMAGED = 'nvovrlrdt', 'nvovrlrdt_d'
MID = -.5                                                                # his turret stands a little to the right, as his guns do
SHOULDER = [(5., 10.3), (4.7, 12.6), (6.9, 15.9), (9., 16.1), (12.45, 12.4), (11.5, 10.3)]                 # across a shoulder, from before: how far it is from the middle, and how high
BROW = [(5.2, 10.25), (4.95, 12.6), (6.75, 15.), (9.15, 15.2), (12.35, 12.25), (11.6, 10.25)]                       # of its collar, in front: nowhere nearer to the gun than the ring round it
WRECKED = [(-14, 8.4, 15.6, 4.6, 1.4), (1, -1.6, 15, 4.6, 0), (18.4, -3, 7.2, 6.5, 1.3), (-20.5, -3, 15.5, 5.5, 0), (7, -8, 9, 4.5, 0), (-12, -11, 14, 3.4, 0)]
HITS = [(-11.5, 8, 15.6, 5, 1.4), (-1, -1, 17.4, 3.4, 0), (18.4, -4.2, 7.2, 4.6, 1.3), (-20, -5, 15.5, 4, 0)]          # where he has burnt: a shoulder, the wedge, the nose, the stern
GAP = rgb(20, 21, 17)                                                    # what one sees between shoulders and tower
shade = used(coat(DEEP * .92, GREEN * .8, DEEP * .78, .13), GREEN, .35, .25, seed=15)
bright = used(coat(CREAM * 1.1, CREAM * 1.2, PALE * 1.25, .2), CREAM * 1.3, .4, .2, seed=17)
brass = lambda c: (c.lay(c.all, camo(c, BRASS, BRASS * 1.4, BRASS * .7, .8, 4, .8)), c.lay(step(.9, 1.1, c.a) * .5, RUSTED))

def hoods(v, gone=()):
    """Armour over each of the four tracks, its plates slanted like a roof; the front ones wear a star. gone: those that are torn off, (front 0 or rear 1, side)."""
    for n, (a, b) in enumerate(((1.3, 26), (-22.7, .5))):
        def panels(c, a=a, n=n): main(c); [c.lay(band(a + p, a + q, c.x, .05) * much, tint) for p, q, tint, much in (((-9, 7.6, DEEP * .9, .6), (7.6, 16.2, FRESH, .5), (16.2, 40, GREEN * .86, .6)) if n == 0 else ((-9, 7.6, FRESH, .5), (7.6, 16.2, DEEP * .9, .65), (16.2, 40, GREEN, .4)))]; joint(c, c.x - a - 7.6, c.x - a - 16.2, wide=.13); rivets(c, [(a + x, y, z) for x in (6.7, 8.5, 15.3, 17.1) for y, z in ((12.45, 6.3), (11.4, 9.1))], .26); c.lay(band(5.3, 5.9, c.z, .1), PALE * 1.1)
        shape = solid([[(b, 12.75, 5.4), (a, 12.75, 5.4), (a, 7.2, 5.4), (b, 7.2, 5.4)], [(b - 3.4, 11, 9.9), (a + 3.4, 11, 9.9), (a + 3.4, 7.2, 9.9), (b - 3.4, 7.2, 9.9)]], .28)
        sides = [s for s in (1, -1) if (n, s) not in gone]; sides and v.add(shape, panels, [FLIP if s < 0 else np.eye(4) for s in sides])
        for s in sides:
            def top(c, s=s, x=a + 15.9, front=n == 0): (light if front else army)(c); red_star(c, c.y - s * 9.3, x - c.x, 1.7, (c.N[:, 2] > .9) * front)
            v.box((a + 12.6, a + 19.2), tuple(sorted((s * 7.4, s * 11))), (9.7, 10.1), top, top=.1, fine=1.4)
        if not n: [plate(v, (b - 1.7, s * 9.6, 7.65), (1.5, 1.8), bars(4, BLACK, colour=CREAM * 1.1), (.8, 0, .6), .16) for s in sides]
        if n: [plate(v, (a + 1.66, s * 9.3, 7.5), (1.15, 1.75), bars(4, BLACK, colour=GREEN * 1.5), (-.8, 0, .6), .16) for s in sides]
        for s in {1, -1} - set(sides): v.stack([(b - 9, 7), (b - 9.6, 9.4), (b - 6, 10.2), (a + 9, 10.6), (a + 6, 8.8), (a + 4, 7)], [(7, 0), (7.5, .1)], lambda c: (dark(c), c.lay(step(8.8, 10, np.abs(c.y)), IRON * .7)), at=FLIP if s < 0 else None)

def shoulder(v, s, lost=False):
    """One of the two: an armoured block whose outer plate leans outwards and wears the star, in front of it a pale collar with slots on its brow, and in that the root of the gun, or the hole that it has left."""
    out = np.array([SHOULDER[3], SHOULDER[4]]); lean = math.degrees(math.atan2(out[0, 1] - out[1, 1], out[1, 0] - out[0, 0])); m = put((0, MID, 0)) @ (FLIP if s < 0 else np.eye(4)); cut = lambda x, k, up=0.: [(x, 8.8 + (y - 8.8) * k, 10.3 + (z - 10.3) * k + up) for y, z in SHOULDER]
    def plates(c):
        light(c); up = c.N[:, 2] > .55; c.lay(.6 * step(-12.05, -12.15, c.x), GREEN * .9); slant = (c.N[:, 2] > .3) * (c.N[:, 1] * s > .3); joint(c, np.where(up | slant, c.x + 12.1, 9), wide=.13); mid = out.mean(0); up_ = unit(out[0] - out[1]); red_star(c, c.a + 8.9, (c.b - mid[0]) * up_[0] + (c.c - mid[1]) * up_[1], 2.15, (c.LN[:, 2] > .3) * (c.LN[:, 1] > .3), 1.25)
        c.lay(.5 * (c.N[:, 1] * s < -.2), DEEP); inner = (c.N[:, 2] > .9) * 1.; slots(c, (-11.4, -7.6), (MID + s * 7.2 - .55, MID + s * 7.2 + .55), 5, 'x', inner, .16)
    v.add(solid([cut(-5.4, 1), cut(-13.3, 1), cut(-16.4, .74)], .24), plates, m, fine=1.1)
    def collar(c):
        bright(c); front = c.LN[:, 0] > .8; brow = (c.LN[:, 0] > .3) * (c.LN[:, 2] > .3) * band(6.95, 8.95, c.b, .03); gun = np.hypot(c.b - 9, c.c - 12.3); c.col = c.col * (1 + .6 * front)[:, None]; c.lay(front * step(2.2, 2.1, gun), BLACK); c.lay(front * step(2.2, 2.1, gun) * lost, CHAR); c.lay(band(.28, .74, (c.b - 6.95) * 1.75 % 1, .08) * brow * step(.2, .3, c.edge), BLACK)
    v.add(solid([cut(-5.6, 1.04), cut(-4.6, 1.04), [(-3.5, y, z) for y, z in BROW]], .09), collar, m, fine=1.2)

def build(state):
    """state: whole, hurt or wreck."""
    hurt, wreck = state != 'whole', state == 'wreck'; v = Giant(main, ring=(-5.9, MID))
    if hurt: v.hits, v.haze = (WRECKED, .8) if wreck else (HITS, .5)
    base, lean = ('CHASSIS', 'HANK') if wreck else ('CHASSIS01', 'HANK'), about_((-6, 0, 9), ('x', -2.5), ('y', -1.2)) if wreck else put((0, 0, .32)) @ about_((-6, 0, 10), ('x', -1.3), ('y', -.5)) if hurt else np.eye(4)          # hit, he leans only as far as his shoulders stay clear of the hoods when he turns
    running(v, (('TREADSL03', 'TREADSR01\t01'), ('TREADSL04', 'TREADSR02\t01')), base[0], wreck); v.look['bright'] = .91 if wreck else .94 if hurt else 1.02
    if state == 'hurt': v.without += ['SMOKE06', 'SMOKE07', 'SMOKE08']      # green cubes that mark where smoke rises, and that the game forgot to hide
    v.on(base[0]); body(v, False); hoods(v, ((0, 1), (0, -1), (1, 1), (1, -1)) if wreck else ((0, -1),) if hurt else ())
    v.hull([(-4, 10.1), (8.6, 10.1), (10, 9.6), (-4, 9.6)], 6, lambda c: (light(c), [slots(c, (3.9, 7.5), tuple(sorted((s * 3.3, s * 5.4))), 3, 'y', frame=.3) for s in (1, -1)], joint(c, c.x - 2.6, c.x - 8.1, wide=.1)))          # the deck of the hull below the wedge
    if hurt: crater(v, put((18.8, -4.6, 7.25)), 1.3, 4, 4)

    v.on('HANK', turns=True, lean=lean); mid = put((0, MID, 0))
    v.round([(8.3, 5.2), (9.55, 5.2)], put((-5.9, MID, 0), UP), GAP, 20)          # below the deck, over which it would be seen as a thin black bow
    v.stack([(-4, 8), (-15.5, 8), (-18, 5), (-18, -5), (-15.5, -8), (-4, -8)], [(10.2, .6), (10.6, 0), (11.2, 0)], lambda c: c.lay(c.all, GAP), at=mid, fine=.4)          # the dark floor between the three
    for s in (1, -1): shoulder(v, s, wreck and s > 0)
    v.round([(-.3, 1.97), (.3, 1.97), (.4, 1.9), (.4, 1.6)], [put((-3.5, y, 12.3)) for y in ((8.5, -9.5) if not wreck else (-9.5,))], lambda c: (main(c), c.lay(step(1.86, 1.82, np.hypot(c.b, c.c)) * (c.a > .25), BLACK)), 16, w=.05)
    # The wedge before the tower, dark, with a narrow belt of cartridges down its slope
    spine, wide = [(-5.6, 13), (-3.4, 17.9), (4.4, 17.9), (14.9, 10.9), (14.9, 10.25), (-5.6, 10.25)], lambda z: 3.3 - (z - 9.1) * .17; fall = math.degrees(math.atan2(7, 10.5))
    def wedge(c): shade(c); top = c.N[:, 2] > .9; c.lay(.8 * top, GREEN); sunk(c, (-2.6, 1.2), (MID - 1, MID + 1), 1.1, top); joint(c, np.where(top, c.x - 2, 9), np.where(np.abs(c.N[:, 1]) > .8, c.x - 4.4, 9)); rivets(c, [(3.1, MID + y, 17.9) for y in (-1, 0, 1)], .24)
    v.hull(spine, [wide(z) for _, z in spine], wedge, at=mid, w=.3, fine=1.1); down = lambda t, y=0, up=0: put((4.4 + 10.5 * t, MID + y, 17.9 - 7 * t), turned(('y', fall))) @ put((0, 0, up))
    v.box((-6.1, 6.1), (-1.3, 1.3), (-.1, .07), BLACK, at=[down(.49)], w=.02, fine=.4); g = np.random.default_rng(6); n = 15
    v.round([(-1.25, 0), (-1.25, .3), (.8, .31), (1.3, .14)], [down(t, y, .17) @ put(turn=turned(('z', 90 + 180 * (i % 2)))) for i, (t, y) in enumerate(zip(np.linspace(.04, .94, n), g.uniform(-.14, .14, n)))], brass, 6, w=0)
    for s in (1, -1): plate(v, (.3, MID + s * wide(15.8), 15.8), (3.1, 1.3), bars(9, BLACK, colour=CREAM * 1.15), (0, s, .17))
    lid(v, put((-.8, MID, 17.87)), .95, .02)            # so low that the foot of a gattling cannon covers it
    # The tower: a cabin with two black windows, behind it the stern, wider and higher, whose rim is a row of spare links, and its star
    def cabin(c): light(c); top = c.N[:, 2] > .9; c.lay(top * step(.2, .08, np.maximum(np.abs(c.x + 8.1) - .35, np.abs((c.y - MID) % 1.9 - .95) - .22)), BLACK); joint(c, np.where(top, c.x + 9.4, 9))
    v.stack([(-6.6, 4.1), (-13.4, 4.1), (-13.4, -4.1), (-6.6, -4.1)], [(10.6, .3), (16.2, 0), (16.9, .5)], cabin, at=mid, w=.24); [plate(v, (-6.75, MID + s * 2, 14.9), (1.75, .85), framed(BLACK, .16, DEEP * .8), (1, 0, -.05), .14) for s in (1, -1)]
    def stern(c):
        light(c); top, back = c.N[:, 2] > .8, c.N[:, 0] < -.6; rim = top * step(-19.1, -19.3, c.a); c.lay(rim, BLACK); c.lay(rim * band(.2, .72, c.b * 1.15 % 1, .08), BRASS); joint(c, np.where(top, np.abs(c.b) - 4.5, 9), np.where(back, np.abs(c.b) - 4.3, 9), wide=.13)
        c.col = c.col * (1 + .8 * back)[:, None]; red_star(c, -c.b, c.c - 13.6, 2., back, 1.9); wall = (np.abs(c.N[:, 2]) < .5) * ~back; c.lay(wall * band(11.6, 15.3, c.c, .1) * band(.3, .75, c.a * .9 % 1, .08) * step(-16.5, -17, c.a), BLACK)
    v.add(solid([[(-12.6, 4.4, z), (-17, a, z + up), (b, a - 1, z + up), (b, 1 - a, z + up), (-17, -a, z + up), (-12.6, -4.4, z)] for z, a, b, up in ((10.6, 6.6, -19.9, 0), (11.6, 7.4, -21, 0), (15.1, 8.2, -21.6, 1))], .26), stern, mid, fine=1.1)
    if hurt: crater(v, put((-11, 7.3, 16)), 1.5, 4)

    v.on('SPEAKER01', turns=True, lean=lean @ put((0, 0, -2.2)) @ about_((-16, 0, 14), ('x', 9)) if wreck else lean); r = lambda a, b, y, z: [(a, y, z), (b, y, z), (b, -y, z), (a, -y, z)]          # dead, his mast has sunk into the tower
    def foot(c): light(c); ladder(c, c.b, c.c, .85, (15, 18.7), c.LN[:, 0] < -.7, .72); wall = np.abs(c.N[:, 1]) > .8; c.lay(wall * band(16.6, 18.4, c.c, .08) * band(.35, .65, (c.a + 16) / 1.5 % 1, .07) * step(2.3, 2.2, np.abs(c.a + 16)), BLACK)
    v.add(solid([r(-10.4, -20, 3.2, 14.6), r(-13.8, -18.5, 2., 19)], .24), foot, mid)
    loudspeakers(v, -16.2, 19, 34.3, hurt, (.4, 3.6, 27.6) if wreck else None)
    if not wreck: guns(v, ('BARREL01', 'BARREL02'), ('HOUSECOLOR06', 'HOUSECOLOR05'), (-7.9, 12.3), (32.6, 12.3), (8.5, -9.5), 1.74, (.1, .9) if hurt else (0, 0), 2.1)
    else: guns(v, ('BARREL02',), ('HOUSECOLOR05',), (-7.9, 12.3), (32.2, 12.3), (-9.5,), 1.74, (3.4,), 2.1); sink(v)
    return v

SUNK = 1.5
def sink(v):
    """The hull lies on the ground: its tracks, which are laid over already, have given way to the sides."""
    for p in v.pieces: p.places = p.places if getattr(p, 'lies', False) else [put((0, 0, -SUNK)) @ M for M in p.places]
    v.without = []; v.hits = [(x, y, z - SUNK, r, hole) for x, y, z, r, hole in v.hits]

def make(hurt=False): return build('hurt' if hurt else 'whole')

def various(hurt=False): from vehicles import finds, ideas_china, rank_finds; v = rank_finds.emperor(make(hurt), hurt); ideas_china.emperor(v, hurt); return finds.dealt(v)
