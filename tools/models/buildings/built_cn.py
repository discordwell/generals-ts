# What stands round China's buildings while they are built and while they are sold, for all of them: a fence of bamboo with torn posters and what lies ready behind it (`site`, the game's _a4), a cage of bamboo poles on the bare plate in which the house grows (`cage`, _a6), the crane (`crane`, _a5 and _ab).
#
#   make.py built_cn OUT.glb --state barracks_site_low    one file, and the picture beside it; `--look FOLDER` as of any building
#   built_cn_all.py FOLDER                                all of them, in a minute
#
# All things are painted once, on ONE picture that lies beside the files (china-site.webp): `THINGS` is that store, and a site only says which of them stands where. So a file is nothing but places, and the graphics card has one picture for all of China's sites.
# In snow the same things are painted once more with snow on them (`WINTER`; china-site-snow.webp), and the models for snow have files of their own that name that picture: what the drawing lays on by itself does not stay on thin poles. No map needs both.
# `SITES` has a line for each building, measured at the game's: the path of its fence, its goods (part, thing, where, how it is turned), the blocks of its cage, its plate, its crane. Each part hangs on the game's part of that name and moves with it. It is given as it stands in the end; where the
# game's model has it elsewhere before it moves, the last words of the line say (`low`, `deep`, ...), and then the file is made once more for those models.
import os
from buildings import airfield_china_plate as runways, built_cn_papers, kit as toolbox
from buildings.china_parts import *
from buildings.china_site import NET
from buildings.built_cn_ground import CEMENT, FROST, PITS, SNOW, WINTER, bed, covered, cross, dug, poured, rimed, shaft, snowy, stones

PICTURES = 'china-site', 'china-site-snow'                               # the names of the pictures, without and with snow; beside each NAME-facts has where more snow or sand may lie and how rough all is, NAME-glow what one sees by night
CANES, POLES, GREY, CASE, TAR = rgb(232, 206, 142), rgb(236, 236, 176), rgb(132, 124, 110), rgb(158, 130, 108), rgb(58, 46, 38)
IRON_RED, SEA, RUSTY = rgb(182, 84, 52), rgb(60, 156, 172), rgb(172, 92, 72)


# ---------------------------------------------------------------- paint. a, b, c are places on the thing itself
def sheaf(seed, pitch=1.2):
    """Upright canes side by side, tied together in rows, dark between them, weathered below."""
    def paint(c): q = np.floor(c.a / pitch); k = chance(q, seed=seed); c.lay(c.all, CANES * V(1., .95, .84), .8); c.col = c.col * (.7 + .34 * ridges(c.a - pitch / 2, pitch) + .26 * (k - .5))[:, None]; joints(c, (4.6, c.c + 3 * k, 0), dark=.3, wide=.16); [c.lay(band(h - .34, h + .34, c.c, .08), TAR * 1.35) for h in (5.2, 15.2)]; c.lay(.45 * step(7, 2.4, c.c + 3 * (cloud(c.P, .3, seed, 2) - .5)), rgb(112, 92, 66)); WINTER[0] and (setattr(c, 'col', mix(c.col, FROST, .36) * 1.1), snowy(c, step(.1, .5, band(4.6, 5.9, c.c, .3) + band(14.6, 15.9, c.c, .3) - 1.6 * step(.36, .56, cloud(c.P * V(1, 1, .4), .3, seed + 1, 2))), .75), snowy(c, step(.2, -.2, c.c - 2.6 - 4 * (cloud(c.P, .16, seed, 3) - .5)), .9), setattr(c, 'glow', c.col * .11))
    return paint
def cane(tone=1.):
    """A pole of bamboo along its length: knots, green below some of them. By night it is pale in the dark as the game's is, or one would not see how far a house is."""
    return lambda c: (c.lay(c.all, POLES * tone, .7), c.lay(.75 * step(.9, .45, np.abs((c.a - 1.3 + 8) % 8 - 1.2)), rgb(146, 148, 82)), joints(c, (3.2, c.a, 1.3), dark=.45, wide=.24), blotch(c, 1.03, .9, .2, 4), rimed(c), pale(c, tone))
def pale(c, much): c.glow = c.glow + c.col * (V(.18, .19, .21) if WINTER[0] else .22) * much; c.lies -= 1
# Snow is painted here, since the drawing's own does not stay on what is thin. `c.glow` is for the nights: a cage in snow is the palest thing far and wide.
def planked(base, wide=1.7, cut=5.4):
    """Sawn boards, no two alike, with their ends."""
    def paint(c): q = np.where(np.abs(c.LN[:, 2]) > .5, c.b, c.c); i = np.floor(q / wide); c.lay(c.all, base, .9); c.col = c.col * (.8 + .36 * chance(i, seed=5))[:, None]; joints(c, (wide, q, 0), dark=.45, wide=.17); joints(c, (cut, c.a + 2.1 * (i % 3), 0), dark=.35, wide=.15); blotch(c, 1.08, .84, .16, 4)
    return paint
def at_home(paint):
    """A paint of China's finished airfield, which knows its places on that one's ground"""
    def over(c):
        c.P = np.c_[c.L[:, :2], 0 * c.L[:, 0]]; c.x, c.y, c.z = c.P.T; runways.STATE[0] = 'whole'; lies, marks = c.lies.copy(), (runways.LINE, runways.CRISP); runways.LINE, runways.CRISP = rgb(255, 186, 30), rgb(255, 255, 248)          # fresh: seen through a cage and its dust they have to be stronger than on the finished one
        try: paint(c)
        finally: runways.LINE, runways.CRISP = marks
        c.col = c.col * 1.1; c.lies = lies - .85
    return over
RUNWAY, FAR, STAR = ((-40.5, 82.4), (runways.LANES[0] - 17.25, runways.LANES[0] + 17.25)), ((-40.5, 82.4), (runways.LANES[1] - 17.25, runways.LANES[1] + 17.25)), ((-40.5, 21.2), (-31.7, -8.2))          # these fields show what is painted on the airfield; one runway is as the other
def marked(b, field, paint, fine): (x0, x1), (y0, y1) = field; b.add([panel(put(((x0 + x1) / 2, (y0 + y1) / 2, 0)), area_(-(x1 - x0) / 2, (x1 - x0) / 2, -(y1 - y0) / 2, (y1 - y0) / 2))], at_home(paint), fine=fine)
def beam(b): plain(b, (0, 20), (-.8, .8), (-.3, 1.3), lambda c: (steel(rgb(134, 136, 132), .9)(c), np.multiply(c.col, (1 - .35 * (np.abs(c.LN[:, 2]) < .5))[:, None], out=c.col)), fine=.6)
def sheet_steel(base):
    """The ribbed side of a steel box, with rust where paint has come off."""
    return lambda c: (corrugated(base, 1.9, seed=6, rust=.4)(c), c.lay(.5 * step(.6, .8, cloud(c.P, .3, 9, 3)), RUST), np.multiply(c.col, (1 - .3 * step(1.2, .2, np.minimum(c.c, 10.8 - c.c)) * (np.abs(c.LN[:, 2]) < .5))[:, None], out=c.col))
def framed(c):
    """A crate: boards in a frame with a brace."""
    u, v = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a), np.where(np.abs(c.LN[:, 2]) > .5, c.b, c.c - 5.4); planked(CASE, 1.9)(c); e = 5.8 - np.maximum(np.abs(u), np.abs(v) * 1.07); on = np.maximum(step(1.5, 1.35, e), step(.85, .7, np.abs(u - v) * .7)); c.col = mix(c.col, CASE * 1.16, .9 * on); c.col = c.col * (1 - .5 * np.exp(-((e - 1.45) / .14) ** 2) - .35 * np.exp(-((np.abs(u - v) * .7 - .8) / .12) ** 2) * (e > 1.5))[:, None]; blotch(c, 1.06, .84, .2, 6)
def toned(paint, k): return lambda c: (paint(c), np.multiply(c.col, k, out=c.col))


# ---------------------------------------------------------------- the things, each where its own 0 is
def plain(b, x, y, z, paint, sides='news', at=None, **k):
    """A box of flat faces without cut edges: its top and those of its sides that are named (n: smaller x, s: larger x, e: smaller y, w: larger y)."""
    X, Y, Z = (sum(q) / 2 for q in (x, y, z)); lx, ly, lz = (np.ptp(q) / 2 for q in (x, y, z)); way = {'n': ((x[0], Y, Z), (-1, 0), ly), 's': ((x[1], Y, Z), (1, 0), ly), 'e': ((X, y[0], Z), (0, -1), lx), 'w': ((X, y[1], Z), (0, 1), lx)}
    b.add([panel(put((X, Y, z[1])), area_(-lx, lx, -ly, ly))] + [panel(on_wall(p, n), area_(-l, l, -lz, lz)) for p, n, l in map(way.get, sides)], paint, at, **k)
def stick(b, long, r, n, paint, open_=(), **k):
    """A bar along X with n sides and no ends. open_: those of its sides that nobody sees, from the lowest on."""
    s = np.linspace(0, 2 * np.pi, n + 1) - np.pi / 2 + (np.pi / 4 if n == 4 else 0); ring = np.c_[np.cos(s), np.sin(s)]; net = np.array([np.c_[np.full(n + 1, x), ring * r] for x in (0, long)]); g = grid(net, np.broadcast_to(np.c_[0 * s, ring], net.shape)); g.tri = g.tri[[i for i, t in enumerate(g.tri) if (t % (n + 1)).min() not in open_]]; b.add([g], paint, **k)
def wall(b, seed):
    """Half of 15 units of the fence, 18 high: its inner side; turned round it is the outer one."""
    b.add([panel(on_wall((7.5, .3, 10), (0, 1)), area_(-7.5, 7.5, -8, 8))], sheaf(seed), fine=.8); stone = rubble(rgb(168, 156, 132), (2.9, 1.7), seed); b.add([panel(on_wall((7.5, .7, -.2), (0, 1)), area_(-7.5, 7.5, -2.6, 2.6)), panel(put((7.5, .5, 2.4)), area_(-7.5, 7.5, -.2, .2))], stone, fine=.7)
def papers(b, i):
    """A cluster of old posters (built_cn_papers.py) as one flat piece with their outline. So nothing lies a finger before something else, which flickers from afar."""
    drawn, there, (w, h) = built_cn_papers.cluster(i); k = built_cn_papers.POINTS; M = on_wall((w / 2, .16, 0), (0, 1))
    def paint(c):
        u, v = w - c.a, c.c; y, x = np.clip(((h - v) * k).astype(int), 0, drawn.shape[0] - 1), np.clip((u * k).astype(int), 0, drawn.shape[1] - 1); sheaf(3)(c); on = there[y, x]; c.col = c.col * .6; c.lay(on, np.minimum(drawn[y, x] ** .8 * 1.2, .97), .9); c.lay(.35 * step(2.6, .6, v + 2 * (cloud(c.P, .4, i, 2) - .5)), rgb(120, 98, 70)); c.lies -= 1; c.bare = c.all * .6
        c.glow = c.col * (V(.05, .045, .05) if WINTER[0] else 0.)
        if WINTER[0]: c.col = mix(c.col, FROST, .1) * 1.08
    sh = panel(M, built_cn_papers.outline(i) - (w / 2, 0)); sh.normal = unit(sh.normal + V(0, 0, .6)); b.add([sh], paint, fine=1.)           # they look up a little, or on a fence that stands in its own shade they would be black by day; farther up the moon makes them the palest thing of the night
