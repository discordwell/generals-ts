# The wind mill of the German maps (cbgwmill1): a low dark old house of logs with three arches on each side below a broad roof of blue tiles, at both its ends a bay that stands out; before it a deck on posts with the round tower of the mill, a brown cap and four long sails. The sails turn with the part of the game's that is called BOX03.
from houses.village_parts import *

BLUE, CAP, CREAM, TIMBER, LIME = rgb(52, 58, 71), rgb(108, 78, 54), rgb(190, 186, 150), rgb(67, 53, 47), rgb(160, 148, 145)
X0, X1, Y0, Y1, WALL, RIDGE, DECK = -12.1, 14.2, -4.4, 27.6, 13., 21.2, 14.2   # the walls of the house, their height, that of the ridge (along X at MID), of the deck
MID, TX, TY = 12.6, .9, -8.6                                             # middle of the house; of the tower
HUB = (.68, -18.3, 35.3)                                                 # about which the sails turn
# Where it is hit. tower: so many degrees it leans back over the house, where its foot stands then (y) and how far it has sunk; hub: where the sails turn then, and their own lean. Sails and tower have slid apart
WOUNDS = dict(whole={}, damaged=dict(roof=[], fires=[(6, 21, 17, 8.5), (-6, -15, 14.5, 5.5), (-3, -7, 25, 5.5), (14, 10, 9, 5)], fold=(5, 3.4), tower=(13.1, -5.6, 2.7), hub=((.7, -11.2, 34.3), 13.1), broken=(1,), torn=(200, 262, 31.4, 36.)),
              ruin=dict(roof=[(5, 22, 17.4, 5), (5.5, 6.5, 18, 3.6)], walls={0: [(8, 12, 5)], 1: [(18, 12, 6)], 2: [(18, 11, 5)]}, fires=[(2, -14.5, 14.2, 9), (5, 23, 15, 9), (6, 6, 15, 7), (-8, 16, 17, 7), (-3, -5, 25, 7), (5, 3, 21, 6), (14, 14, 8, 6)], fold=(6, 5), tower=(15.6, -2.8, 3.), hub=((.9, -11.4, 31.1), 21.2), broken=(1, 3), torn=(150, 290, 31., 39.5), crushed=1.5))

def tiled(base=BLUE, pitch=1.45, row=2.7, seed=3):
    """Tiles in rows down a slope, some paler and some browner than others. Along c.a, up c.b"""
    def paint(c):
        q = c.b / row; i = np.floor(q); f = q - i; u = c.a / pitch; j = np.floor(u); g = u - j; who = chance(i, j, seed=seed); c.lay(c.all, base, .75); c.col = c.col * (.80 + .36 * who)[:, None]; c.lay(.40 * (who > .78), rgb(104, 92, 84)); c.lay(.35 * step(.52, .72, cloud(c.P, .10, seed + 2, 3)), rgb(50, 46, 46)); c.col = c.col * ((.50 + .68 * np.sin(np.pi * g)) * (1 + .08 * step(.25, .08, f) - .16 * step(.80, 1., f)))[:, None]; c.lies += .3
    return paint
