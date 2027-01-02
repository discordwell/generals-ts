# America's power plant, the cold fusion reactor: a tall engine house with a silver cover on each side, through whose slits one sees a round rotor turn; before it the reactor itself, a round drum with a green eye, between two cooling towers; behind, the chimney with the army's colour on top, by which people find it.
# Beside it the yard: two lines that run from the high frame over two flat trestles, white above and orange below, down into a box, the transformer and the hut of the watch. The lid on its roof, under which the control rods shine green when they have been bought, is a model of its own in the game: powerplant_usa_rods.py.
from buildings.barracks_usa import SAND, WALL, FOOT, STONE, SILVER, WELL, OLIVE, POST, box
from buildings.kit import *
from buildings.warfactory_parts import broken, burnt, drifts, oil, skyward, strewn, veil, winter

REPLACES = {s: [f'abpwrplant_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HIDDEN = 'WIRES,GENERATOR COVER'.split(',')                               # beside all that is solid. Its lamps by night stay
GREEN, COOL, SLATE, COPPER, ORANGE, PALE = rgb(150, 255, 70), rgb(56, 92, 94), rgb(104, 110, 114), rgb(188, 118, 70), rgb(226, 92, 36), rgb(226, 220, 204)
SHEET, PANEL, RUSTY, LINE = rgb(196, 210, 228), rgb(244, 234, 208), rgb(132, 80, 48), rgb(92, 95, 99)
MID = -7.25                                                               # the middle of the engine house, across its length
SIDE = {1: put((MID, 0, 0), np.array([[0, 1, 0], [1, 0, 0], [0, 0, 1.]])), -1: put((MID, 0, 0), np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.]]))}     # X goes along the house, Y out of its right or left side
STACK = (-16.7, 25.5)                                                     # the middle of the chimney


# ---------------------------------------------------------------- paint
def colour(c):
    """The army's colour, so bright that no painted shade dims it: in a match the original's is a clear yellow, and what is greyer comes out olive"""
    army(c); c.col[:] = 1.9; c.bare = c.all * .95; c.lies -= .9
def weather(c, top, much=.34, seed=3, high=None):
    """Fine upright streaks that rain has drawn on sheets, most of them below the eaves `top`"""
    z = c.z if high is None else high; n = cloud(np.c_[c.t * 1.05, z * .05, c.t * 0], 1., seed, 3); c.lay(much * step(.5, .68, n) * (.4 + .6 * np.exp(-np.maximum(top - z, 0) / 8)), rgb(112, 94, 66)); c.lay(.4 * much * step(.47, .32, n), rgb(255, 250, 236))
def siding(base, top, pitch=2.05, seed=6):
    """A wall of upright sheets"""
    def paint(c): c.lay(c.all, base, .8); n = np.floor(c.t / pitch); c.col = c.col * (.96 + .08 * men.noise(np.c_[n, n * 0, n * 0] * 1., 1.7, seed))[:, None]; joints(c, (pitch, c.t, 0), dark=.15, wide=.15); weather(c, top, seed=seed); c.lies -= .2; c.col = c.col * (1 - .17 * step(.45, .75, np.abs(c.N[:, 1])) * (c.N[:, 2] < .8))[:, None]      # the sides that lie along X are in the shade in most matches
    return paint
wall, block = siding(PANEL * .88, 12.4), siding(PANEL, 25, seed=8)
def roofing(c): concrete(WELL * 1.25, None, seed=4)(c); joints(c, (6, c.y, 0), (6, c.x, .8), dark=.25, wide=.24); veil(c, .6, np.c_[c.x * .5, c.y * .12], 5)
def gleam(c, far, wide, much=.6):
    """The one hard streak of light on a bent sheet, with a soft one round it. far: for each point how far from it"""
    far = np.abs(far); c.lay(.4 * much * np.exp(-(far / wide / 2.2) ** 2), rgb(244, 250, 255)); c.lay(much * step(wide, wide * .6, far), rgb(252, 254, 255))
def sheet(c, streak=True):
    """Silver sheet, cool, darker where it stands upright; where it is bent it has its streak of light"""
    c.lay(c.all, SHEET, .42); blotch(c, 1.05, .93, .12, 3); lean = np.hypot(c.N[:, 0], c.N[:, 1]); c.col = c.col * (.74 + .2 * step(.05, .9, c.N[:, 2]))[:, None]; veil(c, .42, np.c_[c.x * .5, c.y * .12], 4)
    if streak: gleam(c, lean - .5, .085, .85)
def silver(c): sheet(c); streaks(c, 40, .14, rgb(104, 104, 104), 30.)
def steel(c): metal(SLATE)(c); veil(c, .34, np.c_[c.x * .6, c.y * .15], 6)
def machine(c):
    """The green machines below the covers, in panels"""
    metal(OLIVE * (.92, 1, .86))(c); joints(c, (3.1, c.t, .6), dark=.3, wide=.16); weather(c, 16, .5, 9); c.lies -= .2
def cooling(c):
    """Blue-green sheets with rust that runs down them, held by pale straps; slats at their foot"""
    h = c.c; metal(COOL)(c); n = cloud(np.c_[c.a * .8 + c.b * .8, h * .06, c.a * 0], 1., 9, 3); c.lay(.6 * step(.5, .64, n), RUSTY * .8); c.lay(.5 * step(.46, .34, n), rgb(36, 60, 54)); u = (h - 3.) % 3.2; on = (h > 2.9) * (np.abs(c.LN[:, 2]) < .6)
    c.col = c.col * (1 - .4 * on * band(2.7, 3.2, u, .15))[:, None]; c.lay(.8 * on * band(0, .45, u, .06), rgb(118, 150, 158)); c.lay(.5 * step(3., 2.9, h) * (.5 + .5 * ridges(c.a + c.b, 1.3)), DARK); c.lies -= .2
def dashes(c, box_, wide=.8, long=.95):
    """A painted border on the ground, in short dashes red and white: box_: (from x, to x, from y, to y), the middle of it"""
    x0, x1, y0, y1 = box_; u, v = np.maximum(x0 - c.x, c.x - x1), np.maximum(y0 - c.y, c.y - y1); way = np.where(u > v, c.y - y0, c.x - x0); gap = np.where(u > v, (y1 - y0), (x1 - x0)); n = 2 * np.round(gap / long / 2) + 1; on = band(-wide / 2, wide / 2, np.maximum(u, v), .07); q = (way + wide / 2) / (gap + wide) * n
    red = np.floor(np.clip(q, 0, n - .01)) % 2 < .5; c.lay(.93 * on * red, ORANGE); c.lay(.9 * on * ~red, rgb(246, 246, 236)); c.lies -= .45 * on
def frame(c, box_, ochre=True):
    """A double frame on the ground round a machine: two thin dark lines, inside them a band of ochre"""
    x0, x1, y0, y1 = box_; d = np.maximum(np.abs(c.x - (x0 + x1) / 2) - (x1 - x0) / 2, np.abs(c.y - (y0 + y1) / 2) - (y1 - y0) / 2)
    for a in (0., -.52): c.lay(.62 * band(a - .13, a + .13, d, .09), rgb(92, 84, 70))
    if ochre: c.lay(.9 * band(-1.75, -1.05, d, .1), rgb(240, 198, 112)); c.lay(.45 * band(-2.05, -1.85, d, .08), rgb(112, 92, 62)); c.lies -= .5 * band(-2, .2, d, .1)
    return step(.1, -.1, d)
