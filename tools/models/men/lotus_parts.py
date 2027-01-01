# A woman of ours, on the same skeleton as the men: trunk, sleeves, trousers, boots, hands, head and hair, each a function that takes `m` and has numbers to turn. And what China's hacker has with her: an open jacket, a headset, a case with a lid.
#
# trunk() comes first: what lies over it (jacket, pouches, m.skirt, m.over_chest) finds its surface. Then sleeves, trousers, boots, hands, neck, head, and one of hair(...), with tail(...) or kerchief(...).
from body import *

# ---------------------------------------------------------------- by proportion out of the man's
def finer(m, f, make):
    """Whatever `make` adds goes through f(points) first: so the man's hands, boots and sleeves become hers, with their paint and their weights."""
    add = m.add; m.add = lambda name, net, *a, **k: add(name, f(np.asarray(net, float)), *a, **k)
    try: return make()
    finally: m.add = add
ARM = (1., 1.46, 1.84, 2.30, 2.80, 3.18, 3.50), (1.12, 1.40, 1.72, 2.08, 2.55, 3.02, 3.45)          # where rings of the man's sleeve go, closer together round her shoulder
def round_arm(*at):
    """Thickness along the arm, as (y, part of the man's)."""
    y, k = zip(*at)
    def f(N): s = np.interp(N[..., 1], y, k); return np.stack([-.05 + (N[..., 0] + .05) * s, N[..., 1], 11.45 + (N[..., 2] - 11.45) * s], -1)
    return f
def slim_arm(size=1., loose=1., cuff=False):
    """A sleeve that comes out from below the shoulder of her shirt or jacket and goes on in its line: the reach upwards, downwards, back and ahead, along the man's arm. It is widest where it meets the chest."""
    y = (1., 1.46, 1.84, 2.30, 2.80, 3.18, 3.95, 4.60, 5.10, 5.40, 5.72, 5.98); up, down, behind, ahead = (.14, .24, .31, .36, .37, .37, .36, .35, .33, .31, .36 if cuff else .30, .36 if cuff else .28), (.34, .42, .45, .42, .38, .37, .36, .35, .33, .31, .36 if cuff else .30, .36 if cuff else .28), (.60, .56, .49, .44, .41, .39, .38, .36, .34, .32, .36 if cuff else .30, .36 if cuff else .28), (.46, .48, .45, .42, .40, .39, .38, .36, .34, .32, .36 if cuff else .30, .36 if cuff else .28)
    man = (.50, .76, .78, .70, .63, .60, .56, .58, .56, .51, .49, .38)
    def f(N):
        q = N[..., 1]; r = np.interp(q, y, man) * (1 + (loose - 1) * step(1.6, 2.6, q)); grow = 1 + (size - 1) * step(1.6, 2.6, q); z = N[..., 2] - 11.45; k = lambda t: np.interp(q, y, t) / r * grow
        return np.stack([-.05 + (N[..., 0] + .05) * np.where(N[..., 0] > -.05, k(ahead), k(behind)), np.where(q < 3.5, np.interp(q, *ARM), q), 11.45 + z * np.where(z > 0, k(up), k(down))], -1)
    return f
def round_leg(*at, inner=.05):
    """Thickness along the leg, as (z, part of the man's). inner: so much nearer to each other at the hips. Their upper end stays within the trunk, also when they stand apart."""
    z, k = zip(*at)
    def f(N): s = np.interp(N[..., 2], z, k); return np.stack([N[..., 0] * s, .8 - inner * step(5., 7., N[..., 2]) - .07 * step(7.35, 8., N[..., 2]) + (N[..., 1] - .8) * s, N[..., 2]], -1)
    return f

def worn(m, cloth, make):
    """Made of another cloth (base, light, dark) than the rest."""
    if cloth is None: return make()
    L = m.look; keep = L['cloth']; n = len(m.parts); L['cloth'] = cloth; out = make(); L['cloth'] = keep
    for p in m.parts[n:]:
        def paint(c, old=p.paint): k, L['cloth'] = L['cloth'], cloth; old(c); L['cloth'] = k
        p.paint = paint
    return out

def sheen(p, colour, k, where):
    """A broad soft light on smooth cloth: as strong as k at where(Canvas) = 1."""
    def paint(c, old=p.paint): old(c); c.col = mix(c.col, colour, k * np.clip(where(c), 0, 1) * (c.team < .01) * (.75 + .5 * cloud(c.P, .9, 8, 2)))
    p.paint = paint; return p
def sleeves(m, cloth=None, size=1., until=5.98, name='sleeve', loose=.6, cuff=None, cap=None):
    """size: how thick from the upper arm down; loose: how deep its folds are. cuff: 'army' or a colour: turned back at the wrist. cap: the colour of a jacket's yoke, which goes on over the top of the arm and fades down it."""
    p = worn(m, cloth, lambda: finer(m, slim_arm(size, loose, cuff is not None), lambda: m.sleeves(until=until, name=name, army=False, loose=loose)))
    def paint(c, old=p.paint):
        old(c)
        if cap is not None: c.col = mix(c.col, cap, step(2.9, 1.8, c.y + .3 * np.cos(c.v * 2 * np.pi)))
        if cuff is not None: on = step(5.74, 5.77, c.y); c.H *= 1 - .7 * on; c.lay(on, ARMY if isinstance(cuff, str) else cuff, .9, .05, team=isinstance(cuff, str)); seam(c, c.y - 5.82, .022, .012, .08)
    p.paint = paint; return p
