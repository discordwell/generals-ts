# What is left of a vehicle when it is dead, made out of its own program (battlemaster.py, humvee.py ..): the same plates and the same paint, with few faces, burnt out, and with holes one looks into. wrecks.py has a line for each.
#
# The game lets a wreck lie for some seconds before it sinks, and there are many: so at most 2,000 triangles and one picture of 256 points. `Wreck(program)` runs the program of the living one with a toolbox that cuts no edges and has few corners in its round things, and takes its pieces over.
# Each is painted as ever, in its old place on the vehicle, and then burnt (`burnt`), so joints, hatches and marks are still to be seen in the soot, also on what hangs or has been torn off.
import importlib, json, struct, sys
from vehicles import kit
from vehicles.kit import *
from things import things

TOOLBOX = {k: getattr(kit, k) for k in ('SIZE', 'PAD', 'STRIP', 'Sky', 'drop_hidden', 'lying', 'meshes', 'light', 'links', 'pack', 'extras', 'write')}; CUBE = kit.solid, kit.lathe, kit.grid, kit.Vehicle.wheel, kit.Vehicle.cog          # as they are before a vehicle's program changes them for itself
def unrusted(v, c, a, light=kit.light):
    """The toolbox paints `v.soot` in its own way, in rust. What a wreck keeps there is painted already (`burnt`)."""
    kept, v.soot = v.soot, []
    try: return light(v, c, a)
    finally: v.soot = kept
TOOLBOX['light'] = unrusted
CHAR, SMOKED, SCORCHED, ASH, IRON, BROWN, OXIDE = rgb(11, 11, 11), rgb(27, 28, 28), rgb(43, 37, 32), rgb(122, 124, 122), rgb(112, 110, 104), rgb(80, 58, 43), rgb(50, 39, 32)


# ---------------------------------------------------------------- few faces
def needed(at, no, tol):
    """Which rows of a net one would miss: not those nearer than `tol` to the straight line between their neighbours, unless an edge is there."""
    left = list(range(len(at)))
    def cost(i):
        a, b, c = left[i - 1], left[i], left[i + 1]; d = at[c] - at[a]; t = np.clip(((at[b] - at[a]) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1)[:, None]
        return max(np.linalg.norm(at[b] - at[a] - t * d, axis=-1).max() / tol, (1 - (unit(no[a] * (1 - t) + no[c] * t + 1e-9) * no[b]).sum(-1)).max() / .12)
    while len(left) > 2:
        k = [cost(i) for i in range(1, len(left) - 1)]; i = int(np.argmin(k))
        if k[i] >= 1: break
        del left[i + 1]
    return left
def fewer(tol):
    """`grid` without the rows and columns that one does not miss."""
    def grid(at, normal, hard=((), ())):
        at, normal = np.asarray(at, float), np.asarray(normal, float); r = needed(at, normal, tol); c = needed(at.transpose(1, 0, 2), normal.transpose(1, 0, 2), tol); g = CUBE[2](at[np.ix_(r, c)], normal[np.ix_(r, c)]); way = lambda a, axis: np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=axis), axis=-1).mean(1 - axis))]
        lines = [[(w[i] + w[min(i + 1, len(w) - 1)]) / 2 for i in h] for w, h in ((way(at, 0), hard[0]), (way(at, 1), hard[1]))]; g.edge = lambda q: np.min([np.full(len(q), 9.)] + [np.abs(q[:, k] - x) for k in (0, 1) for x in lines[k]], 0); return g
    return grid

def rim(v, at, r, wide, paint=None, tyre=.2, cols=14, deep=.25, both=True, **k):
    """In place of `Vehicle.wheel`: what the fire has left of a road wheel, a flat disc on a short drum."""
    v.add(CUBE[1]([(-.1, r * .94), (wide / 2, r * .94), (wide / 2, 0)], 8, 0.), hub(r * .94), [put(p, LEFT) for p in at], both=both, fine=.9)
def toothless(v, at, r, wide, teeth=11, paint=None, **k): rim(v, [at], r, wide)
def hub(r, bare=.78):
    """Paint of a wheel whose rubber has burnt: a black rim, dark rusty steel with holes, and a hub. Dark: a pale disc is the brightest thing low on a wreck, and a toy's wheel."""
    def skin(c):
        q, turn, n = np.hypot(c.b, c.c) / r, np.arctan2(c.b, c.c) * 3 / np.pi, cloud(c.P, .5, 33, 2); c.lay(c.all, CHAR * 1.5); c.lay(step(bare + .04, bare - .04, q), mix(SMOKED * 1.1, OXIDE, step(.35, .6, n))); c.lay(.7 * band(bare - .12, bare - .02, q, .04) * step(.35, .55, n), IRON * .55)
        c.lay(step(.13, .09, np.hypot(q - bare * .62, ((turn + .5) % 1 - .5) * np.pi / 3 * q)), CHAR * .5); c.lay(step(.24, .18, q), SMOKED * 1.6); c.lies -= 1
    return skin
