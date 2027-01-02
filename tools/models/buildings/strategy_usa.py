# America's strategy center: behind a long block with a wide silver rim round its dark roof, in front of it the hall between two walls with silver shoulders, a bridge from one to the other, two tall aerials; beside the hall the pit out of which the great gun comes, two ribbed stores, and two small guard houses at the front walk.
# What the plans bring is a model of its own each, as in the game: strategy_usa_gun.py (bombardment), strategy_usa_walls.py (hold the line), strategy_usa_radar.py (search and destroy).
from buildings.airfield_usa_parts import *
from buildings.command_usa import aerial, DARKSTEEL, GREEN, YELLOW
from buildings.barracks_usa import WELL, CHARRED
from buildings.strategy_parts import *

REPLACES = {s: [f'abstrategy_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
# What it has suffered: how the block and the hall have snapped (`Snapped`: cracks, and how far each piece has come down), where their walls are broken down (bites), holes in the roof of the hall, the two small stores bent and torn as before (dips, holes of `broken`)
SNAPPED = {'damaged': dict(block=([Crack((-37, -34), (-15.5, -12.5), seed=3), Crack((-50, 13.5), (-33.5, 28.5), .9, 5, seed=12)], {'-*': plane((-37, -34, 2.3), (-15.5, -12.5, 4.2), (-16.6, -33.3, 7.4)), '+-': plane((-48.4, 27, 0), (-48.4, -33, .3), (-16.6, -20, 2.2)), '++': plane((-50, 13.5, 1.5), (-33.5, 28.5, 1.9), (-48.4, 26.9, 5.2))}, 4.6, 15.4),
                           hall=([Crack((23, -11), (46.5, 5.2), seed=5)], {'+': plane((-1, 30, 0), (-1, -9, 0), (44, 10, 1.5)), '-': plane((23, -11, 2.2), (46.5, 5.2, 3.8), (43.7, -9.3, 6.4))}, 2.6, 15.4)),
           'ruin': dict(block=([Crack((-46, -35), (-15, 3), 1.5, wide=1.3, seed=3), Crack((-50, 13), (-15, 20), seed=7)], {'+-': plane((-48.4, 20, 0), (-48.4, -33, 0), (-16.6, 0, 4.4)), '-*': plane((-46, -35, 4.5), (-15, 3, 6.8), (-16.6, -33.3, 13.6)), '++': plane((-50, 13, 1.6), (-15, 20, 7.2), (-48, 27, 3.6))}, 3, 15.4),
                        hall=([Crack((21, -11), (46.5, 5), 1.3, wide=1.2, seed=5), Crack((19, -11), (16.5, 31), 1.4, wide=1.2, seed=9)], {'-*': plane((21, -11, 6.6), (46.5, 5, 4.8), (43.7, -9.3, 10.2)), '++': plane((-1, 30, 0), (-1, -9, 0), (18, 10, 4.4)), '+-': plane((18, -9, 6.4), (18, 30, 5.2), (44, 20, 1.2))}, 2.6, 15.4))}
BITES = {'whole': {}, 'damaged': dict(block=[(-16.6, -33.3, 10, 5), (-48.4, 26.9, 5.5, 6)], front=[(43.7, -9.3, 5.4, 5)]), 'ruin': dict(block=[(-16.6, -33.3, 17, 3.6), (-16.6, 25, 5, 8)], front=[(43.7, -9.3, 11, 3.4)], hall=[(20, -6, 6, 5)])}
HOLES = {'whole': [], 'damaged': [ragged(30.2, 13.6, (3.4, 3), 4, 12)], 'ruin': [ragged(29, 13, (3.6, 4.4), 4, 13)]}
STORES = {'damaged': ([(48, -32, 2.6, 5, 5)], [(47.5, -32, 7, 3.1)]), 'ruin': ([(48, -32, 4, 6, 6)], [(48, -31, 6, 5), (56, 1, 9, 3.2)])}
# Where it has burnt, and nowhere else: on roofs and on the slab (x, y, so far along x, along y), on walls (x, y, height, half its width, as high as it goes)
BURNT = {'damaged': dict(roofs=[(-25, -23, 6.5, 4.6), (-36.4, -21.8, 4.6, 3.8), (-36.4, 6.9, 3.6, 3.2), (30.2, 13.6, 6.4, 5), (40.5, -3, 4.6, 5.4), (-43, 21.5, 6.5, 5)], slab=[(47.5, -28, 13, 12), (-11, -29, 8.5, 9), (47, -11, 5.5, 4.6), (57, 0, 4.6, 4.4), (-50, 29, 8, 6.5), (-24, 29.5, 7, 3.4), (26, 30.5, 6.5, 3.4)], walls=[(-16.6, -25, 3, 4.6, 17), (-25, -33.3, 3, 3.6, 16), (-16.6, -.8, 8.5, 2, 16.5), (-16.6, 20, 1, 3, 9), (-43.7, -33.3, 8, 1.8, 15), (25, -5.9, 8.5, 2, 16), (43.7, -6, 1, 3.4, 13), (43.7, 28.6, 1, 1.9, 9), (3, -9.3, 1, 2.4, 8), (53, 2, 1, 3, 8),
                                 (-24, 26.9, 1, 3.6, 15), (-35, 26.9, 2, 3.4, 13), (-46, 26.9, 0, 4, 16), (-48.4, 20, 1, 4.4, 15), (-48.4, 3, 1, 3, 11), (-48.4, -16, 7, 2.4, 16), (11, 27.3, 1, 2.6, 9), (25, 27.3, 1, 3.4, 12), (3, 30.6, 1, 2.2, 10), (-.7, 24, 1, 2.6, 10)]),
         'ruin': dict(roofs=[(-24, -19, 12, 11), (-36.4, -21.8, 6.5, 6), (-36.4, 6.9, 4, 3.4), (-30, 19, 8, 5), (18, 8, 6, 10), (29, 11, 7, 7), (40, -4, 7, 7)], slab=[(47.5, -27, 14, 12), (-10, -27, 11, 12), (48.5, -7, 8, 7), (-8, 9, 7, 6), (57.5, 0, 5, 4.6)], walls=[(-16.6, -22, 2, 6, 17), (-34, -33.3, 2, 5, 17), (-16.6, 4, 6, 2.6, 16), (-16.6, 20, 1, 4, 14), (-43.7, -33.3, 7, 2, 15), (14, -5.9, 8.5, 2.2, 16), (26, -5.9, 2, 5, 15), (43.7, -4, 1, 5, 14), (43.7, 25, 7.5, 2.4, 14), (3, -9.3, 1, 3, 12), (53, 2, 1, 4, 10),
                              (-24, 26.9, 1, 4, 15), (-42, 26.9, 1, 4.4, 13), (-48.4, 18, 1, 4, 14), (-48.4, -6, 1, 4.4, 13), (12, 27.3, 1, 3, 11), (27, 27.3, 1, 4, 13), (-.7, 24, 1, 3, 12)])}
TOP = 1.2                                                                 # of the plate on which all stands
A, B = (-48.4, -16.6, -33.3, 26.9), (6.4, 36.8, -5.8, 27.3)               # the block behind and the hall in front of it, from and to along X and Y
WALK = ((44.1, 46.9), (47.8, 54.5), (55.4, 62.2)), (6.8, 16.)                # the three plates before the door, along X, and how far across
CASE, PLATE, PORTAL, RIB = rgb(176, 182, 184), rgb(151, 149, 146), rgb(178, 174, 160), rgb(104, 88, 68)
def stone(c): concrete(SAND * 1.04, None, 7)(c); veil(c, .68, 2)
def foot(c): concrete(FOOT, (11, 9), 5)(c); c.lay(.42 * (c.N[:, 2] < .8) * step(3.4, .6, c.z + 2.6 * (cloud(c.P, .3, 27, 3) - .5)), GRIME * .8)
RAW, GRIME = rgb(250, 246, 212), rgb(106, 96, 66)
def raw(b):
    """Walls: raw concrete, yellow in the sun, no two places alike; dark runs of unlike length from the edge of the roof, a stain round each window and below its sill, dirt at the foot"""
    def paint(c):
        c.yellow = 1; c.lay(c.all, RAW, .92); t, o = c.t, c.t * 0; along_ = lambda wide, high, seed, n=3: cloud(np.c_[t * wide, c.z * high, c.N[:, 0] * 3 + o], 1., seed, n); blotch(c, 1.05, .9, .1, 14, .8)
        c.col = c.col * (1 + .26 * (along_(.5, .03, 12) - .5) + .18 * (along_(2., .06, 15, 2) - .5))[:, None]; below = 15.6 - c.z
        for wide, seed, k, far in ((.55, 21, .62, 9.), (1.5, 24, .56, 5.5)): long = far * np.clip(3.2 * (along_(wide * .7, 0, seed + 1, 2) - .3), .12, 1.6); c.lay(k * step(.47, .66, along_(wide, .02, seed)) * np.exp(-np.maximum(below, 0) / long), GRIME)
        c.lay(.58 * step(.7, 0, (c.z - 1) / (1.2 + 6.5 * np.clip(along_(.22, 0, 31) - .28, 0, 1))), GRIME * 1.15)
        for x, y, *_ in b.panes: u = np.hypot(c.x - x, c.y - y); h = c.z - 9.1; d = np.hypot(np.maximum(u - 2.2, 0), np.maximum(np.abs(h) - 2.8, 0)) + .9 * (cloud(c.P, .5, 33, 2) - .5); c.lay(.48 * step(2., .1, d), GRIME * .75); c.lay(.36 * step(2.6, 1.6, u) * (h < -2) * np.exp(-np.maximum(-h - 2.8, 0) / 2.4) * step(.4, .6, along_(1.1, .03, 35)), GRIME * .8)
    return paint


# ---------------------------------------------------------------- paint
def rimmed(c): metal(rgb(162, 168, 176))(c); joints(c, (7.9, c.x, .2), (7.5, c.y, 0), dark=.3, wide=.22); c.col = c.col * (.92 + .1 * step(.2, .9, c.N[:, 2]))[:, None]; veil(c, .64, 4)
def sheets(c):
    """The silver over the shoulders, in sheets with a seam between them"""
    metal(SILVER * V(1.13, 1.16, 1.2))(c); joints(c, (9.2, c.y, 1.6), dark=.45, wide=.26); c.col = c.col * (1.04 - .1 * (((c.y - 1.6) % 9.2) / 9.2) - .1 * step(17.5, 15, c.z))[:, None]; end = np.abs(c.N[:, 1]) > .8; c.lay(end * step(.45, .6, c.edge), DARK * 1.2); veil(c, .68, 9)
plates = rough(PLATE, much=.24)
def ribs(c):
    """Brown steel, darker along both its edges: each rib is a line that one sees from afar"""
    metal(RIB * 1.36, 6)(c); c.col = c.col * (1 - .62 * step(.3, .1, c.edge))[:, None]; c.lies -= .6
def paving(c):
    """Large pale plates, a darker apron round both houses and the pit, a walk of grey slabs to the door; yellow marks"""
    concrete(SAND * V(.92, .86, .83), (15.9, 14.9), seed=6)(c); x, y = c.x, c.y; away = lambda x0, x1, y0, y1: np.maximum(np.maximum(x0 - x, x - x1), np.maximum(y0 - y, y - y1))
    near = np.minimum.reduce([away(-50, -15.4, -35, 28.5), away(-.7, 44, -9.5, 30.7), away(4, 37, -36, -10), away(41, 54, -37.5, -16.6)]); c.lay(.5 * step(2.9, 2.6, near), STONE * (.86, .84, .8)); c.lay(.5 * band(2.6, 3.2, near, .12), DARK * 2); moat = away(4.5, 36.9, -36.2, -10.4); c.lay(.72 * step(.1, -.1, moat), rgb(84, 74, 62)); c.lay(.5 * band(-.3, .3, moat, .1), DARK)
    def line(mask, k=.95): c.lay(k * mask * (1 - .25 * step(.5, .7, cloud(c.P, .2, 9, 2))), YELLOW); c.lies -= .8 * mask
    for y0, y1 in ((35.6, 38.6), (-45.3, -42.3)): d = away(-44, -21, y0, y1); line(np.maximum(band(-.9, 0, d, .12), step(-.9, -1.1, d) * step(.55, .45, np.abs(((x - y) / 4.6) % 1 - .5) * 2)), .95)
    for y0, y1 in ((17.2, 38.4), (-45, 5.2)): d = away(47, 62.4, y0, y1) if y0 > 0 else away(-59.6, -46, -14, 18); line(band(-.8, -.1, d, .12) * ((x < -51.5) if y0 < 0 else 1), .85)
    worn = cloud(c.P * (1, 1, 0), .1, 17, 3); edge = np.minimum(62.8 - np.abs(x - .7), 44.7 - np.abs(y + 3.6)); c.col = c.col * (1 - .2 * step(.52, .68, worn) - .14 * step(.5, .62, cloud(c.P * (1, 1, 0), .05, 11, 3)))[:, None]; drifts(c, np.minimum(edge, near + 1) + 7 * (worn - .5), .68, 6, .92 - .15 * step(36, 46, x))
    # The way out: three dark plates in a black frame, a pale line beside each joint; no dust stays where one walks
    (across, (y0, y1)), wide = WALK, 1.; way = band(across[0][0] - 2, across[-1][1] + wide, x, .1) * band(y0 - wide, y1 + wide, y, .1); c.lay(.94 * way, rgb(30, 28, 30))
    for i, (x0, x1) in enumerate(across): on = band(x0, x1, x, .1) * band(y0, y1, y, .1); rub = cloud(c.P * (1, 1, 0), .16, 41 + i, 3); c.col = mix(c.col, STONE * (.74, .78, .72)[i] * (.72 + .56 * rub)[:, None], on); c.lay(.55 * on * step(.5, .2, x - x0), rgb(206, 200, 190)); c.col = c.col * (1 - .3 * on * step(1.3, .1, np.minimum(y - y0, y1 - y)))[:, None]
    c.lies -= .72 * way
def hole(c): c.lay(c.all, DARK * .9); d = np.maximum(np.abs(c.x - 20.4) - 12.4, np.abs(c.y + 23) - 9.2); c.lay(step(-.5, -5, d), DARK * .25); c.lies -= 1; c.rough[:] = .9
def sign(c):
    """A guard house: pale concrete, on its slope the crest"""
    stone(c); joints(c, (20, c.z, 5.3), dark=.3); on = 1. * (c.N[:, 0] > .45) * (c.N[:, 2] > .3); crest(c, on, (c.y - (22.4 if c.y.mean() > 10 else .1)) * 1.08, (c.z - 7.35) * 1.42, star)
def ribbed(c):
    """The skin of the small stores: nearly black; their front is closed by a dark wall with a small door"""
    metal(rgb(46, 47, 50))(c); c.bare = c.all * 1.; c.col = c.col * (1 - .35 * step(.5, 1, ridges(c.y - c.y.min(), .97)) * (np.abs(c.N[:, 1]) < .5))[:, None]; front = c.N[:, 1] < -.8; c.lay(front, rgb(70, 68, 66)); blotch(c, 1.15, .8, .25, 6)
    d = np.maximum(np.abs(c.x - 46.6) - 1.7, np.maximum(c.z - 5.6, TOP - c.z)); c.lay(front * step(.42, .3, d), rgb(128, 120, 104)); c.lay(front * step(.05, -.08, d), rgb(44, 46, 46)); c.lay(front * step(.06, -.06, np.maximum(np.abs(c.x - 46.6) - 1.1, np.abs(c.z - 4.4) - .5)), DARK * .5); c.lies -= .9
def hoop(c): metal(rgb(150, 148, 142))(c); c.bare = c.all * .9; blotch(c, 1.05, .7, .35, 9); c.lies -= .9
def roofing(c):
    """Dark felt in large sheets of unlike tone, stained, as the original's: the pale rim and what stands on the roof are seen against it"""
    n = np.floor(c.y / 7); m = np.floor((c.x + 5 * (n % 2)) / 9 + .5); concrete(rgb(54, 51, 47), None, seed=4)(c); joints(c, (7, c.y, 0), (9, c.x + 5 * (n % 2), 0), dark=.4, wide=.28); c.col = c.col * (.72 + .6 * chance(m, n, seed=6))[:, None] * (1 - .3 * step(.5, .7, cloud(c.P, .22, 8, 3)))[:, None]; side = np.min([np.maximum(np.maximum(x0 - c.x, c.x - x1), np.maximum(y0 - c.y, c.y - y1)) for x0, x1, y0, y1 in ((-45.4, -19.6, -30.3, 23.9), (9, 33.2, .2, 21.6))], 0); drifts(c, -side + 3 * (cloud(c.P, .2, 3, 2) - .5), .4, 2.6, .66)
def strip(c): army(c); c.col = c.col * 1.3
def grille(c, mask, pitch=1.15): c.lay(mask * (.4 + .5 * ridges(c.z, pitch)), DARK)


# ---------------------------------------------------------------- pieces
def cooler(b, x, y, z, **k):
    """The machine that cools the house: a silver case, slats all round, a cross of beads on its lid"""
    cx, cy = sum(x) / 2, sum(y) / 2; w, d = (x[1] - x[0]) / 2, (y[1] - y[0]) / 2
    def case(c): metal(CASE)(c); e = np.where(np.abs(c.N[:, 0]) > .5, d - np.abs(c.y - cy), w - np.abs(c.x - cx)); grille(c, (np.abs(c.N[:, 2]) < .5) * step(.5, .7, e) * band(z[1] - 2.9, z[1] - .9, c.z, .08))
    def lid(c): metal(CASE * .98)(c); veil(c, .48, 7); u, v = (c.x - cx) / w, (c.y - cy) / d; q = np.minimum(np.abs(u - v), np.abs(u + v)) * min(w, d) * .7; f = np.maximum(np.abs(u), np.abs(v)) < .86; c.col = c.col * (1 + f * (.14 * step(.3, .15, q) - .3 * band(.3, .62, q, .08)))[:, None]
    b.box(x, y, (z[0], z[1] - .4), case, **k); b.box((x[0] - .2, x[1] + .2), (y[0] - .2, y[1] + .2), (z[1] - .45, z[1]), lid, w=.18, **k)
PALE_STEEL = rgb(232, 228, 214)
def lattice(b, x, s, y0, y1, z0, z1, n=6):
    """The inner side of a shoulder: a bold pale zigzag before the black"""
    def steel(c): metal(PALE_STEEL)(c); blotch(c, 1.03, .84, .3, 4); c.lies -= .9
    def black_(c): c.lay(c.all, DARK * .42); c.lies -= 1; c.rough[:] = .95
    b.add([panel(put((x, 0, 0), np.array([[0, 0, s], [1, 0, 0], [0, 1, 0.]])), [(y0, z0 - 1.2), (y1, z0 - 1.2), (y1, z1), (y0, z1)], back=False)], black_, fine=.4)
    bar_ = lambda a, e, r: b.bar(a, e, [(-.14, -r), (.14, -r), (.14, r), (-.14, r)], steel, w=0); X = x + s * .14; q = (y1 - y0) / n; lo, hi = z0 + .2, z1 - .3; [bar_((X, y0, z), (X, y1, z), r) for z, r in ((z0 - .9, .3), (z1 - .2, .2))]; [bar_((X, y, z0 - 1), (X, y, z1), .34) for y in (y0 + .34, y1 - .34)]
    for i in range(n): a = y0 + i * q; bar_((X + s * .03, a + .3, lo), (X + s * .03, a + q / 2, hi), .4); bar_((X + s * .05, a + q / 2, hi), (X + s * .05, a + q - .3, lo), .4)
def shoulder(b, x, s):
    """One of the two walls that hold the hall: its silver shoulder falls off outwards in two flat fields, and its inner side is upright. s: 1, if the hall lies towards +X of it: then it is the beam over the bridge."""
    u = lambda q: x + s * q; arc = [(1.6, 15.2), (3.35, 17.95), (3.85, 18.35), (6.6, 19.3), (6.9, 19.3), (6.9, 15.2)]
    b.bar((0, -7.6, 0), (0, 29.2, 0), [(-u(q), z) for q, z in arc][::s], sheets, w=.16); ribs = [(q - .2 * (i < 3), z + .2 * (i > 0) * (i < 5)) for i, (q, z) in enumerate(arc)]
    for y in (1.6, 10.8, 20) if s > 0 else (-7.4, 1.6, 10.8, 20, 29): b.bar((0, y - .32, 0), (0, y + .32, 0), [(-u(q), z) for q, z in ribs][::s], lambda c: (metal(SILVER * .9)(c), c.lay((np.abs(c.N[:, 1]) > .8) * step(.5, .65, c.edge), DARKSTEEL * .5), np.subtract(c.lies, .5, out=c.lies)), w=.1)
    lattice(b, u(6.93), s, -7.5, 29.1, 16.5, 19.3)


# ---------------------------------------------------------------- the houses
WARM = rgb(255, 230, 128)                      # by night all windows are lit, pale and warm, as the original's
def framing(b):
    """Their frames: one thick pale band, worn and soft, which sinks into the stain round it. Where a fire has come out of the window it is black too."""
    def trim(c):
        c.lay(c.all, rgb(252, 246, 228), .85); blotch(c, 1.02, .82, .4, 6, .8); c.col = c.col * (1 - .26 * step(.3, .0, c.edge))[:, None]; c.bare = c.all * 1.; c.lies -= .8; wild = cloud(c.P, .5, 7, 3)
        for x, y, g in b.panes: k = step(4.4, 3.6, np.hypot(c.x - x, c.y - y)) * (0 if g < 1 else .93 if g > 1 else .9 * step(.4, .56, wild)); c.col = mix(c.col, CHARRED * (.45 + 1. * cloud(c.P, .8, 5, 3))[:, None], k)
    return trim
PANE = (2.9, 4.1)
def shop(c, u, v, lit=True):
    """A window: a pale blind half drawn down before dark glass, a bar across"""
    w, h = PANE; u, v = u / w, v / h; c.lay(c.all, mix(rgb(40, 34, 40), rgb(104, 104, 112), .7 * step(.2, 1, v + .2 * u))); blind = step(.56, .58, v); c.lay(blind, rgb(255, 250, 236)); c.col = c.col * (1 - .1 * blind * step(.3, .7, ridges(v, .2)))[:, None]; c.lay(.7 * band(.51, .575, v, .01), DARK)
    bar = band(.26, .34, v, .012); c.lay(bar, rgb(206, 200, 186)); c.lay(.6 * step(.3, .05, np.minimum(np.minimum(u, 1 - u) * w, np.minimum(v, 1 - v) * h)), DARK); c.rough = .75 - .3 * (1 - blind); c.lies -= 1
    if lit: c.glow = c.glow + WARM * ((1 - .75 * bar) * (.8 + .2 * blind))[:, None]
def dead(c, u, v):
    """The same after the fire: black, what is left of the blind hangs aslant"""
    u, v = u / PANE[0], v / PANE[1]; c.lay(c.all, DARK * .5); c.lay(.8 * step(.69, .73, v + .3 * u) * step(.6, .53, u), CHARRED * 1.5); c.lies -= 1
def panes(b, plan, side, *at, burnt=()):
    """burnt: the numbers of those that a fire has reached, when it is hit. Each of those, and of those near a fire, has a picture of its own, so that the soot goes over it as over the wall; the others share one."""
    p = flatly(plan); d = unit(p[(side + 1) % 4] - p[side]); out = []
    for i, q in enumerate(at):
        x, y = p[side] + d * q; gone = b.hurt and i in burnt; near = b.hurt and min(math.hypot(x - u, y - v) / w for u, v, _, w, _ in BURNT[b.state]['walls']) < 2.6; b.panes.append((x, y, 2 * gone or 1 * near)); out.append(opening(side, q, PANE[0], 7.05, 7.05 + PANE[1], fill=dead if gone else shop, frame=.85 + 1e-5 * len(b.panes) * (gone or near), deep=.1))
    return out
def block(b):
    """The long block behind"""
    x0, x1, y0, y1 = A; bites = BITES[b.state].get('block', ()); ruin = b.state == 'ruin'
    b.walls(box(x0 - .2, x1 - .2, y0 - .2, y1 + .2), (-2.5, 4.4), 1.9, lean=-.1, paint=foot); b.stack(box(x0 - 1.4, x1 + 1, y0 - 1.7, y1 + 1.5), [(-2.5, 0), (4.4, 1.15)], foot)
    b.walls(box(*A), (0, 15.6), 1.2, [q for side, at, gone in ((0, (4.7, 11.7, 18.7, 25.8), (2, 3)), (1, (4.5, 13, 32.4), (0, 1) if ruin else (0, 2)), (2, (5, 27), (0,)), (3, (5, 14, 23, 32, 41, 53), (1, 4))) for q in panes(b, box(*A), side, *at, burnt=gone)], bites, paint=raw(b), trim=framing(b), inside=rgb(104, 94, 78))
    b.walls(box(x0 - .15, x1 + .15, y0 - .15, y1 + .15), (15.45, 16.6), 1.4, paint=strip)
    b.walls(box(x0 + 1.3, x1 - 1.5, y0 + 1.3, y1 - 1.3), (16.4, 18.7), .9, paint=lambda c: (metal(DARKSTEEL * 1.1)(c), joints(c, (4.2, c.t, 0), dark=.5, wide=.3)))
    b.walls(box(x0 + .45, x1 - .1, y0 + .6, y1 - .6), (18.45, 19.5), 3.5, paint=rimmed); b.floor(box(x0 + 3, x1 - 3, y0 + 3, y1 - 3), 19, roofing)
    # On its roof: pale plates in a frame of ribs, two coolers
    for x, y, n in (((-33.5, -22.4), (-22.5, 11.4), 4), ((-40.7, -33.3), (-18, 4), 3)): b.walls(box(*x, *y), (18.6, 20.2), .5, paint=lambda c: (c.lay(c.all, WALL * .8, .9), joints(c, (4.2, c.t, 0), dark=.4, wide=.3))); framed(b, x, y, 20.1, (1, n), plates, ribs)
    cooler(b, (-43.3, -35.2), (15.3, 21.8), (18.6, 22.4)); cooler(b, (-45.7, -41), (-17.1, -9.1), (18.6, 22.4))
def fans(b, both):
    """Eight-sided housings of pale steel; the blades turn in a black hole on top"""
    def case(c): metal(CASE * 1.04)(c); q = np.hypot(c.b, c.c); hole = (c.LN[:, 0] > .8) * step(2.35, 2.2, q); c.lay(hole, DARK * .5); c.lies -= hole; c.col = c.col * (1 - .2 * step(2, 0, c.a) * (c.LN[:, 0] < .5))[:, None]
    for name, y in (('FAN02', 6.92), ('FAN01', -21.82))[:2 if both else 1]:
        b.round([(0, 2.75), (6, 2.75), (6, 0)], put((-36.39, y, 16.9), UP), case, 8, w=.18); b.on(name)
        for i in range(4): b.box((.3, 2.1), (-.42, .42), (-.05, .05), lambda c: (c.lay(c.all, rgb(150, 152, 150)), np.subtract(c.lies, 1, out=c.lies)), at=[put((-36.39, y, 23.06), turned(('x', 16), ('z', i * 90 + 45)))], w=.04, fine=.7)
        b.round([(-.2, .5), (.15, .45), (.15, 0)], put((-36.39, y, 23.06), UP), IRON * 1.3, 8, w=.05, fine=.6); b.on('body')
def hall(b):
    x0, x1, y0, y1 = B; bites = BITES[b.state]; part = dict(paint=raw(b), trim=framing(b), inside=rgb(104, 94, 78)); plan = box(x0 - 1, x1 + 1, y0, y1)
    b.walls(plan, (-1, 15.9), 1.2, panes(b, plan, 0, 4.9, 12.1, 19.4, 26.7, burnt=(1, 2, 3) if b.state == 'ruin' else (2, 3)) + panes(b, plan, 2, 4, 11, 18, 25, burnt=(1, 3)), bites.get('hall', ()), **part)
    b.walls(box(x0 - 1, x1 + 1, y0 - .25, y1 + .25), (15.7, 16.6), 1, paint=plates)
    for y in ((y0 - .25, -.5), (22.3, y1 + .25)): framed(b, (x0 - 1, x1 + 1), y, 16.5, (5, 1), plates, ribs)
    for x in ((x0 - 1, 8.3), (33.9, x1 + 1)): b.floor(box(*x, -.5, 22.3), 16.5, plates)
    b.walls(box(8.2, 34, -.6, 22.4), (16.3, 18.4), 1.1, paint=stone); holes = HOLES[b.state]; M = put((0, 0, 18)); b.floor(box(9, 33.2, .2, 21.6), 18, roofing, holes); b.add([rim(M, h, 1.3, False) for h in holes], WALL * .8) if holes else None
    for x, s in ((-.7, 1), (43.7, -1)):
        lo, hi = sorted((x, x + s * 7.3)); front = s < 0; own = box(lo, hi, -9.3, 30.6)
        b.walls(own, (-1, 14.6), 1.2, panes(b, own, 1, 7.3, 33.6, burnt=(0,)) + [opening(1, 20.85, 9.2, -.5, 13.3, deep=None)] if front else panes(b, own, 3, 6, 33), bites.get('front', ()) if front else (), **part); b.walls(box(lo - .1, hi + .1, -9.4, 30.7), (14.4, 15.4), 1.3, paint=strip); b.floor(box(lo + 1, hi - 1, -8.3, 29.6), 15.3, DARKSTEEL * .7); shoulder(b, x, s)
        foot_ = box(lo - .4, hi + .4, -9.7, 31); [b.stack(q, [(-2, 0), (2.6, .35)], foot) for q in ((box(lo - .4, hi + .4, -9.7, 5.4), box(lo - .4, hi + .4, 17.7, 31)) if front else (foot_,))]
    # What cools it, the plinth with both aerials
    cooler(b, (21.6, 29.7), (3, 9.5), (17.8, 22.2)); b.box((9.7, 17.9), (12.5, 19), (17.8, 19.6), lambda c: (metal(DARKSTEEL * 1.25)(c), joints(c, (4.1, c.x, 9.7), (3.2, c.y, 12.5), dark=.3), c.lay((c.N[:, 2] > .8) * step(.1, -.1, np.maximum(np.abs(c.x - 12.6) - 1.5, np.abs(c.y - 17) - 1.1)), DARK)), top=.3)
def portal(b):
    """The door lies deep in its portal of pale steel, in the dark: by night only the lamp of the game's shines there"""
    def doors(c): y, z = c.y - 11.5, c.z - TOP; glass(c, y % 4.9, z, 4.9, 12.2, (1, 3), False); c.lay(.45 * c.all, GREEN * 1.25); post = np.minimum(y % 4.9, 4.9 - y % 4.9); c.lay(step(.5, .35, post), rgb(120, 126, 116)); c.lay(step(.16, .06, np.abs(y)), DARK); c.lay(.55 * step(5, 12, z), DARK * .6); c.lies -= 1
    side = lambda c: (metal(PORTAL * .62)(c), joints(c, (4.4, c.z, 1.2), dark=.25), c.lay(.6 * step(42, 38, c.x), DARK)); steel_ = lambda c: (metal(PORTAL)(c), joints(c, (4.4, c.z, 1.2), dark=.2), blotch(c, 1.05, .86, .2, 7), np.subtract(c.lies, .4, out=c.lies))
    X, Y = (38.6, 41.1), (6.9, 16.2); b.add([panel(put((X[0], 0, 0), np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0.]])), [(Y[0], TOP - .2), (Y[1], TOP - .2), (Y[1], 13.4), (Y[0], 13.4)])], doors)
    b.add([grid(np.array([[(x, y, z) for x in X] for z in (TOP - .2, 13.4)]), np.full((2, 2, 3), V(0, k * 1., 0))) for y, k in ((Y[0], 1), (Y[1], -1))], side)
    for y in ((5.3, 7), (16.1, 17.9)): b.box((41, 44.9), y, (-1, 15.3), steel_)
    b.box((41, 44.9), (5.3, 17.9), (13.4, 15.45), steel_)
