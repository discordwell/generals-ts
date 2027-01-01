# The A-10, which comes in threes: straight wings, two round engines high up at its tail, a fin at each end of the tailplane, a great gun below a shark's mouth, and six things to drop or fire below its wings.
from vehicles.air import *

REPLACES, DAMAGED = 'avwarthog', 'avwarthog_d'
GREEN, LEAF, MOSS = rgb(64, 98, 66), rgb(92, 124, 84), rgb(32, 52, 40); TEETH, GUMS = rgb(240, 238, 226), rgb(150, 30, 26)
WING = [(1.2, 2.9, -3.25, .5, 1.1), (7.6, 2.9, -3.25, .55, 1.05), (14, 2.65, -2.85, .75, .84), (20.6, 2.35, -2.45, 1, .6), (21.6, 1.7, -2.3, 1.05, .46), (22, .6, -2, 1.07, .3)]
TAIL = [(.3, -13.3, -18.1, 1.5, .62), (7.15, -13.5, -18, 1.5, .5)]
FIN = [(-1, -13.4, -18.4, 0, .3), (-.5, -12.7, -18.95, 0, .42), (5.3, -13.6, -19, 0, .4), (6.2, -14, -18.9, 0, .34), (6.55, -14.9, -18.5, 0, .22)]
ENGINE, GUN = (-2.7, 3.6, 3.35), (20.2, .23, -.08)
HANGS = (('MISSILE01', 'HOUSECOLOR02', 10.84, -.39), ('MISSILE02', 'HOUSECOLOR03', -10.96, -.39), ('MISSILE03', 'HOUSECOLOR04', 14.77, -.14), ('MISSILE04', 'HOUSECOLOR05', -14.89, -.14), ('MISSILE05', 'HOUSECOLOR06', 18.65, .18), ('MISSILE06', 'HOUSECOLOR07', -18.78, .18))

def painted(c):
    """Broad fields of three greens with a clear but soft edge, as its crews paint it."""
    q = c.P * V(1, 1, .6); c.lay(c.all, GREEN); c.lay(step(.5, .525, cloud(q, .2, 44, 2)), MOSS); c.lay(step(.55, .575, cloud(q, .19, 55, 2)) * .85, LEAF); c.col = c.col * (.94 + .12 * cloud(c.P * V(.3, 1, 1), .5, 8, 2))[:, None]

UPPER, LOWER = ((12.9, .1), (13.5, .64), (14.6, 1), (16.2, 1.06), (17.3, 1.02), (18, .98)), ((12.9, .2), (13.6, -.12), (14.7, -.34), (16, -.16), (17.2, .3), (18, .74))          # x and height of its lips, from the corner of the mouth to the nose
FANGS, TUSKS = (.46, .66, .8, .58, .88, .6), (.36, .5, .4, .54, .36, .3)          # how long its teeth are, above and below, from behind to ahead

def shark(c):
    """An open jaw at each side of its nose: a black throat with a red tongue, long single fangs above and shorter ones below, white lips; and a narrow angry eye under a black brow."""
    way = lambda q: (lambda k: between(k, np.clip(c.x, k[0][0], k[-1][0]))[:, 0])(q); up, low = way(UPPER), way(LOWER); inside = np.minimum(up - c.z, c.z - low); on = step(12.75, 12.8, c.x) * step(18.02, 17.95, c.x) * (np.abs(c.y) > .2)
    def teeth(lengths, x0, x1, deep, lean):
        q = (c.x + lean * deep - x0) / (x1 - x0) * len(lengths); i = np.clip(np.floor(q).astype(int), 0, len(lengths) - 1); long = np.array(lengths)[i] * (1 - np.abs(2 * (q - i) - 1) / .74); return step(-.05, .03, long - deep) * (q > 0) * (q < len(lengths))
    c.lay(on * step(-.31, -.25, inside), MOSS * .45); c.lay(on * step(-.2, -.14, inside), TEETH * 1.3); k = on * step(-.02, .04, inside); c.lay(k, rgb(9, 8, 8), .9)
    tongue = (c.z - low) / np.maximum(up - low, .1); c.lay(k * step(.5, .4, tongue + .05 * np.sin(c.x * 2.1)) * step(13.3, 13.9, c.x), GUMS * 1.35); c.lay(k * teeth(TUSKS, 13.4, 17.9, c.z - low, 0), TEETH * 1.3); c.lay(k * teeth(FANGS, 13.3, 18, up - c.z, .22), TEETH * 1.3)
    c.bare = np.maximum(c.bare, on * step(-.3, -.2, inside)); a = (c.x - 15.5) / .92; b = c.z - 1.62 + .3 * (c.x - 15.5); d = np.maximum(b - .07, -b - .17 * np.maximum(1 - a * a, 0)); d = np.maximum(d, (np.abs(a) - 1) * .6)
    c.lay(step(.13, .07, d), DARK * .35); c.lay(step(.015, -.035, d), TEETH * 1.3); c.lay(step(.17, .12, np.hypot((a - .3) * .9, b + .02)) * step(.02, -.03, d), rgb(20, 8, 6))
    c.lay(step(.03, -.03, np.maximum(np.abs(b - .15) - .075 * (1.1 - .6 * a), np.abs(a + .08) - 1.12)), DARK * .35)          # the brow, thicker behind

