# What China's men beside the Red Guard need beyond the library and china.py: trousers of another colour, cuffs, straps, a calm face; a belt of cartridges that hangs between two things, a gun of many barrels with its drum;
# an open jacket, a woollen cap, round glasses, a pack with an aerial, a case with keys; a greatcoat that goes over both legs, a fur cap, a pistol.
import china
from body import *
from weapons import gunmetal
import stage

# ---------------------------------------------------------------- clothes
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
def rank(m, colour, gold, a=4.72, b=5.0):
    """One band of a colour between two of gold round each sleeve, above the cuff."""
    sleeve = m.part('sleeve'); old = sleeve.paint
    def paint(c): old(c); on = band(a - .12, b + .12, c.y, .015); c.H *= 1 - .7 * on; c.lay(on, gold, .7, .03); c.lay(band(a, b, c.y, .015), colour, .8)
    sleeve.paint = paint
def strap(m, name, points, width, colour, thick=.07, both=False):
    """A strap that lies on the trunk, also over the shoulders: points (x, y, z) near which it goes."""
    P = np.array([m.body.near(V(*q)) for q in points]); p, n = P[:, 0], unit(P[:, 1]); t = unit(np.gradient(p, axis=0)); w = np.cross(n, t) * width / 2
    m.add(name, np.array([[q - v - k * .04, q - v + k * thick, q + k * (thick + .03), q + v + k * thick, q + v - k * .04] for q, v, k in zip(p, w, n)]), W_TRUNK, lambda c: (c.lay(c.all, colour), seam(c, np.abs(c.t - c.p.lv / 2) - width * .36, .025)), loop=False, fine=.9, inside=(0, 0, 10.5), both=both)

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

# ---------------------------------------------------------------- the gun of many barrels
STEEL, HOUSING = rgb(168, 174, 178), rgb(28, 66, 66)
def minigun(m, axis=.06, ring_=.48, thin=.175, end=6.1):
    """Six barrels in a bundle before a round housing with a motor on it; a grip behind for the right hand, a handle above for the left one. Fired from the hip."""
    W = solid('weapon'); on = lambda name, net, paint, **k: m.add(name, net, W, paint, space='weapon', **k); seat('muzzle', 'weapon', (end, 0, axis)); seat('load', 'weapon', (1.2, -.5, axis - .4)); mid = (0, 0, axis)
    def steel(k=1.): return lambda c: (c.lay(c.all, STEEL * k, .6), light(c, .18))
    def body(c): c.lay(c.all, HOUSING, .7); light(c, .2); [c.lay(band(x - .07, x + .07, c.a, .02), HOUSING * .78, rise=.03) for x in (1.02, 2.02)]
    on('housing', turned([(.62, 0), (.62, .50), (.72, .68), (1.5, .74), (2.28, .74), (2.42, .71), (2.46, .30)], 10, mid), body, flat=2)
    on('motor', turned([(.50, 0), (.50, .20), (.58, .27), (1.55, .27), (1.62, .18), (1.62, 0)], 8, (0, .42, axis + .68)), lambda c: (c.lay(c.all, HOUSING * .82, .7), light(c, .2)), flat=2, fine=.8)
    for i in range(6):
        t = math.radians(30 + 60 * i); c0 = (0, ring_ * math.cos(t), axis + ring_ * math.sin(t))
        def barrel(c): c.lay(c.all, STEEL, .55); light(c, .2); c.lay((c.u > c.row(2) + .002) * 1., rgb(48, 50, 50), .8)
        on(f'barrel{i}', turned([(2.30, thin), (end, thin), (end, thin * .62), (end - .3, 0)], 6, c0), barrel, flat=3, **(dict(like='barrel0') if i else {}))
    def core(c): c.lay(c.all, rgb(34, 38, 40), .8)
    on('core', turned([(2.3, .30), (end - .25, .30), (end - .25, 0)], 6, mid), core, fine=.5)
    def clamp(c): c.lay(c.all, rgb(50, 56, 60), .6); light(c, .16)
    for i, (x, r) in enumerate(((3.55, .73), (end - .42, .73))): on(f'clamp{i}', turned([(x - .13, ring_ - .1), (x - .13, r), (x + .13, r), (x + .13, ring_ - .1)], 10, mid), clamp, flat=3, fine=.8, **(dict(like='clamp0') if i else {}))
    dark = plain(rgb(36, 40, 40), .8)
    on('spade', pipe([(.80, 0, axis + .42), (.25, 0, .66), (.03, 0, .50), (0, 0, .2), (-.03, 0, -.2), (0, 0, -.50), (.25, 0, -.62), (.80, 0, axis - .42)], [(.11, .10)] * 2 + [(.12, .15)] * 4 + [(.11, .10)] * 2, 6, up=(0, 1, 0), close=(False, False)), dark, fine=.7)
    on('handle', pipe([(1.05, .12, axis + .60), (1.12, .15, .98), (1.35, .15, 1.06), (2.05, .15, 1.06), (2.28, .15, .98), (2.35, .12, axis + .55)], [.085, .10, .115, .115, .10, .085], 6, up=(0, 1, 0), close=(False, False)), dark, fine=.7)
    on('feeder', block([.95, 1.85], -.92, -.40, axis - .62, axis + .10, .09), lambda c: (c.lay(c.all, HOUSING * .9, .7), light(c, .16)), flat=3, fine=.8)
