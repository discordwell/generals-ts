# The secret laboratory of the GLA in two missions of America's: a low block of concrete with a walk round its roof, on it a round hall with twelve sides, two rows of windows and a flat roof of green copper, on a lower wing three rusty tanks with their pipes, grey boxes with fans along the walls, aerials and a small radar that turns.
#   states: whole; bursting: the same house in some hundred pieces, each on its bone, since the game lets it fly apart when it is hit: roof, windows, rings, rails, tanks, slabs. What stays is the block with a torn hole, the bent girders of the hall, and glass in some frames.
# Both come out of one list: `piece` says which part of the game's film something belongs to, and in the whole house all of it is one body.
from buildings.tech_parts import *
from vehicles import kit as tank

REPLACES = {'whole': ['ubrsrchlb'], 'bursting': ['ubrsrchlb_a1d']}
MID = V(-1.5, 9.2)                                                        # the middle of the hall
ROOF, LOW = 15., 11.5                                                     # the roof of the block, and of the wing with the tanks
BLOCK = [(-39.4, 33.2), (-39.4, 22.), (-25., 22.), (-25., 2.4), (-28., 2.4), (-28., -8.7), (-24.6, -8.7), (-16.9, -12.1), (-9.1, -15.8), (12.5, -15.8), (22.4, -9.9), (22.4, 27.), (16., 33.2)]
WING = [(-9.1, -15.8), (-9.1, -47.2), (12.5, -47.2), (12.5, -15.8)]
HOLE = [(-26.9, -7.4), (-14.6, -11.9), (-14.6, 1.2), (-26.9, 1.2)]         # what flies out of the block's corner
GREY, DULL, COPPER, VERDIGRIS, CREAM_ = rgb(150, 144, 130), rgb(116, 112, 102), rgb(28, 48, 43), rgb(158, 166, 150), rgb(206, 200, 184)
TANKS = ((-3.2, -27.8, 3.9, 25.4, 'TANK02'), (6.3, -33.6, 3.9, 27.1, 'TANK01'), (-3.2, -39.4, 3.7, 22.6, 'TANK00'))
BOXES = ((-27.1, -17.7, 31.4, 35.4, 'ELECBOX03'), (-5.7, 3.8, 32.4, 36.9, 'ELECBOX02'), (11.8, 16.6, -31.8, -22.4, 'ELECBOX01'), (-12.9, -8.6, -31.8, -22.4, 'ELECBOX00'))
# The rails along the roof, (from, to, number, height of the walk there at both ends)
RAILS = [((-9.1, -47), (-9.1, -39), 0), ((-9.1, -38.7), (-9.1, -30.7), 1), ((-9.1, -30.3), (-9.1, -22.3), 2), ((-9.1, -21.8), (-9.1, -16), 3), ((-9.3, -15.7), (-16.6, -12.1), 4), ((-17, -12.1), (-24.3, -8.7), 5), ((-24.8, -8.7), (-27.8, -8.7), 6), ((-28, -8.5), (-28, -3.4), 7), ((-28, -2.9), (-28, 2.2), 8), ((-27.8, 2.4), (-25.3, 2.4), 9), ((-25, 2.8), (-25, 11.9), 10), ((-25, 12.5), (-25, 21.4), 11), ((-25.3, 21.9), (-32, 21.9), 12), ((-32.5, 21.9), (-39.2, 21.9), 13), ((-39.4, 22.2), (-39.4, 33.1), 14), ((12.3, -47.2), (2, -47.2), 15), ((1.5, -47.2), (-8.9, -47.2), 16), ((12.5, -39), (12.5, -47), 17), ((12.5, -30.6), (12.5, -38.6), 18), ((12.5, -22.2), (12.5, -30.3), 19), ((12.5, -16.1), (12.5, -21.8), 20), ((22.2, -10.1), (12.8, -15.7), 21), ((22.4, 1.8), (22.4, -9.8), 22), ((22.4, 14.2), (22.4, 2.4), 23)]
POLES = [(-9.1, -47.2), (-9.1, -38.8), (-9.1, -30.5), (-9.1, -22.), (-9.1, -15.7), (-16.8, -12.1), (-24.6, -8.7), (-28, -8.7), (-28, -3.2), (-28, 2.4), (-25.2, 2.4), (-25, 12.2), (1.6, -47.2), (12.5, -47.2), (12.5, -38.8)]
high_at = lambda y: LOW if y < -21.9 else ROOF if y > -15.9 else LOW + (ROOF - LOW) * (y + 21.9) / 6.


