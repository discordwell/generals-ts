# What China's barracks have beside china_parts.py and command_china_parts.py, for other buildings too.
#
# decking          paint: a roof of boards that run down the slope, no two quite alike, with a pale batten on each joint or a dark gap
# flagstones       paint: a yard of large worn stones with dark joints
# radial           paint: the same boards on a `Brim`, running together towards its middle
# drifts           snow and dust lie there in wide soft patches, over boards and edges alike
# charred          black fields with grey ash in them, where a roof has burnt
# barred           what closes a small window: a dark hole behind bars, yellow by night
# halo             light that stands on the wall round lit windows by night
# ripped           the same paint with a narrow edge of fresh wood round the holes that `pierce` has torn
# mat_green        paint: the soldiers' green cloth with a star in a wreath
# guidon           paint: a red flag that hangs, a golden star above, two golden bars below
# skylights        windows that lie in a slope, in a pale frame
# firebowl         a heavy bowl of stone with eight sides on a step, glowing coals in it; `broken`: its rim lies about it in pieces
# canes            a fence of canes that are set one by one: no two as high, as thick, as grey or as straight
# lattice_door     a tall door of crossed green slats in a pale steel frame
# rifles, rack     rifles at any places, and the rack on which they lean
# tipped           how something leans: about a place, towards a direction
# slope_at         the place and the way a slope lies there, for what is laid on it
# settled          where such a place lies when the roof has come down (`folded`, `Building.sink`)
# rafters          burnt beams below the holes of a roof
# give_way         a house whose roof comes down, in a third fewer pieces
import functools
from buildings.command_china_parts import *

WOOD_ROOF, LOG, BOWL, GUN = rgb(148, 90, 55), rgb(198, 138, 92), rgb(84, 78, 72), rgb(58, 58, 60)


# ---------------------------------------------------------------- paint
def decking(base=WOOD_ROOF, wide=1.7, batten=None, seed=3, burnt=False):
    """Boards that run down a slope: c.t across them, c.s up. batten: the colour of a strip of wood over each joint, else there is a dark gap. burnt: some boards are charred."""
    def paint(c):
        n = np.floor(c.t / wide); of = lambda k: men.noise(np.c_[n, n * 0 + k, n * 0 + getattr(c, 'side', 0) * 3.3] * 1., 1.37, seed); c.lay(c.all, base, .8); c.col = mix(c.col, c.col * V(1.16, .96, .82), .8 * step(.45, .8, of(7)))
        c.col = c.col * (.82 + .36 * of(0) + .16 * (cloud(np.c_[c.t * 1.3, c.s * .16, n], 1., seed + 2, 2) - .5))[:, None]; blotch(c, 1.08, .84, .11, seed)
        joints(c, (11, c.s + 11 * of(3), 0), dark=.3, wide=.16)
        if burnt: c.col = c.col * (1 - .4 * step(.5, .72, men.noise(np.c_[n, np.round(c.s / 5), n * 0] * 1., 1.7, 11)))[:, None]; c.lay(.8 * step(.52, .68, cloud(c.P, .15, 23, 3)), SOOT * 1.2); c.lies -= .7
        d = np.abs((c.t + wide / 2) % wide - wide / 2)
        if batten is None: c.col = c.col * (1 - .46 * np.exp(-(d / .17) ** 2))[:, None]
        else: shade_ = (c.t + wide / 2) % wide - wide / 2; c.col = c.col * (1 - .5 * np.exp(-((shade_ - .48) / .22) ** 2))[:, None]; c.lay(.8 * step(.36, .22, d), batten * (.8 if burnt else 1.))
    return paint
