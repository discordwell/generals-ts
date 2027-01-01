# What fire and shells have done to America's particle cannon and its supply drop zone: a ring of steel whose rim is torn out and bent, with the bars that carried it and depth behind them; bars at any other torn place; burns that begin at a hole and are drawn out by one wind; clean shell holes.
from buildings.kit import *
from buildings.warfactory_parts import charred

BRIGHT, IRON_, CAVE = rgb(216, 214, 206), rgb(150, 138, 122), rgb(30, 27, 26)
off = lambda a, b: (a - b + 180) % 360 - 180                              # from b to a, in degrees


class Rim:
    """A round wall that has been hit, seen from its middle. notches: (middle in degrees, half its width there, the height that is left); bent: (degrees, how far the rim has come down there, how far it has been pushed outwards); between these places it goes straight, as plates do. foot, top: between which heights it bends."""
    def __init__(s, mid, notches=(), bent=(), foot=1.7, top=10.8, seed=3):
        s.mid, s.notches, s.foot, s.top, s.seed = V(*mid, 0), notches, foot, top, seed; q = sorted(bent) or [(0, 0, 0)]; s.at = np.array([q[-1][0] - 360] + [x[0] for x in q] + [q[0][0] + 360], float); s.by = np.array([q[-1][1:]] + [x[1:] for x in q] + [q[0][1:]], float)
    def place(s, a, r, z):
        """Where a point of the whole wall lies now: the angle, how far from the middle, how high"""
        a, r, z = np.broadcast_arrays(np.asarray(a, float), r, z); w = np.clip((z - s.foot) / (s.top - s.foot), 0, 1); k = off(a, 0); down, out = (np.interp(k, s.at, s.by[:, i]) for i in (0, 1)); r = r + w * out; t = np.radians(a); return s.mid + np.stack([r * np.cos(t), r * np.sin(t), z - w * down], -1)
    def left(s, a, other=0):
        """How high the wall still stands at these angles, in the heights of the whole one: teeth of unlike size. other: another number, other teeth"""
        h = np.full(len(a), 99.)
        for i, (m, half, low) in enumerate(s.notches): g = np.random.default_rng(s.seed + 7 * i + 31 * other); u = np.abs(off(a, m)) / half; teeth = np.where(np.arange(len(a)) % 2, 1, -1) * g.uniform(.1, 1., len(a)) * .17 * (s.top - low); h = np.minimum(h, np.where(u < 1.12, low + (s.top + 1 - low) * np.clip(u, 0, 1.12) ** 2.2 + teeth, 99))
        return h
    def columns(s, step_=9., teeth=2.3):
        g = np.random.default_rng(s.seed); a = [x for x in np.arange(-180, 180, step_) if not any(abs(off(x, m)) < half * 1.2 for m, half, _ in s.notches)]
        for m, half, _ in s.notches: n = int(2.4 * half / teeth); a += list(m - half * 1.2 + (np.arange(n + 1) + np.r_[0, g.uniform(-.3, .3, n - 1), 0]) * 2.4 * half / n)
        a = np.unique(np.round([off(x, 0) for x in a], 3)); return np.r_[a, a[0] + 360]
    def near(s, a, more=1.15): return np.any([np.abs(off(np.asarray(a, float), m)) < half * more for m, half, _ in s.notches], 0) if s.notches else np.zeros(np.shape(a), bool)

    def skin(s, b, profile, paint, other=0, inwards=False, back=None, thick=.4, fine=1.):
        """One side of it: profile (r, z) from its foot up, cut where it is torn. inwards: one sees it from the middle; back: paint of its other side, which shows through the notches"""
        a = s.columns(); h = s.left(a[:-1], other); h = np.r_[h, h[0]]; p = np.array(profile, float); z = np.minimum(p[:, 1][:, None], h); r = np.stack([np.interp(z[:, j], p[:, 1] + np.arange(len(p)) * 1e-6, p[:, 0]) for j in range(len(a))], 1); torn = h < p[-1, 1]
        g = np.random.default_rng(s.seed + other); curl = np.where(torn, g.uniform(-.1, .9, len(a)), 0); curl[-1] = curl[0]; r[-1] += curl * (-.5 if inwards else 1); P = s.place(np.broadcast_to(a, z.shape), r, z)
        t = np.radians(a); d = np.gradient(p, axis=0); d = d / np.linalg.norm(d, axis=1)[:, None]; n = np.stack([d[:, 1][:, None] * np.cos(t), d[:, 1][:, None] * np.sin(t), np.broadcast_to(-d[:, 0][:, None], z.shape)], -1); n = -n if inwards else n

        sheet = grid(P, n); b.add([sheet], paint, fine=fine)
        if back is None: return
        on = np.nonzero(s.near(a))[0]; groups = np.split(on, np.nonzero(np.diff(on) > 1)[0] + 1)
        for q in groups:
            if len(q) < 2: continue
            behind = P[:, q] - n[:, q] * thick; b.add([grid(behind, -n[:, q])], back, fine=.7); edge = np.stack([P[-1, q], behind[-1]]); b.add([grid(edge, np.broadcast_to(V(0, 0, 1.), edge.shape))], torn_edge, fine=.9)
    def crown(s, b, profile, paint):
        """What lies along its top, only where neither side is torn: its ends are ragged, as the two sides do not break at the same place"""
        a = s.columns(); whole = np.minimum(s.left(a[:-1], 0), s.left(a[:-1], 1)) > s.top - .3; whole = np.r_[whole, whole[0]]; p = np.array(profile, float); start = np.nonzero(whole)[0]; groups = np.split(start, np.nonzero(np.diff(start) > 1)[0] + 1); d = np.gradient(p, axis=0); d = d / np.linalg.norm(d, axis=1)[:, None]
        for q in groups:
            if len(q) < 2: continue
            t = np.radians(a[q]); P = s.place(np.broadcast_to(a[q], (len(p), len(q))), p[:, :1], p[:, 1:]); n = np.stack([d[:, 1][:, None] * np.cos(t), d[:, 1][:, None] * np.sin(t), np.broadcast_to(-d[:, 0][:, None], (len(p), len(q)))], -1); b.add([grid(P, n, ((1, 2), ()))], paint)
    def bars(s, b, profile, paint, seed=5, r=.27):
        """In each notch what carried the skin: posts that follow it, of unlike length, some bent over, and hoops that end in the air"""
        g = np.random.default_rng(seed); p = np.array(profile, float); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at = lambda t: [np.interp(t * way[-1], way, p[:, k]) for k in (0, 1)]
        for m, half, low in s.notches:
            for x in np.arange(-half * .9, half, 360 / 50):
                x = m + x + g.uniform(-1.2, 1.2); long = g.choice((.5, .72, .95)) * g.uniform(.85, 1.1); lean, out = g.uniform(-9, 9), g.uniform(-1.6, 2.4); P = [s.place(x + lean * t ** 2.5, at(t)[0] - .8 + out * t ** 3, at(t)[1] - .9 * max(0, t - .6)) for t in np.linspace(0, long, 5)]; b.tube(np.array(P), [r * 1.15] * 4 + [r * .8], paint, 4, fine=.6)
            for z in (4.9, 7.7):
                for side in (-1, 1):
                    far = half * g.uniform(.35, .95); drop, out = g.uniform(-.5, 2.2), g.uniform(-.8, 2.4); u = np.interp(z, p[:, 1], p[:, 0]) - .9; P = [s.place(m + side * (half * 1.25 - far * t), u + out * t ** 3, z - drop * t ** 2.4) for t in np.linspace(0, 1, 5)]; b.tube(np.array(P), [r * .9] * 4 + [r * .6], paint, 4, fine=.6)