def coping(b): plain(b, (0, 15), (-.6, .6), (17.5, 18.3), planked(rgb(216, 192, 146), 1.3, cut=7.5), 'ew', fine=.7)
def fence_post(b): plain(b, (-.65, .65), (-1.05, 1.05), (-2, 19.2), toned(planked(WOOD, 1.1, cut=90), .62), fine=.6)
def container(base):
    def made(b):
        def bare(paint): return lambda c: (paint(c), np.subtract(c.lies, 0 if WINTER[0] else .8, out=c.lies))          # their colour is the one thing that is seen from afar in a desert
        plain(b, (-19.2, 19.2), (-5.4, 5.4), (0, 10.9), bare(sheet_steel(base)), 'ew', fine=.62); edge = bare(toned(steel(base, .4), .72))
        for x, side in ((-19.3, 'n'), (19.3, 's')):
            def doors(c): sheet_steel(base * .92)(c); c.col = c.col * (1 - .6 * np.exp(-(c.b / .25) ** 2))[:, None]; [c.lay(band(y - .22, y + .22, c.b, .06), STEEL_) for y in (-3.6, -1.6, 1.6, 3.6)]
            plain(b, (x - .01, x + .01), (-5.5, 5.5), (0, 11), doors, side, fine=.6)
        for y in (-5.3, 5.3): plain(b, (-19.5, 19.5), (y - .45, y + .45), (10.3, 11.3), edge, 'news', fine=.5)
        for x in (-19.2, 19.2): plain(b, (x - .5, x + .5), (-5.2, 5.2), (10.3, 11.3), edge, 'ns', fine=.5); [plain(b, (x - .5, x + .5), (y - .5, y + .5), (0, 11.2), edge, 'news', fine=.4) for y in (-5.3, 5.3)]
    return made
def pipes(b, n=10, r=2.95):
    """Three pipes of fresh concrete, one on two others; their dark ends are painted."""
    def skin(c): q = np.hypot(c.b, c.c); ends = np.abs(c.LN[:, 0]) > .5; heavy(rgb(206, 203, 192), None)(c); joints(c, (9.2, c.a, 0), dark=.25, wide=.3); inside = ends * step(r * .82, r * .74, q); c.lay(inside, DARK * (.7 + .5 * step(r * .2, r * .8, -c.c))[:, None]); c.lies -= inside
    b.round([(0, 0), (0, r), (18.4, r), (18.4, 0)], [put(p) for p in ((-9.2, -r * 1.01, r), (-8.8, r * 1.01, r), (-9, 0, r * 2.72))], skin, n, w=0, fine=.6)
def stacked_canes(b, r=1.3):
    """Thick bamboo, four courses, tied twice."""
    g = np.random.default_rng(6); tie = lambda c: [c.lay(band(x - .35, x + .35, c.a, .08), TAR * 1.5) for x in (4.6, 14.2)]
    for k in range(3):
        places = [put((-9.4 + g.uniform(-.6, .6), y, i * r * 1.7 + .1), turned(('x', 180 * (k == 1)))) @ put((0, 0, -2 * r if k == 1 else 0)) for i in range(4) for j, y in enumerate((np.arange(4 - i + 1) - (4 - i) / 2) * 2.05 * r) if (i + j) % 3 == k]; s = np.linspace(-.2, 1.2, 5) * np.pi; ring = np.c_[np.cos(s), np.sin(s)]; net = np.array([np.c_[np.full(5, x), ring * r + (0, r)] for x in (0, 18.8)]); paint = toned(lambda c: (cane()(c), np.multiply(c.glow, 0, out=c.glow)), V(.95, .85, .68) * (.84, 1, 1.12)[k])
        if k == 1: places = [M @ put(turn=about('x', 180)) @ put((0, 0, -2 * r)) for M in places]
        b.add([grid(net, np.broadcast_to(np.c_[0 * s, ring], net.shape))], lambda c, paint=paint: (paint(c), tie(c)), places, fine=.5); ends = [panel(on_wall((x, 0, r), (d, 0)), [(r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 6)[:-1] + .3]) for x, d in ((0, -1), (18.8, 1))]; b.add(ends, lambda c: (c.lay(c.all, CANES * .9), c.lay(step(r * .62, r * .5, np.hypot(c.b, c.c - r)), TAR)), places, fine=.5)
def boards(b): plain(b, (-9.4, 9.4), (-4, 4), (.1, 6.3), planked(rgb(150, 142, 126), 1.25), fine=.75); [plain(b, (-3.2, 3.2), (-.85, .85), (0, .7), planked(rgb(160, 150, 130), 1.7), 'ewns', put((x, y, 0), turned(('z', t))), fine=.6) for x, y, t in ((-1.4, 6.1, 16), (4.6, 5.8, -24))]
def blocks(b):
    def skin(c): u, v = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a), np.where(np.abs(c.LN[:, 2]) > .5, c.b, c.c); j = np.floor(v / 1.6); c.lay(c.all, rgb(210, 204, 182), .9); c.col = c.col * (.82 + .26 * chance(np.floor(u / 3.2 + .5 * (j % 2)), j, seed=3))[:, None]; joints(c, (1.6, v, 0), (3.2, u + 1.6 * (j % 2), 0), dark=.42, wide=.2); blotch(c, 1.05, .88, .2, 5)
    plain(b, (-8, 8), (-4, 4), (0, 6.4), skin, fine=.75); [plain(b, (-1.6, 1.6), (-.8, .8), (0, 1.6), skin, at=put((x, y, 0), turned(('z', t))), fine=.6) for x, y, t in ((-3.4, 6.4, 34), (2.2, 6.8, -28), (5.4, 6, 70))]
def girders(b):
    """Three steel beams in red lead, their outline an I."""
    w, h, t = 1.25, 1.25, .5; o = [(-w, -h), (w, -h), (w, -h + t), (.35, -h + t), (.35, h - t), (w, h - t), (w, h), (-w, h), (-w, h - t), (-.35, h - t), (-.35, -h + t), (-w, -h + t)]; b.bar((0, 0, 0), (19.6, 0, 0), o, steel(rgb(182, 88, 62), .6), w=0, at=[put((-9.8, -2.1, h), turned(('z', -2))), put((-9.6, 2, h), turned(('z', 3))), put((-9.9, .2, 3.05 * h), turned(('z', -3.5)))], fine=.55)
def timber(b): plain(b, (0, 19.6), (-1.25, 1.25), (-1.2, 1.3), planked(rgb(116, 94, 74), 1.25, cut=40), at=[put((-9.8, -2.2, 1.2), turned(('z', -2))), put((-9.8, 1.9, 1.2), turned(('z', 3))), put((-9.6, -.4, 3.7), turned(('z', 1.5)))], fine=.6)
def tubes(b):
    b.round([(0, 0), (0, 1.05), (12.6, 1.05), (12.6, 0)], [put((-6.3, -1.08, 1.05)), put((-6.1, 1.08, 1.05)), put((-6.4, 0, 2.85))], lambda c: (steel(rgb(186, 124, 86), .5)(c), c.lay(step(.72, .6, np.hypot(c.b, c.c)), DARK)), 6, w=0, fine=.55)
def crate(b): plain(b, (-5.9, 5.9), (-5.7, 5.7), (0, 10.7), framed, fine=.8)
def cases(b): plain(b, (-1.55, 1.55), (-1.55, 1.55), (0, 3), lambda c: (planked(CASE * 1.12, 1.05)(c), np.multiply(c.col, (1 - .4 * np.exp(-((np.maximum(np.abs(np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a)), 0) - 1.05) / .12) ** 2))[:, None], out=c.col)), at=[put((x, y, z), turned(('z', t))) @ np.diag([k, k, k, 1.]) for x, y, z, t, k in ((3.6, .6, 0, 25, 1.2), (-.6, -2.2, 0, 0, .95), (3, -2.8, 0, 32, .95), (-4.4, 1.2, 0, 32, .9), (1.3, -2.6, 2.8, 8, .9))], fine=.9)
def deck(b):
    """A block of old grey beams on which the crane stands: it goes two units into the ground."""
    def skin(c): top = np.abs(c.LN[:, 2]) > .5; side = np.abs(c.LN[:, 0]) > .5; course = np.floor((c.c + 1) / 1.7); ends = ~top & (side == (course % 2 == 0)); c.lay(c.all, GREY, .95); q = np.where(top, c.a, c.c + 1); c.col = c.col * (.78 + .4 * chance(np.floor(q / 1.7), np.where(ends, np.floor(np.where(side, c.b, c.a) / 1.9), 0), seed=5))[:, None]; joints(c, (1.7, q, 0), (1.9, np.where(ends, np.where(side, c.b, c.a), .95), 0), dark=.5, wide=.18); blotch(c, 1.12, .76, .16, 8, .9)
    plain(b, (-9.85, 9.85), (-8.25, 8.25), (-2, 4.25), skin, fine=.62)
def generator(b):
    """A diesel in a cabinet of dark green sheet steel: a frame, black louvres on all sides, a pale lid with a stub of a pipe and the soot round it."""
    shell = rgb(84, 98, 80)
    def skin(c):
        long = np.abs(c.LN[:, 0]) < .5; u, w, z = np.where(long, c.a, c.b), np.where(long, 3.4, 2.95), c.c - 4.2; steel(shell, .5)(c); on = np.minimum(w - .7 - np.abs(u), np.minimum(z - 1.5, 7.5 - z)); slat = (z - 1.5) % 1.2; c.lay(step(-.02, .1, on), rgb(16, 17, 17), .9); c.lay(step(.0, .12, on) * step(.42, .3, slat), rgb(122, 132, 110)); c.lay(step(.05, .12, on) * (np.abs(u) < .2), shell * .8)
        c.col = c.col * (1 - .55 * np.exp(-(np.minimum(on, 0) / .16) ** 2) * (on <= 0))[:, None]; c.lay(.5 * step(1.2, .1, z + 1.2 * (cloud(c.P, .5, 7, 2) - .5)), rgb(70, 52, 36)); c.lies -= .6 * (on > 0)
    def lid(c): steel(rgb(206, 200, 172), .35)(c); q = np.hypot(c.a - 1.2, c.b - .6); c.lay(.85 * step(3.2, .8, q + 1.6 * (cloud(c.P, .6, 3, 2) - .5)) * (np.abs(c.LN[:, 2]) > .5), rgb(34, 31, 29)); c.col = c.col * (1 - .35 * (np.abs(c.LN[:, 2]) < .5))[:, None]
    plain(b, (-3.4, 3.4), (-2.95, 2.95), (4.2, 12.4), skin, fine=1.1); plain(b, (-3.75, 3.75), (-3.3, 3.3), (12.3, 13), lid, fine=.8); b.round([(12.9, .62), (15.1, .62), (15.1, 0)], put((1.2, .6, 0), UP_), lambda c: (steel(rgb(96, 84, 76), .9)(c), c.lay(step(14.6, 15., c.a), rgb(24, 22, 21))), 6, w=0, fine=.8)
