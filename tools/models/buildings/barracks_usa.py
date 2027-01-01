# America's barracks: three long huts round a paved court, each with two silver shoulders along its roof and a strip of the army's colour below them; a covered passage between the two on the left; in the open corner the drill yard behind a breastwork of sandbags, with the flag and the painted board.
from buildings.kit import *

REPLACES = {s: [f'abbarracks_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
# What goes of the game's beside all that is solid. Its lamps by night stay.
HIDDEN = {'whole': 'FENCE LINE01', 'damaged': 'FAN11 FENCE LINE01 ' + ' '.join(f'RUNWAYLIGHT{i:02}' for i in (1, 3, 4, 5, 6, 7, 8, 9, 10)), 'ruin': 'FAN10 FAN11 FENCE LINE01 PLANE13'}
SAND, WALL, FOOT, STONE, WELL = rgb(190, 178, 148), rgb(234, 222, 192), rgb(182, 166, 132), rgb(168, 166, 168), rgb(94, 86, 70)
SILVER, OLIVE, POST = rgb(196, 198, 194), rgb(132, 128, 84), rgb(116, 112, 98)
COURT, PLATE, GIRDER, FRAME, EVENING, CHARRED, EARTH = rgb(196, 179, 143), rgb(150, 152, 157), rgb(74, 74, 72), rgb(214, 208, 190), rgb(255, 238, 158), rgb(66, 61, 55), rgb(150, 134, 104)
LEFT, RIGHT, FRONT = (-43.7, -4, 14.2, 34.5), (6, 45.8, 14.2, 34.5), (-43.7, -4, -33.5, -13.2)      # the huts, from and to along X and Y: behind on the left and on the right, where the men come out, and the one in front
LOW, EAVES, PASSAGE = 5.2, 18.2, -36.6                                   # the top of a hut's foot, where its roof begins; the passage lies here along X
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
# Where the windows stand along X, on the side of the door and on the other one: single ones, well apart
WINDOWS = {LEFT: ((-22.5,), (-8.3, -15.8, -30.9, -38.4)), RIGHT: ((11.7, 27, 34.6), (41.5, 34, 18.9, 11.4)), FRONT: ((-25.3,), (-39.4, -31.9, -16.8, -9.3))}
# Ways of plates in the court, from and to along X and Y, which way they run, and about how long a plate is: from gate to passage, before each door, out between the sandbags and the hut in front
WAYS = ((-39.6, 56, -2.9, 3.4, 'x', 7.3), (-2., 5.4, -45, -2.9, 'y', 6.2), (-40, -32.7, -12, 12.4, 'y', 6.1), (-17.7, -10.2, -12, 12.4, 'y', 6.1), (15.9, 23.4, 3.4, 12.6, 'y', 4.7))

# What each hut has suffered. fold: how its roof has come down (`folded`); holes in the roof: (x, y, (radius along x, along y)); bites: where its walls are broken down, (x, y, radius, height); gaps: (side 1 or -1, from, to), where a shoulder is broken out; bursts: where a wall is torn open, (x, y, half its width, how high); low: so high the soot goes up from the ground
WOUNDS = {
    'whole': [{}, {}, {}],
    'damaged': [dict(holes=[(-21, 24.9, (4.2, 2.3))], low=7),
                dict(holes=[(32.5, 23.3, (3.6, 2.8))], bursts=[(40.6, 14.2, 3., 11), (26.5, 34.5, 2.6, 9)], low=7, fold=([(5.9, 14, 0), (35, 14, 6.7), (46, 14, 4.1), (46, 34.7, 0), (24, 34.7, 6.7), (5.9, 34.7, 0)], [(0, 1, 5), (1, 4, 5), (1, 2, 3), (1, 3, 4)])),
                dict(holes=[(-22, -20.8, (4, 1.6))], low=6.5)],
    'ruin': [dict(holes=[(-27, 25.2, (6, 3))], bursts=[(-38, 14.2, 5, 9), (-43.7, 20, 4, 9)], low=6, fold=([(-43.9, 14, 9.4), (-3.8, 14, 0), (-3.8, 34.7, 0), (-43.9, 34.7, 3)], [(0, 1, 3), (1, 2, 3)])),
             dict(holes=[(31, 23.8, (6.5, 3.6))], bursts=[(40.4, 14.2, 4.2, 11), (26.5, 34.5, 4.6, 7)], gaps=[(1, 21, 28)], low=6.5, fold=([(5.9, 14, 0), (35.5, 14, 7.4), (46, 14, 4.4), (46, 34.7, 0), (23.5, 34.7, 11), (9.9, 34.7, 2.2)], [(0, 1, 5), (1, 4, 5), (1, 2, 3), (1, 3, 4)])),
             dict(holes=[(-30, -23.4, (7.5, 3.4))], bites=[(-43.7, -33.5, 11, 3)], gaps=[(-1, -42.8, -32)], bursts=[(-24.3, -33.5, 3.8, 10)], low=6.5)]}

def boards(c): c.lay(c.all, WALL, .85); blotch(c, 1.05, .93); c.col = c.col * (.95 + .07 * ridges(c.t, 2.1))[:, None]; streaks(c, 18, .28)
def planking(c): boarding(WALL * V(1.1, 1.145, 1.12), 1.9, 5)(c); blotch(c, 1.05, .93); streaks(c, 18, .28)
def shoulder(c):
    """Silver sheet with its seams; towards the middle of the roof one sees the girder that carries it"""
    metal(SILVER)(c); joints(c, (5.5, c.x, .7), dark=.3, wide=.22); c.col = c.col * (1 + .1 * np.exp(-((((c.x - .7) % 5.5) - .55) / .3) ** 2))[:, None]
    inside = c.LN[:, 1] * np.sign(c.b) < -.6; up = c.c - 19.1; zigzag = np.abs(up - 2.1 * np.abs(c.a / 2.6 % 2 - 1)); c.lay(inside, GIRDER); c.lay(inside * .8 * np.maximum(step(.34, .16, zigzag), step(1.7, 1.9, up)), SILVER * .8)
def outwards(c, hut): x0, x1, y0, y1 = hut; return np.maximum(c.N[:, 0] * np.sign(c.x - (x0 + x1) / 2) * (np.minimum(c.x - x0, x1 - c.x) < 1.2), c.N[:, 1] * np.sign(c.y - (y0 + y1) / 2) * (np.minimum(c.y - y0, y1 - c.y) < 1.2))
def beside(c, hut, more=0.): x0, x1, y0, y1 = hut; return np.hypot(np.maximum(np.maximum(x0 - c.x, c.x - x1), 0), np.maximum(np.maximum(y0 - c.y, c.y - y1), 0)) - more          # how far a place lies beside a hut
def near_way(c, *path): p = flatly(path); return np.min([np.hypot(*(np.c_[c.x, c.y] - a - np.clip(((np.c_[c.x, c.y] - a) @ (e - a)) / ((e - a) @ (e - a)), 0, 1)[:, None] * (e - a)).T) for a, e in zip(p, p[1:])], 0)
def snow(c, much): c.lies += np.clip(much, 0, 1) - 1                     # where it lies on what is level: soft drifts at what stands there, little in the open

def paving(c):
    """Slabs of unlike size, worn and stained; between the doors and out to the edge ways of blue-grey plates that nearly touch; darker where men walk, dust at the foot of the walls, earth over the edge"""
    row = np.floor((c.y + 3.5) / 11.2); wide = 12 + 10 * chance(row, seed=5); u = (c.x - 30 * chance(row, seed=8)) / wide; col = np.floor(u); v = (c.y + 3.5) / 11.2 - row; split = chance(row, col, seed=3) > .55; half = np.floor(v * 2) * split
    e = np.minimum(np.minimum(u - col, 1 + col - u) * wide, np.minimum(np.minimum(v, 1 - v), np.where(split, np.abs(v - .5), 9)) * 11.2); c.lay(c.all, COURT, .9); c.col = c.col * (.88 + .24 * chance(row * 3 + half, col, seed=9))[:, None] * (1 - .46 * np.exp(-(e / .24) ** 2))[:, None]; blotch(c, 1.06, .9, .11, 6)
    on, e, first, tone, hue = (np.zeros(len(c.x)) for _ in range(5))
    for i, (x0, x1, y0, y1, way, long) in enumerate(WAYS):
        t, a, z = (c.x, x0, x1) if way == 'x' else (c.y, y0, y1); cuts = np.linspace(a, z, max(2, round((z - a) / long)) + 1); cuts[1:-1] += np.random.default_rng(i + 3).uniform(-1.1, 1.1, len(cuts) - 2); k = np.clip(np.searchsorted(cuts, t, 'right') - 1, 0, len(cuts) - 2); there = (c.x > x0) & (c.x < x1) & (c.y > y0) & (c.y < y1)
        for old, new in ((on, 1.), (e, np.minimum.reduce([t - cuts[k], cuts[k + 1] - t, c.y - y0 if way == 'x' else c.x - x0, y1 - c.y if way == 'x' else x1 - c.x])), (first, t - cuts[k]), (tone, chance(k + 0., k * 0. + i, seed=4)), (hue, chance(k + 0., k * 0. + i, seed=14))): old[:] = np.where(there, new, old)
    grain = cloud(c.P * V(1, .6, 1), .3, 19, 3) - .5; c.lay(on, PLATE); c.lies -= .3 * on; c.col = c.col * (1 + on * (.30 * tone - .15 + .34 * grain))[:, None] * (1 + (on * (hue - .5))[:, None] * V(-.05, .03, .09)); c.lay(on * step(.27, .13, e), rgb(54, 51, 47)); c.col = c.col * (1 + .24 * on * band(.3, .62, first, .08))[:, None]
    flat = c.P * V(1, 1, 0); stain, patch = cloud(flat, .045, 11, 3), cloud(flat, .11, 17, 3); walked = step(5.5, 1.5, near_way(c, (19.6, 11), (17, 1), (54, -1)) + 7 * (patch - .5)); walked = np.maximum(walked, step(5, 1.5, np.minimum(near_way(c, (-13.9, 11), (-9, 1), (17, 1)), near_way(c, (-13.9, -10), (-9, 1))) + 7 * (patch - .5)))
    c.col = c.col * (1 - .24 * step(.47, .62, stain) - .16 * step(.55, .66, patch) - .17 * walked)[:, None]; near = np.min([beside(c, h, 2) for h in (LEFT, RIGHT, FRONT)], 0); c.lay(.42 * step(3.4, .2, near + 3.4 * (patch - .4)), SAND * .84)
    edge = np.minimum(55 - np.abs(c.x), 44 - np.abs(c.y)); c.lay(.8 * step(.9, .3, edge - 1.9 * np.maximum(patch - .42, 0) * 3), EARTH); snow(c, .24 + 1.1 * np.maximum(step(5, 0, near + 7 * (stain - .5)), .8 * step(8, 1, edge + 9 * (stain - .5))) + .45 * step(.48, .62, stain) - .4 * walked)
def earth(state):
    """What lies against the slab, and over its edge: as pale as the ground round it, and snow and sand stay on it"""
    def skin(c): c.lay(c.all, EARTH, .95); blotch(c, 1.1, .9, .2, 6); c.lies += .6; state != 'whole' and (lambda k: (c.lay(.7 * k, SOOT * 1.2), np.subtract(c.lies, .55 * k, out=c.lies)))(step(.5, .62, cloud(c.P * V(1, 1, 0), .16, 7, 3)))
    return skin
EMBERS = {'damaged': [(-12, 4.5, 8.5, 6), (31, 8.5, 9, 6), (9, 8, 5, 6), (45.5, -5, 4, 7), (17, -41, 9, 4), (-36, 1, 7, 9)], 'ruin': [(-12, 4, 9, 7), (31, 8, 11, 6), (8, 9, 6, 8), (4, -14, 6, 5), (46, -6, 5, 8), (17, -41, 12, 4), (-37, 0, 8, 12)]}
def burnt_court(state):
    """Cinders along the edges of the slab, behind the fence and before the sandbags, at the foot of the walls, and where it has burnt on the court"""
    more = 1.12 if state == 'ruin' else 1.
    def skin(c):
        paving(c); gate = 3 * band(-13, 13, c.y, 2); edge = np.minimum.reduce([(c.y + 44) / 8.2, (c.x + 55) / 8, (44 - c.y) / 6.6, (55 - c.x) / 6.4 + gate]); foot = np.min([beside(c, h, 1.6) for h in (LEFT, RIGHT, FRONT)], 0) / 2.3; spots = np.min([np.hypot((c.x - x) / p, (c.y - y) / q) for x, y, p, q in EMBERS[state]], 0); k = ash(c, np.minimum.reduce([edge, np.maximum(foot, .45), spots]) / more); flat = c.P * V(1, 1, 0); out = np.minimum(55 - np.abs(c.x), 44 - np.abs(c.y))
        c.lies += .85 * k * step(.44, .57, cloud(flat, .13, 33, 3) + .2 * step(5, .5, out) * cloud(flat, .5, 8, 2))          # cold cinders lie under snow in patches, most of all at the edge
    return skin
def dirt(c): c.lay(c.all, rgb(112, 101, 84), .95); n = cloud(c.P, .45, 9, 3); c.col = c.col * (.72 + .6 * cloud(c.P, .9, 4, 2))[:, None]; c.lay(.8 * step(.44, .6, n), SOOT * 1.2); c.lies -= .5 * step(.44, .6, n); c.bare = c.all * .7
def wreck(b, at, r, high, n, seed):
    """What has come out of a wall: blocks and boards that lie loose over each other on a low mound of dirt"""
    b.heap((*at[:2], at[2] - .1), (r[0] * 1.05, r[1] * 1.05), high * .5, dirt, seed=seed, n=11, fine=.7); g = np.random.default_rng(seed + 60); spots = [[], []]
    for i in range(max(3, round(n * .6))): q, t = g.uniform(.1, 1.05), g.uniform(0, 2 * np.pi); M = put((at[0] + r[0] * q * math.cos(t), at[1] + r[1] * q * math.sin(t), at[2] + high * (.55 - .4 * q) + .35), turned(('x', g.uniform(-30, 30)), ('y', g.uniform(-24, 24)), ('z', g.uniform(0, 360)))); M[:3, :3] *= (g.uniform(.75, 1.25), g.uniform(.8, 1.2), 1); spots[i % 2].append(M)
    for i, places in enumerate(spots): b.share(solid([np.c_[np.array([(-2.3, -.8), (1.6, -.8), (2.3, -.2), (1.9, .8), (-1.9, .8)]), np.full(5, z)] for z in (-.15, .15)], 0), lambda c, i=i: (planks(WALL * (.86, .6)[i], .8)(c), c.lay(.85 * step(.5, .6, cloud(c.L, .6, 3 + i, 2) + .03 * c.a), SOOT), np.subtract(c.lies, .4, out=c.lies)), places, fine=1.1)
    b.chunks((*at[:2], at[2] + .1), (r[0] * .95, r[1] * .95), n, (1., 3.3), lambda c: (plaster(WALL * (.62 + .3 * (seed % 2)))(c), c.lay(.8 * step(.48, .6, cloud(c.L, 1.3, 3, 2)), SOOT), np.subtract(c.lies, .3, out=c.lies)), high=high * .7, seed=seed + 9)

def sashes(b, places):
    """The windows: a thick pale frame that stands out of the wall, a bar across its middle, a blind behind the upper half. All of them are one piece. Where it has burnt they are black, and the frame is scorched."""
    w, h, f = 2.75, 5.4, .58; loop = flatly([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]); big = loop + np.sign(loop - loop.mean(0)) * f; F = put((0, 0, .42))
    def skin(c):
        frame = c.c > .15; v = c.b / h; bar = step(.34, .24, np.abs(c.b - h * .5)) * ~frame; blind = step(.5, .56, v) * ~frame * step(.16, .3, np.minimum(np.abs(c.a + w / 2), np.abs(w / 2 - c.a))); inner = ~frame * np.exp(-np.minimum(np.minimum(c.a + w / 2, w / 2 - c.a), h - c.b) / .22)
        c.lay(c.all, rgb(44, 42, 48)); c.lay(.5 * ~frame * step(-.5, 2.4, c.a + 2.6 * (.5 - v)), rgb(92, 92, 98)); c.rough = np.where(frame, .8, .35)
        if b.hurt: soot = step(.42, .6, cloud(c.L, .55, 3, 3) + .06 * (v - .5)); c.lay(~frame, DARK * .5); c.lay(.6 * blind * step(.2, -.1, c.a + .7 * v - .4), CHARRED * 1.3); c.lay(np.maximum(frame, bar), mix(FRAME * .72, SOOT * 1.3, soot)); c.lies -= 1; return
        c.lay(blind, rgb(168, 156, 150)); c.col = c.col * (1 - .1 * blind * ridges(c.b, .6) - .45 * inner)[:, None]; c.lay(np.maximum(frame, bar), FRAME); c.lies -= 1; c.glow = c.glow + EVENING * np.where(frame, 0, np.where(bar > .5, .07, .76 + .16 * v))[:, None] * V(1, .98, .84)
    b.share([panel(F, big, [loop]), rim(F, big, .55), rim(F, loop, .36, False), panel(put((0, 0, .06)), loop)], skin, places, fine=2.2)
def leaf(c, u, v):
    """A dark green door of two panels; the lamp of its porch shines on it"""
    q = np.minimum(np.maximum(np.abs(u - 2.35) - 1.45, np.abs(v - 3.2) - 2.1), np.maximum(np.abs(u - 2.35) - 1.45, np.abs(v - 8.4) - 2.4)); e = np.minimum(np.minimum(u, 4.7 - u), 11.7 - v); c.lay(c.all, rgb(88, 116, 84), .6); c.col = c.col * (1 - .22 * step(.1, -.1, q) + .22 * np.exp(-((q - .16) / .13) ** 2) - .45 * np.exp(-((q + .1) / .14) ** 2))[:, None]
    c.lay(.9 * step(.3, .14, e), DARK * .6); c.lay(.8 * step(.45, .2, v), DARK * .6); c.lay(step(.34, .22, np.hypot(u - .95, v - 5.8)), SILVER); c.lies -= 1; c.glow = c.glow + EVENING * (.26 * np.exp(-((11.7 - v) / 6) ** 2) * step(.14, .3, e))[:, None]
def porch(b, x, e, s, paint):
    """The box in which a door stands back from its face: a cheek as high as the door at both its sides"""
    at = box(x - 3.05, x + 3.05, *((e - 2.4, e + .6) if s < 0 else (e - .6, e + 2.4))); b.walls(at, (-.5, 13.2), .7, [opening(0 if s < 0 else 2, 3.05, 4.7, .35, 12.05, fill=leaf if not b.hurt else lambda c, u, v: (leaf(c, u, v), c.lay(.9 * step(.45, .6, cloud(c.P, .35, 8, 3)), SOOT), np.multiply(c.glow, 0, out=c.glow)), deep=1.)], paint=paint, w=.2); b.floor(at, 13.16, paint, fine=.6)
def drain(b, x, s, y):
    """The pipe that runs aslant over an end wall, from a box below the eaves to its bent pale foot. x: the wall, s: to which side it looks, y: where the box hangs"""
    p = lambda out, v, z: (x + s * out, y + v, z); old = lambda c: c.lay(.85 * b.hurt * step(.52, .62, cloud(c.P, .35, 6, 3)), SOOT)
    b.box(tuple(sorted((x - s * .1, x + s * 1.1))), (y - 1.15, y + 1.15), (17.1, 17.9), lambda c: (metal(rgb(150, 140, 116))(c), old(c)), w=.12); b.pipe([p(.55, 0, 17.1), p(.55, 0, 13.1), p(.85, -12.8, 9), p(.95, -12.9, 5.9), p(2.4, -12.9, 4.7), p(2.9, -12.9, .5)], .46, lambda c: (metal(rgb(146, 148, 116))(c), c.lay(step(y - 12.3, y - 12.6, c.y), rgb(216, 212, 198)), old(c), np.subtract(c.lies, .5, out=c.lies)), flanges=False)

def awning(b, x, e, s, how, sooty):
    """The roof of sheet over a door, on two posts. how: `stands`, `torn` (by its one end it still hangs on the wall, the other has come down, black) or `fallen` (it lies before the door), or where it was thrown: (x, y, z, turned how far)"""
    post = POST if not b.hurt else CHARRED; sheet = lambda c: (metal(OLIVE)(c), joints(c, (2.3, c.a, 0), dark=.25)); foot = lambda k: (x + k, e + s * 5.7, 0)
    if how == 'stands': b.bar((x - 4.6, e, 0), (x + 4.6, e, 0), [(s * q, z) for q, z in ((.2, 16.9), (6.3, 13.2), (6.3, 12.5), (.2, 16.2))], sooty(lambda c: (metal(OLIVE)(c), joints(c, (2.3, c.x - x, 0), dark=.25)))); b.rods([(foot(k), (x + k, e + s * 5.7, 13)) for k in (-3.9, 3.9)], .38, post, 6); return
    def burnt(at, wide): return lambda c: (sheet(c), np.multiply(c.col, .92, out=c.col), np.subtract(c.lies, .45 if how != 'torn' else 0, out=c.lies), (lambda k: (c.lay(.94 * k, SOOT * 1.1), np.subtract(c.lies, .6 * k, out=c.lies)))(step(wide, wide * .5, np.abs(c.a - at) + 4.5 * (cloud(c.P, .5, 5, 3) - .5))))
    def piece(outline, M, at, wide): b.add(solid([np.c_[flatly(outline), np.full(len(outline), z)] for z in (-.25, .25)], .08), burnt(at, wide), M, fine=1.3)          # black where it is torn, as far as `wide` from there
    if how == 'torn':
        hang = lambda down, *turns: put((x, e + s * .2, 16.6), turned(('x', -down), ('z', 0 if s > 0 else 180), *turns)); flip = lambda o: flatly(o) * (s, 1) if s > 0 else (flatly(o) * (-1, 1))[::-1]
        piece(flip([(-4.6, 0), (2.3, 0), (1.3, 1.3), (2, 2.3), (.3, 3.4), (1.2, 4.7), (-.5, 5.6), (-.1, 7.1), (-4.6, 7.1)]), hang(31), s * 1.2, 2.3); piece(flip([(2.9, 0), (4.6, 0), (4.6, 7), (3.5, 7.4), (3.1, 6.1), (1.6, 6.6), (2.2, 4.4), (1.3, 3.2), (2.6, 1.8)]), hang(64, ('z', 7)), s * 1.8, 3.2)
        b.rods([(foot(-3.9), (x - 4.7, e + s * 5.9, 12.8)), (foot(3.9), (x + 6, e + s * 8.6, 8.8))], .38, post, 6); b.rods([((x + k, e + s * .2, 16.3), (x + k + .5, e + s * (5.9 - .5 * k), 12.9 - 1.1 * k)) for k in (.6, 2.3)], .2, CHARRED, 4); return
    x, y, z, turn = (x, e + s * 7.6, 1.5, 8) if how == 'fallen' else how; M = put((x, y, z), turned(('z', turn))); tilt = (17, -9) if how == 'fallen' else (9, 6)
    piece([(-4.7, -3.6), (.4, -3.6), (1.3, -1.9), (.2, -.4), (.9, 1.2), (-.3, 3.5), (-4.7, 3.5)], M @ put((0, 0, .2), turned(('x', tilt[0]), ('y', -tilt[1]))), .8, 2.9); piece([(.9, -3.6), (4.6, -3), (4.7, 3.5), (.4, 3.5), (1.5, 1), (.7, -.4), (1.8, -1.8)], M @ put((0, 0, -.1), turned(('x', -tilt[0] * .6), ('y', tilt[1] * 1.5))), 1.2, 3.4)
    b.rods([(v_lean(M, V(*p)), v_lean(M, V(*q))) for p, q in (((-6, 4.8, -z + .9), (5.6, 2.6, .9)), ((3.4, -5.2, -z + .8), (6.9, 5.4, -z + 1.)))], .36, CHARRED, 6)

def hut(b, place, door_at, south, things, entrance=None, drains=(), roofed='stands', bites=(), holes=(), gaps=(), bursts=(), fold=None, low=7):
    """door_at: where its door is along X; south: it looks towards -Y; entrance: a second one, shut; things(b): what stands on its roof; drains: at which of its ends (1, -1) a pipe comes down; roofed: how the awning over its door is. The rest: see WOUNDS."""
    x0, x1, y0, y1 = place; y, near, far = (y0 + y1) / 2, 0 if south else 2, 2 if south else 0; at = lambda side, q: q - x0 if side == 0 else x1 - q; g = 3.1; X0, X1, Y0, Y1 = x0 - 2, x1 + 2, y0 - 2, y1 + 2; since = b.now(); ruin = b.state == 'ruin'
    doors = [door_at] + ([entrance] if entrance else []); panes = [(side, q) for side, row in zip((near, far), WINDOWS[place]) for q in row if all(math.hypot(q - h[0], (y1 if side else y0) - h[1]) > h[2] * 1.15 for h in bites)]
    # Soot: over windows that burnt out, over doors, at each corner that has been hit
    fires = [(q, y0 if side == 0 else y1, 11, 1.9) for i, (side, q) in enumerate(panes) if i % 3 != 2] + [(q, y0 if south else y1, 11, 3) for q in doors] + [(x, v, h * .5, w * 1.5) for x, v, w, h in bursts] + [(x, v, 9, 3.4) for x, v in ((x0, y - 4), (x0, y0), (x1, y1))] + [(x1, y + 3, 1, 3.6, 11), (x1, y - 5, 0, 3, 8), (x1, y - 1, 15, 2.2, 21)] + [(x1 - 6, y0, 6, 3)] * ruin
    def sooty(paint, much=1., high=low):
        if not b.hurt: return paint if callable(paint) else men.plain(paint)
        return lambda c: ((paint if callable(paint) else men.plain(paint))(c), scorch(c, high, fires, much, int(abs(x0 + y0))))
    def torn(c):
        """The boards, black where the wall has burst"""
        planking(c); wild = cloud(c.P, .5, 31, 3) - .5
        for u, v, w, high in bursts: d = np.where(abs(u - x0) < 1, np.abs(c.y - v), np.abs(c.x - u)) + 9 * (np.maximum(np.abs(c.x - u) - 9, 0) + (np.abs(c.y - v) > (9 if min(abs(u - x0), abs(u - x1)) < 1 else 1.5))); k = d / (w * np.clip(1.15 - c.z / high * .8, .12, 1.2)) + 1.5 * wild; c.lay(.8 * band(1., 1.35, k, .05) * (c.z < high + 5), WALL * .9); c.lay(step(1.05, .9, k) * step(high + 5, high + 2, c.z), DARK * .5)
    def strip(c):
        """The army's colour on what looks outwards; seen from the other side, across the roof, it is grey steel"""
        metal(rgb(128, 126, 118))(c); out = step(.25, .45, outwards(c, place)); c.col = mix(c.col, ARMY * 1.18, out); c.team = np.maximum(c.team, out); c.lies -= out
    def roofing(c):
        concrete(WELL, (9.9, 30))(c); wild = cloud(c.P * V(1, 1, 0), .13, 23, 3); q = 4.9 - np.abs(c.y - y); end = np.minimum(c.x - x0, x1 - c.x); snow(c, .05 + 1.15 * np.maximum(step(3.4, .4, q + 5 * (wild - .45)), step(4, .8, end + 6 * (wild - .45))))
        if holes: far = np.min([np.hypot((c.x - u) / (r[0] * 1.9), (c.y - v) / (r[1] * 2.1)) for u, v, r in holes], 0); ash(c, far * (.8 if ruin else 1), 11); c.lay(.75 * np.exp(-(c.edge / .45) ** 2) * (far < 1.2), WALL * .85)
        if fold: [(lambda d: (c.lay(.9 * step(.5, .25, d), DARK * .6), c.lay(.45 * band(.5, .95, d, .1), WALL * .8)))(np.abs((np.c_[c.x, c.y] - a) @ n + 2.4 * (cloud(c.P, .5, 3, 3) - .5)) + 9 * (abs(n[0]) < .6)) for a, n in folded(*fold)[1]]
    foot = [(door_at + g, Y0), (X1, Y0), (X1, Y1), (X0, Y1), (X0, Y0), (door_at - g, Y0)] if south else [(door_at - g, Y1), (X0, Y1), (X0, Y0), (X1, Y0), (X1, Y1), (door_at + g, Y1)]
    b.walls(foot, (-2.5, 5.1), 2.6, closed=False, lean=.9, bites=[(u, v, r, 2.) for u, v, r, h in bites if h < 5], paint=sooty(lambda c: (concrete(FOOT * V(1.17, 1.19, 1.24), (11, 9), 5)(c), np.add(c.lies, .5 * step(.5, .8, c.N[:, 2]), out=c.lies)), .85))
    b.walls(box(x0, x1, y0, y1), (-.5, 18.6), 1.1, (), bites, paint=sooty(torn, .88 if ruin else 1), inside=CHARRED)
    sashes(b, [put((q, y1 if side else y0, 6.9), np.array([(-1., 0, 0), (0, 0, 1), (0, 1, 0)] if side else [(1., 0, 0), (0, 0, 1), (0, -1, 0)]).T) for side, q in panes]); e, s = (y0, -1) if south else (y1, 1); [porch(b, q, e, s, sooty(concrete(WALL * .92, None, 14), .8)) for q in doors]; [drain(b, x1 if k > 0 else x0, k, y0 + (17.6 if south else 16)) for k in drains]
    if holes or bites or fold:                                           # inside: a dark floor, what fell down, and the beams of the roof
        b.floor(box(x0 + 1, x1 - 1, y0 + 1, y1 - 1), .6, CHARRED * .8); beams = [x for x in np.linspace(x0 + 4, x1 - 4, 8) if any(abs(x - h[0]) < h[2][0] * 1.4 for h in holes) or any(abs(x - q[0]) < q[2] * 1.2 for q in bites)]; b.share(solid([[(x, y_, z) for x, z in ((-.45, 17), (.45, 17), (.45, 18), (-.45, 18))] for y_ in (y0 + 1, y1 - 1)], .15), CHARRED * 1.3, [put((x, 0, 0)) for x in beams], fine=.5)
        for i, (u, v, (r, q)) in enumerate(holes): b.heap((u, v, .5), (r * .9, q * 1.3), 4, dirt, seed=i, n=10, fine=.5)
    b.roof(box(x0 - .1, x1 + .1, y0 - .1, y1 + .1), 18.9, .55, .4, .85, bites, [ragged(u, v, r, i + 3, 13) for i, (u, v, r) in enumerate(holes)], roofing, sooty(strip, .5), lean=.5)
    for k in (1, -1):
        cuts = sorted([(a, e_) for k_, a, e_ in gaps if k_ == k]); ends = [x0 + .9] + [q for c in cuts for q in c] + [x1 - .9]
        for i, (a, e_) in enumerate(zip(ends[::2], ends[1::2])):
            if e_ - a > 1: b.bar((a, y, -1.2 * (i > 0)), (e_, y, -1.2 * (i < len(cuts))), [(k * q, z) for q, z in ((9.5, 18.9), (8.9, 20), (7.5, 20.9), (5.2, 21.3), (4.8, 19))], sooty(shoulder, .62))
    things(b)
    # The awning over the door, and the lamp under it
    awning(b, door_at, e, s, roofed, sooty)
    if not b.hurt: b.box((door_at - .9, door_at + .9), (e + s * 3 - .5, e + s * 3 + .5), (13, 13.6), lambda c: (c.lay(c.all, POST), c.__dict__.update(glow=c.glow + LAMP * (c.N[:, 2] < .5)[:, None])), w=.12)
    b.casts(box(x0 + .4, x1 - .4, y0 + .4, y1 - .4), (-1, 20.4))
    if fold: b.sink(since, folded(*fold), LOW, EAVES)

def painted(state):
    """The board of the camp: the made-up crest of America's command center, in every army's colour the same. Where it has burnt fire has gone over it from one side only, and one still reads its middle."""
    def skin(c):
        from buildings.command_usa_parts import crest                     # it has the walls of this file, so not before this file is there
        planks(rgb(112, 104, 76), 1.9, level=False)(c); on, held = 1. * (np.abs(c.LN[:, 1]) > .5), c.glow; crest(c, on, -c.a * np.sign(c.LN[:, 1]), c.c - .45, 4.6); c.col = np.clip(c.col * (1 + .22 * on)[:, None], 0, 1); c.glow = held + .3 * (c.glow - held); c.lies -= on
        if state != 'whole': far = c.a + .35 * c.c + 5. * (cloud(c.P * V(1, 1, .5), .45, 9, 4) - .5); low = {'damaged': 2.6, 'ruin': 1.7}[state]; k = step(low - 1, low + .5, far); c.col = c.col * (1 - .3 * step(low - 4, low, far))[:, None]; c.lay(.95 * k, SOOT); c.glow = c.glow * 0
    return skin
def shield(c):
    """The unit's own sign, made up: the army's colour on a shield, a gold star in it"""
    planks(rgb(112, 104, 76), 1.9, level=False)(c); x, z = c.a * 1.14, c.c * 1.14 - .35; r, a = np.hypot(x, z - .9), np.arctan2(x, z - .9); on = np.abs(c.LN[:, 1]) > .5; d = np.maximum(np.maximum(np.abs(x) - 3.6, z - 3.9), np.abs(x) * .8 - z * .6 - 3.1); c.lay(on * step(.45, .3, d), rgb(226, 214, 176)); m = on * step(-.15, -.3, d); c.col = mix(c.col, ARMY, m); c.team = np.maximum(c.team, m)
    w = np.abs((a * 5 / (2 * np.pi) + .5) % 1 - .5) * 2; star = on * step(.12, -.12, r - (2.5 - 1.55 * w)); c.lay(star, rgb(240, 200, 84)); c.team = c.team * (1 - star)

def fallen(b, at, long, *turns):
    """A piece of a shoulder that has come down"""
    b.bar((-long / 2, 0, 0), (long / 2, 0, 0), [(2.4, -.2), (2, .9), (.6, 1.8), (-1.5, 2.2), (-1.9, -.2)], lambda c: (metal(SILVER * .7, rust=.5)(c), c.lay(.9 * step(.42, .55, cloud(c.P, .3, 4, 3)), SOOT)), at=put(at, turned(*turns)))

def plate(c):
    """One of the five of the passage's roof: pale sheet in a dark frame"""
    metal(rgb(196, 184, 156), 5)(c); e = np.minimum(4.6 - np.abs(c.a), 2.66 - np.abs(c.b)); c.col = c.col * (1 - .2 * band(.5, .95, e, .1))[:, None]; c.lay(.92 * step(.56, .44, e), rgb(84, 76, 62)); c.lay((c.LN[:, 2] < .5) * .7, rgb(84, 76, 62))
def passage(b):
    """A covered way between the two huts on the left. When it is hit the plates hang from both of them and are torn apart in the middle."""
    down = {'whole': [], 'damaged': [(12.9, 13.9, (-34, -30, -20), 1), (-12.1, 13.9, (-44, -24), -1)], 'ruin': [(12.9, 9.2, (-52, -28, -8), 1)]}[b.state]; X = (-41, -32.2); skin = plate if not b.hurt else lambda c: (plate(c), c.lay(.85 * step(.5, .64, cloud(c.P, .2, 6, 3)), SOOT), np.multiply(c.col, .96, out=c.col), np.subtract(c.lies, .4, out=c.lies)); slab = lambda: solid([[(x, y, z) for x, y in ((4.6, -2.66), (4.6, 2.66), (-4.6, 2.66), (-4.6, -2.66))] for z in (-.5, 0)], .12)
    if not down: b.share(slab(), skin, [put((PASSAGE, .5 + 5.32 * i, 14.1)) for i in range(-2, 3)], fine=1.2); b.rods([((x, y, 0), (x, y, 13.6)) for x in X for y in (-7.7, .3, 8.2)], .42, POST, 6); [b.bar((x, -12.8, 13.1), (x, 13.8, 13.1), [(-.35, 0), (.35, 0), (.35, .9), (-.35, .9)], rgb(84, 76, 62), fine=.5) for x in X]; b.casts(box(-41.1, -32.1, -12.6, 13.6), (13.3, 13.9)); return
    for y, z, angles, s in down:
        for i, a in enumerate(angles):
            r = math.radians(a); d = V(0, -s * math.cos(r), math.sin(r)); mid = V(PASSAGE + .4 * i, y, z) + d * 2.66; M = put(mid, turned(('x', -s * a), ('z', 3 * i * s))); b.add(slab(), skin, M, fine=1.2); y, z = (V(0, y, z) + d * 5.4)[1:]; b.casts(box(mid[0] - 4.4, mid[0] + 4.4, mid[1] - 1.9, mid[1] + 1.9), (mid[2] - .5, mid[2] - .2))
    b.rods([((-41, 8.2, 0), (-40.4, 7.6, 9)), ((-32.2, 8.2, 0), (-32.9, 7, 8.6)), ((-32.2, -7.7, 0), (-31.6, -9.4, 9.5))][:1 if b.state == 'ruin' else 3] + [((-41, -7.7, .6), (-30, -3, 1.2)), ((-38, 4, .6), (-28, 8, 1.6))], .42, CHARRED, 6)
    if b.state == 'ruin': [b.add(slab(), skin, put(at, turned(*t)), fine=1.2) for at, t in (((-37, -8.6, 1), (('x', 9), ('z', 14))), ((-31.5, -5.6, 1.5), (('y', -14), ('z', -32))))]

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(planking, state, HIDDEN[state].split(), pages=2); b.look |= {'whole': dict(bright=.94), 'damaged': dict(bright=1.06, dusty=.3), 'ruin': dict(bright=1.1, dusty=.3)}[state]; b.wiring = dict(mesh=5, thick=.1, colour=rgb(216, 218, 212)) if not hurt else dict(mesh=4, thick=.1, colour=rgb(104, 101, 97))
    if hurt: b.quality = (78, 70)
    b.slab(box(-55.2, 55.2, -44.1, 44.1), .35, 3, paving if not hurt else burnt_court(state), bank=1.5, earth=earth(state), fine=.8)
    # On the roofs: fans, pale air ducts, boxes
    z = 18.8; duct, grey = lambda c: (metal(SILVER * .94)(c), joints(c, (3.9, c.x, 0), dark=.3), c.lay(.85 * hurt * step(.5, .62, cloud(c.P, .2, 8, 3)), SOOT)), lambda c: (metal(rgb(150, 152, 148) * (.8 if hurt else 1))(c), c.lay(.8 * hurt * step(.52, .64, cloud(c.P, .25, 5, 3)), SOOT))
    def fan(x, y, name): b.box((x - 2.7, x + 2.7), (y - 2.7, y + 2.7), (z - 1, z + 1), grey); b.fan((x, y, z + 1), 2, name, grey, high=1.5)
    def grate(c): grey(c); up = c.LN[:, 2] > .9; c.lay(up, SILVER * .96, .8); hole = up * step(.1, -.1, np.maximum(np.abs(c.a) - 3.9, np.abs(c.b) - 1.75)) * step(.3, .62, ridges(c.a, 1.56)); c.lay(.95 * hole, DARK); c.lies -= .9 * hole
    def front(b): fan(-10.7, -24.4, 'FAN09'); b.vent((-40, -24.8, z), (3.4, 3, 2.4), 0, grey) if not ruin else None; b.vent((-34.4, -24.3, z), (3, 3.6, 2.4), 0, grey) if not ruin else None; b.box((-32.8 if not ruin else -21, -13.6), (-25.4, -23.3), (z, z + 1.8), duct)
    def left(b): fan(-39.6, 25.3, None if ruin else 'FAN10'); b.box((-36 if not ruin else -19.5, -16 if not ruin else -7), (20.4, 22.4), (z, z + 1.8), duct); b.box((-32.5, -25.5), (26.6, 28.4), (z, z + 1.8), grey) if not hurt else None; b.vent((-10.4, 26.7, z), (3, 3.6, 2.4), 0, grey)
    def right(b): fan(41.4, 25.5, None if hurt else 'FAN11'); b.vent((12.3, 26.7, z) if not hurt else (20, 27, z), (3, 3.6, 2.4), 0 if not hurt else 24, grey); b.box((-4.5, 4.5), (-2.4, 2.4), (-.3, 1.2), grate, at=[put((23.3, 24.2, z))] if not hurt else [put((22.6, 22.2, z), turned(('z', -9)))])
    roofed = dict(whole=('stands',) * 3, damaged=('stands', 'torn', 'stands'), ruin=((-14.2, 1.4, 1.2, 172), 'fallen', 'stands'))[state]
    for place, door_at, south, things, entrance, drains, how, wounds in zip((LEFT, RIGHT, FRONT), (-13.9, 19.6, -13.9), (True, True, False), (left, right, front), (PASSAGE, None, PASSAGE), ((), (1,), (1, -1)), roofed, WOUNDS[state]): hut(b, place, door_at, south, things, entrance, drains, how, **wounds)
    passage(b)
    # The drill yard: sandbags round its corner, the flag on its base, the shield
    b.bagwall([(5.2, -38.7), (48.6, -38.7), (48.6, -15.9)], 3, .3, high=1.05, paint=rgb(182, 168, 128) * (1 if not hurt else .74), loose=0 if not hurt else 4, sag=[(26.5, -38.7, 5, 2.4), (48.6, -21, 4, 1.3)] if ruin else [(30, -38.7, 3.4, 1.2)] if hurt else [])
    b.stack([(38.4 + 6.3 * math.cos(a), -28.5 + 6.3 * math.sin(a)) for a in np.radians(np.arange(6) * 60 + 30)], [(-1, 0), (1.7, 0), (2, .3)], lambda c: (concrete(rgb(176, 172, 160) * (.75 if hurt else 1), None)(c), c.lay(.9 * step(1., 1.5, c.edge) * (c.N[:, 2] > .9), COURT * .9), ash(c, np.hypot(c.x - 41, c.y + 31) / 6, 3) if hurt else None)); b.mast((38.3, -28.7, 1.4), 47, .5, rgb(176, 178, 176))
    b.flag({'HOUSECOLOR04': (38.25, -28.74, 43.02), 'HOUSECOLOR05': (42.79, -28.6, 41.72), 'HOUSECOLOR06': (46.69, -29.43, 41.06), None: (50.2, -29.9, 41.1)}, 7.4)
    b.on('body', lean=put((20, -32.4, 0), turned(('x', -24 if ruin else -9), ('y', 7 if ruin else 0))) @ put((-20, 32.4, 0)) if hurt else None); charred = lambda paint, n: paint if not hurt else lambda c: (paint(c), c.lay(.92 * step(.3, .6, cloud(c.P * V(1, 1, .3), .5, n, 3) + .1 * (c.x - 19.5) - .03 * (c.z - 8)), SOOT))
    for x in (14.5, 25.7): b.box((x - 1.1, x + 1.1), (-33.5, -31.3), (-.5, 13.8), charred(planks(OLIVE * .95, 2.2, level=False), 7), top=.15)
    b.box((15.4, 24.8), (-32.8, -32), (2.2, 12.3), painted(state), fine=2.2); b.on('body')
    # The fence turns at both its ends and runs to the walls
    way = [(-6.7, -34.8), (-6.7, -43), (-54.3, -43), (-54.3, 43), (54.3, 43), (54.3, 17.6), (46.8, 17.6)]
    if not hurt: b.fence([(*p, 0) for p in way], 12, 9, rgb(150, 152, 148), r=.3); b.rods([((*p, 0), (*p, 12.9)) for p in way], .62, rgb(206, 206, 198), 7)
    else:
        b.trampled(way, 11.8, [(2, 3, .8), (17, 4, .6), (56, 4, .95), (91, 4, .5), (141, 8, .92), (249, 7, .9), (279, 5, .8)] if ruin else [(3, 5, .92), (19, 5, .85), (56, 6, 1.), (92, 7, .72), (142, 10, 1.), (197, 5, .5), (246, 9, 1.), (277, 8, .95)], CHARRED * 1.2, seed=4 if ruin else 2, gap=4.2, most=1.5, gone=((28, 37), (110, 121), (206, 216)) if ruin else ((30, 35), (206, 212)))
        b.rods([((*p, 0), (p[0] + k, p[1] - k, h)) for p, k, h in zip(way, (.4, 1.4, 1.2, 1.6, -1.7, -1.9, .3), (12, 12, 11.6, 12, 9, 11.8, 11))], .5, CHARRED * 1.4, 6)
    way = lambda at: np.cross(at[..., :1, :1, :] * 0 + (0, 0, 1), at[..., :1, :1, :] - at[..., :1, 1:, :]); b.wires = [(part, at, np.broadcast_to(unit(unit(way(at)) + (0, 0, .2)), at.shape), uv) for part, at, _, uv in b.wires]          # it looks outwards, or sand and snow would lie on it
    # What has fallen
    if hurt:
        heaps = [((39.6, 9.4, .3), (6.2, 3.2), 2.2), ((26.5, 38.9, .3), (5, 2.6), 1.6)] + [((-43, 10.8, .3), (6, 3), 2.4), ((-48.6, 20, .3), (3, 6), 1.9), ((-45.5, -36, .3), (7.5, 5.5), 3.2), ((-24.3, -37.6, .3), (6, 2.6), 1.7), ((49.3, 22, .3), (2.8, 5), 1.7)] * ruin
        for i, (at, r, high) in enumerate(heaps): wreck(b, at, r, high, 7 if i > 1 else 10, i)
        inside = lambda x, y: any(h[0] - 2.5 < x < h[1] + 2.5 and h[2] - 2.5 < y < h[3] + 2.5 for h in (LEFT, RIGHT, FRONT)); tones = (WALL * .62, rgb(92, 90, 88), SOOT * 1.3, rgb(112, 88, 66)); [b.litter((x, y, .35), r, n, (1, 2.6), tones, seed=i, free=inside) for i, (x, y, r, n) in enumerate([(28, 7, (12, 5), 14), (-20, -40, (26, 3.4), 14), (-10, 3, (9, 7), 9), (20, 39, (28, 4), 12)] + [(6, -6, (16, 12), 16), (30, -12, (18, 10), 9), (-46, 2, (7, 14), 10)] * ruin)]
        fallen(b, (33, 9, 1.4), 7, ('x', -50), ('z', 14)); b.bent([(40.5, 14, 9), (26.5, 34.8, 8)], 2, 2.4)
    if ruin:                                                             # torn off and thrown over the edge of the slab
        dark = (rgb(70, 68, 66), rgb(122, 112, 94), SOOT * 1.2, rgb(88, 74, 60)); [b.litter((x, y, .1), r, n, (1.2, 4), dark, seed=40 + i, flat=14, thick=.25, free=lambda x, y: abs(x) < 55 and abs(y) < 44) for i, (x, y, r, n) in enumerate(((-35, 48, (13, 11), 11), (16, 49, (14, 12), 11), (61, 0, (10, 12), 11), (-2, -52, (11, 11), 11), (-57, -48, (14, 13), 13), (-61, 22, (11, 10), 10)))]
        b.rods([((x, y, .4), (x + l * math.cos(t), y + l * math.sin(t), .8)) for x, y, l, t in ((57.5, -6, 7, .7), (-6, -50, 8, -.5), (-64, 18, 7, 1.2), (12, 49, 6, .3), (-58, -46, 6, 2.6), (8, -14, 7, 1))], .32, CHARRED, 5)
        fallen(b, (-43.5, 10, 2.2), 11, ('x', -35), ('z', 26)); fallen(b, (-44, -38, 2), 9, ('x', 60), ('y', 8), ('z', -24)); b.bent([(-43, -24, 6), (-34, -33, 6), (26, 34.8, 6), (40, 14, 8)], 2, 2.6)
    b.casts(box(38, 38.6, -29, -28.4), (0, 48)); ruin or b.casts(box(14, 26.2, -32.7, -32.1), (0, 13)); [b.casts(box(x - 4, x + 4, *y), (13.4, 14)) for (x, y), how in zip(((-13.9, (8.6, 13.9)), (19.6, (8.6, 13.9)), (-13.9, (-12.9, -7.6))), roofed) if how == 'stands']
    return b
