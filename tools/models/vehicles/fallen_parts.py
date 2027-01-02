# What aircraft want beside wreck_parts.py when they have come down: a body that has broken in two, with a ragged edge and a dark inside that one looks into, each half where it has come to lie; wings and blades torn off. First made for the Chinook (wrecks_air.py).
from vehicles.wreck_parts import *
from vehicles import wreck_parts
from vehicles import air          # only now: it changes the toolbox for who flies, and wreck_parts has kept it as it was

BLADE, INSIDE = rgb(74, 72, 66), rgb(34, 31, 28)
RUSTED, BARED = rgb(96, 62, 40), rgb(158, 156, 148)          # what comes to light along a torn edge
Wreck.plumes, Wreck.eaves, Wreck.worn, Wreck.blotched = (), 5., 0., 0.          # plumes: soot out of a window, (x, side, z of its sill, half its width, how high it goes); eaves: y where the wall meets the roof; worn: how much of its edges is bare metal and rust; blotched: how pale the places are where the paint has come off light metal

wing = air.Wing.__init__
def whole(w, *a, **k):
    """A wing numbers the corners of its net itself, so none of them may be left out while it does."""
    now, air.grid = air.grid, CUBE[2]
    try: wing(w, *a, **k)
    finally: air.grid = now
air.Wing.__init__ = whole

light, fire = wreck_parts.TOOLBOX['light'], wreck_parts.burnt
def unrusted(v, c, a):
    """The toolbox paints `v.soot` in its own way, in rust. What a wreck keeps there is painted already."""
    kept, v.soot = v.soot, []
    try: return light(v, c, a)
    finally: v.soot = kept
def burnt(c, q, v):
    """The army's colour is painted on white. It is full where it is left and gone where it has burnt (`left` is how much of it stays): a thin coat of it over white would be pale pink, and where none is left there must be no white roof (v.under: the paint that comes out below it)."""
    q.spared = getattr(q, 'spared', 0); c.spared = getattr(c, 'spared', 0); own = c is not q and q.team.any()
    if own: worn = np.interp(v.left, (0, .02, .5, .95, 1), (2, .72, .5, .3, -1)); c.team = q.team * step(worn - .05, worn + .05, cloud(q.P * V(.7, 1, 1), .34, 77 + v.seed, 3)); gone = (q.team - c.team)[:, None]; q.col = q.col * (1 - .55 * gone) if v.under is None else mix(q.col, v.under, gone[:, 0])
    fire(c, q, v)
    if own: c.col = np.where(c.team[:, None] > .5, q.col * v.field, c.col)
    for x, side, z, wide, high in v.plumes:          # out of a window and up the wall, over the edge of the roof and on
        P, roof = q.P, step(.5, .8, q.N[:, 2]); up = P[:, 2] - z + roof * np.clip(v.eaves - side * P[:, 1], 0, None); d = np.abs(P[:, 0] - x + 1.2 * (cloud(P * V(.5, 1, .3), .6, 94, 2) - .5)) / (wide * (.8 + .5 * np.clip(up / high, 0, 1)))
        c.col = mix(c.col, CHAR * 1.2, .94 * np.maximum(step(.35, .6, q.N[:, 1] * side), roof * (P[:, 1] * side > 0)) * step(1.25, .5, d) * step(-.5, .1, up) * step(high * 1.3, high * .4, up + high * .7 * (cloud(P * V(1.3, 1, .25), .8, 95, 2) - .5)))
    if v.blotched: c.lies -= .6; c.col = mix(c.col, BARED * .62, v.blotched * step(.55, .63, cloud(q.P * V(.55, 1, 1), .3, 97 + v.seed, 3)) * step(.2, .7, c.N[:, 2]))
    if v.worn: e, k = c.edge + .5 * (cloud(q.P, 1.1, 92, 2) - .5), step(.44, .56, cloud(q.P * V(.6, 1, 1), .26, 93 + v.seed, 3)); c.lay(.55 * v.worn * k * step(.8, .35, e), RUSTED); c.lay(v.worn * k * step(.42, .2, e), BARED)
wreck_parts.TOOLBOX['light'], wreck_parts.burnt = unrusted, burnt

