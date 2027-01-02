# How the large buildings of modern cities are hit, burn and fall, on top of city_parts.py: pieces on the pavement on every side, torn walls with the holes of their windows, floors that lie askew on each other, heaps of uneven pieces. Nothing here is round or smooth: what has come down has edges.
from houses.city_parts import *

COAL = rgb(27, 26, 27)
dice = np.random.default_rng

# ---------------------------------------------------------------- soot
def char(c, fires=(), much=1., seed=7, low=0., drift=V(0, 0, 1.)):
    """Soot as fire leaves it, not as a cloud: from each of `fires` (x, y, z, radius) drawn upwards in tongues, black at its root with crumbs of ash in it, a brown veil round it. low: so high it also stands up from the ground, all round. Out: how black it is."""
    far = np.full(len(c.P), 9.); flat = np.abs(c.N[:, 2]) > .6; stretch = np.where(flat[:, None], V(1, 1, 1), V(1, 1, .2)); run = cloud(c.P * stretch, .34, seed, 3); broad = cloud(c.P * stretch, .09, seed + 5, 3)
    for x, y, z, r in fires: q = c.P - V(x, y, z); k = np.maximum(q @ drift, 0) * ~flat; far = np.minimum(far, np.linalg.norm(q - .6 * k[:, None] * drift, axis=1) / r)
    if low: far = np.minimum(far, np.where(flat, 9, c.z / low + .35))
    wild = far + 1.1 * (broad - .5) + .9 * (run - .5); heart, veil = much * step(.95, .62, wild), much * step(1.6, .8, wild); fine = cloud(c.P, .8, seed + 2, 2)
    c.col = c.col * (1 - .46 * veil[:, None]); c.lay(.9 * heart, COAL * (.8 + 1.1 * fine)[:, None]); c.lay(.5 * heart * step(.66, .76, cloud(c.P, .5, seed + 9, 2)), rgb(112, 104, 96)); c.glow = c.glow * (1 - step(.25, .6, veil))[:, None]; c.lies -= 1.2 * step(.0, .95, veil); return heart
def sooty(coat, fires=(), much=1., low=0., seed=7, size=1.): return lambda c: (coat(c), char(c, [(x, y, z, r * size) for x, y, z, r in fires], much, seed, low))
def pocked(c, part=.3, seed=3, gap=5.2, least=2.5):
    """Holes of shots and splinters in a wall: small, black, with a pale broken edge, where they like"""
    u, v = c.t / gap + .37 * seed, c.s / gap; side = np.round(c.N[:, 0]) + 2 * np.round(c.N[:, 1]); row = np.floor(v); u = u + .61 * (row % 2); k = np.stack([np.floor(u), row, side], 1); lot = [men.noise(k, 1.73, seed + i) for i in range(4)]
    d = np.hypot(u - k[:, 0] - .2 - .6 * lot[0], v - row - .2 - .6 * lot[1]) * gap / (.35 + .75 * lot[2]) + .9 * (cloud(c.P, 1.1, seed, 1) - .5); on = (lot[3] < .2 + .45 * part) * (c.z > least) * (men.noise(np.c_[u * .31, v * .31, side * 3.], 1., seed + 9) > .45); c.lay(.6 * on * step(2., 1.3, d), np.minimum(c.col * 1.4 + .07, 1)); c.lay(.95 * on * step(1.1, .75, d), COAL)
def crumbled(tone, seed=5, much=.35):
    """What a broken piece of wall or floor looks like: pale where it has broken, dusty, black on one side of it"""
    def paint(c): c.lay(c.all, tone, .95); blotch(c, 1.18, .72, .16, seed, .8); crack, who = splinters(c, 3.4, seed, .22); c.col = c.col * (1 - .42 * crack * (np.abs(c.N[:, 2]) > .5) + .22 * (who - .5))[:, None]; c.lay(.55 * step(.5, .1, c.edge) * (c.N[:, 2] > -.2), np.minimum(tone * 1.25 + .08, 1)); c.lay(much * step(.5, .64, cloud(c.P, .13, seed + 4, 3)), COAL * 1.5); c.lies -= 1.6
    return paint


