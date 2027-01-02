# The old radio station of the maps: a stately house of brown stone with two wings, pale cornices and tall windows, a ribbed dome on its middle, and dishes on the roofs of both wings. Soldiers can hold it.
from buildings.tech_parts import *

ends = lambda k, last=('', 'n', 's', 'sn'): [f'cbsovrdio_{k}{n}'.rstrip('_') for n in last]
REPLACES = {'whole': ends('', ('', 'g', 'n', 'ng', 's', 'sg', 'sn', 'sng')), 'damaged': ends('d', ('', 'g', 'n', 'ng', 's', 'sg', 'sn', 'sng')), 'ruin': ends('e'), 'rubble': ends('r')}
STONE, TRIM, ROOF = rgb(158, 134, 104), rgb(206, 182, 142), rgb(118, 94, 80)
WEST, EAST, MIDDLE = (-61, -22.6, -25, 25), (22.6, 63, -25, 25), (-23, 23, -31, 31)
HIT = {'whole': {}, 'damaged': dict(east=[(63, -25, 8, 32)]), 'ruin': dict(east=[(61, -25, 15, 16)], west=[(-61, 20, 8, 30)]), 'rubble': dict(middle=[(-20, 28, 16, 9), (2, -31, 4.5, 29.5), (18, -31, 5, 30), (12, 31, 9, 16)], east=[(63, -22, 13, 8), (42, -25, 5, 29.5), (48, 25, 15, 9), (63, 12, 8, 17)], west=[(-61, -12, 8, 16), (-40, -25, 6, 29.5), (-58, 22, 13, 9), (-32, 25, 9, 14)])}
BURNT = {'whole': [], 'damaged': [(12, -31, 30, 11), (62, -25, 34, 11), (-45, 5, 43, 8), (6, -8, 66, 7), (-38, -25, 24, 7)], 'ruin': [(18, -31, 24, 14), (60, -24, 24, 14), (-50, -25, 30, 11), (-44, 8, 43, 11), (0, -4, 68, 11), (-61, 18, 32, 9), (-14, -31, 40, 11), (40, 10, 43, 11), (30, -25, 30, 9), (-34, -25, 20, 10), (0, 24, 54, 9)], 'rubble': [(8, -24, 14, 20), (50, -18, 12, 20), (-46, -20, 12, 20), (-10, 24, 20, 18), (-61, 0, 18, 14), (40, 22, 18, 18), (-44, 24, 18, 16), (-20, -30, 26, 10), (28, -25, 24, 10)]}
DOME = {'whole': None, 'damaged': [(-60, 24, .6)], 'ruin': [(-70, 62, .95), (80, 30, .7)], 'rubble': [(-60, 120, .97)]}

def wall(c): stained(STONE, (5.2, 2.9), 5)(c); streaks(c, 53, .3, seed=5); c.lay(.35 * step(9, 0, c.z + 4 * (cloud(c.P, .3, 4, 2) - .5)) * (np.abs(c.N[:, 2]) < .5), STONE * .55)
def trim(c): stained(TRIM, None, 7)(c)
def deck(c): stained(ROOF, (11, 11), 9)(c); frosted(c, .55, 5); c.lay(.3 * step(.5, .7, cloud(c.P, .09, 24, 3)), ROOF * .6)
def tall(wide, high, lit, drawn=.45):
    """Six panes in a pale frame, so many of them (drawn) with a pale curtain behind"""
    def leaf(c, u, v): glass(c, u, v, wide, high, (3, 2), lit); k = men.noise(np.c_[np.floor(u / wide * 3), np.floor(v / high * 2), u * 0 + wide] * 1., 1.37, 4); m = np.minimum(np.abs((u / wide * 3) % 1 - .5), np.abs((v / high * 2) % 1 - .5)); c.lay(.8 * (k > 1 - drawn) * ((u / wide * 3) % 1 > .12) * ((u / wide * 3) % 1 < .88), rgb(158, 146, 118) * (.8 if drawn < .6 else 1.)); c.rough[:] = .55
    return leaf
def broken_panes(wide, high):
    """Black, with a few splinters in what is left of the frame"""
    def leaf(c, u, v): tall(wide, high, False)(c, u, v); c.lay(.97 * step(.36, .44, cloud(np.c_[u, v, u * 0], .34, int(wide * 7 + high), 3)), rgb(14, 13, 13)); c.glow = c.glow * 0
    return leaf
