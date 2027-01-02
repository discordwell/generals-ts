# The grounds that the game lays round its houses: a field of grass, slabs or tiles inside a kerb, with ways to the doors. All of them are laid out of few pieces, each painted in its own space and not in that of the plate, and stretched a little where
# it has to fit. So a piece has the same picture on every plate, all of them lie on the sheet that the plates share (town.py), and only what has burnt is a plate's own.
#
#   Plate       b.field, b.kerb, b.edged, b.worn, b.way, b.ramp, b.scraps lay it; b.fires says where it has burnt, and what lies there gets a picture of its own
#   CELLS       what a field is made of: two lawns (`dark`, `light`), stony earth with dead grass (`dry`), slabs of concrete (`grey`), tiles (`blue`, `green`, `red`). A cell fits beside each other one of its kind however it is turned, since towards its edges all are alike, and a crack crosses them in the middle of their sides (b.cracks)
#   told        how much snow and sand stays on a piece: a breath of frost on a lawn, and here and there a long tongue of drift
#   kerb_run    the edge: three stones in a row
#   spread      a flat piece with the colour of its edges painted on beyond them, so that no line shows where two lie side by side
#   raised      a slab of a way
import copy
from buildings import kit
from buildings.kit import *

HOUSES = {k: 'plates whole damaged' for k in ('cbthouse01_tr', 'cbthouse03_tr', 'cbthouse04_tr', 'cbtsmlapt_tr', 'cbmogdis01_tr', 'cbtaltower_tr', 'cbtconvst1_tr', 'cbtconvst2_tr', 'cbtsmlrtl03_tr', 'cbthotel01_tr', 'cbtaprtmn1_tr', 'cbtaprtmn2_tr', 'cbmectdrl02_tr',
                                               'cbindwhs01_tr', 'cbindwhs02_tr', 'cbsovbldg_tr', 'cbsovrdio_tr', 'cbnaptcom_tr', 'cbnapart01_tr', 'cbnbank_tr', 'cbnretal01_tr', 'cbnmegamal_tr', 'cbnhongk02_tr', 'cbnoffice1_tr', 'cbhigh01_tr', 'cbeurocnd_tr')}
TOP, STEP = 1.68, 2.34                                                   # how high the field and the ways lie; the kerb is 1.8, all as the game has it
WIDE = 1.75                                                              # of the kerb
STONE = {'pale': rgb(176, 176, 172), 'grey': rgb(136, 136, 134), 'sand': rgb(176, 152, 102), 'light': rgb(196, 196, 191)}
GRASS = {'dark': (rgb(88, 99, 51), rgb(150, 151, 100), rgb(112, 94, 66)), 'light': (rgb(108, 128, 60), rgb(188, 190, 138), rgb(128, 108, 74)), 'dry': (rgb(122, 112, 80), rgb(184, 171, 130), rgb(122, 103, 76))}          # blades; their pale tips; the earth below
JOINT = rgb(164, 142, 98)


MUCH = .5                                                                # no more red than this: there the drawing closes snow, and what lies beside it on the sheet runs over into a lawn with all that is above


def page(b, sky, grey, whole=kit.page):
    """As the toolbox's, and what no piece covers is as rough as grass: from black beside green the colour of a WebP, which has half as many points, runs into the edge of each piece as red, and along the seams of a lawn lay thin lines of snow"""
    colour, facts, glow = whole(b, sky, grey); facts[..., 1] = np.where(facts[..., 1] < .5, .85, facts[..., 1]); facts[..., 0] = np.minimum(facts[..., 0], MUCH); return colour, facts, glow
def spread(sheets, far=.6):
    """Flat pieces with four corners, and round each a frame of triangles that have a width on the picture and none in the world: there the colour of the edge goes on. Smaller pictures and WebP mix what lies within some points of each other, and along the seams of a lawn one saw the white stone that lay beside it on the sheet"""
    out = []
    for sh in sheets:
        at, no, flat = (np.asarray(q, float) for q in (sh.at, sh.normal, sh.flat)); mid, n = flat.mean(0), len(at); new = copy.copy(sh); new.at, new.normal, new.flat = np.r_[at, at], np.r_[no, no], np.r_[flat, flat + far * np.sign(flat - mid)]; new.tri = np.r_[sh.tri, [t for i in range(n) for j in ((i + 1) % n,) for t in ((i, n + i, n + j), (i, n + j, j))]]; out.append(new)
    return out
def meshes(b, whole=tank.meshes):
    """As the toolbox's, without these frames"""
    sheets = {id(sh): (sh, sh.tri) for p in b.pieces for sh in p.sheets}.values()
    for sh, tri in sheets: q = sh.at[tri]; sh.tri = tri[np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-5]
    try: return whole(b)
    finally:
        for sh, tri in sheets: sh.tri = tri
kit.page, tank.meshes = page, meshes


# ---------------------------------------------------------------- noise in the space of a piece
def own(c, v=0): return np.c_[c.a, c.b, 0 * c.a + 7.3 * v]
def seam(c, size): return np.minimum(np.minimum(c.a, size - c.a), np.minimum(c.b, size - c.b))          # how far the nearest edge of its cell is
def calm(c, size, scale, v, n=3):
    """Soft fields, 0 to 1, that go over into those of the next cell, whichever that is and however it is turned"""
    a, b = np.abs(c.a - size / 2), np.abs(c.b - size / 2); w = step(.1, 2.8, seam(c, size)); return w * cloud(own(c, v), scale, 3 + v, n) + (1 - w) * cloud(np.c_[np.minimum(a, b), np.maximum(a, b), 0 * a], scale, 5, n)
def blades(c, v=0, long=1.5, thin=5.2):
    """Strokes of grass that lie this way and that: 0 to 1"""
    P = own(c, v); q = noise2(P, .62, 31); ways_ = [noise2(np.c_[(P[:, 0] * np.cos(w) + P[:, 1] * np.sin(w)) * long, (P[:, 1] * np.cos(w) - P[:, 0] * np.sin(w)) * thin, P[:, 2]], 1., 40 + i) for i, w in enumerate((.3, 1.25, 2.2))]; return np.where(q < .42, ways_[0], np.where(q < .58, ways_[1], ways_[2]))
SLANT = turned(('z', 33), ('x', 20))
def noise2(P, scale, seed): return men.noise(P @ SLANT, scale, seed)          # aslant, or one sees the squares of which it is made
def hit(c, colour, k): c.col = mix(c.col, colour, np.clip(k, 0, 1))


# ---------------------------------------------------------------- what the fields are made of
def told(c, much):
    """How much snow and sand stays there, 0 to MUCH, in the place of the toolbox's rule. The drawing closes snow from .5 on and lays none below .12; .2 is a breath of frost"""
    c.lies[:] = np.minimum(much, MUCH) - np.where(much < .3, 1, .75)
