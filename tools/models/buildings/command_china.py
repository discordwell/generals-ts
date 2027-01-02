# China's command center: a tower with eight sides and two curved brown roofs, one over the other, the upper one in a band of the army's colour, with a railed deck and its aerials on top; before it a small round house with three green awnings and a mast with two banners; a garage under a long roof with a red star on each slope, golden horns and a ridge in the army's colour; a gate with a round sign that swings, a fence of bamboo behind.
# On the block of stone behind on the left the radar rises with its upgrade (command_china_radar.py); the garage's door is command_china_door.py.
from buildings.command_china_look import *

EVENLY = True                                                            # on what is level snow lies as its paint says: evenly.py

kinds = lambda name: {s: [f'{name}{k}{n}' for n in (('', '_s', '_n', '_ns') if not k else ('', 's', 'n', 'ns'))] for s, k in (('whole', ''), ('damaged', '_d'), ('ruin', '_e'))}
REPLACES = kinds('nbconyard')
HIDDEN = ['solid', 'ROOF RAILING01', 'FENCE', 'FAN01']                     # lamps and their beams by night stay the game's
PLOT = [(-58.8, -62.6), (60, -62.6), (60, -2.4), (40.2, 9.2), (40.2, 62.2), (-58.8, 62.2)]
X, Y = -12, -25.4                                                        # the middle of the tower
RX, RY = 35.5, -23.3                                                     # of the round house
GY = 39.4                                                                # the ridge of the garage
GROUND = .9
# Where it has burnt: (x, y, z, radius). Fire and smoke of the game's come out of the same places. What lies on the ground is painted (`burnt_ground`).
BURNT = {'whole': [],
         'damaged': [(-4, -7, 28, 8), (-22, -30, 36, 5), (17, -17, 22, 7), (-22, -54, 20, 8), (-38, -16, 20, 8), (-39, -46, 6, 10), (-14, 31, 20, 8), (-16, 52, 12, 10), (-34, 50, 14, 9), (-36, 61, 5, 9), (-58, 34, 4, 10), (-58, -6, 4, 9), (27, -31, 18, 7), (54, -50, 15, 5)],
         'ruin': [(-5, -8, 22, 12), (-20, -44, 24, 9), (4, -2, 14, 11), (-24, -56, 14, 10), (-38, -16, 20, 8), (-39, -46, 5, 11), (-14, 31, 18, 10), (-16, 52, 9, 12), (-34, 50, 12, 11), (28, -33, 17, 8), (46, -20, 14, 7), (-36, 61, 4, 12), (-58, 36, 4, 12), (-58, -2, 4, 11), (-58, -42, 4, 10), (54, -50, 14, 5)]}
# What gives way, and by how much: the tower's upper roof at its middle and at its eight corners (from 22.5 degrees on, each 45 further); its lower roof, which bends down outside the railing; the garage along lines across it, for each (x, right eaves, ridge, left eaves).
def corners(x, y, r, mid, *down): return folded([(x, y, mid)] + [(x + r * math.cos(t), y + r * math.sin(t), q) for t, q in zip(np.radians(22.5 + 45 * np.arange(8)), down)], [(0, i + 1, (i + 1) % 8 + 1) for i in range(8)])
def hall(*q): return creased([x for x, *_ in q], (GY - 18, GY, GY + 18), [down for _, *down in q])
TOP = {'damaged': corners(X, Y, 24.4, 0, 0, 6, 0, 0, 0, 0, 0, 0), 'ruin': corners(X, Y, 24.4, 9.5, 0, 10, 0, 3.4, 0, 8, 0, 0)}
RIM_ = corners(X, Y, 34.4, 0, 0, 8, 0, 0, 1.5, 7, 0, 0)
LOWER = {'ruin': lambda x, y: sagging(RIM_)(x, y) * np.clip((np.hypot(x - X, y - Y) - 23.5) / 10, 0, 1)}
HALL = {'damaged': hall((-44, 3.2, 4.6, 5.5), (-18, 4.2, 8.6, 10), (-12.5, 1.4, 6, 7.2), (2, 0, 0, 0)), 'ruin': hall((-44, 4.5, 6.5, 8.5), (-18, 6.5, 12, 13), (-12.5, 2.4, 7.6, 9), (2, 0, 0, 0))}
# Holes in the roofs of the tower: (degrees, how far from its middle, radius), in the upper and in the lower one
HIGH = {'whole': [], 'damaged': [(67, 17, 4.6), (284, 18, 4.4)], 'ruin': [(67, 21.5, 6.6), (246, 17.5, 4.6)]}
LOW = {'whole': [], 'damaged': [(21, 29.5, 5.6), (226, 30, 4)], 'ruin': [(67, 27.5, 10.6), (88, 31, 5), (44, 29, 7.5), (246, 29.6, 6.4), (226, 30, 4)]}          # the game's smoke and fire come out of the first of each
# and where its walls are broken down: (x, y, radius, height)
STOREY = {'whole': [], 'damaged': [], 'ruin': [(X + 7.7, Y + 18.7, 11, 23)]}
WALL = {'whole': [], 'damaged': [], 'ruin': [(X + 13, Y + 26, 11.5, 4.5)]}
GARAGE = {'whole': [], 'damaged': [(-16, GY + 13.3, 6, 9)], 'ruin': [(-17, GY + 13.3, 10, 5), (-38.4, GY + 13.3, 9, 8)]}
BAND = {'whole': 1., 'damaged': 2.1, 'ruin': 3.2}                         # how wide the army's colour lies on the upper eaves: on the broken ones so much of it is gone or black
FENCE = {'whole': [], 'damaged': [(-58.6, 34, 9, 2.4), (-58.6, -6, 7, 3.5), (-58.6, -48, 6, 5), (-41, 61.8, 8, 3), (-24, -62.3, 6, 4)], 'ruin': [(-58.6, 36, 14, 2.2), (-58.6, -2, 11, 2.2), (-58.6, -42, 11, 2.4), (-36, 61.8, 13, 2.2), (-24, -62.3, 8, 2.2)]}

char = lacquer(rgb(74, 50, 40))
rubbish = lambda c: (heavy(rgb(150, 136, 110), None)(c), kit.ash(c, .55 + .5 * cloud(c.P, .3, 12, 2), 9))
broken_wall = heavy(rgb(196, 182, 150), None)
brown_piece = tiled(rgb(132, 86, 56), 1.8)
def hollow(c):
    """What one sees through a hole: dark boards under cinders. One even black would be a thing of its own, a parasol or a stain."""
    planks(rgb(66, 50, 38), 2.1)(c); kit.ash(c, .35 + .9 * cloud(c.P, .22, 21, 2), 13, .9); c.col = c.col * .62; c.lies -= 1; c.bare = c.all * 1.
def smoky(c):
    """Behind the smoke of the game's fire: as grey as that is, in soft veils that go up, or it stands before a black room like a boulder. Twice as bright as it is to be, for the shade in there takes half."""
    c.lay(c.all, rgb(142, 134, 126) * .84); veil = cloud(c.P * V(1, 1, .4), .2, 17, 3); c.col = c.col * (.42 + .8 * step(.3, .7, veil))[:, None]; c.lay(.5 * step(.56, .7, cloud(c.P, .7, 18, 2)), SOOT); c.red = c.all * 0; c.bare = c.all * 1.
