# What the Americans of the field have beyond body.py and weapons.py: a suit of rags with its hood, bare arms, an open waistcoat, a knife, a sniper's rifle and a heavy one. Functions that take `m`, as those of Man do.
from body import *
from gla_street_parts import lay_on
from moves_field import GRIP_AT, BLADE, BACK, FOREGRIP, HINGE, LEG, CHARGE_AT          # where his knife hangs, where his left hand is on the rifle and where the legs of the long one hang is said once, there

MOSS = (rgb(102, 160, 6), rgb(132, 194, 10), rgb(78, 130, 8), rgb(152, 132, 60), rgb(100, 74, 36))          # three greens, straw, brown: sacking that was dyed by hand, as calm as the three grounds allow. The sky's light takes much of a colour away: a duller green than this is lost on snow and grass, and what carries him there first of all are light boots
DUSK = tuple(c * .96 for c in MOSS)          # the same for arms and rifle
SHARE, EDGE = (.24, .12, .12, .28, .24), (.25, .75, 0, 0, 0)          # how much of each; and at his sides, where he stands out against the ground: nothing dark there, no brown, and no straw, which is the colour of sand: a little brown at the edge costs more than a lot of it inside
TURNS = (4, 3, 2, 4, 2, 4, 3, 4, 3, 2)          # the strips in between: brown and straw beside green

# ---------------------------------------------------------------- rags
def cut(n, seed=1, span=180, unlike=.62):
    """Where a row of `n` strips is cut, as angles over his back, `span` to each side, 180: all round him. No two are of one width. Each strip has three columns: the slit before it and its two edges."""
    g = np.random.default_rng(seed + 100); w = g.uniform(1 - unlike, 1 + unlike, n); w *= 2 * span / w.sum(); at = 180 - span + np.r_[0, np.cumsum(w)]; out = [x for a, b in zip(at, w) for x in (a, a + .2 * b, a + .8 * b)]; return out if span == 180 else out + [at[-1]]
def frayed(net, notch=.2, rough=.4, out=.1, seed=1):
    """The last row of a smooth net over the columns of `cut` is torn into strips: each ends blunt and a little askew, one longer than the next, and the slits between them reach up to `notch`."""
    g = np.random.default_rng(seed); N = np.array(net, float); a, b = N[-2].copy(), N[-1].copy(); mid = a.mean(0); n = N.shape[1]
    for j in range(0, n, 3):
        N[-1, j] = a[j] + (b[j] - a[j]) * notch * g.uniform(.4, 1.8)
        if j + 2 >= n: break
        le, slim, lean, off = 1 + g.uniform(-rough, .55 * rough), g.uniform(.80, 1.38), g.uniform(-.28, .28), g.uniform(-.3, 1) * out; c = (b[j + 1] + b[j + 2]) / 2; side = (b[j + 2] - b[j + 1]) * lean; away = unit((c - mid) * V(1, 1, .3)) * off
        for k in (j + 1, j + 2): N[-1, k] = a[k] + (c + (b[k] - c) * slim - a[k]) * le * g.uniform(.90, 1.04) + side + away
    return N
def woven(c, k=.035, seed=1):
    """Coarse sacking near by: thick and thin threads across and along, each a little lighter or darker than the next; from where one plays it is one calm colour."""
    a, b = c.s * 4.4 + .35 * np.sin(c.t * 1.9 + seed), c.t * 4.4 + .35 * np.sin(c.s * 1.7 + seed); thick = noise(np.stack([b * 1.0, c.s * .12, 0 * a + seed], -1), 1.) + noise(np.stack([a * 1.0, c.t * .12, 0 * a + seed + 7], -1), 1.) - 1
    return 1 + k * np.sin(2 * np.pi * b) * (.55 + .45 * np.sin(2 * np.pi * a)) + 1.6 * k * thick
class Rag(Part):
    """A row of rags. The light falls on it as on the whole cloth from which it is cut, and not on each strip by itself: strips that each have a bright middle and dark edges look like leaves."""
    def __init__(s, name, cloth, net, *a, **k): s.cloth = np.asarray(cloth, float); super().__init__(name, net, *a, **k)
    def at(s, u, v): return curve(s.kv, curve(s.ku, s.cloth, u, False, s.flat).transpose(1, 0, 2), v, s.loop, s.flat).transpose(1, 0, 2)
def sacking(colours=MOSS, seed=1, root=.70, bleached=.22, army=(), sides=.36):
    """Paint of rags: each strip is a piece of coarse sacking of one colour, a little unlike itself from top to bottom, with its weave, and its end is frayed out into pale threads. Dark only where it comes out from below the next row. sides: so much of him at his left and right is light, 1: all. army: which strips are cut from cloth in the army's colour."""
    def paint(c):
        g = np.random.default_rng(seed); cols = c.p.net.shape[1]; k = np.interp(c.v, np.r_[c.p.kv, 1.] if c.p.loop else c.p.kv, np.arange(cols + (1 if c.p.loop else 0))) / 3; n = cols // 3; i = np.minimum(k.astype(int), n - 1); f = k - i
        pick, tone, edge = np.array(TURNS)[(np.arange(n) + seed * 3) % len(TURNS)], g.uniform(.90, 1.08, n), g.choice(len(colours), n, p=EDGE); mid = c.P[:, np.searchsorted(k[0], np.arange(n) + .5).clip(0, c.w - 1)].mean(0); pick = np.where(np.abs(mid[:, 1]) >= (1 - sides) * np.abs(mid[:, 1]).max(), edge, pick); C = np.array(colours)[pick][i] * tone[i][..., None]; C = mix(C, np.array(colours)[1], .20 * step(.35, .75, cloud(c.P * V(1, 1, .6), .9, seed + 5, 2)))          # dye that has run
        c.lay(c.all, C, .98); c.lay(np.isin(i, army) * 1., ARMY * .94, .95, team=True); threads = noise(np.stack([c.t * 9, c.s * .8, 0 * c.s + seed], -1), 1.); end = step(.72, .98, c.u + .10 * (threads - .5)); c.open = .45
        c.H += .006 * (threads - .5); slit = step(.5, 1., np.abs(f - .5) * 2) * step(.15, .6, c.u)
        c.col = c.col * ((root + (1 - root) * step(0, .30, c.u)) * (1 - .16 * slit) * (.97 + .06 * (threads - .5)) * woven(c, .025, seed))[..., None]; c.col = mix(c.col, np.minimum(c.col * (1 + bleached) + .05 * (1 - c.team[..., None]), 1), end * (.6 + .6 * (threads - .3)))
    return paint
def rags(m, name, net, bones, seed=1, colours=MOSS, root=.70, notch=.2, rough=.4, out=.16, loop=True, fine=.37, army=(), sides=.36, **k):
    """A row of rags out of a smooth net over the columns of `cut`, from where they are sewn on to where they end."""
    p = Rag(name, net, frayed(net, notch, rough, out, seed), bones, sacking(colours, seed, root, army=army, sides=sides), **{'only': m.only, 'loop': loop, 'fine': fine, **k}); m.parts.append(p); return p
