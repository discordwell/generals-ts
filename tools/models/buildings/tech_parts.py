# What the technical buildings that players fight for have in common: old works of pale concrete, cream and rusty steel, that belong to no army until somebody takes them (TechArtilleryPlatform, TechOilRefinery, TechReinforcementPad, TechHospital, TechRepairbay).
import copy
from buildings.kit import *
from buildings.warfactory_china_parts import leaning

CREAM, OLD, OLIVE_, STEEL, POST_ = rgb(214, 204, 174), rgb(172, 158, 128), rgb(126, 119, 96), rgb(150, 150, 146), rgb(150, 132, 100)
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def ring(r, n=6, turn=90., at=(0., 0.), flat=1.): return [(at[0] + r * math.cos(math.radians(turn + 360 * i / n)), at[1] + flat * r * math.sin(math.radians(turn + 360 * i / n))) for i in range(n)]
def models(name):
    """The game's models in whose place each state stands: by day, by night, in snow, by night in snow."""
    return {'whole': [name] + [f'{name}_{n}' for n in ('n', 's', 'ns')], 'damaged': [f'{name}_d{n}' for n in ('', 'n', 's', 'ns')], 'ruin': [f'{name}_e{n}' for n in ('', 'n', 's', 'ns')]}

def worn_steel(base=STEEL, seed=3, rust=.5, plates=(6., 5.)):
    """Plates of steel, painted once: rust runs from their joints."""
    def paint(c): metal(base, seed, rust)(c); joints(c, (plates[0], c.t, 0), (plates[1], c.s, 0), dark=.28, wide=.2); c.lay(.4 * (np.abs(c.N[:, 2]) < .6) * step(.5, .72, cloud(np.c_[c.t * .8, c.s * .09, c.t * 0], 1., seed + 2, 2)), rgb(122, 78, 48)); c.rough[:] = .7
    return paint
def stained(base=OLD, gap=(9, 9), seed=3, top=None):
    """Concrete that has stood in the weather for thirty years: pale, with brown stains."""
    def paint(c): concrete(base, gap, top, seed)(c); c.lay(.42 * step(.5, .68, cloud(c.P, .13, seed + 4, 3)), base * V(.7, .64, .55)); c.lay(.25 * step(.55, .7, cloud(c.P, .4, seed + 6, 3)), base * .6)
    return paint
def scorched(c, places, k=.9):
    """Burnt ground: (x, y, size along x, size along y): a ragged black heart with thin smoke round it, on what is level."""
    for i, (x, y, a, b) in enumerate(places): d = np.hypot((c.x - x) / a, (c.y - y) / b) + 1.1 * (cloud(c.P, .16, 60 + i, 3) - .5); c.lay(k * step(1., .35, d) * (c.N[:, 2] > .4), SOOT * 1.1); c.lies -= step(1., .5, d)
def frosted(c, much=.34, drift=0):
    """Snow and sand of the map lie as a thin even veil over an open field or a dark roof, a little more here and less there, so that its lines stay clear: no hard patches, which are the hide of a cow."""
    c.lies += .36 * (cloud(c.P, .09, 71 + drift, 2) - .5) - (1 - much)
def blown(c, rim, much=.7, wide=9., least=.12, drift=0):
    """An open field from which the wind, wheels or rotors have taken the snow: it lies in soft heaps along its rim, and what is painted on the field stays to be read. rim: how far each place is from there. Of sand there is a film in the same places."""
    c.lies += least + (much - least) * step(wide, wide * .2, rim + .9 * wide * (cloud(c.P, .11, 73 + drift, 3) - .5) * 2) - .75
