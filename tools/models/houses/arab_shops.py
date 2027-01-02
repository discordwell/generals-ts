# The two small shops of the towns of the desert, which stand beside the garages and have their size: coarse plaster, a dark brown band below a pale cornice, a wide shop front of pale blue boards in a niche on both long sides, windows with blinds, a hopper and its pipe across the front.
#   cbmogdis03 (MogadishuShop01)   grey; a flat cooler and a tall shaft on its roof, joined by a pipe; rusty pipes
#   cbmogdis04 (MogadishuShop02)   green; two tall shafts, whose pipes run to the edge of the roof; a skylight
from houses import arab_garage
from houses.arab_rubble import *

PLAN, ROOF, TOP, BAND = box(-21.4, 21.4, -18.5, 18.5), 26.3, 28.5, (23.4, 25.2)
HOUSES = {
    'cbmogdis03': dict(wall=rgb(168, 160, 142), brick=rgb(142, 106, 78), roof=rgb(98, 88, 72), cope=rgb(190, 180, 156), front=rgb(172, 190, 196), band=rgb(84, 64, 48), pipe=rgb(116, 92, 72)),
    'cbmogdis04': dict(wall=rgb(136, 158, 132), brick=rgb(130, 112, 84), roof=rgb(90, 84, 72), cope=rgb(172, 184, 152), front=rgb(156, 186, 184), band=rgb(56, 66, 52), pipe=ZINC),
}
# Both shop fronts lie between x -2.6 and 18.1 and reach up to 20: what breaks lies beside them or above them (`spared`)
STATES = {
    'whole': dict(),
    ('cbmogdis03', 'damaged'): dict(hurt=[(-21.4, 18.5, 9, 13), (21.4, -18.5, 8, 21.4), (-21.4, -3, 5, 22), (6, 18.5, 5, 22.6)], holes=[ragged(2, 6, (6, 5), 5, 11)], scars=[(21.4, -9, 19, 5)], cracks=[(2, 6, 17, 5), (-9, -6, 11, 3)], soot=[(2, 6, 27, 13), (-18, 15, 24, 13), (-18, -15, 25, 10), (22, -9, 22, 11), (19, -18, 26, 7), (4, 19, 25, 10), (-14, -19, 18, 9), (8, -19, 6, 6), (12, -12, 27, 8)], strewn=[(-23, 20.5, (7, 6), 2.8, 15), (23, -20, (5, 4), 1.6, 9)]),
    ('cbmogdis04', 'damaged'): dict(hurt=[(-21.4, 8, 6, 20.4), (12, -18.5, 5, 22.6)], holes=[ragged(8, -3, (6.4, 5), 4, 11)], scars=[(21.4, 11, 15, 4.6)], cracks=[(8, -3, 18, 5), (-10, 8, 12, 3)], soot=[(8, -3, 27, 13), (-18, 12, 24, 13), (18, -16, 25, 10), (-14, -19, 17, 9), (10, -19, 11, 10), (22, 11, 18, 11), (-22, 6, 24, 10), (-4, 10, 27, 8), (6, 19, 15, 10)], strewn=[(-23.4, 9, (5, 6), 2.2, 12), (14, -20.6, (5, 3), 1.2, 8)]),
    ('cbmogdis03', 'ruin'): dict(hurt=[(-21.4, 18.5, 12, 9), (21.4, 18.5, 7, 21), (-21.4, -4, 6, 19), (21.4, -18.5, 6, 21.4)], holes=[ragged(3, 5, (7, 5.4), 4, 12)], scars=[(21.4, -8, 17, 4.6)], cracks=[(3, 5, 19, 5), (-8, -8, 13, 3)], soot=[(3, 5, 27, 15), (-16, 14, 24, 15), (-16, -14, 24, 13), (-22, 2, 22, 11), (6, -19, 22, 11), (12, -19, 6, 10), (-14, -19, 12, 10), (-2, 19, 20, 12), (21, -8, 20, 11)], strewn=[(-23.5, 20, (8, 8), 3.6, 18), (23, 20, (6, 5), 2.2, 11), (-24, -4, (4, 6), 1.8, 9)]),
    ('cbmogdis04', 'ruin'): dict(hurt=[(-21.4, 18.5, 9, 12), (21.4, 14, 7, 20.5), (-21.4, -10, 6, 20.4), (5, -18.5, 5, 22)], holes=[ragged(6, 3, (6.6, 6), 5, 12)], scars=[(-21.4, 4, 15, 4.4)], cracks=[(6, 3, 19, 5), (-9, -6, 13, 3)], soot=[(6, 3, 27, 15), (-17, 15, 23, 14), (17, 15, 24, 11), (22, -6, 22, 11), (4, 19, 18, 12), (-22, 2, 20, 11), (4, -19, 23, 10), (14, -19, 7, 10), (-14, -19, 13, 10)], strewn=[(-23.5, 20, (8, 8), 3.6, 18), (22.6, 16, (6, 5), 2.2, 11), (-24, -10, (4, 6), 1.8, 9)]),
}
GONE = {'whole': (), 'damaged': ('DAMAGE BITS03', 'A OBJECT01', 'A OBJECT02'), 'ruin': ('DAMAGE BITS03', 'A OBJECT01', 'A OBJECT03', 'A VENTS01', 'BUILDING', 'OBJECT01', 'OBJECT03', 'VENTS01'), 'rubble': ('DAMAGE BITS03', 'BUILDING', 'OBJECT02', 'OBJECT04', 'VENTS01')}

