# What China's men beside the Red Guard need beyond the library and china.py: trousers of another colour, cuffs, straps, a calm face; a belt of cartridges that hangs between two things, a gun of many barrels with its drum;
# an open jacket, a woollen cap, round glasses, a pack with an aerial, a case with keys; a greatcoat that goes over both legs, a fur cap, a pistol.
import china
from body import *
from weapons import gunmetal
import stage

# ---------------------------------------------------------------- clothes
def leaner(m, k, *names):
    """These lie closer round him, by so much."""
    for p in map(m.part, names): p.net[..., :2] *= k
def breeches(m, colour, loose=.96):
    """Trousers of another colour than the jacket."""
    m.trousers(loose=loose); old = m.leg.paint
    def paint(c): keep, m.look['cloth'] = m.look['cloth'], colour; old(c); m.look['cloth'] = keep
    m.leg.paint = paint
def tucked(m, to, thin=.12):
    """What lies below a skirt that reaches down to `to` is a little thinner there than it would be, so that no leg comes through it when he bends."""
    for row in m.leg.net: q = row.mean(0); row[:] = q + (row - q) * (1 - thin * step(to - .15, to + .15, q[2]))
    for row in m.body.net: row[:, :2] *= 1 - .8 * thin * (row[0, 2] < 8.4)
def cuffs(m, colour=None, long=.42, wide=1.):
    """The end of a sleeve, turned back; closed round the wrist."""
    C = m.look['cloth'][0] * .92 if colour is None else colour; e = 6.04; r0 = .56 + .17 * max(0, long - .42); R = [(e - long, r0 - .10), (e - long + .02, r0), (e - .04, .52), (e, .46), (e - .06, .30)]
    def paint(c): c.lay(c.all, C); drape(c, .02); seam(c, c.y - e + .10, .03)
    m.add('cuff', limb([((-.05, y, 11.45), r * wide, r * wide, r * wide, r * wide, 2.) for y, r in R], round_(9), ((0, 0, 1), (1, 0, 0))), W_ARM, paint, both=True, fine=.8)
def lit(m, k, *names):
    """These pieces are lighter above and darker below than the sun alone makes them, so that one sees their form from where one plays."""
    for p in (m.part(n) for n in names): p.paint = lambda c, old=p.paint: (old(c), light(c, k))
def field_cap(m, **k):
    """The soft cap of body.py, whose crown closes in one point, with a peak that is thin and runs out at the temples under the band: no step stands off the head there."""
    m.cap(peak=0, **k); net = m.part('cap').net; cs = np.cos(np.radians(m.DOME)); [net[i, :, 2].__isub__(.10 * cs * (1 - q / .86)) for i, q in ((7, .50), (8, .18), (9, 0))]
    a = np.linspace(-72, 72, 11); on = np.clip(np.cos(np.radians(a * 90 / 72)), 0, 1) ** .62; A = np.radians(a); C = m.look['cloth'][0] * .92; N = []
    for o, d, up in ((-.07, .0, .03), (.28, -.03, .035), (.55, -.13, .016), (.56, -.15, -.016), (.28, -.06, -.02), (-.07, -.03, -.02)): N.append(np.stack([-.03 + (.975 + o * on * np.cos(A) ** .5) * np.cos(A), (.845 + o * on * .55) * np.sin(A), 13.50 + .07 * np.cos(A) + d * on + up * (.35 + .65 * on)], 1))
    m.add('cap-peak', np.array(N), HEAD, lambda c: (c.lay(c.all, C), seam(c, np.where(c.LN[..., 2] > 0, edge_of(c) - .1, 9), .03), light(c, .2)), loop=False, fine=1.1, inside=(.5, 0, 13.3))
def sloping(m):
    """The shoulder goes down into the sleeve, which does not sit on the jacket like a ball."""
    for row in m.part('sleeve').net: up = row[:, 2] > 11.5; row[up, 2] = 11.5 + (row[up, 2] - 11.5) * np.interp(row[:, 1].mean(), (1, 1.46, 1.84, 2.3, 2.9), (.64, .60, .74, .90, 1))
def rank(m, colour, gold, a=4.72, b=5.0):
    """One band of a colour between two of gold round each sleeve, above the cuff."""
    sleeve = m.part('sleeve'); old = sleeve.paint
    def paint(c): old(c); on = band(a - .12, b + .12, c.y, .015); c.H *= 1 - .7 * on; c.lay(on, gold, .7, .03); c.lay(band(a, b, c.y, .015), colour, .8)
    sleeve.paint = paint
def strap(m, name, points, width, colour, thick=.07, both=False, on=W_TRUNK):
    """A strap that lies on the trunk, also over the shoulders: points (x, y, z) near which it goes. on: what it goes with."""
    P = np.array([m.body.near(V(*q)) for q in points]); p, n = P[:, 0], unit(P[:, 1]); t = unit(np.gradient(p, axis=0)); w = np.cross(n, t) * width / 2
    m.add(name, np.array([[q - v - k * .04, q - v + k * thick, q + k * (thick + .03), q + v + k * thick, q + v - k * .04] for q, v, k in zip(p, w, n)]), on, lambda c: (c.lay(c.all, colour), seam(c, np.abs(c.t - c.p.lv / 2) - width * .36, .025)), loop=False, fine=.9, inside=(0, 0, 10.5), both=both)

def sewn(m, y, width, colour):
    """The upper ends of two straps are sewn to the pack and lie upon the straps over his shoulders: so one sees that it hangs on them, and when it is torn off him they go with it."""
    strap(m, 'sewn', [(-1.0, y, 12.15), (-1.45, y, 11.75), (-1.9, y - .02, 11.2)], width, colour, .13, both=True, on=solid('pack'))

# ---------------------------------------------------------------- faces
def face(m, name='head', **k):
    """The head of body.py with full cheeks and a calm chin: near by no hollow is as dark, and no lip or chin as pale, as if it were painted on."""
    m.head(name, skull=True, **k); p = m.parts.pop(); net = p.net.copy(); A = np.abs(np.array(sides(9, 21, 35, 54, 78, 104, 140))); z = net[:, 0, 2]; S = m.look['skin']
    for a, full in ((21, .01), (35, .035), (54, .05), (78, .03)):          # from the cheekbone one way down to the jaw
        for j in np.flatnonzero(A == a): on = (z > 12.5) & (z < 13.4); net[on, j, 0] = np.interp(z[on], [12.56, 13.40], [net[z.searchsorted(12.55), j, 0], net[z.searchsorted(13.40), j, 0]]) * .55 + net[on, j, 0] * .45 + full * np.sin(np.pi * (z[on] - 12.5) / .9); net[on, j, 1] *= 1 + .04 * np.sin(np.pi * (z[on] - 12.5) / .9)
    def paint(c):
        p.paint(c); y = np.abs(c.y); f = step(.1, .4, c.x); c.open = .8; flat = f * step(13.30, 13.16, c.z); c.H *= 1 - .8 * flat; low = np.exp(-((c.z - 12.80) / .22) ** 4 - (y / .42) ** 4) * f; c.col = mix(c.col, c.col * V(.97, .90, .88), low)
    return m.add(name, net, p.bones, paint, fine=p.fine)

