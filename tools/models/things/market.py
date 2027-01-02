# Markets and farms: stalls under their awnings, goods in crates and baskets, carpets on a line, carts and wagons, casks, tables, straw. One picture for all of them (low.py). No writing on anything: what was a sign is a plain field.
from things.low import *
from things.garden import wood

# ---------------------------------------------------------------- the picture
def cloth(f, colour, seed=0, seams=4, worn=.5, hem=None):
    """Cloth that hangs over a frame: a seam between its widths, folds from one pole to the next, the sun has bleached it in places. v goes from its back edge to its front one."""
    f.fill(colour, .1, 30); fold = f.noise(13, 5 + seed, 3, (.5, 3)); f.dim(fold * 2 - .8, .74); f.dim(1 - fold * 1.9, 1.2); [f.line(np.abs(f.u - f.w * i / seams) - .6, 1.2, .72).line(f.u - f.w * i / seams - 2.6, 1., 1.14) for i in range(seams + 1)]
    f.lay(worn * .4 * f.patch(.3, 26, 8 + seed, .8), np.minimum(np.array(colour) * 1.35 + .05, 1)); f.lay(.35 * f.patch(.12, 16, 9 + seed, .6), np.array(colour) * .5)
    if hem is not None: f.lay(step(f.h - 7, f.h - 6, f.v), hem)
    f.line(f.v - f.h * .8, 1.4, .68); f.lies[:] = .1          # no snow stays on cloth: one knows a stall by its colour
def redcloth(f): cloth(f, rgb(158, 28, 28), worn=.3)
def bluecloth(f): cloth(f, rgb(70, 122, 150), 1)
def rustcloth(f): cloth(f, rgb(168, 76, 48), 2)
def flap(f): cloth(f, rgb(112, 50, 46), 4, 3)
def slats(f): who, edge = f.courses(9, f.w, 3, 0); f.fill(rgb(186, 144, 92), .12, 9, (3, .5)); f.dim(f.all, .8 + .4 * who); f.lay(.8 * step(2., .8, edge), rgb(40, 28, 18)); [f.lay(f.rect(f.w * i / 4 - 3, -5, f.w * i / 4 + 3, f.h + 5), rgb(140, 106, 66)).line(np.abs(f.u - f.w * i / 4) - 4, 1.2, .6) for i in range(5)]; f.lies[:] = .1
def greencloth(f): cloth(f, rgb(54, 84, 48), 3, 3)
def stripes(f):
    """The awning of a cart in the street: red, with bands of yellow, violet and blue at both sides."""
    f.fill(rgb(206, 30, 24), .05, 20)
    for c, a, b in ((rgb(226, 196, 44), 0, .07), (rgb(92, 52, 150), .07, .15), (rgb(226, 196, 44), .15, .22), (rgb(226, 196, 44), .79, .85), (rgb(44, 84, 190), .85, .93), (rgb(226, 196, 44), .93, 1.01)): f.lay(f.rect(a * f.w, -9, b * f.w, f.h + 9), c)
    f.dim(f.noise(12, 5, 3, (.5, 3)) * 2 - .85, .8); f.line(f.v - f.h * .8, 1.4, .72); f.lies[:] = .1
def net(f, tones=((150, 106, 44), (104, 72, 32), (196, 150, 70))):
    """A net with scraps of cloth in it: straw and brown that run into each other, ragged at its border."""
    f.fill(rgb(*tones[0]), .2, 6); f.lay(.7 * f.patch(.36, 12, 2, .7), rgb(*tones[1])); f.lay(.7 * f.patch(.26, 11, 3, .6), rgb(*tones[2])); f.dim(f.noise(3.5, 6, 2) * 2 - .7, .72); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.hole = 1. * (d + 5 * (f.noise(7, 5) - .5) < 2.2); f.lies[:] = .1
def drynet(f): net(f, ((178, 152, 106), (128, 108, 72), (214, 190, 142)))
def rugs(f):
    """Four carpets side by side: crimson, one in natural wool, a blue one with lozenges, a red one with a small pattern. Borders, fringes at the lower edge."""
    w = f.w / 4; i = np.floor(f.u / w).astype(int); x, y = f.u - i * w - w / 2, f.v - f.h / 2; X, Y = w / 2 - np.abs(x), f.h / 2 - np.abs(y); rim = np.minimum(X, Y)
    a = f.noise(18, 3)[..., None]; f.col = np.where((i == 0)[..., None], rgb(142, 32, 52), np.where((i == 1)[..., None], rgb(222, 188, 160), np.where((i == 2)[..., None], rgb(66, 92, 132), rgb(144, 58, 54)))) * (.8 + .4 * a)
    f.lay((i == 0) * .5 * f.patch(.3, 14, 4, .3), rgb(150, 40, 56)); loz = np.abs(np.abs(x) / 15 + np.abs(y) / 20 - 1); cell = np.abs((x / 11) % 1 - .5) + np.abs((y / 14) % 1 - .5)
    f.lay((i == 1) * .7 * step(.3, .24, np.abs(cell - .5)), rgb(112, 58, 48)); f.lay((i == 1) * .7 * step(.2, .12, cell), rgb(70, 60, 74)); f.lay((i == 2) * .85 * step(.16, .1, loz), rgb(196, 186, 168)); f.lay((i == 2) * .85 * step(.55, .45, np.abs(x) / 15 + np.abs(y) / 20), rgb(24, 30, 48)); f.lay((i == 2) * step(.24, .18, np.abs(x) / 15 + np.abs(y) / 20), rgb(150, 54, 44)); f.lay((i == 3) * .7 * step(.2, .12, cell), rgb(196, 150, 104)); f.lay((i == 3) * .5 * step(.1, .04, np.abs(cell - .5)), rgb(50, 26, 44))
    edge = rgb(52, 16, 26), rgb(110, 84, 66), rgb(150, 138, 120), rgb(60, 26, 32)
    for k, c in enumerate(edge): f.lay((i == k) * .85 * step(.7, 0, np.abs(rim - 8) - 1.2), c); f.lay((i == k) * .7 * step(4.5, 3.5, rim), np.array(c) * .9)
    f.dim(f.noise(16, 6, 3, (.5, 4)) * 2 - .8, .84); f.hole = 1. * ((f.v > f.h - 4) & (np.sin(f.u * 2.2) > .1)) + (X < .8)
def fruit(f):
    """Six boxes of fruit side by side, four rows deep in each: dark plums, lemons, green apples, melons, oranges, tomatoes."""
    tones = [rgb(108, 32, 60), rgb(232, 208, 92), rgb(146, 176, 72), rgb(204, 194, 104), rgb(232, 146, 64), rgb(196, 58, 46)]; f.fill(rgb(46, 30, 22), .2, 6); g = np.random.default_rng(4); w = f.w / 6
    for y in np.arange(3, f.h + 3, 6.2):
        for x in np.arange(3, f.w + 3, 6.6): X, Y = x + g.uniform(-1.3, 1.3), y + g.uniform(-1.3, 1.3); r = g.uniform(3.3, 4.3); d = np.hypot(f.u - X, f.v - Y) / r; c = tones[min(int(x / w), 5)] * g.uniform(.82, 1.16); light = 1 - .4 * d ** 2 + .5 * np.exp(-(np.hypot(f.u - X + r * .3, f.v - Y + r * .4) / (r * .35)) ** 2); f.lay(.6 * step(1.35, 1, np.hypot(f.u - X, f.v - Y - 1) / r), rgb(30, 18, 14)); f.col = mix(f.col, c * light[..., None], step(1.05, .9, d))
    [f.lay(f.rect(i * w - 1.6, 0, i * w + 1.6, f.h), rgb(122, 92, 62)) for i in range(7)]; [f.lay(f.rect(0, q - 1.6, f.w, q + 1.6), rgb(122, 92, 62)) for q in (0, f.h)]; f.lies[:] = .1