def fine(c, v):
    """How high the grass stands, 0 to 1, a half in the mean: short blades this way and that, as fine as the sheet can show"""
    P = own(c, v); return np.clip(.5 + .62 * (blades(c, v, 2.5, 5.6) - .5) + .75 * (noise2(P, 4.4, 9) - .5) + .5 * (noise2(P, 2.3, 29) - .5) + .3 * (noise2(P, 1.1, 19) - .5), 0, 1)
PLACES = ((7.6, 6.2, 5.0, 3.4, .5), (5.6, 8.2, 4.4, 3.6, 2.2), (8.2, 7.6, 4.8, 3.2, 1.2))
def patch(c, v):
    """A large soft place within a cell, 0 to 1, that has ended before the cell does, so that none ends at a seam"""
    x, y, long, wide, w = PLACES[v - 1]; q = np.hypot((c.a - x) * np.cos(w) + (c.b - y) * np.sin(w), ((c.b - y) * np.cos(w) - (c.a - x) * np.sin(w)) * long / wide) / long; return step(1.15, .25, q + 1.3 * (cloud(own(c, v), .28, 41 + v, 3) - .5)) * step(.2, 1.8, seam(c, 14.))
def grass(kind, v, earth=None, snow=None):
    """v: another piece of lawn; 1 has a paler place in it, 2 a browner one, 3 a lusher one. earth: f(c) -> how far the grass is worn away there, 0 to 1. snow: f(c) -> how far it has drifted there in winter"""
    fresh, dried, ground = GRASS[kind]; size, place = 14., v % 4 if v < 4 else 0
    def paint(c):
        high, soft_ = fine(c, v), calm(c, size, .24, v, 2); c.lay(c.all, fresh, .95)
        if place: k = patch(c, v)[:, None]; c.col = c.col * (1 + k * V(*((.24, .18, .26), (.17, -.02, .07), (-.15, -.06, -.12), (.16, .15, .14), (-.05, -.11, -.16), (-.14, -.10, -.12))[place - 1 + 3 * (kind == 'dry')]))
        if kind == 'dry': barren(c, v, size, high, soft_, dried, ground)
        else: c.col = c.col * ((.49 + 1.06 * high) * (1 + .30 * (soft_ - .5)))[:, None]; hit(c, dried, .7 * step(.60, .84, high + .5 * (soft_ - .5)))
        if earth is not None: k = step(.42, .58, earth(c) + .5 * (cloud(own(c, v), .55, 19, 3) - .5) + .3 * (.5 - high)); hit(c, ground * (.78 + .44 * cloud(own(c, v), 1.3, 23, 2))[:, None], .9 * k)
        frost = .15 + .10 * step(.35, .65, calm(c, size, .3, v + 3, 2)); told(c, frost if snow is None else np.maximum(frost, MUCH * np.clip(snow(c) + .36 * (cloud(own(c, v), .5, 31, 3) - .5) + .16 * (high - .5), 0, 1)))
    return paint
def barren(c, v, size, high, soft_, dried, ground):
    """Stony earth, grey-brown, with a little dead grass that lies flat: no blade of it is green"""
    P = own(c, v); grit = .42 * noise2(P, 3.6, 7) + .2 * noise2(P, 5.9, 8) + .2 * high + .3 * noise2(P, 1.3, 5) - .06; c.col = c.col * ((.44 + 1.14 * grit) * (1 + .40 * (soft_ - .5)))[:, None]; straw = step(.50, .62, calm(c, size, .42, v + 2, 2)); flat_ = blades(c, v + 9, 2.6, 6.4)
    hit(c, dried, (.2 + .42 * straw) * step(.55, .74, flat_)); hit(c, ground * V(.52, .50, .46), (.34 + .34 * straw) * step(.43, .30, flat_)); hit(c, rgb(104, 106, 68), .30 * step(.60, .72, calm(c, size, .5, v + 5, 2)) * step(.45, .65, high)); hit(c, rgb(158, 152, 138), .7 * step(.775, .81, noise2(P, 1.9, 13))); hit(c, ground * .42, .6 * step(.20, .17, noise2(P, 1.9, 13)))
CUTS = {4: (0, 0), 5: (0, 1), 6: (0, 9)}                                 # a crack that runs through a slab: from the side at a = 0 to that across, to the next one, or to nowhere. It crosses all sides in their middle, so that it runs on in the next slab
def slab(tone, v, size=9.3):
    """One slab of a yard of rough cast concrete, with a joint at two of its sides, which one hardly sees from above: as it is turned by chance, some lie two and three together. v 0 to 3: as poured; 4 to 6 cracked (CUTS), 7 with a dark stain, 8 mended with a paler patch, 9 broken up"""
    base = STONE[tone] * (1.03, 1.07, 1., 1.05, 1.04, 1.03, 1.05, 1.02, 1.04, .98)[v] * V(.99, .99, 1.01)
    def paint(c):
        P = own(c, v); c.lay(c.all, base, .9); rough = .45 * noise2(P, 1.7, 7) + .35 * noise2(P, 3.3, 8) + .2 * noise2(P, 5.6, 9); c.col = c.col * (1 + .10 * (calm(c, size, .24, v, 3) - .5) + .62 * (rough - .5))[:, None]; hit(c, base * V(.70, .68, .63), .5 * step(.56, .80, calm(c, size, .42, v + 2, 3)))
        hit(c, base * .6, .45 * step(.68, .80, cloud(P, 1.9, 13 + v, 2)))
        if v in CUTS:
            way = cut_through(CUTS[v][1], size); far, along_ = nearest(c, way); thin = .10 * (.4 + 1.2 * cloud(P, .9, 21, 2)) * (1 if v < 6 else step(size * .78, size * .3, along_)); hit(c, base * .34, .85 * step(thin + .08, thin - .03, far)); c.col = c.col * (1 + .08 * band(.2, .55, far, .12))[:, None]
        if v == 7: r = np.hypot(c.a - 4.7, (c.b - 4.3) * 1.5) / 4.3 + 1.5 * (cloud(P, .42, 27, 3) - .5); hit(c, base * V(.60, .58, .54), .5 * step(1., .3, r))
        if v == 8: q = np.maximum(np.abs(c.a - 3.9) / 2.5, np.abs(c.b - 5.6) / 1.7) + .05 * (cloud(P, 1.4, 29, 2) - .5); hit(c, base * 1.09, .6 * step(1.01, .97, q)); hit(c, base * .6, .5 * band(.99, 1.05, q, .03))
        if v == 9: shard(c, 2.3, base, 5)
        d = np.minimum(c.a, c.b) + .2 * (cloud(P, 1.7, 33, 2) - .5); hit(c, base * V(.60, .58, .53), .5 * step(.17, .05, d) * step(.34, .5, cloud(P, .4, 35, 2))); weed = step(.66, .76, cloud(P, .5, 37, 2)) * step(.6, .1, d); hit(c, rgb(92, 96, 64) * (.7 + .6 * cloud(P, 2.4, 39, 2))[:, None], .6 * weed)
        told(c, .34 + .5 * calm(c, size, .3, v + 4, 2))
    return paint
