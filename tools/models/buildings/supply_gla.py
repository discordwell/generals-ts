# The GLA's supply stash, to which its workers carry on their backs what they have found: an open hall of clay with a wide gate in front and an arched one at its side, full of sacks and crates; on its dark flat roof two old machines and a green crate; an orange cloth with a ring of claws over the gate, another behind; a tower with a golden dome; a hut with a roof of sheet and a round cistern; a tall pillar. Behind it a wall, and goods wherever there is room.
# States: whole, damaged, ruin; and `fort`, `fort_damaged`, `fort_ruin`, the same with sandbags and wire.
from buildings.supply_gla_parts import *

def models(kind, end): return [f'ubs{kind}{f"_{end}{n}" if end else f"_{n}" if n else ""}' for n in ('', 's', 'n', 'ns')]
REPLACES = {f'{fort}{state}'.strip('_') or 'whole': models('pplyeg' if fort else 'upply', end) for fort in ('', 'fort') for state, end in (('', ''), ('_damaged', 'd'), ('_ruin', 'e'))}
HIDDEN = {'whole': [], 'damaged': [], 'ruin': [], 'fort': ['1BLOCKEDWINDOW0', '1BARBWIRE01', '1BARICADEX01']}          # what is not solid in the game's models and goes all the same; its cones and pools of light stay by night
LOW, ROOF, TOP = .4, 17.3, 22.2                                          # the ground, the roof of the hall, its parapet
HALL, TOWER, HUT = box(-15.5, 23.1, -19.3, 11.5), box(9.4, 29.7, 17.5, 38.9), box(-26.8, -12.8, -39.3, -26.5)
GATE, SIDE = (-12., 2.6), (7., 15.5)                                     # from, to: along Y in front, along X at its right side
PLOT = [(-17.2, -21), (31.3, -21), (31.3, 40.4), (-9.1, 40.4), (-9.1, 13.7), (-17.2, 13.7)]
DOME = (19.4, 28.2, 30.9)
CLAY_, SPOTS = rgb(238, 220, 154), rgb(206, 170, 92)
TAR, TEAL, STEEL, BOARDS = rgb(92, 88, 86), rgb(74, 110, 104), rgb(154, 156, 150), rgb(184, 156, 108)

def boarded_up(z0, z1, gain=1.35):
    """The parapet: brown boards that lie, a batten below, a beam on top that the sun has bleached to orange"""
    def paint(c):
        up = np.abs(c.N[:, 2]) < .6; planks(BOARDS, 1.45, 5)(c); c.col = mix(c.col, np.broadcast_to(BOARDS, c.col.shape), .4); blotch(c, 1.16, .84, .16, 5); joints(c, (8.2, c.t, 2), dark=.22, wide=.2); c.col = c.col * (1 + (gain - 1) * up)[:, None]; c.lay(.9 * up * band(z0 + .9, z0 + 1.5, c.z, .07), BOARDS * .78); c.lay(np.maximum(1. * ~up, step(z1 - 1., z1 - .85, c.z)), rgb(194, 142, 84) * (.90 + .2 * cloud(c.P, .5, 9, 2))[:, None]); c.col = c.col * (1 - .22 * up * np.exp(-((c.z - z1 + 1.) / .14) ** 2))[:, None]
    return paint

def clean(b, paint, less=.09, snowed=0):
    """Less dust and snow than the toolbox lays, and none where it has burnt: on red sand all roofs and goods would be red, and a burnt roof would be white in winter"""
    def skin(c):
        paint(c); snowed and drifted(c, snowed - .18 * b.hurt); c.lies -= less + .07 * b.hurt
        for *p, r in b.soot: c.lies -= .75 * step(1.25, .5, np.linalg.norm(c.P - V(*p), axis=1) / r)
    return skin
def smoked(b, coat, much=.75):
    """Walls of a house that has burnt: soot has gone up them in tongues, most of it high up"""
    def paint(c): coat(c); n = cloud(np.c_[c.t * .55, c.z * .10, c.t * 0], .55, 13, 3); c.lay(much * (np.abs(c.N[:, 2]) < .6) * step(.50, .68, n + .16 * step(2, 17, c.z)), SOOT * 1.3)
    return paint if b.hurt else coat

def ground(b, H):
    """Broken flat stones from the gate to the side door and round the tower, trodden earth on them; the concrete plate of hut and cistern; the wall behind."""
    def under(c, rooms):
        """What lies inside broken walls is dark, and no snow is there: else one looks through the house onto white ground"""
        for (x0, y0), _, (x1, y1), _ in rooms * b.hurt: on = (c.N[:, 2] > .6) * step(.8, 1.4, np.minimum.reduce([c.x - x0, x1 - c.x, c.y - y0, y1 - c.y])); c.lay(.8 * on, rgb(62, 50, 40) * (.7 + .6 * cloud(c.P, .5, 44, 3))[:, None]); c.lies -= on
    def paint(c):
        c.lay(c.all, EARTH * .97, .95); blotch(c, 1.10, .88, .06, 4); c.col = c.col * (1 + .28 * (cloud(c.P, .5, 9, 3) - .5))[:, None]; lane = np.maximum(band(GATE[0] - 2, GATE[1] + 2, c.y + 1.4 * np.sin(c.x * .3), 2) * step(-6, 2, c.x), band(SIDE[0] - 4, SIDE[1] + 2, c.x, 2) * step(6, 0, c.y)); flags(c, 1 - .7 * lane, 6.2, dark=.18); paved(c, lane * .9, (6.5, 4.4), left=.5)
        for x, y, r in ((27, -6, 3.4), (11.5, -14, 3.), (29, 12, 2.6), (-4, 24, 3.2)): d = np.hypot(c.x - x, (c.y - y) * 1.3) / r + .9 * (cloud(c.P, .35, int(x + 50), 2) - .5); c.lay(.45 * step(1.1, .55, d), SOOT * 1.5)
        for x, y, r in ((21.5, -20, 4.), (-3, 28, 4.)): d = np.hypot(c.x - x, c.y - y) / r + 1.1 * (cloud(c.P, .5, int(x + 90), 3) - .5); c.lay(.7 * step(.8, .45, d), FLOUR)          # what has run out of a sack
        if H['ash']: c.bare = np.maximum(c.bare, ashes(c, H['ash']) * .9)
        indoors = (c.x > -15) & (c.x < 22.5) & (c.y > -18.8) & (c.y < 11); c.col = c.col * (1 - .52 * step(23.5, 15, c.x) * step(-19.5, -14, c.y) * ((c.x > -15) & (c.y < 11)))[:, None]; b.hurt or pool(c, 6, -4, 2, 24, .7); c.glow = c.glow * np.where(indoors, 1, .45)[:, None]
        for x, y in H['lamps']: pool(c, x, y, 1, 11, .4)
        under(c, [TOWER]); c.lies -= indoors * b.hurt; frosty(c, .31)
    b.slab(bitten(PLOT, [(31.3, 9, 2.4), (22, 40.4, 2.), (-9.1, 30, 1.8)], 3), LOW, 3, paint, fine=.75, w=.15)
    b.slab(bitten(box(-28.6, 4, -42, -23.3), [(4, -42, 3.2), (-28.6, -30, 1.4)] + H['plate'], 4), 1.3, 4, lambda c: (concrete(rgb(164, 142, 104), (8, 8), 1.3, 6)(c), under(c, [HUT])), w=.25, fine=.9)
    worn(b, [(30.4, 41.5), (-31.5, 41.5), (-31.5, -25.8)], (-2.5, 9.7), 1.7, .25, .4, .25, False, H['wall'], r=.5, paint=mud(rgb(232, 218, 176), 9.4, bare=.2, brick=SPOTS, gain=1.45, flakes=.85, splash=2.5), seed=2)