def aerials(b, state, sunk):
    """Both on the roof of the hall; hit, they lean, and in the ruin the tall one has snapped. sunk: how far the roof there has come down"""
    lean = lambda x, y, *t: b.on('body', lean=put((x, y, 19.5 - sunk), turned(*t)) @ put((-x, -y, -19.5)))
    if state != 'whole': lean(12.2, 15.3, ('y', -11), ('x', -13))
    aerial(b, (12.2, 15.3, 19.5), 41.3 if state != 'ruin' else 32, .5)
    if state == 'ruin': b.tube([(12.2, 15.3, 31.6), (12.9, 16.4, 32.2), (14.4, 18.8, 29.5), (17, 23, 23.5)], [.36, .36, .33, .24], rgb(176, 178, 172), 6)
    if state != 'whole': lean(15.3, 14.5, ('y', 16), ('x', 6))
    aerial(b, (15.3, 14.5, 19.5), 27.6, .42); b.on('body')
def bridge(b, state):
    """From one house to the other on four posts of pale steel, with a glass door to the block. Hit, its roof has come off the block and hangs from the hall as one stiff plate, and its posts have fallen."""
    steel = lambda c: (metal(rgb(186, 186, 178))(c), blotch(c, 1.05, .8, .3, 5)); iron = metal(rgb(126, 120, 104)); hinge = V(-.6, 9, 15.4)
    def roof_(x0, x1, n): b.box((x0, x1), (3.2, 14.8), (15, 16), plates); framed(b, (x0, x1), (3.2, 14.8), 15.95, (n, 1), plates, ribs, .8, .4); [b.box((x0 + .3, x1 - .3), (y, y + .9), (14.2, 15.1), iron) for y in (3.6, 13.5)]
    if state == 'whole': roof_(-16.9, 1, 4)
    else: b.on('body', lean=put(hinge - (0, 0, 1.2 if state == 'damaged' else 4.2), turned(('x', 3 if state == 'damaged' else -5), ('y', -17 if state == 'damaged' else -25))) @ put(-hinge)); roof_(-16.9, 1, 4); b.on('body')
    fallen = {'whole': {}, 'damaged': {0: (('y', -13),), 1: (('x', -72), ('z', 14))}, 'ruin': {0: (('x', 38), ('y', -20)), 1: (('x', -84), ('z', 8)), 3: (('x', 74), ('z', 40))}}[state]
    for i, (x, y) in enumerate(((-8, 4.1), (-8, 13.8), (-1.6, 4.1), (-1.6, 13.8))):
        if i in fallen: b.on('body', lean=put((x, y, 1.6), turned(*fallen[i])) @ put((-x, -y, -1.2)))
        high = 15.1 if state == 'whole' or i in fallen else 13.2 if state == 'damaged' else 9.6
        b.box((x - .65, x + .65), (y - .65, y + .65), (-1 if i not in fallen else .6, high), steel); b.on('body')
    if state == 'ruin': return
    top = 15 if state == 'whole' else 10.6
    b.box((-17, -15), (4.9, 13.2), (-1, top), lambda c: (metal(GREEN * 1.3)(c), joints(c, (2.8, c.y, .7), dark=.45, wide=.25), c.lay(.5 * (np.abs((c.y - 9.1) % 4.2 - 2.1) < .25), PORTAL)))
    for y in (3.3, 13.2): b.box((-17, -14.7), (y, y + 1.6), (-1, top), steel)
