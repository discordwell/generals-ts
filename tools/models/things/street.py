# Streets: lamps, traffic lights, signs, bus stops, telephone boxes, letter boxes, bins, benches, barriers, a playground. One picture for all of them (low.py). No word and no emblem on anything: a sign has its shape, its colours and an arrow or a bar, a poster shows a landscape.
from things.low import *
from things.garden import wood

ROAD_RED, WHITE, AMBER = rgb(188, 40, 34), rgb(228, 226, 220), rgb(232, 170, 44)

# ---------------------------------------------------------------- the picture
def metal(f, colour, rust=.1, seed=0, round_=True):
    """Painted metal, all round a post from left to right: a light along it, a few chips, dirt at its foot."""
    f.fill(colour, .07, 18, (.4, 2)); f.rough[:] = .6
    if round_: x = f.u / f.w; f.dim(f.all, .78 + .34 * np.sin(np.pi * np.clip(x * 1.1, 0, 1)))
    if rust: f.lay(.6 * f.patch(rust, 7, 3 + seed, .4, (.5, 2)), rgb(112, 78, 56))
    f.foot(.6, .12)
def black(f): metal(f, rgb(54, 54, 56), .06)
def grey(f): metal(f, rgb(184, 182, 174), .05)
def white(f): metal(f, rgb(214, 212, 204), .05)
def yellow(f): metal(f, rgb(222, 156, 40), .08)
def rusty(f): metal(f, rgb(126, 74, 56), .3)
def green(f): metal(f, rgb(70, 96, 66), .1)
def timber(f): wood(f, [rgb(104, 78, 58)], 90, 2, along=False); f.dim(np.abs(f.u / f.w - .5) * 2, .7); f.foot(.6, .1)
def bamboo(f): f.fill(rgb(206, 138, 62), .1, 12, (.4, 3)); [f.line(f.v - f.h * q, 1.6, .45).line(f.v - f.h * q - 3, 1.3, 1.25) for q in (.2, .45, .7, .92)]; f.dim(np.abs(f.u / f.w - .5) * 2, .76)
def concrete(f): f.fill(rgb(152, 150, 142), .1, 14); f.lay(.35 * f.patch(.2, 12, 4), rgb(112, 108, 98)); f.foot(.6, .3); f.lies[:] = .7
def red(f): metal(f, rgb(176, 46, 40), .04, round_=False); f.lies[:] = .1
def dark(f): f.fill(rgb(24, 23, 25), .2, 8)
def steel(f): metal(f, rgb(128, 130, 134), .05, round_=False); f.lies[:] = .8
def lamp(f): f.fill(rgb(232, 224, 190), .04, 10); f.glow[:] = rgb(255, 214, 130)
def flame(f): f.fill(rgb(255, 236, 40), .04, 8); f.lay(.6 * step(.4, 1., f.v / f.h), rgb(255, 250, 130)); f.glow[:] = rgb(255, 220, 90)
def signal(f):
    """The face of a traffic light: three lamps with their hoods."""
    f.fill(rgb(200, 148, 40), .06, 10)
    for i, c in enumerate((rgb(206, 44, 34), rgb(214, 156, 40), rgb(44, 150, 84))): y = f.h * (i + .5) / 3; f.lay(f.disc(f.w / 2, y, f.w * .38), rgb(30, 28, 26)); f.lay(f.disc(f.w / 2, y + 1, f.w * .29), c * (.62 if i else 1.)); f.lay(.5 * f.disc(f.w * .42, y - 2, 2.2), WHITE); f.glow += (f.disc(f.w / 2, y + 1, f.w * .29) * (i == 0))[..., None] * c
def plate(f): f.fill(rgb(196, 198, 200), .06, 12); f.lay(.5 * f.patch(.12, 9, 3), rgb(112, 96, 82))          # the back of a sign
def octagon(f, bar=True):
    """A sign with a white border: a red field, a white bar across it."""
    x, y = np.abs(f.u - f.w / 2) / (f.w / 2), np.abs(f.v - f.h / 2) / (f.h / 2); d = np.maximum(np.maximum(x, y), (x + y) / 1.38); f.fill(ROAD_RED, .06, 14); f.lay(step(.84, .88, d), WHITE); f.lay(f.rect(f.w * .2, f.h * .42, f.w * .8, f.h * .58), WHITE); f.hole = 1. * (d > .99); f.dim(f.noise(12, 3) * 2 - .9, .84); f.lay(.5 * f.patch(.08, 7, 5), rgb(118, 82, 66))
def triangle(f): x, y = np.abs(f.u - f.w / 2) / (f.w / 2), f.v / f.h; d = np.maximum(x + y * .95, 1 - y * 1.0 - .0); f.fill(WHITE, .05, 14); e = np.minimum(y, (1 - x - y * .96)); f.lay(step(.16, .13, e), ROAD_RED); f.hole = 1. * ((x + y * .96 > 1) | (y < .01)); f.dim(f.noise(12, 3) * 2 - .9, .84)
def nostop(f): r = np.hypot(f.u - f.w / 2, f.v - f.h / 2) / (f.w / 2); f.fill(rgb(206, 188, 176), .06, 14); f.lay(step(.72, .76, r), rgb(160, 62, 50)); f.lay(step(.12, .09, np.abs((f.u - f.w / 2) + (f.v - f.h / 2)) / f.w), rgb(160, 62, 50)); f.hole = 1. * (r > .99); f.dim(f.noise(12, 3) * 2 - .9, .8)
def board(f):
    """A sign of old wood, its paint worn off."""
    wood(f, [rgb(142, 92, 74), rgb(154, 104, 84)], f.h / 2, 3); f.lay(.35 * f.patch(.3, 9, 5), rgb(190, 160, 140))
def arrow(f, base, mark=WHITE):
    f.fill(base, .05, 14); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.line(d - 3.5, 1., 1.6); x, y = f.u / f.w, np.abs(f.v / f.h - .5); f.lay(np.maximum((x > .36) * (x < .84) * (y < .09), (x > .14) * (x < .38) * (y < (x - .14) * 1.25)) * 1., mark); f.dim(f.noise(12, 3) * 2 - .9, .86)
def bluearrow(f): arrow(f, rgb(38, 64, 142))
def redarrow(f): arrow(f, rgb(184, 48, 48))
def whitesign(f): f.fill(rgb(222, 220, 214), .05, 14); r = np.hypot(f.u - f.w / 2, f.v - f.h / 2) / (f.w / 2); f.lay(step(.07, .05, np.abs(r - .72)), ROAD_RED); f.lay(f.rect(f.w * .3, f.h * .44, f.w * .7, f.h * .56), rgb(40, 38, 38))
def highway(f):
    """A sign over a motorway: blue, a white border, arrows that say which lane goes where."""
    f.fill(rgb(30, 52, 138), .05, 20); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.lay(step(1.4, .6, np.abs(d - 4)), WHITE)
    for c in (.22, .5, .78): x, y = np.abs(f.u - f.w * c), f.v / f.h; f.lay(1. * np.maximum((x < 2.4) * (y > .42) * (y < .72), (y >= .68) * (y < .9) * (x < (.9 - y) * 46)), WHITE)
    f.lay(f.rect(f.w * .1, f.h * .16, f.w * .9, f.h * .26, 1, 2), rgb(74, 98, 178)); f.dim(f.noise(16, 3) * 2 - .9, .86)
def darkboard(f): f.fill(rgb(50, 50, 54), .12, 16); f.dim(f.noise(7, 3, 3, (.5, 2)) * 2 - .8, .76); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.lay(step(6, 5, d), rgb(104, 104, 104)); f.line(d - 7, 1.3, .5)
def poster(f, sky, ground, sun, seed=0):
    """A picture on a billboard: hills under a wide sky, a sun, a dark frame."""
    f.col = sky[0] + (sky[1] - sky[0]) * (f.v / f.h)[..., None]; f.lay(f.disc(f.w * sun[0], f.h * sun[1], f.h * .15, 1.5), sun[2])
    for i, c in enumerate(ground): y = f.h * (.56 + .15 * i) + f.h * .11 * np.sin(f.u / f.w * (4 + 2.3 * i) + seed + 2 * i) + f.h * .03 * np.sin(f.u / f.w * 17 + i); f.lay(step(-.8, .8, f.v - y), c)
    d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.lay(step(5, 4, d), rgb(60, 58, 60)); f.dim(f.noise(10, 4, 3, (.6, 2)) * 2 - .9, .84); f.col = f.col * .82
def sunset(f): poster(f, (rgb(150, 40, 44), rgb(226, 140, 62)), (rgb(104, 44, 62), rgb(64, 34, 56), rgb(36, 26, 42)), (.66, .44, rgb(246, 206, 96)))
def valley(f): poster(f, (rgb(64, 124, 176), rgb(196, 214, 206)), (rgb(206, 176, 66), rgb(112, 140, 58), rgb(44, 82, 54)), (.24, .26, rgb(246, 232, 160)), 2)
def seaside(f): poster(f, (rgb(120, 186, 214), rgb(214, 240, 240)), (rgb(84, 168, 196), rgb(56, 132, 170), rgb(214, 204, 164)), (.5, .2, rgb(220, 232, 214)), 4)
def busroof(f): metal(f, rgb(214, 92, 76), .05, round_=False); f.dim(f.noise(20, 5) * 2 - .8, .9); [f.line(f.u - f.w * q, 1.3, .7) for q in (.02, .34, .66, .98)]; f.dim(step(.55, .05, f.v / f.h), 1.16); f.lies[:] = .1
def busend(f): metal(f, rgb(150, 76, 70), .05, round_=False)
def glass(f):
    """Panes in a frame of dark metal: what is behind them is dark, and light lies across them."""
    f.fill(rgb(104, 122, 128), .08, 20); f.lay(.35 * step(8, 4, np.abs((f.u + f.v * .8) % 46 - 20)), rgb(160, 176, 178)); x = f.u % (f.w / 2); d = np.minimum(np.minimum(x, f.w / 2 - x), np.minimum(f.v, f.h - f.v)); f.lay(step(5, 4, d), rgb(76, 74, 76)); f.rough[:] = .7; f.foot(.7, .2)