def stubs(b, at, out, r, n, paint, seed=1, thick=.24, long=(.35, 1.25)):
    """Bars that stick out of the edge of a torn hole round `at`, which looks to `out`: each of another length, most of them bent over, none that crosses all of it"""
    g = np.random.default_rng(seed); M = along(at, V(*at) + V(*out)); a = (np.arange(n) + g.uniform(-.3, .3, n)) * 2 * np.pi / n
    for t in a: q = lambda k, x: move(M, V(x, r * k * math.cos(t), r * k * math.sin(t))[None])[0]; l = g.uniform(*long); b.tube(np.array([q(1.12, -.5), q(1 - .45 * l, -.35), q(1 - .8 * l, g.uniform(-.4, 1.)), q(1 - l, g.uniform(-.6, 2.4))]), [thick, thick, thick * .85, thick * .6], paint, 4, fine=.6)
def scrap(b, M, size, paint, back, seed=1, curve=.05):
    """A torn piece of sheet that has fallen, with a bend in it. size: along X and Y"""
    o = ragged(0, 0, (size[0] / 2, size[1] / 2), seed, 11, .45); q = np.abs(o).max(0); q, tri = triangles(o); z = curve * q[:, 1] ** 2; n = unit(np.c_[0 * z, -2 * curve * q[:, 1], 0 * z + 1]); at = np.c_[q, z]; edge = ways([o]); ring = np.r_[o if turning(o) > 0 else o[::-1]]; ring = np.r_[ring, ring[:1]]; top = np.c_[ring, curve * ring[:, 1] ** 2]; side = unit(np.c_[ring, 0 * ring[:, 0]])
    b.add([Sheet(at, n, q, tri, edge)], paint, M); b.add([Sheet(at - n * .35, -n, q, tri[:, [0, 2, 1]], edge)], back, M, fine=.6); b.add([grid(np.stack([top, top - (0, 0, .35)]), np.stack([side, side]))], torn_edge, M, fine=.7)