def cut_through(to, size):
    """The way of a crack from the middle of the side at a = 0"""
    m = size / 2; return V((0, m), (1.7, m + 1.1), (3.4, m - .5), (5.2, m + 1.5), (7.4, m + .2), (size, m)) if to != 1 else V((0, m), (1.6, m - 1.), (3.1, m + .6), (3.5, m + 2.2), (m + .5, size - 1.4), (m, size))
def nearest(c, way):
    """How far a place is from that line, and how far along it"""
    q = np.c_[c.a, c.b] + 1.1 * (np.stack([noise2(own(c), 1.3, 41 + i) for i in (0, 1)], 1) - .5) * np.minimum(1, seam(c, way[-1].max()) / 1.2)[:, None]; far, at, done = np.full(len(q), 9.), np.zeros(len(q)), 0.
    for a, e in zip(way, way[1:]): d = e - a; long = np.linalg.norm(d); t = np.clip((q - a) @ d / long ** 2, 0, 1); w = np.linalg.norm(q - a - t[:, None] * d, axis=1); at = np.where(w < far, done + t * long, at); far = np.minimum(far, w); done += long
    return far, at
def shard(c, size, base, seed):
    """Broken into crooked plates, some of them gone"""
    P, keep = own(c), c.x; gap, who = cracked(c, size, seed); hit(c, base * .36, .85 * gap); c.col = c.col * (.88 + .24 * who)[:, None]; hit(c, rgb(104, 97, 84) * (.75 + .5 * cloud(P, 1.2, 3, 2))[:, None], (who > .84) * .8 * step(.9, .6, gap))
def cracked(c, size, seed):
    """Crooked plates in the space of the piece: how near the next crack is, and a chance for each plate"""
    q = np.c_[c.a, c.b] / size + .55 * (np.stack([noise2(own(c), .9 / size, seed + i) for i in (1, 2)], 1) - .5); cell = np.floor(q); near, next_, who = np.full(len(q), 9.), np.full(len(q), 9.), np.zeros(len(q))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): k = cell + (i, j); at = k + .5 + .72 * (np.stack([chance(*k.T, seed=seed + 11), chance(*k.T, seed=seed + 12)], 1) - .5); d = np.linalg.norm(q - at, axis=1); new = d < near; next_ = np.where(new, near, np.minimum(next_, d)); near = np.where(new, d, near); who = np.where(new, chance(*k.T, seed=seed + 13), who)
    return step(.16, .03, (next_ - near) * size / 2), who
TILES = {'blue': (rgb(106, 134, 158), rgb(50, 60, 94), rgb(158, 164, 160), rgb(158, 136, 92), 4.8), 'green': (rgb(114, 138, 124), rgb(46, 64, 68), rgb(162, 168, 146), rgb(158, 136, 92), 4.8), 'red': (rgb(122, 78, 64), rgb(178, 158, 124), rgb(74, 50, 46), rgb(184, 174, 152), 2.4), 'violet': (rgb(76, 70, 102), rgb(100, 118, 154), rgb(54, 46, 70), rgb(96, 108, 128), 2.7)}
def zellij(kind, v, size=9.6):
    """Glazed tiles with a star on each, in joints of sand. v 0 to 2: worn; 3: many are gone and the bed shows"""
    ground, star, dark, joint, one = TILES[kind]
    def paint(c):
        P = own(c, v); i, j = np.floor(c.a / one), np.floor(c.b / one); x, y = c.a % one - one / 2, c.b % one - one / 2; x, y = x * 3.2 / one, y * 3.2 / one; who, old = chance(i, j, seed=50 + v), chance(i, j, seed=60 + v); ax, ay = np.abs(x), np.abs(y)
        s = np.minimum(np.maximum(ax, ay), (ax + ay) / 1.414); c.lay(c.all, ground * (.86 + .30 * who)[:, None], .5); hit(c, dark, .8 * step(2.02, 2.16, ax + ay)); hit(c, star * (.92 + .16 * old)[:, None], .88 * step(.80, .68, s)); hit(c, dark, .8 * step(.34, .24, np.hypot(x, y))); hit(c, dark, .45 * band(.84, 1.02, s, .05))
        fade = step(.62, .9, old); hit(c, (ground + star) / 2, .45 * fade); edge = np.minimum(1.6 - ax, 1.6 - ay); bed = joint * (.86 + .26 * cloud(P, 1.4, 5, 2))[:, None]; hit(c, bed, .95 * step(.27, .15, edge + .1 * (cloud(P, 2., 7, 2) - .5)))
        c.col = c.col * (1 + .16 * (cloud(P, .9, 9, 3) - .5))[:, None]; gone = (who > (.965 if v == 1 else .99 if v != 3 else .58)) | (v == 3) & (cloud(P, .32, 11, 2) > .58)
        # where one is missing: crumbled mortar, lower than its neighbours, so that two of them throw their shade into it, and often a corner of the tile has stayed
        lean = np.where(old > .5, x + y, x - y) + .7 * (cloud(P, 1.5, 15, 2) - .5); gone &= (lean < 1.35) | (old % .1 > .06); crumbs = noise2(P, 2.4, 17); mortar = mix(np.broadcast_to(joint * V(.50, .49, .50), c.P.shape), np.broadcast_to(joint * V(.78, .77, .78), c.P.shape), step(.3, .75, crumbs)); hit(c, mortar, .96 * gone)
        hit(c, dark * .45, .75 * gone * np.maximum(step(.62, .12, 1.6 + x + .3 * (crumbs - .5)), step(.55, .1, 1.6 - y + .3 * (crumbs - .5)))); hit(c, dark * .5, .7 * gone * band(1.1, 1.35, lean, .1))
        c.rough = np.where(gone | (edge < .2), .95, .55); told(c, .12 + .12 * step(.24, .1, edge) * step(.44, .6, cloud(P, .24, 13 + v, 2)) * ~gone)          # no more, or a few joints stand white among the others like scratches
    return paint
