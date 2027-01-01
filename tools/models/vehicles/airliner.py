# The airliner: a long white tube with a blue line under its windows, swept grey wings, an engine below each, a tall fin. It flies over the map or stands on an airfield.
# Civilian: it wears no army's colour, and no company's sign. Nothing of it moves in the game.
from vehicles.lightplane_parts import *

REPLACES, DAMAGED = 'cvairplane', ['cvairplane_d', 'cvairplane_d1']
SNOW, BLUE, SKY_, BELLY, GREY_, PALE_, DARK_, LIP = rgb(220, 221, 219), rgb(30, 84, 156), rgb(104, 156, 206), rgb(74, 78, 86), rgb(98, 107, 114), rgb(124, 133, 140), rgb(40, 42, 46), rgb(160, 166, 168)
line = lambda d, wide=.16: np.exp(-(d / wide) ** 2)

class Far(base.Sky):
    """It is so large that a point of the shade is half a unit wide: a place must not stand in its own."""
    def of(s, at, normal, turns, n=90, low=0, near=1.1, alone=False, reach=9.): return super().of(at, normal, turns, n, low, max(near, 1.1), alone, reach)
base.Sky = Far

def grimy(c):
    """Smoke that has drawn over the hit one, in broad soft fields: last of all in each paint, or posts, door frames and edges stay white in it."""
    c.col = c.col * (1 - (.1 + .42 * step(.4, .62, cloud(c.P * V(.25, 1, 1), .06, 81, 3))) * (1 - .6 * step(56, 65, c.x)))[:, None]          # its nose stays paler: dark panes in a pale face are how one knows it

