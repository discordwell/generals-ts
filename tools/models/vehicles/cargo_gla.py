# The GLA's transport, which drops its rebels' bombs and its men: an old bomber patched out of three others. Round wings swept back, a flat roof with a hard edge and flat sides with ledges, a blunt gunner's cage of large panes in thick frames for a nose, and behind a step two rows of darker panes flush in the roof, a belly with two long flaps, odd plates riveted on, a claw daubed on its fin, square engines, and one of them smokes black over the wing.
from vehicles.cargo_parts import *

REPLACES, DAMAGED = 'uvcargopln', 'uvcargopln_d'
SAND, PALE, BROWN, BELLY = rgb(190, 170, 102), rgb(218, 202, 136), rgb(146, 122, 74), rgb(112, 98, 70)
OLIVE, BLUEISH, BRICK, TIN, GLOW = rgb(110, 112, 72), rgb(108, 116, 110), rgb(130, 86, 60), rgb(152, 146, 126), rgb(252, 192, 198)
BODY = [(31.9, 4.95, 5.7, 4.5, 4.7, 2.1, 2.2), (29, 5.1, 5.7, 4.6, 4.9, 2.1, 2.3), (22, 5.3, 5.6, 4.7, 5.2, 2.1, 3), (18, 5.3, 5.6, 4.75, 5.3, 2.1, 4), (-17, 5.3, 5.6, 4.75, 5.3, 2.1, 4),
        (-20, 5.2, 5.9, 4.45, 4.7, 2.1, 3), (-28, 4.6, 7, 3.3, 3, 2, 2.3), (-38, 3.5, 7.9, 2.35, 2.5, 2, 2), (-48, 2.4, 8.4, 1.8, 2, 2, 2), (-50, 2.1, 8.5, 1.7, 1.8, 2, 2)]
WING = [(0, 15.9, -2.2, 6.7, 1.7), (4.7, 14.1, -3.6, 6.8, 1.6), (15, 8.9, -6.6, 7.1, 1.3), (30, 1.2, -11.1, 7.65, .95), (42, -5.3, -14.9, 8.25, .6), (44.8, -7.3, -15.8, 8.4, .5), (46.4, -9.4, -15.8, 8.48, .35), (47, -11.8, -15, 8.5, .2)]
TAIL = [(0, -34.3, -45.9, 9, .9), (3, -35.3, -45.8, 9, .85), (15.5, -40, -45.1, 9, .45), (17.2, -41.2, -45, 9, .35), (17.8, -42.6, -44.7, 9, .2)]
FIN = [(0, -33, -48.8, 0, 1.2), (10.3, -39.6, -45.7, 0, .8), (11.6, -40.6, -45.3, 0, .6), (12.1, -42, -44.9, 0, .25)]
HULL = Hull(BODY, [(-50, .7, .7, 0), (-38, .72, .76, .5), (-28, .78, .84, 1), (-17, .82, .87, 1), (24, .82, .87, 1), (29, .76, .87, 1), (31.9, .66, .87, 1)])
CAGE = [(31.8, 4.6, 4.3, 4.45), (34, 4, 3.8, 3.9), (36.5, 1.9, 1.8, 1.85)]          # its rings: x, how far it reaches to the sides, up and down
RAMP = (-20.8, -2.7), (-4.9, 4.9)
ENGINES = [(14.6, 14.3, 6.7), (7.2, 28.5, 7.2)]
LEAD, PINK, DIM = rgb(104, 88, 58), rgb(196, 146, 142), rgb(140, 110, 104)            # what holds its panes, and how those of the nose and of the roof look
FIN_LIGHT = 1.55                                                         # how bright an upright plate is painted, so that it shines as people know it: the light comes from above

