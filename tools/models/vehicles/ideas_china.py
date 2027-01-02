# China's vehicles are nearly alike, so that the one exception is seen, and a player laughs (ideas for what people do with their machines, 2 January 2027). Each is a piece by itself with the letter i, as the sunflower of China's dozer in ideas.py; how often somebody
# has it stands in models/traits.json5. Nothing of it lies on the army's colour, looks like something earned, or carries a sign.
from vehicles.brought import *

def on_it(feel, xy, off=.06):
    """A net of places seen from above, laid onto the surface below it and `off` away from that."""
    net = np.array([[(x, y, feel.far('z', x, y)) for x, y in row] for row in np.asarray(xy, float)], float)
    if np.isnan(net).any(): raise ValueError(f'nothing lies below {net[np.isnan(net[..., 2])][:, :2].round(1).tolist()}')
    n = men.normals(net, False); n *= np.sign(n[..., 2:]) + (n[..., 2:] == 0); return net + n * off
def to_line(P, line, closed=False):
    """How far each of these places is from a line through these points, all of it flat."""
    line = np.asarray(line, float); pairs = zip(line, np.roll(line, -1, 0)) if closed else zip(line, line[1:])
    return np.min([np.linalg.norm(P - q - np.clip(((P - q) @ (r - q)) / max((r - q) @ (r - q), 1e-9), 0, 1)[:, None] * (r - q), axis=1) for q, r in pairs], 0)


# ---------------------------------------------------------------- long johns on the gun
WOOL = rgb(238, 231, 212)
def underwear(v, x, z, hurt=False):
    """Long johns slung over a barrel along X to dry: on its left the seat with a round scorched hole, on its right both legs with their knitted cuffs. Nothing dries washing like a gun that throws fire. Hit: one leg has burnt off."""
    def knit(c, on): c.lay(on * step(.35, .65, np.abs(c.x / .24 % 1 - .5) * 2) * .6, rgb(168, 150, 122)); c.col = c.col * (1 - .22 * on)[:, None]
    def wool(c): c.lay(c.all, WOOL * 1.05); c.col = c.col * (.84 + .3 * cloud(c.P * V(1.5, 1, .35), .8, 41, 2))[:, None]; c.rough[:] = 1; c.lies -= .5; c.bare = c.all * .6
    def seat(c):
        wool(c); out = step(.2, .6, c.N[:, 1]); knit(c, step(z - 3.35, z - 3.5, c.z)); q = np.hypot(c.x - x - .25, c.z - z + 1.55) + .14 * (cloud(c.P, 1.4, 42, 2) - .5); c.lay(out * step(1.2, .7, q) * .9, rgb(166, 112, 58)); c.lay(out * step(.82, .7, q), rgb(70, 42, 24)); c.lay(out * step(.62, .55, q), DARK * .4)
    def leg(c):
        wool(c); knit(c, step(z - 4.45, z - 4.6, c.z))
        if hurt: q = c.z - z + 2.6 + .9 * (cloud(c.P, 1.1, 43, 3) - .5); on = c.x < x; c.lay(on * step(1.1, .5, q), rgb(150, 98, 52)); c.lay(on * step(.6, .3, q), DARK * .5)
    across = lambda path, radii: soft(men.pipe([(a, b, z + h) for a, b, h in path], radii, 8, up=(1, 0, 0), close=(True, True)), True); M = np.eye(4); n = len(v.pieces)
    v.add(lifted(across([(x, -.5, 1.2), (x, .35, 1.28), (x, 1.1, .85), (x, 1.42, -.1), (x, 1.5, -1.5), (x, 1.5, -3.), (x, 1.55, -3.9)], [(.2, 1.55), (.24, 1.7), (.27, 1.8), (.3, 1.85), (.34, 1.85), (.3, 1.72), (.3, 1.66)]), M, .4), seat, fine=1.5)
    for s, short in ((1, False), (-1, hurt)):
        path = [(x + s * .8, .3, 1.32), (x + s * .84, -.5, 1.28), (x + s * .88, -1.15, .8), (x + s * .92, -1.42, -.2), (x + s * .98, -1.5, -1.6), (x + s * 1.1, -1.55, -3.1), (x + s * 1.2, -1.6, -4.4), (x + s * 1.22, -1.62, -5.2)]; radii = [(.2, .7), (.26, .78), (.29, .8), (.32, .78), (.34, .72), (.32, .62), (.28, .52), (.33, .58)]
        v.add(lifted(across(path[:6] if short else path, radii[:6] if short else radii), M, .4), leg, fine=1.3)
