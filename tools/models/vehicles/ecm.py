# The ECM tank, which turns rockets aside and stops what drives: a low pale hull with broad mudguards, a small cab with one black pane, and high above it a large grey dish that turns, as wide as he is himself, a shield with straight sides and cut-off corners. Behind stand two boxes that glow red, and red and green cables go round from them to the cab.
from vehicles.carriers_parts import *

REPLACES, DAMAGED = 'nvbanshee', 'nvbanshee_d'
DECK, ROOF, RING = 6.7, 9.2, (-6.08, 0)
SILVER, STONE = rgb(142, 146, 142), rgb(140, 151, 108)
hull = used(coat(STONE, STONE * 1.14, GREEN * 1.02, .15), CREAM * .95, .6, .3, seed=24)
LENS = {1: (6.1, 8., 7.95), -1: (6.1, -7.35, 7.9)}                       # his headlamps, where their light begins

ROAD, ROLLERS = (-10.6, -7.1, -3.6, 0, 3.5, 7), (-8.85, -5.35, -1.8, 1.75, 5.25)
GEAR = ROAD, 1.68, 2.08, ((10.55, 3.35, 1.31), (-13.55, 3.3, 1.26)), (5.95, 9.35), ROLLERS

def make(hurt=False):
    v = Carrier(hull, ring=RING); v.look.update(side=.44, deep=.24, dusty=0, rim=.12, bright=.9, brass=PADS); lean = None
    if hurt:                                                             # a shell has torn a piece out of the dish, another has gone in through the left mudguard, the works behind have burnt
        v.fires = [((-.5, 7.6, 6.5), 2.2, (-1, .05, 0), 8), ((-10.8, -2.5, 8.2), 2.1, (.9, .3, .3), 5), ((6.2, -2.3, 6.5), 1.9, (-1, -.1, .2), 6), ((3.5, -7.6, 6.5), 1.9, (-1, 0, 0), 6), ((-9, 7.4, 6.6), 1.7, (-1, 0, 0), 4), ((-2.2, 2.9, 8), 1.5, (-.8, -.1, .5), 4)]
        v.shots = [(-.6, 7.4, 6.55, 1.1), (4.9, 7.9, 6.45, .65), (-8.9, 7.2, 6.6, .85), (7.9, -2.2, 5.9, .9), (4.8, -4.6, 6.7, .7), (1.9, 1.9, 6.7, .6), (3.6, -7.7, 6.5, 1.), (-4.3, -7.2, 6.6, .8), (-10.4, -8.1, 6.45, .7), (-2, 3.3, 8.2, .7), (-6.4, -2.9, 9.2, .65), (-10.2, 1.2, 8, .6)]; lean = put((0, 0, -.05), turned(('x', -1.3), ('y', -.6)))
    v.on('CHASIS', lean=lean); deck(v, hurt); cab(v, hurt); works(v, hurt); lights(v, hurt)
    v.on('HOUSECOLOR06', lean=lean); plates_(v, hurt); v.on('CHASIS')
    bogies(v, ('TREADSL01', 'TREADSR02'), *GEAR)
    v.on('TURRET01', turns=True, lean=put((*RING, ROOF), turned(('x', 5), ('y', -3))) if hurt else put((*RING, ROOF))); v.fires, v.shots = [], []
    dish(v, hurt); return v

def hang(hurt):
    """How the left (1) and the right (-1) mudguard hang: the right one is bent when he is hit, and both are in a wreck (2)."""
    return {1: hinged((1.5, 5.8, 6.8), ('x', -13), ('y', -2)) if hurt == 2 else np.eye(4), -1: FLIP @ (hinged((1.5, 7.5, 6.5), ('x', -4), ('y', 2.5)) if hurt else np.eye(4))}
