# The parking garage of Europe's towns (cbeuropkg): five open decks of pale concrete on thick posts, cars between them, yellow lines on the roof, where a brown house covers the ramp and a pale one the stairs.
from houses.city_parts import *

PALE, DECK, POST, RUST_, YELLOW = rgb(190, 180, 160), rgb(104, 102, 98), rgb(88, 74, 62), rgb(140, 92, 58), rgb(214, 190, 54)
def car(b, places, colour, kind=0):
    """A parked car, small and plain: body, dark windows, tyres only as a shade. Its middle stands at each place, its front along X."""
    l, w, h = ((12, 5.2, 4), (12.6, 5.4, 4.6), (10.4, 4.9, 4.2))[kind]; cab = ((-.36, .24), (-.44, .2), (-.42, .22))[kind]
    side = [(-l / 2, .7), (l / 2, .7), (l / 2, h * .5), (l * cab[1] + 1.5, h * .58), (l * cab[1] - .5, h), (l * cab[0] + 1, h), (l * cab[0] - .6, h * .62), (-l / 2, h * .58)]
    def skin(c): c.lay(c.all, colour, .5); z = c.c; top = z > h * .6; c.lay(top * (np.abs(c.LN[:, 2]) < .93) * band(h * .62, h * .94, z, .06), rgb(34, 40, 46)); c.lay(step(1.25, 1., z), DARK); c.lay(band(1.05, 1.9, z) * (np.abs(c.a) > l / 2 - .2) * (np.abs(c.b) > w * .28), np.where((c.a > 0)[:, None], rgb(226, 220, 196), rgb(170, 40, 30)))
    b.share(solid([[(x, y * (1 if z < h * .7 else .82), z) for x, z in side] for y in (-w / 2, w / 2)], .18), skin, places, fine=1.1)