def grain(f): f.fill(rgb(222, 196, 124), .1, 12); f.dim(f.noise(2.2, 3, 2) * 2 - .7, .78); f.lies[:] = .1
def junk(f):
    """The front of a dealer's counter: dark wood, shelves behind it with all kinds of things, a few of them bright."""
    wood(f, [rgb(118, 90, 74), rgb(134, 104, 84)], 12); f.lay(f.rect(6, 8, f.w - 6, f.h * .56), rgb(20, 15, 16)); g = np.random.default_rng(9); x = 9.
    while x < f.w - 16: w, h = g.uniform(7, 22), g.uniform(8, f.h * .42); c = [rgb(226, 62, 108), rgb(206, 160, 118), rgb(184, 184, 196), rgb(240, 190, 112), rgb(168, 142, 122), rgb(206, 108, 86)][g.integers(6)] * g.uniform(.6, 1.05); f.lay(f.rect(x, f.h * .55 - h, x + w, f.h * .55, .7, min(w, h) * g.uniform(.1, .45)), c * (1.25 - .5 * (f.v / f.h - .1))[..., None]); x += w + g.uniform(.5, 4)
    f.lay(f.rect(0, f.h * .56, f.w, f.h * .56 + 4), rgb(112, 84, 62)); f.line(f.v - f.h * .56 - 5, 1.4, .5); f.lay(f.rect(0, 0, f.w, 6), rgb(128, 98, 74)); f.foot(.6, .3)
def crate(f):
    """A wooden box: boards, a frame of laths, one lath across."""
    wood(f, [rgb(146, 108, 64), rgb(164, 124, 74), rgb(132, 96, 58)], 11); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); x = np.abs(f.u / f.w - f.v / f.h) * f.w * .7; lath = rgb(184, 148, 94) * (1 + .3 * (f.noise(9, 7)[..., None] - .5)); f.lay(.6 * step(8.5, 6, x), rgb(52, 36, 22)); f.lay(step(5.8, 5, x), lath); f.lay(.7 * step(10.5, 8.5, d), rgb(52, 36, 22)); f.lay(step(8, 7.4, d), lath); f.foot(.7, .3); f.lies[:] = .1
def open_(f):
    """And an open one from above: what is in it lies in straw."""
    f.fill(rgb(150, 120, 62), .3, 5); g = np.random.default_rng(5)
    for c in (rgb(112, 54, 44), rgb(84, 88, 96), rgb(130, 46, 76), rgb(96, 70, 48), rgb(60, 66, 74), rgb(150, 90, 54)): a, b = g.uniform(14, f.w - 14, 2); f.lay(f.rect(a - g.uniform(5, 9), b - g.uniform(4, 8), a + g.uniform(5, 9), b + g.uniform(4, 8), 1, 3), c * (1 + .5 * (f.noise(5, 6)[..., None] - .5)))
    d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.lay(.7 * step(10, 6, d), rgb(34, 24, 16)); f.lay(step(5.6, 5, d), rgb(178, 142, 90)); f.lies[:] = .1
def darkwood(f): wood(f, [rgb(74, 56, 42), rgb(88, 66, 48), rgb(64, 48, 38)], 10); f.foot(.6, .3); f.lies[:] = .1
def greywood(f): wood(f, [rgb(124, 112, 98), rgb(138, 124, 106), rgb(108, 98, 86), rgb(146, 132, 116)], 13, 5, along=False); f.foot(.55, .4); f.lies[:] = .1
def plank(f): wood(f, [rgb(196, 166, 118), rgb(212, 184, 136), rgb(180, 148, 102)], 16); f.lay(.35 * f.patch(.1, 7, 9), rgb(112, 80, 50)); f.lies[:] = .1
def brownwood(f): wood(f, [rgb(132, 96, 64), rgb(150, 110, 74), rgb(116, 84, 56)], 12); f.foot(.65, .3); f.lies[:] = .1
def pole(f): wood(f, [rgb(112, 84, 60)], 90, 2, along=False); f.dim(np.abs(f.u / f.w - .5) * 2, .7); f.foot(.6, .15)
def drum(f):
    """A tub of sheet metal, blue and dented, with two hoops."""
    f.fill(rgb(44, 92, 128), .14, 14); f.dim(f.noise(10, 3, 3, (.5, 2)) * 2 - .8, .72); [f.line(f.v - f.h * q, 1.6, .55).line(f.v - f.h * q + 3, 1.2, 1.35) for q in (.12, .62)]; f.lay(.5 * f.patch(.12, 10, 5), rgb(110, 74, 48)); f.foot(.5, .4)
def pot(f): f.fill(rgb(156, 76, 40), .14, 14, (4, 1)); f.lay(.5 * f.patch(.2, 12, 4, .6), rgb(194, 120, 72)); [f.line(f.v - f.h * q, 1.3, .7) for q in (.2, .34, .7)]; f.foot(.5, .5)
def straw(f, n=1700, tones=((186, 146, 40), (216, 176, 54), (236, 200, 78), (250, 222, 118)), long=10, way=None, much=.5):
    """Stalks that lie over each other. way: along which most of them lie, or all ways."""
    f.fill(rgb(*tones[0]), .2, 8); g = np.random.default_rng(f.seed)
    for i in range(int(n * f.w * f.h / 16384)):
        x, y, a, l = g.uniform(0, f.w), g.uniform(0, f.h), g.uniform(0, np.pi) if way is None else way + g.normal(0, much), long * g.uniform(.5, 1.2); c = rgb(*tones[g.integers(len(tones))]) * g.uniform(.8, 1.1); m = int(l) + 3; x0, x1, y0, y1 = max(0, int(x) - m), min(f.w, int(x) + m), max(0, int(y) - m), min(f.h, int(y) + m); dx, dy = f.u[y0:y1, x0:x1] - x, f.v[y0:y1, x0:x1] - y; p, q = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a); on = step(l, l - 2, np.abs(p)); s = np.s_[y0:y1, x0:x1]; f.col[s] = mix(mix(f.col[s], f.col[s] * .8, on * step(1.9, .6, np.abs(q - .8))), c, on * step(1., .3, np.abs(q)))
    f.col = f.col * 1.1; f.lies[:] = .1
def bale(f): straw(f, 1900, ((226, 182, 54), (248, 208, 72), (255, 228, 100), (255, 240, 150)), way=0., much=.35); [f.line(f.u - f.w * q, 1.7, .5) for q in (.3, .7)]; d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.dim(step(5, 0, d), .68)
def hay(f): straw(f); f.foot(.6, .35)
def sheaf(f): straw(f, 1400, ((196, 172, 52), (232, 208, 76), (252, 232, 104), (255, 246, 150)), 40, np.pi / 2, .07); f.foot(.55, .4); f.line(f.v - f.h * .24, 3.5, .45); f.lay(step(3, 2, np.abs(f.v - f.h * .24)), rgb(116, 84, 46)); f.lies *= .6
def cask(f):
    """All round a large cask that lies, its length from left to right: staves and six iron hoops."""
    wood(f, [rgb(92, 66, 40), rgb(106, 78, 48), rgb(80, 58, 36)], 11)
    for q, c in ((.035, 5), (.17, 4), (.34, 4), (.66, 4), (.83, 4), (.965, 5)): f.lay(f.rect(f.w * q - c - 2.5, -5, f.w * q + c + 2.5, f.h + 5, 2), rgb(34, 24, 16)); f.lay(f.rect(f.w * q - c, -5, f.w * q + c, f.h + 5), rgb(74, 66, 58) * (1 + .5 * (f.noise(6, 8)[..., None] - .5))); f.line(f.u - f.w * q + c - 1.5, 1., 1.3)
    f.lies[:] = .1
