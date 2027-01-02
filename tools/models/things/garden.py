# Gardens, graveyards and the open country: hedges, rocks, walls and fences that have been knocked down, planters, arches. One picture for all of them (low.py).
from things.low import *
from things.things import chance

MOSS, EARTH, SNOW = rgb(96, 108, 52), rgb(92, 76, 52), rgb(226, 231, 238)

# ---------------------------------------------------------------- the picture
def hedge(f): f.fill(rgb(13, 30, 9), .2, 16); f.leaves([rgb(9, 20, 7), rgb(14, 31, 10), rgb(20, 42, 14), rgb(31, 60, 21)], 9); f.dim(f.noise(40, 5, 2) * 2 - .8, .74).foot(.42, .6); f.dim(step(10, 0, f.v), 1.25)
def hedgetop(f): f.fill(rgb(28, 64, 18), .2, 16); f.leaves([rgb(20, 46, 14), rgb(30, 65, 20), rgb(41, 82, 26), rgb(55, 100, 34)], 9); f.dim(f.noise(40, 5, 2) * 2 - .8, .8); f.lies[:] = .8
def stone(f, base, pale, dark, streak=(.26, 1), moss=None, much=.2, split=.34, edges=1.):
    """All round a rock, its foot below: flat places where pieces have come off, each of its own tone, streaks that run down, lighter where the light falls, dark where it stands on the ground. split: how much those places differ."""
    f.fill(base, much, 26, streak); who, edge = f.stones(30, 3, 1.7); f.dim(f.all, 1 + split * (who * 2 - 1)); f.dim(edges * step(2.6, .4, edge) * (who > .5), 1.2); f.dim(edges * step(1.8, .3, edge) * (who <= .5), .74); f.dim(f.noise(9, 3, 3, streak) * 2 - .75, .74); f.lay(.7 * step(.42, .0, f.v / f.h + .6 * (f.noise(20, 4, 3) - .5)), pale)
    cut = np.abs(f.noise(34, 6, 2, (.3, 1)) - .5); f.lay(.7 * step(.02, .004, cut) * step(.45, .6, f.noise(40, 8, 2)), dark)
    if moss is not None: f.lay(.5 * f.patch(.2, 16, 10, .5), moss)
    f.lay(.8 * step(.5, 1.02, f.v / f.h + .25 * (f.noise(14, 11) - .5)), dark); f.lies = .9 * step(.45, .1, f.v / f.h)
def rock(f): stone(f, rgb(112, 112, 100), rgb(160, 160, 147), rgb(28, 28, 24)); f.lay(.3 * f.patch(.16, 14, 20, .4, (.5, 1)), rgb(74, 84, 62))
def brownrock(f): stone(f, rgb(232, 204, 160), rgb(255, 246, 218), rgb(104, 62, 34)); f.lay(.5 * f.patch(.2, 14, 20, .4, (.4, 1)), rgb(150, 92, 50))
def whiterock(f): stone(f, rgb(238, 240, 244), rgb(255, 255, 255), rgb(150, 150, 146), (.8, 1), None, .05, .07, .25); f.lay(.75 * f.patch(.07, 9, 20, .3, (.9, .6)), rgb(132, 138, 106)); f.lay(.4 * f.patch(.12, 15, 21, .5), rgb(196, 198, 180))
def boulder_(f): stone(f, rgb(116, 104, 74), rgb(160, 148, 110), rgb(34, 29, 20), (.6, 1), rgb(88, 88, 50), .34, .3, .5); f.dim(f.noise(5, 22, 2) * 2 - .7, .72)
def heap(f, tones, size=13):
    """Stones of a wall that has fallen: they lie over each other, and its border is theirs."""
    f.fill(rgb(44, 36, 28), .2, 8); g = np.random.default_rng(f.seed); d = np.minimum(np.minimum(f.u, f.w - f.u) / f.w * 1.2, np.minimum(f.v, f.h - f.v) / f.h) * 2; f.hole = 1. * (d + .5 * (f.noise(18, 3, 3) - .5) < .3); n = int(f.w * f.h / size ** 2 * 2.1)
    for i in range(n):
        x, y, r, a = g.uniform(.04, .96) * f.w, g.uniform(.07, .93) * f.h, size * g.uniform(.42, .8), g.uniform(0, 3.14); near = min(min(x, f.w - x) / f.w * 1.2, min(y, f.h - y) / f.h) * 2
        if near < .16 + .24 * g.uniform(): continue
        p, q = (f.u - x) * np.cos(a) + (f.v - y) * np.sin(a), -(f.u - x) * np.sin(a) + (f.v - y) * np.cos(a); w = np.arctan2(q, p); e = (np.abs(p / 1.25) ** 5 + np.abs(q / .85) ** 5) ** (1 / 5) / r * (1 + .12 * np.sin(3 * w + i) + .06 * np.sin(5 * w + 2 * i)); tone = tones[i % len(tones)] * g.uniform(.78, 1.16); f.lay(.7 * step(1.35, .95, np.hypot(f.u - x - .14 * r, f.v - y - .22 * r) / r), rgb(26, 21, 17))
        on = step(1.04, .9, e); light = 1 + .3 * np.clip(-(f.u - x) * .4 - (f.v - y) * .9, -r, r) / r + .3 * (f.noise(6, 5, 2) - .5); f.col = mix(f.col, tone * light[..., None], on); f.hole = f.hole * (1 - step(1.02, .96, e))
    f.lies[:] = .7
def redheap(f): heap(f, [rgb(140, 92, 76), rgb(168, 112, 92), rgb(158, 148, 132), rgb(116, 76, 62), rgb(188, 178, 160), rgb(150, 100, 80)])
def sandstone(f):
    """One side of an old arch: large blocks that one can just make out, pale below its edge, brown where water ran down and at its feet."""
    f.fill(rgb(214, 176, 118), .22, 40); who, edge = f.courses(27, 44, 3, .5); f.dim(who * .9, .84); f.lay(.3 * step(2.4, .5, edge) * step(.35, .6, f.noise(30, 5)), rgb(104, 72, 42)); f.lay(.5 * f.patch(.3, 24, 6, .7), rgb(222, 192, 140)); f.lay(.5 * f.patch(.2, 20, 7, .5, (.3, 1)), rgb(150, 100, 58)); cut = np.abs(f.noise(60, 9, 3) - .5); f.lay(.7 * step(.012, .003, cut) * step(.45, .6, f.noise(40, 10, 2)), rgb(78, 52, 32))
    f.lay(.45 * step(.7, 1.02, f.v / f.h + .2 * (f.noise(18, 8) - .5)), rgb(112, 76, 46)); f.lies[:] = 0
def sandtop(f): f.fill(rgb(216, 186, 132), .18, 16); f.lay(.5 * f.patch(.25, 18, 6, .6), rgb(172, 124, 76)); f.lies[:] = .8
def concrete(f):
    """A wall of cast slabs: a seam every ten units, streaks that the rain has left, a darker foot."""
    f.fill(rgb(122, 122, 120), .1, 24); f.dim(f.noise(9, 3, 3, (.14, 1)) * 2 - .8, .84); f.lay(.35 * step(40, 0, f.v) * f.patch(.4, 12, 4, .5, (.2, 1)), rgb(70, 68, 64)); [f.line(f.u - f.w * i / 3, 1.3, .55).line(f.u - f.w * i / 3 - 2.5, 1, 1.12) for i in (0, 1, 2, 3)]; f.line(f.v - 14, 2., .62); f.dim(step(12, 8, f.v), 1.14); f.lay(.3 * f.patch(.1, 14, 6), rgb(110, 92, 72)); f.foot(.55, .3); f.lies[:] = 0
def ribbed(f):
    """A wall with broad upright ribs."""
    f.fill(rgb(172, 170, 163), .12, 12); t = (f.u / f.w * 14) % 1; f.dim(step(.64, .69, t) * step(1.0, .95, t), .5); f.dim(np.exp(-((t - .06) / .05) ** 2), 1.16); f.dim(np.exp(-((t - .66) / .035) ** 2), .6); bar = step(13, 11, f.v); f.lay(bar, rgb(144, 142, 136) * (1 + .2 * (f.noise(8, 4)[..., None] - .5))); f.line(f.v - 15, 2.4, .55); f.dim(f.noise(20, 6, 3, (.3, 1)) * 2 - .9, .84); f.foot(.55, .3)
def coping(f): f.fill(rgb(158, 157, 150), .14, 12); f.lay(.3 * f.patch(.25, 16, 5), rgb(112, 110, 100)); f.lies[:] = .85
def wood(f, tones, high, seed=3, gap=rgb(28, 19, 12), along=True, knots=.5):
    """Boards, each of its own tone, with their grain."""
    if along: who, edge = f.courses(high, f.w, seed, 0); grain = f.noise(22, 4, 4, (1.6, .1))
    else: who, edge = f.courses(f.h, high, seed, 0); grain = f.noise(22, 4, 4, (.1, 1.6))
    t = np.asarray(tones); f.col = t[(who * len(t)).astype(int) % len(t)] * (.84 + .32 * ((who * 7.3) % 1))[..., None]; f.dim(grain * 2 - .75, .74); f.lay(.85 * step(1.7, .5, edge), gap); f.dim(np.exp(-((edge - 2.6) / 1.) ** 2), 1.1); return who, edge
BROWN = [rgb(146, 102, 68), rgb(164, 116, 76), rgb(128, 90, 60), rgb(176, 128, 86)]
def fence(f): wood(f, BROWN, 13); f.lay(step(13, 11, f.v) + step(f.h - 12, f.h - 10, f.v), rgb(178, 130, 90) * (1 + .4 * (f.noise(16, 8, 3, (1, .15))[..., None] - .5))); [f.lay(step(5, 4, np.abs(f.u - f.w * i / 4)), rgb(178, 130, 90) * (1 + .4 * (f.noise(16, 9, 3, (.1, 1.6))[..., None] - .5))).line(np.abs(f.u - f.w * i / 4) - 6, 1.3, .5) for i in range(5)]; f.line(f.v - 14.5, 1.8, .5); f.line(f.v - f.h + 13, 1.5, .6); f.foot(.6, .3)
def pales(f): wood(f, [rgb(136, 76, 58), rgb(154, 86, 65), rgb(120, 68, 52), rgb(164, 98, 76)], 15.9, 6, along=False); [(f.lay(step(5.5, 4.5, np.abs(f.v - y)), rgb(158, 94, 70) * (1 + .4 * (f.noise(16, 8, 3, (1, .15))[..., None] - .5))), f.line(f.v - y - 6.5, 1.6, .5)) for y in (f.h * .2, f.h * .74)]; f.foot(.6, .3)
def post(f): wood(f, [rgb(178, 130, 90)], 90, 2, along=False); f.dim(np.abs(f.u / f.w - .5) * 2, .82); f.lies = .7 * step(9, 7, f.v)
def beam(f): wood(f, [rgb(96, 62, 50), rgb(108, 72, 56)], f.h / 2, 5); f.lies[:] = .5
def lattice(f):
    """Crossed laths of a gate, some of them broken out."""
    f.hole[:] = 1; f.fill(rgb(66, 42, 34), .2, 9); g = np.random.default_rng(3); under = np.zeros((f.h, f.w))
    for i, (x, y) in enumerate(((f.u, f.v), (f.v, f.u))):
        for k in range(6): c = (k + .5) * f.w / 6; a, b = (0, 200) if k % 3 else (g.uniform(0, 14), g.uniform(70, 110)); on = step(5.2, 4.4, np.abs(x - c)) * (y > a) * (y < b); f.lay(.6 * step(8.5, 5, np.abs(x - c - 1.5)) * (y > a) * (y < b) * (1 - f.hole) * i, rgb(24, 16, 12)); f.lay(on, rgb(88, 56, 44) * g.uniform(.76, 1.12) * (1 + .4 * (f.noise(12, 8, 3)[..., None] - .5))); f.hole *= 1 - (on > .4)
    rim = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.lay(step(9, 8, rim), rgb(94, 60, 46) * (1 + .4 * (f.noise(12, 9, 3)[..., None] - .5))); f.line(rim - 9, 1.2, .5); f.hole *= rim > 8.5; f.lies[:] = .3
