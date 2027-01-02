# What the buildings of the GLA are made of, beside the toolbox (kit.py): clay with worn corners, patched sheet, striped cloth, sandbags, barbed wire, pillars, scrap. First used by armsdealer.py. Each takes the building `b` first.
#
#   worn        a wall that hands have smeared: its corners and its top round, no edge quite straight. Yard walls, parapets, bands of colour, stumps of a ruin
#   clay_dome   a dome with a ring at its foot and a knob, for mosques, palaces, cisterns
#   pillar      the round clay pillar with the army's rings, at gates and corners of yards
#   beams       ends of round timbers that look out of a wall, as houses of clay have them below the roof
#   tin         a roof or a wall of corrugated sheets, each a piece of its own: laid one over the other, of several colours, some gone or bent
#   awning      striped cloth from a wall out to poles; the game's bones can wave it
#   tent        cloth over a ridge, which hangs through between its rafters
#   lit         a window with light behind it by night; `shining`, the paint of its frame, on which that light falls
#   boarded     a window nailed up with planks; `nailed`, planks that stand out crosswise over all windows of a house
#   bags        a wall of sandbags as one net, cheap enough for a whole yard (4 triangles a bag), small and round with black gaps; `rake` for a breastwork that stands free
#   coils       barbed wire on top of something; `hedgehog`, crossed beams against tanks
#   tyres, drums, boxes   what lies about in every yard of theirs; `long_box` is a crate for weapons, painted in the army's colour where the game has it so
#   clay_walls  walls that break as walls of brick do: in steps, with the bricks showing round the break (`Building.walls` breaks like dough). `worn` does the same with parapets and yard walls
#   plain_box   a box for what is small or thin, 10 triangles in place of 44
#   rubble      what is left of a wall of clay: put as much below a break as is missing above it. `litter`: broken pieces strewn about, cheap (10 triangles); `ashes`: paint for a yard that has burnt, black and full of splinters; `scraps`: torn sheets that lie about
#   torn_cast   thin plates and beams that throw a shadow, for a roof that has come down
#   sunk        lets what has been built give way: walls, roof, the strip of colour and all that stands on it sink together, as the game's ruins do
#   scrap       a heap of old iron
#   board       a sign with a picture on it (rocket_mark, tank_mark), never writing
#   lamp        a bulb under a tin shade, which shines at night, and `pool`, its light on the ground or a wall
# Paint: sign (the army's colour), mud (walls: coarse plaster, chipped edges, bricks or ochre earth where it has come off), packed (roofs of beaten earth), flags (ground laid with flat stones), paved (a drive of broken slabs), stripes, sheet (one corrugated sheet), burnt_tiles (round tiles of clay; `tin(paint=burnt_tiles)` lays a roof of them), iron_scrolls (a wrought grille), drift (snow in soft patches).
from buildings import kit as toolbox
from buildings.kit import *

WALL, LIME, TARRED, EARTH, STONE = rgb(223, 199, 134), rgb(211, 204, 166), rgb(114, 99, 68), rgb(160, 136, 88), rgb(176, 152, 110)       # clay, whitewash, a roof with tar on it, the ground and what it is laid with
BRICK, TIMBER, CREAM, BURNT = rgb(186, 146, 94), rgb(126, 94, 62), rgb(236, 214, 164), rgb(196, 112, 50)
ZINC, FADED, RUSTY, OLIVE = rgb(168, 160, 138), rgb(192, 178, 144), rgb(144, 104, 58), rgb(98, 102, 62)
LIGHT_, OCHRE = rgb(255, 214, 120), rgb(202, 162, 92)
TILES = np.array([rgb(66, 44, 34), rgb(112, 62, 38), rgb(134, 88, 46), rgb(164, 120, 58), rgb(184, 148, 86)])                       # round tiles, from burnt to bleached
up_ = V(0, 0, 1.)


# ---------------------------------------------------------------- paint
def chances(seed, *numbers):
    """For each stone, tile or plank with these numbers (one or two) a chance of its own, 0 to 1"""
    return np.clip((men.noise(np.stack([*numbers, *[numbers[0] * 0] * (3 - len(numbers))], 1) * 1., 1.73, seed + len(numbers)) - .5) * 1.8 + .5, 0, 1)
def rows_of(c, high=1.7, wide=3.2, dark=.2):
    """The joints of bricks laid in rows"""
    row = np.floor(c.s / high); joints(c, (high, c.s, 0), (wide, c.t + wide / 2 * (row % 2), 0), dark=dark, wide=.2)
def mud(base=WALL, top=None, seed=3, bare=.5, amount=.3, brick=BRICK, gain=1.4, flakes=0., coarse=1., splash=4.5):
    """A wall of clay. bare: how much of its plaster has come off, so that one sees the bricks (0 to 1), of the colour `brick`. flakes: how much of it has come off in large patches down to the ochre earth, as on the walls of yards (0 to 1). coarse: how rough the hand was that smeared it: pits, stains, edges that have chipped off. splash: so high the rain has thrown up earth. top: where rain begins to run down.
    gain: what stands upright sees half of the sky, and its shade is painted in; so its clay is painted brighter, or a wall is brown beside the cream of its roof's edge."""
    def paint(c):
        clay(base, seed)(c); upright = np.abs(c.N[:, 2]) < .6; n = cloud(c.P, .10, seed + 11, 3) + .05 * step(8, 1, c.z); m = upright * step(.72 - .1 * bare, .735 - .1 * bare, n) * (bare > 0); held = c.col.copy()
        c.lay(c.all, brick, .95); rows_of(c); c.col = held * (1 - m)[:, None] + c.col * m[:, None]; c.col = c.col * (1 + .10 * upright * band(.705 - .1 * bare, .72 - .1 * bare, n, .008) * (bare > 0))[:, None]
        if flakes: off = cloud(c.P * V(1, 1, .6), .09, seed + 31, 3) + .20 * (cloud(c.P, .8, seed + 35, 2) - .5); at = .64 - .13 * flakes; c.col = c.col * (1 - .16 * upright * band(at - .02, at, off, .008))[:, None]; c.lay(.92 * upright * step(at - .01, at + .012, off), rgb(204, 164, 78) * (.60 + .74 * cloud(c.P, 1.1, seed + 33, 2))[:, None])
        smear = cloud(np.c_[c.t * .35, c.s * 1.3, c.t * 0], .5, seed + 2, 3); crack = cells(c, 7.5, seed + 4, .15, np.c_[c.t, c.s * 1.3])[0] * step(.58, .68, cloud(c.P, .09, seed + 6, 2)); c.col = c.col * (1 + .16 * (smear - .5) - .30 * upright * crack * (1 - m))[:, None]; c.lay(.38 * upright * step(splash, splash * .11, c.z + 3 * (cloud(c.P, .3, seed + 8, 2) - .5)), EARTH * .8)          # the hand that smeared it, cracks, and below what the rain has splashed up
        if coarse: c.col = c.col * (1 + .4 * coarse * (cloud(c.P, .7, seed + 21, 2) - .5))[:, None]; c.lay(.32 * coarse * upright * step(.56, .74, cloud(c.P, .42, seed + 23, 3) + .10 * step(11, 1, c.z)), OCHRE * .95); c.lay(.75 * coarse * step(.72, .50, c.edge + 1.4 * cloud(c.P, .5, seed + 25, 2)), brick * .82)
        if top is not None: streaks(c, top, amount, base * .55, 7, seed)
        c.col = c.col * (1 + (gain - 1) * step(.8, .4, np.abs(c.N[:, 2])))[:, None]
    return paint
def sign(c):
    """The army's colour on a house: brighter where it stands upright, as the clay beside it is, and a little warmer, as the original's is in the sun; and soot takes only half of it: whose house it is, one has to see also when it burns."""
    army(c); c.col = c.col * (1 + np.outer(step(.8, .4, np.abs(c.N[:, 2])), (.34, .19, .14))); c.bare = c.all * .45; c.lies -= .55          # a little snow only, or nobody knows it in winter
def packed(base=TARRED, seed=5, burnt=0.):
    """A roof of beaten earth. burnt: so much less dust and snow lie on it, or its soot is as pale as the desert. It is calm, a little paler where feet go, with patches that were smeared on later, and the seams of what lies below."""
    def paint(c):
        c.lay(c.all, base, .95); blotch(c, 1.11, .86, .07, seed); n = cloud(c.P, .16, seed + 4, 2); m = step(.60, .615, n); c.col = c.col * (1 + .09 * m - .12 * band(.585, .602, n, .008) + .10 * (cloud(c.P, .7, seed + 6, 2) - .5))[:, None]; joints(c, (11, c.x + .4 * np.sin(c.y * .5), 3), dark=.14, wide=.22); c.lies -= burnt * (.4 + .6 * step(.40, .58, cloud(c.P, .1, seed + 9, 3)))
        if burnt: way = np.c_[(c.x + .8 * c.y) * .035, (c.y - .8 * c.x) * .30, c.x * 0]; c.lay(.85 * burnt * step(.50, .64, cloud(way, 1., seed + 3, 3)), ASH * .8)          # streaks of soot, the way the wind blew
    return paint