def forearms(m, start=3.9, size=1., **k): return finer(m, round_arm((3., .84 * size), (6., .84 * size)), lambda: m.forearms(start, **k))
def hands(m, size=1., glove=False):
    """Narrower and with shorter fingers. Without a glove the wrist goes into the cuff."""
    slim = round_arm((5.7, .86 * size), (8., .86 * size)) if glove else round_arm((5.70, .58 * size), (5.98, .58 * size), (6.08, .78 * size), (6.30, .76 * size), (8., .80 * size))
    finer(m, lambda N: slim(N) * V(1, 0, 1) + np.stack([0 * N[..., 1], np.minimum(N[..., 1], 6.6 + (N[..., 1] - 6.6) * .86), 0 * N[..., 1]], -1), lambda: m.hands(glove=glove))
LEG = dict(wide=((2.2, .84), (3.3, .80), (4.3, .80), (5.2, .82), (6.4, .90), (7.4, .93)), slim=((2.2, .68), (2.44, .53), (2.7, .60), (2.98, .60), (3.28, .63), (3.9, .65), (4.46, .67), (5., .70), (5.9, .74), (6.6, .80), (7.3, .86), (8.05, .80)))
def trousers(m, cloth=None, size=1., loose=1., bloused=True, slim=False):
    """slim: they lie close to the leg and go straight into the boots, without a blouse above them."""
    k = .35 if slim else loose; at = ((z, q * size / (1 + (k - 1) * step(8, 6.5, z) if slim else 1)) for z, q in LEG['slim' if slim else 'wide']); return worn(m, cloth, lambda: finer(m, round_leg(*at), lambda: m.trousers(loose=k, bloused=bloused or slim)))
def boots(m, size=1., laced=True):
    """A slim shaft and a small, narrow foot with a thin sole."""
    def f(N):
        x, y, z = N[..., 0], N[..., 1], N[..., 2]
        if np.ptp(x) < 2: return np.stack([-.05 + (x + .05) * .74 * size, .8 + (y - .8) * .70 * size, z], -1)
        return np.stack([-.58 + (x + .78) * .68 * size, .8 + (y - .8) * .55 * size, z * (.92 - .16 * step(.4, 1.8, x))], -1)
    finer(m, f, lambda: m.boots(laced=laced))

# ---------------------------------------------------------------- trunk
def form(waist=1., hips=1., chest=1., shoulders=1.):
    """Her trunk as rings: height, middle, to the front, to the back, half width, how boxy, lower at the sides."""
    h, w, c, s = hips, waist, chest, shoulders
    return [(6.84, 0, .16, .24, .22, 2.0, 0), (7.26, 0, .34, .56 * h, .74 * h, 2.1, 0), (7.66, 0, .66, .93 * h, 1.27 * h, 2.2, 0), (8.12, -.01, .85, .99 * h, 1.34 * h, 2.2, 0), (8.54, -.03, .84, .92 * h, 1.28 * h, 2.2, 0),
            (8.60, -.03, .90, .97 * w, 1.31 * w, 2.2, 0), (8.90, -.04, .87, .92 * w, 1.24 * w, 2.2, 0), (8.96, -.04, .85, .88 * w, 1.20 * w, 2.2, 0), (9.34, -.05, .87, .86 * w, 1.18 * w, 2.2, 0),
            (9.82, -.05, .93, .89, 1.21, 2.2, 0), (10.30, -.06, 1.00 * c, .92, 1.26, 2.3, 0), (10.72, -.07, 1.01 * c, .96, 1.32 * s, 2.3, -.05), (11.12, -.09, .94, .98, 1.38 * s, 2.3, -.16), (11.58, -.11, .76, .88, 1.40 * s, 2.8, -.02),
            (11.82, -.12, .58, .70, 1.18 * s, 2.3, -.12), (11.98, -.10, .44, .52, .58, 2.0, 0)]
TIP = lambda low, turn: np.array([low * abs(math.sin(math.radians(a))) ** 3 for a in turn])

def trunk(m, top=None, below=None, collar=.24, belt=True, buttons=True, over=None, **numbers):
    """Hips and a shirt tucked in below a belt. top: 'army', or its cloth; below: the cloth of the trousers. collar: how high it stands; 0: none."""
    L = m.look; m.form = R = form(**numbers); below = L['cloth'] if below is None else below; cloth = L['cloth'] if top in (None, 'army') else top
    if collar: R = R + [(11.98 + collar, -.05, .43, .45, .45, 2.0, 0), (11.98 + collar * .8, -.05, .36, .38, .38, 2.0, 0)]
    net = crumple(np.array([ring((cx, 0, z), f, b, w, w, n, COLS, TIP(d, COLS)) for z, cx, f, b, w, n, d in R]), 2, [(8.9, 10.2, .025)], 3)
    def paint(c):
        at = lambda i: c.p.lu * c.row(i); front = c.x > 0; c.lay(c.all, camo(c, *below, seed=7)); up = step(c.row(6) - .004, c.row(6) + .004, c.u); c.lay(up, ARMY if top == 'army' else camo(c, *cloth, seed=5, k=.5), .9, team=top == 'army'); drape(c, .03)
        folds(c, at(3), .5, 6, .04, .13, .8, (-.5, .5), seed=2); folds(c, at(8), .40, 6, .04, .12, .7, (-.4, .4), seed=4); folds(c, at(11), .5, 5, .03, .15, .9, (-.7, .7), seed=6)
        if buttons: on = front * (c.u > c.row(7)); c.lay(on * band(-.10, .10, c.y, .012), ARMY * .97 if top == 'army' else cloth[0] * 1.04, rise=.025, team=top == 'army'); [c.lay(on * (1 - step(.035, .055, np.hypot(c.y, c.z - z))), rgb(206, 206, 200), .6, .02) for z in np.arange(9.3, 11.5, .42)]
        if collar: n = len(m.form); seam(c, np.where(c.u > c.row(n - 2), c.s - at(n - 1), 9), .03, .03, .14); c.H -= .05 * front * (c.u > c.row(n - 1)) * np.exp(-(c.y / .05) ** 2)
        if belt: c.lay(c.rows(5, 7, .003), L['web'], rise=.03); c.lay(c.rows(5, 7, .003) * band(-.24, .24, c.y) * front, L['web'] * 1.35, .6, .03)
        if over: over(c)
    m.body = m.add('trunk', net, W_TRUNK, paint, fine=.9); return m.body