def exhaust(b): b.round([(4, .95), (12.6, .95), (12.6, .6), (17.4, .6), (18.2, .95), (18.2, 0)], put(turn=UP_), toned(steel(rgb(120, 112, 104), .8), .85), 7, w=0, fine=.7)
def pit(b): b.floor([(3.7 * math.cos(t), 3.7 * math.sin(t)) for t in np.radians(np.arange(0, 360, 40))], .2, rgb(40, 34, 30), fine=.5); debris(b, (0, 0, .2), (4.7, 4.7), 11, (1.3, 2.6), heavy(rgb(158, 144, 122), None), 7)
def plate(b, seed): b.add([panel(put((10, 10, 0)), area_(-10, 10, -10, 10))], poured(seed), fine=.62)
def kerb(b): b.add([panel(on_wall((10, 0, -.9), (0, -1)), area_(-10, 10, -.9, .9))], toned(heavy(CEMENT, None), .8), fine=.6)
def walk(b):
    """The planks round the top of a cage; in winter snow lies thick on them and hangs over the outer bar in an uneven lip, here deep, there hardly at all."""
    if not WINTER[0]: return plain(b, (0, 32), (-.95, .95), (-.15, .2), lambda c: (planked(rgb(222, 212, 158), .95, cut=7)(c), pale(c, .8)), 'ew', fine=.8)
    xs = (0, 3.1, 7.4, 10.2, 14.9, 18.3, 23.1, 27.2, 32); hang = (.2, .75, .1, .25, .95, .3, .05, .6, .2); high = (.55, .8, .3, .55, .85, .6, .25, .7, .55); b.add(sheet_up([[(x, y, z) for y, z in ((-1.3 - .25 * q, -.25 - q), (-1.45 - .2 * q, .45 * h), (-.3, h), (.9, .1))] for x, q, h in zip(xs, hang, high)]), lying, fine=.7)
def lying(c):
    """Snow on planks, blown off here and there, bluer where it hangs over"""
    planked(rgb(200, 190, 150), .95, cut=7)(c); snowy(c, step(.76, .6, cloud(c.P * V(.6, 1, 1), .3, 33, 3))); c.col = c.col * (1 - V(.2, .12, .03) * step(.1, -.9, c.c)[:, None]); c.glow = c.col * V(.18, .19, .21); c.lies -= 1
DRIPS = ((1.3, 3.4), (.7, 2.3, 4.3, 1.5, .5), (3.7, .8, 1.9), (.9, 2.9, 1.4, .6))        # how long the icicles of a group are
def drip(b, n):
    """A few icicles side by side, no two alike: white where they hang from the bar, blue as glass at their tips"""
    g = np.random.default_rng(20 + n); x, sheets = 0., []
    for l in DRIPS[n]: w = .3 + .09 * l; sheets.append(panel(put((0, 0, 0), np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1)), [(x + w, .1), (x, .1), (x + w * g.uniform(.3, .7), -l)])); x += w + g.uniform(.15, .8)
    for sh in sheets: sh.normal = unit(sh.normal + V(0, 0, 3))
    b.add(sheets, lambda c: (c.lay(c.all, mix(SNOW, rgb(122, 158, 198), step(0, -2.6, c.c)), .35), setattr(c, 'glow', c.col * V(.16, .175, .21)), np.subtract(c.lies, 1, out=c.lies)), fine=.9)
def planks_(b):
    """Three grey planks laid over the bars of one level, with gaps between them"""
    def skin(c): planked(rgb(172, 162, 142), 1.45, cut=90)(c); c.lay(.5 * step(5.2, 5.6, np.abs(c.a)), rgb(84, 74, 62)); pale(c, .5); WINTER[0] and snowy(c, step(.52, .42, cloud(c.P, .25, 35, 3)) * step(.5, .8, c.N[:, 2]))
    for i, (x, y, t) in enumerate(((.2, -1.95, 1.2), (-.4, 0, -.8), (.3, 1.85, .6))): plain(b, (-5.9, 5.9), (-.72, .72), (0, .3), skin, 'ew', put((x, y, 0), turned(('z', t))), fine=.7)
def net(b, seed):
    """A green net tied to a bar at three points: it sags between them and hangs in folds. In winter it is paler, with a soft drift along its upper edge and a little snow down the folds."""
    g = np.random.default_rng(seed); low = [(x, -3.3 + g.uniform(-.45, .45)) for x in (-6.7, -3.2, .6, 3.9, 6.8)]; M = on_wall((7, 0, -3.5), (0, 1))
    def cloth_(c):
        fold = cloud(np.c_[c.a * .5 + .05 * c.c, c.c * .03, c.a * 0 + seed], 1., seed, 2); c.lay(c.all, NET * 1.2, .95); c.col = c.col * (.62 + .72 * fold)[:, None]; blotch(c, 1.06, .9, .1, seed + 2); joints(c, (.9, c.c + .25 * fold, 0), (.9, c.a, 0), dark=.06 if WINTER[0] else .14, wide=.2); c.lay(.6 * step(-.35, -.1, c.c), rgb(66, 84, 62)); c.lies -= 1
        if WINTER[0]: c.col = mix(c.col, FROST * V(1, 1, .9), .26); snowy(c, np.maximum(step(-2., -.1, c.c + .9 * (cloud(c.P * V(1, 1, 0), .35, seed, 2) - .5)), .45 * step(.56, .78, fold) * step(-7, -1, c.c)), .85); c.glow = c.col * .12
    sh = panel(M, [*low, (7, 3.5), (3.4, 2.95), (0, 3.4), (-3.6, 2.9), (-7, 3.5)]); sh.normal = unit(sh.normal + V(0, 0, 4)); b.add([sh], cloth_, fine=.55)           # light falls through it: as an upright wall it would be a black square from its shaded side
UP_ = about('y', -90)
def drum(b): b.round([(3.6, 6.5), (6.4, 6.2), (6.4, 2.8)], put(turn=UP_), lambda c: (heavy(rgb(160, 154, 140), None, None, 8)(c), blotch(c, 1.1, .74, .2, 9, .9)), 10, w=.3, fine=.7)
def weight(b, n=5, paint=rgb(196, 188, 52)):
    """Cast plates side by side, closed on all sides: the crane lies folded while it waits, and one sees it from below."""
    def skin(c): steel(paint, .4)(c); q = (c.b + 6.8) % (13.6 / n); gap = np.minimum(q, 13.6 / n - q) + 9 * (np.abs(c.LN[:, 1]) > .5); c.col = c.col * (.88 + .22 * dice(np.floor((c.b + 6.8) / 13.6 * n)[:, None], 3))[:, None] * (1 - .6 * np.exp(-(gap / .18) ** 2))[:, None]; c.lay(.45 * step(.58, .74, cloud(c.P, .45, 9, 3)), paint * .6); c.lies -= 1 if WINTER[0] else .5; c.glow = c.col * (.24 if WINTER[0] else .07)
    b.box((-4.3, 4.3), (-6.8, 6.8), (-2.6, 2.6), skin, w=.35, fine=.75)
def hook(b): b.round([(-3, 0), (-2.8, .95), (-1, 1.35), (.3, .6), (.3, 0)], put(turn=UP_), lambda c: (c.lay(c.all, rgb(226, 178, 44)), c.lay(step(-1.9, -2.1, c.a), DARK)), 7, w=0)
iron = lambda c: (steel(IRON_RED, .45)(c), blotch(c, 1.12, .84, .3, 6), WINTER[0] and (rimed(c, .42, 9, .14), snowy(c, step(.64, .7, cloud(c.P, .5, 12, 2)), .7), setattr(c, 'glow', c.col * V(.27, .24, .25))))

# name: (how it is made, whether one sees it from all sides)
THINGS = {'wall1': (lambda b: wall(b, 3), 0), 'wall2': (lambda b: wall(b, 8), 0), 'post': (fence_post, 0), 'coping': (coping, 0), **{f'papers{i}': (lambda b, i=i: papers(b, i), 0) for i in range(len(built_cn_papers.CLUSTERS))}, 'red box': (container(RUSTY), 0), 'blue box': (container(SEA), 0), 'pipes': (pipes, 0), 'canes': (stacked_canes, 0), 'boards': (boards, 0), 'blocks': (blocks, 0),
          'girders': (girders, 0), 'timber': (timber, 0), 'tubes': (tubes, 0), 'crate': (crate, 0), 'cases': (cases, 0), 'deck': (deck, 0), 'generator': (generator, 0), 'exhaust': (exhaust, 0), 'stones': (stones, 0), 'pit': (pit, 0), 'bed': (bed, 0), **{f'plate{i}': (lambda b, i=i: plate(b, 3 * i), 0) for i in (1, 2, 3)}, 'kerb': (kerb, 0), **{f'pit {q}': (dug(q), 0) for q in PITS}, 'shaft': (shaft, 0), 'beam': (beam, 1),
          'runway': (lambda b: marked(b, RUNWAY, runways.apron, .4), 0), 'star': (lambda b: marked(b, STAR, runways.middle, .42), 0), **{f'drip{i}': (lambda b, i=i: WINTER[0] and drip(b, i), 1) for i in range(len(DRIPS))}, 'planks': (planks_, 0),
          'pole': (lambda b: stick(b, 16, .68, 5, cane(1.04), fine=.7), 1), 'bar': (lambda b: stick(b, 16, .62, 4, cane(.98), (0,), fine=.7), 1), 'long bar': (lambda b: stick(b, 32, .62, 4, cane(.98), (0,), fine=.7), 1), 'brace': (lambda b: stick(b, 16, .46, 4, cane(.86), fine=.6), 1), 'walk': (walk, 0), 'net1': (lambda b: net(b, 3), 1), 'net2': (lambda b: net(b, 7), 1),
          'leg': (lambda b: stick(b, 18, .5, 4, iron, fine=.7), 1), 'lace': (lambda b: stick(b, 7, .34, 3, toned(iron, .92), fine=.7), 1), 'rope': (lambda b: stick(b, 24, .26, 3, toned(steel(BLACK_, .2), .7), fine=.4), 1), 'drum': (drum, 0), 'weight': (weight, 1), 'hook': (hook, 1)}

THIN = {'net1', 'net2', *(f'drip{i}' for i in range(len(DRIPS)))}         # one face, drawn from both sides: a material of its own
STANDING = {'coping', 'post', 'red box', 'blue box', 'pipes', 'canes', 'boards', 'blocks', 'girders', 'timber', 'tubes', 'crate', 'cases', 'deck', 'generator', 'pit', 'drum', 'weight', 'beam'}          # on these snow lies in winter; what a cage and a crane are made of knows itself how

# ---------------------------------------------------------------- the store: every thing painted once on one picture
class Store:
    """mesh: {thing: (places, normals, coordinates, triangles)}, each where its own 0 is; pictures: colour, where snow lies and how rough it is, what shines by night. winter: all of it with snow on it"""
    def __init__(s, grey=False, winter=False):
        WINTER[0], s.name = winter, PICTURES[winter]; b = Building(heavy(), pages=1); b.hurt = False; b.look |= dict(bright=.96, side=.93, deep=.42, dusty=.34, dusthigh=4.5); at, x, y, deep = {}, 0., 0., 0.
        for name, (make, _) in THINGS.items():
            b.on(name); since = len(b.pieces); make(b)
            if len(b.pieces) == since: continue                           # only in winter
            P = np.concatenate([v_lean(M, sh.at) for p in b.pieces[since:] for sh in p.sheets for M in p.places]); lo, hi = P.min(0), P.max(0)
            if x + np.ptp((lo[0], hi[0])) > 150: x, y, deep = 0., y + deep + 9, 0.
            at[name] = V(x - lo[0], y - lo[1], 0); x += hi[0] - lo[0] + 9; deep = max(deep, hi[1] - lo[1])
            for p in b.pieces[since:]: p.places = [put(at[name]) @ M for M in p.places]
            for p in b.pieces[since:] if winter and name in STANDING else (): p.paint = covered(p.paint, p.sheets)
        b.closed = [name for name, (_, all_) in THINGS.items() if all_]; (parts, s.pictures), = toolbox_finish(b, grey); s.mesh, s.files = {k: (P - at[k], *rest) for k, (P, *rest) in parts.items()}, {}; WINTER[0] = False
