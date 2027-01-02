# The GLA's toxin tank: a lying barrel of tarred steel on two blocks of concrete, pale at both ends, a lid on top, a pipe over one end and a rack of pipes with a tap at its right side. What is in it is green, and it leaks. On both sides a sign of danger of our own: a yellow lozenge with a black drop that looks at you.
# states: whole, damaged (off one block, one end in the ground, dented, a hole out of which it spouts), ruin (burst and flat, torn open, its front end gone), rubble (plates round a green pool)
#
# The barrel is one surface over (u, v): u along it, v the way round it from its top, above 0 to the left. Each state bends this surface, presses it in to where the game's slime, smoke and fire come out, and cuts holes there; paint goes by u and v, so it is the same tank in all of them.
from buildings.gla_parts import *

REPLACES = {'whole': ['pmtoxictnk'], 'damaged': ['pmtoxictnk_d'], 'ruin': ['pmtoxictnk_e'], 'rubble': ['pmtoxictnk_r']}
R, MID, ASIDE, BACK, FRONT, ROUND = 9.5, 13.3, -.2, -23.4, 21.4, math.pi * 9.5
TAR, BARE, PALE, GREY, DIM = rgb(74, 62, 54), rgb(166, 154, 138), rgb(184, 180, 168), rgb(104, 98, 88), .34
POISON, GLEAM, STAIN, RED, YELLOW = rgb(78, 200, 40), rgb(190, 255, 96), rgb(70, 92, 34), rgb(168, 44, 30), rgb(238, 190, 44)
side_ = lambda degrees: R * math.radians(degrees)                        # v of what lies so many degrees beside the top
DISH = [(0, 1.), (.5, .985), (1.3, .9), (2., .7), (2.45, .4), (2.6, 0)]      # an end of the barrel: how far it stands out, at which part of the radius