def cream(f):
    """The rim of a planter: cast stone, a little stained."""
    f.fill(rgb(226, 222, 202), .1, 20); f.lay(.3 * f.patch(.25, 15, 3, .6), rgb(160, 152, 124)); f.lay(.35 * f.patch(.05, 7, 4), rgb(112, 104, 78)); [f.line(f.u - f.w * i / 8, .9, .8) for i in range(9)]; f.lies[:] = .8
def creamside(f): f.fill(rgb(168, 164, 142), .14, 14); f.dim(f.noise(8, 3, 3, (.2, 1)) * 2 - .8, .84); f.line(f.v - 4, 1.5, .7); f.lay(.35 * f.patch(.16, 12, 4), rgb(104, 104, 64)); f.foot(.42, .8)
def bed(f): f.fill(rgb(128, 124, 84), .2, 10); f.leaves([rgb(96, 104, 62), rgb(120, 130, 80), rgb(144, 150, 98), rgb(172, 172, 122)], 5, int(f.w * f.h / 26), long=2.8, deep=.16); f.lay(.45 * f.patch(.22, 20, 8, .5), rgb(128, 108, 74)); g = np.random.default_rng(2); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.lay(.72 * step(16, 2, d), rgb(44, 42, 26)); f.lies[:] = .1
def snow(f): f.fill(SNOW, .04, 12)

def tiles(f, tones, ridge, seed=0, gap=rgb(20, 40, 36)):
    """A roof of round tiles: ridges from its edge up to its top, each light on one side, a shade between them, a seam where one tile ends. v goes down to its edge."""
    n = round(f.w / 8.7); t = (f.u / f.w * n) % 1; i = np.floor(f.u / f.w * n); row = (f.v + 5 * chance(i, seed)) % 16; tone = np.asarray(tones)[(chance(i, np.floor((f.v + 5 * chance(i, seed)) / 16), seed) * len(tones)).astype(int) % len(tones)]; f.col = tone * (1 + .2 * (f.noise(14, 2) - .5))[..., None]; f.dim(f.all, .55 + .75 * np.sin(np.pi * np.clip(t * 1.15, 0, 1)) ** .7 + .25 * np.exp(-((t - .34) / .1) ** 2)); f.lay(.8 * step(.9, .97, t) + .8 * step(.05, 0, t), gap); f.dim(step(2., .5, row), .6); f.dim(step(5, 3, row) * step(1.5, 2.5, row), 1.15)
    f.lay(step(f.h - 9, f.h - 7, f.v), ridge); f.line(f.v - f.h + 9, 1.4, .5); f.lies[:] = .8
def greentiles(f): tiles(f, [rgb(70, 142, 112), rgb(88, 160, 126), rgb(58, 124, 100), rgb(116, 172, 128)], rgb(172, 136, 62))
def ridge(f): f.fill(rgb(164, 130, 60), .2, 8); f.line(f.v - f.h * .3, 2, 1.3); f.line(f.v - f.h * .85, 2, .6); f.lies[:] = .7
def shingles(f, tones, gap):
    """Flat shingles in rows, each a little lighter or darker."""
    who, edge = f.courses(13, 15, 4); t = np.asarray(tones); f.col = t[(who * len(t)).astype(int) % len(t)] * (.84 + .3 * ((who * 9.1) % 1))[..., None] * (1 + .3 * (f.noise(7, 3) - .5))[..., None]; v = f.v % (f.h / round(f.h / 13)); f.dim(step(5, 0, v), .66); f.lay(.75 * step(1.3, .4, edge), gap); f.dim(step(f.h / round(f.h / 13) - 3, f.h / round(f.h / 13) - 1.5, v), 1.16); f.lies[:] = .8
def orangeroof(f): shingles(f, [rgb(168, 78, 40), rgb(186, 92, 50), rgb(148, 66, 36)], rgb(70, 32, 20))
def greyroof(f): shingles(f, [rgb(106, 92, 90), rgb(122, 108, 104), rgb(90, 78, 78)], rgb(40, 34, 34))
def redpost(f): f.fill(rgb(168, 34, 30), .1, 14, (.4, 3)); f.dim(np.abs(f.u / f.w - .5) * 2, .6); f.foot(.6, .15); f.lay(f.rect(-5, 0, f.w + 5, 7), rgb(150, 120, 54))
def oldred(f): f.fill(rgb(136, 56, 44), .2, 12, (.3, 3)); f.dim(np.abs(f.u / f.w - .5) * 2, .62); f.lay(.5 * f.patch(.16, 9, 4, .5, (.4, 2)), rgb(92, 62, 46)); f.foot(.6, .15)
def balusters(f):
    """One side of a summer house: white wood, a railing on turned balusters, fretwork below the eaves, open between them."""
    f.hole[:] = 1; f.fill(rgb(244, 238, 234), .05, 14); W, H = f.w, f.h; on = lambda m: np.maximum(0, m); keep = np.zeros((H, W)); add = lambda m: np.maximum(keep, m)
    keep = add(f.rect(-5, -5, 9, H + 5)); keep = add(f.rect(W - 9, -5, W + 5, H + 5)); keep = add(f.rect(0, -5, W, 9)); keep = add(f.rect(0, H * .6, W, H * .6 + 6)); keep = add(f.rect(0, H - 9, W, H + 5)); x = (f.u - 9) % ((W - 18) / 8) - (W - 18) / 16; q = np.clip((f.v - H * .6) / (H * .4), 0, 1); keep = add(step(.7, -.7, np.abs(x) - 2.6 - 1.7 * np.sin(q * np.pi * 3) ** 2) * (f.v > H * .6)); d = np.minimum(f.u, W - f.u); keep = add(step(.7, -.7, f.v - 30 + .5 * d + 3 * np.cos(d * .5)) * (f.v < 34) * (d < 48)); keep = add(f.rect(0, 9, W, 14) * (np.abs(f.u % 10 - 5) < 2.6))
    f.hole = 1 - step(.4, .6, keep); f.dim(1 - f.noise(4, 5, 2) * 1.5, .9); [f.line(f.v - y, 1.3, .6) for y in (H * .6 + 7.5, 10.5)]; f.line(f.u - 10, 1.3, .7); f.line(f.u - W + 10, 1.3, .7); f.foot(.72, .25)
def trellis(f):
    """One side of a pavilion: pale wood, crossed laths below its railing, open above."""
    f.hole[:] = 1; f.fill(rgb(232, 212, 188), .08, 12); W, H = f.w, f.h; a = (f.u + f.v) % 15 - 7.5; c = (f.u - f.v) % 15 - 7.5; low = f.v > H * .62; keep = np.maximum.reduce([f.rect(-5, -5, 9, H + 5), f.rect(W - 9, -5, W + 5, H + 5), f.rect(0, -5, W, 13), f.rect(0, H * .6, W, H * .6 + 7), f.rect(0, H - 8, W, H + 5), low * step(2.6, 1.8, np.abs(a)), low * step(2.6, 1.8, np.abs(c))]); f.hole = 1 - step(.4, .6, keep); f.dim(low * step(2.6, 1.8, np.abs(c)) * step(1.8, 2.6, np.abs(a)) * (f.v < H - 9) * (f.v > H * .6 + 8), .76); [f.line(f.v - y, 1.3, .6) for y in (H * .6 + 8.5, 14.5)]; f.foot(.75, .25)
def railing(f):
    """A low wall of a pavilion in an old town: red frame, pale panels with a pattern of laths in green."""
    f.fill(rgb(202, 196, 190), .06, 12); x = f.u % (f.w / 2); W, H = f.w / 2, f.h; d = np.minimum(np.minimum(x, W - x), np.minimum(f.v, H - f.v)); f.lay(step(7, 6, d), rgb(156, 34, 32)); ring = np.abs(d - 14); f.lay(.85 * step(2.2, 1.4, ring), rgb(46, 128, 112)); f.lay(.85 * step(1.8, 1., np.abs(x - W / 2)) * (d > 14), rgb(46, 128, 112)); f.lay(.85 * step(1.8, 1., np.abs(f.v - H / 2)) * (d > 14), rgb(46, 128, 112)); f.line(d - 8, 1.2, .6)
def marble(f): f.fill(rgb(206, 194, 176), .1, 22); f.dim(f.noise(9, 3, 3, (.5, 2.4)) * 2 - .75, .72); f.lay(.45 * f.patch(.18, 20, 5, .6), rgb(140, 122, 98)); cut = np.abs(f.noise(44, 7, 2) - .5); f.lay(.45 * step(.012, .003, cut), rgb(104, 90, 74)); f.foot(.62, .2); f.lies[:] = .5
def gravestone(f):
    """A tombstone from before: dark weathered stone, pale along its top, a plain sunk field, two steps at its foot."""
    f.fill(rgb(112, 100, 92), .2, 12); x = np.abs(f.u - f.w / 2); f.lay(.7 * step(.2, 0., f.v / f.h + .08 * f.noise(9, 3)), rgb(178, 168, 156)); m = step(.6, -.6, np.maximum(x - f.w * .3, np.abs(f.v - f.h * .42) - f.h * .2)); f.dim(m, .78); f.line(np.maximum(x - f.w * .3, np.abs(f.v - f.h * .42) - f.h * .2), 1.3, .62); [f.line(f.v - f.h * q, 1.6, .6).line(f.v - f.h * q + 3, 1.3, 1.3) for q in (.74, .87)]; f.lay(.4 * f.patch(.2, 9, 5, .5), rgb(70, 72, 54)); f.foot(.6, .15); f.lies = .7 * step(6, 3, f.v)
def slabtop(f):
    """The lid of a tomb from above, its head at the upper edge: pale stone, a border, a lozenge in relief."""
    f.fill(rgb(222, 212, 194), .08, 18); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); f.line(d - 9, 1.3, .7); q = np.abs(f.u - f.w / 2) / 20 + np.abs(f.v - f.h * .3) / 25; f.line((q - 1) * 18, 1.4, .62); f.line((q - .8) * 18, 1.4, 1.1); f.lay(.45 * f.patch(.2, 16, 4, .6), rgb(178, 140, 88)); f.lay(.4 * step(9, 2, d), rgb(160, 120, 74)); f.lies[:] = .7
