# What stands on the Listening outpost when it has set itself up: on the step of its roof the large white dish with its star, before it the broad flat arm with the head that hears, on the cab a small bar that swings, and two legs at its sides. The game moves all of them, each on a bone of its own.
from vehicles.carriers_parts import *
from vehicles.outpost import MILK, band_, box, cab

REPLACES, DAMAGED = 'nvloutpost_b', 'nvloutpost_bd'
WHITE, RIM, HALF = rgb(212, 218, 198), rgb(70, 84, 44), 8.55             # of the dish: its white, the green of its edge, half its width
MAST, HINGE, TILT = (-16.5, 0, 0), (-16.45, 0, 16.42), 45                # about what it turns, about what dish and arm tip, and how far
HIPS, ANKLE, KNEE = {1: (.3, 4.7, 3.82), -1: (.3, -4.7, 3.82)}, 7.28, .72     # where the legs hang, how far out the foot is, and how far from its middle the toes have their hinges
TOES = {-1: dict(TOE14=0, TOE13=90, TOE15=-90), 1: dict(TOE16=0, TOE17=-90, TOE18=90)}          # by side: whither each toe points
LEG, FOOT = {1: 'ARM06', -1: 'ARM05'}, {1: 'HOUSECOLOR05', -1: 'HOUSECOLOR04'}

def places(up=1.):
    """Where each part stands, set up (1) or folded for the road (0). A part is made about its own hinge: the dish with X up along it and Z out of its face, the arm with X along it, a leg with X out to its foot."""
    at = {'TURRET01': put(MAST), 'SMALLDISH': put((13.5, .15, 13.7)), 'HOUSECOLOR01': put((13.5, .15, 13.7)), 'LINE27': put(HINGE, about('y', -TILT if up else 5.2))}; at['BOX31'] = at['HOUSECOLOR03'] = put(HINGE, about('y', -135 if up else 0) @ np.diag([1., -1, -1]))
    for s, hip in HIPS.items():
        at[LEG[s]] = leg = put(hip, about('z', s * 45 * up)); at[FOOT[s]] = foot = leg @ put((ANKLE, 0, -2.56 * up)); at |= {k: foot @ put(turn=about('z', a)) @ put((KNEE, 0, -.96), about('y', 90 - 80 * up)) for k, a in TOES[s].items()}
    return at

def make(hurt=False, up=True):
    v = Carrier(box); v.look.update(side=.5, deep=.3, dusty=0); at = places(); v.folds = {k: (at if up else places(0))[k] @ np.linalg.inv(at[k]) for k in at}
    if hurt: v.fires = [((-15.2, -1.6, 15.2), 1.3, (.4, -.3, .6), 3.5)]
    gear(v, at, hurt); return v

def gear(v, at, hurt):
    """All that stands on the lorry, each part where `at` says."""
    on = lambda part: v.on(part, lean=at[part])
    on('TURRET01'); mast(v); on('LINE27'); arm(v, hurt); on('BOX31'); dish(v, hurt); on('HOUSECOLOR03'); ring(v)
    on('SMALLDISH'); v.tube([(0, 0, 0), (0, 0, 1.4)], .2, IRON * .8, 6); v.tube([(0, 0, 1.3), (.5, 0, 1.75), (1.35, 0, 2.6)], [.16, .2, .28], MILK, 6); on('HOUSECOLOR01'); bar(v, hurt)
    for s in (1, -1):
        on(LEG[s]); leg(v, s); on(FOOT[s]); foot(v)
        for k in TOES[s]:
            if hurt and k == 'TOE13': continue                           # one has been lost
            on(k); toe(v)

def mast(v):
    def drum(c): cab(c); q = np.hypot(c.b, c.c); wall = np.abs(c.LN[:, 0]) < .5; c.col = c.col * (1 + .3 * wall)[:, None]; way = np.arctan2(c.b, c.c) * 6 / np.pi; c.lay(wall * step(.16, .1, np.abs(way % 1 - .5)) * band(.35, 1., c.a, .05), DARK); joint(c, c.a - 1.18, on=wall, wide=.1)
    v.round([(-.1, 1.95), (.16, 1.95), (.2, 1.55), (1.2, 1.5), (1.45, 1.2), (1.45, 0)], put((0, 0, 14.15), UP), drum, 14)

