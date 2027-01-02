# What the GLA's palace has beside gla_parts.py and command_gla_parts.py, and what others of their proud houses could use. Each takes the building `b` first.
#
#   pointed arches   an opening with arch=-4 is pointed above, its point 4 units over where it begins to bend: doors, windows, arcades (deep=None)
#   melon            a dome or any round vault of swelling ribs, as `shell`, which can be broken open
#   beaten           paint of a dome of smooth beaten gold: large uneven clouds from burnt brown to bright, one side lighter, black above its ring; `gilded` is the same with ribs
#   needle           what stands on the top of a dome: a small bright foot and a long thorn, nearly black; `spire`, with a golden ball
#   lay_snow         says how much snow (or sand) lies at each point, in place of the toolbox's rule
#   old_awning       an awning whose cloth is threadbare: `threadbare` is its paint
#   boards           one or two boards over those windows that one names, and none over the others
#   wire_on, tangle  barbed wire on a wall: small thin dark rings with gaps, all of a wall in one mesh; its picture
#   snapped          beams that have broken, with splinters at the end
#   sooty            soot and grime over all that is built: ragged, drawn upwards, the wall between it dirty too
#   surround         the raised frame round a great door, with a band of tiles
#   tilework, mosaic a band of glazed tiles, for frames and the rim of a pool; one of small stones, for floors
#   inlaid           a flat roof with a border and a field laid in it
#   cap              the tiles on top of the walls round a roof
#   heavy_gun        a machine gun on three legs behind sandbags
#   sacks            high walls of many small flat sandbags with a straight top, as a fortified house has them on its roofs; cheaper than `bags`
#   crossed          split, bleached beams across each other, against tanks; `split_beam` is one of them
#   rag, dome_shard  what is left of a cloth, a piece of a broken dome
#   lining, cage, flaps  a dome that has burst: its dark inside with the fire below, its ribs, sheets that stand out at the edge of the hole
#   polished         what shines gets a material of its own, on which snow lies and no sand
#   draped, pot      a carpet over the edge of a roof, a water jar
#   basin            a pool of water between low walls, dark at one side, at the other one sees its tiles
#   grille, hooded   a window that a lamp lights or none; the wall round windows that have no frame, a little light above them and dirt below
from buildings.command_gla_parts import *

GOLD, TEAL, GLAZE, WATER, COPE = rgb(226, 152, 40), rgb(18, 56, 60), rgb(58, 128, 126), rgb(38, 108, 156), rgb(132, 82, 46)
shrink = lambda plan, t: inset(np.c_[flatly(plan), flatly(plan)[:, :1] * 0], up_, t, False)[:, :2]
BLEACHED = rgb(240, 230, 206)
spin = lambda at, *turns: put(at, turned(*turns)) @ put(-V(*at))         # turned about a place
lying = lambda turn, tilt: turned(('y', tilt), ('z', turn))              # what stood now leans by tilt, towards turn


# ---------------------------------------------------------------- openings with a point
round_loop = toolbox.o_loop
def o_loop(o, slope):
    """As of the toolbox, and pointed above where `arch` is below 0. Arabs build so: two arcs, each with its middle on the other side"""
    if o.arch >= 0: return round_loop(o, slope)
    a, h, r = o.wide / 2, o.high - o.low, -o.arch; R = (a * a + r * r) / (2 * a); t = np.linspace(0, math.asin(min(r / R, 1)) if R > r else np.pi / 2, 4 if o.wide < 3 else 6); arc = np.c_[a - R + R * np.cos(t), h - r + R * np.sin(t)]; arc[-1] = 0, h
    return np.r_[[(-a, 0), (a, 0)], arc, (arc * (-1, 1))[-2::-1]] * (1, slope)
toolbox.o_loop = o_loop
@toolbox.functools.cache
def laths(wide, high, lit):
    """What closes a `grille`: one and the same for all windows that are alike, so that they share their picture"""
    fill = lattice(0, 0, wide, 0, high).fill; return fill if lit else lambda c, u, v: (fill(c, u, v), np.multiply(c.glow, 0, out=c.glow))
def grille(side, at, wide, low, high, point=1.5, lit=True, **k):
    """A window with crossed laths, pointed above; lit: a lamp burns behind it by night"""
    return lattice(side, at, wide, low, high, -point, **k)._replace(fill=laths(wide, round(high - low, 3), lit))
def hooded(coat, plan, openings, much=.26, sunk=lambda x, y: 0.):
    """Paint of a wall round its windows: a little light on the plaster above each, as on a worn hood, and below it the dirt that the rain has washed down. In place of raised frames: those catch the sun all round, and from where one plays one sees such outlines before the windows, as if drawn with a pen. plan, openings: as of the walls; sunk: as of `frieze`"""
    P = flatly(plan); d = unit(np.roll(P, -1, 0) - P)
    def paint(c):
        coat(c)
        for q in openings:
            if q.wide > 12: continue
            t = d[q.side]; n, p = V(t[1], -t[0]), P[q.side] + t * q.at; u, out = (c.x - p[0]) * t[0] + (c.y - p[1]) * t[1], (c.x - p[0]) * n[0] + (c.y - p[1]) * n[1]; on = (c.N[:, :2] @ n > .7) & (np.abs(out) < 2.4) & (np.abs(u) < q.wide / 2 + 3)
            if not on.any(): continue
            r = max(-q.arch, .3); h = c.z + sunk(c.x, c.y); e = np.hypot(u / (q.wide / 2 + .55), np.maximum(h - q.high + r, 0) / (r + .6)); c.col = c.col * (1 + on * (much * step(1.12, .92, e) * step(-.2, .5, h - q.high + r) - .16 * step(.62, .2, np.abs(u) / q.wide) * np.exp(-np.maximum(q.low - h, 0) / 1.3) * (h < q.low + .2)))[:, None]
    return paint
def dark(side, at, wide, low, high, point=0., light=.5, colour=LIGHT_, **k):
    """A doorway or a slit that stands open: dark by day, with the light of a lamp deep in it by night"""
    def fill(c, u, v): c.lay(c.all, DARK * .6); c.glow = c.glow + colour * (light * (.55 + .45 * np.exp(-(v / (high - low)) ** 2)))[:, None]; c.lies -= 1
    return opening(side, at, wide, low, high, arch=-point, fill=fill, **{'deep': .5, 'frame': .5, **k})


# ---------------------------------------------------------------- tiles
def tilework(c, mask, u, v, wide, tone=(TEAL, GLAZE), gone=.25, seed=5):
    """Glazed tiles in a band: u along it, v across from 0 to wide. Dark at both sides, in each tile a pale square that stands on its point; here and there the glaze has come off."""
    e = np.minimum(v, wide - v); n = max(1, round(wide / 2.4)); s = (wide - .8) / n; f = np.maximum(np.abs((u / s) % 1 - .5) + np.abs(((v - .4) / s) % 1 - .5), 0) * 2; who = chances(seed, np.floor(u / s), np.floor((v - .4) / s)); off = step(.64 - .2 * gone, .67 - .2 * gone, cloud(c.P, .33, seed, 3))
    col = mix(tone[0] * (.88 + .3 * who)[:, None], tone[1] * (.86 + .28 * who)[:, None], step(.80, .66, f) * step(.15, .3, f) * step(.35, .5, e)); col = mix(col, rgb(214, 190, 140), .8 * step(.34, .2, e)); m = np.asarray(mask) * (1 - .8 * off); c.lay(m, col); c.rough = c.rough - .3 * m
def mosaic(c, mask, u, v, wide, seed=5, tones=(rgb(172, 208, 190), rgb(98, 154, 144), rgb(30, 56, 60)), line=rgb(206, 186, 142), worn_=.12):
    """A floor of small stones, pale and dark ones by turns, in a band: u along it, v across from 0 to wide. In each square a pale one that stands on its point between dark ones; a dark line and one of cream at both sides. Paler and richer than `tilework`, which is for what is glazed."""
    e = np.minimum(v, wide - v); n = max(2, round((wide - .9) / .95)); s = (wide - .9) / n; i, j = np.floor(u / s), np.floor((v - .45) / s); a, b_ = np.abs((u / s) % 1 - .5) * 2, np.abs(((v - .45) / s) % 1 - .5) * 2; who = chances(seed, i, j); far = a + b_; even = (i + j) % 2 < .5
    col = np.where((far < np.where(even, .92, .62))[:, None], mix(tones[0], tones[1], .75 * who), np.where((np.maximum(a, b_) > .84)[:, None], tones[2], np.where(even[:, None], tones[2] * 1.5, tones[1]))) * (.88 + .24 * who)[:, None]
    col = mix(col, tones[2], step(.50, .42, e)); col = mix(col, line, step(.24, .14, e)); off = step(.66 - .3 * worn_, .70 - .3 * worn_, cloud(c.P, .3, seed, 3)); m = np.asarray(mask) * (1 - .6 * off); c.lay(m, col, .7); c.bare = np.maximum(c.bare, .7 * np.asarray(mask))
