# What America's strategy center has beside the toolbox, and what others could use: things that open or come up, houses that break into stiff pieces, plates in a frame of ribs, banks of small sandbags, the crest.
from buildings import kit
from buildings.kit import *
from buildings.barracks_usa import box


# ---------------------------------------------------------------- what opens or comes up
# It is made and shaded as it stands in the end, and written as the game's bones lie at rest, which then move it. Made where it rests, all that lies face down or inside something would be dropped, and the rest black.

plain = kit.finish
def at_rest(b, rest):
    """rest: {part: the matrix that takes it from where it has been made to where it lies at rest}. A part may be made in several poses: 'DOOR01|below' becomes a piece of DOOR01."""
    b.rest = rest; return b
def finish(b, grey=False):
    made = plain(b, grey)
    if not hasattr(b, 'rest'): return made
    for i, (parts, pictures) in enumerate(made):
        new = {}
        for part, (at, normal, uv, tri) in parts.items():
            M = b.rest.get(part, np.eye(4)); at, normal, name = at @ M[:3, :3].T + M[:3, 3], normal @ M[:3, :3].T, part.split('|')[0]
            if name in new: a = new[name]; at, normal, uv, tri = np.concatenate([a[0], at]), np.concatenate([a[1], normal]), np.concatenate([a[2], uv]), np.concatenate([a[3], tri + len(a[0])])
            new[name] = at, normal, uv, tri
        made[i] = new, pictures
    return made
kit.finish = finish


# ---------------------------------------------------------------- what breaks
class Crack:
    """A jagged line across a house from a to e, two places (x, y), and on beyond both: along it concrete and steel have come apart. teeth: so far its corners lie beside the straight line, each: so far apart they are; wide: so far the pieces stand apart; slant: up a wall it runs aslant, so much along for each unit up."""
    def __init__(s, a, e, teeth=1.2, each=7.5, wide=.9, slant=.35, seed=1):
        g = np.random.default_rng(seed); s.a, s.d = V(*a), unit(V(*e) - V(*a)); s.n = V(-s.d[1], s.d[0]); s.teeth, s.wide, s.slant = teeth, wide, slant; long = math.dist(a, e); k = np.arange(-60, long + 60, each); s.u = k + g.uniform(-.3, .3, len(k)) * each; s.g = teeth * np.where(np.arange(len(k)) % 2, 1, -1) * g.uniform(.25, 1, len(k))
    def along(s, P): return (P[:, :2] - s.a) @ s.d + s.slant * P[:, 2]
    def straight(s, P): return (P[:, :2] - s.a) @ s.n
    def off(s, P): return s.straight(P) - np.interp(s.along(P), s.u, s.g)      # above 0: to the left of whoever walks from a to e
def plane(*corners):
    """How far a piece has come down, given at three places (x, y, so far): a flat piece stays flat"""
    q = np.array(corners, float); return np.linalg.solve(np.c_[q[:, :2], np.ones(3)], q[:, 2])

def simpler(P, N, flat, tri):
    """The same surface with fewer triangles: a corner goes where all round it lies in one plane, or where it lies on a straight edge. Cuts that run on into whole fields leave many of those."""
    tri = [tuple(t) for t in tri]; E = np.array([(P[b] - P[a], P[c] - P[a]) for a, b, c in tri]); no = np.cross(E[:, 0], E[:, 1]); long = np.linalg.norm(no, axis=1); tri = [t if l > 1e-7 else None for t, l in zip(tri, long)]; no = no / np.maximum(long, 1e-9)[:, None]; at = [set() for _ in P]
    for i, t in enumerate(tri): [at[v].add(i) for v in t or ()]
    way = []                                                             # how the picture lies on each triangle: neighbours in one plane with the same way are one field
    for (a, e), t, n in zip(E, tri, no): way.append(None if t is None else np.linalg.lstsq(np.stack([a, e, n]), np.stack([flat[t[1]] - flat[t[0]], flat[t[2]] - flat[t[0]], (0, 0)]), rcond=None)[0])
    def one(i, j): return no[i] @ no[j] > .9999 and np.abs(way[i] - way[j]).max() < .02
    for _ in range(6):
        gone = 0
        for v in range(len(P)):
            T = list(at[v])
            if not T or any(not one(T[0], j) for j in T[1:]): continue
            ring = {}; [ring.__setitem__(u, ring.get(u, 0) + 1) for j in T for u in tri[j] if u != v]; rim_ = [u for u, k in ring.items() if k == 1]
            if len(rim_) not in (0, 2) or any((N[u] - N[v]) @ (N[u] - N[v]) > 1e-4 for u in ring): continue
            if rim_: a, e = (P[u] - P[v] for u in rim_); flat_ = np.linalg.norm(np.cross(a, e)) < 2e-3 * np.linalg.norm(a) * np.linalg.norm(e) and a @ e < 0
            if rim_ and not flat_: continue
            for u in rim_ or ring:
                new = [(j, tuple(u if q == v else q for q in tri[j])) for j in T if u not in tri[j]]
                if all(np.cross(P[b] - P[a], P[c] - P[a]) @ no[j] > 1e-4 for j, (a, b, c) in new): break
            else: continue
            for j in T: [at[q].discard(j) for q in tri[j]]; tri[j] = None
            for j, t in new: tri[j] = t; [at[q].add(j) for q in t]
            gone += 1
        if not gone: break
    return np.array([t for t in tri if t is not None]).reshape(-1, 3)
