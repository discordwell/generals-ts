# The B-52, America's big bomber: a long tube of bronze, thin swept wings of pale gold that bend up a little, eight engines in four pairs hung ahead of them, a tall fin.
from vehicles.bombers_parts import *

REPLACES, DAMAGED = 'avbomber', 'avbomber_d'
BRONZE, GOLD, UMBER, SAND, STRAW, SHADE, POD, NIGHT, PALE, BRASS = rgb(112, 97, 57), rgb(154, 136, 82), rgb(80, 68, 40), rgb(175, 162, 106), rgb(206, 194, 139), rgb(137, 124, 75), rgb(96, 84, 52), rgb(30, 28, 22), rgb(222, 212, 180), rgb(150, 141, 92)
HULL = [(-68.5, 1.9, 6.9, 1.7, 1.7, 2, 2), (-66.5, 2.7, 6.8, 2, 2, 2.2, 2), (-52, 4.3, 6.2, 2.75, 3.1, 2.4, 2.2), (-34, 5.6, 4.7, 4.4, 4.4, 2.7, 2.5), (34, 5.6, 4.7, 4.4, 4.5, 2.7, 2.5), (38, 5.45, 4.65, 4.1, 4.4, 2.5, 2.8), (40.5, 4.95, 4.5, 3.2, 4.2, 2.3, 3), (43.3, 3.9, 4.25, 2.35, 3.5, 2.2, 2.8), (45.8, 2.2, 4.1, 1.4, 2.3, 2, 2.3), (47, .6, 4.1, .4, .6, 2, 2)]
HOOD = [(35.4, 3.9, 4.7, 4.1, 2, 2.7, 2), (37.6, 4.35, 4.7, 4.42, 2, 2.6, 2), (39.6, 4.3, 4.7, 4.2, 2, 2.5, 2), (41.4, 3.7, 4.6, 3.1, 2, 2.4, 2), (42.6, 2.9, 4.5, 1.9, 1.6, 2.3, 2)]          # the brow with the cockpit, a step above the nose
WING = [(2.8, 18.9, -7.2, 7, 2.5), (10, 14.2, -9.6, 7.1, 2.2), (20.6, 7.4, -13.2, 7.3, 1.8), (33, -.5, -17.6, 7.6, 1.35), (45, -8, -21.7, 8.15, 1), (56, -15, -25.4, 8.9, .7), (63.6, -19.8, -28, 9.5, .45), (64.9, -21.6, -28.4, 9.6, .25)]
TAIL = [(2, -45.6, -64, 7, 1.1), (10, -51.8, -64, 7.05, .8), (18.3, -58.4, -64, 7.1, .45), (19.2, -59.6, -64, 7.1, .3)]
FIN = [(0, -44.5, -61, 0, 1.3), (1.2, -46.6, -61.4, 0, 1.2), (8, -53, -64.2, 0, .8), (15.4, -59.7, -66.9, 0, .5), (16.3, -60.6, -67.2, 0, .4)]
SHEEN, DULL = .42, .46                                                            # how rough the metal of its tube is, over which the sun glides, and that of its wings
LEADING = 3.1                                                           # how wide the army's strip along the leading edge is
ENGINES = [(20.7, 7.6, 20.8), (39.9, -4.1, 9)]                          # of each pair: how far out, its back, its front

GILT = [rgb(50, 43, 23), rgb(97, 84, 46), rgb(140, 122, 70), rgb(190, 171, 106), rgb(236, 221, 162)]          # its polished bronze, from what lies in the dark to what shines

BANDS = ((0, .96), (.12, .9), (.26, .5), (.44, .27), (.66, .3), (.84, .66), (.98, .76), (1.12, .6), (1.36, .2), (1.7, .2), (2.1, .76), (2.6, .88), (3.15, .82))          # `polish`, with the ground in its belly as a third soft light

def metal(c, light=.79):
    """Warm metal of what is small or looks down: dark at its flanks, a broad soft light above."""
    up = c.N[:, 2]; c.lay(c.all, mix(np.broadcast_to(BRONZE, c.col.shape), UMBER, step(.6, -.2, up))); c.lay(.45 * step(.5, .9, up), GOLD); c.lay(.5 * step(.94, 1, up), STRAW); k = cloud(c.P * V(.5, 1, .8), .1, 23, 3); c.lay(.35 * step(.5, .64, k), UMBER); c.lay(.35 * step(.46, .32, k), GOLD); c.rough = c.all * SHEEN; c.col = c.col * light