def lay_snow(c, want):
    """How much snow, or sand on a desert map, comes to lie at each point, 0 to 1, in place of what the toolbox's rule gives on all that looks up"""
    c.lies = want - .8 * step(.55, .92, c.N[:, 2])
def gilt_frost(c, P, h, seed=3, much=1.):
    """Snow on a dome of gold, as on the game's: a white veil that is thickest at the crown, frays into grains further down and lets the gold shine through all over. No closed cap with a hard rim, which makes a beach ball of it. P: the place in its own space, h: how high on the dome, 0 to 1"""
    n = .42 * cloud(P, .15, seed + 15, 3) + .36 * cloud(P, .5, seed + 17, 3) + .22 * cloud(P, 1.5, seed + 19, 2); lay_snow(c, np.clip(much * (.33 + .26 * step(.15, .9, h)) + 1.9 * (n - .5), 0, .85) * step(.02, .18, h))
def inlaid(plan, field=TARRED, middle=None, seed=5, gone=.35):
    """A flat roof over the rectangle `plan`: dark, with a border of brick red and cream, and a field in the middle, of the colour `middle`. Feet and rain have taken a part of it. Snow and sand lie along its walls and in thin streaks, and leave the field dark: it is what sets the roofs off from the desert."""
    (x0, y0), (x1, y1) = np.min(plan, 0), np.max(plan, 0); cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    def paint(c):
        packed(field, seed)(c); ex, ey = hx - np.abs(c.L[:, 0] - cx), hy - np.abs(c.L[:, 1] - cy); e = np.minimum(ex, ey); u = np.where(ex < ey, c.L[:, 1] - cy, c.L[:, 0] - cx); left = step(.62 - .2 * gone, .56 - .2 * gone, cloud(c.P, .16, seed + 3, 3)); s = 1.9
        if middle is not None: c.lay(.85 * step(4.5, 4.7, e), middle); c.lay(.7 * band(4.3, 4.75, e, .08), field * .6)
        m = band(1.9, 3.9, e, .08) * left; f = (np.abs((u / s) % 1 - .5) + np.abs(((e - 1.95) / s) % 1 - .5)) * 2; c.lay(.85 * m, rgb(112, 66, 48)); c.lay(.8 * m * step(.62, .5, f), rgb(188, 158, 112)); c.lay(.75 * left * (band(1.55, 1.9, e, .06) + band(3.9, 4.25, e, .06)), rgb(178, 148, 104))
        n = cloud(c.L * V(1, 1, 0), .30, seed + 5, 3); run = cloud(np.c_[(c.x + c.y) * .10, (c.x - c.y) * .42, c.x * 0], 1., seed + 6, 3); lay_snow(c, np.maximum(.9 * step(3.1, 1.1, e + 5 * (n - .5)), .05 + (.72 - .36 * step(4.2, 4.8, e)) * step(.53, .62, .55 * run + .45 * n)))
    return paint
LEVEL = lambda x, y: 0.
def frieze(coat, top, deep=2.7, lowest=1.9, sunk=LEVEL):
    """Below the edge of a roof a darker band runs round the wall, with a row of brown squares, as the GLA's old houses have it. sunk: f(x, y), how far it has given way there (`sunk` of gla_parts), for paint goes by height"""
    def paint(c):
        coat(c); d = top - c.z - sunk(c.x, c.y); up = np.abs(c.N[:, 2]) < .6; m = up * band(lowest, lowest + deep, d, .08); s = deep * 1.25; f = np.maximum(np.abs((c.t / s) % 1 - .5) * s, np.abs(d - lowest - deep / 2)); c.col = c.col * (1 - .17 * m)[:, None]; worn_ = step(.60, .44, cloud(np.c_[c.t, c.s, c.t * 0], .11, 31, 2)); c.lay(.28 * worn_ * m * step(deep * .27, deep * .20, f) * step(.1, .16, f), TIMBER * .9)          # the squares are faint, and gone where the rain comes down
        c.lay((.22 + .22 * worn_) * up * (band(lowest - .3, lowest, d, .05) + band(lowest + deep, lowest + deep + .3, d, .05)), TIMBER * .72)
    return paint
def tiles_of(long=2.9, way=lambda c: c.a, colour=COPE, seed=4):
    """The flat tiles of a wall's cap, burnt brown; way: how far a place is along the wall (as it is, for `coping`)"""
    return lambda c: (c.lay(c.all, colour, .85), blotch(c, 1.18, .82, .25, seed), joints(c, (long, way(c), 1), dark=.28, wide=.18), np.add(c.lies, .2, out=c.lies))
def surround(b, x, y, wide, high, hole, out=.7, band_=(.95, 2.15), paint=None):
    """The raised frame of a great door in a front that looks along X at `x`: a rectangle, `wide` and `high`, about the middle y, which stands out by `out`; hole: the opening in it (an `opening`), whose own depth begins behind it."""
    M = put((x + out, y, 0), np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1)); big = np.array([(-wide / 2, -.5), (wide / 2, -.5), (wide / 2, high), (-wide / 2, high)]); loop = o_loop(hole, 1) + (0, hole.low); coat = b.painter(paint)
    def skin(c): coat(c); e = np.minimum(wide / 2 - np.abs(c.y - y), high - c.z); side = high - c.z > wide / 2 - np.abs(c.y - y); tilework(c, (c.N[:, 0] > .7) * band(*band_, e, .03) * (c.z > .6), np.where(side, c.z, c.y - y), e - band_[0], band_[1] - band_[0], gone=.1)
    b.add([panel(M, big, [loop]), rim(M, big, out + .9), rim(M, loop, out, False)], skin, fine=1.3)


def cap(b, plan, z, wide=2.2, high=.7, bites=(), long=2.9, **k):
    """The cap of tiles on the walls round a roof or a pool, as `coping`, its corners whole, each side along X or Y. plan: the middle line of these walls, closed; bites: (x, y, radius, ..) where it is gone"""
    P = flatly(plan); n = len(P); d = unit(np.roll(P, -1, 0) - P); inn = np.c_[-d[:, 1], d[:, 0]]; h = wide / 2; prof = np.array([(-h, 0), (-h, high * .45), (-h * .55, high), (h * .55, high), (h, high * .45), (h, 0)]); slant = unit(np.c_[-np.diff(prof, axis=0)[:, 1], np.diff(prof, axis=0)[:, 0]]); both = [], []
    for i in range(n):
        l = np.linalg.norm(P[(i + 1) % n] - P[i]); sheets = both[int(abs(d[i][1]) > .7)]; t = np.linspace(0, l, int(l / .5) + 1); p = P[i] + d[i] * t[:, None]; on = ~np.any([np.linalg.norm(p - g[:2], axis=1) < g[2] * 1.05 for g in bites], 0) if len(bites) else np.ones(len(t), bool)
        mitre = lambda j, v: P[j % n] + (inn[j % n] + inn[j % n - 1]) / (1 + inn[j % n] @ inn[j % n - 1]) * v
        for u, w in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
            if w - u < 4: continue
            ends = [[(*(mitre(i, v) if u == 0 else p[u] + inn[i] * v), z + q) for v, q in prof], [(*(mitre(i + 1, v) if w == len(t) else p[w - 1] + inn[i] * v), z + q) for v, q in prof]]; at = np.array(ends).transpose(1, 0, 2); no = np.array([(*(inn[i] * s[0]), s[1]) for s in slant])
            rows, normals_ = np.repeat(at, 2, 0)[1:-1], np.repeat(no * (1 if no[2][2] > 0 else -1), 2, 0); sheets.append(grid(rows, np.repeat(normals_[:, None], 2, 1), (tuple(range(1, len(rows) - 1, 2)), ())))
            for e, out, broken in ((ends[0], -d[i], u), (ends[1], d[i], w < len(t))):
                if broken: sheets.append(face(np.array(e) if area(np.array(e)) @ V(*out, 0) > 0 else np.array(e)[::-1], V(*out, 0)))
    for sheets, way in zip(both, (lambda c: c.x, lambda c: c.y)): sheets and b.add(sheets, tiles_of(long, way), **k)