# ---------------------------------------------------------------- what hangs between two things that move by themselves
_moves = None
def act(carry, what, t=0.):
    global _moves
    if _moves is None: _moves = stage.Moves(os.path.join(HERE, '../../../models/men/movements.glb'))
    return _moves.pose(f'{carry}/{what}', t)
def swings(carry, bone='sway'):
    """Whether the movements of his way to carry move this bone, which belongs to what hangs on him (moves_china.py). Where they do not, it would go with his hand."""
    if bone not in NAMES: return False
    act(carry, 'stand'); return any(row[0] == bone for row in _moves.all[f'{carry}/stand']['rows'])
def belt_of_rounds(m, carry, a, b, hand='hand_r', count=15, width=.60, sag=.5, out=.9, when=(('stand', 0, 2), ('aim', 0, 2), ('run', .1, 1), ('run', .4, 1), ('walk', .2, 1), ('die_back', 2.2, .1), ('die_front', 2.3, .1), ('die_spin', 2.2, .1))):
    """A belt of cartridges from `a` to `b`, each (bone, place, which way it leaves, which way it is wide). Each piece hangs on both bones, and its share and its place in the file are those that come nearest to a soft bow in the movements `when` (name, time, how much it counts). out: how far it bends away to his right; sag: down. hand: `b` is on what this hand holds, and when he lets go of it the belt stays with him."""
    P = act(carry, 'stand'); G = inv(P[hand]) @ P[b[0]]; b = (hand, move(G, V(*b[1])[None])[0], *(G[:3, :3] @ V(*q) for q in b[2:]))
    M = [{q: P[q] @ inv(REST[q]) for q in (a[0], b[0], 'chest')} for P in (act(carry, *w[:2]) for w in when)]; much = np.sqrt([w[2] for w in when]); n = 2 * count + 1; u = np.linspace(0, 1, n); way = []
    for D in M:
        at = lambda e: (move(D[e[0]] @ REST[e[0]], V(*e[1])[None])[0], *(unit(D[e[0]][:3, :3] @ REST[e[0]][:3, :3] @ V(*q)) for q in e[2:]))
        (p, d, x), (q, e, y) = at(a), at(b); far = np.linalg.norm(q - p); i = u[:, None]; bow = D['chest'][:3, :3] @ V(0, -out, 0) * .6 + V(0, 0, -sag); p1 = p + d * far * .4 + bow; q1 = q + e * far * .4 + bow
        C = (1 - i) ** 3 * p + 3 * (1 - i) ** 2 * i * p1 + 3 * (1 - i) * i * i * q1 + i ** 3 * q; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; C = np.stack([np.interp(u * s[-1], s, c) for c in C.T], 1)          # even steps
        T = unit(np.gradient(C, axis=0)); X = mix(np.broadcast_to(x, C.shape), y, step(0, 1, u)); X = unit(X - (X * T).sum(1)[:, None] * T); way.append((C, X, np.cross(T, X), T, s[-1]))
    def lie(i, w, net):
        """Where the piece at i has to lie with the share w on `b`, and how far off it is then. net: its corners, (across, out, along)."""
        B = [(1 - w) * D[a[0]] + w * D[b[0]] for D in M]; L = np.concatenate([x[:3, :3] * k for x, k in zip(B, much)]); Q = np.concatenate([k * ((C[i] + net @ np.array([X[i], N[i], T[i]])).T - x[:3, 3:]) for (C, X, N, T, _), x, k in zip(way, B, much)]); x = np.linalg.lstsq(L, Q, rcond=1e-3)[0]; return x.T, ((L @ x - Q) ** 2).sum()
    edge = V((-width * .36, 0, 0), (width * .36, 0, 0)); W = np.linspace(0, 1, 41); cost = np.array([[lie(i, w, edge)[1] for w in W] for i in range(n)]); cost[0, 1:] = cost[-1, :-1] = 1e9; jump = (W[None] - W[:, None] - 1 / (n - 1)) ** 2 * 1500 + 1e9 * (W[None] < W[:, None]); best, back_ = cost[0], []
    for i in range(1, n): ways = best[:, None] + jump; back_.append(ways.argmin(0)); best = ways.min(0) + cost[i]
    j = [int(best.argmin())]; [j.insert(0, int(q[j[0]])) for q in back_[::-1]]; w = np.convolve(np.pad(W[j], 3, 'edge'), np.ones(7) / 7, 'valid'); w[0], w[-1] = 0, 1
    net = np.array([lie(i, w[i], edge)[0] for i in range(0, n, 2)]); m.add('links', net, lambda P: (lambda s: {a[0]: 1 - s, b[0]: s})(np.array([w[::2][((net - p) ** 2).sum(-1).min(1).argmin()] for p in P])), plain(rgb(74, 60, 38), .8), loop=False, fine=.6, inside=tuple(net.mean((0, 1)) + V(.3, .6, 0)))
    r = .36 * np.mean([q[-1] for q in way]) / count; shape = np.array([[(x, k * math.cos(t), k * math.sin(t)) for t in np.radians((45, 135, 225, 315))] for x, k in ((-width / 2, 0), (-width / 2, r), (width * .16, r * .95), (width * .5, 0))])          # a case and its bullet
    def brass(c): c.lay(c.all, rgb(206, 164, 84), .4); c.lay(step(c.row(2) - .01, c.row(2) + .03, c.u), rgb(150, 84, 46), .5); light(c, .25)
    for k in range(count): i = 2 * k + 1; m.add(f'round{k}', lie(i, w[i], shape.reshape(-1, 3))[0].reshape(shape.shape), (lambda s: lambda P: {a[0]: np.full(len(P), 1 - s), b[0]: np.full(len(P), s)})(w[i]), brass, flat=3, **(dict(like='round0') if k else {}))

def belt_that_falls(m, a=(-1.75, -1.05, 9.5), long=6.2, count=17, width=.58):
    """A belt of cartridges on three bones of its own, each of which has a third of it (`belt` in moves_china.py). At rest it hangs straight down from the drum at `a`: where it goes, and how it lies on the ground, the movements say."""
    a = V(*a); at = lambda P: (a[2] - P[:, 2]) / long
    def w(P): s = at(P); x, y = step(1 / 6, .5, s), step(.5, 5 / 6, s); return {'sway': 1 - x, 'sway2': x * (1 - y), 'sway3': x * y}
    u = np.linspace(0, 1, 13); m.add('links', np.array([[a + V(x * width * .36, 0, -long * q) for x in (-1, 1)] for q in u]), w, plain(rgb(74, 60, 38), .8), loop=False, fine=.5, inside=tuple(a + V(0, .6, -long / 2)))
    r = .36 * long / count; shape = np.array([[(x, k * math.cos(t), k * math.sin(t)) for t in np.radians((45, 135, 225, 315))] for x, k in ((-width / 2, 0), (-width / 2, r), (width * .16, r * .95), (width * .5, 0))])          # a case and its bullet
    def brass(c): c.lay(c.all, rgb(206, 164, 84), .4); c.lay(step(c.row(2) - .01, c.row(2) + .03, c.u), rgb(150, 84, 46), .5); light(c, .25)
    for k in range(count): q = a - V(0, 0, long * (k + .5) / count); m.add(f'round{k}', shape + q, stuck(w, q), brass, flat=3, **(dict(like='round0') if k else {}))