def tatters(c, colours=MOSS, high=1.3, wide=.50, seed=3):
    """The same rags painted on what lies below them, so that the suit has no bare place where it opens."""
    n = max(3, round(c.p.lv / wide)); g = np.random.default_rng(seed); pick = g.choice(len(colours), (64, n), p=SHARE); tone, le = g.uniform(.76, 1.05, (64, n)), g.uniform(.95, 1.4, (64, n)); t = c.t / c.p.lv * n; best = np.broadcast_to(colours[2] * .55, c.P.shape).copy()
    for lag in (1, 0):          # the row above hangs over the one below
        r = np.floor(c.s / high).astype(int) + lag - 1; u = c.s / high - np.floor(c.s / high) + 1 - lag; q = t + .5 * (r % 2) + .12 * np.sin(c.s * 2.2 + 1.7 * r); i = np.floor(q).astype(int) % n; x = (q % 1 - .5) * 2; k = np.clip(r + 2, 0, 63); on = step(.06, -.06, np.abs(x) - .96 + .45 * np.clip((u - .6) / .7, 0, 1)) * step(.02, -.02, u - le[k, i])
        C = np.array(colours)[pick[k, i]] * (tone[k, i] * (.58 + .42 * step(0, .6, u)) * (1 - .18 * np.abs(x) ** 3))[..., None]; best = mix(best, C, on); c.H += .02 * on * np.cos(x * np.pi / 2)
    c.lay(c.all, best, .97)
def wrapped_boots(m, colour=rgb(154, 204, 26), tie=rgb(112, 92, 44)):
    """Strips of sacking wound round shaft and shoe, over each other and askew, tied with cord, and three ends of them that hang over the instep to both sides: so they are torn as all the rest of him, and a worn toecap of pale leather looks out. They are the lightest of his greens: everybody stands in a dark spot of his own, in which dark or brown boots are lost (a tenth of how well he is found, on sand, snow and grass alike)."""
    def wind(c):
        end = 1.86 + .08 * np.sin(c.y * 9) + .15 * (c.y - .8); on = step(.30, .36, c.z) * step(end + .05, end - .03, c.x); c.lay((1 - on) * step(.30, .36, c.z), rgb(158, 130, 78), .98); c.H += .03 * on; best = np.broadcast_to(colour * .84, c.P.shape).copy(); H = 0 * c.x
        for k, (lean, wide, seed) in enumerate(((1.15, 1.15, 1), (-.95, 1.0, 2), (.35, 1.3, 3))):          # three layers of strips, each wound another way
            w = (c.x * .8 + c.z * 1.25 + lean * .6 * (c.y - .8) * np.where(c.x > .2, 1, .4) + .10 * noise(np.stack([c.x * 2, c.y * 2, c.z * 2 + seed], -1), 1.)) * wide + .37 * k; i, f = np.floor(w), w % 1; g = lambda q: (np.sin(i * 12.9898 + q * 78.233 + seed * 37.7) * 43758.5453) % 1
            there = (g(1) > .30) * step(.02, .06, f) * step(1., .94 - .14 * g(2), f); C = colour * (.84 + .28 * g(3))[..., None]; C = mix(C, mix(MOSS[3], colour, .45) * 1.1, (g(4) > .74) * .9); C = C * (1 - .30 * step(.20, .04, f) - .10 * step(.7, .95, f))[..., None]; best = mix(best, C, there); H = np.where(there > .5, .022 * np.sin(np.pi * np.clip(f, 0, 1)) + .010 * k, H)
        c.H *= 1 - .7 * on; c.lay(on, best, .98); c.H += on * H; c.col = c.col * (1 + (woven(c, .035) - 1) * on)[..., None]
        for lean, at in ((.5, 1.02), (-.55, 1.30)): d = c.x * .55 + c.z + lean * (c.y - .8) - at; c.lay(on * step(.055, .03, np.abs(d)), tie, .98, .02)          # the cord
    p = m.part('shaft'); m.parts.remove(p); m.add('shaft', p.net[[0, 1, 3, 4], ::2], W_LEG, p.paint, both=True, fine=p.fine)          # hardly seen below the rags: half as many faces
    for name in ('shaft', 'foot'): over(m, name, wind).fine *= .8
    for name, e, k in (('instep', 1, 41), ('instep2', -1, 44)):          # the loose ends
        x = .10 + 1.15 * (np.array(cut(3, k, 90)) - 90) / 180 * (1 if e < 0 else 1); N = np.array([np.stack([x, .8 + .087 * x + e * o * (1 - .10 * np.maximum(x - .7, 0)), h - dh * np.maximum(x, 0)], 1) for o, h, dh in ((.02, 1.50, .36), (.44, 1.24, .30), (.78, .52, .10))]); m.add(name, frayed(N, .25, .35, .05, k), solid('foot_l'), sacking((colour * .96, colour * 1.06, colour * .90, colour, colour * .84), k, .78, sides=1.), loop=False, both=True, fine=.26, inside=(.3, .8, .4), like=None if e > 0 else 'instep')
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
    """A wide hood of cloth that lies open round his face: brow, nose and chin stand out of it, so an eye gets to the sight, and who lies on his back still has a face. Its hem in the army's colour frames the face, a calm field of cloth lies on top, and it falls down his back without a neck."""
    C = (MOSS[0], MOSS[1], (MOSS[0] + MOSS[2]) / 2) if cloth is None else cloth; q = np.array([0, .18, .36, .54, .70, .85, 1]); R = []
    #    x, z of its top; x, half width, z beside the temples; the same where it lies on the shoulders
    for xt, zt, xs, ys, zs, xl, yl, zl in [(.30, 14.20, .02, .84, 13.4, .05, .84, 12.5), (.74, 14.06, .24, .93, 13.38, .20, .88, 12.2), (.88, 14.14, .36, 1.04, 13.38, .30, .98, 12.1), (.82, 14.32, .28, 1.14, 13.42, .20, 1.08, 12.05), (.60, 14.54, .10, 1.22, 13.46, .0, 1.20, 12.0),
                                           (.20, 14.72, -.16, 1.28, 13.50, -.26, 1.34, 11.95), (-.50, 14.80, -.58, 1.22, 13.50, -.68, 1.40, 11.9), (-1.30, 14.74, -1.10, 1.00, 13.35, -1.2, 1.24, 11.85), (-2.12, 14.46, -1.58, .68, 13.0, -1.7, .88, 11.8), (-2.30, 13.60, -1.84, .36, 12.4, -1.95, .46, 11.75)]:          # from the brow a flat ridge runs out behind him: with a round crown he was taken for a man in a turban
        a = np.minimum(q / .7, 1) * np.pi / 2; d = np.clip((q - .7) / .3, 0, 1); up = np.cos(a) + (1 - np.sin(a) - np.cos(a)) * .75 * np.clip((.3 - xt) / 1.2, 0, 1); half = np.stack([xs + (xt - xs) * up + (xl - xs) * d, ys * np.sin(a) ** .92 + (yl - ys) * d, zs + (zt - zs) * up + (zl - zs) * d], 1); R.append(np.r_[half[::-1], half[1:] * V(1, -1, 1)])
    def paint(c):
        c.lay(c.all, camo(c, *C, size=.8, seed=5, k=.8)); drape(c, .05, 1.0, (1, 1, 1)); folds(c, c.p.lu * .62, .8, 7, .04, .13, 1.0, (-.3, .3), seed=7); seam(c, np.where(c.u > c.row(4), c.y, 9), .035, .02, .14)
        c.col = c.col * (1 - .66 * (1 - step(c.row(1) - .02, c.row(1) + .01, c.u)))[..., None]; hem = c.row(4) + .25 * (c.row(5) - c.row(4)); on = band(c.row(1) + .004, hem, c.u, .004); c.H *= 1 - .6 * on; c.lay(on, ARMY * .94, .9, .04, team=True); seam(c, np.where(on > .5, (hem - c.u) * c.p.lu - .09, 9), .03)
    return m.add(name, np.array(R), W_HOOD, paint, loop=False, fine=.85, inside=(-.2, 0, 13.2))
