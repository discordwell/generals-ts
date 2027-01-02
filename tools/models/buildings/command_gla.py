# The GLA's command center, with which everybody who plays them begins: a walled court with a tower at each corner, orange cloth over three of them and an aerial with an old dish that turns on the fourth, and in the middle a house of clay under one great dome, round whose foot runs a ring of the army's colour.
# States: whole, damaged, ruin; and `fort`, `fort_damaged`, `fort_ruin`, the same with sandbags, barbed wire and boarded windows.
from buildings.palace_parts import *

# The general of toxins, the one of demolitions and the one of stealth have the same house with a sign on the ground before the door, in the army's colour. That sign stays the game's, and so our court lies just below it.
def models(kind, end): return [f'ubcmdhq{general}{kind}{f"_{end}{n}" if end or n else ""}' for general in ('', 'c', 'd', 's') for n in ('', 's', 'n', 'ns')]
REPLACES = {f'{fort}{state}'.strip('_') or 'whole': models('eg', end)[:4] + models('e', end)[4:] if fort else models('', end) for fort in ('', 'fort') for state, end in (('', ''), ('_damaged', 'd'), ('_ruin', 'e'))}
# What is not solid in the game's models and goes all the same: the picture of a hearth on the ground, its cloths, and of the fortified ones wire, barricades and boards, since ours has its own. By night its cones and pools of light and its string of bulbs stay: our lamps hang there.
HIDDEN = {'whole': ['RECTANGLE04', *(f'MESH{i}' for i in (18, 19, 20, 21, 23, 24, 25)), 'PLANE22', *(f'FLOWTARP0{i}' for i in (2, 3, 4))], 'damaged': ['RECTANGLE04', *(f'MESH{i}' for i in (18, 19, 21, 23, 24, 25))], 'ruin': ['RECTANGLE04', *(f'MESH{i}' for i in (21, 23, 24, 25))]}
FORT = ['1BLOCKEDWINDOW0', '1BARBWIRE01', '1BARICADEX01']
GROUND, MID, ROOF, TOP = .1, (-3.5, 0), 26.8, 51.                                      # the court, the dome's middle, the roof of the house, the crown of the dome
HOUSE = box(-30, 23.7, -27, 27.5)
TOWERS = {'a': box(34.5, 55.8, 36.9, 57.1), 'b': box(34.5, 55.9, -56.4, -36.3), 'c': box(-49.1, -27.8, -56.4, -36.3), 'd': box(-49.1, -27.8, 36.9, 57.1)}          # a: left in front, b: right in front, c: right behind, d: with the aerial
# What the sun falls on is yellow, what lies level is dark: so house, roof and dome stand off from each other and from the desert, as people know it. The yard's walls are whitewashed, a pale frame round the court.
CHALK, SLATE, DUSK, FLOOR = rgb(246, 238, 210), rgb(88, 81, 86), EARTH * (.68, .72, .82), STONE * (.68, .72, .82)
WARM = {'whole': WALL * (1.29, 1.28, 1.10), 'damaged': WALL * (1.10, 1.13, 1.02), 'ruin': WALL * (1.04, 1.06, 1.)}          # what has burnt is greyer everywhere, also between the soot
def level(field, plan, seed=5, streaks_=.56):
    """A flat roof over `plan`, dark; snow and sand lie along its walls and in thin streaks, and leave the rest of it free"""
    (x0, y0), (x1, y1) = np.min(plan, 0), np.max(plan, 0)
    def paint(c):
        packed(field, seed)(c); blotch(c, 1.3, .8, .11, seed + 2); e = np.minimum(np.minimum(c.L[:, 0] - x0, x1 - c.L[:, 0]), np.minimum(c.L[:, 1] - y0, y1 - c.L[:, 1])); n = cloud(c.L * V(1, 1, 0), .30, seed + 5, 3); run = cloud(np.c_[(c.x + c.y) * .10, (c.x - c.y) * .42, c.x * 0], 1., seed + 6, 3); lay_snow(c, np.maximum(.85 * step(2.9, 1., e + 5 * (n - .5)), .04 + streaks_ * step(.52, .62, .55 * run + .45 * n)))
    return paint

def court(b, H):
    """The ground with the way from the gate to the door, boards behind the house, and the walls with their caps of tiles."""
    def paint(c):
        c.lay(c.all, DUSK, .95); blotch(c, 1.07, .92, .06, 4); way = step(6.5, 4., np.abs(c.y + 1.2 * np.sin(c.x * .12)) - .06 * np.maximum(c.x - 24, 0)) * step(22, 26, c.x); flags(c, 1 - way, 6.2, FLOOR * 1.04, dark=.2); paved(c, way, (6.4, 4.2), FLOOR * 1.12, left=.8)
        back = step(-29.5, -31, c.x); c.lay(back, TILED * .78, .9); c.col = c.col * (1 - back * (.34 * np.exp(-((np.abs((c.y / 2.6 + .5) % 1 - .5) * 2.6) / .2) ** 2) + .16 * (men.noise(np.c_[np.floor(c.y / 2.6 + .5), c.y * 0, c.y * 0] * 1., 1.3, 2) - .3)))[:, None]
        d = np.hypot(c.x - 6.7, c.y - 42.8) / 7 + .7 * (cloud(c.P, .35, 7, 2) - .5); c.lay(.7 * step(1.05, .5, d), SOOT * 1.6)
        if H['ash']: c.bare = np.maximum(c.bare, ashes(c, H['ash']) * .9)
        lies = c.lies.copy(); drifts = step(.50, .62, .6 * cloud(c.P, .12, 17, 3) + .4 * cloud(c.P, .5, 19, 2)); lay_snow(c, (.10 + .62 * drifts) * (1 - .8 * c.bare)); c.lies = np.minimum(c.lies, lies + .8)
        for x, y, r, k in ((40, 0, 15, .2), (44, 46, 10, .3), (44, -46, 10, .3), (26, 46, 9, .3), (4, 48, 9, .3), (-18, 50, 9, .3)): pool(c, x, y, 1, r, k)
    b.slab(box(-48.4, 55.2, -55.7, 56.3), GROUND, 3, paint, fine=.7); coat = sunned(mud(CHALK * (.74, .72, .64) if b.hurt else CHALK, 9, bare=.0, flakes=.7, gain=1.5), much=.4)
    for i, (a, e) in enumerate((((34.5, 55.8), (-27.8, 55.8)), ((-48.8, 36.9), (-48.8, -36.3)), ((-27.8, -55.3), (34.5, -55.3)), ((55.7, -36.3), (55.7, -17.5)), ((55.7, 17.5), (55.7, 36.9)))):
        worn(b, [a, e], (-2.5, 9.2), 1.8, .2, .25, .3, False, H['wall'], paint=coat, seed=2 + i, gap=12 if b.hurt else 7); d = unit(V(*e) - V(*a)); n = V(-d[1], d[0]) * .95; coping(b, [V(*a) + n, V(*e) + n], 9.1, bites=H['wall'], paint=(lambda c: (capped(c), np.multiply(c.col, .74, out=c.col))) if b.hurt else capped, w=0 if b.hurt else .15)
    for i, y in enumerate((-16.3, 16.3)): pillar(b, (55., y, GROUND) if H['pillars'][i] is None else (50.2, y, GROUND + 1.7), 15.9, 2.25, ((.40, 2.8), (.78, 2.8)), paint=mud(LIME * .98, bare=1.25, brick=rgb(176, 104, 70), gain=1.35), head=clay(LIME * 1.06), lean=H['pillars'][i], cols=7 if b.hurt else 8)