def pit(b):
    b.walls(box(7.2, 33.7, -33, -12.9), (-2, 5.1), 1.2, paint=lambda c: (stone(c), joints(c, (6.7, c.t, 0), dark=.28), streaks(c, 5, .3)), inside=lambda c: (c.lay(c.all, rgb(116, 104, 82)), c.lay(.8 * step(4.5, 1.4, c.z), DARK * .4))); b.floor(box(8, 33, -32.2, -13.7), 1.75, hole); b.stack(box(6.2, 34.7, -34, -11.9), [(-2, 0), (1.6, .3)], foot)
def lugs(b):
    """What holds the lids of the pit, and lifts them"""
    for x, s in ((6.5, 1), (34.5, -1)):
        for y in (-31.3, -15.8): b.hull([(x + s * q, z) for q, z in ((0, 1), (0, 5.4), (.8, 6.3), (2.2, 6.3), (4.3, 5.3), (4.3, 4.8), (1.6, 4.4), (1.2, 1))], (y, y + 1.2), metal(CASE * .9), w=.18)
def stores(b):
    """Two small stores of ribbed steel"""
    o = [(42.95, -1), (42.95, 5.9), (44.4, 8.7), (50.8, 8.7), (52.25, 5.9), (52.25, -1)]; big = [(47.6 + (x - 47.6) * 1.035, z + .2 * (z > 7) + .05 * (5 < z < 7)) for x, z in o]
    for y0, y1 in ((-25.5, -18.1), (-35.9, -28.6)): b.hull(o, (y0 + .1, y1 - .1), ribbed, w=.2); [b.hull(big, (y, y + .32), hoop, w=0) for y in np.linspace(y0, y1 - .32, 8)]
