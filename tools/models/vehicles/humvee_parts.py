# What the Humvee and the Avenger have in common: wheels that roll, the front with its bonnet, the doors. And two things for whatever has tyres or an upgrade: parts of the game's that share a piece, parts that are never seen together.
from vehicles import kit
from vehicles.kit import *
from vehicles.crusader_parts import chevron, hinged, rivets

SAND, PALE, OLIVE, GUN = rgb(166, 157, 133), rgb(185, 177, 155), rgb(124, 117, 95), rgb(62, 61, 58)
CREAM, COOL, IVORY = rgb(204, 196, 172), rgb(168, 172, 168), rgb(216, 212, 198)            # the bonnet, the roof, which is cooler, and turrets
EARTH, HUB, UNDER = rgb(118, 90, 56), rgb(118, 92, 58), rgb(44, 42, 38)                     # stains, the dish of a wheel, what lies under the body
CHAR, BROWNED, NAKED = rgb(13, 12, 11), rgb(104, 74, 44), rgb(224, 219, 204)               # burnt black, the brown beside it, bare metal where something has torn
IRON, CRACK, LIGHT = rgb(146, 143, 135), rgb(238, 242, 240), V(3, 3, 2.9)                   # worn grey tubes, cracks in glass, and a lamp: so white that no shade dims it
LUGS, AHEAD = 18, math.radians(25)        # of a tyre; and the place on it whose shade all of it has


