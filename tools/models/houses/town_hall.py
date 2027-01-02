# The town hall of the German maps (cbchurch01): a long house of grey cut stone with a round end, a small round tower-room on each side, all under dark tiles that run together like a fan; at the other end a slender tower in steps, each with a collar of tiles, a clock, a lantern and a spire.
# Made with the ridge along X and then turned: what is ahead here lies to the left in the game.
from houses.german_parts import *

TURN = put((0, 0, 0), turned(('z', 90))); MID = -38.5                     # the middle of the tower
NAVE = [(-31.5, -24.3), (31.5, -24.3), (42.3, -19.4), (49.1, -7.5), (49.1, 7.5), (42.3, 19.4), (31.5, 24.3), (-31.5, 24.3)]
ROUND = [(33., 27.5), (45., 22.3), (52.4, 8.7), (52.4, -8.7), (45., -22.3), (33., -27.5)]                 # the eave round its end
BAY, BAY_WALL = [(2.2, 27.4), (.3, 34.), (-6.3, 38.6), (-15., 38.6), (-21.6, 33.8), (-23.5, 27.4)], [(-.4, 24.), (-1.9, 32.), (-7.5, 35.8), (-13.8, 35.8), (-19.6, 31.8), (-21., 24.)]          # the same of a side room
GREY, FRAME_, TILE_ = rgb(170, 176, 178), rgb(210, 206, 196), rgb(104, 78, 74)
PLANS = (-49, 49, -25, 25), (-22, 1, -38.6, 38.6)                        # where it stands, roughly: nothing is strewn there
WOUNDS = {
    'whole': {}, 'damaged': dict(walls=[(49.1, 2, 6, 20)], roof={'L': [(20, 46, 6, 4), (-16, 44, 4, 3)], 'R': [(4, 48, 6.4, 4.2)], 'bites': []}, sag=[(-32.3, 1), (-14, 7), (6, 10), (22, 8.5), (33.5, 6), (52, 0)], burnt=[(-14, 18, 45, 11), (12, 4, 47, 12), (-2, 50, 26, 10), (0, -38, 66, 8), (8, -42, 48, 8), (-26, -12, 38, 8), (28, -18, 20, 9), (-6, -46, 12, 6)]),
    'ruin': dict(walls=[(49.1, 2, 7, 12), (14, -24.3, 5, 22)], roof={'L': [(-12, 46, 8, 5), (22, 42, 6, 4)], 'R': [(-8, 44, 7, 5), (24, 46, 7, 4)], 'bites': [(4, 0, 57.3, 9)]}, sag=[(-32.3, 19), (-15, 23), (8, 24), (24, 23), (33.5, 22), (52, 4)], burnt=[(0, 14, 34, 18), (-20, 10, 28, 12), (20, 18, 28, 12), (0, 44, 24, 13), (0, -28, 32, 12), (9, -44, 18, 8), (-12, -44, 14, 8), (28, -12, 28, 11), (12, -20, 34, 11), (-30, -10, 14, 9), (30, 14, 14, 9), (0, 30, 40, 12)])}