HURT = [0, ()]                                                           # whether the house that is being made has burnt (1, and in ruins 2), and where
def melted(c):
    """Where it has burnt no snow lies, or one would not see it in winter. On a roof only the place of each fire is bare: a house that loses all its snow with the first shot stands in another country."""
    for x, y, z, r in HURT[1]:
        far = np.linalg.norm(c.P - V(x, y, z), axis=1) / r + .5 * (cloud(c.P, .2, 40, 2) - .5); c.lies -= .9 * step(1.15, .6, far)
        if getattr(c, 'red', None) is not None: c.red = c.red * (1 - .95 * step(.85, .45, far))
lateral = lambda c, x, y: (c.y - y) * c.N[:, 0] - (c.x - x) * c.N[:, 1]  # along a wall, 0 in the middle of a side of what stands about x, y
def upper(top, much=1., holes=(), low=11.):
    """The pale wall above the stones, `much` as bright; where it has burnt soot goes up it from its foot and out of its windows, `holes`."""
    wall = cream(top, much * (1 if not HURT[0] else .84))
    def paint(c): wall(c); HURT[0] and kit.scorch(c, low, holes, 1., 5, top + 1.5)
    return paint
def out_of(x, y, r, windows, z=14.): return [(*(V(x, y, 0) + side_of(i)[0] * r + side_of(i)[1] * q)[:2], z, 1.3) for i, q in windows]
clean_stones = squared()
def stones(c): clean_stones(c); HURT[0] and kit.scorch(c, 4.6, (), .75, 9)
coping = heavy(rgb(206, 194, 162) * 1.1, None)
frame = steel(rgb(150, 150, 148), .15)
sash = lacquer(rgb(84, 48, 40))                                           # the wood round the windows
wood_ = old_wood(); tiles_ = old_tiles()
def on_slope(c): far = getattr(c, 'high', None); small = np.hypot(c.x - RX, c.y - RY).mean() < 17; return heaped(c, c.all if far is None else c.s, c.all * 99 if far is None else far - c.s, 1., 3, (.16 if small or c.y.mean() > 20 else .06) - .24 * bool(HURT[0]), 8. if small else 4.5)
def EAVES(c): """The boards along an edge, white and bare at the same places as the tiles beside them."""; wood_(c); c.red = on_slope(c) * .9; melted(c)
def hip(c): c.lay(c.all, HIP, .5); c.red = patches(.9, 3, -.3 * bool(HURT[0]))(c); melted(c)
def brown(c):
    """Tiles; on a burnt roof they are darker, and some rows nearly black."""
    tiles_(c); c.red = on_slope(c) * (.86 + .14 * ridges(c.t, 1.8)); melted(c)
    if HURT[0]: c.col = c.col * (1. - .3 * step(.5, .68, cloud(c.P, .17, 23, 3)))[:, None]
def charred(paint, *fires, spare=None):
    """The same where a fire has come through a roof: black cinders with a hard ragged edge, out of which rows of boards still look. fires: (x, y, along x, along y), or f(c) -> how far each point is from it, 1 at its edge. spare: f(c) -> where less of it lies, 0 to 1, so that one still knows what burnt there."""
    def skin(c):
        paint(c)
        if fires: k = kit.ash(c, np.min([f(c) if callable(f) else np.hypot((c.x - f[0]) / f[2], (c.y - f[1]) / f[3]) for f in fires], 0), 7, showing(c) * (1 - (spare(c) if spare else 0)), (rgb(198, 190, 172), rgb(128, 126, 122), rgb(70, 66, 62), rgb(150, 120, 92))); c.team = c.team * (1 - .8 * k); c.red = None if getattr(c, 'red', None) is None else c.red * (1 - .55 * k)
    return skin
def banded(c):
    """The army's colour, as bright as the game's. Less soot lies on it, or nobody would know whose ruin it is."""
    army(c); c.col = c.col * 1.22; c.bare = np.maximum(c.bare, .5 * bool(HURT[0]))
LIGHT = rgb(236, 214, 46)                                                # the lamps in here are yellow; near to green on a dark wall, as the game's
def pane_(side, at, wide, low, high, n=(2, 2), lit=True, black=False, frame=.45):
    """A small window behind dark bars. black: it has burnt out."""
    return barred(side, at, wide, low, high, n, lit, black, LIGHT, frame)

