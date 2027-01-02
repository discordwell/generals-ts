# The parking garage of Europe's towns (cbeuropkg): five open decks of pale concrete on thick posts, cars between them, yellow lines on the roof, where a brown house covers the ramp and a pale one the stairs.
from houses.city_open import *

PALE, DECK, POST, RUST_, YELLOW = rgb(190, 180, 160), rgb(104, 102, 98), rgb(88, 74, 62), rgb(140, 92, 58), rgb(238, 210, 44)
DECKLIGHT = rgb(196, 176, 214)                                           # by night the decks are lit: pale violet, as people know it
def car(b, places, colour, kind=0, lit=0., burnt=False):
    """A parked car, small and plain: body, dark windows, tyres only as a shade. Its middle stands at each place, its front along X."""
    l, w, h = ((12, 5.2, 4), (12.6, 5.4, 4.6), (10.4, 4.9, 4.2))[kind]; cab = ((-.36, .24), (-.44, .2), (-.42, .22))[kind]
    side = [(-l / 2, .7), (l / 2, .7), (l / 2, h * .5), (l * cab[1] + 1.5, h * .58), (l * cab[1] - .5, h), (l * cab[0] + 1, h), (l * cab[0] - .6, h * .62), (-l / 2, h * .58)]
    def skin(c): c.lay(c.all, colour, .5); z = c.c; top = z > h * .6; c.lay(top * (np.abs(c.LN[:, 2]) < .93) * band(h * .62, h * .94, z, .06), rgb(34, 40, 46)); c.lay(step(1.25, 1., z), DARK); c.lay(band(1.05, 1.9, z) * (np.abs(c.a) > l / 2 - .2) * (np.abs(c.b) > w * .28), np.where((c.a > 0)[:, None], rgb(226, 220, 196), rgb(170, 40, 30))); c.glow = c.glow + lit * c.col * DECKLIGHT; burnt and c.lay(.85 * step(.3, .5, cloud(c.P, .3, 4, 2)), mix(rgb(40, 32, 28), rgb(104, 62, 38), cloud(c.P, .4, 8, 2)))
    b.share(solid([[(x, y * (1 if z < h * .7 else .82), z) for x, z in side] for y in (-w / 2, w / 2)], .18), skin, places, fine=1.1)

def deck(roof, state='whole'):
    """The floor of a deck: pale worn concrete, dark along its edge and where cars have dripped, and the yellow comb by which one knows it from above"""
    hurt, ruin = state != 'whole', state in ('ruin', 'rubble')
    def paint(c):
        plaster(DECK if not roof else DECK * (1. if not hurt else 1.14), 4)(c); up = c.N[:, 2] > .8; c.col = c.col * (1 if roof else .8); c.lay(up * .5 * step(.5, .72, cloud(c.P * V(.3, 1, 1), .16, 6, 3)), DECK * .7); ink = (.96 - .2 * step(.55, .7, cloud(c.P, .5, 9, 2))) * (1 if not hurt else .9); wide = .62 if roof else .78; line = lambda d: step(wide, wide - .22, d)
        x_ = np.abs((c.x + 3.25) % 6.5 - 3.25); slot, oil = line(x_), np.exp(-((x_ - 3.25) / 1.2) ** 2); rows = np.maximum(band(15.4, 27, c.y, .1), band(-23, -11.6, c.y, .1)) * (np.abs(c.x) < 41); free = ~((c.x < -25) & (c.y > -11)) if roof else np.ones(len(c.x), bool); here = rows * free * ~((c.x > 30) & (c.y > -4))
        c.lay(.45 * up * rows * oil * step(.45, .6, cloud(c.P, .3, 8, 2)), DECK * .35); comb = slot * here
        if roof: mid = (c.x > -20) & (c.x < 13); comb = np.maximum(comb, np.maximum(line(np.abs(c.y - 1.5)) * mid, slot * mid * (np.abs(c.y - 1.5) < 6.2)))
        if roof: c.lies -= up * np.clip(.8 - .6 * step(6, 2, c.edge) - .55 * step(.5, .68, cloud(c.P * V(.5, 1, 1), .06, 19, 3)), 0, 1)      # cars drive here: the snow is worn away in the middle, and one sees the lines
        c.lay(up * comb * ink, YELLOW); c.lay(.6 * step(3.6, .4, c.edge) * up, DECK * .42)
        if hurt: c.lay(up * (.5 if not ruin else .7) * step(.54, .68, cloud(c.P, .075, 28, 3)), COAL * 1.5)
        if not roof and not hurt: c.glow = c.glow + (up * (.19 + .14 * cloud(c.P, .07, 14, 2)) * step(0, 5, c.edge))[:, None] * (DECKLIGHT * (1 - .5 * oil * rows)[:, None] + comb[:, None] * rgb(255, 214, 80) * .55)
    return paint
