# What the large buildings of modern cities share, on top of the toolbox (../buildings/kit.py): their names by state, glass that mirrors a calm sky, fronts of floors, what stands on their roofs, and how they break.
from buildings import kit
from buildings.kit import *

def ears(loops):
    """Triangles of a shape with holes: the outline against the clock, the holes with it. Each hole is joined at its rightmost corner to what it sees to the right of it; then one ear after the other comes off."""
    q = np.concatenate(loops); first = np.cumsum([0] + [len(l) for l in loops]); rings = [list(range(a, b)) for a, b in zip(first, first[1:])]; ring = rings[0]; cross = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0])
    for hole in sorted(rings[1:], key=lambda r: -q[r, 0].max()):
        j = int(q[hole, 0].argmax()); m = q[hole[j]]; a, b = q[ring], q[ring[1:] + ring[:1]]; on = (a[:, 1] <= m[1]) & (b[:, 1] > m[1]); t = np.where(on, (m[1] - a[:, 1]) / np.where(on, b[:, 1] - a[:, 1], 1), 0); x = np.where(on, a[:, 0] + (b[:, 0] - a[:, 0]) * t, np.inf); x[x < m[0] - 1e-9] = np.inf; k = int(x.argmin())
        if not np.isfinite(x[k]): continue
        hit = V(x[k], m[1]); i = k if a[k, 0] > b[k, 0] else (k + 1) % len(ring); p = q[ring[i]]; tri = (m, hit, p) if cross(m, hit, p) > 0 else (m, p, hit); r = q[ring]; before, after = q[ring[-1:] + ring[:-1]], b; inside = (cross(tri[0], tri[1], r) > -1e-12) & (cross(tri[1], tri[2], r) > -1e-12) & (cross(tri[2], tri[0], r) > -1e-12) & (cross(before, r, after) <= 0) & ~(r == p).all(1)
        if inside.any(): w = np.nonzero(inside)[0]; d = r[w] - m; i = int(w[np.lexsort((np.linalg.norm(d, axis=1), np.abs(np.arctan2(d[:, 1], d[:, 0]))))[0]])
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, at = [], 0
    while len(ring) > 3:
        n = len(ring); best = None
        for k in range(n):
            i = (at + k) % n; a, b, c = ring[i - 1], ring[i], ring[(i + 1) % n]; big = cross(q[a], q[b], q[c])
            if big <= 0: continue
            p = q[ring]; p = p[~((p == q[a]).all(1) | (p == q[b]).all(1) | (p == q[c]).all(1))]
            if not ((cross(q[a], q[b], p) >= 0) & (cross(q[b], q[c], p) >= 0) & (cross(q[c], q[a], p) >= 0)).any(): best = i; break
        if best is None: best = min(range(n), key=lambda i: abs(cross(q[ring[i - 1]], q[ring[i]], q[ring[(i + 1) % n]])))
        else: tri.append((ring[best - 1], ring[best], ring[(best + 1) % n]))
        ring.pop(best); at = best + 1
    return np.array(tri + [tuple(ring)])
def triangles(outline, holes=()):
    """In place of the toolbox's: that one covers holes without a word when their corners stand in line, as the windows of a front do, or when there are several in a torn wall. The corners are moved by a hair while it is worked out; a hole that reaches over the outline is left out."""
    loops = [flatly(outline)] + [flatly(h) for h in holes]; loops = [l if (turning(l) > 0) == (i == 0) else l[::-1] for i, l in enumerate(loops)]
    def within(p): a, b = loops[0], np.roll(loops[0], -1, 0); up = (a[:, 1][None] > p[:, 1][:, None]) != (b[:, 1][None] > p[:, 1][:, None]); return ((up & (p[:, 0][:, None] < (b - a)[:, 0] * (p[:, 1][:, None] - a[:, 1]) / np.where(b[:, 1] == a[:, 1], 1e-12, b[:, 1] - a[:, 1]) + a[:, 0])).sum(1) % 2 == 1).all()
    loops = loops[:1] + [l for l in loops[1:] if within(l)]; q = np.concatenate(loops); want = sum(map(turning, loops)); best = None
    for k in range(6):
        g = np.random.default_rng(k); tri = ears([l + g.uniform(-1, 1, l.shape) * .001 * (k + .2) for l in loops]); a = q[tri]; u, v = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; off = abs(.5 * np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]).sum() - want)
        if best is None or off < best[0]: best = off, tri
        if off < .3 + 1e-4 * want: break
    return q, best[1]
kit.triangles = triangles