def rubber(r, wide, lugs=0, arc=(0, 360), rim=.66, few=False):
    """What is left of a tyre about X, as (its net, its paint): a band from `rim` of its radius to r, torn off at both ends of `arc` (degrees, from Y towards Z). lugs: how many bars would stand off all round it. few: for one that stands below a hull: pointed bars, and nothing on its inner side."""
    from_, to = np.radians(arc); whole = to - from_ > 6.2; h = wide / 2
    if lugs: step_ = 2 * np.pi / lugs; k = np.arange(int(round((to - from_) / step_))); a = np.concatenate([[from_ + (i + x) * step_ for x in ((.2, .75) if few else (.05, .5, .62, .93))] for i in k]); high = np.tile((1, .84) if few else (1, 1, .86, .86), len(k)) * r
    else: a = np.linspace(from_, to, max(4, int(round((to - from_) / (2 * np.pi / 11)))) + 1); high = r * (1 - .05 * (np.arange(len(a)) % 3 == 1))
    if whole: a, high = np.r_[a, a[0] + 2 * np.pi], np.r_[high, high[0]]
    out = np.c_[0 * a, np.cos(a), np.sin(a)]; row = lambda x, q: out * np.reshape(q, (-1, 1)) + V(x, 0, 0); X = V(1, 0, 0); net = lambda p, q, n: CUBE[2](np.stack([p, q], 1), np.stack([n, n], 1)); low = np.full(len(a), r * rim)
    sheets = [net(row(-h, high), row(h, high), out), net(row(h, high), row(h, low), out * 0 + X)] + ([] if few else [net(row(-h, low), row(-h, high), out * 0 - X)])
    if not whole: sheets += [face(np.array([row(x, q)[i] for x, q in ((-h, low), (h, low), (h, high), (-h, high))][::s]), s * np.cross(out[i], X)) for i, s in ((0, 1), (-1, -1))]
    def skin(c):
        q, way = np.hypot(c.b, c.c) / r, np.arctan2(c.c, c.b) - from_; n = cloud(c.P, .5, 34, 2); c.lay(c.all, CHAR * (1.3 + .9 * n)[:, None]); top = np.abs(c.LN[:, 0]) < .5
        bar = way / (2 * np.pi) * lugs % 1 if lugs else (way * 1.7 + .5 * (c.a > 0)) % 1; c.lay(top * (step(.5, .42, np.abs(bar - .275)) if lugs else .6 * step(.3, .24, np.abs(bar - .5)) * step(.06, .12, np.abs(c.a) / h)) * step(.25, .5, n), rgb(64, 62, 58)); c.lay(.5 * step(rim + .12, rim, q), SCORCHED); c.lies -= 1; c.bare = c.all * .5
    return sheets, skin

def flat(rings, w=0):
    """`solid` without cut edges. All its rows stay, since some divide it up again by their number."""
    few, kit.grid = kit.grid, CUBE[2]
    try: return CUBE[0](rings, 0)
    finally: kit.grid = few

def living(program, hurt=True, tol=.14, **k):
    """The vehicle as its own program makes it, in few faces."""
    who = importlib.import_module(f'vehicles.{program}'); swap = {id(CUBE[0]): flat, id(CUBE[1]): lambda profile, cols=16, w=0: CUBE[1](profile, max(6, min(cols, 12)), 0), id(CUBE[2]): fewer(tol)}; done = []
    for m in [m for n, m in list(sys.modules.items()) if n.startswith('vehicles.') and n != __name__]:
        for name, f in list(vars(m).items()):
            if id(f) in swap: done.append((m, name, f)); setattr(m, name, swap[id(f)])
    kit.Vehicle.wheel, kit.Vehicle.cog = rim, toothless
    try: v = who.make(hurt, **k)
    finally: kit.Vehicle.wheel, kit.Vehicle.cog = CUBE[3:]; [setattr(*q) for q in done]
    for m in [m for n, m in list(sys.modules.items()) if n.startswith('vehicles.') and n != __name__]:          # its own soot and holes stay away: another fire has gone over it
        for name in FLAMES: f = getattr(m, name, None); f is not None and f.__code__.co_varnames[:1] == ('c',) and setattr(m, name, lambda *a, **k: None)
    for p in v.pieces: p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    return v
FLAMES = 'charred', 'burn', 'burns', 'burnt', 'burnt_out', 'singe', 'scorch', 'scarred', 'struck', 'smeared', 'blaze', 'shot', 'shots', 'blown', 'gash', 'stream', 'sooty', 'torn'          # what the parts of our vehicles call the painting of it


# ---------------------------------------------------------------- the wreck
def hinged(at, *turns):
    """Turns about a place, which stays where it is."""
    return put(at, turned(*turns)) @ put(-V(*at))
