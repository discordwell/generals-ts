# China's nuclear missile silo: a long hall of stone under a roof of boards in three pieces, which slide one below the other into the taller house behind, until the missile is raised out of it; a red star on each gable, yellow and black where the roof opens, the sign for radiation once on the roof and once on the ground. Beside it the round house of those who fire it, with two aerials; in the yard four warheads and two tanks of fuel.
# This is the silo with its roof closed. silo_china_open.py (the roof slides away, the missile rises) and silo_china_closing.py (it has left) are the same house with its inside and with the parts that move.
from buildings.silo_china_parts import *

kinds = lambda name, more='': [f'nbnmissle_{name}{n}'.rstrip('_') for n in (('', 'n', 's', 'ns') if not more else more.split())]
REPLACES = {'whole': kinds(''), 'damaged': kinds('d'), 'ruin': kinds('e')}
HIDDEN = ['LINE10', 'FENCE', 'MESH01', 'LINE01', 'RECTANGLE01', 'SHELL04', 'BOX19']      # half seen through in the game, so they have to be named
PLOT = [(-47.6, 57.5), (-47.6, -57.5), (46.3, -57.5), (46.3, -15), (25.2, -7.2), (7.3, -13.8), (7.3, 57.5)]
AXIS, BUNKER, PAD = -20.5, (25.6, -33.2), (-20.4, -6.3)                   # the ridge along Y; the round house; where the missile stands
SLIDES = {'LINE38': (-17.7, 6.1), 'LINE37': (5.7, 29.6), 'LINE13': (29.2, 53.1)}        # the three pieces of the roof, from and to along Y
across = lambda x: AXIS - x                                              # from a place to one in a roof along Y

LIGHTS_ = [(x, y, 21.6) for x in (-33.5, -7.3) for y in (-15.1, 17.4, 51)]          # the game's own blinking red lights, in every state: in the closed hall nothing of them may be seen, so no hole lies near one
# What has been hit. roof: holes in the three pieces, (along Y, x, radius); head: in the roof of the house behind; crown: in that of the round house (x, y, radius); walls, house, bunker: where they are broken down, (x, y, radius, height). Of its fence nothing stands any more
WOUNDS = {
    'whole': {},
    'damaged': dict(roof={'LINE38': [], 'LINE37': [(24, -13, 4.6), (20, -15.5, 3)], 'LINE13': [(40.5, -9.5, 4.8), (37, -31, 5), (40.5, -33.5, 3.4)]}, head=[(-43, -6, 4.8), (-46.5, -9.5, 3.6), (-25, -34, 4.6)], crown=[(32, -25.5, 4.6)], walls=[(-2.5, 41.5, 5, 15), (-38.5, 22, 4.2, 10.5), (-38.5, 26.4, 2.6, 15), (-38.5, 17.4, 2.4, 18)], house=[(-32, -50.7, 3.6, 10), (-28, -50.7, 2.4, 15.5), (-36.2, -50.7, 2.2, 18), (-41.2, -34, 3.4, 12), (-41.2, -30.2, 2.3, 16.5)]),
    'ruin': dict(roof={'LINE38': [(-7, -10, 5.6)], 'LINE37': [(25, -12, 5.2), (10.5, -16, 4), (26.5, -29, 4.4)], 'LINE13': [(41.5, -10, 6.2), (38, -33, 6.4)]}, head=[(-39.5, -11, 4.6), (-42.5, -25, 4.8), (-46.5, -35, 5), (-22, -33, 3.2)], crown=[(33.5, -24, 8), (17, -41, 5)], walls=[(-2.5, 42, 8, 9), (-38.5, 28, 5.4, 7), (-38.5, 34, 3, 12.5), (-38.5, 21.6, 2.8, 16), (-2.5, 12, 5, 17)], house=[(0, -44, 8, 12), (-20, -50.7, 8, 14.5), (-33, -50.7, 4, 7), (-29, -50.7, 3, 11), (-41.2, -33, 4.6, 8), (-41.2, -27.6, 2.6, 14)], bunker=[(36, -24, 8, 8)])}
