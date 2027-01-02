# What stands in yards, camps and building sites: crates of fruit, packing cases, boxes of ammunition, barrels, nets, a tank on wheels, timber, a small pump, a chimney pipe, a switch box, missiles on a rack, broken concrete, a level crossing, a hose, a gallows, a tower of bamboo.
# Most have a form for when they are hit. All of them have one picture (works.py), in which what has burnt is a second, smaller field beside the whole one.
from things.works import *

WOOD, PALE, OLD, RUST_, SOOT_ = rgb(176, 134, 78), rgb(208, 176, 118), rgb(112, 92, 72), rgb(120, 72, 46), rgb(30, 27, 25)
CONCRETE, BAMBOO = rgb(120, 114, 105), rgb(182, 154, 84)


# ---------------------------------------------------------------- paint
def burnt(paint, share=.42, size=3., left=.74):
    """The same after a fire: dark, with ragged black fields. left: how light it still is."""
    def skin(f): paint(f); f.times(left); f.lay(.45 * f.spots(.5, size * 1.2, 41, edge=.6), rgb(74, 52, 38)); f.lay(.86 * f.spots(share, size, 42, edge=.35), SOOT_)
    return skin
def struck(paint, left=.8):
    """The same where something has gone through it: a black star with splinters round it."""
    def skin(f): paint(f); f.times(left); x, y = f.x - f.wide / 2, f.y - f.high / 2; r, a = np.hypot(x, y), np.arctan2(y, x); q = r / (f.wide * .5) * (1 - .38 * np.sin(5 * a + 1) - .2 * np.sin(9 * a)) + .12 * f.fog(1.2, 7); f.lay(.8 * step(.95, .25, q), rgb(44, 36, 30)); f.lay(step(.34, .24, q), rgb(12, 11, 10)); f.lay(.5 * f.spots(.25, 2, 9), SOOT_)
    return skin
def crate(f):
    """A packing case of boards in a frame, a plain label on it and two dark bands of a stencil that nobody can read."""
    f.boards(1.16, WOOD * .9, tone=.14, grain=.12); d = np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y)); frame = step(.86, .8, d); f.times(.62, np.exp(-((d - .98) / .15) ** 2)); f.lay(frame, WOOD * 1.02); f.times(1.14, step(.22, .06, d)); f.times(.7, np.exp(-(np.abs(np.abs(f.x - f.wide / 2) - np.abs(f.y - f.high / 2) - (f.wide - f.high) / 2) / .1) ** 2) * frame)
    f.lay(f.box(1.3, 3.1, 2.9, 5.2, .06), rgb(206, 198, 186)); f.lay(f.box(1.3, 4.1, 2.9, 5.2, .06), rgb(176, 48, 40)); [f.lay(.7 * f.box(3.6, y, 5.6, y + .32, .08) * step(.25, .35, np.abs((f.x * 1.6) % 1 - .5)), rgb(64, 50, 36)) for y in (4.7, 4.1)]; f.lay(.3 * f.spots(.18, 1.6, 6), rgb(128, 92, 54))
def case(f):
    """A black case with bright edges, ball corners and a latch."""
    f.tone(rgb(42, 43, 45), .12, 2); d = np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y)); f.lay(step(.36, .3, d), rgb(176, 178, 176)); f.times(.5, np.exp(-((d - .42) / .08) ** 2)); [f.lay(f.disc(x, y, .58, .06), rgb(196, 198, 196)) for x in (.34, f.wide - .34) for y in (.34, f.high - .34)]; f.seam(f.y - f.high * .62, .06, .5, 1.5)
    for x in (1.15, f.wide - 1.15): f.lay(f.box(x - .36, f.high * .62 - .5, x + .36, f.high * .62 + .3, .05), rgb(160, 162, 160))
    f.lay(f.box(f.wide / 2 - .75, f.high * .62 - .75, f.wide / 2 + .75, f.high * .62 + .2, .05), rgb(104, 106, 106)); f.lay(f.box(f.wide / 2 - .5, f.high * .62 - .5, f.wide / 2 + .5, f.high * .62 - .05, .05), rgb(24, 24, 25))
def caselid(f): f.tone(rgb(46, 47, 49), .1, 2); d = np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y)); f.lay(step(.34, .28, d), rgb(182, 184, 182)); f.times(.5, np.exp(-((d - .4) / .08) ** 2)); [f.lay(f.disc(x, y, .55, .06), rgb(200, 202, 200)) for x in (.34, f.wide - .34) for y in (.34, f.high - .34)]
def ammo(f):
    """Five rows of two boxes of sheet steel, a handle at each."""
    f.tone(rgb(58, 76, 71), .08, 3); x, y = f.x % (f.wide / 2), f.y % (f.high / 5); w, h = f.wide / 2, f.high / 5; n = np.floor(f.x / w) * 5 + np.floor(f.y / h); d = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)); f.col = f.col * (1 + .07 * np.sin(n * 2.4))[..., None]; f.times(1.28, step(.3, .22, d) * step(.08, .12, d)); f.times(.3, step(.1, .05, d)); f.times(.72, np.exp(-((d - .36) / .09) ** 2)); f.times(.45, step(.06, -.02, np.maximum(np.abs(x - w / 2) - .5, np.abs(y - h * .55) - .2))); f.times(1.3, step(.1, .04, np.abs(y - h * .55 - .28)) * (np.abs(x - w / 2) < .5)); f.lay(.45 * f.spots(.1, 1.2, 5), rgb(104, 82, 58))
def ammolid(f): f.tone(rgb(64, 84, 79), .07, 3); x = f.x % (f.wide / 2); w = f.wide / 2; d = np.minimum(np.minimum(x, w - x), np.minimum(f.y, f.high - f.y)); f.times(1.25, step(.3, .2, d) * step(.07, .11, d)); f.times(.35, step(.09, .05, d)); f.times(.7, np.exp(-((d - .4) / .09) ** 2)); f.lay(.4 * f.spots(.1, 1.4, 5), rgb(108, 86, 60)); f.times(.7, step(.1, .04, np.abs(np.abs(f.y - f.high / 2) - 1.3)) * (d > .5))
def fruit(f, size, colours, leaf, share=.12):
    """Heaped fruit: each round, light from above, the gaps between them dark."""
    g = np.random.default_rng(f.seed); n, m = int(f.wide / size) + 2, int(f.high / size / .86) + 2; P = np.array([((i + .5 * (j % 2) + g.uniform(-.16, .16)) * size, (j * .86 + g.uniform(-.14, .14)) * size) for i in range(n) for j in range(m)]); d = np.hypot(f.x[..., None] - P[:, 0], f.y[..., None] - P[:, 1]); k = d.argmin(-1); r = d.min(-1) / size; dx, dy = f.x - P[k, 0], f.y - P[k, 1]; c = np.array(colours)[g.integers(0, len(colours), len(P))[k]]
    f.col = c * (np.clip(1.18 - 1.5 * r ** 2, .2, 2) * (1 + .5 * (dy - .4 * dx) / size))[..., None]; f.lay(.7 * step(.16, .06, np.hypot(dx + .14 * size, dy - .18 * size) / size), rgb(250, 232, 200)); f.lay(step(.52, .64, r), rgb(34, 24, 18)); f.lay(.95 * f.spots(share, size * .9, 5, edge=.15), leaf)
def apples(f): fruit(f, .98, [rgb(172, 44, 38), rgb(184, 58, 44), rgb(152, 36, 36), rgb(150, 160, 70)], rgb(66, 92, 40)); [f.lay(f.box(x - .2, -1, x + .2, 9, .06), rgb(104, 72, 46)) for x in (f.wide / 2,)]; cloth = f.box(0, -1, 1.7, 9, .05) + f.box(f.wide / 2 + .2, -1, f.wide / 2 + 1.9, 9, .05); q = (np.floor(f.x / .42) + np.floor(f.y / .42)) % 2; f.lay(cloth, rgb(206, 198, 186)); f.lay(cloth * q * .8, rgb(96, 62, 54)); f.times(.6, step(.6, 0, np.minimum(f.y, f.high - f.y)))
def oranges(f): fruit(f, .92, [rgb(224, 138, 30), rgb(232, 156, 42), rgb(212, 120, 26)], rgb(92, 112, 44), .05); f.times(.6, step(.5, 0, np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y))))
def trough(f): f.boards(2.03, rgb(122, 78, 52), tone=.22, grain=.2); f.times(1.2, step(f.high - .3, f.high - .1, f.y)); f.lay(.5 * f.spots(.3, 2.6, 4, stretch=(.5, 1)), rgb(80, 54, 40)); [(f.lay(f.box(x - .45, 0, x + .45, f.high, .06), rgb(104, 66, 46)), f.times(.6, np.exp(-((f.x - x - .55) / .12) ** 2)), [f.lay(f.disc(x, y, .12), rgb(46, 38, 34)) for y in (1, 3, 5)]) for x in (.6, f.wide / 2, f.wide - .6)]; f.times(.75, step(.9, 0, f.y))
def staves(f): f.boards(1.17, rgb(100, 60, 74), along='y', tone=.2, grain=.16); [f.lay(f.box(-1, y - .28, 9, y + .28, .05), rgb(70, 52, 60)) for y in (1.1, 3.9)]; f.lay(.35 * f.spots(.25, 1.6, 4), rgb(88, 48, 50)); f.times(1.18, step(f.high - .3, f.high - .1, f.y)); f.times(.72, step(.7, 0, f.y))
def keg(f):
    """Around a barrel, from its foot to its rim: staves of pale oak, four hoops of iron."""
    f.boards(f.wide / 14, rgb(178, 138, 66), along='y', seam=.09, tone=.26, grain=.16); [(f.lay(f.box(-1, y - .5, 99, y + .5, .05), rgb(74, 74, 76)), f.times(1.5, np.exp(-((f.y - y - .26) / .12) ** 2)), f.times(.55, np.exp(-((f.y - y + .62) / .14) ** 2))) for y in (.6, 3.1, 5.9, 8.4)]; f.lay(.35 * f.spots(.2, 1.5, 4, stretch=(1, .4)), rgb(112, 82, 46))
