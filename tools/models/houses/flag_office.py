# The office of Central Asia on the day of the last film (cbusabldng01): the brick office of stan_offices.py with bunting in red, white and blue below all its roofs, a stage in blue cloth before it and a garland over its wall. Its flags wave by the game's bones and stay the game's, and so do the letters on its roofs: no writing and no flag are ours.
# When it is hit the game shows the plain office (cbtsvtofc2_d ..), which has its own files.
# Beside the one of the towns it is the brighter house: rough pale ashlar, grey felt with a dark moulding along its edge, black machines on the roofs (`dressed`). The game has one model of it for day, night and winter: no window shines and no snow lies on it.
import contextlib
from houses.rockets_parts import *
from houses import stan_offices
from buildings.warfactory_parts import skyward

RED_, WHITE_, BLUE_ = rgb(178, 36, 40), rgb(226, 222, 212), rgb(36, 50, 128)
FLAGS = ['OBJECT01AA', 'OBJECT02AA', 'MESH03F', 'FLAG01B02DF', 'FLAG01B0DF', 'FLAG01DDD', 'FLAG01D02D', 'FLAG01D01D', 'FLAG01DD', 'MESH02', 'MESH01', 'FLAG01C02', 'FLAG01B02', 'FLAG01A02', 'FLAG01C01', 'FLAG01B01', 'FLAG01A01']
def swag(c):
    """Half a round of cloth, pleated, in three rings of colour: blue inside, white, red at the hem"""
    u, v = c.a, c.b; q = np.hypot(u / 6.2, v / 5.2); a = np.arctan2(-v, u); fold = ridges(a, .22); c.lay(c.all, RED_, .9); c.lay(step(.74, .70, q), WHITE_); c.lay(step(.44, .40, q), BLUE_); c.col = c.col * (1.12 - .34 * (1 - fold) ** 2 * step(.1, .4, q))[:, None]; c.lay(step(.12, .09, q), WHITE_ * .9); c.lies -= .3
def bunting(b, rows, z, off=.35):
    """Swags side by side along walls: rows are (from (x, y), to), the outer side to the right; z: their upper edge"""
    t = np.linspace(0, np.pi, 11); half = np.r_[[(-6.2, 0)], [(-6.2 * math.cos(a), -5.2 * math.sin(a)) for a in t[1:-1]], [(6.2, 0)]]; M = []
    for a, e in rows:
        a, e = V(*a), V(*e); long = np.linalg.norm(e - a); d = (e - a) / long; n = max(1, round(long / 12.4)); k = long / n / 12.4; x, o = V(*d, 0), V(d[1], -d[0], 0)
        for i in range(n): R_ = np.stack([x, unit(up_ - o * .10), o], 1); F = put((*(a + d * long * (i + .5) / n + o[:2] * off), z), R_); F[:3, 0] *= k; M.append(F)
    b.share([panel(np.eye(4), half[::-1])], swag, M, fine=1.3)
def stage(b):
    """A stage of boards before the back front, its skirts of blue cloth, steps at both ends, a desk, and over it a slanting roof of pale cloth on two posts with a plain star"""
    def cloth_(c): c.lay(c.all, BLUE_, .9); c.col = c.col * (.78 + .44 * ridges(c.t, 1.9))[:, None]; c.lay(c.N[:, 2] > .6, rgb(128, 104, 78)); c.col = c.col * (1 - .4 * (c.N[:, 2] > .6) * step(.16, .06, np.abs(c.y / 1.6 - np.round(c.y / 1.6)) * 1.6))[:, None]
    b.box((-46, -26.2), (-15.4, 15.4), (-1, 2.9), cloth_, w=.15); [b.box((-31, -26.2), (s * 18.2 - 2.8, s * 18.2 + 2.8), (-1, 1.5), cloth_, w=.1) for s in (1, -1)]
    def roof_(c):
        u, v = c.b, c.a - 10.3; c.lay(c.all, rgb(198, 196, 190), .9); blotch(c, 1.05, .93, .2, 4); c.col = c.col * (.96 + .07 * ridges(u, 6.9))[:, None]; e = 13.7 - np.abs(u); c.lay(band(-.1, 1.1, e, .1), BLUE_); c.lay(band(1.7, 2.7, e, .1), RED_); q = np.hypot(u, v); c.lay(step(7.6, 7.4, q), BLUE_ * .95); c.lay(band(6.6, 7., q, .06), WHITE_); c.lay(china.star(u, v, 6.), WHITE_); c.lies -= .2
    F = along((-45.6, 0, 19.8), (-26.2, 0, 27)); long = math.dist((-45.6, 19.8), (-26.2, 27)); t = np.linspace(0, 1, 9); net = np.array([[v_(F, (long * s, y * 13.7, -.9 * math.sin(math.pi * s) * (1 - .6 * y * y))) for y in np.linspace(-1, 1, 7)] for s in t]); n = F[:3, 2]
    def laid(c): P = (c.P - F[:3, 3]) @ F[:3, :3]; held = c.a, c.b; c.a, c.b = P[:, 0], P[:, 1]; roof_(c); c.a, c.b = held
    b.add([grid(net, np.broadcast_to(n, net.shape))], laid, fine=1.3); b.add([grid(net, np.broadcast_to(-n, net.shape))], rgb(150, 148, 144), fine=.4); edge = net[0]; b.add([grid(np.stack([edge, edge - up_ * 1.5]), np.broadcast_to(V(-1., 0, .2), (2, 7, 3)))], lambda c: (c.lay(c.all, RED_, .9), np.multiply(c.col, (.85 + .25 * ridges(c.y, 1.7))[:, None], out=c.col)))
    steel_ = pale_steel(rgb(150, 150, 150), .1); bars(b, [((-44.2, s * 12.8, -1), (-44.2, s * 12.8, 20.3)) for s in (1, -1)], .7, steel_); b.cast.append(solid([np.array([(-45, y, 19.2), (-26.6, y, 26), (-26.6, y, 26.4), (-45, y, 19.7)]) for y in (-13.4, 13.4)], 0))
    b.box((-41.6, -39.8), (-1.5, 1.5), (2.9, 7.4), lambda c: (c.lay(c.all, rgb(116, 84, 58), .7), joints(c, (1.1, c.y, 0), dark=.3)), w=.15); b.box((-42, -39.4), (-1.9, 1.9), (7.4, 7.8), rgb(96, 68, 48), w=.1); b.tube([(-40.8, .3, 7.8), (-41, .3, 9.2), (-41.6, .3, 9.8)], .12, DARK, 5); b.casts(rect(-45.6, -26.4, -15, 15), (-1, 2.6))