BURNT = {'whole': [],
         'damaged': [(-10, -9, 27, 10), (-31, 4, 26, 10), (-27, -40, 27, 11), (17, -38, 21, 9), (-9, 17, 26, 12), (-7, 47, 24, 12), (-31, 37, 25, 11), (-6, -43, 27, 12), (-34, -25, 27, 10), (32, -25, 21, 10), (-1, 45, 9, 11), (-1, -14, 9, 8), (18, 31, 6, 9), (12, 38, 1, 9), (40, -47, 2, 11), (-44, 20, 3, 11), (3, 20, 1, 9), (20, -12, 1, 7), (-24, 56, 12, 9), (24, 6, 5, 7), (-12, -51, 20, 8), (-35, -51, 22, 8), (-17.5, 55, 22.5, 5.5)],
         'ruin': [(-9, 14, 26, 15), (-7, 46, 24, 16), (-31, 30, 25, 15), (-10, -44, 27, 16), (-32, -44, 27, 13), (-3, -26, 26, 10), (33, -24, 20, 15), (17, -41, 20, 10), (-1, 43, 12, 11), (-1, 10, 10, 11), (-1, -20, 9, 12), (18, 31, 5, 12), (18, 10, 4, 12), (10, 42, 1, 12), (40, -46, 2, 14), (-44, 12, 3, 15), (4, 18, 1, 11), (20, -12, 1, 9), (-22, 56, 10, 12), (2, -55, 3, 13), (-8, 1, 26, 9), (-21, 55, 21.5, 6.5)]}


# ---------------------------------------------------------------- paint
def ground(c):
    heavy(rgb(186, 176, 146), (9.4, 9.4), None, 8)(c); blotch(c, 1.07, .87, .1, 6, .8); warned(c, band(5.6, 7.2, c.x, .06) * (c.y > -12.6) * (c.N[:, 2] > .8), c.x + c.y, 4.4); lines(c, (.6, 3.9), (12, 47), rgb(150, 66, 52), .55, .9)
    u, v = -(c.x - 25.3), c.y + 13.4; danger(c, u, -v, 4.3, on=1. * (c.N[:, 2] > .8), worn=.3)
    c.lies += .2 - .5 * step(.5, .66, cloud(c.P, .16, 12, 3))
    for x, y, r in ((4, -14, 9), (36, -50, 10), (-43, 0, 14)): c.lay(.25 * step(r * 1.25, r * .7, np.hypot(c.x - x, c.y - y) + 4 * (cloud(c.P, .2, 31, 2) - .5)), rgb(112, 98, 76))
def burnt_ground(c):
    """The same yard, full of cinders behind the house and along its walls."""
    ground(c); c.lay(1. * ((c.x > -38) & (c.x < -3) & (c.y > -50) & (c.y < 53)), SOOT * .6); ash(c, china.fire_edge(c, np.minimum(c.x + 42, c.y + 52), 1., 5.), much=.95); ash(c, china.fire_edge(c, np.maximum(np.maximum(-1.5 - c.x, c.x + 1.5), np.abs(c.y - 46) - 7), 1.5, 6.), seed=9, much=.8); ash(c, np.min([np.hypot(c.x - x, c.y - y) / r for x, y, r in ((3.5, 54, 7), (23, -12.5, 7), (40, -48, 8))], 0), seed=12, much=.9)         # and where the game's fires burn
def charred(b, paint, much=1.):
    """Walls after the fire: tongues of soot from the ground and out of each breach. Behind, where nobody has swept since, they are black."""
    w = WOUNDS[b.state]; holes = [(x, y, h, .8 * r, h + 11) for x, y, r, h in (*w.get('walls', ()), *w.get('house', ()))]
    return paint if not b.hurt else lambda c: (paint(c), climb(c, 6.5, holes, much * np.where((c.x < -37) | (c.y < -49.5), 1., .42)), setattr(c, 'bare', np.maximum(c.bare, .3)))
def wall(top):
    """Pale plaster; where the roof has slid away one sees its upper edge, of worn concrete."""
    coat = heavy(WALL_ * 1.1, (11.8, 7), top, 5, .32); return lambda c: (coat(c), c.lay(step(.6, .9, c.N[:, 2]), rgb(150, 144, 126)))
stone = rubble(FOOT * 1.32, (2.7, 1.6))
def behind(top):
    """Of the taller house: where the roof of the hall has slid away one sees its front wall behind the missile, dark rough stone up to the eaves."""
    coat = wall(top)
    def paint(c):
        front = (c.N[:, 1] > .7) & (c.y > -18.5); coat(c)
        if front.any(): held = c.col.copy(); DARK_STONE(c); c.col = np.where(front[:, None], c.col, held)
    return paint
DARK_STONE = rubble(FOOT * .82, (2.9, 1.7), 8)
wood, RIB, GREEN_ = drifted(timber()), rgb(96, 66, 46), steel(rgb(108, 132, 84), .25)
def light_(side, at, wide, low, high, panes, lit=True):
    """A window that shines yellow by night, as all of China's do."""
    def fill(c, u, v): glass(c, u, v, wide, high - low, panes, False); c.glow = c.glow + V(1., .8, .2) * bool(lit)
    return opening(side, at, wide, low, high, fill=LIGHTS.setdefault((wide, high - low, panes, lit), fill), frame=.5, deep=.18)          # deeper, and the drawing throws no light of it on the ground