def slab_(tone, seed=5):
    """A large piece of a floor or a roof that has come down: cracks that run straight, burns with a hard edge, its thickness darker than its upper side, a narrow pale line where it has broken"""
    def paint(c):
        up = np.abs(c.N[:, 2]) > .45; c.lay(c.all, tone * .82, .95); crack, who = splinters(c, 6.5, seed, .22); c.col = c.col * (1 - up * (.6 * crack - .26 * (who - .5)) - .34 * ~up)[:, None]; blotch(c, 1.12, .76, .2, seed, .7); c.lay(.5 * up * step(.5, .2, c.edge), np.minimum(tone * 1.25 + .05, 1)); burn = cloud(c.P, .1, seed + 4, 3) + .12 * (cloud(c.P, .8, seed + 6, 2) - .5); c.lay(.5 * step(.47, .53, burn), rgb(74, 60, 52)); c.lay(.85 * step(.53, .59, burn), COAL * 1.3); c.lies -= 1.6
    return paint


# ---------------------------------------------------------------- pieces
def scrap(b, spots, tones, size=(1., 2.6), seed=2, thick=.45, flat=26.):
    """Flat broken pieces that lie at these spots (x, y, z), ten triangles each, of these tones by turns"""
    g = dice(seed); groups = [[] for _ in tones]
    for i, p in enumerate(spots): s = g.uniform(*size) * (1.7 if g.uniform() < .12 else 1); M = put(V(*p) + V(0, 0, .12 * s), turned(('x', g.uniform(-flat, flat)), ('y', g.uniform(-flat, flat)), ('z', g.uniform(0, 360)))); M[:3, :3] *= V(s, s * g.uniform(.45, 1), max(1, s * .5)); groups[i % len(tones)].append(M)
    for i, (q, tone) in enumerate(zip(groups, tones)):
        if not q: continue
        a = (np.arange(4) + .5 + g.uniform(-.24, .24, 4)) * np.pi / 2; o = np.c_[np.cos(a) * .66, np.sin(a) * .56] * g.uniform(.7, 1.12, 4)[:, None]; b.add([panel(put((0, 0, thick)), o), rim(put((0, 0, thick)), o, thick * 1.5)], crumbled(tone, seed + i, .25), q, fine=1.3)
def round_about(plan, n, out=(.3, 9.), z=.7, seed=1, clumps=7):
    """Spots on the ground round a house, most of them near its walls and more before some places than before others"""
    g = dice(seed); q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); end = np.cumsum(long); mid = g.uniform(0, end[-1], clumps); spots = []
    for i in range(n): s = (g.uniform(0, end[-1]) if i % 3 == 0 else mid[i % len(mid)] + g.normal(0, 5.5)) % end[-1]; k = min(int(np.searchsorted(end, s)), len(q) - 1); u = unit(d[k]); far = out[0] + (out[1] - out[0]) * g.uniform(0, 1) ** 1.7; spots.append((*(q[k] + u * (s - end[k] + long[k]) + V(u[1], -u[0]) * far), z))
    return spots
def strewn(b, plan, n, tones, out=(.3, 9.), z=.7, size=(1., 2.6), seed=1, **k): scrap(b, round_about(plan, n, out, z, seed, **k), tones, size, seed + 1)
def cracked(plan, n, seed=1, rough=.55, gap=.25):
    """A floor broken into n crooked plates with ragged edges"""
    g = dice(seed); cells = [flatly(plan)]
    while len(cells) < n:
        k = int(np.argmax([abs(turning(q)) for q in cells])); q = cells.pop(k); m = q.mean(0) + g.uniform(-.1, .1, 2) * np.ptp(q, axis=0); w = np.linalg.svd(q - q.mean(0))[2][0]; a = math.atan2(w[1], w[0]) + math.radians(g.uniform(-32, 32)); far = (q - m) @ V(math.cos(a), math.sin(a)); parts = []
        for s in (1, -1):
            out = []
            for i in range(len(q)):
                j = (i + 1) % len(q)
                if far[i] * s >= 0: out.append(q[i])
                if far[i] * far[j] < 0: out.append(q[i] + (q[j] - q[i]) * far[i] / (far[i] - far[j]))
            parts.append(np.array(out))
        cells += parts
    out = []
    for q in cells:
        ring = [p for a, e in zip(q, np.roll(q, -1, 0)) for p in [a] + [a + (e - a) * t + V(*(unit(e - a)[::-1] * (-1, 1))) * g.uniform(-rough, rough * 1.6) for t in (np.arange(1, max(1, int(np.linalg.norm(e - a) / 4.2))) + g.uniform(-.25, .25)) / max(1, int(np.linalg.norm(e - a) / 4.2))]]; ring = np.array(ring); out.append(ring + unit(ring.mean(0) - ring) * gap)
    return out