def collar(m, cloth=None, name='collar', top=12.27, wide=1., gap=16, points=.26, out=0.):
    """The turned-down collar of a shirt. cloth: 'army' or a colour; gap: degrees that it stands open before; points: how far its corners hang down; out: so much wider, to lie over a jacket's."""
    half = [gap, gap + 11, 48, 72, 96, 122, 150]; a = np.array(half + [180] + [360 - q for q in half[::-1]], float); cs = np.cos(np.radians(a)); tip = np.exp(-((np.minimum(a, 360 - a) - gap) / 20) ** 2); R = []; army = isinstance(cloth, str); C = m.look['cloth'][0] if cloth is None else cloth
    for z, q, k in ((top - .32, .47, 0), (top - .01, .43, 0), (top + .01, .49, .1), (top - .09 * wide, .60 * wide + out, .6), (top - .24 * wide, .73 * wide + out, 1.), (top - .28 * wide, .66 * wide + out, 1.)): P = ring((-.06, 0, z), q * (1.02 - .10 * k), q * 1.02, q * (1.02 + .06 * k), q * (1.02 + .06 * k), 2.0, a); P[:, 2] += -points * k * tip + .05 * np.clip(-cs, 0, 1) - .03 * np.clip(cs, 0, 1); R.append(P)
    for j in (0, -1): R[3][j] = (R[2][j] + R[4][j]) / 2; R[5][j] = R[4][j] - V(.05, 0, 0)          # its ends are flat
    def paint(c): c.lay(c.all, ARMY if army else C, .9, team=army); drape(c, .012, 1.2); seam(c, edge_of(c) - .07, .022, .012, .07)
    return m.add(name, np.array(R), W_NECK, paint, loop=False, fine=1., inside=(-.06, 0, 11.9))

def W_COAT(P):
    """As the trunk; below the belt half with the thigh on its side."""
    out = W_SPINE(P); d = .85 * step(8.5, 6.2, Z(P)); s = step(-.55, .55, Y(P)); out = {k: x * (1 - d) for k, x in out.items()}; out['leg_l'] = d * s; out['leg_r'] = d * (1 - s); return out
