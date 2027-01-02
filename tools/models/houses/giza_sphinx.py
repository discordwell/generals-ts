# The great sphinx: a lion lying in the sand with the head of a king, hewn out of the living rock. Wind has drawn many thin torn layers out of its flanks and its chest, which die away in its haunches; the two flat ends of its headcloth hang beside its cheeks down to the shoulders, chipped at their edge; its eyes are worn hollows and its nose is gone.
from houses.landmarks_parts import *

SIZE, ROCK, DARK_, PALE_ = 1024, rgb(186, 134, 76), rgb(92, 56, 28), rgb(226, 188, 130)
bump = lambda x, m, s: np.exp(-((x - m) / s) ** 2)
table = lambda text: np.array([[float(v) for v in row.split()] for row in text.split(',')]).T

# ---------------------------------------------------------------- the beds of the rock: where each ends, and how hard it is
_g = np.random.default_rng(23); ENDS = np.cumsum(_g.choice([.8, 1.1, 1.5, 2.1, 3.2], 90)) - 9; HARD = np.where(np.arange(90) % 2, 1, -1) * _g.uniform(.25, 1, 90)
def bed(s, z):
    """How hard the rock is at the height z, s along the body (-1 to 1): beds lie nearly level, sway a little, and are torn: here and there one is broken out"""
    q = z + 4. * (cloud(np.c_[s * .016, 0 * s, 0 * s + 4], 1., 5, 2) - .5) + 1.8 * (cloud(np.c_[s * .06, z * .05, 0 * s], 1., 6, 2) - .5); at, h = np.c_[np.r_[-99, ENDS[:-1]] + .14, ENDS - .14].ravel(), HARD.repeat(2); return np.interp(q, at, h) * np.clip(.15 + 1.5 * cloud(np.c_[s * .09, q * .3, 0 * s + 9], 1., 7, 3), 0, 1.3)
def _crack(g, u, v, long, lean):
    """One way through the rock, jagged, with a branch or two: (from, to, how wide)"""
    out, p, n = [], V(u, v), int(long / 3.4)
    for i in range(n):
        q = p + V(3.4 * g.uniform(.6, 1.3), 3.4 * (lean + g.normal(0, .42))); out.append((p, q, .34 * (1 - .7 * i / n))); p = q
        if g.uniform() < .14: r = p + V(3. * g.uniform(.4, 1), 3.2 * g.choice((-1, 1)) * g.uniform(.5, 1)); out.append((p, r, .16)); out.append((r, r + V(2.6, 1.2 * g.normal()), .1))
    return out
_g2 = np.random.default_rng(12); CRACKS = [w for x, v, long, lean in ((-146, 6, 62, .05), (-132, -19, 44, -.12), (-122, 24, 58, .07), (-96, -7, 76, .03), (-70, 15, 60, -.05), (-48, -22, 52, .04), (-140, 45, 34, .22), (-138, -48, 38, -.16), (-128, 62, 30, -.2), (-122, -66, 32, .2)) for w in _crack(_g2, x, v, long, lean)]      # along its back and round its haunch: x, and how far round the back from its ridge
def cracked(c, split, seed):
    """Long cracks along the back and over the haunch, black with a pale lip, where `split` is above 0"""
    u, v = c.x, 46 * np.arctan2(c.y, np.maximum(c.z - 22, 1.)); best, lip = np.full(len(u), 9.), np.full(len(u), 9.); wave = 1.3 * (cloud(c.P, .5, seed + 61, 2) - .5)
    for a, e, wide in CRACKS:
        on = np.nonzero((u > min(a[0], e[0]) - 2) & (u < max(a[0], e[0]) + 2) & (v > min(a[1], e[1]) - 2) & (v < max(a[1], e[1]) + 2))[0]
        if not len(on): continue
        P = np.c_[u[on], v[on] + wave[on]]; t = np.clip((P - a) @ (e - a) / ((e - a) @ (e - a)), 0, 1)[:, None]; d = P - a - t * (e - a); far = np.linalg.norm(d, axis=1) - wide; best[on] = np.minimum(best[on], far); lip[on] = np.minimum(lip[on], np.abs(far - .45) + 9 * (d[:, 1] > 0))
    c.lay(.42 * split * step(.4, .1, lip), PALE_); c.lay(.84 * split * step(.30, -.05, best), DARK_ * .42)