# ---------------------------------------------------------------- the gun of many barrels
STEEL, HOUSING = rgb(206, 210, 210), rgb(20, 58, 60)
def minigun(m, axis=.06, ring_=.48, thin=.175, end=6.1):
    """Six barrels in a bundle before a round housing with a motor on it; a grip behind for the right hand, a handle above for the left one. Fired from the hip. The bundle hangs on `spin` and turns about its middle, every second barrel a little darker, so that one sees it turn."""
    W = solid('weapon'); on = lambda name, net, paint, space='weapon', **k: m.add(name, net, solid(space), paint, space=space, **k); seat('muzzle', 'weapon', (end, 0, axis)); hub = 2.4; bundle = 'spin' if 'spin' in NAMES else 'load'; seat(bundle, 'weapon', (hub, 0, axis)); mid = (0, 0, axis)
    def body(c): c.lay(c.all, HOUSING, .7); light(c, .2); [c.lay(band(x - .07, x + .07, c.a, .02), HOUSING * .78, rise=.03) for x in (1.02, 2.02)]
    on('housing', turned([(.62, 0), (.62, .50), (.72, .68), (1.5, .74), (2.28, .74), (2.42, .71), (2.46, .30)], 10, mid), body, flat=2)
    on('motor', turned([(.50, 0), (.50, .20), (.58, .27), (1.55, .27), (1.62, .18), (1.62, 0)], 6, (0, .42, axis + .68)), lambda c: (c.lay(c.all, HOUSING * .82, .7), light(c, .2)), flat=2, fine=.8)
    for i in range(6):
        t = math.radians(30 + 60 * i); c0 = (0, ring_ * math.cos(t), ring_ * math.sin(t))
        def barrel(c, k=(1., .78)[i % 2]): c.lay(c.all, STEEL * k, .55); c.open = .5; c.lay((c.u > c.row(2) + .002) * 1., rgb(48, 50, 50), .8)
        on(f'barrel{i}', turned([(2.30 - hub, thin), (end - hub, thin), (end - hub, thin * .62), (end - .3 - hub, 0)], 6, c0), barrel, bundle, flat=3, **(dict(like=f'barrel{i % 2}') if i > 1 else {}))
    def core(c): c.lay(c.all, rgb(34, 38, 40), .8)
    on('core', turned([(2.3 - hub, .30), (end - .25 - hub, .30), (end - .25 - hub, 0)], 6), core, bundle, fine=.5)
    def clamp(c): c.lay(c.all, rgb(50, 56, 60), .6); light(c, .16); c.lay(band(.30, .70, (c.v * 3) % 1, .05) * band(c.row(1), c.row(2), c.u, .02), rgb(92, 98, 100), .6)
    for i, (x, r) in enumerate(((3.55, .73), (end - .42, .73))): on(f'clamp{i}', turned([(x - .13, ring_ - .1), (x - .13, r), (x + .13, r), (x + .13, ring_ - .1)], 10, (-hub, 0, 0)), clamp, bundle, flat=3, fine=.8, **(dict(like='clamp0') if i else {}))
    dark = plain(rgb(36, 40, 40), .8)
    on('spade', pipe([(.80, 0, axis + .42), (.25, 0, .66), (.03, 0, .50), (0, 0, .2), (-.03, 0, -.2), (0, 0, -.50), (.25, 0, -.62), (.80, 0, axis - .42)], [(.11, .10)] * 2 + [(.12, .15)] * 4 + [(.11, .10)] * 2, 6, up=(0, 1, 0), close=(False, False)), dark, fine=.7)
    on('handle', pipe([(1.05, .12, axis + .60), (1.10, .15, 1.10), (1.33, .15, 1.24), (2.07, .15, 1.24), (2.30, .15, 1.10), (2.35, .12, axis + .55)], [.085, .11, (.165, .15), (.165, .15), .11, .085], 6, up=(0, 1, 0), close=(False, False)), dark, fine=.7)
    on('feeder', block([.95, 1.85], -.92, -.40, axis - .62, axis + .10, .09), lambda c: (c.lay(c.all, HOUSING * .9, .7), light(c, .16)), flat=3, fine=.8)
def cushion(m, w, h, z):
    """A pad between a pack and his back, sunk into it while he stands: when he bends no light comes between them."""
    m.add('cushion', pillow((-1.12, 0, z), (0, 1, 0), (0, 0, 1), (1, 0, 0), w, h, .36, .24, cols=2, sink=.05, bulge=.06, wall=.9), solid('pack'), plain(rgb(40, 38, 36)), loop=False, flat=2.5, fine=.4)
def drum(m, z=10.05, r=1.22, d=1.15, x=-1.16):
    """A round drum for the belt, flat on his back, on a frame; its lid bolted on."""
    B = solid('pack'); C = m.look.get('drum', rgb(104, 110, 84)); cushion(m, r * 1.3, r * 1.3, z)
    def paint(c):
        c.lay(c.all, C, .75); q = np.hypot(c.y, c.z - z); back = c.x < x - d + .12; c.lay(back * band(r * .80, r * .90, q, .02), C * .84, rise=-.03); c.lay(back * (1 - step(.30, .34, q)), C * .82, rise=.04)
        [c.lay(back * (1 - step(.07, .10, np.hypot(c.y - r * .62 * math.cos(a), c.z - z - r * .62 * math.sin(a)))), C * 1.25, rise=.03) for a in np.radians(range(30, 390, 60))]; c.lay((1 - back) * band(x - .80 * d, x - .24 * d, c.x, .02), ARMY, .9, .02, team=True)
    m.add('drum', turned([(x + .02, 0), (x + .02, r * .9), (x - .10, r), (x - d + .14, r), (x - d, r * .88), (x - d - .04, r * .36), (x - d - .05, 0)], 14, (0, 0, z)), B, paint, flat=2.5)
def blanket(m, p, half=1.42, r=.42, army=True):
    """A rolled blanket across his back."""
    p = V(*p); L = m.look
    def paint(c): c.lay(c.all, ARMY if army else L['cloth'][1], .9, team=army); [c.lay(band(q - .09, q + .09, c.y, .015), L['web'], rise=.04) for q in (-.62, .62)]; a = np.hypot(c.x - p[0], c.z - p[2]); c.H += .016 * np.sin(a * 30 + np.arctan2(c.z - p[2], c.x - p[0])) * (np.abs(c.y) > half - .01); drape(c, .03, 1.2, (1, .6, 1), 16)
    m.add('blanket', pipe([tuple(p + V(0, y * half, -.06 * y * y * half)) for y in (-1, -.45, .45, 1)], [r * .95, r, r, r * .95], 8, close=(True, True)), solid('pack'), paint, flat=2)

