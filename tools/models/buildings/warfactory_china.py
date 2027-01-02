# China's war factory: a great hall with eight sides under two curved roofs of boards, one above the other, each with a railing with stars, a dark deck on top; a wide gate under an awning of sheet on two stone pillars, before it a ramp with a star in a wreath. Behind on the left the smelter with its chimney, from which a rail leads into the hall. Ahead on the left the plate on which vehicles are mended, beside it the track of the crane.
# What moves are files of their own: warfactory_china_gate.py (the two wings of the gate), warfactory_china_crane.py, warfactory_china_baskets.py (what hangs on the rail). The rail stands in ruins too, since the baskets go on.
from buildings.warfactory_china_parts import *

kinds = lambda name: {s: [f'{name}{k}{n}' for n in (('', '_s', '_n', '_ns') if not k else ('', 's', 'n', 'ns'))] for s, k in (('whole', ''), ('damaged', '_d'), ('ruin', '_e'))}
REPLACES = kinds('nbwarfact')
HIDDEN = ['FENCE', 'RAILINGS AND GR']                                    # half seen through in the game, so they have to be named. Its glow in the furnace stays
PLOT = [(-49, 58.4), (-49, -47.6), (-36.3, -61.6), (34, -61.6), (45, -51), (45, -4.5), (55.8, 5.6), (55.8, 57.8), (10, 57.8), (5.9, 49.8), (-10.4, 49.8), (-17.3, 58.4)]
HALL, FOOT_ = oblong((-29.6, 20), (-59.2, 5.6), (12.6, 10)), oblong((-30.8, 21.2), (-60.4, 6.8), (12.8, 10.2))
LOW, LOW_IN = oblong((-35.9, 25.2), (-64, 10.8), (16.2, 13)), oblong((-24, 14.7), (-54.3, 1.6), (8.5, 7.3))
UPPER, HIGH, HIGH_IN = oblong((-17.9, 8.9), (-45.4, -7.9), (6.2, 5.2)), oblong((-19.6, 10.7), (-47.7, -5.5), (6.9, 6.3)), oblong((-14.4, 5.6), (-43, -10.2), (3.5, 3.4))
MELT = X, Y = -32, 38.8                                                  # the smelter
MOUTH = (32.8, 44.6)                                                     # of the furnace, from and to along Y
# What has been hit. roof, high, melt, crown: holes (x, y, radius) in the lower and the upper roof, in those of the smelter; terrace: in the floor between the two roofs; deck: in the floor on top; through: where one looks down into the hall; walls, upper, storey, fence: where they are broken down, (x, y, radius, height); rail, top: {side: bays of the lower and the upper railing that are gone}
WOUNDS = {
    'whole': {},
    'damaged': dict(roof=[(22.5, -8, 7.6), (21.5, -55, 7), (-32, -38, 6.5)], sag=(23, -8, 21, 4.2), high=[(9.6, -16.5, 5), (.4, -6.2, 4), (-15, -44, 4)], terrace=[(13, -21, 3)], deck=[(1.4, -25.5, (4.4, 5.2))], rail={2: (4, 5), 3: (0,), 1: (1,), 6: (3,)}, top={2: (2, 3)}, melt=[(-22.5, 49.5, 4.2), (-36, 26, 3.4)], crown=[(-27.4, 33.2, 3)], fence=[(-48.5, 14, 6, 4)]),
    'ruin': dict(roof=[(19, 3.5, 9), (-31, -8, 8), (22.5, -53, 8), (-30, -56, 6)], sag=(21, 4, 34, 9.5), high=[(6.5, -9.5, 8), (9, -23, 6), (-15, -45, 5.5)], deck=[(.6, -17, (5.5, 6.5)), (-9, -38, (4, 3.6))], edge=[(6, -12, 6)], through=[(10, -3, (8, 7)), (1.5, -17, (6, 8))], walls=[(20, -7.5, 5, 21), (4, 5.6, 4, 20), (-29.6, -16, 7, 15)], upper=[(8.4, -11, 9, 33), (-3, -8.4, 5, 34)], rail={2: (3, 4, 5, 6), 3: (0, 1), 4: (0, 1), 5: (0, 1), 1: (0,), 6: (3, 4)}, top={2: (2, 3, 4), 3: (0,), 4: (0, 1), 0: (0,), 6: (1,)}, fence=[(-48.5, 6, 9, 2.5), (-48.5, 30, 5, 5), (-22, -61, 7, 3.5)])}
# Where it has burnt: (x, y, z, radius)
BURNT = {'whole': [],
         'damaged': [(21, -9, 28, 14), (21, -55, 28, 13), (-31, -38, 28, 11), (4, -27, 42.5, 8.5), (-31, 39, 31, 5), (-23, 49, 18, 9), (-34, 27, 17, 8), (30, -9, 23, 9), (24.5, -24, 2, 8), (-10.9, 37, 1.7, 9), (30, 36, 2.6, 9), (45, 54, 2, 6), (-48, 14, 6, 9), (15, 16, 1.5, 9), (40, -50, 1.5, 9), (-14, -48, 39, 8), (-30, -30, 24, 9)],
         'ruin': [(18, 3, 26, 17), (-8, 9, 28, 9), (-30, -8, 28, 14), (-31, -36, 24, 11), (22, -53, 28, 13), (21, -33, 26, 11), (4, -16, 36, 18), (-6, -38, 38, 12), (-16, -28, 38, 10), (-26, -56, 28, 9), (-35, -28, 24, 9), (-20, -50, 30, 8), (-22, 52, 6, 8), (-45, 42, 9, 7), (-26, 36, 17, 5), (38, 24, 2, 9), (31, 37, 2.6, 13), (22, 12, 2, 11), (25, -51, 20, 9), (31, -18, 2, 9), (47, -40, 2, 6), (-10, 40, 1.6, 13), (-28, -24, 15, 11), (-48, 8, 6, 12), (-20, -61, 6, 9), (36, -44, 1.5, 7), (28, -19, 2.4, 7), (27, -37, 2.4, 7), (40, 50, 2.3, 9), (-30, 15, 1.5, 9)]}
def given_way(b):
    """How far the great roof has come down at each place: towards the corner where it was hit"""
    if 'sag' not in WOUNDS[b.state]: return None
    x0, y0, r, deep = WOUNDS[b.state]['sag']; return lambda x, y: deep * np.clip(1 - np.hypot(x - x0, y - y0) / r, 0, 1) ** 1.3

# ---------------------------------------------------------------- the ground
RED_LINE = rgb(126, 62, 44)
def ground(c, signs=True):
    """An old yard: plates of unlike size, lines in old red, the plate of steel below the rail, where tanks have gone."""
    slabs(c, rgb(144, 139, 118)); lines(c, (-44, -8), (11, 22), RED_LINE, .8, .9); lines(c, (-3, 42), (-56, 52), RED_LINE, .6, .4); ticks(c, c.x + 40.8, c.y - .4, k=.6 * step(20, 19, c.y) * step(12, 13, c.y)); ticks(c, c.y - 24.4, c.x, k=.65 * band(-42, -10, c.x, .5), seed=8)
    d = np.minimum(np.maximum(np.abs(c.x + 2.2) - 5.4, np.abs(c.y - 24) - 18), np.maximum(np.abs(c.x + 6) - 9.2, np.abs(c.y - 37.4) - 5)); c.lay(step(1.3, 1.1, d), rgb(218, 212, 188)); on = step(0, -.2, d); c.lay(on, rgb(112, 116, 118), .6); c.col = c.col * (1 - .35 * on * np.exp(-(((c.y + .5) % 7 - 3.5) / .22) ** 2))[:, None]; c.lay(.5 * on * step(.5, .72, cloud(c.P, .2, 12, 2)), rgb(92, 90, 84))
    c.lay(.5 * band(20.5, 22.3, c.x, .2) * band(-50, -4, c.y, .3), DARK * 1.6)                                                  # the lower track of the gate
    for x, y, r in ((-8, 36, 9), (-31, 38, 20), (21, 12, 8), (-6, -30, 42)): c.lay(.34 * step(r * 1.25, r * .7, np.hypot(c.x - x, c.y - y) + 7 * (cloud(c.P, .2, 31, 2) - .5)), rgb(96, 82, 62))
    for i, (x, y, r) in enumerate(((13, 33, 3.6), (-21, 17, 2.6), (53.6, 22, 2.4))): oil(c, x, y, r, i + 2)
    veil(c, .68, loose=1.2)