def plate(b, q, z, thick, paint, tilt=(0, 0), fine=.7, at=None):
    """A broken floor with the outline q at the height z, tipped by these degrees about X and Y round its middle (or round `at`)"""
    m = V(*(q.mean(0) if at is None else at)); o = q - m; M = put((*m, z), turned(('x', tilt[0]), ('y', tilt[1]))); under = put((0, 0, -thick)); b.add([panel(np.eye(4), o), panel(under, o, back=True), rim(np.eye(4), o, thick)], paint, M, fine=fine)
def mound(b, at, r, high, paint, seed=1, rows=5, cols=13, fine=.8):
    """What a heap rests on: the same as `heap`, but each of its faces is flat and looks its own way, and its foot is ragged. Out: f(x, y), how high it is there."""
    g = dice(seed); rx, ry = np.broadcast_to(r, 2); t = (np.arange(cols) + g.uniform(-.25, .25, cols)) * 2 * np.pi / cols; foot = g.uniform(.72, 1.12, cols); k = np.linspace(1, 0, rows); net = np.array([[(at[0] + math.cos(a + .3 * i) * q * rx * f * w, at[1] + math.sin(a + .3 * i) * q * ry * f * w, at[2] + high * (1 - q) ** .8 * h - (.8 if i == 0 else 0)) for a, f, w, h in zip(t, foot, g.uniform(.86, 1.14, cols), g.uniform(.62, 1.3, cols))] for i, q in enumerate(k)]); net[-1] = net[-1].mean(0)
    T = np.array([(net[i, j], net[i, (j + 1) % cols], net[i + 1, j if (i + j) % 2 else (j + 1) % cols]) for i in range(rows - 1) for j in range(cols)] + [(net[i + 1, j], net[i + 1, (j + 1) % cols], net[i, (j + 1) % cols if (i + j) % 2 else j]) for i in range(rows - 2) for j in range(cols)]); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n = unit(n * np.where(n[:, 2:] < 0, -1, 1) + 1e-9)
    b.add([Sheet(T.reshape(-1, 3), np.repeat(n, 3, 0), T.reshape(-1, 3)[:, :2] * 1., np.arange(len(T) * 3).reshape(-1, 3))], paint, fine=fine); return lambda x, y: at[2] + high * np.maximum(0, 1 - np.hypot((x - at[0]) / rx, (y - at[1]) / ry) / .95) ** .8