def drum(m, z=10.05, r=1.22, d=1.15, x=-1.16):
    """A round drum for the belt, flat on his back, on a frame; its lid bolted on."""
    B = solid('pack'); C = m.look.get('drum', rgb(104, 110, 84))
    def paint(c):
        c.lay(c.all, C, .75); q = np.hypot(c.y, c.z - z); back = c.x < x - d + .12; c.lay(back * band(r * .80, r * .90, q, .02), C * .84, rise=-.03); c.lay(back * (1 - step(.30, .34, q)), C * .82, rise=.04)
        [c.lay(back * (1 - step(.07, .10, np.hypot(c.y - r * .62 * math.cos(a), c.z - z - r * .62 * math.sin(a)))), C * 1.25, rise=.03) for a in np.radians(range(30, 390, 60))]; c.lay((1 - back) * band(x - .80 * d, x - .24 * d, c.x, .02), ARMY, .9, .02, team=True)
    m.add('drum', turned([(x + .02, 0), (x + .02, r * .9), (x - .10, r), (x - d + .14, r), (x - d, r * .88), (x - d - .04, r * .36), (x - d - .05, 0)], 16, (0, 0, z)), B, paint, flat=2.5)
def blanket(m, p, half=1.42, r=.42, army=True):
    """A rolled blanket across his back."""
    p = V(*p); L = m.look
    def paint(c): c.lay(c.all, ARMY if army else L['cloth'][1], .9, team=army); [c.lay(band(q - .09, q + .09, c.y, .015), L['web'], rise=.04) for q in (-.62, .62)]; a = np.hypot(c.x - p[0], c.z - p[2]); c.H += .016 * np.sin(a * 30 + np.arctan2(c.z - p[2], c.x - p[0])) * (np.abs(c.y) > half - .01); drape(c, .03, 1.2, (1, .6, 1), 16)
    m.add('blanket', pipe([tuple(p + V(0, y * half, -.06 * y * y * half)) for y in (-1, -.45, .45, 1)], [r * .95, r, r, r * .95], 10, close=(True, True)), solid('pack'), paint, flat=2)

# ---------------------------------------------------------------- the hacker's things
def open_jacket(m, yoke, below):
    """A short jacket that stands open over a shirt in the army's colour. yoke: the bright colour of shoulders and collar; below: of his trousers, which one sees between the legs."""
    C = m.look['cloth']
    def front(c):
        bright = step(10.55, 10.95, c.z - .35 * np.cos(c.v * 4 * np.pi)); c.col = mix(c.col, yoke, bright); seam(c, np.where(c.u < c.row(13), c.z - .35 * np.cos(c.v * 4 * np.pi) - 10.6, 9), .04, .03, .14)
        half = .46 + .30 * step(9.2, 11.2, c.z); on = (c.x > 0) * (c.u > c.row(7)) * (1 - step(-.03, .03, np.abs(c.y) - half)); c.H *= 1 - .4 * on; c.lay(on, ARMY, .9, -.05, team=True); seam(c, np.where(on > .5, c.y, 9), .03); seam(c, np.where((c.x > 0) & (c.u > c.row(7)), np.abs(c.y) - half - .10, 9), .03)
        d = np.maximum(np.abs(np.abs(c.y) - 1.16) - .22, np.abs(c.z - 10.0) - .28); c.lay((c.x > 0) * (1 - step(-.02, .02, d)), C[0] * .86, rise=.03); c.lay(c.rows(0, 3, .01), below)
    m.trunk(vest=False, over=front)