GATE_Y = -27.3
def ramp_(c):
    """The ramp: dark red bars before the gate, the sign, rows of worn marks on both sides, two dark ways where tracks have gone"""
    slabs(c, rgb(118, 114, 102), (19, 30), 9); u = c.y - GATE_Y; ticks(c, np.abs(u) - 11.1, c.x, 2.3, k=.75 * band(31, 47, c.x, .3)); [c.lay(.9 * band(-.45, .45, d, .1) * (.6 + .4 * step(.36, .52, cloud(c.P, .4, 23, 2))) * (np.abs(u) < 14.5), RED_LINE) for d in (np.abs(u) - 14, c.x - 21.6, c.x - 30.3)]; hatch(c, band(22., 30., c.x, .15) * (np.abs(u) < 13.6), 2.9)
    c.lay(.34 * np.exp(-((np.abs(u) - 6.2) / 1.5) ** 2) * (.5 + .5 * cloud(c.P * V(.3, 1, 1), .5, 4, 2)), rgb(96, 84, 66)); q = np.hypot(u, c.x - 42.4); veil(c, .44, seed=5, loose=1.2); wreath(c, u, c.x - 42.4, 7.3, .97 - .5 * step(.6, .68, cloud(c.P, .42, 27, 3)) * step(1.5, 4.5, q), small=.41, pale=rgb(206, 192, 174), gold=rgb(222, 180, 54)); c.lay(.3 * step(7.6, 7, q) * step(.5, .66, cloud(c.P * V(.4, 1, 1), .4, 33, 3)), rgb(128, 116, 96)); c.lies += step(8.3, 7.2, q) * (.95 * step(.43, .6, cloud(c.P * V(.35, 1, 1), .3, 41, 3)) - .3)      # half covered in winter, still red in the desert
    c.glow = c.glow + LAMP * (.07 * np.exp(-((c.x - 24) / 12) ** 2 - (u / 13) ** 2))[:, None]
def plate_(c):
    """Where vehicles are mended: pale, a red line round it and rows of worn marks along that; oil"""
    slabs(c, rgb(176, 175, 164), (17, 26), 12); lines(c, (18.6, 45.4), (17.4, 60), RED_LINE, 1., .95); [ticks(c, c.x - x, c.y, 2.4, k=.8 * band(20, 57.5, c.y, .3), seed=s_) for x, s_ in ((21.6, 4), (41.9, 7))]; c.lay(.3 * step(1.5, .6, np.hypot((c.x - 31.3) / 13, (c.y - 37) / 16) + .5 * (cloud(c.P, .2, 8, 2) - .5)), rgb(150, 136, 108))
    for i, (x, y, r) in enumerate(((28, 54, 3.4), (40, 24, 2.4))): oil(c, x, y, r, i + 11)
    veil(c, .68, seed=6, loose=1.1)
def grate(c):
    """A fine dark grid over the pit, rusty and green with age"""
    u, v = (c.y - 37.2) / 2.1, (c.x - 31.3) / 1.62 + .5; c.lay(c.all, rgb(92, 86, 58), .7); c.lay(.6 * step(.48, .66, cloud(c.P, .5, 4, 2)), rgb(112, 74, 46)); hole = step(.37, .29, np.abs(u - np.floor(u + .5))) * step(.34, .25, np.abs(v - np.floor(v + .5))) * step(5.5, 5.4, np.maximum(np.abs(c.x - 31.3), np.abs(c.y - 37.2))); c.lay(hole, DARK * .5); c.lies -= .45 + .5 * hole
def track(c):
    """The rack in which the crane's wheel runs: dark, a tooth after each gap"""
    w = np.abs(c.x - 50.55); c.lay(c.all, rgb(44, 46, 50), .6); t = (c.y / 1.55) % 1; c.lay(step(1.35, 1.2, w), rgb(26, 27, 30)); tooth = step(1.25, 1.1, w) * step(.3, .38, t) * step(.9, .82, t); c.lay(tooth, rgb(124, 128, 134)); c.lay(tooth * step(.6, .75, t), rgb(66, 70, 78)); c.lay(.35 * step(.5, .7, cloud(c.P, .35, 15, 2)), rgb(70, 54, 42)); c.lies -= .5 * step(1.5, 1.3, w)
def pit(c): c.lay(c.all, DARK * .4); c.lies -= 1                         # below the grating, which has burnt out
def yard(b):
    start = len(b.pieces); dim = (lambda paint: paint) if b.state != 'ruin' else lambda paint: lambda c: (paint(c), np.multiply(c.col, .84, out=c.col)); b.slab(PLOT, 1.5, 3, dim(ground), fine=.72); b.bar((0, -43.2, 0), (0, -10.7, 0), [(-50.4, -2.5), (-50.4, -.5), (-47.6, 2.4), (-18, 2.4), (-18, -2.5)], ramp_)
    b.bar((15.3, 0, 0), (47.3, 0, 0), [(13, -2), (65.8, -2), (65.8, -.4), (63.2, 2.3), (13, 2.3)], dim(plate_), fine=.75)
    def green(c): steel(rgb(82, 108, 58), .25)(c); q = np.maximum(np.abs(c.x - 31.3), np.abs(c.y - 37.2)); joints(c, (5.8, c.x - 31.3, 2.9), (5.8, c.y - 37.2, 2.9), dark=.4, wide=.3); blotch(c, 1.15, .8, .2, 5); c.lay(band(5.9, 6.7, q, .08), rgb(226, 222, 204)); veil(c, .5, seed=7)
    b.stack(round_(31.3, 37.2, 11.6), [(1.8, 0), (2.4, .2)], green, w=.1); b.floor(area_(25.4, 37.2, 31.3, 43.1), 2.45, pit if b.state == 'ruin' else grate, fine=1.3)
    b.box((48.5, 52.6), (8.2, 50.6), (1.3, 1.75), track, w=.12, fine=1.5); leaning(b, start)
    palisade(b, [(-6.6, -61), (-36, -61), (-48.5, -47.2), (-48.5, 57.8), (-34, 57.8)][::-1], bites=WOUNDS[b.state].get('fence', ()))

