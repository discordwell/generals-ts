# The Aurora of America: an arrow. A needle before a pale body with a ridge, whose shoulders run out into one long wing that bends twice, a keel like a boat's below, tail planes set far back with the army's colour along the body, two fins that lean apart, a nozzle with two points, and one large bomb below.
from vehicles.air import *
from vehicles.stealth_parts import Hit, enamel, scored, spars, tailmark, winged

REPLACES, DAMAGED = 'avaurora', 'avaurora_d'
RED, AMBER, COAL, LIT = rgb(196, 40, 30), rgb(224, 178, 44), rgb(24, 26, 29), rgb(112, 115, 124)
DAY = dict(body=rgb(172, 179, 181), pale=rgb(206, 212, 213), wing=rgb(168, 174, 175), plate=rgb(194, 200, 200), outer=rgb(140, 146, 147), band=rgb(112, 115, 125), edge=rgb(52, 54, 60), flap=rgb(74, 77, 87), fin=rgb(244, 250, 251), cone=rgb(40, 41, 46), bomb=rgb(132, 144, 154), worn=rgb(112, 114, 112), mark=rgb(36, 40, 48), sign=rgb(120, 125, 126))
NIGHT = dict(body=rgb(32, 33, 37), pale=rgb(52, 54, 61), wing=rgb(34, 35, 41), plate=rgb(60, 62, 70), outer=rgb(29, 30, 36), band=rgb(21, 22, 26), edge=rgb(8, 9, 11), flap=rgb(13, 13, 16), fin=rgb(46, 48, 57), cone=rgb(22, 23, 27), bomb=rgb(50, 53, 60), worn=rgb(22, 23, 27), mark=rgb(208, 214, 218), sign=rgb(142, 146, 152))          # held against the game's own in a match

# The body: x; then to the left and up: where it has run out into the wing, its flank, its shoulder, the edge of its ridge; where the keel begins under the wing, the edge of the keel; and how low that is in the middle
FORM = [(21.9, .04, 1.3, .035, 1.31, .03, 1.33, .02, 1.34, .035, 1.28, .03, 1.27, 1.26), (19, .8, 1.3, .76, 1.5, .58, 1.72, .24, 1.84, .7, 1.1, .46, .95, .9), (15.5, 1.55, 1.5, 1.25, 1.86, .95, 2.22, .4, 2.44, 1.7, 1.15, .75, .78, .68), (10, 2.7, 1.5, 1.8, 2.14, 1.34, 2.7, .52, 2.88, 3, 1.05, 1.1, .4, .25), (6, 3.5, 1.5, 2.2, 2.2, 1.62, 2.87, .68, 3.04, 4.1, 1, 1.4, .02, -.12),
        (1, 3.8, 1.5, 2.38, 2.2, 1.72, 2.9, .76, 3.08, 4.4, 1, 1.45, -.06, -.2), (-4, 3.4, 1.45, 2.3, 2.04, 1.68, 2.73, .76, 2.96, 3.9, 1.1, 1.3, .24, .1), (-8, 2.5, 1.4, 2, 1.86, 1.5, 2.46, .74, 2.72, 2.6, 1.2, 1.15, .6, .5), (-12.4, 1.62, 1.35, 1.5, 1.74, 1.12, 2.12, .6, 2.38, 1.5, 1.15, .95, .92, .86), (-13.6, 1.42, 1.35, 1.34, 1.68, .98, 2.02, .5, 2.24, 1.3, 1.2, .85, 1.08, 1.04)]
WING = [(.7, 19.4, -7.3, 1.42, 1.1), (1.5, 18.2, -7.4, 1.44, 1.3), (4.4, 10, -7.9, 1.5, 1.1), (7.3, 1.9, -8.4, 1.55, .8), (9.6, -1.5, -8.8, 1.48, .55), (12.6, -4.2, -9.2, 1.3, .36), (16.45, -7.55, -7.95, 1, .12)]          # y, its leading and its trailing edge, height, thickness
TAIL = [(3.75, -10.15, -17.85, 1.4, .36), (7.55, -12, -14.9, 1.36, .12)]
FIN = [(0, -4.6, -14.6, 0, .34), (3.7, -12.2, -14, 0, .1)]