def inferno(v, hurt):
    """Between the army's jacket and the black brake, where the steel gets hot."""
    v.on('BARREL01', turns=True)
    with choice(v, 'i:1/10'): underwear(v, 24., 12.8, hurt)


# ---------------------------------------------------------------- the daughter drew a fish
FISH = [(0, .3, .25), (.35, .8, .7), (1.1, 1.4, 1.2), (2.1, 1.75, 1.5), (3.1, 1.6, 1.3), (4, 1., .85), (4.6, .5, .45), (5., .62, .5), (5.6, 1.25, 1.), (6.3, 1.95, 1.5)]          # from its mouth to its tail: how far it reaches to its back and to its belly
def fish(v, feel, at, way):
    """What a child has drawn on the wing in thick crayon: a huge lopsided fish that laughs, and three bubbles. at: its mouth; way: to where its tail lies, in degrees; its back is to the left of that."""
    back, d = V(-math.sin(math.radians(way)), math.cos(math.radians(way))), V(math.cos(math.radians(way)), math.sin(math.radians(way))); at = V(*at); place = lambda u, w: at + d * u + back * w
    blue, orange, red = rgb(38, 62, 120), rgb(240, 138, 40), rgb(206, 44, 40)
    notch = lambda u, q: u - (.85 * (1 - abs(q)) if u > 6 else .3 * (1 - abs(q)) if u > 5.3 else 0); net = [[place(notch(u, q), q * (a if q > 0 else b)) for q in (-1, -.5, 0, .5, 1)] for u, a, b in FISH]
    rim = [(u, a) for u, a, _ in FISH] + [(5.45, 0)] + [(u, -b) for u, _, b in FISH[::-1]]
    def skin(c):
        P = np.c_[(c.P[:, :2] - at) @ d, (c.P[:, :2] - at) @ back]; u, w = P.T; shaky = P + .06 * np.c_[np.sin(w * 4), np.sin(u * 3.1)]; wax = step(.3, .5, cloud(c.P, 2.6, 51, 2)); line = lambda wide, *p: step(wide + .05, wide - .05, to_line(shaky, p)) * (.75 + .25 * wax)
        hatch = np.abs((u * .8 + w * .9 + .12 * np.sin(u * 2.3)) / .42 % 1 - .5) * 2; c.lay(c.all, rgb(246, 238, 208)); c.lay(step(.92, .7, hatch) * (.8 + .2 * wax), orange); c.lay(line(.13, (2.2, -.5), (2.9, -.15), (3.2, -.7)), blue); c.lay(line(.1, (5.2, .5), (5.9, 1.2)) + line(.1, (5.2, -.4), (5.9, -.9)), blue)
        smile = [(.5, -.05), (.75, -.5), (1.2, -.75), (1.75, -.62), (2., -.2)]; inside = (to_line(shaky, smile, True) < .03) | ((w < -.05 - .1 * u) & (w > -.95) & (np.hypot(u - 1.25, w + .1) < .66)); c.lay(inside * 1., red); c.lay(line(.13, *smile) + line(.1, smile[0], smile[-1]), blue)
        q = np.hypot(u - 1.3, w - .72); c.lay(step(.5, .42, q), rgb(252, 250, 240) * 1.1); c.lay(np.exp(-((q - .5) / .09) ** 2), blue); c.lay(step(.24, .17, np.hypot(u - 1.18, w - .66)), rgb(22, 24, 34)); c.lay(step(.3, .2, to_line(P, rim, True)) * (.8 + .2 * wax), blue); c.rough[:] = 1; c.lies -= 1; c.bare = c.all
    v.add(soft(on_it(feel, net, .2)), skin, fine=1.9)
    for u, w, r in ((-.8, .6, .34), (-1.2, 1.3, .42), (-.4, 1.7, .46)):
        o = place(u, w); ring = [[o + V(math.cos(a), math.sin(a)) * r * k for a in np.linspace(0, 2 * np.pi, 11)] for k in (1, .05)]
        def bubble(c, o=o, r=r): q = np.hypot(c.x - o[0], c.y - o[1]) / r; c.lay(c.all, rgb(226, 236, 236)); c.lay(step(.55, .7, q), rgb(58, 112, 176)); c.lay(step(.24, .14, np.hypot(c.x - o[0] - .3 * r, c.y - o[1] + .25 * r) / r), rgb(252, 252, 250) * 1.1); c.rough[:] = 1; c.lies -= 1; c.bare = c.all
        v.add(soft(on_it(feel, ring, .2)), bubble, fine=1.9)
