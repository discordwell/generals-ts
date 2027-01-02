# The Radar van of the GLA: a small old bus with a turning aerial of bars over its cab (RADAR), and behind, on a tower of lattice, two drums that listen (RADARUPGRADE with RADARPIECE01 and 02). One knows it from afar by both.
from vehicles.convoy_parts import *

REPLACES, DAMAGED = 'uvradarvan', 'uvradarvan_d'
CREAM, SAND_, SIDE, LOW = rgb(224, 202, 148), rgb(222, 184, 112), rgb(186, 168, 104), rgb(120, 92, 58)
ALU = rgb(214, 220, 222)
ROOF = 11.75
WALLS = lambda z: 5.95 - max(z - 7.4, 0) * .23          # upright up to the belt, and above it they lean inwards
BOW, STERN = lambda z: 13.75 - max(z - 7.4, 0) * .62, lambda z: -13.9 + max(z - 7.4, 0) * .17
paint_ = weathered(CREAM, SIDE, .6, 5)
# Where a fire has eaten the paint of the hit one (`scorched`)
BURNS = dict(left=[((-9.6, 6.6), 3.7, 1.8, 16, 3), ((.9, 8.7), 2.6, 1.5, -20, 18), ((12, 6), 1.7, 1.3, 60, 9)], right=[((-3.4, 7.2), 3.9, 1.8, 12, 7), ((6.2, 5.9), 2.2, 1.2, -25, 11), ((-12.2, 9.2), 1.9, 1.3, 70, 5)], top=[((7.4, -3.2), 2.4, 1.5, 20, 9), ((-3.4, 4.1), 1.6, .8, 10, 3)], behind=[((-2.4, 5.7), 2.8, 1.4, 12, 5)])


def make(hurt=False):
    v = Vehicle(paint_); v.burnt = (lambda p: scorched(p, BURNS, white=.35, dim=1.06)) if hurt else lambda p: p
    if hurt: v.fires, v.singed = [(-8.5, 4.3, 13.6, 3.6), (7.4, -3.4, 12.4, 2), (13.6, .6, 5.8, 2.4)], .06
    v.on('CHASSIS'); body(v, hurt); on_roof(v, hurt); dish(v, hurt); tower(v, hurt)
    at = {'TIRE01': (9.5, 4.95, 2.2), 'TIRE02': (-8.6, 4.95, 2.2), 'TIRE03': (-8.6, -4.95, 2.2), 'TIRE04': (9.5, -4.95, 2.2)}; tyres(v, at, 2.3, 1.7, lugs=13, skew={'TIRE04': 9} if hurt else {}); return v


def dark(c, on, d, glint):
    """A pane behind which it is dark, in a rubber frame, with a faint streak of the sky."""
    c.lay(on * band(-.06, .14, d, .04) * .7, BLACK); c.lay(on * step(0, -.08, d), rgb(14, 16, 16), .95); c.lay(on * step(-.05, -.2, d) * band(-.9, .9, glint, .25) * .25, rgb(84, 96, 98)); c.lies -= on * step(.1, 0, d)