def caskend(f):
    wood(f, [rgb(84, 58, 40), rgb(98, 70, 46)], 13, along=False); r = np.hypot(f.u - f.w / 2, f.v - f.h / 2) / (f.w / 2); f.lay(step(.84, .88, r), rgb(52, 46, 40)); f.line((r - .84) * 40, 2., .5); f.lay(f.rect(f.w * .1, f.h * .42, f.w * .9, f.h * .56), rgb(112, 82, 54)); f.line(f.v - f.h * .58, 1.5, .5); f.lay(f.disc(f.w / 2, f.h * .8, 4), rgb(40, 28, 20))
def thatch(f):
    """One of the six sides of a sunshade of straw, its point at the middle of the upper edge: rows of thatch, a pale rib at both sides."""
    straw(f, 1100, ((160, 122, 92), (196, 156, 122), (222, 184, 148), (242, 212, 180)), 12, np.pi / 2, .3); [f.line(f.v - f.h * q, 2.4, .55) for q in (.18, .36, .54, .72, .9)]; x = np.abs(f.u - f.w / 2) / (f.w / 2) - f.v / f.h; f.lay(.8 * step(.07, .03, np.abs(x + .06)), rgb(214, 190, 160)); f.lies[:] = .1
def linen(f): f.fill(rgb(214, 208, 196), .05, 16); f.dim(f.noise(9, 3, 3, (.4, 3)) * 2 - .7, .84); g = np.random.default_rng(2); [(f.lay(.5 * f.disc(x + 1, y + 1.5, 6.5, 2), rgb(120, 112, 100)), f.lay(f.disc(x, y, 5.5), rgb(236, 234, 228)), f.lay(.8 * f.disc(x, y, 3), rgb(*c))) for x, y, c in ((18, 16, (150, 96, 60)), (46, 20, (126, 140, 80)), (26, 44, (170, 120, 70)), (50, 48, (140, 60, 50)))]; f.lies[:] = .1
def wheel(f):
    """A cart's wheel: a rim with its iron, twelve spokes, a hub."""
    x, y = f.u - f.w / 2, f.v - f.h / 2; r = np.hypot(x, y) / (f.w / 2); a = np.arctan2(y, x) * 12 / 2 / np.pi; f.fill(rgb(110, 80, 52), .2, 8); spoke = np.abs(a % 1 - .5) * 2 * np.pi * r * f.w / 2 / 12; keep = np.maximum(np.maximum(step(.76, .78, r), step(.24, .22, r)), step(2.9, 2.5, spoke)) * step(.99, .97, r); f.lay(step(.9, .92, r), rgb(66, 62, 58)); f.line((r - .88) * 40, 1.2, .6); f.line((r - .77) * 40, 1.2, .6); f.lay(step(.16, .13, r), rgb(70, 64, 58)); f.line((r - .24) * 40, 1.3, .6); f.hole = 1 - keep
def spokes(f): wheel(f); f.col = f.col.mean(2, keepdims=True) * V(.5, .5, .52) + .02
def bluesheet(f):
    """A roof of tarred sheet, nearly black with a breath of blue, seams from back to front."""
    f.fill(rgb(40, 46, 54), .12, 30); f.dim(f.noise(12, 3, 3, (.5, 2)) * 2 - .8, .8); [f.line(f.u - f.w * i / 6, 1.6, .6).line(f.u - f.w * i / 6 - 3, 1.2, 1.18) for i in range(7)]; f.lay(.5 * f.patch(.16, 20, 6, .6), rgb(58, 46, 40)); f.lay(.35 * f.patch(.2, 26, 7, .7), rgb(60, 70, 82)); f.lies[:] = .1; f.rough[:] = .7
def posters(f):
    """The wall of a hut that is pasted over with paper: sheets of all colours without a word on them, torn and bleached."""
    wood(f, [rgb(124, 104, 86), rgb(138, 116, 94)], 16); g = np.random.default_rng(7)
    for i in range(46):
        w, h = g.uniform(14, 34), g.uniform(16, 36); x, y = g.uniform(-6, f.w - 10), g.uniform(-6, f.h - 10); c = rgb(*[(216, 198, 168), (190, 168, 138), (176, 96, 66), (130, 126, 98), (204, 168, 104), (116, 116, 112), (226, 210, 184), (156, 82, 60)][g.integers(8)]) * g.uniform(.66, 1.); m = f.rect(x, y, x + w, y + h, .8) * (f.noise(8, 20 + i % 7) + .4 * f.rect(x + 3, y + 3, x + w - 3, y + h - 3, 3) > .4); f.lay(.4 * np.roll(m, 1, 0), rgb(30, 24, 20)); f.lay(.92 * m, c); inner = np.array(c) * g.uniform(.55, 1.25); f.lay(.7 * m * f.rect(x + w * .18, y + h * .16, x + w * .82, y + h * g.uniform(.4, .7), .8), np.minimum(inner, 1))
    f.dim(f.noise(20, 9, 3) * 2 - .8, .74); f.foot(.5, .4)
def papers(f):
    """A rack with magazines: rows of small bright fields, dark between them."""
    f.fill(rgb(34, 30, 28), .2, 8); g = np.random.default_rng(3)
    for y in np.arange(4, f.h - 14, 18):
        for x in np.arange(4, f.w - 9, 12.5): c = rgb(*[(176, 60, 50), (70, 100, 134), (198, 176, 120), (110, 130, 84), (190, 186, 176), (156, 96, 54)][g.integers(6)]) * g.uniform(.55, .95); f.lay(f.rect(x, y, x + 10, y + 13.5), c); f.lay(.7 * f.rect(x + 2, y + 5, x + 8, y + 11), c * g.uniform(.5, 1.3))
        f.lay(f.rect(0, y + 13.5, f.w, y + 16), rgb(96, 72, 54))
def yellowwood(f): wood(f, [rgb(234, 180, 40), rgb(244, 196, 54), rgb(224, 168, 36)], 12, 5, rgb(150, 96, 20), along=False); f.lay(.3 * f.patch(.2, 14, 8, .6), rgb(150, 90, 24)); f.foot(.6, .4); f.lies[:] = .1
def tin(f): f.fill(rgb(204, 206, 208), .06, 20); f.dim(f.noise(9, 3, 3, (3, .5)) * 2 - .8, .86); f.lay(f.rect(-5, f.h * .6, f.w + 5, f.h * .66), rgb(176, 44, 40)); f.lay(f.rect(-5, f.h * .72, f.w + 5, f.h * .78), rgb(50, 72, 150)); [f.line(f.u - f.w * i / 3, 1.3, .7) for i in range(4)]; f.foot(.66, .3); f.lies[:] = .1; f.rough[:] = .55
def feed(f): f.fill(rgb(150, 100, 52), .2, 6); f.dim(f.noise(3, 3, 2) * 2 - .7, .62); f.lies[:] = .1
def zinc(f): f.fill(rgb(108, 110, 118), .1, 14); f.dim(f.noise(9, 3, 3, (3, .6)) * 2 - .8, .78); f.line(f.v - 5, 1.5, 1.25); f.line(f.v - 8.5, 1.5, .6); f.foot(.5, .5); f.lies[:] = .5; f.rough[:] = .7
def dark(f): f.fill(rgb(22, 18, 16), .2, 8)
def blackiron(f): f.fill(rgb(44, 42, 42), .14, 9); f.lies[:] = .1
def sack(f): f.fill(rgb(178, 152, 106), .1, 12); f.dim(f.noise(10, 3, 3, (.6, 2)) * 2 - .8, .72); f.foot(.6, .5); f.lies[:] = .4