# ---------------------------------------------------------------- parts that share a piece, parts that come with an upgrade
class Vehicle(kit.Vehicle):
    """on(('TURRET', 'TURRETUP01')): what follows is in both, and has one place in the picture. extra: it comes with an upgrade, so it lays no shade on what is always there.
    poses: matrices of other ways in which the game holds it (a barrel that rises), so that no face goes that one sees then.
    fires: (x, y, z, radius) where it has burnt, holes: the same where a shell has gone in (`burnt`)."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.painted, v.fires, v.holes = [], [], []
    def on(v, part, turns=False, lean=None, extra=False, poses=()): super().on(part, turns, lean); v.extra, v.poses = extra, poses
    def add(v, sheets, paint=None, at=None, both=False, fine=1., of=None, rolls=False):
        """of: for each place the part it belongs to. rolls: it turns about its own X, so nothing of it is hidden and its shade is the same all round."""
        if both and v.scorched(sheets, at):                             # each side has a picture of its own, or the fire on the left would lie on the right too
            M = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at; twin = [Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets]; v.add(sheets, paint, at, False, fine); return v.add(twin, paint, [FLIP @ m for m in M], False, fine)
        super().add(sheets, paint, at, both, fine); p = v.pieces[-1]; names = [v.part] if isinstance(v.part, str) else v.part; n = len(p.places)
        p.of, p.places, p.rolls, p.extra, p.poses = of or [k for k in names for _ in range(n)], p.places * (1 if of else len(names)), rolls, v.extra, v.poses; coat = p.paint
        def paint_(c): coat(c); rolls or burnt(c, v.fires, v.holes); v.painted.append((p, len(c.P))); rolls and all_round(c, p.places[0])
        p.paint = paint_
    def scorched(v, sheets, at):
        """Whether a fire or a hole lies on a piece, or on its like on the other side."""
        P = np.concatenate([sh.at @ m[:3, :3].T + m[:3, 3] for sh in sheets for M in ([np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else at) for m in (v.lean @ M, FLIP @ v.lean @ M)]); P[:, 1] = np.abs(P[:, 1]); lo, hi = P.min(0), P.max(0)
        return any(np.linalg.norm(np.maximum(np.maximum(lo - q, q - hi), 0)) < r for x, y, z, r in v.fires + v.holes for q in [V(x, abs(y), z)])

def all_round(c, M):
    """Each point is shaded as if it stood in the one 18th of the wheel that looks ahead."""
    way, half = np.arctan2(c.c, -c.b), math.pi / LUGS; d = (way - AHEAD + half) % (2 * half) - half + AHEAD - way
    def turn(q): a, b = -q[:, 1], q[:, 2]; return np.c_[q[:, 0], b * np.sin(d) - a * np.cos(d), a * np.sin(d) + b * np.cos(d)]
    c.P, c.N = turn(c.L) @ M[:3, :3].T + M[:3, 3], unit(turn(c.LN) @ M[:3, :3].T)

WholeSky, drop_hidden, meshes = kit.Sky, kit.drop_hidden, kit.meshes
class Sky:
    """`kit.Sky` with and without what comes with an upgrade. The kit asks for the places of all pieces at once, one piece after the other."""
    def __init__(s, v):
        s.v = v; pieces = v.pieces; s.full = WholeSky(v); v.pieces = [p for p in pieces if not p.extra]; s.bare = WholeSky(v); v.pieces = pieces
    def of(s, at, normal, turns, *a, **k):
        extra = np.concatenate([np.full(n, p.extra) for p, n in s.v.painted if p.turns == turns]); out = np.zeros(len(at)); assert len(extra) == len(at)
        for on, sky in ((extra, s.full), (~extra, s.bare)):
            if on.any(): out[on] = sky.of(at[on], normal[on], turns, *a, **k)
        return out
def dropped(v, sky):
    moving = [(p, p.places) for p in v.pieces if p.rolls or p.poses]; always, extra = ([p for p in v.pieces if p.extra == k] for k in (False, True))
    for p, at in moving: p.places = [at[0] @ put(turn=about('x', 360 / LUGS * i)) for i in range(LUGS)] if p.rolls else at + [Q @ M for Q in p.poses for M in at]
    v.pieces = always; drop_hidden(v, sky.bare); always = v.pieces; was = [(p, p.sheets, [sh.tri for sh in p.sheets]) for p in always]
    if extra: v.pieces = always + extra; drop_hidden(v, sky.full); extra = [p for p in v.pieces if p.extra]
    for p, sheets, tris in was:
        p.sheets = sheets
        for sh, tri in zip(sheets, tris): sh.tri = tri
    for p, at in moving: p.places = at
    v.pieces = always + extra
def split(v):
    whole, v.pieces = v.pieces, [Piece(k, p.turns, p.sheets, [M for M, q in zip(p.places, p.of) if q == k], p.paint, p.fine) for p in v.pieces for k in dict.fromkeys(p.of)]; out = meshes(v); v.pieces = whole; return out
kit.Sky, kit.drop_hidden, kit.meshes = Sky, dropped, split


# ---------------------------------------------------------------- wheels
def tyres(v, at, r=2.8, wide=2.7, paint=None):
    """Large tyres with lugs, each a part of its own that the game turns about its axle: {part: its middle, or a matrix for one that stands askew}."""
    v.on(tuple(at)); h, base = wide / 2, r - .2; coat = v.painter(paint); M = [(p if np.shape(p) == (4, 4) else put(p)) @ put(turn=LEFT if (p[1][3] if np.shape(p) == (4, 4) else p[1]) > 0 else about('z', -90)) for p in at.values()]; names = list(at)
    v.tyres += [(m[0, 3], m[1, 3], wide, r) for m in M if m[1, 3] > 0]
    def skin(c):
        q = np.hypot(c.b, c.c); way = np.arctan2(c.b, c.c); coat(c); c.lay(step(r * .52, r * .48, q), HUB); c.lay(band(r * .5, r * .6, q, .03), PALE * 1.1); c.lay(step(r * .585, r * .6, q), RUBBER * .66, .95); c.col = c.col * (1 + .35 * band(r * .69, r * .72, q, .03) * step(h - .3, h - .1, c.a))[:, None]
        dot = lambda R, n, size: step(size, size * .55, np.hypot(q - R, ((way * n / 2 / np.pi) % 1 - .5) * 2 * np.pi / n * q))
        c.lay(dot(r * .41, 6, .2), DARK); c.col = c.col * (1 + .3 * dot(r * .53, 18, .09) - .4 * np.exp(-((q - r * .5) / .07) ** 2) - .35 * np.exp(-((q - r * .29) / .07) ** 2) + .25 * dot(r * .18, 9, .09))[:, None]; c.lies -= 1
    v.add(lathe([(.3 - h, 0), (-h, r * .55), (-h, r * .85), (-h + .22, base), (h - .22, base), (h, r * .86), (h, r * .68), (h - .12, r * .595), (h - .5, r * .5), (h - .5, r * .31), (h - .12, r * .25), (h - .05, 0)], LUGS, 0), skin, M, of=names, rolls=True)
    def lug(x0, x1, t=.31):                                            # without the face that looks at the other lugs
        out = solid([[(a, s * t, z) for a, z in ((x0, r), (x1, r), (x1, r - .5), (x0, r - .5))] for s in (-1, 1)], 0); sh = out[0]; sh.tri = sh.tri[sh.normal[sh.tri][:, :, 0].mean(1) * (x0 + x1) > -.5]; return out
    def rubber(c): c.lay(c.all, RUBBER * .82, .95); c.lies -= 1
    for x0, x1, half in ((.12, h + .03, 0), (-h - .03, -.12, .5)):
        v.add(lug(x0, x1), rubber, [m @ put(turn=about('x', s * (90 - math.degrees(AHEAD)) + 360 / LUGS * (i + half))) for m, n in zip(M, names) for s in [1 if m[1, 3] > 0 else -1] for i in range(LUGS)], of=[n for n in names for _ in range(LUGS)], fine=.6)


# ---------------------------------------------------------------- paint
def rounded(a, b, at, r=.25):
    """How far a place lies outside of a field with round corners: at = (a from, to, b from, to)."""
    p, q = np.abs(a - (at[0] + at[1]) / 2) - (at[1] - at[0]) / 2 + r, np.abs(b - (at[2] + at[3]) / 2) - (at[3] - at[2]) / 2 + r; return np.hypot(np.maximum(p, 0), np.maximum(q, 0)) + np.minimum(np.maximum(p, q), 0) - r
def pane(c, on, d, high):
    """Glass where d is below 0, `high` from 0 to 1 up the pane: dark, a little of the sky in its upper part, in a frame that lies a little deeper."""
    c.col = c.col * (1 + .16 * on * np.exp(-((d - .22) / .1) ** 2) - .3 * on * np.exp(-((d - .04) / .08) ** 2))[:, None]; c.lay(on * step(.04, -.04, d), mix(GLASS * .38, GLASS * .95, step(-.1, 1.2, high)), .6); c.lies -= on * step(.1, 0, d)
def cracks(c, on, a, b, spots, thick=.1, seed=4):
    """Broken glass: from each of these places (and how far) white cracks go out, each with a bend and a branch, thick enough to be seen from where one plays. Fire leaves them white."""
    g = np.random.default_rng(seed); mask = np.zeros(len(a)); at = np.stack([a, b], -1)
    def crack(p, q, t0, t1): nonlocal mask; d = q - p; k = np.clip((at - p) @ d / (d @ d), 0, 1); mask = np.maximum(mask, step(.03, -.03, np.linalg.norm(at - p - k[:, None] * d, axis=1) - (t0 + (t1 - t0) * k)))
    way = lambda w: V(np.cos(w), np.sin(w))
    for x, y, R in spots:
        p = V(x, y); w0 = g.uniform(0, 6.3); mask = np.maximum(mask, step(thick * 2.2, thick * 1.4, np.hypot(a - x, b - y)))
        for i, share in enumerate((1, .38, .8, .3, .95, .5, .7)):        # the pane is wide and low, so the long ones lie along it
            w = w0 + (i + g.uniform(-.35, .35)) * 2 * np.pi / 7; long = R * share * (.6 + .55 * abs(np.cos(w))); q = p + way(w) * long * .45; crack(p, q, thick, thick * .75); crack(q, q + way(w + g.choice((-.4, .4))) * long * .55, thick * .75, thick * .25)
            if share > .6: crack(q, q + way(w + g.choice((-1, 1))) * long * .4, thick * .5, thick * .25)
    mask = mask * on; c.lay(mask, CRACK * 3); c.rough = np.where(on > .5, .95, c.rough); c.spared = np.maximum(getattr(c, 'spared', 0), mask); c.bare = np.maximum(c.bare, mask)
def fallen_out(c, on, d, way):
    """A pane that has fallen out: a black hole, with splinters left in its frame. d: as for `pane`; way: along the pane."""
    teeth = .14 + .5 * np.abs((way * .62 + .3 * np.sin(way * 2.3)) % 1 - .5) * (1.6 + np.sin(way * 1.7 + 1)); c.lay(on * step(.04, -.04, d), DARK * .25); c.lay(on * step(0, -.05, d) * step(.04, -.04, -d - teeth), rgb(150, 166, 166)); c.rough = np.where(on * (d < 0) > .5, .95, c.rough)
def worn(c, pale=CREAM * 1.16, rub=.85, stain=.5, seed=5, wide=.3, runs=(.6, 1, 1)):
    """A plate that has been used: its edges are rubbed pale, most of all those that one sees from above, and large calm stains lie on it, drawn out along an axis by `runs` (less than 1: longer)."""
    c.lay(stain * step(.46, .62, cloud(c.P * V(*runs), .24, seed + 20, 2)), mix(c.col, EARTH, .75)); c.lay(rub * np.exp(-(c.edge / wide) ** 2) * (.5 + .5 * step(.4, .54, cloud(c.P, .5, seed, 2))) * (.25 + .75 * step(-.1, .6, c.N[:, 2])), pale)
def seam(c, on, d, w=.13, k=.8):
    """The gap between two plates, wide enough to be seen from where one plays."""
    c.lay(on * k * np.exp(-(d / w) ** 2), DARK * .8)
def sooty(c, on, colour):
    """Darkens towards a colour, and leaves alone what is darker already."""
    new = mix(c.col, colour, on); c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col)
def burnt(c, fires, holes):
    """What a fire leaves, few and large, each one blot: black at its heart, thinning out in streaks that the wind has drawn to the back and up the walls, a little brown round it; thin smoke over all the rest. holes: torn by a shell, ragged, with bare metal on the lip that looks at the sun. The army's colour stays clean, and so does what `c.spared` names."""
    if not fires and not holes: return
    on = (1 - c.team) * (1 - getattr(c, 'spared', 0)); wall = step(.75, .5, np.abs(c.N[:, 2])); near = np.max([1 - np.sqrt(((c.x - x) * np.where(c.x < x, .6, .95)) ** 2 + (c.y - y) ** 2 + ((c.z - z) * np.where(c.z > z, .6, 1)) ** 2) / r for x, y, z, r in fires] + [c.x * 0 - 9], 0)
    streak = (1 - wall) * cloud(c.P * V(.28, 1.5, 1), .7, 61, 3) + wall * cloud(c.P * V(1.3, 1, .3), .7, 62, 3); k = 1.25 * near + 1.5 * (streak - .5) + .1 * np.exp(-(c.edge / .4) ** 2)
    sooty(c, on * .34 * step(.44, .62, cloud(c.P * V(.5, 1, 1), .3, 66, 2)), SOOT); sooty(c, on * step(-.25, .15, k) * .5, BROWNED); sooty(c, on * step(-.05, .48, k) * .96, CHAR * 1.2); c.bare = np.maximum(c.bare, on * step(.0, .4, k))
    flat, side = np.abs(c.N[:, 2]) > .6, np.abs(c.N[:, 1]) > .6
    for i, (x, y, z, r) in enumerate(holes):
        d = c.P - V(x, y, z); a, b = np.where(flat | side, d[:, 0], d[:, 1]), np.where(flat, d[:, 1], d[:, 2]); far = np.where(flat, d[:, 2], np.where(side, d[:, 1], d[:, 0])); way = np.arctan2(b, a); g = np.random.default_rng(40 + i).uniform(0, 6.3, 5)
        q = np.hypot(a * .85, b) / (r * (1 + sum(w * np.sin(way * n + t) for w, n, t in zip((.22, .18, .1, .05, .03), (2, 3, 5, 8, 13), g)))) + 9 * (np.abs(far) > 1); c.lay(on * band(.94, 1.16 + .22 * np.sin(way * 3 + g[0]), q, .07) * step(-.5, .7, np.cos(way - 2.2)) * .6, NAKED); c.lay(on * step(1.04, .92, q), CHAR * .6); c.lies -= on * step(1.2, 1, q)