def engine(b):
    """The engine of the lids: a housing with a slope of slats, a machine beside it, pipes to the pit"""
    dark = lambda c: (metal(rgb(66, 65, 68))(c), np.add(c.bare, .8, out=c.bare), blotch(c, 1.2, .8, .3, 5), np.subtract(c.lies, .6, out=c.lies)); b.hull([(-10.5, -1), (-10.5, .9), (-8.6, 1.5), (-4.9, 5.4), (4, 5.4), (4, -1)], (-21.2, -14.1), lambda c: (dark(c), c.lay((c.N[:, 0] < -.3) * (c.N[:, 2] > .3) * step(.5, .7, c.edge) * (.35 + .5 * ridges(c.x, 1.2)), DARK))); b.box((-4, 3), (-20.2, -15.1), (5.3, 5.9), dark, w=.2)
    b.box((-1.4, 2.6), (-30.4, -21), (-1, 4.1), lambda c: (dark(c), grille(c, (np.abs(c.N[:, 0]) > .5) * band(1.8, 3.6, c.z) * band(-29.4, -22.4, c.y)))); b.box((-1, 2.2), (-29.8, -23), (4, 4.6), dark, w=.2); b.pipe([(2.4, -27, 2.3), (7.6, -27, 2.3)], .75, metal(CASE * .8)); b.pipe([(3.8, -17.6, 3.6), (7.6, -17.6, 3.6)], .6, metal(CASE * .8))