def corner(r, a, z): return V(MID[0] + r * math.cos(math.radians(a)), MID[1] + r * math.sin(math.radians(a)), z)
def plate(b, P, thick, paint, **k):
    """A flat piece with four corners, against the clock as one looks at its outer side"""
    P = np.array(P, float); n = unit(np.cross(P[1] - P[0], P[2] - P[0])); b.add(solid([P - n * thick, P], .05), paint, **k)
def ring_piece(b, a, e, lower, upper, thick, paint, **k):
    """Of the hall's wall or roof, from a to e degrees in steps of 30. lower, upper: (radius at the corners, height)"""
    for t in range(a, e, 30): plate(b, [corner(lower[0], t, lower[1]), corner(lower[0], t + 30, lower[1]), corner(upper[0], t + 30, upper[1]), corner(upper[0], t, upper[1])], thick, paint, **k)


# ---------------------------------------------------------------- paint
def wall_(c): concrete(GREY, (11, 7.5), None, 4, .2)(c); c.lay(.5 * step(5, .4, c.z + 3 * (cloud(c.P, .3, 5, 3) - .5)), DULL * .7); streaks(c, 15, .3, rgb(84, 74, 60), 7)
def gravel(c): c.lay(c.all, DULL * 1.05, .95); c.col = c.col * (1 + .5 * (cloud(c.P, 1.6, 3, 2) - .5))[:, None]; blotch(c, 1.1, .8, .08, 7); joints(c, (14, c.x, 3), (14, c.y, 2), dark=.2, wide=.2); c.lay(.35 * step(.58, .72, cloud(c.P, .16, 9, 3)), rgb(70, 64, 54)); c.lies -= .4
def coping_(c): concrete(CREAM_ * .9, None, None, 6, .15)(c); joints(c, (6, c.x + c.y, 0), dark=.2, wide=.16)
def copper(c):
    """Sheets that run from the tip to the eaves, green with age, pale where the rain stands round the tip and along some seams"""
    x, y = c.x - MID[0], c.y - MID[1]
    q, a = np.hypot(x, y), np.degrees(np.arctan2(y, x)); i = np.floor(a / 6.); seam = np.abs(a / 6. - np.round(a / 6.)) * 6. * np.pi / 180 * q; c.lay(c.all, COPPER, .5); c.col = c.col * (.76 + .5 * chance_(i))[:, None] * (1 + .5 * (cloud(np.c_[a * .6, q * .12, 0 * q], 1., 5, 3) - .5))[:, None]; c.col = c.col * (1 - .5 * np.exp(-(seam / .16) ** 2))[:, None]
    c.lay(.85 * step(9.5, 3.5, q + 7 * (cloud(c.P, .5, 7, 3) - .5)), VERDIGRIS); c.lay(.6 * step(.60, .72, cloud(np.c_[i * 3.7, q * .22, 0 * q], 1., 11, 2) + .1 * step(17, 21, q)), VERDIGRIS * .9); c.lay(.7 * step(.57, .66, cloud(c.P, .7, 13, 3) + .12 * step(15, 21, q)), VERDIGRIS * .92); c.col = c.col * (1 + .6 * (cloud(c.P, 1.3, 15, 2) - .5))[:, None]; c.lies -= .55