def deck(v, hurt):
    """The hull between the tracks with a slanting nose, a star before the cab between two rows of vents, and the mudguards, which slope down to their edge."""
    v.hull([(-12.9, 5.2), (-11.9, 1.7), (7.4, 1.7), (9.6, 3.4), (9.4, 4)], 5.7, UNDER, fine=.3)
    def top(c):
        hull(c); up, nose, aft = c.N[:, 2] > .95, (c.N[:, 0] > .4) * (c.N[:, 2] > .3), c.N[:, 0] < -.5; c.col = c.col * (1 + .15 * nose + .3 * aft)[:, None]
        plate(c, up, rounded(c.x, c.y, (1.2, 6.2, -2.7, 2.7), .2), 1.1); red_star(c, -c.y, c.x - 3.7, 1.7, up, burnt=hurt)
        for s in (1, -1): d = rounded(c.x, c.y, (1.2, 6.2, s * 4.45 - 1, s * 4.45 + 1), .2); plate(c, up, d, .95); hole(c, up, np.where((c.x > 1.5) & (c.x < 5.9), np.abs((c.x - 1.5) / .73 % 1 - .5) * .73 - .17 + 9 * (np.abs(c.y - s * 4.45) > .72), 9), .1)
        plate(c, nose, rounded(c.y, c.x, (-3.2, 3.2, 6.9, 8.), .2), 1.1, .14); louvre(c, aft, c.y, c.z, (-4.2, 4.2, 4.1, 6.2), 12, STONE)
    v.hull([(-13.3, 4), (-12.9, 3.2), (9.5, 3.2), (9.95, 3.65), (6.6, DECK), (-12.6, DECK)], 5.85, top, w=.2)
    def guard(c):
        hull(c); on = c.N[:, 2] > .8; joint(c, c.x + 7.9, c.x - 1.5, on=on); rivets(c, [(x, s * y, 6.5) for s in (1, -1) for x, y in ((-12.6, 8.4), (-8.6, 8.5), (-7.2, 8.5), (.8, 8.5), (2.2, 8.5), (7.2, 8.6), (2.2, 6.5), (-7.2, 6.5))], .27); plate(c, on, rounded(c.x, np.abs(c.y), (-6.6, -2.6, 6.5, 7.9)), 1.1)
        c.lay(.5 * on * step(.4, .1, c.edge), CREAM)
    for s in (1, -1):
        o = [(-14.8, 9.3, 6.25), (-12.6, 5.7, 6.85), (6.3, 5.7, 6.85), (9., 9.3, 6.25)]; v.add(solid([[(x, y, z - q) for x, y, z in o] for q in (.4, 0)], .14), guard, hang(hurt)[s])