def garland(b):
    """Cloth in three stripes that hangs in two bows over the wall before the building"""
    for i, col in enumerate((RED_, WHITE_, BLUE_)):
        x = 26.35 + .1 * i; d = .95 * i
        for y0, y1 in ((-16, 0), (0, 16)): t = np.linspace(0, 1, 9); net = np.array([[(x, y0 + (y1 - y0) * s, 13.6 - d + k - 3.2 * 4 * s * (1 - s)) for s in t] for k in (0, 1.05)]); b.add([grid(net, np.broadcast_to(V(1., 0, .2), net.shape))], lambda c, col=col: (c.lay(c.all, col, .9), np.multiply(c.col, (.85 + .25 * ridges(c.y + .4 * c.z, 1.5))[:, None], out=c.col)), fine=1.2)
        for y in (-16.4, 16.4): s = 1 if y > 0 else -1; box_(b, (26.1, 26.5 + .1 * i), (y + s * (.95 * i - 1.5) - .5, y + s * (.95 * i - 1.5) + .5), (2, 13.4), lambda c, col=col: (c.lay(c.all, col, .9), np.multiply(c.col, (.9 + .15 * ridges(c.z, 2.4))[:, None], out=c.col)), fine=1.2)
def felted(c):
    """Its flat roofs: grey felt with fine pebbles in it, seams along the long way, along the edge a broad dark moulding between two pale lines"""
    base = rgb(112, 108, 99); c.lay(c.all, base, .95); grit = .5 * cloud(c.P, 1.5, 3, 2) + .5 * cloud(c.P, 3.2, 5, 1); c.col = c.col * (.88 + .24 * step(.3, .7, grit))[:, None]; blotch(c, 1.07, .88, .06, 7, .8); joints(c, (9.4, c.x, 2), dark=.16, wide=.25); e = c.edge
    c.lay(.9 * band(.9, 2.9, e, .1), rgb(84, 74, 64)); c.lay(.8 * step(.9, .75, e), rgb(206, 196, 174)); c.lay(.6 * band(2.95, 3.35, e, .08), rgb(196, 188, 168)); c.lay(.4 * step(5, 3.4, e) * (e > 3.4), base * .55)
@contextlib.contextmanager
def dressed():
    """The paints that the office of the towns is made with, for as long as this one is built"""
    old = {n: getattr(stan_offices, n) for n in ('rugged', 'sanded', 'chillers', 'corniced')}
    stan_offices.rugged = lambda *a, **k: old['rugged'](rgb(212, 205, 186), (3.4, 2.0), rough=.54, joint=.74); stan_offices.sanded = lambda *a, **k: felted; stan_offices.chillers = lambda b, *q, **k: old['chillers'](b, *q, paint=rgb(108, 105, 100), **k); stan_offices.corniced = lambda top_, roof, pale, **k: old['corniced'](top_, roof, pale, rgb(62, 52, 44), 3.6)
    try: yield
    finally: [setattr(stan_offices, n, f) for n, f in old.items()]
def plain_(paint): return lambda c: (paint(c), c.glow.fill(0), c.lies.fill(-2))
def make(state):
    with dressed(): b = stan_offices.brick_office('cbtsvtofc2', 'whole')
    for p in b.pieces: p.paint = plain_(p.paint)
    skyward(b, 0, .15)                                                   # the original's walls are bright in the sun, and stone that is upright takes little of it
    b.hangs, b.pose, b.as_made = {}, {}, True; b.points = 1024; q = 26.; w, e, n = 36.5, 51.1, 78.1
    b.keep = list(FLAGS); b.replaces = ['cbusabldng01']; b.without = ['solid', 'PLATFORM']
    bunting(b, [((-q, -q), (q, -q)), ((q, -q), (q, q)), ((q, q), (-q, q)), ((-q, q), (-q, -q))], 50.2, .9); rows = []
    for s in (1, -1): rows += [((w, 26.4 * s), (w, 52 * s)), ((e, 52.3 * s), (e, n * s)), ((e, n * s), (w, n * s)), ((w, 63.4 * s), (10.8, 63.4 * s)), ((10.6, n * s), (-10.6, n * s)), ((-10.8, 63.4 * s), (-w, 63.4 * s)), ((-w, n * s), (-e, n * s)), ((-e, n * s), (-e, 52.3 * s)), ((-w, 52 * s), (-w, 26.4 * s))]
    bunting(b, [r if (i // 9) == 0 else r[::-1] for i, r in enumerate(rows)], 41.3, .9); stage(b); garland(b); return b
KINDS = dict(cbusabldng01=make)