def check(kind, v, size=9.6):
    """Nine small glazed tiles together, dark and pale by turns, and between these groups broad joints of sand: a bold check that one sees from where one plays. v as in zellij"""
    pale, dark, glint, joint, one = TILES[kind]; side = 1.31
    def paint(c):
        P = own(c, v); wave = .22 * (np.stack([noise2(P, .55, 61), noise2(P, .55, 62)], 1) - .5); q = np.c_[c.a, c.b] + wave * np.minimum(1, seam(c, size))[:, None]; g = np.floor(q / one); u = q - g * one - one / 2; group, worn_ = chance(*g.T, seed=50 + v), chance(*g.T, seed=60 + v); t = np.clip(np.floor(u / side + 1.5), 0, 2); w = np.abs(u - (t - 1) * side); who, old = (chance(*(g * 3 + t).T, seed=n + v) for n in (70, 80)); is_dark = (t.sum(1) % 2 == 0)
        bed = joint * (.84 + .34 * cloud(P, 1.5, 5, 2))[:, None] * (1 + .16 * (noise2(P, 4.2, 6) - .5))[:, None]; c.lay(c.all, bed, .95); rim_ = side / 2 - w.max(1); tile = step(.02, .10, rim_ + .05 * (cloud(P, 2.3, 7, 2) - .5)); base = np.where(is_dark[:, None], np.where((group > .72)[:, None], dark * V(1.25, .95, .95), dark), pale) * (.86 + .28 * who)[:, None]; base = np.where((~is_dark)[:, None], mix(base, np.broadcast_to(glint, base.shape), .75 * step(.34, .24, np.hypot(*(u - (t - 1) * side).T))), base)
        hit(c, mix(base, np.broadcast_to(joint * .8, base.shape), .24 * step(.6, .95, worn_)), .97 * tile); gone = (old > (.988 if v == 1 else .997 if v != 3 else .66)) | (v == 3) & (cloud(P, .32, 11, 2) > .60) & (rim_ > 0); crumbs = noise2(P, 2.4, 17); hit(c, mix(np.broadcast_to(joint * V(.44, .44, .46), P.shape), np.broadcast_to(joint * V(.74, .74, .76), P.shape), step(.3, .75, crumbs)), .95 * gone * tile); c.col = c.col * (1 + .14 * (cloud(P, .7, 9, 3) - .5))[:, None]
        c.rough = np.where((tile < .5) | gone, .95, .55); told(c, .12 + .14 * (1 - tile) * step(.40, .6, cloud(P, .3, 13 + v, 2)))
    return paint
def brick(v, size=7.):
    """Red slabs before a great door"""
    base = rgb(146, 104, 82)
    def paint(c): P = own(c, v); u, w = c.a / 3.5, c.b / 2.33; i, j = np.floor(u), np.floor(w); c.lay(c.all, base * (.88 + .24 * chance(i, j, seed=v + 3))[:, None], .85); c.col = c.col * (1 + .14 * (cloud(P, 1.1, 5, 3) - .5))[:, None]; d = np.minimum(np.abs(u - np.round(u)) * 3.5, np.abs(w - np.round(w)) * 2.33); hit(c, base * .5, .7 * step(.17, .06, d)); c.lies -= .4 * step(.3, .6, cloud(P, .3, 9, 2))
    return paint
# size of a cell, f(variant) -> paint, how often each variant comes, whether it may be turned by a quarter
CELLS = {**{k: (14., lambda v, k=k: grass(k, v), (4, 3, 2, 2), True) for k in GRASS}, 'grey': (9.3, lambda v: slab('grey', v), (6, 6, 5, 5, 0, 0, 0, .35, .8, 0), True), **{k: (9.6, lambda v, k=k: (check if k in ('blue', 'green') else zellij)(k, v), (5, 2, 4, 0), k != 'red') for k in TILES}, 'brick': (7., brick, (1, 1), False)}
BROKEN = {'grey': 9, 'blue': 3, 'green': 3, 'red': 3}


# ---------------------------------------------------------------- shapes, each round its own 0
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def square(size): return [Sheet(V((0, 0, 0), (size, 0, 0), (size, size, 0), (0, size, 0)) * 1., np.broadcast_to(V(0, 0, 1.), (4, 3)), V((0, 0), (size, 0), (size, size), (0, size)) * 1., np.array([(0, 1, 2), (0, 2, 3)]))]
def raised(long, wide, high=.62, w=.34, front=0.):
    """A slab of a way, from 0 to long and 0 to wide: at its sides it stands `high` above the field, and it lies close to the next one. front: so much deeper goes its far end, where the way leaves the plate over the kerb"""
    flat, at, no, tri = [], [], [], []
    def quad(P, n, q): k = len(at); at.extend(P); no.extend(n if np.ndim(n) == 2 else [n] * 4); flat.extend(q); tri.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
    I, O = [(w, w), (long - w, w), (long - w, wide - w), (w, wide - w)], [(0, 0), (long, 0), (long, wide), (0, wide)]; quad([(*p, 0.) for p in I], (0, 0, 1.), I)
    for k, n in enumerate(((0, -1.), (1., 0), (0, 1.), (-1., 0))):
        deep = high if k in (0, 2) else high + front if front and k == 1 else .13; a, b = I[k], I[(k + 1) % 4]; p, q = O[k], O[(k + 1) % 4]; far = np.hypot(w, deep); lean = unit(V(*n, .75 if deep > .3 else 3.)); quad([(*a, 0.), (*p, -deep), (*q, -deep), (*b, 0.)], [unit(lean + V(0, 0, 1.)), lean, lean, unit(lean + V(0, 0, 1.))], [a, tuple(V(*a) + V(*n) * far), tuple(V(*b) + V(*n) * far), b])
    return [Sheet(np.array(at, float), np.array(no, float), np.array(flat, float), np.array(tri))]
def hem():
    """The edge of a field that lies on another, along X: it falls away at -Y"""
    at = [(0, .02, 0), (14, .02, 0), (14, -.3, -.1), (0, -.3, -.1), (14.3, -.62, -.5), (-.3, -.62, -.5)]; no = [(0, 0, 1), (0, 0, 1), (0, -.5, 1), (0, -.5, 1), (0, -1, 1), (0, -1, 1)]; return [Sheet(np.array(at, float), unit(np.array(no, float)), np.array([(p[0], -p[1] * 1.2) for p in at], float), np.array([(0, 1, 2), (0, 2, 3), (3, 2, 4), (3, 4, 5)]))]
LONG = 16.
STONES = ((0, 5.5, 10.6, 16.), (0, 4.9, 10.9, 16.), (0, 5.7, 11.2, 16.), (0, 5.3, 10.4, 16.))
SHIFTS = (((0, 0, 0), (.06, -.03, .01), (-.02, 0, 0)), ((.04, -.02, 0), (.16, -.16, .07), (-.05, 0, -.02)), ((0, 0, 0), (-.06, -.05, -.02), (.26, -.34, .18)), ((-.03, 0, 0), (.1, -.1, .05), (.02, -.04, 0)))          # of each stone: how far it has moved in, up, and how much one end more than the other
def kerb_run(v):
    """Three stones in a row, along X from 0 to 16, the outer side at -Y"""
    at, no, flat, tri = [], [], [], []
    for i, (x0, x1) in enumerate(zip(STONES[v], STONES[v][1:])):
        y, z, turn = SHIFTS[v][i]; x0, x1 = x0 + .09 * (i > 0), x1 - .09 * (i < 2); k = len(at); rows = ((0, -1.4, (0, -1, .1), -3.2), (.02, 1.44, (0, -1, .35), -.36), (.34, 1.8, (0, 0, 1), 0.34), (WIDE - .2, 1.8, (0, 0, 1), WIDE - .2), (WIDE, 1.5, (0, .8, .6), WIDE + .16))
        for dy, h, n, f in rows:
            for s, x in enumerate((x0, x1)): at.append((x, dy + y + turn * (s - .5), h + z * (h > 0) * (1 + .5 * (s - .5)))); no.append(n); flat.append((x, f))
        tri += [t for r in range(4) for a in (k + 2 * r,) for t in ((a, a + 1, a + 3), (a, a + 3, a + 2))]
    return [Sheet(np.array(at, float), unit(np.array(no, float)), np.array(flat, float), np.array(tri))]
