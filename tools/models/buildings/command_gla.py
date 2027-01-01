# The GLA's command center, with which everybody who plays them begins: a walled court with a tower at each corner, orange cloth over three of them and an aerial with an old dish that turns on the fourth, and in the middle a house of clay under one great dome, round whose foot runs a ring of the army's colour.
# States: whole, damaged, ruin; and `fort`, `fort_damaged`, `fort_ruin`, the same with sandbags, barbed wire and boarded windows.
from buildings.command_gla_parts import *

# The general of toxins, the one of demolitions and the one of stealth have the same house with a sign on the ground before the door, in the army's colour. That sign stays the game's, and so our court lies just below it.
def models(kind, end): return [f'ubcmdhq{general}{kind}{f"_{end}{n}" if end or n else ""}' for general in ('', 'c', 'd', 's') for n in ('', 's', 'n', 'ns')]
REPLACES = {f'{fort}{state}'.strip('_') or 'whole': models('eg', end)[:4] + models('e', end)[4:] if fort else models('', end) for fort in ('', 'fort') for state, end in (('', ''), ('_damaged', 'd'), ('_ruin', 'e'))}
# What is not solid in the game's models and goes all the same: the picture of a hearth on the ground, its cloths, and of the fortified ones wire, barricades and boards, since ours has its own. By night its cones and pools of light and its string of bulbs stay: our lamps hang there.
HIDDEN = {'whole': ['RECTANGLE04', *(f'MESH{i}' for i in (18, 19, 20, 21, 23, 24, 25)), 'PLANE22', *(f'FLOWTARP0{i}' for i in (1, 2, 3, 4))], 'damaged': ['RECTANGLE04', *(f'MESH{i}' for i in (18, 19, 21, 23, 24, 25))], 'ruin': ['RECTANGLE04', *(f'MESH{i}' for i in (21, 23, 24, 25))]}
FORT = ['1BLOCKEDWINDOW0', '1BARBWIRE01', '1BARICADEX01']
GROUND, MID, ROOF, TOP = .1, (-3.5, 0), 26.8, 51.                                      # the court, the dome's middle, the roof of the house, the crown of the dome
HOUSE = box(-30, 23.7, -27, 27.5)
TOWERS = {'a': box(34.5, 55.8, 36.9, 57.1), 'b': box(34.5, 55.9, -56.4, -36.3), 'c': box(-49.1, -27.8, -56.4, -36.3), 'd': box(-49.1, -27.8, 36.9, 57.1)}          # a: left in front, b: right in front, c: right behind, d: with the aerial
COPPER, IRONS = rgb(206, 140, 50), rgb(66, 62, 60)
shrink = lambda plan, t: inset(np.c_[flatly(plan), flatly(plan)[:, :1] * 0], up_, t, False)[:, :2]
spin = lambda at, *turns: put(at, turned(*turns)) @ put(-V(*at))         # turned about a place

def court(b, H):
    """The ground with the way from the gate to the door, boards behind the house, and the walls with their caps of tiles."""
    def paint(c):
        c.lay(c.all, EARTH * (1.03, .99, .94), .95); blotch(c, 1.07, .92, .06, 4); way = step(6.5, 4., np.abs(c.y + 1.2 * np.sin(c.x * .12)) - .06 * np.maximum(c.x - 24, 0)) * step(22, 26, c.x); flags(c, 1 - way, 6.2, STONE * (1.05, 1.0, .89), dark=.2); paved(c, way, (6.4, 4.2), STONE * (1.07, 1.01, .90), left=.8)
        back = step(-29.5, -31, c.x); c.lay(back, TILED * .95, .9); c.col = c.col * (1 - back * (.34 * np.exp(-((np.abs((c.y / 2.6 + .5) % 1 - .5) * 2.6) / .2) ** 2) + .16 * (men.noise(np.c_[np.floor(c.y / 2.6 + .5), c.y * 0, c.y * 0] * 1., 1.3, 2) - .3)))[:, None]
        d = np.hypot(c.x - 6.7, c.y - 42.8) / 7 + .7 * (cloud(c.P, .35, 7, 2) - .5); c.lay(.7 * step(1.05, .5, d), SOOT * 1.6)
        if H['ash']: c.bare = np.maximum(c.bare, ashes(c, H['ash']) * .9)
        for x, y, r, k in ((40, 0, 15, .2), (44, 46, 10, .3), (44, -46, 10, .3), (26, 46, 9, .3), (4, 48, 9, .3), (-18, 50, 9, .3)): pool(c, x, y, 1, r, k)
    b.slab(box(-48.4, 55.2, -55.7, 56.3), GROUND, 3, paint, fine=.7); coat = mud(WALL, 9, bare=.6, flakes=.6)
    for i, (a, e) in enumerate((((34.5, 55.8), (-27.8, 55.8)), ((-48.8, 36.9), (-48.8, -36.3)), ((-27.8, -55.3), (34.5, -55.3)), ((55.7, -36.3), (55.7, -17.5)), ((55.7, 17.5), (55.7, 36.9)))):
        worn(b, [a, e], (-2.5, 9.2), 1.8, .2, .25, .3, False, H['wall'], paint=coat, seed=2 + i); d = unit(V(*e) - V(*a)); n = V(-d[1], d[0]) * .95; coping(b, [V(*a) + n, V(*e) + n], 9.1, bites=H['wall'], paint=capped)
    for i, y in enumerate((-16.3, 16.3)): pillar(b, (55., y, GROUND) if H['pillars'][i] is None else (50.2, y, GROUND + 1.7), 15.9, 2.25, ((.40, 2.4), (.78, 2.4)), paint=mud(LIME * .98, bare=1.25, brick=rgb(176, 104, 70), gain=1.35), head=clay(LIME * 1.06), lean=H['pillars'][i])

