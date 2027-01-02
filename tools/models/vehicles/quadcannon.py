# The Quad cannon of the GLA: an old lorry on half-tracks with a bed of planks, and on that a steel mount with four long thin barrels, which rise against aircraft. Scrap gives it a larger mount with thicker barrels, and then one with jackets, boxes of rounds and a dish.
from vehicles.quad_parts import *

REPLACES, DAMAGED = 'uvquadcann', 'uvquadcann_d'
OCHRE, PALE, BROWN, RUSTY = rgb(203, 176, 100), rgb(222, 202, 142), rgb(164, 134, 68), rgb(140, 84, 50)
IRON, LIGHT, GUNMETAL, BRIGHT = rgb(112, 116, 126), rgb(164, 168, 178), rgb(74, 76, 82), rgb(206, 206, 204)
WOOD, GREEN = rgb(122, 90, 62), rgb(112, 116, 84)
ROAD = [(x, 1.8, 1.36) for x in (-10.7, -7.9, -5.1, -2.3, .5)]; BACK, DRIVE = (-13.7, 2.85, 1.3), (3.1, 2.95, 1.25)
RING, RING2 = (-4.36, 0), (-5.39, 0)                                    # the axes of the first mount and of the two larger ones
RAISE, RAISE2 = (-5.77, 13.6), (-5.98, 13.4)                            # and about which their guns rise: x, z

# The mounts, one after the other: walls and what looks up. The first is bare dark steel; the first scrap brings blue steel plate, by which one knows it; with the second it is as at first, and tan things hang on it.
STEELS = dict(one=(rgb(96, 94, 104), rgb(204, 202, 210)), two=(rgb(66, 88, 126), rgb(172, 192, 216)), three=(rgb(92, 90, 98), rgb(198, 196, 204)))

def iron(c):
    """Bare steel, old: bright where it looks up."""
    plain(c); c.lay(step(.42, .9, c.N[:, 2]) * .8, LIGHT * 1.12)
plain = aged(IRON, LIGHT, IRON * .8, .25, 8)

def make(hurt=False):
    main, door, steel = aged(OCHRE, PALE, BROWN, .55, rust=RUSTY), aged(GREEN, GREEN * 1.15, GREEN * .85, .4, 4, rust=RUSTY), iron
    v = Vehicle(main, RING)
    v.look.update(track=rgb(58, 54, 48), bar=rgb(186, 166, 112))
    if hurt: v.fires, v.singed, v.smoke = [(16.2, 2.6, 6.6, 3.3), (-14.2, 4.2, 6.2, 4.4), (-9, 4.2, 15.5, 3.4), (-2.6, -2.2, 14.4, 3), (1.7, 2.2, 8.6, 3), (-15.6, -1.8, 13, 1.8)], .12, .34          # the last three: the gunner's front plate, the foot of the mount, the box behind
    lorry(v, main, door, steel, hurt); mount(v, main, steel, hurt); mounts(v, main, steel, hurt)
    return v