def star(x, y, r, notch=.56):
    """How far a place is from a star with five points, r from its middle to each of them and notch * r to the corners between. Inside it is below 0."""
    q, a = np.hypot(x, y), np.abs((np.arctan2(x, y) + np.pi / 5) % (np.pi * .4) - np.pi / 5); d = notch * r * V(np.sin(np.pi / 5), np.cos(np.pi / 5)) - V(0, r); n = V(-d[1], d[0]) / np.hypot(*d); return q * np.sin(a) * n[0] + (q * np.cos(a) - r) * n[1]
def within(a, b, corners):
    """How far a place lies outside of a polygon without inward corners, which are given against the clock."""
    p = np.array(corners, float); d = unit(np.roll(p, -1, 0) - p); return np.max([(a - x) * v - (b - y) * u for (x, y), (u, v) in zip(p, d)], 0)
def pierced(at, half=.24, wide=.17, n=4):
    """The paint of a muzzle in the army's colour: at each of these ways from its root n dark slots round it, so that one sees two from everywhere."""
    def skin(c):
        army(c); q = np.hypot(c.b, c.c); round_ = ((np.arctan2(c.b, c.c) / 2 / np.pi * n) % 1 - .5) * 2 * np.pi / n * q
        for a in at: c.lay(step(.04, -.04, rounded(c.a, round_, (a - half, a + half, -wide, wide), .1)) * step(.9, .6, np.abs(c.LN[:, 0])), DARK * .8)
    return skin