def dumpside(f, colour, seed=0):
    """The side of a dumpster: pressed ribs, two long rails, paint that has been knocked off."""
    metal(f, colour, .14, seed, False); [f.line(f.v - f.h * q, 2., .55).line(f.v - f.h * q + 4, 1.5, 1.4) for q in (.16, .42, .72)]; [f.line(f.u - f.w * q, 2, .66) for q in (.04, .96)]; f.lay(f.rect(f.w * .1, f.h * .5, f.w * .2, f.h * .64), colour * 1.6); f.dim(f.noise(14, 5 + seed, 3, (.6, 2)) * 2 - .8, .74); f.foot(.45, .4); f.rough[:] = .7
def dumpgreen(f): dumpside(f, rgb(72, 106, 83))
def dumpbrown(f): dumpside(f, rgb(102, 75, 64), 1)
def dumpblue(f): dumpside(f, rgb(44, 46, 62), 2)
def dumplid(f): f.fill(rgb(40, 44, 44), .1, 14, (.5, 3)); t = (f.u / f.w * 12) % 1; f.lay(.85 * np.exp(-((t - .5) / .1) ** 2), rgb(158, 166, 158)); f.dim(step(.5, .95, t), .6); f.line(f.u - f.w / 2, 2.5, .3); f.lay(.35 * f.patch(.2, 12, 4, .6), rgb(112, 84, 66)); f.dim(step(8, 0, f.h - f.v), .6); f.lies[:] = .1
def brownlid(f): dumplid(f); f.col = f.col * V(1.3, .96, .88)
def scorched(f, paint, dark=.84):
    """The same paint after a hit: darker, soot that has run up from below and from one corner, rust where it has come off, dents with a light and a dark side."""
    paint(f); f.dim(f.all, dark); q = f.noise(26, 31, 4) + .55 * (f.v / f.h - .5) + .4 * (f.u / f.w - .5); f.lay(.45 * step(.38, .62, q), rgb(46, 36, 30)); f.lay(.84 * step(.6, .78, q), rgb(20, 18, 17)); f.lay(.5 * f.patch(.05, 8, 33, .4), rgb(122, 76, 50))
    for x, y, r in ((.28, .46, .1), (.66, .34, .13), (.84, .62, .08)): a, b = (f.u - f.w * x) / (f.w * r), (f.v - f.h * y) / (f.h * r * 1.5); d = np.hypot(a, b); f.dim(step(1., .2, d) * step(.3, -.6, b), .55); f.dim(step(1., .4, d) * step(-.1, .7, b), 1.35)
def hitgreen(f): scorched(f, dumpgreen)
def hitbrown(f): scorched(f, dumpbrown)
def hitblue(f): scorched(f, dumpblue, .86)
def hitlid(f): scorched(f, dumplid)
def hitbrownlid(f): scorched(f, brownlid, .9)
RED_BROWN, PALE = rgb(112, 62, 56), rgb(196, 190, 174)
def tollfront(f, n=3, bright=True):
    """A side of a toll booth: windows in a pale frame over panels of red-brown board, of which the left one is bright red."""
    f.fill(PALE, .06, 14); W, H = f.w, f.h; f.lay(f.rect(-5, -5, W + 5, H * .1), RED_BROWN)
    for i in range(n):
        x0, x1 = W * (i + .07) / n + 2, W * (i + .93) / n - 2; pane = f.rect(x0, H * .15, x1, H * .56); f.lay(pane, rgb(112, 106, 92)); f.lay(.55 * pane * step(.3, 0, f.v / H), rgb(150, 146, 130)); f.lay(.4 * pane * step(6, 3, np.abs((f.u + f.v * .8) % 58 - 26)), rgb(186, 184, 170)); f.lay(.8 * f.rect(x0 + 5, H * .42, x1 - 5, H * .47), rgb(70, 60, 52)); f.line(f.v - H * .15 + 99 * (1 - pane), 1.6, .5)
        c = rgb(206, 40, 30) if bright and i == 0 else RED_BROWN * 1.06; f.lay(f.rect(x0, H * .64, x1, H * .97), c); f.line(f.v - H * .64 + 99 * (1 - f.rect(x0, 0, x1, H)), 1.5, .6)
    f.line(f.v - H * .11, 1.8, .5); f.dim(f.noise(18, 5, 3, (.5, 2)) * 2 - .85, .82); f.foot(.66, .15)
def tollside(f): tollfront(f, 1, False)
def tollroof(f): f.fill(RED_BROWN, .09, 16); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.line(d - 4, 1.5, .62); f.line(d - 6.5, 1.3, 1.25); f.dim(f.noise(14, 4) * 2 - .8, .82); f.lies[:] = .1
def olive(f): metal(f, rgb(142, 134, 84), .2, round_=False); [f.line(f.v - f.h * q, 2., .5).line(f.v - f.h * q + 4, 1.5, 1.3) for q in (.16, .42, .72)]; f.lay(.75 * f.patch(.3, 18, 4, .7), rgb(44, 38, 30)); f.foot(.5, .4)
def rusted(f): metal(f, rgb(150, 104, 80), .3, round_=False); f.lay(.8 * f.patch(.35, 16, 4, .6), rgb(36, 32, 30)); [f.line(f.u - f.w * q, 2., .5) for q in (.2, .4, .6, .8)]; f.foot(.5, .3)
def burnt(f): metal(f, rgb(46, 46, 46), .1, round_=False); f.lay(.7 * f.patch(.4, 15, 4, .6), rgb(20, 18, 17)); f.lay(.5 * f.patch(.16, 9, 5, .5), rgb(104, 70, 48)); [f.line(f.v - f.h * q, 2., .5) for q in (.16, .42, .72)]
def slats(f): who, edge = wood(f, [rgb(186, 132, 102), rgb(200, 146, 114), rgb(170, 118, 90)], f.h / 5, 3, rgb(60, 40, 30)); f.lies[:] = .8
def boothglass(f):
    """A telephone box in America: a red frame, two dark panes, a telephone behind them."""
    f.fill(rgb(104, 112, 120), .1, 16); f.lay(.3 * step(6, 3, np.abs((f.u + f.v * .7) % 50 - 22)), rgb(160, 172, 176)); f.lay(f.rect(f.w * .36, f.h * .42, f.w * .64, f.h * .6), rgb(34, 34, 38)); f.lay(f.rect(f.w * .42, f.h * .45, f.w * .5, f.h * .5), rgb(150, 150, 150)); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.lay(step(7, 6, d), rgb(156, 48, 50)); f.lay(f.rect(f.w * .47, 0, f.w * .53, f.h), rgb(120, 44, 46)); f.foot(.6, .15)
def boothband(f): f.fill(rgb(38, 76, 160), .06, 14); f.line(f.v - f.h * .15, 1.5, 1.5); f.line(f.v - f.h * .85, 1.5, .6); f.glow = f.col * .7
def boothroof(f): r = np.hypot(f.u / f.w - .5, f.v / f.h - .5) * 2; f.fill(rgb(206, 88, 84), .05, 16); f.lay(.7 * step(1., .1, r), rgb(252, 224, 214)); f.glow = f.col * (.5 * step(1.1, .2, r))[..., None]; f.lies[:] = .6
def asianbooth(f):
    """A telephone box in China: white, with a red panel low down and a window."""
    f.fill(rgb(206, 200, 198), .05, 14); f.lay(f.rect(f.w * .14, f.h * .54, f.w * .86, f.h * .95), rgb(190, 54, 46)); f.lay(f.rect(f.w * .16, f.h * .08, f.w * .84, f.h * .46), rgb(186, 198, 202)); f.lay(.4 * f.rect(f.w * .16, f.h * .08, f.w * .84, f.h * .46) * step(6, 3, np.abs((f.u + f.v) % 44 - 20)), rgb(190, 200, 200)); d = np.minimum(f.u, f.w - f.u); f.line(d - 5, 1.4, .7); f.foot(.66, .15)
def asianroof(f): f.fill(rgb(112, 70, 66), .14, 10); t = (f.u / f.w * 9) % 1; f.dim(f.all, .7 + .5 * np.sin(np.pi * t)); [f.line(f.v - f.h * q, 1.5, .6) for q in (.25, .5, .75)]; f.lies[:] = .8
def redbox(f, colour=rgb(162, 34, 42)):
    """An old telephone box: a red frame round twelve small panes, a pale sign without a word above them."""
    f.fill(colour, .06, 16); f.lay(f.rect(f.w * .14, f.h * .05, f.w * .86, f.h * .13), rgb(214, 208, 190)); x, y = (f.u / f.w - .2) / .6, (f.v / f.h - .18) / .62; inside = (x > 0) & (x < 1) & (y > 0) & (y < 1); pane = inside & (np.abs((x * 3) % 1 - .5) < .42) & (np.abs((y * 5) % 1 - .5) < .42); f.lay(1. * pane, rgb(50, 58, 64)); f.lay(.3 * pane * step(6, 3, np.abs((f.u + f.v) % 40 - 18)), rgb(190, 200, 200)); f.line(np.minimum(f.u, f.w - f.u) - 4, 1.3, .6); f.foot(.6, .15); f.glow = pane[..., None] * rgb(200, 170, 110)
def yellowbox(f): redbox(f, rgb(176, 168, 44))
def vending(f):
    """The lit front of a machine: rows of bottles and bags behind glass, a narrow panel for coins."""
    f.fill(rgb(66, 72, 108), .06, 16); m = f.rect(f.w * .08, f.h * .06, f.w * .72, f.h * .74); f.lay(m, rgb(34, 38, 60)); g = np.random.default_rng(4); shine = np.zeros((f.h, f.w, 3))
    for r in range(5):
        y = f.h * (.1 + .128 * r)
        for k in range(7): x = f.w * (.11 + .087 * k); c = rgb(*[(196, 62, 50), (214, 180, 80), (80, 140, 190), (196, 196, 200), (90, 160, 90), (206, 120, 54)][g.integers(6)]) * g.uniform(.6, 1.); b = f.rect(x, y, x + f.w * .06, y + f.h * .095, .8, 2); f.lay(b, c); shine += b[..., None] * c
        f.line(f.v - y - f.h * .105 + 99 * (1 - m), 1.2, 2.4)
    f.lay(f.rect(f.w * .8, f.h * .3, f.w * .92, f.h * .36), rgb(190, 60, 50)); f.lay(f.rect(f.w * .8, f.h * .4, f.w * .92, f.h * .52), rgb(150, 152, 160)); f.lay(f.rect(f.w * .14, f.h * .8, f.w * .66, f.h * .9), rgb(16, 16, 22)); f.glow = shine * .8; f.foot(.7, .1); f.rough[:] = .5