def yoke(m, colour, until=1.75):
    """The top of the sleeves has the colour of the shoulders."""
    sleeve = m.part('sleeve'); old = sleeve.paint
    def paint(c): old(c); c.lay(1 - step(until - .03, until + .03, c.y), colour); c.lay(step(3.44, 3.50, c.y), colour * .8)
    sleeve.paint = paint
def jersey(m, colour, start=3.4):
    """The long sleeves of a woollen shirt below the short ones of a jacket, with a cuff that lies over the glove."""
    R = [(start, .42), (3.95, .44), (4.35, .46), (4.85, .45), (5.25, .41), (5.50, .38), (5.53, .43), (5.98, .42), (6.03, .36), (5.9, .30)]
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
    S = m.look['skin']; wrists(m)
    for name, a in (('palm', 7.10), ('index', 7.16), ('thumb', 6.72)):
        p = m.part(name); old = p.paint
        def paint(c, old=old, a=a): old(c); on = step(a - .02, a + .02, c.y); c.col = mix(c.col, mix(np.broadcast_to(S, c.P.shape), S * .9, step(.3, .8, -c.LN[..., 2])), on); c.H -= .03 * on; c.open = .15
        p.paint = paint
def woolly(m, colour, name='woolly'):
    """A knitted cap drawn close over the ears and down to the neck, its rim rolled up, its end hanging back a little: no helmet has that."""
    a = np.array(m.DOME); cs = np.cos(np.radians(a)); R = []
    for z, k, back in [(13.30, .92, 0), (13.24, 1.02, 0), (13.28, 1.08, 0), (13.46, 1.10, 0), (13.62, 1.08, 0), (13.66, 1.00, 0), (13.95, 1.00, .02), (14.30, .92, .09), (14.60, .74, .25), (14.80, .48, .40), (14.88, .22, .50), (14.89, 0, .54)]:
        P = ring((-.05 - back, 0, 0), .95 * k, .97 * k, .82 * k, .82 * k, 2.1, m.DOME); P[:, 2] = z + (.24 * np.clip(cs, 0, 1) ** 2 - .46 * np.clip(-cs, 0, 1)) * step(14.1, 13.6, z) + .10 * cs * k * (z > 13.9); R.append(P)
    def paint(c):
        rim = 1 - step(c.row(5) - .006, c.row(5) + .006, c.u); c.lay(c.all, colour, .95); c.col = c.col * (1 - .34 * rim - .22 * (1 - rim) * step(.35, -.5, c.LN[..., 2]))[..., None]; rib = np.sin(c.v * 2 * np.pi * 20); c.H += .022 * rib * rim; c.H += .008 * rib * (1 - rim) * (1 - step(c.row(6), c.row(8), c.u)); drape(c, .03, 1.1, (1, 1, 1), 9); c.col = c.col * (1 - .26 * band(c.row(5) - .012, c.row(5) + .02, c.u, .012))[..., None]; light(c, .16)
    m.add(name, np.array(R), HEAD, paint, fine=1.25)
