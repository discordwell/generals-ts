# What the house, the gate and the crane of America's war factory share: its measures, its paint, and what bends and tears when it is hit.
from buildings.kit import *
from buildings.barracks_usa import SAND, WALL, FOOT, STONE, SILVER, OLIVE, POST, box

MID = -30.6                                                               # the middle of the hall, and of its gate, across
WOODEN, DECK, SHEET, STEEL_, GOLD, PAINT, YARD = rgb(242, 231, 198), rgb(112, 98, 78), rgb(178, 168, 144), rgb(104, 106, 104), rgb(226, 178, 56), rgb(226, 220, 196), rgb(184, 173, 152)

def boards(c):
    """The walls of the hall: wide upright boards, washed out below the eaves"""
    c.lay(c.all, WOODEN, .85); blotch(c, 1.06, .92); n = np.floor(c.t / 2.9); c.col = c.col * (.94 + .12 * men.noise(np.c_[n, n * 0, n * 0] * 1., 1.7, 5))[:, None]; joints(c, (2.9, c.t, 0), dark=.22, wide=.18); streaks(c, 23.5, .3)
def colour(c):
    """The army's colour, a little brighter: its strips lie in the shade of what stands out above them"""
    army(c); c.col = c.col * V(1.9, 1.25, 1.6); c.lies -= .9
def skyward(b, first, sky=1.1, out=None):
    """What stands upright among the pieces since b.pieces had `first` entries takes the light as if it looked so far up (.6: half way, 1: as a slope of 45 degrees), and what lies level as if it sloped to the side `out`. The army's colour on a wall is mustard in the sun of a match, where the original's shines, and no paint is brighter than white."""
    for p in b.pieces[first:]:
        R = p.places[0][:3, :3]
        for sh in p.sheets: N = np.asarray(sh.normal, float) @ R.T; flat = np.abs(N[:, 2:]) >= .7; sh.normal = unit(N + V(0, 0, sky) * (1 + .6 * np.abs(N[:, :1])) * ~flat + (0 if out is None else V(*out, 0) * .9 * flat)) @ R
def strip(b, x, y, z, out, paint=colour, **k): first = len(b.pieces); b.box(x, y, z, paint, **k); skyward(b, first, out=out); spare(b, first)
def spare(b, first):
    """What has been built since `first` bends with the house, but no hole opens in it, and little soot gets on it: the strip of the army's colour hangs on in one piece, as in 2003, and is no bundle of splinters."""
    for p in b.pieces[first:]: p.spare, p.clean = True, .75
def silver(c): metal(SILVER * V(1.04, 1.07, 1.14))(c); c.col = c.col * (.9 + .16 * step(.1, .95, c.N[:, 2]))[:, None]; streaks(c, 40, .18, colour=rgb(120, 112, 96), long=30.); veil(c, .68, np.c_[c.x * .45, c.y * .1], 8, .7)
def star(u, v, r):
    """A plain star with five points: 1 inside, 0 outside. u to the right and v up from its middle."""
    a = (np.arctan2(u, v) * 5 / (2 * np.pi) + .5) % 1 - .5; a = np.abs(a) * 2 * np.pi / 5; x, y = np.hypot(u, v) * np.sin(a), np.hypot(u, v) * np.cos(a); k, t = np.pi / 5, r * .382; p, q = (0., r), (t * math.sin(k), t * math.cos(k)); n = V(p[1] - q[1], q[0] - p[0]) / math.dist(p, q); return step(.1, -.1, (x - p[0]) * n[0] + (y - p[1]) * n[1])
def shielded(u, v, k=1.):
    """How far a place is from a shield 7.2 k wide, its point down, as `shielded` of command_usa_parts.py. With a star over a short bar in it, on steel blue, it is America's sign."""
    x, y = np.abs(u) / k, v / k; return k * np.maximum(np.maximum(x - 3.6, y - 3.9 + .35 * x ** .5), x * .8 - y * .6 - 3.1)
def stripes(c, mask, wide=1.6, way=None):
    """Yellow and black, aslant"""
    q = (c.t + c.s if way is None else way) / wide / 2; on = step(.45, .55, np.abs(q % 1 - .5) * 2); c.lay(mask * on, GOLD); c.lay(mask * (1 - on), DARK * 1.3)