def cells(c, size=6., seed=2, wide=.28, at=None):
    """Flat stones of any shape, or the cracks of dry clay. at: places (u, v) on the surface, where they are not those on the ground. Out: how near each point is to a joint (1: in it), and a number of its own for each stone, 0 to 1"""
    q = (np.c_[c.x, c.y] if at is None else at) / size; i = np.floor(q); best = np.full((2, len(q)), 9.); who = np.zeros(len(q)); to = np.zeros((2, len(q), 2)); hash_ = lambda j, k: men.noise(np.c_[j, j[:, 0] * 0] * 1., 1.73, seed + k)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            j = i + (dx, dy); p = j + .5 + .8 * (np.c_[hash_(j, 0), hash_(j, 5)] - .5) * 1.3; d = np.linalg.norm(q - p, axis=1); new = d < best[0]; second = ~new & (d < best[1])
            best[1] = np.where(new, best[0], np.where(second, d, best[1])); to[1] = np.where(new[:, None], to[0], np.where(second[:, None], p, to[1])); best[0] = np.where(new, d, best[0]); to[0] = np.where(new[:, None], p, to[0]); who = np.where(new, hash_(j, 9), who)
    gap = ((best[1] ** 2 - best[0] ** 2) / np.maximum(2 * np.linalg.norm(to[1] - to[0], axis=1), 1e-6)) * size; return np.exp(-(gap / wide) ** 2), who
def flags(c, mask=1., size=6.5, stone=STONE, seed=2, dark=.24):
    """Flat stones laid into the earth where mask is 1; here and there sand lies over them."""
    joint, who = cells(c, size, seed); m = mask * step(.34, .5, cloud(c.P, .07, seed + 3, 2) + .25 * np.asarray(mask) - .05); held = c.col.copy(); new = stone * (.93 + .14 * who)[:, None] * (1 - dark * joint)[:, None]; c.col = held * (1 - m)[:, None] + new * np.reshape(m, (-1, 1))
def paved(c, mask=1., size=(8.5, 5.2), stone=STONE, seed=5, left=.62):
    """A drive of large slabs in rows along X: worn, cracked, some gone, with sand over them. left: how many of them one still sees."""
    chance = lambda *q: chances(seed, *q); wob = .5 * (cloud(c.P, .13, seed, 2) - .5); r = c.y / size[1] + wob; i = np.floor(r); q = c.x / size[0] * (.8 + .5 * chance(i)) + 9.7 * chance(i + 40) + wob; j = np.floor(q)
    who = chance(i, j); e = np.minimum(np.minimum(r - i, 1 - r + i) * size[1], np.minimum(q - j, 1 - q + j) * size[0]) - .9 * np.maximum(cloud(c.P, .5, seed + 4, 2) - .45, 0); there = np.asarray(mask) * step(.02, .12, left - chance(j + 17, i) + .5 * (cloud(c.P, .06, seed + 6, 2) - .5)) * step(.05, .3, e) * step(.70, .56, cloud(c.P, .16, seed + 7, 3))
    crack = cells(c, 4.6, seed + 9, .13)[0] * (chance(i + 7, j) > .45); c.col = c.col * (1 - .30 * np.asarray(mask) * np.exp(-(np.minimum(e, 0) / .45) ** 2) * (e < .06))[:, None]; c.lay(there * .9, (stone * (.80 + .42 * who)[:, None]) * (1 - .34 * crack - .16 * np.exp(-((e - .35) / .3) ** 2) + .25 * (cloud(c.P, .8, seed + 8, 2) - .5))[:, None])
def stripes(a, way, wide=2.6, one=CREAM, two=BURNT, seed=6):
    """Cloth in stripes across the way (x, y) from a: cream and burnt orange, with a narrow brown line beside each, bleached by the sun."""
    way = unit(V(*way[:2]))
    def paint(c):
        t = (c.L[:, :2] - V(*a[:2])) @ way / wide / 2 % 1; c.lay(c.all, one, .95); c.lay(band(.06, .44, t, .03), two); c.lay(band(.50, .55, t, .02) + band(.95, 1., t, .02), rgb(120, 78, 48)); blotch(c, 1.08, .92, .15, seed)
    return paint
def drift(c, much=.8, seed=2, size=.17, free=0.):
    """Snow on a roof that slopes: in soft round patches with the roof between them. The rule of the toolbox alone gives one hard white field, whose gaps are torn along the waves. free: what stays bare (a sign), 0 to 1 for each point."""
    c.lies += much * (.16 + .84 * step(.47, .60, cloud(c.P * V(1, 1, 0), size, seed, 3))) - .72 - np.asarray(free)
def sheet(base, a, slope, seed=1, rust=.5, mark=None, wave=None):
    """One corrugated sheet; a: a point of its lower edge; slope: the way up it. Rust comes from its edges and runs down. wave: (the way across, a place on a crest, how wide a wave is): the furrows are painted dark, since in a match the sun often falls along them, and then no shade shows them."""
    slope = unit(V(*slope))
    def paint(c):
        c.lay(c.all, base, .7); v = (c.L - V(*a)) @ slope; n = cloud(c.L * V(1, 1, .3), .22, seed, 3); c.lay(rust * step(.50, .70, n + .22 * np.exp(-np.maximum(v, 0) / 1.6)), RUSTY * .95); blotch(c, 1.06, .93, .12, seed); deep = .5 - .5 * np.cos(2 * np.pi * ((c.L - wave[1]) @ wave[0]) / wave[2]) if wave else c.all * 0
        c.col = c.col * (1.08 - .46 * deep ** 1.4)[:, None]; on = mark(c) if mark else c.all * 0; c.col = c.col * (1 - .14 * on * deep)[:, None]; drift(c, .8, seed, free=.8 * on)
    return paint
def burnt_tiles(base, a, slope, seed=1, rust=.5, mark=None, wave=None, long=2.9):
    """Round tiles of burnt clay in rows that run down the slope, each of another red, brown or ochre, with dark furrows between the rows. For `tin(paint=burnt_tiles, lap=0)`, where a wave is a row."""
    slope = unit(V(*slope))
    def paint(c):
        q = ((c.L - wave[1]) @ wave[0]) / wave[2]; row = np.round(q); f = np.abs(q - row) * 2; chance = lambda *k: chances(4, *k); t = ((c.L - wave[1]) @ slope) / long + chance(row); n = np.floor(t); g = t - n
        k = np.clip(.12 + .62 * chance(row, n) + .75 * (cloud(c.L * V(1, 1, 0), .11, 5, 2) - .36), 0, .999) * 4; i = k.astype(int); c.lay(c.all, mix(TILES[i], TILES[i + 1], k - i), .85); c.col = c.col * ((1.14 - .74 * step(.40, 1., f)) * (1 - .42 * np.exp(-((1 - g) * long / .45) ** 2) + .10 * band(0, .14, g, .05)))[:, None]; mark and mark(c); drift(c, .85, 5)
    return paint
def iron_scrolls(u, v, wide, high, gap=1.5, thick=.13):
    """A wrought grille in a field of wide by high, its middle at 0: how much iron is at each place: a frame, crossed bars, a row of rings, and a flower in the middle."""
    far = lambda q, g: np.abs((q + g / 2) % g - g / 2); d = np.minimum(far(u + v, gap), far(u - v, gap)) / 1.41; ring = np.abs(np.hypot(far(u, gap * 2), np.abs(v) - high * .5 + .55) - .42); q, a = np.hypot(u, v), np.arctan2(v, u); flower = np.abs(q - 1.05 * np.abs(np.cos(2 * a)) ** .6 - .12); d = np.where(q < 1.5, np.minimum(flower, np.abs(q - 1.42)), np.minimum(d, ring))
    return np.maximum(step(thick * 1.7, thick * .6, d), step(.34, .24, np.minimum(wide / 2 - np.abs(u), high / 2 - np.abs(v))))

def rocket_mark(u, v, grow=0., wide=.95, fin=2.1, soft_=.1):
    """A rocket from the side, 10 units long, its middle at 0: how much of each place (u along, v up) lies on it. Pictures stand for words: nothing is written anywhere. grow: so much larger on all sides, for what lies round it; wide, fin: half of its body and how far its fins reach, both larger where it has to be known from afar."""
    u = u * 5 / (5 + grow); body = np.where((u > -4.4) & (u <= 1.6), wide, np.where(u > 1.6, wide * np.sqrt(np.clip((5 - u) / 3.4, 0, 1)), 0)); fins = np.where((u < -2.2) & (u > -5), np.minimum((-2.2 - u) * fin / 1.83, fin), 0); on = step(soft_, -soft_, np.abs(v) - np.maximum(body, fins) - grow) * (np.abs(u) < 5)
    return on if grow else on * (1 - .8 * band(1.5, 1.9, u, .05)) * (1 - .8 * ((u < -4.3) & (np.abs(v) < wide)))
