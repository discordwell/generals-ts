# The GLA's black market, which brings money: an L of a paved yard, in its middle a tall tower of clay on four pointed arches, with a grey and white belt below its strip of the army's colour and a golden dome; striped awnings on three sides of it; a hall with four corner posts under an orange sail; a shed with a ribbed roof, a chimney that smokes, a dish and a porch of two arches; a tent of skins; a covered walk between hall and tent. Fruit, television sets, dishes, carpets, sacks; lamps on cables over the yard.
# States: whole, damaged, ruin; fort, fort_damaged, fort_ruin, the same fortified; whole_night and fort_night, since the game hangs the awnings of the tower 1.23 higher by night, and one file cannot wave them in both.
from buildings.blackmarket_parts import *
from buildings.supply_gla_parts import sacks, heap_of_sacks, goods

def models(kind, end, skies): return [f'ubbl{kind}{f"_{end}{n}" if end else f"_{n}" if n else ""}' for n in skies]
DAY, DARK_, ALL = ('', 's'), ('n', 'ns'), ('', 's', 'n', 'ns')
REPLACES = {(f'{fort}_{state}' if fort and state != 'whole' else fort or state) + more: models('kmkteg' if fort else 'ackmkt', end, skies) for fort in ('', 'fort') for state, end, more, skies in (('whole', '', '', DAY), ('whole', '', '_night', DARK_), ('damaged', 'd', '', ALL), ('ruin', 'e', '', ALL))}
# What is no solid part of the game's and goes all the same: pictures of rubble and of fruit on the ground; of the fortified ones wire, planks, crossed beams and bags. The game's cones and pools of light stay by night.
# When it is broken even its walls are none in some of the game's models, nor are its cloths.
BROKEN_ = ['LINE05', 'UBBLACKMKT_D', 'OBJECT39', *(f'BANNERB{i:02d}' for i in range(7, 13))]
HIDDEN = {'whole': [], 'damaged': BROKEN_ + [f'PLANE{i:02d}' for i in (2, *range(23, 39), 40)], 'ruin': BROKEN_ + [f'PLANE{i:02d}' for i in (2, *range(23, 33), *range(34, 39), *range(40, 47))], 'fort': ['BLOCKEDWINDOW01', 'BARBWIRE01', 'BARICADEX01', 'SANDBAGS01']}
LOW = 1.                                                                 # the paving
TOWER, HALL, TENT, SHED = box(-3.6, 12.3, -6.5, 9.5), box(-29, -15.3, -33, -14.8), box(-31.7, -14.9, 13.1, 33.5), box(13.7, 33.4, 11.4, 30.9)
MID, POSTS = (4., .85), [(-28.95, -32.6), (-15.35, -32.6), (-15.35, -15.1), (-28.95, -15.1)]
RIBS = (rgb(114, 115, 108), rgb(98, 100, 96), rgb(120, 117, 104), rgb(92, 95, 94))                     # the sheets on shed and walk
slope = np.eye(4); slope[2, 1], slope[2, 3] = -.106, .106 * 31           # the shed's roof falls away to the left: it is built level and then sheared so
six = lambda r: [(MID[0] + r * math.cos(t), MID[1] + r * math.sin(t)) for t in np.arange(6) * np.pi / 3]
CLAY_ = WALL * (1., 1., .93)
clay_ = lambda seed=4, top=None, **k: mud(CLAY_, **{**dict(top=top, bare=.15, seed=seed), **k})
old_ = lambda seed, tops=(), sills=(), own=False, foot=3.6, **k: aged(clay_(seed, **k), tops, sills, seed, foot, own=own)          # the same, with all that weather does to a wall
leans = lambda b, M: b.on('body', lean=M)

YARD = [(-34, -34.7), (12.2, -34.7), (12.2, -7), (33.7, -7), (33.7, 31), (12.2, 31), (12.2, 22.3), (-4, 22.3), (-4, 34.6), (-34, 34.6)]
CHIPS = [(0, .07, 2.6, .8), (0, .46, 3.4, 1.1), (0, .78, 2.0, .7), (0, .955, 2.6, 1.), (1, .14, 1.9, .7), (1, .48, 2.8, .9), (2, .42, 2.0, .8), (2, .82, 3.0, 1.1), (3, .06, 2.4, 1.), (3, .62, 2.6, .8), (9, .5, 3., .9)]
SPILLS = [(-9, -17.6, 3.4, 2.), (8.6, -26.6, 4.2, 2.4), (-1.5, -27.6, 2.6, 1.7), (22, -2.6, 3.6, 2.2), (28, -4.6, 2.2, 1.4), (-4.6, -11.5, 3., 2.6), (15.4, 3.4, 2.4, 3.2), (-12.6, -31.6, 3., 1.5), (30.6, 2.6, 1.9, 2.6), (5.2, 17.5, 3.6, 2.2), (-12.5, 19, 2.2, 3.4), (10.3, -32.3, 1.8, 1.3), (-28.6, -2, 2.4, 3.8)]          # what has been spilt round the stalls for years: x, y, how wide, how deep
def yard(b, H):
    """Worn stones in trodden earth, darker where feet go and where things were spilt, its edge broken and here and there under sand: seen from above calm, brown on brown"""
    plan = chipped(YARD, CHIPS)
    def paint(c):
        up = c.N[:, 2] > .5; near = np.full(len(c.x), 99.)
        for p, q in zip(flatly(YARD), np.roll(flatly(YARD), -1, 0)): d = q - p; t = np.clip(((c.x - p[0]) * d[0] + (c.y - p[1]) * d[1]) / (d @ d), 0, 1); near = np.minimum(near, np.hypot(c.x - p[0] - d[0] * t, c.y - p[1] - d[1] * t))
        wide, mid, fine = cloud(c.P, .085, 11, 3), cloud(c.P, .32, 12, 3), cloud(c.P, 1.3, 13, 2); c.lay(c.all, EARTH * (1.0, .94, .74), .95); c.col = c.col * (1 + .34 * (mid - .5) + .30 * (fine - .5))[:, None]; lane = step(7.5, 2.5, np.abs(c.x + 9.5 + 3 * (wide - .5))) * .42 + step(8, 3, np.hypot(c.x - 20, (c.y - 3) * .8)) * .4; joint, who = cells(c, 4.3, 3, .24); there = np.clip(.95 - .75 * lane, 0, 1) * step(.31, .43, wide + .30 * (mid - .5) + .12 * step(12, 2, near)) * (1 - step(.9, .2, near - 1.6 * np.maximum(mid - .42, 0) * 6 * (chances(5, who * 83) > .55)))
        stone = STONE * (.98, .92, .76) * (.78 + .40 * who)[:, None] * (1 + .44 * (fine - .5) + .3 * (mid - .5))[:, None] * (1 - .58 * joint)[:, None]; c.col = mix(c.col, stone, .86 * there); crack = cells(c, 2.1, 9, .10)[0] * (chances(8, who * 61) > .62) * there; c.col = c.col * (1 - .40 * crack)[:, None]
        for i, (x, y, rx, ry) in enumerate(SPILLS): k = step(1.1, .35, np.hypot((c.x - x) / rx, (c.y - y) / ry) + 1.5 * (mid - .5) + .5 * (fine - .5)); c.lay((.64 if i % 3 else .78) * k * up, rgb(64, 48, 34) if i % 2 else rgb(74, 50, 30)); c.lies -= .3 * k
        c.lay(.44 * step(.56, .68, cloud(c.P, .21, 17, 3)) * up, rgb(88, 66, 44)); c.lay(.55 * step(2.4, .1, near + 2.8 * (mid - .5)) * up, rgb(92, 70, 46)); c.col = c.col * (1 - .34 * up * step(.60, .68, cloud(c.P, 1.1, 29, 2)) * step(.62, .48, wide))[:, None]; c.lay(.5 * (1 - up) * step(.45, .6, mid), rgb(92, 72, 50))
        k = step(.50, .60, cloud(c.P, .14, 23, 3) + .10 * step(4, 0, near)); c.lies += .62 * k * up - .40; frosty(c, .30)
        if H['ash']: c.bare = np.maximum(c.bare, ashes(c, H['ash']) * .9)
        for x, y, r, k in ((-9, -24, 11, .75), (4, -12, 9, .7), (17, 1, 9, .6), (4, 14, 9, .5), (23.5, 9.5, 9, .6), (-13, 23, 8, .6), (4, 1, 8, .5))[:7 if not b.hurt else 2]: pool(c, x, y, 1, r, k * .35)
    b.slab(plan, LOW, 3, paint, fine=.8)
    def sand(c): c.lay(c.all, EARTH * (1.02, .94, .74), .95); blotch(c, 1.16, .78, .5, 6); c.col = c.col * (1 + .4 * (cloud(c.P, 1.4, 4, 2) - .5))[:, None]; c.bare = c.all * .8; c.lies += .45
    q = YARD; blown(b, [(q[i], q[i + 1]) for i in (0, 1, 2, 3)], LOW, sand, 5, .5)
    for i, t, w, _ in CHIPS:                                              # and what has broken off it lies below
        if i < 4 and w > 2.1: p, e = V(*q[i]), V(*q[i + 1]); d = unit(e - p); litter(b, (*(p + (e - p) * t + V(d[1], -d[0]) * .35), .05), (.9, .5), 2, (.7, 1.5), (STONE * (.9, .84, .70), EARTH * .8), seed=20 + int(40 * t))