def logs(L, arches, seed=3, sill=3.9, wide=5.6):
    """A wall of dark logs, L long: arches at these places along it, below each a panel of old plaster, above them short dark posts with plaster between, boards in the gable, and where the logs end at the corners their pale heads"""
    def paint(c):
        u, v = c.a, c.b; grain = cloud(np.c_[u * .12, v * 1.3, 0 * u], 1., seed, 3); k = v / 1.5; f = k - np.floor(k); c.run = np.c_[u, v]; c.lay(c.all, TIMBER, .95); c.col = c.col * (.62 + .46 * grain + .34 * np.sin(np.pi * f) ** .7)[:, None]; old = LIME * (.74 + .5 * cloud(c.P, .5, seed + 2, 3))[:, None]; near = np.min([np.abs(u - a) for a in arches], 0)
        c.lay(.92 * step(wide / 2 + .2, wide / 2 - .1, near) * band(2.1, 3.5, v, .12), old); c.lay(.8 * band(.5, 1.1, v, .12) * step(.42, .52, cloud(np.c_[u * .3, 0 * u, 0 * u], 1., seed + 3, 2)), old); c.lay(.85 * band(10.7, 12.6, v, .12) * (np.abs((u / 1.5) % 1 - .5) < .27), old * .9)
        end = np.minimum(u, L - u); c.lay(.85 * step(3.1, 2.5, end + .9 * (men.noise(np.c_[0 * u, np.floor(v / 1.5) * 1.7, 0 * u], 1., seed) - .5)) * band(1.6, 10.2, v, .2) * step(.36, .28, np.abs(f - .5)), old * .95)
        out = np.where(v > sill + 3.2, np.hypot(near, v - sill - 3.2), near); c.lay(.7 * band(wide / 2 + .15, wide / 2 + .9, out, .12) * (v > sill) * (v < 10.6), rgb(96, 76, 66) * (.7 + .6 * (np.abs((np.arctan2(v - sill - 3.2, u) * 3.1) % 1 - .5) < .36))[:, None]); g = v > WALL - .2; c.lay(.8 * g * (np.abs((u / 1.3) % 1 - .5) < .26), rgb(112, 104, 104)); c.col = c.col * (.70 + .30 * step(-.5, 3, c.z))[:, None]; c.bare = c.all * .5
    return paint
def arch(wide, high, lit=True):
    """A dark opening with a round head, in it a post, a shelf and what nobody has cleared away; by night a weak light far inside"""
    def paint(c, u, v): c.lay(c.all, rgb(26, 23, 20), .95); c.lay(.35 * step(.5, .1, v / high) * step(.35, .65, cloud(c.P, .8, 3, 2)), rgb(78, 68, 44)); c.lay(.7 * (np.abs(u - wide * .42) < .22), rgb(74, 60, 48)); c.lay(.6 * band(high * .42, high * .42 + .35, v, .08), rgb(70, 56, 44)); c.lies -= 1; c.glow = c.glow + lit * rgb(190, 176, 96) * (.38 * np.exp(-((u / wide - .5) / .35) ** 2 - ((v / high - .25) / .4) ** 2))[:, None]
    paint.round = True; return paint
def bays(b):
    """At both ends of the house a bay stands out below the gable: half timber with crosses, on it a deck of brown boards"""
    for x, s in ((X1, 1), (X0, -1)):
        half = [(0, -5.), (3.5, -3.5), (5.3 if s > 0 else 4.9, 0), (3.5, 3.5), (0, 5.)]; plan = lambda k, z: [(x + s * (a * k - .3), MID + y * (.6 + .4 * k), z) for a, y in half][::s]; sides = [(V(*p[:2]), V(*q[:2])) for p, q in zip(plan(1, 0), plan(1, 0)[1:])]
        def skin(c, sides=sides):
            c.lay(c.all, LIME * 1.12, .95); blotch(c, 1.1, .76, .3, 4); k_ = c.z / 1.3; b.held and c.lay(.95 * (c.z < 16.4), rgb(206, 128, 48) * (.55 + .6 * chance(np.floor(k_), seed=6) - .35 * np.exp(-((np.abs(k_ % 1 - .5) - .5) / .14) ** 2))[:, None]); on = 0 * c.a; v, H = c.z - 12.2, 4.3
            for p, q in sides: d = unit(q - p); L = np.linalg.norm(q - p); at = np.abs(c.N[:, :2] @ V(d[1], -d[0])) > .9; u = (c.P[:, :2] - p) @ d; k = np.minimum(np.abs(u * H - v * L), np.abs((L - u) * H - v * L)) / math.hypot(H, L); on = np.maximum(on, at * np.maximum(step(.42, .28, k), step(.55, .40, np.minimum(np.minimum(u, L - u), np.minimum(v, H - v)))))
            c.lay(on, TIMBER * .9); c.lay(1. * (v < 0), TIMBER * .8); up = c.N[:, 2] > .8; c.lay(1. * up, rgb(96, 70, 54)); c.col = np.where(up[:, None], c.col * (.62 + .62 * chance(np.floor(c.y / 1.15), seed=5))[:, None] * (1 - .6 * np.exp(-((np.abs((c.y / 1.15) % 1 - .5) - .5) * 1.15 / .16) ** 2))[:, None], c.col); c.bare = c.all * .5; c.lies -= .2 * up
        b.add(solid([plan(.35, 10.4), plan(1, 12.2), plan(1, 16.5)], .1), skin, fine=.9)