def skylight(c, hurt):
    """Two rows of panes flush in the roof behind the cage, in a thick frame that parts them from it, and a few narrow ones along each shoulder. Darker than the nose, so that one sees where the front is."""
    u = np.abs(c.y); k = np.digitize(c.x, ROWS); k = np.clip(k, 1, len(ROWS) - 1); a, b = ROWS[k - 1], ROWS[k]; luck = np.sin((k * 7 + (c.y > 0) * 3) * 12.9898 + 4) * 43758.5453 % 1; top = c.N[:, 2] > .72; side = (np.abs(c.N[:, 1]) > .4) & ~top
    for on, d in ((top, np.maximum.reduce([a + .22 - c.x, c.x - b + .22, .26 - u, u - 2.55])), (side, np.maximum.reduce([np.minimum(np.abs(c.x - 28.9), 9) - .95, np.abs(c.z - 8.4) - .5])), (side, np.maximum(np.abs(c.x - 26.2) - .95, np.abs(c.z - 8.4) - .5))):
        c.lay(on * step(.42, .3, d), LEAD); t = (c.x - a) / (b - a); pane_ = on * step(.06, -.04, d); c.lay(pane_, DIM * (.62 + .3 * luck + .3 * np.exp(-((t - .66) / .16) ** 2))[:, None]); c.rough = np.where(pane_ > .5, .6, c.rough); c.bare = np.maximum(c.bare, on * step(.4, .3, d))
        if hurt: c.lay(pane_ * (luck > .76), rgb(20, 16, 15))
    c.lay(step(31.05, 31.2, c.x), LEAD); c.col = c.col * (1 - .5 * np.exp(-((c.x - 31.1) / .14) ** 2))[:, None]
ROWS = np.array([22.1, 23.8, 25.5, 27.2, 28.9, 30.6])

def cage(v, hurt):
    """The gunner's cage: eight flat sides in two rows and one round pane at its blunt end, each side one pane in a thick frame. Only panes at the very front are white."""
    a = np.radians(np.arange(8) * 45 + 22.5); ring = lambda x, w, u, d: np.c_[np.full(8, x), w * np.cos(a) * 1.05, 6. - .3 * (x < 34) + np.where(np.sin(a) > 0, u, d) * np.sin(a) * 1.05]
    def skin(c):
        t = np.degrees(np.arctan2(c.z - 5.9, c.y)) % 360; one = np.where(c.N[:, 0] > .93, 4, np.floor(t / 45) + 9 * (c.x > 34)); luck = np.sin(one * 12.9898 + 1.3) * 43758.5453 % 1; front = step(33.9, 34.1, c.x); r = np.hypot(c.y, c.z - 5.9); m = (t % 45) - 22.5; k = np.minimum.reduce([np.abs(22.5 - np.abs(m)) * np.pi / 180 * r, np.abs(c.x - 34), c.x - 31.75, np.where(c.N[:, 0] > .93, 9., 36.5 - c.x)]); k = np.where(c.N[:, 0] > .93, 1.75 - r, k); thick = .3 - .1 * front
        c.lay(c.all, LEAD); glass = step(thick, thick + .12, k); up = c.N[:, 2]; col = mix(np.broadcast_to(PINK * .84, c.col.shape), PINK * 1.14, step(-.5, .8, up)) * (.8 + .34 * luck)[:, None]; col = mix(col, WHITE * 1.2, .8 * front * (.3 + .6 * (luck > .45))); col = mix(col, WHITE * 1.2, .55 * np.exp(-((m / 22.5 - .2 + .5 * (c.x - 34)) / .2) ** 2) * (luck > .3))
        end = c.N[:, 0] > .93; col = mix(col, WHITE * 1.3 - .2 * step(.5, -1.5, c.z - 5.9 + .4 * c.y)[:, None], 1. * end)          # it looks ahead, where little light falls
        c.lay(glass, col); c.col = c.col * (1 - .45 * np.exp(-((k - thick - .04) / .09) ** 2))[:, None]; c.rough = np.where(glass > .5, .5, c.rough)
        if hurt: c.lay(glass * ((luck > .12) & (luck < .36) & ~end) * step(.35, .6, k + .5 * (cloud(c.P, 1.4, 5, 1) - .5)), rgb(20, 16, 15))
        c.bare = c.all
    v.add(solid([ring(*q) for q in CAGE], .1), skin)

