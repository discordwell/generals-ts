# The round hall of the Temple of Heaven: three round roofs of dark blue glazed tiles one above the other, full as bells, each smaller than the one below, painted drums between them, red doors between red columns below, a golden knob on top, and over the door a blue board in a golden frame with nothing written on it.
from houses.heaven_parts import *

SLATE, LIGHT, SIZE = rgb(33, 34, 46), rgb(74, 82, 103), 1024
FIRES = {'whole': (), 'damaged': [(20, -14, 26, 9), (-12, 18, 42, 9), (6, -14, 58, 7), (-22, -14, 24, 9), (8, 24, 23, 8), (24, 4, 9, 6), (-4, -25, 9, 6), (-14, -14, 42, 7), (12, 8, 60, 6)],
         'ruin': [(20, -14, 20, 12), (-12, 18, 30, 12), (6, -10, 42, 10), (-22, -14, 18, 12), (8, 24, 17, 11), (24, 4, 9, 8), (-4, -25, 9, 8), (-10, -12, 32, 9), (10, 10, 40, 9), (-25, 8, 8, 8)], 'rubble': [(16, -12, 6, 10), (-12, 16, 6, 11), (-20, -14, 6, 9), (8, 22, 6, 9)]}
TILES = lambda state: {k: glazed(LIGHT, 2.12, seed=6, deep=.85, bare=v, eaves=SLATE, reach=22., odd=(rgb(60, 62, 92), rgb(48, 60, 82), rgb(80, 86, 104))) for k, v in {'whole': 0, 'damaged': .10, 'ruin': .14, 'rubble': .2}.items()}[state]
def crumpled_(n, deep, r0, r1, seed):
    """For `sag`: folds that run from the top down to the edge, each another way deep: a cap of sheet that one has sat on"""
    g = np.random.default_rng(seed); at = np.sort(np.linspace(0, 1, n, endpoint=False) + g.uniform(-.3, .3, n) / n); much = np.where(np.arange(n) % 2, g.uniform(.55, 1.1, n), g.uniform(-.25, .25, n)) * deep
    def fold(x, y): a = (np.arctan2(y, x) / 2 / np.pi) % 1; r = np.hypot(x, y); return np.interp(a, np.r_[at[-1] - 1, at, at[0] + 1], np.r_[much[-1], much, much[0]]) * np.interp(r, [r1, r1 + .35 * (r0 - r1), r0 * .9, r0], [0, .65, 1.1, .7])
    return fold
both_ = lambda *f: lambda x, y: sum(q(x, y) for q in f)
SAGS = {'whole': (None,) * 3, 'damaged': (both_(droop((26, -16, 11, 3), (-20, 20, 10, 2)), crumpled_(13, 1.5, 34, 22, 3)), both_(droop((-14, 20, 10, 2.6)), crumpled_(11, 1.4, 30, 15, 4)), both_(droop((8, -10, 7, 2.4)), crumpled_(9, 1.1, 20, 3, 5))),
        'ruin': (both_(droop((22, -20, 15, 5), (-24, 14, 14, 4)), crumpled_(13, 4.2, 34, 22, 6)), both_(droop((-14, 18, 13, 5), (16, -14, 11, 3)), crumpled_(11, 5., 30, 15, 7)), both_(droop((8, -4, 9, 3)), crumpled_(9, 4.6, 20, 3, 8)))}
