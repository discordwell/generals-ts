# What China's barracks have beside china_parts.py and command_china_parts.py, for other buildings too.
#
# decking          paint: a roof of boards that run down the slope, no two quite alike, with a pale batten on each joint or a dark gap
# flagstones       paint: a yard of large worn stones with dark joints
# radial           paint: the same boards on a `Brim`, running together towards its middle
# bared            less dust and snow lies there, in patches: what a roof is made of is still seen in a match
# ripped           the same paint with a narrow edge of fresh wood round the holes that `pierce` has torn
# mat_green        paint: the soldiers' green cloth with a star in a wreath
# guidon           paint: a red flag that hangs, a golden star above, two golden bars below
# skylights        windows that lie in a slope, in a pale frame
# firebowl         a heavy bowl of stone with eight sides on a step, glowing coals in it; `broken`: a piece of its rim is gone
# rifles, rack     rifles at any places, and the rack on which they lean
# tipped           how something leans: about a place, towards a direction
# slope_at         the place and the way a slope lies there, for what is laid on it
# settled          where such a place lies when the roof has come down (`folded`, `Building.sink`)
# rafters          burnt beams below the holes of a roof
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
def bared(c, least=.12, most=.8, seed=9): c.lies -= least + (most - least) * step(.42, .58, cloud(c.P, .13, seed, 3))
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
def skylights(b, places, size=(5.4, 5.6), black=()):
    """places: matrices as of `slope_at`. black: numbers of those whose glass is gone."""
    x, y = V(*size) / 2; frame = lacquer(rgb(198, 168, 138))
    b.box((-x, x), (-y - .05, -y + .75), (-.5, .7), frame, at=places, w=.14); b.box((-x, x), (y - .75, y + .05), (-.5, .7), frame, at=places, w=.14); [b.box((s * x - .38, s * x + .38), (-y, y), (-.5, .7), frame, at=places, w=.14) for s in (1, -1)]
    def glass_(c): c.lay(c.all, mix(rgb(44, 66, 62), rgb(112, 142, 128), step(.3, .72, cloud(c.L + (0, 0, 3), .34, 4, 2))), .42); c.lay(step(.5, .38, np.abs(c.b)), rgb(190, 158, 128)); c.edge = c.edge * 0 + 9; c.lies -= 1.5
    whole = [M for i, M in enumerate(places) if i not in black]; gone = [M for i, M in enumerate(places) if i in black]; field = lambda: [panel(put((0, 0, .24)), [(-x, -y), (x, -y), (x, y), (-x, y)])]
    if whole: b.share(field(), glass_, whole)
    if gone: b.share(field(), lambda c: (c.lay(c.all, DARK * .7), c.lay(step(.3, .4, cloud(c.L, 1.1, 8, 2) - .28 + .1 * np.abs(c.a)) * step(x - 1.5, x - .9, np.abs(c.a) + .8 * (cloud(c.L, .9, 5, 2) - .5)), rgb(96, 116, 108)), np.subtract(c.lies, 2, out=c.lies)), gone)
def firebowl(b, x, y, r=7., broken=False):
    """Its step stands on z .9. The fire itself is the game's."""
    grey = heavy(BOWL, None, seed=7); stone = lambda c: (heavy(rgb(168, 156, 132), None)(c), joints(c, (4.1, np.arctan2(c.y - y, c.x - x) * 8, 0), dark=.4, wide=.3)); b.stack(eight(x, y, r + 1.7), [(.2, 0), (2.1, 0)], stone, w=.35)
    def coals(c): q = np.hypot(c.x - x, c.y - y); inn = step(r - 1.9, r - 2.3, q) * (c.N[:, 2] > .3); grey(c); c.lay(step(r - 1.5, r - 2., q) * (c.N[:, 2] < .5) * (c.z > 4.6), SOOT); k = cloud(c.P, .62, 3, 3); hot = inn * step(.47, .62, k) * (not broken); c.lay(inn, rgb(54, 40, 34)); c.lay(hot, mix(rgb(190, 44, 16), rgb(255, 150, 46), step(.55, .74, k))); c.glow = c.glow + V(1., .45, .14) * hot[:, None]; c.lies -= 2.5 * inn
    if broken: b.on('body', lean=tipped((x, y, 2), 20, 13, .5))
    b.stack(eight(x, y, r), [(1.6, 1.5), (4.1, 1.3), (4.6, 0), (6.9, 0), (6.9, 1.7), (5.3, 2.3)], coals, w=.28)
    b.stack(eight(x, y, 2.2), [(5., 0), (6.3, 1.3)], lambda c: c.lay(c.all, rgb(92, 84, 78), .9), w=.2, fine=.8); b.on('body')
def rifles(b, places):
    """places: matrices, each from the butt to the muzzle along X, its magazine to minus Z. 10.8 long."""
    wood, iron = lacquer(rgb(134, 84, 50)), steel(GUN, .0); k = dict(at=places, w=0, fine=.9)
    b.box((0, 3.), (-.3, .3), (-.85, .2), wood, **k); b.box((2.9, 5.6), (-.34, .34), (-.36, .5), iron, **k); b.box((5.5, 7.6), (-.34, .34), (-.24, .44), wood, **k); b.box((4.7, 5.6), (-.22, .22), (-2.3, -.2), iron, turn=about('y', 16), **k); b.box((7.5, 10.8), (-.19, .19), (.0, .38), iron, **k)
def rack(b, x, y, wide=12., high=11.4, n=5, z=.9, fallen=()):
    """Along X, its rifles lean on it from its left side (+Y). fallen: numbers of those that lie elsewhere."""
    timber = lambda c: (lacquer(rgb(112, 92, 76))(c), blotch(c, 1.1, .8, .3, 5)); a, e = x - wide / 2, x + wide / 2
    b.box((-.5, .5), (-.55, .55), (z - 1, z + high), timber, at=[put((q, y, 0)) for q in (a + 1.2, e - 1.2)], w=.18); b.box((a, e), (y - .5, y + .5), (z + high - 2.3, z + high - 1.2), timber, w=.18); b.box((a + 1.2, e - 1.2), (y + 5.1, y + 5.9), (z - .3, z + .7), timber, w=.15); [b.box((q - .4, q + .4), (y - 1.2, y + 5.6), (z - .4, z + .5), timber, w=.15) for q in (a + 1.2, e - 1.2)]
    at = [along((q, y + 5., z + .8), (q, y + .75, z + high - .7)) @ put((0, 0, 0), about('x', 62)) for i, q in enumerate(np.linspace(a + 2.7, e - 2.7, n)) if i not in fallen]; rifles(b, at)
def rafters(b, o, side, us, v=(.06, .96), r=.42): bars(b, [(o.at(side, u, v[0], -.9), o.at(side, u, v[1], -.9)) for u in us], r, lacquer(rgb(98, 70, 52)), 4)
