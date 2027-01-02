# The house of the government, on the plot of AsiaGovernmentBuilding: a broad old palace of pale stone; in its higher middle two deep open portals, over them a balustrade and tall double windows of dark lattice; in its wings red gates with a golden knocker in round arches, a balustrade, and a row of dark openings between square pillars; a red rim round its flat roofs, on the middle a drum of six sides, yellow and red with a painted medallion on each, under a roof of round tiles, two small tiled houses on its wings and a mast for wireless
# How it falls: its middle has sunk between the wings, and the drum under its tiled roof sits in the hollow, askew but whole; the right wing leans after it
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = names('cbngovbuil'); STONE, SHADE, RED_, TILE_, ROOF_, RIM, GOLDEN = rgb(167, 150, 111), rgb(132, 114, 80), rgb(128, 44, 32), rgb(162, 96, 76), rgb(93, 84, 69), rgb(148, 62, 42), rgb(190, 142, 66)
blocks_ = lambda seed, h: (lambda c: (bricks(STONE, (5.2, 2.6), seed)(c), setattr(c, 'col', mix(c.col, np.broadcast_to(STONE, c.col.shape), .62)), blotch(c, 1.06, .88, .12, seed), streaks(c, 99, .2)))
def arch_(c, u, v, mid, half, low, high, fill, ring=1.1, lit=0., bars=True):
    """An opening round above, closed by red leaves with a lattice, or dark"""
    top = high - half; d = np.where(v > top, np.hypot(u - mid, v - top) - half, np.abs(u - mid) - half); on = step(.1, -.1, d) * (v > low); c.lay(step(ring + .1, ring - .1, d) * (v > low - .2), np.minimum(STONE * 1.16, 1)); c.lay(.4 * step(ring + .5, ring, d) * step(0, ring, d) * (v > low), SHADE); c.lay(on, fill * (.82 + .2 * step(low, high, v))[:, None], .7)
    if bars: x = (u - mid) / half; lines = np.minimum(np.abs(x) * half, np.abs(np.abs(x) - .5) * half); c.lay(on * step(.2, .1, lines), fill * .45); c.lay(on * step(.25, .12, np.abs(v - low - (high - low) * .55)), fill * .45); c.lay(on * step(-.5, -.2, d), fill * .6); c.lay(on * (v > low + (high - low) * .58) * step(.5, .8, ridges(u, 1.)) * .55, GOLDEN)
    c.lay(.6 * on * step(-1.2, 0, d) * (v > top), DARK); c.lies -= on
    if lit: c.glow = c.glow + V(1., .6, .2) * (on * lit * (.12 + .88 * step(high, low, v) ** 1.5))[:, None]          # lit from below, as one lights such a house
def baluster_(c, u, v, w, z, h, n):
    """A balustrade: short round posts before the dark, a rail below and above"""
    x = np.abs((u / w * n + .5) % 1 - .5) * w / n; a = (v - z) / h; on = band(.16, .84, a, .04); c.lay(band(0, 1, a, .03), np.minimum(STONE * 1.1, 1)); r = w / n * (.2 + .11 * np.sin(np.clip((a - .16) / .68, 0, 1) * np.pi)); hole = on * step(r - .05, r + .12, w / n / 2 - x + 0 * u) * step(w / n * .5 - r + .1, w / n * .5 - r - .12, x); c.lay(hole, rgb(44, 36, 26)); c.lay(.5 * band(.84, .9, a, .03), SHADE); c.lay(.45 * band(-.12, 0, a, .04), SHADE); c.lies -= hole