SLITS = [(4.35, -6.5, 21.2, 1.5), (12.3, 1.45, 21.2, 1.5), (4.35, 9.5, 21.2, 1.5), (-3.6, 1.55, 21.2, 1.5)]
def belt(c):
    """The upper part of the tower: clay, then a field of grey and white plaster between two bands of glazed tiles"""
    old_(4, (28.9,), SLITS, True, 0, amount=.2)(c); z, up = c.L[:, 2], np.abs(c.LN[:, 2]) < .6; m = up * step(29.3, 29.4, z); held = c.col.copy(); c.lay(c.all, CHALK * 1.08, .9); g, n = cloud(c.L, 1.9, 5, 2), cloud(c.L, .22, 7, 3); c.col = c.col * (1 + .6 * (g - .5))[:, None]; c.lay(.75 * step(.50, .60, n + .18 * (g - .5)), rgb(150, 150, 150)); run = cloud(np.c_[c.t * 1.2, z * .05, c.t * 0], 1., 6, 2); c.lay(.6 * step(.47, .60, run) * step(37.6, 32.5, z + 5 * (n - .5)) + .5 * step(.50, .62, run) * step(31, 36.5, z), rgb(84, 82, 80)); c.col = mix(held, c.col, m)
    for a, e in ((29.7, 31.7), (37.3, 39.3)): on = up * band(a, e, z, .04); tilework(c, on, c.t, np.clip(z - a, 0, e - a), e - a, (GRAPHITE * .72, rgb(124, 142, 156)), .1, 5)
def rough_end(c, low):
    """Where the tower has broken through: bricks, and no plaster"""
    z = c.L[:, 2] - low; m = step(.3, -.3, z - .8 - 2.6 * step(.25, .75, cloud(c.L, .32, 9, 3))) * (np.abs(c.LN[:, 2]) < .6); c.col = mix(c.col, brickwork(c, c.t, c.L[:, 2]) * 1.2, m)
def black(c):
    """Inside what has burnt out: nothing to be seen but the dark, and here and there a stone"""
    c.lay(c.all, rgb(17, 14, 12) * (.7 + .8 * cloud(c.P, .8, 3, 2))[:, None]); c.lay(.5 * step(.68, .74, cloud(c.P, .9, 8, 2)), rgb(74, 58, 42)); c.lies -= 1; c.bare = c.all
def tower(b, H):
    """Four legs one walks between, the shaft above them, the belt with its shutters, the strip of colour round its flat top, and on it the drum with the dome. When it is hit all above the legs has come down between them: it leans, and the corner towards who plays is crushed."""
    less = .8 * b.hurt; LEGS = shrink(TOWER, less); arch_ = [opening(i, 7.95 - less, 8.7, .8, 13.9, arch=-4.2, deep=None, frame=.45) for i in range(4)]; slit = [jali(i, 7.95, 1.9, 21.4, 28.3, 1.9) for i in range(4)]; panes = [barred(i, 7.95, 3.6, 33., 37.) for i in range(4)]; (x0, y0), (x1, y1) = LEGS[0], LEGS[2]
    for path, mine in (((LEGS, arch_),) if not H['ruin'] else (([(x1, 5.75), (x1, y1), (x0, y1), (x0, y0), (.2, y0)], [q._replace(side=q.side - 1) for q in arch_[2:]]), ([(8., -6.5), (12.3, -6.5), (12.3, -2.2)], ()))): clay_walls(b, path, (-1.5, 19.9 if mine else 14.2), 3.5, mine, H['legs'], closed=not H['ruin'], w=.45, paint=old_(4, (19.4,), bare=.25 if mine else .75), seed=4, trim=clay_(5, bare=0), inside=mud(WALL * .8, bare=.3))
    leans(b, None); first = len(b.pieces); fires = b.soot
    if H['top'] is not None: back = inv(H['top']); b.soot = [(*(back @ V(x, y, z, 1))[:3], r) for x, y, z, r in fires]
    low = H['low']; holes_ = [q for q in slit + panes if q.low > low]; clay_walls(b, TOWER, (low, 39.4), 1.3, holes_, H['shaft'], w=.45, low=39. if not b.hurt else None, paint=belt if not b.hurt else lambda c: (belt(c), rough_end(c, low)), seed=5, trim=lambda c: c.lay(c.all, TIMBER * 1.1), inside=mud(WALL * .7, bare=.3))
    if b.fort:                                                           # one long board and one short one, as in the original, and some windows with none
        boards(b, TOWER, (low, 39.4), slit, {0: ((.02, 69, 7.6),), 2: ((-.10, 84, 6.4),)}, wide=1.9, colour=rgb(150, 112, 70)); boards(b, TOWER, (low, 39.4), slit, {1: ((.12, -13, 3.7),), 3: ((-.15, 19, 4.1),)}, wide=1.35, colour=rgb(176, 136, 88))
    if not b.hurt: course(b, TOWER, 19.6, 20.3, .3, planks(TIMBER * 1.1, 3.))          # the beam from which the awnings hang
    for z0, z1 in ((29.2, 29.7), (39., 39.5))[:1 if b.hurt else 2]: course(b, TOWER, z0, z1, .28, clay(CREAM * .96), H['gone'])
    old = aged(mud(WALL * (1.03 - .4 * b.hurt), bare=0), seed=6, foot=0); rim_ = lambda c: (old(c), snowed(c, .8, 6, .2, .2))
    roofs = len(b.pieces); parapet(b, shrink(TOWER, .05), (38.6, 41.), H['gone'], thick=1.3, lean=.05, top=.3, wave=.1, r=.3, paint=rim_, low=39., seed=5); parapet(b, shrink(TOWER, -.25), (39.45 - .4 * b.hurt, 40.95), H['gone'] + H['strip'], .8, thick=.9, lean=.04, top=.2, wave=.04, r=.3, paint=charred_strip(b, H['charred'], .34 if H['ruin'] else .44) if b.hurt else colour_of(b), low=40, seed=3, sky=.6)
    pale = packed(rgb(232, 216, 196), 5); b.add([panel(put((0, 0, 39)), bitten(shrink(TOWER, .9), [(x, y, r * .9) for x, y, r, *_ in H['gone']]), H['floor'])], embers(rgb(150, 128, 102), 5, .96 if H['ruin'] else .72) if b.hurt else lambda c: (pale(c), c.lay(.35 * step(.52, .66, cloud(c.P, .5, 5, 3)), rgb(120, 102, 82)), snowed(c, .74, 12)))
    if b.hurt: b.floor(shrink(TOWER, 1.2), 27. if H['ruin'] else 35., black)
    leaning(b, roofs)
    # The shutters are open: each hangs over its window on two rods
    for i, (x, y, dx, dy) in enumerate(((4.35, -6.5, 0, -1), (12.3, 1.5, 1, 0), (4.35, 9.5, 0, 1), (-3.6, 1.5, -1, 0))):
        if i in H['shutters']: continue
        side, out = V(dy, -dx, 0), unit(V(dx, dy, -.86)); M = put((x, y, 37.5), np.stack([side, out, np.cross(side, out)], 1)); plain_box(b, (-2.25, 2.25), (.1, 4.5), (-.12, .2), lambda c: (planks(rgb(124, 104, 74), .9, level=True)(c), c.lay(step(.42, .34, np.abs(np.abs(c.a) - 1.5)), TIMBER * .75), np.multiply(c.col, (1 + .7 * (cloud(c.P, 1.7, 4, 2) - .5))[:, None], out=c.col), snowed(c, .60, 6 + i, .42, .1), np.subtract(c.lies, .7 * step(.36, .44, np.abs((c.c / .9) % 1 - .5)), out=c.lies)), [M], fine=1.2); b.pieces[-1].polished = True; b.rods([((x + dx * .1 + dy * s * 1.8, y + dy * .1 - dx * s * 1.8, 33.2), (x + dx * 3.1 + dy * s * 1.8, y + dy * 3.1 - dx * s * 1.8, 34.7)) for s in (1, -1)], .17, TIMBER, 3)
    round_ = len(b.pieces)
    if H['crush']: crushed(b, H['crush'], low, 39.4, first)
    def drum(c): aged(mud(WALL * .99, bare=.1, seed=9), (43.6,), (), 9, 0, own=True)(c); z = c.L[:, 2]; on = (np.abs(c.LN[:, 2]) < .6) * band(41.7, 43.5, z, .04); tilework(c, on, c.t, np.clip(z - 41.7, 0, 1.8), 1.8, (GRAPHITE * .8, CREAM * .9), .1, 6)
    holes = H['holes']; gold = hammered(MID, 44.4, 49., 6, -20., 5)
    def dome_(c):
        gold(c)
        if holes: near, edge = torn(c.L - V(0, 0, .9), holes, 3, .45) + 1.3 * (cloud(c.L, .8, 4, 2) - .5), torn(c.L, holes, 3, .45); c.lay(.92 * step(1.5, .2, near), rgb(26, 19, 14)); c.lay(.9 * step(.42, .24, edge), rgb(214, 150, 66)); c.bare = np.maximum(c.bare, step(1.5, .2, near)); c.lies -= step(2., .4, near)          # sooty above it, its torn edge bright
    b.walls(six(6.75), (38.6 - 5. * b.hurt, 44.1), .8, paint=drum, w=.3, low=43.5, bites=H['drum'], inside=black); hoop(b, (*MID, 0), [(43.9, 5.9), (43.9, 7.2), (44.62, 7.2), (44.7, 6.8), (44.7, 5.7)], charred_strip(b, H['charred'], .3) if b.hurt else colour_of(b), H['ring'], 6, .12)
    if holes and not H['ruin']: b.floor(six(6.4), 44.8, black)
    gilt = len(b.pieces); faceted(b, MID, [(6.55, 44.5), (6.6, 45.0), (6.45, 45.7), (6.0, 46.5), (5.1, 47.3), (3.9, 47.95), (2.7, 48.4), (1.6, 48.75), (.8, 48.95)], paint=dome_, holes=holes, inside=black, broken=rgb(50, 36, 22), per=4 if not holes else 5, rows=7 if not holes else 9, thick=.5, **(dict(rough=.45) if holes else {}), fine=1.25); polished(b, gilt, 1); thorn(b, (*MID, 48.7), 5., .74, H['spire'])
    if H['tilt'] is not None: moved(b, H['tilt'], round_)
    if H['top'] is not None: moved(b, H['top'], first); b.soot = fires