FIELDS = dict(redcloth=(0, 0, 208, 136), bluecloth=(208, 0, 208, 136), rustcloth=(416, 0, 224, 136), net=(640, 0, 128, 176), drynet=(768, 0, 128, 96), stripes=(896, 0, 128, 96), rugs=(0, 136, 384, 104), fruit=(384, 136, 256, 88), thatch=(768, 96, 128, 96), linen=(896, 96, 64, 64), grain=(960, 96, 64, 64),
              junk=(0, 240, 224, 72), crate=(224, 240, 72, 72), open=(296, 240, 72, 72), darkwood=(384, 224, 256, 64), greywood=(640, 176, 128, 112), plank=(768, 192, 256, 96), brownwood=(384, 288, 256, 64), pole=(640, 288, 24, 128), drum=(664, 288, 160, 64), pot=(664, 352, 160, 64), bale=(0, 312, 128, 80), hay=(128, 312, 192, 112), sheaf=(824, 288, 200, 160),
              cask=(320, 352, 192, 128), caskend=(512, 352, 104, 104), wheel=(0, 424, 112, 112), spokes=(112, 424, 112, 112), bluesheet=(224, 480, 176, 144), posters=(400, 480, 176, 128), papers=(576, 456, 128, 96), yellowwood=(704, 448, 144, 96), tin=(848, 448, 128, 64), greencloth=(848, 512, 160, 80), dark=(616, 416, 32, 32), blackiron=(0, 536, 64, 32), sack=(64, 536, 96, 48), feed=(160, 536, 64, 64), zinc=(0, 568, 64, 40), flap=(0, 608, 160, 64), slats=(160, 624, 160, 96))
PAINT = {n: globals().get(n + '_' if n == 'open' else n) for n in FIELDS}
PAGE = Page('market', 1024, FIELDS, PAINT, holes=('net', 'drynet', 'rugs', 'wheel', 'spokes'))


# ---------------------------------------------------------------- what they are made of
def awning(b, x0, x1, back, front, field, cols=4, sag=.5, drop=1.6, part=(0, 0, 1, 1), below=True):
    """Cloth over poles, from its back edge (y, z) to its front edge (y, z), where it hangs down by `drop`. It sags between its poles."""
    x = np.linspace(x0, x1, cols + 1); (y0, z0), (y1, z1) = back, front; low = np.where(np.arange(cols + 1) % cols == 0, 0, sag * .5); row = lambda y, z, k: np.c_[x, x * 0 + y, z - low * k]; rows = [row(y0, z0, 1), row((y0 + y1) / 2, (z0 + z1) / 2 - sag * .6, 2.2), row(y1, z1, 1)]; l, t, r, d = part; m = t + (d - t) * .8; P = np.array(rows[::-1] if y1 < y0 else rows)
    flip = y1 > y0; up = P if not flip else P[:, ::-1][::-1]; b.net(up, field, (l, t, r, m), round_=70)
    if below: b.net(up[:, ::-1], field, (l, t, r, m), round_=70)
    if drop: hem = np.array([row(y1 + (.15 if flip else -.15), z1 - drop, 1.6), row(y1, z1, 1)]); hem = hem if not flip else hem[:, ::-1]; b.net(hem, field, (l, m, r, d), both=True)

def box(b, x, y, z, size, side='crate', top=None, turn=0, **k):
    with b.placed(x, y, z, ('z', turn)): b.box(size, side, top, whole=True, lid=dict(whole=True), **k)

def tray(b, x, y, z, a, c, h, fruit_, side='brownwood', turn=0, tilt=0):
    """A box of fruit, its contents a little heaped. fruit_: from where to where on the field (left, right), in sixths."""
    with b.placed(x, y, z, ('x', tilt), ('z', turn)):
        b.prism(V((-a, -c), (a, -c), (a, c), (-a, c)) / 2, 0, h, side, None, whole=True); l, r = fruit_; part = (l / 6 + .006, 0, r / 6 - .006, 1) if isinstance(l, (int, float)) else None; X = V(-a, 0, a) / 2; b.net(np.array([np.c_[X, X * 0 - c / 2, V(h, h, h)], np.c_[X, X * 0, V(h, h + .22 * min(a, c), h)], np.c_[X, X * 0 + c / 2, V(h, h, h)]]), 'fruit' if part else l, part, round_=80)

def posts(b, places, r=.25, field='pole'):
    for p, q in places: b.rod(p, q, r, field, 4, part=(0, 1, 1, 0) if p[2] > q[2] else (0, 0, 1, 1), whole=True)

# ---------------------------------------------------------------- the things
def dealer(b, cloth_='redcloth', x=0., left=True):
    """The junk dealer: a counter with shelves under an awning, boxes of his goods on both sides."""
    awning(b, x - 11, x + 11, (-4.2, 16.5), (9.8, 15.), cloth_, 4, .9, 2.2); awning(b, x - 11, x + 11, (-4., 16.5), (-4.3, 16.4), cloth_, 2, 0, 2.2, below=False)
    posts(b, [((x + s * 10.6, y, 0), (x + s * 10.6, y, z)) for s in (-1, 1) for y, z in ((-3.8, 16.2), (9.4, 14.7))], .28)
    with b.placed(x, 0): b.box((20, 5.4, 6.2), ['junk', 'darkwood', 'junk', 'darkwood'], 'darkwood', whole=True)
def junk_red(b):
    dealer(b); box(b, 4.6, .3, 6.2, (4, 3.4, 4), 'crate', 'open', 8); box(b, -6.4, .6, 6.2, (4.6, 3, 2.2), 'darkwood', 'open', -6)
    for x, y, z, s, t, top in ((-17.4, 4.6, 0, 5.2, 12, 'crate'), (-17.2, 4.8, 5.2, 4.6, -14, 'open'), (-17., -.9, 0, 4.4, 4, 'open'), (16.6, 5.8, 0, 6., 16, 'crate'), (13.4, -.8, 0, 4.2, -6, 'open')): box(b, x, y, z, (s, s, s), 'crate', top, t)
    for x, c in ((-8.2, 0), (-5.6, 3)): b.face([(x - .9, -3.9, 9.4), (x + .9, -3.9, 9.4), (x + .9, -3.9, 13.6), (x - .9, -3.9, 13.6)], 'rugs', part=(c / 4 + .02, 0, c / 4 + .23, 1), both=True)
def junk_blue(b):
    x = 4.4; awning(b, x - 10.8, x + 10.8, (6.6, 15.2), (-5.9, 14.6), 'bluecloth', 4, .7, 2.4); posts(b, [((x + s * 10.4, y, -3), (x + s * 10.4, y, 14.6)) for s in (-1, 1) for y in (-5.5, 6.2)], .26)
    with b.placed(x, .2): b.box((19.4, 9.4, 6.4), ['junk', 'darkwood', 'junk', 'darkwood'], 'darkwood', whole=True)
    box(b, 9.6, -1.6, 6.4, (3.8, 3.8, 3.6), 'crate', 'open', 10); box(b, 2., 1., 6.4, (5.4, 3.4, 2.), 'darkwood', 'open', -8); box(b, -10.2, 2.9, 0, (5., 5., 5.6), 'crate', 'crate', 24); box(b, -10., 2.7, 5.6, (4.6, 4.2, 3.8), 'crate', 'open', 8); box(b, -9.6, -2.6, 0, (4.2, 4.2, 4.2), 'crate', 'open', -12)
    for X, c in ((-3.6, 0), (-1.2, 3)): b.face([(X - .9, -5.5, 8.6), (X + .9, -5.5, 8.6), (X + .9, -5.5, 12.6), (X - .9, -5.5, 12.6)], 'rugs', part=(c / 4 + .02, 0, c / 4 + .23, 1), both=True)