def keglid(f): f.boards(1.15, rgb(188, 150, 76), tone=.2, grain=.14); r = np.hypot(f.x - f.wide / 2, f.y - f.high / 2) / (f.wide / 2); f.lay(step(.84, .88, r), rgb(74, 74, 76)); f.times(.55, np.exp(-((r - .8) / .05) ** 2)); f.lay(f.disc(f.wide / 2, f.high * .72, .3), rgb(70, 52, 34))
def netted(f):
    """Goods under a net, spread out from the top: a dark cover, and ropes that run slanting over it."""
    f.tone(rgb(33, 36, 27), .2, 5); r = np.hypot(f.x - f.wide / 2, f.y - f.high / 2); u, v = (f.x + f.y) / 2 ** .5 + .35 * f.fog(6, 3), (f.x - f.y) / 2 ** .5 + .35 * f.fog(6, 4); p = 1.25; d = np.minimum(np.abs(u % p - p / 2), np.abs(v % p - p / 2)); f.times(.66, np.exp(-((d - .22) / .2) ** 2)); f.lay(.9 * step(.17, .07, d), rgb(90, 88, 65)); f.lay(step(.34, .2, np.abs(r - f.wide / 2 + .55)), rgb(108, 102, 75)); f.times(.7, step(f.wide / 2 - 3.5, f.wide / 2 - .8, r))
def camo(f):
    """A net with rags of green and brown tied into it, full of holes."""
    f.tone(rgb(70, 74, 42), .1, 3); f.lay(f.spots(.34, 1.5, 3, edge=.15), rgb(44, 49, 29)); f.lay(f.spots(.2, 1.2, 8, edge=.15), rgb(98, 94, 58)); p = .95; d = np.minimum(np.abs(f.x % p - p / 2), np.abs(f.y % p - p / 2)); line = step(.13, .05, d); edge = np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y)); rag = f.spots(.48, 1., 5, edge=.12, rag=.7); f.hole = (1 - np.maximum(np.maximum(line, rag), step(.3, .2, edge))) * 1.; f.times(.8, line * (1 - rag))
def tank(f):
    """Half around the tank of a trailer, from its lowest line to its top, along it: plates, bands of rivets, stains that have run down."""
    f.tone(rgb(64, 69, 62), .1, 9); f.runs(rgb(54, 58, 52), .5, 15, 4, 4, None, .7); f.runs(RUST_, .4, 9, 7, 9, f.high - 3, .4)
    for x in (.9, 14, 27.5, 41, 54): f.times(1.22, step(.6, .5, np.abs(f.x - x))); f.times(.6, np.exp(-((f.x - x - .75) / .16) ** 2)); f.times(.66, step(.6, .5, np.abs(f.x - x)) * step(.3, .15, np.abs(f.y % 1.3 - .65)))
    f.times(.62, np.exp(-((f.y - 12.2) / .15) ** 2)); f.lay(.3 * f.spots(.2, 6, 6, edge=.7), rgb(88, 90, 79)); f.times(.6, step(5, 0, f.y)); f.times(1.1, step(f.high - 4, f.high - 1, f.y))
def tankend(f): f.tone(rgb(63, 68, 61), .1, 5); r = np.hypot((f.x - f.wide / 2) / f.wide, (f.y - f.high / 2) / f.high) * 2; f.times(1.18, step(.84, .92, r)); f.times(.62, np.exp(-((r - .8) / .05) ** 2)); f.runs(rgb(54, 56, 50), .5, 9, 3, 4, 13, .6); f.lay(.3 * f.spots(.2, 3, 5), RUST_)
def walkway(f): f.tone(rgb(76, 70, 59), .1, 3); f.times(.72, step(.3, .5, np.abs((f.x + f.y) * .8 % 1 - .5)) * (np.abs(f.y - f.high / 2) < f.high / 2 - .35)); f.times(1.25, step(f.high / 2 - .35, f.high / 2 - .15, np.abs(f.y - f.high / 2))); [f.lay(f.box(x - 1.3, .9, x + 1.3, f.high - .9, .1), rgb(74, 78, 68)) for x in (13, 34)]; f.lay(.4 * f.spots(.25, 3, 4), RUST_)
def locker(f): f.tone(rgb(78, 86, 78), .08, 4); f.rim(.2, 1.25); [f.seam(np.maximum(np.abs(f.x - x) - 3.2, np.abs(f.y - 3.3) - 2.5), .13, .5, 1.1) for x in (3.9, 11)]; [f.lay(f.box(x - .6, 3.1, x + .6, 3.5, .06), rgb(40, 42, 40)) for x in (3.9, 11)]; f.lay(.4 * f.spots(.15, 2, 4), RUST_)
def wheel(f): r = np.hypot(f.x - f.wide / 2, f.y - f.high / 2) / (f.wide / 2); f.tone(rgb(40, 39, 38), .1, 2); f.times(1.3, np.exp(-((r - .8) / .05) ** 2)); f.lay(step(.58, .54, r), rgb(98, 100, 92)); f.lay(step(.44, .4, r), rgb(60, 62, 58)); f.lay(step(.2, .16, r), rgb(112, 108, 96)); a = np.arctan2(f.y - f.high / 2, f.x - f.wide / 2); f.lay(step(.06, .03, np.abs(r - .31)) * step(.3, .5, np.abs((a * 4 / np.pi) % 1 - .5) * 2), rgb(28, 28, 28))
def tyre(f): f.tone(rgb(44, 42, 40), .1, 2); f.times(.6, step(.3, .45, np.abs((f.x * 1.1) % 1 - .5)))
def rubber(f):
    """Tires piled on each other, half around: a row each 1.27, its tread in blocks, dust in the joints."""
    f.tone(rgb(42, 40, 38), .12, 3); t = f.y % 1.27 / 1.27; f.times(1.3, np.exp(-((t - .72) / .16) ** 2)); f.times(.3, step(.14, .02, np.minimum(t, 1 - t))); f.times(.7, step(.3, .46, np.abs((f.x * 1.5 + np.floor(f.y / 1.27) * .4) % 1 - .5)) * (np.abs(t - .5) < .3)); f.lay(.35 * f.spots(.25, 2, 5), rgb(104, 88, 70))
def ring(f):
    """A tire from above, and the dark in its middle."""
    r = np.hypot(f.x - f.wide / 2, f.y - f.high / 2) / (f.wide / 2); f.tone(rgb(66, 62, 58), .12, 2); f.times(1.3, np.exp(-((r - .76) / .09) ** 2)); f.times(.62, np.exp(-((r - .94) / .04) ** 2)); f.lay(.35 * f.spots(.3, 1.4, 4), rgb(112, 96, 78)); f.lay(step(.6, .5, r), rgb(16, 15, 15)); f.times(1.5, np.exp(-((r - .58) / .03) ** 2))
def redwheel(f):
    """A wheel of an old car, its rim of rusty red paint."""
    wheel(f); r = np.hypot(f.x - f.wide / 2, f.y - f.high / 2) / (f.wide / 2); f.lay(step(.64, .6, r), rgb(164, 84, 62)); f.times(.6, np.exp(-((r - .46) / .05) ** 2)); f.lay(step(.22, .17, r), rgb(64, 42, 36)); a = np.arctan2(f.y - f.high / 2, f.x - f.wide / 2); f.lay(step(.07, .04, np.abs(r - .33)) * step(.4, .6, np.abs((a * 2.5 / np.pi) % 1 - .5) * 2), rgb(74, 42, 36)); f.lay(.4 * f.spots(.25, 1, 5) * (r < .6), rgb(104, 62, 48))
def gravel(f): from_stones(f, .62, rgb(114, 112, 110), .5)
def from_stones(f, size, colour, much):
    from vehicles.debris import stones
    who, edge = stones(f, size * f.k, 7); f.col = np.array(colour) * (1 - much / 2 + much * who)[..., None]; f.times(.5, step(.2 * size * f.k, .05 * size * f.k, edge)); f.times(1.15, f.fog(5, 3)); f.lay(.5 * (who > .88), rgb(186, 184, 180))
def rolled(f):
    """A rusty beam of steel: a flange above and below, its web in the shade between them."""
    f.tone(rgb(124, 72, 50), .14, 5, (.5, 1)); m = np.abs(f.y / f.high - .5); f.times(.55, step(.34, .28, m)); f.times(1.25, step(f.high - .35, f.high - .1, f.y)); f.lay(.45 * f.spots(.25, 2, 4, stretch=(.4, 1)), rgb(86, 52, 44)); f.lay(.3 * f.spots(.12, 1.5, 8, stretch=(.4, 1)), rgb(168, 108, 74))
def ties(f): f.boards(1.9, rgb(182, 154, 98), tone=.44, grain=.34, seam=.2); f.lay(.6 * f.spots(.25, 3, 4, stretch=(.3, 1)), rgb(126, 98, 62)); f.times(1.15, step(.35, .15, 1.9 - f.y % 1.9))
def tieends(f): f.tone(rgb(176, 148, 92), .1, 3); i, j = np.floor(f.x / 2).astype(int), np.floor(f.y / 1.9).astype(int); g = np.random.default_rng(6); f.col = f.col * g.uniform(.72, 1.14, (40, 20))[i, j][..., None]; x, y = f.x % 2 - 1, f.y % 1.9 - .95; f.times(.35, step(.72, .88, np.maximum(np.abs(x), np.abs(y)))); f.times(.84, .5 + .5 * np.cos(np.hypot(x, y) * 16))
def beamwood(f): f.boards(f.high / 2, PALE * 1.38, tone=.12, grain=.2); f.lay(.3 * f.spots(.2, 3, 4, stretch=(.3, 1)), rgb(196, 152, 92))
def labelled(f): beamwood(f); [(f.lay(f.box(x, .6, x + 1, 2.3, .05), rgb(206, 196, 168)), f.lay(f.disc(x + .5, 1.6, .3, .05), rgb(58, 74, 124))) for x in (1.2, 4.9, 6.9)]; [f.lay(f.box(x - .22, -1, x + .22, 9, .05), rgb(70, 72, 74)) for x in (3.4, 12)]
def log(f):
    """Around a trunk without its bark, along it."""
    f.boards(.8, rgb(136, 118, 96), tone=.12, grain=.24, seam=.04); f.lay(.45 * f.spots(.25, 2, 4, stretch=(.3, 1)), rgb(92, 78, 64)); f.lay(.35 * f.spots(.12, 1.6, 8, stretch=(.25, 1)), rgb(178, 164, 142)); f.times(.66, step(1.2, 0, f.y))
