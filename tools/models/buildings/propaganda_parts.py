# What China's propaganda center and its speaker tower share, for other buildings too: loudspeakers, a mast of steel that a hit may bend, cloths with a plain sign.
#
# bell                         a loudspeaker: a horn, square at its mouth, with a broad white frame, black inside, its driver behind it; it may be dented and burnt. It throws its shadow
# flat_cast                    the shadow of a cloth or a board
# sooty, board                 soot that has climbed a mast or a wall from the ground; a painted board with burnt holes and broken edges
# Mast                         a tower of four legs and crossed bars along a line that may have a knee: `at` is where one of its heights stands, and how it leans; its legs snap, its bars hang
# head, cap                    the drum that carries the horns; the little roof in the army's colour on it
# tattered                     a cloth that hangs in rags
# cloth                        paint of a hanging cloth, green or red: a border, and a ring of teeth with a plain star in it
# banded                       the army's colour, which keeps clear of half of the soot, or nobody would know whose ruin it is
# flagstones                   paint: old stones of unlike size side by side, with dark joints, in rows or round something
# strewn                       snow and sand in soft drifts
# steeper                      a roof that slopes so little that the wind would take its snow keeps it; for what is level: `leaning` of warfactory_china_parts.py
from buildings.command_china_parts import *
from buildings.warfactory_china_parts import dice, leaning, torn_away, veil

HORN, RUSTY, GRASS, CLOTH_RED, STRUT = rgb(214, 210, 196), rgb(150, 92, 60), rgb(92, 116, 40), rgb(226, 36, 26) * 1.1, rgb(96, 92, 88)
def banded(c): army(c); c.col = c.col * 1.2; c.bare = np.maximum(c.bare, .5 * (c.z > .5))


# ---------------------------------------------------------------- stones and snow
def flagstones(c, on, u, v, lengths, wide, base, dark=rgb(54, 52, 39), seed=3, gap=.8, loose=1.7, frost=None):
    """Old stones side by side, worn round at their corners, each of another length, tone and depth, with earth in the joints. u: the place along the row, in units; v: across it, 0 at one edge; lengths: where one ends and the next begins, along u; wide: of the row, or several rows: the edges between them along v. on: where it lies.
    loose: how far beside its edge a stone may end. frost: (least, most): how much snow or sand lies on each stone, another lot on each one, and none in the joints, so that one counts the stones in winter as in the desert; without it none is laid. Out: how much of each point is joint."""
    rows = np.atleast_1d(np.array(wide, float)); rows = np.r_[0, rows] if len(rows) < 2 else rows; m = np.clip(np.searchsorted(rows, v) - 1, 0, len(rows) - 2); off = dice(np.c_[m, m * 0], seed + 9) * 3.1 * (len(rows) > 2); k = np.clip(np.searchsorted(lengths, u + off) - 1, 0, len(lengths) - 2); tone, own = dice(np.c_[k, m], seed), dice(np.c_[k, m], seed + 1)
    a, e = np.asarray(lengths)[k] - off, np.asarray(lengths)[k + 1] - off; lo, hi = rows[m] + .5 * own * (len(rows) < 3), rows[m + 1] - loose * own * (len(rows) < 3); p, q = np.minimum(u - a, e - u), np.minimum(v - lo, hi - v); r = 1.1 + 1.3 * own; d = r - np.hypot(np.maximum(r - p, 0), np.maximum(r - q, 0)) + .5 * (cloud(c.P, .8, seed + 2, 2) - .5); stone = on * step(gap * .5, gap + .22, d); joint = on * (1 - step(gap * .5, gap + .22, d)) * step(-1.6, -.2, np.minimum(p, q))
    c.lay(.95 * joint, dark); c.lay(stone, base * .95, .9); c.col = c.col * (1 + stone * (-.2 + .42 * tone + .22 * (cloud(c.P, .3, seed + 4, 3) - .5)))[:, None]; c.col = c.col * (1 - .2 * stone * step(1.5, .4, d))[:, None]; c.lay(.3 * stone * step(.56, .74, cloud(c.P, .55, seed + 5, 2)), base * 1.2)
    if frost: lain = frost[0] + (frost[1] - frost[0]) * dice(np.c_[k, m], seed + 2) ** 1.4; c.lies = np.where(on > .5, -.95 + stone * np.clip(lain + .9 * (cloud(c.P, .45, seed + 6, 3) - .5) + .2 * step(.5, .9, lain), 0, 1) * step(gap, gap + .4, d), c.lies)
    return joint
