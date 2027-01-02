# What is painted on the ground of America's airfield: the plate on which aircraft roll, the place for helicopters, what has burnt on both, and where snow and sand stay. airfield_usa.py lays it, and america_site.py does while it is built.
from buildings.warfactory_parts import *

LANES = (-13.1, -49)                                                      # the middle of both runways, and of both gates of the hall
MIDDLE = -31.05                                                           # between them
TURN = (-9.6, MIDDLE)                                                     # of the turning circle
ROOMS = (-21.2, 10.1)                                                     # the middle of both shelters
ASPHALT, PALE, YELLOW, WHITE, TYRE = rgb(97, 93, 81), rgb(150, 145, 130), rgb(192, 162, 38), rgb(206, 202, 188), rgb(44, 41, 37)
RED, GREY, EARTH, CINDER = rgb(98, 14, 20), rgb(108, 106, 94), rgb(86, 76, 62), rgb(34, 30, 27)


# ---------------------------------------------------------------- snow and sand
def strewn(c, much):
    """Snow and sand lie as `much` says, 0 to 1, and not by the toolbox's own rule. The drawing multiplies it with soft patches of its own: .25 to .3 is a thin frost through which one sees what is below, and sand is hardly seen then; above .5 snow is closed"""
    c.lies += much - .75 * step(.55, .92, c.N[:, 2])
def rime(c, much, along=1, loose=1.5, seed=3):
    """On a roof: a soft veil of snow in icy streaks that run down its slope (along=1: along Y, 0: along X), lines and windows to be seen through it, none on what is steep. much: in the middle. Goes with evenly.py. Sand takes a third of it."""
    a, b = (c.y, c.x) if along else (c.x, c.y); n = .6 * cloud(np.c_[a * .09 + .04 * b, b * .8, 0 * a + seed], .8, seed, 3) + .4 * cloud(np.c_[a * .1, b * .5, 0 * a + seed], .25, seed + 1, 2); strewn(c, step(.35, .75, c.N[:, 2]) * much * np.clip(1 + loose * 4.2 * (n - .5), .06, 2.))
def leaning(b, since, tilt=.41, way=(.70, -.71)):
    """From what looks straight up the drawing lets the wind take the snow in hard patches of one size (enhance_lain.rs, coverAt). So what is level in the pieces since b.pieces had `since` entries leans its normals a little: then what the paint says lies there, as soft as it says it. For a part that moves; evenly.py does it for a whole house, and leans them back for the light"""
    for p in b.pieces[since:]:
        R = p.places[0][:3, :3]
        for sh in p.sheets: N = np.asarray(sh.normal, float) @ R.T; sh.normal = unit(N + step(.90, .975, N[:, 2])[:, None] * tilt * V(*way, 0)) @ R

# ---------------------------------------------------------------- what has burnt
def cracked(c, x, y, r, turn=0., long=1.4, seed=1):
    """Where a shell has gone off on a plate that stays level, since aircraft roll there: a ragged black heart with the broken slabs in it, soot drawn out towards `turn` (degrees), crumbs of concrete flung round it"""
    a = math.radians(turn); u, v = (c.x - x) * math.cos(a) + (c.y - y) * math.sin(a), (c.y - y) * math.cos(a) - (c.x - x) * math.sin(a); q = np.hypot(np.where(u > 0, u / long, u), v) / r
    n, fine = cloud(c.P, .10, seed, 4) - .5, cloud(c.P, .55, seed + 3, 3); smoke = step(1.95, .5, q + 1.7 * n); heart = step(.98, .62, q + 1.6 * n + .6 * (fine - .5))
    c.col = c.col * (1 - .58 * smoke * (.5 + fine).clip(0, 1))[:, None]; c.lay(.95 * heart, CINDER * (.45 + .9 * fine)[:, None])
    joint, who = splinters(c, 3.3, seed + 2); slab = step(.50, .34, q + .9 * n) * (who > .5) * step(.8, .42, joint); c.col = mix(c.col, ASPHALT * (.16 + .6 * who)[:, None], .85 * slab)
    joint, who = splinters(c, 1.2, seed + 9); part = .11 * step(1.5, .5, q + .9 * n) * step(.2, .7, q); c.lay(.6 * (who > 1 - part) * step(.8, .42, joint), PALE * (.24 + .4 * cloud(c.P, .8, seed + 4, 2))[:, None]); c.lies -= 1.3 * smoke; c.rough = np.where(heart > .5, .95, c.rough)