def flagstones(base=rgb(166, 156, 134), size=(11.6, 9.2), joint=rgb(104, 92, 70), seed=4, wide=.22):
    """Large stones laid in rows, no two rows alike, their corners worn round, a pale back and a dark joint full of earth."""
    def paint(c):
        row = np.floor(c.y / size[1]); v = (c.y / size[1] - row - .5) * size[1]; u = c.x / size[0] + 3 * chance(row, seed=seed); n = np.floor(u); side = lambda n: n + .6 * (chance(n, row, seed=seed + 2) - .5)
        n = n - (u < side(n)) + (u >= side(n + 1)); a, e = side(n), side(n + 1); u, w, tone = (u - (a + e) / 2) * size[0], (e - a) * size[0], chance(n, row, seed=seed + 7)
        q = np.hypot(np.maximum(np.abs(u) - w / 2 + 1.5, 0), np.maximum(np.abs(v) - size[1] / 2 + 1.5, 0)) + .5 * (cloud(c.P, .5, seed, 2) - .5)
        c.lay(c.all, base, .9); c.col = mix(c.col, c.col * V(.97, 1., .97), tone) * (.86 + .24 * tone)[:, None]; c.col = c.col * (1 + .1 * step(1.2, .2, q) - .16 * band(.95, 1.3, q, .2))[:, None]; blotch(c, 1.07, .84, .16, seed + 1, .8); c.lay(step(1.5 - wide * 1.3, 1.5 - wide * .5, q), joint)
    return paint
def radial(o, paint):
    def skin(c): r = np.maximum(o.r0 - c.s / 1.06, .34 * o.r0); held = c.t; c.t = c.t * o.r0 / r; paint(c); c.t = held
    return skin
def drifts(c, least=.1, most=.85, size=.09, seed=9, melted=0.):
    """How much of what flat places hold stays there, in wide soft patches. The picture says it at every second of its points only, so a narrow or a sharp patch has edges like stairs. melted: how much of it is gone again, for each point."""
    c.lies -= 1 - (least + (most - least) * step(.3, .7, cloud(c.P, size, seed, 2))) * (1 - melted)
BLACK, CINDER, NIGHT_YELLOW = rgb(36, 33, 31), rgb(132, 127, 120), rgb(236, 204, 78)
def charred(c, spots, much=1., seed=5, wide=1.7):
    """spots: (x, y, radius), seen from above. Its edge is torn and goes by boards, `wide` each; round it they are singed. Out: how black each point is."""
    wild = .95 * (cloud(c.P, .15, seed, 3) - .5) + .4 * (cloud(c.P, .8, seed + 1, 2) - .5) + .3 * (chance(np.floor(c.t / wide), seed=seed) - .5); far = np.min([np.hypot(c.x - x, c.y - y) / r for x, y, r in spots] or [c.all * 9], 0) + wild; k = much * step(1.05, .88, far)
    c.col = c.col * (1 - .55 * much * step(1.5, .95, far))[:, None]; ashes = step(.42, .66, cloud(c.P, .7, seed + 2, 3)) * (.3 + .7 * step(.36, .6, cloud(c.P, .2, seed + 4, 2))); held = c.t; c.lay(.97 * k, mix(BLACK, CINDER, .8 * ashes)); d = np.abs((held + wide / 2) % wide - wide / 2); c.col = c.col * (1 - .4 * k * np.exp(-(d / .2) ** 2))[:, None]
    c.bare = np.maximum(c.bare, k); c.team = c.team * (1 - k); c.rough = np.maximum(c.rough, .9 * k); return k
@functools.cache
def barred(wide, high, lit=True, rim_=.32):
    """Its frame is painted: one that stands out of the wall is half a point wide in the small picture of what shines, and a black ring round each window by night."""
    def fill(c, u, v):
        way = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); frame = step(rim_ + .05, rim_ - .05, way); h = high - 2 * rim_; bar = np.maximum(step(.24, .15, np.abs(((v - rim_) / h * 3 + .5) % 1 - .5) * h / 3), step(.2, .12, np.abs(u - wide / 2)) * .8) * (1 - frame)
        c.lay(c.all, rgb(25, 23, 25)); c.lay(bar, rgb(92, 72, 60)); c.lay(frame, rgb(104, 72, 56) if lit else rgb(64, 50, 42)); c.col = c.col * (1 + .35 * frame * step(.14, .04, way) * (v > high / 2) - .45 * band(rim_, rim_ + .2, way, .05) * (v > high * .6))[:, None]; c.rough[:] = .8; c.lies -= 2; c.bare = c.all * 1.; c.glow = c.glow + NIGHT_YELLOW * (1.05 - .2 * bar - .25 * frame)[:, None] * (1. if lit else 0)
    return fill