def post(b, at, tops, seed, M=None):
    """A corner post of clay. tops: the height of its four corners above (x0 y0, x1 y0, x1 y1, x0 y1); where they differ it has broken off"""
    x, y = at; o = [(x - 1.3, y - 1.3), (x + 1.3, y - 1.3), (x + 1.3, y + 1.3), (x - 1.3, y + 1.3)]; tops = np.broadcast_to(tops, 4); coat = old_(seed, (min(tops) - .1,) * int(np.ptp(tops) == 0), bare=.5, amount=.25)
    def paint(c): coat(c); d = np.max(tops) - c.L[:, 2] - 1.2 - 2.6 * cloud(c.L, .5, seed, 3); c.col = mix(c.col, brickwork(c, c.t * 1.5, c.L[:, 2] * 1.5) * (1.3 - .5 * (c.LN[:, 2] > .2))[:, None], step(1.6, 1., d)) if np.ptp(tops) else c.col; snowed(c, .7, seed, .4)
    b.add(solid([np.c_[o, np.full(4, -1.5)], np.c_[o, tops]], .5 if not np.ptp(tops) else .12), paint, M)
def hall(b, H):
    """Four posts, walls between them, one wide arch with shelves in it, a flat roof below the sail. When it is hit the corner beside the arch has gone, its post leans across the arch, and behind that all is black and full of rubble."""
    hurt = H['hall']; inner = shrink(HALL, 1.2); wide = opening(1, 9.1, 9.6, .8, 12.9, arch=-4.4, deep=1.3, frame=.5, fill=stocked(9.6, 12.1, 4)) if not b.hurt else opening(1, 9.1, 9.6, .8, 12.9, arch=-4.4, deep=None, frame=.5); slits = [jali(0, 7.2, 1.9, 7., 11.4), jali(3, 5.6, 1.9, 7., 11.4), jali(3, 12.6, 1.9, 7., 11.4)]
    clay_walls(b, HALL, (-1.5, 17.7), 1.3, [wide, *slits], hurt, w=.5, low=15.9 if not hurt else None, paint=old_(7, (14.4,), [(-21.8, -33, 6.8, 1.5), (-29, -20.4, 6.8, 1.5), (-29, -27.4, 6.8, 1.5)]), trim=clay_(7, bare=0), inside=black if b.hurt else None, seed=7)
    roofs = len(b.pieces); tar = packed(TARRED * 1.05, 6); field = bitten(inner, [(x, y, r * .95) for x, y, r, z in hurt if z < 14], 2); b.add([panel(put((0, 0, 15.9)), field, H['hall_holes'])], (lambda c: (tar(c), snowed(c, .55, 8))) if not b.hurt else embers(TARRED, 6, .8)); parapet(b, shrink(HALL, -.28), (14.5 - .5 * b.hurt - .4 * H['ruin'], 16.5), hurt, 1.05 if not H['ruin'] else .8, thick=.8, lean=.08, top=.25, wave=.05, r=.4, paint=colour_of(b), sky=.6, seed=4); leaning(b, roofs)
    if b.fort: boards(b, HALL, (-1.5, 17.7), slits, {0: ((.1, 24, 4.2),), 2: ((.05, -12, 3.6), (-.3, 8, 3.2))}, bites=hurt, wide=1.3)
    for i, at in enumerate(POSTS): post(b, at, H['posts'][i], 11 + i, H['leaning'] if i == 2 else None)
    if b.hurt: b.floor(inner, 1.06, embers(rgb(58, 46, 36), 4, 1.)); masonry(b, (-18.4, -23.6, LOW), (3.8, 3.8), 2.3, 22, 1, 5, rgb(176, 158, 128), .75)
    if not b.hurt: goods(b, (-25.5, -30.2, 15.9, 8), (4.2, 3.2, 2.2), rgb(150, 124, 82), None); b.rods([((-19, -31, 16.3), (-19.4, -23, 16.3))], .55, rgb(150, 60, 48), 6); b.rods([((-20.3, -31, 16.3), (-20.5, -24, 16.3))], .55, rgb(70, 92, 96), 6)

def iced(b): return functools.partial(ribbed_sheet, snow=.57 if not b.hurt else .49)          # in winter a hit roof is half bare: it was warm
def walk(b, H):
    """The covered walk behind the yard: two rows of wooden arches, a ribbed roof, and below it what came in last night"""
    wood = lambda c: (planks(rgb(128, 108, 84), 1.5, 5)(c), blotch(c, 1.1, .8, .3, 6), np.multiply(c.col, (1 + .7 * (cloud(c.P * (1, 1, .35), 2., 4, 2) - .5))[:, None], out=c.col), c.lay(.4 * step(5, 1, c.z), DARK * 1.6))
    if b.state == 'ruin': b.rods([((-17, -13.8, 0), (-17., -13.4, 12.2)), ((-26.9, -13.8, 0), (-26.9, -13.5, 12.)), ((-17, -5, 0), (-15.6, -3.2, 8.6)), ((-26.9, -4.6, 0), (-28, -3.4, 7.4)), ((-17.2, 4.6, .8), (-13.4, -1.4, 4.4)), ((-27, 5, 0), (-26.2, 5.6, 5.2)), ((-18, 13, 1.4), (-12.2, 6.8, 1.6)), ((-24, 12, 1.2), (-17.6, 3.4, 5.6))], .7, rgb(96, 78, 60), 6)
    elif b.hurt: # its middle posts have given way: open below, nothing lies above the sheets
        b.rods([((x, y, 0), (x + lean, y + .4, z)) for x, y, z, lean in ((-17, -13.6, 11.6, 0), (-26.9, -13.6, 11.9, 0), (-17, 13.7, 11.5, 0), (-26.9, 13.7, 11.9, 0), (-17, .3, 4., -.7), (-26.9, .2, 2.9, .9))], .78, wood, 6); b.rods([((-17, 13.7, 8.), (-17, 9.9, 9.1)), ((-26.9, 13.7, 8.2), (-26.9, 9.8, 9.3)), ((-17, -13.4, 8.), (-17, -10.2, 8.9)), ((-26.9, 13.7, 11.3), (-17, 13.7, 10.9))], .6, wood, 5)
    else: [b.walls([(x, -14.6 * s), (x, 14.6 * s)], (-1, 12.5), 1.3, [opening(0, at, 8.1, .8, 11.2, arch=-3.6, deep=None, frame=0) for at in (4.9, 14.6, 24.3)], (), closed=False, w=.25, paint=wood, fine=.9) for x, s in ((-17., 1), (-26.9, -1))]
    roofs = len(b.pieces)
    for corners, cols, k in H['walk_roof']: roofing(b, corners, cols, 2, RIBS, seed=5, rust=.5, paint=iced(b), **k)
    leaning(b, roofs); gleaming(b, roofs)
    drums(b, [(-29.6, -1.2, LOW), (-29.4, 2.2, LOW)], rgb(74, 112, 116)); boxes(b, [(-22, -9.5, LOW, 6), (-22.4, -4.6, LOW, -8)], (5, 4.4, 4.2))
    if not b.fort: sacks(b, lying=heap_of_sacks(-20.6, 4.2, LOW, 3, 2, 80))
    if not b.hurt: telly(b, put((-14.6, -10.6, LOW), about('z', -20)), 1.05, rgb(150, 146, 136), False); boxes(b, [(-21.8, -9., 5.2, 20)], (3.4, 3.2, 2.6), GREEN * 1.2)

DENT = lambda x, y: 3.1 * step(15, 1, np.hypot(x + 16.3, y - 14.2))
HIDE = rgb(220, 176, 130)                                                # its skins, paler and browner than those of other tents
SIDES = ((-23.3, 23.3), (8.4, 10.2))                                     # the tent's middle, and half its width along X and Y
def to_corner(c): return np.minimum(np.abs(SIDES[1][0] - np.abs(c.x - SIDES[0][0])) + 9 * (np.abs(c.N[:, 0]) > .6), np.abs(SIDES[1][1] - np.abs(c.y - SIDES[0][1])) + 9 * (np.abs(c.N[:, 1]) > .6))
def fringed(b):
    """The walls of the tent: pale skins, lighter where two sides meet, and on each side a dark painted hanging with fringes. When it is hit: smoke up the walls, and low down at the back a hole with charred edges."""
    skins_ = hide(HIDE * (1.16 if b.hurt else 1.06), edge=to_corner, sooted=.24 * b.hurt)
    def paint(c):
        skins_(c); on = np.abs(c.N[:, 2]) < .6; along_x = np.abs(c.N[:, 1]) > .6; u = np.where(along_x, c.x - SIDES[0][0], c.y - SIDES[0][1]); valance(c, u, np.where(on, 16.6 - c.z, -1), np.where(along_x, 7.4, 9.2)); c.lay(.45 * on * step(3.6, .4, c.z + 2 * (cloud(c.P, .4, 5, 2) - .5)), rgb(104, 78, 54))
        if b.hurt:
            for x, y, z, r in TENT_HOLES: d = np.hypot(np.hypot(c.x - x, c.y - y), (c.z - z) * .8) - r + 2.4 * (cloud(c.P, .75, 9, 3) - .5); c.lay(.9 * step(3.2, .3, d), rgb(44, 31, 23)); c.lay(.9 * band(-.05, .32, d, .08), rgb(196, 138, 84)); c.lay(step(.05, -.12, d), rgb(12, 9, 8)); c.lies -= step(2, 0, d); c.bare = np.maximum(c.bare, step(3, 1, d))
    return paint