# ---------------------------------------------------------------- domes
def melon(b, at, profile, ribs=16, deep=.008, paint=None, inside=None, holes=(), thick=.8, rows=9, per=2, seed=3, **k):
    """A dome of swelling ribs. at: (x, y); profile: (radius, height) from below to above; deep: how far the seams lie behind the ribs, as a share of the radius; holes: (x, y, z, radius), broken open; per: columns for each rib."""
    first = len(b.pieces); shell(b, at, profile, paint, inside, holes, thick, ribs * per, rows, seed, **k); mid = V(*at, 0)
    for p in b.pieces[first:]:
        for sh in p.sheets:
            d = (sh.at - mid) * (1, 1, 0); r = np.linalg.norm(d, axis=1); a = np.arctan2(d[:, 1], d[:, 0]) * ribs / 2; high = step(0, .3, r / max(q[0] for q in profile)); cos_ = np.abs(np.cos(a)); sh.at = sh.at - d * (deep * high * (1 - cos_))[:, None]
            lean = -deep * high * ribs / 2 * np.sin(a) * np.sign(np.cos(a)) * (cos_ > .05); flat_ = np.linalg.norm(sh.normal * (1, 1, 0), axis=1); way = np.c_[-d[:, 1], d[:, 0], r * 0] / np.maximum(r, 1e-6)[:, None]; sh.normal = unit(sh.normal - way * (lean * flat_)[:, None] * np.sign((sh.normal * d).sum(1) + 1e-9)[:, None])
def gilded(at, z0, z1, ribs=16, seed=6, sunk=LEVEL):
    """Beaten gold: black at its foot and round the spire, a broad bright light on its shoulder, darker again below it, as metal has it; the rain has drawn streaks down it. Its seams are a thin dark line."""
    def paint(c):
        d = c.L[:, :2] - at; a = np.arctan2(d[:, 1], d[:, 0]); q = np.hypot(*d.T); z = c.L[:, 2] + sunk(c.x, c.y); h = (z - z0) / (z1 - z0); run = cloud(np.c_[np.cos(a) * 9, np.sin(a) * 9, z * .10], .5, seed, 3); way = (run - .5) * .55; h_ = h + way
        c.lay(c.all, GOLD * (.98, .90, .84), .42); blotch(c, 1.10, .86, .11, seed + 2, .8); c.lay(.9 * band(.50, .88, h_, .16), rgb(255, 212, 96)); c.lay(.6 * band(.60, .78, h_, .09), rgb(255, 240, 176)); c.lay(.88 * step(.50, .14, h_), GOLD * (.44, .29, .14)); c.lay(.95 * step(.27, .04, h_), rgb(30, 22, 14)); c.lay(.7 * step(.90, .99, h + .1 * run), GOLD * (.34, .26, .18))
        seam = .5 - np.abs((a * ribs / (2 * np.pi)) % 1 - .5); c.col = c.col * (1 - .10 * step(.96, .8, h) * np.exp(-(seam * 2 * np.pi * np.maximum(q, .5) / ribs / .17) ** 2))[:, None]; c.lies += .9 * step(.15, .6, c.N[:, 2]) * step(.34, .56, run + .5 * (cloud(c.P, .14, 9, 2) - .5)) * step(.15, .4, h); c.bare = c.all * .62          # gold shines through soot: that is how one knows the ruin
    return paint
def beaten(at, low, high, bright=0., seed=3, sunk=LEVEL, size=1.):
    """Smooth beaten gold, as old as the house: large clouds from burnt brown to bright gold, no two sides alike, black and ragged above the ring and round the foot of its needle. at: its middle (x, y); low, high: where it begins and its crown; bright: towards which side (degrees) it is lighter; size: of its clouds; sunk: as of `frieze`"""
    ramp = np.array([rgb(64, 32, 10), rgb(122, 66, 18), rgb(176, 104, 26), rgb(224, 152, 40), rgb(255, 204, 80), rgb(255, 230, 150)])
    def paint(c):
        x, y = c.L[:, 0] - at[0], c.L[:, 1] - at[1]; a = np.arctan2(y, x); q = np.hypot(x, y); z = c.L[:, 2] + sunk(c.x, c.y); h = (z - low) / (high - low); P = np.c_[x, y, z] / size; big, mid, hand, flake = cloud(P, .085, seed, 2), cloud(P, .21, seed + 4, 3), cloud(P * size, 1.0, seed + 8, 2), cloud(P * size, .62, seed + 11, 3); side = np.cos(a - math.radians(bright)) * step(0, .35, q / max(q.max(), 1e-6))
        k = .64 + 1.9 * (big - .5) + .8 * (mid - .5) + .3 * (hand - .5) + .40 * side + .10 * np.exp(-((h - .6) / .22) ** 2); k = np.where(k > .8, .8 + .4 * (k - .8), k); k = np.clip(k, 0, .94) * 5; i = k.astype(int); c.lay(c.all, mix(ramp[i], ramp[i + 1], k - i), .52)
        c.lay(.72 * step(.32, .05, h + .6 * (mid - .5)), rgb(50, 32, 17)); c.lay(.7 * step(2.5, 1.3, q + 2.2 * (mid - .5)) * (h > .5), rgb(52, 34, 18)); c.bare = c.all * .62          # gold shines through soot: that is how one knows the ruin
        gilt_frost(c, P * size, h, seed)
    return paint
def needle(b, at, high, r=1., lean=None):
    """A small bright foot and a long slender thorn, nearly black: from where one plays the sharpest thing in the outline of the whole house. at: (x, y, z), where the dome ends; high: in all"""
    M = put(at, UP); M = M if lean is None else lean @ M
    def paint(c): metal(rgb(36, 38, 46), rust=.1)(c); c.lay(step(.66, .52, c.a), rgb(226, 212, 176), .4); c.lies -= 1
    b.round([(-.5, 1.5 * r), (.35, 1.4 * r), (.6, .8 * r), (.75, .74 * r), (1.5, .50 * r), (high * .6, .25 * r), (high, .05), (high, 0)], M, paint, 7, w=0, fine=1.1)
def spire(b, at, high, r=1., lean=None):
    """A dark foot, a golden ball, a point. at: (x, y, z), where the dome ends; high: in all"""
    M = put(at, UP); M = M if lean is None else lean @ M; b.round([(-.5, 2.1 * r), (.25, 1.9 * r), (.9, .9 * r), (1.3, .7 * r), (1.5, .95 * r), (2., 1.15 * r), (2.5, .95 * r), (2.8, .42 * r), (high, .1), (high, 0)], M, lambda c: (metal(rgb(62, 56, 52), rust=.1)(c), c.lay(band(1.35, 2.7, c.a, .1), GOLD * 1.1, .4)), 8, w=0, fine=.9)


def draped(b, at, wide, long, one, two=CREAM):
    """A carpet that hangs over the edge of a roof to air, on a wall that looks to the right (along -Y). at: the middle of that edge"""
    x, y, z = at; s = np.linspace(-wide / 2, wide / 2, 5); line = [(y + 3.2, z - 2.1), (y + 1.9, z + .05), (y + .5, z + .2), (y - .55, z - .1), (y - .62, z - long * .5), (y - .3, z - long)]; way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; net = np.array([[(x + u, v - .12 * math.sin(u * 2.1 + i), w) for u in s] for i, (v, w) in enumerate(line)])
    def paint(c):
        t = np.where(c.z > z - .3, y + 3.2 - c.y, z - c.z + 3.6); u = c.x - x; e = np.minimum(wide / 2 - np.abs(u), way[-1] - t); c.lay(c.all, one, .95); c.lay(band(.35, .75, e, .08), two, .95); d = np.abs((t / 3.4) % 1 - .5) * 2 + np.abs(u) / (wide * .4); c.lay(step(1., .9, d) * (e > .9), rgb(60, 54, 60)); c.lay(step(.6, .5, d) * (e > .9), two); blotch(c, 1.06, .9, .2, 3)
    n = -men.normals(net, False); n = n * np.where((n[..., 2:] + -n[..., 1:2]) < 0, -1, 1); b.add([grid(net, n)], paint, fine=1.2)