def lorry(v, main, door, steel, hurt):
    v.on('CHASSIS'); other = aged(rgb(170, 130, 86), rgb(188, 152, 106), RUSTY, .5, 6, rust=RUSTY * .85)          # the right mudguard comes from another lorry
    frame = coat(rgb(74, 66, 54), rgb(92, 82, 66), rgb(58, 52, 44))
    v.hull([(-16.4, 5.5), (-16.4, 4.6), (-14, 1.9), (17.6, 1.9), (18.6, 3.4), (18.4, 5)], 4.2, frame, fine=.35)
    # The bed: planks in an iron rim, a board at its front; behind, two boxes of rounds and a rolled canvas
    def bed(c): planks(c, c.y, 1.2, WOOD, gone=[(3, -17, -11.5), (4, -15.5, -12.8), (-4, -2, 3.5), (-5, .5, 4.5)] if hurt else ()); c.lay(step(.34, .26, c.edge) * step(.5, .8, c.N[:, 2]), IRON * .7)
    v.box((-17.05, 4.7), (-7.1, 7.1), (5.4, 6.2), bed, w=.1)
    rail = [(-17.05, 5.2), (4.7, 5.2), (4.7, 6.25), (-17.05, 6.25)]; v.hull(rail, (6.9, 7.2), frame, w=.08, at=FLIP); v.hull(rail, (6.9, 7.2), frame, w=.08, at=put((-.2, .5, -1.75), turned(('y', 4), ('x', 5))) if hurt else None)
    if hurt:                                                            # boards that stand up, broken, where nothing turns above them
        for x, y, a, b in ((-15.5, 3.9, -11, 76), (-15.9, -1.6, 9, 97), (-15.3, -5.2, -14, 60)): v.box((-2.2, 2.2), (-.5, .5), (-.1, .1), WOOD * 1.1, at=[put((x, y, 6.75), turned(('y', a), ('z', b)))], w=0)
    else:                                                               # out of the way of whatever turns above
        def crate(c): planks(c, c.z, .62, WOOD * 1.25, 3); c.lay(band(.55, .85, np.abs(c.a) / 1.25, .05), WOOD * .8)
        v.box((-16.8, -14.3), (2.6, 6.4), (6.2, 8.1), crate, w=.1); v.can((-15.6, -5.9, 6.2), None, door, size=(.9, 1.7, 2)); v.roll((-15.8, -4.2, 6.75), (-15.8, 1.6, 6.75), .55)
    for x in (-16.4, -11.4, -6.4, -1.4, 3.6): v.box((x - .22, x + .22), (7.05, 7.35), (5.1, 6.25), frame, both=True, w=0, fine=.6)
    v.hull([(4.25, 6), (4.7, 6), (4.7, 8.9), (4.25, 8.9)], 6.9, lambda c: planks(c, c.z, .95, WOOD * .9, 9))
    v.hull([(-17.1, 5.3), (-17.1, 4.3), (-15.9, 4.3), (-15.9, 5.3)], 6.6, frame, fine=.6)
    rollers(v, [(x, 6.6, z) for x, z, r in ROAD], 1.34, 2.2, steel); rollers(v, [(x, 6.6, z) for x, z, _ in (BACK, DRIVE)], 1.25, 2.2, steel)
    v.track(('TREADSL01', 'TREADSR01'), ROAD + [BACK, DRIVE], (5.05, 8.15), pattern='bars')

    # The cab: doors, windows all round, the right half of the windscreen behind a plate with a slit
    sill = lambda c: np.minimum(c.x - 5.3, 10.9 - c.x)
    def body(c, paint):
        paint(c); side = step(.6, .9, np.abs(c.N[:, 1])); d = rounded(c.x, c.z, (5.5, 10.9, 3.9, 11), .5); seam(c, side, d, .08, .5); c.lay(side * step(.06, -.06, rounded(c.x, c.z, (5.85, 6.75, 7.1, 7.4), .1)), DARK)
        c.col = c.col * (1 + .16 * side * np.exp(-((c.z - 6.55) / .14) ** 2) - .16 * side * np.exp(-((c.z - 6.25) / .12) ** 2))[:, None]
    low = [(4.9, 3.5), (11.2, 3.5), (11.4, 8.1), (4.9, 8.1)]
    def hit(c): body(c, main); shots(c, [(6.6, 5.1, 6.9), (8, 5.1, 6.2), (9.2, 5.1, 6.7), (10.3, 5.1, 5.6)] if hurt else [])
    v.hull(low, (-5.1, 0), lambda c: body(c, door)); v.hull(low, (0, 5.1), hit)
    def windows(c):
        main(c); side, ahead = step(.6, .9, np.abs(c.N[:, 1])), step(.5, .75, np.abs(c.N[:, 0])); up = (c.z - 8.3) / 2.3; lean = .35 * up
        pane(c, side, rounded(c.x, c.z, (5.75, 10.6, 8.3, 10.55), .35), up); pane(c, ahead, rounded(np.abs(c.y), c.z, (.2, 4.55, 8.35, 10.6), .3), up)
        if hurt: smashed(c, ahead * (c.N[:, 0] > 0), rounded(c.y, c.z, (.2, 4.55, 8.35, 10.6), .3), (c.y - 2.4) / 2.2, (c.z - 9.5) / 1.1)
        seam(c, side, c.x - 9.4, .1, -1.2)
    v.hull([(4.95, 8), (11.25, 8), (10.5, 10.95), (5.1, 10.95)], [5.05, 5.05, 4.75, 4.75], windows)
    shield = put((11.05, -2.35, 9.35), turned(('y', -14)))
    v.box((-.1, .22), (-2.2, 2.2), (-1.2, 1.2), lambda c: (steel(c), c.lay(step(.2, .12, np.abs(c.c - .3)) * step(1.6, 1.5, np.abs(c.b)) * (c.LN[:, 0] > .9), DARK)), at=[shield])

    # The bonnet, and mudguards that swing down behind the wheels
    def bonnet(c):
        main(c); up, nose = step(.6, .9, c.N[:, 2]), step(.6, .9, c.N[:, 0]); seam(c, up, c.y); seam(c, up, c.x - 11.5)
        for s in (1, -1):
            for i in range(4): c.lay(up * step(.05, -.05, rounded(c.x, c.y * s, (12.1, 13.1, 1 + i * .62, 1.35 + i * .62), .12)), DARK)
        c.lay(nose * step(.08, -.05, rounded(c.y, c.z, (-3, 3, 4.5, 6.2), .3)) * (.35 + .65 * step(.3, .36, np.abs((c.y / .6) % 1 - .5))), DARK); c.lies -= nose
        c.lay(up * step(.1, -.1, rounded(c.x, c.y, (14.6, 16.9, -3.2, -1.1), .2)) * .8, IRON)                                  # a mended place
    lid = put((-.1, 0, .35), turned(('y', -4), ('x', 2))) if hurt else None
    v.hull([(11.1, 4), (18.5, 4), (18.85, 4.7), (18.75, 6.3), (18.1, 7.05), (11.1, 8)], [4.3, 4.1, 4.1, 4, 3.7, 4.3], bonnet, w=.25, at=lid)
    outer = [(11, 3.2), (11.2, 5.1), (12.5, 6.25), (16.9, 6.25), (18.2, 5.5), (18.7, 4.2), (18.3, 4.2), (17.5, 4.9), (16.5, 5.15), (13.3, 5.15), (12.2, 4.4), (11.6, 3.2)]
    rings = [[(x + (0 if z < 4.5 else dx * (x - 14.9) / 4), y, z - (dz if z > 5.05 else 0)) for x, z in outer] for y, dx, dz in ((3.9, 0, -.35), (6.5, 0, 0), (7.35, -.35, .45))]
    for s in (1, -1):
        bent = put((.2, 0, .5), turned(('y', -6))) if hurt and s < 0 else np.eye(4)
        v.add(solid(rings, .2), other if s < 0 else main, FLIP @ bent if s < 0 else bent)
    for s in (1, -1): v.round([(-.9, .3), (-.3, .8)], put((18.35, s * 4.2, 5.35)), main, 10, w=0, fine=.5); lamp(v, put((18.4, s * 4.2, 5.35), turned(('y', -10))), (.9, .9), 'dead' if hurt and s < 0 else 'lit')
    v.hull([(18.9, 3.9), (18.9, 2.3), (19.7, 2.3), (19.7, 3.9)], 6.9, lambda c: (frame(c), c.lay(step(.2, .1, np.abs(np.abs(c.y) - 4.6) - .5) * .8, PALE)), w=.2, at=put((0, 0, -.3), turned(('x', -5))) if hurt else None); v.box((18, 19), (-3.4, -2.8), (2.6, 3.4), frame, both=True, fine=.5)
    v.box((5.1, 11.2), (4.9, 7.2), (2.95, 3.4), frame, both=True); v.can((8.6, 6.1, 3.4), turned(('z', 90)), door, size=(1, 1.9, 2.2)); v.box((6, 10.2), (-7, -5.3), (3.4, 5), steel, w=.15)
    v.tube([(5.1, -5.9, 3.2), (4.9, -5.95, 4.6), (4.9, -5.95, 9.2), (4.5, -5.95, 9.9)], [.34, .34, .34, .3], lambda c: (c.lay(c.all, RUSTY * .8), c.lay(step(9, 9.8, c.z), SOOT)), 8, fine=.8)

    tyres(v, {'TIRE01': (14.98, 6.22, 2.27), 'TIRE02': (14.98, -6.22, 2.27)}, 2.27, 2.4, main)
    v.on('HOUSECOLOR01', lean=put((.25, 0, .3), turned(('x', 2.5), ('y', 1.2))) if hurt else None)
    v.stack([(11.35, 4.5), (11.35, -4.5), (10.8, -5.05), (4.65, -5.05), (4.65, 5.05), (10.8, 5.05)], [(10.88, 0), (11.28, .05)], roof(4.65, 11.35, 5.05, 0, (-2.5, 2.5), [(8.6, .6, 1), (6.2, -3.6, .7)], 6), w=0)