GONE = 'gone'
class Wreck(things.Thing):
    """program: the file of the living one; old: more words for its `make`. lean: how its hull lies now, a matrix. turns: what turned with the turret is still there. moved: f(part, middle, size) says of each single piece what has become of it: None, it is where the hull is; GONE; or a matrix. runs: the same for its tracks, left and right; or f(middle of the left one) that says both, for who has four.
    fires: (x, y, z, radius), where it was hottest and grey ash lies. soot: the same, where the fire came out and all is black. saved: where its old paint is still on it. left: how much of the field in the army's colour has not burnt, or the places (x, y, z, radius) where it has not: it is full there and gone elsewhere, since a thin coat of it over its white would be pale pink. field: how bright it is there: 1 for a wreck whose rules have OkToChangeModelColor; all others are never coloured in a match and drawn with the field as it is painted, which then has to be dull. All places are those on the living one. least: pieces smaller than this are gone. most: triangles. shift: how far ahead of the living one's middle the game has the middle of its wreck, or (x, y, z). flies: it turns over in the air, so one sees it from below too. seams: ((x, y), (x, y)), joints between plates where the living one's turret hid that there is nothing. marks: (x, y, z, radius), what one has to read whatever has burnt round it, such as a red cross: soot only in thin streaks."""
    def __init__(v, program, lean=None, turns=False, moved=None, runs=(None, None), fires=(), soot=(), saved=(), left=0., least=1.1, hurt=True, tol=.14, seed=0, most=1400, old={}, shift=0., seams=(), flies=False, field=.5, marks=(), **look):
        super().__init__(SMOKED, size=256, army=True, **dict(dict(side=.5, deep=.26, rim=.1, dusty=0, bright=1.08), **look)); v.on('body'); v.without, v.leaned, v.left, v.seed, v.most = ['solid'], np.eye(4) if lean is None else lean, left, seed, most
        v.fires, v.soot, v.saved, v.black, v.bends, v.tones, v.blasts, v.field = list(fires), list(soot), list(saved), [], [], [], [], field          # black: what looks away from all light in the end, since even black paint is dark grey in the sun
        v.was, v.shift, v.seams, v.flies, v.marks = living(program, hurt, tol, **old), np.broadcast_to(shift, 3) * (1 if np.ndim(shift) else V(1, 0, 0)), seams, flies, list(marks)
        for p in v.was.pieces:
            if p.turns and not turns or not p.sheets: continue
            P = np.concatenate([sh.at[sh.tri].reshape(-1, 3) for sh in p.sheets]); size = np.sort(np.ptp(P, axis=0))[::-1]; mid = lambda M: M[:3, :3] @ P.mean(0) + M[:3, 3]; part = p.part if isinstance(p.part, str) else p.part[0]
            if size[0] < least: continue
            now = [(M, moved(part, mid(M), size) if moved else None) for M in p.places]; now = [(M, v.leaned if S is None else S) for M, S in now if S is not GONE]
            for group in v.unlike(now, mid) if size[0] > 4 else [now]:
                if group: v.take(p.sheets, p.paint, group, p.fine)
        for q in (v.was.tracks[i:i + 4] for i in range(0, len(v.was.tracks), 4)):
            for S, M in zip(runs(q[0][1].at.mean(0)) if callable(runs) else runs, (np.eye(4), FLIP)):
                if S is not GONE: v.belt([sh for _, sh, _ in q], (v.leaned if S is None else S) @ M)
    def unlike(v, now, mid):
        """Places that share a piece of the picture, apart where the fire has dealt with them unlike each other."""
        heat = lambda M: np.array([max([-1.] + [1 - np.linalg.norm(mid(M) - V(*q[:3])) / q[3] for q in spots]) for spots in (v.fires, v.soot, v.saved)]); groups = []
        for M, S in now:
            for g in groups:
                if np.abs(heat(g[0][0]) - heat(M)).max() < .3: g.append((M, S)); break
            else: groups.append([(M, S)])
        return groups
    def usual(v):
        """How bright the paint of the living one is in the middle."""
        if not hasattr(v, 'middle'): k, w = np.array(v.tones).T; i = np.argsort(k); v.middle = float(k[i][np.searchsorted(np.cumsum(w[i]), w.sum() / 2)])
        return v.middle
    def take(v, sheets, paint, places, fine=1.):
        """A piece of the living one: painted where it was, and then moved. places: (where it was, how it has been moved)."""
        M0 = places[0][0]
        for sh in sheets: T = sh.at[sh.tri]; q = Canvas(M0, T.mean(1), sh.normal[sh.tri].mean(1), np.full(len(T), 9.)); paint(q); v.tones += list(zip(q.col.mean(1), np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)))
        def skin(c):
            q = Canvas(M0, c.L, c.LN, c.edge); paint(q); c.col, c.team, c.rough, c.bare, c.spared = q.col, unburnt(q, v), q.rough, q.bare, getattr(q, 'spared', 0); burnt(c, q, v)
        v.pieces.append(kit.Piece(v.part, False, [Sheet(q.at, q.normal, q.flat, q.tri, q.edge) for q in sheets], [S @ M for M, S in places], skin, fine))
    def add(v, sheets, paint=None, at=None, both=False, fine=1., raw=False):
        """Something that only the wreck has, where it lies now. raw: its paint is as it should be, and is not burnt any more."""
        places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); coat = v.painter(paint)
        def skin(c): coat(c); c.lies -= .85; c.spared = getattr(c, 'spared', 0); raw or burnt(c, c, v)
        v.pieces.append(kit.Piece(v.part, False, sheets, [v.lean @ M for M in places] + [FLIP @ v.lean @ M for M in places if both], skin, fine))
    def belt(v, sheets, M):
        """A track of the living one, now one body: its links are painted along its way."""
        at, n = (q.reshape(-1, 2, 3) for q in (sheets[0].at, sheets[0].normal)); r = needed(at, n, .3); at, n = at[r], n[r]; (a, b), side = at.transpose(1, 0, 2), n * 0 + unit(at[0, 1] - at[0, 0]); ins = -.45 * n[:, 0]
        v.pieces.append(kit.Piece(v.part, False, [CUBE[2](np.stack(q, 1), m) for q, m in (((a, b), n), ((b, b + ins), side), ((a, a + ins), -side), ((a + ins, b + ins), -n))], [M], lambda c: links(c, a), .8))
    def chain(v, path, y, at=None, thick=.55):
        """A track that has run off or is torn: a band along `path`, (x, z), from y[0] to y[1], with both its ends."""
        p = np.array(path, float); d = unit(np.gradient(p, axis=0)); n = np.c_[-d[:, 1], d[:, 0]] * thick / 2; row = lambda q, y: np.c_[q[:, 0], np.full(len(q), y), q[:, 1]]; a, b = p + n, p - n
        v.add(CUBE[0]([[row(a, y[0])[i], row(a, y[1])[i], row(b, y[1])[i], row(b, y[0])[i]] for i in range(len(p))], 0), lambda c: links(c, row(p, 0)), at, raw=True, fine=.8)
    def wheel_(v, r, wide, at, tyre=0, lugs=0, few=False):
        """A wheel that lies or stands by itself, its X out of its outer side. tyre: how many degrees of its rubber are left, those on the ground if it stands; lugs: how many bars it had all round."""
        if not tyre: v.add(CUBE[1]([(-wide / 2, r), (wide / 2, r), (wide / 2, 0)], 10, 0.), hub(r), at, raw=True); return
        h, k, down = wide / 2, r * .68, np.linalg.inv((v.lean @ at)[:3, :3]) @ V(0, 0, -1); a = np.degrees(np.arctan2(down[2], down[1])); v.add(CUBE[1](([] if few else [(-h * .9, 0)]) + [(-h * .9, k), (h * .85, k), (h * .5, k * .72), (h * .5, 0)], 8 if few else 10, 0.), hub(k, .95), at, raw=True); sheets, skin = rubber(r, wide, lugs, (a - tyre / 2, a + tyre / 2), few=few); v.add(sheets, skin, at, raw=True, fine=.8)
    def leaning(v, x, y, r, wide, tilt=38, way=0, **k):
        """A wheel that has come off and leans on the hull beside it: its middle is at (x, y), its rim stands on the ground, its outer side looks up and away from the hull. tilt: degrees by which it stands off from lying flat, so that no dune covers it."""
        s, w = np.sign(y), np.radians(tilt); z = r * np.sin(w) + .5 * wide * np.cos(w) * .2; d = V(np.sin(np.radians(way)) * np.sin(w), s * np.cos(np.radians(way)) * np.sin(w), np.cos(w)); v.wheel_(r, wide, along((x, y, z), V(x, y, z) + d), **k)
    def splayed(v, wheels, r, wide, steer=0, **k):
        """Wheels burnt to their rims, whose axles have given way: their outer sides look up. wheels: (x, y, degrees), where each stands on the ground now."""
        for x, y, a in wheels: s, w = np.sign(y), np.radians(a); v.wheel_(r, wide, along((x, y, r * np.cos(w) + wide / 2 * np.sin(w) * .6), (x + steer, y + s * np.cos(w) * 3, r * np.cos(w) + wide / 2 * np.sin(w) * .6 + 3 * np.sin(w))), **k)
    def plate(v, outline, at, thick=.16, bend=0., paint=None):
        """A lid or a piece of plate by its outline (x, y), lying on `at`; bend: by how many degrees its far half along x is bent up."""
        o = np.array(outline, float); mid = (o[:, 0].min() + o[:, 0].max()) / 2; w = np.radians(bend); rise = lambda z: np.c_[np.where(o[:, 0] > mid, mid + (o[:, 0] - mid) * np.cos(w) - z * np.sin(w), o[:, 0]), o[:, 1], np.where(o[:, 0] > mid, (o[:, 0] - mid) * np.sin(w) + z * np.cos(w), z)]
        v.add(CUBE[0]([rise(-thick / 2), rise(thick / 2)], 0), paint or (lambda c: (c.lay(c.all, rgb(120, 116, 108)), c.lay(.6 * step(.45, .6, cloud(c.P, .3, 51, 2)), SCORCHED * 1.5))), at)
    def bend(v, f, on=None):
        """Its plates are bent once all is painted. f: where each place on the living one has gone to. Edges are divided where that wants it, and what has been bent gets flat faces with folds between them. on: how what it lies on has been moved, if that is not the hull."""
        A = v.leaned if on is None else on; B = np.linalg.inv(A); v.bends.append(lambda P: f(P @ B[:3, :3].T + B[:3, 3]) @ A[:3, :3].T + A[:3, 3])
    def caved(v, x, y, z, r, deep, way=(0, 0, -1)):
        """A dent, or with `deep` below 0 a bulge, r wide."""
        v.bend(lambda P: P + V(*way) * (deep * np.clip(1 - np.linalg.norm(P - V(x, y, z), axis=1) / r, 0, 1) ** 1.3)[:, None])

