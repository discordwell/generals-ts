# The GLA's arms dealer, out of which its vehicles come: a workshop of clay round a wide gate, with a yard. An L of a hall with a strip of the army's colour below its roof, a loft with a roof of patched sheet on it with crates in the army's colour; striped awnings; a shed with a roof of sheet, a tent over the arms for sale, a hut at the gate, a well, and two pillars with rings in front.
# States: whole, damaged, ruin; and `fort`, `fort_damaged`, `fort_ruin`, the same with sandbags and wire.
from buildings.gla_parts import *

def models(kind, end): return [f'ubarmd{kind}{f"_{end}{n}" if end else f"_{n}" if n else ""}' for n in ('', 's', 'n', 'ns')]
REPLACES = {f'{fort}{state}'.strip('_') or 'whole': models('leg' if fort else 'eal', end) for fort in ('', 'fort') for state, end in (('', ''), ('_damaged', 'd'), ('_ruin', 'e'))}
# What is not solid in the game's models and goes all the same: pictures of rubble on the ground; and of the fortified ones wire, barricades and boards, since ours has its own. The game's cones and pools of light stay by night: they lie where our lamps hang.
HIDDEN = {'whole': [], 'damaged': ['PLANE02'], 'ruin': ['PLANE04', 'DEBRIS'], 'fort': ['1BLOCKEDWINDOW0', '1BARBWIRE01', '1BARICADEX01']}
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
shrink = lambda plan, t: inset(np.c_[flatly(plan), flatly(plan)[:, :1] * 0], up_, t, False)[:, :2]
LOW, ROOF = .5, 22.                                                      # the ground of the yard, the roof of the hall
HALL = [(-34, -31.6), (9.4, -31.6), (9.4, 5.8), (-15.4, 5.8), (-15.4, 28.3), (-34, 28.3)]
GATE = (-27.3, 1.1)                                                      # from, to along Y
GREEN, BRASS = rgb(88, 94, 58), rgb(196, 158, 84)
DULL = (rgb(150, 144, 124), rgb(134, 126, 106), rgb(160, 148, 122), rgb(142, 122, 94))                 # the sheets on the loft
SOOTY = (rgb(100, 90, 78), rgb(90, 82, 71), rgb(106, 95, 78))                                             # and on the stall: dark, for the signs to be seen on them
ASHEN = (rgb(152, 142, 122), rgb(138, 129, 111), rgb(162, 150, 128))                                       # the same in the ruin, where the ground round it is black

def yard(b, H):
    """The ground: beaten earth, flat stones in the yard, the lane out of the gate with the marks of tyres and of oil. And the wall round it, and the pillars."""
    def paint(c):
        c.lay(c.all, EARTH * .97, .95); blotch(c, 1.10, .88, .06, 4); c.col = c.col * (1 + .30 * (cloud(c.P, .5, 9, 3) - .5))[:, None]; wob = 2.4 * (cloud(c.P, .07, 8, 2) - .5); lane = band(GATE[0] - 3, GATE[1] + 3, c.y + wob, 1.5) * step(-36, -30, c.x) * (c.y > -30.5) * step(39.5, 37, c.x); flags(c, (1 - lane) * step(39, 35, c.x), 7.5); paved(c, lane, left=.62 if not H['ruin'] else .44); wob = .5 * wob
        for y in (-18.4, -7.8): d = np.abs(c.y - y + wob); c.col = c.col * (1 - .10 * lane * step(2., 1., d) * (.6 + .4 * ridges(c.x, 2.1)))[:, None]
        for x, y, r in ((19, -13, 4.2), (27, -10, 2.4), (-3, -12, 4.5), (4, 14, 2.6)) if not b.hurt else ((-3, -12, 4.5),): d = np.hypot(c.x - x, (c.y - y) * 1.3) / r + .9 * (cloud(c.P, .35, int(x + 50), 2) - .5); c.lay(.5 * step(1.1, .55, d), SOOT * 1.5)
        if H['ash']: c.bare = np.maximum(c.bare, ashes(c, H['ash']) * .9)          # the ash is painted as sharp as it lies; fire (b.soot) is for walls and roofs
        frosty(c, .28); pool(c, -6, -13, 2, 26, .5); c.glow = c.glow * np.where((c.x < 8) & (c.y < 5) & (c.y > -31) & (c.x > -33), 1, .4 * step(40, 9, c.x))[:, None]
        for x, y in H['lamps']: pool(c, x + 1, y, 1, 11, .3)
    b.slab(box(-39.9, 38.1, -54.2, 56), LOW, 3, paint, fine=.75)
    worn(b, [(36.8, 56.2), (-40.1, 56.2), (-40.1, -54.3), (36.8, -54.3)], (-2.5, 6), 2.7, .35, .4, .3, False, H['wall'], r=.6, paint=mud(rgb(226, 216, 184), 6, bare=0, brick=rgb(212, 176, 104), gain=1.4, flakes=.9, splash=1.5), seed=2, fine=.56 if H['fort'] else 1)
    for y, lean in ((-51.9, None), (54, H['pillar'])): pillar(b, (37.2, y, LOW), 15.5, 2.25, paint=mud(rgb(186, 144, 112), bare=1.3, brick=rgb(158, 106, 78), gain=1.25), head=clay(LIME * .98), lean=lean)