def cbeuropkg(state):
    if state == 'rubble': return fallen_garage()
    hurt, ruin = state != 'whole', state == 'ruin'
    b = house('cbeuropkg', state, plaster(PALE), dict(whole={}, damaged=dict(bright=1.1, dusty=.3), ruin=dict(bright=1.14, dusty=.3))[state], 512, hidden=['DEBRIS01', 'DEBRIS02', 'DAMAGE BITS03', 'BOX07'] if hurt else [], keep=FORT + BAGS if state in ('whole', 'damaged') else [])
    plan = box(-45.5, 45.5, -24.3, 29.2); levels = [11.2, 19.3, 27.3, 35.3, 43.6]; top = levels[-1]
    # Hit, a corner of the roof hangs; in ruins the decks have come down at one corner, one on the other, and the house of the stairs stands up out of them
    blast = dict(whole=Blast(), damaged=Blast([(-10, -24, 27, 7)], [(45, -24, 12, 27, 44)]), ruin=Blast([(-14, -24, 27, 9), (20, 29, 27, 8)], [(46, -24, 11, 24, 44)]))[state]
    b.soot = dict(whole=[], damaged=[(38, -18, 43, 13), (45, -20, 32, 12), (-10, -24, 29, 11), (20, -25, 20, 9), (-30, -24, 38, 9), (45, 14, 28, 11), (-45, 8, 24, 11), (-45, -10, 38, 9), (10, 29, 34, 11), (-22, 29, 20, 10), (-6, -14, 43, 10), (-26, 14, 43, 11), (14, 20, 43, 9), (20, 2, 43, 8), (-38, -14, 43, 8), (34, -28, 0, 11), (-12, -28, 0, 9), (48, 8, 0, 9), (-48, 4, 0, 9), (0, 32, 0, 9)],
                  ruin=[(30, -14, 43, 15), (45, -14, 24, 15), (-14, -24, 29, 14), (18, -25, 20, 14), (-34, -24, 24, 12), (-36, -24, 40, 10), (45, 16, 30, 13), (-45, 10, 26, 14), (-45, -12, 38, 11), (20, 29, 28, 13), (-16, 29, 20, 13), (-34, 29, 36, 11), (2, 29, 40, 10), (-8, -12, 43, 13), (-24, 16, 43, 14), (8, 14, 43, 12), (-38, -12, 43, 10), (22, 22, 43, 9), (-4, 2, 43, 8), (30, -28, 0, 13), (-12, -28, 0, 12), (49, -6, 0, 13), (-49, 4, 0, 11), (4, 33, 0, 11)])[state]
    if hurt: b.burn = lambda coat, fires: sooty(coat if not ruin else aged(coat, .9, .3), fires, 1., 2.5 if not ruin else 5, size=.84)
    cut = lambda h: blast.at(h); gone_at = lambda x, y, h, r=2: any(math.hypot(x - u, y - v) < q + r for u, v, q in cut(h))
    b.strips = [(box(-49.2, 49.2, -27.7, 32.6), 40.5, [(x, y, r + 4) for x, y, r in blast.at(40.5)])]
    b.slab(plan, .3, 3, deck(False, state), fine=.3); since = b.now()
    # Each deck: a plate, its edge of pale concrete that stands up as a parapet, a shade below
    lip = lambda c: (plaster(PALE, 5)(c), joints(c, (11.4, c.t, 0), dark=.16, wide=.25), c.lay(.45 * step(.6, 0, c.c + 2.6) * (np.abs(c.N[:, 2]) < .5), rgb(112, 96, 78)), c.lay(.3 * step(.5, .68, cloud(c.P * V(1, 1, .25), .22, 5, 3)) * (np.abs(c.N[:, 2]) < .5), rgb(126, 110, 90)), hurt and (pocked(c, .4), c.lay((.55 if not ruin else .8) * step(.5, .64, cloud(c.P * V(1, 1, .5), .11, 45, 3)), COAL * 1.6)))
    low = levels[:-1]; band_(b, plan, [(-5, -1.8), (0, -1.8), (0, .9), (-.9, .9), (-.9, -.2)], lip, low, blast, mid=-.5, fine=.72)
    for h in low:
        q = flatly(plan)
        for k, c_ in enumerate(cut(h)): q = bitten(q, [c_], int(h) + k)
        b.add([panel(put((0, 0, h)), q)] + ([rim(put((0, 0, h)), q * .992 + (0, .02), 1.6)] if cut(h) else []), deck(False, state), fine=.34); b.add([panel(put((0, 0, h - 1.8)), q, back=True)], DECK * .5, fine=.12)
    if True:
        falls = cut(43.6); hole = dict(whole=[], damaged=[ragged(16, -11, (5, 4), 4, 15), ragged(-24, 15, (4, 3.4), 5, 13)], ruin=[ragged(-8, -12, (9, 6), 6, 17), ragged(10, 15, (6, 4.6), 7, 15), ragged(-27, 15, (4, 5), 8, 13)])[state]; q = flatly(plan)
        for k, c_ in enumerate(falls): q = bitten(q, [c_], 43 + k)
        b.add([panel(put((0, 0, 43.6)), q, hole)] + [rim(put((0, 0, 43.6)), l, 1.6, False) for l in hole] + ([rim(put((0, 0, 43.6)), q, 1.6)] if falls else []), deck(True, state), fine=.8); b.add([panel(put((0, 0, 41.8)), q, hole, True)], DECK * .5, fine=.12)
        for path in ([plan] if not falls else runs(plan, falls)): b.add(moulding(path, [(-5, -1.8), (0, -1.8), (0, .3), (-2.3, .3), (-2.3, 2.7), (-3.6, 2.7), (-3.6, 0)], not falls), lip, put((0, 0, 43.6)), fine=.72)
    # Posts, the cores of ramp and stairs
    leg = lambda c: (plaster(POST, 4)(c), streaks(c, 42, .2))
    for z0, z1 in zip([0] + levels[:-1], levels): b.share(solid([np.c_[flatly(box(-2.6, 2.6, -2.6, 2.6)), np.full(4, z)] for z in (z0, z1 - 1.7)], .25), leg, [put((x, y, 0)) for x in (-40.4, -.2, 39.9) for y in (-19.2, 23.6) if not gone_at(x, y, z1)], fine=.8)
    stair = lambda c: (plaster(PALE * .97, 7)(c), c.lay(.7 * step(.3, .9, c.edge) * band(46, 48.6, c.z) * (np.abs(c.N[:, 2]) < .5) * ((np.abs(c.y - 4.8) < 5.5) | (np.abs(c.N[:, 1]) > .5)), RUST_), c.lay((c.N[:, 1] < -.5) * band(35, 38, c.x, .08) * band(43, 48, c.z, .08), IRON), ruin and (pocked(c, .7), c.lay(.85 * step(.44, .6, cloud(c.P * V(1, 1, .4), .12, 47, 3)), COAL * 1.5)))
    if not ruin: b.box((32, 42.5), (-3, 12.7), (0, 50.4), stair, fine=.7); b.box((31.5, 43), (-3.5, 13.2), (50.4, 50.9), lambda c: (gravel(rgb(190, 184, 166), (9, 9))(c), hurt and c.lay(.7 * step(.5, .64, cloud(c.P, .16, 48, 3)), COAL * 1.6)), w=.15, fine=1); b.walls([(16.4, -2.3), (32, -2.3)], (43.6, 46.2), 1.2, closed=False, paint=lip, fine=.6)
    hood = lambda c: (plaster(RUST_, 5)(c), blotch(c, 1.1, .82, .2, 4), joints(c, (4.6, c.y, 1), dark=.2, wide=.2), c.lay((c.N[:, 1] > .5) * (c.edge > .7), DARK * .7), hurt and c.lay(.75 * step(.5, .64, cloud(c.P, .14, 49, 3)), COAL * 1.5)); z = 43.5; b.add(solid([[(x, y, h) for y, h in ((-6.7, z), (12.7, z), (12.7, 51.4), (7.2, 51.4))] for x in (-41.3, -27.9)], .25), hood, put((0, 0, 0)) if not ruin else put((-34, 3, z), turned(('x', 6), ('y', -9))) @ put((34, -3, -z - 1.5)), fine=.9)
    ramps = [(-34.7, -4.6, 16.8, h - 8.1, h, 1) for h in levels[2::2]] + [(-16.5, 11, -10.5, h - 8.1, h, -1) for h in levels[1::2]]
    for x, y0, y1, z0, z1, s in ramps: b.bar((x, y0, z0 - .9), (x, y1, z1 - .9), [(-6.6, 0), (6.6, 0), (6.6, .9), (-6.6, .9)], concrete(DECK, None), fine=.3)
    # Cars, most of them where one sees them between the decks
    g = np.random.default_rng(4); paint = [rgb(150, 44, 36), rgb(196, 196, 192), rgb(56, 76, 112), rgb(72, 74, 76), rgb(176, 160, 120), rgb(64, 92, 78)]; spots = [[] for _ in paint]; n = 0
    for h in [.3] + levels[:-1]:
        for s, y in ((-1, -18.6), (1, 23.2)):
            for i in g.choice(np.arange(-5, 6), 4 if not ruin else 2, replace=False):
                x = 6.5 * i + 3.25
                if abs(x + .2) < 4 or abs(abs(x) - 40) < 5 or gone_at(x, y, h, 7) or (ruin and gone_at(x, y, h + 8, 7)): continue
                spots[n % 6].append(put((x, y - s * 1.2, h), turned(('z', 90 * s * (1 if g.random() < .7 else -1))))); n += 1
    if True:
        for x, y, k, t in ((16.25, 18.6, 0, 90), (-9.75, -14.2, 1, -90), (-16.25, -14.4, 3, -90), (-3.25, 18.8, 2, 90))[:4 if not hurt else 2 if not ruin else 0]: spots[k].append(put((x, y, 43.6), turned(('z', t))))
    for k, (q, colour) in enumerate(zip(spots, paint)): q and car(b, q, colour if not ruin else colour * .4, k % 3, .5 if not hurt else 0, ruin)
    if ruin:                                                             # what stood on the roof has slid to the corner that hangs, and burnt
        car(b, [put((22, -14, 43.6), turned(('z', 64))), put((-18, 20, 43.6), turned(('z', 78)))], rgb(70, 50, 42), 0, 0, True); b.pieces = [p for p in b.pieces if p.sheets]
        sag(b, since, folded([(-50, -30, 7), (14, -30, 9), (52, -30, 21), (52, 2, 12), (52, 36, 3), (-4, 36, 6), (-50, 36, 1), (0, 2, 9.5)], [(0, 1, 7), (1, 2, 7), (2, 3, 7), (3, 4, 7), (4, 5, 7), (5, 6, 7), (6, 0, 7)]), 2, 43)
        since = b.now(); b.box((32, 42.5), (-3, 12.7), (0, 50), stair, fine=.7); b.add([panel(put((37.2, 4.8, 50.1)), box(-4.4, 4.4, -7, 7))], COAL * 1.2, fine=.5)
    elif hurt: fold = folded([(-50, -30, 0), (10, -30, .6), (52, -30, 6), (52, 8, .8), (52, 36, 0), (-50, 36, 2)], [(0, 1, 5), (1, 2, 3), (1, 3, 5), (3, 4, 5)]); sag(b, since, fold, 20, 43); b.strips = [(*q[:3], lowered(fold, .89)) for q in b.strips]
    tones = (PALE * .8, PALE * .5, COAL * 2, DECK)
    if state == 'damaged': strewn(b, plan, 70, tones, (.5, 10), .5, (1.2, 3), 4, clumps=8); pile(b, (46, -25, 0), (8, 8), 2.6, (1, 9, 12), tones, ((4, 7), (2.2, 4.2), (1.2, 2.4)), 2); pile(b, (-10, -28, 0), (9, 4.5), 1.8, (0, 7, 9), tones, ((4, 7), (2, 3.8), (1.2, 2.2)), 5); pile(b, (-48.5, 10, 0), (4, 8), 1.6, (0, 6, 8), tones, ((4, 7), (2, 3.6), (1.2, 2.2)), 6); b.bent([(36, -22, 42), (44, -14, 42), (-10, -24, 34)], 3, 4)
    if ruin: strewn(b, plan, 70, tones, (.5, 12), .5, (1.3, 3.4), 4, clumps=8); pile(b, (44, -26, 0), (17, 12), 7, (5, 15, 16), tones, ((6, 11), (3, 5.6), (1.5, 2.8)), 2); pile(b, (-14, -29, 0), (18, 6), 4, (2, 12, 12), tones, ((5, 9), (2.6, 4.8), (1.3, 2.6)), 5); pile(b, (-50, 6, 0), (6, 15), 3.4, (1, 10, 11), tones, ((5, 8), (2.4, 4.6), (1.3, 2.6)), 6); pile(b, (18, 33, 0), (18, 5), 3, (1, 10, 11), tones, ((5, 8), (2.4, 4.4), (1.3, 2.4)), 8)
    if not ruin: b.casts(plan if not falls_(blast, 43) else bitten(plan, falls_(blast, 43)), (top - 2, top + .5)); [b.casts(plan if not cut(h) else bitten(plan, cut(h)), (h - 1.8, h)) for h in levels[:-1:2]]; b.casts(box(-41, -28.2, 0, 12.5), (44, 50.5))
    else: [b.cast.append(solid([[(x, y, h * (1 - f / 43.6) + d) for (x, y), f in zip(plan, (7, 20, 4, 2))] for d in (-1.8, 0)], 0)) for h in (43.6, 27.3, 11.2)]
    if state == 'damaged': b.sink((len(b.pieces), 0), fold, 20, 43)
    b.casts(box(32.2, 42.2, -2.8, 12.5), (44, 50))
    return b
