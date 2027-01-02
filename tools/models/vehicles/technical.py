# The Technical of the GLA, a civil car with a machine gun on its bed, in three bodies so that no two in a row look alike: here what they share and the pick-up; technical_van.py and technical_jeep.py name the other two.
# The gun and the man at it are a model of the game's own. He walks round the post at `DUM_TURRET`, up to 7 units from it, so each bed is empty and its floor lies where his feet are.
from vehicles.quad_parts import *

REPLACES, DAMAGED = 'uvtechtrck', 'uvtechtrck_d'
OCHRE, PALE, BROWN, RUSTY = rgb(208, 173, 84), rgb(222, 202, 140), rgb(150, 112, 62), rgb(142, 84, 48)
CREAM, GREEN, TIN, BLACK = rgb(214, 196, 146), rgb(118, 122, 86), rgb(158, 154, 146), rgb(58, 56, 52)
trim = coat(BLACK, BLACK * 1.3, BLACK * .8)

def worn_out(c, sill=2.3, seed=11, much=1.):
    """What one sees from as near as a film goes: rust that eats its way up from the sill and along the edges, chips down to the metal, and brown water that has run down. Seen from where one plays it is only a warmer tone."""
    side, keep = step(.3, .6, 1 - np.abs(c.N[:, 2])), 1 - c.team; low = np.exp(-np.maximum(c.z - sill, 0) / .55) * side; rim = np.exp(-(c.edge / .3) ** 2); n, fine = cloud(c.P * V(1, 1, 1.3), 1.1, seed + 31, 3), cloud(c.P, 2.6, seed + 37, 2)
    c.lay(keep * much * .5 * side * step(.52, .74, cloud(c.P * V(2.6, 2.6, .3), .9, seed + 41, 2)) * step(7, 3, c.z), rgb(128, 78, 42)); eaten = np.maximum(step(.72, .98, low + .62 * (n - .2)), step(.78, .96, .55 * rim + .75 * n)); c.lay(keep * much * .85 * eaten, RUSTY * (.72 + .5 * fine)[:, None])
    chip = step(.72, .77, fine + .07 * rim + .05 * low) * step(.47, .55, n); c.lay(keep * much * chip, rgb(74, 52, 40)); c.lay(keep * much * .7 * step(.67, .71, fine + .07 * rim + .05 * low) * (1 - chip) * step(.47, .55, n), PALE * 1.05)
def rusted(paint, sill=2.3, seed=11, much=1.): return lambda c: (paint(c), worn_out(c, sill, seed, much))
def two_tone(up, down, at, seed=11):
    """Old paint in two colours with a dull strip of chrome between them, `at` so high."""
    a, b = aged(up, PALE, up * .8, .5, seed, rust=RUSTY), aged(down, down * 1.2, down * .8, .5, seed + 1, rust=RUSTY)
    def paint(c):
        b(c); low = c.col.copy(); a(c); side = step(.3, .6, 1 - np.abs(c.N[:, 2])); k = side * step(at + .05, at - .05, c.z); c.col = mix(c.col, low, k); worn_out(c, 2.3, seed)
        strip, gone = side * band(at - .27, at + .27, c.z, .04), step(.60, .66, cloud(c.P * V(.7, .7, 2), .7, seed + 3, 2)); c.lay(strip * (1 - gone), TIN * (1.0 + .5 * np.exp(-((c.z - at - .1) / .09) ** 2) - .25 * step(-.02, -.2, c.z - at))[:, None], .45); c.lay(strip * gone * .8, rgb(104, 72, 50)); c.lay(side * np.exp(-((c.z - at + .36) / .08) ** 2) * .6, BLACK)
    return paint
def hinge(at, *turns): return put(at, turned(*turns)) @ put(-V(*at))           # bent about this place
def arch(x, r, low): return [(x + r * 1.28 * k, max(low, 2.1 + r * 1.06 * h)) for k, h in ((1, -1), (.95, .55), (.55, 1), (-.55, 1), (-.95, .55), (-1, -1))]
def lips(c, r, *axles):
    """A dark rim round each wheel's arch, so that one sees the wheels."""
    for x in axles: c.lay(step(.5, .8, c.LN[:, 1]) * step(r * 1.5, r * 1.42, np.hypot(c.x - x, (c.z - r) * 1.08)) * .8, BLACK)
def door(c, x0, x1, z0, z1):
    side = step(.5, .8, np.abs(c.N[:, 1])); seam(c, side, rounded(c.x, c.z, (x0, x1, z0, z1), .4), .07, .5); c.lay(side * step(.05, -.05, rounded(c.x, c.z, (x0 + .3, x0 + 1.2, z1 - .75, z1 - .45), .1)), DARK)