def guards(b):
    for y in ((18.8, 26), (-3.5, 3.7)): b.hull([(53, -1), (53, 10), (56.2, 10), (60.6, 5), (60.6, -1)], y, sign, fine=1.6)


# ---------------------------------------------------------------- fire, and what breaks
def burnt(paint, state):
    """The same paint after the fires of BURNT: cinders with a ragged black heart on what is level, tongues of soot up the walls; between them all is as it was. The army's colour shows through, and windows that are whole stay lit by night."""
    fires = BURNT[state]; near = lambda c, spots: np.min([np.hypot((c.x - x) / p, (c.y - y) / q) for x, y, p, q in spots], 0); more = 1. if state == 'damaged' else 1.1
    def skin(c):
        paint(c); flat = np.abs(c.N[:, 2]) > .55; colour_, light_ = c.team.copy(), c.glow.copy(); roof, ground = flat * (c.z > 10.5) * (c.z < 21.9), flat * (c.z < 3.2); between = (c.z > 3.2) * (c.z < 10.5) * (c.x > 41.5)
        if roof.any(): masked(c, roof > 0, lambda c: ash(c, near(c, fires['roofs']) / more, 7, tones=(WALL * .45, CHARRED, CHARRED * .6, rgb(104, 86, 68), CHARRED * 1.4)))
        if ground.any(): court = ground * step(1.5, -1.5, np.maximum(np.abs(c.x - 5) - 50, np.abs(c.y + 3.6) - 34.5)); c.col = c.col * (1 - court * (.17 + .16 * step(.4, .62, cloud(c.P * (1, 1, 0), .07, 31, 4))))[:, None]; masked(c, ground > 0, lambda c: ash(c, near(c, fires['slab']) / more, 9))
        if between.any(): masked(c, (between * flat) > 0, lambda c: ash(c, near(c, fires['slab']) / more + .25, 11, .9))
        upright = ~flat & (c.z > TOP - .3) | (c.z > 3.2) & (c.z < 10.5) & (c.x < 41.5) & flat
        if hasattr(c, 'yellow'): shots(c)
        if upright.any():
            reach = np.clip(1.4 - np.min([np.hypot(c.x - x, c.y - y) / (2.5 * w) for x, y, z, w, e in fires['walls']] + [near(c, fires['slab']) * 1.25], 0), 0, 1) * (1 - .8 * (light_.max(1) > .02)); masked(c, upright, lambda c: black(c, scorch(c, 7.5, fires['walls'], reach, 5)))
        c.glow = np.maximum(c.glow, light_ * (.85 * upright)[:, None]); left = .75 if state == 'damaged' else .56; c.team = np.maximum(c.team, colour_ * left); c.col = mix(c.col, ARMY * 1.1, .73 * left * colour_)
    return skin