falls_ = lambda blast, h: blast.at(h)
def fallen_garage():
    """What is left of it: two decks along two of its sides, with their edge and their yellow lines, aslant; four black piers that stand high, the charred house of the stairs; where the other decks were a dark heap with pieces of them in it"""
    b = house('cbeuropkg', 'rubble', plaster(PALE), dict(bright=1.16, dusty=.2), 640, hidden=['DEBRIS01', 'DEBRIS02', 'DAMAGE BITS03', 'BOX07']); b.soot = [(0, 0, 6, 14), (28, -14, 6, 15), (-30, 14, 10, 12), (-10, 24, 11, 12), (28, 22, 11, 12), (-40, -6, 11, 12), (-20, -22, 11, 10), (40, 4, 14, 13), (20, -28, 0, 14), (-46, 20, 0, 12), (-20, 32, 0, 12), (48, -10, 0, 13)]; b.burn = lambda coat, fires: sooty(coat, fires, 1., 4, size=.9)
    plan = box(-45.5, 45.5, -24.3, 29.2); tones = (PALE * .62, PALE * .4, COAL * 1.9, DECK * .8); dark = rgb(62, 56, 52); lip = lambda c: (plaster(PALE * .9, 5)(c), joints(c, (11.4, c.t, 0), dark=.16, wide=.25), c.lay(.78 * step(.45, .6, cloud(c.P, .12, 45, 3)), COAL * 1.5), pocked(c, .5)); floor_ = lambda c: (deck(True, 'rubble')(c), c.lay(.5 * step(.5, .62, cloud(c.P, .05, 55, 3)), COAL * 1.4))
    b.slab(plan, .3, 3, crumbled(rgb(58, 54, 52), 4, .7), fine=.34)
    ell = flatly([(-45.5, 29.2), (-45.5, -24.3), (-21, -24.3), (-18, -17), (-23, -10), (-20, -2), (-25, 5), (-16, 9), (-7, 7), (3, 11), (14, 8), (21, 12), (29, 6), (36, -1), (45.5, -4), (45.5, 29.2)])
    for z, tx, ty, grow in ((12.6, 2.6, -3, 0), (5, 1.2, -1.4, 3.2)):                                                                 # the lower deck reaches a little further into the heap
        o = ell + np.where((np.abs(ell[:, :1]) < 45) & (ell[:, 1:] < 29) & (ell[:, 1:] > -24), 1, 0) * unit(V(14, -10) - ell) * grow; M = put((-4, 14, z), turned(('x', tx), ('y', ty))) @ put((4, -14, 0)); b.add([panel(M, o), rim(M, o, 1.8)], floor_, fine=.62 if z > 9 else .34)
        b.on('body', lean=M); b.add(moulding([(45.5, -4), (45.5, 29.2), (-45.5, 29.2), (-45.5, -24.3), (-21, -24.3)], [(0, -1.8), (0, 2.5), (-1.7, 2.5), (-1.7, -.2)], False), lip, fine=.7); b.on('body')
    g = dice(8); black = lambda c: (plaster(POST, 4)(c), c.lay(.88 * step(.3, .5, cloud(c.P * V(1, 1, .4), .16, 13, 3)), COAL * 1.25), c.lay(.6 * (c.N[:, 2] > .5), PALE * .6)); [b.add(solid([np.c_[flatly(box(-2.9, 2.9, -2.9, 2.9)) + (g.uniform(-.5, .5, (4, 2)) if z > 1 else 0), np.full(4, z)] for z in (-1, h)], .25), black, put((x, y, 0), turned(('x', g.uniform(-4, 4)), ('y', g.uniform(-4, 4)))), fine=.9) for x, y, h in ((-40.4, -19.2, 27), (-40.4, 23.6, 31), (-.2, 23.6, 24), (39.9, 23.6, 29), (-.2, -19.2, 19))]
    b.on('body', lean=put((37, 5, 0), turned(('x', -4), ('y', 5))) @ put((-37, -5, 0))); b.box((32, 42.5), (-3, 12.7), (-1, 19), lambda c: (plaster(PALE * .8, 7)(c), pocked(c, .8), c.lay(.9 * step(.38, .56, cloud(c.P, .1, 47, 3)), COAL * 1.3)), fine=.7); b.box((31.5, 43), (-3.5, 13.2), (19, 19.7), lambda c: (plaster(PALE, 5)(c), c.lay(.85 * step(.42, .6, cloud(c.P, .13, 48, 3)), COAL * 1.4)), w=.15, fine=.9); b.on('body')
    heap_ = lambda at, r, h, n, k: pile(b, at, r, h, n, tones, ((7, 13), (3.4, 6.6), (1.7, 3.2)), k, 34, rgb(58, 54, 52), 1.5); heap_((6, -7, 0), (28, 21), 17, (7, 26, 26), 3); heap_((34, -22, 0), (19, 14), 9, (4, 16, 16), 4); heap_((-14, -27, 0), (19, 8), 6, (2, 12, 12), 6); heap_((-46, 6, 0), (8, 18), 4.4, (1, 11, 12), 8); heap_((6, 33, 0), (26, 6), 3.6, (1, 12, 12), 9)
    beam = [(-2, -1.6), (2, -1.6), (2, 1.6), (-2, 1.6)]; [b.bar(a, e, beam, black, .2, fine=.7) for a, e in (((-4, -18, 18), (20, -31, 1.5)), ((18, 6, 15), (38, -16, 8)), ((-24, 2, 12), (-4, -10, 18)))]; b.bent([(-20, -2, 12), (4, 10, 12), (21, 12, 12), (10, -8, 17), (-18, -17, 12)], 4, 5); strewn(b, plan, 80, tones, (1, 14), .5, (1.5, 3.8), 5, clumps=9)
    car(b, [put((-30, 18, 13.6), turned(('z', 84), ('x', 3))), put((-9, 20, 12.4), turned(('z', 97)))], rgb(84, 56, 44), 0, 0, True); b.casts(box(-45, 45, -24, 29), (-1, 4)); b.casts([(-45, 29), (-45, -24), (-22, -24), (-22, 7), (45, 7), (45, 29)], (4, 12.5)); b.casts(box(-10, 24, -18, 6), (4, 12)); b.casts(box(33, 42, -2, 12), (4, 18)); return b

def make(name, state='whole'): return finished(cbeuropkg, state)