def arm(v, hurt):
    """Two cheeks at the hinge, from them a trough that grows narrower, and at its end the horn that looks back at the dish."""
    def cheek(c): box(c); c.col = c.col * 1.25; side = np.abs(c.LN[:, 1]) > .8; q = np.hypot(c.a - .1, c.c); c.lay(side * band(.28, .52, q, .05), BLACK); c.lay(side * step(.2, .14, q), IRON)
    for s in (1, -1): v.hull([(-.75, -.15), (-.2, -.85), (2., -1.9), (2.5, -1.2), (.5, .55), (-.1, .55)], (1.9, 2.5), cheek, at=None if s > 0 else FLIP, w=.1)
    v.tube([(0, -2.75, 0), (0, 2.75, 0)], .3, IRON, 8); v.box((-.2, 1.), (-1.95, 1.95), (-2., -.45), dark, w=.1)
    bend = hinged((4.4, 0, -1.3), ('x', 14), ('y', 9)) if hurt else np.eye(4)
    ends = (1.3, 2.3, -2.1), (6.9, 1.8, -1.45); ring_ = lambda x, a, b, c, h: [(x, a, c), (x, b, c), (x, b, c + h), (x, a, c + h)]
    def plate_(c): c.lay(c.all, rgb(182, 190, 186)); c.lay(.5 * step(.45, .6, cloud(c.L, .5, 24, 2)), rgb(150, 160, 154)); c.lay(step(.3, .12, 2.3 - .09 * (c.a - 1.3) - .42 - np.abs(c.b)), BLACK * 2); c.even = .55
    def beam(c): cab(c); c.lay(.7 * c.all, CREAM * 1.05); c.even = .5; side = np.abs(c.LN[:, 1]) > .8; c.lay(side * step(.05, -.05, np.minimum(*(rounded(c.a, c.c - .116 * (c.a - 1.3), (x, x + .9, -1.85, -1.6), .05) for x in (2.2, 4.9)))), BLACK * 2)
    v.add(solid([ring_(x, w - .3, .3 - w, c + .14, .3) for x, w, c in ends], .04), plate_, at=bend); v.add(solid([ring_(x, w - .45, w, c, .62) for x, w, c in ends], .07), beam, at=[bend, bend @ FLIP])
    def head(c):
        cab(c); c.lay(.75 * c.all, CREAM * 1.12); c.even = .5; side = np.abs(c.LN[:, 1]) > .7; c.lay(step(.1, .03, c.edge), DEEP * .9); c.col = c.col * (1 + .25 * side)[:, None]
        back = (c.LN[:, 0] < -.5) * (c.LN[:, 2] > .2); d = rounded(c.b, c.c, (-1.35, 1.35, -.52, .2), .05); c.lay(back * step(.05, -.05, d), BLACK * 2); c.lay(back * step(-.1, -.2, d) * band(.25, .75, c.b * 1.6 % 1, .1), IRON * .8)          # flat slats that look at the dish, no opening
        if hurt: c.spared = .9; c.lay(.8 * step(.25, -.3, np.hypot(c.a - 6.9, c.b + 1.7) - .6 + 1.2 * (cloud(c.L, .8, 26, 2) - .5)), BLACK * 2)
    v.add(solid([[(6.7, y * .95, -1.5), (7.55, y * .95, -1.35), (8.05, y, -.35), (7.7, y, .3), (7.05, y, .22), (6.55, y * .95, -.85)] for y in (-1.95, 1.95)], .1), head, at=bend)

def outline(a, b):
    """How far a place on the dish lies outside of it: a broad plate with its corners cut off."""
    return np.maximum(np.maximum(np.abs(b) - HALF, np.abs(a - 5.55) - 4.8), (np.abs(b) - HALF + np.abs(a - 5.55) - 4.8 + 1.5) * .7071)

def hollow(a, b): return .026 * b ** 2 + .016 * (a - 5.55) ** 2 - .25