def body(v, hurt):
    """Its body of pressed sheet iron, a ribbed bumper at both ends."""
    def side(s):
        def paint(c):
            paint_(c); out = step(.5, .8, c.LN[:, 1]); c.lay(out * step(5.2, 4.9, c.c) * .75, LOW); c.lay(out * band(5.05, 5.75, c.c, .05) * .9, IRON * .95, .4); c.lay(out * band(5.33, 5.45, c.c, .03), BLACK)
            for x in (-7.2, -2.4, 2.2, 7.1): seam(c, out, c.a - x, .1, .55)
            seam(c, out, c.c - 7.35, .1, .5); c.lay(.5 * out * step(.48, .64, cloud(c.P * V(.9, 1, .15), .7, 20 + s, 3)), mix(SIDE, LOW, .7))
            for x in (9.5, -8.6): c.lay(out * step(3.2, 2.95, np.hypot(c.a - x, c.c - 2.2)) * .9, BLACK)
            for x in (-9.5, -6): d = rounded(c.a, c.c, (x - 1.25, x + 1.25, 8.3, 9.9), .15); seam(c, out, d - .2, .12, .5); c.lay(out * step(.05, -.05, d), BLACK * .4, .9)          # slits to listen and to shoot out of
            d = rounded(c.a + (c.c - 8) * .35, c.c, (7.75, 11.9, 7.95, 10.9), .3); dark(c, out, d, c.a + .8 * c.c - 17)
            c.lay(out * step(.05, -.05, rounded(c.a, c.c, (7.5, 8.6, 6.7, 7), .1)), BLACK); patch(c, -.1, s, 9.1 if s > 0 else 8.9, (1.9, 1.05), OLIVE * .85, 5 * s, 23); patch(c, 4.6, s, 6.6, (1.4, .75), SAND_ * .9, -4, 24)
            if hurt: shots(c, [(-4.9, 5.7, 8.9), (-3.6, 5.8, 7.9), (.9, 5.5, 10.2), (3.4, 5.9, 7.1)] if s > 0 else [(-11.9, 5.7, 9), (3, 5.8, 8.6), (4.5, 5.6, 9.6)], .42)
        return paint
    low = [(13.8, 7.5), (13.75, 4.2), (12.3, 2.1), *arch(9.5, 2.3, 2.1, 4.9), *arch(-8.6, 2.3, 2.1, 4.9), (-13.9, 2.1), (-13.9, 7.5)]; v.hull([(-13.6, 2), (13.2, 2), (13.5, 7.3), (-13.6, 7.3)], 4, BLACK * .7, fine=.3)
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        v.hull(low, (4, 5.95), v.burnt(side(s)), at=M, w=.12); v.add(leaf([(-13.8, 7.4), (13.65, 7.4), (BOW(ROOF) - .1, ROOF), (STERN(ROOF) + .1, ROOF)], WALLS, 0, .7), v.burnt(side(s)), M)
    def bow(c):
        paint_(c); ahead = step(.3, .6, c.LN[:, 0]); d = rounded(c.b, c.c, (-4.7 + (c.c - 8) * .2, 4.7 - (c.c - 8) * .2, 8.75, 11.35), .25); c.col = c.col * (1 + .25 * ahead)[:, None]; dark(c, ahead, d, c.b + .8 * c.c - (99 if hurt else 9))
        c.lay(ahead * step(.12, .06, np.abs(c.b)) * (d < 0), BLACK); [slots(c, ahead, c.b - y, c.c - 8.1, (1.5, .35), 8) for y in (-2.6, 2.6)]
    v.add(leaf([(-5.9, 7.4), (5.9, 7.4), (4.9, ROOF), (-4.9, ROOF)], BOW, 0, .8, 'x'), bow)
    if hurt: splinters(v, -4.5, 4.5, 8.8, 11.3, lambda z: BOW(z) + .2, 'x', (0, 2), 6, deep=.95); splinters(v, 8.2, 11.3, 8, 10.8, lambda z: WALLS(z) + .2, 'y', (1,), 7, FLIP, .8)
    def face_(c):
        paint_(c); ahead = step(.5, .8, c.LN[:, 0]); c.col = c.col * (1 + .25 * ahead)[:, None]; c.lay(ahead * step(4.3, 4, c.z) * .7, LOW)
        for y in (-2.25, 0, 2.25): d = rounded(c.y, c.z, (y - .98, y + .98, 4.3, 7.1), .1); c.lay(ahead * step(.06, -.04, d), BLACK * .5); c.lay(ahead * step(-.05, -.15, d) * band(.2, .8, (c.z / .56) % 1, .1), ALU * 1.7)
        for y in (-4.55, 4.55): d = rounded(c.y, c.z, (y - 1, y + 1, 4.5, 7.1), .2); c.lay(ahead * step(.06, -.04, d), BLACK)
    v.box((12.9, 13.9), (-5.95, 5.95), (2.6, 7.5), face_, w=.12)
    for s in (1, -1): lamp(v, put((13.95, s * 4.55, 5.9)), (.74, .74), 'dead' if hurt and s < 0 else 'lit')
    def stern(c):
        paint_(c); back = step(.5, .8, -c.LN[:, 0]); c.col = c.col * (1 + .25 * back)[:, None]; seam(c, back, c.b, .1, .6); c.lay(back * step(5.2, 4.9, c.c) * .75, LOW); [pane(c, back, rounded(c.b, c.c, (min(y, 4.2 * np.sign(y)), max(y, 4.2 * np.sign(y)), 8.5, 10.7), .3), (c.c - 8.5) / 2.2, rgb(40, 50, 52)) for y in (-.7, .7)]
        [c.lay(back * step(.05, -.05, rounded(c.b, c.c, (y - .35, y + .35, 5.5, 7.1), .1)), rgb(196, 62, 38) * 1.5) for y in (-5.2, 5.2)]; c.lay(back * step(.05, -.05, rounded(c.b, c.c, (.3, 1.3, 7, 7.3), .1)), BLACK)
    v.add(leaf([(-5.9, 7.4), (5.9, 7.4), (4.9, ROOF), (-4.9, ROOF)], STERN, 0, .6, '-x'), v.burnt(stern)); v.box((-13.95, -13.3), (-5.95, 5.95), (2.1, 7.5), v.burnt(stern), w=.12)
    ribbed = lambda c: (c.lay(c.all, ALU * .92, .5), np.multiply(c.col, (1 - .5 * step(.5, .8, np.abs((c.y / .85) % 1 - .5) * 2))[:, None] * (1 + .6 * step(.3, .6, np.abs(c.LN[:, 0])))[:, None], out=c.col), c.lay(.5 * step(.54, .68, cloud(c.P, .5, 27, 2)), RUST))
    for x, y, M in ((13.9, 6.3, hinge((14, 6, 2.6), ('x', -6)) if hurt else None), (-15.15, 6.3, None)): v.box((x, x + 1.25), (-y, y), (1.8, 3.7), ribbed, w=.14, at=None if M is None else [M])