def tank_mark(u, v):
    """A tank from the side, 10 units long"""
    hull = step(.1, -.1, np.maximum(np.abs(v + .3) - .7, np.abs(u) - 4.2 + .6 * (v + .3))); run = step(.1, -.1, np.maximum(np.abs(v + 1.35) - .65, np.abs(u) - 4.1 + .5 * np.abs(v + 1.35))) * (1 - .55 * step(.5, .35, np.hypot((u + .8) % 1.6 - .8, v + 1.35))); tower = step(.1, -.1, np.maximum(np.abs(v - .95) - .6, np.abs(u + .6) - 1.9 + .5 * (v - .95))); gun = step(.08, -.08, np.maximum(np.abs(v - 1) - .2, np.abs(u - 2.8) - 2.2)); return np.clip(np.max([hull, run, tower, gun], 0), 0, 1)
def plain_box(b, x, y, z, paint=None, at=None, **k):
    """A box for what is small or thin: its edges are not cut off and it has no underside, so 10 triangles in place of 44. Its edges are light all the same. As with `box`, paint has its middle at 0."""
    m = V(sum(x), sum(y), sum(z)) / 2; (x0, x1), (y0, y1), (z0, z1) = (V(*w) - k_ for w, k_ in zip((x, y, z), m)); at = [M @ put(m) for M in at or [np.eye(4)]]; q = lambda *p: np.array(p, float); b.add([face(q((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), up_), face(q((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)), V(0, -1., 0)), face(q((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)), V(1., 0, 0)), face(q((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)), V(0, 1., 0)), face(q((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)), V(-1., 0, 0))], paint, at, **k)
def board(b, at, turn, wide, high, mark, pitch=8., frame=TIMBER):
    """A sign, its foot in the middle at `at`, which looks turn degrees to the left and leans back a little. mark: f(u, v), what is painted on it."""
    M = put(at, turned(('y', -pitch), ('z', turn)))
    def paint(c): c.lay(c.all, CREAM * .98, .85); blotch(c, 1.04, .92, .25, 4); front = c.LN[:, 0] > .5; e = np.minimum(wide / 2 - np.abs(c.b), high / 2 - np.abs(c.c)); c.lay(front * .9 * mark(c.b * 10 / (wide - 1.6), c.c * 10 / (wide - 1.6)), rgb(74, 58, 44)); c.lay(np.maximum(step(.5, .4, e), 1 - front), frame)
    plain_box(b, (-.3, .3), (-wide / 2, wide / 2), (0, high), paint, [M], fine=1.3)


# ---------------------------------------------------------------- the file
def lighter_pictures(quality=84):
    """For a building that would be larger than 700 KB, one that is broken and fortified at once: its pictures of colour are written with this quality in place of 88 (a sixth less). It holds for all that this run of make.py writes."""
    write = toolbox.men.webp; toolbox.men.webp = lambda a, q=90: write(a, min(q, quality))


# ---------------------------------------------------------------- clay
def rounded(path, r=1.5, gap=4., closed=True, bites=()):
    """A path with its corners made round, and points all along it, closer where it is broken."""
    P = flatly(path); n = len(P); q = []
    for i in range(n):
        if closed or 0 < i < n - 1:
            m = P[i]; u, v = P[i - 1] - m, P[(i + 1) % n] - m; lu, lv = np.linalg.norm(u), np.linalg.norm(v); k = min(r, .45 * lu, .45 * lv); s, t = m + u / lu * k, m + v / lv * k; q += [s * (1 - w) ** 2 + 2 * w * (1 - w) * m + w * w * t for w in (0, .33, .67, 1)]
        else: q.append(P[i])
    out = []
    for a, e in zip(q, q[1:] + (q[:1] if closed else [])):
        l = np.linalg.norm(e - a); d = np.linspace(0, l, max(1, math.ceil(l / gap - .2)), endpoint=False); fine = np.arange(0, l - .6, 1.6); near = np.any([np.linalg.norm(a + (e - a) * (fine / max(l, 1e-9))[:, None] - g[:2], axis=1) < g[2] * 1.15 for g in bites], 0) if bites and l > 2 else np.zeros(len(fine), bool)
        if near.any(): far = np.r_[True, [np.abs(fine[near] - x).min() > 1 for x in d[1:]]].astype(bool); d = np.unique(np.r_[d[far], fine[near]])
        out += [a + (e - a) * x / max(l, 1e-9) for x in d]
    return np.array(out if closed else out + [q[-1]])
def lit(side, at, wide, low, high, panes=(2, 2), **k):
    """A small window behind which an oil lamp burns by night: bright, as the game's are, its bars too, so that one sees from afar that somebody lives here."""
    return opening(side, at, wide, low, high, fill=lambda c, u, v: (glass(c, u, v, wide, high - low, panes, True, rgb(255, 228, 128)), np.clip(c.glow * 1.25, rgb(255, 222, 130) * .62, 1, out=c.glow)), **{'deep': .2, 'frame': .55, **k})          # shallow: from where one plays a front is seen so much from the side that a deep window shows nothing but its own thickness
def shining(paint, most=7.):
    """For `walls(trim=..)`: the frames of windows, up to so high, take some of the light that stands in them by night."""
    def trim(c): paint(c); np.multiply(c.col, 1.1, out=c.col); c.glow = c.glow + LIGHT_ * (.34 if np.ptp(c.b) < most else 0)
    return trim
def worn(b, path, z, thick=2.6, lean=0., top=.45, foot=0., closed=True, bites=(), wave=.3, gap=7., r=.8, paint=None, low=None, seed=1, sky=0., **k):
    """A wall along a path, its outer side to the right of whoever walks along it. z: (from, to). lean: how far it comes in above; top: how round its upper edges are; foot: how far it is wider at the bottom; wave: how uneven its height is; r: how round its corners are seen from above; low: where its inner side begins;
    bites: (x, y, radius, height) where it is broken down to that height, and rough there.
    sky: its outer side takes the light as if it looked so far up (.6: half way). The army's colour on an upright face is brown in the sun of a match, where the original's shines, and no paint is brighter than white."""
    z0, z1 = z; q = rounded(path, r, gap, closed, bites); d = unit(np.roll(q, -1, 0) - np.roll(q, 1, 0)) if closed else unit(np.gradient(q, axis=0)); o = np.c_[d[:, 1], -d[:, 0]]; Q = np.c_[q, q[:, :1] * 0]; h = z1 + wave * (2 * cloud(Q, .13, seed, 2) - 1.2); g = np.random.default_rng(seed); coat = b.painter(paint); left = h * 1
    for x, y, rad, least in bites: w = np.linalg.norm(q - (x, y), axis=1) / rad; left = np.minimum(left, least + (z1 - least) * step(.35, 1.05, w)); h = np.where(w < 1.05, np.minimum(h, np.maximum(least + (z1 - least) * step(.35, 1.05, w) + g.uniform(-.14, .14, len(q)) * (z1 - least), z0 + .3)), h)
    if bites: cut = h < z1 - 1.2; h = np.where(cut, np.maximum(np.round(h / 1.5) * 1.5 + g.uniform(-.25, .25, len(q)), z0 + .3), h)
    near = bites and np.nonzero(h < z1 - 1.2)[0]; i = 0
    while bites and i < len(near) - 1:                                   # it breaks in steps: every second point comes close to the next one, and both before it are as high
        a, m, e = near[i], near[i] + 1, near[i] + 2
        if near[i + 1] == m and e < len(q) and np.linalg.norm(q[e] - q[a]) < 4: q[m] = q[e] + (q[a] - q[e]) * .03; h[m] = h[a]; i += 2
        else: i += 1
    t = wave * .5 * (cloud(Q, .09, seed + 3, 2) - .5); c = np.minimum(np.where(h < z1 - 1.2, .25, top), np.maximum(h - z0, .2) * .4); low = np.full(len(q), z0) if low is None else np.minimum(low, h - c - .05); full = [(-foot, np.full(len(q), z0), (1, 0))] + ([(0, np.minimum(z0 + foot * 2.5, h - c * 1.5), (1, .25))] if foot else [])
    full += [(lean + t, h - c, (1, 0)), (lean + t + c, h, (0, 1)), (thick - c, h, (0, 1)), (np.full(len(q), thick), h - c, (-1, 0)), (np.full(len(q), thick), low, (-1, 0))]; turn = np.r_[np.arange(len(q)), 0] if closed else np.arange(len(q))
    at = np.stack([np.c_[q - o * np.reshape(np.broadcast_to(w, len(q)), (-1, 1)), y] for w, y, _ in full]); no = np.stack([unit(np.c_[o * n[0], np.full(len(q), float(n[1]))]) for *_, n in full]); j = len(full) - 5; no[:j + 1] = unit(no[:j + 1] + up_ * sky)
    def skin(c):
        coat(c)
        if bites:                                                        # round the break one sees its bricks
            on = np.nonzero(np.any([np.hypot(c.x - x, c.y - y) < rad * 1.25 for x, y, rad, _ in bites], 0))[0]; deep = np.full(len(c.x), 99.)
            for part in np.array_split(on, max(1, len(on) // 20000)): far = np.linalg.norm(np.c_[c.x, c.y][part][:, None] - q[None], axis=-1); deep[part] = np.min(np.where(h[None] < z1 - 1.2, np.maximum(h[None] - c.z[part][:, None], 0) + .8 * np.maximum(far - thick, 0), 99.), 1)
            m = step(.3, -.3, deep - .6 - 2.4 * step(.25, .75, cloud(c.P, .32, seed + 9, 3))); c.col = mix(c.col, brickwork(c, c.t, c.z) * (1 + .3 * step(.8, .4, np.abs(c.N[:, 2])))[:, None], m); c.edge = np.where(deep < 1.2, 9., c.edge)
    sheets = [grid(at[:j + 3][:, turn], no[:j + 3][:, turn], ((j,), ())), grid(at[j + 2:][:, turn], no[j + 2:][:, turn], ((0,), ()))]; gone = (left < z0 + .8)[turn]          # where nothing is left of it, no strip hangs in the air
    if bites:
        for sh in sheets: sh.tri = sh.tri[~gone[sh.tri % len(turn)].all(1)]
    b.add(sheets, skin, **k)
    if not closed: [b.add([face(at[::s, i], V(*(d[i] * s), 0))], coat, **k) for i, s in ((0, -1), (-1, 1))]
COURSE, LONG_ = 1.7, 3.2                                                 # how high and how long a brick of clay is
def brickwork(c, t, z, seed=5):
    """Bricks laid in rows, each of another clay, with dark joints: what a wall shows where it is broken. t, z: along the wall, and up."""
    row = np.floor(z / COURSE); q = t / LONG_ + .5 * (row % 2); who = chances(seed, np.floor(q), row); e = np.minimum(np.minimum(q % 1, 1 - q % 1) * LONG_, np.minimum(z / COURSE % 1, 1 - z / COURSE % 1) * COURSE); return mix(rgb(140, 92, 62), rgb(206, 156, 100), who) * (1 - .55 * step(.34, .10, e) + .22 * (cloud(c.P, 1.1, seed, 2) - .5))[:, None]
class Broken(toolbox.Outline):
    """The line of a wall that breaks as walls of brick do: in steps, each a brick long or half of one, and a row high."""
    def __init__(o, *a):
        super().__init__(*a); half = LONG_ / 2; o.cells = []
        for i in range(o.n):
            t0 = o.P[i] @ o.d[i]; j = np.arange(math.floor((t0 + .01) / half), math.ceil((t0 + o.long[i] - .01) / half)); left = np.full(len(j), float(o.z1)); going = np.ones(len(j), bool)
            for k in range(math.floor(o.z0 / COURSE), math.ceil(o.z1 / COURSE)):
                m = np.floor((j + k % 2) / 2); mid = (m * 2 + 1 - k % 2) * half; p = o.P[i] + o.d[i] * np.clip(mid - t0, 0, o.long[i])[:, None]; there = np.full(len(j), 99.); luck = (chances(o.seed + 40 + i, m, m * 0 + k) - .5) * 2.6
                for x, y, r, least in o.bites: q = np.linalg.norm(p - (x, y), axis=1) / r; there = np.where(q < 1, np.minimum(there, least + (o.z1 - least) * step(.3, 1, q) + luck), there)
                gone = going & (there < k * COURSE + .6 * COURSE); left[gone] = max(k * COURSE, o.z0 + .4); going &= ~gone
            o.cells.append([t0, j, left])
        for i in range(o.n - (not o.closed)): a, e = o.cells[i][2], o.cells[(i + 1) % o.n][2]; a[-1] = e[0] = min(a[-1], e[0])          # at a corner both sides are as high
    def top(o, i, u): t0, j, left = o.cells[i]; return left[np.clip(np.floor((t0 + np.atleast_1d(u)) / (LONG_ / 2)).astype(int) - j[0], 0, len(j) - 1)]
    def columns(o, i, a, b):
        t0, j, left = o.cells[i]; cut = np.nonzero(np.diff(left))[0]; at = j[cut + 1] * LONG_ / 2 - t0; on = (at > a + .15) & (at < o.long[i] - b - .15); u = np.r_[a, np.ravel([(x - .03, x + .03) for x in at[on]]), o.long[i] - b]; return u, o.top(i, u)
    def below(o, xy, z):
        """How far these places lie below what is left of the wall, or beside it; and where they are along it"""
        near, deep, run = np.full(len(z), 1e9), np.full(len(z), 99.), np.zeros(len(z))
        for i in range(o.n):
            u = (xy - o.P[i]) @ o.d[i]; far = np.hypot((xy - o.P[i]) @ o.inn[i], u - np.clip(u, 0, o.long[i])); new = far < near; u = np.clip(u, .05, o.long[i] - .05); k = np.full(len(z), 99.)
            for du in (0, -1.1, 1.1, -2.4, 2.4): h = o.top(i, np.clip(u + du, .05, o.long[i] - .05)); k = np.minimum(k, np.where(h < o.z1 - .1, np.maximum(h - z, 0) + .9 * abs(du), 99.))
            near, deep, run = np.where(new, far, near), np.where(new, k, deep), np.where(new, u + o.P[i] @ o.d[i], run)
        return deep, run
def clay_walls(b, path, z, thick=1.2, openings=(), bites=(), closed=True, lean=0., paint=None, inside=None, seed=1, bare=3.6, **k):
    """`Building.walls`, which breaks in steps of bricks where it is bitten; round the break the plaster has come off, up to `bare` units wide."""
    if not bites: return b.walls(path, z, thick, openings, closed=closed, lean=lean, paint=paint, inside=inside, seed=seed, **k)
    o = Broken(path, z, closed, lean, bites, seed)
    def torn(coat):
        def skin(c): coat(c); deep, run = o.below(np.c_[c.x, c.y], c.z); m = step(.3, -.3, deep - .7 - bare * step(.25, .75, cloud(c.P, .32, seed + 9, 3))); c.col = mix(c.col, brickwork(c, run, c.z - .05) * (1 + .3 * step(.8, .4, np.abs(c.N[:, 2])))[:, None], m); c.edge = np.where(deep < 1.5, 9., c.edge)
        return skin
    coat = torn(b.painter(paint)); held = toolbox.Outline; toolbox.Outline = lambda *a: o
    try: b.walls(path, z, thick, openings, bites, closed, lean, paint=coat, inside=torn(inside) if inside is not None else coat, seed=seed, **k)
    finally: toolbox.Outline = held
    upper = b.pieces[-2].sheets[-1]; n = len(upper.at) // 3; at = upper.at.reshape(3, n, 3); rise = [m for m in range(n - 1) if np.linalg.norm(at[1, m + 1, :2] - at[1, m, :2]) < .2 and abs(at[1, m + 1, 2] - at[1, m, 2]) > .3]          # where it steps down, the end of a brick looks along the wall, not up
    for m in rise: way = unit((at[1, m + 1] - at[1, m]) * (1, 1, 0)) * np.sign(at[1, m, 2] - at[1, m + 1, 2]); mine = (upper.tri % n >= m).all(1) & (upper.tri % n <= m + 1).all(1); old = np.unique(upper.tri[mine]); upper.tri[mine] = np.searchsorted(old, upper.tri[mine]) + len(upper.at); upper.at, upper.flat, upper.normal = np.r_[upper.at, upper.at[old]], np.r_[upper.flat, upper.flat[old]], np.r_[upper.normal, np.broadcast_to(way, (len(old), 3))]
def clay_dome(b, at, r, high=None, paint=None, knob=True, **k):
    b.round([(-.2, r + .8), (.9, r + .7), (1.3, r + .1), (1.3, 0)], put(at, UP), paint, 24, w=.25); b.dome((at[0], at[1], at[2] + 1), r, high, paint, **k)
    if knob: z = at[2] + 1 + (high or r); b.round([(-.3, .7), (.4, .5), (.9, .8), (1.5, .55), (2.4, 0)], put((*at[:2], z), UP), IRON * 1.3, 10, w=0, fine=.6)
def pillar(b, at, high, r, rings=((.33, 1.5), (.74, 1.5)), paint=None, head=None, cols=8, cap=1.05, lean=None):
    """Narrower above, with a head that widens, and rings of the army's colour: (height as a share of all, how wide)."""
    M = put(at, turned(('z', 22.5)) @ UP if lean is None else lean @ UP); b.round([(-2, r * 1.06), (high * .86, r * .68)], M, paint, cols, w=.25); b.round([(high * .84, r * .68), (high * .94, r * cap), (high, r * cap), (high, 0)], M, head if head is not None else paint, cols, w=.25)
    for h, wide in rings: q = r * (1.06 - .38 * h / .86); b.round([(h * high - wide / 2, q), (h * high - wide / 2 + .1, q + .3), (h * high + wide / 2 - .1, q + .25), (h * high + wide / 2, q - .1)], M, sign, cols, w=.05)
def beams(b, a, e, gap=4., r=.6, long=1.5, paint=None):
    """From a to e (x, y, z) along a wall whose outer side lies to the right."""
    a, e = V(*a), V(*e); d = unit(e - a); o = V(d[1], -d[0], 0); n = max(1, int(np.linalg.norm(e - a) / gap)); places = [along(p - o * .5, p + o * long) for p in (a + (e - a) * (i + .5) / n for i in range(n))]
    b.share(lathe([(0, r), (long + .5, r), (long + .5, 0)], 7, .12), lambda c: (c.lay(c.all, TIMBER if paint is None else paint), c.lay(step(.5, .8, c.LN[:, 0]), TIMBER * 1.35)), places, fine=.6)


# ---------------------------------------------------------------- sheet and cloth
def tin(b, corners, cols, rows=2, colours=(ZINC, FADED, RUSTY, ZINC * .94, FADED * .95), pitch=2., deep=.1, seed=1, gone=(), moved={}, lap=.7, rust=.5, lip=.3, sag=None, mark=None, paint=sheet, **k):
    """corners: lower left, lower right, upper right, upper left, as one looks up the slope, each (x, y, z). Its waves are flat, or they would throw shade on each other, and the light falls on them as on deeper ones. gone: numbers of sheets that are missing, row by row from below; moved: {number: matrix about the middle of that sheet}. sag: f(x, y) -> how far it has given way. mark: f(c), painted over all of them; c.L is the place on the roof as it was when it was whole. What it gives back, 0 to 1, is a sign on which no snow stays.
    paint: `sheet`, or `burnt_tiles` with lap=0."""
    A, B_, C_, D = (V(*q) for q in corners); g = np.random.default_rng(seed); n = -1
    for r in range(rows):
        for i in range(cols):
            n += 1; tilt, high, colour = g.uniform(-.25, .25, 2), .12 + .13 * r + .09 * (i % 2), colours[int(g.integers(len(colours)))]
            if n in gone: continue
            u0, u1, v0, v1 = i / cols, (i + 1) / cols, r / rows, (r + 1) / rows; side, way = B_ - A, D - A; l, w = np.linalg.norm(side), np.linalg.norm(way); u1 += lap * .5 / l; v0 -= (lap / w if r else 0); waves = max(2, round((u1 - u0) * l / pitch)); s = np.linspace(0, 1, waves * 4 + 1)
            at = lambda u, v: (A * (1 - u) + B_ * u) * (1 - v) + (D * (1 - u) + C_ * u) * v; up = unit(np.cross(side, way)); deeper = np.linspace(0, 1, 2 if sag is None else 5); wave_ = np.cos(s * waves * 2 * np.pi)[None, :, None] * deep
            net = np.stack([at((u0 + (u1 - u0) * s)[:, None], v0 + (v1 - v0) * v) + unit(way) * (tilt[0] * (1 - v) + tilt[1] * v) for v in deeper]) + up * (high + wave_); sn = np.sin(s * waves * 2 * np.pi)[None, :, None] * .17 * waves * 2 * np.pi / ((u1 - u0) * l); no = np.broadcast_to(unit(up + unit(side) * sn * .45), net.shape)
            if sag is not None: net = net - up_ * sag(net[..., 0], net[..., 1])[..., None]; no = sheet_up(net)[0].normal.reshape(net.shape)
            M = np.eye(4)
            if n in moved: mid = net.mean((0, 1)); M = put(mid) @ moved[n] @ put(-mid)
            low = net[0]; out = -unit(way); b.add([grid(net, no), grid(np.stack([low, low - up * lip]), np.broadcast_to(out, (2, len(s), 3)))], paint(colour, low.mean(0), way, seed + n, rust, mark, (unit(side), A + side * u0, (u1 - u0) * l / waves)), M, **{'fine': .8, **k})
def cloth_net(b, net, paint, hem, scallop):
    """A cloth seen from above, and its hem along the first row of the net."""
    top = sheet_up(net)[0]; low = net[0]; out = unit((low - net[1]) * (1, 1, 0)); n = len(low); drop = hem * (1 - .45 * (np.arange(n) % 2 if scallop else 0))
    b.add([top, grid(np.stack([low, low + out * .12 - up_ * np.broadcast_to(drop, n)[:, None]]), np.stack([out, out]))], paint, fine=.9); return top
def awning(b, a, e, out, drop, paint=None, poles=4, belly=.5, sag=.9, hem=1.3, cols=18, rows=5, bones=None, pole=.33, ground=0., wood=TIMBER, posts=True):
    """From the line a to e on a wall, seen from outside from left to right, out by (x, y) and down by `drop` to poles. It hangs through between them. bones: {name: place}, the game's bones one behind the other away from the wall, which wave it."""
    a, e, o = V(*a), V(*e), V(*out, 0); u, v = np.linspace(0, 1, cols + 1), np.linspace(1, 0, rows); net = np.stack([a + (e - a) * u[:, None] + o * w - up_ * (drop * w ** .85 + belly * 4 * w * (1 - w) + sag * w * np.sin(np.pi * u * (poles - 1))[:, None] ** 2) for w in v]); coat = paint if paint is not None else stripes(a, e - a); held = b.part
    if bones:
        names = list(bones); rest = np.array([bones[q] for q in names], float); far = (rest - a) @ unit(o); b.on(names[0]); low = net[0]; hem_ = np.stack([low, low + unit(o) * .12 - up_ * hem * (1 - .45 * (np.arange(cols + 1) % 2))[:, None]]); both = [sheet_up(net)[0], grid(hem_, np.broadcast_to(unit(o), hem_.shape))]; both += [Sheet(q.at, -q.normal, q.flat, q.tri, q.edge) for q in both]          # seen from below too, when the wind lifts it
        hold = lambda P: np.stack([np.interp((P.reshape(-1, 3) - a) @ unit(o), (far + np.r_[far[1:], far[-1] + 3]) / 2, np.eye(len(names))[i]) for i in range(len(names))], -1); b.add(both, coat, fine=.9); b.cloths.append((names, rest, [(s, hold(q)) for s, q in zip(both, (net, hem_) * 2)])); b.without += names[1:]; b.on(held)
    else: cloth_net(b, net, coat, hem, True)
    if posts: places = [a + (e - a) * (i / (poles - 1)) * .97 + (e - a) * .015 + o * .96 - up_ * (drop - .1) for i in range(poles)]; b.rods([(V(p[0], p[1], ground - .5), p) for p in places], pole, wood, 6)
def tent(b, a, e, wide, high, bays=3, sag=1., paint=None, hem=1.1, per=4, rafters=True, wood=TIMBER, over=.9):
    """Cloth over a ridge from a to e, (x, y, z), down to both sides by `high`, `wide` in all. bays: so many times it hangs through."""
    a, e = V(*a), V(*e); d = unit(e - a); o = V(d[1], -d[0], 0); u = np.linspace(0, 1, bays * per + 1); dip = np.sin(np.pi * u * bays)[:, None] ** 2
    for s in (1, -1): cloth_net(b, np.stack([a + (e - a) * u[:, None] + o * s * wide / 2 * w - up_ * (high * w + sag * dip * (.35 + .65 * w) + .9 * w * (1 - w)) for w in (1, .66, .33, 0)]), paint, hem, False)
    ends = [a - d * over, e + d * over]; b.rod(*ends, .4, wood, 6)
    if rafters: b.rods([(p + up_ * .15, p + o * s * (wide / 2 + .5) - up_ * (high + .1)) for p in (a + (e - a) * i / bays for i in range(bays + 1)) for s in (1, -1)], .28, wood, 5)


# ---------------------------------------------------------------- what makes a house a fort
def boarded(side, at, wide, low, high, **k):
    """A window nailed up with planks, between which a little light comes out by night."""
    def fill(c, u, v):
        h = high - low; w = v + .12 * (u - wide / 2) * np.where(np.floor(v / h * 3) % 2 > .5, 1, -1); f = w / h * 3 % 1; gap = step(.10, .05, np.minimum(f, 1 - f)); c.lay(c.all, TIMBER * 1.25 * (.9 + .2 * men.noise(np.c_[np.floor(w / h * 3), u * 0, u * 0] * 1., 1.7, side))[:, None]); c.lay(gap, DARK * .6); c.glow = c.glow + LIGHT_ * (.8 * gap)[:, None]
    return opening(side, at, wide, low, high, fill=fill, **{'deep': .3, 'frame': .5, **k})
def nailed(b, path, z, openings, lean=0., closed=True, bites=(), most=5., colour=TIMBER * 1.5):
    """Planks nailed crosswise over all windows (openings up to `most` wide) of walls that are made with the same words. They stand out, so one sees from afar that nobody gets in."""
    o = toolbox.Outline(path, z, closed, lean, bites, 1); places = {}
    for i, q in enumerate(q for q in openings if q.wide <= most and (o.top(q.side, np.array([q.at])) > q.high + .5).all()):
        M = o.frame(q.side) @ put((q.at, ((q.low + q.high) / 2 - z[0]) * o.slope, .1)); w, h = q.wide, q.high - q.low
        for k, (up, turn, out) in enumerate(((.30, 7, 0), (-.28, -5, 0), (0, 40 if i % 2 else -40, .32))): places.setdefault(round(w + 1.9 + .9 * (k == 2), 1), []).append(M @ put((0, up * h, out), about('z', turn + 3 * (i % 3 - 1))))
    for long, at in places.items(): n_ = unit(np.array([(0, -1, .25), (0, -.5, 1), (0, .5, 1), (0, 1, .25)])); b.share([grid(np.array([[(x, y, z) for y, z in ((-.65, 0), (-.6, .36), (.6, .36), (.65, 0))] for x in (-long / 2, long / 2)]), np.stack([n_, n_]))], lambda c: (planks(colour, 9)(c), c.lay(step(.45, .25, np.hypot(np.abs(c.a) - np.ptp(c.a) / 2 + .6, c.b)), DARK)), at, fine=1.2)
SACK = rgb(184, 166, 124)
def bag_run(n, rows, high, long, thick, lean, rake, inner, colour, seed=3):
    """A straight run of n bags along X, its outer side to -Y, its foot .7 below 0, since ground is uneven. rake: each row begins so much later than the one below it. Out: (net, its two ends, paint)"""
    whole, top, crest = n * long, rows - 1, high * rows; h = np.arange(2 * n + 1); g = np.random.default_rng(seed); less = lambda r: 1 - rake * r / whole
    def swell(r): w = g.uniform(.8, 1.15, len(h)); w[0] = w[-1] = 1; return np.where((h + r) % 2 == 0, w, 0)
    row = lambda r, t, up, bump=0.: np.stack(np.broadcast_arrays(whole - (whole - h * long / 2) * less(r), -np.asarray(t), up + np.asarray(bump)), -1); w = swell(top)
    net = np.array([row(0, .1, -.7)] + [row(r, -lean * r - .15 + .45 * swell(r), high * (r + .5)) for r in range(rows)] + [row(top, -lean * top - thick * .42, crest + .05, .45 * w)] + ([row(top, -lean * top - thick + .35, crest - .35, .4 * w), row(0, -thick - .2, 0)] if inner else [row(0, -thick - .3, crest - .1)]))
    ends = [face(q if area(q) @ way > 0 else q[::-1], way) for q, way in ((net[:, 0], V(-1., 0, 0)), (net[:, -1], V(1., 0, 0)))]
    def paint(c):
        rise = c.c / high; r = np.clip(np.floor(rise), 0, top); run = (whole - (whole - c.a) / less(np.clip(rise - .5, 0, top))) / long; flat, end = (c.LN[:, 2] > .62) & (rise > rows - .75), np.abs(c.LN[:, 0]) > .9; r = np.where(flat, top, r)
        q = run + r / 2 + .5; who = np.floor(q) % n; u = np.where(end, (lean * r + 1.3 - c.b) / 1.3, (q - np.floor(q) - .5) * 2); v = np.where(flat, (lean * top + thick / 2 - c.b) / (thick / 2 + .1), np.where(r == 0, (rise + .5) / .75 - 1, (rise - r - .5) * 2))
        v = v + np.where(flat, 0, .30 * u * u - .08); far = (np.abs(u) ** 3. + np.abs(v) ** 3.) ** (1 / 3.); gap = step(.78, 1.04, far) * np.where(flat, .72, .62 + .38 * step(.5, -.6, v)); seam = (1 - flat) * band(.66, .74, u, .03)          # its ends hang down, it is darkest below, and sewn up at one end
        tone, hue = chances(seed + 3, who, r), chances(seed + 8, who, r + 30); c.lay(c.all, colour, .95); c.col = c.col * (.56 + .56 * tone)[:, None] * (1 + np.outer(hue - .5, (.10, .02, -.16))) * (1 + .20 * np.exp(-2.2 * (u * u + (v - .3) ** 2)) + np.where(flat, 0, .13 * v))[:, None] * (1 - .84 * gap - .16 * seam)[:, None]; c.bare = c.all * .8
    return soft(net)[0], ends, paint
def bags(b, path, rows, z=0., high=1.42, long=3.2, thick=2.6, lean=.3, closed=False, colour=SACK, seed=0, inner=True, rake=0., **k):
    """Sandbags along a path, its outer side to the right; each row lies half a bag further than the one below it, and `lean` further in. z: a height, or f(x, y) where what they lie on slopes. inner=False: where a wall stands behind them. rake: at its ends each row is so much shorter than the one below it, as with a breastwork that stands free (1.2). seed: of no use any more.
    Small and round with black gaps: a bag much more than three units long is a brick from where one plays. Four triangles a bag; and as every run is put together out of lengths of eight and of five bags, all bags of a building that are laid alike (rows, high, inner) share one small piece of its picture."""
    P = flatly(path); loop = np.allclose(P[0], P[-1]); closed = closed or loop; P = P[:-1] if loop else P; sides = list(zip(P, np.roll(P, -1, 0)))[:None if closed else -1]; ground = z if callable(z) else lambda x, y: z; known = b.__dict__.setdefault('bagged', {})
    def lay(n, slope, M, ends):
        key = (b.part, n, rows, high, long, thick, lean, slope, inner, str(k))
        if key not in known: net, caps, paint = bag_run(n, rows, high, long, thick, lean, slope, inner, colour); known[key] = [caps, paint, None, None]; b.add([net], paint, M, **{'fine': .9, **k}); known[key].append(b.pieces[-1])
        else: known[key][-1].places.append(b.lean @ M)
        for j in ends: known[key][j + 2].places.append(b.lean @ M) if known[key][j + 2] else known[key].__setitem__(j + 2, (b.add([known[key][0][j]], known[key][1], M, **{'fine': .9, **k}), b.pieces[-1])[1])
    for i, (A, E) in enumerate(sides):
        d = unit(E - A); first, last = (closed or i > 0), (closed or i < len(sides) - 1); A, E = A + d * .4 * first, E + d * .25 * last; n = np.linalg.norm(E - A) / long - (8 if rake else 0); _, eights, fives = min((abs(n - 8 * p - 5 * q) + .1 * q, p, q) for p in range(20) for q in range(5) if p + q or rake); parts = [4] * bool(rake) + [8] * eights + [5] * fives + [4] * bool(rake); at = np.r_[0, np.cumsum(parts)] / sum(parts)          # at a corner one run goes through, and the other ends inside it
        for j, (m, t0, t1) in enumerate(zip(parts, at, at[1:])):
            p, q = (A + (E - A) * t for t in (t0, t1)); p, q = V(*p, ground(*p)), V(*q, ground(*q)); M = along(p, q); M[:3, 0] *= np.linalg.norm(q - p) / (m * long); start, stop = j == 0, j == len(parts) - 1
            if rake and stop: M[:3, 0] *= -1; M[:3, 3] = q; lay(m, rake, M, [0])          # the far end is the near one in a mirror
            else: lay(m, rake * start, M, [0] * (start and not first) + [1] * (stop and not rake))
COIL = 24.                                                               # so many units the picture of the coils is wide, and 6 high
def loops(wide=512, high=128, thick=.17, colour=rgb(226, 224, 216)):
    """The picture of coiled barbed wire from the side: large rings thrown over each other, no two alike, and a barb here and there. It takes the place of the wire of fences (`kit.wire`) in a building that has coils and no fence."""
    y, x = np.meshgrid((np.arange(high) + .5) / high * 6, (np.arange(wide) + .5) / wide * COIL, indexing='ij'); near = np.full(x.shape, 9.)
    for i, (at, rx, ry, turn, lift) in enumerate(((.8, 2.7, 2.75, 12, 2.95), (5.2, 2.0, 2.4, -28, 2.6), (8.6, 2.9, 2.7, 24, 3.0), (14.6, 2.2, 2.8, -14, 2.95), (17.2, 2.6, 2.2, 20, 2.35))):
        u = (x - at + COIL / 2) % COIL - COIL / 2; v = y - lift; t = math.radians(turn); u, v = u * math.cos(t) + v * math.sin(t), v * math.cos(t) - u * math.sin(t); q = np.hypot(u / rx, v / ry); near = np.minimum(near, np.abs(q - 1) * q / np.maximum(np.hypot(u / rx ** 2, v / ry ** 2), 1e-6) * .98)
        for a in np.radians(np.arange(4) * 90 + i * 47): near = np.minimum(near, np.hypot(u - rx * math.cos(a), v - ry * math.sin(a)) - .15)
    return np.dstack([np.broadcast_to(colour, (high, wide, 3)) * (.74 + .26 * step(.3, 4, y))[..., None], step(thick * 1.3, thick * .6, near)])
def coils(b, path, z, high=6., wide=3.6, closed=False):
    """Barbed wire: two pictures of it that lean against each other. z: one height, or one for each corner."""
    toolbox.wire = loops; q = flatly(path); q = np.r_[q, q[:1]] if closed else q; h = np.broadcast_to(z, len(q)); run = 0
    for a, e, za, ze in zip(q, q[1:], h, h[1:]):
        d = unit(e - a); o = V(d[1], -d[0], 0); A, E, n = V(*a, za), V(*e, ze), np.linalg.norm(e - a) / COIL; run += .37
        for s in (1, -1): b.wires.append((b.part, np.array([[A + o * s * wide / 2, E + o * s * wide / 2], [A - o * s * wide * .25 + up_ * high, E - o * s * wide * .25 + up_ * high]]), up_, np.array([[(run + s * .19, .01), (run + s * .19 + n, .01)], [(run + s * .19, .99), (run + s * .19 + n, .99)]])))
def hedgehog(b, at, size=3.4, turn=0, paint=RUSTY * .8):
    """Three steel beams that stand crossed, against tanks."""
    for i in range(3): d = V(*(about('z', turn + i * 120)[:2, 0] * .75), .66) * size; p = V(*at) + up_ * size * .62; b.bar(p - d, p + d, [(-.45, -.45), (.45, -.45), (.45, .45), (-.45, .45)], paint, w=.1, fine=.5)


def frosty(c, most=.27, seed=31, free=0.):
    """Ground on which people walk, in winter: a thin grey frost that frays into grains, more of it here than there, and never a closed cover. Snow is closed from .5 on and a frost at .2 to .4 (rust/draw/src/enhance_lain.rs); free: where it may lie thick all the same, 0 to 1"""
    n = .6 * cloud(c.P, .10, seed, 3) + .4 * cloud(c.P, .5, seed + 1, 2); c.most = np.clip(most * np.clip(1 + 3.4 * (n - .5), .1, 1.6) + free, 0, 1)

# ---------------------------------------------------------------- what lies about
def tyres(b, at, n=3, r=2.6, wide=1.5, lean=None, rims=False):
    """A stack of them, or, with lean (a matrix), as one stands or lies. What one sees in the middle is painted."""
    p = [(0, r * .92)] + [(i * wide + w * wide, r * q) for i in range(n) for w, q in ((.5, 1), (1, .93))][:-1] + [(n * wide, r * .86), (n * wide, 0)]
    def skin(c): q = np.hypot(c.b, c.c) / r; top = c.LN[:, 0] > .6; c.lay(c.all, RUBBER * 1.35, .9); c.col = c.col * (1 - .45 * np.exp(-((c.a / wide + .5) % 1 - .5) ** 2 / .012) * ~top + .18 * top * band(.64, .78, q, .05))[:, None]; c.lay(top * step(.56, .52, q), RUSTY if rims else DARK * .5); c.lies -= top * step(.56, .5, q)
    b.round(p, put(at, UP if lean is None else lean), skin, 10, w=.12, fine=.8)
def drums(b, places, colour=RUSTY, r=1.7, high=4.9, open_=False):
    """Oil drums that stand at these places (x, y, z), or lie as the matrices say."""
    def skin(c): q = np.hypot(c.b, c.c); metal(colour, 3, .35)(c); top = (c.a > high - .4) * (c.LN[:, 0] > .5); c.lay(top * step(r - .25, r - .4, q), DARK if open_ else colour * .78); c.col = c.col * (1 + (.16 * sum(band(h - .22, h + .22, c.a, .12) for h in (high * .33, high * .66)) - .2 * sum(band(h - .6, h - .2, c.a, .15) for h in (high * .33, high * .66))) * (1 - top))[:, None]
    b.share(lathe([(0, r), (high, r), (high, 0)], 11, .18), skin, [put(p, UP) if np.shape(p) == (3,) else p for p in places], fine=.8)
def boxes(b, places, size=(5, 4, 4), paint=WOOD):
    """Crates of one size: (x, y, z, degrees)"""
    for x, y, z, t in places: b.crate((x, y, z), size, t, paint, fine=.8)
def long_box(b, a, e, wide=3.6, high=2.6, paint=sign, fillet=TIMBER):
    """A crate for weapons from a to e (x, y, z: the middle of its underside), with battens round it and a lid."""
    M = along(a, e); l = np.linalg.norm(V(*e) - V(*a)); coat = b.painter(paint)
    def skin(c): coat(c); c.col = c.col * (1 - .22 * np.exp(-((c.c + high / 2 - high * .72) / .12) ** 2) * (np.abs(c.LN[:, 2]) < .5) - .12 * np.exp(-((np.abs(c.b) - wide / 6) / .12) ** 2) * (c.LN[:, 2] > .5))[:, None]
    b.box((0, l), (-wide / 2, wide / 2), (0, high), skin, at=[M], w=.25, fine=1.1)
    for x in (l * .14, l * .86): plain_box(b, (x - .45, x + .45), (-wide / 2 - .22, wide / 2 + .22), (-.02, high + .25), fillet, [M], fine=.7)
ASH, CHAR, BROKEN = rgb(44, 40, 36), rgb(60, 54, 48), rgb(150, 104, 72)
def shard(seed=1, n=4, thick=.5):
    """A broken piece of wall, one unit long, in 10 triangles that share their corners: a heap can have many."""
    g = np.random.default_rng(seed); a = (np.arange(n) + .5 + g.uniform(-.16, .16, n)) * 2 * np.pi / n; ring = np.c_[np.cos(a) * .66, np.sin(a) * .46] * g.uniform(.74, 1, n)[:, None]; out = unit(np.c_[ring, 0 * a]); i = np.arange(n); j = (i + 1) % n
    return Sheet(np.r_[np.c_[ring * .86, 0 * a + thick / 2], np.c_[ring * 1.08, 0 * a - thick / 2]], np.r_[unit(out * .35 + up_), unit(out + up_ * .05)], np.r_[ring * .86, ring * 1.08 + unit(ring) * thick], np.r_[[(0, k, k + 1) for k in range(1, n - 1)], np.c_[i, n + i, n + j], np.c_[i, n + j, j]])
def litter(b, at, r, n, size=(1.1, 2.8), tones=(WALL * .78, BROKEN, CHAR), high=0., seed=2, flat=40., thick=.5, **k):
    """n broken pieces strewn round `at`, most of them near it, on a heap `high` or on level ground. r: one number, or (along x, along y). tones: the colours they have by turns; flat: how steeply they may lie."""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[] for _ in tones]
    for i in range(n): q, t, s = g.uniform(0, 1) ** .7, g.uniform(0, 2 * np.pi), g.uniform(*size) * (1 if i % 4 else 1.25); M = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + high * (1 - q) + .14 * s), turned(('x', g.uniform(-flat, flat)), ('y', g.uniform(-flat, flat)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; places[i % len(tones)].append(M)
    for i, (q, tone) in enumerate(zip(places, tones)):
        def skin(c, tone=tone, i=i): c.lay(c.all, tone, .95); c.col = c.col * (.84 + .34 * cloud(c.L, 2.6, seed + i, 2))[:, None] * (1 + .2 * step(.3, .9, c.LN[:, 2]))[:, None]; c.bare = c.all * .8; c.lies -= .35
        if q: b.add([shard(seed + i, 4, thick)], skin, q, **{'fine': 2., **k})
def ashes(c, spots, seed=7, flecks=1.):
    """What has burnt and broken on the ground, painted: black ash with a ragged edge, full of splinters and small bits of wall. spots: (x, y, radius) or (x, y, radius along x, along y). Out: how much of it is at each place."""
    far = np.min([np.hypot((c.x - q[0]) / q[2], (c.y - q[1]) / q[-1]) for q in spots], 0); n = cloud(c.P, .13, seed, 4); k = step(1.12, .62, far + 1.5 * (n - .5)); c.lay(.94 * k, ASH * (.62 + .95 * cloud(c.P, .45, seed + 2, 3))[:, None])
    c.lies -= .62 * k                                                    # no dust and little snow on it: on a desert map dust would make it as pale as the yard
    for size, part, more in ((1.15, .24, .34), (2.0, .17, .16)):
        joint, who = cells(c, size, seed + int(size * 9), .22); tone = chances(seed + 5, who * 97); there = flecks * step(1.02, .9, far + .9 * (n - .5) - more) * (who > 1 - part - .12 * k) * step(.70, .42, joint); c.col = c.col * (1 - .5 * there * step(.1, .4, joint))[:, None]; c.lay(there * step(.55, .2, joint), np.array([rgb(188, 168, 126), rgb(142, 96, 66), rgb(104, 104, 108), rgb(84, 74, 62), rgb(206, 192, 158)])[np.minimum(tone * 5, 4).astype(int)] * .84)
    return k
def scorched(paint):
    """Any paint after a fire: black, and here and there white with ash."""
    def skin(c): (paint(c) if callable(paint) else c.lay(c.all, paint)); n = cloud(c.P, .30, 9, 3); c.lay(.92 * step(.36, .47, n), ASH * .75); c.lay(.85 * step(.56, .62, n), rgb(212, 204, 188)); c.bare = c.all * .9
    return skin
def rubble(b, at, r, high, n=14, seed=1, colour=WALL * .8, size=(1.2, 3.2), burnt=.5):
    """What was a wall of clay: a heap of its earth, full of broken bricks, with larger pieces on it. burnt: how black it is, 0 to 1."""
    def skin(c):
        c.lay(c.all, colour * .72, .95); blotch(c, 1.15, .78, .3, seed); joint, who = cells(c, 1.5, seed, .2); c.col = c.col * (.62 + .66 * who)[:, None]; c.lay(.75 * (who > .62), brickwork(c, c.x + 3 * who, c.y + 5 * who, seed)); c.col = c.col * (1 - .46 * joint)[:, None]; c.lay(burnt * step(.36, .62, cloud(c.P, .24, seed + 4, 3)), ASH * (.7 + .8 * who)[:, None]); c.bare = c.all * .7; c.lies -= .6 * burnt
    b.heap(at, r, high, skin, seed, 14 if min(np.broadcast_to(r, 2)) > 4 else 10); litter(b, at, r, n, size, (colour * 1.05, BROKEN * 1.05, mix(colour, CHAR, burnt)), high, seed + 3)
def scraps(b, places, seed=4, colours=(ZINC, RUSTY, FADED, IRON * 1.1), burnt=.5):
    """Sheets that have been torn off and lie about, bent: (x, y, z, degrees, how long, how wide)."""
    g = np.random.default_rng(seed)
    for i, (x, y, z, turn, long, wide) in enumerate(places):
        u, v = np.meshgrid(np.linspace(-1, 1, 6), np.linspace(-1, 1, 3), indexing='ij'); p, q, lift = g.uniform(-.25, .5), g.uniform(-.4, .4), g.uniform(.5, 1.1); net = np.stack([u * long / 2, v * wide / 2 * (1 - .18 * np.abs(u) * (v * u > 0)), .12 + lift * np.clip(u + p, 0, 2) ** 2 * .9 * wide / 4 + .25 * np.abs(v + q) ** 2 + .1 * np.cos(u * 9)], -1); base = colours[i % len(colours)]
        def skin(c, base=base, i=i): metal(base, seed + i, .5)(c); c.col = c.col * (1.1 - .42 * (.5 - .5 * np.cos(c.b * 2 * np.pi / 1.5)) ** 1.5)[:, None]; c.lay(burnt * step(.44, .60, cloud(c.P, .33, seed + i, 3)), ASH); c.bare = c.all * .8
        b.add(sheet_up(net), skin, put((x, y, z), about('z', turn)), fine=1.)
def torn_cast(b, quads, M=None, thick=.3):
    """Thin plates that throw a shadow: each by four corners. For a roof that has come down: a plate for each sheet that is left, so its shadow is as jagged as it is. bar: two corners (x, y, z), a beam."""
    for q in quads:
        q = np.array(q, float)
        if len(q) == 2: x = unit(q[1] - q[0]); y = unit(np.cross(x, V(.31, .2, .93))); w = np.cross(x, y); q = np.array([q[0] + y * thick, q[0] - y * thick, q[1] - y * thick, q[1] + y * thick]); n = w
        else: n = unit(np.cross(q[1] - q[0], q[2] - q[0]))
        q = q if M is None else q @ M[:3, :3].T + M[:3, 3]; n = n if M is None else M[:3, :3] @ n; P = np.r_[q + n * thick / 2, q - n * thick / 2]; tri = np.array([(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6)] + [t for i in range(4) for j in [(i + 1) % 4] for t in ((i, i + 4, j + 4), (i, j + 4, j))]); mid = P.mean(0); out = (np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]) * (P[tri].mean(1) - mid)).sum(1); tri[out < 0] = tri[out < 0][:, ::-1]
        b.cast.append([Sheet(P, unit(P - mid), P[:, :2], tri)])
def sunk(b, f, low, high, pieces=(), wires=(), casts=(), fine=.32):
    """What is built already gives way: each corner of these pieces goes down by f(x, y) where it lies at the height `high` or above, and not at all below `low`. Long faces are cut where they have to bend, and what has a place of its own goes along with it, leaning as the floor below it does.
    So a ruin keeps its edges and its strip of colour, but sunken: that is how one knows it from above. pieces: a part of b.pieces; wires, casts: of b.wires and b.cast."""
    much = lambda P: f(P[:, 0], P[:, 1]) * np.clip((P[:, 2] - low) / (high - low), 0, 1)
    def slope(P): e = .4; return np.stack([(much(P + d) - much(P - d)) / (2 * e) for d in np.eye(3) * e], 1)
    def give(sh):
        at, no, flat, tri = sh.at, sh.normal, sh.flat, sh.tri
        if much(at).max() < .02: return sh
        for _ in range(7):
            E, which = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0, return_inverse=True); which = which.reshape(3, -1).T; A, B = at[E[:, 0]], at[E[:, 1]]; off = np.max([np.abs(much(A + (B - A) * t) - much(A) * (1 - t) - much(B) * t) for t in (.25, .5, .75)], 0); cut = (off > fine) & (np.linalg.norm(B - A, axis=1) > 1.5)
            if not cut.any(): break
            new = np.where(cut, len(at) + np.cumsum(cut) - 1, -1); at, no, flat = (np.concatenate([q, (q[E[cut, 0]] + q[E[cut, 1]]) / 2]) for q in (at, no, flat)); out = []
            for (i, j, k), (x, y, w) in zip(tri, new[which]):
                ring = [q for q in (i, x, j, y, k, w) if q >= 0]
                if x >= 0 and y >= 0 and w >= 0: out += [(i, x, w), (x, j, y), (w, y, k), (x, y, w)]; continue
                start = next((n for n, q in enumerate(ring) if q in (x, y, w) and q >= 0), 0); ring = ring[start:] + ring[:start]; out += [(ring[0], ring[n], ring[n + 1]) for n in range(1, len(ring) - 1)]
            tri = np.array(out)
        g = slope(at); n = unit(no + g * (no[:, 2] / np.maximum(1 - g[:, 2], .2))[:, None]); return Sheet(at - up_ * much(at)[:, None], n, flat, tri, sh.edge)
    for p in pieces:
        if len(p.places) == 1 and np.allclose(p.places[0], np.eye(4)): p.sheets = [give(sh) for sh in p.sheets]; continue
        mid = np.concatenate([sh.at for sh in p.sheets]); mid = (mid.min(0) + mid.max(0)) / 2
        for i, M in enumerate(p.places): m = (M @ (*mid, 1))[None, :3]; g = slope(m)[0]; S = np.eye(4); S[2, :2] = -g[:2]; S[2, 3] = g[:2] @ m[0, :2] - much(m)[0]; p.places[i] = S @ M
    for i, (part, at, no, uv) in enumerate(b.wires):
        if i in wires: q = at.reshape(-1, 3); b.wires[i] = part, (q - up_ * much(q)[:, None]).reshape(at.shape), no, uv
    for i in casts: b.cast[i] = [give(sh) for sh in b.cast[i]]