def halo(c, windows, much=.34, light=NIGHT_YELLOW, size=(1.05, 1.45)):
    """windows: (x, y, z) of their middles. By night their light stands on the wall round them."""
    for w in windows: q = np.abs(c.P - V(*w)); c.glow = np.maximum(c.glow, light * (much * step(1.2, -.1, np.maximum(np.hypot(q[:, 0], q[:, 1]) - size[0], q[:, 2] - size[1])))[:, None])
def ripped(paint, holes, pale=rgb(190, 146, 100)):
    def coat(c):
        paint(c)
        for *q, r in holes: d = np.linalg.norm(c.P - V(*q), axis=1) / r + .3 * (cloud(c.P, .8, 7, 2) - .5); c.lay(.5 * band(.8, 1.02, d, .1), pale); m = .6 * step(1.5, 1.05, d); c.col = c.col * (1 - .55 * m * (d > .98))[:, None]
    return coat if holes else paint
GREEN_CLOTH = rgb(112, 138, 56)
def mat_green(at, half, r=2.7):
    """at: the middle (x, y) of the cloth, half: half its length and width."""
    def paint(c): u, v = c.y - at[1], at[0] - c.x; c.lay(c.all, GREEN_CLOTH, .95); blotch(c, 1.12, .86, .2, 5); wreath(c, c.all, u, -v, r, GREEN_CLOTH, rgb(40, 52, 24), rgb(36, 46, 22), inner=.62); d = np.minimum(half[1] - np.abs(u), half[0] - np.abs(v)); c.lay(step(.6, .4, d), rgb(70, 90, 38))
    return paint
def guidon(wide, high):
    """c.t across it, c.s down."""
    def paint(c): c.lay(c.all, rgb(214, 34, 26), .9); c.col = c.col * (.92 + .16 * cloud(c.P, .6, 3, 2))[:, None]; c.lay(step(.1, -.1, star(c.t, high * .3 - c.s, wide * .4)), rgb(250, 206, 60)); [c.lay(band(q, q + .5, c.s, .06), rgb(240, 190, 60)) for q in (high * .72, high * .72 + .95)]; c.lies -= 1
    return paint


# ---------------------------------------------------------------- places
def tipped(at, towards, degrees, down=0.):
    """What stands at `at` leans by so many degrees `towards` a direction (0 is ahead, 90 to the left), and has sunk."""
    return put(V(*at) - V(0, 0, down), turned(('z', -towards), ('y', degrees), ('z', towards))) @ put(-V(*at))
def slope_at(o, side, u, v, up=0.):
    """On a `Gable`: X along the ridge, Y up the slope, Z out of it."""
    a = o.at(side, u, v, up); x, y = unit(o.at(side, u + .01, v) - o.at(side, u - .01, v)), unit(o.at(side, u, v + .02) - o.at(side, u, v - .02)); z = unit(np.cross(x, y)); z = z * (1 if z[2] > 0 else -1); return put(a, np.stack([x, np.cross(z, x), z], 1))

def settled(fold, M):
    """A matrix on a roof, moved with it and lying as it lies there now."""
    at = np.array([(M @ (x, y, 0, 1))[:3] for x, y in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]); at = at - np.c_[0 * at[:, :2], fold[0](at)[0]]; x = unit(at[1] - at[2]); z = unit(np.cross(x, at[3] - at[4])); return put(at[0], np.stack([x, np.cross(z, x), z], 1))