def winding(c):
    """The drum of a rotor, dark behind its wires by day; by night it glows"""
    metal(mix(COPPER, DARK, .8))(c); c.glow = c.glow + V(.98, .88, .20) * (c.a > 5.3)[:, None] * (c.a < 16.9)[:, None]; c.lies -= 1
def wires(c): metal(mix(COPPER, SLATE, .6) * .9)(c); c.lies -= 1; c.edge[:] = 9
def painted(tone, keep=1.):
    """Clear colour that no dust dulls: portals, what is white or orange"""
    def paint(c): c.lay(c.all, tone, .6); c.bare = c.all * keep
    return paint
def hut(c):
    """Pale grey blocks, with a darker foot"""
    bricks(rgb(150, 152, 158), (3.3, 1.65))(c); c.lay(.5 * step(2.4, 2.2, c.z), SLATE * .9); c.lies -= .2
def sign(c):
    """An amber board with a dark edge and dark slanting strokes across its middle: the warning that one knows from afar, and no writing"""
    x, z = c.b, c.c; c.lay(c.all, rgb(246, 176, 44), .7); d = np.maximum(np.abs(x) - 2.15, np.abs(z) - 1.3); c.lay(step(-.2, -.1, d), DARK * 1.2); q = (x + .5 * z + .5) % 1.; c.lay(.85 * band(.33, .67, q, .07) * step(1.66, 1.5, np.abs(x + .5 * z)) * step(.62, .5, np.abs(z)), DARK * 1.2); c.lies -= 1
def notice(c): z = c.c; c.lay(c.all, rgb(238, 234, 222), .7); c.lay(step(1.4, 1.5, z), rgb(196, 54, 36)); c.lay(.35 * step(.35, .25, np.abs((z + .1) % .8 - .4)) * step(.95, .85, np.abs(c.b)) * step(1.2, 1.05, z) * step(-1.7, -1.5, z), SLATE); c.lies -= 1
def steel_door(c, u, v):
    """The pale green door of the hut: a small window, a slot, a handle, its foot worn"""
    c.lay(c.all, rgb(146, 168, 138)); c.rough[:] = .6; d = np.minimum(np.minimum(u, 3.6 - u), 8.2 - v); c.col = c.col * (1 - .5 * step(.34, .2, d) + .1 * band(.34, .5, d, .06))[:, None]
    e = np.maximum(np.abs(u - 1.8), np.abs(v - 5.9)); c.lay(step(.66, .56, e), rgb(104, 120, 98)); c.lay(step(.5, .42, e), DARK * .8); c.lay(step(.62, .52, np.abs(u - 1.8)) * step(.2, .12, np.abs(v - 2.2)), DARK); c.lay(step(.16, .1, np.abs(u - 3.0)) * step(.5, .42, np.abs(v - 3.6)), DARK * 1.4); c.lay(.3 * step(2., 0, v + cloud(c.P, .6, 4, 2)), RUSTY); c.lies -= .6
def wings(c):
    """The board of the plant: a dark shield with a pale rim in every army's colour the same, on it three white feathers to each side, and a small chevron, half blue and half red. Made up; it is nobody's sign"""
    siding(PANEL * .8, 25, seed=8)(c); on = np.abs(c.LN[:, 1]) > .5; x, z = c.a, c.c; u = np.abs(x); d = np.maximum(np.maximum(u - 2.65, z - 3.4), u * .8 - z * .6 - 2.75); c.lay(on * step(.1, -.02, d), rgb(214, 212, 200)); c.lay(on * step(-.14, -.26, d), rgb(38, 50, 70)); m = on * step(-.3, -.42, d)
    for o, long in ((1.55, 2.5), (.62, 2.05), (-.31, 1.6)): c.lay(m * band(o - .32, o + .32, z - .42 * u, .06) * band(.16, long, u, .06), rgb(244, 244, 238))
    low = m * band(-1.75, -1.15, z - .42 * u, .06) * step(1.3, 1.2, u); c.lay(low * (x > 0), rgb(84, 132, 206)); c.lay(low * (x <= 0), rgb(206, 52, 40)); c.lies -= on
def backdrop(c):
    """What stands deep in the hall: dark, with pipes and boxes that one can only guess at"""
    n = np.floor(c.t / 1.05); who, far = chance(n, seed=3), (c.t / 1.05 - n - .5) * 2; c.lay(c.all, rgb(40, 37, 36)); c.lay(.75 * (who > .42) * step(.25 + .6 * who, .1 + .6 * who, np.abs(far)) * (1 - far * far) * (np.abs(c.N[:, 2]) < .5), mix(rgb(96, 84, 74), rgb(170, 156, 140), chance(n, seed=8))); c.lay(.5 * band(4.6, 5.5, c.z + 1.2 * chance(np.floor(c.t / 5.2), seed=5), .1), rgb(120, 104, 92)); c.lies -= 1; c.edge[:] = 9
YARD, REACTOR, SWITCH, HUT = (-21.3, 5.6, -28.9, -16.), (-21.3, 8.4, -13.2, 29.9), (9.8, 21.6, -9, 2.1), (9.7, 21.6, 15.8, 29.9)       # the frames on the slab: from x, to x, from y, to y
def paving(c, much=1.):
    """Worn concrete, darker where the machines stand, with the frames round them"""
    concrete(SAND * V(.75, .73, .79), None, seed=6)(c); blotch(c, 1.06, .9, .2, 8, .8); joints(c, (11.4, c.x, 8.9), (11.2, c.y, -14.6), dark=.06, wide=.14); d = np.maximum(np.abs(c.x + 6.45) - 13.3, np.abs(c.y - 8.5) - 20.2); dark = step(.3, -1.2, d + 2.2 * (cloud(c.P, .22, 5, 3) - .5)); c.col = c.col * (1 - dark[:, None] * V(.24, .27, .29)); c.lay(.3 * dark * step(.52, .7, cloud(c.P, .16, 11, 3)), rgb(86, 74, 62))
    for q in (REACTOR, SWITCH): frame(c, q)
    frame(c, HUT, False); oil(c, [(4, -15.1, 2.2), (15.5, -11.5, 2.4), (18.5, 12, 2.), (9, -2, 2.6)], .3); veil(c, drifts(c, .1, .68) * much); c.lies = np.where(c.N[:, 2] > .7, c.lies, -1)
    c.glow = c.glow + GREEN * (.5, 1, .5) * (.05 * np.exp(-((c.x - MID) / 4) ** 2 - ((c.y + 11.6) / 4) ** 2))[:, None]
def marked(c): paving(c, .7); c.col = c.col * 1.05; frame(c, YARD, False); dashes(c, (-17, 4.4, -28., -17.2))


# ---------------------------------------------------------------- pieces
def arch(r0, r1, z0, z1, n=9, flat=.8):
    """A quarter of a curve: upright at (r1, z0), level at (r0, z1)"""
    t = np.linspace(0, np.pi / 2, n); return np.c_[r0 + (r1 - r0) * np.cos(t) ** flat, z0 + (z1 - z0) * np.sin(t) ** flat]
def hoop(b, x0, x1, arc, thick, paint, places):
    """A bent plate from x0 to x1, its outer side on the arc (y, z), with its two sides"""
    q = np.c_[np.zeros(len(arc)), arc]; d = np.gradient(q, axis=0); n = unit(np.cross(d, V(1, 0, 0))); n = n * np.sign(n[:, 1:].sum()); X = V(1, 0, 0); w = min(.25, (x1 - x0) * .2)
    top = np.stack([q + X * (x0 + w), q + X * (x1 - w)]); sheets = [grid(top, np.stack([n, n]), ((0,), ()))]
    for x, s in ((x0, -1), (x1, 1)): rows = np.stack([q + X * (x - s * w), q + X * x - n * w, q + X * x - n * thick]); m = np.stack([unit(n + X * s * .2), np.broadcast_to(X * s, n.shape), np.broadcast_to(X * s, n.shape)]); sheets.append(grid(rows, m, ((0,), ())))
    b.add(sheets, paint, places, fine=.9)