def strewn(c, thin, way, seed, edge=.5):
    """Snow, and on a desert map sand, in soft drifts that lie thick on a part of the field, with a thin film between them: an even half of it would be a grey veil in winter and take all colour away in the desert. thin: how much lies between; way: as of `veil`; edge: below .5 more than half of it is covered. Goes with `leaning` or `steeper`."""
    q = np.c_[way, 0 * way[:, 0] + seed]; n = .65 * cloud(q, .8, seed, 3) + .35 * cloud(q * (1, .6, 1), .24, seed + 1, 2); c.lies += np.clip(thin + .85 * step(edge - .05, edge + .13, n), 0, 1) - .9
def steeper(b, since, tilt=.35):
    """From what is nearly level the drawing lets the wind take the snow, in hard patches. So the normals of a slope that is flatter than that lean as far out as `tilt` says."""
    for p in b.pieces[since:]:
        R = p.places[0][:3, :3]
        for sh in p.sheets:
            n = np.array(sh.normal, float) @ R.T; h = np.linalg.norm(n[:, :2], axis=1); flat = (n[:, 2] > 1 / math.hypot(1, tilt)) & (h > .03)
            if flat.any(): n[flat, :2] *= (tilt * n[flat, 2] / h[flat])[:, None]; sh.normal = unit(n) @ R