NIGHT = V(1., .84, .30)          # on GLOW_: the front of a shop shines in deep yellow
def somebody(x, v):
    """Head and shoulders of whoever stands behind the pane of the door: dark before the light, and by night one remembers the shop by it. x from the middle of the pane, v over its lower edge"""
    return np.minimum.reduce([np.hypot(x, (v - 4.) * .88) - 1.02, np.abs(x) - .5 + 9 * (v > 4.), np.hypot(x * .62, np.maximum(v - .8, 0) * .8) - 1.18])
@functools.cache
def shopfront(wide, high, house, light=True, broken=0):
    """Boards in a frame: a door with a tall pane in the middle, a narrower pane at each side over a board, a light above them all. Rust and dirt from below. By night the pane at the right is dark and somebody stands in the door. broken: 1, 2: it was hit, and how badly: the pane of the door is a black hole with splinters, the others are cracked, the boards have burnt black in places"""
    def fill(c, u, v):
        coat = HOUSES[house]['front']; x = u - wide / 2; a = np.abs(x); d, h = wide * .2, high - 2.6; c.lay(c.all, coat, .85); blotch(c, 1.07, .9, .2, 5); low, up = 8.2, h - 1.1
        door, sides = (a < d - 1.) * band(low, up, v, .08), (a > d + 1.3) * (a < wide / 2 - 1.3) * band(low, up, v, .08); pane = np.maximum(door, sides); edge = step(.55, .2, np.minimum(np.abs(a - d), 9)) * (v < h)
        c.lay(.55 * edge, DARK * 1.2); c.lay(.5 * band(h - .1, h + .5, v, .1), DARK); c.lay(pane, rgb(44, 54, 60)); c.lay(.45 * pane * step(3.5, 0, np.abs(x * .8 + v - 17 + 4 * np.sign(x))), rgb(120, 136, 146)); c.lay(.5 * pane * band(8.2, 11.4, v, .2) * (a < d), rgb(168, 158, 134))
        c.col = c.col * (1 - .3 * np.exp(-((v - 7.4) / .16) ** 2) - .25 * np.exp(-(x / .14) ** 2) * (v < 8) - .22 * (a > d) * np.exp(-((v - 1.4) / .16) ** 2))[:, None]
        c.lay(.5 * step(5, 0, v + 3.4 * (cloud(np.c_[u, v, u * 0], .34, 7, 2) - .5)), rgb(136, 106, 76)); c.lay(.5 * step(high - 1.4, high, v), DARK); c.lies -= 1
        if broken:
            c.col = np.minimum(c.col * (1.22 if broken < 2 else 1.1) * (1.14 if house == 'cbmogdis04' else 1), 1); n = cloud(np.c_[u, v, u * 0], .17, 11 + broken, 4) + .10 * (cloud(np.c_[u, v, u * 0], .9, 15, 2) - .5) + .16 * step(6, 10, np.hypot(x * .8, v - 4)) - .10 * (a < 4); k = .76; c.lay(.55 * step(k - .08, k, n), SOOT * 1.6); c.lay(.92 * step(k, k + .03, n), SOOT * .7)
            inside = rgb(13, 12, 12); wd, ws, hi = 2 * (d - 1.), wide / 2 - d - 2.6, up - low; glass_ = rgb(118, 138, 148); c.lay(door, inside); c.lay(.9 * door * shards_of(x + d - 1., v - low, wd, hi, 4 + broken, 2.1), glass_)
            left_, right_ = sides * (x < 0), sides * (x > 0); c.lay(left_ * .55, inside); c.lay(.8 * left_ * step(.14, .05, np.minimum(np.abs(v - 12.4 - (x + 7) * .9), np.abs(v - 11 + (x + 7) * 1.7))), glass_); c.lay(right_ * (v > 11.2 + .9 * (x - 7)), inside); c.lay(.5 * right_ * shards_of(x - d - 1.3, v - low, ws, hi, 9, 1.3), glass_)
            if light: c.glow = c.glow + GLOW_ * NIGHT * (.5 * left_ * step(4, 13, v))[:, None]
        elif light: c.glow = c.glow + GLOW_ * NIGHT * (pane * (x < d) * (1 - .18 * step(up - 3, up, v)) * step(-.12, .16, somebody(x + .5, v - low)))[:, None]
    return fill