def rock(c, much=1., rough=1., seed=4, deep=1., split=0.):
    """Old weathered stone. much: how far one sees its beds; rough: how coarse its grain is; deep: how dark its soft beds and the cracks between them; split: how many long cracks run through it"""
    s, up = c.x - .9 * np.abs(c.y), np.clip(1.15 - np.abs(c.N[:, 2]) ** 2, 0, 1); h = bed(s, c.z); much = much * (.3 + .7 * step(-96, -66, c.x)); c.lay(c.all, ROCK, .97); c.col = c.col * (.82 + .34 * cloud(c.P, .045, seed + 3, 3))[:, None]; c.lay(.30 * step(.55, .95, c.N[:, 2]), PALE_); c.lay(.50 * much * up * np.clip(h, 0, 1), PALE_); c.lay(.66 * deep * much * up * np.clip(-h * 1.2, 0, 1), DARK_)
    thread = cloud(np.c_[s * .11, .3 * np.abs(c.y) * (1 - up), c.z * (1 - .2 * (1 - up))], 1.6, seed + 5, 3); where = much * (.25 + .9 * step(.38, .62, cloud(c.P * V(.5, .5, 1.6), .13, seed + 6, 3))); c.lay(.72 * np.minimum(where * deep, 1.3) * step(.55, .66, thread), DARK_ * .72); c.lay(.5 * where * step(.45, .34, thread), PALE_)
    grain, pits, large = cloud(c.P * V(.8, .8, 1.1), 1.5, seed + 21, 2), cloud(c.P, 2.4, seed + 31, 2), cloud(c.P * V(.7, .7, 1.1), .5, seed + 41, 3); k = rough * (1 - .25 * much * up); c.lay(.43 * k * step(.53, .72, grain), DARK_ * .85); c.lay(.34 * k * step(.47, .28, grain), PALE_ * 1.06); c.lay(.34 * k * step(.58, .76, pits), DARK_ * .66); c.lay(.26 * k * step(.57, .72, large), DARK_ * 1.3); c.lay(.26 * k * step(.42, .28, large), PALE_)
    if np.any(split): cracked(c, split, seed)
    c.lay(.55 * step(5., 0., c.z + 4 * (cloud(c.P, .1, 3, 2) - .5)), rgb(206, 164, 104)); c.edge = c.edge * 0 + 9
def skin(c):
    """Of its body: dark where the soft beds lie back under the hard ones, pale on the edges of these"""
    s = c.x - .9 * np.abs(c.y); z = c.z + 1.6 * (cloud(np.c_[s * .07, c.z * .1, 0 * s], 1., 8, 2) - .5); k = step(-80, -58, c.x) * (np.abs(c.N[:, 2]) < .8); low = step(56, 52, c.z); chest = step(16, 30, c.x) * step(78, 70, c.z); rock(c, .42 + .58 * np.maximum(low, .8 * chest), .9, 4, 1 + .12 * low * step(-84, -66, c.x), step(-6, -24, c.x)); torn_ = .45 + .75 * cloud(c.P * V(.12, .12, .5), 1., 51, 2); [c.lay(.78 * k * m * torn_ * band(a, e, z, .8), q) for a, e, m, q in ((33.8, 46, .66, DARK_ * 1.05), (49., 52, .9, DARK_ * .7), (18, 29.6, .46, DARK_), (2, 12, .36, DARK_), (12.6, 15.4, .6, DARK_ * .8), (47.1, 48.3, .46, PALE_), (31.4, 32.7, .44, PALE_), (39.2, 40.4, .5, DARK_ * .7))]
    c.lay(.34 * chest * (1 - low) * step(.52, .70, cloud(np.c_[s * .05, .35 * c.z + .9 * (cloud(np.c_[s * .03, 0 * s, 0 * s], 1., 63, 2) - .5), 0 * s], 1.7, 62, 2)), DARK_ * .9); c.lay(.4 * chest * (1 - low) * step(.46, .30, cloud(np.c_[s * .05, .35 * c.z + .9 * (cloud(np.c_[s * .03, 0 * s, 0 * s], 1., 63, 2) - .5), 0 * s], 1.7, 62, 2)), PALE_)
    line = np.interp((z + .8 * (cloud(np.c_[s * .2, z * .1, 0 * s], 1., 58, 2) - .5)) * 1.9, np.arange(150.) - 8, np.random.default_rng(6).uniform(0, 1, 150)); there = k * step(55, 50, z) * np.clip(2.4 * cloud(np.c_[s * .16, z * .5, 0 * s], 1., 59, 2) - .7, 0, 1); c.lay(.62 * there * step(.60, .78, line), DARK_ * .62); c.lay(.34 * there * step(.30, .14, line), PALE_)
    c.lay(.5 * step(.55, .8, c.N[:, 2]) * step(-112, -96, c.x) * step(.60, .68, cloud(c.P * V(.22, 1., 1.), 1., 60, 2)), DARK_ * .8)