def leaning(foot, to):
    """All that stands at `foot` leans so that its top lies where `to` does"""
    u = unit(V(*to) - V(*foot)); x = unit(np.cross(V(0, 1, 0), u)); return put(foot, np.stack([x, np.cross(u, x), u], 1)) @ put(-V(*foot))
def tilted(at, *turns): return put(at, turned(*turns)) @ put(-V(*at))

# What it has suffered: what each house has sunk, where it is torn open (x, y, z, radius), where walls are broken down (x, y, radius, height), where it has burnt (x, y, z, radius); where the chimney's top has gone to.
# The block in the middle keeps its walls: behind them, and under the lid, hangs the green core, and green is to be seen only when the lid has risen over the control rods that have been bought.
WOUNDS = {
    'whole': dict(top=(*STACK, 42), bites=[], wall=[], holes=[], block=[], tower={}, hut=[], hutwall=[], soot=[]),
    'damaged': dict(top=(-16.82, 22.65, 42), bites=[], wall=[(5.9, 5.6, 9.9, 2.), (5.9, 16.6, 1.6, 2.1), (-19.9, 9, 10, 2.2)], holes=[(4.9, 13.4, 17.2, 2.3), (-18.5, 16, 17, 2.6)], block=[(-1, 14.6, 22.6, 2.1), (-4.2, -3.3, 15.2, 2.)], tower={1: dict(lean=(('x', 13), ('y', -5), ('z', 8)), dent=3.)}, hut=[(16.6, 25.3, 14.6, 4.1)], hutwall=[(20.3, 29.3, 3.7, 5)],
                    soot=[(3, 13, 17, 8), (5.5, 12, 4, 8), (-3, -3, 20, 7), (-1, 13, 23, 7), (-17, 15, 18, 8), (16.5, 25, 14, 9), (21, 27, 6, 7), (2.5, -7, 15, 8), (-9, -9, 9, 7), (15.5, -3, 7, 8), (-7, 18, 26, 6), (-16, 24, 30, 6), (9, 4, 0, 9), (4, -14, 0, 10), (20, 8, 0, 7), (-20, 0, 0, 7), (18, -12, 0, 8), (16, -24, 0, 8), (-7, -25, 0, 7), (-3, 27, 13, 7)]),
    'ruin': dict(top=(-9.2, 22, 39), bites=[(5.9, 12, 5.5, 3), (5.9, 21.3, 4.5, 4), (-19.9, 8, 5, 5)], wall=[(-19.9, 18.5, 9.9, 1.8)], holes=[(4.8, 12, 17.6, 3.2), (-18.5, 9, 18, 3.6), (4.5, 20.5, 14, 4)], block=[(-1, 15.5, 20.5, 3.2), (-5, -3.3, 13.5, 2.8), (-13.5, 17, 21, 3.2)], tower={1: dict(fallen=True), -1: dict(lean=(('y', -5),), dent=2.6)}, hut=[(14.5, 24.5, 14, 5.6), (19.5, 19.5, 14, 3.2)], hutwall=[(20.3, 30.2, 5., 2.5), (11, 16.8, 4.5, 5)],
                 soot=[(2.5, 11, 17, 11), (5.5, 10, 3, 9), (-3, -2, 20, 9), (-1, 14, 21, 9), (-17, 10, 18, 11), (15, 24, 13, 11), (20.5, 27, 4, 8), (-15, -7, 14, 9), (4, -14, 1, 11), (15.5, -3, 6, 9), (-7, 16, 25, 8), (-14, 24, 26, 8), (9, 3, 0, 9), (20, 8, 0, 9), (-20, 0, 0, 8), (17, -14, 0, 9), (-3, 27, 13, 9), (-13, -21, 0, 9), (-7, -9, 9, 7), (12, -24, 3, 8), (0, -24, 0, 7), (8, 30, 0, 6)])}
def inside(c): c.lay(c.all, rgb(44, 40, 36)); c.lay(.5 * step(.45, .7, cloud(c.P, .5, 4, 2)), rgb(86, 74, 60)); c.lies -= 1
LIT = (.72, .84, .30)                                                     # what shines at night in this plant is greenish, as in its reactor
def lit(side, at, wide, low, high, panes, on=True, **k): return opening(side, at, wide, low, high, fill=pane(wide, high - low, panes, on, LIT), **{'frame': .4, 'deep': .7, **k})
def shutters(side, at, wide, low, high, day, night, frame=.35):
    """A tall pane behind slats: grey by day, all of it lit by night. Hardly set back, or from aslant one would see its thickness and no light"""
    def fill(c, u, v): slat = ridges(v, 1.15); c.lay(c.all, day); c.col = c.col * (.62 + .38 * slat)[:, None]; c.rough[:] = .55; c.lies -= 1; c.glow = c.glow + np.array(night) * (.6 + .4 * slat)[:, None]
    return opening(side, at, wide, low, high, fill=fill, frame=frame, deep=.22)


def rotor(b, x, out):
    """A third of it, which one sees from outside, at three places: so it is as bright all round when it turns. Wires run along a drum that glows by night. out: where that third looks, in degrees"""
    sh = lathe([(4.5, 0), (4.5, 1), (4.7, 1), (4.7, 3.85), (17, 3.85), (17, 1), (17.6, 1), (17.6, 0)], 18, .25)[0]; mid = sh.at[sh.tri].mean(1); a = np.degrees(np.arctan2(mid[:, 2], mid[:, 1])); third = object.__new__(Sheet); third.__dict__ = {**sh.__dict__, 'tri': sh.tri[np.abs((a - out + 180) % 360 - 180) < 60]}; at = put((x, 0, 16.7), about('z', 90)); b.add([third], winding, [at @ put((0, 0, 0), about('x', q)) for q in (0, 120, 240)])
    wire = Sheet(np.array([(u, y, z) for u in (4.9, 16.8) for y, z in ((-.21, 3.8), (-.12, 4.25), (.12, 4.25), (.21, 3.8))], float), np.array([(0, y, 1) for _ in range(2) for y in (-.9, -.3, .3, .9)], float), np.array([(u, y) for u in (4.9, 16.8) for y in (-.64, -.15, .15, .64)], float), np.array([(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6)])); b.add([wire], wires, [at @ put((0, 0, 0), about('x', out - 90 + q)) for q in np.arange(24) * 15.], fine=.5)


SLITS = np.linspace(4.75, 17.15, 7)                                       # where the slits of a cover are, along the house, each .96 wide
def cover(b, places):
    """The silver cover of a rotor: a closed curve of sheet that stands up in broad ribs, with a narrow slit between each two, in which it is dark"""
    arc = arch(6.1, 12.4, 15.9, 21.5, 11); low = arc - unit(arc - (6, 15.6)) * .3; ends = [3.2, *SLITS, 18.7]
    for i, (a, e) in enumerate(zip(ends, ends[1:])): hoop(b, a + .48 * (i > 0), e - .48 * (i < 7), arc, .2, silver, places)
    for k in (low[:3], low[-3:]): hoop(b, 3.5, 18.4, k, .3, silver, places)
    for x, s in ((3.3, -1), (18.6, 1)): b.add([face(np.array([(x, *q) for q in [*arc, (5.9, 21.5), (5.9, 15.6), (12.4, 15.6)]][::-1 if s > 0 else 1], float), V(s, 0, 0))], lambda c: (sheet(c, False), joints(c, (3, c.b, 0), dark=.3)), places, fine=.7)
    b.add([face(np.array([(x, *q) for q in [*low[::2], (5.9, 21.2), (5.9, 15.6), (12.1, 15.6)]][::1 if s > 0 else -1], float), V(-s, 0, 0)) for x, s in ((3.5, -1), (18.4, 1))], inside, places, fine=.3)
    b.box((3.2, 18.7), (11.7, 12.6), (15.4, 16.5), silver, at=places); b.box((3.2, 18.7), (5.9, 7.2), (21.2, 21.8), silver, w=.2, at=places)


