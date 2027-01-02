# The Raptor, America's fighter: a wide flat body with an edge all round it, clipped wings, two fins that lean outwards, two flat nozzles side by side. The King Raptor and the one on the carrier are out of the same list (raptor_king.py, raptor_carrier.py).
from vehicles.air import *

REPLACES, DAMAGED = 'avraptor', 'avraptor_d'
PAINT, LIGHT, SHADE, FINS = rgb(144, 155, 147), rgb(172, 183, 173), rgb(108, 119, 114), rgb(134, 156, 149); BAND, RED, PALE = rgb(15, 16, 18), rgb(122, 34, 31), rgb(206, 214, 206)          # in the sun of a match even black shines by 15 to 20 of 255, so what shall look nearly black has to be painted black, and dull
WING = [(3.4, 4.6, -9.9, .1, .62), (5.5, 2.5, -9.35, .08, .5), (9, -1, -8.4, .02, .36), (12.4, -4.35, -7.5, -.05, .2), (13, -5, -7.35, -.06, .14)]
TAIL = [(1.9, -8.9, -12.6, -.1, .34), (5.2, -9.9, -14.7, -.1, .26), (6.6, -11.1, -16.1, -.1, .2), (9, -13.2, -15, -.1, .12)]
FIN = [(0, -3.4, -11.5, 0, .42), (5.75, -6.2, -8.9, 0, .18)]          # broad, and it leans far out, so that one looks onto it from above: the brightest place of the aircraft

def ridge(x, y):
    """The two ridges over the engines, and the valley between them: how high a place on the back lies there, 0 to 1, and how deep."""
    long = np.clip((3.6 - x) / 2.6, 0, 1); long = long * long * (3 - 2 * long); return long * np.exp(-((np.abs(y) - 1.22) / .5) ** 2), long * np.exp(-(y / .42) ** 2)

def worn(c, size=.55, seed=83, low=.3, high=.62):
    """Where old paint still is, 0 to 1: rubbed thin in places."""
    return step(low, high, cloud(c.P * V(.8, 1, 1), size, seed, 3))

BURNS = [(-4.2, 1.7, 1.3, 2.3, 2.5, .8), (3.6, -3, .9, 2.1, 2.1, .6), (-1.6, 5.6, .1, 2.4, 2.1, .5), (-2.7, -6.1, .1, 2.5, 1.5, 0), (-6, 12.1, 0, 1.8, 1.6, 0), (7.6, 1.7, 1, .95, 2.6, 0), (-11.2, 3.4, -.1, 1.9, 1.6, 0), (-12.6, -5, -.1, 1.8, 1.6, 0)]          # x, y, z, radius, how far the wind draws it back, hole

def banded(c, k):
    """The King's dark bands, by which one knows him: dull and nearly black in the sun too, a little greyer where the paint is thin."""
    c.lay(k * .97, mix(np.broadcast_to(BAND, c.col.shape), BAND * 1.9, .7 * step(.5, .75, cloud(c.P * V(.8, 1, 1), .55, 83, 3))), .98)

def sign(c, a, b, king):
    """What stands on a fin: three slanted bars, and on the King's a crown. a, b: units ahead of its middle and up (arrays). Below 0 inside."""
    if king: q = np.abs(a); top = np.where(q < .55, .98 - q * 1.5, .1 + (q - .55) * 1.3); return np.maximum(np.maximum(q - 1.25, -.72 - b), np.where(b > -.38, b - top, np.where(b > -.52, .1, -1)))
    a = a - .32 * b; return np.maximum(np.abs(b) - .72, np.min([np.abs(a - k) - .27 for k in (-.95, 0, .95)], 0))