# ---------------------------------------------------------------- what bends and tears
def world(M, P): return P @ M[:3, :3].T + M[:3, 3]
def finer(sh, M, long):
    """The same piece with more corners: no side longer than long(places) allows. Neighbours split alike, so no gap opens between them."""
    for _ in range(7):
        side = np.sort(sh.tri[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 3, 2), -1); pairs, at = np.unique(side.reshape(-1, 2), axis=0, return_inverse=True); at = at.reshape(-1, 3); P = world(M, sh.at[pairs]); cut = np.linalg.norm(P[:, 0] - P[:, 1], axis=1) > long(P.mean(1))
        if not cut.any(): break
        new = np.cumsum(cut) - 1 + len(sh.at); half = lambda q: np.concatenate([q, q[pairs[cut]].mean(1)]); tri = []
        for (a, b, c), e in zip(sh.tri, at):
            m = [new[i] if cut[i] else None for i in e]; n = sum(x is not None for x in m)
            if n == 0: tri.append((a, b, c)); continue
            if n == 3: tri += [(a, m[0], m[2]), (m[0], b, m[1]), (m[2], m[1], c), (m[0], m[1], m[2])]; continue
            while m[0] is None or (n == 2 and m[1] is None): a, b, c, m = b, c, a, m[1:] + m[:1]
            tri += [(a, m[0], c), (m[0], b, c)] if n == 1 else [(a, m[0], c), (m[0], m[1], c), (m[0], b, m[1])]
        flat = half(sh.flat); edge = sh.edge; normal = half(np.asarray(sh.normal, float)); new_ = object.__new__(Sheet); new_.__dict__ = dict(at=half(sh.at), normal=unit(normal), flat=flat, tri=np.array(tri), edge=edge); sh = new_
    return sh
def gaps(holes, seed=9):
    """What a shell has torn out round each of `holes` (x, y, z, radius): two crooked lumps that run into each other, each as (the ways its sides look, how far out they lie). So the edge of a hole is short and ragged, a few corners and none of them long."""
    out = []
    for i, (x, y, z, r) in enumerate(holes):
        g = np.random.default_rng(seed + i); turn = g.uniform(0, 6.28)
        for k in range(2):
            a = np.arange(9) + .5; up = 1 - 2 * a / 9; way = np.c_[np.sqrt(1 - up * up) * np.cos(2.4 * a), np.sqrt(1 - up * up) * np.sin(2.4 * a), up]; way = unit(way + g.uniform(-.35, .35, way.shape)); mid = V(x, y, z) + r * V(.36 * math.cos(turn + 3 * k), .36 * math.sin(turn + 3 * k), g.uniform(-.3, .3)); n = way / (1, 1, 1.5); long = np.linalg.norm(n, axis=1); n = n / long[:, None]; out.append((n, n @ mid + r * g.uniform(.64, .86, 9) / long))
    return out
def beside(p, lumps): return np.min([(p @ n.T - d).max(1) for n, d in lumps], 0) if len(lumps) else np.full(len(p), 9.)          # how far each place is from the nearest edge, below 0: gone
def cut_out(corners, tri, lumps):
    """Triangles less `lumps`, each cut exactly along their sides, so that nothing else is divided and no splinter stands out. corners: places, normals, places in the picture."""
    Q = np.concatenate(corners, 1)
    for n, d in lumps:
        side = (Q[:, :3] @ n.T - d)[tri]; near = ~(side.min(1) >= -1e-3).any(1); new, fresh = [], []
        for t in tri[near]:
            rest, parts = Q[t], []
            for k in np.argsort(-(rest[:, :3] @ n.T - d).max(0)):
                s_ = rest[:, :3] @ n[k] - d[k]
                if s_.max() <= 1e-3: continue
                if s_.min() >= -1e-3: rest = None; break
                both = [[], []]
                for u, w, a, c in zip(rest, np.roll(rest, -1, 0), s_, np.roll(s_, -1)):
                    both[int(a >= 0)].append(u)
                    if a * c < 0: m = u + (w - u) * a / (a - c); both[0].append(m); both[1].append(m)
                parts.append(both[1]); rest = np.array(both[0])
                if len(rest) < 3: rest = None; break
            if rest is None: new.append(t); continue
            for q in parts: first = len(Q) + len(fresh); fresh += q; new += [(first, first + k, first + k + 1) for k in range(1, len(q) - 1)]
        tri = np.r_[tri[~near], np.array(new, int).reshape(-1, 3)]; Q = np.concatenate([Q, np.array(fresh)]) if fresh else Q
    big = np.linalg.norm(np.cross(Q[tri[:, 1], :3] - Q[tri[:, 0], :3], Q[tri[:, 2], :3] - Q[tri[:, 0], :3]), axis=1) > 1e-3; tri = tri[big]; use = np.unique(tri); _, own, one = np.unique(np.round(Q[use], 3), axis=0, return_index=True, return_inverse=True); to = np.zeros(len(Q), int); to[use] = one.ravel(); Q = Q[use][own]; return (Q[:, :3], Q[:, 3:6], Q[:, 6:]), to[tri]