def on_roof(v, hurt):
    """Its roof: old sheets with their bolts, a field in the army's colour, two hoods for air ahead, and behind an open box with what the tower needs."""
    def roof_(c):
        weathered(CREAM, SIDE, .8, 31)(c); up = c.LN[:, 2] > .7; [seam(c, up, c.a - x, .1, .55) for x in (-1.4, 4.9, 9.9)]; seam(c, up * (c.a > 4.9), c.b, .09, .4)
        for x in (-2.2, 5.6): c.lay(up * step(.26, .18, np.hypot(c.a - x, (c.b + 20) % 2.6 - 1.3)), BLACK)
        shots(c, [(1, -4.3, ROOF + .2), (-3.6, 3, ROOF + .2)] if hurt else [], .5)
    v.stack([(BOW(ROOF), 4.95), (-13.05, 4.95), (-13.05, -4.95), (BOW(ROOF), -4.95)], [(ROOF - .3, 0), (ROOF + .12, .1)], v.burnt(roof_), w=.16)
    for s in (1, -1):
        M = put((7, s * 2.9, ROOF), turned(('z', -14 * s), ('x', 8)) if hurt and s < 0 else None)
        def hood(c): weathered(SAND_, SIDE, .5, 33 + s)(c); ahead = step(.5, .8, c.LN[:, 0]); c.lay(ahead * step(.05, -.05, rounded(c.b, c.c, (-1.05, 1.05, .3, 1.15), .1)), BLACK * .4)
        v.hull([(-1.5, 0), (-1.5, .8), (-.8, 1.5), (1.1, 1.5), (1.1, 0)], 1.45, hood, at=M, w=.1)
    # The box: walls that rise ahead, crates in it, and an upright drum beside the tower
    lean = hinge((-13, 4.5, 11.8), ('x', -2)) if hurt else np.eye(4); coat = weathered(SAND_, SIDE * .95, .5, 35); wall = lambda c: (coat(c), hurt and charred(c, [(-6.2, 4.3, 13.2, 1), (-9.3, 4.3, 12.9, .7), (-4.1, 3, 14.2, .9), (-4.1, -1.2, 12.9, 1.25), (-8, -4.3, 13, 1.1)] if len(c.a) and c.a.min() < -4.2 else [(.2, 2.6, .5, .95), (.2, -1.4, -.7, 1.3)])); side = [(-12.7, ROOF), (-12.7, 13.4), (-4.1, 15.5), (-4.1, ROOF)]
    for s in (1, -1): v.hull(side, (3.95, 4.3) if s > 0 else (-4.3, -3.95), wall, at=lean, w=.08)
    v.box((-4.5, -4.1), (-4.3, 4.3), (ROOF, 15.5), wall, at=[lean], w=.08); v.box((-12.7, -12.35), (-4.3, 4.3), (ROOF, 13.3), wall, w=.08); v.box((-12.5, -4.3), (-4.1, 4.1), (ROOF + .1, 12.3), BROWN * .7, w=0, fine=.5)
    def crate_(seed, tone):
        def paint(c): weathered(tone, SIDE, .6, seed)(c); up = c.LN[:, 2] > .8; latches(c, (1.3, 1.9), .16, .42) if seed == 41 else latches(c, (1.1, 1.5), .16, .42); seam(c, 1 - up, c.c - .9, .09, .5)
        return paint
    v.box((-1.3, 1.3), (-1.9, 1.9), (-1.9, 1.9), crate_(41, CREAM), at=[put((-6, 1.9, 14.3))], w=.12); v.box((-1.1, 1.1), (-1.5, 1.5), (-1.9, 1.9), crate_(42, SAND_), at=[put((-5.9, -2.4, 14.7), turned(('z', 5), ('x', 6)) if hurt else None)], w=.12)
    def drum(c): c.lay(c.all, rgb(168, 190, 196), .45); c.col = c.col * (.86 + .26 * cloud(c.P, .5, 44, 3))[:, None]; c.lay(.6 * step(.52, .66, cloud(c.P * V(1, 1, .3), .6, 45, 2)), RUST); r = np.hypot(c.b, c.c); top = c.LN[:, 0] > .7; seam(c, top, r - .85, .12, .7); c.lay(top * step(.5, .42, r), BLACK); [seam(c, ~top, c.a - q, .09, .5) for q in (1.2, 2.6)]
    v.round([(0, 1.35), (3.75, 1.35), (3.95, 1.2), (3.95, .7), (3.6, .6), (3.6, 0)], put((-10.6, 2.45, 12.3), turned(('y', -90), ('x', -13), ('y', -9)) if hurt else UP), drum, 12, w=0)
    v.on('HOUSECOLOR01')
    def field(c): painted(47)(c); up = c.LN[:, 2] > .7; [seam(c, up, np.abs(c.b) - 2.6, .11, .5), seam(c, up, np.abs(np.abs(c.b) - 2.6) - .35, .07, .25)]; c.bare = c.all * .8
    v.box((-2.5, 4.7), (-4.75, 4.75), (ROOF, ROOF + .28), field, w=0)


