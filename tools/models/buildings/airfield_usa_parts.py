# What the house, the gate and the crane of America's war factory share: its measures, its paint, and what bends and tears when it is hit.
from buildings.kit import *
from buildings.barracks_usa import SAND, WALL, FOOT, STONE, SILVER, OLIVE, POST, box

MID = -30.6                                                               # the middle of the hall, and of its gate, across
WOODEN, DECK, SHEET, STEEL_, GOLD, PAINT, YARD = rgb(242, 231, 198), rgb(112, 98, 78), rgb(178, 168, 144), rgb(104, 106, 104), rgb(226, 178, 56), rgb(226, 220, 196), rgb(178, 166, 140)

def boards(c):
    """The walls of the hall: wide upright boards, washed out below the eaves"""
    c.lay(c.all, WOODEN, .85); blotch(c, 1.06, .92); n = np.floor(c.t / 2.9); c.col = c.col * (.94 + .12 * men.noise(np.c_[n, n * 0, n * 0] * 1., 1.7, 5))[:, None]; joints(c, (2.9, c.t, 0), dark=.22, wide=.18); streaks(c, 23.5, .3)
def colour(c):
    """The army's colour, a little brighter: its strips lie in the shade of what stands out above them"""
    army(c); c.col = c.col * 1.9
def silver(c): metal(SILVER * 1.07)(c); c.col = c.col * (.9 + .16 * step(.1, .95, c.N[:, 2]))[:, None]; streaks(c, 40, .18, colour=rgb(120, 112, 96), long=30.)
def star(u, v, r):
    """A plain star with five points: 1 inside, 0 outside. u to the right and v up from its middle."""
    a = (np.arctan2(u, v) * 5 / (2 * np.pi) + .5) % 1 - .5; a = np.abs(a) * 2 * np.pi / 5; x, y = np.hypot(u, v) * np.sin(a), np.hypot(u, v) * np.cos(a); k, t = np.pi / 5, r * .382; p, q = (0., r), (t * math.sin(k), t * math.cos(k)); n = V(p[1] - q[1], q[0] - p[0]) / math.dist(p, q); return step(.1, -.1, (x - p[0]) * n[0] + (y - p[1]) * n[1])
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
def broken(b, first, sink=None, holes=(), fine=18., rough=4.8):
    """What has been built since b.pieces had `first` entries is bent and torn. sink(places) -> how far each place has come down. holes: (x, y, z, radius) where it is torn open, after it has come down. fine, rough: how long its pieces are, and those at the edge of a hole."""
    def torn(p): return np.min([np.linalg.norm((p - V(*h[:3])) / (1, 1, 1.6), axis=1) / h[3] + .7 * (cloud(p, .45, 9 + i, 2) - .5) for i, h in enumerate(holes)], 0) if len(holes) else np.full(len(p), 9.)
    def down(p): return np.c_[p[:, :2], p[:, 2] - (sink(p) if sink else 0)]
    def tilt(p):                                                          # how normals turn there
        if not sink: return np.zeros((len(p), 3)), np.ones(len(p))
        g = np.stack([(sink(p + e) - sink(p - e)) / 1. for e in np.eye(3) * .5], -1); return g, 1 - np.clip(g[:, 2], None, .8)
    pieces = []
    for p in b.pieces[first:]:
        one = len(p.places) == 1; M = p.places[0]; size = max(np.linalg.norm(np.ptp(sh.at, axis=0)) for sh in p.sheets)
        if not one or size < 9:                                           # small things stay stiff
            out = []
            for M in p.places:
                mid = world(M, p.sheets[0].at).mean(0)[None]; g, k = tilt(mid); n = unit(V(0, 0, 1) + V(*g[0][:2], 0)); x = unit(V(1, 0, 0) - n * n[0]); T = np.eye(4); T[:3, :3] = np.stack([x, np.cross(n, x), n], 1); T[:3, 3] = down(mid)[0]; new = T @ put(-mid[0]) @ M
                if torn(down(mid))[0] > 1: out.append(new)
            if out: p.places = out; pieces.append(p)
            continue
        near = lambda P: np.where(np.abs(torn(down(P)) - 1) < .2 * 4.8 / rough, rough, fine); inv_ = np.linalg.inv(M); left = []
        for sh in p.sheets:
            sh = finer(sh, M, near); P = world(M, sh.at); g, k = tilt(P); N = np.asarray(sh.normal, float) @ M[:3, :3].T; N = unit(N + g * (N[:, 2] / k)[:, None]); P = down(P); keep = torn(P[sh.tri].mean(1)) > 1
            if keep.any(): new = object.__new__(Sheet); new.__dict__ = dict(at=world(inv_, P), normal=N @ M[:3, :3], flat=sh.flat, tri=sh.tri[keep], edge=sh.edge); left.append(new)
        if not left: continue
        p.sheets = left
        if len(holes):
            def pale(c, paint=p.paint): paint(c); k = step(1.16, 1.02, torn(c.P)); c.lay(.75 * k, np.minimum(c.col * 1.9 + .12, 1)); c.edge = np.where(k > .3, 9, c.edge)
            p.paint = pale
        pieces.append(p)
    b.pieces[first:] = pieces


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
    if b.hurt: [b.add([Sheet(s.at, s.normal, s.flat, s.tri, s.edge) for s in sheets], paint, put((x, 0, 0)), fine=.6) for x in places]
    else: b.add(sheets, paint, [put((x, 0, 0)) for x in places])
def quarter(y0, y1, z0, z1, n=8):
    """A quarter of an ellipse: upright at (y0, z0), level at (y1, z1)"""
    return [(y1 + (y0 - y1) * math.cos(t), z0 + (z1 - z0) * math.sin(t)) for t in np.linspace(0, np.pi / 2, n)]
