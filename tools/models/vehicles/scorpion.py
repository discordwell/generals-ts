# The Scorpion, the GLA's light tank: small, old and high, riveted and patched, posts before it that push aside what is in the way, the engine's two pipes at one side behind, rockets on racks beside its turret.
from vehicles.kit import *
from vehicles.crusader_parts import against, hinged
from vehicles.scorpion_parts import *

REPLACES, DAMAGED = 'uvlitetank', 'uvlitetank_d'
SAND, PALE, EARTH, RUSTY, OLD = rgb(203, 181, 117), rgb(222, 205, 152), rgb(170, 143, 85), rgb(156, 108, 62), rgb(132, 122, 88)
IRON, BRIGHT, GUN, WHITE = rgb(112, 102, 84), rgb(214, 209, 195), rgb(112, 104, 80), rgb(240, 237, 226)
ROAD = [(x, 2.05, 1.53) for x in (-8.2, -4.3, -.4, 3.5)]; FRONT, BACK = (8.95, 3.6, 2.25), (-12.65, 3.5, 1.45)
RING, ROOT, ROOT2 = (-.4, .1), (.6, .1, 11.6), (1, .1, 11.9)           # the axis of the turret, and where the two guns begin inside of it
SMALL = [(3, 1.8), (3, -1.6), (.8, -3.4), (-2.6, -3.4), (-3.5, -2.2), (-3.5, 2.4), (-2.6, 3.6), (.8, 3.6)]
LARGE = [(3.8, 2.3), (3.8, -2.1), (1.7, -4.1), (-3, -4.1), (-4.4, -2.9), (-5.7, -2), (-5.7, 2.2), (-4.4, 3.1), (-3, 4.3), (1.7, 4.3)]
BOX = [(5, 3.1), (5, -3.1), (2.8, -5.7), (-4.1, -5.7), (-4.1, 5.7), (2.8, 5.7)]; ENGINE = [(-3.5, 2.7), (-11.9, 2.7), (-11.9, -4.6), (-3.5, -4.6)]
WALLS, WALLS2, CABIN, HOOD = ((10.1, 0), (12.9, .9)), ((10.2, 0), (13.5, 1.15)), ((7.1, 0), (9.6, 1.5)), ((7.1, 0), (8.2, .95))           # from where to where their sides lean inwards
BLACK, RUSTED_PLATE = rgb(4, 4, 3), rgb(184, 132, 76)
SEEN = {None: ('small',), 'small': ('small',), 'large': ('large',), 'right': ('large', 'right', 'left'), 'left': ('large', 'right', 'left')}

def bow(x, y):
    """A place on the slanted front, which has a bend at 8.5."""
    return put((x, y, 7.4 - (x - 4.9) * .1806), turned(('y', 10.2))) if x < 8.5 else put((x, y, 6.75 - (x - 8.5) * .5167), turned(('y', 27.3)))
def spot(M, x=0, y=0, z=0): return (M @ V(x, y, z, 1))[:3]
def on(plan, i, walls, *places):
    """Places (to the right, up) on a side of a `stack`, from its middle."""
    return [spot(against(plan, i, *walls), *q) for q in places]
def about_roof(plan, z, g): return [tuple(q) for q in inset(np.c_[np.array(plan, float), np.full(len(plan), z)], V(0, 0, 1) * np.sign(area(np.c_[np.array(plan, float), np.zeros(len(plan))])[2]), g, False)]

