# The Tomahawk launcher: a broad carrier on tracks whose two arms reach out before its hull, and on it a turntable with the crew's box on the left, a radar on that, a wall against the blast, and the rail on the right that rises with the cruise missile.
# The game hides the missile when it has flown, and its fins with it.
from vehicles.humvee_parts import *

REPLACES, DAMAGED = 'avtomahawk', 'avtomahawk_d'
WHITE, NOSE = rgb(218, 224, 224), rgb(158, 163, 163)
ROAD = [(x, 1.64) for x in (-5.2, -2.1, 1, 4.1, 7.2, 10.3)]; IDLER, DRIVE = (12.95, 3.3, .5), (-7, 2.9, 1.05)          # the front run of the tracks is steep and tall: one sees it from above
AXIS, KNEE, FLIGHT = (-2.3, 1.3), (-7.2, -4.4, 8.1), (0, -3.9, 11.3)          # about which the top turns, about which the rail rises, and where the missile lies

def make(hurt=False):
    main, dark, side = coat(CREAM, CREAM * 1.07, SAND), coat(mix(OLIVE, SAND, .35), SAND, OLIVE * .85), coat(SAND * .95, SAND * 1.05, OLIVE); steel = coat(OLIVE, SAND * .9, OLIVE * .85); PLATED, WALL = CREAM * 1.2, OLIVE * 1.3
    v = Vehicle(main, ring=AXIS); v.look['side'] = .47; v.look['bright'] = 1.1; v.look['pitch'], v.look['track'] = 1.25, rgb(84, 81, 73)
    if hurt: v.fires = [(4, -.4, 7.4, 1.9), (-4.6, -.5, 12.7, 3.2), (-3.6, 6.3, 13.8, 1.3), (5.2, -.6, 5.2, 3.4), (-.6, 4, 10.8, 2.9), (-6.6, -5.5, 5, 3.8), (11.5, 6, 4.8, 2.4), (-6, -3.9, 11.6, 2), (-8.4, 4, 9, 2.7), (3, 7.6, 4, 2.4), (10.4, -5.4, 5, 2.3)]; v.holes = [(8.6, 1.9, 4.7, .75), (-1.6, 5, 10.9, .9), (10.9, -5.6, 4.9, .7)]

    # The carrier: a tub, the two arms with their tracks, the deck with its engine, two feet behind
    v.on('CHASSIS')
    def bow(c): main(c); ahead = step(.3, .6, c.N[:, 0]); c.lay(ahead * .85, PLATED); worn(c, IVORY * 1.14, seed=21, stain=.7); rivets(c, [(x, y, z) for x, z in ((9.15, 4.35), (9.9, 3.25)) for y in (-3.3, -1.1, 1.1, 3.3)], .24)
    def deck(c): dark(c); worn(c, seed=22); seam(c, step(.7, .9, c.N[:, 2]), c.x - 2.2, .1, .6)
    v.hull([(-8, 4.9), (-8, 1.6), (8.4, 1.6), (9.9, 2.9), (9.9, 3.6), (8.3, 4.95)], 4.1, bow); v.hull([(-8, 4.5), (4.6, 4.5), (4.6, 5.3), (3.9, 5.95), (-8, 5.95)], 4.3, deck)
    def arm(c):                                                        # pale plates with rivets in two rows, a let-in field before the army's one
        main(c); worn(c, IVORY * 1.12, seed=23, stain=.75, rub=.95); up = step(.7, .9, c.N[:, 2]); seam(c, up, c.x - 3.2); seam(c, up, c.x + 2.9); rivets(c, [(x, s * y, 5.05) for x in (-6.8, -4.9, -1.8, .2, 2, 4.4) for y in (4.25, 7.1) for s in (1, -1)] + [(x, s * 7.25, 5.05) for x in (6.3, 8.3) for s in (1, -1)], .24)
        d = rounded(c.x, np.abs(c.y), (9.75, 12.2, 4.35, 6.75), .2); c.lay(up * step(.05, -.05, d), OLIVE * .95); seam(c, up, d, .12, .8)
    v.hull([(-8.2, 4), (-8.2, 4.7), (-7.6, 5.05), (9.6, 5.05), (13.45, 4.42), (13.85, 4.22), (13.8, 4.05), (11, 4.15)], (3.7, 7.6), arm, both=True)
    def skirt(a, b, nose=0., **k):
        def plate(c): side(c); c.lay(c.all * .35, CREAM); worn(c, CREAM * 1.1, seed=24, stain=.7, runs=(1, 1, .5)); seam(c, 1, c.edge - .3, .08, .25); rivets(c, [(x, s * 7.6, 3.3) for x in np.arange(a + .6, b - .5 - nose, 1.25) for s in (1, -1)], .17); c.lay(step(.06, -.04, np.maximum(np.abs(c.z - 4.45 + np.abs(c.x - 8) * .69) - .5, np.abs(c.x - 8) - 1.62)) * (np.abs(c.N[:, 1]) > .7) * .8, UNDER); chevron(c, 8, 4.76, 2.9, 1.62, .62)
        v.hull([(a, 4.9), (a, 2.95), (b - nose, 2.95), (b - .2, 4.02), (b, 4.2), (b - nose * .9, 4.9)] if nose else [(a, 4.9), (a, 2.95), (b, 2.95), (b, 4.9)], (7.35, 7.64), plate, **k)
    skirt(-7.9, -2.95, both=not hurt); skirt(3.25, 13.6, 3.3, both=True); skirt(-2.8, 3.1, both=not hurt)
    if hurt: skirt(-2.8, 3.1, at=hinged((2.7, 7.5, 4.7), ('y', -9), ('x', 4))); skirt(-7.9, -2.95)          # one hangs on its front corner, and on the right two have gone
    v.wheel([(x, 5.7, z) for x, z in ROAD], 1.4, 2.9); v.wheel([(IDLER[0], 5.7, IDLER[1])], IDLER[2], 2.9); v.cog((DRIVE[0], 5.7, DRIVE[1]), 1.05, 2.9); v.track((), [(x, z, 1.4) for x, z in ROAD] + [IDLER, DRIVE], (3.95, 7.3), .22, 'bars')
    for _, sh, _ in v.tracks: on = sh.normal[:, 0] > .3; sh.normal[on] = unit(V(1, 0, .1))          # the front run looks down and would be black: it takes the light as an upright wall does
    def warm(c): dark(c); c.lies -= 1
    v.box((4.9, 7.7), (-1.6, 1.6), (4.8, 5.55), main); v.grille((5.2, 7.4), (-1.3, 1.3), 5.55, 6, lie='y')
    for y in (-2.6, 2.6): v.round([(-.3, .4), (.12, .4), (.2, .32), (.16, 0)], put((9.35, y, 4.2), turned(('y', -40))), lambda c: (c.lay(c.all, DARK), c.lay(step(.33, .3, np.hypot(c.b, c.c)), rgb(232, 229, 212), .2)), cols=10, w=.03)
    v.box((-9, -7.8), (-5.2, -1.3), (2.2, 5.2), steel); v.hatch((1.6, -2.6, 5.72), .95, .1); v.hull([(-7.9, 5.7), (-9.2, 5.7), (-9.4, 1.9), (-10.7, 1.5), (-10.7, 1), (-7.9, 1)], (5.6, 7.1), dark, both=True)
    v.round([(0, 3.9), (.3, 3.9), (.3, 0)], put((*AXIS, 5.9), UP), DARK, 24, fine=.4)
    v.round([(0, .3), (.14, .26), (.14, 0)], [put((-8.2, s * 4.6, 4.5), about('z', 180)) for s in (1, -1)], rgb(150, 50, 36), cols=8, w=0)
    v.on('HOUSECOLOR01')
    v.box((5.1, 9.4), (4.05, 7.15), (4.95, 5.25), army, both=True); v.box((-8.5, -7.9), (-.6, 5.3), (1.3, 5.3), bright(1.6), at=[put((0, 0, -.6), turned(('x', 6)))] if hurt else None)

    # On the turntable: the crew's box, the engine behind it, and the wall. The box is an armoured prow with one corner cut off: a tall dark wall, a hard black ledge on it, and above that a short pale plate that leans back
    v.on('TURRET', turns=True)
    plan = lambda z, front, cut, back, side, inner=.2: [(front, inner, z), (front, cut, z), (back, side, z), (-5.5, side, z), (-5.5, inner, z)]
    def prow(c): c.lay(c.all, camo(c, WALL, WALL * 1.12, WALL * .8, .3, 26)); worn(c, WALL * 1.6, seed=26, stain=.5, rub=.5, runs=(1, 1, .5)); seam(c, step(.6, .9, np.abs(c.N[:, 1])), rounded(c.x, c.z, (-3.6, -1.7, 6.9, 8.7), .3), .1, .7); c.bare = c.all * .5
    def crown(c):
        c.lay(c.all, camo(c, OLIVE * .82, OLIVE, OLIVE * .66, .2, 27)); ahead = step(.45, .6, c.N[:, 0]) * step(.3, .15, np.abs(c.N[:, 1])); up = step(.8, .95, c.N[:, 2]); c.lay(ahead, PLATED * 1.06); c.lay(up * .9, CREAM * .86); worn(c, IVORY * 1.14, seed=25, stain=.75)
        c.lay(ahead * step(.35, .65, cloud(c.P * V(1, .6, 1.4), .5, 29, 2)) * step(10, 10.8, c.z) * .7, EARTH); rivets(c, [(-.1, y, 10.55) for y in (.9, 2.2, 3.5, 4.8)] + [(-4.9, y, 10.9) for y in (1, 2.6, 4.2, 5.8)], .22); seam(c, up, c.x + 2.2); c.lay((1 - ahead) * (1 - up) * .85, OLIVE * .78); c.spared = .75 * ahead
    v.add(solid([plan(6.22, 1, 5.5, -1.2, 7.8), plan(6.6, 1.25, 5.7, -1, 8), plan(9.1, 1.25, 5.7, -1, 8)], .1), prow)
    v.add(solid([plan(9, 1.42, 5.8, -.95, 8.14, .1), plan(9.36, 1.42, 5.8, -.95, 8.14, .1)], .05), lambda c: (c.lay(c.all, DARK * .55), np.add(c.bare, 1, out=c.bare)))
    v.add(solid([plan(9.3, 1.15, 5.6, -1.1, 7.9), plan(10.9, -.45, 5.1, -2.1, 6.95)], .1), crown)
    v.hull([(-8.7, 6.4), (-5.2, 6.4), (-5.2, 10.2), (-8.5, 10.1), (-8.7, 9.9)], (.2, 7.7), dark)
    def warm_(c): steel(c); c.lay(c.all * .4, CREAM)
    v.grille((-8.2, -6), (1.1, 6.5), 10.15, 8, warm_, lie='y'); v.hatch((-3.9, 1.9, 10.85), .9, .15)
    # The wall against the blast: its front edge is a broad pale bow, the brightest thing on the whole vehicle beside the missile
    # Hit, it is still whole, but it has a dent and has burnt at its foot and along its top
    a = np.radians(np.linspace(0, 90, 7)); dent = lambda o, k: [(x - k * .75, z - k * .6) if i == 3 and hurt else (x, z) for i, (x, z) in enumerate(o)]; arc = [(4.2 - 5.6 * (1 - math.cos(t)), 8.1 + 4.5 * math.sin(t)) for t in a]; inner = [(3.55 - 4.95 * (1 - math.cos(t)), 8.1 + 4.1 * math.sin(t)) for t in a]; arc, inner = dent(arc, .5), dent(inner, .4)
    def wall(c): steel(c); c.col = c.col * .88; worn(c, CREAM, stain=.4); [seam(c, step(.6, .9, np.abs(c.N[:, 1])), c.x - x, .1, .6) for x in (-5.6, -2)]
    v.hull([(-9.1, 7.2), (3.8, 7.2), *[(x - .2, z - .1) for x, z in arc], (-9.1, 12.5)], (-.8, -.15), wall)
    def edge(c): c.lay(c.all, IVORY * 1.16); worn(c, IVORY * 1.2, seed=27, stain=.35); c.lay(step(.6, .9, np.abs(c.N[:, 1])) * .5, SAND); c.spared = .3 if hurt else 0; hurt and sooty(c, .75 * step(.42, .66, cloud(c.P * V(.5, 1, .5), .5, 28, 3)), BROWNED * .5)
    v.hull([(4.2, 7.1), *arc, (-9.2, 12.6), (-9.2, 12.2), *inner[::-1], (3.55, 7.1)], (-1, .08), edge, w=.08)
    v.hull([(-7.8, 6.4), (.5, 6.4), (.5, 7.3), (-7.8, 7.3)], (-3.3, .3), dark)                                        # the arm that bears the rail
    for s in (1, -1): v.box((-8.1, -6.2), (KNEE[1] - .25 + s * 1.35, KNEE[1] + .25 + s * 1.35), (6.6, 8.1), dark)
    with v.aerial(): v.tube([(-7.9, 7.1, 10), (-7.95, 7.1, 11.4), (-8.1, 7.1, 12.9), (-8.3, 7.1, 14.3)], [.13, .1, .07, .05], DARK, 3)
    v.on('HOUSECOLOR02', turns=True, lean=hinged((-1.5, 8, 9.7), ('x', 6), ('y', 6)) if hurt else None)
    def pod(c): army(c); out = step(.6, .9, c.N[:, 1]); [c.lay(out * step(.05, -.05, rounded(c.x, c.z, (-4, -1.9, z, z + .3), .12)), DARK) for z in (7.75, 8.3, 8.85)]; seam(c, step(.6, .9, c.N[:, 2]), c.y - 8.15, .1, .7)
    v.box((-4.5, -1.4), (7.6, 9.05), (7.2, 9.7), pod, w=.2)
    # The radar: a round dish with a shining ring, in a fork that stands on a foot. Hit, fork and dish tip about the foot, which stays on the roof
    v.on('TURRET', turns=True); v.round([(0, 1.15), (.3, 1.1), (.42, .8), (.42, 0)], put((-3, 5.6, 10.75), UP), steel, 14)
    v.on('RADAR', turns=True, lean=hinged((-3, 5.6, 11.2), ('x', -12), ('y', 8)) if hurt else None); eye = (-3, 5.6, 13.15); v.round([(0, .5), (.5, .5)], put((-3, 5.6, 10.95), UP), DARK, 8, fine=.5)
    v.hull([(-3.6, 11.3), (-2.4, 11.3), (-2.4, 11.65), (-3.6, 11.65)], (3.95, 7.25), steel)
    for s in (1, -1): v.hull([(-3.7, 11.3), (-2.3, 11.3), (-2.5, 13.3), (-3.5, 13.3)], (5.45 + s * 1.5, 5.75 + s * 1.5), steel)
    def dish(c):
        main(c); worn(c, IVORY * 1.1); q = np.hypot(c.b, c.c); front_ = step(.2, .4, c.a); c.lay(front_ * step(1.3, 1.24, q), IVORY * 1.22); c.lay(front_ * band(.94, 1.04, q, .04) * .8, DARK); c.lay(front_ * step(.6, .54, q), DARK * .7); c.lay(front_ * step(.3, .2, q), GLASS * 2.6 if not hurt else DARK, .2); c.spared = .55 * front_
        if hurt: sooty(c, .93 * step(.42, .62, cloud(c.P, .55, 33, 2) + .16 * (c.b < 0)), CHAR * 1.5); cracks(c, front_ * step(.96, .9, q), c.b, c.c, ((.25, .2, 1),), .09)
        c.lay(step(-1.2, -1.3, c.a) * step(.55, .5, q), DARK)
    v.round([(-1.35, 0), (-1.35, .7), (-.7, 1.2), (.9, 1.35), (1.2, 1.35), (1.2, 1.02), (.9, .9), (.72, 0)], put(eye, turned(('y', -6))), dish, 18, fine=1.3)

    # The rail that rises: a trough with lips, ribs, and cradles for the missile
    swing = [put(KNEE) @ put(turn=about('y', -q)) @ np.linalg.inv(put(KNEE)) for q in (35, 70)]
    v.on('TURRETEL', turns=True, poses=swing)
    def below(c):                                                      # its underside looks ahead when it has risen: shaded as if it did so now
        under = c.N[:, 2] < -.5; line(c, under, np.abs(c.y + 3.9) - 1.6, .12); c.P[under], c.N[under] = V(20, -4, 12), V(.9, 0, .44)
    def trough(c): c.lay(c.all, camo(c, OLIVE * .72, OLIVE * .82, OLIVE * .62, .16, 3, .8)); [line(c, step(.7, .9, np.abs(c.N[:, 2])), c.x - x) for x in (-9.5, -6, -2.5, 1, 3.6)]; below(c)
    v.hull([(-12.2, 8), (-11.6, 7.6), (4.6, 7.6), (5.25, 8), (5.25, 8.2), (-12.2, 8.2)], (-6.65, -1.1), trough); v.box((-12.1, 5.1), (-6.65, -6.3), (8.1, 8.65), trough); v.box((-12.1, 5.1), (-1.45, -1.1), (8.1, 8.65), trough)
    for x in (-8.6, -2.6, 3.4): v.add(solid([[(x + s, -3.9 + y, z) for y, z in ((1.9, 8.1), (1.45, 10.8), (1.12, 10.8), (.72, 10.2), (-.72, 10.2), (-1.12, 10.8), (-1.45, 10.8), (-1.9, 8.1))] for s in (-.45, .45)], .1), trough)

    # The missile, and its fins in the army's colour
    fly = put(FLIGHT); v.on('MISSILE', turns=True, extra=True, poses=swing)
    def skin(c):
        c.lay(c.all, camo(c, WHITE, WHITE * 1.05, WHITE * .93, .2, 8, .7)); [line(c, 1, c.a - x, .06, .35) for x in (-9.6, -6.4, -2.2, 2.9, 6.5)]; c.lay(step(10.35, 10.45, c.a), NOSE * 1.2); c.lay(step(-11.5, -11.6, c.a), DARK); c.lay(band(8.9, 9.5, c.a, .03) * .85, NOSE * .7)
    v.round([(-11.5, 0), (-11.5, .55), (-12.05, .8), (-12, .92), (-10.6, 1.05), (-9.8, 1.27), (9.6, 1.27), (10.9, 1.1), (11.8, .72), (12.3, .3), (12.4, 0)], fly, skin, 18, w=.08)
    v.box((-6.5, 5.5), (-.32, .32), (-1.45, -1.1), lambda c: c.lay(c.all, NOSE), at=[fly], w=.08)
    v.on('HOUSECOLOR03', turns=True, extra=True, poses=swing)
    def vane(c): army(c); c.col = c.col * np.where(c.N[:, 1] < -.1, 3, 1.3)[:, None]; c.bare = c.all
    for shape in ([(-11.7, .8), (-8.9, 1), (-9.6, 3.35), (-11.8, 3.35)], [(-3, 1), (2.5, 1), (-.9, 3.3), (-2.9, 3.3)]):                    # thin plates without a cut edge, which would glitter; each has its own light, and what looks up is bright
        for t in (45, 135, 225, 315):
            M = fly @ put(turn=about('x', t)); v.add(raised(solid([[(x, y, z) for x, z in shape] for y in (-.07, .07)], 0), .6 if t in (135, 315) else .25, M), vane, M)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.tomahawk(rank_finds.tomahawk(make(hurt), hurt), hurt)