LIGHTS = {}
red_frame = lacquer(rgb(128, 48, 38))
def burnt_floor(c): c.lay(c.all, rgb(54, 47, 42)); blotch(c, 1.4, .6, .3, 4, .8); c.lies -= .6


# ---------------------------------------------------------------- the hall with its sliding roof
dent = lambda y, x, deep, r: lambda u, v: deep * np.exp(-((u - y) / r[0]) ** 2 - ((v - across(x)) / r[1]) ** 2)
def clear(f):
    """Above the lights of the game the roof stays where it is, or they shine through it."""
    return lambda u, v: f(u, v) * np.min([step(2.6, 6.5, np.hypot(u - y, v - across(x))) for x, y, _ in LIGHTS_], 0)
GIVES = {'LINE38': dent(-6, -9, 1.3, (6, 8)), 'LINE37': dent(15, -10, 2.6, (7, 8)), 'LINE13': dent(44.5, -2, 4.6, (6, 9))}        # where the roof has given way in ruins
def segment(b, part, own=True):
    """One piece of the sliding roof, closed. own: it hangs on the game's part."""
    y, holes = SLIDES[part], WOUNDS[b.state].get('roof', {}).get(part, ()); o = Ridge(y, 0, (19, 22.2), 28., 1.06, 0, clear(GIVES[part]) if b.state == 'ruin' else None); local = [(w, across(x), r) for w, x, r in holes]; b.on(part if own else 'body', lean=LONG(AXIS)); since = len(b.pieces)
    for side in (1, -1): boards_on(b, o, burst(wood, [(AXIS - v, u, 25, r) for u, v, r in local]), RIB, wide=(.9, 2.3), warn=(False, True), sides=(side,), **(dict(n=13, rows=9) if any(v * side > -r for _, v, r in local) else dict(n=9) if b.state == 'ruin' else {}))
    steeper(b, since); holes and pierce(b, since, [(*v_lean(b.lean, V(u, v, 25.3)), r) for u, v, r in local], 3); crest(b, o, half=.62, high=.45, past=(0, -.2)); purlins(b, o, local); b.hurt and ceiling(b, o, burnt_floor); b.on('body')
def hall(b):
    """Stone below, pale plaster above, green posts with golden tips; its end towards the yard has the door through which missiles come in."""
    w = WOUNDS[b.state].get('walls', ()); P = [(-2.5, -17.4), (-2.5, 54.6), (-38.5, 54.6), (-38.5, -17.4)]
    b.walls(P, (-1, 22.3), 1.6, (), [*w, (AXIS, 54.6, 7, 13.6)] if b.hurt else w, closed=False, paint=charred(b, wall(22)), inside=inner)
    skirt = [(-1.5, -17.4), (-1.5, 55.6), (-39.5, 55.6), (-39.5, -17.4)]; steel_door = lambda c, u, v: (steel(rgb(150, 154, 152), .25)(c), np.multiply(c.col, (.86 + .2 * ridges(v, 2.4))[:, None], out=c.col), np.multiply(c.col, (1 - .7 * np.exp(-((u - 7.5) / .22) ** 2))[:, None], out=c.col), warned(c, band(-1, 1.9, v, .06), u + v, 3.8))
    burn = lambda c, much=1.: b.hurt and fumed(c, FLAME, 3.9, 2., much=much * (c.y > 52))
    b.walls(skirt, (-1, 15.4), 1.2, [opening(1, 19, 15, 1, 13.4, deep=.7, fill=lambda c, u, v: (steel_door(c, u, v), burn(c)), frame=.9)], [(x, y, r, min(h, 11)) for x, y, r, h in w], closed=False, lean=.45, paint=lambda c: (charred(b, stone)(c), burn(c)), trim=lambda c: (c.lay(c.all, YELLOW), warned(c, c.all, c.x + c.z, 3.4), burn(c)))
    b.hurt and torn_gable(b, burn) or b.bar((AXIS, 53.2, 0), (AXIS, 54.6, 0), [(-18, 22), (18, 22), (18, 22.4), (0, 27.8), (-18, 22.4)], wall(40)); g = np.array([(-.75, -.9), (.75, -.9), (.75, .9), (-.75, .9)])
    for s in (-1, 1): b.bar((AXIS + s * 19.4, 54.1, 22.5), (AXIS, 54.1, 28.5), g, GREEN_, w=.2); china.horn(b, (AXIS + s * 18.9, 54.1, 22.5), (s, 0), 2.5, 1.7, .6)
    b.hurt or red_star(b, (AXIS, 54.6, 20.9), (0, 1), 4.); lamp(b, (AXIS, 54.1, 28.2), .85)
    for s in (-1, 1): b.box((AXIS + s * 18 - 1.35, AXIS + s * 18 + 1.35), (53.5, 56.05), (-.5, 23.2), steel(rgb(128, 156, 102), .25), w=.25)          # the posts that frame the gable down to the ground
    b.tube([(-10.6, 55.3, 25), (-10.6, 55.6, 23.4), (-10.6, 56.2, 15.6), (-10.6, 56.2, 2.4), (-10.6, 57, 1.5)], .36, steel(rgb(196, 194, 184), .3), 6, fine=.6)
    for x, s in ((-2.5, 1), (-38.5, -1)):
        for y in (-5.9, 29.4, 5.9): y != -5.9 and not any(math.dist((x, y), q[:2]) < q[2] for q in w) and (b.box((x - .3 * s, x + 1.5 * s) if s > 0 else (x - 1.5, x + .3), (y - .75, y + .75), (-1, 22.6), GREEN_, w=.2), china.horn(b, (x + .3 * s, y, 22.2), (s, 0), 2.3, 1.5, .55))