def glass(c, *panes):
    """Panes: (the side they look to, `x+` ahead, `x-`, `y+`, `y-` or both sides, `y`; its middle across, half its width, from z, to z; what has hit it: nothing, `smashed`, or the stars of bullets, (across, up, radius), the first two in parts of half its width and of its height)."""
    for side, mid, half, lo, hi, hit in panes:
        n = c.N[:, 'xy'.index(side[0])]; on = step(.45, .7, {'+': n, '-': -n}.get(side[1:], np.abs(n))); q = (c.y if side[0] == 'x' else c.x) - mid; d, up = rounded(q, c.z, (-half, half, lo, hi), .35), (c.z - lo) / (hi - lo); pane(c, on, d, up)
        if hit == 'smashed': smashed(c, on, d, q / half, up * 2 - 1, seed=int(half * 10))
        else: [star(c, on * step(0, -.1, d), q - a * half, (up - b) * (hi - lo) * 1.1, r, i) for i, (a, b, r) in enumerate(hit)]
def front(v, x, y, z, hurt, size, wide=3.4, low=3.6, high=6, turn=None):
    """Lamps, of which one is shot out when it is hit, each with an orange one by it, and between them a grille. size: half the width and height of a lamp. turn: (across, up) from its middle to that of the orange one, and half the size of that."""
    for s in (1, -1):
        lamp(v, put((x + .08, s * y, z)), size, 'dead' if hurt and s < 0 else 'lit', False); a, b, w, h = turn; v.box((x - .3, x + .16), (s * (y + a) - w, s * (y + a) + w), (z + b - h, z + b + h), lambda c: (c.lay(c.all, DARK * .8), c.lay((c.LN[:, 0] > .9) * step(.08, .14, c.edge), rgb(240, 124, 30) * 1.7, .25)), w=0, fine=1.3)
    def bars_(c): trim(c); c.col = c.col * (1 + 1.1 * band(.25, .75, (c.c / .55) % 1, .1))[:, None]; c.lies -= 1
    v.box((x - .5, x + .12), (-wide, wide), (low, high), bars_, w=.08)
def wheels(v, at, r, hurt, rim=TIN): tyres(v, at, r, 1.65, aged(rim * 1.2, rim * 1.35, rim, .2, rust=RUSTY), skew=-6 if hurt else 0)
def daubed(c, on, a, b, wide, high, brush=.2, seed=5, colour=rgb(236, 234, 226) * 1.25):
    """One broad stripe in white paint, laid on with a brush and worn thin since. a, b: along and up from where it begins. No writing, not even a ghost of it: from afar a row of strokes is one, and so is a stripe with gaps."""
    k = band(.28 * high, .78 * high, b + .1 * np.sin(a * .9), .08) * band(.1 * wide, 5.4 * wide, a, .1) * (.62 + .38 * step(.3, .6, cloud(np.c_[a * .35, b * 3, a * 0], .9, seed, 2))); c.lay(on * k, colour); return on * k
def plate(c, on, a, b, wide, high, seed=3):
    """A pale number plate, where a and b are 0 its middle, with nothing on it but dirt."""
    d = rounded(a, b, (-wide, wide, -high, high), .06); c.lay(on * step(.06, -.02, d), rgb(214, 212, 202) * 2.1); c.lay(on * band(-.11, -.05, d, .02) * .5, DARK)
    c.lay(on * step(-.1, -.16, d) * .45 * step(.45, .7, cloud(c.P, .8, seed, 2)), rgb(96, 82, 66)); c.bare = np.maximum(c.bare, on * step(.06, -.02, d))
def under(paint): return lambda c: (paint(c), c.lay(step(.5, .8, np.abs(c.N[:, 1])), rgb(8, 8, 8), .95))          # what one sees through the arches of the wheels is black
def chest(v, x, y, z, paint):
    """A box over a rear wheel, by which one sees no floor and no sky through its arch: outside black, and inside the colour of the bed."""
    v.box(x, y, z, lambda c: (paint(c), c.lay(c.all * .3, TIN), c.lay(step(.5, .8, c.LN[:, 1]), rgb(8, 8, 8), .95)), both=True, w=.1)
def mirror(v, x, y0, y1, z0, z1, hurt): v.box((x, x + .4), (y0, y1), (z0, z1), trim, both=not hurt, w=.1); v.box((x + .1, x + .3), (y0 - .9, y0 + .2), (z0 + .1, z0 + .35), trim, both=not hurt, w=0)
def spare(v, M, r, wide, rim):
    """A wheel that is carried."""
    def skin(c): q = np.hypot(c.b, c.c) / r; way = np.arctan2(c.c, c.b) / (2 * np.pi); rim(c); c.lay(step(.58, .62, q), RUBBER * 1.15, .95); c.col = c.col * (1 - .3 * step(.9, .96, q) * band(0, .45, (way * 22) % 1, .1) - .3 * np.exp(-((q - .5) / .05) ** 2) + .2 * band(.68, .75, q, .03))[:, None]; c.lay(step(.14, .1, np.hypot(q - .38, ((way * 5) % 1 - .5) * 2 * np.pi / 5 * q)), DARK)
    v.round([(0, r * .9), (wide * .25, r), (wide * .75, r), (wide, r * .86), (wide * .98, r * .62), (wide * .75, r * .52), (wide * .75, 0)], M, skin, 16, w=0)