def limb(c):
    """Of its legs: rough rock, toes at their ends"""
    rock(c, .22, .95, 11, ); there_ = step(.46, .64, cloud(c.P, .09, 18, 3)); hole = .6 * cloud(c.P * V(.7, .8, 1.3), .62, 17, 3) + .4 * cloud(c.P, 1.9, 19, 2); c.lay(.5 * there_ * step(.54, .68, hole), DARK_ * .66); c.lay(.3 * there_ * step(.47, .36, hole), PALE_); y = np.abs(c.y); toe = np.where(c.x > 0, step(143, 150, c.x) * step(.9, .35, np.abs(((y - 31) / 8.2 + .5) % 1 - .5) * 8.2), step(-62, -56, c.x) * step(.8, .3, np.abs(((y - 45.4) / 7. + .5) % 1 - .5) * 7.)); c.lay(.75 * toe * step(-.6, .1, c.N[:, 2]), DARK_ * .6)

# ---------------------------------------------------------------- its body
REAR = table('-157 0,-155.4 13,-152 24,-145 35.5,-137 42,-129 46,-119 49,-110 51,-104 51.5,-99 48.5,-93.5 40.5,-88 34.5,-83 32.5')      # round its haunch, as from above: x and half the width, at the height 22
UP = table('-3 1.08 -157 36 96,3 1.07 -157 35.6 95,10 1.05 -157 35 92,18 1.02 -156.5 34.6 89,20 1.01 -156 33.4 87.5,26 .985 -155.6 32.8 85.6,31.5 .95 -155 33 83.4,33.6 .935 -154.6 29.2 79,37 .915 -154 28. 74.6,43 .88 -151.6 28.6 73.6,46.2 .86 -150 30.4 73.6,48 .84 -149 30 72.4,49.4 .83 -148.4 26.6 67,52 .79 -147 26.4 65.4')      # by height: how much of that, where it begins behind, half the width of its flank, and how far its chest reaches
TOP = table('-157 40,-148 49,-138 58,-126 64,-112 67.6,-98 69.4,-60 70,-20 70.4,6 72,18 74,30 82')         # its back
NECK = table('56 .97 1.5 2 .97,61 .95 3.2 3.4 .95,66 .92 5.2 4.6 .92,70.5 .87 7 6 .87,74 .68 8.6 8 .74,78.5 .42 9.6 7 .5,86 .3 12 5 .34')      # by height: how wide it is in front, how far that lies back, how far its corners do, how wide it is at the side
def body(b):
    """One smooth half, the other is its mirror: from the tail round the haunch, along the flank, round the corner of the chest to its middle. Each row is a height; the last seven rise over the back, and in front up the neck"""
    zs = np.unique(np.r_[-3, np.arange(1.5, 50, 2.2), 52, UP[0][3:-1]]); zs = zs[np.r_[True, np.diff(zs) > .9]]; xs = np.linspace(-78, 62, 27); far = np.r_[REAR[0], xs, 200, 201, 202, 203, 204, 205, 206]; n = len(far); rear = far <= -83; net = []
    for z in np.r_[zs, 901:908]:
        v = max(z - 900, 0) / 7; h = min(z, 52.); k, start, W, e = (np.interp(h, UP[0], q) for q in UP[1:]); breast = step(14, 36, far); wide = W + breast * (4.6 if h < 32.6 else 3.6 * step(36, 34, h) if h < 36 else 3.) ; y = np.where(rear, k * np.interp(far, *REAR), wide); y = np.where(rear & (far > -99), np.maximum(y, W * step(-99, -90, far)), y); x = np.where(rear, start + (far + 157) * (-83 - start) / 74, np.minimum(far, e - 5)); i = (far - 200).clip(0, 6)
        front = far >= 200; x = np.where(front, e - np.array([5, 1.6, .3, 0, 0, 0, 0])[i.astype(int)], x); y = np.where(front, wide.max() * np.array([1, .97, .86, .66, .44, .22, 0])[i.astype(int)], y); zz = np.full(n, h)
        if v:                                                            # over the back to its ridge; in front up to the head, and there inwards
            a = v * np.pi / 2; over = np.stack([x + 16 * v ** 1.5 * step(-108, -152, x), y * np.cos(a) ** .8, 52 + (np.interp(x + 16 * step(-108, -152, x), *TOP) - 52) * np.sin(a) ** .8], -1); up = NECK[0][int(z - 901)]; slim, back, pull, side_ = (np.interp(up, NECK[0], q) for q in NECK[1:])
            neck = np.stack([np.where(front, x - back - pull * (y / 30) ** 2, np.minimum(18 + (x - 18) * (1 - .1 * (up - 52) / 34), x[n - 7] - back - pull)), np.where(front, y * slim, y * side_ * (1 - .5 * step(60, 84, up) * step(48, 14, np.minimum(x, 48)))), np.full(n, up)], -1)
            if v > .99: neck = np.c_[neck[:, 0] * .5 + 20, 0 * y, 0 * y + 88]
            w = step(-4, 27, np.where(front, 99, x))[:, None]; x, y, zz = (over * (1 - w) + neck * w).T
        net.append(np.c_[x, y, zz])
    net = np.array(net); f = net.reshape(-1, 3); s = f[:, 0] - .9 * f[:, 1]; fade = step(-88, -62, f[:, 0]) * .9 + .1; fade = fade * step(74, 62, f[:, 2]) + .25 * step(62, 74, f[:, 2]) * (f[:, 0] > 20); way = men.normals(net, False).reshape(-1, 3); way = way * np.sign((way * (f - V(-30, 0, 20)) * (1, 1, .4)).sum()); push = 1.5 * bed(s, f[:, 2]) * fade * np.clip(1.2 - np.abs(way[:, 2]), 0, 1) + 2.4 * (cloud(f, .07, 31, 3) - .5) + 1.2 * (cloud(f, .3, 32, 2) - .5); push = push * step(0, 3, f[:, 1]); net = (f + way * push[:, None] * (1, 1, .3)).reshape(net.shape); net[:, 0, 1] = net[:, -1, 1] = 0; net[-1, :, 1] = 0
    no = men.normals(net, False); no = no * np.where((no * way.reshape(net.shape)).sum(-1, keepdims=True) < 0, -1, 1); no[:, [0, -1], 1] = 0; no[-1, :, 1] = 0; b.add([grid(net, unit(no))], skin, both=True)