def pot(b, at, high=3.2, colour=rgb(176, 112, 74)):
    """A water jar in 84 triangles"""
    a = np.arange(7) * 2 * np.pi / 7; net = np.array([[(at[0] + r * high * math.cos(t), at[1] + r * high * math.sin(t), at[2] + z * high) for t in a] for z, r in ((0, .18), (.28, .32), (.56, .33), (.80, .17), (.90, .15), (1, .21), (.92, .02))]); b.add(soft(net, True), lambda c: (clay(colour)(c), c.lay(band(high * .48, high * .58, c.z - at[2], .05), CREAM, .9), c.lay(step(.19, .15, np.hypot(c.x - at[0], c.y - at[1]) / high) * (c.z > at[2] + high * .88), DARK)), fine=.8)


# ---------------------------------------------------------------- water
def basin(b, x, y, high, thick=.6, level=None, bites=(), coat=None, dry=False, deep=180.):
    """A pool between low thin walls, over the rectangle x, y: caps of tiles on them, a band of tiles round it inside, water up to `level`, deep and dark at the side towards `deep` (degrees), at the other one sees its pale floor through it; small glints all over it. dry: broken, with mud in it"""
    plan = box(*x, *y); level = level if level is not None else high - 1.35; inner = shrink(plan, thick); cx, cy, hx, hy = sum(x) / 2, sum(y) / 2, (x[1] - x[0]) / 2 - thick, (y[1] - y[0]) / 2 - thick; way = V(math.cos(math.radians(deep)), math.sin(math.radians(deep)))
    def rim_(c): c.lay(c.all, WALL * 1.02, .9); blotch(c, 1.06, .9, .3, 3); c.lay(.9 * band(level + .1, level + .75, c.z, .05), mix(TEAL, GLAZE, ((c.t / .9) % 1 < .5) * 1.)); c.bare = c.all * .6
    b.walls(plan, (-1.5, high - .35), thick, bites=bites, paint=coat, low=level - .4, inside=rim_, w=.15, fine=1.2)
    cap(b, shrink(plan, thick / 2), high - .45, thick + .5, .5, bites, 2.6)
    def water(c):
        u, v = c.x - cx, c.y - cy; e = np.minimum(hx - np.abs(u), hy - np.abs(v)); swell = cloud(c.P, .30, 4, 2) - .5; far = (u * way[0] + v * way[1]) / max(hx, hy); light_ = step(.55, -.55, far + .7 * swell); wob = .5 * (cloud(c.P, .8, 9, 2) - .5)
        tile = np.maximum(np.abs(((u + wob) / 1.5) % 1 - .5), np.abs(((v - wob) / 1.5) % 1 - .5)) * 2; ground_ = mix(rgb(182, 190, 166), rgb(120, 142, 130), step(.84, .96, tile)); ground_ = mix(ground_, rgb(46, 112, 110), .8 * band(.9, 1.9, e + wob, .1))
        c.lay(c.all, mix(rgb(20, 70, 104), rgb(62, 128, 140), light_), .3); c.lay(.12 + .50 * light_, ground_); c.col = c.col * (1 - .35 * step(.7, .0, e))[:, None]
        gleam, dip = np.zeros(len(u)), np.zeros(len(u)); q = np.c_[(u + .9 * wob) / .62, (v - .9 * wob) / .46]; cell = np.floor(q)          # small ripples, each for itself: what a noise gives above a threshold hangs together and is ice, or a soldier's coat
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                k = cell + (i, j); one, two, who = (chances(seed_, *k.T) for seed_ in (31, 32, 33)); p = q - k - .5 - .7 * (np.stack([one, two], 1) - .5); near = step(1.15, .55, np.hypot(p[:, 0] / (.30 + .28 * two), p[:, 1] / (.22 + .16 * one))); gleam = np.maximum(gleam, near * step(-.04, .10, .16 + .62 * light_ - who) * (.45 + .55 * one)); dip = np.maximum(dip, near * (who > .86))
        gleam = gleam * (.30 + .70 * light_) * step(.1, .5, e); c.lay(.45 * dip, c.col * .5); c.lay(.95 * gleam, rgb(236, 250, 240))
        c.glow = c.glow + rgb(60, 100, 168) * (.11 + .11 * light_ + .20 * gleam)[:, None]; c.lies -= 1; c.bare = c.all * .85
    def mud_(c): c.lay(c.all, mix(EARTH * .5, WATER * .45, step(.5, .6, cloud(c.P, .2, 3, 2))), .5); blotch(c, 1.2, .7, .3, 4)
    b.floor(inner, level if not dry else .9, mud_ if dry else water, fine=3.)


# ---------------------------------------------------------------- guns
def heavy_gun(b, at, turn=0, long=6.):
    """A heavy machine gun on three legs behind a few sandbags; it looks turn degrees to the left"""
    x, y, z = at; M = put(at, turned(('z', turn))); p = lambda *q: tuple(move(M, V(*q)[None])[0]); steel = IRON * .7; b.rods([(p(0, 0, 2.5), p(*q)) for q in ((1.3, 1.1, 0), (1.3, -1.1, 0), (-1.9, 0, 0))], .2, steel); b.rod(p(.6, 0, 2.9), p(long, 0, 3.2), .2, steel, 5); b.rod(p(long - .5, 0, 3.17), p(long + .2, 0, 3.22), .32, steel, 5)
    b.box((-1.6, 1.4), (-.35, .35), (2.5, 3.3), steel, at=[M], w=.1); b.box((-.5, .6), (-1.3, -.45), (2.4, 3.2), OLIVE, at=[M], w=.1); arc = [p(3.3 * math.cos(a), 3.3 * math.sin(a), 0)[:2] for a in np.radians((-100, -40, 20, 80))]; bags(b, arc, 2, z, 1.3, 3.4, 1.7, .15, seed=2)


# ---------------------------------------------------------------- what is broken
def lining(at, low, high, ribs=14, fire=None, seed=4):
    """The inside of a dome that has burst open, for `shell(inside=..)` and for the floor below it: laths and hoops, brown above and black below, so that the eye finds no end. fire: (x, y, z, how far it shines), a fire below, which lights it; by night it is all one sees. Soot does not change it."""
    def paint(c):
        x, y = c.L[:, 0] - at[0], c.L[:, 1] - at[1]; q, a = np.maximum(np.hypot(x, y), .5), np.arctan2(y, x); t = step(-.05, 1.05, (c.L[:, 2] - low) / (high - low)); flat = c.LN[:, 2] > .8; t = np.where(flat, 0, t); c.lay(c.all, mix(rgb(12, 9, 7), rgb(176, 118, 70), t ** 1.15), .95)
        rib = np.exp(-((((a * ribs / 2 / np.pi) % 1) - .5) * 2 * np.pi * q / ribs / .24) ** 2) + .7 * np.exp(-((((c.L[:, 2] - low) / 1.6) % 1 - .5) * 1.6 / .17) ** 2); c.lay(.75 * np.clip(rib, 0, 1) * ~flat * t, rgb(230, 170, 110)); c.col = c.col * (.7 + .6 * cloud(c.L, .6, seed, 2))[:, None]; c.lies -= 1; c.bare = c.all; c.edge = c.edge * 0 + 9
        if fire: k = np.exp(-(np.linalg.norm(c.L - V(*fire[:3]), axis=1) / fire[3]) ** 2) * (.55 + .9 * cloud(c.L, .5, seed + 3, 2)); c.col = c.col + rgb(255, 104, 26) * (.62 * k)[:, None]; c.glow = c.glow + rgb(255, 104, 24) * (.38 * k)[:, None]
    return paint
def on_dome(at, profile, turn, z, deep=0.):
    """A place on a dome at so many degrees and so high, `deep` below its skin; and which way it looks there"""
    p = np.array(profile, float); a = math.radians(turn); r, above, below = (np.interp(h, p[:, 1], p[:, 0]) for h in (z, z + .3, z - .3)); dz = min(z + .3, p[-1, 1]) - max(z - .3, p[0, 1]); n = unit(V(dz, 0, below - above)); n = V(n[0] * math.cos(a), n[0] * math.sin(a), n[2]); return V(at[0] + r * math.cos(a), at[1] + r * math.sin(a), z) - n * deep, n