toolbox_finish, toolbox_write = toolbox.finish, toolbox.write


# ---------------------------------------------------------------- one line for each building
class Site:
    """model: the game's name of the building. fence: its path, its inner side to the left; high: how high it is. goods: (part, thing, x, y, turn). cage: {part: ((x, x), (y, y), (z, z), how far elsewhere it lies before it rises)}, or its plan, None in place of both. plate: (part, outline, height, how far elsewhere); more: others beside it. marks: fields of the plates that show something else, a pit or a runway (`FIELDS`): (thing, (x, x), (y, y), quarter turns), None for a hole. beams: girders on the plate, (from, to). bay: how far apart the poles stand. crane: where it stands, where its arm looks.
    how: for each kind of file the forms in which it begins: {'': models, 'low': models}, where models are the ends of their names. sheets: what else of the game's cage has to go: its snow where that is not called after the part below it (SCAFF..), a picture of the tower that is being built. turn: 3 for a building that the game places at -45 degrees, 0 for one at -135: the pits are painted as they are seen so (built_cn_ground.py).
    free: the blocks of its cage are one cage, lighter than the others, and no bar of its roof runs over this field (x, x), (y, y). planks: {part: how much of each of its levels is laid with planks, from above}. On a snowy night the game's propaganda center has the crane of the speaker tower, so that file stands for it too."""
    def __init__(s, model, high, fence, goods, cage, plate=(), crane=None, how=None, posters='POSTERS', more=(), bay=14.8, marks=(), beams=(), sheets=(), turn=0, free=None, planks=None): s.model, s.high, s.fence, s.goods, s.cage, s.plate, s.crane, s.how, s.posters, s.more, s.bay, s.marks, s.beams, s.sheets, s.turn, s.free, s.planks = model, high, fence, goods, cage, plate, crane, how, posters, more, bay, marks, beams, sheets, turn, free, planks or {}