def bright(k, skin=army):
    """The army's colour on what leans away from the light: painted lighter by so much, since the drawing lays the colour over the paint."""
    def paint(c): skin(c); c.col = c.col * k
    return paint
def raised(sheets, k, M=np.eye(4)):
    """What looks up looks up a little more than it does (k: how much of the way), so that the light finds it as it finds a flat roof. M: where it will stand."""
    up = M[:3, :3].T @ V(0, 0, 1)
    for sh in sheets: on = sh.normal @ up > .1; sh.normal = np.where(on[:, None], unit(sh.normal * (1 - k) + up * k), sh.normal)
    return sheets
def barred(h, v):
    """The strip of the tracks: nearly black, with one pale bar across on each link and nothing that runs along it, so that one sees them run from in front too. In place of `kit.links`."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE * v.look['links'], indexing='ij'); t = np.abs(x % 1 - .5) * 2; out, side = y < kit.OUTSIDE[1], y < kit.BESIDE[1]; ends = step(1.02, .9, np.abs(y / kit.OUTSIDE[1] - .5) * 2)
    bar = step(.42, .3, t) * ends; k = np.where(out, .08 + 1.15 * bar + .5 * np.exp(-((x % 1 - .37) / .06) ** 2) * bar, np.where(side, .2 + 1.1 * step(.6, .45, t), .2)); return np.array(v.look['track'])[None, None] * k[..., None], np.where(out, .9 - .9 * bar, .5)
kit.links = barred
def line(c, on, d, w=.075, k=.5): c.col = c.col * (1 - k * on * np.exp(-(d / w) ** 2))[:, None]
def door(c, on, x0, x1, z0, z1, x=None):
    """A door of the armoured kind: a seam all round, a pressed cross below the window, hinges before and a grip behind."""
    x = c.x if x is None else x; high = z1 - z0 - 1.3; d = rounded(x, c.z, (x0, x1, z0, z1), .35); seam(c, on, d, .1, .75); c.col = c.col * (1 + .07 * on * step(.05, -.1, d))[:, None]
    a, b = (x - x0) / (x1 - x0), (c.z - z0 - .35) / high; inside = step(.09, .15, a) * step(.91, .85, a) * step(.02, .1, b) * step(.98, .9, b) * on
    u, w = (x - (x0 + x1) / 2) / (x1 - x0 - 1.1) * high * .75, c.z - z0 - .35 - high / 2
    for s in (1, -1):
        k = (w - s * u) / math.hypot(1, high * .75 / (x1 - x0 - 1.1)); c.col = c.col * (1 + inside * (.75 * np.exp(-(k / .2) ** 4) - .45 * np.exp(-((k + .28) / .1) ** 2)))[:, None]
    grip = rounded(x, c.z, (x0 + .25, x0 + .95, z0 + high + .45, z0 + high + .72), .1); c.lay(on * step(.05, -.05, grip), DARK)
    for z in (z0 + .6, z0 + high + .2): h = rounded(x, c.z, (x1 - .32, x1 + .22, z, z + .45), .08); c.col = c.col * (1 + on * (.2 * step(.03, -.05, h) - .25 * np.exp(-((h - .1) / .06) ** 2)))[:, None]


# ---------------------------------------------------------------- the body that both have
SILL, BELT, ROOF, SIDE = 3.9, 7.9, 10.72, 6.6
def wide(z): return SIDE - max(z - BELT, 0) * .09      # the sides lean inwards above the belt
def louvre(v, main, at, a, b, pale, hurt=0, bars=(-.85, 0, .85), cut=.07):
    """A louvre in a pale frame, on the matrix `at`: a and b: half its length and half its width; its bars lie across. hurt: 1 or -1, the side (of Y) at which the fire has come out: there frame and plate are gone in ragged teeth, and what is left of the bars stands bent in the black hole. cut: how wide edges are cut off, 0 for few faces."""
    W = .36
    def frame(c): main(c); c.lay(step(W, W - .1, c.edge), pale * 1.02); c.lay(step(W - .1, W - .02, c.edge) * step(.9, .97, c.N[:, 2]), DARK * .6); c.lies -= step(.12, .2, c.edge); c.spared = .8
    def bar(c): main(c); c.lay(c.all * .7, pale); c.spared = .85
    if not hurt:
        v.box((-a, a), (-b, b), (-.1, .16), frame, at=[at]); v.box((-.17, .17), (.3 - b, b - .3), (-.1, .25), bar, w=.08, at=[at @ put((x, 0, 0)) for x in bars]); return
    M = at @ np.diag([1., hurt, 1, 1])                                 # from here on Y looks to the burnt side
    hole = [(a - .5, .25 - b), (a - .42, -.1 * b), (a - .04, .06 * b), (a + .08, .3 * b), (a * .93, .52 * b), (a * 1.05, .78 * b), (a * .96, 1.02 * b), (a * .7, 1.1 * b), (a * .5, 1.36 * b), (a * .26, 1.38 * b), (a * .1, 1.16 * b), (-a * .16, 1.12 * b), (-a * .42, 1.27 * b), (-a * .66, 1.2 * b), (-a * .8, .96 * b), (-a * 1.1, .84 * b), (-a * 1.12, .6 * b), (-a * .94, .42 * b), (.45 - a, .2 * b), (.5 - a, .25 - b)]
    v.stack([(x, y) for x, y in hole], [(-.05, 0), (.07, 0)], lambda c: (c.lay(c.all, CHAR * .45), np.subtract(c.lies, 1, out=c.lies), np.add(c.bare, 1, out=c.bare)), at=M, w=0)
    def strip(c): c.lay(c.all, pale * 1.02); c.lay(step(-.2, .5, c.b / b + .5 * (cloud(c.P, .9, 71, 2) - .5)) * .75, BROWNED * .55); c.bare, c.spared = c.all * .5, .7
    def rod(c): c.lay(c.all, pale * .9); c.lay(band(.3, .6, c.b / b * .5 + .5, .1) * .8, BROWNED * .6); c.lay(step(c.b.max() - .5, c.b.max() - .3, c.b) * .9, NAKED); c.bare, c.spared = c.all * .5, .9
    for x, y in (((a - W, a), (-b, .02 * b)), ((-a, W - a), (-b, .16 * b)), ((W - a, a - W), (-b, W - b))): v.box(x, y, (-.1, .2), strip, at=[M], w=cut)
    v.box((-W / 2, W / 2), (0, b * .62), (-.1, .12), strip, w=cut, at=[M @ put((a - W / 2, .02 * b, .1), turned(('x', 7), ('z', -9)))])          # the frame, bent up where it has torn
    for x, long, up, side in zip(bars, (1.25, .6, 1.02), (4, 9, 3), (5, -14, -7)): v.box((-.17, .17), (0, b * long), (-.12, .12), rod, w=cut, at=[M @ put((x, .3 - b, .16), turned(('x', up), ('z', side)))])
def eye(v, at, state='lit'):
    """A headlamp: a pane with round corners in a nearly black frame, which leans back so that one sees it from above. Lit it is the brightest thing on the whole face. Or 'cracked', or 'dead'."""
    def skin(c):
        c.lay(c.all, DARK * .35); d = rounded(c.b, c.c, (-.5, .5, -.42, .42), .3); on = step(.03, -.05, d) * step(.6, .9, c.LN[:, 0]); c.lay(on, {'lit': LIGHT, 'cracked': rgb(205, 205, 190), 'dead': DARK * .2}[state]); c.bare, c.spared = c.all, c.all; c.lies -= 1; c.rough[:] = .5
        if state != 'lit': [c.lay(on * step(.07, .02, np.abs(c.b * np.cos(w) + c.c * np.sin(w) - at_ + .05 * np.sin(9 * c.c))), DARK * .4 if state == 'cracked' else IRON * .8) for w, at_ in ((.35, .22), (1.15, -.1), (2.5, .2))]
    v.box((-.14, .14), (-.8, .8), (-.7, .7), skin, w=.07, at=[at], fine=1.6)
def pipe(v, at, state=None):
    """The air pipe beside the windscreen: slim, its top square and flat with a dark mouth. Hit, it is 'burnt', or 'gone': then only its flange is left, round a hole."""
    grey = lambda c: (c.lay(c.all, camo(c, SAND * 1.15, CREAM * 1.1, SAND * .9, .3, 14)), worn(c, CREAM, seed=14, stain=.6), c.lay(step(.3, .1, c.a) * .5, CREAM), state == 'burnt' and (sooty(c, step(-.2, 1.5, c.a + 1.6 * (cloud(c.P, .8, 15, 2) - .5)) * .95, CHAR * 1.5), setattr(c, 'bare', c.all * .7)))
    def stub(c): grey(c); q = np.hypot(c.b, c.c); c.lay(step(.62, .56, q), CHAR * .4); c.lay(band(.56, .7, q, .04) * step(.5, .9, c.LN[:, 0]) * .7, NAKED); c.spared = .8; c.lies -= step(.7, .6, q)
    if state == 'gone': v.round([(-.3, .95), (.16, .95), (.2, .6), (.2, 0)], at @ put(turn=UP), stub, cols=12, w=.06); return
    M = at @ put(turn=turned(('y', -5), ('x', 4))) if state else at; v.round([(-.3, .84), (.14, .84), (.2, .58), (2.9, .56)], M @ put(turn=UP), grey, cols=10, w=.05)
    def cap(c): c.a = c.c + 3.3; grey(c); top = step(.8, .9, c.LN[:, 2]); c.lay(top, SAND * .8); c.lay(top * step(.14, .2, c.edge), CHAR * .5); c.bare = np.maximum(c.bare, .8 * (c.edge < .2)); c.lay((1 - top) * band(-.66, -.46, c.c, .04) * .7, DARK); c.lies -= top
    v.box((-.5, .5), (-.5, .5), (-.75, .5), cap, w=.05, at=[M @ put((0, 0, 3.3))])
def front(v, main, dark, hurt=None):
    """All before the windscreen: mudguards that fall away to the outside, the bonnet with its louvre, the pale grille between two white lamps, the air pipe on the right. main: the paint of the bonnet. hurt: what has become of it: `side`, at which the louvre has burnt out, `lamps`, the left one and the right one, and `pipe`; the bonnet has sprung open a little about its hinge below the windscreen. Out: where the bonnet begins at the windscreen, for a plate that lies on it."""
    hurt = hurt or {}
    v.hull([(-9.6, 5.9), (-9.6, 4.2), (-8.6, 3.5), (11.8, 3.5), (12.9, 4.4), (12.9, 6)], 4.2, UNDER, fine=.5)
    arch = [(12.5, 5.6), (11.9, 6.35), (8.9, 6.35), (7.8, 5.7), (7, SILL), (5.6, SILL)]
    def guard(c):
        main(c); worn(c, seed=9); nose = step(.6, .8, c.N[:, 0]); up = step(.5, .8, c.N[:, 2]); side = step(.6, .9, np.abs(c.N[:, 1])); c.lay(nose * .8, CREAM * 1.12)
        for i in range(3): d = rounded(c.a + .5 * (c.c - 6.3), c.c, (6.35 + i * .55, 6.6 + i * .55, 5.4, 6.9), .1); c.lay(side * step(.05, -.05, d) * .9, DARK * .8)
        seam(c, up, c.a - 6.4); beside = np.abs(c.b) - 3.5 - .8 * np.clip((12.9 - c.a) / 7.2, 0, 1); c.lay(up * step(.34, .2, beside) * .88, DARK * .8)          # the gap to the bonnet
    inner = [(5.6, 8.2), (13, 7.3), (13.35, 6.8), (13.2, 5.6), *arch]; outer = [(5.6, 7.9), (12.3, 7.1), (12.75, 6.6), (12.65, 5.6), *arch]
    v.add(solid([[(x, y, z) for x, z in o] for y, o in ((3.5, inner), (SIDE, outer))]), guard, both=True)
    def nose(c):
        main(c); worn(c, CREAM * 1.2, seed=12); n = step(.6, .85, c.N[:, 0]); up = step(.6, .9, c.N[:, 2]); c.lay(step(.6, .9, np.abs(c.N[:, 1])) * .88, DARK * .8); c.lay(n * .92, CREAM * 1.24); c.spared = n * .85
        for i in range(4): c.lay(n * step(.05, -.05, rounded(c.b, c.c, (i * .88 - 1.58, i * .88 - 1.06, 5.7, 7.02), .24)), DARK * .35)          # few and bold, so that one counts them from where one plays
        seam(c, up, np.abs(np.abs(c.b) - 2.5 + (c.a - 13) * .05), .1, .45)                            # two grooves along it
    bonnet = hinged((5.7, 0, 8.3), ('x', 1.4), ('y', -2)) if hurt else np.eye(4)
    v.hull([(5.7, 5.5), (13.35, 5.5), (13.45, 7), (12.9, 7.5), (5.7, 8.5)], [3.9, 3.5, 3.5, 3.4, 4.3], nose, at=bonnet)
    lean = np.degrees(np.arctan2(1, 7.2)); on_it = lambda x, y=0, up=0: bonnet @ put((x, y, 8.5 - (x - 5.7) / 7.2 + up), turned(('y', lean)))
    louvre(v, main, on_it(10.1), 1.9, 2.05, CREAM, hurt.get('side', 0))
    for y, state in zip((2.62, -2.62), hurt.get('lamps', ('lit', 'lit'))): eye(v, bonnet @ put((13.42, y, 6.42), about('y', -14)), state)
    v.round([(-.3, .4), (.1, .38), (.18, 0)], [put((12.98, s * 5.5, 6.3), about('z', s * 11)) for s in (1, -1)], rgb(226, 158, 52), cols=8, w=.03)
    v.box((-.1, .1), (-.95, .95), (-.4, .4), lambda c: c.lay(c.all, DARK * .9), w=.08, at=[put((12.96, s * 5.2, 6.3), about('z', s * 11)) for s in (1, -1)])
    v.round([(-.2, .34), (.1, .32), (.16, 0)], [put((12.98 + .07, s * 4.75, 6.3), about('z', s * 11)) for s in (1, -1)], rgb(222, 220, 204), cols=8, w=.03)
    pipe(v, put((8.1, -5.4, 7.8)), hurt.get('pipe'))
    for s in (1, -1): v.box((12.5, 13.5), (s * 2.6 - .3, s * 2.6 + .3), (4.35, 4.95), UNDER, w=.06, fine=.4)                                                                # what the bumper hangs on
    v.box((6.3, 7.2), (3.6, 4.1), (7.9, 8.3), dark, both=True, w=.08, fine=.6); return on_it(5.7)
def bumper(v, hurt=False):
    """In the army's colour. Hit, it hangs on the left one of its two holders."""
    M = hinged((13.3, 2.6, 4.7), ('x', -7)) if hurt else np.eye(4)
    def skin(c): army(c); c.lay(step(.05, -.05, rounded(c.b, c.c, (-1.3, 1.3, 4.45, 5), .2)) * step(.6, .9, c.LN[:, 0]), DARK)
    v.hull([(13.3, 3.55), (14, 3.55), (14.4, 4.3), (14.4, 5.35), (13.3, 5.35)], [3.1, 3.1, 3.9, 3.9, 3.9], skin, at=M); return M