TENT_HOLES = [(-31.5, 28.6, 2.2, 2.9), (-15., 30.6, 1.6, 2.3)]
def tent(b, H):
    """Skins over poles, open to the yard, with the army's colour round its eaves; inside fruit and crates"""
    x0, x1, y0, y1 = -30.55, -16.1, 14.25, 32.35
    if H['tent'] == 'down': return skins(b)
    first = len(b.pieces); b.walls(TENT, (-.5, 16.9), .3, [opening(1, 10.1, 13., .8, 12.2, arch=-5., deep=None, frame=0)], lean=1.12, w=.3, paint=fringed(b), inside=hide(SKIN * .62, 6)); worn(b, box(x0, x1, y0, y1), (16.6, 18.45), .7, .12, .25, 0, True, (), .05, r=.4, paint=colour_of(b), sky=.6, seed=9); skin_roof(b, shrink(box(x0, x1, y0, y1), .25), 18.3, (-23.3, 23.3, 21.7), .75, hide(HIDE * .94, 8, edge=lambda c: np.minimum(np.abs(np.abs(c.x + 23.3) / 7.2 - np.abs(c.y - 23.3) / 9.05) * 5.6, 9), sooted=.62 * b.hurt)); b.rod((-23.3, 23.3, 21.2), (-23.3, 23.3, 22.2), .4, TIMBER, 6)
    if b.hurt: sunk(b, DENT, 5, 17, b.pieces[first:])          # one pole has gone: that corner hangs
    for s in (1, -1): y = 23.2 + s * 6.4; net = np.array([[(-15.1 + u * (1.5 - .6 * w), y + s * (1.5 * u * (1.2 - w) - .1), .9 + w * 10.2) for u in (0, .5, 1)] for w in np.linspace(0, 1, 5)]); q = soft(net)[0]; b.add([q, Sheet(q.at, -q.normal, q.flat, q.tri[:, ::-1], q.edge)], hide(SKIN * 1.05, 9), fine=.8)          # the cloth of its door, drawn aside
    for i, (y, tones) in enumerate(zip((19.6, 23.3, 27.), (HEAPS[1], HEAPS[2], HEAPS[0]))): heaped(b, put((-17.4, y, 3.4), turned(('y', 14), ('z', 0))), 5., 3.3, tones, seed=i + 5, r=.84, n=11)
    plain_box(b, (-20.4, -14.9), (17.8, 28.9), (LOW, 3.2), planks(TIMBER * 1.1, 1.1))

def skins(b):
    """What the fire has left of the tent: its roof lies nearly flat in folds over its own poles, in its middle a hole where the game's fire burns, the strip of colour still sewn to it; a wall lies beside it, turned over"""
    frame = [((-30.4, 14.6, 1.2), (-26., 20.6, 3.5)), ((-15.9, 15.2, 1.2), (-26., 20.6, 3.5)), ((-15.6, 31.6, 1.4), (-26., 20.6, 3.5)), ((-30.6, 32.4, 1.2), (-26., 20.6, 3.5)), ((-19.6, 32.2, 1.2), (-20.6, 21.6, 2.4))]; folds = [q for q, _ in frame]
    def edge(c): d = np.min([np.abs((c.x - a[0]) * (e[1] - a[1]) - (c.y - a[1]) * (e[0] - a[0])) / math.dist(a[:2], e[:2]) + 30 * (c.y * (1 if a[1] < 22 else -1) > 20.6 * (1 if a[1] < 22 else -1)) for a, e in frame[:4]], 0); return np.minimum(np.minimum(d * 2.4, 6), np.minimum(np.minimum(c.x + 31.6, -14.4 - c.x), np.minimum(c.y - 13.4, 33.8 - c.y)) * 1.3)
    sides_ = [((-30.2, 15.), (-17.4, 14.8)), ((-15.8, 17.2), (-15.9, 25.6)), ((-18.4, 32.4), (-29.6, 32.3)), ((-30.3, 30.6), (-30.2, 17.6))]
    collapsed(b, ((-31.7, -14.3), (13.3, 33.9)), frame, (charred_strip(b, [(-15.8, 17, 1.6, 3.4), (-30, 31, 1.6, 3.)], .34), sides_), hide(HIDE * .94, 6, edge=edge, sooted=.22), [(-22.6, 24., 2.9), (-27.6, 30.2, 1.5), (-14.4, 29.2, 2.)]); b.rods([(V(*a) - (V(*e) - V(*a)) * .06, V(*e) - up_ * .5) for a, e in frame], .42, TIMBER * .8, 5); b.rods([((-26., 20.6, 2.2), (-24.6, 21.6, 5.2))], .4, TIMBER * .6, 5)
    b.add(sheet_up(np.array([[(-17.8 + 5.4 * u + .5 * math.sin(w * 6), 26.2 + 7.6 * w - 1.6 * u, LAID + .15 + 1.1 * math.sin(np.pi * min(u * 1.25, 1)) * (.55 + .45 * math.sin(w * 8 + 1)) * (w > .01) * (w < .99)) for u in np.linspace(0, 1, 8)] for w in np.linspace(0, 1, 9)])), hide(SKIN * .84, 9, edge=lambda c: np.minimum(-12.6 - c.x, 9) * 1.5, sooted=.3), fine=.9); boxes(b, [(-16.4, 18.4, LOW, 18), (-12.2, 24.2, LOW, 40)], (3.6, 3.2, 2.4), WOOD * .9)
def level(pieces):
    """What was sheared as a whole keeps its shape and stands on its own corners, so that `sunk` can bend it"""
    for p in pieces:
        if len(p.places) == 1 and np.allclose(p.places[0], slope): M = p.places[0]; turn = np.linalg.inv(M[:3, :3]).T; p.sheets = [Sheet(sh.at @ M[:3, :3].T + M[:3, 3], unit(sh.normal @ turn.T), sh.flat, sh.tri, sh.edge) for sh in p.sheets]; p.places = [np.eye(4)]

def shed(b, H):
    """Clay below a ribbed roof that falls away to the back; in front a porch with two arches, two doors behind it, and the sign over them"""
    hurt = H['shed']; x0, x1, y0, y1 = 13.7, 33.4, 11.4, 30.9; window_ = lambda side, at: lit(side, at, 1.7, 9.2, 13.4, (1, 3)); doors = [opening(0, at, 5.4, .8, 10.6, arch=-2.9, deep=.5, frame=.45, fill=lambda c, u, v: door_skin(c, u, v, 5.4, 9.8, 1.)) for at in (5.7, 13.9)]
    panes = [window_(1, 1.6), window_(1, 11.5), window_(2, 14.4), window_(3, 6.)]; wall = old_(8, (13.9,), [(33.4, 16.2, 9., 1.4), (33.4, 26.1, 9., 1.4), (19, 30.9, 9., 1.4), (13.7, 24.9, 9., 1.4)])
    start = len(b.pieces), len(b.cast); clay_walls(b, box(x0, x1, 14.6, y1), (-1.5, 15.), 1.2, [*doors, *panes], hurt, w=.45, paint=wall, trim=shining(clay_(8, bare=0)), seed=8)
    clay_walls(b, [(x0, 14.9), (x0, y0), (x1, y0), (x1, 14.9)], (-1.5, 15.), 1.5, [opening(1, at, 6.9, .8, 11.4, arch=-3.4, deep=None, frame=.45) for at in (5.8, 13.9)], hurt, closed=False, w=.45, paint=wall, trim=lambda c: planks(TIMBER * .9, 1.2)(c), seed=9)
    leans(b, slope); clay_walls(b, box(x0 - .1, x1 + .1, y0 - .1, y1 + .05), (12.5, 16.7 - .8 * b.hurt), 1.2, (), [(x, y, r, z) for x, y, r, z in hurt], w=.3, paint=mud(WALL, bare=0, seed=8)); parapet(b, box(x0 - .35, x1 + .35, y0 - .35, y1 + .3), (13.7 - .8 * b.hurt - .3 * H['ruin'], 15.75), hurt, 1.02 if not H['ruin'] else .5, thick=.7, lean=.05, top=.25, wave=.04, r=.3, paint=colour_of(b), sky=.6, seed=5)
    if b.fort: boards(b, box(x0, x1, 14.6, y1), (-1.5, 15.), panes, {0: ((.1, 9, 3.5),), 1: ((.18, -17, 3.3), (-.3, -6, 3.)), 2: ((0, 31, 3.9),)}, bites=hurt, wide=1.25)
    z = 16.75; roofs = len(b.pieces); roofing(b, [(34.5, 10.4, z), (34.5, 32, z), (12.5, 32, z), (12.5, 10.4, z)], 4, 2, RIBS, seed=8, gone=H['tin_gone'], moved=H['tin_moved'], sag=H['tin_sag'], rust=.5, lip=.5, paint=iced(b)); leaning(b, roofs); gleaming(b, roofs); leans(b, None)
    if H['sign'] is not False: leans(b, H['sign'] if H['sign'] is not True else None); board(b, (23.5, 11.1, 12.1), -90, 13., 3.4, market_mark, 4.); leans(b, None)
    leans(b, H['chimney']); b.walls([(28.9 + 2.15 * math.cos(t), 26. + 2.15 * math.sin(t)) for t in np.arange(4) * np.pi / 2], (15.6, 22.), .7, lean=.25, w=.25, paint=old_(12, (21.8,), foot=0), inside=lambda c: c.lay(c.all, DARK)); b.floor([(28.9 + 1.4 * math.cos(t), 26. + 1.4 * math.sin(t)) for t in np.arange(4) * np.pi / 2], 21., DARK * .6); leans(b, None)
    if H['sunk']: level(b.pieces[start[0]:]); sunk(b, H['sunk'], 2.5, 15.5, b.pieces[start[0]:])
    if H['dish']: sat_dish(b, H['dish'], 2.9, -22, 48, 2.7)