def burnt_strip(b, whole=.63):
    """The strip of the army's colour: as thin in a broken house as in a whole one, and black and flaked where fire has been at it. whole: how much of it is left, .5 to .65"""
    coat = colour_of(b)
    def paint(c): coat(c); n = cloud(np.c_[c.t * .5, c.z * .6, c.t * 0] if whole > .6 else c.P * V(1, 1, 0), .6, 31, 3); k = step(whole, whole + .08, n); c.lay(.9 * k, SOOT * 1.2); c.team = c.team * (1 - .9 * k); c.col = c.col * (1 - .25 * step(.46, .60, n) * (1 - k))[:, None]
    return paint if b.hurt else coat
# Its windows are holes, where the original's are: few, narrow, each of another shape; what is lit in the original by night is lit here, and no board covers all of it. (side, along it, wide, from, to, lit); boards over them when it is a fort: (along, up, degrees, long, wide)
FRONT, LEFT_OF = [(23.1, GATE[1]), (23.1, 11.5), (-15.5, 11.5), (-15.5, -19.3), (SIDE[0], -19.3)], [(SIDE[1], -19.3), (23.1, -19.3), (23.1, GATE[0])]          # the hall's walls go from gate to gate in two pieces, so that they can be broken anywhere; what lies over the gates are pieces of their own
HALL_HOLES = ((FRONT, 1, ((0, 5.7, 1.3, 7.8, 11.2, 1), (1, 28.4, 2.1, 6.6, 9., 1), (2, 6.2, 1.5, 7.4, 11.4, 1), (2, 23.6, 1.1, 9., 12.2, 0), (3, 7.9, 1.6, 6.6, 10., 1)), (((.2, .3, -24, 4.6, 1.3),), ((.1, .5, 6, 5.4, 1.4), (-.2, -1., -13, 4.8, 1.2)), ((0, 0, 58, 6.6, 1.5),), (), ((.3, -.9, -31, 6.2, 1.3),))),
              (LEFT_OF, 2, ((1, 5.1, 1.7, 7.2, 11.2, 1),), (((.1, 1.3, -9, 5.4, 1.2), (-.2, -1.5, 17, 4.6, 1.1)),)))
TOWER_HOLES = ((0, 4.2, 1.1, 11.8, 17.2, 1), (0, 15.9, 1.4, 13.6, 18.2, 1), (1, 10.5, 2., 14.8, 18.8, 0), (2, 4.2, 1.2, 12.2, 17.6, 1), (3, 15.6, 1.5, 13.4, 16.6, 1))
TOWER_BOARDS = ((), ((.2, -1., -24, 5.2, 1.3),), ((-.2, 1.2, 25, 7.8, 2.2), (.3, -1., 21, 7., 2.1), (-.3, .1, -56, 6.4, 1.3)), ((.1, 0, -38, 6.4, 1.5),), ())
def holes_of(b, windows): return [slit(side, at, wide, low, high, bool(on) and b.state != 'ruin') for side, at, wide, low, high, on in windows]          # where it has burnt the toolbox puts the lamps out
def hall(b, H):
    """Four walls of clay with two gates through which one sees the goods, the strip of colour, a roof deep inside its parapet."""
    hurt = H['hall']; x0, x1, y0, y1 = -15.5, 23.1, -19.3, 11.5; coat = smoked(b, mud(CLAY_, top=17, amount=.45, bare=.7, brick=SPOTS, gain=1.44, coarse=.95))
    def inside(c): mud(WALL * .52, bare=.5)(c); b.hurt or pool(c, 2, -4, 13, 26, .55)
    for path, seed, windows, boards in HALL_HOLES:
        holes = holes_of(b, windows); clay_walls(b, path, (-1.5, 18.6), 1.6, holes, hurt, closed=False, lean=.25, w=.45, paint=weeping(b, coat, path, holes, False, seed), inside=inside, seed=seed)
        if H['fort']: shut(b, path, (-1.5, 18.6), holes, boards, .25, hurt, False)
    b.on('body', lean=H['lintel']); b.walls([(x1 - .15, GATE[0] - .2), (x1 - .15, GATE[1] + .2)], (13, 18.6), 1.5, closed=False, lean=.1, w=.2, paint=coat); b.on('body', lean=H['arch']); M = put((sum(SIDE) / 2, y0 + .12, 0), about('x', 90)); a = (SIDE[1] - SIDE[0]) / 2; curve = [(-a * math.cos(t), 11.4 + 3.4 * math.sin(t) ** .8) for t in np.linspace(0, np.pi, 11)]; plate = curve + [(a, 18.6), (-a, 18.6)]; b.add([panel(M, plate[::-1]), panel(M @ put((0, 0, -1.5)), plate[::-1], (), True), rim(M, plate[::-1], 1.5)], coat)
    ring = np.array([(q * (1 + .8 / a), 11.4 + (z - 11.4) * 1.2) for q, z in curve]); b.add([grid(np.stack([np.c_[np.array(curve), np.full(11, .25)], np.c_[ring, np.full(11, .25)]]), np.broadcast_to(V(0, 0, 1.), (2, 11, 3))), grid(np.stack([np.c_[ring, np.full(11, .25)], np.c_[ring, np.full(11, -.1)]]), np.broadcast_to(unit(np.c_[ring - (0, 11), np.zeros(11)]), (2, 11, 3)))], shining(mud(CLAY_, bare=0), 4), M)
    if H['fort']: [board_(b, long, wide, [M @ put((x, y, .4 + .36 * i), about('z', turn))], rgb(206, 168, 112) * (1 - .12 * (i % 2)), 11 + i) for i, (x, y, turn, long, wide) in enumerate(((-.6, 9.4, 31, 12.6, 2.1), (.5, 4.6, -16, 11.4, 2.), (-2.2, 6.4, 74, 11., 1.7))[:2 if H['ruin'] else 3])]          # the side gate: as the original's, large and askew, and one still gets through
    b.on('body'); lost = [(x, y, r * 1.05, z) for x, y, r, z in hurt] + H['notches']; strip = [(x, y, r * 1.02) for x, y, r, *_ in lost] + H['strip']
    if not b.hurt: parapet(b, shrink(HALL, .25), (17.8, TOP), thick=1.3, top=.35, wave=.28, paint=boarded_up(17.8, TOP), low=ROOF, seed=5); parapet(b, shrink(HALL, -.55), (16.45, 17.6), wide=1., thick=1.2, lean=.05, top=.2, foot=0, wave=.1, paint=burnt_strip(b), low=16.9, seed=6, sky=.6)
    else: steps_left(b, shrink(HALL, .25), (17.3, TOP), 1.3, lost, boarded_up(17.8, TOP), tilts=H['tilts'], cast=True, seed=5); steps_left(b, shrink(HALL, -.6), (16.15, 17.6), 1.25, strip, burnt_strip(b, .68 if H['ruin'] else .76), rows=1, sky=.6, seed=6)
    n = len(b.pieces); field = bitten(shrink(HALL, 1.2), [(x, y, r * .95) for x, y, r, z in hurt if z < 15], 2); top = put((0, 0, ROOF)); b.add([panel(top, field, H['holes'])] + [rim(top, h, 1.1, False) for h in H['holes']] + ([rim(top, field, 1.1)] if hurt else []), packed(TAR)); b.calm.append(b.pieces[-1])
    for h in H['holes']: m = h.mean(0); s = np.ptp(h, axis=0) / 2; b.rods([((m[0] - s[0] * 1.15, m[1] + q * s[1], ROOF - 1), (m[0] + s[0] * 1.15, m[1] + q * s[1] * .7, ROOF - 1.2 - 3 * (i == 1))) for i, q in enumerate((-.5, .1, .6))], .42, TIMBER * .7, 5)
    if H['sunk']: sunk(b, H['sunk'], 3, 16.5, b.pieces[n:])          # only the roof gives way: clay does not bend
    for y in (GATE[0] - .7, GATE[1] + .7): b.box((22.6, 23.9), (y - .65, y + .65), (0, 13.2), planks(TIMBER, 1.3, level=False), w=.15)
    b.on('body', lean=H['lintel']); b.box((22.7, 24.1), (GATE[0] - 2, GATE[1] + 2), (13.1, 14.6), planks(TIMBER * 1.1, 1.5), w=.2); b.on('body'); ends = [x for x in np.arange(-14.4, 6.1, 4) if all(math.hypot(x - q[0], -19.2 - q[1]) > q[2] * 1.12 for q in hurt)]
    if ends: beams(b, (ends[0] - .01, -19.2, 15.1), (ends[-1] + .01, -19.2, 15.1), 4)          # only where there is a wall for them to lie in