def machines(b):
    """What stands in the hall behind its openings: pale upright pipes of unlike thickness, no two gaps alike, a thick one that lies across, green boxes; behind them it is dark. Where it has been hit they lean and are torn off"""
    g = np.random.default_rng(12); b.box((-16.9, 2.9), (3.7, 20.1), (.4, 12.2), backdrop, w=.1)
    def pale(c): metal(rgb(206, 200, 196))(c); c.lay(.6 * step(.48, .62, cloud(c.P * V(1, 1, .2), .8, 7, 3)), RUSTY); c.col = c.col * (1.75 - .9 * step(4.5, 10, c.z))[:, None]; c.lies -= .8; c.edge[:] = 9
    def dull(c): pale(c); c.col = c.col * .6
    groups = {}; spots = [(4.7, .36), (5.5, .2), (6.5, .44), (7.3, .2), (7.8, .2), (9.3, .34), (10.9, .2), (11.4, .28), (13.2, .5), (14.3, .2), (14.8, .2), (16.5, .38), (17.4, .2), (18.7, .3)]
    for s, x in ((1, 5.9), (-1, -19.9)):
        for i, (y, r) in enumerate(spots):
            deep = 1.2 + r + .8 * (i % 3 == 1) + .2 * g.uniform(); high = 12.3; M = put((x - s * deep, y + .25 * g.uniform(-1, 1), .6))
            if b.hurt and 3 < i < (8 if not b.ruin else 11): high = g.uniform(4, 8.5); M = M @ put((0, 0, 0), turned(('x', g.uniform(-16, 16)), ('y', s * g.uniform(0, 9))))
            groups.setdefault((round(r, 1), high == 12.3, i % 3 == 1), []).append((M, high))
        b.round([(0, .0), (0, .75), (5.6, .75), (5.6, 0)], along((x - s * 1.25, 4.3, 3.5), (x - s * 1.25, 9.9, 3.5)), pale, 9, w=.12, fine=.5); b.box((x - s * 1.9 - .8, x - s * 1.9 + .8), (12.9, 17.2), (.5, 4.2 - b.ruin), lambda c: (machine(c), np.multiply(c.col, 1.3, out=c.col)), w=.15, fine=.5); b.round([(0, .42), (9, .42)], along((x - s * 1.5, 10.5, 7.6), (x - s * 1.5, 19.5, 7.6 - 2.5 * b.hurt)), dull, 7, fine=.4)
    for (r, whole, back), places in groups.items():
        if whole: b.round([(0, r), (11.7, r)], [M @ put((0, 0, 0), UP) for M, _ in places], dull if back else pale, 7, fine=.5)
        else: [b.round([(0, r), (high, r), (high, 0)], M @ put((0, 0, 0), UP), pale, 7, w=.05, fine=.4) for M, high in places]


def house(b, w):
    """The engine house: a low hall, wide open to its front and back, so that one sees pipes and machines stand close together in the dark; above it the strip of the army's colour, the covers with their rotors, and the block that stands out of it"""
    first = len(b.pieces); b.walls(box(-19.9, 5.9, 2.5, 21.3), (-.5, 12.3), 1.1, [opening(1, 9.4, 15.6, 1.9, 9.7, deep=None), opening(3, *((9.4, 15.6) if not b.ruin else (4.6, 5.6)), 1.9, 9.7, deep=None)], w['bites'], paint=wall, inside=inside, trim=PALE * .9); b.hurt and broken(b, first, holes=w['wall'], fine=7., rough=1.1); skyward(b, first, .3); machines(b); first = len(b.pieces)
    b.stack(box(-20.1, 6.1, 2.3, 21.5), [(12.5, 0), (13.4, 0), (13.4, .5)], colour); skyward(b, first, .9); b.stack(box(-19.6, 5.6, 2.8, 21), [(13, 0), (13.5, 0)], machine, w=.1)
    b.stack(box(-19, 4.9, 3.3, 20.6), [(13.3, 0), (16, 0), (16, 1.1)], machine); cover(b, [SIDE[1]]); cover(b, [SIDE[-1]])
    for s, part in ((1, 'CYLINDER01'), (-1, 'CYLINDER02')): b.on(part); rotor(b, {1: -.5, -1: -13.2}[s], 90 + 45 * s); b.on('body')
    if b.hurt: broken(b, first, holes=w['holes'], fine=18., rough=3.6)
    # The block. Where it has been hit one sees a burnt wall behind, never the core
    first = len(b.pieces); b.stack(box(-13.5, -1, -3.3, 19), [(8, 0), (25.16, 0)], block); b.floor(box(-13.3, -1.2, -3.1, 18.8), 25.18, roofing); skyward(b, first, .3)
    if b.hurt: sunk = (lambda p: 3.7 * np.clip((19 - p[:, 1]) / 22, 0, 1) * step(8, 20, p[:, 2])) if b.ruin else None; broken(b, first, sunk, w['block'], fine=4. if b.ruin else 9., rough=1.4); first = len(b.pieces); b.box((-12.9, -1.6), (-2.7, 18.4), (8, 24.7), inside, fine=.4); broken(b, first, sunk); b.bent([(-1.2, 14, 21 - b.ruin)], 3, 2.4)
    # Steam pipes from the covers down to the reactor
    for x in [-16.2, -14.2, -.3, 1.7][:3 if b.hurt else 4]: b.pipe([(x, 3.4, 17.2), (x, .6, 17.2), (x, .6, 9.8)], .95, silver, 9)
    first = len(b.pieces); b.walls(box(-17.9, 2.6, -2.4, 3.4), (-.5, 9.7), 1, [shutters(s, 2.9, 4.9, 1.4, 9, rgb(128, 146, 118), np.array((.42, .92, .06)) * (not b.ruin)) for s in (1, 3)], paint=wall, trim=PALE * .9); skyward(b, first, .4); b.share(solid([[(x, y, z) for y, z in ((-1.9, 0), (2.9, 0), (2.9, .4), (-1.9, .4))] for x in (2.4, 2.75)], .08), rgb(58, 74, 54), [put((0, 0, h)) for h in np.arange(2.3, 8.8, 1.3)], fine=.6); b.floor(box(-17.3, 2, -1.8, 3.4), 9.4, roofing)
    b.on('body', lean=tilted((MID, -3.4, 18 - 2.6 * b.ruin), ('x', 4 * b.hurt + 9 * b.ruin), ('y', 4 * b.hurt + 7 * b.ruin))); b.vent((MID, -4.4, 18.2 - 2.6 * b.ruin), (7.4, 2.4, 5.6), 0, steel); b.on('body')