def tombside(f): f.fill(rgb(186, 138, 80), .16, 14); f.lay(.55 * f.patch(.35, 12, 4, .6), rgb(216, 190, 146)); [f.line(f.v - f.h * q, 1.6, .5).line(f.v - f.h * q + 3, 1.3, 1.25) for q in (.3, .62)]; f.foot(.55, .3); f.lies = .5 * step(5, 2, f.v)
def terracotta(f): f.fill(rgb(132, 138, 140), .1, 14); f.dim(f.noise(7, 3, 3) * 2 - .8, .78); f.lay(.35 * f.patch(.2, 12, 4, .6), rgb(166, 168, 164)); f.foot(.6, .2); f.lies[:] = .3
def armour(f): terracotta(f); who, edge = f.courses(9, 9, 4, 0); f.dim(step(1.6, .5, edge), .55); f.dim(step(3.2, 1.8, edge) * step(1.2, 2, edge), 1.2)
def verdigris(f): f.fill(rgb(66, 92, 66), .2, 12); f.lay(.6 * f.patch(.25, 11, 3, .6, (.5, 2)), rgb(118, 158, 128)); f.lay(.5 * f.patch(.2, 9, 4, .6, (.5, 2)), rgb(34, 44, 32)); f.foot(.6, .2); f.lies[:] = .3
def fluted(f): f.fill(rgb(176, 172, 160), .08, 14); t = (f.u / f.w * 9) % 1; f.dim(step(.3, .5, t) * step(1, .8, t), .66); f.dim(np.exp(-((t - .12) / .12) ** 2), 1.14); [(f.lay(m, rgb(196, 192, 178)), f.line(f.v - y, 1.5, .6)) for m, y in ((step(11, 10, f.v), 12), (step(f.h - 12, f.h - 11, f.v), f.h - 13))]; f.dim(f.noise(12, 5) * 2 - .85, .8); f.foot(.62, .3); f.lies[:] = .3
def carved(f):
    """The rim of an old fountain: brown stone with a band of scrolls below a smooth lip."""
    f.fill(rgb(142, 118, 98), .16, 12); x = f.u % (f.w / 10) - f.w / 20; y = f.v - f.h * .6; r = np.hypot(x, y); f.dim(np.exp(-((r - 8 - 2 * np.arctan2(y, x)) / 2.) ** 2), .5); f.dim(np.exp(-((r - 11 - 2 * np.arctan2(y, x)) / 1.6) ** 2), 1.3); lip = step(f.h * .28, f.h * .24, f.v); f.lay(.8 * lip, rgb(176, 152, 130)); f.line(f.v - f.h * .3, 2, .45); f.foot(.4, .4); f.lies = .7 * lip
def water(f): f.fill(rgb(66, 196, 202), .1, 12); f.lay(.55 * f.patch(.25, 9, 3, .6), rgb(150, 236, 234)); f.lay(.35 * f.patch(.2, 14, 4, .8), rgb(40, 150, 164)); f.rough[:] = .5
def brick(f): who, edge = f.courses(6.4, 10, 4); f.col = np.array([rgb(86, 52, 50), rgb(98, 60, 56), rgb(72, 44, 44)])[(who * 3).astype(int) % 3] * (1 + .3 * (f.noise(7, 3) - .5))[..., None]; f.lay(.6 * step(1.2, .3, edge), rgb(44, 32, 32)); f.foot(.55, .4); f.lies[:] = .5
def bellmetal(f): f.fill(rgb(104, 116, 112), .14, 12); [f.line(f.v - f.h * q, 1.8, .5).line(f.v - f.h * q + 3.5, 1.4, 1.35) for q in (.16, .22, .55, .62, .86)]; f.lay(.5 * f.patch(.22, 11, 4, .6, (.5, 2)), rgb(140, 156, 142)); f.foot(.6, .3); f.metal[:] = .3; f.rough[:] = .6; f.lies[:] = .3
def lantern(f):
    """Red paper over thin ribs; it shines by night."""
    f.fill(rgb(232, 70, 46), .06, 14); t = (f.u / f.w * 12) % 1; f.dim(np.exp(-((t - .5) / .06) ** 2), .66); [f.lay(m, rgb(58, 42, 34)) for m in (step(6, 5, f.v), step(f.h - 6, f.h - 5, f.v))]; f.dim(np.abs(f.v / f.h - .5) * 2, .74); f.glow = f.col * (1.1 * step(4, 9, np.minimum(f.v, f.h - f.v)))[..., None]; f.lies[:] = .2
def gild(f): f.fill(rgb(150, 36, 32), .08, 12); x = f.u % 16 - 8; f.lay(.8 * step(1.6, .8, np.abs(np.abs(x) + np.abs(f.v - f.h / 2) * .6 - 5)), rgb(206, 164, 76)); f.lay(step(4, 3, np.minimum(f.v, f.h - f.v)), rgb(96, 22, 22)); f.glow = f.col * .5
def berm(f):
    """A bank of sand and gravel across a road."""
    who, edge = f.stones(7, 5); f.fill(rgb(186, 156, 104), .16, 10); f.lay(.85 * (who > .6) * step(.3, 1.3, edge), rgb(216, 192, 142)); f.lay(.8 * (who < .25) * step(.3, 1.3, edge), rgb(112, 84, 52)); f.lay(.55 * step(1., .2, edge), rgb(70, 52, 34)); d = np.minimum(f.v, f.h - f.v) / f.h * 2; e = np.minimum(f.u, f.w - f.u) / f.w * 2; f.hole = 1. * (np.minimum(d * 3, e * 6) + .9 * (f.noise(8, 7, 3) - .5) < .42); f.lies[:] = .6
def hazard(f): f.lay(f.all, np.where((((f.u + f.v) / 13) % 2 < 1)[..., None], rgb(226, 196, 44), rgb(28, 26, 26))); f.dim(f.noise(9, 3) * 2 - .8, .76); f.lay(.5 * f.patch(.12, 7, 4, .4), rgb(112, 84, 58)); f.lies[:] = .4
def dark(f): f.fill(rgb(20, 17, 16), .2, 6)
def burnt(f): marble(f); f.lay(.55 * f.patch(.7, 22, 20, .8), rgb(96, 84, 72)); f.lay(.86 * f.patch(.42, 20, 21, .5), rgb(34, 29, 26))
def burntgrave(f): gravestone(f); f.dim(f.all, .62); f.lay(.8 * f.patch(.4, 20, 21, .6), rgb(26, 23, 21)); cut = np.abs(f.noise(40, 22, 2) - .5); f.lay(.8 * step(.02, .006, cut), rgb(14, 12, 12))
def bark(f): f.fill(rgb(128, 96, 78), .2, 9, (.4, 2)); [f.line(f.v - f.h * q + 4 * (f.noise(9, 3) - .5), 1.6, .5) for q in (.12, .3, .48, .66, .84)]; f.dim(np.abs(f.u / f.w - .5) * 2, .7)
def spikes(f):
    """A tuft of stiff pointed leaves from the side: they spread from the middle of the lower edge."""
    f.hole[:] = 1; f.col[:] = rgb(40, 64, 44); g = np.random.default_rng(3); x0, y0 = f.w / 2, f.h * .62
    for i in range(90): a = g.uniform(0, 2 * np.pi); l = f.w * g.uniform(.3, .49) * (.8 if np.sin(a) > .5 else 1); d = (np.cos(a), -np.sin(a)); p, q = (f.u - x0) * d[0] + (f.v - y0) * d[1], -(f.u - x0) * d[1] + (f.v - y0) * d[0]; w = 3.1 * (1 - np.clip(p / l, 0, 1)) + .3; on = (p > 0) * (p < l) * step(w + .4, w - .4, np.abs(q)); f.lay(on, [rgb(44, 78, 50), rgb(62, 102, 62), rgb(84, 126, 74), rgb(36, 62, 44)][i % 4] * (.8 + .5 * np.clip(p / l, 0, 1))[..., None]); f.hole *= 1 - (on > .5)
def outboards(f): wood(f, [rgb(168, 126, 74), rgb(142, 106, 64), rgb(188, 144, 86), rgb(118, 88, 54)], 11, 5, along=False); f.lay(.6 * f.patch(.3, 14, 7, .5, (.4, 2.5)), rgb(48, 36, 26)); d = np.minimum(f.u, f.w - f.u); f.lay(step(6, 5, d), rgb(70, 54, 38)); f.foot(.5, .25)
def oldroof(f): shingles(f, [rgb(112, 106, 98), rgb(128, 122, 112), rgb(92, 88, 82)], rgb(44, 40, 36)); f.dim(np.abs(f.v / f.h - .5) * 2 * 0 + step(.2, 1, f.v / f.h), .62)
def rags(f): f.fill(rgb(150, 124, 94), .14, 12); f.dim(f.noise(8, 3, 3, (.5, 2)) * 2 - .8, .66); who, edge = f.stones(24, 4); f.lay(.6 * (who > .74), rgb(176, 92, 62)); f.lay(.5 * (who < .2), rgb(104, 112, 104)); f.line(edge, 1.2, .7)
def jeans(f): f.fill(rgb(74, 92, 124), .14, 10); f.dim(f.noise(7, 3, 3, (.5, 2)) * 2 - .8, .66); f.foot(.6, .3)
def chain(f): f.hole[:] = 1; f.fill(rgb(66, 64, 62), .16, 6); k = f.v % 12 - 6; d = np.abs(np.hypot((f.u - f.w / 2) / .62, k) - 4.6); f.hole = 1. * (d > 1.7); f.line(d, .8, 1.3)

FIELDS = dict(hedge=(0, 0, 256, 104), hedgetop=(256, 0, 256, 104), rock=(0, 104, 256, 128), brownrock=(256, 104, 256, 128), whiterock=(512, 192, 256, 128), boulder=(768, 192, 256, 128), redheap=(0, 232, 256, 112), sandstone=(256, 232, 256, 184), sandtop=(0, 344, 256, 40), concrete=(512, 320, 256, 92), ribbed=(768, 320, 256, 92),
              coping=(0, 384, 256, 32), fence=(0, 416, 256, 92), pales=(256, 416, 256, 92), post=(512, 412, 32, 100), beam=(544, 412, 200, 24), cream=(544, 436, 240, 32), creamside=(544, 468, 240, 32), lattice=(784, 412, 104, 104), bed=(888, 412, 128, 128), snow=(544, 500, 64, 24))
packed(FIELDS, 540, 1024, greentiles=(208, 128), orangeroof=(192, 128), greyroof=(208, 128), balusters=(128, 128), trellis=(128, 128), redpost=(32, 128),
       marble=(192, 128), slabtop=(64, 128), terracotta=(128, 128), armour=(96, 96), verdigris=(128, 128), fluted=(96, 96), outboards=(96, 112), oldred=(32, 112), chain=(16, 96), jeans=(32, 64),
       berm=(256, 112), carved=(256, 64), gravestone=(80, 96), bellmetal=(128, 96), water=(96, 96), oldroof=(112, 96), railing=(96, 48),
       tombside=(192, 40), brick=(128, 64), lantern=(128, 56), gild=(96, 32), hazard=(128, 24), ridge=(128, 20), rags=(64, 64), dark=(16, 16), burnt=(128, 96), burntgrave=(80, 96), bark=(32, 64), spikes=(96, 80))
PAINT = {n: globals()[n + '_' if n == 'boulder' else n] for n in FIELDS}
PAGE = Page('garden', 1024, FIELDS, PAINT, holes=('redheap', 'lattice', 'balusters', 'trellis', 'berm', 'chain', 'spikes'))


# ---------------------------------------------------------------- shapes
def clipped(b):
    """A clipped hedge. Both its ends are alike and flat, so the next one goes on where it ends; between them its sides and its back are not quite straight."""
    x = np.linspace(-8.5, 8.5, 4); wide = V(2.72, 2.5, 2.84, 2.72); high = V(7., 6.86, 7.06, 7.); foot = .94
    for s in (-1, 1): P = np.array([np.c_[x, s * wide * foot, x * 0], np.c_[x, s * wide, high - .9], np.c_[x, s * (wide - .7), high]]); P = P if s < 0 else P[:, ::-1]; b.net(P[:2], 'hedge'); b.net(P[1:], 'hedgetop', (0, .8, 1, 1) if s < 0 else (0, 1, 1, .8))
    b.net(np.array([np.c_[x, -wide + .7, high], np.c_[x, wide - .7, high]]), 'hedgetop', (0, .1, 1, .8))
    for s in (1, -1): w, h = wide[0], 7.; b.face([(s * 8.5, -s * w * foot, 0), (s * 8.5, s * w * foot, 0), (s * 8.5, s * w, h - .9), (s * 8.5, s * (w - .7), h), (s * 8.5, -s * (w - .7), h), (s * 8.5, -s * w, h - .9)], 'hedge', part=(.1, 0, .42, 1))

