# What the people of a crowd wear and hold who have run together in the street: shirts that hang over the trousers, old pistols, a stone, a bottle with a rag in it. And lighter(), which leaves out of the mesh of a finished man what nobody would miss.
import copy
from gla_street_parts import *
from weapons import kalashnikov
from women_parts import goes_with, SEEN, FOLLOWS
import women_parts
from suits_parts import face as no_ridge
import stage

# what shirts and skirt are fitted to: all that everybody does, and the wide stance, the crouch and the step of who throws (moves_mob.py)
RAGING = SEEN + [*(('stand', t, 1) for t in (.64, 1.34, 3.)), *(('stand_2', t, 1) for t in (.5, 3.5)), *(('stand_3', t, 1) for t in (1.5, 4.3)), ('aim', 0, 3), *(('ready', t, 1) for t in (.3, .55, .8)), *(('strike', t, 1) for t in (.1, .3, .5, .8, 1.1, 1.5))]

HUNG = {}
def hung(net, *a, **k):
    """women_parts.hung, which takes long: the same cloth hangs the same a second time, to the last bit, so that two paints of it are one shape in the file."""
    key = net.tobytes(), repr((a, sorted(k.items())))
    if key not in HUNG: HUNG[key] = women_parts.hung(net, *a, **k)
    return HUNG[key].copy()

# ---------------------------------------------------------------- fewer triangles
def fewer(p, rows, cols):
    """The mesh of a part takes only these rows and columns of its net. Its surface, and with it paint and picture, stays whole."""
    whole = copy.copy(p); p.net, p.ku, p.kv, p.at, old = p.net[np.ix_(rows, cols)], p.ku[rows], p.kv[cols], whole.at, p.paint
    def paint(c): c.p = whole; whole.mesh = p; old(c); c.p = p
    p.paint = paint
def on_faces(c):
    """Where each point of the picture lies on the faces of the finished mesh and not on the round surface behind them: an edge that is measured here runs straight, where else it goes in steps."""
    p = getattr(c.p, 'mesh', c.p); net, kv = p.net, p.kv; v = c.v[0] % 1. if p.loop else c.v[0]
    if p.loop: net, kv = np.concatenate([net, net[:, :1]], 1), np.r_[kv, 1.]
    R = np.stack([[np.interp(v, kv, r[:, k]) for r in net] for k in range(3)], -1); i = np.clip(np.searchsorted(p.ku, c.u[:, 0], 'right') - 1, 0, len(p.ku) - 2); t = ((c.u[:, 0] - p.ku[i]) / (p.ku[i + 1] - p.ku[i]))[:, None, None]; return np.moveaxis(R[i] * (1 - t) + R[i + 1] * t, -1, 0)
def lighter(m, carries, most, acts=(('stand', 0), ('run', .1), ('run', .46), ('cheer', .6), ('die_back', 9), ('die_spin', 9)), dear=1.6, keep={}):
    """Leaves out rows and columns of his nets, always the one that changes him least, until he has `most` triangles with one choice of each. What counts is how far the surface moves by it, in any of `acts` (name, time); on the head `dear` times as much, and on the parts named in `keep` so much as it says. Elbows and knees keep their rows by it. To be called when all his parts are there."""
    moves = stage.Moves(os.path.join(HERE, '../../../models/men/movements.glb')); poses = [moves.pose(f'{carries}/{a}', t) for a, t in acts]; D = [{n: P[n] @ inv(REST[n]) for n in NAMES} for P in poses]; todo = []
    for p in m.parts:
        net, rest = p.net, p.places[0][1]; W = p.bones(net.reshape(-1, 3)); Q = [net]
        if not p.space:
            G = move(rest, net.reshape(-1, 3)); Q += [sum(np.reshape(w, (-1, 1)) * move(d[k], G) for k, w in W.items()).reshape(net.shape) for d in D]
        on = float(np.mean(np.broadcast_to(W.get('head', 0.), len(net.reshape(-1, 3))))); r, c = net.shape[:2]
        todo.append(dict(p=p, Q=np.array(Q), rows=list(range(r)), cols=list(range(c)), dear=(1 + (dear - 1) * on) * keep.get(p.name, 1.), poles=[np.ptp(net[i], axis=0).max() < 1e-6 for i in range(r)], counts=p.only is None or p.only.endswith(':1')))
    def off(q, rows, cols):
        """How far the surface between these rows and columns lies from the whole one, at most."""
        p, Q = q['p'], q['Q']; u, v = p.ku, p.kv; kc = v[cols]; A = Q[:, rows][:, :, cols]
        if p.loop: kc = np.r_[kc, 1.]; A = np.concatenate([A, A[:, :, :1]], 2)
        j = np.clip(np.searchsorted(kc, v, 'right') - 1, 0, len(kc) - 2); t = ((v - kc[j]) / (kc[j + 1] - kc[j]))[:, None]; A = A[:, :, j] * (1 - t) + A[:, :, j + 1] * t
        ku = u[rows]; i = np.clip(np.searchsorted(ku, u, 'right') - 1, 0, len(ku) - 2); s = ((u - ku[i]) / (ku[i + 1] - ku[i]))[:, None, None]; return float(np.linalg.norm(A[:, i] * (1 - s) + A[:, i + 1] * s - Q, axis=-1).max()) * q['dear']
    def size(q, rows, cols): p = q['p']; n = len(cols) - (not p.loop); return n * (2 * (len(rows) - 1) - sum(q['poles'][i] for i in (rows[0], rows[-1]))) * len(p.places)
    def best(q):
        """The row or column of this part that one would miss least, for what it saves."""
        r, c, loop = q['rows'], q['cols'], q['p'].loop; now = size(q, r, c); ways = [([x for x in r if x != i], c) for i in r[1:-1]] + ([(r, [x for x in c if x != i]) for i in (c[1:] if loop else c[1:-1])] if len(c) > (4 if loop else 2) else [])
        q['next'] = min(((off(q, *w) / (now - size(q, *w)) ** .5, n, w) for n, w in enumerate(ways)), default=None)
    for q in todo: best(q)
    while sum(size(q, q['rows'], q['cols']) for q in todo if q['counts']) > most:
        q = min((q for q in todo if q['next']), key=lambda q: q['next'][0]); q['rows'], q['cols'] = q['next'][2]; best(q)
    for q in todo:
        if len(q['rows']) < q['p'].net.shape[0] or len(q['cols']) < q['p'].net.shape[1]: fewer(q['p'], q['rows'], q['cols'])

# ---------------------------------------------------------------- clothes
def W_TOP(P):
    """As the trunk, and its shoulders with the arms."""
    top = .8 * step(.7, 1.5, np.abs(Y(P))) * step(10.2, 11.3, Z(P)); w = {b: x * (1 - top) for b, x in W_SPINE(P).items()}; w['shoulder_l'] = top * (Y(P) > 0); w['shoulder_r'] = top * (Y(P) <= 0); return w
def W_SHIRT(P):
    """Above the waist as the trunk; what hangs below it goes wholly with the thigh on its side, so that none comes through, and below the knee with the shin."""
    d = step(8.7, 6.9, Z(P)); s = step(-.24, .24, Y(P)); k = d * step(4.9, 3.3, Z(P)); return {b: x * (1 - d) for b, x in W_TOP(P).items()} | dict(leg_l=(d - k) * s, leg_r=(d - k) * (1 - s), shin_l=k * s, shin_r=k * (1 - s))