# ---------------------------------------------------------------- the hall
def red_star(c, on, u, v, r): c.lay(on * step(.1, -.1, star(u, v, r)), rgb(176, 46, 34))
STONE = coursed()
def plain_wall(c): heavy(WALL_, (11, 7.6), 27, 5, .6)(c); chipped(c)
def wall(c): heavy(WALL_, (11, 7.6), 27, 5, .6)(c); chipped(c, 5.6); red_star(c, c.N[:, 1] > .8, -(c.x + 12.2), c.z - 18.6, 3.); red_star(c, c.N[:, 1] < -.8, c.x + 4.8, c.z - 20.5, 3.2)
def inside_(c): heavy(WALL_ * .42, (11, 7.6), None, 5)(c); c.lay((c.z < 7.5) * .7, rgb(96, 104, 76)); c.glow = c.glow + LAMP * (.25 * step(2, 14, c.z))[:, None]
def inside_burnt(c): c.lay(c.all, rgb(38, 32, 28), .95); blotch(c, 1.6, .6, .2, 6); c.lies -= 1; c.edge = c.edge * 0 + 9      # no light and no pale plaster behind the break: it is the blackest spot of the ruin
SHINE = V(1., .92, 0.)                                                   # the yellow light of China's houses
def frame_dark(c): lacquer(rgb(82, 62, 52))(c); c.glow = c.glow + SHINE * (.25 if np.ptp(c.a) < 9 else 0)
def frame_pale(c): c.lay(c.all, WALL_ * .74, .9); c.glow = c.glow + SHINE * .4; c.edge = c.edge * 0 + 9
def charred(c): c.lay(c.all, rgb(44, 36, 31), .95); blotch(c, 1.5, .7, .4, 6); c.edge = c.edge * 0 + 9; c.lies -= .6
def light_(side, at, wide, low, high, panes, lit=True, frame=.5, burnt=False, each=0):
    """A window that shines yellow by night, as all of China's do, and so little deep that one sees it from above; or what the fire has left of it. panes: across and up. each: in place of one large window so many small ones side by side in pale wooden screens, which are as the wall by day and shine with them by night."""
    def fill(c, u, v):
        if burnt: return hole_in(c, u, v, wide, high - low, lit)
        if not each: shuttered(c, u, v, wide, high - low, lit, SHINE); return
        w = u % (wide / each); own = wide / each; glass(c, w, v, own, high - low, panes, False); d = np.minimum(np.minimum(w, own - w) - .25 * own, np.minimum(v, high - low - v) - .21 * (high - low)); frame_ = band(-.34, .06, d, .08); screen = step(-.24, -.34, d)
        c.lay(frame_, rgb(112, 56, 44)); c.lay(screen, WALL_ * .6, .9); joints(c, (1.3, np.where(screen > .5, v, .65), 0), dark=.14, wide=.14); c.lies -= 1; c.glow = c.glow + SHINE * (bool(lit) * (1 - .45 * frame_ - .25 * screen - .5 * np.exp(-((u % own - own * (w > own / 2)) / .3) ** 2) * (each > 1)))[:, None]
    return opening(side, at, wide, low, high, fill=LIGHTS.setdefault((wide, high - low, panes, lit, burnt, each), fill), frame=frame, deep=.35 if burnt else .2 if each else .03)
LIGHTS = {}                                                              # windows that are alike share one piece of the picture, so their paint has to be the same one
def roof_(b, o, holes, edge, trim, top, r, seed=3, left=.6):
    """A roof of boards with its edge, its ridges and a border above; holes: (x, y, radius), where one sees its beams."""
    since, torn = len(b.pieces), struck(o, holes); covering(b, o, boarded(seed=seed), torn=torn); moulding(b, o, 0, edge, trim, torn=torn); moulding(b, o, 1, top, RIDGE, torn=torn)
    if holes: torn_away(b, since, [(*v_lean(b.lean, V(x, y, (o.z0 + o.z1) / 2 - (float(o.sag(x, y)) if o.sag else 0))), h) for x, y, h in holes], seed); rafters(b, o, holes, seed=seed, left=left)
    near_ = [i for i in range(o.n) if any(np.linalg.norm(o.at(i, 0, np.linspace(0, 1, 9))[:, :2] - (x, y), axis=1).min() < h for x, y, h in holes)]; hips(b, o, r, n=5 if o.sag is None else 7, corners=[i for i in range(o.n) if i not in near_])
    for i in near_:                                                      # a ridge ends where the roof does
        v = np.linspace(0, 1, 13); there = [all(np.linalg.norm(q[:2] - h[:2]) > h[2] for h in holes) for q in o.at(i, 0, v)]; cuts = np.nonzero(np.diff(np.r_[0, there, 0]))[0].reshape(-1, 2)
        for a, e in cuts:
            if e - a > 2: u = v[a:e][np.unique(np.linspace(0, e - a - 1, min(5, e - a)).astype(int))]; b.tube(o.at(i, 0, u, .18), r, RIDGE, 6, fine=.6)
def burnt_away(c, x, y, r): k = step(1.1, .55, np.hypot(c.x - x, c.y - y) / r + .9 * (cloud(c.P, .18, 9, 3) - .5)); c.lay(.92 * k, rgb(42, 35, 31)); c.lies -= k
def smoked(paint, seed=3): return lambda c: (paint(c), c.lay(.85 * step(.56, .7, cloud(c.P * V(1, 1, .6), .13, seed, 3)), rgb(40, 33, 29)), np.subtract(c.lies, .6 * step(.5, .64, cloud(c.P * V(1, 1, .6), .13, seed, 3)), out=c.lies))      # boards with black places where the fire came through
def coarser(b, since, k):
    for p in b.pieces[since:]: p.fine *= k
def burnt_floor(c): c.lay(c.all, rgb(56, 48, 42)); blotch(c, 1.4, .6, .3, 4, .8); c.lies -= 2
SUNK = {'whole': None, 'damaged': put((-18, -40, 31), turned(('y', 3), ('x', -1.4))) @ put((18, 40, -32.4)), 'ruin': put((-20, -46, 31), turned(('y', 6), ('x', -4))) @ put((20, 46, -34.4))}      # so the upper storey has given way: towards the corner that was hit
SIDES = (1, 3, 5, 7)
STILL_LIT = {(2, .11), (2, .77), (2, .89), (4, .1), (4, .32)}                 # of the hit house's upper storey, (side, how far along it): whole and bright by night. Four of them stand where the eaves above are gone or from where one plays one would not see them
def bowed(b, since, down, low, high):
    """The walls below a roof that has come down go with it, or they would look out through it: all at the height `high`, nothing below `low`"""
    for p in b.pieces[since:]:
        if len(p.places) == 1 and np.allclose(p.places[0], np.eye(4)):
            for sh in p.sheets: at = np.array(sh.at, float); at[:, 2] -= down(at[:, 0], at[:, 1]) * np.clip((at[:, 2] - low) / (high - low), 0, 1); sh.at = at
def struck_walls(b):
    """The paint of its walls when it has burnt: soot from the ground, from each window, from the gate and from the side opening"""
    d = lambda i, t: V(*HALL[i]) + (V(*HALL[(i + 1) % 8]) - V(*HALL[i])) * t; holes = [(*d(i, t), 14, 2.4 if i != 3 or b.state == 'ruin' else 1.3) for i in SIDES for t in (.3, .7)] + [(20, -43, 16, 3.5), (20, -11, 16, 3.5), (-8.5, 5.6, 10, 2.6), (-29.6, -30, 8, 5), (4, -59.2, 9, 4)]
    return burnt_wall(wall, 7.5 if b.state == 'damaged' else 12, holes, 1., 26.5)
