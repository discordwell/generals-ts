# China's gattling cannon: two bundles of barrels that turn, high up on a leaning arm, on a heavy foot of concrete with five sides. Silver guns of the same hand as the Gattling tank's, between them green boxes of cartridges.
from buildings.defense_china_parts import *

REPLACES = {s: [f'nbgattling_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HINGE, AXIS, FAR, FRONT = (-2., 0, 12.3), ((4.48, 13.57), (-4.56, 13.57)), 1.36, 10.5

def foot(b):
    tier(b, 9.7, [(-3, 0), (1.3, .2)], 8.4, lambda c: (rubble(rgb(212, 200, 170))(c), frost(c, 0, 1.4)), w=.25)
    def wall_(c): old(PALE_STONE * 1.08, (40, 4.5), 4, stain=.6)(c); frost(c, 1.2, 2.1)
    tier(b, 9.1, [(1.1, 0), (4, 1.1)], 7, wall_, w=.2); skyward(b.pieces[-1].sheets, .6)
    b.hull([(5, -3), (9.6, -3), (9.6, 1.4), (8.7, 3.7), (5, 3.7)], .85, lambda c: (old(PALE_STONE * 1.1, None, 4)(c), frost(c, 0, 2)), w=.3, at=[corner_at(i) for i in range(5)])
    tier(b, 8.7, [(3.5, .3), (3.75, 0), (4.1, 0), (4.35, .3)], 6.9, rim_of(5.8), w=.15); spare(b)
    first = len(b.pieces); tier(b, 7.5, [(4.1, 0), (5.35, 0), (5.6, .25)], 2.9, deck, w=.2); facing(b, first)
    # What lies on it: a large bolt at each corner, on both sides a hatch with two round eyes, behind a closed lid
    b.round([(0, .66), (.1, .66), (.22, .45), (.22, 0)], [corner_at(i, 6.15, 5.55) @ put(turn=UP) for i in range(5)], lambda c: (metal(OLIVE_STEEL * .72)(c), c.lay(.7 * band(.42, .58, np.hypot(c.b, c.c), .05), OLIVE_STEEL * 1.2), np.subtract(c.lies, .3, out=c.lies)), 10, w=.05, fine=1.2)
    b.box((3.5, 5.3), (-1.85, 1.85), (5.4, 5.72), hatch, at=[side_at(1), side_at(4)], w=.08, fine=1.3)
    b.box((3.7, 5.2), (-.95, .95), (5.4, 5.7), lambda c: (deck(c), c.lay(.55 * (c.LN[:, 2] > .8) * band(.14, .3, c.edge, .05), TANK_DEEP * .6)), at=[side_at(2)], w=.08)
    wall = lambda i, z: side_at(i) @ put((7.36 - (z - 1.1) * 1.1 / 2.9, 0, z), about('y', -20.8))
    b.rods([(tuple((wall(4, z) @ (.3, .8, 0, 1))[:3]), tuple((wall(4, z) @ (.3, -.8, 0, 1))[:3])) for z in (1.5, 2.3, 3.1)], .17, IRON * .8, 5)

OLIVE_STEEL = rgb(146, 156, 130)
def deck(c):
    """A thick plate of pale olive steel: cloudy paint, worn to the metal along its edge, a dark seam where it lies on the foot."""
    metal(OLIVE_STEEL)(c); c.col = c.col * (1 + .42 * (cloud(c.P, .34, 12, 3) - .5))[:, None]; c.lay(.34 * step(.5, .68, cloud(c.P, .5, 21, 3)), TANK_DEEP); side, way = beside(c); near = np.minimum(np.hypot(apothem(c) - 4.4, way) / 1.3 + 9 * ~np.isin(side, (1, 4)), np.abs(np.hypot(c.x, c.y) - 3.3) * 1.6); c.lay(.42 * (c.N[:, 2] > .5) * np.exp(-(near / 1.5) ** 2), TANK_DEEP * .62); c.lay(.45 * step(.3, .08, c.edge), OLIVE_STEEL * 1.25); c.lay(.5 * (c.N[:, 2] < .5) * step(4.75, 4.35, c.z), TANK_DEEP * .6); c.lies -= (c.N[:, 2] > .5) * (.06 + .5 * step(.58, .72, cloud(c.P, .3, 12, 3)))
def hatch(c):
    """A dark lid in a pale frame, in it two round glasses, each with a light in the middle"""
    top = c.LN[:, 2] > .8; metal(LEAD * .8)(c); c.lay(.6 * step(.2, .1, c.edge), OLIVE_STEEL * .9); q = np.hypot(c.a, np.abs(c.b) - .85); c.lay(top * step(.64, .54, q), IRON * .9); c.lay(top * step(.5, .42, q), DARK * .7); c.lay(top * step(.2, .1, q), OLIVE_STEEL * 1.2); c.lies -= 1.2 * (c.edge > .2)
def facing(b, first, up=.92):
    """A level plate all of which looks a little ahead: it is one even field as before, but the wind takes no snow from it (the drawing leaves less on what is quite flat)."""
    for p in b.pieces[first:]:
        for sh in p.sheets: n = np.array(sh.normal, float); n[n[:, 2] > .97] = (math.sqrt(1 - up * up), 0, up); sh.normal = n

def arm(b):
    def table(c): lead(c); c.lay(.5 * (c.LN[:, 0] > .9) * band(2.5, 2.75, np.hypot(c.b, c.c), .06), SILVER * .8); c.lies += .25
    b.round([(0, 3.15), (.2, 3.15), (.4, 2.95), (.4, 0)], put((0, 0, 5.62), UP), table, 24, w=.1); first = len(b.pieces)
    cheek = [(2.9, 5.9), (-2.6, 5.9), (-5.9, 10.9), (-5.5, 12.6), (-4.2, 14), (-2.6, 14.4), (-.9, 13.9), (.1, 12.4), (.2, 10.6)]
    def plate(c):
        green(c); side = np.abs(c.LN[:, 1]) > .5; c.col = c.col * (1 - .3 * side)[:, None]; q = np.hypot(c.a - HINGE[0], c.c - HINGE[2]); c.lay(.5 * side * band(1.25, 1.55, q, .05), TANK_DEEP * .6); c.lay(.45 * side * step(.55, .4, c.edge) * step(.2, .3, c.edge), TANK_PALE); c.lay(~side * .4, TANK_PALE); c.lies += rime(c, 7.5, 11.5)
    for s in (1, -1): b.hull(cheek, tuple(sorted((s * 1.15, s * 1.85))), plate, w=.18)
    rimed(b, first)
    def slats(c): lead(c); up = step(.1, .3, c.N[:, 0] + .4 * c.N[:, 2]); k = ridges(c.c, 1.25); c.lay(up * step(.45, .6, k), DARK * 1.1); c.lay(up * step(.4, .2, k) * .7, SILVER * .9); c.lies += up * (1.1 * step(.5, .3, k) - .3)
    b.hull([(2.2, 5.9), (-2, 5.9), (-5.2, 10.9), (-4.9, 12.4), (-3.9, 13.4), (-2.6, 13.8), (-1.2, 13.3), (-.4, 12.2), (-.3, 10.4)], 1.2, slats, w=.12)

def rime(c, low, high, seed=4):
    """Where snow holds on to a side: in ragged tongues that come down from its upper edge, from high to low above the ground."""
    return .95 * step(low, high, c.z + 3.4 * (cloud(c.P * V(1, 1, .5), .55, seed, 3) - .5)) * (c.N[:, 2] > .25)
def back(b): b.hull([(-4.2, 8.4), (-4.9, 8.2), (-7, 11.2), (-6.9, 12.3), (-5.2, 14.3), (-4.6, 14)], 1.55, signal, w=.16)

def housing(c):
    """The case of the motor, as silver as people know it: dark joints round it, and on its shoulder a dark lid in a pale frame."""
    silver(c); q = np.hypot(c.b, c.c); turn = np.arctan2(c.c, c.b); round_ = np.abs(c.LN[:, 0]) < .6; joints(c, (40, c.a + 40 * ~round_, -3.55), (40, c.a + 40 * ~round_, -.05), dark=.65, wide=.13); c.lay(.5 * round_ * band(-.5, -.25, c.a, .05), SILVER * 1.15)
    for mid in (.28 * np.pi, .72 * np.pi): d = np.maximum(np.abs((turn - mid) * 2.15) - .62, np.abs(c.a + 1.95) - 1.); c.lay(round_ * step(.26, .18, d), IRON * .8); c.lay(round_ * step(.04, -.04, d), DARK * 1.3); c.lies -= .6 * round_ * (d < .2)
    c.lay((c.LN[:, 0] < -.5) * step(1.2, 1.05, q), DARK * 1.4); c.rough[:] = .42; c.lies += .5 * (c.N[:, 2] > .6)
BRASS, STEEL_BLUE = rgb(196, 160, 84), rgb(160, 174, 184)
def box_(c):
    """A box of cartridges: pressed sheet, a cross of ribs on its outer side, a lid that is held by two straps"""
    metal(TANK_DEEP * .92)(c); x, z = c.a, c.c; out, top = np.abs(c.LN[:, 1]) > .5, c.LN[:, 2] > .8; c.col = c.col * (1 - .4 * out)[:, None]          # its sides look half way to the sky (`rimed`): so they are painted darker
    d = np.minimum(np.abs(x - z * 1.1), np.abs(x + z * 1.1)) * .67; c.lay(out * step(.3, .2, d) * step(.35, .45, c.edge), TANK_PALE * .95); c.lay(.7 * step(.3, .16, c.edge), TANK_PALE); c.lay(.8 * band(1.1, 1.4, z, .04) * ~top, TANK_DEEP * .45); c.lies += .8 * rime(c, 9.8, 13, 7) + (c.N[:, 2] > .65) * (.55 * step(.4, .62, cloud(c.P, .42, 6, 3)) - .12)
def guns(b, M, burnt=0., left=None, droop=None, **_):
    """burnt: how black it is, 0 to 1; left: the barrels that the right gun still has; droop: how far each bundle hangs (degrees), bent where it leaves its case: there the game spins it about its axis"""
    def sooty(paint, k, seed=1, size=.55, along=1.): return (lambda c: (paint(c), char(c, burnt + k(c), seed, size, along))) if b.hurt else paint
    def case(s): return sooty(housing, lambda c: .5 * step(-.5, .3, c.a) + .4 * (c.LN[:, 0] < -.5) + .5 * np.exp(-((c.a + 1.6) / 1.1) ** 2) * step(-.1, .7, (c.c + s * .8 * c.b) / 2.6), 5 + s)
    flame = sooty(box_, lambda c: .35 * step(-1.6, .2, c.a) + .2 * step(10.5, 8.6, c.c), 4)
    b.on('TURRETEL', True, M); b.round([(-5, .85), (5, .85)], put(HINGE, LEFT), lead, 14, w=.1)
    b.box((-2.9, -.3), (-2.7, 2.7), (14, 14.6), sooty(lambda c: (silver(c), c.lay(step(.3, .42, c.edge) * (c.LN[:, 2] > .8) * .55, IRON)), lambda c: .12, 9), w=.15)
    for y, z in AXIS:
        s = 1 if y > 0 else -1; b.round([(-4.5, 0), (-4.5, 1.2), (-4.2, 1.75), (-3.7, 2.15), (.3, 2.15), (.9, 1.95), (.9, 0)], put((0, y, z)), case(s), 18, w=.12)
        first = len(b.pieces); b.box((-3.9, .3), sorted((s * 4.3, s * 8)), (8.3, 11.9), flame, w=.2); rimed(b, first)
        chute(b, [(-1.9, s * 7.5, 11.5), (-1.9, s * 7.5, 12.4), (-1.9, s * 7.25, 13.2), (-1.9, s * 6.9, 13.9), (-1.9, s * 6.2, 14.6)], (1.7, .5), lambda c: (c.lay(c.all, BRASS, .45), joints(c, (.95, c.L[:, 2], 0), dark=.5)))
    for n, (y, z) in enumerate(AXIS):
        bent = np.eye(4) if not droop else put((1.6, y, z), turned(('y', droop[n]), ('z', -.4 * droop[n] * np.sign(y)))) @ put((-1.6, -y, -z)); axis = bent @ put((0, y, z))
        def rotor(c): c.lay(c.all, STEEL_BLUE, .4); c.lay(.8 * band(1.35, 1.75, c.a, .05) * (np.hypot(c.b, c.c) > 1.8), SILVER * 1.1); c.lay((c.a > 2.1) * .6, DARK)
        def tube_(c): c.lay(c.all, GUN * 1.6, .4); blotch(c, 1.05, .94, .3, 6); c.lay(.85 * step(7.65, 7.85, c.a), IRON * .62)
        hot = sooty(lambda c: (tube_(c), np.multiply(c.col, 1 - .5 * burnt - .3 * step(3, 7.5, c.a)[:, None], out=c.col)), lambda c: .8 * step(7.2, 8.4, c.a) + .5 * step(4, .5, c.a) - .05, 3, 1.1, .12)
        b.on(f'BARRELS0{n + 1}', True, M); b.round([(.8, 1.9), (2, 1.9), (2.2, 1.7), (2.2, 0)], put((0, y, z)), sooty(rotor, lambda c: .3), 18, w=.08); b.on(b.part, True, M @ bent); b.round([(2, .6), (9.7, .6), (9.9, .35), (9.9, 0)], put((0, y, z)), lead, 8, w=0, fine=.4)
        hold = lambda c: c.lay(c.all, STEEL_BLUE * .8, .45); spin(b, (2, y, z), (FRONT, y, z), .5, FAR, 6, hot, left=left if n else None); clasp(b, (5, y, z), (5.7, y, z), .7, FAR, sooty(hold, lambda c: .25))
        b.on(f'HOUSECOLOR0{n + 1}', True, M @ bent); clasp(b, (7.9 if b.hurt else 8.3, y, z), (9.4 if b.hurt else 9.3, y, z), .74, FAR, signal)
        if left and n: b.on(f'BARRELS0{n + 1}', True, M @ bent); [burst(b, [(2, 0, FAR), (4, 0, FAR), (5.2, 0, FAR + .5), (x, 0, FAR + out)], .5, hot, at=put((0, y, z)) @ round_x(60 * i), cols=8) for i, x, out in ((2, 6.4, 1.7), (5, 5.9, 1.3))]          # what is left of the two that have burst: bent outwards

def broken_guns(b, first, M, holes, **_):
    """The skin of both cases is folded back over what lies inside; the right box has burst open, its lid hangs by one side and a belt of cartridges out of it. M: how the guns stand"""
    tear(b, first, [(*(M @ V(x, y, z, 1))[:3], r) for x, y, z, r in holes], .7); b.on('TURRETEL', True, M)
    for y, z in AXIS: b.round([(-4.1, 0), (-4.1, 1.5), (.2, 1.75), (.2, 0)], put((0, y, z)), lambda c: (c.lay(c.all, rgb(66, 50, 38)), joints(c, (.9, c.a, 0), dark=.5)), 12, w=.05, fine=.5); s = np.sign(y); b.box((-3.6, 0), sorted((s * 4.6, s * 7.7)), (8.6, 11.3), lambda c: (c.lay(c.all, DARK), c.lay(band(.25, .85, c.b / .75 % 1, .1) * band(.2, .85, c.c / 1.3 % 1, .1), BRASS * .95)), w=.05, fine=.7)
    for i, (x, y, z, r) in enumerate(holes):
        if z > 14: mid = AXIS[y < 0]; out = unit(V(0, y - mid[0], z - mid[1])); [flap(b, V(x, *(np.array(mid) + out[1:] * 2.1)) + V(*way) * r * .75, out, way, r * 1.25, r, 80, 40, seed=i + k) for k, way in enumerate(((1, 0, 0), (-.5, 1 if y < 0 else -1, 0)))]
    b.box((-1.95, 1.95), (0, 3.5), (-.13, .13), lambda c: (box_(c), np.multiply(c.col, .8, out=c.col), char(c, .34, 6)), at=[put((-1.8, -8, 11.95), turned(('x', -118), ('z', 7)))], w=.08)
    b.on('TURRETEL', True); at = (M @ V(.1, -7.6, 9.8, 1))[:3]; path = [at, at + V(.7, -.5, .1), at + V(1.1, -.8, -1), at + V(.9, -.7, -2.4), at + V(.3, -1., -3.7)]; chute(b, path, (1.5, .5), lambda c: (c.lay(c.all, BRASS * 1.08, .45), joints(c, (.8, c.z + .4 * c.x, 0), dark=.55)))

def fallen(down):
    """How the corner ahead on the right has given way, for `give_way`: the deck and the strip of colour bend down there by so much"""
    at = lambda r, a, d: (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), d); return [at(4.7, -36, 0), at(10.5, -36, down), at(10.5, 36, 0), at(10.5, 108, 0), at(10.5, 180, 0), at(10.5, 252, 0)], [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5), (0, 5, 1)]