def links(c, path, pitch=1.5):
    """Links of a burnt track, on a belt that goes along `path`."""
    a, d = path[:-1], np.diff(path, axis=0); long = np.linalg.norm(d, axis=1); t = np.clip(((c.L[:, None] - a) * d * V(1, 0, 1)).sum(-1) / np.maximum(long ** 2, 1e-9), 0, 1); far = np.linalg.norm((c.L[:, None] - a - t[..., None] * d) * V(1, 0, 1), axis=-1); i = far.argmin(1); u = (np.r_[0, np.cumsum(long)[:-1]] + t * long)[np.arange(len(t)), i]
    k = np.abs(u / pitch % 1 - .5) * 2; flat = np.abs(c.LN[:, 1]) < .5; c.lay(c.all, CHAR * 1.3); c.lay(step(.82, .6, k) * np.where(flat, 1, .75), mix(IRON * .85, rgb(66, 58, 50), step(.4, .62, cloud(c.P, .22, 31, 2)))); c.lies -= 1; c.rough[:] = .95; c.bare = c.all * .6


# ---------------------------------------------------------------- fire
Wreck.ink, Wreck.rust, Wreck.chalk, Wreck.marks = 0., 1., 1., ()          # chalk: how evenly the edges of all plates are pale: 1 all along, 0 only here and there, broad and ragged, where paint is left and no soot has run. ink: how black the middle of each plate has burnt, between edges that stay paler; rust: how brown the scorched steel is. The sun of a map makes all that is brown half as bright again
def unburnt(q, v):
    """Where the army's colour is left."""
    if not q.team.any(): return q.team
    n = cloud(q.P * V(.7, 1, 1), .34, 77 + v.seed, 3)
    if np.ndim(v.left): return q.team * step(-.06, .06, np.max([1 - np.linalg.norm(q.P - V(*p), axis=1) / r for *p, r in v.left], 0) + 1.1 * (n - .5))
    k = np.interp(v.left, (0, .02, .5, .95, 1), (2, .72, .5, .3, -1)); return q.team * step(k - .05, k + .05, n)