def coarse(K, top, seed=4):
    """Plaster thrown on by hand, with rust that has run down from the gutter and up from the foot"""
    coat = plastered(K['wall'], top, seed, .2, K['brick'], 1.2, None, .34, .25)
    def paint(c): coat(c); up = np.abs(c.N[:, 2]) < .6; c.col = c.col * (.95 + .10 * cloud(c.P, .9, seed + 4, 2))[:, None]; c.lay(.4 * up * step(4.6, 1, c.z + 3.4 * (cloud(c.P, .4, seed + 9, 2) - .5)) * step(.5, .64, cloud(c.P, .16, seed + 2, 2)), rgb(154, 112, 70))
    return paint
def shaft(b, at, lean=None, tone=.66): n = len(b.pieces); arab_garage.shaft(b, at, lean); toned(b, n, tone)
def body(b, K, H, house):
    top, hurt, bare = H.get('top', TOP), H.get('hurt', []), not b.hurt; z = (-2, top - (.6 if top == TOP else 0)); coat = coarse(K, top - 2); lit_ = b.state in ('whole', 'damaged'); fronts = [opening(s, at, 20.6, .1, 20, 0., 2.1, shopfront(20.6, 19.9, house, lit_, dict(damaged=1, ruin=2).get(b.state, 0)), 0.) for s, at in ((0, 29.15), (2, 13.65))]
    w = lambda s, at, wide, low, kind, on=True: opening(s, at, wide, low, 19.6, 0., .9, tinged(sash(wide, 19.6 - low, kind, on, 'brown'), AMBER) if bare else tinged(smashed(wide, 19.6 - low, on and b.state == 'damaged' and s == 1, 'brown', int(at)), NIGHT), .0)
    holes = [w(0, 7.3, 7.6, 7.8, 'blind'), w(2, 35.5, 7.6, 7.8, 'plain'), w(1, 5.6, 7, 7.8, 'plain'), w(1, 19.6, 5.4, 12.8, 'up', False), w(1, 30.4, 5.4, 12.8, 'blind'), w(3, 31.4, 7, 7.8, 'blind'), w(3, 17.4, 5.4, 12.8, 'plain', False), w(3, 6.6, 5.4, 12.8, 'blind')]
    fronts, holes = spared(b, PLAN, z, fronts, hurt, when=('damaged', 'ruin')), left(PLAN, z, holes, hurt); b.walls(PLAN, z, 1.4, fronts + holes, hurt, low=ROOF if bare else 15, w=.5, paint=torn(coat, hurt, top, K['brick'], H.get('scars', [])) if b.hurt else coat, inside=within(plastered(K['wall'] * .62, bare=.5, brick=K['brick']), ROOF), sharp=1.35); sills(b, PLAN, z, holes, 0, rgb(74, 68, 60), .9, 1.1, .9)
    if b.held: boarded(b, PLAN, z, fronts + holes, hurt)
