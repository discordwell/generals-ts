# America's barracks: three long huts round a paved court, each with two silver shoulders along its roof and a strip of the army's colour below them; a covered passage between the two on the left; in the open corner the drill yard behind a breastwork of sandbags, with the flag and the unit's shield.
from buildings.kit import *

REPLACES = {s: [f'abbarracks_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
# What goes of the game's beside all that is solid. Its lamps by night stay.
HIDDEN = {'whole': 'FENCE LINE01', 'damaged': 'FAN11 FENCE LINE01 ' + ' '.join(f'RUNWAYLIGHT{i:02}' for i in (1, 3, 4, 5, 6, 7, 8, 9, 10)), 'ruin': 'FAN10 FAN11 FENCE LINE01 PLANE13'}
SAND, WALL, FOOT, STONE, WELL = rgb(190, 178, 148), rgb(234, 222, 192), rgb(182, 166, 132), rgb(168, 166, 168), rgb(94, 86, 70)
SILVER, OLIVE, POST = rgb(196, 198, 194), rgb(132, 128, 84), rgb(116, 112, 98)
COURT, PLATE, GIRDER, FRAME, EVENING, CHARRED = rgb(196, 179, 143), rgb(150, 152, 157), rgb(74, 74, 72), rgb(214, 208, 190), rgb(255, 238, 158), rgb(66, 61, 55)
LEFT, RIGHT, FRONT = (-43.7, -4, 14.2, 34.5), (6, 45.8, 14.2, 34.5), (-43.7, -4, -33.5, -13.2)      # the huts, from and to along X and Y: behind on the left and on the right, where the men come out, and the one in front
LOW, EAVES, PASSAGE = 5.2, 18.2, -36.6                                   # the top of a hut's foot, where its roof begins; the passage lies here along X
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

# What each hut has suffered. fold: how its roof has come down (`folded`); holes in the roof: (x, y, (radius along x, along y)); bites: where its walls are broken down, (x, y, radius, height); gaps: (side 1 or -1, from, to), where a shoulder is broken out; bursts: where a wall is torn open, (x, y, half its width, how high); low: so high the soot goes up from the ground
WOUNDS = {
    'whole': [{}, {}, {}],
    'damaged': [dict(holes=[(-21, 24.9, (4.2, 2.3))], low=7),
                dict(holes=[(32.5, 23.3, (3.6, 2.8))], bursts=[(34.4, 14.2, 3.4, 11), (24.5, 34.5, 2.6, 9)], low=7, fold=([(5.9, 14, 0), (35, 14, 6.7), (46, 14, 4.1), (46, 34.7, 0), (24, 34.7, 6.7), (5.9, 34.7, 0)], [(0, 1, 5), (1, 4, 5), (1, 2, 3), (1, 3, 4)])),
                dict(holes=[(-22, -20.8, (4, 1.6))], low=6.5)],
    'ruin': [dict(holes=[(-27, 25.2, (6, 3))], bursts=[(-38, 14.2, 5, 9), (-43.7, 20, 4, 9)], low=6, fold=([(-43.9, 14, 9.4), (-3.8, 14, 0), (-3.8, 34.7, 0), (-43.9, 34.7, 3)], [(0, 1, 3), (1, 2, 3)])),
             dict(holes=[(31, 23.8, (6.5, 3.6))], bursts=[(34, 14.2, 5.5, 11), (23.5, 34.5, 5, 7)], gaps=[(1, 21, 28)], low=6.5, fold=([(5.9, 14, 0), (35.5, 14, 7.4), (46, 14, 4.4), (46, 34.7, 0), (23.5, 34.7, 11), (9.9, 34.7, 2.2)], [(0, 1, 5), (1, 4, 5), (1, 2, 3), (1, 3, 4)])),
             dict(holes=[(-30, -23.4, (7.5, 3.4))], bites=[(-43.7, -33.5, 11, 3)], gaps=[(-1, -42.8, -32)], bursts=[(-18, -33.5, 3.6, 10)], low=6.5)]}

def boards(c): c.lay(c.all, WALL, .85); blotch(c, 1.05, .93); c.col = c.col * (.95 + .07 * ridges(c.t, 2.1))[:, None]; streaks(c, 18, .28)
def shoulder(c):
    """Silver sheet with its seams; towards the middle of the roof one sees the girder that carries it"""
    metal(SILVER)(c); joints(c, (5.5, c.x, .7), dark=.3, wide=.22); c.col = c.col * (1 + .1 * np.exp(-((((c.x - .7) % 5.5) - .55) / .3) ** 2))[:, None]
    inside = c.LN[:, 1] * np.sign(c.b) < -.6; up = c.c - 19.1; zigzag = np.abs(up - 2.1 * np.abs(c.a / 2.6 % 2 - 1)); c.lay(inside, GIRDER); c.lay(inside * .8 * np.maximum(step(.34, .16, zigzag), step(1.7, 1.9, up)), SILVER * .8)
def outwards(c, hut): x0, x1, y0, y1 = hut; return np.maximum(c.N[:, 0] * np.sign(c.x - (x0 + x1) / 2) * (np.minimum(c.x - x0, x1 - c.x) < 1.2), c.N[:, 1] * np.sign(c.y - (y0 + y1) / 2) * (np.minimum(c.y - y0, y1 - c.y) < 1.2))
def beside(c, hut, more=0.): x0, x1, y0, y1 = hut; return np.hypot(np.maximum(np.maximum(x0 - c.x, c.x - x1), 0), np.maximum(np.maximum(y0 - c.y, c.y - y1), 0)) - more          # how far a place lies beside a hut
def near_way(c, *path): p = flatly(path); return np.min([np.hypot(*(np.c_[c.x, c.y] - a - np.clip(((np.c_[c.x, c.y] - a) @ (e - a)) / ((e - a) @ (e - a)), 0, 1)[:, None] * (e - a)).T) for a, e in zip(p, p[1:])], 0)
def snow(c, much): c.lies += np.clip(much, 0, 1) - 1                     # where it lies on what is level: soft drifts at what stands there, little in the open

def paving(c):
    """Slabs of unlike size, worn and stained; between the doors ways of blue-grey plates in broad dark joints; darker where men walk, dust at the foot of the walls"""
    row = np.floor((c.y + 3.5) / 11.2); wide = 12 + 10 * chance(row, seed=5); u = (c.x - 30 * chance(row, seed=8)) / wide; col = np.floor(u); v = (c.y + 3.5) / 11.2 - row; split = chance(row, col, seed=3) > .55; half = np.floor(v * 2) * split
    e = np.minimum(np.minimum(u - col, 1 + col - u) * wide, np.minimum(np.minimum(v, 1 - v), np.where(split, np.abs(v - .5), 9)) * 11.2); c.lay(c.all, COURT, .9); c.col = c.col * (.88 + .24 * chance(row * 3 + half, col, seed=9))[:, None] * (1 - .46 * np.exp(-(e / .24) ** 2))[:, None]; blotch(c, 1.06, .9, .11, 6)
    way = np.maximum.reduce([band(-3.2, 3.2, c.y, .1) * (c.x > -12) * (c.x < 52), band(-.4, 6, c.x, .1) * (c.y < 0) * (c.y > -43.6), band(-39.8, -33.4, c.x, .1) * (np.abs(c.y) < 12.5)]); i, j = np.floor((c.x + .4) / 6.4), np.floor((c.y + 3.2) / 6.4); e = np.minimum(3.2 - np.abs((c.x + .4) % 6.4 - 3.2), 3.2 - np.abs((c.y + 3.2) % 6.4 - 3.2)); tone = chance(i, j, seed=4)
    c.lay(way, PLATE * 1.12); c.col = c.col * (1 + way * (.26 * tone - .13) + way * .10 * band(.62, .95, e, .08))[:, None]; c.lay(way * .86 * step(.62, .46, e), rgb(50, 47, 44))
    flat = c.P * V(1, 1, 0); stain, patch = cloud(flat, .045, 11, 3), cloud(flat, .11, 17, 3); walked = step(5.5, 1.5, near_way(c, (19.6, 11), (17, 1), (54, -1)) + 7 * (patch - .5)); walked = np.maximum(walked, step(5, 1.5, np.minimum(near_way(c, (-13.9, 11), (-9, 1), (17, 1)), near_way(c, (-13.9, -10), (-9, 1))) + 7 * (patch - .5)))
    c.col = c.col * (1 - .24 * step(.47, .62, stain) - .16 * step(.55, .66, patch) - .17 * walked)[:, None]; near = np.min([beside(c, h, 2) for h in (LEFT, RIGHT, FRONT)], 0); c.lay(.42 * step(3.4, .2, near + 3.4 * (patch - .4)), SAND * .84)
    edge = np.minimum(55 - np.abs(c.x), 44 - np.abs(c.y)); snow(c, .24 + 1.1 * np.maximum(step(5, 0, near + 7 * (stain - .5)), .8 * step(8, 1, edge + 9 * (stain - .5))) + .45 * step(.48, .62, stain) - .4 * walked)
EMBERS = {'damaged': [(-12, 4.5, 8.5, 6), (31, 8.5, 9, 6), (9, 8, 5, 6), (45.5, -5, 4, 7), (17, -41, 9, 4), (-36, 1, 7, 9)], 'ruin': [(-12, 4, 9, 7), (31, 8, 11, 6), (8, 9, 6, 8), (4, -14, 6, 5), (46, -6, 5, 8), (17, -41, 12, 4), (-37, 0, 8, 12)]}
def burnt_court(state):
    """Cinders along the edges of the slab, behind the fence and before the sandbags, at the foot of the walls, and where it has burnt on the court"""
    more = 1.12 if state == 'ruin' else 1.
    def skin(c):
        paving(c); gate = 3 * band(-13, 13, c.y, 2); edge = np.minimum.reduce([(c.y + 44) / 8.2, (c.x + 55) / 8, (44 - c.y) / 6.6, (55 - c.x) / 6.4 + gate]); foot = np.min([beside(c, h, 1.6) for h in (LEFT, RIGHT, FRONT)], 0) / 2.3; spots = np.min([np.hypot((c.x - x) / p, (c.y - y) / q) for x, y, p, q in EMBERS[state]], 0); ash(c, np.minimum.reduce([edge, np.maximum(foot, .45), spots]) / more)
    return skin
def rubble(c): c.lay(c.all, WALL * .62, .95); joint, who = splinters(c, 1.7, 5, .25); c.col = c.col * (.6 + .75 * who)[:, None] * (1 - .6 * joint)[:, None]; k = step(.46, .58, cloud(c.P, .3, 9, 3)); c.lay(.85 * k, SOOT * (.7 + .8 * who)[:, None]); c.lies -= .7; c.bare = c.all * .7

def open_(c, u, v): c.lay(c.all, DARK * .6); c.glow = c.glow + EVENING * (.34 * np.exp(-(v / 11) ** 2))[:, None]; c.lies -= 1; c.rough[:] = .6
def lit(c, u, v): glass(c, u, v, 3.3, 5.8, (1, 2), True, EVENING); c.col = mix(c.col, rgb(132, 126, 112), .34); c.glow = np.maximum(c.glow, EVENING * .45)
def dead(c, u, v): c.lay(c.all, DARK * .55); c.lay(.5 * step(.25, .1, np.abs(v - 2.9 + .3 * u)), CHARRED); c.lies -= 1
def entry(c):
    """The porch of a door that stays shut"""
    concrete(WALL * .86, None, 14)(c); d = np.maximum(np.abs(c.a) - 2.1, c.c - 4.2); on = (np.abs(c.LN[:, 1]) > .5) * step(.1, -.1, d); c.lay(on, rgb(66, 74, 70)); c.col = c.col * (1 - .5 * on * np.exp(-(np.minimum(np.abs(c.a), np.abs(d + .1)) / .2) ** 2))[:, None]; c.lay(on * step(.1, -.1, np.maximum(np.abs(np.abs(c.a) - 1.05) - .6, np.abs(c.c - 2) - 1.3)), rgb(40, 48, 54))

def hut(b, place, door_at, south, things, entrance=None, porch=True, bites=(), holes=(), gaps=(), bursts=(), fold=None, low=7):
    """door_at: where its door is along X; south: it looks towards -Y; entrance: a second one, shut; things(b): what stands on its roof. The rest: see WOUNDS."""
    x0, x1, y0, y1 = place; y, near, far = (y0 + y1) / 2, 0 if south else 2, 2 if south else 0; at = lambda side, q: q - x0 if side == 0 else x1 - q; g = 3.1; X0, X1, Y0, Y1 = x0 - 2, x1 + 2, y0 - 2, y1 + 2; since = b.now(); ruin = b.state == 'ruin'
    doors = [door_at] + ([entrance] if entrance else []); panes = [(side, q) for side in (near, far) for q in (x0 + 4.4, x0 + 9.4, x1 - 9.4, x1 - 4.4) if side == far or min(abs(q - d) for d in doors) > 5.7]
    # Soot: over windows that burnt out, over doors, at each corner that has been hit
    fires = [(q, y0 if side == 0 else y1, 11, 1.9) for i, (side, q) in enumerate(panes) if i % 3 != 2] + [(q, y0 if south else y1, 11, 3) for q in doors] + [(x, v, h * .5, w * 1.5) for x, v, w, h in bursts] + [(x, v, 9, 3.4) for x, v in ((x0, y - 4), (x0, y0), (x1, y1))] + [(x1, y + 3, 1, 3.6, 11), (x1, y - 5, 0, 3, 8), (x1, y - 1, 15, 2.2, 21)] + [(x1 - 6, y0, 6, 3)] * ruin
    def sooty(paint, much=1., high=low):
        if not b.hurt: return paint if callable(paint) else men.plain(paint)
        return lambda c: ((paint if callable(paint) else men.plain(paint))(c), scorch(c, high, fires, much, int(abs(x0 + y0))))
    def torn(c):
        """The boards, black where the wall has burst"""
        boards(c); wild = cloud(c.P, .5, 31, 3) - .5
        for u, v, w, high in bursts: d = np.where(abs(u - x0) < 1, np.abs(c.y - v), np.abs(c.x - u)) + 9 * (np.maximum(np.abs(c.x - u) - 9, 0) + (np.abs(c.y - v) > (9 if min(abs(u - x0), abs(u - x1)) < 1 else 1.5))); k = d / (w * np.clip(1.15 - c.z / high * .8, .12, 1.2)) + 1.5 * wild; c.lay(.8 * band(1., 1.35, k, .05) * (c.z < high + 5), WALL * .9); c.lay(step(1.05, .9, k) * step(high + 5, high + 2, c.z), DARK * .5)
    def strip(c):
        """The army's colour on what looks outwards; seen from the other side, across the roof, it is grey steel"""
        metal(rgb(128, 126, 118))(c); out = step(.25, .45, outwards(c, place)); c.col = mix(c.col, ARMY * 1.18, out); c.team = np.maximum(c.team, out); c.lies -= out
    def roofing(c):
        concrete(WELL, (9.9, 30))(c); wild = cloud(c.P * V(1, 1, 0), .13, 23, 3); q = 4.9 - np.abs(c.y - y); end = np.minimum(c.x - x0, x1 - c.x); snow(c, .05 + 1.15 * np.maximum(step(3.4, .4, q + 5 * (wild - .45)), step(4, .8, end + 6 * (wild - .45))))
        if holes: far = np.min([np.hypot((c.x - u) / (r[0] * 1.9), (c.y - v) / (r[1] * 2.1)) for u, v, r in holes], 0); ash(c, far * (.8 if ruin else 1), 11); c.lay(.75 * np.exp(-(c.edge / .45) ** 2) * (far < 1.2), WALL * .85)
        if fold: [(lambda d: (c.lay(.9 * step(.5, .25, d), DARK * .6), c.lay(.45 * band(.5, .95, d, .1), WALL * .8)))(np.abs((np.c_[c.x, c.y] - a) @ n + 2.4 * (cloud(c.P, .5, 3, 3) - .5)) + 9 * (abs(n[0]) < .6)) for a, n in folded(*fold)[1]]
    foot = [(door_at + g, Y0), (X1, Y0), (X1, Y1), (X0, Y1), (X0, Y0), (door_at - g, Y0)] if south else [(door_at - g, Y1), (X0, Y1), (X0, Y0), (X1, Y0), (X1, Y1), (door_at + g, Y1)]
    b.walls(foot, (-2.5, 5.1), 2.6, closed=False, lean=.9, bites=[(u, v, r, 2.) for u, v, r, h in bites if h < 5], paint=sooty(concrete(FOOT, (11, 9), 5), .85))
    b.walls(box(x0, x1, y0, y1), (-.5, 18.6), 1.1, [opening(near, at(near, door_at), 4.6, .35, 11.6, fill=open_, frame=.8, deep=1.1)] + [opening(side, at(side, q), 3.3, 8, 13.8, fill=dead if b.hurt else lit, frame=.55, deep=.7 if b.hurt else .2) for side, q in panes], bites, paint=sooty(torn, .88 if ruin else 1), inside=CHARRED, trim=(lambda c: (c.lay(c.all, CHARRED * 1.15), blotch(c, 1.5, .8, .4))) if b.hurt else shining(men.plain(FRAME), .12, 5, EVENING))
    e, s = (y0, -1) if south else (y1, 1)
    if entrance: b.box((entrance - 2.9, entrance + 2.9), (e - .6, e + 1.5) if s > 0 else (e - 1.5, e + .6), (-.5, 12.7), sooty(entry))
    if holes or bites or fold:                                           # inside: a dark floor, what fell down, and the beams of the roof
        b.floor(box(x0 + 1, x1 - 1, y0 + 1, y1 - 1), .6, CHARRED * .8); beams = [x for x in np.linspace(x0 + 4, x1 - 4, 8) if any(abs(x - h[0]) < h[2][0] * 1.4 for h in holes) or any(abs(x - q[0]) < q[2] * 1.2 for q in bites)]; b.share(solid([[(x, y_, z) for x, z in ((-.45, 17), (.45, 17), (.45, 18), (-.45, 18))] for y_ in (y0 + 1, y1 - 1)], .15), CHARRED * 1.3, [put((x, 0, 0)) for x in beams], fine=.5)
        for i, (u, v, (r, q)) in enumerate(holes): b.heap((u, v, .5), (r * .9, q * 1.3), 4, rubble, seed=i, n=10, fine=.5)
    b.roof(box(x0 - .1, x1 + .1, y0 - .1, y1 + .1), 18.9, .55, .4, .6, bites, [ragged(u, v, r, i + 3, 13) for i, (u, v, r) in enumerate(holes)], roofing, sooty(strip, .5), lean=.5)
    for k in (1, -1):
        cuts = sorted([(a, e_) for k_, a, e_ in gaps if k_ == k]); ends = [x0 + .9] + [q for c in cuts for q in c] + [x1 - .9]
        for i, (a, e_) in enumerate(zip(ends[::2], ends[1::2])):
            if e_ - a > 1: b.bar((a, y, -1.2 * (i > 0)), (e_, y, -1.2 * (i < len(cuts))), [(k * q, z) for q, z in ((9.5, 18.9), (8.9, 20), (7.5, 20.9), (5.2, 21.3), (4.8, 19))], sooty(shoulder, .62))
    things(b)
    # The awning over the door, and the lamp under it
    if porch: b.bar((door_at - 4.6, e, 0), (door_at + 4.6, e, 0), [(s * q, z) for q, z in ((.2, 16.9), (6.3, 13.2), (6.3, 12.5), (.2, 16.2))], sooty(lambda c: (metal(OLIVE)(c), joints(c, (2.3, c.x - door_at, 0), dark=.25)))); b.rods([((door_at + k, e + s * 5.7, 0), (door_at + k, e + s * 5.7, 13)) for k in (-3.9, 3.9)], .38, POST if not b.hurt else CHARRED, 6)
    if not b.hurt: b.box((door_at - .9, door_at + .9), (e + s * .5 - .5, e + s * .5 + .5), (12.7, 13.4), lambda c: (c.lay(c.all, POST), c.__dict__.update(glow=c.glow + LAMP * (c.N[:, 2] < .5)[:, None])), w=.12)
    b.casts(box(x0 + .4, x1 - .4, y0 + .4, y1 - .4), (-1, 20.4))
    if fold: b.sink(since, folded(*fold), LOW, EAVES)

def shield(c):
    """The unit's own sign, made up: the army's colour on a shield, a gold star in it"""
    planks(rgb(112, 104, 76), 1.9, level=False)(c); x, z = c.a * 1.14, c.c * 1.14 - .35; r, a = np.hypot(x, z - .9), np.arctan2(x, z - .9); on = np.abs(c.LN[:, 1]) > .5; d = np.maximum(np.maximum(np.abs(x) - 3.6, z - 3.9), np.abs(x) * .8 - z * .6 - 3.1); c.lay(on * step(.45, .3, d), rgb(226, 214, 176)); m = on * step(-.15, -.3, d); c.col = mix(c.col, ARMY, m); c.team = np.maximum(c.team, m)
    w = np.abs((a * 5 / (2 * np.pi) + .5) % 1 - .5) * 2; star = on * step(.12, -.12, r - (2.5 - 1.55 * w)); c.lay(star, rgb(240, 200, 84)); c.team = c.team * (1 - star)

def burnt_off(c, n): return step(.38, .62, cloud(c.P, .5, n, 4) + .012 * np.abs(c.z - 8))
def fallen(b, at, long, *turns):
    """A piece of a shoulder that has come down"""
    b.bar((-long / 2, 0, 0), (long / 2, 0, 0), [(2.4, -.2), (2, .9), (.6, 1.8), (-1.5, 2.2), (-1.9, -.2)], lambda c: (metal(SILVER * .7, rust=.5)(c), c.lay(.9 * step(.42, .55, cloud(c.P, .3, 4, 3)), SOOT)), at=put(at, turned(*turns)))

def plate(c):
    """One of the five of the passage's roof: pale sheet in a dark frame"""
    metal(rgb(196, 184, 156), 5)(c); e = np.minimum(4.6 - np.abs(c.a), 2.66 - np.abs(c.b)); c.col = c.col * (1 - .2 * band(.5, .95, e, .1))[:, None]; c.lay(.92 * step(.56, .44, e), rgb(84, 76, 62)); c.lay((c.LN[:, 2] < .5) * .7, rgb(84, 76, 62))
def passage(b):
    """A covered way between the two huts on the left. When it is hit the plates hang from both of them and are torn apart in the middle."""
    down = {'whole': [], 'damaged': [(12.9, 13.9, (-34, -30, -20), 1), (-12.1, 13.9, (-44, -24), -1)], 'ruin': [(12.9, 9.2, (-52, -28, -8), 1)]}[b.state]; X = (-41, -32.2); skin = plate if not b.hurt else lambda c: (plate(c), c.lay(.8 * step(.58, .68, cloud(c.P, .16, 6, 3)), SOOT), np.multiply(c.col, 1.25, out=c.col)); slab = lambda: solid([[(x, y, z) for x, y in ((4.6, -2.66), (4.6, 2.66), (-4.6, 2.66), (-4.6, -2.66))] for z in (-.5, 0)], .12)
    if not down: b.share(slab(), skin, [put((PASSAGE, .5 + 5.32 * i, 14.1)) for i in range(-2, 3)], fine=1.2); b.rods([((x, y, 0), (x, y, 13.6)) for x in X for y in (-7.7, .3, 8.2)], .42, POST, 6); [b.bar((x, -12.8, 13.1), (x, 13.8, 13.1), [(-.35, 0), (.35, 0), (.35, .9), (-.35, .9)], rgb(84, 76, 62), fine=.5) for x in X]; b.casts(box(-41.1, -32.1, -12.6, 13.6), (13.3, 13.9)); return
    for y, z, angles, s in down:
        for i, a in enumerate(angles):
            r = math.radians(a); d = V(0, -s * math.cos(r), math.sin(r)); mid = V(PASSAGE + .4 * i, y, z) + d * 2.66; M = put(mid, turned(('x', -s * a), ('z', 3 * i * s))); b.add(slab(), skin, M, fine=1.2); y, z = (V(0, y, z) + d * 5.4)[1:]; b.casts(box(mid[0] - 4.4, mid[0] + 4.4, mid[1] - 1.9, mid[1] + 1.9), (mid[2] - .5, mid[2] - .2))
    b.rods([((-41, 8.2, 0), (-40.4, 7.6, 9)), ((-32.2, 8.2, 0), (-32.9, 7, 8.6)), ((-32.2, -7.7, 0), (-31.6, -9.4, 9.5))][:1 if b.state == 'ruin' else 3] + [((-41, -7.7, .6), (-30, -3, 1.2)), ((-38, 4, .6), (-28, 8, 1.6))], .42, CHARRED, 6)
    if b.state == 'ruin': [b.add(slab(), skin, put(at, turned(*t)), fine=1.2) for at, t in (((-37, -8.6, 1), (('x', 9), ('z', 14))), ((-31.5, -5.6, 1.5), (('y', -14), ('z', -32))))]

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(boards, state, HIDDEN[state].split(), pages=2); b.look |= {'whole': dict(bright=.94), 'damaged': dict(bright=1.06, dusty=.3), 'ruin': dict(bright=1.1, dusty=.3)}[state]; b.wiring = dict(mesh=5, thick=.1, colour=rgb(216, 218, 212)) if not hurt else dict(mesh=5, thick=.12, colour=rgb(70, 66, 61))
    b.slab(box(-55.1, 55.1, -44, 44), .35, 3, paving if not hurt else burnt_court(state), fine=.8)
    # On the roofs: fans, pale air ducts, boxes
    z = 18.8; duct, grey = lambda c: (metal(SILVER * .94)(c), joints(c, (3.9, c.x, 0), dark=.3), c.lay(.85 * hurt * step(.5, .62, cloud(c.P, .2, 8, 3)), SOOT)), lambda c: (metal(rgb(150, 152, 148) * (.8 if hurt else 1))(c), c.lay(.8 * hurt * step(.52, .64, cloud(c.P, .25, 5, 3)), SOOT))
    def fan(x, y, name): b.box((x - 2.7, x + 2.7), (y - 2.7, y + 2.7), (z - 1, z + 1), grey); b.fan((x, y, z + 1), 2, name, grey, high=1.5)
    def grate(c): grey(c); up = c.LN[:, 2] > .9; c.lay(up, SILVER * .96, .8); hole = up * step(.1, -.1, np.maximum(np.abs(c.a) - 3.9, np.abs(c.b) - 1.75)) * step(.3, .62, ridges(c.a, 1.56)); c.lay(.95 * hole, DARK); c.lies -= .9 * hole
    def front(b): fan(-10.7, -24.4, 'FAN09'); b.vent((-40, -24.8, z), (3.4, 3, 2.4), 0, grey) if not ruin else None; b.vent((-34.4, -24.3, z), (3, 3.6, 2.4), 0, grey) if not ruin else None; b.box((-32.8 if not ruin else -21, -13.6), (-25.4, -23.3), (z, z + 1.8), duct)
    def left(b): fan(-39.6, 25.3, None if ruin else 'FAN10'); b.box((-36 if not ruin else -19.5, -16 if not ruin else -7), (20.4, 22.4), (z, z + 1.8), duct); b.box((-32.5, -25.5), (26.6, 28.4), (z, z + 1.8), grey) if not hurt else None; b.vent((-10.4, 26.7, z), (3, 3.6, 2.4), 0, grey)
    def right(b): fan(41.4, 25.5, None if hurt else 'FAN11'); b.vent((12.3, 26.7, z) if not hurt else (20, 27, z), (3, 3.6, 2.4), 0 if not hurt else 24, grey); b.box((-4.5, 4.5), (-2.4, 2.4), (-.3, 1.2), grate, at=[put((23.3, 24.2, z))] if not hurt else [put((22.6, 22.2, z), turned(('z', -9)))])
    for place, door_at, south, things, entrance, wounds in zip((LEFT, RIGHT, FRONT), (-13.9, 19.6, -13.9), (True, True, False), (left, right, front), (PASSAGE, None, PASSAGE), WOUNDS[state]): hut(b, place, door_at, south, things, entrance, not ruin or place is not FRONT, **wounds)
    gutter = rgb(186, 190, 180) if not hurt else CHARRED * 1.3; b.pipe([(-3.5, -16, 17.8), (-3.3, -16, 5.5), (-2.2, -16, 4.6), (-1.4, -16, .6)], .45, gutter)
    if not hurt: b.pipe([(46.3, 31.8, 17.8), (46.5, 31.8, 5.5), (47.6, 31.8, 4.6), (48.4, 31.8, .6)], .45, gutter)
    passage(b)
    # The drill yard: sandbags round its corner, the flag on its base, the shield
    b.breastwork([(5.2, -38.7), (48.6, -38.7), (48.6, -15.9)], 3, .3, high=1.18, long=2.3, thick=3.5, paint=SAND_BAG * (1.02 if not hurt else .72), sag=[(26.5, -38.7, 5, 2.4), (48.6, -21, 4, 1.3)] if ruin else [(30, -38.7, 3.4, 1.2)] if hurt else [])
    b.stack([(38.4 + 6.3 * math.cos(a), -28.5 + 6.3 * math.sin(a)) for a in np.radians(np.arange(6) * 60 + 30)], [(-1, 0), (1.7, 0), (2, .3)], lambda c: (concrete(rgb(176, 172, 160) * (.75 if hurt else 1), None)(c), c.lay(.9 * step(1., 1.5, c.edge) * (c.N[:, 2] > .9), COURT * .9), ash(c, np.hypot(c.x - 41, c.y + 31) / 6, 3) if hurt else None)); b.mast((38.3, -28.7, 1.4), 47, .5, rgb(176, 178, 176))
    b.flag({'HOUSECOLOR04': (38.25, -28.74, 43.02), 'HOUSECOLOR05': (42.79, -28.6, 41.72), 'HOUSECOLOR06': (46.69, -29.43, 41.06), None: (50.2, -29.9, 41.1)}, 7.4)
    b.on('body', lean=put((20, -32.4, 0), turned(('x', -24 if ruin else -9), ('y', 7 if ruin else 0))) @ put((-20, 32.4, 0)) if hurt else None); charred = lambda paint, n: paint if not hurt else lambda c: (paint(c), c.lay(.92 * burnt_off(c, n), SOOT), c.__dict__.update(team=c.team * (1 - .92 * burnt_off(c, n))))
    for x in (14.5, 25.7): b.box((x - 1.1, x + 1.1), (-33.5, -31.3), (-.5, 13.8), charred(planks(OLIVE * .95, 2.2, level=False), 7), top=.15)
    b.box((15.4, 24.8), (-32.8, -32), (2.2, 12.3), charred(shield, 9), fine=1.5); b.on('body')
    # The fence turns at both its ends and runs to the walls
    way = [(-6.7, -34.8), (-6.7, -43), (-54.3, -43), (-54.3, 43), (54.3, 43), (54.3, 17.6), (46.8, 17.6)]
    if not hurt: b.fence([(*p, 0) for p in way], 12, 9, rgb(150, 152, 148), r=.3); b.rods([((*p, 0), (*p, 12.9)) for p in way], .62, rgb(206, 206, 198), 7)
    else: b.crumpled(way, 11.8, CHARRED, 5.2, seed=4 if ruin else 2, least=.28 if ruin else .5, gone=(6, 24, 25, 39) if ruin else (37,)); b.rods([((*p, 0), (p[0] + k, p[1] - k, h)) for p, k, h in zip(way, (.4, .6, 1, 1, -.7, -1.1, .3), (12, 12.4, 11, 12.2, 9, 12.4, 11))], .55, CHARRED * 1.3, 6)
    way = lambda at: np.cross(at[..., :1, :1, :] * 0 + (0, 0, 1), at[..., :1, :1, :] - at[..., :1, 1:, :]); b.wires = [(part, at, np.broadcast_to(unit(unit(way(at)) + (0, 0, .2)), at.shape), uv) for part, at, _, uv in b.wires]          # it looks outwards, or sand and snow would lie on it
    # What has fallen
    if hurt:
        heaps = [((33.5, 9.6, .3), (6.4, 3.2), 2), ((24, 38.9, .3), (5, 2.6), 1.5)] + [((-43, 10.8, .3), (6.5, 3), 2.2), ((-48.6, 20, .3), (3, 6), 1.8), ((-45.5, -36, .3), (7.5, 5.5), 3), ((-18, -37.6, .3), (6, 2.6), 1.6), ((49.3, 22, .3), (2.8, 5), 1.6), ((34, 7.6, .3), (9, 4), 2.3)] * ruin
        for i, (at, r, high) in enumerate(heaps): b.heap(at, r, high, rubble, seed=i, n=12, fine=.8); b.chunks((*at[:2], at[2] - .2), (r[0] * 1.1, r[1] * 1.1), 3 if ruin else 5, (1.6, 3.4), lambda c: (plaster(WALL * .8)(c), c.lay(.8 * step(.48, .6, cloud(c.L, 1.3, 3, 2)), SOOT)), high=high, seed=i + 9)
        inside = lambda x, y: any(h[0] - 2.5 < x < h[1] + 2.5 and h[2] - 2.5 < y < h[3] + 2.5 for h in (LEFT, RIGHT, FRONT)); tones = (WALL * .62, rgb(92, 90, 88), SOOT * 1.3, rgb(112, 88, 66)); [b.litter((x, y, .35), r, n, (1, 2.6), tones, seed=i, free=inside) for i, (x, y, r, n) in enumerate([(28, 7, (12, 5), 14), (-20, -40, (26, 3.4), 14), (-10, 3, (9, 7), 9), (20, 39, (28, 4), 12)] + [(6, -6, (16, 12), 16), (30, -12, (18, 10), 9), (-46, 2, (7, 14), 10)] * ruin)]
        fallen(b, (29, 8.4, 2), 8, ('x', -50), ('z', 14)); b.bent([(33, 14, 9), (24, 34.8, 8)], 2, 2.4)
    if ruin:                                                             # torn off and thrown over the edge of the slab
        dark = (rgb(70, 68, 66), rgb(122, 112, 94), SOOT * 1.2, rgb(88, 74, 60)); [b.litter((x, y, .1), r, n, (1.2, 4), dark, seed=40 + i, flat=14, thick=.25, free=lambda x, y: abs(x) < 55 and abs(y) < 44) for i, (x, y, r, n) in enumerate(((-35, 48, (13, 11), 11), (16, 49, (14, 12), 11), (61, 0, (10, 12), 11), (-2, -52, (11, 11), 11), (-57, -48, (14, 13), 13), (-61, 22, (11, 10), 10)))]
        b.rods([((x, y, .4), (x + l * math.cos(t), y + l * math.sin(t), .8)) for x, y, l, t in ((57.5, -6, 7, .7), (-6, -50, 8, -.5), (-64, 18, 7, 1.2), (12, 49, 6, .3), (-58, -46, 6, 2.6), (8, -14, 7, 1))], .32, CHARRED, 5)
        fallen(b, (-43.5, 10, 2.2), 11, ('x', -35), ('z', 26)); fallen(b, (-44, -38, 2), 9, ('x', 60), ('y', 8), ('z', -24)); b.bent([(-43, -24, 6), (-34, -33, 6), (23, 34.8, 6), (34, 14, 8)], 2, 2.6)
    b.casts(box(38, 38.6, -29, -28.4), (0, 48)); ruin or b.casts(box(14, 26.2, -32.7, -32.1), (0, 13)); [b.casts(box(x - 4, x + 4, *y), (13.4, 14)) for x, y in ((-13.9, (8.6, 13.9)), (19.6, (8.6, 13.9)), (-13.9, (-12.9, -7.6)))[:2 if ruin else 3] if not (hurt and x > 0)]
    return b