def burnt(c, q, v):
    """What a fire leaves of all paint, calm and in large soft fields: soot and brown scorched steel; pale ash where it was hottest, most of it on what lies flat; black where it came out; and the old paint, dull, only where `saved` says so. Joints, lids and marks stay a little lighter or darker than what lies round them. q: the same points on the living one."""
    if not hasattr(v, 'under'): q.col = q.col * (1 - .6 * np.clip(q.team - c.team, 0, 1))[:, None]          # the army's colour is painted on white, and none of that may be left where it has burnt
    P, up = q.P, step(.2, .85, c.N[:, 2]); tone = np.clip(q.col.mean(1) / v.usual(), .2, 1.5)[:, None] ** 1.15; soft = lambda size, n: cloud(P * V(.8, 1, 1), size, n + v.seed, 3); edge = np.exp(-(c.edge / .3) ** 2)
    def near(spots, rough, long=1.): n = cloud(P * V(1 / long, 1, 1), .22, 11 + v.seed, 4) - .5; return np.max([np.full(len(P), -9.)] + [1 - np.linalg.norm((P - V(*p)) * V(1 / long, 1, 1), axis=1) / r for *p, r in spots], 0) + rough * n
    hard = 1 - v.chalk; heat, kept, black = near(v.fires, 2. + .6 * hard, 1.5), near(v.saved, .8 + .9 * hard), near(v.soot, 2.2, 1.7)
    for a, b in v.seams: a, b = V(*a), V(*b); d = b - a; t = np.clip((P[:, :2] - a) @ d / (d @ d), 0, 1); tone = tone * (1 - .75 * (up > .5) * np.exp(-(np.linalg.norm(P[:, :2] - a - t[:, None] * d, axis=1) / .2) ** 2))[:, None]
    for M, o, blown in v.blasts:                                          # in rays of unlike length, pale at the hole and black where they end
        if not blown: continue
        I = np.linalg.inv(M); p = P @ I[:3, :3].T + I[:3, 3]; w, turn, k = np.arctan2(p[:, 1], p[:, 0]), np.arctan2(o[:, 1], o[:, 0]), np.hypot(p[:, 0], p[:, 1]); i = np.argsort(turn); d = k - np.interp(w, np.r_[turn[i] - 2 * np.pi, turn[i], turn[i] + 2 * np.pi], np.tile(np.hypot(*o[i].T), 3))
        ray = .25 + 1.5 * np.clip(cloud(np.stack([np.cos(w), np.sin(w), 0 * w + v.seed], 1), 1.1, 15, 3) * 1.6 - .45, 0, 1); t = d / (blown * ray) + (np.abs(p[:, 2]) > 2.5) * 9; heat = np.maximum(heat, .6 - 1. * t); black = np.maximum(black, .55 - 1.3 * np.abs(t - 1.1))
    here = (step(.5, .64, soft(.2, 23) + .22 * np.clip(kept, 0, 1) - .3 * np.clip(black, 0, .6)) * step(.3, .5, soft(.9, 24))) * hard; wide = .2 + 1.1 * soft(.45, 25); edge = edge * v.chalk + here * np.exp(-(c.edge / wide) ** 2); pale = np.exp(-(c.edge / .55) ** 2) * v.chalk + here * np.exp(-(c.edge / (wide + .3)) ** 2)
    brown = lambda t: t.mean() + (t - t.mean()) * v.rust; col = mix(SMOKED, brown(SCORCHED), step(.35, .65, soft(.12, 1))); col = mix(col, brown(BROWN), .4 * np.exp(-(c.edge / .6) ** 2) * step(.5, .68, soft(.3, 7))); col = mix(col, ASH, (.8 - .2 * hard) * step(-.05 + .07 * hard, .5 - .18 * hard, heat) * (.15 + .85 * up)) * tone
    least, most = q.col.min(1), q.col.max(1); col = mix(col, np.minimum(q.col, .8) * .62, .75 * c.spared * step(.4, .65, 1 - least / np.maximum(most, 1e-3)))          # a red star or cross is still to be seen
    col = mix(col, np.minimum(q.col, .8) * V(.82, .8, .76), .92 * step(-.15 + .17 * hard, .3 - .12 * hard, kept) * (1 - step(-.3, .2, heat))); col = mix(col, CHAR * (.5 + .7 * tone), .93 * step(.05, .6, black)); col = mix(col, IRON * 1.5, (.6 - .1 * hard) * edge * (.3 + .7 * up) * step(.34, .54, soft(.5, 3)))
    if v.ink: rest = np.clip(kept, 0, .8) * .3 + np.clip(heat, 0, 1) * up * .16 + .3 * pale; col = col * V(.985, 1.02, .96) * (1 - v.ink * step(.62, .42, soft(.15, 21) + rest))[:, None]
    for *p, r in v.marks: k = step(1, .9, np.linalg.norm(P - V(*p), axis=1) / r); n = cloud(P * V(.35, 1.6, 1), .8, 61 + v.seed, 3)[:, None]; col = mix(col, np.minimum(q.col, .8) * V(.4, .41, .4) * (.72 + .28 * tone.clip(0, 1)) * (1 - .6 * step(.52, .66, n)), k)
    c.col = np.where(c.team[:, None] > .5, q.col * v.field * (.55 + .6 * soft(.3, 5))[:, None], col); c.rough[:] = .95; c.lies -= .85; c.bare = np.maximum(c.bare, .7)