def capped(c): clay(CHALK * .98, 7)(c); joints(c, (5.3, c.a, 1), dark=.3, wide=.2)
def house(b, H):
    hurt, roof = H['house'], H['roof']; w = lattice; o = lambda side, at: w(side, at, 3.6, 12.6, 18.2)
    gate = lambda side, at, wide, high: opening(side, at, wide + .3, .4, high + .15, arch=wide / 2 + .15, deep=.75, fill=lambda c, u, v: wings(c, u - .15, v, wide, high - .4, 1.2 if side == 1 else .92)); doors = [gate(1, 27, *GATE)] + [gate(2, at, 7.4, 12.2) for at in (13.4, 26.9, 40.4)]; holes = doors + [o(1, 9.6), o(1, 44.4), o(0, 9.5), o(0, 40), o(3, 10), o(3, 45)]
    clay_walls(b, HOUSE, (-1.5, 27.6), 2.2, holes, hurt, lean=.7, w=1, low=ROOF - 1.5 if not hurt else None, fine=.9, inside=lambda c: (c.lay(c.all, BRICK * .45), blotch(c, 1.3, .7, .2, 5)), paint=sunned(mud(WARM[b.state], coarse=.5 if b.hurt else 1., top=27, amount=.14, bare=.1, flakes=.1, gain=1.58), 25.4), trim=shining(mud(bare=0)), seed=4)
    line = toolbox.Outline(HOUSE, (-1.5, 27.6), True, .7, hurt, 4); front = lambda q: line.frame(q.side) @ put((q.at, (q.low + 1.5) * line.slope, 0)); gateway(b, front(doors[0]), GATE[0], GATE[1] - .4, (14.3, 18.), .9, back=.75)
    for i, q in enumerate(doors[1:]):
        if (line.top(q.side, q.at + np.linspace(-5, 5, 9)) > q.high + .5).all(): arched(b, front(q), 7.4, 11.8, .9, .5, .75); H['fort'] and across(b, front(q), BOARDS[i])
    H['fort'] and planked(b, HOUSE, (-1.5, 27.6), holes, .7, hurt, 3)
    parapet(b, shrink(HOUSE, .55), (26.3, 29.1), hurt, thick=1.5, lean=.1, top=.3, paint=sunned(mud(WARM[b.state], coarse=.5 if b.hurt else 1., bare=0), much=.7), low=ROOF, seed=5, gap=18 if b.hurt else 7)
    parapet(b, shrink(HOUSE, .42), (25.5, 26.3), hurt, 1.15, thick=.8, lean=.1, top=.2, wave=.16, paint=TILED * .8, low=26, seed=6, gap=18 if b.hurt else 7)          # the line of the beams on which the roof lies
    if hurt: b.floor(shrink(HOUSE, 2), .8, lambda c: (c.lay(c.all, EARTH * .42), blotch(c, 1.4, .6, .2, 5)), fine=.5)
    top = put((0, 0, ROOF)); field = bitten(shrink(HOUSE, 2.3), [(x, y, r * .95) for x, y, r, z in hurt if z < ROOF - 3], 2); b.add([panel(top, field, roof)] + [rim(top, h, 1.2, False) for h in roof] + ([rim(top, field, 1.2)] if hurt else []), level(SLATE, shrink(HOUSE, 2.3)))
    for y in (-8.3, 8.3): b.stack(box(22.9, 25.9, y - 1.15, y + 1.15), [(-1, 0), (18.4, .15), (19.2, -.25), (20.2, .3)], sunned(mud(WARM[b.state], coarse=.5 if b.hurt else 1., bare=.0), much=.7), w=0 if b.hurt else toolbox.EDGE)          # the two posts before the great door; nothing lies across them, or from where one plays its arch is hidden

GATE, BOARDS = (9., 15.2), [[(.6, 7.4, -13, 14.2, 2.9)], [(-.3, 5.4, 26, 12.8, 2.7), (1.2, 9.6, -6, 9.4, 1.7)], [(.5, 6.6, -24, 14.4, 3.1)]]          # how wide and how high the arch of the great door is; what is nailed across those at the side

def ours(b):
    """The army's colour; where the house burns less soot lies on it, or nobody sees whose it is"""
    def paint(c): sign(c); c.bare = c.all * (.85 if b.hurt else .45)
    return paint
def gold(b):
    """Gold that shines from every side, for by it one finds one's base: warm and bright over its whole round, hardly a stain, dark only in short folds above the ring; the thorn has burnt it black round its foot. Snow lies on it in patches of all sizes and not in tongues from the tip."""
    ramp = np.array([rgb(78, 38, 9), rgb(150, 80, 15), rgb(214, 134, 24), rgb(244, 178, 46), rgb(255, 216, 98), rgb(255, 242, 196)])
    def paint(c):
        x, y = c.x - MID[0], c.y - MID[1]; q, a = np.hypot(x, y), np.arctan2(y, x); mid, big, hand = cloud(c.P, .34, 23, 3), cloud(c.P, .13, 29, 3), cloud(c.P, 1., 31, 2); h = (c.z - 35) / 16.4; fold = cloud(np.c_[np.cos(a) * 9, np.sin(a) * 9, c.z * .09], .55, 41, 3) - .5
        wide = cloud(c.P, .055, 11, 2); k = .56 + .65 * (wide - .5) + .42 * (big - .5) + .18 * (mid - .5) + .10 * (hand - .5) + .08 * np.cos(a - math.radians(95)) + np.clip(.27 + 1.0 * (wide - .5) + .5 * (big - .5), 0, .36) * np.exp(-((h - .64 - .5 * (big - .5)) / .25) ** 2) - .30 * step(.46, .0, h + 1.1 * fold); k = np.clip(k, .04, .96) * 5; i = k.astype(int); c.lay(c.all, mix(ramp[i], ramp[i + 1], k - i), .40); c.lay(.30 * step(.52, .68, cloud(c.P, .11, 37, 3)), rgb(240, 206, 62)); c.bare = c.all * .62          # here and there it shines yellow, as brass where it is new
        c.lay(.93 * step(4.8, 2.9, q + 1.8 * (mid - .5)) * (c.z > 47), rgb(30, 22, 17)); c.lay(.92 * step(4.8, .2, c.z - 35.3 + 6.5 * fold + 3.5 * (mid - .5)), rgb(30, 20, 13))
        lay_snow(c, step(.34, .60, .5 * big + .5 * mid + .07 * step(36, 44, c.z)) * (.35 + .65 * step(.08, .42, h + .4 * (mid - .5))) * step(.1, .9, c.z - 35.4 + 2. * (mid - .5)) * step(3.2, 4.2, q))          # thinner where it is steep: the drawing lays its snow from above, and there it is drawn out into ribs
    return paint