def barrels(v, parts, at, root, end, r, flare, paint=BRIGHT, hurt=None):
    """Four of them, each a part of the game's that slides back: its root lies deep in the breech. hurt: of the lower left one the end before its clamp is bent, outwards, since the roof of the cab lies below: (from x on, a turn)."""
    long = end - root; M = [put((root, y, z)) for y, z in at]; profile = lambda *more: [(0, r), *more, (long - 1.8, r), (long - 1.6, r * 1.15), (long - .1, flare), (long, flare * .7), (long - .6, 0)]
    def skin(c): c.lay(c.all, paint); c.rough = c.all * .5; c.lay(step(long - 2.1, long - 1.95, c.a), GUNMETAL * .7); c.lay(step(r * .55, r * .45, np.hypot(c.b, c.c)) * (c.a > long - .8), DARK); c.bare = c.all * .6; c.lies -= 1
    if hurt: x = hurt[0] - root; v.add(bent(lathe(profile((x, r), (x + .25, r)), 8, 0), x, hurt[1]), skin, [M.pop(1)], of=[parts[1]]); parts = [p for i, p in enumerate(parts) if i != 1]
    v.round(profile(), M, skin, cols=8, w=0, of=parts)

def clamps(v, y, x, wide, z, paint):
    """A plate at each side that holds the upper and the lower barrel together, near their ends."""
    for s in (1, -1): v.stack([(x, s * y - wide), (x + .5, s * y - wide), (x + .5, s * y + wide), (x, s * y + wide)], [(z[0], .2), (z[0] + .35, 0), (z[1] - .35, 0), (z[1], .2)], paint, w=0, fine=.7)