# ---------------------------------------------------------------- holes
def bore(v, M, plan, deep, lip=(), reach=2., blown=5., floor=None, inner=None, up=.8, on=None, more=()):
    """A hole that one looks into: M is its place on the living one, Z out of it; plan: its corners (x, y), without inward ones. What lies there is cut away, `deep` down, and the hole gets walls and a floor of its own, in paint of its own. lip: how high the plate has been bent up at each corner, or down if below 0, and `reach`: how far from the hole that begins. blown: how far ash and then soot have been blown out of it over the plate. on: how what it goes into has been moved, if that is not the hull. A wreck sinks by two units a second, and the ground comes up through a floor that lies deep while the rim still stands out of it: .9 is enough, since it is black (`depths` paints more of it). more: plans of notches and cracks that run out of it, each without inward corners. Out: where it is now."""
    S = v.leaned if on is None else on
    o = np.array(plan, float); n = len(o); o, lip = (o, lip) if area(np.c_[o, np.zeros(n)])[2] > 0 else (o[::-1], lip[::-1]); H = np.linalg.inv(S @ M); pieces, cuts = [], []
    for q in (o, *(np.array(q, float) for q in more)): q = q if area(np.c_[q, np.zeros(len(q))])[2] > 0 else q[::-1]; d = np.roll(q, -1, 0) - q; m = np.c_[d[:, 1], -d[:, 0]] / np.linalg.norm(d, axis=1)[:, None]; cuts.append((q, m, (m * q).sum(1)))
    def through(sh, H):
        for _, m, off in cuts: sh = pierced(sh, H, m, off, deep, up)
        return sh
    for p in v.pieces:
        if getattr(p, 'pit', False): pieces.append(p); continue
        whole, cut = [], []
        for place in p.places:
            made = [through(sh, H @ place) for sh in p.sheets]; (cut.append((place, made)) if any(a is not b for a, b in zip(made, p.sheets)) else whole.append(place))
        if whole: pieces.append(kit.Piece(p.part, False, p.sheets if not cut else [Sheet(q.at, q.normal, q.flat, q.tri, q.edge) for q in p.sheets], whole, p.paint, p.fine))
        for place, made in cut:                                          # paint goes by the first place of a piece, so a piece cut on its second one is painted as if it stood at the first
            pieces.append(kit.Piece(p.part, False, [q if q not in p.sheets else Sheet(q.at, q.normal, q.flat, q.tri, q.edge) for q in made], [place], p.paint, p.fine))
    v.pieces = pieces; at = S @ M; high = np.resize(np.array(lip, float), n) if len(lip) else np.zeros(n); walls, floors = [], []
    for i, (q, m, _) in enumerate(cuts):
        for a, b, no in zip(q, np.roll(q, -1, 0), m):
            kept = [(0., 1.)]
            for j, (_, m_, off) in enumerate(cuts):                      # no wall stands where a notch goes on
                if i == j: continue
                s, e = (m_ @ a - off), (m_ @ b - off); lo, hi = 0., 1.
                for f, g in zip(s, e):
                    if f >= 0 and g >= 0: lo, hi = 1., 0.
                    elif f > 0: lo = max(lo, f / (f - g))
                    elif g > 0: hi = min(hi, f / (f - g))
                if hi > lo: kept = [(x, y) for u, w in kept for x, y in ((u, min(w, lo)), (max(u, hi), w)) if y - x > 1e-3]
            walls += [face(np.array([(*(a + (b - a) * t_), z) for t_, z in ((x, 0), (x, -deep), (y, -deep), (y, 0))]), V(*-no, 0.)) for x, y in kept]
        floors.append(face(np.c_[q * (1 + (.4 + 1.6 * np.clip(high, 0, None)) / np.linalg.norm(q, axis=1))[:, None] if not i else q, np.full(len(q), -deep - .015 * i)], V(0, 0, 1.)))
    v.black += floors          # the floor is wider than the hole, most where the plate is bent up: one looks onto black there, and not onto the ground that comes up within a wreck that sinks
    def sides(c): c.lies -= 2; c.lay(c.all, SCORCHED * .9); c.lay(step(-.25 * deep, -.9 * deep, c.c + .5 * deep * (cloud(c.P, .6, 41, 2) - .5)), CHAR * .5); c.bare = c.all; c.rough[:] = .95
    def below(c): c.lies -= 2; c.lay(c.all, CHAR * .4); c.bare = c.all; c.rough[:] = .95
    for sh, paint, fine in ((walls, inner or sides, .7), (floors, floor or below, 1.1 if floor else .5)): v.pieces.append(kit.Piece(v.part, False, sh, [at], paint, fine)); v.pieces[-1].pit = True
    v.blasts.append((M, o, blown))
    if len(lip):
        I, H, turn = np.linalg.inv(M), M, np.unwrap(np.arctan2(o[:, 1], o[:, 0])); k = np.resize(np.array(lip, float), n); far = np.linalg.norm(o, axis=1)
        def f(P):
            q = P @ I[:3, :3].T + I[:3, 3]; w = (np.arctan2(q[:, 1], q[:, 0]) - turn[0]) % (2 * np.pi) + turn[0]; rim_, high = (np.interp(w, np.r_[turn, turn[0] + 2 * np.pi], np.r_[a, a[0]]) for a in (far, k)); d = np.hypot(q[:, 0], q[:, 1]) - rim_
            return P + H[:3, 2] * (high * np.clip(1 - d / reach, 0, 1) ** 1.4 * np.where(q[:, 2] < 0, np.clip(1 + q[:, 2] / deep, 0, 1), np.clip(2 - q[:, 2], 0, 1)))[:, None]
        v.bend(f, S)
    return at