def along_x(b, rows, paint, cols=18, p=.72, wild=0., toes=None, **k):
    """A limb along x: (x, y of its middle, half its width, how high, from what height); p: how boxy; wild: how uneven"""
    a = np.linspace(-.06, 1.06, cols) * np.pi; net = np.array([np.stack([np.full(cols, float(x)), y - w * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** p, z0 + (h - z0) * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** p], -1) for x, y, w, h, z0 in rows]); net[..., 2] = np.maximum(net[..., 2], -3.5); f = net.reshape(-1, 3); mid = np.array([(x, y, z0 + (h - z0) * .3) for x, y, w, h, z0 in rows]).repeat(cols, 0); f = f + unit(f - mid) * (wild * ((cloud(f, .085, 5, 3) - .5) * 2 + .8 * (cloud(f, .28, 6, 2) - .5) * 2) * step(-2, 2, f[:, 2]))[:, None]; net = f.reshape(net.shape)
    if toes: last, n, deep = toes; net[-last:, :, 0] -= deep * (np.abs(np.sin(np.linspace(0, n * np.pi, cols))) < .36)[None] * np.linspace(.5, 1, last)[:, None]
    ends = [net[i].mean(0) * (1, 1, .8) + (q, 0, 0) for i, q in ((0, -1.), (-1, 1.))]; net = np.concatenate([np.broadcast_to(ends[0], (1, cols, 3)), net, np.broadcast_to(ends[1], (1, cols, 3))]); n = men.normals(net, False); mid = np.array([(x, y, z0 + (h - z0) * .3) for x, y, w, h, z0 in [rows[0], *rows, rows[-1]]])[:, None]; n = n * np.where(((net - mid) * n).sum(-1, keepdims=True) < 0, -1, 1); b.add([grid(net, n)], paint, **k)