FLAME = -21, 54.7, 20.1                                                  # where the game's fire burns on the hit one's gable
def torn_gable(b, burn):
    """The gable above the stone foot, burst open about the flame: one looks into the dark; of its star a scrap is left."""
    M, back = on_wall((AXIS, 54.65, 0), (0, 1)), on_wall((AXIS, 53.1, 0), (0, 1)); u = AXIS - FLAME[0]; hole = ragged(u, FLAME[2], (4.5, 4.2), 23, 15, .42); o = [(-18, 13.4), (18, 13.4), (18, 22.4), (0, 27.8), (-18, 22.4)]; edge = ways([hole]); coat = wall(40)
    def front(c):
        x, z = AXIS - c.x, c.z; coat(c); c.lay(step(.1, -.1, star(x, z - 20.9, 4.)) * step(.2, -.3, x + .5 * (z - 20)) * .9, rgb(176, 36, 28)); burn(c); q = edge(np.c_[x, z]); c.lay(.75 * step(.5, .2, q + .5 * (cloud(c.P, 1.1, 4, 2) - .5)) * step(.42, .56, cloud(c.P, .6, 8, 2)), rgb(150, 130, 104))
    b.add([panel(M, o, [hole]), rim(M, hole, 1.5, out=False)], front); b.add([panel(back, o, [hole], back=True)], inner, fine=.6); b.box((FLAME[0] - 6.5, FLAME[0] + 6.5), (52.2, 52.6), (14, 25), lambda c: (inner(c), c.lay(c.N[:, 1] > -.5, DARK * .35)), w=.1, fine=.5); return True
def inner(c):
    """Dark rough stone, above it corrugated sheet behind which the roof runs: the missile stands out against it."""
    DARK_STONE(c); held, top = c.col.copy(), step(15.3, 15.5, c.z); waved(rgb(150, 146, 142), 1.9, 6, .4)(c); c.col = mix(held, c.col, top); c.col = c.col * (1 - .5 * band(14.9, 15.5, c.z, .1))[:, None]; c.lay(.5 * step(6, 2, c.z), rgb(84, 76, 66))

# ---------------------------------------------------------------- the house behind it
# In ruins its roof is folded as sharply as the original's: the corners, the ends of the ridge, the ridge itself, and each slope in its middle; (along Y, from the ridge, how far down)
FOLDS = [(-51.8, -22.1, 0), (-16.9, -22.1, 0), (-16.9, 22.1, 0), (-51.8, 22.1, 0), (-51.8, 0, 0), (-16.9, 0, 0), (-36.3, 0, 6.8), (-29.5, -14., 4.9), (-43., 14., 6.5)]
FOLD = folded(FOLDS, [(0, 4, 7), (4, 6, 7), (6, 5, 7), (7, 5, 1), (0, 7, 1), (3, 8, 4), (4, 8, 6), (6, 8, 5), (5, 8, 2), (3, 2, 8)])[0]
def broken(u, v): u, v = np.broadcast_arrays(np.asarray(u, float), v); return FOLD(np.c_[u.ravel(), v.ravel()])[0].reshape(u.shape)
def vent(b, M):
    """The pale box on the roof with three round black holes in its lid."""
    grey = (lambda coat: lambda c: (coat(c), c.lay(.75 * step(.42, .6, cloud(c.P, .22, 5, 3)) * b.hurt, SOOT)))(steel(rgb(184, 186, 180), .25)); b.box((-1.85, 1.85), (-4.45, 4.45), (-2, 3.3), grey, at=[M], w=.2); b.box((-2.1, 2.1), (-4.7, 4.7), (3.3, 3.8), grey, at=[M], w=.15)
    def mouth(c): steel(rgb(150, 152, 148), .2)(c); q = np.hypot(c.b, c.c); inside = step(1.16, 1.1, q); c.lay(inside, DARK * .3); c.lies -= inside; c.bare = np.maximum(c.bare, inside)
    b.round([(0, 1.5), (.5, 1.45), (.5, 1.12), (.15, 1.05), (.15, 0)], [M @ put((0, y, 3.75), UP) for y in (-2.9, 0, 2.9)], mouth, 10, w=0, fine=1.2)