def logend(f): r = np.hypot(f.x - 1, f.y - 1); f.tone(rgb(158, 136, 104), .06, 1); f.times(.84, .5 + .5 * np.cos(r * 18)); f.times(.6, step(.8, 1, r))
def darkwood(f): f.boards(f.high, rgb(84, 72, 62), tone=.1, grain=.3); f.times(1.2, step(f.high - .3, f.high - .1, f.y)); f.lay(.35 * f.spots(.15, 2, 4, stretch=(.3, 1)), rgb(124, 108, 92))
def engine(f):
    """The housing of a small motor: worn white paint over rust, cooling ribs, a pipe flange."""
    f.tone(rgb(182, 176, 164), .07, 3); f.lay(.8 * f.spots(.3, 2, 4), rgb(122, 76, 54)); f.times(.6, step(.3, .45, np.abs((f.x * 1.4) % 1 - .5)) * f.box(.8, .8, 4.8, f.high - .8)); f.lay(f.disc(6.4, 2.6, .9, .08), rgb(74, 66, 62)); f.lay(f.disc(6.4, 2.6, .5, .08), rgb(150, 142, 130)); f.rim(.16, 1.2)
def motor(f): f.tone(rgb(96, 84, 62), .1, 2); f.rim(.2, 1.3); f.times(.6, step(.25, .4, np.abs((f.y * 1.3) % 1 - .5)) * f.box(.6, .6, f.wide - .6, f.high - .6)); f.lay(.5 * f.spots(.2, 1.2, 4), RUST_)
def rod(f): f.tone(rgb(92, 72, 54), .12, 3); f.times(1.3, step(f.high - .25, f.high - .1, f.y)); f.lay(.4 * f.spots(.3, 2, 4), rgb(122, 74, 50))
def pipe(f):
    """Around a tall chimney of short lengths, a collar at each joint: pale paint, a dark red top, black and rust low down where smoke and rain have been."""
    f.tone(rgb(206, 200, 195), .06, 7); [f.times(.72, step(.75, .5, np.abs(f.y - y))) for y in np.arange(4, 72, 4.1)]; f.runs(rgb(128, 96, 76), .6, 20, 3, 4, f.high - 13, .6); f.runs(rgb(116, 84, 68), .5, 16, 3, 9, 46, .6); f.lay(step(f.high - 12, f.high - 12.3, f.high * 2 - 24.3 - f.y) * (f.y > f.high - 12.2), rgb(116, 46, 38)); f.lay(.6 * step(30, 8, f.y + 7 * f.fog(5, 5)), rgb(70, 60, 54)); f.lay(.6 * f.spots(.3, 4, 6) * step(22, 5, f.y), rgb(122, 82, 54)); f.lay(.8 * step(f.high - 4, f.high, f.y), rgb(40, 30, 28))
def cabinet(f):
    """Doors of a switch box: two leaves, slots, a plain yellow warning plate with a dark bolt."""
    f.tone(rgb(64, 78, 76), .07, 4); f.rim(.2, 1.2); [f.seam(np.maximum(np.abs(f.x - x) - 2.35, np.abs(f.y - 6) - 4.5), .1, .5, 1.12) for x in (3.1, 8.2)]; f.times(.5, step(.3, .45, np.abs((f.y * 1.7) % 1 - .5)) * (f.box(1.7, 8, 4.5, 9.8) + f.box(6.8, 8, 9.6, 9.8))); f.lay(f.box(5, 5.2, 5.25, 6.6, .05), rgb(44, 50, 48)); tri = np.maximum(-(f.y - 3.6), (np.abs(f.x - 8.2) * 1.7 + f.y - 5.6)); f.lay(step(.05, -.05, tri), rgb(206, 168, 52)); f.lay(step(.05, -.05, np.maximum(np.abs(f.x - 8.2) - .12, np.abs(f.y - 4.3) - .5)), rgb(40, 36, 30)); f.times(.7, step(1.6, .2, f.y)); f.lay(.35 * f.spots(.1, 1.6, 5), RUST_)
def plate(f): f.tone(rgb(66, 79, 78), .07, 4); f.rim(.2, 1.22); [f.lay(f.disc(x, y, .16), rgb(54, 62, 60)) for x in (.6, f.wide - .6) for y in (.6, f.high - .6)]; f.lay(.3 * f.spots(.12, 2, 5), rgb(124, 112, 88))
def missile(f):
    """Around a missile, along it: pale grey, a red ring behind the warhead, black at the nozzle."""
    f.tone(rgb(208, 211, 212), .05, 2); f.lay(f.box(9.1, -1, 10.5, 9, .06), rgb(176, 42, 38)); f.lay(f.box(0, -1, .7, 9, .06), rgb(70, 70, 72)); [f.seam(f.x - x, .06, .55, 1.1) for x in (2.6, 6, 11.2)]; f.times(.8, step(1.2, .2, f.y)); f.lay(.4 * f.spots(.12, 1., 4), rgb(120, 116, 110))
def tread(f): f.tone(rgb(112, 86, 72), .1, 3); q = np.minimum(np.abs((f.x + f.y) % 1.1 - .55), np.abs((f.x - f.y) % 1.1 - .55)); f.times(.76, step(.14, .06, q)); f.rim(.35, 1.3); f.lay(.4 * f.spots(.25, 2, 4), rgb(78, 56, 48))
def broken(f):
    """Concrete as it broke: pale, full of stones, with irons that have rusted over it."""
    from_stones(f, .9, CONCRETE, .34); f.lay(.35 * f.spots(.3, 4, 3, edge=.7), rgb(112, 106, 98)); [f.lay(.9 * step(.18, .08, np.abs(f.y - y - .5 * np.sin(f.x * .5 + y))) * step(.35, .5, .5 + .5 * f.fog(3, int(y))), rgb(112, 64, 42)) for y in (2.4, 6.6)]
def cast(f): f.tone(CONCRETE, .08, 4); f.lay(.4 * f.spots(.25, 3, 4, edge=.6), rgb(122, 114, 104)); [f.lay(f.disc(x, y, .3), rgb(92, 86, 80)) for x in np.arange(1.5, f.wide, 3.5) for y in (1.6, f.high - 1.6)]; f.times(1.15, step(f.high - .35, f.high - .1, f.y)); f.lay(.35 * f.spots(.1, 2, 8), rgb(150, 92, 66)); f.runs(rgb(104, 98, 90), .4, 6, 3, 5, None, .4)
def ruin(f):
    """A piece of a house wall, with what is left of a window in it."""
    f.tone(rgb(124, 117, 108), .1, 3); [(f.lay(f.box(.9 + 3 * i, 1 + 4.8 * j, 3 + 3 * i, 4.4 + 4.8 * j, .08), rgb(150, 145, 135)), f.lay(f.box(1.3 + 3 * i, 1.4 + 4.8 * j, 2.6 + 3 * i, 4 + 4.8 * j, .08), rgb(34, 36, 38))) for i in (0, 1) for j in (0, 1)]; f.lay(.5 * f.spots(.3, 2.4, 4), rgb(92, 80, 70)); f.lay(.5 * f.spots(.14, 2, 8), rgb(140, 84, 64))
def litter(f):
    """Chips and dust round broken concrete; one sees the ground between them."""
    f.tone(rgb(110, 104, 96), .1, 2); g = np.random.default_rng(f.seed); on = np.zeros_like(f.x); x0, y0 = f.wide / 2, f.high / 2
    for i in range(95): r = g.uniform(0, 1) ** .7 * f.wide * .48; a = g.uniform(0, 6.3); x, y, s, t = x0 + r * np.cos(a), y0 + r * np.sin(a) * f.high / f.wide, g.uniform(.25, 1.15) * (1.15 - .7 * r / f.wide * 2), g.uniform(0, 3); u, v = (f.x - x) * np.cos(t) + (f.y - y) * np.sin(t), (f.y - y) * np.cos(t) - (f.x - x) * np.sin(t); m = step(.06, -.06, np.maximum(np.abs(u) + .3 * np.abs(v), np.abs(v) * g.uniform(1, 1.8)) - s); f.col = mix(f.col, np.array(rgb(140, 134, 124)) * g.uniform(.5, 1.1) * (1 + .5 * np.clip(v / s, -1, 1)[..., None] * .5), m); on = np.maximum(on, m)
    dust = f.spots(.4, 1.1, 9, edge=.2, rag=.8) * step(.78, .5, np.hypot((f.x - x0) / f.wide, (f.y - y0) / f.high) * 2 + .1 * f.fog(4, 3)); f.col = mix(f.col, rgb(82, 75, 67), dust * (1 - on)); f.hole = 1 - np.maximum(on, dust)
def drumside(f): cast(f); f.seam(f.y - f.high + 1.1, .12, .6, 1.12); f.times(.7, step(2, 0, f.y))
def drumtop(f): f.tone(rgb(146, 142, 128), .07, 6); r = np.hypot(f.x - f.wide / 2, f.y - f.high / 2) / (f.wide / 2); f.times(1.1, step(.9, .94, r)); f.times(.66, np.exp(-((r - .88) / .018) ** 2)); f.lay(.3 * f.spots(.25, 5, 4, edge=.8), rgb(150, 144, 130)); f.lay(.35 * step(.25, .15, np.abs(r - .5) * 10), rgb(140, 134, 122))
def gantry(f):
    """The girder over a level crossing: a pale frame, diagonals, dark behind them."""
    f.tone(rgb(62, 64, 68), .08, 4); x, h = f.x % 6.2, f.high; d = np.abs(f.y - h * np.abs(((f.x / 6.2) % 2) - 1)) / 1.17; f.lay(step(.24, .12, d), rgb(214, 215, 211)); f.lay(step(.24, .12, np.minimum(x, 6.2 - x)), rgb(214, 215, 211)); f.lay(step(.46, .36, np.minimum(f.y, h - f.y)), rgb(230, 231, 226)); f.lay(.45 * f.spots(.1, 1.2, 5), RUST_)
def signal(f):
    """Two red lamps, dark by day, on a black board."""
    f.tone(rgb(26, 26, 28), .08, 2)
    for x in (1.65, 4.95): r = np.hypot(f.x - x, f.y - f.high / 2); f.lay(step(1.3, 1.2, r), rgb(74, 74, 76)); f.lay(step(1.08, 1., r), rgb(150, 30, 26)); f.lay(.7 * step(.45, .2, np.hypot(f.x - x + .3, f.y - f.high / 2 - .35)), rgb(232, 120, 96))