def navy(f): metal(f, rgb(62, 70, 94), .03, round_=False); f.line(f.v - f.h * .1, 2, .6); f.line(np.minimum(f.u, f.w - f.u) - 4, 1.5, 1.2); f.lies[:] = .6
def teal(f): metal(f, rgb(54, 94, 108), .05, round_=False); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.line(d - 10, 2.6, .25); f.line(d - 14, 1.5, 1.3); f.lies[:] = .1
def panes(f):
    """Panels of white glass in a frame, and the slats of a seat below them."""
    f.fill(rgb(196, 198, 198), .05, 18); [f.line(f.u - f.w * i / 3, 1.8, .7) for i in range(4)]; [f.line(f.v - f.h * q, 1.8, .7) for q in (0, .33)]; low = f.v > f.h * .6; f.lay(low * 1., np.where(((f.v / 9) % 1 < .62)[..., None], rgb(52, 112, 118), rgb(206, 212, 208))); d = np.minimum(f.u, f.w - f.u); f.lay(step(6, 5, d), rgb(48, 92, 104)); f.glow = ((1 - low) * .35)[..., None] * f.col; f.foot(.7, .15)
def bin(f): f.fill(rgb(248, 238, 224), .07, 12, (.3, 3)); t = (f.u / f.w * 16) % 1; f.dim(f.all, .74 + .4 * np.sin(np.pi * t)); [f.line(f.v - f.h * q, 2, .6).line(f.v - f.h * q + 3, 1.4, 1.25) for q in (.1, .55)]; f.lay(.5 * f.patch(.12, 9, 4, .5, (.5, 2)), rgb(124, 84, 66)); f.foot(.55, .25); f.rough[:] = .7
def letterbox(f): metal(f, rgb(178, 36, 30), .02); f.lay(f.rect(f.w * .36, f.h * .2, f.w * .64, f.h * .25), rgb(24, 18, 18)); f.line(f.v - f.h * .28, 1.4, 1.4); f.lay(f.rect(f.w * .42, f.h * .4, f.w * .58, f.h * .52), rgb(214, 208, 196)); [f.line(f.v - f.h * q, 1.8, .6) for q in (.08, .86)]; f.foot(.55, .12)
def stripes(f): f.lay(f.all, np.where((((f.u + f.v) / 15) % 2 < 1)[..., None], rgb(214, 112, 40), rgb(228, 224, 214))); f.dim(f.noise(10, 3) * 2 - .85, .84); f.lay(.4 * f.patch(.1, 7, 4), rgb(120, 96, 80))
def redstripes(f): f.lay(f.all, np.where((((f.u + f.v * .8) / 13) % 2 < 1)[..., None], rgb(196, 36, 34), rgb(228, 226, 220))); f.dim(f.noise(10, 3) * 2 - .9, .86); f.dim(np.abs(f.v / f.h - .5) * 2, .8)
def cone(f): f.fill(rgb(206, 72, 32), .06, 10); [f.lay(f.rect(-5, f.h * a, f.w + 5, f.h * c), rgb(232, 228, 222)) for a, c in ((.2, .36), (.48, .6))]; f.dim(np.abs(f.u / f.w - .5) * 2, .76); f.foot(.6, .2); f.lies[:] = .1
def crowdbar(f):
    """A barrier for a crowd: a frame of tubes and upright bars, one sees through between them."""
    f.fill(rgb(132, 140, 150), .08, 12); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); t = (f.u / f.w * 15) % 1; bar = np.abs(t - .5) * f.w / 15; keep = (d < 5.5) | (bar < 2.6); f.dim(np.abs(bar - 1.) / 2 * (d > 5.5), .7); f.line(d - 5, 1.2, .6); f.hole = 1. * ~keep; f.rough[:] = .5
def bike(f):
    """A bicycle from its side: two wheels with their spokes, a red frame, saddle and handlebar."""
    f.hole[:] = 1; W, H = f.w, f.h; f.col[:] = rgb(40, 38, 38); keep = np.zeros((H, W)); R = H * .29
    def seg(a, c, w, colour):
        nonlocal keep
        a, c = V(*a) * (W, H), V(*c) * (W, H); d = c - a; t = np.clip(((f.u - a[0]) * d[0] + (f.v - a[1]) * d[1]) / (d @ d), 0, 1); m = step(w + .5, w - .5, np.hypot(f.u - a[0] - t * d[0], f.v - a[1] - t * d[1])); keep = np.maximum(keep, m); f.lay(m, np.array(colour))
    for c in (.2, .8): x, y = f.u - W * c, f.v - H * .7; r = np.hypot(x, y); ring = step(2.9, 1.9, np.abs(r - R + 2)); spoke = step(1.1, .5, np.abs(np.sin(np.arctan2(y, x) * 5)) * r / 5) * (r < R); f.lay(spoke * .9, rgb(120, 120, 120)); f.lay(ring, rgb(34, 32, 32)); keep = np.maximum(keep, np.maximum(ring, spoke * .9))
    red_ = rgb(172, 36, 34); [seg(a, c, 2.1, red_) for a, c in (((.2, .7), (.38, .34)), ((.2, .7), (.48, .7)), ((.38, .34), (.48, .7)), ((.38, .34), (.7, .32)), ((.48, .7), (.7, .32)), ((.8, .7), (.68, .2)))]; seg((.36, .24), (.38, .34), 1.8, rgb(60, 58, 58)); seg((.31, .22), (.42, .22), 2.6, rgb(36, 32, 32)); seg((.68, .2), (.62, .13), 1.9, rgb(150, 150, 150)); seg((.62, .13), (.74, .12), 1.9, rgb(44, 42, 42)); f.hole = 1 - keep
def rack(f): f.fill(rgb(120, 122, 124), .08, 12); t = np.abs((f.u / f.w * 12) % 1 - .5) * f.w / 12; keep = (f.v < 7) | (f.v > f.h - 7) | (t < 2.4); f.dim(t / 2.4 * (f.v > 7), .7); f.hole = 1. * ~keep
def papers(f):
    """Newspapers, leaflets and a few cans that the wind has strewn over a street."""
    f.hole[:] = 1; g = np.random.default_rng(6)
    for i in range(22):
        x, y, a, w, h = g.uniform(8, f.w - 8), g.uniform(8, f.h - 8), g.uniform(0, 3.14), g.uniform(3.5, 9), g.uniform(3, 6.5); p, q = (f.u - x) * np.cos(a) + (f.v - y) * np.sin(a), -(f.u - x) * np.sin(a) + (f.v - y) * np.cos(a); m = step(.6, -.6, np.maximum(np.abs(p) - w, np.abs(q) - h)); c = [rgb(176, 168, 150), rgb(150, 142, 124), rgb(190, 184, 172), rgb(140, 80, 66), rgb(92, 106, 120)][g.integers(5)] * g.uniform(.8, 1.05); f.lay(m, c); f.lay(.35 * m * step(.3, 0, np.abs(np.sin(q * 1.7))), rgb(90, 88, 88)); f.hole *= 1 - (m > .5)
def garbage(f):
    """A heap of rubbish: bags, boards, tins, rags, black between them."""
    f.fill(rgb(40, 38, 36), .25, 7); g = np.random.default_rng(8)
    for i in range(130):
        x, y, a, w, h = g.uniform(8, f.w - 8), g.uniform(8, f.h - 8), g.uniform(0, 3.14), g.uniform(3, 11), g.uniform(2, 7); p, q = (f.u - x) * np.cos(a) + (f.v - y) * np.sin(a), -(f.u - x) * np.sin(a) + (f.v - y) * np.cos(a); k = g.integers(3); e = np.maximum(np.abs(p) / w, np.abs(q) / h) if k else np.hypot(p / w, q / h); m = step(1.06, .94, e); c = [rgb(84, 90, 104), rgb(120, 100, 80), rgb(104, 104, 104), rgb(150, 142, 128), rgb(96, 62, 50), rgb(60, 64, 62)][g.integers(6)] * g.uniform(.7, 1.15); f.lay(.6 * step(1.35, 1, np.hypot(p / w, (q - 1.5) / h)), rgb(18, 16, 15)); f.lay(m, c * (1.1 - .3 * np.clip(q / h, -1, 1))[..., None])
    r = np.maximum(np.abs(f.u / f.w - .5), np.abs(f.v / f.h - .5)) * 2; f.hole = 1. * (r + .7 * (f.noise(11, 5, 3) - .5) > .88); f.lies[:] = .1