def wreck(b):
    """The cooling tower that has fallen: it lies before its stump, crushed in the middle, sooty, its ribs standing out of the dented sheet, with one tear"""
    long, n = 11.4, 10; g = np.random.default_rng(6); rings = []; crush = lambda t: 1 - .45 * np.exp(-((t - .56) / .17) ** 2) - .3 * (t > .95)
    for t in np.linspace(0, 1, n):
        k = crush(t); o = np.array([(-3.2, 0), (3.2, 0), (3.5, 1.2), (3.1, 4.1), (1.2, 4.9), (-1.3, 4.7), (-3.2, 3.8), (-3.5, 1.3)]) * (1.08 - .12 * k, k) + g.uniform(-.3, .3, (8, 2)) * (1, k); rings.append(np.c_[np.full(8, t * long) + g.uniform(-.25, .25, 8), o + (.5 * np.sin(t * 5), 0)])
    M = put((2.1, -5.9, .9), about('z', -79)); first = len(b.pieces); b.on('body', lean=M)
    def hide(c): metal(COOL * .8)(c); c.col = c.col * (.72 + .4 * ridges(c.b, 1.25))[:, None]; c.lay(.7 * step(.46, .6, cloud(c.P, .35, 3, 3)), RUSTY * .6); c.lay(.85 * step(.47, .6, cloud(c.P, .2, 8, 3)), SOOT); c.lies -= .7; c.lay(.8 * step(long - 1.2, long - 1, c.a), SHEET * .42)
    b.add(solid(rings, .1), hide); broken(b, first, holes=[(3.4, -12.6, 3.6, 1.5)], fine=6., rough=1.2)
    for i in (1, 3, 4, 6, 8): ring = rings[i][[1, 2, 3, 4, 5, 6, 7, 0]]; b.tube(ring + .12 * unit(ring - ring.mean(0)), .2, rgb(92, 108, 112), 4)
    b.box((.9, long - 1.4), (-2.5, 2.5), (.3, 2.2), inside, fine=.4); b.bent([(.1, 1.5, 4.2), (.1, -2, 3.9)], 2, 2.); b.on('body')


def reactor(b, w):
    """The round drum with its eye, and the two cooling towers beside it"""
    at = put((MID, 0, 6.3), about('z', -90)); g = lambda c: np.hypot(c.b, c.c); dim = .35 if b.ruin else 1.
    def front(c):
        q = g(c); metal(SLATE * .95)(c); ring = (c.a > 9.05) * (q > 3.4); c.lay(ring, rgb(108, 116, 120)); c.lay((c.a > 9.05) * (q < 3.6), DARK * 1.4); joints(c, (1.9, np.where(c.a < 8, c.a, .95), 0), dark=.25); a = np.arctan2(c.c, c.b) / (2 * np.pi)
        c.lay(ring * step(.3, .2, np.abs(q - 4.05)) * step(.2, .14, np.abs((a * 16) % 1 - .5)), rgb(196, 204, 208))
    b.round([(3, 5), (8.2, 5), (8.2, 5.35), (9, 5.35), (9, 5), (9.6, 4.7), (10.2, 4.7), (10.2, 3.4), (9.4, 3.1), (9.4, 0)], at, front, 26, w=.25)
    def eye(c):
        """Deep green, bright in its middle alone, behind six dark bars: the light comes from within"""
        q = g(c); a = np.arctan2(c.c, c.b) / (2 * np.pi); hot, mid = np.exp(-(q / .8) ** 2), np.exp(-(q / 1.75) ** 2); bar_ = step(.2, .13, np.abs((a * 6) % 1 - .5) * q) * step(.75, 1., q); c.lay(c.all, mix(mix(np.broadcast_to(rgb(8, 30, 20), c.P.shape), rgb(44, 168, 78), mid), rgb(206, 255, 160), hot * .95) * dim); c.lay(.85 * bar_, rgb(6, 14, 11)); c.lay(.6 * band(1.72, 1.95, q, .05), rgb(6, 14, 11))
        c.glow = c.glow + GREEN * (.42, .62, .42) * (np.exp(-(q / 1.05) ** 2) * (1 - .6 * bar_))[:, None] * dim; c.lies -= 1; c.edge[:] = 9
        if b.hurt: crack = step(.16, .06, np.abs(cloud(c.P, .5, 9, 2) - .5)) * (1 if b.ruin else .6); c.lay(crack, DARK); c.glow = c.glow * (1 - crack)[:, None]
    # It looks up, as far as light is concerned: so it is as bright as a roof on the side that lies in the shade, and seems to shine by day as well
    since = len(b.pieces); disc = lathe([(9.55, 3.15), (9.55, 1.6), (9.55, 0)], 26, 0); disc[0].normal = np.broadcast_to(unit(V(.2, 0, 1)), disc[0].normal.shape).copy(); b.add(disc, eye, at, fine=1.3); always(b, since, .75)
    b.box((MID - 4.4, MID + 4.4), (-9.4, -3), (-.5, 2.6), wall)
    for x in (MID - 2.2, MID + 2.2)[:1 if b.ruin else 2]: b.pipe([(x, -7.4, 10.8), (x, -7.4, 15), (x, -3, 15)], 1.05, silver, 10)
    q = arch(6, 13.2, 16.1, 18.6)
    for s in (1, -1):
        hit = w['tower'].get(s, {}); M = put((MID, 0, 0), np.diag([s, 1, 1.])); first = len(b.pieces)
        if 'fallen' in hit: b.walls(box(-1, 5.6, -7.6, -3.6), (-.5, 4.2), .6, bites=[(2, -7.6, 4.6, 1.1), (5.6, -3.6, 2.6, 2)], paint=cooling, inside=inside); b.floor(box(-.6, 5.2, -7.2, -4), 1.3, inside); wreck(b); continue
        if 'lean' in hit: b.on('body', lean=tilted((MID + s * 9.5, -6.2, 0), *hit['lean']))
        b.box((6.1, 12.9), (-8.8, -3.6), (-.5, 16.2), cooling, at=[M], w=.2); skyward(b, first, .3); cap = lambda c: (sheet(c), joints(c, (2.6, c.y, -6.2), dark=.42, wide=.14))
        b.add([panel(M @ put((0, y, 0), about('x', 90)), np.r_[q, [(6, 16.1)]], back=k) for y, k in ((-9.05, False), (-3.35, True))], lambda c: sheet(c, False), fine=.7); b.add(sheet_up(np.stack([np.c_[q[:, 0], q[:, 0] * 0 + y, q[:, 1]] for y in (-9.05, -3.35)])), cap, M)
        if 'dent' in hit: x = MID + s * 9.8; broken(b, first, lambda p: hit['dent'] * np.exp(-((p[:, 0] - x - 1.6) ** 2 + (p[:, 1] + 8.4) ** 2) / 9) * step(12.5, 17, p[:, 2]), fine=3.2)
        b.on('body')
    b.ruin or b.box((MID - 6.2, MID + 6.2), (-6, -4), (12.4, 17.4), steel)
RIM = {'damaged': [(-75, 41.9), (-50, 41.6), (-40, 42.2), (-33, 41.2), (-26, 40.1), (-4, 40.4), (4, 39.7), (11, 40.8), (16, 42.2), (30, 41.5), (44, 41.9), (52, 41.1), (70, 42), (104, 41.5), (110, 40.7), (121, 41.8), (160, 42), (196, 41), (203, 41.9), (250, 42)],
       'ruin': [(-82, 41.9), (-66, 41.3), (-56, 42), (-50, 40.9), (-38, 40.), (-20, 40.5), (-12, 39.8), (-4, 41.), (2, 42), (14, 41.2), (24, 41.8), (31, 40.7), (44, 41.), (52, 41.9), (75, 41.7), (98, 40.3), (108, 39.9), (122, 41.6), (150, 41.9), (178, 40.6), (190, 40), (206, 41.4), (240, 41.9)]}     # how high the rim of the chimney still stands: (degrees from where one plays, height)