def hall(b, H):
    """Walls with a gate through which one sees inside, the strip of colour, the roof, the loft of sheet."""
    w = lambda side, at, low=9.5: (boarded if H['fort'] else lit)(side, at, 3.4, low, low + 4.4); hurt = H['hall']
    holes = [w(1, 16), w(2, 11.5), w(3, 9.3), w(4, 10), w(4, 26), w(4, 46), w(5, 8), w(5, 30)]; y0, y1 = GATE
    def inside(c): mud(WALL * .8, bare=.4)(c); pool(c, -6, -13, 15, 30, .6)
    clay_walls(b, [(9.4, y1), *HALL[2:], *HALL[:2], (9.4, y0)], (-1.5, 21), 2, holes, hurt, closed=False, lean=.3, w=.5, paint=mud(top=19.5, bare=.1), inside=inside, trim=shining(mud(top=19.5, bare=0)))
    if H['fort']: nailed(b, [(9.4, y1), *HALL[2:], *HALL[:2], (9.4, y0)], (-1.5, 21), holes, .3, False, hurt)
    worn(b, shrink(HALL, .3), (19.9, 23.5), 2.1, .05, .35, 0, True, [(x, y, r * 1.1, z) for x, y, r, z in hurt], paint=mud(WALL * .99, bare=0), low=ROOF, seed=5, fine=.8 if H['fort'] else 1)
    worn(b, shrink(HALL, -.25), (19.4 - .5 * H['fort'], 22.2 + .5 * b.hurt), 1.2, .05, .2, 0, True, [(x, y, r * 1.1, z) for x, y, r, z in hurt], .12, paint=sign, low=21, seed=6, sky=.6)
    top = put((0, 0, ROOF)); field = bitten(shrink(HALL, 2.2), [(x, y, r * .95) for x, y, r, z in hurt if z < 20], 2); b.add([panel(top, field, H['holes'])] + [rim(top, h, 1.2, False) for h in H['holes']] + ([rim(top, field, 1.2)] if hurt else []), packed(rgb(82, 73, 60), burnt=.75 * b.hurt))
    for h in H['holes'] + H['loft_holes']: m = h.mean(0); s = np.ptp(h, axis=0) / 2; b.rods([((m[0] - s[0] * 1.1, m[1] + q * s[1], ROOF - 1), (m[0] + s[0] * 1.1, m[1] + q * s[1] * .7, ROOF - 1.2 - 2 * (i == 1))) for i, q in enumerate((-.55, .05, .6))], .45, TIMBER * .7, 5)
    # The gate: a beam of wood over it, a post on each side, and what is sold here. Its two wings are armsdealer_door.py
    b.on('body', lean=H['lintel']); b.box((9.0, 10.5), (y0 - 1.6, y1 + 1.6), (18.9, 20.5), planks(TIMBER * 1.1, 1.6)); b.on('body')
    for y in (y0 - .7, y1 + .7): b.box((8.6, 10.1), (y - .7, y + .7), (0, 19), planks(TIMBER, 1.4, level=False))
    if not H['ruin']: b.box((7.2, 8.7), (y0 - .5, y1 + .5), (19.4, 21.2), mud(bare=0))
    board(b, (9.2 + .9 * H['fort'], -20.9, 22 - 2.2 * H['fort']), 0, 11.8, 4.2, tank_mark); b.on('body', lean=H['board']); board(b, (9.2 + .9 * H['fort'], -5.9, 22 - 2.2 * H['fort']), 0, 11.8, 4.2, rocket_mark); b.on('body')          # fortified, they hang lower, below the sandbags
    for y in (4.1, -30.3): lamp(b, (11, y, 15.5), (9, y, 16.5))
    lamp(b, (10.6, -13.4, 23.2), (9, -13.4, 24)); beams(b, (-15.1, 8, 18.2), (-15.1, 27.5 if not hurt else 17, 18.2), 3.9)
    # The loft: low walls of clay, a roof of sheet which leans a little to the front
    clay_walls(b, box(-26.2, .4, -24, -2.4), (ROOF - .3, 25.45), .8, [lit(side, at, 3., 22.6, 24.9, (2, 1), frame=.35, deep=.4) for side, at in ((0, 7), (0, 19), (1, 6), (1, 15.5), (2, 9), (3, 11))] if not b.hurt and not H['fort'] else (), H['loft'], w=.3, paint=mud(bare=0, seed=12), trim=shining(mud(bare=0, seed=12)), fine=1.5); z0, z1 = 25.65, 26.2
    tin(b, [(1.2, -24.9, z0), (1.2, -1.6, z0), (-27, -1.6, z1), (-27, -24.9, z1)], 4, 2, seed=7, gone=H['tin_gone'], moved=H['tin_moved'], sag=H['tin_sag'], colours=DULL, rust=.3, mark=smoked if b.hurt else None)

def smoked(c):
    """Soot over the sheets of the loft, in streaks away from the hole, and nearly no dust on it"""
    way = np.c_[(c.x + .8 * c.y) * .035, (c.y - .8 * c.x) * .30, c.x * 0]; k = step(.44, .60, cloud(way, 1., 4, 3) + .16 * step(18, 4, np.hypot(c.x + 9, c.y + 7))); c.lay(.85 * k, ASH * .85); return .5 + .5 * k
def blades(c):
    """A fan from above, painted"""
    q, a = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); top = c.LN[:, 0] > .5; c.lay(c.all, IRON * 1.3); c.lay(step(1.75, 1.6, q) * top, DARK * .6); c.lay(step(1.75, 1.6, q) * step(.25, .45, np.sin(a * 4 + q * .6)) * top, IRON * 1.1); c.lay(step(.5, .4, q), IRON * 1.4)
def on_roof(b, H):
    ruin = H['ruin']
    if not ruin: [b.box((-16.5, -4.6), (y - .5, y + .5), (25.9, 26.3), TIMBER, w=.1, fine=.6) for y in (-18.9, -13.2)]          # what the crates stand on
    b.on('body', lean=H['crates']); long_box(b, (-16.4, -18.7, 26.3), (-5, -18.7, 26.3), 4, 2.4, sign); b.on('body', lean=H['crate']); long_box(b, (-13, -16.4, 26.3), (-13, -11.2, 26.3), 4, 2.4, sign)
    b.on('body', lean=H['tank']); b.round([(0, 2.9), (3.6, 2.9), (4.3, 1.2), (4.3, 0)], put((-13.4, -7.4, 26.1), UP), (scorched if b.hurt else lambda q: q)(lambda c: (metal(FADED * 1.1, rust=.3)(c), c.lay(.4 * band(1.2, 1.5, c.a, .1) + .4 * band(2.5, 2.8, c.a, .1), IRON))), 16); b.on('body')
    if not b.hurt: b.box((-15.8, -11), (-9.8, -5), (25.6, 26.2), TIMBER); b.ladder((-3, 3.4, ROOF), (-4, -1.4, 27), 2.4, TIMBER * 1.2, 1.4)
    b.pipe([(-13.4, -3.2, 25.5), (-13.4, -3.2, 24), (-13.4, 3, 22.9)], .35, ZINC)
    b.on('body', lean=H['chimney']); drums(b, [(-22, -20, 25.7)], RUSTY, 1.75, 4.9, True); b.on('body')
    b.box((-27, -21.6), (17.4, 23), (ROOF, 25.6), metal(ZINC, rust=.3), top=.3); b.round([(0, 2.1), (.5, 2.1), (.5, 0)], put((-24.4, 20.3, 25.5), UP), blades, 12, w=.15)
    b.crate((-29.5, -28, ROOF), (5, 3.6, 3), 6)
    if b.hurt: litter(b, (-3, -3, ROOF), (8, 7), 12 if ruin else 7, (.9, 2.2), seed=12); scraps(b, [(-21, 2.5, ROOF, 30, 6, 4)], 9)
    if not ruin: b.mast((-31, 25.5, ROOF), 8, .22, arms=[(7, 4, 30), (5.8, 3, 30)]); b.box((-27, -19), (8, 13.6), (ROOF, ROOF + .25), stripes((-27, 8), (1, 0), 1.3, rgb(214, 190, 146), rgb(150, 92, 62)), w=.08)          # a rug that airs