def round_glasses(m, name='glasses', frame=rgb(52, 52, 56), lens=(rgb(150, 176, 172), rgb(206, 224, 216))):
    """Two round glasses in a thin frame, with the light of a screen in them."""
    y, z, x, r = .325, 13.31, .80, .245
    def paint(c):
        c.lay(c.all, frame, .6); q = np.hypot(c.b - y, c.c - z) / r; on = (c.u > c.row(3) - .01) * (1 - step(.88, .96, q)); c.lay(on, mix(np.broadcast_to(lens[0], c.P.shape), lens[1], step(-.9, .9, (c.c - z) / r + .4 * (c.b - y) / r)), .15); c.glow += (on * (1 - step(.16, .34, np.hypot(c.b - y + .09, c.c - z - .09) / r)) * .2)[..., None] * V(1, 1, 1)
    m.add(name, turned([(-.10, r * .96), (.04, r * 1.08), (.07, r * .96), (.05, r * .88), (.065, 0)], 10, (x, y, z), about('z', 9)), HEAD, paint, flat=2, both=True, fine=1.6)
    wire = lambda n, P, k, **q: m.add(f'{name}-{n}', pipe(P, [k] * len(P), 4, close=(False, False), turn=45), HEAD, plain(frame, .6), fine=.6, **q)
    wire('bridge', [(.86, .12, z + .05), (.90, 0, z + .09), (.86, -.12, z + .05)], .032); wire('side', [(.80, .60, z + .06), (.50, .80, z + .06), (-.05, .86, z + .05)], .035, both=True)
def radio(m, w=2.45, h=3.0, d=1.15, z=10.3, colour=rgb(34, 36, 38), high=17.9, army=False):
    """A large black pack, its lid held by two straps in the army's colour, a small panel at its side and a tall brown aerial with a foot of rubber. army: the whole lid has the army's colour."""
    B = solid('pack'); x = -1.16; C = colour
    def body(c):
        c.lay(c.all, C); drape(c, .04, 1., (1, 1, .6), 12); [c.lay(band(q - .16, q + .16, c.y, .015) * (c.x < x - .3 * d), ARMY, .9, .035, team=True) for q in (-.62, .62)]; seam(c, np.where(c.x < x - .5 * d, np.maximum(np.abs(c.y) - w * .40, np.abs(c.z - z) - h * .42), 9), .03, .03)
        on = (c.x < x - .5 * d) * (1 - step(-.03, .03, np.maximum(np.abs(c.y) - .40, np.abs(c.z - z + .62) - .42))); c.lay(on, C * 1.12, rise=.05)
    m.add('pack', pillow((x, 0, z), (0, -1, 0), (0, 0, 1), (-1, 0, 0), w, h, d, .22, rows=2, cols=2, sink=0, bulge=.14, wall=.72), B, body, loop=False, flat=1.6); m.back('pack-back', (x - .02, 0, z), (0, -1, 0), (0, 0, 1), w * .97, h * .97, C, B)
    t = z + h / 2; P = [(x + .02, t - .30), (x - .10, t + .06), (x - .66 * d, t + .12), (x - d - .06, t - .06), (x - d - .16, t - .40), (x - d - .14, t - .78)]; n = unit(np.array([(.2, 1), (0, 1), (-.2, 1), (-1, .8), (-1, 0), (-1, 0)], float))
    def lid(c): c.lay(c.all, ARMY if army else C * 1.10, .9, team=army); drape(c, .02, 1., (1, 1, 1), 14); [c.lay(band(q - .16, q + .16, c.y, .015), C * 1.3 if army else ARMY, .9, .03, team=not army) for q in (-.62, .62)]; seam(c, edge_of(c) - .10, .03)
    m.add('lid', np.array([[(px - nx * e, y * w / 2, pz - nz * e) for y, e in ((-1.03, .26), (-.97, .05), (0, 0), (.97, .05), (1.03, .26))] for (px, pz), (nx, nz) in zip(P, n)]), B, lid, loop=False, flat=1.6, inside=(x, 0, z))
    def box(c): c.lay(c.all, rgb(112, 118, 112), .7); light(c, .1); on = step(.9, .99, -c.LN[..., 1]); [c.lay(on * (1 - step(.055, .085, np.hypot(c.a - x + .5 * d - u, c.c - z - .5))), k, .5, .02) for u, k in ((-.2, rgb(150, 190, 110)), (0, rgb(206, 170, 90)), (.2, rgb(60, 62, 62)))]; c.lay(on * band(z - .28, z + .22, c.c, .02) * band(x - .82 * d, x - .18 * d, c.a, .02) * (np.sin(c.c * 50) > 0), rgb(84, 90, 86), rise=-.02)
    m.add('panel', block([x - .92 * d, x - .08 * d], -w / 2 - .20, -w / 2 + .1, z - .5, z + .8, .07), B, box, flat=3, fine=.9)
    ax, ay = x - .42 * d, w / 2 - .22
    def rod(c): c.lay(c.all, rgb(88, 58, 32), .7); c.lay(1 - step(t + 1.15, t + 1.2, c.z), rgb(40, 42, 42), .9); light(c, .15)
    m.add('aerial', pipe([(ax, ay, t - .2), (ax, ay, t + .5), (ax - .02, ay + .01, t + 1.15), (ax - .03, ay + .02, t + 1.25), (ax - .12, ay + .05, (t + high) / 2 + .6), (ax - .30, ay + .10, high)], [.28, .28, .24, .19, .17, .14], 5), B, rod, fine=.45)