HOLES = {'whole': ((),) * 3, 'damaged': ([(24, -15, 5), (-19, 19, 4.4)], [(-13, 19, 4.6)], [(7, -10, 3.6)]), 'ruin': ([(22, -19, 8), (-24, 13, 7.5), (6, 29, 6)], [(-13, 17, 7.5), (17, -13, 6)], [(8, -5, 5.5), (-9, 8, 4)])}
_TOP = put((2.9, 3.1, 56.2), turned(('x', -2.4), ('y', 2.6))) @ put((0, 0, -57.2)); _WAY = np.eye(4); _WAY[:2, 2], _WAY[:2, 3] = (.27, .29), (-.27 * 45.5, -.29 * 45.5)        # a hit one: its top has slid off, and the drum below leans after it
LEANS = {'damaged': (np.eye(4), np.eye(4), _TOP), 'ruin': (put((0, 0, 11.4), turned(('x', 4), ('y', 5))) @ put((0, 0, -17)), put((1.6, -1.5, 23), turned(('x', -6), ('y', 9))) @ put((0, 0, -35)), put((3.4, -1.6, 36.4), turned(('x', 9), ('y', 16))) @ put((0, 0, -54)))}
ROOFS_ = (((34.1, 18.5), ((33.5, 20.), (31.8, 21.4), (29., 22.6), (25.6, 23.7)), (22., 24.6), 102, 24.6), ((28.7, 36.9), ((28.3, 38.4), (26.6, 40.2), (23.7, 42.), (19.6, 43.7)), (15., 45.2), 86, 25.2), ((20.2, 55.7), ((20., 56.8), (18.8, 58.2), (16., 59.6), (12.9, 60.8), (11., 61.7), (8.9, 63.5), (6.8, 66.), (4.9, 68.9)), (3.1, 71.6), 60, 16.6))      # edge, outline, top; rows of tiles; where the boards below it begin. Full as a bell, with a round shoulder
def band_(c): c.lay(c.all, rgb(46, 56, 68), .6); blotch(c, 1.15, .8, .3, 4)

def make(state):
    fine_ = state in ('whole', 'damaged'); b = Landmark(red_wall(), state, FIRES[state], 0, 1024, hidden=HIDDEN, keep=KEEP if fine_ else ()); b.quality = (80, 70) if state == 'whole' else (74, 60); burn(b, state); tiles_, edge = TILES(state), eave_ends(SLATE, 2.12, rafters=rgb(54, 96, 84) if state == 'whole' else CHARRED)
    b.stack(ngon(26.3, 24), [(-3, 0), (1., 0), (1.3, .6)], marble(MARBLE * .82), fine=.8); ring = ngon(24., 12, 15.); bites = {'ruin': [(20, -14, 13, 7), (-22, 10, 12, 6.5), (4, 24, 9, 8)], 'rubble': [(21, -10, 16, 3.6), (-20, 12, 15, 4), (4, 24, 9, 6), (-8, -23, 10, 7)]}.get(state, []); free = lambda M: all(math.hypot(M[0, 3] - q[0], M[1, 3] - q[1]) > q[2] * .95 for q in bites); high = 18. if fine_ else 11.5 if b.ruin else 16.
    b.walls(ring, (1.2, high), 1.3, bites=bites, paint=red_wall(top=16), inside=torn(ASHEN), low=1.2, fine=.7); top = 12.6 if fine_ else high - 1.5
    for side in range(12): bays(b, ring, side, 1, (1.2, top), kinds='lattice', r=1., free=free)
    if fine_: b.stack(ngon(24.55, 12, 15.), [(12.6, 0), (17.6, 0)], beams(5, 12.4, 12.6, 5.2, 1.35), w=.1)
    if b.down:
        b.grime = b.scars = None; mound(b, ngon(22.8, 24), 3.4, 7.4, TONES, 3, ((-3, 0), (4, 2)), 34, (1.2, 3.4), 1.9, 30, 1.2, 1.1, .97, .05); heaped(b, (25, -9, 0), (8, 10), 4.4, TONES, 5, 10); heaped(b, (-25, 12, 0), (8, 9), 4., TONES, 6, 9); timbers(b, (0, 0, 4), (16, 16), 10, z=(0, 5)); strewn(b, ngon(27, 24), 46, TONES, (0, 11), seed=4)
        for i, (x, y, z, turns, r) in enumerate([(17, -17, 6, (-24, 16, 60), 12), (-26, -6, 5, (22, 22, 200), 10)]): b.on('body', lean=put((x, y, z), turned(('y', turns[0]), ('x', turns[1]), ('z', turns[2])))); coned(b, Cone((r, 0), (3, 6.5), 1.4, .5, sag=droop((6, 3, 5, 1.2))), int(r * 2 * math.pi / 2.12), tiles_, edge, holes=[(-r * .5, 0, r), (0, r * .9, r * .5)])
        b.on('body', lean=put((8, 9, 9.5), turned(('y', 70), ('z', 30)))); knob(b, 0); b.on('body'); b.casts(ngon(21, 12), (0, 5)); return b
    if b.ruin: b.floor(ngon(22.6, 12, 15.), 1.3, torn(ASHEN)); [heaped(b, (q[0] * 1.2, q[1] * 1.2, 0), (9, 9), 4.6, TONES, 5 + i, 10) for i, q in enumerate(bites)]
    b.hurt and strewn(b, ngon(27, 24), 40 if b.ruin else 22, TONES, (0, 9 if b.ruin else 6), seed=4, size=(1., 2.6 if b.ruin else 2.2)); b.casts(ngon(22.8, 12, 15.), (0, 17 if fine_ else 7))
    leans, sags, holes = LEANS.get(state, (np.eye(4),) * 3), SAGS[state], HOLES[state]
    for i, (low, form, up, count, wall) in enumerate(ROOFS_):
        b.on('body', lean=leans[i]); o = Cone(low, up, form=form, sag=sags[i], under=below_ring(13.15, 61.6, 1.7) if i == 2 and fine_ else None); b.tears = [(x, y, low[1] + 1, r) for x, y, r in holes[i]]; snowy = (.8, .8, 1.7)[i]; coned(b, o, count, lambda c, s=snowy, i_=i: (setattr(c, 'snow', s), tiles_(c), np.multiply(c.col, ((.70, .70, .86)[i_] ** (.4 if WINTER[0] else 1) * (1. + .80 * step(.2, 1., c.up)))[:, None], out=c.col)), edge, holes[i], wall=wall, rows=7); round_body(b, o); b.throws(solid([[(x, y, z) for x, y in ngon(r, 12)] for z, r in (((up[1] - 3, up[0] - 2.2), (up[1] + 11.6, up[0] + .2)) if i < 2 else ((up[1] - 2, 1.6), (up[1] + 5, 1.5), (up[1] + 9, 2.6), (up[1] + 12, 1.6)))], 0))          # the drum throws one too, or the shadow falls apart between the roofs
        if i < 2: drum(b, [(up[1] - .8, up[0] + 1.1), (up[1] + .5, up[0] + 1.1), (up[1] + .9, up[0] + .2)], band_, fine=.8); z0, r, z1, flare = ((24.9, 22.1, 36., 25.8), (45.5, 15.1, 54.6, 17.4))[i]; z1 = z1 if fine_ else z1 - (3. if i == 0 else 2.); b.on('body', lean=leans[i] if state != 'damaged' or i == 0 else _WAY); mid = z0 + (z1 - z0) * .55; drum(b, [(z0, r), (mid, r), (mid + .01, r + .35), (z1, flare)], around(signs(3, (3.857, 3.95)[i], z0, z1 - z0, 1.3), (138.84, 94.8)[i]), fine=1.05)
    knob(b, 71.); b.on('body', lean=leans[1] if state != 'damaged' else _WAY); board(b) if fine_ else None; b.on('body'); return b