# ---------------------------------------------------------------- the barrel
class Barrel:
    """bend: f(places on the whole one) -> where they are now. presses: (u, v, radius, place): pressed in there, so that the middle lies at this place. holes: (u, v, half along it, half round it, seed). ends, arc: from where to where it goes along and round. torn: its front edge is ragged, or ('all') all its edges are."""
    def __init__(s, bend=lambda P: P, presses=(), holes=(), ends=(BACK, FRONT), arc=(-ROUND, ROUND), torn=None):
        s.bend, s.presses, s.ends, s.arc, s.torn, s.seen = bend, [], ends, arc, torn, []
        for u, v, r, to in presses: s.presses.append((u, v, r, V(*to) - s.at([(u, v)])[0]))
        s.holes = [ragged(u, v, (a, e), seed, 13, .42)[::-1] for u, v, a, e, seed in holes]; s.rise = [np.random.default_rng(seed).uniform(-.25, 1, 13) for *_, seed in holes]
    def at(s, q, off=None):
        q = flatly(q); a = q[:, 1] / R; P = s.bend(np.c_[q[:, 0], ASIDE + R * np.sin(a), MID + R * np.cos(a)])
        for u, v, r, way in s.presses: P = P + np.outer(np.exp(-1.6 * (np.hypot(q[:, 0] - u, (q[:, 1] - v + ROUND) % (2 * ROUND) - ROUND) / r) ** 3), way)
        return P if off is None else P + s.normal(q) * np.reshape(off, (-1, 1))
    def normal(s, q): q, d = flatly(q), .15; return unit(np.cross(s.at(q + (d, 0)) - s.at(q - (d, 0)), s.at(q + (0, d)) - s.at(q - (0, d))))
    def spot(s, place):
        """Where on the surface the nearest to this place lies."""
        q = np.stack(np.meshgrid(np.linspace(*s.ends, 120), np.linspace(*s.arc, 160)), -1).reshape(-1, 2); return q[np.linalg.norm(s.at(q) - V(*place), axis=1).argmin()]
    def frame(s, u, v, off=0.):
        """A place on it: X looks out, Y along it."""
        x = s.normal([(u, v)])[0]; y = s.at([(u + .2, v)])[0] - s.at([(u - .2, v)])[0]; y = unit(y - x * (x @ y)); return put(s.at([(u, v)], off)[0], np.stack([x, y, np.cross(x, y)], 1))
    def where(s): q = np.concatenate(s.seen); s.seen.clear(); return q.T     # u and v of all that is painted now
    def mine(s, sheet): far = sheet.edge; sheet.edge = lambda q: (s.seen.append(q), far(q))[1]; return sheet
    def net(s, rows, cols):
        q = np.stack(np.meshgrid(np.linspace(*s.ends, rows + 1), np.linspace(*s.arc, cols + 1), indexing='ij'), -1); g = np.random.default_rng(5)
        if s.torn: q[-1, :, 0] += g.uniform(-2.6, .8, cols + 1) * (1 if s.torn != 'all' else .6)
        if s.torn == 'all': q[0, :, 0] -= g.uniform(-1.6, .5, cols + 1); q[:, 0, 1] -= g.uniform(-1.6, .5, rows + 1); q[:, -1, 1] += g.uniform(-1.6, .5, rows + 1)
        return q
    def shell(s, rows, cols, inside=None, lips=0.):
        """Its surface with its holes. inside: so deep below it that side which one sees through them. lips: so far the steel stands out round them."""
        q = s.net(rows, cols); U, W = np.linspace(*s.ends, rows + 1), np.linspace(*s.arc, cols + 1); n = np.arange(q[..., 0].size).reshape(rows + 1, cols + 1); free = np.ones((rows, cols), bool); flat, tri, out = [q.reshape(-1, 2)], [], [np.zeros(n.size)]
        for h, rise in zip(s.holes, s.rise):
            i0, j0 = (max(np.searchsorted(w, m) - 1, 0) for w, m in zip((U, W), h.min(0) - .3)); i1, j1 = (min(np.searchsorted(w, m), len(w) - 1) for w, m in zip((U, W), h.max(0) + .3)); assert free[i0:i1, j0:j1].all(), 'two holes lie too near each other for this grid'; free[i0:i1, j0:j1] = False
            loop = np.r_[q[i0:i1, j0], q[i1, j0:j1], q[i1:i0:-1, j1], q[i0, j1:j0:-1]]; p, t = triangles(loop, [h]); tri.append(t + sum(map(len, flat))); flat.append(p); out.append(np.r_[np.zeros(len(loop)), rise * lips])
        a, b_, d, e = (k[free] for k in (n[:-1, :-1], n[:-1, 1:], n[1:, :-1], n[1:, 1:])); flat = np.concatenate(flat); no = s.normal(flat); off = np.concatenate(out) - (inside or 0); loops = s.holes + ([np.r_[q[-1], q[-1, ::-1]]] if s.torn else []) + ([np.r_[q[0], q[0, ::-1]], np.r_[q[:, 0], q[::-1, 0]], np.r_[q[:, -1], q[::-1, -1]]] if s.torn == 'all' else [])
        return s.mine(Sheet(s.at(flat) + no * off[:, None], -no if inside else no, flat, np.concatenate([np.c_[a, b_, e], np.c_[a, e, d], *tri]), ways(loops) if loops else None))
    def rims(s, rows=0, cols=0, lips=0., deep=.5):
        """The thickness of its steel, round its holes and along its torn edges."""
        def strip(p, rise, mid): no = s.normal(p); top = s.at(p) + no * rise[:, None]; return grid(np.stack([top, s.at(p) - no * deep]), np.stack([unit(unit(mid - top) + .3 * no)] * 2))
        for h, rise in zip(s.holes, s.rise): yield strip(np.r_[h, h[:1]], np.r_[rise, rise[:1]] * lips, s.at([h.mean(0)])[0])
        if s.torn:
            q = s.net(rows, cols); lines = [(q[-1], (4, 0))] + ([(q[0], (-4, 0)), (q[:, 0], (0, -4)), (q[:, -1], (0, 4))] if s.torn == 'all' else [])
            for p, way in lines: yield strip(p, np.zeros(len(p)), s.at(p + way))
    def hoop(s, u0, u1, off=.28, cols=28):
        """A strap of steel round it."""
        v = np.linspace(*s.arc, cols + 1); line = lambda u, o: s.at(np.c_[v * 0 + u, v], o); no = s.normal(np.c_[v * 0 + (u0 + u1) / 2, v]); along_ = s.at(np.c_[v * 0 + u1, v]) - s.at(np.c_[v * 0 + u0, v]); along_ = unit(along_)
        return s.mine(grid(np.stack([line(u0, -.1), line(u0, off - .1), line(u0 + .12, off), line(u1 - .12, off), line(u1, off - .1), line(u1, -.1)]), np.stack([-along_, unit(no - along_), no, no, unit(no + along_), along_]), ((1, 3), ())))
    def dish(s, front, cols=24, span=(-math.pi, math.pi), at=None):
        """One of its ends. span: only so much of it, round."""
        a = np.linspace(*span, cols + 1); k = 1 if front else -1; f = s.bend if at is None else lambda P: P @ at[:3, :3].T + at[:3, 3]; u = s.ends[1 if front else 0]
        net = np.array([f(np.c_[a * 0 + u + k * x, ASIDE + R * r * np.sin(a), MID + R * r * np.cos(a)]) for x, r in DISH]); no = men.normals(net, False); mid = f(np.array([[u - 9 * k, ASIDE, MID]]))[0]; no = no * np.where((no * (net - mid)).sum(-1, keepdims=True) < 0, -1, 1); no[-1] = unit(no[-2].sum(0)); flat = np.array([np.c_[R * r * np.sin(a), R * r * np.cos(a)] for x, r in DISH]).reshape(-1, 2)
        sh = grid(net, no); return s.mine(Sheet(sh.at, sh.normal, flat, sh.tri, lambda q: np.abs(R - np.hypot(*q.T)) + .05))


