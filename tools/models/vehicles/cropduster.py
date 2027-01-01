# The crop duster: yellow, low broad wings with two white bands at their tips, a short high hood set back behind a long nose, a propeller with broad pale blades, and behind the wing the long pipe from which it sprays.
# Civilian: it wears no army's colour. OBJECT01 is its propeller, which the game turns; the damaged one has it standing still, as a part of the whole.
from vehicles.lightplane_parts import *

REPLACES, DAMAGED = 'cvcdtpln', ['cvcdtpln_d', 'cvcdtpln_d1']
YELLOW, DEEP, BELLY, WHITE_, STRIPE, RUSTED, BARE, INK, HOOD, BLADE = rgb(224, 200, 64), rgb(192, 160, 46), rgb(128, 148, 156), rgb(232, 230, 220), rgb(176, 88, 34), rgb(128, 84, 56), rgb(150, 154, 152), rgb(44, 44, 46), rgb(196, 190, 164), rgb(160, 160, 163)

def make(hurt=False):
    def yellow(c): c.lay(c.all, mix(np.broadcast_to(YELLOW, c.col.shape), DEEP, .55 * step(.42, .66, cloud(c.P * V(.4, .7, 1), .2, 3, 3)))); c.lay(.35 * step(.52, .7, cloud(c.P * V(.35, 1, 1), .4, 21, 3)), DEEP * .8)
    v = Plane(yellow, under=.6)
    if hurt:          # the left wing ends where its tip was, a burn beside the cabin on the right, the top of the rudder is gone; the tail is whole
        v.cuts = [off(5, 22.3, 80, 4), hole(7.2, -7.6, 1.5, 1.9, 8, 7), hole(3.6, -14.2, .6, 1.4, 50, 2, rough=.7), off(-17.2, 11.6, 118, 6, 'xz', .7)]; v.seared = [(13.2, 1.6, 10.6, 2.6, 2.2, 1.1), (-7, -1, 8.4, 1.9, 2.6, .9), (7.4, -7.8, 6.3, 2.6, 2.4, 0), (5, 22, 6.4, 2.8, 1.5, 0), (-16, 0, 12.4, 1.5, 1.4, 0)]; v.singed = .4
    v.on('CHASSIS')
    def hull_(c):          # yellow above, a white and a brown line, blue-grey below
        yellow(c); line_ = 7.1 + .1 * (c.x + 17) * .9 - .018 * np.maximum(c.x + 4, 0) ** 1.5; c.lay(step(line_ + .1, line_ - .1, c.z), WHITE_); c.lay(band(line_ - 1.1, line_ - .45, c.z, .05), STRIPE); c.lay(step(line_ - 1.35, line_ - 1.5, c.z + .5 * (cloud(c.P * V(.4, 1, 1), .5, 5, 2) - .5)), BELLY); plates(c, (c.x - 11.4, c.x - 7.6, c.x + 6, c.x + 12), .3, .08)
        flank = np.abs(c.N[:, 1]) > .5; slots = flank * band(12.2, 14.6, c.x, .05) * band(8.3, 9.9, c.z, .05); c.lay(slots * step(.16, .26, np.abs((c.x - 12.2) % .8 - .4)), INK)
    v.add(body([(-17.6, .45, 6.4, 1.4, 1.5, 2.2, 2.2), (-12, 1.15, 6.5, 1.95, 2.1, 2.3, 2.6), (-3, 2.15, 6.6, 2.9, 2.75, 2.5, 3.2), (4, 2.9, 6.7, 3.45, 2.9, 2.5, 3.4), (10.5, 3.3, 7.4, 3.5, 3.6, 2.5, 3.2), (14, 2.7, 8.5, 2.3, 2.8, 2.3, 2.6), (16.6, 1.5, 9.5, 1.3, 1.45, 2.1, 2.1)], 18, 16), hull_, fine=1.2); v.round([(0, 1.25), (.1, 1.2), (.1, .5), (.1, 0)], put((16.55, 0, 9.6)), INK, 12, w=0, fine=.7)
    cabin(v, [((-.7, .75), (1.6, 1.55, 1.05), (9.5, 11.8, 12.9)), ((5.2, 4.5), (1.75, 1.6, 1.1), (10, 11.9, 12.95)), ((7, 6.5), (1.5, 1.25, .95), (10, 10.5, 10.85))], YELLOW * .95, frame=DEEP * .7, crew=(3,), tint=rgb(120, 146, 160), wide=.34, posts=.17)          # one pane on each side, a steep windscreen
    arch = [(1.3, 12.75), (1.25, 13), (.6, 13.25), (-.6, 13.25), (-1.25, 13), (-1.3, 12.75)]; v.add(solid([[(x + lean * (z - 12.75), y * k, z) for y, z in arch] for x, k, lean in ((.45, .93, .6), (4.95, 1, -.9))], .1), lambda c: (c.lay(c.all, HOOD), c.lay(.6 * step(.3, .1, c.edge), YELLOW * .9), plates(c, (c.x - 2.6,), .25, .08)))
    # ---- low wings, their bands at the tips
    w = Wing([(0, 11, 1.8, 5.5, 1.5), (8, 9.9, 1.8, 5.75, 1.35), (25.4, 7.7, 1.9, 6.25, .7), (26.5, 6.6, 2.5, 6.3, .35)])
    def wing(c): yellow(c); c.lay(band(20, 21.6, c.b, .06) + band(22.6, 24.2, c.b, .06), WHITE_); flaps(c, w, (4.4, 13.4, 25.2), .24, .5); plates(c, (c.b - 8.8,), .25, .08); c.lay(.5 * step(.9, .2, w.lead(c)) * step(.4, .6, cloud(c.P, .6, 8, 2)), BARE); c.lay((c.N[:, 2] < 0) * .8, BELLY * 1.1)
    v.add(w.sheets, wing, both=True, fine=1.1)
    t = Wing([(0, -12.3, -17, 4.7, .55), (7, -13.5, -17, 4.85, .35), (8.1, -14.6, -16.6, 4.9, .2)]); v.add(t.sheets, lambda c: (yellow(c), c.lay(band(5, 5.9, c.b, .05) + band(6.5, 7.4, c.b, .05), WHITE_), plates(c, (t.trail(c) - 1.7,), .4, .08)), both=True)
    f = Wing([(0, 4.6, 0, 0, .6), (4.9, 1.9, 0, 0, .35), (5.9, 1.1, .1, 0, .2)]); v.add(f.sheets, lambda c: (yellow(c), c.lay(step(.9, 1, c.b), WHITE_), c.lay(band(2.3, 3.1, c.b, .05) + band(3.6, 4, c.b, .05), STRIPE), c.lay(step(1.5, 1.4, f.trail(c)) * step(.9, 1, c.b), YELLOW), plates(c, (f.trail(c) - 1.5,), .4, .08)), fin((-17.5, 0, 7.4)), fine=1.3)
    # ---- wheels on springs of steel, and the propeller
    gear(v, (12.3, 4.7, 1.2), 1.2, .8, (11.6, 2.3, 4.8), paint=BARE, both=True, leg=.24); gear(v, (-15.6, 0, .95), .95, .6, (-14.8, 0, 4.6), paint=BARE, leg=.2)
    v.on('OBJECT01' if not hurt else 'CHASSIS'); airscrew(v, put((16.9, 0, 9.7)), 6.35, 9 if not hurt else -24); v.on('CHASSIS')
    # ---- the pipe that sprays, with its nozzles
    def pipe_(c): c.lay(c.all, mix(np.broadcast_to(RUSTED, c.col.shape), BARE * .8, step(.4, .62, cloud(c.P * V(1, .4, 1), .3, 3, 3)))); c.lay(step(.34, .26, np.abs(c.y % 2.2 - 1.1)) * .8, INK); hurt and sooty(c, CHAR, step(2.2, .6, np.abs(c.y - 8.4) + cloud(c.P, .9, 4, 2)))
    def spray(a, b, at): v.round([(0, 0), (0, .42), (b - a, .42), (b - a, 0)], at @ put((.7, a, 2.8), LEFT), pipe_, 7, w=0, fine=.8); v.box((.1, .5), (a + .4, b - .4), (2.1, 2.6), lambda c: (c.lay(c.all, BARE * .7), c.lay(step(.4, .5, np.abs(c.y % 2.2 - 1.1)), INK)), w=0, fine=.7, at=[at])
    if not hurt: spray(-24.4, 24.4, np.eye(4))
    else: spray(-24.4, 8, np.eye(4)); spray(8.9, 21.4, hinged((.7, 13.6, 2.8), ('x', 15)))          # shot in two: the outer part hangs on its own strut, its torn end down
    for y in (13.6, 5): v.box((.4, 2.6), (y - .16, y + .16), (2.6, 5.7), BARE, w=0, both=True, turn=turned(('y', 24)), fine=.6)
    return v

def airscrew(v, at, r, turn):
    """Two blades like paddles, broad at their ends, pale grey with two white bands: one sees them from where one plays."""
    w = blade((.45, r), .8, .15, (40, 16), 0, 2.15, .42)
    def skin(c): c.lay(c.all, mix(np.broadcast_to(BLADE * .8, c.col.shape), BLADE, step(.8, 3, c.b))); c.lay(.35 * step(.45, .65, cloud(c.P * V(1, 1, 1), .5, 7, 2)), BLADE * .75); c.lay(band(r - .42, r + 9, c.b, .05) + band(r - 1.25, r - .8, c.b, .05), WHITE_); plates(c, (c.b - r + 1.35, c.b - r + .6), .35, .08)
    for k in (0, 1): M = at @ put((0, 0, 0), turned(('y', 90), ('x', turn + k * 180))); v.add(raised(w.sheets, M, .9), skin, M, fine=1.1, under=1)          # both faces get light from the sky, or the one that looks ahead is black
    v.round([(-.35, 0), (-.35, .7), (.28, .67), (.72, .42), (1.05, .13), (1.1, 0)], at, YELLOW, 12, w=.03)