LINE = ['OBJECT12', 'OBJECT11', 'PLANE05', 'OBJECT08', 'OBJECT07', 'PLANE03', 'OBJECT03', 'OBJECT04', 'OBJECT09', 'OBJECT10', 'PLANE04', 'OBJECT05', 'PLANE02', 'OBJECT02', 'OBJECT01']
def washing(b):
    """Four carpets on a line between two thin poles; the line sags, and they hang a little aslant."""
    at = lambda x: 20.6 + 2.2 * (x / 35) ** 2; posts(b, [((s * 35, 0, 0), (s * 34.7, .1, 23)) for s in (-1, 1)], .3); x = np.linspace(-34.8, 34.8, 6); [b.rod((p, 0, at(p)), (q, 0, at(q)), .11, 'blackiron', 3) for p, q in zip(x, x[1:])]
    for i, (x0, x1, low, lean) in enumerate(((-34., -21.4, 5.2, 1.6), (-14., -.6, 4.2, 1.1), (2.4, 11.2, 10., .8), (22.6, 32.6, 5.4, 1.7))): X = np.linspace(x0, x1, 3); hi = at(X); rows = [np.c_[X + (1 - t) * .4, lean * (1 - t) ** .8 + V(.3, -.25, .2) * (1 - t) * 1.4, low + (hi - low) * t] for t in (0, .5, 1)]; b.net(np.array(rows), 'rugs', (i / 4 + .004, 0, i / 4 + .246, 1), both=True, round_=80)
    return dict(without=LINE)

def tented(b):
    """A seller's tent: closed behind and at its sides, its front is held up as an awning over the boxes of fruit."""
    F = 'rustcloth'; b.net(np.array([[(-10.6, 9.4, 0), (-10.6, -.6, 0)], [(-10.5, 9.2, 12.2), (-10.5, -.6, 12.4)]]), F, (0, .2, .5, .78)); b.net(np.array([[(10.6, -.6, 0), (10.6, 9.4, 0)], [(10.5, -.6, 12.4), (10.5, 9.2, 12.2)]]), F, (.5, .2, 1, .78)); x = np.linspace(10.6, -10.6, 4); b.net(np.array([np.c_[x, x * 0 + 9.6, x * 0], np.c_[x, x * 0 + 9.2, V(12.2, 12., 12., 12.2)]]), F, (0, .15, 1, .78))
    awning(b, -10.6, 10.6, (9.3, 12.2), (-.6, 12.4), F, 3, .5, 0, below=False, part=(0, 0, 1, .9)); awning(b, -10.8, 10.8, (-.6, 12.4), (-7.2, 10.), F, 2, .12, 1.5); posts(b, [((s * 10.3, -1., 0), (s * 10.3, -7., 9.9)) for s in (-1, 1)], .24)
    b.face([(-10.5, -.5, 0), (-10.5, -.5, 12.3), (10.5, -.5, 12.3), (10.5, -.5, 0)][::-1], F, part=(0, .1, 1, .3)); b.prism(V((-8.8, -8.6), (8.8, -8.6), (8.8, -.8), (-8.8, -.8)), 0, 1.6, 'darkwood', None, whole=True); b.net(np.array([[(-8.8, -8.6, 1.6), (8.8, -8.6, 1.6)], [(-8.8, -4.6, 3.2), (8.8, -4.6, 3.2)], [(-8.8, -.8, 4.4), (8.8, -.8, 4.4)]]), 'fruit', round_=80)
    for s in (-1, 1): b.face([(s * 8.8, -8.6, 1.6), (s * 8.8, -.8, 1.6), (s * 8.8, -.8, 4.4)][::s], 'darkwood', round_=5)

def baskets(b):
    """Goods in boxes and baskets on the ground."""
    tray(b, -3.4, 2.9, 0, 2.5, 3.7, 2., ('grain', 0), 'brownwood'); tray(b, -3.7, -1., 0, 2.4, 3.1, 1.9, (2, 3), 'greywood'); tray(b, -.5, -1.9, 0, 3.2, 2.3, 1.9, (5, 6), 'brownwood'); tray(b, 3.3, -1.9, 0, 3.3, 2.4, 2., (4, 5), 'greywood'); tray(b, .1, -3.4, 0, 1.8, 2., 1., (3, 4), 'sack', 8); tray(b, 4.3, -3.3, 0, 1.5, 1.6, 1., (1, 2), 'sack', -10)
    with b.placed(.9, 3.3): b.lathe([(1., 0), (1.3, 1.5)], 7, 'pot', part=(0, .2, .8, 1)); w = np.arange(7) * 2 * np.pi / 7; r = np.c_[np.cos(w), np.sin(w)] * 1.25; [b.take([[(*r[i], 1.45), (*r[i - 6], 1.45), (0, 0, 1.95)]], [[b.box_of('fruit')[0] + V(.03 + .05 * (1 + r[j][0]), .2 + .25 * (1 + r[j][1])) * b.box_of('fruit')[1] for j in (i, i - 6)] + [b.box_of('fruit')[0] + V(.08, .45) * b.box_of('fruit')[1]]], 80) for i in range(7)]

def tub(b, x, y, r, h, field, full, flare=1., n=8):
    with b.placed(x, y): b.lathe([(r * .86, 0), (r, h * .55), (r * flare, h)], n, field); b.lathe([(r * flare, h), (r * .5, h + .9), (.01, h + 1.2)], n, full if isinstance(full, str) else 'fruit', part=(0, 0, 1, 1) if isinstance(full, str) else (full[0] / 6 + .01, 0, full[1] / 6 - .01, .9), round_=80)
def counter(b):
    """A long sloping counter with boxes of fruit, a smaller box, two tubs and a pot."""
    x0, x1 = 2., 19.2; y = [-7.6, 6.4]; z = [10.4, 1.8]; b.face([(x0, y[0], 0), (x1, y[0], 0), (x1, y[0], z[0]), (x0, y[0], z[0])], 'greywood', whole=True); b.face([(x1, y[1], 0), (x0, y[1], 0), (x0, y[1], z[1]), (x1, y[1], z[1])], 'greywood', part=(0, .8, 1, 1))
    for s, x in ((1, x1), (-1, x0)): b.face([(x, y[0], 0), (x, y[1], 0), (x, y[1], z[1]), (x, y[0], z[0])][::s], 'greywood', whole=True)
    for j in range(2): t0, t1 = j / 2 + .02 * j, (j + 1) / 2; q = lambda t: (y[0] + (y[1] - y[0]) * t, z[0] + (z[1] - z[0]) * t); (ya, za), (yb, zb) = q(t0), q(t1); up = .5; P = [[(x1, ya, za), (x0, ya, za)][::-1], [(x1, (ya + yb) / 2, (za + zb) / 2 + up), (x0, (ya + yb) / 2, (za + zb) / 2 + up)][::-1], [(x1, yb, zb), (x0, yb, zb)][::-1]]; b.net(np.array(P[::-1])[:, ::-1], 'fruit', (j * .17 + .002, 0, j * .17 + .662, 1), round_=80)
    tray(b, -5.2, 1.4, 0, 7.6, 6., 4.6, (5, 6), 'greywood'); tub(b, -16.6, -2.4, 3.3, 9., 'drum', 'grain'); tub(b, -18., 4.9, 2.6, 8.4, 'drum', (2, 3)); tub(b, -12., 4.6, 2.5, 7.6, 'pot', 'grain', 1.35)

def cafe(b):
    """A table with its cloth under a sunshade of straw, and three chairs."""
    w = np.radians(np.arange(7) * 60 + 14); rim = np.c_[np.cos(w) * 7.9, np.sin(w) * 7.9, np.full(7, 13.3)]; o, room = b.box_of('thatch'); uv = o + V((0, 1), (1, 1), (.5, 0)) * room
    for i in range(6): T = np.array([rim[i], rim[i + 1], (0, 0, 15.2)]); b.take([T, T[::-1]], [uv, uv[::-1]], 20)
    b.rod((0, 0, -1), (0, 0, 14.6), .22, 'pole', 4, whole=True)
    with b.placed(0, 0, 3.7, ('z', 10)): p = V((-3.6, -3.6), (3.6, -3.6), (3.6, 3.6), (-3.6, 3.6)); b.prism(p * 1.02, 0, 1.3, 'linen', 'linen', top_=p, parts=[(0, .7, 1, 1)] * 4, lid=dict(whole=True)); [b.rod((x * 2.9, y * 2.9, -5.2), (x * 2.9, y * 2.9, .2), .18, 'pole', 3, whole=True) for x, y in ((1, 1), (1, -1), (-1, 1), (-1, -1))]
    for t, r in ((5, 6.3), (128, 6.1), (246, 6.2)):
        with b.placed(0, 0, 0, ('z', t)):
            with b.placed(r): b.face([(-1.5, -1.5, 3), (1.3, -1.4, 3), (1.3, 1.4, 3), (-1.5, 1.5, 3)], 'brownwood', both=True); b.face([(1.1, -1.4, 3.2), (1.7, -1.4, 6.8), (1.7, 1.4, 6.8), (1.1, 1.4, 3.2)], 'brownwood', both=True); [b.rod((x, y, -2), (x * .9, y * .9, 3), .16, 'pole', 3, whole=True) for x, y in ((-1.3, -1.3), (-1.3, 1.3), (1.3, -1.2), (1.3, 1.2))]