@seasons
def make(state):
    told, state = state, plain(state); w = WOUNDS.get(state); fires = (FALLEN if w is None else w).get('fires', ()); b = House('cbgwmill1', told, logs(30, [-9]), 'BOX05,DAMAGE BITS03,DAMAGE BITS03A,OBJECT01,ROOF,SIDE' + (',BOX03' if state == 'rubble' else ''), 'SNDBG03,SNDBG04,SNDBG05,SNDBG06,SNDBG07,SNDBG1,SNDBG2', fires, 768)
    if state == 'rubble': return fallen(b)
    hit, more, holes = w.get('walls', {}), state == 'ruin', w.get('roof', ()); inner = BARK * .6 if more else None; house(b, hit, inner)
    since = b.now(); roofs(b, holes)
    if 'fold' in w: a, m = w['fold']; b.fall(since, folded([(-16, -4, 0), (18, -4, 0), (18, 32, 0), (-16, 32, 0), (-16, MID, 1), (18, MID, 1), (5, MID, a), (-5, MID, m)], [(0, 1, 6), (0, 6, 7), (0, 7, 4), (1, 5, 6), (5, 2, 6), (6, 2, 3), (6, 3, 7), (7, 3, 4)]), 13.2, 20.5)
    deck(b); tower(b, w, state); sails(b, w.get('broken', ()), at=leant(w['hub'][0], w['hub'][1], HUB) if 'hub' in w else None)
    if state != 'whole':
        for i, (x, y, rx, ry) in enumerate(((14, 20, 5, 7), (-13, 8, 4, 7), (-6, -17, 7, 5)) + ((4, 28, 9, 5), (14, 4, 5, 6), (8, -18, 6, 5)) * more): b.cinders((x, y), (rx, ry), i + 1, .7 + .6 * more); b.rubble((x, y, .2), (rx, ry), 6 + 4 * more, (tiled(), CHAR, LIME * .8, TIMBER), i + 4, (1.4, 3.2), .6 + .7 * more); b.wreck((x, y, .3), (rx, ry), 3 + 2 * more, i + 9, (3, 7), .8, (TIMBER, CHAR), 0)
    return b
def house(b, hit=None, inner=None, high=WALL, cut_=()):
    hit = hit or {}; c = [(X1, Y0), (X1, Y1), (X0, Y1), (X0, Y0)]; gable = lambda L: high if high < WALL else [(0, WALL - .6), (MID - Y0 if L > 30 else L / 2, WALL + 7.4), (L, WALL)]; A = lambda at: (at, 3.9, 5.6, 6., arch(5.6, 6.), .9)
    for i, (a, e) in enumerate(zip(c, c[1:] + c[:1])):
        L = math.dist(a, e); at = [L * k for k in ((.24, .5, .76) if i % 2 == 0 else (.235, .5, .765))] if i < 3 else []; top = gable(L) if i == 0 else gable(L) if i == 2 and high < WALL else [(0, WALL), (Y1 - MID, WALL + 7.4), (L, WALL - .6)] if i == 2 else high; b.wall(a, e, top, openings=[A(q) for q in at], paint=logs(L, at or [-9], i + 2), bites=hit.get(i, ()), inside=inner, trim=rgb(92, 72, 62), seed=i + 2)
        if b.held: M = along_wall(a, e); [b.nailed(M @ put((q, 4.2, 0)), 5.8, 5.4, 3, k + 2 * i) for k, q in enumerate(at)]
    ends = lambda c: (c.lay(c.all, TIMBER * 1.15, .9), c.lay(.9 * (np.abs(c.LN[:, 0]) > .8), rgb(150, 132, 114)), c.lay(.6 * (np.abs(c.LN[:, 0]) > .8) * step(.3, .15, np.abs(np.hypot(c.b, c.c) - .42)), rgb(96, 76, 62))); z = [q for q in np.arange(1.2, 11, 1.6) if q < high - 1]
    b.poles([((x, Y1 - 1., q), (x, Y1 + .9, q)) for x in (X0 + .5, X1 - .5) for q in z] + [((x - s, y, q + .6), (x + s * .9, y, q + .6)) for x, s in ((X0, -1), (X1, 1)) for y in (Y1 - .6,) for q in z], .72, ends, 6)
    b.beams([((x, Y1 + .12, 0), (x, Y1 + .12, min(high, 11))) for x in (X0 + 9.4, X1 - 9.4)], .8, .6, TIMBER); b.floor(box(X0, X1, Y0, Y1), .3, black, fine=.25); b.casts(box(X0 + .5, X1 - .5, Y0 + .5, Y1 - .5), (-2, 12.5)); high < WALL or bays(b)