def scarred(c, a, b):
    """The gunner's front plate has been hit: a long scar over its bend, from a to b up the plate."""
    gash(c, step(.25, .4, c.N[:, 0]), c.y, c.z - c.x, (-1.2, a), (.3, b), .4)
def footed(paint, hurt): return lambda c: (paint(c), hurt and gash(c, step(.5, .8, c.N[:, 0]), c.y, c.z, (.5, 7.4), (2.1, 10.1), .3))
def holed(c):
    """Holes burnt and shot into the box behind."""
    charred(c, [(-2.2, -1.5, 1.2, .95), (-.3, 1.1, 1.4, .6), (-2.2, .9, -.6, .55), (1, -1.8, .2, .5)])
def leaning(ring, hurt): return put((.05, 0, .1)) @ put((*ring, 6.3), turned(('x', -1.2), ('y', -1.3))) @ put((-ring[0], -ring[1], -6.3)) if hurt else None
def ring6(front, back, y, z, cut): return [(front, y - cut, z), (front - cut, y, z), (back, y, z), (back, -y, z), (front - cut, -y, z), (front, -y + cut, z)]           # an outline from above, its front corners cut off

def mount(v, main, steel, hurt):
    """The first one: a boat of plates, a narrow box for the gunner, two thin barrels at each side."""
    lean = leaning(RING, hurt); wall, top = STEELS['one']; k = dict(turns=True, lean=lean, set='one')
    v.on('TURRET', **k); v.round([(0, 3.2), (.5, 3.2), (.5, 0)], put((*RING, 6.1), UP), DARK, 12, w=0, fine=.2)
    v.add(solid([ring6(1.5, -9.4, 3.1, 6.3, .8), ring6(2.1, -9.7, 3.05, 7.2, .8), ring6(2.1, -10.9, 2.75, 10.8, .8)], 0), footed(welded(wall, top, 8.9, 3), hurt)); v.box((-9.9, -.5), (-2.3, 2.3), (10.75, 11.1), wall * .7, w=0, fine=.4)
    hull_ = welded(wall, top, 12.9, 5)
    def box(c): hull_(c); hurt and scarred(c, 14.4, 18.6); c.lay(step(.6, .8, c.N[:, 0]) * step(.06, -.06, rounded(c.y, c.z, (-1.1, 1.1, 13.3, 13.8), .15)), DARK * .6); c.lay(step(.95, .99, c.N[:, 2]) * step(.16, .24, c.edge), ARMY, team=True)
    v.add(solid([ring6(-1, -9.5, 2.1, 11, .6), ring6(-1.7, -9.3, 1.75, 14.3, .5), ring6(-4.3, -9.2, 1.55, 15.6, .4)], 0), box)
    lid(v, (-7.8, 0, 15.55), .9, steel); v.box((-6.1, -4.9), (-.55, .55), (15.5, 16.8), lambda c: (steel(c), c.lay(step(.6, .8, c.N[:, 0]) * step(.16, .22, c.edge), GLASS, .2)), w=0)
    v.on('TURRETEL', lifts=RAISE, **k)
    v.round([(-3.1, .85), (3.1, .85)], put((RAISE[0], 0, RAISE[1]), LEFT), GUNMETAL, 8, fine=.5)
    breech(v, 3.85, 1.5, (-10.5, -4.3), (11.55, 15.75), 'one', (14.67, 12.46), .72)
    clamps(v, 3.85, 5, .6, (11.75, 15.35), GUNMETAL)
    v.on(('BARREL01',), lifts=RAISE, **k)
    barrels(v, ['BARREL01', 'BARREL02', 'BARREL03', 'BARREL04'], [(3.82, 14.67), (3.82, 12.5), (-3.9, 14.67), (-3.9, 12.5)], -6.2, 8.6, .36, .56, hurt=hurt and (5.7, turned(('y', -4), ('z', 13))))