def hall(b):
    k, w = b.state, WOUNDS[b.state]; panes = [light_(i, 16.1 * t, 3.3 if k != 'damaged' else 3.8, 9.6, 15.4, (2, 2), lit=k != 'ruin', frame=.6, burnt=b.hurt and not (k == 'damaged' and (i == 3 or (i, t) == (7, .7)))) for i in SIDES for t in (.3, .7)]
    gate_ = opening(2, 21.9, 29.4, 2.3, 22.6, deep=None); skin, trim = (struck_walls(b), charred) if b.hurt else (wall, frame_dark); since = len(b.pieces)
    if k != 'ruin': b.walls(HALL, (1, 28), 1.4, panes + [gate_], w.get('walls', ()), paint=skin, inside=inside_ if k == 'whole' else inside_burnt, trim=trim, low=2.4)
    else:                                                                # the corner that was hit is gone: what stands of its wall is broken down in steps
        b.walls([HALL[i % 8] for i in range(4, 12)], (1, 28), 2, [q._replace(side=(q.side - 4) % 8) for q in panes + [gate_] if q.side != 3], w['walls'], closed=False, paint=skin, inside=inside_burnt, trim=trim, low=2.4)
        broken_wall(b, HALL[3], HALL[4], [(0, 21), (.1, 17.2), (.22, 11), (.36, 6.4), (.58, 4.6), (.74, 8.8), (.86, 14.6), (.94, 19.5)], 1, 2.4, skin)
        bowed(b, since, given_way(b), 15, 28)
        # Behind the break: a black wall, and before it a piece of the roof that hangs down into the hall
        b.add([panel(on_wall((-2, -9, 0), (.56, .83)), area_(-24, 22, 2.4, 25))], inside_burnt, fine=.3)
        net = np.array([[(-4 + 11 * t + 9 * u, -10 - 9 * t + 13 * u, 23 - 14 * u ** 1.2 + .9 * math.sin(6 * t + 3 * u) - 2.5 * t * u) for t in np.linspace(0, 1, 6)] for u in np.linspace(0, 1, 5)]); planks_ = boarded(BOARD * .85, seed=12)
        b.add(sheet_up(net), along_(lambda c: (planks_(c), c.lay(.8 * step(.36, .6, cloud(c.P, .16, 3, 3)), rgb(34, 29, 26)), np.subtract(c.lies, .8, out=c.lies)), lambda c: (c.x - c.y) * .7, lambda c: c.z * 1.4), fine=.7)
    coarser(b, since, .85)
    b.walls([FOOT_[i % 8] for i in range(3, 11)], (-1, 6.1), 1.9, closed=False, lean=.5, paint=STONE); b.floor(oblong((-28.4, 19.4), (-58, 4.4), (12.4, 9.8)), 2.42, hall_floor if k == 'whole' else cold_floor, fine=.5); down = given_way(b)
    roof_(b, Eaves(LOW, 27.9, LOW_IN, 31.3, 1.35, 1.1, down), w.get('roof', ()), [(-.3, -1.1), (.4, -1.1), (.4, .25), (-.55, .45), (-.65, .1)] if not b.hurt else [(-.3, -1.3), (.4, -1.3), (.4, .3), (-1., .55), (-1.1, .1)], lambda c: (army(c), np.multiply(c.col, 1.15, out=c.col)), [(1.1, -.1), (.9, .5), (-.3, .5), (-.3, -.4)], .5)
    since = len(b.pieces); deck = Eaves(LOW_IN, 31.25, UPPER, 31.5, 1, 0, down); tin = waved(SHEET_ * .92); covering(b, deck, lambda c: (tin(c), veil(c, .6, np.c_[c.t * .8, c.s * .1], 8), k == 'ruin' and burnt_away(c, 11, -3, 15)), rows=2 if not down else 4, torn=struck(deck, w.get('terrace', ()))); w.get('terrace') and torn_away(b, since, [(x, y, 31.4 - float(down(x, y)), r) for x, y, r in w['terrace']]); leaning(b, since); railing_round(b, LOW_IN, (31.4, 36.2), (4, 2, 7, 2, 4, 2, 7, 2), 2.1, (0, 2, 4, 6), w.get('rail', {}))
    b.on('body', lean=SUNK[k]); crown = [light_(i, l * t, wide, 31.9, 36.5, (1, 2), frame=.3, each=2) for i, l, wide, ts in ((0, 14.4, 5.5, (.27, .73)), (2, 27.1, 6.2, (.17, .5, .83)), (4, 14.4, 5.5, (.27, .73)), (6, 27.1, 6.2, (.17, .5, .83))) for t in ts] if not b.hurt else [light_(i, l * t, *((2.3, 32.2, 35.9) if (i, t) not in STILL_LIT or k == 'ruin' else (3., 31.7, 36)), (1, 1), lit=k == 'damaged', frame=.35, burnt=(i, t) not in STILL_LIT or k == 'ruin') for i, l, ts in ((0, 14.4, (.16, .38, .62, .84)), (2, 27.1, (.11, .23, .44, .56, .77, .89)), (4, 14.4, (.1, .32, .62, .84) if k == 'damaged' else (.16, .38, .62, .84)), (6, 27.1, (.11, .23, .44, .56, .77, .89))) for t in ts]
    upper = heavy(WALL_, (13, 9), 38); b.walls(UPPER, (30.5, 38.4), 1, crown, w.get('upper', ()), paint=upper if not b.hurt else burnt_wall(upper, 31.4, (), 1 if k == 'ruin' else .9, 38), inside=DARK * 1.6, trim=trim if b.hurt else frame_pale)
    roof_(b, Eaves(HIGH, 38.4, HIGH_IN, 40., 1.15, .7), w.get('high', ()), [(-.2, -.6), (.35, -.6), (.35, .3), (-.6, .45), (-.7, .1)], RIDGE, [(.9, -.1), (.7, .45), (-.3, .45), (-.3, -.5)], .42, 5)
    holes = [ragged(x, y, r, i + 3, 13) for i, (x, y, r) in enumerate(w.get('deck', ()))]; b.floor(bitten(HIGH_IN, w['edge']) if 'edge' in w else HIGH_IN, 39.7, tar, holes); railing_round(b, HIGH_IN, (40, 44.6), (3, 1, 5, 1, 3, 1, 5, 1), 1.95, (0, 2, 4, 6), w.get('top', {})); machine(b); b.hurt and b.floor(oblong((-16.6, 7.6), (-44, -9.2), (6, 5)), 36.9, burnt_floor, [ragged(x, y, r, i + 7, 13) for i, (x, y, r) in enumerate(w.get('deck', ())) if k == 'ruin'], fine=.5); b.on('body')
    if b.hurt:                                                           # below the holes: a dark ceiling, where it has fallen in too the hall itself
        b.floor(oblong((-28.3, 18.7), (-57.9, 4.3), (12.4, 9.8)), 26.9 if k != 'ruin' else 21, burnt_floor, [ragged(x, y, r, i + 5, 13) for i, (x, y, r) in enumerate(w.get('through', ()))], fine=.5)