def pole(f): f.tone(rgb(226, 226, 220), .04, 3); f.lay(.4 * f.spots(.12, 1.5, 4), RUST_); f.times(.7, step(f.high * .3, 0, f.y)); f.seam(f.x % 9 - .1, .1, .6)
def barrier(f): f.tone(rgb(226, 224, 216), .05, 3); f.lay(step(.48, .52, np.abs((f.x + f.y) / 5 % 1 - .5) * 2), rgb(172, 46, 38)); f.lay(.4 * f.spots(.1, 1.5, 4), rgb(126, 106, 92))
def crossed(f): f.tone(rgb(214, 212, 204), .04, 3); x, y = f.x - f.wide / 2, f.y - f.high / 2; d = np.minimum(np.abs(x + y), np.abs(x - y)) / 2 ** .5; f.hole = 1 - step(.52, .42, d) * step(f.wide * .68, f.wide * .66, np.hypot(x, y) * 1.) ; f.lay(step(.4, .46, d), rgb(150, 40, 34))
def coil(f):
    """A hose that lies in rings, seen from above."""
    r = np.hypot(f.x - f.wide / 2, f.y - f.high / 2) + .09 * np.arctan2(f.y - f.high / 2, f.x - f.wide / 2); f.tone(rgb(146, 138, 142), .08, 2); t = (r / .58) % 1; f.times(1.2, np.exp(-((t - .4) / .2) ** 2)); f.times(.35, step(.2, .05, np.minimum(t, 1 - t))); a = np.arctan2(f.y - f.high / 2, f.x - f.wide / 2); f.times(.88, step(.2, .6, np.abs((a * 14 + r * 3) % 1 - .5) * 2)); f.lay(step(.5, .35, r), rgb(54, 48, 46))
def nozzle(f): f.tone(rgb(206, 166, 44), .06, 1); f.lay(f.box(1, -1, 1.9, 9, .06), rgb(158, 40, 34)); f.times(.7, step(.5, .1, f.y))
def deckwood(f): f.boards(2.5, rgb(115, 93, 78), along='y', tone=.34, grain=.26, ends=19, seam=.18); f.lay(.4 * f.spots(.25, 4, 4, edge=.7), rgb(88, 70, 60)); [f.lay(f.disc(x + .6, y, .16), rgb(50, 44, 40)) for x in np.arange(0, 15, 2.5) for y in (1, 18, 36)]
def sidewood(f): f.boards(1.75, rgb(110, 90, 76), tone=.24, grain=.24, ends=12); f.times(.72, step(1.5, 0, f.y)); f.times(1.15, step(f.high - .3, f.high, f.y))
def noose(f): y = f.y; f.tone(rgb(176, 148, 92), .1, 1); loop = np.abs(np.hypot((f.x - 1.2) / .8, (y - 1.7) / 1.5) - 1) * 1.; f.hole = 1 - np.maximum(step(.24, .14, np.abs(f.x - 1.2)) * (y > 3.1), step(.3, .18, loop)); f.times(.6, step(.3, .5, np.abs((y * 2.4 + f.x) % 1 - .5) * 2)); knot = f.box(.85, 3, 1.55, 5, .05); f.hole = f.hole * (1 - knot); f.times(1.15, knot)
def cane(f): f.tone(BAMBOO, .07, 3); n = f.x % 3.4; f.times(.5, np.exp(-((n - 1.7) / .09) ** 2)); f.times(1.25, np.exp(-((n - 1.95) / .16) ** 2)); f.lay(.35 * f.spots(.2, 2, 4, stretch=(.3, 1)), rgb(142, 128, 66)); f.times(.7, step(f.high * .35, 0, f.y))
def mat(f): f.boards(.78, BAMBOO * .92, along='y', seam=.14, tone=.5, grain=.24); [f.times(.55, np.exp(-((f.y - y) / .2) ** 2)) for y in (1.6, f.high / 2, f.high - 1.6)]; f.lay(.4 * f.spots(.18, 3, 4), rgb(128, 84, 52)); f.hole = step(.3, .42, np.abs((f.x / .78) % 1 - .5)) * f.spots(.3, 2, 6, edge=.1)
def red(f): f.boards(2, rgb(154, 72, 62), along='y', tone=.1, grain=.16, ends=16); f.lay(.3 * f.spots(.2, 3, 4, edge=.7), rgb(186, 110, 96)); f.times(.66, step(.6, 0, np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y))))
def greenwood(f): f.boards(f.high, rgb(106, 120, 84), tone=.1, grain=.2); f.times(1.15, step(f.high - .3, f.high - .1, f.y)); f.lay(.4 * f.spots(.2, 2, 4, stretch=(.4, 1)), rgb(72, 80, 58))
def sack(f): f.tone(rgb(82, 58, 48), .12, 1.5); f.rim(.15, 1.2); f.seam(f.x - f.wide / 2, .06, .6)

S, R = dict(up=.34), dict(up=.23)          # what lies on them: a film of sand, and snow all over or in patches, where one knows a thing by its colour
T = dict(crate=(7, 7.2, 14, crate), crate_d=(7, 7.2, 12, struck(crate, .9)), case=(5.2, 5.2, 14, case, dict(rough=.6)), caselid=(5.2, 5.2, 12, caselid, dict(rough=.6, up=.3)), case_d=(5.2, 5.2, 10, struck(caselid)), ammo=(5.5, 11.8, 13, ammo, dict(rough=.7)), ammolid=(5.5, 5.5, 13, ammolid, dict(rough=.7, up=.34)), ammo_d=(5.5, 11.8, 9, burnt(ammo)), ammolid_d=(5.5, 5.5, 9, burnt(ammolid)),
         apples=(15.8, 5, 14, apples), oranges=(6.4, 3.4, 14, oranges), trough=(16.7, 6.1, 10, trough), staves=(7, 4.9, 12, staves), keg=(21, 9, 10, keg), keglid=(5.6, 5.6, 11, keglid, R), keg_d=(21, 9, 7, burnt(keg, left=.56)), keglid_d=(5.6, 5.6, 8, burnt(keglid)), netted=(25, 25, 8, netted, dict(up=.34)), netted_d=(25, 25, 5, burnt(netted, .55, left=.45)), camo=(21.4, 18.4, 9, camo, dict(up=.2)), camo_d=(21.4, 18.4, 7, burnt(camo)),
         tank=(55, 24, 6, tank, dict(rough=.7, up=.2)), tank_d=(55, 24, 4, burnt(tank, .36, 6.)), tankend=(16.6, 12.6, 7, tankend), walkway=(50, 5, 7, walkway, S), locker=(15, 6.6, 8, locker), wheel=(5.8, 5.8, 10, wheel), tyre=(18, 2, 6, tyre), rubber=(10.5, 11.4, 8, rubber), ring=(6.6, 6.6, 10, ring, S), rubber_d=(10.5, 11.4, 5, burnt(rubber, left=.5)), ring_d=(6.6, 6.6, 7, burnt(ring, left=.5)), redwheel=(5.6, 5.6, 12, redwheel, dict(up=.2)), gravel=(14, 14, 8, gravel, S), gravel_d=(14, 14, 5, burnt(gravel)), rolled=(20, 2.6, 9, rolled, dict(up=.2)), ties=(16, 9.5, 8, ties, R), ties_d=(16, 9.5, 6, burnt(ties, .28, left=.86), R), tieends=(16, 9.5, 8, tieends), beamwood=(15.3, 4.8, 9, beamwood, R), labelled=(15.3, 3, 11, labelled), log=(21, 4.8, 8, log), log_d=(21, 4.8, 6, burnt(log, .68)), darkwood_d=(20, 1.1, 6, burnt(darkwood, .6)), pole_d=(30, 2, 5, burnt(pole)), barrier_d=(20, 1.3, 6, burnt(barrier)), nozzle_d=(2.8, 1.4, 8, burnt(nozzle, .4, 1)), logend=(2, 2, 12, logend, S), darkwood=(20, 1.1, 10, darkwood),
         engine=(8, 5, 11, engine), motor=(3.4, 4, 11, motor), rod=(22, .8, 9, rod), pipe=(26, 83, 3.4, pipe), cabinet=(11.3, 11.3, 11, cabinet), plate=(7, 11.3, 9, plate, S), cabinet_d=(11.3, 11.3, 7, burnt(cabinet, .34, left=.95)), plate_d=(7, 11.3, 6, burnt(plate, .34, left=.95)), missile=(13, 4, 12, missile, dict(rough=.6)), tread=(9, 9.6, 9, tread, S), broken=(9, 9, 9, broken), broken_d=(9, 9, 6, burnt(broken, .3, left=.66)), cast=(14, 4, 10, cast, S), cast_d=(14, 4, 7, burnt(cast, .3, left=.66), S), ruin=(6.4, 10.4, 10, ruin), ruin_d=(6.4, 10.4, 7, burnt(ruin, .3, left=.66)), litter=(23.4, 15.4, 9, litter), drumside=(17.5, 10.5, 7, drumside), drumtop=(22, 22, 6.5, drumtop, S), drumside_d=(17.5, 10.5, 5, burnt(drumside)), drumtop_d=(22, 22, 4, burnt(drumtop, .25, 6)),
         gantry=(37.2, 4, 9, gantry), gantry_d=(37.2, 4, 6, burnt(gantry)), signal=(6.6, 3.2, 12, signal), pole=(30, 2, 7, pole), barrier=(20, 1.3, 9, barrier), crossed=(5.4, 5.4, 11, crossed), coil=(9, 9, 12, coil), coil_d=(9, 9, 8, burnt(coil, .5, left=.46)), nozzle=(2.8, 1.4, 14, nozzle), deckwood=(15, 37.5, 6, deckwood, R), deckwood_d=(15, 37.5, 4, burnt(deckwood, left=.66), R), sidewood=(37.5, 5.2, 7, sidewood), noose=(2.4, 9, 11, noose), cane=(17, .8, 11, cane), mat=(12, 14.8, 10, mat, R), mat_d=(12, 14.8, 6, burnt(mat), R), cane_d=(17, .8, 6, burnt(cane, .5)), red=(12, 31.6, 7, red, R), red_d=(12, 31.6, 5, struck(red, .64), R), greenwood=(17.2, 1.8, 8, greenwood, S), sack=(3, 3, 12, sack), soot=(3, 3, 6, lambda f: f.tone(SOOT_, .1, 2)))
PAGE = Page('yard', 1024, T)