def stored(b, H):
    """What one sees through the gates."""
    sacks(b, (), heap_of_sacks(-10.5, -6, LOW, 4, 3, 0) + heap_of_sacks(2, 8.4, LOW, 3, 2, 90) if H['fort'] else heap_of_sacks(-10.5, -6, LOW, 5, 4, 0) + heap_of_sacks(2, 8.4, LOW, 4, 3, 90) + heap_of_sacks(-6, -2, LOW, 3, 2, 8), seed=4); sacks(b, [(15, 7.6, LOW), (17.6, 8.6, LOW), (20.4, 8.2, LOW), (16.6, 5.6, LOW)], seed=5)
    for M, size, colour, mark in (((-4, 5, LOW, 6), (6, 6, 5.4), CRATE, 0), ((17, -15.6, LOW, 3), (6, 4.6, 4.6), FIELD, 1), ((-9, -14, LOW, 10), (7, 6, 5.6), CRATE, 2), ((-8.6, -14, LOW + 5.6, -8), (5, 4.6, 4), FIELD, 1)): goods(b, M, size, colour, mark, fine=.8)
    drums(b, [(-1.5, -16.6, LOW), (2, -16.4, LOW)], TEAL)

def on_roof(b, H):
    """Two machines that hum, with their pipes; the green crate; the chimney."""
    def casing(c): metal(STEEL * 1.02, 4, .25)(c); e = np.minimum(3.1 - np.abs(c.a), 3.65 - np.abs(c.b)); side = np.abs(c.LN[:, 2]) < .5; c.lay(.8 * side * band(-1.5, 1.1, c.c, .06) * step(.25, .4, np.minimum(np.where(np.abs(c.LN[:, 0]) > .5, 9, 3.1 - np.abs(c.a)), np.where(np.abs(c.LN[:, 1]) > .5, 9, 3.65 - np.abs(c.b))) - .5) * (.45 + .55 * ridges(c.c, .87)), DARK); c.col = c.col * (1 - .2 * (c.LN[:, 2] > .5) * np.exp(-((e - .6) / .14) ** 2))[:, None]
    for x, lean in zip((-9.1, 7.2), H['machines']): b.on('body', lean=lean); b.box((x - 3.1, x + 3.1), (1.1, 8.4), (ROOF - .2, 21.5), casing, w=.25, fine=1.2); b.fan((x, 4.75, 21.5), 2.2, None, metal(STEEL * .9, rust=.2), 5, .7); b.on('body')
    for y, lean in zip((3.4, 6.), H['pipes']): b.on('body', lean=lean); b.round([(0, .72), (10.2, .72)], along((-6.1, y, 18.6), (4.1, y, 18.6)), metal(ZINC * 1.05, rust=.4), 9, w=.1); [b.round([(0, 1.), (.5, 1.)], along((x, y, 18.6), (x + .5, y, 18.6)), metal(IRON * 1.2), 9, w=.1, fine=.6) for x in (-5.6, -1.2, 3.1)]; b.on('body')
    b.on('body', lean=H['crate']); goods(b, (13.65, -9.5, ROOF, 1), (7, 9.4, 5.9), FIELD * 1.02, 0, fires=H['fires']); drifts(b, b.pieces[-1:], 0); b.on('body')
    b.chimney((-10.2, -14.7, ROOF - .2), 3.2 + 4.8 * H['ruin'], 1.25, 1.1, mud(WALL * .9, bare=.6), 9, .25)
    if not b.hurt and not H['fort']: sacks(b, [(18.6, -4., ROOF)], [(18.4, 1.6, ROOF, 84), (18.2, 4., ROOF, 92)], 3.6, seed=8); b.box((-4.2, 2.2), (-15.6, -10.8), (ROOF, ROOF + .22), stripes((-4.2, -15.6), (1, 0), 1., rgb(214, 190, 146), rgb(150, 92, 62)), w=.08)