def case(m, colour, half=3.0, top=-.34, low=-3.75):
    """A large flat case. Its lid turns about z -2.9 (moves.py), and what lies below that is one piece with the half on the ground, as with the first computers that one could carry. Open it has keys, and in the lid a picture in green."""
    edge = colour * .42; W, T = solid('weapon'), solid('load'); hinge = -2.9; seat('load', 'weapon', (0, 0, hinge)); seat('muzzle', 'weapon', (half, 0, -1.6)); high = top - hinge
    def shell(c):          # light in the middle, dark towards the edges
        a, b = c.L[..., 2].min(), c.L[..., 2].max(); d = np.minimum(half - np.abs(c.a), np.minimum(c.c - a, b - c.c)); d = np.where(np.abs(c.LN[..., 1]) > .6, d, 0); c.lay(c.all, edge, .6); c.col = mix(c.col, colour, step(.05, .9, d)); light(c, .2)
        for x in (-half * .66, half * .66): c.lay(band(x - .10, x + .10, c.a, .02), edge * .9, rise=.03)
    x = [-half, -half * .6, half * .6, half]; on = lambda name, net, B, paint, space='weapon', **k: m.add(name, net, B, paint, space=space, **k)
    on('case', block(x, -.46, 0, hinge, top, .10), W, shell, flat=3); on('case-lid', block(x, 0, .50, 0, high, .10), T, shell, 'load', flat=3); on('case-back', block(x, -.46, .50, low, hinge, .12), W, shell, flat=3)
    on('case-handle', pipe([(-.66, 0, top - .06), (-.64, 0, -.10), (-.42, 0, 0), (.42, 0, 0), (.64, 0, -.10), (.66, 0, top - .06)], [(.10, .08), (.11, .10), (.12, .10), (.12, .10), (.11, .10), (.10, .08)], 6, up=(0, 1, 0), close=(False, False)), W, plain(edge * .6), fine=.7)
    def keys(c):          # rows of keys on a raised board, as high as his fingers
        c.lay(c.all, rgb(44, 50, 50), .8); c.open = .3; z = (c.c - hinge) / high; up = step(.5, .9, c.LN[..., 1]); k_ = up * band(.10, .90, z, .004) * (np.abs(c.a) < half - .62); u, v = (c.a * 2.5 + .5 * np.floor(z * 7.5)) % 1, (z * 7.5) % 1; c.lay(k_ * (1 - step(.30, .42, np.abs(u - .5))) * (1 - step(.28, .40, np.abs(v - .5))), rgb(186, 192, 178), .8, .03)
    on('keys', block([-half + .34, 0, half - .34], -.06, .27, hinge + .14, top - .12, .10), W, keys, flat=3, fine=.9)
    def picture(c):          # lines of light, as of a list that runs, and a map
        d = np.maximum(np.abs(c.a) - half + .34, np.abs(c.c - high / 2) - high / 2 + .30); c.lay(c.all, rgb(36, 42, 42), .8); on = 1 - step(-.03, .03, d); c.lay(on, rgb(26, 92, 44), .2); c.open = .9; row = np.floor(c.c * 4.4); long = .55 + .45 * np.sin(row * 2.7) * np.cos(row * 1.3); lines = (np.abs((c.c * 4.4) % 1 - .5) < .22) * (c.a > .4) * (c.a < .4 + 1.9 * long); spot = 1 - step(.10, .18, np.abs(np.hypot((c.a + 1.15) / .95, (c.c - high / 2) / .78) - .72 - .1 * np.sin(np.arctan2(c.c - high / 2, c.a + 1.15) * 3)))
        c.glow += (on * (.16 + .62 * lines + .55 * spot * (c.a < .1)))[..., None] * V(.45, 1, .5)
    m.add('picture', np.array([[(q, -.012, z) for q in (-half + .14, 0, half - .14)] for z in (.14, high - .14)]), T, picture, loop=False, space='load', fine=1., inside=(0, 1, 1.3))