SITES = {
    'command': Site('nbconyard', 20.1, [(20.3, 83.8), (-80.8, 83.8), (-80.8, -85.4), (82.2, -85.4), (82.2, 9.4)], posters='OBJECT08', crane=(71.6, 52.9, -146.8), goods=[
        ('CRATE', 'red box', 74.4, -34.1, 90.5), ('PIT', 'pit', 73.6, 16.2, 0), ('PIT', 'pit', -12, -78.5, 90), ('ROCK', 'stones', -69.8, 70.4, 90), ('BOX710', 'crate', -46.1, 72.3, -35), ('BOX00', 'crate', -72.9, -21.5, 27.5), ('PMCONSUP08', 'pipes', -71, -71.9, 85), ('PMCONSUP02', 'pipes', -72.1, 6.4, 90), ('PMCONSUP06', 'tubes', -2.7, 69.8, -45), ('PMCONSUP03', 'tubes', 8.8, -78.8, 35),
        ('PMCONSUP05', 'blocks', -73.8, -47.3, -90), ('PMCONSUP12', 'boards', -40.6, -78.4, 0), ('PMCONSUP22', 'boards', -21.2, 72, 180), ('PMCONSUP21', 'girders', 13.2, 77.7, 1), ('PMCONSUP10', 'timber', 28.1, -75.8, 1.5), ('PMCONSUP07', 'canes', 71, -72.6, 106.5), ('PMCONSUP11', 'canes', -69.8, 31.1, 64.5), ('CARGOBOXES', 'cases', 51.6, -77.9, 0), ('CARGOBOXES01', 'cases', 45.4, 74.9, 126.5), ('BOX09', 'deck', 71, 55, 90), ('BOX70', 'generator', 71.6, 62.2, 0), ('BOX71', 'exhaust', 71.9, 61.7, 0)],
        cage={'BOX04': ((-60.6, 21.5), (-64.4, 9.9), (0, 45.6), (0, 0, -81.4)), 'BOX711': ((-60.2, 20.5), (9.9, 64.7), (0, 30.3), (0, -56.4, -81.4)), 'BOX1027': ((21.9, 62), (-64.3, 9.6), (0, 30.2), (-48.9, 0, -81.4)), 'BOX712': ((20.6, 61.9), (9.7, 63.6), (0, 15.2), (-50.1, -54.6, -81.4))},
        plate=('OBJECT02', [(-58.8, -62.6), (60.6, -62.6), (60.6, 62.2), (-58.8, 62.2)], .8, (0, 0, -81.4)), marks=[('pit', (-58.4, 28.4), (-62.3, 20)), ('pit', (29, 55), (-38, -12)), ('pit', (-44, 12), (25, 53)), ('shaft', (14, 58), (26, 54), 0)], beams=[((x, 29.4, .8), (x + .3, 50.6, .8)) for x in (21, 26.2, 31, 36.4, 41.2)] + [((16.5, 34.6, 2.1), (55.5, 33.8, 2.1))], how=dict(site=dict(low='a4 a4n a4s a4sn'), cage=dict(low='a6 a6n a6s', up='a6sn'), crane=dict(deep='a5 a5n a5s ab abn abs', up='a5sn absn'))),
    'barracks': Site('nbbarracks', 19.4, [(59.9, -6.2), (59.9, 62.3), (-45.4, 62.3), (-45.4, -55.3), (25.7, -55.3)], crane=(52.5, -50.2, 150.7), goods=[
        ('SPHERE01', 'stones', 46.6, 50.4, 0), ('PMCONSUP02', 'pipes', -28.7, 54.8, -2), ('PMCONSUP06', 'tubes', -34.3, -50.8, 0), ('PMCONSUP03', 'tubes', -41.9, 24.6, 86), ('PMCONSUP22', 'boards', -4.6, 57.2, 180), ('PMCONSUP21', 'girders', 18.3, 55, 4), ('PMCONSUP10', 'timber', -9, -50.7, 5), ('PMCONSUP07', 'canes', 50.2, 9.2, 76), ('CARGOBOXES', 'cases', 51.3, 36, 0), ('CARGOBOXES01', 'cases', 47.6, 27.8, 126.5),
        ('BOX09', 'deck', 52.4, -48, 90), ('BOX70', 'generator', 53, -40.8, 0)],
        cage={'OBJECT01': ((-38.9, 38.8), (-47, 47), (0, 11.3), (0, 0, -13)), 'OBJECT09': ((-38.5, .5), (-46.8, -5.8), (11.5, 23.8), (38.1, 52.7, -25.4)), 'OBJECT10': ((-25.6, -12.4), (-6.1, 6.4), (11.5, 23.7), (38.1, 0, -25.4)), 'OBJECT07': ((-38.5, .5), (6.6, 47), (11.5, 23.7), (38.1, 0, -25.4)), 'OBJECT02': ((.5, 38.7), (6, 47), (11.5, 23.7), (0, 0, -25.4)), 'OBJECT08': ((-35.5, -2.4), (-44.1, -8.8), (24, 36.4), (0, 0, -38.5))},
        plate=('MAIN BUILDING', area_(-38.6, 38.6, -46.4, 46.4), .5, (0, 0, -13)), marks=[('pit', (-29, 27), (8, 42)), ('pit', (-34, 6), (-43, -5)), ('pit', (8, 32), (-26, -2))], how=dict(site=dict(low='a4 a4n a4s a4sn'), cage=dict(low='a6 a6s a6sn', night='a6n'), crane=dict(up='a5 a5n ab', deeper='a5s a5sn abn abs absn'))),
    'supply': Site('nbsupcent', 19.9, turn=3, bay=16, fence=[(63.9, -9.1), (63.9, 59.9), (-68.3, 59.9), (-68.3, -66.6), (18.1, -66.6)], crane=(57.5, -61, 132.2), goods=[
        ('BOX02', 'red box', -5, -59.4, 0), ('SPHERE01', 'stones', 29.9, -54.9, 180), ('BOX1059', 'crate', -61, -58.9, .5), ('BOX710', 'crate', 55, 27.5, .5), ('BOX00', 'crate', 54.4, 42, 4.5), ('PMCONSUP08', 'pipes', -44.5, -57, 90), ('PMCONSUP02', 'pipes', 10.4, 54, -1), ('PMCONSUP06', 'tubes', 60, -17, -45), ('PMCONSUP03', 'tubes', 58.4, -66.4, 81), ('PMCONSUP23', 'blocks', -15.7, 54.2, 180),
        ('PMCONSUP22', 'boards', -63.1, 27.6, -90), ('PMCONSUP21', 'girders', 35.9, 51.7, 4), ('PMCONSUP24', 'girders', -61.4, 2.4, -81), ('PMCONSUP10', 'timber', -38.9, 52.2, 2), ('PMCONSUP07', 'canes', -59.1, -28.1, 76), ('CARGOBOXES', 'cases', 54.6, 11.2, 0), ('BOX09', 'deck', 57.2, -58.4, 90), ('BOX70', 'generator', 57.8, -51.1, 0)],
        cage={'BOX05': ((-51.9, -11.6), (-20.6, 20), (0, 30.2), (.1, 0, -31.4)), 'BOX1059': ((-51.9, -11.6), (-61.5, -20.9), (0, 30.2), (.1, 0, -36.4)), 'BOX1062': ((-51.9, -11.6), (19.3, 59.6), (0, 30.2), (.1, 0, -36.4)), 'BOX711': ((-11.3, 18.4), (-20.3, 19.9), (-.3, 26.5), (-30.5, 0, -31.4)), 'BOX1060': ((-11.3, 18.4), (-61.3, -20.9), (-.3, 26.5), (-30.3, 0, -36.4)), 'BOX1061': ((-11.3, 18.4), (19.3, 59.4), (-.3, 26.5), (-30.3, 0, -36.4)),
              'BOX712': ((18.7, 55), (-20.3, 19.9), (-.3, 15.2), (-68.1, 0, -31.3)), 'BOX1063': ((18.7, 43.1), (-61.1, -20.9), (-.3, 15.2), (-67.9, 0, -31.9)), 'BOX1064': ((18.7, 43.1), (19.6, 59.8), (-.3, 15.2), (-67.9, 0, -31.9))},
        plate=('LINE01', [(-51.3, -46.6), (41.2, -46.6), (41.2, -25.7), (52, -14.9), (52, 17.3), (46, 26.1), (46, 47.9), (-51.3, 47.9)], .5, (.1, 0, -31.4)), marks=[('pit', (-46, -12), (-15, 17)), ('pit', (-6, 38), (-14, 12))], how=dict(site=dict(low='a4 a4n a4s a4sn'), cage=dict(up='a6 a6s', low='a6n', snow='a6sn'), crane=dict(deep='a5 a5n a5s a5sn ab abn abs absn'))),
    'silo': Site('nbnmissle', 19.8, [(11.2, 60.3), (-59.9, 60.3), (-59.9, -68.5), (60.3, -68.5), (60.3, 2.7)], crane=(59.1, 51, -132.8), goods=[
        ('BOX02', 'blue box', -53.9, -39.3, 90), ('SPHERE01', 'stones', 23.9, 18.1, 90), ('BOX710', 'crate', 58.2, 30.6, 34), ('BOX00', 'crate', -53.1, 50.6, 4.5), ('PMCONSUP08', 'pipes', 30.6, -62.3, 0), ('PMCONSUP02', 'pipes', 15.8, 47.6, 87.5), ('PMCONSUP06', 'tubes', 55.7, -57.4, 90), ('PMCONSUP03', 'tubes', -19.7, -65.1, -4), ('PMCONSUP24', 'tubes', -54, 34.2, 90), ('PMCONSUP22', 'boards', 39.9, 28, 64),
        ('PMCONSUP23', 'girders', 2.6, -63.1, .5), ('PMCONSUP21', 'girders', -54.2, 3.4, -86), ('PMCONSUP10', 'timber', 55.7, -32.1, -85), ('PMCONSUP07', 'canes', 51.5, 9.4, 78), ('CARGOBOXES', 'cases', 64.2, 14.8, 90), ('CARGOBOXES01', 'cases', 47.3, 22.6, 17), ('BOX09', 'deck', 56.3, 51.1, 0), ('BOX70', 'generator', 49.1, 51.6, 90)],
        cage={'OBJECT01': ([(-48, -58.4), (46.9, -58.4), (46.9, -.3), (7.8, -.3), (7.8, 58.4), (-48, 58.4)], None, (0, 15.8), (0, 0, -16.8)), 'OBJECT07': ((-47.5, 7.6), (-58.2, -.4), (16, 31), (0, 54.1, -55.6)), 'OBJECT02': ((-47.7, 7.6), (.2, 58.3), (16, 31.1), (0, 0, -55)), 'OBJECT09': ((8.2, 46.7), (-58.1, -.4), (16, 31), (0, 0, -36.1)), 'OBJECT08': ((21.1, 33.9), (-39.6, -19.8), (31.1, 47.5), (0, 0, -49.5))},
        plate=('LINE12', [(-47.6, 57.5), (-47.6, -57.5), (46.3, -57.5), (46.3, -15), (25.2, -7.2), (7.3, -13.8), (7.3, 57.5)], .9, (0, 0, -16.8)), marks=[('pit', (-40, -2), (-54, -12)), ('pit', (-33, -9), (-4, 48)), ('pit', (11, 43), (-52, -20))], how=dict(site=dict(low='a4 a4n a4s a4sn'), cage=dict(up='a6 a6s', low='a6sn', night='a6n'), crane=dict(mid='a5 ab', up='a5n abn', deep='a5s a5sn abs absn'))),
    'propaganda': Site('nbpcenter', 20.1, [(68.5, 15.3), (68.5, 71), (-39.9, 71), (-39.9, -63.5), (23.1, -63.5)], crane=(60.5, -51.2, 131.7), goods=[
        ('BOX02', 'blue box', 60.9, 9, 90), ('SPHERE01', 'stones', 53.4, 59.4, 180), ('BOX710', 'crate', 45.3, -4.3, -3.5), ('BOX00', 'crate', 44.9, 16.8, 30.5), ('PMCONSUP08', 'pipes', 58.2, 37.7, -1), ('CARGOBOXES01', 'cases', 43.9, 38.3, 126.5), ('CARGOBOXES02', 'cases', 41.6, -55.1, 42), ('BOX09', 'deck', 57.8, -48, 90), ('BOX70', 'generator', 58.4, -40.8, 0)],
        cage={'OBJECT01': ((-38.8, 38.7), (-60.5, 70), (0, 12), (0, 0, -14.5)), 'OBJECT09': ((-24.3, 25.3), (-44.3, 69.3), (12, 23.6), (0, 0, -26.1)), 'OBJECT96': ((-20.4, 21.7), (-27.2, 5.2), (23.8, 36.3), (0, 0, -43.6)), 'OBJECT92': ((-8, 9), (-26.9, 5), (36.3, 49.4), (0, 0, -55.2)), 'OBJECT94': ((-38.8, -8), (-60.3, -43.5), (12.5, 61.8), (0, 0, -96.8))},
        plate=('BOX27', [(-36.4, -59.5), (8, -59.5), (18, -56.6), (26.6, -50.4), (32.8, -42.4), (36.2, -33.5), (37.4, -24), (37.4, 68.8), (-36.4, 68.8)], .9, (0, 0, -14.5)), sheets=['SCAFF02'], turn=3, planks={'OBJECT01': (.34,), 'OBJECT09': (.3,), 'OBJECT96': (.25,), 'OBJECT94': (.3, .5, .4, .5)}, marks=[('pit', (-26, 26), (-38, 14)), ('pit', (-24, 24), (28, 58))], how=dict(site=dict(low='a4', up='a4n a4s a4sn'), cage=dict(up='a6 a6n a6s', low='a6sn'), crane=dict(up='a5 a5n a5s abn', mid='ab', half='abs'))),
    'tower': Site('nbptower', 20.6, [(39.3, 19.7), (-10.9, 19.7), (-10.9, -26.6), (27.1, -26.6)], crane=(25.3, -17.3, 88.7), goods=[
        ('PMCONSUP03', 'tubes', -2.1, -14.5, 5.5), ('PMCONSUP21', 'girders', .9, 14.7, 4), ('PMCONSUP10', 'timber', .8, -21.5, 2), ('CARGOBOXES', 'cases', 11.8, -15.4, 0), ('BOX09', 'deck', 26.3, -15.8, 90), ('BOX70', 'generator', 26.9, -8.5, 0)],
        cage={'BOX05': ((-9.6, 10), (-10.1, 9.5), (0, 67.8), (.1, 0, -67.7))}, plate=('BOX05', area_(-6.4, 6.4, -6.4, 6.4), 1.3, (.1, 0, -67.7)), sheets=['NBPTOWER'], planks={'BOX05': (.7, 0, .7, .7)}, how=dict(site=dict(low='a4 a4n a4s a4sn'), cage=dict(up='a6s', low='a6 a6n a6sn'), crane=dict(up='a5 a5n a5s abs', mid='ab a5sn absn nbpcenter_a5sn nbpcenter_absn', deeper='abn'))),
    'airfield': Site('nbairfield', 16.5, turn=3, bay=18.5, fence=[(16.8, 95.4), (-103.9, 95.4), (-103.9, -91.1), (95.4, -91.1), (95.4, 10.4)], posters='OBJECT08', crane=(77.4, 44.7, -130.8), goods=[
        ('BOX02', 'blue box', -9.1, 86.1, .5), ('BOX710', 'crate', -90.6, 80.1, .5), ('BOX00', 'crate', -76.1, 80.7, 4.5), ('PMCONSUP08', 'pipes', 23.7, -81.9, 90), ('PMCONSUP02', 'pipes', -62.8, 48.7, -2), ('PMCONSUP06', 'tubes', -51.7, 64.1, -45), ('PMCONSUP03', 'tubes', -25.7, -80.5, 82), ('PMCONSUP05', 'blocks', -94.5, 34.7, -90), ('PMCONSUP12', 'boards', -51.2, -84.2, 0), ('PMCONSUP22', 'boards', 49.5, -81.5, 180),
        ('PMCONSUP21', 'girders', -53.1, 79.4, 4), ('PMCONSUP10', 'timber', 28.3, 81.2, 2), ('PMCONSUP07', 'canes', 80, -79.8, 106.5), ('PMCONSUP11', 'canes', -92.9, -77.4, 100.5), ('CARGOBOXES', 'cases', 52.2, 86.2, 0), ('CARGOBOXES01', 'cases', -86.4, 60.3, 126.5), ('BOX09', 'deck', 77.7, 45.3, 90), ('BOX70', 'generator', 78.3, 52.5, 0)],
        cage={'BOX05': ((-85.9, -31.9), (-72.3, 33.7), (0, 48.3), (.1, 0, -31)), 'BOX711': ((-31.4, 8.3), (-72.3, 33.7), (-.3, 32.3), (-40.9, 0, -34.3)), 'BOX712': ((8.6, 57.1), (-72.3, 33.7), (-.3, 17.3), (-91.3, 0, -34.2)), 'BOX713': ((57.6, 86), (-72.3, 33.7), (-.3, 17.2), (-119.2, 0, -34.2)), 'BOX04': ((-32.6, 9.2), (34.2, 78.4), (0, 32.3), (-41, -45.3, -31.4)), 'BOX03': ((26.7, 57.1), (38.5, 67.8), (0, 44.3), (-89, -38, -53.3))},
        plate=('GROUND SLAB', area_(-82.2, 21.2, -69.6, 28.9), .7, (.1, 0, -31)), more=[('OBJECT02', area_(*FAR[0], *FAR[1]), 1.), ('OBJECT03', area_(*RUNWAY[0], *RUNWAY[1]), 1.), ('OBJECT56', area_(-34.5, 6.5, 28.9, 76.5), .6)], marks=[('runway', *RUNWAY, 0), ('runway', *FAR, 0), ('star', *STAR, 0), ('pit', (-26, -2), (34, 72))], how=dict(site=dict(low='a4 a4n a4s a4sn'), cage=dict(low='a6 a6s a6sn', night='a6n'), crane=dict(mid='a5 ab', deep='a5n a5s a5sn abs absn', up='abn'))),
    'factory': Site('nbwarfact', 19.5, bay=18, fence=[(76.9, -8.4), (76.9, 86.6), (-69.7, 86.6), (-69.7, -82.9), (12.8, -82.9)], crane=(44.4, -74.2, 96.7), goods=[
        ('BOX02', 'red box', 71.6, 29.1, 90), ('SPHERE01', 'stones', -60, 71.5, -90), ('PLANE01', 'pit', 64.2, -45.7, 0), ('PLANE04', 'pit', -32.6, 77.2, 90), ('BOX710', 'crate', 17.2, 76.4, -35), ('BOX00', 'crate', -42.9, -73.4, 27.5), ('PMCONSUP02', 'pipes', 65.2, 75.1, 135), ('PMCONSUP08', 'pipes', -60.1, -57.2, 85), ('PMCONSUP23', 'pipes', -60.1, -4, 85), ('PMCONSUP06', 'tubes', 60.4, 67.3, -45), ('PMCONSUP03', 'tubes', -62.1, -33.7, 35), ('PMCONSUP22', 'boards', -12.6, 76, 180),
        ('PMCONSUP21', 'girders', 62.8, -18.5, 65), ('PMCONSUP24', 'timber', -2.4, -66.6, 5), ('PMCONSUP25', 'timber', -4.9, -77.1, 6), ('PMCONSUP07', 'canes', -59.5, 36.3, 75), ('CARGOBOXES', 'cases', 24.8, -73.9, 0), ('CARGOBOXES02', 'cases', 31.1, 77.8, 7), ('BOX09', 'deck', 47, -74, 0), ('BOX70', 'generator', 54.2, -74.5, 90), ('BOX71', 'exhaust', 53.7, -74.8, 90)],
        cage={'OBJECT01': ((-49.6, 56.1), (-65.2, 66.5), (0, 17.9), (0, 0, -18)), 'OBJECT02': ((-49.5, 20.9), (-65.4, 1.2), (18, 58.8), (.1, .9, -64.8)), 'OBJECT07': ((21.3, 55.8), (-65, .2), (18, 38.4), (-60.4, .6, -46.1)), 'OBJECT09': ((-49.4, 20.6), (1.6, 66.3), (18, 37.4), (0, 0, -48.4)), 'OBJECT08': ((-49.1, 20.2), (1.6, 66.1), (37.6, 58.8), (.1, 0, -90.1)), 'OBJECT10': ((21, 55.9), (.6, 66.3), (18, 38.4), (-64.8, -66.5, -48.2))},
        plate=('SLAB', [(-49, 58.4), (-49, -47.6), (-36.3, -61.6), (34, -61.6), (45, -51), (45, -4.5), (55.8, 5.6), (55.8, 57.8)], 1.3, (0, 0, -18)), marks=[('pit', (-34, 22), (-58, 12)), ('pit', (-44, -14), (22, 52)), ('shaft', (21, 49), (14, 56), 4)], beams=[((24, y, 1.3), (46, y + .3, 1.3)) for y in (24, 29, 34.2, 39, 44.4)], how=dict(site=dict(deeper='a4 a4n a4s a4sn'), cage=dict(up='a6 a6s', low='a6n a6sn'), crane=dict(up='a5 ab', deeper='a5n a5s a5sn abn abs absn'))),
    'bunker': Site('nbbunker', 16.5, [(7.1, 28.5), (-27.6, 28.5), (-27.6, -28.6), (30, -28.6), (30, 3.8)], crane=(10.6, 48.3, -89.8), goods=[('BOX09', 'deck', 8.5, 47.8, 0), ('BOX70', 'generator', 1.3, 48.3, 90), ('BOX71', 'exhaust', 1.8, 48.7, 90)],
        cage={'BOX02': ((-22.4, .4), (.4, 22), (0, 20.2), (7.4, -7.4, -24.5)), 'BOX03': ((.6, 23.4), (.4, 22), (0, 20.2), (-8, -7.4, -24.5)), 'BOX04': ((-22.4, .4), (-21.8, .2), (0, 20.2), (7.4, 7.2, -24.5)), 'BOX05': ((.6, 23.4), (-21.9, .2), (0, 20.2), (-8.2, 7.3, -24.5))},
        plate=('CYLINDER01', 'bed', 0, (0, 0, -13.1)), free=((-11.5, 11), (-11.5, 11.7)), how=dict(site=dict(deeper='a4 a4sn', up='a4n a4s'), cage=dict(up='a6 a6sn', low='a6s', night='a6n'), crane=dict(up='a5 a5n ab', deeper='a5s a5sn abn abs', mid='absn'))),
    'cannon': Site('nbgattling', 16.5, [(23.1, -10.1), (23.1, 13.4), (-11.3, 13.4), (-11.3, -18.6), (7.8, -18.6)], goods=[], cage={'BOX01': ((-10.1, 21.6), (-17.9, 12.3), (0, 23.2), (0, 0, -29.1))}, how=dict(site=dict(deeper='a4 a4n a4s a4sn'), cage=dict(up='a6 a6n a6s', low='a6sn'))),
    'power': Site('nbpwrplant', 16.5, [(6.9, 42.2), (-34.5, 42.2), (-34.5, -54.6), (52.3, -54.6), (52.3, 3.8)], crane=(41.5, -42.7, 135.7), goods=[
        ('BOX02', 'blue box', -5.1, -46.5, 0), ('PMCONSUP02', 'pipes', -19.7, 33.8, -2), ('PMCONSUP08', 'pipes', 7.5, 33.9, -1), ('PMCONSUP06', 'tubes', 9.8, -38.2, 0), ('PMCONSUP03', 'tubes', -27.8, -21.5, 86), ('PMCONSUP21', 'girders', 38.8, 16, 4), ('PMCONSUP10', 'timber', 40.2, 2.2, -30), ('PMCONSUP07', 'canes', 39, 30.8, 0), ('CARGOBOXES', 'cases', -27.8, -37.3, 128), ('CARGOBOXES01', 'cases', 25.6, 32.6, 126.5), ('BOX09', 'deck', 40.9, -40.2, 90), ('BOX70', 'generator', 41.5, -33, 0)],
        cage={'OBJECT01': ((-26.1, 27.3), (-35.2, 27.2), (0, 8.3), (0, 0, -8.8)), 'OBJECT02': ((-26, 1), (-35.2, -8.6), (8.4, 27.3), (0, .4, -31.7)), 'OBJECT07': ((1.5, 27.3), (-35.2, -8.9), (8.4, 17.9), (-24.8, .3, -22.5)), 'BOX05': ((1.5, 27.3), (-8.5, 4.8), (8.4, 13.2), (-25.9, -14.4, -15.8)), 'OBJECT10': ((1.5, 27.3), (5.2, 27.1), (8.4, 19), (-26.6, -.3, -23.6)), 'OBJECT09': ((-26, 1), (-8.2, 27.1), (8.4, 19), (0, 0, -23.7)), 'OBJECT08': ((-25.9, .8), (.4, 27), (19, 39.7), (0, 0, -44.1))},
        plate=('CYLINDER261', [(-26, -35.1), (25.3, -35.1), (25.3, -10), (20.7, -7.9), (20.7, .7), (27.2, 2.8), (27.2, 27.1), (-26, 27.1)], .4, (0, 0, -8.8)), turn=3, marks=[('pit', (-25, 2), (-2, 25)), ('pit', (-24, 24), (-33, -9))], how=dict(site=dict(up='a4', low='a4n a4s a4sn'), cage=dict(low='a6 a6sn', night='a6n', up='a6s'), crane=dict(part='a5 ab', deep='a5n a5s a5sn abn abs absn'))),
}
# What lies elsewhere in the form of a cage with this name: {part: another way}, or a plate that hangs on another part; `body`: on none, where the game's model has no such part
OTHERWISE = {('bunker', 'night'): {'plate': 'body', 'plate at': (0, 0, 0)}, ('barracks', 'night'): {'OBJECT08': (0, 0, -35), 'plate': 'MESH01'}, ('supply', 'snow'): {'plate at': (.1, 0, -36.4)}, ('silo', 'night'): {'plate': 'OBJECT01'}, ('power', 'night'): {'BOX05': (-25.4, -.5, -15.8), 'plate': 'MESH01'},
             ('airfield', 'night'): {'BOX05': (.1, 0, -25.3), 'BOX711': (-40.7, 0, -46.5), 'BOX712': (-91.3, 0, -46), 'BOX713': (-119.2, 0, -45.8), 'BOX04': (-38.1, -45.3, -32.7), 'BOX03': (-81.1, -34.7, -62.4), 'plate at': (.1, 0, -25.3), 'OBJECT02': 'OBJECT01', 'OBJECT03': 'OBJECT02', 'OBJECT56': 'OBJECT03'}}