# ---------------------------------------------------------------- the hacker's things
def open_jacket(m, yoke, below):
    """A short jacket that stands open over a shirt in the army's colour. yoke: the bright colour of shoulders and collar; below: of his trousers, which one sees between the legs."""
    C = m.look['cloth']
    def front(c):
        bright = step(10.55, 10.95, c.z - .35 * np.cos(c.v * 4 * np.pi)); c.col = mix(c.col, yoke, bright); seam(c, np.where(c.u < c.row(13), c.z - .35 * np.cos(c.v * 4 * np.pi) - 10.6, 9), .04, .03, .14)
        half = .60 + .18 * step(9.2, 11.2, c.z); on = (c.x > 0) * (c.u > c.row(7)) * (1 - step(-.03, .03, np.abs(c.y) - half)); c.H *= 1 - .4 * on; c.lay(on, ARMY, .9, -.05, team=True); seam(c, np.where(on > .5, c.y, 9), .03); seam(c, np.where((c.x > 0) & (c.u > c.row(7)), np.abs(c.y) - half - .10, 9), .03)
        d = np.maximum(np.abs(np.abs(c.y) - 1.16) - .22, np.abs(c.z - 10.0) - .28); c.lay((c.x > 0) * (1 - step(-.02, .02, d)), C[0] * .86, rise=.03); c.lay(c.rows(0, 3, .01), below)
    m.trunk(vest=False, over=front)
def yoke(m, colour, until=1.76):
    """The shoulders of the jacket: they reach over the top of the sleeves and end there in a sewn edge of their own, so the border to the army's colour is a fold of cloth and no line of paint."""
    sleeve = m.part('sleeve'); net = sleeve.net; old = sleeve.paint; y = net[:, :, 1].mean(1); at = lambda q: np.stack([[np.interp(q, y, net[:, j, k]) for k in (0, 1, 2)] for j in range(net.shape[1])])
    def out(q, r): P = at(q); P[:, 1] = q; c = V(-.05, q, 11.5); d = (P - c) * V(1, 0, 1); return P + unit(d) * r
    def edge(c): c.lay(c.all, colour); drape(c, .02); seam(c, c.y - until + .13, .035, .02, .14)
    m.add('yoke', np.array([out(1.02, .01), out(1.26, .04), out(1.50, .055), out(until - .06, .065), out(until, .055), out(until - .02, -.03)]), W_ARM, edge, both=True, fine=.9)
    def paint(c): old(c); c.lay(np.maximum(step(3.44, 3.50, c.y), 1 - step(until - .10, until - .05, c.y)), colour * .8)
    net = net[1:].copy(); c0 = V(-.05, 0, 11.5) * V(1, 0, 1); net[:2] = c0 + (net[:2] - c0) * V(.9, 1, .9); m.parts.remove(sleeve); m.add('sleeve', net, W_ARM, paint, both=True)          # what lies below them is thinner
def jersey(m, colour, start=3.4):
    """The long sleeves of a woollen shirt below the short ones of a jacket, with a cuff that lies over the glove."""
    R = [(start, .42), (3.95, .44), (4.35, .46), (4.85, .45), (5.50, .38), (5.53, .43), (5.98, .42), (6.03, .36), (5.9, .30)]
    def paint(c): c.lay(c.all, colour); drape(c, .03, stretch=(1, .5, 1)); folds(c, 1.0, .9, 6, .04, .14, .7, (-.5, .5), seed=6); on = step(5.50, 5.54, c.y); c.H *= 1 - on; c.col = c.col * (1 - .12 * on * (.5 + .5 * np.sin(c.v * 2 * np.pi * 14)))[..., None]
    m.add('jersey', limb([((-.05, y, 11.45), r, r, r * 1.04, r * 1.04, 2.) for y, r in R], round_(9), ((0, 0, 1), (1, 0, 0))), W_ARM, paint, both=True, fine=.9)
def wrists(m):
    """What of the hands lies inside a cuff is thin enough for it."""
    for row in m.part('palm').net[:2]: q = row.mean(0); row[:] = q + (row - q) * .64
def gripping_thumbs(m):
    """Thumbs that are bent: they go round a handle, and do not stand up beside it."""
    m.part('thumb').net = pipe([(.16, 6.22, 11.34), (.30, 6.45, 11.28), (.37, 6.71, 11.19), (.39, 6.94, 11.12), (.35, 7.12, 11.13)], [.17, .165, .145, .13, .095], 6, close=(False, True), turn=30)
def bare_fingers(m):
    """His gloves end at the knuckles, and their cuffs lie below the sleeves."""
    S = m.look['skin']; wrists(m); gripping_thumbs(m)
    for name, a in (('palm', 7.10), ('index', 7.16), ('thumb', 6.72)):
        p = m.part(name); old = p.paint
        def paint(c, old=old, a=a): old(c); on = step(a - .02, a + .02, c.y); c.col = mix(c.col, mix(np.broadcast_to(S, c.P.shape), S * .9, step(.3, .8, -c.LN[..., 2])), on); c.H -= .03 * on; c.open = .15
        p.paint = paint
def woolly(m, colour, name='woolly'):
    """A knitted cap drawn close over the ears and down to the neck, its rim rolled up, its end hanging back a little: no helmet has that."""
    a = np.array(m.DOME); cs = np.cos(np.radians(a)); R = []
    for z, k, back in [(13.30, .92, 0), (13.24, 1.02, 0), (13.28, 1.08, 0), (13.50, 1.10, 0), (13.66, 1.00, 0), (13.95, 1.00, .02), (14.30, .92, .09), (14.60, .74, .25), (14.80, .48, .40), (14.88, .22, .50), (14.89, 0, .54)]:
        P = ring((-.05 - back, 0, 0), .95 * k, .97 * k, .82 * k, .82 * k, 2.1, m.DOME); P[:, 2] = z + (.24 * np.clip(cs, 0, 1) ** 2 - .46 * np.clip(-cs, 0, 1)) * step(14.1, 13.6, z) + .10 * cs * k * (z > 13.9); R.append(P)
    def paint(c):
        rim = 1 - step(c.row(4) - .006, c.row(4) + .006, c.u); c.lay(c.all, colour, .95); c.col = c.col * (1 - .34 * rim - .22 * (1 - rim) * step(.35, -.5, c.LN[..., 2]))[..., None]; rib = np.sin(c.v * 2 * np.pi * 20); c.H += .022 * rib * rim; c.H += .008 * rib * (1 - rim) * (1 - step(c.row(5), c.row(7), c.u)); drape(c, .03, 1.1, (1, 1, 1), 9); c.col = c.col * (1 - .26 * band(c.row(4) - .012, c.row(4) + .02, c.u, .012))[..., None]; light(c, .16)
    m.add(name, np.array(R), HEAD, paint, fine=1.25)
def round_glasses(m, name='glasses', frame=rgb(52, 52, 56), lens=(rgb(150, 176, 172), rgb(206, 224, 216))):
    """Two round glasses in a thin frame, with the light of a screen in them."""
    y, z, x, r = .325, 13.31, .80, .245
    def paint(c):
        c.lay(c.all, frame, .6); q = np.hypot(c.b - y, c.c - z) / r; on = (c.u > c.row(3) - .01) * (1 - step(.88, .96, q)); c.lay(on, mix(np.broadcast_to(lens[0], c.P.shape), lens[1], step(-.9, .9, (c.c - z) / r + .4 * (c.b - y) / r)), .15); c.glow += (on * (1 - step(.16, .34, np.hypot(c.b - y + .09, c.c - z - .09) / r)) * .2)[..., None] * V(1, 1, 1)
    m.add(name, turned([(-.10, r * .96), (.04, r * 1.08), (.07, r * .96), (.05, r * .88), (.065, 0)], 10, (x, y, z), about('z', 9)), HEAD, paint, flat=2, both=True, fine=1.6)
    wire = lambda n, P, k, **q: m.add(f'{name}-{n}', pipe(P, [k] * len(P), 4, close=(False, False), turn=45), HEAD, plain(frame, .6), fine=.6, **q)
    wire('bridge', [(.86, .12, z + .05), (.90, 0, z + .09), (.86, -.12, z + .05)], .032); wire('side', [(.80, .60, z + .06), (.50, .80, z + .06), (-.05, .86, z + .05)], .035, both=True)