def jacket(m, to=6.7, cloth=None, yoke=None, lapel=None, trim=None, band_=None, gap=((6.5, 50), (7.6, 38), (8.7, 27), (9.6, 24), (10.4, 28), (11.1, 38), (11.6, 50), (12., 62)), thick=.08, flare=1.07, lapel_wide=1.):
    """An open jacket over the trunk. gap: how far it stands open, as (height, degrees from the middle). yoke, lapel, trim, band_: colours of shoulders, turned-down collar, edge, and the band at the waist of a short one ('army' too)."""
    L = m.look; C = L['cloth'] if cloth is None else cloth; z_, g_ = zip(*gap); paint_of = lambda q: (ARMY, True) if isinstance(q, str) else (q, None); g = (0, .07, .22, .38, .53, .68, .84, 1.)
    def row(z, cx, f, b, w, n, d, o):
        a0 = np.interp(z, z_, g_); half = [a0 + (180 - a0) * q for q in g]; a = [half[0] + 5] + half + [360 - q for q in half[-2::-1]] + [360 - half[0] - 5]; P = ring((cx, 0, z), f + o, b + o, w + o, w + o, n, a, TIP(d, a)); I = ring((cx, 0, z), f + .01, b + .01, w + .01, w + .01, n, a, TIP(d, a)); P[0], P[-1] = I[0], I[-1]; return P
    B = m.body.net; way = B[..., :2] - V(-.05, 0); under = step(3, 16, np.abs(np.degrees(np.arctan2(way[..., 1], way[..., 0]))) - np.interp(B[..., 2], z_, g_)) * step(8.5, 8.7, B[..., 2]) * step(.55, .75, np.linalg.norm(way, axis=-1)); B[..., :2] -= unit(way) * .07 * under[..., None]; B[..., 2] -= .14 * under * step(11., 11.4, B[..., 2])          # the shirt gives way where the jacket covers it
    F = m.form; hip = F[2]; at = lambda z: [np.interp(z, [q[0] for q in F], [q[i] for q in F]) for i in range(1, 7)]; short = to > 8.
    if short: cx, f, b, w, n, d = at(to); rows = [row(to, cx, f * flare, b * flare, w * flare, n, d, thick)] + [row(to + .16, *at(to + .16), thick + .02)] + [row(*q, thick) for q in F[7:13] if q[0] > to + .4]
    else: rows = [row(z, 0, hip[2] * k, hip[3] * k, hip[4] * k, 2.3, 0, thick + .05) for z, k in ((to, flare), ((to + hip[0]) / 2, 1 + (flare - 1) * .6))] + [row(*F[i], thick + .05) for i in (2, 3)] + [row(*F[i], thick) for i in (5, 7, 8, 9, 10, 11, 12)]
    rows += [row(*F[i], thick + .03 * (i == 14)) + V(0, 0, {13: .04, 14: .09, 15: .02}[i]) for i in (13, 14, 15)]
    hem = rows[0] * V(.94, .94, 1) + V(0, 0, .05); net = crumple(np.array([hem] + rows), 2, [(7.0, 8.4, .012), (8.9, 10.4, .022)], 9); high = net[..., 2].mean(1)
    def paint(c):
        c.lay(c.all, camo(c, *C, seed=11, k=.6)); at = lambda z: c.p.lu * np.interp(z, high[1:], c.p.ku[1:]); drape(c, .03); back = step(.1, -.3, c.x); folds(c, at(9.2), .5 if short else .7, 7, .05, .15, .9, (-.5, .5), seed=3); folds(c, at(10.8), .5, 5, .035, .15, .8, (-.7, .7), seed=8)
        e = np.minimum(c.t, c.p.lv - c.t); seam(c, c.y * (c.x < 0) + 9 * (c.x >= 0), .03); seam(c, c.s - at(to) - (.18 if short else .16), .03)
        if yoke is not None: y, army = paint_of(yoke); low_ = 10.92 - .10 * np.abs(c.y) ** 2; c.lay(step(-.015, .015, c.z + .55 * np.abs(c.y / 1.3) ** 3 - low_), y, .9, .03, team=army)
        if short: q, army = paint_of(C[2] if band_ is None else band_); c.lay(step(at(to) + .17, at(to) + .15, c.s), q, .9, .02, team=army); folds(c, at(8.9), .3, 9, .03, .10, .5, (-.2, .2), seed=6)          # a band holds it at the waist
        else:
            folds(c, at(7.4), .5, 4, .03, .18, .7, (.8, 1.6), seed=5); c.lay(back * band(8.66, 8.86, c.z, .015) * band(-.52, .52, c.y, .02), C[0] * 1.12, rise=.04)
            for s in (-1, 1): d = np.maximum(np.abs(c.y * s - 1.02) - .34, np.abs(c.z - 8.02 + .10 * (c.y * s - 1)) - .15); c.lay((1 - step(-.02, .02, d)) * (c.x > 0), C[0] * 1.10, rise=.04)          # a flap pocket on each side
        if trim is not None: q, army = paint_of(trim); c.lay(band(.02, .15, e, .01) * (c.z < 11.2), q, .8, .025, team=army)
    J = m.coat = m.add('jacket', net, W_COAT, paint, loop=False, fine=.95, inside=(-.05, 0, 9.5))
    if lapel is None: return J
    # collar and lapels in one strip, from one end below the chest round the neck to the other. Across: under its roll, the roll, the fall, its border
    k = lapel_wide; roll, fall = [], []
    for z, w in ((9.72, .10), (10.12, .34 * k), (10.56, .54 * k), (11.0, .70 * k), (11.36, .74 * k)):
        a = math.radians(np.interp(z, z_, g_)); p, nn = J.near(V(1.1 * math.cos(a), 1.35 * math.sin(a), z)); roll.append((p, nn)); q, nq = J.near(p + V(-.22 * w, w, .10 * w)); fall.append((q, nq))
    for p, q in (((.20, .72, 11.90), (.20, 1.06, 11.72)), ((-.10, .64, 11.97), (-.18, 1.04, 11.74)), ((-.42, .52, 11.99), (-.66, .88, 11.74)), ((-.58, .24, 12.00), (-.90, .41, 11.72)), ((-.62, 0, 12.00), (-.95, 0, 11.72))): a = V(*p); roll.append((a, unit(a - V(-.08, 0, 11.6)))); fall.append(J.near(V(*q)))
    half = []
    for (p, n1), (q, n2) in zip(roll, fall):
        t = unit(p - q); o = (p + q) / 2 + unit(n1 + n2) * .10; on, n = J.near(o); o = o + n * max(0, .13 - (o - on) @ n); half.append([p + t * .03 - n1 * .07, p + t * .07 + n1 * .07, o, q + n2 * .10, q - n2 * .03])
    half = np.array(half); S = np.concatenate([half, half[-2::-1] * V(1, -1, 1)]); colour, army = paint_of(lapel)
    def strip(c): c.lay(c.all, colour, .9, team=army); drape(c, .015, 1.2); seam(c, c.p.lv * c.p.kv[3] - c.t - .07, .025, .014, .08)
    m.add('lapel', S, W_COAT, strip, loop=False, fine=1., inside=(-.05, 0, 11.0)); return J

def skirt(m, size=1., **k):
    """What hangs down below her belt: m.skirt, narrower at the waist."""
    return finer(m, lambda N: N * np.stack([(q := np.interp(N[..., 2], (7.3, 8.72), (.95 * size, .84 * size))), q, 0 * q + 1], -1), lambda: m.skirt(**k))