# The crane in its own frame, its arm along X, and how each of its parts lies before it rises: (degrees about Y, place), 0 for what stands already; `deep`, or so much higher; `half` tilted
FOLDED = {'CYLINDER01': (0, (0, 0, -24.8)), 'BOX07': (0, (0, 0, -40.7)), 'BOX03': (0, (0, 0, -104.1)), 'BOX64': (-90, (57.4, -.3, -153.7)), 'BOX08': (-90, (57.4, -.3, -153.7)), 'BOX13': (-61.5, (62.3, -.3, -185.3)), 'BOX65': (-105.5, (67.6, -.4, -136)), 'BOX66': (0, (-44.1, -.1, -162.4)), 'BOX14': (0, (-44.1, -.1, -162.4))}

HALF = {'CYLINDER01': (0, (0, 0, 0)), 'BOX07': (0, (0, 0, 0)), 'BOX03': (0, (0, 0, 0)), 'BOX64': (-62.9, (51.1, -.2, 31.3)), 'BOX08': (-62.9, (51.1, -.2, 31.3)), 'BOX13': (-34.5, (41.1, -.2, .9)), 'BOX65': (-78.5, (68.3, -.3, 42.5)), 'BOX66': (10.5, (-32.7, -1, 52.1)), 'BOX14': (10.5, (-32.7, -1, 52.1))}
HIGHER = {'deep': {'': 0}, 'deeper': {'': -.6}, 'mid': {'': 20.9}, 'half': {'': 0}, 'part': {'': 109.3, 'CYLINDER01': 24.8, 'BOX07': 40.7, 'BOX03': 80.5}}          # the power plant's comes half out of the ground before it works


# ---------------------------------------------------------------- how a site is put together
class Yard(Building):
    """What a file holds: (part, thing, where it stands in the end), and what is cut out of a thing as its own piece (the plate)."""
    def __init__(b, name, state): super().__init__(heavy(), state); b.hurt, b.name, b.things, b.cut, b.low = False, name, [], [], {}
    def set(b, part, thing, M): b.things.append((part, thing, M))
def scaled(*k): return np.diag([*k, 1.])
def rods_(b, part, thing, long, ends, thick=1.):
    """Each of `ends` (from, to) as so many of this thing, one behind the other, as it takes, a little longer or shorter."""
    for a, e in ends:
        a, e = V(*a), V(*e); l = np.linalg.norm(e - a); n = max(1, round(l / long)); M = along(a, e)
        for i in range(n): b.set(part, thing, M @ put((l * i / n, 0, 0)) @ scaled(l / n / long, thick, thick) @ (np.eye(4) if (i + len(b.things)) % 2 else put((long, 0, 0)) @ scaled(-1, 1, 1)))
def fence(b, s):
    """The fence with its posts, a board along its top, and rows of posters outside. Nothing of it is in the army's colour: the drawing knows whose a model is only where the game's own has a part of that colour, and its sites have none."""
    k = s.high / 19.2; g = np.random.default_rng(len(s.fence) + int(s.high * 10 + abs(s.fence[0][0]))); p = np.array(s.fence, float); pile, small, large = [], [], [i for i, q in enumerate(built_cn_papers.CLUSTERS) if q[0] > 7]; size = lambda q: [1.2 * v for v in built_cn_papers.CLUSTERS[q][:2]]; up = lambda h: g.uniform(1.4, max(1.5, 16.9 - h)) * k
    for i, (a, e) in enumerate(zip(p, p[1:])):
        long = math.dist(a, e); n = max(1, round(long / 15)); M = along((*a, 0), (*e, 0))
        for j in range(n): P = M @ put((long * j / n, 0, 0)) @ scaled(long / n / 15, 1, k); w = 1 + (i + j) % 2; b.set('LINE03', f'wall{w}', P); b.set('LINE03', f'wall{3 - w}', P @ put((15, 0, 0), about('z', 180))); b.set('LINE03', 'coping', P); b.set('LINE03', 'post', M @ put((long * j / n, 0, 0)) @ scaled(1, 1, k))
        at = g.uniform(1., 2.4)
        def paste(q): w, h = size(q); b.set(s.posters, f'papers{q}', M @ put((at + w, -1.05, up(h)), about('z', 180) @ about('y', g.uniform(-1.4, 1.4))) @ scaled(1.2, 1, 1.2 * k)); return at + w
        while True:                                                       # clusters of posters, now and then a single small sheet, with a little of the fence bare between them: none comes again before all others have been
            pile = pile or [int(q) for q in g.permutation(large)]; small = small or [q for q in range(len(built_cn_papers.CLUSTERS)) if q not in large]; fits = [q for q in pile if at + size(q)[0] < long - 1.2]
            if not fits and at + size(small[0])[0] > long - 1.2: break
            if not fits: at = paste(small.pop(0)) + g.uniform(.4, 1.4); continue
            pile.remove(fits[0]); at = paste(fits[0]) + g.uniform(.4, 1.9)
            if g.uniform() < .45 and at + size(small[0])[0] < long - 1.2: at = paste(small.pop(0)) + g.uniform(.4, 1.9)
    b.set('LINE03', 'post', put((*p[-1], 0), turned(('z', math.degrees(math.atan2(*(p[-1] - p[-2])[::-1]))))) @ scaled(1, 1, k))