# ---------------------------------------------------------------- pieces
def skylights(b, places, size=(5.4, 5.6), black=(), frame=lacquer(rgb(198, 168, 138))):
    """places: matrices as of `slope_at`. black: numbers of those whose glass is gone."""
    x, y = V(*size) / 2
    b.box((-x, x), (-y - .05, -y + .75), (-.5, .7), frame, at=places, w=.14); b.box((-x, x), (y - .75, y + .05), (-.5, .7), frame, at=places, w=.14); [b.box((s * x - .38, s * x + .38), (-y, y), (-.5, .7), frame, at=places, w=.14) for s in (1, -1)]
    def glass_(c): c.lay(c.all, mix(rgb(44, 66, 62), rgb(112, 142, 128), step(.3, .72, cloud(c.L + (0, 0, 3), .34, 4, 2))), .42); c.lay(step(.5, .38, np.abs(c.b)), rgb(190, 158, 128)); c.edge = c.edge * 0 + 9; c.lies -= 1.5
    whole = [M for i, M in enumerate(places) if i not in black]; gone = [M for i, M in enumerate(places) if i in black]; field = lambda: [panel(put((0, 0, .24)), [(-x, -y), (x, -y), (x, y), (-x, y)])]
    if whole: b.share(field(), glass_, whole)
    if gone: b.share(field(), lambda c: (c.lay(c.all, DARK * .7), c.lay(step(.3, .4, cloud(c.L, 1.1, 8, 2) - .28 + .1 * np.abs(c.a)) * step(x - 1.5, x - .9, np.abs(c.a) + .8 * (cloud(c.L, .9, 5, 2) - .5)), rgb(96, 116, 108)), np.subtract(c.lies, 2, out=c.lies)), gone)
def firebowl(b, x, y, r=7., state='whole', lies=None):
    """Its step stands on z .9. The fire itself is the game's. Hit, two pieces of its rim have come loose; in ruins all of them lie and lean in what is left of it. lies: paint, how snow and dust stay on it."""
    grey = heavy(BOWL, None, seed=7); ruin = state == 'ruin'; lies = lies or (lambda c: None); sooty = lambda c, much=.8: (c.lay(much * step(.42, .6, cloud(c.P, .3, 15, 3)), mix(BLACK, CINDER, .7 * step(.5, .7, cloud(c.P, .8, 6, 2)))), setattr(c, 'bare', c.all * .8)) if state != 'whole' else None
    def stone(c): heavy(rgb(168, 156, 132) if not ruin else rgb(146, 138, 124), None)(c); joints(c, (4.1, np.arctan2(c.y - y, c.x - x) * 8, 0), dark=.4, wide=.3); sooty(c, .7); lies(c)
    b.stack(eight(x, y, r + 1.7), [(.2, 0), (2.1, 0)], stone, w=.35)
    def coals(c): q = np.hypot(c.x - x, c.y - y); inn = step(r - 1.9, r - 2.3, q) * (c.N[:, 2] > .3); grey(c); sooty(c); c.lay(step(r - 1.5, r - 2., q) * (c.N[:, 2] < .5) * (c.z > 4.6), SOOT); k = cloud(c.P, .62, 3, 3); hot = inn * step(.47, .62, k) * (not ruin); c.lay(inn, rgb(54, 40, 34)); c.lay(hot, mix(rgb(190, 44, 16), rgb(255, 150, 46), step(.55, .74, k))); c.glow = c.glow + V(1., .45, .14) * hot[:, None]; lies(c); c.lies -= 2.5 * inn
    if state == 'whole': b.stack(eight(x, y, r), [(1.6, 1.5), (4.1, 1.3), (4.6, 0), (6.9, 0), (6.9, 1.7), (5.3, 2.3)], coals, w=.28)
    else:
        b.stack(eight(x, y, r), [(1.6, 1.5), (4.1 if not ruin else 2.9, 1.3), (4.5 if not ruin else 2.6, 2.4)], coals, w=.28)
        # Each side of the rim is a block: where its foot stands along the way out, how high, how far it leans out, turned, leaning along; the last two: how much of its upper edge is gone left and right
        rim_ = [(0, 4.1, 0, 0, 0, 0, 0)] * 8 if not ruin else [(-2.4, 2.9, -52, 14, 6, .5, 1.6), (.3, 1.9, 19, -7, -5, 0, .9), (-.5, 2.4, -24, 9, 9, 1.4, .3), (2.2, 2.2, 74, 20, 0, .4, 1.9), (0, 2.5, 9, 4, -6, 0, 0), (-.3, 2.3, -14, -6, 4, 1.2, 0), (-3.1, 3.3, -68, -16, 12, 1.8, .2), (.9, 2., 31, 11, -9, .2, 1.1)]
        if not ruin: rim_[5], rim_[4] = (1.5, 2.3, 58, 12, 8, .3, 1.5), (.2, 3.9, 13, 5, -5, 0, 1.2)
        for i, (way, z, out, turn, along_way, left, right) in enumerate(rim_):
            h, o, n = 2.9, r * TURN, (r - 1.7) * TURN; foot = [(0, -o), (0, o), (-1.7, n), (-1.7, -n)]; top = [(0, -o + left), (0, o - right), (-1.7, n - right), (-1.7, -n + left)]; M = put((x, y, 0), turned(('z', 45 * i))) @ put((r + way, 0, z), turned(('x', along_way), ('y', out), ('z', turn)))
            b.add(solid([[(*q, 0.) for q in foot], [(*q, h) for q in top]], .24), lambda c: (grey(c), np.multiply(c.col, 1.25 if not ruin else 1.9, out=c.col), sooty(c, .85 if not ruin else .6), c.lay(.9 * step(-1.1, -1.5, c.a) * (c.LN[:, 2] < .6), SOOT), lies(c)), M)
        if ruin: b.heap((x + .6, y - .4, 2.4), (3.6, 3.1), 1.9, lambda c: (c.lay(c.all, mix(BLACK, CINDER, .9 * step(.48, .66, cloud(c.P, .7, 8, 2)))), lies(c)), 6)
    if not ruin: b.stack(eight(x, y, 2.2), [(5., 0), (6.3, 1.3)], lambda c: c.lay(c.all, rgb(92, 84, 78), .9), w=.2, fine=.8)