# ---------------------------------------------------------------- head and hair
def neck(m, name='neck', size=1.): finer(m, lambda N: np.stack([-.04 + (N[..., 0] + .04) * .74 * size, N[..., 1] * .74 * size, N[..., 2]], -1), lambda: m.neck(name))
FACE = sides(9, 21, 35, 54, 78, 104, 140)
def head(m, name='head', jaw=1., cheek=1., nose=1., lips=1., eyes=1., mood=.1, age=0., skin=None, hair=None, lip=None, fine=1.9, ears=False):
    """A finer face: oval, a small chin and nose, larger eyes below thin brows. It is open above: hair or a cloth lies over it. mood: corners of mouth and brows. age: 0 young, 1 old."""
    L = m.look; SKIN = L['skin'] if skin is None else skin; HAIR = L['hair'] if hair is None else hair; LIP = SKIN * V(.86, .60, .56) if lip is None else lip; J = jaw
    #     z     front, half width, back   in the middle, beside it, at the eye, its outer end, the cheek: more or less than the oval
    R = [(12.28, .05, .32, .44, 0, 0, 0, 0, 0), (12.42, .30, .33 * J, .56, 0, 0, 0, 0, 0), (12.50, .47, .35 * J, .62, .02, .015, 0, -.03, 0), (12.60, .525, .42 * J, .69, .03, .02, 0, -.01, 0), (12.73, .53, .505 * J, .75, -.008, -.005, 0, 0, 0), (12.83, .54, .56, .79, .035 * lips, .025 * lips, 0, 0, 0), (12.90, .55, .595, .81, .045 * lips, .03 * lips, 0, .005, 0),
         (12.98, .555, .63, .82, 0, .005, 0, .012, 0), (13.06, .56, .65, .84, .135 * nose, .045, 0, .02 * cheek, .01), (13.15, .56, .665, .85, .12 * nose, .02, 0, .035 * cheek, .02), (13.27, .56, .675, .86, .05, -.012, -.03, .015, .015), (13.36, .56, .675, .86, .01, -.028, -.05, -.005, .01), (13.46, .565, .675, .86, -.005, -.012, -.03, 0, 0), (13.55, .575, .675, .86, 0, .008, .012, .012, 0), (13.78, .555, .66, .85, 0, 0, 0, 0, 0), (14.02, .44, .59, .78, 0, 0, 0, 0, 0)]
    N = []
    for z, f, w, b, *d in R:
        P = ring((-.02, 0, z), f, b, w, w, 2.25, FACE)
        for j, a in enumerate(FACE): P[j, 0] += np.interp(abs(a), [0, 9, 21, 35, 54, 78], [*d, 0]) if abs(a) < 78 else 0
        N.append(P)
    def paint(c):
        y, z, x = np.abs(c.y), c.z, c.x; c.open = .45; c.lay(c.all, SKIN * .97, .7); f = step(.05, .35, x); ey, ez = .262, 13.355
        c.col = mix(c.col, SKIN * V(1.04, .87, .81), .45 * np.exp(-((z - 13.05) / .15) ** 2 - ((y - .38) / .17) ** 2) * f); c.col = mix(c.col, SKIN * V(1.02, .88, .80), .3 * np.exp(-((z - 13.03) / .07) ** 2 - (y / .11) ** 2) * f); c.col = mix(c.col, SKIN * .93, .35 * step(12.66, 12.48, z))
        # mouth: a bow above, fuller below
        m_ = 12.862 + (mood * .10) * (y / .2) ** 2; up = m_ + .050 * lips * (1 - (y / .205) ** 2) - .014 * np.exp(-(y / .035) ** 2); down = m_ - .062 * lips * (1 - (y / .19) ** 2); on = f * step(.215, .17, y) * step(-.008, .008, up - z) * step(-.008, .008, z - down); c.lay(.8 * on, LIP); c.H += .012 * on
        c.col = c.col * (1 - .55 * f * np.exp(-((z - m_) / .011) ** 2) * step(.22, .17, y))[..., None]; c.H -= .010 * np.exp(-((z - m_) / .02) ** 2) * step(.22, .17, y) * f; c.col = c.col * (1 - .10 * np.exp(-((z - 12.755) / .035) ** 2 - (y / .15) ** 2) * f)[..., None]
        c.col = c.col * (1 - .50 * (np.exp(-((z - 13.018) / .014) ** 2 - ((y - .060) / .020) ** 2) * f))[..., None]; c.col = c.col * (1 - .08 * np.exp(-((y - .135 + (z - 13.06) * .2) / .035) ** 2) * band(13.03, 13.44, z, .05) * f)[..., None]
        # eyes: an almond, the lid's line above it, a fold over that
        q = (y - ey) / (.140 * eyes); rise = .012 * q; hi = ez + rise + .057 * eyes * np.sqrt(np.clip(1 - q ** 2, 0, 1)) * (1 - .12 * q); lo = ez + rise - .045 * eyes * np.sqrt(np.clip(1 - q ** 2, 0, 1)); on = f * step(1.0, .93, np.abs(q)) * step(-.007, .007, hi - z) * step(-.007, .007, z - lo)
        c.lay(on, rgb(228, 224, 216), .4); r = np.hypot(y - ey + .004, z - ez - .010); c.lay(on * (1 - step(.050, .062, r)), rgb(74, 52, 38), .3); c.lay(on * (1 - step(.022, .032, r)), rgb(28, 22, 20), .3); c.glow += (on * (1 - step(.008, .018, np.hypot(c.y - ey * np.sign(c.y) - .018, z - ez - .030))) * .5)[..., None] * V(1, 1, 1)
        c.col = c.col * (1 - .22 * f * np.exp(-((z - hi - .035) / .035) ** 2) * step(1.15, .8, np.abs(q)))[..., None]; c.lay(.9 * f * band(-.012, .020, z - hi, .008) * step(1.16, .98, np.abs(q - .06)), HAIR * .55); c.col = c.col * (1 - .22 * f * np.exp(-((z - lo + .008) / .014) ** 2) * step(1.05, .8, np.abs(q)))[..., None]
        b = z - 13.515 - .030 * (1 - ((y - .29) / .17) ** 2) - (.27 - y) * mood * .15; c.lay(.8 * f * band(-.018, .020, b, .012) * band(.125, .445, y, .03), HAIR, rise=.01)
        if age:          # from the nose to the mouth, over the brow, beside the eye
            for d, near in ((y - .25 - (13.02 - z) * .42, np.exp(-((z - 12.94) / .07) ** 4)), (z - 13.68 - .02 * np.cos(y * 9), np.exp(-(y / .30) ** 4)), (z - 13.31 - (y - .42) * .5, np.exp(-((y - .46) / .05) ** 4))): q = np.exp(-(d / .022) ** 2) * near * f * age; c.col = c.col * (1 - .20 * q)[..., None]; c.H -= .008 * q
            c.col = c.col * (1 - .10 * age * np.exp(-((z - 13.10) / .10) ** 2 - ((y - .42) / .10) ** 2) * f)[..., None]
        c.lay(np.maximum(step(13.80, 13.90, z + .22 * step(.25, -.25, x)), step(-.28, -.42, x) * step(-.04, .05, z - 12.84 - .8 * np.maximum(x + .58, 0))), HAIR)
    m.add(name, np.array(N), HEAD, paint, fine=fine)
    if ears: finer(m, lambda P: np.stack([P[..., 0] * .9, .665 + (P[..., 1] - .74) * .8, 13.18 + (P[..., 2] - 13.16) * .88], -1), lambda: m.ears(name + '-ear', SKIN))