BITE = (-9, 1.1, 1.5, 2., 2.4, 2.9, 3.3, 3.9, 4.3, 4.9, 5.3, 9), (0, 0, .9, .7, 2., 2.7, 1.8, 2.2, 1.2, 1.1, 0, 0)          # across the dish, and how deep a piece of its upper edge is gone there
GROUPS = [(8.3, -6.4, .2), (7.9, -5.7, .4), (7.3, -5.2, .52), (7.5, -4.3, .22), (6.5, -5., .3), (5.9, -3.8, .17), (5.5, -4.5, .24), (5.4, 4., .2), (4.8, 4.8, .3), (4.4, 5.5, .56), (3.7, 5.5, .32), (3.6, 6.7, .18), (2.6, 6.3, .26)]          # marks of bullets, in two tight groups
def riddled(c):
    """The white of the dish when it has been hit: small grey marks of unlike size in two groups, soot that has been drawn down and aside from the torn edge, thinner and thinner, and below a burn at the other edge."""
    def smoke(at, way, r, long): d = unit(V(*way)); q = np.stack([c.a - at[0], c.b - at[1]], 1); u, w = q @ d, np.abs(q @ V(-d[1], d[0])); return 1 - np.hypot(w / (r * (1 + .5 * np.clip(u / long, 0, 1))), np.where(u > 0, u / long, u / r)) + 1.1 * (cloud(np.stack([w, .35 * u, 0 * u], 1), .8, 27, 3) - .5)
    far = smoke((9.2, 2.9), (-.75, .65), 2.3, 6.5); c.col = c.col * (1 - .55 * step(-.1, .6, far))[:, None]; c.lay(.94 * step(.42, .72, far), BLACK * 2); low = smoke((.9, -2.4), (.4, .9), 1.7, 3.4) + .5 * (cloud(c.L * V(1.6, .8, 1), 1.1, 33, 3) - .5); c.lay(.7 * band(.02, .3, low, .12) * step(.42, .56, cloud(c.L, .9, 30, 2)), GLOWED * .6); c.lay(.94 * step(.18, .42, low), BLACK * 2)
    gone = np.abs(c.a - 10.4 + np.interp(c.b, *BITE)) + 9 * (np.interp(c.b, *BITE) < .1); c.lay(step(.55, .3, gone + .5 * (cloud(c.L, 1.1, 28, 2) - .5)), BLACK); c.lay(.8 * step(.2, .08, gone) * step(.45, .55, cloud(c.L, 1.3, 29, 2)), NAKED * .6)
    c.col = c.col * (1 - .34 * step(.42, .6, cloud(c.L * V(.7, .45, 1), .33, 31, 3) + .022 * c.b))[:, None]          # a grey breath of smoke over the half behind the hole
    for i, (a, b, r) in enumerate(GROUPS):
        x, y = c.a - a, c.b - b; way = np.arctan2(y, x); q = np.hypot(x, y) / r * (1 + .5 * (cloud(np.stack([np.cos(way), np.sin(way), 0 * way + 1.7 * i], 1), 1.2, 32, 2) - .5)); c.col = c.col * (1 - .28 * step(2.3, 1.1, q))[:, None]; c.lay((.5 + .4 * step(-.4, .6, np.cos(way - 2.6))) * band(.5, 1.05, q, .18), rgb(118, 122, 112)); c.lay(step(.62, .4, q), BLACK * (2 if r > .3 else 7))

def dish(v, hurt):
    """The dish is a sheet bent along its width, with a dark edge and a red star on its white face. Behind it two arms carry the box with the works. Nothing else stands there: the narrow sides of ribs came through the white in our drawing, as rows of dark points."""
    y = np.linspace(-HALF, HALF, 15)
    if hurt: y = np.sort(np.r_[y[(y < 1) | (y > 5.4)], BITE[0][1:-1]])
    reach = np.where(np.abs(y) > HALF - 1.45, 4.8 - 1.5 + HALF - np.abs(y), 4.8); t = np.linspace(-1, 1, 6)
    A, B = 5.55 + t[:, None] * reach, np.broadcast_to(y, (6, len(y))); fires = v.fires
    if hurt: v.fires = []; A = np.minimum(A, 10.4 - np.interp(y, *BITE)[None] - .12 * (5 - np.arange(6))[:, None])          # a shell has torn a piece out of its upper edge
    C = hollow(A, B); C = C + (1.9 * step(2.5, 0, np.hypot(A - 10.3, B + 8.5)) if hurt else 0); top, low = np.stack([A, B, C], -1), np.stack([A, B, C - .5], -1)
    def face_(c):
        coat(WHITE, WHITE * 1.08, mix(WHITE, MILK, .7) * .95, .17, 21)(c); d = outline(c.a, c.b); front = c.LN[:, 2] > 0; c.lay(.5 * np.exp(-(d / 1.1) ** 2), MILK * .8); c.lay(step(-.62, -.5, d), RIM); c.lay(step(-.3, -.2, d), rgb(26, 30, 20))
        red_star(c, -c.b, c.a - 5.9, 1.75, front * 1., .85); c.even, c.kept = .75, 1.; c.lies -= 1; c.bare = c.all
        if hurt: riddled(c)
    v.add([grid(top, men.normals(top, False) * np.sign(men.normals(top, False)[..., 2:])), grid(low, -men.normals(low, False) * np.sign(men.normals(low, False)[..., 2:]))], face_)
    loop = lambda q: np.concatenate([q[0], q[1:, -1], q[-1, -2::-1], q[-2::-1, 0]]); a, b = loop(top), loop(low); way = np.cross(np.roll(a[:-1], -1, 0) - np.roll(a[:-1], 1, 0), (0, 0, 1)); way = unit(way * np.sign((way * (a[:-1] - V(5.55, 0, 0))).sum()))[np.r_[:len(way), 0]]; v.add([grid(np.stack([a, b]), np.stack([way, way]))], rgb(30, 34, 22), fine=.5); v.fires = fires
    def beam(c): c.lay(c.all, rgb(44, 48, 36)); c.lay(.7 * step(.2, .05, c.edge), GREEN); c.even = .4
    for s in (1, -1): v.hull([(-.7, -.5), (-.2, .25), (2.6, -.9), (8.2, -1.15), (8.2, -1.65), (2.7, -1.7)], (1.3, 1.72), beam, at=None if s > 0 else FLIP, w=.06)
    def works(c): box(c); on = c.LN[:, 2] < -.8; louvre(c, on, c.a, c.b, (-1.3, 1.3, -.85, .85), 5, MILK); c.even = .5
    v.box((4.3, 7.9), (-1.3, 1.3), (-1.62, -.5), works, w=.12)