def gate_(lit, seed):
    """Two red leaves in a round arch, studded, in the middle a golden knocker; by night lit from below"""
    def f(c, u, v, w, h):
        blocks_(seed, h)(c); mid, half = w / 2, min(w * .36, 5.6); arch_(c, u, v, mid, half, .4, h - 1.6, RED_, 1.3, 0., False); c.glow = c.glow + V(1., .6, .2) * (lit * .9 * step(half * .75, half * .2, np.abs(u - mid) + .28 * v) * step(h * .8, 0, v) * (np.abs(u - mid) < half))[:, None]; on = (np.abs(u - mid) < half - .4) * (v < h - 2.2 - .5 * np.maximum(np.abs(u - mid) - half * .5, 0)); x = np.abs(u - mid); c.lay(on * step(.2, .08, x), RED_ * .4); c.lay(.35 * on * step(.2, .08, np.abs(x - half * .5)), RED_ * .5)
        stud = np.hypot((x + .8) % 1.6 - .8, (v + .9) % 1.8 - .9); c.lay(.7 * on * step(.3, .18, stud) * (x > .9), GOLDEN * .8); r = np.hypot(x, v - h * .42); c.lay(on * step(1.55, 1.4, r), GOLDEN); c.lay(on * step(.95, .8, np.abs(r - .2)) * .8, GOLDEN * .5); c.lay(on * step(.3, .15, np.hypot(x - .5, v - h * .42 - .3)), DARK)
        if now['much'] and who(c, 1.) < now['much'] * .6: splinters_(c, on * step(.42, .5, cloud(c.P, .25, 8, 3)), np.abs(x), RED_)
    return f
def rail_(c, u, v, w, h): blocks_(5, h)(c); baluster_(c, u, v, w, .2, h - .4, max(3, round(w / 2.1)))
def loft_(lit, seed):
    """Dark openings between square pillars below the rim"""
    def f(c, u, v, w, h):
        blocks_(seed, h)(c); n = max(2, round(w / 5.)); a = w / n; x = np.abs(u % a - a / 2); on = step(1.5, 1.36, x) * band(.5, h - 4.4, v, .1); c.lay(on, mix(rgb(58, 46, 30), rgb(26, 22, 18), step(0, h * .6, v))); c.lay(.5 * step(2., 1.8, x) * step(1.36, 1.5, x) * band(.3, h - 4., v, .1), STONE * 1.25); c.lay(band(h - 3.4, h - 2.5, v, .1), np.minimum(STONE * 1.2, 1)); c.lay(.5 * band(h - 4.1, h - 3.4, v, .1), SHADE); c.lay(band(h - 2.1, h + 1, v, .1), RIM); c.lies -= on
        if lit: c.glow = c.glow + V(1., .7, .3) * (.34 * on * (np.floor(u / a) % 2 == 0))[:, None]
    return f
def double_(c, u, v, w, h):
    """Two tall windows one over the other behind dark lattice, the upper one round; a pillar between their leaves"""
    blocks_(4, h)(c); mid, half = w / 2, w * .33; top = h - 4.2; x = np.abs(u - mid); round_ = np.where(v > top - half * .62, np.hypot(x / half, (v - top + half * .62) / (half * .62)) - 1, x / half - 1) * half; low_, high_ = (x < half) * band(1., h * .42, v, .1), step(.1, -.1, round_) * (v > h * .5); on = np.maximum(low_, high_); around = np.maximum((x < half + .9) * band(.3, h * .42 + .7, v, .1), step(1., .8, round_) * (v > h * .5 - .3)); c.lay(around, STONE * 1.22); c.lay(on, rgb(40, 26, 18))
    gx, gy = np.abs((u / .95 + .5 * (np.floor(v / .95) % 2)) % 1 - .5) * .95, np.abs((v / .95) % 1 - .5) * .95; c.lay(on * np.maximum(step(.2, .1, gx), step(.36, .42, gy)), rgb(116, 62, 34)); c.lay(on * step(.85, .7, x), STONE * .92); c.lay(band(h * .44, h * .49, v, .06) + band(h - 3.4, h - 2.5, v, .1), np.minimum(STONE * 1.2, 1)); c.lay(.45 * band(h * .42, h * .44, v, .1) + .5 * band(h - 4.1, h - 3.4, v, .1), SHADE); c.lay(band(h - 2.1, h + 1, v, .1), RIM); c.lies -= on
    if now['much'] and who(c, 1.) < now['much']: splinters_(c, on, np.minimum(np.abs(x - .8), 9.), rgb(116, 62, 34)); return
    c.glow = c.glow + V(1., .62, .22) * (.42 * on * (x > .9) * step(.1, .25, gx) * step(.5, .66, cloud(c.P, .5, 4, 2)))[:, None]