# ---------------------------------------------------------------- the tower
def tower(b):
    k, ruin = b.state, b.state == 'ruin'; fold = TOP.get(k); low, high = Brim(X, Y, (31.5, 20.1), (23.7, 22.2), 1.25, 1., LOWER.get(k)), Brim(X, Y, (22.1, 32.1), (10.3, 35.2), 1.3, 1., sagging(fold) if fold else None)
    above, below = [[(*o.spot(a, q), r) for a, q, r in w[k]] for o, w in ((high, HIGH), (low, LOW))]; near = lambda w, r=1.15: [i for i in range(8) if any(abs((a - 45 * i + 180) % 360 - 180) < 22.5 + math.degrees(q / t) * r for a, t, q in w[k])]; whole = lambda x, y, bites: all(math.hypot(x - q[0], y - q[1]) > q[2] * .95 for q in bites)
    b.walls(eight(X, Y, 29.3), (-2, 9.4), 1.4, lean=.8, paint=stones, bites=[(x, y, r * .85, 3) for x, y, r, h in WALL[k]]); beam_round(b, eight(X, Y, 28.7), (9, 10), 1.6, coping, WALL[k])
    if not ruin: portal(b, X, Y + 29.6, 90, 8, 15)
    else: b.on('body', lean=put((X - 3, Y + 29.6, 0), turned(('x', -7), ('y', -5)))); portal(b, 0, 0, 90, 8, 15); b.on('body')
    treads(b, X, Y + 29.6, 90, 7.4)
    # The lower storey and its roof
    # dark: by night the same windows are lit as the game's
    half = 27.5 * TURN; dark = lambda i, n: i in (3, 4, 5) or (i, n) in {'whole': (), 'damaged': ((6, 2), (6, 3), (7, 0), (7, 1)), 'ruin': ((6, 2), (6, 3), (7, 0), (7, 1), (1, 0), (1, 1), (1, 2), (1, 3))}[k]; windows = [(i, n, q) for i in (1, 3, 4, 5, 6, 7) for n, q in enumerate((-8, -4.9, 4.9, 8))]
    plain = upper(19, 1.06, out_of(X, Y, 27.5, [(i, q) for i, n, q in windows if b.hurt and dark(i, n) and n % 2 == 0]))
    def wall(c): plain(c); on = (np.round(np.degrees(np.arctan2(c.N[:, 1], c.N[:, 0])) / 45) % 2 == 1) * (np.abs(c.N[:, 2]) < .5); c.lay(on * step(.08, -.08, star(lateral(c, X, Y), c.z - 13.1, 2.8)) * (1 if not b.hurt else .75), rgb(176, 46, 36)); [c.lay(.9 * step(1.35, 1., np.hypot(c.x - x, c.y - y) / r + .5 * (cloud(c.P, .5, 19, 3) - .5)), SOOT) for x, y, r, _ in WALL[k]]          # black where it has been torn open
    b.walls(eight(X, Y, 27.5), (9.4, 19.4), 1.2, [pane_(i, half + q, 2.2, 11.3, 14.9, (2, 2), lit=not dark(i, n), black=b.hurt and dark(i, n)) for i, n, q in windows], WALL[k], paint=wall, inside=DARK * .7 if not ruin else smoky, trim=sash)
    posts(b, [q for q in eight(X, Y, 27.5) if whole(*q, WALL[k])], (9.8, 19), .7); beam_round(b, eight(X, Y, 28.1), (18.2, 19.4), 1., lacquer(), WALL[k]); since = len(b.pieces); cut = near(LOW); scar = [(X + 31 * math.cos(t), Y + 31 * math.sin(t), r, r) for t, r in ((math.radians(a), r * 1.35) for a, _, r in LOW[k])]; tile = charred(torn(brown, below), *scar)
    tiles_on(b, low, tile, torn=cut); moulding(b, low, 31.5, [(0, -.75), (.1, .3), (-1.5, .55), (-1.6, .1)], charred(torn(EAVES, below), *scar), torn=cut); moulding(b, low, 23.7, [(.9, -.2), (.8, .5), (-.4, .5)], EAVES); hips(b, low, .6, hip); below and pierce(b, since, below)
    # The gallery round the upper storey: a floor of tin, little higher at the wall than at the railing, or it hides half of the wall from above. It lies under the eaves, so only its edge is white in winter
    def tin(c): corrugated(rgb(112, 112, 110), 1.7, rust=.2)(c); c.red = .75 * step(21.6, 23.2, np.hypot(c.x - X, c.y - Y) * .96 + 1.6 * (cloud(c.P, .5, 31, 2) - .5)); melted(c); HURT[0] and kit.ash(c, (c.z - 21) / 1.2 + 1.1 * cloud(c.P, .12, 33, 2), 11, .8)
    notch = len(b.pieces); b.floor(eight(X, Y, 23.9), 21.8, rgb(74, 66, 58)) if not ruin else tiles_on(b, Brim(X, Y, (23.9, 21.8), (17.5, 21.8), 1, 0), men.plain(rgb(74, 66, 58)), rows=4, n=7); railing_on(b, X, Y, 23.5, (22.1, 26.3), 2., (0, 2, 4, 6), {'whole': {}, 'damaged': {1: (1,), 2: (0,)}, 'ruin': {0: (1,), 1: (0, 1), 2: (0, 1), 5: (0, 1), 6: (0,)}}[k], 2); tiles_on(b, Brim(X, Y, (23.3, 22.05), (18.6, 23.), 1, 0), tin, rows=2 if not ruin else 4, n=2 if not ruin else 7); ruin and pierce(b, notch, [(*below[0][:3], 13.5)])          # open from the ground to the sky, or the smoke of the game's fire in there stands like a pane behind the hole
    b.casts(eight(X, Y, 26.6), (-1, 18.4 if not ruin else 14))
    # The upper storey and its roof
    upper_ = b.now(); half = 18.7 * TURN; lit = {'whole': range(8), 'damaged': (4, 5), 'ruin': (0, 5)}[k]; windows = [(i, q) for i in range(8) for q in (-3.6, 3.6)]
    b.walls(eight(X, Y, 18.7), (21.5, 31.8), 1.1, [pane_(i, half + q, 2.3, 25.2, 28.6, (2, 2), i in lit, i not in lit) for i, q in windows], STOREY[k], paint=upper(31, 1.3, holes=out_of(X, Y, 18.7, [w for w in windows if w[0] not in lit], 26.5)), inside=DARK * .8, trim=sash)
    posts(b, [q for q in eight(X, Y, 18.7) if whole(*q, STOREY[k])], (22.6, 31.5), .5); beam_round(b, eight(X, Y, 19.3), (30.8, 31.7), 1., lacquer(), STOREY[k]); b.hurt and b.sink(upper_, fold, 22, 31.8)
    def marked(c): brown(c); on = band(3.2, 4.4, c.s, .08) * step(10.2, 9.9, np.abs(c.t)); studs(c, on, c.t, colour=YELLOW); c.red = c.red * (1 - .6 * on)
    def round_deck(c): q, a = np.hypot(c.x - X, c.y - Y), np.radians(np.degrees(np.arctan2(c.y - Y, c.x - X))); way = np.stack([np.cos(a), np.sin(a), 0 * a], -1); return (q - 9) / (3.5 + 8 * men.noise(way * 2.1 + 4, 1., 8))
    scar = [(X + q * math.cos(t), Y + q * math.sin(t), r, r) for t, q, r in ((math.radians(a), q, r * 1.3) for a, q, r in HIGH[k])] + [round_deck] * b.hurt; less = [(x, y, rx * .72, ry * .72) for x, y, rx, ry in scar[:-1]]
    since, cut = len(b.pieces), near(HIGH); tiles_on(b, high, charred(torn(marked, above), *scar), torn=cut); band_ = len(b.pieces); moulding(b, high, 22.1, [(0, -.55), (.2, .5), (-BAND[k], .7), (-BAND[k] - .1, .1)], charred(torn(banded, above), *less), torn=cut); sanded(b, band_); moulding(b, high, 10.3, [(.8, -.2), (.7, .5), (-.4, .5)], EAVES, torn=cut if ruin else ()); hips(b, high, .55, hip)
    def deck(c): heavy(rgb(158, 148, 124), None)(c); q, a = np.hypot(c.x - X, c.y - Y), np.degrees(np.arctan2(c.y - Y, c.x - X)); joints(c, (22.5, a, 11.25), dark=.2, wide=1.4); joints(c, (5, q, 0), dark=.2, wide=.24); blotch(c, 1.05, .8, .2, 9); c.red = patches(1., 5, .6 - .7 * b.hurt)(c); b.hurt and kit.ash(c, .35 + q / 14, 5, showing(c)); melted(c)
    tiles_on(b, Brim(X, Y, (10.4, 35.2), (.4, 35.2), 1, 0, high.sag), deck, rows=3, n=3); above and pierce(b, since, above); things = b.now()
    railing_on(b, X, Y, 9.9, (35.3, 39.6), gone={'whole': {}, 'damaged': {1: (0,), 6: (0,)}, 'ruin': {0: (0,), 1: (0,), 2: (0,), 6: (0,)}}[k])
    for n, ((x, y), (u, v), top) in enumerate((((-17.4, -24.0), (-16.3, -23.2), 54), ((-13.5, -30.2), (-12.3, -29.6), 49))):
        b.on('body'); b.box((x - 1.8, x + 1.8), (y - 1.8, y + 1.8), (35, 37.3), steel(rgb(196, 194, 184) * (1 if not b.hurt else .72), .2)); turn = {'whole': (0, 0), 'damaged': ((-9, 6), (50, 22))[n], 'ruin': ((70, 48), (-76, 40))[n]}[k]; b.on('body', lean=put((u, v, 37.2), turned(('x', turn[0]), ('y', turn[1])))); b.mast((0, 0, 0), (top - 37.3) * (1 if not b.hurt else .85 if not ruin else .6), .4, steel(rgb(206, 206, 200), .1))
    b.on('body'); b.hurt and b.sink(things, fold, 34.9, 35); rim_ = lambda r, z: [(x, y, z - (high.sag(*np.array([[x], [y]], float))[0] if b.hurt else 0)) for x, y in eight(X, Y, r)]
    if not ruin: b.cast.append(solid([np.c_[eight(X, Y, 18), np.full(8, 17.)], rim_(18, 31.2)], 0)); b.casts(eight(X, Y, 9), (30.5, 34.8))
    else:
        out, in_ = rim_(18.2, 31), rim_(17.2, 31)
        for n in (0, 3, 4, 5, 6, 7): q = out[n], out[(n + 1) % 8], in_[(n + 1) % 8], in_[n]; b.cast.append(solid([[(x, y, 17) for x, y, _ in q], [(x, y, max(z, 18)) for x, y, z in q]], 0))
    if b.hurt:                                                           # below the holes: a dark floor, burnt beams
        tiles_on(b, Brim(X, Y, (18, 31.1), (.4, 31.1), 1, 0, high.sag), hollow, rows=2, n=2); bars(b, [(high.spot(a + e, 11, -.7), high.spot(a + e * .8, 21, -.7)) for a, *_ in HIGH[k][:2] for e in (-13, 0, 13)], .42, char, 4)
        since = len(b.pieces); tiles_on(b, Brim(X, Y, (27, 18.6), (18, 18.6), 1, 0), hollow, rows=2 if not ruin else 4, n=2 if not ruin else 7); ruin and pierce(b, since, [(*below[0][:3], 15.)]); bars(b, [(low.spot(a + e, 23.5, -.8), low.spot(a + e, 30.8, -.8)) for a, *_ in (LOW[k] if not ruin else LOW[k][3:4]) for e in (-9, 0, 9)], .42, char, 4)
    b.box((X + 27, RX - 11), (RY - 3.6, RY + 3.6), (-.5, 14.6), frame)
    if b.hurt: d = V(math.cos(math.radians(67 if ruin else 21)), math.sin(math.radians(67 if ruin else 21))); shards(b, (X + 31 * d[0] + 2 * ruin, Y + 31 * d[1] + 2 * ruin, .9), (5, 4), 9 if not ruin else 11, (1, 2.6), brown_piece, 5, .4)
    if ruin:
        x, y, *_ = WALL[k][0]; b.floor(eight(X, Y, 27), 2.6, smoky); b.heap((x - 1, y - 1, .5), (12, 10), 6.8, rubbish, 4); shards(b, (x + 1, y + 1, 1), (13, 11), 24, (1.6, 4.2), broken_wall, 7, 5.); b.bent([(x - 6, y + 1, 9), (x + 7, y - 4, 9)], 2, 3.4); bars(b, [((x - 9, y + 7, 2), (x + 3, y - 2, 11)), ((x + 7, y - 9, 1.5), (x - 3, y + 3, 12)), ((x - 2, y + 10, 1), (x + 7, y + 6, 3.4)), ((-12, 4.5, 18), (-4, 5.5, 8)), ((10, -9, 18.5), (5.5, 1, 7)), ((-11.5, 3, 2), (-8.5, 4.5, 19)), ((9.5, -9, 3), (7, -4.5, 20))], .5, char, 4)