def bore(v, M, plan, deep, *a, **k):
    """`wreck_parts.bore`, in which no snow and no sand comes to lie: a hole stays black."""
    def sides(c): c.lay(c.all, wreck_parts.SCORCHED * .9); c.lay(step(-.25 * deep, -.9 * deep, c.c + .5 * deep * (cloud(c.P, .6, 41, 2) - .5)), CHAR * .5); c.bare = c.all; c.lies -= 2
    def below(c): c.lay(c.all, CHAR * .4); c.bare = c.all; c.lies -= 2
    return wreck_parts.bore(v, M, plan, deep, *a, **(dict(inner=sides, floor=below) | k))

def sunk(at, down, ahead=0., left=0.):
    """How a body lies that is `down` by so much at a place (x, y), and whose nose and left side hang so many degrees."""
    return put((*at, -down), turned(('x', -left), ('y', ahead))) @ put((-at[0], -at[1], 0))
def stand(v, wheels, r, wide, kind='blocks', cols=12, under=None, **k):
    """Wheels that hold a wreck up, or that lie beside it. wheels: (x, y, up, out, deep): where the middle of each is, by how many degrees its outer side looks up and by how many its front is turned out, and how deep it has sunk in. under: what undoes a `bend` that would move them too."""
    _, skin = wheel_off(r, wide, kind, **k); h, rim_ = wide / 2, (k.get('rim') or .52) * r; out = [(-h * .9, 0), (-h * .9, r), (h * .85, r), (h, r * .84), (h * .92, rim_), (h * .6, rim_ * .9), (h * .6, 0)]; at = []
    for x, y, up, turn, deep in wheels: u, t, s = np.radians(up), np.radians(turn), np.sign(y); mid = V(x, y, r * np.cos(u) + wide / 2 * np.sin(u) - deep); at.append((np.eye(4) if under is None else under) @ along(mid, mid + 3 * V(-np.sin(t) * np.cos(u), s * np.cos(t) * np.cos(u), np.sin(u))))
    v.round(out, at, skin, cols, w=0, raw=True)
def sheeting(tone, seed=1, black=.52):
    """Paint of a plate that has been torn off: what is left of its old colour, black where the fire has been, and along its edge bare metal and rust, here and there."""
    def skin(c):
        P = c.L + seed * 7.7; k, e = cloud(P, .22, 51, 3), c.edge + .6 * (cloud(P, .9, 52, 2) - .5); c.lay(c.all, tone * (.8 + .4 * cloud(P, .5, 53, 2))[:, None]); c.lay(.7 * step(.7, .3, e) * step(.45, .58, k), RUSTED); c.lay(step(black - .03, black + .05, k), CHAR * 1.6); c.lay(step(.36, .16, e) * step(.36, .5, cloud(P, .4, 54, 2)), BARED); c.lies -= .7; c.bare = c.all
    return skin

def coarsely(least):
    """What is bent is divided only where it would else lie more than `least` beside its place: a wall that bulges needs no more."""
    wreck_parts.folded = lambda *a: FOLDED(*a, least=least)
def in_halves(lo, hi, behind, ahead):
    """A body whose frame has given way between x = lo and hi on the living one: what lies behind is moved by one matrix and what lies ahead by another, each as it is; only the strip between is bent. Instead of `Wreck.bend`, for the whole of it."""
    def folded(at, normal, uv, tri, bends):
        C, X = np.c_[at, normal, uv], at[:, 0]; T = X[tri]; zones, out, n = [[C[tri[T.max(1) <= lo]]], [C[tri[T.min(1) >= hi]]], [C[tri[(T.min(1) >= lo) & (T.max(1) <= hi)]]]], [], 0; both = lambda f, x, a, b: (lambda g: clipped(g, b(g @ x)) if len(g) > 2 else g)(clipped(f, a(f @ x)))
        for t in tri[((T.min(1) < lo) & (T.max(1) > lo)) | ((T.min(1) < hi) & (T.max(1) > hi))]:
            x = X[t]
            for zone, f in zip(zones, (clipped(np.eye(3), x - lo), clipped(np.eye(3), hi - x), both(np.eye(3), x, lambda q: lo - q, lambda q: q - hi))): zone += [(f @ C[t])[None, [0, i, i + 1]] for i in range(1, len(f) - 1)]
        for zone, M in zip(zones, (behind, ahead, None)):
            q = np.concatenate(zone).reshape(-1, 8); P, N = q[:, :3], q[:, 3:6]; go = lambda P, M: P @ M[:3, :3].T + M[:3, 3]
            if M is not None: P, N = go(P, M), N @ M[:3, :3].T
            else: w = np.clip((P[:, :1] - lo) / (hi - lo), 0, 1); P = (1 - w) * go(P, behind) + w * go(P, ahead); G = P.reshape(-1, 3, 3); f = np.repeat(unit(np.cross(G[:, 1] - G[:, 0], G[:, 2] - G[:, 0]) + 1e-12), 3, 0); N = np.where(N[:, 2:] < -.9, N, f)
            q, t = np.unique(np.round(np.c_[P, N, q[:, 6:]], 5), axis=0, return_inverse=True); out.append((q, t.reshape(-1, 3) + n)); n += len(q)
        q, t = (np.concatenate(a) for a in zip(*out)); return [q[:, :3], q[:, 3:6], q[:, 6:], t[np.linalg.norm(np.cross(q[t[:, 1], :3] - q[t[:, 0], :3], q[t[:, 2], :3] - q[t[:, 0], :3]), axis=1) > 1e-4]]
    wreck_parts.folded = folded