GRAVEL, STONE, WHITE, OFFICE, STEEL_ = rgb(92, 84, 70), rgb(150, 146, 140), rgb(222, 220, 220), rgb(255, 236, 184), rgb(150, 154, 158)
GONE = ['DEBRIS01', 'PLANE01', 'BACK WALLS', 'BOX01', 'BOX02', 'ROOFS', 'CBHIGH01', 'CBHIGH02', 'CBEUROCND', 'DAMAGE BITS03', 'DEBRIS02', 'OBJECT03']                                                # what is half seen through in the game's broken models: rubble as a picture, walls with torn edges
FORT = ['HOUSECOLOR', 'HOUSECOLOR01', 'HOUSECOLOR02', 'HOUSECOLOR03', 'HOUSECOLOR04', 'POLE', 'BARRICADE02']                     # what stands round a fortified house is the game's: bags, flag
BAGS = ['SNDBG', 'SNDBG1', 'SNDBG2', 'SNDBG11 '] + [f'SNDBG{i:02}' for i in range(1, 27)]
WORD = dict(whole='', damaged='d', ruin='e', rubble='r')
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

FIVE, FOUR = ' whole damaged held ruin rubble', ' whole damaged ruin rubble'
HOUSES = dict(cbhigh02='city_towers' + FIVE, cbhigh01='city_towers' + FIVE, cbeurocnd='city_towers' + FIVE, cbhigh02_tr='city_towers whole damaged', cbeuropkg='city_garage' + FIVE, cbcnvstr01='city_shop' + FIVE, cbairport='city_airport' + FIVE, cbthotel03='city_hotel' + FIVE, cmoceancen='city_harbour' + FOUR,
              cbstadside='city_stadium' + FOUR, cbstadend='city_stadium' + FOUR, cbstadgate='city_stadium' + FOUR, cbstadfield='city_stadium' + FOUR, cbstadgoal='city_stadium whole damaged ruin')            # which program makes which house, and its states (make.py)

def names(model, state, weather=('', 'n', 's', 'sn'), fort=True):
    """All models of the game in whose place one file stands: day, night, snow, night in snow, and each of them fortified."""
    return [f'{model}_{WORD[state]}{w}{g}'.rstrip('_') for g in ('', 'g')[:1 + (fort and state in ('whole', 'damaged'))] for w in weather]

def house(model, state, coat, look, points=512, weather=('', 'n', 's', 'sn'), fort=True, **k):
    b = Building(coat, state, **k); b.points, b.replaces, b.look = points, names(model, state, weather, fort), b.look | look; return b


# ---------------------------------------------------------------- paint
def mirrored(u, v, high, seed=1):
    """How light the calm sky is that glass mirrors, 0 to 1: the houses opposite below, paler above their roofs, a few soft clouds. u along the front, v up it."""
    p = np.c_[u, v, u * 0]; roofs = high * (.16 + .2 * men.noise(np.c_[np.floor((u + 3 * seed) / 8.5), u * 0, u * 0] * 1., 1.37, seed)); sky = .34 + .3 * step(0, .5, v / high) - .22 * step(.55, 1.1, v / high)
    return np.clip(sky + .4 * step(.46, .72, cloud(p * V(.55, 1.5, 1), .045, seed, 3)) * step(roofs, roofs + 8, v) - .26 * step(roofs + 1.2, roofs - 1.2, v), 0, 1)
def pane_(c, on, light, rough=.5): c.lay(on, mix(rgb(32, 39, 48), rgb(138, 152, 166), light)); c.rough = c.rough * (1 - on) + rough * on; c.lies -= on
def shattered(c, on, x, y, wide, high, lot, share, seed=1):
    """Of a row of windows those whose lot is below `share` are broken: black behind, splinters of glass left in the frame, here and there half a pane. x, y: the place on the pane, from its lower left corner; lot: a number for each pane. None of them shines."""
    gone = on * (lot < share); edge = np.minimum(np.minimum(x, wide - x), np.minimum(y, high - y)); edge = edge - .36 * min(wide, high) * np.maximum(cloud(c.P, 1.1, seed + 11, 2) - .34, 0); stump = ((lot * 41.3) % 1 < .3) * step(-.25, .25, high * .4 + .5 * wide * (cloud(c.P, .5, seed + 13, 2) - .5) - y); hole = gone * step(-.1, .14, edge) * (1 - .9 * stump)
    c.lay(gone * .3, rgb(70, 70, 72)); c.lay(hole, rgb(15, 14, 15)); c.glow = c.glow * (1 - gone)[:, None]; c.lies -= hole