def sheared(f, x0, by):
    """Cloth that hangs from an arm and reaches out as it goes back from x0: every point goes with the spot of the arm from which it hangs."""
    return lambda P: f(P - np.outer(np.maximum(x0 - X(P), 0) * by, V(0, 1, 0)))
def ghillie(m, seed=0):
    """The whole suit: a hood, a yoke of calm cloth in the army's colour over shoulders and back, below it a mantle of rags that falls over the shoulders and lies on the arms, a curtain of rags that hangs from each arm, rags round trunk and legs, and behind him a wide cape down to the ground. What is broad hangs from arms and legs or lies behind his back: so it spreads over the ground when he crouches or lies, and what is in front and at his sides lies close."""
    for name in ('trunk', 'sleeve', 'trouser'): over(m, name, lambda c: tatters(c, (MOSS[0] * .84, MOSS[0] * .92, MOSS[2] * .9, MOSS[2] * .78, MOSS[4] * .9))).fine = .17          # hardly seen: a small piece of the picture is enough, and it is dark, so that no pale bars look out where the rags open
    wrapped_boots(m); hood(m)
    def crown(a, rows):
        """Cloth over the shoulders. rows: z before him, at the sides, behind; reach before, behind, to the sides. What reaches farther out than his shoulders lies along the arm, which at rest is stretched out, and nowhere else: behind and before it the cloth hangs close to him, or it would stand there like a board when the arm is down."""
        c_, s_ = np.cos(np.radians(a)), np.abs(np.sin(np.radians(a))); out = []
        for zf, zs, zb, f, b, w in rows: P = ring((-.10, 0, 0), f, b, 1, 1, 2., a); P[:, 1] = np.sign(P[:, 1]) * (min(w, 1.75) * s_ + max(w - 1.75, 0) * s_ ** 8); P[:, 2] = np.where(c_ > 0, zf, zb) * (1 - s_ ** 2) + zs * s_ ** 2; out.append(P)
        return np.array(out)
    def on_hood(r, v, lift):
        """Places so far above the hood, in its row r (also between two rows), at the parts v of its way across."""
        h = m.part('hood'); u = np.interp(r, range(len(h.ku)), h.ku); G = h.at(np.array([u - .01, u, u + .01]), v); return G[1] + normals(G, False)[1] * h.sign * lift
    for name, n, rows, wide, k in (('tuft', 4, (5.5, 6.2, 7.1), .17, 25), ('crown', 7, (6.3, 7.0, 8.0), .32, 11), ('crown2', 7, (7.1, 7.8, 8.9), .43, 27)):          # sewn on straight across, one row behind the other, as on a roof: so they meet nowhere
        v = (np.array(cut(n, 11, 90)) - 90) / 180; rags(m, name, np.array([on_hood(r, .5 + wide * q * (2 * v - 1), lift) for r, q, lift in zip(rows, (.92, 1, 1.06), (.02, .06, .10))]), HEAD, k + seed, root=.74, loop=False, inside=(-.2, 0, 13.2), notch=.25, out=.04, like='crown' if name == 'crown2' else None)
    a = cut(8, 12, 108); rags(m, 'cheeks', crown(a, [(13.5, 13.60, 13.7, 1.0, 1.55, 1.30), (13.0, 13.0, 13.1, 1.1, 1.86, 1.50), (12.5, 12.35, 12.2, 1.1, 2.05, 1.70)]), W_HOOD, 12 + seed, loop=False)
    a = cut(11, 31); rows = crown(np.array(a), [(12.5, 12.78, 12.8, .62, .80, .84), (12.15, 12.68, 12.5, 1.00, 1.28, 1.40), (11.95, 12.55, 11.95, 1.16, 1.62, 1.95), (11.6, 12.40, 11.0, 1.28, 1.90, 2.40)])
    def calm(c): c.lay(c.all, ARMY * .94, .95, team=True); drape(c, .05, 1.1, (1, 1, 1), 21); folds(c, c.p.lu * .5, .6, 9, .05, .13, .9, (-.4, .4), seed=22); c.col = c.col * ((1 - .14 * step(.80, 1., c.u)) * woven(c, .03))[..., None]
    m.parts.append(Rag('yoke', rows, frayed(rows, .55, .22, .06, 31), W_MANTLE, calm, fine=.58, only=m.only))
    a = cut(16, 13); rags(m, 'mantle', crown(a, [(11.9, 12.42, 12.2, 1.10, 1.45, 1.9), (11.1, 12.24, 11.2, 1.34, 1.78, 2.6), (9.3, 11.80, 8.9, 1.52, 2.25, 3.6)]), W_MANTLE, 13 + seed, fine=.33)
    # Rows of one kind take the picture of the first of them (`like`), turned a little round him, so that the file stays small
    def round_him(name, n, rows, k, span=180, torn=None, by=0, rise=0., split=0., **more):
        """rise: how much higher it ends at his sides than behind him. split: how high it is open in the middle behind him."""
        a = np.array(cut(n, k, span)) + by; N = np.array([ring((cx, 0, z), f, b, w, w, 2.3, a) for z, cx, f, b, w in rows]); N[-1, :, 2] += rise * np.clip(np.abs(np.sin(np.radians(a))) * 1.9 - .9, 0, 1) + split * np.exp(-(np.sin(np.radians(a)) / .26) ** 2) * (np.cos(np.radians(a)) < 0); rags(m, name, N, W_CAPE, torn or k + seed, loop=span == 180, **more)
    round_him('chest', 11, [(11.2, -.08, .98, 1.8, 1.45), (9.9, -.07, 1.20, 2.20, 1.70), (7.6, -.03, 1.26, 2.34, 1.90)], 15, fine=.34)
    round_him('hem', 11, [(8.9, -.03, 1.04, 1.6, 1.52), (7.5, 0, 1.13, 1.92, 1.84), (5.0, .05, 1.22, 2.3, 2.3)], 14, torn=16, by=-9, like='chest')
    round_him('cape', 10, [(10.9, -.1, 1.3, 2.0, 1.66), (7.6, 0, 1.3, 2.75, 2.65), (4.0, 0, 1.3, 3.20, 3.30)], 17, span=98, fine=.26)
    round_him('train', 10, [(7.2, 0, 1.3, 2.1, 2.10), (4.2, 0, 1.3, 2.75, 2.85), (.8, 0, 1.3, 3.45, 3.60)], 17, torn=18, span=98, like='cape', rise=1.9, split=2.5)          # at his sides it ends above the boot: there it would stand out below the sole of a raised foot. In the middle it is open, as the coat of who rides: each half goes with its leg, and no board hangs between them when he stands wide
    N = m.part('train').net[[0, 2]].copy(); N[..., :2] -= .09 * unit(N[..., :2]); inside = tuple(mix(MOSS[2], MOSS[4], q) * k for q, k in ((.0, .80), (.5, .72), (1, .78), (.3, .66), (.8, .60)))
    m.parts.append(Rag('lining', N, N, W_CAPE, sacking(inside, 5, .80, bleached=.0), loop=False, fine=.14, only=m.only))          # the inner side of the same strips, dull and dark: what one sees between his legs is the inside of a torn cloth and not a board, and it ends where its outside ends
    def apron(P): w = .62 * step(7.0, 5.4, Z(P)); return {'hips': 1 - w, 'leg_l': w / 2, 'leg_r': w / 2}          # it hangs between the thighs, half way with both: so his lap is covered when he lies on his back with his legs apart
    v = np.array(cut(4, 6, 90)) / 90 - 2; rags(m, 'apron', np.array([np.stack([x - .10 * v ** 2, w * v, 0 * v + z], 1) for z, x, w in ((7.5, 1.00, .62), (6.3, 1.02, .66), (4.3, .96, .62))]), apron, 33, loop=False, fine=.3, inside=(-3, 0, 6), notch=.3, sides=0)
    leg = lambda name, n, rows, k, **more: rags(m, name, np.array([ring((x, .8, z), f, b, w, w * .92, 2.1, np.array(cut(n, 19)) + 31 * (k - 19)) for z, x, f, b, w in rows]), W_LEG, k + seed, both=True, notch=.3, root=.70, rough=.3, out=.08, sides=1., **more)
    leg('thigh', 5, [(6.5, .03, .78, .84, .76), (5.6, .05, .90, .96, .88), (3.7, .07, .92, .98, .94)], 19)
    leg('calf', 5, [(4.35, .07, .68, .60, .66), (3.7, .04, .80, .78, .76), (1.9, 0, .92, .98, .90)], 20, like='thigh')
    leg('ankle', 5, [(2.75, -.04, .62, .68, .64), (2.3, -.04, .78, .80, .76), (1.25, 0, .94, .90, .92)], 21, army=(0, 2, 3), fine=.3)          # torn from the cloth that is wound round his rifle. It ends above the boot: what hangs behind a heel stands out below the sole when he lies
    def curtain(name, n, y0, y1, out, rows, k, **more):
        """Rags that hang from the back of an arm between y0 and y1 and reach `out` along it for each unit they hang down. The arm at rest is stretched out: what goes back there hangs down as soon as it bends."""
        v = (np.array(cut(n, 22, 90)) - 90) / 180; y = y0 + (y1 - y0) * v; rags(m, name, np.array([np.stack([x + 0 * y, y + (rows[0][0] - x) * out, z + 0 * y], 1) for x, z in rows]), sheared(W_ARM, rows[0][0], out), k + seed, both=True, colours=DUSK, root=.66, notch=.18, rough=.4, out=.1, loop=False, inside=(-1, 3, 9), **more)
    curtain('elbow', 6, 3.2, 5.75, .05, [(-.25, 11.92), (-.62, 11.66), (-1.35, 11.05)], 23)
    for name, y0, z, k in (('over', 2.0, 1, 24), ('under', 3.9, 1, 28)):          # and some close round the sleeve
        rags(m, name, np.array([ring((-.05 + x, y, 11.45), a_, b_, l, r, 2., np.array(cut(5, 24)) + 23 * (k - 24), None, ((0, 0, 1), (1, 0, 0))) for y, x, a_, b_, l, r in [(y0, 0, .66, .64, .66, .64), (y0 + .7, -.02, .74, .68, .70, .76), (y0 + 1.9, -.06, .66, .60, .60, .78)]]), W_ARM, k + seed, both=True, colours=DUSK, root=.70, notch=.4, rough=.25, out=.05, like=None if name == 'over' else 'over')

