# The castle of two German maps (cmcastle): a mighty round keep with a wide tiled hood and a ledge of stone half-way up, slender towers round it, two long wings, a yard with a low house, and a wall that swings down to its gate.
from houses.german_parts import *

STONE, CAP, SLIT = rgb(161, 151, 135), rgb(172, 161, 142), rgb(38, 35, 34)
KEEP, WEST, SMALL = (-17, -57, 37.6), (-71.3, -25.4, 17.6), (21.6, -18.9, 13.4)           # the round ones: middle and radius. Their plan is a hexagon with its corners well rounded, as the original's look
TALL, CORNER = (21, 51, -72, -41), (54, 88, -88, -54)                     # square ones beside the keep
NORTH = [(-87, -56, 73.5, 98.5), (49.5, 80.5, 73.5, 98.5)]                # the two towers at the far corners of the yard
WINGS = [((54, 84, -52, -21.5), 46., 71.4), ((58, 79.5, -21.5, 38), 40.5, 64.)]
LOW = (-74, -36, 18, 60)
# burnt: as in the other houses; keep, west ..: holes in the hoods as (degrees round it, how far up, 0 to 1, half as wide in degrees, half as high); walls: where they are broken down
WOUNDS = {
    'whole': {}, 'damaged': dict(keep=[(120, .30, 15, .12), (285, .24, 17, .13), (20, .55, 16, .10)], west=[(60, .35, 24, .14)], wing=[dict(R=[(4, 58, 7, 5)]), dict(L=[(-6, 54, 8, 5)])], north=[(38, 13, 14)], east=[(18, 9, 20)], burnt=[(-34, -32, 138, 14), (2, -92, 136, 15), (10, -46, 146, 12), (-62, -12, 126, 10), (21, -78, 100, 13), (-16, 91, 30, 13), (72, 8, 54, 12), (66, -36, 60, 11), (67, 56, 30, 10), (-17, -98, 40, 12), (71, -88, 60, 12), (-70, 99, 60, 10)]),
    'ruin': dict(wing=[dict(R=[(4, 58, 8, 6)], L=[(-6, 56, 7, 5)], bites=[(-10, 0, 71, 9)]), dict(R=[(-14, 52, 9, 6)], L=[(12, 50, 9, 6)], bites=[(4, 0, 64, 10)])], north=[(37, 15, 7), (88, 9, 17)], east=[(18, 12, 9)], yard=[(36, 15, 13)], burnt=[(-17, -57, 104, 40), (-54, -36, 96, 18), (20, -78, 84, 16), (-90, -24, 90, 18), (71, -71, 62, 22), (69, 6, 54, 20), (69, -36, 60, 16), (-16, 91, 16, 18), (66, 56, 24, 14), (-78, 30, 24, 15), (-17, -100, 40, 18), (21, -19, 62, 14), (-71, 86, 58, 15), (65, 86, 56, 15), (-55, 39, 26, 18), (36, -56, 104, 18), (14, -14, 20, 18)])}

def stones(c, u, v, base=STONE):
    """Rough blocks in courses, each of another length, here and there one as high as two courses; weathered: ochre where moss and damp sit, dark where the rain runs down"""
    h = 1.85; j = np.floor(v / h); two = (dice(np.floor(j / 2), np.floor(u / 9 + .5 * dice(np.floor(j / 2), 0 * j, 3)), 21) > .66); j = np.where(two, 2 * np.floor(j / 2), j); tall = np.where(two, 2 * h, h); wide = 2.6 + 2.8 * dice(j, 0 * j, 5) + 1.2 * two; q = u / wide + dice(j, 0 * j, 8); i = np.floor(q); cut = .30 * (dice(i, j, 11) - .5); i = np.where(q - i < cut, i - 1, i); lo, hi = i + np.maximum(.30 * (dice(i, j, 11) - .5), 0), i + 1 + np.maximum(.30 * (dice(i + 1, j, 11) - .5), 0)
    gap = np.minimum(np.minimum(q - lo, hi - q) * wide, np.minimum(v - j * h, j * h + tall - v)); tone, hue = dice(i, j, 13), dice(i, j, 17); c.lay(c.all, base, .95); c.col = c.col * (.80 + .36 * tone)[:, None] * (1 + V(.06, .0, -.10) * (2 * hue - 1)[:, None]); c.lay(.55 * (hue > .86), rgb(150, 120, 82)); c.lay(.5 * (tone > .9), CAP)
    c.col = c.col * (1 - .46 * np.exp(-(np.maximum(gap, 0) / .30) ** 2))[:, None]; c.col = c.col * (.92 + .16 * cloud(c.P, .45, 9, 1))[:, None]; damp = cloud(c.P * V(1, 1, .6), .055, 6, 3); c.lay(.5 * step(.50, .66, damp), rgb(142, 108, 62)); c.lay(.34 * step(.50, .36, damp), rgb(104, 98, 92)); c.lay(.35 * step(.56, .7, cloud(c.P, .12, 26, 3)), rgb(112, 106, 58))
def masonry(bands=(), crest=None):
    """bands: heights of a dark joint with a pale course over it; crest: the height below which pale battlements stand out of the wall, as on all walls of the original"""
    def paint(c):
        if c.__dict__.get('round_'): u = np.arctan2(c.b, c.a) * c.round_
        else: u = np.where(np.abs(c.LN[:, 0]) > .8, c.b, c.a * .9 + c.b * .2) if not reveal(c) else c.a
        stones(c, u, c.c); up = np.abs(c.N[:, 2]) < .6
        for z in bands: c.lay(.55 * up * band(z - .55, z + .05, c.c, .15), rgb(74, 66, 58)); c.lay(.30 * up * band(z + .05, z + 1.5, c.c, .15), CAP); streaks(c, z - .4, .32, rgb(92, 78, 60), 13, int(z) % 7)
        if crest: on = band(.22, .74, (u / 5.6) % 1, .03); c.lay(.5 * up * band(crest - 3.9, crest - .6, c.c, .12) * on, CAP); c.col = c.col * (1 - .42 * up * np.maximum(band(crest - 5.0, crest - 3.9, c.c, .15) * on, band(crest - 2.6, crest - .6, c.c, .15) * (1 - on)))[:, None]
        if reveal(c): c.lay(c.all, STONE * .6)
    return paint