def kerbstone(tone, v):
    base = STONE[tone] * 1.07
    def paint(c):
        P = own(c, v) + np.c_[0 * c.a, 0 * c.a, c.c * .9]; ends = np.array(STONES[v]); i = np.clip(np.searchsorted(ends, c.a) - 1, 0, 2); tone_ = np.array((.95, 1.04, .99, 1.02, .93, 1.0))[(i + 2 * v) % 6]; c.lay(c.all, base * tone_[:, None], .9); c.col = c.col * (1 + .16 * (cloud(P, .7, 3, 3) - .5) + .10 * (cloud(P, 2.6, 5, 2) - .5))[:, None]
        d = np.abs(c.a[:, None] - ends[None]).min(1) + .2 * (cloud(P, 2., 7, 2) - .5); hit(c, base * V(.5, .47, .41), .6 * step(.19, .06, d)); up = c.c > 1.6; hit(c, base * 1.16, .5 * step(.75, .4, c.b - .02) * up); hit(c, base * V(.66, .61, .50), .42 * step(1.1, -.1, c.c + .9 * (cloud(P, .5, 9, 2) - .5)) * ~up); c.col = c.col * (1 - .3 * step(WIDE - .10, WIDE + .04, c.b))[:, None]
        chip = step(.70, .76, cloud(P, 1.1, 11 + v, 2)) * step(.9, .2, np.minimum(np.abs(c.b), d)); hit(c, base * .68, .75 * chip); c.lies[:] = -.45 * step(.35, .6, cloud(P, .4, 13, 2)) * up
    return paint
def strip(long=14., deep=4.4): return [Sheet(V((0, 0, 0), (long, 0, 0), (long, deep, 0), (0, deep, 0)) * 1., np.broadcast_to(V(0, 0, 1.), (4, 3)), V((0, 0), (long, 0), (long, deep), (0, deep)) * 1., np.array([(0, 1, 2), (0, 2, 3)]))]
def drifted(c, where, far):
    """How far snow has drifted from what stands at c.b = 0, 0 to 1: one long tongue that runs out at both ends and into the lawn. where: from, to along the strip, or None: here it lies nowhere"""
    if where is None: return 0 * c.a
    a, e = where; way = np.clip((c.a - a) / (e - a), 0, 1); reach = far * np.sin(np.pi * way ** 1.35) ** .8 * (.75 + .7 * (cloud(np.c_[c.a, 0 * c.a, 0 * c.a + a], .33, 23, 2) - .5)); return step(0, .35, reach) * np.clip(1.15 - c.b / np.maximum(reach, .05), 0, 1)
TONGUES = ((.8, 12.9), None, None)
def trodden(kind, v, long=14., deep=4.4):
    """Lawn along a wall, which is at 0: bare earth where the rain runs down and people walk. In winter snow has drifted here and there"""
    def earth(c): out = np.minimum(np.minimum(c.a, long - c.a) / 2.2, 1); return np.clip(1.12 - c.b / (2.3 + 1.5 * (cloud(np.c_[c.a, 0 * c.a, 0 * c.a + v], .3, 17, 2) - .5)), 0, 1) * step(0, .8, out) * step(0, 1.2, deep - c.b)
    return grass(kind, 20 + v, earth, lambda c: drifted(c, TONGUES[v], 3.4))
DRIFT = 3.6
def unmown(kind, v):
    """Lawn along the inside of the kerb, which is at 0: a little darker there, and in winter under a drift, or none"""
    plain = grass(kind, 30 + v, None, lambda c: drifted(c, TONGUES[v], 3.0))
    def paint(c): plain(c); c.col = c.col * (1 - .26 * step(.9, 0, c.b) * (1 - step(DRIFT - .1, DRIFT, c.b)))[:, None]
    return paint
RISE = 14., 23.7                                                         # of the slope by which cars come up
def grooved(c):
    """It is cast in one piece: dark and smooth at its foot, pale at its head, grooves across it in which tyres hold, and two ways where they have run"""
    P, (long, wide) = own(c), RISE; k = c.a / long; c.lay(c.all, STONE['grey'], .9); c.col = c.col * ((.78 + .68 * step(-.05, 1.02, k)) * (1 + .5 * (.6 * noise2(P, 1.5, 7) + .4 * noise2(P, 3.1, 8) - .5) + .16 * (cloud(P, .22, 3, 3) - .5)))[:, None]; inside = step(.9, 1.1, np.minimum(c.b, wide - c.b)) * step(.5, .7, np.minimum(c.a, long - c.a))
    u = (c.a / 1.3) % 1; groove = inside * step(.20, .12, np.abs(u - .5)); hit(c, STONE['grey'] * .5, .5 * groove); c.col = c.col * (1 + .13 * inside * band(.64, .8, u, .04))[:, None]; worn = sum(step(2.1, .3, np.abs(c.b - m + .9 * (cloud(np.c_[c.a, 0 * c.a, 0 * c.a + m], .2, 5, 2) - .5))) for m in (7.3, 16.4)); hit(c, STONE['grey'] * V(.44, .43, .42), .34 * worn * (.5 + .8 * cloud(P, .7, 9, 2))); hit(c, STONE['grey'] * .4, .6 * step(.3, .1, c.a))
    told(c, .8 - .52 * step(.2, .7, worn))
def crumb(v):
    """A piece of broken stone that lies flat"""
    g = np.random.default_rng(30 + v); w = np.sort(g.uniform(0, 2 * np.pi, 5)) ; w = np.linspace(0, 2 * np.pi, 5, endpoint=False) + g.uniform(-.4, .4, 5); q = np.c_[np.cos(w), np.sin(w) * .7] * g.uniform(.75, 1.1, 5)[:, None]; return solid([np.c_[q, 0 * w - .2], np.c_[q * .86, 0 * w + .5]], .1)


