# The GLA's barracks: a court in a whitewashed wall with a small house of clay whose golden dome, six flat faces and a spire, one sees from afar. Out of its wide door come the rebels. In the court they train: a large dark wing painted on the flat stones, targets, rows of tyres, a well, an orange cloth on four poles over the crates. A store and a hut at the gate have roofs of tiles, a shed one of sheet; two striped awnings, two pillars.
# States: whole, damaged, ruin; and `fort`, `fort_damaged`, `fort_ruin`, the same with sandbags and wire.
from buildings.gla_parts import *
from buildings.palace_parts import gilt_frost, sacks

def models(kind, end): return [f'ubbarr{kind}{f"_{end}{n}" if end else f"_{n}" if n else ""}' for n in ('', 's', 'n', 'ns')]
REPLACES = {f'{fort}{state}'.strip('_') or 'whole': models('kseg' if fort else 'acks', end) for fort in ('', 'fort') for state, end in (('', ''), ('_damaged', 'd'), ('_ruin', 'e'))}
HIDDEN = {'whole': [], 'damaged': [], 'ruin': [], 'fort': ['1BLOCKEDWINDOW0', '1BARBWIRE01', '1BARICADEX01']}
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
shrink = lambda plan, t: inset(np.c_[flatly(plan), flatly(plan)[:, :1] * 0], up_, t, False)[:, :2]
spin = lambda at, *turns: put(at, turned(*turns)) @ put(-V(*at))         # turned about a place
slid = lambda x, y, z, *turns: put((x, y, z), turned(*turns))             # a sheet of a roof, moved and turned about its own middle
LOW, TOP, ROOF = 1.4, 18.3, 16.4                                         # the floor of the court, the top of the house, its roof. The game's floor lies at .6; but below a house too the map rises by steps of .625, and on snow it came up through the court as a white sheet
HOUSE = [(-32.4, -13.3), (-24.5, -13.3), (-24.5, -14.3), (-12.7, -14.3), (-12.7, -13), (-1, -13), (-1, 12.6), (-13.8, 12.6), (-13.8, 24.7), (-24.7, 24.7), (-24.7, 12.6), (-32.4, 12.6)]
STORE, HUT, SHED, DOME = (-33.8, -8.4, 28.8, 41.3), (15.4, 31, -38.1, -20.2), (-31.9, -6.2, -38.9, -28.8), (-13.5, 0)          # from and to along X and Y; and where the dome stands
PILLARS = ((34.9, 9.6), (34.9, -7.7))
GATE = 9., 12.4                                                          # the door of the house: how wide, and how high it stands
TAR, GOLD, TILED, PAVED, GREEN = rgb(84, 76, 74), rgb(228, 172, 66), rgb(160, 112, 66), rgb(170, 140, 98), rgb(100, 108, 72)
CLAY_, SPOTS, WHITED = rgb(246, 220, 150), rgb(208, 166, 84), rgb(234, 228, 200)          # walls a little paler than those of the arms dealer, with yellow bricks where the plaster is gone; and the wall round the court, whitewashed: this pale frame sets it off from the sand
CRATE, BRASS = rgb(146, 100, 68), rgb(204, 148, 66)


# ---------------------------------------------------------------- what this house alone has
def colour_of(b):
    """The army's colour. A broken house is painted darker as a whole, and this not: whose it is, one sees also when it burns."""
    def paint(c): sign(c); c.col = c.col / b.look['bright'] * (1.1 if b.hurt else 1.0); c.bare = c.all * (1 - .2 * (b.state == 'damaged') if b.hurt else .45)
    return paint
def ringed(b, at, high, r, rings, paint, head):
    """A pillar as the other houses have them, with rings in that colour"""
    pillar(b, at, high, r, (), paint, head)
    for h, wide in rings: q = r * (1.06 - .38 * h / .86); b.round([(h * high - wide / 2, q), (h * high - wide / 2 + .1, q + .3), (h * high + wide / 2 - .1, q + .25), (h * high + wide / 2, q - .1)], put(at, turned(('z', 22.5)) @ UP), colour_of(b), 8, w=.05)
def tiled(b, corners, pitch=1.75, row=2.1, gone=(), sag=None, seed=1, eave=True, **k):
    """A roof of round tiles. corners as of `tin`: lower left, lower right, upper right, upper left, as one looks up the slope. gone: (x, y, radius) where they have come down, tile by tile. sag: f(x, y) -> how far it has given way."""
    A, B_, C_, D = (V(*q) for q in corners); side, way = B_ - A, D - A; l, w = np.linalg.norm(side), np.linalg.norm(way); up, along_, slope = unit(np.cross(side, way)), unit(side), unit(way); waves, rows = round(l / pitch), max(1, round(w / row)); g = np.random.default_rng(seed)
    s, v = np.linspace(0, 1, waves * 4 + 1), np.linspace(0, 1, rows + 1) if gone or sag else np.linspace(0, 1, 2); turn = s * waves * 2 * np.pi; at = lambda u, v: (A * (1 - u) + B_ * u) * (1 - v) + (D * (1 - u) + C_ * u) * v
    net = np.stack([at(s[:, None], q) for q in v]) - up * (.16 * np.cos(turn))[None, :, None]; no = np.broadcast_to(unit(up - along_ * (.55 * np.sin(turn))[:, None]), net.shape).copy()
    if sag: net = net - up_ * sag(net[..., 0], net[..., 1])[..., None]
    def paint(c):          # each tile burnt another red, brown or ochre, as on the roofs of the arms dealer
        u, q = (c.L - A) @ along_, (c.L - A) @ slope; i, j = np.floor(u / l * waves), np.floor(q / w * rows); f = u / l * waves - i; e = (q / w * rows - j) * w / rows; k = np.clip(.12 + .62 * chances(seed, i, j) + .75 * (cloud(c.L * V(1, 1, 0), .11, 5, 2) - .36), 0, .999) * 4; n = k.astype(int); c.lay(c.all, mix(TILES[n], TILES[n + 1], k - n) * 1.06, .8)
        c.col = c.col * ((.44 + .7 * np.sin(f * np.pi) ** .6) * (1 - .38 * np.exp(-(e / .36) ** 2) + .10 * np.exp(-((e - .65) / .25) ** 2)))[:, None]; drift(c, .75, seed)
    top = grid(net, no)
    if gone: mid = net.reshape(-1, 3)[top.tri].mean(1); u, q = (mid - A) @ along_, (mid - A) @ slope; i, j = np.floor(u / l * waves), np.floor(np.clip(q / w, 0, .999) * rows); m = A + along_ * ((i + .5) / waves * l)[:, None] + slope * ((j + .5) / rows * w)[:, None]; top.tri = top.tri[~np.any([np.linalg.norm(m[:, :2] - (x, y), axis=1) < r * (.85 + .4 * men.noise(np.c_[i, j, i * 0] * 1., 2.1, seed + n)) for n, (x, y, r) in enumerate(gone)], 0)]
    low = net[0]; out = -unit(slope * (1, 1, 0)); b.add([top] + ([grid(np.stack([low, low - up_ * .55]), np.broadcast_to(out, (2, len(s), 3)))] if eave and not gone else []), paint, **{'fine': .85, **k})
def gable(b, x0, x1, y0, y1, low, high, over=.6, **k):
    """A roof of tiles over a house, its ridge along X."""
    m, drop = (y0 + y1) / 2, (high - low) / (y1 - y0) * 2 * over; gone, ridge = k.pop('gone', ()), k.pop('ridge', ((0, 1),)); z = low - drop; X0, X1 = x0 - over, x1 + over
    for s, e in ((-1, y0 - over), (1, y1 + over)): tiled(b, [(X0, e, z), (X1, e, z), (X1, m, high), (X0, m, high)] if s < 0 else [(X1, e, z), (X0, e, z), (X0, m, high), (X1, m, high)], gone=gone, seed=3 + s, **k)
    sag = k.get('sag') or (lambda x, y: x * 0)
    for a, e in ridge: x = np.linspace(X0 + (X1 - X0) * a + .2, X0 + (X1 - X0) * e - .2, 7); b.tube(np.c_[x, x * 0 + m, high + .1 - sag(x, x * 0 + m)], .62, lambda c: (c.lay(c.all, TILED * 1.06), joints(c, (2.2, c.L[:, 0], 0), dark=.35, wide=.18)), 6, fine=.7)