def radio(m, w=2.45, h=3.0, d=1.15, z=10.3, colour=rgb(34, 36, 38), high=18.1, army=False, rod=None):
    """A large black pack, its lid held by two straps in the army's colour, a small panel at its side, a pocket below that and a tall brown aerial with a foot of rubber. army: the whole lid has the army's colour."""
    B = solid('pack'); x = -1.16; C = colour; cushion(m, w * .8, h * .84, z)
    def body(c):
        c.lay(c.all, C); drape(c, .04, 1., (1, 1, .6), 12); [c.lay(band(q - .24, q + .24, c.y, .015) * (c.x < x - .3 * d), ARMY, .9, .035, team=True) for q in (-.62, .62)]; seam(c, np.where(c.x < x - .5 * d, np.maximum(np.abs(c.y) - w * .40, np.abs(c.z - z) - h * .42), 9), .03, .03)
        on = (c.x < x - .5 * d) * (1 - step(-.03, .03, np.maximum(np.abs(c.y) - .40, np.abs(c.z - z + .62) - .42))); c.lay(on, C * 1.12, rise=.05)
        side = np.maximum(np.abs(c.x - x + .5 * d) - .34 * d, np.abs(c.z - z + .52) - .62); on = (c.y < -w * .46) * (c.LN[..., 1] < -.6); c.lay(on * (1 - step(.06, .10, np.abs(side - .03))), C * 1.9, rise=.05); c.lay(on * (1 - step(-.03, .0, side)), C * .25, rise=-.05)          # the pocket in its right side, out of which he takes the dish
    m.add('pack', pillow((x, 0, z), (0, -1, 0), (0, 0, 1), (-1, 0, 0), w, h, d, .22, rows=2, cols=2, sink=0, bulge=.14, wall=.72), B, body, loop=False, flat=1.6); m.back('pack-back', (x - .02, 0, z), (0, -1, 0), (0, 0, 1), w, h, C, B)
    t = z + h / 2; P = [(x + .02, t - .30), (x - .10, t + .06), (x - .66 * d, t + .12), (x - d - .06, t - .06), (x - d - .16, t - .40), (x - d - .14, t - .78)]; n = unit(np.array([(.2, 1), (0, 1), (-.2, 1), (-1, .8), (-1, 0), (-1, 0)], float))
    def lid(c): c.lay(c.all, ARMY if army else C * 1.10, .9, team=army); drape(c, .02, 1., (1, 1, 1), 14); [c.lay(band(q - (.16 if army else .24), q + (.16 if army else .24), c.y, .015), C * 1.3 if army else ARMY, .9, .03, team=not army) for q in (-.62, .62)]; seam(c, edge_of(c) - .10, .03)
    m.add('lid', np.array([[(px - nx * e, y * w / 2, pz - nz * e) for y, e in ((-1.03, .26), (-.97, .05), (0, 0), (.97, .05), (1.03, .26))] for (px, pz), (nx, nz) in zip(P, n)]), B, lid, loop=False, flat=1.6, inside=(x, 0, z))
    def box(c): c.lay(c.all, rgb(112, 118, 112), .7); light(c, .1); on = step(.9, .99, -c.LN[..., 1]); [c.lay(on * (1 - step(.055, .085, np.hypot(c.a - x + .5 * d - u, c.c - z - .5))), k, .5, .02) for u, k in ((-.2, rgb(150, 190, 110)), (0, rgb(206, 170, 90)), (.2, rgb(60, 62, 62)))]; c.lay(on * band(z - .28, z + .22, c.c, .02) * band(x - .82 * d, x - .18 * d, c.a, .02) * (np.sin(c.c * 50) > 0), rgb(84, 90, 86), rise=-.02)
    m.add('panel', block([x - .88 * d, x - .12 * d], -w / 2 - .18, -w / 2 + .1, z + .32, z + 1.24, .07), B, box, flat=3, fine=.9)
    aerial(m, high, **(rod or {}))
def aerial(m, high=18.1, foot=(-1.64, 1.0, 12.0), thick=.155, colour=rgb(62, 50, 42), carry='case'):
    """A long rod that stands in a foot of rubber on his pack: thick below, thin as a finger at its tip. It bends in two places, and swings after him (`whips` in moves_china.py)."""
    x, y, z = foot; far = high - z; free = swings(carry)
    def w(P): s = (P[:, 2] - z) / far; a = step(-.01, .03, s); b = step(.34, .66, s); return {'pack': 1 - a, 'sway': a * (1 - b), 'sway2': a * b} if free else {'pack': 1 + 0 * s}
    def rod(c): s = (c.z - z) / far; c.lay(c.all, colour, .6); c.lay(1 - step(.145, .155, s), rgb(38, 40, 42), .9); c.H += .05 * np.sin(c.z * 42) * band(.02, .14, s, .01); [c.lay(band(q - .012, q + .012, s, .003), rgb(150, 146, 136), .5) for q in (.19, .56)]; light(c, .2)
    m.add('aerial', pipe([(x, y, z + far * s) for s in (-.05, .02, .09, .15, .18, .32, .44, .55, .68, .84, 1.)], [r * thick for r in (1.9, 1.9, 1.6, 1.45, 1.05, 1., .94, .88, .8, .7, .6)], 5, up=(0, 1, 0)), w, rod, fine=.5)
def lamp(m, tip=(-1.64, 1.0, 18.1), r=.84, carry='case'):
    """A large lamp at the tip of the aerial, pale yellow as if it shone: by it one finds him from afar, with a little of its light on the rod below it, since that stays when it is out. It is painted against the sun, paler below than above, so that no side of it is in the shade. It blinks, and goes out when he dies: for that it has a bone of its own, `sway3`, which grows and shrinks; the dark glass round its foot stays."""
    tip = V(*tip); up = about('y', -90); free = swings(carry, 'sway3'); at = dict(space='sway3') if free else {}; c0 = V(0, 0, 0) if free else tip + V(0, 0, r + .04)
    def shine(c): d = c.LN[..., 2]; c.lay(c.all, rgb(255, 214, 30), .5); c.col = mix(c.col, rgb(255, 232, 92), step(.25, -.9, d)); c.col = mix(c.col, rgb(255, 250, 190), step(.66, .97, c.LN @ unit(V(.5, .1, .7)))); c.glow += V(.12, .10, .01); c.open = 1.
    m.add('lamp', turned([(-r, 0), (-r * .8, r * .6), (-r * .3, r * .95), (r * .3, r * .95), (r * .8, r * .6), (r, 0)], 8, tuple(c0), up), solid('sway3' if free else 'pack'), shine, fine=.6, **at)
    m.add('socket', turned([(-.30, .10), (-.16, .22), (.14, .28), (.16, 0)], 6, tuple(tip), up), solid('sway2' if swings(carry) else 'pack'), plain(rgb(40, 42, 44), .7), fine=.5)
    p = m.part('aerial'); old = p.paint
    def lit_(c): old(c); near = step(tip[2] - 1.8, tip[2], c.z); c.col = mix(c.col, rgb(206, 150, 40), near ** 2 * .5)
    p.paint = lit_