def knob(b, z):
    """The golden knob on its blue foot"""
    b.round([(0, 3.5), (1., 3.4), (2.6, 2.6), (3.2, 2.9), (3.6, 2.9)], put((0, 0, z), UP), band_, 12, w=.15); b.round([(3.5, 2.), (4.3, 2.2), (5., 1.7), (7.2, 2.3), (9., 2.9), (11., 3.15), (12.4, 2.6), (13.1, 1.5), (13.3, 0)], put((0, 0, z), UP), lambda c: (c.lay(c.all, rgb(238, 178, 64) * 1.1, .35), c.lay(.5 * step(.3, .12, np.minimum(np.abs(c.a - 5), np.abs(c.a - 4.2))), rgb(128, 82, 30)), blotch(c, 1.1, .86, .2, 3)), 14, w=.1, fine=1.2)
def board(b):
    """A plain blue field, its frame gold and red"""
    M = along((17.1, 0, 45.2), (19.0, 0, 54.4)); b.box((0, 9.4), (-4.2, 4.2), (-.5, .5), lambda c: (c.lay(c.all, rgb(212, 132, 62) * 1.1, .6), c.lay((np.abs(c.a) < 3.5) * (np.abs(c.b) < 3.), rgb(44, 44, 138)), c.lay(step(.3, .15, np.abs(np.maximum(np.abs(c.a) - 3.5, np.abs(c.b) - 3.))), GOLD * 1.1), c.lay(.25 * step(.4, .6, cloud(c.L, .3, 3, 2)) * (np.abs(c.a) < 3.3) * (np.abs(c.b) < 2.8), rgb(84, 92, 190)), np.subtract(c.lies, .6, out=c.lies)), at=[M], fine=1.4)
KINDS = {'cbntmhvmn': seasons(make)}