def church_window(wide, high): return casement(wide, high, 2, max(3, round(high / 2.6)), bars=(.72, .74, .74), curtain=False)      # its glass in small panes
TALL, GREAT, TOWER_, SQUARE = church_window(5., 13.), church_window(6.6, 15.), church_window(4., 7.6), casement(5.4, 7.4, 2, 3)
DOOR = 13.6, 15.6                                                        # how wide and how high it is: what one knows the town hall by, also in its rubble
def great_door(c, u, v):
    """Two red-brown wings in panels, a pane behind black scrolls of iron in each, and above them a round light of yellow glass"""
    wide, high = DOOR; a = np.abs(u - wide / 2); top = 10.9; c.lay(c.all, rgb(128, 50, 34), .6); c.col = c.col * (.9 + .16 * cloud(c.P * V(1, 1, .2), .9, 4, 2))[:, None]; seam = np.minimum.reduce([a, np.abs(a - .9), np.abs(a - 5.6), np.where(a < 6, np.abs(v - 3.6), 9), np.where(a < 6, np.abs(v - .8), 9)]); c.col = c.col * (1 - .5 * step(.2, .06, seam))[:, None]
    pane_ = step(1.55, 1.7, a) * step(4.85, 4.7, a) * band(4.6, 9.8, v, .12); c.lay(pane_, rgb(122, 134, 130)); w = np.hypot((a - 3.2) * 1.25, v - 7.2); c.lay(pane_ * .9 * np.maximum(step(.34, .16, np.abs(w - 1.45)), step(.7, .5, w)), rgb(34, 32, 34)); light = step(top + .55, top + .7, v); c.lay(band(top - .1, top + .55, v, .08), rgb(96, 40, 30)); c.lay(light, rgb(150, 138, 84)); c.lay(light * step(.26, .12, np.abs((u / 2.27 + .5) % 1 - .5) * 2.27), rgb(70, 44, 34))
    c.glow = c.glow + V(1., .86, .27) * (.7 * light)[:, None]; c.lies -= 1
def lost_(g, share, wide, high, fill): return burnt_out(wide, high, 2, 4, (.44, .42, .38)) if g.uniform() < share else fill
def openings(lost=0.):
    g = np.random.default_rng(12); n = np.linalg.norm; P = flatly(NAVE); arch = lambda s, at, mid=13.4: hole(s, at, 5., mid, 13., lost_(g, lost, 5., 13., TALL), 1., frame=.6, arch=2.5)
    nave = [arch(s, n(P[(s + 1) % 8] - P[s]) / 2) for s in (1, 2, 3, 4, 5)] + [hole(s, at, 5.4, 15., 7.4, lost_(g, lost, 5.4, 7.4, SQUARE), .9, frame=.7) for s, at in ((0, 51.5), (6, 11.5))] + [arch(7, 7.2), arch(7, 41.4)]
    B = flatly(BAY_WALL); bay = [hole(s, n(B[s + 1] - B[s]) / 2, w, 13., h, lost_(g, lost, w, h, f), 1., frame=.6, arch=w / 2) for s, w, h, f in ((2, 5., 15., TALL), (1, 3.6, 7.6, TOWER_), (3, 3.6, 7.6, TOWER_))]
    return nave, bay
def stone(foot=True):
    cut = ashlar(GREY, (4.4, 2.3), 4, .15, .3)
    def paint(c):
        side = np.abs(c.LN[:, 0]) > .8; u = np.where(side, c.b, c.a); cut(c, u, c.c); warm = dice(np.floor(u / 4.4), np.floor(c.c / 2.3), 11); c.col = c.col * (1 + V(.07, .02, -.07) * (warm > .72)[:, None])
        if reveal(c): c.lay(c.all, FRAME_ * .8); return
        foot and (c.lay(step(2.6, 2.4, c.c), rgb(140, 142, 142)), c.lay(band(2.3, 3., c.c, .1), FRAME_ * .9)); streaks(c, 30, .25, rgb(92, 94, 92), 9)
    return paint
def clock(c):
    """A pale dial with twelve marks and two hands"""
    r, a = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); on = c.LN[:, 0] > .8; c.lay(c.all, rgb(74, 66, 56)); c.lay(on * step(2.75, 2.6, r), rgb(228, 222, 204)); k = np.abs((a * 12 / (2 * np.pi) + .5) % 1 - .5) * r * 2 * np.pi / 12; c.lay(on * band(1.85, 2.45, r, .1) * step(.26, .14, k), rgb(56, 50, 44))
    for t, long, wide in ((1.05, 2.1, .17), (2.75, 1.45, .22)): d = V(math.cos(t), math.sin(t)); w = c.b * d[0] + c.c * d[1]; c.lay(on * (w > -.3) * step(long, long - .15, w) * step(wide + .07, wide - .07, np.abs(c.b * d[1] - c.c * d[0])), rgb(44, 40, 36))