# ---------------------------------------------------------------- the officer's things
def over_legs(m, carry, net, when, near=.12, turns=10):
    """A skirt that goes over both legs as cloth does, in every movement. net: how it is cut, rings from the belt down. Back come the same rings as they lie in the file, and the weights.
    For each movement in `when` (name, time, how much it counts) it is laid round the legs as he then has them, and no narrower below than above, since it hangs; then each corner gets that share of hips, thighs and shins which comes nearest to all of them."""
    B = 'hips', 'leg_l', 'leg_r', 'shin_l', 'shin_r'; n, k = net.shape[:2]; legs = m.leg.at(np.linspace(0, 1, 40), np.linspace(0, 1, 12, endpoint=False)).reshape(-1, 3); W = m.leg.bones(legs)
    way = np.radians(np.arange(0, 360, 7.5)); way = np.stack([np.cos(way), np.sin(way)]); long = np.linalg.norm(np.diff(net, axis=0), axis=-1); D, want = [], []
    for what, t, _ in when:
        P = act(carry, what, t); up = REST['hips'] @ inv(P['hips']); M = {b: up @ P[b] @ inv(REST[b]) for b in P}; C = net.copy()          # seen from his hips
        over = np.concatenate([sum(np.asarray(w)[:, None] * move(M[b.replace('_l', s)], legs * V(1, k_, 1)) for b, w in W.items()) for s, k_ in (('_l', 1), ('_r', -1))])
        for i in range(1, n):
            low = over[over[:, 2] > net[i, 0, 2] - .15][:, :2]; far = np.maximum((net[i, :, :2] @ way).max(0), (low @ way).max(0) + near); mid = V((far[0] - far[24]) / 2, 0); d = unit(net[i, :, :2] - V(net[i, :, 0].mean(), 0)); c = d @ way
            C[i, :, :2] = mid + d * np.where(c > .05, (far - mid @ way) / np.maximum(c, .05), 99).min(1)[:, None]
            out = np.linalg.norm((C[i] - C[i - 1])[:, :2], axis=1); C[i, :, 2] = C[i - 1, :, 2] - np.sqrt(np.maximum(long[i - 1] ** 2 - out ** 2, (.5 * long[i - 1]) ** 2))          # as long as it is cut: what goes out reaches less far down
        D.append([M[b] for b in B]); want.append(C)
    D, want, much = np.array(D), np.array(want), np.array([w[2] for w in when], float)[:, None, None] * np.ones((1, n, k)); rest = net.copy(); share = np.zeros((n, k, 5)); share[..., 0] = 1; out = want - want.mean(2, keepdims=True); out = unit(out * V(1, 1, 0) + V(0, 0, 1e-6))
    def best(A, T):
        """Shares of which none is below nothing and that are one together."""
        on = list(range(5))
        while True:
            q = A[:, on]; e = np.ones((len(on), 1)); w = np.linalg.solve(np.block([[q.T @ q + 1e-3 * np.eye(len(on)), e], [e.T, np.zeros((1, 1))]]), np.r_[q.T @ T, 1])[:-1]
            if w.min() >= 0: out = np.zeros(5); out[on] = w; return out
            on.pop(int(w.argmin()))
    for _ in range(turns):
        lie = np.einsum('ijb,pbxy,ijy->pijx', share, D[..., :3, :], np.concatenate([rest, np.ones((n, k, 1))], -1)); c = np.sqrt(much * (1 + 16 * (((want - lie) * out).sum(-1) > 0)))[..., None]          # worse than a coat that is too wide is a leg that comes through
        for i, j in np.ndindex(n - 1, k): i += 1; share[i, j] = best((D[..., :3, :] @ np.r_[rest[i, j], 1] * c[:, i, j, None]).transpose(0, 2, 1).reshape(-1, 5), (want[:, i, j] * c[:, i, j]).ravel())
        q = np.concatenate([share, share[-1:]]); share[1:] = (q[1:-1] * 2 + np.roll(q, 1, 1)[1:-1] + np.roll(q, -1, 1)[1:-1] + .5 * q[:-2] + .5 * q[2:]) / 5          # neighbours go alike
        for i, j in np.ndindex(n - 1, k): i += 1; L = np.tensordot(share[i, j], D, (0, 1)); rest[i, j] = np.linalg.lstsq(np.concatenate([(L[:, :3, :3] * c[:, i, j, None]).reshape(-1, 3), .1 * np.eye(3)]), np.r_[((want[:, i, j] - L[:, :3, 3]) * c[:, i, j]).ravel(), .1 * net[i, j]], rcond=None)[0]
    at, s = rest.reshape(-1, 3), share.reshape(-1, 5); w = lambda P: dict(zip(B, s[((at[None] - P[:, None]) ** 2).sum(-1).argmin(1)].T)); return rest, w