# Where metal shows through the burnt paint of a wing: long scratches along the flight and cracks across it, seen from above, for the left wing and the right one
SCARS = ([(.13, (6.2, 3.7), (-.2, 5.3)), (.11, (-4.3, 4.2), (-5.9, 6.6))], [(.12, (2.8, 4.3), (-2.9, 4.6)), (.13, (-3.9, 5.2), (-6.4, 7.4)), (.1, (7.9, 3.2), (5.4, 4.2))])

EDGES = (0, 1, 3, 5, 7, 8, 10, 12)          # the columns along which the body has an edge
def fuselage(form, rows):
    """Rings of the body from back to front, 14 corners each, from the left over the top; the last end runs out into two points. Down its back a soft fold, higher to the nozzle: a fold of the skin itself, since a narrow piece laid on it is a row of beads when it is far away."""
    fold = lambda x: np.interp(x, (-13.6, -10.6, -5, 4, 8), (.12, .36, .24, .16, 0)); k = np.array(sorted(form), float); x = np.unique(np.r_[np.linspace(k[0, 0], k[-1, 0], rows), k[:, 0]]); P = []
    for X, (a, az, b, bz, c, cz, d, dz, e, ez, f, fz, low) in zip(x, between(k, x)):
        half = [(a, az), (b, bz), (c, cz), (d, dz)]; P.append(np.array([(X, *q) for q in half + [(0, dz + .04 + fold(X))] + [(-y, z) for y, z in half[::-1]] + [(-e, ez), (-f, fz), (0, low), (f, fz), (e, ez)]]))
    q = P[0]; y = np.abs(q[:, 1]); q[:, 0] += .9 - 2.2 * np.clip(1 - np.abs(y - .85) / .85, 0, 1) ** .9 * step(1.1, 1.9, q[:, 2]); return P

def line(x, y, a, b):
    """How far a place lies ahead of the line from a to b, seen from above (a further in than b)."""
    d = unit(V(*b) - V(*a)); return (x - a[0]) * d[1] - (y - a[1]) * d[0]

def off(w, c):
    """How far a place is from the leading edge of a wing, straight across it and not along the craft."""
    return w.lead(c) / np.sqrt(1 + np.interp(c.b, (w.s[1:, 0] + w.s[:-1, 0]) / 2, np.diff(w.s[:, 1]) / np.diff(w.s[:, 0])) ** 2)

def corner(x, y, *at):
    """How far a place lies outside of a triangle, seen from above, its corners to the left."""
    return np.max([line(x, y, a, b) for a, b in zip(at, at[1:] + at[:1])], 0)