def capped(c): clay(WALL * 1.02, 7)(c); joints(c, (5.3, c.a, 1), dark=.3, wide=.2)
def house(b, H):
    hurt, roof = H['house'], H['roof']; w = lattice; o = lambda side, at: w(side, at, 3.6, 12.6, 18.2)
    gate = lambda side, at, wide, high: opening(side, at, wide + .3, .4, high + .15, arch=wide / 2 + .15, deep=.75, fill=lambda c, u, v: wings(c, u - .15, v, wide, high - .4)); doors = [gate(1, 27, *GATE)] + [gate(2, at, 7.4, 12.2) for at in (13.4, 26.9, 40.4)]; holes = doors + [o(1, 9.6), o(1, 44.4), o(0, 9.5), o(0, 40), o(3, 10), o(3, 45)]
    clay_walls(b, HOUSE, (-1.5, 27.6), 2.2, holes, hurt, lean=.7, w=1, low=ROOF - 1.5 if not hurt else None, fine=.9, inside=lambda c: (c.lay(c.all, BRICK * .45), blotch(c, 1.3, .7, .2, 5)), paint=mud(top=27, amount=.14, bare=.7, flakes=.15), trim=shining(mud(bare=0)), seed=4)
    line = toolbox.Outline(HOUSE, (-1.5, 27.6), True, .7, hurt, 4); front = lambda q: line.frame(q.side) @ put((q.at, (q.low + 1.5) * line.slope, 0)); gateway(b, front(doors[0]), GATE[0], GATE[1] - .4, (14.3, 18.), .9, back=.75)
    for i, q in enumerate(doors[1:]):
        if (line.top(q.side, q.at + np.linspace(-5, 5, 9)) > q.high + .5).all(): arched(b, front(q), 7.4, 11.8, .9, .5, .75); H['fort'] and across(b, front(q), BOARDS[i])
    H['fort'] and planked(b, HOUSE, (-1.5, 27.6), holes, .7, hurt, 3)
    parapet(b, shrink(HOUSE, .55), (26.3, 29.1), hurt, thick=1.9, lean=.1, top=.5, paint=mud(WALL, bare=0), low=ROOF, seed=5)
    parapet(b, shrink(HOUSE, .42), (25.2, 26.4), hurt, 1.15, thick=.8, lean=.1, top=.2, wave=.08, paint=TILED * .8, low=26, seed=6)          # the line of the beams on which the roof lies
    if hurt: b.floor(shrink(HOUSE, 2), .8, lambda c: (c.lay(c.all, EARTH * .42), blotch(c, 1.4, .6, .2, 5)), fine=.5)
    top = put((0, 0, ROOF)); field = bitten(shrink(HOUSE, 2.3), [(x, y, r * .95) for x, y, r, z in hurt if z < ROOF - 3], 2); b.add([panel(top, field, roof)] + [rim(top, h, 1.2, False) for h in roof] + ([rim(top, field, 1.2)] if hurt else []), packed())
    for y in (-8.3, 8.3): b.stack(box(22.9, 25.9, y - 1.15, y + 1.15), [(-1, 0), (18.4, .15), (19.2, -.25), (20.2, .3)], mud(WALL * 1.02, bare=.3))          # the two posts before the great door; nothing lies across them, or from where one plays its arch is hidden

GATE, BOARDS = (9., 15.2), [[(.6, 7.4, -13, 14.2, 2.9)], [(-.3, 5.4, 26, 12.8, 2.7), (1.2, 9.6, -6, 9.4, 1.7)], [(.5, 6.6, -24, 14.4, 3.1)]]          # how wide and how high the arch of the great door is; what is nailed across those at the side

def dome(b, H):
    """The drum with its small windows, the ring of the army's colour, the dome, and the spire on it."""
    holes = H['dome']; x, y = MID
    def drum(c):
        mud(WALL * .99, bare=.3, seed=9)(c); a = np.arctan2(c.y - y, c.x - x); u = ((a / (2 * np.pi) * 18) % 1 - .5) * 2 * np.pi * 21.4 / 18; v = c.z - 29; d = np.maximum(np.abs(u) - .85, np.where(v > 1.9, np.hypot(u, v - 1.9) - .85, -v)); hole = step(.06, -.06, d); c.lay(step(.55, .4, d), LIME); c.lay(hole, DARK * .7); c.glow = c.glow + LIGHT_ * hole[:, None]; c.lies -= hole
    shell(b, MID, [(21.4, z) for z in np.linspace(ROOF - .6, 33.2, 8)], drum, holes=holes if H['ruin'] else (), cols=32 if H['ruin'] else 36, rows=3 if H['ruin'] else 1)
    if holes: b.add([panel(put((x, y, 33.6 if not H['ruin'] else ROOF + .15)), [(20.6 * math.cos(t), 20.6 * math.sin(t)) for t in np.arange(24) * np.pi / 12])], lambda c: (c.lay(c.all, BRICK * .22), blotch(c, 1.5, .6, .2, 5), np.subtract(c.lies, 1, out=c.lies)), fine=.5)          # dark inside
    def corbels(c): a = np.arctan2(c.y - y, c.x - x); c.lay(c.all, TILED * .8); c.col = c.col * (.72 + .45 * step(.3, .5, np.abs((a / (2 * np.pi) * 64) % 1 - .5) * 2))[:, None]
    hoop(b, (x, y, 0), [(32.3, 21.2), (32.3, 22.), (33.1, 23.1), (33.5, 23.1), (33.5, 21)], corbels, H['ring'], 32, .1)
    hoop(b, (x, y, 0), [(33.2, 21), (33.2, 24.6), (35.4, 24.6), (36., 20.9), (35.9, 20.)], sign, H['ring'], 32)
    shell(b, MID, [(20.8, 33.), *CURVE], bronze(MID, 34., TOP), holes=holes, broken=COPPER * .42, cols=38 if b.state == 'damaged' else 30 if H['fort'] and holes else 36, rows=13 if b.state == 'damaged' else 10 if H['fort'] and holes else 11)
    def skin(c): metal(IRONS, rust=.1)(c); c.lay(step(1.4, 1.1, c.a), LIME); c.lay(band(5.6, 7.3, c.a, .1), COPPER * .9)
    M = put((x, y, TOP - .2), UP); foot = [(-.6, 3.6), (.5, 3.3), (1.6, 2.1), (2.6, 1.7), (3.1, 2.), (4.2, 1.9), (4.7, 1.1), (5.6, .95)]; b.on('body', lean=H['spire'])
    if H['bent']: b.round(foot + [(5.8, 0)], M, skin, 10 if b.hurt else 12, w=0, fine=.9); to = lambda u, z: (x + u * .8, y - u * .6, TOP - .2 + z); b.tube([to(0, 5.2), to(.05, 6.5), to(.9, 7.3), to(2.2, 7.1), to(6.4, 5.), to(11.6, 1.8)], [1., 1.15, 1., .8, .48, .12], metal(IRONS, rust=.1), 9, fine=.8)
    else: b.round(foot + [(6.3, 1.35), (7.2, 1.2), (7.7, .6), (16.3, .12), (16.3, 0)], M, skin, 10 if b.hurt else 12, w=0, fine=.9)
    b.on('body')
    for turn in H['lights']: a = math.radians(turn); skylight(b, a)