def make(hurt=False, coats=None):
    """The pick-up: long, with a lowered tailgate behind and a ram with spikes before it."""
    main, other = coats or (two_tone(OCHRE, BROWN, 4.75), two_tone(GREEN, GREEN * .8, 4.75, 5)); v = Vehicle(main); v.on('CHASSIS')
    if hurt: v.fires, v.singed = [(12, 2.5, 6.3, 3.9), (-11.4, -4.4, 4.2, 7.2), (-3, -4.6, 5.2, 4.2)], .35          # one behind, where a shell has torn off the corner
    v.hull([(-14.2, 2.7), (-13.8, 1.7), (13, 1.7), (13.7, 2.7)], 4.3, trim, fine=.3)

    # The bed: a ribbed floor, thin walls with boxes over the wheels, the gate let down behind on its chains
    v.box((-14.4, -1.3), (-5.3, 5.3), (2.5, 2.94), lambda c: grooves(c, c.y, .9, rgb(186, 180, 172), .5), w=.04)
    low = [(-1.4, 6.3), (-1.4, 2.3), *arch(-7.39, 1.91, 2.3), (-14.1, 2.4), (-14.4, 3.2)]; rear = [(-14.4, 6.3), *low]; hole = [(-14.4, 3.2), (-13.7, 3.9), (-13.1, 3.7), (-12.6, 4.7), (-11.8, 4.5), (-11.2, 5.5), (-10.4, 5.3), (-9.9, 6.3)]          # its corner behind is torn off when it is hit
    def broken(c): wall(c); c.u, c.v = c.a, c.c; torn(c, hole, 1); c.bare = np.maximum(c.bare, .6)
    def wall(c): main(c); shots(c, [(-11.6, 5.95, 5.1), (-10.2, 5.95, 4.5), (-4.4, 5.95, 5)] if hurt else []); lips(c, 1.91, -7.39); c.lay(step(.8, .95, c.N[:, 2]) * .6, TIN); inner = step(.5, .8, -c.LN[:, 1]); c.col = c.col * (1 - .15 * inner)[:, None]
    out = hinge((-2, 5.5, 2.6), ('x', -3.5), ('z', -.6)) if hurt else None
    v.hull(rear, (5.35, 5.95), wall, at=out); v.hull([*low, *hole[1:]], (5.35, 5.95), broken, at=FLIP, w=.06) if hurt else v.hull(rear, (5.35, 5.95), wall, at=FLIP)
    chest(v, (-10, -4.8), (4.5, 5.37), (2, 4.35), main)
    gate = put((-14.4, 0, 2.8), turned(('y', -9), ('x', 7)) if hurt else turned(('y', -2))); off = [(-3.55, -1.3), (-2.9, -1.9), (-3.05, -2.8), (-2.1, -3.2), (-1.9, -4.2), (-1, -4.3), (-.8, -5)]
    def inner(c):
        """The gate's inside, which lies open: dark and rusty, three fields pressed into it, a latch, and along its end a bar of bare steel, by which the bed has an end."""
        main(c); up = step(.6, .9, c.LN[:, 2]); c.lay(up, rgb(84, 62, 46)); c.lay(up * step(.42, .62, cloud(c.P * V(1, .5, 1), .5, 12, 3)) * .8, rgb(122, 70, 40)); c.lay(up * step(.5, .7, cloud(c.P, .7, 15, 2)) * .6, rgb(46, 38, 32))
        for y in (-3.3, 0, 3.3): d = rounded(c.a, c.b, (-2.75, -.55, y - 1.45, y + 1.45), .25); c.col = c.col * (1 - .42 * up * step(.06, -.1, d) + .35 * up * np.exp(-((d - .14) / .1) ** 2))[:, None]
        c.lay(up * step(.05, -.05, rounded(c.a, c.b, (-2.5, -2.1, -.7, .7), .1)), TIN * 1.1); c.lay(up * step(-.3, -.12, c.a) * .7, DARK)
        if hurt: c.u, c.v = c.a, c.b; torn(c, off, 2)
    v.stack([(0, -5), (0, 5), (-3.55, 5), *off] if hurt else [(0, -5), (0, 5), (-3.55, 5), (-3.55, -5)], [(-.18, 0), (.18, 0)], inner, at=[gate], w=.05)
    steel = aged(rgb(176, 176, 172) * 1.1, rgb(206, 206, 202) * 1.1, rgb(140, 140, 138), .4, 9)
    v.box((-3.78, -3.2), (-.9 if hurt else -5.05, 5.05), (-.24, .36), steel, at=[gate], w=0)
    if hurt: v.box((-.3, .3), (-1.5, 1.5), (-.28, .28), steel, at=[gate @ put((-3.15, -2.2, .2), turned(('z', -24), ('x', -14)))], w=0)
    hold = lambda s: (gate @ V(-3.3, s * 4.85, .25, 1))[:3]; v.tube([(-14.35, 5.25, 5.7), hold(1)], .09, BLACK, 4); hurt or v.tube([(-14.35, -5.25, 5.7), hold(-1)], .09, BLACK, 4)          # two stays; one has gone with the corner of the wall
    v.hull([(-15.9, 2.7), (-15.9, 1.8), (-14.6, 1.8), (-14.6, 2.7)], 5.9, trim, w=.2)

    # Cab and bonnet
    nose = [(-1.5, 6.45), (5.7, 6.6), (13.2, 6.05), (13.75, 5.5), (13.75, 3), (13.2, 2.4), *arch(9.89, 1.91, 2.3), (-1.5, 2.3)]
    def side(paint, *hits): return lambda c: (paint(c), lips(c, 1.91, 9.89), door(c, -.9, 4.9, 2.7, 6.9), seam(c, step(.5, .8, np.abs(c.N[:, 1])), c.x - 5.5), shots(c, hits if hurt else []))
    v.hull(nose, (4.4, 5.95), side(main, (.4, 5.95, 5.6), (1.9, 5.95, 5), (3.3, 5.95, 5.5), (7, 5.95, 5.4)), w=.28); v.hull(nose, (4.4, 5.95), side(other, (2.6, 5.95, 5.7), (4, 5.95, 5.2)), at=FLIP, w=.28)
    v.box((-1.5, 13.6), (-4.45, 4.45), (2.9, 6), under(main), fine=.6)
    def bonnet(c):
        main(c); up = step(.7, .9, c.N[:, 2]); c.col = c.col * (1 + .1 * up * np.exp(-(c.y / .5) ** 2))[:, None]; seam(c, up, np.abs(c.y) - .55, .08, .3); c.lay(up * step(.05, -.05, rounded(c.x, np.abs(c.y), (5.95, 6.6, 1, 4), .15)), DARK)
        c.lay(up * step(.08, -.08, rounded(c.x, c.y, (10.4, 12, 1.6, 3.4), .15)) * .75, TIN); shots(c, [(7.6, -2.6, 6.9), (9.2, -1.4, 6.8), (10.9, -3, 6.6)] if hurt else [])
    lid = hinge((5.6, 0, 7), ('y', -8), ('z', 3)) if hurt else None
    v.hull([(5.5, 5.6), (13.3, 5.6), (13.3, 6.2), (12.9, 6.5), (5.5, 7.05)], [4.7, 4.5, 4.5, 4.4, 4.7], bonnet, w=.2, at=lid)
    def cabin(c): main(c); c.lay(c.all * .25, PALE); glass(c, ('x+', 0, 4.45, 6.95, 9.15, 'smashed' if hurt else [(-.5, .5, .36), (-.28, .74, .22), (.52, .42, .3)]), ('x-', 0, 4.45, 6.95, 9.15, [(-.3, .5, .42), (.35, .6, .32)] if hurt else [(.3, .55, .3)]), ('y+', 1.75, 2.3, 7, 9.1, 'smashed' if hurt else [(-.35, .62, .26), (.3, .4, .2), (-.02, .3, .13)]), ('y-', 1.75, 2.3, 7, 9.1, [(.4, .6, .24), (-.25, .42, .18)])); seam(c, step(.5, .7, c.N[:, 0]), c.y, .08, -.5)
    v.hull([(-1.45, 6.3), (5.6, 6.5), (3.9, 9.45), (-.75, 9.45)], [5.6, 5.6, 4.9, 4.9], cabin)
    mirror(v, 4.7, 5.75, 6.4, 6.8, 7.9, hurt)
    front(v, 13.7, 4.8, 4.95, hurt, (.92, .62), 3.7, 3.7, 5.7, (0, -1, .8, .2))
    v.hull([(13.9, 3.3), (13.9, 2.2), (14.9, 2.2), (14.9, 3.3)], 5.9, lambda c: (trim(c), c.lay(c.all * .5, TIN)), w=.2)

    # The ram: posts and rails of pipe, and spikes
    ram = hinge((14.9, 0, 3), ('x', 6), ('z', 5)) if hurt else np.eye(4); pipe = lambda c: (trim(c), c.lay(step(.60, .8, cloud(c.P, .5, 7, 2)) * .6, RUSTY))
    for y in (5, 2.2, -2.2, -5): v.tube([(15.3, y, 2.2), (15.4, y, 7.5)], .27, pipe, 6, at=ram)
    for z in (7.2, 4.6): v.tube([(15.4, -5.2, z), (15.4, 5.2, z)], .24, pipe, 6, at=ram)
    v.box((14.2, 15.4), (-.25, .25), (2.6, 3), pipe, at=[put((0, y, 0)) for y in (2.2, -2.2)], w=0)
    v.round([(0, .32), (3.6, .04)], [ram @ put((15.5, y, z), turned(('z', a), ('y', b))) for y, z, a, b in ((5, 7.2, 6, 4), (-5, 7.2, -6, 4), (5, 2.9, 6, -4), (-5, 2.9, -6, -4), (2.2, 4.6, 0, 0), (-2.2, 4.6, 0, 0))][:5 if hurt else 6], lambda c: c.lay(c.all, TIN * .95), 6, w=0)
    wheels(v, {'TIRE01': (9.89, 5.55, 1.91), 'TIRE02': (9.89, -5.55, 1.91), 'TIRE03': (-7.39, 5.55, 1.91), 'TIRE04': (-7.39, -5.55, 1.91)}, 1.91, hurt, rgb(206, 196, 180))

    v.on('HOUSECOLOR01', lean=put((.1, 0, .12), turned(('x', 2), ('z', 2))) if hurt else None)
    v.stack([(4.2, 4.95), (4.2, -4.95), (4.05, -5.1), (-1.35, -5.1), (-1.35, 5.1), (4.05, 5.1)], [(9.38, 0), (9.8, .05)], roof(-1.35, 4.2, 5.1, .5, (), [(1.2, -2.3, .9), (.2, 2.9, .7)], 2), w=0)
    return v