def dish(m, tall=3.3, wide=1.25):
    """A small grey dish on a dark leg with three feet: it stands on the ground beside him while he works, and only then is it seen (`other`). 0 is the ground below it, x the way it looks."""
    B = solid('other'); dark = plain(rgb(36, 40, 50), .7); on = lambda name, net, paint, **k: m.add(name, net, B, paint, space='other', **k); R = about('y', -28); c0 = V(.16, 0, tall)
    on('dish-leg', pipe([(0, 0, .55), (0, 0, 1.6), (0, 0, tall - .12)], [.10, .085, .085], 6, close=(False, False), up=(0, 1, 0)), dark, fine=.5)
    for i, a in enumerate((20, 140, 260)): q = V(math.cos(math.radians(a)), math.sin(math.radians(a)), 0); on(f'dish-foot{i}', pipe([tuple(V(0, 0, 1.05)), tuple(q * .72 + V(0, 0, .05))], [.07, .06], 4, up=(0, 1, 0), close=(False, True)), dark, fine=.4, **(dict(like='dish-foot0') if i else {}))
    def bowl(c): c.lay(c.all, rgb(198, 204, 206), .6); r = np.hypot(c.b, c.c - tall); inner = c.u > c.row(3); c.col = c.col * (1 - .22 * inner * (1 - step(.3, 1.1, r)))[..., None]; c.lay(band(c.row(2), c.row(4), c.u, .01), rgb(120, 128, 134), .6); c.open = .5
    on('dish', turned([(-.20, 0), (-.16, wide * .45), (.14, wide * .97), (.20, wide), (.20, wide * .92), (-.05, wide * .45), (-.10, 0)], 12, tuple(c0), R), bowl, fine=.9)
    on('dish-horn', pipe([tuple(c0 + R @ V(-.08, 0, 0)), tuple(c0 + R @ V(.52, 0, 0)), tuple(c0 + R @ V(.74, 0, 0))], [.045, .05, .12], 5, close=(False, True)), plain(rgb(60, 64, 70), .7), fine=.5)
def case(m, colour, half=3.0, top=-.34, low=-3.75):
    """A large flat case. Its lid turns about z -2.9 (moves.py), and what lies below that is one piece with the half on the ground, as with the first computers that one could carry. Open it has keys, and in the lid a picture in green."""
    edge = colour * .42; W, T = solid('weapon'), solid('load'); hinge = -2.9; seat('load', 'weapon', (0, 0, hinge)); seat('muzzle', 'weapon', (half, 0, -1.6)); high = top - hinge
    def shell(c):          # light in the middle, dark towards the edges
        a, b = c.L[..., 2].min(), c.L[..., 2].max(); d = np.minimum(half - np.abs(c.a), np.minimum(c.c - a, b - c.c)); d = np.where(np.abs(c.LN[..., 1]) > .6, d, 0); c.lay(c.all, edge, .6); c.col = mix(c.col, colour, step(.05, .9, d)); light(c, .2)
        for x in (-half * .66, half * .66): c.lay(band(x - .10, x + .10, c.a, .02), edge * .9, rise=.03)
    x = [-half, -half * .6, half * .6, half]; on = lambda name, net, B, paint, space='weapon', **k: m.add(name, net, B, paint, space=space, **k)
    on('case', block(x, -.46, 0, hinge, top, .10), W, shell, flat=3); on('case-lid', block(x, 0, .50, 0, high, .10), T, shell, 'load', flat=3); on('case-back', block(x, -.46, .50, low, hinge, .12), W, shell, flat=3)
    on('case-handle', pipe([(-.66, 0, top - .06), (-.64, 0, -.10), (-.42, 0, 0), (.42, 0, 0), (.64, 0, -.10), (.66, 0, top - .06)], [(.10, .08), (.11, .10), (.17, .15), (.17, .15), (.11, .10), (.10, .08)], 6, up=(0, 1, 0), close=(False, False)), W, plain(rgb(30, 30, 30), .8), fine=.7)
    def keys(c):          # rows of keys on a raised board, as high as his fingers
        c.lay(c.all, rgb(44, 50, 50), .8); c.open = .3; z = (c.c - hinge) / high; up = step(.5, .9, c.LN[..., 1]); k_ = up * band(.10, .90, z, .004) * (np.abs(c.a) < half - .62); u, v = (c.a * 2.5 + .5 * np.floor(z * 7.5)) % 1, (z * 7.5) % 1; c.lay(k_ * (1 - step(.30, .42, np.abs(u - .5))) * (1 - step(.28, .40, np.abs(v - .5))), rgb(186, 192, 178), .8, .03)
    on('keys', block([-half + .34, 0, half - .34], -.06, .27, hinge + .14, top - .12, .10), W, keys, flat=3, fine=.9)
    def picture(c):          # lines of light, as of a list that runs, and a map
        d = np.maximum(np.abs(c.a) - half + .34, np.abs(c.c - high / 2) - high / 2 + .30); c.lay(c.all, rgb(36, 42, 42), .8); on = 1 - step(-.03, .03, d); c.lay(on, rgb(26, 92, 44), .2); c.open = .9; row = np.floor(c.c * 4.4); long = .55 + .45 * np.sin(row * 2.7) * np.cos(row * 1.3); lines = (np.abs((c.c * 4.4) % 1 - .5) < .22) * (c.a > .4) * (c.a < .4 + 1.9 * long); spot = 1 - step(.10, .18, np.abs(np.hypot((c.a + 1.15) / .95, (c.c - high / 2) / .78) - .72 - .1 * np.sin(np.arctan2(c.c - high / 2, c.a + 1.15) * 3)))
        c.glow += (on * (.16 + .62 * lines + .55 * spot * (c.a < .1)))[..., None] * V(.45, 1, .5)
    m.add('picture', np.array([[(q, -.012, z) for q in (-half + .14, 0, half - .14)] for z in (.14, high - .14)]), T, picture, loop=False, space='load', fine=1., inside=(0, 1, 1.3))