# ---------------------------------------------------------------- loudspeakers
def bell(b, M, long=4.3, r=2.85, dent=0., seed=1, paint=HORN, rim=1.2, cast=True, **k):
    """X of M looks out of its mouth, its throat is at 0. Round at its throat, square with round corners at its mouth, r is half its width there; a broad white frame round a black throat, by which one knows it from above. dent: how far its rim is bent in, in parts of r, and how black it is. rim: how bright its frame is, above 1 where the whole building is painted darker. Its shadow is that of a closed horn."""
    a = np.radians((np.arange(4)[:, None] * 90 + np.array((0, 36, 45, 54))).ravel()); g = np.random.default_rng(seed); lean_ = g.uniform(0, 6.3); push = dent * (.5 + .5 * np.cos(a - lean_)) ** 3 * (1 + .4 * np.sin(3 * a))
    def ring(x, q, square):
        """Of the radius q (half its width where it is square), x along it; the dent grows towards the mouth."""
        p = 2 + 10 * square; n = (np.abs(np.cos(a)) ** p + np.abs(np.sin(a)) ** p) ** (-1 / p); far = np.clip(x / long, 0, 1); rad = q * n * (1 - push * far ** 2); return np.stack([x - push * .25 * r * far ** 3, rad * np.cos(a), rad * np.sin(a)], 1)
    t = np.array((.0, .3, .55, .8, 1.)); w = .2 + .8 * t ** 1.7; out = [ring(*q, 0) for q in ((-.34 * long, 0), (-.34 * long, .3 * r), (-.28 * long, .36 * r), (-.05 * long, .36 * r), (-.03 * long, .24 * r))] + [ring(x * long, q * r, x) for x, q in zip(t, w)]; base = b.painter(paint)
    def burnt(c, k):
        """Soot drawn back from the mouth, with a grey veil round it."""
        if dent: q = cloud(c.L * V(.4, 1, 1) + 9. * seed, .3, seed + 3, 3) + .1 * (c.a / long - .6); c.col = c.col * (1 - .4 * step(.46, .6, q))[:, None]; c.lay(k * step(.56, .66, q), SOOT * 1.25); c.lies -= .9
    def skin(c): base(c); q = np.hypot(c.b, c.c); c.lay(.55 * step(.02, -.04, c.a / long) * (q < .5 * r), IRON); c.col = c.col * (1 + .14 * step(.2, .9, c.a / long))[:, None]; c.lies -= .55; burnt(c, .93)
    def frame(c): c.lay(c.all, rgb(250, 247, 238) * rim, .8); c.bare = c.all * .9; c.edge = c.edge * 0 + 9; burnt(c, .8)
    def mouth(c): c.lay(c.all, mix(rgb(20, 20, 22), rgb(112, 110, 108), step(.4, 1., c.a / long) ** 1.6)); c.lies -= 1; burnt(c, .8)
    wide = r * .17; lip = [ring(long, r, 1), ring(long + .3, r, 1)]; inner = [ring(long + .3, r - wide, 1), ring(long * .74, r * .56, .7), ring(long * .4, r * .26, .3), ring(long * .36, 0, 0)]; shut = lambda *q: np.concatenate([np.array(q), np.array(q)[:, :1]], 1); ahead = lambda net: np.broadcast_to(V(1., 0, 0), net.shape); side = lambda net: unit(net * (0, 1, 1))
    b.add(soft(np.array(out), True), skin, M, **{'fine': 1.1, **k}); flat = shut(lip[1], inner[0]); edge = shut(*lip); b.add([grid(flat, ahead(flat)), grid(edge, side(edge))], frame, M, **{'fine': 1.6, **k}); b.add(rim_up(inner), mouth, M, **{'fine': 1., **k})
    if cast: box_ = lambda x, q: [(x, q * u, q * v) for u, v in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; W = b.lean @ M; b.cast.append(solid([v_lean(W, np.array(box_(x * long, q * r))) for x, q in ((-.3, .24), (.3, .22), (.62, .46 * (1 - .4 * dent)), (.96, .9 * (1 - .7 * dent)))], 0))      # inside of the dent too
def rim_up(net):
    """The inner side of a round body: its net seen from its axis."""
    P = np.asarray(net, float); n = men.normals(P, True); n = n * (-1 if ((P - P.mean(1, keepdims=True)) * n)[..., 1:].sum() > 0 else 1); return [grid(*(np.concatenate([q, q[:, :1]], 1) for q in (P, n)))]
def flat_cast(b, top, low, wide, across):
    """The shadow of a cloth or a board: a thin body from the middle of its upper edge to that of its lower one, a little smaller than it."""
    d = V(*across, 0) * wide * .47; n = V(-across[1], across[0], 0) * .07; top, low = V(*top), V(*low); b.cast.append(solid([[p - d - n, p + d - n, p + d + n, p - d + n] for p in (low + (top - low) * .06, top)], 0))


# ---------------------------------------------------------------- what the fire leaves
def sooty(c, low, high, much=1., seed=5, size=.3):
    """Soot that has climbed what stands upright: black at the height `low`, in ragged tongues that end at `high`, with a grey veil before them. Neither dust nor snow makes it pale again. Out: how black it is."""
    q = (high - c.z) / (high - low) + 1.5 * (cloud(c.P * V(1, 1, .3), size, seed, 3) - .5) - .12; core, film = much * step(.16, .42, q), much * step(-.12, .4, q); c.col = c.col * (1 - .42 * film)[:, None]; c.lay(.93 * core, SOOT * (.75 + .7 * cloud(c.P, .9, seed + 3, 2))[:, None]); c.team = c.team * (1 - .8 * core); c.lies -= .9 * film; c.bare = np.maximum(c.bare, film); return core
def board(b, M, w, h, paint, bites=(), holes=(), spots=(), thick=.6, **k):
    """A painted board, X to its right, Y up, Z ahead of M, its middle at 0. What a fire has done to it: bites (x, y, radius): broken off at its edge; holes: burnt through; spots: burnt black and not through. Round each of them it is charred, and scorched along its edges where they are near."""
    rect = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]; outline = bitten(rect, bites, 5) if bites else flatly(rect); torn_ = [ragged(x, y, r, 7 + i, 8, .3) for i, (x, y, r) in enumerate(holes)]; near = ways([outline, *torn_]); straight = lambda p: np.minimum(w / 2 - np.abs(p[:, 0]), h / 2 - np.abs(p[:, 1]))
    def skin(c):
        paint(c); p = c.L[:, :2]; flat = np.abs(c.LN[:, 2]) > .5; rough = 1.5 * (cloud(c.L, .85, 3, 3) - .5)
        if not (bites or holes or spots): return
        d = np.min([np.where(near(p) < straight(p) - .05, near(p), 9.)] + [np.hypot(p[:, 0] - x, p[:, 1] - y) - r for x, y, r in spots], 0) + rough; c.lay(.6 * step(1., .3, d), rgb(104, 62, 34)); c.lay(.96 * step(.36, .08, d), rgb(22, 18, 16)); c.lay(.9 * ~flat, rgb(34, 27, 23))
        edge = step(.9, .1, straight(p) + 2.6 * (cloud(c.L, .16, 11, 3) - .42)); c.lay(.85 * edge, rgb(38, 29, 24)); c.bare = np.maximum(c.bare * (c.col.max(1) > .25), .8 * (d < .6))
    skin.clean = skin.done = skin.melted = True; F, B = put((0, 0, thick / 2)), put((0, 0, -thick / 2)); b.add([panel(F, outline, torn_), panel(B, outline, torn_, True), rim(F, outline, thick)] + [rim(F, q, thick, False) for q in torn_], skin, M, **{'fine': 1.5, **k})