# ---------------------------------------------------------------- crates, barrels, nets
PARTS = dict(pmcargonet=('BOX01', 'BOX02'), pmcargonet_d=('BOX03', 'BOX04'), pmctrslpy=('GRAVEL01', 'BOX02'), pmdrum_d=('CYLINDER01', 'DAMAGE BITS03'), pmhangman=('ROPES01', 'CYLINDER02'), pmhangman_d=('MESH01', 'CYLINDER02')) | {f'pmcemblk{q}': ('BOX01', 'DAMAGE BITS03') for q in ('1', '2', '1_d', '2_d')} | {q: ('MESH01', 'RAILCROSSING.LA') for q in ('pmrrcrarm', 'pmrrcrarm_d')}
def work(name, **k): """The game's own of that name goes: most have one part, which is called as they are."""; return Work(PAGE, PARTS.get(name, (name.upper(),)), **k)
def crates(hurt):
    """Two wooden packing cases and two black ones with bright edges. hurt: shot through and thrown about."""
    w = work('pmcrates03' + '_d' * hurt); wood, black, lid = ('crate_d', 'case_d', 'case_d') if hurt else ('crate', 'case', 'caselid'); b = lambda size, at, kind, turn: w.box(size, at, (kind if kind == wood else lid, kind, kind), turned(*turn))
    if hurt: b((6.9, 6.9, 6.7), (-2.7, 1.9, .1), wood, (('x', 4), ('y', -5), ('z', 3))); b((5.2, 5.2, 5.2), (4.9, 1.7, 0), black, (('z', -14),)); b((3.4, 3.4, 3.5), (2.2, -3.7, .35), wood, (('x', -14), ('y', 9), ('z', 31))); b((3.3, 3.3, 3.4), (-2.5, -5.2, 0), black, (('z', -32),))
    else: b((6.9, 6.9, 7.2), (-2.75, 1.75, 0), wood, ()); b((5.1, 5.1, 5.2), (3.6, 1.8, 0), black, (('z', 2),)); b((3.5, 3.5, 3.6), (3.5, 1.9, 5.2), wood, (('z', -5),)); b((3.3, 3.3, 3.4), (-1.8, -3.5, 0), black, ())
    return w
def boxes(hurt):
    """Steel boxes of ammunition, five high and two high. hurt: the tall pile leans, the others are open and empty, their lids lie before them."""
    w = work('pmcrates04' + '_d' * hurt); side, lid = 'ammo' + '_d' * hurt, 'ammolid' + '_d' * hurt; pile = lambda size, at, rows, turn=0: [w.box(size, at, lid, turned(('z', turn)), sides='z'), w.box(size, at, side, turned(('z', turn)), whole=False, sides='xXyY')]
    pile((5.45, 5.45, 11.8 if not hurt else 10.3), (-3.05, 0, 0), 5)
    if hurt:
        w.bent(lambda P: P + np.c_[.05 * P[:, 2] + .5 * np.sin(P[:, 2] * .3), -.04 * P[:, 2], 0 * P[:, 2]]); pile((5.3, 5.3, 2.5), (4., 2.6, 0), 1, 32); w.box((4.5, 4.5, .1), (4., 2.6, 2.45), 'soot', turned(('z', 32)), sides='z')
        for at, t in (((9., 3.5, .9), (('x', 20), ('z', 12))), ((4., -2.3, .6), (('y', -14), ('z', -30)))): w.quad([turned(*t) @ V(x, y, 0) + V(*at) for x, y in ((-1.35, -2.4), (1.35, -2.4), (1.35, 2.4), (-1.35, 2.4))], lid, (0, 2.75), back=True)
    else: pile((5.45, 5.45, 4.72), (4.3, 2.8, 0), 2, 17); pile((5.45, 5.45, 2.36), (3.8, 2.7, 4.72), 1, 38)
    return w
def smashed():
    """What is left of the crates that lift a unit by a rank: the wooden one has burst, the olive case has slid off, the reddish one is dented."""
    w = work('pmcrates_d'); w.box((5.9, 5.9, 3.), (-.1, 0, 0), ('ties_d', 'crate_d', 'crate_d')); w.bent(lambda P: P + np.c_[0 * P[:, 0], 0 * P[:, 0], (P[:, 2] > 2) * (.5 - .22 * P[:, 0])]); w.box((3, 3, 2.5), (1.8, .1, 3.), ('ammolid_d', 'ammolid_d', 'ammolid_d'), turned(('x', 12), ('y', 14), ('z', 28))); w.box((2.8, 3.1, 2.5), (4.4, .1, .1), 'sack', turned(('y', 8), ('z', 9))); return w
def fruit_trough():
    """A long crate of apples, a chequered cloth over each of its halves."""
    w = work('pmcrat01'); a, b, h = 8.35, 2.95, 6.1; w.box((2 * a, 2 * b, h), (0, 0, 0), ('trough', 'trough', 'trough'), whole=False, sides='xXyY'); i, j, low, top = a - .45, b - .45, 5.6, 6.55; r = [(-a, -b), (a, -b), (a, b), (-a, b)]; s = [(-i, -j), (i, -j), (i, j), (-i, j)]
    for k in range(4): m = (k + 1) % 4; w.run((*r[k], h), (*r[m], h), (*s[m], h), (*s[k], h), 'trough', (4.6, 5.05))
    p = lambda x, y, z: V(x, y, z); w.quad([p(-i, -j, low), p(i, -j, low), p(i, 0, top), p(-i, 0, top)], 'apples', None, (0, 2.5)); w.quad([p(-i, 0, top), p(i, 0, top), p(i, j, low), p(-i, j, low)], 'apples', None, (2.5, 5)); return w
def oranges_():
    """A crate of staves, half of its lid pushed back from the oranges."""
    w = work('pmcrat02'); w.box((7, 7, 4.5), (0, 0, 0), 'staves', sides='xXyY'); w.quad([(-3.2, -3.2, 4.25), (3.2, -3.2, 4.25), (3.2, .3, 4.6), (-3.2, .3, 4.6)], 'oranges'); w.box((6.9, 3.5, .45), (0, 1.75, 4.45), ('staves', 'darkwood', 'darkwood')); return w
def barrel(hurt):
    """A wooden barrel with four hoops. hurt: burnt, stove in on one side."""
    def make():
        w = work('pmbarrel' + '_d' * hurt); d = '_d' * hurt; w.tube((.2, 0, 0), (.2, 0, 8.9), [(0, 2.75), (.5, 3.35), (1, 2.75)], 9, 'keg' + d, (None, 'keglid' + d))
        if hurt: w.bent(lambda P: P + np.c_[-.9 * np.exp(-((P[:, 2] - 4.4) / 2.2) ** 2) * (P[:, 0] > 0) * P[:, 0] / 3 + .05 * P[:, 2] - .2, .03 * P[:, 2], -.16 * P[:, 0] * (P[:, 2] > 8)])
        return w
    return make
def goods(hurt):
    """Goods of all heights under one net. hurt: burnt down and sunk."""
    def make():
        w = work('pmcargonet' + '_d' * hurt); d = '_d' * hurt; g = np.random.default_rng(4); n = 12; t = np.arange(n) * 2 * np.pi / n; c = V(0, -2.8) if hurt else V(.2, -.3); k = .6 if hurt else 1.
        ring = [np.c_[np.cos(t) * r * q + c[0], np.sin(t) * r * q + c[1], z] for r, q, z in ((10.1, 1 + .03 * np.sin(3 * t), np.full(n, .15)), (7.6, 1 + .1 * np.sin(4 * t + 1), k * (4.1 + 1.1 * np.sin(4 * t + .8) + g.uniform(-.4, .4, n))), (4.1, 1 + .12 * np.sin(3 * t), k * (7.2 + .9 * np.sin(3 * t + 2))))]; top = V(*c, 8.5 * k); R = (12.4, 7.9, 4.)
        flat = [np.c_[12.5 + np.cos(t) * r, 12.5 + np.sin(t) * r] for r in R]; tile = 'netted' + d
        for a, b, p, q in zip(ring, ring[1:], flat, flat[1:]):
            for i in range(n): j = (i + 1) % n; w.take(np.array([[a[i], a[j], b[j]], [a[i], b[j], b[i]]]), w.uv(tile, [[p[i], p[j], q[j]], [p[i], q[j], q[i]]]), 38)
        for i in range(n): j = (i + 1) % n; w.take(np.array([[ring[2][i], ring[2][j], top]]), w.uv(tile, [[flat[2][i], flat[2][j], (12.5, 12.5)]]), 38)
        return w
    return make
def camouflage(hurt):
    """A camouflage net pegged out low over the ground. hurt: burnt through."""
    def make():
        w = work('pmcrgonet' + '_d' * hurt, holes=True); tile = 'camo' + '_d' * hurt; x, y = np.linspace(0, 1, 5), np.linspace(0, 1, 4); C = [V(-8.9, -8, .2), V(12.4, -7.2, .2), V(10.6, 10.6, .2), V(-8.8, 8.9, .2)]; at = lambda u, v: (C[0] * (1 - u) + C[1] * u) * (1 - v) + (C[3] * (1 - u) + C[2] * u) * v + V(0, 0, 1.5 * np.sin(np.pi * u) * np.sin(np.pi * v) * (1 + .3 * np.sin(9 * u + 5 * v)) * (.6 if hurt else 1))
        for a, b in zip(x, x[1:]):
            for c, d in zip(y, y[1:]): w.quad([at(a, c), at(b, c), at(b, d), at(a, d)], tile, (21.4 * a, 21.4 * b), (18.4 * c, 18.4 * d), round_=60)
        for p in C: w.bar(p + V(0, 0, -.6), p + V(.25 * np.sign(p[0]), .25 * np.sign(p[1]), 1.5), .32, .32, 'darkwood', sides='tyY', v=(0, .32))
        return w
    return make