# ---------------------------------------------------------------- its head
def head(b):
    """The king's face, broad above and narrow at the chin; what stands out of it is pushed out of the same net. From the brow on it is the cloth, worn smooth"""
    T = np.array([(62, 60, 20, 14), (74, 58.5, 24, 13), (81, 59, 26, 12.4), (83.4, 62.5, 27, 9.6), (85, 66.4, 28, 8.4), (88, 68, 28, 10.2), (92, 68.4, 28, 12.1), (97, 68, 28, 13.7), (102, 67.6, 27, 14.5), (106, 66.8, 26, 14.9), (110, 67.2, 26, 15.1), (114, 65.6, 26, 15.2), (117.4, 64.2, 26, 15.), (119, 63., 26, 14.6), (121.6, 60., 27, 13), (123.8, 55.5, 30, 10.4), (125.4, 49, 34, 6.4), (126, 43, 41, .01)])
    z = np.r_[62, 70, 76, 80, 82, 83.4, np.arange(85., 113.5, 1.4), 114.4, 115.4, 117.2, 118.2, 119.6, 121.6, 123.8, 125.4, 126]; F, B, W = (np.interp(z, T[:, 0], T[:, k])[:, None] for k in (1, 2, 3)); a = np.radians(np.r_[np.linspace(-180, -72, 6)[:-1], np.linspace(-72, 72, 41), np.linspace(72, 180, 6)[1:]]); A, Z = np.meshgrid(a, z); ca, sa = np.cos(A), np.sin(A); mid = 45.; x = mid + np.where(ca > 0, F - mid, mid - B) * np.sign(ca) * np.abs(ca) ** .9; y = W * np.sign(sa) * np.abs(sa) ** .9; u, on = np.abs(y), x > 52
    d = on * (-3.9 * bump(u, 6.4, 3.7) * bump(Z, 105.6, 2.5) + 1.2 * bump(u, 6.2, 2.2) * bump(Z, 104.6, 1.3) + 2.2 * bump(u, 6, 5) * bump(Z, 109.5, 1.5) + 2.4 * bump(u, 0, 2.4) * bump(Z, 101.5, 4.6) + 1.3 * bump(u, 0, 3.8) * bump(Z, 97.8, 1.9) - 1.2 * bump(u, 0, 7) * bump(Z, 95., 1.1) + 2. * bump(u, 0, 5) * bump(Z, 92.9, 1.1) - 1.6 * bump(u, 0, 6) * bump(Z, 91.4, .7) + 1.8 * bump(u, 0, 4.4) * bump(Z, 89.9, 1.1) - .9 * bump(u, 0, 5) * bump(Z, 88., .9) + 1.7 * bump(u, 0, 4.2) * bump(Z, 86.2, 1.4) + 1.3 * bump(u, 9.5, 3) * bump(Z, 99, 3.4)) + .5 * step(115.6, 116.4, Z) * step(126, 121, Z) + 1.1 * (cloud(np.stack([x, y, Z], -1).reshape(-1, 3), .16, 9, 3).reshape(x.shape) - .5)
    out = unit(np.stack([x - mid + 6, y, 0 * x], -1)); net = np.stack([x, y, Z], -1) + out * d[..., None]; n = men.normals(net, False); n = n * np.where((n * np.stack([x - mid, y, (Z - 96) * .4], -1)).sum(-1, keepdims=True) < 0, -1, 1)
    def face(c):
        rock(c, .30, .9, 21, ); u, front, cheek = np.abs(c.y), c.x > 54, c.z < 114.8; c.lay(.14 * front * cheek, PALE_ * .94); torn_, small = cloud(c.P, .55, 51, 3) - .5, cloud(c.P * V(.5, .7, 1.6), 1.3, 52, 2) - .5
        hollow = np.exp(-((u - 6.3) / 4.3) ** 2 - ((c.z - 105.3 - .5 * small) / 1.9) ** 2) * front; c.lay(.86 * step(.40, .74, hollow + 1.3 * torn_ + .9 * small), DARK_ * .42); c.lay(.5 * front * step(.25, .7, np.exp(-((u - 6.2) / 2.6) ** 2 - ((c.z - 104.) / .8) ** 2) + .8 * small), PALE_ * .95)                          # worn hollows with what is left of a lid
        c.lay(.62 * front * (np.abs((u - 6.5) / 5.6) < 1) * step(.75, .3, np.abs(c.z - 108.2 - .8 * (1 - ((u - 6.5) / 5.4) ** 2) + 1.3 * small)) * step(-.10, .05, torn_), DARK_ * .7); lip = c.z - 91.4 + .012 * u * u + 1.1 * small; c.lay(.78 * front * step(.75, .3, np.abs(lip)) * (u < 6.8) * (.55 + .45 * step(-.2, .0, torn_)), DARK_ * .5); c.lay(.4 * front * step(.7, .3, np.abs(lip + 1.3)) * (u < 5) * step(-.05, .1, torn_), DARK_ * .9)
        c.lay(.45 * front * step(1.1, .6, np.maximum(u / 3.6, np.abs(c.z - 99) / 3.6) + .8 * torn_), PALE_ * .92); c.lay(.6 * front * step(1, .4, np.hypot((u - 1.9) / 1.2, (c.z - 96.3) / .9) + .8 * torn_), DARK_ * .6); c.lay(.36 * front * step(.6, .25, np.abs(u - 3.6 - .5 * (98.5 - c.z)) + small) * (c.z < 98) * (c.z > 92), DARK_)
        c.col = c.col * (1 - .26 * step(.55, .2, np.abs(c.z - 116. - .03 * u * u / 9)) * (c.x > 46) * step(.3, .55, cloud(c.P, .3, 44, 2)))[:, None]
    b.add([grid(net, n)], face, fine=1.7)
    ear = [((46.5, 14.4, 99.2), (1.2, 0, 0), (0, .6, .4)), ((47.2, 15.6, 101), (2., 0, .3), (0, 1.2, .2)), ((47.6, 16.4, 103.6), (2.7, 0, .2), (0, 1.5, 0)), ((47.2, 16.6, 106.4), (2.9, 0, 0), (0, 1.5, 0)), ((46.6, 16.2, 108.6), (2.1, 0, -.4), (0, 1.2, 0)), ((46.3, 15.6, 109.8), (.9, 0, -.2), (0, .6, 0))]; a = np.linspace(0, 2 * np.pi, 9)[:-1]; net = np.array([V(*m) + np.cos(a)[:, None] * V(*w) + np.sin(a)[:, None] * V(*t) for m, w, t in ear]); b.add(soft(net, True), lambda c: (rock(c, .1, .6, 5), c.lay(.6 * step(1., .5, np.hypot((c.a - 47.6) / 1.5, (c.c - 104.6) / 2.6)), DARK_)), both=True, fine=1.3)