def bend(xs, rows, low, high):
    """For `broken`: how far a roof has come down, by numbers at the places xs along it, in rows {y: numbers}; between them it goes straight, so it lies in flat sheets with creases, as steel does. Below the height `low` nothing moves, from `high` on all of it. Out: the function, and its creases (axis, place)."""
    ys = sorted(rows); table = np.array([rows[y] for y in ys], float)
    def sink(p): at = np.stack([np.interp(p[:, 0], xs, row) for row in table], 1); j = np.clip(np.searchsorted(ys, p[:, 1]) - 1, 0, len(ys) - 2); t = np.clip((p[:, 1] - np.take(ys, j)) / (np.take(ys, j + 1) - np.take(ys, j)), 0, 1); n = np.arange(len(p)); return np.clip((p[:, 2] - low) / (high - low), 0, 1) * (at[n, j] * (1 - t) + at[n, j + 1] * t)
    return sink, [(0, x) for x in xs[1:-1]] + [(1, y) for y in ys[1:-1]]
def creased(sh, M, planes):
    """The same piece cut along these planes (axis, place), each of its corners there twice, so that light breaks at the crease"""
    at, normal, flat, tri = sh.at, np.asarray(sh.normal, float), sh.flat, sh.tri
    for axis, place in planes:
        far = world(M, at)[:, axis] - place; far = np.where(np.abs(far) < 1e-3, 0, far); s = np.sign(far)[tri]; cut = (s.max(1) > 0) & (s.min(1) < 0)
        if not cut.any(): continue
        known, new, out = {}, [], []
        def between(i, j):
            k = (min(i, j), max(i, j))
            if k not in known: known[k] = len(at) + len(new); t = far[k[0]] / (far[k[0]] - far[k[1]]); new.append([q[k[0]] * (1 - t) + q[k[1]] * t for q in (at, normal, flat)])
            return known[k]
        for t in tri[cut]:
            for side in (1, -1):
                ring = []
                for i, j in zip(t, np.roll(t, -1)):
                    if far[i] * side >= 0: ring.append(i)
                    if far[i] * far[j] < 0: ring.append(between(i, j))
                out += [(ring[0], ring[k], ring[k + 1]) for k in range(1, len(ring) - 1)]
        at, normal, flat = (np.concatenate([q, np.array(r)]) for q, r in zip((at, normal, flat), zip(*new))); tri = np.r_[tri[~cut], np.array(out)]
    mid = world(M, at)[tri].mean(1); side = sum((mid[:, a] > v) * 2 ** i for i, (a, v) in enumerate(planes)); use, new = np.unique(np.stack([tri.ravel(), np.repeat(side, 3)], 1), axis=0, return_inverse=True); own = use[:, 0]; out = object.__new__(Sheet); out.__dict__ = dict(at=at[own], normal=unit(normal[own]), flat=flat[own], tri=new.reshape(-1, 3), edge=sh.edge); return out