def side_(c, u, v, w, h): blocks_(5, h)(c); arch_(c, u, v, w / 2, w * .3, .2, h - 3.4, rgb(54, 36, 26), 1.3, .14, False); c.lay(band(h - .8, h + .1, v, .1), np.minimum(STONE * 1.15, 1))
TILES = {'g': (gate_(0., 3), None), 'G': (gate_(1., 3), None), 'o': (side_, None), 'l': (loft_(False, 4), None), 'L': (loft_(True, 4), None), 'r': (rail_, None), 'w': (double_, None)}
def wing(i, j, n, s): return 'gG'[dice(i, j, 3) > .2] if s == 0 else 'r' if s == 1 else 'lL'[dice(i, j, 5) > .7]
def mid_(i, j, n, s): return (None if i == 0 else 'o') if s == 0 else 'r' if s == 1 else 'w'
LEVELS, MIDDLE = [1.6, 19.4, 23.8, 37.4], [1.6, 21.4, 25.8, 48.2]
BLOCKS = {'wings': Block(oblong(-45.2, 45.2, -17.2, 27.8), LEVELS, wing, TILES, 14.5, moss(ROOF_, 6), plaster(RIM, 4), 1.3, seed=4, inside=rgb(146, 124, 92)), 'middle': Block(oblong(-16.4, 16.4, -26., 5), MIDDLE, mid_, TILES, 16., moss(ROOF_, 6), plaster(RIM, 4), 1.3, seed=5, inside=rgb(146, 124, 92))}
GROUND = oblong(-48.4, 48.4, -29.4, 29.8)
FIRES = {'damaged': [(0, -26, 34, 11), (-22, -17, 30, 10), (24, 10, 37, 11), (-45, 4, 24, 10), (8, 28, 28, 10)], 'ruin': [(4, -26, 26, 13), (-26, -17, 26, 11), (-16, 12, 30, 13), (26, -17, 24, 12), (6, 28, 26, 13), (-45, -4, 20, 11)], 'rubble': [(-20, 0, 6, 18), (20, 4, 6, 18)]}
def medal_(c, w, h=9.4):
    """One side of the drum: yellow posts and frame, a red field with golden scrolls, on it a painted medallion"""
    c.lay(c.all, YELLOW_); x, y = c.a - w / 2, c.b - 4.9; on = (np.abs(x) < w / 2 - 1.1) * (np.abs(y) < 3.9); c.lay(on, RED_ * 1.15); r = np.hypot(x / .8, y); c.lay(on * band(.5, .72, cloud(np.c_[np.abs(x), np.abs(y), x * 0], .9, 5, 2), .05) * .6, YELLOW_ * .9); c.lay(step(3.35, 3.2, r), YELLOW_ * 1.08); c.lay(step(2.8, 2.65, r), rgb(92, 120, 92)); c.lay(step(2.8, 2.65, r) * step(.15, .0, np.cos(6 * np.arctan2(y, x)) * 1.1 - r * .55 + .4) * .7, rgb(168, 170, 120)); c.lay(step(.8, .65, r), YELLOW_); c.lay(.45 * step(7.6, 9.4, c.b), DARK); c.lay(step(.9, .6, c.b), STONE * 1.15); c.glow = c.glow + LAMP * (.1 * on)[:, None]
YELLOW_ = rgb(196, 152, 66)