def cabin(c, main, back, hurt=False):
    """The paint of the cabin: a windscreen in two panes in a pale frame, windows in the doors. back: x where it ends; doors stand from there to the front. hurt: both panes are cracked; or 'out': the right one has fallen out."""
    main(c); worn(c, seed=7); ahead = step(.6, .9, c.N[:, 0]); side = step(.6, .9, np.abs(c.N[:, 1])); c.lay(ahead * .85, CREAM * 1.16); pane(c, ahead, rounded(np.abs(c.y), c.z, (.3, 5.35, 8.75, 10.4), .35), (c.z - 8.7) / 1.7)
    if hurt == 'out': fallen_out(c, ahead * (c.y < 0), rounded(-c.y, c.z, (.3, 5.35, 8.75, 10.4), .35), c.y + c.z); cracks(c, ahead * step(.05, -.05, rounded(c.y, c.z, (.3, 5.35, 8.75, 10.4), .35)), c.y, c.z, ((3.2, 9.6, 2.5),), .11)
    elif hurt: cracks(c, ahead * step(.05, -.05, rounded(np.abs(c.y), c.z, (.3, 5.35, 8.75, 10.4), .35)), c.y, c.z, ((3.2, 9.7, 2.5), (-3.6, 9.45, 1.7), (-1.2, 9.9, .9)), .11)
    for a, b in back: pane(c, side, rounded(c.x, c.z, (a, b, 8.45, 10.35), .42), (c.z - 8.4) / 1.9)