def doorway(c, u, v): c.lay(c.all, rgb(82, 54, 38)); c.col = c.col * (.84 + .26 * ridges(u, 1.5))[:, None]; c.lay(band(3, 3.6, v, .1) * .7, IRON * .5); c.lay(band(7.6, 8.2, v, .1) * .7, IRON * .5)
def dark_pane(c, u, v): c.lay(c.all, SLIT)
def lit_pane(c, u, v): c.lay(c.all, rgb(58, 62, 60)); c.lay(step(.24, .12, np.abs((u / 1.7 + .5) % 1 - .5) * 1.7), SLIT); c.glow = c.glow + V(1., .84, .30) * .8
KINDS_ = {'window': (4.2, 5., 0, .9, lit_pane), 'small': (1.7, 2.4, 0, .55, dark_pane), 'arched': (4., 8., 2., .9, lit_pane), 'door': (5.4, 11., 2.7, 1.1, doorway)}
def casing(b, kind, places, shut=False):
    """A window or a door in its frame of pale stone: a slab on the wall, its opening painted with the shade that lies in it. places: matrices, X along the wall, Y up, Z outwards, 0 the middle of its lower edge. shut: dark by night"""
    wide, high, arch, frame, fill = KINDS_[kind]; x = wide / 2 + frame; y = high + frame; big = [(-x, -frame * (kind != 'door')), (x, -frame * (kind != 'door'))] + ([(x * math.cos(t), y - arch - frame + (arch + frame) * math.sin(t)) for t in np.linspace(0, np.pi, 5)] if arch else [(x, y), (-x, y)]); loop = o_loop(Opening(0, 0, wide, 0, high, arch, 1, 0, None), 1.); far = ways([loop]); F = put((0, 0, .55))
    if b.state == 'ruin': b.mouths += [(*(b.lean @ M @ V(0, high, 0, 1))[:3], wide * 1.1) for M in places]
    def inside(c): u = np.abs(c.a) / (wide / 2); top = high - arch + arch * np.sqrt(np.clip(1 - u * u, 0, 1)); return (u < 1) & (c.b < top) & (c.b > 0)
    def paint(c):
        d = far(np.c_[c.a, c.b]); within = inside(c); d = np.where(within, d, -d); k = step(-.06, .10, d); keep = (c.lay(c.all, CAP * 1.04, .9), c.col * (.84 + .28 * cloud(c.P, .8, 5, 2) - .2 * step(.0, .5, c.a * .5 - c.b * .5 - wide))[:, None])[1]; glow = c.glow; (dark_pane if shut else fill)(c, c.a + wide / 2, c.b); c.col = mix(keep, c.col * (1 - .55 * step(1.1, .1, np.minimum(d, 9)) * (c.b > high * .4))[:, None], k); c.glow = glow * 0 + c.glow * k[:, None]
    b.share([panel(F, big), rim(F, big, .7)], paint, places, fine=1.1)
def block(b, q, z, paint, fine=.62, edge=.35):
    """Four walls over a rectangle, those that face away from each other with one picture"""
    x0, x1, y0, y1 = q; mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    for long, deep, a in ((x1 - x0, y1 - y0, 0), (y1 - y0, x1 - x0, 90)): F = np.array([(1, 0, 0), (0, 0, -1), (0, 1, 0)], float); b.share([panel(put((0, -deep / 2, 0), F), [(-long / 2 + edge, z[0]), (long / 2 - edge, z[0]), (long / 2 - edge, z[1]), (-long / 2 + edge, z[1])])], paint, [put((mx, my, 0), turned(('z', a + k))) for k in (0, 180)], fine=fine)
    for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)): n = (V(sx, 0, 0), V(0, sy, 0)); p, o = (mx + sx * (x1 - x0) / 2, my + sy * (y1 - y0) / 2), edge; b.add([grid(np.array([[(p[0], p[1] - sy * o, h), (p[0] - sx * o, p[1], h)] for h in z]), np.array([n, n]))], lambda c: (c.lay(c.all, STONE * 1.06), np.multiply(c.col, (.8 + .36 * dice(np.floor(c.c / 2.05), 0 * c.c, 4))[:, None], out=c.col)), fine=.5)
def sill(b, places): b.share(solid([[(x, y, z) for x, y in ((-4.2, -.6), (4.2, -.6), (4.2, .6), (-4.2, .6))] for z in (-.3, 2.3)], 0), CAP * .92, places, fine=.7)          # a slab that stands out below a window

# ---------------------------------------------------------------- what is round
NEAR = lambda a: 1.035 + .038 * np.cos(6 * a - np.pi)                     # of a radius at the angle a: a hexagon with its corners at 30 degrees and every 60 more, rounded
def turned_net(rows, r, a, slip=(0, 0)):
    """Points and normals of a round thing. rows: (how far out of the radius r, as its part, and by how much; height); a: angles; slip: how far its top has gone aside"""
    top, low = max(q[2] for q in rows), min(q[2] for q in rows); P = np.array([[((k * r * NEAR(t) + o) * math.cos(t) + slip[0] * (z - low) / max(top - low, 1e-6), (k * r * NEAR(t) + o) * math.sin(t) + slip[1] * (z - low) / max(top - low, 1e-6), z) for t in a] for k, o, z in rows]); flat = np.array([[(k * NEAR(t) * r + o, z) for t in a] for k, o, z in rows]); d = np.gradient(flat, axis=0) if len(rows) > 2 else np.broadcast_to(flat[1:] - flat[:1], flat.shape); R, t = a * 0, np.array(a); slope = -.038 * 6 * np.sin(6 * t - np.pi) / NEAR(t); side = np.arctan(slope) * .55
    n = np.stack([d[..., 1] * np.cos(t - side), d[..., 1] * np.sin(t - side), -d[..., 0]], -1); return P, unit(n + 1e-9)