def pile(b, at, r, high, n=(7, 22, 40), tones=(rgb(150, 148, 150), rgb(112, 108, 106), rgb(66, 62, 60)), sizes=((7, 13), (3.4, 6.4), (1.3, 2.8)), seed=1, steep=30., ground=rgb(78, 72, 68), thick=1.1):
    """What has come down in a heap of uneven pieces: floors as large as a room that lean on it, pieces of wall, crumbs."""
    g = dice(seed); rx, ry = np.broadcast_to(r, 2); up = mound(b, at, (rx, ry), high, lambda c: (debris(c, ground * 1.1, seed), np.multiply(c.col, .8, out=c.col), np.subtract(c.lies, 1, out=c.lies)), seed)
    for k, (count, size) in enumerate(zip(n, sizes)):
        groups = [[] for _ in range(4 if k == 0 else 3)]
        for i in range(count):
            q, t = g.uniform(.05, 1) ** (.75 if k else .9) * (.8 if k == 0 else 1), g.uniform(0, 2 * np.pi); x, y = at[0] + math.cos(t) * q * rx, at[1] + math.sin(t) * q * ry; s = g.uniform(*size); slope = math.degrees(math.atan2(up(x - math.cos(t), y - math.sin(t)) - up(x + math.cos(t), y + math.sin(t)), 2)); a = V(-math.sin(t), math.cos(t)); tip = math.radians(slope * g.uniform(.2, 1.3) + g.uniform(-.6, .6) * steep); K = np.array([[0, 0, a[1]], [0, 0, -a[0]], [-a[1], a[0], 0]]); R = np.eye(3) + math.sin(tip) * K + (1 - math.cos(tip)) * K @ K
            M = put((x, y, up(x, y) + (.18 if k else .25) * s * abs(math.sin(tip)) + .3), R @ turned(('x', g.uniform(-9, 9)), ('z', g.uniform(0, 360)))); M[:3, :3] *= V(s, s * g.uniform(.5, .95), 1 if k == 0 else max(.6, s * .24)); groups[i % len(groups)].append(M)
        for i, q in enumerate(groups):
            if not q: continue
            if k == 0:                                                   # a piece of floor: straight sides, one end broken off, with the iron that was in it
                o = flatly([(-.5, -.36), (.38, -.4), (.52, -.16), (.36, -.02), (.47, .3), (-.46, .38)]) + g.uniform(-.05, .05, (6, 2)); h = thick * .8; iron = [sh for y in (-.24, .06, .26) for w in [g.uniform(.1, .24)] for sh in solid([[(x, y + e, z) for e, z in ((-.012, -.3), (.012, -.3), (0, .2))] for x in (.3, .5 + w)], 0)]
                b.add([panel(put((0, 0, h)), o), rim(put((0, 0, h)), o, 2 * h), panel(put((0, 0, -h)), o, back=True)], slab_(tones[i % len(tones)], seed + i), q, fine=.9); b.add(iron, rgb(92, 58, 42), q, fine=.2); continue
            c = (7, 5, 4)[k] if k == 2 else 4 + i % 2; a = (np.arange(c) + g.uniform(-.32, .32, c)) * 2 * np.pi / c; o = np.c_[np.cos(a), np.sin(a)] * .58 * g.uniform(.62, 1.1, c)[:, None]; h = thick / 2 * (1 if k == 0 else 1.2); b.add([panel(put((0, 0, h)), o), rim(put((0, 0, h)), o, 2 * h)], crumbled(tones[(i + k) % len(tones)], seed + i + 5 * k), q, fine=(.8, 1, 1.4)[k])
    return up

# ---------------------------------------------------------------- what still stands
def skeleton(b, plan, z0, floor, high, bay, paint, sill=.16, head=.84, pier=1.3, thick=1.1, seed=1, lean=4., pieces=2, inside=None, sides=None, fine=.75, spikes=.5, jump=.55):
    """What still stands of the outer walls of a house: torn off at heights that change from pier to pier, with the real holes of its windows, through which one sees; each piece leans its own way. high: f(x, y) -> how high it stands there. spikes: how often a pier stands up alone; else it has broken off where the wall beside it has, at a window's sill."""
    q = flatly(plan); g = dice(seed)
    for i in range(len(q)) if sides is None else sides:
        a, e = q[i], q[(i + 1) % len(q)]; long = np.linalg.norm(e - a); d = (e - a) / long; n = max(1, round(long / bay)); w = long / n; cuts = sorted(g.choice(np.arange(1, n), min(pieces - 1, n - 1), replace=False).tolist()) if n > 1 and pieces > 1 else []
        for k0, k1 in zip([0, *cuts], [*cuts, n]):
            L, N, hole, top = (k1 - k0) * w, k1 - k0, [], []; h = [max(.8, high(*(a + d * k * w)) - z0 + g.uniform(-jump, jump) * floor) for k in range(k0, k1 + 1)]; h = [h[k - 1] + g.uniform(-.5, .5) if k and g.uniform() < .5 else v for k, v in enumerate(h)]; h = [v if g.uniform() < spikes else max(.8, (math.floor(v / floor) + sill) * floor + g.uniform(-.1, .9)) for v in h]; p = pier / 2 * np.where(np.isin(np.arange(k0, k1 + 1), (0, n)), 1.9, 1)
            for k in range(N + 1):
                x0, x1 = max(0, k * w - p[k]), min(L, k * w + p[k]); s = g.uniform(-.9, .9); top += [(x0, h[k] - s), (x0 + (x1 - x0) * g.uniform(.3, .7), h[k] + g.uniform(-.7, .3)), (x1, h[k] + s)]
                if k == N: break
                low = max(.5, min(h[k], h[k + 1]) - g.uniform(.1, .9) * floor); f, r = divmod(low / floor, 1); x0, x1 = x1, (k + 1) * w - p[k + 1]; f = int(f)
                if r > head + .05: top += [(x0 + (x1 - x0) * t, low + g.uniform(-.06, .06) * floor) for t in (.12, .45, .8)]; f += 1
                elif r > sill: top += [(x0 + .15, (f + sill) * floor - .2), (x0 + (x1 - x0) * g.uniform(.3, .7), (f + sill) * floor - g.uniform(.1, .9)), (x1 - .15, (f + sill) * floor - .2)]
                else: top += [(x0 + (x1 - x0) * t, (f + max(.05, r * g.uniform(.5, 1))) * floor) for t in (.1, .5, .9)]
                for m in range(f): hole.append(np.array([(x0, (m + sill) * floor), (x1, (m + sill) * floor), (x1, (m + head) * floor), (x0, (m + head) * floor)]) + V(w, floor) * .05 * g.uniform(-1, 1, (4, 2)))
            edge = np.array([(0, -.6), (L, -.6), *top[::-1]]); hole = [np.clip(o, (.15, .15), (L - .15, 1e9)) for o in hole]; t = math.radians(g.uniform(-lean, lean)); M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1); M[:3, 3] = (*(a + d * k0 * w), z0); M = M @ put((0, 0, 0), turned(('x', math.degrees(t))))
            b.add([panel(np.eye(4), edge, hole), rim(np.eye(4), edge, thick)] + [rim(np.eye(4), o, thick, False) for o in hole], paint, M, fine=fine); b.add([panel(put((0, 0, -thick)), edge, hole, True)], inside if inside is not None else paint, M, fine=fine * .6)