def golden(b, at, r, broken=()):
    """The dome: six flat faces that come together like a tent, beaten out of old gold: each takes the light in its own way, with plates riveted over each other, brown where rain stands and runs. broken: (x, y, z, radius) on it, where its shell is torn open and one looks inside."""
    x, y, z = at; shape = np.array([(0, 1.), (1.3, .975), (2.5, .905), (3.4, .77), (4.3, .60), (5.1, .435), (5.8, .29), (6.5, .17)]); corners = np.radians(30 + 60 * np.arange(7)); h, q = shape.T; slope = np.gradient(q * r * math.cos(np.pi / 6), h); fine_ = np.linspace(0, 6.5, 14)
    def side(a, e, k, s):
        """One face, in small pieces where it is torn"""
        way = V(math.cos((a + e) / 2), math.sin((a + e) / 2), 0); near = any(np.linalg.norm(V(x, y, z + 3) + way * 6 - V(*p[:3])) < p[3] + 3.4 for p in broken); rows, n = (fine_, 14) if near else (h, 2); u = np.linspace(0, 1, n)[:, None]
        P = np.stack([np.c_[V(x, y) + (V(math.cos(a), math.sin(a)) * (1 - u) + V(math.cos(e), math.sin(e)) * u) * r * np.interp(t, h, q) * k, np.full(n, z + t * k)] for t in rows]); return torn(grid(P, np.broadcast_to(unit(way - up_ * np.interp(rows, h, slope)[:, None])[:, None] * s, P.shape), ((), (0, n - 2))))
    def skin(c):
        u = np.arctan2(c.L[:, 1] - y, c.L[:, 0] - x) / (np.pi / 3) - .5; side = np.floor(u + 1e-4) % 6; f = np.abs(u - np.round(u)); up = c.L[:, 2] - z; row = np.floor(up / 2.25); who = chances(5, side * 3.7, row); out = f * np.maximum(r * np.interp(up, h, q), .1); c.lay(c.all, GOLD, .42)
        c.col = c.col * (np.array([.84, 1.10, .92, 1.16, .88, 1.04])[side.astype(int)] * (.93 + .14 * who))[:, None]; c.col = mix(c.col, rgb(250, 222, 132), .6 * step(.50, .74, cloud(c.P, .20, 15, 3))); c.col = mix(c.col, rgb(140, 92, 40), .72 * step(.50, .72, cloud(c.P * V(1, 1, .6), .30, 8, 3) + .10 * step(2.2, 0, up)))
        c.col = c.col * (1 + .24 * (cloud(c.P, .9, 4, 2) - .5) - .20 * np.exp(-((up / 2.25 - row) * 2.25 / .13) ** 2) * (row > 0) - .34 * np.exp(-((out - .22) / .15) ** 2) + .30 * np.exp(-(out / .13) ** 2))[:, None]; gilt_frost(c, c.L, np.clip(up / 8., 0, 1), 7, .85)          # in winter a veil, through which the gold shines: so one knows it
    def torn(sh, grow=0):
        p = sh.at[sh.tri].mean(1); sh.tri = sh.tri[~np.any([np.linalg.norm(p - V(*q[:3]), axis=1) < (q[3] + grow) * (.72 + .56 * cloud(p, .45, 5 + i, 2)) for i, q in enumerate(broken)], 0)] if broken else sh.tri; return sh
    lay = lambda k, s: [side(a, e, k, s) for a, e in zip(corners, corners[1:])]; b.add(lay(1, 1), skin)
    if broken: b.add(lay(.955, -1), lambda c: (c.lay(c.all, rgb(44, 31, 22)), blotch(c, 1.2, .7, .3), np.subtract(c.lies, 1, out=c.lies)), fine=.5)          # dark inside, and no snow in it, or the hole is a pale plate
def spire(b, at): b.round([(-.5, 1.75), (.5, 1.2), (1.3, .78), (2.3, .56), (2.55, .8), (2.95, .78), (3.2, .44), (6.6, .07), (6.6, 0)], put(at, UP), lambda c: (c.lay(c.all, GOLD * 1.02, .42), blotch(c, 1.15, .72, .3, 4)), 8, w=.05, fine=1.)
six = lambda r, at=DOME: [(at[0] + r * math.cos(a), at[1] + r * math.sin(a)) for a in np.radians(30 + 60 * np.arange(6))]
def frieze(c): mud(LIME, bare=0, gain=1.25)(c); q = np.abs((c.t / 2.2) % 1 - .5) * 2; c.lay(.8 * (np.abs(c.LN[:, 2]) < .5) * step(.1, -.1, q * 1.5 - (c.c - 23.05)), rgb(112, 70, 46)); below = (c.LN[:, 2] > .9) * (np.hypot(c.a - DOME[0], c.b - DOME[1]) < 7.3); c.lay(below, rgb(30, 23, 18)); c.lies -= below          # what one sees through a hole in the dome

def waved(b, bones, net, paint, hem=.9, way=(0, 1, 0), end=4.4):
    """Cloth that the game's bones wave, one behind the other along `way`, the last one so much before its end. Seen from below too, with a hem round it."""
    names = list(bones); rest = np.array([bones[q] for q in names], float); far = rest @ V(*way); held = b.part; b.on(names[0]); both = sheets_(net, hem); hold = lambda P: np.stack([np.interp(P @ V(*way), (far + np.r_[far[1:], far[-1] + end]) / 2, np.eye(len(names))[i]) for i in range(len(names))], -1); b.add(both, paint, fine=.9); b.cloths.append((names, rest, [(s, hold(s.at)) for s in both])); b.without += names[1:]; b.on(held)
def orange(c):
    """Sewn of four lengths, bleached where the sun lies on it, with one patch"""
    x, y = c.L[:, 0], c.L[:, 1]; c.lay(c.all, rgb(204, 122, 54), .95); c.col = c.col * (1 + .07 * np.where(np.floor((x - 14.8) / 4.4) % 2 > .5, 1, -1))[:, None]; blotch(c, 1.12, .84, .1, 5); joints(c, (4.4, x, 14.8), dark=.25, wide=.16); d = np.maximum(np.abs(x - 21 + .1 * y - 3), np.abs(y - 26.4) * 1.1) - 1.7; c.lay(.55 * step(.1, -.1, d), rgb(190, 142, 88)); c.col = c.col * (1 - .2 * np.exp(-(d / .16) ** 2))[:, None]

def target(b, at, turn, r=2.1, lean=None):
    """Rings on a board of straw, on three legs"""
    M = put(at, turned(('y', -10), ('z', turn))) if lean is None else lean
    def rings(c): q = np.hypot(c.b, c.c); front = c.LN[:, 0] > .5; c.lay(c.all, rgb(196, 160, 96), .95); c.lay(front * step(r * .93, r * .9, q), rgb(238, 226, 196)); c.lay(front * band(r * .36, r * .64, q, .06), rgb(150, 44, 34)); c.lay(front * step(r * .19, r * .15, q), rgb(120, 36, 30))
    b.round([(-.5, r * .96), (.1, r), (.1, 0)], M, rings, 16, w=.12, fine=1.5); b.rods([((M @ V(-.3, s * 1.1, 1, 1))[:3], (M @ V(-.9 * (s == 0) * 3 - .3, s * 1.9, -4.6, 1))[:3]) for s in (-1, 0, 1)], .22, TIMBER, 5)
def braced(c, colour=GREEN):
    """A crate for weapons: boards with a cross on each side"""
    c.lay(c.all, colour, .9); n = np.abs(c.LN).argmax(1); u, v = np.where(n == 0, c.b, c.a), np.where(n == 2, c.b, c.c); w = [np.where(n == i, 9, 1) for i in range(3)]; q = np.abs(u) - np.abs(v) * 1.15; c.col = c.col * (.96 + .08 * ridges(v, 1.1))[:, None]; c.lay(.55 * step(.42, .3, np.abs(q)), colour * 1.35); c.col = c.col * (1 - .3 * np.exp(-((np.abs(q) - .5) / .12) ** 2))[:, None]
def gun_case(b, M, size=(5, 3.8, 3.4), colour=GREEN): b.box((-size[0] / 2, size[0] / 2), (-size[1] / 2, size[1] / 2), (0, size[2]), lambda c: braced(c, colour), at=[M], w=.2, fine=1.1)


# ---------------------------------------------------------------- the court
FEATHERS = (((9.6, -7.8), (11.4, 1.5), (6.2, 7.6), 2.0, .55), ((8.4, 6.6), (.6, 13.6), (-12.6, 2.4), 2.15, 1.), ((9.6, 1.6), (1.6, 8.4), (-11.6, -4.4), 1.85, 1.), ((9.8, -2.6), (2.6, 2.6), (-7.6, -9.2), 1.6, 1.), ((9.4, -6.6), (4.4, -3.2), (-1.4, -12.0), 1.35, 1.))
def wing(u, v):
    """The sign on the floor of the court, made up by us: a wing, four broad feathers that sweep from one shoulder towards the gate, as if painted with a broom and tar. u to the right, v up, as one sees it from where one plays; 12 units to each side. How far each place lies within it (above 0)."""
    t = np.linspace(0, 1, 90)[:, None]; deep = np.full(len(u), -9.)
    for a, m, e, wide, thin in FEATHERS: line = V(*a) * (1 - t) ** 2 + 2 * t * (1 - t) * V(*m) + t * t * V(*e); w = wide * (1.06 - .92 * thin * t[:, 0] ** 1.8); deep = np.maximum(deep, (w[None] - np.hypot(u[:, None] - line[None, :, 0], v[:, None] - line[None, :, 1])).max(1))
    return deep
def court(b, H):
    """Flat stones, darker than the sand outside, with earth trodden over them from the door to the gate; the large dark sign on them. Round it the wall, whitewashed long ago, and the pillars of the gate."""
    def paint(c):
        c.lay(c.all, EARTH * .92, .95); blotch(c, 1.08, .9, .06, 4); lane = band(-5.5, 6.5, c.y + .6 * np.sin(c.x * .3), 3) * step(-4, 0, c.x); flags(c, 1 - .75 * lane * step(.42, .6, cloud(c.P, .09, 9, 2)), 4.7, PAVED, dark=.14); c.lay(.35 * lane, EARTH * .98)
        x, y = c.x - 16.8, c.y - 1.; on = np.nonzero(np.hypot(x, y) < 16)[0]; deep = np.full(len(x), -9.); deep[on] = wing(((y - x) * .7071)[on], ((-x - y) * .7071)[on]); deep = deep + .9 * (cloud(c.P, .55, 14, 3) - .5); sign_ = step(-.12, .12, deep); c.lay(sign_ * (.95 - .30 * step(.56, .72, cloud(c.P, .5, 17, 3))), rgb(56, 40, 31)); c.lies -= .25 + .9 * step(-1.4, -.2, deep)          # no snow on it, and less on all the court, where people walk
        if H['ash']: c.bare = np.maximum(c.bare, ashes(c, H['ash']) * .9)
        pool(c, 0, 0, 8, 17, .75); pool(c, 23.6, 30, 11, 12, .5)
        for x, y in ((-1.3, -34),): pool(c, x, y, 3, 6, .5, rgb(255, 150, 60))
        frosty(c)
    b.slab(box(-36.3, 35.9, -42.6, 43), LOW, 3, paint, fine=.9)
    y = np.linspace(-9, 10.8, 9); g = np.random.default_rng(3); b.add([grid(np.stack([np.c_[y * 0 + 35.7, y, y * 0 + LOW], np.c_[37.2 + g.uniform(-.3, .3, 9), y * 1.02, y * 0 - .5]]), np.broadcast_to(unit(V(.7, 0, 1)), (2, 9, 3)))], paint, fine=.8)          # trodden earth goes up to it in the gate
    n = len(b.pieces); worn(b, [(36.2, 11.4), (36.2, 43.5), (-36.7, 43.5), (-36.7, -43.1), (36.2, -43.1), (36.2, -9.5)], (-2.5, 6), 2.3, .5, .7, .35, False, H['wall'], paint=crowned(mud(WHITED * (1 if not b.hurt else .88 if not H['ruin'] else .74), 6, bare=0, brick=rgb(204, 182, 140), gain=1.38, flakes=.62 + .1 * b.hurt, coarse=.55, splash=2.2, amount=.2)), seed=2); leeward(b.pieces[n:])
    for (x, y), lean in zip(PILLARS, H['pillars']): b.on('body', lean=lean); ringed(b, (x, y, 0), 16, 2.25, ((.22, 1.7 + .6 * b.hurt), (.66, 1.7 + .6 * b.hurt)), mud(rgb(186, 144, 112), bare=1.3, brick=rgb(158, 106, 78), gain=1.25), clay(LIME * .98)); b.on('body')
    if H['ruin']:
        for i, (x, y) in enumerate(PILLARS): b.round([(-2, 2.4), (1.7 + .8 * i, 2.1), (1.9 + .8 * i, 1.5), (1.5 + .8 * i, 0)], put((x, y, 0), UP), lambda c: (c.lay(c.all, CLAY_), setattr(c, 'col', brickwork(c, np.arctan2(c.c, c.b) * 2.2, c.a) * 1.1)), 8, w=.15); rubble(b, (x + 1.2, y + .6 * (1 - 2 * i), .1), (3.4, 3), 1.2, 8, 30 + i, CLAY_ * .8)