def hall_floor(c, lit=True): heavy(rgb(128, 116, 94), (9, 9), None, 9)(c); blotch(c, 1.1, .7, .14, 3, .9); c.lay(.8 * band(-.35, .35, np.abs(c.y + 27.3) - 12.6, .1), rgb(214, 176, 60)); c.glow = c.glow + LAMP * (.5 * lit * step(-16, 16, c.x))[:, None]; c.lies -= 1
def cold_floor(c): hall_floor(c, False); c.lay(.8 * step(.3, .6, cloud(c.P, .1, 5, 3)), rgb(40, 34, 30)); c.col = c.col * .6
def tar(c): heavy(rgb(92, 86, 72), (8.2, 8.2), None, 11)(c); blotch(c, 1.14, .78, .16, 13, .9); veil(c, .62, seed=9)
def machine(b):
    """On the deck: the fan house and its duct."""
    k = b.state; soot_ = {'whole': 1., 'damaged': .62, 'ruin': .34}[k]; zinc = steel(rgb(176, 178, 176) * soot_, .2 + .35 * b.hurt); dull = steel(rgb(138, 140, 138) * soot_, .2 + .35 * b.hurt); held = b.lean; b.on('body', lean=held if k != 'ruin' else held @ put((-5, -33, 37.6), turned(('y', 13), ('x', -9), ('z', 8))) @ put((3, 33.2, -39.7))); b.box((-6.2, .4), (-36, -30.4), (39.5, 44.8), zinc, w=.35); b.box((-6.6, .8), (-36.4, -30), (43.2, 43.9), dull, w=.12)
    def slats(c): c.lay(c.all, DARK * 1.2); c.col = c.col * (.7 + 1.3 * ridges(c.z, 1.1))[:, None]; c.lies -= 1
    [b.add([panel(on_wall(at, out), [(-w, -1.3), (w, -1.3), (w, 1.3), (-w, 1.3)])], slats) for at, out, w in (((.45, -33.2, 41.6), (1, 0), 1.9), ((-2.9, -36.05, 41.6), (0, -1), 2.2), ((-6.25, -33.2, 41.6), (-1, 0), 1.9))]
    b.on('body', lean={'whole': held, 'damaged': held @ put((-1.8, -30, 39.7), turned(('x', -11), ('z', -14))) @ put((1.8, 30, -40)), 'ruin': put((38, -4.5, 1.6), turned(('x', 4), ('z', 64))) @ put((1.8, 25, -40.1))}[k])
    b.box((-3.3, -.3), (-30.6, -19.6), (40.1, 42.3), lambda c: (zinc(c), joints(c, (2.7, c.b, 0), dark=.4, wide=.25)), w=.3); [b.box((-3.6, 0), (y - .25, y + .25), (39.6, 42.6), dull, w=.1) for y in (-28.4, -25.2, -22)]; b.on('body', lean=held)
    if k != 'ruin': b.fan((1.6, -16.5, 39.7), 1.7, None, dull)
    b.vent((-9.4, -22, 39.7), (3, 4, 1.8), 0, zinc)

# ---------------------------------------------------------------- before the gate, and where the rail goes in
def sheet_y(seed=4, base=SHEET_, sign=None):
    """Corrugated sheet whose waves follow each other along Y; sign: (x, y, radius) of the star on it."""
    def paint(c): along_(waved(base, 1.5, seed), lambda c: c.y, lambda c: c.x)(c); veil(c, .48, np.c_[c.x * .1, c.y * .8], seed + 3, 1.); sign and emblem(c, c.y - sign[1], c.x - sign[0], sign[2], on=c.N[:, 2] > .8)
    return paint
def sheet_x(c): along_(waved(SHEET_, 1.5, 9), lambda c: c.x, lambda c: c.y)(c); veil(c, .48, np.c_[c.y * .1, c.x * .8], 12, 1.)
def sheets(b, *a, **k): since = len(b.pieces); b.bar(*a, w=.12, **k); leaning(b, since)
def awning(b):
    """The sheet over the gate. Hit, its left pillar has lost its head and it hangs down there; in ruins it has come down."""
    k = b.state; paint = sheet_y(sign=(29.1, -26.5, 3.5)); dark = steel(rgb(92, 92, 90), .3)
    if k == 'whole': sheets(b, (0, -48.6, 0), (0, -4.4, 0), [(-20, 24.7), (-32.7, 23.7), (-32.7, 24.2), (-20, 25.2)], paint); [b.box((x - .4, x + .4), (-48.4, -4.6), (z - .6, z + .6), dark, w=.12) for x, z in ((31.9, 23.1), (24, 23.7))]; return
    down = (lambda x, y: 4.6 * step(-24, -4, y) * (x - 20) / 12.7 + .7 * np.exp(-((y + 33) / 4) ** 2)) if k == 'damaged' else (lambda x, y: .9 * np.sin(y * .33 + x * .2) + 1.1 * np.exp(-((y + 20) / 5) ** 2)); lean = None if k == 'damaged' else put((31.5, 4.6, 2.9), turned(('y', 4), ('x', -5), ('z', 27))) @ put((-26.3, 17.6, -24.6))
    b.on('body', lean=lean); y = np.linspace(-48.6, -4.4, 40) if k == 'damaged' else np.linspace(-30, -4.4, 24); x = np.linspace(20, 32.7, 9); U, W = np.meshgrid(x, y, indexing='ij'); net = np.stack([U, W, 25.2 - (U - 20) / 12.7 - down(U, W)], -1); since = len(b.pieces); b.add(sheet_up(net), lambda c: (c.__dict__.update(x=c.a, y=c.b), paint(c), c.__dict__.update(x=c.P[:, 0], y=c.P[:, 1]))); b.add([grid(np.stack([q, q - (0, 0, .6)]), np.broadcast_to(V(*n), (2, len(q), 3))) for q, n in ((net[-1], (1, 0, 0)), (net[:, -1], (0, 1, 0)), (net[:, 0], (0, -1, 0)))], dark, fine=.6)
    torn_away(b, since, [(31, -13, 23, 4.2), (24, -37, 25, 2.6)] if k == 'damaged' else [(33, -27, 24, 4.5)]); leaning(b, since); b.on('body')
def porch(b):
    k = b.state; awning(b); b.box((20.4, 21.9), (-48.9, -4.9), (22.85, 23.8), steel(SHEET_, .3), w=.12)                        # the upper track of the gate: it ends with the wall behind it
    for y, high in ((-46.6, 23.2), (-7.5, {'whole': 23.2, 'damaged': 19.4, 'ruin': 0}[k])):
        if not high: continue
        if k == 'ruin': b.on('body', lean=put((26.2, y, 0), turned(('y', -9), ('x', 4))) @ put((-26.2, -y, 0)))               # it leans on the hall
        b.stack(area_(26.2, 32.9, y - 3, y + 3), [(-1, 0), (14.3, .9)], STONE, w=.4); b.box((27.5, 31.6), (y - 2, y + 2), (14, 15.1), heavy(CONCRETE_, None), w=.25); b.walls(area_(28, 31.1, y - 1.6, y + 1.6), (15, 23.2 if k != 'ruin' else 20), 1.5, bites=[(31, y + 1.6, 3.6, high - 2.6)] if high < 23 else [(31, y - 1.6, 3, 16.8)] if k == 'ruin' else (), paint=plain_wall if not b.hurt else burnt_wall(plain_wall, 17, (), .9), inside=plain_wall if not b.hurt else DARK * 2); b.on('body')
    if k == 'ruin':                                                      # the front one has fallen: a stump, the shaft before it on the ramp, its head
        broken = lambda c: (STONE(c), c.lay(.5 * step(.45, .62, cloud(c.P, .25, 8, 3)), SOOT)); b.stack(area_(26.4, 32.7, -10.4, -4.6), [(-1, 0), (1.9, .2)], broken, w=.3); debris(b, (29.5, -7.4, 1.9), (2.6, 2.4), 6, (1.5, 2.9), broken, 61, .9)
        M = along((28.2, -4.6, 5.6), (39.6, -8.6, 4.6)); b.add(solid([[(x, y * w, z * w) for y, z in ((-2.9, -2.6), (2.9, -2.6), (2.9, 2.5), (-2.9, 2.5))] for x, w in ((0, .99), (11.4, .84))], .4), along_(broken, lambda c: c.b + c.c, lambda c: c.a), M); b.box((-1.7, 1.7), (-1.7, 1.7), (-3.2, 3.2), burnt_wall(plain_wall, 6, (), .7), at=[put((43.4, -12.6, 3.9), turned(('x', 84), ('z', 24)))])
    steel_ = steel(rgb(120, 122, 118), .3); b.walls([(3.4, 5), (3.4, 9.9), (-8.2, 9.9), (-8.2, 5)], (1.2, 18.6), .8, [opening(1, 5.8, 9.4, 6.9, 17.8, deep=None)], closed=False, paint=steel_, inside=DARK * 1.3); b.add([panel(on_wall((-2.4, 7.2, 0), (0, 1)), area_(-5.6, 5.6, 1.5, 18.6))], lambda c: (c.lay(c.all, DARK * .8), np.subtract(c.lies, 1, out=c.lies)), fine=.3); sheets(b, (-8.9, 0, 0), (4.1, 0, 0), [(5, 19.9), (10.9, 18.4), (10.9, 18.9), (5, 20.4)], sheet_x, **({} if k != 'ruin' else dict(at=put((1, 9, 12.4), turned(('x', -38), ('z', 12))) @ put((-1, -9, -18.6)))))