def cage(b, at, profile, bars, r=.25, paint=TIMBER * .74, in_=.75):
    """The ribs that held a dome, where its shell is gone: (degrees, from, to), heights; one that ends in the middle of a hole has broken. profile: as of `shell`"""
    for turn, z0, z1 in bars: b.tube([on_dome(at, profile, turn, z, in_)[0] for z in np.linspace(z0, z1, max(3, int(abs(z1 - z0) / .9) + 2))], r, lambda c: (c.lay(c.all, paint, .9), np.subtract(c.lies, 1, out=c.lies), setattr(c, 'bare', c.all * .6)), 4, fine=.7)
def flaps(b, at, profile, holes, places, gold=GOLD * .72, seed=2):
    """Sheets of a dome's skin that are still held at the edge of a hole and stand out, bent and pointed. places: (degrees, height) beside a hole, the way from there to it on the dome (0 to the left, 90 up), how long, how far it is bent out"""
    g = np.random.default_rng(seed); r_ = max(q[0] for q in profile)
    for turn, z, way, long, bend in places:
        w = math.radians(way); P, n = on_dome(at, profile, turn, z)
        for _ in range(40):                                               # up to the edge
            if torn(P[None], holes, 3, .3)[0] < .25: break
            turn += math.degrees(.15 * math.cos(w) / max(np.hypot(*(P[:2] - at)), 1)); z += .15 * math.sin(w) * max(np.hypot(*n[:2]), .2); P, n = on_dome(at, profile, turn, z)
        a = math.radians(turn); round_ = V(-math.sin(a), math.cos(a), 0); d = round_ * math.cos(w) + np.cross(n, round_) * math.sin(w); m = np.cross(n, d); tip = g.uniform(-.3, .3)
        net = np.array([[P + d * long * (s - .35 * bend * s ** 2 / long) + n * (.05 + bend * max(s, 0) ** 1.3) + m * long * (k * .5 * f + tip * s) for k in (-1, 0, 1)] for s, f in ((-.06, 1.15), (.3, .95), (.65, .6), (1., .08))]); no = men.normals(net, False); no = no * np.sign((no * n).sum(-1).mean())
        def skin(c): far = np.linalg.norm(c.L - P, axis=1) / long; c.lay(c.all, gold, .5); blotch(c, 1.35, .5, .5, seed); c.lay(.85 * step(.35, 1., far + .5 * (cloud(c.L, .9, seed, 2) - .5)), rgb(48, 31, 18)); c.lies -= .5; c.bare = c.all * .7
        b.add([grid(net, no)], skin, fine=.9); b.add([grid(net - no * .06, -no)], rgb(50, 34, 22), fine=.6)
def left_of(path, bites):
    """As `runs` of the toolbox, for a path that is not closed: what is left of it beside the bites (x, y, radius, ..)"""
    out, now = [], []
    for A, E in zip(flatly(path), flatly(path)[1:]):
        n = max(2, int(np.linalg.norm(E - A) / .8)); p = A + (E - A) * np.linspace(0, 1, n + 1)[:, None]; on = ~np.any([np.linalg.norm(p - q[:2], axis=1) < q[2] for q in bites], 0) if len(bites) else np.ones(n + 1, bool)
        for i in range(n + 1):
            if not on[i]: out += [now] * (len(now) > 1); now = []; continue
            if not now: now = [p[i]]
            elif i == n or not on[i + 1]: now = now + [p[i]] if np.linalg.norm(p[i] - now[-1]) > 2 else now
    return [np.array(q) for q in out + [now] * (len(now) > 1)]
def rag(b, net, paint, holes=(), seed=3):
    """What a fire has left of a cloth: rows by columns of places, seen from both sides; holes: (x, y, z, radius)"""
    net = np.asarray(net, float); top = soft(net)[0]; far = torn(net.reshape(-1, 3), holes, seed, .3) if holes else np.full(net.shape[0] * net.shape[1], 9.); top.tri = top.tri[far[top.tri].max(1) > 0]
    def skin(c): paint(c); holes and c.lay(.95 * step(3., .5, torn(c.P, holes, seed, .3)), SOOT)
    b.add([top, Sheet(top.at, -top.normal, top.flat, top.tri[:, ::-1])], skin, fine=.8)
def dome_shard(b, M, r=8.5, wide=70, rows=(12, 62), paint=None, inside=BRICK * .5, seed=2, thick=.7):
    """A broken piece of a dome, which lies or leans where M says: wide, rows: what it is of the round, in degrees about and up. Its edges are ragged."""
    g = np.random.default_rng(seed); u, v = np.radians(np.linspace(-wide / 2, wide / 2, 7)), np.radians(np.linspace(*rows, 5)); U, W = np.meshgrid(u, v); edge = np.ones(U.shape, bool); edge[1:-1, 1:-1] = False; U = U + edge * g.uniform(-.10, .10, U.shape); W = W + edge * g.uniform(-.12, .12, U.shape); n = np.stack([np.cos(W) * np.cos(U), np.cos(W) * np.sin(U), np.sin(W)], -1); mid = V(r * .8, 0, r * .55)
    for k, s, coat in ((0, 1, paint), (thick, -1, inside)): b.add([grid(n * (r - k) - mid, n * s)], coat, M, fine=.9)
    ring = lambda a: np.concatenate([a[0], a[1:, -1], a[-1, -2::-1], a[-2::-1, 0]]); o, i = ring(n * r - mid), ring(n * (r - thick) - mid); way = unit(ring(n) - n[2, 3] * (ring(n) @ n[2, 3])[:, None]); b.add([grid(np.stack([o, i]), np.stack([way, way]))], BRICK * 1.05, M, fine=.7)


# ---------------------------------------------------------------- old cloth
def threadbare(a, way, out, wide, long, seed=3, patches=()):
    """Cloth that has hung in the sun for years: narrow dark stripes down it, which swim a little, cross bands, bleached in its middle, near its end a broad band of deep red with cream stitches in it, the last of it brown and ragged. a: the left end of its upper edge; way, out: (x, y) along that edge and away from the wall; patches: (along, out as a share, half its length, half its width, degrees, colour)"""
    way, out = unit(V(*way)), unit(V(*out)); base, pale, dark, red = rgb(214, 148, 86), rgb(246, 208, 150), rgb(84, 44, 26), rgb(158, 34, 20)
    def paint(c):
        d = c.L[:, :2] - V(*a[:2]); u, far = d @ way, d @ out; w = far / long; q = np.c_[u, far, u * 0] + seed * 11.; n, m, thread = cloud(q, .17, seed, 3), cloud(q, .55, seed + 2, 3), men.noise(q * (5.5, 2.2, 1), 1., seed + 5); wob = .55 * (n - .5) + .16 * np.sin(far * .8 + seed); u_, w_ = u + wob, w + .03 * (n - .5) + .008 * np.sin(u * 1.1 + seed)
        c.lay(c.all, base, .95); c.lay(.85 * step(.95, .25, np.hypot((u / wide - .5) * 1.7, (w - .34) * 2.0) + 1.5 * (n - .5)), pale); t = (u_ / 2.3) % 1; c.lay(np.clip(.80 + .8 * (m - .5), 0, 1) * band(.30, .62, t, .09), dark); c.lay(.5 * band(.90, .98, t, .03), rgb(176, 84, 40))
        for at, k in ((.10, .34), (.30, .30), (.52, .40), (.66, .28)): c.lay(k * np.exp(-((w_ - at) / .014) ** 2), dark)
        c.lay(.94 * band(.765, .875, w_, .006), red * (.75 + .6 * m)[:, None]); c.lay(.85 * (band(.772, .795, w_, .004) * (((u_ / 1.25) % 1) < .58) + band(.845, .868, w_, .004) * (((u_ / 1.25 + .45) % 1) < .58)), rgb(232, 188, 128)); c.lay(.62 * step(.878, .90, w_), dark)
        for x, turn, size in ((0, 62, 9.), (0, 38, 7.), (wide, 118, 9.5), (wide, 145, 6.5)): t = math.radians(turn); p = u - x; r = p * math.cos(t) + far * math.sin(t); v = far * math.cos(t) - p * math.sin(t) + .4 * np.sin(r * .7 + turn); f = step(-.3, .8, r) * step(size, size * .3, r); c.col = c.col * (1 - .42 * f * np.exp(-(v / .5) ** 2) + .16 * f * np.exp(-((v - .9) / .5) ** 2))[:, None]          # folds, from the corners where it is tied
        for x, y, h, g, turn, tone in patches: t = math.radians(turn); p, r = (u - x) * math.cos(t) + (far - y * long) * math.sin(t), (far - y * long) * math.cos(t) - (u - x) * math.sin(t); e = np.maximum(np.abs(p) - h, np.abs(r) - g) + .3 * (m - .5); c.lay(.9 * step(.08, -.08, e), tone * (.80 + .4 * m)[:, None]); c.lay(.6 * np.exp(-((e + .14) / .13) ** 2), dark * .6)
        e = np.minimum(np.minimum(u, wide - u), (1 - w) * long + .3); c.lay(.75 * step(1.0, .05, e + 2.6 * (n - .5) + 1.2 * (m - .5)), rgb(54, 32, 22)); c.col = c.col * ((.84 + .32 * m) * (.92 + .16 * thread))[:, None]; lay_snow(c, .08 + .66 * step(.45, .58, n + .22 * (w - .5)))
    return paint