STOREYS = (-3, 25.2), (24.6, 44.1), (43.5, 60.9), (60.3, 76.6), (76., 98.2)
def storey(b, k, wall, tile, g, lost=0., full=False, top=None, bites=()):
    """One of the five pieces of the tower, each with its collar of tiles: 0 the door, 1 the clock, 2 and 3 windows between blue shutters, 4 the lantern with its spire. full: one sees into it from below, so there is a dark core. top, bites: where it is broken off."""
    sq = lambda h: box(MID - h, MID + h, -h, h); window = lambda s, h, mid: hole(s, h, 4., mid, 7.6, lost_(g, lost, 4., 7.6, TOWER_), .7, frame=.6, arch=2.); collar = lambda r0, r1, z0, z1, n=4, **q: b.collar(MID, 0, n, (r0, r1), (z0, z1), tile, **q); more = dict(low=99) if top is None else dict(inside=gloom)
    full and b.stack(sq((9, 7.6, 6.5, 5.7, 5.)[k]), [(STOREYS[k][0] + .3, 0), (STOREYS[k][1] - (4.5 if k < 4 else 17), 0)], gloom, w=0, fine=.3)
    if k == 0: b.walls(sq(9.5), (-3, top or 21), 1.2, [hole(3, 9.5, DOOR[0], DOOR[1] / 2, DOOR[1], great_door, 1., frame=1., arch=4.4)] + [window(s, 9.5, 11.) for s in (0, 2)] * (top is None), bites, paint=wall, trim=FRAME_, fine=.9, **more); top or collar(10.8, 8.3, 20.4, 25.2)
    if k == 1: b.walls(sq(8.1), (24.6, top or 40.8), 1., (), bites, paint=wall, fine=.9, **more); [b.round([(0, 3.), (.35, 3.), (.5, 2.7), (.5, 0)], put((MID, 0, 32.6), turned(('z', a))) @ put((8.1, 0, 0)), clock, 16, w=.08, fine=1.7) for a in (90, 180, 270)]; top or collar(8.9, 7.1, 40., 44.1)
    if k in (2, 3): h, z, mid = ((7., 57.4, 50.6), (6.2, 73.4, 67.))[k - 2]; b.walls(sq(h), (STOREYS[k][0], z), 1., [window(s, h, mid) for s in range(4)], paint=wall, trim=FRAME_, fine=.9, **more); b.shutters([b.on_wall(sq(h), s, h, mid) for s in range(4)], 4.6, 7.4, louvred(rgb(70, 92, 140)), (1.9, 1.5)[k - 2], gone=((1, 1), (3, -1)) if lost > .5 else ()); collar(*((7.9, 6.3, 57., 60.9), (7.1, 5.7, 73., 76.6))[k - 2])
    if k == 4:
        t = math.tan(math.pi / 8); octa = lambda r: [(MID + r * x, r * y) for x, y in ((1, -t), (1, t), (t, 1), (-t, 1), (-1, t), (-1, -t), (-t, -1), (t, -1))]; lights = lambda lo, hi, wide, tone: lambda c: (wall(c), c.lay((np.abs(c.LN[:, 2]) < .5) * band(lo, hi, c.c, .12) * step(wide, wide - .17, np.abs(np.where(np.abs(c.LN[:, 0]) > .8, c.b, np.where(np.abs(c.LN[:, 1]) > .8, c.a - MID, 9)))), tone))
        b.stack(octa(6.), [(76., 0), (81.9, 0)], lights(77.9, 80.7, 1., rgb(58, 62, 70)), w=.15, fine=1.); collar(6.5, 2.7, 81.6, 84.4, 8); b.stack(octa(2.8), [(84.2, 0), (91.8, 0)], lights(86.2, 90.2, .7, rgb(52, 54, 60)), w=.12, fine=1.); collar(3.4, 0., 91.6, 98.2, 8)