# ---------------------------------------------------------------- paint
def danger(c, x, y, size, on, worn=.2):
    """The sign: a yellow lozenge in a black edge, and in it a black drop with two eyes and teeth. x to the side, y up, from its middle."""
    d = (np.abs(x) + np.abs(y)) / size; x, y = x / size, y / size; old = on * (1 - worn * (.3 + 1.5 * step(.42, .62, cloud(c.P, .8, 31, 3)))); c.lay(old * step(1.03, .97, d), rgb(34, 30, 26), .8); c.lay(old * step(.86, .80, d), YELLOW, .8)
    low = np.hypot(x, y + .16) - .33; tip = np.maximum(np.abs(x) - .30 * np.clip((.56 - y) / .62, 0, 1) ** 1.25, np.maximum(-.1 - y, y - .56)); drop = np.minimum(low, tip); q = np.abs(x); eyes = np.hypot(q - .145, (y + .12 - .35 * (q - .145)) * 1.15) - .098; mouth = np.maximum(np.minimum(np.abs(q - .085), q) - .017, np.abs(y + .35) - .06)
    c.lay(old * step(.03, -.03, np.maximum(drop, np.maximum(-eyes, -mouth))), rgb(34, 30, 26), .8)
def tongue(c, x, y, long, wide, seed=1, fresh=1.):
    """Poison that has run down from (0, 0) to y = long, over what is painted already: an old dark stain, in it a bright wet thread with a drop at its end."""
    t = np.clip(y / long, 0, 1); q = np.c_[x * 0 + seed * 3.7, y * .35, x * 0]; away = np.abs(x - 1.1 * wide * (cloud(q, 1., seed, 2) - .5) * 2 * t); w = wide * (1 - .5 * t) * (1 + .5 * (cloud(q, 2.2, seed + 1, 2) - .5)); there = step(-.25, .1, y) * step(1.02, .94, y / long)
    c.lay(.75 * there * step(.35, -.25, away - 1.7 * w), STAIN, .5); core = there * step(.12, -.12, away - .62 * w * (1 + .5 * np.exp(-((t - .95) / .05) ** 2))) * step(1., .93, y / long); c.lay(core * fresh, POISON, .15); c.lay(.8 * core * fresh * step(.1, -.1, away - .22 * w), GLEAM, .1); c.lies -= core; c.glow = c.glow + POISON * (.35 * core * fresh)[:, None]; c.bare = np.maximum(c.bare, core)
def rivets(c, x, y, gap, r=.2, on=1.): q = np.hypot(x, (y + gap / 2) % gap - gap / 2) / r; c.col = c.col * (1 + on * (.34 * step(1, .4, q) - .32 * band(1., 1.7, q, .3)))[:, None]
def hide(s, peeled=0., streams=(), sign_=(1, 1), clean=.8, scars=(), fresh=1., dim=1.):
    """Tar over steel. peeled: how far it is gone, 0 to 1: brown steel shows. streams: (u, v, v where it ends, wide). sign_: how much is left of the one on the left and of the one on the right. scars: (u, v, radius), scraped bare. fresh: how wet the poison still is. dim: how much light the tar gives back: whole it is nearly black."""
    def paint(c):
        u, v = s.where(); P = np.c_[u, v, 0 * u]; c.lay(c.all, mix(TAR, BARE, peeled), .6); wide, run, fine = cloud(P, .09, 3, 3), cloud(np.c_[u * .8, v * .09, 0 * u], 1., 5, 3), cloud(P, .9, 7, 2); c.col = c.col * (1 + .5 * (wide - .5) + .6 * (run - .5) + .2 * (fine - .5))[:, None]
        c.lay(.55 * step(.52, .74, cloud(np.c_[u * .5, v * .16, 0 * u], .5, 15, 4)), RUSTY * .8); c.lay(.5 * step(.5, .72, run + .25 * (fine - .5)), TAR * .62)          # it runs down all round: rust, and tar that was warm once
        for a, e, r in scars: far = np.hypot(u - a, (v - e) * .8) / r + 1.5 * (cloud(P * V(.5, 1.3, 1), .35, 11, 3) - .5); c.lay(.8 * step(1., .75, far) * step(.38, .5, cloud(P * V(.35, 1.6, 1), .8, 12, 2)), BARE * 1.15, .5)          # scraped to the steel where it was hit, in strokes
        for a, e, w, h, tone in ((-9.5, side_(38), 2.9, 2.3, RUSTY * .8), (4.6, side_(-20), 2.3, 2.8, rgb(86, 80, 74)), (14.0, side_(48), 2.1, 2.6, OLIVE * .8), (-16.4, side_(-46), 2.2, 2.4, rgb(118, 104, 82))):
            x, y = w - np.abs(u - a), h - np.abs(v - e); d = np.minimum(x, y); c.lay(.9 * step(-.06, .06, d), tone * (.8 + .4 * cloud(P, .4, 17, 3))[:, None], .7); c.col = c.col * (1 - .5 * np.exp(-((d + .08) / .14) ** 2) + .16 * np.exp(-((d - .2) / .12) ** 2))[:, None]; rivets(c, d - .62, np.where(x < y, v - e, u - a), 1.25, .17, d > 0)
        c.col = c.col * dim; rings = (-13.2, -2.6, 8.4)
        for k, a in enumerate(rings): d = u - a; c.col = c.col * (1 - .5 * np.exp(-(d / .13) ** 2) + .22 * np.exp(-((d - .3) / .13) ** 2))[:, None]; [rivets(c, d - q, v, 1.5) for q in (-.75, .85)]; c.lay(.4 * step(.5, .7, run) * step(2.2, .2, d) * step(-.1, .2, d), RUSTY * .9)
        part = np.searchsorted(rings, u); d = v - np.array([2.5, -4, 3.4, -2.2])[part] * 1.; c.col = c.col * (1 - .42 * np.exp(-(d / .13) ** 2) + .2 * np.exp(-((d - .3) / .13) ** 2))[:, None]; rivets(c, d - .8, u, 1.5)
        for k, left in zip((1, -1), sign_):
            if not left: continue
            x, y = u + 1.4, side_(56) - v * k; on = 1. * (v * k > 0); c.lay(on * left * .8 * step(.12, -.12, np.abs(y) - 1.35) * step(.12, -.12, np.maximum(np.abs((np.abs(x) - .55 * y * np.sign(x) - 7.9 + 1.1) % 2.2 - 1.1) - .58, np.abs(np.abs(x) - 9.) - 3.2)) * step(.36, .44, cloud(P, .7, 19, 3)), RED, .8); danger(c, x, y, 4.9, on * left, .18 if left == 1 else .5)
        [tongue(c, u - a, (v - e) * np.sign(z - e), abs(z - e), w, 50 + i, fresh) for i, (a, e, z, w) in enumerate(streams)]
        c.lies -= clean
    return paint