# ---------------------------------------------------------------- paint
def bare_iron(c): c.lay(c.all, IRON_, .9); c.lay(.55 * step(.5, .66, cloud(c.P, .5, 4, 2)), RUST * .9); c.col = c.col * (.62 + .5 * step(-.2, .9, c.N[:, 2]))[:, None]; c.lies -= .8
def torn_edge(c): c.lay(c.all, BRIGHT); c.col = c.col * (.62 + .6 * cloud(c.P, .9, 5, 2))[:, None]; c.lies -= .8; c.edge = c.edge * 0 + 9
def cave(c): c.lay(c.all, CAVE); c.lay(.35 * step(.5, .7, cloud(c.P, .35, 8, 3)), IRON_ * .7); c.lies -= 1; c.bare = c.all * .6
def struck(b, fires, holes=(), much=1., seed=7, lit=0.):
    """All that has been built: burnt at `fires` (x, y, z, radius), each drawn out to the same side, and shot through at `holes` (x, y, z, radius): black, with a bright torn edge and a grey splash. What lies between stays clean, and so does the army's colour. lit: so much of its light by night what shines keeps under the soot, as windows that are whole."""
    def over(paint):
        def skin(c):
            paint(c); team, col, glow = c.team.copy(), c.col.copy(), c.glow.copy(); charred(c, fires, much, seed); c.glow = np.maximum(c.glow, glow * lit)
            for x, y, z, r in holes:
                q = c.P - (x, y, z); d = np.linalg.norm(q, axis=1) / r
                if d.min() > 3.4: continue
                turn = np.arctan2(q[:, 2] + .3 * q[:, 0], q[:, 1] - .3 * q[:, 0]); d = d * (1 + .13 * np.sin(3 * turn + x) + .1 * np.sin(5 * turn + 2 * y)); c.lay(.45 * step(3., 1.5, d + 1.2 * (cloud(c.P, .8, 7, 2) - .5)), SOOT); c.lay(.85 * band(.95, 1.42, d, .14), BRIGHT * .95); c.lay(step(1.05, .85, d), DARK * .5); c.lies -= step(2., 1.5, d)
            k = np.clip(team, 0, 1); c.col = mix(c.col, col, .88 * k); c.team = np.maximum(c.team, .92 * team)
        return skin
    for p in b.pieces:
        if p.paint not in (bare_iron, torn_edge, cave): p.paint = over(p.paint)