def tarred(bright, burnt):
    """The roof of the house: tar, as dark as the original's. On a desert map dust lies on all that is level and would make it as brown as the yard, so little stays on it; but in patches, most along the parapet where the wind leaves it, there is some: in winter they are white. Below it the tar is darker, or the film of sand makes the whole roof brown."""
    def paint(c): packed(TAR * bright, burnt=burnt)(c); patch = step(.44, .55, cloud(c.P, .17, 27, 3) + .14 * step(3.5, .5, c.edge)); c.lies += 1.1 * patch * (1 - .7 * burnt) - .75; c.col = c.col * (1 - .38 * patch)[:, None]
    return paint
def crowned(paint, most=.6):
    """The top of a wall on which snow stays, in lengths with bare ones between them: what lies there is white in winter and a film of sand in the desert, so nowhere may it lie all along"""
    def paint_(c): paint(c); here = step(most + .03, most - .03, cloud(c.P, .16, 33, 2)); c.lies += step(.3, .6, c.N[:, 2]) * (1.7 * here - .75)
    return paint_
def leeward(pieces):
    """From what is quite level the drawing blows half of the snow away; so the top of a wall takes the light as if it sloped a little to its outer side"""
    for p in pieces:
        for sh in p.sheets: n = np.array(sh.normal, float); on = n[:, 2] > .97; out = sh.at[on] - sh.at.mean(0); n[on] = unit(unit(out * (1, 1, 0) + (1e-6, 0, 0)) * .4 + up_ * .92); sh.normal = n
def inside(c):
    """What one sees through the open door: the clay of a passage, a worn carpet on its stones, darker with each step; by night a lamp burns there."""
    deep = -2.6 - c.x; floor, back = c.LN[:, 2] > .5, c.LN[:, 0] > .5; c.lay(c.all, CLAY_ * .82, .95); blotch(c, 1.1, .86, .3, 4); c.lay(.8 * ~floor * (c.z < LOW + 3.4), rgb(112, 74, 50)); c.lay(~floor * band(LOW + 3.3, LOW + 3.8, c.z, .06), BRASS * .8); c.lay(floor, STONE * .9); joints(c, (2.2, c.y, .3), (2.2, c.x, 0), dark=.3, wide=.2)
    y = np.abs(c.y - .1); rug = floor * (y < 2.7); c.lay(rug, rgb(142, 44, 36), .95); c.lay(rug * band(1.9, 2.3, y, .06), rgb(226, 192, 130)); c.lay(rug * step(.5, .4, np.abs((deep / 2.4) % 1 - .5) + y / 2.6), rgb(222, 178, 100)); c.lay(back * step(.1, -.1, np.maximum(np.abs(c.y - .1) - 2.2, c.z - LOW - 8)), DARK * .7)
    c.col = c.col * (1.9 * np.exp(-np.maximum(deep, 0) / 6.5))[:, None]; c.bare = c.all * .8; c.lies -= 1; c.edge = c.edge * 0 + 9; c.glow = c.glow + LAMP * (.62 * np.exp(-np.maximum(deep - 1, 0) / 9) * np.clip(c.col.mean(1) * 2.2, .25, 1))[:, None]
def arch_of(wide, high, n=10, out=0.):
    """The line of a round arch, its foot at 0; out: so much wider on all sides but below"""
    q, t = wide / 2 + out, np.linspace(0, np.pi, n + 1); return np.r_[[(-q, 0), (q, 0)], np.c_[q * np.cos(t), high - wide / 2 + q * np.sin(t)]]
def leaf(wide, high):
    """One wing of the great door, carved and dark as the original's: brass along its edge and its arch, two panels with a star of brass in each, rays above them. c.a from its hinge to the middle of the door, c.c up."""
    sill = high - wide
    def paint(c):
        u, v = c.a, c.c; q = np.hypot(wide - u, np.maximum(v - sill, 0)); e = np.minimum(np.where(v > sill, wide - q, u), v); k = sill / 2; x, y = np.abs(u - wide * .54), np.abs(v % k - k / 2); panel_ = np.maximum(x / (wide * .30), y / (k * .36)); low = v < sill - .2; c.lay(c.all, rgb(108, 68, 40), .8); c.col = c.col * (.82 + .34 * cloud(np.c_[u * 3, v * .4, c.b], 1., 3, 2))[:, None]
        c.lay(low * step(1.04, .96, panel_), rgb(58, 36, 24)); c.lay(low * step(.60, .50, x / (wide * .30) + y / (k * .36)), BRASS); c.lay(band(.25, .70, e, .07), BRASS); c.lay(band(-.30, .25, v - sill, .06), BRASS); turn = np.arctan2(v - sill, wide - u) / (np.pi / 2) * 3.5; c.lay((v > sill + .3) * step(.34, .26, np.abs(turn % 1 - .5) * 1.1) * band(1., wide - 1.1, q, .08), rgb(54, 34, 24)); c.lay((v > sill + .3) * band(.7, 1.05, q, .06), BRASS)
        c.lay(step(.55, .42, np.abs(np.hypot(u - wide + .9, v - sill * .5) - .55) * 3), BRASS * 1.1); c.col = c.col * 1.25; c.bare = c.all * .6; c.lies -= .6
    return paint
def house(b, H):
    """Walls with a door that stands open, a strip of the army's colour, the parapet, the flat dark roof, and on it the drum and the dome."""
    w = lambda side, at, wide=2.5, low=7, high=11, **k: lit(side, at, wide, low, high, **k); hurt = H['house']
    holes = [w(0, 4), w(2, 5.9), w(4, 6), w(5, 1.9, 1.7, 5.8, 10.8, frame=.4), w(5, 24, 1.7, 5.8, 10.8, frame=.4), w(6, 6.4), w(8, 5.5), w(9, 6), w(11, 5), w(11, 12.8), w(11, 20.6), opening(5, 13.1, GATE[0], LOW, GATE[1], arch=GATE[0] / 2, deep=None),
             opening(7, 7.6, 3.8, LOW, 8.6, deep=1.2, frame=.6, fill=lambda c, u, v: (planks(TIMBER * .9, .95, level=False)(c), np.subtract(c.lies, 1, out=c.lies)))]
    if H['fort']: nailed(b, HOUSE, (-1.5, 17.2), holes, .5, bites=hurt, most=3)
    clay_walls(b, HOUSE, (-1.5, 17.2), 1.9, holes, hurt, lean=.5, w=.7, paint=mud(CLAY_, top=14, bare=.4, brick=SPOTS, gain=1.5, flakes=.3), trim=shining(mud(CLAY_, bare=0)), inside=mud(WALL * .7, bare=.4)); torn = [(x, y, r * 1.1, z) for x, y, r, z in hurt]
    n = len(b.pieces); worn(b, shrink(HOUSE, .5), (16.6, TOP), 1.3, .05, .45, 0, True, torn, .12, paint=crowned(mud(CLAY_ * 1.03, bare=0)), low=H['roof'], seed=5); leeward(b.pieces[n:]); worn(b, shrink(HOUSE, .1), (14.3 - .25 * b.hurt - .2 * H['ruin'], 16.4 + .3 * b.hurt), 1, .05, .25, 0, True, torn, .1, paint=colour_of(b), low=15, seed=6, sky=.6)
    top = put((0, 0, H['roof'])); field = bitten(shrink(HOUSE, 1.5), [(x, y, r * .95) for x, y, r, z in hurt if z < 15], 2); b.add([panel(top, field, H['holes'])] + [rim(top, h, 1.1, False) for h in H['holes']] + ([rim(top, field, 1.1)] if hurt else []), tarred(.62 if H['ruin'] else .84 if b.hurt else .92, .9 if H['ruin'] else .5 * b.hurt))
    for h in H['holes']: z = H['roof']; m = h.mean(0); s = np.ptp(h, axis=0) / 2; b.rods([((m[0] - s[0] * 1.15, m[1] + q * s[1], z - 1), (m[0] + s[0] * 1.15, m[1] + q * s[1] * .7, z - 1.2 - 3 * (i == 1))) for i, q in enumerate((-.5, .1, .6))], .42, TIMBER * .7, 5)
    # The door: a passage in which one sees a little, stones round its arch, its two wings open against the wall, a lamp over it, a step
    wide, tall = GATE[0], GATE[1] - LOW; M = put((-1.05, .1, LOW), np.array([(0, 0, 1.), (1, 0, 0), (0, 1, 0)])); loop = np.maximum(arch_of(wide, tall, out=.3), (-99, .36)); b.add([rim(M @ put((0, 0, -1.6)), loop, 6.2, False), panel(M @ put((0, 0, -7.8)), loop)], inside, fine=.9)
    def stones(c): q = np.where(c.b > tall - wide / 2, np.hypot(c.a, c.b - tall + wide / 2), np.abs(c.a)) - wide / 2; way = np.where(c.b > tall - wide / 2, np.arctan2(c.b - tall + wide / 2, c.a) * 2.4, c.b / 2.2); c.lay(c.all, mix(rgb(214, 190, 140), rgb(178, 132, 82), (np.floor(way) + (c.a > 0) * (c.b < tall - wide / 2)) % 2), .9); blotch(c, 1.1, .86, .3, 6); c.col = c.col * (1.25 - .45 * step(.40, .47, np.abs(way % 1 - .5)) - .25 * np.exp(-((q - .45) / .13) ** 2))[:, None]
    F = M @ put((0, 0, .55)); o, i_ = arch_of(wide, tall, out=1.25), arch_of(wide, tall, out=-.02); b.add([panel(F, o, [i_]), rim(F, o, .9), rim(F, i_, .9, False)], stones, fine=1.3)
    for s, lean in zip((1, -1), H['wings']):
        b.on('body', lean=lean); w_, t = wide / 2 - .05, np.linspace(np.pi / 2, np.pi, 6); b.hull([(0, 0), (w_, 0)] + [(w_ + w_ * math.cos(a), tall - .1 - w_ + w_ * math.sin(a)) for a in t], (-.25, .25), leaf(w_, tall - .1), w=.08, at=[put((-.3, .1 + s * 5.9, LOW + .1), turned(('z', s * 72)))], fine=1.5); b.on('body')
    b.box((-3.4, 1.9), (-5.2, 5.4), (-.5, LOW + .4), clay(STONE), w=.2)
    if not H['ruin']: lamp(b, (1.3, .1, 13.3), (-1, .1, 14.2))
    # What stands on the roof: a hatch with a ladder, jars, mats on which one sleeps
    if not b.hurt and not H['fort']: b.box((-29.6, -26), (4.6, 8.8), (ROOF - .2, ROOF + 1.1), planks(TIMBER * 1.1, 1.1), w=.15); b.box((-22.6, -18.2), (18, 22.4), (ROOF, ROOF + .2), stripes((-22.6, 18), (1, 0), .9, rgb(214, 190, 146), rgb(150, 92, 62)), w=.08); [b.round([(0, .7), (.9, 1.05), (1.7, .6), (2., .7), (2., 0)], put((x, y, ROOF), UP), clay(rgb(196, 128, 84)), 9, w=.08, fine=.8) for x, y in ((-29.8, -10.6), (-27.4, -10.9), (-29.6, -8.2))]