# ---------------------------------------------------------------- the mast
class Mast:
    """A line that goes up from `foot` and may be bent: ways: (how far along it, how far it leans there, degrees), and it leans towards `turn` (degrees). wide: (how far along, half its width) at some places."""
    def __init__(o, foot, wide, ways=((0, 0),), turn=0.):
        o.foot, o.turn = V(*foot), turn; o.w = np.array(wide, float); o.ways = np.array(ways, float); o.s = np.linspace(0, o.w[-1, 0] + 30, 400); a = np.radians(np.interp(o.s, o.ways[:, 0], o.ways[:, 1])); d = np.gradient(o.s); o.far, o.up = np.cumsum(np.sin(a) * d), np.cumsum(np.cos(a) * d); o.far -= o.far[0]; o.up -= o.up[0]
    def at(o, s):
        """A matrix: what stands on the mast so far along it."""
        t = math.radians(o.turn); q = np.interp(s, o.s, o.far); return put(o.foot + V(q * math.cos(t), q * math.sin(t), np.interp(s, o.s, o.up)), turned(('z', -o.turn), ('y', float(np.interp(s, o.ways[:, 0], o.ways[:, 1]))), ('z', o.turn)))
    def corner(o, s, i): w = np.interp(s, *o.w.T); return (o.at(s) @ (*(V(*[(1, 1), (-1, 1), (-1, -1), (1, -1)][i % 4]) * w), 0, 1))[:3]
    def draw(o, b, bays, leg=.46, strut=.25, paint=None, cross=None, first=0., gone=(), cols=5, snapped=(), buckled=(), torn=(), seed=3):
        """bays: how many; they get lower as it gets narrower. One sees through all of it: nothing stands in its middle. gone: bays without their bars.
        What a hit does, and no mast of steel bends softly (give `ways` a step for the knee): snapped: legs (number, from, to) of which a piece is missing, both ends bent out; buckled: legs (number, where, how far) that have given way outwards; torn: bays in which bars are missing, bent in their middle, or hang by one end."""
        w = np.interp(np.linspace(o.w[0, 0], o.w[-1, 0], 40), *o.w.T); long = o.w[-1, 0]; s = [first]; k = (w[-1] / w[0]) ** (1 / max(bays - 1, 1)); h = (long - first) / sum(k ** i for i in range(bays)); [s.append(s[-1] + h * k ** i) for i in range(bays)]; s[-1] = long; o.levels = s
        g = np.random.default_rng(seed); fine_ = np.unique(np.r_[s, [q for q in o.ways[:, 0] if first < q < long]]); paint = paint if paint is not None else STRUT; cross = cross if cross is not None else paint; out = lambda q, i: unit(o.corner(q, i) - o.at(q)[:3, 3])
        def corner(q, i): return o.corner(q, i) + sum((out(q, i) * far * max(0, 1 - abs(q - at) / 2.2) for j, at, far in buckled if j == i), V(0, 0, 0))
        for i in range(4):
            q = np.unique(np.r_[fine_, [at + d for j, at, _ in buckled if j == i for d in (-2.2, -.7, 0, .7, 2.2)]]); line = lambda r: [corner(t, i) for t in r]; cut = [(a, e) for j, a, e in snapped if j == i]; r = lambda n: np.linspace(leg, leg * .8, n)
            if not cut: b.tube(line(q), r(len(q)), paint, cols, fine=.7); continue
            (a, e), = cut; low, high = line(np.r_[q[q < a - .3], a]), line(np.r_[e, q[q > e + .3]]); low += [low[-1] + out(a, i) * .9 + V(0, 0, 1.), low[-1] + out(a, i) * 2.1 + V(0, 0, 1.3)]; high = [high[0] + out(e, i) * 1.5 - V(0, 0, 1.7), high[0] + out(e, i) * .3 - V(0, 0, .9)] + high
            for p in (low, high): b.tube(p, r(len(p)), paint, cols, fine=.7)
        ends = []
        for n, (a, e) in enumerate(zip(s, s[1:])):
            if n in gone: continue
            for i in range(4):
                for j in (0, 1):
                    p, q = corner(a, i + j), corner(e, i + 1 - j); luck = g.uniform()
                    if n not in torn or luck > .8: ends.append((p, q))
                    elif luck > .48: m = (p + q) / 2 + g.uniform(-1, 1, 3) * 1.5; ends += [(p, m), (m, q)]
                    elif luck > .16: d = unit(V(*g.uniform(-.55, .55, 2), -1)); ends.append((q, q + d * math.dist(p, q) * g.uniform(.55, .85)))
                if n: ends.append((corner(a, i), corner(a, i + 1)))
        bars(b, ends, strut, cross, 3)
    def shadow(o, b, r=.5):
        """For the shadow: the legs and one bar of each cross, so that light falls through as through the mast itself."""
        t = o.ways[:, 0]; knee = np.unique(np.r_[o.levels[0], [q for q in t if o.levels[0] + 1 < q < o.levels[-1] - 1], o.levels[-1]]); knee = knee[np.r_[True, np.diff(knee) > .5]]; ring = lambda p, r, x, y: [p + x * (u * r) + y * (v * r) for u, v in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        for i in range(4): b.cast.append(solid([ring(o.corner(q, i), r, V(1, 0, 0), V(0, 1, 0)) for q in knee], 0))
        for n, (a, e) in enumerate(zip(o.levels, o.levels[1:])):
            for i in range(4): p, q = o.corner(a, i + n % 2), o.corner(e, i + 1 - n % 2); d = unit(q - p); x = unit(np.cross(d, V(0, 0, 1))); b.cast.append(solid([ring(w, r * .7, x, np.cross(d, x)) for w in (p, q)], 0))


# ---------------------------------------------------------------- what the mast carries
def drum(b, M, r=3.9, high=2.7, paint=None, n=6, crown=False):
    """The six-sided drum that carries the horns, its foot at 0 of M. crown: its upper rim and its top are in the army's colour; 'edge': the rim alone."""
    held = b.lean; b.on(b.part, lean=held @ M); plan = [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + 180 / n)]
    def skin(c): (paint or steel(rgb(150, 146, 132), .2))(c); up = step(high - .95, high - .8, c.c0) * (1 if crown != 'edge' else step(.8, .6, np.abs(c.N @ b_lean[:3, 2]))) if crown else 0 * c.all; c.lay(up, ARMY * 1.15, team=True); c.bare = np.maximum(c.bare, .5 * up); c.lay(band(.35, .8, c.c0, .06) + (0 if crown else band(high - .8, high - .35, c.c0, .06)), GILT * .9)
    def skin_(c): c.c0 = (c.P - (b_lean @ (0, 0, 0, 1))[:3]) @ b_lean[:3, 2]; skin(c)
    b_lean = b.lean.copy(); b.stack(plan, [(0, .7), (.5, 0), (high - .3, 0), (high, .5)], skin_, w=.18); b.on(b.part, lean=held)