# ---------------------------------------------------------------- a plate
class Plate(Building):
    """state: whole or damaged. plan: its outline, against the clock. burns: (x, y, radius) where it has burnt when it is hit; more: and elsewhere too, but not at kept, x0, x1, y0, y1 of each"""
    def __init__(b, state, plan, kerb='sand', burns=(), seed=1, more=True, kept=()):
        super().__init__(None, state); b.plan, b.tone, b.fires, b.ways, b.dice, b.points = flatly(plan), kerb, [], [], np.random.default_rng(seed), 512; b.look |= dict(dusty=.12, rim=0., side=1., deep=1., bright=.96)          # no shade but what the pieces have painted, or each would look another way under a slab than in the open
        if b.hurt and burns: b.more, b.kept = more, kept; b.burn(burns); b.points = 1024 if np.prod(np.ptp(b.plan, axis=0)) > 2400 else 512
    def burn(b, burns):
        """Where it has burnt, each a little longer than wide, and beside the first one a small one that has run into it. Then some more along the kerb, as many as it has room for, and none on a way: of a large ground one sees only its edge. b.fires: x, y, how far along, how far across, the direction in which it is drawn out"""
        size = np.ptp(b.plan, axis=0); wide = step(50, 150, size.max()); more = min(6, round(np.prod(size) / 1900)) if b.more else 0; ends = np.roll(b.plan, -1, 0); sides = np.linalg.norm(ends - b.plan, axis=1); burns = list(burns)
        for _ in range(40 * more):
            if more < 1: break
            k = b.dice.choice(len(sides), p=sides / sides.sum()); d = (ends[k] - b.plan[k]) / sides[k]; x, y = b.plan[k] + d * b.dice.uniform(.06, .94) * sides[k] + V(-d[1], d[0]) * b.dice.uniform(2, 9); r = b.dice.uniform(3.2, 5.6) * (1 + .4 * wide)
            if all(math.hypot(x - u, y - v) > 2.3 * (r + q) for u, v, q in burns) and not any(x0 - r < x < x1 + r and y0 - r < y < y1 + r for x0, x1, y0, y1 in b.kept): burns.append((x, y, r)); more -= 1
        for i, (x, y, r) in enumerate(burns):
            w = b.dice.uniform(0, 2 * np.pi); r = r * 1.45 * (1 + .3 * wide * b.more); b.fires.append((x, y, r * b.dice.uniform(1.1, 1.3), r * b.dice.uniform(.85, 1.), w))
            if i == 0: b.fires.append((x + np.cos(w) * 1.25 * r, y + np.sin(w) * 1.25 * r, .62 * r, .5 * r, w + 1.))
    def each(b, P):
        """For each place how far it is from the middle of each fire, which reaches to 1.6"""
        P = np.asarray(P)[:, :2]; return np.stack([np.hypot((P - V(x, y)) @ V(np.cos(w), np.sin(w)) / long, (P - V(x, y)) @ V(-np.sin(w), np.cos(w)) / wide) for x, y, long, wide, w in b.fires]) if b.fires else np.full((1, len(P)), 9.)
    def far(b, P): return b.each(P).min(0)
    def lay(b, sheets, paint, places, fine=1., soot=1.):
        """The piece at all these places; where it has burnt each has a picture of its own, which needs fewer points. soot: how much of it holds there, a number or f(c), as burnt has it"""
        new, clean = lambda: [copy.copy(sh) for sh in sheets], []
        for M in places:
            lo, hi = (f(np.concatenate([sh.at for sh in sheets]) @ M[:3, :3].T + M[:3, 3], axis=0) for f in (np.min, np.max)); u, w = np.meshgrid(np.linspace(lo[0], hi[0], 9), np.linspace(lo[1], hi[1], 9)); near = b.far(np.c_[u.ravel(), w.ravel()]).min()
            if near > 1.7: clean.append(M); continue
            b.add(new(), lambda c: (paint(c), b.burnt(c, soot(c) if callable(soot) else soot)), M, fine=.75 * fine)
        if clean: b.add(new(), paint, clean, fine=fine)
    def burnt(b, c, much=1.):
        """Soot: each burn is a star with ragged rays, a thin broken veil through which one sees what it lies on, and a small black heart. much: how much of it holds there, one number or for each point; below .8 it has no heart"""
        heat = np.zeros(len(c.P))
        for i, (x, y, long, wide, w) in enumerate(b.fires):
            u, v = ((c.x - x) * np.cos(w) + (c.y - y) * np.sin(w)) / long, ((c.y - y) * np.cos(w) - (c.x - x) * np.sin(w)) / wide; r = np.hypot(u, v); on = np.nonzero(r < 1.66)[0]
            if not len(on): continue
            d = np.c_[u, v][on] / np.maximum(r[on], 1e-6)[:, None]; rays = 1 + 1.1 * (noise2(np.c_[d * 1.3, 0 * on + 3.1 * i], 1., 51) - .5) + 1.2 * (noise2(np.c_[d * 3.4, 0 * on + 5.3 * i], 1., 53) - .5) * step(.15, .6, r[on]); heat[on] += np.clip(1 - r[on] / np.clip(1.15 * rays, .5, 1.6), 0, 1)
        P = c.P; torn = .75 * (cloud(P, .34, 57, 3) - .5) + .46 * (noise2(P, 1.5, 61) - .5); heat = np.minimum(heat, 1.1) + np.minimum(1, heat / .25) * torn; veil, core = step(.0, .84, heat) * much, step(.72, 1.0, heat) * step(.6, 1., np.asarray(much, float))
        c.col = c.col * (1 - .57 * veil * (.62 + .76 * noise2(P, 2.1, 63)))[:, None]; hit(c, SOOT * (.55 + .9 * cloud(P, .9, 67, 3))[:, None], .82 * core); c.lies -= np.where(heat > 0, .9 * step(.05, .4, heat) * much, 0)
    def field(b, kind, x0, x1, y0, y1, z=TOP, broken=.05):
        size, paint, often, turns = CELLS[kind]; nx, ny = max(1, round((x1 - x0) / size)), max(1, round((y1 - y0) / size)); sx, sy = (x1 - x0) / nx / size, (y1 - y0) / ny / size; where = {}; often = np.array(often, float) / sum(often); cracks = b.cracks(nx, ny) if kind == 'grey' else {}
        for i in range(nx):
            for j in range(ny):
                v, q = cracks.get((i, j)) or (int(b.dice.choice(len(often), p=often)), b.dice.integers(4) * 90 if turns else b.dice.integers(2) * 180); mid = V(x0 + (i + .5) * sx * size, y0 + (j + .5) * sy * size)
                if b.hurt and kind in BROKEN and (b.dice.uniform() < broken or b.far(mid[None])[0] < .7): v = BROKEN[kind]
                where.setdefault(v, []).append(put((*mid, z)) @ np.diag([sx, sy, 1, 1]) @ put((0, 0, 0), turned(('z', q))) @ put((-size / 2, -size / 2, 0)))
        for v, places in sorted(where.items()): b.lay(spread(square(size)) if kind in GRASS else square(size), paint(v), places, 1. if kind in GRASS else 1.1 if kind == 'grey' else 1.2)
    def cracks(b, nx, ny):
        """Cracks that run on over some slabs, here and there round a corner. Out: {(i, j): (which slab, its turn)}"""
        out, ways_ = {}, V((1, 0), (0, 1), (-1, 0), (0, -1)).astype(int)
        for _ in range(max(1, round(nx * ny / 22))):
            at, d, row = b.dice.integers((nx, ny)), int(b.dice.integers(4)), []
            for k in range(int(b.dice.integers(3, 7))):
                if not (0 <= at[0] < nx and 0 <= at[1] < ny) or tuple(at) in out or tuple(at) in [r[0] for r in row]: break
                e = (d + int(b.dice.choice((0, 1, 3), p=(.6, .2, .2)))) % 4; row.append((tuple(at), d, e)); at, d = at + ways_[e], e
            for k, (cell, d, e) in enumerate(row):
                if len(row) > 1: out[cell] = (6, 90 * e + 180) if k == 0 else (6, 90 * d) if k == len(row) - 1 else (4, 90 * d + 180 * int(b.dice.integers(2))) if d == e else (5, 90 * d + 90 * ((e - d) % 4 == 3))
        return out
    def bed(b, kind, x0, x1, y0, y1, z=2.02):
        """A field of another kind that lies on the first, with an edge of its own"""
        b.field(kind, x0, x1, y0, y1, z); q = box(x0, x1, y0, y1); b.lay(hem(), lambda c: (c.lay(c.all, TILES[kind][3] * .9 if kind in TILES else STONE[b.tone], .9), np.multiply(c.col, (.85 + .3 * cloud(own(c), .9, 3, 2))[:, None], out=c.col), told(c, .2)), [along((*a, z), (*e, z)) @ np.diag([math.dist(a, e) / 14, 1, 1, 1]) for a, e in zip(q, q[1:] + q[:1])])
    def ramp(b, x0, x1, y0, y1, high=1.76):
        """One cast slope that comes up from the ground at x0 to the kerb at x1, with a cheek at each side"""
        long, wide = RISE; tilt = np.eye(4); tilt[2, 0] = (high + .25) / (x1 - x0); flat = V((0, 0), (long, 0), (long, wide), (0, wide)) * 1.; b.ways.append((x0, x1, y0, y1)); b.lay([Sheet(np.c_[flat, 0 * flat[:, :1]], np.broadcast_to(V(0, 0, 1.), (4, 3)), flat, np.array([(0, 1, 2), (0, 2, 3)]))], grooved, [put((x0, y0, -.25)) @ tilt @ np.diag([(x1 - x0) / long, (y1 - y0) / wide, 1, 1])], 1.3)
        long = x1 - x0; cheek = [Sheet(V((0, 0, -.25), (long, 0, -1.2), (long, 0, high)) * 1., np.broadcast_to(unit(V(0, -1., .3)), (3, 3)), V((0, 0), (long, -.95), (long, high + .25)) * 1., np.array([(0, 1, 2)]))]; b.lay(cheek, lambda c: (c.lay(c.all, STONE['grey'] * .8, .9), np.multiply(c.col, (.85 + .3 * cloud(own(c), .7, 3, 3))[:, None], out=c.col)), [put((x0, y0, 0)), put((x0, y1, 0)) @ np.diag([1., -1, 1, 1])])
    def side(b, a, e, pieces, cut=0.):
        """Matrices for pieces of the length LONG along the side from a to e, each `cut` shorter at both ends"""
        a, e = V(*a), V(*e); d = unit(e - a); a, e = a + d * cut, e - d * cut; far = np.linalg.norm(e - a); n = max(1, round(far / pieces)); return [along((*(a + d * far * i / n), 0), (*(a + d * far * (i + 1) / n), 0)) @ np.diag([far / n / LONG, 1, 1, 1]) for i in range(n)]
    def kerb(b, long=LONG):
        """The stones round its outline, a square one at each corner that stands out, """
        runs, corners, q, n = {}, [], b.plan, len(b.plan); cross = lambda u, v: u[0] * v[1] - u[1] * v[0]; out = [cross(q[i] - q[i - 1], q[(i + 1) % n] - q[i]) > 0 for i in range(n)]
        for i in range(n):
            a, e = q[i], q[(i + 1) % n]; d = unit(e - a); a_, e_ = a + d * (WIDE if out[i] else 0), e - d * (WIDE if out[(i + 1) % n] else -WIDE)
            for M in b.side(a_, e_, long): runs.setdefault(int(b.dice.choice(4, p=(.34, .2, .12, .34) if not b.hurt else (.2, .26, .3, .24))), []).append(M)
            if out[i]: corners.append(along((*a, 0), (*(a + d), 0)))
        for v, places in sorted(runs.items()): b.lay(kerb_run(v), kerbstone(b.tone, v), places, 1.1)
        b.lay(cornerstone(), cornered(b.tone), corners)
    def edged(b, kind):
        """The lawn along the inside of the kerb"""
        (x0, y0), (x1, y1) = b.plan[0] + WIDE - .1, b.plan[2] - WIDE + .1; q = (x0, y0), (x1, y0), (x1, y1), (x0, y1); where = {}
        for k, (a, e) in enumerate(zip(q, q[1:] + q[:1])):
            a, e = V(*a), V(*e); far = np.linalg.norm(e - a); n = max(1, round(far / 14)); d = (e - a) / n
            for i in range(n): where.setdefault(int(b.dice.uniform() > .3), []).append(along((*(a + d * i), TOP + .03 + .02 * (k % 2)), (*(a + d * (i + 1)), TOP + .03 + .02 * (k % 2))) @ np.diag([far / n / 14, 1, 1, 1]))
        for v, places in sorted(where.items()): b.lay(spread(strip(14., DRIFT)), unmown(kind, v), places, 1.)
    def way(b, x0, x1, y0, y1, to, tone='grey', size=(4.6, 6.), z=STEP, slabs=None):
        """Slabs from a door to the edge. to: the side on which they leave the plate, 'x+', 'x-', 'y+', 'y-' or '' for none: there the last one is a step"""
        b.ways.append((x0, x1, y0, y1))
        turn = {'x+': 0, 'y+': 90, 'x-': 180, 'y-': 270}.get(to[:2], 0 if x1 - x0 > y1 - y0 else 90); b.slabs(((x0 + x1) / 2, (y0 + y1) / 2), x1 - x0 if turn % 180 == 0 else y1 - y0, y1 - y0 if turn % 180 == 0 else x1 - x0, turn, tone, size, z, bool(to), len(to) > 2)
    def slabs(b, mid, long, wide, turn, tone, size=(4.6, 6.), z=STEP, step_=True, both=False):
        paint = crazy if tone == 'stones' else lambda v, s: paver(tone, v, s); size = (8.4, 10.8 if wide > 7 else 6.3) if tone == 'stones' else size; n = max(1, round(long / size[0])); M = put((*mid, z), turned(('z', turn))) @ put((-long / 2, -wide / 2, 0)); where = {}
        for i in range(n):
            last = step_ and (i == n - 1 or both and i == 0); v = int(b.dice.integers(4)); flip = np.diag([1., 1, 1, 1]) if not (both and i == 0) else put((size[0], size[1], 0), turned(('z', 180))); where.setdefault((v, last), []).append(M @ np.diag([long / n / size[0], wide / size[1], 1, 1]) @ put((i * size[0], 0, 0)) @ flip)
        for (v, last), places in sorted(where.items()): b.lay(raised(*size, high=.62 if tone != 'stones' else .5, w=.3, front=1.7 if last else 0.), paint(v, size), places, 1.1, soot=.62)
    def worn(b, kind, *walls):
        """Bare earth along walls, each (from, to) with the house to its left"""
        where = {}
        for a, e in walls:
            a, e = V(*e), V(*a); far = np.linalg.norm(e - a); n = max(1, round(far / 14)); d = (e - a) / n; (x0, y0), (x1, y1), (x, y) = b.plan[0] + WIDE, b.plan[2] - WIDE, (a + e) / 2; room = (y1 - y if d[0] > 0 else y - y0) if abs(d[0]) > abs(d[1]) else (x - x0 if d[1] > 0 else x1 - x)
            if room < 2: continue                                       # the kerb stands too near
            for i in range(n): where.setdefault(int(b.dice.choice(3, p=(.25, .4, .35))), []).append(along((*(a + d * i), TOP + .07), (*(a + d * (i + 1)), TOP + .07)) @ np.diag([far / n / 14, min(1, room / 4.2), 1, 1]) @ put((0, -.5, 0)))
        for v, places in sorted(where.items()): b.lay(spread(strip()), trodden(kind, v), places, 1.)
    def scraps(b, n=6):
        """Broken stone round where it has burnt, when it is hit"""
        if not b.hurt: return
        where, lo, hi = {}, b.plan.min(0) + 2, b.plan.max(0) - 2
        for i in range(n): x, y, long, *_ = b.fires[i % len(b.fires)]; w, k = b.dice.uniform(0, 6.3), b.dice.uniform(.2, .9) * long; p = np.clip((x + np.cos(w) * k, y + np.sin(w) * k), lo, hi); s = b.dice.uniform(.4, 1.25); where.setdefault(i % 2, []).append(put((*p, TOP + .05), turned(('z', b.dice.uniform(0, 360)))) @ np.diag([s, s, min(s, .8) / 2, 1]))
        for v, places in where.items(): b.add(crumb(v), lambda c: (c.lay(c.all, STONE[b.tone] * .30, .9), np.subtract(c.lies, 1, out=c.lies), np.multiply(c.col, (.8 + .4 * cloud(c.L, 1.4, 3, 2))[:, None], out=c.col)), places)