LOW, HIGH = [(0, 5.8), (-11.3, 5.8), (-11.3, -5.8), (0, -5.8)], [(-3.3, 3.95), (-8.5, 3.95), (-8.5, -3.95), (-3.3, -3.95)]
def cab(v, hurt):
    """Four slanting walls: before the black pane in its thin worn frame, at the sides an opening in which one sees the works that make the waves, behind a vent."""
    def skin(c):
        hull(c); up, fore, side, aft = c.N[:, 2] > .95, c.N[:, 0] > .4, np.abs(c.N[:, 1]) > .5, c.N[:, 0] < -.4; wide = 5.8 - (c.z - DECK) * .74; c.col = c.col * (1 + .25 * side + .2 * aft)[:, None]; c.lay(.6 * (fore | side) * step(.4, .1, c.edge), STONE * .95)
        d = np.maximum(np.abs(c.y) - wide + .95, np.abs(c.z - 8.) - .78); c.lay(fore * step(.29, .22, d) * (.6 + .4 * step(.4, .58, cloud(c.P, .8, 25, 2))), PALE * 1.14); c.lay(fore * step(.07, .02, d), BLACK); glass(c, fore, d + .08, .66 + .18 * (c.z - 7.3) / 1.4, clear=rgb(38, 46, 44)); c.rough = np.where(fore * (d < .05), .85, c.rough)
        if hurt: cracked(c, fore * (d < -.1), c.y, (c.z - 8) * 1.6, (1.7, -.1), 3.9, 11)
        k = side * step(.04, -.04, arch(c.x, c.z)); c.lay(side * step(.3, .24, arch(c.x, c.z)), DEEP); c.lay(k, BLACK); c.bare = np.maximum(c.bare, k); c.lies -= k
        d = np.maximum(np.abs(c.y) - wide + 1.2, np.abs(c.z - 7.95) - .6); louvre(c, aft, c.z, c.y, (7.1, 8.8, -3.9, 3.9), 4, STONE); plate(c, up, np.hypot(c.x + 6.08, c.y) - 2.05, .85); [plate(c, up, rounded(c.x, c.y, (-8.1, -3.8, s * 3 - .6, s * 3 + .6)), 1.08) for s in (1, -1)]
    v.add(solid([[(x, y, DECK - .1) for x, y in LOW], [(x, y, ROOF) for x, y in HIGH]], .18), skin)
    # In the opening: two coils of copper, a box with red lamps, and the block into which the cables go
    def coil(c): c.lay(c.all, rgb(186, 110, 56) * 1.25); c.lay(step(.42, .3, np.abs(c.a * 4.2 % 1 - .5) * 2) * (np.abs(c.LN[:, 0]) < .8), rgb(70, 36, 20)); c.lay(np.abs(c.a) > .58, IRON * .8); c.bare = c.all; c.spared = .5
    v.round([(-.68, 0), (-.68, .5), (-.58, .5), (-.58, .4), (.58, .4), (.58, .5), (.68, .5), (.68, 0)], [WALL(x, 7.95) @ put((0, 0, .02), about('z', 90)) for x in (-5.5, -4.2)], coil, 10, w=.03, both=True)
    def block(c): c.lay(c.all, IRON * 1.1); up = c.LN[:, 2] > .8; c.lay(up * step(.16, .08, c.edge), IRON * .6); c.lay(up * step(.2, .14, np.minimum(np.hypot(c.a + .2, c.b - .25), np.hypot(c.a - .25, c.b - .25))), V(1.9, .16, .1)); c.lay(up * (np.abs(c.b + .25) < .16) * step(.35, .3, np.abs(c.a)), BLACK); c.bare = c.all
    v.box((-.5, .5), (-.6, .6), (-.1, .3), block, at=[WALL(x, 7.95) for x in (-3.05, -8.)], both=True, w=.06); v.box((-.45, .45), (-.68, .68), (-.1, .18), IRON * .7, at=[WALL(-6.85, 7.9)], both=True, w=.06)

WALL = lambda x, z: put((x, 5.8 - (z - DECK + .1) * .7115, z), np.stack([V(1, 0, 0), unit(V(0, -.7115, 1)), unit(V(0, 1, .7115))], 1))          # on its side: X ahead, Y up along it, Z off it
def arch(x, z): return np.maximum(np.maximum(-11.3 + (z - DECK) * 1.12 - x + .9, x + (z - DECK) * 1.32 + .9), np.abs(z - 7.95) - .8)          # how far a place on it lies outside of the opening

def works(v, hurt):
    """Behind: two boxes in whose frames the game lights its red lamps, and cables that go round from them to the cab."""
    def case(c): c.lay(c.all, IRON * .55); aft = c.LN[:, 0] < -.9; c.lay(aft * step(.18, .28, c.edge), rgb(120, 20, 16)); c.col = c.col * (1 + .6 * step(.14, .04, c.edge))[:, None]; fore = c.LN[:, 0] > .9; c.lay(fore * step(.3, .4, c.edge), BLACK); c.lay(fore * step(.55, .45, np.maximum(np.abs(c.b), np.abs(c.c))), rgb(150, 26, 20) * 1.5); c.lies -= aft
    for s in (1, -1): v.box((-12.3 if hurt else -12.5, -11.35), (-1.35, 1.35), (6.75, 9.35), case, at=[hinged((-12, -3.7, 7), ('x', 4)) @ put((0, -3.7, 0)) if hurt and s < 0 else put((0, s * 3.7, 0))], w=.12)
    v.box((-12.5, -10.6), (-5.2, 5.2), (6.3, 6.95), dark, w=.1)
    for z, out, colour in ((8.35, 7.55, rgb(206, 22, 14)), (7.35, 7.3, rgb(20, 168, 34))):
        for s in (1, -1):
            a, b = V(-11.8, s * 5, z), V(-7., s * (5.75 - (z - DECK) * .74), z); torn = hurt and s > 0 and z > 8
            way = [a, V(-12., s * 5.9, z + .1), V(-11.3, s * (out - .25), z + .15), V(-9.9, s * out, z), V(-8.5, s * (out - .15), z - .1)] + ([V(-7.9, s * 7.9, z - .9), V(-7.7, s * 8.1, z - 1.55)] if torn else [V(-7.4, s * (out - .9), z), b])
            def sleeve(c, colour=colour): c.lay(c.all, colour * 1.15); c.bare = c.all; c.spared = .8
            v.tube(way, .3, sleeve, 6, fine=.6); v.round([(-.3, 0), (-.3, .44), (.25, .44), (.25, 0)], along(a, V(-13, s * 7, z)), IRON, 8, w=.05)