def rocks(field, places, soft=20):
    """Rocks that stick out of the ground. places: (x, y, half its length, half its width, height, turn, {more}). A large one has a belt and a top of its own, a small one only its point. sides, top: how wide it is above against its foot, belt: (height, width) of the belts."""
    def make(b):
        b.up = .15          # the side that the sun does not see is no black hole
        for x, y, r, s, h, turn, *more in places:
            k = dict(sides=5 if min(r, s) > 2.6 else 4, top=.22, belts=((.5, .74),) if min(r, s) > 2.6 else (), lean=(0, 0), round_=soft, jag=.1) | (more[0] if more else {}); n = k['sides']; g = b.g; w = (np.arange(n + 1) + g.uniform(-.2, .2)) * 2 * np.pi / n; jag = g.uniform(-.24, .24, n); off = lambda q: np.r_[q, q[:1]]; rows = []
            for z, e in ((-.5, 1.06), *((z * h, e) for z, e in k['belts']), (h, k['top'])): q = off(g.uniform(1 - 1.4 * k['jag'], 1 + k['jag'], n)) * e; t = w + off(jag) * .8; rows.append(np.c_[np.cos(t) * q * r + k['lean'][0] * max(z, 0) / h, np.sin(t) * q * s + k['lean'][1] * max(z, 0) / h, np.full(n + 1, float(z)) + (off(g.uniform(-1.4, 1., n)) * k['jag'] * h if 0 < z else 0)])
            P = np.array(rows); P[-1, :, 2] += h - P[-1, :, 2].max(); u = g.uniform(0, .5)
            with b.placed(x, y, 0, ('z', turn)):
                b.net(P, field, (u, .06, u + .5, 1), round_=k['round_']); b.net(np.array([P[-1], np.tile(P[-1, :-1].mean(0) + (0, 0, .06 * h), (n + 1, 1))]), field, (u, 0, u + .5, .1), round_=k['round_']) if n > 5 else b.face(P[-1, :-1], field, part=(u + .1, 0, u + .3, .16), round_=k['round_'])
    return make

def fallen(b):
    """Two flat heaps of stones, with a few large ones that stick out."""
    x = np.linspace(-15.6, 14.9, 6); z = V(.2, 2.4, 1.1, 2.5, 1.5, .2); b.net(np.array([np.c_[x, x * 0 - 3.7, x * 0 + .1], np.c_[x, x * 0 + 2.2 + V(0, .6, -.4, .3, .5, 0), z], np.c_[x, x * 0 + 8.2, x * 0 + .1]]), 'redheap', round_=50)
    for x, y, r, h, t in ((-10, 2, 1.9, 2.7, 20), (4.6, 3.4, 2.1, 2.8, 50), (-2.4, -.6, 1.5, 1.9, 0), (10.6, .6, 1.6, 2., 70)):
        with b.placed(x, y, 0, ('z', t)): b.box((2 * r, 1.5 * r, h), 'redheap', taper=(.7, .6), parts=[(.3, .35, .42, .55), (.5, .4, .58, .55), (.62, .45, .74, .65), (.44, .3, .52, .5)], tops=dict(part=(.34, .5, .46, .7)), round_=30)
    return dict(replaces='pmwallstn2_r', without=['RUBBLE07', 'RUBBLE2', 'RUBBLE5'])

def arch(b):
    """A gateway of sandstone, worn round above, through which a lorry goes."""
    out = [(21.6, -.2), (21.5, 9.), (21.3, 19.), (21., 29.3), (12., 30.2), (4., 29.7), (0., 30.4)]; inn = [(14., -.2), (13.2, 8.), (11.4, 15.8), (8.8, 19.6), (5.6, 21.4), (2.4, 22.4), (0., 22.6)]; out, inn = (w + [(-x, z + d) for (x, z), d in zip(w[-2::-1], (.3, -.4, .2, 0, 0, 0))] for w in (out, inn)); w = 2.8; F = (-21.7, 0, 43.4, 30.6)
    for i in range(len(out) - 1):
        a, c, d, e = out[i], out[i + 1], inn[i + 1], inn[i]; q = lambda y, *p: [(x, y, z) for x, z in p]; b.face(q(-w, e, a, c, d), 'sandstone', frame=F, round_=40); b.face(q(w, a, e, d, c), 'sandstone', frame=F, round_=40); top = abs(c[0] - a[0]) > abs(c[1] - a[1])
        b.face([(a[0], -w, a[1]), (a[0], w, a[1]), (c[0], w, c[1]), (c[0], -w, c[1])], 'sandtop' if top else 'sandstone', round_=50); b.face([(e[0], w, e[1]), (e[0], -w, e[1]), (d[0], -w, d[1]), (d[0], w, d[1])], 'sandstone', round_=50, spot=(.5, 1))

def slab(field, cap, over=.35, high=10., thick=.9, foot=0.):
    """A piece of a wall 30 long, with a flat lid on it. The next one goes on where it ends."""
    def make(b):
        t = thick / 2; h = high - .8; F = dict(whole=True)
        for s in (-1, 1): b.face([(-15 * -s, s * t, 0), (15 * -s, s * t, 0), (15 * -s, s * t, h), (-15 * -s, s * t, h)], field, **F); b.face([(s * 15, -s * t, 0), (s * 15, s * t, 0), (s * 15, s * t, h), (s * 15, -s * t, h)], field, part=(.02, .1, .05, 1))
        with b.placed(0, 0, h): b.box((30, thick + 2 * over, .8), cap, taper=(1, .8), below=None, parts=[(0, .5, 1, 1), (0, .5, .05, 1), (0, .5, 1, 1), (0, .5, .05, 1)], tops=dict(part=(0, 0, 1, .7)), round_=10)
        if foot:
            for s in (-1, 1): b.face([(-15 * -s, s * (t + foot), 0), (15 * -s, s * (t + foot), 0), (15 * -s, s * t, 1.3), (-15 * -s, s * t, 1.3)], field, part=(0, .88, 1, 1))
    return make

def boarded(field, snowy=False, posts=(-7.5, 7.5), rail='beam', upright='post'):
    """A piece of a wooden fence 30 long, with its posts and a rail along its top."""
    def make(b):
        for s in (-1, 1): b.face([(-15 * -s, s * .12, 0), (15 * -s, s * .12, 0), (15 * -s, s * .12, 9.6), (-15 * -s, s * .12, 9.6)], field, whole=True)
        for x in posts:
            with b.placed(x): b.box((1.1, .7, 10), upright, whole=upright == 'post', parts=None if upright == 'post' else [(.02, 0, .055, 1)] * 4, tops=dict(part=(0, 0, .05, .06)))
        z, t = 9.5, .32
        for s in (-1, 1): b.face([(-15 * -s, s * t, z), (15 * -s, s * t, z), (15 * -s, s * t, z + .4), (-15 * -s, s * t, z + .4)], rail, whole=True)
        b.face([(-15, -t, z + .4), (15, -t, z + .4), (15, t, z + .4), (-15, t, z + .4)], rail, whole=True)
        if snowy: x = np.linspace(-15, 15, 3); b.net(np.array([np.c_[x, x * 0 - .36, x * 0 + 9.6], np.c_[x, x * 0, V(10.1, 10.3, 10.1)], np.c_[x, x * 0 + .36, x * 0 + 9.6]]), 'snow', round_=80)
    return make

def torn(b):
    """What is left of a wooden gate: pieces of its lattice with beams across them, flat on the ground."""
    for x, y, t, a, c in ((-9., -1.4, 38, 9.5, 9.5), (3.4, .6, -22, 12.5, 11.)):
        with b.placed(x, y, .9, ('z', t), ('x', 2)): b.face([(-a / 2, -c / 2, 0), (a / 2, -c / 2, 0), (a / 2, c / 2, 0), (-a / 2, c / 2, 0)], 'lattice', whole=True)
    for x, y, t, long in ((-6., 1.6, 62, 13), (1.6, -.4, 24, 15), (9.4, 5.2, -12, 9.5), (9., -1.9, 4, 14)):
        with b.placed(x, y, 0, ('z', t)):
            for s in (-1, 1): b.face([(long / 2 * s, s * .6, .7), (-long / 2 * s, s * .6, .7), (-long / 2 * s, s * .6, 1.5), (long / 2 * s, s * .6, 1.5)], 'beam')
            b.face([(-long / 2, -.6, 1.5), (long / 2, -.6, 1.5), (long / 2, .6, 1.5), (-long / 2, .6, 1.5)], 'beam')
    return dict(replaces='pmwallstn6_ad', without=['BOX04', 'BOX03', 'BOX01'])

def planter(sides, r, start, high=2.7, rim=1.5, soil=1.5):
    """A low basin of cast stone with soil and dry grass in it. r: from its middle to a corner."""
    def make(b):
        w = np.radians(start + np.arange(sides + 1) * 360 / sides); k = 1 / np.cos(np.pi / sides); ring = lambda d, z: np.c_[np.cos(w) * (r - d * k), np.sin(w) * (r - d * k), np.full(sides + 1, float(z))]
        b.net([ring(.25, 0), ring(.25, high - .9)], 'creamside', round_=10); b.net([ring(0, high - .9), ring(0, high - .25)], 'cream', (0, .6, 1, 1), round_=20); b.net([ring(0, high - .25), ring(.28, high), ring(rim, high)], 'cream', (0, 0, 1, .8), round_=40); b.net([ring(rim, high), ring(rim + .1, soil - .2)], 'creamside', (0, .2, 1, 1), round_=10)
        P = ring(rim, soil - .3); top = V(.3, -.2, soil + .5); R = r * np.cos(np.pi / sides) if sides == 4 else r; uv = lambda p: V(.5, .5) + V(p[0], -p[1]) / (2 * (R - rim) * (1. if sides == 4 else 1.02)); o, room = b.box_of('bed'); T = np.array([[P[i], P[i + 1], top] for i in range(sides)]); b.take(T, np.array([[o + np.clip(uv(p), 0, 1) * room for p in t] for t in T]), 80)
    return make