def shed(b, H):
    x0, x1, y0, y1 = -25, 13.6, 32.6, 51.2; z = lambda y: 17.6 - (y - y0) * .262; e = lambda x, y: (x, y, z(y)); sheeted = lambda colour, seed: corrugated(colour, 1.9, seed=seed)
    coat = mud(WALL * .96, top=12, bare=.4, seed=9); holes = [door(1, 9.3, 9, .6, 10.8, FADED * .8, 'double'), lit(0, 8, 3.2, 6.5, 10.4), lit(0, 31, 3.2, 6.5, 10.4), window(2, 12, 3.2, 6.5, 10.4, (2, 2), False), window(2, 29, 3.2, 6.5, 10.4, (2, 2), False)]; clay_walls(b, box(x0, x1, y0, y1), (-1.5, 12.6), 1.4, holes, H['shed'], w=.4, paint=coat, trim=shining(coat))
    if H['fort']: nailed(b, box(x0, x1, y0, y1), (-1.5, 12.6), holes, bites=H['shed'])
    for x in (x0 + .1, x1 - .1): b.hull([(0, 12.4), (y1 - y0, 12.4), (y1 - y0, z(y1)), (0, z(y0))], (-.35, .35), sheeted(ZINC * .9, 4), at=[put((x, y0, 0), LEFT)])
    for a, o in H['front']: b.box((a, o), (y0 - .1, y0 + .7), (12.3, 17.4), sheeted(FADED * .92, 5))
    tin(b, [e(x1 + .6, y1 + .5), e(x0 - .5, y1 + .5), e(x0 - .5, y0 - .6), e(x1 + .6, y0 - .6)], 6, 2, seed=12, gone=H['shed_gone'], moved=H['shed_moved'], sag=H['shed_sag'], paint=burnt_tiles, lap=0, pitch=2.2, deep=.16, fine=1.1)          # round tiles, as the original's: one knows the shed by them
    for M in H['patch']: b.add([grid(np.array([[(x, -2.8, .1 * math.cos(x * 3.3)) for x in np.linspace(-3.8, 3.8, 9)], [(x, 2.8, .1 * math.cos(x * 3.3)) for x in np.linspace(-3.8, 3.8, 9)]]), np.broadcast_to(up_, (2, 9, 3)))], sheet(ZINC * .8, (0, -2.8, 0), (0, 1, 0), 3, .6, None, (V(1., 0, 0), V(0, 0, 0), 1.9)), M, fine=.9); tyres(b, (M @ (.6, -.2, .15, 1))[:3], 1, 2.1, 1.2, M[:3, :3] @ UP)          # one sheet over a hole, with a tyre on it so that the wind does not take it
    if b.hurt: b.rods([((x, y1 - 1, 12), (x + d, y0 + 1 + k, 16.5 - s)) for x, d, k, s in ((-14, 1, 0, 0), (-8.5, 3, 4, 7), (-2, -3, 5, 8), (4, 0, 0, 0))], .5, TIMBER * .7, 5)

def stall(b, H):
    """What is for sale, under a roof of sheet on posts, with a rocket painted on it: rockets in a rack, a table with rifles, a mortar, shells in a crate."""
    x0, x1, y0, y1 = 22, 35.2, 9.2, 44.8; b.rods([((x, y, 0), (x, y, 13.3)) for x in (x0, x1) for y in (y0, (y0 + y1) / 2, y1)] if not b.hurt else H['poles'], .4, TIMBER * (1.25 if b.hurt else 1), 6)
    def signs(c):
        """Two rockets on each slope, pale with a dark line round them: the sign by which one knows this house from afar. The original has two birds there."""
        on = c.all * .35; s = np.sign(c.L[:, 0] - 28.5)
        for y in (18.4, 35.6): u, v = s * (c.L[:, 1] - y) * .76, (3.8 - np.abs(c.L[:, 0] - 28.5)) * .88; ring = rocket_mark(u, v, .5, .82, 2.55, .15); c.lay(.8 * ring, DARK * .9); k = rocket_mark(u, v, 0, .82, 2.55, .06); c.lay(k, CREAM * 1.07); on = np.maximum(on, ring)
        if b.hurt: c.bare = c.all * .72; c.lay(.85 * step(.62, .72, cloud(c.L, .16, 31, 3) + .22 * step(28, 44, c.L[:, 1]) - .3 * k), ASH)          # burnt at its far end; the rocket at the near one stays known
        return on
    b.on('body', lean=H['stall'])
    for s in (1, -1): x = 28.5 + s * 7.3; tin(b, [(x, y0 - .7, 13), (x, y1 + .7, 13), (28.5, y1 + .7, 17.2), (28.5, y0 - .7, 17.2)] if s > 0 else [(x, y1 + .7, 13), (x, y0 - .7, 13), (28.5, y0 - .7, 17.2), (28.5, y1 + .7, 17.2)], 6, 1, seed=20 + s, gone=H['stall_gone'] if s > 0 else (), moved=H['stall_moved'] if s > 0 else {}, rust=.15, colours=ASHEN if H['ruin'] else SOOTY, mark=signs, fine=1.7)
    b.rod((28.5, y0 - .8, 17.25), (28.5, y1 + .8, 17.25), .5, SOOTY[0] * 1.2, 6)
    b.rods([((x, y0 - .4, 12.9), (x, y1 + .4, 12.9)) for x in (x0, x1)] + [((x, y, 12.9), (28.5, y, 16.9)) for x in (x0, x1) for y in (y0, y1)], .32, TIMBER, 5)
    if not b.hurt: [b.round([(-.45, 0), (-.35, .38), (.2, .42), (.45, 0)], put((35.4, y, 12.2), UP), lambda c: (c.lay(c.all, LIGHT_, .4), setattr(c, 'glow', c.glow + LIGHT_)), 6, w=0, fine=.5) for y in (14, 22, 30, 38)]
    b.on('body')
    if H['ruin']: return
    b.on('body', lean=spin((30.5, 21, LOW), ('y', 62), ('z', 14)) if b.hurt else None); rack(b, (32.5, 20, LOW)); b.on('body'); table(b, (31.5, 31, LOW))
    if not b.hurt: (None if H['fort'] else shells(b, (32.5, 12, LOW))); mortar(b, (32.5, 40.5, LOW), 20)
    else: boxes(b, [(24, 31, LOW, 30)], (4, 4, 3), GREEN)