def tube(c):
    """The tube of polished bronze: a long light along its back, a second one on each flank and a dull one along its belly. To the nose it grows paler little by little, with no line where that begins."""
    turn = np.arctan2(c.y, c.z - np.interp(c.x, (34, 40.5, 47), (4.7, 4.5, 3.9))); ahead = step(14, 46, c.x) ** 1.3; polish(c, turn, c.x, GILT, bands=BANDS, lift=.2 * ahead * step(1.9, .8, np.abs(turn))); pale = mix(mix(np.broadcast_to(STRAW * 1.1, c.col.shape), STRAW * .82, step(.45, 1.2, np.abs(turn))), mix(GILT[1], GILT[2] * 1.3, step(1.7, 2.4, np.abs(turn))), step(1.2, 2., np.abs(turn))); c.lay((.45 + .5 * step(39, 43.5, c.x)) * step(27, 45.5, c.x + 9 * (cloud(np.c_[c.x * .1, turn * 2.2, 0 * turn], 1, 8, 3) - .5)), pale); c.rough = c.all * SHEEN; return turn

def make(hurt=False, wreck=False):
    v = Flown(metal, under=.5); v.look['side'] = .66; v.look['bright'] = 1.05 if wreck else 1.36 if hurt else 1.2; v.without = ['HOUSECOLOR01', 'DOOR01', 'DOOR02']

    # The tube. One deep joint goes round it behind the wing, with a small step on each flank; its other plates are only guessed
    def skin(c):
        turn = tube(c); round_ = np.abs(turn); sheeted(c, c.x + 2, turn * 5.4, (18, 8.5), 3, .03, .1, step(30, 26, c.x), .5, .1)
        joint(c, c.x + 33.6, .26, .14)
        far = c.x + 21.5 - 1.1 * step(.6, .64, round_); gap(c, far, wide=.3, deep=.92, lip=.3); joint(c, np.where(np.abs(c.x + 20.95) < .6, (round_ - .62) * 5.4, 9), .7, .16)
        # Two wedges from the shoulders to the tail
        low, high = np.interp(c.x, (-68, -33), (.2, .36)), np.interp(c.x, (-68, -33), (1.08, 1.2)); d = np.minimum(np.abs(turn) - low, high - np.abs(turn)) * 5; on = step(-.05, .05, d) * band(-67.6, -33.9, c.x, .05) * (c.z > 4.8); c.lay(on, ARMY, team=True); joint(c, np.where(band(-67.8, -33.7, c.x, .1) > .5, d, 9), .4, .13)
        for x in (-56.5, -45): joint(c, np.where(on > .5, c.x - x, 9), .35, .12)
        c.lay(step(-66.6, -67.2, c.x), NIGHT * 1.6)
        bay = step(4.7, 4.3, c.z) * band(-36, -10.4, c.x, .1); c.lay(bay, NIGHT * .6); c.lay(bay * band(.2, .34, (c.x / 3.2) % 1, .06), UMBER * .6)          # the doors hang before it (b52_doors.py)
    if hurt:
        v.lips = STRAW * .95; v.grime = .2; v.smoked = .04; v.hits = [((-1, 20.5, 7.6), 3.6, dict(turn=52, long=1.7)), ((-15, 42, 8.2), 2.1, dict(turn=20)), ((.5, -12.5, 7.4), 2.2, dict(turn=-50)), ((-8, -29.5, 7.8), 3.4, dict(turn=-58, long=1.7)), ((-60, 8.5, 7.2), 2, dict(turn=10)), ((-56, -10.5, 7.2), 1.7, dict(turn=-40)), ((20, 1, 9), 2.1, dict(turn=12, long=2)), ((2, -2, 9), 2.6, dict(turn=-10, long=2.1)), ((-26, 1.6, 9), 1.8, dict(turn=15, long=2)), ((22, 5.6, 4.6), 2.3, dict(flank=1, turn=8, long=2)), ((-14, -5.6, 5), 2.3, dict(flank=-1, turn=-8, long=2))]; v.blazes = [((2.5, 20.5, 8.4), 4, (-1, 0, 0), 24), ((-5, -29, 8.4), 3.6, (-1, -.05, 0), 17), ((3.5, -2.2, 8.8), 2.8, (-1, -.03, 0), 26), ((-16, -48, 8.6), 2.4, (-1, -.1, 0), 14), ((-55, -.6, 20), 2.4, (-1, 0, .1), 12), ((17, -18.8, 1), 1.7, (-1, 0, 0), 12)]
    if wreck:
        v.blazes = [((8, 8, 7.6), 4.4, (-1, -.16, 0), 36), ((6, -8, 7.6), 4.4, (-1, .2, 0), 30), ((-30, -2, 8.8), 2.6, (-1, .05, 0), 24), ((-56, 11, 7), 2, (-1, 0, 0), 9)]; v.hits += [((4, 8.4, 7.6), 2.8, dict(turn=40)), ((0, -7.6, 7.6), 2.4, dict(turn=-50)), ((-31, -1.6, 8.8), 3, dict(turn=8, long=2))]
    split = -8; rows = [np.r_[np.linspace(-68.5, -66.5, 2), np.linspace(-60, -34, 5), -21, split], np.r_[split, 8, 21, 34, 36.5, 39, 41, 43, 44.6, 46, 46.7, 47]]
    v.on('CHASSIS')
    for r, ends in zip(rows, ((True, False), (False, True))): v.add(lifted(body(HULL, r, 22, ends=ends)), skin)
    v.add(lifted(body(HOOD, [35.4, 36.4, 37.6, 39, 40.2, 41.4, 42.1, 42.6], 20)), cockpit, fine=1.3)
    wings(v, hurt, wreck)
    if not wreck: engines(v, hurt)
    return v