def strands(c, colour, round_=None, seed=4, soft=1.):
    """Hair: broad locks that run along the rows, and one soft light round the crown. round_: the way round, as an angle."""
    t = c.v * 2 * np.pi if round_ is None else round_; q = lambda k, l: np.stack([np.cos(t) * k, np.sin(t) * k, c.s * l], -1); n, k = noise(q(3.2, .35), 1., seed), noise(q(8., .5), 1., seed + 3)
    c.lay(c.all, colour, .75); far = step(1., .80, c.u) if c.p.net[-1].std(0).max() < .01 else 1.; c.H += far * (.06 * (n - .5) + .022 * (k - .5)); c.col = c.col * (.95 + far * (.24 * n + .10 * k - .11))[..., None]; c.glow += (.10 * soft * np.exp(-((c.z - 13.95 - .05 * n) / .13) ** 2) * (.6 + .4 * k))[..., None] * mix(V(1, 1, 1), colour / max(colour.max(), .01), .35)

SKULL = ((12.3, .30, .50, .60), (12.55, .44, .60, .70), (12.8, .55, .78, .77), (13.1, .60, .90, .795), (13.45, .625, .94, .79), (13.75, .635, .93, .765), (13.95, .60, .88, .71), (14.12, .50, .74, .59), (14.25, .34, .52, .41), (14.33, .16, .26, .20), (14.36, 0, 0, 0))          # the outside of her hair: height, front, back, half width
LOCKS = sides(13, 26, 37, 46, 56, 70, 90, 112, 135, 158)
def hair(m, name='hair', cut=12.62, nape=12.74, fringe=13.66, sweep=.10, face=(37, 50), volume=1., turned_in=.10, bell=0., thick=.13, colour=None, bones=None, fine=1.15):
    """Hair that lies over the head and hangs down to `cut` beside the face and `nape` behind. fringe: its border on the forehead, sweep: so much higher on her right. face: between these degrees it falls from the forehead to the cut. volume: how far it stands off.
    bell: so much wider down where it is cut. thick: how thick its border is. Tied back: see tied(). Long: cut=11.9, nape=11.5, face=(40, 54), turned_in=0."""
    C = m.look['hair'] if colour is None else colour; a = np.array(LOCKS, float); s = np.abs(a); z_, f_, b_, w_ = np.array(SKULL).T; fall = step(face[0], face[1], s); long_ = step(12.5, 12.0, min(cut, nape)); z_ = np.r_[11.3, z_]; f_, b_, w_ = np.r_[.72, f_], np.r_[1.14, b_], np.r_[.84, w_]; wide = bell * step(13.5, 12.4, z_) + (bell > 0) * .10 * (z_ < 12.4); w_ = w_ + wide; b_ = b_ + 1.2 * wide; f_[1:3] += long_ * V(.28, .12); b_[1:4] += long_ * V(.52, .32, .10); w_[1:3] += long_ * V(.20, .08); back = step(80, 165, s); rim = (fringe - sweep * np.sin(np.radians(a * 2.)) * (s < 80)) * (1 - fall) + fall * (cut + (nape - cut) * back); R = []
    for t, out in [(.06, -thick), (0, -.015), (.10, .015), (.24, .02), (.40, .015), (.56, 0), (.70, 0), (.82, 0), (.91, 0), (.97, 0), (1., 0)]:
        z = rim + (14.36 - rim) * t; at = np.maximum(z, 11.3); k = volume + out - turned_in * step(13.0, 12.5, z) * (t < .2); f, b, w = (np.interp(at, z_, q) * k for q in (f_, b_, w_)); p = lambda q: np.sign(q) * np.abs(q) ** (2 / 2.2); q = np.radians(a); R.append(np.stack([-.05 + p(np.cos(q)) * np.where(np.cos(q) > 0, f, b), p(np.sin(q)) * w, z], 1))
    def paint(c): strands(c, C); d = c.s - c.p.lu * c.row(1); c.col = c.col * (1 - .25 * step(.10, 0, d))[..., None]; c.H -= .05 * np.exp(-((c.y + .20) / .035) ** 2) * band(-.2, 2, c.x, .15) * (c.z > 13.7)
    return m.add(name, np.array(R), HEAD if bones is None else bones, paint, fine=fine)