class Snapped:
    """A house that has broken into stiff pieces, each with its own slant: straight roof lines, a step and a torn edge between them, where `broken` and `sink` bend. cracks: as above. pieces: {signs: how far it has come down (`plane`)}, signs: for each crack '+', left of it, or '-'; `*` for both. Nothing moves below `low`; from `high` on all goes down by its whole way; the walls between them are pressed together."""
    def __init__(s, cracks, pieces, low, high): s.cracks, s.low, s.high, s.names = cracks, low, high, list(pieces); s.planes = np.array([pieces[k] for k in s.names])
    def which(s, P):
        on = np.stack([c.off(P) > 0 for c in s.cracks], 1); out = np.full(len(P), -1)
        for i, name in enumerate(s.names): fits = np.all([(on[:, k] == (q == '+')) | (q == '*') for k, q in enumerate(name)], 0); out = np.where((out < 0) & fits, i, out)
        return out
    def deep(s, P, which): return np.maximum(s.planes[which, 0] * P[:, 0] + s.planes[which, 1] * P[:, 1] + s.planes[which, 2], 0)
    def part(s, z): return np.clip((z - s.low) / (s.high - s.low), 0, 1)
    def before(s, paint):
        """Paint finds each place as it was, so that seams and bars go with what they are on"""
        def skin(c):
            P, t = c.P, c.s; D = s.deep(P, s.which(P)); q = P.copy(); q[:, 2] = np.where(P[:, 2] >= s.high - D, P[:, 2] + D, np.where(P[:, 2] <= s.low, P[:, 2], s.low + (P[:, 2] - s.low) / np.maximum(1 - D / (s.high - s.low), .05))); c.P, c.s = q, t + (np.abs(c.N[:, 2]) < .9) * (q[:, 2] - P[:, 2]); c.x, c.y, c.z = c.P.T; paint(c); c.P, c.s = P, t; c.x, c.y, c.z = P.T
        return skin
    def cut(s, sh, M, edges):
        """One piece, parted along the cracks, each part where it has come to. edges: takes what is seen of its thickness there"""
        P = v_lean(M, sh.at); N = np.asarray(sh.normal, float) @ M[:3, :3].T; row, tri = (P, N, sh.flat), sh.tri
        for z in (s.low, s.high): row, tri = parted(row, tri, row[0][:, 2] - z)
        for c in s.cracks:
            room = c.teeth + c.wide; far = []
            def near(tri): v = c.straight(row[0])[tri]; on = (v.min(1) < room) & (v.max(1) > -room); far.append(tri[~on]); return tri[on]
            tri = near(tri); u = c.along(row[0][np.unique(tri)]) if len(tri) else np.zeros(1)
            for k in c.u[(c.u > u.min()) & (c.u < u.max())]: row, tri = parted(row, tri, c.along(row[0]) - k); tri = near(tri)
            for side in (1, -1): row, tri = parted(row, tri, c.off(row[0]) - side * c.wide / 2)
            tri = np.concatenate([*far, tri[np.abs(c.off(row[0][tri].mean(1))) > c.wide / 2 - 1e-3]])
        if not len(tri): return None
        P, N, flat = row; mid = P[tri].mean(1); which = s.which(mid); low = mid[:, 2] < s.low; key = np.repeat(which * 3 + low + 2 * (mid[:, 2] > s.high), 3); use, first, new = np.unique(np.stack([tri.ravel(), key], 1), axis=0, return_index=True, return_inverse=True); own = use[:, 0]; w, steep = which[first // 3], ~low[first // 3] & (mid[first // 3, 2] < s.high); P, N, flat = P[own], N[own], flat[own]; tri = simpler(P, N, flat, new.reshape(-1, 3))
        D = s.deep(P, w); k = s.part(P[:, 2]); up = N[:, 2] / np.maximum(1 - D * steep / (s.high - s.low), .15); n = unit(np.c_[N[:, :2] + s.planes[w, :2] * (k * up)[:, None], up]); Q = P - np.c_[0 * P[:, :2], D * k]
        for c in s.cracks:
            d = c.off(P); at = np.abs(np.abs(d) - c.wide / 2) < .02
            for i, j in ((0, 1), (1, 2), (2, 0)):
                a, e = tri[:, i], tri[:, j]; on = at[a] & at[e] & (d[a] * d[e] > 0) & (N[a, 2] > -.3) & (np.linalg.norm(P[a] - P[e], axis=1) > .05)
                edges += [(Q[x], Q[y], n[x], V(*c.n, 0) * -np.sign(d[x])) for x, y in zip(a[on], e[on])]
        left, tri = np.unique(tri, return_inverse=True); back = np.linalg.inv(M); return Sheet(v_lean(back, Q)[left], (n @ M[:3, :3])[left], flat[left], tri.reshape(-1, 3), sh.edge)
    def take(s, b, first, thick=1.1, broken=None, small=9.):
        """All pieces from the number `first` on, and what throws the shadow for them (`cast`, from that number on, is yours). broken: paint of the torn edges"""
        out, edges = [], []
        for p in b.pieces[first:]:
            stay = []
            for M in p.places:
                P = np.concatenate([v_lean(M, sh.at) for sh in p.sheets]); lo, hi = P.min(0), P.max(0)
                if hi[2] <= s.low: stay.append(M); continue
                if max(hi - lo) < small:
                    m = (lo + hi)[None] / 2; w = s.which(m); D = s.deep(m, w)[0] * s.part(m[:, 2])[0]; T = put((0, 0, -D))
                    if lo[2] > s.high - 1.6: n = unit(V(*s.planes[w[0], :2], 1)); x = unit(V(1, 0, 0) - n * n[0]); foot = V(*m[0, :2], lo[2]); T = put(foot - V(0, 0, s.deep(m, w)[0]), np.stack([x, np.cross(n, x), n], 1)) @ put(-foot)
                    stay.append(T @ M); continue
                q = [x for x in (s.cut(sh, M, edges) for sh in p.sheets) if x is not None]
                if q: new = copy.copy(p); new.places, new.sheets, new.paint = [M], q, s.before(p.paint); out.append(new)
            if stay: new = copy.copy(p); new.places, new.paint = stay, s.before(p.paint) if len(stay) == 1 else p.paint; out.append(new)
        b.pieces[first:] = out
        if edges:
            at, no, flat, tri, u = [], [], [], [], 0.
            for a, e, n, out_ in edges: i = len(at); long = np.linalg.norm(e - a); at += [a, e, e - n * thick, a - n * thick]; no += [out_] * 4; flat += [(u, 0), (u + long, 0), (u + long, thick), (u, thick)]; f = (0, 1, 2), (0, 2, 3); f = f if np.cross(e - a, -n) @ out_ > 0 else [t[::-1] for t in f]; tri += [tuple(i + k for k in t) for t in f]; u += long + .4
            b.add([Sheet(np.array(at), np.array(no, float), np.array(flat), np.array(tri), lambda q: np.full(len(q), 9.))], broken, fine=.8)
def masked(c, where, paint):
    """Paint laid on a part of the points alone"""
    kept = {k: getattr(c, k).copy() for k in ('col', 'team', 'lies', 'rough', 'glow')}; paint(c)
    for k, old in kept.items(): now = getattr(c, k); setattr(c, k, np.where(where[:, None] if now.ndim > 1 else where, now, old))


# ---------------------------------------------------------------- snow and dust on what is level
def leaning(b, tilt=.41):
    """From what is quite level the drawing takes snow in hard patches; so normals of level faces lean a little, and then `c.lies` alone says how much lies where (docs/buildings.md, "Snow as a veil")"""
    for p in b.pieces:
        M = p.places[0][:3, :3]
        for sh in p.sheets:
            n = np.array(sh.normal, float); flat = n @ M[2] > .965
            if flat.any(): n[flat] = unit(n[flat] + M.T @ V(.66 * tilt, .75 * tilt, 0)); sh.normal = n
def streaky(c, seed=3, loose=2.2):
    """As the wind leaves it, drawn out in one direction: about 1, more here and less there"""
    q = np.c_[c.x * .1 + .05 * c.y, c.y * .9, c.x * 0 + seed]; n = .6 * cloud(q, .8, seed, 3) + .4 * cloud(q * (1, .5, 1), .22, seed + 1, 2); return np.clip(1 + loose * (n - .5), .1, 1.6)
def veil(c, much, seed=3, where=1.):
    """So much of it lies there in the open (.6: on a snow map about half is covered, and on a desert a film of a third), a little more in corners; the rule of the toolbox alone gives .75 on all that is level"""
    c.lies += where * (much * streaky(c, seed) - .75)
def drifts(c, far, open_, wide=4, most=.8):
    """A veil in the open, up to `most` along edges and walls, `far` from which a place is"""
    c.lies += np.clip(np.maximum(open_ * streaky(c), most * step(wide, 0, far)), 0, 1) - .75


# ---------------------------------------------------------------- roofs and signs
def rough(base, seed=5, much=.16):
    """Pale plates with a coarse face, no two alike in tone"""
    return lambda c: (c.lay(c.all, base, .95), blotch(c, 1.08, .88, .16, seed), np.multiply(c.col, (1 + much * 2 * (cloud(c.P, 1.25, seed, 2) - .5) + much * .8 * (cloud(c.P, .35, seed + 4, 2) - .5))[:, None], out=c.col))
def framed(b, x, y, z, cells, plate, rib, wide=1., high=.55, **k):
    """Plates in a frame of raised ribs, as on the roofs of America's strategy center. cells: how many along x and along y. Each plate lies in the shade of its frame."""
    (x0, x1), (y0, y1), (n, m) = x, y, cells; X, Y = np.linspace(x0 + wide / 2, x1 - wide / 2, n + 1), np.linspace(y0 + wide / 2, y1 - wide / 2, m + 1)
    def field(c):
        i, j = (np.clip(np.floor((c.x - X[0]) / (X[1] - X[0])), 0, n - 1), np.clip(np.floor((c.y - Y[0]) / (Y[1] - Y[0])), 0, m - 1)); plate(c); ex, ey = np.abs(c.x[:, None] - X).min(1) - wide / 2, np.abs(c.y[:, None] - Y).min(1) - wide / 2; e = np.minimum(ex, ey); c.col = c.col * ((.9 + .2 * chance(i, j, seed=int(abs(x0 * 3 + y0)))) * (1 - .55 * step(.6, .0, e)))[:, None]; drifts(c, np.hypot(ex, ey) + 1.6 * (cloud(c.P, .5, 13, 2) - .5), .54, 2., .7)
    b.floor(box(x0 + .2, x1 - .2, y0 + .2, y1 - .2), z, field, **k); bar_ = [(-wide / 2, -.3), (wide / 2, -.3), (wide / 2 - .12, high), (-wide / 2 + .12, high)]
    for q in Y: b.bar((x0, q, z), (x1, q, z), bar_, rib, w=0, fine=.8)
    for q in X: b.bar((q, y0 + .1, z - .03), (q, y1 - .1, z - .03), bar_, rib, w=0, fine=.8)
CREAM, GOLD, BLUE, RED_ = rgb(236, 230, 212), rgb(240, 190, 54), rgb(52, 92, 156), rgb(186, 44, 36)
def crest(c, on, x, y, star):
    """The many-coloured crest on the stones before the door, made up and nobody's: a shield in the army's colour between blue and red, pale wings over it, a dark dagger behind, and before all a golden star. x to the right and y up from its middle, about 3.4 each way; star(u, v, r): the paint of a star"""
    u = np.abs(x); d = np.maximum(u * .8 - (y + 3.7) * .6, y - 2.5 - .28 * u); line = lambda q, w=.16: step(w, w * .4, np.abs(q)); ink = rgb(32, 32, 36)
    c.lay(on * step(.2, .08, d), ink); c.col = mix(c.col, ARMY * 1.15, m := on * step(-.1, -.22, d)); c.team = np.maximum(c.team, m)
    low = m * step(1.15, 1., y - .1 * u); c.lay(low, np.where((x < 0)[:, None], BLUE, RED_)); c.team = c.team * (1 - low); c.lay(low * line(x, .2), ink)
    y0 = .05 + .42 * u; feather = np.clip(np.floor((y - y0) / .72), 0, 2); tip = 3.75 - .5 * (2 - feather); wing = on * step(.35, .45, u) * step(tip + .1, tip - .1, u) * step(-.05, .08, y - y0) * step(2.24, 2.1, y - y0); c.lay(on * step(.35, .45, u) * step(tip + .32, tip + .16, u) * step(-.24, -.1, y - y0) * step(2.44, 2.3, y - y0), ink); c.lay(wing, CREAM); c.team = c.team * (1 - step(.3, .6, wing)); c.lay(.85 * wing * line((y - y0) / .72 - feather, .2), ink * 1.6)
    blade = on * np.maximum(step(.34, .22, u) * band(.6, 3.5, y, .06), step(1., .88, u) * band(1.9, 2.4, y, .06)); c.lay(blade, rgb(58, 60, 68)); c.team = c.team * (1 - blade)
    edge, gold = on * star(x, y + .35, 2.55), on * star(x, y + .35, 2.15); arm = (np.arctan2(x, y + .35) / (2 * np.pi / 5) + .5) % 1 - .5; c.lay(edge, ink); c.lay(gold, GOLD); c.col = c.col * (1 + gold * np.where(arm > 0, -.28, .14))[:, None]; c.team = c.team * (1 - edge); c.lies -= on * step(.5, .2, d)


# ---------------------------------------------------------------- sandbags
def bagged(c, u, h, rows, long, high, paint, seed, which):
    """Bags that lie on each other, painted on the face of a bank: none as large as the next, offset and a little crooked, each hanging down at its ends over those below, a deep dark gap round each. u: along the bank, h: up it"""
    wave = cloud(np.c_[u * .16, h * 0, h * 0 + seed], 1., 5, 2) - .5; h = h + .55 * high * wave * band(.3 * high, (rows - .4) * high, h, .3 * high); first = np.full(len(u), 9.); second, tone, up = first.copy(), first * 0, first * 0
    for r in range(-1, 2):
        row = np.clip(np.floor(h / high), 0, rows - 1) + r; there = (row >= 0) & (row < rows); s = u / long + .5 * (row % 2) + .31 * row
        for k in (-1, 0, 1):
            who = np.floor(s) + k; q = lambda i: chance(who, row, np.full(len(u), which), seed=seed + i) - .5; a = long * (.55 + .26 * q(1)); e = high * (.58 + .24 * q(2)); x = (s - who - .5 - .34 * q(3)) * long; y = h - (row + .5 + .2 * q(4)) * high; y = y - .2 * q(5) * x + .2 * high * (x / a) ** 2; d = np.where(there, (np.abs(x / a) ** 2.2 + np.abs(y / e) ** 2.2) ** (1 / 2.2), 9)
            new = d < first; second = np.where(new, first, np.minimum(second, d)); tone = np.where(new, q(6) + .5, tone); up = np.where(new, np.clip(y / e, -1, 1), up); first = np.where(new, d, first)
    gap = np.minimum(step(1.12, .88, first), step(.0, .16, second - first)); c.lay(c.all, paint, .95); c.col = c.col * ((.72 + .42 * tone) * (1 + .26 * up) * (1.1 - .42 * np.clip(first, 0, 1) ** 2.5) * (.2 + .8 * gap))[:, None]; c.col = c.col * (1 + .1 * (cloud(c.P, .9, 3, 2) - .5))[:, None]
def sack(long, wide=.6, high=.5):
    """One bag, fat in its middle, with round ends"""
    ring = lambda x, k: [(x * long, wide * k * math.cos(a), high * k * math.sin(a) - .1 * high * (abs(x) > .4)) for a in np.radians((-20, 40, 90, 140, 200))]; net = np.array([ring(x, k) for x, k in ((-.5, .3), (-.38, .86), (0, 1.06), (.38, .86), (.5, .3))]); n = men.normals(net, False); n = n * np.sign((n * (net * (0, 1, 1))).sum(-1, keepdims=True)); return grid(net, n)
def bank(b, path, z, rows=5, high=1.2, batter=.42, top=3.6, long=2.8, paint=SAND_BAG, back=0., closed=False, seed=1):
    """A bank of sandbags: each straight side is one body, its bags painted, no two alike; real ones lie along its upper edge and cross each other at its corners, so that its outline is of bags. path: its outer foot, the outside to the right; batter: so much further in lies each course; top: how wide it is above; back: so far down one sees its inner side."""
    P = flatly(path); P = np.r_[P, P[:1]] if closed else P; g = np.random.default_rng(seed); loose = []; sides = len(P) - 1; d_ = [(E - A) / np.linalg.norm(E - A) for A, E in zip(P, P[1:])]
    for i, (A, E) in enumerate(zip(P, P[1:])):
        L = np.linalg.norm(E - A); d = d_[i]; M = put((*A, z), np.stack([V(*d, 0), V(-d[1], d[0], 0), V(0, 0, 1)], 1)); joined = (closed or i > 0, closed or i < sides - 1); q = batter * (rows - 1)
        rings = [(.1, -.6), (0, .3 * high), (q * .5 - .12, rows * high * .5), (q, (rows - .35) * high), (q + .5, rows * high), (q + top, rows * high)] + ([(q + top + .1, rows * high - back)] if back else []); n = max(2, round(L / 9))
        net = np.array([np.c_[np.linspace(y * (1 if joined[0] else .55), L - y * (1 if joined[1] else .55), n + 1), np.full(n + 1, y), np.full(n + 1, h)] for y, h in rings])
        def skin(c, i=i, edge=q):
            up = (c.LN[:, 2] > .75) & (c.c > (rows - .3) * high); bagged(c, c.a, c.c, rows, long, high, paint, seed, i)
            if up.any(): across = copy.copy(c); across.col = c.col.copy(); bagged(across, c.b - edge - .2, c.a + 40., 10000, top / 1.5, high * 1.3, paint, seed + 20, i); c.col = np.where(up[:, None], across.col, c.col)
            c.bare = c.all * .8; veil(c, np.where(up, .4, .3)); c.edge = c.edge * 0 + 9       # above they lie across the bank
        sheet = soft(net)[0]; caps = [face(k if area(k) @ w > 0 else k[::-1], w) for k, w in ((np.r_[net[:, 0], [(net[-1, 0, 0], net[-1, 0, 1], -.6)]], V(-1., 0, 0)), (np.r_[net[:, -1], [(net[-1, -1, 0], net[-1, -1, 1], -.6)]], V(1., 0, 0)))]; b.add([sheet] + [k for k, on in zip(caps, joined) if not on], skin, M, fine=1.)
        k = max(1, round((L - 2 * q) / long)); loose += [M @ put((q + (j + .5) * (L - 2 * q) / k, q + .45 + g.uniform(-.2, .2), rows * high + .1 + g.uniform(-.14, .14)), turned(('x', g.uniform(-12, 12)), ('y', g.uniform(-7, 7)), ('z', g.uniform(-14, 14)))) for j in range(k) if g.uniform() < .9]
        if joined[1]:                                                    # the corner at its end: in each course a bag of one side or of the other runs out to it
            e = d_[(i + 1) % sides]
            for r in range(rows - 1): a = batter * r - .12; way = (d, e)[r % 2]; side = V(-way[1], way[0]); at = E + V(-d[1], d[0]) * a + V(-e[1], e[0]) * a + way * (-1. if r % 2 == 0 else 1.) * .7 + side * .12; loose.append(put((*at, z + (r + .52) * high), turned(('y', g.uniform(-6, 6)), ('z', math.degrees(math.atan2(way[1], way[0])) + g.uniform(-7, 7)))) @ np.diag([.95, 1.2, 1.25, 1]))
    bag = sack(long)
    for j in range(5): b.add([Sheet(bag.at, bag.normal, bag.flat, bag.tri, bag.edge)], lambda c, j=j: (c.lay(c.all, paint * (.84, 1.16, 1., 1.08, .92)[j], .95), np.multiply(c.col, (1 - .4 * step(.34, .5, np.abs(c.a) / long))[:, None] * (.8 + .22 * step(-.3, .8, c.LN[:, 2]))[:, None], out=c.col), np.subtract(c.lies, .5, out=c.lies)), loose[j::5], fine=1.)