def shirt(m, to=4.7, tails=0., lean=1., belly=0., stout=0., broad=1., flare=1.12, collar=.22, colour=None, over=None, open_=0., buttons=True, fold=0., name='trunk'):
    """A shirt or a long tunic in one skin from its hem over the shoulders to the neck, which hangs down over the trousers; a long one falls between his legs when he steps wide or lies. to: how low; tails: how much higher its hem is at the sides. belly: how far his stands out, stout: how much wider than his hips he is there.
    broad: his shoulders. collar: how high it stands; without one the skin goes on into his neck. open_: how deep it is unbuttoned. fold: how deep the cloth falls in between his legs before him, so that it sinks between them when he lies. over: more paint."""
    C = m.look['cloth'] if colour is None else colour; B = lambda z: math.exp(-((z - 8.55) / 1.05) ** 2); S = lambda z: stout * math.exp(-((z - 8.35) / (1.5 if z > 8.35 else 2.2)) ** 2); long_ = to < 5.6; low = [to + (7.6 - to) * t for t in ((0, .25, .5, .75, 1) if long_ else (0, .5, 1))]; R = []; cols = COLS
    for i, z in enumerate(low): k = max(lean, .95) * (1 + (flare - 1) * (7.6 - z) / max(7.6 - to, .1)); R.append((z, 0, 1.10 * k + .6 * belly * B(z) + .5 * S(z), 1.20 * k + .5 * S(z), 1.68 * k + S(z), 2.2, 0))
    #      z     middle front back  half width boxy, lower at the sides
    R += [(z, x, f * lean + belly * B(z) + .5 * S(z), b * lean + .6 * S(z), w * lean + S(z), n, d) for z, x, f, b, w, n, d in ((8.30, -.02, 1.05, 1.13, 1.56, 2.2, 0), (8.90, -.04, 1.05, 1.06, 1.50, 2.2, 0), (9.45, -.06, 1.08, 1.02, 1.46, 2.3, 0))]; k = (1 + lean) / 2
    R += [(10.15, -.08, 1.13 * k + .5 * belly * B(10.15) + .4 * S(10.15), 1.00 * k + .5 * S(10.15), 1.47 * k * (1 + broad) / 2 + .8 * S(10.15), 2.3, -.05), (10.9, -.10, 1.08 * k, 1.03 * k, 1.53 * broad, 2.6, -.18), (11.48, -.11, .93, 1.0, 1.58 * broad, 3.0, -.30), (11.84, -.12, .74, .81, 1.38 * broad, 2.4, -.05), (12.04, -.11, .58, .65, .86, 2.0, .02)]
    if collar: R += [(12.06 + collar, -.06, .56, .58, .60, 2.0, 0), (12.04 + collar * .7, -.06, .45, .48, .48, 2.0, 0)]
    else: R += [(12.24, -.06, .46, .52, .49, 2.0, 0), (12.44, -.03, .44, .49, .465, 2.0, 0), (12.74, -.02, .43, .48, .45, 2.0, 0)]          # his neck, in one skin with the shoulders
    m.rings, m.hangs = R, None; R = [(R[0][0] + .05, 0, R[0][2] * (.93 - .4 * (stout > 0)), R[0][3] * (.93 - .4 * (stout > 0)), R[0][4] * (.93 - .4 * (stout > 0)), 2.2, 0)] + R; side = np.abs(np.sin(np.radians(cols))); net = np.array([ring((x, 0, z), f, b, w, w, n, cols, d * side ** 3 + (tails * step(7.4, to, z) * side ** 2.2 if z < 7.5 else 0)) for z, x, f, b, w, n, d in R]); net = crumple(net, 2, [(8.0, 9.6, .02)], 3); n = len(low); cs = np.cos(np.radians(cols)); net[:, :, 0] *= 1 - fold * (np.clip(cs, 0, 1) ** 14)[None] * step(7.9, to + .4 * (7.9 - to), net[:, :, 2])
    rows = net[n + 1:0:-1]; share = hung(rows, 260, room=.36 if long_ else .24, sag=.3, when=RAGING, carry='angry'); skirts = goes_with(rows, share); m.hangs = rows, share          # its skirts hang over both legs, from the waist (8.3) down
    def weigh(P): down = Z(P) < 8.3; a, b = skirts(P), W_TOP(P); up = step(12.25, 12.75, Z(P)) * (not collar); b = {k: x * (1 - up) for k, x in b.items()}; b['head'] = up; return {k: np.where(down, a.get(k, 0.), b.get(k, 0.)) for k in {*a, *b}}
    def paint(c):
        c.lay(c.all, camo(c, *C, size=.5, seed=7, k=.6)); drape(c, .05, .7, (1, 1, .35), 11); at = lambda i: c.p.lu * c.row(i); t = c.v * 2 * np.pi; c.H += .045 * step(8.4, 6.4, c.z) * (np.sin(t * 6 + .6 * np.sin(c.z)) + .5 * np.sin(t * 9 + 2)); front = c.x > 0
        folds(c, at(n + 2), .7, 7, .05, .16, .9, (-.6, .6), seed=4); folds(c, at(n + 5), .5, 6, .04, .14, .8, (-.7, .7), seed=6); seam(c, c.s - at(1) - .16, .03, .02, .10)
        deep = 12.05 - open_
        if buttons: c.lay(front * band(deep - .45, 12.1, c.z, .02) * (1 - step(.13, .16, np.abs(c.y))), C[0] * 1.05, rise=.03); [c.lay(front * (1 - step(.035, .055, np.hypot(c.y, c.z - q))), C[2] * .55, rise=.02) for q in np.arange(deep - .28, deep + .01, .28)]
        if open_: on = front * step(-.02, .02, (c.z - deep) * .34 - np.abs(c.y)) * (c.z < 12.2); c.H *= 1 - on; c.lay(on, m.look['skin'] * .92, .8, -.05)
        if collar: seam(c, np.where(c.z > 11.9, c.s - at(n + 8), 9), .05, .02, .07); c.H -= .05 * front * (c.z > 12.0) * np.exp(-(c.y / .04) ** 2)
        c.col = c.col * (1 - .14 * step(8.0, 4.6, c.z))[..., None]; smooth_shoulder(c)          # the dust of the street
        if over: over(c)
    m.body = m.add(name, net, weigh, paint, fine=1.1); return m.body
def lined(m, part, colour, upto=8.0, off=.10):
    """The inside of cloth that one looks into from below: one even dark shade. It has the same corners as the outside, a little further in, and goes with them, so it comes through nowhere; where the cloth is closed all round, it ends above in a point, as the seat of his trousers. colour: or its paint. To be called after lighter()."""
    net = part.net; order = np.arange(len(net))[:: 1 if net[0, 0, 2] < net[-1, 0, 2] else -1]; n = max(3, int((net[:, :, 2].mean(1) < upto).sum())); u, v = np.linspace(0, 1, 161), np.linspace(0, 1, 160, endpoint=not part.loop); N = (normals(part.at(u, v), part.loop) * part.sign)[np.ix_(np.rint(part.ku * 160).astype(int), np.rint(part.kv * (160 if part.loop else 159)).astype(int) % 160)]
    rows = order[[0, *range(2, n)]]; out = net[rows]; W = part.bones(out.reshape(-1, 3)); W = {b: np.broadcast_to(x, out.shape[0] * out.shape[1]) for b, x in W.items() if np.max(x) > 0}; names = list(W); share = np.stack([W[b] for b in names], 1).reshape(*out.shape[:2], -1); wide = np.linalg.norm(np.roll(out, 1, 1) - np.roll(out, -1, 1), axis=-1, keepdims=True); inner = out - N[rows] * np.minimum(off, .12 * wide); inner[0] = out[0]
    for _ in range(12):          # each field of four corners is split into two faces along its shorter diagonal: along the same one as outside, or the one surface would come through the other
        for i in range(1, len(out) - 1):
            for j in range(out.shape[1] - (not part.loop)):
                k = (j + 1) % out.shape[1]; a, b = ((i, j), (i + 1, k)), ((i, k), (i + 1, j)); long_ = lambda net, d: np.linalg.norm(net[d[0]] - net[d[1]]); a, b = (a, b) if long_(out, a) <= long_(out, b) else (b, a); more = long_(inner, a) - long_(inner, b) + .004
                if more > 0: way = unit(inner[a[1]] - inner[a[0]]) * more / 2; inner[a[0]] += way; inner[a[1]] -= way
    if part.loop: inner = np.concatenate([inner, np.repeat(inner[-1:].mean(1, keepdims=True), net.shape[1], 1) + V(-.45, 0, .45)]); share = np.concatenate([share, np.repeat(share[-1:].mean(1, keepdims=True), net.shape[1], 1)])
    p = m.add(part.name + '-lining', inner, goes_with(inner, share, names), colour if callable(colour) else lambda c: (c.lay(c.all, colour, .95), setattr(c, 'open', .6)), loop=part.loop, fine=.3, inside=None if part.loop else (0, 0, 8.)); p.sign = -p.sign; return p
def smooth_shoulder(c):
    """No folds where the arm comes out of the shirt: so one does not see where the one ends and the other begins."""
    c.H *= 1 - step(.70, 1.0, np.abs(c.y)) * step(10.2, 10.8, c.z)
def flesh(c, S): return S * .95 * (.94 + .11 * cloud(c.P, 1.3, 4, 2))[..., None]          # skin of arm and shoulder, which go on into each other
def undershirt(m, c):
    """Paint for who has nothing over his undershirt: its neck hangs low and round, two straps go over the shoulders, and below the arms it is cut out. A narrow border runs along its edges."""
    x, y, z = on_faces(c); y = np.abs(y); low = np.where(x > 0, 10.85, 11.15); neck = np.where(z < low, z - low - .3 * y, .54 * np.sqrt(np.clip((z - low) / .75, 0, 1)) - y); arm = y - 1.10 + .16 * step(10.4, 11.5, z) - 5 * step(10.5, 9.9, z) + .30 * np.exp(-((z - 11.0) / .42) ** 2) * (z > 10); d = blur(np.maximum(neck, arm), 1.2); free = step(-.045, .045, d)
    c.H *= 1 - step(-.30, -.05, d); c.col = c.col * (1 - .16 * band(-.15, -.05, d, .035))[..., None]; c.col = mix(c.col, flesh(c, m.look['skin']), free); c.rough = c.rough + (.72 - c.rough) * free