def strap(s, dim=1., tone=TAR * .9):
    def paint(c): u, v = s.where(); c.lay(c.all, tone, .6); c.col = c.col * (1 + .5 * (cloud(c.P, .5, 23, 3) - .5))[:, None]; c.lay(.6 * step(.5, .66, cloud(c.P, .35, 25, 3)), RUSTY * .8); c.col = c.col * dim; rivets(c, u - np.median(u), v, 2.1, .3); c.lies -= .8
    return paint
def pale(s, stain=1., seed=3, lozenge=1):
    """An end of the barrel: old cream, rust that runs down from its edge, a seam across, the sign small in its middle."""
    def paint(c):
        x, y = s.where(); q = np.hypot(x, y); P = np.c_[x, y, 0 * x]; c.lay(c.all, PALE, .7); c.col = c.col * (1 + .28 * (cloud(P, .13, seed, 3) - .5) + .1 * (cloud(P, .8, seed + 1, 2) - .5))[:, None]; run = cloud(np.c_[x * .9, y * .1, 0 * x], 1., seed + 2, 3); c.lay(.5 * stain * step(.52, .72, run) * step(-7, 6, y), RUSTY); c.lay(.7 * stain * step(.56, .7, cloud(P, .24, seed + 4, 3) + .1 * step(0, -8, y)), rgb(150, 108, 54)); c.lay(.55 * stain * step(-3, -9, y + 3 * (cloud(P, .3, seed + 6, 2) - .5)), TAR)
        c.col = c.col * (1 - .4 * np.exp(-((q - 8.1) / .16) ** 2) - .3 * np.exp(-((x + 2.6) / .12) ** 2) * (q < 8))[:, None]; a = np.arctan2(y, x) * 8.8; rivets(c, q - 8.75, a, 1.84, .17); lozenge and danger(c, x, y - .6, 3.5, c.all * lozenge, .25); c.lies -= .8
    return paint
def liquid(c, k=None):
    """Poison as it stands in a pool: dark where it is thin, foam in threads, bubbles. k: how near the edge, 0 to 1."""
    n, small = cloud(c.P, .2, 61, 3), cloud(c.P, .95, 63, 2); k = np.zeros(len(n)) if k is None else k; c.lay(c.all, POISON * .9, .12); c.col = c.col * (.62 + .8 * n)[:, None]; c.lay(.7 * step(.53, .66, n) * step(.36, .6, small), GLEAM, .2); near, who = cells(c, 1.5, 65, .3); c.lay(.5 * near * (who > .6) * step(.40, .5, n), GLEAM * .9); c.lay(.9 * step(.55, .8, k + .6 * (n - .5)), STAIN * .9, .3); c.lay(.85 * step(.82, .98, k + .5 * (small - .5)), rgb(52, 50, 30), .6)
    c.glow = c.glow + POISON * (.45 * step(.9, .6, k))[:, None]; c.bare = c.all; c.lies -= 1