HOOD = table('126.7 3 40,125.7 8 35.5,124 12 32,120 16.8 25.6,116 20.4 20.4,111 24.6 16.4,106 27.8 13.6,101 30.6 12.2,96 32.8 11.6,92.5 33.8 12.2,89.5 31.2 13.4,85 30 15,80 29 16.6,76 28.6 17.8,72.5 28.2 18.8,68 25.5 21')        # by height: half its width, and how far back it reaches
def cloth(b):
    """The king's headcloth: behind, a full round hood that runs out into the shoulders; in front of it on each side a flat end that hangs from the brow beside the cheek down to the shoulder, a hand thick, its outer edge chipped"""
    for side in (1, -1):
        a = np.linspace(0, np.pi / 2, 9); rows = []
        for i, (z, W, B) in enumerate(HOOD.T):
            W = W + (0 if z > 110 or z < 74 else .9 * math.sin(z * 1.7 + 2 * side) - (1.5 if side < 0 and 82 < z < 90 else 0)); wing = float(step(116, 108, z)); inner = np.interp(z, [68, 78, 90, 98, 109, 117, 127], [11, 11.6, 11.9, 12.6, 14.4, 14.2, 2.]); front = np.interp(z, [68, 73, 78, 90, 110, 118, 127], [49.5, 49.2, 48.4, 47.4, 46.8, 46.4, 44.]); drop = (lambda y: z - .9 * step(70, 78, z) * step(95, 80, z) * (y - 20) * .16) if z < 95 else (lambda y: z)      # its lower folds hang aslant
            q = [(45.2 - (45.2 - B) * math.cos(t), W * math.sin(t) ** .9) for t in a] + [(front - .25, W - .25 * wing), (front, W - 1.1), (front - .1 * wing, (W + inner) / 2), (front - .5 * wing, min(inner + 1., W - .3)), (front - 3.4 * wing - .2, min(inner, W - .4))]; rows.append([(x, side * min(y, W), drop(y)) for x, y in q])
        net = np.array(rows, float); f = net.reshape(-1, 3); net = (f + unit((f - V(36, 0, 98)) * (1, 1, .3)) * (1.5 * (cloud(f, .09, 15, 3) - .5) * step(0, 3, np.abs(f[:, 1])) * (f[:, 0] < 44))[:, None]).reshape(net.shape); n = men.normals(net, False); n = n * np.sign((n * (net - V(38, side * 8, 99)) * (1, 1, .2)).sum()); n[:, 0] = n[:, 0] * (1, 0, 1); flat = np.zeros(net.shape[1], bool); flat[-5:-1] = True; n[3:, flat] = unit(n[3:, flat] * .25 + (1, 0, .1)); n = unit(n)
        def folds(c): rock(c, .15, .8, 33); k = (c.z + .42 * np.abs(c.y)) / 2.5 + .25 * (cloud(c.P, .2, 42, 2) - .5); c.col = c.col * (1 - .24 * step(.34, .10, np.abs(k - np.round(k))) * (c.x > 44) * step(.40, .58, cloud(c.P, .12, 41, 2)))[:, None]; c.lay(.45 * (c.x > 45.6) * step(1.6, .3, np.abs(np.abs(c.y) - np.interp(c.z, HOOD[0][::-1], HOOD[1][::-1]) + .8) + 1.6 * (cloud(c.P, .5, 43, 2) - .5)), PALE_)
        b.add([grid(net, n)], folds, both=True, fine=1.1)