def dome(b, H):
    if H['ruin']:          # the drum is gone; the dome has come down on the roof and sits there crooked, a hole in its side: one golden point by which one knows the ruin
        b.on('body', lean=H['dome']); golden(b, (0, 0, 0), 8.55, H['dome_torn']); b.on('body', lean=H['dome'] @ spin((0, 0, 6), ('y', 9), ('x', -7))); spire(b, (0, 0, 6.2)); b.on('body')
        [litter(b, (x, y, H['roof'] - .5), r, n, (.8, 2.1), (LIME * .62, CLAY_ * .52, CHAR), seed=21 + n) for x, y, r, n in ((-4.5, -1, (2, 10), 14), (-14, 10.4, (8, 1.6), 9), (-15, -11.4, (9, 1.4), 8), (-28.5, 0, (2, 9), 10))]; b.rods([((x0, y0, H['roof'] + .1), (x1, y1, H['roof'] + z)) for x0, y0, x1, y1, z in ((-5, -10.5, -9.5, -4, 1.4), (-3.5, 6.5, -9, 11, .4), (-27.5, -8.5, -22, -11, .5), (-28.6, 9, -23.6, 3.4, 1.6))], .45, TIMBER * .5, 5); return
    b.on('body', lean=H['dome']); torn = H['dome_torn']; clay_walls(b, six(8.35), (12. if b.hurt else 15.8, 23.4), .9, [opening(i, 4.17, 2.1, 18.6, 21.9, arch=1.05, deep=.7, frame=.35, fill=lambda c, u, v: glass(c, u, v, 2.1, 3.3, (2, 2), True, rgb(255, 228, 128))) for i in range(6)], H['drum'], lean=.15, w=.3, paint=mud(LIME * (1.04, 1, .92), bare=.25, seed=7), inside=rgb(58, 42, 30))
    b.stack(six(8.75), [(22.9, .25), (23.15, 0), (24.1, 0), (24.35, .25)], frieze, w=.15); golden(b, (*DOME, 24), 8.55, torn)
    b.on('body', lean=(np.eye(4) if H['dome'] is None else H['dome']) @ H['spire'] if H['spire'] is not None else H['dome']); spire(b, (*DOME, 30.2)); b.on('body')

def store(b, H):
    """Long and low under tiles, with a chimney; its front is where they aim at."""
    x0, x1, y0, y1 = STORE; m = (y0 + y1) / 2; hurt = H['store']; down = H['store_sag'] or (lambda x, y: 0)
    holes = [lit(0, 6, 2.4, 6.5, 10.3), lit(0, 15, 2.4, 6.5, 10.3), lit(2, 6, 2.2, 8, 11, (2, 1)), lit(2, 13, 2.2, 8, 11, (2, 1)), lit(2, 20, 2.2, 8, 11, (2, 1)), opening(1, 3, 3.4, LOW, 8.6, deep=1, frame=.5, fill=lambda c, u, v: (planks(TIMBER, 1, level=False)(c), np.subtract(c.lies, 1, out=c.lies)))]
    if H['fort']: nailed(b, box(x0, x1, y0, y1), (-1.5, 13.8), holes, .35, bites=hurt, most=3)
    clay_walls(b, box(x0, x1, y0, y1), (-1.5, 13.8), 1.4, holes, hurt, lean=.35, w=.6, paint=mud(CLAY_ * .99, top=13, bare=.4, seed=9, brick=SPOTS, gain=1.5, flakes=.35), trim=shining(mud(CLAY_, bare=0)))
    for x, keep in ((x0 + .7, True), (x1 - .7, not H['ruin'])): keep and b.hull([(0, 13.4), (y1 - y0, 13.4), ((y1 - y0) / 2, 16)], (-.5, .5), mud(CLAY_ * .99, bare=.1, seed=9, brick=SPOTS), at=[put((x, y0, 0), LEFT)])
    gable(b, x0, x1, y0, y1, 14.3, 16.5, over=.6 - .7 * H['fort'], gone=H['store_gone'], sag=H['store_sag'], ridge=H['store_ridge'])
    if b.hurt: b.rods([((x, y, 13.4 - .9 * down(x, y)), (x, m, 15.6 - .9 * down(x, m))) for x in np.linspace(x0 + 2, x1 - 2, 9) for y in (y0 + .6, y1 - .6) if down(x, m) < 5.5], .34, TIMBER * .7, 5)
    b.on('body', lean=H['stack']); b.box((-31.6, -29.4), (36.9, 39.1), (12, 18), mud(WALL * .9, bare=.9), top=.1, w=.2); b.box((-32, -29), (36.5, 39.5), (17.6, 18.3), clay(LIME), w=.2); b.round([(0, .62), (.5, .62), (.5, 0)], put((-30.5, 38, 18.1), UP), DARK * .6, 8, w=.05, fine=.5); b.on('body')

def hut(b, H):
    """At the gate: tiles, a loft with a roof of sheet, the door to the gate, an awning to the court."""
    x0, x1, y0, y1 = HUT; z = lambda y: 11.2 + (y1 - y) * .075; hurt = H['hut']
    holes = [opening(1, 7.5, 3.8, LOW, 8.8, deep=1, frame=.55, fill=lambda c, u, v: (planks(TIMBER, 1, level=False)(c), np.subtract(c.lies, 1, out=c.lies))), lit(1, 13.6, 2.2, 5.6, 9), lit(1, 2.9, 2.2, 5.6, 9), lit(2, 4, 2.2, 4.6, 7.6), lit(2, 11.6, 2.2, 4.6, 7.6), lit(0, 7.8, 2.4, 5.6, 9), lit(3, 9, 2.4, 5.6, 9)]
    if H['fort']: nailed(b, box(x0, x1, y0, y1), (-1.5, 11), holes, .9, bites=hurt, most=3)
    clay_walls(b, box(x0, x1, y0, y1), (-1.5, 11), 1.5, holes, hurt, lean=.9, w=.6, paint=mud(CLAY_ * .98, top=10.5, bare=.4, seed=8, brick=SPOTS, gain=1.5, flakes=.35), trim=shining(mud(CLAY_, bare=0)))
    X0, X1 = x0 + .2, x1 - .2; tiled(b, [(X1, y1 + .2, z(y1)), (X0, y1 + .2, z(y1)), (X0, y0 + .2, z(y0)), (X1, y0 + .2, z(y0))], gone=H['hut_gone'], sag=H['hut_sag'], seed=11)
    clay_walls(b, box(x0 + .9, x1 - .9, y0 + .9, y1 - .9), (10, 11.3), .8, bites=hurt and [(x, y, r, 10.2) for x, y, r, _ in hurt], paint=mud(bare=0)) if not H['ruin'] else None
    if b.hurt: b.rods([((x0 + 1, y, z(y) - .5 - (H['hut_sag'](x0 + 1, y) if H['ruin'] else 0)), (x1 - 1, y, z(y) - .5 - (H['hut_sag'](x1 - 1, y) if H['ruin'] else 2 * (i % 3 == 1)))) for i, y in enumerate(np.linspace(y0 + 2, y1 - 1.5, 6))], .32, TIMBER * .7, 5)
    u0, u1, v0, v1 = 17.5, 28.4, -28.3, -21.4
    if H['ruin']: scraps(b, [(21.6, -30.5, z(-30) - H['hut_sag'](21.6, 0) + .3, 24, 7.6, 5.4), (29.5, -15.5, LOW, 60, 6.4, 4.6)], 5, (ZINC * .9, FADED * .9)); return
    clay_walls(b, box(u0, u1, v0, v1), (10.8, 14.7), .7, [lit(1, 3.4, 2.2, 12.7, 14, (2, 1), frame=.3, deep=.5), lit(2, 3, 2.2, 12.7, 14, (2, 1), frame=.3, deep=.5), lit(2, 7.8, 2.2, 12.7, 14, (2, 1), frame=.3, deep=.5)] if not b.hurt else (), H['loft'], w=.3, paint=mud(CLAY_, bare=0, seed=12))
    for x in (u0 + .2, u1 - .2): b.hull([(0, 14.5), (v1 - v0, 14.5), (v1 - v0, 14.9), (0, 15.8)], (-.25, .25), corrugated(ZINC * .9, 1.9), at=[put((x, v0, 0), LEFT)])
    tin(b, [(u1 + .5, v1 + .6, 14.9), (u0 - .5, v1 + .6, 14.9), (u0 - .5, v0 - .4, 16), (u1 + .5, v0 - .4, 16)], 5, 1, seed=7, gone=H['tin_gone'], moved=H['tin_moved'], rust=.3, colours=(ZINC, ZINC * .9, FADED, ZINC * .96))