def rocket(b, M, long=7.6, head=GREEN):
    """One to fire from the shoulder: a tube of wood and steel with a pointed head"""
    b.round([(0, .5), (.5, .34), (long * .55, .34)], M, TIMBER * 1.15, 5, w=.05, fine=.7); b.round([(long * .55, .3), (long * .62, .78), (long * .78, .8), (long, .08)], M, lambda c: (c.lay(c.all, head), c.lay(band(long * .66, long * .71, c.a, .05), BRASS)), 7, w=.05, fine=.8)
def rack(b, at):
    x, y, z = at; b.rods([((x + d, y + s * 4, z), (x, y + s * 4, z + 7)) for s in (-1, 1) for d in (-1.2, 1.2)] + [((x, y - 4.6, z + 6), (x, y + 4.6, z + 6))], .3, TIMBER, 4)
    for i in range(5): rocket(b, along((x + 1.7, y - 3.2 + 1.6 * i, z + .1), (x - .2, y - 3.2 + 1.6 * i, z + 7.8)))
def table(b, at, goods=True):
    x, y, z = at; plain_box(b, (x - 2.4, x + 2.4), (y - 5, y + 5), (z + 4, z + 4.5), planks(TIMBER * 1.35, 1.2)); b.rods([((x + i * 2, y + j * 4.5, z), (x + i * 2, y + j * 4.5, z + 4)) for i in (1, -1) for j in (1, -1)], .3, TIMBER, 3)
    if goods: [plain_box(b, (-.2, 2.9), (-.3, .3), (0, .3), IRON * .75, [put((x - 1.4, y - 4 + i * 1.6, z + 4.5), about('z', 8 * (i % 3 - 1)))], fine=.6) for i in range(6)]
def mortar(b, at, turn):
    M = put(at, about('z', turn)); p = lambda *q: (M @ V(*q, 1))[:3]; b.round([(0, 1.5), (.35, 1.5), (.35, 0)], put(at, UP), GREEN * .9, 10, w=.1, fine=.6); b.gun(p(-.4, 0, .5), p(3, 0, 6.4), [(0, .62), (.1, .55), (1, .55)], GREEN, .6, 10); b.rods([(p(1.7, 0, 4.2), p(3.4, s * 1.5, 0)) for s in (1, -1)], .22, GREEN * .8)
def shells(b, at):
    x, y, z = at; b.crate((x, y, z), (4, 5, 3.4), 0, GREEN * 1.1); b.share(lathe([(0, .72), (1.3, .72), (2.5, .1)], 8, .05), lambda c: (c.lay(c.all, BRASS), c.lay(step(1.1, 1.4, c.a), GREEN)), [put((x + i * 1.0, y + j * 1.5, z + 3.1), UP) for i in (-1, 1) for j in (-1, 0, 1)], fine=.7)

def hut(b, H):
    """At the gate, with a crate in the army's colour on its roof."""
    plan = box(20.6, 35.6, -49.8, -30.8); hurt = H['hut']; top = put((0, 0, 14)); field = bitten(shrink(plan, 1.8), [(x, y, r * .95) for x, y, r, z in hurt if z < 13], 3)
    coat = mud(WALL * .98, top=14, bare=.5, seed=8, coarse=1.25); holes = [door(1, 9.3, 5.4, .6, 11.6, TIMBER), lit(1, 3.2, 2.8, 6.3, 10.4), lit(1, 15.7, 2.8, 6.3, 10.4), lit(0, 7.5, 2.8, 6.3, 10.4), lit(2, 4.6, 2.8, 6.3, 10.4), lit(2, 10.6, 2.8, 6.3, 10.4), lit(3, 9, 2.8, 6.3, 10.4)]; clay_walls(b, plan, (-1.5, 14), 1.6, holes, hurt, lean=.2, w=.45, paint=coat, trim=shining(coat), seed=8)
    if H['fort']: nailed(b, plan, (-1.5, 14), holes, .2, bites=hurt)
    worn(b, shrink(plan, .2), (12.9, 15.7), 1.6, .05, .32, 0, True, [(x, y, r * 1.1, z) for x, y, r, z in hurt], paint=mud(WALL * .96, bare=0, coarse=1.4, seed=8), low=14, seed=8); b.add([panel(top, field, H['hut_holes'])] + [rim(top, h, 1, False) for h in H['hut_holes']] + ([rim(top, field, 1)] if hurt else []), packed(seed=9, burnt=.75 * b.hurt))
    if not H['ruin']: board(b, (35, -40.3, 15.1), 0, 12.5, 3.8, rocket_mark)
    b.on('body', lean=H['hut_crate']); long_box(b, (25.8, -47.3, 14), (25.8, -37, 14), 4, 2.7, sign); b.on('body')
    if not b.hurt: b.vent((31.5, -36, 14), (3.4, 3, 1.8), 0, ZINC)
    if H['ruin']: b.rods([((24, -34.6, 13.3), (34, -34, 11.6)), ((24.5, -38.4, 13.3), (34.8, -37.2, 12.7)), ((29.5, -45, 13.3), (30.5, -32.5, 9.6))], .42, TIMBER * .8, 5)