# ---------------------------------------------------------------- statues, graves, fountains
def angel(b, hurt=False):
    """An angel on a rough stone, her hands before her, both wings half open behind her. Hit, one of them lies on the ground."""
    M = 'burnt' if hurt else 'marble'; b.up = .1; b.box((6.4, 6.4, 4.2), M, taper=.92); b.loft([(0, 0, 4.1, 2.9, 2.8), (0, .1, 6.6, 1.5, 1.4)], 6, M, (0, .5, .5, 1))
    b.loft([(0, .1, 6.4, 1.55, 1.4), (0, .05, 11., 1.15, 1.05), (0, .1, 15.2, 1.1, .85), (0, .1, 17.2, 1.55, .85), (0, .1, 18.1, .5, .45), (0, 0, 19.4, .85, .92), (0, .05, 21.2, .3, .35)], 7, M, (0, 0, 1, 1), start=-90)
    for s in (-1, 1): b.loft([(s * 1.5, .1, 16.9, .46, .46), (s * 1.5, -.9, 14.4, .4, .4), (s * .3, -1.5, 15.2, .3, .3)], 3, M, (.1, .2, .4, .8))
    wing = [(.5, 1., 17.4), (2.2, 2., 19.9), (5.1, 3.6, 19.), (5.7, 4.2, 15.4), (3.6, 3.4, 9.), (1.8, 2.2, 7.6), (.8, 1.2, 12.)]
    def blade(P, f): c = np.array(P).mean(0); n = unit(area(np.array(P) - P[0])) * .3; F, B = [p + n * .8 for p in np.array(P)], [p - n * .8 for p in np.array(P)]; k = lambda q: q; b.face(F, f, part=(.02, 0, .6, .9)); b.face(B[::-1], f, part=(.4, 0, .98, .9)); [b.face([F[i], B[i], B[i - len(P) + 1], F[i - len(P) + 1]], f) for i in range(len(P) - 2)]
    for s in (-1, 1):
        if hurt and s > 0:
            with b.placed(5.4, 7.6, .4, ('x', 86), ('z', -28)): blade([(x, (y - 2) * .3, z - 13) for x, y, z in wing], M)
        else: blade([(s * x, y, z) for x, y, z in wing], M)
def roman(b):
    """A bronze warrior of old times, green with age, on a fluted plinth: his sword held up, a shield on his arm."""
    V_ = 'verdigris'; b.box((6.6, 6.6, 10.4), 'fluted', 'fluted', whole=True, lid=dict(part=(0, 0, 1, .1)))
    for s in (-1, 1): b.loft([(s * .9, -.3 * s, 10.3, .75, .9), (s * .9, -.2 * s, 13.2, .6, .6), (s * .6, 0, 16.2, .9, .9)], 5, V_, (0, .4, .4, 1))
    b.loft([(0, 0, 14.6, 2.1, 1.7), (0, 0, 17., 1.3, 1.1), (0, 0, 20.2, 1.8, 1.2), (0, 0, 21.2, .6, .55), (0, 0, 21.8, .8, .9), (0, 0, 23.2, .85, 1.), (0, .1, 24.8, .15, .9)], 7, V_, start=-90); b.loft([(-1.5, 0, 20.5, .55, .5), (-3.4, -.1, 20.6, .42, .42, -40), (-4.9, -.2, 23.4, .34, .34)], 5, V_, (.1, 0, .4, .6)); b.rod((-4.9, -.2, 22.8), (-5.6, -.2, 30.9), .3, V_, 4, .08); b.loft([(1.6, 0, 20.4, .5, .5), (3., -.6, 18., .38, .38)], 5, V_, (.5, 0, .8, .6))
    P = [(3., -1.4, 15.), (5.1, -1.2, 18.6), (3., -1.4, 22.2), (.9, -1.6, 18.6)]; c = V(3., -2., 18.6); [b.face([P[i], P[i - 3], c], V_, round_=5) for i in range(4)]; b.face(P[::-1], V_)
    return dict(without=['SHEILD', 'BOX01'])
def gargoyle(b):
    """A beast of stone that crouches, its wings up, its face worn away."""
    M = 'marble'; b.up = .1; b.loft([(0, 1.1, 0, 2.5, 2.6), (0, .9, 2.4, 2., 2.2), (0, -.2, 4.8, 1.5, 1.5), (0, -.9, 5.6, .9, .9)], 7, M, (0, .3, 1, 1)); b.hull([(x * s, y, z) for s in (-1, 1) for x, y, z in ((1.1, -3.9, 3.9), (1.4, -1.4, 3.7), (1.2, -3.4, 5.1), (1., -.9, 6.1), (.5, -4.3, 4.3))], M, 40)
    for s in (-1, 1): b.hull([(s * x, y, z) for x, y, z in ((.9, -2.9, 0), (2., -2.9, 0), (.9, -1.2, 0), (2., -1.2, 0), (1., -1.9, 3.6), (1.9, -1.3, 3.4))], M, 30); b.rod((s * .9, -1.5, 5.8), (s * 1.3, -1.1, 7.2), .35, M, 3, .05); q = [(s * 1., .4, 4.8), (s * 2., 1.2, 2.4), (s * 4.2, 3.4, 2.), (s * 4., 3.4, 8.), (s * 1.9, 1.2, 6.2)]; b.face(q if s < 0 else q[::-1], M, both=True)
def warrior(b):
    """A soldier of clay from an emperor's grave: a coat of plates, a skirt, hair in a knot, a spear in his hand."""
    T = 'terracotta'; b.up = .1; b.box((3.8, 3.2, .4), T)
    for s in (-1, 1): b.loft([(s * .95, -.5, .3, .6, 1.), (s * .95, -.1, 1., .62, .62), (s * .9, 0, 4.6, .78, .7)], 6, T, (0, .5, .4, 1))
    b.loft([(0, 0, 4., 2.1, 1.45), (0, 0, 7.2, 1.65, 1.1)], 9, T, (0, .1, 1, .7)); b.loft([(0, 0, 6.6, 1.85, 1.25), (0, 0, 9., 1.75, 1.15), (0, 0, 11.2, 2.05, 1.15), (0, 0, 12.1, .8, .6)], 9, 'armour', start=-90); b.loft([(0, -.05, 11.9, .5, .5), (0, -.1, 12.6, .72, .8), (0, 0, 13.7, .74, .82), (0, .1, 14.4, .35, .4), (.15, .2, 14.9, .3, .3)], 7, T, (0, 0, .5, .5), start=-90)
    b.loft([(-1.95, 0, 11.4, .55, .55), (-2.5, .1, 9., .45, .5), (-2.4, -.2, 6.6, .3, .35)], 6, T, (.5, 0, .9, .8)); b.loft([(1.95, 0, 11.4, .55, .55), (2.45, .1, 9.1, .45, .5), (1.9, -1.9, 8.9, .32, .32, 30)], 6, T, (.5, 0, .9, .8)); b.rod((1.9, -2.2, .2), (1.9, -2.1, 16.4), .16, T, 4); b.hull([(1.9 + x, -2.1 + y, z) for x, y, z in ((.35, 0, 16.3), (-.35, 0, 16.3), (0, .12, 16.3), (0, -.12, 16.3), (0, 0, 17.5))], T, 10)
def rider(b):
    """A horseman of clay from the same grave; he looks along his horse, which faces left."""
    T = 'terracotta'; b.up = .1; at = lambda rings, n, f, p, **k: b.loft(rings, n, f, p, **k)
    with b.placed(0, 0, 0): n = 9; w = np.radians(np.arange(n + 1) * 360 / n); rows = [np.array([(x, np.cos(a) * r, z + np.sin(a) * h) for a in w]) for x, z, r, h in ((-5.6, 8., .9, 1.1), (-4.8, 7.9, 1.75, 2.1), (-2., 7.4, 1.95, 2.1), (1.6, 7.3, 2., 2.1), (4.8, 7.9, 2., 2.2), (6.9, 7.9, 1.3, 1.5), (7.5, 7.9, .3, .4))]; b.net(np.array(rows[::-1]), T, (0, 0, 1, .8), round_=70)
    at([(-4.8, 0, 7.6, 1.5, 1.5, -40), (-6., 0, 11.2, 1.1, .85, -25), (-6.6, 0, 13.6, .85, .65, -10), (-6.5, 0, 14.6, .5, .4)], 7, T, (0, 0, .6, .9)); b.hull([(-6., y, 14.5) for y in (-.5, .5)] + [(-6.7, y, 12.6) for y in (-.5, .5)] + [(-9.4, y, 11.8) for y in (-.35, .35)] + [(-9.2, y, 10.9) for y in (-.3, .3)] + [(-7.2, y, 11.4) for y in (-.5, .5)] + [(-7.4, y, 14.) for y in (-.35, .35)], T, 30); [b.rod((-6.2, s * .4, 14.3), (-6.1, s * .5, 15.4), .28, T, 3, .04) for s in (-1, 1)]
    for x, s, k in ((-4.7, -1, -.3), (-4.4, 1, .4), (5.6, -1, .5), (5.3, 1, -.2)): at([(x + k, s * 1.1, -2.9, .5, .45), (x + k, s * 1.1, -1.9, .32, .32), (x, s * 1.1, 2., .42, .4), (x, s * 1.1, 6.6, 1.05, .8)], 5, T, (0, .1, .5, 1))
    b.rod((7.2, 0, 8.6), (9.3, 0, 6.2), .5, T, 4, .35); b.rod((9.3, 0, 6.2), (9.4, 0, 2.8), .4, T, 4, .1)
    at([(.1, 0, 8.8, 1.5, 1.7), (.1, 0, 11., 1., 1.3), (.1, 0, 14.4, 1.05, 1.7), (.1, 0, 15.3, .5, .6)], 8, 'armour', (0, 0, 1, 1)); at([(.1, 0, 15.1, .5, .5), (-.1, 0, 15.9, .8, .7), (0, 0, 17.2, .8, .74), (.1, 0, 18.2, .55, .5), (.1, 0, 19.1, .5, .45)], 7, T, (0, 0, .5, .5))
    for s in (-1, 1): at([(.1, s * 1.6, 14.3, .5, .5), (-.3, s * 1.9, 12.1, .42, .42), (-2.2, s * .9, 11., .3, .3)], 5, T, (.5, 0, .9, .8)); at([(.3, s * 1.5, 9.5, .8, .6), (-1.6, s * 2.2, 7.9, .7, .5), (-1., s * 2.2, 4., .42, .4), (-1.5, s * 2.2, 3.4, .7, .3)], 5, T, (.1, .2, .5, 1))

def tomb(b, hurt=False):
    """A grave with its lid: two steps, a pale slab, a low headstone at one end."""
    b.box((6.4, 16., 1.3), 'tombside', 'tombside', whole=True, lid=dict(part=(0, .1, 1, .2))); z = 1.3
    with b.placed(0, .2, z): b.box((5., 14.6, 1.8), 'tombside', 'slabtop', whole=True, lid=dict(whole=True))
    b.prism(V((-2.9, 6.4), (2.9, 6.4), (2.9, 7.7), (-2.9, 7.7)), 1.3, 5., 'tombside', None, top_=V((-2.5, 6.5), (2.5, 6.5), (2.5, 7.6), (-2.5, 7.6)), whole=True); out = [(-2.7, 5.), (2.7, 5.), (2.5, 6.), (0, 6.5), (-2.5, 6.)]
    for s, y in ((-1, 6.4), (1, 7.7)): P = [(x, y, q) for x, q in out]; b.face(P if s < 0 else P[::-1], 'slabtop', part=(.1, .6, .9, .8))
    for (x0, z0), (x1, z1) in zip(out[1:], out[2:] + out[:1]): b.face([(x0, 6.4, z0), (x0, 7.7, z0), (x1, 7.7, z1), (x1, 6.4, z1)], 'slabtop', part=(.2, .7, .8, .8))
def hit_tomb(b):
    """Its lid has broken across and sunk in at one side."""
    b.box((6.4, 16., 1.3), 'tombside', 'burnt', whole=True, lid=dict(part=(.3, .3, .7, .7)))
    with b.placed(-.1, 4., 1.3, ('x', 3)): b.box((5., 6.6, 1.8), 'burnt', 'burnt', whole=True, lid=dict(part=(0, 0, 1, .45)))
    with b.placed(.2, -3.6, .8, ('y', 7), ('x', -4), ('z', 3)): b.box((5., 7.4, 1.8), 'burnt', 'burnt', whole=True, lid=dict(part=(0, .48, 1, 1)))
    with b.placed(.2, 7., 1.2, ('x', -9), ('y', 4)): b.prism(V((-2.8, -.6), (2.8, -.6), (2.8, .6), (-2.8, .6)), 0, 4.2, 'burnt', 'burnt', top_=V((-2.5, -.5), (1.2, -.5), (1.2, .6), (-2.5, .6)), whole=True, lid=dict(part=(.2, .7, .8, .8)))