def broken(b, first, sink=None, holes=(), fine=45., rough=6., creases=(), rim=.75):
    """What has been built since b.pieces had `first` entries is bent and torn. sink(places) -> how far each place has come down, creases: where it has folded (`bend` gives both). holes: (x, y, z, radius) where it is torn open, after it has come down; rim: how pale their edges are. fine: how long its pieces are. rough: None, a hole is cut along its own ragged line (`gaps`), after all has come down; or a number, whole triangles are left out, which are so long at its edge: a comb of needles on anything long and narrow, but the power plant and the particle cannon are made so."""
    cut = rough is None
    lumps = gaps(holes) if cut else []
    def torn(p): return np.min([np.linalg.norm((p - V(*h[:3])) / (1, 1, 1.6), axis=1) / h[3] + .7 * (cloud(p, .45, 9 + i, 2) - .5) for i, h in enumerate(holes)], 0) if len(holes) else np.full(len(p), 9.)
    def edge_(p): return beside(p, lumps) if cut else torn(p) - 1          # above 0: still there
    def down(p): return np.c_[p[:, :2], p[:, 2] - (sink(p) if sink else 0)]
    def tilt(p):                                                          # how normals turn there
        if not sink: return np.zeros((len(p), 3)), np.ones(len(p))
        g = np.stack([(sink(p + e) - sink(p - e)) / .1 for e in np.eye(3) * .05], -1); return g, 1 - np.clip(g[:, 2], None, .8)
    pieces = []
    for p in b.pieces[first:]:
        one = len(p.places) == 1; M = p.places[0]; size = max(np.linalg.norm(np.ptp(sh.at, axis=0)) for sh in p.sheets)
        if (not one or size < 9) and not getattr(p, 'spare', False):                                           # small things stay stiff
            out = []
            for M in p.places:
                mid = world(M, p.sheets[0].at).mean(0)[None]; g, k = tilt(mid); n = unit(V(0, 0, 1) + V(*g[0][:2], 0)); x = unit(V(1, 0, 0) - n * n[0]); T = np.eye(4); T[:3, :3] = np.stack([x, np.cross(n, x), n], 1); T[:3, 3] = down(mid)[0]; new = T @ put(-mid[0]) @ M
                if edge_(down(mid))[0] > 0: out.append(new)
            if out: p.places = out; pieces.append(p)
            continue
        open_ = len(holes) and not getattr(p, 'spare', False); near = (lambda P: np.where(np.abs(torn(down(P)) - 1) < .17, rough, fine)) if open_ and not cut else lambda P: fine; inv_ = np.linalg.inv(M); left = []
        for sh in p.sheets:
            sh = finer(creased(sh, M, creases) if creases else sh, M, near); P = world(M, sh.at); inside = np.zeros_like(P); inside[sh.tri] = P[sh.tri].mean(1)[:, None]; g, k = tilt(P + unit(inside - P + 1e-9) * .15); N = np.asarray(sh.normal, float) @ M[:3, :3].T; N = unit(N + g * (N[:, 2] / k)[:, None]); P = down(P); flat, tri = sh.flat, sh.tri
            if open_ and cut: (P, N, flat), tri = cut_out((P, N, flat), tri, lumps); N = unit(N)
            elif open_: tri = tri[torn(P[tri].mean(1)) > 1]
            if len(tri): new = object.__new__(Sheet); new.__dict__ = dict(at=world(inv_, P), normal=N @ M[:3, :3], flat=flat, tri=tri, edge=sh.edge); left.append(new)
        if not left: continue
        p.sheets = left
        if open_:
            def pale(c, paint=p.paint): paint(c); k = step(.9, .1, beside(c.P, lumps)) if cut else step(1.16, 1.02, torn(c.P)); c.lay(rim * k * (1 - c.team), np.minimum(c.col * 1.9 + .12, 1)); c.edge = np.where(k > .3, 9, c.edge)
            p.paint = pale
        pieces.append(p)
    b.pieces[first:] = pieces