CURVE = np.array([(20.8, 34.9), (20.7, 36.5), (20.2, 38.4), (19.2, 40.6), (17.5, 43.), (15.1, 45.4), (12., 47.6), (8.6, 49.4), (5.4, 50.6), (2.6, 51.2), (0, 51.4)]); CURVE = np.stack([np.interp(np.linspace(0, 10, 61), np.arange(11), np.convolve(np.pad(q, 1, 'edge'), (.2, .6, .2), 'valid')) for q in CURVE.T], -1)          # its outline, rounder below than above
def skylight(b, a):
    """A window in the dome, in a frame that stands out of it"""
    z = 41.6; r = np.interp(z, CURVE[:, 1], CURVE[:, 0]) + .2; at = (MID[0] + r * math.cos(a), MID[1] + r * math.sin(a), z); M = put(at, turned(('y', -26), ('z', math.degrees(a)))); arc = [(1.9, -2.2), *[(1.9 * math.cos(t), .9 + 1.9 * math.sin(t)) for t in np.linspace(0, np.pi, 7)], (-1.9, -2.2)]
    def pane(c): d = np.minimum(*(np.abs((q / 1.1 + .5) % 1 - .5) * 1.1 for q in (c.b + c.c, c.b - c.c))) / math.sqrt(2); hole = step(.08, .18, d); c.lay(c.all, rgb(118, 70, 42)); c.lay(hole, DARK * .7); c.glow = c.glow + LIGHT_ * hole[:, None]; c.lies -= 1
    b.add(solid([np.c_[np.full(len(arc), x), np.array(arc)] for x in (-1.5, .7)], .2), mud(WALL, bare=0), M, fine=.9); q = np.array(arc) * .68; b.add([face(np.c_[np.full(len(q), .74), q], V(1., 0, 0))], pane, M, fine=1.4)

def tower(b, H, name):
    plan = TOWERS[name]; hurt = H['tower'].get(name, []); (x0, y0), (x1, y1) = plan[0], plan[2]; inner = 2 if y0 < 0 else 0; slit = lambda side, at: lattice(side, at, 1.9, 9.6, 15.2, frame=.45)
    holes = [slit(s, at) for s in range(4) for at in (6.4, 14.6) if s != inner or name in 'cd'] + ([opening(inner, 10.6, 9, .5, 13.2, arch=4.5, deep=1.6, frame=.6, fill=lambda c, u, v: (c.lay(c.all, DARK * .6), setattr(c, 'glow', c.glow + LAMP * .5 * np.exp(-(v / 12) ** 2)[:, None])))] if name in 'ab' else [])
    clay_walls(b, plan, (-1.5, 19.6), 1.8, holes, hurt, lean=.5, w=.9, low=16.5 if not hurt else None, fine=.9, paint=mud(top=20, amount=.1, bare=.55, flakes=.3, seed=5 + ord(name) % 7), trim=shining(mud(bare=0)), seed=ord(name))
    H['fort'] and planked(b, plan, (-1.5, 19.6), holes, .5, hurt, 'abcd'.index(name) * 2 + 1)
    parapet(b, shrink(plan, .35), (18.6, 21.6), hurt, thick=1.5, lean=.1, top=.4, paint=mud(WALL, bare=0), low=17.4, seed=ord(name) + 2); top = put((0, 0, 17.4)); field = bitten(shrink(plan, 1.7), [(x, y, r * .95) for x, y, r, z in hurt if z < 15], 3); b.add([panel(top, field)] + ([rim(top, field, 1)] if hurt else []), packed(TARRED * 1.06, seed=ord(name)))
    for i, (x, y) in enumerate(shrink(plan, 1.15)):
        if f'{name}{i}' not in H['posts']: b.stack(box(x - 1.15, x + 1.15, y - 1.15, y + 1.15), [(17, 0), (25.5, .14), (26.1, .36)], mud(WALL * 1.01, bare=.2))

CLOTH_C, CLOTH_A = lambda y, z, low=25.79: {'PLANE24': (-38.39, -55.03, low), 'MESH26': (-38.39, y, z)}, lambda y, z, low=25.79: {'PLANE23': (45.02, 38.51, low), 'MESH22': (45.02, y, z)}          # where they lie by day and by night is up to .45 apart, and .5 is allowed
BONES = {'whole': {'a': CLOTH_A(51.3, 26.03), 'c': CLOTH_C(-42.17, 25.65)}, 'damaged': {'a': CLOTH_A(51., 24.52, 22.99), 'c': CLOTH_C(-42.72, 25.78), 'b': {'PLANE22': (45.35, -55.03, 22.44), 'MESH20': (45.35, -42.8, 22.99)}}, 'ruin': {'a': CLOTH_A(50.9, 24.52, 22.99), 'c': CLOTH_C(-42.75, 24.07, 24.88)}}
PATCHES = {'a': [(49.8, 42.3, 2.7, 1.9, 8, rgb(156, 112, 66)), (41.2, 52.2, 1.7, 2.1, -14, rgb(112, 58, 30))], 'b': [(40.6, -42.6, 2.2, 2.9, 12, rgb(122, 64, 32)), (51., -51.8, 2.3, 1.5, -6, rgb(170, 124, 72))], 'c': [(-34.4, -50.2, 2.9, 1.8, -9, rgb(150, 104, 60))]}
def cloths(b, H):
    """Orange cloth over three towers. They wave with the game's first and last bone, which lie in the same place by day, by night and in snow; only the one in front on the right has other bones by day, and hangs still while it is whole."""
    for name, z, k in H['cloth']: (x0, y0), (x1, y1) = TOWERS[name][0], TOWERS[name][2]; shade(b, (x0 + 1.9, x1 - 1.9), (y0 + 1.6, y1 - 1.6), z, BONES[b.state].get(name), weathered((x0 + 1.9, x1 - 1.9), (y0 + 1.6, y1 - 1.6), seed=ord(name) % 9, patches=PATCHES[name]), **{'seed': ord(name) % 9, **k})
    for bones, at in (('04 05 06', [(55.48, 56.26, 35.69), (59.99, 56.39, 34.41), (63.86, 57.24, 33.75), (67.2, 58., 33.6)]), ('10 12 11', [(-47.85, -55.49, 35.69), (-43.34, -55.35, 34.41), (-39.54, -56.47, 33.75), (-36.1, -57.2, 33.6)]), ('15 13 14', [(55.19, -55.51, 35.69), (59.71, -55.37, 34.41), (63.58, -56.2, 33.75), (67., -56.7, 33.6)])):
        x, y, _ = at[0]; b.mast((x - .1, y, 25.5), 15., .3, TIMBER * 1.2); b.flag(dict(zip([f'HOUSECOLOR{q}' for q in bones.split()] + [None], at)), 8.8, sign, 7 if b.hurt else 9)
    if not b.hurt: awning(b, (-30.1, 7, 15.8), (-30.1, -7, 15.8), (-14.1, 0), 4.6, poles=2, cols=12, rows=6, sag=.7)
    else: awning(b, (-30.1, 7, 15.8), (-30.1, -7, 12), (-9, 0), 9, poles=2, cols=10, rows=6, sag=1.2, posts=False); b.rods([((-44, 5, 0), (-36, 2, 8)), ((-42, -8, .8), (-32, -4, 1.2))], .33, TIMBER, 6)