FOLDED = wreck_parts.folded

def buried(v, deep=1.3):
    """Without the faces that lie deeper in the ground than `deep`: nobody sees them, not even on a slope."""
    for p in v.pieces:
        for sh in p.sheets: sh.tri = sh.tri[np.max([(sh.at @ M[2, :3] + M[2, 3])[sh.tri].max(1) for M in p.places], 0) > -deep]
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    v.pieces = [p for p in v.pieces if p.sheets]; return v

def unrusting(): wreck_parts.SCORCHED, wreck_parts.ASH = rgb(40, 39, 38), rgb(104, 106, 106)          # an aircraft is not of iron

def off(program, pick, lean=None, air=False, at=(0, 0, 0), without=(), **k):
    """What flies off and turns over in the air, as `flying` in wrecks.py: those pieces of the living one of which pick(part, middle) is true. Its middle comes to lie `at` by itself, one end of it is black and the other has its old paint."""
    def one():
        if air: unrusting()
        v = Wreck(program, turns=True, flies=True, runs=(GONE, GONE), lean=lean, hurt=not air, moved=lambda part, m, s: None if pick(part, m) else GONE, **(dict(most=700) | k)); v.without += without; return middled(v, at)
    return one
def middled(v, to=(0, 0, 0)):
    """Its middle moved there, and the fire at one end of it."""
    at = lambda M: np.concatenate([(sh.at @ Q[:3, :3].T + Q[:3, 3])[sh.tri].reshape(-1, 3) for p in v.pieces for sh in p.sheets for Q in [M @ q for q in p.places]]); P, old = at(np.eye(4)), at(np.linalg.inv(v.leaned)); v.shift = V(*to) - (P.min(0) + P.max(0)) / 2
    lo, hi = old.min(0), old.max(0); long = np.linalg.norm(hi - lo); v.soot = v.soot or [(*(lo * .25 + hi * .75), long * .3)]; v.saved = v.saved or [(*(lo * .8 + hi * .2), long * .6)]; return v

def round_about(q):
    """The corners of the smallest body round places (x, y), against the clock."""
    q = q[np.lexsort((q[:, 1], q[:, 0]))]
    def half(points):
        out = []
        for p in points:
            while len(out) > 1 and np.cross(np.r_[out[-1] - out[-2], 0], np.r_[p - out[-1], 0])[2] <= 1e-6: out.pop()
            out.append(p)
        return out[:-1]
    return np.array(half(q) + half(q[::-1]))