def open_jacket(m, colour, to=7.9, gap=34, off=.09, wide=0., collar=0., pocket=True, name='jacket', over=None):
    """A short jacket worn open over the shirt: one cloth from the hem over shoulders and neck, which moves as the shirt does; its edges lie on the shirt. gap: how far it is open at the waist, in degrees to each side.
    A long one (to < 7) is an open shirt: its two fronts go each with its thigh and stand off it by `wide` at the hem, and its back hangs by itself. collar: how broad it is turned over at the neck."""
    F = np.array(m.rings); long_ = to < 7.; n = 15; a = np.linspace(0, 1, n); zs = [to + .03, to, *([to + (8.3 - to) * q for q in (.3, .6)] + [8.3, 8.9] if long_ else [8.5]), 9.3, 10.15, 10.9, 11.48, 11.82, 12.02, *([12.16, 12.26] if collar else [])]
    def at(z, t, e): x, f, b, w, n_, d = (np.interp(z, F[:, 0], F[:, k]) for k in range(1, 7)); q = step(8.6, to, z) * wide; return ring((x, 0, z), f + e + .8 * q, b + e + .6 * q, w + e + q, w + e + q, n_, t, d * np.abs(np.sin(np.radians(t))) ** 3)
    N = []
    for i, z in enumerate(zs):
        g = gap * np.interp(z, (to, 8, 10, 11.5, 12), (1.25 if long_ else 1, 1, .84, 1.0, 1.35)); t = g + (360 - 2 * g) * a; e = off * (1 + .5 * step(9.5, 8., z)) - (.06 if i == 0 else 0) + .03 * (z > 12.1); P = at(z, t, e); edge = (a < .01) | (a > .99); low = long_ * step(8.4, to, z)
        P[:, :2] *= (1 + .05 * low * np.cos(np.radians(t) * 5 + .6))[:, None]; N.append(np.where(edge[:, None], at(z, t, .03 - .08 * (i == 0) + (e - .03) * low), P))
    N[-1] = N[-1] * V(.97, .97, 1); N = np.array(N); weigh = W_SHIRT
    if long_: a_ = round_(18); rows = np.array([at(z, a_, off) for z in (8.9, 8.3, *[8.3 + (to - 8.3) * q for q in (.33, .66, 1)])]); hangs = rows, hung(rows, 220, room=.33, sag=.12, when=RAGING, carry='angry'); weigh = lies_on(m, hangs)
    elif m.hangs is not None: weigh = lies_on(m)
    def paint(c):
        c.lay(c.all, camo(c, *colour, size=.5, seed=7, k=.6)); drape(c, .04, .8, (1, 1, .4), 5); folds(c, c.p.lu * c.row(4 if long_ else 2), .5, 6, .035, .15, .8, (-.5, .5), seed=3); folds(c, c.p.lu * .55, .5, 5, .03, .16, .9, (-.6, .6), seed=12); d = np.minimum(c.t, c.p.lv - c.t); seam(c, d - .20, .025, .014, .08); seam(c, c.s - c.p.lu * c.row(1) - .18, .03, .015, .10); q = np.maximum(np.abs(np.abs(c.y) - .98) - .30, np.abs(c.z - 8.75) - .05)
        if pocket: c.lay((c.x > 0) * (1 - step(-.02, .03, q)), colour[2] * .85, .9, .02)
        if long_: t = c.v * 2 * np.pi; c.H += .05 * step(8.6, 7., c.z) * (np.sin(t * 6 + .6 * np.sin(c.z)) + .5 * np.sin(t * 9 + 2)); c.col = c.col * (1 - .14 * step(8.0, to, c.z))[..., None]
        smooth_shoulder(c)
        if over: over(c)
    jacket = m.add(name, N, weigh, paint, loop=False, inside=(-.1, 0, 10), fine=.95)
    if collar:
        t = np.linspace(gap * 1.62, 360 - gap * 1.62, 12); ends = np.abs(np.linspace(-1, 1, 12)) ** 6; on = lambda z, o: np.array([(lambda q: q[0] + unit(q[1]) * o)(jacket.near(p)) for p in at(z, t, off)]) ; top = ring((-.06, 0, 0), .53, .58, .56, .56, 2., t, 12.50 - .16 * np.clip(np.cos(np.radians(t)), 0, 1))
        R = [on(12.20, -.03), top, top * V(1.14, 1.14, 1) + V(0, 0, -.02), on(12.12, .11), on(12.42 - collar, .09)]; R[-1] = R[-1] + np.outer(ends, V(.13, 0, -.04)); R[-2] = R[-2] + np.outer(ends, V(.08, 0, .02))
        m.add(name + '-collar', np.array(R), lambda P: {b: np.where(Z(P) > 12.3, 0, x) for b, x in W_TOP(np.minimum(P, 12.2)).items()} | {'neck': np.where(Z(P) > 12.3, 1., W_TOP(np.minimum(P, 12.2))['neck'])}, lambda c: (c.lay(c.all, colour[1] * .97, .9), drape(c, .02, 1.2), seam(c, edge_of(c) - .10, .025, .012, .10)), loop=False, inside=(-.07, 0, 12.2), fine=.9)
    return jacket
def lies_on(m, hangs=None):
    """Weights of what lies on his shirt: below the waist it goes as the cloth between the four corners round it, so that none of it sinks in. hangs: another cloth than his shirt (its net and its shares)."""
    if hangs is None: hangs = m.hangs
    if hangs is None: return m.body.bones
    net, share = hangs; n, k = net.shape[:2]; turn = np.arctan2(net[2, :, 1], net[2, :, 0]); o = np.argsort(turn); ring_ = np.r_[turn[o][-1:] - 2 * np.pi, turn[o], turn[o][:1] + 2 * np.pi]; o = np.r_[o[-1:], o, o[:1]]
    def one(p):
        j = np.interp(math.atan2(p[1], p[0]), ring_, np.arange(k + 2)); a = min(int(j), k); v = j - a; a, b = o[a], o[a + 1]; z = net[:, a, 2] * (1 - v) + net[:, b, 2] * v; i = np.interp(-p[2], -z, np.arange(n)); u = min(int(i), n - 2); f = i - u
        return sum(w * share[r, c] for r, c, w in ((u, a, (1 - f) * (1 - v)), (u, b, (1 - f) * v), (u + 1, a, f * (1 - v)), (u + 1, b, f * v)))
    def w(P): down = Z(P) < 8.3; top = W_TOP(P); at, which = np.unique(np.round(P, 2), axis=0, return_inverse=True); q = np.array([one(p) for p in at])[which.ravel()] if len(at) < 4000 else goes_with(net, share)(P); q = np.stack([q[b] for b in FOLLOWS], 1) if isinstance(q, dict) else q; return {b: np.where(down, 0, x) for b, x in top.items()} | {b: np.where(down, q[:, i], top.get(b, 0 * down)) for i, b in enumerate(FOLLOWS)}
    return w
def sash(m, lo=8.45, hi=9.25, tip=6.7, at=-38):
    """A long cloth in the army's colour wound round his waist over the shirt, one end of it hanging down before him. at: where, in degrees."""
    def wound(c): q = c.z + .10 * np.sin(c.v * 2 * np.pi + 1); on = band(lo, hi, q, .025); c.H *= 1 - .8 * on; c.lay(on, ARMY, .9, .06, team=True); d = (q - lo) / (hi - lo); w = np.sin(d * 13 + 1.2 * np.sin(c.v * 4 * np.pi)); c.H += on * .022 * w; c.col = c.col * (1 - .05 * on * (1 + w))[..., None]
    repaint(m.body, wound); R = []
    for i, z in enumerate((lo + .24, 7.6, 7.2, tip + .14, tip)):          # its edges lie in the cloth of the shirt, so that no light comes below it, and it goes straight over the crease at his hip
        p, n = round_him([m.body], at - 2 * i, z, 200); n = unit(n * V(1, 1, 0)); s = np.cross(V(0, 0, 1), n); w = .24 + .05 * i; R.append([p + n * o + s * w * x - V(0, 0, .10 * abs(x) * (i == 4)) for x, o in ((-1, -.05), (-.72, .08), (0, .15), (.72, .08), (1, -.05))])
    m.add('sash-end', np.array(R), lies_on(m), lambda c: (c.lay(c.all, ARMY * .97, .9, team=True), drape(c, .04, 1.2, (1, 1, .4)), seam(c, c.p.lu - c.s - .14, .03)), loop=False, inside=(0, 0, 8))
SLEEVE = (1.00, 1.46, 1.66, 1.88, 2.30, 2.80, 3.30, 3.72, 4.10, 4.50, 5.00, 5.50, 5.90), (.26, .33, .37, .41, .47, .51, .52, .52, .51, .52, .51, .48, .43), (.42, .66, .69, .68, .63, .58, .55, .53, .52, .52, .51, .48, .43), (.42, .52, .57, .61, .62, .59, .57, .55, .53, .54, .53, .50, .44)          # along the arm; up, down, ahead and back. It begins below the shoulder of the shirt and goes on in its slope
ARM = (1.00, 1.46, 1.66, 1.88, 2.30, 2.80, 3.30, 3.72, 4.10, 4.50, 5.00, 5.50, 5.90, 6.12), (.24, .29, .33, .38, .45, .47, .45, .40, .40, .43, .41, .35, .29, .25), (.42, .64, .64, .60, .54, .50, .46, .40, .40, .43, .41, .35, .29, .25), (.42, .52, .56, .58, .57, .54, .50, .44, .45, .48, .45, .39, .34, .31)
def set_in(m, own, y, turn, off, over=()):
    """A ring of the sleeve that lies on the slope of his shoulder: so far outside the shirt in every direction, where the shoulder falls away as thick as the arm, and below the arm within the shirt. own: the ring as the arm alone would have it."""
    c = V(-.05, y, 11.45); G = np.concatenate([p.at(np.linspace(0, 1, 240), np.linspace(0, 1, 240, endpoint=not p.loop)).reshape(-1, 3) for p in (m.body, *over)]); G = G[np.abs(G[:, 1] - y) < .06] - c; way, far = np.arctan2(G[:, 0], G[:, 2]), np.hypot(G[:, 0], G[:, 2]); d = own - c; r = np.hypot(d[:, 0], d[:, 2]); a = np.arctan2(d[:, 0], d[:, 2]); out = []
    for q, x in zip(a, r): near = np.abs((way - q + np.pi) % (2 * np.pi) - np.pi) < .14; t = max(far[near].max() + off if near.any() else x, x * .97 * step(1.0, 1.46, y)); low = step(-.05, -.55, math.cos(q)); out.append(t * (1 - low) + min(t - .12, x) * low)
    return c + d * (np.array(out) / r)[:, None]