def along_way(c, path):
    """How far along a path of (x, y) each point is, 0 to 1, and how far beside it"""
    p = np.array(path, float); d = np.diff(p, axis=0); l = np.linalg.norm(d, axis=1); start = np.r_[0, np.cumsum(l)]; best, at = np.full(len(c.x), 1e9), np.zeros(len(c.x))
    for a, w, s, m in zip(p, d, start, l): t = np.clip(((c.x - a[0]) * w[0] + (c.y - a[1]) * w[1]) / (m * m), 0, 1); far = np.hypot(c.x - a[0] - t * w[0], c.y - a[1] - t * w[1]); at = np.where(far < best, s + t * m, at); best = np.minimum(best, far)
    return at / start[-1], best, start[-1]
def smeared(c, path, wide, much=.6, seed=1):
    """Soot that wheels and blasts have drawn over the plate along a path: streaks that run with it, thick at its beginning, gone at its end"""
    s, d, long = along_way(c, path); hair = cloud(np.c_[s * long * .05, d * .42, 0 * s], 1., seed, 3); n = cloud(c.P, .09, seed + 5, 3) - .5; k = much * step(1.15, .1, d / wide + 1.3 * n) * step(0, .18, s) * step(1., .3, s + .5 * n) * (.3 + .7 * step(.25, .75, hair)); c.col = c.col * (1 - k[:, None] * V(.86, .88, .90)); c.lies -= .7 * k
def torn_up(c, spots, seed=5):
    """Burnt black down to the gravel, with a torn edge: (x, y, half its width, half its depth)"""
    k = ash(c, np.min([np.hypot((c.x - x) / u, (c.y - y) / v) for x, y, u, v in spots], 0), seed); c.lay(.62 * k, CINDER * .8)

# Few, and no two alike: one large on the near runway, the others small and where something stands that was hit
CRACKS = {'whole': [], 'damaged': [(74, -47.5, 15.5, 196, 1.5, 3), (-47, -58, 6.5, 24, 2.2, 8), (17, -15, 5.5, 110, 1.7, 14)],
          'ruin': [(73, -46.5, 19, 196, 1.5, 3), (4, -12, 11.5, 100, 1.6, 8), (-46, -55, 9, 24, 2.2, 14), (38, -9, 6, -30, 2, 21)]}
SMEARS = {'whole': [], 'damaged': [([(-74, -47), (-52, -54), (-22, -60)], 11, .8, 1), ([(-36, -44), (-16, -56), (6, -54), (22, -38)], 8, .62, 2), ([(66, -47), (38, -41), (24, -33)], 9, .75, 3), ([(-2, 40), (5, 18), (16, -8)], 10, .7, 4), ([(-26, 40), (-24, 22), (-28, 2)], 7, .5, 5), ([(98, -22), (66, -9)], 5, .45, 6)],
          'ruin': [([(-74, -46), (-50, -54), (-20, -61)], 14, .95, 1), ([(-40, -40), (-18, -56), (6, -56), (24, -38)], 11, .85, 2), ([(68, -46), (36, -40), (16, -30)], 12, .95, 3), ([(28, -37), (48, -24), (72, -6)], 9, .9, 7), ([(-4, 40), (4, 16), (14, -14)], 13, .9, 4), ([(-26, 40), (-24, 20), (-30, -4)], 10, .75, 5), ([(-72, -10), (-44, -16), (-22, -8)], 9, .8, 8), ([(104, -58), (84, -50)], 7, .6, 6)]}
TORN = {'whole': [], 'damaged': [(36, 30.5, 7.5, 9), (41, 37, 5, 5.5), (72, 67.5, 15, 6.5), (60, 62, 7, 4.5)], 'ruin': [(36, 30.5, 9, 12), (43, 39, 6.5, 7), (72, 67.5, 19, 9), (57, 61, 9, 6.5), (98, 24, 6, 10)]}
def hit(c, state):
    if state != 'whole': n = cloud(c.P * V(.7, 1, 1), .028, 41, 4); c.col = c.col * (1 - (.28 if state == 'damaged' else .36) * step(.46, .68, n))[:, None]; c.lies -= .12 * step(.5, .68, n)      # a veil of soot over all of it
    for path, wide, much, seed in SMEARS[state]: smeared(c, path, wide, much, seed)
    for q in CRACKS[state]: cracked(c, *q)


