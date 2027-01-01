# What the Americans of the field have beyond body.py and weapons.py: a suit of rags with its hood, bare arms, an open waistcoat, a knife, a sniper's rifle and a heavy one. Functions that take `m`, as those of Man do.
from body import *

MOSS = (rgb(128, 156, 32), rgb(168, 180, 60), rgb(44, 62, 24), rgb(174, 164, 84))          # green, light, dark, straw
DUSK = (rgb(104, 120, 38), rgb(134, 144, 56), rgb(54, 70, 28), rgb(134, 124, 64))          # the same for what stands out into the light: arms, rifle
SHARE = (.20, .38, .32, .10)          # how much of each: little of the middle, so that dark lies beside light

# ---------------------------------------------------------------- rags
def torn(net, notch=.45, rough=.25, out=.12, seed=1, loop=True):
    """The last row of a smooth net becomes teeth: each second column hangs down as a tip, one longer than the other, those between end at `notch`. Needs an even number of columns (loop), or an odd one."""
    g = np.random.default_rng(seed); N = np.array(net, float); mid = N[-2].mean(0); n = N.shape[1]
    for i in range(1, len(N)):          # no two of one width
        e = np.roll(N[i], -1, 0) - np.roll(N[i], 1, 0); e = e if loop else e * (np.arange(n) % (n - 1) > 0)[:, None]; N[i] += e * (g.uniform(-.16, .16, n) * (np.arange(n) % 2 == 0))[:, None]
    a, b = N[-2].copy(), N[-1].copy()
    for j in range(n):
        if j % 2 == 0: N[-1, j] = a[j] + (b[j] - a[j]) * notch * g.uniform(.6, 1.2); continue
        side = (b[(j + 1) % n] - b[j - 1]) * g.uniform(-.28, .28); N[-1, j] = a[j] + (b[j] - a[j]) * (1 + g.uniform(-rough, rough)) + side + unit((b[j] - mid) * V(1, 1, .3)) * g.uniform(-.3, 1) * out
    return N
def moss(colours=MOSS, seed=1, root=.46):
    """Paint of rags: each tooth a piece of cloth of its own green with a fold down its middle, dark where it comes out from below the next ones."""
    def paint(c):
        g = np.random.default_rng(seed); cols = c.p.net.shape[1]; k = np.interp(c.v, np.r_[c.p.kv, 1.] if c.p.loop else c.p.kv, np.arange(cols + (1 if c.p.loop else 0))) / 2; n = cols // 2; i = np.minimum(k.astype(int), n - 1); f = k - i
        pick = g.choice(len(colours), n, p=SHARE); C = (np.array(colours)[pick] * g.uniform(.80, 1.10, n)[:, None])[i]; C = mix(C, np.broadcast_to(colours[0], C.shape), .08 + 0 * f); C = mix(C, colours[2], .55 * step(.50, .62, cloud(c.P * V(1, 1, .8), .55, 41, 2)))
        c.lay(c.all, C, .95)
        t = (f - .5) * 2; c.H += .03 * np.cos(t * np.pi * .5) + .010 * np.cos(2 * np.pi * (f * 1.5 + .10 * np.sin(c.s * 2.2 + i * 1.7))); edge = step(.45, 1., np.abs(t)) * step(.05, .45, c.u); c.open = .3
        c.col = c.col * ((root + (1.06 - root) * step(0, .70, c.u)) * (1 - .22 * edge) * (.93 + .12 * noise(np.stack([k * 1.5, c.s * .8, 0 * k + seed], -1), 1.)))[..., None]
    return paint
def rags(m, name, net, bones, seed=1, colours=MOSS, root=.46, notch=.26, rough=.34, out=.26, loop=True, fine=.62, **k):
    """A row of rags out of a smooth net from where they are sewn on to where they end."""
    return m.add(name, torn(net, notch, rough, out, seed, loop), bones, moss(colours, seed, root), loop=loop, fine=fine, **k)
def tatters(c, colours=MOSS, high=1.05, wide=.50, seed=3):
    """The same rags painted on what lies below them, so that the suit has no bare place where it opens."""
    n = max(3, round(c.p.lv / wide)); g = np.random.default_rng(seed); pick = g.choice(len(colours), (64, n), p=SHARE); tone = g.uniform(.80, 1.05, (64, n)); t = c.t / c.p.lv * n; best = np.broadcast_to(colours[2] * .55, c.P.shape).copy()
    for lag in (1, 0):          # the row above hangs over the one below
        r = np.floor(c.s / high).astype(int) + lag - 1; u = c.s / high - np.floor(c.s / high) + 1 - lag; q = t + .5 * (r % 2); i = np.floor(q).astype(int) % n; x = (q % 1 - .5) * 2; k = np.clip(r + 2, 0, 63); on = step(.06, -.06, np.abs(x) - 1.15 * (1 - np.clip((u - .55) / .85, 0, 1))) * (u < 1.4)
        C = np.array(colours)[pick[k, i]] * (tone[k, i] * (.62 + .38 * step(0, .8, u)) * (1 - .22 * np.abs(x) ** 3))[..., None]; best = mix(best, C, on); c.H += .03 * on * np.cos(x * np.pi / 2)
    c.lay(c.all, best, .95)
def turn_back(teeth, span=180):
    """Angles for so many teeth: all round him, or over his back from side to side, `span` to each."""
    return round_(2 * teeth) if span == 180 else list(np.linspace(180 - span, 180 + span, 2 * teeth + 1))

def W_CAPE(P):
    """What hangs from the shoulders to the calves: the spine, and below the hips each half with its leg, behind him only half as far: there it hangs free of the knee."""
    back = step(.2, -1., X(P)); out = W_SPINE(P); d = (.9 - .35 * back) * step(8.3, 6.2, Z(P)); s = step(-.6, .6, Y(P)); k = (.75 - .45 * back) * step(4.9, 3.2, Z(P)); out = {b: x * (1 - d) for b, x in out.items()}
    for side, x in (('_l', s), ('_r', 1 - s)): out['leg' + side] = d * x * (1 - k); out['shin' + side] = d * x * k
    return out
def W_MANTLE(P):
    """Over the shoulders: where it lies on an arm it goes with the arm."""
    out = W_SPINE(P); y = np.abs(Y(P)); t = step(1.1, 2.1, y) * step(10.7, 11.6, Z(P)) * step(-1.5, -.6, X(P)); out = {b: x * (1 - t) for b, x in out.items()}; out['arm_l'] = t * (Y(P) > 0); out['arm_r'] = t * (Y(P) <= 0); return out