# ---------------------------------------------------------------- the smelter and the rail
def fire_(c):
    """What glows in the furnace, by day too: pale below, red above."""
    h = np.clip((c.z - 6.6) / 11, 0, 1); n = cloud(c.P, .35, 5, 2); c.lay(c.all, mix(rgb(252, 190, 66), rgb(224, 104, 26), np.clip(h * .9 + .6 * (n - .5), 0, 1))); c.col = c.col * 1.6; c.glow = c.glow + mix(V(1, .8, .36), V(1., .36, .08), h); c.lies -= 1
EDGE_R, TOP_R = [(-.2, -.8), (.3, -.8), (.3, .3), (-.5, .45), (-.6, .1)], [(.5, -.1), (.3, .3), (-.2, .3)]
def smelter(b):
    if b.state == 'ruin': return smelter_ruin(b)
    k, w = b.state, WOUNDS[b.state]; roof_(b, Eaves(round_(X, Y, 15), 16.6, round_(X, Y, 8.4), 19., 1.3, .9), w.get('melt', ()), EDGE_R, RIDGE, TOP_R, .4, 6, .5)
    b.walls(np.roll(round_(X, Y, 13), -3, 0), (-1, 17), 1.4, closed=False, lean=.9, paint=STONE);                          # open towards the furnace
    b.hurt and b.floor(round_(X, Y, 12), 15.6, burnt_floor, fine=.5)
    b.walls(round_(X, Y, 8.4), (17.5, 27.6), 1, [light_(i, 3.48, 3.9, 19.9, 25.2, (1, 2), frame=.3, each=1) for i in range(8)], w.get('storey', ()), paint=plain_wall if not b.hurt else burnt_wall(plain_wall, 19, (), .95, 27), inside=DARK * 1.6, trim=frame_pale if not b.hurt else charred)
    roof_(b, Eaves(round_(X, Y, 9.7), 27.2, round_(X, Y, 3.1), 29.6, 1.3, .7), w.get('crown', ()), EDGE_R, RIDGE, TOP_R, .36, 7)
    chimney(b); porch_ = lambda c: (heavy(WALL_ * .96, None, 20)(c), chipped(c, 4.6)); M = lambda x: on_wall((x, 38.7, 0), (1, 0))
    b.walls([(-27, 30.9), (-14.8, 30.9), (-14.8, 46.5), (-27, 46.5)], (-1, 20.6), 1.2, [opening(1, 7.8, 11.8, 6.6, 18.7, deep=None)], closed=False, paint=porch_, inside=fire_); b.walls([(-27.6, 30.2), (-14.1, 30.2), (-14.1, 47.2), (-27.6, 47.2)], (-1, 4.9), 1, closed=False, lean=.25, paint=STONE); b.add([panel(M(-20.4), [(-6.4, 6), (6.4, 6), (6.4, 19.4), (-6.4, 19.4)])], fire_, fine=.6); b.floor(area_(-21, -15, 32, 45.4), 6.5, lambda c: (fire_(c), np.multiply(c.col, .55, out=c.col)), fine=.6); frame = steel(rgb(96, 96, 94), .35)
    for y in MOUTH: b.box((-15.1, -14.2), (y - .5, y + .5), (5.6, 19.2), frame, w=.12)
    b.box((-15.1, -14.2), (32.2, 45.2), (18.5, 19.4), frame, w=.12); b.box((-15.4, -13.2), (32.2, 45.2), (5.5, 6.7), frame, w=.15); sheets(b, (0, 30.1, 0), (0, 47.2, 0), [(24, 21.9), (13.7, 20.7), (13.7, 21.2), (24, 22.4)], sheet_y(6, sign=(-18.9, 38.7, 3.5)))