def head(b):
    k, w = b.state, WOUNDS[b.state]; house = w.get('house', ()); ruin = k == 'ruin'
    b.walls(area_(-41.2, .2, -50.7, -17.2), (-1, 23.6), 1.4, (), [*house, (.2, -28.5, 8, 17.5), (-41.2, -40, 7, 15)] if ruin else house, paint=charred(b, behind(24)), inside=DARK * 1.5)
    b.walls([(1, -51.5), (1, -17.2)], (-1, 15.4), 1.2, [door(0, 28.6, 5.6, 1, 11.4, rgb(104, 126, 82), 'double', frame=.7)], [(x, y, r, min(h, 10)) for x, y, r, h in house], closed=False, lean=.45, paint=charred(b, stone), trim=steel(rgb(150, 152, 148), .2)); b.walls([(-41.9, -17.2), (-41.9, -51.5), (1, -51.5)], (-1, 15.4), 1.2, (), [(x, y, r, min(h, 10)) for x, y, r, h in house], closed=False, lean=.45, paint=charred(b, stone))
    o = Ridge((-51.8, -16.9), 0, (22.1, 24), 29.4, 1.12, .9, broken if ruin else None); holes = [(y, across(x), r) for y, x, r in w.get('head', ())]; b.on('body', lean=LONG(AXIS)); since = len(b.pieces)
    def roof_(c):
        wood(c); c.side < 0 and danger(c, c.L[:, 0] + 42.6, c.s - 11.6, 5.8)           # once, on the slope that one sees, beside the vent
    boards_on(b, o, burst(roof_, [(AXIS - v, u, o.at(1, (u + 51.8) / 34.9, 1 - abs(v) / 22.1)[2], r) for u, v, r in holes]) if holes else roof_, RIB, wide=(1.2, 1.4), **(dict(n=16, rows=11) if b.hurt else dict(n=11)), **(dict(cuts=[q[0] for q in FOLDS[5:]]) if ruin else {}))
    steeper(b, since); holes and pierce(b, since, [(*v_lean(b.lean, o.at(1 if v > 0 else -1, (u + 51.8) / 34.9, 1 - abs(v) / 22.1)), r) for u, v, r in holes], 5); purlins(b, o, holes, left=.5)
    crest(b, o, half=.62, high=.5, **(dict(pieces=[(-51.8, -44.6, 0, 0), (-44.2, -38.4, -.1, -.7), (-32.6, -16.9, .3, 0)], hanging=[(V(-32.9, -.3, 24.4), V(-38.2, -3.4, 21.2))]) if ruin else {})); b.on('body')
    for y in (-51.4, -17.3):
        for s in (-1, 1): ruin and y < -40 and s > 0 or china.horn(b, (AXIS + s * 21.6, y, 24.6), (s, 0), 3.9, 1.5, .75)
    if not ruin: b.bar((AXIS, -50.7, 0), (AXIS, -49.4, 0), [(-20.6, 23.4), (20.6, 23.4), (20.6, 23.9), (0, 28.9), (-20.6, 23.9)], charred(b, wall(40))); red_star(b, (AXIS, -50.7, 20.9), (0, -1), 4.)
    vent(b, {'whole': put((-12.3, -28.5, 26.2)), 'damaged': put((-12.3, -28.5, 25.9), turned(('y', 9), ('z', 7))), 'ruin': put((-13.4, -28.9, 21.9), turned(('y', 24), ('x', -17), ('z', 12)))}[k])
    b.hurt and b.floor(area_(-40, -1, -49.6, -18.4), 14 if ruin else 21.4, burnt_floor, fine=.4)