def cap(b, M, r=2.2, high=3., paint=banded, n=4):
    """A little roof in the army's colour."""
    held = b.lean; b.on(b.part, lean=held @ M); q = [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + 45)]; b.stack(q, [(0, 0), (.55, -.1), (high * .55, r * .22), (high, r * .36)], paint, w=.16); b.on(b.part, lean=held)
def aerial(b, M, high, r=(.3, .1), lamps=(), paint=None):
    """A thin pole with red lamps at these heights."""
    at = lambda z: (M @ (0, 0, z, 1))[:3]; b.tube([at(-.4), at(high * .5), at(high)], [r[0], sum(r) / 2, r[1]], paint if paint is not None else steel(rgb(176, 172, 164), .1), 5)
    def red(c): c.lay(c.all, rgb(150, 22, 20), .35); c.lies -= 1       # it shines not by itself: the lamp of the game there does, and it blinks
    for z in lamps: b.round([(-.5, 0), (-.5, .42), (0, .62), (.5, .42), (.6, 0)], M @ put((0, 0, z), UP), red, 8, w=0)


# ---------------------------------------------------------------- cloths
def draped(b, bones, wide, across, paint, n=7):
    """As `hanging`, for a cloth that lies on the ground or over something."""
    names, at = [k for k in bones if k], [V(*p) for p in bones.values()]; long = np.r_[0, np.cumsum([math.dist(p, q) for p, q in zip(at, at[1:])])]; s = np.linspace(0, long[-1], n); mid = np.stack([np.interp(s, long, [p[k] for p in at]) for k in range(3)], -1); d = unit(V(*across, 0)); e = unit((at[-1] - at[0]) * (1, 1, 0)); u = np.linspace(-.5, .5, 6)
    net = np.stack([mid + d * (q * wide) + V(0, 0, 1) * (.35 * np.sin(s * 1.3 + q * 5) - .9 * np.abs(q) ** 2 * 2)[:, None] for q in u], 1); hold = np.stack([np.interp(s, [(long[i] + long[i + 1]) / 2 for i in range(len(names))], np.eye(len(names))[k]) for k in range(len(names))], -1); nor = men.normals(net, False); nor = nor * np.where(nor[..., 2:] < 0, -1, 1); held = b.part
    def coat(c): q = c.L - at[0]; c.t, c.s = q @ d, q @ e; paint(c)
    b.on(names[0]); both = [Sheet(g.at, g.normal * m, g.flat, g.tri, g.edge) for m in (1, -1) for g in (grid(net, nor),)]; b.add(both, coat, fine=1.1); b.on(held); b.without += names[1:]; b.cloths.append((names, at[:-1], [(q, np.repeat(hold, 6, 0)) for q in both]))