# ---------------------------------------------------------------- what has burnt
COAL, WIND = rgb(20, 18, 17), unit(V(-.62, .42, .66))                     # where smoke was driven: up, and away from who plays
def charred(c, fires, much=1., seed=7):
    """Soot and ash from fires (x, y, z, radius), all drawn out by one wind: a ragged black heart with crumbs of ash in it, a dark veil that ends in tongues. No dust and no snow lies there, or it would be as pale as the yard. Out: how black it is."""
    far = np.full(len(c.P), 9.)
    for x, y, z, r in fires: q = c.P - (x, y, z); k = np.maximum(q @ WIND, 0); far = np.minimum(far, np.linalg.norm(q - .55 * k[:, None] * WIND, axis=1) / r)
    wild = far + 1.25 * (cloud(c.P, .11, seed, 4) - .5) + .45 * (cloud(c.P, .6, seed + 4, 2) - .5); heart, veil = much * step(.98, .74, wild), much * step(1.75, .86, wild); fine = cloud(c.P, .45, seed + 2, 2)
    c.col = c.col * (1 - .6 * veil * (1 - .7 * c.team))[:, None]; c.lay(.95 * heart * (1 - .8 * c.team), COAL * (.6 + 1.1 * fine)[:, None]); c.lay(.55 * heart * step(.68, .8, cloud(c.P, .6, seed + 9, 2)), rgb(124, 116, 106)); c.team = c.team * (1 - .3 * heart); c.glow = c.glow * (1 - step(.25, .6, veil))[:, None]; c.lies -= 1.2 * step(.05, .5, veil); c.rough = np.where(heart > .5, .95, c.rough); return heart
def pocks(c, part=.4, seed=3):
    """Holes of shots and splinters in walls and roofs, large and small ones that lie where they like: black, with a little bare edge"""
    for gap, r0, r1, few in ((11., .7, 1.3, .30), (5.3, .3, .6, .22)):
        u, v = c.t / gap + .37 * seed, c.s / gap; side = np.sign(np.round(c.N[:, 0])) + 2 * np.sign(np.round(c.N[:, 1])); row = np.floor(v); u = u + .61 * (row % 2); k = np.stack([np.floor(u), row, side], 1); lot = [men.noise(k, 1.73, seed + i) for i in range(4)]
        d = np.hypot(u - k[:, 0] - .15 - .7 * lot[0], v - row - .15 - .7 * lot[1]) * gap / (r0 + (r1 - r0) * lot[2]) + .6 * (cloud(c.P, .9, seed, 1) - .5); on = (lot[3] < .2 + few * part) * (c.z > 2.4); c.lay(.35 * on * step(1.9, 1.3, d), np.minimum(c.col * 1.5 + .06, 1)); c.lay(.95 * on * step(1.1, .8, d), COAL); c.lies -= on * step(1.9, 1.3, d); seed += 5
def burnt(b, first, fires, tone=None, much=1., shots=0., seed=7):
    """All pieces since b.pieces had `first` entries: aged to `tone` (a colour, and how much of it), shot through, and burnt at `fires`. A piece with `clean` has so much less soot (1: none, and no age)."""
    for p in b.pieces[first:]:
        if getattr(p, 'clean', 0) == 1: continue
        def skin(c, paint=p.paint, much=much * (1 - getattr(p, 'clean', 0))): paint(c); army_ = c.team * 1.; tone is not None and c.__dict__.update(col=mix(c.col, c.col.mean(1)[:, None] * tone[0] * 1.7, tone[1]) * tone[2], lies=c.lies - tone[3]); shots and pocks(c, part=shots); c.team = army_; heart = charred(c, fires, much, seed); c.team = army_ * (1 - .3 * heart)
        p.paint = skin
def treads(c, side, way, much=.5, half=7., wide=3.6, seed=1):
    """Rubber from the tracks or wheels of what has driven here. side: for each point how far it lies beside the middle of that way, way: how far along it."""
    u = np.abs(side) - half; on = band(-wide / 2, wide / 2, u, .3) * step(.22, .5, cloud(c.P, .085, seed, 3) + .12 * np.sin(way * .31 + seed)); c.lay(much * on * (.62 + .38 * ridges(way, 2.)), rgb(58, 52, 45)); c.lies -= 1.6 * much * on
def veil(c, much=.55, way=None, seed=3, loose=.8):
    """Snow as a soft veil drawn out in one direction, through which one sees what is painted there, and dust as a thin film. much: how much of it lies in the middle, a number or one for each point; way: two numbers for each point, the first across its streaks, the second along them, stretched; loose: how unlike its places are. Goes with `winter`, or the drawing tears it in patches."""
    q = np.c_[c.x * .1 + .05 * c.y, c.y * .9] if way is None else way; n = .6 * cloud(np.c_[q, 0 * q[:, 0] + seed], .8, seed, 3) + .4 * cloud(np.c_[q * (1, .5), 0 * q[:, 0] + seed], .22, seed + 1, 2); c.lies += much * np.clip(1 + loose * 4.2 * (n - .5), .1, 1.5) - .85