LAMP_AT = 2.68                                                            # so far from its middle the cap is cut flat on two sides: there hang the red lamps that blink by night
def crown(b, foot):
    """The cap of the chimney in the army's colour, round, with a flat place for the lamp on each of two sides. Where it has been hit its rim is torn and points stand up, the piece that is missing hangs out of it, and soot lies over its edge"""
    hurt, outer = b.hurt, lambda z: 3.34 - .07 * (z - 36.9)
    if hurt: at, high = np.array(RIM[b.state], float).T; top = lambda a: np.interp((a + 90) % 360 - 90, np.r_[at, at[0] + 360], np.r_[high, high[0]])
    # Its columns: (degrees from where one plays, on which side of a flat place it ends that, how far it is on the way to the next one, does it look as the flat place does)
    cols = [(a, 0, None, False) for a in np.linspace(-90, 270, 53)] if hurt else [q for f in (0, 180) for q in [(f, -1, None, False), (f, -1, None, True), (f, 1, None, True), (f, 1, None, False)] + [(f, 1, k / 8, False) for k in range(1, 8)]] + [(360, -1, None, False)]
    net, nor = [], []
    for f, side, way, flat in cols:
        T, mouth, deep, low = (float(top(f)), .72, 37.5, 36.4) if hurt else (42., 1.34, 38.5, 36.9); r = outer(T)
        rows = [(low, 2.7, -1, 0), (low, 3.2, -1, 0), (low + .14, 3.33, 0, 1), (T - .16, r, 0, 1), (T, r - .16, 1, 0), (T, r - mouth, 1, 0), (T - .14, r - mouth - .14, 0, -1), (deep, r - mouth - .2, 0, -1), (deep, 0, 1, 0)]; P, N = [], []
        for z, r, nz, nr in rows:
            half = math.degrees(math.acos(LAMP_AT / r)) if r > LAMP_AT + .05 else 20.; a = f + side * half if way is None else f + half + way * (180 - 2 * half); a, n = np.radians([a - 45, (f if flat and nr > 0 else a) - 45]); P.append((r * math.cos(a), r * math.sin(a), z)); N.append((nr * math.cos(n), nr * math.sin(n), nz))
        net.append(P); nor.append(N)
    net, nor = np.array(net).transpose(1, 0, 2), np.array(nor, float).transpose(1, 0, 2)
    def skin(c):
        colour(c); q = np.hypot(c.a, c.b); a = np.degrees(np.arctan2(c.b, c.a)) + 45; within = q < (outer(c.c) - .5 if hurt else 1.72); c.lay(within, DARK * (.5 if not hurt else 1.1)); c.lies -= within
        if hurt: h = top(a) - c.c; n = cloud(c.P * V(1, 1, .5), .75, 5, 3); k = np.maximum(step(.5, 0, h + 1.9 * (n - .5)), .2 * step(.56, .7, cloud(c.P * V(1, 1, .2), .5, 9, 2))); c.col = c.col * (1 - .94 * k * ~within)[:, None]; c.edge[:] = 9
    first = len(b.pieces); b.add([grid(net, nor, ((1, 3, 5), ()))], skin, put(foot)); skyward(b, first, 1.)
    if hurt:                                                              # the piece that is missing, bent outwards
        rows = []
        for t in np.linspace(0, 1, 5): q = np.radians(np.linspace(-27 + 3 * t, -4 - 7 * t, 4) - 45); r = outer(39.8) + .03 + 1.7 * t - .5 * t * t; rows.append(np.c_[r * np.cos(q), r * np.sin(q), 39.75 + 1.2 * t - 2.7 * t * t + .25 * np.cos(np.arange(4) * 2.) * t])
        rows = np.array(rows); n = men.normals(rows, False); n = n * np.where(n[..., 2:] < 0, -1, 1)
        def flap(c): colour(c); c.col = c.col * (1 - .8 * step(.5, .62, cloud(c.P, .7, 3, 2)))[:, None]; c.edge[:] = 9
        first = len(b.pieces); b.add([grid(rows, n), grid(rows - n * .12, -n)], flap, put(foot)); skyward(b, first, .6)
def behind(b, w):
    """The chimney with the army's colour on top, the round duct into it, the board with its wings, and a low house under a silver roof"""
    x, y = STACK
    def skin(c): metal(rgb(226, 226, 220))(c); a = np.arctan2(c.c, c.b) * 3.2; joints(c, (2.5, a, 0), dark=.2, wide=.16); weather(c, 37, .4, 5); c.lay(.35 * step(30, 37, c.a + 3 * cloud(c.P, .4, 3, 2)), rgb(112, 106, 98)); b.hurt and c.lay(.88 * step(.40, .62, cloud(c.P * V(1, 1, .07), .62, 12, 3) + .26 * step(20 - 6 * b.ruin, 37, c.a) - .1), SOOT)
    b.on('body', lean=leaning((x, y, 0), w['top'])); first = len(b.pieces); b.round([(-1.5, 4.1), (3, 3.95), (3, 3.5), (36.95, 2.64)], put((x, y, 0), UP), skin, 18); skyward(b, first, .4)
    b.ladder((x + 3.5, y - .9, 1), (x + 2.8, y - .75, 21 if b.ruin else 36.5), 1.5, POST)
    if b.hurt: broken(b, first, holes=[(x + 2.6, y - 2, 27, 2.6)] + [(x + 1, y - 3, 14, 3)] * b.ruin, fine=12., rough=None); b.round([(1, 2.9), (35.5, 2.2), (35.5, 0)], put((x, y, 0), UP), DARK * .7, 12, fine=.2)
    crown(b, (x, y, 0)); b.on('body'); first = len(b.pieces); pane_ = lambda side, at: lit(side, at, 5.4, 3, 7.4, (4, 2), deep=.25)
    b.walls(box(-14.4, 4.3, 21.2, 30.6), (-.5, 9), 1, [pane_(2, 7), lit(1, 5, 4.4, 3, 7, (3, 2), False)], paint=wall, trim=PALE * .85); b.bar((-14.7, 0, 0), (4.5, 0, 0), [(31.3, 8.6), (31.3, 9.2), (28, 12), (21.2, 14.2), (21.2, 8.8)], lambda c: (sheet(c, False), gleam(c, c.y - 26.2, .5, .9), joints(c, (3.8, c.x, .4), dark=.4)))
    if b.hurt: broken(b, first, holes=[(-1, 28, 12, 3 if not b.ruin else 4.6)]); b.box((-13.6, 3.5), (21.8, 30), (0, 9.4), inside, fine=.3)
    b.round([(18.5, 3), (25.5, 3)], put((-6.2, 0, 20.9), about('z', 90)), lambda c: (sheet(c), joints(c, (1.75, c.a, 0), dark=.4)), 16)
    b.on('body', lean=tilted((-6, 26.5, 10), ('x', -3 * b.hurt - 5 * b.ruin), ('y', 7 * b.ruin))); b.box((-9.4, -3), (28, 28.5), (14.6, 23.4), wings, w=.15, fine=1.4); b.bar((-9.7, 0, 0), (-2.7, 0, 0), [(28.2, 10), (28.2, 23.6), (27.2, 24.8), (24.8, 24.8), (24.8, 10)], block); b.on('body')
    b.ruin or b.box((-11.9, -9.7), (23.8, 26), (10, 17.6), steel); b.box((-2.7, -.3), (23.8, 26), (10, 17.6), steel)