def smoked(c, from_, up, beside, wide, seed=1, long=5., much=.85):
    """The soot above a broken window: from_: 1 where the window below is broken, up: how far above its head a place is, beside: how far from its middle"""
    run = cloud(c.P * V(1, 1, .16), .6, seed + 17, 3); k = from_ * (up > -.25) * step(wide * .78, wide * .2, np.abs(beside) + wide * .8 * (run - .5)) * np.exp(-np.maximum(up, 0) / long * 1.5); c.col = c.col * (1 - .5 * step(.05, .5, k))[:, None]; c.lay(much * step(.22, .7, k + .5 * (run - .5)), rgb(30, 27, 26)); c.glow = c.glow * (1 - step(.3, .7, k))[:, None]; c.lies -= k
def front(wall, floor, bay, sill=.3, head=.92, base=0., high=60., lit=.45, seed=1, bar=.5, mid=(0, 0), cloudy=1., day=0., night=OFFICE, broken=0., alone=.55):
    """Paint of a front of offices: f(c). floor, bay: how high each floor is and how wide each window; sill, head: where the glass begins and ends in its floor; base: the height of the lowest floor, high: of all floors together; lit: so many of its windows shine at night. mid: the middle of the house, so that the windows are laid from the middle of each side. broken: such a share of its windows is shattered, with soot above it. alone: how far each is lit by itself and not with its neighbours."""
    coat = wall if callable(wall) else plaster(wall)
    def paint(c):
        coat(c); up = np.abs(c.N[:, 2]) < .5; side = np.round(np.arctan2(c.N[:, 1], c.N[:, 0]) / (np.pi / 2)) % 4; off = np.where(side == 0, mid[1], np.where(side == 2, -mid[1], np.where(side == 3, mid[0], -mid[0]))); u, v = c.t - off, c.z - base
        i, j, a, w = np.floor(u / bay), np.floor(v / floor), (u / bay) % 1, (v / floor) % 1; edge = np.minimum(np.minimum(a, 1 - a) * bay - bar / 2, np.minimum(w - sill, head - w) * floor); on = up * step(-.14, .14, edge) * (v > 0) * (v < high)
        who = np.c_[i, j + 31 * side, i * 0 + seed] * 1.; r = men.noise(who, 1.37, seed); q = men.noise(who, 1.71, seed + 5); run = men.noise(np.c_[np.floor(i / 3), j + 31 * side, i * 0] * 1., 1.37, seed + 9)
        light = np.clip(mirrored(u, v, high, seed + int(side[0]))[:] * cloudy + .16 * (r - .5) + .1 * step(.5, 1, w) + day, 0, 1); pane_(c, on, light); blind = on * (q > .66) * step(.02, -.02, (head - w) - (head - sill) * (.25 + .5 * r)); c.lay(blind * .5, rgb(150, 144, 130))
        c.glow = c.glow + night * (on * ((alone * r + (1 - alone) * run) > np.quantile(alone * r + (1 - alone) * run, 1 - lit)) * (.62 + .3 * q) * (1 - .35 * blind) * (.8 + .2 * step(sill, head, w)))[:, None]
        if broken:
            lot = lambda k: men.noise(np.c_[i, k + 31 * side, i * 0 + seed] * 1., 1.53, seed + 23); mine, below = lot(j), lot(j - 1); level = lambda q: np.quantile(np.unique(q.round(6)), broken); t = level(np.r_[mine, below]); over = w * floor - head * floor
            shattered(c, on, a * bay - bar / 2, (w - sill) * floor, bay - bar, (head - sill) * floor, mine / t * broken, broken, seed); inside = up * (v > 0) * (v < high); [smoked(c, inside * (q < t) * (o > -.3), o, (a - .5) * bay, bay, seed) for q, o in ((mine, np.where(w > head, over, -9)), (below, np.where((w < head) & (j > 0), over + floor, -9)))]
    return paint
def gravel(base=GRAVEL, field=(13, 11), seed=3):
    """A flat roof: bitumen with fine gravel, darker where water stands, its sheets just to be seen."""
    return lambda c: (c.lay(c.all, base, .95), blotch(c, 1.12, .84, .06, seed), blotch(c, 1.05, .95, .3, seed + 2), joints(c, (field[0], c.t, 2), (field[1], c.s, 1), dark=.12, wide=.3), c.lay(.3 * step(3.2, .4, c.edge), base * .62))
def dark_(c): c.lay(c.all, rgb(40, 36, 32)); c.lies -= 1