def rifles(b, places):
    """places: matrices, each from the butt to the muzzle along X, its magazine to minus Z. 10.8 long."""
    wood, iron = lacquer(rgb(134, 84, 50)), steel(GUN, .0); k = dict(at=places, w=0, fine=.9)
    b.box((0, 3.), (-.3, .3), (-.85, .2), wood, **k); b.box((2.9, 5.6), (-.34, .34), (-.36, .5), iron, **k); b.box((5.5, 7.6), (-.34, .34), (-.24, .44), wood, **k); b.box((4.7, 5.6), (-.22, .22), (-2.3, -.2), iron, turn=about('y', 16), **k); b.box((7.5, 10.8), (-.19, .19), (.0, .38), iron, **k)
def rack(b, x, y, wide=12., high=11.4, n=5, z=.9, fallen=()):
    """Along X, its rifles lean on it from its left side (+Y). fallen: numbers of those that lie elsewhere."""
    timber = lambda c: (lacquer(rgb(112, 92, 76))(c), blotch(c, 1.1, .8, .3, 5)); a, e = x - wide / 2, x + wide / 2
    b.box((-.5, .5), (-.55, .55), (z - 1, z + high), timber, at=[put((q, y, 0)) for q in (a + 1.2, e - 1.2)], w=.18); b.box((a, e), (y - .5, y + .5), (z + high - 2.3, z + high - 1.2), timber, w=.18); b.box((a + 1.2, e - 1.2), (y + 5.1, y + 5.9), (z - .3, z + .7), timber, w=.15); [b.box((q - .4, q + .4), (y - 1.2, y + 5.6), (z - .4, z + .5), timber, w=.15) for q in (a + 1.2, e - 1.2)]
    at = [along((q, y + 5., z + .8), (q, y + .75, z + high - .7)) @ put((0, 0, 0), about('x', 62)) for i, q in enumerate(np.linspace(a + 2.7, e - 2.7, n)) if i not in fallen]; rifles(b, at)