# ---------------------------------------------------------------- what is of steel
def trailer(hurt):
    """A tank on a trailer, left standing on its legs: a walk along its top, lockers at both sides, four pairs of wheels. hurt: burnt, its skin buckled."""
    def make():
        w = work('pmfueltnk' + '_d' * hurt); d = '_d' * hurt; t = np.radians(np.linspace(-90, 90, 7)); z0 = 10.5; end = [(-28.4, .68), (-27.2, 1), (25, 1), (26.5, .7)]
        for s in (1, -1):
            ring = lambda y, k: np.c_[s * 8.3 * k * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .8, np.full(7, y), z0 + 6 * k * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .8]
            for (y0, k0), (y1, k1) in zip(end, end[1:]):
                a, b = ring(y0, k0), ring(y1, k1)
                for i in range(6): P = [a[i], b[i], b[i + 1], a[i + 1]]; u = (np.clip(y0 + 28.4, 0, 55), np.clip(y1 + 28.4, 0, 55)); P, u = (P, u) if s > 0 else ([P[1], P[0], P[3], P[2]], u[::-1]); w.quad(P, 'tank' + d, u, (4 * i, 4 * i + 4), round_=40)
        for y, k, f in ((-28.4, .68, 1), (26.5, .7, -1)): a = np.radians(np.arange(12) * 30); R = np.c_[f * 8.3 * k * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .8, np.full(12, y), z0 + 6 * k * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .8]; w.poly(R, 'tankend', fit=True)
        w.box((4.6, 50, .7), (0, -1.4, 16.1), ('walkway', 'rod', 'rod'), sides='xXyY'); z = 16.8; w.run((2.3, -26.4, z), (2.3, 23.6, z), (-2.3, 23.6, z), (-2.3, -26.4, z), 'walkway')
        if hurt: w.bent(lambda P: P + np.c_[-P[:, 0] * .09 * np.exp(-((P[:, 1] - 4) / 7) ** 2), 0 * P[:, 0], -1.5 * np.exp(-((P[:, 1] - 4) / 7) ** 2) * (P[:, 2] > 13)])
        for s in (1, -1):
            sag = turned(('x', -6)) if hurt and s > 0 else None; w.box((2.3, 15, 6.6), (s * 9.3, -4.6, 1), ('tread', 'locker', 'rod'), sag, sides='zxXyY'); w.box((2.6, 14.4, .5), (s * 9.2, 12.8, 6.3), ('tread', 'rod', 'rod'), sides='zxXyY')
            for y in (9.4, 15.7): w.tube((s * 7.4, y, 2.9), (s * 10, y, 2.9), [(0, 2.9), (1, 2.9)], 10, 'tyre', (None, 'wheel'))
        w.box((9, 50, 2.4), (0, -1, 3.6), ('soot', 'rod', 'soot'), sides='yYxX'); [w.bar((s * 6, -21, 0), (s * 6, -21, 6), .9, .9, 'rod', sides='tbyY', v=(0, .8)) for s in (1, -1)]; return w
    return make
def site(hurt):
    """What a building site waits for: gravel, a pile of planks with one that slid off, two steel beams. hurt: burnt and thrown over each other."""
    def make():
        w = work('pmctrslpy' + '_d' * hurt); d = '_d' * hurt; g = np.random.default_rng(5); n = 9; t = np.arange(n) * 2 * np.pi / n; c = V(9.5, -14.6 if not hurt else -14); ring = [np.c_[c[0] + np.cos(t) * r * 1.02 * g.uniform(.9, 1.06, n), c[1] + np.sin(t) * r * 1.1 * g.uniform(.9, 1.06, n), z + g.uniform(-.3, .3, n) * (z > 0)] for r, z in ((7, -.3), (3.4, 3.1))]; top = V(*c, 4.3); f = lambda P: np.clip(P[:, :2] - c + 7, 0, 14); tile = 'gravel' + d
        for i in range(n): j = (i + 1) % n; P = np.array([[ring[0][i], ring[0][j], ring[1][j]], [ring[0][i], ring[1][j], ring[1][i]], [ring[1][i], ring[1][j], top]]); w.take(P, w.uv(tile, [f(q) for q in P]), 45)
        wood = 'ties' + d; w.box((14.6, 5.4, 3.), (-8.3, -3.2, 0), wood, turned(('z', 66))); w.bar((-7, -3, 3.3), (-.3, -11, .3), 1.4, .6, wood, sides='tyY', v=(0, 1.9))
        for a, b in ((((-6, 12.5, 1.3), (12.5, 7.5, 2.4)), ((-6, 11, 2.8), (9, -11, 3.4)), ((-9, -5, 4.4), (12, 3, 4.8))) if hurt else (((-4.9, 19.3, 1.2), (14, 3.3, 1.2)), ((-3.9, 18, 1.2), (8, -4.8, 1.2)))): w.bar(a, b, 2.3, 2.4, 'rolled', 'rod')
        return w
    return make
def pump(hurt):
    """A pump over a well or in shallow water: its housing on four thin legs that go far down, its motor high on two rods. hurt: burnt, its top bent aside."""
    def make():
        w = work('pmpump' + '_d' * hurt); k = (lambda *p: V(*p) + V(-.14 * max(p[2], 0), .2 * max(p[2] - 5, 0), 0)) if hurt else (lambda *p: V(*p)); w.box((12.4, 9.4, 2.3), (0, -.1, 0), ('tread', 'rolled', 'rolled')); w.box((7.4, 6.2, 2.9), (-1.5, -.1, 2.1), ('engine', 'engine', 'engine'), lid=.8); w.tube((-6.2, -.2, 3), (1.6, -.2, 3), [(0, 2.3), (1, 2.3)], 8, 'engine', ('motor', 'motor'))
        for y in (-1, .9): w.bar(k(-3.4, y, 4.6), k(-2.2, y * .5, 14.8), .5, .5, 'rod', sides='tbyY', v=(0, .5))
        w.bar(k(-1.6, -.1, 5), k(-1.6, -.1, 14.4), .55, .55, 'rod', sides='tbyY', v=(0, .5)); w.bar(k(.8, -.1, 5.2), k(.8, -.1, 9.5), .4, .4, 'rod', sides='tbyY', v=(0, .4)); p = k(-2.6, -.05, 13.9); w.box((4.4, 1.9, 3.8), p, 'motor', turned(('x', -20 * hurt))); w.box((1.6, 1.2, 2.8), p + V(-2.8, -.1, .5), 'motor', turned(('x', -20 * hurt)))
        for x, y in ((-3.8, -14), (-3.8, 14), (-2.8, -1.4), (-2.8, 1.4)): w.bar((x + .4, np.sign(y) * 2.4, .2), (x, y, -44), .45, .45, 'rod', sides='tyY', v=(0, .45))
        return w
    return make
def chimney(hurt):
    """A tall pipe. hurt: dented, a hole burnt into its upper half."""
    def make():
        w = work('pmsmkstak' + '_d' * hurt); w.tube((0, .4, 0), (0, .4, 83.2), [(0, 4.2), (.34, 3.75), (.62, 3.6), (.972, 3.5), (.98, 3.9), (1, 3.9)], 9, 'pipe', (None, 'soot'))
        if hurt: w.bent(lambda P: P + np.c_[-1.5 * np.exp(-((P[:, 2] - 51) / 9) ** 2) + .05 * np.maximum(P[:, 2] - 51, 0), .8 * np.exp(-((P[:, 2] - 28) / 8) ** 2), 0 * P[:, 2]])
        return w
    return make
def switchbox(hurt):
    def make():
        w = work('pmtrnfrmr02' + '_d' * hurt); d = '_d' * hurt; w.box((3.9, 11.3, 11.3 - .5 * hurt), (-1.35, 0, 0), ('plate' + d, 'cabinet' + d, 'plate' + d)); w.box((2.7, 8.3, 6.8), (1.9, .1, 3), ('plate' + d,) * 3, lid=.3)
        if hurt: w.bent(lambda P: P + np.c_[.05 * P[:, 2] * np.sin(P[:, 1] * .4), 0 * P[:, 0], -.07 * (P[:, 1] + 5.6) * (P[:, 2] > 8)])
        return w
    return make
def rack(hurt):
    """Two missiles on rails that look up, and two rails that are empty. hurt: one has slid across the other, the rails are bent."""
    def make():
        w = work('pmmsleche' + '_d' * hurt); w.tube((-.3, 1.2, .3), (-.3, 1.2, 1.9), [(0, 4.9), (.4, 4.6), (1, 3.2)], 6, 'tread', (None, 'tread'), 30); up = V(0, .86, .5); q = lambda x, s, z=0.: V(x, -2.3, 2.1) + unit(up) * s + V(0, -.5, .86) * z
        for i, x in enumerate((-5.75, -2.2, 1.85, 5.3)): a = .6 * hurt * (-1) ** i; w.bar(q(x - a, 0), q(x + a, 12.8), .8, .8, 'darkwood_d', 'soot', 'tbyY')
        for i, x in enumerate((-5.75, -2.2)):
            a, b = q(x, -1.4, 1.1), q(x, 13.3, 1.1)
            if hurt: a, b = (a + V(.5, -.3, .2), b + V(2.2, 0, .4)) if i == 0 else (a + V(1.1, -1.6, .2), b + V(-.5, -1.6, -.2))
            d = b - a; shell(w, a, b); n = unit(d)
            for t in (45, 135, 225, 315): s = turned(('x', t)) @ V(0, 0, 1); M = along(a, b)[:3, :3]; s = M @ s; w.take(np.array([[a + s * .6, a + n * 2.6 + s * .6, a + s * 1.9], [a + s * 1.9, a + n * 2.6 + s * .6, a + s * .6]]), w.uv('missile', [[(2.6, .5), (5.2, .5), (2.6, 2)], [(2.6, 2), (5.2, .5), (2.6, .5)]]), 5)
        return w
    return make
def shell(w, a, b, n=7, r=.8):
    """A missile from a to b, its field along it."""
    M = along(a, b); long = np.linalg.norm(V(*b) - V(*a)); t = np.radians(np.arange(n + 1) * 360 / n); P = [[M[:3, :3] @ V(x * long, q * np.cos(k), q * np.sin(k)) + M[:3, 3] for k in t] for x, q in ((0, r * .9), (.78, r), (.9, r * .62), (1, .03))]; U = (0, 10.2, 11.7, 13)
    for i in range(3):
        for j in range(n): v = (4 * j / n, 4 * (j + 1) / n); q = w.uv('missile', [(U[i], v[0]), (U[i + 1], v[0]), (U[i + 1], v[1]), (U[i], v[1])]); p = np.array([P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]])[::-1]; q = q[::-1]; k = [(0, 1, 2), (0, 2, 3)]; w.take(p[k], q[k], 60)
    w.take(np.array([[P[0][0], P[0][j + 1], P[0][j]] for j in range(1, n - 1)]), w.uv('soot', np.tile([(1, 1), (2, 1), (2, 2)], (n - 2, 1, 1))), 10)