def set_(b):
    """The generator behind the tower, its cooler with the fan that turns, the radiator before it."""
    t = math.radians(225); M = put((X + 29 * math.cos(t), Y + 29 * math.sin(t), 0), turned(('z', 225))); b.on('body', lean=M)
    def body(c): steel(rgb(110, 114, 116), .3)(c); on = (np.abs(c.N[:, 2]) < .5) * band(2.2, 6, c.z, .1); c.col = c.col * (1 - .5 * on * step(.4, .8, ridges(c.b, 1.3)))[:, None]
    if b.state == 'ruin': b.on('body', lean=M @ put((0, 0, -2.6), turned(('x', 5))))
    b.box((-.5, 5.4), (-7, 7), (-.5, 7.2), body); b.grille((1, 4.4), (-5.8, -1), 7.25, 5, rgb(150, 152, 150), 'x'); b.box((6.6, 8.4), (-4.8, 4.8), (-.5, 5.4), steel(rgb(176, 178, 174), .3)); b.box((1, 5), (1.2, 5.2), (7, 9.2), steel(rgb(150, 138, 116), .3), w=.2); b.on('body')
    x, y, z = -33.05, -51.45, 9.2 if b.state != 'ruin' else 6.5; b.fan((x, y, z), 2.1, 'FAN01', steel(rgb(150, 138, 116), .2), high=1.3)

# ---------------------------------------------------------------- the round house and its banners
def awning(b, turn):
    M = put((RX, RY, 0), turned(('z', turn))); at = lambda *p: (M @ (*p, 1))[:3]
    def cloth_(c): p = (c.P - V(RX, RY, 0)) @ M[:3, :3]; u, v = p[:, 1], p[:, 0] - 19.2; c.lay(c.all, rgb(112, 142, 58), .95); blotch(c, 1.1, .88, .2, 5); q = np.hypot(u, v); d = np.minimum(4.5 - np.abs(u), 4.2 - np.abs(v)); c.red = heaped(c, np.maximum(d, 0), c.all * 99, .8, 9, -.3 - .2 * b.hurt) * step(1.2, 2.4, q); c.lay(band(2.15, 2.75, q, .08) * (.55 + .45 * step(.3, .6, ridges(np.arctan2(v, u), .35))), rgb(44, 58, 28)); c.lay(step(.1, -.1, star(u, v, 1.5)), rgb(44, 58, 28)); c.lay(step(.55, .35, d), rgb(70, 92, 40))
    down = {0: (0, 10), 90: (8, 0)}.get(turn, (0, 0)) if b.state == 'ruin' else (0, 0)                                    # so far its corners have come down, where a pole is broken
    out = [at(23.2 - .12 * d, s * (4.4 - .2 * d), 16.1 - d) for s, d in zip((-1, 1), down)]; b.canopy([at(15, -4.4, 15.6), out[0], out[1], at(15, 4.4, 15.6)], 1.1, cloth_, False, hem=.7); iron = steel(rgb(176, 166, 140), .2); b.rods([(at(20.4, s * 4.1, 0), p + (0, 0, .2)) for s, p, d in zip((-1, 1), out, down) if not d], .26, iron, 5)
    for s, p, d in zip((-1, 1), out, down):
        if d: b.rods([(at(20.4, s * 4.1, 0), at(20.9, s * 4.6, 5.4)), (at(20.9, s * 4.6, 5.4), at(25.6, s * 6.4, 1.6))], .26, iron, 5)