def make(hurt=False, fallen=False):
    old = lambda paint, pale: lambda c: (paint(c), worn(c, pale, .45, .3, (.3, 1, 1), 11))
    main, other, cool = old(coat(SAND, PALE, BROWN, size=.1), PALE * 1.08), old(coat(OLIVE, OLIVE * 1.15, BROWN, .12, 9), PALE), old(coat(BLUEISH, TIN, BLUEISH * .8, .12, 12), TIN)
    v = Plane(main, off=-.3); wing, tail, fins = Wing(WING), Wing(TAIL), Wing(FIN); left, right = (), ()
    if hurt:                                                             # a long tear across each wing, scorched brown all round, the right one's rear edge gone behind it; its side open behind the wing, and some of the glass in the roof gone
        v.grime, v.singed, v.scorch, right, v.blazes = .25, .06, .9, torn((18, 25), 2.4, 8, 2), [((3.2, 18.4, 8), 1.5, (-1, .06, 0), 8), ((-6, -5.3, 7.2), 1.5, (-1, 0, .1), 11)]
        v.wounds = [((5.4, 11.6, 7.6), 7.6, 2.2, (-.5, 1, 0), 't', 73), ((.4, -21, 8.2), 8.6, 2.1, (.45, 1, 0), 't', 76), ((-10.4, 5.2, 7.4), 6, 1.6, (1, 0, -.1), 's', 64), ((9.4, .6, 10.3), 2.8, 1.3, (1, .5, 0), 't', 66), ((-38, 1, 10), 4.4, 1.2, (1, .2, 0), 't', 71), ((-10.6, 38, 8.3), 2.8, .9, (-.3, 1, 0), 't', 74), ((-40.6, 10, 9.3), 3, .9, (-.3, 1, 0), 't', 77), ((-41.4, 0, 15), 4, 1.2, (-.4, 0, 1), 's', 79), ((6, -5.3, 6.4), 5, 1.3, (1, 0, .2), 's', 69)]
    if fallen:
        v.blazes = [((6, -1.6, 9.8), 2, (-1, 0, 0), 16)]; v.scorch = .5; v.wounds = v.wounds[2:5] + v.wounds[6:]
    v.on('CHASSIS')
    def skin(c):
        main(c); c.lay(step(-.05, -.75, c.N[:, 2]) * .8, BELLY); roof, side = c.N[:, 2] > .72, (np.abs(c.N[:, 1]) > .5) & (c.N[:, 2] < .72); RINGS = (-44, -37, -20, 4.6); tones(c, [np.digitize(c.x, RINGS), roof * 1], .12)
        c.lay(band(-17, -7.4, c.x, .05) * roof * (c.y < 1.2) * .5, OLIVE * 1.15); c.lay(band(4.8, 11.6, c.x, .05) * roof * (c.y > -1.4) * .7, TIN); c.lay(band(-37, -30.5, c.x, .05) * step(8, 8.1, c.z) * .7, BRICK * 1.05); c.lay(band(-18, -8, c.x, .05) * side * (c.y > 0) * band(5, 9.1, c.z, .05) * .7, PALE * .96); c.lay(band(5, 13, c.x, .05) * side * band(4.2, 9, c.z, .05) * .6, OLIVE * 1.2)
        seams(c, [c.x - x for x in RINGS], None, .5, lit=.26); c.col = c.col * (1 + side * (.34 * np.exp(-((c.edge - .2) / .15) ** 2) * (c.z > 8) - .25 * step(2.6, 1.2, c.z)) + roof * .06)[:, None]
        for x, z, tone in (((5, 13), (4.2, 9), 1.), ((-18, -8), (5, 9.1), 1.), ((16.4, 19.2), (3, 8.9), .88), ((-29.6, -20.6), (5.8, 9.4), 1.06), ((-6.6, 3.8), (6, 9), 1.06)): panelled(c, c.x, c.z, x, z, side, tone, .44, .6, .14)
        for x, y, tone in (((4.8, 11.6), (-1.4, 3.9), 1.), ((-17, -7.4), (-4, 1.2), 1.), ((-5.6, 3), (-2.9, 2.2), 1.08), ((-26.6, -19), (-2.4, 2.6), .9), ((13.4, 14.2), (-3.9, 3.9), .8)): panelled(c, c.x, c.y, x, y, roof, tone, .34, .55)
        for x in (-15.4, -12.6, 7.2, 10.2): d = np.maximum(np.abs(c.x - x) - .85, np.abs(c.z - 7.3) - .7); c.lay(step(.34, .22, d) * side, PALE * .9); c.lay(step(.05, -.05, d) * side, DEPTH)
        grimed(c, .28, 61, .25); c.col = c.col * (.98 - .1 * side)[:, None]; bay(c, *RAMP)
        for x in (15.2, -4.4): c.lay(band(x, x + 2.2, c.x, .06) * (c.z > 4.8), ARMY, team=True)
        c.lay(band(-28.4, -18.6, c.x, .06) * band(5.6, 8.6, c.z + .09 * (c.x + 18), .06) * (np.abs(c.y) > 2), ARMY, team=True); skylight(c, hurt)
    v.add(HULL.sheets(), skin); cage(v, hurt)
    def ledge(c): main(c); grimed(c, .28, 61, .5); c.lay(.6 * step(.3, .1, c.edge) * (c.N[:, 2] > -.3), PALE * 1.05)
    for x, z, out in (((-19, 14.4), 4, .75), ((-16.4, 3.4), 9.05, .5)): w = np.interp(z, (4, 9.05), (5.25, 4.72)); v.add(solid([[(x[0], w - .6, z - .3), (x[0], w - .6, z + .3), (x[1], w - .6, z + .3), (x[1], w - .6, z - .3)], [(x[0] + 1.2, w + out, z - .22), (x[0] + 1.2, w + out, z + .22), (x[1] - 1.2, w + out, z + .22), (x[1] - 1.2, w + out, z - .22)]], .1), ledge, both=True, fine=.7)
    def gunner(c): c.lay(c.all, TIN * .8); bars(c, step(-50.9, -51.1, c.x), [c.y, c.z - 8.5], low=7, high=10, wide=.16, glass=GLOW, deep=rgb(104, 72, 68))
    v.add(body([(-49.6, 2.1, 8.5, 1.75, 1.8, 2, 2), (-51, 2.1, 8.5, 1.7, 1.75, 2, 2), (-52.2, 1.3, 8.5, 1.1, 1.1, 2, 2), (-52.6, .2, 8.5, .2, .2, 2, 2)], 6, 12), gunner)
    aerial(v, 11, 10.3, 1, 1.5); aerial(v, -9, 10.3, 1, 1.5, .8)
    def top(left):
        def paint(c, q):
            if c.LN[:, 2].mean() < 0: c.col = c.col * .86; return
            if left: mended(c, (-8, -2.8), (17, 21.4), BLUEISH, 14, .6, 1); mended(c, (-13.8, -10.4), (36.4, 40.6), BRICK, -11, .6, 3); mended(c, (2.4, 5.6), (7.4, 11), BROWN * .8, -6, .6, 2)
            else: mended(c, (-4.6, .6), (19.6, 23), BRICK, -9, .6, 6); mended(c, (-9.2, -5.6), (32.2, 35.4), BLUEISH, 17, .6, 7); mended(c, (2.6, 5), (9, 11.4), TIN * .8, 24, .55, 8)
            grimed(c, .1, 67 if left else 68, 0.); streak(c, 14.3, 4.5, 11, 1.5, .5); streak(c, 28.5, -3, 9, 1.4, .5) if left else streak(c, 28.5, -1, 15, 3, 1.25, 8)
        return paint
    def calm(c): coat(SAND * .76, SAND * .84, SAND * .68, .05, 9)(c); worn(c, PALE * .8, .2, .12, (.6, 1, 1), 11)
    flown = [winged(wing, calm, BROWN * .96, (6.5, 24, 43.6), (30.5,), None, .5, top(k), much=.05, dim=.9 if k else .97, joint=.42, tipped=44.2, rear=(.5, .6), rivets=False) for k in (True, False)]; stubs(v, WING, flown[0], (8, None), flown[1]) if fallen else wings(v, WING, flown[0], left, right, other=flown[1])
    v.add(tail.sheets, winged(tail, main, BROWN, (4, 15.6), (9.5,), None, .45, back=.34)); v.add(tail.sheets, winged(tail, cool, SAND, (4, 15.6), (9.5,), None, .45, back=.34), at=FLIP)
    def finned(c): winged(fins, main, BROWN, (1, 10.6), (5,), None, .45, back=.3, dim=FIN_LIGHT)(c); grimed(c, .22, 69, .5); claw(c, c.b - 5.6, c.a + 42.6, 4.7, WHITE * 1.5, .97)
    v.add(fins.sheets, finned, fin((0, 0, 10.05)))
    burnt = lambda c: (c.lay(c.all, rgb(98, 86, 66)), c.lay(step(.4, .7, cloud(c.P * V(.3, 1, 1), .5, 5, 2)) * .6, SOOT))
    for (at, back), one, two in zip(((ENGINES[0], (-1.4, .9)), (ENGINES[1], (-8.2, 1.1))), (main, cool), (other, burnt)):
        for s, paint in () if fallen else ((1, one), (-1, two)): engine(v, (at[0], s * at[1], at[2]), 2.45, back, lambda c, paint=paint: (paint(c), grimed(c, .3, 71, .5)), cone=TIN if paint is not burnt else rgb(60, 56, 50), tip=1.3, ring=rgb(70, 60, 46), pipes=2, slot=(.42, .25), tail=.06, edge=PALE)
    return v