# ---------------------------------------------------------------- wheels that have been torn off
Wreck.under, Wreck.field = None, .5          # field: how bright the army's field is. In a match a wreck on the ground never gets its army's colour (its rules lack OkToChangeModelColor) and is drawn with this as it is: brighter, and it has white patches. What still falls is coloured
ROAD, GREY, DISH = rgb(146, 135, 108), rgb(104, 104, 103), rgb(126, 122, 112)
def wheel_off(r, wide, kind='lorry', pale=1., dish=DISH, rim=None, seed=0, few=False):
    """A wheel about its X, closed on both sides, as (its outline, its paint): black rubber with pale bars that one counts from above, a pale ring and a hub on either side, one part of it charred. kind: `ribs` go straight across the tread (buggy); `lugs` lie aslant, meet in the middle and stand off (a tractor behind), `rings` go round it (a tractor in front); `blocks` stand in two rows with narrow grooves between them (lorries)."""
    h, n, slant, inner = wide / 2, *{'ribs': (15, 0, .58), 'lugs': (13, .5, .52), 'rings': (1, 0, .55), 'blocks': (16, .15, .54)}[kind]; inner = (rim or inner) * r
    def skin(c):
        q, way, s = np.hypot(c.b, c.c), np.arctan2(c.c, c.b) / (2 * np.pi), np.abs(c.a) / h; c.lay(c.all, RUBBER * .5)
        bar = np.abs((way * n + (.5 * (c.a < 0) if kind != 'ribs' else 0) + slant * s) % 1 - .5); worn = (.8 + .5 * cloud(c.P, .5, 61 + seed, 2))[:, None] * pale; low = step(r * .8, r * .87, q)
        if kind == 'ribs': c.lay(step(.25, .15, bar) * step(1, .9, s) * low, ROAD * worn)
        if kind == 'rings': c.lay(.75 * step(.42, .16, np.abs((s * 2) % 1 - .5)) * step(1, .9, s) * low, ROAD * worn * .85)
        if kind == 'blocks': c.lay(.85 * step(.41, .33, bar) * step(.08, .16, s) * low, GREY * worn)
        c.lay(.55 * band(.72 * r, .76 * r, q, .04 * r), ROAD * .8)
        c.lay(step(inner + .04 * r, inner, q), CHAR); c.lay(step(inner * .99, inner * .95, q), dish * .62); c.lay(band(inner * .78, inner * .97, q, .04), dish * 1.7)
        c.lay(step(inner * .17, inner * .13, np.hypot(q - inner * .57, ((way * 6) % 1 - .5) * 2 * np.pi / 6 * q)), CHAR * .6); c.lay(step(inner * .36, inner * .3, q), dish * 1.9); c.lay(step(inner * .15, inner * .1, q), dish * .5)
        c.lay(.8 * step(.56, .7, cloud(c.P, .24 / r * 2.5, 63 + seed, 2)), CHAR * 1.2); c.lies -= 1; c.bare = c.all * .6
    if few: return [(-h, 0), (-h, r * .86), (-h * .8, r), (h * .8, r), (h, r * .86), (h * .96, inner), (h * .7, inner * .9), (h * .7, 0)], skin          # what stands on the ground is not seen from behind
    side = [(h * .8, r), (h, r * .86), (h * .96, inner), (h * .62, inner * .84), (h * .62, inner * .34), (h * .84, inner * .28), (h * .84, 0)]; return [(-x, y) for x, y in side[::-1]] + side, skin
def tyre(r, wide, kind, **k):
    """A wheel that flies off. Each kind of vehicle has its own, since one still knows it by that where it lies on the sand."""
    def one():
        v = Loose('body'); out, skin = wheel_off(r, wide, kind, **k); M = put(turn=LEFT); v.round(out, M, skin, 16, w=0)
        if kind == 'lugs':          # bars that stand off: its outline has teeth
            n, h, high = 13, wide / 2, r * .055
            for s in (1, -1):
                a = lambda x: 2 * np.pi * ((.5 if s > 0 else 0) - .5 * x + (0 if s > 0 else .5) + .5) / n; ring = lambda x, q: [q * V(0, np.cos(a(x) + d), np.sin(a(x) + d)) + V(s * x * h, 0, 0) for d in (-.5 / n, .5 / n)]
                v.add(CUBE[0]([[*ring(x, q - .3), *ring(x, q + high)[::-1]] for x, q in ((.06, r), (.8, r), (1.02, r * .88))], 0), lambda c: (c.lay(c.all, ROAD * (.75 + .5 * cloud(c.P, .5, 61, 2))[:, None] * k.get('pale', 1.)), np.subtract(c.lies, 1, out=c.lies)), [M @ put(turn=turned(('x', 360 / n * i))) for i in range(n)], fine=.7)
        return v
    return one