def shade(b):
    """What throws its shadow: the same forms with few corners, a little inside of them all over. A box whose corners stand out of the rock tears the shadow off it"""
    rings, less = [], 2.6
    for x in (-151, -146, -139, -127, -112, -99, -88, -60, -20, 12, 26, 44, 54):
        rear = x <= -83; top = np.interp(x, [-157, -148, -138, -126, -112, -98, -60, -20, 6, 16, 50, 56, 62], [38, 47, 56, 62, 66, 68, 69, 69, 70, 71, 70.5, 62, 52]) - 1.6; q = []
        for z in (-1., 16., 31., 44., 52.): k, start, W, _ = (np.interp(z, UP[0], r) for r in UP[1:]); w = np.interp(x, *REAR) * k if rear else W; w = np.interp(-157 + (x - start) * 74 / (-83 - start), *REAR) * k if rear else w; w = min(w, 28.) if 24 < z < 50 and not rear else w; q.append((max(w - less, 7.), min(z, top * (.5 + z / 110))))
        w = q[-1][0]; q += [(w * .86, min(top - 1, 52 + (top - 52) * .55 if top > 52 else top * .97)), (w * .5, top - .4), (0., top)] if x < 16 else [(w * .97, 52 + (top - 52) * .55), (w * .88, top - .6), (0., top)]; rings.append([(x, y, z) for y, z in q] + [(x, -y, z) for y, z in q[-2::-1]])
    b.throws(solid(rings, 0)); a = np.linspace(-np.pi, np.pi, 10, endpoint=False); hood = []
    for z in (66, 76, 86, 92, 100, 108, 116, 122): W, B = (np.interp(z, HOOD[0][::-1], r[::-1]) for r in HOOD[1:]); hood.append([(x, y, z) for x, y in ((45, -W + 2), (45, W - 2), (B + .66 * (45 - B), W - 2.6), (B + .26 * (45 - B), W * .62), (B + 2, 0), (B + .26 * (45 - B), -W * .62), (B + .66 * (45 - B), -W + 2.6))])
    b.throws(solid(hood, 0)); b.throws(solid([[(x0 + (x1 - x0) * u, w * v, z) for u, v in ((0, -1), (.72, -1), (1, -.45), (1, .45), (.72, 1), (0, 1))] for z, x0, x1, w in ((72, 26, 53, 8), (84, 30, 57, 7), (86.5, 30, 63, 8.5), (96, 30, 62, 11.5), (110, 30, 61, 13), (117, 30, 62, 12.6), (121, 32, 57, 10))], 0))
    for legs in (HIND, FORE):
        for s in (1, -1): b.throws(solid([[(x, s * (y + w * u), z0 + (h - z0) * v) for u, v in ((-.78, -.1), (.78, -.1), (.76, .55), (.45, .86), (-.45, .86), (-.76, .55))] for x, y, w, h, z0 in legs[1:-1]], 0))