def cage(b, s):
    """Uprights and two or three levels of bars, a grid of bars on top through which one sees the house, a walk of planks round it, a brace here and there, a green net before a few of its bays. Where two blocks of one height meet there is one row of poles for both. In winter icicles hang in groups from some of its bars."""
    g, done, blocks = np.random.default_rng(5), ([], []), {part: (np.array(x if y is None else area_(*x, *y), float), z) for part, (x, y, z, _) in s.cage.items()}
    if s.free: every = np.concatenate([P for P, _ in blocks.values()]); lo, hi = every.min(0), every.max(0); frame(b, s, g, np.array(area_(lo[0], hi[0], lo[1], hi[1]), float), next(iter(blocks.values()))[1], done, lambda p: min(blocks, key=lambda q: np.abs(blocks[q][0].mean(0) - p[:2]).sum()), .74); return
    for part, (P, z) in blocks.items(): frame(b, s, g, P, z, done, lambda p, part=part: part)
def frame(b, s, g, P, z, done, whose, thick=1.):
    """One block of the cage. done: the poles and the sides of blocks that stand already, with their heights. whose: to which part of the model belongs what has its middle there"""
    bay, level, top = s.bay, 15.2, z[1] - .6; n = max(1, round((z[1] - z[0]) / level)); levels = [top - (z[1] - z[0]) * i / n for i in range(n)]; stand = lambda q: any(z0 == z[0] and abs(z1 - z[1]) < .7 and np.linalg.norm(q - c) < 2.4 for c, z0, z1 in done[0])
    def both(a, e): return any(abs(z0 - z[0]) < .7 and abs(z1 - z[1]) < .7 and abs(cross(f - d, unit(e - a))) < .1 and max(abs(cross(a - d, unit(f - d))), abs(cross(e - d, unit(f - d)))) < 1.7 and min(d @ unit(e - a), f @ unit(e - a)) < a @ unit(e - a) + 2 and max(d @ unit(e - a), f @ unit(e - a)) > e @ unit(e - a) - 2 for (d, f), z0, z1 in done[1])
    def give(thing, long, rods):
        """Each rod to its part, cut where it goes over from one block to the next"""
        for a, e in rods:
            a, e = V(*a), V(*e); cuts = sorted({0., 1.} | {(m - a[i]) / (e - a)[i] for i, m in enumerate((.5, .3)) if s.free and (a[i] - m) * (e[i] - m) < 0}); [rods_(b, whose((a + (e - a) * (u + v) / 2)), thing, long, [(a + (e - a) * u, a + (e - a) * v)], thick) for u, v in zip(cuts, cuts[1:])]
    sides = []
    for a, e in zip(P, np.roll(P, -1, 0)):
        if both(a, e): continue
        long = math.dist(a, e); d = unit(e - a); inn = V(-d[1], d[0]); axis = int(abs(d[1]) > .5); t = [0, *sorted(abs(u - a[axis]) / long for u in s.free[axis]), 1] if s.free else np.linspace(0, 1, max(1 + (long > 12), round(long / bay)) + 1); q = [a + (e - a) * u for u in t]; m = len(q) - 1; sides.append((a, e)); way = turned(('z', math.degrees(math.atan2(d[1], d[0]))))
        for c in q:
            if not stand(c): done[0].append((c, *z)); give('pole', 16, [((*c, z[0] - .4), (*c, z[1] + 1.1))])
        give('long bar' if long > 23 else 'bar', 32 if long > 23 else 16, [((*a, h), (*e, h)) for h in levels]); give('walk', 32, [((*(a + inn * 1.15), top + .75), (*(e + inn * 1.15), top + .75))])
        give('brace', 16, [((*q[i], z[0] + .4), (*q[i + 1], min(z[0] + (z[1] - z[0]) / n, top))) for i in range(int(g.integers(0, 2)), m, 3)])
        for i in range(m):
            if g.uniform() < .1 and not s.free: h = levels[int(g.integers(0, n))]; b.set(whose((q[i] + q[i + 1]) / 2), f'net{1 + i % 2}', put((*(q[i] - inn * .75), h - .2), way) @ scaled(math.dist(q[i], q[i + 1]) / 14, 1, min(1.3, (z[1] - z[0]) / n / 7.6)))
        if b.winter: icy(b, a, d, inn, long, way, levels, whose)
    done[1].extend((q, *z) for q in sides); bars = []
    for axis in (0, 1):                                                   # the grid on top, also over a plan with a corner left out
        ways = np.unique(P[:, axis]); lines = s.free[axis] if s.free else [u for a, e in zip(ways, ways[1:]) for u in np.linspace(a, e, max(1 + (e - a > 12), round((e - a) / bay)) + 1)[1:]][:-1]
        for u in lines: bars += [tuple((*((u, v) if axis == 0 else (v, u)), top + .5 * axis * thick) for v in (a, e)) for a, e in across(P, axis, u)]
    for q in bars: give(*(('long bar', 32) if math.dist(*q) > 23 else ('bar', 16)), [q])
    for h, share in zip(levels, s.planks.get(whose(P[0]), ())): laid(b, g, s, P, z, h, share, whose(P[0]))
def icy(b, a, d, inn, long, way, levels, whose):
    """Icicles along one side: a group here and there, most of them under the snow of the top, and long stretches with none"""
    g = np.random.default_rng(int(abs(a[0]) * 7 + abs(a[1]) * 3 + long * 11 + levels[0]))
    for k, h in enumerate(levels):
        x = g.uniform(1, 12)
        while x < long - 4:
            if g.uniform() < (.3 if k else .62): p = a + d * x - inn * (.1 if k else .62); b.set(whose(p), f'drip{int(g.integers(0, len(DRIPS)))}', put((*p, h + (-.5 if k else .2)), way) @ scaled(g.choice((-1, 1)) * g.uniform(.85, 1.25), 1, g.uniform(.55, 1.15)))
            x += g.uniform(6, 15)
def laid(b, g, s, P, z, h, share, part):
    """Planks on so many of the fields of one level, most of them along its sides; none where the next block of the cage stands"""
    lo, hi = P.min(0), P.max(0); over = [area_(*x, *y) for x, y, q, _ in s.cage.values() if y is not None and abs(q[0] - h) < 2]; nx, ny = (max(1, round(l / 12)) for l in hi - lo); w = (hi - lo) / (nx, ny)
    for i in range(nx):
        for j in range(ny):
            if g.uniform() > share: continue
            x, y = lo[0] + w[0] * (i + .5), lo[1] + 3.6 if j == 0 else hi[1] - 3.6 if j == ny - 1 else lo[1] + w[1] * (j + .5) + g.uniform(-2, 2)
            if not any(q[0][0] - 5 < x < q[2][0] + 5 and q[0][1] - 2 < y < q[2][1] + 2 for q in over): b.set(part, 'planks', put((x, y, h + .75)) @ scaled(w[0] / 12.4, 1, 1))
def across(P, axis, u):
    """Where a line lies inside a plan whose sides run along X and Y: (from, to) along it, without what runs along a side"""
    ways, out = np.unique(P[:, 1 - axis]), []
    def inside(u, v): a, e = P, np.roll(P, -1, 0); return sum(1 for p, q in zip(a, e) if (p[1 - axis] > v) != (q[1 - axis] > v) and u < p[axis] + (q[axis] - p[axis]) * (v - p[1 - axis]) / (q[1 - axis] - p[1 - axis])) % 2
    for a, e in zip(ways, ways[1:]):
        if inside(u - .01, (a + e) / 2) and inside(u + .01, (a + e) / 2): out = [*out[:-1], (out[-1][0], e)] if out and out[-1][1] == a else [*out, (a, e)]
    return out
def clipped(q, axis, at, side):
    """An outline, without what lies beyond a line"""
    out = []
    for a, e in zip(q, np.roll(q, -1, 0)):
        u, v = (a[axis] - at) * side, (e[axis] - at) * side
        if u >= 0: out.append(a)
        if u * v < 0: out.append(a + (e - a) * u / (u - v))
    return np.array(out).reshape(-1, 2)
FIELDS = {**{f'pit {q}': ((0, w), (0, h)) for q, ((w, h), *_) in PITS.items()}, 'shaft': ((0, 40), (0, 24)), 'runway': RUNWAY, 'star': STAR}          # how large each is in the store
def pits(s):
    """The marks of a site: each pit as the one of the three that has about its proportions, turned so that its far side is the one that is far away"""
    for thing, x, y, *turn in s.marks: w, h = (np.ptp(y), np.ptp(x)) if s.turn else (np.ptp(x), np.ptp(y)); yield (f"pit {'long' if w / h > 1.18 else 'tall' if w / h < .85 else 'broad'}", x, y, s.turn) if thing == 'pit' else (thing, x, y, *turn)
def shown(q, x, y, field, turn):
    """Where the corners q of a piece of the field x, y lie on a thing of the store, after so many quarter turns, or (4) with its two sides exchanged"""
    u, v = (q[:, 0] - x[0]) / (x[1] - x[0]), (q[:, 1] - y[0]) / (y[1] - y[0])
    if turn == 4: u, v = v, u
    for _ in range(turn % 4): u, v = v, 1 - u
    (x0, x1), (y0, y1) = field; return np.c_[x0 + u * (x1 - x0), y0 + v * (y1 - y0)]
def slab_(b, part, plan, z, marks=()):
    """The bare plate on the ground plan of our finished house, a little lower than that one, which comes up through it. Its fields are cut out of the same three pictures, those of `marks` show a pit or a runway."""
    plan = flatly(plan); lo, hi = plan.min(0), plan.max(0); nx, ny = (max(1, round(l / 20)) for l in hi - lo); w = (hi - lo) / (nx, ny); inside = lambda q, x, y: clipped(clipped(clipped(clipped(q, 0, x[0], 1), 0, x[1], -1), 1, y[0], 1), 1, y[1], -1); large = lambda q: len(q) > 2 and abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - q[:, 1] * np.roll(q[:, 0], -1))) > .1
    marks = [q for q in marks if large(inside(plan, q[1], q[2])) and np.prod([np.ptp(q[1]), np.ptp(q[2])]) * .4 < np.ptp(inside(plan, q[1], q[2]), axis=0).prod()]
    for thing, x, y, turn in marks: q = inside(plan, x, y); b.cut.append((part, thing, np.c_[q, np.full(len(q), z)], shown(q, x, y, FIELDS[thing], turn)))
    for i in range(nx):
        for j in range(ny):
            a = lo + w * (i, j); pieces = [inside(plan, (a[0], a[0] + w[0]), (a[1], a[1] + w[1]))]
            for _, x, y, _ in marks: pieces = [r for q in pieces if len(q) for r in (clipped(q, 0, x[0], -1), clipped(q, 0, x[1], 1), clipped(clipped(clipped(q, 0, x[0], 1), 0, x[1], -1), 1, y[0], -1), clipped(clipped(clipped(q, 0, x[0], 1), 0, x[1], -1), 1, y[1], 1)) if large(r)]
            for q in pieces:
                if large(q): b.cut.append((part, f'plate{1 + (i * 2 + j) % 3}', np.c_[q, np.full(len(q), z)], shown(q, (a[0], a[0] + w[0]), (a[1], a[1] + w[1]), ((0, 20), (0, 20)), i * 3 + j)))
    for a, e in zip(plan, np.roll(plan, -1, 0)): long = math.dist(a, e); n = max(1, round(long / 20)); M = along((*a, z), (*e, z)); [b.set(part, 'kerb', M @ put((long * i / n, 0, 0)) @ scaled(long / n / 20, 1, 1)) for i in range(n)]