def lights(v, hurt):
    """Two large headlamps, each on its own foot on the mudguard."""
    for s, at in LENS.items():
        if hurt == 2 and s < 0: continue                                # torn off
        M = put(at, turned(('y', 4))); v.box((-1.9, -.5), (-.62, .62), (-1.5, .45), hull, at=[M], w=.14, top=.08)
        v.round([(-1.1, 0), (-1.1, .6), (-.1, .98), (.1, .98), (.1, .8)], M, lambda c: (hull(c), c.lay(step(-.15, -.05, c.a), IRON)), 10, w=.05); lamp(v, [M], .84, lit=s > 0 or not hurt)

NOSE = put((8.95, 0, 4.62), turned(('y', 42.4)))                         # on the slanting nose: X down along it, Z off it
def plates_(v, hurt):
    """In the army's colour: the lower half of the nose, the edges of both mudguards, and the can behind."""
    def front(c): army(c); up = c.LN[:, 2] > .9; c.col = c.col * 1.1; plate(c, up, rounded(c.b, c.a, (-2.6, 2.6, -.75, .15), .2), .9, .12, .5, .1); rivets(c, [tuple(c_) for c_ in ((NOSE @ V(.45, y, .2, 1))[:3] for y in (-5.1, -3.6, 3.6, 5.1))], .24)
    v.box((-1.3, 1.2), (-5.85, 5.85), (-.2, .2), front, at=[NOSE], w=.16)
    def rail(c): army(c); c.col = c.col * (1 + .45 * (np.abs(c.LN[:, 2]) < .5))[:, None]; joint(c, *(c.x - x for x in (-9.9, -4.2, 1.5, 6)), wide=.14)
    for s in (1, -1): v.box((-14.3, 9.05), (8.72, 9.6), (5.85, 6.64), rail, at=[hang(hurt)[s]], w=.14)
    def can(c): army(c); aft, up = np.abs(c.LN[:, 0]) > .8, c.LN[:, 2] > .8; d = np.minimum(np.abs(c.b + c.c * .62), np.abs(c.b - c.c * .62)); c.col = c.col * (1 + .3 * ~up - .4 * aft * np.exp(-(d / .12) ** 2) * (np.abs(c.c) < 1.35))[:, None]; c.lay(up * step(.36, .28, np.abs(c.b)) * step(.5, .42, np.abs(c.a)), DARK)
    v.box((-12.95, -11.5), (-1.2, 1.2), (5.9, 9.5), can, w=.2); v.handle((-12.2, -.6, 9.4), (-12.2, .6, 9.4), (0, 0, .28), IRON, .1)

WIDE, HIGH_ = 6.75, 3.85                                                 # half the dish, across and up
SHIELD = np.array([(WIDE, -2.1), (WIDE, 2.), (3.1, HIGH_), (-3.1, HIGH_), (-WIDE, 2.), (-WIDE, -2.1), (-2.9, -HIGH_), (2.9, -HIGH_)])          # its outline: straight sides, and the corners cut off
def outside(y, z):
    """How far a place on the dish lies outside of that outline."""
    d = np.roll(SHIELD, -1, 0) - SHIELD; n = np.c_[d[:, 1], -d[:, 0]] / np.linalg.norm(d, axis=1)[:, None]; return np.max([(y - p[0]) * q[0] + (z - p[1]) * q[1] for p, q in zip(SHIELD, n)], 0)