def make(hurt=False):
    def aged(base, light, dark, much):
        """Its paint, bleached in soft fields, and rust in it."""
        paint = coat(base, light, dark)
        return lambda c: (paint(c), c.lay(.6 * step(.42, .64, cloud(c.P, .26, 51, 1)), WORN), c.lay(step(.55, .78, cloud(c.P, .28, 11, 1)) * much, STAIN))
    def plates(coat, ways=None, heads=(), rust=(), wide=.17): return lambda c: (coat(c), stains(c, rust), joints(c, ways(c), wide) if ways else None, rivets(c, heads))
    def clear(c, k): c.col = c.col * (1 + k * step(.8, -.3, c.N[:, 2]))[:, None]                             # not as dark at its sides as the rest: one knows it from afar
    def foot(c):
        """The black joint on what the crew's box stands on, along its foot."""
        q = [(*p, 0) for p in BOX]; c.lay(.95 * step(.42, .26, np.min([off(c.P * V(1, 1, 0), a, b) for a, b in zip(q, q[1:] + q[:1])], 0)) * (c.N[:, 2] > .5), JOINT)
    main, old, rusty = aged(SAND, PALE, EARTH, .5), aged(OLD, SAND * .85, EARTH * .8, .4), aged(RUSTY, EARTH, RUSTY * .8, .3)
    v = Sets(main, RING, SEEN); v.look.update(track=rgb(36, 31, 24), bar=rgb(176, 157, 112) * (.66 if hurt else 1), edge=rgb(126, 121, 112), rim=.25, deep=.2, bright=1.05 if hurt else 1.08)
    turret = hinged((*RING, 9.9), ('x', -2), ('y', .5)) if hurt else None                                    # it sits askew
    v.leans = dict(turret=turret)                                         # for what it has earned
    if hurt:
        v.singed = .62; T = lambda plan, i, walls, *q: spot(turret, *on(plan, i, walls, q)[0])
        # one great fire went up its left side, turret, box and skirts, and a smaller one behind at the right; bow and turret's front have the holes, where one sees them
        v.hits = [(V(-1.8, 5.6, 8.2), 0, 6.4, None), (V(-3.5, 8.4, 4.4), 0, 5.6, None), (V(-2.5, -5.8, 7.6), 0, 3.8, None), (V(-12.2, 3, 6.5), 0, 3.2, None), (spot(bow(8.2, -5)), 0, 2.2, None),
                  (spot(bow(7.2, -1.7)), .44, 1.5, None), (spot(bow(10.2, .3)), .58, 1.8, None), (spot(bow(9.2, 4.2)), .16, .8, None, (.5, -.35, -.25)), (spot(bow(7, 2.9)), .24, 1.4, None, (1, .5, -.18)),
                  (on(BOX, 5, CABIN, (.1, -.35))[0], .26, 1.3, None, (.5, -.6, .25)), (on(BOX, 2, CABIN, (-2.9, .2))[0], .45, 1.8, None), (V(-10.2, -2.5, 8.2), .55, 2.4, None), (V(-7.6, 2.2, 7.7), .35, 1.5, None), (V(-9.6, -4, 7.7), .22, 1.2, None, (.6, .1, 0)),
                  (V(2.4, -7, 6.65), .45, 1.6, None), (V(-5.4, 8.38, 4.3), .5, 1.6, None),
                  (T(SMALL, 6, WALLS, .5, .3), 0, 5, 'small'), (T(SMALL, 3, WALLS, 0, .2), 0, 1.8, 'small'), (T(SMALL, 7, WALLS, .95, -.7), .2, .9, 'small', (-.1, .35, .55)), (T(SMALL, 1, WALLS, .2, -.9), .3, 1.3, 'small', (.3, .4, 0)), (T(SMALL, 4, WALLS, .9, .2), .45, 1.5, 'small'), (spot(turret, 3.17, 1, 12.1), .17, .8, 'small', (.2, .4, -.45)),
                  (T(LARGE, 8, WALLS2, .3, .4), 0, 6, 'large'), (T(LARGE, 3, WALLS2, 0, .3), 0, 2.2, 'large'), (T(LARGE, 9, WALLS2, 1, -.8), .22, 1, 'large', (-.1, .4, .65)), (T(LARGE, 1, WALLS2, .2, -1), .32, 1.4, 'large', (.3, .45, 0)), (T(LARGE, 5, WALLS2, -1, .2), .5, 1.7, 'large'), (spot(turret, 3.85, 1.2, 12.5), .2, .9, 'large', (.25, .45, -.55))]
    def steel(c): c.spared = .7; c.lay(c.all, BRIGHT); c.bare = c.all * .5; c.rough = c.all * .55; clear(c, .8)
    def pipe(c): steel(c); c.lay(.45 * step(.9, .1, c.a), RUSTED); c.lay((c.LN[:, 0] < -.3) | (np.hypot(c.b, c.c) < .29), DARK * .6); c.lies -= 1
    def rack(c): c.lay(c.all, IRON * 1.25); clear(c, .8)
    def wheel(c): old(c); clear(c, .7)
    def mine(c): army(c); c.lies -= .7                                                                         # snow hides no one's colour
    def white(c): c.lay(c.all, WHITE); clear(c, 1.9); c.spared = .8

    # The hull: a tub between the tracks, a long slanted front, a box for the crew, a lower one for the engine
    v.on('CHASSIS')
    v.hull([(-12.6, 5.8), (-12.3, 2.6), (-11, 1.5), (9.4, 1.5), (11.7, 3.3), (11.9, 4.6), (11.1, 5.1), (8.8, 5.8)], [5.7, 5.7, 5.7, 5.6, 4.7, 4.7, 4.9, 5.3], old, fine=.35)
    def seams(c): up, y = c.N[:, 2] > .5, np.abs(c.y); return [np.where(up, (c.x - 8.5) * .65, 9), np.where(up & (c.x < 8.5), (y - 3.1) * .909 - (c.x - 5) * .416, 9)]
    heads = [spot(bow(x, s * y)) for s in (1, -1) for x, y in ((9.1, 1.2), (9.1, 4.4), (11, 1.6), (11, 4.1), (7.9, 1.2), (7.9, 3.5), (6, 2.8), (6.2, 4.7), (7.9, 5))]
    front = plates(main, lambda c: [np.abs(w) for w in seams(c)], heads, [(*spot(bow(x, y)), r) for x, y, r in ((6.9, .6, 2), (10.2, -.3, 2), (7.2, -4, 1.4))], .2)
    v.hull([(3, 7.4), (4.9, 7.4), (8.5, 6.75), (11.5, 5.2), (11.9, 4.6), (3, 4.6)], [5.6, 5.6, 5.35, 4.85, 4.7, 5.6], lambda c: (front(c), foot(c)))
    v.box((-12.7, -3.5), (-5.65, 5.65), (5.4, 6.5), old)
    v.stack(ENGINE, [(6.2, 0), *HOOD], plates(main, lambda c: [np.abs(c.x + 9.5), *(off(c.L, a, b) for a, b in rise(ENGINE, *HOOD))], [(x, y, z) for x in (-10.5, -9, -4.9) for y, z in ((1.35, 8.2), (-3.25, 8.2), (2.45, 7.4), (-4.35, 7.4))], [(-10.2, -.6, 8.2, 1.5), (-6.4, 2.2, 7.7, 1.5), (-7.4, -4.1, 7.7, 1.6)]))
    face = [(0, (2.6, -1.05), (-2.5, -1.05)), *((i, (1.25, -1.05), (-1.25, -1.05), (.8, 1.1), (-.8, 1.1)) for i in (1, 5)), *((i, (3, -1.05), (-3, -1.05), (2.2, 1.15), (-2.2, 1.15)) for i in (2, 4))]
    box = plates(main, lambda c: [off(c.L, a, b) for a, b in rise(BOX, *CABIN)], [q for i, *at in face for q in on(BOX, i, CABIN, *at)], [(*q, r) for i, x, y, r in ((5, .1, 0, 1.5), (1, -.3, 0, 1.3), (0, 1.5, -.3, 1.2), (4, -2.7, 0, 1.3), (2, 2.8, 0, 1.3)) for q in on(BOX, i, CABIN, (x, y))])
    def crew(c):          # a block between two black joints, one round its foot and its deck under the turret, and its walls a tone below the bow
        box(c); deck = c.N[:, 2] > .9; clear(c, .22); c.lay(np.where(deck, .88 * step(.12, .4, c.edge), .95 * step(.36, .2, c.z - np.where(c.x > 2.75, 7.4, 6.65))), JOINT)
    v.stack(BOX, [(6, 0), *CABIN], crew, w=.1)
    def slot(long, high): return lambda c: (main(c), np.multiply(c.col, .5, out=c.col), np.maximum(c.bare, 1, out=c.bare), c.lay(step(long, long - .08, np.abs(c.a)) * step(high, high - .08, np.abs(c.b)) * (c.LN[:, 2] > .5), BLACK, rough=1))          # darker than the hull, black inside and never glass
    v.box((-2.4, 2.4), (-.74, .74), (-.15, .16), slot(2.2, .5), at=[level(BOX, 4, CABIN)], both=True, w=.07); v.box((-1.4, 1.4), (-.66, .66), (-.15, .16), slot(1.18, .42), at=[level(BOX, 0, CABIN)], w=.07)

    # Welded on and tied on, none of it in the middle: a plate and spare links on its front, a rolled canvas at the right behind
    v.stack([(1.3, 1.2), (-1.3, 1.35), (-1.4, -1.15), (1.2, -1.3)], [(-.1, 0), (.2, .05)], thin(plates(rusty, None, [(x, y, .2) for x in (-1, .95) for y in (-.9, .95)])), at=bow(10.1, 2.7), w=.1)
    v.box((-.75, .75), (-.5, .5), (-.1, .3), lambda c: (c.lay(c.all, IRON * .75), c.lay(.7 * step(.2, .1, np.abs(c.b)), PALE)), at=[bow(10.3, y) for y in (-1.5, -2.7, -3.9)], w=0)
    v.roll((-11.2, -5, 6.95), (-7.6 if hurt else -5.6, -5, 6.95), .55, straps=1 if hurt else 2)

    # Mudguards over the front half of the tracks, and three plates at each side, none like the next
    guard, torn = [(.5, 6.35), (7.9, 6.4), (10.2, 5.55), (10.55, 5.95), (8.1, 6.7), (.5, 6.65)], [(.5, 6.35), (6.6, 6.4), (8.5, 7.05), (8.8, 7.55), (6.6, 6.7), (.5, 6.65)]
    for M, paint, o in ((None, main, torn if hurt else guard), (FLIP, rusty, guard)): sheet = plates(paint, lambda c: [np.where(c.N[:, 2] > .5, np.abs(c.x - 4.7), 9)], [(x, y, 6.65) for x in (1, 4.1) for y in (6.1, 7.9)], [(2.6, 7, 6.65, 1.5)]); v.hull(o, (5.5, 8.38), lambda c, sheet=sheet: (thin(sheet)(c), foot(c)), at=M)          # the right one comes from another wreck
    def flank(base, light, dark):
        """As pale as the hull above it although it stands upright, or the tank stands on bare wheels. Hit, all of them are sooty and none is black, so that no single one shines beside the others."""
        paint = aged(base, light, dark, .35)
        def skin(c): paint(c); clear(c, 3.1 if hurt else 2.1); c.spared = .72 if hurt else 0; hurt and c.lay(.55 * step(.4, .62, cloud(c.P * V(1, 1, .7), .55, 77, 3)), DARK)
        return skin
    near, far = (flank(SAND, PALE, EARTH), flank(mix(SAND, RUSTY, .2), SAND, EARTH)) if hurt else (flank(mix(PALE, SAND, .5), PALE, mix(SAND, EARTH, .4)), flank(mix(SAND, RUSTY, .18), PALE, mix(SAND, RUSTY, .4)))
    skirt = lambda a, b, low, top, paint=None, **k: v.hull([(a, top), (a + .2, low), (b - .25, low + .1), (b, top)], (8.08, 8.38), thin(plates(paint or near, None, [(x, 8.38, z) for x in (a + .6, b - .65) for z in (low + .6, top - .75)])), **k)
    skirt(.5, 4.3, 2.9, 6.3, at=None if hurt else [put(), FLIP]); skirt(-7.2, -3.5, 2.95, 5.95, both=True)          # hit: one is gone, and one hangs by a corner
    if hurt: skirt(-3.3, .3, 2.7, 6.05, far, at=hinged((-3.1, 8.1, 5.8), ('y', 24), ('x', 1))); skirt(-3.3, .3, 2.7, 6.05, far, at=FLIP)
    else: skirt(-3.3, .3, 2.7, 6.05, far, both=True)

    v.wheel([(x, 7, z) for x, z, r in ROAD], 1.5, 2, wheel, cols=10); v.wheel([(FRONT[0], 7, FRONT[1])], FRONT[2], 2, wheel, tyre=.14, cols=14); v.wheel([(BACK[0], 7, BACK[1])], BACK[2], 2, wheel, cols=10)
    v.track(('TREADSL01', 'TREADSR01'), ROAD + [FRONT, BACK], (5.9, 8.05), pattern='bars')

    # Before it: three posts on two beams, which push aside what is in the way
    v.hull([(11, 4.6), (13.2, 4.8), (13.3, 4.2), (11, 3.4)], (2.2, 2.9), IRON, both=True)
    for y in (4, 0) if hurt else (4, 0, -4): v.tube([(12.6, y, 6.6), (13.2, y, 4), (13.7, y, 1.6)], .36, steel, 6)
    if hurt: v.tube([(13.1, -4, 4.2), (13.5, -4.5, 2.6), (13.3, -5.6, 1.1)], .36, steel, 6)
    v.tube([(12.75, -6, 3.2), (12.9, -4.2, 4.4), (12.7, 0, 5.3), (12.75, 6, 5.5)] if hurt else [(12.75, -6, 5.5), (12.7, 0, 5.3), (12.75, 6, 5.5)], .27, IRON, 5)
    def plank(c): c.lay(c.all, PALE); c.lay(.5 * step(.5, .62, cloud(c.P * V(1, .35, 1.6), .8, 23, 2)), EARTH * .8); joints(c, [np.abs(c.y - 2.1)], .1); clear(c, .8); rivets(c, [(13.6, y, z) for y in (-4.6, 4.9, .8) for z in (1.5, 2.1)], .2)
    v.box((13.1, 13.5), (-1.7 if hurt else -5.8, 5.9), (1.2, 2.45), plank, turn=turned(('y', -11)))

    # Behind: a grille and the engine's two pipes, all at the left
    if hurt: v.box((-8.6, -4.3), (-2.3, .4), (8, 9), DARK, fine=.4, top=.3)
    def slit(c):          # a dark slot in a thin pale frame; its bars are painted, since bars of their own flicker from where one plays
        main(c); d = np.maximum(np.abs(c.x + 8.7) - 2.5, np.abs(c.y - 4.15) - 1.15); k = step(-.2, -.3, d) * (c.N[:, 2] > .9); c.lay(.8 * (c.N[:, 2] > .9), PALE); c.lay(k, DARK * .8); c.lay(.75 * k * step(.17, .1, np.abs((c.x + 8.7) / .68 % 1 - .5)) * step(-.3, -.5, d) * (1 if not hurt else step(.5, .3, np.abs(c.x + 9.6) - .6)), STEEL); c.lies -= 2 * k
    v.box((-11.2, -6.2), (3, 5.3), (6.3, 6.85), slit, top=.1)
    def holed(c): old(c); c.lay(.35 * c.all, IRON); clear(c, .5); [c.lay(step(.34, .24, np.hypot(c.a if abs(x) > .5 else c.b, c.c - z)) * (np.abs(c.LN[:, 0 if abs(x) < .5 else 1]) > .7), DARK * .7) for x in (0, 1) for z in (-.9, 0, .9)]
    for n, (y, lean) in enumerate(((2.1, 3), (4.2, -4))):
        v.box((-.75, .75), (-.85, .85), (-1.5, 1.5), holed, at=[put((-13.4, y, 5.05), turned(('z', lean)))], w=0)
        bent = hurt and n == 0; v.round([(0, 0), (0, .64), (.22, .64), (.24, .42), (2.1 if bent else 2.85, .42), (2.1 if bent else 2.85, .27), (1.6 if bent else 2.3, .25), (1.6 if bent else 2.3, 0)], along((-13.4, y, 6.5), (-14.6, y - .9, 8.6) if bent else (-13.4, y, 9.4)), pipe, 8, w=.06)

    # The army's colour: on both mudguards, on the engine, on a box behind, and on the beam before it
    v.on('HOUSECOLOR01')
    patch = [(5.8, 6.6), (7.95, 6.65), (9.1, 6.31), (9.15, 6.46), (8, 6.85), (5.8, 6.85)]; v.hull(patch, (6.1, 8.05), mine, both=not hurt, w=.1, **({'at': FLIP} if hurt else {}))
    if hurt: v.hull([(3.8, 6.6), (6.6, 6.65), (8, 7.28), (7.9, 7.45), (6.5, 6.85), (3.8, 6.85)], (6.1, 8.05), mine, w=.1)
    v.on('HOUSECOLOR01', lean=put((0, 0, -.25)) @ hinged((-4, -1, 8.2), ('x', -4), ('y', 10.5)) if hurt else None)          # hit: the lid of the engine stands open
    v.stack([(-3.9, .7), (-8.9, .7), (-8.9, -2.6), (-3.9, -2.6)], [(8, 0), (8.9, 0), (9.3, .35)], mine)
    v.box((-.35, .35), (-1.5, 1.5), (-.3, .3), mine, at=[put((-4.8 - k * 1.05, -.95, 9.25)) for k in range(4)])
    def chest(c): mine(c); gaps(c, np.where(c.N[:, 2] < .5, (c.z - 5.85) * .6, 9)); c.col = c.col * (1 - .6 * step(.1, 0, np.maximum(np.abs(c.y + 2.85) - .45, np.abs(c.z - 5.5) - .3)))[:, None]
    v.on('HOUSECOLOR01'); v.box((-13.6, -12.5), (-5, -.7), (3.7, 6.7), chest, top=.2)
    v.box((12.95, 13.3), (-5.2 if hurt else -5.7, 5.7), (2.7, 3.75 if hurt else 3.85), mine, turn=turned(('y', -12)), at=[hinged((13.4, 4, 3.3), ('x', 9), ('z', 4))] if hurt else None)

    # The turret: a ring for both, the small one, and the larger one that it gets out of scrap
    v.on('TURRET', turns=True)
    v.round([(0, 2.5), (.7, 2.5), (.7, 0)], put((*RING, 9.4), UP), DARK, 14, fine=.3)
    v.on('TURRET01', turns=True, lean=turret, set='small')
    def wall(plan, walls, back, rust, sides, cheeks, lid):
        """A turret out of plates: joints where its sides meet, down its back and round the plates on its cheeks, heads at all corners."""
        (low, g), (high, h) = walls; lines = rise(plan, *walls) + [on(plan, back, walls, (0, low - high), (0, high - low))] + [e for i, tri in cheeks for q in [on(plan, i, walls, *(V(*a) * 1.1 for a in tri))] for e in zip(q, q[1:] + q[:1])]
        paint = plates(main, lambda c: [np.where(c.N[:, 2] < .9, np.min([off(c.L, a, b) for a, b in lines], 0), 9)], about_roof(plan, high, h + .42) + [q for i, x in sides for q in on(plan, i, walls, *((s * x, y) for s in (1, -1) for y in (-1, 1)))], rust, .18)
        return lambda c: (paint(c), clear(c, .22), c.lay(.9 * step(low + .12, low - .05, c.c), JOINT), c.lay(.85 * step(lid[2] + .24, lid[2] + .1, np.hypot(c.a - lid[0], c.b - lid[1])) * (c.N[:, 2] > .9), JOINT))          # and a joint round its hatch
    def cheek(plan, i, walls, tri): v.stack(tri, [(-.05, 0), (.14, .04)], thin(plates(main, None, [(*(V(*a) * .68 + V(0, .05)), .14) for a in tri], [(0, -.35, .14, 1.1)])), at=against(plan, i, *walls), w=.08)
    TRI = {7: [(-1.25, -1.2), (1.3, -1.2), (.25, 1.25)], 1: [(-1.3, -1.2), (1.25, -1.2), (-.25, 1.25)]}; TRI2 = {9: [(-1.25, -1.4), (1.3, -1.4), (.25, 1.45)], 1: [(-1.3, -1.4), (1.25, -1.4), (-.25, 1.45)]}
    rust = lambda plan, walls, *at: [(*q, r) for i, x, y, r in at for q in on(plan, i, walls, (x, y))]
    v.stack(SMALL, [(9.75, .5), *WALLS], wall(SMALL, WALLS, 4, rust(SMALL, WALLS, (6, .1, 0, 1.5), (2, .3, 0, 1.4), (4, -1, 0, 1.2), (3, 0, 0, 1)) + [(-2.2, 2, 12.9, 1.1), (.9, -1.7, 12.9, 1)], ((6, 1.25), (2, 1.25), (4, 1.6)), list(TRI.items()), (-.6, .1, 1.6)), w=.1)
    for i, tri in TRI.items(): cheek(SMALL, i, WALLS, tri)
    def cover(c): main(c); q = np.hypot(c.b, c.c); c.lay(band(.98, 1.28, q, .07) * .8, JOINT); c.lay(.6 * step(.9, .2, q + .8 * (cloud(c.P, .8, 3, 2) - .5)), STAIN); c.lay(.85 * step(.35, .6, cloud(c.P, .5, 31, 2)) if hurt else 0 * c.all, SMOKE)
    v.round([(0, 1.6), (.3, 1.6), (.42, 1.4), (.42, 0)], put((-.6, .1, 12.85), UP), cover, cols=12)          # hit, it stays shut and is scorched
    def mantlet(plan, walls, x, top, tall, half, z, r):
        """Where the gun comes out: a flat rusty plate in a dark frame, bolted on, with a black hole torn into it, wider than the barrel."""
        (low, _), (high, h) = walls
        def skin(c):
            face = c.LN[:, 0] > .7; main(c); c.lay(face, RUSTED_PLATE); c.lay(.6 * face * step(.4, .62, cloud(c.P, .7, 61, 2)), STAIN); c.lay(.9 * step(.34, .16, c.a - plan[0][0] + h * (c.c - low) / (high - low)) * ~face, JOINT)
            c.lay(.9 * face * step(.24, .12, c.edge), JOINT); rivets(c, [(x - (x - top) * (q - tall[0]) / (tall[1] - tall[0]), .1 + s * (half - .36), q) for s in (1, -1) for q in (tall[0] + .36, tall[1] - .36)], .2)
            q = np.hypot(c.b - .1, c.c - z) / r * (1 + .5 * (cloud(c.P, 1.1, 8, 2) - .5)); c.lay(face * band(.9, 1.2, q, .1), WORN * .8); c.lay(face * step(1.06, .94, q), BLACK, rough=1)
        v.hull([(1, tall[0]), (x, tall[0]), (top, tall[1]), (1, tall[1])], (.1 - half, .1 + half), skin, w=.08)
    def rooted(x): return lambda c: c.lay(.9 * step(x + .5, x + .2, c.a), DARK)          # the barrel is black with powder where it slides out of its hole
    v.on('TURRETEL', turns=True, lean=turret, set='small')
    mantlet(SMALL, WALLS, 3.95, 2.9, (10.35, 12.65), 1.4, 11.6, .88)
    v.on('BARREL01', turns=True, lean=turret, set='small')
    v.gun(ROOT, (12.5, .1, 11.6), [(0, .7), (.42, .68), (.43, .5), (.84, .45), (.85, .64), (1, .62)], lambda c: (setattr(c, 'spared', .6), c.lay(c.all, GUN), c.lay(band(6.1, 6.7, c.a) + band(7.9, 8.5, c.a) + step(10, 10.1, c.a), PALE), clear(c, .4), rooted(2.75)(c)), cols=10)

    v.on('TURRETUP01', turns=True, lean=turret, set='large')
    v.stack(LARGE, [(9.75, .6), *WALLS2], wall(LARGE, WALLS2, 5, rust(LARGE, WALLS2, (5, 1.1, 0, 1.4), (4, 0, 0, 1.1), (6, 0, 0, 1.1), (8, -1.6, 0, 1.2), (2, 1.6, 0, 1.2)) + [(-3.3, 2.2, 13.5, 1), (1, -2.1, 13.5, .9)], ((8, 1.85), (2, 1.85), (5, 1.7)), list(TRI2.items()), (-.9, .1, 2.15)), w=.1)
    for i, tri in TRI2.items(): cheek(LARGE, i, WALLS2, tri)
    for i, x in ((8, .1), (2, -.1)): v.box((-1.3, 1.3), (-.95, .95), (-.05, .14), plates(rusty, lambda c: [c.edge], [(x, y, .14) for x in (-.9, .9) for y in (-.6, .6)], wide=.05), at=[against(LARGE, i, *WALLS2) @ put((x, 0, 0))], w=.08)
    def lid(c): main(c); q = np.hypot(c.b, c.c); c.lay(.5 * step(1.9, 1.2, q + .8 * (cloud(c.P, .8, 3, 2) - .5)), STAIN); c.lay(band(1.52, 1.82, q, .07) * .9, JOINT)
    v.round([(0, 2.15), (.28, 2.15), (.38, 2), (.38, 0)], put((-.9, .1, 13.35), UP), lid, cols=14)
    v.on('HOUSECOLOR05', turns=True, lean=turret, set='large')
    def strip(c):          # painted across the hatch, so it has a notch wherever the hatch's rim goes under it, its hinge, and wear
        mine(c); x, y = np.abs(c.a), np.abs(c.b); c.lay(.9 * step(.66, .7, cloud(c.P * V(.6, 1.3, 1), 1.3, 83, 2) + .14 * np.exp(-(c.edge / .25) ** 2)), SAND * .85); c.lay(step(.34, .26, np.abs(x - 1.72)) * step(.72, .8, y), BLACK); c.lay(.8 * step(.12, .05, np.abs(x - 1.72)), JOINT)
    v.box((-4.25, 2.45), (-1.3, 1.5), (13.3, 13.85), strip, w=.1)
    v.on('TURRETEL01', turns=True, lean=turret, set='large')
    mantlet(LARGE, WALLS2, 4.8, 3.5, (10.4, 13.2), 1.75, 11.9, 1.08)
    v.on('BARREL02', turns=True, lean=turret, set='large')
    v.gun(ROOT2, (14.7, .1, 11.9), [(0, .84), (.36, .84), (.39, .76), (.7, .74)], lambda c: (steel(c), rooted(3.2)(c), c.lay(.9 * band(5, 5.6, c.a, .1), DARK)), bore=0)
    v.on('HOUSECOLOR04', turns=True, lean=turret, set='large')
    def muzzle(c):          # two openings at each side that reach over its shoulder, and soot where the shot comes out
        mine(c); up = np.arctan2(c.c, np.abs(c.b)); c.lay(.8 * step(13.15, 13.7, c.a + .6 * (cloud(c.P, .9, 71, 2) - .5)), SMOKE)
        for x in (9.7, 12.35): c.lay(.4 * band(x - .65, x + .65, c.a, .2) * band(-.7, 1, up, .15), SMOKE); c.lay(band(x - .47, x + .47, c.a, .06) * band(-.6, .9, up, .06), BLACK, rough=1)
    v.gun(ROOT2, (14.7, .1, 11.9), [(.63, .7), (.635, 1.1), (.79, 1.1), (.795, .8), (.84, .8), (.845, 1.1), (1, 1.05)], muzzle, bore=.65, cols=12)

    # A rocket at the right, and after that one at the left
    for n, y, sets in (('01', -3.7, 'right'), ('02', 3.9, 'left')):
        s, M = (-1 if y < 0 else 1), put((-1, y, 14.1), turned(('y', -41)))
        v.on(f'MISSLERACK{n}', turns=True, lean=turret, set=sets)
        v.box((-3, 1.9), (-.3, .3), (-1.05, -.7), rack, at=[M]); v.hull([(-2, 12), (.4, 12), (.8, 12.6), (.5, 14), (-1.9, 12)], (y - .17, y + .17), rack); v.box((-1.7, .5), tuple(sorted((y + s * .3, s * 2.1))), (11.8, 12.15), rack)
        v.on(f'WEAPONA{n}', turns=True, lean=turret, set=sets)
        v.round([(-3.6, 0), (-3.7, .4), (-4, .55), (-3.7, .7), (0, .72), (2.6, .74), (3.3, .7), (3.75, .5), (3.95, .24), (4, 0)], M, white, 10, w=.05)
        v.on(f'HOUSECOLOR0{2 if n == '01' else 3}', turns=True, lean=turret, set=sets)
        v.hull([(-4.15, .55), (-2.2, .55), (-3.3, 1.25), (-4.25, 1.25)], .07, mine, at=[M @ put(turn=turned(('x', a))) for a in (45, 135, 225, 315)], w=0); v.round([(.3, .5), (.3, .77), (1.7, .77), (1.7, .5)], M, mine, 10, w=.04)
    return v

def various(hurt=False): from vehicles import finds, gla_ideas, gla_mended, rank_finds; v = rank_finds.scorpion(make(hurt), hurt); gla_mended.scorpion(v); gla_ideas.scorpion(v, hurt); return finds.dealt(v)