def inner(s):
    """What one sees through its holes: black steel, green below where the poison stood."""
    def paint(c): s.where(); n = cloud(c.P, .4, 71, 3); c.lay(c.all, rgb(62, 50, 42), .7); c.col = c.col * (.6 + .8 * cloud(c.P, .8, 72, 3))[:, None]; c.lay(.6 * step(.5, .66, cloud(c.P, .5, 74, 3)), RUSTY * .6); low = step(2.6, .9, c.z); c.lay(.85 * low * step(.42, .58, n), POISON * .55, .3); c.lay(.6 * low * step(.60, .7, n), POISON); c.lies -= 1; c.bare = c.all
    return paint
torn_steel = lambda c: (c.lay(c.all, rgb(150, 138, 120), .5), np.multiply(c.col, (.6 + .8 * cloud(c.P, 1.1, 73, 2))[:, None], out=c.col), c.lay(.7 * step(.5, .6, cloud(c.P, .5, 75, 2)), SOOT), np.subtract(c.lies, 1, out=c.lies))
piped = lambda tone=rgb(128, 92, 68), seed=3: lambda c: (metal(tone, seed, .0)(c), c.lay(.7 * step(.5, .64, cloud(c.P, .6, seed + 1, 3)), RUSTY * .7), c.lay(.4 * step(.62, .7, cloud(c.P, .45, seed + 2, 3)), FADED), np.subtract(c.lies, .7, out=c.lies))
def stone(c): c.lay(c.all, GREY, .95); blotch(c, 1.16, .8, .2, 5); joints(c, (2.1, c.z, .4), dark=.25, wide=.12); c.lay(.7 * step(.5, .64, cloud(c.P * V(1, 1, .2), .5, 27, 3)) * (np.abs(c.N[:, 2]) < .6), TAR * .7); c.lies -= .4


# ---------------------------------------------------------------- what belongs to it
def pool(b, x, y, r, seed=1, high=.9, foot=-.7, n=26):
    """A pool with a ragged edge. It rises towards its middle and its edge goes into the ground, which is never quite even."""
    g = np.random.default_rng(seed); a = np.arange(n) * 2 * np.pi / n; rx, ry = np.broadcast_to(r, 2); far = .78 + .3 * g.uniform(0, 1, n); far = (far + np.roll(far, 1) * .6) / 1.6 + .22 * (g.uniform(0, 1, n) > .82); net = np.array([[(x + rx * q * w ** p * math.cos(t), y + ry * q * w ** p * math.sin(t), foot + (high - foot) * h) for t, w in zip(a, far)] for q, h, p in ((1.12, 0, 1), (.98, .62, 1), (.80, .84, 1), (.45, .97, .6), (.02, 1, 0))])
    def paint(c): t = np.arctan2((c.y - y) / ry, (c.x - x) / rx) % (2 * np.pi); liquid(c, np.hypot((c.x - x) / rx, (c.y - y) / ry) / np.interp(t, np.r_[a, 2 * np.pi], np.r_[far, far[:1]]))
    b.add(soft(net, True), paint, fine=.9)
def saddle(b, x, at=None, wide=6.4, high=6.2):
    arc = np.linspace(wide, -wide, 9); b.bar((x - 1.7, 0, 0), (x + 1.7, 0, 0), [(-wide - .5, -2.5), (wide + .5, -2.5), (wide, high)] + [(y, MID + .15 - math.sqrt(R * R - y * y) + (high - MID - .15 + math.sqrt(R * R - wide * wide))) for y in arc[1:-1]] + [(-wide, high)], stone, w=.25, at=at)
def lid(b, M):
    """A neck with a round lid on it, and its bolts."""
    b.round([(-.6, 1.8), (.55, 1.8), (.55, 2.35), (.95, 2.35), (1.1, 1.4), (1.1, 0)], M, lambda c: (piped(rgb(92, 66, 50), 9)(c), rivets(c, np.hypot(c.b, c.c) - 1.95, np.arctan2(c.c, c.b) * 1.95, 1.53, .2)), 14, w=.1, fine=1.2)
def gauge(b, s, u, k, level=.5):
    """A glass on its side that shows how full it is."""
    a = np.linspace(58, 116, 8); p = s.at([(u, k * side_(t)) for t in a], .5); full = s.at([(u, k * side_(58 + 58 * level))])[0][2]
    def glass_(c): on = step(full + .1, full - .1, c.z); c.lay(c.all, rgb(60, 66, 58), .2); c.lay(on, POISON, .2); c.lay(.7 * on * step(.6, .9, c.N[:, 2]), GLEAM); c.glow = c.glow + POISON * (.9 * on)[:, None]; c.lies -= 1; c.bare = c.all
    b.tube(p, .32, glass_, 6, fine=.9)
    for t in (a[0], a[-1]): M = s.frame(u, k * side_(t), .15); b.box((-.6, .9), (-.6, .6), (-.5, .5), piped(), at=[M], w=.08, fine=.7)
def vent(b):
    """The pipe from its top over its back end down to the ground."""
    b.pipe([(-16, ASIDE, MID + R - .3), (-16, ASIDE, 23.5), (-27.5, ASIDE, 23.5), (-27.5, ASIDE, -1.5)], .46, piped(rgb(96, 70, 54), 5), 7); b.rod((-25.4, ASIDE, MID + 1), (-27.5, ASIDE, MID + 1), .25, piped()); b.round([(-1, 1.3), (.5, 1.1), (.5, 0)], put((-27.5, ASIDE, 0), UP), stone, 9, w=.12, fine=.8)