def old_awning(b, a, e, out, drop, paint, belly=1.2, sag=1.1, cols=14, rows=6, hem=.8, bones=None, pole=.34, ground=0., wood=TIMBER * .8, seed=3):
    """As `awning` of gla_parts, from the line a to e on a wall out to two poles; its cloth hangs through, has folds, and its end is ragged. bones: {name: place}, the game's, which wave it"""
    a, e, o = V(*a), V(*e), V(*out, 0); g = np.random.default_rng(seed); u, v = np.linspace(0, 1, cols + 1), np.linspace(1, 0, rows); far = np.linalg.norm(o); torn_ = np.r_[0, g.uniform(-.75, .1, cols - 1), 0] / far; tie = np.sin(np.pi * u * 4)[:, None] ** 2
    net = np.stack([a + (e - a) * u[:, None] + o * (w + torn_[:, None] * w ** 6) - up_ * (drop * w ** .9 + belly * 4 * w * (1 - w) * (.55 + .45 * np.sin(np.pi * u)[:, None]) + sag * w * np.sin(np.pi * u)[:, None] + .32 * (1 - w) * tie + .20 * w * np.sin(u * 21 + w * 2.5 + seed)[:, None]) for w in v])
    low = net[0]; n = unit(o); fringe = hem * g.uniform(.1, 1., cols + 1) * (1 - .45 * (np.arange(cols + 1) % 2)); hem_ = np.stack([low, low + n * .12 - up_ * fringe[:, None]]); both = [sheet_up(net)[0], grid(hem_, np.broadcast_to(n, hem_.shape))]
    if bones:
        held = b.part; both += [Sheet(q.at, -q.normal, q.flat, q.tri, q.edge) for q in both]; names = list(bones); rest = np.array([bones[q] for q in names], float); way = (rest - a) @ n; hold = lambda P: np.stack([np.interp((P.reshape(-1, 3) - a) @ n, (way + np.r_[way[1:], way[-1] + 3]) / 2, np.eye(len(names))[i]) for i in range(len(names))], -1)
        b.on(names[0]); b.add(both, paint, fine=1.); b.cloths.append((names, rest, [(s, hold(q)) for s, q in zip(both, (net, hem_) * 2)])); b.without += names[1:]; b.on(held)
    else: b.add(both, paint, fine=1.)
    b.rods([(V(p[0], p[1], ground - .5), p + up_ * .25) for p in (a + (e - a) * t + o * .97 - up_ * (drop + .05) for t in (.03, .97))], pole, wood, 6)


# ---------------------------------------------------------------- boards and wire
def boards(b, path, z, openings, which, lean=0., bites=(), colour=rgb(178, 136, 86), wide=1.1):
    """Boards over some windows, as they came to hand, and none over the others. which: {number of the window in openings: ((how high, as a share of it, degrees, how long), ..)}. One board or two, and no two windows that one sees together alike: two level ones and one between them are a letter from afar."""
    o = toolbox.Outline(path, z, True, lean, bites, 1)
    for i, some in which.items():
        q = openings[i]
        if (o.top(q.side, np.array([q.at])) <= q.high + .5).all(): continue
        M = o.frame(q.side) @ put((q.at, ((q.low + q.high) / 2 - z[0]) * o.slope, .3))
        for k, (up, turn, long) in enumerate(some): board_(b, long, wide, [M @ put((.2 * (-1) ** i, up * (q.high - q.low), .3 * k), about('z', turn))], colour * (1 - .1 * (i % 3)), 3 + i)
STRAND = 24.                                                             # so many units of wire the picture shows
def tangle(wide=512, high=96, thick=.125, colour=rgb(150, 147, 140), seed=5):
    """The picture of barbed wire as it comes off the roll: small thin rings, no two alike, thrown over each other and here and there pulled apart, with barbs and one long wire through them. It takes the place of the toolbox's `wire`."""
    g = np.random.default_rng(seed); y, x = np.meshgrid((np.arange(high) + .5) / high * 4.5, (np.arange(wide) + .5) / wide * STRAND, indexing='ij'); near = np.full(x.shape, 9.); at = 0.
    while at < STRAND - .6:
        rx, ry, turn = g.uniform(.75, 1.45), g.uniform(1.35, 2.0), math.radians(g.uniform(-30, 30)); lift = ry * math.cos(turn) + g.uniform(.1, .45); u = (x - at + STRAND / 2) % STRAND - STRAND / 2; v = y - lift; u, v = u * math.cos(turn) + v * math.sin(turn), v * math.cos(turn) - u * math.sin(turn); q = np.hypot(u / rx, v / ry); near = np.minimum(near, np.abs(q - 1) * q / np.maximum(np.hypot(u / rx ** 2, v / ry ** 2), 1e-6))
        for t in g.uniform(0, 2 * np.pi, 4): p, n = V(rx * math.cos(t), ry * math.sin(t)), unit(V(math.cos(t) / rx, math.sin(t) / ry)); k = np.clip((u - p[0]) * n[0] + (v - p[1]) * n[1], -.38, .38); near = np.minimum(near, np.hypot(u - p[0] - k * n[0], v - p[1] - k * n[1]) * 1.15)
        at += g.uniform(1.2, 2.3) + (2.4 if g.uniform() < .16 else 0)
    near = np.minimum(near, np.abs(y - .9 - .5 * np.sin(x * 2 * np.pi / STRAND * 2) - .25 * np.sin(x * 2 * np.pi / STRAND * 5))); return np.dstack([np.broadcast_to(colour, (high, wide, 3)) * (.62 + .5 * step(0, 4, y))[..., None], step(thick * 1.35, thick * .6, near)])
def wire_on(b, a, e, za, ze, high=4., wide=2.6, gone=()):
    """Barbed wire on top of a wall from a to e (x, y), at the heights za and ze: two pictures of it that lean against each other. It looks outwards and not up, or sand makes it orange and snow white. One mesh for all that stands on one part."""
    toolbox.wire = tangle; a, e = V(*a[:2]), V(*e[:2]); d = unit(e - a); o = V(d[1], -d[0], 0); A, E, n = V(*a, za), V(*e, ze), np.linalg.norm(e - a) / STRAND; run = b.__dict__.setdefault('strand', .0); b.strand = run + .37; at, no, uv = [], [], []
    for s in (1, -1): r = run + .43 * (s < 0); at.append([[A + o * s * wide / 2, E + o * s * wide / 2], [A - o * s * wide * .2 + up_ * high, E - o * s * wide * .2 + up_ * high]]); no.append(np.broadcast_to(unit(o * s + up_ * .2), (2, 2, 3))); uv.append([[(r, .01), (r + n, .01)], [(r, .99), (r + n, .99)]])
    known = next((i for i, q in enumerate(b.wires) if q[0] == b.part), None); new = np.array(at), np.array(no), np.array(uv)
    if known is None: b.wires.append((b.part, *new))
    else: b.wires[known] = b.part, *(np.concatenate([p, q]) for p, q in zip(b.wires[known][1:], new))