def various(hurt=False):
    """Half of them are made out of two cars; the rails of the bed have what comes with the rank."""
    from vehicles import finds, rank_finds, technical_mixed; return finds.dealt(technical_mixed.pickup(hurt, rank_finds.bed(make(hurt), hurt, (-14.3, -1.5), 5.65, 6.3, 5.97, (-3.3, 4.6))))


def van(hurt=False):
    """The van: short and high, its roof cut off behind the seats, a spare wheel at its back. The man stands on boards laid over the load."""
    main, other = two_tone(rgb(152, 127, 68), BROWN * .76, 4.9, 21), two_tone(CREAM, BROWN, 4.9, 31); v = Vehicle(main); v.on('CHASSIS')
    if hurt: v.fires, v.singed = [(11.4, -2.4, 6.6, 4.2), (-8.6, 2.6, 7.2, 6.2)], .3
    checker = lambda c: (tread_plate(c, c.y, np.where(np.abs(c.N[:, 2]) > .6, c.x, c.z) + .2, .66, rgb(160, 160, 168) * (1.2 if hurt else 1.5), rgb(52, 52, 56)), c.lay(c.all * .4 * step(.5, .7, cloud(c.P, .4, 31, 2)), rgb(60, 54, 48)))
    v.hull([(-12.2, 2.7), (-11.8, 1.8), (12.2, 1.8), (12.8, 2.7)], 4.6, trim, fine=.3)
    low = [(-12.4, 6.9), (8.6, 6.9), (12.4, 6.35), (12.95, 5.8), (12.95, 3), (12.4, 2.3), *arch(10.36, 2.12, 2.2), *arch(-7.58, 2.12, 2.2), (-12, 2.3), (-12.4, 3)]
    def side(paint, *hits): return lambda c: (paint(c), lips(c, 2.12, 10.36, -7.58), door(c, 1.2, 7.4, 2.7, 7.2), seam(c, step(.5, .8, np.abs(c.N[:, 1])), c.x - 8.1), seam(c, step(.5, .8, np.abs(c.N[:, 1])), c.x + .2), shots(c, hits if hurt else []))
    v.hull(low, (5, 6.45), side(main, (2.4, 6.45, 6), (3.9, 6.45, 5.5), (5.6, 6.45, 5.9), (-3, 6.45, 5.9)), w=.28); v.hull(low, (5, 6.45), side(other, (4.6, 6.45, 5.9), (6.2, 6.45, 5.4), (-4.4, 6.45, 5.8)), at=FLIP, w=.28)
    v.box((-12.4, 12.8), (-5.05, 5.05), (2.9, 6.3), under(main), fine=.6)
    # What is left of the load space: a floor of ribbed sheet iron, the palest thing on it, by which one knows it from above, and two walls that lean inwards
    v.box((-12.1, .1), (-5.9, 5.9), (6.6, 7.1), lambda c: grooves(c, c.y, 1.05, rgb(206, 204, 198), .8, .42), w=.04)
    def panel(c):
        main(c); out = step(.5, .8, c.LN[:, 1])
        for x in (-9.9, -3.7): seam(c, out, rounded(c.a, c.c, (x - 2.4, x + 2.6, 7.3, 9.2), .3), .1, .28)
        c.lay(out * step(.1, -.1, rounded(c.a, c.c, (-11.2, -8.4, 7.5, 8.9), .15)) * .5, PALE)
    walls = solid([[(-12.35, y + a, z) if x < 0 else (.2, y + a, z) for x, a, z in ((-1, 0, 6.8), (1, 0, 6.8), (1, -.95, 9.55), (-1, -.95, 9.55))] for y in (6, 6.4)])
    ripped = FLIP @ hinge((0, 6.2, 6.9), ('x', -7), ('z', .7)) if hurt else FLIP; v.add(walls, panel); v.add(walls, panel, ripped)
    v.on('HOUSECOLOR01'); v.box((-12.35, .1), (4.85, 5.55), (9.38, 9.7), army, w=0, at=[np.eye(4), ripped]); v.on('CHASSIS')
    # Where the bed ends: a dark sill of tread plate across the back door, and a black post at each corner that rises to the wall
    v.box((-12.55, -11.2), (-6.3, 6.3), (6.5, 7.28), lambda c: tread_plate(c, c.y, np.where(c.N[:, 2] > .6, c.x, c.z), .66, rgb(112, 112, 118), rgb(34, 34, 36)), w=.06)
    v.add(solid([[(x, 6.42, 6.9), (x, 5.5, 9.45), (x, 5, 9.45), (x, 4.35, 7.2), (x, 4.35, 6.9)] for x in (-12.6, -12.15)], .05), lambda c: (trim(c), c.lay(c.all * .7, DARK)), [np.eye(4), ripped])
    spare(v, put((-12.45, -2.4, 5.7), turned(('z', 180))), 2, 1.3, aged(TIN, TIN * 1.2, TIN * .8, rust=RUSTY)); v.hull([(-13.8, 3.3), (-13.8, 2), (-12.5, 2), (-12.5, 3.3)], 6.6, checker, w=.08)
    v.box((-12.6, -12.3), (3, 4.4), (4.7, 5.2), rgb(150, 50, 36), both=True, w=.05)

    # Seats and bonnet
    def cabin(c): main(c); glass(c, ('x+', 0, 5.1, 7.3, 9.25, 'smashed' if hurt else [(-.72, .7, .32), (.38, .74, .25), (.66, .36, .36)]), ('y+', 4, 2.2, 7.2, 9.1, [(.2, .5, .38)] if hurt else [(.3, .55, .24), (-.35, .4, .16)]), ('y-', 4, 2.2, 7.2, 9.1, 'smashed' if hurt else [(-.3, .6, .22)])); c.lay(step(.5, .7, -c.N[:, 0]), BROWN * .8)
    v.hull([(0, 6.7), (8.7, 6.7), (6.1, 9.4), (0, 9.4)], [6.3, 6.3, 5.45, 5.45], cabin)
    def bonnet(c): main(c); up = step(.7, .9, c.N[:, 2]); seam(c, up, c.x - 9.4); seam(c, up, c.y, .1, .3); c.lay(up * step(.05, -.05, rounded(c.x, np.abs(c.y), (8.85, 9.2, 1, 4.6), .1)), DARK); c.lay(up * step(.08, -.08, rounded(c.x, c.y, (10.2, 11.8, 1.6, 4), .15)) * .7, TIN); shots(c, [(9.8, 1.2, 7), (11.4, 3, 6.8)] if hurt else [])
    v.hull([(8.3, 6), (12.6, 6), (12.6, 6.5), (12.2, 6.75), (8.3, 7.2)], [5.3, 5.1, 5.1, 5, 5.3], bonnet, w=.2, at=hinge((8.4, 0, 7.1), ('y', -16), ('z', -2)) if hurt else None)
    front(v, 12.95, 4.95, 5.4, hurt, (.85, .68), 3.9, 4, 6.1, (0, -1.1, .8, .3))
    v.hull([(13, 3.4), (13, 2), (14.05, 2), (14.05, 3.4)], 6.8, checker, w=.08, at=put((.0, 0, -.4), turned(('x', 4))) if hurt else None)
    mirror(v, 7.2, 6.3, 7, 7, 8.2, hurt)
    wheels(v, {'TIRE01': (10.36, 6.15, 2.12), 'TIRE02': (10.36, -6.15, 2.12), 'TIRE03': (-7.58, 6.15, 2.12), 'TIRE04': (-7.58, -6.15, 2.12)}, 2.12, hurt, rgb(206, 196, 180))

    v.on('HOUSECOLOR01', lean=put((.1, 0, .12), turned(('x', -2))) if hurt else None)
    v.stack([(6.35, 5.35), (6.35, -5.35), (6.15, -5.55), (.1, -5.55), (.1, 5.55), (6.15, 5.55)], [(9.35, 0), (9.7, .05)], roof(.1, 6.35, 5.55, 0, (-3.9, -1.95, 0, 1.95, 3.9), [(1.7, 2.9, .8)], 3), w=0)
    return v