def make(house, state='whole'):
    plain = {'held': 'whole', 'held_damaged': 'damaged'}.get(state, state); K, H = HOUSES[house], STATES.get((house, plain), {}); b = Home(house, coarse(K, TOP - 2), state, GONE[plain])
    if state == 'rubble': return fallen(b, K, house)
    state = plain; b.soot = H.get('soot', []); heaps(b, H.get('strewn', []), mix(K['wall'], rgb(128, 118, 98), .5) * .85); hurt = H.get('hurt', []); tar = tarred(K['roof'], 6, (10.5, 1), K['roof'] * 1.3, 0.); tar = functools.reduce(lambda p, q: fissured(p, q[:2], q[2], int(q[2]), q[3]), H.get('cracks', []), tar); body(b, K, H, house); first = house == 'cbmogdis03'
    storey(b, shrink(PLAN, -.35), BAND, .6, hurt, TOP, paint=metal(K['band'], 4, .5), w=.12); belt_(b, PLAN, (BAND[1], BAND[1] + .9), .9, hurt, aged(K['cope'] * .98)); pipe_ = lambda *p: b.pipe(p, .55, metal(PALE_SHEET * .72, 5, .15), 6, False)
    for s, at, to in ((0, 4.7, 14.3), (2, 8.7, 1.2)): hanging(b, PLAN, (-2, TOP), s, at, 27.4, to, K['pipe'], turn=17 if s == 0 else -15) if b.hurt else spout(b, PLAN, (-2, TOP), s, at, 27.4, to=to, colour=K['pipe'])
    roof_of(b, PLAN, ROOF, TOP, 1.7, hurt, H.get('holes', []), tar, K['cope'])
    if first:
        cooler(b, (-8.3, -.8, ROOF), (7.3, 7.2, 3.9), 0, PALE_SHEET * .78, fan=.56) if not b.hurt else cooler(b, (0, 0, 0), (7.3, 7.2, 3.9), 0, ZINC * .8, put((-10, -4, ROOF - .3), turned(('x', 7), ('y', -5), ('z', 14)))); shaft(b, (11.7, -.5, ROOF)); pipe_((-4.6, -.8, ROOF + 1.4), (1, -.8, ROOF + 1.4), (4, -.8, ROOF + 4.2), (9.4, -.6, ROOF + 4.2)) if not b.hurt else pipe_((5, -2.4, ROOF + .8), (6.6, -.8, ROOF + 4.2), (9.4, -.6, ROOF + 4.2))
        if not b.hurt: barrel(b, (-16, 13.2, ROOF), 2, 3.1, ZINC * .82)
    else:
        for y in (7.5, -8): b.hurt and y < 0 or (shaft(b, (-4.3, y, ROOF)), pipe_((-7, y, ROOF + 4.2), (-10.4, y, ROOF + 4.2), (-13, y, ROOF + .9), (-20.4, y, ROOF + .9)))
        b.hurt and shaft(b, (0, 0, 0), put((-6, -9, ROOF + .2), turned(('x', 16), ('y', -11), ('z', 20))))
        if not b.hurt: hatch(b, (11.4, -9.6, ROOF), 5.4, 1.5, 0, ZINC * .86); washing(b, (4.4, 12, ROOF), (17, 4, ROOF), 4, [(2, 3.8, 2.9), (7, 2.6, 2.5), (10.6, 3, 2.8)], seed=5)
    if b.hurt: b.floor(bitten(shrink(PLAN, 1.4), reach(hurt, 15, TOP, .9), 5), 15, gloom, fine=.4)
    b.near = .22; b.casts(shrink(PLAN, .8), (0, 27)); b.hurt and grimy(b, TOP, .34 if state == 'damaged' else .85, .84 if state == 'damaged' else 1.)
    if state == 'ruin': k = 1 if first else -1; rows = ((-3, -6, -9.5, -6.5), (-4, -8.5, -9.5, -5.5), (-3, -7.5, -7, -3), (-2, -3.5, -2.5, -4.5)); yields(b, (-21.4, -7, 7, 21.4), (-18.5, -5, 6, 18.5), rows if first else [q[::-1] for q in rows[::-1]], (0, 9, 18.5, 26.3, 29), 26.3, lambda x, y, h: (1.8 * k * h, -2.2 * hump(h) * (k * y < -10)))
    return b