# ---------------------------------------------------------------- small sandbags
def sack_run(n, rows, high, long, thick, top, left, right, inner, colour, seed=3):
    """A straight piece of `sacks`: n bags along X, its outer foot at y = 0, inwards is +Y. left, right: how it ends: `on` (another piece goes on), `corner` (a side joins there at a right angle), or a number: each course begins so many bags later than the one below it. Out: (net, its two end faces or None, paint)"""
    whole, tall = n * long, rows * high; slope = (thick - top) / 2 / tall; rings = [(.16, -.6), (.10, .06 * high)]
    for r in range(rows): rings += [(slope * (r + .45) * high - .12, (r + .42) * high), (slope * (r + .96) * high + .07, (r + .96) * high)]
    rings[-1] = (slope * tall + .05, tall - .03); rings += [(slope * tall + .30, tall + .06), (slope * tall + top - .30, tall + .06)]
    if inner: rings += [(thick - slope * (r + .45) * high + .1 - (.15 if r % 2 else 0), (r + .45) * high) for r in range(rows - 1, -1, -1)] + [(thick, 0)]
    else: rings += [(slope * tall + top, tall - .2), (slope * tall + top, tall - 1.3)]
    def end(how, y, z): return 0. if how == 'on' else y if how == 'corner' else how * long * max(z, 0) / high
    net = np.array([[(end(left, y, z), y, z), (whole - end(right, y, z), y, z)] for y, z in rings]); ends = []
    for how, j, way in ((left, 0, -1.), (right, 1, 1.)):
        q = net[:, j]; no = unit(V(way, 0, how * long / high)) if not isinstance(how, str) else None; ends.append(None if no is None else face(q if area(q) @ no > 0 else q[::-1], no))
    def paint(c):
        flat, end_ = (c.c > tall - .02) & (c.LN[:, 2] > .6), np.abs(c.LN[:, 0]) > .5; round_ = 2 * np.pi * c.a / whole; up = c.c / high + np.where(end_, 0, .13 * np.sin(2 * round_ + 1)); r = np.where(flat, rows, np.clip(np.floor(up), -1, rows - 1)); v = np.where(flat, (c.b - slope * tall - top / 2) / (top / 2 + .05), np.clip((up - r) * 2 - 1, -1, 1.2))
        s = np.where(end_, c.b / (long * .8), np.where(flat, c.a / (long * .74), c.a / long + .16 * np.sin(3 * round_ + 2.1 * r))) + .5 * (r % 2) + .24 * (chances(seed, r, r * 0 + 3) - .5) * (~flat); who = np.floor(s) % max(1, round(n / .74) if flat.all() else n); u = (s - np.floor(s)) * 2 - 1
        v_ = v + np.where(flat, 0, .30 * u * u - .10); full = 1 - .62 * np.abs(u) ** 3; gap = np.maximum(.6 * step(.86, 1.0, np.abs(u) + .05 * v_), np.maximum(step(-.56, -1.0, v_ / full), .8 * step(.80, 1.06, v_ / full))); tone, hue, weave = chances(seed + 3, who, r), chances(seed + 8, who, r + 30), cloud(np.c_[c.a, c.b + c.c, c.a * 0], 1.9, seed, 2)
        c.lay(c.all, colour, .95); c.col = c.col * ((.74 + .34 * tone) * (.90 + .20 * weave) * np.where(flat, 1.1 - .1 * v * v, 1 + .24 * np.exp(-((v_ - .35) / .45) ** 2) - .24 * step(.1, -1, v_)) * (1 - .84 * gap))[:, None] * (1 + np.outer(hue - .5, (.08, .02, -.12))); c.bare = c.all * .8; c.lies -= np.where(flat, .15, .7); c.edge = c.edge * 0 + 9
    return soft(net)[0], ends, paint
SACKS = rgb(178, 168, 134)
def sacks(b, path, rows, z=0., high=.8, long=2.1, thick=2.6, top=1.1, closed=False, inner=True, rake=.4, cut=(), colour=SACKS, fine=1.7):
    """A wall of many small flat sandbags in even courses, with a straight top, its outer side to the right. Half as large as those of `bags`, and cheaper: each course is a low swelling of one body, its bags are painted on it, and all pieces that are alike share their picture. Where a house is fortified such walls are as high as a man: rows * high.
    path: its outer foot, with right angles; z: a height, or f(x, y); thick, top: below and above; inner=False: a wall stands behind it; rake: how it ends where no other side joins (`sack_run`); cut: (x, y, radius) where it has been blown away."""
    P = flatly(path); closed = closed or np.allclose(P[0], P[-1]); P = P[:-1] if np.allclose(P[0], P[-1]) else P; ground = z if callable(z) else lambda x, y: z; known = b.__dict__.setdefault('sacked', {}); sides = list(zip(P, np.roll(P, -1, 0)))[:None if closed else -1]
    def lay(m, left, right, M, near):
        if left == 'on' != right or (isinstance(left, str) and not isinstance(right, str)): left, right = right, left; L = np.linalg.norm(M[:3, 0]); M = M @ put((m * long, 0, 0), np.diag([-1., 1, 1]))
        key = (b.part, m, left, right, rows, high, long, thick, top, inner, near); places = known.get(key)
        if places is None:
            net, ends, paint = sack_run(m, rows, high, long, thick, top, left, right, inner, colour); first = len(b.pieces); b.add([net], paint, M, fine=fine); [b.add([q], paint, M, fine=fine) for q in ends if q is not None]; known[key] = b.pieces[first:]
        else: [p.places.append(b.lean @ M) for p in places]
    for i, (A, E) in enumerate(sides):
        d = unit(E - A); L = np.linalg.norm(E - A); t = np.linspace(0, L, max(3, int(L / .5)) + 1); p = A + d * t[:, None]; on = ~np.any([np.linalg.norm(p - q[:2], axis=1) < q[2] for q in cut], 0) if len(cut) else np.ones(len(t), bool)
        for u, w in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
            l, left, right = t[w - 1] - t[u], 'corner' if u == 0 and (closed or i > 0) else rake * (1 if u == 0 else 2.2), 'corner' if w == len(t) and (closed or i < len(sides) - 1) else rake * (1 if w == len(t) else 2.2)
            if l < 2.2 * long + (rows * high * .5): continue
            k = max(1, round(l / (8 * long))); m = max(2, round(l / k / long)); q = [p[u] + d * l * j / k for j in range(k + 1)]
            for j in range(k):
                a, e = V(*q[j], ground(*q[j])), V(*q[j + 1], ground(*q[j + 1])); M = along(a, e); M[:3, 0] *= np.linalg.norm(e - a) / (m * long); mid = (a + e) / 2; lay(m, left if j == 0 else 'on', right if j == k - 1 else 'on', M, any(np.linalg.norm(mid - V(*f[:3])) < 1.1 * f[3] + 3 for f in b.soot))


# ---------------------------------------------------------------- what fire leaves
def snapped(b, beams, r=.5, paint=TIMBER * .5, seed=3):
    """Beams that have broken: from where they still hold (or lie) to the broken end, where two splinters stand out. Lay them across the line of sight: what lies along it stands upright on the screen, as a pole that nobody understands."""
    g = np.random.default_rng(seed); ends = []
    for a, e in beams: a, e = V(*a), V(*e); d = unit(e - a); ends += [(e - d * .6 + g.uniform(-.25, .25, 3), e + d * g.uniform(.7, 1.7) + g.uniform(-.35, .35, 3)) for _ in range(2)]
    b.rods([(V(*a), V(*e)) for a, e in beams], r, paint, 4); b.rods(ends, r * .42, paint * 1.5, 3)
def bleached(seed=1, tone=BLEACHED):
    """Wood that has lain in the sun for years: nearly white, with long dark cracks along it, raw and yellow where it has split"""
    def paint(c): grain, crack = cloud(np.c_[c.a * .12, c.b * 2.4, c.c * 2.4], 1., seed, 3), cloud(np.c_[c.a * .11, c.b * 3.1, c.c * 3.1], 1., seed + 3, 2); c.lay(c.all, mix(tone * (.74, .66, .54), tone, step(.36, .58, grain)), .95); c.lay(.72 * step(.56, .63, crack) * step(.34, .5, cloud(c.L, .45, seed + 5, 2)), rgb(74, 56, 40)); c.col = c.col * (.86 + .28 * cloud(c.L, 1.3, seed + 6, 2))[:, None]; end = np.abs(c.LN[:, 0]) > .6; c.lay(.7 * end, rgb(206, 172, 118)); c.col = c.col * (1 - .4 * end * step(.5, .6, grain))[:, None]; c.bare = c.all * .8; c.lies -= .3
    return paint