def tattered(b, bones, wide, across, paint, seed=1, least=.55, wave=.3, n=8):
    """As `hanging`, for a cloth that has been through a fire: its hem hangs in rags of unlike length, none shorter than `least` of it, and there is a tear in it."""
    g = np.random.default_rng(seed); names, at = [k for k in bones if k], [V(*p) for p in bones.values()]; long = np.r_[0, np.cumsum([math.dist(p, q) for p, q in zip(at, at[1:])])]; u = np.sort(np.r_[-.5, .5, (np.arange(1, 9) + g.uniform(-.3, .3, 8)) / 9 - .5]); rag = least + (1 - least) * np.where(np.arange(10) % 2 == seed % 2, g.uniform(.6, 1, 10), g.uniform(0, .4, 10)); d = V(*across, 0); out = V(d[1], -d[0], 0); net, hold = [], []
    for x, k in zip(u, rag): s = np.linspace(0, 1, n) ** .8 * long[-1] * k; net.append(np.stack([np.interp(s, long, [p[i] for p in at]) for i in range(3)], -1) + d * (x * wide) + out * (wave * np.sin(s / long[-1] * 5 + x * 7) * s / long[-1])[:, None]); hold.append(np.stack([np.interp(s, [(long[i] + long[i + 1]) / 2 for i in range(len(names))], np.eye(len(names))[i]) for i in range(len(names))], -1))
    net = np.stack(net, 1); hold = np.stack(hold, 1).reshape(-1, len(names)); nor = men.normals(net, False); held = b.part
    def coat(c): c.t, c.s = (c.L - at[0]) @ d, -(c.L[:, 2] - at[0][2]) * long[-1] / (at[0][2] - at[-1][2]); paint(c)
    both = [Sheet(f.at, f.normal * m, f.flat, f.tri, f.edge) for m in (1, -1) for f in (grid(net, nor),)]; hole = V(*at[0]) + d * (g.uniform(-.28, .28) * wide) - V(0, 0, long[-1] * g.uniform(.42, .5))
    for q in both: q.tri = q.tri[np.linalg.norm((q.at[q.tri].mean(1) - hole) * (1, 1, .6), axis=1) > wide * .09]
    b.on(names[0]); b.add(both, b.painter(coat), fine=1.1); b.on(held); b.without += names[1:]; b.cloths.append((names, at[:-1], [(q, hold) for q in both]))