class Fallen(Wreck):
    """A `Wreck` that is not one piece any more. Its pieces stand where they were on the living one until `snap` has given them their places: all places in the calls are those on the living one."""
    def __init__(v, program, around=False, **k):
        """around: one also sees it from below, since it is still falling."""
        super().__init__(program, **k); v.same, v.black_on, v.falls = [], list(k.get('soot', ())), around          # drones_parts.py asks for it
        unrusting()
        for p in v.pieces: p.now, p.paint = [np.eye(4)] * len(p.places), v.sooty(p.paint, p.places[0])
        if around: wreck_parts.TOOLBOX['Sky'] = air.AllRound          # one wreck for each run of make.py, so it is the next one that is lit by it
    def sooty(v, paint, M):
        """Where the fire came out it is black over the army's colour as well."""
        def skin(c):
            paint(c)
            if not v.black_on or not c.team.any(): return
            P = c.L @ M[:3, :3].T + M[:3, 3]; k = step(0, .35, np.max([1 - np.linalg.norm(P - V(*p), axis=1) / r for *p, r in v.black_on], 0) + 1.2 * (cloud(P, .3, 73, 3) - .5)); c.col = mix(c.col, CHAR * 1.5, k * (c.team > 0)); c.team = c.team * (1 - k)
        return skin
    def lay(v, M):
        """All that is there is moved by M."""
        for p in v.pieces: p.now, p.places = [M @ S for S in p.now], [M @ q for q in p.places]
        v.leaned = M @ v.leaned
    def send(v, who, S):
        """What `who` means, f(least, most) of a piece's places, comes to lie where S puts it."""
        for p in v.pieces:
            for i, (now, place) in enumerate(zip(p.now, p.places)):
                M = np.linalg.inv(now) @ place; P = np.concatenate([sh.at[np.unique(sh.tri)] @ M[:3, :3].T + M[:3, 3] for sh in p.sheets])
                if who(P.min(0), P.max(0)): p.now, p.places = p.now[:i] + [S] + p.now[i + 1:], p.places[:i] + [S @ M] + p.places[i + 1:]
    def snap(v, at, way, ahead=None, behind=None, who=None, flat=False, rough=1.1, deep=3.5, sectors=14, seed=1):
        """Breaks what is there across a plane through `at`, `way` its normal: what lies ahead of it is moved by the matrix `ahead`, the rest by `behind`; None: it stays where it is by now. who: f(least, most) of a piece's places says whether it is meant at all. flat: for a wing, whose teeth stand along its chord, and round its body otherwise. The edge is ragged, `rough` deep; each half gets a dark inside, `deep` long."""
        at, n = V(*at), unit(V(*way)); e = unit(np.cross((0, 0, 1), n)); f = np.cross(n, e); r = np.random.default_rng(seed); tooth = {s: r.uniform(-.55, 1., sectors) * np.resize((1, -.5), sectors) * rough for s in (1, -1)}; B = np.c_[e, f]; meant = []
        for p in v.pieces:
            for S, place in zip(p.now, p.places):
                M = np.linalg.inv(S) @ place; P = np.concatenate([sh.at[np.unique(sh.tri)] @ M[:3, :3].T + M[:3, 3] for sh in p.sheets]); meant.append((p, S, M, who is None or who(P.min(0), P.max(0)), P))
        if flat:
            q = np.concatenate([P[np.abs((P - at) @ n) < 9] @ e for *_, on, P in meant if on]) - at @ e; cuts = np.linspace(q.min(), q.max(), sectors + 1)[:-1] + r.uniform(0, .5, sectors) * np.ptp(q) / sectors; lines = [(e, k) for k in cuts]; share = lambda P, s: np.interp((P - at) @ e, cuts, tooth[s])
        else: turns = np.arange(sectors) * 2 * np.pi / sectors + r.uniform(-.1, .1, sectors); lines = [(np.cross(n, np.cos(t) * e + np.sin(t) * f), 0.) for t in turns if t < np.pi]; share = lambda P, s: np.interp(np.arctan2((P - at) @ f, (P - at) @ e) % (2 * np.pi), np.r_[turns, turns[0] + 2 * np.pi], np.r_[tooth[s], tooth[s][0]])
        def teeth(P, s): k = share(P, s)[:, None]; out = unit((P - at) @ B @ B.T) if not flat else np.outer(np.ones(len(P)), f); return P - s * k * n + .28 * np.abs(k) * np.sign(k) * out
        done, rim, where = [], {1: [], -1: []}, {}
        for p, S, M, on, _ in meant:
            if not on: done.append((p, p.sheets, S, M, p.paint)); continue
            halves, cut = {1: [], -1: []}, False
            for sh in p.sheets:
                P = sh.at @ M[:3, :3].T + M[:3, 3]; s = (P - at) @ n; T = s[sh.tri]; cross = (T.min(1) < -1e-4) & (T.max(1) > 1e-4); extra, tris, k = {1: [], -1: []}, {1: [], -1: []}, {1: len(P), -1: len(P)}; cut |= cross.any()
                for t in sh.tri[cross]:
                    parts = [np.eye(3)]
                    for m, o in lines: parts = [c for q in parts for s_ in [(q @ P[t] - at) @ m - o] for c in (clipped(q, s_), clipped(q, -s_)) if len(c) > 2]
                    for q in parts:
                        for side in (1, -1):
                            c = clipped(q, -side * ((q @ P[t] - at) @ n))
                            if len(c) > 2: tris[side] += [(k[side], k[side] + i, k[side] + i + 1) for i in range(1, len(c) - 1)]; extra[side].append((c, t)); k[side] += len(c)
                for side in (1, -1):
                    whole = sh.tri[~cross & (T.mean(1) * side > 0)]
                    if not len(whole) and not tris[side]: continue
                    grow = lambda a: np.concatenate([a] + [c @ a[t] for c, t in extra[side]]); g = Sheet.__new__(Sheet); g.at, g.normal, g.flat, g.edge, g.tri = grow(sh.at), grow(np.asarray(sh.normal)), grow(sh.flat), sh.edge, np.concatenate([whole, np.array(tris[side], int).reshape(-1, 3)])
                    if tris[side]:
                        Q = g.at @ M[:3, :3].T + M[:3, 3]; i = np.arange(len(P), len(Q)); i = i[np.abs((Q[i] - at) @ n) < 1e-3]; I = np.linalg.inv(M); rim[side].append((Q[i], np.ptp(P @ B, axis=0).prod())); new = teeth(Q[i], side); g.at = g.at.copy(); g.at[i] = new @ I[:3, :3].T + I[:3, 3]
                    t = g.tri; w = np.cross(g.at[t[:, 1]] - g.at[t[:, 0]], g.at[t[:, 2]] - g.at[t[:, 0]]); g.tri = np.where(((w * g.normal[t].sum(1)).sum(1) < 0)[:, None], t[:, ::-1], t)[np.linalg.norm(w, axis=1) > 1e-4]; halves[side].append(g)
            for side, to in ((1, ahead), (-1, behind)):
                if halves[side] and to is not GONE: to = S if to is None else to; where.setdefault(side, to); done.append((p, halves[side], to, M, v.edged(p.paint, M, at, n) if cut else p.paint))
        v.pieces = []
        for p, sheets, S, M, paint in done: q = kit.Piece(p.part, False, sheets, [S @ M], paint, p.fine); q.now = [S]; v.pieces.append(q)
        for side in (1, -1):
            if not rim[side] or not deep or side not in where: continue
            S = where[side]; Q = np.concatenate([q for q, _ in rim[side]]) if flat else max(rim[side], key=lambda q: q[1])[0]; o = round_about((Q - at) @ B); o = o[np.linalg.norm(o - np.roll(o, 1, 0), axis=1) > (.1 if flat else .4)]
            if len(o) < 3: continue
            o = o * (1 - min(.22, .1 * np.ptp(o, axis=0).min()) / np.linalg.norm(o, axis=1))[:, None]; ring = np.r_[o, o[:1]]; mid = o.mean(0); row = lambda d: above(at + (mid + (ring - mid) * (1 - .25 * max(d, 0) / deep)) @ B.T + side * d * n)          # narrower further in, as most tails are, so that it stays within its skin
            def above(P, S=S): Q = P @ S[:3, :3].T + S[:3, 3]; Q[:, 2] = np.maximum(Q[:, 2], -99 if v.falls else .12); return (Q - S[:3, 3]) @ np.linalg.inv(S[:3, :3]).T          # its floor lies on the ground and not below, or one looks at sand through it
            d = np.roll(o, -1, 0) - o; m = unit(np.c_[-d[:, 1], d[:, 0]]); m = unit(m + np.roll(m, 1, 0)) @ B.T; m = np.r_[m, m[:1]]; end = face(row(deep)[:-1][::side], -side * n); v.black.append(end)
            def inner(c, side=side, S=S): s = side * ((c.P - S[:3, 3]) @ S[:3, :3] - at) @ n; c.lay(c.all, INSIDE); c.lay(band(.3, .62, s / 1.25 % 1, .08), IRON * .8); c.col = c.col * (1 - .75 * step(0, deep * .8, s))[:, None]; c.bare = c.all; c.lies -= 1
            for sheets, paint, fine in (([grid(np.stack([row(-.1), row(deep)]), np.stack([m, m]))], inner, .6), ([end], lambda c: (c.lay(c.all, CHAR * .4), np.subtract(c.lies, 1, out=c.lies)), .3)): q = kit.Piece('body', False, sheets, [S], paint, fine); q.now = [S]; v.pieces.append(q)
        if ahead is not None and ahead is not GONE: v.leaned = ahead
    def edged(v, paint, M, at, n):
        """Along a broken edge the metal is bare and light, in places, and behind it black."""
        def skin(c):
            paint(c); s = np.abs((c.L @ M[:3, :3].T + M[:3, 3] - at) @ n) + .9 * (cloud(c.L, .5, 71, 2) - .5); c.lay(.8 * step(2.6, .8, s), CHAR * 1.5); c.lay(.9 * step(.5, .3, s) * step(.38, .52, cloud(c.L, .7, 72, 2)), IRON * 1.15)
        return skin
    def blade(v, at, long, wide=1.1, bend=0., broken=True, tone=BLADE):
        """A rotor's blade from its root at `at`, along its X: thin, its outer half bent by so many degrees, its end broken off."""
        o = [(0, -.3), (long * .12, -wide / 2), (long * .5, -wide / 2)] + ([(long * .97, -wide / 2), (long * .9, -.1), (long, wide * .2), (long * .94, wide / 2)] if broken else [(long, -wide / 2), (long, wide / 2)]) + [(long * .5, wide / 2), (long * .12, wide / 2), (0, .3)]
        v.plate(o, at, .14, bend, lambda c: (c.lay(c.all, tone), c.lay(.5 * step(.45, .6, cloud(c.P, .35, 51, 2)), SCORCHED)))

    def strip(v, S, path, wide=1.4, tone=BLADE * 1.15):
        """A long blade that the ground has bent: a flat band from its hub along `path`, [(x, y, z), ..], with a fold at each of its places, its end torn off aslant."""
        p = np.array(path, float); d = unit(np.gradient(p, axis=0)); side = unit(np.cross(d, (0, 0, 1))); up = np.cross(side, d) * .07; w = np.r_[.35, np.full(len(p) - 1, wide / 2)][:, None]; a, b = p + side * w, p - side * w; a[-1] += d[-1] * wide * .7
        def skin(c): at = np.linalg.norm(c.L[:, None] - p, axis=-1).argmin(1); k = cloud(c.L, .3, 51, 2); c.lay(c.all, tone); c.lay(.4 * step(.25, .1, c.edge), IRON * 1.2); c.lay(.7 * step(.5, .64, k + .25 * (at == 0)), CHAR * 2); c.lies -= 1
        v.add(CUBE[0]([[a[i] - up[i], b[i] - up[i], b[i] + up[i], a[i] + up[i]] for i in range(len(p))], 0), skin, S, raw=True)

class Loose(Fallen):
    """A piece that has come off and flies by itself: nothing of it is taken out of a living one. part: the name of the game's part, which turns."""
    def __init__(v, part):
        things.Thing.__init__(v, SMOKED, size=256, army=True, side=.5, deep=.26, rim=.1, dusty=0, bright=1.1); v.fires, v.soot, v.saved, v.black, v.bends, v.tones, v.blasts = [], [], [], [], [], [1], []; v.shift, v.seams, v.flies = 0., (), True; v.leaned, v.left, v.seed, v.most, v.middle = np.eye(4), 0., 0, 1700, .46; v.on(part); wreck_parts.TOOLBOX['Sky'] = air.AllRound; v.without = ['solid'] if part == 'body' else []
    def add(v, *a, **k): super().add(*a, **(dict(raw=True) | k))          # its paint is as it should be