def smelter_ruin(b):
    """The chimney has fallen and the house below it has given way, but both its roofs still sit on the drum of stone: sunk, askew, each field for itself, one gone from each."""
    black = lambda c: (c.lay(c.all, rgb(40, 34, 30), .95), blotch(c, 1.6, .6, .2, 6), np.subtract(c.lies, .8, out=c.lies)); stone = burnt_wall(STONE, 3.5, [(-36, 51, 9, 3, 13), (-23, 26, 9, 3, 13)], .8, 13, 9); q = round_(X, Y, 13)
    # the drum, broken down in steps below the field that is gone
    for i, tops in {3: [(0, 11.6), (.3, 12.4), (.72, 11.2)], 4: [(0, 11.4), (.25, 12), (.5, 9.6), (.72, 8.2)], 5: [(0, 7.4), (.24, 5.6), (.5, 4.4), (.72, 6.8), (.88, 9.2)], 6: [(0, 10.6), (.3, 12), (.7, 12.6)], 7: [(0, 12.6), (.5, 11.8)], 0: [(0, 12), (.4, 12.8), (.8, 11.6)], 1: [(0, 11.6), (.35, 12.6)]}.items(): broken_wall(b, q[i], q[(i + 1) % 8], tops, -1, 1.5, stone, i + 2)
    b.floor(round_(X, Y, 11.8), 4.2, black, fine=.3); debris(b, (X - 4, Y + 7, 4.2), (5, 4), 7, (2, 3.6), stone, 71, 2.5); planks_ = smoked(boarded(seed=6), 6)
    lean = put((X, Y, 15), turned(('x', -5), ('y', 4))) @ put((-X, -Y, -15)); fields(b, Eaves(round_(X, Y, 15), 13.2, round_(X, Y, 8.6), 15.9, 1.3, .5), {0: (9, 5, .6), 1: (5, -4, 0), 2: (-2, 3, -.6), 3: (13, -5, 1.1), 4: (6, 6, .3), 6: (15, -7, 1.6), 7: (4, 3, .2)}, planks_, EDGE_R, RIDGE * .9, lean)
    o = Eaves(round_(X, Y, 15), 13.2, round_(X, Y, 8.6), 15.9, 1.3, .5); sticks(b, [(o.at(5, t, .96, -.9), o.at(5, t + d, v, -1.2)) for t, d, v in ((.14, .03, .08), (.38, -.04, .5), (.64, .02, .02), (.87, .05, .36))], .36, lacquer(rgb(84, 58, 44)))
    # the upper house has sunk into it, and its roof with it
    low = put((X, Y, 17), turned(('x', -9), ('y', 5), ('z', 7))) @ put((-X, -Y, -17)); b.on('body', lean=low); b.walls(round_(X, Y, 8.2), (8, 17.3), 1, paint=burnt_wall(plain_wall, 17, (), 1.1, 20), inside=black)
    top = Eaves(round_(X, Y, 9.9), 17.6, round_(X, Y, 3.1), 20.3, 1.3, .6); hole = [(X + 5.8, Y - 3.4, 3.3)]; since = len(b.pieces); covering(b, top, smoked(boarded(seed=7), 9), torn=struck(top, hole)); moulding(b, top, 0, EDGE_R, RIDGE * .9); torn_away(b, since, [(*v_lean(low, V(hole[0][0], hole[0][1], 18.8)), 3.3)], 7); rafters(b, top, hole, gap=2.4, seed=7, left=.7); hips(b, top, .36, RIDGE * .9, corners=[0, 3, 4, 5, 6, 7])
    iron = lambda c: steel(rgb(112, 112, 110), .6)(c); b.round([(-1, 3.5), (.5, 3.5), (.5, 3.15), (1.7, 3.1), (1.7, 2.4), (-.4, 2.3), (-.4, 0)], put((X, Y, 20.1), UP), lambda c: (iron(c), c.lay(step(2.5, 2.3, np.hypot(c.b, c.c)), DARK * .6)), 14, w=.1); b.on('body')
    chimney(b)
    # the furnace: a black block, the side walls of its porch broken down towards the yard, the beam over its mouth hanging from one post
    porch_ = burnt_wall(lambda c: (heavy(WALL_ * .96, None, 20)(c), chipped(c, 4.6)), 9, (), .8, 17); b.box((-27.4, -20.7), (31.6, 45.8), (0, 15.2), black, w=.2, fine=.5)
    for a, e, tops in (((-27, 30.9), (-14.8, 30.9), [(0, 16.4), (.3, 15.2), (.55, 13), (.74, 10.2), (.88, 7.6)]), ((-14.8, 30.9), (-14.8, 46.5), [(0, 9.4), (.05, 12.4), (.1, 5.6), (.9, 9.6), (.95, 14.2)]), ((-14.8, 46.5), (-27, 46.5), [(0, 13.8), (.2, 15), (.45, 13.6), (.7, 16.2)])): broken_wall(b, a, e, tops, -1, 1.2, porch_, int(-e[0]))
    broken_wall(b, (-14.1, 30.2), (-14.1, 47.2), [(0, 4.6), (.3, 4.9), (.8, 4.4)], -1, .8, stone, 5); b.add([panel(on_wall((-20.4, 38.7, 0), (1, 0)), [(-6.4, 5), (6.4, 5), (6.4, 13.4), (-6.4, 14.2)])], fire_, fine=.6); b.floor(area_(-21, -15, 32, 45.4), 5.5, lambda c: (fire_(c), np.multiply(c.col, .45, out=c.col)), fine=.6); frame = steel(rgb(78, 76, 72), .5)
    sticks(b, [((-14.6, MOUTH[1], 5.6), (-14.9, MOUTH[1] + .3, 15.4)), ((-14.6, MOUTH[1] + .2, 14.8), (-13.9, 31.6, 7.6)), ((-15.4, 42.2, 15.4), (-21.2, 33.6, 14.9)), ((-15, 46, 14.6), (-24, 45.2, 16.3))], .55, frame)
    sheets(b, (0, -8.5, 0), (0, 8.5, 0), [(5.2, 0), (-5.2, 0), (-5.2, .45), (5.2, .45)], lambda c: (along_(waved(SHEET_ * .8, 1.5, 6), lambda c: c.a, lambda c: c.b)(c), blotch(c, 1.1, .45, .14, 8, .9), veil(c, .5, np.c_[c.x * .1, c.y * .8], 9, 1.), emblem(c, c.a - 8.5, -c.b, 3.5)), at=put((-15.6, 20.2, 2.1), turned(('x', 2), ('y', -2.5), ('z', -33))))
def chimney(b):
    def skin(c, from_=5.6, top=12.4):
        steel(rgb(124, 126, 126), .35)(c); blotch(c, 1.2, .75, .25, 9); joints(c, (3.1, c.a, 1.4), dark=.35, wide=.24); q = np.hypot(c.b, c.c); k = step(from_, from_ + .2, c.a) * step(2.35, 2.5, q); c.col = mix(c.col, ARMY, k); c.team = np.maximum(c.team, k); joints(c, (20, c.a, 9.2), dark=.25, wide=.24)
        inside = step(2.6, 2.4, q); c.lay(inside, DARK * .7); c.lies -= inside; c.col = c.col * (1 + .25 * k)[:, None]; c.lay(.35 * step(.5, .1, top - c.a - .5 * cloud(c.P, .6, 4, 2)), SOOT)
    foot = heavy(CONCRETE_ * .8, None)
    if b.state == 'ruin':                                                # two pieces of it lie before the smelter
        iron = lambda c: steel(rgb(112, 112, 110), .6)(c); lying(b, (-17.5, 54.2, 4.3), (-9.6, 48.9, 4.1), 3.05, iron, .6); lying(b, (-6.6, 47.1, 4.4), (.4, 45.2, 4.2), 3.1, army, .6); return
    b.on('body', lean=None if b.state == 'whole' else put((X, Y, 29), turned(('x', -13), ('y', 3))) @ put((-X, -Y, -29)))
    b.round([(-1.5, 3.1), (11.2, 3.05), (11.2, 3.4), (12.4, 3.4), (12.4, 2.5), (8, 2.4), (8, 0)], put((X, Y, 29), UP), skin, 16, w=.15); b.on('body'); b.round([(0, 3.9), (1., 3.7), (1.2, 3.)], put((X, Y, 28.9), UP), foot, 16, w=.1)
def rail(b):
    """White, from the furnace round a bend into the hall, held by two posts."""
    t = np.radians(np.linspace(90, 0, 6)); q = [(-20, 38.7, 15.5)] + [(-9.6 + 6.8 * math.cos(a), 31.9 + 6.8 * math.sin(a), 15.5) for a in t] + [(-2.8, 3.5, 15.5)]; b.tube(q, .5, lambda c: (steel(rgb(236, 232, 220), .15)(c)), 7)
    post_ = steel(rgb(112, 114, 112), .3)
    for (x, y), (u, v) in (((1.6, 20.4), (-2.8, 20.4)), ((.4, 41.9), (-4.9, 36.8)))[:1 if b.state == 'ruin' else 2]: b.rods([((x, y, 1), (x, y, 17.6))], .5, post_, 6); b.rods([((x, y, 17.4), (u, v, 17.4)), ((x, y, 14.6), (x + (u - x) * .6, y + (v - y) * .6, 17.3)), ((u, v, 15.4), (u, v, 17.5))], .32, post_); b.box((x - 1.1, x + 1.1), (y - 1.1, y + 1.1), (1, 2.1), heavy(CONCRETE_ * .85, None), w=.2)