def fallen_floors(b, plan, levels, high, paint, seed=1, n=6, tip=(4, 20), thick=1.1, missing=.25, mid=(0, 0), fine=.6):
    """The floors of what still stands, broken and lying askew: at each height those plates whose place still has walls about it, tipped inwards from where they hang, the further up the more."""
    g = dice(seed)
    for k, z in enumerate(levels):
        for q in cracked(plan, n, seed * 10 + k):
            m = q.mean(0)
            if high(*m) < z - 3 or g.uniform() < missing * (.4 + k / max(1, len(levels) - 1)): continue
            a = g.uniform(tip[0], tip[0] + (tip[1] - tip[0]) * (k + 1) / len(levels)); way = unit(V(*mid) - m + g.normal(0, 7, 2)); far = np.max((q - m) @ -way); plate(b, q, z - math.sin(math.radians(a)) * far * .9 - g.uniform(0, 1), thick, paint, (-way[1] * a, way[0] * a), fine)
def fallen_roof(b, plan, n, z, paint, edge, seed=1, tip=(3, 9), high=2.6, wide=1.8, thick=1.2, mid=(0, 0), missing=(), fine=.5, heap=None, rough=.7):
    """The roof, which has come down in one piece and broken in n: each plate keeps the parapet that runs along its outer side, and tips inwards to what has given way below it. heap: f(x, y), a heap on which the plates lie"""
    g = dice(seed); q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); u = d / long[:, None]
    for k, cell in enumerate(cracked(plan, n, seed, rough, .12 if heap is None else .4)):
        if k in missing: continue
        m = cell.mean(0); a = g.uniform(*tip); way = unit(V(*mid) - m + g.normal(0, 6, 2)); far = np.max((cell - m) @ -way); M = put((*m, z - math.sin(math.radians(a)) * far * .8 + g.uniform(-.8, .8)), turned(('x', -way[1] * a), ('y', way[0] * a))); o = cell - m
        if heap is not None: dx, dy = ((heap(m[0] + 9 * e, m[1] + 9 * f) - heap(m[0] - 9 * e, m[1] - 9 * f)) / 18 for e, f in ((1, 0), (0, 1))); M = put((*m, heap(*m) + z + g.uniform(0, 1.6)), turned(('x', math.degrees(math.atan(dy)) + g.uniform(-6, 6)), ('y', -math.degrees(math.atan(dx)) + g.uniform(-6, 6))))
        b.add([panel(np.eye(4), o), rim(np.eye(4), o, thick), panel(put((0, 0, -thick)), o, back=True)], paint, M, fine=fine)
        for p, e, l in zip(q, u, long):
            out = V(e[1], -e[0]); on = np.abs((cell - p) @ out) < .9
            if on.sum() < 2: continue
            t = (cell[on] - p) @ e; a0, a1 = t.min(), t.max()
            if a1 - a0 > 2.5: A, B = p + e * a0 - m - out * wide / 2, p + e * a1 - m - out * wide / 2; b.bar((*A, -.6), (*B, -.6), [(-wide / 2, 0), (wide / 2, 0), (wide / 2, high), (-wide / 2, high)], edge, .2, at=M, fine=fine * 1.2)