HANGS = [('stand', 0, 30), ('aim', 0, 12), *(('walk', 1.1 * i / 8, 1.8) for i in range(8)), *(('run', .7333 * i / 8, 1.1) for i in range(8)), ('die_back', 1.2, .5), ('die_back', 2.3, .8), ('die_front', 1.3, .5), ('die_front', 2.6, .8), ('hang', 0, .6), ('free_fall', 0, .5), ('free_fall', .6, .5)]
def greatcoat(m, carry, colour, to=3.3, flare=1.06):
    """A long coat below the belt, buttoned to the knees: a bell over both legs, also when he runs."""
    a = np.array(round_(16)); n = 8; top = 8.72; cs = np.cos(np.radians(a)); R = []
    for i in range(n + 1):
        u = i / n; f = 1 + (flare - 1) * u; P = ring((0, 0, top + (to - top) * u), (1.04 + .10 * u) * f, (1.14 + .12 * u) * f, (1.54 + .08 * step(0, .25, u)) * f, (1.54 + .08 * step(0, .25, u)) * f, 2.3, a); P[:, :2] *= (1 + .03 * u * np.cos(np.radians(a) * 8 + .4))[:, None]; R.append(P)
    for row in m.leg.net: q = row.mean(0); row[:] = q + (row - q) * (1 - .42 * band(to + .1, 7.4, q[2], .5))          # nobody sees how thin his legs are below it
    for row in m.body.net: row[:, :2] *= .88 if row[0, 2] < 8.4 else 1
    net, w = over_legs(m, carry, np.array(R), HANGS)
    def paint(c):          # darker towards the hem
        c.lay(c.all, camo(c, *colour, seed=17, k=.5)); c.col = c.col * (1 - .50 * step(7.6, 3.6, c.z))[..., None]; t = c.v * 2 * np.pi; down = step(0, .5, c.u); c.H += .05 * down * np.sin(t * 8 + .4 + .5 * np.sin(c.s * 1.3)); drape(c, .04); [folds(c, c.p.lu * q, .9, 5, .05, .16, .5, (-4, -2.2), seed=s) for q, s in ((.35, 2), (.65, 3))]; seam(c, np.where(c.x > 0, c.y + .34, 9), .05, .05, .22); seam(c, np.where((c.x < 0) & (c.z < 6.6), c.y, 9), .05, .04, .16); seam(c, (c.u - c.row(n)) * c.p.lu + .22, .03)
    net = np.concatenate([net, net[-1:] * V(.95, .95, 1) + V(0, 0, .05)]); return m.add('coat', net, w, paint, fine=.9)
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
    S = np.array([(-.10, .78, 12.19), (-.09, 1.06, 12.15), (-.08, 1.34, 12.08), (-.08, 1.58, 11.98)]); o = unit(S - V(-.09, 1.2, 10.4)); w = V(.30, 0, 0)
    def paint(c): c.lay(c.all, colour); d = np.minimum(c.t, c.p.lv - c.t); c.lay(1 - step(.09, .12, d), gold, .6); c.lay(1 - step(.06, .09, np.hypot(c.y - 1.05, c.x + .09)), gold, .5, .04)
    m.add('boards', np.array([[p - w - n * .12, p - w + n * .03, p + n * .07, p + w + n * .03, p + w - n * .12] for p, n in zip(S, o)]), lambda P: {'chest': .5 * np.ones(len(P)), 'shoulder_l': .5 * np.ones(len(P))}, paint, loop=False, both=True, fine=1.1)
