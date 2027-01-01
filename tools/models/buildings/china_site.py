# What stands round each building of China while it is built: a fence of bamboo on rough stone, what lies ready behind it, the scaffold of bamboo with its green nets, the crane. First made for the power plant (powerplant_china_site.py); the sizes are given by whoever calls.
#
# fence, poster                a wall of canes with dark posts on a stone foot; torn posters on it
# pipes, container, beams, canes, deck, crates, generator    what lies ready
# scaffold                     an open block of poles with a walk of planks, that rises as one
# lattice_mast, cable          of the crane
# apart                        parts that lie one in another when their movement begins, or that are turned by it
# weight                       of the crane: cast blocks side by side
from buildings import kit as toolbox
from buildings.china_parts import *

CANE, NET, SEA, CRANE = rgb(222, 188, 126), rgb(112, 130, 102), rgb(62, 130, 144), rgb(186, 88, 46)


# ---------------------------------------------------------------- parts that lie one in another
def apart(b, ways):
    """ways: {part: (x, y, z) or a matrix}. The parts lie where the game has them before they move, deep in the ground and one in another. So they are painted and shaded standing apart, each moved by its way, or what is inside would be black and without its faces; then each goes back.
    A part that the game turns over is painted as it lies in the end: the toolbox leaves out what looks down, and that is another side then."""
    b.ways = {k: put(w) if np.ndim(w) == 1 else w for k, w in ways.items()}
def closed(drop):
    """Parts named in b.closed keep all their sides, also those that look down: while the arm is laid down one sees them from below."""
    def careful(b, sky): held = [p for p in b.pieces if p.part in getattr(b, 'closed', ())]; b.pieces = [p for p in b.pieces if p not in held]; drop(b, sky); b.pieces += held
    return careful
toolbox.tank.drop_hidden = closed(toolbox.tank.drop_hidden)
make_picture = toolbox.finish
def finish(b, grey=False):
    ways = getattr(b, 'ways', {})
    for p in b.pieces: p.places = [ways.get(p.part, np.eye(4)) @ M for M in p.places]
    made = make_picture(b, grey)
    for parts, _ in made:
        for part, rows in parts.items(): back = np.linalg.inv(ways.get(part, np.eye(4))); rows[0], rows[1] = v_lean(back, rows[0]), rows[1] @ back[:3, :3].T
    return made
toolbox.finish = finish

# ---------------------------------------------------------------- paint
def bamboo(pitch=1.15, seed=3):
    """Upright canes side by side, bound together in three rows."""
    def paint(c): cane = np.floor(c.t / pitch); k = men.noise(np.c_[cane, cane * 0, cane * 0] * 1., 1.7, seed); c.lay(c.all, CANE, .8); c.col = c.col * (.8 + .26 * ridges(c.t - pitch / 2, pitch) + .22 * (k - .5))[:, None]; joints(c, (3.4, c.s + 2.6 * k, 0), dark=.28, wide=.14); blotch(c, 1.06, .86, .12, seed)
    return paint
def netting(seed=3):
    """A green net over the scaffold, in folds from pole to pole, dusty."""
    def paint(c): c.lay(c.all, NET, .95); n = cloud(np.c_[c.t * .35, c.z * .05, c.t * 0 + seed], 1., seed, 2); c.col = c.col * (.78 + .44 * n)[:, None]; blotch(c, 1.12, .84, .1, seed + 2); c.lay(.35 * step(.5, .75, cloud(c.P, .22, seed + 4, 2)), rgb(168, 156, 126)); joints(c, (5.2, c.z, 0), dark=.16, wide=.3)
    return paint
def boards(wide=1.3): return lambda c: (planks(rgb(176, 146, 104), wide, 3, True)(c), blotch(c, 1.1, .84, .12, 4))