def drum_(b, at, six):
    """The drum on its middle and its roof in six slopes"""
    b.lean = at; q = np.array(six(8.2, 0))
    for i in range(6): a, e = q[i], q[(i + 1) % 6]; w = math.dist(a, e); d = (e - a) / w; b.add([panel(np.eye(4), oblong(0, w, 0, 9.4))], lambda c, w=w: medal_(c, w), upright((a[0], a[1], 48.), d[:2]), fine=1.)
    o, top = np.array(six(11.2, 0)), V(0, -10, 65.); since = len(b.pieces)
    for i in range(6):
        a, e = o[i], o[(i + 1) % 6]; s = np.linspace(0, 1, 5)[None, :, None]; r = np.linspace(0, 1, 5)[:, None, None]; net = a + (e - a) * s; net = net + (V(0, -10, 0) - net) * r; net[..., 2:] = 56.6 + 8.4 * r ** 1.25; d = unit(e - a); b.add([sheet_up(net)[0]], lambda c, d=d: (setattr(c, 't', c.x * d[0] + c.y * d[1]), setattr(c, 's', c.z * 1.4), shingled(TILE_, 1.9)(c)), fine=.8); low = net[0]; b.add([grid(np.stack([low, low - (0, 0, .9)]), np.broadcast_to(V(d[1], -d[0], 0), (2, 5, 3)))], RED_ * .8, fine=.6); b.tube(net[:, 0] + (0, 0, .2), .45, shingled(TILE_ * 1.1), 5)
    b.round([(0, .9), (.6, 1.1), (1.6, .4), (2., 0)], put((0, -10, 64.9), UP), GOLD * .7, 8, w=0, fine=.7); b.lean = np.eye(4)