def mig(v, hurt):
    """On the left wing, between the body and the star, and so far off it that it lies over the silk of a heroic one as well: she has drawn on that too, and he keeps both."""
    with choice(v, 'i:1/10'): v.on('CHASSIS'); fish(v, resting(v, 'CHASSIS'), (-.9, 3.95), 171)


# ---------------------------------------------------------------- feet out of the hatch
def feet(v, M, hurt=False):
    """Of a round lid at M, Z out of the roof: it stands open, and two feet in thick socks stick out, their soles to the sky, a big toe through a hole. One seat too few, and he has found a way to lie down."""
    sock, skin_ = rgb(238, 228, 200), rgb(226, 158, 124)
    def rim(c): inner = step(1.3, 1.22, np.hypot(c.b, c.c)); v.coat(c); c.lay(inner, DARK * .4); c.lies -= inner
    v.round([(-.05, 1.62), (.34, 1.62), (.34, 1.25), (.16, 1.2), (.16, 0)], M @ put(turn=UP), rim, 16, w=.06)
    def lid(c): q, below = np.hypot(c.b, c.c), step(-.5, -.8, c.LN[:, 0]); v.coat(c); c.lay(below, rgb(188, 192, 150)); c.lay(below * band(1.02, 1.16, q, .04), DARK)
    v.round([(-.14, 0), (-.14, 1.38), (.14, 1.45), (.2, 1.3), (.2, 0)], M @ put((-2.95, 0, .72), turned(('y', 244))), lid, 16, w=.05)          # fallen back onto the roof
    M = M @ np.diag([1.2, 1.2, 1, 1])
    def knitted(c): c.lay(c.all, sock * 1.08); c.col = c.col * (.88 + .2 * cloud(c.P, 1.2, 62, 2))[:, None]; c.rough[:] = 1; c.lies -= .6
    for s, turn, rise, high in ((1, 24, -6, .95), (-1, -19, -13, .75)):
        v.add(soft(men.pipe([(-.1, s * .5, -.1), (-.14, s * .52, .4), (-.2, s * .56, high)], [.45, .43, .36], 8, close=(False, True)), True), lambda c: (knitted(c), c.lay(band(.3, .62, c.c, .04), rgb(176, 76, 58))), M)
        F = M @ put((-.2, s * .56, high + .2), turned(('y', rise), ('z', turn)))          # X to his toes, Z out of the sole: heel, arch, ball and toes, as one knows it from a wet floor
        rows = [(-.55, 0, .2, .16), (-.42, 0, .42, .3), (0, 0, .5, .36), (.55, -.02, .42, .3), (1.05, -.02, .52, .3), (1.5, -.04, .64, .3), (1.95, -.08, .58, .26), (2.25, -.12, .36, .18)]
        def sole(c, s=s):
            knitted(c); up = step(.2, .7, c.LN[:, 2]); c.lay(.62 * up * np.max([step(.46, .2, np.hypot(c.a + .02, c.b)), step(.58, .3, np.hypot((c.a - 1.4) * 1.1, c.b + s * .04)), *(step(.17, .1, np.hypot(c.a - 2.12 + .22 * i, c.b + s * (.3 - .24 * i))) for i in range(1, 5))], 0), rgb(166, 148, 116))
            if s > 0: c.lay(step(.44, .36, np.hypot(c.a - 2.1, c.b + .3)), rgb(96, 72, 54))
        v.add(soft(men.pipe([(x, s * y, 0) for x, y, _, _ in rows], [(w, h) for _, _, w, h in rows], 10, close=(True, True)), True), sole, F, fine=1.8)
        if s > 0: v.add(ball(.42, .29, .27, 3, 7), lambda c: (c.lay(c.all, skin_), c.lay(step(.08, .2, c.a) * step(-.02, -.1, c.c), rgb(246, 220, 198)), c.lies.__isub__(1)), F @ put((2.28, -.3, .06)), fine=1.8)