def drifts(c, least, most, seed=1, size=.05):
    """For `veil(much=)`: large soft patches of snow or dust, and little between them."""
    return least + (most - least) * step(.42, .58, cloud(c.P, size, 30 + seed, 3))
def winter(b, first, z=.915, way=(.66, .75)):
    """What is level or leans only a little keeps its snow in hard patches, as the drawing has it: the wind takes it from there (enhance_lain.rs). So all such faces since b.pieces had `first` entries take the light as if they leaned 24 degrees, down their slope or across the sun, and `veil` alone says how much lies where."""
    for p in b.pieces[first:]:
        R = p.places[0][:3, :3]
        if getattr(p, 'spare', False): continue
        for sh in p.sheets: n = np.asarray(sh.normal, float) @ R.T; f = np.linalg.norm(n[:, :2], axis=1); k = n[:, 2] > z; to = np.where((f > .04)[:, None], n[:, :2] / np.maximum(f, 1e-9)[:, None], unit(V(*way))); n[k] = np.c_[to[k] * math.sqrt(1 - z * z), np.full(k.sum(), z)]; sh.normal = n @ R
        p.paint = lambda c, paint=p.paint: (paint(c), np.add(c.lies, .2 * step(-.9, -.6, c.lies), out=c.lies))
def oil(c, spots, much=.75, seed=5):
    """Dark stains (x, y, radius) with a ragged edge"""
    far = np.min([np.hypot(c.x - x, c.y - y) / r for x, y, r in spots], 0) + 2.1 * (cloud(c.P, .26, seed, 4) - .5); c.lay(much * step(1.05, .5, far), rgb(50, 44, 38)); c.lay(.35 * much * step(1.7, .9, far), rgb(84, 74, 60)); c.rough = c.rough - .25 * step(.9, .6, far); c.lies -= .5 * step(1.05, .6, far)
def lamp_glow(c, at, colour, r, much=1.):
    """The light of a small lamp on what lies round it"""
    d = np.linalg.norm(c.P - V(*at), axis=1) / r; c.glow = c.glow + colour * (much * np.exp(-d * d))[:, None]


# ---------------------------------------------------------------- what stands and lies round it
def ventilator(b, part, at, up=(0, 0, 1), high=2.5, r=3.7, pale=rgb(226, 218, 198)):
    """A fan in a pale housing with eight sides, as high as `high` above its roof, its blades on the game's bone `part` at the place `at`, leaning to `up`"""
    z = unit(V(*up)); x = unit(V(1, 0, 0) - z * z[0]); M = put(at, np.stack([x, np.cross(z, x), z], 1)); ring = lambda r, h: [(r * math.cos(a), r * math.sin(a), h) for a in (np.arange(8) + .5) * math.pi / 4]; held = b.part, b.lean
    def housing(c): metal(pale)(c); q = np.hypot(c.a, c.b); inside = (q < r - .55) * 1.; c.lay(inside, DARK * .7); c.lies -= inside; c.lay(.45 * (q > r - .2) * step(-high + 1.6, -high, c.c + .8 * (cloud(c.P, .5, 4, 2) - .5)), rgb(92, 82, 66))
    w = .16 * (b.state != 'ruin'); b.add(solid([ring(r, -high), ring(r, .15), ring(r - .75, .15), ring(r - .85, -1.)], w), housing, M, fine=1.3); b.on(part, lean=b.lean @ M)
    long = r - 1.; half = [(.35, .3), (.3, .36), (.55, .62), (.78, .74), (.93, .62), (1., .3)]; leaf = [(long * x, -y) for x, y in half] + [(long * x, y) for x, y in half[::-1]]; P = about('x', 7); blade = panel(np.eye(4), leaf); blade.normal = np.broadcast_to(P.T @ V(0, 0, 1), blade.at.shape)          # five like ones with round ends, hardly turned, and all look straight up: so none is brighter than the others
    b.add([blade], lambda c: (c.lay(c.all, rgb(196, 190, 174)), np.subtract(c.lies, 1, out=c.lies)), [put((0, 0, -.1), about('z', i * 72) @ P) for i in range(5)], fine=1.2)
    b.round([(-.4, .8), (.1, .7), (.1, 0)], put((0, 0, -.1), UP), rgb(150, 148, 140), 8, w=.06, fine=.6); b.on(held[0], lean=held[1])