def corners(b, H):
    """What lies about in the yard: the well, a workbench below each awning, barrels, tyres, scrap, crates."""
    b.chimney((-25.9, -42.6, LOW), 2.6, 3.3, 3.5, mud(rgb(176, 122, 88), bare=1, brick=rgb(150, 98, 70)), 12, .35); b.add([panel(put((-25.9, -42.6, 2.1)), [(2.9 * math.cos(a), 2.9 * math.sin(a)) for a in np.linspace(0, 6.28, 12, endpoint=False)])], lambda c: (c.lay(c.all, rgb(66, 92, 100), .25), c.lay(step(.5, .8, cloud(c.P, .3, 2, 2)), rgb(112, 140, 142))))
    if not H['ruin']: b.rods([((-25.9, y, 0), (-25.9, y, 8)) for y in (-46, -39.2)], .4, TIMBER, 6); b.rod((-25.9, -46.6, 7.4), (-25.9, -38.6, 7.4), .5, TIMBER * 1.2, 7); b.rod((-25.9, -42.6, 7.4), (-25.9, -42.6, 4), .15, CREAM)
    TEAL = rgb(74, 112, 116); drums(b, [(4.5, -45, LOW), (1, -47.6, LOW), (5, -49.2, LOW)][:1 if H['fort'] else 3], RUSTY); drums(b, [(-28.5, 33, LOW), (-29.3, 37, LOW), (8.4, -46.8, LOW)][:2 if H['fort'] else 3], TEAL); drums(b, [(-28.6, 41.4, LOW)], FADED)
    table(b, (-4.5, -36.3, LOW), False); b.box((-6.3, -3), (-37.5, -35), (5, 6.6), metal(IRON * 1.3)); tyres(b, (4.5, 2.4, LOW), 4, 2.3, 1.4); tyres(b, (-1.5, 21, LOW), 1)
    if not H['fort']: scrap(b, (17.5, 49.5, LOW), 4.6, 3, 4); tyres(b, (-13, -47.5, LOW), 3); tyres(b, (-7.6, -48.3, LOW), 2); tyres(b, (12.8, -49.4, LOW), 2, 2.4)          # sandbags hide what lies there
    boxes(b, [(-31, 48, LOW, 8)], (6, 5, 5)); boxes(b, [(10.5, 28.4, LOW, 5), (5, 28.6, LOW, -8)], (5, 4.6, 4.4), GREEN * 1.15); boxes(b, [(3.5, -29, LOW, 4)], (5, 3, 4), GREEN)
    if not b.hurt: tyres(b, (-11.5, 29, LOW), 3); boxes(b, [(8, 28.6, LOW + 4.4, 14)], (4.6, 4, 3.6)); table(b, (-8.5, 12.5, LOW), False); b.box((-10.3, -6.5), (10.4, 12.2), (5, 6.8), metal(IRON * 1.2)); boxes(b, [(-12, 20.6, LOW, 12)], (4.6, 4.6, 4))

def cloths(b, H):
    bones = {'MESH09': (-12.31, -31.75, 18.68), 'MESH10': (-12.31, -35.14, 17.65), 'MESH11': (-12.31, -38.61, 17.17)}
    if H['fort']: b.rods([((x, -40.5, -.5), (x, -40.5, 15.6)) for x in (-32.2, -12.3, 7.6)] + [((-4, y, -.5), (-4, y, 14.9)) for y in (9.1, 22.6)], .38, TIMBER, 6); return          # taken down: bare poles stand there
    if H['ruin']: awning(b, (-32.9, -31.9, 18.9), (-14, -31.9, 18.9), (0, -8.9), 3.6, poles=3, cols=16, sag=1.6, bones=bones); b.rods([((-4, -40, .9), (8, -43, .9)), ((7.5, -38, 0), (6, -40.5, 9))], .33, TIMBER, 6)
    else: awning(b, (-32.9, -31.9, 18.9), (8.3, -31.9, 18.9), (0, -8.9), 3.2, poles=5, cols=32, sag=.8, bones=bones)
    if not b.hurt: awning(b, (-15, 22.8, 19.2), (-15, 8.9, 19.2), (11.3, 0), 4.6, poles=3, cols=12, sag=.8)
    else: awning(b, (-15, 18, 15.5), (-15, 7.4, 19), (1.5, 0), 12.5, poles=3, cols=12, sag=1, posts=False); b.rods([((-12, 9.5, .9), (-3, 19, .9)), ((-5.5, 9.2, 0), (-9.5, 12, 11.5))], .33, TIMBER, 6)