def fur_cap(m, fur=rgb(38, 32, 30), cloth=rgb(27, 27, 28), name='fur', star=True):
    """A cap of dark fur: a low crown of cloth, and round it a thick rim of fur, turned up before the brow, with flaps that stand off over ears and neck."""
    a = np.array(m.DOME); cs, sn = np.cos(np.radians(a)), np.abs(np.sin(np.radians(a))); side = step(.55, .85, sn) * (cs > -.5) * step(.75, .25, cs); low = 13.52 + .10 * np.clip(cs, 0, 1) - 1.02 * side - .88 * step(-.2, -.6, cs); g = np.random.default_rng(4); R = []
    for i, (t, k) in enumerate([(.05, .90), (-.03, 1.06), (.05, 1.19), (.28, 1.24), (.50, 1.25), (.74, 1.24), (.88, 1.16), (.84, 1.02)]):
        tuft = g.uniform(-.035, .035, len(a) - 1); tuft = np.r_[tuft, tuft[:1]] if abs(a[0]) == abs(a[-1]) else g.uniform(-.035, .035, len(a)); q = k * (1 + tuft * (0 < i < 6)) + .09 * side * max(0, 1 - abs(t - .1) / .4)
        P = ring((-.05, 0, 0), 1.02, 1.04, .90, .90, 2.1, m.DOME) * V(1, 1, 0); P = V(-.05, 0, 0) + (P - V(-.05, 0, 0)) * q[:, None]; P[:, 2] = low + (14.62 - low) * t + tuft * .8 * (0 < i < 7); R.append(P)
    for z, k in [(14.52, .98), (14.70, .86), (14.82, .50), (14.85, 0)]: R.append(ring((-.05, 0, z), 1.02 * k, 1.04 * k, .90 * k, .90 * k, 2.1, m.DOME))
    def paint(c):
        on = 1 - step(c.row(7) - .01, c.row(7) + .01, c.u); n = cloud(c.P * V(1, 1, .45), 2.2, 11, 2); f = cloud(c.P * V(1, 1, .5), 6., 5, 1); c.lay(c.all, fur, .95); c.col = c.col * (.70 + .50 * n + .22 * (f - .5))[..., None]; c.H += .12 * (n - .5) + .05 * (f - .5); c.H *= on; c.lay(1 - on, cloth, .9)
        if star: the_star(c, 13.95, .17)
    m.add(name, np.array(R), HEAD, paint, fine=1.3)
def pistol(m):
    """A heavy service pistol, a third larger than life, so that one sees it from above; its magazine is the `load`."""
    metal = gunmetal(m); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (1.95, 0, .52)); seat('load', 'weapon', (0, 0, -.3))
    on('slide', block([-.60, .5, 1.85], -.16, .16, .28, .72, .06), metal, flat=3); on('bore', turned([(1.80, .10), (1.95, .10), (1.94, .05), (1.88, 0)], 6, (0, 0, .53)), metal, fine=.7)
    on('grip', pipe([(.06, 0, .36), (0, 0, .05), (-.08, 0, -.28), (-.14, 0, -.58)], [(.13, .24), (.12, .21), (.12, .21), (.14, .24)], 8, up=(0, 1, 0)), plain(m.look['gun'] * .8, .8), fine=.8); on('guard', pipe([(.24, 0, .30), (.28, 0, .06), (.50, 0, .04), (.58, 0, .30)], [.04] * 4, 4, up=(0, 1, 0), close=(False, False)), metal, fine=.4)
    m.add('magazine', block([-.14, .14], -.07, .07, -.24, .24, .03), solid('load'), metal, space='load', flat=3, fine=.6)