# ---------------------------------------------------------------- the round house
def bunker(b):
    k, w = b.state, WOUNDS[b.state]; x, y = BUNKER; lit = not b.hurt; ruin = k == 'ruin'; broken = w.get('bunker', ())
    b.walls(area_(.2, 14, -41, -25.3), (-1, 17), 1.1, [light_(2, 8.4, 3.2, 11.2, 14.9, (1, 1), lit), light_(0, 6, 3.2, 11.2, 14.9, (1, 1), lit)], paint=charred(b, wall(17)), trim=red_frame); b.roof(area_(.2, 14.6, -41.2, -25.1), 16.6, .9, .7, paint=along_(waved(rgb(162, 162, 154), 1.7, 6), lambda c: c.y, lambda c: c.x), edge=steel(rgb(120, 122, 116), .3))
    b.walls(china.eight(x, y, 12.5), (-1, 19.6), 1.2, [light_(i, t, 3., 10.9, 15.3, (1, 1), lit) for i in (0, 6) for t in (3., 7.4)], broken, paint=charred(b, wall(19)), inside=DARK * 1.6, trim=red_frame); b.walls(china.eight(x, y, 13.5), (-1, 8.8), 1.1, (), [(*q[:3], 5) for q in broken], lean=.5, paint=stone)
    china.portal(b, x, y + 14.2, 90, 8.6, 15.4, (5, 11.2), 1.2, 0., rgb(96, 122, 72))
    sag = None if not b.hurt else (lambda u, v: (2.4 if not ruin else 5.5) * np.exp(-((u - x - 7) / 6) ** 2 - ((v - y - 7) / 7) ** 2) + (0 if not ruin else 2.6 * np.exp(-((u - x + 8) / 5) ** 2 - ((v - y + 8) / 6) ** 2)))
    o = china.Brim(x, y, (15.5, 20), (1.1, 24), 1.1, .35, sag); holes = w.get('crown', ()); z = lambda u, v: float(20 + 4 * (1 - np.hypot(u - x, v - y) / 15.5) - (sag(u, v) if sag else 0)); torn = [(u, v, z(u, v), r) for u, v, r in holes]; since = len(b.pieces); every = range(8) if b.hurt else ()
    china.tiles_on(b, o, burst(drifted(fanned(timber(seed=5), o), 4), torn), torn=every, net=(6, 8)); steeper(b, since); holes and pierce(b, since, torn, 7); china.moulding(b, o, 15.5, [(-.2, -.8), (.3, -.8), (.3, .25), (-.5, .4), (-.6, .1)], RIB, torn=every if ruin else ()); holes and pierce(b, since, torn, 7); china.hips(b, o, .27, RIDGE * .95, .5, [i for i in range(8) if not ruin or i not in (0, 1)])
    if not ruin: b.round([(-.4, 1.5), (.7, 1.3), (.7, 0)], put((x, y, 24), UP), BLACK_, 12, w=.15)
    b.hurt and b.floor(china.eight(x, y, 11.6), 12 if ruin else 17.5, burnt_floor, fine=.5)
    pale = steel(rgb(206, 206, 198), .15)
    for (u, v), high, tip in (((28.3, -31.2), 41.4, (0, 0)), ((22.5, -33.4), 37.6, (0, 0))):
        bend = {'whole': 0, 'damaged': 24, 'ruin': 52}[k] * (1 if u > x else -.6); b.on('body', lean=put((u, v, 22), turned(('y', bend), ('x', bend * .4)))); long = high - 22
        if ruin and u > x: b.on('body'); continue
        b.tube([(0, 0, -2), (0, 0, long * .5), (0, 0, long)], [.62, .5, .36], pale, 6, fine=.5); lamp(b, (0, 0, long - .5), .62, False); [b.rods([((-l, 0, h), (l, 0, h))], .2, pale) for h, l in ((long * .55, 1.5), (long * .75, 1.1))]; b.on('body')