def chance_(i): return np.clip((men.noise(np.c_[i, 0 * i, 0 * i] * 1., 1.73, 4) - .5) * 1.8 + .5, 0, 1)
def strip_(c): army(c); c.bare = c.all * .6; c.lies -= .5
def steel_(tone=1., rust=.3): return metal(rgb(150, 150, 144) * tone, 5, rust)
def windows_(c):
    """One side of the hall between two corners: dark glass in three fields with a pale frame, lit by night"""
    a = np.degrees(np.arctan2(c.y - MID[1], c.x - MID[0])) % 30; z = c.z; low, high = z.min(), z.max(); e = np.minimum(np.minimum(a, 30 - a) / 30 * 9, np.minimum(z - low, high - z)); bar = np.abs(a / 10 - np.round(a / 10)) * 3.; c.lay(c.all, rgb(196, 192, 178), .8); pane_ = step(1.3, 1.45, e) * step(.5, .6, bar); k = np.clip((z - low) / (high - low), 0, 1); c.lay(pane_, mix(rgb(30, 44, 50), rgb(120, 146, 150), .15 + .55 * k)); c.rough = c.rough - .45 * pane_; c.glow = c.glow + rgb(196, 232, 190) * .7 * pane_[:, None] * (.6 + .4 * chance_(np.floor(np.degrees(np.arctan2(c.y - MID[1], c.x - MID[0])) / 10)))[:, None]; c.lies -= 1
def drum_(c):
    """The lower wall of the hall: concrete, and a low band of windows in it"""
    concrete(GREY * 1.08, None, None, 8, .2)(c); a = np.degrees(np.arctan2(c.y - MID[1], c.x - MID[0])) % 30; on = band(17.3, 19.4, c.z, .08) * (np.abs(a / 10 % 1 - .5) < .38); c.lay(on, rgb(34, 46, 50)); c.rough = c.rough - .4 * on; c.glow = c.glow + rgb(196, 232, 190) * .55 * on[:, None]; c.lies -= .7
def rusty_tank(c): z = c.z; n = cloud(c.P * V(1, 1, .35), .5, 6, 3); c.lay(c.all, rgb(196, 204, 196), .6); c.lay(.92 * step(22.5, 17, z + 9 * (n - .5)), rgb(122, 74, 46)); c.lay(.8 * step(18, 13.5, z + 8 * (n - .5)), rgb(58, 40, 30)); c.col = c.col * (1 - .25 * np.exp(-((z % 4.4 - .3) / .14) ** 2))[:, None]; c.lies -= .5
def cooler(c): steel_(.86, .25)(c); c.col = c.col * V(.86, .98, .94); up = np.abs(c.N[:, 2]) < .5; c.lay(.75 * up * band(1.2, 5.4, c.z, .1) * step(.35, .6, ridges(c.z, .8)), rgb(40, 46, 44)); c.lies -= .2
def burnt_(paint): return lambda c: (paint(c), c.lay(.9 * step(.40, .58, cloud(c.P, .16, 21, 4) + .18 * step(24, 8, np.hypot(c.x - MID[0], c.y - MID[1]))), SOOT), np.subtract(c.lies, .5, out=c.lies), setattr(c, 'bare', c.all * .8))