def chain(c): c.lay(c.all, rgb(214, 196, 158), .7); a = np.arctan2(c.c, c.b) * 9; c.lay(.85 * step(.28, .42, np.abs((a / 1.57) % 1 - .5) * 2 * .9), rgb(112, 78, 46))
def tower(b, H):
    """Square, with narrow windows; on its flat top six walls and the golden dome."""
    hurt = H['tower']; b.on('body', lean=H['tower_lean']); slits = holes_of(b, TOWER_HOLES); holes = slits + [door(0, 6.4, 5, LOW, 9.4, TIMBER * .85, 'double')]; coat = weeping(b, smoked(b, mud(CLAY_, top=27.5, amount=.45, bare=.45, brick=SPOTS, gain=1.44, coarse=.95, seed=7), .6), TOWER, slits, seed=3)
    top = H['tower_top']; clay_walls(b, TOWER, (-1.5, top), 1.6, holes, hurt, lean=.35, w=.5, paint=coat, inside=mud(WALL * .5), trim=mud(CLAY_, bare=0), seed=3); H['fort'] and shut(b, TOWER, (-1.5, top), slits, TOWER_BOARDS, .35, hurt)
    lost = [(x, y, r * 1.05, z) for x, y, r, z in hurt]; parapet(b, shrink(TOWER, .1), (top - 1., top + .12), lost, thick=.8, top=.2, wave=.1, paint=lambda c: (planks(BOARDS * .86, 1.4)(c), c.lay(.6 * (c.N[:, 2] > .6), rgb(192, 138, 84)), blotch(c, 1.15, .85, .2, 4)), low=top - .15, seed=4); b.add([panel(put((0, 0, top - .15)), bitten(shrink(TOWER, .9), [(x, y, r * .95) for x, y, r, z in hurt if z < top - 4], 5))], lambda c: (planks(rgb(138, 104, 64), 1.3, 8, False)(c), np.multiply(c.col, (.72 + .42 * ridges(c.x, 1.3))[:, None], out=c.col), blotch(c, 1.18, .80, .12, 6), joints(c, (9.5, c.y, 27.5), dark=.35, wide=.25)))
    b.on('body', lean=(np.eye(4) if H['tower_lean'] is None else H['tower_lean']) @ H['dome']); x, y, z = DOME; six = lambda r: [(x + r * math.cos(a), y + r * math.sin(a)) for a in SIX]
    b.walls(six(8.5), (top - .8 if H['dome'] is None else 27., z - .6), .9, (), H['drum'], w=.3, paint=mud(LIME * (1.06, 1.01, .92), bare=.2, seed=7), inside=rgb(58, 42, 30)); b.add([panel(put((0, 0, z - 1.5)), six(7.7))], rgb(40, 30, 24), fine=.5)
    hoop(b, (x, y, z), [(-.8, 7.9), (-.8, 8.9), (-.25, 9.35), (.35, 9.1), (.6, 8.)], colour_of(b), H['ring_gaps'], 30, .1, fine=1.1); hoop(b, (x, y, z), [(.5, 8.), (.5, 8.42), (1.1, 8.36), (1.25, 7.8)], chain, H['ring_gaps'], 30, .1, fine=1.3); ribbed(b, (x, y, z + .3), 8.1, H['dome_torn'], H['spire'], H['dome_soot']); b.on('body')

def hut(b, H):
    """For whoever counts the sacks: a low house with a roof of sheet, and the cistern beside it."""
    x0, x1, y0, y1 = -26.8, -12.8, -39.3, -26.5; hurt = H['hut']; z = lambda y: 14.9 + (y - y0) * .18 - 8.2 * H['ruin']; coat = smoked(b, mud(CLAY_, top=14.5, amount=.45, bare=.5, brick=SPOTS, gain=1.44, coarse=.95, seed=9)); holes = [door(0, 8.1, 4, 1.3, 10.6, TIMBER * .8), slit(1, 8.6, 1.5, 9.2, 11.2), slit(3, 5., 1.2, 7.8, 10.6)]          # dark by night, as the original's
    b.on('body', lean=H['hut_lean']); hz = 14.5 - 7.6 * H['ruin']; clay_walls(b, HUT, (-1.5, hz), 1.3, holes, hurt, lean=.2, w=.4, paint=weeping(b, coat, HUT, holes[1:], seed=5), trim=mud(CLAY_ * .8, bare=0), inside=mud(WALL * .6), seed=6); H['fort'] and shut(b, HUT, (-1.5, 14.5), holes, (((-.3, 2.6, 17, 7.6, 1.8), (.2, -.9, -22, 8., 1.9)), ((0, 0, 29, 4., 1.2),), ()), .2, hurt)
    if not H['ruin']: [b.hull([(.3, 14), (y1 - y0 - .3, 14), (y1 - y0 - .3, z(y1)), (.3, z(y0))], (-.5, .5), coat, at=[put((x, y0, 0), LEFT)]) for x in (x0 + .8, x1 - .8)]; b.box((x0 + .4, x1 - .4), (y1 - 1.1, y1 - .2), (14, z(y1)), coat)
    e = lambda x, y: (x, y, z(y) + .1); tin(b, [e(x0 - .6, y0 - 1.), e(x1 + .6, y0 - 1.), e(x1 + .6, y1 + .5), e(x0 - .6, y1 + .5)], 4, 2, seed=12, gone=H['hut_gone'], moved=H['hut_moved'], sag=H['hut_sag'], rust=.45, colours=(rgb(124, 126, 114), rgb(108, 110, 100), rgb(132, 132, 118), rgb(122, 108, 88)))
    if not b.hurt: tyres(b, (-17, -35.4, 16.3), 1, 2., 1.2, turned(('x', 10)) @ UP); b.round([(-.2, .7), (2.6, .6), (2.6, .95), (3., .95), (3., 0)], put((-24.4, -29, 16.4), UP), RUSTY, 8, w=.08, fine=.8)
    b.on('body')
    if H['cistern'] is not False: cistern(b, (-3., -32.1, 1.3), 5.7, 7.6, H['cistern'], b.hurt)
    if not H['ruin']: b.pipe([(-13.2, -33.1, 2.9), (-8.4, -33.1, 2.9)], .95, metal(ZINC, rust=.5), 9)
    if not b.hurt: b.round([(0, .25), (.3, .8), (.5, .25)], along((-10.8, -33.1, 4.1), (-10.8, -33.1, 4.6)), rgb(150, 60, 40), 9, w=.05, fine=.8); b.rod((-10.8, -33.1, 3.6), (-10.8, -33.1, 4.3), .25, IRON)