# ---------------------------------------------------------------- what stands in the yard
def yard(b):
    k, w = b.state, WOUNDS[b.state]; ruin = k == 'ruin'; b.slab(PLOT, 1.1, 3, burnt_ground if b.hurt else ground, fine=.75); leaning(b, len(b.pieces) - 1); path = [(-46.2, 49), (-46.2, -56), (45, -56), (45, -31)]
    trampled(b, path, 9.9, away=3.8, seed=4 if ruin else 7, bare=.2 if ruin else .1, flat=.6 if ruin else .42) if b.hurt else palisade(b, path[::-1], (.6, 11), 9, (), 5)
    on_page(b, 0, 0)
    [banner(b, on_wall(at, out), wide, 6., .55 if b.hurt else 0., 3) for at, out, wide in (((20, -56.6, 5.6), (0, -1), 15), ((-46.8, 30, 5.6), (-1, 0), 15)) if not ruin or out[1]]
    # The transformer at the wall of the hall, its pipes
    grey, dull = steel(rgb(182, 184, 178), .25), steel(rgb(112, 114, 112), .3)
    def front(c):
        grey(c); on = c.N[:, 0] > .7; [c.lay(on * step(2.05, 1.9, np.hypot(c.y - y, c.z - 11)), DARK * 1.1) for y in (-8.1, -2.6)]; [c.lay(on * band(1.9, 2.3, np.hypot(c.y - y, c.z - 11), .08), rgb(120, 122, 118)) for y in (-8.1, -2.6)]; spin = np.minimum(*[np.hypot(c.y - y, c.z - 11) for y in (-8.1, -2.6)]); c.lay(on * step(1.9, 1.7, spin) * step(.3, .6, np.abs(np.sin(2 * np.arctan2(c.z - 11, (c.y + 8.1) * (c.y < -5.35) + (c.y + 2.6) * (c.y >= -5.35))))), rgb(132, 134, 130)); c.col = c.col * (1 - .4 * on * band(4.4, 8, c.z, .08) * step(.35, .7, ridges(c.z, 1.2)))[:, None]; warned(c, on * band(1, 3.1, c.z, .06), c.y + c.z, 3.4)
    b.box((-3, 1.7), (-11, .3), (0, 14.3), front, w=.35, fine=1.2); b.box((-3, 2), (-11.3, .6), (13.8, 14.7), dull, w=.15); [b.pipe([(-.4, y, 14.6), (-.4, y, 17.4), (-3, y, 17.4)], .6, dull, 7) for y in (-8.6, -2)]
    # Two tanks of fuel in their frames
    plate = lambda x, y: lambda c: (steel(rgb(126, 126, 116), .4)(c), warned(c, (c.N[:, 2] > .8) * step(1.25, 1.15, np.minimum(np.minimum(c.x - x[0], x[1] - c.x), np.minimum(c.y - y[0], y[1] - c.y))), c.x + c.y, 3.6))
    b.slab(area_(11.3, 24.8, 3.6, 16.4), .55, 2.5, plate((11.3, 24.8), (3.6, 16.4))); held = {'whole': (None, None), 'damaged': (None, put((22.5, 10, 3.4), turned(('x', 9), ('z', -24))) @ put((-21.6, -10, -6.2))), 'ruin': (put((14.4, 11, 3.3), turned(('x', 6), ('z', 16))) @ put((-14.7, -10, -6.2)), put((25, 15, 3.1), turned(('x', -5), ('z', -48))) @ put((-21.6, -10, -6.2)))}[k]
    def fuel(c): metal(OLIVE * 1.05, 4, .25)(c); [c.lay(band(x - .4, x + .4, c.a, .06), WHITE_) for x in (3., 9.4)]; c.lay(band(5.2, 7.2, c.a, .06), YELLOW); c.lies += .2
    for x, lean in ((14.75, held[0]), (21.45, held[1])): b.on('body', lean=lean); b.tank((x, 3.9, 6.1), (x, 16.1, 6.1), 3.1, fuel, 16, 0); b.on('body')
    for y in (6.4, 13.6):
        if ruin and y > 10: continue
        [b.box((x - .45, x + .45), (y - .6, y + .6), (.4, 9.6 if x != 18.1 else 8.6), WHITE_ * .86, w=.15, fine=.7) for x in (11.9, 18.1, 24.3)]; b.box((11.5, 24.7), (y - .6, y + .6), (2.2, 3.1), WHITE_ * .86, w=.15, fine=.7); k == 'whole' and b.box((11.5, 24.7), (y - .6, y + .6), (8.9, 9.7), WHITE_ * .86, w=.15, fine=.7)
    b.tube([(11.9, 9, 2.6), (9.2, 9, 1.5), (4, 8.4, 1.5), (1.4, 5, 1.6), (-1.6, 4, 3)], .5, COAL * 1.4, 6)
    # Four warheads
    b.slab(area_(13, 22.6, 26.6, 36.1), .55, 2.5, plate((13, 22.6), (26.6, 36.1))); down = {'whole': [], 'damaged': [(19.9, 29.2)], 'ruin': [(19.9, 29.2), (15.6, 33.4), (19.9, 33.4)]}[k]
    for i, (x, y) in enumerate(((15.6, 29.2), (19.9, 29.2), (15.6, 33.4), (19.9, 33.4))):
        if (x, y) not in down: warhead(b, (x, y, .5), 2.1, burnt=b.hurt, lean=None if not ruin else put((x, y, .4), turned(('y', -90), ('x', 7))))
        else: j = down.index((x, y)); M = along(((21.4, 27.3, 2.1), (19.4, 32.8, 2.2), (24, 31, 2.1))[j], ((34.6, 23.2, 1.2), (32.6, 37, 1.3), (37.5, 30, 1.3))[j]); warhead(b, None, 2.1, burnt=True, lean=M)