def lies(at, k, pitch, *turns): z = sum(STOREYS[k]) / 2; return TURN @ put(at, turned(('y', pitch), *turns)) @ put((-MID, 0, -z))          # a piece of the tower fallen towards the house, its front upwards: its middle, how far from upright, and other turns

def tower(b, wall, tile, state, lost=0.):
    """Whole; hit: its upper pieces stand crooked on each other; in the ruin only the door stands, and the rest lies in one line along the house, the spire over its round end"""
    g = np.random.default_rng(3)
    if state == 'ruin':
        b.on('body', lean=TURN @ put((MID, 0, 0), turned(('y', -4))) @ put((-MID, 0, 0))); storey(b, 0, wall, tile, g, lost, top=24, bites=[(MID + 9.5, 9.5, 11, 15), (MID + 9.5, -9.5, 8, 17)]); b.rooms(box(MID - 9.5, MID + 9.5, -9.5, 9.5), 16)
        for k, at, pitch, *turns in ((1, (-22.5, -1, 34), 83, ('z', 5)), (2, (-5.5, 1, 37), 86, ('x', 14), ('z', -6)), (3, (11, -1.5, 37.5), 84, ('x', -10), ('z', 7)), (4, (32, .5, 42.5), 54, ('z', -4))): b.on('body', lean=lies(at, k, pitch, *turns)); storey(b, k, wall, tile, g, lost, True)
    else:
        for k in range(5): z = STOREYS[k][0]; lean = {2: (2.5, -2), 3: (5, 3), 4: (11, -7)}.get(k, (0, 0)) if state != 'whole' else (0, 0); b.on('body', lean=TURN @ put((MID + .35 * lean[0], .3 * lean[1], z - .12 * lean[0]), turned(('y', lean[0]), ('x', lean[1]))) @ put((-MID, 0, -z))); storey(b, k, wall, tile, g, lost, any(lean))
    b.on('body', lean=TURN)

def bowed(tile, wide, high):
    """The same tiles on a field that runs to a point: its rows hang through between the ribs. wide, high: of the field, its eave at 0"""
    def paint(c, u=None, v=None): u, v = c.a if u is None else u, c.b if v is None else v; s = (u - wide / 2) / np.maximum(wide / 2 * (1 - v / high), .5); tile(c, u, v + 1.5 * np.clip(1 - s * s, 0, 1))
    paint.__dict__.update(tile.__dict__); return paint
def nave_roof(b, tile, wounds, x0, eave, top, half, round_, apex):
    """The long roof, its fan over the round end and the ridges between them"""
    at = b.roofing((x0, apex[0]), (-half, half), (eave, top), tile, kick=None, wounds=wounds, r=1., fine=1.1, thick=1.2); bites = wounds.get('bites', ()); near = [q for q in bites if q[0] > 25]
    for p, q in zip(round_, round_[1:]): b.slope([(*q, eave), (*p, eave), apex], bowed(tile, math.dist(p, q), math.dist(apex, (*(V(*p) + V(*q)) / 2, eave))), edges=(0,), bites=near, fine=1.1, thick=1.2, seed=int(abs(p[1])) + 3, ribs=(1, 2))
    [b.ridge(apex, (*p, eave + .1), tile.ridge, .95, near) for p in round_]; [b.ridge((V(*apex) * .72 + .28 * V(*m, eave)) + V(0, 0, .15), (*m, eave + .25), tile.ridge, .6, near) for p, q in zip(round_, round_[1:]) for m in [(V(*p) + V(*q)) / 2]]; return at