WHITE, AMBER, LINES = painted(rgb(255, 255, 255) * 1.9), painted(rgb(240, 122, 78) * 1.22), (-20.9, -25.6)     # the portals, and where the two lines run, across the yard
def lattice(b, a, e, wide, top, bays, paint):
    """A flat leg of crossed thin bars between two rails, as thin as a leg of the original's is"""
    a, e = V(*a), V(*e); q = lambda t, s: a + (e - a) * t + V(0, s * (wide + (top - wide) * t) / 2, 0); b.rods([(q(0, s), q(1, s)) for s in (1, -1)], .17, paint, 4); b.rods([(q(i / bays, s), q((i + 1) / bays, -s)) for i in range(bays) for s in (1, -1)], .125, paint, 3)
def portal(b, x, lean):
    """Two slender flat legs, wide apart at their feet, orange below and white above, and the beam over them on which the lines rest"""
    b.on('body'); feet = (-19.4, -27.1); [b.box((x - .8, x + .8), (y - .7, y + .7), (-.5, 2.6), rgb(112, 114, 116), w=.15) for y in feet]; b.on('body', lean=lean)
    for y, top in zip(feet, LINES): at = lambda z: (x, y + (top - y) * (z - 2) / 15, z); lattice(b, at(2.4), at(9), 1.05, 1., 5, AMBER); lattice(b, at(9), at(16.9), 1., .92, 6, WHITE)
    for z in (16.1, 17.05): b.box((x - .2, x + .2), (LINES[1] - .6, LINES[0] + .6), (z, z + .36), WHITE, w=.08)
    b.rods([((x, LINES[1] + (LINES[0] - LINES[1]) * (i + (i % 2)) / 4 - 0, 16.2), (x, LINES[1] + (LINES[0] - LINES[1]) * (i + 1 - (i % 2)) / 4, 17.2)) for i in range(4)], .12, WHITE, 3)
    for y in LINES: b.round([(0, .5), (.4, .5), (.9, .3), (.9, 0)], put((x, y, 17.35), UP), IRON * .7, 8, w=0, fine=.6)
def yard(b, w):
    """The high frame, two portals and the two lines over them, the transformer, the hut"""
    frame = tilted((-19.4, -23, 0), ('y', -3 * b.hurt - 3 * b.ruin), ('x', 2 * b.hurt)); legs = {-11.4: tilted((-11.4, -23, 0), ('y', -6 * b.ruin), ('x', -3 * b.hurt)), -.3: tilted((-.3, -23, 0), ('y', -4 * b.hurt), ('x', 4 * b.hurt + 5 * b.ruin), ('z', 9 * b.hurt))}; on = lambda M, p: move(M, V(*p)[None])[0]
    b.on('body', lean=frame); b.rods([((-19.4, y, -1), (-19.4, y, 23.9)) for y in (-19.4, -27.1)], .55, steel, 8); first = len(b.pieces); a = lambda y, z: (-19.4, y, z)
    b.box((-20.05, -18.75), (-29.6, -16.8), (19.3, 20.9), colour); b.box((-20.05, -18.75), (-28, -18.5), (22.9, 24.5), colour)
    for p, q in ((a(-27.2, 20.4), a(-23.6, 23.5)), (a(-19.3, 20.4), a(-22.9, 23.5)), (a(-27.3, 20.4), a(-27.3, 23.5)), (a(-19.2, 20.4), a(-19.2, 23.5))): b.bar(p, q, [(-.5, -.45), (.5, -.45), (.5, .45), (-.5, .45)], colour, w=.12)
    skyward(b, first, .8); b.rods([((-19.4, y, 19.6), (-19.4, y + s * 3.4, 14)) for y, s in ((-19.4, -1), (-27.1, 1))], .25, steel); hang = (-19.3, -27.2)
    for y, z in ((-17.3, 20.9), (-29.1, 20.9), (hang[0], 24.5), (hang[1], 24.5)): b.round([(0, .6), (.45, .6), (1, .3), (1, 0)], put((-19.4, y, z), UP), IRON * .7, 8, w=0, fine=.6)
    for x, M in legs.items(): portal(b, x, M)
    b.on('body')
    for i, (y, h) in enumerate(zip(LINES, hang)):
        e = (-19.7, -26.8)[i]; q = [on(frame, (-19.4, h, 25.2)), on(legs[-11.4], (-11.4, y, 18.3)), on(legs[-.3], (-.3, y, 18.3)), V(6.1, e, 7.2), V(9.9, e, 2.1)]; torn = b.ruin and i == 1
        if torn: q[3:] = [on(legs[-.3], (.9, y - .6, 17.2)), V(2.6, y - 2.4, 8), V(3.4, y - 3, 2), V(6.6, y - 2.2, 1.5)]
        b.tube(q[:4] if not torn else q, .27, LINE, 6, fine=.5); m = q[3] * .55 + q[4] * .45 if not torn else V(7.9, e, 4.4)
        b.tube([q[3] if not torn else m - V(1.2, 0, -1.8), m, m * .4 + V(9.9, e, 2.1) * .6], .4, painted(rgb(232, 224, 212)), 7, fine=.6); k = len(b.pieces); b.round([(-1.5, .6), (-1.4, 1.02), (-.5, 1.02), (.1, .7), (.1, 0)], along(m, (9.9, e, 2.1)) @ put((np.linalg.norm(V(9.9, e, 2.1) - m), 0, 0)), colour, 9, w=.1, fine=.7); skyward(b, k, .7)
    b.box((9.8, 13.4), (-28.1, -18.8), (-.5, 3.9), steel)
    b.pipe([(13.2, -23.5, 2.3), (16.2, -23.5, 2.3), (16.2, -8.2, 2.3)], .75, silver, 8); b.pipe([(16.2, .4, 2.3), (16.2, 6, 2.3)], .75, silver, 8)
    # The transformer: a tank with cooling ribs
    b.on('body', lean=tilted((18, -3, 0), ('y', 5 * b.ruin), ('z', -7 * b.ruin))); first = len(b.pieces); b.box((13.2, 18.2), (-6.6, .4), (-1, 6.9), steel); b.box((12.6, 18.8), (-6.9, .7), (6.6, 7.3), steel); b.share(solid([[(x, y, z) for x, z in ((0, 1.2), (1.2, 1.2), (1.2, 6), (0, 6))] for y in (-.24, .24)], .1), steel, [put((18.1, y, 0)) for y in np.linspace(-6, -.2, 7)] + [put((13.3, y, 0), about('z', 180)) for y in np.linspace(-6, -.2, 7)])
    if b.hurt: broken(b, first, holes=[(17.4, -5, 7.2, 2.7 if not b.ruin else 3.6)]); b.box((13.5, 17.9), (-6.3, .1), (0, 5.2), inside, fine=.3)
    b.box((13.6, 17.8), (-8.4, -6.5), (-.5, 5.2), steel); b.on('body')
    b.box((13.8, 17.3), (5.8, 17), (-.5, 3.8), steel); b.box((5.8, 8.3), (10, 14), (-.5, 7.2), steel) if not b.ruin else None; b.pipe([(8, 12, 4.4), (11.5, 12, 4.4), (11.5, 12, 2.4), (14, 12, 2.4)], .7, steel, 8)
    # The hut. Its whole wall towards the yard is a row of five panes
    panes = rgb(138, 140, 144), np.array((.50, .58, .12)) * (not b.ruin); first = len(b.pieces); b.walls(box(10.6, 20.3, 16.8, 29.4), (-.5, 13.2), 1, [opening(1, 6.6, 3.6, 1, 9.2, fill=steel_door, frame=.34, deep=.3)] + [shutters(s, 4.85 + 1.74 * i, 1.4, 3.2, 10.9, *panes, .17) for s in (0, 2) for i in range(-2, 3)], w['hutwall'], paint=hut, inside=inside, trim=lambda c: c.lay(c.all, PALE * .85 if np.ptp(c.a) > 2.5 else SLATE * .8)); skyward(b, first, .3); first = len(b.pieces); b.box((20.2, 21.6), (22.9, 23.7), (13.2, 13.9), steel, w=.12)
    t = np.linspace(0, np.pi, 9); b.bar((10.3, 0, 0), (20.5, 0, 0), [(23.1 - 6.5 * math.cos(q), 12.9 + 2 * math.sin(q)) for q in t], lambda c: (sheet(c, False), c.lay(.3 * step(20.5, 16.8, c.y) + .3 * step(25.5, 29, c.y), rgb(120, 126, 134)), gleam(c, c.y - 20.4, .5, .9), joints(c, (2.55, c.x, .2), dark=.45)))
    if b.hurt: broken(b, first, (lambda p: 2.6 * np.exp(-((p[:, 0] - 14) ** 2 + (p[:, 1] - 25) ** 2) / 20) * step(10, 12, p[:, 2])) if b.ruin else None, w['hut'], fine=9., rough=None); b.box((11.4, 19.5), (17.6, 28.6), (.5, 9 if not b.ruin else 3), inside, fine=.3); b.share(solid([[(x, y, z) for y, z in ((-.35, 0), (.35, 0), (.35, .8), (-.35, .8))] for x in (11, 20)], .12), POST * .6, [put((0, y, 12.1), turned(('y', r * b.ruin))) for y, r in ((21, 0), (23.5, 4), (26, -6))])