def manhole(f): r = np.hypot(f.u - f.w / 2, f.v - f.h / 2) / (f.w / 2); f.fill(rgb(98, 82, 68), .12, 8); f.lay(.7 * step(.1, .3, np.sin(f.u * .8) * np.sin(f.v * .8)) * (r < .74), rgb(50, 42, 36)); f.line((r - .8) * 30, 1.3, .4); f.line((r - .93) * 30, 1.2, .5); f.hole = 1. * (r > .99); f.rough[:] = .6
def bars(f): x, y = np.abs(f.u % 32 - 16), np.abs(f.v % 32 - 16); keep = (x > 13) | (y > 13); f.fill(rgb(122, 74, 54), .14, 9); f.dim(np.maximum(x, y) > 15, .8); f.hole = 1. * ~keep
def roundabout(f): r, a = np.hypot(f.u - f.w / 2, f.v - f.h / 2) / (f.w / 2), np.arctan2(f.v - f.h / 2, f.u - f.w / 2); f.fill(rgb(126, 84, 66), .1, 10); f.lay(.7 * (((a / np.pi * 3) % 1) < .5), rgb(92, 52, 42)); f.line((r - .9) * 40, 2, .6); f.line(np.sin(a * 3) * r * 30, 1.2, .5); f.hole = 1. * (r > .99)
def slide(f): f.fill(rgb(186, 176, 50), .08, 12, (3, .6)); f.dim(np.exp(-((np.minimum(f.v, f.h - f.v) - 5) / 2) ** 2), .6); f.lies[:] = .5
def brickred(f): f.fill(rgb(150, 30, 34), .1, 20, (.5, 3)); d = np.minimum(f.u, f.w - f.u); f.line(d - 7, 1.4, 1.5); y = f.v / f.h; [f.lay(.9 * step(1.5, .7, np.abs(np.abs(f.u - f.w / 2) + np.abs(f.v - f.h * q) * .8 - 13)), rgb(212, 166, 72)) for q in (.2, .4, .6, .8)]; f.dim(f.noise(12, 4, 3, (.5, 4)) * 2 - .8, .76); f.lay(step(6, 5, f.v), rgb(190, 150, 66))          # a banner for a feast
def nightblue(f): f.fill(rgb(40, 42, 54), .1, 16, (.5, 3)); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.line(d - 5, 1.4, 1.9); [f.lay(.8 * f.rect(f.w * .25, f.h * q, f.w * .75, f.h * q + 4), rgb(150, 152, 160)) for q in (.3, .46, .62)]; f.dim(f.noise(12, 4, 3, (.5, 4)) * 2 - .8, .74)
def embers(f): f.fill(rgb(66, 50, 44), .25, 7); f.lay(.8 * f.patch(.3, 8, 3, .4), rgb(132, 112, 100)); f.lay(.85 * f.patch(.18, 7, 4, .3), rgb(206, 84, 32)); f.glow = (f.patch(.18, 7, 4, .3))[..., None] * rgb(255, 120, 40)
def gravel(f): who, edge = f.stones(7, 5); f.fill(rgb(122, 92, 62), .18, 10); f.lay(.8 * (who > .6) * step(.3, 1.3, edge), rgb(160, 126, 88)); f.lay(.7 * (who < .25) * step(.3, 1.3, edge), rgb(80, 58, 40)); f.lay(.5 * step(1., .2, edge), rgb(50, 36, 26)); f.lies[:] = .6
def grating(f): x, y = np.abs(f.u / f.w * 6 % 1 - .5) * f.w / 6, np.abs(f.v / f.h * 6 % 1 - .5) * f.h / 6; keep = (x < 2.6) | (y < 2.6); f.fill(rgb(112, 92, 66), .18, 8); f.lay(1. * ~keep, rgb(14, 11, 10)); f.dim(((x < 2.6) & (x > 1.4)) | ((y < 2.6) & (y > 1.4)), .6); f.lies[:] = .1
def oak(f): wood(f, [rgb(122, 90, 64), rgb(136, 102, 72), rgb(108, 78, 54)], 13); f.foot(.6, .3); f.lies[:] = .6

FIELDS = packed({}, 0, 1024, black=(24, 128), grey=(24, 128), white=(24, 128), yellow=(24, 128), rusty=(24, 128), green=(32, 64), timber=(24, 128), bamboo=(16, 128), concrete=(64, 64), red=(64, 48), dark=(16, 16), steel=(64, 48), lamp=(32, 32), flame=(32, 32), signal=(32, 80), plate=(48, 48), octagon=(64, 64), triangle=(64, 56), nostop=(64, 64), board=(96, 40), bluearrow=(80, 32), redarrow=(64, 32), whitesign=(56, 56),
                highway=(176, 64), darkboard=(192, 88), sunset=(224, 96), valley=(224, 96), seaside=(160, 80), busroof=(192, 80), busend=(64, 48), glass=(160, 112), dumpgreen=(176, 88), dumpbrown=(176, 88), dumpblue=(176, 88), dumplid=(176, 112), brownlid=(176, 112), burnt=(176, 88), slats=(160, 48), boothglass=(96, 160), boothband=(96, 24), boothroof=(80, 80), asianbooth=(80, 160), asianroof=(96, 40), redbox=(72, 128), yellowbox=(72, 128),
                vending=(112, 192), navy=(80, 160), teal=(128, 96), panes=(144, 112), bin=(128, 80), letterbox=(128, 96), stripes=(128, 40), redstripes=(192, 20), cone=(64, 72), crowdbar=(224, 80), bike=(160, 96), rack=(144, 48), papers=(192, 160), garbage=(192, 160), manhole=(72, 72), bars=(96, 96), roundabout=(96, 96), slide=(128, 32), brickred=(72, 160), nightblue=(72, 112), embers=(64, 64), gravel=(160, 112), grating=(128, 128), oak=(192, 56), olive=(160, 80), rusted=(160, 48), hitgreen=(176, 88), hitbrown=(176, 88), hitblue=(176, 88), hitlid=(176, 112), hitbrownlid=(176, 112), tollfront=(176, 144), tollside=(112, 144), tollroof=(112, 80))
PAGE = Page('street', 1024, FIELDS, {n: globals()[n] for n in FIELDS}, holes=('octagon', 'triangle', 'nostop', 'crowdbar', 'bike', 'rack', 'papers', 'garbage', 'manhole', 'bars', 'roundabout'))
SHINES = dict(shines=True)


# ---------------------------------------------------------------- what they are made of
def post(b, p, q, r, field='grey', cols=6, r1=None): b.rod(p, q, r, field, cols, r1, whole=True)
def block(b, x, y, z, size, side, top=None, turn=0, **k):
    with b.placed(x, y, z, ('z', turn)): b.box(size, side, top, whole=True, lid=dict(whole=True), **k)
def sign(b, x, z, w, h, field, back='plate', y=-.3, face=None, turn=0):
    """A plate that looks towards us (-y), its middle at x and z; its back is bare metal of the same shape."""
    with b.placed(0, 0, 0, ('z', turn)):
        n = face or 4; a = np.radians(np.arange(n) * 360 / n + (45 if n == 4 else 180 / n)); k = 1 / np.cos(np.pi / n); P = [(x + np.cos(t) * k * w / 2, y, z + np.sin(t) * k * h / 2) for t in a] if n != 3 else [(x - w / 2, y, z + h / 2), (x, y, z - h / 2), (x + w / 2, y, z + h / 2)]
        b.face(P, field, whole=True); b.face([(p, q + .12, r) for p, q, r in P[::-1]], back, whole=True)
def hood(b, x, y, z, a, c, h, field='grey', turn=0):
    """The head of a street lamp: a flat case, light below it."""
    with b.placed(x, y, z, ('z', turn)): b.box((a, c, h), field, taper=(.8, .6), whole=True); b.face([(-a * .42, c * .4, -.02), (a * .42, c * .4, -.02), (a * .42, -c * .4, -.02), (-a * .42, -c * .4, -.02)], 'lamp')
def light(b, x, y, z, turn=0):
    """A traffic light, 3.8 high, seen from both sides of the road."""
    with b.placed(x, y, z, ('z', turn)): b.box((1.5, 1.3, 3.9), ['signal', 'yellow', 'signal', 'yellow'], 'yellow', 'yellow', whole=True); [b.face([(-.75 * -s, s * .65, h), (.75 * -s, s * .65, h), (.6 * -s, s * 1.15, h - .25), (-.6 * -s, s * 1.15, h - .25)][::-1], 'yellow', both=True) for h in (1.25, 2.55, 3.85) for s in (-1, 1)]

# ---------------------------------------------------------------- lamps
def chinese_lamp(b, hurt=False):
    """A tall wooden post with a bent arm of metal. Hit, the post has broken over in its middle."""
    top = V(0, 0, 38.6) if not hurt else V(7.2, 0, 37.); mid = V(0, 0, 19.); post(b, (0, 0, 0), mid, 1.1, 'rusty', 6, 1.); post(b, mid, top, 1., 'rusty', 6, .8); e = top + V(-.4 * hurt, 0, -2.); [post(b, e + p, e + q, .3, 'grey', 4) for p, q in zip(((0, -.8, 0), (0, -5.5, 2.2), (0, -9.5, 1.4)), ((0, -5.5, 2.2), (0, -9.5, 1.4), (0, -12., -.2)))]; hood(b, *(e + (0, -12.8, -1.2)), 1.9, 3.6, 1.3, 'grey'); return SHINES
def old_lamp(b):
    """A cast iron lamp of the old town, with a lantern of six panes."""
    b.lathe([(1.35, 0), (1.35, 1.2), (.95, 2.), (1.1, 4.6), (.55, 5.4), (.42, 17.8), (.8, 18.4)], 6, 'black', round_=40); b.lathe([(.75, 18.3), (1.15, 20.6)], 4, 'lamp', start=45, round_=10); b.lathe([(1.5, 20.5), (.9, 21.4), (.25, 21.8), (.05, 22.5)], 4, 'black', start=45, round_=10); [b.rod((x * .53, y * .53, 18.3), (x * .81, y * .81, 20.6), .1, 'black', 3) for x in (-1, 1) for y in (-1, 1)]; return SHINES
def torch_lamp(b):
    """A pale iron lamp with a flame of glass."""
    b.lathe([(1.4, 0), (.9, 1.4), (.5, 3.), (.42, 9.8), (.85, 10.1), (.42, 10.5), (.4, 13.4), (1.2, 14.), (1.1, 14.5)], 6, 'white', 'white', round_=40); b.lathe([(.5, 14.4), (1.2, 15.8), (.7, 17.2), (.02, 18.4)], 6, 'flame', round_=80); return dict(shines=True, without=['PMLAMP01'])
def motorway_lamp(b):
    """A tall thin mast that bends over the road."""
    P = [(0, 0, 0), (0, 0, 34), (-1.2, 0, 42.), (-5., 0, 48.6), (-11., 0, 52.2), (-17.5, 0, 52.8)]; [post(b, p, q, .55 - .05 * i, 'grey', 5, .5 - .05 * i) for i, (p, q) in enumerate(zip(P, P[1:]))]; hood(b, -19.2, 0, 52.2, 4.6, 1.9, .8, 'grey'); return SHINES
def street_lamp(b):
    """A pale mast with a double arm."""
    b.lathe([(1.5, 0), (.55, 3.2), (.45, 24.4)], 6, 'white', 'white', round_=40); post(b, (0, 0, 23.), (6., 0, 24.), .25, 'white', 4); post(b, (6., 0, 24.), (11., 0, 22.9), .25, 'white', 4); post(b, (0, 0, 19.6), (10.2, 0, 22.5), .22, 'white', 4); hood(b, 11.8, 0, 22.2, 4.2, 2., .9, 'white'); return SHINES