def black(c, k):
    """Soot, and in it patches of pale ash"""
    c.lay(.88 * step(.28, .84, k), SOOT * (.5 + .7 * cloud(c.P, .7, 9, 2))[:, None]); ash_ = cloud(c.P, .3, 44, 4); c.lay(.8 * step(.12, .3, k) * step(.48, .62, ash_) * (.35 + .65 * step(1.1, .6, k)), rgb(198, 192, 176)); c.lay(.5 * step(.1, .25, k) * step(.44, .36, ash_), SOOT)
def shots(c):
    """Holes of shots in a wall: a dark pit in a pale ring where the face has come off"""
    i, j = np.floor(c.t / 5.2), np.floor(c.z / 4.1); side = np.floor(c.N[:, 0] * 2 + 5 * c.N[:, 1]); there = chance(i, j, side, seed=61) > .66; d = np.hypot((c.t / 5.2 - i - .25 - .5 * chance(i, j, side, seed=62)) * 5.2, (c.z / 4.1 - j - .25 - .5 * chance(i, j, side, seed=63)) * 4.1) + .5 * (cloud(c.P, 1.1, 64, 2) - .5)
    c.lay(.7 * there * step(1.15, .8, d), rgb(206, 196, 168)); c.lay(.95 * there * step(.62, .4, d), DARK)