def aerial(b, H):
    """On the fourth tower: a green box of a radio, and a mast with an old dish, which turns with the game's."""
    b.box((-42.9, -35.8), (42.2, 51.6), (17.2, 22.2), lambda c: (metal(GREEN, rust=.25)(c), c.lay(.55 * (np.abs(c.LN[:, 0]) > .5) * band(-1.5, 1.2, c.c, .1) * band(-3.5, 1, c.b, .1) * ridges(c.c, .9), DARK)), w=.25); x, y = -40.6, 46.8; steel = metal(ZINC, rust=.35)
    if b.hurt: b.on('body', lean=H['mast'])          # both lean, or the one left upright holds nothing
    b.rods([((-38.3, 50.1, 22), (-38.3, 50.1, 42.5 - 6 * b.hurt))], .25, ZINC, 5); b.hurt or b.on('OBJECT02')
    b.round([(0, 1.), (.6, .9), (.9, .5), (19, .42), (35.6, .1)], put((x, y, 22.2), UP), steel, 7, w=0, fine=.9)
    b.rods([((x - 4.4, y, 40.4), (x + 4.4, y, 40.4)), ((x, y - 4.4, 40.4), (x, y + 4.4, 40.4)), ((x - 2.8, y, 46), (x + 2.8, y, 46))], .3, steel, 5)
    if H['dish'] is not None: b.on(b.part, lean=b.lean @ H['dish']); b.dish((x + 1.6, y, 33.4), 3.7, 0, 24, .28, lambda c: (metal(rgb(214, 206, 184), rust=.5)(c), joints(c, (3.7 / 2, np.hypot(c.b, c.c), .9), dark=.16, wide=.14)), metal(rgb(150, 140, 118), rust=.5), 14); b.rod((x, y, 33), (x + 1.8, y, 33.3), .45, IRON, 6)
    b.on('body')

def things(b, H):
    """What people live with: the hearth, carpets, crates, a rack with rifles, jars, a tank for water, the chimney, a string of lamps across the court."""
    hx, hy = 6.7, 42.8; g = np.random.default_rng(4)
    def ember(c): c.lay(c.all, SOOT * 1.3); e = step(.5, .66, cloud(c.P, .9, 3, 2)) * step(3, 1.2, np.hypot(c.x - hx, c.y - hy)); c.lay(e, rgb(214, 92, 34)); c.glow = c.glow + rgb(255, 140, 50) * (e + .35)[:, None]; c.lies -= 1
    b.heap((hx, hy, 0), 3.4, .7, ember, 3, 12); stones = lathe([(-.4, .9), (.35, 1.), (.85, .55), (.9, 0)], 5, 0); b.share(stones, clay(rgb(150, 138, 118), 4), [put((hx + 4. * math.cos(a), hy + 4. * math.sin(a), .2), turned(('x', g.uniform(-20, 20)), ('z', g.uniform(0, 360))) @ UP) for a in np.arange(9) * 2 * np.pi / 9], fine=.9)
    b.rods([((hx - 2.2, hy - 1, .5), (hx + 1.6, hy + 1.4, 1.2)), ((hx - 1, hy + 2, .5), (hx + 1.2, hy - 1.9, 1.1))], .4, BURNT * .35, 5)
    if not H['ruin']: rug(b, (9.5, -35, .15), 15, 6.4, 3); rug(b, (10.3, 33.2, .15), 10, 5.2, -4, rgb(166, 84, 40), CREAM, rgb(70, 72, 62))
    for at, size, *tilt in H['crates']: strapped(b, at[:3], size, at[3], *tilt, burnt=.8 * H['ruin'])
    rack(b, (-24.4, 45.3, GROUND), 8)
    if not b.hurt: jar(b, (26.6, -11.3, GROUND), 3.6); jar(b, (28, -9.9, GROUND), 2.8, rgb(150, 100, 70)); jar(b, (26.4, 11.4, GROUND), 3.3)
    # On the roof: a chimney where the game's smoke rises, a tank for water, a ladder to the dome, a hatch
    b.on('body', lean=H['chimney']); b.chimney((18.3, -21.3, ROOF - .5), 5.2, 1.35, 1.2, mud(WALL * .95, bare=.6), 9, .3); b.on('body')
    b.on('body', lean=H['tank']); b.tank((18, 21, ROOF + .9), (18, 21, ROOF + 5.3), 2.5, metal(FADED * (.74 if b.hurt else 1.05), rust=.45 + .4 * b.hurt), 14); b.on('body')
    if not b.hurt: b.box((15.6, 20.4), (18.6, 23.4), (ROOF - .2, ROOF + 1), planks(TIMBER, 1.2), w=.15)
    b.box((-28, -23), (19.5, 25), (ROOF - .3, 30.4), mud(WALL * .97, bare=0), w=.4, top=.2); boxes(b, [(-25.5, -21.6, ROOF, 20)], (4.4, 3.6, 3), GREEN)
    if not b.hurt:
        def string(path, n, sag): p = [V(*path[0]) * (1 - t) + V(*path[1]) * t - up_ * sag * 4 * t * (1 - t) for t in np.linspace(0, 1, n * 2 + 1)]; b.tube(p, .12, IRON * .8, 3); return p[1::2]
        bulbs = string(((34.6, 38.2, 25.7), (-28, 56, 25.9)), 9, 3.2) + string(((-29.5, -26.3, 28.8), (-28.6, -37, 25.7)), 3, 1.); b.share(lathe([(-.75, 0), (-.4, .6), (.3, .5), (.6, 0)], 6, 0), lambda c: (c.lay(c.all, LIGHT_, .4), setattr(c, 'glow', c.glow + LIGHT_), setattr(c, 'bare', c.all)), [put(p - up_ * .4, UP) for p in bulbs], fine=.9)
    lamp(b, (25.4, 0, 21.6), (23.3, 0, 22.8), 1.3)