GREY_ = rgb(150, 156, 138)
def ring(v):
    """In the army's colour: the eight-sided housing between dish and works."""
    o = [(3.15 * math.cos(math.radians(a + 22.5)), 2.78 * math.sin(math.radians(a + 22.5))) for a in range(0, 360, 45)]
    def skin(c): army(c); c.even = .6; c.col = c.col * (1 + .2 * (np.abs(c.LN[:, 2]) < .5))[:, None]; joint(c, np.where(np.abs(c.LN[:, 2]) < .5, c.c + .95, 9), wide=.1)
    v.stack([(5.75 + x, y) for x, y in o], [(-1.45, .25), (-1.2, 0), (-.55, 0)], skin, w=0)

def bar(v, hurt):
    """The small one on the cab: a bent bar with a dark face, its back in the army's colour."""
    y = np.linspace(-2.15, 2.15, 7); x = .17 * y ** 2 - .35; ring_ = lambda t: [(-.05, 1.05), (.35, 1.15), (.1, 2.45), (-.25, 2.4)]
    at = np.array([[(a + q, b, z) for q, z in ring_(0)] for a, b in zip(x, y)])
    def skin(c): army(c); c.even = .5; fore = c.LN[:, 0] > .5; d = rounded(c.b, c.c, (-1.85, 1.85, 1.5, 2.1), .1); c.lay(fore * step(.05, -.05, d), DARK * .8); c.lay(fore * step(0, -.1, d) * band(.3, .7, c.b * 2.2 % 1, .1), IRON)
    v.add(solid(at, .05), skin, at=hinged((0, 0, 1.3), ('x', 16)) if hurt else None)

LEG_ = rgb(132, 142, 112)
def leg(v, s):
    """A beam of grey-green steel, two flanges and a seam between them."""
    def skin(c): box(c); wall, up = np.abs(c.LN[:, 2]) < .5, c.LN[:, 2] > .8; c.lay(.8 * c.all, LEG_); c.lay(.7 * up * step(.34, .2, c.edge), LEG_ * 1.12); c.col = c.col * (1 - .5 * up * step(.1, .04, np.abs(np.abs(c.b) - .42)) * (c.a < 6))[:, None]; joint(c, *(c.a - x for x in (1.6, 3.8, 5.9)), on=wall * 1., wide=.1); c.lay((c.LN[:, 2] > .8) * step(.52, .46, np.maximum(np.abs(c.a - ANKLE), np.abs(c.b))), GREY_); c.lay(step(6.25, 6.32, c.a), ARMY, team=True); c.col = c.col * (1 + .3 * wall)[:, None]
    o = [(-.75, .8), (7.9, 1.02), (8.3, .65), (8.3, -.65), (7.9, -1.02), (-.75, -.8)]; v.stack(o, [(-.8, .12), (-.65, 0), (.1, 0), (.22, .14)], skin, w=.1)

def foot(v):
    def skin(c): army(c); wall = np.abs(c.LN[:, 2]) < .5; c.col = c.col * (1 + .25 * wall)[:, None]; joint(c, *(c.c - z for z in (-.2, .5)), on=wall * 1., wide=.1)
    r = lambda q, z: [(q, q, z), (-q, q, z), (-q, -q, z), (q, -q, z)]; v.add(solid([r(.74, -.95), r(.74, -.5), r(.6, .2), r(.6, 2.85), r(.45, 3.05)], .08), skin); v.round([(0, .26), (.1, .26), (.1, 0)], put((0, 0, 3), UP), BLACK, 8, w=0)

def toe(v):
    """Folded it hangs from its hinge, set up it lies on the ground."""
    def skin(c): c.lay(c.all, GREY_); up = np.abs(c.LN[:, 2]) > .8; c.lay(up * band(.2, .75, c.a * 2.6 % 1, .1) * step(.16, .24, c.edge), BLACK); c.even = .5
    v.stack([(-.05, .62), (1.05, .62), (1.5, .36), (1.5, -.36), (1.05, -.62), (-.05, -.62)], [(-.09, 0), (.09, 0)], skin, w=.04)