# ---------------------------------------------------------------- the fence and what lies ready
def fence(b, path, high=14.2, gap=14.):
    """Along a path (x, y)."""
    p = np.array(path, float)
    for a, e in zip(p, p[1:]):
        b.walls([a, e], (-3, 2.5), 1.1, closed=False, paint=rubble(rgb(176, 166, 142), (2.6, 1.6))); b.walls([a, e], (2, high), .5, closed=False, paint=bamboo())
        n = max(1, round(math.dist(a, e) / gap)); d = unit(e - a); m = V(-d[1], d[0]) * .25; q = [a + (e - a) * t + m for t in np.linspace(0, 1, n + 1)]; b.rods([((*x, -2), (*x, high + .9)) for x in q], .5, WOOD * .5, 5); b.rods([((*(a + m * s), h), (*(e + m * s), h)) for h in (4.6, high - 1.6) for s in (-.9, 2.9)], .24, CANE * .72)
def poster(b, at, out, wide=22, high=7.6, seed=None): posters(b, on_wall(at, out), wide, high, seed or 1 + int(abs(at[0]) + 3 * abs(at[1])) % 97)
def pipes(b, at, long, r=2.95, turn=0):
    """Three pipes of wet concrete, one on two others."""
    M = put(at, turned(('z', turn)))
    def skin(c): q = np.hypot(c.b, c.c); heavy(rgb(226, 224, 216), None)(c); joints(c, (long / 2, c.a, 0), dark=.2, wide=.3); inside = step(r * .84, r * .78, q); c.col = c.col * (1 - .75 * inside * step(0, 4, np.minimum(c.a, long - c.a)))[:, None]; c.lies -= inside
    b.round([(long * .5, r * .78), (0, r * .78), (0, r), (long, r), (long, r * .78), (long * .5, r * .78)], [M @ put(p) for p in ((-long / 2, -r * 1.02, r), (-long / 2 + .5, r * 1.02, r), (-long / 2 + .2, 0, r * 2.72))], skin, 16, w=.1)
def container(b, x, y, high=10.4):
    """A steel box as on ships, its doors at the end of smaller x."""
    lx, ly = x[1] - x[0], y[1] - y[0]
    def skin(c): corrugated(SEA, 1.5, seed=6, rust=.35)(c); side = np.abs(c.N[:, 0]) > .7; c.lay(side * 1., SEA * .95); c.col = c.col * (1 - .5 * side * np.exp(-((c.y - sum(y) / 2) / .2) ** 2))[:, None]; c.lay(.5 * step(.6, .8, cloud(c.P, .3, 9, 3)), RUST)
    b.box((x[0] + .2, x[1] - .2), (y[0] + .2, y[1] - .2), (.3, high - .1), skin, w=.1); frame = steel(SEA * .78, .4)
    for px in (x[0] + .4, x[1] - .4): b.box((px - .4, px + .4), (y[0], y[1]), (high - .8, high + .1), frame, w=.1); b.box((px - .4, px + .4), (y[0], y[1]), (-.5, .7), frame, w=.1); [b.box((px - .4, px + .4), (py - .4, py + .4), (0, high), frame, w=.1) for py in (y[0] + .4, y[1] - .4)]
    for py in (y[0] + .35, y[1] - .35): b.box((x[0], x[1]), (py - .35, py + .35), (high - .7, high + .1), frame, w=.1); b.box((x[0], x[1]), (py - .35, py + .35), (-.5, .7), frame, w=.1)
    b.rods([((x[0] - .1, y[0] + ly * t, 1), (x[0] - .1, y[0] + ly * t, high - 1)) for t in (.2, .4, .6, .8)], .2, STEEL_)
def beams(b, places, size=(2.1, 2.1), paint=None):
    """Timber or steel: (from, to), each (x, y, z of its middle)."""
    for a, e in places: w, h = size; b.bar(a, e, [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], paint, w=.12)