W_HOOD = chain(('chest',), ('neck', Z, 11.9, 12.5), ('head', Z, 12.4, 13.2))

def hood(m, name='hood', cloth=None):
    """A wide hood of cloth whose peak juts out over his brow: its hem in the army's colour frames the face, a calm field of cloth lies on top, and it falls down his back without a neck."""
    C = (rgb(128, 140, 46), rgb(152, 160, 60), rgb(84, 102, 34)) if cloth is None else cloth; q = np.array([0, .18, .36, .54, .70, .85, 1]); R = []
    #    x, z of its top; x, half width, z beside the temples; the same where it lies on the shoulders
    for xt, zt, xs, ys, zs, xl, yl, zl in [(.35, 14.18, .20, .86, 13.4, .25, .84, 12.5), (1.26, 13.84, .80, .92, 13.34, .70, .84, 12.2), (1.44, 13.88, .96, 1.02, 13.34, .84, .94, 12.1), (1.38, 14.06, .88, 1.12, 13.40, .72, 1.05, 12.05), (1.06, 14.33, .58, 1.21, 13.46, .44, 1.18, 12.0),
                                           (.45, 14.70, .12, 1.30, 13.50, .0, 1.34, 11.95), (-.35, 14.84, -.48, 1.28, 13.50, -.58, 1.40, 11.9), (-1.06, 14.54, -1.06, 1.08, 13.35, -1.2, 1.24, 11.85), (-1.54, 13.8, -1.48, .72, 13.0, -1.7, .88, 11.8), (-1.78, 12.8, -1.74, .36, 12.4, -1.95, .46, 11.75)]:
        a = np.minimum(q / .7, 1) * np.pi / 2; d = np.clip((q - .7) / .3, 0, 1); half = np.stack([xs + (xt - xs) * np.cos(a) + (xl - xs) * d, ys * np.sin(a) ** .92 + (yl - ys) * d, zs + (zt - zs) * np.cos(a) + (zl - zs) * d], 1); R.append(np.r_[half[::-1], half[1:] * V(1, -1, 1)])
    def paint(c):
        c.lay(c.all, camo(c, *C, size=.8, seed=5, k=.8)); drape(c, .05, 1.0, (1, 1, 1)); folds(c, c.p.lu * .62, .8, 7, .04, .13, 1.0, (-.3, .3), seed=7); seam(c, np.where(c.u > c.row(4), c.y, 9), .035, .02, .14)
        c.col = c.col * (1 - .66 * (1 - step(c.row(1) - .02, c.row(1) + .01, c.u)))[..., None]; on = band(c.row(1) + .004, c.row(3) + .8 * (c.row(4) - c.row(3)), c.u, .004); c.H *= 1 - .6 * on; c.lay(on, ARMY * .94, .9, .04, team=True); seam(c, np.where(on > .5, (c.u - c.row(3)) * c.p.lu - .02, 9), .03)
    return m.add(name, np.array(R), W_HOOD, paint, loop=False, fine=1., inside=(-.2, 0, 13.2))
def ghillie(m, seed=0):
    """The whole suit: a hood, a mantle that rounds his back and shoulders, rags round trunk, arms and legs, and behind him down to the calves."""
    for name in ('trunk', 'sleeve', 'trouser'): over(m, name, tatters)
    hood(m)
    def crown(a, rows):
        """rows: z before him, at the sides, behind; reach before, behind, to the sides."""
        c_, s_ = np.cos(np.radians(a)), np.abs(np.sin(np.radians(a))); out = []
        for zf, zs, zb, f, b, w in rows: P = ring((-.10, 0, 0), f, b, w, w, 2.1, a); P[:, 2] = np.where(c_ > 0, zf, zb) * (1 - s_ ** 2) + zs * s_ ** 2; out.append(P)
        return np.array(out)
    def on_hood(r, v, lift):
        """Places so far above the hood, in its row r (also between two rows), at the parts v of its way across."""
        h = m.part('hood'); u = np.interp(r, range(len(h.ku)), h.ku); G = h.at(np.array([u - .01, u, u + .01]), v); return G[1] + normals(G, False)[1] * h.sign * lift
    for name, teeth, rows, wide, n in (('tuft', 5, (5.5, 6.2, 7.1), .17, 25), ('crown', 9, (6.3, 7.0, 8.0), .32, 11), ('crown2', 11, (7.1, 7.8, 8.9), .43, 27)):          # sewn on straight across, one row behind the other, as on a roof: so they meet nowhere
        rags(m, name, np.array([on_hood(r, np.linspace(.5 - wide * k, .5 + wide * k, 2 * teeth + 1), lift) for r, k, lift in zip(rows, (.92, 1, 1.06), (.02, .06, .12))]), HEAD, n + seed, root=.68, loop=False, inside=(-.2, 0, 13.2), notch=.34, out=.05)
    a = turn_back(11, 112); rags(m, 'cheeks', crown(a, [(13.5, 13.60, 13.7, 1.1, 1.55, 1.30), (13.0, 13.0, 13.1, 1.3, 1.92, 1.50), (12.0, 11.75, 11.6, 1.3, 2.45, 1.96)]), W_HOOD, 12 + seed, loop=False)
    a = turn_back(23); rags(m, 'mantle', crown(a, [(12.5, 12.95, 13.2, .72, 1.40, .96), (11.95, 12.60, 12.4, 1.16, 2.10, 1.76), (11.0, 12.30, 11.1, 1.38, 2.55, 2.45), (9.7, 11.70, 9.4, 1.50, 2.74, 3.0)]), W_MANTLE, 13 + seed)
    a = np.linspace(-92, 92, 13); rags(m, 'collar', crown(a, [(12.60, 12.8, 12.8, .62, .7, .84), (12.1, 12.5, 12.5, 1.14, 1.1, 1.3), (10.9, 11.9, 11.9, 1.56, 1.6, 1.95)]), W_MANTLE, 26 + seed, loop=False)
    def round_him(name, teeth, rows, n, span=180, **k): a = turn_back(teeth, span); rags(m, name, np.array([ring((cx, 0, z), f, b, w, w, 2.3, a) for z, cx, f, b, w in rows]), W_CAPE, n + seed, loop=span == 180, **k)
    round_him('chest', 15, [(11.2, -.08, .98, 1.8, 1.45), (10.3, -.08, 1.20, 2.24, 1.68), (8.5, -.05, 1.28, 2.42, 1.80)], 14)
    round_him('waist', 15, [(9.5, -.06, 1.06, 1.75, 1.50), (8.6, -.04, 1.14, 2.02, 1.68), (6.7, 0, 1.26, 2.28, 1.98)], 15)
    round_him('hem', 15, [(7.9, 0, 1.06, 1.6, 1.66), (7.1, 0, 1.12, 1.86, 1.82), (5.3, .05, 1.24, 2.22, 2.16)], 16)
    round_him('cape', 11, [(6.5, 0, 1.3, 1.76, 1.88), (5.4, 0, 1.3, 1.94, 2.06), (3.1, 0, 1.3, 2.26, 2.34)], 17, span=96)
    round_him('train', 11, [(4.7, 0, 1.3, 1.84, 1.98), (3.5, 0, 1.3, 2.00, 2.12), (1.3, 0, 1.3, 2.34, 2.34)], 18, span=92)
    a = turn_back(5, 94); m.add('lining', torn(np.array([ring((0, 0, z), 1.2, b, w, w, 2.3, a) for z, b, w in ((7.4, 1.45, 1.6), (4.8, 1.76, 1.94), (1.2, 2.20, 2.20))]), .6, .1, 0, 5, False), W_CAPE, lambda c: (tatters(c, [x * .55 for x in MOSS]), setattr(c, 'open', .2)), loop=False, fine=.3, inside=(-9, 0, 5))          # dark, for who sees the cape from before, between his legs
    leg = lambda name, teeth, rows, n: rags(m, name, np.array([ring((x, .8, z), f, b, w, w * .92, 2.1, round_(2 * teeth)) for z, x, f, b, w in rows]), W_LEG, n + seed, both=True, notch=.42, root=.72)
    leg('thigh', 7, [(6.5, .03, .78, .84, .76), (5.6, .05, .90, .96, .88), (3.7, .07, .92, .98, .92)], 19)
    leg('calf', 7, [(4.35, .07, .68, .60, .66), (3.7, .04, .80, .78, .76), (2.1, 0, .90, .94, .86)], 20)
    leg('ankle', 7, [(2.55, -.04, .62, .68, .64), (2.0, -.04, .78, .82, .76), (.9, 0, .96, 1.0, .90)], 21)
    arm = lambda name, teeth, rows, n: rags(m, name, np.array([ring((-.05 + x, y, 11.45), a, b, l, r, 2., round_(2 * teeth), None, ((0, 0, 1), (1, 0, 0))) for y, x, a, b, l, r in rows]), W_ARM, n + seed, both=True, colours=DUSK, root=.70, notch=.55, rough=.25)
    arm('upper', 6, [(2.0, 0, .70, .70, .72, .72), (2.7, 0, .78, .78, .76, .80), (4.2, -.05, .78, .78, .72, .88)], 22)
    arm('elbow', 6, [(3.3, 0, .56, .56, .56, .60), (4.0, -.04, .68, .68, .62, .78), (5.5, -.12, .66, .64, .56, .84)], 23)