def bay(b, x, y, z, wide, leaf):
    """A tall window before the wall, in a pale frame: it looks to -Y if y is below 0. No hole in the wall, so nothing of it can be covered by what stands beside it."""
    s = -1 if y < 0 else 1; (lo, hi) = z; a = wide / 2; b.bar((x - a - .9, y, 0), (x + a + .9, y, 0), [(s * q, h) for q, h in ((-.5, lo - .9), (.45, lo - .9), (.45, hi + .9), (-.5, hi + .9))], trim, w=.15, fine=.8); M = put((x, y + s * .5, lo), np.stack([V(-s, 0, 0), V(0, 0, 1), V(0, s, 0)], 1))
    b.add([panel(M, [(-a, 0), (a, 0), (a, hi - lo), (-a, hi - lo)])], lambda c: leaf(c, c.a + a, c.b)); b.rods([((x + q, y + s * .6, lo), (x + q, y + s * .6, hi)) for q in (-wide / 6, wide / 6)], .28, trim, 4); b.rods([((x - a, y + s * .6, (lo + hi) / 2), (x + a, y + s * .6, (lo + hi) / 2))], .3, trim, 4)
def rows(side, places, wide, levels, seed=0, out=0): return [opening(side, a, wide, lo, hi, deep=.9, fill=broken_panes(wide, hi - lo) if (i * 5 + j * 3 + seed) % 6 < out else tall(wide, hi - lo, (i * 3 + j * 2 + seed) % 5 < 3), frame=.7) for i, a in enumerate(places) for j, (lo, hi) in enumerate(levels)]

def house(b, plan, high, hits, openings, flat, posts=None):
    x0, x1, y0, y1 = plan; q = box(*plan); top = high if not flat else 33.; b.walls(q, (-2, top), 1.2, openings if not flat else [o for o in openings if o.high < 28], hits, paint=wall, inside=rgb(108, 94, 78), trim=TRIM)
    slabs(b, box(x0 + .8, x1 - .8, y0 + .8, y1 - .8), hits, [z for z in (15.5, 29.5) if z < top - 4], stained(OLD * .9, None), int(x1) % 5)
    far = lambda x, y: all(math.hypot(x - h[0], y - h[1]) > h[2] + 2 for h in hits)
    if not flat: b.roof(q, top - 1.2, 1.5, 1.4, 1.1, [h[:3] for h in hits], paint=deck, edge=trim)
    for z, deep, tall_ in ((15.2, 1.1, 1.5), (29.8, .5, .9)) + (((top - 3.6, .9, 1.1),) if not flat else ()):          # cornices, left out where the wall is gone
        for a, e in zip(q, q[1:] + q[:1]):
            a, e = np.array(a, float), np.array(e, float); n = V(e[1] - a[1], a[0] - e[0]) / np.linalg.norm(e - a); ts = np.linspace(0, 1, 17); ok = [far(*(a + (e - a) * t)) or max([h[3] for h in hits], default=0) > z + 1 for t in ts]; start = None
            for i in range(17):
                if ok[i] and start is None: start = ts[i]
                if start is not None and (not ok[i] or i == 16):
                    end = ts[i] if ok[i] else ts[i - 1]
                    if end - start > .1: p, r = a + (e - a) * start, a + (e - a) * end; M = along((*p, z), (*r, z)); b.add(solid([[(s, w, h) for w, h in ((.2, 0), (-deep, .3), (-deep, tall_), (.2, tall_))] for s in (0, float(np.linalg.norm(r - p)))], .12), trim, M, fine=.6)
                    start = None
    for a, e in zip(q, q[1:] + q[:1]):                                   # pilasters
        a, e = np.array(a, float), np.array(e, float); long = np.linalg.norm(e - a); k = posts if posts and long < 47 else 3 if long > 45 else 2
        for i in range(k + 1): p = a + (e - a) * (1.4 + (long - 2.8) * i / k) / long; far(*p) and b.box((p[0] - 1.2, p[0] + 1.2), (p[1] - 1.2, p[1] + 1.2), (-1 if not (posts and i == 1 and abs(p[0]) < 1) else 13., top - 3.5), trim, w=.2, fine=.6)