def shed(b, H):
    """Open to the court, with boxes in it, under a leaning roof of sheet."""
    x0, x1, y0, y1 = SHED; z = lambda y: 11.9 - (y - y1) * .135
    clay_walls(b, [(x0, y1), (x0, y0), (x1, y0), (x1, y1)], (-1.5, 11.8), 1.2, bites=H['shed'], closed=False, w=.4, paint=mud(CLAY_ * .97, bare=.4, seed=10, brick=SPOTS, flakes=.4))
    tin(b, [(x1 + .5, y1 + .8, z(y1 + .8)), (x0 - .4, y1 + .8, z(y1 + .8)), (x0 - .4, y0 - .2, z(y0)), (x1 + .5, y0 - .2, z(y0))], 7, 1, seed=13, gone=H['shed_gone'], moved=H['shed_moved'], sag=H['shed_sag'], rust=.45, colours=(ZINC * .9, FADED * .88, ZINC * .82, FADED * .82, ZINC * (.9, .82, .74)))
    b.rods([((x, y1 - .2, 0), (x, y1 - .2, 11.8 if on else 5)) for x, on in zip((-30.6, -23, -15, -7.2), H['posts'])], .42, TIMBER, 6)
    if not H['ruin']: b.bar((x0 + 1, y1 - .2, 11.6), ((x1 if not b.hurt else -15) - .4, y1 - .2, 11.6), [(-.4, -.45), (.4, -.45), (.4, .45), (-.4, .45)], TIMBER * 1.1, w=.1)
    for x, y, t, size in ((-24.2, -30.6, 2, (7, 5, 4.8)), (-13.7, -30, -3, (6.2, 4.4, 6)), (-18.6, -33, 5, (4, 4, 4))) if not H['ruin'] else ((-13.2, -21.8, 48, (7, 5, 4.6)), (9.5, -24.4, 72, (6, 4.4, 5))): b.crate((x, y, LOW), size, t, CRATE * (.62 if H['ruin'] else 1), fine=.8)          # in the ruin they stand where somebody has dragged them out

def yard(b, H):
    """What is there to train with, and to live."""
    # The well, six-sided, with a beam for its bucket
    w = (8.4, -14.3); b.walls(six(4., w), (-1, 4.2), 1.3, lean=.25, w=.25, paint=mud(rgb(196, 150, 112), bare=1.2, brick=rgb(168, 108, 80))); b.add([panel(put((*w, 2.5)), six(2.9, w) - V(*w))], lambda c: (c.lay(c.all, rgb(78, 116, 130), .2), c.lay(step(.5, .8, cloud(c.P, .3, 2, 2)), rgb(150, 182, 190)), np.subtract(c.lies, 1, out=c.lies)))
    if not H['ruin']: b.rod((4, -15, 0), (4, -15, 8), .5, TIMBER, 6); b.rod((3.3, -15, 7.4), (8.6, -14.5, 7.4), .42, TIMBER * 1.15, 6); b.rod((4, -15, 5), (6, -14.8, 7.2), .28, TIMBER, 5)
    if not b.hurt: b.rod((8.2, -14.5, 7.4), (8.2, -14.5, 4.6), .14, CREAM); b.round([(0, .6), (1.4, .8), (1.4, 0)], put((8.2, -14.5, 3.4), UP), TIMBER * 1.2, 8, w=.08, fine=.7)
    # The oven, in which a fire burns
    def oven(c): mud(WALL * .95, bare=.5, seed=15)(c); mouth = (c.LN[:, 1] > .5) * step(.12, -.12, np.maximum(np.abs(c.a) - 1.2, np.maximum(np.hypot(c.a, c.c - .2) - 1.5, -c.c - 1.1))); c.lay(mouth, DARK * .6); c.glow = c.glow + rgb(255, 130, 40) * mouth[:, None]
    b.box((-3.9, 1.4), (-38.7, -33), (-.5, 5.5), oven, top=.35, w=.35, fine=1.2); b.round([(0, 1.5), (.5, 1.5), (.5, 1), (-.3, 1)], put((-1.3, -36.1, 5.3), UP), DARK * 1.2, 9, w=.1, fine=.6)
    b.crate((-1.6, -30.2, LOW), (3.4, 2.6, 2.6), 3, CRATE * 1.15); b.crate((5, -36.1, LOW), (3, 3.4, 3), 40, CRATE); b.crate((-30.3, -17.3, LOW), (3.6, 4.2, 3), 0, CRATE * 1.05)
    # Targets before sandbags, and the tyres through which one runs
    for (x, y, t), lean in zip(((-5.2, 35.6, 4), (-5.4, 39.6, -4)), H['targets']): target(b, (x, y, LOW + 4.5), t, 1.95, lean=lean)
    b.crate((1, 33.6, LOW), (4, 5.6, 3.4), -25, CRATE * 1.05)
    for i, (x, y) in enumerate((x, y) for x in (2.4, 6.9) for y in (16.9, 21.2, 25.5)): not (i in H['tyres_gone'] or H['fort'] and i % 2) and tyres(b, (x, y + .7 * (i // 3), LOW - .05), 1, 2.05, 1.2)
    # Under the orange cloth: crates of weapons
    if not b.hurt:
        for x, y, h, t, s in ((21.4, 31.6, LOW, 12, 1), (26.3, 34.2, LOW, -8, 1), (26.6, 28.6, LOW, 24, 1), (21.6, 31.5, LOW + 3.4, -20, .8)): gun_case(b, put((x, y, h), about('z', t)), (5 * s, 4 * s, 3.4 * s))
        lamp(b, (23.6, 30, 14.6), None); b.rod((23.6, 30, 15.2), (23.6, 30, 15.7), .12, IRON)
    else:
        for x, y, t, tilt in ((21.4, 31.6, 30, 0), (28, 35, -15, 20)): gun_case(b, put((x, y, LOW), turned(('x', tilt), ('z', t))), colour=GREEN * .8)
    tyres(b, (13.2, -37.6, LOW), 3, 1.7, 1.3); drums(b, [(32.3, 20, LOW), (32, 15.8, LOW)], rgb(84, 110, 108)); drums(b, [(33.1, -16, LOW)], RUSTY)

def striped(a, way): return stripes(a, way, 1.55, rgb(226, 202, 156), rgb(168, 106, 62))
def sheets_(net, drop=.9, down=None):
    """A cloth seen from above and from below, with a hem all round"""
    net = np.asarray(net, float); rim_ = np.concatenate([net[0], net[1:, -1], net[-1, -2::-1], net[-2::-1, 0]]); out = unit((rim_ - net.mean((0, 1))) * (1, 1, 0) + 1e-9); low = np.stack([rim_, rim_ + out * .1 - up_ * drop]); q = [sheet_up(net)[0], grid(low, np.stack([out, out]))]; return q + [Sheet(s.at - s.normal * .1, -s.normal, s.flat, s.tri, s.edge) for s in q]
def cloths(b, H):
    if not b.hurt:
        awning(b, (-13.7, 13.7, 16.3), (-13.7, 24.4, 16.3), (13, 0), 6, striped((-13.7, 13.7), (0, 1)), 3, .9, .5, 1.1, 14, bones={'TARP01': (-13.789, 20.537, 16.408), 'TARP02': (-7.614, 20.537, 11.586), 'TARP03': (-3.767, 20.537, 10.342)})          # by night its bones lie .55 higher, and it hangs still
        awning(b, (29.9, -20.4, 11.5), (16.5, -20.4, 11.5), (0, 7.8), 2.8, striped((29.9, -20.4), (-1, 0)), 3, .3, .5, 1.1, 18, bones={'TARP04': (23.031, -20.755, 11.53), 'TARP05': (23.031, -17.154, 9.278), 'TARP06': (23.031, -14.829, 8.513)})
        # The orange cloth: pulled up at its four poles, hanging through between them
        x, y = np.meshgrid(np.linspace(0, 1, 11), np.linspace(0, 1, 11)); pull = lambda t: .9 * 4 * t * (1 - t); X = 14.9 + 17.4 * x + pull(y) * (1 - 2 * x); Y = 21.9 + 16.5 * y + pull(x) * (1 - 2 * y); z = 16.1 - .9 * np.sin(np.pi * x) * np.sin(np.pi * y) + .25 * np.sin(x * 9 + y * 4)
        for p, q in TENT.values(): z = z + 1.5 * np.exp(-((X - p) ** 2 + (Y - q) ** 2) / 9)
        waved(b, {'FLOWTARP01': (23.644, 21.765, 17.466), 'FLOWTARP02': (23.644, 25.808, 18.567), 'FLOWTARP03': (23.644, 30.283, 18.429), 'FLOWTARP04': (23.644, 33.919, 17.384)}, np.dstack([X, Y, z]), orange)
        for part, (p, q) in TENT.items(): b.on(part); b.rod((p, q, 0), (p, q, 17.3), .48, TIMBER * .8, 6); b.on('body')
    elif not H['ruin']:
        # The large awning hangs down from the wall in rags; the orange cloth has come down over the crates and burns, one corner still held by its pole
        u, v = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 7)); way = np.array([(-13.6, 16.2), (-12.7, 13), (-11.6, 10), (-10.9, 7.8), (-10, 5.4), (-9, 3), (-7.2, .9)]); P = np.dstack([way[:, 0][:, None] + .9 * np.sin(u * 8 + v * 3) * v, 14 + 9.8 * u - 1.6 * v * u, way[:, 1][:, None] - .8 * np.sin(u * 11) * v * (1 - v) * 2 + 1.1 * (u - .5) * v * (1 - v)])
        waved(b, {'SMALLCLOTH01': (-13.628, 18.85, 16.325), 'SMALLCLOTH02': (-11.576, 18.509, 10.174), 'SMALLCLOTH03': (-10.182, 18.192, 5.814)}, P, striped((-13.7, 13.7), (0, 1)), .5, (0, 0, -1), 4.)
        b.rods([((-3, 12.9, LOW + .3), (5.5, 17, LOW + .4)), ((-8.4, 22.6, 0), (-10.6, 20.4, 9.2))], .33, TIMBER * .8, 6); drape(b, 13, [(16.6, 36.8, 11.5, 3.6), (21.4, 31.6, 3.6, 3.), (28, 35, 3.3, 2.6)], [(25, 27.4, 3.6)])
        b.rods([((16.4, 37.2, 0), (17.4, 36, 15.8)), ((30.1, 23.2, 0), (30.6, 23.5, 4.6)), ((20.5, 24.6, LOW + .4), (34.4, 27.5, 5.6)), ((11.6, 28.4, LOW + .4), (14.5, 21.4, LOW + .5))], .48, TIMBER * .6, 6)
        awning(b, (22.6, -20.4, 11.5), (16.5, -20.4, 11.5), (0, 7.8), 4.5, striped((29.9, -20.4), (-1, 0)), 2, .6, .5, 1.1, 8, posts=False); b.rods([((16.8, -12.9, 0), (16.8, -12.9, 7)), ((24, -15, LOW + .3), (30.5, -12.6, LOW + .4))], .33, TIMBER * .8, 6)
    else:
        u, v = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 5)); b.on('CLOTH03'); b.add(sheets_(np.dstack([16.5 + 9.5 * u - .8 * v, -20 + .9 * v ** .5 + .45 * np.sin(u * 9) * v, 9.6 - 7.6 * v - 1.8 * u * v]), .3), striped((29.9, -20.4), (-1, 0)), fine=.9); b.on('body')
        b.on('POLE01'); b.rod((16.609, 38.734, 0), (16.609, 38.734, 16.6), .48, TIMBER * .6, 6); b.add(sheets_(np.dstack([16.6 + 5.4 * u, 38.6 - 1.6 * u * v + .5 * np.sin(u * 6), 16 - 5.5 * u - (5.2 - 3 * u) * v]), .2), orange, fine=.9); b.on('body')
        drape(b, 13, [(21, 30.6, 3.4, 3.2), (28, 35, 2.6, 2.6)], [(27.5, 25.6, 5.4), (16, 24.5, 4.4)]); b.rods([((29.8, 23.2, 0), (29.2, 23.6, 3.4)), ((18.6, 25, LOW + .4), (33.4, 30.4, 4)), ((11, 30, LOW + .4), (15.4, 20.4, LOW + .6))], .48, TIMBER * .5, 6)