# ---------------------------------------------------------------- the officer's things
def greatcoat(m, carry, colour, to=3.0, top=8.72):
    """A long coat below the belt, buttoned to the thighs and open from there. It is four pieces of cloth that are one: each front goes with the thigh below it, what hangs behind flies by itself (`tails` in moves_china.py). So in the run its front opens and one sees the boots stride."""
    n = 8; free = swings(carry); g = np.radians
    for row in m.leg.net: q = row.mean(0); row[:] = q + (row - q) * (1 - .30 * band(4.6, 7.6, q[2], .5) - .42 * step(4.6, 4.2, q[2]))          # thin where the coat is over it, and in the boots
    for row in m.body.net: row[:, :2] *= .88 if row[0, 2] < 8.4 else 1
    def paint(c, e, A):          # darker in the folds, which are those of the net, lighter where it lies on thigh and seat
        a = np.degrees(np.arctan2(e * c.y, c.x + .05)); u = np.clip((top - c.z) / (top - to), 0, 1); c.lay(c.all, camo(c, *colour, seed=17, k=.45)); down = step(.05, .5, u); k = np.cos(np.pi * (np.interp(a, A, np.arange(len(A))) + .12 * np.sin(c.z * 1.3))); k = np.sign(k) * np.abs(k) ** .8; c.H += .06 * down * k; c.col = c.col * (1 + .26 * down * k - .08 * step(.55, 1., u))[..., None]; drape(c, .04)
        hem = np.minimum(c.p.lu - c.s, 9); seam(c, hem - .20, .04, .03, .12); edge = np.minimum(c.t, c.p.lv - c.t); seam(c, edge - .16, .03); front = (c.x > 0) * (c.t < c.p.lv / 2); [c.lay(front * (1 - step(.085, .115, np.hypot(c.t - .62, c.z - z))), rgb(206, 170, 92), .5, .05) for z in (8.1, 7.45, 6.8)] if e > 0 else None
        c.lay(1 - step(.04, .07, hem), colour[1] * 1.15)
    for name, e, tail, other in (('coat', 1, 'sway', 'sway2'), ('coat2', -1, 'sway2', 'sway')):
        A = np.array([-34, -10, 12, 34, 56, 78, 100, 122, 144, 166, 180] if e > 0 else [-12, 2, 20, 38, 57, 78, 100, 122, 144, 166, 186], float); fold = (-1.) ** np.arange(len(A)) * (np.abs(A) > 10); R = []
        for i in range(n + 1):
            u = i / n; k = 1 + .10 * u; P = ring((0, 0, top + (to - top) * u), (1.05 + .07 * u) * k, (1.15 + .20 * u) * k, 1.50 * k, 1.50 * k, 2.35 + .75 * u, A); P[:, :2] *= (1 + .055 * u * fold)[:, None]; P[:, 0] += .07 * (e > 0) * (A < 30) * step(0, .2, u); P[:, 1] *= e; R.append(P)
        R.append(R[-1] * V(.97, .97, 1) + V(0, 0, .06)); leg, shin = ('leg_l', 'shin_l') if e > 0 else ('leg_r', 'shin_r')
        def w(P, e=e, leg=leg, shin=shin, tail=tail, other=other):          # over the knee the front falls down with the shin; its free edge hangs between the legs; where the two tails meet each goes half with the other, so that they are one back with a slit in it and no blade stands out behind him
            z = Z(P); a = np.degrees(np.arctan2(e * P[:, 1], P[:, 0] + .05)); d = step(8.35, 6.7, z); behind = step(64, 108, np.abs(a)); low = .85 * step(4.9, 3.5, z); hang = .30 * step(14, -8, a); f = d * (1 - behind) * (1 - hang); b = d * behind; one = .5 * step(126, 178, a)
            return {'hips': 1 - f - b, leg: f * (1 - low), shin: f * low, tail: b * (1 - one), other: b * one} if free else {'hips': 1 - f - .55 * b, leg: f * (1 - low) + .55 * b, shin: f * low}
        m.add(name, np.array(R), w, lambda c, e=e, A=A: paint(c, e, A), loop=False, fine=.9, inside=(0, 0, 6))
def double_row(m, colour, tabs, gold=rgb(206, 170, 92)):
    """The upper half of the coat: two rows of buttons, broad lapels, and on the collar two tabs."""
    def front(c):
        on = (c.x > 0) * (c.u > c.row(7)); y = np.abs(c.y)
        lap = on * step(10.35, 10.45, c.z) * (1 - step(-.03, .03, y - .12 - .62 * step(10.3, 11.5, c.z))) * (c.u < c.row(15)); c.lay(lap, colour[0] * 1.10, rise=.05)
        seam(c, np.where(on & (c.z < 10.4), c.y + .34, 9), .03, .03, .2)
        [c.lay(on * (1 - step(.085, .115, np.hypot(y - .48 - .10 * (z > 10.3), c.z - z))), gold, .5, .05) for z in (9.35, 9.95, 10.55)]
        c.lay(c.rows(15, 18, .004) * (c.x > .1) * band(.10, .48, y, .03), tabs, .9, .02)
    m.trunk(vest=False, over=front)
def shoulder_boards(m, colour, gold=rgb(206, 170, 92)):
    """Stiff boards on both shoulders with an edge of gold: one sees them from above. They ride on the shoulder and never bend."""
    S = np.array([(-.10, .78, 12.12), (-.09, 1.06, 12.05), (-.08, 1.34, 11.98), (-.08, 1.60, 11.93)]); o = unit(S - V(-.09, 1.2, 10.4)); w = V(.30, 0, 0)
    def paint(c): c.lay(c.all, colour); d = np.minimum(c.t, c.p.lv - c.t); c.lay(1 - step(.09, .12, d), gold, .6); c.lay(1 - step(.06, .09, np.hypot(c.y - 1.05, c.x + .09)), gold, .5, .04)
    m.add('boards', np.array([[p - w - n * .12, p - w + n * .03, p + n * .07, p + w + n * .03, p + w - n * .12] for p, n in zip(S, o)]), lambda P: {'chest': .5 * np.ones(len(P)), 'shoulder_l': .5 * np.ones(len(P))}, paint, loop=False, both=True, fine=1.1)