def wooden_lamp(b): post(b, (0, 0, 0), (0, 0, 30.4), .75, 'rusty', 6, .6); post(b, (0, 0, 27.2), (0, 11.2, 27.2), .18, 'grey', 4); post(b, (0, 0, 30.), (0, 11., 27.4), .1, 'black', 3); hood(b, 0, 11.2, 25.6, 1.8, 1.8, 1.5, 'grey'); return SHINES
def telegraph(b):
    """A telegraph pole with two cross arms and their insulators, and a small lamp on an arm."""
    post(b, (0, 0, 0), (0, 0, 39), .85, 'timber', 6, .6)
    for z in (34.6, 37.6): block(b, 0, -.7, z, (10.4, .7, .8), 'timber'); [block(b, x, -.7, z + .8, (.5, .5, .9), 'white') for x in (-4.6, -2.4, 2.4, 4.6)]
    post(b, (0, 0, 20.6), (-14.4, 0, 20.9), .2, 'grey', 4); post(b, (0, 0, 25.4), (-14., 0, 21.2), .09, 'black', 3); hood(b, -15., 0, 19.4, 2.2, 2.2, 1.5, 'grey'); return SHINES

# ---------------------------------------------------------------- traffic
def over_road(b, field, foot):
    """A traffic light that hangs from a long arm over the road."""
    block(b, 0, 0, 0, (foot, foot, 5.4), field, field, taper=.6) if foot > 2.5 else post(b, (0, 0, 0), (0, 0, 8.4), .95, field); post(b, (0, 0, 5), (0, 0, 30.2), .6, field, 6, .5); post(b, (0, .6, 29.8), (0, -20.4, 30.), .42, field, 5, .3); post(b, (0, 0, 23.8), (0, -5.6, 29.6), .25, field, 4); light(b, 0, -17.8, 25.2, 90); post(b, (0, -17.8, 29.), (0, -17.8, 29.8), .2, field, 3); return SHINES
def on_post(b): block(b, 0, 0, -.3, (2.3, 2.3, 3.8), 'black', taper=.86); post(b, (0, 0, 3), (0, 0, 22.4), .55, 'black'); light(b, 0, 0, 22.3); return SHINES
def gantry(b):
    """Two blue signs on a beam across the motorway."""
    [post(b, (0, y, -13), (0, y, 37.6), .8, 'grey') for y in (-36.4, 36.4)]; [post(b, (0, -36.4, z), (0, 36.4, z), .35, 'grey', 4) for z in (30.6, 35.6)]; X = np.linspace(-36, 36, 9); [b.rod((0, p, 30.6 if i % 2 else 35.6), (0, q, 35.6 if i % 2 else 30.6), .18, 'grey', 3) for i, (p, q) in enumerate(zip(X, X[1:]))]
    for y in (-14., 14.5): b.face([(.6, y - 11, 29.4), (.6, y + 11, 29.4), (.6, y + 11, 37.8), (.6, y - 11, 37.8)], 'highway', whole=True); b.face([(.4, y + 11, 29.4), (.4, y - 11, 29.4), (.4, y - 11, 37.8), (.4, y + 11, 37.8)], 'plate', whole=True)
def board_sign(b, x, w, z0, z1, field, back, legs, low, leg='black', deep=1.4, lamps=False):
    """A large board on legs that looks along x."""
    [post(b, (x - .4, y, low), (x - .4, y, z0 + .5), .55, leg, 5) for y in legs]; t = deep / 2; a, c = -w / 2, w / 2; b.face([(x + t, a, z0), (x + t, c, z0), (x + t, c, z1), (x + t, a, z1)], field, whole=True); b.face([(x - t, c, z0), (x - t, a, z0), (x - t, a, z1), (x - t, c, z1)], back, whole=True)
    b.face([(x - t, a, z1), (x + t, a, z1), (x + t, c, z1), (x - t, c, z1)], 'steel'); b.face([(x - t, a, z0), (x - t, c, z0), (x + t, c, z0), (x + t, a, z0)], 'steel'); [b.face([(x - t, s * c, z0), (x + t, s * c, z0), (x + t, s * c, z1), (x - t, s * c, z1)][::-s], 'steel') for s in (-1, 1)]
    if lamps: block(b, x + t + .9, 0, z0 - .5, (1.8, w, .4), 'steel')
def signs(b, high, *plates, posts_='grey'):
    """A thin post with plates on it: (x, z, wide, high, field, corners)."""
    post(b, (0, 0, 0), (0, 0, high), .32, posts_, 4)
    for x, z, w, h, f, n in plates: sign(b, x, z, w, h, f, 'plate' if n in (4,) else f, face=n) if n != 0 else sign(b, x, z, w, h, f, f, turn=90)
def barrier(b, gate=True):
    """The red and white bar of a checkpoint on its post, a plate in its middle."""
    b.lathe([(2.3, 0), (1.3, 1.6), (1.15, 9.4)], 4, 'green', 'green', start=45, round_=10); X = np.linspace(3.9, -24.4, 4)
    for p, q in zip(X, X[1:]): [b.face([(s * .35, p if s < 0 else q, 7.), (s * .35, q if s < 0 else p, 7.), (s * .35, q if s < 0 else p, 8.2), (s * .35, p if s < 0 else q, 8.2)], 'redstripes', whole=True) for s in (-1, 1)]; b.face([(-.35, q, 8.2), (.35, q, 8.2), (.35, p, 8.2), (-.35, p, 8.2)], 'redstripes', part=(0, 0, 1, .4))
    for s in (-1, 1): a = np.radians(np.arange(8) * 45 + 22.5); P = [(s * .5, -12.6 + np.cos(t) * 2.7 * s, 7.6 + np.sin(t) * 2.7) for t in a]; b.face(P, 'octagon', whole=True)
    return dict(without=['SIGN'])
def crowd(b): [b.face([(-10.2 * -s, s * .12 - .4, .9), (10.2 * -s, s * .12 - .4, .9), (10.2 * -s, s * .12 - .4, 9.), (-10.2 * -s, s * .12 - .4, 9.)], 'crowdbar', whole=True) for s in (-1, 1)]; [block(b, x, 0, 0, (.7, 2.7, .5), 'steel') for x in (-9.9, 9.9)]; [post(b, (x, -.4, .4), (x, -.4, 9.1), .28, 'grey', 4) for x in (-10.3, 10.3)]
def works(b):
    """A folding board for a building site, striped, with a lamp on it."""
    for s in (-1, 1):
        q = lambda x, z: (x, s * (3.2 - z * .34), z); [b.face([q(x0 * -s, z0), q(x1 * -s, z0), q(x1 * -s, z1), q(x0 * -s, z1)], f, whole=True, both=True) for x0, x1, z0, z1, f in ((-3.2, 3.2, 5.4, 8.2, 'stripes'), (-3.2, 3.2, 2., 3.4, 'stripes'), (-3.2, -2.4, 0, 5.4, 'white'), (2.4, 3.2, 0, 5.4, 'white'))]
    b.lathe([(.9, 8.2), (1.05, 9.2), (.9, 10.4)], 6, 'signal', 'flame', part=(.2, .05, .8, .28)); return dict(without=['YELLOWLIGHT', 'YELLOWLIGHT01'])
def cone_(b): b.box((3.8, 3.8, .5), 'cone', 'cone', parts=[(0, .8, 1, 1)] * 4, lid=dict(part=(0, .66, 1, .9))); b.lathe([(1.35, .5), (.25, 6.1)], 6, 'cone', round_=70)
def railway_sign(b):
    """A signal beside a railway: a box at its foot, a jointed mast, a wheel that hangs from it."""
    block(b, 0, 0, 0, (4.4, 4.4, 1.4), 'concrete', turn=45); block(b, 0, 0, 1.4, (3., 3., 5.8), 'steel', turn=45); post(b, (0, 0, 7), (0, 0, 29.8), .55, 'white'); [b.lathe([(.8, z), (.8, z + .9)], 6, 'black') for z in (12., 19., 25.)]; post(b, (0, 0, 28.6), (5.6, 0, 28.6), .2, 'white', 4); post(b, (0, 0, 24.6), (5.4, 0, 28.4), .1, 'black', 3); post(b, (5.5, 0, 28.6), (5.5, 0, 26.8), .15, 'black', 3); [b.face([(5.5 + np.cos(t) * 1.5 * s, -.1 * s, 25.4 + np.sin(t) * 1.5) for t in np.radians(np.arange(8) * 45)], 'nostop', whole=True) for s in (1, -1)]; return dict(without=['OBJECT01'])
def toll(b):
    """The booth of a toll gate, and beside it the post with its bar."""
    with b.placed(-.4): b.box((13.2, 9.2, 16.2), ['tollfront', 'tollside', 'tollfront', 'tollside'], 'tollroof', whole=True)
    with b.placed(-.4, 0, 15.4): b.box((13.9, 9.9, 1.9), 'tollroof', 'tollroof', taper=.95, parts=[(0, .8, 1, 1)] * 4, lid=dict(whole=True))
    block(b, -15., -2.4, 0, (3.4, 3.4, 5.8), 'white', 'white', taper=(.9, .72)); Y = np.linspace(-1., -21., 3)
    for p, q in zip(Y, Y[1:]): [b.face([(-15 + s * .25, p if s < 0 else q, 5.9), (-15 + s * .25, q if s < 0 else p, 5.9), (-15 + s * .25, q if s < 0 else p, 6.9), (-15 + s * .25, p if s < 0 else q, 6.9)], 'redstripes', whole=True) for s in (-1, 1)]; b.face([(-15.25, q, 6.9), (-14.75, q, 6.9), (-14.75, p, 6.9), (-15.25, p, 6.9)], 'redstripes', part=(0, 0, 1, .4))