SECTOR = np.radians(np.linspace(-30, 30, 6)) + np.pi / 3                   # from corner to corner of the plan
def ring(b, at, r, rows, paint, whole=True, slip=(0, 0), **k):
    """Something round that runs about the axis at `at`: one sixth with one picture, or (whole=False) each for itself"""
    def skin(c): c.round_ = r; paint(c)
    places = [put((*at, 0), turned(('z', i * 60))) for i in range(6)]
    if whole and slip == (0, 0): b.share([grid(*turned_net(rows, r, SECTOR), ((), ()))], skin, places, **k)
    else:
        for i in range(6): b.add([grid(*turned_net(rows, r, SECTOR + i * np.pi / 3, slip))], skin, put((*at, 0)), **k)
def drum(b, q, z, paint, bites=(), inside=True, fine=.62):
    """A round wall from z[0] to z[1]. bites: (degrees, half as wide in degrees, down to what height) where it is broken, then one sees how thick it is and into it"""
    x, y, r = q
    if not bites: ring(b, (x, y), r, [(1, 0, z[0]), (1, 0, z[1])], paint, fine=fine); return
    a = np.radians(np.arange(0, 361, 7.5)); g = np.random.default_rng(int(r)); top = np.full(len(a), float(z[1]))
    for w, half, low in bites: d = np.abs((np.degrees(a) - w + 180) % 360 - 180) / half; top = np.minimum(top, low + (z[1] - low) * step(.35, 1, d) + (d < 1) * g.uniform(-.13, .13, len(a)) * (z[1] - low))
    top[-1] = top[0]; P, N = turned_net([(1, 0, z[0]), (1, 0, z[1])], r, a); P[1, :, 2] = top; inner = P * (.90, .90, 1); inner[1, :, 2] = top; lip = np.stack([P[1], inner[1]]); mid = put((x, y, 0))
    def torn(c):
        c.round_ = r; paint(c); edge = np.interp(np.arctan2(c.b, c.a) % (2 * np.pi), a, top); c.lay(.8 * step(9, 0, edge - c.c + 9 * (cloud(c.P * V(1, 1, .2), .3, 8, 3) - .5)) * (edge < z[1] - 1), SOOT * 1.2)
    for s in range(0, 48, 12): b.add([grid(P[:, s:s + 13], N[:, s:s + 13])], torn, mid, fine=fine)
    b.add([grid(lip, np.broadcast_to(V(0, 0, 1.), lip.shape))], lambda c: c.lay(c.all, BROKEN * (.55 + .8 * cloud(c.P, .8, 6, 2))[:, None]), mid, fine=.5); inside and b.add([grid(inner, -N)], gloom, mid, fine=.25)
def ledge(b, q, z, out, high, **k):
    """The collar of stone, which leans outwards, with small arches below it"""
    def skin(c): u = np.arctan2(c.b, c.a) * q[2]; c.lay(c.all, CAP * .92, .95); blotch(c, 1.05, .78, .09, 7, .9); low = step(z + high * .62, z + high * .5, c.c) * (np.abs(c.N[:, 2]) < .8); c.lay(low * step(.30, .22, np.abs((u / 4.2) % 1 - .5)), STONE * .36); c.col = c.col * (1 - .24 * low)[:, None] * (.86 + .24 * dice(np.floor(u / 5.1), 0 * u, 4))[:, None]; streaks(c, z + high, .3, rgb(120, 92, 56), 6, 3)
    ring(b, q[:2], q[2], [(1, -.1, z), (1, out * .55, z + high * .5), (1, out, z + high * .62), (1, out, z + high), (1, -.3, z + high + .1)], skin, fine=.8, **k)