def dome(b, H):
    """The drum with its frieze of roses, the ring of the army's colour, the dome, and the thorn on it."""
    holes = H['dome']; x, y = MID; few = H['fort'] and bool(holes); dark_ = lining(MID, 31., TOP, 18, seed=4)
    shell(b, MID, [(22.9, z) for z in np.linspace(ROOF - .6, 34., 8)], rosettes(mud(rgb(226, 190, 150), bare=.1, seed=9, gain=1.35), MID, 22.9, 30.4), BRICK * .4, holes=holes if H['ruin'] else (), cols=32 if H['ruin'] else 36, rows=3 if H['ruin'] else 1, fine=1.15)
    if holes: b.add([panel(put((x, y, 33.6 if not H['ruin'] else ROOF + .15)), [(21.2 * math.cos(t), 21.2 * math.sin(t)) for t in np.arange(20) * np.pi / 10])], dark_, fine=.5)          # dark inside
    battered(b, (x, y, 0), [(33.3, 22.6), (33.3, 24.3), (34.9, 24.85), (35.35, 24.35), (35.65, 20.5)], ours(b), H['ring'], 30 if few else 36, w=0 if b.hurt else .16, fine=1.1)
    first = len(b.pieces); shell(b, MID, [(20.9, 33.2), *CURVE], gold(b), dark_, holes, .6, broken=GOLD * .5, cols=28 if few else 32 if H['ruin'] else 36, rows=9 if few else 10 if H['ruin'] else 12 if b.hurt else 11, fine=1.1); polished(b, first, 1)
    if holes: cage(b, MID, CURVE, H['cage'], .32); flaps(b, MID, CURVE, holes, H['flaps'], GOLD * .6)
    b.on('body', lean=H['spire']); thorn(b, put((x, y, TOP - .1), UP), bent=((0, 5.4), (.5, 6.9), (2., 7.6), (6.2, 5.4), (11.4, 2.)) if H['bent'] else (), cols=7 if b.hurt else 9); b.on('body')

CURVE = np.array([(20.9, 34.9), (20.8, 36.5), (20.3, 38.4), (19.2, 40.6), (17.5, 43.), (15.1, 45.4), (12., 47.6), (8.6, 49.4), (5.4, 50.6), (2.6, 51.2), (0, 51.4)]); CURVE = np.stack([np.interp(np.linspace(0, 10, 61), np.arange(11), np.convolve(np.pad(q, 1, 'edge'), (.2, .6, .2), 'valid')) for q in CURVE.T], -1)          # its outline, rounder below than above

def tower(b, H, name):
    plan = TOWERS[name]; hurt = H['tower'].get(name, []); (x0, y0), (x1, y1) = plan[0], plan[2]; inner = 2 if y0 < 0 else 0; slit = lambda side, at: lattice(side, at, 1.9, 9.6, 15.2, frame=.45)
    holes = [slit(s, at) for s in range(4) for at in (6.4, 14.6) if s != inner or name in 'cd'] + ([opening(inner, 10.6, 9, .5, 13.2, arch=4.5, deep=1.6, frame=.6, fill=lambda c, u, v: (c.lay(c.all, DARK * .6), setattr(c, 'glow', c.glow + LAMP * .5 * np.exp(-(v / 12) ** 2)[:, None])))] if name in 'ab' else [])
    clay_walls(b, plan, (-1.5, 19.6), 1.8, holes, hurt, lean=.5, w=.9, low=16.5 if not hurt else None, fine=.9, paint=sunned(mud(WARM[b.state], coarse=.5 if b.hurt else 1., top=20, amount=.1, bare=.1, flakes=.2, seed=5 + ord(name) % 7, gain=1.5), 18.4, seed=41 + ord(name) % 7), trim=shining(mud(bare=0)), seed=ord(name))
    H['fort'] and planked(b, plan, (-1.5, 19.6), holes, .5, hurt, 'abcd'.index(name) * 2 + 1)
    parapet(b, shrink(plan, .35), (18.6, 21.6), hurt, thick=1.5, lean=.1, top=.4, paint=sunned(mud(WARM[b.state], coarse=.5 if b.hurt else 1., bare=0), much=.7), low=17.4, seed=ord(name) + 2, gap=20 if b.hurt else 7); top = put((0, 0, 17.4)); field = bitten(shrink(plan, 1.7), [(x, y, r * .95) for x, y, r, z in hurt if z < 15], 3); b.add([panel(top, field)] + ([rim(top, field, 1)] if hurt else []), level(SLATE, shrink(plan, 1.7), ord(name)))
    for i, (x, y) in enumerate(shrink(plan, 1.15)):
        if f'{name}{i}' not in H['posts']: b.stack(box(x - 1.15, x + 1.15, y - 1.15, y + 1.15), [(17, 0), (25.5, .14), (26.1, .36)], sunned(mud(WARM[b.state], coarse=.5 if b.hurt else 1., bare=.0), much=.7), w=0)