def veil(m, name='veil', colour=None):
    """A cloth over mouth and nose, tied behind."""
    C = m.look['cloth'][0] if colour is None else colour; a = np.radians(np.linspace(-96, 96, 11)); R = [np.stack([-.02 + (r + b * np.exp(-(a / .22) ** 2)) * np.cos(a), (r - .14) * np.sin(a), z + .12 * np.cos(a) - .05 * np.sin(a) ** 2], 1) for z, r, b in [(13.02, .90, .14), (12.94, .97, .12), (12.70, .99, .05), (12.3, .96, 0), (11.95, 1.05, 0)]]
    def paint(c): c.lay(c.all, C); drape(c, .05, 1.1, (1, 1, 1.4), 9); folds(c, c.p.lu * .5, .5, 6, .05, .12, 1.0, (-.3, .3), seed=6)
    return m.add(name, np.array(R), HEAD, paint, loop=False, fine=1., inside=(0, 0, 12.8))

def coarse(m, sleeves=True, trousers=True, collar=True, bull=1., cols=8):
    """Trunk, sleeves and trousers for who wears something over them: the same man with a third of the faces. bull: how thick his bare neck is."""
    def paint(c): m.cloth(c); drape(c, .05)
    a = round_(12); m.body = m.add('trunk', np.array([ring((x, 0, z), f, b, w, w, 2.3, a) for z, x, f, b, w in [(7.0, 0, .3, .42, .55), (7.5, 0, .9, 1.0, 1.45), (8.6, -.03, .92, 1.0, 1.44), (9.7, -.07, 1.06, 1.04, 1.48), (10.9, -.10, 1.08, 1.02, 1.5), (11.66, -.11, .80, .88, 1.3)] + ([(12.05, -.11, .55, .60, .72), (12.3, -.06, .55, .58, .58)] if collar else [(11.95, -.12, .60, .74, 1.0), (12.2, -.10, .47 * bull, .60 * bull, .62 * bull), (12.5, -.05, .44 * bull, .50 * bull, .47 * bull), (12.7, -.08, .26 * bull, .46 * bull, .44 * bull)])]), W_TRUNK, paint, fine=.5)
    if sleeves: m.add('sleeve', limb([((-.05, y, 11.45), r, r, r, r * 1.04, 2.) for y, r in [(1.0, .46), (1.6, .72), (2.4, .66), (3.3, .56), (3.9, .55), (4.5, .54), (5.2, .50), (5.75, .46), (5.98, .36)]], round_(cols), ((0, 0, 1), (1, 0, 0))), W_ARM, paint, both=True, fine=.6)
    if trousers: m.add('trouser', limb([((x, .8, z), f, b, l, w, 2.1) for x, z, f, b, l, w in [(0, 8.0, .72, .84, .66, .60), (0, 7.2, .84, .92, .82, .72), (.05, 5.9, .78, .79, .77, .70), (.07, 4.8, .70, .67, .68, .66), (.07, 4.2, .68, .58, .64, .62), (.05, 3.6, .64, .68, .64, .62), (-.02, 2.6, .64, .72, .66, .64), (-.03, 2.2, .52, .60, .55, .53)]], round_(cols), ((1, 0, 0), (0, 1, 0))), W_LEG, paint, both=True, fine=.6)

def over(m, name, more):
    """Paints something over what a part has already."""
    p = m.part(name); before = p.paint
    def paint(c): before(c); more(c)
    p.paint = paint; return p
def army_gloves(m): [over(m, n, lambda c: c.lay(c.all, ARMY * .96, .9, team=True)) for n in ('palm', 'index', 'thumb')]