def down_at(fold, x, y): return fold[0](np.array([[x, y, 0.]]))[0][0]
def rafters(b, o, side, us, v=(.06, .96), r=.42, paint=lacquer(rgb(98, 70, 52)), fold=None):
    """fold: the roof has come down so (`folded`), and they with it: then they are built after `Building.sink`, which would cut each of them into many pieces."""
    at = lambda u, w: (lambda p: p - V(0, 0, down_at(fold, *p[:2]) if fold else 0))(o.at(side, u, w, -.9)); bars(b, [(at(u, v[0]), at(u, v[1])) for u in us], r, paint, 4)
def give_way(b, since, fold, low, high, inside):
    """`Building.sink`, but what has the paint `inside`, the dark inner sides of the walls, goes down as it is, and ends below the roof: cut along all folds it was a tenth of the file."""
    held = [p for p in b.pieces[since[0]:] if p.paint is inside]; b.pieces[since[0]:] = [p for p in b.pieces[since[0]:] if p.paint is not inside]; b.sink(since, fold, low, high)
    for p in held:
        for sh in p.sheets: z = np.minimum(sh.at[:, 2], high - 1.5); sh.at = np.c_[sh.at[:, :2], z - fold[0](sh.at)[0] * np.clip((z - low) / (high - low), 0, 1)]
    b.pieces += held


# ---------------------------------------------------------------- the fence, doors
STRAWS = [rgb(*q) for q in ((214, 186, 140), (190, 160, 118), (166, 148, 120), (146, 130, 110), (120, 102, 84), (200, 178, 150), (100, 84, 70))]
def canes(b, path, high=10.4, bites=(), gone=(), seed=3, pitch=.84, lies=None):
    """path: (x, y), its outer side to the right. high: of most of them; a few stand a unit above it, more end below. bites: (x, y, radius, height) where a blast has been: they are broken off there, lean away and are black. gone: (x, y) where one has fallen out."""
    g = np.random.default_rng(seed); p = np.array(path, float); kinds, rails, up = {}, [], V(0, 0, 1); long0, r0 = 10., .62
    for a, e in zip(p, p[1:]):
        long = np.linalg.norm(e - a); d = (e - a) / long; n = V(-d[1], d[0]); x = .4; wave = lambda q: .75 * math.sin(q * .43 + seed) + .5 * math.sin(q * 1.07 + 2 * seed)
        while x < long - .2:
            r = g.uniform(.5, .74); q = a + d * x; h = high + .4 * wave(x) + g.uniform(-.75, .45) + (g.uniform(.5, 1.) if g.uniform() < .08 else 0) - (g.uniform(1., 2.8) if g.uniform() < .06 else 0); side, fore = g.normal(0, .8) + (g.choice((-1, 1)) * g.uniform(2.5, 5) if g.uniform() < .05 else 0), g.normal(0, .8); tone = int(g.integers(0, len(STRAWS) + 1)) % len(STRAWS); black = False
            for u, v, rad, low in bites:
                k = np.linalg.norm(q - (u, v)) / rad
                if k < 1.25: black = black or g.uniform() < 1.5 - k; away = np.sign((q - (u, v)) @ d) or 1
                if k < 1.: h = min(h, low * g.uniform(.35, 1.5) + (h - low) * step(.55, 1.05, k) * g.uniform(.4, 1.)); side += away * g.uniform(-4, 16) * (1 - k); fore += g.uniform(-16, 16) * (1 - .5 * k)
            x += 2 * r * pitch
            if any(np.linalg.norm(q - w) < .75 for w in np.reshape(gone, (-1, 2))) or h < .8: continue
            M = put((*(q + n * g.uniform(-.16, .16)), -.6), np.stack([V(*d, 0), V(*n, 0), up], 1) @ turned(('z', g.uniform(-25, 25)), ('x', fore), ('y', side))); M[:3, :2] *= r / r0 * V(1.3, .9); M[:3, 2] *= (h + .6) / long0; kinds.setdefault((tone, black), []).append(M)
        cut, x = [0.], 0.
        while x < long - 9: x += g.uniform(7, 13); cut.append(min(x, long))
        cut[-1] = long; free = lambda q: all(np.linalg.norm(q - w[:2]) > w[2] * .8 for w in bites)
        for z, much in ((2.9, .5), (7.4, .9)):
            for u, v in zip(cut, cut[1:]): q, w = a + d * u, a + d * v; free(q) and free(w) and free((q + w) / 2) and rails.append(((*(q + n * .85), z + g.uniform(-much, much)), (*(w + n * .85), z + g.uniform(-much, much))))
        posts_ = [((*(a + d * u + n * .95), -.5), (*(a + d * u + n * .95 + d * g.uniform(-.3, .3)), high + g.uniform(-2.2, .2))) for u in cut if free(a + d * u)]; bars(b, posts_, .5, lacquer(rgb(92, 76, 62)), 4)
    rails and bars(b, rails, .24, lacquer(rgb(140, 116, 84)))
    for (tone, black), places in sorted(kinds.items()):
        def paint(c, tone=tone, black=black):
            up_, t = c.c, STRAWS[tone]; c.lay(c.all, t, .9); knots = (up_ + .9 * tone) % (2.5 + .17 * tone); c.col = c.col * (1 - .42 * np.exp(-((knots - .2) / .13) ** 2) + .1 * np.exp(-((knots - .5) / .2) ** 2))[:, None]; c.col = c.col * (1.7 * (.9 + .24 * (cloud(c.L * V(2, 2, .3), .7, tone, 2) - .5)) * (.72 + .28 * step(0, 3.2, up_)))[:, None]; c.lay(.5 * step(8.2, 9.8, up_), rgb(168, 158, 144)); c.bare = c.all * .8
            if black: c.lay(step(2., 6.5, up_ + 4 * (cloud(c.L, .5, tone + 3, 2) - .5)), BLACK * 1.3); c.col = c.col * .8
            (lies or (lambda c: None))(c)
        b.add(soft(men.pipe([(0, 0, 0), (0, 0, long0)], [r0, r0 * .92], 4, up=(1, .01, 0), close=(False, True)), True), paint, places, fine=1.25)