def cloth(base=GRASS, wide=5.8, long=10.4, sign=True, seed=6, burnt=0., big=.34, lit=0.):
    """For `hanging`. Green or red, a darker hem, and a round sign: a ring of golden teeth, a plain star in its dark middle. It is no flag: no country has it. burnt: how far up from below. lit: lamps shine on it by night."""
    def paint(c):
        c.lay(c.all, base, .95); blotch(c, 1.1, .88, .25, seed); d = np.minimum(wide / 2 - np.abs(c.t), long - c.s); c.lay(step(.42, .28, d), base * .5); c.lay(band(.45, .8, d, .06), GILT); u, v = c.t, long * .47 - c.s; q, a, r = np.hypot(u, v), np.arctan2(v, u), wide * big
        if sign: teeth = r * (.9 + .1 * step(-.3, .3, np.cos(a * 14))); c.lay(step(.06, -.06, q - teeth), GILT); c.lay(step(.06, -.06, q - r * .72), rgb(38, 34, 30)); c.lay(step(.07, -.07, star(u, v, r * .58)), rgb(250, 236, 200))
        if burnt: n = .8 * (cloud(np.c_[c.t, c.s, c.t * 0], .5, seed, 3) - .5); c.lay(.95 * step(.1, -.06, (long - c.s) / long - burnt * .75 + n), SOOT)
        c.lies -= 1; lit and np.add(c.glow, c.col * lit * (1 - .7 * step(0, long, c.s))[:, None], out=c.glow)
    return paint