def headstone(b, lean=0., paint='gravestone'):
    """A tombstone with a blunt point, without a word on it."""
    with b.placed(0, 0, -.1, ('x', lean), ('y', lean * .25)):
        out = [(-2.65, 0), (2.65, 0), (2.5, 1.), (2.2, 1.2), (1.95, 5.6), (.9, 6.7), (-.9, 6.7), (-1.95, 5.6), (-2.2, 1.2), (-2.5, 1.)]; o, room = b.box_of(paint); uv = lambda x, z: o + V((x + 2.65) / 5.3, 1 - z / 6.8) * room
        for s in (-1, 1): q = out if s < 0 else out[::-1]; P = np.array([(x, s * .42, z) for x, z in q]); t = np.array([(0, i, i + 1) for i in range(1, len(P) - 1)]); U = np.array([uv(*p) for p in q]); b.take(P[t], U[t], 20)
        for (x0, z0), (x1, z1) in zip(out[1:], out[2:] + out[:1]): top = (x1 - x0) ** 2 > .6 * (z1 - z0) ** 2; b.face([(x0, -.42, z0), (x0, .42, z0), (x1, .42, z1), (x1, -.42, z1)], paint, part=(.3, 0, .7, .12) if top else (.02, .2, .1, .9), round_=10)