def strewn(b, places, seed=5, tones=(COAL * 1.6, rgb(74, 70, 66), rgb(96, 76, 54), rgb(128, 120, 104))):
    """Plates and scraps that lie where they were thrown, half in the ground: (x, y, size)"""
    g = np.random.default_rng(seed); kinds = [[] for _ in tones]
    for i, (x, y, size) in enumerate(places): M = put((x, y, .02 * size + .1), turned(('x', g.uniform(-9, 9)), ('y', g.uniform(-9, 9)), ('z', g.uniform(0, 360)))); M[:3, :3] *= V(size, size * g.uniform(.4, .8), 1); kinds[i % len(tones)].append(M)
    for i, at in enumerate(kinds):
        if not at: continue
        a = (np.arange(4) + .5 + g.uniform(-.2, .2, 4)) * np.pi / 2; out = np.c_[np.cos(a), np.sin(a), 0 * a]; top, low = out * (.56, .5, 0) + V(0, 0, .22), out * (.64, .58, 0) - V(0, 0, .5); j = np.arange(4); k = (j + 1) % 4
        flake = Sheet(np.r_[top, low], unit(np.r_[out * .3 + V(0, 0, 1), out]), np.r_[top, low * 1.4][:, :2], np.r_[[(0, 1, 2), (0, 2, 3)], np.c_[j, 4 + j, 4 + k], np.c_[j, 4 + k, k]]); b.add([flake], lambda c, i=i: (metal(tones[i], rust=.3)(c), np.subtract(c.lies, .6, out=c.lies)), at, fine=3.)


# ---------------------------------------------------------------- pieces that the barracks have not
def shell(b, x, arc, paint, close=None, rows=2):
    """Curved sheet along X over an arc of (y, z), its two ends closed below"""
    net = np.array([[(u, *q) for q in arc] for u in np.linspace(*x, rows)]); b.add(sheet_up(net), paint)
    if close is not None:
        for u, s in ((x[0], -1), (x[1], 1)): o = np.array([(u, *q) for q in arc] + [(u, arc[-1][0], close), (u, arc[0][0], close)], float); o = o if area(o)[0] * s > 0 else o[::-1]; b.add([face(o, V(s, 0, 0))], paint, fine=.6)
def rib(b, places, arc, paint, wide=.7, high=.4):
    """A seam that stands up across such a sheet"""
    q = np.c_[np.zeros(len(arc)), np.array(arc, float)]; d = np.gradient(q, axis=0); n = unit(np.cross(d, V(1, 0, 0))); n = n * np.sign(n[:, 2:].sum()); up = q + n * high; w = wide / 2; X = V(1, 0, 0)
    sheets = [grid(np.stack([up - X * (w - .12), up + X * (w - .12)]), np.stack([n, n]))] + [grid(np.stack([up + X * s * (w - .12), q + X * s * w]), np.broadcast_to(unit(X * s + n * .4), (2, *q.shape))) for s in (1, -1)]
    if b.state == 'ruin': sheets = [Sheet(sheets[0].at - V(0, 0, .22), sheets[0].normal, sheets[0].flat, sheets[0].tri, sheets[0].edge)]
    if b.hurt: [b.add([Sheet(s.at, s.normal, s.flat, s.tri, s.edge) for s in sheets], paint, put((x, 0, 0)), fine=.6) for x in places]
    else: b.add(sheets, paint, [put((x, 0, 0)) for x in places])
def quarter(y0, y1, z0, z1, n=8):
    """A quarter of an ellipse: upright at (y0, z0), level at (y1, z1)"""
    return [(y1 + (y0 - y1) * math.cos(t), z0 + (z1 - z0) * math.sin(t)) for t in np.linspace(0, np.pi / 2, n)]