def girders(b, places, size=(2.2, 2.4), paint=None):
    """Steel beams whose outline is an I."""
    w, h = size; o = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, -h / 2 + .45), (.3, -h / 2 + .45), (.3, h / 2 - .45), (w / 2, h / 2 - .45), (w / 2, h / 2), (-w / 2, h / 2), (-w / 2, h / 2 - .45), (-.3, h / 2 - .45), (-.3, -h / 2 + .45), (-w / 2, -h / 2 + .45)]
    for a, e in places: b.bar(a, e, o, paint or steel(rgb(178, 98, 70), .5), w=0)
def canes(b, at, long, wide, rows=5, r=.95, turn=0):
    """A stack of bamboo, each row narrower, tied twice."""
    M = put(at, turned(('z', turn))); g = np.random.default_rng(6)
    def skin(c): c.lay(c.all, CANE, .7); c.col = c.col * (.82 + .3 * men.noise(np.c_[np.round(c.P[:, 1:] / 1.5), c.x * 0] * 1., 1.3, 5))[:, None]; joints(c, (4.1, c.a, 1), dark=.35, wide=.16); c.lay(step(.5, .2, np.minimum(c.a, long - c.a)), CANE * .5)
    places = [M @ put((-long / 2 + g.uniform(-.7, .7), -(wide - 2 * r * i) / 2 + r + 2 * r * k * (wide - 2 * r * i - 2 * r) / max((n - 1) * 2 * r, 1e-6), r * .9 + i * r * 1.72)) for i in range(rows) for n in [max(1, int((wide - 2 * r * i) / (2 * r)))] for k in range(n)]
    for j in range(3): b.round([(0, 0), (0, r), (long, r * .92), (long, 0)], places[j::3], lambda c, j=j: (skin(c), np.multiply(c.col, (.88, 1, 1.1)[j], out=c.col)), 6, w=0, fine=.7)
def crates(b, places, size=3.):
    """(x, y, z, turn, how much larger)"""
    for x, y, z, t, k in places: b.crate((x, y, z), (size * k, size * k, size * k), t, rgb(186, 156, 112))
def deck(b, x, y, high):
    b.box(x, y, (high - .7, high), boards(1.9), w=.1); b.rods([((px, y[0] + .2, high - 1.1), (px, y[1] - .2, high - 1.1)) for px in np.linspace(x[0] + .6, x[1] - .6, 4)], .42, CANE * .8, 5); b.rods([((px, py, -2), (px, py, high - .5)) for px in np.linspace(x[0] + .6, x[1] - .6, 4) for py in np.linspace(y[0] + .6, y[1] - .6, 4)], .42, CANE * .8, 5)
def generator(b, x, y, z):
    """A diesel in a green box with slats, a pipe on its roof."""
    def skin(c): steel(GREEN * 1.05, .35)(c); on = (np.abs(c.N[:, 2]) < .5) * band(z[0] + 1.4, z[1] - 1.6, c.z, .1); c.col = c.col * (1 - .5 * on * step(.4, .8, ridges(c.z, 1.2)))[:, None]
    b.box(x, y, z, skin, w=.3); b.box((x[0] - .2, x[1] + .2), (y[0] - .2, y[1] + .2), (z[0] - .1, z[0] + .7), BLACK_, w=.1); b.pipe([(x[0] + 1.6, sum(y) / 2, z[1]), (x[0] + 1.6, sum(y) / 2, z[1] + 1.6)], .5, STEEL_, 8)