def veil(m, name='veil', colour=None):
    """A cloth over mouth and nose, tied behind."""
    C = m.look['cloth'][0] if colour is None else colour; a = np.radians(np.linspace(-96, 96, 11)); R = [np.stack([-.02 + (r + b * np.exp(-(a / .22) ** 2)) * np.cos(a), (r - .14) * np.sin(a), z + .12 * np.cos(a) - .05 * np.sin(a) ** 2], 1) for z, r, b in [(13.02, .90, .14), (12.94, .97, .12), (12.70, .99, .05), (12.3, .96, 0), (11.95, 1.05, 0)]]
    def paint(c): c.lay(c.all, C); drape(c, .05, 1.1, (1, 1, 1.4), 9); folds(c, c.p.lu * .5, .5, 6, .05, .12, 1.0, (-.3, .3), seed=6)
    return m.add(name, np.array(R), HEAD, paint, loop=False, fine=1., inside=(0, 0, 12.8))

def coarse(m, sleeves=True, trousers=True, collar=True, bull=1.):
    """Trunk, sleeves and trousers for who wears something over them: the same man with a third of the faces. bull: how thick his bare neck is."""
    def paint(c): m.cloth(c); drape(c, .05)
    a = round_(12); m.body = m.add('trunk', np.array([ring((x, 0, z), f, b, w, w, 2.3, a) for z, x, f, b, w in [(7.0, 0, .3, .42, .55), (7.5, 0, .9, 1.0, 1.45), (8.6, -.03, .92, 1.0, 1.44), (9.7, -.07, 1.06, 1.04, 1.48), (10.9, -.10, 1.08, 1.02, 1.5), (11.66, -.11, .80, .88, 1.3)] + ([(12.05, -.11, .55, .60, .72), (12.3, -.06, .55, .58, .58)] if collar else [(11.95, -.12, .60, .74, 1.0), (12.2, -.10, .47 * bull, .60 * bull, .62 * bull), (12.5, -.05, .44 * bull, .50 * bull, .47 * bull), (12.7, -.08, .26 * bull, .46 * bull, .44 * bull)])]), W_TRUNK, paint, fine=.5)
    if sleeves: m.add('sleeve', limb([((-.05, y, 11.45), r, r, r, r * 1.04, 2.) for y, r in [(1.0, .46), (1.6, .72), (2.4, .66), (3.3, .56), (3.9, .55), (4.5, .54), (5.2, .50), (5.75, .46), (5.98, .36)]], round_(8), ((0, 0, 1), (1, 0, 0))), W_ARM, paint, both=True, fine=.6)
    if trousers: m.add('trouser', limb([((x, .8, z), f, b, l, w, 2.1) for x, z, f, b, l, w in [(0, 8.0, .72, .84, .66, .60), (0, 7.2, .84, .92, .82, .72), (.05, 5.9, .78, .79, .77, .70), (.07, 4.8, .70, .67, .68, .66), (.07, 4.2, .68, .58, .64, .62), (.05, 3.6, .64, .68, .64, .62), (-.02, 2.6, .64, .72, .66, .64), (-.03, 2.2, .52, .60, .55, .53)]], round_(8), ((1, 0, 0), (0, 1, 0))), W_LEG, paint, both=True, fine=.6)

def over(m, name, more):
    """Paints something over what a part has already."""
    p = m.part(name); before = p.paint
    def paint(c): before(c); more(c)
    p.paint = paint; return p