def dish(v, hurt):
    """The aerial that turns: bars on a curved frame, bright metal, on a post over the cab."""
    v.on('RADAR', set='a'); post = lambda c: (c.lay(c.all, IRON * 1.1, .4), c.lay(step(1.4, .2, c.a) * .7, RUST)); v.round([(0, .95), (.35, .95), (.5, .62), (3.9, .5), (3.9, 0)], put((8.35, .07, ROOF + .1), UP), post, 10, w=0)
    lean = put((8.2, 0, 17), turned(('y', -32), *((('x', 9), ('z', 6)) if hurt else ()))); metal = lambda c: (c.lay(c.all, ALU * 1.5, .5), setattr(c, 'N', np.broadcast_to(V(0, 0, 1.), c.N.shape)), np.multiply(c.col, (.82 + .3 * cloud(c.P, .6, 51, 2))[:, None], out=c.col), np.maximum(c.bare, 1, out=c.bare)); far = lambda y: .55 - .05 * y * y          # it is hollow, as a mirror is
    # a sheet of wire mesh with eight corners, closed for whoever looks from afar, and before and behind it a few thick bars
    rows = [(-2.55, 3.3), (-1.45, 4.95), (0, 4.95), (1.45, 4.95), (2.55, 3.3)]; bent_ = lambda y, z: V(far(y) - (.5 * max(-y - 1.8, 0) * max(z + .5, 0) * .35 if hurt else 0), y, z); P = lambda y, z: tuple((lean @ np.append(bent_(y, z), 1))[:3]); net = np.array([[bent_(y, z) for y in np.linspace(-w_, w_, 7)] for z, w_ in rows]); n = men.normals(net, False); n = n * np.sign(n[..., :1])
    def mesh(c):
        c.lay(c.all, ALU * 1.08, .32); c.N = np.broadcast_to(V(0, 0, 1.), c.N.shape); c.col = c.col * (.93 + .14 * cloud(c.P, .45, 52, 2))[:, None] * (1 - .25 * np.maximum(step(.34, .46, np.abs(c.b / .4 % 1 - .5)), step(.34, .46, np.abs(c.c / .4 % 1 - .5))))[:, None]; c.bare = c.all; c.lies -= 1
        if hurt: c.lay(.6 * step(.52, .68, cloud(c.P, .5, 53, 3)), RUST); shots(c, [(far(y), y, z) for y, z in ((2.6, .7), (-.7, -1.1), (3.6, -.8))], .4)
    v.add([grid(net, n), grid(net - V(.07, 0, 0), -n)], mesh, lean)
    for w_, z in ((3.3, -2.55), (4.95, -1.15), (4.95, .15), (4.95, 1.4), (3.3, 2.55)): v.tube([P(y, z) for y in np.linspace(-w_, w_, 5)], .27 if abs(z) > 2 else .21, metal, 4, fine=.7)
    for s in (1, -1): v.tube([P(s * y, z) for y, z in ((3.3, -2.55), (4.95, -1.45), (4.95, 1.45), (3.3, 2.55))], .28, metal, 5, fine=.7)
    for y in (-1.7, 1.7): v.tube([P(y, z) for z in (-2.55, 0, 2.55)], .27, metal, 5, fine=.7)
    v.tube([P(-3.6, 0), P(0, .1), P(3.6, 0)], .3, IRON, 5, fine=.5); v.tube([tuple((lean @ V(.1, 0, 0, 1))[:3]), (8.35, .05, 15.4)], .42, IRON * .9, 6, fine=.6); v.round([(0, .2), (1.6, .14), (1.7, .42), (2.1, .42), (2.1, 0)], lean @ put((.4, 0, 0)), lambda c: (c.lay(c.all, IRON), c.lay(step(1.6, 1.7, c.a), rgb(214, 84, 40) * 1.2)), 8, w=0)