def bedded(b, plan, wide):
    """The slab, its edge as high as it shows on level ground; below that earth lies against it, a slope inside the plan: where the ground falls away one sees sand or snow and no tray"""
    def earth(c): c.lay(c.all, rgb(146, 112, 80)); blotch(c, 1.1, .88, .2, 4); c.lies += .2; c.edge[:] = 9
    q = flatly(plan); top = inset(np.c_[q, 0 * q[:, :1]], V(0, 0, 1), wide, False)[:, :2]; b.slab(top, 1, 1.5, paving, fine=.85)
    for i, j in zip(range(len(q)), np.roll(np.arange(len(q)), -1)): out = unit(V(q[j, 1] - q[i, 1], q[i, 0] - q[j, 0], 0)); b.add([grid(np.array([[(*top[i], .15), (*top[j], .15)], [(*q[i], -3), (*q[j], -3)]]), np.broadcast_to(unit(out * .5 + (0, 0, 1)), (2, 2, 3)))], earth, fine=.4)
def signs(b):
    """What hangs on the hut beside and over its door"""
    tilt = tilted((20.5, 21.4, 12.8), ('x', 7 * b.hurt + 9 * b.ruin)); b.on('body', lean=tilt); first = len(b.pieces); b.box((20.1, 20.62), (21.2, 25.6), (10., 12.72), sign, w=.08, fine=1.5); b.on('body'); b.box((20.1, 20.5), (17.9, 20.1), (4.3, 8.6), notice, w=.08, fine=1.4); skyward(b, first, .3)

def rubble(b):
    """What has come down, where it came from"""
    heaps = [((8, 12.8, 1), (3.4, 5), 1.9, 14), ((21.2, 27.6, .9), (1.4, 2.6), 1.3, 7), ((1, -4.6, 1), (3, 1.8), 1.2, 8)] + [((8, 9.5, 1), (4.6, 7), 2.6, 18), ((21, 29, .9), (1.6, 1.8), 1.8, 8), ((-21.4, 8, 1), (1.3, 5), 1.6, 8), ((11.5, 15.6, 1), (3, 1.6), 1.4, 8), ((7, 22.5, 1), (3, 3), 1.6, 9)] * b.ruin
    for i, (at, r, high, n) in enumerate(heaps): b.heap(at, r, high, rgb(128, 118, 98), seed=i); b.chunks(at, r, n, (.9, 2.3), plaster(WALL * .95), high=high, seed=i + 9)
    b.chunks((6, -14, 1), (13, 9), 10 + 8 * b.ruin, (.7, 1.6), plaster(WALL * .9), seed=5)
    for at, turn in [((8.2, 4.6, 1.2), 24)] + [((9.5, 2.6, 1.3), -30), ((-21, 1, 1.2), 80)] * b.ruin: hoop(b, -.55, .55, arch(0, 6, 0, 5.4), .5, lambda c: (silver(c), np.multiply(c.col, .6, out=c.col)), [put(at, turned(('x', 88), ('z', turn)))])
    strewn(b, [(7, -11, 1.8), (10.5, -13, 1.4), (2, -15.5, 1.5), (21, 2, 1.7), (19.6, -9, 1.3)] + [(9, -16, 2.2), (6.5, -20, 1.6), (12, -10, 1.9), (20.6, -17, 2), (-3, -15, 1.7), (-9, -14, 1.5), (18.4, 9.5, 1.8), (21.6, 13, 1.5)] * b.ruin)

def make(state='whole'):
    b = Building(wall, state, HIDDEN); b.ruin = state == 'ruin'; w = WOUNDS[state]; b.soot = w['soot']; b.look |= {'whole': dict(bright=.94), 'damaged': dict(bright=1.08, dusty=.45), 'ruin': dict(bright=1.12, dusty=.45)}[state]
    bedded(b, box(-22.9, 22.8, -30.3, 31.1), .7); b.floor(box(-21.8, 6.2, -29.3, -15.5), 1.03, marked, fine=1.35)
    if b.hurt: burnt(b, 0, [(16, -19, 1, 4.5), (4, -13, 1, 5), (19, 6, 1, 4.5), (-20.6, -3, 1, 4), (9, 21, 1, 4)] + [(7, -23, 1, 4.5), (-6, -18, 1, 4.5), (20, -27, 1, 4), (8, 4, 1, 5)] * b.ruin, (V(.52, .5, .48), .35, .94, .3), .85)
    house(b, w); reactor(b, w); behind(b, w); yard(b, w); signs(b); winter(b, 0); b.hurt and rubble(b)
    ring = [(STACK[0] + 2.6 * math.cos(a), STACK[1] + 2.6 * math.sin(a)) for a in np.linspace(0, 2 * np.pi, 11)[:-1]]; over = lambda q, M, z: move(M, V(*q, z)[None])[0]; M = leaning((*STACK, 0), w['top']); b.cast.append(solid([[over(q, M, z) for q in ring] for z in (-1, 41)], 0))
    b.casts(box(-16.9, 2.9, 3.2, 20.6), (-1, 12)); b.casts(box(-19.5, 5.5, 2.9, 20.9), (11.9, 15.9)); b.casts(box(-13.2, -1.3, -3, 18.7), (0, 21 if b.ruin else 25)); b.casts(box(-19.2, 4.7 if not b.ruin else -13, -8.5, -3.8), (-1, 16)); b.casts(box(-14, 4, 21.6, 30.2), (-1, 11)); b.casts(box(11, 20, 17.2, 29), (-1, 12)); b.casts(box(13, 18.4, -6.5, .3), (-1, 6.6)); b.casts(box(-9.2, -3, 25.2, 27.6), (0, 23.6))
    b.casts(box(-19.8, -19, -29.4, -17), (20, 21)); [b.casts(box(-19.8, -19, y - .4, y + .4), (0, 23)) for y in (-19.4, -27.1)]; [b.casts(box(x - .5, x + .5, y - .5, y + .5), (0, 16)) for x in (-11.4, -.3) for y in (-21, -25.5)]
    return b