def breech(v, y, wide, x, z, which, axes, r):
    """The guns themselves at each side: a box of rough dark plate with pale louvres on its outside, and the collar of each barrel. Its lower corner behind is cut off: that end swings down when the guns rise."""
    wall, top = STEELS[which]; plate = welded(wall * .9, top, 99, 7, 4.2)
    def box(c):
        plate(c); out = step(.6, .8, c.LN[:, 1]); up = step(.6, .8, c.N[:, 2]); a, b = (c.x - x[0]) / (x[1] - x[0]), (c.z - z[0]) / (z[1] - z[0]); c.col = c.col * (1 + .55 * (1 - up) * (cloud(c.P, 1.1, 19, 2) - .5))[:, None]
        field = out * step(.05, -.05, rounded(a * 8, b * 5, (3.2, 7.4, .6, 4.4), .2)); c.lay(field, DARK * .8); c.lay(field * band(.14, .62, b * 5 / .76 % 1, .1) * step(0, .25, np.abs(a * 8 - 5.4)), top * 1.35)
        port = np.hypot(a * 8 - 1.6, b * 5 - 2); c.lay(out * band(.55, .9, port, .05), top * .9); c.lay(out * step(.6, .52, port), DARK * .7); seam(c, up, a * 8 - 4.7, .1, .6)
        if which != 'two': c.lay(up * step(.05, -.05, rounded(a * 8, c.b, (1.1, 4.1, y - wide / 2 + .3, y + wide / 2 - .3), .1)), ARMY, team=True)
    v.hull([(x[0], z[0] + 1.3), (x[0] + 1.3, z[0]), (x[1], z[0]), (x[1], z[1]), (x[0] + .5, z[1]), (x[0], z[1] - .5)], (y - wide / 2, y + wide / 2), box, both=True, w=0)
    v.round([(-.2, r), (1.5, r), (1.6, r * .6)], [put((x[1], s * y, q)) for s in (1, -1) for q in axes], GUNMETAL, 9, w=0)