def cbeuropkg(state):
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'
    b = house('cbeuropkg', state, plaster(PALE), dict(whole={}, damaged=dict(bright=.9, dusty=.45), ruin=dict(bright=.8, dusty=.6), rubble=dict(bright=.94, dusty=.6))[state], 512, hidden=['DEBRIS01', 'DEBRIS02', 'DAMAGE BITS03', 'BOX07'] if hurt else [], keep=FORT + BAGS if state in ('whole', 'damaged') else [])
    plan = box(-45.5, 45.5, -24.3, 29.2); levels = [11.2, 19.3, 27.3, 35.3, 43.6]; levels = levels[:1] if gone else levels; top = levels[-1]
    blast = dict(whole=Blast(), damaged=Blast([], [(44, -23, 15, 19, 44)]), ruin=Blast([(-12, -24, 28, 11)], [(43, -22, 30, 8, 44), (-44, 28, 15, 27, 44)]), rubble=Blast([], [(44, -22, 56, 1, 12), (-14, 28, 26, 5, 12)]))[state]
    b.soot = dict(whole=[], damaged=[(36, -18, 43, 16), (43, -20, 30, 13), (30, -25, 34, 11), (46, -6, 34, 10), (2, 12, 43, 7), (34, -28, 0, 12), (48, -10, 0, 10), (-20, -24, 22, 8)],
                  ruin=[(28, -12, 43, 22), (40, -18, 22, 18), (-12, -24, 32, 17), (-12, -20, 43, 12), (-34, 22, 42, 15), (6, 16, 43, 13), (45, 12, 30, 14), (20, -26, 12, 16), (48, -8, 0, 16), (20, -30, 0, 16), (-44, 8, 24, 13), (10, 29, 28, 13)], rubble=[(0, 0, 12, 30), (28, -12, 4, 26), (-28, 10, 18, 20), (-30, -20, 14, 16), (30, 22, 12, 16)])[state]
    cut = lambda h: blast.at(h); gone_at = lambda x, y, h, r=2: any(math.hypot(x - u, y - v) < q + r for u, v, q in cut(h))
    b.strips = [(box(-49.2, 49.2, -27.7, 32.6), 40.5, [(x, y, r + 4) for x, y, r in blast.at(40.5)])]
    def deck(roof):
        def paint(c):
            plaster(DECK if not roof else DECK * 1.14, 4)(c); up = c.N[:, 2] > .9; k = 1 if roof else .78; c.col = c.col * k; c.lay(up * .5 * step(.5, .72, cloud(c.P * V(.3, 1, 1), .16, 6, 3)), DECK * .7); ink = .85 - .3 * cloud(c.P, .5, 9, 2)
            slot = np.abs((c.x + 3.25) % 6.5 - 3.25) < .3; rows = ((c.y > 15.4) & (c.y < 26.5) | (c.y < -11.6) & (c.y > -22.5)) & (np.abs(c.x) < 41); free = ~((c.x < -25) & (c.y > -11)) if roof else np.ones(len(c.x), bool)
            c.lay(up * (slot & rows & free & ~((c.x > 30) & (c.y > -4))) * ink, YELLOW)
            if roof: mid = (c.x > -20) & (c.x < 13); c.lay(up * ((np.abs(c.y - 1.5) < .35) & mid | slot & mid & (np.abs(c.y - 1.5) < 6.2)) * ink, YELLOW)
            c.lay(.45 * step(1.6, .2, c.edge) * up, DECK * .6)
        return paint
    b.slab(plan, .3, 3, deck(False), fine=.3)
    # Each deck: a plate, its edge of pale concrete that stands up as a parapet, a shade below
    lip = lambda c: (plaster(PALE, 5)(c), joints(c, (11.4, c.t, 0), dark=.16, wide=.25), c.lay(.45 * step(.6, 0, c.c + 2.6) * (np.abs(c.N[:, 2]) < .5), rgb(112, 96, 78)), c.lay(.3 * step(.5, .68, cloud(c.P * V(1, 1, .25), .22, 5, 3)) * (np.abs(c.N[:, 2]) < .5), rgb(126, 110, 90)))
    low = levels[:-1] if not gone else levels; band_(b, plan, [(-5, -1.8), (0, -1.8), (0, .9), (-.9, .9), (-.9, -.2)], lip, low, blast, mid=-.5, fine=.72)
    for h in low:
        q = flatly(plan)
        for k, c_ in enumerate(cut(h)): q = bitten(q, [c_], int(h) + k)
        b.add([panel(put((0, 0, h)), q)] + ([rim(put((0, 0, h)), q, 1.6)] if cut(h) else []), deck(False), fine=.34 if not gone else .6); b.add([panel(put((0, 0, h - 1.8)), q, back=True)], DECK * .5, fine=.12)
    if not gone:
        falls = cut(43.6); hole = dict(whole=[], damaged=[ragged(14, -12, (6, 4.5), 4, 15)], ruin=[ragged(-12, -13, (8, 6), 6, 15)])[state]; q = flatly(plan)
        for k, c_ in enumerate(falls): q = bitten(q, [c_], 43 + k)
        b.add([panel(put((0, 0, 43.6)), q, hole)] + [rim(put((0, 0, 43.6)), l, 1.6, False) for l in hole] + ([rim(put((0, 0, 43.6)), q, 1.6)] if falls else []), deck(True), fine=.8); b.add([panel(put((0, 0, 41.8)), q, hole, True)], DECK * .5, fine=.12)
        for path in ([plan] if not falls else runs(plan, falls)): b.add(moulding(path, [(-5, -1.8), (0, -1.8), (0, .3), (-2.3, .3), (-2.3, 2.7), (-3.6, 2.7), (-3.6, 0)], not falls), lip, put((0, 0, 43.6)), fine=.72)
    # Posts, the cores of ramp and stairs
    leg = lambda c: (plaster(POST, 4)(c), streaks(c, 42, .2))
    for z0, z1 in zip([0] + levels, levels): b.share(solid([np.c_[flatly(box(-2.6, 2.6, -2.6, 2.6)), np.full(4, z)] for z in (z0, z1 - 1.7)], .25), leg, [put((x, y, 0)) for x in (-40.4, -.2, 39.9) for y in (-19.2, 23.6) if not gone_at(x, y, z1)], fine=.8)
    b.box((32, 42.5), (-3, 12.7), (0, 50.4 if not ruin else 44 if not gone else 15), lambda c: (plaster(PALE * .97, 7)(c), c.lay(.7 * step(.3, .9, c.edge) * band(46, 48.6, c.z) * (np.abs(c.N[:, 2]) < .5) * ((np.abs(c.y - 4.8) < 5.5) | (np.abs(c.N[:, 1]) > .5)), RUST_), c.lay((c.N[:, 1] < -.5) * band(35, 38, c.x, .08) * band(43, 48, c.z, .08), IRON)), fine=.7)
    if not ruin: b.box((31.5, 43), (-3.5, 13.2), (50.4, 50.9), gravel(rgb(190, 184, 166), (9, 9)), w=.15, fine=1); b.walls([(16.4, -2.3), (32, -2.3)], (43.6, 46.2), 1.2, closed=False, paint=lip, fine=.6)
    if not gone:
        hood = lambda c: (plaster(RUST_, 5)(c), blotch(c, 1.1, .82, .2, 4), joints(c, (4.6, c.y, 1), dark=.2, wide=.2), c.lay((c.N[:, 1] > .5) * (c.edge > .7), DARK * .7)); z = 43.5
        b.add(solid([[(x, y, h) for y, h in ((-6.7, z), (12.7, z), (12.7, 51.4), (7.2, 51.4))] for x in (-41.3, -27.9)], .25), hood, put((0, 0, 0)) if not ruin else put((-34, 3, z), turned(('x', 6), ('y', -9))) @ put((34, -3, -z - 1.5)), fine=.9)
    ramps = [(-34.7, -4.6, 16.8, h - 8.1, h, 1) for h in levels[2::2]] + [(-16.5, 11, -10.5, h - 8.1, h, -1) for h in levels[1::2]]
    for x, y0, y1, z0, z1, s in ramps[:0 if gone else 9]: b.bar((x, y0, z0 - .9), (x, y1, z1 - .9), [(-6.6, 0), (6.6, 0), (6.6, .9), (-6.6, .9)], concrete(DECK, None), fine=.3)
    # Cars, most of them where one sees them between the decks
    g = np.random.default_rng(4); paint = [rgb(150, 44, 36), rgb(196, 196, 192), rgb(56, 76, 112), rgb(72, 74, 76), rgb(176, 160, 120), rgb(64, 92, 78)]; spots = [[] for _ in paint]; n = 0
    for h in [.3] + levels[:-1]:
        for s, y in ((-1, -18.6), (1, 23.2)):
            for i in g.choice(np.arange(-5, 6), 4 if not ruin else 2, replace=False):
                x = 6.5 * i + 3.25
                if abs(x + .2) < 4 or abs(abs(x) - 40) < 5 or gone_at(x, y, h, 7) or (ruin and gone_at(x, y, h + 8, 7)): continue
                spots[n % 6].append(put((x, y - s * 1.2, h), turned(('z', 90 * s * (1 if g.random() < .7 else -1))))); n += 1
    if not gone:
        for x, y, k, t in ((16.25, 18.6, 0, 90), (-9.75, -14.2, 1, -90), (-16.25, -14.4, 3, -90), (-3.25, 18.8, 2, 90))[:4 if not hurt else 3]: spots[k].append(put((x, y, 43.6), turned(('z', t))))
    for k, (q, colour) in enumerate(zip(spots, paint)): q and car(b, q if not gone else q[:3], colour if not ruin else colour * .5, k % 3)
    if state == 'damaged': rubble(b, (43, -25, -.2), (9, 8), 3, 26, PALE, (1.5, 4), 2, 2); b.bent([(33, -22, 43), (43, -10, 43), (36, -20, 35), (42, -14, 27)], 3, 5)
    if state == 'ruin': rubble(b, (36, -20, -.2), (17, 15), 7, 46, PALE, (1.6, 5), 3, 6); rubble(b, (-14, -27, -.2), (13, 5), 3, 20, PALE, (1.4, 4), 6, 2); rubble(b, (-44, 27, -.2), (7, 8), 3, 12, PALE, (1.4, 4), 8); b.bent([(20, -14, 43), (30, 2, 43), (18, -22, 35), (30, -6, 27), (-36, 20, 43)], 3, 5); [b.bar(a, e, [(-9, 0), (9, 0), (9, 1.6), (-9, 1.6)], deck(False), fine=.4) for a, e in (((16, -14, 42.4), (30, -18, 27)), ((20, -10, 34), (34, -16, 15)))]
    if gone: rubble(b, (2, 1, .2), (47, 29), 14, 60, PALE, (2, 6), 3, 9); g_ = np.random.default_rng(8); [b.add(solid([np.c_[flatly(box(-1.5, 1.5, -1.5, 1.5)), np.full(4, z)] for z in (-1, h)], 0), leg, put((x, y, 0), turned(('x', g_.uniform(-7, 7)), ('y', g_.uniform(-7, 7)))), fine=.8) for x, y, h in ((-40, -19, 20), (-40, 23, 25), (0, 23, 17), (40, 23, 22), (0, -19, 12))]; [b.bar(a, e, [(-5, 0), (5, 0), (5, 1.6), (-5, 1.6)], deck(True), fine=.6) for a, e in (((-30, -10, 14), (-6, -27, .5)), ((34, 18, 13), (12, 2, 9)))]; rubble(b, (-10, 28, -.2), (24, 5), 4, 22, PALE, (1.5, 4.4), 6, 2); b.bent([(-20, -20, 20), (-4, 6, 19), (20, 24, 19), (-30, 24, 20)], 3, 5)
    b.casts(plan if not falls_(blast, 43) else bitten(plan, falls_(blast, 43)), (top - 2, top + .5)); [b.casts(plan if not cut(h) else bitten(plan, cut(h)), (h - 1.8, h)) for h in levels[:-1:2]]; gone or b.casts(box(-41, -28.2, 0, 12.5), (44, 50.5)); ruin or b.casts(box(32.2, 42.2, -2.8, 12.5), (44, 50.5))
    return b
falls_ = lambda blast, h: blast.at(h)

def make(name, state='whole'): return finished(cbeuropkg, state)