def cloths(b, H):
    """The cloth before the gate waves with the game's bones; the one between hall and tower stands still, as the original's."""
    bones = {'TARP01': (23.4, -.93, 21.38), 'TARP02': (31.2, -.93, 16.93), 'TARP03': (37.3, -.93, 15.58)}; x = 23.2; hangs = lambda a, e, out, drop, z: [(x, a, z), (x, e, z), (x + out, e, z - drop), (x + out, a, z - drop)][::-1]; posts = lambda *q: torn_cast(b, q, thick=.25)
    if not b.hurt: awning(b, (x, -13.1, 21.5), (x, 4.6, 21.5), (18, 0), 6.7, dyed_sign((31.9, -4.3, 17.), (0, 1, 0), (-1, 0, 0), ((23.2, 41.2), (-13.1, 4.6)), 1.3), poles=2, belly=1.15, sag=1.1, hem=1., cols=16, rows=7, bones=bones); plates(b, hangs(-13.1, 4.6, 18, 6.7, 21.5), 1.7, 3, .8); posts(((40.5, -12.9, -.5), (40.5, -12.9, 14.)), ((40.5, 4.3, -.5), (40.5, 4.3, 14.)))
    elif not H['ruin']: awning(b, (x, -14., 19.3), (x, 3.4, 19.3), (14.4, 0), 5.9, dyed_sign((30.2, -5.3, 16.), (0, 1, 0), (-1, 0, 0), ((23.2, 37.6), (-14., 3.4)), 1.16), poles=2, belly=1., sag=1.7, hem=1., cols=16, rows=6, bones={'TARP01': (23.53, -1.93, 18.98), 'TARP02': (31.59, -1.93, 15.01)}, posts=False); b.rods([((37.2, -13.4, -.5), (36.6, -13, 13.2)), ((36.6, 2.6, -.5), (37.2, 3, 6.5)), ((36.2, 4.6, .6), (47.6, -.6, .6))], .4, TIMBER, 6); plates(b, hangs(-14, 3.4, 14.4, 5.9, 19.3), 1.9, 3, .8); posts(((37.2, -13.4, -.5), (36.6, -13, 12.6)), ((36.6, 2.6, -.5), (37.2, 3, 6.3)))
    else: rag = [(24, -6.5, 4.6), (23.7, -12.6, 11.5), (25, -18.6, 12.6), (29.5, -17.5, 7.9)]; spread(b, rag, .5, dyed_sign((26, -13.5, 9), (0, -1, 0), (-.5, 0, 1), ((23.5, 29.6), (-18.7, -6.4)), .8), .8, 7, [(27.5, -14, 9, 2.6)], 5); plates(b, rag, .5, 1)
    rear = ((-7.2, 9.4), (11.8, 30.8))
    if b.hurt and not H['ruin']: rag = [(-6.5, 29, 1.2), (-7.2, 11.9, 19.2), (9.2, 11.9, 19.2), (9.2, 29.5, 10.5)]; spread(b, rag, 1.6, dyed_sign((1, 21.5, 13), (1, 0, 0), (0, 1, 0), rear, 1.2, seed=5), 1., 10, [(-5, 25, 6, 4.6), (4.5, 21, 14, 2.4)], 4); plates(b, rag, 1.6, 2, gone=(0,))
    if not b.hurt:
        rag = [(-7.2, 30.6, 13.8), (-7.2, 11.9, 19.6), (9.3, 11.9, 19.6), (9.3, 30.6, 13.8)]; spread(b, rag, 1.9, dyed_sign((1, 21.5, 16), (1, 0, 0), (0, 1, 0), rear, 1.2, seed=5), 1., 8); plates(b, rag, 1.9, 2); b.rods([((-7, 30.4, 0), (-7.2, 30.6, 14.2))], .4, TIMBER, 6); b.rods([((-7.2, 30.6, 13.9), (-12.8, 36, .3)), ((9.3, 30.6, 13.8), (10.2, 30.6, 14.6))], .14, CREAM * .8, 3)

def outside(b, H):
    """Before the gate, beside the tower and in the yard: what the workers have set down."""
    b.on('body', lean=H['front']); pallet(b, (21.9, -26.2, 0, 1), 7.2, 9.6); sacks(b, (), [q for y in (-29.2, -26.3, -23.4) for q in ((20.2, y, .7, 2), (23.7, y, .7, -3))] + [(20.3, -27.8, 1.9, 4), (23.5, -27.7, 1.9, -4), (20.4, -24.9, 1.9, 0), (23.6, -24.8, 1.9, 5), (22, -26.4, 3.1, 88), (21.8, -23.6, 3., 4)][:7 if b.hurt and H['fort'] else None], 4.1, seed=7); b.on('body')
    [(goods(b, *q, fires=H['fires']), drifts(b, b.pieces[-1:], .7 if q[2] is not FIELD else 0)) for q in H['crates']]
    drums(b, H['drums'], TEAL); drums(b, H['drums_rusty'], RUSTY)
    if not b.hurt:
        b.ropes = None; sacks(b, [(-13.4, 24.5, 0), (-12.6, 21.6, 0), (-15., 22.6, 0), (26.6, -17.6, LOW) if not H['fort'] else (26.6, -24, 0)], [(-22, 24.2, 5.9, 20), (-23.4, 34.2, 6, 80)], seed=9); tyres(b, (-5, 36.4, LOW), 3, 2.2, 1.4); tyres(b, (-.4, 37.2, LOW), 2, 2.2, 1.4); boxes(b, [(4.6, 36.4, LOW, 8)], (5, 4.4, 4.2))
        lamp(b, (31.2, 27.4, 22.4), (29.4, 27.4, 23.4)); lamp(b, (20.8, -20.8, 14), (20.8, -19.2, 15)); lamp(b, (1.2, 12.9, 13.4), (1.2, 11.4, 14.4))          # where the game's cones of light begin
    for i, (M, low, left, roll) in enumerate(H['pillar']): shaft(b, M, daubed, low, left, roll, 3 + i); (left is None or left > 3) and shaft_cast(b, M, low, left, roll)
    for i, (x, y, z, turn, tip, long, bend, burnt) in enumerate(H['bits']): peeled(b, put((x, y, z), turned(('y', tip), ('z', turn))), long, bend, burnt, seed=i)          # what has come off the strip: a few, at the foot of its wall
    for M, size, *_ in H['crates']: boxed(b, M, size)
    boxed(b, H['front'] @ put((22, -26.2, 0)) if H['front'] is not None else (22, -26.2, 0, 0), (7.2, 9.4, 3.6)); [boxed(b, (x, y, z, 0), (3.2, 3.2, 4.9), .1) for x, y, z in H['upright']]