CLOTH_C, CLOTH_A = lambda y, z, low=25.79: {'PLANE24': (-38.39, -55.03, low), 'MESH26': (-38.39, y, z)}, lambda y, z, low=25.79: {'PLANE23': (45.02, 38.51, low), 'MESH22': (45.02, y, z)}          # where they lie by day and by night is up to .45 apart, and .5 is allowed
BONES = {'whole': {'a': CLOTH_A(51.3, 26.03), 'c': CLOTH_C(-42.17, 25.65), 'b': {'FLOWTARP01': (45.355, -55.025, 25.789), 'FLOWTARP04': (45.355, -42.321, 25.665)}}, 'damaged': {'a': CLOTH_A(51., 24.52, 22.99), 'c': CLOTH_C(-42.72, 25.78), 'b': {'PLANE22': (45.35, -55.03, 22.44), 'MESH20': (45.35, -42.8, 22.99)}}, 'ruin': {'a': CLOTH_A(50.9, 24.52, 22.99), 'c': CLOTH_C(-42.75, 24.07, 24.88)}}
PATCHES = {'a': [(49.8, 42.3, 2.7, 1.9, 8, rgb(156, 112, 66)), (41.2, 52.2, 1.7, 2.1, -14, rgb(112, 58, 30))], 'b': [(40.6, -42.6, 2.2, 2.9, 12, rgb(122, 64, 32)), (51., -51.8, 2.3, 1.5, -6, rgb(170, 124, 72))], 'c': [(-34.4, -50.2, 2.9, 1.8, -9, rgb(150, 104, 60))]}
FLAGS = ('04 05 06', [(55.48, 56.26, 35.69), (59.99, 56.39, 34.41), (63.86, 57.24, 33.75), (67.2, 58., 33.6)]), ('10 12 11', [(-47.85, -55.49, 35.69), (-43.34, -55.35, 34.41), (-39.54, -56.47, 33.75), (-36.1, -57.2, 33.6)]), ('15 13 14', [(55.19, -55.51, 35.69), (59.71, -55.37, 34.41), (63.58, -56.2, 33.75), (67., -56.7, 33.6)])
def cloths(b, H):
    """Orange cloth over three towers. They wave with the game's first and last bone, which lie in the same place by day, by night and in snow; only the one in front on the right has other bones by day, and hangs still by night and in snow while it is whole."""
    for name, z, k in H['cloth']: (x0, y0), (x1, y1) = TOWERS[name][0], TOWERS[name][2]; shade(b, (x0 + 1.9, x1 - 1.9), (y0 + 1.6, y1 - 1.6), z, BONES[b.state].get(name), weathered((x0 + 1.9, x1 - 1.9), (y0 + 1.6, y1 - 1.6), seed=ord(name) % 9, patches=PATCHES[name]), **({'cols': 6, 'rows': 6} if b.hurt else {}), **{'seed': ord(name) % 9, **k})
    for bones, at in FLAGS:
        x, y, _ = at[0]; b.mast((x - .1, y, 25.5), 15., .3, TIMBER * 1.2); b.flag(dict(zip([f'HOUSECOLOR{q}' for q in bones.split()] + [None], at)), 9., ours(b), 7 if b.hurt else 9)
    A, E = (-30.1, 7., 15.7), (-30.1, -7., 15.7); cloth = lambda long, k=.5: faded(threadbare(A, (0, -1), (-1, 0), 14., long, 5, ((4.2, .3, 1.7, 1.3, 9, rgb(150, 112, 82)), (10.6, .62, 1.3, 1.5, -12, rgb(196, 160, 120)))), k)
    if not b.hurt: old_awning(b, A, E, (-14.4, 0), .8, cloth(14.4), belly=3.9, sag=1.9, cols=14, rows=7, hem=.9)
    else:          # torn off its poles: it hangs down the wall and lies on the boards, with a hole burnt in it
        u, w = np.meshgrid(np.linspace(0, 1, 11), np.linspace(0, 1, 8), indexing='ij'); drop = np.interp(w, (0, .3, .62, 1), (0, 6.5, 13.6, 14.4)) * (1 + .1 * np.sin(u * 7)) ; rag(b, np.stack([-30.3 - np.interp(w, (0, .3, .62, 1), (0, 2.6, 5.6, 11.)) - .5 * np.sin(u * 9 + w * 4) * w, 7 - 14 * u + 1.2 * np.sin(w * 5), np.maximum(15.5 - 2.4 * u * (1 - w) - drop, .35 + .3 * np.sin(u * 11 + w * 9) ** 2)], -1), cloth(13., .35), [(-34.5, 2.5, 6.5, 2.6)], 5); b.rods([((-45, 5.4, .5), (-34, 1.6, 1.1)), ((-43.6, -7, .4), (-36.5, 3.4, 1.6))], .33, TIMBER * .8, 6)
def faded(coat, much):
    """Cloth that has lost its colour"""
    def paint(c): coat(c); c.col = mix(c.col, rgb(232, 208, 172) * (.55 + .9 * c.col.mean(1))[:, None], much)
    return paint

def aerial(b, H):
    """On the fourth tower: a green box of a radio, and a mast with an old dish, which turns with the game's."""
    b.box((-42.9, -35.8), (42.2, 51.6), (17.2, 22.2), lambda c: (metal(GREEN, rust=.25)(c), c.lay(.55 * (np.abs(c.LN[:, 0]) > .5) * band(-1.5, 1.2, c.c, .1) * band(-3.5, 1, c.b, .1) * ridges(c.c, .9), DARK)), w=.25); x, y = -40.6, 46.8; steel = metal(ZINC, rust=.35)
    if b.hurt: b.on('body', lean=H['mast'])          # both lean, or the one left upright holds nothing
    b.rods([((-38.3, 50.1, 22), (-38.3, 50.1, 42.5 - 6 * b.hurt))], .25, ZINC, 5); b.hurt or b.on('OBJECT02')
    b.round([(0, 1.), (.6, .9), (.9, .5), (19, .42), (35.6, .1)], put((x, y, 22.2), UP), steel, 5 if b.hurt else 7, w=0, fine=.9)
    b.rods([((x - 4.4, y, 40.4), (x + 4.4, y, 40.4)), ((x, y - 4.4, 40.4), (x, y + 4.4, 40.4)), ((x - 2.8, y, 46), (x + 2.8, y, 46))], .3, steel, 4)
    if H['dish'] is not None: b.on(b.part, lean=b.lean @ H['dish']); b.dish((x + 1.6, y, 33.4), 3.7, 0, 24, .28, lambda c: (metal(rgb(214, 206, 184), rust=.5)(c), joints(c, (3.7 / 2, np.hypot(c.b, c.c), .9), dark=.16, wide=.14)), metal(rgb(150, 140, 118), rust=.5), 9 if b.hurt else 14); b.rod((x, y, 33), (x + 1.8, y, 33.3), .45, IRON, 6)
    b.on('body')