def fountain(sides, foot, bowls, start=0.):
    """The bowl of a fountain on its foot, carved all round, and above it smaller ones on a pillar. What falls from one to the next is the game's own water, since it moves. foot: (radius, height) from the ground up to its lip, bowls: (radius, height) of each."""
    def make(b):
        b.lathe(foot[:-1], sides, 'carved', round_=30, start=start); (r0, z0), (r1, z1) = foot[-2], foot[-1]; b.lathe([(r0, z0), (r1, z1)], sides, 'carved', part=(0, 0, 1, .2), start=start); b.lathe([(r1, z1), (r1 - .3, z1 - 2.2)], sides, 'carved', part=(0, .3, 1, .6), start=start)
        w = np.radians(start + np.arange(sides) * 360 / sides); b.face(np.c_[np.cos(w) * (r1 - .3), np.sin(w) * (r1 - .3), w * 0 + z1 - 2.1], 'water', whole=True); z = z1 - 2.2
        for r, h in bowls: n = max(6, sides // 2 + 2); b.lathe([(1.5, z), (1.2, h - 2.4), (r * .7, h - 1.3), (r, h)], n, 'carved', part=(0, 0, .5, 1), start=start); w = np.radians(start + np.arange(n) * 360 / n); b.face(np.c_[np.cos(w) * r, np.sin(w) * r, w * 0 + h], 'water', part=(.1, .1, .6, .6)); z = h
    return make

# ---------------------------------------------------------------- roofs on posts
def tent_roof(b, sides, r, z0, z1, field, start=0., bow=0., beams=None, top=.0, under='oldred', rows=2):
    """A roof over so many sides that come to a point, or to a flat top of the radius `top`. bow: how far it hangs in between its edge and its point, as roofs in the east do; its corners rise as much."""
    w = np.radians(start + np.arange(sides + 1) * 360 / sides); o, room = b.box_of(field); k = np.linspace(0, 1, rows + 1)
    for i in range(sides):
        a, c = V(np.cos(w[i]), np.sin(w[i])), V(np.cos(w[i + 1]), np.sin(w[i + 1])); P, U = [], []
        for t in k: z = z0 + (z1 - z0) * (t - bow * 1.1 * np.sin(np.pi * t) * .5) ; R = r + (top - r) * t; m = (a + c) / 2; cols = (0, .5, 1) if bow else (0, 1); P.append([(*((a + (c - a) * s) * R), z + (bow * 2.2 * (1 - t) * abs(2 * s - 1))) for s in cols]); U.append([o + V(.5 + (s - .5) * (1 - t * (1 - top / r)), 1 - t) * room for s in cols])
        P, U = np.array(P), np.array(U); T = [(j, q, j, q + 1, j + 1, q + 1) for j in range(rows) for q in range(P.shape[1] - 1)]
        for j in range(rows):
            for q in range(P.shape[1] - 1): f = np.array([[(j, q), (j, q + 1), (j + 1, q + 1)], [(j, q), (j + 1, q + 1), (j + 1, q)]]); b.take(P[f[..., 0], f[..., 1]], U[f[..., 0], f[..., 1]], 25)
        b.face([P[0][0] * (.99, .99, 1), (0, 0, z0 + .2), P[0][-1] * (.99, .99, 1)], under, round_=5)
        if beams:
            for j in range(rows): b.rod(P[j][0] + (0, 0, .1), P[j + 1][0] + (0, 0, .1), .35 if bow else .3, beams, 3, whole=True)
def panels(b, sides, r, z0, z1, field, start=0., skip=()):
    """Its sides, seen from both."""
    w = np.radians(start + np.arange(sides + 1) * 360 / sides)
    for i in range(sides):
        if i in skip: continue
        p, q = V(np.cos(w[i]), np.sin(w[i]), 0) * r, V(np.cos(w[i + 1]), np.sin(w[i + 1]), 0) * r; b.face([p + (0, 0, z0), q + (0, 0, z0), q + (0, 0, z1), p + (0, 0, z1)], field, whole=True, both=True)
def summerhouse(b): b.lathe([(8.9, 0), (8.9, .5)], 6, 'balusters', 'terracotta', part=(0, .93, 1, 1), round_=10, lids=dict(whole=True)); panels(b, 6, 8.7, .4, 14.6, 'balusters'); tent_roof(b, 6, 10.4, 14.2, 19.3, 'orangeroof', 0, beams='oldred', rows=1)
def pavilion(b):
    """A pavilion in a park: open above its railings, a grey roof with a lantern on it, steps in front."""
    b.lathe([(14.6, 0), (14.6, 1.6)], 6, 'trellis', 'cream', part=(0, .94, 1, 1), round_=10, lids=dict(whole=True)); panels(b, 6, 14., 1.5, 15.4, 'trellis', skip=(4,)); w = np.radians((240, 300)); [b.rod((np.cos(a) * 14, np.sin(a) * 14, 1.5), (np.cos(a) * 14, np.sin(a) * 14, 15.4), .7, 'trellis', 4, part=(0, .1, .06, .9)) for a in w]; p, q = (V(np.cos(a), np.sin(a), 0) * 14 for a in w); b.face([p + (0, 0, 14), q + (0, 0, 14), q + (0, 0, 15.4), p + (0, 0, 15.4)], 'trellis', part=(0, 0, 1, .09), both=True)
    for i, (d, h) in enumerate(((1.1, 1.), (2.2, .5))):
        with b.placed(0, -12.2 - d, 0): b.box((11., 2.2, h), 'trellis', 'fence', parts=[(0, 0, 1, .09)] * 4)
    tent_roof(b, 6, 15.6, 15.1, 22.4, 'greyroof', 0, beams='coping', rows=1, top=3.4); b.lathe([(3.2, 21.8), (3.2, 24.6)], 6, 'trellis', part=(0, 0, 1, .09)); tent_roof(b, 6, 4.5, 24.4, 27.2, 'greyroof', 0, rows=1)
def teahouse(b):
    """A pavilion of an old town in China: five red posts on a stone floor, low walls with a pattern of laths, a green roof whose corners rise."""
    b.lathe([(12.6, 0), (12.3, 1.6)], 5, 'marble', 'terracotta', part=(0, .8, 1, 1), round_=10, start=-90 + 36, lids=dict(part=(0, 0, .8, .7))); w = np.radians(-54 + np.arange(6) * 72); r = 10.4; P = [V(np.cos(a) * r, np.sin(a) * r, 0) for a in w]; [b.rod(p + (0, 0, 1.5), p + (0, 0, 20.6), .8, 'redpost', 6, whole=True) for p in P[:5]]
    for i in range(5):
        p, q = P[i], P[i + 1]
        if i != 4: b.face([p + (0, 0, 1.5), q + (0, 0, 1.5), q + (0, 0, 6.6), p + (0, 0, 6.6)], 'railing', whole=True, both=True)
        b.face([p * 1.02 + (0, 0, 18.4), q * 1.02 + (0, 0, 18.4), q * 1.02 + (0, 0, 20.4), p * 1.02 + (0, 0, 20.4)], 'gild', whole=True, both=True)
    tent_roof(b, 5, 13.6, 19.4, 26.2, 'greentiles', -54, .7, 'ridge'); b.lathe([(.6, 25.6), (.9, 26.4), (.1, 27.2)], 5, 'ridge')
def hipped(b, x, y, z0, z1, ridge_, bow=.6, under='oldred', at=(0, 0)):
    """A roof over an oblong: falls to all four sides from a ridge, whose half length is ridge_. A long side has the field twice, once mirrored."""
    o, room = b.box_of('greentiles'); cx, cy = at; C = [(-x, -y), (x, -y), (x, y), (-x, y)]; R = [(-ridge_, 0), (ridge_, 0), (ridge_, 0), (-ridge_, 0)]
    for i in range(4):
        j = (i + 1) % 4; a, c, e, f = V(*C[i]), V(*C[j]), V(*R[j]), V(*R[i]); long = np.linalg.norm(c - a); deep = np.hypot(np.linalg.norm((a + c) / 2 - (e + f) / 2), z1 - z0); rows = []
        for t in (0, .5, 1): p, q = a + (f - a) * t, c + (e - c) * t; z = z0 + (z1 - z0) * (t - (.12 * bow if t == .5 else 0)); up = 1.2 * bow * (1 - t) ** 2; rows.append([(p[0] + cx, p[1] + cy, z + up), (*(p * .5 + q * .5 + (cx, cy)), z), (q[0] + cx, q[1] + cy, z + up)])
        P = np.array(rows); wide = min(1., long * 8 / 205); k = [np.linalg.norm(r[2] - r[0]) / long for r in P]; u = np.array([[((.5 + (s - .5) * q) * wide if long < 30 else 1 - abs(2 * s - 1) * q, 1 - t) for s in (0, .5, 1)] for q, t in zip(k, (0, .5, 1))]); U = o + u * room
        for m in range(2):
            for n in range(2): g = np.array([[(m, n), (m, n + 1), (m + 1, n + 1)], [(m, n), (m + 1, n + 1), (m + 1, n)]]); b.take(P[g[..., 0], g[..., 1]], U[g[..., 0], g[..., 1]], 25)
        [b.rod(P[m][0] + (0, 0, .15), P[m + 1][0] + (0, 0, .15), .35, 'ridge', 3, whole=True) for m in range(2)]
    if ridge_ > 1: b.rod((cx - ridge_, cy, z1 + .2), (cx + ridge_, cy, z1 + .2), .5, 'ridge', 4, whole=True)
    b.face([(cx - x, cy + y, z0 + .1), (cx + x, cy + y, z0 + .1), (cx + x, cy - y, z0 + .1), (cx - x, cy - y, z0 + .1)], under)
def gate(b):
    """A roof over the road on four red posts."""
    for x in (-12, 12):
        for y in (-5.4, 5.4): b.rod((x, y, 0), (x, y, 21.6), 1.1, 'redpost', 6, whole=True)
    for y in (-5.4, 5.4): b.face([(-17, y - .5, 19.4), (17, y - .5, 19.4), (17, y - .5, 21.6), (-17, y - .5, 21.6)], 'gild', whole=True, both=True)
    hipped(b, 22.8, 7.6, 21.2, 27.8, 3.)
def triple_gate(b):
    """A gate with three passages in one line: four posts, painted beams, a high roof in the middle and a lower one over each side."""
    for x in (-46, -32, 32, 46): b.rod((x, 0, 0), (x, 0, 35.4 if abs(x) < 40 else 26.6), 1.5, 'redpost', 6, whole=True)
    for z0, z1, x0, x1 in ((29.5, 35.4, -33, 33), (22.6, 26.4, -48, -31), (22.6, 26.4, 31, 48)):
        n = round((x1 - x0) / 16); X = np.linspace(x0, x1, n + 1)
        for p, q in zip(X, X[1:]):
            for s in (-1, 1): P = [(p, s * .8, z0), (q, s * .8, z0), (q, s * .8, z1), (p, s * .8, z1)]; b.face(P if s < 0 else P[1::-1] + P[:1:-1], 'gild', whole=True)
        b.face([(x0, .8, z0), (x1, .8, z0), (x1, -.8, z0), (x0, -.8, z0)], 'redpost')
    hipped(b, 39.5, 7.9, 35., 40., 26, .7); [hipped(b, 11.5, 5.6, 26.2, 30.4, 6.4, .6, at=(s * 40.8, 0)) for s in (-1, 1)]
def well(b):
    """A well of brick under a small green roof on five thin posts."""
    st = -54; b.lathe([(5.4, 0), (5.2, 5.4)], 7, 'brick', round_=30); b.lathe([(5.2, 5.4), (4.2, 5.5)], 7, 'brick', part=(0, 0, 1, .2)); b.lathe([(4.2, 5.5), (4., 3.)], 7, 'brick', part=(0, .5, 1, 1)); w = np.radians(np.arange(7) * 360 / 7); b.face(np.c_[np.cos(w) * 4., np.sin(w) * 4., w * 0 + 3.1], 'dark'); [b.rod((np.cos(a) * 4.7, np.sin(a) * 4.7, 5.4), (np.cos(a) * 4.6, np.sin(a) * 4.6, 14.), .25, 'oldred', 4, whole=True) for a in np.radians(st + np.arange(5) * 72)]; tent_roof(b, 5, 6.9, 13.1, 16.6, 'greentiles', st, .5, 'ridge'); b.rod((0, 0, 4), (0, 0, 13.6), .08, 'oldred', 3)
def bell(b):
    """A great bronze bell in its frame, and in a second frame the log that strikes it."""
    for y in (-14., 5.5):
        for s in (-1, 1):
            with b.placed(s * 11.3, y, 0): b.box((2., 2.6, 18.4), 'beam', whole=True)
        with b.placed(0, y, 18.2): b.box((25.6, 3., 2.4), 'beam', 'beam', below='beam')
    with b.placed(0, -14., 0): b.lathe([(6.5, 2.6), (6., 4.6), (5.2, 9.), (4.8, 14.), (3.4, 16.6), (1., 17.4)], 10, 'bellmetal', 'bellmetal', start=18, lids=dict(part=(0, 0, .2, .2))); b.rod((0, 0, 15.8), (0, 0, 18.4), .6, 'bellmetal', 4)
    b.rod((0, -6., 8.), (0, 20., 8.), 1.2, 'beam', 7, whole=True); P = V((-6.5, 5.5, 18.2), (6.5, 5.5, 18.2)); [b.face([p + (-.35, 0, 0), (-.35, 5.5 + d, 8.6), (.35, 5.5 + d, 8.6), p + (.35, 0, 0)], 'chain', whole=True, both=True) for p in P for d in (0,)]
    for y, s in ((-6.02, -1), (20.02, 1)): w = np.radians(np.arange(7) * 360 / 7); q = np.c_[np.cos(w) * 1.15 * -s, w * 0 + y, 8 + np.sin(w) * 1.15]; b.face(q, 'fence', part=(.1, .3, .2, .6), round_=5)
def outhouse(b):
    """A hut of boards with a small window in its door and a roof of old shingles."""
    b.prism(V((-4.6, -4.9), (4.6, -4.9), (4.6, 5.4), (-4.6, 5.4)), 0, 14., 'outboards', None, whole=True); b.face([(-1.8, -5., 9.4), (1.8, -5., 9.4), (1.8, -5., 13.2), (-1.8, -5., 13.2)], 'dark'); [b.face(q, 'outboards', part=(0, 0, 1, .25)) for q in ([(-4.6, -4.9, 14), (4.6, -4.9, 14), (0, -4.9, 16.4)], [(4.6, 5.4, 14), (-4.6, 5.4, 14), (0, 5.4, 16.4)])]
    for s in (-1, 1): q = [(s * 5.3, -6.1, 13.7), (s * 5.3, 6.1, 13.7), (0, 6.1, 16.8), (0, -6.1, 16.8)]; b.face(q if s > 0 else q[::-1], 'oldroof', whole=True, both=True, round_=10)
def lampion(b, kind):
    """A lantern of red paper that hangs in the trees: round, or with a skirt of gilt boards."""
    if kind == 1: b.lathe([(.9, 1.6), (2., 2.2), (2.5, 3.7), (2.1, 5.1), (1., 5.7)], 8, 'lantern', 'oldred', lids=dict(k=4)); b.rod((0, 0, 0), (0, 0, 1.7), .28, 'greentiles', 4); b.rod((0, 0, 5.6), (0, 0, 6.8), .25, 'oldred', 4)
    else: b.lathe([(1., 1.9), (1.3, 2.4), (1.5, 5.)], 6, 'lantern'); b.lathe([(1.6, 3.9), (2.2, 3.7), (1.7, 5.4), (.5, 5.7)], 6, 'gild', 'gild', part=(0, 0, 1, 1)); b.rod((0, 0, .5), (0, 0, 2.), .3, 'redpost', 4); b.rod((0, 0, 5.6), (0, 0, 8.2), .25, 'redpost', 4)
    return dict(shines=True)
def scarecrow(b):
    """Old clothes on a cross of sticks, a hat of straw."""
    b.rod((0, 0, -.4), (0, 0, 13), .25, 'post', 4, whole=True); b.rod((-6.2, 0, 10.7), (6.2, 0, 10.9), .2, 'post', 4, whole=True); b.loft([(0, 0, 6.3, 2., 1.2), (0, 0, 8.6, 1.5, .9), (0, 0, 11., 1.8, .9), (0, 0, 11.7, .6, .5)], 7, 'rags', round_=40)
    for s in (-1, 1): P = np.array([[(s * x, np.cos(a) * r, z + np.sin(a) * r) for a in np.radians(np.arange(6) * 72)] for x, z, r in ((1.2, 10.8, .8), (5.4, 10.7, .75))]); b.net(P if s < 0 else P[:, ::-1], 'rags', (0, 0, 1, .6), True, 40); b.loft([(s * .7, 0, 1.8, .7, .6), (s * .8, 0, 6.6, .9, .8)], 5, 'jeans')
    b.loft([(0, 0, 11.8, .5, .5), (0, 0, 12.8, 1.05, 1.), (0, 0, 14., .9, .9)], 7, 'sandtop'); b.lathe([(2.7, 13.5), (1.1, 14.1), (.9, 15.1)], 8, 'sandtop', 'sandtop'); b.lathe([(1.1, 14.05), (2.7, 13.45)], 8, 'sandtop')
def roadblock(long, posts_, board):
    """A bank of gravel across the road with striped posts in it, and a striped rail in front if `board` says so."""
    def make(b):
        y = np.linspace(-long / 2, long / 2, 7); k = V(.1, .8, 1, .9, 1, .8, .1); rows = [np.c_[x * (.55 + .45 * k) - .6, y, .05 + z * k] for x, z in ((6.9, 0), (2.9, 2.6), (-.6, 3.5), (-3.9, 2.4), (-7.2, 0))]; b.net(np.array(rows), 'berm', round_=70)
        for q in posts_:
            with b.placed(3.5, q, 0): b.box((1., 2.2, 5.2), 'hazard', parts=[(0, 0, .2, 1)] * 4)
        if board: Y = np.linspace(-long * .36, long * .36, round(long / 15) + 1); [b.face([(4.2, p, 3.), (4.2, q, 3.), (4.2, q, 5.), (4.2, p, 5.)], 'hazard', whole=True, both=True) for p, q in zip(Y, Y[1:])]
        return dict(without=['PLANE07', 'PMBERM04'])
    return make
def column(b, x, y, z, high, r=1.9, turn=0, top=True, tilt=()):
    """An old column with its foot and its capital. tilt: turns of a leaning or fallen one, about its foot."""
    with b.placed(x, y, z, *tilt): b.box((r * 2.9, r * 2.9, 1.2), 'marble'); b.lathe([(r * 1.3, 1.2), (r * 1.25, 2.), (r, 2.3), (r * .84, high - 2.)], 9, 'fluted', round_=50); b.lathe([(r * .84, high - 2.), (r * 1.35, high - 1.1)], 9, 'marble', part=(0, .6, 1, 1))
    if top:
        with b.placed(x, y, z, *tilt):
            with b.placed(0, 0, high - 1.1): b.box((r * 2.8, r * 2.8, 1.1), 'marble')
def lintel(b, x, y, z, size, *turns, field='marble'):
    """A block of an old temple, where it lies now."""
    with b.placed(x, y, z, *turns): b.box(size, field, 'marble', below='marble')
def colonnade(b):
    """What stands of the corner of a temple: three columns that carry two beams, one that has fallen, blocks beside it. The ground below is the game's own."""
    for x, y in ((-16., -17.), (12.5, -17.4), (-14.6, 10.)): column(b, x, y, 1., 23.6)
    lintel(b, -1., -17.4, 24.4, (38., 5., 3.), ('z', 1)); lintel(b, -15.4, -1., 24.5, (5., 27., 2.9)); column(b, 11.6, -1., 2.6, 27., 1.7, tilt=(('x', -86), ('z', -28))); lintel(b, 7.4, 3.6, .4, (20., 6.2, 3.), ('y', 7), ('z', -56)); lintel(b, -14., 21., .2, (7., 5.4, 3.), ('x', 9), ('z', 30)); lintel(b, 16.6, 24., .2, (9., 4.4, 2.4), ('z', 20))
def leaning(b):
    """Two tall columns under a beam, a third that leans, blocks that have come down."""
    for x in (-12., 5.4): column(b, x, -13., 0., 31.4, 2.)
    lintel(b, -2.4, -13., 29.4, (26., 4.6, 5.), field='marble'); lintel(b, -11.6, -13., 34.2, (8., 5.6, 1.4)); lintel(b, -12., 4., 0, (5., 30., 2.), ('x', 2)); column(b, -1.6, 14.6, .2, 28., 1.8, tilt=(('y', -17), ('x', 20))); lintel(b, 12.6, 5., .2, (7.4, 7., 3.), ('x', 12), ('z', 24)); lintel(b, 6.4, 17., 0, (5., 9., 2.2), ('z', 12))
def floor_of_temple(b):
    """Slabs of a floor, a column that still stands on it and one that lies beside it."""
    for x, y, a, c, t in ((-9.4, 3.6, 15., 17., 0), (5.6, -7., 15., 15., 2), (-9.6, -8.6, 15., 6.4, -1)): lintel(b, x, y, 2.2, (a, c, 1.9), ('z', t))
    column(b, -11., -9.4, 4., 27.6, 2.1); column(b, 3.2, -2.6, 5.4, 19., 1.8, tilt=(('x', -84), ('z', -12))); lintel(b, 6.6, 18.4, 2.2, (7., 6., 2.4), ('x', 8), ('z', 26)); lintel(b, 14., 4., 1.8, (7., 5., 2.), ('y', -9), ('z', -20))
def foundations(b):
    """The walls of two rooms as high as a man's knee, steps, and a few columns in a row."""
    W = lambda x, y, a, c, h: lintel(b, x, y, 0, (a, c, h), field='sandstone')
    for x, y, a, c, h in ((-27., -14., 4., 50., 9.), (25., -14., 4., 50., 6.4), (-1., -38., 56., 4., 7.6), (-8., 10.6, 36., 3.6, 5.), (-32., 42., 4., 50., 6.), (19., 40., 4., 54., 8.4), (-6.4, 66., 54., 4., 6.)): W(x, y, a, c, h)
    for x, y, h in ((-1., 16., 25.4), (19., 20., 25.), (19., 36., 24.), (19., 50., 23.), (-28., -32., 19.)): column(b, x, y, .6, h, 1.5)
    column(b, -12., 34., 1.6, 20., 1.4, tilt=(('x', -87), ('z', 40))); lintel(b, 4., -12., 0, (13., 9., 2.4), ('z', 12)); lintel(b, -14., 52., 0, (9., 6., 2.6), ('z', -24))
def joshua(b):
    """A Joshua tree: a trunk that forks twice, a tuft of stiff leaves at each end."""
    K = [((0, 0, -.3), (.2, .2, 6.), 1., .8), ((.2, .2, 6.), (-4.6, -6.4, 17.4), .75, .5), ((.2, .2, 6.), (4.9, -.6, 19.6), .75, .5), ((.2, .2, 7.4), (-5.4, 2.6, 19.4), .6, .45)]; [b.rod(p, q, r, 'bark', 5, s, whole=True) for p, q, r, s in K]; b.up = .7
    for (x, y, z), s in (((-5.2, -7., 19.6), 6.2), ((5.8, -.6, 21.4), 5.4), ((-5.8, 2.8, 21.4), 5.6)):
        for t in (20, 80, 140): c, d = np.cos(np.radians(t)) * s * .86, np.sin(np.radians(t)) * s * .86; b.face([(x - c, y - d, z - s * .5), (x + c, y + d, z - s * .5), (x + c, y + d, z + s * .74), (x - c, y - d, z + s * .74)], 'spikes', whole=True, both=True)
        b.face([(x - s * .8, y - s * .8, z + .3), (x + s * .8, y - s * .8, z + .3), (x + s * .8, y + s * .8, z + .5), (x - s * .8, y + s * .8, z + .5)], 'spikes', whole=True)
def stone_lantern(b):
    """A lantern of stone for a garden: four bowed feet, a house with windows, a roof with a knob."""
    T = 'terracotta'; [b.loft([(x * 1.35, y * 1.35, 0, .4, .4), (x * 1., y * 1., 1.5, .45, .45)], 4, T, (0, .5, .3, 1)) for x in (-1, 1) for y in (-1, 1)]; b.lathe([(1.5, 1.3), (1.6, 1.9)], 6, T, T, part=(0, .6, 1, .8)); b.lathe([(1.1, 1.9), (1.1, 3.4)], 4, 'armour', part=(0, .2, 1, .8), start=45, round_=10); b.lathe([(2.3, 3.3), (1.3, 4.2), (.4, 4.7)], 4, T, T, start=45, round_=10); b.lathe([(.4, 4.7), (.45, 5.), (.05, 5.4)], 5, T)

ONE = [(4., 3.2, 4.6, 4.2, 6., 10, dict(top=.3)), (-3.4, 2.6, 4., 2.9, 4.2, 30), (1.4, -4.8, 4., 3.9, 4.8, 0), (8.6, 5.4, 3.2, 2.5, 4.9, 40), (12.2, -.6, 3.2, 2.7, 3.4, 0), (-12.4, -3.4, 3.1, 2.3, 3.2, 15, dict(sides=5))]
TWO = [(-11.8, 2., 3.6, 3.1, 5.7, 0), (-2.8, -6.6, 4.4, 4.8, 5.9, 20, dict(top=.26)), (4.4, -2.6, 4.2, 3.2, 4.3, 30), (-7., -2.2, 3.6, 2.5, 4., -20), (11.2, -2.6, 2.9, 3.2, 3.5, 0), (14.3, 5.4, 2.2, 2., 2.4, 20, dict(sides=5))]
THREE = [(-18.6, -3., 4.8, 4.8, 6., 15, dict(top=.3)), (-13.6, 3.2, 3.4, 3.1, 4.4, 0), (-9.2, .2, 3.3, 2.5, 4., 20, dict(sides=5)), (-2.4, 4., 3.7, 3.4, 4.4, 30), (-1.6, -2.6, 3.9, 2.5, 3.4, -10, dict(sides=5)), (5.4, 4.4, 2.8, 2.1, 2.2, 10), (-26., -3.8, 2.4, 2.2, 2.2, 0)]
FIVE = [(-5.4, 4.2, 5.4, 4.8, 6.1, 0, dict(top=.4)), (-4.6, -3.4, 6.2, 4.2, 5.9, 10, dict(top=.36)), (9.6, -1.6, 5.4, 4.8, 6., 0, dict(top=.16)), (3.6, -.6, 4.4, 3.4, 3.8, 20), (-14., -12.6, 2.7, 2.2, 1.6, 0, dict(sides=5))]
SEVEN = [(1.4, -2.2, 3.9, 4.8, 5.6, 20, dict(top=.34)), (1.2, 7.6, 4.3, 3.8, 5.5, 0, dict(top=.36)), (10., 7.6, 4., 3., 4.4, 10), (-4.4, -3.8, 3.4, 2.7, 3.8, -25), (5.6, -7.2, 4.1, 2.8, 4.4, 0)]
ROUND = dict(round_=85, top=.42)
ALL = {
    'pmhedge01': clipped,
    'pmrocks01': rocks('rock', ONE), 'pmrocks01b': rocks('brownrock', ONE), 'pmrocks02': rocks('rock', TWO), 'pmrocks02b': rocks('brownrock', TWO), 'pmrocks03': rocks('rock', THREE), 'pmrocks03b': rocks('brownrock', THREE), 'pmrocks05': rocks('rock', FIVE), 'pmrocks07': rocks('rock', SEVEN),
    'pmrocks09': rocks('whiterock', [(-4.4, 2.4, 6.6, 6.4, 15.5, 0, dict(round_=42, top=.26, sides=7, belts=((.34, .94), (.68, .72), (.88, .5)), lean=(-.8, .9), jag=.09)), (6.6, -3.2, 5., 4.8, 5.6, 20, ROUND | dict(sides=6, belts=((.55, .84),))), (6.9, 5., 3.3, 3., 4.9, 0, ROUND | dict(sides=5, belts=((.55, .84),)))]),
    'pmrocks10': rocks('whiterock', [(4.6, -4.8, 6.6, 4.4, 5.7, -10, ROUND | dict(sides=7, belts=((.5, .86),))), (4., 3.8, 3.5, 3.1, 5.3, 0, ROUND | dict(sides=6, belts=((.5, .86),))), (-10.4, 1.2, 2.4, 2.3, 3.4, 0, ROUND | dict(sides=5, belts=((.5, .86),)))]),
    'pmboulders': rocks('boulder', [(-.4, -.4, 7., 7.3, 9.9, 10, dict(sides=7, belts=((.34, 1.), (.74, .7)), top=.3, round_=26, lean=(-.7, 1.2), jag=.17)), (-15., -9., 5.5, 5.4, 6.4, 30, dict(sides=6, belts=((.5, .88),), top=.34, round_=26, jag=.15)), (-5.4, 15.4, 3.4, 3.1, 3.6, 0, dict(sides=5, belts=((.5, .88),), top=.45, round_=34))], 34),
    'pmwallstn2_r': lambda b: heap_named(b, 'RUBBLE08', fallen), 'pmwallstn6_ad': lambda b: heap_named(b, 'BOX05', torn), 'pmwalarcd1': arch, 'pmwalcmnt1': slab('concrete', 'coping', foot=.5), 'pmwalcmnt2': slab('ribbed', 'coping', .2),
    'pmwallwd1': boarded('fence'), 'pmwallwd1_s': boarded('fence', True), 'pmwallwd2': boarded('pales', upright='pales'),
    'pmplanter01': planter(4, 10.18, 45), 'pmplanter02': planter(8, 8.45, 0),
    'pmstatuea': angel, 'pmstatuea_d': lambda b: angel(b, True), 'pmstatuer': roman, 'pmstatueg': gargoyle, 'pasoldr': warrior, 'patrcsldr02': rider, 'pattomb': tomb, 'pattomb_d': hit_tomb, 'pattombstn': headstone, 'pattombstn_d': lambda b: headstone(b, 9., 'burntgrave'), 'pmjpnlntn': stone_lantern,
    'pmfountain3': fountain(12, [(6.4, 0), (8.4, 1.), (7., 2.2), (10.2, 5.2), (11.6, 5.6), (12.1, 7.6), (11.2, 7.9)], [(4.6, 15.6)]), 'pmfountain4': fountain(6, [(13., 0), (14.4, 2.4), (18.2, 6.4), (18.6, 7.6), (17.4, 7.9)], [(9.4, 15.2), (4.8, 23.6)]),
    'pmgrruin1': colonnade, 'pmgrruin2': leaning, 'pmgrruin3': foundations, 'pmgrruin4': floor_of_temple, 'pmjoshua': joshua,
    'prg19': rocks('boulder', [(1.9, 4.8, 5.2, 4.7, 4.9, 20, dict(sides=7, belts=((.55, .84),), round_=40)), (-5.6, 5.2, 4., 3.8, 3.9, 0, dict(sides=6, belts=((.55, .84),), round_=40)), (-7., -2.4, 2.9, 2.7, 2.6, 10, dict(round_=40)), (4., -4., 3.2, 2.4, 2.2, -8, dict(round_=40)), (-.8, -7.6, 4.6, 3.1, 2.7, -38, dict(sides=6, round_=40))]),
    'pmgazebo': summerhouse, 'pmpvilion': pavilion, 'pacnsgzbo': teahouse, 'pawdgate': gate, 'paanwdgte02': triple_gate, 'pachwell': well, 'pabell': bell, 'pmouthous': outhouse, 'pachnlntn01': lambda b: lampion(b, 1), 'pachnlntn02': lambda b: lampion(b, 2), 'pmscare': scarecrow,
    'pmbarroad01': roadblock(44, (-13, 0, 13), True), 'pmbarroad02': roadblock(62.8, (-22, -11, 0, 11, 22), True), 'pmbarroad03': roadblock(62.8, (), True),
}
PART = dict(pmgrruin1='CYLINDER02', pmgrruin2='CYLINDER02', pmgrruin3='PLANE01', pmgrruin4='BOX01', pmjoshua='TRUNK', pmstatuer='ROMAN', pmbarroad01='BOX07', pmbarroad02='BOX07', pmbarroad03='BOX07', pmrocks05='BOX01', pmrocks07='ROCKS07')
def heap_named(b, part, make):
    """Several parts of the game's model are one of ours, which takes the place of the first."""
    with b.named(part): return make(b)
