# The Comanche, America's gunship: slim, nearly black and all of flat slanted faces, two men behind each other under two stepped canopies of flat dark panes in thin pale frames, a broad box for each engine that gives it shoulders, a closed rotor in the tail below a high tail wing, a gun under the chin, short wings that carry rocket pods once they are bought.
from vehicles.heli_parts import *

REPLACES, DAMAGED = 'avcomanche', 'avcomanche_d'
MAST, FAN = (.04, -.1, 9.3), (-21.96, 0, 3.4)                # where the rotors turn
PODS = (4.55, 7.05)
NIGHT, DUSK, COAL = rgb(68, 76, 67), rgb(96, 104, 92), rgb(48, 55, 49)
RAW = rgb(150, 152, 144)
GOLD, IRON, GLEAM = rgb(236, 150, 92), rgb(104, 108, 102), rgb(226, 200, 188)

def facets(rows):
    """Along X: (x, and out of half width and height foot, edge, shoulder and roof)."""
    return solid([[(x, s * y, z) for s, r in ((1, q), (-1, q[::-1])) for y, z in r] for x, *q in rows], .12)

def make(hurt=False):
    main = coat(NIGHT, DUSK, COAL, .12); v = Craft(main, .5, ring=MAST[:2]); v.without += ['NVBUGGY_M']; v.look.update(side=.42)
    wall = lambda c, a=.55: step(a, a + .15, np.abs(c.N[:, 1])); tailwing = hinged((-25, 0, 9.3), ('x', 6), ('z', 5)) if hurt else None; wing = hinged((1.4, -2.5, 2.2), ('x', 4)) if hurt else put()
    def sheet(c): main(c); c.col = c.col * (1 + .1 * step(.6, .9, c.N[:, 2]))[:, None]; faded(c, DUSK * 1.15, .4); c.lay(.35 * np.exp(-(c.edge / .3) ** 2) * step(-.1, .3, c.N[:, 2]), DUSK * 1.35)
    def sooted(c):
        """The left engine has burnt, and a shell has gone through the tail."""
        if not hurt: return
        c.col = c.col * (1 - .18 * (1 - c.team))[:, None]
        for at, long, wide, side in (((-2.6, 2.6, 5.4), 12, 2.6, None), ((-11.6, -.8, 5.2), 8, 1.9, (0, -.5, .8)), ((13.6, 0, 3.2), 8, 1.9, None), ((4, 2.4, 3.6), 9, 1.5, (0, .8, .2)), ((-1, -2.6, 3.4), 9, 1.5, (0, -.8, 0))): smoke(c, at, long, wide, side=side)
        free = (1 - getattr(c, 'spared', 0)) * (1 - c.team); c.lay(.5 * free * step(.6, .72, cloud(c.P * V(.45, 1, 1.2), .6, 33, 3)), mix(DUSK, RAW, .5)); c.lay(.6 * free * step(.58, .72, cloud(c.P * V(.4, 1, 1), .5, 37, 3)), COAL * .5)          # blotched all over: scraped here, burnt there

    def scraped(c, at, r):
        """Where splinters have scraped the paint off."""
        d = np.linalg.norm((c.P - V(*at)) * V(.5, 1, 1), axis=1) / r; c.lay(step(1, .3, d + 1.2 * (cloud(c.P * V(.35, 1.3, 1.3), 1.2, 21, 3) - .5)) * .7, RAW)
    # The body: a sharp edge runs along both sides, below it everything slants inwards
    v.on('CHASSIS')
    def body(c):
        sheet(c); up, side = c.N[:, 2], wall(c); joints(c, c.x - 1.2, c.x + 7.2, c.x + 12.6, c.x + 14.9, c.x + 17, np.where((c.x < 12) & (c.x > 1.2), c.z - 1.6, 9)); tones(c, (1.2, -7.2, -12.6, -17.2), up > .5, .08)
        d = np.abs(outside(c.x + 3, c.z - 1.75, 3.2, .75, .2)); c.col = c.col * (1 - .5 * np.exp(-(d / .09) ** 2) * step(-.2, -.35, up))[:, None]          # the doors behind which its missiles hang
        mark = step(.05, -.05, star(c.x + 9.4, (c.z - 4.2) * 1.12, .95)) * step(.25, .4, np.abs(c.N[:, 1])) * step(-.1, .1, up); c.lay(mark, CREAM * 1.5); c.spared = mark * .7
        if hurt: scraped(c, (8.2, 1.9, 3.3), 2.6); scraped(c, (4, -2.2, 3.6), 2.2); torn(c, (4.6, 2.3, 3.7), (.1, .9, .4), [(-1.9, -.1), (-1, .6), (.2, .4), (1.3, .8), (1.7, -.2), (.5, -.9), (-.7, -.6)], ribs=.9, seed=17, raw=1.2, skin=RAW, lip=3); torn(c, (-.2, -2.5, 3.6), (0, -.9, .2), [(-2, 0), (-.8, .8), (.4, .4), (1.8, .7), (1.5, -.5), (.2, -.9), (-1.1, -.6)], ribs=.9, seed=19, raw=1.3, skin=RAW, lip=3); torn(c, (-15.2, .9, 3.4), (0, .9, .3), [(-1.2, .1), (-.3, .6), (1, .2), (.3, -.6)], ribs=.7, seed=27, raw=.9, skin=RAW)
        d = np.maximum(np.abs(c.y) - .45, np.abs(c.x + 9.2) - .8); c.lay(step(.7, .85, up) * step(.05, -.05, d), COAL * .5); c.lay(step(.7, .85, up) * band(.05, .2, d, .05), DUSK * 1.4)
        c.lay(band(-17.2, -14.7, c.x, .05) * step(-.3, -.2, up), ARMY, team=True)          # a band round the boom
        if hurt: torn(c, (-11.4, -.9, 5.2), (0, -.5, .8), [(-1.7, .1), (-.7, .75), (.5, .5), (1.6, .8), (1.2, -.5), (.1, -.35), (-.9, -.8)], ribs=.9, seed=6, raw=1.5, skin=RAW)
        sooted(c); c.lay(step(-7, -6.9, c.x) * step(-.03, .05, .55 * (6.85 - c.z) - 1.95 - c.x) * band(3.85, 6.72, c.z, .03) * step(1.4, 1.5, np.abs(c.y)), CHAR * .45, 1.)          # what one sees of it in the mouths of the engines
    v.add(facets([(14.55, (.3, 2.05), (.52, 2.45), (.42, 2.75), (.25, 2.9)), (13.9, (.45, 1.9), (.9, 2.45), (.7, 2.95), (.4, 3.15)), (12, (1, 1.35), (1.55, 2.55), (1.15, 3.55), (.6, 3.8)), (8, (1.5, .8), (2.25, 2.7), (1.5, 4.2), (.7, 4.6)), (3.5, (1.9, .55), (2.65, 2.8), (1.7, 5.3), (1, 6)), (1.2, (2, .5), (2.7, 2.9), (1.75, 5.9), (1.15, 6.8)),
                  (-7, (1.9, .55), (2.6, 3), (1.75, 5.9), (1.15, 6.9)), (-10, (1.35, 1.1), (2.05, 3.1), (1.35, 5.2), (.75, 6.1)), (-19.4, (.5, 1.9), (.8, 2.9), (.55, 3.8), (.3, 4.1))]), body)
    # Two canopies of flat panes, the one behind a step higher: dark glass in thin pale frames, and only in the steep windscreens a narrow band of sky
    def glass(c, x0, x1):
        """x0, x1: between which the windscreen leans."""
        up, ahead = c.N[:, 2], c.N[:, 0]; screen = step(.3, .42, ahead); t = np.clip((c.x - x1) / (x0 - x1), 0, 1); sky = mix(SHINE, GLEAM, .6); grain = cloud(c.P * V(.6, 1, 1), .8, 3, 3)
        c.lay(c.all, GLOOM * .55); c.lay(.2 * step(.3, .9, up) * (1 - screen), SHINE); c.lay((1 - screen) * band(-.16, .16, c.x - (x1 - 1) + 1.1 * (c.z - 5), .3) * .3, SHINE)          # a faint gleam in the panes beside and above
        c.lay(screen * (.1 + .9 * band(.54, .76, t, .1)), sky * 1.15); c.rough = c.all * .45; c.bare = c.all
        frame = np.max([step(.12, .07, c.edge), step(.09, .05, np.abs(c.x - (x1 - 2.1))) * (x1 < 7), step(1.9, 1.7, c.x)], 0)
        if hurt:
            c.col = c.col * .8; c.lay(.5 * step(.4, .65, grain), SOOT * 1.3); c.rough = c.all * .85          # dull, scratched, and on the left burnt out
            gone = np.maximum(step(.1, .3, c.N[:, 1]) * step(7.4, 7.2, c.x), screen * step(-.1, .1, c.N[:, 1] + .05) * (x1 > 7)) * step(.3, .42, grain + .5 * step(0, .5, c.edge) - .1); c.lay(gone, CHAR)
            cracks(c, step(0, .2, -c.N[:, 1]) * (x1 > 7) * (1 - screen), c.x, c.z * 1.2, 9.2, 5.5, 2, 6); cracks(c, screen * (x1 < 7), c.y, c.z * 1.2, -.35, 7.3, 1.5, 9)
        c.lay(frame, DUSK * (.9 if hurt else 1.15)); c.rough = c.rough + (.8 - c.rough) * frame
    def panes(*rows): return solid([[(x, s * y, z) for s, r in ((1, q), (-1, q[::-1])) for y, z in r] for x, *q in rows], .09)
    v.add(panes((11.6, (1, 3.35), (.72, 3.62), (.38, 3.78)), (9.8, (1.38, 3.75), (1.1, 4.85), (.66, 5.2)), (6.6, (1.62, 4.3), (1.27, 5.05), (.74, 5.4))), lambda c: glass(c, 11.6, 9.8), fine=1.3)
    v.add(panes((7.3, (1.6, 4.2), (1.25, 4.95), (.74, 5.2)), (5.8, (1.72, 4.55), (1.36, 6.2), (.76, 6.8)), (3.2, (1.8, 4.95), (1.38, 6.5), (.78, 7)), (1, (1.82, 5.2), (1.36, 6.5), (.72, 7.02))), lambda c: glass(c, 7.3, 5.8), fine=1.3)
    # On the nose, low in front, the one bright pane: its eye. Below it, in a thick round head, hangs the gun
    v.hull([(12.2, 3.5), (12.3, 4.05), (13.2, 3.9), (13.7, 3.3), (13.5, 3)], .62, lambda c: (sheet(c), c.lay(step(.35, .6, c.N[:, 0]) * step(.1, .16, c.edge), mix(SHINE, GLEAM, .5) * (.7 if hurt else 1.6)), np.copyto(c.bare, step(.35, .6, c.N[:, 0]))))
    def ball(c): c.lay(c.all, NIGHT * 1.05); c.lay(step(.3, .8, c.N[:, 2]) * .5, DUSK * 1.2); joints(c, c.a - .42, wide=.1); c.lay(.35 * step(.1, .5, c.N[:, 0]) * step(-.2, .3, c.N[:, 2]), DUSK * 1.2); sooted(c)
    v.round([(-1.12, 0), (-1.05, .5), (-.78, .95), (-.3, 1.22), (.25, 1.25), (.62, 1.05), (.9, .8)], put((13.45, 0, 1.62), UP), ball, 14, w=0)
    v.hull([(13.6, .42), (13.7, 1.45), (14.75, 1.35), (15.1, 1.05), (14.95, .45)], .5, COAL * 1.15)
    def barrel(c): c.lay(c.all, IRON * 1.1); c.lay(band(.95, 1.25, c.a, .05), COAL * .7); c.lay(step(2.5, 2.9, c.a) * .6, CHAR)
    v.gun((14.3, 0, .84), (17.5, 0, .7), [(0, .42), (.3, .42), (.33, .31), (.8, .31), (.82, .41), (1, .41)], barrel, cols=10)

    # An engine in a broad box to each side, with a hard step behind and before: these are its shoulders. Its mouth is cut off aslant, so that one looks down into it, and only its upper lip is pale
    def box(x, k=1.): return [(x0 + lean * (6.85 - z), y, z) for (x0, lean), (y, z) in zip([x] * 6, [(1.5, 6.8), (2.95, 6.62), (1.9 + 2.15 * k, 5.45), (1.9 + 1.95 * k, 4.3), (2.5, 3.8), (1.5, 3.8)])]
    def engine(c, s=1):
        sheet(c); up, back = c.N[:, 2], step(-.5, -.7, c.N[:, 0]); side = step(.6, .75, np.abs(c.N[:, 1])) * (1 - back); joints(c, np.where(back < .5, c.x + 5.3, 9), np.where(side > .5, c.z - 4.72, 9)); c.lay(.5 * step(.25, .5, up) * step(.95, .8, up), DUSK * 1.15)
        d = np.abs(outside(c.x + 4, np.abs(c.y) - 2.7, 1.9, .32, .1)); c.col = c.col * (1 - .5 * np.exp(-(d / .08) ** 2) * step(.9, .95, up))[:, None]; c.lay(back * step(.16, .24, c.edge), CHAR)
        mark = step(.05, -.05, wings((c.x + 4.3) / .62, ((c.z - 5.45) * 1.37 - .84) / .62)) * step(.3, .4, up) * step(.5, .6, np.abs(c.N[:, 1])) * (not (hurt and s > 0)); c.lay(mark, CREAM * 1.7); c.spared = mark * .7
        if hurt and s > 0: torn(c, (-4, 3.5, 5.9), (0, .8, .6), [(-1.9, .1), (-.9, .8), (.3, .5), (1.6, .9), (1.3, -.5), (.1, -.9), (-1.1, -.6)], ribs=.8, seed=12, raw=1.3, skin=RAW, lip=1)
        sooted(c)
    for s in (1, -1):
        rows = [[(x, s * y, z) for x, y, z in box(*q)] for q in (((-7.9, -.25), .8), ((-7.3, -.25), 1.), ((-1.95, .55), 1.))]
        v.add(loft(rows, range(6), (True, False)), lambda c, s=s: engine(c, s)); way = V(-1, 0, -.15); rim, hole = mouth(rows[-1], .2, 1.9, way)
        v.add(rim, lambda c: (c.lay(c.all, COAL * .8), c.lay(step(6.1, 6.3, c.z), DUSK * (1.3 if hurt else 2.4)))); v.add(hole, lambda c: (c.lay(c.all, CHAR * .45, 1.), np.copyto(c.bare, c.all)), fine=.5)

    # Short wings. Their tips have the army's colour
    def stub(c):
        sheet(c); y = np.abs(c.L[:, 1]); joints(c, y - 4.6, np.where(c.N[:, 2] > .5, c.a - .75, 9)); c.lay(step(5.7, 5.8, y), ARMY, team=True); c.lay(band(5.48, 5.7, y, .04), COAL * .6)
        if hurt: torn(c, (1.2, 4.5, 2.5), (0, 0, 1), [(-1, .2), (-.1, 1.1), (1, .5), (.5, -.7), (-.5, -1.2)], ribs=.8, seed=51, raw=1.1, skin=RAW); torn(c, (1.4, -3.7, 2.5), (0, 0, 1), [(-.9, .4), (.2, .8), (.9, -.2), (.1, -1.1), (-.7, -.6)], ribs=.8, seed=53, raw=1, skin=RAW)
        sooted(c)
    for s in (1, -1): v.hull([(-.1, 2.2), (.5, 2.5), (2.2, 2.5), (2.95, 2.3), (2.3, 2.08), (.4, 2.05)], (2.2, 7.85) if s > 0 else (-7.85, -2.2), stub, at=wing if s < 0 else None)

    # The tail: a plate with the closed rotor in it, a fin that leans back, its front edge in the army's colour
    def stern(c): sheet(c); q = np.hypot(c.x - FAN[0], c.z - FAN[2]); c.lay(band(2.3, 2.62, q, .05) * wall(c), DUSK * 1.5); joints(c, np.where(q > 2.7, np.abs(c.x - FAN[0]) - 1.2, 9) + 9 * (c.z > 3.4)); sooted(c)
    duct(v, [(3.2, .7), (3.2, -1.3), (2.3, -2.95), (-2, -2.95), (-4.55, -1), (-3.05, 2.9), (-2.1, 3.3), (.7, 3.3), (2, 2.5)], FAN, 2.3, 1.1, stern, lambda c: (c.lay(c.all, COAL * .75), c.lay(.5 * step(.2, .8, c.N[:, 2]), DUSK)))
    def finned(c): sheet(c); front = (c.x + 20.2) * .76 + (c.z - 5.6) * .65; c.lay(step(-1.75, -1.65, front), ARMY, team=True); sooted(c)
    v.hull([(-20.2, 5.6), (-23.5, 9.45), (-26.2, 9.45), (-25.1, 5.2), (-24.3, 5.9), (-22, 6.15)], .26, finned); v.box((-20.4, -19), (-.14, .14), (3.2, 3.6), COAL * .8); v.tube([(FAN[0], -.3, 3.4), (FAN[0] + 2.4, -.3, 3.4)], .11, COAL * .7)          # one arm holds its rotor

    # In the army's colour: the housing below the mast, and the tail wing
    v.on('HOUSECOLOR01')
    def mast(c): army(c); d = np.maximum(np.abs(c.x + 2) - 1.3, np.abs(c.y) - .45); joints(c, np.where(c.N[:, 2] > .8, d, 9), np.where(wall(c) > .5, c.x - .4, 9), np.where(wall(c) > .5, c.x + 3.4, 9)); ahead = step(.55, .7, c.N[:, 0]); c.lay(ahead * step(.2, .3, c.edge), CHAR); sooted(c)
    v.stack([(3.1, .6), (1.7, 1.35), (-3.8, 1.35), (-5.6, .6), (-5.6, -.6), (-3.8, -1.35), (1.7, -1.35), (3.1, -.6)], [(6.6, 0), (7.6, .08), (8.5, .42)], mast)
    def plane(c): army(c); joints(c, np.where(np.abs(c.b) < 4.4, c.a + 25.5, 9), np.abs(c.b) - 4.4); sooted(c)
    v.stack([(-23.9, .9), (-24.4, 4.95), (-26, 4.95), (-26.25, .9), (-26.25, -.9), (-26, -4.95), (-24.4, -4.95), (-23.9, -.9)] if not hurt else [(-23.9, .9), (-24.4, 4.95), (-26, 4.95), (-26.25, .9), (-26.25, -.9), (-26.1, -3.7), (-25.5, -4.1), (-25.1, -3.3), (-24.5, -4.5), (-24.2, -4), (-23.9, -.9)], [(9.33, .08), (9.5, 0), (9.62, .08)], plane, at=tailwing)

    # Rocket pods, which one sees once they are bought: dark steel tubes, in whose holes bright tips stand
    v.on('MISSILEUPGRADE')
    def pod(c):
        c.lay(c.all, IRON * .72); faded(c, DUSK * 1.1, .4); joints(c, c.a - .1, c.a - 2.4); q = np.hypot(c.b, c.c); c.lay(step(3.5, 3.55, c.a), IRON * .5); c.lay(band(3.5, 3.62, c.a, .03) + band(4.15, 4.3, c.a, .04) * step(.5, .6, q), IRON * .95)
        a = np.arctan2(c.c, c.b) * 2.5 / np.pi; i = np.round(a) % 5; k = np.minimum(np.hypot((a - np.round(a)) * np.pi / 2.5 * q, q - .41), q); on = step(4.25, 4.28, c.a); c.lay(on, IRON * .55); c.lay(on * step(.21, .17, k), CHAR); full = np.where(q < .2, 1, (i != 2) * (1 - hurt * ((i == 0) | (i == 3)))); c.lay(on * full * step(.16, .11, k), CREAM * 2.6); c.bare = np.maximum(c.bare, on); c.lay(step(-1.15, -1.19, c.a), CHAR)          # in the holes the tips of the rockets; one has gone already
    for s in (1, -1): v.round([(-1.2, 0), (-1.2, .55), (-.8, .73), (1.5, .73), (3.8, .73), (4.3, .64), (4.3, 0)], [(wing if s < 0 else put()) @ put((0, s * y, 1.06)) for y in PODS], pod, 14, w=.05); v.box((.3, 2.5), (-.13, .13), (1.6, 2.15), COAL, w=.03, at=[(wing if s < 0 else put()) @ put((0, s * y, 0)) for y in PODS], fine=.5)

    # Four broad short blades in the tail, and a pale hub: with so few one looks through the ring. The game turns them by 36 degrees a frame
    v.on('PROPELLER02', turns=True); v.round([(-.5, 0), (-.45, .5), (.35, .56), (.55, .38), (.62, 0)], put(FAN, LEFT), lambda c: (c.lay(c.all, rgb(206, 202, 190)), c.lay(step(.2, .14, np.hypot(c.b, c.c)), COAL), joints(c, np.hypot(c.b, c.c) - .4, wide=.06)), 10, w=.05)
    w = Wing([(.4, .36, -.36, 0, .14), (2.1, .56, -.56, 0, .09)], Wing.FLAT); v.add(w.sheets, lambda c: (c.lay(c.all, rgb(116, 116, 108)), c.lay(step(1.75, 1.85, c.b), rgb(78, 80, 76))), [put(FAN) @ put((0, 0, 0), turned(('y', 14), ('x', 90), ('y', 90 * k + 20))) for k in range(4)], fine=.6)
    def root(c, far): c.lay(c.all, BLADE * .82); c.lay(step(-.4, -.25, c.b - far + .3 * (cloud(c.L, 2.5, 5, 1) - .5)) * hurt, NAKED * .7)
    def cap(c):
        q = np.hypot(c.b, c.c); c.lay(c.all, NIGHT * 1.15); faded(c, DUSK * 1.2, .5); c.lay(step(1.5, .9, q) * .5, DUSK * 1.15); joints(c, q - 1.55, np.where(q > 1.55, ((np.arctan2(c.c, c.b) / (np.pi * .4)) % 1 - .5) * q * 1.2, 9)); c.lay(step(.02, -.1, c.a), COAL)
        if hurt: c.col = c.col * .7; c.lay(.8 * step(.4, .62, cloud(c.P, .5, 91, 2)), CHAR * 1.6)
    v.on('PROPELLER01', turns=True); M = put(MAST, turned(('y', 4.5))); head(v, M, [(-.4, 0), (-.4, 1.5), (-.2, 2.15), (.05, 2.25), (.3, 1.7), (.47, .8), (.5, 0)], 5, (7.6, 4, 5.8, 3.4, 6.6) if hurt else 6.2, 1.15, 27, -1, root, cap, IRON * .55, 15)
    v.round([(-1.2, .55), (-.1, .55)], M @ put((0, 0, 0), UP), IRON * .6, 8)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.comanche(rank_finds.comanche(make(hurt), hurt), hurt)
