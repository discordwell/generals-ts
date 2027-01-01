# America's barracks: three long huts round a paved court, each with two silver shoulders along its roof and a strip of the army's colour below them; in the open corner the drill yard behind sandbags, with the flag and the unit's shield.
from buildings.kit import *

REPLACES = {s: [f'abbarracks_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
# What goes of the game's beside all that is solid. Its lamps by night stay.
HIDDEN = {'whole': 'FENCE LINE01', 'damaged': 'FAN11 FENCE LINE01 ' + ' '.join(f'RUNWAYLIGHT{i:02}' for i in (1, 3, 4, 5, 6, 7, 8, 9, 10)), 'ruin': 'FAN10 FAN11 FENCE LINE01 PLANE13'}
SAND, WALL, FOOT, STONE, WELL = rgb(190, 178, 148), rgb(234, 222, 192), rgb(182, 166, 132), rgb(168, 166, 168), rgb(94, 86, 70)
SILVER, OLIVE, POST = rgb(196, 198, 194), rgb(132, 128, 84), rgb(116, 112, 98)
LEFT, RIGHT, FRONT = (-43.7, -4, 14.2, 34.5), (6, 45.8, 14.2, 34.5), (-43.7, -4, -33.5, -13.2)      # the huts, from and to along X and Y: behind on the left and on the right, where the men come out, and the one in front
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

# What each hut has suffered. bites: where its walls are broken down, (x, y, radius, height); holes in the roof: (x, y, (radius along x, along y)); gaps: (side 1 or -1, from, to), where a shoulder is broken out
WOUNDS = {
    'whole': [{}, {}, {}],
    'damaged': [dict(holes=[(-18.4, 25.6, (5.5, 3.9))], bites=[(-29.5, 14.2, 5, 11)], gaps=[(-1, -33.5, -26)]),
                dict(holes=[(32, 24.6, (10.5, 4.6))], bites=[(31, 14.2, 7.5, 8)], gaps=[(-1, 25.5, 37), (1, 27, 35)]),
                dict(holes=[], bites=[(-24.5, -33.5, 7.5, 9)], gaps=[(-1, -31, -18)])],
    'ruin': [dict(holes=[(-21.5, 24.6, (14, 4.9))], bites=[(-27, 14.2, 12, 4), (-4, 34.5, 9, 5)], gaps=[(-1, -38, -12), (1, -27, -5.5)]),
             dict(holes=[(30, 24.6, (11.5, 4.9))], bites=[(32, 14.2, 9.5, 2.5), (45.8, 34.5, 8, 6), (12, 34.5, 6, 9)], gaps=[(-1, 23, 41), (1, 15, 44)]),
             dict(holes=[(-30, -23.6, (9, 4.6))], bites=[(-43.7, -33.5, 13, 2), (-22, -33.5, 7, 9)], gaps=[(-1, -42.5, -17), (1, -33, -22)])]}
BURNT = {'whole': [], 'damaged': [(-18, 22.5, 17, 15), (-29.5, 13, 15, 9), (33, 19, 13, 18), (-24.5, -33, 14, 16), (8, 7, 0, 12), (46, -4, 0, 13), (-25, -42, 0, 12), (52, 27, 0, 11), (-48, 2, 0, 12), (17, -41, 0, 9), (0, 41, 0, 13)],
         'ruin': [(-21, 21, 15, 17), (33, 20, 13, 17), (-38, -31, 10, 14), (-21, -33, 16, 8), (4, 6, 0, 10), (44, -5, 0, 12), (-26, 2, 0, 11), (-44, -40, 0, 12), (51, 28, 0, 9), (18, -41, 0, 9), (2, 38, 0, 9)]}

def boards(c): c.lay(c.all, WALL, .85); blotch(c, 1.05, .93); c.col = c.col * (.95 + .07 * ridges(c.t, 2.1))[:, None]; streaks(c, 18, .28)
def shoulder(c): metal(SILVER)(c); joints(c, (5.5, c.x, .7), dark=.3, wide=.22); c.col = c.col * (1 + .1 * np.exp(-((((c.x - .7) % 5.5) - .55) / .3) ** 2))[:, None]
def paving(c):
    """Pale plates, ways of large flags from door to door, a drill square with a painted border"""
    concrete(SAND, (16, 12.5), seed=6)(c); way = np.maximum.reduce([band(-3.2, 3.2, c.y) * (c.x > -31) * (c.x < 54), band(-.4, 6, c.x) * (c.y < 0) * (c.y > -43), band(-17.1, -10.7, c.x) * (np.abs(c.y) < 13), band(16.4, 22.8, c.x) * (c.y > 0) * (c.y < 13), band(-40.5, -34.1, c.x) * (np.abs(c.y) < 13)])
    c.lay(way, STONE); tone = men.noise(np.c_[np.floor((c.x + .4) / 6.4), np.floor((c.y + 3.2) / 6.4), c.x * 0] * 1., 1.37, 4); c.col = c.col * (1 + way * (.16 * tone - .08))[:, None]; joints(c, (6.4, np.where(way > .5, c.x, 9.), -.4), (6.4, np.where(way > .5, c.y, 9.), 3.2), dark=.3, wide=.24)
    d = np.maximum(np.abs(c.x - 27.5) - 17, np.abs(c.y + 18.5) - 11); c.lay(.5 * band(-.5, .5, d, .12), rgb(232, 226, 206)); c.lay(.35 * step(0, -.6, d), SAND * .84)

def hut(b, x0, x1, y0, y1, door_at, south, bites=(), holes=(), gaps=(), porch=True):
    """door_at: where its door is along X; south: it looks towards -Y. The rest: see WOUNDS."""
    y, near, far = (y0 + y1) / 2, 0 if south else 2, 2 if south else 0; at = lambda side, q: q - x0 if side == 0 else x1 - q; g = 3.1; X0, X1, Y0, Y1 = x0 - 2, x1 + 2, y0 - 2, y1 + 2
    foot = [(door_at + g, Y0), (X1, Y0), (X1, Y1), (X0, Y1), (X0, Y0), (door_at - g, Y0)] if south else [(door_at - g, Y1), (X0, Y1), (X0, Y0), (X1, Y0), (X1, Y1), (door_at + g, Y1)]
    b.walls(foot, (-2.5, 5.1), 2.6, closed=False, lean=.9, bites=[(u, v, r, 2.) for u, v, r, h in bites if h < 5], paint=concrete(FOOT, (11, 9), 5))
    places = [x0 + 4.4, x0 + 9.4, x1 - 9.4, x1 - 4.4]; lit = lambda i: i % 4 != 1
    b.walls(box(x0, x1, y0, y1), (-.5, 18.6), 1.1, [door(near, at(near, door_at), 4.6, .35, 11.6, kind='open', frame=.8, deep=1.1)] + [window(side, at(side, q), 3.3, 8, 13.8, (1, 2), lit(i + side), frame=.55) for side in (near, far) for i, q in enumerate(places) if side == far or abs(q - door_at) > 5], bites, paint=boards, inside=rgb(112, 98, 78), trim=rgb(214, 208, 190))
    if holes or bites:                                                   # inside: a dark floor, what fell down, and the beams of the roof
        b.floor(box(x0 + 1, x1 - 1, y0 + 1, y1 - 1), .6); beams = [x for x in np.linspace(x0 + 4, x1 - 4, 8) if not any(abs(x - h[0]) < h[2][0] * .45 for h in holes)]; b.share(solid([[(x, y, z) for x, z in ((-.45, 17), (.45, 17), (.45, 18), (-.45, 18))] for y in (y0 + 1, y1 - 1)], .15), POST * .7, [put((x, 0, 0)) for x in beams])
        for i, (u, v, (r, q)) in enumerate(holes): b.heap((u, v, .5), (r * .9, q * 1.3), 4, rgb(104, 94, 76), seed=i); b.chunks((u, v, .8), (r * .9, q * 1.2), 14, (1.4, 3.4), concrete(WELL * 1.15, None), high=3.5, seed=i)
    b.roof(box(x0 - .1, x1 + .1, y0 - .1, y1 + .1), 19, .6, .4, .55, bites, [ragged(u, v, r, i + 3, 13) for i, (u, v, r) in enumerate(holes)], lambda c: (concrete(WELL, (9.9, 30))(c), c.lay(.7 * len(holes[:1]) * np.exp(-(c.edge / .5) ** 2), WALL * .9)), army)
    for s in (1, -1):
        cuts = sorted([(a, e) for k, a, e in gaps if k == s]); ends = [x0 + .9] + [q for c in cuts for q in c] + [x1 - .9]
        for i, (a, e) in enumerate(zip(ends[::2], ends[1::2])): b.bar((a, y, -1.2 * (i > 0)), (e, y, -1.2 * (i < len(cuts))), [(s * q, z) for q, z in ((9.5, 18.9), (8.9, 20), (7.5, 20.9), (5.2, 21.3), (4.8, 19))], shoulder)
    # The awning over the door, and the lamp under it
    s, e = (-1, y0) if south else (1, y1)
    if porch: b.bar((door_at - 4.6, e, 0), (door_at + 4.6, e, 0), [(s * q, z) for q, z in ((.2, 16.9), (6.3, 13.2), (6.3, 12.5), (.2, 16.2))], lambda c: (metal(OLIVE)(c), joints(c, (2.3, c.x - door_at, 0), dark=.25))); b.rods([((door_at + k, e + s * 5.7, 0), (door_at + k, e + s * 5.7, 13)) for k in (-3.9, 3.9)], .38, POST, 6)
    b.box((door_at - .9, door_at + .9), (e + s * .5 - .5, e + s * .5 + .5), (12.7, 13.4), lambda c: (c.lay(c.all, POST), c.__dict__.update(glow=c.glow + LAMP * (c.N[:, 2] < .5)[:, None])), w=.12)

def shield(c):
    """The unit's own sign, made up: the army's colour on a shield, a gold star in it"""
    planks(rgb(112, 104, 76), 1.9, level=False)(c); x, z = c.a, c.c - .35; r, a = np.hypot(x, z - .9), np.arctan2(x, z - .9); on = np.abs(c.LN[:, 1]) > .5; d = np.maximum(np.maximum(np.abs(x) - 3.6, z - 3.9), np.abs(x) * .8 - z * .6 - 3.1); c.lay(on * step(.45, .3, d), rgb(226, 214, 176)); m = on * step(-.15, -.3, d); c.col = mix(c.col, ARMY, m); c.team = np.maximum(c.team, m)
    w = np.abs((a * 5 / (2 * np.pi) + .5) % 1 - .5) * 2; star = on * step(.12, -.12, r - (2.5 - 1.55 * w)); c.lay(star, rgb(240, 200, 84))

def fallen(b, at, long, *turns):
    """A piece of a shoulder that has come down"""
    b.bar((-long / 2, 0, 0), (long / 2, 0, 0), [(2.4, -.2), (2, .9), (.6, 1.8), (-1.5, 2.2), (-1.9, -.2)], metal(SILVER * .9, rust=.5), at=put(at, turned(*turns)))

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; b = Building(boards, state, HIDDEN[state].split(), pages=2); b.soot = BURNT[state]; b.look |= {'whole': dict(bright=.94), 'damaged': dict(bright=.84, dusty=.5), 'ruin': dict(bright=.77, dusty=.6)}[state]
    b.slab(box(-55.1, 55.1, -44, 44), .35, 3, paving, fine=.8)
    for place, door_at, south, wounds in zip((LEFT, RIGHT, FRONT), (-13.9, 19.6, -13.9), (True, True, False), WOUNDS[state]): hut(b, *place, door_at, south, **wounds, porch=not ruin or place is RIGHT)
    # On the roofs: fans, pale air ducts, boxes. Where a roof has come down its fan is gone, and a plate leans inside
    duct, grey, z = lambda c: (metal(SILVER * .94)(c), joints(c, (3.9, c.x, 0), dark=.3)), metal(rgb(150, 152, 148)), 18.9
    for a, e in [((26, 24.6, 7), (44.6, 24.6, 15.5))] * hurt + [((-25, 24.4, 5), (-42.6, 24.4, 14.5))] * ruin: b.bar(a, e, [(-4.4, -.8), (4.4, -.8), (4.4, 0), (-4.4, 0)], concrete(WELL * 1.1, (9.9, 30)))
    for name, x, y in [('FAN09', -10.7, -24.4)] + [('FAN10', -39.6, 25.3)] * (not ruin) + [('FAN11', 41.4, 25.5)] * (not hurt): b.box((x - 2.7, x + 2.7), (y - 2.7, y + 2.7), (z - 1, z + 1), grey); b.fan((x, y, z + 1), 2, name, grey, high=1.5)
    if not ruin: b.box((-36, -24.5 if hurt else -16), (20.4, 22.4), (z, z + 1.7), duct); b.box((-32.5, -25.5), (26.6, 28.4), (z, z + 1.7), grey)
    b.vent((-10.4, 26.7, z), (3, 3.6, 2.4), 0, grey); b.vent((12.3, 26.7, z), (3, 3.6, 2.4), 0, grey)
    if not hurt: b.box((18.8, 27.8), (21.8, 26.6), (z, z + 1.2), lambda c: (grey(c), c.lay((c.N[:, 2] > .9) * step(.1, -.1, np.maximum(np.abs(c.x - 23.3) - 3.9, np.abs(c.y - 24.2) - 1.8)) * (.55 + .4 * ridges(c.x, 1.3)), DARK)))
    b.box((-20 if ruin else -32.8, -13.6), (-25.4, -23.3), (z, z + 1.7), duct)
    if not ruin: b.vent((-40, -24.8, z), (3.4, 3, 2.4), 0, grey); b.vent((-34.4, -24.3, z), (3, 3.6, 2.4), 0, grey)
    gutter = rgb(186, 190, 180); b.pipe([(-3.5, -16, 17.8), (-3.3, -16, 5.5), (-2.2, -16, 4.6), (-1.4, -16, .6)], .45, gutter)
    if not ruin: b.pipe([(46.3, 31.8, 17.8), (46.5, 31.8, 5.5), (47.6, 31.8, 4.6), (48.4, 31.8, .6)], .45, gutter)
    # Beams over the way between the two huts on the left
    beam = planks(rgb(156, 146, 118), 9); rail = solid([[(x, y, z) for y, z in ((-.5, 0), (.5, 0), (.5, 1.1), (-.5, 1.1))] for x in (-13.8, 13.8)]); slat = solid([[(x, y, z) for y, z in ((-.9, 0), (.9, 0), (.9, .7), (-.9, .7))] for x in (-4.3, 4.3)], .2); EAST = turned(('z', 90))
    if not hurt: b.rods([((x, y, 0), (x, y, 12.8)) for x in (-40.2, -33.1) for y in (-8, 0, 8)], .42, POST, 6); b.share(rail, beam, [put((x, .5, 12.4), EAST) for x in (-40.2, -33.1)]); b.share(slat, beam, [put((-36.6, y, 13.2)) for y in np.linspace(-10.5, 11.5, 6)])
    else: b.rods([((-40.2, y, 0), (-40.2, y, 12.8)) for y in (-8, 0)][:1 if ruin else 2] + [((-33.1, 8, 0), (-33.1, 8, 12.8 if not ruin else 6)), ((-38, 4, .6), (-28, 7, .8))], .42, POST, 6); b.share(rail, beam, [put((-40.2, .5, 12.4 if not ruin else 5.6), turned(('z', 90)) if not ruin else turned(('y', -22), ('z', 96))), put((-33.6, .5, 6), turned(('y', 24), ('z', 86)))]); b.share(slat, beam, [put((-35, y, h), turned(('y', t), ('z', u))) for y, h, t, u in ((-10, 3.5, 20, 12), (-5, 2.2, 14, -20), (1, 1, 2, 40), (6, .9, 3, -8), (10.5, 5, -32, 5))])
    # The drill yard: sandbags round its corner, the flag on its base, the shield
    bags = [[(5.6, -38.7), (48.3, -38.7), (48.3, -16.2)]] if not hurt else [[(5.6, -38.7), (23, -38.7)], [(31, -38.7), (48.3, -38.7), (48.3, -24 if ruin else -16.2)]]; [b.sandbags(path, 3, .35, size=(3.5, 2.9, 1.3), seed=4 + i) for i, path in enumerate(bags)]
    if hurt: [b.sandbags([(x, y), (x + 3.4 * math.cos(t), y + 3.4 * math.sin(t))], 1, .35, size=(3.3, 2.7, 1.2), seed=i) for i, (x, y, t) in enumerate(((24.5, -36.5, .7), (28.4, -40.8, 2.6), (25.5, -41, .2), (30, -35, 1.4)))]
    b.stack([(38.4 + 6.3 * math.cos(a), -28.5 + 6.3 * math.sin(a)) for a in np.radians(np.arange(6) * 60 + 30)], [(-1, 0), (1.7, 0), (2, .3)], lambda c: (concrete(rgb(190, 188, 180), None)(c), c.lay(.9 * step(1., 1.5, c.edge) * (c.N[:, 2] > .9), SAND * .8))); b.mast((38.3, -28.7, 1.4), 47, .5, rgb(176, 178, 176))
    b.flag({'HOUSECOLOR04': (38.25, -28.74, 43.02), 'HOUSECOLOR05': (42.79, -28.6, 41.72), 'HOUSECOLOR06': (46.69, -29.43, 41.06), None: (50.2, -29.9, 41.1)}, 7.4)
    b.on('body', lean=put((20, -32.4, 0), turned(('x', -74 if ruin else -11))) @ put((-20, 32.4, 1.2 if ruin else 0)) if hurt else None)
    for x in (14.5, 25.7): b.box((x - 1.1, x + 1.1), (-33.5, -31.3), (-.5, 13.8), planks(OLIVE * .95, 2.2, level=False), top=.15)
    b.box((15.4, 24.8), (-32.8, -32), (2.2, 12.3), shield, fine=1.5); b.on('body')
    wire_ = lambda *path: b.fence([(*p, 0) for p in path], 12, 11, rgb(168, 170, 166))
    if not hurt: wire_((-5, -43), (-54.3, -43), (-54.3, 43), (54.3, 43), (54.3, 17.5))
    else:
        wire_((-5, -43), (-19, -43)) if not ruin else None; wire_((-38, -43), (-54.3, -43), (-54.3, -14)); wire_((-54.3, 20), (-54.3, 43), (-20, 43)); wire_((18, 43), (54.3, 43), (54.3, 30))
        for at, turn, tilt, long in (((-28, -42.6), 0, 38, 17), ((-54, 3), -90, 50, 30), ((-1, 42.6), 180, 64, 34), ((54, 23), 90, 30, 12)): b.on('body', lean=put((*at, .4), turned(('x', -tilt - 12 * ruin), ('z', turn)))); wire_((-long / 2, 0), (long / 2, 0)); b.on('body')
    # What has fallen
    if hurt:
        rubble = [((31, 9.5, .3), (6, 3), 1.6, 18), ((-24.5, -37.5, .3), (7, 3), 1.4, 16), ((-29, 10.5, .3), (4, 2), .9, 9)] + ([((-44, -34, .3), (8, 7), 2.4, 26), ((-6, 37, .3), (8, 4), 1.8, 16), ((46, 37, .3), (6, 5), 1.8, 14), ((10, -14, .3), (30, 20), 0, 22)] if ruin else [((22, -8, .3), (26, 22), 0, 12)])
        for i, (at, r, high, n) in enumerate(rubble): high and b.heap(at, r, high, rgb(150, 138, 112), seed=i); b.chunks(at, r, n, (1.1, 2.9), plaster(WALL * .97), high=high, seed=i + 9)
        fallen(b, (30.5, 10, 2), 9, ('x', -50), ('z', 14)); fallen(b, (-24, -37.6, 1.6), 10, ('x', 40), ('z', -6)); b.bent([(26.5, 14, 11), (36, 14, 10.5), (-30, -33, 12), (-19.5, -33, 12)], 2)
        if ruin: fallen(b, (-27, 9.8, 1.4), 13, ('x', -35), ('z', 20)); fallen(b, (-38, -37, 2), 11, ('x', 60), ('y', 8), ('z', -24)); fallen(b, (30, 27, 5.5), 14, ('y', 18), ('z', 8)); fallen(b, (-22, 28, 5), 12, ('y', -14), ('z', -12)); b.bent([(-38, 14.5, 7), (-16, 14.5, 8), (-43, -22, 8), (-33, -33, 7), (43, 14.5, 8), (23.5, 14.5, 8)], 3)
    for x0, x1, y0, y1 in (LEFT, RIGHT, FRONT): b.casts(box(x0 + .4, x1 - .4, y0 + .4, y1 - .4), (-1, 18 if hurt else 20.4))
    b.casts(box(38, 38.6, -29, -28.4), (0, 48)); hurt or b.casts(box(-40.6, -32.8, -12.5, 13.5), (12.7, 13.3)); ruin or b.casts(box(14, 26.2, -32.7, -32.1), (0, 13)); [b.casts(box(x - 4, x + 4, *y), (13.4, 14)) for x, y in ((-13.9, (8.6, 13.9)), (19.6, (8.6, 13.9)), (-13.9, (-12.9, -7.6)))[1 if ruin else 0:2 if ruin else 3]]
    return b