def charred(c, share=.35, seed=3, size=.2, k=.8):
    """Soot in ragged patches, black, drawn out upwards. What is `bare` has been left alone by the fire. Between the black lies a frost at most: closed snow beside soot is the hide of a cow."""
    n = cloud(c.P * V(1, 1, .62), size, seed, 5) + .05 * (cloud(c.P, .9, seed + 5, 2) - .5); t = .5 + .11 * (2.2 * (.5 - share)); m = (.45 * step(t - .12, t + .01, n) + .55 * step(t - .01, t + .07, n)) * (1 - np.clip(c.bare, 0, 1)); c.lay(k * m, SOOT * 1.15); c.lies = np.minimum(c.lies, -.38) - m; c.glow = c.glow * (1 - m)[:, None]
def sooted(b, share, seed=3, size=.2, parts=('body',), dark=False):
    """A whole house that has burnt: all that is built already gets the soot of `charred` on its own paint, but not the army's colour. dark: no window of it is lit by night any more."""
    done = {}
    for p in b.pieces:
        if p.part in parts: coat = b.painter(p.paint); p.paint = done.setdefault(id(p.paint) if p.paint is not None else 0, (lambda c, coat=coat: (coat(c), charred(c, share, seed, size), np.multiply(c.glow, not dark, out=c.glow)), p.paint))[0]
def given_way(b, since, f):
    """What has been built since `since` (`b.now()`) is pushed about by f(places) -> places: dents and bulges in a tank, as its lamps sit there in the game's."""
    for p in b.pieces[since[0]:]:
        sheets = []
        for M in p.places:
            for sh in p.sheets:
                at = v_lean(M, sh.at); no = sh.normal @ M[:3, :3].T; d = 1e-2; to = f(at); J = np.stack([(f(at + d * e) - to) / d for e in np.eye(3)], 2); new = copy.copy(sh); new.at, new.normal = to, unit(np.einsum('nij,nj->ni', np.linalg.pinv(J).transpose(0, 2, 1), no)); sheets.append(new)
        p.sheets, p.places = sheets, [np.eye(4)]
def both_sides(net, paint_off=.06):
    """A torn sheet that one sees from either side."""
    P = np.asarray(net, float); n = men.normals(P, False); return [grid(P + n * paint_off, n), grid(P - n * paint_off, -n)]
def panes(wide, high, cross=True, bars=2, bar=rgb(196, 194, 184), lit=0.):
    """What closes a large opening of a works: black behind a lattice of pale steel. lit: how brightly it shines at night."""
    def leaf(c, u, v):
        u = u % wide; d = np.minimum.reduce([np.abs(u - wide * i / bars) for i in range(bars + 1)] + [v, high - v]); x = np.full(len(u), 9.)
        if cross: w = wide / bars; q = u % w; x = np.minimum(np.abs(q * high - v * w), np.abs((w - q) * high - v * w)) / math.hypot(w, high)
        c.lay(c.all, rgb(30, 32, 36)); c.lay(.35 * step(.3, 1., v / high + .2 * u / wide), rgb(74, 84, 96)); c.lay(np.maximum(step(.42, .22, d), .85 * step(.3, .14, x)), bar); c.rough[:] = .5
        if lit: c.glow = c.glow + LAMP * (lit * step(.3, .6, np.minimum(d, x + .1)))[:, None]
    return leaf
def flood(b, at, turn, high=0., paint=POST_):
    """A lamp on a wall or mast that looks down: its glass shines at night."""
    M = put(at, turned(('y', 38), ('z', turn))); b.add(solid([[(x, y, z) for y, z in ((-.9, -.7), (.9, -.7), (.9, .7), (-.9, .7))] for x in (-.7, .6)], .15), lambda c: (c.lay(c.all, paint * .6), c.lay((c.LN[:, 0] > .8) * 1., rgb(250, 240, 206)), c.__dict__.update(glow=c.glow + rgb(255, 226, 170) * (c.LN[:, 0] > .8)[:, None])), M)