PATCHES = [[(3.6, .36, 1.5, 1.1, 9, rgb(176, 118, 76))], [(10.2, .5, 1.2, 1.6, -7, rgb(206, 160, 108))], [(4.4, .28, 1.9, 1., 12, rgb(158, 98, 62)), (11.4, .58, .9, 1.3, -16, rgb(216, 176, 126))], [(9.3, .33, 1.6, 1.2, -8, rgb(164, 104, 68))]]          # what has been sewn on each awning
SAIL_TORN = {'PLANE22': (-21.8, -32.48, 21.16), 'MESH18': (-22.05, -28.15, 20.59), 'MESH19': (-22.3, -23.71, 20.04), 'MESH20': (-22.6, -19.99, 19.41)}
def torn_sail(b, orange):
    """What the fire has left of the sail over the ruined hall: half of it. It hangs over the front wall by its lower edge, goes up steeply to the back post, where the wind has thrown it, and its free end is strips; a large hole is burnt into it."""
    g = np.random.default_rng(12); n = 22; v = np.linspace(0, 1, n); reach = np.interp(v, (0, .12, .34, .5, .72, 1), (.16, .30, .46, .74, .96, 1.02)); cut = np.repeat(g.uniform(-.30, .02, n // 3 + 1), 3)[:n]; cut[1::3] += .06; cut[2::3] -= .15; end = np.clip(reach + cut, .1, 1.04); end[-1] = 1.02; s_ = np.linspace(-.10, 1, 11)[:, None]
    along_ = s_ * end[None]; X = -15.7 - 13.1 * along_ + .5 * np.sin(v * 15) * along_; Y = -32.2 + 17. * v[None] + .5 * np.sin(s_ * 6 + 1) + 1.5 * (1 - v) * along_; tip = step(.72, 1., s_); lift = np.repeat(g.uniform(-1.5, .5, n // 3 + 1), 3)[:n]
    Z = 18.1 + np.minimum(along_, 0) * 11 + 1.2 * np.maximum(along_, 0) + 5.4 * np.maximum(along_, 0) ** 2.2 * (.5 + .5 * v) + tip * lift * step(.95, .7, v) + .55 * np.sin(v * 19 + s_ * 2.5) * step(0, .35, along_) + .35 * np.sin(v * 8 + s_ * 7); holes = [(-21.8, -20.4, 20.2, 2.4), (-18.6, -27.4, 18.8, 1.1)]
    def paint(c):
        orange(c); far = (-15.7 - c.L[:, 0]) / 13.1 - np.interp((c.L[:, 1] + 32.2) / 17., v, reach) + .22; n_ = cloud(c.L, .55, 4, 3); c.col = c.col * (.98, .96, .90); c.lay(.60 * step(.50, .66, cloud(c.L, .19, 9, 3)), rgb(84, 46, 26)); c.lay(.95 * step(.08, .30, far + .8 * (n_ - .5)), SOOT); c.bare = np.maximum(c.bare, .6); c.lies -= .3
    flapping(b, np.stack([X, Y, Z], -1), paint, SAIL_TORN, holes)
def cloths(b, H):
    """What the wind moves: the sail, the awnings, the carpets on their line"""
    up = H['up']; sail = {'PLANE22': (-22.17, -32.48, 22.59), 'MESH18': (-22.17, -28.12, 22.59), 'MESH19': (-22.17, -23.65, 22.59), 'MESH20': (-22.17, -19.87, 22.42)}; AWNINGS = [((12.3, -5.8, 19.4 + up), (12.3, 8.1, 19.4 + up), (9.9, 0), 3.4, 'MESH32:11.77,1.13,19.43 MESH31:16.22,1.13,16.9 MESH30:19.79,1.13,16.13'), ((11.1, 9.5, 19.4 + up), (-2.6, 9.5, 19.4 + up), (0, 9.7), 3.5, 'MESH33:4.34,9.,19.43 MESH34:4.34,13.48,16.94 MESH35:4.34,17.02,16.05'), ((-2.7, -6.5, 19.4 + up), (11.1, -6.5, 19.4 + up), (0, -9.8), 3.3, 'MESH39:4.16,-5.97,19.43 MESH40:4.16,-10.38,16.85 MESH41:4.16,-13.9,15.85')]
    orange = lambda c: (dyed(rgb(184, 86, 30), 3, 1.1)(c), np.multiply(c.col, ((.66 + .62 * cloud(np.c_[c.x * .5, c.y * .12, c.x * 0], .55, 12, 3)) * (1 + .5 * (cloud(c.L, 1.8, 3, 2) - .5)))[:, None], out=c.col), c.lay(.55 * step(.56, .70, cloud(c.L, .2, 8, 3)), rgb(112, 48, 22)), snowed(c, .62, 15, .17, .1)); SAIL = lambda holes, names=sail, **k: (shade(b, (-29., -15.3), (-32.6, -15.4), 22.5, names, orange, 1.9, .9, 8, 9, holes, **k), leaning(b, -1, .3)); pale = rgb(150, 132, 104)
    b.rods([((x + s * .1, y, H['posts'][i] - .6), (x * .97 - 22.2 * .03, y * .985 - 24 * .015, H['posts'][i] + .8)) for i, ((x, y), s) in enumerate(zip(POSTS, (1, -1, -1, 1))) if np.ndim(H['posts'][i]) == 0 and not (b.hurt and i == 2)], .2, TIMBER, 3)
    if b.state == 'ruin': torn_sail(b, orange)
    elif b.hurt: SAIL([(-15.4, -15.6, 19, 3.6), (-29, -32.6, 22, 1.8)], low=[(-15.3, -15.4, 11, 3.6)])          # its post has gone, and the corner hangs, burnt
    else: SAIL(())
    for i, (a, e, out, drop, names) in enumerate(AWNINGS):
        how = H['awnings'][i]; bones = {q.split(':')[0]: tuple(V(*map(float, q.split(':')[1].split(','))) + (0, 0, up)) for q in names.split()} if isinstance(how, str) and how == 'waves' else how[1] if how else None
        if how == 'waves': old_awning(b, a, e, out, drop, sunstruck(a, e, out, 3 + 4 * i, PATCHES[i], .5 * b.hurt), belly=.5, sag=.6, hem=.8, cols=12, bones=bones, pole=.3, ground=LOW, wood=pale, seed=2 + i)
        elif how: a, e, out, drop = how[0]; awning(b, a, e, out, drop, sunstruck(a, e, out, 3 + 4 * i, PATCHES[i], .35), poles=2, belly=.3 if drop < 8 else -1.2, sag=.9, hem=1.1, cols=12, rows=6, bones=bones, posts=False)          # torn off its poles
    if not b.hurt: old_awning(b, (-15.25, -30.8, 17.), (-15.25, -17., 17.), (10.3, 0), 3.5, sunstruck((-15.25, -30.8), (-15.25, -17.), (10.3, 0), 15, PATCHES[3]), belly=.5, sag=.6, hem=.8, cols=12, bones={'MESH26': (-15.27, -23.82, 17.08), 'MESH24': (-10.45, -23.82, 15.36), 'MESH25': (-6.86, -23.82, 14.64)}, pole=.3, ground=LOW, wood=pale, seed=9)
    b.rods(H['poles'], .3, pale * .8, 5); blue = dict(one=rgb(60, 78, 92), three=rgb(140, 52, 44))
    if b.state == 'ruin':                                                # the line has come down, and the carpets lie on the ground
        b.tube([(-16, 30., 1.4), (-10, 29.5, 1.3), (-4, 31, 1.2), (2, 29.5, 1.4), (8, 30.5, 2.6), (13.4, 30.6, 7.5)], .32, rgb(150, 142, 122), 5)
        for x, y, z, tx, t, tone in ((-6.3, 33.2, 1.35, 7, 82, {}), (6.2, 30.4, 1.2, 3, 100, blue)): rug(b, (x, y, z), 6.8, 4.4, t, rgb(112, 40, 42) if not tone else tone['one'], CREAM * .8, rgb(52, 60, 74) if not tone else tone['three'])
        return
    b.on('LINECLOTHES'); b.tube([(-16.3, 30.9, 13.6), (-12.5, 31.5, 12.6), (-8.4, 31.85, 11.8), (-3.5, 31.9, 11.4), (1.2, 31.75, 11.3), (6., 31.3, 11.7), (10, 30.8, 12.3), (13.8, 30.2, 12.9)], .32, rgb(206, 198, 176), 5); b.on('body')
    hung(b, {'BANNERB01': (-5.73, 31.87, 11.27), 'BANNERB02': (-5.71, 32.75, 8.87), 'BANNERB03': (-5.68, 34.03, 6.7)}, [(31.75, 11.7), (32.0, 10.6), (32.8, 8.8), (34.1, 6.7), (35.2, 4.6)], (-8.6, -4.4)); hung(b, {'BANNERB04': (5.12, 31.03, 11.69), 'BANNERB05': (5.15, 31.8, 8.51), 'BANNERB06': (5.16, 32.4, 5.36)}, [(31.3, 11.9), (31.35, 10.6), (31.7, 8.5), (32.4, 5.4), (32.7, 2.1)], (3.5, 8.7), (blue,))

HEAPS = [(rgb(255, 130, 10), rgb(240, 90, 8), rgb(255, 158, 26)), (rgb(140, 22, 16), rgb(96, 14, 18), rgb(196, 62, 34), rgb(214, 148, 104)), (rgb(255, 104, 8), rgb(232, 62, 10), rgb(255, 150, 22))]          # oranges, pomegranates and dates, blood oranges: they glow from afar
def sale(b, H):
    """What lies in front, where one sees it: three trays of fruit on a counter, television sets, a dish, carpets, sacks"""
    M = put((5.3, -21.6, 0), about('z', 41.5)); on = lambda *q: M @ put(*q); b.box((-7., 6.8), (-2.5, 2.3), (.9, 4.1), planks(rgb(176, 146, 92), 1.2), at=[M], w=.2)          # along the counter, and away from who looks
    steep = turned(('y', 23), ('z', -90)); AT = [on((3.9 * (i - 1) - .1, -.35, 5.6), steep) for i in range(3)]
    if b.hurt: AT = [on((-4.6, -4.4, 3.1), turned(('y', 41), ('z', -72))), on((-.2, -1.4, 5.1), turned(('x', 9), ('y', 30), ('z', -98))), AT[2] if not H['ruin'] else on((5.6, -3.8, 2.8), turned(('x', -12), ('y', 48), ('z', -112)))]          # they have slid off it
    for i, tones in enumerate(HEAPS): heaped(b, AT[i], 6.7, 3.5, tones, rgb(150, 128, 82), 1.35, .66, left=1. if not b.hurt else (.8, .72, .9)[i] * (.85 if H['ruin'] else 1), tipped=1. * b.hurt, seed=i + 2, n=26 - 5 * b.hurt)
    boxes(b, [(10., -16.9, LOW, 30)], (3.1, 2.8, 1.7), WOOD * 1.25); b.crate((-2.2, -25.2, LOW), (4.3, 4.1, 3.2), 15, rgb(84, 112, 112)); grey, red = rgb(156, 150, 138), rgb(112, 66, 44)
    sets = [((28.9, .8, LOW), (('z', -42),), 1.1, grey, False), ((26.2, -2.1, LOW), (('z', -50),), 1.1, rgb(126, 78, 48), False), ((27.7, -.7, 4.2), (('z', -38),), 1.1, red, True)]
    if b.hurt: sets = [((28.9, .8, LOW), (('z', -42),), 1.1, grey, False), ((24.4, -3.9, 2.9), (('x', 88), ('z', -10)), 1.1, rgb(126, 78, 48), False), ((29.6, -3.6, 3.), (('y', -84), ('z', -30)), 1.1, red, False)]
    till(b, put((-2.1, -25.3, 4.2), about('z', -38)) if not b.hurt else put((-3.4, -28.4, 2.7), turned(('x', 74), ('z', -62))), 1.05)
    for at, turns, size, colour, rods in sets: telly(b, put(at, turned(*turns)), size, colour, rods, lit=not b.hurt)
    if not b.hurt:
        heaped(b, put((10., -16.9, LOW + 1.2), about('z', 30)), 3., 2.7, HEAPS[2], WOOD * 1.25, .8, .6, seed=9, n=9); radio(b, put((24., -3.6, LOW), about('z', -60))); boxes(b, [(15.8, 9.3, LOW, 4)], (4, 3, 3.4))
        if not b.fort: rug(b, (4.6, -31.2, LOW + .05), 7.2, 4.6, 3, rgb(134, 48, 44), CREAM * .95, rgb(60, 66, 80)); radio(b, put((2.6, -31.2, LOW + .25), about('z', -60)), rgb(84, 104, 96)); jar(b, (6.2, -30.8, LOW + .2), 2.3, rgb(190, 146, 74))
    if not b.fort and not b.hurt: sat_dish(b, (31., 5.6, LOW), 2.5, -30, 44, 2.9)
    if b.hurt: leans(b, put((30.6, 4.6, LOW + 1.1), turned(('y', 62), ('z', -70)))); sat_dish(b, (0, 0, -2.4), 2.5, 0, 60, 2.4); leans(b, None)
    sacks(b, standing=[(-11.6, -33.2, LOW), (-8.6, -33.6, LOW), (-10., -31.6, LOW)][:3 if not H['ruin'] else 1])

def lamps(b, H):
    if b.hurt: return [bulbs(b, a, e, n, sag, lit=False) for a, e, n, sag in H['cables']]
    bulbs(b, (-15.6, -33.4, 20.4), (12.4, -6.7, 20.4), 7, 2.2); bulbs(b, (12.5, -6.6, 20.6), (33.2, 11.0, 17.2), 5, 1.5); bulbs(b, (-15.9, 14.2, 17.4), (-3.7, 9.6, 20.4), 3, 1.1); bulbs(b, (-15.3, -14.2, 21.6), (-3.7, -6.5, 30.4), 0, 1.5, .15); bulbs(b, (12.4, 9.6, 30.4), (18.4, 26., 19.2), 0, 1.6, .15)

def fallen(b, H):
    few = 2 if b.fort else 1
    for x, y, z, r, high, n in H['rubble']: rubble(b, (x, y, z), r, high, n // few, seed=int(abs(x * 7 + y)), burnt=.66 if H['ruin'] else .42)
    for x, y, r, high, n, walls in H['walls']: masonry(b, (x, y, LOW - .1), r, high, int(n * (.55 if b.fort else 1)), walls, int(abs(x * 5 + y)), burnt=.5 if H['ruin'] else .35)
    for x, y, r, n, size in H['litter']: litter(b, (x, y, LOW), r, n // few, size, seed=int(abs(x * 3 + y)))
    scraps(b, H['scraps'][::few], burnt=.55, colours=(RIBS[0], RUSTY, RIBS[1], ZINC * .9)); b.rods(H['planks'], .42, TIMBER * .6, 5)
    for x, y, r, n, i in H['rolled']: strewn(b, (x, y), r, n, HEAPS[i], LOW)

FRONT = [((29.9, -22.6), (36.1, 7.9)), ((41.9, -1.2), (38.4, 30.3))]      # two breastworks that stand free, each past the end of the other
def fortify(b, H):
    """Sandbags with barbed wire round three sides of the yard and before the shed, a coil of it right across the front, crossed beams in the gaps"""
    b.wiring = dict(thick=.15, colour=rgb(156, 150, 138), seed=8)
    for a, e in FRONT: bags(b, [a, e], 3, 0, 1.42, rake=1.2); d = unit(V(*e) - V(*a)); o = V(-d[1], d[0]) * 1.5; wire_on(b, V(*a) + o + d * 1.4, V(*e) + o - d * 1.4, 3.5, 3.5, 4., 3.)
    bags(b, [(38.2, 34.4), (-39., 38.2), (-39., -38.6), (9.2, -38.6)], 3, 0, 1.42); ring = [(38.2, 32.9), (-37.7, 36.7), (-37.7, -37.3), (8.4, -37.3)]; [wire_on(b, a, e, 3.5, 3.5 if not b.hurt else 3.1, 4., 3.) for a, e in zip(ring, ring[1:])]; wire_on(b, (2.6, -31.4), (12.3, -22.2), LOW - .1, LOW - .1, 3.9, 3.2); wire_on(b, (12.1, -22.4), (22.9, -12.8), 0, 0, 3.9, 3.2)          # the last one closes the yard
    for i, (x, y) in enumerate(((16.2, -33.), (23.2, -29.6), (23.3, -13.5), (30.6, 5.4))): hedgehog(b, (x, y, LOW * (i == 3) - .2), 4., 20 + 47 * i, rgb(120, 92, 66))

CALM = dict(ash=[], legs=[], top=None, low=19.9, shaft=[], gone=[], floor=[], shutters=(), dome=None, drum=[], ring=(), holes=(), spire=None, hall=[], hall_holes=[], posts=(21.8,) * 4, walk_roof=[([(-16., -14.4, 12.45), (-16., 14.4, 12.45), (-28.1, 14.4, 13.), (-28.1, -14.4, 13.)], 6, {})], tent=None, shed=[], tin_gone=(), tin_moved={}, tin_sag=None, sign=True, chimney=None, dish=(18.4, 26.4, 16.9), up=0., awnings=['waves'] * 3, poles=[], sunk=None, ruin=False, crush=None, tilt=None, leaning=None, charred=[], strip=[], rubble=[], walls=[], litter=[], scraps=[], planks=[], rolled=[], cables=[])
tipped = lambda way, by, down, at=(4.35, 1.5, 30.): put((0, 0, -down)) @ put(at, about((-math.sin(math.radians(way)), math.cos(math.radians(way)), 0), by)) @ put(-V(*at))          # the tower's upper part, or its dome: it leans by so many degrees towards `way`, and has sunk
corner = lambda by: lambda x, y: by * np.clip((((x - 4.35) - (y - 1.5)) * .7071 - .5) / 10.5, 0, 1)          # and its corner towards who plays is crushed
toppled = lambda by, turn=0, at=(1.3, .7, 0): put(at) @ spin((-15.35, -15.1, 0), ('x', by), ('z', turn))          # the hall's post, across its arch: half in the wall, for the game's fire burns right before it
# Hit, as people know it: the tower has come down between its legs, the corner towards who plays is crushed, black roof round a dome that leans and is torn open; the hall stands open, its arch black and full of rubble, and the corner post leans across it; the sail hangs from three posts; the walk has come down in the middle; the fruit rolls over the yard.
HURT = dict(CALM, ash=[(13, -9, 8, 6), (-12.5, -18, 8, 9), (-18, 1, 9, 9), (18, 4, 7, 6), (3, -29, 7, 4)], top=tipped(-45, 5, 6.6), low=20.6, crush=corner(4.6), tilt=put((-.7, .7, -1.5)) @ tipped(-45, 8, 0, (4, .85, 40)), floor=[ragged(9.2, 6., 2., 3)], shutters=(1, 3), holes=[(9.4, 1.6, 46.8, 2.2)], spire=spin((4, .85, 49.), ('x', 9), ('y', 9)),
            charred=[(12.3, -6.5, 40, 6.2), (-3.6, 3.5, 40, 3.6), (9.6, .8, 44.3, 3.2)], strip=[(11.4, -6.7, 1.5, 0)], hall=[(-15.3, -14.2, 3.9, 2.6)], posts=(21.8, (21.8, 17.2, 20.6, 21.8), 21.4, 21.8), leaning=toppled(23, 1, (-.4, 1.6, 0)), walk_roof=[([(-15.9, .2, 6.1), (-15.8, 14.4, 12.5), (-28.1, 14.4, 13.), (-28.2, 1.2, 6.9)], 3, {}), ([(-15.6, -15.2, 12.6), (-15.2, 4.6, 1.5), (-27.6, 3.2, 1.9), (-28.1, -15.2, 13.1)], 3, dict(sag=lambda x, y: .9 * np.sin(np.clip((y + 15) / 19, 0, 1) * np.pi) - .5 * np.exp(-((x + 16) ** 2 + (y - 4) ** 2) / 9)))], shed=[(33.4, 21.2, 3.6, 11.)], tin_gone=(), tin_moved={2: spin((29, 24, 16.7), ('y', 7), ('x', 6))}, tin_sag=lambda x, y: 2.2 * np.exp(-((x - 20) ** 2 + (y - 18) ** 2) / 22),
            sign=spin((29.5, 11.1, 15), ('y', 11)), chimney=None, dish=None, up=1.23, awnings=[None, (((10.9, 9.6, 20.2), (-2.4, 9.6, 20.4), (.6, 9.2), 4.6), None), 'waves'], poles=[((21.4, -5.2, LOW), (21.4, -5.1, 9.4)), ((14.4, 6.4, 1.4), (23, 8.6, 1.4)), ((-1.2, 18.6, 0), (-.6, 18.8, 15.4)), ((10.2, 18.4, 0), (9.6, 18.6, 14.9)), ((-5., -21.6, 1.3), (-11.8, -29.6, 1.4))],
            rubble=[(-21.4, 5.6, .9, (4., 3.), 1.5, 12), (34.4, 21, -.1, (2., 4.), 1.5, 10), (-5.2, 10.6, .9, (3, 3.4), 1.6, 9)], walls=[(14.6, -8.8, (5.2, 4.2), 1.3, 26, 2), (-13.2, -23.6, (3.2, 3.8), 1.1, 20, 1)], litter=[(18, -3, (11, 7), 16, (.8, 2.2)), (4, -14, (10, 6), 12, (.8, 2)), (-10, -6, (6, 12), 12, (.8, 2.2)), (22, 20, (1, 1), 0, (1, 2))], scraps=[(-13, -4, LOW, 20, 5.4, 3.4), (-12, 5, LOW, -40, 5, 3.2), (20, -4.5, LOW, 62, 4.4, 2.8), (35.6, 24.6, .1, 86, 4.6, 2.8)],
            planks=[((-13, 2, 1.2), (-5.6, -3, 1.3)), ((-16.5, -3.5, 1.4), (-10.5, -9.5, 1.3)), ((15, -4.6, 1.3), (23.4, -5.6, 1.4))], rolled=[(7., -28, (6.5, 4.5), 16, 0), (-2, -30.4, (7, 3.2), 9, 1), (11.6, -20.5, (2.6, 4), 8, 2), (-10.5, 24, (4, 6), 9, 2)], cables=[((-15.6, -33.4, 18.2), (-8.5, -25.5, 1.4), 4, -1.5), ((33.2, 11.0, 17.2), (23, 3.5, 1.3), 3, 1.2)])
# In ruins: the head of the tower is twisted and has tipped to one side on what is left of its legs, one of them a bare pillar; the post has gone through the arch of the hall, its sail hangs askew; the shed is folded, the tent burnt down.
RUIN = dict(HURT, ruin=True, ash=[(8, -14, 15, 11), (-12, 8, 13, 22), (24, 3, 11, 10), (-10, -22, 9, 11), (4, 26, 12, 8)], legs=[(12.3, 8, 4, 14.5), (1, -6.5, 3.6, 13), (7.9, -6.5, 1.8, 7.5), (12.3, -2., 2.4, 10.)], top=put((.6, 2.4, 0)) @ tipped(-90, 18, 7.5) @ spin((4.35, 1.5, 0), ('z', 9)), crush=corner(6.), tilt=put((-2.2, 2.8, -2.8)) @ tipped(-50, 15, 0, (4, .85, 40)), shaft=[(12.3, 5., 2.8, 35.5)], gone=[(12.3, 5., 2.8, 37)], floor=[ragged(7.4, -4., (4.6, 4.2), 3)], shutters=(0, 1, 2), holes=[(9.5, -2.5, 45.2, 3.7), (-.6, 5.5, 46.5, 2.2)], ring=[(10.2, -2.75, 44.3, 2.6)], drum=[(9.6, -2.4, 4.2, 38.)], spire=spin((4, .85, 49.), ('x', 20), ('y', 16)),
            charred=[(12.3, -6.5, 40, 6.4), (12.3, 5, 40, 3.6), (1.5, -6.5, 40, 2.4), (-3.6, 2, 40, 3.4), (10.2, -2.75, 44.3, 3.6)], strip=[(11.9, -6.2, 2.5, 0), (2.4, -6.7, 1.3, 0)], hall=[(-15.3, -14.2, 4., 1.)], hall_holes=[ragged(-19.5, -20, (3.4, 2.8), 5)], posts=(21.6, (18.2, 13.4, 17., 18.2), 18., (21., 19.6, 21.8, 21.8)), leaning=toppled(34, -2, (-.4, 2.2, 0)), walk_roof=[([(-16., -14.4, 12.45), (-16., 14.4, 12.45), (-28.1, 14.4, 13.), (-28.1, -14.4, 13.)], 6, dict(gone=(4, 10), moved={3: spin((-19, 2, 3.4), ('y', 5), ('z', 7)), 11: spin((-25, 12, 1.6), ('z', -14))}, sag=lambda x, y: 11.1 * np.clip((y + 15.5) / 21, 0, 1)))], tent='down', shed=[(33.4, 11.4, 6.5, 5), (33.4, 21.2, 5, 6.5), (18.6, 31, 6, 4)], tin_gone=(5,), tin_moved={2: spin((29, 24, 16.7), ('y', 9), ('x', 8)), 6: put((-.8, 0, 1.4)) @ spin((18, 24, 16.7), ('y', -8), ('x', 10))}, tin_sag=None,
            sunk=lambda x, y: 7.6 * np.clip(1 - np.abs((x - 33.8) * .79 + (y - 11.5) * .61) / 13, 0, 1), sign=put((0, 0, -3.4)) @ spin((23.5, 11.1, 13), ('y', 13)), chimney=put((-1.5, -2.2, -6.5)) @ spin((28.9, 26, 18), ('x', 15), ('y', -10)),
            awnings=[((( 12., -5., 20.6), (12.6, 8.2, 20.6), (2.5, .2), 11.4), {'MESH32': (11.97, 2.1, 20.66), 'MESH31': (12.72, 2.06, 15.6), 'MESH30': (13.57, 1.98, 12.05)}), (((11.2, 9.0, 18.9), (-2.8, 9.4, 18.2), (1., 9.6), 4.6), {'MESH33': (4.12, 9.17, 18.68), 'MESH34': (4.99, 13.64, 16.35), 'MESH35': (5.31, 17.18, 15.51)}), (((-3.4, -4.8, 18.6), (10.4, -4.8, 19.4), (1.7, -9.9), 4.4), {'MESH39': (3.53, -4.8, 19.18), 'MESH40': (4.18, -9.22, 16.68), 'MESH41': (4.96, -12.66, 15.71)})],
            poles=[((20, 6, 1.4), (30, 9, 1.4)), ((9.8, 18.6, 0), (9.4, 18.5, 13.6)), ((-.8, -15.1, 0), (-.9, -15., 14)), ((-5., -21.6, 1.3), (-11.8, -29.6, 1.4)), ((17, -5.4, 1.4), (26, -3, 1.4))],
            walls=[(15., -9.6, (7.6, 5.4), 1.7, 34, 4), (-12.6, -23.2, (3.8, 4.4), 1.4, 18, 2), (-10.5, 13., (5.6, 9.), 2.2, 24, 3), (-21, 4, (6.5, 7), 2.2, 14, 2)], rubble=[(33.2, 12.4, -.1, (3.8, 4.6), 3.4, 18), (34.2, 22, -.1, (2., 4.6), 2., 10), (18.6, 33, -.1, (6, 2.4), 2.2, 10), (-5.2, 10.6, .9, (3.4, 3.4), 2.4, 9), (-14.6, -33.6, .5, (3., 2.), 1.2, 9)],
            litter=[(19, -3, (12, 8), 18, (1., 2.5)), (3, -14, (11, 8), 16, (1., 2.3)), (-8, -6, (6, 14), 13, (1., 2.4)), (4, 27, (9, 6), 9, (1., 2.2)), (12, -32, (11, 7), 6, (.9, 1.8))], scraps=[(-13, -4, LOW, 20, 5.4, 3.4), (-12, 5, LOW, -40, 5, 3.2), (20, -4.5, LOW, 62, 4.8, 3), (35.6, 24.6, .1, 86, 4.6, 2.8), (33.4, 6.4, LOW, 30, 5, 3.4), (-7, -11, LOW, 75, 5.4, 3.4), (24, 7, LOW, -15, 5, 3.2), (3, 21, LOW, 30, 5, 3.4)],
            planks=[((-13, 2, 1.2), (-5.6, -3, 1.3)), ((-16.5, -3.5, 1.4), (-10.5, -9.5, 1.3)), ((15, -4.6, 1.3), (23.4, -5.6, 1.4)), ((28, 14, 9), (35, 9, 2)), ((-4, 24, 1.3), (5, 27.6, 1.3))], rolled=[(7., -28, (8, 5.4), 12, 0), (-2, -30.4, (8, 4), 7, 1), (12, -20, (3, 5), 4, 2), (-10.5, 26, (5, 6), 4, 2)], cables=[((-15.6, -33.4, 14.6), (-8.5, -25.5, 1.4), 4, -1.5)])
BURNS = {'whole': [], 'damaged': [(11.6, -5, 25, 6.), (12.4, 4, 27, 5.5), (0, -7, 23, 4.), (-15.3, -24, 14.4, 4.6), (-15.3, -18, 7, 4.5), (-21, -33, 14, 4), (-21, 0, 8, 10), (-16.4, 15, 14, 7), (21, 17, 17, 6), (33.4, 21, 13, 4.5), (16, 3, 12, 5), (-18, -17, 20, 6), (4, 12, 18, 5), (-28.5, -15, 17, 6), (26, 11, 12, 4.5), (-3.6, 4, 22, 7), (33.4, 13, 14, 3.5), (18, 11.4, 15, 4), (33.4, 29, 7, 3.5)],
         'ruin': [(12, -5, 27, 5), (-1, -8, 24, 4.5), (13, 6, 22, 5), (9, -5, 30, 4), (-15, -19, 9, 7), (-15.3, -25, 14, 5), (-20, 4, 4, 13), (-22, 24, 3, 9), (24, 20, 11, 10), (33.4, 14, 8, 9), (16, 3, 12, 7), (-19, -18, 19, 7), (4, 12, 16, 8), (4, -12, 16, 5), (-24, -33, 12, 5), (18, 11.4, 14, 5), (-28.5, -15, 15, 8), (26, 11, 7, 7), (-3.6, 4, 20, 8), (14, 30, 9, 8)]}
SOOT_ = {'damaged': (.36, .8), 'ruin': (.40, .9)}                       # how dirty the walls between the fires are, and how far the soot reaches
def make(state='whole'):
    fort, night = state.startswith('fort'), state.endswith('_night'); state = state.replace('fort', '').replace('_night', '').strip('_') or 'whole'; b = Building(mud(), state, hidden=HIDDEN[state] + HIDDEN['fort'] * fort, pages=2)
    H = dict({'whole': CALM, 'damaged': HURT, 'ruin': RUIN}[state]); H['up'] = 1.23 * (night or b.hurt); b.fort = fort; b.soot = BURNS[state]; b.look |= dict(side=.97, deep=.42, dusty=.22) | {'whole': dict(bright=.94), 'damaged': dict(bright=.94, dusty=.25), 'ruin': dict(bright=.98, dusty=.28)}[state]
    for part in (yard, tower, hall, walk, tent, shed, cloths, sale, lamps, fallen) + (fortify,) * fort: part(b, H)
    if b.hurt: burnt(b, *SOOT_[state])
    b.quality = b.quality[0], 52; lighter_pictures({'whole': (76, 69), 'damaged': (74, 59), 'ruin': (64, 46)}[state][fort]); shadow(b, H); return b
def shadow(b, H):
    """What throws the shadow: each a little inside what one sees, and where that leans or has sunk, this does too"""
    up, ruin = H['up'], H['ruin']; top = np.eye(4) if H['top'] is None else H['top']; move_ = lambda sheets, M: [Sheet(s.at @ M[:3, :3].T + M[:3, 3], s.normal @ M[:3, :3].T, s.flat, s.tri) for s in sheets]; r = lambda x0, x1, y0, y1, z0, z1, M=np.eye(4): b.cast.append(move_(solid([[(x, y, z) for x, y in box(x0, x1, y0, y1)] for z in (z0, z1)], 0), M))
    for x in (-3.3, 8.9): r(x, x + 3.1, -6.2, -3.1, -1, 14 if not ruin else 8); r(x, x + 3.1, 6.1, 9.2, -1, 14 if not ruin else 11)
    falls = H['crush'] or (lambda x, y: 0.); b.cast.append(move_(solid([[(x, y, 12.5 if not b.hurt else H['low']) for x, y in box(-3.3, 12., -6.2, 9.2)], [(x, y, 40.6 - 1.04 * falls(x, y)) for x, y in box(-3.3, 12., -6.2, 9.2)]], 0), top)); head = top if H['tilt'] is None else top @ H['tilt']; b.cast.append(move_(solid([[(*q, z) for q in six(6.3)] for z in (38, 44.4)], 0), head)); b.cast.append(move_(lathe([(40, 5.8), (45.5, 5.6), (47.3, 4.3), (48.6, 1.5), (49.2, .6), (53.4, .1)][:None if not b.hurt else 4], 6, 0), head @ put((*MID, 0), UP)))
    r(-28.6, -15.7, -32.6, -15.2, -1, 17.4 if not ruin else 15); [r(x - 1.1, x + 1.1, y - 1.1, y + 1.1, -1 if i == 2 and b.hurt else 16, np.min(z) - .2, H['leaning'] if i == 2 and b.hurt else np.eye(4)) for i, ((x, y), z) in enumerate(zip(POSTS, H['posts'])) if np.min(z) > 16.5]; sail = (-28.6, -15.6, -32.2, -15.8); torn_cast(b, [[(x, y, 21) for x, y in box(*sail)] if not ruin else [(-16.2, -29.6, 17.6), (-16.2, -16.2, 17.6), (-28., -16.2, 23.), (-23.4, -24., 19.4)]])
    if not b.hurt: r(-27.8, -16.4, -14.6, 14.6, 12.2, 12.7); [r(x - .4, x + .4, y - .7, y + .7, -1, 12.3) for x in (-18., -26.5) for y in (-14, -4.9, 4.9, 14)]
    elif ruin: torn_cast(b, [[(-27.6, -14, 12.), (-16.5, -14, 11.6), (-16.5, 5, 1.6), (-27.6, 5, 1.8)]])
    else: torn_cast(b, [[(-27.6, -14.6, 12.4), (-16., -14.6, 12.), (-15.8, 4., 1.4), (-27.2, 2.8, 1.8)], [(-27.8, 14, 12.4), (-16.2, 14, 11.9), (-16.2, .6, 5.8), (-27.8, 1.5, 6.6)]])
    if H['tent'] is None: b.cast.append(solid([[(x, y, z) for x, y in box(*q)] for q, z in (((-31.4, -15.2, 13.4, 33.2), -1), ((-30.3, -16.4, 14.5, 32.1), 18.2), ((-24, -22.6, 22.6, 24), 21.4))], 0)); b.hurt and sunk(b, lambda x, y: DENT(x, y) + .4, 5, 17, casts=[len(b.cast) - 1])
    else: b.cast.append(solid([[(x, y, z) for x, y in box(*q)] for q, z in (((-30.4, -15.6, 14.6, 32.4), -1), ((-30.4, -15.6, 14.6, 32.4), 1.1), ((-26.6, -25.4, 20., 21.2), 3.))], 0))
    n = len(b.cast); b.cast.append(solid([[(x, 11.7, -1), (x, 30.6, -1), (x, 30.6, 16.5), (x, 11.7, 18.5)] for x in (14, 33.1)], 0)); H['sunk'] and sunk(b, H['sunk'], 2.5, 15.5, casts=[n]); r(27.5, 30.3, 24.6, 27.4, 15, 21.8, np.eye(4) if H['chimney'] is None else H['chimney'])
    WAVE = [((12.3, -5.6, 19 + up), (12.3, 7.9, 19 + up), (9.8, 0), 3.5), ((11, 9.5, 19 + up), (-2.5, 9.5, 19 + up), (0, 9.6), 3.6), ((-2.6, -6.5, 19 + up), (11, -6.5, 19 + up), (0, -9.7), 3.4)]
    for a, e, o, drop in [WAVE[i] if isinstance(q, str) else q[0] for i, q in enumerate(H['awnings']) if q] + [((-15.2, -30.6, 16.6), (-15.2, -17.2, 16.6), (10.2, 0), 3.4)] * (not b.hurt): a, e, o = V(*a), V(*e), V(*o, -drop) * .96; a, e = a + (e - a) * .03, e + (a - e) * .03; torn_cast(b, [[a, e, e + o, a + o]], M=put((0, 0, -.4 - 1. * b.hurt)), thick=.3)
    if b.fort:
        inside = lambda a, e, t, h: (*(V(*a) + (V(*e) - V(*a)) * t + V(-(V(*e) - V(*a))[1], (V(*e) - V(*a))[0]) / math.dist(a, e) * 1.3), h)
        torn_cast(b, [[inside(a, e, t, h) for t, h in ((.04, 0), (.96, 0), (.88, 3.8), (.12, 3.8))] for a, e in FRONT + [((38.2, 34.4), (-39., 38.2)), ((-39., 38.2), (-39., -38.6)), ((-39., -38.6), (9.2, -38.6))]], thick=1.2)