def army_gloves(m): [over(m, n, lambda c: c.lay(c.all, ARMY * .96, .9, team=True)) for n in ('palm', 'index', 'thumb')]

# ---------------------------------------------------------------- what they hold
def sniper(m, wrapped=True, hung=True):
    """A very long rifle with a bolt: a scope, two legs folded below the barrel; cloth in the army's colour wound round barrel and stock so that it does not shine."""
    L = m.look; dark = lambda k=1.: lambda c: (c.lay(c.all, L['gun'] * k, .65), light(c, .14)); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (8.6, 0, .55)); seat('load', 'weapon', (1., 0, .2))
    def body(c): c.lay(c.all, camo(c, L['iron'], L['iron'] * 1.12, L['iron'] * .86, 1.2), .8); light(c, .12)
    on('grip', pipe([(.06, 0, .40), (0, 0, .08), (-.10, 0, -.26), (-.18, 0, -.56)], [(.14, .20), (.12, .17), (.12, .17), (.13, .18)], 6, up=(0, 1, 0)), body, fine=.6)
    on('guard', pipe([(.10, 0, .08), (.24, 0, -.06), (.56, 0, -.06), (.76, 0, .52)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), dark(), fine=.3)
    k = [-3.0, -2.2, -1.5, -.7, .75, 1.5, 2.0, 3.3, 3.9, 4.3]; S = block(k, -1, 1, 0, 1, .22); x = S[..., 0]; lo, hi = np.interp(x, k, [-.34, -.26, -.06, .42, .46, .10, -.06, .00, .22, .30]), np.interp(x, k, [.54, .56, .58, .68, .70, .70, .70, .70, .72, .72])
    S[..., 2] = lo + (hi - lo) * S[..., 2]; S[..., 1] *= np.interp(x, k, [.17, .17, .16, .16, .20, .30, .32, .31, .20, .17]); on('stock', S, body, flat=1.6, fine=.8)
    on('action', turned([(-.45, 0), (-.42, .15), (1.9, .17), (2.0, .12)], 8, (0, 0, .66), start=-67.5), dark(), flat=2, fine=.6); on('bolt', pipe([(.30, -.12, .68), (.16, -.34, .62), (.05, -.46, .56)], [.05, .05, .09], 5), dark(1.1), fine=.3)
    m.add('magazine', pipe([(0, 0, .36), (.04, 0, -.42)], [(.10, .28)] * 2, 4, up=(0, 1, 0), turn=45), solid('load'), dark(.9), space='load', fine=.4)
    on('barrel', turned([(1.95, .13), (4.3, .12), (7.75, .095), (7.78, .16), (8.55, .16), (8.6, .09), (8.5, 0)], 8, (0, 0, .58)), dark(), flat=2, fine=.5)
    def tube(c): c.lay(c.all, L['gun'] * .92, .6); light(c, .14); glass(c, (c.a > 2.16) * 1., 0, 1.28, .24, rgb(26, 46, 56), rgb(70, 120, 132), .4); c.lay((c.a < -.62) * (c.u < c.row(1)) * 1., rgb(40, 52, 56), .3)
    on('scope', turned([(-.60, 0), (-.72, .22), (-.28, .22), (-.12, .14), (1.35, .14), (1.62, .26), (2.24, .27), (2.16, .2), (2.17, 0)], 10, (0, 0, 1.28)), tube, flat=2, fine=.9); on('knob', turned([(0, .11), (.30, .11), (.32, 0)], 6, (.62, 0, 1.38), about('y', -90)), dark(.9), flat=2, fine=.4)
    for i, x in enumerate((.0, 1.15)): on(f'mount{i}', pipe([(x, 0, .74), (x, 0, 1.24)], [(.10, .12)] * 2, 4, up=(0, 1, 0), turn=45, close=(False, False)), dark(.9), fine=.3)
    pale = lambda c: (c.lay(c.all, rgb(132, 132, 118), .5), light(c, .16), c.lay(step(6.62, 6.68, c.a), L['gun'] * .7, .9))
    on('clamp', block([4.10, 4.50], -.27, .27, .20, .52, .06), dark(1.05), flat=3, fine=.5)
    for n, y in (('legR', -1), ('legL', 1)): on(n, pipe([(4.30, .25 * y, .34), (4.50, .27 * y, .20), (6.60, .25 * y, .06), (6.72, .25 * y, .05), (7.0, .25 * y, .04)], [.08, .075, .065, .11, .11], 5), pale, fine=.5)
    def wound(c): c.lay(c.all, ARMY, .95, team=True); d = (c.a * 1.7 + c.v + .12 * np.sin(c.a * 5)) % 1; c.H += .05 * step(0, .25, d) * (1 - step(.7, 1, d)); c.col = c.col * (1 - .12 * np.exp(-(np.minimum(d, 1 - d) / .09) ** 2))[..., None]; drape(c, .03, 2., (1, 1, 1))
    if wrapped:
        g = np.random.default_rng(4); xs = np.linspace(4.5, 7.7, 7); on('wrap', pipe([(x, 0, .62) for x in xs], [.20] + [.32 + g.uniform(-.02, .04) for _ in xs[2:]] + [.19], 8), wound, fine=.8)
        on('wrap2', pipe([(x, 0, z) for x, z in ((-2.90, .10), (-2.75, .10), (-2.1, .16), (-1.55, .25), (-1.4, .28))], [(.19, .44), (.24, .50), (.23, .44), (.22, .38), (.17, .30)], 8, up=(0, 1, 0)), wound, fine=.8)
    if hung:          # some rags from the stock, behind the two legs
        for n, y, d in (('tufts', 1, 0), ('tufts2', -1, 5)): x = np.linspace(2.9, 4.1, 7); on(n, torn(np.array([[(q + .10 * k * y, (o + .31) * y, z) for q in x] for k, o, z in ((0, .0, .50), (1, .06, .06), (2, -.04, -.42))]), .6, .25, .05, 8 + d, False), moss(DUSK, 31 + d, .78), loop=False, fine=.55, inside=(3.5, -y, 0))

# ---------------------------------------------------------------- bare arms, an open waistcoat
def W_WRIST(P):
    """A bare arm and its hand in one skin bend softly at the wrist."""
    return chain(('chest',), ('shoulder_l', Y, .6, 1.3), ('arm_l', Y, 1.15, 2.1), ('forearm_l', Y, 3.62, 4.58), ('twist_l', Y, 4.6, 5.3), ('hand_l', Y, 5.5, 6.25), ('fist_l', Y, 6.86, 7.12), ('fist2_l', Y, 7.38, 7.62))(P)
def holding(m, thumb=((.18, 6.22, 11.33), (.38, 6.40, 11.30), (.58, 6.58, 11.34), (.76, 6.73, 11.41), (.88, 6.83, 11.47))):
    """His left hand holds on and pulls no trigger: its index finger closes with the three others, and its thumb, at rest as given, lies along what he holds."""
    def half(P): out = W_FIST(P); far = .4 * out['fist2_l']; return {**out, 'fist2_l': out['fist2_l'] - far, 'fist_l': out['fist_l'] + far}
    p = m.part('index'); m.parts.remove(p); net = p.net.copy(); net[..., 1] = np.where(net[..., 1] > 7.3, 7.3 + .6 * (net[..., 1] - 7.3), net[..., 1]); m.add('index', net, half, p.paint, fine=p.fine); right = m.add('trigger', p.net, p.bones, p.paint, fine=p.fine, like='index'); right.places = [(FLIP, FLIP, '_r')]
    t = m.part('thumb'); m.parts.remove(t); m.add('thumb', pipe(thumb, [.16, .17, .15, .145, .11], 6, close=(False, True), turn=30), t.bones, t.paint, fine=t.fine); right = m.add('thumbR', t.net, t.bones, t.paint, fine=t.fine, like='thumb'); right.places = [(FLIP, FLIP, '_r')]
def bare_hands(m):
    """Hands that grow out of bare arms, without the cuff of a glove."""
    m.hands(glove=False); holding(m); p = m.part('palm'); m.parts.remove(p); net = p.net[2:].copy(); net[0, :, 1] = 5.86; m.add('palm', net, W_WRIST, p.paint, both=True, fine=p.fine)
def bare_arms(m, name='arm', strong=1., band_=True, skin=None):
    """Both arms bare from the shoulder to the wrist, round where the muscles are. band_: a broad band in the army's colour round each wrist."""
    S = m.look['skin'] if skin is None else skin; k = lambda y: 1 + (strong - 1) * step(1.2, 2., y)
    #    y     above below before behind
    R = [(1.00, .50, .48, .50, .50), (1.38, .78, .64, .74, .76), (1.62, .85, .69, .79, .81), (1.92, .85, .70, .80, .82), (2.25, .78, .68, .74, .76), (2.65, .66, .66, .76, .70), (3.05, .63, .66, .80, .68), (3.45, .59, .61, .72, .65), (3.80, .52, .52, .56, .58), (4.12, .51, .50, .50, .60), (4.50, .57, .53, .60, .59), (4.90, .55, .51, .58, .54), (5.30, .44, .43, .47, .44), (5.62, .36, .35, .40, .38), (5.92, .30, .29, .345, .335), (6.20, .255, .245, .33, .32)]
    net = limb([((-.05, y, 11.45 + .05 * step(2.4, 1.4, y)), *(r * k(y) ** (1 - step(5.3, 6., y)) for r in rs), 2.) for y, *rs in R], round_(11), ((0, 0, 1), (1, 0, 0)))
    def paint(c):
        c.open = .3; c.lay(c.all, S, .7); y, z = c.y, c.z - 11.45; x = c.x + .05; c.H += .05 * (np.exp(-((y - 1.85) / .42) ** 2) * step(-.2, .5, z) + np.exp(-((y - 3.0) / .42) ** 2) * step(.1, .6, x) + .8 * np.exp(-((y - 4.65) / .36) ** 2) * step(-.2, .5, x))
        groove = np.exp(-((y - 2.45 - .25 * x) / .10) ** 2) * step(.0, .5, np.abs(x)) + .8 * np.exp(-((y - 4.0) / .07) ** 2) * step(.1, .4, x); c.H -= .02 * groove; c.col = c.col * (1 - .05 * groove[..., None]); c.col = mix(c.col, S * V(1.02, .88, .80), .35 * np.exp(-((y - 4.12) / .25) ** 2) * step(-.1, -.5, x)); c.col = c.col * (.95 + .09 * cloud(c.P, 1.2, 4, 2))[..., None]
        if band_: on = band(4.92, 5.52, y, .02); c.H *= 1 - on; c.lay(on, ARMY, .9, .05, team=True); seam(c, np.where(on > .5, np.abs(y - 5.22) - .22, 9), .03)
    return m.add(name, net, W_WRIST, paint, both=True)
def singlet(m, shirt, low=11.35):
    """Paint for the trunk of `coarse`: a shirt without sleeves over the trousers, above it skin."""
    S = m.look['skin']
    def paint(c):
        on = step(8.50, 8.54, c.z); c.H *= 1 - .6 * on; c.lay(on, shirt); drape(c, .03, 1., (1, 1, .5), 31); folds(c, c.p.lu * .42, .5, 6, .04, .14, .9, (-.4, .4), seed=14); c.H += .05 * on * np.exp(-((c.z - 10.75) / .45) ** 2 - ((np.abs(c.y) - .5) / .42) ** 2) * (c.x > 0)
        bare = step(-.03, .03, c.z - np.where(c.x > 0, low, 11.75) - .55 * np.abs(c.y) ** 2.5); c.lay(bare, S * .97, .7); seam(c, c.z - np.where(c.x > 0, low, 11.75) - .55 * np.abs(c.y) ** 2.5 + .07, .03)
        c.H += .03 * bare * np.exp(-((c.z - 11.86 + .1 * np.abs(c.y)) / .07) ** 2) * (c.x > 0) * step(.06, .2, np.abs(c.y))
    return over(m, 'trunk', paint)
def waistcoat(m, name='waistcoat', colour=None, to=8.2):
    """Open before him, without sleeves."""
    C = m.look['vest'] if colour is None else colour; R = []
    for z, x, f, b, w, a0 in [(to, 0, 1.18, 1.24, 1.66, 20), (8.75, -.03, 1.14, 1.18, 1.62, 22), (9.5, -.06, 1.18, 1.14, 1.60, 25), (10.3, -.09, 1.24, 1.15, 1.62, 27), (10.95, -.10, 1.20, 1.14, 1.56, 29), (11.5, -.11, 1.04, 1.07, 1.44, 31), (11.9, -.11, .82, .90, 1.24, 34), (12.16, -.11, .66, .78, .92, 38), (12.36, -.12, .56, .74, .66, 46)]:
        half = np.r_[a0, a0 + (180 - a0) * np.array([.12, .27, .42, .57, .71, .86])]; a = np.r_[half, 180, 360 - half[::-1]]; P = ring((x, 0, z), f, b, w, w, 2.4, a); e = ring((x, 0, z), f - .13, b, w, w, 2.4, [a0 - 2, 362 - a0]); R.append(np.r_[e[:1], P, e[1:]])
    def paint(c):
        c.lay(c.all, C); drape(c, .05, .9, (1, 1, .5), 12); folds(c, c.p.lu * .28, .7, 7, .04, .14, .9, (-.5, .5), seed=5); d = np.minimum(c.t, c.p.lv - c.t); hem = np.minimum(np.minimum(d - .13, c.s), c.p.lu - c.s); c.lay(1 - step(.13, .16, hem), C * .86, rise=.025); seam(c, hem - .10, .025)
        seam(c, np.where((c.z > 10.9) & (c.x < .2), np.abs(c.y) - 1.12, 9), .03); seam(c, np.where(c.x < 0, c.z - 11.3, 9), .03)
    return m.add(name, np.array(R), W_TRUNK, paint, loop=False, inside=(0, 0, 10))
def armholes(m, colour=None):
    """The hemmed edge of a waistcoat round each arm: a soft roll that lies where the arm comes out, and goes a little with the shoulder."""
    C = (m.look['vest'] if colour is None else colour) * .90; o, X_, U = V(-.05, 1.33, 11.42), V(1, .0, 0), V(0, -.27, .965); N = np.cross(X_, U); a = np.radians(round_(14)); R = []
    for t in np.radians([0, 72, 144, 216, 288, 360]): r, n = .05 * np.cos(t), .11 * np.sin(t); R.append(o + np.outer(np.sin(a) * (.84 + r), X_) + np.outer(np.cos(a) * (np.where(np.cos(a) > 0, .87, .83) + r), U) + n * N)
    def w(P): body, arm = W_TRUNK(P), W_WRIST(P); return {b: .85 * body.get(b, 0) + .15 * arm.get(b, 0) for b in {**body, **arm}}
    m.add('armhole', np.array(R), w, lambda c: (c.lay(c.all, C), drape(c, .02, 1.5, (1, 1, 1))), both=True, fine=.6, inside=None)
def sash_belt(m, colour, buckle=rgb(186, 152, 84)):
    """A broad belt as a ring of its own, with a buckle."""
    def paint(c): c.lay(c.all, colour, .8); seam(c, np.minimum(c.s, c.p.lu - c.s) - .10, .025); on = (c.x > 0) * band(-.24, .24, c.y, .015); c.lay(on, buckle, .45, .04); c.lay(on * band(-.14, .14, c.y, .015) * band(8.42, 8.62, c.z, .015), colour * .8, .8, -.03)
    m.add('belt', np.array([ring((-.02, 0, z), f, b, w, w, 2.3, round_(14)) for z, f, b, w in [(8.20, .96, 1.06, 1.50), (8.26, 1.08, 1.16, 1.60), (8.76, 1.05, 1.11, 1.54), (8.82, .92, .98, 1.42)]]), W_TRUNK, paint, fine=.8)

def bull_neck(m, k=1.18):
    """As thick as the neck of `coarse` with bull=k, up to the head."""
    m.add('neck', np.array([ring((x, 0, z), f * k, b * k, w * k, w * k, 2, round_(10)) for x, z, f, b, w in [(-.07, 12.0, .44, .5, .46), (-.05, 12.42, .40, .5, .46), (-.10, 12.66, .24, .5, .46), (-.16, 12.95, .1, .46, .40)]]), W_NECK, lambda c: (c.lay(c.all, m.look['skin'] * .92, .7), setattr(c, 'open', .4)), fine=.5)
def bare_head(m, name='head', crop=None, brows=rgb(84, 58, 38), **k):
    """A head without anything on it, so its skull and its cheeks are seen: a broad jaw with corners below the ears, brows that lie low over the eyes, and hair cropped so short that the skin shines through."""
    L = m.look; crop = L['hair'] if crop is None else crop; A = np.array(sides(9, 21, 35, 54, 78, 104, 140), float); s = np.abs(A); m.head(name, bald=True, **k); p = m.part(name); m.parts.remove(p); net = []
    #         z     half width; how much wider the chin is before him; how far ahead its sides are; how far the jaw climbs towards the ear
    JAW = {12.36: (.43, 1.15, .45, .26), 12.44: (.62, 1.34, .62, .19), 12.56: (.715, 1.26, .74, .13), 12.72: (.75, 1.16, .80, .06), 12.80: (.76, 1.10, .80, .03), 12.90: (.765, 1.05, .78, .01), 13.03: (.77, 1., .76, 0), 13.16: (.775, 1., .74, 0), 13.32: (.775, 1., .72, 0)}
    for row in p.net.copy():
        z = row[0, 2]
        if z > 13.4: break
        w, wide, ahead, climb = JAW[round(z, 2)]; x = row[len(A) // 2 + 3, 0]; side = np.sign(A); y0 = np.abs(row[:, 1])
        row[:, 1] = side * np.where(s < 40, y0 * (1 + (wide - 1) * s / 35), w * np.interp(s, [54, 78, 104, 140, 180], [.845, .985, .985, .66, 0]))
        row[:, 0] = np.where(s < 40, row[:, 0], np.interp(s, [54, 78, 104, 140, 180], [ahead * x, .08, -.24, row[1, 0], row[0, 0]])); row[:, 2] += climb * np.interp(s, [20, 54, 78, 104, 140, 180], [0, .35, .85, 1, .5, .2]); net.append(row)
    for z, front, back, w in [(13.48, .575, .90, .775), (13.74, .55, .91, .775), (13.98, .47, .87, .74), (14.20, .32, .76, .63), (14.36, .10, .56, .44), (14.44, -.08, .32, .22), (14.46, -.20, .20, .0)]:
        net.append(ring((-.15, 0, z), front + .15, back - .15, w, w, 2.15, A) if w else np.repeat([[-.15, 0., z]], len(A), 0))
    def face(c):
        keep, L['hair'] = L['hair'], L['skin'] * .97; p.paint(c); L['hair'] = keep; y, z = np.abs(c.y), c.z; f = step(.15, .55, c.x)
        low = f * band(.10, .53, y, .03); arch = 13.435 + .30 * (y - .10) * step(.56, .30, y) + .03 * step(.10, .3, y); c.col = c.col * (1 - .20 * low * np.exp(-((z - 13.40) / .035) ** 2))[..., None]; c.lay(.9 * low * band(-.045, .040, z - arch, .016), brows, rise=.03)
        c.H += .03 * f * np.exp(-((z - 13.45) / .12) ** 2) * step(.62, .4, y); c.H -= .012 * f * np.exp(-(y / .035) ** 2) * band(13.42, 13.54, z, .04)          # the ridge below the brows, and the crease between them
        stubble = step(12.98, 12.66, z - .25 * step(.35, -.15, c.x)) * step(-.32, -.10, c.x) * (1 - .8 * np.exp(-((z - 12.80) / .07) ** 2 - (y / .26) ** 4)); c.col = mix(c.col, L['skin'] * V(.74, .70, .70), .45 * stubble); c.col = mix(c.col, L['skin'] * V(.62, .5, .45), .5 * f * np.exp(-((z - 12.815 - .5 * (y - .2)) / .016) ** 2) * band(.20, .30, y, .02))          # and the corners of the mouth go up
        line = np.interp(np.degrees(np.arctan2(y, c.x + .12)), [0, 34, 56, 74, 92, 112, 180], [13.90, 13.99, 13.92, 13.55, 13.42, 13.15, 12.85]); on = step(-.07, .09, z - line); c.col = mix(c.col, crop * (.95 + .10 * cloud(c.P, 2.2, 3, 2))[..., None], .85 * on); c.H += .025 * on; c.rough = c.rough + (.9 - c.rough) * on
    return m.add(name, np.array(net), HEAD, face, fine=p.fine, only=p.only)
def shin_guards(m):
    """From the knee pads half way down the shin, in the army's colour."""
    a = np.radians([-66, -44, -22, 0, 22, 44, 66]); R = [[(x + (.66 + (o if abs(t) < 1 else -.10)) * math.cos(t), .8 + (.66 + (o if abs(t) < 1 else -.10)) * math.sin(t), z) for t in a] for z, x, o in [(3.72, .04, -.02), (3.58, .03, .14), (3.0, .0, .20), (2.56, -.02, .18), (2.42, -.02, -.02)]]
    def paint(c): c.lay(c.all, m.look['pad'], .85); d = edge_of(c, .10); c.lay(step(0, .05, d), ARMY, .85, .03, team=True); c.H += .05 * np.exp(-((c.y - .8) / .12) ** 2)
    m.add('shinguard', np.array(R), W_LEG, paint, loop=False, both=True)
def small_pack(m, w=1.5, h=1.55, d=.78, z=10.72, colour=None):
    """A small pack high on his back, its lid in the army's colour."""
    L = m.look; C = L['canvas'] if colour is None else colour; B = solid('pack'); x = -1.20
    def body(c): c.lay(c.all, C); drape(c, .04, 1., (1, 1, .6), 12); e = np.maximum(np.abs(c.y) - .48, np.abs(c.z - z + .32) - .30); on = c.x < x - .6 * d; c.lay((1 - step(-.03, .03, e)) * on, C * 1.08, rise=.05); seam(c, np.where(on, e + .08, 9), .025)
    m.add('pack', pillow((x, 0, z), (0, -1, 0), (0, 0, 1), (-1, 0, 0), w, h, d, .18, rows=2, cols=2, sink=0, bulge=.10, wall=.72), B, body, loop=False, flat=1.6); m.back('pack-back', (x - .02, 0, z), (0, -1, 0), (0, 0, 1), w * .97, h * .97, C, B); t = z + h / 2
    def lid(c): c.lay(c.all, C * .8); q = edge_of(c, .07); c.lay(step(0, .04, q), ARMY, .9, .02, team=True); drape(c, .02, 1., (1, 1, 1), 14)
    rows = [((x - .02, t - .02), (0, 1)), ((x - .10, t + .09), (-.1, 1)), ((x - .62 * d, t + .10), (-.1, 1)), ((x - d - .02, t - .06), (-.7, .7)), ((x - d - .12, t - .34), (-1, .1)), ((x - d - .10, t - .74), (-1, 0))]
    m.add('lid', np.array([[(px - unit(V(nx, nz))[0] * e, y * w / 2, pz - unit(V(nx, nz))[1] * e) for y, e in ((-1.10, .22), (-1.03, .05), (0, 0), (1.03, .05), (1.10, .22))] for (px, pz), (nx, nz) in rows]), B, lid, loop=False, flat=1.6, inside=(x, 0, z))
def thigh_strap(m, name, z, colour):
    """Round his left thigh alone."""
    m.add(name, np.array([ring((.03, .8, z + dz), f, b, w, w, 2.1, round_(9)) for dz, f, b, w in [(.13, .80, .86, .80), (.09, .87, .93, .86), (-.09, .87, .93, .86), (-.13, .80, .86, .80)]]), W_LEG, plain(colour), fine=.5)

# ---------------------------------------------------------------- a knife and its sheath, a heavy rifle
def sheath(m, colour=rgb(190, 178, 146), handle=rgb(66, 60, 54), leather=rgb(98, 76, 52)):
    """A large knife on the outer side of his left thigh, held by two straps. A cap with a strap closes over its haft: so nobody sees a second haft there when he has the knife in his hand."""
    c0 = V(.02, 1.64, 6.4); W = stuck(W_LEG, c0); tilt = about('x', 4) @ about('y', -5); o = V(.05, 1.70, 6.5); lay = lambda N: np.asarray(N) @ tilt.T + o
    def pale(c): c.lay(c.all, colour, .75); z = (c.P - o) @ tilt[:, 2]; c.lay(step(1.02, 1.06, z), colour * .62, .8, .03); c.lay(step(-1.40, -1.46, z), colour * .62, .6, .03); seam(c, np.abs((c.P - o) @ tilt[:, 0]) - .24, .03)
    rows = [(1.45, .34, .14), (1.40, .36, .18), (.2, .34, .17), (-1.1, .30, .15), (-1.55, .20, .11), (-1.72, 0, 0)]; a = round_(8)
    m.add('sheath', lay([ring((0, .05, z), w, w, t, t, 2.6, a) if w else [(0, .05, z)] * 8 for z, w, t in rows]), W, pale, flat=1.6, fine=.9)
    def cap(c): c.lay(c.all, leather, .8); z, x = (c.P - o) @ tilt[:, 2], (c.P - o) @ tilt[:, 0]; c.lay(band(1.74, 1.98, z, .02), handle, .8, .03); c.lay((1 - step(.06, .09, np.hypot(x, z - 1.86))) * (c.LN[..., 1] > .3), rgb(176, 160, 112), .5, .03); seam(c, np.abs(x) - .17, .03)
    m.add('haft', lay([ring((0, .05, z), w, w, t, t, 2.4, round_(8)) if w else [(0, .05, z)] * 8 for z, w, t in [(1.38, .30, .12), (1.44, .37, .19), (1.70, .29, .19), (2.30, .25, .19), (2.58, .25, .18), (2.68, .15, .11), (2.70, 0, 0)]]), W, cap, flat=1.6, fine=.9)
    for i, z in enumerate((7.0, 5.75)): thigh_strap(m, f'strap{i}', z, m.look['web'])
def knife(m, handle=rgb(66, 60, 54)):
    """The same knife in his left hand: on the bone `other`, which is seen in the movements that name it."""
    only, m.only = m.only, 'other'; on = lambda name, net, paint, **k: m.add(name, net, solid('other'), paint, space='other', **k)
    def steel(c): c.lay(c.all, rgb(172, 176, 174), .35); c.col = c.col * (1 + .10 * step(.0, -.14, c.c))[..., None]
    on('blade', np.array([[(x, .045 * k * math.sin(a), z + h * math.cos(a)) for a in np.radians([0, 90, 180, 270])] for x, h, z, k in [(.55, .22, 0, 1), (.9, .25, 0, 1), (2.1, .25, 0, 1), (2.75, .15, .09, .8), (3.05, .01, .18, .1)]]), steel, flat=2, fine=.9)
    on('haft2', pipe([(-.72, 0, 0), (-.60, 0, 0), (-.1, 0, 0), (.42, 0, 0)], [(.14, .19), (.12, .16), (.13, .18), (.12, .15)], 6, up=(0, 0, 1)), plain(handle, .8), fine=.6); on('crossguard', block([.42, .58], -.10, .10, -.34, .36, .05), plain(rgb(150, 150, 142), .4), flat=3, fine=.5); m.only = only
def heavy(m, colour=rgb(62, 80, 60)):
    """A heavy automatic rifle: a tall housing, a thick guard with slots round its barrel that fills the left hand, a large drum below, a stock that drops to the shoulder. It has no handle: nobody would carry it by one."""
    L = m.look; on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (6.6, 0, .60)); seat('load', 'weapon', (1., 0, .2)); dark = lambda k=1.: lambda c: (c.lay(c.all, L['gun'] * k, .6), light(c, .14))
    def housing(c):
        c.lay(c.all, colour, .75); light(c, .22); side = step(.9, .99, np.abs(c.LN[..., 1])); [seam(c, np.where(side > .5, c.a - q, 9), .04, .02, .08) for q in (-.45, 1.72)]; c.lay(side * band(.05, 1.35, c.a, .03) * band(.68, .90, c.c, .03), colour * .72, .7, -.03)
    def jacket(c):
        c.lay(c.all, colour * .94, .75); light(c, .22); side = step(.7, .95, np.abs(c.LN[..., 1])); [c.lay(side * (1 - step(.7, 1., ((c.a - q) / .19) ** 4 + ((c.c - .68) / .11) ** 4)), colour * .48, .8, -.04) for q in np.arange(2.55, 4.7, .58)]; seam(c, np.where(side > .5, c.c - .40, 9), .04, .02, .08)
    on('housing', block([-1.0, .5, 2.05], -.36, .36, .52, 1.10, .13), housing, flat=3); on('well', block([.64, 1.2, 1.90], -.31, .31, -.16, .62, .09), housing, flat=3, fine=.7)
    J = block([1.95, 3.3, 4.95], -.38, .38, .03, 1.06, .15); q = step(3.2, 4.95, J[..., 0]); J[..., 1] *= 1 - .24 * q; J[..., 2] += np.where(J[..., 2] < .5, .26, -.06) * q; on('jacket', J, jacket, flat=3)
    on('barrel', turned([(4.8, .19), (5.70, .19), (5.74, .31), (6.54, .31), (6.6, .20), (6.45, 0)], 8, (0, 0, .60)), dark(), flat=2, fine=.8)
    on('grip', pipe([(.06, 0, .58), (.03, 0, .10), (-.05, 0, -.24), (-.14, 0, -.58)], [(.14, .22), (.12, .17), (.12, .17), (.13, .18)], 8, up=(0, 1, 0)), dark(.8), fine=.8); on('guard', pipe([(.14, 0, .10), (.22, 0, -.06), (.56, 0, -.08), (.70, 0, .06)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), dark(), fine=.4)
    def butt(c): c.lay(c.all, colour * .84, .8); light(c, .18); c.lay(step(-2.50, -2.56, c.a), L['gun'] * .7, .9)
    S = block([-2.70, -2.2, -1.7, -1.3, -.85], -.17, .17, 0, 1, .09); x = S[..., 0]; lo, hi = np.interp(x, [-2.7, -2.2, -1.7, -1.3, -.85], [-.24, -.20, -.06, .24, .50]), np.interp(x, [-2.7, -2.2, -1.7, -1.3, -.85], [.42, .42, .46, .70, .98]); S[..., 2] = lo + (hi - lo) * S[..., 2]; S[..., 1] -= .10 * step(-1.0, -1.9, x); on('stock', S, butt, flat=1.6)
    def round_box(c): c.lay(c.all, colour * .86, .7); r = np.hypot(c.a - .12, c.c + 1.04); side = step(.7, .95, np.abs(c.LN[..., 1])); [c.lay(side * band(q - .035, q + .035, r, .015), colour * .62, .7, -.02) for q in (.30, .64)]; c.col = c.col * (1 + .22 * step(.2, 1, c.LN[..., 2]))[..., None]
    m.add('drum', turned([(-.52, 0), (-.52, .76), (-.43, .88), (.43, .88), (.52, .76), (.52, 0)], 16, (.12, 0, -1.04), about('z', 90)), solid('load'), round_box, space='load', flat=3, fine=.9); m.add('neck-of-drum', block([-.26, .52], -.22, .22, -.45, -.10, .04), solid('load'), dark(.8), space='load', flat=3, fine=.4)
    on('cover', block([.0, .9, 1.80], -.24, .24, 1.04, 1.17, .05), dark(.95), flat=3, fine=.5); on('bead', block([4.5, 4.74], -.05, .05, .92, 1.34, .02), dark(), flat=3, fine=.5)