def jeep(hurt=False, coats=None):
    """The cross-country car: square and upright, flat mudguards, its spare wheel on the bonnet, the tailgate half let down."""
    SAND = rgb(186, 164, 118); main, other = coats or (rusted(aged(SAND, PALE, SAND * .8, .5, 41, rust=RUSTY), 2.8, 41), rusted(aged(GREEN * 1.1, GREEN * 1.3, GREEN * .8, .4, 42, rust=RUSTY), 2.8, 42)); v = Vehicle(main); v.on('CHASSIS')
    steel = aged(rgb(96, 98, 102), rgb(126, 126, 128), rgb(66, 68, 72), .35, 9)
    if hurt: v.fires, v.singed = [(10, 3, 7.3, 3.5), (-7.6, -4.4, 4.8, 6.8), (-1.2, -5, 7, 4.8)], .35          # a fire behind, where a shell has torn off the corner, and up to the door
    v.hull([(-9.8, 2.9), (-9.5, 1.9), (11, 1.9), (11.5, 2.9)], 3.9, trim, fine=.3)
    v.box((-10, -1.8), (-5.2, 5.2), (3, 3.54), lambda c: grooves(c, c.y, 1.05, rgb(190, 186, 180), .6), w=.04)
    def bed(c): main(c); lips(c, 2.21, -6.95); seam(c, step(.5, .8, np.abs(c.N[:, 1])), c.z - 6.5, .1, -.25)
    low = [(-1.7, 7.4), (-1.7, 2.8), *arch(-6.95, 2.21, 2.8), (-10, 2.8)]; rear = [(-10, 7.4), *low]; hole = [(-10, 3.5), (-9.4, 4.3), (-8.8, 4.1), (-8.4, 5.2), (-7.7, 5), (-7.2, 6.2), (-6.4, 6), (-5.9, 7.4)]
    def broken(c): bed(c); c.u, c.v = c.a, c.c; torn(c, hole, 1)
    bulged = hinge((-2, 5.5, 3), ('x', -5), ('z', -1.5)) if hurt else np.eye(4); v.hull(rear, (5.25, 5.8), bed, at=bulged); v.hull([*low, *hole], (5.25, 5.8), broken, at=FLIP, w=.06) if hurt else v.hull(rear, (5.25, 5.8), bed, at=FLIP)
    v.on('HOUSECOLOR01')
    for M, x in ((bulged, -10), (FLIP, hole[-1][0] if hurt else -10)):          # a folded rail: with one face only, the seam down its middle lets the ground shine through as a row of dots
        for y0, y1, z0, z1 in ((5.06, 5.9, 7.2, 7.44), (5.16, 5.8, 7.44, 7.56)): v.box((x, -1.9), (y0, y1), (z0, z1), army, w=0, at=[M])
    v.on('CHASSIS'); chest(v, (-9.85, -4), (4.4, 5.27), (2.4, 4.95), main)
    gate = put((-10, 0, 3.4), turned(('y', 20), ('x', 0)) if not hurt else turned(('y', -6), ('x', 6))); off = [(-4.6, -2.4), (-3.9, -2.9), (-4.1, -3.7), (-3, -3.9), (-2.7, -4.7), (-1.9, -4.6), (-1.6, -5.2)]
    def inner(c):
        """The gate's inside, by which one knows this car: a nearly black field, a broad white stripe on it, and over that an edge of bare steel."""
        main(c); up = step(.6, .9, c.LN[:, 2]); c.col = c.col * (1 - .3 * up)[:, None]; d = rounded(c.a, c.b, (-3.95, -.45, -4.6, 4.6), .15); c.lay(up * step(.05, -.05, d), rgb(20, 19, 18)); c.lay(up * step(.05, -.05, d) * .5 * step(.55, .7, cloud(c.P, .7, 41, 2)), rgb(62, 52, 42)); c.lay(step(-4.1, -4.25, c.a), rgb(206, 204, 196) * 1.15, .5)
        k = daubed(c, up * step(0, -.1, d), c.b + 4.2, -c.a - 1.25, 1.5, 2.1); c.bare = np.maximum(c.bare, up * step(.05, -.05, d)); c.spared = .75 * k
        if hurt: c.u, c.v = c.a, c.b; torn(c, off, 2)
    v.stack([(0, -5.2), (0, 5.2), (-4.6, 5.2), *off] if hurt else [(0, -5.2), (0, 5.2), (-4.6, 5.2), (-4.6, -5.2)], [(-.2, 0), (.2, 0)], inner, at=[gate], w=.06, fine=1.5)
    hold = lambda s: (gate @ V(-4.2, s * 5.15, .25, 1))[:3]; v.tube([(-9.95, 5.45, 7), hold(1)], .1, BLACK, 4); hurt or v.tube([(-9.95, -5.45, 7), hold(-1)], .1, BLACK, 4)
    def dented(c): steel(c); c.lay(.5 * step(.52, .66, cloud(c.P * V(1, .6, 1), .7, 52, 2)), rgb(84, 74, 64)); ahead = step(.5, .8, np.abs(c.N[:, 0])); c.col = c.col * (1 + .5 * ahead)[:, None]; plate(c, ahead, c.b * np.sign(c.N[:, 0]) * -1 - .4, c.c - 2.72, 1.35, .42)
    def bar(x, z, out, dent): return solid([[(x + p * out - dx * out, y, z + q * .5) for p, q in ((0, 1), (1, 1), (1, -1), (0, -1))] for y, dx in dent], .07)
    v.add(bar(-10.2, 2.7, -1.4, [(-5.8, .3), (-4.4, .02), (-2.4, 0), (2.6, 0), (4.3, .28), (5.8, .12)]), dented)

    body = [(-1.8, 7.5), (4.6, 7.5), (10.9, 7.1), (11.5, 6.6), (11.5, 3.2), (11, 2.8), *arch(8.28, 2.21, 2.8), (-1.8, 2.8)]
    def side(paint, *hits): return lambda c: (paint(c), lips(c, 2.21, 8.28), door(c, -1.2, 3.9, 3.2, 7.9), seam(c, step(.5, .8, np.abs(c.N[:, 1])), c.x - 4.5), shots(c, hits if hurt else []))
    v.hull(body, (4.1, 5.8), side(other, (-.2, 5.8, 6.6), (1.2, 5.8, 6), (2.8, 5.8, 6.5), (5.6, 5.8, 6.3))); v.hull(body, (4.1, 5.8), side(main, (1, 5.8, 6.5), (2.5, 5.8, 5.9)), at=FLIP)
    v.box((-1.8, 11.3), (-4.2, 4.2), (3.2, 7), under(main), fine=.6)
    def bonnet(c): main(c); up = step(.7, .9, c.N[:, 2]); c.lay(step(.5, .8, np.abs(c.N[:, 1])) * band(.3, .7, (c.x / .8) % 1, .08) * band(5.4, 8.2, c.x, .1), DARK)
    v.hull([(4.3, 6.8), (11.1, 6.8), (11.1, 7.45), (10.8, 7.75), (4.3, 7.95)], [3.8, 3.7, 3.7, 3.6, 3.8], bonnet, w=.2)
    spare(v, put((7.5, 0, 7.75), turned(('y', -90), ('x', 8)) if hurt else UP), 2.5, 1.25, aged(TIN, TIN * 1.2, TIN * .8, rust=RUSTY))
    def cabin(c): main(c); glass(c, ('x+', 2.3, 2, 7.9, 10.1, [(.35, .55, .42)]), ('x+', -2.3, 2, 7.9, 10.1, 'smashed' if hurt else [(.55, .66, .28), (-.5, .45, .48)]), ('x-', 2.3, 2, 7.9, 10.1, 'smashed' if hurt else [(.2, .5, .36)]), ('x-', -2.3, 2, 7.9, 10.1, [(-.3, .6, .42)]), ('y+', .6, 1.9, 7.9, 10, 'smashed' if hurt else [(-.3, .5, .24), (.35, .66, .16)]), ('y-', .6, 1.9, 7.9, 10, [(.25, .5, .22)])); seam(c, step(.5, .7, np.abs(c.N[:, 1])), c.x - .9, .1, -.5)
    v.hull([(-1.8, 7.3), (4.3, 7.3), (3.2, 10.5), (-1.7, 10.5)], [5.5, 5.5, 4.85, 4.85], cabin)
    # Its face: lamps sunk into the front, a small one beside each, between them the grille, and a bumper of bent steel with a number plate
    for s in (1, -1):
        def sunk(c, s=s): (main if s < 0 else other)(c); q = np.hypot(c.y - s * 4, c.z - 5.55); c.lay(step(.84, .74, q) * step(-.6, .5, c.z - 5.55) * step(.5, .8, c.N[:, 0]), DARK * .5); c.lay(step(.42, .34, np.hypot(c.y - s * 5.2, c.z - 5.3)) * step(.5, .8, c.N[:, 0]) * .8, DARK)
        v.box((11.2, 11.62), (s * 4.35 - 1.42, s * 4.35 + 1.42), (4.2, 6.62), sunk, w=.08); lamp(v, put((11.53, s * 4, 5.55)), (.66, .66), 'dead' if hurt and s < 0 else 'lit'); v.round([(-.2, .27), (.06, .27), (.1, .16), (.11, 0)], put((11.62, s * 5.2, 5.3)), lambda c: (c.lay(c.all, rgb(226, 190, 130) * (1 if hurt else 1.5), .25), c.lay(step(.2, .25, np.hypot(c.b, c.c)), DARK)), 8, w=0, fine=1.3)
    def grille(c): trim(c); c.col = c.col * (1 + 1.1 * band(.25, .75, (c.c / .55) % 1, .1))[:, None]; c.lies -= 1
    v.box((10.95, 11.57), (-2.9, 2.9), (4.1, 6.5), grille, w=.08)
    v.add(bar(11.6, 2.75, .95, [(-6, .3), (-4.6, .05), (-3.4, 0), (1.6, 0), (3, .3), (4, .24), (5, .02), (6, .22)]), dented, put((0, 0, -.3), turned(('x', -5))) if hurt else None)
    mirror(v, 3.6, 5.7, 6.2, 7.6, 9, hurt)
    wheels(v, {'TIRE01': (8.28, 5.35, 2.21), 'TIRE02': (8.28, -5.35, 2.21), 'TIRE03': (-6.95, 5.35, 2.21), 'TIRE04': (-6.95, -5.35, 2.21)}, 2.21, hurt, rgb(150, 140, 116))

    v.on('HOUSECOLOR01', lean=put((.1, 0, .1), turned(('x', 2))) if hurt else None)
    v.stack([(3.5, 4.8), (3.5, -4.8), (3.35, -4.95), (-1.85, -4.95), (-1.85, 4.95), (3.35, 4.95)], [(10.45, 0), (10.8, .05)], roof(-1.85, 3.5, 4.95, 0, (-4.3, 4.3), [(1.6, 1.8, .9), (-.5, -2.6, .6)], 4), w=0)
    return v
