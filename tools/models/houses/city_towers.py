# The towers of modern cities: cbhigh02, the office tower with white sun blinds and three aerials, and the pavement round it; cbhigh01, the flats with one round corner; cbeurocnd, the European tower with cream ledges.
from houses.city_open import *

def conc_top(wall, pale, z): return lambda c: (plaster(wall)(c), c.lay(.8 * step(z - .3, z + .1, c.z), pale), joints(c, (9.2, c.t, 0), dark=.13))

WARM = rgb(124, 100, 78)                                                 # the air conditioners: the one warm spot on that roof
def cbhigh02(state):
    """Four corner posts of grey concrete, between them nine floors of glass, over each a slanted white blind, and white fins from top to bottom; a pale crown, a brown roof, a wider ground floor with two broad shop fronts on each side."""
    if state == 'rubble': return fallen_high02()
    hurt, ruin = state != 'whole', state == 'ruin'; LAV, POST, DARKPOST, CROWN, BASE = rgb(171, 173, 190), rgb(158, 156, 162), rgb(74, 72, 80), rgb(200, 198, 194), rgb(140, 136, 132)
    b = house('cbhigh02', state, plaster(POST), dict(whole=dict(), damaged=dict(bright=1.06, dusty=.3), ruin=dict(bright=1.44, dusty=.4))[state], 768, ('', 'n'), hidden=GONE if hurt else [], keep=FORT + BAGS if not ruin else [])
    plan, foot, glass_, z0, z1, floor = box(-28, 28, -28, 28), box(-29.7, 29.9, -29.7, 29.9), box(-24.8, 24.8, -24.8, 24.8), 11.5, 80., 7.4
    bites = dict(whole=[], damaged=[(28, -28, 15, 68)], ruin=[])[state]
    holes = dict(whole={}, damaged={0: [(-6, 52, (8, 5.5))], 1: [(9, 33, (6.5, 5))], 2: [(7, 56, (7.5, 5.5))], 3: [(-9, 38, (9, 6))]}, ruin={0: [(9, 44, (9, 8)), (17, 64, (5, 5))], 3: [(-10, 54, (10, 9)), (0, 27, (8, 5)), (-18, 31, (5, 4))], 2: [(3, 44, (10, 6)), (-12, 62, (7, 5))], 1: [(-8, 50, (9, 7)), (10, 28, (6, 4.5))]})[state]
    b.soot = dict(whole=[], damaged=[(26, -7, 58, 10), (-7, -26, 52, 9), (-20, -26, 24, 6), (27, -27, 72, 15), (20, -20, 87, 14), (-14, 8, 87, 8), (18, 20, 87, 9), (-20, -20, 87, 7), (26, 9, 33, 8), (26, 20, 62, 6), (-7, 26, 56, 9), (14, 26, 28, 7), (-26, 9, 38, 9), (-26, -16, 60, 7), (-26, 22, 20, 5),
                                            (30, -8, 2, 10), (-14, -30, 1, 9), (16, 30, 2, 10), (-30, 12, 2, 10), (-16, 30, 4, 7)],
                  ruin=[(26, 9, 52, 16), (26, 17, 72, 13), (-10, -26, 58, 15), (4, -26, 34, 14), (-18, -26, 30, 11), (20, -20, 66, 24), (4, -6, 87, 15), (-22, 20, 84, 15), (-26, -3, 54, 14), (-26, 10, 28, 12), (4, 26, 42, 14), (-12, 26, 62, 12), (18, 26, 24, 12), (30, 0, 2, 15), (0, -30, 1, 17), (30, 20, 20, 12), (-28, 20, 66, 12), (22, 24, 80, 12), (-20, -20, 87, 11), (26, -12, 20, 14), (-30, -12, 2, 14), (-4, 30, 2, 15), (-26, -20, 74, 11)])[state]
    if hurt: b.burn = lambda coat, fires: sooty(coat, fires, 1., 2.5 if not ruin else 5, size=.84)
    # In ruins one corner has come down by bays, a few storeys at a time, so that one looks into the rooms; two storeys of the corner opposite are blown out
    bay = 11.6; cuts = {} if not ruin else {2: corner_cut(1, bay, 5.5, .9), 3: corner_cut(1, bay + 1, 7, .9), 4: corner_cut(1, bay + 1.5, bay + 2, .95), 5: corner_cut(1, 2 * bay, bay + 1, .9), 6: corner_cut(1, 2 * bay + .8, 2 * bay, .85), 7: corner_cut(1, 2 * bay + 3, 2 * bay + .6, .9), 8: corner_cut(1, 3 * bay, 2 * bay + 2, .8), 9: corner_cut(1, 3 * bay - 2, 2 * bay + 3, .75)}
    w, hull_ = Opened(glass_, (z0, z1), floor, cuts, holes, 3) if ruin else Wound(glass_, (z0, z1), bites, holes), Wound(plan, (z0, z1), bites); shots = 0 if not hurt else .4 if not ruin else .7; gone_ = .36 if not ruin else .8
    b.strips = [(box(-32.2, 32.5, -32.2, 32.1), 9.8, []), (box(-30.1, 30.4, -30, 30), 79.2, [(x, y, hull_.reach((x, y, r, low), 78.5) + 3) for x, y, r, low in bites])]
    # Ground floor: stone, two broad shop fronts on each side that are lit all night, a door between them
    def goods(side):
        def paint(c, u, v):
            glass(c, u, v, 18.6, 6.4, (5, 1), True, rgb(255, 244, 178)); c.lay(.5 * band(.5, 2.6, v) * (men.noise(np.c_[np.floor(u / 1.3), u * 0, u * 0 + side] * 1., 1.37, 3) > .4), rgb(118, 106, 92))
            if hurt: i = np.floor(u / 3.72); shattered(c, step(.1, .25, np.minimum(u % 3.72, 3.72 - u % 3.72)), u % 3.72, v, 3.72, 6.4, men.noise(np.c_[i, i * 0 + side, i * 0] * 1., 1.53, 4), .55 if not ruin else 2., side)
        return paint
    shop = lambda side: [q for k, x in enumerate((13.2, 46.4)) for q in [opening(side, x, 18.6, 2, 8.4, deep=.3, frame=.55, fill=goods(side + 4 * k))]] + [door(side, 29.8, 7.4, .2, 9, rgb(70, 74, 78), 'double' if not hurt else 'open', deep=.9)]
    pale = lambda coat: lambda c: (coat(c), shots and pocked(c, shots))
    b.walls(foot, (-3, 12), 2.6, [q for i in range(4) for q in shop(i)], paint=pale(lambda c: (plaster(BASE, 4)(c), joints(c, (3, c.s, 0), dark=.16))), inside=rgb(70, 64, 58), trim=CROWN * .86, low=11, fine=.7)
    b.floor(foot, 11.7, lambda c: (plaster(BASE * .92, 4)(c), c.lay(.35 * step(6.5, 4.5, np.minimum(29.8 - np.abs(c.x), 29.8 - np.abs(c.y))), BASE * .6)), fine=.35)
    # Posts, glass, blinds and fins
    posts = {}
    for i in range(4): h = min(z1, hull_.top(i, .5)[0], hull_.top((i - 1) % 4, 55.5)[0]) if hurt else z1; h = w.level(2) + 9 if ruin and i == 1 else h; posts.setdefault(h, []).append(turned(('z', 90 * i - 180)))
    for h, turns in posts.items():
        if h > z0 + 2: b.stack(box(23.4, 28, 23.4, 28), [(z0 - .5, 0), (min(h, 79.3), 0)], pale(lambda c: (plaster(POST)(c), joints(c, (floor, c.z, z0 + .3), dark=.2), streaks(c, 79, .3))), at=[put((0, 0, 0), t) for t in turns], fine=.8)
    coat = front(rgb(118, 116, 124), floor, 5.8, .08, .7, z0 + .4, floor * 9, .64 if not ruin else .15, 2, .5, broken=gone_ if hurt else 0, night=rgb(255, 250, 238) * 1.25, alone=.18, day=.24)
    skin(b, w, coat, .8)
    blind = solid([[(x, q, z) for q, z in ((-.05, 2.1), (-.05, 1.4), (2.3, -1.2), (2.3, -.5))] for x in (0, 1)], 0); fin = solid([np.c_[flatly(box(-.5, .5, -.4, 1.1)), np.full(4, h)] for h in (0, 1)], 0); places, fins = [[] for _ in range(4)], []
    for sh in blind: sh.normal = unit(np.asarray(sh.normal, float) * (1, 1, .55))                     # they look more to the side than to the sky, or the sun makes them the whitest thing in the town
    def white(c, k=0):
        who = men.noise(np.c_[np.floor(c.t / 5.8), np.floor((c.z - z0) / floor + .2), c.t * 0 + k] * 1., 1.73, 5); rain = cloud(np.c_[c.t * 1.1, c.z * .12, c.t * 0 + 7 * k], .8, 12 + k, 3); c.lay(c.all, LAV, .8); c.col = c.col * (.74 + .42 * who)[:, None]; c.lay(.62 * step(.5, .7, rain), rgb(112, 98, 90)); c.lay(.6 * step(.6, .74, cloud(np.c_[c.t * .7, c.z * .2, c.t * 0 + 3 * k], .6, 31, 3)), rgb(126, 84, 58)); c.col = c.col * (1 - .3 * band(-.3, .3, (c.t + 2.9) % 5.8 - 2.9, .2))[:, None]
    white_ = lambda c: (white(c), hurt and (c.lay(.6 * step(.5, .68, cloud(c.P * V(1, 1, .4), .22, 31, 3)), COAL * 1.6)))
    face = lambda i: w.frame(i) @ np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])      # along the front, out of it, up
    if not hurt:
        for i in range(4):
            for k in range(1, 9): places[(i * 3 + k * 5 + k // 3) % 4].append(face(i) @ put((1.2, 0, z0 + k * floor - .9)) @ np.diag([47.2, 1, 1, 1.]))
        for n, q in enumerate(places): b.share(blind, lambda c, n=n: white(c, n), q, fine=.5)
    else:                                                                # one blind for each bay: bent, torn, hanging by one end, gone
        g = dice(8); down = unit(V(0, 2.35, -2.6)); thick = V(0, .74, .67) * .28; torn = [[(0, 0), (11.4, 0), (11.4, 3.5), (0, 3.5)], [(0, 0), (11.4, 0), (11.4, 3.3), (7.2, 3.6), (6.1, 1.5), (4.2, 3.4), (0, 3.5)], [(0, 0), (11.4, 0), (11, 2.1), (8.6, 1.2), (5.4, 3.5), (0, 3.4)], [(.3, 0), (7.6, 0), (6.2, 2.2), (4.6, 3.6), (0, 3.2)]]; lots = [[] for _ in torn]
        for i in range(4):
            for k in range(1, 9):
                for a, e in w.spans(i, z0 + k * floor - .9, 1.2, 48.4):
                    for m in range(4):
                        x = 1.7 + 11.6 * m
                        if x < a - .8 or x + 11.4 > e + .8 or g.uniform() < (.1 if not ruin else .42): continue
                        bad = g.uniform() < (.45 if not ruin else .8); lots[int(g.choice(4, p=(.5, .2, .2, .1) if not ruin else (.15, .3, .3, .25)))].append(face(i) @ put((x, -.05, z0 + k * floor + .85), turned(('x', -g.uniform(4, 42) if bad else 0), ('y', g.uniform(-9, 9) if bad else g.uniform(-1, 1)))))
        for q, o in zip(lots, torn): b.share(solid([[V(x, 0, 0) + down * s_ + thick * t for x, s_ in o] for t in (-1, 1)], 0), white_, q, fine=.55)
    for i in range(4):
        for x in (1.6, 13.2, 24.8, 36.4, 48):
            u = float(w.top(i, x)[0]); cut = [(v - ry, v + ry) for p, v, (rx, ry) in w.holes.get(i, ()) if abs(x - 24.8 - p) < rx * .8]; ends = [z0] + [q for c in sorted(cut) for q in c] + [u]
            fins += [face(i) @ put((x, 0, a)) @ np.diag([1, 1, e - a, 1.]) for a, e in zip(ends[::2], ends[1::2]) if e - a > 2]
    b.share(fin, lambda c: (c.lay(c.all, DARKPOST, .8), blotch(c, 1.15, .8, .1, 6), hurt and c.lay(.6 * step(.5, .64, cloud(c.P * V(1, 1, .4), .2, 36, 3)), COAL * 1.5)), fins, fine=.5)
    if ruin:
        storeys(b, w, range(1, 10), jut=(-.4, 2.6), leaning={6: (7, .2), 8: (10, .5)}, seed=4); hanging(b, w, [(8, .3, 62), (7, .75, 48), (5, .2, 70), (4, .7, 40)]); iron_ends(b, w, (4, 5, 7, 8)); scrap(b, [(*(q + g.uniform(-2, 2, 2)), w.level(k) + .2) for k, n in ((2, 9), (5, 6), (8, 5)) for q in [w.line(w.cuts[k], g.uniform(-3, 1))[g.integers(1, 4)] for _ in range(n)]], (POST, LAV * .8, COAL * 1.6), (1.4, 3.6), 6, .8, 34)
    elif hurt: levels = [z0 + k * floor for k in range(1, 10) if z0 + k * floor < 80 and (any(q[3] - 6 < z0 + k * floor for q in bites) or any(abs(v - z0 - k * floor) < ry for q in holes.values() for _, v, (_, ry) in q))]; decks(b, w, levels, core=((-9, 9), (-8, 8), (12, 79)), few=True, thick=1.5, paint=broken_floor()); remains(b, glass_, [h for h in levels if h > min(q[3] for q in bites)], lambda h: [(x, y, w.reach((x, y, r, low), h) * .96) for x, y, r, low in bites if h > low + 3], (POST, LAV, COAL * 1.6), 3, 7 if not ruin else 12, paint=crumbled(POST * .9))
    # Crown and roof
    rz = 86.4; brown = gravel(rgb(68, 62, 50), (12.9, 17)); top_holes = dict(whole=[], damaged=[ragged(11, -12, (6.5, 5), 4, 15)], ruin=[ragged(-6, 9, (9, 7), 6, 15)])[state]; up = Wound(plan, (z0, 90), [(x, y, r * 1.02, low) for x, y, r, low in bites]); torn = [(x, y, up.reach((x, y, r, low), 82), 79) for x, y, r, low in bites]; warm = metal(WARM, rust=.5)
    rimmed = pale(lambda c: (plaster(CROWN, 5)(c), c.lay(.5 * band(79.5, 80.6, c.z) * (np.abs(c.N[:, 2]) < .5), POST * .7), streaks(c, 88, .2), joints(c, (14, c.t, 7), dark=.14)))
    if ruin: _, torn_plan = roof_open(b, w, 9, plan, rz, 2.45, 2.3, 6.9, top_holes, brown, rimmed, 1.6, 1., fine=.7)
    else: b.roof(plan, rz, 2.2, 2.3, 6.9, torn, top_holes, brown, rimmed, 1.2, fine=.7)
    b.add([panel(put((0, 0, 79.6)), torn_plan if ruin else bitten(plan, torn) if torn else plan, back=True)], POST * .5, fine=.3)
    if hurt and not ruin: b.floor(box(-24, 24, -24, 24), 79.9, rgb(46, 40, 36), fine=.3)
    aerial = [(-13.6, -17.8, 24.2, .6), (-9.3, 9.4, 20.2, .55), (14.2, -2.7, 27.5, .65)]; grey = rgb(104, 104, 112)
    for k, (x, y, h, r) in enumerate(aerial):
        tilt = turned() if not hurt else turned(('y', (0, 14, 0)[k]), ('x', (-9, 0, 8)[k])) if not ruin else turned(('y', (64, -38, 30)[k]), ('x', (-20, 12, 46)[k])); b.on('body', lean=put((x, y, rz), tilt)); b.mast((0, 0, 0), h * (.96 if not ruin else (.5, .8, .7)[k]), r, grey, arms=[(h * .78, 4.4, 20), (h * .9, 3, 20)] if k == 2 else [(h * .8, 2.6, 70)]); b.box((-1.1, 1.1), (-1.1, 1.1), (-.3, .5), STONE, w=.15, fine=.6); b.on('body')
    duct(b, (-14.7, -8.6, rz), (-14.7, 13.4, rz) if not ruin else (-14.7, 1, rz - 2.4), 6.2, 3.2, warm)
    if not ruin: lifthouse(b, (-12.6, -5.2), (-5.6, 2.4), rz, 4.4, plaster(WARM * .96), metal(WARM * 1.12)); machine(b, (10.3, -13.5, rz) if not hurt else (16, 12, rz), (11, 8.2, 3.9), 2, paint=warm)
    b.vent((16, 15, rz), (4, 3.4, 2), 0, metal(STEEL_)) if not hurt else None; b.fan((-2, 17, rz), 1.7, None, metal(STEEL_ * 1.1)) if not ruin else None
    if ruin: machine(b, (12, 15, rz), (10, 7.6, 3.1), 2, 8, warm); lifthouse(b, (-13.4, -6.6), (-16, -9.4), rz, 3.6, plaster(WARM * .8), metal(WARM * .8))
    sign = lambda c: (c.lay(c.all, rgb(196, 196, 200)), c.lay(step(.5, .3, c.edge), POST * .7), c.__dict__.update(glow=c.glow + rgb(226, 232, 255) * .85 * (np.abs(c.N[:, 2]) < .5)[:, None]))
    [b.box((-4.4, 4.4), (-.2, .35), (83.2, 86.6), sign, at=[put((0, 0, 0), turned(('z', t))) @ put((0, 28.1, 0))], w=.12) for t in ((0, 90, 180, 270) if not hurt else (90, 270) if not ruin else (90,))]
    # What has come down, on every side: on the pavement, which lies 2.1 high
    bitsof = (POST * 1.1, LAV * .95, COAL * 2, rgb(92, 104, 118), POST * .7)
    if state == 'damaged': strewn(b, foot, 90, bitsof, (.3, 7), 2.3, (1.2, 2.9), 4, clumps=9); pile(b, (31, -15, 1.4), (5, 9), 2.4, (1, 8, 12), (POST, LAV, COAL * 2), ((4, 6), (2.4, 4), (1.2, 2.2)), 2); pile(b, (-9, -33, 1.4), (9, 4), 2, (0, 7, 10), (POST, LAV, COAL * 2), ((4, 6), (2.2, 3.6), (1.2, 2)), 5); pile(b, (-33, 12, 1.4), (4, 7), 1.7, (0, 6, 8), (POST, COAL * 2), ((4, 6), (2, 3.4), (1.2, 2)), 6); b.bent([(26.5, -14, 79), (14, -26.5, 79), (24, 0, 50), (-16, -24.6, 36)], 3, 4)
    if ruin: strewn(b, foot, 80, bitsof, (.3, 7.5), 2.3, (1.3, 3.2), 4, clumps=9); pile(b, (32, -12, 1.4), (6.5, 19), 5, (4, 15, 16), (POST, LAV * .9, COAL * 2), ((5, 9), (2.8, 5), (1.3, 2.4)), 3); pile(b, (8, -33, 1.4), (21, 5.5), 4.4, (3, 15, 16), (POST, LAV * .9, COAL * 2), ((5, 8), (2.8, 5), (1.3, 2.4)), 6); pile(b, (-33, 16, 1.4), (5, 13), 3, (1, 10, 10), (POST, COAL * 2), ((4, 7), (2.4, 4), (1.2, 2.2)), 8); pile(b, (10, 33, 1.4), (13, 4.5), 2.6, (1, 9, 10), (POST, COAL * 2), ((4, 7), (2.4, 4), (1.2, 2.2)), 9); b.bent([(24, -2, 60), (4, -24, 62), (16, -24, 50), (24, -14, 50), (-24, 16, 76), (-16, 24.5, 76)], 4, 5)
    b.casts(box(-29, 29, -29, 29), (-1, 11.6)); shades(b, w) if ruin else b.casts(box(-27.4, 27.4, -27.4, 27.4), (11.6, 88))
    return b
def fallen_high02():
    """What is left of it: its ground floor, above that torn storeys of black concrete through which one sees, floors that hang askew between them, and in the middle and over one corner what was above."""
    DARK_, PALE_, LAV = rgb(92, 90, 94), rgb(148, 144, 142), rgb(150, 147, 156); z0, floor = 11.7, 7.4; b = house('cbhigh02', 'rubble', plaster(DARK_), dict(bright=1.25, dusty=.25), 768, ('', 'n'), hidden=GONE)
    b.soot = [(-26, 10, 20, 13), (-26, -14, 34, 10), (-8, 27, 24, 13), (16, 27, 14, 10), (27, 12, 22, 12), (-10, -27, 20, 12), (20, -22, 12, 14), (30, -10, 1, 13), (-6, -31, 1, 13), (-31, 6, 1, 13), (8, 31, 1, 13), (0, 0, 16, 12), (-14, 14, 26, 9)]; b.burn = lambda coat, fires: sooty(coat, fires, 1., 5, size=.9)
    high = heights([(-27, 27, 62), (-27, 6, 36), (-27, -10, 47), (-27, -27, 40), (-8, -27, 27), (6, -27, 33), (27, -27, 14), (27, -10, 18), (27, 8, 34), (27, 27, 52), (8, 27, 31), (-10, 27, 44), (0, 0, 24)], 13, 3)
    wall = lambda c: (plaster(DARK_ * .95)(c), blotch(c, 1.35, .6, .16, 6, .8), c.lay(.55 * step(.45, .08, c.edge), rgb(158, 154, 152)), c.lay(.5 * step(.5, .66, cloud(c.P * V(1, 1, .2), .2, 12, 3)), COAL * 1.3), pocked(c, .6)); stone = lambda c: (plaster(rgb(112, 108, 106), 4)(c), blotch(c, 1.15, .7, .12, 8, .8), joints(c, (3, c.s, 0), dark=.16), pocked(c, .8))
    foot = box(-29.7, 29.9, -29.7, 29.9); wide = lambda side, x: opening(side, x, 18.6, 2, 8.4, deep=1.6, frame=.5, fill=lambda c, u, v: (c.lay(c.all, rgb(20, 18, 18)), c.lay(step(.5, .2, np.abs((u + 1.86) % 3.72 - 1.86)) * step(.35, .6, cloud(c.P, .5, side + 3, 2)), rgb(96, 90, 86))))
    b.walls(foot, (-3, 12), 2.6, [q for i in range(4) for q in (wide(i, 13.2), wide(i, 46.4), door(i, 29.8, 7.4, .2, 9, IRON, 'plain', deep=1.6))], [(29.9, -29.7, 17, 1.5), (-10, 29.9, 8, 7)], paint=stone, inside=rgb(60, 56, 54), trim=rgb(124, 120, 116), fine=.6)
    b.slab(box(-29, 29.2, -29, 29.2), 2.5, 4, crumbled(rgb(52, 48, 46), 4, .7), fine=.3); b.add([panel(put((0, 0, 11.7)), bitten(foot, [(29.9, -29.7, 19)], 3), [ragged(0, 1, (22, 21), 9, 17, .25)])], slab_(rgb(118, 114, 104), 4), fine=.5)                       # within its walls all is burnt: no lawn shines through
    skeleton(b, box(-27, 27, -27, 27), z0, floor, high, 8.9, wall, .1, .72, 1.7, 1.2, 4, 4.5, 2, rgb(64, 60, 60), fine=.72, spikes=.45)
    fallen_floors(b, box(-25.6, 25.6, -25.6, 25.6), [z0 + k * floor for k in range(1, 5)], lambda x, y: high(x, y) + 3, slab_(rgb(112, 108, 110), 6), 3, 9, (5, 20), 1.8, .45)
    conc = (PALE_, rgb(104, 100, 100), rgb(58, 54, 54)); pile(b, (-1, 0, 11), (25, 24), 15, (12, 26, 26), (PALE_, rgb(104, 100, 100), LAV * .8, rgb(58, 54, 54)), ((9, 14), (3.6, 7), (1.6, 3)), 3, steep=34, thick=1.4); pile(b, (29, -23, 1), (15, 17), 10, (6, 18, 18), conc, ((7, 12), (3.2, 6), (1.4, 2.8)), 4, steep=34)
    pile(b, (-8, -33, 1.4), (22, 5), 3.4, (2, 15, 14), conc, ((5, 8), (2.6, 4.6), (1.3, 2.4)), 6); pile(b, (-33, 8, 1.4), (5, 19), 3, (1, 12, 12), conc, ((5, 8), (2.4, 4.4), (1.2, 2.2)), 8); strewn(b, foot, 90, (*conc, LAV), (.3, 7.5), 2.3, (1.3, 3.2), 5, clumps=9)
    b.bent([(-25, 25, 46), (-26, -8, 34), (26, 24, 38), (4, -26, 24), (20, 8, 27), (-6, 26, 30), (10, -6, 24), (-10, 4, 26)], 3, 4.6)
    b.casts(box(-29, 29, -29, 29), (-1, 11.6)); b.casts(box(-27, -4, -3, 27), (11.6, 34)); b.casts(box(-27, 12, -27, -3), (11.6, 27)); b.casts(box(-4, 27, 3, 27), (11.6, 29)); return b

def cbhigh01(state):
    """A block of flats with one round corner: nine bands of pale brown concrete, between them walls of the same with broad windows, blinds in many of them, two stairs without windows behind; on the dark roof two long houses, a duct and a rusty skylight."""
    if state == 'rubble': return fallen_high01()
    hurt, ruin = state != 'whole', state == 'ruin'; BROWN, PALE, DEEP = rgb(148, 141, 121), rgb(210, 203, 178), rgb(124, 114, 104); tops = [13.4, 22.4, 31.4, 40.2, 48.8, 57.7, 66.7, 75.8]
    b = house('cbhigh01', state, plaster(BROWN), dict(whole={}, damaged=dict(bright=1.12, dusty=.3), ruin=dict(bright=1.12, dusty=.3))[state], 512 if not hurt else 640, ('', 'n'), hidden=GONE if hurt else [], keep=FORT + BAGS if not ruin else [])
    plan = rounded([(-28, -18), (29.5, -18), (29.5, 19.3), (-28, 19.3)], {0: 8}, 6); deep = rounded([(-27, -17), (28.5, -17), (28.5, 18.3), (-27, 18.3)], {0: 7.2}, 6)
    blast = dict(whole=Blast(), damaged=Blast([(29, -12, 47, 11), (4, -18, 30, 9), (-28, 6, 53, 8), (-6, 19, 36, 9)], [(29.5, -18, 15, 58, 80)]), ruin=Hollow((4, -18), {-9: None, 35: (6.5, 6.5), 44: (10.5, 10.5), 53: (11.5, 11.5), 62: (14.5, 14.5)}, [(29, 8, 40, 10), (-28, 6, 52, 9), (8, 19, 30, 9), (-14, 19, 62, 8)]))[state]                                     # in ruins its long front is cleft from the roof down to the fourth floor, and both halves of the roof hang into the cleft
    b.soot = dict(whole=[], damaged=[(29, -12, 50, 11), (29, 6, 66, 8), (4, -18, 33, 10), (-14, -18, 62, 8), (27, -16, 72, 14), (20, -12, 80, 11), (-4, 8, 80, 8), (-20, -14, 80, 7), (-28, 6, 56, 9), (-28, -8, 30, 8), (-6, 19, 39, 10), (16, 19, 64, 9), (18, 19, 20, 7), (30, 6, 2, 9), (4, -20, 1, 9), (-30, 4, 1, 9), (-8, 21, 1, 9)],
                  ruin=[(29, 8, 44, 14), (29, 12, 20, 11), (-6, -18, 50, 14), (14, -18, 28, 11), (-18, -18, 24, 11), (24, -12, 62, 19), (4, -4, 80, 13), (-20, 12, 80, 12), (16, 14, 80, 9), (-28, 4, 54, 13), (-28, -6, 24, 11), (8, 19, 34, 13), (-16, 19, 56, 12), (-14, 19, 18, 11), (30, 0, 2, 14), (0, -20, 1, 15), (-30, 0, 1, 14), (4, 21, 1, 15)])[state]
    if hurt: b.burn = lambda coat, fires: sooty(coat if not ruin else aged(coat, .92, .5), fires, 1., 2.5 if not ruin else 5, size=.74)
    b.strips = [(box(-29.2, 31.7, -19.1, 21.2), 77.6, [(x, y, r + 2) for x, y, r in blast.at(77.6)])]; shots = (0, .35, .7)[hurt + ruin]; pale = lambda coat: lambda c: (coat(c), shots and pocked(c, shots))
    def conc(seed):
        """One of the bands; in a house that is hit each of the three kinds has other stains"""
        def paint(c): plaster(BROWN)(c); c.lay(.75 * step(.9, .5, 4 - c.c) * (np.abs(c.N[:, 2]) < .5) + .6 * (c.N[:, 2] > .5), PALE); joints(c, (9.2, c.t, 0), dark=.13); hurt and (c.lay((.62 if not ruin else .8) * step(.52, .66, cloud(c.P * V(1, 1, .5), .13, 31 + seed, 3)), COAL * 1.5), pocked(c, shots, seed))
        return paint
    u_of = lap(deep)
    b.walls(plan, (-3, 1.9), 1.2, paint=pale(plaster(DEEP)), fine=.5, low=1.7); broken = (0, .38, .85)[hurt + ruin]
    def room(seed, lit, low=.3, high=4.8):
        """A floor of flats: grey green panes from edge to edge in thin dark frames, half drawn blinds behind many; on the side of the stairs pieces of wall between narrow windows"""
        def paint(c):
            u, v, up = u_of(c), c.c, np.abs(c.N[:, 2]) < .5; i, a = np.floor(u / 5.75), (u / 5.75) % 1; stairs = c.N[:, 0] < -.92; c.lay(c.all, rgb(150, 142, 132)); blotch(c, 1.05, .9, seed=seed); d = np.abs((u + 5.75) % 11.5 - 5.75); on = up * band(low, high, v, .12) * step(.16, .32, np.minimum(a, 1 - a) * 5.75) * np.where(stairs, step(2., 2.2, d), 1)
            c.lay(up * band(low - .3, high + .3, v, .1) * np.where(stairs, step(1.6, 1.8, d), 1), rgb(66, 64, 60)); who = np.c_[i, i * 0 + round(float(c.P[:, 2].mean())), i * 0 + seed] * 1.; r, q = men.noise(who, 1.37, seed), men.noise(who, 1.61, seed + 31); light = np.clip(.18 + .55 * r + .2 * step(low, high, v) + .22 * (cloud(c.P, .07, seed, 2) - .5), 0, 1); c.lay(on, mix(rgb(62, 68, 66), rgb(150, 158, 148), light)); c.rough = c.rough * (1 - .6 * on); c.lies -= on
            k = on * (q > .44) * step(-.06, .06, v - high + (high - low) * (.2 + 1.1 * (q - .44))); c.lay(.7 * k, rgb(160, 152, 136)); c.col = c.col * (1 - .14 * k * step(.2, .05, np.abs(v % .8 - .4)))[:, None]; c.glow = c.glow + mix(OFFICE, rgb(246, 214, 226), 1. * ((r * 7.3) % 1 > .6)) * (on * (r > np.quantile(r, 1 - lit) if lit else on * 0) * (.72 + .28 * q) * (1 - .25 * k))[:, None]
            if broken: lot = men.noise(who, 1.53, seed + 23); t = np.quantile(np.unique(lot.round(6)), broken); shattered(c, on, a * 5.75 - .2, v - low, 5.35, high - low, lot / t * broken, broken, seed); smoked(c, up * (lot < t) * (v > high), v - high, (a - .5) * 5.75, 5.75, seed, 3.)
        return paint
    closed = lambda c: (plaster(rgb(146, 136, 122), 5)(c), joints(c, (11.5, u_of(c), 0), dark=.16, wide=.25), streaks(c, 7.3, .3), c.lay(.8 * band(-2.2, 2.2, u_of(c) - 36, .1) * (c.z < 6.6), rgb(64, 58, 54)))                       # the ground floor has no windows: a closed wall and one door
    b.add(moulding(deep, [(0, 1.8), (0, 7.5)]), pale(closed), None, fine=.9); three = lambda all_, n: [h for h in all_ if all_.index(h) % 3 == n] if hurt else all_ if n == 0 else []; since = b.now()
    for n in range(3): band_(b, plan, [(-1.05, 0), (0, 0), (0, 4), (-1.05, 4)], conc(n), three([7.3] + [t for t in tops if t < 75], n), blast, mid=2, fine=.8)
    for n, (lit, group) in enumerate(((.62, [35.4, 61.7]), (.5, [44.2, 11.3]), (.7, [52.8, 26.4]), (.56, [17.4, 70.7]))):                                     # four kinds of floors, so that no two alike lie one upon the other
        band_(b, deep, [(0, 0), (0, 5.1)], room(n + 2, lit if not ruin else 0), group, blast, mid=2.5, fine=1)
    if hurt: levels = [t + 3.9 for t in tops if t < 75] + [11.2]; b.box((-14, 12), (-1 if ruin else -6, 6), (2, 78), dark_, fine=.25)
    if ruin: w = Opened(deep, (-.54, 79.7), 8.92, {4: side_cut(6, 17.5, 30, 9), 5: side_cut(6, 13.5, 34, 11), 6: side_cut(6, 12.5, 35, 13), 7: side_cut(6, 9.5, 38, 14), 8: side_cut(6, 9, 39, 16)}, None, 6); storeys(b, w, range(2, 9), rgb(140, 132, 120), 1.7, (0, 2.4), 5, leaning={6: (8, .4), 7: (14, 1)}, seed=5); hanging(b, w, [(7, .3, 60), (5, .7, 48), (8, .8, 68)], rgb(140, 132, 120), 6); iron_ends(b, w, (4, 6, 8), 2, seed=6); g = dice(7); scrap(b, [(*(w.line(w.cuts[k], g.uniform(-4, 1))[g.integers(1, 4)] + g.uniform(-2, 2, 2)), w.level(k) + .2) for k, n in ((4, 9), (5, 5), (7, 5)) for _ in range(n)], (BROWN * 1.1, PALE * .8, COAL * 1.7), (1.3, 3.4), 6, .8, 34)
    elif hurt: plates(b, deep, levels, blast, broken_floor(rgb(140, 132, 120)), 1.5, few=True); remains(b, deep, [h for h in levels if 24 < h < 74], blast.at, (BROWN * 1.1, PALE * .8, COAL * 1.7), 4, 6 if not ruin else 11, paint=crumbled(BROWN))
    # Two stairs without a window at the back
    for y0, y1 in ((-10, -4.3), (7, 12.7)): b.add(solid([[(-27.9, y0, z), (-25.6, y0, z), (-25.6, y1, z), (-27.9, y1, z)] for z in (1.8, 78.8 if not ruin or y0 < 0 else 44)], .2), pale(lambda c: (plaster(BROWN * .96)(c), streaks(c, 78, .25))), fine=.6)
    rz = 79.4; falls = [(x, y, r, 74) for x, y, r in blast.at(79)]; soil = gravel(rgb(88, 82, 66), (14, 12)); top_holes = dict(whole=[], damaged=[ragged(-2, -13, (4.5, 3), 4, 13)], ruin=[ragged(-8, 4, (8, 6), 6, 15)])[state]
    if ruin: roof_open(b, w, 8, plan, rz - .4, 1.35, .7, 3.2, top_holes, soil, pale(conc_top(BROWN, PALE, 78.9)), 1.6, 1., 1., fine=.85)
    else: b.roof(plan, rz - .4, 1.1, .7, 3.2, falls, top_holes, soil, pale(conc_top(BROWN, PALE, 78.9)), 1.2, fine=.85)
    grey = plaster(rgb(140, 130, 116), 5); lid = gravel(rgb(104, 98, 82), (9, 9)); hi = 84.1
    hut = lambda x, y, high, side: lifthouse(b, x, y, rz - .4, high - rz + .2, grey, lid, side, .25)
    hut((-23.4, -2.4 if not ruin else -11), (-9.3, -1.1), hi, 1); hut((11.8, 20), (-8.3 if not hurt else -1, 12.7), hi, 0)
    machine(b, (-7.5, 2.3, rz - .4), (7.8, 4.5, 3.6), 2) if not ruin else None; machine(b, (6.3, 5.7, rz - .4), (7.8, 4.6, 3.6), 2, 90)
    duct(b, (-18.9, 2.4, rz - .4), (-11.6, 2.4, rz - .4), 3., 2.4); duct(b, (8.2, -3.9, rz - .4), (8.2, 3, rz - .4), 3, 2.4) if not hurt else None
    sky_ = lambda c: (c.lay(c.all, rgb(138, 88, 56), .8), blotch(c, 1.2, .8, .2, 4), pane_(c, .55 * step(.1, .3, np.abs((c.a % 2.3) - 1.15) * -1 + .85) * (np.abs(c.LN[:, 2]) > .3), .3 + .25 * cloud(c.P, .12, 3, 2)), c.__dict__.update(glow=c.glow * .4))
    b.bar((-22, 10.2, rz - .4), (3 if not hurt else -7, 10.2, rz - .4), [(-4.5, -.3), (4.5, -.3), (4.5, .5), (0, 1.7), (-4.5, .5)], sky_, .15)
    b.vent((24.5, 14, rz - .4), (3.4, 3, 1.8), 0, metal(STEEL_)); b.fan((3, -13, rz - .4), 1.5, None, metal(STEEL_ * 1.1), high=1.2) if not ruin else None
    bitsof = (BROWN * 1.1, PALE * .9, COAL * 2, rgb(92, 104, 122), BROWN * .7)
    if state == 'damaged': strewn(b, plan, 90, bitsof, (.3, 9), .7, (1.1, 2.8), 4, clumps=9); pile(b, (32.5, -8, 0), (5, 9), 2.4, (1, 8, 12), (BROWN, PALE * .9, COAL * 2), ((4, 6), (2.2, 4), (1.2, 2.2)), 2); pile(b, (4, -21.5, 0), (9, 4.5), 2.2, (1, 7, 10), (BROWN, PALE * .9, COAL * 2), ((4, 6), (2.2, 4), (1.2, 2.2)), 5); pile(b, (-8, 22.5, 0), (8, 4), 1.9, (0, 6, 8), (BROWN, COAL * 2), ((4, 6), (2, 3.6), (1.2, 2.2)), 6); b.bent([(28.5, -10, 56), (4, -17.5, 34), (20, -17, 76)], 3, 4)
    if ruin:                                                             # the roof has folded along a ridge, and the floors below it are pressed together
        b.pieces = [p for p in b.pieces if p.sheets]; b.sink(since, folded([(-30, -20, 2), (4, -20, 15), (31, -20, 3.5), (31, 21, 1), (-30, 21, 8), (2, 3, 8)], [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5)]), 34, 78)
        strewn(b, plan, 80, bitsof, (.3, 10), .7, (1.2, 3.2), 4, clumps=9); pile(b, (33, -6, 0), (6.5, 17), 5, (4, 14, 16), (BROWN, PALE * .8, COAL * 2), ((5, 9), (2.6, 5), (1.3, 2.4)), 3); pile(b, (4, -23, 0), (21, 6), 4.2, (3, 14, 16), (BROWN, PALE * .8, COAL * 2), ((5, 8), (2.6, 5), (1.3, 2.4)), 6); pile(b, (-32, 8, 0), (5, 12), 3, (1, 10, 10), (BROWN, COAL * 2), ((4, 7), (2.4, 4), (1.2, 2.2)), 8); pile(b, (6, 24, 0), (14, 5), 3, (2, 10, 10), (BROWN, COAL * 2), ((4, 7), (2.4, 4), (1.2, 2.2)), 9); b.bent([(28.5, 8, 44), (0, -17, 52), (10, -14, 56), (26, 2, 58)], 3, 5)
    inner_ = box(-27.2, 28.6, -17.2, 18.4); b.casts(inner_, (-1, 79)) if not ruin else (b.casts(inner_, (-1, 34)), b.casts(box(-27.2, -8, -17.2, 18.4), (34, 72)), b.casts(box(16, 28.6, -17.2, 18.4), (34, 74)), b.casts(box(-8, 16, 0, 18.4), (34, 68))); ruin or b.casts(box(-23, -3, -9, -1.5), (79, 84)); ruin or b.casts(box(12, 19.6, -8 if not hurt else -1, 12.4), (79, 84))
    return b
def fallen_high01():
    """What is left of the flats: one corner still stands four floors high, elsewhere torn walls of one or two, the rest lies between them and over the pavement; two steel beams stick out."""
    BROWN, PALE = rgb(128, 118, 108), rgb(176, 166, 148); b = house('cbhigh01', 'rubble', plaster(BROWN), dict(bright=1.22, dusty=.25), 640, ('', 'n'), hidden=GONE); z0, floor = 1.4, 9.
    b.soot = [(-24, 10, 22, 11), (-10, 18, 12, 9), (-26, -8, 12, 9), (6, -17, 8, 9), (28, 6, 10, 9), (20, -12, 10, 10), (0, 0, 16, 9), (31, -4, 1, 11), (2, -21, 1, 11), (-31, 4, 1, 10), (6, 22, 1, 11)]; b.burn = lambda coat, fires: sooty(coat, fires, 1., 5)
    high = heights([(-27, 18, 36), (-10, 18, 22), (10, 18, 15), (28, 18, 18), (28, 0, 14), (28, -17, 9), (10, -17, 13), (-8, -17, 15), (-22, -14, 22), (-27, 0, 25)], 8, 3)
    def wall(c): z = (c.z - 7.3) % floor; plaster(BROWN)(c); c.lay(.5 * band(3.2, 4, z, .1), PALE); blotch(c, 1.3, .6, .16, 6, .8); c.lay(.5 * step(.45, .08, c.edge), PALE); c.lay(.5 * step(.5, .66, cloud(c.P * V(1, 1, .3), .2, 12, 3)), COAL * 1.4); pocked(c, .6)
    b.slab(box(-29.5, 31, -19.5, 21), .6, 3, crumbled(rgb(54, 49, 45), 4, .7), fine=.3)
    flat = [(-22, -17), (28, -17), (28, 18), (-27, 18), (-27, -12)]; skeleton(b, flat, z0, floor, high, 9.5, wall, .3, .84, 2.6, 1.1, 4, 4, 2, rgb(70, 64, 58), fine=.7, spikes=.15); b.walls(rounded([(-28, -18), (29.5, -18), (29.5, 19.3), (-28, 19.3)], {0: 8}, 4), (-3, 3), 1.2, paint=sooty(plaster(BROWN * .9), (), 1, 5), fine=.5, low=1.7)
    fallen_floors(b, box(-25.5, 27, -15.5, 16.8), [11.2, 20.2, 29], lambda x, y: high(x, y) + 2, slab_(rgb(118, 110, 102), 6), 3, 8, (6, 20), 1.7, .4); tones = (BROWN * 1.15, PALE * .9, rgb(98, 90, 84), rgb(56, 52, 50))
    pile(b, (3, 0, 1), (27, 18), 14, (11, 26, 26), tones, ((8, 13), (3.4, 6.6), (1.5, 2.9)), 3, steep=34, thick=1.4); pile(b, (30, -10, 0), (12, 14), 7, (4, 15, 16), tones, ((6, 10), (3, 5.4), (1.4, 2.6)), 4); pile(b, (2, -23, 0), (24, 6), 4.4, (3, 14, 14), tones, ((5, 9), (2.6, 5), (1.3, 2.4)), 6); pile(b, (-32, 6, 0), (5, 14), 3.4, (1, 10, 10), tones, ((5, 8), (2.4, 4.4), (1.2, 2.2)), 8); pile(b, (6, 24, 0), (20, 5), 3.4, (2, 11, 12), tones, ((5, 8), (2.4, 4.4), (1.2, 2.2)), 9)
    strewn(b, box(-28, 29.5, -18, 19.3), 90, (*tones, rgb(88, 98, 112)), (2, 11), .7, (1.3, 3.2), 5, clumps=8); girder(b, (10, 7, 6), (14, 9, 30), 2, 1.8); girder(b, (14, 9, 29.5), (19, 6, 45), 2, 1.8); girder(b, (20, -6, 5), (26, -4, 37), 2, 1.8); girder(b, (-9, -4, 8), (-15, -9, 31), 2, 1.8); girder(b, (-16, -8, 15), (8, -14, 12), 1.7, 1.5); b.bent([(-24, 16, 38), (-24, -4, 26), (10, 17, 14), (24, 14, 18), (0, -12, 13)], 3, 6)
    b.casts(box(-27, -8, -12, 18), (-1, 22)); b.casts(box(-8, 27, -16, 17), (-1, 12)); return b

ROOMS = (lambda g: np.concatenate([np.full(int(g.integers(1, 5)), g.uniform()) for _ in range(1600)]))(np.random.default_rng(12))          # which windows belong to one room: they are lit together
def panes(c, u, v, cell, low, high, lit, broken=0., seed=3, tone=rgb(208, 192, 150), night=rgb(132, 226, 224), wide=23.17, bright=1., singed=0.):
    """A row of windows of the European tower: seven panes of one field with dark frames and a rail, a brown post on each side of it. u: along the row, v: up it, cell: a number for each field. What is lit are rooms of one to four panes, in each field others. singed: behind so many of them all has burnt brown."""
    u = u % wide; side = np.minimum(u, wide - u); n = 7; w = (wide - 2.6) / n; x = np.clip(u - 1.3, 0, wide - 2.61); i, a = np.floor(x / w), (x / w) % 1; number = (cell * n + i).astype(int); up = np.abs(c.N[:, 2]) < .5; on = up * step(1.25, 1.45, side) * step(.22, .36, np.minimum(a, 1 - a) * w) * step(-.1, .1, np.minimum(v - low, high - v)); rail = on * band(.30, .36, (v - low) / (high - low), .02)
    c.lay(c.all, tone); blotch(c, 1.05, .93, seed=seed); c.lay(up * step(-.12, .08, np.minimum(v - low + .4, high + .4 - v)), rgb(50, 43, 44)); who = np.c_[number, number * 0, number * 0 + seed] * 1.; r, q = men.noise(who, 1.37, seed), men.noise(who, 1.71, seed + 5); k = (v - low) / (high - low)
    pane_(c, on, np.clip(.3 + .95 * (r - .36) + .3 * k + .25 * (cloud(c.P * V(1, 1, .6), .06, 4, 2) - .5), .06, 1), .45); c.col = c.col * (1 - on[:, None] * V(.12, .03, -.12)); drawn = on * (q > .54) * step(-.02, .02, k - 1 + np.where(q > .7, 1., .5 * r + .25)) * (.6 + .4 * step(.1, .2, np.abs(a - .5))); c.lay(.62 * drawn, rgb(176, 168, 168)); c.lay(rail, rgb(62, 54, 54)); post = up * step(1.3, 1.1, side) * band(low - .5, high + .5, v, .1); c.lay(post, rgb(112, 74, 50)); c.lay(.6 * post * step(.3, .1, np.abs(side - .2)), rgb(60, 40, 32))
    c.glow = c.glow + night * (on * (1 - rail) * (ROOMS[number % len(ROOMS)] < lit) * (.72 + .28 * r) * (1 - .25 * drawn))[:, None]
    if singed: c.lay(.9 * on * (men.noise(np.c_[np.floor(number / 2.4), number * 0, number * 0 + seed] * 1., 1.43, seed + 41) > 1 - singed), mix(rgb(44, 30, 24), rgb(142, 92, 58), cloud(c.P, .42, 15, 3)))
    if broken: lot = men.noise(who, 1.53, seed + 23); t = np.quantile(np.unique(lot.round(6)), broken); shattered(c, on, a * w - .25, v - low, w - .5, high - low, lot / t * broken, broken, seed); smoked(c, up * (lot < t) * step(1., 1.3, side), v - high, (a - .5) * w, w * 1.6, seed, 3.); c.lay(.5 * post * step(.5, .65, cloud(c.P * V(1, 1, .3), .3, 8, 3)), COAL * 1.5)
    c.col = c.col * (1.3 + 1.05 * on * bright + .7 * post)[:, None]
def cbeurocnd(state):
    """A tower of flats as they stand in Europe: cream ledges round three sides, tall rows of windows with brown posts between them, the same rows behind flat bands on its fourth side; on its pale grey roof four small glass gables, and the house of the lifts with two pipes and an aerial."""
    if state == 'rubble': return fallen_eurocnd()
    hurt, ruin = state != 'whole', state == 'ruin'; CREAM, SHADY, ROOF = rgb(224, 206, 160), rgb(150, 136, 110), rgb(120, 120, 120)
    b = house('cbeurocnd', state, plaster(CREAM), dict(whole=dict(bright=1.08), damaged=dict(bright=1.22, dusty=.3), ruin=dict(bright=1.38, dusty=.35))[state], 768, hidden=GONE if hurt else [], keep=FORT + BAGS if not ruin else [])
    F = 12.86; out = [(41.6, 40.2), (-41.6, 40.2), (-41.6, -31.3), (-32.7, -40.2), (41.6, -40.2)]; deep = [(41.6, 35.1), (-35.6, 35.1), (-35.6, -26.6), (-27.8, -34.4), (41.6, -34.4)]; body = [deep[3], (39.3, -34.4), (39.3, 35.1), deep[1], deep[2]]
    blast = dict(whole=Blast(), damaged=Blast([(6, -36, 58, 13), (41, 10, 40, 10), (-38, 8, 70, 11), (8, 38, 44, 11)], [(41.6, -38, 19, 70, 103)]), ruin=Hollow((41.6, -40.2), {-9: None, 36: (24, 21), 48: (38, 31), 61: (35, 36), 76.5: None}, [(-38, 6, 66, 14), (12, 38, 50, 14), (-20, 38, 28, 10)], [(-40, 38, 18, 76, 103)]))[state]                      # in ruins the front corner is blown out at half height, and what stands above it has sunk into the hole
    b.soot = dict(whole=[], damaged=[(6, -37, 62, 13), (-22, -36, 30, 10), (41, 10, 44, 12), (41, -18, 24, 9), (41, 24, 78, 9), (38, -34, 90, 17), (24, -22, 103, 15), (-8, 6, 103, 11), (-26, 26, 103, 9), (-37, 8, 74, 12), (-37, -12, 34, 10), (8, 37, 48, 13), (-22, 37, 84, 11), (28, 37, 22, 9), (42, -6, 2, 11), (4, -42, 1, 12), (-43, 6, 1, 11), (-6, 42, 1, 12)],
                  ruin=[(-4, -37, 66, 18), (-20, -36, 24, 14), (16, -37, 34, 15), (41, 12, 60, 17), (41, 20, 26, 14), (41, -14, 30, 15), (30, -24, 84, 26), (8, -8, 103, 18), (-28, 24, 98, 18), (-20, -24, 103, 13), (-38, 6, 70, 17), (-38, -10, 34, 14), (12, 38, 54, 18), (-20, 38, 32, 14), (26, 38, 84, 13), (43, 0, 2, 17), (0, -43, 1, 19), (-43, 4, 1, 17), (2, 43, 1, 19)])[state]
    if hurt: b.burn = lambda coat, fires: sooty(coat if not ruin else aged(coat, 1., .25), fires, 1., 2.5 if not ruin else 5, size=.72 if not ruin else .62)
    b.strips = [(box(-43.5, 43.9, -41.7, 42.8), z, [(x, y, r + 3) for x, y, r in blast.at(z)]) for z in (11, 101.1)]; shots = (0, .1, .3)[hurt + ruin]; pale = lambda coat, seed=3: lambda c: (coat(c), shots and (c.lay((.5 if not ruin else .84) * step(.53, .67, cloud(c.P * V(1, 1, .5), .1, 31 + seed, 3)), COAL * 1.6), pocked(c, shots, seed)))
    levels = [F * k for k in range(1, 8)]; top = 103.1; u_of = lap(deep); broken = (0, .36, .62)[hurt + ruin]; burnt_ = (0, 0, .45)[hurt + ruin]; lit = (.66, .42, 0)[hurt + ruin]
    def row(kind, low=2.9, high=9.9): return lambda c: panes(c, u_of(c), c.c, np.floor(u_of(c) / 23.17) + 12 * kind, low, high, lit, broken, 3 + kind, CREAM * .93, singed=burnt_, bright=1. if not ruin else 1.7)
    lip = pale(lambda c: (plaster(CREAM, 4)(c), c.lay(.3 * (c.N[:, 2] < -.2), SHADY), joints(c, (13.9, np.where(np.abs(c.N[:, 2]) < .5, c.t, 99), 7), dark=.13)))
    walls_ = deep
    if ruin:
        walls_ = deep[:4]; hull_ = [(-27.8, -34.4), (40.1, -34.4), (40.1, 35.1), (-35.6, 35.1), (-35.6, -26.6)]; cuts = {5: corner_cut(1, 14, 8, .9), 6: corner_cut(1, 19, 13, .9), 7: corner_cut(1, 20, 14, .9), 8: corner_cut(1, 32, 22, .9), 9: corner_cut(1, 33, 24, .95), 10: corner_cut(1, 31, 30, .9), 11: corner_cut(1, 24, 29, .9)}
        open_ = Opened(hull_, (0, 102.88), F / 2, cuts, {0: [(-20, 82, (8, 5)), (-14, 26, (9, 6))], 1: [(14, 30, (9, 7)), (20, 86, (8, 5))]}, 5, stump=.2); since = b.now()
    b.add(moulding(walls_, [(0, -3), (0, F)], False), row(0, 1.2, 9.4), fine=.9); ledge = [(-5.7, -3.5), (0, -2.1), (0, 0), (-5.7, 0)]
    bend = {} if not hurt else {F * 5: (-41, 40, 52, 5), F * 3: (-8, 40, 34, 4), F * 6: (-41, -30, 44, 4.4), F * 2: (20, -40, 38, 3.6), F * 4: (-41, 8, 30, 3.4)}                     # ledges that hang: that is how one knows from any side that it has been hit
    band_(b, out, ledge, lip, [h for h in levels if h not in bend], blast, mid=-1, closed=False, fine=.62)
    for n, (h, (x, y, r, deep_)) in enumerate(bend.items()):
        for piece in left(out, blast.at(h - 1)) if blast.at(h - 1) else [out]: b.add(sagging(piece, ledge, lambda u, v: deep_ * step(r, 0, np.hypot(u - x, v - y))), pale(lip, n), put((0, 0, h)), fine=.55)
    for kind, group in enumerate(([F * 2, F * 6], [F * 5, F * 1], [F * 4], [F * 3, F * 7])): band_(b, walls_, [(0, 0), (0, F - .2)], row(kind + 1), group, blast, mid=6, closed=False, fine=.95)
    # The side without ledges: fields of seven panes, each floor with other rooms lit, behind flat bands, in a frame
    w = Wound([(-35.6, -34.4), (40.1, -34.4), (40.1, 35.1), (-35.6, 35.1)], (-3, top - 1), [(x, y, r, low) for x, y, r, low, _ in blast.falls], {1: [(y - .3, h, (r * .9, r * .8)) for x, y, h, r in blast.balls if x > 40]}); turn = np.array([[0, -1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.]]); up_ = np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
    if ruin:
        w = open_; u_ = lambda c: np.where(np.abs(c.N[:, 0]) > .5, c.y + 34.4, c.x + 29.4); k_ = lambda c: np.floor(np.maximum(c.z, 0) / F); skin(b, w, lambda c: panes(c, u_(c), np.maximum(c.z, 0) % F, np.floor(u_(c) / 23.17) + 3 * k_(c) + 120 + 40 * (np.abs(c.N[:, 0]) > .5), 1.5, 10, lit, broken, 11, CREAM * .93, singed=burnt_, bright=1.7), .9, None, False, (0, 1), fine=.95)
    elif hurt: skin(b, w, lambda c: panes(c, c.y + 34.4, np.maximum(c.z, 0) % F, np.floor((c.y + 34.4) / 23.17) + 3 * np.floor(np.maximum(c.z, 0) / F) + 120, 1.5, 10, lit, broken, 11, CREAM * .93, singed=burnt_), .9, None, False, (1,), fine=.95)
    else:
        kinds = [[] for _ in range(8)]; [kinds[(3 * k + m) % 8].append(put((40.1, -34.4 + 23.17 * m, F * k)) @ up_) for m in (1, 0, 2) for k in range(8)]                      # the first place is the one in the middle: its shade is painted for all
        for n, at in enumerate(kinds): b.add([panel(np.eye(4), box(0, 23.17, 0, F))], lambda c, n=n: panes(c, c.a, c.b, c.a * 0 + 80 + n, 1.5, 10, lit, 0, 11, CREAM * .93), at, fine=1.3)
        b.add([panel(put((40.1, -34.4, -3)) @ up_, box(0, 69.5, 0, 3))], SHADY, fine=.3)
    strip = solid([[(x, y, z) for y, z in ((0, 0), (-1.5, 0), (-1.5, 3.4), (0, 3.4))] for x in (0, 1)], .2)
    b.share(strip, lip, [put((40.1, -34.4, h - 2.5)) @ turn @ put((a, 0, 0)) @ np.diag([e - a, 1, 1, 1.]) for h in levels for a, e in w.spans(1, h - .8, 2.5, 67)], fine=.55)
    for y, z0, h in ((-34.4, -3, min(top - 2, 999 if not blast.falls else 78) if not ruin else 37), (32.3, -3, top - 2)) + (((-34.4, 77, top - 2),) if ruin else ()): b.box((39.9, 41.6), (y, y + 2.8), (z0, h), pale(lambda c: (plaster(CREAM, 6)(c), joints(c, (F, c.z, 0), dark=.14, wide=.3), streaks(c, 100, .22))), fine=.6)
    if ruin:
        b.box((-16, 12), (-10, 16), (2, 98), dark_, fine=.2); storeys(b, w, range(4, 13), jut=(-.5, 3), leaning={8: (9, .4), 9: (13, 1), 10: (17, 1.6), 11: (12, .4)}, seed=6, cross=10); hanging(b, w, [(10, .35, 64), (8, .7, 50), (11, .15, 72), (6, .5, 38)], seed=5, size=((6, 10), (5, 9))); iron_ends(b, w, (6, 9, 11), 2, seed=6); g = dice(6)
        scrap(b, [(*(q + g.uniform(-2, 2, 2)), w.level(k) + .3) for k, n in ((5, 12), (6, 8), (8, 7)) for q in [w.line(w.cuts[k], g.uniform(-4, 1))[g.integers(1, 4)] for _ in range(n)]], (CREAM * .8, CREAM * .5, COAL * 1.8), (1.6, 4.4), 6, .8, 34)
        floors = [h for h in np.arange(77, 102, F / 2)]; plates(b, body, floors, Blast([], [(-40, 38, 18, 76, 103)]), broken_floor(), 1.5, fine=.35)
    elif hurt: floors = [h - .1 for h in levels] + [h - F / 2 for h in levels if h > 40]; plates(b, body, floors, blast, broken_floor(rgb(150, 142, 126)), 1.5, fine=.35, few=True); b.box((-16, 20), (-12, 14), (2, 98), dark_, fine=.2); remains(b, body, [h for h in floors if 20 < h < 98], blast.at, (CREAM * .8, CREAM * .55, COAL * 1.8), 4, 4 if not ruin else 3, (1.8, 4.6), 1, crumbled(CREAM * .7))
    falls = [(x, y, r, 99) for x, y, r in blast.at(102)]; stone = pale(lambda c: (plaster(CREAM, 4)(c), joints(c, (13.9, c.t, 7), dark=.13)), 2); holes = dict(whole=[], damaged=[ragged(12, -16, (7, 5.5), 4, 15)], ruin=[ragged(-14, 12, (9, 7), 6, 15)])[state]; grey = gravel(ROOF, (17, 14)); edge = np.array(out); edge = bitten(edge, falls) if falls else edge
    b.add(moulding(edge, [(0, top - 2.3), (0, top)], True), stone, fine=.55); b.add([panel(put((0, 0, top)), edge, [l for l in holes])], lambda c: (stone(c), c.lay(step(1.2, .8, np.maximum(np.maximum(np.abs(c.x + .7) - 34.2, np.abs(c.y - .4) - 33.8), (-(c.x + .7) - (c.y - .4)) * .707 - 42.6)), ROOF * .9)), fine=.3)
    b.add([panel(put((0, 0, top - 2.3)), edge, back=True)], SHADY * .8, fine=.2)
    b.roof([(-27.8, -34.3), (34.3, -34.3), (34.3, 35), (-35.5, 35), (-35.5, -26.6)], 103.4, 2.1, 3.1, .4, falls, holes, grey, stone, 1.4, fine=.66)
    b.floor(bitten(box(-30, 30, -30, 30), [(x, y, r * 1.1) for x, y, r in blast.at(97)]), 97, rgb(44, 40, 38), fine=.2) if holes else None
    gable = lambda c: (c.lay(c.all, rgb(132, 88, 58), .8), pane_(c, .8 * step(.35, .2, np.abs((c.b % 1.9) - .95) - .55) * (np.abs(c.LN[:, 2]) > .3) * step(.25, .45, c.edge), .34 + .3 * cloud(c.P, .12, 3, 2)))
    for x, y in [(-22.2, 21.2), (8, 21.2)] + [(-22.2, -19.5)] * (not ruin) + [(8, -19.5)] * (not hurt): b.bar((x - 2.3, y, 103.3), (x + 2.3, y, 103.3), [(-4.8, 0), (4.8, 0), (0, 3.1)], gable, .12, fine=1.3)
    machine(b, (-7, .3, 103.4), (8.4, 5, 2.6), 2, 0, metal(rgb(120, 108, 92))); duct(b, (-7, -6.4, 103.4), (-7, -2, 103.4), 2.6, 1.7, metal(rgb(132, 118, 98))); duct(b, (-7, 2.6, 103.4), (-7, 7.2, 103.4), 2.6, 1.7, metal(rgb(132, 118, 98)))
    b.on('body', lean=put((26, 0, 103.4), turned(('y', -7), ('x', 9))) @ put((-26, 0, -104.6)) if ruin else None); lifthouse(b, (18.6, 33.9), (-10.9, 11.7), 103.2, 11.8, pale(plaster(CREAM * .96, 4)), gravel(ROOF * 1.06, (8, 8)), 2, .2, False)
    for y in (-1.6, 1.8): b.round([(0, 1), (5.2, 1), (5.2, 1.25), (5.9, 1.25), (5.9, .7), (4.6, .7), (4.6, 0)], put((29.5, y, 115.6), UP), metal(rgb(96, 92, 90)), 10, w=0, fine=.8)
    if not ruin: b.mast((21.4, -7.5, 115.6), 18.4, .32, rgb(96, 96, 104), arms=[(13.5, 3, 30), (16, 2, 30)])
    b.on('body')
    if ruin: b.sink(since, folded([(-43, -42, 0), (0, -42, .6), (43, -42, 12), (43, 10, 1), (43, 43, 0), (-43, 43, 0)], [(0, 1, 5), (1, 2, 3), (1, 3, 5), (3, 4, 5)]), 57, 77)
    col = CREAM * .8; bitsof = (col, CREAM * .95, COAL * 2, rgb(98, 110, 126), col * .6); foot = box(-41.6, 41.6, -40.2, 40.2)
    if state == 'damaged': strewn(b, foot, 90, bitsof, (-4, 11), .8, (1.4, 3.4), 4, clumps=10); pile(b, (41, -38, 0), (11, 9), 3, (2, 10, 14), (col, CREAM * .55, COAL * 2), ((5, 8), (2.6, 4.6), (1.3, 2.6)), 2); pile(b, (4, -43, 0), (12, 5.5), 2.6, (1, 9, 12), (col, CREAM * .55, COAL * 2), ((5, 7), (2.4, 4.4), (1.3, 2.4)), 5); pile(b, (-43, 8, 0), (5, 11), 2.4, (1, 8, 10), (col, CREAM * .55, COAL * 2), ((5, 7), (2.4, 4.4), (1.3, 2.4)), 6); pile(b, (10, 43, 0), (12, 5), 2.4, (1, 8, 10), (col, CREAM * .55, COAL * 2), ((5, 7), (2.4, 4.4), (1.3, 2.4)), 7); b.bent([(36, -30, 84), (6, -34, 66), (26, -33.5, 95), (40.5, 10, 46)], 3, 5)
    if ruin: strewn(b, foot, 56, bitsof, (-4, 12), .8, (1.5, 3.8), 4, clumps=10); pile(b, (45, -16, 0), (9, 26), 6, (4, 14, 13), (col, CREAM * .55, COAL * 2), ((6, 11), (3, 6), (1.5, 2.8)), 3); pile(b, (6, -44, 0), (28, 8), 5.4, (5, 14, 13), (col, CREAM * .55, COAL * 2), ((6, 11), (3, 6), (1.5, 2.8)), 6); pile(b, (-43, 14, 0), (7, 20), 4, (2, 10, 9), (col, CREAM * .55, COAL * 2), ((5, 9), (2.8, 5), (1.4, 2.6)), 8); pile(b, (8, 44, 0), (22, 7), 4, (2, 10, 9), (col, CREAM * .55, COAL * 2), ((5, 9), (2.8, 5), (1.4, 2.6)), 9); b.bent([(30, -16, 60), (-2, -34, 74), (16, -26, 70), (38, 2, 88), (-34, 24, 90)], 3, 6)
    inner_ = box(-35, 41, -34, 34.6); shades(b, w) if ruin else b.casts(inner_, (-1, 101)); inner_ = np.minimum(out, (39.4, 99)); b.casts(np.minimum(edge, (39.4, 99)) if not falls else bitten(inner_, falls), (100.9, 103)); b.casts(box(19, 33.5, -10.5, 11.3), (103, 114.6))              # on the side without ledges nothing stands out: a shade there would lie over the glass as if it were a hole
    if not ruin: [b.casts(bitten(inner_, blast.at(h)) if blast.at(h) else inner_, (h - 1.6, h - .2)) for h in levels]
    return b
def fallen_eurocnd():
    """What is left of the European tower: low, as the old one: walls of one floor or two with their tall windows, cream ledges that lie aslant across the heap, and the house of the lifts, tipped over."""
    CREAM = rgb(186, 170, 134); b = house('cbeurocnd', 'rubble', plaster(CREAM), dict(bright=1.1, dusty=.3), 768, hidden=GONE); z0, floor = 0., 12.86
    b.soot = [(-30, 20, 14, 13), (-34, -10, 10, 12), (-6, 34, 12, 12), (24, 34, 8, 12), (40, 14, 8, 13), (-10, -34, 10, 12), (20, -20, 10, 14), (0, 4, 18, 13), (44, -14, 1, 14), (-2, -43, 1, 15), (-42, 10, 1, 13), (10, 42, 1, 14)]; b.burn = lambda coat, fires: sooty(coat, fires, 1., 5)
    high = heights([(-35, 34, 25), (-12, 34, 18), (10, 34, 11), (40, 34, 21), (40, 10, 14), (40, -12, 8), (40, -34, 6), (16, -34, 9), (-8, -34, 14), (-34, -28, 23), (-35, 0, 17)], 5, 3)
    wall = lambda c: (plaster(CREAM * .92)(c), blotch(c, 1.25, .62, .13, 6, .8), c.lay(.5 * step(.5, .1, c.edge), CREAM * 1.15), c.lay(.55 * step(.5, .66, cloud(c.P * V(1, 1, .3), .17, 12, 3)), COAL * 1.4), pocked(c, .6)); tones = (CREAM, CREAM * .78, rgb(112, 106, 98), rgb(60, 56, 52))
    b.slab([(-29.5, -38), (43, -38), (43, 38), (-38, 38), (-38, -29)], .6, 3, crumbled(rgb(54, 49, 45), 4, .7), fine=.3)
    skeleton(b, [(-27.8, -34.4), (40.1, -34.4), (40.1, 35.1), (-35.6, 35.1), (-35.6, -26.6)], z0, floor, heights([(-35, 34, 19), (-12, 34, 16), (10, 34, 11), (40, 34, 20), (40, 10, 12), (40, -12, 7), (40, -34, 9), (16, -34, 5), (-8, -34, 6), (-34, -28, 9), (-35, 0, 7)], 4, 3), 10.5, wall, .12, .8, 2.4, 1.3, 5, 4, 3, rgb(82, 74, 64), fine=.55, spikes=.3)
    up = pile(b, (1, -2, 0), (43, 40), 21, (6, 34, 32), tones, ((8, 13), (3.8, 7), (1.8, 3.4)), 3, steep=34, thick=1.4); pile(b, (42, -28, 0), (17, 18), 8, (5, 18, 16), tones, ((8, 12), (3.4, 6.2), (1.6, 3)), 4, thick=1.4); pile(b, (-8, -42, 0), (30, 9), 6, (3, 18, 16), tones, ((7, 10), (3, 5.6), (1.5, 2.8)), 6); pile(b, (-43, 8, 0), (8, 22), 5, (2, 14, 13), tones, ((7, 10), (3, 5), (1.4, 2.6)), 8); pile(b, (4, 44, 0), (28, 6.5), 4.2, (3, 14, 12), tones, ((7, 10), (3, 5), (1.4, 2.6)), 9)
    felt = slab_(rgb(112, 110, 110), 4); rest = lambda c: (plaster(CREAM * 1.1, 4)(c), c.lay(.75 * step(.48, .6, cloud(c.P, .14, 9, 3)), COAL * 1.6)); fallen_roof(b, [(37, 36), (-37, 36), (-37, -28), (-29, -36), (37, -36)], 13, .8, felt, rest, 4, high=2.6, wide=2.6, thick=1.7, missing=(1, 5, 8, 10), heap=up, rough=.5)
    lip = lambda c: (plaster(CREAM * 1.12, 4)(c), joints(c, (13.9, c.a, 7), dark=.14), c.lay(.6 * step(.5, .66, cloud(c.P, .12, 9, 3)), COAL * 1.6), c.lay(.8 * step(3, .5, np.minimum(c.a, 40 - c.a)), COAL * 1.8)); beam = [(-3, -1.1), (3, -1.1), (3, .9), (-3, .9)]
    for a, e in (((-50, -34, 1), (-22, -46, 6)), ((48, 12, 1), (41, 44, 9)), ((-46, 20, 1), (-38, -8, 11)), ((16, -50, 1), (44, -38, 8))): b.bar(a, e, beam, lip, .2, fine=.55)
    b.on('body', lean=put((16, 10, 17), turned(('y', 21), ('x', -15), ('z', 31)))); b.box((-6, 6), (-8, 8), (-7, 5), pale_(CREAM), w=.2, fine=.6); b.on('body')
    strewn(b, box(-41.6, 41.6, -40.2, 40.2), 90, (*tones, rgb(92, 102, 116)), (0, 12), .8, (1.6, 4), 5, clumps=9); b.bent([(-33, 33, 15), (-30, -27, 7), (37, 33, 15), (4, 30, 9), (37, 6, 9), (2, 0, 21)], 4, 5)
    b.casts(box(-36, 37, -35, 35), (-1, 5)); b.casts(box(-22, 23, -22, 19), (4, 14)); return b
def splinter(c): crack, who = splinters(c, 9., 6, .3); c.col = c.col * (1 - .5 * crack + .2 * (who - .5))[:, None]
def pale_(tone): return lambda c: (plaster(tone, 4)(c), c.lay(.6 * step(.5, .66, cloud(c.P, .1, 9, 3)), COAL * 1.6), pocked(c, .6))

def cbhigh02_tr(state):
    """The pavement round the office tower: large pale flags within a kerb."""
    hurt = state != 'whole'; b = house('cbhigh02_tr', state, rgb(150, 146, 138), dict(dusty=0), 256); b.replaces = ['cbhigh02_tr' if not hurt else 'cbhigh02_trd']; b.soot = [(33, -20, 2, 9), (-14, -33, 2, 10), (-33, 24, 2, 8)] if hurt else []
    flags = lambda c: (concrete(rgb(158, 152, 142), (6.4, 6.4), seed=6)(c), np.multiply(c.col, (.94 + .12 * men.noise(np.c_[np.floor(c.x / 6.4), np.floor(c.y / 6.4), c.x * 0] * 1., 1.37, 4))[:, None], out=c.col))
    b.stack(box(-39, 39, -38.2, 38.5), [(-3, 0), (1.8, 0)], concrete(rgb(176, 172, 164), (9, 9)), w=.3, fine=.5); b.add([panel(put((0, 0, 2.1)), box(-37.6, 37.6, -36.8, 37.1)), rim(put((0, 0, 2.1)), box(-37.6, 37.6, -36.8, 37.1), .4)], flags, fine=1); b.casts(box(-30, 30, -30, 30), (0, 1)); return b

HOUSES = dict(cbhigh02=cbhigh02, cbhigh01=cbhigh01, cbeurocnd=cbeurocnd, cbhigh02_tr=cbhigh02_tr)
def make(name, state='whole'): return finished(HOUSES[name], state)