def split_beam(b, a, e, thick=1.25, seed=1, paint=None, splinters_=3):
    """A beam that has been split and not sawn, from a to e: crooked, no corner square, its ends broken off slantwise, with splinters that stand out"""
    a, e = V(*a), V(*e); long = np.linalg.norm(e - a); g = np.random.default_rng(seed); M = along(a, e); rings = []
    for x in (0, .55, 1): q = np.array([(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]) * thick * g.uniform(.80, 1.14, (4, 2)) + (x == .55) * g.uniform(-.16, .16, 2); rings.append(np.c_[x * long + (g.uniform(0, 1.15, 4) * (1 if x == 0 else -1) if x != .55 else np.zeros(4)), q])
    paint = paint or bleached(seed); b.add(solid(rings, .1), paint, M, fine=1.8)
    for i in range(splinters_):
        s, y, z = (1 if i < 2 else -1), *(g.uniform(-.28, .28, 2) * thick); x = long if s > 0 else 0.; ring = np.array([(x - s * 1.3, y + .24 * math.cos(t), z + .24 * math.sin(t)) for t in (.4, 2.5, 4.6)]); tip = V(x + s * g.uniform(.3, 1.3), y * 1.3, z * 1.3); tri = [(ring[k], ring[(k + 1) % 3], tip) for k in range(3)]; b.add([face(np.array(t if s > 0 else t[::-1]), unit(area(np.array(t if s > 0 else t[::-1])))) for t in tri], paint, M, fine=.9)
def crossed(b, at, turn=0, high=9.5, wide=6.2, tilt=None, seed=1):
    """A barrier against tanks as people build it in a yard: two split beams of unlike length, bolted across each other, twice as high as a man. tilt: turns (`turned`) by which it has been thrown over. What stands throws a shadow."""
    M = put(at) @ (put((0, 0, .8), turned(*tilt)) if tilt else np.eye(4)) @ put((0, 0, 0), about('z', turn)); g = np.random.default_rng(seed)
    for s, k in ((1, 1.), (-1, .86)):
        p, q = V(-s * wide * .5 * k, s * .55, .1), V(s * wide * .52, s * .55 + g.uniform(-.3, .3), high * k); p, q = (v_lean(M, v[None])[0] for v in (p, q)); split_beam(b, p, q, 1.3 if s > 0 else 1.15, seed * 3 + s); o = along(p, q); L = np.linalg.norm(q - p); tilt or b.cast.append(solid([[tuple(v_lean(o, V(x, y, z)[None])[0]) for y, z in ((-.4, -.4), (.4, -.4), (.4, .4), (-.4, .4))] for x in (.4, L - .4)], 0))
def sooty(b, grime=.5, reach=1., seed=8):
    """Lays soot over all that is built so far, where b.soot says that it has burnt, and grime over every wall; then b.soot is empty, for the toolbox would lay round soft clouds there. On a wall it is ragged, goes up from where it burns in tongues, twice as far as down, and runs out as grey streaks (reach: how far, as a share of what b.soot says); what lies level has black ash with an edge that the wind has drawn. The wall between is dirty too: nothing in a house that burns stays as it was."""
    fires, b.soot = b.soot, []
    def over(paint):
        def skin(c):
            paint(c); up = step(.8, .5, np.abs(c.N[:, 2])); run, wave, fine = cloud(c.P * V(1, 1, .13), .62, seed, 3), cloud(c.P * V(1, 1, .34), .19, seed + 3, 3), cloud(c.P, 1.0, seed + 6, 2); blown = cloud(np.c_[(c.x + .7 * c.y) * .30, (c.y - .7 * c.x), c.x * 0], .30, seed + 9, 3); k = np.full(len(c.x), -1.)
            for x, y, z, r in fires: r = r * reach; h, d = np.hypot(c.x - x, c.y - y) / r, (c.z - z) / r; k = np.maximum(k, 1 - np.where(up > .5, np.hypot(h * (1 + .35 * np.clip(d, 0, 1.5)), np.where(d > 0, d / 1.9, d / -.85)), np.hypot(h, d)))
            k = np.clip(k, -1, .75) + np.where(up > .5, 2.3 * (run - .5), 1.7 * (blown - .5)) + 1.5 * (wave - .5) + .8 * (fine - .5); film, core = step(-.05, .58, k), .94 * step(.47, .80, k); bare = np.clip(c.bare, 0, 1)
            dirt = grime * (.25 + .75 * up) * np.clip(.60 + 2.6 * (wave - .48) + 2.2 * (run - .5) + .9 * (fine - .5) + .35 * step(5, 0, c.z), 0, 1.25) * (1 - .75 * bare); c.col = c.col * (1 - dirt[:, None] * V(.50, .54, .58)); c.col = c.col * (1 - (film * (1 - .8 * bare))[:, None] * V(.46, .50, .53)); c.col = mix(c.col, np.minimum(SOOT * (.75 + .8 * fine)[:, None], c.col), .93 * core * (1 - bare)); c.team = c.team * (1 - .45 * core); c.glow = c.glow * (1 - .4 * core)[:, None]; c.lies -= .85 * film; c.bare = np.maximum(c.bare, .8 * film)
        return skin
    for p in b.pieces: p.paint = over(p.paint)


# ---------------------------------------------------------------- gold that keeps its shine in a sandstorm
def polished(b, first, many=None):
    """All that has been built since `first` (a number of pieces), or so many of it, gets a picture of its own in a material with holes, of which it has none. The drawing lays a film of sand over whatever looks up, as thick as it lays snow there (`lies` is one number for both), but on what has holes it lays snow only. So a golden dome is white in winter and still shines in the desert. It looks a little further up than it does, or the snow would end half way down."""
    for p in b.pieces[first:None if many is None else first + many]:
        p.polished = True
        for sh in p.sheets: sh.normal = unit(np.asarray(sh.normal) + V(0, 0, .3))
HELD = toolbox.finish, toolbox.write
def finish(b, grey=False, size=512):
    """As of the toolbox; what is `polished` lies on one more picture, `size` points wide, without the army's colour"""
    gold = [p for p in b.pieces if getattr(p, 'polished', False)]
    if not gold: return HELD[0](b, grey)
    tank = toolbox.tank; tank.drop_hidden(b, toolbox.Sky(b)); sky, room, pages, out = toolbox.Sky(b), lambda p: sum(np.prod(np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine + 1.2) for sh in p.sheets), [[] for _ in range(b.pages)], []; gold = [p for p in b.pieces if getattr(p, 'polished', False)]
    for p in b.pieces: p.sheets = [new for sh in p.sheets for new in (toolbox.shorter(sh) if p.part == 'body' and p not in gold else [sh])]
    for p in sorted((p for p in b.pieces if p not in gold), key=room, reverse=True): min(pages, key=lambda q: sum(map(room, q))).append(p)
    for b.pieces in pages: tank.pack(b, 0); pictures = toolbox.page(b, sky, grey); out.append((tank.meshes(b), pictures))
    full, tank.SIZE, b.pieces = tank.SIZE, size, gold
    try: tank.pack(b, 0); colour, *more = toolbox.page(b, sky, grey); colour[..., 3] = 1; out.append((tank.meshes(b), (colour, *more)))
    finally: tank.SIZE = full
    b.pieces, b.gilt = [p for q in (*pages, gold) for p in q], len(pages); return out
def welded(sheets):
    """A body that nobody sees, as one piece whose corners its faces share: 60 KB less for a house with a thousand triangles of shadow"""
    at = np.concatenate([sh.at for sh in sheets]); first = np.cumsum([0] + [len(sh.at) for sh in sheets]); tri = np.concatenate([sh.tri + k for sh, k in zip(sheets, first)]); at, same = np.unique(np.round(at, 3), axis=0, return_inverse=True); new = object.__new__(Sheet); tri = same.reshape(-1)[tri]; tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 2] != tri[:, 0])]; way = np.zeros_like(at); [np.add.at(way, tri[:, k], np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]])) for k in range(3)]
    new.__dict__.update(at=at, normal=unit(way + up_ * 1e-6), flat=at[:, :2] * 0, edge=None, tri=tri); return new
def write(path, b, made, name, extras):
    if b.cast: b.cast = [[welded(body)] for body in b.cast]
    HELD[1](path, b, made, name, extras)
    if not hasattr(b, 'gilt'): return
    import json, struct
    with open(path, 'rb') as f: q = f.read()
    n = struct.unpack('<I', q[12:16])[0]; J = json.loads(q[20:20 + n]); J['materials'][b.gilt] |= dict(name=f'{name}_gold', alphaMode='MASK', alphaCutoff=.35); text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); rest = q[20 + n:]
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(rest) + 20) + struct.pack('<I4s', len(text), b'JSON') + text + rest)
toolbox.finish, toolbox.write = finish, write