def cornerstone():
    """The square stone at a corner, which is at 0: its sides look to -X and -Y"""
    w, b_ = WIDE, .32; at = [(0, 0, -1.4), (w, 0, -1.4), (w, 0, 1.46), (b_, 0, 1.46), (0, w, -1.4), (0, 0, -1.4), (0, b_, 1.46), (0, w, 1.46), (b_, b_, 1.83), (w, b_, 1.83), (w, w, 1.83), (b_, w, 1.83)]; no = [(0, -1, .2)] * 4 + [(-1, 0, .2)] * 4 + [(0, 0, 1)] * 4; flat = [(0, -3.3), (w, -3.3), (w, -.1), (b_, -.1), (-3.3, w), (-3.3, 0), (-.1, b_), (-.1, w), (b_, b_), (w, b_), (w, w), (b_, w)]
    return [Sheet(np.array(at, float), unit(np.array(no, float)), np.array(flat, float), np.array([(0, 1, 2), (0, 2, 3), (4, 5, 6), (4, 6, 7), (8, 9, 10), (8, 10, 11), (3, 2, 9), (3, 9, 8), (7, 6, 8), (7, 8, 11), (3, 8, 6)]))]
def cornered(tone):
    base = STONE[tone] * 1.05
    def paint(c): P = own(c) + np.c_[0 * c.a, 0 * c.a, c.c * .9]; up = c.c > 1.6; c.lay(c.all, base, .9); c.col = c.col * (1 + .2 * (cloud(P, .9, 3, 3) - .5))[:, None]; hit(c, base * 1.16, .5 * step(.7, .3, np.minimum(c.a, c.b)) * up); hit(c, base * V(.45, .42, .36), .8 * step(WIDE - .2, WIDE - .06, np.maximum(c.a, c.b))); hit(c, base * V(.66, .61, .50), .6 * step(1.3, -.1, c.c + .9 * (cloud(P, .5, 9, 2) - .5)) * ~up); c.lies[:] = -.3 * up
    return paint