def drape(b, n, over, torn):
    """The orange cloth on the ground. over: (x, y, height, radius) what it lies on or hangs from; torn: (x, y, radius), burnt away."""
    x, y = np.meshgrid(np.linspace(13.4, 31.8, n), np.linspace(21.4, 38.6, n)); g = np.random.default_rng(3); flat = np.c_[x.ravel(), y.ravel(), x.ravel() * 0]; z = LOW + .35 + 1.5 * step(.42, .75, cloud(flat, .28, 4, 2).reshape(x.shape))
    for p, q, h, r in over: z = np.maximum(z, h * np.exp(-np.maximum(np.hypot(x - p, y - q) - r * .6, 0) ** 2 / (r * r * 1.6)) + LOW)
    sh = sheet_up(np.dstack([x + g.uniform(-.5, .5, x.shape), y + g.uniform(-.5, .5, x.shape), z]))[0]; mid = sh.at[sh.tri].mean(1); gone = [np.hypot(mid[:, 0] - p, mid[:, 1] - q) < r * (.7 + .6 * cloud(mid, .5, 9 + i, 2)) for i, (p, q, r) in enumerate(torn)]; sh.tri = sh.tri[~np.any(gone, 0)]; b.add([sh, Sheet(sh.at - sh.normal * .1, -sh.normal, sh.flat, sh.tri, sh.edge)], orange, fine=.8)
TENT = {'POLE02': (16.6, 36.8), 'POLE03': (30.1, 37), 'POLE04': (16.6, 22.9), 'POLE05': (30.1, 23.2)}


