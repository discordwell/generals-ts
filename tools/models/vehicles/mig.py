# The MiG, China's fighter: cream white, a broad delta wing behind small wings beside its cockpit, a black nose, two intakes side by side below, and twin fins on booms. In the army's colour the strip along its back, the stars on its wings and both rudders.
from vehicles.helix_parts import *

REPLACES, DAMAGED = 'nvmig', 'nvmig_d'
CREAMY, CHALK, TAN = rgb(206, 200, 172), rgb(224, 220, 201), rgb(178, 169, 132); NIGHT, BRASSY, LEMON = rgb(26, 32, 42), rgb(188, 168, 122), rgb(240, 206, 36)
WING = [(1.3, 3.5, -11.3, 2.42, .6), (4, .46, -11.2, 2.4, .42), (10.55, -6.95, -10.25, 2.33, .2), (11.58, -8.1, -10.1, 2.32, .14)]
CANARD = [(1.1, 10.5, 4.25, 3.02, .34), (6.15, 4.95, 3.55, 3, .14)]
FIN = [(0, -7.4, -14.9, 0, .42), (4.35, -12.7, -15.7, 0, .2)]; BELOW = [(0, -7.9, -12.3, 0, .3), (2, -9.6, -11.1, 0, .12)]

def lips(c, ways, deep=.34, wide=.08, pale=.55):
    """Joints between plates that have been flown for years: a dark line, and beside it an edge that is rubbed white."""
    for d in ways: c.lay(pale * step(.13, .05, np.abs(d - .17)) * step(.3, .5, cloud(c.P, .5, 33, 2)), CHALK * 1.06); c.col = c.col * (1 - deep * np.exp(-(d / wide) ** 2))[:, None]