BOWL = lambda q: -1.75 * (1 - q ** 2)
RIM_ = np.concatenate([a + (b - a) * np.array([0, 1 / 3, 2 / 3])[:, None] for a, b in zip(SHIELD, np.roll(SHIELD, -1, 0))])          # three corners on each side of it
def ring_(q):
    """The ring of the dish that lies q of the way from its middle to its rim: inside an oval, and more and more the outline itself."""
    way = RIM_ / V(WIDE, HIGH_); oval = way / np.linalg.norm(way, axis=1)[:, None] * V(WIDE, HIGH_); return q * (oval + (RIM_ - oval) * q ** 2)
def dish(v, hurt, M=None):
    """All about the axis on which it turns: a drum, a mast, the dish, hollow and broader than high, and before its middle on three struts the horn that sends. A shell has torn a piece out of its edge if it is hurt. M: where the dish lies, X out of its face, if it has fallen off its mast."""
    def drum(c): dark(c); q = np.hypot(c.b, c.c); wall = np.abs(c.LN[:, 0]) < .5; c.col = c.col * (1.15 + .35 * wall)[:, None]; way = np.arctan2(c.b, c.c) * 5 / np.pi; c.lay(wall * step(.14, .08, np.abs(way % 1 - .5)) * band(.3, .9, c.a, .05), BLACK)
    fallen = M is not None; v.round([(-.1, 1.75), (.2, 1.75), (.25, 1.5), (.55, 1.48), (.72, 1.15), (.5, .9), (.5, 0)] if fallen else [(-.1, 1.75), (.2, 1.75), (.25, 1.5), (1., 1.45), (1.2, 1.15), (1.2, 0)], put((0, 0, 0), UP), drum, 14); fallen or v.hull([(-1.1, 1), (.7, 1), (-.7, 2.4), (-1.7, 5.4), (-2.3, 5.4), (-2., 2.2)], .7, dark)
    M = M if fallen else put((.35, 0, 5.05), turned(('y', -8))); rho = np.array([0., .3, .55, .8, 1]); torn = {20: .74, 21: .5, 22: .6, 23: .8} if hurt else {}
    if hurt and not fallen: at = lambda y, z: (v.lean @ M @ V(BOWL(math.hypot(y / WIDE, z / HIGH_)), y, z, 1))[:3]; v.fires = [(at(4.2, -2.6), 1.9, (.1, -.75, .6), 6), (at(-4.6, 1.5), 1.3, (0, .7, .5), 3.5)]; v.shots = [(*at(-4.7, 1.4), .85), (*at(1.6, 2.5), .55), (*at(-1.9, -2.3), .6)]
    k = np.ones((len(rho), len(RIM_)))
    for i, far in torn.items(): k[-1, i], k[-2, i] = far, min(1, far / .8 - .05)
    flat = np.stack([ring_(q) for q in rho]) * k[..., None]; at = np.stack([BOWL(rho[:, None] * k), flat[..., 0], flat[..., 1]], -1); at = np.concatenate([at, at[:, :1]], 1)
    if fallen: b, c = at[..., 1], at[..., 2]; at[..., 0] = .3 * at[..., 0] + 1.3 * step(3.4, .2, np.hypot(b - 1.9, c - .9)) + .28 * np.maximum(-b - 2.6, 0) ** 1.25 - .9 * step(2.5, 0, np.hypot(b - 3.2, c - 4.2))          # a dent in its middle, one end bent up, and a notch in its edge
    nets = [at, at - V(.5, 0, 0)]
    def face_(c):
        q, d, front, way = np.hypot(c.b / WIDE, c.c / HIGH_), outside(c.b, c.c), c.LN[:, 0] > 0, np.arctan2(c.c / HIGH_, c.b / WIDE) * 11 / np.pi
        c.lay(c.all, mix(np.broadcast_to(SILVER * 1.22, c.P.shape), SILVER * .84, step(.05, .5, q))); c.lay(front * step(.53, .5, q) * step(.3, .5, q) * .6, SILVER * 1.35); c.col = c.col * (1 - .5 * front * np.exp(-((q - .545) / .018) ** 2))[:, None]
        c.lay(front * band(.62, .77, q, .012) * step(.44, .41, np.abs(way % 1 - .5)), BLACK * 1.5); c.lay(.5 * front * step(.8, .86, q), SILVER * 1.02)          # a ring of black slots, and outside of it one calm field
        back_ = ~front * step(1.1, 1., -d); c.lay(back_, BLACK * 2.2); c.lay(back_ * step(.45, .47, np.abs(way % 1 - .5)), SILVER * .6); c.lay(~front * band(1.05, 1.45, -d, .06), SILVER * 1.1)          # behind it is dark at the edge, with pale joints
        c.lay(front * band(-.5, -.34, d, .05), SILVER * .5); c.lay(step(-.34, -.28, d), SILVER * (1.3 if not hurt else 1.)); c.even, c.kept = .7, .1 if fallen else .9; c.lies -= 1; c.bare = c.all
        if torn: bite = np.hypot(c.b - 4.9, (c.c + 3.1) * 1.1) - 2.2 + 1.3 * (cloud(c.L, .8, 53, 2) - .5); c.lay(step(.7, -.1, bite), BLACK * 2); c.lay(.7 * band(.55, .95, bite, .12) * step(.42, .58, cloud(c.L, .9, 54, 2)), GLOWED * .7)
    no = men.normals(at[1:, :-1], True); no = np.concatenate([np.broadcast_to(V(1, 0, 0), (1, len(RIM_), 3)), no]); no = np.concatenate([no, no[:, :1]], 1); no = no * np.sign(no[..., :1] + 1e-9)
    v.add([grid(nets[0], no), grid(nets[1], -no)], face_, M)
    way = unit(at[-1] * V(0, 1, 1)); v.add([grid(np.stack([nets[0][-1], nets[1][-1] + way * .02]), np.stack([way, way]))], lambda c: (c.lay(c.all, SILVER * (.95 if not hurt else .6)), setattr(c, 'even', .4)), M, fine=.5)
    # behind it the box with its red light, and ribs
    def box_(c): c.lay(c.all, IRON * .8); aft = c.LN[:, 0] < -.9; c.lay(aft * step(.16, .24, c.edge), BLACK); c.lay(aft * step(.5, .42, np.maximum(np.abs(c.b), np.abs(c.c - .2))), V(1.5, .16, .1)); c.even = .4; c.bare = c.all
    v.box((-2.85, -1.9), (-1.25, 1.25), (-1.3, 1.1), box_, at=[M], w=.1)
    def rib(c): c.lay(c.all, SILVER * .75); c.even = .4
    for w in (35, 145, 215, 325):
        d = V(0, WIDE * math.cos(math.radians(w)), HIGH_ * math.sin(math.radians(w))); p = [d * q + V(BOWL(q) - .54, 0, 0) for q in (.15, .5, .8)]; v.tube([p[0] - V(.35, 0, 0), p[1] - V(.3, 0, 0), p[2]], [.24, .24, .12], rib, 5, at=M)
    # three struts and the horn
    def strut(c): c.lay(c.all, PALE * 1.05); c.lay(.8 * band(.34, .66, (c.a + np.abs(c.b) * .5 + c.c) * .62 % 1, .05), DEEP * .5); c.even = .5
    if fallen: return                                                    # they have gone
    focus = V(4.5, 0, -.9); back = np.linalg.inv(M) @ V(.9, 0, 1, 1); v.tube([back[:3], focus - V(.15, 0, .25)], .36, strut, 5, at=M)
    for s in (1, -1):
        if hurt and s < 0: continue
        v.tube([V(BOWL(.62) + .1, s * 2.95, 1.75), focus], .31, strut, 6, at=M)
    horn = along(focus + V(.35, 0, -.05), V(-1.5, 0, .2)); v.round([(-.1, 0), (-.1, .42), (.45, .46), (.95, .72), (.95, .55), (.5, .25), (.5, 0)], M @ (hinged(tuple(focus), ('y', -30)) if hurt else np.eye(4)) @ horn, lambda c: (c.lay(c.all, IRON), c.lay(step(.58, .5, np.hypot(c.b, c.c)) * (c.a > .55), BLACK), setattr(c, 'even', .4)), 10, w=.03)

def various(hurt=False): from vehicles import china_mended, finds; v = make(hurt); china_mended.ecm(v); return finds.dealt(v)