def heights(points, least, power=2.4):
    """f(x, y) from how high it is at some places (x, y, height): between them it is the nearest that counts most"""
    p = np.array(points, float)
    def f(x, y): w = 1 / (np.hypot(p[:, 0] - x, p[:, 1] - y) + 1) ** power; return max(least, float((w * p[:, 2]).sum() / w.sum()))
    return f
def remains(b, plan, levels, bites, tones, seed=1, each=9, size=(1.2, 3.4), hang=2, paint=None, mid=(0, 0)):
    """What lies and hangs on floors that stand open: pieces near the torn edge, and plates that have broken off and hang down from it. bites: f(height) -> (x, y, radius) as it has been bitten there."""
    g = dice(seed); q = flatly(plan); lo, hi = q.min(0) + 1.5, q.max(0) - 1.5; spots = []
    for z in levels:
        for x, y, r in bites(z):
            way = unit(V(*mid) - (x, y)); base = math.atan2(way[1], way[0])
            for _ in range(each * 3):
                a, s = base + g.uniform(-1, 1), r * g.uniform(1.02, 1.32); p = V(x + math.cos(a) * s, y + math.sin(a) * s)
                if (p > lo).all() and (p < hi).all(): spots.append((*p, z + .1))
                if len(spots) % each == 0 and spots: break
            for _ in range(hang):
                a = base + g.uniform(-.8, .8); p = V(x + math.cos(a) * r * .97, y + math.sin(a) * r * .97)
                if (p < lo).any() or (p > hi).any(): continue
                l, w, tip = g.uniform(3.5, 6.5), g.uniform(3, 6), g.uniform(38, 74); M = put((*p, z - .5), turned(('y', tip), ('z', math.degrees(a) + 180))); o = flatly([(0, -w / 2), (l * .6, -w / 2 * g.uniform(.6, 1)), (l, g.uniform(-.3, .3) * w), (l * .7, w / 2 * g.uniform(.6, 1)), (0, w / 2)]); b.add(solid([np.c_[o, np.full(5, h)] for h in (-.45, .45)], 0), paint, M, fine=.7)
    scrap(b, spots, tones, size, seed + 3, .8, 34)
def girder(b, a, e, high=1.5, wide=1.2, paint=None, t=.3):
    """A beam of steel with two flanges, from a to e, as it stands or lies there"""
    h, w = high / 2, wide / 2; b.bar(a, e, [(-w, -h), (w, -h), (w, t - h), (t / 2, t - h), (t / 2, h - t), (w, h - t), (w, h), (-w, h), (-w, h - t), (-t / 2, h - t), (-t / 2, t - h), (-w, t - h)], paint or (lambda c: (metal(rgb(104, 64, 44), rust=.5)(c), c.lay(.7 * step(.5, .64, cloud(c.P, .2, 5, 3)), COAL * 1.4))), 0, fine=.8)
def aged(coat, dark=.6, grey=.4, seed=4):
    """All that a fire has gone through: greyer and darker, in streaks"""
    return lambda c: (coat(c), setattr(c, 'col', mix(c.col, c.col.mean(1)[:, None] * V(1.02, 1, .99), grey) * (dark * (.72 + .6 * cloud(c.P * V(1, 1, .35), .15, seed, 3)))[:, None]))
def sagging(path, profile, down, each=7.):
    """A band as `moulding` makes it, along an open path, that hangs: down: f(x, y) -> by how much"""
    q = flatly(path); dense = np.concatenate([a + (e - a) * np.linspace(0, 1, max(1, round(np.linalg.norm(e - a) / each)), endpoint=False)[:, None] for a, e in zip(q, q[1:])] + [q[-1:]]); sheets = moulding(dense, profile, False)
    for s in sheets: s.at = s.at - np.c_[s.at[:, :2] * 0, down(s.at[:, 0], s.at[:, 1])]
    return sheets