def red_lamp(b, at, foot=None):
    """A dome of dark red glass in an iron ring, its middle where the game lets one of its red lights blink. It does not shine itself, or nobody would see the light go out. foot: from where a thin post carries it, if it stands on nothing."""
    def glass(c): c.lay(c.all, IRON); c.lay(step(-.05, .1, c.a) * step(.95, .85, np.hypot(c.b, c.c)), rgb(142, 26, 20)); c.rough[:] = .3; c.lies -= 1; c.bare = c.all
    b.round([(-.5, .95), (-.15, .95), (-.1, .66), (.45, .52), (.75, .25), (.8, 0)], put(at, UP), glass, 8, w=0, fine=1.3)
    if foot is not None: b.tube([foot, V(*at) - V(0, 0, .4)], .2, IRON, 4, fine=.5)

# ---------------------------------------------------------------- round walls and roofs that can be torn
def torn(places, seed=1, rough=.16):
    """f(degrees) -> how much is gone there, 0 to 1. places: (degrees, half its width in degrees, how much)"""
    def f(a):
        a = np.asarray(a, float); n = men.noise(np.c_[a / 7., a * 0, a * 0], 1., seed) - .5; k = np.zeros(len(a))
        for at, wide, much in places: d = np.abs((a - at + 180) % 360 - 180) / wide; k = np.maximum(k, much * (1 - step(.55, 1.05, d + .5 * n)) * (1 + rough * n * 2))
        return np.clip(k, 0, 1)
    return f
def turned_to(sheets, way):
    """A smooth ring that looks the other way than `soft` lets it: into a tank, or up from a roof that has sunk. way: +1 as it is, -1 turned over."""
    for sh in sheets:
        if way < 0: sh.normal, sh.tri = -sh.normal, sh.tri[:, ::-1]
    return sheets
def shell(b, at, r, z, paint, inside=None, gone=None, cols=40, thick=.5):
    """An upright round wall from z[0] to z[1], open above. gone: f(degrees), the share of its height that is missing. r: one radius, or that below and above."""
    a = np.arange(cols) * 360 / cols; lo, hi = np.broadcast_to(r, 2); top = z[1] - (z[1] - z[0]) * (gone(a) if gone else 0 * a); s = np.radians(a); ray = np.c_[np.cos(s), np.sin(s)]; net = lambda q, zs: np.stack([np.c_[at[0] + ray[:, 0] * (q + lo + (hi - lo) * (h - z[0]) / (z[1] - z[0])), at[1] + ray[:, 1] * (q + lo + (hi - lo) * (h - z[0]) / (z[1] - z[0])), h] for h in zs])
    rows = [z[0] + (top - z[0]) * t for t in (0, .5, 1)]; b.add(soft(net(0, rows), True), paint)
    if gone is not None or inside is not None: inner = net(-thick, rows[::-1]); b.add(turned_to(soft(inner, True), -1), inside if inside is not None else rgb(60, 52, 44)); rim_ = np.stack([net(0, [top])[0], net(-thick, [top])[0]]); b.add([grid(np.concatenate([rim_, rim_[:, :1]], 1), np.broadcast_to(V(0, 0, 1.), (2, cols + 1, 3)))], paint, fine=.7)
def cap(b, at, rings, paint, gone=None, cols=40, below=None):
    """A round roof that one sees from above: rings (radius, height) from its rim inwards. gone: f(degrees), the share that is missing, from the rim on. below: the paint of its underside where one sees it through a hole."""
    a = np.arange(cols) * 360 / cols; s = np.radians(a); P = np.array([(*q,) for q in rings], float); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; way /= way[-1]; k = gone(a) * .97 if gone else 0 * a; n = len(rings) + (2 if gone else 0); net = []
    for t in np.linspace(0, 1, n) if gone else way: u = k + (1 - k) * t; r, h = np.interp(u, way, P[:, 0]), np.interp(u, way, P[:, 1]); net.append(np.c_[at[0] + np.cos(s) * r, at[1] + np.sin(s) * r, h])
    lid = soft(np.array(net), True); b.add(turned_to(lid, np.sign(lid[0].normal[:, 2].sum())), paint)          # also where it has sunk in one sees it from above