def scrap(b, at, r=5., high=2.6, seed=4, n=9):
    """Old iron on a heap: bent sheets, pipes, a wheel, a drum."""
    g = np.random.default_rng(seed); x, y, z = at; b.heap((x, y, z), r, high, lambda c: (c.lay(c.all, RUSTY * .62), blotch(c, 1.3, .8, .35, seed), c.lay(step(.58, .66, cloud(c.P, .4, seed + 2, 2)), IRON)), seed, 12)
    for i in range(n): a, q = g.uniform(0, 6.3), g.uniform(.1, .85); w = g.uniform(1.6, 3.4); M = put((x + r * q * math.cos(a), y + r * q * math.sin(a), z + high * (1 - q * .8) + .1), turned(('x', g.uniform(-38, 38)), ('y', g.uniform(-38, 38)), ('z', g.uniform(0, 360)))); plain_box(b, (-w, w), (-w * .55, w * .55), (-.12, .12), metal([ZINC, RUSTY, OLIVE * 1.2, FADED, IRON * 1.3][i % 5], seed + i, .5), [M], fine=.6)
    b.rods([(V(x, y, z + high * .5) + V(math.cos(a), math.sin(a), 0) * r * .5, V(x, y, z + high * .9) + V(math.cos(a), math.sin(a), .35) * r * .9) for a in g.uniform(0, 6.3, 4)], .3, RUSTY, 5)
def lamp(b, at, arm=None, r=1.1):
    """A bulb under a shade of tin; arm: where on the wall it hangs."""
    b.round([(0, 0), (.15, r * .5), (.9, .35), (1.2, 0)], put(at, UP), IRON * 1.1, 9, w=.08, fine=.5); b.round([(-.5, 0), (-.4, .4), (.05, .5), (.1, 0)], put(at, UP), lambda c: (c.lay(c.all, LIGHT_, .4), setattr(c, 'glow', c.glow + LIGHT_), setattr(c, 'bare', c.all)), 7, w=0, fine=.6)
    if arm is not None: b.rod(arm, V(*at) + (0, 0, 1), .2, IRON, 5)
def pool(c, x, y, z=0, r=9., k=.8, colour=LIGHT_):
    """The light of a lamp on what lies round it, by night."""
    c.glow = c.glow + colour * (k / (1 + (np.linalg.norm(c.P - V(x, y, z), axis=1) / r * 1.6) ** 2) ** 2)[:, None]