# ---------------------------------------------------------------- what stands on a roof
def machine(b, at, size=(7, 5, 3), fans=2, turn=0, paint=None, r=None):
    """An air conditioner: a pale box with slats, and fans that look up."""
    x, y, h = size; coat = paint or metal(STEEL_ * 1.15); M = put(at, turned(('z', turn))); r = r or min(y * .36, x * .42 / max(fans, 1)); places = [(-x / 2 + x * (i + .5) / max(fans, 1), 0) for i in range(fans)]
    def skin(c):
        coat(c); side = np.abs(c.LN[:, 2]) < .5; c.lay(side * band(.5, h - .6, c.c, .05) * step(.3, .5, np.minimum(np.abs(np.abs(c.a) - x / 2) + 9 * (np.abs(c.LN[:, 0]) > .5), np.abs(np.abs(c.b) - y / 2) + 9 * (np.abs(c.LN[:, 1]) > .5))) * (.3 + .35 * ridges(c.c, .8)), DARK)
        for p, q in places: d = np.hypot(c.a - p, c.b - q); on = ~side; c.lay(on * step(r + .2, r, d), DARK); w = (np.arctan2(c.b - q, c.a - p) / (2 * np.pi) * 5 + d * .12) % 1; c.lay(on * step(r, r - .2, d) * band(.1, .5, w, .06) * .55, STEEL_ * .9); c.lay(on * step(r * .25, r * .2, d), STEEL_); c.lies -= on * step(r + .1, r, d)
    b.box((-x / 2, x / 2), (-y / 2, y / 2), (-.4, h), skin, at=[M], w=.22, fine=1.3)
def duct(b, a, e, wide, high, paint=None):
    """An air duct from a to e, with its joints."""
    coat = paint or metal(STEEL_ * 1.1); b.bar(a, e, [(-wide / 2, -.3), (wide / 2, -.3), (wide / 2, high), (-wide / 2, high)], lambda c: (coat(c), joints(c, (3.6, c.a, 0), dark=.3, wide=.2)), w=.2)
def lifthouse(b, x, y, z, high=5., wall=None, top=None, door_=1, lid=.5, slats=True):
    """The house of the lifts on a roof: a door, slats, a lid that stands out."""
    coat = wall or plaster(WHITE * .9); w, d = x[1] - x[0], y[1] - y[0]
    def skin(c): coat(c); a = [c.y - y[0], c.x - x[0]][door_ % 2]; on = (c.N[:, [0, 1][door_ % 2]] * (1 if door_ < 2 else -1) > .5); c.lay(on * band(1.2, 3.4, a, .06) * step(z + 3.7, z + 3.5, c.z), IRON); other = (c.N[:, [0, 1][door_ % 2]] * (1 if door_ < 2 else -1) < -.5) * band(1, (d, w)[door_ % 2] - 1, a, .06) * band(z + high * .45, z + high - .8, c.z, .06); slats and c.lay(other * (.5 + .4 * ridges(c.z, .9)), DARK)
    b.box(x, y, (z - .5, z + high), skin, w=.2, fine=1.1); b.box((x[0] - lid, x[1] + lid), (y[0] - lid, y[1] + lid), (z + high, z + high + .6), top or gravel(GRAVEL * 1.15, (9, 9)), w=.25)


# ---------------------------------------------------------------- how they break
class Wound:
    """Where a tower is broken. bites: as of walls, (x, y, radius, height). holes: {side: [(along from its middle, height, (half width, half height))]}, blown out of a front."""
    def __init__(w, plan, z, bites=(), holes=None):
        w.plan, w.z, w.bites, w.holes = flatly(plan), z, list(bites), holes or {}; w.o = Outline(plan, z, True, 0., w.bites, 1)
        w.holes = {i: [q for q in hs if (w.o.top(i, w.o.long[i] / 2 + q[0] + np.linspace(-1, 1, 9) * q[2][0]) > q[1] + q[2][1] + .5).all()] for i, hs in w.holes.items()}      # a hole where all has gone already would be filled and hang in the air
    def frame(w, i, h=0.): M = w.o.frame(i).copy(); M[2, 3] = h; return M
    def torn(w, i): return [ragged(w.o.long[i] / 2 + u, v - w.z[0], r, 7 * i + k, 15, .4) for k, (u, v, r) in enumerate(w.holes.get(i, ()))]
    def top(w, i, u): return w.o.top(i, u)
    def whole(w, i): return not w.holes.get(i) and not any(np.linalg.norm(np.clip((V(*q[:2]) - w.o.P[i]) @ w.o.d[i], 0, w.o.long[i]) * w.o.d[i] + w.o.P[i] - q[:2]) < q[2] for q in w.bites)
    def spans(w, i, h, a, e, least=1.6):
        """What is left of something that runs along the side i at the height h from a to e"""
        u = np.arange(a, e + .2, .4); on = w.top(i, u) > h + .6
        for p, v, (rx, ry) in w.holes.get(i, ()): on &= ((u - w.o.long[i] / 2 - p) / rx) ** 2 + ((h - v) / ry) ** 2 > .8
        k = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2); return [(u[s] if s else a, u[t - 1] if t < len(u) else e) for s, t in k if u[t - 1] - u[s] > least]
    def reach(w, q, h):
        """How far from its middle the bite q has taken all at the height h"""
        s = np.linspace(0, 1, 40); return q[2] * np.interp(h, q[3] + (w.z[1] - q[3]) * step(.45, 1, s), s) if h > q[3] else 0.