def roofs(b, holes):
    tile = tiled(BLUE * (.72 if holes else 1.), seed=5); x0, x1 = -13.7, 15.3; R = [(x1, 30.5, 12.9), (x0, 30.5, 12.9), (x0, MID, RIDGE), (x1, MID, RIDGE)], [(x0, -2.6, 14.2), (x1, -2.6, 14.2), (x1, MID, RIDGE), (x0, MID, RIDGE)]
    for q, seed in zip(R, (1, 2)): b.slope(q, tile, holes, edges=(0, 1, 3), seed=seed, thick=.8, rim_paint=TIMBER)
    b.poles(cut((x0 - .3, MID, RIDGE + .1), (x1 + .3, MID, RIDGE + .1), holes, long=6 if holes else None), .75, tiled(BLUE * 1.1, 2.2, 9), 6)
    b.cast.append(solid([[(x, y, z) for y, z in ((-2.2, 13.4), (MID, RIDGE - .5), (30.1, 12.5))][::-1] for x in (x0 + .4, 1, x1 - .4)], 0))
def deck(b, z=DECK, bites=()):
    plan = [(-13.7, -2.2), (-13.7, -15.5), (-7.4, -21), (8.9, -21), (15.3, -15.5), (15.3, -2.2)]; tile = tiled(BLUE * (.72 if b.state == 'ruin' else 1.), seed=7); field = bitten(plan, bites) if bites else plan
    b.stack(field, [(z - 1.1, 0), (z, 0)], lambda c: (tile(c), c.lay(1. * (np.abs(c.LN[:, 2]) < .5), TIMBER)), w=.25); wood = lambda c: (c.lay(c.all, TIMBER * 1.15, .9), c.lay(.4 * step(.5, .7, cloud(c.P * V(1, 1, .2), .6, 3, 2)), LIME * .6)); P = [(-12., -14.5), (-6.6, -19.6), (8.2, -19.6), (13.6, -14.5)]
    b.beams([((x, y, -2), (x, y, z - 1)) for x, y in P], 1.5, 1.5, wood); b.beams([(((x + x_ * 3) / 4, (y + y_ * 3) / 4, z - 1.2), (x_ * .98, y_ * .98, z - 4.6)) for (x, y), (x_, y_) in ((P[0], P[1]), (P[1], P[0]), (P[2], P[3]), (P[3], P[2]), (P[1], P[2]), (P[2], P[1]))], .7, .7, wood); b.casts(plan, (z - .9, z - .2)); [b.casts([(x - .6, y - .6), (x + .6, y - .6), (x + .6, y + .6), (x - .6, y + .6)], (-1, z - 1)) for x, y in P[:4]]