def make(hurt=False):
    main = painted; v = Craft(main); v.look['bright'] = .98; v.on('CHASSIS')
    if hurt: v.singed = .15; v.seared = [(2, 5.2, 1.1, 2.9, 1.9, .75), (-3.4, -3.6, 5, 2.3, 1.6, .75), (6.4, -1.5, 2.4, 1.5, 2., .45)]          # one large burn at the root of the left wing that runs back over the body, the right engine, and a hit behind the cockpit
    def skin(c):
        main(c); up = c.N[:, 2] > 0; plates(c, [c.x - 6.6, c.x + 4.2, c.x + 11.4, np.where((c.x < 6.6) & up, np.abs(c.y) - .8, 9)], .3, .1); shark(c); c.lay(.7 * up * step(.05, -.05, np.maximum(np.abs(c.x - 15.4) - .8, np.abs(c.y) - .32)), rgb(196, 200, 180)); c.lay(.8 * up * step(.05, -.05, np.maximum(np.abs(c.x - 15.2) - .42, np.abs(c.y) - .15)), DARK); plates(c, [np.where(up & (c.x < 6), np.abs(np.maximum(np.abs(c.x - 2.2) - 1.3, np.abs(np.abs(c.y) - .1) - .55)), 9)], .3, .08); c.lay(np.exp(-((c.y) / .5) ** 2) * up * band(-12, 6, c.x, 1.5) * .2, LEAF * 1.1)
    hull = [(18.15, .34, .86, .3, .3, 2, 2), (17.75, .66, .8, .62, .56, 2, 2), (16.6, 1.18, .72, 1.1, 1, 2, 2), (15, 1.58, .74, 1.5, 1.38, 2, 2.1), (13, 1.82, .8, 1.82, 1.6, 2.1, 2.3), (9.5, 1.95, .95, 2.1, 1.7, 2.2, 2.6), (4, 1.95, 1, 2.2, 1.7, 2.2, 2.8), (-3, 1.9, 1.1, 2.05, 1.65, 2.2, 2.6), (-9.5, 1.55, 1.3, 1.55, 1.4, 2.1, 2.3), (-15, 1.05, 1.5, 1.05, 1, 2, 2), (-19, .35, 1.6, .38, .4, 2, 2)]
    ahead, rest = parted(body(hull, 20, 18), 12.2); v.add(ahead, skin, fine=1.7); v.add(rest, skin)
    cockpit(v, [((7.5, 8.5), (1.26, 1.12, .6), (2.6, 3.6, 4.4)), ((8.9, 9.5), (1.34, 1.2, .64), (2.5, 3.7, 4.82)), ((12.4, 11.7), (1.34, 1.16, .62), (2.1, 3.5, 4.78)), ((14.2, 14.2), (.66, .6, .46), (1.9, 2.15, 2.3))], bows=(1, 2), frame=MOSS * .7, crew=(10.4,))
    # Wings: the army's colour along their trailing edge. Hit, the right one has lost a piece there
    def winged(w):
        def paint(c):
            main(c); up = c.LN[:, 2] > 0; flaps(c, w, (4.6, 7.9, 13.4, 21), .36, .4); plates(c, [c.b - 7.6, np.where(w.lead(c) < 1.1, c.b - 11, 9), w.lead(c) - 1.05], .2); mark(c, c.a - .55, c.b - 12.6, 2.7, on=up)
            c.lay(step(7.9, 8, c.b) * step(21.1, 21, c.b) * step(1.7, 1.6, w.trail(c)), ARMY, team=True); plates(c, [np.where(w.trail(c) < 2, c.b - 13.4, 9)], .3)
            if w.cuts: ragged(c, w.torn(c), 1.8)
        return paint
    bite = [(15.3, 0), (15.6, 1.9), (16.2, 1.5), (16.8, 3), (17.5, 2.3), (18.2, 3.1), (18.9, 1.5), (19.4, 1.2), (19.6, 0)]
    for cut, M in (((), np.eye(4)), (bite if hurt else (), FLIP)): w = Wing(WING, bite=cut); v.add(w.sheets, winged(w), M)
    if hurt:
        for y, x, long in ((16.2, -.9, 1.3), (17.2, .1, 1.5), (18.3, -.1, 1.4)): v.box((x - long, x + .4), (-y - .1, -y + .1), (.66, 1), lambda c: (c.lay(c.all, STEEL * .8), c.lay(step(-.1, .5, c.a), CHAR)), w=.03)
    # The wheels hang half out of their pods below the wings
    pod = [(5.7, .2, .15, .2, .2, 2, 2), (5.2, .6, .12, .55, .6, 2, 2.2), (3.6, .8, .1, .75, .85, 2.2, 2.6), (-1, .78, .1, .7, .85, 2.2, 2.6), (-3.9, .25, .2, .2, .25, 2, 2)]
    sheets = body(pod, 9, 12)
    for sh in sheets: sh.at = sh.at + V(0, 7.35, 0)
    v.add(sheets, main, both=True, fine=.8); v.round([(-.3, 0), (-.3, .6), (-.2, .78), (.2, .78), (.3, .6), (.3, 0)], put((3.5, 7.35, -.45), LEFT), lambda c: (c.lay(c.all, RUBBER), c.lay(step(.5, .42, np.hypot(c.b, c.c)), GREY)), 14, w=0, both=True, fine=.6)
    # Tailplane and fins, with the army's colour behind and on top
    def tailed(w): return lambda c: (main(c), flaps(c, w, (1.4, 7), .42, .4), c.lay(step(1.3, 1.4, c.b) * step(1.35, 1.25, w.trail(c)), ARMY, team=True))
    w = Wing(TAIL); v.add(w.sheets, tailed(w), both=True)
    top = [(3.9, 0), (4.2, .8), (4.9, .7), (5.4, 1.9), (6, 1.7), (6.55, 2.6)]
    def finned(w):
        def paint(c):
            main(c); plates(c, [np.where((c.b > .3) & (c.b < 5), w.trail(c) - 1.7, 9), np.where(w.trail(c) < 1.7, c.b - .3, 9)], .35); c.lay(step(5.35, 5.45, c.b), ARMY, team=True)
            if w.cuts: ragged(c, w.torn(c), 1)
        return paint
    for s, cut in ((1, ()), (-1, top if hurt else ())): w = Wing(FIN, bite=cut); v.add(w.sheets, finned(w), (np.eye(4) if s > 0 else FLIP) @ fin((0, 7.3, 0)))
    # The engines: round pods on short stubs, a pale lip with the fan behind it, a dark nozzle
    x, y, z = ENGINE; stub = Wing([(0, -3.9, -8.8, 0, .8), (3.2, -3.9, -8.8, 0, .7)]); v.add(stub.sheets, main, put((0, .9, 2.35), turned(('x', 20))), both=True, fine=.6)
    def cowl(c):
        main(c); c.lay(step(-.55, -.47, c.a), GREY * 1.25); plates(c, [c.a + 2.9, c.a + 5.1], .4)
    for s in (1, -1):
        M = put((x, s * y, z)); v.round([(-6.2, 1.42), (-4.6, 1.72), (-2.4, 1.92), (-.8, 1.9), (-.2, 1.8), (0, 1.66)], M, cowl, 18, fine=1.1); fan(v, M @ put((.02, 0, 0)), 1.68, 20, .1, .9, GREY * 2.1, fine=.9)
        nozzle(v, put((x - 6.1, s * y, z), AFT), 1.4, 1.15, .78, leaves=10, glow=.5, fine=.8)
    if hurt: v.stack([(.9, .7), (.9, -.7), (-.9, -.7), (-.9, .7)], [(0, 0), (.08, 0)], lambda c: (main(c), ragged(c, np.minimum(.9 - np.abs(c.a), .7 - np.abs(c.b)), .5, .1)), at=hinged((-2.7, -4.1, 5.15), ('y', -28), ('x', -12)) @ put((-3.6, -3.6, 5.2)), w=.03)
    # The gun: six barrels in two collars, which begin in a dark trough below the nose and lie free from there on
    gx, gy, gz = GUN; drum = put((0, gy, gz)); barrels = [put((0, gy + .37 * math.cos(a), gz + .37 * math.sin(a))) for a in np.radians(np.arange(6) * 60 + 30)]
    v.round([(13.6, .2), (14.4, .6), (16.3, .66), (16.6, .58), (16.6, 0)], drum, lambda c: (c.lay(c.all, STEEL * .34), c.lay(np.exp(-((c.a - 15.3) / .12) ** 2) * .6, DARK * .5)), 12)
    for x in (17.7, 19.45): v.round([(x, .0), (x, .6), (x + .34, .6), (x + .34, 0)], drum, STEEL * .62, 12, w=.04)
    v.round([(16.4, .2), (gx, .2), (gx, 0)], barrels, lambda c: (c.lay(c.all, STEEL * .44), c.lay(step(.13, .1, np.hypot(c.b, c.c)) * (c.a > gx - .05), DARK * .3)), 7, w=0, fine=.7); v.round([(16.4, .22), (20, .22), (20, 0)], drum, DARK, 6, w=0, fine=.4)
    # Below the wings: two bombs, two thick and two slim missiles, each with fins in the army's colour. The game's damaged one has no parts of their own for those
    for i, (name, tail, hy, hz) in enumerate(HANGS):
        v.on('CHASSIS'); kind = i // 2; low = float(np.interp(abs(hy), [q[0] for q in WING], [q[3] - q[4] * .4 for q in WING])); pylon(v, (-1.9, 2.2), hy, (hz - .02, low + .12), .14, main, both=False)
        v.on(name); M = put((1.15, hy, hz)); body_, thick = rgb(40, 52, 42), 1.3 if hurt and kind == 0 else 1.45 if hurt else 1.12          # dark against the wing, a row of teeth below its front edge; on the damaged one the game hangs thicker ones
        def shell(c, kind=kind): c.lay(c.all, body_); c.lay(step(2.5, 2.6, c.a), DARK * .6); c.lay(band(1.75, 2.05, c.a, .04) * (.8 if kind == 0 else .45), (rgb(200, 166, 44), STEEL, STEEL)[kind])
        profile = ([(-3.9, 0), (-3.9, .24), (-1.6, .58), (0, .62), (1.6, .56), (3, .34), (3.9, 0)], [(-3.9, 0), (-3.9, .4), (-3.8, .45), (2.9, .45), (3.5, .36), (3.9, .2), (3.95, 0)], [(-3.9, 0), (-3.9, .24), (-3.8, .28), (2.6, .28), (3.3, .2), (3.95, 0)])[kind]
        v.round([(x, r * thick) for x, r in profile], M, shell, 10, w=.03, fine=.8); hurt or v.on(tail); vane = Wing([(.1, -2.3, -4.1, 0, .1), (1.05 if kind == 0 else .95, -3, -4.1, 0, .06)], Wing.FLAT); v.add(vane.sheets, army, [M @ put((0, 0, 0), turned(('x', 45 + k * 90))) for k in range(4)], fine=.6)
    v.on('CHASSIS')
    v.without += ['HOUSECOLOR01'] + [f'BOMB0{i}' for i in range(1, 7)] * hurt          # the army's strips are painted on the wings themselves; the game's damaged one has bombs and missiles in one another
    return v