def tied(m, name='hair', **k): return hair(m, name, **{**dict(cut=13.34, nape=12.86, fringe=13.90, sweep=0., face=(40, 70), volume=.96, turned_in=0., thick=.05), **k})          # combed back and open at the ears: with tail(...), or m's ears alone
def tail(m, name='tail', at=(-.92, 0, 13.55), to=(-1.16, 0, 11.7), thick=.24, colour=None, tie=None, knot=False):
    """What is tied together behind: a tail that hangs to `to`, or with `knot` a bun at `at`."""
    C = m.look['hair'] if colour is None else colour; tie = m.look['web'] if tie is None else tie; a, b = V(*at), V(*to)
    if knot: m.add(name, pipe([a + V(.14, 0, .05), a + V(-.02, 0, .02), a + V(-.20, 0, -.02), a + V(-.36, 0, -.06)], [thick * .7, thick * 1.35, thick * 1.35, thick * .7], 9, up=(0, 1, 0), close=(False, True)), HEAD, lambda c: strands(c, C, c.v * 6.3 + c.s * 2.5, soft=.0), fine=1.1); return
    t = np.linspace(0, 1, 6); P = a + (b - a) * t[:, None] + np.stack([-.22 * np.sin(np.pi * t ** .8), 0 * t, .05 * np.sin(np.pi * t)], 1); P[0] = a + V(.16, 0, .04)
    def paint(c): strands(c, C, soft=0); on = band(c.row(0) + .30 * c.row(1), c.row(1) + .2 * (c.row(2) - c.row(1)), c.u, .01); c.lay(on, tie, .9, .03)
    m.add(name, pipe(P, [(thick * k, thick * k * .8) for k in (.50, .62, 1.0, 1.05, .85, .45)], 8, up=(0, 1, 0), close=(False, True)), chain(('chest',), ('head', Z, 12.1, 13.4)), paint, fine=1.1)
def kerchief(m, name='kerchief', cloth=None, army=False, front=13.74, back=12.0, tied='chin', drop=0.):
    """A cloth over her head, laid round the face. tied: 'chin' (its ends below the chin) or 'nape' (ears and neck free, its tip behind). drop: how far it falls over shoulders and back."""
    C = m.look['scarf'] if cloth is None else cloth; a = np.array(LOCKS, float); s = np.abs(a); z_, f_, b_, w_ = np.array(SKULL).T; nape = tied == 'nape'; fall = step(34, 52, s) if not nape else 0 * s; low = np.full(len(a), 12.42 - drop * .6) if not nape else front; rim = front * (1 - fall) + fall * low
    rim = rim * (1 - step(70, 120, s)) + step(70, 120, s) * ((back - drop) if not nape else (front + (12.95 - front) * step(70, 165, s))); R = []
    for t, out in [(.03, -.06), (0, .03), (.10, .07), (.24, .075), (.40, .07), (.56, .06), (.70, .05), (.82, .04), (.92, .03), (1., 0.)]:
        z = rim + (14.45 - rim) * t; at = np.clip(z - .07 * step(13.6, 14.3, z), 12.55, 14.36); wide = np.maximum(12.7 - z, 0) * (.28 if drop == 0 else .42); f, b, w = (np.interp(at, z_, q) * (1 + out) + e * wide for q, e in ((f_, .5), (b_, .45), (w_, 1.))); p = lambda q: np.sign(q) * np.abs(q) ** (2 / 2.15); q = np.radians(a * (1 - (0 if nape else .50) * step(13.0, 12.45, z) * step(110, 60, s))); R.append(np.stack([-.05 + p(np.cos(q)) * np.where(np.cos(q) > 0, f, b) * (t < 1), p(np.sin(q)) * w * (t < 1), z], 1))
    def paint(c): c.lay(c.all, ARMY if army else camo(c, *C, seed=3, k=.5), .9, team=army); drape(c, .04, 1.1, (1, 1, .6)); t = c.v * 2 * np.pi; [folds(c, c.p.lu * .35, 1.0, 6, .05, .14, 1.0, (-.9, .9), seed=k) for k in (4, 9)]; c.H *= step(1., .8, c.u); seam(c, c.s - c.p.lu * c.row(1) - .10, .025, .015, .08)
    w = HEAD if nape else chain(('chest',), ('neck', Z, 11.5, 12.1), ('head', Z, 12.1, 12.9)); m.add(name, np.array(R), w, paint, fine=1.1); ends = lambda c: (c.lay(c.all, ARMY if army else C[0], .9, team=army), drape(c, .03))
    if nape: m.add(name + '-knot', pipe([(-.90, 0, 13.16), (-1.06, 0, 12.98), (-1.14, .05, 12.66), (-1.15, .07, 12.36)], [(.10, .12), (.16, .10), (.24, .05), (.26, .03)], 6, up=(0, 1, 0), close=(True, True)), chain(('chest',), ('head', Z, 12., 12.9)), ends)
    else: m.add(name + '-chin', np.array([ring((-.02, 0, 0), f, b, w, w, 2.1, round_(12)) + V(0, 0, 1) * (z - .16 * np.clip(np.cos(np.radians(round_(12))), 0, 1))[:, None] for z, f, b, w in ((12.58, .34, .5, .50), (12.52, .58, .7, .64), (12.28, .62, .8, .72), (12.00, .74, .9, .86), (11.96, .60, .7, .70))]), w, ends, fine=.9)

# ---------------------------------------------------------------- what Black Lotus has with her
def headset(m, name='headset', shell=rgb(150, 158, 168), soft=rgb(58, 62, 70), cups=None, wide=.80, top=14.40, mike=True):
    """A band over her hair, a cup on each ear, and from the left one a thin arm with a microphone before the corner of her mouth. cups: 'army' or a colour for their outer side."""
    a = np.radians(np.linspace(-4, 184, 13)); m.add(name + '-band', pipe([(-.10, wide * 1.04 * math.cos(t), 13.20 + (top - 13.20) * max(math.sin(t), 0) ** .86) for t in a], [(.13, .05)] * 13, 6, up=(1, 0, 0), close=(False, False), turn=30), HEAD, plain(shell, .7), fine=.9)
    c0 = V(-.08, wide + .02, 13.17); R = about('z', 90)
    def cup(c):
        c.lay(c.all, soft, .9); on = step(c.row(3) - .01, c.row(3) + .01, c.u); c.lay(on, shell, .7, .02)
        if cups is not None: c.lay(step(c.row(4) + .01, c.row(4) + .03, c.u), ARMY if cups == 'army' else cups, .8, .015, team=cups == 'army')
    m.add(name + '-cup', turned([(-.10, .20), (-.02, .29), (.08, .29), (.11, .25), (.19, .24), (.22, .17), (.22, 0)], 12, tuple(c0), R @ about('x', 0)), HEAD, cup, both=True, fine=1.2)
    if mike: m.add(name + '-arm', pipe([(.02, wide + .17, 13.06), (.26, wide + .13, 12.90), (.50, wide - .08, 12.80), (.68, wide - .34, 12.78)], [.030, .026, .026, .026], 5), HEAD, plain(soft * 1.1, .8), fine=.5); m.add(name + '-mike', turned([(-.10, 0), (-.08, .05), (0, .075), (.08, .05), (.10, 0)], 7, (.72, wide - .42, 12.78), about('z', -52)), HEAD, plain(soft * .8), fine=.9)