def storeys(c, u, z, floors, grid=(6.2, 2.9), sill=(2.3, 5.3), pitch=7.2, lit=.16, seed=1, ribbon=False, off=0., where=None, pair=False):
    """Rows of windows painted on a large house: u along its wall, z above its ground. floors: from and to. grid: how far apart and how wide. ribbon: one band of glass with thin bars. pair: each window has two wings. where: on which places, if not on all walls. Some are lit at night, greenish and warm."""
    up = np.abs(c.N[:, 2]) < .5 if where is None else where; n, k = np.floor(z / pitch), np.floor((u - off) / grid[0]); h, w = z - n * pitch, (u - off) - k * grid[0] - grid[0] / 2; on = up * (n >= floors[0]) * (n < floors[1]); tall = np.minimum(h - sill[0], sill[1] - h); side = grid[1] / 2 - np.abs(w) if not ribbon else grid[0] / 2 - .24 - np.abs(w)
    side = np.minimum(side, np.abs(w) - .2) if pair else side; d = np.minimum(tall, side); who = men.noise(np.c_[k, n, k * 0 + seed] * 1., 1.37, 5); pane_ = on * step(-.05, .06, d); c.lay(on * .55 * step(-.5, -.3, d if not ribbon else tall) * step(.1, -.05, d), c.col * 1.1); c.lay(pane_, rgb(54, 76, 84) * (.66 + .5 * who)[:, None]); c.lay(pane_ * .35 * step(.6, 1., (h - sill[0]) / (sill[1] - sill[0]) + .2 * w / grid[0]), rgb(128, 156, 166)); c.lay(.45 * on * step(.5, .05, h - sill[1]) * step(-.05, .05, h - sill[1]) * (side > -.1), c.col * .5); c.rough = np.where(pane_ > .5, .5, c.rough)
    shine = pane_ * (men.noise(np.c_[k + 31, n + 7, k * 0 + seed] * 1., 1.37, 9) > 1 - lit) * step(.05, .3, d); c.glow = c.glow + (rgb(206, 226, 150) * (.55 + .5 * who)[:, None]) * shine[:, None]
def mound(b, at, r, high, paint=None, seed=1):
    """A heap of what has fallen: broken stones of all sizes, paler and darker, with black between them, and no smooth hill."""
    coat = b.painter(paint)
    def skin(c):
        coat(c); p = c.P / 2.3 + .55 * np.stack([cloud(c.P, .45, seed + q, 2) for q in (1, 2, 3)], 1) * 2; k = np.floor(p); d = np.minimum(p - k, 1 - p + k).min(1); c.col = c.col * (.6 + .85 * men.noise(k * 1., 1.37, seed))[:, None]; c.lay(.7 * step(.17, .05, d), c.col * .3); c.lies -= .5 * step(.2, .05, d)
    rx, ry = np.broadcast_to(r, 2); b.heap(at, (rx * .8, ry * .8), high * .8, skin, seed); b.chunks(at, (rx * .95, ry * .95), int(min(7 + rx * ry * .12, 24)), (1.5, 4.2), skin, seed=seed + 50, high=high * .9)
def slabs(b, plan, bites, zs, paint, seed=1):
    """The floors of a broken house, so that one sees them one above the other where its corner is gone: each torn a little further back than the wall."""
    for i, z in enumerate(zs):
        near = [(x, y, r * (1.02 + .12 * ((i * 7 + seed) % 3))) for x, y, r, h in bites if h < z + 3]
        if near: b.stack(bitten(plan, near, seed + i), [(z - .5, 0), (z + .5, 0)], paint, w=0)
def finer(b, k):
    """So many times the points for all pieces that are built already, or fewer: a house as large as this one has walls that no picture could take as finely as a door."""
    for p in b.pieces: p.fine *= k