def arms(m, hem=5.85, lean=1., loose=1., over=None, shoulder=1., name='sleeve', onto=(), begin=.85):
    """Both arms in one skin: a sleeve as far as `hem` (0: none), and from there on they are bare. lean: how thin the arm is, loose: how wide the sleeve, shoulder: how thick it begins. It comes out of the shirt on the slope of his shoulder, along a line from the neck to the armpit, so that chest, shoulder and arm are one surface. begin: how far from his middle; onto: what he wears over the shirt."""
    C, S = m.look['cloth'], m.look['skin']; thick = lambda T, y: [np.interp(y, T[0], T[i]) for i in (1, 2, 3)]; R = []; first = [begin + q for q in (0, .17, .35, .52)]; at = lambda T: first + [q for q in T[0] if q > 1.6]
    for y in [q for q in at(SLEEVE) if q < hem - .22] + [hem - .16, hem] if hem else []: k = shoulder + (loose * lean - shoulder) * step(1.4, 2.4, y); R.append((y, *(q * k for q in thick(SLEEVE, y))))
    end = len(R); slim = lambda y: shoulder + ((1 + (lean - 1) * step(6.1, 5.4, y)) - shoulder) * step(1.4, 2.4, y)
    if hem: R += [(hem - .03, *(q * (.90 if hem > 5.6 else .86) for q in R[-1][1:]))]
    if hem < 5.6: R += [(y, *(q * slim(y) for q in thick(ARM, y))) for y in [q for q in at(ARM) if q > hem + .15 or not hem]]
    at_ = round_(11); ring_ = lambda rs: limb([((-.05, y, 11.45 + .05 * step(2.4, 1.4, y)), up, down, side, side, 2.) for y, up, down, side in rs], at_, ((0, 0, 1), (1, 0, 0))); net = ring_(R[end:])
    if hem: net = np.concatenate([crumple(ring_(R[:end]), 1, [(3.2, min(hem - .2, 5.2), .05)] if hem > 4.5 else [], 2), net])
    even = net.copy()
    for i, (y, off) in enumerate(zip(first, (-.06, .025, .045, .055))): net[i], even[i] = (set_in(m, net[i], y, at_, o, onto) for o in (off, .05))
    def paint(c):
        on = 1 - step(c.row(end - 1) + .001, c.row(end) + .003, c.u) if hem else 0 * c.u; c.lay(c.all, camo(c, *C, size=.5, seed=7, k=.6)); drape(c, .035, .9, (1, .45, 1)); folds(c, 1.3, .4, 5, .045, .14, .8, (-.5, .5), seed=8); c.H *= step(1.35, 1.95, c.y); seam(c, np.where(on > .5, c.y - hem + .17, 9), .03, .02, .12)
        if hem > 4.4: el = np.interp(4.12, c.P[:, 0, 1], c.s[:, 0]); folds(c, el, .55, 6, .05, .15, .75, (-.55, .55), (.45, 1.0), 2); folds(c, el + 1.1, .6, 4, .035, .15, .8, (-.6, .6), seed=7)
        bare = 1 - on; c.H *= on; c.lay(bare, flesh(c, S), .72); c.H += bare * (.04 * np.exp(-((c.y - 2.9) / .5) ** 2) * step(.1, .8, c.N[..., 0]) + .04 * np.exp(-((c.y - 4.10) / .10) ** 2) * step(.2, .8, -c.N[..., 0])); c.open = .25 * bare
        if over: over(c)
    arm = m.add(name, net, W_ARM, paint, both=True, fine=.95); like_shirt = copy.copy(arm); like_shirt.net = even; arm.at = like_shirt.at; return arm          # its first rings have the light of the shirt's own surface, so the line where it comes out does not show
def band_on(c, lo, hi, colour=None, tilt=.08, rise=.04):
    """A strip of cloth bound round an arm, in the army's colour if no other is named."""
    q = c.y + tilt * np.sin(c.v * 2 * np.pi); on = band(lo, hi, q, .02); c.H *= 1 - .7 * on; c.lay(on, ARMY if colour is None else colour, .9, rise, team=colour is None); d = (q - lo) / (hi - lo); c.H += on * .018 * np.sin(d * 9 + 1.5 * np.sin(c.v * 4 * np.pi)); c.col = c.col * (1 - .06 * on * (.5 + .5 * np.sin(d * 9 + 1.5 * np.sin(c.v * 4 * np.pi))))[..., None]
def calmer(part, k=.55):
    """Its folds less deep."""
    return repaint(part, lambda c: setattr(c, 'H', c.H * k))
def trousers(m, colour, to=1.5, wide=.78, cuff=None, high=1.0, dust=None):
    """Trousers of plain cloth that fall straight down to `to`; below the knee they are a little paler, since there the man's own shadow lies round him. cuff: the colour of a band at their end, high: how wide it is. dust: what the street has left on knees and hems."""
    loose_trousers(m, thin_cloth(m, army=False, colour=colour), to=to, army=False, wide=wide); old = m.part('trouser'); m.parts.remove(old); low = old.net[old.net[..., 2].mean(1) < 7.2]; k = (.76, .82)          # under the shirt they are close, and do not come through it when he lies
    top = limb([((0, .8, z), *(q * wide * e for q in r), 2.1) for z, r, e in ((8.05, (.74, .86, .68, .72), k[0]), (7.45, (.92, 1.02, .90, .84), k[1]))], round_(low.shape[1]), ((1, 0, 0), (0, 1, 0)))
    leg = m.leg = m.add('trouser', np.concatenate([top, low]), W_LEG, old.paint, both=True); calmer(repaint(leg, lambda c: setattr(c, 'col', c.col * (1 + .35 * step(5.2, 2.2, c.z))[..., None])))
    if cuff is not None: repaint(leg, lambda c: c.lay(step(to + high, to + high - .06, c.z), cuff, .9, .04))
    def worn(c): n = cloud(c.P, 1.5, 14, 2); c.col = mix(c.col, dust, np.clip(.62 * step(to + 1.5, to + .1, c.z + 1.1 * (n - .5)) + .42 * np.exp(-((c.z - 4.3) / .55) ** 2) * step(.1, .6, c.x) * (.5 + n), 0, 1)); seam(c, c.z - to - .16, .03, .02, .16)
    if dust is not None: repaint(leg, worn)
def sandals(m, below=9., leather=rgb(70, 48, 34), broad=False):
    """Bare feet in sandals: a sole, a strap over the toes, one round the heel. broad: of pale leather, and they cover the instep. below: from there on trousers hide his calves; without it the legs go up to the knee, for a skirt whose hem rises when she runs."""
    bare_feet(m); calf = m.part('shin'); m.parts.remove(calf); N = np.concatenate([(calf.net[:1] - V(.05, .8, 0)) * V(.9, .9, 1) + V(.05, .8, .85), calf.net]); N = N[N[:, 0, 2] < below + .7].copy(); k = 1 - .22 * step(below - .3, below + .2, N[..., 2:]); N[..., :2] = V(0, .8) + (N[..., :2] - V(0, .8)) * k; m.add('shin', N, W_LEG, calf.paint, both=True, fine=.8)
    def straps(c):
        x, top = c.x - .16, step(.12, .2, c.z); q = x + .2 * (c.y - .8); ahead = band(.18, 1.24, q, .02) * top if broad else band(.74, 1.14, q, .02) * top; heel = band(.44, .84, c.z + .30 * x, .02) * step(.35, .25, x) if broad else band(.52, .70, c.z + .30 * x, .02) * step(.45, .3, x); c.H *= 1 - ahead; c.lay(ahead, leather, .8, .07); c.lay(heel, leather, .8, .06)
        if broad: seam(c, np.where(ahead > .5, np.minimum(np.abs(q - .71), 9), 9), .05, .02, .12); [seam(c, np.where(ahead > .5, q - e, 9), .03, .015, .10) for e in (.26, 1.16)]
        c.lay(1 - step(.10, .13, c.z), leather * (.55 if broad else .7), .9, .03)
    m.part('foot').paint = lambda c: bare_toes(m, c); repaint(m.part('foot'), straps)
def bare_toes(m, c):
    """The skin of a bare foot: between the toes thin brown lines, a pale nail on each."""
    S = m.look['skin']; c.open = .3; c.lay(c.all, S * .95, .75); c.col = c.col * (.95 + .09 * cloud(c.P, 1.3, 4, 2))[..., None]; w = c.y - .78 - np.maximum(c.x - .16, 0) * .087; top = step(.15, .5, c.N[..., 2]); tip = 1.84 - .42 * np.clip(w, 0, 1); toe = step(tip - .56, tip - .40, c.x - .16)
    for q in (-.22, .03, .23, .41): c.lay(.75 * np.exp(-((w - q) / .020) ** 2) * toe, S * V(.60, .50, .44)); c.H += .025 * np.exp(-((w - q + .12) / .07) ** 2) * toe
    for q, r in ((-.41, .10), (-.095, .07), (.13, .06), (.32, .055), (.48, .05)): c.lay(.5 * (1 - step(.75, 1.1, np.hypot((w - q) / r, (c.x - .16 - tip + .16) / .085))) * top, S * V(1.14, 1.12, 1.14), .5)
    c.lay(.5 * (1 - step(.06, .16, c.z)), S * .66); c.col = c.col * mix(np.ones(3), V(.94, .90, .87), step(.9, .1, c.z))