def things(b, H):
    """What people live with: the hearth, carpets, crates, a rack with rifles, jars, a tank for water, the chimney, a string of lamps across the court."""
    hx, hy = 6.7, 42.8; g = np.random.default_rng(4)
    def ember(c): c.lay(c.all, SOOT * 1.3); e = step(.5, .66, cloud(c.P, .9, 3, 2)) * step(3, 1.2, np.hypot(c.x - hx, c.y - hy)); c.lay(e, rgb(214, 92, 34)); c.glow = c.glow + rgb(255, 140, 50) * (e + .35)[:, None]; c.lies -= 1
    b.heap((hx, hy, 0), 3.4, .7, ember, 3, 12); stones = lathe([(-.4, .9), (.35, 1.), (.85, .55), (.9, 0)], 5, 0); b.share(stones, clay(rgb(150, 138, 118), 4), [put((hx + 4. * math.cos(a), hy + 4. * math.sin(a), .2), turned(('x', g.uniform(-20, 20)), ('z', g.uniform(0, 360))) @ UP) for a in np.arange(9) * 2 * np.pi / 9], fine=.9)
    b.rods([((hx - 2.2, hy - 1, .5), (hx + 1.6, hy + 1.4, 1.2)), ((hx - 1, hy + 2, .5), (hx + 1.2, hy - 1.9, 1.1))], .4, BURNT * .35, 5)
    if not H['ruin']: rug(b, (9.5, -35, .15), 15, 6.4, 3); rug(b, (10.3, 33.2, .15), 10, 5.2, -4, rgb(166, 84, 40), CREAM, rgb(70, 72, 62))
    for at, size, *tilt in H['crates']: strapped(b, at[:3], size, at[3], *tilt, burnt=.8 * H['ruin'], w=0 if b.hurt else .2)
    if not (H['fort'] and H['ruin']): rack(b, (-24.4, 45.3, GROUND), 8)
    if not b.hurt: jar(b, (26.6, -11.3, GROUND), 3.6); jar(b, (28, -9.9, GROUND), 2.8, rgb(150, 100, 70)); jar(b, (26.4, 11.4, GROUND), 3.3)
    # On the roof: a chimney where the game's smoke rises, a tank for water, a ladder to the dome, a hatch
    b.on('body', lean=H['chimney']); b.chimney((18.3, -21.3, ROOF - .5), 5.2, 1.35, 1.2, mud(WALL * .95, bare=.6), 6 if b.hurt else 9, .3); b.on('body')
    b.on('body', lean=H['tank']); b.tank((18, 21, ROOF + .9), (18, 21, ROOF + 5.3), 2.5, metal(FADED * (.74 if b.hurt else 1.05), rust=.45 + .4 * b.hurt), 9 if b.hurt else 14); b.on('body')
    if not b.hurt: b.box((15.6, 20.4), (18.6, 23.4), (ROOF - .2, ROOF + 1), planks(TIMBER, 1.2), w=.15)
    b.box((-28, -23), (19.5, 25), (ROOF - .3, 30.4), mud(WALL * .97, bare=0), w=.4, top=.2); boxes(b, [(-25.5, -21.6, ROOF, 20)], (4.4, 3.6, 3), GREEN)
    if not b.hurt:
        def string(path, n, sag): p = [V(*path[0]) * (1 - t) + V(*path[1]) * t - up_ * sag * 4 * t * (1 - t) for t in np.linspace(0, 1, n * 2 + 1)]; b.tube(p, .12, IRON * .8, 3); return p[1::2]
        bulbs = string(((34.6, 38.2, 25.7), (-28, 56, 25.9)), 9, 3.2) + string(((-29.5, -26.3, 28.8), (-28.6, -37, 25.7)), 3, 1.); b.share(lathe([(-.7, 0), (-.15, .6), (.6, 0)], 5, 0), lambda c: (c.lay(c.all, rgb(58, 46, 36), .4), setattr(c, 'glow', c.glow + LIGHT_), setattr(c, 'bare', c.all), np.subtract(c.lies, 1, out=c.lies)), [put(p - up_ * .3, UP) @ put((0, 0, 0), np.eye(3) * .8) for p in bulbs], fine=.9)          # dull glass by day, as the original shows nothing there then
    lamp(b, (25.4, 0, 21.6), (23.3, 0, 22.8), 1.3)
def strapped(b, at, size, turn, tilt=(0, 0), burnt=0., w=.2):
    """A large crate of the army's: pale green boards in a frame, crossed on each side"""
    def paint(c):
        planks(rgb(122, 126, 88), 1.4)(c); half = V(*size) / 2; n = np.abs(c.LN).argmax(1); q = np.abs(np.c_[c.a, c.b, c.c]) / half; e = (1 - q) * half; u = np.where(n == 0, q[:, 1], q[:, 0]); v = np.where(n == 2, q[:, 1], q[:, 2]); near = np.min(np.where(np.eye(3, dtype=bool)[n], 9., e), 1); frame = np.maximum(step(.95, .8, near), step(.13, .09, np.abs(u - v))); c.col = c.col * (1 - .25 * np.exp(-((near - .95) / .15) ** 2))[:, None]; c.lay(frame, rgb(150, 148, 106), .9); burnt and c.lay(burnt * step(.40, .56, cloud(c.P, .2, 4, 3)), ASH)
    b.box((-size[0] / 2, size[0] / 2), (-size[1] / 2, size[1] / 2), (0, size[2]), paint, at=[put(at, turned(('x', tilt[0]), ('y', tilt[1]), ('z', turn)))], w=w, fine=1.1)
def rack(b, at, long):
    """Rifles that lean on a beam"""
    x, y, z = at; b.rods([((x + d, y + s * long / 2, z), (x, y + s * long / 2, z + 6.6)) for s in (-1, 1) for d in (-1.7, 1.7)] + [((x, y - long / 2 - .6, z + 6), (x, y + long / 2 + .6, z + 6))], .35, TIMBER, 5)
    for i in range(6): p = y - long * .4 + long * .16 * i; b.bar((x + 2.1, p, z + .2), (x + .3, p, z + 6.9), [(-.16, -.3), (.16, -.3), (.16, .3), (-.16, .3)], lambda c: (c.lay(c.all, IRON * .7), c.lay(step(2.6, 2.2, c.a), TIMBER * .9)), w=0, fine=.7)