def paver(tone, v, size):
    """A slab of a way, or two of unlike length"""
    base = STONE[tone] * (1., .93, .965, .985)[v]
    def paint(c):
        P = own(c, v); c.lay(c.all, base, .88); cut = (size[1] * (.5, .36, .64, .5)[v]) if size[1] > 5 and v else None; c.col = c.col * (1 + .15 * (cloud(P, .5, 3, 3) - .5) + .1 * (cloud(P, 2.2, 5, 2) - .5))[:, None]; d = np.minimum(np.minimum(c.a, size[0] - c.a), np.minimum(c.b, size[1] - c.b))
        if cut: d = np.minimum(d, np.abs(c.b - cut)); c.col = c.col * np.where(c.b > cut, 1.03, .98)[:, None]
        d = d + .16 * (cloud(P, 1.9, 7, 2) - .5); hit(c, base * 1.12, .4 * band(.2, .5, d, .1)); hit(c, base * V(.5, .46, .38), .78 * step(.2, .06, d)); c.col = c.col * (1 - .45 * step(-.15, -.55, c.c) * (c.c > -.9))[:, None]; hit(c, base * V(.76, .72, .62), .4 * step(.55, .75, cloud(P, .45, 9, 3))); c.lies[:] = -.5 * step(.25, .6, cloud(P, .35, 11, 2))
    return paint
def crazy(v, size):
    """Crooked flags of pale stone in sand"""
    tones = np.array([rgb(182, 166, 132), rgb(168, 150, 116), rgb(190, 178, 150), rgb(150, 150, 142), rgb(174, 152, 112), rgb(160, 148, 128)])
    def paint(c):
        P = own(c, v); gap, who = cracked(c, 2.7, 80 + 7 * v); c.lay(c.all, tones[(who * 997).astype(int) % 6] * .96, .88); c.col = c.col * (1 + .2 * (cloud(P, .9, 3, 3) - .5))[:, None]; wide = step(.0, .55, gap); rim_ = np.minimum(np.minimum(c.a, size[0] - c.a), np.minimum(c.b, size[1] - c.b)) + .2 * (cloud(P, 1.7, 7, 2) - .5)
        hit(c, JOINT * V(.80, .76, .68) * (.8 + .4 * cloud(P, 1.6, 5, 2))[:, None], .92 * np.maximum(wide, step(.2, .05, rim_))); c.col = c.col * (1 - .4 * step(-.15, -.45, c.c) * (c.c > -.9))[:, None]; c.lies[:] = -.45 * step(.3, .6, cloud(P, .3, 11, 2)) * (1 - wide)
    return paint