def fallen(b, H):
    for x, y, r, high, n in H['rubble']: rubble(b, (x, y, LOW - .2), r, high, n * 2 // (3 + 2 * H['fort']), seed=int(abs(x * 7 + y)), burnt=.7 if H['ruin'] else .45)
    if b.hurt: litter(b, (12, 4, LOW), (22, 22), (30 if H['ruin'] else 18) // (1 + H['fort']), (.8, 2.2), seed=5)
    if H['poles']: b.rods(H['poles'], .45, TIMBER * .8, 6)
    scraps(b, H['scraps'][::2 if H['fort'] else 1], burnt=.6 if H['ruin'] else .45)
    for p in H['spilt']: sacks(b, (), [p], seed=int(abs(p[0] * 3 + p[1])))

def fortify(b, H):
    ruin = H['ruin']; down = H['sunk'] or (lambda x, y: x * 0)
    bags(b, [(39.6, 43.9), (-34.9, 43.9), (-34.9, -43.4), (11.5, -43.4)], 3, 0, 1.22, rake=1., inner=False)
    for a, e in (((41.9, 21.5), (36.8, 42.4)), ((18.6, -39.2), (35.9, -24.8))): bags(b, [a, e], 3, 0, 1.35, rake=1.1)
    for path in ([(38.5, 44.8), (-35.8, 44.8), (-35.8, -44.6), (11, -44.6)], [(41, 22.2), (36.2, 41.6)], [(19.4, -37.4), (35, -24.3)]): tangle(b, path, 3.1, 4.8)
    bags(b, box(-10.4, 8.6, -16.8, -.2), 4, lambda x, y: ROOF - down(x, y), 1.4, closed=True)
    if not ruin: bags(b, [(-13.2, -26.9), (-26.4, -26.9), (-26.4, -38.9), (-13.2 if not b.hurt else -19.6, -38.9)], 3, lambda x, y: 15.1 + (y + 39.3) * .18, 1.3)
    for path, z, bites, closed in ((box(-14.9, 22.5, -18.7, 10.9), 22.1, H['hall'], True), (box(9.4, 29.7, 17.5, 38.7), H['tower_top'] - 1.2, H['tower'], True)):
        if path[0][1] > 0 and ruin: continue
        for q in (runs(path, [(x, y, r * 1.1) for x, y, r, *_ in bites]) if bites else None) or [np.array(path + path[:1])]: tangle(b, q, z - .3)
    for a, e in (((38.8, 43.1), (-34.1, 43.1)), ((-34.1, 43.1), (-34.1, -42.6)), ((-34.1, -42.6), (11, -42.6)), ((41.1, 21.7), (36.1, 42)), ((18.9, -38.5), (35.5, -24.6))): a, e = V(*a), V(*e); o = unit(V(a[1] - e[1], e[0] - a[0])) * .6; b.casts([a - o, e - o, e + o, a + o], (-1, 3.1))
    for i, (x, y) in enumerate(((9.5, -38.5), (14.6, -33.8), (36.6, -21.6), (40.8, 16.5))): hedgehog(b, (x, y, 0), 3.3, 25 + 50 * i, TIMBER * 1.2)

CALM = dict(wall=[], plate=[], hall=[], holes=[], lintel=None, arch=None, machines=(None, None), pipes=(None, None), crate=None, tower=[], tower_top=28., tower_lean=None, dome=np.eye(4), drum=[], dome_torn=(), dome_soot=(), ring_gaps=(), spire=None, notches=[], tilts={}, fires=(), hut=[], hut_lean=None, hut_gone=(), hut_moved={}, hut_sag=None, cistern=None, front=None, sunk=None, rubble=[], poles=[], spilt=[], ash=[], scraps=[], ruin=False,
            pillar=[((30.2, -34.3, 0), None, None, 0)], strip=[], bits=[], upright=[(19.5, -33.9, 0), (33.1, 32.1, 0), (33.4, 28.6, 0)], drums=[(19.5, -33.9, 0), (33.1, 32.1, 0)], drums_rusty=[(33.4, 28.6, 0)],
            crates=[((28.9, -20.6, LOW - .3, 31), (6.9, 7.6, 7.3), CRATE, 0), ((33.8, 22.9, 0, 1), (7.2, 7., 6.9), rgb(112, 130, 124), 1), ((-25.4, 34.2, 0, 0), (7, 9.5, 5.9), FIELD, 1), ((-16.6, 34.2, 0, -24), (6.9, 9.4, 5.9), CRATE, 0), ((-22.1, 24.2, 0, 0), (9.4, 7., 5.9), CRATE, 2)])
lying = lambda a, e, low: put(a, along(a, e)[:3, :3] @ UP.T) @ put((0, 0, -low))          # a piece of the pillar on the ground
# Hit in five places: the hall's far corner and its roof, at the gate's end another; the tower's top, whose dome has slid and is torn open; the hut's corner; the cistern; the pillar, which has broken and lies before the gate.
HURT = dict(CALM, wall=[(3, 41.5, 7, 3), (-31.5, 4, 7.5, 2.4), (-31.5, -25.8, 4, 3)], plate=[(-10, -42, 2.6)], hall=[(-15.5, -19.3, 9.5, 8), (23.1, 11.5, 7.5, 10)], notches=[(3.2, -19.3, 2.7)], tilts={0: 3, 1: 4}, fires=[(1.5, -7.5, 18, 14), (25.5, -28, 1, 9.5), (28, 12, 2, 11), (-5, 24, 2, 7)], holes=[ragged(1.5, -7.5, (6.4, 5), 4)], machines=(None, put((-.6, -1.2, -1.9)) @ spin((7.2, 4.7, 18), ('y', 9), ('x', 13))), pipes=(spin((-6.1, 3.4, 18.4), ('z', -13), ('y', 2)), put((0, 0, -.4))), crate=put((0, 0, .1)) @ spin((13.6, -9.5, 17.3), ('z', 14)),
            tower=[(29.7, 17.5, 7.5, 12), (9.4, 38.9, 6, 17)], tower_top=24.6, dome=put((-.3, -.6, -4.9)) @ spin(DOME, ('x', -5), ('y', -4)), dome_torn=((21.2, 34.8, 34.2, 3.5),), dome_soot=((21.2, 34.8, 34.2, 5.), (25.4, 31.6, 32.4, 3.3), (22.4, 22.4, 31.2, 1.9)), ring_gaps=((21.6, 36.9, 31, 2.4),), spire=spin((19.4, 28.2, 37), ('x', 14), ('y', -9)), hut=[(-12.8, -39.3, 6.5, 6)], hut_gone=(3,), hut_moved={2: put((.6, 0, .2), about('z', 8)), 6: put((0, .8, .3), about('z', -6))}, hut_sag=lambda x, y: 4.5 * step(9, 1, np.hypot(x + 12.8, y + 39.3)), cistern=put((0, 0, -.3)) @ spin((-3, -32.1, 1.3), ('x', 7), ('y', 5)),
            pillar=[((30.2, -34.3, 0), None, 1.5, 0), (lying((25.7, -27.2, 2.6), (46.9, -41.9, 2.4), 2.4), 2.4, None, 270)], front=put((-4.4, .4, 0)), strip=[(23.1, -8.6, 1.1), (9.6, 11.5, 2.), (-15.5, 2, 1.6)], upright=[], drums=[], drums_rusty=[put((33.4, 30.6, 1.7), turned(('z', 64)))],
            bits=[(-11.6, -23.4, .5, 32, -9, 6.4, .8, .45), (2.6, -21.4, LOW, -14, 0, 3.4, .5, .5), (27.2, 10.2, .9, 66, 8, 4.6, .6, .55)],
            crates=[((28.6, -19.9, LOW - .3, 38), (6.9, 7.6, 7.3), CRATE, 0), (put((19.4, -35.4, .2), turned(('x', 6), ('z', 24))), (7., 6.4, 5.6), CRATE * .74, None), (put((33.9, 22.6, .3), turned(('y', 9), ('z', 12))), (7.2, 7., 6.5), rgb(112, 130, 124), 1), ((-25.1, 34.2, 0, 14), (7, 9.5, 5.9), FIELD, 1), (put((-1.6, 25.4, LOW), turned(('x', 11), ('z', 46))), (6.9, 9.4, 5.2), CRATE, 0), ((-22.1, 21.4, 0, 42), (9.4, 7., 5.9), CRATE, 2)],
            spilt=[(26, -31, 0, 20), (15.8, -27, 0, 70), (29.5, -27.4, 0, 100), (34.8, 17, 0, 30), (-14, 30, 0, 50), (17, 15, LOW, 10)], rubble=[(-16, -19, (6, 4.6), 2.6, 20), (25.4, 13.4, (6, 4), 2.3, 18), (30.8, -33, (4.6, 4), 1.4, 12), (-11.6, -40.4, (4.4, 3), 1.9, 10), (3, 40.4, (5, 1.8), .9, 8), (-30.6, 4, (1.8, 5), .9, 8), (31, 16.8, (3.6, 4), 1.8, 12)], poles=[((-13.6, 30.4, .5), (1.6, 37.2, .5)), ((-17.6, -21.6, 1.6), (-10.8, -23.6, .7))], ash=[(25, 13, 8, 7), (-14, -19, 6, 5), (1, -7, 11, 9), (-5, 24, 6, 7), (28, -6, 4, 6)], scraps=[(-20, -41, 1.3, 20, 5.4, 3.6), (-9.6, -38.6, 1.3, -50, 4.6, 3), (34.6, 9.6, 0, 30, 5, 3.4), (27, 4.6, LOW, -20, 4.4, 3)])
WAY = folded([(-16, -20, 8), (5.5, -20, 10.5), (24, -20, 0), (24, 12, 0), (-3, 10, 0), (-16, 12, 0)], [(0, 1, 4), (0, 4, 5), (1, 2, 4), (2, 3, 4)])[0]
def fallen_in(x, y):
    """How far the roof of the hall has come down in the ruin: three flat pieces that have broken apart along two lines, lowest left of the arched door, where the wall is gone. The edges that stand, stand."""
    return np.maximum(WAY(np.c_[np.ravel(x), np.ravel(y)])[0], 0).reshape(np.shape(x))
# By night the original's lamp still throws its patch of light on the ground at (14.5 to 24.8, -36.5 to -24.8): nothing of ours covers all of it. Its steam rises at (-9.1, -14.7, 17.8), where the chimney ends.
RUIN = dict(HURT, ruin=True, sunk=fallen_in, wall=[(3, 41.5, 11, 1.6), (-31.5, 4, 10, 1.6), (-31.5, -25.8, 9, 1.6), (26, 41.5, 6, 3)], plate=[(-10, -42, 3.4), (4, -30, 4)], hall=[(-15.5, -19.3, 9.5, 5), (23.1, 11.5, 8.5, 5), (-3.6, -19.3, 7.2, 6.5)], notches=[(-15.5, 1.5, 3.)], tilts={0: 4, 1: 5, 2: -3}, fires=[(-2, -9, 14, 15), (25.5, -28, 1, 9), (27, 9, 1, 9), (-5, 24, 2, 7)], holes=[ragged(-4, -7, (6.4, 5), 7)], lintel=spin((23.4, 3.6, 14), ('x', 9)), machines=(put((2.2, -3, -3.6)) @ spin((-9.1, 4.7, 18), ('x', 17), ('y', -12), ('z', 9)), put((-2, -2.4, -3)) @ spin((7.2, 4.7, 18), ('y', -14), ('x', 16), ('z', -12))), pipes=(spin((4.1, 3.4, 18), ('z', 35), ('y', -14)), put((0, -1, -2.6)) @ spin((-1, 6, 18), ('z', 7))), crate=put((-2.4, -.5, -1.2)) @ spin((13.6, -9.5, 17.3), ('y', -13), ('z', 20)),
            tower=[(29.7, 17.5, 8.5, 9), (9.4, 38.9, 9, 10), (29.7, 38.9, 5, 14)], tower_top=23., tower_lean=put((0, 0, -1)) @ spin((19.5, 28, 0), ('y', -8), ('x', 2)), dome=put((-3, .4, -6.3)) @ spin(DOME, ('x', 7), ('y', -13)), dome_torn=((22.6, 35., 33.6, 4.3),), dome_soot=((22.6, 35., 33.6, 6.), (13, 24, 31.6, 2.8), (27, 29, 31.4, 2.8)), ring_gaps=((23, 36.6, 31, 3.6),), spire=spin((19.4, 28.2, 37), ('y', -16)), hut=[(-12.8, -39.3, 11, 2.2), (-26.8, -26.5, 8, 4.6)], hut_lean=None, hut_gone=(3, 6), hut_moved={0: put((-.5, -1, .4), turned(('z', 9), ('x', -5))), 1: put((1.5, -1.5, .2), turned(('z', 24), ('x', 6))), 2: put((1.5, 1, .3), turned(('z', -18), ('y', 7))), 5: put((0, 1, .5), turned(('z', 12), ('y', -7))), 7: put((2, .5, -1), turned(('z', -20)))}, hut_sag=lambda x, y: 4. * step(16, 3, np.hypot(x + 14, y + 38)), cistern=put((-1, -1, -1.9)) @ spin((-3, -32.1, 1.3), ('x', 13), ('y', 15)),
            pillar=[((30.2, -34.3, 0), None, 1.1, 0), (lying((25.4, -26.9, 2.6), (34.3, -33.9, 2.5), 2.4), 2.4, 13.4, 270), (lying((35.2, -33.6, 2.5), (47.6, -41.4, 2.4), 13.9), 13.9, None, 342)], strip=[(16.4, -19.3, 1.4), (23.1, -9, 1.8), (-1, 11.5, 3.), (-15.5, 2, 3.), (12, 11.5, 1.6)],
            bits=[(2.4, -24.2, 1.1, 21, -14, 6., 1., .5), (29.4, 9.4, 1.6, 62, 12, 4.4, .6, .6)], drums_rusty=[put((33.4, 30.6, 1.7), turned(('z', 64))), put((8.2, -38.6, 1.7), turned(('z', -50)))],
            crates=[(put((28.6, -19.9, 0), turned(('y', 12), ('z', 40))), (6.9, 7.6, 6.6), CRATE, 0), (put((11.4, -33.2, .1), turned(('x', -9), ('z', 31))), (7., 6.4, 5.2), CRATE * .66, None), (put((29.2, 11.4, .2), turned(('x', 16), ('z', 24))), (7.2, 7., 6.5), rgb(112, 130, 124), 1), (put((-25.3, 33.6, -.4), turned(('x', -8), ('z', 14))), (7, 9.5, 5.9), FIELD, 1), (put((-1.6, 27, LOW), turned(('x', 11), ('z', 46))), (6.9, 9.4, 5.2), CRATE, 0), (put((-22.4, 20.4, -.4), turned(('y', 7), ('z', 42))), (9.4, 7., 5.9), CRATE, 2)],
            spilt=HURT['spilt'] + [(12.6, -27.4, 0, 10), (36, 8, 0, 60), (27, 6, LOW, 140), (-6, 33, 0, 20)], rubble=[(-15.6, -19.4, (8, 6), 4, 26), (-3, -20.6, (8, 3.4), 2.6, 18), (26, 13.6, (7.6, 5.6), 3.6, 24), (31, -32.6, (5, 4), 1.6, 12), (-13, -38, (7, 4.4), 2.2, 18), (3, 40.4, (7, 1.8), 1.2, 10), (-30.6, 4, (1.8, 7), 1.2, 10), (-30.6, -22, (1.8, 5), 1, 8), (30.5, 18.5, (5, 5.6), 2.8, 18), (10, 39.5, (5, 2.4), 2.2, 10), (25.6, -4.6, (4, 7), .5, 12)], poles=[((-20.4, 31.6, .5), (-5, 35.6, .5)), ((33.4, 5.4, .5), (48.4, -1.2, .5)), ((43.6, -13.4, .5), (38, -28.6, .5))], ash=[(25, 13, 11, 10), (-10, -18, 12, 7), (1, -7, 17, 13), (-5, 26, 7, 11), (28, -8, 8, 11)], scraps=[(-8.6, -37.6, 1.3, -50, 5, 3.4), (1, -27, 1.3, 15, 4.8, 3.2), (34.6, 9.6, 0, 30, 5.4, 3.6), (27, 2.6, LOW, -20, 5, 3.4), (36, -8, 0, 64, 5, 3.2), (-3, 16, LOW, 40, 5.4, 3.6)])
BURNS = {'whole': [], 'damaged': [(-15, -18, 17, 13), (1.5, -7.5, 18, 14), (-9, 4, 18, 8), (17, -14, 18, 7), (22, 11, 18, 11), (9, 4, 19, 9), (38, 4, 14, 8), (6, -16, 21, 8), (28, 18, 20, 9), (-13, -38, 13, 8.5), (1.5, -35, 9, 4), (29, -32, 1, 6), (26, 14, 1, 8), (-31, 4, 5, 9), (3, 41, 5, 8), (-6, 24, 6, 8), (11, -19, 15, 6), (40, -38, 2, 6)],
         'ruin': [(-14, -18, 13, 16), (-2, -9, 13, 15), (22, 10, 15, 14), (8, 4, 16, 12), (28, 20, 15, 15), (10, 37, 18, 11), (-15, -36, 8, 14), (0, -34, 3, 7), (29, -32, 1, 7), (28, 13, 1, 12), (-31, 4, 5, 12), (-31, -22, 4, 10), (3, 41, 5, 12), (-6, 26, 2, 11), (13, -19, 13, 10), (40, -38, 2, 8), (24, -14, 11, 9), (-26, -28, 9, 9), (-22, 24, 3, 8)]}

def make(state='whole'):
    state != 'whole' and lighter_pictures({'damaged': 82, 'ruin': 80, 'fort': 78, 'fort_damaged': 62}.get(state, 66))          # below 700 KB
    toolbox.RUST = rgb(104, 82, 58) if state.endswith(('damaged', 'ruin')) else RUST          # the rim of a burn: grey brown, for red brown walls are lost on red sand
    fort, state = state.startswith('fort'), (state.replace('fort', '').strip('_') or 'whole'); b = Building(mud(), state, hidden=HIDDEN[state] + HIDDEN['fort'] * fort, pages=2)
    H = dict({'whole': CALM, 'damaged': HURT, 'ruin': RUIN}[state], fort=fort); b.calm = []; b.soot = BURNS[state]; b.look |= dict(side=.97, deep=.42, dusty=.22) | {'whole': dict(bright=.88), 'damaged': dict(bright=.87, dusty=.16), 'ruin': dict(bright=.97, dusty=.16)}[state]
    H['lamps'] = [(34, 27.4), (20.8, -24), (1.2, 16)][:0 if b.hurt else 3]
    for part in (ground, hall, on_roof, stored, tower, hut, cloths, outside, fallen) + (fortify,) * fort:
        n = len(b.pieces); part(b, H)
        if H['sunk'] and part is on_roof: sunk(b, H['sunk'], 3, 16.5, b.pieces[n:])
        if part not in (ground, stored, fallen) + (hall, on_roof, fortify) * b.hurt: drifts(b, [p for p in b.pieces[n:] if not any(p is q for q in b.calm)], {tower: .85, hut: .78, on_roof: .55, outside: .6}.get(part, .5))
    r = lambda x0, x1, y0, y1, z0, z1: b.casts(box(x0, x1, y0, y1), (z0, z1))          # what throws the shadow: each a little inside what one sees
    for p in b.pieces: p.paint = clean(b, p.paint, .34 if any(p is q for q in b.calm) else .09, getattr(p, 'snowed', 0))
    ruin, top = H['ruin'], H['tower_top']; n = len(b.cast); r(-15.2, 22.8, -19, 11.2, -1, 16.8)
    for q in ((-15.2, 22.8, -19, -18), (-15.2, 22.8, 10.2, 11.2), (-15.2, -14.2, -19, 11.2), (21.8, 22.8, -19, 11.2)): b.hurt or r(*q, 16, 21.8)          # the parapet and what stands behind it: their shade lies on the roof
    if not b.hurt: r(10.4, 16.9, -14, -5, 17, 22.9); r(-11.9, -6.3, 1.4, 8.1, 17, 21.3); r(4.4, 10, 1.4, 8.1, 17, 21.3)
    if ruin: sunk(b, H['sunk'], 3, 16.5, casts=range(n, len(b.cast)))
    r(9.8, 29.3, 17.9, 38.5, -1, top - .2 - 3 * ruin); r(-26.4, -13.2, -38.9, -26.9, -1, 5 if ruin else 14.6); M = (np.eye(4) if H['tower_lean'] is None else H['tower_lean']) @ H['dome']; x, y, z = DOME
    for outline, heights, M in ([(8.2, 27), (8.2, 31)], 6, M), ([(7.7, 30.5), (6.1, 34.3), (1, 36.6)], 12, M), ([(.7, 36), (.05, 43)], 4, M if H['spire'] is None else M @ H['spire']): b.cast.append([Sheet(move(M, sh.at), sh.normal @ M[:3, :3].T, sh.flat, sh.tri, sh.edge) for sh in solid([[(x + q * math.cos(a), y + q * math.sin(a), h) for a in np.arange(heights) * 2 * np.pi / heights] for q, h in outline], 0)])
    if not ruin: b.casts([(-3 + 5.2 * math.cos(a), -32.1 + 5.2 * math.sin(a)) for a in np.arange(12) * np.pi / 6], (-1, 8.2))
    if not b.hurt: r(-31.3, 30.2, 40.1, 41.2, -1, 9.2); r(-31.3, -30.2, -25.6, 41, -1, 9.2)
    return b