# ---------------------------------------------------------------- what they hold
def sniper(m, wrapped=True, hung=True):
    """A very long rifle with a bolt: a scope, two legs folded below the barrel; cloth in the army's colour wound round barrel and stock so that it does not shine."""
    L = m.look; dark = lambda k=1.: lambda c: (c.lay(c.all, L['gun'] * k, .65), light(c, .14)); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (8.6, 0, .55)); seat('load', 'weapon', HINGE)
    def body(c): c.lay(c.all, camo(c, L['iron'], L['iron'] * 1.12, L['iron'] * .86, 1.2), .8); light(c, .12)
    on('grip', pipe([(.06, 0, .40), (0, 0, .08), (-.10, 0, -.26), (-.18, 0, -.56)], [(.14, .20), (.12, .17), (.12, .17), (.13, .18)], 6, up=(0, 1, 0)), body, fine=.6)
    on('guard', pipe([(.10, 0, .08), (.24, 0, -.06), (.56, 0, -.06), (.76, 0, .52)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), dark(), fine=.3)
    k = [-3.0, -2.2, -1.5, -.7, .75, 1.5, 2.0, 3.3, 3.9, 4.3]; S = block(k, -1, 1, 0, 1, .22); x = S[..., 0]; lo, hi = np.interp(x, k, [-.34, -.26, -.06, .42, .46, .24, .12, .12, .22, .30]), np.interp(x, k, [.54, .56, .58, .68, .70, .70, .70, .70, .72, .72])
    S[..., 2] = lo + (hi - lo) * S[..., 2]; S[..., 1] *= np.interp(x, k, [.17, .17, .16, .16, .20, .19, .165, .165, .18, .17]); on('stock', S, body, flat=1.6, fine=.8)
    on('action', turned([(-.45, 0), (-.42, .15), (2.5, .17), (2.6, .12)], 8, (0, 0, .66), start=-67.5), dark(), flat=2, fine=.6); on('bolt', pipe([(.30, -.12, .68), (.16, -.34, .62), (.05, -.46, .56)], [.05, .05, .09], 5), dark(1.1), fine=.3)
    on('magazine', pipe([(1., 0, .56), (1.04, 0, -.22)], [(.10, .28)] * 2, 4, up=(0, 1, 0), turn=45), dark(.9), fine=.4)
    on('barrel', turned([(1.95, .13), (4.3, .12), (7.75, .095), (7.78, .16), (8.55, .16), (8.6, .09), (8.5, 0)], 8, (0, 0, .58)), dark(), flat=2, fine=.5)
    def tube(c): c.lay(c.all, L['gun'] * .92, .6); light(c, .14); glass(c, (c.a > 3.16) * 1., 0, 1.28, .24, rgb(26, 46, 56), rgb(70, 120, 132), .4); c.lay((c.a < 1.0) * (c.u < c.row(1)) * 1., rgb(40, 52, 56), .3)
    on('scope', turned([(1.02, 0), (.90, .22), (1.28, .22), (1.44, .14), (2.45, .14), (2.66, .26), (3.24, .27), (3.16, .2), (3.17, 0)], 10, (0, 0, 1.28)), tube, flat=2, fine=.9); on('knob', turned([(0, .11), (.30, .11), (.32, 0)], 6, (1.9, 0, 1.38), about('y', -90)), dark(.9), flat=2, fine=.4)          # so far ahead that the shot throws neither brow nor hood into it
    for i, x in enumerate((1.50, 2.36)): on(f'mount{i}', pipe([(x, 0, .66), (x, 0, 1.24)], [(.10, .12)] * 2, 4, up=(0, 1, 0), turn=45, close=(False, False)), dark(.9), fine=.3)
    pale = lambda c: (c.lay(c.all, rgb(132, 132, 118), .5), light(c, .16), c.lay(step(LEG - .32, LEG - .28, c.a), L['gun'] * .7, .9))
    on('clamp', block([4.10, 4.50], -.27, .27, .20, .52, .06), dark(1.05), flat=3, fine=.5)
    for n, y in (('legR', -1), ('legL', 1)): m.add(n, pipe([(0, .16 * y, .02), (.30, .19 * y, 0), (LEG - .34, .34 * y, 0), (LEG - .24, .35 * y, 0), (LEG, .37 * y, 0)], [.08, .075, .065, .11, .11], 5), solid('load'), pale, space='load', fine=.5)          # they hang on the bone `load`: folded at rest, swung down when he sets the rifle on them
    def wound(c): c.lay(c.all, ARMY, .95, team=True); d = (c.a * 1.7 + c.v + .12 * np.sin(c.a * 5)) % 1; c.H += .05 * step(0, .25, d) * (1 - step(.7, 1, d)); c.col = c.col * (1 - .12 * np.exp(-(np.minimum(d, 1 - d) / .09) ** 2))[..., None]; drape(c, .03, 2., (1, 1, 1))
    if wrapped:
        g = np.random.default_rng(4); xs = np.linspace(4.5, 7.7, 7); on('wrap', pipe([(x, 0, .62) for x in xs], [.20] + [.32 + g.uniform(-.02, .04) for _ in xs[2:]] + [.19], 8), wound, fine=.8)
        on('wrap2', pipe([(x, 0, z) for x, z in ((-2.90, .10), (-2.75, .10), (-2.1, .16), (-1.55, .25), (-1.4, .28))], [(.19, .44), (.24, .50), (.23, .44), (.22, .38), (.17, .30)], 8, up=(0, 1, 0)), wound, fine=.8)
    if hung:          # some rags from the stock, behind the two legs and clear of the hand
        for n, y, k in (('tufts', 1, 8), ('tufts2', -1, 13)): x = 3.15 + 1.0 * (np.array(cut(3, 8, 90)) - 90) / 180; on(n, frayed(np.array([[(q + .10 * i * y, (o + .24) * y, z) for q in x] for i, o, z in ((0, .0, .46), (1, .05, .10), (2, -.03, -.34))]), .5, .3, .03, k), sacking(DUSK, 31 + k, .78), loop=False, fine=.55, inside=(3.5, -y, 0), like=None if y > 0 else 'tufts')

# ---------------------------------------------------------------- bare arms, an open waistcoat
def W_WRIST(P):
    """A bare arm and its hand in one skin bend softly at the wrist."""
    return chain(('chest',), ('shoulder_l', Y, .6, 1.3), ('arm_l', Y, 1.1, 2.3), ('forearm_l', Y, 3.62, 4.58), ('twist_l', Y, 4.6, 5.3), ('hand_l', Y, 5.5, 6.25), ('fist_l', Y, 6.86, 7.12), ('fist2_l', Y, 7.38, 7.62))(P)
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
    R = [(1.00, .50, .48, .50, .50), (1.30, .71, .61, .68, .70), (1.70, .83, .69, .78, .80), (2.10, .82, .71, .79, .79), (2.50, .75, .70, .79, .74), (2.90, .68, .69, .79, .70), (3.30, .62, .64, .74, .66), (3.72, .54, .55, .61, .60), (4.12, .52, .51, .53, .60), (4.50, .56, .53, .59, .59), (4.90, .55, .51, .58, .54), (5.30, .44, .43, .47, .44), (5.62, .36, .35, .40, .38), (5.92, .30, .29, .345, .335), (6.20, .255, .245, .33, .32)]
    net = limb([((-.05, y, 11.45 + .05 * step(2.4, 1.4, y)), *(r * k(y) ** (1 - step(5.3, 6., y)) for r in rs), 2.) for y, *rs in R], round_(11), ((0, 0, 1), (1, 0, 0)))
    def paint(c):
        c.open = .3; c.lay(c.all, S, .7); y, z = c.y, c.z - 11.45; x = c.x + .05; c.H += .03 * (np.exp(-((y - 1.9) / .6) ** 2) * step(-.5, .7, z) + np.exp(-((y - 2.95) / .55) ** 2) * step(-.2, .8, x) + .8 * np.exp(-((y - 4.65) / .45) ** 2) * step(-.4, .6, x))          # the muscles run softly into each other: no ring round the arm
        c.col = mix(c.col, S * V(1.02, .88, .80), .35 * np.exp(-((y - 4.12) / .25) ** 2) * step(-.1, -.5, x)); c.col = c.col * (.96 + .07 * cloud(c.P, 1.2, 4, 2) - .05 * np.exp(-((y - 2.45 + .55 * np.abs(x)) / .22) ** 2) * step(.1, .5, z))[..., None]          # a soft shade where the shoulder ends, as a V on its outer side alone
        if band_: on = band(4.92, 5.52, y, .02); c.H *= 1 - on; c.lay(on, ARMY, .9, .05, team=True); seam(c, np.where(on > .5, np.abs(y - 5.22) - .22, 9), .03)
    return m.add(name, net, W_WRIST, paint, both=True)
def singlet(m, shirt, low=11.35):
    """Paint for the trunk of `coarse`: a shirt without sleeves over the trousers, above it skin."""
    S = m.look['skin']
    def paint(c):
        on = step(8.50, 8.54, c.z); c.H *= 1 - .6 * on; c.lay(on, shirt); drape(c, .03, 1., (1, 1, .5), 31); folds(c, c.p.lu * .42, .5, 6, .04, .14, .9, (-.4, .4), seed=14); c.H += .05 * on * np.exp(-((c.z - 10.75) / .45) ** 2 - ((np.abs(c.y) - .5) / .42) ** 2) * (c.x > 0)
        bare = step(-.03, .03, c.z - np.where(c.x > 0, low, 11.75) - .55 * np.abs(c.y) ** 2.5); c.lay(bare, S * .97, .7); seam(c, c.z - np.where(c.x > 0, low, 11.75) - .55 * np.abs(c.y) ** 2.5 + .07, .03)
        c.H += .010 * bare * np.exp(-((c.z - 11.86 + .1 * np.abs(c.y)) / .10) ** 2) * (c.x > 0) * step(.06, .2, np.abs(c.y))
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
def armholes(m, coat, colour=None):
    """The hem of a waistcoat round each arm: a flat band that lies on the waistcoat itself, where the arm comes out of it, and goes with it. So it stands off nowhere."""
    C = (m.look['vest'] if colour is None else colour) * .84; N = m.part('arm').net; u, v = np.linspace(0, 1, 90), np.linspace(0, 1, 90); G = coat.at(u, v); W = normals(G, False) * coat.sign; G, W = G.reshape(-1, 3), W.reshape(-1, 3); spots, out = [], []
    for k in range(0, N.shape[1]):          # along each line of the arm from the shoulder out: the first place where it has come through the cloth
        y = np.linspace(.55, 1.75, 60); L = np.stack([np.interp(y, N[:, k, 1], N[:, k, q]) for q in range(3)], 1); d = ((L[:, None] - G[None]) ** 2).sum(-1).argmin(1); up = ((L - G[d]) * W[d]).sum(1); i = int(np.argmax(up > 0)) if (up > 0).any() else len(y) - 1; spots.append(G[d[i]]); out.append(W[d[i]])
    turns = lambda a: (a + np.roll(a, 1, 0) + np.roll(a, -1, 0)) / 3; P, n = turns(np.array(spots)), unit(turns(np.array(out))); away = P - V(-.05, 1.2, 11.45); away = unit(away - n * (away * n).sum(1, keepdims=True))
    m.add('armhole', np.array([P + away * a + n * b for a, b in ((-.10, -.05), (-.07, .05), (.05, .075), (.15, .05), (.19, -.05))]), coat.bones, lambda c: (c.lay(c.all, C), drape(c, .02, 1.5, (1, 1, 1)), seam(c, c.p.lu * .72 - c.s, .025)), both=True, fine=.6, inside=(0, 1.2, 11.2))
def shoulder_straps(m, coat, colour):
    """The two straps of his small pack: from its lid over the shoulders and down to his sides, flat on the waistcoat."""
    def paint(c): c.lay(c.all, colour); drape(c, .02, 1.5, (1, 1, 1)); seam(c, np.minimum(c.t, c.p.lv - c.t) - .09, .02)
    lay_on(m, 'packstrap', [coat], [(-1.25, .66, 11.2), (-.98, .84, 11.7), (-.60, .96, 12.0), (-.10, 1.0, 12.1), (.40, .98, 11.95), (.80, .92, 11.6), (1.05, .88, 11.0), (1.12, 1.02, 10.4), (.90, 1.32, 9.8), (.45, 1.6, 9.5), (-.1, 1.7, 9.45), (-.6, 1.5, 9.5), (-1.0, 1.1, 9.65), (-1.2, .72, 9.9)], .28, paint, (.05,) * 8 + (.07, .09, .09, .09, .08, .06), coat.bones, fine_=1, aim=True, both=True, fine=.7)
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
        cheek = f * step(.16, .26, y) * band(12.60, 13.23, z, .05) + f * band(12.86, 12.97, z, .02) + f * (1 - step(12.66, 12.72, z)); c.col = mix(c.col, L['skin'] * (.99 + .03 * step(12.9, 13.1, z))[..., None], .85 * np.clip(cheek, 0, 1)); c.H *= 1 - .75 * f          # clean tanned skin, its relief flat: what looks up or down there is a pale or a brown spot
        low = f * band(.10, .53, y, .03); arch = 13.435 + .30 * (y - .10) * step(.56, .30, y) + .03 * step(.10, .3, y); c.col = c.col * (1 - .20 * low * np.exp(-((z - 13.40) / .035) ** 2))[..., None]; c.lay(.9 * low * band(-.045, .040, z - arch, .016), brows, rise=.03)
        c.H += .03 * f * np.exp(-((z - 13.45) / .12) ** 2) * step(.62, .4, y);          # the ridge below the brows; nothing between them, a crease there is a mole from two steps away
        stubble = step(12.98, 12.66, z - .25 * step(.35, -.15, c.x)) * step(-.32, -.10, c.x) * (1 - .8 * np.exp(-((z - 12.80) / .07) ** 2 - (y / .26) ** 4)); c.col = mix(c.col, L['skin'] * V(.74, .70, .70), .45 * stubble); c.col = mix(c.col, L['skin'] * V(.62, .5, .45), .5 * f * np.exp(-((z - 12.815 - .5 * (y - .2)) / .016) ** 2) * band(.20, .30, y, .02))          # and the corners of the mouth go up
        line = np.interp(np.degrees(np.arctan2(y, c.x + .12)), [0, 34, 56, 74, 92, 112, 180], [13.90, 13.99, 13.92, 13.55, 13.42, 13.15, 12.85]); on = step(-.07, .09, z - line); c.col = mix(c.col, crop * (.95 + .10 * cloud(c.P, 2.2, 3, 2))[..., None], .85 * on); c.H += .025 * on; c.rough = c.rough + (.9 - c.rough) * on
    return m.add(name, np.array(net), HEAD, face, fine=p.fine, only=p.only)
def shin_guards(m):
    """From the knee pads down over the shaft of the boot, in the army's colour: dark shins and boots are lost in the dark spot in which everybody stands."""
    a = np.radians([-66, -44, -22, 0, 22, 44, 66]); R = [[(x + (.66 + (o if abs(t) < 1 else -.10)) * math.cos(t), .8 + (.66 + (o if abs(t) < 1 else -.10)) * math.sin(t), z) for t in a] for z, x, o in [(3.72, .04, -.02), (3.58, .03, .14), (3.0, .0, .20), (2.35, -.02, .17), (1.62, .04, .14), (1.24, .34, .10), (1.16, .36, -.05)]]
    def paint(c): c.lay(c.all, m.look['pad'], .85); d = edge_of(c, .10); c.lay(step(0, .05, d), ARMY, .85, .03, team=True); c.H += .05 * np.exp(-((c.y - .8) / .12) ** 2); seam(c, c.z - 2.45, .035)
    m.add('shinguard', np.array(R), W_LEG, paint, loop=False, both=True)
def small_pack(m, w=1.5, h=1.55, d=1.10, z=10.72, colour=None):
    """A small pack high on his back, its lid in the army's colour. It begins inside his back: so no gap opens when it bounces."""
    L = m.look; C = L['canvas'] if colour is None else colour; B = solid('pack'); x = -.88
    def body(c): c.lay(c.all, C); drape(c, .04, 1., (1, 1, .6), 12); e = np.maximum(np.abs(c.y) - .48, np.abs(c.z - z + .32) - .30); on = c.x < x - .6 * d; c.lay((1 - step(-.03, .03, e)) * on, C * 1.08, rise=.05); seam(c, np.where(on, e + .08, 9), .025)
    m.add('pack', pillow((x, 0, z), (0, -1, 0), (0, 0, 1), (-1, 0, 0), w, h, d, .18, rows=2, cols=2, sink=0, bulge=.10, wall=.72), B, body, loop=False, flat=1.6); m.back('pack-back', (x - .02, 0, z), (0, -1, 0), (0, 0, 1), w * .97, h * .97, C, B); t = z + h / 2
    def lid(c): c.lay(c.all, C * .8); q = edge_of(c, .07); c.lay(step(0, .04, q), ARMY, .9, .02, team=True); drape(c, .02, 1., (1, 1, 1), 14)
    rows = [((x - .02, t - .02), (0, 1)), ((x - .10, t + .09), (-.1, 1)), ((x - .62 * d, t + .10), (-.1, 1)), ((x - d - .02, t - .06), (-.7, .7)), ((x - d - .12, t - .34), (-1, .1)), ((x - d - .10, t - .74), (-1, 0))]
    m.add('lid', np.array([[(px - unit(V(nx, nz))[0] * e, y * w / 2, pz - unit(V(nx, nz))[1] * e) for y, e in ((-1.10, .22), (-1.03, .05), (0, 0), (1.03, .05), (1.10, .22))] for (px, pz), (nx, nz) in rows]), B, lid, loop=False, flat=1.6, inside=(x, 0, z))
def thigh_strap(m, name, z, colour):
    """Round his left thigh alone."""
    m.add(name, np.array([ring((.03, .8, z + dz), f, b, w, w, 2.1, round_(9)) for dz, f, b, w in [(.13, .80, .86, .80), (.09, .87, .93, .86), (-.09, .87, .93, .86), (-.13, .80, .86, .80)]]), W_LEG, plain(colour), fine=.5)

# ---------------------------------------------------------------- a knife and its sheath, a heavy rifle
def sheath(m, colour=rgb(66, 50, 38), edge=rgb(172, 148, 104)):
    """A large knife on the outer side of his left thigh, in an open sheath: a plate of dark leather sewn with a pale thong, two loops over the blade and a cup for its point. So its long white blade is seen there as long as he does not use it, and when it is in his hand the sheath is empty. The knife itself hangs on the bone `bag` (moves_field.py)."""
    B = solid('leg_l'); flat = np.cross(BACK, BLADE); T = np.stack([BLADE, flat, BACK], 1); lay = lambda N: GRIP_AT + np.asarray(N, float) @ T.T
    def plate(c): x, _, z = np.moveaxis((c.P - GRIP_AT) @ T, -1, 0); c.lay(c.all, colour, .85); light(c, .10); w = np.interp(x, [.6, 3.3, 4.05], [.53, .50, .20]); c.lay(step(.05, .03, np.abs(np.abs(z) - w + .07)) * step(.66, .72, x), edge, .8, .02)
    m.add('sheath', lay([[(x, y, w * k) for y, k in ((-.07, -1), (-.10, -.5), (-.10, .5), (-.07, 1), (-.20, .9), (-.24, 0), (-.20, -.9))] for x, w in ((.62, .53), (1.7, .53), (3.3, .50), (3.85, .32), (4.05, .16))]), B, plate, flat=1.6, fine=.9)
    def loop(c): c.lay(c.all, colour * 1.25, .85); light(c, .12)
    for i, (x, w) in enumerate(((1.2, .52), (2.6, .51))): m.add(f'loop{i}', lay([[(x + d, y, z) for z, y in ((-w, -.14), (-w * .9, .05), (-.25, .15), (.25, .15), (w * .9, .05), (w, -.14))] for d in (-.13, .13)]), B, loop, loop=False, fine=.6, like='loop0' if i else None)
    m.add('cup', lay([[(x, y * k, z * k) for z, y in ((-.47, -.12), (-.37, .07), (0, .14), (.37, .07), (.47, -.12))] for x, k in ((3.28, 1.), (3.7, .84), (4.02, .42), (4.10, .05))]), B, loop, loop=False, fine=.6)
    for i, z in enumerate((6.75, 5.45)): thigh_strap(m, f'strap{i}', z, m.look['web'])
def knife(m, handle=rgb(206, 184, 136)):
    """Long and broad, its blade nearly white, its grip of pale bone between steel: it has to be seen from where one plays. One hangs at his thigh (`bag`), one lies in his left hand (`other`), and moves_field.py shows one of them at a time."""
    T = np.stack([BLADE, np.cross(BACK, BLADE), BACK], 1)
    def steel(c): c.open = .8; c.lay(c.all, rgb(238, 242, 240), .5); c.col = c.col * (1 - .16 * step(-.02, .02, c.c) * step(.30, .24, c.c))[..., None]
    grey = plain(rgb(150, 150, 142), .4)
    def grip(c): c.lay(c.all, handle, .7); light(c, .14); [seam(c, c.a - q, .05, .02, .2) for q in (-.34, -.14, .06, .26)]
    N = dict(blade=(np.array([[(x, .06 * k * math.sin(a), z + h * math.cos(a)) for a in np.radians([0, 90, 180, 270])] for x, h, z, k in [(.55, .32, 0, 1), (.9, .40, 0, 1), (2.75, .41, 0, 1), (3.45, .25, .14, .8), (3.9, .01, .30, .1)]]), steel, dict(flat=2, fine=.9)),
             haft=(pipe([(-.64, 0, 0), (-.56, 0, 0), (-.1, 0, 0), (.42, 0, 0)], [(.12, .16), (.13, .17), (.14, .19), (.12, .15)], 6, up=(0, 0, 1)), grip, dict(fine=.7)), crossguard=(block([.42, .58], -.13, .13, -.46, .48, .05), grey, dict(flat=3, fine=.5)), pommel=(block([-.84, -.62], -.17, .17, -.22, .22, .07), grey, dict(flat=3, fine=.4)))
    for name, (net, paint, k) in N.items(): m.add(name, GRIP_AT + net @ T.T, solid('bag'), paint, **k)
    only, m.only = m.only, 'other'
    for name, (net, paint, k) in N.items(): m.add(name + '2', net, solid('other'), paint, space='other', like=name, **k)
    m.only = only
def charge(m, colour=rgb(206, 200, 150)):
    """A pale brick with two dark bands round it and a small box with a lamp on it. It hangs on the bone `strap` and lies inside the drum of his rifle, where nobody sees it, until he takes it out of his pack (moves_field.py)."""
    x, y, z = CHARGE_AT; B = solid('strap')
    def brick(c): c.lay(c.all, colour, .8); light(c, .12); [c.lay(band(x + q - .07, x + q + .07, c.a, .01), rgb(60, 58, 50), .8, .01) for q in (-.38, .38)]
    m.add('charge', block([x - .64, x + .64], y - .24, y + .16, z - .42, z + .42, .05), B, brick, space='strap', flat=3, fine=.5)
    m.add('timer', block([x - .17, x + .17], y + .14, y + .30, z - .20, z + .20, .03, ends=(False, False)), B, lambda c: (c.lay(c.all, rgb(56, 62, 56), .8), c.lay((np.abs(c.LN[..., 1]) > .8) * step(.07, .05, np.hypot(c.a - x, c.c - z)), rgb(220, 60, 40), .4)), space='strap', flat=3, fine=.3)
def heavy(m, colour=rgb(66, 88, 60), top=rgb(118, 146, 104)):
    """A heavy automatic rifle, larger than life: a tall housing with a pale lid, a thick guard with slots round its barrel and an upright grip below it for the left hand, a well that goes down into a large drum, and a stock that drops away at once, so that his right forearm has room above it when he lets the rifle hang. It has no handle: nobody would carry it by one."""
    L = m.look; on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (7.08, 0, 1.0)); seat('load', 'weapon', (1., 0, -.35)); dark = lambda k=1.: lambda c: (c.lay(c.all, L['gun'] * k, .6), light(c, .14))
    def lid(c, low, high): c.lay(step(low, high, c.LN[..., 2]), top, .8)          # what one sees from above is pale
    def plate(c, k=1.): c.lay(c.all, mix(colour * k * .72, colour * k * 1.18, step(.35, 1.6, c.c)), .75); light(c, .22)          # its broad sides are light above and dark below, so that it is one large clear piece
    def housing(c):
        plate(c); side = step(.9, .99, np.abs(c.LN[..., 1])); [seam(c, np.where(side > .5, c.a - q, 9), .04, .02, .08) for q in (.0, 1.86)]; c.lay(side * band(.30, 1.55, c.a, .03) * band(.66, .90, c.c, .03), colour * .62, .7, -.03); lid(c, .45, .75)
    def jacket(c):
        plate(c, .96); side = step(.7, .95, np.abs(c.LN[..., 1])); [c.lay(side * (1 - step(.7, 1., ((c.a - q) / .21) ** 4 + ((c.c - 1.04) / .25) ** 4)), colour * .36, .8, -.04) for q in np.arange(2.62, 4.9, .62)]; lid(c, .5, .8)
    B = block([-.62, .5, 2.15], -.52, .47, .44, 1.64, .17); B[..., 2] -= np.where(B[..., 2] > .9, 1, 0) * np.interp(B[..., 1], [-.38, .47], [0, .74]) * step(2.3, 1.7, B[..., 0]); on('housing', B, housing, flat=3)          # its lid slopes down to the left, where his chest is; on('well', block([.66, 1.45, 2.22], -.43, .43, -.30, .56, .12), lambda c: (c.lay(c.all, colour * .9, .75), light(c, .2), [seam(c, np.where(np.abs(c.LN[..., 1]) > .7, c.c - z, 9), .04, .02, .1) for z in (.02, .20)]), flat=3, fine=.7)          # as broad as the drum is thick, so that the two are one piece also when the gun flies or lies
    J = block([2.05, 3.4, 5.25], -.60, .60, .38, 1.76, .22); q = step(3.3, 5.25, J[..., 0]); J[..., 1] *= 1 - .22 * q; J[..., 2] += np.where(J[..., 2] < .9, .16, -.26) * q; on('jacket', J, jacket, flat=3)
    x, _, z = FOREGRIP          # an upright grip below the guard: round it the left hand can close
    def ribs(c): c.lay(c.all, L['gun'] * .72, .85); light(c, .16); [seam(c, c.c - z - q, .05, .03, .14) for q in (-.42, -.21, 0, .21, .42)]
    on('foregrip', pipe([(x - .04, 0, .46), (x - .02, 0, .12), (x, 0, -.20), (x + .04, 0, -.56), (x + .05, 0, -.74)], [(.19, .16), (.16, .135), (.17, .145), (.17, .145), (.20, .18)], 6, up=(0, 1, 0)), ribs, fine=.7)
    on('barrel', turned([(5.1, .27), (5.95, .27), (6.0, .46), (6.98, .46), (7.08, .30), (6.86, 0)], 8, (0, 0, 1.0)), lambda c: (c.lay(c.all, L['gun'], .6), light(c, .20), [c.lay(band(q - .07, q + .07, c.a, .02) * band(-.16, .30, c.c - 1.0, .03), L['gun'] * .35, .8, -.03) for q in (6.22, 6.46, 6.70)]), flat=2, fine=.8)
    on('grip', pipe([(.06, 0, .56), (.03, 0, .10), (-.05, 0, -.24), (-.14, 0, -.58)], [(.14, .22), (.12, .17), (.12, .17), (.13, .18)], 8, up=(0, 1, 0)), dark(.8), fine=.8); on('guard', pipe([(.14, 0, .10), (.22, 0, -.06), (.56, 0, -.08), (.76, 0, .06)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), dark(), fine=.4)
    def butt(c): c.lay(c.all, colour * .84, .8); light(c, .22); lid(c, .6, .85); c.lay(step(-2.50, -2.56, c.a), L['gun'] * .7, .9)
    S = block([-2.70, -2.2, -1.6, -1.05, -.50], -.15, .15, 0, 1, .09); x = S[..., 0]; k = [-2.7, -2.2, -1.6, -1.05, -.5]; lo, hi = np.interp(x, k, [-.24, -.20, -.12, .04, .48]), np.interp(x, k, [.44, .36, .32, .46, 1.04]); S[..., 2] = lo + (hi - lo) * S[..., 2]; S[..., 1] -= .03 * step(-.45, -.95, x); on('stock', S, butt, flat=1.6)
    def round_box(c): c.lay(c.all, colour * .80, .7); r = np.hypot(c.a - .45, c.c + .10); side = step(.7, .95, np.abs(c.LN[..., 1])); [c.lay(side * band(q - .035, q + .035, r, .015), colour * .52, .7, -.02) for q in (.30, .62)]; c.col = c.col * (1 + .30 * step(.2, 1, c.LN[..., 2]))[..., None]
    m.add('drum', turned([(-.60, 0), (-.60, .79), (-.49, .92), (.49, .92), (.60, .79), (.60, 0)], 16, (.45, 0, -.10), about('z', 90)), solid('load'), round_box, space='load', flat=3, fine=.9)
    on('bead', block([4.62, 4.94], -.08, .08, 1.44, 2.0, .02), dark(), flat=3, fine=.5); on('notch', block([-.34, .04], -.44, -.12, 1.42, 1.80, .05), dark(), flat=3, fine=.4)