def fallen(b):
    k = b.state; ruin = k == 'ruin'; bare = lambda paint: lambda c: (paint(c), np.maximum(c.bare, .55, out=c.bare)); pale, rough, stones = bare(heavy(WALL_ * .62, None)), bare(heavy(rgb(118, 108, 90), None)), bare(rubble(FOOT * .74))
    def heap(at, r, high, n, seed): b.heap(at, r, high, rough, seed=seed, n=10); debris(b, at, r, int(n * .55), (1.4, 3.7), pale if seed % 2 else stones, seed + 3, high)
    def planks_(at, r, n, seed): g = np.random.default_rng(seed); b.add(solid([[(s * 2.8, y, z) for y, z in ((-.9, -.15), (.9, -.15), (.9, .15), (-.9, .15))] for s in (-1, 1)], 0), timber(), [put((at[0] + g.uniform(-1, 1) * r[0], at[1] + g.uniform(-1, 1) * r[1], at[2] + .25 + g.uniform(0, 1.2)), turned(('x', g.uniform(-14, 14)), ('y', g.uniform(-14, 14)), ('z', g.uniform(0, 180)))) for _ in range(n)], fine=.8)
    heap((1.5, 46, 1.), (4.6, 7), 2.6, 20, 1); heap((37, -21.5, 1), (4, 3.4), 1.4, 9, 2); heap((41, -49, 1), (4, 5), 1., 8, 3); planks_((4, 30, 1.2), (3, 12), 5, 4); planks_((30, -14, 1.2), (8, 4), 4, 6)
    heap((-31.5, -53.6, 1), (5.5, 2), 2.4, 12, 13); heap((-42.6, 24, 1), (2.6, 7), 2.4, 14, 14); heap((-44, -33, 1), (1.8, 5), 1.8, 9, 15)
    if ruin: heap((3.5, 43, 1.), (5.5, 9), 3.6, 24, 5); heap((36.5, -22.5, 1), (6, 5), 3, 18, 7); heap((4, -47, 1), (5, 5), 2.6, 14, 8); heap((-43, 28, 1), (3.5, 8), 2, 12, 9); heap((2.5, 12, 1), (3.5, 5), 1.6, 10, 10); planks_((2, 2, 1.2), (4, 8), 5, 11); planks_((34, -18, 2), (6, 5), 6, 12); b.bent([(-2.5, 38, 16), (-2.5, 50, 16), (30, -21.5, 12)], 3, 3.4); b.tube([(30, -20, 1.6), (38, -27, 13), (43.5, -34, 14.5)], [.6, .5, .35], steel(rgb(170, 168, 160), .3), 6, fine=.5)
    else: b.bent([(-2.5, 41, 19), (-2.5, 50.5, 19)], 3, 3)

def shade(b, closed=True):
    """The simple body that throws the shadow, a little inside of all walls. closed: with the roof over the hall; else the three pieces throw their own."""
    ruin = b.state == 'ruin'; gable = lambda y0, y1, w, low, top: b.cast.append(prism((y0, y1), w, low, top, AXIS))
    if closed: gable(-17, 54.2, 17.4, 21.6, 27.2)
    else: b.casts(area_(-4, -2.7, -17, 54), (-1, 21.8)); b.casts(area_(-38.3, -37, -17, 54), (-1, 21.8)); gable(53.2, 54.3, 17.4, 21.6, 27.2)
    if ruin: gable(-36, -17.2, 20, 22.5, 26.5); b.casts(area_(-40, -1.2, -50, -36), (-1, 15)); casts_round(b, *BUNKER, [(-1, 11), (15, 11)], 8); b.casts(area_(1, 13, -40, -26), (-1, 16))
    else: gable(-50, -17.2, 20, 23, 28.4); casts_round(b, *BUNKER, [(-1, 11.6), (19, 11.6), (20.3, 14.2), (23.4, 1.5)], 8); b.casts(area_(1, 14, -40, -26), (-1, 16.4)); b.casts(area_(12.2, 24, 5, 15), (0, 8.4)); b.casts(area_(14, 21.5, 27.6, 35), (0, 9)); [casts_round(b, x, y, [(9, 1.9), (13, 1.5), (17.5, .2)], 6) for x, y in ((15.6, 29.2), (15.6, 33.4), (19.9, 33.4))]
    b.casts(area_(-2.4, 1.4, -10.6, 0), (-1, 14)); [b.casts(area_(*q), (-1, 4.5 if b.hurt else 10.4)) for q in ((-46.3, -45.7, -55.6, 48.6), (-45, 44.6, -56.2, -55.7))]; b.hurt or b.casts(area_(44.7, 45.2, -55.6, -31.4), (-1, 10.4))

BRIGHT = {'whole': .85, 'damaged': .9, 'ruin': .95}
def house(state):
    """All that the silo has in each of its models, but the three pieces of the roof over the hall."""
    b = Building(heavy(), state, hidden=HIDDEN, pages=2); b.soot = list(BURNT[state]); b.quality = (76, 60) if b.hurt else (80, 64); b.look |= dict(bright=BRIGHT[state], side=.93, deep=.3); b.hurt and grimy(b, {'damaged': .62, 'ruin': .7}[state]); yard(b); n = len(b.pieces); hall(b); head(b); walls_on_page(b, n, 0); n = len(b.pieces); bunker(b); on_page(b, n, 1); b.hurt and fallen(b); return b
def make(state='whole'):
    b = house(state); [segment(b, part, False) for part in SLIDES]; shade(b); return b