def cockpit(c):
    """A row of panes all round its brow, two ahead and two on each flank, parted by pale bars that one counts from ahead and below, as a film shows it. Two long windows alone are a face with two eyes."""
    tube(c); way = np.degrees(np.arctan2(np.abs(c.y), c.x - 36.4)); far = np.hypot(c.y, c.x - 36.4); low = 7.12 - .3 * step(20, 70, way); d = np.maximum(np.maximum(low - c.z, c.z - low - 1.12), np.radians(way - 79) * far)
    c.col = c.col * (1 - .5 * np.exp(-((d - .12) / .2) ** 2))[:, None]; c.lay(.7 * band(.25, .6, d, .1) * (c.z > low + .5), STRAW * 1.2); glass = step(.05, -.05, d)
    c.lay(glass, mix(rgb(16, 17, 20), rgb(70, 74, 74), step(.35, 1.1, c.z - low + .5 * (cloud(c.P, .6, 4, 2) - .5)))); bars = np.max([step(.17, .1, np.abs(np.radians(way - at)) * far) for at in (0, 25, 52)], 0) * glass
    c.lay(bars, STRAW); c.bare = np.maximum(c.bare, glass); c.rough = np.where(glass * (1 - bars) > .5, .3, c.rough)

def wings(v, hurt, wreck):
    wing, tail, stands = calm(Wing(WING)), calm(Wing(TAIL)), calm(Wing(FIN))
    def plate(w, c, army_=0., flap=None, steps=(), seams=(), light=1.):
        """Stained bronze, dull: lighter ahead, darker to the flaps, and calm. Before the flaps one thin dark line that fades here and there, and that steps back a little at `steps`; there, and at its ends, a short dark notch runs to the rear edge."""
        a, deep, gold = w.chord(c), np.maximum(w.lead(c) + w.trail(c), .1), BRASS * light; c.lay(c.all, gold); c.rough = c.all * DULL
        k = cloud(np.c_[c.a, c.b, c.a * 0], .07, 31, 2); c.lay(.55 * step(.44, .72, k), gold * .74); c.lay(.5 * step(.52, .3, k), gold * 1.22); k = cloud(np.c_[c.a * .8, c.b, c.a * 0], .24, 37, 3); c.lay(.4 * step(.52, .74, k), UMBER * light); c.lay(.7 * np.exp(-((a - .33) / .15) ** 2) * (.7 + .5 * step(.45, .6, cloud(np.c_[c.a * .5, c.b, c.a * 0], .12, 33, 2))), gold * 1.5)
        for y in seams: joint(c, np.where((a < .7) & (w.lead(c) > army_), c.b - y, 9), .22, .14)
        if flap:
            on = band(*flap, c.b, .03); d = (a - .73) * deep - sum(.55 * (c.b > y) for y in steps); there = on * (.45 + .55 * step(.4, .52, cloud(np.c_[c.b * .35, c.a * 0, c.a * 0], 1, 19, 2))); c.lay(.35 * on * step(.5, .72, a) * (d < 0), UMBER * light); gap(c, d, there, .19, .8, .2)
            for y in (*flap, *steps): joint(c, np.where(d > -.1, c.b - y, 9), .66, .17)
        if army_: edged(c, w.lead(c), army_, ARMY, team=True); joint(c, w.lead(c) - army_ - .1, .32, .2)
    def winged(c):
        plate(wing, c, LEADING, (6, 54), (21.5, 38.5), (30.5,), .91); q = wing.chord(c)
        for y, x, _ in ENGINES: c.lay(.4 * np.exp(-((c.b - y) / 2.4) ** 2) * step(.5, 1, q), UMBER * .8)          # soot of the engines
        chevrons(c, c.a - 5.6, c.b - 14.2, 7.6, 1.15, PALE * .92)
    def belly(c):
        """The wing from below, as one sees it in a film and when it banks: the plates of its back, and the soot of its engines."""
        plate(wing, c, 1.1, (6, 54), (21.5, 38.5), (14.2, 30.5, 46), 1.25); c.lay(.4 * np.max([np.exp(-((np.abs(c.b) - y) / 2.6) ** 2) * step(x + 2, x - 6, c.x) for y, x, _ in ENGINES], 0), UMBER * .7); chevrons(c, c.a - 4.6, c.b - 13, 7.2, 1.15, PALE * 1.1)
    def spread(w, skin, lower, pair=None):
        """Both wings. pair: the left one and the right one when they are no longer alike, each a `Ripped` if its end is gone."""
        for q, M in zip(pair, (None, FLIP)) if pair else ((w, [np.eye(4), FLIP]),):
            for sh, paint in zip(q.sheets, (skin, lower)): v.add([sh], scorched(q, paint) if q.cuts else paint, M)
            if q.cuts: v.add(q.sheets[2:], end_of(q), M)
    hit = tailhit = None; upto = 15.9
    def upright(c):
        plate(stands, c, 0, (1.6, 13.6), (), (), .97); joint(c, c.b - 13.9, .3, .13); c.lay(.85 * step(2., 1.2, stands.lead(c)), STRAW * 1.2); chevrons(c, c.a + 55.6, c.b - 8.3, 4.4, .75, PALE * .95, slope=.6)
    if wreck:                                                            # both wings are gone: stumps, with the ends of their beams
        hit = [Ripped(WING, [(0, 12.8), (.16, 11), (.3, 13.4), (.42, 9.2), (.52, 8.4), (.64, 11.6), (.82, 12.4), (1, 10)], .6, 1), Ripped(WING, [(0, 10), (.2, 11.4), (.34, 7.6), (.44, 8), (.58, 10.6), (.74, 9), (.88, 9.6), (1, 7.4)], .6, 4)]; tailhit = [Ripped(TAIL, [(0, 12.4), (.3, 11), (.5, 8.2), (.7, 11.4), (1, 9.8)], .4, 2), tail]
        for x, y, over, long, r, M in ((9, 9, .55, 7.5, .5, None), (3, 9.5, .3, 5, .36, None), (-3.4, 9.5, .8, 6.4, .3, None), (8.4, 7, .2, 5.6, .5, FLIP), (1, 7, .7, 7, .4, FLIP)): spar(v, (x, y, 7.1), (x - long * over, y + long * (1 - .5 * over), 6.9 + over), r, M, BRONZE)
    elif hurt:                                                           # the last third of the right wing outside of its engines is gone, and the top of the fin
        right = Ripped(WING, [(0, 56.6), (.14, 57.4), (.24, 54.4), (.34, 46.8), (.42, 48), (.48, 53.6), (.62, 55), (.74, 51.6), (.86, 52.4), (1, 48.8)], .35, 1); hit = [wing, right]
        for x, y, to, over, r in ((-12.6, 44, 51.2, .62, .4), (-17.2, 48, 57.4, .6, .3)): spar(v, (x, y, 8.3), (x - over * (to - y), to, 8.7), r, FLIP, BRONZE * 1.2)
        stands = Ripped(FIN, [(0, 14.9), (.2, 15.4), (.36, 13), (.5, 9.4), (.6, 10.6), (.74, 13.4), (1, 11.8)], .2); upto = 14.2
    fins = stands.sheets
    for sh in fins[:2]: sh.normal = unit(sh.normal * V(.3, .3, 1) + V(.3, .55, 0))          # it stands upright, and would be a dark spike beside wings that lie in the sun: its light is that of a plate that leans back a little
    spread(wing, winged, belly, hit); spread(tail, lambda c: plate(tail, c, 0, (3.6, 17), light=.88), lambda c: plate(tail, c, 0, (3.6, 17), light=1.2), tailhit); v.add(fins[:2], scorched(stands, upright, 1.6) if stands.cuts else upright, fin((0, 0, 8.9)))
    if fins[2:]: v.add(fins[2:], end_of(stands), fin((0, 0, 8.9)))
    # Its front edge, broad and bare, turned up to the sun from its root to its tip: that is what one sees of a fin from ahead
    y = np.array([.2, 4, 8, 12, upto]); x, wide = np.interp(y, *np.array(FIN)[:, :2].T), np.interp(y, (0, 16), (1.05, .5)); bar = lambda c: (c.lay(c.all, rgb(232, 217, 168)), c.lay(.3 * step(.5, .62, cloud(c.P * V(1, 1, .4), .5, 6, 2)), STRAW), setattr(c, 'rough', c.all * .4))
    net = np.stack([np.stack([x - back, y, side * wide], -1) for back, side in ((1.5, .8), (.5, .76), (.06, .45), (.06, -.45), (.5, -.76), (1.5, -.8))], 1); v.add([grid(net, np.broadcast_to(unit(np.array([(.3, .75, .55), (.4, .8, .4), (.5, .85, .1), (.5, .85, -.1), (.4, .8, -.4), (.3, .75, -.55)])), net.shape))], bar, fin((0, 0, 8.9)))
    v.hull([(-40.5, 8.8), (-46.4, 10), (-61.2, 10.2), (-61, 8.4), (-41, 8.4)], .62, metal, w=.3)