HIND = [(-108, 44, 11, 14, 0), (-98, 45, 12.2, 19, 0), (-84, 45.4, 12, 19.6, 0), (-70, 45.4, 12, 19, 0), (-60, 45.4, 12, 18, 0), (-53, 45.4, 11, 14.4, 0), (-49.4, 45.4, 9., 9, 0)]
FORE = [(16, 34, 6, 20, 0), (26, 36, 12, 32, 0), (36, 36.5, 14.6, 36, 0), (50, 36.6, 15, 35, 0), (64, 35.4, 15.4, 33, 0), (78, 33.4, 16.4, 29, 0), (92, 31.8, 16.8, 24, 0), (108, 31.4, 17, 20.6, 0), (124, 31.2, 17, 20.2, 0), (139, 31, 17, 19, 0), (150, 31, 16.8, 16.6, 0), (158.6, 31, 15.6, 12, 0), (163, 31, 13, 7, 0)]

def make(state='whole'):
    b = Landmark(skin, 'whole', points=1024); b.quality = 78, 40; toolbox.tank.PAD = toolbox.PAD = 5; b.look |= dict(dusty=.1); body(b)
    along_x(b, HIND, limb, 14, .55, 1.3, (2, 4, 1.8), both=True, fine=.8); along_x(b, FORE, limb, 17, .58, 1.5, (3, 4, 3.6), both=True, fine=.9)
    head(b); cloth(b); b.add(solid([[(x, y, z) for y, z in ((-5.2, -1), (5.2, -1), (5.2, 9), (4.4, 11.6), (2.4, 13.4), (0, 14), (-2.4, 13.4), (-4.4, 11.6), (-5.2, 9))] for x in (95.4, 97.2)], .2), lambda c: (c.lay(c.all, rgb(158, 116, 82), .9), blotch(c, 1.1, .84, .2, 3)), fine=.9)
    shade(b); b.cast = [[Sheet(s.at + (i * .05), s.normal, s.flat, s.tri) for s in body_] for i, body_ in enumerate(b.cast)]; return b
def replaces(house, state): return ['cmgspyra']
KINDS = {'cmgspyra': make}