def strapped(b, at, size, turn, tilt=(0, 0), burnt=0.):
    """A large crate of the army's: pale green boards in a frame, crossed on each side"""
    def paint(c):
        planks(rgb(122, 126, 88), 1.4)(c); half = V(*size) / 2; n = np.abs(c.LN).argmax(1); q = np.abs(np.c_[c.a, c.b, c.c]) / half; e = (1 - q) * half; u = np.where(n == 0, q[:, 1], q[:, 0]); v = np.where(n == 2, q[:, 1], q[:, 2]); near = np.min(np.where(np.eye(3, dtype=bool)[n], 9., e), 1); frame = np.maximum(step(.95, .8, near), step(.13, .09, np.abs(u - v))); c.col = c.col * (1 - .25 * np.exp(-((near - .95) / .15) ** 2))[:, None]; c.lay(frame, rgb(150, 148, 106), .9); burnt and c.lay(burnt * step(.40, .56, cloud(c.P, .2, 4, 3)), ASH)
    b.box((-size[0] / 2, size[0] / 2), (-size[1] / 2, size[1] / 2), (0, size[2]), paint, at=[put(at, turned(('x', tilt[0]), ('y', tilt[1]), ('z', turn)))], w=.2, fine=1.1)
def rack(b, at, long):
    """Rifles that lean on a beam"""
    x, y, z = at; b.rods([((x + d, y + s * long / 2, z), (x, y + s * long / 2, z + 6.6)) for s in (-1, 1) for d in (-1.7, 1.7)] + [((x, y - long / 2 - .6, z + 6), (x, y + long / 2 + .6, z + 6))], .35, TIMBER, 5)
    for i in range(6): p = y - long * .4 + long * .16 * i; b.bar((x + 2.1, p, z + .2), (x + .3, p, z + 6.9), [(-.16, -.3), (.16, -.3), (.16, .3), (-.16, .3)], lambda c: (c.lay(c.all, IRON * .7), c.lay(step(2.6, 2.2, c.a), TIMBER * .9)), w=0, fine=.7)