def depths(r, lit=0, wall=.3, teeth=0, fallen=(), seed=0, tone=1.):
    """Paint for the floor of a shallow hole, r wide, by which one looks far down: its wall goes on below the rim, lit on one side (`lit`, degrees from X) and lost in the dark across; teeth: how many of the ring on which a turret turned; fallen: (x, y, half its length, half its width, degrees, how bright), torn plates that lie down there. It looks away from all light, so it is painted brighter than it will be."""
    def skin(c):
        c.lies -= 2; c.bare = c.all; c.rough[:] = .95; c.lay(c.all, CHAR * .4); q, w = np.hypot(c.a, c.b) / r, np.arctan2(c.b, c.a); n = cloud(c.P, .7, 91 + seed, 3); side = np.clip(.5 + .62 * np.cos(w - np.radians(lit)), 0, 1)
        c.lay(.9 * side * step(1 - wall * (.5 + side), 1 - .25 * wall, q + .16 * (n - .5)), mix(IRON * .95, rgb(84, 70, 56), step(.45, .65, n)) * tone)
        if teeth: k = np.abs(w * teeth / (2 * np.pi) % 1 - .5) * 2; c.lay(side * step(1 - wall - .16, 1 - wall - .08, q) * step(1 - .3 * wall, 1 - .45 * wall, q) * step(.5, .7, k) * .7, CHAR * .7)
        for x, y, a, b, turn, k in fallen: t = np.radians(turn); u, s = (c.a - x) * np.cos(t) + (c.b - y) * np.sin(t), (c.b - y) * np.cos(t) - (c.a - x) * np.sin(t); d = np.maximum(np.abs(u) - a, np.abs(s + .3 * b * u / a) - b * (.6 - .4 * u / a) - .5 * (n - .5)); c.lay(step(.06, -.06, d) * step(.34, .46, n) * (.5 + .5 * step(-a, a, u)), IRON * .7 * k)
    return skin

def collar(v, at, r, spans, flare=.35, paint=None):
    """What stands of a torn ring: at: its middle, Z along its axis; spans: lists of (degrees, height), one for each piece that is left of it; flare: how far it leans outwards for its height."""
    def skin(c): n = cloud(c.P, .5, 92, 3); c.lay(c.all, mix(SMOKED * 1.2, IRON * .8, step(.45, .62, n))); c.lay(.8 * step(.5, .38, n), CHAR * 1.3); c.lay(.8 * step(.34, .1, c.edge) * step(.4, .55, n), IRON * 1.3); c.lies -= .6; c.bare = c.all
    for span in spans:
        w, h = np.radians([a for a, _ in span]), np.array([z for _, z in span]); out = np.c_[np.cos(w), np.sin(w), 0 * w]; low, high = out * r, out * (r + flare * h)[:, None] + V(0, 0, 1) * h[:, None]
        for k in (1, -1): v.add([CUBE[2](np.stack([low + out * .08 * k, high + out * .04 * k], 1), np.stack([out * k] * 2, 1), ((), (0,)))], paint or skin, at, raw=True)

def pierced(sh, H, normal, off, deep, up):
    """The sheet without what lies in a hole; itself, if nothing does. H: into the space of the hole."""
    q = sh.at @ H[:3, :3].T + H[:3, 3]; T = q[sh.tri]; out = ((T[:, :, None, :2] * normal).sum(-1) - off).min(1).max(1) < -1e-6; hit = np.nonzero(out & (T[..., 2].max(1) > -deep) & (T[..., 2].min(1) < up))[0]
    if not len(hit): return sh
    stay, extra, tri, n = np.ones(len(sh.tri), bool), [], [], len(sh.at)
    for t in hit:
        left, parts = np.eye(3), []
        for m, o in zip(normal, off):
            s = (left @ T[t])[:, :2] @ m - o; a, b = clipped(left, s), clipped(left, -s)
            if len(b) > 2: parts.append(b)
            left = a
            if len(left) < 3: break
        if len(left) < 3: continue
        stay[t] = False
        for f in parts: tri += [(n, n + i, n + i + 1) for i in range(1, len(f) - 1)]; extra.append((f, sh.tri[t])); n += len(f)
    if stay.all(): return sh
    grow = lambda a: np.concatenate([a] + [f @ a[t] for f, t in extra]); g = Sheet.__new__(Sheet); g.at, g.normal, g.flat, g.edge, g.tri = grow(sh.at), grow(np.asarray(sh.normal)), grow(sh.flat), sh.edge, np.concatenate([sh.tri[stay], np.array(tri, int).reshape(-1, 3)]); big = np.linalg.norm(np.cross(g.at[g.tri[:, 1]] - g.at[g.tri[:, 0]], g.at[g.tri[:, 2]] - g.at[g.tri[:, 0]]), axis=1) > 1e-4; g.tri = g.tri[big]; return g