def wreckage(gone, *pieces):
    """What is left after a fire: the shell of a car, the bed of a lorry, plates and boxes. gone: the other parts of the game's. pieces: (what, x, y, long, wide, high, turn)."""
    def make(b):
        for what, x, y, a, c, h, t in pieces:
            with b.placed(x, y, 0, ('z', t)):
                if what == 'car': X = V(-a / 2, -a * .3, -a * .16, a * .2, a * .34, a / 2); Z = V(.55, .6, 1, 1, .62, .5) * h; [b.face([(q[0], s * c / 2, .8), (p[0], s * c / 2, .8), (p[0], s * c / 2 * (.84 if p[1] > .9 * h else 1), p[1]), (q[0], s * c / 2 * (.84 if q[1] > .9 * h else 1), q[1])][::s], 'rusted', round_=20) for p, q in zip(zip(X, Z), list(zip(X, Z))[1:]) for s in (-1, 1)]; [b.face([(p[0], -c / 2 * (.84 if p[1] > .9 * h else 1), p[1]), (q[0], -c / 2 * (.84 if q[1] > .9 * h else 1), q[1]), (q[0], c / 2 * (.84 if q[1] > .9 * h else 1), q[1]), (p[0], c / 2 * (.84 if p[1] > .9 * h else 1), p[1])], 'dark' if i in (1, 3) else 'rusted', round_=20) for i, (p, q) in enumerate(zip(zip(X, Z), list(zip(X, Z))[1:]))]; [b.face([(s * a / 2, -c / 2 * s, .8), (s * a / 2, c / 2 * s, .8), (s * a / 2, c / 2 * s, h * .5), (s * a / 2, -c / 2 * s, h * .5)], 'rusted') for s in (-1, 1)]; [b.rod((u, -c / 2 - .1, 1.2), (u, c / 2 + .1, 1.2), 1.3, 'dark', 7) for u in (-a * .32, a * .32)]
                elif what == 'bed': b.box((a, c, 1.2), 'rusted', 'burnt'); [b.face([(-a / 2 * -s, s * c / 2, 1.2), (a / 2 * -s, s * c / 2, 1.2), (a * .46 * -s, s * c / 2, h), (-a * .5 * -s, s * c / 2, h * .7)], 'rusted', whole=True, both=True) for s in (-1, 1)]; b.face([(-a / 2, c / 2, 1.2), (-a / 2, -c / 2, 1.2), (-a / 2, -c / 2, h * .8), (-a / 2, c / 2, h * .9)], 'rusted', both=True)
                else: b.box((a, c, h), what, taper=.9)
        return dict(without=gone)
    return make

# ---------------------------------------------------------------- what people use
def bus_stop(b):
    """A shelter with a bowed red roof, a wall with a poster, glass at both ends, a bench in it."""
    a = np.radians(np.linspace(0, 180, 7)); Y, Z = np.cos(a) * 4.7, 14.2 + np.sin(a) * 3.9; P = np.array([np.c_[np.full(7, x), Y, Z] for x in (-11.3, 11.3)]); b.net(P.transpose(1, 0, 2)[::-1], 'busroof', round_=80); b.net(P.transpose(1, 0, 2) * V(1, .96, 1) - (0, 0, .25), 'busend', round_=80);          # a little below, or both would fight for the same points
    [b.face([(s * 11.2, y * s, z) for y, z in zip(Y[::1], Z)][::1], 'busend', whole=True, both=True) for s in (-1, 1)]
    b.face([(-10.6, -3.9, 1.4), (10.6, -3.9, 1.4), (10.6, -3.9, 14.3), (-10.6, -3.9, 14.3)], 'glass', whole=True); b.face([(10.6, -3.7, 1.4), (-10.6, -3.7, 1.4), (-10.6, -3.7, 14.3), (10.6, -3.7, 14.3)], 'glass', whole=True); b.face([(-7.6, -4., 3.6), (7.6, -4., 3.6), (7.6, -4., 11.4), (-7.6, -4., 11.4)], 'seaside', whole=True); [b.face([(s * 10.6, -3.9 * s, 1.4), (s * 10.6, 1.4 * s, 1.4), (s * 10.6, 1.4 * s, 14.3), (s * 10.6, -3.9 * s, 14.3)], 'glass', part=(0, 0, .5, 1), both=True) for s in (-1, 1)]
    [post(b, (x, y, 0), (x, y, 14.4), .35, 'black', 4) for x in (-10.7, 10.7) for y in (-3.9, 3.9)]; block(b, 0, -1.6, 3.4, (16, 2.6, .5), 'slats')
def chinese_stop(b):
    """A shelter of teal metal with panes of white glass and a seat of slats."""
    block(b, 0, .4, 13.2, (14.2, 11., 1.1), 'steel', 'teal', below='steel'); [block(b, 0, y, 0, (13.6, 1.3, 1.3), 'teal') for y in (4.4,)]; b.face([(6.3, 4.6, 1), (-6.3, 4.6, 1), (-6.3, 4.6, 13.4), (6.3, 4.6, 13.4)], 'panes', part=(0, 0, 1, .6)); b.face([(-6.3, 4.4, 1), (6.3, 4.4, 1), (6.3, 4.4, 13.4), (-6.3, 4.4, 13.4)], 'panes', whole=True); [b.face([(s * 6.3, 0, 1), (s * 6.3, 4.5, 1), (s * 6.3, 4.5, 13.4), (s * 6.3, 0, 13.4)][::s], 'panes', part=(0, 0, .5, .6), both=True) for s in (-1, 1)]
    [post(b, (x, y, 0), (x, y, 13.4), .32, 'black', 4) for x in (-6.5, 6.5) for y in (-.2, 4.5)]; b.face([(-5.8, .2, 4.2), (5.8, .2, 4.2), (5.8, 3.6, 4.2), (-5.8, 3.6, 4.2)], 'panes', part=(.05, .62, .95, 1)); b.face([(-5.8, .2, 3.3), (5.8, .2, 3.3), (5.8, .2, 4.2), (-5.8, .2, 4.2)], 'teal', part=(0, 0, 1, .1)); return SHINES
def bench(b):
    """A park bench of slats on two iron ends."""
    b.face([(-5.9, -1.9, 2.9), (5.9, -1.9, 2.9), (5.9, .9, 2.7), (-5.9, .9, 2.7)], 'slats', part=(0, 0, 1, .6), both=True); b.face([(-5.9, .8, 3.1), (5.9, .8, 3.1), (5.9, 2.1, 6.5), (-5.9, 2.1, 6.5)], 'slats', whole=True, both=True); b.face([(-5.9, -1.9, 2.5), (5.9, -1.9, 2.5), (5.9, -1.9, 2.9), (-5.9, -1.9, 2.9)], 'slats', part=(0, 0, 1, .2))
    for x in (-5.6, 5.6): block(b, x, -.5, 4.5, (1., 3.4, .4), 'slats'); q = [(-2.2, 0), (2.2, 0), (1.6, 2.6), (2.2, 6.3), (1.5, 6.3), (.7, 3.2), (.7, 4.5), (-2.1, 4.5), (-1.7, 2.6)]; [b.take(np.array([[(x, *q[i]) for i in t] for t in ((0, 1, 2), (0, 2, 8), (2, 3, 4), (2, 4, 5), (8, 2, 5), (8, 5, 6), (8, 6, 7))])[:, ::s], np.tile(b.box_of('dark')[0] + 4, (7, 3, 1)), 5) for s in (1, -1)]
def dumpster(b, side, lid, size=(18., 11.6, 9.4, 12.2), hurt=False):
    """A container for rubbish whose two lids fall towards us. size: long, wide, high in front and behind. Hit, its front is pushed in, it leans, and one lid has slipped."""
    a, c, z0, z1 = size; x, y = a / 2, c / 2; lean = .5 * hurt; P = [(-x + .5, -y + .7), (x - .5, -y + .7), (x - .5, y - .5), (-x + .5, y - .5)]; lo = [(p * .97, q, .6) for p, q in P]; hi = [(p - lean, q - .3 * (q < 0), z0 - .4 if q < 0 else z1 - .5) for p, q in P]
    for i in range(1 if hurt else 0, 4): j = (i + 1) % 4; b.face([lo[i], lo[j], hi[j], hi[i]], side, **(dict(part=(0, 0, .6, 1)) if i % 2 else dict(whole=True)))
    if hurt: A, B, C, D = (V(*q) for q in (lo[0], lo[1], hi[1], hi[0])); t = .56; M = (A + D) / 2, (A + D) / 2 * (1 - t) + (B + C) / 2 * t + (0, 1.3, -.2), (B + C) / 2; b.net(np.array([[A, A * (1 - t) + B * t, B], M, [D, D * (1 - t) + C * t + (0, .5, -.3), C]]), side, round_=30)
    for p, q, sunk, slid in [(-x - lean, -.15 - lean, 0., 0.), (.15 - lean, x - lean, -1.2, .7)] if hurt else [(-x, x, 0., 0.)]:
        L = [(p, -y - slid, z0 - .5), (q, -y - slid, z0 - .5 + sunk), (q, y - slid, z1 + sunk * .3), (p, y - slid, z1)]; l, r = (0, 1) if not hurt else (0, .5) if p < -x * .5 else (.5, 1); b.face(L, lid, part=(l, 0, r, 1)); [b.face([(*m[:2], m[2] - .7), (*n[:2], n[2] - .7), n, m], lid, part=(l, .9, r, 1)) for m, n in [(L[i], L[i - 3]) for i in ((0, 1, 2, 3) if not hurt else (0, 3) if p < -x * .5 else (0, 1))]]
    if hurt: b.face([(-x + .4, -y + .4, z0 - 2.), (x - 1., -y + .4, z0 - 2.), (x - 1., y - .6, z1 - 1.), (-x + .4, y - .6, z1 - 1.)], 'dark')          # what one sees between the lids
    [block(b, s * x * .8, 0, 0, (1.2, c * .8, .7), 'dark') for s in (-1, 1)]
def american_booth(b):
    """A telephone box of glass with a lit blue band and a red roof."""
    b.box((7.6, 7.6, 14.2), 'boothglass', whole=True); b.prism(V((-3.95, -3.95), (3.95, -3.95), (3.95, 3.95), (-3.95, 3.95)), 13.2, 15.6, 'boothband', None, whole=True); b.prism(V((-4.1, -4.1), (4.1, -4.1), (4.1, 4.1), (-4.1, 4.1)), 15.5, 17.3, 'red', 'boothroof', top_=V((-3.7, -3.7), (3.7, -3.7), (3.7, 3.7), (-3.7, 3.7)), whole=True, lid=dict(whole=True)); return SHINES
def chinese_booth(b):
    """A white telephone box under a small roof with a point."""
    block(b, 0, 0, 0, (6.9, 6.9, .9), 'concrete'); block(b, 0, 0, .9, (6.1, 6.1, 15.4), 'asianbooth'); P = V((-3.85, -3.85), (3.85, -3.85), (3.85, 3.85), (-3.85, 3.85)); mid = P * .42
    for i in range(4): j = (i + 1) % 4; b.face([(*P[i], 15.9), (*P[j], 15.9), (*mid[j], 18.), (*mid[i], 18.)], 'asianroof', part=(0, .5, 1, 1)); b.face([(*mid[i], 18.), (*mid[j], 18.), (0, 0, 20.1)], 'asianroof', part=(.2, 0, .8, .5))
    b.face([(*p, 15.9) for p in P[::-1]], 'dark')