def make(hurt=False, king=False, size=1., shift=0., part=None, singed=.35, charred=0.):
    main = coat(PAINT, LIGHT, SHADE, size=.09, seed=11)
    v = Craft(main, size=size, shift=shift); v.look['bright'] = .96          # in a match the original's stand in an older light, darker than in the sheet of check.ts, and its wings more than its body
    v.on(part or ('CHASSIS' if hurt and not king else 'CHASSIS01'))
    if hurt and charred: v.fires = [(-4.6, 2, 1.3, 2.9, .8), (3.6, -2.9, .9, 2.3, .65)]; v.singed, v.charred = singed, charred; v.look['bright'] *= 1 - .16 * singed
    elif hurt: v.singed = .25; v.seared = BURNS; v.look['bright'] *= .94          # few black burns on paint that is as pale as ever: one engine has burnt through its cover, a shell has gone in behind the right intake, and both wings and tailplanes have caught fire
    # A forebody with an edge at both sides, and behind it the wide body, whose front is the two air intakes: roofs with flat flanks, so that light and shade part along them
    def dark(c, x, y, k=.85): c.lay(k * step(.07, -.05, np.maximum(np.abs(c.x - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(np.abs(c.y) - sum(y) / 2) - (y[1] - y[0]) / 2)) * (c.N[:, 2] > .3), DARK)
    def skin(c):
        main(c); up = c.N[:, 2] > 0; c.lay(step(15.1, 15.25, c.x) * .7, SHADE * .95); c.lay(.5 * np.exp(-(c.edge / .5) ** 2) * up, LIGHT)
        if king: wave = .25 * (cloud(c.P, .5, 31, 2) - .5); banded(c, up * np.maximum(band(-.5, 2.3, c.x + wave, .12), step(1.08, .9, np.abs(c.y) + wave + .62 * step(-.3, -1.4, c.x)) * band(-9.3, 5.6, c.x, .1)))
        c.lay(~up * np.exp(-(np.minimum(np.abs(np.maximum(np.abs(c.x - 1.3) - 4.2, np.abs(np.abs(c.y) - 1.1) - 1)), np.abs(np.maximum(np.abs(c.x + 5.6) - 1.7, np.abs(np.abs(c.y) - 1.7) - .8))) / .11) ** 2) * .6, DARK)          # below, the doors of its weapons and of its wheels
        plates(c, [c.x - 15.2, np.where(up, c.x - 4.4, 9), np.where(up, c.x + 2.9, 9), np.where(up, c.x + 7.6, 9)], .22, .11); 
        dark(c, (5.1, 5.75), (.75, 1.25)); dark(c, (3.3, 3.95), (.75, 1.25)); dark(c, (6.2, 6.55), (2.55, 3.25)); hill, dip = ridge(c.x, c.y); hill, dip = (q * up * (c.x > -10.3) * (step(-.5, -1.3, c.x) if king else 1) for q in (hill, dip)); c.lay(hill * (.75 if king else .85), LIGHT * 1.06); king or c.lay(dip * .8, SHADE * .72); c.lay(up * .5 * np.exp(-((np.abs(c.y) - 2.25) / .42) ** 2) * step(3.4, 1.2, c.x), SHADE * .9)
    nose = [(19.2, .04, -.15, .04, .04, 2, 2), (17, .62, -.12, .42, .42, 1.6, 1.7), (14, 1.35, 0, .85, .9, 1.6, 1.6), (11, 1.95, .1, 1.2, 1.3, 1.6, 1.7), (8, 2.3, .1, 1.45, 1.6, 1.6, 2), (2, 2.3, .1, 1.45, 1.7, 1.6, 2)]
    v.add(body(nose, 14, 16, hard=(0, 8)), skin)
    def ringed(x, w, z, u, d, n, m, rake=0.):
        q = oval(w, u, d, n, m, 28); hill, dip = ridge(x, q[:, 0]); q[:, 1] += np.where(q[:, 1] > .5, .34 * hill - .16 * dip, 0); return np.c_[x - rake * np.maximum(np.abs(q[:, 0]) - 2, 0) + rake * .25 * q[:, 1], q + V(0, z)]
    rings = [(8.7, 3.95, .15, .95, 1.75, 1.5, 4, .75), (6.6, 4.1, .15, 1.2, 1.95, 1.4, 3.6, .4), (3.4, 4.2, .12, 1.45, 2, 1.35, 3.2), (1, 4.2, .11, 1.45, 2, 1.33, 3.1), (-2.5, 4.2, .1, 1.45, 1.93, 1.3, 3), (-6, 4.1, .05, 1.3, 1.6, 1.35, 2.6), (-9, 3.5, 0, 1, 1.1, 1.5, 2.3), (-10.4, 2.5, -.02, .7, .75, 1.9, 2.2)]
    front = ringed(*rings[0]); v.add(loft([ringed(*r) for r in rings], hard=(0, 14), ends=(False, True)), skin)
    rim, inside = mouth(front, .1, 3); v.add(rim, LIGHT); v.add(inside, hollow((8.7, 0, 0), deep=3, colour=GREY * .3))

    # Two flat nozzles side by side, their lips cut to points; it glows in them
    def petal(c): c.lay(c.all, STEEL * .95); c.col = c.col * (1 - .4 * step(-10.6, -11.9, c.x))[:, None]; plates(c, [c.x + 10.7, np.abs(c.y) - 1.1], .4, .08)
    def lips(x, z, k): return [(x + (.45 if abs(y - 1.1) < .1 else 0) * k, y, h) for y, h in ((1.98, .3 * z), (1.9, z), (1.1, z), (.3, z), (.22, .3 * z), (.22, -.3 * z), (.3, -z), (1.1, -z), (1.9, -z), (1.98, -.3 * z))]
    out = [lips(-9.6, .72, 0), lips(-10.7, .68, 0), lips(-11.9, .42, -1)]; v.add(loft(out, hard=(1, 3, 6, 8), ends=(True, False)), petal, both=True)
    rim, inside = mouth(out[-1], .07, 1.9, (1, 0, 0)); v.add(rim, petal, both=True); v.add(inside, lambda c: (c.lay(c.all, mix(np.broadcast_to(HOT, c.col.shape), CHAR, step(-11.6, -10.3, c.x))), setattr(c, 'bare', c.all)), both=True)

    # Wings with the army's colour along their front, tailplanes with its tips, two fins. Hit, the right wing has lost a piece of its flap, the left tailplane a corner and the right fin its top
    def winged(w):
        def paint(c):
            main(c); c.col *= .9; d = np.minimum(w.trail(c), w.tip(c)); up = c.LN[:, 2] > 0; c.lay(.55 * step(1, .5, d), SHADE); c.lay(.4 * band(2.2, 5, w.lead(c), 1.2) * band(5, 11.5, c.b, 1.5), LIGHT)
            if king:
                q = w.chord(c) + .07 * (cloud(c.P, .8, 91, 3) - .5); b = c.b + .5 * (cloud(c.P, .9, 92, 3) - .5); aft = step(.72, .78, q) * band(5.3, 11.7, b, .22); banded(c, up * np.maximum(band(2.3, 4.15, w.lead(c) + .35 * (cloud(c.P, .6, 93, 3) - .5), .16), aft))
                line = np.maximum(np.exp(-((w.chord(c) - .705) * (w.lead(c) + w.trail(c)) / .1) ** 2) * band(5.1, 12, c.b, .1), step(.7, .72, w.chord(c)) * np.exp(-((c.b - 11.95) / .1) ** 2)); c.lay(up * line * .8 * worn(c, .9, 95, .42, .56), RED)
            flaps(c, w, (5.4, 8.6, 12), .24, .32); mark(c, c.a + 4.4, c.b - 7.9, 2.1 if king else 2.5, on=up); edged(c, w.lead(c), 2.1, ARMY, team=True)
            if w.cuts: ragged(c, w.torn(c), 1.9)
        return paint
    def tailed(w):
        def paint(c):
            main(c); c.col *= .9; c.lay(.45 * step(.8, .4, w.lead(c)), SHADE); plates(c, [w.root(c) - 1.2], .25); d = w.tip(c) + .55 * w.trail(c)
            if king: d = d + .3 * (cloud(c.P, .8, 94, 2) - .5); c.lay(step(2.95, 2.75, d) * .8 * worn(c, .9, 95, .36, .5), RED); banded(c, step(2.7, 2.35, d)); edged(c, w.lead(c), 1.5, ARMY, team=True)
            else: edged(c, d, 3.3, ARMY, team=True)
            if charred: run = 1.1 * cloud(c.P * V(.22, 1, 1), .7, 87, 3) - .55; c.team = c.team * (1 - .6 * step(6.6, 4.5, c.b + 3 * run)); sooty(c, CHAR * 1.6, .94 * step(8.6, 2.6, c.b + 7 * run) * (1 - .7 * c.team))          # the smoke of the engine beside it runs over it, darkest at its root
            if w.cuts: ragged(c, w.torn(c), .9)
        return paint
    def finned(w):
        def paint(c):
            outer = c.LN[:, 2] < 0; c.lay(c.all, FINS * (1.08 if king else 1)); c.col *= (.94 + .12 * step(0, 5.5, c.b))[:, None]; c.lay(.5 * step(.5, .15, w.lead(c)), PALE); c.col *= np.where(outer, 1.3, 1)[:, None]          # the outer side hangs in the shade whenever the aircraft banks
            if king: c.lay(step(1.95, 1.75, w.trail(c)) * .85 * worn(c, .9, 95, .3, .45), RED); edged(c, w.trail(c), 1.7, BAND); edged(c, w.trail(c), .34, PALE, .08)
            else: edged(c, w.trail(c), 1.35, PALE, .07); plates(c, [w.trail(c) - 1.5], .6, .15)
            c.lay(step(.07, -.05, sign(c, c.a + 6.7 if king else c.a + 6.55, c.b - 2.05, king)) * .95, np.where(outer[:, None], WHITE * 1.15, PALE * 1.08)); edged(c, 5.75 - c.b, .55, ARMY, team=True)
            if w.cuts: ragged(c, w.torn(c), .8)
        return paint
    bite = [(7.1, 0), (7.3, 1.5), (7.9, 1.1), (8.3, 2.5), (8.9, 1.9), (9.4, 2.9), (9.9, 1.3), (10.3, 1.5), (10.5, 0)]; corner = [(5.8, 0), (6.2, .9), (6.8, 1), (7.3, 2.1), (7.9, 1.5), (8.4, 1.3), (9, .5)]; top = [(3.9, 0), (4.2, .5), (4.8, .5), (5.2, 1.1), (5.75, 1)]
    stand = fin((0, 2.45, .75), 38)
    for stations, paint, at, left, right in ((WING, winged, np.eye(4), (), bite), (TAIL, tailed, np.eye(4), corner, ()), (FIN, finned, stand, (), top)):
        for cut, M in ((left, at), (right, FLIP @ at)) if hurt else (((), at),): w = Wing(stations, bite=cut); v.add([w.top] + raised([w.under], at, .85) if stations is FIN else w.sheets, paint(w), M, both=not hurt)
    if hurt:                                                             # ribs in the torn wing, and the cover over the burnt engine stands open
        for y, x, long in ((7.9, -6.7, 1.1), (8.9, -5.9, 1.6), (9.7, -6.2, 1.2)): v.box((x - long, x + .4), (-y - .09, -y + .09), (-.08, .1), lambda c: (c.lay(c.all, STEEL * .8), c.lay(step(-.1, .5, c.a), CHAR)), w=.03)
        v.box((-9, -6.3), (1.2, 2.7), (1.1, 1.2), lambda c: (main(c), c.lay(step(-.2, .2, -c.LN[:, 2]), CHAR), ragged(c, np.minimum(1.35 - np.abs(c.a), .75 - np.abs(c.b)), .5, .1)), at=[hinged((-6.3, 2, 1.15), ('y', 24), ('z', 9))], w=.04)
    canopy(v, (5.7, 12.5), 1.02, .95, 1.42, peak=.5, frames=(8.1,), frame=PAINT * .7, crew=(9.9,), tint=rgb(92, 88, 70), drop=(-.2, .35), n=1.8)
    # Below each wing two slim missiles on their pylons
    for y, x in ((6.4, -3.6), (8.9, -4.9)):
        pylon(v, (x - 1.3, x + 1.5), y, (-.72, .05), paint=SHADE); missile(v, put((x, y, -.95)), 6.2, .22, lambda c: (c.lay(c.all, WHITE), c.lay(band(.6, .85, c.a, .04), SHADE)), both=True, fine=.6)

    # In the army's colour too: the probe at the nose and the sting between the nozzles
    v.on('HOUSECOLOR01')
    v.round([(18.8, .2), (20, .1), (21.5, .04), (21.6, 0)], put((0, 0, -.15)), army, 6, w=0); v.round([(-13.2, 0), (-13, .16), (-10.2, .36), (-9.4, .36)], put((0, 0, .2)), army, 6, w=0)
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.jet(rank_finds.raptor(make(hurt), hurt), hurt, (5.7, 12.5))