def crane(b, M):
    """A mast on a block, an arm with a weight at its short end, stays, a rope with its hook. Its bars are fewer and thicker than the game's."""
    def lattice_(part, W, long, wide, high, n, skip=0):
        """Four legs along X with a zigzag on each side"""
        o = [(wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2), (-wide / 2, -high / 2)]; q = lambda t, i: v_lean(W, V(long * t, *o[i % 4])[None])[0]; rods_(b, part, 'leg', 18, [(q(0, i), q(1, i)) for i in range(4)]); rods_(b, part, 'lace', 7, [(q(j / n, i + j % 2), q((j + 1) / n, i + 1 - j % 2)) for i in range(4) for j in range(n)] + [(q(j / n, i), q(j / n, i + 1)) for i in range(4) for j in range(skip, n + 1, 2)])
    b.set('CYLINDER01', 'drum', M); up = M @ put(turn=UP_ @ about('x', 45)); lattice_('BOX07', up, 20.2, 6, 6, 3); lattice_('BOX03', up, 72.2, 4.2, 4.2, 12); lattice_('BOX64', M @ put((-25.2, 0, 57.4)), 72.4, 3.9, 4.8, 12); b.set('BOX08', 'weight', M @ put((-21, 0, 54.5)))
    at = lambda *p: v_lean(M, V(*p)[None])[0]; rods_(b, 'BOX13', 'rope', 24, [(at(-25.2, 0, 59.9), at(-1.6, 0, 72))]); rods_(b, 'BOX65', 'rope', 24, [(at(46.4, 0, 59.9), at(1.6, 0, 72))]); rods_(b, 'BOX66', 'rope', 24, [(at(46.8, 0, 55.2), at(46.8, 0, 30))]); b.set('BOX14', 'hook', M @ put((46.8, 0, 30)))

LAMPS = [f'FLOOD{q}{n}' for q in ('POST', 'BASE') for n in ('', '01', '02', '03', '04')]          # the game's own lamps on the fence, by night; the one on the crane is OBJECT01
def make(state):
    name, kind, form, *winter = state.split('_'); s = SITES[name]; b = Yard(name, state); b.winter = bool(winter)
    if kind == 'site': fence(b, s); [b.set(part, thing, put((x, y, 0), turned(('z', t)))) for part, thing, x, y, t in s.goods]; b.without += {'command': ['GEOSPHERE01', 'GEOSPHERE02', 'SPHERE01', 'SPHERE02'], 'factory': ['GEOSPHERE01', 'GEOSPHERE02']}.get(name, []); b.keep = list(LAMPS); b.low = {p: put((0, 0, dict(low=-20.95, deeper=-21.5)[form])) for p, *_ in b.things} if form != 'up' else {}
    elif kind == 'cage':
        other = OTHERWISE.get((name, form), {}); cage(b, s); plates = [(other.get('plate', s.plate[0]), *s.plate[1:3])] + [(other.get(p, p), *q) for p, *q in s.more] if s.plate else []; [b.set(q[0], q[1], np.eye(4)) if isinstance(q[1], str) else slab_(b, *q, [*pits(s)]) for q in plates]; rods_(b, plates and plates[0][0], 'beam', 20, s.beams)
        if b.winter: b.without += [p.replace('BOX', 'SCAFF').replace('OBJECT', 'SCAFF') for p in s.cage] + ['SIDE04', 'SIDE05'] * (name == 'command')      # the game's own snow on its cage: ours has its own
        b.without += [q for q in s.sheets if b.winter or not q.startswith('SCAFF')]
        b.low = {} if form == 'up' else {p: put(other.get('plate at', s.plate[3])) for p, *_ in plates} | {p: put(other.get(p, q[3])) for p, q in s.cage.items()}; sunk = b.low[plates[0][0] if plates else next(iter(s.cage))][2, 3] if b.low else 0; b.casts(area_(-1, 1, -1, 1), (sunk + .1, sunk + .4))          # poles throw no shadow, as the game's do not: it would lie as a net over the ground. So a crumb does, inside the model before it moves
    else: x, y, turn = s.crane; M = put((x, y, 0), turned(('z', turn))); crane(b, M); b.keep = ['OBJECT01'] + ['OBJECT01B'] * (name == 'power'); b.low = {} if form == 'up' else {p: M @ put(V(*at) + (0, 0, HIGHER[form].get(p, HIGHER[form][''])), about('y', t)) @ np.linalg.inv(M) for p, (t, at) in (FOLDED | (HALF if form == 'half' else {})).items()}
    return b
REPLACES = {}                                                            # barracks_site_low: its models; barracks_site_low_snow: those for snow, whose names end in s or sn
for name_, s_ in SITES.items():
    for kind_, forms_ in s_.how.items():
        for form_, ends_ in forms_.items():
            for end_ in ends_.split(): REPLACES.setdefault(f'{name_}_{kind_}_{form_}' + '_snow' * end_.endswith(('s', 'sn')), []).append(end_ if end_.startswith('nb') else f'{s_.model}_{end_}')


# ---------------------------------------------------------------- the file
STORE = {}
def finish(b, grey=False):
    """{part: (places, normals, coordinates, triangles)}, before it moves, out of the store; what is thin is called `part thin`"""
    if not isinstance(b, Yard): return toolbox_finish(b, grey)
    if (grey, b.winter) not in STORE: STORE[grey, b.winter] = Store(grey, b.winter)
    store, out = STORE[grey, b.winter], {}
    def add(part, M, P, N, uv, tri):
        M = b.low.get(part.removesuffix(' thin'), np.eye(4)) @ M; rows = out.setdefault(part, [[], [], [], [], 0]); N = N @ np.linalg.inv(M[:3, :3]); rows[0].append(v_lean(M, P)); rows[1].append(unit(N)); rows[2].append(uv); rows[3].append((tri[:, ::-1] if np.linalg.det(M[:3, :3]) < 0 else tri) + rows[4]); rows[4] += len(P)
    for part, thing, M in b.things: add(part + ' thin' * (thing in THIN), M, *store.mesh[thing])
    for part, thing, P, u in b.cut: at, _, uv, _ = store.mesh[thing]; to = np.linalg.lstsq(np.c_[at[:, :2], np.ones(len(at))], uv, rcond=None)[0]; add(part, np.eye(4), P, np.broadcast_to(V(0., 0, 1), P.shape), np.c_[u, np.ones(len(u))] @ to, flat(P))
    return [({k: [np.concatenate(q) for q in rows[:4]] for k, rows in out.items()}, store.pictures)]
def flat(P):
    """Triangles between the corners of a level piece"""
    q = P[:, :2]; a, e = np.roll(q, 1, 0) - q, np.roll(q, -1, 0) - q
    if (e[:, 0] * a[:, 1] - e[:, 1] * a[:, 0]).min() > -1e-6: return np.array([(0, i, i + 1) for i in range(1, len(P) - 1)])
    at, tri = toolbox.triangles(q); which = np.argmin(np.linalg.norm(at[:, None] - q[None], axis=-1), 1); return which[tri]
def pictures(store, folder):
    if not store.files: store.files = {store.name: men.webp(store.pictures[0][..., :3], 88)[1], f'{store.name}-facts': men.webp(store.pictures[1], 80)[1], f'{store.name}-glow': men.webp(store.pictures[2], 85)[1]}
    for name, q in store.files.items():
        with open(f'{folder}/{name}.webp', 'wb') as f: f.write(q)
def write(path, b, made, name, extras):
    """Places as whole numbers of two bytes, a thousandth of a unit apart; the pictures lie beside it."""
    if not isinstance(b, Yard): return toolbox_write(path, b, made, name, extras)
    store = next(s for s in STORE.values() if s.pictures is made[0][1]); lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]; out, views, acc, nodes, meshes_ = bytearray(), [], [], [dict(name='ROOTTRANSFORM')], []
    def give(a, kind, number, wide=None, **k): a = np.ascontiguousarray(a); views.append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes, **(dict(byteStride=wide) if wide else {}))); out.extend(a.tobytes()); out.extend(bytes(-len(out) % 4)); acc.append(dict(bufferView=len(views) - 1, componentType=number, count=len(a), type=kind, **k)); return len(acc) - 1
    def whole(a, most, dtype, wide): q = np.zeros((len(a), wide), dtype); q[:, :a.shape[1]] = np.rint(a * most); return q
    def mesh(part, *pieces, **k):
        """pieces: (places, normals, coordinates, triangles), with the number of its material"""
        size = float(max(np.abs(P).max() for (P, *_), _ in pieces)); made_ = []
        for (P, N, uv, tri), material in pieces: q = whole(lay(P) / size, 32767, '<i2', 4); made_.append(dict(attributes=dict(POSITION=give(q, 'VEC3', 5122, 8, normalized=True, min=(q[:, :3].min(0) / 32767).tolist(), max=(q[:, :3].max(0) / 32767).tolist()), NORMAL=give(whole(lay(N), 127, 'i1', 4), 'VEC3', 5120, 4, normalized=True), TEXCOORD_0=give(whole(np.c_[uv[:, 0], 1 - uv[:, 1]], 65535, '<u2', 2), 'VEC2', 5123, 4, normalized=True)), indices=give(tri.ravel().astype('<u2'), 'SCALAR', 5123), material=material))
        meshes_.append(dict(primitives=made_)); nodes.append(dict(name=part, mesh=len(meshes_) - 1, scale=[size] * 3, **k))
    parts = made[0][0]; thin = [q for q in parts if q.endswith(' thin')]
    for part in parts:
        if part not in thin: mesh(part, (parts[part], 0), *((parts[q], 1) for q in thin if q == part + ' thin'))
    nodes[0]['children'] = [i for i, q in enumerate(nodes) if q['name'] == 'body']
    for body in b.cast: [mesh('shadow', ((sh.at, sh.normal, sh.at[:, :2] * 0, sh.tri), 0)) for sh in body]; nodes[0]['children'].extend(range(len(nodes) - len(body), len(nodes)))
    used = nodes[0]['children'] or nodes[0].pop('children'); top = dict(asset=dict(version='2.0', generator='tools/models/buildings'), scene=0, scenes=[dict(nodes=[i for i in range(len(nodes)) if i not in used], extras=extras)], nodes=nodes, meshes=meshes_, **(dict(skins=[dict(joints=[0])]) if used else {}), extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp'],
        materials=[dict(name=store.name + '-thin' * k, **(dict(doubleSided=True) if k else {}), pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=1), metallicFactor=0, roughnessFactor=1), emissiveTexture=dict(index=2), emissiveFactor=[1, 1, 1]) for k in range(1 + bool(thin))], textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in (0, 1, 2)], images=[dict(uri=f'{store.name}{q}.webp', mimeType='image/webp') for q in ('', '-facts', '-glow')], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))])
    text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
    pictures(store, os.path.dirname(path) or '.')
toolbox.finish, toolbox.write = finish, write