def old_booth(field):
    def make(b):
        with b.placed(-.1, 1.1): b.box((4.6, 4.4, 8.6), field, whole=True); b.prism(V((-2.35, -2.25), (2.35, -2.25), (2.35, 2.25), (-2.35, 2.25)), 8.6, 9.6, field, field, top_=V((-1.9, -1.8), (1.9, -1.8), (1.9, 1.8), (-1.9, 1.8)), parts=[(0, 0, 1, .05)] * 4, lid=dict(part=(0, .9, 1, 1)))
        return SHINES
    return make
def machine(front, size): return lambda b: (b.box(size, [front, 'navy', 'navy', 'navy'], 'plate', whole=True), SHINES)[1]
def machine_back(b): b.box((6.9, 4.6, 13.8), ['navy', 'navy', 'vending', 'navy'], 'navy', whole=True); return SHINES
def letter_box(b): b.lathe([(2.75, 0), (2.5, .9), (2.5, 7.6), (2.8, 8.4)], 7, 'letterbox', round_=55); b.lathe([(2.8, 8.4), (1.2, 9.), (.01, 9.05)], 7, 'red', round_=70)
def chinese_letters(b): b.lathe([(1.7, 0), (1.5, .6), (1.5, 8.6)], 8, 'letterbox', round_=40); b.lathe([(2.25, 8.5), (1.3, 9.6), (.05, 10.3)], 8, 'yellow', round_=50)
def rubbish_bin(r, h, dented=False, lid='steel'):
    def make(b): b.lathe([(r * .88, 0), (r * .97, h * .5), (r, h)], 8, 'bin', round_=60); b.lathe([(r, h), (r * .9, h)], 8, 'steel'); b.lathe([(r * .9, h), (r * .8, h * .55)], 8, 'bin', part=(0, .4, 1, 1)); w = np.radians(np.arange(8) * 45); b.face(np.c_[np.cos(w) * r * .82, np.sin(w) * r * .82, w * 0 + h * .6], 'garbage', part=(.3, .3, .6, .6))
    return make
def closed_bin(b): b.lathe([(1.08, 0), (1.18, 3.2)], 8, 'bin', round_=60); b.lathe([(1.25, 3.1), (1.2, 3.5), (.5, 3.7)], 8, 'steel', 'steel', round_=40)
def fallen_bin(b): n = 8; w = np.radians(np.arange(n + 1) * 45 + 22); P = np.array([[(x, np.cos(a) * r, r * .98 + np.sin(a) * r) for a in w] for x, r in ((1.75, 1.15), (-1.75, 1.05))]); b.net(P[::-1][:, ::-1], 'bin', round_=60); b.face([(-1.75, np.cos(a) * 1.05, 1.1 + np.sin(a) * 1.05) for a in w[:-1]][::-1], 'steel'); b.face([(1.7, np.cos(a) * 1.1, 1.1 + np.sin(a) * 1.1) for a in w[:-1]], 'dark')
def hydrant(b): b.lathe([(.5, 0), (.42, .3), (.42, 2.5), (.52, 2.6), (.3, 3.2), (.1, 3.5)], 7, 'letterbox', part=(0, .6, 1, .9), round_=40); [b.rod((0, s * .3, 1.9), (0, s * 1.2, 1.9), .28, 'red', 5) for s in (-1, 1)]; [b.face([(np.cos(a) * .28, s * 1.2, 1.9 + np.sin(a) * .28 * -s) for a in np.radians(np.arange(5) * 72)], 'yellow') for s in (-1, 1)]
def meter(b): post(b, (0, 0, 0), (0, 0, 8.), .22, 'grey', 5); b.hull([(x, y, z) for x in (-.5, .5) for y, z in ((-.5, 7.6), (.5, 7.6), (-.85, 9.3), (.85, 9.3), (-.5, 10.6), (.5, 10.6), (0, 11.))], 'black', 30)
def torch(b): post(b, (-.6, 0, 0), (1.1, 0, 15.4), .32, 'bamboo', 5); b.hull([(1.1 + .17 * (z - 15.4) * .6 + np.cos(a) * r, np.sin(a) * r, z) for z, r in ((15.2, .35), (16.2, .85), (18.4, .1)) for a in np.radians(np.arange(5) * 72)], 'bamboo', 50)
def banner(b, x0, x1, z0, z1, field, high, arm=None):
    """Cloth on a post; it hangs in soft folds."""
    post(b, (0 if arm else x0 - .3, 0, 0), (0 if arm else x0 - .3, 0, high), .32, 'grey' if arm else 'timber', 5)
    if arm: post(b, (-arm, 0, z1), (arm, 0, z1), .18, 'yellow', 4); [b.rod((s * arm, 0, z1), (s * arm, 0, z1 - 5.5), .12, 'yellow', 3) for s in (-1, 1)]
    X = np.linspace(x0, x1, 4); b.net(np.array([np.c_[X, V(-.45, -.15, -.5, -.2) * k, np.full(4, z)] for z, k in ((z0, 1.5), ((z0 + z1) / 2, .6), (z1, 1))]), field, both=True, round_=80)

# ---------------------------------------------------------------- what lies about, and a playground
def flat(field, size, part=(0, 0, 1, 1), z=.35, turn=0): return lambda b: (b.face([(-size / 2, -size / 2, z), (size / 2, -size / 2, z), (size / 2, size / 2, z), (-size / 2, size / 2, z)], field, part=part, turn=turn), None)[1]
def heap(b): X = np.linspace(-7.5, 7.5, 4); H = V((.1, .2, .2, .1), (.3, 2.2, 3., .4), (.2, 2.8, 1.8, .3), (.1, .3, .2, .1)); b.net(np.dstack([*np.meshgrid(X, X), H]), 'garbage', round_=60)
def burning(b):
    """A burnt container among rubbish, its lid beside it. The fire is the game's own."""
    X, Y = np.linspace(-17.5, 17.5, 4), np.linspace(-13., 13., 4); H = V((.1, .2, .3, .1), (.2, .6, .9, .3), (.3, .7, .5, .2), (.1, .2, .2, .1)); b.net(np.dstack([*np.meshgrid(X, Y), H]), 'garbage', round_=80); q = V((-6.8, -4.2), (6.8, -4.2), (6.8, 6.6), (-6.8, 6.6)); b.prism(q, 0, 9.2, 'olive', None, whole=True); b.face([(*p, 7.4) for p in q * .98], 'embers', whole=True); b.prism(q * V(1.04, 1.04), 8.9, 9.7, 'olive', None, parts=[(0, 0, 1, .12)] * 4); b.face([(-7, 6.8, 9.2), (-7, 6.8, 9.6), (7, 6.8, 12.), (7, 6.8, 9.2)][::-1], 'burnt', part=(0, 0, 1, .2), both=True)
    with b.placed(-12.2, -6.6, .8, ('x', 4), ('z', 24)): b.box((9., 11., .7), 'burnt', 'dumplid', lid=dict(whole=True))
    return dict(shines=True, without=['OBJECT01'])
def swing(b):
    """Two swings in a frame like a tent."""
    for x in (-6, 6): [post(b, (x, s * 5., 0), (x, 0, 13.8), .36, 'grey', 3) for s in (-1, 1)]; post(b, (x, -3.4, 4.4), (x, 3.4, 4.4), .22, 'grey', 3)
    post(b, (-6.3, 0, 13.7), (6.3, 0, 13.7), .36, 'grey', 4)
    for x, a in ((-2.9, 1.2), (2.7, -.6)): [post(b, (x + s, 0, 13.6), (x + s, a, 3.2), .09, 'black', 3) for s in (-1.1, 1.1)]; b.face([(x - 1.4, a - .6, 3.2), (x + 1.4, a - .6, 3.2), (x + 1.4, a + .6, 3.2), (x - 1.4, a + .6, 3.2)], 'red', both=True)
    return dict(without=['SWING', 'SWING01'])
def chute(b):
    """A slide with its ladder."""
    for y in (-2., 2.): post(b, (4.8, y, 0), (0, y, 13.6), .3, 'grey', 3); post(b, (-3.6, y, 0), (0, y, 13.6), .3, 'grey', 3)
    b.face([(4.6, -2., .6), (4.6, 2., .6), (1.2, 2., 10.4), (1.2, -2., 10.4)], 'rack', turn=90, whole=True, both=True)          # the rungs
    P = [(.9, 10.8), (-.6, 10.6), (-9.2, 1.5), (-10.9, 1.1)]; b.net(np.array([[(x, 1.7, z) for x, z in P], [(x, -1.7, z) for x, z in P]]), 'slide', both=True, round_=60); [b.net(np.array([[(x, s * 1.7, z) for x, z in P], [(x, s * 1.9, z + 1.1) for x, z in P]]), 'slide', (0, .7, 1, 1), both=True) for s in (-1, 1)]
def playground(b):
    """Swings, a cube to climb on, a slide and a roundabout."""
    with b.placed(-12.4, 13.6, 0, ('z', 14), size=1.06): swing(b)
    with b.placed(15.4, 14.2, 0, ('z', -32)): P = [(-5.2, -5.2), (5.2, -5.2), (5.2, 5.2), (-5.2, 5.2)]; [b.face([(*p, 0), (*q, 0), (*q, 9.6), (*p, 9.6)], 'bars', whole=True, both=True) for p, q in zip(P, P[1:] + P[:1])]; [b.face([(*p, z) for p in P], 'bars', whole=True, both=True) for z in (4.8, 9.6)]
    with b.placed(15.2, -4.6, 0, ('z', 22)): chute(b)
    w = np.radians(np.arange(10) * 36)
    with b.placed(-9.4, -10.4): b.lathe([(6.4, 1.3), (6.5, 1.9)], 10, 'rusty'); b.face(np.c_[np.cos(w) * 6.5, np.sin(w) * 6.5, w * 0 + 1.9], 'roundabout', whole=True); [b.rod((np.cos(a) * 5.6, np.sin(a) * 5.6, 1.9), (np.cos(a) * 1.2, np.sin(a) * 1.2, 4.6), .2, 'grey', 4) for a in np.radians((20, 140, 260))]; post(b, (0, 0, 0), (0, 0, 4.9), .4, 'grey', 5)