def fallen(b, H):
    """What lies where something has come down"""
    few = 3 if H['fort'] else 1
    for x, y, r, high, n in H['rubble']: rubble(b, (x, y, LOW - .1), r, high, n // few, int(abs(x * 7 + y)), CLAY_ * (.72 if H['ruin'] else .8), burnt=.7 if H['ruin'] else .42)
    for x, y, r, n, size in H['litter']: litter(b, (x, y, LOW), r, n // few, size, seed=int(abs(x * 3 + y)))
    scraps(b, H['scraps'][::few], burnt=.6 if H['ruin'] else .45); b.rods(H['beams'], .5, TIMBER * .6, 5)
def left_of(path, bites):
    """A path without what lies within these bites: where the wall is gone the wire has fallen too"""
    out = [[]]
    for a, e in zip(map(V, *np.array(path, float).T), map(V, *np.array(path[1:], float).T)):
        n = max(2, int(np.linalg.norm(e - a) / .5)); q = a + (e - a) * np.linspace(0, 1, n + 1)[:, None]; on = ~np.any([np.linalg.norm(q - x[:2], axis=1) < x[2] * 1.05 for x in bites], 0) if bites else np.ones(n + 1, bool)
        for i in range(n + 1):
            if on[i] and (i in (0, n) or not on[i - 1] or not on[i + 1]): out[-1].append(tuple(q[i]))
            elif not on[i] and out[-1]: out.append([])
    return [q for q in ([p for i, p in enumerate(q) if i == 0 or math.dist(p, q[i - 1]) > .1] for q in out) if len(q) > 1]
def snarl(wide=512, high=128, thick=.17, colour=rgb(198, 192, 178)):
    """The picture of barbed wire as it springs off its drum: one wire that winds on and on, no turn like the other, with a barb here and there."""
    y, x = np.meshgrid((np.arange(high) + .5) / high * 6, (np.arange(wide) + .5) / wide * COIL, indexing='ij'); s = np.linspace(0, 1, 600); w = 2 * np.pi * s; turn = 2 * np.pi * (6 * s + .10 * np.sin(w + 1) + .05 * np.sin(3 * w)); size = 2.35 + .32 * np.sin(w + .6) + .24 * np.sin(3 * w + 2); px = s * COIL + size * np.sin(turn) * 1.02 + .5 * np.sin(2 * w); py = 2.95 + size * np.cos(turn) + .16 * np.sin(5 * w); near = np.full(x.shape, 9.)
    for a, e in zip(np.c_[px, py], np.c_[px, py][1:]):
        for k in (-COIL, 0, COIL):
            if a[0] + k < -1 or a[0] + k > COIL + 1: continue
            i0, i1 = (int(np.clip(q / COIL * wide, 0, wide)) for q in (min(a[0], e[0]) + k - 1, max(a[0], e[0]) + k + 1)); X, Y = x[:, i0:i1] - a[0] - k, y[:, i0:i1] - a[1]; d = e - a; t = np.clip((X * d[0] + Y * d[1]) / (d @ d), 0, 1); near[:, i0:i1] = np.minimum(near[:, i0:i1], np.hypot(X - t * d[0], Y - t * d[1]))
    for i in range(8, 600, 21): near = np.minimum(near, np.hypot((x - px[i] + COIL / 2) % COIL - COIL / 2, y - py[i]) - .16)
    return np.dstack([np.broadcast_to(colour, (high, wide, 3)) * (.70 + .30 * step(.3, 4.5, y))[..., None], step(thick * 1.4, thick * .6, near)])
def wired(b, path, z, high=5.2, wide=3.2, least=9.):
    """That wire along a path, in two pictures that lean across each other. Each looks outwards and not up: so it is dark on the shaded sides of the house, and no dust or snow makes it pale. Nothing stands where the path is shorter than `least`."""
    if sum(math.dist(p, q) for p, q in zip(path, path[1:])) < least: return
    toolbox.wire = snarl; run = .13 * len(b.wires)
    for a, e in zip(map(V, *np.array(path, float).T), map(V, *np.array(path[1:], float).T)):
        d = unit(e - a); o = V(d[1], -d[0], 0); n = np.linalg.norm(e - a) / COIL; run += .37
        for s in (1, -1): A, E = ((*p, z) + o * s * wide / 2 for p in (a, e)); way = up_ * high - o * s * wide; b.wires.append((b.part, np.array([[A, E], [A + way, E + way]]), unit(o + up_ * .25), np.array([[(run + s * .21, .01), (run + s * .21 + n, .01)], [(run + s * .21, .99), (run + s * .21 + n, .99)]])))
def laid(b, *a, **k):
    """`sacks`, as the bags of this house are: old brown jute with dust in the joints, not black lines round each, which make field stones of them"""
    n = len(b.pieces); sacks(b, *a, colour=JUTE, **k)
    def dusty(paint):
        def skin(c): paint(c); l = c.col.mean(1) / JUTE.mean(); c.col = mix(c.col * ((.34 + .68 * l) / np.maximum(l, .05))[:, None], JUTE * (.34 + .68 * l)[:, None], .4)
        return skin
    for p in b.pieces[n:]: p.paint = dusty(p.paint)
def fortify(b, H):
    """Sandbags round the court, two breastworks that stand free before the gate, high walls of bags on the shed and on the store, barbed wire on the court's wall and round the main roof, beams against tanks beside the way."""
    laid(b, [(40.6, 11.7), (40.6, 46.8), (-39.8, 46.8), (-39.8, -46.2), (40.6, -46.2), (40.6, -8.1)], 5, 0, .77, thick=3.3, top=1.8, inner=False)          # low and broad against the wall: many thin courses
    [wired(b, q, 5.3) for q in left_of([(35, 12), (35, 42.3), (-35.5, 42.3), (-35.5, -41.9), (35, -41.9), (35, -11)], H['wall'] + [(36, 37, 7), (35, 42.3, 4)] * H['ruin'])]          # in the ruin no single tuft is left standing on the front corner
    for path in BREASTWORKS: laid(b, path, 5, 0, .82, thick=3.4, top=1.3, rake=.5)
    for path, z in H['parapets']: laid(b, path, 5 if z < 13 else 7, z, .83 if z < 13 else .8, thick=3.1, top=1.5)
    [wired(b, q, 18.1, 5.) for q in left_of([(-2.2, -12.2), (-2.2, 11.3), (-31.4, 11.3), (-31.4, -12.2), (-2.2, -12.2)], H['house'] + [(-15, 11.3, 9.5)] * H['ruin'])]
    sides = {}; [sides.setdefault(part, []).append((at, np.broadcast_to(no, at.shape), uv)) for part, at, no, uv in b.wires]; b.wires = [(part, *map(np.stack, zip(*q))) for part, q in sides.items()]          # one mesh for all of it: the card draws it in one go
    for i, (x, y) in enumerate(((8, -7.2), (20, 9.8), (28.5, -10.4), (29, 12.6))): hedgehog(b, (x, y, LOW), 3.3, 25 + 50 * i)
JUTE = rgb(190, 166, 122)                                                # the cloth of the sandbags
BREASTWORKS = ((43.5, -22.8), (45.4, -5.7)), ((46.3, 6.6), (43.2, 23.8))          # their outer foot


CALM = dict(ruin=False, roof=ROOF, sunk=None, ash=[], litter=[], scraps=[], wall=[], pillars=[None, None], house=[], holes=[], wings=[None, None], dome=None, dome_torn=(), drum=[], spire=None, store=[], store_gone=(), store_sag=None, store_ridge=((0, 1),), stack=None, hut=[], hut_gone=(), hut_sag=None, loft=[], tin_gone=(), tin_moved={}, shed=[], shed_gone=(), shed_moved={}, shed_sag=None, posts=[1, 1, 1, 1], targets=[None, None], tyres_gone=(), rubble=[], beams=[], parapets=[([(-31.8, -28.8), (-31.8, -38.9), (-7, -38.9)], 12.85), ([(-8, 28.8), (-8, 41.6), (-29.4, 41.6)], 14.2)])
# Hit in five places: the dome, which leans and is torn open, the corner of the wing and its roof, the loft at the gate, the long side of the store, the shed that gives way in the middle; and the cloths are down.
HURT = dict(CALM, wall=[(36.2, 32, 5.5, 2.2), (4, 43.5, 7, 2.2), (-36.7, -20, 6, 2.4), (11, -43.1, 5, 2.2)], pillars=[None, spin((34.9, -7.7, 0), ('x', 2), ('y', 12))], house=[(-13.8, 24.7, 9, 8), (-1, 12.6, 5, 13), (-32.4, -13.3, 6, 11)], holes=[ragged(-19.6, 15.6, (3.3, 4.2), 4), ragged(-5.2, 6.4, (2.6, 3.3), 7)], wings=[None, spin((-.4, -5.5, LOW), ('x', 8))],
            dome=put((0, 0, -1.2)) @ spin((*DOME, 20), ('x', -4), ('y', 6)), dome_torn=((-8, 5.6, 27, 4.2),), spire=spin((*DOME, 30), ('y', 14)), store=[(-23, 41.3, 7, 5.5)], store_gone=((-23, 38.4, 4.6), (-13, 31, 2.4)), store_sag=lambda x, y: 2.2 * step(7, 1, np.abs(x + 23)), store_ridge=((0, .22), (.62, 1)), hut=[(31, -38.1, 7, 5)], hut_gone=((21, -33.5, 3.4), (29, -36.5, 4)), loft=[(28.4, -21.4, 6.5, 11.6)], tin_gone=(1,), tin_moved={0: slid(1.4, 2.5, -2.6, ('x', 24), ('y', 16)), 2: slid(0, 0, .3, ('z', -6), ('y', 9))},
            shed=[(-6.2, -36, 6, 6)], shed_gone=(2,), shed_moved={1: slid(0, 0, -.3, ('y', 12)), 4: slid(.4, 0, .2, ('z', 7))}, shed_sag=lambda x, y: 6 * step(11, 1, np.abs(x + 16)) * (.35 + .65 * step(-38, -30, y)), posts=[1, 0, 0, 1], targets=[None, put((-3.2, 39, 2.), turned(('y', -78), ('z', 30)))], tyres_gone=(3,), rubble=[(-10.5, 27.2, (5, 2.2), 2.4, 18), (-10, 21.6, (4, 3.4), 2, 14), (3, 14.6, (3.4, 2.4), 1.3, 8), (4, 41.2, (6, 1.8), 1.2, 8), (34, 32, (1.8, 5), 1.1, 8), (-34.5, -20, (1.8, 5), 1.2, 6), (32.6, -37.5, (1.6, 4), 1.2, 7), (11, -40.6, (4, 1.8), 1, 6)], beams=[((-17, 17, 9), (-21.5, 13.6, 16.8)), ((2, 17, LOW + .5), (9.5, 21.4, LOW + .7)), ((-3, 26.6, LOW + .5), (5, 27.8, LOW + .6))],
            ash=[(-6, 20, 8, 7), (24, 30, 9, 8), (20, -15, 7, 4.5), (1, 9, 5, 6)], litter=[(-3, 21, (9, 8), 16, (.8, 2.1)), (22, 20, (11, 9), 12, (.8, 1.9)), (18, -15, (9, 4), 8, (.8, 1.9))], scraps=[(6, -25, LOW, 35, 5.4, 3.6), (-3, -22.5, LOW, -20, 4.6, 3.2)], parapets=[([(-31.8, -28.8), (-31.8, -38.9), (-13, -38.9)], 12.85), ([(-8, 28.8), (-8, 41.6), (-17, 41.6)], 14.2)])
# The house still stands with its strip of colour, its wing broken open, its roof black and sunk, and on that the dome. The store's roof is a ramp of tiles from its back wall down to the ground, the roof of the shed leans on what is left of it, the hut has knelt down before the gate; the pillars have snapped and lie free, one before the wall, one in the court. The door still stands: who is made here comes out of it.
def felled(foot, at, turn, pitch=88): return put((*foot, 1.9 + at), turned(('y', pitch), ('z', turn)))
RUIN = dict(HURT, ruin=True, roof=15.2, wall=[(36.2, 30, 6, 2.4), (8, 43.5, 7.5, 2.), (-36.7, -20, 6, 2.4), (11, -43.1, 5, 2.2), (36.2, 11.4, 4, 2.8), (36.2, -9.5, 4, 2.4)], pillars=[felled((32.2, 7.6), 1.4, 163) @ put((-34.9, -9.6, 0)), felled((38.1, -6.2), 0, -64) @ put((-34.9, 7.7, 0))], house=[(-13.8, 24.7, 9, 4.5), (-1, 12.6, 5, 10.5), (-32.4, 0, 8, 8), (-20, -14.3, 6, 10)], holes=[ragged(-19.4, 18.2, (3.4, 4.2), 7)], wings=[put((3.2, 2.4, .5)) @ spin((-.4, 5.7, LOW), ('y', 84), ('z', 14)), spin((-.4, -5.5, LOW), ('x', 13))],
            sunk=lambda x, y: 2.6 * np.exp(-np.maximum(np.hypot(x + 15.4, y - .4) - 4, 0) ** 2 / 26) + 4.4 * np.exp(-((x + 15) ** 2 + (y - 23) ** 2) / 70) + 2.6 * np.exp(-((x + 32) ** 2 + (y - 2) ** 2) / 60),
            dome=put((-15.4, .4, 13.5), turned(('x', -9), ('y', 15))), dome_torn=((2.6, 4.2, 4.5, 1.9), (3.6, 5.8, 2.6, 2.1), (3.1, 7.3, .8, 2.3)), store=[(-8.4, 35, 20, 1.2)], store_gone=((-19, 38.4, 3.), (-25.6, 31.4, 2.4), (-12.6, 32, 2.6)), store_sag=lambda x, y: np.clip(.57 * (x + 32.6), 0, 12.6), store_ridge=((0, .8),), stack=put((0, 0, -1.2)) @ spin((-30.5, 38, 12), ('x', -12)), hut=[(31, -20.2, 10, 3.4), (31, -38.1, 9, 4.6), (15.4, -37, 5, 7)], hut_gone=((25.5, -24, 3.6),), hut_sag=lambda x, y: 1.3 + 5.2 * step(15, 32, x),
            shed=[(-6.2, -38.9, 17, 3.4), (-31.9, -28.8, 6, 6.5)], shed_gone=(3,), shed_moved={5: slid(1.2, .8, .1, ('z', 11))}, shed_sag=lambda x, y: np.minimum(11.9 - (y + 28.8) * .135 - .9, 2.2 + 11 * np.clip((y + 38.9) / 10.9 * .80 + (x + 31.9) / 25.7 * .34, 0, 1)), posts=[0, 0, 0, 0], targets=[put((-2.5, 34.5, 1.9), turned(('y', -84), ('z', -40))), HURT['targets'][1]], tyres_gone=(1, 3),
            rubble=[(-10, 24.5, (7, 4.6), 3.2, 28), (-15.8, 27, (5, 2.4), 2.4, 12), (1.5, 14.4, (4.4, 3.4), 2., 15), (-4, 35, (7.5, 5.4), 2.6, 26), (8, 41, (6.4, 1.9), 1.4, 10), (34, 30, (1.8, 5), 1.2, 8), (-34.5, -20, (1.8, 5), 1.2, 6), (33, -25.5, (2.4, 5.6), 2., 14), (32.6, -37.5, (2, 4), 1.8, 8), (-10, -33, (5.4, 4.6), 1.6, 12)], beams=[((-22, 17, 6), (-16, 23, 16)), ((-17, 12.4, 14), (-9.6, 23, 6)), ((-12, 31.5, 1), (-16.5, 30, 10.5)), ((22, -30, 5), (29, -22, 8.6)), ((2, 20, LOW + .5), (10.5, 24, LOW + 1)), ((-3, 27, LOW + .5), (6, 29, LOW + .6)), ((8, 7.6, LOW + .5), (1, 12, LOW + 1.4)), ((38.6, 25.4, .5), (43.6, 40.6, .6))],
            ash=[(1, 3, 6, 9), (6, 15, 10, 8), (20, 25, 13, 9), (30, 33, 7, 10), (-8, 22, 10, 9), (3, -10, 7, 5), (-16, -22, 13, 8), (24, -15, 10, 6), (12, -26, 7, 8)], litter=[(4, 16, (12, 10), 30, (.9, 2.5)), (20, 26, (12, 11), 22, (.9, 2.3)), (6, -8, (9, 8), 14, (.8, 2)), (26, -16, (9, 5), 12, (.9, 2.2)), (-12, -22, (12, 6), 12, (.9, 2.2)), (39.4, 2, (3, 13), 8, (.8, 1.8))], scraps=[(6, -25, LOW, 35, 6, 4), (-3, -22.5, LOW, -20, 5.4, 3.6), (13, 34, LOW, 70, 6, 4), (29, 15.6, LOW, -15, 5.6, 3.8), (3, 25, LOW, 12, 5, 3.4)], parapets=[([(-31.8, -32), (-31.8, -38.9), (-21.6, -38.9)], 12.3), ([(-25.4, 41.3), (-33.7, 41.3), (-33.7, 29.2)], 13.9)])
BURNS = {'whole': [], 'damaged': [(-6.5, 6.5, 25, 6.5), (-4, 7, 15.5, 8), (-16, 21, 15, 12), (-12, 26, 2, 8), (25.5, -24.5, 13, 9.5), (23, -14, 2, 8), (24.5, 28, 2, 11), (-23, 39, 13, 11), (-15, -31, 9, 10), (-32, -13, 14, 8), (36, 32, 4, 7), (36, -8, 8, 9.5), (35, 9.6, 7, 9.5), (2, 42, 4, 8), (-1, -3, 11, 6)],
         'ruin': [(-17, 20, 14, 13), (-2.5, 12, 8, 8), (-30, 4, 13, 10), (-20, -14, 13, 8), (-1, -3, 10, 6), (27, -24, 7, 12), (24, 29, 2, 14), (-12, 36, 5, 11), (-24, 34, 12, 8), (-15, -32, 6, 13), (36, 31, 3, 8), (6, 43, 3, 10), (35, -20, 4, 9), (-36, 20, 4, 10), (-36, -20, 4, 9)]}
def make(state='whole'):
    fort, state = state.startswith('fort'), (state.replace('fort', '').strip('_') or 'whole'); b = Building(mud(CLAY_), state, hidden=HIDDEN[state] + HIDDEN['fort'] * fort, pages=2); whole, ruin = state == 'whole', state == 'ruin'
    H = dict({'whole': CALM, 'damaged': HURT, 'ruin': RUIN}[state], fort=fort); H |= dict(pillars=[H['pillars'][0], felled((38.1, -6.2), .2, -64, 73) @ put((-34.9, 7.7, 0))]) if fort and ruin else {}; b.soot = BURNS[state]; b.look |= dict(side=.97, deep=.42, dusty=.22) | {'whole': dict(bright=.845), 'damaged': dict(bright=.765, dusty=.28), 'ruin': dict(bright=.74 if fort else .705, dusty=.36)}[state]
    for part in (court, house, dome, store, hut, shed, yard, cloths, fallen) + (fortify,) * fort:
        n, w = len(b.pieces), len(b.wires); part(b, H)
        if H['sunk'] and part is house: sunk(b, H['sunk'], 3, 15, b.pieces[n:])
    if fort: lighter_pictures(77 if b.hurt else 84)
    shadows(b, H); return b
def shadows(b, H):
    """What throws the shadow: each a little inside what one sees, and as broken as it is. Nobody sees it."""
    whole, ruin = not b.hurt, H['ruin']; r = lambda x0, x1, y0, y1, z0, z1: b.casts(box(x0, x1, y0, y1), (z0, z1)); add = lambda rings: b.cast.append(solid(rings, 0)); across = lambda profile, *ys: add([[(x, y, z) for x, z in profile] for y in ys]); M = np.eye(4) if H['dome'] is None else H['dome']
    for q in left_of([(35.1, 12), (35.1, 42.4), (-35.6, 42.4), (-35.6, -42), (35.1, -42), (35.1, -10)], H['wall']): torn_cast(b, [[(*u, -1), (*v, -1), (*v, 5.5), (*u, 5.5)] for u, v in zip(q, q[1:])], thick=1)
    r(-32, -1.5, -12.6, 12.2 if whole else 8.5, -1, 18.2 if whole else 16.4 if not ruin else 14.6); r(-24.2, -14.3 if whole else -19, 8, 24.2 if whole else 20, -1, 18.2 if whole else 14 if not ruin else 10)
    if ruin: add([np.c_[np.array(six(q, (0, 0))), np.full(6, z), np.ones(6)] @ M.T[:, :3] for q, z in ((7.4, -1), (7.3, 1.8), (2.6, 5), (.5, 7), (.1, 10))])
    else: [add([np.c_[np.array(six(q)), np.full(6, z), np.ones(6)] @ M.T[:, :3] for q, z in rings]) for rings in (((7.6, 17.5), (7.6, 24.5)), ((7.6, 24.5), (7.2, 26.3), (4.4, 28.2), (1.2, 30.2), (.1, 34)))]
    if ruin: across([(-33.3, -1), (-12, -1), (-12, 1.8), (-33.3, 13.4)], 29.4, 40.8); across([(16, -1), (30, -1), (30, 3.8), (16, 8)], -37.4, -21); torn_cast(b, [[(-31.4, -38.3, -1), (-20, -38.3, -1), (-20, -38.3, 10.6), (-31.4, -38.3, 10.6)], [(-31.2, -38, -1), (-31.2, -30.5, -1), (-31.2, -30.5, 8), (-31.2, -38, 10.6)], [(-31, -37.6, 11), (-8, -37.6, 7), (-8, -29, .6), (-31, -29, 3)]]); return tumbled(b, H)
    r(-33.3, -8.9, 29.3, 40.8 if whole else 36, -1, 13.6); r(16, 30.4 if whole else 27, -37.5, -20.8, -1, 11 if whole else 9); r(-31.4, -6.8 if whole else -11, -38.5, -37.6, -1, 11.4); r(-31.5, -30.8, -38, -29, -1, 11)
    add([[(x, 29.2, 13.3), (x, 41 if whole else 37, 13.3), (x, 35.1, 15.9)] for x in (-33.9, -8.3)]); add([[(x, -28.4, 11.4), (x, -38.6, 12.7), (x, -38.6, 13), (x, -28.4, 11.7)] for x in ((-31.6, -6.5) if whole else (-31.6, -25))])
    if whole:
        add([[(-13.5, y, 15.6), (-7.5, y, 11.8), (-1, y, 9.9), (-1, y, 9.7), (-7.5, y, 11.6), (-13.5, y, 15.4)] for y in (14.2, 23.9)]); r(15.6, 31.6, 22.8, 37.6, 15.8, 16); add([[(x, -20.6, 11), (x, -13, 8.5), (x, -13, 8.3), (x, -20.6, 10.8)] for x in (17, 29.4)]); [r(x - .4, x + .4, y - .4, y + .4, 0, 15.9) for x, y in TENT.values()]; r(18, 27.9, -27.9, -21.8, 10.5, 14.7)
    tumbled(b, H)
def tumbled(b, H):
    """The shadows of the pillars, as they stand or lie, of beams on the ground, and of walls of sandbags"""
    for (x, y), M in zip(PILLARS, H['pillars']): M = np.eye(4) if M is None else M; b.cast.append(solid([np.array([(x + 1.5 * math.cos(a), y + 1.5 * math.sin(a), z, 1) for a in np.arange(6) * np.pi / 3]) @ M.T[:, :3] for z in (.6 if H['ruin'] else -1, 15.5)], 0))
    torn_cast(b, H['beams'], thick=.5)
    if H['fort']: torn_cast(b, [[(*(V(*q) - (1.7, 0)), h) for q, h in ((V(*a), -.5), (V(*e), -.5), (V(*e) + (V(*a) - V(*e)) * .2, 3.8), (V(*a) + (V(*e) - V(*a)) * .2, 3.8))] for a, e in BREASTWORKS] + [[(*u, z - 1), (*v, z - 1), (*v, z + (3.9 if z < 13 else 5.3)), (*u, z + (3.9 if z < 13 else 5.3))] for path, z in H['parapets'] for q in [np.array(path, float)] for m in [V(-20, -33) if z < 13 else V(-20, 35)] for u, v in zip(q + np.sign(m - q) * 1.2, (q + np.sign(m - q) * 1.2)[1:])], thick=1.2)
