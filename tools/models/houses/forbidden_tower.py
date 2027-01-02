# A corner tower of the old imperial city: a foot of grey bricks under white marble, red walls between red columns, two roofs of yellow glazed tiles one above the other, the upper one with a gable at each end and a beast on each end of its ridge.
from houses.landmarks_parts import *

SIZE = 768
FOOT, EAVES, UPPER = 10.8, 27.3, 43.6                                    # where the wall begins and ends, and where the upper one does
KEEP = [f'HOUSECOLOR0{i}' for i in range(1, 5)] + ['MESH02']
FIRES = {'whole': (), 'damaged': [(19, -17, 33, 9), (13, 12, 50, 10), (-12, -8, 54, 9), (-23, 16, 30, 9), (20.5, -4, 15, 6), (-6, -22, 14, 6), (3, 20, 47, 7), (20, 20, 30, 6), (-18, -20, 31, 7), (4, -14, 60, 7), (23, 10, 6, 5), (12, -25, 5, 5), (20.8, 12, 15, 6), (20.8, -16, 17, 6), (10, -22, 15, 6), (-14, -22, 16, 5), (-20.8, 6, 15, 6), (-20.8, -14, 14, 6), (6, 22, 15, 6), (-12, 22, 15, 5)],
         'ruin': [(18, -14, 24, 12), (10, 10, 38, 12), (-11, -8, 40, 12), (-22, 14, 20, 12), (20, 2, 12, 9), (-4, -23, 12, 8), (2, 22, 14, 9), (-20, -18, 20, 8), (23, 18, 4, 8), (-10, -25, 4, 8), (-24, -6, 5, 8), (12, 24, 5, 7)], 'rubble': [(18, -14, 14, 10), (12, 10, 12, 9), (-16, -8, 16, 10), (-4, 22, 14, 8), (-20, 18, 14, 8), (2, -22, 12, 8), (23, 12, 5, 7), (-10, -25, 5, 7)]}
def replaces(house, state): return ['_'.join(filter(None, (house, k))) for k in {'whole': ('', 'g'), 'damaged': ('d', 'gd'), 'ruin': ('e',), 'rubble': ('r',)}[state]]

def foot(c):
    """White marble below and above, grey bricks between"""
    brick = (c.c > 1.95) & (c.c < 8.7) & (np.abs(c.N[:, 2]) < .5); brickwork()(c); k = c.col.copy(), c.rough.copy(); marble()(c); c.col = np.where(brick[:, None], k[0], c.col); top = c.N[:, 2] > .7; k = c.col.copy(); paved()(c); c.col = np.where(top[:, None], c.col, k)
STRIP = (-11.6, 12.1), (-20.5, 19.8), 51.5                                # the upper strip of colour of a tower that soldiers hold: our roof stays under it (`below`)
LEAN = {'damaged': (put((0, 22.5, 27.), turned(('x', 5.))) @ put((0, -22.5, -27.)), put((0, 19.8, 51.5), turned(('x', 5.7))) @ put((0, -19.8, -51.5))), 'ruin': (put((-.5, -.5, 27), turned(('x', 4.5), ('y', -6))) @ put((.5, .5, -37.5)), put((1.5, 1., 37), turned(('x', -6.5), ('y', 7), ('z', 4))) @ put((0, 0, -52.5)))}      # how the lower and the upper roof lie on what is left of the walls
ROOFS = {'whole': (dict(), dict()),
         'damaged': (dict(holes=[(19.5, -16, 4.6), (28, -32, 9)], lost={3: .3}, sag=droop((27, -30, 12, 3.5), (18, -15, 9, 1.6))), dict(holes=[(11, 11, 4.4), (-8, -7, 3.6)], sag=droop((9, 11, 9, 1.6), (-22, 27, 9, 2.)), owls=(1, 0))),
         'ruin': (dict(holes=[(20, -12, 7), (-27, -31, 11), (-20, 12, 6.5), (4, 24, 5)], lost={2: .45}, sag=droop((20, -12, 12, 4), (-20, 12, 11, 3.4), (26, 30, 12, 4))), dict(holes=[(10, 8, 7.5), (-8, -9, 6.5), (21, -28, 9)], lost={3: .5}, sag=droop((0, 1, 11, 7), (10, 8, 9, 3)), owls=(0, 1)))}
TONES = YELLOW * 1.1, RED * .85, BRICK, YELLOW * .7, rgb(170, 150, 122)