def boots(v, M):
    """His boots, set tidily side by side."""
    leather = rgb(112, 74, 48)
    def skin(c): c.lay(c.all, leather); c.lay(.5 * step(.3, .9, c.LN[:, 2]), rgb(164, 120, 84)); c.lay((c.c < .16) * 1., DARK * .6); c.lay(step(.9, .97, c.LN[:, 2]) * step(1.5, 1.56, c.c), DARK * .3)
    for s in (1, -1):
        B = M @ put((0, s * .43, 0), turned(('z', s * 2))); v.add(solid([[(-.5, -.3, 0), (1.05, -.3, 0), (1.25, 0, 0), (1.05, .3, 0), (-.5, .3, 0)], [(-.5, -.3, .42), (1., -.28, .4), (1.18, 0, .38), (1., .28, .4), (-.5, .3, .42)], [(-.48, -.28, .74), (.5, -.24, .72), (.62, 0, .7), (.5, .24, .72), (-.48, .28, .74)]], .08), skin, B)
        v.round([(.6, .36), (1.5, .4), (1.6, .4), (1.58, .28), (1.3, .2), (1.3, 0)], B @ put((-.1, 0, 0), UP), lambda c: (c.lay(c.all, leather), c.lay(band(1.42, 1.56, c.a, .03) * step(.3, .36, np.hypot(c.b, c.c)), rgb(138, 104, 74)), c.lay(step(.31, .27, np.hypot(c.b, c.c)) * step(1.2, 1.25, c.a), DARK * .35)), 9, w=.03)
def troopcrawler(v, hurt):
    """The leader's lid on the left, and the boots on the roof between the two."""
    roof = Skin(v); v.on('BOX01')
    with choice(v, 'i:1/12'): feet(v, put((8.4, 2.65, roof.far('z', 8.4, 2.65) - .04)), hurt); boots(v, put((4.7, .1, roof.far('z', 4.7, .1))) @ np.diag([1.25, 1.25, 1.15, 1]))


# ---------------------------------------------------------------- a bath over the engine
ENAMEL, IRONWORK, WATER = rgb(250, 250, 244), rgb(54, 56, 54), rgb(104, 184, 206)
def bathtub(v, M, hurt=False, long=3.7, wide=1.9, deep=2.15):
    """A white enamel bathtub on lion's feet, full of water, with a yellow sponge on its rim: 0 of M is the ground below its middle, X across it, Y along it, Z up. The engine below keeps it warm. Hit: a shell has gone through it, and half of the water has run out."""
    t = np.arange(20) * 2 * np.pi / 20; oval = lambda k, g: np.stack([np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .8 * (wide * k - g), np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .8 * (long * k - g)], -1); low, top = .7, .7 + deep; level = low + deep * (.4 if hurt else .84)
    rows = [(.0, 0, low), (.62, 0, low), (.80, 0, low + .22), (.90, 0, low + .75), (.95, 0, top - .3), (1.0, 0, top - .16), (1.09, 0, top - .05), (1.08, 0, top + .1), (.90, 0, top + .1), (.85, 0, top - .12), (.82, 0, level - .1)]
    def enamel(c):
        c.lay(c.all, ENAMEL * 1.06); c.col = c.col * (1 - .26 * step(top - .5, low, c.c) * step(.2, -.2, c.LN[:, 2]))[:, None]; rim = np.hypot(c.a / wide, c.b / long); c.lay(.9 * band(top - .34, top - .2, c.c, .03) * (rim > .9), rgb(44, 70, 124)); c.rough[:] = .4; c.lies -= .7
        c.lay(.8 * step(.66, .72, cloud(c.L, 1.1, 81, 2)) * step(top - .7, low, c.c), rgb(40, 42, 48))          # where the enamel has come off
        if hurt: q = np.hypot(c.b - 1.1, c.c - low - 1.05) + .25 * (cloud(c.L, 1.6, 82, 2) - .5); c.lay(step(.78, .66, q) * (c.a < 0), rgb(150, 92, 52)); c.lay(step(.6, .5, q) * (c.a < 0), DARK * .3)
    v.add(soft(np.stack([np.c_[oval(k, g), np.full(20, z)] for k, g, z in rows]), True), enamel, M, fine=1.1)
    def water(c): c.lay(c.all, WATER * 1.15); c.lay(.6 * step(.56, .68, cloud(c.L * V(1, .5, 1), 1.3, 83, 2)), rgb(222, 242, 244)); c.lay(step(.80, .88, np.hypot(c.a / (wide * .9), c.b / (long * .9))) * .6, rgb(236, 248, 248)); c.rough[:] = .3; c.lies -= 1; c.bare = c.all
    v.add(soft(np.stack([np.c_[oval(k, 0), np.full(20, level + .1 * (1 - k))] for k in (.86, .5, .02)]), True), water, M, fine=1.1)
    for s in (1, -1):
        for e in (1, -1): v.add(soft(men.pipe([(s * wide * .62, e * long * .6, low + .35), (s * wide * .86, e * long * .68, low - .02), (s * wide * .78, e * long * .66, .32), (s * wide * .98, e * long * .70, .1)], [.2, .26, .17, .25], 6, close=(True, True)), True), lambda c: (c.lay(c.all, rgb(206, 166, 82)), np.subtract(c.lies, 1, out=c.lies)), M, fine=.7)          # a lion's paw at each corner
    if not hurt:
        def sponge(c): c.lay(c.all, rgb(255, 206, 44) * 1.1); c.lay(step(.58, .64, cloud(c.L, 2.6, 84, 2)) * .7, rgb(206, 146, 24)); c.rough[:] = 1; c.lies -= 1; c.bare = c.all
        v.add(slab((-.62, .62), (-.95, .95), (0, .85), .16, .12), sponge, M @ put((wide * .62, long * .52, top - .02), turned(('z', 24), ('y', 10))), fine=1.3)