def round_house(b):
    k, ruin = b.state, b.state == 'ruin'; o = Brim(RX, RY, (15.1, 16.5), (1.2, 21), 1.25, .8, (lambda x, y: 1.9 * np.exp(-((x - RX - 9) ** 2 + (y - RY) ** 2) / 60) + 1.6 * np.exp(-((x - RX + 8) ** 2 + (y - RY + 9) ** 2) / 50)) if ruin else None); gaps_ = {'whole': [], 'damaged': [(212, 10.5, 3.4)], 'ruin': [(232, 11, 5.2), (20, 11.5, 4.2)]}[k]; holes = [(*o.spot(a, q), r) for a, q, r in gaps_]; half = 12.2 * TURN; b.walls(eight(RX, RY, 13.6), (-2, 9), 1.4, lean=.6, paint=stones); b.walls(eight(RX, RY, 13.2), (8.6, 9.5), 1.5, paint=coping)
    b.walls(eight(RX, RY, 12.2), (9, 16), 1.1, [pane_(i, half + q, 2.2, 10.7, 14., (2, 2), black=ruin or b.hurt and i not in (1, 7)) for i in (1, 3, 5, 7) for q in (-2.3, 2.3)], paint=upper(15, 1.1, holes=out_of(RX, RY, 12.2, [(3, 0), (5, 0)], 12.4)), inside=DARK, trim=sash); posts(b, eight(RX, RY, 12.2), (9.3, 15.8), .55); b.walls(eight(RX, RY, 12.8), (14.7, 15.9), 1., paint=lacquer())
    for turn in (0, 90, -90): t = math.radians(turn); p = RX + 14.7 * math.cos(t), RY + 14.7 * math.sin(t), turn; portal(b, *p, 7.2, 14.2); treads(b, *p, 6.4, 2.8); awning(b, turn)
    since = len(b.pieces); cut = {'whole': (), 'damaged': (4, 5), 'ruin': (0, 4, 5, 6, 1, 7)}[k]; scar = [(x, y, r * 1.5, r * 1.5) for x, y, _, r in holes]; tiles_on(b, o, charred(torn(brown, holes), *scar), torn=cut, net=(7, 9)); moulding(b, o, 15.1, [(0, -.9), (.1, .3), (-1.3, .5), (-1.4, .1)], charred(torn(EAVES, holes), *scar), torn=cut); hips(b, o, .5, hip)
    if b.hurt: pierce(b, since, holes); b.floor(eight(RX, RY, 12), 15.6, rgb(42, 36, 32)); bars(b, [(o.spot(a + e, 3, -.6), o.spot(a + e * .8, 14.4, -.6)) for a, *_ in gaps_ for e in (-22, 0, 22)], .36, char, 4)
    b.round([(0, 1.9), (.5, 1.9), (.9, 1.1), (1.5, .9), (1.6, 0)], put((RX, RY, 20.8), UP), GILT, 14, w=.1); wood = lacquer(TIMBER); ruin and b.on('body', lean=put((RX, RY - 1.5, 20.4), turned(('x', -21.4), ('y', -10.6))) @ put((-RX, -RY, -20))); b.rod((RX, RY, 21), (RX, RY, 39.6), .5, wood, 8); b.box((RX - .45, RX + .45), (RY - 7.6, RY + 7.6), (35.9, 36.8), wood, w=.15); b.round([(0, .5), (.3, .8), (.9, .6), (1.1, 0)], put((RX, RY, 38.6), UP), GILT, 10, w=.1)
def banners(b):
    def skin(c): c.lay(c.all, rgb(84, 104, 48), .95); blotch(c, 1.12, .88, .25, 6); u, v = c.t, 5.3 - c.s; q = np.hypot(u, v); c.lay(step(2.95, 2.75, q), rgb(30, 30, 26)); c.lay(band(1.95, 2.7, q, .06), YELLOW); c.lay(step(.07, -.07, star(u, v, 1.65)), YELLOW); d = np.minimum(3.15 - np.abs(c.t), 13 - c.s); c.lay(step(.5, .35, d), rgb(52, 62, 32)); c.lies -= step(3.1, 2.7, q)
    rest = {'BANNERB0': ((35.53, -19.26, 35.66), (36.32, -19.26, 31.21), (37.88, -19.26, 27.05), (39.4, -19.26, 22.8)), 'B': ((35.53, -27.36, 35.66), (35.82, -27.36, 31.15), (35.89, -27.36, 26.71), (34.9, -27.36, 22.4))} if b.state != 'ruin' else {'BANNERB0': ((32.56, -15.38, 33.48), (33.34, -15.38, 29.03), (34.9, -15.38, 24.87), (36.4, -15.38, 20.7)), 'B': ((32.56, -22.3, 36.21), (32.05, -22.3, 31.71), (31.35, -22.3, 27.32), (29.6, -22.3, 23.2))}
    for first, q in zip((1, 4), rest.values()): hanging(b, {**{f'BANNERB0{first + i}': q[i] for i in range(3)}, None: q[3]}, 6.3, paint=skin)