def case(m, colour=rgb(38, 48, 88), edge=rgb(104, 114, 138), deck=rgb(70, 74, 84), key=rgb(132, 138, 148), screen=(rgb(22, 52, 66), rgb(96, 184, 176)), long_=4.4, thick=.9, high=(-2.9, -.47)):
    """A flat case with a handle: its left half is the lid, hangs on `load` and turns about the edge at the bottom. Inside keys, and in the lid a picture. 0 in the handle, x along it."""
    z0, z1 = high; x0, x1, h = -long_ / 2, long_ / 2, thick / 2; tall = z1 - z0; seat('load', 'weapon', (0, 0, z0)); seat('muzzle', 'weapon', (x1, 0, (z0 + z1) / 2)); inner = lambda c, s: (c.LN[..., 1] * s > .9) * 1.
    def shell(c, zc):
        c.lay(c.all, colour, .8); light(c, .10); e = np.minimum(np.minimum(c.a - x0, x1 - c.a), np.minimum(c.c - zc, zc + tall - c.c)); side = np.abs(c.LN[..., 1]) > .9; c.lay(side * band(.16, .22, e, .012), colour * .8, rise=-.03)
        corner = np.maximum(.42 - (np.minimum(c.a - x0, x1 - c.a) + np.minimum(c.c - zc, zc + tall - c.c)), -1); c.lay(step(-.02, .02, corner), edge, .7, .03); rim = (1 - step(.05, .08, np.abs(c.b))) * (1 - side); c.lay(rim, edge * .9, .7, .02)
    def keys(c):
        shell(c, z0); on = inner(c, 1); u, v = c.a / (long_ / 2), (c.c - z0) / tall; c.lay(on, deck, .85);
        # rows of keys, a smaller field beside them, and the long one on her side, where the handle is
        kx, kz = (u * .5 + .5) * 15, (.74 - v) / .56 * 5; cell = np.maximum(np.abs(kx % 1 - .5), np.abs(kz % 1 - .5)); pad = (kz > 0) * (kz < 5) * band(1.0, 11.0, kx, .01) + (kz > 0) * (kz < 5) * band(11.99, 14.0, kx, .01); c.lay(on * pad * (1 - step(.36, .42, cell)), key, .8, .035)
        bar = np.maximum(np.abs(kx - 6) - 2.5, np.abs(kz + .7) * 1.2 - .42); c.lay(on * (1 - step(-.03, .03, bar)), key * 1.02, .8, .035)
    def picture(c):
        shell(c, 0); on = inner(c, -1); u, v = c.a / (long_ / 2), c.c / tall; d = np.maximum(np.abs(u) - .80, np.abs(v - .53) * 2 - .74); c.lay(on, deck, .85); glass_ = on * (1 - step(-.015, .015, d)); c.lay(glass_, screen[0], .5, -.03); k = glass_ * (d < -.06)
        # a soft map in lines and fields, no letters
        n = cloud(np.stack([u * 2.4, v * 2.6, 0 * u], -1), 1.1, 6, 3); land = step(.50, .54, n); c.glow += (k * (.34 + .46 * land))[..., None] * screen[1] * .8; grid = np.maximum(np.exp(-(((u * 4 + .5) % 1 - .5) / .035) ** 2), np.exp(-(((v * 5 + .5) % 1 - .5) / .045) ** 2)); c.glow += (k * grid * .12)[..., None] * screen[1]; c.open = .6
        c.glow += (k * (1 - step(.05, .07, np.hypot((u - .25) * 1.7, v - .6))))[..., None] * rgb(230, 170, 90) * .8
    m.add('case', block([x0, x1], -h, -.004, z0, z1, .07), solid('weapon'), keys, space='weapon', flat=3, fine=.85); m.add('case-lid', block([x0, x1], .004, h, 0, tall, .07), solid('load'), picture, space='load', flat=3, fine=.85)
    grip = lambda c: (c.lay(c.all, deck * .8, .9), c.lay(1 - band(-.42, .42, c.a, .03), edge, .7)); m.add('case-handle', pipe([(-.66, -.2, z1 - .03), (-.62, -.17, -.12), (-.46, -.06, .0), (0, 0, .0), (.46, -.06, .0), (.62, -.17, -.12), (.66, -.2, z1 - .03)], [(.10, .09)] * 2 + [(.12, .11)] * 3 + [(.10, .09)] * 2, 6, up=(0, 1, 0), close=(False, False)), solid('weapon'), grip, space='weapon', fine=.6)
    def lock(c): c.lay(c.all, edge * 1.1, .6)
    for i, x in enumerate((-1.25, 1.25)): m.add(f'case-lock{i}', block([x - .16, x + .16], h - .28, h + .05, tall - .34, tall + .04, .03), solid('load'), lock, space='load', flat=3, fine=.5)