def bikes(b):
    """A bicycle before its stand."""
    for s in (-1, 1): b.face([(-6.4 * -s, -2.2 + s * .06, .1), (7.2 * -s, -2.2 + s * .06, .1), (7.2 * -s, -2.2 + s * .06, 8.), (-6.4 * -s, -2.2 + s * .06, 8.)] if s < 0 else [(7.2, -2.1, .1), (-6.4, -2.1, .1), (-6.4, -2.1, 8.), (7.2, -2.1, 8.)], 'bike', part=(0, 0, 1, 1) if s < 0 else (1, 0, 0, 1))
    post(b, (-4., -3.6, 7.2), (-4., -.8, 7.2), .16, 'black', 4)
    for x in (-7.8, -4.9): [b.face([(x, -6.2 * s, 0), (x, 6.2 * s, 0), (x, 6.2 * s, 4.2), (x, -6.2 * s, 4.2)], 'rack', whole=True) for s in (-1, 1)]
    b.face([(-7.8, -6.2, 4.2), (-4.9, -6.2, 4.2), (-4.9, 6.2, 4.2), (-7.8, 6.2, 4.2)], 'rack', turn=90, whole=True)
def fire_pit(b):
    """Stones round a fire that has nearly burnt down."""
    for i in range(9):
        a = i * 40 + b.g.uniform(-6, 6)
        with b.placed(np.cos(np.radians(a)) * 4.1, np.sin(np.radians(a)) * 4.1, 0, ('z', a + 90)): b.box((2.6, 1.7, 1.7 + b.g.uniform(-.3, .4)), 'concrete', taper=(.7, .6), round_=50)
    w = np.radians(np.arange(8) * 45); b.face(np.c_[np.cos(w) * 3.6, np.sin(w) * 3.6, w * 0 + .4], 'embers', whole=True); [b.rod((np.cos(a) * 3.2, np.sin(a) * 3.2, .4), (-np.cos(a) * .6, -np.sin(a) * .6, 2.), .4, 'timber', 4) for a in (.4, 2.5, 4.6)]; return SHINES
def pit(b):
    """A hole in the ground with a wall of gravel round it and a grating over it."""
    n = 10; w = np.radians(np.arange(n + 1) * 36); ring = lambda r, z: np.c_[np.cos(w) * r, np.sin(w) * r * .95, w * 0 + z]; b.net(np.array([ring(14.9, 0), ring(11.8, 2.8), ring(9.2, 3.5)]), 'gravel', round_=70); P = [(-8.6, -7.6, 3.5), (8.8, -7.8, 3.9), (8.6, 8., 4.1), (-8.8, 7.8, 3.7)]; b.face(P, 'grating', whole=True); w2 = w[:-1]; b.face(np.c_[np.cos(w2) * 9.3, np.sin(w2) * 8.9, w2 * 0 + 3.3], 'dark')
def stretcher(b):
    """A bench of heavy boards on two trestles, a roller at its end."""
    with b.placed(-.6, 0, 5.): b.box((16.4, 6., 1.1), 'oak', 'oak', whole=True, lid=dict(whole=True))
    for x in (-6.4, 5.2): [post(b, (x, s * 3.4, 0), (x, s * 2., 5.2), .6, 'timber', 4) for s in (-1, 1)]; post(b, (x, -2.8, 2.2), (x, 2.8, 2.2), .4, 'timber', 4)
    b.rod((8.7, -3.4, 6.5), (8.7, 3.4, 6.5), .95, 'timber', 7); [b.face([(8.7 + np.cos(a) * .95, s * 3.4, 6.5 + np.sin(a) * .95 * -s) for a in np.radians(np.arange(7) * 360 / 7)], 'timber') for s in (-1, 1)]; [b.rod((8.7, 3.9, 6.5), (8.7 + np.cos(a) * 2, 3.9, 6.5 + np.sin(a) * 2), .16, 'timber', 3) for a in (0, 1.57, 3.14, 4.71)]; [b.rod((x, y, 6.15), (x + 1.2, y * .8, 6.3), .2, 'bamboo', 3) for x in (-7.6, 5.) for y in (-1.8, 1.8)]

AB, CD = dict(size=(18., 11.6, 9.4, 12.2)), dict(size=(15., 8.3, 8., 11.))
ALL = {
    'pebusstop': bus_stop, 'pabusstop': chinese_stop, 'pedumpst': lambda b: dumpster(b, 'dumpgreen', 'dumplid', **AB), 'pedumpst_d': lambda b: dumpster(b, 'hitgreen', 'hitlid', **AB, hurt=True), 'pmdumpst04': lambda b: dumpster(b, 'dumpbrown', 'dumplid', **AB), 'pmdumpst04_d': lambda b: dumpster(b, 'hitbrown', 'hitlid', **AB, hurt=True), 'padumpst': lambda b: dumpster(b, 'dumpblue', 'brownlid', **CD), 'padumpst_d': lambda b: dumpster(b, 'hitblue', 'hitbrownlid', **CD, hurt=True),
    'pmhwysgn01': gantry, 'pmhwysgn02': lambda b: board_sign(b, 0, 24.4, 11., 21., 'darkboard', 'darkboard', (-10.4, 10.4), 0), 'pmbillbrd03': lambda b: board_sign(b, -2.2, 33., 29., 45.4, 'sunset', 'seaside', (-14, 0, 14), -7.8, 'timber', 2., True), 'pmbillbrd04': lambda b: board_sign(b, 0, 30., 30.6, 44.4, 'valley', 'sunset', (-10.5, 10.5), 0, 'black', 2., True),
    'pmprkbnch02': bench, 'pastrtlamp': chinese_lamp, 'pastrtlamp_d': lambda b: chinese_lamp(b, True), 'pestrtlamp': old_lamp, 'pmlamp01': torch_lamp, 'pmlitpol01': motorway_lamp, 'pmstrtlamp': street_lamp, 'pmostrlmp': wooden_lamp, 'pattelpost': telegraph,
    'pestoplite': lambda b: over_road(b, 'white', 2.), 'pastoplite': lambda b: over_road(b, 'yellow', 3.4), 'pmstplit02': on_post, 'pephonboot': american_booth, 'paphonboot': chinese_booth, 'pmpboothr': old_booth('redbox'), 'pmpboothy': old_booth('yellowbox'), 'pevending': machine('vending', (7.6, 5.2, 14.6)), 'pavending': machine_back,
    'pemailbox': letter_box, 'pamailbox03': chinese_letters, 'pmtrshcn': rubbish_bin(3.3, 9.4), 'pmtrshcn02': rubbish_bin(2.05, 6.), 'pmtrshcn02a': closed_bin, 'pmtrshcn02b': fallen_bin, 'pmfirehydrt2': hydrant, 'pmprkmtr02': meter, 'pmtorch': torch,
    'pmsign01': lambda b: signs(b, 29.4, (1.1, 19., 6.4, 6.4, 'octagon', 8), (1.1, 10.2, 6.2, 6.2, 'nostop', 8), (3.6, 26.2, 5., 1.1, 'board', 4)), 'pmsign02': lambda b: signs(b, 19.4, (0, 17., 6.6, 6.6, 'nostop', 8)), 'pmsign03': lambda b: signs(b, 30.4, (3.4, 26.6, 5., 1.2, 'board', 4), (0, 19.4, 2.4, 2.6, 'board', 4), (0, 14.8, 3.6, 3.4, 'board', 4)), 'pmsign04': lambda b: signs(b, 19.6, (0, 17.4, 3.8, 3.8, 'board', 4), (0, 13.4, 7., 2.4, 'board', 4)),
    'pestrtsign': lambda b: (signs(b, 14., (0, 12.3, 3.8, 3.8, 'whitesign', 4)), dict(without=['SIGN']))[1], 'pastrtsign': lambda b: signs(b, 12.8, (0, 10.4, 3., 1.8, 'redarrow', 4), (0, 8.4, 3., 1.2, 'redarrow', 4), (0, 12.6, 2.3, .6, 'bluearrow', 0)),
    'pechkpoint': barrier, 'pmpolbar': crowd, 'pmbarrcde': works, 'pmcone': cone_, 'pmrrsign': railway_sign, 'padecbnnr': lambda b: banner(b, -5., 5., 11., 29., 'brickred', 29.2, 5.8), 'pmbanner': lambda b: banner(b, -.6, 5., 8.4, 19.4, 'nightblue', 20.1),
    'pmtrshpp01': flat('papers', 15., (0, 0, .66, .8)), 'pmtrshpp02': flat('papers', 15., (.34, .2, 1, 1)), 'pmtrshpp03': flat('papers', 15., (.17, .1, .83, .9), turn=90), 'pmtrshpl01': heap, 'pmtrshpl02': heap, 'pmbrntrshpl': burning, 'pmmanhole': flat('manhole', 6., z=.4), 'pmplygdst': playground, 'pmswing': swing, 'pmslide': chute, 'pmbikerck': bikes, 'pmfirepit': fire_pit, 'pmpowpit': pit, 'pmtrtrrack': stretcher, 'pmchkpnt': toll,
    'pmrubble1': wreckage(['PMRUBBLE2', 'OBJECT01', 'OBJECT02'], ('car', -31., 2.6, 16., 7.6, 6.4, 26), ('bed', 18.4, 4.6, 39., 4.8, 6.4, -9), ('burnt', -12., 5., 6., 5., .8, 20), ('burnt', 6., -5.6, 7., 5.4, .7, 40), ('olive', -3.6, .6, 4.4, 3.6, 4., 12)), 'pmrubble2': wreckage(['BOX01'], ('car', -10.4, 1., 17., 7.6, 6.2, 32), ('bed', 11., 3.4, 24., 4.8, 6.4, -6), ('burnt', -24., -1., 6., 5., .8, 30), ('burnt', -1., 11., 6.4, 5., .8, 15), ('burnt', 11.6, -6.4, 6.4, 5.4, .7, 40), ('olive', -25., 5.4, 3.4, 3., 3., 0)),
}
PART = dict(pmpboothr='PHONE BOOTH', pmpboothy='PHONE BOOTH', pmrubble1='BOX01', pmrubble2='PMRUBBLE2', pestrtsign='PESTRTSIGN', pechkpoint='BOX02', pmlamp01='PMLAMPB01', pmbarrcde='BARRICADE', pmrrsign='OBJECT02', pmbrntrshpl='DUMPSTER', pmswing='PLAYGROUND', pmbikerck='WHEEL', pmfirepit='BOX01', pmpowpit='CONE01')