def fur_cap(m, fur=rgb(74, 65, 58), tips=rgb(176, 164, 148), cloth=rgb(56, 54, 46), badge=True):
    """A cap of grey-brown fur that sits close: a low crown of dull cloth, a brim of fur turned up before the brow and set off from it, and a flap over ears and neck that leaves cheek, chin and throat free."""
    def pelt(c, edge, far=.28):          # strands that end light; edge: how far it is to where they end
        n = cloud(c.P * V(1, 1, .5), 3.2, 11, 2); f = noise(c.P * V(9, 9, 2.6) + (n[..., None] - .5) * 2, 1., 5); c.lay(c.all, fur, .95); c.col = c.col * (.62 + .42 * n + .36 * f)[..., None]; c.col = mix(c.col, tips, .5 * step(far, .0, edge + .3 * (f - .5)) * step(.3, .8, f) + .10 * step(.2, .9, c.LN[..., 2] * .8 + .4 * (f - .3))); c.H += .07 * (n - .5) + .05 * (f - .5)
    a = np.array(m.DOME); cs = np.cos(np.radians(a)); R = []
    for z, k in [(13.55, .90), (13.60, 1.0), (14.05, 1.02), (14.34, .97), (14.54, .84), (14.66, .58), (14.71, .28), (14.72, 0)]: P = ring((-.05, 0, 0), .93 * k, .97 * k, .83 * k, .83 * k, 2.1, m.DOME); P[:, 2] = z - .30 * np.clip(-cs, 0, 1) * (z < 13.7) - .06 * np.cos(np.radians(a)) ** 2 * (z > 14.5) * min(1, k / .58); R.append(P)
    def crown(c): c.lay(c.all, cloth, 1.); drape(c, .04, 1.3, (1, 1, 1), 15); c.col = c.col * (.86 + .28 * noise(c.P * V(1, 1, 1), 7., 8))[..., None]; [seam(c, np.where(c.u > c.row(2), q, 9), .03, .02, .10) for q in (c.y, c.x + .05)]; c.lay(1 - step(c.row(2) - .01, c.row(2) + .05, c.u), cloth * .45)
    m.add('cap', np.array(R), HEAD, crown, fine=1.1); g = np.random.default_rng(4)
    b = np.linspace(-74, 74, 11); up = 14.30 + .10 * np.cos(np.radians(b)); low = 13.52 + .05 * np.cos(np.radians(b)); N = []          # the brim: a pad that bends round the brow
    for t, o in [(-.02, -.04), (-.04, .12), (.18, .20), (.55, .22), (.90, .21), (1.05, .12), (1.0, -.02)]:
        q = o + g.uniform(-.018, .018, len(b)) * (o > .05); P = ring((-.05, 0, 0), .95, .97, .84, .84, 2.1, b); d = unit(P - V(-.05, 0, 0)); P = P + d * q[:, None]; P[:, 2] = low + (up - low) * t + g.uniform(-.03, .03, len(b)) * (t > .8); N.append(P)
    N = np.array(N); N[:, [0, -1], :2] *= .97
    def brim(c): pelt(c, np.minimum(c.p.lu - c.s, np.where(c.s < c.p.lu * .2, 9, c.s) * 2)); badge and the_badge(c, 13.97, .20)
    m.add('brim', N, HEAD, brim, loop=False, fine=1.3, inside=(-.05, 0, 13.9))
    b = np.array([66, 78, 92, 108, 126, 146, 166, 180, 194, 214, 234, 252, 268, 282, 294], float); s_ = np.abs(np.sin(np.radians(b))); ear = np.exp(-((np.abs(180 - b) - 88) / 24) ** 2); low = 13.06 - .44 * ear - .12 * (1 - ear); up = np.full(len(b), 13.98); N = []          # the flap: over one ear, the neck, and the other ear
    for t, o in [(0, -.03), (-.02, .12), (.10, .19), (.35, .16), (.65, .13), (.92, .12), (1., .02)]:
        q = o + .05 * ear * (t < .4) + g.uniform(-.02, .02, len(b)) * (o > .1); P = ring((-.05, 0, 0), .90, .96, .84, .84, 2.1, b); d = unit(P - V(-.05, 0, 0)); P = P + d * q[:, None]; P[:, 2] = low + (up - low) * t + g.uniform(-.03, .03, len(b)) * (t < .05); N.append(P)
    N = np.array(N); N[:, [0, -1], :2] *= .96
    m.add('flap', N, HEAD, lambda c: pelt(c, c.s), loop=False, fine=1.1, inside=(-.05, 0, 13.5))
def high_boots(m, leather=rgb(46, 42, 42), shine=rgb(176, 178, 180), sole=rgb(40, 36, 34)):
    """An officer's boots: a smooth stiff shaft up to below the knee, a narrow foot, a heel and a sole of their own, and the light of the sky on toe and shin."""
    R = [((-.03, .8, 4.35), .44, .40, .40, .40), ((-.03, .8, 4.28), .50, .46, .46, .46), ((-.04, .8, 3.5), .49, .54, .48, .47), ((-.05, .79, 2.6), .45, .53, .46, .44), ((-.05, .78, 1.85), .43, .47, .41, .40), ((-.04, .78, 1.35), .47, .50, .42, .41), ((-.02, .78, .95), .56, .52, .44, .43), ((-.05, .78, .62), .44, .48, .38, .38)]
    def polish(c, on): c.lay(c.all, leather, .45); n = np.clip(c.LN @ unit(V(.75, .15, .55)), 0, 1); c.col = mix(c.col, shine, np.clip(on * n ** 5, 0, 1))
    def shaft(c): polish(c, .62); folds(c, 2.95, .35, 4, .05, .10, .9, (-.25, .25), seed=3); c.lay(1 - step(.10, .14, c.s), leather * .7, rise=.02); seam(c, np.where(c.x < 0, c.y - .8, 9), .03)
    m.add('shaft', limb([(c, f, b, l, r, 2.1) for c, f, b, l, r in R], round_(10), ((1, 0, 0), (0, 1, 0))), W_LEG, shaft, both=True, fine=.9)
    S = [(-.84, 0, .30, 0, 0), (-.80, .32, .90, .30, 0), (-.66, .43, 1.15, .30, 0), (-.30, .45, 1.30, .30, 0), (-.24, .42, 1.30, .30, .17), (.12, .42, 1.22, .30, .17), (.50, .46, 1.02, .27, .09), (.92, .53, .84, .22, 0), (1.34, .53, .72, .21, 0), (1.68, .44, .60, .21, .01), (1.90, .26, .46, .21, .03), (1.96, 0, .24, 0, .05)]; N = []
    for x, w, h, s, lift in S:          # lift: below the instep the sole does not touch the ground, so one sees the heel
        N.append([(x, y, z) for y, z in ([(-w, lift), (-w * 1.06, s - .02), (-w * .97, s + .03), (-w * .86, h * .70), (-w * .42, h * .98), (w * .42, h * .98), (w * .86, h * .70), (w * .97, s + .03), (w * 1.06, s - .02), (w, lift)] if w else [(0, h)] * 10)])
    P = np.array(N) @ about('z', 5).T + V(.14, .78, 0)
    def shoe(c): polish(c, 1.0); k = c.p.kv; c.lay(1 - step(k[1] - .004, k[1] + .010, c.v) * (1 - step(k[8] - .010, k[8] + .004, c.v)), sole, .8); seam(c, np.where(c.z > .3, c.a - 1.34 + (c.y - .84) ** 2 * .8, 9), .03, .02, .1)
    m.add('foot', P, W_FOOT, shoe, both=True, flat=2, point=False, fine=1.)
def buckle(m, colour=rgb(188, 204, 214), at=(1.3, 0, 8.86)):
    """A large bright buckle on his belt."""
    p, n = m.body.near(V(*at))
    def paint(c): c.lay(c.all, colour, .35); d = edge_of(c, .12); c.lay(step(0, .05, d), colour * .78, .4, -.02); light(c, .25)
    m.add('buckle', pillow(tuple(p), (0, 1, 0), (0, 0, 1), (1, 0, 0), .52, .44, .12, .10), W_TRUNK, paint, loop=False, flat=3, fine=1.2)
def pistol(m):
    """A heavy service pistol, a third larger than life, so that one sees it from above; its magazine is the `load`."""
    metal = gunmetal(m); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (1.95, 0, .52)); seat('load', 'weapon', (0, 0, -.3))
    on('slide', block([-.60, .5, 1.85], -.16, .16, .28, .72, .06), metal, flat=3); on('bore', turned([(1.80, .10), (1.95, .10), (1.94, .05), (1.88, 0)], 6, (0, 0, .53)), metal, fine=.7)
    on('grip', pipe([(.06, 0, .36), (0, 0, .05), (-.08, 0, -.28), (-.14, 0, -.58)], [(.13, .24), (.12, .21), (.12, .21), (.14, .24)], 8, up=(0, 1, 0)), plain(m.look['gun'] * .8, .8), fine=.8); on('guard', pipe([(.24, 0, .30), (.28, 0, .06), (.50, 0, .04), (.58, 0, .30)], [.04] * 4, 4, up=(0, 1, 0), close=(False, False)), metal, fine=.4)
    for name, bone in (('magazine', 'load'), ('magazine2', 'other')): m.add(name, block([-.14, .14], -.07, .07, -.24, .24, .03), solid(bone), metal, space=bone, flat=3, fine=.6, **(dict(like='magazine') if bone == 'other' else {}))          # the next one comes from his belt in the left hand