def lid(c, main, pale=IVORY * 1.06):
    """The paint of a roof: another tone than the bonnet's, grooves along it, dark gaps round it, `pale` where it is rubbed."""
    main(c); worn(c, pale, seed=3, stain=.35); up = step(.8, .9, c.N[:, 2]); seam(c, up, np.abs(c.y) - 3.8, .11, .7); c.lay(up * step(3.9, 4, np.abs(c.y)) * .35, pale * .94)
def visor(v, pale=IVORY * 1.04): v.hull([(4.9, 10.45), (6.05, 10.45), (5.95, 10.72), (4.9, 10.93)], 6.1, lambda c: (c.lay(c.all, pale), seam(c, 1, c.x - 5.02, .1)))
def mirrors(v, main, sides=(1, -1), folded=None):
    """folded: by so many degrees to the back."""
    for s in sides:
        M = put((6, s * 6.5, 0), None if folded is None else about('z', -s * folded)); w = sorted((s * .65, s * 1.95))
        v.box((.15, .5), w, (8.35, 10.4), lambda c: (c.lay(c.all, IVORY * 1.06), c.lay(step(.8, .95, c.LN[:, 0]), IVORY * 1.8), c.lay(step(-.8, -.95, c.LN[:, 0]) * step(.12, .2, c.edge), GLASS * .8, .2)), w=.12, at=[M])
        for a, b in ((8.5, 8.7), (10.2, 10.1)): v.tube([(-.1, -s * .15, a), (.25, s * .8, b)], .1, OLIVE, 4, at=M)