# ---------------------------------------------------------------- the plate
def worn(c, seed=5): return .58 + .34 * step(.62, .4, cloud(c.P, .16, seed, 3))                # how much of the paint is still there
def dashes(way, at, long, gap): return band(-long / 2, long / 2, (way - at + gap / 2) % gap - gap / 2, .12)
def wheels(c, mid, apart=3.1, wide=1.1): return sum(np.exp(-((mid - s * apart) / wide) ** 2) for s in (1, -1)) + .8 * np.exp(-(mid / (wide * .8)) ** 2)
def tarmac(c, state='whole'):
    """Large plates of calm concrete, joints, the dark traces of tyres, faded yellow and white"""
    c.lay(c.all, ASPHALT); blotch(c, 1.07, .92, .035, 6); tone = men.noise(np.c_[np.floor((c.x + 1.5) / 13.7), np.floor((c.y + 66) / 11.7), c.x * 0], 1.37, 4); c.col = c.col * (.95 + .1 * tone)[:, None]
    mended = (tone > .76) | (c.x < -55.3) & (np.abs(c.y - MIDDLE) > 5.9) & (np.abs(c.y - MIDDLE) < 29); c.col = c.col * (1 - .13 * mended)[:, None]; c.col = c.col * (1 - .07 * step(24, 40, c.x))[:, None]; joints(c, (13.7, c.x, -1.5), (11.7, c.y, -66), dark=.24, wide=.2)
    x, y = c.x, c.y; r, turn = np.hypot(x - TURN[0], y - TURN[1]), np.arctan2(y - TURN[1], x - TURN[0]); worn_ = worn(c); yellow, white = np.zeros((2, len(x))); lane = np.where(y > MIDDLE, y - LANES[0], y - LANES[1])
    # Tyres: along the runways, most where they touch down; out of the gates and shelters to the turning circle
    marks = step(20, 40, x) * (.45 + .55 * band(58, 104, x, 9)) * wheels(c, lane); marks = np.maximum(marks, .55 * step(-16, -30, x) * wheels(c, lane)); marks = np.maximum(marks, .5 * step(-8, 2, y) * np.maximum(*(wheels(c, x - q) for q in ROOMS))); marks = np.maximum(marks, .5 * (r < 33) * wheels(c, r - 17))
    c.lay(.42 * np.clip(marks, 0, 1) * (.45 + .55 * step(.3, .62, cloud(c.P * V(.25, 1, 1), .3, 12, 2))), TYRE)
    # Yellow: the turning circle, the edges of the ways, the strip before the runways
    for q in (33.2, 10.7): yellow = np.maximum(yellow, band(q - .68, q + .68, r, .12))
    out = r > 33.2; yellow = np.maximum(yellow, out * np.maximum(band(-64.5, -63, y, .12), band(1.4, 2.9, y, .12))); yellow = np.maximum(yellow, out * np.maximum(band(-34, -32.6, y, .12), band(-29.5, -28.1, y, .12)) * (x < 110) * ((x < -38) | (x > 23)))
    for q in (-33.2, -5.5, 23.3): yellow = np.maximum(yellow, band(q - .75, q + .75, x, .12) * (y > 1.5))
    strip = band(24.8, 34.6, x, .12) * (y > -64) * (y < 2.4) * (np.abs(y - MIDDLE) > 2.2); yellow = np.maximum(yellow, strip * np.maximum(band(24.8, 26.2, x, .12), band(33.1, 34.6, x, .12))); yellow = np.maximum(yellow, strip * band(.0, .55, (y - .76 * x + .8) / 4.2 % 1, .03))      # seven slanting bars in each field, nearly level from where one plays
    # White: where each runway's lanes are, out of the gates, the broken circle, corners before the shelters
    for q in LANES:
        for s in (1, -1): white = np.maximum(white, band(q + s * 7 - .75, q + s * 7 + .75, y, .12) * dashes(x, 45, 6, 13.7) * (x > 38) * (x < 109))
        white = np.maximum(white, band(q - .7, q + .7, y, .12) * (x < -37))
    white = np.maximum(white, band(21, 22.5, r, .12) * band(-.27, .27, (turn / np.pi * 8 + .5) % 1 - .5, .02) * (np.abs((turn - .15) % np.pi - 2.02) > .52))
    for q in ROOMS: u, v = np.abs(x - q - .3), y - 4.6; white = np.maximum(white, np.maximum(band(9.6, 11, u, .12) * band(0, 6.4, v, .12), band(5.6, 11, u, .12) * band(0, 1.4, v, .12)))
    a = (turn - .15) % np.pi - 2.02; yellow = np.maximum(yellow, np.maximum(band(-.36, .2, a, .01) * band(20.2, 23.3, r, .12), band(.18, .48, a, .01) * step(.1, -.1, np.abs(r - 21.75) - (.48 - a) * 14)))
    c.lay(.95 * worn_ * yellow, YELLOW); c.lay(worn_ * white, WHITE)
    # Swept where wheels roll: snow and sand lie along the low walls, in the middle of the turning circle, and as a thin frost drawn out between the traces of the wheels
    wall = np.minimum.reduce([np.where((x > -79) & ((x < -36) | (x > 25)), np.abs(y - 3.6), 99), np.where(x > 28, np.abs(y - MIDDLE) - .9, 99), np.abs(y + 65.6)]); soft_ = cloud(c.P, .11, 15, 3) - .5; drawn = lambda way: step(.40, .66, cloud(c.P * way, .22, 18, 3)); free = 1 - np.clip(1.15 * marks, 0, 1)
    thin = .36 * step(30, 44, x) * drawn(V(.16, 1, 1)) + .34 * (r < 34) * step(.44, .7, cloud(c.P, .10, 23, 3)) + .34 * step(-34, -46, x) * drawn(V(.2, 1, 1)); ways = np.min([np.abs(x - q) for q in (-35.6, -5.5, 24.6)], 0); thin = np.maximum(thin, (y > 3) * (y < 40) * .55 * step(5.2, .6, ways + 5 * soft_) * step(40, 26, y)); thin = np.maximum(thin * free, .27 * step(12.5, 5.5, r + 7 * soft_) * (.75 + .5 * cloud(c.P, .9, 27, 3)))
    strewn(c, np.maximum(thin, .9 * step(3.4, .9, wall + 3.4 * soft_))); hit(c, state)