# ---------------------------------------------------------------- the garage
def garage(b):
    k, ruin = b.state, b.state == 'ruin'; o, level = (Gable((-40.2, 5.4), GY, (15.9, 20.35), 26.1, 1.25, .8, f) for f in (sagging(HALL[k]) if b.hurt else None, None)); sunk = lambda x, y: float(o.sag(x, y)) if b.hurt else 0.
    gaps_ = {'whole': [], 'damaged': [(1, .585, .1, 2.2), (1, .575, .3, 2.2), (1, .575, .5, 2.), (1, .57, .7, 2.), (1, .22, .6, 3.2), (-1, .56, .5, 2.4)], 'ruin': [(1, .6, .06, 3.2), (1, .585, .28, 3.), (1, .58, .5, 2.8), (1, .575, .74, 2.5), (1, .2, .55, 4.6), (-1, .55, .6, 3.8), (-1, .2, .5, 4.2)]}[k]; holes = [(*o.at(a, u, v), r) for a, u, v, r in gaps_]
    x0, x1, y0, y1 = -38.4, 4.2, GY - 13.3, GY + 13.3; plan = area_(x0, x1, y0, y1); places = (6., 13.6, 29., 36.6); b.floor(area_(x0 + 1, x1, y0 + 1, y1 - 1), 1, snowy(heavy(rgb(66, 56, 42) * (1 if not b.hurt else .5), (8, 8)), lambda c: c.all * 0)); first = b.now()
    plain = upper(19, 1.18, holes=[(x0 + q, y0, 13, 1.9) for q in places[:2]] + [(x1 - q, y1, 13, 1.9) for q in (places if ruin else ())])
    def wall(c): plain(c); on = np.abs(c.N[:, 1]) > .7; c.lay(on * step(.08, -.08, star(c.x + 17.1, c.z - 12.7, 3.5)) * (1 if not b.hurt else .7), rgb(200, 44, 34) * 1.2)
    def indoors(c):
        """By night the lamps in here shine. Burnt out it is black, blackest at its foot."""
        heavy(rgb(120, 108, 88), (8, 5))(c)
        if b.hurt: c.col = c.col * (.16 + .30 * step(3, 18, c.z + 7 * (cloud(c.P, .25, 6, 2) - .5)))[:, None]; c.lies -= 1; c.bare = c.all * 1.
        else: np.add(c.glow, LIGHT * .3, out=c.glow)
    b.walls(plan, (-1, 19.6), 1.2, [opening(1, 13.3, 23.9, .6, 17.9, deep=None)] + [pane_(i, q, 4.1, *((10.3, 14.7) if not (b.hurt and i == 2 and q > 15) else (8.8, 12.8)), (3, 2), black=ruin or b.hurt and i == 0 and q < 15, frame=.3) for i in (0, 2) for q in places], GARAGE[k], paint=wall, inside=indoors, trim=sash if b.hurt else kit.shining(sash, .7, 7, LIGHT))          # the eaves hide some of the windows: their frames shine with them
    for q in (1, -1): b.box((3.1, 5.3), sorted((GY + q * 11.9, GY + q * 13.5)), (0, 19.3), frame)
    b.box((3.1, 5.4), (GY - 13.5, GY + 13.5), (17.9, 19.4), frame)
    b.walls([(x1 + .3, y1 + .8), (x0 - .8, y1 + .8), (x0 - .8, y0 - .8), (x1 + .3, y0 - .8)], (-2, 8.4), 1.6, closed=False, lean=.5, paint=stones, bites=[(x, y, r * .9, 4) for x, y, r, h in GARAGE[k]] if ruin else ())
    ends = [level.at(s, 0, v)[1:] for s, v in [(-1, q) for q in (.2, .45, .7)] + [(1, q) for q in (1, .7, .45, .2)]]; outline = [(-13.3, 19.4), (13.3, 19.4)] + [(y - GY, z - .3) for y, z in ends][::-1]; b.add([panel(on_wall((x1, GY, 0), (1, 0)), outline)], upper(26)); b.add([panel(on_wall((x0, GY, 0), (-1, 0)), [(-u, v) for u, v in outline][::-1])], upper(26))
    beam_round(b, area_(x0 - .6, x1 + .6, y0 - .6, y1 + .6), (18.2, 19.5), 1., lacquer(), GARAGE[k]); b.hurt and b.sink(first, HALL[k], 2, 19.5)          # the stone foot gives way with it, or nothing would be left of the wall and its windows
    fires = {'whole': (), 'damaged': ((-33, GY + 5, 10, 9), (-14, GY + 9, 3, 11), (-32, GY - 8, 10, 8), (-10, GY - 5, 5, 4)), 'ruin': ((-33, GY + 7, 12, 11), (-13.5, GY + 9, 5, 12), (-32, GY - 8, 12, 10), (-12, GY - 7, 7, 6))}[k]
    def star_(c, r=7.9): return star((c.t + 17.4) * -c.side, c.s - 8.7, r)
    def skin(c): brown(c); studs(c, band(1.7, 3., c.s, .08) * (np.abs(c.t + 17.4) > 6), c.t, colour=YELLOW); stars(c, c.all, (c.t + 17.4) * -c.side, c.s - 8.7, 7.1, 1.15, rgb(232, 48, 28) * 1.15, YELLOW); c.red = c.red * step(-.2, 1., star_(c))
    def points(c):
        """By the torn points of its star one knows this house in a burning base: they glow through the cinders, eaten here and there."""
        return step(.3, -.3, star_(c)) * (.2 + .76 * step(.38, .5, cloud(c.P, .34, 27, 3) + .18 * (cloud(c.P, 1.1, 28, 2) - .5)))
    since = len(b.pieces); gable_roof(b, o, charred(torn(skin, holes), *fires, spare=points), charred(torn(EAVES, holes), *fires), *(() if not b.hurt else (0, 8, (np.r_[-40.2, -37:-20:3.4, np.linspace(-19, -11.5, 8), -8, -3, 2, 5.4] + 40.2) / 45.6)), hang=.75); holes and pierce(b, since, holes); band_ = len(b.pieces); ridge(b, o, charred(banded, *[(x, y, rx * .6, ry * .3) for x, y, rx, ry in fires[:1]]), gap=(-17.6, -13) if b.hurt else None, bends=(2,) if b.hurt else ()); sanded(b, band_)
    for x, e in ((-40.8, -1), (6, 1)): horn(b, (x, GY, 26.4 - sunk(x, GY)), (e, 0), 4, 2.4); [horn(b, (x - e * 1.1, GY + q * 15.8, 20.9 - sunk(x, GY + q * 15.8)), (0, q), 4.4, 1.9) for q in (1, -1) if not (b.hurt and e < 0 and q < 0) and not (ruin and e < 0)]
    if b.hurt: bars(b, [(o.at(1, u, .04, -.9), o.at(1, u, .96, -.9)) for u in (.2, .31, .42, .53, .6)] + [(o.at(-1, u, .05, -.9), o.at(-1, u, .95, -.9)) for u in ((.14, .24, .5, .58) if ruin else (.52, .6))], .42, char, 4)
    b.cast.append(solid([[(x, GY + q, z - sunk(x, GY + q) * (z > 0)) for q, z in ((-12.4, -1), (12.4, -1), (12.4, 18.8), (0, 25), (-12.4, 18.8))] for x in ((-37.4, -18, -12.5, 2, 3.2) if b.hurt else (-37.4, 3.2))], 0))
    if b.hurt:                                                           # beams and tiles that have come down inside, and what fell out of it
        b.heap((-22, GY + 5, .9), (9, 7), 2.6 if not ruin else 4, rubbish, 3); shards(b, (-22, GY + 5, 1.5), (10, 8), 8 if not ruin else 12, (1.3, 3.2), brown_piece, 8, 2.); bars(b, [((-27, GY - 6, 1), (-16, GY + 8, 9)), ((-10, GY + 11, 1), (-21, GY - 2, 8)), ((-31, GY + 9, 1), (-22, GY + 1, 10))], .5, char, 4)
        shards(b, (-17, GY + 18.5, .9), (9, 3.5), 11 if not ruin else 16, (1, 3.2), brown_piece if not ruin else broken_wall, 9, .5); b.on('body', lean=put((-36.5, 21.5, 1.2), turned(('x', 84), ('z', 25)))); horn(b, (0, 0, 0), (0, 1), 4.4, 1.9); b.on('body')
    # Before it: the plate on which what is built rolls out
    def pad(c):
        """Worn by tracks, scratched, its edges chipped. Its bars show where the tanks come out: they are rubbed pale and not away. Where it has burnt cinders lie on it in tongues from the door and from both sides."""
        x, y = c.x, c.y - GY; melted(c); heavy(rgb(184, 168, 142), (12.4, 12.4), None, 9)(c); blotch(c, 1.06, .8, .12, 12, .8); up = c.N[:, 2] > .8; d = np.minimum(np.minimum(x - 5, 48.6 - x), 12.6 - np.abs(y)); rust = rgb(112, 46, 30); rub = cloud(c.P, .5, 14, 3); pale = .62 + .34 * step(.66, .4, rub); bars_ = step(1.3, 1.5, d) * step(13.2, 13, x) * step(.42, .52, np.abs(((x + c.y) / 4.) % 1 - .5) * 2); line = np.maximum(np.maximum(band(.6, 1.35, d, .1), band(13, 13.8, x, .1) * (d > 1.35)), bars_); c.lay(up * pale * line, rust)
        for way in (-8.4, 8.4): c.col = c.col * (1 - .34 * up * band(-1.7, 1.7, y - way, .15) * step(.35, .55, ridges(x, 1.7)) * step(.36, .56, cloud(c.P * V(.5, 1, 1), .35, 15, 2)))[:, None]
        scratch = cloud(c.P @ np.array([(.16, -.5, 0), (.07, 1.9, 0), (0, 0, 1.)]), 1., 16, 2); far = np.full(len(x), 9.)
        if not b.sign: old_sign(c, up * 1., y, x - 31.5, 7.6, b.hurt)
        else:
            u, v = (x - 27.2 - y) / 1.36, -(x - 27.2 + y) / 1.36; far = b.sign(u, v); on = up * step(.1, -.1, far); c.lay(up * step(.66 + .3 * b.hurt, .42 + .3 * b.hurt, far), rgb(40, 36, 34)); c.lay(on, ARMY * 1.2, team=True); c.col = c.col * (1 - .2 * on * step(.56, .7, rub))[:, None]; c.bare = np.maximum(c.bare, .6 * bool(HURT[0]) * on)
        up.any() and drift(c, np.where(up > 0, .4 + .6 * step(4, .5, d + 4 * (rub - .5)) + .6 * step(.46, .64, rub) - .4 * line - 1.3 * step(8.4, 7.6, np.hypot(x - 31.5, y)) * (not b.sign) - 1.2 * step(.9, .4, far), 1)); free = 1 - step(1., .5, far); c.lay(.5 * up * free * step(.62, .74, scratch), rgb(206, 196, 176)); c.lay(.5 * up * free * step(.36, .25, scratch), rgb(92, 82, 68))
        c.lay(up * .85 * step(1.1, .2, d + 2.2 * (rub - .45)), rgb(198, 184, 156)); c.lay(.4 * up * step(1.6, 0, x - 5 + 3 * (rub - .5)), rgb(70, 56, 36))
        if HURT[0]: lobe = lambda a, e, rx, ry: np.hypot((x - a) / rx, (y - e) / ry); k = kit.ash(c, np.minimum.reduce([(x - 2.4) / 11 + .05 * np.abs(y + 5), lobe(32, 10.5, 7, 5.5), lobe(20, -12, 4, 3.5), lobe(45, -8, 3, 3.4)]), 3, 1 - .96 * step(1.9, 1.1, far)); c.team = c.team * (1 - .8 * k); rays(c, 2, GY, 14, 20, 4, .4); c.lay(.5 * up * step(.1, -.1, far) * step(.6, .7, scratch), SOOT)
    since = len(b.pieces); b.stack(area_(3.2, 49, GY - 13.2, GY + 13.2), [(-2, 0), (1.5, .3)], pad); sanded(b, since)