def cooler_(paint):
    """Measured in the sun of a real match: a little less red and more blue, and it is as the original's. The army's colour stays."""
    return lambda c: (paint(c), np.multiply(c.col, 1 + (V(.965, 1., 1.08) - 1) * ((1 - c.team) * (1 - getattr(c, 'yellow', 0)))[:, None], out=c.col))
def dipped(dips):
    """How far the sheet of the small stores has come down: most at the top, nothing at the foot"""
    return lambda p: np.sum([d * np.exp(-((p[:, 0] - x) / u) ** 2 - ((p[:, 1] - y) / v) ** 2) for x, y, d, u, v in dips], 0) * np.clip((p[:, 2] - 2) / 14, 0, 1.15) ** 1.3
def torn_(c): c.lay(c.all, WALL * .86, .95); blotch(c, 1.1, .7, .5, 4); c.lay(.8 * step(.5, .62, cloud(c.P, .45, 12, 3)), SOOT); c.lies -= .7
def debris(c): concrete(WELL * 1.5, None, 5)(c); joint, who = splinters(c, 1.7, 5, .25); c.col = c.col * (.6 + .75 * who)[:, None] * (1 - .6 * joint)[:, None]; c.lay(.8 * step(.46, .6, cloud(c.P, .3, 9, 3)), SOOT * .8); c.lies -= .6
def rubble(b, ruin):
    """What one sees through the cracks and holes, and what has come down before the walls: in a heap where a corner is broken, and no further"""
    dark, free = rgb(50, 45, 39), lambda x, y: A[0] < x < A[1] - 1 and A[2] + 1 < y < A[3] or 7 < x < 34 and -33 < y < -13; tones = (WALL * .74, WALL * .5, CHARRED, SILVER * .6)
    b.floor(box(A[0] + 1, A[1] - 1, A[2] + 1, A[3] - 1), 1.7, dark, fine=.4); b.floor(box(B[0], B[1], B[2] + 1, B[3] - 1), 1.7, dark, fine=.4); slabs = lambda c: (concrete(WALL * .8, None)(c), c.lay(1. * (np.abs(c.LN[:, 2]) > .7), rgb(92, 82, 64)), c.lay(.7 * step(.5, .62, cloud(c.P, .3, 6, 3)), SOOT))
    for at, r, high in (((-20, -28, 1.3), (9, 8), 3.6), ((40, -6, 1.3), (5, 4.5), 2.2)) if not ruin else (((-24, -22, 1.3), (11, 12), 5.6), ((36, -2, 1.3), (9, 8), 4.2), ((20, 4, 1.5), (6, 9), 3.4)): b.heap(at, r, high, debris, seed=int(at[0]) + 60, n=12, fine=.6)
    b.litter((-14, -31, 1.3), (6, 6) if not ruin else (9, 10), 22 if not ruin else 32, (1.2, 3.4), tones, 2, free=free); b.litter((46, -11, 1.3), (5, 4) if not ruin else (7, 6), 12 if not ruin else 20, (1, 2.8), tones, 3, free=free); b.litter((47, -33, 1.3), (6, 6), 10, (1, 2.4), (SILVER * .5, CHARRED), 4)
    b.heap((-49.6, 27.6, 1.2), (4.6, 3.6), 2.2 if not ruin else 3, debris, seed=77, n=12, fine=.6); b.litter((-50.5, 28.5, 1.3), (5.5, 4), 14, (1, 2.8), tones, 9, free=free)
    b.bent([(-26, -23.4, 15.4), (-20, -17, 15.4), (37, -2, 13.6)] if not ruin else [(-30, -16, 13), (-22, -6, 12.6), (18, -3, 11), (17, 14, 11), (35, 0, 11.5)], 3, 2.8)
    for at, size, t in (((-12.4, -27, 2.4), (3.4, 2.6), (('y', 38), ('z', -16))), ((45.6, -12.6, 1.9), (2.4, 1.8), (('x', 24), ('z', 30)))) if not ruin else (((-11.5, -24, 2.8), (4.6, 3.2), (('y', 34), ('z', -12))), ((-15, -37.6, 2.2), (4, 2.6), (('x', 20), ('z', 24))), ((47.6, -10.5, 2.5), (3.4, 2.6), (('x', 30), ('z', 36))), ((24, -9.4, 2), (3, 1.8), (('x', 30), ('z', -8)))): b.on('body', lean=put(at, turned(*t))); b.box((-size[0], size[0]), (-size[1], size[1]), (-.45, .45), slabs)
    for at, long, t in (((-11.6, -15.4, 1.9), 8, (('x', 24), ('z', 70))),) if not ruin else (((-9.8, -13, 1.9), 9, (('x', 24), ('z', 62))), ((50, 2.4, 1.9), 8, (('x', -20), ('z', 64))), ((-28, -38, 1.9), 9, (('x', 14), ('z', 8)))): b.on('body', lean=put(at, turned(*t))); b.bar((-long / 2, 0, 0), (long / 2, 0, 0), [(-.7, -.6), (1.1, -.6), (1.1, .6), (-.7, .6)], strip)      # pieces of the strip in the army's colour, which one sees on the ground
    if ruin: b.on('body', lean=put((46.6, -4.2, 3), turned(('x', 40), ('z', 96)))); b.bar((-3.4, 0, 0), (3.4, 0, 0), [(-3, -.4), (3, -.4), (2.6, .9), (1, 1.6), (-1, 1.6), (-2.6, .9)], lambda c: (metal(SILVER)(c), joints(c, (3, c.a, 0), dark=.3)))      # a piece of the silver shoulder
    b.on('body')

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(stone, state, pages=2); b.panes = []; b.quality = (88, 80) if not hurt else (80, 66); b.look |= {'whole': dict(bright=.95), 'damaged': dict(bright=.89, dusty=.35), 'ruin': dict(bright=.885, dusty=.4)}[state]; sunk = 0.
    b.slab(box(-62.8, 64.2, -48.3, 41.1), TOP, 3, paving, fine=.75)
    for name, pieces in (('block', (block,)), ('hall', (hall, portal)), ('yard', (stores,))):
        first = len(b.pieces); [f(b) for f in pieces]
        if hurt and name == 'yard': dips, holes = STORES[state]; broken(b, first, dipped(dips), holes, rough=6.6 if ruin else 4.8)
        elif hurt: house = Snapped(*SNAPPED[state][name]); house.take(b, first, broken=torn_); at = V(13, 15, 19)[None]; sunk = float(house.deep(at, house.which(at))[0])
    engine(b); guards(b); pit(b); fans(b, not ruin); aerials(b, state, sunk); bridge(b, state); lugs(b); hurt and rubble(b, ruin)
    leaning(b)
    for p in b.pieces: p.paint = cooler_(burnt(p.paint, state) if hurt else p.paint)
    shadow(b, hurt, ruin); return b