def skin(b, w, paint, thick=.8, inside=None, pairs=True, only=None, **k_):
    """The four fronts of a tower: what is whole shares its picture with the one opposite; what is broken has torn edges and holes."""
    done = set(range(len(w.plan))) - set(only if only is not None else range(len(w.plan)))
    for i in range(len(w.plan)):
        if i in done: continue
        long, high, back = w.o.long[i], w.z[1] - w.z[0], (i + len(w.plan) // 2) % len(w.plan)
        if w.whole(i):
            twin = pairs and w.whole(back) and back > i and abs(w.o.long[back] - long) < .01; done.add(back) if twin else None; b.add([panel(np.eye(4), box(0, long, 0, high))], paint, [w.frame(k, w.z[0]) for k in ((i, back) if twin else (i,))], **k_); continue
        loops, M = w.torn(i), [w.frame(i, w.z[0])]
        if hasattr(w, 'edge'): edge, more = w.edge(i); loops += more; lip = [rim(np.eye(4), edge, thick)]                                     # torn off storey by storey (city_open.py)
        else: u, H = w.o.columns(i, 0, 0); edge = np.r_[[(0, 0), (long, 0)], np.c_[u, H - w.z[0]][::-1]]; lip = [grid(np.stack([np.c_[u, H - w.z[0], u * 0 - t] for t in (0, thick)]), np.broadcast_to(V(0, 1., 0), (2, len(u), 3)))]
        b.add([panel(np.eye(4), edge, loops)], paint, M, **k_); b.add([rim(np.eye(4), l, thick, False) for l in loops] + lip, rgb(168, 160, 148), M, fine=.6); b.add([panel(put((0, 0, -thick)), edge, loops, True)], inside if inside is not None else rgb(74, 68, 60), M, fine=.5)
def decks(b, w, levels, inner=1., thick=.9, core=None, paint=None, under=.0, hollow=None, few=False):
    """The floors that one sees where a tower is broken, and the shaft of its lifts."""
    coat = paint or concrete(rgb(112, 110, 110), None); p = inset(np.c_[w.plan, 0 * w.plan[:, :1]], V(0, 0, 1), inner, False)[:, :2]
    for k, h in enumerate(levels):
        q = bitten(p, [(x, y, w.reach((x, y, r, low), h) * .96 + under, 0) for x, y, r, low in w.bites if h > low], int(h)) if w.bites else p; side = np.linalg.norm(np.roll(q, -1, 0) - q, axis=1); short = np.maximum(side, np.roll(side, 1)) < 3.6; q = q[~short | (np.arange(len(q)) % 2 == 0)] if few else q; inner_ = [ragged(*hollow[:2], V(*hollow[2]) * (.8 + .06 * (k % 5)), int(h), 17, .3)] if hollow else []; b.add([panel(put((0, 0, h)), q, inner_), rim(put((0, 0, h)), q, thick)] + [rim(put((0, 0, h)), l, thick, False) for l in inner_], lambda c: (coat(c), c.lay(.5 * step(2.5, 0, c.edge), rgb(170, 160, 146)), np.subtract(c.lies, .8, out=c.lies)), fine=.45)
    if core: x, y, z = core; b.box(x, y, z, dark_, w=.1, fine=.3)
def bits(b, at, r, n, size=(1.4, 4.), paint=None, seed=2, high=0., groups=3):
    """As the toolbox's chunks, each with half as many faces: pieces of wall and floor that lie about."""
    g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[] for _ in range(groups)]
    for i in range(n): q, t, s = g.uniform(0, 1) ** .7, g.uniform(0, 2 * np.pi), g.uniform(*size) * (1.35 if i % 7 == 0 else 1); M = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + high * (1 - q) + .1 * s), turned(('x', g.uniform(-32, 32)), ('y', g.uniform(-32, 32)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s; places[i % groups].append(M)
    for i, q in enumerate(places):
        if q: o = flatly([(-.55, -.4), (.5, -.45), (.6, .3), (-.35, .5)]) * (1, 1 - .18 * i) + g.uniform(-.09, .09, (4, 2)); ring = np.array([np.c_[o * k, np.full(4, z)] for z, k in ((-.34, 1), (.26, .94))]); b.add(solid(ring, 0), paint, q, fine=1.6)
def debris(c, colour, seed=1):
    """What a heap is made of: dust, and in it broken pieces, large and small, pale and black."""
    c.lay(c.all, mix(colour * .5, rgb(84, 80, 76), .5), .95); blotch(c, 1.25, .7, .12, seed, .9)
    for size, k, tone in ((.34, .85, colour * 1.05), (.62, .85, colour * .85), (.5, .85, rgb(30, 28, 26)), (.8, .7, rgb(36, 33, 30))): q = c.P + 2.2 * np.c_[cloud(c.P, .3, seed + 2, 2), cloud(c.P, .3, seed + 3, 2), c.x * 0]; n = men.noise(q * size, 1., seed + int(size * 90)); c.lay(k * step(.63, .69, n), tone)
def rubble(b, at, r, high, n, colour, size=(1.4, 4.), seed=1, slabs=0, paint=None):
    """A heap of what has come down, with broken floors leaning in it."""
    b.heap(at, r, high, lambda c: debris(c, colour, seed), seed=seed); bits(b, at, r, n, size, paint or plaster(colour, 5), seed + 3, high * .9); g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2)
    for i in range(slabs): a, q = g.uniform(0, 6.28), g.uniform(.15, .7); l, d = g.uniform(6, 11), g.uniform(4, 7); b.add(solid([np.c_[ragged(0, 0, (l, d), seed + i, 7, .35), np.full(7, h)] for h in (-.45, .45)], .15), paint or plaster(colour, 5), put((at[0] + math.cos(a) * q * rx, at[1] + math.sin(a) * q * ry, at[2] + high * (1 - q) * .9 + 1), turned(('x', g.uniform(-35, 35)), ('y', g.uniform(-35, 35)), ('z', g.uniform(0, 360)))), fine=.8)


# ---------------------------------------------------------------- houses out of one floor upon the other
def rounded(plan, radii, n=5):
    """An outline some of whose corners are round: radii {corner: radius}."""
    q, out = flatly(plan), []
    for k, p in enumerate(q):
        if k not in radii: out.append(p); continue
        u, v = unit(q[k - 1] - p), unit(q[(k + 1) % len(q)] - p); r = radii[k]; half = math.acos(np.clip(u @ v, -1, 1)) / 2; mid = p + unit(u + v) * r / math.sin(half); a = [math.atan2(*(p + w * r / math.tan(half) - mid)[::-1]) for w in (u, v)]; turn = (a[1] - a[0] + np.pi) % (2 * np.pi) - np.pi
        out += [mid + r * V(math.cos(a[0] + turn * i / n), math.sin(a[0] + turn * i / n)) for i in range(n + 1)]
    return np.array(out)
def lap(plan):
    """f(c) -> how far along the outline each place of the canvas lies"""
    q = flatly(plan); e = np.roll(q, -1, 0) - q; long = np.linalg.norm(e, axis=1); start = np.r_[0, np.cumsum(long)[:-1]]
    def along_(c):
        p = c.P[:, :2]; best, out = np.full(len(p), 9e9), np.zeros(len(p))
        for a, d, l, s in zip(q, e, long, start): t = np.clip((p - a) @ d / (l * l), 0, 1); far = np.linalg.norm(p - a - t[:, None] * d, axis=1); on = far < best - 1e-6; best[on], out[on] = far[on], (s + t * l)[on]
        return out
    return along_
def moulding(path, profile, closed=True, smooth=32):
    """A band that runs along an outline: a parapet, a cornice, a balcony, a strip of glass. profile: (how far out of the outline, height), from below to above as one sees it from outside. -> sheets, for b.add; open ones are closed at both ends."""
    q = flatly(path); n = len(q); d = np.roll(q, -1, 0) - q; d = d if closed else d[:-1]; out = unit(d)[:, ::-1] * (1, -1); cols = []                    # (corner, its side before, after, the one whose look it has or None)
    for k in range(n):
        h, i = (k - 1, k) if closed else (max(k - 1, 0), min(k, n - 2)); cols += [(k, out[h], out[i], unit(out[h] + out[i]))] if out[h] @ out[i] > math.cos(math.radians(smooth)) else [(k, out[h], out[i], out[h]), (k, out[h], out[i], out[i])]
    if closed: cols = cols[1:] + cols[:1] if len(cols) > 1 and (cols[0][0] == cols[1][0]) else cols; cols = cols + cols[:1] if cols[0][0] != cols[-1][0] else cols
    p = np.array(profile, float); at, no, hard = [], [], []
    for s, (a, e) in enumerate(zip(p, p[1:])):
        t = unit(e - a); nn = V(t[1], -t[0]); s and hard.append(len(at) - 1)
        for o, z in (a, e): at.append([(*(q[k] + (m1 + m2) / max(1 + m1 @ m2, .35) * o), z) for k, m1, m2, _ in cols]); no.append([unit(V(*(m * nn[0]), nn[1])) for *_, m in cols])
    corners = [i for i in range(len(cols) - 1) if cols[i][0] == cols[i + 1][0]]; sheets = [grid(np.array(at), np.array(no), (hard, corners))]
    if not closed and len(p) > 2:
        for k, i, s in ((0, 0, -1), (n - 1, n - 2, 1)): u = V(*unit(d[i]), 0) * s; sheets.append(face(np.array([(*(q[k] + out[i] * o), z) for o, z in p])[:: s], u))
    return sheets
class Blast:
    """What shells have taken out of a house of floors. balls: (x, y, z, radius); falls: (x, y, radius at the top, from which height, top): broken down from above, wider towards the top."""
    def __init__(w, balls=(), falls=()): w.balls, w.falls = list(balls), list(falls)
    def at(w, z, more=0.): return [(x, y, math.sqrt(r * r - (z - h) ** 2) + more) for x, y, h, r in w.balls if abs(z - h) < r - .5] + [(x, y, r * (.35 + .65 * min(1, (z - low) / max(top - low, 1))) + more) for x, y, r, low, top in w.falls if z > low]
def left(path, bites):
    """What is left of an open path where pieces are broken off."""
    q = flatly(path); p = np.concatenate([a + (e - a) * np.linspace(0, 1, max(2, int(np.linalg.norm(e - a) / .5)), endpoint=False)[:, None] for a, e in zip(q, q[1:])] + [q[-1:]]); corner = (np.abs(p[:, None] - q[None]).sum(-1) < 1e-6).any(1); on = ~np.any([np.linalg.norm(p - c[:2], axis=1) < c[2] * .9 for c in bites], 0)
    cuts = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2); return [p[[i for i in range(a, e) if corner[i] or i in (a, e - 1)]] for a, e in cuts if e - a > 3]