def rack(b):
    """Two upright pipes before its right side, out of the barrel and joined by two loops, and the tap at which the poison is drawn: it drips."""
    P = piped()
    for x in (-13.1, 7.4): b.rods([((x, -11.4, -1.5), (x, -11.4, 8.9))], .58, P, 7); b.rods([((x, -7.4, 6.4), (x, -11.4, 6.4))], .45, P, 6); b.round([(-.25, .85), (.25, .85), (.25, 0)], put((x, -11.4, 8.9), UP), P, 8, w=.1, fine=.7)
    b.pipe([(-13.1, -11.4, 7.7), (-13.1, -13.5, 7.7), (7.4, -13.5, 7.7), (7.4, -11.4, 7.7)], .36, P, 6, flanges=False); b.pipe([(-13.1, -11.4, 2.2), (-13.1, -14.9, 2.2), (7.4, -14.9, 2.2), (7.4, -11.4, 2.2)], .45, P, 6, flanges=False)
    b.round([(-1.2, .8), (-.8, .8), (-.7, .6), (.7, .6), (.8, .8), (1.2, .8)], along((-2.2, -14.9, 2.2), (-1.2, -14.9, 2.2)), P, 8, w=.08, fine=.8); b.rod((-2.2, -14.9, 2.6), (-2.2, -14.9, 3.9), .2, P); ring = [(-2.2 + 1.15 * math.cos(a), -14.9 + 1.15 * math.sin(a), 3.9) for a in np.linspace(0, 2 * np.pi, 11)]; b.tube(ring, .2, RED, 4, fine=.7); b.rods([((-3.35, -14.9, 3.9), (-1.05, -14.9, 3.9)), ((-2.2, -16.0, 3.9), (-2.2, -13.8, 3.9))], .13, RED)


# ---------------------------------------------------------------- its states
def body(b, s, rows, cols, paint, caps, lips=0., deep=.5):
    b.add([s.shell(rows, cols, lips=lips)], paint, fine=1.)
    if s.holes or s.torn: b.add([s.shell(rows, cols, inside=deep)], inner(s), fine=.45); b.add(list(s.rims(rows, cols, lips, deep)), torn_steel, fine=.8)
    for front, coat_ in caps: b.add([s.dish(front)], coat_, fine=.85)
def shade(b, s, n=10, x=None):
    """The simple body that throws its shadow: the barrel itself, with few sides"""
    b.cast.append(solid([s.at([(u, v) for v in np.linspace(-ROUND, ROUND, n + 1)[:-1]], -.5) for u in (x or np.array(s.ends) * .99)], 0))

def whole(b):
    s = Barrel(); body(b, s, 16, 28, hide(s, 0., [(16.3, side_(8), side_(74), .75), (16.9, side_(-8), side_(-88), .85), (15.2, side_(-9), side_(-38), .5), (8.5, side_(62), side_(100), .5)], clean=1., fresh=.75, dim=DIM), [(True, pale(s)), (False, pale(s, seed=8))])
    for u in (-22.3, 19.9): b.add([s.hoop(u - .9, u + .9)], strap(s, DIM), fine=.9)
    saddle(b, -21); saddle(b, 19); lid(b, s.frame(16.3, 0)); gauge(b, s, 12.2, -1, .45); gauge(b, s, 12.2, 1, .45); vent(b); rack(b); pool(b, -2.4, -14.7, (2.6, 1.6), 4, .6, -.6, 16); shade(b, s); b.casts([(-22.5, -6), (-19.5, -6), (-19.5, 6), (-22.5, 6)], (-1, 8)); b.casts([(17.5, -6), (20.5, -6), (20.5, 6), (17.5, 6)], (-1, 8))