def street_shoes(m, colour, sole=rgb(60, 54, 50), lace=rgb(226, 220, 204), size=1., cap=None, dust=rgb(150, 126, 92), dirt=.8):
    """Worn low shoes with laces over a tongue and a flat sole that ends at the same height all round. Nobody sees their upper end below long trousers. lace: None for shoes of cloth that one slips into, cut out over the instep. cap: the colour of a toe of rubber. dust, dirt: what the street has left along the sole, at toe and heel, and how much of it. colour: ARMY for the army's own."""
    S = [(-.84, 0, .30), (-.80, .28, .92), (-.62, .42, 1.18), (-.30, .47, 1.30), (.10, .48, 1.22), (.48, .52, .92), (.94, .58, .68), (1.36, .57, .58), (1.66, .45, .50), (1.84, .24, .40), (1.90, 0, .24)]; R = []
    for x, w, h in S: R.append([(x, 0, h)] * 10 if not w else [(x, y, z) for y, z in [(-w * 1.02, .0), (-w * 1.08, .12), (-w * 1.06, .24), (-w * .96, .24 + (h - .24) * .52), (-w * .50, h * .98), (w * .50, h * .98), (w * .96, .24 + (h - .24) * .52), (w * 1.06, .24), (w * 1.08, .12), (w * 1.02, .0)]])
    P = np.array(R, float) * V(size, size, 1) @ about('z', 5).T + V(.14, .79, 0)
    def paint(c):
        x = (c.x - .14) / size; w = (c.y - .79) / size - np.maximum(x, 0) * .087; z = c.z; top = step(.25, .29, z); c.lay(c.all, sole, .9); c.lay(top, colour, .85, team=colour is ARMY); c.col = c.col * (1 - top * (.24 * step(.75, .28, z + .5 * (cloud(c.P, 2.2, 3, 2) - .5)) + .14 * cloud(c.P, 1.6, 6, 2) + .08 * step(1.0, 1.5, x)))[..., None]; seam(c, np.where(z > .2, z - .30, 9), .03, .02, .16)
        n = cloud(c.P, 1.7, 9, 2); near = top * np.clip(step(.46, .26, z + .25 * (n - .5)) + step(1.50, 1.84, x + .35 * (n - .5)) + .9 * step(-.50, -.76, x - .35 * (n - .5)), 0, 1)
        if cap is not None: c.lay(top * step(-.02, .02, x - 1.24 + w * w * .8), cap, .8, .02)
        seam(c, np.where(z > .3, x - 1.22 + w * w * .8, 9) if lace is not None else np.where(z > .3, np.hypot(w / .34, (x - .20) / .74) * .34 - .36, 9), .03, .015, .12)
        if lace is None:          # a piece of elastic at either side of the tongue
            for e in (1, -1): on = top * band(.30, .62, x, .02) * band(.14, .40, w * e + .12 * (x - .46), .02) * (z > .5); c.lay(on, colour * .52, .9, -.02, team=colour is ARMY)
        else:
            c.lay(band(.0, .98, x) * band(-.21, .21, w) * (z > .4), colour * .86, .9, -.02, team=colour is ARMY)
            for q in (.14, .36, .58, .80): c.lay(.85 * band(q - .028, q + .028, x, .018) * band(-.25, .25, w) * (z > .4), lace, .9, .02)
            for e in (1, -1): c.lay(.85 * band(-.018, .018, x - .02 + .55 * (np.abs(w) - .04) * (1 if e > 0 else -.5), .016) * band(.02, .26, w * e) * (z > .4), lace, .9, .02)          # the bow
        c.lay(dirt * near, dust * (.85 + .3 * n)[..., None], .9)
    m.add('foot', P, W_FOOT, paint, both=True, flat=1.7, point=False, fine=1.05)

# ---------------------------------------------------------------- faces
def face(m, name, skin=None, grey=None, full=0., colour=None, **k):
    """The head of suits_parts.py for who has stood in the sun all his life: no blotches on cheeks and beside the nose. full: a beard of that thickness, in strands of unlike brightness that end singly on cheek and neck. grey: the colours of its hairs, dark, middle and light; else they are those of his hair."""
    look = dict(m.look); m.look = {**look, **({} if skin is None else dict(skin=skin)), **({} if colour is None else dict(hair=colour))}; S = m.look['skin']; H = m.look['hair']; tones = (H * .80, H * 1.05, H * 1.5 + .02) if grey is None else grey; part = no_ridge(m, name, skull=True, full=full, **k); m.look = look; old = part.paint
    def paint(c):
        keep = dict(m.look); m.look.update(hair=H, skin=S); old(c); m.look.update(keep); y, z, f = np.abs(c.y), c.z, step(.0, .35, c.x); calm = f * band(.13, .80, y, .06) * band(12.86 if full else 12.66, 13.20, z, .05) * (1 - .8 * np.exp(-((z - 12.82) / .09) ** 2 - (y / .24) ** 4)) * (1 - .9 * np.exp(-((z - 12.95) / .05) ** 2 - ((y - .07) / .06) ** 2)); c.H *= 1 - .9 * calm; c.col = mix(c.col, S * V(1.0, .97, .95), .85 * calm); c.H *= 1 - .6 * f
        if not full: return
        a = np.arctan2(c.y, c.x + .25); q = np.stack([np.cos(a) * 11, np.sin(a) * 11, z * 2.6], -1); n = noise(q, 1., 7); l = noise(q * V(2.1, 2.1, 1), 1., 11); edge = 12.88 + .42 * step(.44, -.05, c.x) + .16 * (n - .5) + .10 * (l - .5); mouth = np.exp(-((z - 12.80 + y * y * .5) / .035) ** 4 - (y / .17) ** 4)
        on = step(.05, -.05, z - edge) * step(-.50, -.28, c.x + .12 * (n - .5)) * (1 - mouth); lip = step(.055, .035, np.abs(z - 12.905 + y * .16 + .03 * (l - .5))) * step(.34, .24, y + .1 * (n - .5)) * f; on = np.maximum(on, lip); tone = .55 * n + .45 * l + .10 * (z < 12.66); hair = mix(mix(np.broadcast_to(tones[0], c.P.shape), tones[1], step(.28, .48, tone)), tones[2], step(.52, .72, tone)); c.H *= 1 - .7 * on; c.lay(.96 * on, hair, .95, .03); c.H += on * .03 * (l - .5); c.open = np.maximum(c.open, .3 * on)
    part.paint = paint; return part
def larger(m, name, k=1.06, down=0., middle=(-.06, 0, 13.7)):
    """What lies over the head stands off from it a little more, and comes lower at the sides and behind: so one sees its colour from above."""
    p = m.part(name); m.parts.remove(p); N = V(*middle) + (p.net - V(*middle)) * k; side = step(.45, -.25, N[..., 0]); N[..., 2] -= down * side * step(14.1, 13.3, N[..., 2]); return m.add(name, N, p.bones, p.paint, fine=p.fine)
def head_cloth(m, army=False, name='cloth', stripe=None):
    """A cloth bound tight over the head and knotted behind, its two ends short; below it one sees his hair."""
    kerchief(m, name, army=army); m.parts.remove(m.part(name + '-fall'))
    if stripe is not None: repaint(m.part(name), lambda c: c.lay(.6 * step(.66, .90, np.cos((c.y * .8 + c.x * .6) * 13)), stripe))
    larger(m, name, 1.05, .12)
    for i, s in enumerate((1, -1)):
        N = np.array([[(-1.22 - .05 * j + .05 * abs(x), s * (.05 + .07 * j) + x * (.09 + .035 * j), 13.16 - .27 * j) for x in (-1, 0, 1)] for j in range(4)])
        m.add(f'{name}-end{i}', N, HEAD, lambda c: (c.lay(c.all, ARMY if army else m.look['scarf'][0], .9, team=army), drape(c, .03, 1.4)), loop=False, inside=(-.8, 0, 12.8), **({} if not i else dict(like=f'{name}-end0')))
def rounder(part, k=.6):
    """A wound cloth without corners: each of its rings comes so much nearer to an even oval, and the upper ones lie level."""
    for row in part.net: c = row.mean(0); d = (row - c) / V(1, .9, 1); r = np.hypot(d[:, 0], d[:, 1]); row[:, 2] = c[2] + (row[:, 2] - c[2]) * step(14.6, 13.9, c[2]); row[:, :2] = c[:2] + (row - c)[:, :2] * (1 + k * (r.mean() / np.maximum(r, 1e-6) - 1))[:, None] if r.max() > .05 else row[:, :2]
def moustache(m, name):
    """A thick one, and no beard."""
    def paint(c): y = np.abs(c.y); on = np.exp(-((c.z - 12.91 + y * y * .9) / .055) ** 4) * (1 - step(.24, .33, y)) * step(.25, .45, c.x); c.lay(.95 * on, m.look['hair'] * (.95 + .2 * cloud(c.P * V(3, 6, 2), 1.5, 8, 2))[..., None], rise=.06)
    repaint(m.part(name), paint)
def shout(m, name, mouth=12.80, wide=.17, high=.11):
    """His mouth is open: he shouts."""
    def paint(c): q = np.hypot(c.y / wide, (c.z - mouth + .03) / high); on = (1 - step(.88, 1.08, q)) * (c.x > .3); c.H *= 1 - on; c.col = c.col * (1 - .18 * np.exp(-((q - 1.15) / .22) ** 2) * (c.x > .3))[..., None]; c.lay(on, rgb(104, 42, 38), .8, -.03); c.lay(on * band(mouth + .01, mouth + .07, c.z, .01) * (np.abs(c.y) < wide * .78), rgb(232, 226, 212), .6, .01)
    repaint(m.part(name), paint)
def loose_end(m, name='wrap-tail', low=10.7, seed=5):
    """The end of a wound head cloth in the army's colour: narrow where it comes out below the last turn, laid in folds, and it lies on his nape and his back."""
    path = np.array([(-.84, -.14, 13.50), (-1.10, -.20, 12.90), (-1.28, -.28, 12.20), (-1.33, -.36, 11.70), (-1.36, -.44, 11.20), (-1.38, -.52, low)]); q = np.linspace(-1, 1, 7); R = []
    for i, (p, w) in enumerate(zip(path, (.14, .24, .38, .48, .54, .56))): R.append(np.stack([p[0] + .07 * np.array([.4, -1, 1, -1, 1, -1, .2]) * min(1, .4 + .2 * i) + .10 * q ** 2, p[1] + w * q + .04 * math.sin(2.1 * i), p[2] + (i == 5) * (.22 * q - .10 * np.cos(4 * q))], 1))
    def paint(c): c.lay(c.all, ARMY, .9, team=True); c.col = c.col * (.92 + .14 * cloud(c.P, 1.1, seed, 2) + .9 * np.clip(c.x.mean(1, keepdims=True) - c.x, -.07, .07))[..., None]; drape(c, .04, .9, (1, 1, .5), seed); seam(c, c.p.lu - c.s - .13, .03, .02, .10)
    m.add(name, np.array(R), chain(('chest',), ('head', Z, 11.9, 12.9)), paint, loop=False, inside=(0, 0, 12.2))
