# China's barracks: the hall with eight sides under two roofs of red-brown boards, one above the other, each with the army's colour round its eaves, and a mast with two green banners on top; beside it the long low wing, its ridge in the army's colour, with skylights, golden horns and a red star on both gables, as on the hall behind; a covered way of sheet between them, a green awning over the door, and the yard of worn stones with the fire bowl and the rack of rifles, closed by a fence of bamboo behind.
# The men come out of the hall's door, ahead.
from buildings.barracks_china_parts import *

REPLACES = {s: [f'nbbarracks_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HIDDEN = {'whole': ['FENCE', 'NIGHT'], 'damaged': ['FENCE', 'NIGHT'], 'ruin': ['FENCE', 'NIGHT', 'PLANE04']}
EVENLY = True                                                            # snow lies on the yard as its paint says (evenly.py)
X, Y = -17.3, -24.                                                       # the middle of the hall
X0, X1, RIDGE, HALF = -29.6, 26.8, 25.3, 10.3                            # the wing: from, to, the line of its ridge, half how wide
GROUND = .9
BRIGHT = {'whole': .78, 'damaged': .82, 'ruin': .85}
# Where it has burnt: (x, y, z, radius). Fire and smoke of the game's come out of the same places.
BURNT = {'whole': [],
         'damaged': [(-20, -5, 17, 9), (-31, -17, 18, 8), (14, 23, 18, 12), (4, 33, 18, 9), (22, -13, .5, 9), (-9, -36, 20, 7), (25, 36, 10, 8), (-26, 12, 12, 8), (27, 20, 8, 7)],
         'ruin': [(-20, -5, 13, 12), (-31, -17, 16, 10), (15, 21, 8, 13), (4, 33, 15, 10), (22, -13, .5, 12), (18, -35, .5, 11), (-9, -38, 14, 10), (24, 36, 4, 9), (-18, 6, 4, 12), (-36, 20, 5, 11)]}
# Black fields on the roofs, seen from above: (x, y, radius), of the wing, of the hall's lower roof and of its upper one
FIELDS = {'whole': ([], [], []),
          'damaged': ([(5, 31, 7.5), (21, 36, 4.6), (-12, 37, 5), (-26, 29, 4.6), (4, 19, 7.5), (23, 15, 4.4), (-17, 18, 6.5), (-3, 25, 4)], [(-9, -9, 6.5), (-35, -19, 6.5), (-24, -41, 6), (-2, -36, 5.5), (0, -20, 4)], [(-20, -28, 3.8), (-8, -19, 4.4), (-27, -22, 4.2)]),
          'ruin': ([(7, 31, 6.4), (22, 34, 4.6), (18, 18, 5.4), (3, 17, 5), (-13, 31, 5.4), (-25, 35, 5.4), (-20, 16, 6.2), (-28, 23, 4.2), (-4, 38, 4)], [(-9, -8, 6.4), (-35, -19, 6.4), (-27, -40, 6), (-8, -41, 5), (1, -33, 4.4), (0, -19, 4)], [(-21, -29, 4), (-8, -18, 4.4), (-27, -21, 4), (-12, -34, 3.6)])}
# Where an edge is broken off: of the wing's roof (side, along, up, radius), of the hall's (degrees, way from its middle, radius)
TORN = {'whole': ([], [], []),
        'damaged': ([(1, .33, .0, 3.2), (1, .97, .1, 3.4), (-1, .66, .0, 3.6), (-1, .17, .0, 3.), (1, 1., .62, 2.4), (-1, .0, .55, 2.6), (-1, .98, .05, 2.8)], [(20, 19.2, 2.7), (-52, 19.2, 3.1), (-118, 19, 2.8), (207, 19.2, 3.)], [(-62, 12.6, 2.4), (150, 12.7, 2.3)]),
        'ruin': ([(1, .16, .0, 3.8), (1, .44, .0, 3.4), (1, .93, .05, 4.), (-1, .1, .0, 3.8), (-1, .36, .03, 4.2), (-1, .78, .0, 4.), (-1, .0, .62, 3.), (1, .0, .3, 2.8), (1, 1., .5, 3.)], [(18, 19, 3.), (-38, 19.2, 3.4), (-84, 18.8, 3.8), (-128, 19.2, 3.2), (206, 19, 3.6)], [(-62, 12.5, 3.), (-118, 12.7, 2.4), (150, 12.5, 2.9)])}
CLOTHS = {'whole': [(-17.25, -21.54, 39.12), (-16.77, -21.54, 36.37), (-15.81, -21.54, 33.8), (-14.8, -21.54, 31.2), (-17.25, -26.54, 39.12), (-17.08, -26.54, 36.33), (-17.04, -26.54, 33.59), (-17., -26.54, 31.)],
          'damaged': [(-11.07, -26.74, 34.21), (-10.61, -26.74, 31.63), (-9.71, -26.74, 29.21), (-8.8, -26.74, 26.8), (-11.78, -31.61, 33.23), (-11.62, -31.61, 30.61), (-11.57, -31.61, 28.04), (-11.5, -31.61, 25.4)]}
CLOTHS['ruin'] = CLOTHS['damaged']
# How the upper storey of the hall leans, all in one piece
LEAN = {'whole': np.eye(4), 'damaged': tipped((X, Y, 19), -42, 23, .9), 'ruin': tipped((X, Y, 19), -48, 28, 3.8)}
# The fence, where it is broken down: (x, y, radius, height)
FALLEN = {'whole': [(-37.5, 27.3), (-37.5, 26.2), (-19.4, 45), (-37.5, -29)], 'damaged': [(-37.5, 33), (-30, 45)], 'ruin': [(-37.5, 33), (-30, 45), (-37.5, -33)]}
GAPS = {'whole': [], 'damaged': [(-37.7, 20, 8, 3), (-37.7, -18, 7, 4), (-6, 45.2, 6, 4)], 'ruin': [(-37.7, 22, 11, 2.2), (-37.7, -16, 10, 2.4), (-5, 45.2, 9, 2.2), (-31, -45.2, 6, 3)]}

CHARRED = rgb(92, 64, 46)
def char(c): lacquer(CHARRED * .78)(c); drifts(c, .0, .6, .2)
def rubbish(c): heavy(rgb(160, 146, 120), None)(c); drifts(c, .0, .6, .2)
stones = rubble(rgb(236, 200, 142), (2.6, 1.5))
coping = heavy(rgb(206, 194, 162), None)
pole = steel(rgb(196, 190, 176), .15)


class Ours:
    """The building with what its parts ask each other: where it has burnt and how far it has come down."""
    def __init__(o, state): o.state, o.whole, o.ruin, o.fires = state, state == 'whole', state == 'ruin', BURNT[state]
    def snow(o, c, least=.06, most=.9, size=.085, roof=None):
        """On boards and edges alike, in soft patches; where it has burnt there is none."""
        gone = 0 * c.x
        for x, y, r in ([(x, y, r) for x, y, _, r in o.fires] if roof is None else FIELDS[o.state][roof]): gone = np.maximum(gone, step(1.3, .5, np.hypot(c.x - x, c.y - y) / r + .5 * (cloud(c.P, .12, 40, 2) - .5)))
        drifts(c, least, most if o.whole else most * 1.1, size, 9, (.95 if roof is None else .72) * gone)
    def log(o, c, roof=0):
        """The boards along the edges of the roofs, grey with age where they have not burnt."""
        lacquer(LOG if o.whole else mix(LOG * .72, V(1, 1, 1) * LOG.mean(), .35))(c)
        if not o.whole: charred(c, FIELDS[o.state][roof], .9); k = step(.46, .58, cloud(c.P, .14, 31, 3)); c.lay(.94 * k, mix(BLACK, CINDER, .6 * step(.5, .7, cloud(c.P, .7, 6, 2)))); c.bare = np.maximum(c.bare, np.maximum(k, .5)); c.lies -= .5 * k
        o.snow(c, roof=roof)
    def edge(o, holes=(), roof=0): return ripped(lambda c: o.log(c, roof), holes, CHARRED)
    def melted(o, c):
        for x, y, z, r in o.fires: c.lies -= .95 * step(1.25, .5, np.linalg.norm(c.P - V(x, y, z), axis=1) / r + .5 * (cloud(c.P, .15, 40, 2) - .5))
    def plaster(o, top):
        def paint(c): heavy(PALE, None, top, 5, .3)(c); pitted(c, .8, 5); o.melted(c); o.whole or (c.lay(.55 * step(.48, .7, cloud(c.P, .12, 37, 3)), SOOT * 1.5), c.lay(.85 * (c.N[:, 2] > .7), BLACK * 1.5))
        return paint
    def smoked(o, c): c.lay(.6 * step(.5, .68, cloud(c.P, .15, 44, 3)), SOOT * 1.4); o.melted(c)
    def boards(o, wide=1.7, batten=None, roof=0):
        deck_ = decking(WOOD_ROOF if o.whole else rgb(162, 119, 86), wide, batten if o.whole or batten is None else batten * .86)
        return lambda c: (deck_(c), o.whole or (charred(c, FIELDS[o.state][roof], wide=wide), np.maximum(c.bare, .55, out=c.bare)), o.snow(c, roof=roof))
    def army(o, c):
        """As bright as the game's. Less soot lies on it, or nobody would know whose ruin it is."""
        army(c); c.col = c.col * 1.1; c.bare = np.maximum(c.bare, .55 * (not o.whole)); o.snow(c, .0, .6)
    def pane(o, side, at, black=False, wide=2.4, low=10.6, high=13.8):
        """A small hole in a thick wall, barred; yellow by night."""
        return opening(side, at, wide, low, high, deep=.12, fill=barred(wide, round(high - low, 2), not black))
def lit(path, windows):
    """The middles of those that are lit, for `halo`."""
    p = flatly(path); return [(*(p[w.side] + unit(p[(w.side + 1) % len(p)] - p[w.side]) * w.at), (w.low + w.high) / 2) for w in windows if w.fill is barred(w.wide, round(w.high - w.low, 2), True)]
DIM = men.plain(DARK * 2)
def hollow(c): c.lay(c.all, rgb(42, 36, 32)); blotch(c, 1.5, .6, .3, 4); c.bare = c.all * 1.; c.lies -= 3          # what one sees through a hole
def red_star(c, u, v, r, on): k = on * step(.08, -.08, star(u, v, r)); c.lay(k, rgb(226, 44, 34) * 1.12); c.bare = np.maximum(c.bare, .8 * k)


# ---------------------------------------------------------------- the hall
def hall(b, o):
    low, high = Brim(X, Y, (19.5, 17.4), (10.3, 20.3), 1.1, .35), Brim(X, Y, (12.9, 26.3), (.7, 29.5), 1.06, .3); wounds = {'whole': [], 'damaged': [(94, 16, 4.4), (158, 16, 3.6)], 'ruin': [(88, 16.5, 7), (62, 18.5, 4.5), (158, 16, 5)]}[b.state]; broken = wounds + TORN[b.state][1]; holes = [(*low.spot(a, q), r) for a, q, r in broken]
    gone = {'whole': [], 'damaged': [], 'ruin': [(X + 1, Y + 16, 8.5, 5)]}[b.state]; cut = [i for i in range(8) if any(abs((a - 45 * i + 180) % 360 - 180) < 22.5 + math.degrees(r / q) * 1.2 for a, q, r in broken)]; half = 15.6 * TURN
    b.walls(eight(X, Y, 16.5), (-2, 8.4), 1.3, lean=.5, paint=lambda c: (stones(c), o.whole or o.smoked(c)), bites=gone); since = b.now(); PAIR = 1.9
    door_ = opening(0, 16.5 * TURN, 8.4, GROUND, 14.3, deep=2.4, frame=.7, fill=lambda c, u, v: (c.lay(c.all, rgb(40, 34, 30)), np.add(c.glow, V(1., .8, .45) * (.34 * np.exp(-(v / 9) ** 2))[:, None], out=c.glow), np.subtract(c.lies, 1, out=c.lies)))
    panes = [o.pane(i, half + .3 + q, black=b.hurt and i not in (7, 4) and not (o.ruin and i == 1 and q > 0), low=10.2, high=13.4) for i in (1, 3, 4, 5, 7) for q in (-PAIR, PAIR)]; n_, t_ = side_of(6)
    def wall(c): o.plaster(17.5)(c); red_star(c, (c.P - V(X, Y, 0)) @ t_, c.z - 12.9, 2.5, c.N @ n_ > .9); halo(c, lit(eight(X, Y, 15.9), panes))
    b.walls(eight(X, Y, 15.9), (8.2, 17.8), 1.1, panes, gone, paint=wall, inside=DIM)
    beam_round(b, eight(X, Y, 16.5), (8., 8.9), 1.2, coping, gone); first = len(b.pieces)
    edge = o.edge(holes, 1); tiles_on(b, low, ripped(radial(low, o.boards(roof=1)), holes), rows=3, n=4, torn=cut, net=(5, 10)); moulding(b, low, 19.5, [(0, -.75), (.05, .25), (-.65, .4), (-.7, .1)], ripped(o.army, holes, CHARRED) if o.whole else edge, n=4, torn=cut); moulding(b, low, 18.85, [(.05, .2), (-.1, .8), (-1.35, .85), (-1.5, .05)], edge, n=4, torn=cut); moulding(b, low, 10.3, [(1.3, -.2), (1.2, .5), (-.4, .6)], edge, n=2); hips(b, low, .3, edge, tip=.1); holes and pierce(b, first, holes)
    if b.hurt: b.floor(eight(X, Y, 15), 9 if not o.ruin else 2.4, hollow); bars(b, [(low.spot(a + e, 11, -.8), low.spot(a + e, 18.6, -.8)) for a, *_ in wounds for e in (-11, 0, 11)] + [(low.spot(a + e, 16, -.7), low.spot(a + e, 19.3, -.7)) for a, *_ in TORN[b.state][1] for e in (-3.5, 3.5)], .42, char, 4)
    if not o.ruin: lattice_door(b, on_wall((X, Y + 16.6, GROUND), (0, 1)), 6.2, 12.6, b.hurt)
    sink_at = {'damaged': ([(-38, -45, 1), (4, -45, 5.5), (4, -3, .4), (-38, -3, .4)], [(0, 1, 2), (0, 2, 3)]), 'ruin': ([(-38, -24, 0), (4, -24, 1.2), (4, -46, 12), (-38, -46, 7), (4, -3, 3), (-38, -3, 1)], [(0, 1, 2), (0, 2, 3), (0, 4, 1), (0, 5, 4)])}
    if b.hurt: give_way(b, since, folded(*sink_at[b.state]), 11 if not o.ruin else 9, 17.4, DIM)
    # The upper storey: hit, it leans as one piece
    lean = LEAN[b.state]; b.on('body', lean=lean); half = 10.6 * TURN; wound_ = [(*high.spot(a, q), r) for a, q, r in ([] if not o.ruin else [(30, 9, 4.2)]) + TORN[b.state][2]]
    panes = [o.pane(i, half + q, o.ruin and i < 6 or b.hurt and i == 0, low=20.8, high=24.) for i in (0, 2, 4, 6) for q in (-1.75, 1.75)]; spots = [(lean @ (*q, 1))[:3] for q in lit(eight(X, Y, 10.6), panes)]
    b.walls(eight(X, Y, 10.6), (14.5, 26.8), 1., panes, paint=lambda c: (o.plaster(26)(c), halo(c, spots)), inside=DIM)
    first = len(b.pieces); cut = {'whole': (), 'damaged': (3, 6, 7), 'ruin': (0, 1, 3, 5, 6, 7)}[b.state]; wound_ = [(*(lean @ (*p, 1))[:3], r) for *p, r in wound_]
    edge = o.edge(wound_, 2); tiles_on(b, high, ripped(radial(high, o.boards(1.7, roof=2)), wound_), rows=3, n=4, torn=cut); moulding(b, high, 12.9, [(0, -.75), (.05, .25), (-.65, .4), (-.7, .1)], ripped(o.army, wound_, CHARRED), n=4, torn=cut); moulding(b, high, 12.25, [(.05, .2), (-.1, .75), (-1.2, .8), (-1.35, .05)], edge, n=4, torn=cut); hips(b, high, .2, edge, tip=.1); wound_ and pierce(b, first, wound_)
    if wound_: b.floor(eight(X, Y, 10), 26.1, hollow)
    b.round([(-.3, 1.5), (.5, 1.4), (.9, .9), (1., 0)], put((X, Y, 29.3), UP), edge, 10, w=.12); b.on('body')
    # Door, step, awning
    at = X + 15.4; b.stack(area_(at - 1, 10.6, -31.8, -16.2), [(.2, 0), (1.5, .2)], lambda c: (heavy(rgb(176, 162, 132), (5.4, 5.2))(c), o.melted(c), mat(c, 5.6, Y, (2.4, 4.4))), w=.25)
    b.walls([(at, Y - 5), (at + 1.6, Y - 5), (at + 1.6, Y + 5), (at, Y + 5)], (0, 15.3), .9, [door_._replace(side=1, at=5, deep=.4)], closed=False, paint=steel(rgb(150, 146, 134), .3), trim=steel(rgb(178, 172, 156), .2))
    leaf = lambda c: (steel(rgb(96, 122, 72), .3)(c), c.lay(.8 * step(.5, .36, np.minimum(np.minimum(c.a, 4 - c.a), np.minimum(c.c + 6.1, 6.1 - c.c))), rgb(70, 88, 52)), c.lay(step(.3, .2, np.abs((c.c + 20) % 4 - 2)), rgb(70, 88, 52)))
    for s, turn in ((1, 86), (-1, -86 if not o.ruin else -40)): b.box((0, 4), (-.16, .16), (1.5, 13.7), lambda c: (c.__dict__.update(a=c.a + 2), leaf(c)), at=[put((at + 1.8, Y + s * 4.2, 0), turned(('z', turn)))], w=.1)
    x0, x1, y0, y1 = 3.2, 10., Y - 7.9, Y + 7.9; green = mat_green(((x0 + x1) / 2 + .2, Y), ((x1 - x0) / 2 + .2, 7.9))
    if o.whole: b.canopy([(x0, y0, 17.1), (x1, y0, 16.1), (x1, y1, 16.1), (x0, y1, 17.1)], 1., green, False, hem=.9)
    elif not o.ruin: b.canopy([(x0, y0, 16.4), (x1 - .5, y0 + .4, 15.8), (x1 - 2.4, y1 - 3, 7.2), (x0, y1, 16.)], 1.4, lambda c: (green(c), c.lay(.8 * step(.5, .66, cloud(c.P, .3, 8, 3)), SOOT * 1.4)), False, hem=.9)
    for y, tip in ((y0 + .5, 0), (y1 - .5, 0 if o.whole else 9 if not o.ruin else 24)):
        b.on('body', lean=tipped((x1 - .9, y, 1), 60, tip)); b.rod((x1 - .9, y, .2), (x1 - .9, y, 16.4), .42, pole, 7); b.box((x1 - 1.6, x1 - .2), (y - .7, y + .7), (.5, 1.9), coping, w=.15)
    b.on('body'); mast(b, o, lean)
def mast(b, o, lean):
    """The mast with the two green banners of the soldiers."""
    rest = [V(*p) for p in CLOTHS[b.state]]; top = (rest[0] + rest[4]) / 2 + (-.1, 0, .5); d = unit(rest[0] - rest[4]); foot = (lean @ (X, Y, 29, 1))[:3]; up = unit(top - foot); b.tube([foot - up, (foot + top) / 2, top + up * 1.6], [.5, .46, .38], lacquer(TIMBER * 1.5), 7); b.round([(0, .4), (.3, .75), (.9, .6), (1.1, 0)], along(top + up * 1.4, top + up * 4), GILT, 8, w=.05); b.rod(top - d * 5.2, top + d * 5.2, .32, lacquer(TIMBER * 1.5), 6)
    def cloth_(c): green = rgb(92, 114, 52); c.lay(c.all, green, .95); blotch(c, 1.12, .88, .25, 6); d_ = np.hypot(c.t, c.s - 4.1); c.lay(step(1.78, 1.66, d_), rgb(36, 36, 28)); wreath(c, c.all, c.t, 4.1 - c.s, 1.66, rgb(36, 36, 28), GILT, GILT, inner=.66, leaves=14); c.lay(step(.45, .3, np.minimum(2.15 - np.abs(c.t), 8 - c.s)), rgb(56, 70, 34)); c.lies -= .6
    for k in (0, 4): hanging(b, {**{f'BANNERB0{k // 4 * 3 + 1 + i}': rest[k + i] for i in range(3)}, None: rest[k + 3]}, 4.4, paint=cloth_)


# ---------------------------------------------------------------- the wing
e0, e1 = RIDGE - 13, RIDGE + 13                                          # how the wing's roof has come down: in front, its ridge most
DOWN = {'damaged': [(-32, e0, 0), (-32, RIDGE, 0), (-32, e1, 0), (-3, e0, 0), (-3, RIDGE, 0), (-3, e1, 0), (13, e0, 1.2), (13, RIDGE, 6), (13, e1, .4), (30, e0, 1.5), (30, RIDGE, 5.4), (30, e1, .8)],
        'ruin': [(-32, e0, 0), (-32, RIDGE, 0), (-32, e1, 0), (0, e0, .6), (-1, RIDGE, 0), (3, e1, 0), (10, e0, 7.5), (12, RIDGE, 10.5), (13, e1, 7), (30, e0, 12.4), (30, RIDGE, 17), (30, e1, 13)]}
STRIPS = [(i + p, i + q, i + r) for i in (0, 3, 6) for p, q, r in ((0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5))]
def wing(b, o):
    roof_ = Gable((X0 - 1.6, X1 + 1.7), RIDGE, (12.5, 17.3), 23.1, 1.04, .35); broken = {'whole': [], 'damaged': [(-1, .8, .42, 4.6), (1, .55, .5, 4.)], 'ruin': [(-1, .62, .5, 7), (1, .6, .4, 6), (1, .66, .85, 4.5), (-1, .9, .5, 4), (1, .22, .5, 4)]}[b.state] + TORN[b.state][0]; holes = [(*roof_.at(s, u, v), r) for s, u, v, r in broken]
    fold = None if o.whole else folded(DOWN[b.state], STRIPS); y0, y1 = RIDGE - HALF, RIDGE + HALF; foot = area_(X0 - .9, X1 + .9, y0 - .9, y1 + .9); plan = area_(X0, X1, y0, y1); grate = lambda c, u, v: (c.lay(c.all, rgb(52, 58, 62), .5), c.lay(step(.3, .2, np.abs((u + .55) % 1.1 - .55)), rgb(128, 134, 134)), np.subtract(c.lies, 1, out=c.lies))
    low = {'whole': [], 'damaged': [], 'ruin': [(24, y1 + .9, 14, 3), (25, y0 - .9, 13, 3.4), (X1 + .9, RIDGE, 12, 2.6)]}[b.state]; top = {'whole': [], 'damaged': [(X1, y0, 6.5, 10.5)], 'ruin': [(20, y1, 15, 8.4), (20, y0, 14, 8.4), (X1, RIDGE, 14, 8.3)]}[b.state]
    b.walls(foot, (-2, 7.9), 1.4, [opening(1, 5.6, 5.6, 1.9, 6.2, fill=grate, deep=.5, frame=.45)], low, paint=lambda c: (stones(c), o.whole or o.smoked(c))); beam_round(b, area_(X0 - .7, X1 + .7, y0 - .7, y1 + .7), (7.6, 8.4), 1.3, lambda c: (coping(c), o.snow(c)), low); since = b.now()
    dark = lambda at: b.hurt and (X1 - 32 if not o.ruin else X1 - 40) < at; pairs = (5.2, 15., 27, 38, 49)
    windows = [o.pane(2, a + q, dark(X1 - a) and a != 15.) for a in pairs for q in (-1.9, 1.9)] + [o.pane(0, a + q, dark(X0 + a)) for a in (23, 33, 43, 52) for q in (-1.9, 1.9)] + [o.pane(1, a, b.hurt and a < 9) for a in (2.3, 5.7, 14.9, 18.3)] + [o.pane(3, a) for a in (2.3, 5.7, 14.9, 18.3)]; shine = lit(plan, windows)
    def signs(c): front = c.N[:, 0] > .7; red_star(c, (c.y - RIDGE) * np.sign(c.N[:, 0]), c.z - np.where(front & (not o.whole), 11.3, 12.6), 2.75, np.abs(c.N[:, 0]) > .7)
    def wall(c): o.plaster(17)(c); signs(c); halo(c, shine)
    b.walls(plan, (7.9, 17.5), 1.1, windows, top, paint=wall, inside=DIM)
    lattice_door(b, on_wall((-18.4, y0 - 1., GROUND), (0, -1)) @ put(turn=turned(('z', 0 if not o.ruin else 7), ('y', 0 if o.whole else -4))), 6.2, 12.6, b.hurt)
    ends = [(s * 12.1 * (1 - v), 17.1 + 5.6 * v) for s, v in ((1, .15), (1, .55), (1, .98), (-1, .98), (-1, .55), (-1, .15))]; line = [(-HALF, 17.3), (HALF, 17.3), *ends]; b.add([panel(on_wall((X1, RIDGE, 0), (1, 0)), line)], lambda c: (o.plaster(22)(c), signs(c))) if not o.ruin else None; b.add([panel(on_wall((X0, RIDGE, 0), (-1, 0)), line)], o.plaster(22))
    start = len(b.pieces); n = 11 if o.whole else 21; gable_roof(b, roof_, ripped(o.boards(2.9, rgb(206, 148, 104)), holes), o.edge(holes), n, 5 if o.whole else 8); holes and pierce(b, start, holes)
    def gilt(c):
        c.lay(c.all, GILT, .5); blotch(c, 1.06, .88, .3, 4)
        if not o.whole: c.lay(.95 * step(.26, .46, cloud(c.P, .33, 12, 3)), BLACK * 1.15); c.bare = c.all * 1.; c.lies -= .6
    gold = lambda e, s: horn(b, (X1 + .9 if e > 0 else X0 - .8, RIDGE + s * 12.1, 17.3), (0, s), 3.1, 1.5, .8, gilt); [gold(e, s) for e in (1, -1) for s in (1, -1) if o.whole or (e, s) != (1, -1) and not (o.ruin and (e, s) == (-1, -1))]; [horn(b, (x, RIDGE, 23.4), (e, 0), 3, 1.7, .8, gilt) for x, e in ((X1 + 1.5, 1), (X0 - 1.4, -1)) if o.whole or e < 0]
    if b.hurt:
        give_way(b, since, fold, 10.5 if not o.ruin else 8, 17.3, DIM)
        for s in (1, -1): rafters(b, roof_, s, (.44, .52, .6, .68, .76, .84) if not o.ruin else (.2, .28, .5, .56, .62, .68, .74, .9), paint=char, fold=fold)
        b.floor(area_(X0 + 1, X1 - 1, y0 + 1, y1 - 1), 8.6 if not o.ruin else 2, hollow)
    line = [X0 - 2, *([] if o.whole else [DOWN[b.state][i][0] for i in (4, 7)]), X1 + 2.1]; top_ = lambda x: (x, RIDGE, 23. - (0 if o.whole else down_at(fold, x, RIDGE)))
    for x, e in zip(line, line[1:]): b.bar(top_(x), top_(e), [(-.75, 0), (.75, 0), (.6, .8), (-.6, .8)], o.army, w=.18)
    places = [(s, u) for s in (1, -1) for u in (.19, .5, .81)]; places = [(i, p) for i, p in enumerate(places) if not any(s == p[0] and math.dist(roof_.at(*p, .5), roof_.at(s, u, v)) < r + 2 for s, u, v, r in broken)]; at = [slope_at(roof_, *p, .5) for _, p in places]; skylights(b, at if o.whole else [settled(fold, M) for M in at], black=[k for k, (i, _) in enumerate(places) if b.hurt and (o.ruin or i not in (0, 3))], frame=lacquer(rgb(198, 168, 138)) if o.whole else lambda c: (lacquer(rgb(150, 130, 112))(c), c.lay(.9 * step(.44, .58, cloud(c.P, .3, 14, 3)), BLACK * 1.2), o.snow(c, .0, .6, roof=0)))
def flags(b, o):
    """The red flags on the ridge, each on its pole. Of the ruin's front one only the cloth is left, in the yard."""
    red = guidon(2.9, 6.3); hanging(b, {'BANNERB12': (-31.91, 25.88, 33.28), 'BANNERB10': (-31.85, 26.02, 31.17), 'BANNERB11': (-31.82, 26.1, 29.09), None: (-31.8, 26.1, 27.)}, 2.9, (-1, .36), red); b.rod((-30.3, RIDGE, 22), (-30.3, RIDGE, 34), .36, pole, 7)
    if o.whole: hanging(b, {'BANNERB09': (26.4, 25.84, 33.28), 'BANNERB07': (26.46, 25.95, 31.17), 'BANNERB08': (26.38, 25.77, 29.1), None: (26.4, 25.7, 27.)}, 2.9, (-1, .36), red); b.rod((27.9, RIDGE, 22), (27.9, RIDGE, 34), .36, pole, 7)
    elif not o.ruin: hanging(b, {'BANNERB09': (29.05, 18.45, 21.7), 'BANNERB07': (29.13, 18.55, 19.59), 'BANNERB08': (29.01, 18.39, 17.52), None: (29., 18.4, 15.4)}, 2.9, (.5, 1), red); b.rod((27.4, 26, 15.8), (29.3, 17, 22.9), .36, pole, 7)
    else: M = put((31, 9, 1.5), turned(('y', -6), ('x', 9), ('z', 28))); q = np.array([[(x, y, .35 * math.sin(x * 1.3 + y)) for x in np.linspace(-3.2, 3.2, 7)] for y in (-1.5, 0, 1.5)]); b.add(sheet_up(q), lambda c: (c.__dict__.update(t=c.b, s=c.a + 3.2), red(c)), M, fine=1.2); b.rod((26.8, 12, 1.2), (36.3, 6.2, 1.5), .36, pole, 7)
def way(b, o):
    """The covered way between hall and wing: corrugated sheet on posts."""
    x0, x1, y0, y1 = -24.6, -12.3, -5.6, 13.4; grey = rgb(164, 158, 150)
    def sheet(c): steel(grey, .25)(c); up = np.abs(c.LN[:, 2]) > .7; c.col = c.col * (1 - ((.4) * (1 - ridges(c.b, 1.95))) * up)[:, None]; joints(c, (6.4, c.a, 0), dark=.25, wide=.16); o.snow(c, .35, .95); o.whole or (c.lay(.9 * step(.46, .58, cloud(c.P, .17, 15, 3)), mix(BLACK, CINDER, .7 * step(.5, .7, cloud(c.P, .7, 6, 2)))))
    if not o.ruin:
        holes = [] if o.whole else [ragged(-4, 4.5, (3.6, 2.8), 3, 12, .5)]; b.on('body', lean=put(((x0 + x1) / 2, 0, 15.6), turned(('y', 2 if o.whole else 6), ('x', 0 if o.whole else 2)))); w = (x1 - x0) / 2; b.add([panel(np.eye(4), area_(-w, w, y0, y1), holes), rim(np.eye(4), area_(-w, w, y0, y1), .5)], sheet); b.on('body')
        b.box((x1 - .8, x1 - .1), (y0, y1), (14.2, 15.1), char, w=.15)
    else:
        for at, turn, wide, long in (((-17.4, 1, 7.6), (('x', -47), ('z', 6)), 5.6, 7.6), ((-22, 9, 4.), (('x', 16), ('y', -12), ('z', -14)), 4, 5)): b.add([panel(put(at, turned(*turn)), bitten(area_(-wide, wide, -long, long), [(wide, long, 4), (-wide, -long * .2, 2.6)], 4)) ], sheet)
    for n, y in enumerate((-4.9, 4, 12.6)): tip = 0 if o.whole else (5, 0, 3)[n] if not o.ruin else (18, 30, 9)[n]; b.on('body', lean=tipped((x1 - .5, y, 1), 250 - 90 * n, tip)); b.rod((x1 - .5, y, .2), (x1 - .5, y, 14.6 if not o.ruin else (12, 8, 13)[n]), .44, pole, 7)
    b.on('body')


# ---------------------------------------------------------------- the yard
def ground(o):
    stone = flagstones()
    def paint(c):
        stone(c); c.col = c.col * .88; ring = np.max([(c.x - X) * n[0] + (c.y - Y) * n[1] for n in (side_of(i)[0] for i in range(8))], 0) - 16.4; box = np.maximum(np.maximum(X0 - 1 - c.x, c.x - X1 - 1), np.abs(c.y - RIDGE) - HALF - 1); near = np.minimum(np.minimum(ring, box), np.minimum(c.x + 37.5, 9. * (c.x > -1) + 45 - c.y))
        soft_ = cloud(c.P, .1, 31, 2) - .5; drifts(c, .12, .92, .07, 3, .75 * step(7, .5, near + 5 * soft_)); c.lies += .55 * step(9, 0, np.minimum(38.6 - np.abs(c.x), 46.4 - np.abs(c.y)) + 9 * soft_) * step(0, 5, near)
        c.lay(.62 * step(6, .4, near + 4 * (cloud(c.P, .16, 31, 2) - .5)), rgb(74, 62, 42)); c.lay(.25 * step(.56, .74, cloud(c.P, .06, 41, 2)), rgb(96, 84, 60)); o.melted(c)
        if not o.whole:
            for x, y, r, t in ((22, -13, 9, 200), (16, 11, 8, 100), (-8, -2, 8, 30), (32, 30, 7, 60)) if not o.ruin else ((22, -13, 12, 200), (18, -36, 11, 20), (14, 9, 12, 60), (-8, 2, 12, 30), (33, 28, 9, 80), (4, -38, 8, 180)): a = math.radians(t); u, v = (c.x - x) * math.cos(a) + (c.y - y) * math.sin(a), (c.y - y) * math.cos(a) - (c.x - x) * math.sin(a); ash(c, np.hypot(np.where(u > 0, u / 1.6, u), v) / r, seed=int(abs(x)) + 3)
        # Its own side is a pale stone edge as the original's, and earth where the ground falls away below it
        side = np.abs(c.N[:, 2]) < .5; c.col = mix(c.col, mix(rgb(208, 199, 178) * 1.1, rgb(174, 168, 154), step(.1, -.7, c.z + .5 * (cloud(c.P, .5, 5, 2) - .5))), side * .95)
    return paint
def yard(b, o):
    firebowl(b, 16.8, -5.5, 7., b.state, lambda c: o.snow(c, .0, .8, .14, roof=None if not o.ruin else 2))
    if not o.ruin: b.on('body', lean=tipped((19.2, -39, 1), 180, 0 if o.whole else 13)); rack(b, 19.2, -39, fallen=() if o.whole else (1, 4)); b.on('body')
    down = {'whole': [], 'damaged': [(14, -30, 20), (27, -33, 130)], 'ruin': [(12, -33, 15), (21, -31, 75), (24, -37, 160), (15, -39, 215)]}[b.state]
    if down: rifles(b, [put((x, y, 1.3), turned(('x', 90), ('z', t))) for x, y, t in down])
    if o.ruin: timber = lacquer(rgb(92, 74, 62)); bars(b, [((12, -40, 1.2), (24, -36, 2.6)), ((14, -34, 1.2), (18, -42, 5)), ((25, -41, 1), (21, -33, 1.6))], .55, timber, 4)
    canes(b, [(-1.6, 36.6), (-1.6, 45.), (-37.5, 45.), (-37.5, -45.), (-22.6, -45.)], 10.9, GAPS[b.state], FALLEN[b.state])
    banner(b, on_wall((-20, 46.1, 6.2), (0, 1)), 15, 6.2, torn=0 if o.whole else .35 if not o.ruin else .7); o.ruin or banner(b, on_wall((-38.6, 3, 6.4), (-1, 0)), 15, 5.4)
def rubble_(b, o):
    """What lies about: as much as is missing above."""
    wood, wall_ = o.boards(), heavy(rgb(206, 190, 154), None); k = 1 if not o.ruin else 1.6
    b.heap((X + 2, Y + 19, .6), (7 * k ** .4, 4.4 * k ** .5), 1.7 * k, rubbish, 2); shards(b, (X + 2, Y + 19.5, 1), (8, 5), int(10 * k), (1.2, 3.4), wood, 5, 1.2 * k); shards(b, (28.5, 18, 1), (5, 6), int(9 * k), (1.2, 3.2), wall_, 6, .6); shards(b, (-2, -39, 1), (7, 5), int(8 * k), (1.2, 3.2), wood, 7, .4 * k); shards(b, (5, 40, 1), (9, 3), int(8 * k), (1, 3), wood, 8, .3)
    litter = ((22, -14), (10, 9), (30.5, 32), (6, -35)) if not o.ruin else ((22, -14), (10, 9), (33, 32), (6, -38), (31, -36), (30, 42), (-24, 42)); [b.litter((x, y, GROUND), 7, 7, seed=i + 3) for i, (x, y) in enumerate(litter)]
    beams = [((8, 12, 1.2), (17, 6.5, 1.6)), ((-6, -40, 1.2), (3, -36, 2.4))] if not o.ruin else [((4, 11, 1.2), (16, 6, 1.8)), ((-6, -41, 1.2), (5, -36, 3)), ((27, 10, 1.1), (35, 19, 1.7)), ((28, 40, 1), (17, 42, 2)), ((-13, 3, 1.5), (-4, 8, 4))]; bars(b, beams, .5, char, 4)
    if o.ruin: b.heap((18, RIDGE, 1.5), (9, 9), 3.4, lambda c: (rubbish(c), np.subtract(c.lies, 2, out=c.lies)), 4); b.litter((20, -50, .2), (24, 5), 10, seed=21); b.litter((45, 20, .2), (6, 20), 9, seed=22)


def shade(b, o):
    """The simple body that throws the shadow, a little inside of all walls. What is broken open ends below its floor."""
    def body(rings, M=np.eye(4)): b.cast.append(solid([v_lean(M, np.array([(*p[:2], z) for p in q])) for q, z in rings], 0))
    M = LEAN[b.state]
    b.casts(eight(X, Y, 15), (-1, 16.5 if o.whole else 8.5 if not o.ruin else 2)); since = b.now(); body([(eight(X, Y, 19.2), 16.6), (eight(X, Y, 19.2), 17.1), (eight(X, Y, 10.5), 19.6)]) if not o.ruin else None
    body([(eight(X, Y, 9.9), 17), (eight(X, Y, 9.9), 26)], M); body([(eight(X, Y, 12.6), 25.5), (eight(X, Y, 12.6), 26), (eight(X, Y, 1), 28.8)], M)
    y0, y1 = RIDGE - HALF + .8, RIDGE + HALF - .8; cut = X1 - .8 if o.whole else -4; box = area_(X0 + .8, cut, y0, y1); b.casts(box, (-1, 17)); b.cast.append(solid([[(x, RIDGE + q, z) for q, z in ((-12.1, 16.4), (12.1, 16.4), (12.1, 16.8), (0, 22.4), (-12.1, 16.8))] for x in (X0 - 1.2, X1 + 1.3 if o.whole else -2)], 0))
    if not o.whole: [b.casts(area_(-4, X1 - .8, q, q + .6), (-1, (14 if not o.ruin else 6))) for q in (y0, y1 - .6)]; d = 5 if not o.ruin else 14; b.cast.append(solid([[(x, RIDGE + q, z - h) for q, z in ((-11.8, 16), (11.8, 16), (11.8, 16.5), (0, 17.4 if not o.ruin else 20), (-11.8, 16.5))] for x, h in ((-2, 0), (X1 + 1, 1. if not o.ruin else 14))], 0))
    o.ruin or b.casts(area_(-24, -12.9, -7, 14), (14.4, 14.8)); o.whole and b.casts(area_(3.4, 9.6, Y - 7.4, Y + 7.4), (15, 15.3)); b.casts(eight(16.8, -5.5, 6.6), (1, 5))
    for a, e in (((-1.8, 45.2), (-37.7, 45.2)), ((-37.7, 45.2), (-37.7, -45.2)), ((-37.7, -45.2), (-23, -45.2))):
        a, e = V(*a), V(*e); free = [all(np.linalg.norm(a + (e - a) * t - q[:2]) > q[2] * .9 for q in GAPS[b.state]) for t in np.linspace(0, 1, 41)]; cuts = np.nonzero(np.diff(np.r_[0, free, 0]))[0].reshape(-1, 2)
        for n, m in cuts:
            if m - n > 1: p, q = (a + (e - a) * t / 40 for t in (n, m - 1)); b.casts(area_(*sorted((p[0] - .2, q[0] + .2)), *sorted((p[1] - .2, q[1] + .2))), (-1, 10.6))


def make(state='whole'):
    o = Ours(state); b = Building(heavy(), state, hidden=HIDDEN[state], pages=2); b.soot = list(o.fires); b.quality = (88, 80) if o.whole else (80, 64); b.look |= dict(bright=BRIGHT[state], side=.95, deep=.3, dusty=.3 if o.whole else .4)
    b.slab(area_(-38.6, 38.6, -46.4, 46.4), GROUND, 2.5, ground(o), fine=.9); hall(b, o); wing(b, o); flags(b, o); way(b, o); yard(b, o); b.hurt and rubble_(b, o); shade(b, o); return b