def make(hurt=False, general=False):
    T = NIGHT if general else DAY; LINES = -.3 if general else .34
    def skin(c): c.lay(c.all, T['body']); c.lay(.6 * step(.42, .6, cloud(c.P * V(.4, 1, 1), .25, 4, 2)), T['pale'])
    def worn(c, ways, much=.5, k=None):
        """Soft dark wear along joints, here and there, as far as half a unit from them, and the joint itself."""
        for i, d in enumerate(ways): c.lay(much * np.exp(-(d / .5) ** 2) * step(.44, .66, cloud(c.P * V(.7, 1, 1), .55, 31 + i, 3)), T['worn'])
        plates(c, ways, LINES if k is None else k)
    v = Hit(skin, ash=rgb(200, 204, 202) if not general else rgb(96, 97, 104), rust=0. if general else .1)
    if hurt:          # few and large: from the torn wings, from a hit in the back whose smoke goes on over a fin, from one before the left wing, at the nose, and a tail plane that burns
        v.streams = [(-1.4, 7.4, 1.5, 3.5, 2.3), (.4, -7.7, 1.4, 3.2, 2.5), (.6, -2.6 if general else -1.3, 2.7, 2.7, 4.6), (7.6, 4, 1.6, 2, 2.6), (14.2, -1.5, 2, 1.7, 3.6), (-11.2, 5.4, 1.4, 2.1, 3), (-12, -5.9, 1.4, 1.5, 2.6), (-8.6, 1.4, 3, 1.2, 4)]
        v.grime = .74 if general else .36; v.shots = [(.4, -1.9 if general else -1.2, 2.95, .85), (6.7, 4, 1.8, .7)]

    v.on('MESH01')
    rings = fuselage(FORM, 20); rear = rings[0][4::-1]
    def shell(c):
        skin(c); q = np.abs(c.y); flank = step(.97, .8, c.N[:, 2]) * step(1.5, 1.7, c.z) * step(18, 15, c.x); c.col = c.col * (1 - (.42 if not general else .25) * flank)[:, None]          # its sides are darker than its ridge
        worn(c, [np.where(c.z > 1.6, c.x - a, 9) for a in (8.4, 2.2, -3.4, -9.6)], .4); worn(c, [np.where((c.x < 2.2) & (c.x > -9.6) & (c.z > 2), q - 1.22, 9)], .3); seat = np.maximum(np.abs(c.x + .6) - 1.9, np.abs(q - 1.9) - .3); plates(c, [np.where(c.z > 1.6, seat, 9)], LINES)
        c.lay(step(1.5, 1.1, c.z) * step(15.5, 12, c.x) * .35, T['band'])
        tip = c.x - 19.1 + .9 * q; c.lay(step(-.04, .04, tip), RED); c.lay(step(.46, .54, tip), T['cone'])                                            # a black cone behind a red ring that runs to a point
        edge = c.x - np.interp(q, rear[:, 1], rear[:, 0]) + .5 * (cloud(c.P, 1.1, 8, 2) - .5)          # how far before the rim of the nozzle
        c.lay(.7 * step(1.3, .5, edge), rgb(132, 104, 82)); c.lay(.92 * step(.5, .2, edge), CHAR * 1.6)
        if general:          # pale before the black box, most where it begins, and behind it
            top = step(.1, .5, c.N[:, 2]) * step(1.5, 1.8, c.z); c.lay(top * np.maximum(.85 * step(10.5, 5.4, c.x) * (c.x > 3), .6 * step(-3.6, -4.6, c.x) * step(1.9, 1.2, q)) * (.75 + .25 * step(.4, .6, cloud(c.P, .5, 12, 2))), LIT); c.lay(.8 * top * band(4.7, 5.3, c.x, .12) * step(2.1, 1.5, q), LIT * 1.25); c.lay(.6 * top * np.exp(-((c.y - .25) / .22) ** 2) * step(-4, -5, c.x), LIT * 1.35)
        s_ = np.where(c.N[:, 2] > .3, np.maximum(np.abs(c.x - 6.6) - .42, np.abs(q - .36) - .16), 9); c.lay(step(.03, -.03, s_), INSIDE_DARK)
    v.add(loft(rings, EDGES, ends=(False, True)), shell)
    if general:                                                          # his fuel: a broad black box over the back, a red line along its ridge, its sides drawn out to points behind
        ring = lambda x, w, foot, side, top, flat: [(x, a * w, z) for a, z in ((1, foot), (1, side))] + [(x, flat, top), (x, -flat, top)] + [(x, -w, side), (x, -w, foot)]
        def lid(c): c.lay(c.all, COAL * .5); c.lay(.5 * step(.45, .6, cloud(c.P * V(.5, 1, 1), .4, 6, 2)), COAL); c.edge[:] = 9; c.rough = c.all * .6          # deep black and without a light edge: it is the pale body before and behind it that draws its outline
        def roof(c): lid(c); on = step(.36, .28, np.abs(c.y)) * (c.N[:, 2] > .5) * step(4.5, 4.4, c.x); c.lay(on * (.75 + .25 * step(.4, .6, cloud(c.P, .7, 3, 2))), RED); c.spared = .92 * step(.5, .34, np.abs(c.y)) * (c.N[:, 2] > .5)          # by this line one knows him, hit too
        v.add(solid([ring(4.9, 2.5, 1.7, 2.1, 2.95, .55), ring(4.2, 2.85, 1.7, 2.5, 3.5, .6), ring(-3.5, 2.95, 1.7, 2.6, 3.62, .6), ring(-3.8, 2.8, 1.7, 2.5, 3.4, .5)], .1), roof)
        v.hull([(3.6, 1.7), (2.2, 2.6), (-4.6, 3.05), (-8.3, 2.5), (-6, 1.8)], (2.6, 3.35), lid, both=True, w=.08)
    rim, inside = mouth(rings[0], .1, 2.2, way=(1, 0, 0)); v.add(rim, CHAR * 2)
    def heat(c): t = c.x + 14.2; c.lay(c.all, mix(mix(np.broadcast_to(rgb(214, 110, 44), c.col.shape), rgb(116, 48, 26), step(.5, 1.6, t)), INSIDE_DARK, step(1.3, 2.6, t))); c.bare = c.all
    v.add(inside, heat)
    first = len(v.pieces); canopy(v, (8.9, 17.2), .92, 1.95, 1.62, peak=.42, frames=(14.3, 11.3), frame=T['cone'], crew=(12.9,), drop=(-.3, .5), tint=SKY * (.6 if general else 1), gleam=.4)
    for p in v.pieces[first:]: p.paint = lambda c, glass=p.paint: (glass(c), setattr(c, 'rough', np.maximum(c.rough, .45)))          # smoother, the sun on it is a row of white beads from where one plays

    # The wing: pale beside the body, dark further out, a band of another grey along its edge, and the tip in the army's colour
    wing = Wing(WING)
    def sheet(c):
        x, y = c.a, c.b; lead = off(wing, c); up = c.N[:, 2] > 0; back = wing.trail(c); skin(c); c.lay(c.all, T['wing']); c.lay(.6 * step(.4, .62, cloud(c.P * V(.5, 1, 1), .3, 4, 3)), T['plate']); c.col = c.col * (.9 + .2 * step(.3, .7, cloud(c.P * V(.5, 1.2, 1), .95, 14, 3)))[:, None]
        out = -line(x, y, (-5.4, 2.6), (2.2, 7.4)); out = np.where(y > 7.4, 9, out); c.lay(.45 * step(-.05, .05, out) + .3 * step(.1, .9, out) * step(.42, .6, cloud(c.P, .3, 9, 2)), T['outer'])
        d = winged(x + 3.1, y - 7.55, 3); c.lay(up * step(.05, -.05, d) * (.72 if general else .3) * (.35 + .65 * step(.36, .56, cloud(c.P, 1.3, 15, 3))), T['sign'])          # a winged sign, worn, half sunk into the paint
        worn(c, [np.where((out < 0) & (lead > 1.4), x - a, 9) for a in (8.9, 2.2)] + [np.where((out < 0) & (lead > 1.4), line(x, y, (8, 2), (2, 6.5)), 9), np.where(lead > 1.4, out, 9), np.where((out > 0) & (lead > 1.4) & (back > 1.7), x + .8 + .35 * (y - 7), 9)], .6)
        if general and hurt:          # what the fire has left: the rest of his sign, the joints of the plates as thin pale cracks, a few places scraped bare
            sign = up * step(.05, -.05, d) * step(.3, .42, cloud(c.P, .7, 20, 3)); c.lay(.75 * sign, T['sign'])
            ways = [np.where((out < 0) & (lead > 1.4), x - 2.2, 9), np.where(lead > 1.4, out, 9), np.where((back > 1.9) & (back < 2.1) & (y > 3), 0, 9)]
            crack = up * np.max([np.exp(-(d / .1) ** 2) for d in ways], 0) * step(.4, .52, cloud(c.P, .6, 21, 2)); bared = up * (lead > 1.4) * step(.54, .62, cloud(c.P * V(.6, 1, 1), .33, 22, 3)); c.lay(.55 * bared, LIT); c.lay(.9 * crack, LIT * 1.2); c.spared = np.max([sign, .8 * crack, .6 * bared], 0)
        flap = step(1.7, 1.64, back) * band(3.9, 10.2, y, .04) * step(.1, .16, np.abs(y - 7.05)); c.lay(flap, T['flap']); rim = np.min([np.abs(back - 1.7)] + [np.abs(y - a) for a in (3.9, 6.9, 7.2, 10.2)], 0); c.lay(.85 * np.exp(-(rim / .11) ** 2) * (back < 1.85) * band(3.8, 10.3, y, .04), T['edge'])
        c.lay(step(1.3, 1.16, lead), T['band']); c.lay(.5 * step(1.3, 1.16, lead) * step(.5, .64, cloud(c.P, .8, 16, 3)), T['outer']); c.lay(.8 * np.exp(-((lead - 1.3) / .1) ** 2), T['edge']); c.lay(step(.42, .32, lead), T['edge'])          # its front edge: a black rim, and behind that a broad darker band
        if general: on = np.exp(-((lead - 1.5) / .17) ** 2) * step(.3, .55, cloud(c.P * V(.6, 1, 1), .5, 18, 3)) * up; c.lay(.85 * on, LIT * 1.25); c.lay(.4 * up * step(1.35, 1.5, lead) * step(3.6, 1.5, lead) * step(.4, .62, cloud(c.P, .35, 19, 2)), LIT); c.spared = np.maximum(.6 * on, getattr(c, 'spared', 0))          # the inner line of that band is worn to pale metal
        tip = y - 9.15 - .2 * (-1.5 - x); red = Canvas.__new__(Canvas); red.__dict__ = {k: q.copy() if isinstance(q, np.ndarray) else q for k, q in c.__dict__.items()}; enamel(red, [tip - 1.6]); on = step(.06, -.06, np.where(lead > .5, -tip, 9)); c.col = mix(c.col, red.col, on); c.team = c.team * (1 - on) + on; plates(c, [np.where(lead > .5, tip, 9)], .5)
        c.lay(up * step(.03, -.03, np.maximum(np.abs(x + .6) - .26, np.abs(y - 4.5) - .11)) * (not general) * .8, RED); ring = np.abs(np.hypot(x - 1.1, y - 4) - .42); c.col = c.col * (1 - LINES * up * np.exp(-(ring / .06) ** 2))[:, None]          # a red mark, and the lid of a tank
        g = corner(x, y, (4.9, 2.75), (8.3, 2.6), (6.3, 3.75)); on = up * step(.04, -.04, g); c.lay(on, T['band'] * .62); c.lay(on * band(.3, .75, (x + y) / .62 % 1, .14) * step(-.08, -.16, g), T['wing'] * .8); plates(c, [np.where(up, g, 9)], .3)          # a small grille close to the body
    def ripped(w, cuts): return lambda c: (sheet(c), general and scored(c, cuts, LIT * 1.35), ragged(c, w.torn(c), bare=.07 if general else .1))
    if hurt:
        left, right = Wing(WING, bite=[(6.7, 0), (7, 1.7), (7.7, 2.3), (8.3, 3.7), (9.1, 3), (9.6, 3.6), (10.2, 1.5), (10.7, 0)]), Wing(WING, edge=[(7.5, 0), (7.8, 1.9), (8.3, 2), (8.8, 3.1), (9.4, 2.2), (9.8, 2.1), (10.1, 0)])
        v.add(left.sheets, ripped(left, SCARS[0])); v.add(right.sheets, ripped(right, SCARS[1]), FLIP)
        spars(v, [((-5.9, 6.7, 1.46), (-6.9, 8.2, 1.42)), ((-5.6, 10.6, 1.36), (-6.6, 9.5, 1.36)), ((-2.4, -7.1, 1.5), (-3, -8.3, 1.5))])
    else: v.add(wing.sheets, sheet, both=True)
    blade, tail = Wing(FIN), Wing(TAIL)
    def upright(c):
        c.lay(c.all, T['fin']); c.lay(.3 * step(.42, .6, cloud(c.P, .3, 9, 2)), T['fin'] * .84); edged(c, off(blade, c), .22, T['edge']); edged(c, blade.tip(c), .2, T['edge']); plates(c, [np.where((c.b > .5) & (c.b < 3.2), blade.trail(c) - .7, 9), np.where(blade.trail(c) < .7, c.b - 3.2, 9), np.where(blade.trail(c) < .7, c.b - .5, 9)], .4)
        tailmark(c, c.a + 12.15, c.b - 2.25, 1.6, T['mark'])
    v.add(blade.sheets, upright, fin((0, 1.1, 2.1), 36), both=True)
    def plane(c): c.lay(c.all, T['outer'] * 1.04); c.lay(.5 * step(.42, .6, cloud(c.P, .3, 9, 2)), T['wing'] * .9); edged(c, off(tail, c), .35, T['edge']); edged(c, tail.tip(c), .35, T['edge']); plates(c, [line(c.a, c.b, (-17.4, 3.7), (-14.2, 6.6))], .4)
    if hurt: torn = Wing(TAIL, bite=[(4.2, 0), (4.6, 1.1), (5.4, 1.5), (6.1, 2.9), (6.8, 2), (7.55, 1.9)]); v.add(torn.sheets, lambda c: (plane(c), ragged(c, torn.torn(c), bare=.07 if general else .1))); v.add(tail.sheets, plane, FLIP)
    else: v.add(tail.sheets, plane, both=True)
    v.on('HOUSECOLOR01')                                                 # along the body, the whole length of the tail planes, which begin where this ends: one over the other would fight when they are far away
    strip = Wing([(1.72, -9.85, -19.1, 1.42, .44), (3.85, -10.1, -17.8, 1.4, .4)]); v.add(strip.sheets, lambda c: enamel(c, [c.a + 14.4]), both=True)
    v.tube([(21.4, 0, 1.3), (23.4, 0, 1.27), (26.15, 0, 1.22)], [.17, .12, .05], lambda c: (army(c), setattr(c, 'col', c.col * .42)), 6)          # the needle, straight when it is hit too: by it one sees where he flies. Dark: in the full colour it is a tracer that one sees before the craft

    v.on('WEAPONA01')
    def casing(c): c.lay(c.all, T['bomb']); c.lay(band(7.2, 7.8, c.x, .05) + band(6.2, 6.5, c.x, .05), AMBER); plates(c, [c.x - 4, c.x + 1.4], .35); c.lay(step(9.4, 9.6, c.x), T['cone'])
    v.add(body([(10.4, .1, -.95, .1, .1, 2, 2), (9.2, .85, -1, .5, .62, 2.4, 2.4), (6, 1.3, -1.05, .7, .98, 2.8, 2.6), (0, 1.4, -1.05, .72, 1.05, 2.8, 2.6), (-3, 1, -1, .55, .8, 2.4, 2.4), (-4.1, .5, -.95, .32, .42, 2, 2)], 12, 14), casing, fine=.7)
    v.add(Wing([(.6, -1.8, -4.1, 0, .14), (1.7, -3, -4.1, 0, .06)], Wing.FLAT).sheets, T['cone'], put((0, 0, -1)), both=True, fine=.6); pylon(v, (1.6, 8.6), 0, (-.5, .6), .3, GREY * .7, both=False)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.jet(rank_finds.aurora(make(hurt), hurt), hurt, (8.9, 17.2))