def mask(m, name='mask'):
    """A cloth in the army's colour folded to a triangle, drawn up over mouth and nose: it lies close to cheeks and ears, its tip falls on his breast, and it is knotted at his nape, with two short ends."""
    a = np.array(sides(18, 38, 60, 84, 106, 128, 150, 166), float); t = np.radians(a); cs, sn = np.cos(t), np.sin(t); ahead = np.clip(cs, 0, 1); behind = np.clip(-cs, 0, 1); R = []; g = np.random.default_rng(4)
    #     z      front  side   back   over the nose
    for z, f, w, b, n in ((13.02, .60, .72, .84, .10), (13.05, .66, .785, .92, .14), (12.86, .68, .78, .92, .11), (12.62, .68, .70, .84, .03), (12.38, .62, .62, .72, 0), (12.20, .72, .70, .74, 0), (11.98, .86, .90, .80, 0), (11.74, .98, .98, .86, 0), (11.66, .90, .88, .80, 0)):
        high = z > 12.5; tip = step(12.3, 11.7, z) * np.exp(-(t / .75) ** 2); P = np.stack([-.04 + np.where(cs > 0, f + n * np.exp(-(t / .26) ** 2) + .10 * tip, b) * cs, w * sn, z + (.10 * ahead - .10 * behind) * high - .62 * tip], 1); R.append(P * V(1 + .05 * (not high) * math.sin(z * 9), 1, 1) + V(0, 0, .03) * (np.sin(t * 5 + z * 4) * (not high))[:, None])
    def cloth(c): c.lay(c.all, ARMY, .9, team=True); d = np.abs(c.v - .5) * 2; folds(c, c.p.lu * .40, .5, 8, .05, .11, 1.0, (-.4, .4), seed=9); folds(c, c.p.lu * .72, .5, 9, .06, .13, 1.2, (-.5, .5), seed=12); q = (c.z - 12.72) + .34 * d; c.H += .05 * np.sin(q * 15) * step(13.0, 12.8, c.z) * step(12.3, 12.5, c.z); c.col = c.col * (1 - .10 * np.exp(-((c.z - 12.42) / .12) ** 2))[..., None]; seam(c, c.s - c.p.lu * c.row(1) - .10, .025, .015, .08)
    m.add(name, np.array(R), chain(('chest',), ('neck', Z, 11.5, 12.1), ('head', Z, 12.15, 12.6)), cloth, fine=1.2); ends = lambda c: (c.lay(c.all, ARMY * .97, .9, team=True), drape(c, .03, 1.4))
    m.add(name + '-knot', pillow((-.90, 0, 12.84), (0, 1, 0), (.1, 0, 1), (-1, 0, 0), .40, .32, .20, .07, bulge=.05, sink=.10), HEAD, ends, loop=False, fine=1.)
    for i, e in enumerate((1, -1)): N = np.array([[(-.98 - .07 * j + .05 * abs(x), e * (.08 + .13 * j) + x * (.07 + .045 * j), 12.80 - (.24 + .05 * i) * j + .05 * x * e) for x in (-1, 0, 1)] for j in range(4)]); m.add(f'{name}-end{i}', N, HEAD, ends, loop=False, inside=(-.5, 0, 12.5))
def parted(m, name='hair', colour=None, side=.30, high=1., long_=0., seed=4, streaks=.6):
    """A boy's thick hair that he has combed with his fingers: parted on one side, a lock over his brow, over the ears, and cut at the nape; light lies on it in strands. long_: how far it falls over ears and neck. high: how full it is."""
    C = m.look['hair'] if colour is None else colour; a = np.array(m.DOME); t = np.radians(a); cs, sn = np.cos(t), np.sin(t); lock = np.exp(-((a + 26) / 34) ** 2); R = []; top = 14.42 + .06 * high
    rim = np.interp(np.abs(a), [0, 20, 41, 62, 82, 102, 122, 142, 161, 180], [13.84, 13.82, 13.80, 13.64, 13.30, 13.24, 13.08, 12.96, 12.90, 12.88]) - .20 * lock - long_ * step(60, 110, np.abs(a))
    for q, o in ((-.03, -.07), (0., .04), (.12, .10), (.30, .14), (.50, .15), (.70, .14), (.86, .11), (.96, .06), (1., 0)):
        z = rim + (top - rim) * q; up = np.clip((z - 13.45) / (top - 13.45), 0, 1); k = np.sqrt(np.maximum(1 - up ** 3.6, 0)) if q < 1 else 0 * a; lump = 1 + .055 * high * np.cos(t * 5 + 7 * q + seed) * (.1 < q < .95); P = np.stack([-.05 + cs * np.where(cs > 0, .60 + o + .07 * lock * (q < .5), .87 + o) * k * lump, sn * (.75 + o) * k * lump, z], 1)
        P[:, 2] += high * (.13 * np.exp(-((P[:, 1] - side + .34) / .30) ** 2) - .05 * np.exp(-((P[:, 1] - side) / .10) ** 2)) * (.3 < q < 1); R.append(P)
    def paint(c):
        turn = np.arctan2(c.y - side * .6, c.x + .25); n = cloud(np.stack([np.cos(turn) * 3.2, np.sin(turn) * 3.2, c.z * .35], -1), 1.7, seed, 2); c.lay(c.all, C, .8); fine_ = noise(np.stack([np.cos(turn) * 7, np.sin(turn) * 7, c.z * .5], -1), 1.3, seed + 3); light = np.exp(-((c.z - 14.12) / .26) ** 2) * step(.0, .5, c.N[..., 2] + .25); c.col = mix(c.col * (.80 + .46 * n)[..., None], C + rgb(92, 72, 58), streaks * np.clip(light * step(.30, .70, n) + .7 * step(.62, .80, fine_) * step(13.6, 14.1, c.z), 0, 1)); c.H += .07 * (n - .5); seam(c, np.where(c.z > 14.0, c.y - side - .04 * np.sin(c.x * 4), 9) + .2 * step(-.25, -.6, c.x), .035, .03, .25)
        c.col = c.col * (1 - .25 * step(.14, 0, c.s - c.p.lu * c.row(1)))[..., None]
    for i, (turn, z0, long__, lift) in enumerate(((168, 14.30, .42, .35), (-150, 14.12, .40, .10), (120, 14.22, .34, .30), (-100, 13.95, .32, .0), (35, 14.34, .36, .55))):          # a few tufts stand off
        w = math.radians(turn); d = V(math.cos(w), math.sin(w), 0); r = (.60 if math.cos(w) > 0 else .80) * math.sqrt(max(0, 1 - ((z0 - 13.45) / (top - 13.45)) ** 3.6)); at = V(-.05, 0, z0) + d * V(1, .9, 1) * r; go = unit(d + V(-d[1], d[0], 0) * (.5 if i % 2 else -.5) + V(0, 0, lift)); m.add(f'{name}-tuft{i}', pipe([at - go * .12, at + go * long__ * .45, at + go * long__ + V(0, 0, -.06)], [(.15, .09), (.10, .06), (.02, .02)], 4, close=(False, True)), HEAD, lambda c: c.lay(c.all, C * 1.05, .8), fine=.5, **({} if not i else dict(like=f'{name}-tuft0')))
    return m.add(name, np.array(R), HEAD, paint, fine=1.3)

# ---------------------------------------------------------------- hers
def neck_line(c, skin, low, wide, edge=None):
    """Paint: her blouse is open at the neck in a soft point that ends at `low`. wide: half as wide as it is on her shoulders."""
    q = np.where(c.x > 0, low, 11.72); d = np.abs(c.y) - wide * np.clip((c.z - q) / (11.95 - q), 0, 1.4) ** .8 + .06 * (c.z < q); on = 1 - step(-.03, .03, d); c.H *= 1 - on; c.lay(on, skin * .95, .7, -.02); c.open = np.maximum(c.open, .3 * on)
    if edge is not None: c.lay(band(.02, .12, d, .02) * (c.z > q - .04), edge, .9, .03)
def her_neck(m):
    """Her neck, that grows out of her shoulders, so that an open blouse shows no hole."""
    m.add('neck', np.array([ring((x, 0, z), f, b, w, w, 2, round_(10)) for x, z, f, b, w in ((-.10, 11.80, .52, .62, .74), (-.10, 11.98, .42, .50, .54), (-.09, 12.14, .35, .41, .38), (-.05, 12.74, .34, .38, .35))]), W_NECK, lambda c: (c.lay(c.all, m.look['skin'] * .94, .7), setattr(c, 'open', .35)), fine=.6)
def on_her(m, z, a, out):
    """Places on her trunk at the height z, in the directions a, so far out from it."""
    F = np.array(m.form); x, f, b, w, n, d = [np.interp(z, F[:, 0], F[:, i]) for i in range(1, 7)]; return ring((x, 0, z), f + out, b + out, w + out, w + out, n, a, d * np.abs(np.sin(np.radians(a))) ** 3)
def waistband(m, colour, low=8.52, high=8.98):
    """A band of cloth of its own round her waist, over the upper edge of the skirt and the end of the blouse. What of her trunk lies under the skirt gives way."""
    N = m.body.net; N[..., :2] *= 1 - .30 * step(9.0, 8.62, N[..., 2:]); a = round_(14); m.add('waistband', np.array([on_her(m, low, a, -.02), on_her(m, low + .02, a, .10), on_her(m, (low + high) / 2, a, .12), on_her(m, high - .02, a, .07), on_her(m, high, a, -.04)]), W_SPINE, lambda c: (c.lay(c.all, colour, .9), drape(c, .02, 1.3, (1, 1, 2.5)), folds(c, c.p.lu * .5, .3, 5, .02, .08, .5, (-.2, .2), seed=6)), fine=.8)