def tower(v, hurt):
    """A tower of lattice with two drums on one axle, each with eight faces for what it hears. Hit, it leans to the right, so far that the game's two lamps still sit on its drums."""
    v.on('RADARUPGRADE', set='a'); x, y = -9.76, -1.34; tip = hinge((x, y, 12), ('x', 12.3)) if hurt else np.eye(4)
    steel = lambda tone: lambda c: (c.lay(c.all, tone, .6), c.lay(.6 * step(.5, .66, cloud(c.P, .6, 55, 2)), RUST), np.maximum(c.bare, 1, out=c.bare)); wide = lambda z: 1.72 - (z - 12) * .05; corner = lambda a, b, z: tuple((tip @ V(x + a * wide(z), y + b * wide(z) * .92, z, 1))[:3]); ring = (1, 1), (-1, 1), (-1, -1), (1, -1), (1, 1)
    for a, b in ring[:4]: v.tube([corner(a, b, 12), corner(a, b, 20.3)], .24, steel(rgb(178, 182, 170)), 4, fine=.6)          # four legs, and between them nothing but struts: one sees the ground through it
    for low, high in ((12.2, 14.9), (14.9, 17.6), (17.6, 20.2)):
        for p, q in zip(ring, ring[1:]): v.tube([corner(*p, low), corner(*q, high)], .15, steel(rgb(142, 148, 136)), 4, fine=.6); v.tube([corner(*q, low), corner(*p, high)], .15, steel(rgb(142, 148, 136)), 4, fine=.6); v.tube([corner(*p, high), corner(*q, high)], .16, steel(rgb(160, 165, 154)), 4, fine=.6)
    v.box((x - 1.5, x + 1.5), (y - 1.5, y + 1.5), (20.2, 21.6), lambda c: (c.lay(c.all, IRON * .9), c.lay(.5 * step(.5, .66, cloud(c.P, .6, 56, 2)), RUST)), at=[tip], w=.14)
    axle = tip @ put((x, y, 23.45)); v.round([(-2.2, 0), (-2.2, .62), (2.2, .62), (2.2, 0)], axle, IRON * 1.3, 10, w=0); v.box((-.8, .8), (-.45, .45), (-2, .3), IRON * .8, at=[axle], w=0)
    def drum(c, s=1):
        c.lay(c.all, ALU * 1.15, .4); c.col = c.col * (.82 + .3 * cloud(c.P, .5, 57, 3))[:, None]; face_ = step(.5, .8, np.abs(c.LN[:, 0])); r, t = np.hypot(c.b, c.c), np.arctan2(c.c, c.b)
        c.col = c.col * (1 + .2 * face_)[:, None]; seam(c, face_, np.abs(np.sin(t * 2)) * r, .1, .55); d = np.hypot(r - 1.85, ((t * 4 / np.pi) % 1 - .5) * np.pi / 4 * r); c.lay(face_ * band(.17, .3, d, .05) * .6, BLACK); c.lay(face_ * band(.72, 1, r, .05) * .8, BLACK * 1.6); c.lay(.35 * step(.56, .7, cloud(c.P, .6, 58, 2)), RUST); setattr(c, 'N', np.where(face_[:, None] > .5, unit(c.N + V(0, 0, 1.2)), c.N))
        rim = (1 - face_); q = np.hypot(c.a, ((t * 4 / np.pi + .5) % 1 - .5) * np.pi / 4 * 2.7); c.lay(rim * step(.52, .42, q), BLACK); c.lay(rim * step(.3, .2, q), rgb(244, 244, 238) * 1.1)
    for part, a, out in (('RADARPIECE01', 2.35, 0), ('RADARPIECE02', -2.35, 0)):
        v.on(part, set='a'); M = axle @ put((a, 0, 0), turned(('y', 11), ('z', 7)) if hurt and a < 0 else None); v.round([(-.82, 0), (-.82, 2.45), (-.6, 2.72), (.6, 2.72), (.82, 2.45), (.82, 0)], M @ put(turn=about('x', 22.5)), drum, 16, w=0)
        v.round([(0, .7), (.35, .55), (.35, 0)], M @ put((.8 if a > 0 else -.8, 0, 0), None if a > 0 else about('z', 180)), IRON * 1.2, 8, w=0)

def various(hurt=False): from vehicles import finds, gla_mended, ideas, ideas_gla2; v = make(hurt); gla_mended.radarvan(v, hurt); ideas_gla2.radarvan(v, hurt); ideas.nest(v, hurt); return finds.dealt(v)