def hood(b, q, z, tile, lip=1., gone=(), slip=(0, 0), fine=1.):
    """A round roof from its eave z[0] to its tip z[1]: it swells out a little above the eave, which hangs over the wall. gone: holes, as WOUNDS has them; slip: how far its tip has gone aside"""
    x, y, r = q; z0, z1 = z; r = r + lip; long = math.hypot(r, z1 - z0); n = max(5, round(long / tile.row / 2)) if gone else 6; t = np.linspace(0, 1, n + 1); rows = [(1, .35, z0 - 1.3)] + [(max(1 - k ** 1.16, .004), 0, z0 + (z1 - z0) * k) for k in t]
    def skin(c):
        a, up = np.arctan2(c.b - slip[1] * np.clip((c.c - z0) / (z1 - z0), 0, 1), c.a - slip[0] * np.clip((c.c - z0) / (z1 - z0), 0, 1)), np.clip((c.c - z0) / (z1 - z0), 0, 1); v = up * long; row = np.clip((np.floor(v / tile.row) + .5) * tile.row / long, 0, 1); many = 2 ** np.floor(np.log2(np.maximum(1.5 * (1 - row ** 1.16), .02))); many = np.minimum(many, 1); around = max(6, round(np.pi / 3 * r / tile.pitch)) * 6 * tile.pitch / (2 * np.pi); tile(c, (a + np.pi / 6) * around * many, v); c.lay(step(z0 - .5, z0 - .9, c.c) * .6, BURNT)
    if not gone: ring(b, (x, y), r, rows, skin, slip=slip, fine=fine)
    else:
        a = np.radians(np.arange(0, 361, 12.)); P, N = turned_net(rows, r, a, slip); g = np.random.default_rng(5); mid = put((x, y, 0)); hole = np.zeros((len(rows) - 1, len(a) - 1), bool); up = np.r_[0, (t[1:] + t[:-1]) / 2]
        for w, k, half, high in gone: d = np.abs((np.degrees(a[:-1]) + 6 - w + 180) % 360 - 180) / half; hole |= (d[None] ** 2 + ((up[:, None] - k) / high) ** 2) < g.uniform(.6, 1.25, hole.shape)
        for s in range(0, 30, 10):
            sh = grid(P[:, s:s + 11], N[:, s:s + 11]); m = ~hole[:, s:s + 10].ravel(); i = np.arange(len(rows) * 11).reshape(-1, 11); f, g_, h, k = i[:-1, :-1].ravel()[m], i[:-1, 1:].ravel()[m], i[1:, :-1].ravel()[m], i[1:, 1:].ravel()[m]; b.add([Sheet(sh.at, sh.normal, sh.flat, np.concatenate([np.c_[f, g_, k], np.c_[f, k, h]]))], skin, mid, fine=fine)
        below, no = turned_net([(.95 * k, 0, z_ - 1.6) for k, _, z_ in rows[1::max(1, n // 4)]] + [(.004, 0, z1 - 3)], r, a[::3], slip); b.add([grid(below, no)], charred, mid, fine=.35)

# ---------------------------------------------------------------- walls of the yard
def swoop(b, a, e, line, thick, paint, bites=()):
    """A wall in one piece from a to e, its top in a long swing. line: (way along it, height); bites: (way along it, half as wide, down to what height)"""
    a, e = V(*a), V(*e); long = np.linalg.norm(e - a); M = along((*a, 0), (*e, 0)) @ np.array([(1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1.)]); S, Z = np.array(line, float).T; s = np.unique(np.r_[S, np.linspace(0, long, int(long / (2.2 if bites else 9)) + 1)]); z = np.interp(s, S, Z); g = np.random.default_rng(int(long)); whole = z.copy(); h = thick / 2
    for at, half, low in bites: d = np.abs(s - at) / half; z = np.minimum(z, low + (z - low) * step(.3, 1, d) + (d < 1) * g.uniform(-.14, .14, len(s)) * (z - low))
    def skin(c): paint(c); c.col = c.col * .92; edge, was = np.interp(c.a, s, z), np.interp(c.a, s, whole); torn = was - edge > 1.; c.lay(step(1.1, .8, edge - c.b) * ~torn, CAP * .74 * (.80 + .4 * cloud(c.P, .5, 3, 2))[:, None]); c.lay(torn * step(8, 0, edge - c.b + 8 * (cloud(c.P * V(1, 1, .2), .3, 8, 3) - .5)) * .8, SOOT * 1.3); c.lay(torn * (c.N[:, 2] > .5) * .9, BROKEN * (.5 + .8 * cloud(c.P, .8, 6, 2))[:, None])
    upright = lambda c: (c.__setattr__('c', c.b), skin(c)); [b.add([panel(put((0, 0, k * h)), [(0, -4), (long, -4), *zip(s[::-1], z[::-1] - .7)], back=k < 0)], upright, M, fine=.7) for k in (1, -1)]
    top = np.array([[(x, y - d, w) for x, y in zip(s, z)] for w, d in ((h, .7), (h - .7, 0), (-h + .7, 0), (-h, .7))]); up = unit(np.array([[(0, n, w) for _ in s] for w, n in ((1, .5), (.25, 1), (-.25, 1), (-1, .5))], float)); b.add([grid(top, up)], skin, M, fine=.7)
    for x, s_ in ((0, -1), (long, 1)): b.add([panel(put((x, 0, 0), turned(('y', 90 * s_))), [(-h, -4), (h, -4), (h, z[0 if s_ < 0 else -1] - .7), (-h, z[0 if s_ < 0 else -1] - .7)])], lambda c: stones(c, c.c, c.b), M, fine=.6)
    return M, h
def square(q): return box(*q)
def leaning(x, y, z, *turns): return put((x, y, z), turned(*turns)) @ put((-x, -y, -z))

def round_tower(b, q, top, tip, tile, ledges, windows, paint, bites=(), gone=(), slip=(0, 0), lip=1., roof=True):
    """windows: (kind, degrees of the middle of its side, height, how far beside the middle)"""
    drum(b, q, (-4, top), paint, bites); [ledge(b, q, z, out, high) for z, out, high in ledges]; x, y, r = q; rows = {}
    for kind, a, z, u in windows:
        t = math.radians(a) + u / r; k = math.degrees(t); hit = any(abs((k - w + 180) % 360 - 180) < half * .95 and z + 9 > low for w, half, low in bites)
        if not hit: rows.setdefault((kind, dice(z, a * .1, 3) > .6), []).append(put((x + (r * NEAR(t) - .1) * math.cos(t), y + (r * NEAR(t) - .1) * math.sin(t), z), turned(('x', 90), ('z', k + 90))))
    [casing(b, kind, places, shut) for (kind, shut), places in rows.items()]
    if roof: hood(b, q, (top - .4, tip), tile, lip, gone, slip)
def faces(b, q, rows):
    """Windows and doors on a square tower. rows: (kind, side, height, how far along it from its middle)"""
    P, all_ = flatly(square(q)), {}
    for kind, s, z, u in rows: all_.setdefault((kind, dice(z, s, u) > .6), []).append(b.on_wall(P, s, np.linalg.norm(P[(s + 1) % 4] - P[s]) / 2 + u, z))
    [casing(b, kind, places, shut) for (kind, shut), places in all_.items()]
def crown(b, plan, z, out=3.6, high=7.):
    def skin(c): c.lay(c.all, CAP * .92, .95); blotch(c, 1.05, .78, .09, 7, .9); u = np.where(np.abs(c.N[:, 0]) > .7, c.b, c.a); low = step(z + high * .62, z + high * .5, c.c) * (np.abs(c.N[:, 2]) < .8); c.lay(low * step(.30, .22, np.abs((u / 4.2) % 1 - .5)), STONE * .36); c.col = c.col * (1 - .24 * low)[:, None] * (.86 + .24 * dice(np.floor(u / 5.1), 0 * u, 4))[:, None]; streaks(c, z + high, .3, rgb(120, 92, 56), 6, 3)
    b.stack(plan, [(z, .2), (z + high * .55, -out * .6), (z + high * .62, -out), (z + high, -out)], skin, w=.25, fine=.8)

def make(house, state):
    if state == 'rubble': return fallen()
    w = WOUNDS[state]; hurt, ruin = state != 'whole', state == 'ruin'; tile = tiles_(rgb(104, 66, 49), 2.6, 3.6, seed=23, spread=.26, gaps={'damaged': .3, 'ruin': .5}.get(state, 0.), relief=1.7); tile.cap = tile.base * 1.05; b = House('cmcastle', state, masonry(), '', ','.join(['SNDBG1', 'SNDBG2', *(f'SNDBG{i:02}' for i in range(3, 18))]), weather=('',), points=768 if ruin else 1024, soot=w.get('burnt', ()), dusthigh=9.); b.gap, b.lift, b.blots = 6.5, 0, .8; b.char = {'whole': 0, 'damaged': .35, 'ruin': 1.05}[state]; b.upright = 1.3 if ruin else .5; tiles = tiles_(tile.base * .8, 2.6, 3.6, 7, gaps=.5); rock = lambda c: stones(c, c.a + c.b, c.c + .3 * c.b)
    # The keep and the two round towers beside it. In the ruin the keep has lost its upper floor, its hood has come down on what is left and is torn open; the western one leans outwards, the small one is broken off
    sides = range(0, 360, 60); wide = [(k, a, z, u) for a in sides for k, z, u in (('window', 84, 0), ('small', 85.5, -8.5), ('small', 85.5, 8.5), ('window', 30, -4), ('small', 46, 9), ('small', 33, 12))] + [('door', a, 0, -11) for a in (0, 60, 120, 300)]
    if not ruin: round_tower(b, KEEP, 113.8, 168.4, tile, [(53.5, 4.6, 7.)], wide, masonry((24, 74, 100), 112), gone=w.get('keep', ()))
    else:
        round_tower(b, KEEP, 97, 0, tile, [(53.5, 4.6, 7.)], wide, masonry((24, 74)), [(100, 42, 66), (262, 30, 74), (330, 24, 84)], roof=False); hood(b, (KEEP[0], KEEP[1], KEEP[2] - 1.5), (88, 127), tile, 0., [(95, .2, 34, .26), (265, .25, 26, .2), (180, .62, 40, .16), (325, .5, 24, .16)], (11, -3)); b.slab_of_roof((-24, -19, 74), (26, 20), tiles, ('x', -48), ('z', 190), seed=4); b.rooms(SIX(*KEEP), 62)
    if not ruin: round_tower(b, WEST, 111.8, 149.2, tile, [(53.5, 3.2, 7.)], [(k, a, z, 0) for a in sides for k, z in (('window', 92), ('arched', 66), ('small', 40))] + [(k, a, z, u) for a in sides for k, z, u in (('small', 100, -5.5), ('small', 82, 5.))] + [('door', a, 0, 0) for a in (0, 60)], masonry((26, 82), 110.5), gone=w.get('west', ()))
    else: b.on('body', lean=leaning(-71, -25, 6, ('y', -12), ('x', 5))); round_tower(b, WEST, 86, 113, tile, [(46., 3.2, 7.)], [(k, a, z, 0) for a in sides for k, z in (('window', 68), ('small', 34))] + [('door', a, 0, 0) for a in (0, 60)], masonry((26, 62)), [(20, 52, 68)], roof=False); b.on('body', lean=leaning(-71, -25, 6, ('y', -12), ('x', 5)) @ leaning(-71, -25, 80, ('y', -9), ('x', -8)) @ put((-4, 2, 0))); hood(b, WEST, (80, 110), tile, .5, [(30, .2, 50, .25), (200, .5, 30, .16)], (-4, 3)); b.on('body')
    small = [(k, a, z, 0) for a in sides for k, z in (('window', 72), ('arched', 50) if a % 120 else ('small', 54), ('small', 24))] + [('door', a, 0, 0) for a in (60, 120)]
    if not ruin: round_tower(b, SMALL, 88.2, 116.8, tile, [(41, 3., 6.)], small, masonry((20, 64), 87))
    else: round_tower(b, SMALL, 74, 0, tile, [(41, 3., 6.)], small, masonry((20, 64)), [(60, 70, 52), (230, 50, 60)], roof=False); b.attic(SIX(*SMALL[:2], 12), 47, 5)
    # The square towers
    lean = lambda *q: b.on('body', lean=leaning(*q) if ruin else None); rows = lambda s_, *q: [(k, s, z, u) for s in s_ for k, z, u in q]; up = 78 if ruin else 90.5; lean(36, -56, 0, ('y', 3), ('x', 2.5)); block(b, TALL, (-4, up), masonry((28, 74), up - .6)); crown(b, square(TALL), 62, 3.2, 6.5); faces(b, TALL, rows((0, 1, 2, 3), ('arched', 74.5 if not ruin else 64, 0), ('small', 50, -7), ('small', 52, 7), ('window', 30, 0)) + [('door', 1, 0, 6)]); ruin and lean(36, -56, 0, ('y', 9), ('x', 6)); since = b.now(); b.roofing((20.5, 52.5), (-72.6, -40.4), (up - .5, up + 43.5), tile, (12, 12), None, dict(R=[(38, up + 15, 7, 6)], L=[(34, up + 18, 6, 5)], B=[(-54, up + 14, 5, 5)]) if ruin else dict(L=[(30, up + 16, 5, 5)]) if hurt else {}, r=.9); ruin and b.sag(since, [(20, 2), (34, 6), (53, 3)], up - .5, up + 43.5); b.on('body')
    high = 73 if not ruin else 58; cut = [(88, -54, 22, 36), (54, -88, 12, 48)] if ruin else ()
    lean(71, -71, 0, ('y', 4), ('x', 4)); b.walls(square(CORNER), (-4, high), 1.6, (), cut, paint=masonry((27,), high - .6), inside=gloom, fine=.62) if ruin else block(b, CORNER, (-4, high), masonry((27,), high - .6)); faces(b, CORNER, [q for q in rows((0, 1, 3, 2), ('window', 52, 0), ('small', 53.5, -8), ('small', 53.5, 8), ('small', 33, -9), ('arched', 12, 4)) if not ruin or q[1] in (0, 3) and q[2] < 45]); sill(b, [b.on_wall(square(CORNER), s, 17, 48.4) for s in (0, 1, 3) if not ruin])
    if ruin: b.rooms(square(CORNER), 30); b.on('body', lean=put((-3, -4, -17)) @ leaning(71, -71, 72, ('y', -14), ('x', 17)))
    b.collar(71, -71, 4, (18.9, 0), (72.4, 116.4), tile, hips=.9, thick=1.1, wounds=([(76, -86, 86, 6, 5), (88, -74, 90, 7, 6), (56, -66, 94, 5, 4)], []) if ruin else ([(88, -68, 88, 5, 4)], []) if hurt else ()); b.on('body')
    for i, q in enumerate(NORTH):
        mx, my = (q[0] + q[1]) / 2, (q[2] + q[3]) / 2; lean(mx, my, 0, ('y', -4 if i == 0 else 3), ('x', -5)); low = 50.5 if not ruin else 42; up = (q[0] + 2, q[1] - 2, q[2] + 1.5, q[3] - 1.5); top = (80.6 if not ruin else (64, 60)[i]); block(b, q, (-4, low), masonry((24,))); crown(b, square(q), low - 2, 2.2, 5.5); cut = [(up[1], up[2], 15, low + 5)] if ruin and i else ()
        b.walls(square(up), (low + 1.5, top), 1.6, (), cut, paint=masonry((), top - .6), inside=gloom, fine=.62) if cut else block(b, up, (low + 1.5, top), masonry((), top - .6)); faces(b, q, rows((0, 1, 2, 3), ('small', 34, -6), ('small', 30, 7), ('window', 14, 2)) + [('door', 2, 0, -8)]); faces(b, up, [f for f in rows((0, 1, 2, 3), ('arched', low + 12, 0)) if not ruin or i == 0]); sill(b, [b.on_wall(square(up), s, 11.5, low + 8) for s in (1, 2, 3)] if not ruin else [])
        if not (ruin and i): since = b.now(); ruin and b.on('body', lean=put((-3, 1, 0)) @ leaning(mx, my, top, ('y', -13), ('x', -9))); b.roofing((q[0] - .6, q[1] + .6), (q[2] - .6, q[3] + .6), (top - .6, top + 26.4 - 8 * ruin), tile, (16.1, 16.1), None, {'L': [(mx + 4, top + 7, 5, 4)], 'R': [(mx - 5, top + 9, 5, 4)]} if ruin else {}, r=.8)
        else: b.rooms(square(up), low + 2); b.slab_of_roof((mx - 7, my + 9, top - 6), (18, 13), tiles, ('x', -40), ('z', 30), seed=6)
        b.on('body')
    # Two wings with steep roofs and a gable each
    for i, ((x0, x1, y0, y1), eave, top) in enumerate(WINGS):
        q = (x0, x1, y0, y1); block(b, q, (-4, eave + .4), masonry((23,), eave)); long = y1 - y0; faces(b, q, [('door', 3, 0, 0)] * i + [(k, 1, z, long * u) for u in ((-.25, .25) if i == 0 else (-.35, 0, .35)) for k, z in (('window', 30), ('small', 14))] + [(k, 3, z, long * u) for u in (-.3, .3) for k, z in (('arched', 26), ('small', 12))]); mx, my = (x0 + x1) / 2, (y0 + y1) / 2; b.on('body', lean=put((mx, my, 0), turned(('z', 90)))); L, H_ = long / 2, (x1 - x0) / 2 + 1.6; since = b.now(); at = b.roofing((-L - .4, L + .4), (-H_, H_), (eave, top), tile, (0, 0), None, (w['wing'][i] if 'wing' in w else {}), r=.8)
        b.add([face(np.array([(L - .1, -H_ + 1, eave), (L - .1, H_ - 1, eave), (L - .1, 0, top - 1.4)]), V(1., 0, 0))], masonry(), fine=.6); wide = 19 if i == 0 else 16; u = 2. if i == 0 else 12.7
        b.dormer([at(u, eave + 2.5, 'R')], wide, eave + 2.4, eave + 2.9, top - 4.5, 0, at.slant, tile, lambda c: (stones(c, c.b, c.c), c.lay(step(1.5, 1.2, np.abs(c.b)) * band(eave + 7, eave + 12, c.c, .2), SLIT)), None, over=.8, out=.9); ruin and b.sag(since, [(-L - .5, 3), (-L * .2, 9), (L * .4, 11), (L + .5, 4)], eave, top); b.on('body')
    # The yard: its wall, which swings down beside the gate, the gate, the low house
    north = masonry((20,), None); line = [(0, 41.5), (58, 41), (66, 39.4), (73, 35.6), (80, 32.4), (88, 31.2), (96, 33), (105, 38)]; M, h = swoop(b, (-56, 91), (49, 91), line, 5, north, w.get('north', ())); stands = lambda u, z: all(abs(u - at) > half or z + 5 < low for at, half, low in w.get('north', ()))
    far = lambda u, z, s: M @ put((u, z, 0), np.diag([s, 1., s])) @ put((0, 0, h)); rows = {'window': ((22, 20), (82, 19)), 'small': ((12, 30), (34, 12), (70, 27), (93, 12), (34, 31))}
    for kind, spots in rows.items(): casing(b, kind, [far(u, z, s) for u, z in spots for s in (1, -1) if stands(u, z)], True)
    swoop(b, (-78, 74), (-78, -8), [(0, 41), (30, 39), (52, 38), (82, 40)], 5, masonry((20,)), w.get('yard', ())); swoop(b, (67, 37), (67, 74), [(0, 39), (16, 36.5), (37, 40)], 9, masonry((20,)), w.get('east', ()))
    gate = box(-14.5, 14.5, 84, 101); b.walls(gate, (-4, 25), 1.6, [Hole(s, 14.5, 12, 0, 18, 6., 1.4, 1.2, doorway if s == 0 else lambda c, u, v: (c.lay(c.all, SLIT), c.lay(.7 * step(.26, .14, np.abs((u / 2.2) % 1 - .5)), rgb(104, 96, 84)), c.lay(.7 * step(.2, .12, np.abs((v / 2.6) % 1 - .5)), rgb(104, 96, 84)))) for s in (0, 2)], [(-14.5, 101, 9, 13)] if ruin else (), paint=masonry((), 24), trim=CAP, low=99, fine=.7); casing(b, 'small', [b.on_wall(gate, 2, u, z) for u in (3.6, 25.4) for z in (8,)], True); ruin or [b.box((-15, 15), y, (24, 25.6), CAP * .9, w=.2, fine=.5) for y in ((83.5, 90), (92, 101.5))]
    block(b, LOW, (-3, 20.5), masonry((), 19.6)); faces(b, LOW, [('window', 0, 8, -9), ('window', 0, 8, 9), ('small', 0, 9, 0), ('door', 1, 0, 0), ('window', 1, 8, -12), ('window', 1, 8, 12), ('window', 2, 8, 0)]); since = b.now(); b.roofing((-75.6, -34.4), (16.4, 61.6), (20, 37), tile, (20.6, 20.6), None, {'L': [(-58, 27, 7, 5)], 'R': [(-50, 28, 7, 5)] * ruin, 'A': [(36, 27, 6, 5)] * ruin} if hurt else {}, r=.8); ruin and b.sag(since, [(-76, 0), (-58, 9), (-48, 10), (-34, 2)], 20, 37)
    if hurt:
        b.litter((-17, 97, 0), (12, 7), 8, rock, None, 3.5, (2., 4.4), 2, beams=0); b.litter((24, -82, 0), (9, 8), 8, rock, tiles, 4, (2., 4.6), 5, beams=2, slabs=1)
        if ruin:
            for i, (at, r_, n, h) in enumerate((((-44, -14, 0), (13, 9), 9, 7), ((-90, -6, 0), (10, 10), 8, 6), ((86, -86, 0), (10, 9), 8, 6), ((-19, 84, 0), (15, 6), 8, 5), ((30, 95, 0), (11, 6), 6, 3), ((66, 56, 0), (8, 11), 6, 7), ((-84, 36, 0), (7, 11), 6, 4), ((18, 0, 0), (12, 9), 9, 6), ((-4, -24, 52), (12, 8), 7, 4))): b.litter(at, r_, n // 2, rock, tiles, h, (2.8, 6.2), 10 + i, beams=2 if i in (0, 7) else 0, slabs=2 if i in (0, 2, 7) else 0)
    shade(b, state); return b

SIX = lambda x, y, r: [(x + r * 1.1 * math.cos(a), y + r * 1.1 * math.sin(a)) for a in np.radians(np.arange(6) * 60 - 30)]
def shade(b, state):
    """The simple bodies that throw the shadow"""
    ruin = state == 'ruin'; eight = lambda x, y, r, z: [(x + r * math.cos(a), y + r * math.sin(a), z) for a in np.radians(np.arange(12) * 30)]; wall = lambda plan, h: b.casts([tuple(V(*flatly(plan).mean(0)) + (V(*p) - flatly(plan).mean(0)) * .97) for p in plan], (-1, h))
    for (x, y, r), h, tip, (dx, dy) in ((KEEP, 113, 167, (0, 0)) if not ruin else (KEEP, 88, 125, (10, -3)), (WEST, 111, 148, (0, 0)) if not ruin else (WEST, 78, 108, (-22, 4)), (SMALL, 88, 116, (0, 0)) if not ruin else (SMALL, 54, 56, (0, 0))): s = dx * .6 if r < 20 else 0; b.casts_body([eight(x, y, r, -1), [(u + s, v, z) for u, v, z in eight(x, y, r, h)]]); b.casts_body([[(u + s, v, z) for u, v, z in eight(x, y, r, h)], [(u + dx, v + dy, z) for u, v, z in eight(x, y, .3, tip)]])
    for q, h in ((TALL, 90 if not ruin else 77), (CORNER, 72 if not ruin else 48), *((q, 79 if not ruin else (62, 50)[i]) for i, q in enumerate(NORTH)), *((q, z) for q, z, _ in WINGS), (LOW, 20)): wall(square(q), h)
    wall(box(-14.5, 14.5, 84, 101), 24)
    for x0, x1, y0, y1, z0, z1, a, e in ((21, 52, -72, -41, 90, 133, 8, .1), (53, 89, -89, -53, 72, 115, .1, .1), *((q[0], q[1], q[2], q[3], 80, 106, .1, .1) for q in NORTH)) if not ruin else ((23, 54, -73, -42, 77, 114, 8, .1), (56, 84, -86, -56, 52, 88, .1, .1), (-89, -58, 74, 98, 63, 80, .1, .1)): mx, my = (x0 + x1) / 2, (y0 + y1) / 2; b.casts_body([[(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], [(mx - a / 2, my - e, z1), (mx + a / 2, my - e, z1), (mx + a / 2, my + e, z1), (mx - a / 2, my + e, z1)]])
    for (x0, x1, y0, y1), z0, z1 in WINGS: b.casts_body([[(x0, y, z0), (x1, y, z0), ((x0 + x1) / 2, y, z1 - 1 - 8 * ruin)] for y in (y0, y1)])
    for q, h in ((-55, -14, 89, 93), 39), ((14, 48, 89, 93), 31), ((-80, -76, -6, 72), 37), ((63, 71, 38, 72), 36): b.casts(box(*q), (-1, h if not ruin else 12))

def fallen():
    """Stumps of walls and towers round the yard, those that were round still round, the keep a hill of stone with pieces of its hood on it"""
    tile = tiles_(rgb(92, 60, 46), 2.6, 3.6, seed=23, spread=.26, gaps=.5, relief=1.7); paint = masonry((24,)); b = House('cmcastle', 'rubble', paint, weather=('',), points=768, dusthigh=9., soot=[(-30, -50, 34, 24), (4, -72, 34, 22), (-71, -20, 34, 18), (70, -66, 36, 20), (69, 0, 16, 18), (-20, 91, 12, 16), (65, 84, 24, 15), (-71, 84, 30, 15), (-54, 40, 10, 18), (36, -56, 36, 18), (21, -19, 30, 12), (-17, -98, 30, 16)]); b.lift, b.blots, b.char, b.upright = 0, .8, 1.25, .95; rock = lambda c: stones(c, c.a + c.b, c.c + .3 * c.b); rock_ = lambda c: (rock(c), c.lay(.45 * c.all, rgb(92, 78, 64)))
    drum(b, KEEP, (-4, 56), paint, [(150, 50, 16), (30, 44, 26), (262, 40, 20), (330, 26, 38)]); b.on('body', lean=leaning(-71, -25, 0, ('y', -9))); drum(b, WEST, (-4, 46), paint, [(40, 70, 12), (230, 50, 24)]); b.on('body'); drum(b, SMALL, (-4, 44), paint, [(90, 90, 10), (250, 50, 24)])
    for plan, top, bites in ((square(TALL), 50, [(51, -41, 26, 10), (21, -72, 14, 26)]), (square(CORNER), 46, [(88, -88, 26, 8), (54, -54, 18, 12)]), (square(NORTH[0]), 40, [(-87, 98.5, 22, 6), (-56, 73.5, 12, 18)]), (square(NORTH[1]), 28, [(49.5, 73.5, 20, 8)]), (square(WINGS[0][0]), 22, [(84, -36, 14, 4)]), (square(WINGS[1][0]), 20, [(79.5, 20, 16, 3), (58, -6, 16, 4), (70, 38, 12, 5)]), (box(-54, -14, 88.5, 93.5), 20, [(-34, 91, 15, 3)]), (box(14, 48, 88.5, 93.5), 17, [(34, 91, 12, 4)]), (box(-80.5, -75.5, -6, 72), 22, [(-78, 20, 18, 3), (-78, 56, 12, 7)]), (box(62.5, 71.5, 38, 72), 18, [(67, 56, 12, 4)]), (box(-14.5, 14.5, 84, 101), 18, [(14.5, 84, 14, 7), (-14.5, 101, 12, 9)]), (square(LOW), 13, [(-36, 60, 20, 2), (-60, 18, 14, 3)])): b.walls(plan, (-4, top), 2.2, (), bites, paint=paint, inside=gloom, fine=.62)
    for q in (TALL, CORNER, *NORTH, WINGS[0][0], WINGS[1][0], LOW): b.rooms(square(q), 1.)
    for i, (at, r, n, h, s) in enumerate((((-17, -57, 0), (36, 36), 15, 26, 5), ((-71, -24, 0), (16, 16), 8, 14, 2), ((36, -56, 0), (15, 15), 8, 14, 2), ((71, -71, 0), (17, 17), 9, 15, 3), ((69, -36, 0), (15, 15), 7, 10, 2), ((69, 8, 0), (11, 30), 9, 9, 3), ((-71, 86, 0), (15, 12), 7, 11, 2), ((65, 86, 0), (15, 12), 7, 10, 2), ((-55, 39, 0), (19, 21), 9, 7, 3), ((-34, 92, 0), (16, 8), 7, 4, 0), ((34, 92, 0), (14, 8), 6, 4, 0), ((-79, 24, 0), (8, 19), 8, 4, 0), ((68, 55, 0), (9, 14), 6, 4, 0), ((-58, -52, 0), (14, 12), 8, 8, 2), ((20, -30, 0), (13, 11), 7, 6, 1))): b.litter(at, r, n * 2 // 3, rock_, tile, h, (3., 6.8), 10 + i, beams=3 if s > 2 else 0, slabs=s)
    hood(b, (-14, -56, 27), (24, 52), tile, 0., [(150, .3, 40, .3), (300, .2, 30, .25), (30, .6, 50, .2)], (9, 6)); b.on('body', lean=leaning(71, -71, 12, ('y', 16), ('x', -12))); b.collar(71, -71, 4, (15, 0), (13, 44), tile, hips=.9, thick=1.1, wounds=([(84, -66, 24, 6, 5), (66, -84, 26, 6, 5)], [])); b.on('body', lean=leaning(-71, 86, 12, ('y', -18), ('x', 10))); b.collar(-71, 86, 4, (12, 0), (12, 34), tile, hips=.8, thick=1.); b.on('body')
    for at, size, seed, *t in (((68, 12, 10), (16, 28), 8, ('x', 5), ('y', -18), ('z', 4)), ((-54, 42, 8.5), (28, 20), 9, ('x', -10), ('y', 8), ('z', 16)), ((36, -58, 15), (22, 18), 5, ('x', 14), ('y', -12), ('z', 40))): b.slab_of_roof(at, size, tile, *t, seed=seed)
    for plan, h in ((SIX(*KEEP), 22), (SIX(*WEST), 16), (square(CORNER), 14), (square(TALL), 16), (square(NORTH[0]), 12), (square(NORTH[1]), 12), (box(58, 80, -50, 38), 7)): c_ = flatly(plan).mean(0); b.casts([tuple(c_ + (V(*p) - c_) * .93) for p in plan], (-1, h))
    return b