@seasons
def make(house, state):
    if state == 'rubble': return fallen()
    w = WOUNDS[state]; hurt, ruin = state != 'whole', state == 'ruin'; tile = tiles_(TILE_, 1.9, 2.7, seed=19, hit={'damaged': .45, 'ruin': .65}.get(state, 0.), cap=rgb(56, 42, 41), relief=1.55); wall = stone(); b = House(house, state, wall, {'damaged': 'DEBRIS01', 'ruin': 'DEBRIS01,TOWER'}.get(state, ''), 'SNDBG03,SNDBG04,SNDBG1', soot=w.get('burnt', ()), points=640, bright=1.1); b.on('body', lean=TURN); b.gap = 5.; lost = {'damaged': .35, 'ruin': .8}.get(state, 0.); nave, bay = openings(lost); bites = w.get('walls', ()); inner = dict(low=99) if not hurt else dict(inside=gloom)
    b.walls(NAVE, (-3, {'whole': 35.2, 'damaged': 33.4}.get(state, 31.8)), 1.2, nave, bites, paint=wall, trim=FRAME_, fine=.8, **inner); hurt and b.rooms(NAVE, .4, 15., less=1.6)
    gable = [(27.3, 32.1), (-27.3, 32.1), (0, 56.8)] if not ruin else [(25, 31.6), (-25, 31.6), (-17, 38.6), (-13, 37), (-8.5, 45), (-4, 43.5), (0, 51.5), (3, 52), (6, 46), (12, 42.6), (15, 39)]; F = np.array([(0, 0, -1), (-1, 0, 0), (0, 1, 0)], float); front = panel(put((-31.6, 0, 0), F), [(-y, z) for y, z in gable])
    if ruin: b.add([front, rim(put((-31.6, 0, 0), F), [(-y, z) for y, z in gable], 1.)], wall, fine=.8); b.add([panel(put((-30.6, 0, 0), F), [(-y, z) for y, z in gable], back=True)], gloom, fine=.3)
    since = b.now(); ruin or b.add([front], wall, fine=.8)          # in the ruin the gable stands by itself, and the roof comes down without it
    at = nave_roof(b, tile, w.get('roof', {}), -32.2, 32.8, 57.3, 27.5, ROUND, (33., 0, 57.3)); hurt and b.sag(since, w['sag'], 32.8, 57.3)
    for s in (1, -1):                                                    # a round room at each side, its roof runs into the large one
        q3 = lambda p, z: (p[0], p[1] * s, z); B = [(x, y * s) for x, y in BAY_WALL][::s]; b.walls(B, (-3, 34.4 if not hurt else 33.2 if not ruin else 31.8), 1., [q if s > 0 else q._replace(side=4 - q.side, at=np.linalg.norm(V(*B[5 - q.side]) - V(*B[4 - q.side])) - q.at) for q in bay], closed=False, paint=wall, trim=FRAME_, fine=.8, **inner)
        top, back = (-10.5, 26.3 * s, 47.6 - 5 * ruin), (-10.5, (11.2 if not ruin else 20.) * s, 47.6 - 5 * ruin)
        fan = [[q3(p, 32.8), q3(q, 32.8), top] for p, q in zip(BAY, BAY[1:])] + [[q3(BAY[0], 32.8), top, back], [top, q3(BAY[-1], 32.8), back]]
        for i, f in enumerate(fan): f = f if s > 0 else [f[1], f[0], f[2]]; b.slope(f, bowed(tile, math.dist(f[0], f[1]), math.dist(f[2], (V(*f[0]) + V(*f[1])) / 2)) if i < 5 else tile, edges=(0,) if i < 5 else (), fine=1.1, thick=1.2, ribs=(1, 2) if i < 5 else (), **(dict(holes=[(-17, 30 * s, 40, 4.5, 3.2)] if i == 3 else ()) if hurt else {}))
        [b.ridge(top, q3(p, 32.9), tile.ridge, .75) for p in BAY]; b.ridge(back, top, tile.ridge, .8)
    tower(b, wall, tile, state, lost)
    if hurt:
        tiles = tiles_(TILE_ * .85, 1.9, 2.7, 7, hit=.4); dirty = lambda c: (wall(c), c.lay(.45 * c.all, rgb(84, 74, 64))); b.strewn((-60, 62), (-44, 44), PLANS, 175 if ruin else 112, seed=5); b.litter((48, 4, 0), (6, 8), 11, dirty, tiles, 2., (1.4, 3.), 2, beams=2); b.litter((MID - 9, 12 if ruin else 8, 0), (5, 6), 9, dirty, tiles, 1.4, (1.4, 2.8), 5, beams=1, slabs=1)
        if ruin: b.litter((14, -26, 0), (8, 5), 9, dirty, tiles, 2., (1.5, 3.2), 11, beams=3); b.litter((MID - 2, -14, 0), (7, 5), 7, dirty, tiles, 2., (1.6, 3.4), 13, beams=1, slabs=1); b.litter((-2, 0, 33), (22, 14), 9, dirty, tiles, 1.5, (1.8, 3.8), 9, 4, 1)
    drop = w.get('sag', [(0, 0)] * 6); b.casts([(x * .98, y * .98) for x, y in NAVE], (-1, 31)); b.casts_body([[(-32, 26.5, 32), (-32, 0, 56.4 - drop[0][1]), (-32, -26.5, 32)], [(4, 26.5, 32), (4, 0, 56.4 - drop[2][1]), (4, -26.5, 32)], [(33, 26.5, 32), (33, 0, 56.4 - drop[4][1]), (33, -26.5, 32)], [(51, 8, 32), (33.4, 0, 56 - drop[4][1]), (51, -8, 32)]])
    for s in (1, -1): b.casts([(x, y * s) for x, y in BAY_WALL][::s], (-1, 31))
    if ruin: b.casts(box(MID - 9.3, MID + 6, -9.3, 9.3), (-1, 19)); [b.casts(box(x0, x1, -h, h), (30, 32 + h)) for x0, x1, h in ((-30, -14, 7.4), (-13, 2, 6.4), (4, 18, 5.6), (22, 33, 5))]; return b
    for h, z0, z1 in ((9.3, -1, 22), (8, 21, 41), (6.9, 40, 57), (6.1, 56, 73)): b.casts(box(MID - h, MID + h, -h, h), (z0, z1))
    x = 2.5 * hurt; b.casts(box(MID - 5.5 + x / 2, MID + 5.5 + x / 2, -5.5, 5.5), (73, 82 - x)); b.casts(box(MID - 2.5 + x, MID + 2.5 + x, -2.5, 2.5), (81 - x, 91 - x)); b.casts_body([[(MID - 3 + x, -3, 90 - x), (MID + 3 + x, -3, 90 - x), (MID + 3 + x, 3, 90 - x), (MID - 3 + x, 3, 90 - x)], [(MID - .1 + 1.6 * x, -.1, 97 - x), (MID + .1 + 1.6 * x, -.1, 97 - x), (MID + .1 + 1.6 * x, .1, 97 - x), (MID - .1 + 1.6 * x, .1, 97 - x)]]); return b