def pile(w, x, y, r, high, d, n=10, at=0., turn=None):
    """Tires, as many as that height has, or one that leans."""
    M = put((x, y, at), turn); low = len(w.now)
    for s in (0, 1): w.tube((0, 0, 0), (0, 0, high), [(0, r * .96, 0), (1, r, high / 11.43)], n // 2, 'rubber' + d, arc=180, start=180 * s)
    a = np.radians(np.arange(n) * 360 / n); w.poly([(r * np.cos(q), r * np.sin(q), high) for q in a], 'ring' + d, fit=True, x=(1, 0, 0)); w.now[low:] = [(t @ M[:3, :3].T + M[:3, 3], q, k) for t, q, k in w.now[low:]]
def tires(hurt):
    """Three piles of tires. hurt: burnt down."""
    def make(): w = work('pmtire' + '_d' * hurt); [pile(w, .05 * i, (-6.55, 0, 6.55)[i], 3.35, 1.27 * n, '_d' * hurt) for i, n in enumerate((5, 3, 5) if hurt else (5, 8.6, 6.7))]; return w
    return make
def road_tires(hurt):
    """Six tires laid over a road."""
    def make(): w = work('pmobstire' + '_d' * hurt); [pile(w, x, y, 2.75, 1.65, '_d' * hurt, 8, .1 * hurt, turned(('x', 7 * hurt * (-1) ** i), ('z', 31 * i))) for i, (x, y) in enumerate(((-6.1, -4.3), (-.6, -3.9), (5., -3.8), (-3.9, .9), (1.8, 1.2), (7.5, 1.7)))]; return w
    return make
def wheels():
    """Four wheels of an old car: two lie, two lean on them."""
    w = work('pmtire01')
    for a, b in (((0, 0, 0), (0, 0, 1)), ((0, 0, 1.1), (-.05, 0, 2.2)), ((3.9, -.2, 1.4), (4.55, -.3, 2.2)), ((2.3, 3.1, 2.4), (2.3, 2.15, 2.6))): w.tube(a, b, [(0, 2.62), (1, 2.62)], 9, 'tyre', ('wheel' if a[1] > 1 else None, 'redwheel'))
    return w


# ---------------------------------------------------------------- what is of wood
def sleepers(hurt):
    """Two piles of railway ties, one askew on the other, and two loose ones. hurt: burnt, the upper pile half gone."""
    def make():
        w = work('pmrailtie' + '_d' * hurt); d = '_d' * hurt; side, ends = 'ties' + d, 'tieends' if not hurt else 'ties_d'; top = (side, ends, side); w.box((13.6, 15.4, 9.4), (-.8, -2, 0), (side, side, ends)); h = 3.3 if hurt else 9.6; w.box((13.6, 14.6, h), (-.4, -1.8, 9.4), top, turned(('z', 28)), sides='z'); w.box((13.6, 14.6, h), (-.4, -1.8, 9.4), top, turned(('z', 28)), whole=not hurt, sides='xXyY')
        b = lambda p, q: w.bar(p, q, 2, 1.5, side, None, 'tbyY', v=(0, 1.9)); b(*(((-13, -16.4, .8), (-1, -11, .9)), ((9, 7.5, .8), (6, -6, 5)))[0]) if hurt else b((-5, 2.2, 19.5), (9.4, -4.5, 19.5)); b((9.3, 8, .8), (8, -4, 2.2)) if hurt else b((9.8, -2.5, .5), (7.6, -3.2, 10)); return w
    return make
def lumber(): w = work('pmlumber'); w.box((15.2, 4.9, 3), (0, .3, 0), ('beamwood', 'tieends', 'labelled')); return w
def logs(hurt):
    """A track of trunks to climb over: three rails on four posts, each lower than the one before. hurt: burnt, the middle one broken down."""
    def make():
        w = work('pmbalbeam' + '_d' * hurt); d = '_d' * hurt; t = 'log' + d; A, B, C, D = V(3.8, -18.7), V(-7.6, .7), V(15.9, 7), V(-3.7, 18.5)
        trunk = lambda a, b, r, n=6, ends=('logend', 'logend'): beam(w, a, b, r, n, t, ends)
        for p, h in ((A, 11.1), (B, 13.9), (C, 13.9), (D, 6.2)): trunk((*p, 0), (*p, h), .85, ends=(None, 'logend'))
        over = lambda p, q, e=1.3: (V(*p) - unit(V(*q) - V(*p)) * e, V(*q) + unit(V(*q) - V(*p)) * e); a, b = over(A, B); trunk((*a, 11.1), (*b, 11.1), .7); a, b = over(C, D); trunk((*a, 6.2), (*b, 6.2), .7); a, b = over(B, C)
        if hurt: m = (B + C) / 2; trunk((*a, 8.7), (*(m + V(-1, .6)), 1.2), .7); trunk((*(m + V(1.2, -1)), .7), (*b, 7.4), .7)
        else: trunk((*a, 8.7), (*b, 8.7), .7)
        return w
    return make
def beam(w, a, b, r, n, tile, ends):
    """A round trunk from a to b, its field along it."""
    M = along(a, b); long = float(np.linalg.norm(V(*b) - V(*a))); t = np.radians(np.arange(n + 1) * 360 / n + 15); H = w.page.tiles[tile][1]; c = lambda x, k: M[:3, :3] @ V(x, r * np.cos(k), r * np.sin(k)) + M[:3, 3]
    for j in range(n): w.run(c(long, t[j]), c(0, t[j]), c(0, t[j + 1]), c(long, t[j + 1]), tile, (H * j / n, H * (j + 1) / n), round_=70)
    for x, e, s in ((0, ends[0], -1), (long, ends[1], 1)):
        if e: w.poly([c(x, k) for k in t[:-1][::s]], e, fit=True)
def sawhorse(hurt):
    """A beam on two pairs of legs. hurt: one pair has given way."""
    def make():
        w = work('pmwdswhrs' + '_d' * hurt); b = lambda p, q, r=.9, h=1.1: w.bar(p, q, r, h, 'darkwood' + '_d' * hurt, 'darkwood'); b((-10.1, 0, 6.9), (10.1, 0, 6.9 if not hurt else .6), .9, 1.1)
        for x in (-6.5, 6.5):
            if hurt and x > 0: b((4, .5, 1), (8.5, 8, .5), .8, .9); b((3.6, -.6, .9), (8.4, -7.6, .5), .8, .9)
            else: b((x, .1, 7.2), (x - .3, 8.5, .3), .8, .9); b((x + .2, -.1, 7.2), (x + .4, -8.5, .3), .8, .9)
        return w
    return make
def gallows(hurt):
    """A stage of planks with a ramp, two posts and a beam with two ropes. hurt: burnt, the beam has come down at one end."""
    def make():
        w = work('pmhangman' + '_d' * hurt, holes=True); z = 5.2; w.quad([(-7.5, -23.1, z), (7.5, -23.1, z), (7.5, 14.4, z), (-7.5, 14.4, z)], 'deckwood' + '_d' * hurt); p = [(-7.5, -23.1), (7.5, -23.1), (7.5, 14.4), (-7.5, 14.4)]
        for a, b in zip(p, p[1:] + p[:1]): w.run((*a, 0), (*b, 0), (*b, z), (*a, z), 'sidewood')
        w.quad([(2.5, 23.2, .1), (2.5, 14.4, z), (7.5, 14.4, z), (7.5, 23.2, .1)][::-1], 'deckwood', (0, 5), (0, 10)); [w.take(np.array([[(x, 14.4, 0), (x, 23.2, 0), (x, 14.4, z)][::s]]), w.uv('sidewood', [[(0, 0), (8.8, 0), (0, 5.2)][::s]]), 5) for x, s in ((2.5, -1), (7.5, 1))]; bar = lambda a, b: w.bar(a, b, 1.3, 1.3, 'darkwood' + '_d' * hurt, 'darkwood')
        if hurt: bar((.5, -20.1, z), (-.8, -20.6, 26)); bar((0, 12.7, z), (1.4, 13.4, 24)); bar((-.7, -21.5, 25.6), (.6, 13, 6.2))
        else: bar((-.3, -20.1, z), (-.3, -20.1, 24.9)); bar((-.3, 12.7, z), (-.3, 12.7, 24.9)); bar((-.3, -21.9, 25), (-.3, 14.2, 25))
        for y, h in ((-14, 5.6), (-3.8, 8.9)): t = 24.5 - (.55 * (y + 21) + .3 if hurt else 0); w.quad([(-.3, y - 1.2, t - h), (-.3, y + 1.2, t - h), (-.3, y + 1.2, t), (-.3, y - 1.2, t)], 'noose', None, (0, h), back=True)
        w.bar((-.4, -22.6, 11.6), (-.4, -19.8, 9.6), .5, .5, 'rod', sides='tbyY', v=(0, .5)); return w
    return make
def tower(hurt):
    """A tower of bamboo with three floors of split canes and rungs to climb at two sides. hurt: burnt, it leans and its floors have slipped."""
    def make():
        w = work('pmbampltr' + '_d' * hurt, holes=True); lean = lambda P: P + np.c_[.05 * P[:, 2] + .9 * np.sin(P[:, 2] * .16), -.05 * P[:, 2], 0 * P[:, 2]]
        for x in (-6, 6):
            for y in (-7.4, 7.5): beam(w, (x, y, 0), (x, y, 34.4), .34, 4, 'cane' + '_d' * hurt, (None, None))
        for i, z in enumerate((8.9, 19.8, 31.4)): t = turned(('x', (-4, 6, -5)[i]), ('y', (5, -3, 4)[i]), ('z', (9, -7, 12)[i])) if hurt else np.eye(3); P = [t @ V(x, y, 0) + V(0, 0, z) for x, y in ((-6, -7.4), (6.1, -7.4), (6.1, 7.4), (-6, 7.4))]; w.quad(P, 'mat' + '_d' * hurt, back=True)
        for y, all_ in ((-7.5, (11.5, 14.6, 17.3)), (7.5, (2.6, 5.7, 23.4, 26.6, 29.2))):
            for z in all_: w.bar((-6.6, y, z), (6.6, y, z), .5, .75, 'cane' + '_d' * hurt, sides='tyY', v=(0, .8))
        for a, b in (((-6, -7.4), (6.1, -7.4)), ((6.1, -7.4), (6.1, 7.4)), ((6.1, 7.4), (-6, 7.4)), ((-6, 7.4), (-6, -7.4))):
            for z in (8.6, 19.5, 31.1): w.quad([(*a, z - .35), (*b, z - .35), (*b, z + .25), (*a, z + .25)], 'cane', None)
        return w.bent(lean) if hurt else w
    return make
def pond_dock(hurt):
    """A landing stage of red planks in a green frame, three posts with a beam on each."""
    def make():
        w = work('pawddock' + '_d' * hurt); z = 1.9; w.quad([(-6, -15.8, z - .12), (6, -15.8, z - .12), (6, 15.8, z - .12), (-6, 15.8, z - .12)], 'red' + '_d' * hurt); a, b = 6.55, 16.7
        for p, q in (((-7.1, -b), (7.1, -b)), ((7.1, b), (-7.1, b)), ((a, -17.2), (a, 17.2)), ((-a, 17.2), (-a, -17.2))): w.bar((*p, .95), (*q, .95), 1.2, 1.9, 'greenwood', None, 'tyY')
        for x, y in ((-4.9, -13.6), (-4.9, 13), (4.9, -13.6)): t = V(-.9, .5, 0) * hurt * (y > 0); w.bar((x, y, 0), V(x, y, 10.2) + t, 1.5, 1.5, 'darkwood', 'logend', 'tbyY'); w.bar(V(x, y - 2, 10.6) + t, V(x, y + 2, 10.6) + t, .8, .9, 'greenwood', 'darkwood')
        return w
    return make


# ---------------------------------------------------------------- what is of concrete, and the crossing
def chunks(kind, hurt):
    """Broken concrete in its litter: a piece of wall with windows and a beam, or a tall shard and a tilted slab. hurt: each broken once more."""
    def make():
        w = work(f'pmcemblk{kind}' + '_d' * hurt, holes=True); d = '_d' * hurt; rough, cast_, house = 'broken' + d, 'cast' + d, 'ruin' + d; c, half = (V(-4.5, -1.8), V(10.8, 7.2)) if kind == 1 else (V(-1.3, -4.3), V(10.6, 7.)); t = turned(('z', -32)); w.quad([V(*c, .12) + t @ V(x, y, 0) for x, y in ((-half[0], -half[1]), (half[0], -half[1]), (half[0], half[1]), (-half[0], half[1]))], 'litter')
        if kind == 1: w.box((5.8, 5.2, 9.9), (-6.6, -6.6, -.2), (rough, house, house), turned(('z', 36))); w.bent(lambda P: P - np.c_[0 * P[:, 0], 0 * P[:, 0], (P[:, 2] > 7) * np.clip(.42 * (P[:, 0] + 10.4) * (2.6 if hurt else .8), 0, 7)]) ; w.box((14, 3.4, 3.1), (1.4, 2, -.1), (cast_, rough, cast_), turned(('y', -2), ('z', 1)), whole=False); w.box((3.2, 3.3, 2.9), (-.8, -2.2, -.1), rough, turned(('z', 20), ('x', 6)), lid=.35)
        else:
            w.box((3.8, 4, 11.7), (-.4, 0, 0), (rough, rough, cast_), turned(('z', 90)), lid=.25, whole=True); hurt and w.bent(lambda P: P - np.c_[0 * P[:, 0], 0 * P[:, 0], (P[:, 2] > 7) * np.clip(.9 * (P[:, 0] + 2.4), 0, 5)]); w.box((7.2, 4.4, 1.5), (-1.8, -7, .9), (cast_, rough, rough), turned(('y', -24), ('z', 4))); w.box((2.9, 3.2, 2.3), (3.3, -4.3, -.1), rough, lid=.3)
        return w
    return make
def drum(hurt):
    """A block of concrete as round as a tower, to close a road. hurt: blackened, a piece of its rim gone, chips round it."""
    def make():
        w = work('pmdrum' + '_d' * hurt, holes=hurt); d = '_d' * hurt; n = 14
        for k in (0, 1): w.tube((0, 0, 0), (0, 0, 10.5), [(0, 11), (.93, 10.9), (1, 10.2)], n // 2, 'drumside' + d, arc=180, start=180 * k)
        w.poly([(10.2 * np.cos(a), 10.2 * np.sin(a), 10.5) for a in np.radians(np.arange(n) * 360 / n)], 'drumtop' + d, fit=True)
        if hurt: w.bent(lambda P: P - np.c_[P[:, :2] * .22, np.full(len(P), 2.6)] * ((P[:, 2] > 9) & (P[:, 0] + P[:, 1] * .4 > 8.4))[:, None]); t = turned(('z', 33)); w.quad([V(0, 0, .1) + t @ V(x, y, 0) for x, y in ((-15.3, -10.1), (15.3, -10.1), (15.3, 10.1), (-15.3, 10.1))], 'litter')
        return w
    return make
def crossing(hurt):
    """Where a road crosses a railway: a mast with a girder over the road, lamps on both, a crossed sign, an arm that lies over the road. hurt: bent, blackened, the arm down."""
    def make():
        w = work('pmrrcrarm' + '_d' * hurt, holes=True); beam_ = 'gantry' + '_d' * hurt; d = '_d' * hurt; post = lambda a, b, r: w.bar(a, b, r, r, 'pole' + d, sides='tbyY', v=(0, 2)); post((0, -16.9, 0), (0, -16.9, 32), 2.3); post((0, -19.7, 0), (0, -19.7, 24), 1)
        girder(w, beam_); w.box((3, 3.3, 3.2), (.3, -20.3, 6), 'plate'); arm = (((1.4, -21.9, 8.2), (1.4, 14.2, 8.2)) if not hurt else ((1.4, -21.9, 7), (7.6, 12, .6))); w.bar(*arm, .7, 1.1, 'barrier' + d, sides='tbyY')
        for y, z in ((15, 30), (-17, 16.3)): w.box((1.5, 6.6, 3.2), (1.1, y, z - 1.6), ('soot', 'signal', 'soot'), sides='zxXyY')
        for y, z, r in ((7.2, 30, 2.7), (-17, 21.4, 2.5)): w.quad([(1.6, y - r, z - r), (1.6, y + r, z - r), (1.6, y + r, z + r), (1.6, y - r, z + r)], 'crossed', back=True)
        if hurt: w.bent(lambda P: P + np.c_[-.011 * np.maximum(P[:, 2] - 6, 0) ** 2, 0 * P[:, 0], np.minimum(-.3 * (P[:, 1] + 15), 0) * (P[:, 2] > 25)])
        return w
    return make
def girder(w, tile):
    for s in (1, -1): x = 1.3 * s; w.run((x, -17.2 if s > 0 else 20, 28.1), (x, 20 if s > 0 else -17.2, 28.1), (x, 20 if s > 0 else -17.2, 32.1), (x, -17.2 if s > 0 else 20, 32.1), tile)
    w.run((1.3, -17.2, 32.1), (1.3, 20, 32.1), (-1.3, 20, 32.1), (-1.3, -17.2, 32.1), tile, (0, 4)); w.quad([(1.3, 20, 28.1), (-1.3, 20, 28.1), (-1.3, 20, 32.1), (1.3, 20, 32.1)], 'pole', (0, 4), (0, 1.5))
def hose(hurt):
    """A hose in rings, its yellow nozzle beside it."""
    def make():
        w = work('pmropecoil' + '_d' * hurt); d = '_d' * hurt; n = 10; c = V(.2, 0); t = np.arange(n) * 2 * np.pi / n; k = lambda r, z: np.c_[c[0] + r * np.cos(t), c[1] + r * np.sin(t) * (1.1 if hurt else 1), z + 0 * t + .15 * hurt * np.sin(2 * t)]; R = [(k(4.4, 0), 4.45), (k(3.9, 1.3), 3.9), (k(1.8, 1.7), 1.9), (k(.5, .9), .5)]
        for (a, p), (b, q) in zip(R, R[1:]):
            for i in range(n): j = (i + 1) % n; e = lambda r, m: (4.5 + r * np.cos(t[m]), 4.5 + r * np.sin(t[m])); w.take(np.array([[a[i], a[j], b[j]], [a[i], b[j], b[i]]]), w.uv('coil' + d, [[e(p, i), e(p, j), e(q, j)], [e(p, i), e(q, j), e(q, i)]]), 50)
        w.bar((1.4, -3.9, .5), (3.6, -5.6, .5), .8, .8, 'coil' + d, sides='tyY', v=(1.2, 2)); w.box((2.6, 1.4, 1.3), (4.4, -6.2, 0), 'nozzle' + d, turned(('z', -38)), lid=.2); return w
    return make
def heap():
    w = work('pmgravel'); g = np.random.default_rng(2); n = 8; t = np.arange(n) * 2 * np.pi / n; a = np.c_[1.5 + 4.6 * np.cos(t) * g.uniform(.9, 1.05, n), -.4 + 2.8 * np.sin(t) * g.uniform(.9, 1.05, n), 0 * t]; top = [V(.2, -.2, 3.5), V(2.6, -.4, 2.5)]; f = lambda P: np.clip(np.array(P)[:, :2] + 5, 0, 14)
    for i in range(n): j = (i + 1) % n; m = top[int(np.cos(t[i] + .3) > 0)]; P = [a[i], a[j], m]; w.take(np.array([P]), w.uv('gravel', [f(P)]), 45)
    for i in range(n):
        j = (i + 1) % n; p, q = (top[int(np.cos(t[k] + .3) > 0)] for k in (i, j))
        if p is not q: P = [a[j], q, p]; w.take(np.array([P]), w.uv('gravel', [f(P)]), 45)
    return w

BOTH = dict(pmtire=tires, pmobstire=road_tires, pmcrates03=lambda h: lambda: crates(h), pmcrates04=lambda h: lambda: boxes(h), pmbarrel=barrel, pmcargonet=goods, pmcrgonet=camouflage, pmfueltnk=trailer, pmctrslpy=site, pmrailtie=sleepers, pmpump=pump, pmsmkstak=chimney, pmtrnfrmr02=switchbox, pmmsleche=rack, pmbalbeam=logs, pmwdswhrs=sawhorse, pmhangman=gallows, pmbampltr=tower, pawddock=pond_dock, pmdrum=drum, pmrrcrarm=crossing, pmropecoil=hose, pmcemblk1=lambda h: chunks(1, h), pmcemblk2=lambda h: chunks(2, h))
ALL = {'pmcrat01': fruit_trough, 'pmcrat02': oranges_, 'pmcrates_d': smashed, 'pmlumber': lumber, 'pmgravel': heap, 'pmtire01': wheels} | {n + '_d' * h: f(bool(h)) for n, f in BOTH.items() for h in (0, 1)}