def long_hair(m, to=10.55, name='hair', face=(84, 112)):
    """Long black hair that falls out from under a head cloth, behind her shoulders and down her back, in strands of unlike brightness; it ends in single locks, none as long as the next."""
    import lotus_parts as she
    C = m.look['hair']; p = she.hair(m, name, cut=11.95, nape=to, face=face, turned_in=0., volume=.98, bones=chain(('chest',), ('neck', Z, 11.4, 12.1), ('head', Z, 12.1, 12.9))); N = p.net; g = np.random.default_rng(6); k = N.shape[1]; lock = np.array([.0, .30, .06, .36, .02, .26, .10, .34])[np.arange(k) % 8] + g.uniform(-.05, .05, k); N[:2, :, 2] += lock * step(-.1, -.5, N[0, :, 0])
    G = m.body.at(np.linspace(0, 1, 80), np.linspace(0, 1, 80, endpoint=False)).reshape(-1, 3); G = G[G[:, 0] < -.1]
    for i in range(len(N)):
        for j in range(k):
            q = N[i, j]
            if q[0] < -.2 and q[2] < 12.1: u = step(12.1, 11.4, q[2]); q[1] *= 1 - .25 * u; b = G[((G - q) ** 2 * V(0, 1, 1)).sum(-1).argmin()]; q[0] += u * (b[0] - (.10 + .05 * (j % 2) if i else .02) - q[0])          # it lies on her back
    def paint(c):
        t = np.arctan2(c.y, c.x + .2); q = lambda a, l: np.stack([np.cos(t) * a, np.sin(t) * a, c.z * l], -1); n, f = noise(q(4.6, .25), 1., 4), noise(q(12., .35), 1., 7); c.lay(c.all, C, .8); c.H += .09 * (n - .5) + .03 * (f - .5); c.col = c.col * (.70 + .70 * n + .30 * (f - .5))[..., None] + (.10 * step(.45, .85, n) * (.4 + .6 * f) * np.exp(-((c.z - 11.9 - .3 * n) / .55) ** 2))[..., None] * V(1, .76, .60); c.col = c.col * (1 - .3 * step(.18, 0, c.s - c.p.lu * c.row(1)))[..., None]
    p.paint = paint; return p
def tied_cloth(m, name='kerchief', size=1.20, front=13.90, back=12.72):
    """A cloth of hers, drawn over her hair and tied behind at the nape over it: a rolled edge at the brow, folds that run from there to the knot, two ends of unlike length. Dull, and it comes down to her nape."""
    C = m.look['scarf']; a = np.array(sides(14, 30, 48, 68, 90, 112, 134, 158), float); t = np.radians(a); cs, sn = np.cos(t), np.sin(t); R = []; s_ = np.abs(a); rim = np.interp(s_, [0, 30, 68, 90, 112, 134, 158, 180], [front, front - .03, front - .30, front - .56, front - .80, front - .98, back + .06, back]); top = 14.62
    for q, o in ((.03, -.10), (-.01, .0), (.04, .035), (.11, .03), (.17, .0), (.32, .02), (.50, .025), (.68, 0), (.84, -.02), (.95, -.02), (1., 0.)):
        z = rim + (top - rim) * q; up = np.clip((z - 13.40) / (top - 13.40), 0, 1); k = np.sqrt(np.maximum(1 - up ** 2.7, 0)) if q < 1 else 0 * a; down = np.clip((13.3 - z) / .8, 0, 1); pleat = 1 + (.034 * np.cos(t * 7 + 1.0) * step(-.1, -.6, cs) + .020 * np.cos(t * 9 + 9 * q)) * (.1 < q < .9); P = np.stack([-.05 + cs * np.where(cs > 0, .62 + o, (.86 + o - .16 * down)) * size * k * pleat, sn * (.72 + o - .14 * down) * size * k * pleat, z], 1); R.append(P)
    def dull(c): c.lay(c.all, camo(c, *C, size=.8, seed=3, k=.7), .95); c.col = c.col * (.90 + .16 * cloud(c.P, 1.4, 6, 2))[..., None]
    def paint(c):
        dull(c); w = np.arctan2(c.y, -(c.x + .2)); far = np.hypot(c.x + 1.1, c.z - 12.95); ray = np.arctan2(c.z - 12.95, np.abs(c.y) + .05); pull = np.sin(ray * 13 + 1.2 * np.sin(far * 2.2 + 2 * (c.y > 0))) * step(1.9, .3, far); on = c.rows(1, 4, .012); c.H += .06 * pull * (1 - on); c.col = c.col * (1 + .07 * pull * (1 - on))[..., None]; folds(c, c.p.lu * .45, .6, 10, .06, .12, 1.1, (-.9, .9), seed=5); c.H += on * .03 * np.sin(c.t * 9 + c.s * 7); c.col = c.col * (1 - .22 * np.exp(-((c.s - c.p.lu * c.row(4)) / .045) ** 2))[..., None]
    def printed(c):          # a lighter stripe along the edge, and small sprigs in rows
        paint(c); e = c.s - c.p.lu * c.row(4); pale = mix(C[1], rgb(236, 236, 150), .55); c.lay(.75 * band(.13, .19, e, .018), pale); u, v = e / .36, c.t / .36 + .5 * (np.floor(e / .36) % 2); d = np.hypot((u % 1 - .5) * .36, (v % 1 - .5) * .36); c.lay(.55 * (1 - step(.035, .065, d)) * step(.30, .36, e) * step(.95, .80, c.u), pale)
    p = m.add(name, np.array(R), HEAD, printed, fine=1.2); ends = lambda c: (dull(c), drape(c, .04, 1.3), seam(c, c.p.lu - c.s - .08, .025, .012, .12))
    m.add(name + '-knot', pillow((-.98, 0, 12.86), (0, 1, 0), (.1, 0, 1), (-1, 0, 0), .46, .36, .26, .09, bulge=.05, sink=.12), HEAD, ends, loop=False)
    for i, (e, long_) in enumerate(((1, 1.05), (-1, .80))):
        N = []
        for j in range(5): u = j / 4; w = .09 + .17 * u; mid = V(-1.12 - .16 * math.sin(u * 2.2), e * (.08 + .22 * u), 12.84 - long_ * u); N.append([mid + V(.05 * (1 - abs(x)) * (-1 if j % 2 else 1) - .04, x * w, (.12 * x * e - .05) * (j == 4)) for x in (-1, -.35, .35, 1)])
        m.add(f'{name}-end{i}', np.array(N), chain(('chest',), ('neck', Z, 11.3, 12.0), ('head', Z, 11.9, 12.8)), ends, loop=False, inside=(-.5, 0, 12.4))
    return p
LYING = [(a, t, w * (2.5 if a[:4] == 'die_' and t > 1 else 1)) for a, t, w in RAGING]          # what counts for her skirt: as with all skirts, and more how it lies when she is dead
def skirt_of(m, colour, to=1.40, band_=(3.35, 5.15), hem=rgb(58, 36, 26)):
    """A skirt from the waist to the ankles that hangs over both legs in every movement, a broad band in the army's colour round it, and below that a broad dark hem. Before and behind it falls deep in between the legs: so one sees them in it when she steps wide, and it lies flat on who lies on the ground. Nine folds run down it, every second column of its net further in, and no edge of it is straight."""
    a = np.array(sides(12, 30, 50, 70, 90, 110, 130, 150, 168), float); t = np.radians(a); R = []; top = 8.80; cs_ = np.cos(t); between = np.abs(cs_) ** 14; crease = np.where(np.arange(len(a)) % 2, 1., -1.)
    for z in (top, 8.35, 7.35, 6.50, 5.65, 4.80, 3.95, 3.10, 2.25, to):
        hip = step(top, 7.7, z); u = (top - z) / (top - to); wide, deep = 1 + .15 * u, 1 - .04 * u; P = ring((-.02, 0, z), (.90 + .07 * hip) * deep, (.95 + .17 * hip) * deep, (1.28 + .15 * hip) * wide, (1.28 + .15 * hip) * wide, 2.2, a); w = crease
        P[:, :2] *= (1 + .125 * step(.08, .8, u) * w)[:, None]; P[:, 0] *= 1 - np.where(cs_ > 0, .80, .35) * between * step(.15, .65, u); P[:, 2] += .12 * step(.5, 1, u) * w; h = step(top, 8.0, z); R.append(on_her(m, z, a, .03) * (1 - h) + P * h)
    net = np.array(R); share = hung(net, room=.24, sag=.5, when=LYING, carry='angry_throw'); weigh = goes_with(net, share)
    def paint(c):
        low, high = band_; q = np.interp(c.v[0], np.r_[c.p.kv, 1.], np.r_[crease, crease[0]])[None] + .25 * np.sin(c.s * 1.3 + 9 * c.v); q = np.clip(q, -1, 1); down = step(.02, .40, c.u); c.lay(c.all, camo(c, *colour, seed=17, k=.5)); c.H += .08 * down * q; drape(c, .03, .9, (1, 1, .4)); folds(c, .5, .4, 5, .03, .13, .5, (-.4, .4), seed=4)
        c.lay(step(low + .05, low - .05, c.z), hem, .9); c.lay(band(low, high, c.z, .03), ARMY, .9, .03, team=True); seam(c, c.s - c.p.lu * c.row(9) + .18, .03); legs = step(7.9, 6.2, c.z) * np.abs(c.N[..., 0]); c.col = c.col * (1 + .36 * down * np.minimum(q + .35, .45) + .16 * legs * np.exp(-((np.abs(c.y) - .80) / .34) ** 2) - .34 * legs * np.exp(-(c.y / .26) ** 2))[..., None]          # the thighs under the cloth, and the shade between them
    return m.add('skirt', np.concatenate([net, net[-1:] * V(.93, .93, 1) + V(0, 0, .07)]), weigh, paint, fine=.95)