def ribs(base=rgb(104, 76, 57), pale=rgb(140, 112, 82), pitch=.92, seed=7):
    """Narrow red-brown tiles in ribs that run from the top of the cap down its flat sides, each rib round, dark between two, no two alike"""
    def paint(c):
        q = c.t / pitch; i = np.floor(q); f = q - i; face = np.round(np.arctan2(c.LN[:, 1], c.LN[:, 0]) * 4 / np.pi); row = np.floor(c.s / 1.5 + .5 * chance(i, face, seed=seed)); who = chance(i, face, seed=seed + 1); each = chance(i + 31 * face, row, seed=seed + 2); c.run = np.c_[c.t, c.s]; c.lay(c.all, base, .85); c.lay(.55 * step(.55, .95, .5 * who + .5 * each), pale); c.col = c.col * (.70 + .36 * who + .24 * each)[:, None] * (.34 + .78 * np.sin(np.pi * f) ** .8)[:, None]; g = c.s / 1.5 + .5 * chance(i, face, seed=seed); g = g - np.floor(g); c.col = c.col * (1 - .30 * np.exp(-(np.minimum(g, 1 - g) * 1.5 / .14) ** 2))[:, None]; c.lay(.55 * step(.50, .72, cloud(np.c_[c.t * .30, c.s * .10, face], 1., seed + 4, 3)), rgb(62, 42, 34)); c.lies += .3 * np.sin(np.pi * f)
    return paint
def torn(paint, a0, a1, z0, z1, seed=5, mid=None):
    """A cap with tiles gone between two directions (degrees) and two heights: laths across the dark, the edge ragged"""
    def coat(c):
        paint(c); a = np.degrees(np.arctan2(c.L[:, 1] - (mid or (TX, TY))[1], c.L[:, 0] - (mid or (TX, TY))[0])) % 360; n = 1.6 * (men.noise(np.c_[c.t * .9, np.floor(c.s / 1.5), 0 * c.t], 1., seed) - .5); d = np.minimum.reduce([(a - a0) * .11, (a1 - a) * .11, c.L[:, 2] - z0, z1 - c.L[:, 2]]) + n; on = step(-.1, .1, d); lath = np.abs((c.s / 1.35) % 1 - .5) < .17; c.lay(.55 * step(-1.1, 0, d), rgb(46, 34, 28)); c.lay(on, np.where((lath & (men.noise(np.c_[c.t * .25, np.floor(c.s / 1.35), 0 * c.t], 1., seed + 2) > .36))[:, None], rgb(84, 62, 46), COAL * .5)); c.lies -= 2 * on
    return coat
def leant(to, degrees, of):
    """What stood at `of` stands at `to` and leans back so far"""
    return put(to) @ put((0, 0, 0), turned(('x', -degrees))) @ put(tuple(-q for q in of))
def lit_pane(c, u, v, wide=2.2, high=2.7):
    """A small window of the tower: by night all of it shines, bars and frame too, so that from far it is a bright point"""
    small_window(wide, high, rgb(112, 100, 82), False, (2, 2))(c, u, v); c.glow = c.glow + rgb(255, 244, 190) * (.62 + .38 * (np.minimum(np.abs(u / wide * 2 % 1 - .5), np.abs(v / high * 2 % 1 - .5)) < .36))[:, None]
