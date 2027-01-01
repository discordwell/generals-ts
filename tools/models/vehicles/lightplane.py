# The small plane with its wing on top: pale grey, a red and a blue line from nose to tail, three dark bars on each wing, two struts that hold the wing, three wheels in streamlined shoes. It stands on airfields and by hangars.
# Civilian: it wears no army's colour. Nothing of it moves in the game.
from vehicles.lightplane_parts import *

REPLACES, DAMAGED = 'cvcessna', ['cvcessna_d', 'cvcessna_d1']
IVORY, BLUE, RED_, BARE, TYRE = rgb(193, 195, 197), rgb(52, 84, 132), rgb(190, 54, 46), rgb(168, 172, 172), rgb(50, 49, 47)

def make(hurt=False):
    def white(c): c.lay(c.all, IVORY); c.lay(.35 * step(.48, .66, cloud(c.P, .16, 3, 3)), IVORY * .88)
    v = Plane(white, under=.6)
    if hurt:          # a burn through the right wing, a corner gone from the left one, the nose and the back black; the tail is whole
        v.cuts = [hole(2.9, -11.8, 1.75, 1.5, 66, 3), hole(5.6, -15.6, .55, 1.3, 20, 5, rough=.7), off(-.2, 20.3, 128, 2, near=(-9, 9))]; v.seared = [(13.4, .8, 8, 3, 1.7, 1.1), (-9, -1.5, 7, 2.1, 2.6, 1), (3.4, -11.8, 11.8, 3, 1.9, 0), (1.5, 20, 12.2, 2.4, 1.3, 0)]; v.singed = .3
    v.on('CHASSIS')
    def hull_(c):          # a broad blue line that rises towards the tail, a thin golden one below it
        white(c); mid = 6.1 + .9 * step(-2, -20, c.x) - .2 * step(8, 19, c.x); c.lay(band(mid - .25, mid + .5, c.z, .05), RED_); c.lay(band(mid - 1, mid - .5, c.z, .05), BLUE); c.lay(step(-13.2, -13.6, c.x + .5 * (c.z - mid)) * step(mid - 1.3, mid - 1.1, c.z) * step(7.7, 7.6, c.z), RED_); c.lay(step(4.1, 3.9, c.z) * (c.x > -12), IVORY * .8)
        flank = np.abs(c.N[:, 1]) > .5; q = np.maximum(np.abs(c.x - 3.4) - 2.1, np.abs(c.z - 5.9) - 2.1); c.col = c.col * (1 - .4 * flank * np.exp(-(q / .08) ** 2))[:, None]; plates(c, (np.where(c.x > 9, 9, c.x - 9.3), c.x + 6, c.x + 13), .25, .08)

    v.add(body([(-23, .3, 7.1, .55, .5, 2, 2), (-16, 1.05, 6.7, 1.35, 1.45, 2.2, 2.2), (-6, 2.2, 5.75, 2.3, 2.75, 2.6, 2.6), (0, 2.75, 5.4, 2.75, 2.6, 3, 2.8), (8.5, 2.8, 5.4, 2.8, 2.5, 3, 2.8), (13, 2.5, 5.8, 2.15, 2.3, 2.8, 2.4), (18, 1.95, 6.2, 1.55, 1.75, 2.4, 2.2), (19.8, 1.45, 6.25, 1.15, 1.3, 2.2, 2.2)], 18, 16), hull_, fine=1.2)
    for s in (1, -1): v.box((19.5, 19.95), (s * .95 - .38, s * .95 + .38), (6.1, 7), DARK, w=.05, fine=.8)          # where the engine breathes in
    cabin(v, [((-5.6, -2), (1.95, 2.05, 1.7), (7.7, 9.7, 11.3)), ((.5, .5), (2.68, 2.55, 2.1), (7.7, 9.8, 11.4)), ((4.6, 4.6), (2.75, 2.6, 2.15), (7.7, 9.8, 11.4)), ((9.3, 7.3), (2.5, 2.4, 1.95), (7.7, 9.7, 11.4)), ((12.9, 12.3), (2.25, 1.85, 1.15), (7.1, 7.5, 7.85))], IVORY, frame=IVORY * .8, wide=.3)
    # ---- the wing, its tips and its edge blue, a strut to each side
    w = Wing([(1.9, 7.5, -1.9, 11.6, 1.25), (9, 7.1, -1.9, 11.75, 1.15), (22.3, 4.2, -1.8, 12.2, .7), (23.4, 3.2, -1.2, 12.3, .35)])
    def wing(c):
        white(c); c.lay(step(21, 21.1, c.b), RED_); c.lay(band(20.1, 20.6, c.b, .05), BLUE); q = (c.b + .35 * w.lead(c) - 9.4) / 2.5; c.lay((c.N[:, 2] > 0) * band(1.3, 5.9, w.lead(c), .06) * band(0, 3, q, .01) * band(.0, .48, q % 1, .03) * .85, rgb(46, 47, 50)); flaps(c, w, (3, 11.6, 19.8), .24, .45); plates(c, (c.b - 6.5, c.b - 11.6), .18, .08)
    v.add(w.sheets, wing, both=True, fine=1.1); 
    def skylight(c): white(c); k = step(.5, .7, c.N[:, 2]) * step(.34, .44, c.edge) * step(.16, .24, np.abs(c.x - 4.3)) * step(.16, .24, np.abs(c.x - 1.1)); c.lay(k, mix(rgb(24, 29, 34), rgb(120, 146, 164), .12 + .5 * step(.35, .7, cloud(c.P * V(1, .5, 1), .22, 12, 2))), .3); c.bare = np.maximum(c.bare, k)
    v.hull([(-1.95, 11), (7.5, 11), (7.6, 11.45), (6.7, 12.12), (4, 12.3), (.6, 12.26), (-1.95, 11.75)], 2.15, skylight, w=.1, fine=1.1)          # between the wings its roof is of glass
    for s in (1, -1): v.add(Wing([(0, .42, -.42, 0, .32), (9.9, .42, -.42, 0, .32)], Wing.FLAT).sheets, white, put((7.9, s * 2.7, 4.3), np.stack([V(1., 0, 0), unit(V(-3.6, s * 5.7, 7)), np.cross(V(1., 0, 0), unit(V(-3.6, s * 5.7, 7)))], 1)), fine=.7)
    # ---- the tail: a swept fin with a blue field, two small wings
    f = Wing([(0, 7.6, 0, 0, .75), (1.6, 5, -.2, 0, .6), (5.1, 2.1, -1.8, 0, .4), (5.3, 1.7, -1.6, 0, .25)])
    def rudder(c): white(c); c.lay(band(1.4, 2.5, c.b, .05), RED_); c.lay(band(2.9, 3.4, c.b, .04), BLUE); c.col = c.col * (1 - .4 * np.exp(-((f.trail(c) - 1.5) / .08) ** 2))[:, None]
    v.add(f.sheets, rudder, fin((-22.4, 0, 7.4)), fine=1.3); t = Wing([(0, 5.2, 0, 0, .6), (6.9, 2.9, 0, .1, .35), (7.4, 2.2, .3, .1, .2)]); v.add(t.sheets, lambda c: (white(c), c.lay(band(4.9, 5.7, c.b, .05), RED_), c.__setattr__('col', c.col * (1 - .4 * np.exp(-((t.trail(c) - 1.6) / .08) ** 2))[:, None])), put((-20.5, 0, 6.7)), both=True)
    # ---- what it stands on: wheels in shoes, and a propeller with pale tips that stands still
    def shoe(c): white(c); c.lay(band(-.2, .25, c.c, .05), RED_)
    for (x, y), leg in (((.9, 4.5), ((1, 2.5, 3.4), (.9, 4.4, 1.5))), ((.9, -4.5), ((1, -2.5, 3.4), (.9, -4.4, 1.5))), ((15.1, 0), ((15.2, 0, 4.9), (15.1, 0, 1.4)))):
        v.add(body([(-2.7, .1, .25, .15, .1, 2, 2), (-1.2, .55, .2, .6, .55, 2.2, 2.2), (.6, .78, .15, .85, .7, 2.4, 2.4), (2, .6, .1, .6, .55, 2.2, 2.2), (2.7, .15, 0, .2, .2, 2, 2)], 7, 10), shoe, put((x, y, .95)), fine=.9); v.round([(-.32, 0), (-.32, .72), (-.2, .92), (.2, .92), (.32, .72), (.32, 0)], put((x + .1, y, .93), LEFT), TYRE, 12, w=0, fine=.6); v.tube([leg[0], leg[1]], .24, BARE, 5)
    propeller(v, put((20, 0, 6.3)), 4.6, 2, 1, .75, 1.45, paint=rgb(52, 53, 56), tips=rgb(236, 232, 220), turn=14 if not hurt else 31, metal=RED_)
    v.tube([(0, 0, 12), (-.6, 0, 12.8)], .09, TYRE, 4)
    return v