def under_her_skirt(m):
    """Her legs, where the skirt covers them, are slighter, so that no knee comes through it, and darker up to the hips: who looks up into it when she falls sees them go up into the dark."""
    N = m.leg.net; N[..., :2] = V(.04, .78) + (N[..., :2] - V(.04, .78)) * (1 - .36 * step(3.0, 3.9, N[..., 2:])); repaint(m.leg, lambda c: setattr(c, 'col', c.col * (1 - .86 * step(3.1, 4.5, c.z))[..., None]))

# ---------------------------------------------------------------- what they hold
def old_pistol(m, long_=2.35, revolver=False, grip=rgb(104, 62, 36), k=1.):
    """An old pistol, stouter than life, or nobody would see it from above. revolver: with a drum; else its magazine is the `load`."""
    gun = m.look['gun'] * k; W = solid('weapon'); on = lambda name, net, paint, **q: m.add(name, net, W, paint, space='weapon', **q); metal = lambda f=1.: lambda c: (c.lay(c.all, gun * f, .6), light(c, .22)); seat('muzzle', 'weapon', (long_, 0, .50)); seat('load', 'weapon', (0, 0, -.3))
    wood = lambda c: (c.lay(c.all, grip, .8), light(c, .15), c.lay(1 - step(-.60, -.56, c.c), gun * .8, .6))
    if revolver:
        on('barrel', turned([(.80, 0), (.80, .17), (long_ - .05, .15), (long_, .10), (long_ - .02, 0)], 7, (0, 0, .58)), metal(), flat=2); on('rib', block([.80, long_ - .12], -.06, .06, .66, .82, .03), metal(.9), flat=3, fine=.5); on('frame', block([-.55, -.1, .95], -.16, .16, .22, .78, .06), metal(.9), flat=3)
        def drum(c): metal(1.1)(c); q = (c.v * 6) % 1 - .5; c.lay(band(.3, .62, c.u, .02) * (1 - step(.14, .22, np.abs(q))), gun * .55, rise=-.05)
        on('drum', turned([(-.05, .20), (-.02, .33), (.62, .33), (.66, .22)], 9, (.05, 0, .50)), drum, flat=2)
    else:
        def slide(c): metal()(c); c.H += .015 * np.sin(c.a * 44) * band(-.72, -.34, c.a, .02); c.lay(band(.35, .85, c.a, .02) * step(.3, .8, c.LN[..., 2]), gun * .55, rise=-.02); c.lay((1 - step(.06, .09, np.hypot(c.b, c.c - .52))) * (c.LN[..., 0] > .8), gun * .3, .9)
        on('slide', block([-.80, .5, long_], -.18, .18, .28, .78, .06), slide, flat=3, fine=1.1); on('frame', block([-.66, long_ * .66], -.15, .15, .08, .32, .04), metal(.85), flat=3, fine=.8); m.add('magazine', block([-.30, .16], -.13, .13, -.48, -.32, .03, at=(-.10, 0, 0)), solid('load'), metal(.8), space='load', flat=3, fine=.6)
    back = -.72 if revolver else -.98; on('hammer', block([back, back + .32], -.06, .06, .52, .86, .03), metal(.8), flat=3, fine=.5); on('grip', pipe([(.08, 0, .30), (-.02, 0, -.04), (-.14, 0, -.42), (-.24, 0, -.74)], [(.15, .25), (.15, .22), (.15, .23), (.17, .28)], 7, up=(0, 1, 0)), wood, fine=.8)
    on('guard', pipe([(.24, 0, .16), (.32, 0, -.12), (.62, 0, -.14), (.76, 0, .16)], [.05] * 4, 4, up=(0, 1, 0), close=(False, False)), metal(.85), fine=.4)
def rifle(m, wood=rgb(74, 46, 30)):
    """The rifle that each of them has once the mob is armed (BRINGS on his page): the Russian one. It lies on `other`, which is seen only in movements that name it (`angry_rifle`), and what he had before stays on `weapon`. The flash hangs on `muzzle`, and that on `weapon`: the movements set it at the end of this barrel. To be called behind lighter(), which looks at him in his usual way."""
    n, look, rest = len(m.parts), m.look, {b: REST[b] for b in ('load', 'muzzle')}; m.look = {**look, 'wood': wood}; kalashnikov(m); m.look = look; REST.update(rest)          # those two are where his own weapon has them
    def stouter(q):          # as in 2003 it is thicker than any soldier's, or one would not see from above what has changed. Its stock goes straight back, since he holds it upright by the grip and his arm lies beside it
        net = q.net + (V(1.0, 0, .2) if q.space == 'load' else 0)
        if q.name == 'stock': net[..., 2] += .36 * step(-.7, -2.6, net[..., 0]); return net
        return net if q.name in ('grip', 'guard') else V(0, 0, .5) + (net - V(0, 0, .5)) * V(1, 1.5, 1.2)
    m.parts[n:] = [Part('rifle-' + p.name, stouter(p), solid('other'), p.paint, loop=p.loop, flat=p.flat, space='other', fine=p.fine, point=p.point, only=p.only) for p in m.parts[n:]]
IN_PALM = V(.10, .12, .04)          # the middle of a round thing that lies in the closed hand, from `weapon`
def stone(m, name='stone', size=.60, colour=rgb(146, 144, 138), seed=3, out=(0, 0, 0)):
    """A broken stone with edges, as large as a hand can hold. He has it until he throws it: it hangs on `weapon`."""
    g = np.random.default_rng(seed); a = round_(7); R = []
    for x, r in ((-1.0, 0), (-.80, .62), (-.15, 1.0), (.50, .88), (.90, .50), (1.0, 0)): P = ring((0, 0, 0), r, r, r, r, 2.8, a, None, ((0, 1, 0), (0, 0, 1))); P[:, 0] = x * 1.06 + .10 * (r > 0) * g.uniform(-1, 1, 7); R.append(P * (1 + (r > 0) * g.uniform(-.20, .18, (7, 1))))
    tone = g.uniform(.74, 1.18, (len(R), 7))
    def paint(c):
        i, j = np.clip(np.searchsorted(c.p.ku, c.u, 'right') - 1, 0, len(R) - 2), np.clip(np.searchsorted(c.p.kv, c.v, 'right') - 1, 0, 6); c.lay(c.all, colour, .95); n = cloud(c.L, 2.2, seed, 2); c.col = c.col * (blur(tone[i, j], 1.2) * (.88 + .22 * n))[..., None]; c.H += .05 * (n - .5)          # each of its faces has a light of its own
    m.add(name, np.array(R) * size @ about((1, .4, .2), 35).T + IN_PALM + V(*out), solid('weapon'), paint, space='weapon', flat=2.4, fine=1.)
def brick(m, name='brick', colour=rgb(168, 88, 62), size=1., out=(0, 0, 0)):
    """Half a brick."""
    N = block([-.72, .30, .62], -.36, .36, -.50, .50, .07); N[-2:, :, 0] += np.random.default_rng(5).uniform(-.18, .10, (1, 8))
    def paint(c): c.lay(c.all, colour, .95); n = cloud(c.L, 2.4, 4, 2); c.col = c.col * (.80 + .36 * n)[..., None]; c.lay(.7 * step(.60, .72, cloud(c.L, 1.5, 8, 2)), rgb(190, 180, 164)); c.H += .05 * (n - .5)
    m.add(name, N * size @ about((.3, 1, .2), 30).T + IN_PALM + V(.05, .06, 0) + V(*out), solid('weapon'), paint, space='weapon', flat=2, fine=.9)
def bottle(m, name='bottle', glass_=rgb(64, 96, 58), rag=rgb(224, 214, 190)):
    """A bottle with a rag in its neck, whose end glows. She holds it by the neck, and it hangs down on in the line of her arm."""
    R = np.stack([unit(V(.86, .16, -.48)), V(0, 0, 0), V(0, 0, 0)], 1); R[:, 1] = unit(np.cross(V(0, 1, .3), R[:, 0])); R[:, 2] = np.cross(R[:, 0], R[:, 1]); at = V(-.02, .06, .0); W = solid('weapon')
    def body(c): x = (c.L - at) @ R[:, 0]; c.lay(c.all, glass_, .25); light(c, .2); c.lay(band(.78, 2.0, x, .02) * .55, glass_ * V(1.7, 1.35, .7), .25); c.glow += (.16 * np.exp(-((c.v - .25) / .035) ** 2) * band(.6, 1.75, x, .1))[..., None] * V(.9, 1, .9); c.lay(1 - step(-.66, -.62, x), rag * .9, .9)
    m.add(name, turned([(-.72, 0), (-.72, .15), (-.10, .165), (.30, .20), (.66, .43), (1.86, .43), (1.95, .34), (1.93, 0)], 9, tuple(at), R), W, body, space='weapon', flat=1.6)
    d = R[:, 0]; p = [at - d * .58, at - d * .86 + V(0, .03, .04), at - d * 1.16 + V(-.03, .16, .02), at - d * 1.34 + V(-.05, .36, -.02)]
    def cloth(c): c.lay(c.all, rag, .95); c.H += .03 * np.sin(c.v * 12.6 + c.s * 4); end = step(.66, .92, c.u); c.lay(end, rgb(60, 44, 36)); c.glow += (.9 * np.exp(-((c.u - .74) / .07) ** 2))[..., None] * rgb(255, 130, 40)
    m.add(name + '-rag', pipe(p, [.12, (.20, .12), (.24, .09), (.20, .06)], 6, close=(False, True)), W, cloth, space='weapon', fine=.9)