# ---------------------------------------------------------------- what else stands in the yard
def gate(b):
    """In the ruin its right post has been pushed over, and the beam with its sign has gone along."""
    ruin = b.state == 'ruin'; lean = put((54.5, -62.6, 17.8), turned(('y', -7), ('x', -6.5), ('z', 13))) @ put((-54.5, 62.6, -17.8)) if ruin else np.eye(4); wood = lacquer(TIMBER)
    def beam(c): wood(c); signboard(c, np.abs(c.LN[:, 0]) > .7, c.b * np.sign(c.LN[:, 0]), c.c, 23.4, 4.2)
    for y in (-42.2, -58.6):
        tip = turned(('y', -19), ('x', 3)) if y > -50 else turned(('y', -3)); b.on('body', lean=put((54.5, y, 0), tip) @ put((-54.5, -y, 0)) if ruin else None); b.box((53.6, 55.4), (y - .9, y + .9), (-1, 16), wood, w=.2); b.on('body'); b.box((52.8, 56.2), (y - 1.7, y + 1.7), (-1, 2), coping); b.on('body', lean=lean); lantern(b, (54.5, y + math.copysign(3.3, -50.4 - y), 15.2), .8)
    b.box((53.5, 55.5), (-62.5, -38.1), (15.4, 20.2), beam); b.box((53.0, 56.0), (-62.9, -37.7), (20, 20.7), wood)
    def disc(c):
        """Black, a broad yellow ring, a red field with a pale star. By night the ring shines, as long as the house is whole."""
        u, v = c.b * np.sign(c.LN[:, 0]), c.c; q = np.hypot(u, v); on = np.abs(c.LN[:, 0]) > .5; c.lay(c.all, rgb(30, 27, 27), .6); ring, mid, sign = on * band(3.15, 4.85, q, .08), on * step(2.3, 2.15, q), on * step(.07, -.07, star(u, v, 1.75)); c.lay(ring, YELLOW); c.col = c.col * (1 - .3 * ring * step(.3, .1, ridges(np.arctan2(v, u) * 4.85, 1.52)))[:, None]; c.lay(mid, rgb(206, 36, 28) * 1.2); c.lay(sign, rgb(250, 240, 214)); c.lies -= 1; pale = on * step(1.7, .7, q); b.hurt or np.add(c.glow, ring[:, None] * LIGHT * .9 + (mid * (1 - pale))[:, None] * rgb(255, 40, 24) + pale[:, None] * rgb(255, 232, 196), out=c.glow)
    b.on('OBJECT01', lean=lean); b.round([(-.5, 0), (-.5, 5.5), (.5, 5.5), (.5, 0)], put((55., -50.5, 8.9)), disc, 22, w=.12, fine=1.4); b.rods([((55., -50.5 + s * 2.4, 13.4), (54.6, -50.5 + s * 2.4, 15.6)) for s in (1, -1)], .22, GILT * .8); b.on('body')
def block(b):
    """The stone block out of which the radar rises."""
    p = lambda r: area_(-49.95 - r, -49.95 + r, -.1 - r, -.1 + r); b.stack(p(6.2), [(-2, 0), (6.2, .8)], stones); b.stack(p(5.6), [(5.6, 0), (11, .8)], upper(11, low=4.2)); b.box((-53, -46.9), (-3.1, 2.9), (10.5, 11.5), steel(rgb(130, 130, 126), .3)); b.floor(area_(-52.4, -47.5, -2.5, 2.3), 11.55, lambda c: (steel(rgb(92, 92, 90), .2)(c), joints(c, (9, c.y + .1, 0), dark=.5, wide=.2)))
def flagstaff(b):
    b.box((10.6, 13.4), (57.6, 60.4), (-1, 3.6), coping, top=.3); b.rod((12, 59, 3), (12, 59, 41.6), .45, steel(rgb(206, 206, 200), .05), 8); b.round([(0, .4), (.3, .8), (.9, .8), (1.2, 0)], put((12, 59, 41.3), UP), GILT, 10, w=.1)
    b.flag({'HOUSECOLOR04': (12.4, 58.87, 36.87), 'HOUSECOLOR05': (16.94, 59.01, 35.58), 'HOUSECOLOR06': (20.84, 58.18, 34.92), None: (24.4, 57.5, 34.5)}, 7.4, banded); sanded(b, -1)
def yard(b):
    """A fence of bamboo behind; on it boards in red and in black, as the original's, and none that is somebody's flag."""
    bites = FENCE[b.state]; reeds(b, [(-13.8, 61.8), (-58.6, 61.8), (-58.6, -62.3), (-13.8, -62.3)], bites=bites); ripped = {'whole': 0, 'damaged': .45, 'ruin': .9}[b.state]
    for n, (at, out, wide, board) in enumerate((((-46, -63, 5.6), (0, -1), 15, banner), ((-33, 62.5, 5.6), (0, 1), 15, banner), ((-59.3, 24, 5.6), (-1, 0), 16, signs), ((-59.3, -26, 5.6), (-1, 0), 9, banner))):
        if all(math.dist(at[:2], q[:2]) > q[2] * .8 + (wide / 2 if b.state != 'ruin' else 1) for q in bites): board(b, on_wall(at, out), wide, 6.2, torn=ripped, seed=n)
    for n, (x, y, r, _) in enumerate(bites): shards(b, (x, y, .9), (r * .5, r * .5) if abs(x) < 50 and abs(y) < 50 else (3, r * .8) if x < -50 else (r * .8, 3), 5, (1.2, 3.2), planks(CANE * .8, .8), 20 + n)
    if b.hurt:
        house = lambda x, y: math.hypot(x - X, y - Y) < 31 or math.hypot(x - RX, y - RY) < 15 or (-42 < x < 50 and abs(y - GY) < 14) or (abs(x + 50) < 7 and abs(y) < 7) or (x > 38 and y > 6); tones = (rgb(120, 106, 84), rgb(96, 62, 44), rgb(64, 58, 52), rgb(150, 138, 112))
        for n, (x, y, rx, ry, many) in enumerate(((2, 12, 32, 12, 26), (-46, 25, 10, 26, 16), (-10, 57, 34, 4, 14), (40, -50, 18, 10, 9), (-44, -42, 12, 18, 9))): b.litter((x, y, .95), (rx, ry), many, (.9, 2.6), tones, 50 + n, 24, .35, house)
def near_walls(c):
    """How far each point of the yard is from the tower, the round house, the garage, the stone block, the fence."""
    ring = lambda x, y, r: np.max([(c.x - x) * n[0] + (c.y - y) * n[1] for n in (side_of(i)[0] for i in range(8))], 0) - r; box = lambda x0, x1, y0, y1: np.hypot(np.maximum(np.maximum(x0 - c.x, c.x - x1), 0), np.maximum(np.maximum(y0 - c.y, c.y - y1), 0)); return ring(X, Y, 29), ring(RX, RY, 13.4), box(-39.4, 4.5, GY - 14, GY + 14), box(-56, -43.8, -6.2, 6), np.minimum(c.x + 58.6, np.where(c.x < -13, 62.1 - np.abs(c.y + .2), 99))