def band_(b, path, profile, paint, z, blast=None, soot_=True, mid=None, closed=True, **k):
    """One band at each of these heights. Where nothing has hit or burnt it they share one picture."""
    at_ = (lambda h: blast.at(h + (mid or 0))) if blast else (lambda h: []); edge = flatly(path); near = lambda h: any(abs(h - q[2]) < q[3] * 1.15 + 1 and np.linalg.norm(np.maximum(np.maximum(edge.min(0) - q[:2], V(*q[:2]) - edge.max(0)), 0)) < q[3] for q in b.soot) if soot_ else False
    same = [h for h in z if not at_(h) and not near(h)]
    if same: b.add(moulding(path, profile, closed), paint, [put((0, 0, h)) for h in same], **k)
    for h in z:
        if h in same: continue
        cut = (runs(path, at_(h)) if closed else left(path, at_(h))) if at_(h) else None
        for piece in ([path] if cut is None else cut): b.add(moulding(piece, profile, cut is None and closed), paint, put((0, 0, h)), **k)
def plates(b, plan, levels, blast, paint=None, thick=1., fine=.4, hollow=None, few=False):
    """The floors that one sees in where walls are gone."""
    coat = paint or concrete(rgb(112, 110, 108), None)
    for n, h in enumerate(levels):
        q = flatly(plan); hole = [ragged(*hollow[:2], V(*hollow[2]) * (.72 + .09 * n), int(h), 19, .35)] if hollow else []
        for k, cut in enumerate(blast.at(h, .4)): q = bitten(q, [cut], int(h) + k) if np.linalg.norm(q - q.mean(0), axis=1).max() > 0 else q
        if few: side = np.linalg.norm(np.roll(q, -1, 0) - q, axis=1); near = np.maximum(side, np.roll(side, 1)) < 3.4; q = q[~near | (np.arange(len(q)) % 2 == 0)]
        b.add([panel(put((0, 0, h)), q, hole), rim(put((0, 0, h)), q, thick)] + [rim(put((0, 0, h)), l, thick, False) for l in hole], lambda c: (coat(c), c.lay(.4 * step(2., 0, c.edge), rgb(176, 168, 158)), np.subtract(c.lies, .8, out=c.lies)), fine=fine)
