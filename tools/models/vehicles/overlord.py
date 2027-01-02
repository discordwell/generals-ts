# The Overlord, China's heaviest tank: four short tracks, a hull as broad as a house, and a slab of a turret with a red star that overhangs it behind, out of which two long guns come side by side.
from vehicles.overlord_parts import *

WHITE = rgb(232, 232, 226) * 1.5                                         # the dish stands upright, where shade takes half of it
REPLACES, DAMAGED = 'nvovrlrd', 'nvovrlrd_d'
SLAB, FOOT = ([(x, s * y) for x, y, s in ((-6, wide, 1), (-15.8, wide, 1), (stern, 4.4, 1), (stern, 4.4, -1), (-15.8, wide, -1), (-6, wide, -1))] for wide, stern in ((10.1, -23.7), (9.8, -21)))          # of the turret, from above: its roof, and where it stands. Wider than the guns are apart, so that they come out of its front wall and it has shoulders beside them
CAB = [(-7.4, 14.2), (-3.4, 17.45), (-1.5, 17.45), (7.4, 14.1), (11, 12.9), (11, 10.9), (9.6, 10.4), (-7.4, 10.4)]   # between the guns, from the side
LIDS = [(x, s * y) for x, y in ((-20.3, 4.9), (-17.5, 6.2)) for s in (1, -1)]
HITS = [(-17.4, 3.4, 14.8, 6, 1.5), (3.9, -.4, 15.3, 3.3, 1), (18.4, -4.2, 7.2, 4.6, 1.3), (-8, -9, 12, 2.6, 0)]          # where he has burnt: roof, house, nose, and a little at the side. The star lies beside it