def battlemaster(v, hurt):
    """Hung behind the turret on two arms, over the engine, and it turns with the turret: below the sash that a heroic one wears, clear of its bow, and lower than the roof. The one with the reactor has his pipes there, and no bath."""
    lean = np.eye(4) if v.leans['turret'] is None else v.leans['turret']; v.on('TURRET01', turns=True, lean=lean)
    with choice(v, 'i:1/25'):
        for s in (1, -1): v.box((-9.15, -3.3), tuple(sorted((s * 2.75, s * 3.1))), (7.62, 7.95), IRONWORK, w=.05, fine=.6)
        bathtub(v, put((-7.65, 0, 7.95), turned(('x', 5 if hurt else 0))), hurt)


# ---------------------------------------------------------------- bumper from the car park
def moustache(v, M, long=12.4):
    """The chrome bumper of a car that it has rolled flat, bent like a moustache: it hangs along Y, its front along X, and from one end one of the headlamps dangles on its cable."""
    at = (0, .08, .22, .45, .7, .88, 1); rise, full = (-.5, -.15, .35, .2, -.75, -.95, -.35), (.5, .72, .98, .92, .68, .5, .3); t = np.linspace(-1, 1, 15); up = np.interp(np.abs(t), at, rise) + .12 * np.sin(t * 5); out = np.interp(np.abs(t), at, (-.1, .1, .5, .55, .2, -.1, -.1)) + .08 * np.sin(t * 9); high = np.interp(np.abs(t), at, full)
    def chrome(c):          # as chrome is painted: sky above, a dark line where the ground begins, and the ground paler below it
        q = c.b / long * 2; w = (c.c - np.interp(q, t, up)) / np.interp(q, t, high); c.lay(c.all, rgb(150, 156, 164)); c.lay(step(-.05, .25, w), rgb(244, 248, 252) * 1.25); c.lay(band(-.38, .02, w, .08), rgb(44, 48, 56)); c.lay(step(-.8, -.95, w), rgb(70, 74, 80)); c.lay(.7 * step(.6, .7, cloud(c.P, .9, 71, 2)), RUST * .9); c.lay(.85 * np.exp(-((c.b - .1) / .13) ** 2), DARK); c.rough[:] = .45; c.lies -= 1
    v.add(lifted(soft(np.stack([np.stack([x + .55 * np.cos(a) * np.where(np.cos(a) > 0, 1, .35), 0 * a + q * long / 2, z + h * np.sin(a)], -1) for q, x, z, h in zip(t, out, up, high) for a in [np.arange(8) * np.pi / 4]]), True), M, .35), chrome, M, fine=1.4)
    a, b = V(.5, long * .33, -.75), V(1., long * .36, -2.6); v.tube([tuple(a), tuple(a + V(.35, .05, -.45)), tuple(a + V(.15, .2, -1.1)), tuple(b + V(-.1, 0, .6))], .12, DARK * .8, 4, at=M)
    def lamp(c): q = np.hypot(c.b, c.c); front = c.LN[:, 0] > .3; c.lay(c.all, rgb(176, 180, 186)); c.lay(front * step(.86, .8, q), rgb(255, 250, 226) * 1.5); c.lay(front * step(.08, .04, np.abs(c.b * .8 + c.c - .1)) * step(.8, .7, q), rgb(90, 96, 100)); c.rough[:] = .4; c.lies -= 1
    v.round([(-.95, .25), (-.6, .7), (.0, 1.), (.2, 1.), (.32, .75), (.38, 0)], M @ put(tuple(b), turned(('y', -28), ('z', 14))), lamp, 12, w=.03, fine=1.5)
def crushed(v, part, hurt):
    """Across the nose, askew, and it simply drives on."""
    v.on(part)
    with choice(v, 'j:1/2'): moustache(v, put((23.1, 0, 6.35), turned(('x', -7 if not hurt else 10), ('z', -2))))
def overlord(v, hurt): crushed(v, 'CHASSIS', hurt)
def emperor(v, hurt): crushed(v, 'CHASSIS01', hurt)