def clipped(f, s):
    """The part of a flat polygon where s is not above 0. f: its corners in shares of a triangle's."""
    out = []
    for i in range(len(f)):
        j = (i + 1) % len(f)
        if s[i] <= 0: out.append(f[i])
        if (s[i] < 0) != (s[j] < 0) and s[i] != s[j] and s[i] != 0: out.append(f[i] + (f[j] - f[i]) * s[i] / (s[i] - s[j]))
    return np.array(out).reshape(-1, 3)
def round_(r, n=10, turn=0., rough=0., seed=1): a = np.radians(turn) + np.arange(n) * 2 * np.pi / n; k = r * (1 + rough * np.random.default_rng(seed).uniform(-1, .3, n)); return list(zip(k * np.cos(a), k * np.sin(a)))
def square(x, y): return [(x[0], y[0]), (x[1], y[0]), (x[1], y[1]), (x[0], y[1])]


# ---------------------------------------------------------------- the file
class Around:
    """A `Sky` that is all round."""
    def __init__(s, sky): s.sky = sky
    def of(s, at, normal, turns, n=90, low=0, *a, **k): return s.sky.of(at, normal, turns, n * 2, -1, *a, **k)
def spared_for(v, sky):
    """`drop_hidden`, and then the pieces that show least for their triangles, until no more than `v.most` are left."""
    drop = lambda sky: TOOLBOX['drop_hidden'](v, Around(sky) if v.flies else sky); before = {sh: sh.tri for p in v.pieces for sh in p.sheets}; drop(sky); up = V(.35, .35, .87)
    def worth(p):
        T = [(sh.at @ M[:3, :3].T + M[:3, 3])[sh.tri] for sh in p.sheets for M in p.places if len(sh.tri)]; n = sum(len(t) for t in T)
        seen = sum(np.abs(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) @ up).sum() for t in T) / 2
        return (np.inf if n and (getattr(p, 'pit', False) or seen > 90 or min(np.abs(t[..., 1]).mean() for t in T) > 4.5 and max(t[..., 2].max() for t in T) < 7) else 2 * seen / max(n, 1)), n          # its pits, tracks and wheels stay, and its hull: else one sees the ground through them
    told = [(*worth(p), i) for i, p in enumerate(v.pieces)]; total = sum(n for _, n, _ in told); gone = set()
    for _, n, i in sorted(told):
        if total <= v.most: break
        total -= n; gone.add(i)
    if gone:
        v.pieces = [p for i, p in enumerate(v.pieces) if i not in gone]
        for p in v.pieces:
            for sh in p.sheets: sh.tri = before.get(sh, sh.tri)
        drop(kit.Sky(v))
    print('left out', len(gone), 'pieces')

def folded(at, normal, uv, tri, bends, least=.12):
    """The finished net with everything bent (`Wreck.bend`)."""
    if not bends: return [at, normal, uv, tri]
    def go(P):
        for f in bends: P = f(P)
        return P
    for _ in range(3):                                                   # an edge is divided if its middle would else lie more than `least` away from where it belongs, in both faces that share it
        new = go(at); a, b = tri, np.roll(tri, -1, 1); mid = go((at[a] + at[b]).reshape(-1, 3) / 2).reshape(-1, 3, 3); off = np.linalg.norm(mid - (new[a] + new[b]) / 2, axis=2) > least
        if not off.any(): break
        grown, tris, n = [[at], [normal], [uv]], [tri[~off.any(1)]], len(at); made = {}
        def half(i, j):
            k = (min(i, j), max(i, j))
            if k not in made: made[k] = n + len(made); [g.append((q[i] + q[j])[None] / 2) for g, q in zip(grown, (at, normal, uv))]
            return made[k]
        for t, o in zip(tri[off.any(1)], off[off.any(1)]):
            while not (o[0] and (not o[2] or o[1])): t, o = np.roll(t, -1), np.roll(o, -1)
            i, j, k = t; x = half(i, j)
            if not o[1]: tris.append([(i, x, k), (x, j, k)])
            elif not o[2]: y = half(j, k); tris.append([(x, j, y), (i, x, y), (i, y, k)])
            else: y, z = half(j, k), half(k, i); tris.append([(i, x, z), (x, j, y), (z, y, k), (x, y, z)])
        at, normal, uv, tri = *(np.concatenate(g) for g in grown), np.concatenate([np.array(t).reshape(-1, 3) for t in tris])
    new = go(at); flat = lambda P: unit(np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]) + 1e-12); before, after = flat(at), flat(new); bent = (before * after).sum(1) < .997; loose = tri[bent].ravel(); n = len(at)
    tri = tri.copy(); tri[bent] = n + np.arange(len(loose)).reshape(-1, 3); new, uv = np.r_[new, new[loose]], np.r_[uv, uv[loose]]; no = normal[loose]; f = np.repeat(after[bent], 3, 0); normal = np.r_[normal, np.where((no[:, 2] < -.9)[:, None], no, f)]
    use, tri = np.unique(tri, return_inverse=True); return [new[use], normal[use], uv[use], tri.reshape(-1, 3)]

def finish(v, path, model, grey=False):
    """Paints it and writes the file."""
    for k, f in TOOLBOX.items(): setattr(kit, k, f)
    def meshes(v):
        for sh in v.black: sh.normal = np.broadcast_to(V(0, 0, -1.), sh.at.shape)
        out = {k: folded(*q, v.bends) for k, q in TOOLBOX['meshes'](v).items()}
        for q in out.values(): q[0] = q[0] + v.shift
        return out
    things.TOOLBOX = kit.SIZE, kit.Sky, spared_for, kit.lying; kit.PAD, kit.meshes = 2, meshes
    try: return things.finish(v, path, model, model, grey)
    finally: [setattr(kit, k, f) for k, f in TOOLBOX.items()]