# What it has suffered: how far the corner of its foot has sunk; corners of the foot (x, y, z, radius) that are broken off, the first of them on the side from which one plays, and a hole in the deck; holes in the guns, as they lie at rest; how black they are; which barrels are left on the right gun, how far each bundle hangs; how far the arm leans (degrees); where it has burnt, as it stands
WOUNDS = {'whole': dict(look=dict(bright=.96)), 'damaged': dict(down=.9, foot=[(7.6, -5.5, 1.3, 2.4), (7, 5.1, 3.2, 2.6)], deck=[(4.9, -3.5, 5.2, 1.5)], guns=dict(holes=[(-1.5, 5.9, 15.1, 1.45), (-1.8, -6., 15.1, 1.3), (-.9, -6.6, 12., 1.8), (.2, -7.9, 9.6, 1.7)], burnt=.2, droop=(0, 5)), lean=4, soot=[(4, -3, 6.6, 4.6), (-4, 5, 7.5, 4.2), (1, 2, 8, 3.5), (6, 5, 4, 3)], look=dict(bright=.95)),
          'ruin': dict(down=2.2, foot=[(7.5, -5.4, 1.2, 3.1), (-3, -8.8, 3, 3.4), (-9, 0, 3.4, 2.6)], deck=[(4.6, -3.3, 4.6, 1.9), (-1, 5.2, 5.4, 1.4)], guns=dict(holes=[(-1.5, 5.9, 15.1, 1.9), (-1.8, -6., 15.1, 1.7), (-.9, -6.6, 12., 2.2), (.2, -7.9, 9.6, 2.2), (-3, 8, 9.4, 1.8)], burnt=.34, left=(0, 1, 3, 4), droop=(-2, 10)), lean=9, soot=[(4, -3, 7, 5.6), (-4, 5, 7.5, 5.2), (1, 1, 8, 5), (-3, -7, 4.6, 4), (-8, 1, 4.6, 4)], look=dict(bright=.95))}