# ---------------------------------------------------------------- the house
def make(state='whole'):
    b = Building(wall_, 'whole', hidden=['GIRDER00', 'LABREFLECT']); burst = state == 'bursting'; piece = lambda name: b.on(name if burst else 'body'); soot = burnt_ if burst else lambda p: p
    # The block: walls, roof, low parapet
    for plan, top in ((BLOCK, ROOF), (WING, LOW)):
        q = flatly(plan); b.add([grid(np.array([[(*p, -3.) for p in (q[i], q[(i + 1) % len(q)])], [(*p, top if plan is BLOCK else h) for p, h in ((q[i], high_at(q[i][1])), (q[(i + 1) % len(q)], high_at(q[(i + 1) % len(q)][1])))]]), np.broadcast_to(unit(V(q[(i + 1) % len(q)][1] - q[i][1], q[i][0] - q[(i + 1) % len(q)][0], 0)), (2, 2, 3))) for i in range(len(q)) if plan is BLOCK or i < 3], soot(wall_))
    hole = [tuple(p) for p in HOLE]; b.add([panel(put((0, 0, ROOF)), BLOCK, [hole] if burst else [])], soot(gravel), fine=.8)
    b.add([panel(put((0, 0, LOW)), box(-9.1, 12.5, -47.2, -21.9), [box(-7.8, 2.6, -46, -23)] if burst else [])], soot(gravel), fine=.8); b.add([face(np.array([(-9.1, -21.9, LOW), (12.5, -21.9, LOW), (12.5, -15.8, ROOF), (-9.1, -15.8, ROOF)]), unit(V(0, -3.5, 6.1)))], soot(gravel), fine=.8)
    if burst:                                                            # what one sees in the holes: a dark room, broken slabs
        dark = lambda c: (c.lay(c.all, rgb(40, 36, 32) * (.6 + .9 * cloud(c.P, .5, 7, 2))[:, None]), np.subtract(c.lies, 1, out=c.lies)); b.floor(box(-27.5, -14, -12, 1.4), 3., dark, fine=.5); b.floor(box(-8.5, 3, -46.6, -22.6), 2.4, dark, fine=.5); b.chunks((-20, -5, 3), (5, 5), 16, (1.2, 3.4), GREY * .7, 4, 1.6); b.chunks((-3, -34, 2.4), (4.6, 10), 18, (1.2, 3.2), GREY * .7, 6, 1.4); b.bent([(-14.6, -9, ROOF - .5), (-14.6, -3, ROOF - .5), (-20, 1.2, ROOF - .5), (2.6, -30, LOW - .5), (2.6, -40, LOW - .5)], 3, 3.5, 3)
        piece('CONC01'); b.stack([(-28, -8.5), (-14.6, -12.7), (-14.6, 1.2), (-26.9, 2.2)], [(ROOF + .05, 0), (ROOF + .5, .1)], gravel, w=.1); piece('CONC03'); b.box((-26.7, -14.8), (-11.8, -10.9), (4, 13.6), wall_, w=.2); piece('CONC04'); b.box((-26.8, -23.8), (-7.6, -7.2), (3.2, 13.8), wall_, w=.1); piece('CONC02'); b.box((-9., 3), (-47.1, -22), (LOW + .05, LOW + .5), gravel, w=.1); piece('CONC00'); b.box((-7.6, 2.2), (-46.6, -22.4), (4, 9.8), wall_, w=.2)
    piece('body')
    for p, q in zip(BLOCK, BLOCK[1:] + BLOCK[:1]):                       # a low edge of pale stone round the roof
        if p[1] == q[1] == -15.8: continue
        if burst and p in ((-28., 2.4), (-28., -8.7), (-24.6, -8.7)): continue
        b.bar((*p, ROOF), (*q, ROOF), [(-.9, -.2), (.1, -.2), (.1, .8), (-.9, .8)], coping_, w=.12)
    for p, q in zip(WING, WING[1:]): mids = [p, (p[0], -21.9), q] if p[0] == q[0] and p[1] > q[1] else [p, (p[0], -21.9), q] if p[0] == q[0] else [p, q]; [b.bar((*u, high_at(u[1])), (*v, high_at(v[1])), [(-.9, -.2), (.1, -.2), (.1, .8), (-.9, .8)], coping_, w=.12) for u, v in zip(mids, mids[1:])]
    b.cast += [solid([np.c_[flatly(q), np.full(len(q), z)] for z in (-1, top - .6)], 0) for q, top in ((box(-38, 15, 23, 32), ROOF), (box(-24, 21, -9, 27), ROOF), (box(-8, 11.5, -46, -12), LOW))]
    for k, (p, q, n) in enumerate(RAILS):
        piece(f'RAIL{n:02d}'); iron = steel_(.8, .5); a, e = V(*p, high_at(p[1])), V(*q, high_at(q[1]))
        for h in (1.3, 2.3): b.rod(a + (0, 0, h), e + (0, 0, h), .15, iron)
    for n, p in enumerate(POLES): piece(f'POLE{n:02d}'); z = high_at(p[1]); b.rod((*p, z), (*p, z + 2.4), .17, steel_(.8, .5))
    piece('body'); [b.rod((*p, high_at(p[1])), (*p, high_at(p[1]) + 2.4), .17, steel_(.8, .5)) for p in ((12.5, -30.4), (12.5, -22), (12.5, -15.9), (22.4, -9.9), (22.4, 2.1), (22.4, 14.3), (-39.4, 22), (-39.4, 33.2))]
    door_ = b.painter(steel_(.7, .5)); b.box((9.5, 15), (33, 33.7), (0, 8.4), lambda c: (door_(c), joints(c, (2.7, c.x, .2), dark=.5, wide=.2)), w=.15); b.box((8.6, 15.9), (32.8, 35.4), (8.6, 9.3), coping_, w=.12); b.walls([(22.4, 5), (22.4, 12)], (0, .1), .2, closed=False)
    for y0, y1 in ((0, 7), (16, 23)): b.box((22.3, 22.7), (y0, y1), (8.2, 11.6), lambda c: (c.lay(c.all, rgb(44, 54, 58)), c.lay(step(.3, .2, np.abs((c.y / 1.75 + .5) % 1 - .5) * 1.75), rgb(170, 166, 152)), c.__dict__.update(glow=c.glow + rgb(196, 232, 190) * .5, lies=c.lies - 1)), w=.08)
    for x0, x1, y0, y1, n in BOXES: piece(n if n == 'ELECBOX00' else 'body'); b.box((x0, x1), (y0, y1), (-.5, 6.5), cooler, w=.25); long = x1 - x0 > y1 - y0; [b.round([(6.5, 1.5), (6.9, 1.5), (6.9, 1.2), (6.6, 1.15), (6.6, 0)], put(((x0 + x1) / 2 + (s if long else 0), (y0 + y1) / 2 + (0 if long else s), 0), UP), lambda c: (steel_(.8)(c), c.lay(step(1.15, 1.05, np.hypot(c.b, c.c)), DARK)), 12, w=.05) for s in (-2.3, 2.3)]
    # The round hall
    piece('body'); rest = GREY * 1.05
    for a, e, n in ((240, 300, 9), (300, 360, 10), (210, 240, 11), (180, 210, 12), (120, 180, 13), (90, 120, 14), (30, 90, 15), (0, 30, 16)): piece(f'GLASS{n:02d}'); ring_piece(b, a, e, (16.9, ROOF + (1.6 if burst else 0)), (16.9, 20.4), .5, drum_)
    for a, e, n in ((180, 240, 0), (240, 270, 1), (270, 330, 2), (330, 390, 3), (30, 60, 4), (60, 120, 5), (120, 150, 6), (150, 180, 7)): piece(f'LOWRING{n:02d}'); ring_piece(b, a, e, (18.2, 20.4), (18.2, 21.), .8, coping_); ring_piece(b, a, e, (18.2, 21.), (16.9, 21.02), .2, coping_)
    for a, e, n in ((240, 270, 0), (180, 240, 1), (150, 180, 2), (90, 150, 3), (60, 90, 4), (30, 60, 5), (330, 390, 6), (300, 330, 7), (270, 300, 8)): piece(f'GLASS{n:02d}'); ring_piece(b, a, e, (17.9, 20.9), (19.1, 26.9), .35, windows_)
    for a, e, n in ((90, 150, 0), (210, 240, 2), (150, 210, 3), (240, 270, 4), (300, 360, 5), (270, 300, 6), (0, 30, 7), (30, 90, 8)):
        piece(f'ROOF{n:02d}'); ring_piece(b, a, e, (21.4, 27.5), (1.2, 31.5), .5, copper); ring_piece(b, a, e, (21.5, 26.5), (21.5, 27.6), .5, strip_); ring_piece(b, a, e, (19., 26.6), (21.4, 26.5), .25, rest * .7)
    piece('TOP00'); b.round([(31.2, 1.7), (32.2, 1.7), (32.4, 1.2), (34.4, 1.2), (34.9, .7), (35, 0)], put((*MID, 0), UP), steel_(1.1, .4), 10, w=.08)
    for n, (x, y, low, top, r) in enumerate(((1.5, 7.9, 30.6, 39.2, .2), (.5, 12.1, 30.6, 48.7, .22), (-3.2, 10.5, 30.6, 43.3, .2))): piece(f'ANT{n:02d}'); b.mast((x, y, low), top - low, r, steel_(.5, .2))
    b.on('SPINNER'); b.box((-3.5, -2.9), (9.1, 11.9), (38.2, 39.0), steel_(1.1, .1), w=.08); b.on('body')
    b.cast += [solid([[tuple(corner(r, t, z)) for t in range(0, 360, 30)] for r, z in ((16.4, ROOF - 1), (18, 26.4))], 0), solid([[tuple(corner(r, t, z)) for t in range(0, 360, 30)] for r, z in ((20.8, 26.9), (1., 31.))], 0)] if not burst else []
    for x, y, r, top, n in TANKS:
        piece(n); b.round([(LOW + .4, r), (top - 2.6, r), (top - .4, .9), (top, .8), (top, 0)], put((x, y, 0), UP), rusty_tank, 12, w=.15); b.round([(top - 4.4, r + .02), (top - 4.4, r + .22), (top - 3.3, r + .22), (top - 3.3, r + .02)], put((x, y, 0), UP), strip_, 12, w=.04); [b.box((-.3, .3), (-.3, .3), (LOW, LOW + 1.4), steel_(.6, .6), at=[put((x + r * .8 * math.cos(t), y + r * .8 * math.sin(t), 0))], w=.05) for t in np.radians((45, 135, 225, 315))]; burst or b.cast.append(solid([[(x + r * .85 * math.cos(t), y + r * .85 * math.sin(t), z) for t in np.arange(8) * np.pi / 4] for z in (LOW - 1, top - 2.4)], 0))
    for path, r, n in (([(-3, -24.6, 19.8), (-3, -17.5, 19.8), (-2.2, -8, 16.2)], .5, 0), ([(-3.9, -24.6, 16.6), (-3.9, -18, 16.6), (-3.4, -8, 15.6)], .5, 1), ([(-3.2, -31.4, 18), (-3.2, -36, 18)], .45, 2), ([(-3.2, -31.4, 15.1), (-3.2, -36, 15.1)], .45, 3), ([(-.6, -29.4, 21.4), (3.8, -32, 21.4)], .45, 4), ([(-.6, -29.4, 16.3), (3.8, -32, 16.3)], .45, 5), ([(-.8, -37.9, 13.7), (3.6, -35, 13.7)], .45, 6)): piece(f'TUBE{n:02d}'); b.pipe(path, r, steel_(.8, .6), 6, flanges=False)
    if burst:                                                            # the skeleton of the hall: posts at its corners, two rings, some gone or bent
        b.on('body'); iron = metal(rgb(74, 60, 50), 4, .6); g = np.random.default_rng(5); bent_ = {t: g.uniform(-2.2, 2.2, 2) * (t not in (60, 90)) for t in range(0, 360, 30)}; top = {t: 27. if t in (30, 60, 90, 120, 150, 330) else g.uniform(18, 24) for t in range(0, 360, 30)}; tip = lambda t: corner(17.6, t, top[t]) + V(*bent_[t] * (top[t] - 15) / 12, 0)
        b.rods([(corner(16.6, t, ROOF), tip(t)) for t in range(0, 360, 30)], .42, iron, 4); b.rods([(tip(t), tip(t + 30)) for t in (30, 60, 90, 120)], .34, iron, 4); b.rods([(corner(16.8, t, 20.4), corner(16.8, t + 30, 20.4)) for t in (0, 30, 60, 90, 120, 150, 180, 300, 330)], .3, iron, 4); b.rods([(tip(t), corner(r, t + 8, z)) for t, r, z in ((60, 6, 29.6), (90, 9, 28.2), (120, 11, 24.5))], .3, iron, 4)
        for t in (0, 60, 90, 150, 210, 300): h = g.uniform(1.5, 4.2, 2); plate(b, [corner(16.7, t + 2, ROOF), corner(16.7, t + 28, ROOF), corner(16.7, t + 27, ROOF + h[0]), corner(16.7, t + 4, ROOF + h[1])], .4, burnt_(drum_))
        b.floor([tuple(corner(16.2, t, 0)[:2]) for t in range(0, 360, 30)], ROOF + .12, burnt_(lambda c: c.lay(c.all, DULL * .7)), fine=.6); b.chunks((*MID, ROOF + .2), (11, 11), 30, (1., 3.2), GREY * .6, 8, 1.2)
    b.pages = 1; return b