def handcart(b):
    """A cart that somebody pulls: a deep box of dark boards with straw and sacks in it, two wheels, two long shafts."""
    with b.placed(-.6, 0, 2.1, ('y', -4)):
        x0, x1, y, h = -9., 2., 3.5, 3.6; b.face([(x0, -y, 0), (x1, -y, 0), (x1, -y - .3, h * .8), (x0, -y - .3, h)], 'darkwood', whole=True); b.face([(x1, y, 0), (x0, y, 0), (x0, y + .3, h), (x1, y + .3, h * .8)], 'darkwood', whole=True); b.face([(x0, y, 0), (x0, -y, 0), (x0 - .3, -y - .3, h), (x0 - .3, y + .3, h)], 'darkwood', whole=True); b.face([(x1, -y, 0), (x1, y, 0), (x1, y + .2, h * .7), (x1, -y - .2, h * .7)], 'darkwood', whole=True)
        for s in (-1, 1): q = [(x0, s * (y - .1), .5), (x1, s * (y - .1), .5), (x1, s * (y + .2), h * .8), (x0, s * (y + .2), h)]; b.face(q if s > 0 else q[::-1], 'darkwood', part=(0, 0, 1, .7))
        b.face([(x1, -y, 1.6), (x1, y, 1.6), (x0, y, 1.6), (x0, -y, 1.6)], 'darkwood', whole=True); b.face([(x0 + .2, -y, 1.2), (x0 + .2, y, 1.2), (x0 - .2, y + .2, h), (x0 - .2, -y - .2, h)][::1], 'darkwood', whole=True); b.face([(x1, -y, 0), (9., -y, 0), (9., y, 0), (x1, y, 0)], 'brownwood', whole=True); b.face([(x1, -y, -.5), (9., -y, -.5), (9., -y, 0), (x1, -y, 0)], 'brownwood', part=(0, 0, 1, .2)); b.face([(9., -y, -.5), (9., y, -.5), (9., y, 0), (9., -y, 0)], 'brownwood', part=(0, 0, .6, .2)); b.face([(9., y, -.5), (x1, y, -.5), (x1, y, 0), (9., y, 0)], 'brownwood', part=(0, 0, 1, .2))
    with b.placed(-7.6, 0, 3.3, ('y', -4)): b.hull([(x, yy, z) for x in (-1.5, 1.7) for yy in (-3.1, 3.1) for z in (0, 1.3)] + [(0, yy, 2.5) for yy in (-2.4, 2.2)], 'hay', 60)
    with b.placed(-2.4, 1.1, 3.4, ('z', 14)): b.box((4., 3.4, 1.9), 'sack', whole=True, taper=(.8, .7), round_=60)
    for s in (-1, 1):
        b.rod((8.6, s * 2.1, 1.6), (13.6, s * 2., .9), .24, 'pole', 4, whole=True); q = V((-2.6, 0), (2.6, 0), (2.6, 5.2), (-2.6, 5.2)); P = [(x, s * 4.5, z) for x, z in q]; b.face(P if s < 0 else P[::-1], 'wheel', whole=True, both=True)
    b.rod((13.2, 2.4, .95), (13.2, -2.4, .95), .22, 'pole', 4, whole=True); b.rod((0, -4.5, 2.6), (0, 4.5, 2.6), .25, 'pole', 4, whole=True)

def shade(b):
    """A net on four poles that do not stand quite upright."""
    X, Y = V(-7.2, 0, 7.), V(-11., -3.6, 3.8, 11.); Z = V((14.3, 14.0, 15.2), (13.6, 13.2, 14.5), (13.6, 13.1, 14.6), (14.2, 14., 15.3)); P = np.array([[(x, y, Z[j, i]) for i, x in enumerate(X)] for j, y in enumerate(Y)]); b.net(P, 'net', both=True, round_=80); posts(b, [((s * 6.6 + d, t * 10.4, 0), (s * 6.6, t * 10.4, z)) for s, t, z, d in ((-1, -1, 14.3, .5), (1, -1, 15.1, .3), (-1, 1, 14.2, -.4), (1, 1, 15.2, -.3))], .24)

def sheaf_(b):
    """Stalks that are bound together below their ears: wide at the foot, narrow where the cord goes round, open above."""
    n = 9; b.up = .2; b.lathe([(5.1, 0), (3.5, 6.5), (1.9, 13), (1.1, 15.6)], n, 'sheaf', part=(0, .24, 1, 1)); g = b.g; w = np.radians(np.arange(n + 1) * 360 / n); top = [np.c_[np.cos(w) * 1.1, np.sin(w) * 1.1, w * 0 + 15.6], np.c_[np.cos(w) * 2.9, np.sin(w) * 2.9, 19.3 + 1.2 * np.r_[q := g.uniform(-1, 1, n), q[:1]]]]; b.net(np.array(top), 'sheaf', (0, 0, 1, .24), both=True); b.net(np.array([top[1] * (.96, .96, 1) - (0, 0, .3), np.tile(V(0, 0, 18.4), (n + 1, 1))]), 'sheaf', (0, 0, 1, .2), round_=80)

def bales(b):
    """Bales of straw: four below, two on them, none quite in line."""
    for x, y, z, t in ((-4.1, -4.7, 0, -18), (-3.3, 1., 0, -14), (1.7, -2., 0, -19), (2.7, 3.8, 0, -12), (-1., 2.2, 4.9, -17), (3.3, 5.3, 4.9, -24)):
        with b.placed(x, y, z, ('z', t)): b.box((4.6, 5.7, 4.9), 'bale', whole=True, taper=.96, lid=dict(whole=True))

def vat(b):
    """A large cask that lies in its cradle."""
    with b.placed(): b.box((20.6, 14., 1.4), 'darkwood', whole=True)
    n = 10; w = np.radians(np.arange(n + 1) * 36 - 90); X = V(-9.7, -4.6, 4.6, 9.7); R = V(4.7, 5.5, 5.5, 4.7); o = V(0, 0, 7.); rows = [np.array([(x, np.cos(a) * r, 7. + np.sin(a) * r) for x, r in zip(X, R)]) for a in w]; b.net(np.array(rows[::-1]), 'cask', round_=50)
    for s, x in ((1, 9.5), (-1, -9.5)): P = [(x, np.cos(a) * 4.5 * s, 7. + np.sin(a) * 4.5) for a in w[:-1]]; b.face(P, 'caskend', whole=True)
    for x in (-6.3, 6.3):
        for s in (-1, 1): q = V((s * 5.6, 1.4), (s * 5.6, 3.4), (s * 3.2, 1.4)); b.prism([(a, c) for a, c in ((x - .8, min(s * 5.6, s * 2.6)), (x + .8, min(s * 5.6, s * 2.6)), (x + .8, max(s * 5.6, s * 2.6)), (x - .8, max(s * 5.6, s * 2.6)))], 1.4, 3.3, 'darkwood', 'darkwood', whole=True)