def make(hurt=False):
    def white(c): c.lay(c.all, SNOW); c.lay(.3 * step(.46, .66, cloud(c.P * V(.5, 1, 1), .05, 3, 3)), SNOW * .9)
    v = Plane(white, under=.5); v.look.update(rim=.05)
    if hurt:          # a deep burn through the left wing and a small one further out, the right wing has lost its tip, its engine has burnt, a bite out of the fin
        v.cuts = [hole(-13, 39, 4.2, 1.7, -62, 2), hole(-30, 74, 1.9, 1.5, -30, 6), hole(-20.5, 46, 1.1, 1.3, 0, 8), off(-36, -87, -98, 3, rough=2.2), hole(-82.5, 47.5, 4.4, 1.3, 70, 5, 'xz', (-3, 3))]; v.sooted = 3.2
        v.seared = [(46, 3, 23, 6, 2.8, 3), (-46, -2, 24, 5, 3, 2.6), (-11, 39, 15, 7, 2, 0), (-28, 74, 16, 4, 1.8, 0), (-34, -86, 16, 7, 1.5, 0), (3, -43, 12, 7, 2.2, 0), (-78, 0, 47, 5, 1.6, 0), (8, -7, 19, 4, 2.6, 2.4), (20, 6.5, 19, 3, 3.4, 1.6)]; v.singed = .3
    v.on('CVAIRPLANE')
    def tube_(c):
        white(c); sweep = step(-46, -80, c.x); top = 17.9 + 4.4 * sweep; c.lay(band(top - 2.6, top, c.z, .1), BLUE); c.lay(band(top - 3.5, top - 2.8, c.z, .1), SKY_); c.lay(step(top - 3.6, top - 3.9, c.z), BELLY * 1.35); flank = np.abs(c.N[:, 1]) > .35
        on = flank * (c.x > -48) * (c.x < 58); w = step(.62, .5, np.maximum(np.abs(c.x % 1.9 - .95) / .8, np.abs(c.z - 19.6) / 1.05)); c.lay(on * w, DARK_)
        for x in (61, 27, -4, -38): d = np.maximum(np.abs(c.x - x) - 1.5, np.abs(c.z - 19.2) - 2.7); c.lay(flank * step(.5, .4, d), SNOW); c.col = c.col * (1 - .55 * flank * line(d, .3))[:, None]; c.lay(flank * step(.1, 0, np.maximum(np.abs(c.x - x) - .5, np.abs(c.z - 20.2) - .7)), DARK_)
        for x in (52, 34, 14, -12, -30, -52, -66): c.col = c.col * (1 - .14 * line(c.x - x, .25))[:, None]
        # Small panes of the cockpit high on the forehead, and behind them the short upper row of windows: the face by which one knows it
        front = (c.x > 62) * (c.N[:, 2] < .96); a = np.abs(np.degrees(np.arctan2(c.y, c.x - 62.5))); z_ = c.z - 23.5 + .07 * np.abs(c.y); k = front * step(.1, -.1, np.abs(z_) - .66) * step(61, 59, a); c.lay(front * step(.5, .3, np.abs(z_) - .66) * step(65, 62, a) * .45, GREY_); c.lay(k, rgb(30, 38, 46)); c.lay(k * step(.1, .7, z_) * .4, SKY_ * .6); c.lay(k * step(3.4, 2.4, np.abs((a + 10) % 20 - 10)) * (a < 52), SNOW * .95); c.rough = np.where(k > .5, .25, .55)
        c.lay((np.abs(c.N[:, 1]) > .2) * (c.x > 50) * (c.x < 58.4) * step(.5, .38, np.maximum(np.abs(c.x % 1.4 - .7) / .85, np.abs(c.z - 23.1) / .95)), DARK_)
        if hurt: grimy(c); c.lay(.45 * k, rgb(30, 38, 46))          # soot on the panes too: no post between them is brighter than the nose
    v.add(body([(-83.5, .9, 21.6, 1, 1, 2, 2), (-78, 2, 21.3, 2.3, 2.3, 2, 2), (-62, 4.6, 20.1, 4.3, 4.8, 2, 2), (-44, 6.5, 18.4, 6, 6.8, 2, 2), (-28, 7, 17.5, 6.9, 7.1, 2, 2), (20, 7, 17.5, 6.9, 7.1, 2, 2), (44, 7, 17.5, 7, 7.1, 2, 2), (53, 7, 17.5, 8, 7.1, 1.8, 2), (61, 6.7, 17.5, 8.9, 7, 1.7, 2), (67, 5.9, 17.4, 8.4, 6.6, 1.7, 2), (71.6, 4.7, 17.1, 6.5, 5.9, 1.8, 2), (76.8, 2.8, 16.4, 3.6, 4, 2, 2), (79.6, .9, 15.6, 1, 1.5, 2, 2)], [-83.5, -80.5, -78, -73, -67.5, -62, -56, -50, -44, -36, -28, -6, 20, 36, 44, 48.5, 53, 57, 61, 64, 67, 69.4, 71.6, 74.2, 76.8, 78.6, 79.6], 20), tube_, fine=1.15)
    # ---- wings of bare grey metal, a pale edge ahead, flaps behind; below, where they meet, a smooth belly
    w = Wing([(0, 20, -15.5, 12.9, 3.6), (8, 15.4, -15.8, 13.4, 3.2), (36, -.6, -23.6, 14.6, 1.9), (96, -28.4, -42.2, 16.6, .9), (101.2, -34, -43, 16.8, .4)])
    def wing(c):
        c.lay(c.all, mix(np.broadcast_to(GREY_, c.col.shape), PALE_, .7 * step(.4, .64, cloud(c.P * V(.5, .5, 1), .05, 5, 3)))); q = w.chord(c); c.lay(step(1.5, 1.3, w.lead(c)), LIP); c.col = c.col * (1 - .3 * line(w.lead(c) - 1.6, .25))[:, None]; flaps(c, w, (9, 34, 40, 70, 92), .24, .5); long = w.lead(c) + w.trail(c)
        c.lay((c.N[:, 2] > 0) * band(.46, .74, q, .01) * band(12, 66, c.b, .3) * .35, GREY_ * .72); c.col = c.col * (1 - .28 * line((q - .46) * long, .22) * (c.b > 9))[:, None]
        for y in (22, 48, 60, 80): c.col = c.col * (1 - .22 * line(c.b - y, .25))[:, None]
        c.lay(step(97.4, 97.7, c.b), BLUE); hurt and grimy(c)
    v.add(w.sheets, wing, both=True, fine=1.1); v.add(body([(-24, 1, 12.4, .8, .8, 2, 2), (-16, 6, 12, 2.2, 2.2, 2.4, 2.4), (4, 7.4, 11.9, 2.4, 2.5, 2.4, 2.4), (20, 6, 12.1, 2.2, 2, 2.4, 2.4), (29, 1, 12.6, .8, .8, 2, 2)], 9, 12), BELLY * 1.3, fine=.7)
    for y in (18, 29, 50, 64): x = float(np.interp(y, [8, 36, 96], [-15.8, -23.6, -42.2])); z = float(np.interp(y, [8, 36, 96], [13.4, 14.6, 16.6])) - .9; v.add(body([(x - 2.6, .15, z + .1, .1, .1, 2, 2), (x + 1, .6, z, .6, .7, 2, 2), (x + 7, .2, z + .1, .3, .3, 2, 2)], 4, 7), GREY_ * .9, both=True, fine=.6)          # the rails on which the flaps run
    # ---- the tail
    t = Wing([(0, -58, -79, 21.4, 1.9), (26, -73.4, -81, 24.2, .8), (28.2, -76.6, -81.2, 24.4, .4)]); v.add(t.sheets, lambda c: (c.lay(c.all, PALE_), c.lay(step(1, .85, t.lead(c)), LIP), c.__setattr__('col', c.col * (1 - .4 * line(t.trail(c) - 3.4, .25) * (c.b > 3))[:, None])), both=True)
    f = Wing([(0, 25.6, 0, 0, 2.4), (5, 19.4, -.5, 0, 1.9), (32.6, 7.6, -3, 0, 1), (34.2, 5.4, -3, 0, .5)])
    def rudder(c): white(c); c.lay(.5 * c.all, PALE_); c.lay(step(-.1, .1, c.b - 10 - .62 * (c.a - 8)), BLUE); c.lay(band(-2.6, -.9, c.b - 10 - .62 * (c.a - 8), .1), SKY_); c.lay(step(1, .85, f.lead(c)) * (c.b > 5), LIP); c.col = c.col * (1 - .4 * line(f.trail(c) - 4.4, .25) * (c.b > 2))[:, None]; hurt and grimy(c)
    v.add(f.sheets, rudder, fin((-80.6, 0, 23.6)), fine=1.2)
    # ---- the engines: short and fat, a bare lip, black inside, a cone behind
    def pod(c): white(c); c.lay(step(-9.6, -9.9, c.a), PALE_ * .8); c.lay(step(-1.1, -.95, c.a), LIP); c.lay(band(-6.2, -5.1, c.a, .08), BLUE); c.col = c.col * (1 - .4 * (line(c.a + 1.1, .2) + line(c.a + 7.6, .2)))[:, None]; hurt and grimy(c)
    M = put((1.2, 44, 9.7)); v.round([(-17.6, 2), (-13, 3.1), (-9, 4.1), (-4.5, 4.55), (-1, 4.35), (0, 3.95)], M, pod, 18, w=.06, both=True); fan(v, M @ put((.05, 0, 0)), 3.95, 18, .35, 2.2, LIP, rgb(120, 126, 132), 16, both=True); v.round([(-20.4, 0), (-17.4, 1.25), (-17.2, 2)], M, lambda c: (c.lay(c.all, DARK_ * 1.3), c.lay(step(1.3, 1.2, np.hypot(c.b, c.c)), rgb(130, 122, 112))), 12, w=0, both=True)
    v.hull([(-16, 13.8), (-4, 15), (-.5, 13.9), (-3.5, 12.4), (-14, 11.6)], (43.4, 44.6), PALE_, w=.25, both=True)
    for x, z, colour in ((-36, 17.3, rgb(255, 60, 44)),): v.round([(-.5, 0), (0, .5), (.5, 0)], put((x, 100.6, z - .4), UP), colour, 6, w=0, fine=.5)
    return v