SPOUT = (8.6, -6.15, 10.1)                                               # where the game's slime comes out of the hit one
def damaged(b):
    M = put((0, 0, 4.15)) @ put(turn=turned(('x', 5), ('y', -8.2))) @ put((0, 0, -MID)); lean = lambda P: P @ M[:3, :3].T + M[:3, 3]; first = Barrel(lean); u, v = first.spot(SPOUT)
    s = Barrel(lean, [(u, v, 6., SPOUT), (-7.5, side_(-16), 8.5, lean(V(-7.5, -3.6, MID + R - 3.9)[None])[0]), (-14, side_(52), 5, lean(V(-14, 6.2, MID + 3.6)[None])[0])], [(u, v, 2.7, 2.3, 3)])
    body(b, s, 22, 28, hide(s, .5, [(u + .2, v - .8, side_(-112), 1.5), (u - 1.9, v - .6, side_(-84), .7), (u + 2., v - .4, side_(-72), .6), (16.3, side_(8), side_(70), .7)], (1, .6), .55, [(u, v, 5), (-7.5, side_(-16), 6), (-14, side_(52), 4)]), [(True, pale(s)), (False, pale(s, 1.4, 8))], .8)
    for w in (-22.3, 19.9): b.add([s.hoop(w - .9, w + .9)], strap(s), fine=.9)
    lid(b, s.frame(16.3, 0)); gauge(b, s, 12.2, 1, .3); saddle(b, 19, put((0, .3, -3.3), turned(('y', 4), ('x', -3)))); P = piped(rgb(150, 112, 82))
    b.pipe([(-18.2, -9.7, .9), (-17.2, -11.4, .9), (-27.6, -16.3, .8), (-37.4, 4.4, .6)], .46, piped(rgb(120, 88, 66), 5), 7); b.pipe([(-13.2, -11.9, .7), (-13.2, -15.2, .8), (7.5, -15.2, .7), (7.5, -11.9, .5)], .5, P, 7); b.rod((-1.1, -16.9, .9), (3.2, -10.3, 1.7), .55, P, 7)
    b.add([shard(k, 5, .7) for k in (3,)], stone, [put((x, y, z), turned(('x', t), ('z', 3 * t))) @ np.diag([w, w, w * .8, 1]) for x, y, z, t, w in ((-20.5, -10.6, .5, 18, 3.4), (-17.2, 8.6, .6, -14, 2.6), (-23.4, 8.3, .3, 25, 2.), (-14.9, -9.7, .3, -20, 1.8))], fine=1.4)
    pool(b, u + 1.5, -12.6, (6.2, 3.3), 6); shade(b, s)

def crushed(P):
    """Burst and fallen flat: broad, with a fold all along its top, buckled across."""
    x, q, h = P[:, 0], (P[:, 1] - ASIDE) / R, (P[:, 2] - MID) / R; y = 1.4 + np.interp(x, (-25, -8, 24), (9.4, 9.6, 10.6)) * np.sign(q) * np.abs(q) ** .9; top = np.interp(x, (-25, -19, -9, 1, 12, 24), (8.2, 8.3, 6.9, 6.1, 6.7, 7.0)); z = np.where(h > 0, top * np.abs(h) ** .55, -1.3 * np.abs(h) ** .6)
    fold = np.exp(-np.abs(y + 2.9 - .03 * x) / 2.6); wave = np.abs((x * .17 + y * .055) % 1 - .5) * 2; up = np.clip(h, 0, 1) ** .5; return np.c_[x + 1.7, y + .5 * np.sin(x * .33), z - up * (1.9 * fold + .8 * (wave - .4))]
def ruin(b):
    plain = Barrel(crushed); at = lambda *p: plain.spot(p); fire1, fire2, slime1, slime2, smoke = (-5.97, -2.43, 4.97), (8.97, -2.43, 4.97), (12.77, 8.94, 4.85), (-9.66, -4.38, 4.85), (9.81, 6.19, 4.94)
    low, high = ((V(*p) + V(*q)) / 2 for p, q in ((fire1, slime2), (slime1, smoke))); a, e, f = at(*low), at(*high), at(*fire2)          # two of them lie so near each other that one tear does for both
    s = Barrel(crushed, [(*a, 4., low), (*f, 3., fire2), (*e, 3.6, high)], [(*a, 3.9, 2.1, 12), (*f, 2.2, 1.9, 5), (*e, 3.1, 2.7, 8)], torn=1)
    body(b, s, 28, 30, hide(s, .42, [(a[0] - 1.6, a[1] - 1.4, side_(-118), 1.3), (a[0] + 2, a[1] - 1.2, side_(-84), .8), (e[0] + .6, e[1] + 1.8, side_(118), 1.5), (e[0] - 2, e[1] + 1.6, side_(88), .7), (f[0], f[1] - 1, side_(-76), .8)], (.55, .5), .5, [(a[0], a[1], 5), (f[0], f[1], 4), (e[0], e[1], 4)]), [(False, pale(s, 1.5, 8, .6))], 1.)
    b.add([s.hoop(-23.2, -21.4)], strap(s), fine=.9); b.floor([(-14, -5.5), (20.5, -6), (21.5, 9), (-12, 8.5)], 1.2, lambda c: (liquid(c, .55 + .9 * (cloud(c.P, .16, 77, 2) - .3)), np.multiply(c.col, .6, out=c.col)), fine=.6)
    M = put((24.9, 2.6, 1.6), turned(('y', 78), ('z', 38))); saddle(b, 0, M @ put((0, 0, -2)), high=4.6); P = piped(rgb(150, 112, 82))
    b.add([s.dish(True, 11, (.35 * np.pi, 1.25 * np.pi), put((23.4, -4.6, 1.2), turned(('y', 62), ('z', -24))) @ put((-FRONT, 0, -MID)))], pale(s, 1.5, 3, 0), fine=.8)
    b.pipe([(-22, 11.6, 3.2), (-27.3, -10.2, .8), (-16, -13, .8), (-15.2, -10.4, 1.4)], .46, piped(rgb(120, 88, 66), 5), 7); q = [s.at([p], .6)[0] for p in ((at(9, 2.5, 6)), (at(20, 7, 6)))]; b.pipe([q[0], q[1], q[1] + (-.6, 3.6, .2)], .5, P, 7); b.rod(s.at([at(8, 2.6, 6)], .4)[0], s.at([at(12, 8.6, 5)], 2.2)[0], .5, P, 7)
    pool(b, -7, -8.8, (8.6, 4.2), 9, .9); pool(b, 23.4, -2.6, (5.2, 6.), 11, .7); pool(b, 12.5, 10.6, (4.6, 2.), 13, .7); shade(b, s, x=(-23, -8, 6, 20))