def bench_table(b):
    """A table for a picnic with its two benches."""
    for x, w, z in ((0, 7.4, 4.95), (-5.7, 1.9, 2.75), (5.7, 1.9, 2.75)):
        with b.placed(x, 0, z - .5, ('z', 90)): b.box((21, w, .5), 'plank', whole=True, parts=[(0, 0, 1, .12), (0, 0, .1, .12)] * 2, lid=dict(part=(0, 0, 1, min(1, w / 7.4))))
    for y in (-8.6, 8.6):
        for s in (-1, 1): b.rod((s * 7.2, y, -3.6), (s * 2.6, y, 4.5), .34, 'pole', 4, whole=True)
        b.rod((-6.4, y, 2.1), (6.4, y, 2.1), .3, 'brownwood', 4)

def newsstand(b):
    """A hut that is pasted over with paper, a roof of blue sheet, and a flap over its counter."""
    b.box((30, 30, 25.6), ['posters', 'papers', 'posters', 'posters'], 'bluesheet', whole=True); b.prism(V((-17.5, -16.8), (16.5, -16.8), (16.5, 16.8), (-17.5, 16.8)), 25.4, 26.4, 'bluesheet', 'bluesheet', parts=[(0, .9, 1, 1)] * 4, lid=dict(whole=True)); b.face([(-17.5, 16.8, 25.4), (16.5, 16.8, 25.4), (16.5, -16.8, 25.4), (-17.5, -16.8, 25.4)], 'dark')
    P = np.array([[(24.4, -15.4, 22.6), (24.4, 15.4, 22.6)], [(15.2, -15.4, 25.2), (15.2, 15.4, 25.2)]]); b.net(P, 'flap', (0, .05, 1, .95), both=True); posts(b, [((15.2, y, 18.5), (24.2, y, 22.5)) for y in (-15, 15)], .3, 'pole')
    with b.placed(17.2, 0, 11.4): b.box((4.6, 26, .9), 'plank', 'papers', lid=dict(whole=True, turn=90), parts=[(0, 0, 1, .1)] * 4)

def yellowstand(b):
    """A stall of yellow boards with its flaps open."""
    b.box((14, 8.6, 11.8), ['yellowwood'] * 4, 'yellowwood', whole=True); b.face([(-5.2, -4.35, 6.3), (5.2, -4.35, 6.3), (5.2, -4.35, 10.2), (-5.2, -4.35, 10.2)], 'dark'); b.face([(-5., -4.4, 6.1), (5., -4.4, 6.1), (5., -4.4, 7.4), (-5., -4.4, 7.4)], 'fruit', part=(.17, 0, 1, .5)); b.face([(-6, -7., 9.6), (6, -7., 9.6), (6, -4.3, 10.6), (-6, -4.3, 10.6)], 'yellowwood', both=True)
    for s in (-1, 1): q = [(s * 7.05, -2.6 * s, 6.3), (s * 7.05, 2.6 * s, 6.3), (s * 7.05, 2.6 * s, 10.2), (s * 7.05, -2.6 * s, 10.2)]; b.face(q, 'dark'); b.face([(s * 10, -2.9 * s, 9.4), (s * 10, 2.9 * s, 9.4), (s * 7, 2.9 * s, 10.5), (s * 7, -2.9 * s, 10.5)], 'yellowwood', both=True)
    b.prism(V((-7.4, -4.8), (7.4, -4.8), (7.4, 4.8), (-7.4, 4.8)), 11.6, 12.2, 'yellowwood', 'yellowwood', parts=[(0, 0, 1, .1)] * 4, lid=dict(whole=True))

def greystand(b):
    """A stall of weathered boards: fruit on its counter, a roof and a back wall, a red valance, two lanterns."""
    b.prism(V((-7.8, -5.2), (7.8, -5.2), (7.8, 5.4), (-7.8, 5.4)), 0, 6.4, 'greywood', None, whole=True); X = np.linspace(-7.8, 7.8, 3); b.net(np.array([np.c_[X, X * 0 - 5.2, X * 0 + 6.4], np.c_[X, X * 0 - 1.4, V(7.4, 7.8, 7.4)], np.c_[X, X * 0 + 1.6, X * 0 + 7.2]]), 'fruit', (.34, 0, .84, 1), round_=80); b.face([(-7.8, 1.6, 6.4), (7.8, 1.6, 6.4), (7.8, 1.6, 14.), (-7.8, 1.6, 14.)], 'greywood', whole=True)
    b.prism(V((-7.8, 1.7), (7.8, 1.7), (7.8, 5.4), (-7.8, 5.4)), 6.4, 13.6, 'greywood', None, whole=True, skip=(0,)); b.prism(V((-8.1, -5.9), (8.1, -5.9), (8.1, 5.9), (-8.1, 5.9)), 13.8, 14.3, 'greywood', 'greywood', parts=[(0, .2, 1, .26)] * 4, lid=dict(whole=True)); b.face([(-8.1, 5.9, 13.8), (8.1, 5.9, 13.8), (8.1, -5.9, 13.8), (-8.1, -5.9, 13.8)], 'dark')
    b.face([(-8.1, -6., 12.9), (8.1, -6., 12.9), (8.1, -6., 15.), (-8.1, -6., 15.)], 'redcloth', part=(0, .8, 1, 1), both=True); posts(b, [((s * 7.6, -5., 6.4), (s * 7.6, -5.4, 13.9)) for s in (-1, 1)], .22)
    for s in (-1, 1):
        with b.placed(s * 5.4, -5.2, 9.2): b.lathe([(.2, 0), (1.2, 1.2), (1.2, 2.4), (.2, 3.4)], 5, 'tin', part=(0, 0, 1, .5))
def netstand(b):
    """Boxes of fruit under a net on thin poles."""
    b.prism(V((-8.2, -5.4), (8.2, -5.4), (8.2, -.9), (-8.2, -.9)), 0, 4.6, 'brownwood', None, whole=True); X = np.linspace(-8.2, 8.2, 3); b.net(np.array([np.c_[X, X * 0 - 5.4, X * 0 + 4.6], np.c_[X, X * 0 - 3.2, V(5.3, 5.6, 5.3)], np.c_[X, X * 0 - .9, X * 0 + 5.]]), 'fruit', (.5, 0, 1, 1), round_=80); P = np.array([[(x, y, 12.2 - .6 * (abs(x) < 1) - .5 * (abs(y) < 1)) for x in (-8.6, 0, 8.6)] for y in (-6.2, 0, 4.8)]); b.net(P, 'drynet', both=True, round_=80); posts(b, [((s * 8.2, y, 0), (s * 8.2, y, 12.1)) for s in (-1, 1) for y in (-5.8, 4.4)], .18)
    for s in (-1, 1):
        with b.placed(s * 4.9, -5.6, 7.6): b.lathe([(.01, 0), (1.1, 1.9), (.01, 3.9)], 4, 'redcloth', part=(0, 0, .3, .7))

def streetcart(b):
    """A cart of bright metal from which somebody sells food, under a striped awning, on two large wheels."""
    with b.placed(-.2, 0, 2.6): b.box((10, 7.6, 5.2), 'tin', 'tin', whole=True, taper=(1.02, 1)); b.face([(-4, -2.6, 5.25), (1, -2.6, 5.25), (1, 2.6, 5.25), (-4, 2.6, 5.25)], 'fruit', part=(.02, 0, .33, 1))
    b.prism(V((-5.9, -4.3), (5.9, -4.3), (5.9, 4.3), (-5.9, 4.3)), 7.6, 8., 'tin', None, parts=[(0, 0, 1, .15)] * 4)
    awning(b, -7.6, 7.6, (4.9, 13.4), (0, 15.2), 'stripes', 2, .1, 0, (0, 0, 1, .55)); awning(b, -7.6, 7.6, (0, 15.2), (-4.9, 13.4), 'stripes', 2, .1, 1.4); awning(b, -7.6, 7.6, (4.8, 13.5), (4.95, 13.4), 'stripes', 1, 0, 1.4, below=False); posts(b, [((x, y, 7.8), (x, y, 14)) for x in (-5.4, 5.4) for y in (-3.8, 3.8)], .2, 'blackiron')
    with b.named('WHEEL'):
        for s in (-1, 1): q = V((-2.9, 0), (2.9, 0), (2.9, 5.8), (-2.9, 5.8)); P = [(x, s * 4.1, z) for x, z in q]; b.face(P if s < 0 else P[::-1], 'spokes', whole=True, both=True)