@seasons(REPLACES)
def make(state='whole'):
    gone, hit, ruin = state == 'rubble', state == 'damaged', state == 'ruin'; drop = 3.6 if ruin else 0.; b, up = house('cbngovbuil', state, BLOCKS, (GROUND, concrete(STONE * .98, (6, 6), seed=4)), FIRES.get(state, ()), gaps={'wings': {(0, 4, 2), (0, 5, 2)}} if ruin else {'wings': {(0, 5, 2)}} if hit else (), drops={'wings': drop, 'middle': drop} if ruin else (), colour=STONE * .96); strewn(b, GROUND, 60, 9.)
    b.slab(oblong(-47, 47, -28, 28.8), 1.6, .5, concrete(STONE, (6, 6), seed=6), fine=.35)
    if not gone:                                                         # two deep portals: real arches, behind them a hall lit by one warm lamp
        M, W, H = upright((-16.4, -26, 1.6), (1., 0.)), 32.8, 19.8; loop = lambda m, r=5.7: np.array([(m - r, 0), (m + r, 0), (m + r, 11.4)] + [(m + r * math.cos(t), 11.4 + r * math.sin(t)) for t in np.linspace(0, np.pi, 9)[1:-1]] + [(m - r, 11.4)]); loops = [loop(8.6), loop(24.2)]
        def wall_(c): blocks_(5, H)(c); v = c.b; d = np.min([np.where(v > 11.4, np.hypot(c.a - m, v - 11.4) - 5.7, np.abs(c.a - m) - 5.7) for m in (8.6, 24.2)], 0); c.lay(band(0, 1.4, d, .1), np.minimum(STONE * 1.16, 1)); c.lay(.45 * band(1.4, 1.9, d, .1), SHADE); c.lay(band(H - .8, H + .1, v, .1), np.minimum(STONE * 1.15, 1))
        b.add([panel(np.eye(4), oblong(0, W, 0, H), [q[::-1] for q in loops])] + [rim(np.eye(4), q, 7., False) for q in loops], wall_, M, fine=.6)
        def hall_(c): c.lay(c.all, rgb(74, 48, 32)); v = c.b; c.lay(.8 * step(5, 15, v), rgb(20, 15, 12)); x = np.abs((c.a / 5.2) % 1 - .5) * 5.2; c.lay(.7 * step(.5, .3, x), rgb(112, 62, 38)); k = np.exp(-((c.a - 16.4) ** 2 / 90 + (v - 3) ** 2 / 40)); c.lay(.45 * k, rgb(216, 140, 66)); c.glow = c.glow + V(1., .6, .24) * (.5 * k)[:, None]; c.lies -= 2
        b.add([panel(np.eye(4), oblong(.6, W - .6, 0, H - 1))], calm_(hall_), M @ put((0, 0, -7.)), fine=.5); b.floor(oblong(-15.8, 15.8, -26, -19), 1.75, lambda c: (concrete(STONE * .7, (4, 4))(c), c.lies.__isub__(2)), fine=.4); gx = lambda c: (c.lay(c.all, rgb(116, 62, 34)), c.lay(step(.2, .3, np.minimum(np.abs((c.a / 1.9) % 1 - .5) * 1.9, np.abs((c.b / 1.6) % 1 - .5) * 1.6)), rgb(26, 18, 14)), c.lies.__isub__(1)); b.add([panel(put((0, 0, -1.4)), np.array([(m + 5.7, 11.4)] + [(m + 5.7 * math.cos(t), 11.4 + 5.7 * math.sin(t)) for t in np.linspace(0, np.pi, 9)[1:-1]] + [(m - 5.7, 11.4)])) for m in (8.6, 24.2)], gx, M, fine=.9)
        trim_ = concrete(np.minimum(STONE * 1.12, 1), (5, 9)); [ledge(b, BLOCKS['wings'].plan, z, .8, .8, trim_, (0, 1, 2, 3)) for z in (19.2, 23.6)]; [ledge(b, BLOCKS['middle'].plan, z, .8, .8, trim_, (0, 1, 3)) for z in (21.2, 25.6)]
    if gone:                                                             # pale walls with red gates round a brown hill, red beams of its rim crosswise over them, and highest the drum with its tiled roof
        crown(b, BLOCKS['wings'], 11, 1.5, 6, {0: 13, 1: 16, 2: 11, 3: 17}, None, {0: 7, 1: 10, 2: 9, 3: 12}, .36); crown(b, BLOCKS['middle']._replace(kind=lambda i, j, n, s: 'o' if s == 0 else 'r' if s == 1 else 'w'), 17, 1.5, 8, {0: 20, 1: 26, 2: 15, 3: 18}, (0, 1, 3), {0: 12}, .36); old_ = (STONE * 1.05, STONE * .6, TILE_ * .8, rgb(60, 52, 42)); hill(b, (-44, 44), (-15.8, 26.4), 4.6, [(-26, 6, 8, 19), (4, 3, 15, 22), (30, 8, 8, 18)], old_, 5, 5.4, 1.7, EARTH * .72)
        for at, size, tip, t in (((-30, -2, 13), (22, 2.4), (10, 14), 30), ((-4, -18, 19), (26, 2.4), (6, -20), -16), ((22, -4, 15.6), (24, 2.4), (0, 17), 52), ((34, 14, 12), (19, 2.4), (8, -9), -34)): slab_of(b, at, size, tip, t, RIM * 1.25, 1.2)
        for at, size, tip, t in (((-32, 9, 13.6), (17, 9), (18, -10), 22), ((31, 12, 13.6), (16, 9), (-16, 14), -18), ((12, 14, 15), (15, 10), (-20, 6), 40)): slab_of(b, at, size, tip, t, shingled(TILE_, 1.9), .9, int(t) % 7)
        slab_of(b, (8, -27, 5), (9.4, 13), (62, 0), 12, gate_(0., 3), .9); drum_(b, put((3, 2, 18.6), turned(('y', -17), ('x', 20), ('z', 14))) @ put((0, 10, -48)), lambda r, z: [(r * math.cos(t), -10 + r * math.sin(t), z) for t in np.arange(6) * np.pi / 3]); return b
    nail(b, in_bays(BLOCKS['wings'], {k: [(.17, .44, 3.4, 7), (.5, .44, 3.4, 7), (.83, .44, 3.4, 7)] for k in 'lL'} | {k: [(.5, .46, 9, 9)] for k in 'gG'}) + in_bays(BLOCKS['middle'], {'w': [(.35, .3, 5, 6), (.66, .66, 5, 6)]}), .66, rgb(216, 148, 62), 5); coils(b, round_rim(oblong(-45.2, -17, -17.2, 27.8), 38.6, 4, sides=(0, 2, 3)) + round_rim(oblong(17, 45.2, -17.2, 27.8), 38.6, 6, sides=(0, 1, 2)) + [((-42, -31.4), (-22, -31.2), .2), ((22, -31.2), (42, -31.4), .2)])
    six = lambda r, z, turn=0: [(r * math.cos(t), -10 + r * math.sin(t), z) for t in np.arange(6) * np.pi / 3 + turn]
    R = 37.4 - drop
    for x in (-32, 32):                                                  # the small houses on the wings
        b.lean = put((x, 4.8, R - .2), turned(('x', 0 if not ruin else 7 * (1 if x > 0 else -1)), ('z', 90 + (0 if not ruin else 8)))); b.walls(oblong(-10.4, 10.4, -4.4, 4.4), (-.4, 3.4), .6, paint=lambda c: (c.lay(c.all, YELLOW_ * .9), c.lay(step(.55, .7, ridges(c.t, 3.4)), RED_)), fine=.8); since = len(b.pieces); slopes(b, (-10.4, 10.4), (-4.4, 4.4), 3.3, 4.6, 1.6, 1.4, shingled(TILE_), (), YELLOW_ * .9, soffit=False); held, b.lean = b.lean, np.eye(4); (hit and x < 0 or ruin) and tear(b, since, [(*(held @ (5 if x < 0 else -4, 2, 6, 1))[:3], 3. if hit else 3.8)], fine=2.2)
        b.lean = held; b.add([panel(upright((-10.6, 4.4, -.2), (0., -1.)), oblong(2.2, 6.6, 0, 5.4)), panel(upright((10.6, -4.4, -.2), (0., 1.)), oblong(2.2, 6.6, 0, 5.4))], lambda c: (c.lay(c.all, RED_ * .95), c.lay(step(.25, .1, np.abs(c.b)), RED_ * .5), setattr(c, 'glow', c.glow + V(1., .6, .2) * (.5 * step(6, 0, c.c))[:, None])), fine=.9); b.lean = np.eye(4)
    b.lean = put((-21.6, 17.6, R), turned(('x', {'whole': 0, 'damaged': 9, 'ruin': 38}[state]))); b.truss((0, 0, -.3), (0, 0, 19.4), 4.2, .5, 5, .24, rgb(108, 110, 106)); b.lean = np.eye(4); b.vent((10.6, 18, R), (6.4, 5.4, 2.6), paint=rgb(138, 134, 120))
    for x in (-41.6, 41.6) if not ruin else (-41.6,): b.rod((x, -14.6, R), (x, -14.6, R + 11.2), .22, rgb(120, 104, 80), 4); b.add([Sheet(np.array([(x, -14.6, R + 11), (x, -14.6, R + 6), (x + 3.4 * (1 if x < 0 else -1), -14.2, R + 7)], float), np.broadcast_to(V(0, s, 0.), (3, 3)), np.array([(0, 5), (0, 0), (3.4, 1.)], float), np.array([(0, 1, 2)])) for s in (-1., 1.)], RED_ * 1.2, fine=.7)
    if ruin: bent(b, [(-49, -30, 1), (-17, -30, 7), (2, -30, 14), (17, -30, 11), (49, -30, 2), (49, 30, 0), (4, 30, 7), (-49, 30, 0)], [(0, 1, 7), (1, 2, 6), (1, 6, 7), (2, 3, 6), (3, 4, 5), (3, 5, 6)], 7, R)
    elif hit: bent(b, [(-49, -30, 0), (4, -30, 2.2), (49, -30, 1.4), (49, 30, 0), (-49, 30, 0)], [(0, 1, 4), (1, 3, 4), (1, 2, 3)], 20, 37)
    T = 48.2 - drop - (11.6 if ruin else 0); drum_(b, put((0, -10, T), turned(('y', {'whole': 0, 'damaged': 5, 'ruin': -9}[state]), ('x', {'whole': 0, 'damaged': 4, 'ruin': 8}[state]))) @ put((0, 10, -48)), six); b.casts([p[:2] for p in six(9, 0)], (48, 60)) if state == 'whole' else None
    return b