def helipad(c, state='whole'):
    """A border of slanting stripes, deep red and grey, between two pale lines, a yellow circle, a pale cross whose arms point at the four lamps"""
    c.lay(c.all, ASPHALT * .98); blotch(c, 1.07, .92, .035, 8); joints(c, (12.6, c.x, 35.6), (12.6, c.y, 17.4), dark=.24, wide=.2); worn_ = worn(c, 9); x, y = np.abs(c.x - 67), np.abs(c.y - 42.7); u, v = np.abs(c.x - 67), np.abs(c.y - 41.6); r = np.hypot(u, v); rim_ = np.maximum(x - 31.4, y - 25.3)
    side = band(-5.7, -2.5, rim_, .1); bars = band(.0, .5, (c.x - c.y) / 4.5 % 1, .03); edge = np.maximum(band(-5.7, -5.1, rim_, .1), band(-3.1, -2.5, rim_, .1)); flaked = .78 + .22 * step(.64, .5, cloud(c.P, .5, 31, 3)); c.lay(side, GREY); c.lay(.96 * side * flaked * np.maximum(bars, edge), RED); c.lay((.5 + .5 * worn_) * (band(-7.0, -5.7, rim_, .1) + band(-2.5, -1.2, rim_, .1)), WHITE)
    c.lay(.35 * step(15, 4, r) * step(.35, .6, cloud(c.P, .12, 3, 2)), TYRE); c.lay(.95 * worn_ * np.maximum(band(14.9, 16.1, r, .12), band(-.55, .55, v, .12) * band(16.1, 20.6, u, .12)), YELLOW); c.lay((.25 + .75 * worn_) * step(.1, -.1, np.minimum(np.maximum(u - 12.2, v - 2.6), np.maximum(u - 2.6, v - 12.2))), WHITE)
    soft_ = cloud(c.P, .085, 15, 3) - .5; strewn(c, (.20 + .46 * step(-12, -3, rim_ + 22 * soft_)) * (1 - .5 * side) * (.55 + .8 * step(.3, .7, cloud(c.P, .3, 29, 3)))); TORN[state] and torn_up(c, TORN[state])
def slabside(c, pad):
    """A plate whose own side is pale concrete, and earth where the ground falls away below it: it goes steeply down, so no wedge of another colour lies on the ground"""
    pad(c); side = step(.9, .82, np.abs(c.N[:, 2])) * (c.z < .7) if np.ptp(c.z) > .5 else c.all * 0; low = step(-.1, -.9, c.z + .5 * (cloud(c.P, .5, 5, 2) - .5)); c.col = mix(c.col, mix(np.broadcast_to(PALE * .95, c.col.shape), EARTH, low), side); c.lies = np.where(side > .5, .55 * low, c.lies)