def lattice_door(b, M, wide=6., high=12.4, hurt=False, leaf=True):
    """M: the middle of its foot on the wall, X to its right, Y up, Z out of it (`on_wall`)."""
    frame = steel(rgb(190, 184, 166), .2); w = wide / 2; sooty = lambda c: hurt and (c.lay(.85 * step(.45, .62, cloud(c.P, .24, 8, 3)), BLACK * 1.2), setattr(c, 'bare', c.all * .7))
    for x, y in (((-w - .8, -w), (-.5, high + .8)), ((w, w + .8), (-.5, high + .8)), ((-w, w), (high, high + .8))): b.box(x, y, (-.8, .75), lambda c: (frame(c), sooty(c)), at=[M], w=.16)
    def slats(c):
        u, v = c.a, c.b; p = 1.75; near = np.minimum(*(np.abs((q + p / 2) % p - p / 2) for q in ((u + v) / 1.414, (u - v) / 1.414))); c.lay(c.all, rgb(40, 52, 38)); green = rgb(168, 192, 116) * 1.15; c.lay(step(.42, .3, near), green); c.lay(np.maximum(step(.62, .5, np.minimum(w - np.abs(u), np.minimum(v, high - v))), step(.36, .26, np.abs(u))), green * .86); blotch(c, 1.06, .86, .3, 4); c.lay(.35 * step(3.5, 0, v), rgb(130, 112, 80)); c.lies -= 1; sooty(c)
    leaf and b.add([panel(put((0, 0, .45)), [(-w, 0), (w, 0), (w, high), (-w, high)])], slats, M, fine=1.5)