def tower(b, w, state):
    hurt = state != 'whole'; angle, y, sunk = w.get('tower', (0., TY, 0.)); M = leant((TX, y, DECK - sunk), angle, (TX, TY, DECK)); b.on('body', lean=M); at = put((TX, TY, 0), UP); openings = [(t, 19.6) for t in range(0, 360, 45)] + [(t + 22, 24.6) for t in range(0, 360, 45)] + [(t, 28.6) for t in (60, 200, 320)]
    def plastered(c): c.lay(c.all, CREAM, .95); blotch(c, 1.07, .86, .12, 5); c.lay(.45 * step(17., 14, c.z + 2 * (cloud(c.P, .3, 2, 2) - .5)), rgb(126, 130, 112)); streaks(c, 30.6, .4, rgb(112, 96, 72), 9, 6); c.bare = c.all * .4
    b.round([(DECK - 3.6 * hurt - .4, 9.3), (DECK + 1.6, 8.3), (DECK + 4.2, 6.9), (DECK + 7, 6.4), (31.2, 5.9)], at, plastered, 14, w=0, fine=.95)
    for k, (t, z) in enumerate(openings):
        r = 6.9 + .05 - .07 * (z - 18); a = math.radians(t); E = put((TX + r * math.cos(a), TY + r * math.sin(a), z), np.array([(-math.sin(a), math.cos(a), 0), (0, 0, 1), (math.cos(a), math.sin(a), 0)]).T); b.add(solid([np.c_[flatly(square(2.2, 2.7)), np.full(4, h)] for h in (-.9, .18)], .0), lambda c: lit_pane(c, c.a + 1.1, c.b), E, fine=1.3)
        if b.held and k % 2 == 0 and z < 26: b.nailed(E @ put((0, .2, 0)), 2.4, 2.2, 1, k, .7)
    low = w.get('crushed', 0.); cap = ribs(); cap = torn(cap, *w['torn']) if 'torn' in w else cap; K = [(30.6, 6.5, 0), (31.3, 7.2, 0), (33.4, 7.1, 0), (36.2, 6., .2 * low), (38.9 - .6 * low, 3.3, .6 * low), (40.3 - low, .5, low)]; b.add(solid([[(TX + dx + r / .924 * math.cos(t), TY + r / .924 * math.sin(t), z) for t in np.radians(np.arange(8) * 45 + 22.5)] for z, r, dx in K], .14), cap)          # eight flat sides with edges between them
    b.hull([(0, 33.2), (5.2, 33.2), (5.2, 37), (0, 38.2)], 2.3, boards(CAP * .9, 1.1, 8, pale=rgb(150, 112, 80)), w=.15, at=[put((TX - .2, TY - 4, 0), about('z', -90))], fine=.8); nose = v_lean(M, V(HUB[0], HUB[1] + 9.2, HUB[2])[None])[0]; b.on('body'); hub, tilt = w.get('hub', (HUB, 0.)); b.pole(tuple(nose), tuple(V(*hub) + V(0, .4, 0)), .75, TIMBER, 7)
    b.cast.append([Sheet(v_lean(M, sh.at), sh.normal, sh.flat, sh.tri) for sh in solid([[(TX + r * math.cos(t), TY + r * math.sin(t), z) for t in np.radians(np.arange(8) * 45)] for z, r in ((DECK - .5, 8.4), (19, 6.1), (30.8, 5.6), (31, 6.6), (35.5, 5.6), (39.6 - low, .4))], 0)])
def sails(b, broken=(), part='BOX03', at=None):
    """Four sails crosswise, each a spar with a lattice of laths to both sides of it. at: how they have moved with the game's hub and lean as it does, or they would stagger when they turn"""
    b.on(part, lean=np.eye(4) if at is None else at); wood = lambda c: (c.lay(c.all, rgb(52, 41, 35), .9), c.lay(.35 * step(.5, .7, cloud(c.P, .5, 3, 2)), rgb(92, 76, 62)), np.subtract(c.lies, .8, out=c.lies)); R = 21.4; F = lambda k: put(HUB, np.array([(1, 0, 0), (0, 0, 1), (0, -1, 0)], float).T) @ put((0, 0, .5), about('z', 45 + 90 * k))
    spars, side, laths = [], [], []
    for k in range(4):
        L = R * (.42 if k in broken and k % 2 else .74 if k in broken else 1); M = F(k); E = lambda x, y, z=0.: tuple(v_lean(M, V(x, y, z)[None])[0]); spars.append((E(0, 0), E(L, 0))); side += [(E(4.6, y, -.1), E(L - g, y, -.1)) for y, g in ((-2.1, .0), (2.1, .0 if k not in broken else 3.))]; laths += [(E(x, -2.3, .05), E(x, 2.3, .05)) for x in np.arange(4.8, L + .1, 2.05)]
    b.beams(spars, 1.05, .8, wood); b.beams(side, .5, .36, wood); b.beams(laths, .66, .3, wood); b.round([(-.6, 1.3), (1.2, 1.2), (2.2, .4)], put(HUB, about('z', -90)), wood, 8, w=.1, fine=.6); b.on('body')