def noodlecart(b):
    """A cook's cart of old boards under a green awning that is drawn down in front, with a red lantern."""
    with b.placed(-.1, 0, 2.2): b.box((7.6, 6.4, 5.), 'darkwood', 'darkwood', whole=True)
    b.prism(V((-4.6, -4.), (5.2, -4.), (5.2, 4.), (-4.6, 4.)), 7.2, 7.7, 'darkwood', 'brownwood', parts=[(0, 0, 1, .2)] * 4, lid=dict(whole=True))
    for x in (-1.6, 1.8):
        with b.placed(x, -.4, 7.7): b.lathe([(1.2, 0), (1.3, 1.)], 7, 'tin', 'grain', part=(0, 0, 1, .5))
    Y = V(-4.9, -2.4, 0, 2.4, 4.9); Z = V(12.5, 13.4, 13.9, 13.4, 12.5); P = np.array([np.c_[np.full(5, x), Y * k, Z + d] for x, k, d in ((7., 1, 0), (-5., 1, 0), (-10.6, .25, -.9))])[:, ::-1]; b.net(P, 'greencloth', (0, 0, 1, .8), both=True, round_=40); posts(b, [((x, y, 7.6), (x, y, 13)) for x in (-4.2, 4.6) for y in (-3.6, 3.6)], .2); b.rod((3, 3.9, 12.6), (12., 3.9, 13.2), .18, 'pole', 3, whole=True); b.rod((4., 2.2, 5.), (11.5, 2.2, 5.6), .22, 'pole', 4, whole=True); b.rod((4., -2.2, 5.), (11.5, -2.2, 5.6), .22, 'pole', 4, whole=True)
    with b.placed(8.1, 3.9, 9.4): b.lathe([(.3, 0), (.9, .7), (.9, 2.3), (.3, 3.)], 6, 'redcloth', part=(0, 0, .5, .7))
    with b.named('WHEEL'):
        for s in (-1, 1): q = V((-2.7, 0), (2.7, 0), (2.7, 5.4), (-2.7, 5.4)); P = [(x, s * 3.7, z) for x, z in q]; b.face(P if s < 0 else P[::-1], 'wheel', whole=True, both=True)

def wagon(b):
    """An old covered wagon: a tall body of boards with a flat roof on posts, a driver's seat under a roof of its own, large wheels, a shaft."""
    with b.placed(-.6, 0, 4.2): b.box((12.6, 9.4, 4.6), 'brownwood', 'brownwood', whole=True)
    with b.placed(8.4, 0, 5.): b.box((5.6, 7.6, 3.), 'brownwood', 'brownwood', whole=True)
    Y = V(-7.4, -4., 0, 4., 7.4)[::-1]; roof = lambda x0, x1, z, k: b.net(np.array([np.c_[np.full(5, x), Y * k, z + V(0, 1.3, 1.8, 1.3, 0)] for x in (x0, x1)]), 'slats', both=True, round_=40); roof(5.4, -7.8, 16., 1.); roof(12., 5.2, 12.6, .72)
    posts(b, [((x, y, 8.6), (x, y, 16.2)) for x in (-6.4, 4.4) for y in (-4.2, 4.2)] + [((10.6, y, 8), (10.6, y, 12.8)) for y in (-3.4, 3.4)], .3); b.rod((-6.8, 0, 4.8), (-13.8, 0, 4.2), .4, 'pole', 4, whole=True); b.rod((1., -6, 4.6), (1., 6, 4.6), .4, 'pole', 4, whole=True); b.face([(-6.4, -4.25, 8.8), (4.4, -4.25, 8.8), (4.4, -4.25, 11), (-6.4, -4.25, 11)], 'brownwood', both=True); b.face([(4.4, 4.25, 8.8), (-6.4, 4.25, 8.8), (-6.4, 4.25, 11), (4.4, 4.25, 11)], 'brownwood', both=True)
    for s in (-1, 1): q = V((-3.7, -.9), (5.7, -.9), (5.7, 8.5), (-3.7, 8.5)); P = [(x, s * 5.6, z) for x, z in q]; b.face(P if s < 0 else P[::-1], 'wheel', whole=True, both=True)
def haypile(b): b.up = .2; b.lathe([(10.2, 0), (8.6, 4.2), (5.4, 8.), (2., 10.)], 10, 'hay', part=(0, .12, 1, 1), round_=70); w = np.radians(np.arange(11) * 36); b.net(np.array([np.c_[np.cos(w) * 2, np.sin(w) * 2, w * 0 + 10.], np.tile(V(.3, .2, 10.7), (11, 1))]), 'hay', (0, 0, 1, .12), round_=80)
def trough(b):
    """A long trough for the cattle, filled with grain."""
    for s in (-1, 1): q = [(-15.8, s * 1.7, 0), (15.8, s * 1.7, 0), (15.8, s * 2.5, 3), (-15.8, s * 2.5, 3)]; b.face(q if s < 0 else q[::-1], 'zinc', whole=True); i = [(-15.8, s * 2.1, 3), (15.8, s * 2.1, 3), (15.8, s * 1.7, 2), (-15.8, s * 1.7, 2)]; b.face(i if s < 0 else i[::-1], 'zinc', part=(0, 0, 1, .4)); t = [(-15.8, s * 2.5, 3), (15.8, s * 2.5, 3), (15.8, s * 2.1, 3), (-15.8, s * 2.1, 3)]; b.face(t if s < 0 else t[::-1], 'zinc', part=(0, 0, 1, .1))
    for s in (-1, 1): b.face([(s * 16.1, -2.5 * s, 0), (s * 16.1, 2.5 * s, 0), (s * 16.1, 2.5 * s, 3), (s * 16.1, -2.5 * s, 3)], 'zinc'); b.face([(s * 15.7, 2.5 * s, 0), (s * 15.7, -2.5 * s, 0), (s * 15.7, -2.5 * s, 3), (s * 15.7, 2.5 * s, 3)], 'zinc'); b.face([(s * 16.1, -2.5 * s, 3), (s * 16.1, 2.5 * s, 3), (s * 15.7, 2.5 * s, 3), (s * 15.7, -2.5 * s, 3)], 'zinc')
    X = np.linspace(-15.7, 15.7, 4); b.net(np.array([np.c_[X, X * 0 - 1.8, X * 0 + 2.1], np.c_[X, X * 0, V(2.3, 2.7, 2.4, 2.6)], np.c_[X, X * 0 + 1.8, X * 0 + 2.1]]), 'feed', round_=80)

ALL = {'pajunkdlr': junk_red, 'pmjunkdlr': junk_blue, 'pmclthln': washing, 'pmopmarkv1': tented, 'pmopmarkv2': baskets, 'pmopmarkv3': counter, 'pmcafeset': cafe, 'pmcart01': handcart, 'pmcnvsshd': shade, 'pmbundle': sheaf_, 'pmhaystack': bales, 'pmwinevat': vat, 'patlongtbl': bench_table, 'pmnewstnd1': newsstand, 'pafrtstnd01': yellowstand, 'pafrtstnd02': greystand, 'pafrtstnd03': netstand, 'pefoodcart': streetcart, 'pafoodcart': noodlecart, 'pm_wdwgn': wagon, 'pmhaypile': haypile, 'pmtrough': trough}
PART = dict(pmclthln='CYLINDER02', pefoodcart='PAFOODCART')