def fallen(b, H):
    """What lies where something has come down"""
    few = (4 if H['ruin'] else 2) if H['fort'] else 2 if H['ruin'] else 1; small = H['fort'] and H['ruin']; burnt = .74 if H['ruin'] else .45
    for x, y, r, high, n in H['rubble'][:7 if small else None]: rubble(b, (x, y, 0), r, high, n // few, seed=int(abs(x * 7 + y)), burnt=burnt)
    for x, y, r, high, n in H['above'][:1 if small else None]: rubble(b, (x, y, ROOF - .3), r, high, n // few, seed=int(abs(x * 5 + y)), colour=WALL * .7, burnt=.8)
    for x, y, r, n, size in H['litter']: litter(b, (x, y, GROUND), r, n // few, size, seed=int(abs(x * 3 + y)))
    scraps(b, H['scraps'][::few], burnt=burnt)
    if H['rafters']: b.rods(H['rafters'], .62, lambda c: (planks(TIMBER * .95, .6)(c), c.lay(.8 * step(.46, .62, cloud(c.P, .16, 5, 2)), BURNT * .22)), 5)
    for a, e, turn in H['band']:          # a piece of the ring that has fallen
        M = put(a, turned(('x', turn), ('z', e))); b.add(solid([np.c_[np.full(4, x), np.array([(-1.6 + .03 * x * x, 0), (1.7 + .03 * x * x, 0), (1.7 + .03 * x * x, 1.5), (-1.6 + .03 * x * x, 1.7)])] for x in (-6, -3, 0, 3, 5.4)], .15), ours(b), M)
CLOTH = SACKS * (1.32, 1.28, 1.22)
BREAST = ((67.4, 16.4), (60.7, 45.4)), ((60.6, -46.2), (67.3, -17.2))          # two breastworks that stand out before the gate like arms, as high as the original's
def fortify(b, H):
    """Walls of small flat sandbags round the foot of all, on the house and before the gate, barbed wire on all of them, on the yard's walls and on the towers, crossed beams against tanks in the court."""
    line = [(59.8, 16.4), (59.8, 59.9), (-52.6, 59.9), (-52.6, -59.5), (59.8, -59.5), (59.8, -16.4)]; gone = H['wall']; hurt = H['house']; first = len(b.pieces)
    sacks(b, line, 5, 0, .78, colour=CLOTH, thick=3.5, top=2.2, inner=False, cut=H['open'], rake=.55)
    for a, e in (((34.5, 55.), (-27.8, 55.)), ((-48., 36.9), (-48., -36.3)), ((-27.8, -54.5), (34.5, -54.5)), ((54.8, -36.3), (54.8, -18.4)), ((54.8, 18.4), (54.8, 36.9))): wired(b, a, e, 9.4, gone)
    ring = shrink(HOUSE, .55); sacks(b, ring, 7, 28.9, .77, colour=CLOTH, closed=True, thick=2.7, top=1.2, cut=[(x, y, r + 1) for x, y, r, z in hurt])
    for a, e in zip(ring, np.roll(ring, -1, 0)): d = unit(e - a) * 1.2; wired(b, a + d + V(-d[1], d[0]), e - d + V(-d[1], d[0]), 34.1, hurt)
    for name, sides in (('a', (1, 2)), ('b', (0, 1)), ('c', (3, 0)), ('d', (2, 3))):
        q = shrink(TOWERS[name], 1.1); cut = [(x, y, r) for x, y, r, z in H['tower'].get(name, [])]
        for i in sides: a, e = q[i], q[(i + 1) % 4]; d = unit(e - a) * 1.6; wired(b, a + d, e - d, 21.3, cut)
    for a, e in BREAST: sacks(b, [a, e], 6, 0, .85, colour=CLOTH, thick=3.3, top=1.2, rake=1.1); d = V(*e) - V(*a); q = V(*a) + V(-d[1], d[0]) / np.linalg.norm(d) * 1.6; wired(b, q + d * .12, q + d * .88, 4.9)
    for p in b.pieces[first:]: p.paint = (lambda coat: lambda c: (coat(c), np.multiply(c.col, .68 if b.hurt else 1, out=c.col), np.subtract(c.lies, .25, out=c.lies)))(p.paint)          # its top row is of the same cloth as the others: little sand stays on it
    slipped(b, [q for q in SLIPPED[::3 if H['ruin'] else 2 if b.hurt else 1] if not any(np.hypot(q[0] - x, q[1] - y) < r + 2 for x, y, r, *_ in [*hurt, *H['open']])], CLOTH)
    for x, y, r in H['open']: litter(b, (x - 1.6 * np.sign(x) * (abs(x) > 50), y - 1.6 * np.sign(y) * (abs(y) > 50), 0), (r, 2.1) if abs(y) > 50 else (2.1, r), 8, (1.5, 2.2), (CLOTH * .8, CLOTH * .55), .8, int(abs(x + y)), 20, .6)          # bags that were thrown about
    for i, (x, y) in enumerate(((46.5, -19.5), (38.8, -18.5), (31, 22.5), (33.8, 32.4))[:2 if b.hurt else 3]): crossed(b, (x, y, GROUND - .3), (-38, 12, 128, -62)[i], 7.4, 6.4, ((('x', 24), ('z', 15)) if i == 1 else None), i + 1)
SLIPPED = [(61.6, 28.5, .5, 12, 0, 8), (60.9, 33.6, .5, 64, 6, 0), (70.6, 21.5, .4, 20, 0, 0), (62.6, -49.2, .4, -35, 0, 10), (22.6, 9.5, 34.5, 82, 0, 24), (22.9, -13., 34.5, 97, 0, 28), (20.9, -1.5, 34.6, 70, 4, 0), (9., 26.5, 34.5, 8, 0, -26), (-11.5, 26.3, 34.5, -9, 0, -24), (-20., 24.9, 34.6, 30, 0, 0), (35., 61.4, .5, -18, 0, 0), (12., 58.9, 4.1, 14, 0, -22), (-16., 58.6, 4.1, -8, 0, -18), (58.5, 50.5, 4.1, 76, 0, 22), (58.4, -38., 4.1, 99, 0, 24), (31., -58.3, 4.1, 6, 0, 22)]
def wired(b, a, e, z, gone=()):
    """Barbed wire on top of a wall, where it still stands; uneven, grey, dark where the sun does not reach"""
    a, e = V(*a[:2]), V(*e[:2]); long = np.linalg.norm(e - a); t = np.linspace(0, long, int(long) + 2); p = a + (e - a) * (t / long)[:, None]; on = ~np.any([np.linalg.norm(p - g[:2], axis=1) < g[2] for g in gone], 0) if len(gone) else np.ones(len(t), bool)
    for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
        if j - i > 4: wire_on(b, p[i], p[j - 1], z, z, 4.7, 2.7)

def casts(b, H):
    """Simple bodies, a little inside what one sees, that throw the shadow"""
    c = lambda plan, z: b.casts(plan, z); x, y = MID; ring = lambda r, n=14: [(x + r * math.cos(a), y + r * math.sin(a)) for a in np.arange(n) * 2 * np.pi / n]; cut = lambda plan, bites: bitten(plan, [(u, v, r * .95) for u, v, r, *_ in bites], 2) if bites else plan
    hurt = H['house']; c(cut(shrink(HOUSE, .9), hurt), (-1, 28.4)); low = min([z for *_, z in hurt], default=28); c(shrink(HOUSE, 1.1), (-1, low - 1)) if hurt else None
    def half(z0, z1, r0, r1):
        o = [(x + math.cos(a), y + math.sin(a)) for a in np.arange(12) * 2 * np.pi / 12]; b.cast.append(solid([[(x + (u - x) * r, y + (v - y) * r, z) for u, v in o] for z, r in ((z0, r0), (z1, r1))], 0))
    if not H['ruin']: half(28, 34, 22., 22.); half(34.2, 35.2, 23.6, 23.6); half(35.3, 41, 20.4, 18.2); half(41, 46.5, 18.2, 12.6); half(46.5, 50.8, 12.6, 3.)
    else:          # what still stands of the dome: an arc of it
        for z0, z1, r0, r1 in ((28, 34, 20.4, 20.4), (34, 41, 20., 18), (41, 47, 18, 12)):
            o = lambda r, z: [(x + r * math.cos(a), y + r * math.sin(a), z) for a in np.radians(np.linspace(105, 345, 9))]; i = lambda r, z: [(x + (r - 1.2) * math.cos(a), y + (r - 1.2) * math.sin(a), z) for a in np.radians(np.linspace(345, 105, 9))]; b.cast.append(solid([o(r0, z0) + i(r0, z0), o(r1, z1) + i(r1, z1)], 0))
    if H['spire'] is None: half(50.5, 54, 2.2, 1.2); half(54, 66.9, 1.2, .1)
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
    if not b.hurt:          # what is thin throws a thin shadow: the mast with its cross and its dish, the awning, and the flags
        X, Y = -40.6, 46.8; thin_rod(b, (X, Y, 20), (X, Y, 57.6), .5, .12); thin_rod(b, (-38.3, 50.1, 20), (-38.3, 50.1, 42.4), .3, .2); c(box(-42.4, -36.3, 42.7, 51.1), (17, 22)); [thin_rod(b, p, q, .3, .3) for p, q in (((X - 4.4, Y, 40.4), (X + 4.4, Y, 40.4)), ((X, Y - 4.4, 40.4), (X, Y + 4.4, 40.4)), ((X - 2.8, Y, 46), (X + 2.8, Y, 46)))]
        D, n = V(X + 1.6, Y, 33.4), V(math.cos(math.radians(24)), 0, math.sin(math.radians(24))); thin(b, [D + 2.9 * (V(0, 1., 0) * math.cos(t) + np.cross(n, V(0, 1., 0)) * math.sin(t)) for t in np.arange(9) * 2 * np.pi / 9], .2); b.cast.append(solid([[(-30.5, v, 15.4), (-43.8, v, 13.6), (-43.8, v, 13.4), (-30.5, v, 15.1)] for v in (-6.5, 6.5)], 0))
    for bones, at in FLAGS: thin_rod(b, (at[0][0] - .1, at[0][1], 24), (at[0][0] - .1, at[0][1], 40.2), .26, .18); ends = np.array(at); ends[-1] = ends[-2] + .8 * (ends[-1] - ends[-2]); ends[:, 1] *= .993; b.cast.append(solid([[(x, y - .06, z - 4.), (x, y + .06, z - 4.), (x, y + .06, z + 4.), (x, y - .06, z + 4.)] for x, y, z in ends], 0))
    if not b.hurt: c([(18 + 2.2 * math.cos(a), 21 + 2.2 * math.sin(a)) for a in np.arange(6) * np.pi / 3], (27, 31.8)); c([(18.3 + 1.2 * math.cos(a), -21.3 + 1.2 * math.sin(a)) for a in np.arange(5) * np.pi / 2.5], (27, 31.3))
    for (u, v, z, t), (l, w, h), *_ in H['crates'][:2]: c(box(u - l * .42, u + l * .42, v - w * .42, v + w * .42), (z - .4, z + h - .3))
    size = lambda body: np.linalg.norm(np.ptp(np.concatenate([q.at for q in body]), axis=0)); many = lambda: sum(len(q.tri) for body in b.cast for q in body)
    while many() > 990: b.cast.pop(min(range(len(b.cast)), key=lambda i: size(b.cast[i])))          # a thousand triangles at most: the smallest bodies throw none

CALM = dict(wall=[], pillars=[None, None], house=[], roof=[], dome=[], ring=[], spire=None, cage=[], flaps=[], tower={}, posts=(), cloth=[('a', 26.4, {}), ('b', 26.4, {}), ('c', 26.4, {})], mast=None, dish=np.eye(4), chimney=None, tank=None, rubble=[], above=[], rafters=[], band=[], ruin=False, bent=False, open=[], ash=[], litter=[], scraps=[],
            crates=[((29.2, -18.8, GROUND, 0), (8, 8, 6.6)), ((29.2, -18.8, 6.7, -17), (6.2, 6.2, 5.6)), ((22.4, -48.4, GROUND, -13), (8.4, 8, 6.2)), ((-8.6, -49.2, GROUND, 0), (9, 8.4, 6.2))])
lying = lambda turn, tilt: turned(('y', tilt), ('z', turn))
on_dome = lambda turn, z, r: (MID[0] + np.interp(z, CURVE[:, 1], CURVE[:, 0]) * math.cos(math.radians(turn)), MID[1] + np.interp(z, CURVE[:, 1], CURVE[:, 0]) * math.sin(math.radians(turn)), z, r)          # a hole in the dome: towards which side, how high, how large
# Hit in five places: the corner of the house in front with the roof behind it, the dome beside its crown, so that the spire still stands and only its point hangs, the tower with the aerial, the one in front on the right, and the walls. A pillar of the gate is down.
HURT = dict(CALM, wall=[(6, 55.8, 6.5, 2.4), (55.7, -27, 5, 2.6), (8, -55.3, 6, 2.2), (-48.8, 12, 6, 2.4)], pillars=[lying(-12, 88), None], house=[(23.7, 27.5, 9.5, 15.5)], roof=[ragged(11.5, 21.5, (4, 3.4), 4)],
            dome=[on_dome(26, 44.6, 5.2), on_dome(44, 42.2, 4.4), on_dome(11, 41., 3.6), on_dome(35, 38.6, 3.4)], spire=put((.5, .2, -1.9)) @ spin((-3.5, 0, 50.8), ('x', -7), ('y', 9)), bent=True, cage=[(14, 36.6, 44.), (26, 36.6, 41.6), (26, 47.6, 46.), (39, 36.6, 45.4)], flaps=[(48, 42.4, 8, 3.4, 1.7), (8, 41., 176, 3., 1.5), (33, 38.4, -74, 2.8, 1.3), (22, 45.4, 104, 3.4, 2.2)], tower={'d': [(-27.8, 57.1, 8, 11.5)], 'b': [(44.5, -36.3, 6, 14.5)], 'a': [(55.8, 36.9, 5.5, 14.5)]}, posts=('d2', 'a1'),
            cloth=[('a', 24.2, dict(low=[(53.9, 38.5, 9, 4.5)])), ('b', 23.6, dict(holes=[(48, -43, 23, 3.4)])), ('c', 26.2, {})], mast=spin((-40.6, 46.8, 22.2), ('x', 14), ('y', -9)), dish=put((.4, 0, -1.2)) @ spin((-39, 46.8, 33.4), ('y', 38)), tank=put((20, 8.5, -25.2)) @ spin((18, 21, ROOF + 2), ('x', 84), ('z', 118)),
            crates=[((29.2, -18.8, GROUND, 0), (8, 8, 6.6)), ((34.5, -25.5, GROUND, 31), (6.2, 6.2, 5.6)), ((22.4, -48.4, GROUND, -28), (8.4, 8, 6.2))], above=[(9, 20, (6, 4), 1.2, 10)], rafters=[((6.5, 16, 26.5), (15, 24, 25.6)), ((9, 26, 26.5), (17, 18, 23)), ((25.2, 17, 20.5), (16.5, 34.5, 2.6))],
            rubble=[(26.5, 30.5, (8, 6.5), 4, 26), (6, 54, (6, 3.5), 1.9, 12), (-24.5, 52, (4.6, 5), 2.5, 14), (45, -32.5, (6, 4), 2.2, 13), (57, -27, (3, 4.4), 1.3, 9), (8, -54.4, (5, 1.6), 1.2, 7), (-47.2, 12, (1.3, 5), 1.2, 7), (53, 33.6, (3, 3), 1.3, 8)],
            litter=[(31, 34, (12, 9), 16, (.8, 2)), (42, -26, (11, 9), 12, (.8, 2.1))], scraps=[(38.5, 27, GROUND, 25, 5.5, 3.6), (36, -37, GROUND, -20, 5, 3.4), (45, -9, GROUND, 60, 4.4, 3)], ash=[(30, 33, 12, 11), (44, -28, 12, 10), (24, -4, 7, 10), (6, 49, 8, 6), (-26, 50, 8, 7)])
# The dome has burst open to the front and a third of it is gone with its ring, the house behind it has lost its corner, the tower in front on the right and the one with the aerial are broken down to half, both pillars lie.
RUIN = dict(HURT, ruin=True, bent=False, wall=[(8, 55.8, 11, 1.6), (55.7, -27, 8, 1.8), (55.7, 31, 5, 2.6), (8, -55.3, 9, 1.8), (-48.8, 12, 8, 2), (-17, 55.8, 4.5, 4), (-48.8, -20, 6, 2.4)], pillars=[lying(-14, 88), lying(-24, 88)], house=[(23.7, 27.5, 16, 9), (23.7, -27, 7, 16), (-30, -6, 7, 17)], roof=[ragged(7.5, 14, (8, 7), 4)],
            dome=[(8., 11.5, 41., 14.5), on_dome(194, 41.5, 4.4), on_dome(207, 44.3, 3.7), on_dome(217, 40., 4.), on_dome(229, 43., 2.8), on_dome(183, 38, 2.8)], ring=[(11.5, 15, 34.5, 9.)], cage=[(20, 36.5, 46.), (36, 36.5, 41.), (52, 36.5, 47.), (70, 36.5, 44.)], flaps=[(95, 41, 10, 4.2, 2.2), (2, 40, 170, 4., 2.)],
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
# Where it burnt, and how far the soot goes: first the breaks, then the doors and windows, out of which fire has licked up the walls, also behind
LICKED = [(23.9, 0, 15, 8), (10.3, 27.7, 11.5, 7), (-3.2, 27.7, 12, 8), (-16.7, 27.7, 11, 6), (23.9, -17.4, 17.5, 6), (-30.2, 17.5, 17, 8), (-30.2, -17.5, 17, 7), (-20.5, -27.2, 17, 6), (10, -27.2, 17, 8), (-49.3, -46, 14, 7), (-38, -56.6, 14, 7), (-49.3, 46, 14, 7), (41, 57.3, 14, 6), (45, -56.6, 13, 7), (-10, -55.5, 3, 9), (-48.9, -18, 3, 9), (-8, 55.9, 3, 8), (22, 55.9, 3, 7)]
BURNS = {'whole': [], 'damaged': [(22, 25, 21, 17), (10, 20, 27, 12), (2, 7, 47, 8), (4, 27.5, 18, 9), (24, 12, 19, 8), (-28, 55, 15, 14), (-40, 50, 20, 10), (47, -37, 17, 13), (25, -4, .5, 15), (6, 52, 3, 13), (54, -18, 1, 12), (53, 37, 17, 11), (55, 50, 14, 7), (46, -44, 22, 7), (25.8, -39.5, 1, 13), (-46, -54, 26, 6), (-48, 12, 3, 11), (8, -55, 3, 10), (-10, 33, .5, 9), *LICKED],
         'ruin': [(20, 24, 18, 22), (4, 8, 38, 17), (4, 8, 27, 20), (-12, 27.5, 17, 12), (24, 2, 20, 12), (-14, -13, 42, 9), (-28, 54, 11, 18), (-40, 47, 19, 13), (50, -37, 11, 18), (40, -44, 18, 13), (27, -4, .5, 18), (6, 50, 2, 17), (53, -20, 1, 14), (52, 38, 14, 13), (44, 56, 13, 11), (25.8, -39.5, 1, 15), (-35, -42, 22, 11), (-29, -36, 14, 9), (-48, 12, 3, 12), (8, -55, 3, 12), (24, -22, 20, 11), (42, 14, .5, 11), (-29, -20, 20, 10), (-20, 40, .5, 11), *((x, y, z, r * 1.35) for x, y, z, r in LICKED)]}
toolbox.finish = lambda b, grey=False: finish(b, grey, 768)          # the dome is large: its picture has more points than the palace's
def make(state='whole'):
    fort, state = state.startswith('fort'), (state.replace('fort', '').strip('_') or 'whole'); b = Building(mud(), state, hidden=HIDDEN[state] + FORT * fort, pages=2)
    H = dict({'whole': CALM, 'damaged': HURT, 'ruin': RUIN}[state], fort=fort)
    if fort and H['ruin']: H['wall'] = H['wall'][:5]          # so it has the most triangles of all, and two of the gaps in its yard walls are left out
    b.soot = BURNS[state]; b.look |= dict(side=.97, deep=.55, dusty=.22) | {'whole': dict(bright=.83), 'damaged': dict(bright=.96, dusty=.28), 'ruin': dict(bright=1.08, dusty=.34)}[state]
    if fort and b.hurt: b.look['bright'] *= 1.06
    lighter_pictures((56 if b.hurt else 68) if fort else 62 if b.hurt else 80)
    if fort and b.hurt: smaller_pictures(800 if H['ruin'] else 896)
    b.wiring = dict(thick=.165, colour=rgb(192, 190, 183))
    for part in (court, house, dome): part(b, H)
    for name in 'abcd': tower(b, H, name)
    for part in (cloths, aerial, things, fallen) + (fortify,) * fort: part(b, H)
    if b.hurt: sooty(b, *{'damaged': (.80, .74), 'ruin': (.92, .92)}[state])
    casts(b, H)
    return b