def rubble(b):
    b.look |= dict(dusty=.1); pool(b, 0, .8, (11., 9.4), 21, 1., -.7, 32)
    def plate(ends, arc, at, turns, k=1.):
        """A piece of the barrel, lying at `at`. k: how much of its roundness is left"""
        mid = V(sum(ends) / 2, 0, 0); a0 = sum(arc) / 2 / R; T = turned(*turns)
        def bend(P): a = np.arctan2(P[:, 1] - ASIDE, P[:, 2] - MID) - a0; a = (a + np.pi) % (2 * np.pi) - np.pi; r = R / k; return np.c_[P[:, 0] - mid[0], r * np.sin(a * k), r * (np.cos(a * k) - 1)] @ T.T + at
        s = Barrel(bend, ends=ends, arc=arc, torn='all'); n, m = max(4, int(np.ptp(ends) / 2)), max(4, int(np.ptp(arc) / 2)); b.add([s.shell(n, m)], hide(s, .45, clean=.5, sign_=(.6, .6)), fine=1.); b.add([s.shell(n, m, inside=.45)], inner(s), fine=.7); b.add(list(s.rims(n, m, 0, .45)), torn_steel, fine=.7)
    plate((-22, -10), (side_(-58), side_(20)), (-13.8, 3.8, .9), (('x', 168), ('y', 5), ('z', 62)), k=.7); plate((4, 15), (side_(18), side_(92)), (14.2, 7.0, 3.1), (('x', -8), ('y', -9), ('z', -38)), k=.8); plate((8, 17), (side_(-100), side_(-30)), (11.9, -5.2, .7), (('x', 176), ('y', -7), ('z', 24))); plate((-7, 3), (side_(30), side_(84)), (-3.2, -7.0, 1.8), (('x', 9), ('y', 6), ('z', 14)), k=.6)
    s = Barrel(); b.add([s.dish(True, 15, (-.3 * np.pi, 1.05 * np.pi), put((-15.6, -4.4, -.5), turned(('y', -82), ('z', 28))) @ np.diag([1., .74, .74, 1]) @ put((-FRONT, 0, -MID)))], pale(s, 1.3, 3, .8), fine=.8); b.add([s.dish(False, 9, (.1 * np.pi, .8 * np.pi), put((5.6, -6.2, .3), turned(('y', 80), ('z', -70))) @ np.diag([.9, .7, .7, 1]) @ put((-BACK, 0, -MID)))], pale(s, 1.5, 8, 0), fine=.8)
    saddle(b, 0, put((16.2, -2.4, .9), turned(('y', 80), ('z', 48))) @ put((0, 0, -2)), 6., 4.4); P = piped(rgb(150, 112, 82)); b.rod((-8.4, 6.6, .6), (-6, 14.4, 1.3), .55, P, 7); b.pipe([(2.2, 5.1, 1.2), (8.2, 5.8, 1.7), (8.6, 4.8, 1.5)], .5, P, 7); b.rod((-4.2, 2.6, .9), (-.4, 6.6, 1.9), .4, P, 6)
    b.add([shard(5, 5, .7)], stone, [put((x, y, .5), turned(('x', t), ('z', 3 * t))) @ np.diag([w, w, w * .8, 1]) for x, y, t, w in ((-19.2, 2.2, 12, 2.6), (18.6, 3.6, -16, 2.2), (-9.5, -8.6, 22, 2.), (9.4, 10.2, -12, 1.9))], fine=1.4); scraps(b, [(-9.8, -5.6, .9, 40, 3.4, 2.2), (4.6, 9.2, .9, 110, 3., 2.), (7.9, -9.4, .7, -30, 3., 1.9)], colours=(TAR * 1.4, RUSTY, FADED * .8))

def make(state='whole'):
    b = Building(stone, state, hidden=['PLANE05'] if state in ('ruin', 'rubble') else []); b.look |= dict(dusty=.22, dusthigh=3., bright=.95 if state == 'damaged' else 1.); b.quality = (84, 76)
    if state == 'ruin': b.soot = [(-6, -2.4, 5, 5.5), (9, -2.4, 5, 4.2), (11, 7.5, 5, 4)]
    if state == 'rubble': b.soot = [(12.2, -4.8, 1.5, 6.5), (-3, -9, 1, 4)]
    dict(whole=whole, damaged=damaged, ruin=ruin, rubble=rubble)[state](b); return b