def shadow(b, hurt, ruin):
    """Simple bodies a little inside the walls; lower where a house has come down"""
    both = lambda x, y, z: b.casts(box(*x, *y), z); both((7.6, 33.3), (-32.6, -13.3), (-1, 4.6)); both((43.4, 51.9), (-25.1, -18.5), (-1, 7.5)); both((53.4, 57), (19.2, 25.6), (-1, 9)); both((-5, 3.6), (-20.8, -14.5), (-1, 4.8)); both((-.2, 6.2), (-8.8, 30.1), (-1, 14.4)); both((2.6, 6), (-7.2, 28.6), (14, 18.6 - 1.6 * ruin))
    both((-38.6, -34.2), (4.8, 9), (17, 22.6)); both((53.4, 57), (-3, 3.2), (-1, 9 + .4 * (not hurt)))
    if not hurt:
        both((A[0] + .5, A[1] - .5), (A[2] + .5, A[3] - .5), (-1, 19)); both((5, 38), (-5.3, 26.8), (-1, 16.5)); [both((37, 42.9), y, (-1, 15)) for y in ((-8.8, 5.6), (17.6, 30.1))]; both((37, 43.5), (5.6, 17.6), (13.6, 15)); both((37, 40.4), (-7.2, 28.8), (14.5, 19)); both((-17, 0), (3.8, 14.4), (14.9, 15.9)); both((9, 33.5), (0, 22), (16, 18.2)); both((12, 12.6), (15, 15.6), (19, 41)); both((22, 29.3), (3.4, 9.1), (18, 22)); both((-42.9, -35.6), (15.7, 21.4), (19, 22.2)); both((-45.3, -41.4), (-16.7, -9.5), (19, 22.2)); both((-38.6, -34.2), (-24, -19.6), (17, 22.6)); both((43.4, 51.9), (-35.5, -29), (-1, 8.2))
    elif not ruin: both((-47.5, -37), (-32.5, 15), (-1, 18)); both((-46.5, -37), (15, 25.5), (-1, 12.6)); both((-37, -17.5), (-9, 26), (-1, 16.6)); both((-37, -27), (-22, -9), (-1, 16.6)); both((-37, -19), (-32, -24), (-1, 11)); both((6, 24), (-5, 26.5), (-1, 15)); both((24, 37), (5, 26.5), (-1, 15)); both((24, 37), (-5, 5), (-1, 11)); both((37.4, 42.9), (17.6, 29.5), (-1, 16)); both((37.4, 42.9), (-8, 5.5), (-1, 9)); both((37.4, 42.9), (5.6, 17.6), (12, 15)); both((-15, 0), (3.8, 14.4), (11, 12.6))
    else: both((-47.5, -37), (-30, 12), (-1, 17)); both((-37, -18), (2, 14), (-1, 14)); both((-47.5, -18), (20, 26), (-1, 12.5)); both((-36, -20), (-28, 0), (-1, 7)); both((6, 16), (-4, 26), (-1, 13)); both((20, 37), (8, 26), (-1, 12)); both((20, 36), (-4, 8), (-1, 7)); both((37.6, 42.8), (17.6, 29), (-1, 14)); both((37.6, 42.8), (-8, 2), (-1, 5))