def mounts(v, main, steel, hurt):
    """The two larger ones, broad blocks that fill the bed, of one shape and in two colours. They are narrow where the gun boxes swing down between front and foot. With the first scrap the barrels are thicker and have short collars; with the second come sleeves, boxes of rounds at the outside, belts over the top and a dish."""
    lean = leaning(RING2, hurt); k = dict(turns=True, lean=lean, ring=RING2); both = ('two', 'three'); AT = (15.87, 12.12)
    v.on(('OBJECT01', 'OBJECT02'), set=both, **k)
    v.round([(0, 3.9), (.5, 3.9), (.5, 0)], put((*RING2, 6.1), UP), DARK, 12, w=0, fine=.2)
    v.box((-15.6, -11.2), (-1.8, 1.8), (12.5, 15.5), lambda c: (main(c), seam(c, c.all, c.z - 14.7), hurt and holed(c)), w=.2); v.box((-13.5, -9.5), (-1.3, 1.3), (11, 12.7), GUNMETAL, w=0, fine=.5); v.handle((-13.9, -.7, 15.5), (-13.9, .7, 15.5), (0, 0, .35), GUNMETAL)
    for s, tub, tower, guns in (('two', 'OBJECT01', 'TURRETUP01', 'TURRETEL01'), ('three', 'OBJECT02', 'TURRETUP02', 'TURRETEL02')):
        wall, top = STEELS[s]; v.on(tub, set=s, **k); plate = footed(welded(wall, top, 8.9, 4), hurt)
        v.add(solid([ring6(1.5, -3.6, 5.3, 6.32, 1), ring6(2.1, -3.6, 5.2, 7.2, 1), ring6(2.1, -3.6, 3.95, 10.8, 1), ring6(1.9, -3.6, 3.7, 11.1, 1)], 0), plate)
        v.hull([(-11.2, 6.32), (-3.6, 6.32), (-3.6, 11.1), (-12.5, 11.1)], 3.68, plate, w=0); v.add(solid([[(-10.2, y, z), (x, y, z), (x, -y, z), (-10.2, -y, z)] for x, y, z in ((-11.4, 5.3, 6.32), (-11.5, 5.1, 6.9), (-11.9, 3.5, 8.3))], 0), lambda c, plate=plate, wall=wall: (plate(c), c.lay(c.all * .7, wall)))
        v.on(tower, set=s, **k); hull_ = welded(wall, top, 13, 6)
        def box(c, hull_=hull_):
            hull_(c); hurt and scarred(c, 16.4, 20.8); c.lay(step(.5, .8, c.N[:, 0]) * step(.06, -.06, rounded(c.y, c.z, (-1.5, 1.5, 13.9, 14.5), .2)), DARK * .6)
            c.lay(step(.93, .98, c.N[:, 2]) * step(.24, .32, c.edge), ARMY, team=True)
        v.add(solid([[(-1.9, 3.65, 11), (-11.2, 3.65, 11), (-11.2, -3.65, 11), (-1.9, -3.65, 11)], [(-2.9, 2.85, 15.2), (-11.05, 2.85, 15.2), (-11.05, -2.85, 15.2), (-2.9, -2.85, 15.2)], [(-5.6, 2.45, 17.1), (-10.9, 2.45, 17.9), (-10.9, -2.45, 17.9), (-5.6, -2.45, 17.1)]], 0), box)
        v.on(guns, set=s, lifts=RAISE2, **k); breech(v, 5.05, 2.5, (-13.1, -5.5), (11.3, 16.9), s, AT, 1)
    v.on(('TURRETUP01', 'TURRETUP02'), set=both, **k)
    lid(v, (-9.2, 0, 17.6), 1.05, steel); v.box((-7.2, -6), (-.6, .6), (17, 18.3), lambda c: (steel(c), c.lay(step(.6, .8, c.N[:, 0]) * step(.16, .22, c.edge), GLASS, .2)), w=0)
    v.on(('TURRETEL01', 'TURRETEL02'), set=both, lifts=RAISE2, **k)
    v.round([(-3.9, 1), (3.9, 1)], put((RAISE2[0], 0, RAISE2[1]), LEFT), GUNMETAL, 8, fine=.5)
    places = [(s * 5.05, z) for s in (1, -1) for z in AT]
    v.on('MUZZLEBACK', set='two', lifts=RAISE2, **k); jacket(v, places, -4.2, -1.7, 1.05, main); clamps(v, 5.1, 5.1, .75, (11.55, 16.7), GUNMETAL)
    v.on('MUZZLEBACK01', set='three', lifts=RAISE2, **k); jacket(v, places, -4.3, -.2, 1.35, main); clamps(v, 5.1, 3.6, .85, (11.55, 17.1), main)
    def rounds(c): main(c); seam(c, c.all, c.z - 15.1); c.lay(.7 * band(.5, .85, np.abs(c.x + 9.8), .05) * (c.N[:, 2] < .5), BROWN * .7)
    v.box((-11.6, -8), (6.2, 7.65), (11.9, 16), rounds, both=True, w=.16)
    belt_ = [(-10.9, 16.7), (-10.9, 18.6), (-10, 19.8), (-8.9, 19.6), (-7, 16.7)]; inner = [(-8.2, 16.7), (-9.3, 18.7), (-9.8, 18.9), (-10.1, 18.3), (-10.1, 16.7)]
    v.hull(belt_ + inner, (4.4, 5.7), lambda c: (main(c), c.lay((.5 + .5 * np.sin((c.x + c.z) * 7)) * .45, GUNMETAL)), both=True, w=.1)
    bend = (5.9, turned(('y', -3), ('z', 9))), (4.6, turned(('y', -3), ('z', 7)))
    for s, barrels_, r, flare, b in (('two', 'BARRELUP01', .48, .74, bend[0]), ('three', 'BARRELUP02', .52, .6, bend[1])):
        v.on(barrels_ + '01', set=s, lifts=RAISE2, **k)
        barrels(v, [f'{barrels_}0{i}' for i in (1, 2, 3, 4)], [(5.05, 15.87), (5.05, 12.14), (-5.2, 12.14), (-5.2, 15.85)], -7.4, 9.5 if s == 'two' else 8.6, r, flare, hurt=hurt and b)
    v.on('BARRELUP02MS01', set='three', lifts=RAISE2, **k)
    def brake(c): c.lay(c.all, BRIGHT * .95); c.lay(band(.55, .85, c.a, .05) + band(1.1, 1.35, c.a, .05), DARK); c.lay(step(.4, .34, np.hypot(c.b, c.c)), DARK); c.lies -= 1
    at = [put((8.3, y, z)) for y, z in ((5.05, 15.9), (5.05, 12.18), (-5.2, 12.18), (-5.2, 15.88))]
    if hurt: x, turn = bend[1]; at[1] = put((x, 5.05, 12.14), turn) @ put((-x, -5.05, -12.14)) @ at[1]                                                                         # it goes with the end of its barrel
    v.round([(0, .6), (.1, .8), (1.5, .74), (1.6, .64), (1.6, .36), (1, 0)], at, brake, 8, w=0, of=[f'BARRELUP02MS0{i}' for i in (1, 2, 3, 4)])
    v.on('RADARDISH01', set='three', **k)
    dish = put((-8.6, 0, 20.3), turned(('x', 24), ('y', -4), ('z', 20)) if hurt else turned(('y', -24))); a = np.linspace(-.62, .62, 7); R = 4.9
    def mesh(c): steel(c); c.col = c.col * (1.25 - .5 * np.maximum(np.exp(-((c.b * 1.45 % 1 - .5) / .1) ** 2), np.exp(-((c.c * 1.45 % 1 - .5) / .1) ** 2)))[:, None]; c.lies -= 1
    high = lambda t: 1.85 * np.sqrt(np.maximum(1 - (t / .74) ** 2, .05))
    v.add(solid([[(R - R * np.cos(t) + d - 1, R * np.sin(t), s * high(t)) for s, d in ((-1, 0), (1, 0), (1, .22), (-1, .22))] for t in a], 0), mesh, dish)
    v.tube([(-.8, 0, -1.6), (1.4, 0, -.9), (1.7, 0, 0)], .13, GUNMETAL, 5, at=dish); v.round([(0, .34), (.5, .3), (.5, 0)], dish @ put((1.45, 0, .05), turned(('y', 180))), OCHRE, 8); v.round([(0, .5), (1.9, .34)], put((-9, 0, 17.3), UP), GUNMETAL, 8)

def jacket(v, places, a, b, r, paint):
    """A plain sleeve round each barrel, with a strap near each end and a dark mouth."""
    long = b - a
    def skin(c): v.painter(paint)(c); [c.lay(.55 * band(t - .13, t + .13, c.a, .03), BROWN * .7) for t in (.5, long - .6)]; c.lay(step(long - .12, long - .05, c.a) * step(r * .86, r * .78, np.hypot(c.b, c.c)), DARK * .7)
    v.round([(0, r), (long - .2, r), (long, r * .92), (long, r * .5)], [put((a, y, z)) for y, z in places], skin, 12, w=0)

def various(hurt=False): from vehicles import finds, gla_ideas, gla_mended, ideas, rank_finds; v = rank_finds.quadcannon(make(hurt), hurt); gla_mended.quadcannon(v); ideas.armchair(v, hurt); gla_ideas.quadcannon(v, hurt); return finds.dealt(v)