def ground(c):
    """Old plates no two alike, cracked and stained; between the tower, the round house and the garage big round flagstones; brown dirt along all walls and beside the ramp; a red line round the block, mats before the doors."""
    melted(c); tower_, round_, hall, block_, fence_ = near_walls(c); ramp = np.hypot(np.maximum(np.maximum(3 - c.x, c.x - 49), 0), np.maximum(np.abs(c.y - GY) - 13.2, 0)); stain = cloud(c.P, .05, 41, 3); rough = cloud(c.P, .5, 42, 3)
    row = np.floor((c.y + 2.4 * (stain - .5)) / 12.4); long = 11 + 6 * kit.chance(row, seed=5); u = (c.x + 40 * kit.chance(row, seed=6)) / long; col = np.floor(u); v = c.y / 12.4 - np.floor(c.y / 12.4); e = np.minimum(np.minimum(u % 1, 1 - u % 1) * long, np.minimum(v, 1 - v) * 12.4)
    c.lay(c.all, rgb(200, 188, 144), .92); c.col = c.col * (.84 + .26 * kit.chance(row, col, seed=7))[:, None] * (1 - .5 * np.exp(-((e + .7 * (rough - .5)) / .34) ** 2))[:, None]; crack, _ = splinters(c, 9., 8, .26); c.col = c.col * (1 - .4 * crack * step(.5, .6, cloud(c.P, .07, 44, 2)) - .22 * step(.5, .66, stain) - .14 * step(.5, .68, rough) + .08 * step(.46, .32, rough))[:, None]
    def court(x, y): return (np.hypot(x - X, y - Y) > 35.5) * (np.hypot(x - RX, y - RY) > 19.5) * (y < GY - 17) * (x > -33) * (x < 42) * (y > -4) * ((x < 36) | (y < 4))
    flagstones(c, (10.2, 8.6), court)
    dirt = np.maximum.reduce([earth(c, tower_, 6), earth(c, round_, 5, .8, 33), earth(c, hall, 9, .95, 35), earth(c, block_, 4, .75, 37), earth(c, fence_, 5.5, .8, 39), earth(c, ramp, 4.5, .8, 43)]); strip = (c.y > 53) * (c.x < 42) * step(.36, .7, rough); c.lay(.3 * strip, rgb(92, 74, 42)); dirt = np.maximum(dirt, .3 * strip)
    [mat(c, *p) for p in ((RX + 20.6, RY), (RX, RY + 20.6), (RX, RY - 20.6))]; d = np.maximum(np.abs(c.x + 50), np.abs(c.y)); c.lay(.8 * band(8, 9, d, .1) * step(.3, .5, cloud(c.P, .35, 9, 2)), rgb(140, 62, 46)); [c.lay(band(.0, 1.2, np.abs(c.y - y), .1) * (np.abs(np.abs(c.x - x) - 1.2) < .65), DARK) for x, y in ((18.6, -5.6), (-36.5, 7))]
    drift(c, (.4 + .6 * step(8, 2., np.minimum.reduce([tower_, round_, hall, block_, fence_, ramp]) + 7 * (stain - .5)) + .7 * step(.43, .58, stain)) * (1 - .85 * dirt))          # the dirt stays to be seen, on sand and in snow
    if HURT[0]: burnt_ground(c, tower_, round_, hall, fence_, ramp)
def burnt_ground(c, tower_, round_, hall, fence_, ramp):
    """Cinders with a torn edge at the foot of what has burnt, streaks that go away from the houses, smut over all the rest."""
    more = 1. if HURT[0] == 1 else 1.3; smut = cloud(c.P, .085, 61, 4); c.col = mix(c.col, c.col * .45 + rgb(70, 66, 60) * .1, .56 * step(.43, .64, smut)); c.lies -= .5 * step(.44, .6, smut)
    rays(c, X, Y, 27, 34 * more, 1, .8); rays(c, -17, GY, 15, 40 * more, 2, .8); rays(c, RX, RY, 13, 9 * more, 3, .6)
    front = step(-30, 6, c.x - X + c.y - Y); kit.ash(c, np.minimum.reduce([fire_edge(c, tower_, .4, (4 + 5.5 * front) * more, 1), fire_edge(c, hall, .8, 7.5 * more, 2), fire_edge(c, fence_, .3, 7 * more, 3), fire_edge(c, round_, .1, 2.6 * more, 4)]), 7)
def shade(b):
    """The simple bodies that throw the shadow, a little inside of all walls; those of the tower and the garage are made with them, and sink with them."""
    b.casts(eight(RX, RY, 11.5), (-1, 15.4)); b.casts(area_(-54.6, -45.3, -4.8, 4.6), (-1, 10.6)); b.state != 'ruin' and b.casts(area_(54, 55, -62, -38.6), (15.8, 20)); b.casts(inset(np.c_[flatly(PLOT), 0 * flatly(PLOT)[:, :1]], V(0, 0, 1), .5, False)[:, :2], (-2.4, .5)); [b.casts(area_(54, 55, y - .5, y + .5), (-1, 16)) for y in (-42.2, -58.6)[b.state == 'ruin':]]
    if b.state == 'ruin': b.cast.append(solid([[(x - .22 * t, -62 + t, z - .11 * t) for x, z in ((54, 15.8), (55, 15.8), (54.4, 19.6), (53.4, 19.6))] for t in (0, 23)], 0))
    for a, e in (((-58.6, -62.3), (-58.6, 61.8)), ((-58.6, 61.8), (-13.8, 61.8)), ((-58.6, -62.3), (-13.8, -62.3))):
        a, e = V(*a), V(*e); free = [all(np.linalg.norm(a + (e - a) * t - q[:2]) > q[2] * .9 for q in FENCE[b.state]) for t in np.linspace(0, 1, 41)]; cuts = np.nonzero(np.diff(np.r_[0, free, 0]))[0].reshape(-1, 2) if not all(free) else [(0, 41)]
        for n, m in cuts:
            if m - n > 1: p, q = (a + (e - a) * t / 40 for t in (n, m - 1)); b.casts(area_(*sorted((p[0] - .2, q[0] + .2)), *sorted((p[1] - .2, q[1] + .2))), (-2.4, 9.6))

def center(state, sign=None):
    """sign: what lies on the plate before the garage in the army's colour, for a general who has one of his own."""
    b = Building(heavy(), state, hidden=HIDDEN, pages=2); b.sign = sign; HURT[:] = {'whole': 0, 'damaged': 1, 'ruin': 2}[state], BURNT[state]; b.soot = list(BURNT[state]); b.look |= dict(bright={'whole': .8, 'damaged': .78, 'ruin': .78}[state], side=.95, deep=.3, dusty=.3 if state == 'whole' else .4)
    b.quality = (76, 74) if state == 'whole' else (64, 50) if state == 'damaged' else (57, 42)          # soot and rubble fill a picture: a broken house would weigh a quarter more
    b.slab(PLOT, GROUND, 2.5, ground, fine=.9); sanded(b, 0); tower(b); set_(b); round_house(b); banners(b); garage(b); gate(b); block(b); flagstaff(b); yard(b); shade(b); return b
def make(state='whole'): return center(state)