FALLEN = dict(fires=[(5.6, 22, 6, 11), (5.7, -10.5, 4, 9), (-7, 5, 4, 8), (-10, 20, 5, 7), (4, 2, 18, 7)])
def fallen(b):
    """The house is down to its arches, its roof lies in it; the deck has given way, and the tower stands askew on it with its cap torn off"""
    house(b, {0: [(4, 10, 6), (17, 9, 7)], 1: [(6, 9, 7), (22, 10, 6)], 2: [(8, 11, 7), (22, 8, 6)], 3: [(5, 9, 8), (18, 8, 7)]}, BARK * .6, 9.5); tile = tiled(BLUE * .6, seed=5)
    for q, holes, seed in (([(14, 29, 2), (-9, 30, 1.4), (-10, 16, 8), (11, 15, 9.4)], [(2, 22, 5, 5)], 1), ([(-12, 0, 2), (4, -1, 3), (8, 12, 9), (-9, 13, 7)], [(-3, 6, 5, 4)], 2), ([(5, 1, 4), (16, 3, 1.2), (15, 14, 3), (7, 12, 8)], [], 3)): b.slope(q, tile, holes, seed=seed, thick=.8, rim_paint=TIMBER)
    b.slope([(-13, -20, .9), (2, -22, 1.2), (3, -4, 5.5), (-11, -3, 4.5)], tiled(BLUE * .6, seed=7), [(-8, -15, 2, 4)], thick=1., rim_paint=TIMBER); M = put((1.4, 1.2, -.5)) @ put((0, 0, 0), turned(('x', 7), ('y', 5)))
    b.on('body', lean=M); b.round([(0, 9), (3, 8), (7, 6.8), (13.4, 6.1), (13.4, 0)], put((0, 0, 0), UP), lambda c: (c.lay(c.all, CREAM * .9, .95), blotch(c, 1.05, .82, .12, 5), c.lay(1. * (np.hypot(c.b, c.c) < 5.4) * (c.a > 5), COAL)), 14, w=.2, fine=.9); b.add(solid([[(dx + r / .924 * math.cos(t), r / .924 * math.sin(t), z) for t in np.radians(np.arange(8) * 45 + 22.5)] for z, r, dx in ((12.8, 6.5, 0), (13.5, 7.2, 0), (15.6, 7.1, 0), (18.2, 5.8, .8), (19.6, 3.4, 1.8), (20.2, .8, 2.4))], .14), torn(ribs(), 100, 240, 14., 19., mid=(0, 0))); b.on('body')
    sails(b, (0, 1, 3), part='body', at=put((9.5, -17, 1.9)) @ put((0, 0, 0), turned(('x', -84), ('y', 9), ('z', 75))) @ put([-q for q in HUB]))
    b.beams([((-12, -14.5, -1), (-13, -16, 9)), ((13.6, -14.5, -1), (15, -13, 7)), ((8, -19.6, -1), (8.5, -18, 5)), ((-4, 8, 3), (6, 20, 13)), ((8, 4, 3), (-3, 16, 12))], 1.3, 1.3, TIMBER); b.casts(box(X0 + .5, X1 - .5, Y0 + .5, Y1 - .5), (-2, 6)); b.casts([(-4, -4), (7, -4), (7, 7), (-4, 7)], (-1, 15))
    for i, (x, y, rx, ry, h) in enumerate(((1, 14, 9, 9, 3), (14, 20, 5, 8, 1), (-13, 10, 5, 9, 1), (-9, -15, 7, 6, 1), (13, -8, 5, 7, 1))): b.cinders((x, y), (rx, ry), i + 1, h); b.rubble((x, y, .3), (rx * .9, ry * .9), 11, (tile, CHAR, LIME * .8, TIMBER), i + 4, (1.4, 3.8), h); b.wreck((x, y, .4), (rx, ry), 4, i + 9, (4, 9), h * .8, (TIMBER, CHAR), 0)
    return b