def make(hurt=False):
    v, lean = Giant(main), None
    if hurt: v.hits, v.haze = HITS, .5; lean = about_((0, 0, 10), ('x', -2.), ('y', -1.))
    running(v, (('TREADSL01', 'TREADSR01\t'), ('TREADSL02', 'TREADSR02\t'))); v.on('CHASSIS'); body(v)
    if hurt: v.look['bright'] = .97
    if hurt: crater(v, put((18.8, -4.6, 7.25)), 1.3, 4, 4)
    # Heavy plates over the tracks, whose ends bend down in front
    def cover(c): main(c); [tile(c, x, (-40, 40), tint, c.N[:, 2] > .4, much) for x, tint, much in (((-40, -12.6), DEEP * .9, .7), ((-12.6, -5.2), FRESH, .6), ((-5.2, 3.4), DEEP * .8, .85), ((3.4, 11.8), FRESH, .8), ((11.8, 16.4), DEEP * .8, .8), ((16.4, 40), FRESH, .6))]; rivets(c, [(x + d, y, 7.8) for x in (-5.2, 3.4, 11.8, 20) for d in (-.9, .9) for y in (10.1, -10.1)], .24)
    for s in (1, -1):
        m = FLIP if s < 0 else None
        whole = [(20.8, 7), (20.8, 11), (-19.4, 11), (-22, 8.6), (-22, 7)]
        for plan in ([(20.8, 7), (20.8, 11), (4, 11), (2.6, 9.2), (3.3, 7)], [(-4.4, 7), (-5.3, 10.9), *whole[2:]]) if hurt and s < 0 else [whole]: v.stack(plan, [(6.55, .15), (7.3, 0), (7.8, .35)], cover, w=.24, at=m)
        v.hull([(20.7, 7.75), (20.7, 6.9), (23.2, 6.2), (23.3, 6.6)], (7.3, 11), at=about_((20.7, 0, 7.3), ('y', -40)) if hurt and s > 0 else m)
    for a, b in ((5.2, 10.2), (-4, 1.6)): v.box((a, b), (7.5, 9.6), (7.6, 8.9), light if a > 0 else dark, both=not hurt or a > 0, top=.12)
    v.on('HOUSECOLOR03'); cut = lambda x, s: [(x + s * k, y, z) for y, z, k in ((6.3, 7.5, 0), (9.75, 7.5, 0), (9.75, 7.95, .35), (7, 9.55, 1.6), (6.3, 9.55, 1.6))]
    wing = solid([cut(-17.2, 1), cut(-7.8, -1)], .1)
    def plated(c):
        army(c); slope = c.LN[:, 2] > .3; c.col = c.col * (1 + .35 * np.exp(-(c.edge / .2) ** 2))[:, None]; joint(c, *(np.where(slope, c.a - x, 9) for x in (-14.6, -10.6)), np.where(slope * (np.abs(c.a + 12.6) < 2), c.c - 8.7, 9), wide=.12, deep=.6); rivets(c, [(x, y, z) for x in (-15.2, -10) for y, z in ((7.4, 9.32), (9.1, 8.32))], .24)
    for M in (FLIP, about_((-16, 7, 9), ('y', 9), ('x', -5)) if hurt else np.eye(4)): v.add(wing, plated, M)

    # The slab: a plate of eight sides with a hard pale edge, which stands out beside the guns; its front is an upright wall, and they come out of that. On it a plate with the star, black slots behind it, a dark lid over the engine, and on each side a long locker, a grille and two round lids
    v.on('TURRET01', turns=True, lean=lean)
    v.round([(9.5, 6), (10.6, 6)], put(turn=UP), dark, 20)
    def slab(c):
        main(c); up, side = c.N[:, 2], np.abs(c.N[:, 1]); top, wall = up > .95, up < .5; ahead = c.N[:, 0] > .8
        [tile(c, x, y, tint, top, .7, .09) for x, y, tint in (((-16.3, -5.7), (6.5, 11), DEEP), ((-16.3, -5.7), (-11, -6.5), DEEP), ((-16.3, -5.7), (-6.5, 6.5), GREEN), ((-24, -16.3), (-3.6, 3.6), DEEP * .8), ((-20, -16.3), (3.6, 10), FRESH), ((-24, -20), (-10, -3.6), FRESH))]; [cross(c, c.x - x, c.y - y, 1, top) for x, y in LIDS]
        c.lay(wall * .75, mix(np.broadcast_to(DEEP * .82, c.col.shape), GREEN * .8, .7 * ahead)); back, slant = wall * (c.N[:, 0] < -.8), wall * (c.N[:, 0] < -.3) * (side > .3); c.col = c.col * (1 + 1.3 * back + .9 * slant)[:, None]          # what looks back stands in the shade
        joint(c, np.where(wall * (side > .9), c.x + 13.4, 9), np.where(slant > 0, c.x + 20.6 - (c.z - 12.5) * .7, 9), np.where(back > 0, c.y - .6, 9), np.where(back * (c.y > .6), c.z - 12.1, 9)); window = np.maximum(np.abs(c.x + 17.4) - .75, np.abs(c.z - 12.6) - .55); c.lay(slant * band(-.02, .22, window, .05), GREEN * 1.5); c.lay(slant * step(0, -.08, window), BLACK)
        rivets(c, [(-6, s * y, z) for y in (5.1, 9.5) for z in (11, 13.8) for s in (1, -1)] + [(x, s * 10, z) for x in (-7, -12.6, -14.2) for z in (11, 13.8) for s in (1, -1)] + [(-23, y, 13.7) for y in (-3.6, -.2, 1.4, 3.6)] + [(x, s * y, 14.7) for x, y in ((-6.9, 5.9), (-15.7, 9.1), (-22.5, 4.1)) for s in (1, -1)], .26)
        c.lay(np.maximum(band(.55, .95, up, .04), top * step(.24, .18, c.edge)), RIM); c.col = c.col * (1 - .6 * top * np.exp(-((c.edge - .38) / .1) ** 2))[:, None]
    v.add(solid([[(x, y, z) for x, y in plan] for plan, z in ((FOOT, 10.4), (SLAB, 14.42))] + [inset(np.array([(x, y, 14.7) for x, y in SLAB]), V(0, 0, 1), .4, False)], .05), slab)
    v.round([(-.4, 1.95), (.4, 1.95), (.5, 1.85), (.5, 1.6)], [put((-6, y, 12.6)) for y in (7.3, -7.3)], lambda c: (dark(c), c.lay(step(1.84, 1.76, np.hypot(c.b, c.c)) * (c.a > .3), BLACK)), 16, w=.04)          # a dark ring where each comes out
    def starred(c): light(c); red_star(c, c.y, -10.9 - c.x, 2.5, c.N[:, 2] > .9); joint(c, np.where(np.hypot(c.y, c.x + 10.9) > 2.7, c.y, 9), wide=.09)
    v.box((-14.5, -7.2), (-3.5, 3.5), (14.5, 14.92), starred, top=.07, fine=1.3, w=.06)
    v.box((-16.4, -14.7), (-3.5, 3.5), (14.5, 14.88), lambda c: (main(c), slots(c, (-16.2, -14.9), (-3.2, 3.2), 6, 'y', frame=.1)), top=.06, w=.05)
    v.box((-22.3, -16.9), (-3.3, 3.3), (14.5, 15.), lambda c: (dark(c), sunk(c, (-21.4, -18.6), (-2, 2), 1.2), rivets(c, [(-17.5, y, 15) for y in (-2.6, -.9, .9, 2.6)], .26)), top=.12, w=.08)
    for s in (1, -1):
        v.box((-15.2, -7.4), (min(s * 4, s * 6.1), max(s * 4, s * 6.1)), (14.5, 14.9), lambda c: (fresh(c), tile(c, (-16, -11.6), (-9, 9), GREEN * .92, much=.7)), top=.06, w=.06); plate(v, (-11.2, s * 8.1, 14.8), (1, 3.7), bars(7, BLACK, 'c', CREAM), (0, 0, 1), .15, w=.06)
        v.round([(-.1, 1.5), (.2, 1.5), (.2, 0)], put((-9.8, s * 9.95, 12.55), turned(('z', s * 90))), lambda c: (fresh(c), c.lay(band(.5, 1.05, np.hypot(c.b, c.c), .06), BLACK), c.lay(step(.5, .4, np.hypot(c.b, c.c)), RUSTED)), 12, w=.05)
    for x, y in LIDS: lid(v, put((x, y, 14.7)), .95, .22, light)
    if hurt: crater(v, put((-17.3, 4, 15)), 1.6)
    # The commander's house between the guns. His face is the grille in front: black slots in a bright frame. On the slope a sunk panel with a round lid, rusty boxes before and above it
    wide = lambda z: 4.4 - (z - 10.4) * .11; on = lambda x: 17.45 - (x + 1.5) * .3764
    def cab(c):
        fresh(c); slope = c.N[:, 2] > .8; c.lay(.6 * (np.abs(c.N[:, 1]) > .7), DEEP); [tile(c, x, y, tint, slope, much) for x, y, tint, much in (((-2, .7), (-9, 9), GREEN * .9, .7), ((7.5, 12), (-9, 9), GREEN, .6), ((.7, 7.5), (3.35, 9), GREEN * .86, .7), ((.7, 7.5), (-9, -3.35), GREEN * .86, .7))]; sunk(c, (1.1, 6.9), (-3, 3), 1.1, slope); joint(c, np.where(slope * (c.x < 2.4) * (c.x > 1.3), c.y, 9), np.where(slope * (c.x > 5.4) * (c.x < 7.4), c.y, 9), wide=.1); rivets(c, [(x, y, z) for x, z in ((7.9, 13.9), (10.3, 13.1)) for y in (-3.1, 3.1)], .26); joint(c, np.where(np.abs(c.N[:, 1]) > .8, c.x - 1.2, 9)); cross(c, c.x - 3.9, c.y, 1.3, slope)
    v.hull(CAB, [wide(z) for _, z in CAB], cab, w=.3, fine=1.3)
    v.box((3.2, 10.2), (-5, 5), (10.35, 12.3), dark, top=.3)
    for s in (1, -1): plate(v, (-3.3, s * 4.02, 14.4), (1.5, 1), bars(5, BLACK, colour=PALE), (0, s, .11))
    slope = lambda x, y, turn=20.6: put((x, y, on(x)), turned(('y', turn))); lid(v, slope(3.9, 0), 1.2, .16, light)
    rusty = coat(RUSTED, RUSTED * 1.35, RUSTED * .7, .5); v.box((-.62, .62), (-.42, .42), (-.1, .4), rusty, at=[put((9.1, y, 13.53), turned(('y', 18.4))) for y in (-1.05, 0, 1.05)] + [slope(.1, y) for y in (-3.15, -2.2, 2.2, 3.15)], top=.08, w=.1)
    plate(v, (11, 0, 11.9), (3.85, .95), teeth(9, CREAM * 2), deep=.16); plate(v, (-5.6, 0, 15.8), (1.9, 1.2), lambda c: (rusty(c), c.lay(step(.3, .2, c.edge), PALE), joint(c, np.abs(c.b) - .6)), (-.63, 0, .78), .16)
    v.on('HOUSECOLOR02', turns=True, lean=lean); v.box((-3.3, .3), (-1.5, 1.5), (17.2, 17.75), army, top=.3); v.round([(17.6, .5), (18.3, .36)], put((-1.5, 0, 0), UP), army, 10)
    v.on('RADARDISH01', turns=True, lean=about_((-1.5, 0, 17.9), ('y', -38), ('x', -16)) if hurt else None); y = np.linspace(-2.4, 2.4, 5); bow = .4 * (y / 2.4) ** 2
    v.stack([*zip(bow, y), *zip(bow[::-1] - .3, y[::-1])], [(0, 0), (2.25, 0)], lambda c: (c.lay(c.all, WHITE), gaps(c, *(np.where(np.abs(c.N[:, 0]) > .5, d, 9) for d in (c.c - .75, c.c - 1.5, c.b - .8, c.b + .8)))), w=.07, at=put((-1.6, 0, 17.95), turned(('y', -9))))
    v.tube([(-1.6, 0, 18.4), (-.6, 0, 18.6), (-.4, 0, 19)], .13, IRON * .7)
    guns(v, ('BARREL02', 'BARREL01'), ('HOUSECOLOR04', 'HOUSECOLOR01'), hang=(.1, .9) if hurt else (0, 0), band_=.7 if hurt else 1.4)
    return v

def various(hurt=False): from vehicles import finds, china_mended, ideas_china, rank_finds; v = rank_finds.overlord(make(hurt), hurt); china_mended.overlord(v); ideas_china.overlord(v, hurt); return finds.dealt(v)