def fallen():
    """The front of the tower stands with its great door, the spire looks out of the heap behind it; of the house low walls, one corner as high as it was, and its roof sunk between them"""
    wall = stone(); b = House('cbchurch01', 'rubble', wall, 'CBGCHRCH01,DEBRIS01,TOWER', soot=[(-10, 26, 10, 14), (8, 4, 16, 15), (-8, -14, 14, 13), (22, 16, 12, 11), (-24, 6, 12, 11), (-22, -24, 14, 9), (8, -46, 16, 6), (0, 44, 8, 11), (26, -16, 16, 10)], points=640); b.on('body', lean=TURN); nave, bay = openings(1.); tile = tiles_(TILE_ * .92, 1.9, 2.7, 7, hit=.7); dirty = lambda c: (wall(c), c.lay(.55 * c.all, rgb(84, 70, 58)))
    b.walls(NAVE, (-3, 6.6), 1.2, (), [(49.1, 0, 14, 2), (31.5, 24.3, 10, 3), (0, 24.3, 10, 2), (18, -24.3, 10, 3), (-31.5, 14, 9, 3)], paint=wall, inside=gloom, fine=.8); b.rooms(NAVE, .4, less=1.6)
    for s in (1, -1): b.walls([(x, y * s) for x, y in BAY_WALL][::s], (-3, 8.), 1., (), [(-13.8 + 6 * s, 35 * s, 9, 2)], closed=False, paint=wall, inside=gloom, fine=.8); b.heap((-11, s * 29, 0), (9.5, 7.5), 6, lambda c: b.broken(c, tile), seed=9 + s, n=12, fine=.8)          # or one sees lawn inside it
    b.walls([(-31.5, -6), (-31.5, -24.3), (-8, -24.3)], (8.6, 25.), 1.6, [hole(1, 11.5, 5., 13.4, 9., burnt_out(5., 9., 2, 4, (.44, .42, .38)), 1., frame=.6, arch=2.5)], [(-31.5, -6, 11, 9), (-8, -24.3, 13, 9)], closed=False, paint=wall, trim=FRAME_, inside=gloom, fine=.8)
    since = b.now(); nave_roof(b, tile, {'L': [(-14, 12, 8, 5), (18, 13, 7, 5)], 'R': [(10, 12.5, 8, 5)], 'bites': [(-6, 0, 18.5, 9), (33, 0, 18.5, 6)]}, -29, 6.6, 18.5, 23., [(33., 23.), (43, 18.6), (47.5, 7.2), (47.5, -7.2), (43, -18.6), (33., -23.)], (33., 0, 18.5)); b.sag(since, [(-29.2, 1), (-12, 6), (6, 8), (22, 3), (33.5, 1.5), (48, 0)], 6.6, 18.5)
    for at, r, h, n in (((-2, -2, 6), (15, 17), 9, 6), ((20, -21, 0), (13, 8), 8, 7), ((MID + 7, 2, 0), (10, 11), 8, 8)): b.heap(at, r, h, lambda c: b.broken(c, tile), seed=n, n=14, fine=.8)
    b.on('body', lean=TURN @ put((MID, 0, 0), turned(('y', -5), ('z', 2))) @ put((-MID, 0, 0))); g = np.random.default_rng(3); storey(b, 0, wall, tile, g, 1., top=19.5, bites=[(MID + 9.5, 9.5, 16, 4), (MID + 9.5, -9.5, 15, 5)])
    b.on('body', lean=TURN @ put((MID + 12, 2.5, 5.5), turned(('y', 9), ('x', 7))) @ put((-MID, 0, -76))); storey(b, 4, wall, tile, g, 1., True); b.on('body', lean=TURN)
    b.round([(0, 3.), (.35, 3.), (.5, 2.7), (.5, 0)], put((MID + 9, -8, 7.6), turned(('y', -58), ('z', 200))), clock, 16, w=.08, fine=1.7); b.litter((-2, -1, 10), (14, 14), 10, dirty, tile, 2, (1.6, 3.8), 12, 6, 2)
    for i, (at, r) in enumerate((((47, 2, 0), (7, 9)), ((MID - 8, 12, 0), (6, 6)), ((2, 27, 0), (11, 6)), ((18, -26, 0), (11, 5)))): b.litter(at, r, 9, dirty, tile, 1.8, (1.5, 3.2), 20 + i, beams=2)
    b.strewn((-60, 62), (-44, 44), PLANS, 175, seed=6); b.casts(box(-31, 46, -22, 22), (-1, 6)); b.casts_body([[(x, 20, 6.5), (x, 0, h), (x, -20, 6.5)] for x, h in ((-28, 16), (-12, 11), (6, 9), (33, 15))]); b.casts(box(MID - 9, MID - 4, -9, 9), (-1, 17)); b.casts(box(MID + 9, MID + 15, -1, 5), (5, 20)); return b