def ribbon(u_of, wall, bay, low, high, lit=.4, seed=1, bar=.35, pier=None, side=None, tall=60., base=0., blind=True, day=0., curtain=0., night=OFFICE, broken=0.):
    """Paint of a row of windows that runs round a house: u_of, from lap(); low, high: of the glass, above the foot of this strip; pier: (each so many units, so wide), pieces of wall between them."""
    def paint(c):
        c.lay(c.all, wall); blotch(c, 1.05, .93, seed=seed); u, v = u_of(c), c.c; j = round(float(c.P[:, 2].mean())); i, a = np.floor(u / bay), (u / bay) % 1; on = (np.abs(c.N[:, 2]) < .5) * step(-.12, .12, np.minimum(np.minimum(a, 1 - a) * bay - bar / 2, np.minimum(v - low, high - v)))
        if pier: on = on * step(pier[1] / 2, pier[1] / 2 + .2, np.abs((u + pier[0] / 2) % pier[0] - pier[0] / 2))
        who = np.c_[i, i * 0 + j, i * 0 + seed] * 1.; r, q = men.noise(who, 1.37, seed), men.noise(who, 1.71, seed + 5); light = np.clip(mirrored(u, c.z - base, tall, seed) + .16 * (r - .5) + .12 * step(low, high, v) + day, 0, 1); pane_(c, on, light); c.lay(on * curtain * step(.35, .5, q) * (.55 + .45 * step(0, .3, np.abs(a - .5))), rgb(186, 182, 176)); k = on * (q > .7) * step(-.05, .05, v - high + (high - low) * (.3 + .5 * r)) * blind; c.lay(k * .55, rgb(150, 142, 126))
        c.glow = c.glow + night * (on * (r > np.quantile(r, 1 - lit)) * (.55 + .4 * q) * (1 - .35 * k))[:, None]
        if broken: lot = men.noise(who, 1.53, seed + 23); t = np.quantile(np.unique(lot.round(6)), broken); shattered(c, on, a * bay - bar / 2, v - low, bay - bar, high - low, lot / t * broken, broken, seed); smoked(c, (np.abs(c.N[:, 2]) < .5) * (lot < t) * (v > high), v - high, (a - .5) * bay, bay, seed, 3.)
    return paint