def fallen(b, H):
    """What lies where something has come down"""
    few = 1 if not H['fort'] else 3 if H['ruin'] else 2; small = H['fort'] and H['ruin']; burnt = .74 if H['ruin'] else .45
    for x, y, r, high, n in H['rubble'][:7 if small else None]: rubble(b, (x, y, 0), r, high, n // few, seed=int(abs(x * 7 + y)), burnt=burnt)
    for x, y, r, high, n in H['above'][:1 if small else None]: rubble(b, (x, y, ROOF - .3), r, high, n // few, seed=int(abs(x * 5 + y)), colour=WALL * .7, burnt=.8)
    for x, y, r, n, size in H['litter']: litter(b, (x, y, GROUND), r, n // few, size, seed=int(abs(x * 3 + y)))
    scraps(b, H['scraps'][::few], burnt=burnt)
    if H['rafters']: b.rods(H['rafters'], .62, lambda c: (planks(TIMBER * .95, .6)(c), c.lay(.8 * step(.46, .62, cloud(c.P, .16, 5, 2)), BURNT * .22)), 5)
    for a, e, turn in H['band']:          # a piece of the ring that has fallen
        M = put(a, turned(('x', turn), ('z', e))); b.add(solid([np.c_[np.full(4, x), np.array([(-1.6 + .03 * x * x, 0), (1.7 + .03 * x * x, 0), (1.7 + .03 * x * x, 1.5), (-1.6 + .03 * x * x, 1.7)])] for x in (-6, -3, 0, 3, 5.4)], .15), sign, M)
def fortify(b, H):
    """Sandbags round the walls, on the house and before the gate, barbed wire on all of them and on the towers, crossed beams against tanks in the court."""
    line = [(59.6, 16.4), (59.6, 59.9), (-52.6, 59.9), (-52.6, -59.5), (59.6, -59.5), (59.6, -16.4)]; gone = H['wall']
    for path in cut_open(line, H['open']): bags(b, path, 3, 0, 1.3, 3.6 if b.hurt else 3.2, 3.1, inner=False)
    for x, y, r in H['open']: litter(b, (x - (x > 50) + 1.6 * (x < -50), y - 1.6 * np.sign(y) * (abs(y) > 50), 0), (r, 2.1) if abs(y) > 50 else (2.1, r), 8, (1.8, 2.6), (SACK * .8, SACK * .55), .8, int(abs(x + y)), 20, .6)          # bags that were thrown about
    for a, e in (((34.5, 54.9), (-27.8, 54.9)), ((-47.8, 36.9), (-47.8, -36.3)), ((-27.8, -54.4), (34.5, -54.4)), ((54.8, -36.3), (54.8, -19)), ((54.8, 19), (54.8, 36.9))): wired(b, a, e, 9.8, gone)
    hurt = [(x, y, r) for x, y, r, z in H['house']]; ring = shrink(HOUSE, .75)
    for path in (runs(ring, hurt) if hurt else None) or [np.r_[ring, ring[:1]]]: bags(b, path, 4, 28.9, 1.32, lean=.25)
    for a, e in zip(ring, np.roll(ring, -1, 0)): wired(b, a + unit(V(*MID) - a) * 1.5, e + unit(V(*MID) - e) * 1.5, 33.9, hurt)
    for name, sides in (('a', (1, 2)), ('b', (0, 1)), ('c', (3, 0)), ('d', (2, 3))):
        q = shrink(TOWERS[name], 1.1); cut = [(x, y, r) for x, y, r, z in H['tower'].get(name, [])]
        for i in sides: a, e = q[i], q[(i + 1) % 4]; d = unit(e - a) * 1.6; wired(b, a + d, e - d, 21.3, cut)
    for a, e in ((67.4, 16.4), (60.7, 45.4)), ((60.6, -46.2), (67.3, -17.2)): bags(b, [a, e], 4, 0, 1.28, rake=1.2); d = V(*e) - V(*a); q = V(*a) + V(-d[1], d[0]) / np.linalg.norm(d) * 1.5; coils(b, [q + d * .14, q + d * .86], 4.7, 5.)          # two breastworks that stand out before the gate like arms, as high as the original's
    for i, (x, y) in enumerate(((46.5, -19.5), (38.8, -18.5), (31, 22.5), (33.8, 32.4))): hedgehog(b, (x, y, GROUND), 3.9, 25 + 50 * i)
def cut_open(path, gaps):
    """What is left of an open line of straight pieces, each of them broken at most once: gaps: (x, y, radius)"""
    out = [[V(*path[0])]]
    for a, e in zip(path, path[1:]):
        a, e = V(*a), V(*e); d = unit(e - a)
        for x, y, r in gaps:
            t = (V(x, y) - a) @ d
            if np.linalg.norm(a + d * t - (x, y)) < 1 and 0 < t < np.linalg.norm(e - a): out[-1].append(a + d * (t - r)); out.append([a + d * (t + r)])
        out[-1].append(e)
    return out
def wired(b, a, e, z, gone=()):
    """Coils on top of a wall, where it still stands"""
    a, e = V(*a[:2]), V(*e[:2]); long = np.linalg.norm(e - a); t = np.linspace(0, long, int(long) + 2); p = a + (e - a) * (t / long)[:, None]; on = ~np.any([np.linalg.norm(p - g[:2], axis=1) < g[2] for g in gone], 0) if len(gone) else np.ones(len(t), bool)
    for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
        if j - i > 4: coils(b, [p[i], p[j - 1]], z, 5., 3.4)

def casts(b, H):
    """Simple bodies, a little inside what one sees, that throw the shadow"""
    c = lambda plan, z: b.casts(plan, z); x, y = MID; ring = lambda r, n=14: [(x + r * math.cos(a), y + r * math.sin(a)) for a in np.arange(n) * 2 * np.pi / n]; cut = lambda plan, bites: bitten(plan, [(u, v, r * .95) for u, v, r, *_ in bites], 2) if bites else plan
    hurt = H['house']; c(cut(shrink(HOUSE, .9), hurt), (-1, 28.4)); low = min([z for *_, z in hurt], default=28); c(shrink(HOUSE, 1.1), (-1, low - 1)) if hurt else None
    def half(z0, z1, r0, r1):
        o = [(x + math.cos(a), y + math.sin(a)) for a in np.arange(14) * 2 * np.pi / 14]; b.cast.append(solid([[(x + (u - x) * r, y + (v - y) * r, z) for u, v in o] for z, r in ((z0, r0), (z1, r1))], 0))
    if not H['ruin']: half(28, 34, 20.6, 20.6); half(34.2, 35.4, 23.4, 23.4); half(35.3, 41, 19.9, 18.); half(41, 46.5, 18., 12.6); half(46.5, 50.8, 12.6, 3.)
    else:          # what still stands of the dome: an arc of it
        for z0, z1, r0, r1 in ((28, 34, 20.4, 20.4), (34, 41, 20., 18), (41, 47, 18, 12)):
            o = lambda r, z: [(x + r * math.cos(a), y + r * math.sin(a), z) for a in np.radians(np.linspace(105, 345, 9))]; i = lambda r, z: [(x + (r - 1.2) * math.cos(a), y + (r - 1.2) * math.sin(a), z) for a in np.radians(np.linspace(345, 105, 9))]; b.cast.append(solid([o(r0, z0) + i(r0, z0), o(r1, z1) + i(r1, z1)], 0))
    if H['spire'] is None: half(50.5, 54, 1.8, 1.2); half(54, 66.5, .8, .15)
    for name, plan in TOWERS.items():
        bites = H['tower'].get(name, []); inner = shrink(plan, .9); c(cut(inner, bites), (-1, 18 if bites else 21)); least = min([z for *_, z in bites], default=0); c(inner, (-1, least - 1)) if bites else None
        for i, (u, v) in enumerate(shrink(plan, 1.2)):
            if f'{name}{i}' not in H['posts']: c(box(u - .9, u + .9, v - .9, v + .9), (17, 25.6))
    for name, z, k in H['cloth']:
        if not k.get('holes'): (u0, v0), (u1, v1) = TOWERS[name][0], TOWERS[name][2]; c(box(u0 + 2.4, u1 - 2.4, v0 + 2.2, v1 - 2.2), (z - 2.2, z - 2.))
    b.hurt and torn_cast(b, [q for q in H['rafters'] if q[0][2] < 24 or q[1][2] < 24], thick=1.)
    if H['ruin']: torn_cast(b, [((37.5, 18.5, 2.4), (51, 9.8, .6))], thick=2.2)
    if H['fort']:
        torn_cast(b, [[(66.2, 17.4, 0), (60., 44., 0), (60.7, 41, 4.8), (65.4, 20.6, 4.8)], [(59.9, -44.8, 0), (66.1, -18.2, 0), (65.3, -21.4, 4.8), (60.6, -41.8, 4.8)]], thick=1.4)
        if not b.hurt: torn_cast(b, [[(*a, 28.6), (*e, 28.6), (*e, 34), (*a, 34)] for a, e in (lambda q: zip(q, q[1:] + q[:1]))(box(-28.2, 21.9, -25.2, 25.7))], thick=1)
    for a, e in (((34.5, 55.), (-27.8, 55.)), ((-48., 36.9), (-48., -36.3)), ((-27.8, -54.5), (34.5, -54.5)), ((54.9, -36.3), (54.9, -17.5)), ((54.9, 17.5), (54.9, 36.9))):
        t = np.linspace(0, 1, 40); p = V(*a) + (V(*e) - V(*a)) * t[:, None]; on = ~np.any([np.linalg.norm(p - g[:2], axis=1) < g[2] for g in H['wall']], 0) if H['wall'] else np.ones(40, bool)
        for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2): q, w = p[i], p[j - 1]; n = unit(V(-(w - q)[1], (w - q)[0]) + 1e-9) * .5; c([q - n, w - n, w + n, q + n] if turning(np.array([q - n, w - n, w + n, q + n])) > 0 else [q + n, w + n, w - n, q - n], (-1, 9.3))
    for v, lean in zip((-16.3, 16.3), H['pillars']):
        if lean is None: c([(55 + 1.5 * math.cos(a), v + 1.5 * math.sin(a)) for a in np.arange(6) * np.pi / 3], (-1, 15.5))
    if not b.hurt: c(box(-41.1, -40.1, 46.3, 47.3), (22, 52)); c(box(-38.6, -38., 49.8, 50.4), (22, 42)); c(box(-41., -37, 45., 48.6), (31, 36)); c(box(-42.4, -36.3, 42.7, 51.1), (17, 22)); b.cast.append(solid([[(-30.5, v, 15.4), (-43.8, v, 11), (-43.8, v, 10.8), (-30.5, v, 15.1)] for v in (-6.5, 6.5)], 0))
    if not b.hurt: c([(18 + 2.2 * math.cos(a), 21 + 2.2 * math.sin(a)) for a in np.arange(6) * np.pi / 3], (27, 31.8)); c([(18.3 + 1.2 * math.cos(a), -21.3 + 1.2 * math.sin(a)) for a in np.arange(5) * np.pi / 2.5], (27, 31.3))
    for (u, v, z, t), (l, w, h), *_ in H['crates'][:2]: c(box(u - l * .42, u + l * .42, v - w * .42, v + w * .42), (z - .4, z + h - .3))

CALM = dict(wall=[], pillars=[None, None], house=[], roof=[], dome=[], ring=[], spire=None, lights=(38, 128, 218, 308), tower={}, posts=(), cloth=[('a', 26.4, {}), ('b', 26.4, {}), ('c', 26.4, {})], mast=None, dish=np.eye(4), chimney=None, tank=None, rubble=[], above=[], rafters=[], band=[], ruin=False, bent=False, open=[], ash=[], litter=[], scraps=[],
            crates=[((29.2, -18.8, GROUND, 0), (8, 8, 6.6)), ((29.2, -18.8, 6.7, -17), (6.2, 6.2, 5.6)), ((22.4, -48.4, GROUND, -13), (8.4, 8, 6.2)), ((-8.6, -49.2, GROUND, 0), (9, 8.4, 6.2))])
lying = lambda turn, tilt: turned(('y', tilt), ('z', turn))
on_dome = lambda turn, z, r: (MID[0] + np.interp(z, CURVE[:, 1], CURVE[:, 0]) * math.cos(math.radians(turn)), MID[1] + np.interp(z, CURVE[:, 1], CURVE[:, 0]) * math.sin(math.radians(turn)), z, r)          # a hole in the dome: towards which side, how high, how large
# Hit in five places: the corner of the house in front with the roof behind it, the dome beside its crown, so that the spire still stands and only its point hangs, the tower with the aerial, the one in front on the right, and the walls. A pillar of the gate is down.
HURT = dict(CALM, wall=[(6, 55.8, 6.5, 2.4), (55.7, -27, 5, 2.6), (8, -55.3, 6, 2.2), (-48.8, 12, 6, 2.4)], pillars=[lying(-12, 88), None], house=[(23.7, 27.5, 9.5, 15.5)], roof=[ragged(11.5, 21.5, (4, 3.4), 4)],
            dome=[on_dome(26, 44.6, 5.2), on_dome(44, 42.2, 4.4), on_dome(11, 41., 3.6), on_dome(35, 38.6, 3.4)], spire=put((.5, .2, -1.9)) @ spin((-3.5, 0, 50.8), ('x', -7), ('y', 9)), bent=True, lights=(128, 218, 308), tower={'d': [(-27.8, 57.1, 8, 11.5)], 'b': [(44.5, -36.3, 6, 14.5)], 'a': [(55.8, 36.9, 5.5, 14.5)]}, posts=('d2', 'a1'),
            cloth=[('a', 24.2, dict(low=[(53.9, 38.5, 9, 4.5)])), ('b', 23.6, dict(holes=[(48, -43, 23, 3.4)])), ('c', 26.2, {})], mast=spin((-40.6, 46.8, 22.2), ('x', 14), ('y', -9)), dish=put((.4, 0, -1.2)) @ spin((-39, 46.8, 33.4), ('y', 38)), tank=put((20, 8.5, -25.2)) @ spin((18, 21, ROOF + 2), ('x', 84), ('z', 118)),
            crates=[((29.2, -18.8, GROUND, 0), (8, 8, 6.6)), ((34.5, -25.5, GROUND, 31), (6.2, 6.2, 5.6)), ((22.4, -48.4, GROUND, -28), (8.4, 8, 6.2))], above=[(9, 20, (6, 4), 1.2, 10)], rafters=[((6.5, 16, 26.5), (15, 24, 25.6)), ((9, 26, 26.5), (17, 18, 23)), ((25.2, 17, 20.5), (16.5, 34.5, 2.6))],
            rubble=[(26.5, 30.5, (8, 6.5), 4, 26), (6, 54, (6, 3.5), 1.9, 12), (-24.5, 52, (4.6, 5), 2.5, 14), (45, -32.5, (6, 4), 2.2, 13), (57, -27, (3, 4.4), 1.3, 9), (8, -54.4, (5, 1.6), 1.2, 7), (-47.2, 12, (1.3, 5), 1.2, 7), (53, 33.6, (3, 3), 1.3, 8)],
            litter=[(31, 34, (12, 9), 16, (.8, 2)), (42, -26, (11, 9), 12, (.8, 2.1))], scraps=[(38.5, 27, GROUND, 25, 5.5, 3.6), (36, -37, GROUND, -20, 5, 3.4), (45, -9, GROUND, 60, 4.4, 3)], ash=[(30, 33, 12, 11), (44, -28, 12, 10), (24, -4, 7, 10), (6, 49, 8, 6), (-26, 50, 8, 7)])
# The dome has burst open to the front and a third of it is gone with its ring, the house behind it has lost its corner, the tower in front on the right and the one with the aerial are broken down to half, both pillars lie.
RUIN = dict(HURT, ruin=True, bent=False, wall=[(8, 55.8, 11, 1.6), (55.7, -27, 8, 1.8), (55.7, 31, 5, 2.6), (8, -55.3, 9, 1.8), (-48.8, 12, 8, 2), (-17, 55.8, 4.5, 4), (-48.8, -20, 6, 2.4)], pillars=[lying(-14, 88), lying(-24, 88)], house=[(23.7, 27.5, 16, 9), (23.7, -27, 7, 16), (-30, -6, 7, 17)], roof=[ragged(7.5, 14, (8, 7), 4)],
            dome=[(8., 11.5, 41., 14.5), on_dome(194, 41.5, 4.4), on_dome(207, 44.3, 3.7), on_dome(217, 40., 4.), on_dome(229, 43., 2.8), on_dome(183, 38, 2.8)], ring=[(11.5, 15, 34.5, 10.5)], lights=(308,),
            spire=put((37.5, 18.5, 2.5), turned(('y', 99), ('z', -33))) @ put((3.5, 0, .2 - TOP)),          # it lies across the view of who plays: with its point towards him it seemed to stand
            tower={'b': [(55.9, -37, 9, 9), (36.5, -38, 9, 11.5)], 'd': [(-27.8, 57.1, 12.5, 7), (-47, 37, 6, 14)], 'a': [(55.8, 36.9, 8, 11), (34.5, 57.1, 6.5, 13)], 'c': [(-27.8, -36.3, 7, 13)]}, posts=('d2', 'd1', 'a1', 'a3', 'b2', 'b3', 'b0', 'c2'),
            cloth=[('a', 24., dict(low=[(53.9, 38.5, 11, 7.5), (37, 55, 9, 4)], holes=[(47, 46, 22.5, 4.2)])), ('c', 24.9, dict(low=[(-30, -38.5, 10, 6)], holes=[(-36, -42, 23, 4.6)]))], mast=spin((-40.6, 46.8, 22.2), ('x', 24), ('y', 34)), dish=put((1, 0, -2.5)) @ spin((-39, 46.8, 33.4), ('y', 75)), chimney=put((0, 0, -1.6)) @ spin((18.3, -21.3, ROOF), ('y', -16), ('x', 12)),
            crates=[((30.5, -33.5, 1.8, 17), (8, 8, 5.4), (13, -17)), ((36.5, -45, 1.6, 48), (6.4, 6.4, 5), (-22, 9))], above=[(3, 6, (11, 10), 4, 26), (-16, -14, (4, 4), 1.4, 8)], band=[((28.5, 18.5, 2.4), 66, 12), ((6.5, 23.2, 28.2), 20, -6)],
            open=[(8, 59.9, 9), (-52.6, 12, 8), (8, -59.5, 9)],
            # beams that came down lie across the break or on a heap, never along the view of who plays: there they stand upright and hold nothing
            rafters=[((-4, 5, 30), (11, 15, 27.5)), ((3, -3, 28), (6, 13, 32.5)), ((12, 2, 28), (4, 14, 31)), ((24.8, 11.5, 20.5), (11.5, 37.5, 3.6)), ((20, 34, 7.4), (37, 24.5, 4.6)), ((53.5, -50, 16.6), (43, -31.5, 5.4)), ((34, -46, 5), (53, -38, 6.4)), ((-39, 56.6, 15.5), (-21, 43.5, 3.2))],
            rubble=[(23.5, 27.5, (14.5, 12.5), 9.6, 46), (36.5, 20.5, (5.4, 4.6), 1.5, 9), (8, 52.5, (9.5, 5), 2.6, 18), (-23, 52, (7.4, 6.8), 4, 24), (44, -31.5, (12, 7.5), 5.4, 34), (29, -38, (9.5, 10), 4.4, 28), (53.5, 32, (4.5, 5), 2.4, 14), (8, -54., (8, 1.9), 1.5, 8), (-46.8, 12, (1.6, 7), 1.5, 8), (-15, 31, (5.5, 3.5), 2, 12), (-26, -33, (5, 4), 2.2, 12)],
            litter=[(36, -20, (14, 12), 26, (.9, 2.5)), (34, 30, (16, 12), 22, (.9, 2.6)), (40, 2, (12, 12), 14, (.8, 2.))], scraps=[(40, 27, GROUND, 25, 6, 4), (31, 12, GROUND, 70, 6.4, 4.2), (43, -14, GROUND, -30, 5.4, 3.8), (29, -14, GROUND, 15, 5, 3.4), (49, 24, GROUND, 50, 5, 3.4), (20, -47, GROUND, -60, 5.6, 3.6)],
            ash=[(35, -36, 20, 16), (31, 31, 18, 16), (37, 2, 13, 20), (8, 48, 14, 8), (-24, 48, 12, 9), (12, -46, 14, 9), (-20, -34, 9, 8), (47, 28, 8, 11)])
BURNS = {'whole': [], 'damaged': [(22, 25, 21, 17), (10, 20, 27, 12), (2, 7, 47, 10), (4, 27.5, 18, 9), (24, 12, 19, 8), (-28, 55, 15, 14), (-40, 50, 20, 10), (47, -37, 17, 13), (25, -4, .5, 15), (6, 52, 3, 13), (54, -18, 1, 12), (53, 37, 17, 11), (55, 50, 14, 7), (46, -44, 22, 7), (25.8, -39.5, 1, 13), (-46, -54, 26, 6), (-48, 12, 3, 11), (8, -55, 3, 10), (-10, 33, .5, 9)],
         'ruin': [(20, 24, 18, 22), (4, 8, 38, 19), (4, 8, 27, 20), (-12, 27.5, 17, 12), (24, 2, 20, 12), (-14, -13, 42, 10), (-28, 54, 11, 18), (-40, 47, 19, 13), (50, -37, 11, 18), (40, -44, 18, 13), (27, -4, .5, 18), (6, 50, 2, 17), (53, -20, 1, 14), (52, 38, 14, 13), (44, 56, 13, 11), (25.8, -39.5, 1, 15), (-35, -42, 22, 11), (-29, -36, 14, 9), (-48, 12, 3, 12), (8, -55, 3, 12), (24, -22, 20, 11), (42, 14, .5, 11), (-29, -20, 20, 10), (-20, 40, .5, 11)]}
def make(state='whole'):
    fort, state = state.startswith('fort'), (state.replace('fort', '').strip('_') or 'whole'); b = Building(mud(), state, hidden=HIDDEN[state] + FORT * fort, pages=2)
    H = dict({'whole': CALM, 'damaged': HURT, 'ruin': RUIN}[state], fort=fort)
    if fort and H['ruin']: H['wall'] = H['wall'][:5]          # so it has the most triangles of all, and two of the gaps in its yard walls are left out
    b.soot = BURNS[state]; b.look |= dict(side=.97, deep=.42, dusty=.22) | {'whole': dict(bright=.83), 'damaged': dict(bright=.8, dusty=.28), 'ruin': dict(bright=.82, dusty=.34)}[state]
    if fort: lighter_pictures(80 if b.hurt else 84)
    for part in (court, house, dome): part(b, H)
    for name in 'abcd': tower(b, H, name)
    for part in (cloths, aerial, things, fallen) + (fortify,) * fort + (casts,): part(b, H)
    return b