def make(state='whole'):
    hurt, ruin, flat = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; b = Building(wall, state, ['SOVIETRADIO'] if ruin else [], pages=2); b.soot = BURNT[state]; b.look |= {'whole': dict(bright=.95, side=.9), 'damaged': dict(bright=.93, side=.9, dusty=.4), 'ruin': dict(bright=.8, side=.88, dusty=.3), 'rubble': dict(bright=.8, side=.88, dusty=.4)}[state]; hit = HIT[state]; w, e, m = (hit.get(k, []) for k in ('west', 'east', 'middle'))
    out = {'whole': 0, 'damaged': 2, 'ruin': 5, 'rubble': 6}[state]; wing = ((4., 11.5), (18.8, 27.), (31.4, 38.6)); house(b, WEST, 43, w, rows(0, (11., 28.), 11, wing, 0, out) + rows(2, (11., 28.), 11, wing, 1, out) + rows(3, (9., 25., 41.), 10, wing, 2, out), flat); house(b, EAST, 43, e, rows(0, (11.6, 29.), 11, wing, 2, out) + rows(2, (11.6, 29.), 11, wing, 3, out) + rows(1, (9., 25., 41.), 10, wing, 1, out), flat)
    house(b, MIDDLE, 54, m, [door(0, 23, 9, .3, 10.5, rgb(74, 52, 38), 'double', frame=.8)], flat, 2); lit = lambda i, j: not (i == 1 and j == 1); broken = {'whole': (), 'damaged': ((1, 0), (0, 1)), 'ruin': ((0, 0), (1, 0), (0, 1), (1, 1)), 'rubble': ((0, 0), (1, 0))}[state]          # two bays of two tall windows each: the face of the house
    for s in (-1, 1): [bay(b, x, s * 31, z, 15.6, broken_panes(15.6, z[1] - z[0]) if (i, j) in broken else tall(15.6, z[1] - z[0], lit(i, j), .9)) for i, x in enumerate((-10.8, 10.8)) for j, z in enumerate(((17.8, 28.6), (32.2, 48.6))) if not (flat and j)]
    flat or b.box((-20.4, 20.4), (-28, 28), (52.9, 53.3), lambda c: (deck(c), c.lay(step(1.6, 1.3, c.edge) * (c.N[:, 2] > .8), TRIM * .9)), w=.1) if not hurt else None
    # The porch on six columns, a ledge along both wings
    if not ruin: b.box((-23, 23), (-37, -31), (10.9, 12.6), trim); [b.round([(0, 1.), (.6, .75), (10.4, .65), (11, 1.)], put((x, -35, 0), UP), trim, 10, w=.1) for x in (-19.6, -8, 8, 19.6)]; b.steps((0, -36.8, 0), (0, -33.6, 1), 13, 2, trim)
    else: b.box((-23, -5), (-37, -31), (10.9, 12.6), trim, turn=turned(('y', 6))); [b.round([(0, 1.), (.6, .75), (h, .65), (h + .2, 0)], put((x, -35, 0), UP), trim, 10, w=.1) for x, h in ((-19.6, 10.6), (-8, 9), (8, 4), (19.6, 2.4))]
    for x0, x1 in ((-61, -23.2), (23.2, 63)) if not ruin else ((-38, -23.2),): b.box((x0, x1), (-30.6, -25), (15.1, 16.6), trim); b.rods([((x, -30, 15.2), (x, -25.2, 9.6)) for x in np.arange(x0 + 2, x1, 9)], .5, trim, 4)
    # The dome on its drum, and the spire
    if not flat:
        gone = torn(DOME[state], 3) if hurt else None; ribs = lambda c: (stained(TRIM * .94, None, 8)(c), c.__dict__.update(col=c.col * (.72 + .34 * ridges(np.degrees(np.arctan2(c.y + .5, c.x)), 15))[:, None]), joints(c, (2.7, c.z, .4), dark=.28, wide=.25)); hurt and b.floor(ring(13.6, 20), 54.4, rgb(44, 38, 32)); shell(b, (0, -.5), 14.6, (52.6, 58.6), ribs, rgb(70, 60, 48) if hurt else None, torn([(q, a, .7 * k) for q, a, k in DOME[state]], 3) if hurt else None, 32); cap(b, (0, -.5), [(15.2, 58.4), (14.4, 60.6), (12.3, 64.2), (9., 67.6), (5, 69.6), (.1, 70.4)], ribs, gone, 32)
        ruin or b.tube([(0, -.5, 69.8), (0, -.5, 78)], .32, IRON * 1.4, 5); b.round([(58.2, 15), (58.3, 15.7), (59.2, 15.7), (59.4, 14.6)], put((0, -.5, 0), UP), trim, 28, w=.1) if not hurt else None
    # Dishes of mesh on cones, poles at the corners
    mesh = lambda c: (c.lay(c.all, rgb(168, 160, 146)), c.lay(.55 * np.maximum(ridges(np.hypot(c.b, c.c), 1.9) ** 4, ridges(np.degrees(np.arctan2(c.c, c.b)), 45) ** 10), rgb(84, 78, 70))); cone = metal(rgb(196, 188, 172), rust=.3)
    for i, (x, y, z, r, t, p) in enumerate(((-40, -2.6, 51.5, 7., 155, 38), (40.5, -3, 54., 8.4, -72, 34), (59., -2, 49.6, 5., -50, 30))):
        if flat or ruin and i == 2: continue
        if ruin and i == 1: b.dish((40, 3, 46), r, -30, 68, .32, mesh, rgb(96, 90, 80), 16); continue
        b.round([(0, 2.1), (z - 44.6, .6), (z - 44.4, 0)], put((x, y, 42.2), UP), cone, 9, w=.1); b.dish((x, y, z), r, t, p - 24 * (hurt and i == 0), .32, mesh, rgb(96, 90, 80), 16); u = V(math.cos(math.radians(t)) * math.cos(math.radians(p)), math.sin(math.radians(t)) * math.cos(math.radians(p)), math.sin(math.radians(p))); hurt or b.rod((x, y, z), V(x, y, z) + u * r * .8, .22, IRON, 4)
    flat or [b.tube([(x, y, 41), (x, y, 53 if not (hurt and y < 0) else 46)], .25, IRON * 1.3, 5) for x in (-58, 58.4) for y in (-19, 19)]
    if hurt:
        for i, (x, y, r, z) in enumerate(h for k in (w, e, m) for h in k): at = (x + 2 * (x > 30) - 2 * (x < -50), y + math.copysign(3.5, y), 0); mound(b, at, (r * .7, r * .55), r * (.26 if not flat else .34), stained(STONE * .72, None, 5), seed=i + 2); b.chunks(at, (r * .95, r * .8), 5 + int(r * .45), (1.3, 4.2), stained(STONE * .95, None), high=r * .2, seed=i + 5)
    if flat:
        for i, (x, y, rx, ry, h) in enumerate(((2, 0, 21, 28, 8), (44, 2, 18, 22, 6), (-43, 2, 17, 22, 6))): mound(b, (x, y, 0), (rx, ry), h, stained(STONE * .42, None, 5), seed=30 + i); b.chunks((x, y, 1), (rx, ry), 16, (1.6, 5.2), stained(STONE * .6, None), high=h * .9, seed=40 + i)
        for x, y, z, t, g in ((-42, 4, 7, 16, 14), (40, 6, 7, -18, -12), (4, 12, 10, 10, 17)): b.on('body', lean=put((x, y, z), turned(('x', g), ('y', t * .6), ('z', t)))); b.box((-13, 13), (-9, 9), (-.6, .6), deck, w=.3); b.on('body')
        ribs = lambda c: (stained(TRIM * .8, None, 8)(c), joints(c, (2.7, c.z, .4), dark=.28, wide=.25)); shell(b, (1, -6), 13.4, (5, 13.), ribs, rgb(30, 26, 23), torn([(-120, 40, .5)], 4), 28); cap(b, (1, -6), [(13.4, 13.), (12.4, 16.4), (8.6, 20.6), (4.4, 22.8), (2.6, 23.2)], ribs, torn([(-70, 46, .9), (70, 34, .7)], 3), 28); b.floor(ring(13, 20, 0, (1, -6)), 11., rgb(16, 14, 13)); b.dish((46, -4, 9), 8, -40, 70, .32, mesh, rgb(96, 90, 80), 16)
    hurt and sooted(b, {'damaged': .2, 'ruin': .44, 'rubble': .62}[state], 10)
    leaning(b, 0)
    finer(b, .85 if not hurt else .68); q = .0 if not hurt else 7.
    for p, high, k in ((WEST, 42, w), (EAST, 42, e), (MIDDLE, 53, m)): b.casts(box(p[0] + .8, p[1] - .8, p[2] + 1 + q * bool(k), p[3] - .8), (-1, high if not flat else 9))
    flat or b.casts(ring(13.6, 10), (52, 64)); return b