def held(b):
    """A house that is hit and has soldiers in it: a file of its own, since the plates in the army's colour that the game lays round it would hang in the air where its corner is gone. b.strips: (outline, height, what is gone there, and where the roof has sunk: f(x, y), by how much)."""
    b.replaces = [n for n in b.replaces if n.endswith('g') or n.endswith('gd')]; b.keep = [k for k in b.keep if k not in ('HOUSECOLOR', 'HOUSECOLOR01')]
    for plan, z, cuts, *down in b.strips:
        torn = runs(plan, cuts) if cuts else None
        for path in [plan] if torn is None else torn:
            q = flatly(path); q = np.r_[q, q[:1]] if torn is None and down else q; q = np.concatenate([a + (e - a) * np.linspace(0, 1, max(1, round(np.linalg.norm(e - a) / 9)), endpoint=False)[:, None] for a, e in zip(q, q[1:])] + [q[-1:]]) if down else q; sheets = moulding(q, [(-4.5, 0), (0, 0), (0, .5), (-4.5, .5)], torn is None and not down)
            for s in sheets if down else (): s.at = s.at - np.c_[s.at[:, :2] * 0, down[0](s.at[:, 0], s.at[:, 1])]
            b.add(sheets, army, put((0, 0, z)), fine=.5)
def finished(build, state):
    b = build(state if state != 'held' else 'damaged')
    if state == 'held': held(b)
    elif state == 'damaged' and getattr(b, 'strips', None): b.replaces = [n for n in b.replaces if not (n.endswith('g') or n.endswith('gd'))]
    return roomy(b)
def roomy(b):
    """What is done with each house at its end: where it has burnt no snow lies, nor dust."""
    def bare(coat):
        def paint(c): coat(c); c.lies = c.lies - .85 * np.max([step(1.15, .35, np.linalg.norm(c.P - V(*q), axis=1) / r + .9 * (cloud(c.P, .2, 40, 2) - .5)) for *q, r in b.soot], 0)
        return paint
    if getattr(b, 'burn', None): fires, b.soot = b.soot, []; [setattr(p, 'paint', b.burn(p.paint, fires)) for p in b.pieces if not hasattr(p.paint, 'burnt')]          # soot drawn upwards in tongues (city_wreck.py) in place of the toolbox's clouds
    if b.state == 'rubble': b.soot = [(x, y, z, r * .6) for x, y, z, r in b.soot]                      # what has fallen is grey with dust, and black only here and there
    for p in b.pieces if b.soot else (): p.paint = bare(p.paint)
    if thin := dict(damaged=.3, ruin=.62, rubble=.55).get(b.state, 0):                                    # on a house that has burnt snow and sand lie thin and uneven: full white beside black would be the hide of a cow
        def worn(coat):
            def paint(c): coat(c); c.lies = c.lies - thin * (.45 + 1.1 * cloud(c.P, .07, 51, 3))
            return paint
        for p in b.pieces: p.paint = worn(p.paint)
    return b