def fallen(b, H):
    """What lies where something has come down"""
    few = 3 if H['fort'] else 1                                          # sandbags take the room that the pieces have elsewhere
    for x, y, r, high, n in H['rubble']:
        if H['fort'] and (x < -36 or abs(y) > 50): continue              # behind the ring of bags
        rubble(b, (x, y, LOW - .1), r, high, n * 2 // 3 // few, seed=int(abs(x * 7 + y)), burnt=.72 if H['ruin'] else .42)
    for x, y, r, n, size in H['litter']: litter(b, (x, y, LOW), r, n // few, size, seed=int(abs(x * 3 + y)))
    for x, y, r, n in H['slabs']: litter(b, (x, y, LOW), r, n // few, (2.6, 4.8), (STONE * .84, STONE * .62, CHAR * 1.2), seed=int(abs(x + y)), flat=13, thick=.2)          # of the yard's paving, torn up
    scraps(b, H['scraps'][::2 if H['fort'] else 1], burnt=.6 if H['ruin'] else .45); b.rods(H['planks'][::2 if H['fort'] else 1], .36, TIMBER * .75, 5)
    for x, y, turn, pitch, wide, mark in H['signs']: board(b, (x, y, LOW + .1), turn, wide, 3.8, mark, pitch)
    if H['ruin']: b.rods([((-12, -14, 21), (-5, -8, 28.4)), ((-3, -14, 21), (-9, -5, 27.5)), ((-6, -4, 22), (-14, -12, 27.8)), ((-22, 24, 3), (-14, 33, 11)), ((-18, 20, 21), (-12, 27, 14))], .5, TIMBER * .6, 5)

FRONT = [((43.1, -60), (43, -27)), ((42.2, 6), (45.5, 53)), ((51.3, 56.4), (26.6, 62.9))]               # before the hut, before the stall, and the slab that juts out across the corner
def fortify(b, H):
    """Sandbags with barbed wire round the yard, on the hall, and on the hut, and beams against tanks beside the lane."""
    for a, e in FRONT: bags(b, [a, e], 4, 0, 1.45, rake=1.25); m, w = (V(*a) + V(*e)) / 2, unit(V(*e) - V(*a)); q = V(w[1], -w[0]) * -1.6; coils(b, [m + q - w * (math.dist(a, e) / 2 - 3), m + q + w * (math.dist(a, e) / 2 - 3)], 4.9, 5.6)          # three breastworks that stand free, as high as the original's
    bags(b, [(36.5, 58.8), (-42.6, 58.8), (-42.6, -56.9), (41.5, -56.9)], 3, 0, 1.3, inner=False); coils(b, [(33, 55), (-38.9, 55), (-38.9, -53.1), (36, -53.1)], 5.)
    bags(b, [(-33.4, 5.5), (-33.4, -31), (8.6, -31), (8.6, 5.5)], 4, 23.3, 1.45, closed=True); coils(b, [(-31.9, -29.6), (7, -29.6), (7, 4), *([(-15.4, 4)] if H['ruin'] else []), (-31.9, 4)], 28.3, 5.2, closed=True)
    on = lambda x, y: 17.7 - (y - 32.6) * .262 - (H['shed_sag'](x, y) if H['shed_sag'] else 0); [bags(b, q, 3, on, 1.3) for q in ([[(13.4, 50.8), (-24.9, 50.8), (-24.9, 33)]] if not b.hurt else [[(13.4, 50.8), (4, 50.8)], [(-13, 50.8), (-24.9, 50.8), (-24.9, 33)]] if not H['ruin'] else [[(-16, 50.8), (-24.9, 50.8), (-24.9, 33)]])]
    bags(b, box(21, 35.2, -49.5, -31.1) if not H['ruin'] else [(21, -35), (21, -49.5), (35.2, -49.5), (35.2, -42)], 3, 15.3, 1.3, closed=not H['ruin'])
    for i, (x, y) in enumerate(((14, 6), (35, 5.4))): hedgehog(b, (x, y, LOW), 3.6, 25 + 50 * i)

spin = lambda at, *turns: put(at, turned(*turns)) @ put(-V(*at))         # turned about a place
tiled = lambda x, y: put((x, y, 17.6 - (y - 32.6) * .262 + .5), turned(('x', -14.7), ('z', 4)))         # a place on the roof of the shed
def fold(x, y):
    """How far the hall has given way in the ruin: along a line from its inner corner to its back wall, as the original's has: its edge and its strip of colour bend down there."""
    return 7.4 * np.clip(1 - np.abs(y - 5.8) / np.where(y > 5.8, 24, 33), 0, 1) * np.clip((9.5 - x) / 24.9, 0, 1) * (x > -35.5)
CALM = dict(sunk=None, wall=[], pillar=None, hall=[], holes=[], loft=[], loft_holes=[], tin_gone=(), tin_moved={}, tin_sag=None, board=None, lintel=None, crates=None, crate=None, tank=None, chimney=None, shed=[], front=[(-25, 13.6)], shed_gone=(), shed_moved={}, shed_sag=None, patch=[tiled(-15, 39)], stall=None, stall_gone=(), stall_moved={}, hut=[], hut_holes=[], hut_crate=None, rubble=[], ruin=False, ash=[], litter=[], slabs=[], scraps=[], planks=[], signs=[], poles=[])
# Hit in four places: a corner of the hall and its roof behind, the loft at the water tank, the shed that has broken in the middle, the stall whose posts are gone; and the hut's roof.
HURT = dict(CALM, wall=[(5, -54.3, 5.5, 2.2), (-10, 56.2, 6.5, 2.4), (-40.1, 28, 5, 2.6), (-40.1, -40, 5.5, 2.2)], hall=[(-14.8, 28, 9.5, 10)], holes=[ragged(-24.5, 11.5, (3.6, 4.2), 4)], loft_holes=[ragged(-8.5, -7.5, (5, 4.5), 7)], tin_gone=(3,), tin_moved={2: spin((0, 0, 0), ('z', -5)) @ put((.8, 0, .2)), 7: put((0, 1.2, .1))},
            tank=put((3.2, 1.5, -2.6)) @ spin((-13.4, -7.4, 26), ('y', 62), ('z', 30)), board=spin((9.2, -.2, 22.4), ('x', 17)), shed=[(-6, 32.6, 8.5, 4)], front=[(-25, -13.5), (2.5, 13.6)], shed_gone=(9,), shed_moved={8: spin((-3, 37, 16), ('z', 14), ('x', -12))}, shed_sag=lambda x, y: 9.5 * step(13, 1, np.abs(x + 5)) * (.55 + .45 * step(50, 36, y)), patch=[tiled(-19, 42)],
            stall=put((0, 0, .2)) @ spin((28.5, 45, 13), ('x', 15.5), ('z', -3)), stall_gone=(1,), stall_moved={0: put((1, -.5, .3)) @ spin((33, 12, 14), ('z', -9))}, hut=[(35.6, -31, 6, 9.5)], hut_holes=[ragged(29.5, -38.5, (3, 3.6), 5)], rubble=[(-10.5, 30, (7.5, 4.4), 4.2, 26), (-3, 30.5, (6, 3), 2, 12), (35, -28.5, (4.4, 3.2), 2.4, 14), (5, -51.5, (4.5, 2), 1.2, 7), (-37, 28, (2, 4), 1.2, 7), (-37, -40, (2, 4), 1.2, 7), (-10, 53, (4.4, 1.8), 1.2, 7)],
            # Hit, the yard before the stall is strewn with what has come down, out over the edge of the slab, as the original's
            ash=[(33, 5, 7, 7), (27, 20, 9, 13), (-9, 17, 8, 10), (35, -28, 6, 5), (24, -3, 6, 5), (38, 30, 3.4, 9)], litter=[(32, 1, (11, 9), 22, (.8, 2)), (-7, 17, (8, 9), 12, (.9, 2.2)), (39, 26, (5, 13), 12, (.8, 1.8))], slabs=[(29, -2, (9, 8), 5)], poles=[((22, 44.8, 0), (22, 44.8, 13.3)), ((35.2, 44.8, 0), (35.2, 44.8, 13.3)), ((37.4, 6.6, .3), (32, 11.5, 9)), ((21.4, 6, .3), (25, 11, 8.4))],
            scraps=[(34, 2.5, LOW, 25, 6.5, 4.2), (42, 1, .1, 70, 5, 3.4), (26.5, -4, LOW, -30, 5, 3.4), (43, 10, .1, 10, 4.4, 3), (37, -9.5, LOW, 50, 4.4, 3), (42.4, 21, .1, -25, 5.6, 3.4)], planks=[((23, 2.5, .8), (31.5, 7.5, .9)), ((38.5, -4, .6), (45, 3.5, .5)), ((39, 16, .7), (41, 27, .5))], signs=[(37.6, 27.5, -9, 58, 7.4, tank_mark), (38.6, 37, 14, 76, 7.4, rocket_mark)])
RUIN = dict(HURT, ruin=True, pillar=turned(('y', 7), ('x', -15)), hall=[(-14.8, 28.6, 6.5, 10)], holes=[ragged(-24.4, 7.6, (6, 4.4), 4)], sunk=fold, loft_holes=[ragged(-8, -10, (8, 8), 7)], loft=[(0, -6, 8, 22.5), (-10, -2.4, 7, 22.5)], tin_gone=(2, 3, 6), tin_moved={7: put((-1, 2, -1.2)) @ spin((-20, -4, 26), ('x', -14), ('z', 9)), 1: put((1.5, .5, -1.4)) @ spin((-5, -16, 25.6), ('x', 12), ('y', 9))}, board=put((5.5, 11, -21)) @ spin((9.2, -5.9, 22), ('y', -66), ('z', 24)), lintel=spin((9.6, -28, 19), ('x', -7)),
            crates=put((3.5, 1.5, -1.6)) @ spin((-10, -18, 26), ('x', 16), ('y', 8), ('z', -14)), crate=put((-3, -2, -.8)) @ spin((-13, -14, 26), ('z', 32), ('y', -12)), tank=put((9, -3, -25)) @ spin((-13.4, -7.4, 26), ('y', 90), ('z', 65)), chimney=put((0, 0, -3.2)) @ spin((-22, -20, 25.6), ('y', 24), ('x', -12)), shed=[(-6, 32.6, 13, 2.5), (13.6, 42, 9, 4), (-25, 45, 7, 6), (-4, 51.2, 9, 4.5)], front=[(-25, -18)], shed_gone=(0, 3, 6, 8, 9), shed_moved={2: spin((-3, 47, 13), ('z', 18), ('x', 9)), 7: put((1, -1, -3)) @ spin((3, 37, 15), ('y', 22), ('z', -10))},
            shed_sag=lambda x, y: 11 * step(20, 5, np.abs(x + 2)) * (.6 + .4 * step(50, 36, y)), patch=[], stall=put((-.8, 0, -10.2)) @ spin((28.5, 27, 13), ('y', 10), ('x', -4.5), ('z', -5)), stall_gone=(4,), stall_moved={3: put((.5, .4, .3), turned(('z', -7), ('y', 4))), 5: put((2.4, 1.6, -.9), turned(('z', 15), ('y', 9)))}, hut=[(35.6, -30.8, 9.5, 4.2), (21, -49.8, 5, 10.6)], hut_holes=[], hut_crate=put((4.7, 5.6, -4.7)) @ spin((25.8, -42.2, 15.3), ('x', -37), ('z', -30)),          # the crate has slid down into the hole
           
            rubble=[(-6.5, 13.5, (8.5, 7.5), 4.2, 34), (-5, 31, (11, 5.5), 3.4, 26), (33.4, -32.6, (7.6, 6.6), 5.2, 32), (12.6, 4.2, (5, 3.8), 2.8, 15), (13, -28.6, (4.6, 3.4), 2.2, 12), (14, 42, (4, 5.5), 2.6, 13), (-37, -24, (2.4, 7), 1.8, 8), (-10, -35, (5, 2.6), 1.8, 9), (5, -51.5, (4.5, 2), 1.3, 7), (-37, 28, (2, 4), 1.3, 7), (-37, -42, (2, 4), 1.3, 7)],
            ash=[(-4, 15, 16, 14), (17, 4, 14, 12), (28, 27, 14, 23), (34, -28, 11, 11), (14, -25, 10, 9), (35, 0, 10, 13), (24, -9, 11, 9), (40, 30, 6, 15), (-12, -38, 10, 6)], litter=[(18, 2, (15, 11), 34, (.9, 2.5)), (33, 2, (11, 12), 20, (.8, 2.2)), (6, 20, (11, 9), 18, (1, 2.8)), (22, -24, (12, 8), 14, (.9, 2.2)), (42, 28, (4.4, 15), 14, (.8, 2))], slabs=[(20, -2, (12, 9), 10), (26, -18, (10, 9), 7)],
            poles=[((36.8, 9.8, 0), (35.4, 7.6, 12.8)), ((36.4, 27.5, 0), (37.6, 25.4, 11.6)), ((35.5, 7.9, 12.6), (32, -4.5, .8)), ((39.6, 46.5, .3), (34, 42.5, 8.4)), ((21.5, 46, .3), (24.5, 42, 9)), ((40.5, 19, .6), (34, 37, 1.2))], scraps=[(33, 1, LOW, 25, 6.5, 4.4), (42.5, 2, .1, 70, 5.4, 3.6), (25, -6, LOW, -30, 5.4, 3.8), (43.5, 12, .1, 10, 5, 3.2), (36, -12, LOW, 50, 5, 3.4), (43, 24, .1, -25, 6, 3.6), (16, 12, LOW, 75, 6, 4), (42, 38, .1, 40, 5, 3), (17, 20, LOW, -12, 5.4, 3.6)],
            planks=[((21, 1, .9), (30, 7, 1.1)), ((38.5, -6, .6), (46, 2.5, .5)), ((12, 14, 1), (19, 24, 1)), ((4, 9, 1), (12.5, 17, 2.4)), ((40, 31, .6), (45, 41, .4))], signs=[(38.2, 29, -12, 62, 7.4, tank_mark)])
BURNS = {'whole': [], 'damaged': [(-15, 26, 19, 11), (-8, -7, 26, 10), (-15, -3, 25, 9), (-21, 4, 23, 9), (-25, 12, 22, 9), (-20, -19, 26, 7), (-5, 39, 12, 13), (30, 13, 4, 8), (29.5, -37, 14, 8.5), (-15, 13, 9, 9), (9, 1, 21, 6), (-34, -2, 9, 8), (8, -50, 2, 8), (-36, 30, 3, 8), (37.2, 54, 2, 7), (4, -28, 22, 8)],
         'ruin': [(-16, 23, 16, 15), (-8, -10, 25, 13), (-4, 40, 9, 18), (30, 40, 3, 10), (31, -36, 10, 11), (9, 4, 15, 9), (-15, 12, 9, 12), (-34, -24, 15, 12), (-10, -32, 18, 10), (6, -46, 2, 10), (-36, 30, 3, 10), (37.2, 54, 4, 9), (-30, 12, 9, 9), (36.5, -52, 3, 7), (-26, 7, 16, 11), (-30, -20, 21, 8), (5, -26, 22, 8)]}
def make(state='whole'):
    fort, state = state.startswith('fort'), (state.replace('fort', '').strip('_') or 'whole'); b = Building(mud(), state, hidden=HIDDEN[state] + HIDDEN['fort'] * fort, pages=2)
    H = dict({'whole': CALM, 'damaged': HURT, 'ruin': RUIN}[state], fort=fort); b.soot = BURNS[state]; b.look |= dict(side=.97, deep=.42, dusty=.22) | {'whole': dict(bright=.9), 'damaged': dict(bright=.81, dusty=.28), 'ruin': dict(bright=.80, dusty=.36)}[state]
    H['lamps'] = [(11, 4.1), (11, -30.3), (-7, 15.5), (34.5, 18), (34.5, 36)][:5 if state == 'whole' else 2]
    for part in (yard, hall, on_roof, cloths, shed, stall, hut, corners, fallen) + (fortify,) * fort:
        n, w = len(b.pieces), len(b.wires); part(b, H)
        if H['sunk'] and part in (hall, on_roof, cloths, fortify): sunk(b, H['sunk'], 2, 19, b.pieces[n:], range(w, len(b.wires)))
    if fort and b.hurt: lighter_pictures()
    whole = not b.hurt; r = lambda x0, x1, y0, y1, z0, z1: b.casts(box(x0, x1, y0, y1), (z0, z1))          # what throws the shadow: each a little inside what one sees
    b.casts([(-33.4, -31), (8.8, -31), (8.8, GATE[0] - .5), (-31, GATE[0] - .5), (-31, GATE[1] + .5), (8.8, GATE[1] + .5), (8.8, 5.2), (-16, 5.2), (-16, 27.7 if whole else 19), (-33.4, 27.7)], (-1, 21)); r(-33.4, 8.8, -31, 5.2, 19.5, 21.8); r(-33.4, 8.8, -31, 5.2, 21.5, 22.9) if not H['ruin'] else sunk(b, H['sunk'], 2, 19, casts=range(len(b.cast)))
    if not H['ruin']: r(-26.4, .6, -24, -2.4, 21, 25.6); r(-16, -5.4, -20.4, -17, 25, 28.4)
    for x0, x1, z in ((-24, 12.8, 12.3),) if whole else ((-24, -12, 12), (2, 12.8, 6 if H['ruin'] else 12)): r(x0, x1, 33.2, 50.6, -1, z)
    r(21.2, 35, -49.2, -31.4, -1, 11 if H['ruin'] else 15.2)
    for x0, x1, y0, y1 in ((-39.3, -38.2, -53.6, 55.4), (-39, 36, -53.6, -52.6), (-39, 36, 54.6, 55.6)): r(x0, x1, y0, y1, -1, 5.6)
    if whole: b.cast.append(solid([[(x, 33, 12.5), (x, 50.8, 12.5), (x, 50.8, 12.9), (x, 33, 17.3)] for x in (-24.6, 13.2)], 0)); b.cast.append(solid([[(21.6, y, 12.7), (28.5, y, 16.6), (35.4, y, 12.7), (28.5, y, 16.9)] for y in (9, 45)], 0)); b.cast.append(solid([[(-14.5, y, 18.6), (-4.2, y, 14.2), (-4.2, y, 14), (-14.5, y, 18.3)] for y in (9.2, 22.5)], 0))
    if not H['ruin']: b.cast.append(solid([[(x, -32, 18.4), (x, -40.4, 15.4), (x, -40.4, 15.2), (x, -32, 18.1)] for x in (-32.5, 8)], 0))
    if b.hurt:                                                           # the stall that has come down: a plate for each sheet, and its poles
        y = lambda i: 8.5 + 37 * i / 6; torn_cast(b, [[(35.8, y(i), 13), (35.8, y(i + 1), 13), (28.5, y(i + 1), 17.2), (28.5, y(i), 17.2)] for i in range(6) if i not in H['stall_gone']] + [[(21.2, 8.5, 13), (21.2, 45.5, 13), (28.5, 45.5, 17.2), (28.5, 8.5, 17.2)]], put((0, 0, -.9)) @ H['stall']); torn_cast(b, H['poles'], thick=.7)
    if fort:                                                             # the breastworks, and the bags on the hall
        torn_cast(b, [[(*(V(*q) * (1, 1) - (1.4, 1.4 * (i == 2))), h) for q, h in ((V(*a) + (V(*e) - V(*a)) * .03, 0), (V(*e) + (V(*a) - V(*e)) * .03, 0), (V(*e) + (V(*a) - V(*e)) * .13, 5.4), (V(*a) + (V(*e) - V(*a)) * .13, 5.4))] for i, (a, e) in enumerate(FRONT)], thick=1.4)
        if not H['ruin']: torn_cast(b, [[(*a, 22), (*e, 22), (*e, 28.6), (*a, 28.6)] for a, e in (lambda q: zip(q, q[1:] + q[:1]))(box(-32.4, 7.6, -30, 4.5))], thick=1)
    for y in (-51.9, 54): b.casts([(37.2 + 1.5 * math.cos(a), y + 1.5 * math.sin(a)) for a in np.arange(6) * np.pi / 3], (-1, 15.5 if y < 0 or not H['ruin'] else 9))
    return b