def front_(house): return dict(holes=[Opening(0, 0., 20.6, .1, 20, 0., None, 0., None)], fill=lambda b: shopfront(20.6, 19.9, house, False, 2), size=None, deep=2.1)
def fallen(b, K, house):
    """Burnt to the last: the front and one side still stand, black, and lean; the roof hangs from the front down to the ground behind it, the other two walls lie outside, and scraps all round"""
    first = house == 'cbmogdis03'; W = lambda c: (coarse(K, TOP)(c), c.lay(band(*BAND, c.z, .1), K['band']), c.lay(step(BAND[1], BAND[1] + .1, c.z), K['cope']))
    k = dict(coat=as_wall(W), brick=K['brick'] * .6, inside=as_wall(plastered(K['wall'] * .6, bare=.5, brick=K['brick']))); F = [((-20, 20), (-17, 17))]; heap = spoil(K['wall'] * .7, K['brick'] * .6, 3)
    on = mound(b, F, [(4, -9, 21, 11, 10), (-7, 2, 14, 13, 6.5), (13, 6, 9, 14, 6)] if first else [(5, -9, 20, 11, 10), (-7, 8, 17, 15, 11), (13, 4, 9, 14, 6)], heap, seed=3 if first else 5); pane = lambda w, h, x=0.: pane_of(w, h, dark(w, h)); tar = tarred(K['roof'], 6, (10.5, 1), bare=0.)
    shard(b, at_wall((-21.8, -18.6), (21.4, -18.6), -5, 0, .6), [(0, 17), (3, 21), (6, 25.5), (13, 28.3), (25, 28.5), (36, 27.4), (40, 28.5), (43.2, 28.5)] if first else [(0, 27), (8, 28.5), (19, 28.2), (27, 26), (33, 27.6), (38, 23), (43.2, 25)], [(29.15, 0, front_(house)), (8.3, 7.8, pane(7.2, 11.4))], **k, seed=4)
    shard(b, at_wall((21.4, -18.5), (21.4, 18.5), 4, 0, .4), [(0, 28.5), (11, 28.3), (19, 26), (24, 27), (29, 20), (34, 17), (37, 11)] if first else [(0, 25), (6, 21), (12, 24), (22, 20), (28, 13), (33, 14), (37, 8)], [(5.6, 7.8, pane(7, 11.6)), (19.6, 12.8, pane(5.4, 6.6))], **k, seed=5)
    shard(b, at_wall((-22, 15), (-22, -16), 84, 0, -1.4), [(0, 12), (4, 18), (12, 20.6), (22, 19), (27, 21), (31, 15)], [(8, 6, pane(6, 9)), (22, 6, pane(6, 9))], **k, foot=.5, seed=6, cast=False); shard(b, at_wall((13, 19), (-16, 20), 82, 0, -1.2), [(0, 7), (5, 14), (16, 16), (24, 12), (29, 14)], (), **k, foot=.5, seed=7, cast=False)
    plate = lambda at, l, w, seed, *t: (lambda q: b.add([panel(np.eye(4), q), rim(np.eye(4), q, 1.1), panel(put((0, 0, -1.1)), q, (), True)], lambda c: (tar(c), c.lay(c.LN[:, 2] < .5, K['brick'] * .4)), put(at, turned(*t))))(np.r_[[(-l / 2, -w / 2), (l / 2, -w / 2)], jagged([(l / 2, w * .22), (l * .3, w * .46), (l * .1, w * .30), (-l * .12, w * .5), (-l * .34, w * .34), (-l / 2, w * .44)], seed, 1.2)])
    plate((-1, -3, 11.6 if first else 13), 35, 27, 3, ('x', -17), ('y', 4 if first else -6)); first or plate((9, 9, 7), 17, 14, 8, ('x', -10), ('y', 14), ('z', -20)); beams(b, on, [(-14, 15, 1, 12, 11, 2.4), (-24, -22, .8, -8, -24, .7)], aged(K['cope'] * .8), (1.8, 2.6))
    shaft(b, (0, 0, 0), put((2, 4, on(2, 4) + 3.4), turned(('x', -24), ('y', 14), ('z', 30))), .5); cooler(b, (0, 0, 0), (7.3, 7.2, 3.9), 0, ZINC * .7, put((-15, 9, on(-15, 9) + .4), turned(('x', 12), ('y', -16), ('z', 20)))); b.pipe([(-23, -22.6, 1), (-12, -23.4, 1.2), (-1, -22, .9)], .6, metal(K['pipe'], 5, .3), 6, False)
    sticks(b, on, [(-12, 8, -1, -16, 13, 11), (4, 10, 0, 9, 16, 9), (-4, 2, 2, 4, 8, 8)], paint=rgb(40, 34, 28)); all_burnt(b, .68 if first else .84, 4, size=.11); grimy(b, TOP, .8)
    tones = (K['wall'] * 1.05, rgb(190, 184, 170), K['front'] * .8, K['brick'] * .7); stones(b, lambda x, y: on(x, y) if abs(x) < 22 and abs(y) < 19 else 0., [((-21, 21), (-18, 18))], tones, 12, (2., 4.6), seed=6 if first else 9, small=24, spread=6., scrap=18.); b.litter((0, 0, .1), (38, 34), 44, (2.2, 5.), tones[:3], 9, 20, .4, lambda x, y: abs(x) < 23 and abs(y) < 20); return b