def engines(v, hurt):
    """Four pairs, two round tubes side by side on a slanted pylon ahead of the wing. Hit, the right outer pair has lost one."""
    for i, (y, back, front) in enumerate(ENGINES):
        long = front - back; z = .95 if y < 30 else 1.
        def shell(c): polish(c, np.arctan2(c.b, c.c), c.a * 2 + 9 * i, GILT, 11, lift=.06); c.rough = c.all * SHEEN; joint(c, c.a - long * .62, .4, .12); c.lay(step(long - .75, long - .6, c.a), STRAW); c.lay(step(long * .2, long * .1, c.a), UMBER * .8); joint(c, c.a - long * .2, .5, .12)
        at = [M @ put((back, y + s * 1.9, z)) for M in (np.eye(4), FLIP) for s in (1, -1) if not (hurt and i and M is FLIP and s > 0)]
        v.round([(0, .95), (.2, 1.1), (long * .2, 1.45), (long * .22, 1.62), (long * .6, 1.78), (long - 1, 1.72), (long - .2, 1.5), (long, 1.32)], at, shell, 14, w=.03)
        fan(v, [M @ put((long - .02, 0, 0)) for M in at], 1.34, 14, .08, .9, STRAW, cols=14, fine=.8); v.round([(0, .95), (1.3, .8), (1.3, 0)], [M for M in at], rgb(20, 18, 17), 12, w=0, fine=.5)
        v.round([(-1.5, 0), (.9, .7)], at, rgb(84, 74, 64), 10, w=0, fine=.5)
        x = np.interp(y, [s[0] for s in WING], [s[1] for s in WING]); pale = lambda c: (metal(c), joint(c, c.z - 5.6, .3, .1), setattr(c, 'bare', c.all))
        v.hull([(x - 7.5, 7), (x + .6, 7.4), (front - 1.6, 2.6), (front - 1.2, 1.6), (back + 2.4, 1.6), (back + 1.6, 2.4)], [.3, .3, .45, .8, .8, .4], pale, w=0, at=put((0, y, 0)), both=True)