def make(hurt=False, nuke=False):
    paint = used(coat(CREAMY, CHALK, TAN, .1), CHALK * 1.08, .3, .2, (.3, 1, 1))
    def main(c):
        paint(c); c.lay(.5 * step(.5, .68, cloud(c.P * V(.16, 1.2, .8), .9, 23, 3)), rgb(178, 164, 112))          # oil and dust, drawn back by the wind
        if hurt:                                                         # the hit one is as cream as ever, with rust and soot in blotches upon it, most of them behind: one even brown would melt into sand and road
            k = cloud(c.P * V(.3, 1, .8), .75, 29, 4) + .014 * np.clip(-3 - c.x, -9, 7); fine = cloud(c.P * V(.4, 1.3, 1), 1.9, 12, 3) - .5; c.lay(.62 * step(.46, .64, k + .3 * fine), rgb(140, 106, 44)); c.lay(.84 * step(.55, .66, k + .45 * fine), rgb(56, 39, 20))
    v = Heavy(main); v.on('CHASSIS')
    if hurt:          # a shell has gone through his back into the left engine, one through the right wing behind its middle, and the tip of that wing and of the right fin are gone
        v.blazes = [((-2.2, 1, 3.4), .9, (-1, .05, -.06), 9), ((-5.6, -6.2, 2.4), .9, (-1, .06, 0), 6), ((-13, -4, 6), 1.3, (-1, 0, -.3), 3)]; v.grime = .25
        v.wounds = [((-4.3, -6.1, 2.4), 1.7, (1, .35, 0), 1.3, 1.35), ((-1.9, 1.2, 3.3), 1.3, (1, .3, 0), 1.6), ((-7.2, 4.9, 2.4), 1.2, (.5, 1, 0), 1.4), ((6.3, -3.1, 3), .75, (.6, 1, 0), 1.4), ((-10.1, -9.9, 2.3), .7, (1, .6, 0), 1.3), ((5.2, .6, 3.6), .5, (1, .4, 0), 1.4)]
    grey = coat(rgb(176, 176, 164), rgb(196, 196, 184), rgb(150, 150, 138), .2)

    # A slim nose that widens into the back with both engines. Behind the small wings that back is ribbed, and grey from heat
    def skin(c):
        main(c); up, y = c.N[:, 2], np.abs(c.y); cone = step(15.2, 15.3, c.x); c.lay((c.x > 11.9) * step(.62, .5, y / np.interp(c.x, (11.9, 15.3), (.74, .46))) * step(.1, .3, up), rgb(15, 16, 14), .6); c.lay(cone, NIGHT, .45); joint(c, c.x - 15.25, wide=.07)
        back = step(3.3, 3, c.x) * step(.1, .35, up); t = (c.x - .2) / 1.3 % 1; c.lay(.5 * back, rgb(158, 152, 132)); c.lay(.34 * back * step(.42, .6, cloud(c.P * V(.2, 1, 1), .8, 37, 2)), rgb(112, 98, 66)); c.lay(.8 * back * band(.84, .97, t, .05), CHALK * 1.08); c.col = c.col * (1 - .5 * back * band(-.02, .1, np.minimum(t, 1 - t), .04))[:, None]
        for s in (1, -1): d = window(c.x, c.y * s, (-5.7, -4.8), (1.05, 1.45), .05); c.lay(step(.12, .05, d) * (up > .2), rgb(60, 56, 46)); c.lay(step(.02, -.04, d) * (up > .2), WHITE)
        lips(c, [c.x - x for x in (6.3, 3.2)]); c.lay(step(-9.8, -9.95, c.x), rgb(44, 46, 50))
        for s in (1, -1):                                                # a black inlet, and the two small marks beside the cockpit: orange, and blue points ahead of it
            for x, z in (((4.9, 5.9), (.75, 1.3)), ((7.6, 7.95), (1.08, 1.3)), ((11.9, 12.15), (.72, .9))): c.lay(step(.07, -.07, window(c.x, c.y * s, x, z, .05)) * (up > .1), BLACK)
            c.lay(step(.05, -.05, window(c.x, c.y * s, (8.5, 9.5), (1.1, 1.36), .03)) * (up > .1), rgb(226, 120, 36)); c.lay(step(.05, -.05, window(c.x, c.y * s, (9.85, 10.5), (1.04 - .2 * 0, 1.32), .03)) * (up > .1) * band(.1, .62, (c.x - 9.85 + .5 * np.abs(c.y * s - 1.18)) / .33 % 1, .08), rgb(64, 128, 214))
        if nuke: c.lay(band(12.9, 15, c.x, .04) * (c.x < 15.2), LEMON); c.lay(band(13.5, 14.3, c.x, .04), BLACK)
    hull = [(17.25, .03, 2.5, .03, .03, 2, 2), (15.3, .44, 2.56, .42, .38, 2, 2), (12, .98, 2.72, .8, .62, 2.1, 2.2), (9, 1.42, 2.72, 1., .6, 2.2, 3), (5, 1.62, 2.55, .98, .6, 2.3, 3), (-2, 1.66, 2.4, .9, .6, 2.4, 3), (-9, 1.62, 2.1, 1., 1.05, 2.6, 2.6), (-12, 1.5, 1.72, .82, .82, 2.8, 2.8)]
    v.add(body(hull, 17, 16), skin)
    for s in (1, -1): nozzle(v, put((-11.7, s * .77, 1.68), AFT), .76, .95, .9, BRASSY * 1.1, leaves=10, glow=.6, deep=1.5, cols=14)
    # Behind the cockpit his back is high and narrow, and runs out to the tail
    v.on('HOUSECOLOR01')
    def hump(c):                                                         # along it a strip in the army's colour, pointed at the end
        main(c); plates(c, [c.x - 6.3], .3, .09); on = step(.03, -.03, np.abs(c.y) - np.interp(c.x, (-11.2, -3, 4.6), (.1, .74, .88))) * step(4.66, 4.6, c.x); c.lay(step(4.9, 4.84, c.x) * step(4.6, 4.66, c.x), NIGHT); c.lay(on, ARMY, team=True)
    v.add(body([(8.6, .7, 3.3, .9, .2, 2.2, 2), (7.9, .8, 3.3, 1.45, .2, 2.2, 2), (6.5, .86, 3.25, 1.1, .2, 2.4, 2), (4.4, .9, 3.1, .68, .2, 2.6, 2), (0, .86, 3.02, .5, .2, 2.6, 2), (-4, .76, 2.96, .46, .2, 2.5, 2), (-8.6, .52, 2.85, .36, .2, 2.2, 2), (-11.3, .1, 2.65, .1, .1, 2, 2)], 15, 14), hump); v.on('CHASSIS')
    # Below it a box with two intakes, whose mouths are cut back
    def box(c): grey(c); plates(c, [c.x - x for x in (3.4, .2, -3.4, -7)], .3, .09); louvres(c, c.x, c.z, (4.6, 5.6), (.95, 2.1), 5, np.abs(c.N[:, 1]) > .7, rgb(150, 150, 140), STEEL * .5); c.lay(.8 * (c.N[:, 2] < -.8), rgb(168, 170, 160))
    def ring(x, w, lo, hi, rake=0.): q = oval(w, (hi - lo) / 2, (hi - lo) / 2, 7, 5, 16); return np.c_[x + rake * q[:, 1] / (hi - lo), q + V(0, (hi + lo) / 2)]
    front = ring(7.3, 1.62, .5, 2.5, 3); v.add(loft([front, ring(4.8, 1.66, .45, 2.45), ring(-4, 1.66, .45, 2.3), ring(-9.5, 1.6, .7, 2.2), ring(-11.6, 1.45, 1, 2)], ends=(False, True)), box)
    rim, inside = mouth(front, .1, 2.4); v.add(rim, CHALK); v.add(inside, hollow((7.3, 0, 1.5), colour=GREY * .3)); v.hull([(9.1, 2.4), (6, .52), (4.6, .52), (4.6, 2.4)], .12, grey, w=.04)

    FIN_UP = fin((0, 3.45, 2.3), 13)
    wing, small, up, low = Wing(WING), Wing(CANARD), Wing(FIN), Wing(BELOW)
    def tips(c, far, wide): c.lay(step(wide + .05, wide - .05, far), NIGHT); nuke and c.lay(step(wide + .05, wide - .05, far) * band(.2, .75, (c.x * .8 + far) / 1.5 % 1, .06), LEMON * 1.1)
    def scorched(c, x, y, on): return on * (step(.1, .7, (.4 * x - y) / 1.8 + .9 * (cloud(c.P, .9, 73, 2) - .5)) if hurt and c.y.mean() < 0 else 0)          # a third of a mark on the wing that is hit
    def starred(c, x, y): d = star(y, x, 1.75); on = c.N[:, 2] > .2; c.lay(on * step(.16, .08, d), NIGHT); c.lay(on * step(.03, -.05, d), ARMY, team=True); c.spared = .9 * on * step(.3, .1, d); burnt = scorched(c, x, y, on * step(.1, 0, d)); c.col = c.col * (1 - .45 * burnt)[:, None]
    def sign_of(c, x, y, r): q, t = np.hypot(x, y) / r, np.degrees(np.arctan2(y, x)) % 120; return np.maximum(step(.19, .14, q), band(.28, .9, q, .03) * step(31, 27, np.abs(t - 60)))
    def sign(c, x, y):
        q = np.hypot(x, y); on = c.N[:, 2] > .2; c.lay(on * step(1.85, 1.75, q), LEMON); c.lay(on * step(1.58, 1.5, q), BLACK); c.lay(on * sign_of(c, x, y, 1.56), ARMY, team=True); c.spared = .9 * on * step(2, 1.8, q); burnt = scorched(c, x, y, on * step(1.9, 1.8, q)); c.col = c.col * (1 - .45 * burnt)[:, None]
    END = 10.75; cut = np.array(WING); far = [np.interp(END, cut[:, 0], cut[:, k]) for k in range(1, 5)]; hit_wing = Wing(WING[:-1] + [(END, *far)], bite=[(9.3, 0), (9.7, .9), (10.1, .5), (10.5, 1.3), (END, .9)], edge=[(10.1, 0), (10.45, .35), (END, 1)]); hit_fin = Wing(FIN, bite=[(2.3, 0), (2.9, 1.1), (3.4, .7), (3.9, 1.6), (4.35, 1.9)], edge=[(3.6, 0), (4.35, 1)])
    def skinned(c): main(c); c.col = c.col * .83          # a flat plate sees all of the sky, and would be paler than the body
    def winged(c):
        skinned(c); y = np.abs(c.y); d, root, flap = wing.lead(c), wing.root(c), c.x + 9.2; streak = cloud(c.P * V(.3, 1, 1), .8, 21, 2); c.lay(.8 * step(.75, .55, d), CHALK * .98)
        c.lay(.75 * step(2.4, .2, root + 1.2 * (streak - .5)) * step(.36, .6, streak), rgb(168, 138, 70)); c.lay(.6 * np.exp(-(np.maximum(flap - .1, 0) / .9) ** 2) * (flap > 0) * step(.42, .6, cloud(c.P * V(.5, 1, 1), .9, 27, 2)), rgb(160, 128, 62)); c.lay(.5 * step(-.1, -.3, flap) * step(.5, .66, streak), rgb(166, 140, 80))
        lips(c, [np.where(c.x < -9, 9, y - 4.2), np.where(c.x < -9, 9, y - 7.1), np.where((y < 7.1) & (c.x > -9), c.x + 5.6, 9), np.where((y > 2.4) & (y < 7.1) & (c.x > -5.6), c.x + 2.3, 9), d - 1.1])
        on = (y > 3.9) & (y < 10.5) & (c.N[:, 2] > 0); c.lay(on * band(.16, .34, flap, .05), CHALK * 1.05); c.lay(on * step(.13, .06, np.abs(flap)), rgb(30, 30, 26)); c.lay(on * step(-.1, -.2, flap) * step(.11, .04, np.abs(y - 6.9)), rgb(60, 58, 46))          # the line before the flaps, with its hinges
        for at in (4.9, 6.6, 9.4): q = window(c.x, y, (-9.5, -9), (at - .3, at + .3), .05); c.lay(on * step(.1, .03, q), rgb(34, 32, 24)); c.lay(on * step(-.02, -.08, q), rgb(126, 108, 48))
        tips(c, wing.tip(c), 1.05); (sign if nuke else starred)(c, c.x + 7.3, np.abs(c.y) - 8.5)
    if hurt:
        v.add(wing.sheets, winged); v.add(hit_wing.sheets, lambda c: (winged(c), ragged(c, np.minimum(hit_wing.torn(c), END - c.b), .55, .07)), FLIP)
    else: v.add(wing.sheets, winged, both=True)
    def canard(c): skinned(c); c.lay(.8 * step(.5, .35, small.lead(c)), CHALK * .98); lips(c, [small.trail(c) - .75, c.b - 3.4]); c.lay(.6 * step(1.5, .1, small.root(c)) * step(.4, .6, cloud(c.P * V(.4, 1, 1), .8, 22, 2)), rgb(168, 138, 70)); nuke and tips(c, 6.15 - c.b, .7)
    v.add(small.sheets, canard, both=True)
    for s in (1, -1):                                                    # both fins stand on a boom that reaches far back
        v.add(body([(-6.6, .05, 2.45, .05, .05, 2, 2), (-8.4, .34, 2.4, .3, .3, 2, 2), (-14, .36, 2.35, .32, .3, 2, 2), (-15.6, .2, 2.35, .16, .16, 2, 2)], 7, 8), lambda c: (main(c), c.lay(step(-15, -15.2, c.x), IRON)), put((0, s * 3.45, 0)))
        F = FIN_UP
        def side(c):
            main(c); c.col = c.col * (1.05 + .4 * step(.2, .7, c.N[:, 1]))[:, None]; c.lay(step(.6, .5, up.tip(c)), NIGHT); d = up.trail(c); lips(c, [d - 3.4, c.b - 3.5]); on = step(1.7, 1.6, d) * step(.55, .65, up.tip(c)); c.lay(on, ARMY, team=True); joint(c, d - 1.75, wide=.07)
            x, y = c.a + 12.25, c.b - 2.2; mark_ = step(.04, -.04, star(y, x, .98)) if not nuke else sign_of(c, y, x, 1.05); c.lay(mark_, rgb(24, 28, 52) if not nuke else RED * .95); c.spared = .8 * mark_
        skin_ = (hit_fin.sheets, lambda c: (side(c), ragged(c, hit_fin.torn(c), .5, .07))) if hurt and s < 0 else (up.sheets, side); v.add(lifted(skin_[0], .55, -.5, F), skin_[1], F if s > 0 else FLIP @ F)
        if not (hurt and s < 0): v.tube([(-13.4, 3.1, .12), (-15.3, 3.1, .06), (-15.95, 3.1, 0)], .11, CHALK, 5, at=F if s > 0 else FLIP @ F)          # a pale rod that sticks out behind
        v.add(low.sheets, grey, (lambda M: M if s > 0 else FLIP @ M)(put((0, 3.45, 2.3), turned(('x', -90 + 24)))))

    # The cockpit: two flat-sided panes of dark glass, blue-green, each with one soft narrow gleam, in a thin grey frame. Not smooth: on a flat smooth pane the sun makes a white field of the whole of it
    def glazed(c):
        c.lay(c.all, rgb(122, 124, 114)); up = c.N[:, 2]
        for x in ((8.12, 10.22), (10.38, 12.4)): inside = step(.03, .08, c.edge) * band(x[0], x[1], c.x, .03); t = (c.x - x[0]) / (x[1] - x[0]) + .3 * c.y; c.lay(inside, mix(np.broadcast_to(rgb(12, 28, 34), c.col.shape), rgb(26, 57, 64), step(.1, .9, t)), .5); c.lay(.5 * inside * band(.57, .71, t, .07) * step(.1, .6, up), rgb(138, 174, 180))
        c.lay(step(.2, .1, c.z - np.interp(c.x, (8, 10.3, 12.45), (3.3, 3.1, 2.95)) - .06), rgb(26, 28, 28)); c.bare = c.all; c.spared = 1.
    v.add(lifted(solid([[(x, f, a), (x, f * .97, a + .45 * (b - a)), (x, t, b), (x, -t, b), (x, -f * .97, a + .45 * (b - a)), (x, -f, a)] for x, f, t, a, b in ((12.45, .3, .18, 2.95, 3.12), (10.3, .8, .5, 3.1, 4.46), (8, .86, .54, 3.3, 4.76))], 0), .35), glazed, fine=1.6)
    def rocket(c): c.lay(c.all, WHITE * .9); c.lay(step(1.5, 1.6, c.a), RED); c.lay(band(-.4, -.1, c.a, .04), RED)
    for y in (4.9, 6.3): pylon(v, (-6.2, -3.6), y, (1.5, 2.35), .1, grey); missile(v, put((-4.9, y, 1.35)), 4.6, .27, rocket, both=True)

    return v

def various(hurt=False): from vehicles import finds, ideas_china, rank_finds; v = rank_finds.mig(make(hurt), hurt); ideas_china.mig(v, hurt); return finds.dealt(v)