# ---------------------------------------------------------------- the scaffold
def scaffold(b, x, y, z, k=0, gap=5.4, level=4.4):
    """An open block of bamboo poles from x[0] to x[1] and so on, with a walk of planks round its top and a piece of net on one side. One sees through it, as in the game. k: its number, 0 to 7; by it each lies a little further inside than the others, since they rise one into the other."""
    d = .35 + .2 * k; x, y, top = (x[0] + d, x[1] - d), (y[0] + d, y[1] - d), z[1] - .16 * k; g = np.random.default_rng(k); up, flat, cross = [], [], []; P = np.array(area_(*x, *y), float); heights = np.arange(top - .4, z[0] + 1, -level)
    pole = lambda c: (c.lay(c.all, CANE * 1.06, .75), joints(c, (3.1, c.a, 1.2), dark=.34, wide=.2))
    for i, (a, e) in enumerate(zip(P, np.roll(P, -1, 0))):
        n = max(2, round(math.dist(a, e) / gap)); q = [a + (e - a) * t for t in np.linspace(0, 1, n + 1)]; o = unit(e - a); m = V(o[1], -o[0]) * .35; up += [((*p, z[0]), (*p, top + g.uniform(.3, 1.3))) for p in q[:-1]]; flat += [((*(a - o * g.uniform(.3, 1.2)), h), (*(e + o * g.uniform(.3, 1.2)), h)) for h in heights]; cross += [((*(q[j] + m), z[0] + .5), (*(q[j + 2] + m), top - .6)) for j in range(i % 2, n - 1, 3)]
        s, t = a - m * 3.2, e - m * 3.2; b.bar((*(s + o), top - .75), (*(t - o), top - .75), [(-1.1, 0), (1.1, 0), (1.1, .3), (-1.1, .3)], boards(.9), w=0)
        if i == k % 4: M = on_wall((*((q[n // 2 - 1] + q[n // 2]) / 2 + m * .6), heights[0] - min(level, top - z[0] - 1) / 2), (m[0], m[1])); w, h = gap * .96, min(level, top - z[0] - 1) / 2; b.add([panel(M, [(-w / 2, -h), (w / 2, -h), (w / 2, h), (-w / 2, h)]), panel(M @ put((0, 0, -.06)), [(-w / 2, -h), (w / 2, -h), (w / 2, h), (-w / 2, h)], back=True)], netting(3 + k))
    for (lo, hi), line in ((x, lambda v: ((v, y[0], top - .4), (v, y[1], top - .4))), (y, lambda v: ((x[0], v, top - .4), (x[1], v, top - .4)))): n = max(2, round((hi - lo) / gap)); flat += [line(v) for v in np.linspace(lo, hi, n + 1)[1:-1]]
    b.rods(up, .32, pole, 4); b.rods(flat, .27, pole, 4); b.rods(cross, .24, pole, 3)


# ---------------------------------------------------------------- the crane
def lattice_mast(b, x, y, z, wide, r=.38, bay=5., turn=45, paint=None):
    """An upright mast of four legs with crossed bars, turned about its axis."""
    paint = paint or steel(CRANE, .35); held = b.part, b.lean; b.on(held[0], lean=held[1] @ put((x, y, 0), turned(('z', turn)))); b.truss((0, 0, z[0]), (0, 0, z[1]), wide, None, max(1, round((z[1] - z[0]) / bay)), r, paint); b.on(held[0], lean=held[1])
def weight(b, M, size, n=6, paint=rgb(190, 176, 38)):
    """A heavy block that hangs on the crane's short arm: n cast plates side by side in one body closed on all sides, two straps of steel over it. M: its middle, X along the arm; size: along, across, up."""
    x, y, z = V(*size) / 2; coat = steel(paint, .3)
    def skin(c): coat(c); q = (c.b + y) % (2 * y / n); gap = np.minimum(q, 2 * y / n - q) + 9 * (np.abs(c.LN[:, 1]) > .5); c.col = c.col * (.9 + .2 * dice(np.floor((c.b + y) / (2 * y / n))[:, None], 3))[:, None] * (1 - .62 * np.exp(-(gap / .15) ** 2))[:, None]; c.lay(.5 * step(.58, .74, cloud(c.P, .45, 9, 3)), paint * .62); c.lies -= .5
    b.box((-x, x), (-y, y), (-z, z), skin, at=[M], w=.28)
    for s in (-.5, .5): b.box((-x - .12, x + .12), (y * s - .22, y * s + .22), (-z - .12, z + .12), steel(BLACK_, .5), at=[M], w=.1)
def cable(b, x, y, z, r=.2): b.rod((x, y, z[0]), (x, y, z[1]), r, BLACK_, 4)