def make(state):
    fine_ = state in ('whole', 'damaged'); b = Landmark(marble(), state, [(x, y, z, r * (.72 if state == 'damaged' else .85)) for x, y, z, r in FIRES[state]], {'whole': 0, 'damaged': .24, 'ruin': .36, 'rubble': .24}[state], 768, keep=KEEP if fine_ else (), hidden=[] if fine_ else ['PLANE_RUBBLE_BI', 'RPILE_MN'])
    m, w, o = (-.5, -.3), (-.5, -.25), (0, -.27); wall = rect(20.8, 21.9, w); b.stack(rect(23.7, 24.5, m), [(-4, 0), (1.5, 0), (2., .7), (8.7, .7), (9.3, 0), (FOOT, 0)], foot, fine=.8); b.casts(rect(22.6, 23.4, m), (-2, FOOT - .3))
    bites = {'ruin': [(20, -20, 15, 15.5), (-21, 15, 13, 14.5), (2, 22, 9, 17)], 'rubble': [(20, -12, 24, 13.5), (-21, 6, 13, 14), (0, 21, 11, 15), (-8, -22, 9, 17)]}.get(state, []); free = lambda M: all(math.hypot(M[0, 3] - q[0], M[1, 3] - q[1]) > q[2] * .95 for q in bites); high = (EAVES if state == 'whole' else 23.6) if fine_ else 17.6 if b.ruin else 26.5; tiles_ = bare(glazed(bare={'whole': 0, 'damaged': .12, 'ruin': .16, 'rubble': .2}[state])); b.quality = (82, 72) if state == 'whole' else (68, 50); b.scars, b.grime = {'whole': (None, None), 'damaged': (dict(much=.36), dict(much=.42)), 'ruin': (dict(much=.42), dict(much=.6)), 'rubble': (None, dict(much=.6))}[state]
    b.walls(wall, (FOOT - .1, high), 1.2 if fine_ else 1.8, bites=bites, paint=red_wall(top=23.), inside=torn(), low=FOOT - .1, fine=.8)
    for side, n, door in ((0, 5, (2,)), (1, 5, ()), (2, 5, (2,)), (3, 5, ())): bays(b, wall, side, n, (FOOT, 23.2 if fine_ else high - 1.5), door, kinds='lattice', gap=.4, free=free)
    if b.down:
        b.floor(rect(19.5, 20.6, w), FOOT + .2, torn(rgb(70, 58, 50))); heaped(b, (1, -1, FOOT), (18, 19), 9.5, TONES, 3, 26); heaped(b, (23, -13, 0), (10, 13), 5.5, TONES, 5, 14); heaped(b, (-24, 8, 0), (8, 12), 4.5, TONES, 6, 10); timbers(b, (0, 0, FOOT + 4), (17, 18), 9, z=(0, 6)); strewn(b, rect(25, 26, m), 52, TONES, (0, 15), seed=4)
        lid = Roof((11, 9, 0), (1.5, 8, 9), (0, 2), 1., mid=(0, 0), sag=droop((6, 3, 5, 1.5))); b.on('body', lean=put((-5, 7, 17.5), turned(('y', 24), ('x', -9), ('z', 38)))); roofed(b, lid, tiles_, holes=[(9, -6, 4), (4, 9, 3)], lost=dict.fromkeys(range(4), 1), sides=(0,), ridge=False, cols=13); b.on('body', lean=put((12, -16, 15), turned(('y', -18), ('x', 14), ('z', -60)))); roofed(b, lid, tiles_, holes=[(9, 6, 5), (3, -8, 3)], lost=dict.fromkeys(range(4), 1), sides=(0,), ridge=False, cols=13); b.on('body')
        b.casts(rect(17, 18, w), (FOOT - 1, 16)); return b
    b.casts(rect(20.3, 21.4, w), (FOOT - 1, high + 1 if not b.ruin else 14))
    if b.ruin: b.floor(rect(19.5, 20.6, w), FOOT + 1, torn(rgb(60, 50, 44))); heaped(b, (23, -18, 0), (11, 12), 6, TONES, 5, 16); heaped(b, (-24, 13, 0), (8, 12), 5, TONES, 6, 10); heaped(b, (3, 24, 0), (12, 7), 4, TONES, 7, 8); strewn(b, rect(25, 26, m), 46, TONES, (0, 14), seed=4); timbers(b, (16, -14, FOOT + 2), (9, 9), 5, z=(0, 4))
    else: b.hurt and strewn(b, rect(25, 26, m), 24, TONES, (0, 7), seed=4, size=(1., 2.4))
    first, second = LEAN.get(state, (np.eye(4),) * 2); one, two = ROOFS[state]; b.on('body', lean=first)
    fine_ and b.stack(rect(21.3, 22.4, w), [(22.9, 0), (EAVES + .2, 0)], beams(foot=22.9, high=EAVES - 22.7, bright=1.05), w=.1)
    low = Roof((24.4, 24.5, 27.), (14.5, 20.8, 37.7), (2.9, 7.9), 4.2, bend=1.22, mid=o, sag=one.get('sag')); roofed(b, low, tiles_, wall=(21, 22.1), ridge=False, **{k: v for k, v in one.items() if k != 'sag'})
    b.stack(rect(14.5, 20.8, o), [(36.6, 0), (UPPER, 0)], beams(3, 7.2, 37.4, UPPER - 37.4, 1.05 if state == 'whole' else .34), w=.1) if not b.ruin else b.walls(rect(14.5, 20.8, o), (36.6, 42.5), 1., bites=[(13, 8, 14, 37.5), (-12, -10, 12, 38), (0, 20, 9, 38.5)], paint=beams(3, 7.2, 37.4, UPPER - 37.4, 1.), inside=torn(), fine=.8); b.stack(rect(15.3, 21.5, o), [(36.9, 0), (38.1, 0), (38.5, .5)], bare(lambda c: c.lay(c.all, YELLOW * .9, .6)), w=.2, fine=.7); body(b, low); b.casts(rect(13.9, 20.2, o), (34, UPPER + 1.5 if not b.ruin else 40))
    b.on('body', lean=second); top = Roof((18.8, 21.5, 42.8), (1.1, 16.7, 62.4), (2.1, 6.9), 3.9, gable=(9.7, 18., 51.2), mid=o, sag=two.get('sag'), calm=.6, under=below(*STRIP, 2.3, ends=False) if fine_ else None); b.tears = [(x, y, 43, r) for x, y, r in two.get('holes', ())]; roofed(b, top, tiles_, wall=(14.6, 20.9), thick=1.3 if fine_ else 1.7, **{k: v for k, v in two.items() if k != 'sag'}); body(b, top)
    b.on('body'); return b
KINDS = {'cbnfcitych': make}