# ---------------------------------------------------------------- what has fallen
def fallen(b):
    k = b.state; ruin = k == 'ruin'; pale, wood = heavy(WALL_ * .72, None), boarded(BOARD * .85); earth = rubble(rgb(146, 130, 106), (2.3, 1.7), 8)
    def baskets_(places):
        from buildings.warfactory_china_baskets import basket
        for at, turns in places: b.on('body', lean=put(at, turned(*turns)) @ put((-.6, 0, 5.3))); basket(b)
        b.on('body')
    def planks_(at, r, n, seed): g = np.random.default_rng(seed); b.add(solid([[(s * 2.6, y, z) for y, z in ((-.9, -.14), (.9, -.14), (.9, .14), (-.9, .14))] for s in (-1, 1)], .06), wood, [put((at[0] + g.uniform(-1, 1) * r[0], at[1] + g.uniform(-1, 1) * r[1], at[2] + .25 + g.uniform(0, 1.2)), turned(('x', g.uniform(-14, 14)), ('y', g.uniform(-14, 14)), ('z', g.uniform(0, 180)))) for _ in range(n)], fine=.8)
    def tiles_(heaps):
        for i, (at, r, high, n) in enumerate(heaps): high and b.heap(at, r, high, earth, seed=i, n=16 if high > 3 else 11); debris(b, at, r, int(n * .7), (1.2, 3.4), pale, i + 9, high); planks_(at, np.broadcast_to(r, 2) * .9, max(2, n // 6), i)
    if not ruin:
        tiles_([((17, 8.5, 1.5), (5.5, 4), 1.9, 18), ((27, -56, 1.5), (5.5, 4), 1.4, 13), ((-45, 14, 1.5), (3, 5), .9, 8), ((-20, 52.5, 1.5), (3.4, 2.6), .8, 8)]); baskets_([((12.5, 27, 3.9), (('x', 64), ('z', 28)))]); b.bent([(10, 3.5, 17), (17.5, -2, 17)], 3, 3.2); planks_((36, -14, 2.5), (6, 9), 6, 21); return
    debris(b, (19.5, 7, 2.4), (8, 6.5), 13, (3.4, 6.2), burnt_wall(wall, 3, (), .6), 51, 3.6); tiles_([((19.5, 6.5, 1.5), (10.5, 8.5), 4.8, 50), ((27, -55, 1.5), (6.5, 5), 2., 16), ((-43, 5, 1.5), (4.5, 8), 1.5, 14), ((-16, 51.5, 1.5), (4, 3), 1., 8), ((-30, 22, 1.5), (7, 4), 1.2, 12), ((37, 27, 2.3), (9, 8), 0, 14)]); inner = lambda c: (heavy(rgb(70, 60, 50), None)(c), np.subtract(c.lies, 2, out=c.lies)); b.heap((8, -8, 2.4), (11, 12), 10, inner, seed=4); debris(b, (8, -8, 4), (9, 10), 16, (1.6, 4), inner, 30, 8)
    baskets_([((10, 30, 4), (('x', 70), ('z', 20))), ((5, 24.5, 4.2), (('y', -96), ('z', 50)))]); beam = lacquer(rgb(92, 60, 44)); b.rods([((27, 1.5, 3), (9.5, 14.5, 6.6)), ((22, -4, 9.5), (4.5, 9, 5)), ((24.5, 9.5, 2.4), (13, 19.5, 2.9)), ((16, -9, 15), (2, 1.5, 20))], .6, beam, 5)      # they lie across the way one looks, or they are planted posts; b.bent([(8, 4.6, 12), (17, -3, 12), (20, -6, 16), (-24, 3.6, 17), (-27, -3, 17)], 3, 3.4)
    b.on('body', lean=put((8, 15, 1.9), turned(('x', -72), ('z', -24)))); crossed(b, (-6.5, 0), (6.5, 0), (0, 4.8), 2, sign=1.9); b.on('body', lean=put((29.6, -37, 2.8), turned(('x', -88), ('y', 1), ('z', 82)))); crossed(b, (-5.6, 0), (5.6, 0), (0, 4.6), 2, sign=1.7); b.on('body')

def shade(b):
    """The simple body that throws the shadow, a little inside of all walls."""
    ruin = b.state == 'ruin'; b.casts(oblong((-29, 19.4), (-58.6, 5), (12.6, 10)), (-1, 26.5)); b.casts(oblong((-42.5, -28), (-44.4, -9.4), (.1, .1)), (-1, 12)); b.casts(round_(X, Y, 11.6), (-1, 10.5 if ruin else 16.4)); b.casts(area_(-26, -19.6 if ruin else -15.4, 31.5, 45.9), (-1, 13.5 if ruin else 20.4)); b.casts(area_(-7.6, 2.8, 4, 9.3), (-1, 18))
    for y, high in ((-46.6, 23.6 if not ruin else 12), (-7.5, 1.5 if ruin else 19 if b.hurt else 23.6)): b.casts(area_(27.4, 31.7, y - 1.9, y + 1.9), (-1, high))
    b.casts(oblong((-23.4, 10 if ruin else 14.1), (-53.7, -8 if ruin else 1), (8.5, 7.3)), (26, 28.5 if ruin else 30.4)); b.casts(oblong((-16.8, 5 if ruin else 7.8), (-44.3, -20 if ruin else -9), (6, 5)), (28, 34.5 if ruin else 39)); b.casts(round_(X, Y, 7.8), (12 if ruin else 15, 17.4 if ruin else 27.4))
    if not ruin: casts_round(b, X, Y, [(27, 2.8), (41, 2.7)], 10); b.casts(area_(20.4, 32.3, -48.2, -14 if b.hurt else -4.8), (23.9, 24.4))
def lean_to(b):
    """Behind the hall: a low house under a long slope of boards."""
    b.walls([(-28, -44.6), (-43, -44.6), (-43, -9.2), (-28, -9.2)][::-1], (-1, 12.6), 1.2, closed=False, paint=STONE); s = np.linspace(0, 1, 9); v = np.linspace(0, 1, 5)
    for y, n in ((-44.6, -1), (-9.2, 1)): b.add([panel(on_wall((0, y, 0), (0, n)), np.array([(-29, 12), (-42.8, 12), (-29, 23.6)]) * (1 if n < 0 else -1, 1))], wall)
    net = np.array([[(-43.9 + 14.6 * u, -45.3 + 36.8 * t, 12.6 + 11.9 * u ** 1.12 + .7 * abs(2 * t - 1) ** 5 * (1 - u) ** 2) for t in s] for u in v]); b.add(sheet_up(net), along_(boarded(seed=8), lambda c: c.y, lambda c: (c.x + 44) * 1.3)); edge = net[0]; b.add([grid(np.stack([edge + (-.2, 0, .3), edge + (-.2, 0, -.8)]), np.broadcast_to(V(-1., 0, 0), (2, 9, 3))), grid(np.stack([edge + (-.2, 0, .3), edge + (.6, 0, .55)]), np.broadcast_to(V(0, 0, 1.), (2, 9, 3)))], RIDGE, fine=.7); [b.tube(net[:, j] + (0, 0, .1), .42, RIDGE, 5, fine=.6) for j in (0, -1)]

def make(state='whole'):
    b = Building(heavy(), state, hidden=HIDDEN, pages=2); b.soot = list(BURNT[state]); b.look |= dict(bright={'whole': .8, 'damaged': .67, 'ruin': .72}[state], side=.92, deep=.3); b.quality = (78, 70) if b.hurt else (86, 78); b.hurt and grimy(b, {'damaged': .55, 'ruin': .7}[state]); yard(b); hall(b); lean_to(b); porch(b); smelter(b); rail(b); b.hurt and fallen(b); shade(b); return b