def make(state='whole'):
    w = WOUNDS[state]; b = Building(old(), state, ['PLANE02'] if state != 'whole' else ()); b.soot = w.get('soot', []); b.look |= w.get('look', {}); up = raised(b, ('TURRETEL', 'BARRELS01', 'BARRELS02', 'HOUSECOLOR01', 'HOUSECOLOR02'), HINGE, 45, 5.77)
    b.on('body'); foot(b); tilt = w.get('lean', 0); lean = put((0, 0, 5.8), turned(('x', -tilt), ('y', tilt * .6))) @ put((0, 0, -5.8))
    if b.hurt:
        scorched(b); b.floor(five(6.6), 4.05, gloom); spare(b); give_way(b, 0, *fallen(w['down']), 1.4, 3.4); holes = w['foot'] + w['deck']; tear(b, 0, holes, .8); edge_iron(b, 0, holes, 3, .9); core(b, 9.1, [(8.6, 1.2, -1), (7.9, 2.4, -1), (7., 3.3, -1)], w['foot']); spill(b, w['foot'], (.5, 1.5)); b.litter((0, 0, .05), 17, 34, (.6, 1.9), (PALE_STONE * .85, ROOF_STEEL * .7, SOOT * 1.5, rgb(104, 84, 64)), seed=21, flat=10, free=lambda x, y: math.hypot(x, y) < 10)
        for x, y, z, r in w['deck']: a = math.atan2(y, x); [flap(b, (x + r * .8 * math.cos(a + t), y + r * .8 * math.sin(a + t), z + .1), (0, 0, 1), (math.cos(a + t), math.sin(a + t), 0), 1.7, 1.5, 75, 30, seed=k) for k, t in enumerate((1.9, 3.4, -1.7))]
    first = len(b.pieces); b.on('TURRET', True, lean); arm(b); b.hurt and scorched(b, first, 1.1); b.on('HOUSECOLOR03', True, lean @ put((-5.6, 0, 11), turned(('x', 2.2 * tilt))) @ put((5.6, 0, -11))); back(b); first = len(b.pieces); g = w.get('guns', {}); guns(b, lean @ up, **g)
    if b.hurt: broken_guns(b, first, lean @ up, **g)
    b.on('body'); return b
