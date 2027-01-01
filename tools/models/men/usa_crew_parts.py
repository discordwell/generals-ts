# What the pilot and the man who cleans poison away need beyond body.py: each a function that takes the man, as those of body.py do.
from body import *

def right(f): return lambda P: {k.replace('_l', '_r'): x for k, x in f(P * V(1, -1, 1)).items()}          # weights of the left side for a thing that he has on his right alone

def smaller(m, k):
    """All of him, places of his bones and of his skin, times one number (docs/men.md): the last thing that a man's page calls. What is painted keeps its measures. The game moves such a man by the ratio of his hips to the common ones, and from here on our own pictures do so too."""
    import stage
    for p in m.parts: p.places = [(a, np.diag([k, k, k, 1.]) @ rest, side) for a, rest, side in p.places]
    def size(k):
        for M in REST.values(): M[:3, 3] *= k
    size(k); old = stage.Moves.pose; tall = next(b['place'][2] for b in BONES if b['name'] == 'hips')
    def pose(s, name, t): k = REST['hips'][2, 3] / tall; size(1 / k); P = old(s, name, t); size(k); return {n: place(M[:3, 3] * k, M[:3, :3]) for n, M in P.items()}
    stage.Moves.pose = pose

def slip(m, name, k, axis, middle, rows):
    """Draws the end of a limb in, so that it lies wholly below what goes over it. rows: f(place along the axis 0, 1 or 2) -> how far on the way to k times its width."""
    net = m.part(name).net; across = [i for i in range(3) if i != axis]; t = 1 + (k - 1) * rows(net[..., axis])[..., None]; net[..., across] = V(*middle) + (net[..., across] - V(*middle)) * t

# ---------------------------------------------------------------- the pilot
def flying_helmet(m, name='helmet', shell=rgb(214, 216, 210), lining=rgb(66, 70, 72), k=.95):
    """A smooth hard shell that comes down over the ears as far as the jaw, open before the face, with a soft roll at its edge. Inside it is lined as far as his cheeks, so that nobody looks into it from below."""
    a = np.array(sides(16, 32, 47, 60, 78, 102, 126, 153)); s = np.abs(a); rim = np.interp(s, [0, 32, 47, 60, 78, 102, 126, 153, 180], [13.82, 13.76, 13.50, 13.02, 12.62, 12.52, 12.58, 12.66, 12.70]); R = []
    for up, t, q in [(.55, 0, .60), (.22, 0, .66), (.04, 0, .84), (-.02, 0, .955), (.02, 0, 1.0), (.11, 0, 1.03), (0, .30, 1.06), (0, .50, 1.03), (0, .68, .91), (0, .83, .69), (0, .94, .40), (0, 1., 0.)]:
        P = ring((-.06, 0, 0), 1.16 * q * k, 1.28 * q * k, 1.10 * q * k, 1.10 * q * k, 2.1, a); P[:, 2] = rim + up + (14.66 - rim) * t; R.append(P)
    def paint(c):
        c.lay(c.all, shell, .55); light(c, .05); c.lay((1 - step(13.84, 13.90, c.z)) * step(.45, .55, c.x) * (c.u > c.row(4)), lining, .95); c.lay(1 - step(c.row(5) - .012, c.row(5), c.u), m.look['rubber'], .9); c.lay(1 - step(c.row(3) - .01, c.row(3), c.u), lining, .95)
    m.add(name, np.array(R), HEAD, paint, fine=1.15, point=False)

def visor(m, name='visor', low=13.08, high=14.0, lens=(rgb(30, 34, 40), rgb(74, 88, 100))):
    """A dark one before the eyes, on the outside of the helmet, into which its ends sink."""
    a = np.radians([-83, -80, -66, -52, -39, -26, -13, 0, 13, 26, 39, 52, 66, 80, 83]); c_, s_ = np.cos(a), np.sin(a); nose = .16 * np.exp(-(np.degrees(a) / 13) ** 2); side = .30 * np.abs(s_) ** 3; end = .24 * step(80, 83, np.abs(np.degrees(a))); R = []
    for t, o in [(-.06, -.12), (0, .03), (.45, .09), (1., .06), (1.04, -.16)]:
        z = low + nose + side * .75 + (high - side * .5 - low - nose - side * .75) * t; lean = -.22 * np.clip(z - 13.75, 0, 1) - end; R.append(np.stack([-.06 + (1.19 + o + lean) * c_, (1.13 + o + lean) * s_, z], 1))
    def paint(c):
        q = c.u; c.lay(c.all, mix(np.broadcast_to(lens[0], c.P.shape), lens[1], step(.45, 1.1, q)), .22); d = edge_of(c, .07); c.lay(1 - step(-.01, .02, d), rgb(66, 68, 70), .8, .02)
        c.glow += (band(.56, .80, q + .05 * np.cos(2 * np.pi * (c.v - .5)), .08) * band(.24, .76, c.v, .12) * .16)[..., None] * V(.9, 1, 1)
    m.add(name, np.array(R), HEAD, paint, loop=False, fine=1.3, inside=(0, 0, 13.5))

def mask(m, name='mask', rubber=rgb(84, 90, 92)):
    """Over nose, mouth and chin, held by a strap on each side; from a ring below it a ribbed hose goes to his harness."""
    a = np.radians(np.linspace(-96, 96, 11)); cs, sn = np.cos(a), np.sin(a); R = []
    #     z      ahead  half width  how far back the edge goes
    for z, f, w, e in [(13.34, .74, .16, .50), (13.28, .92, .22, .46), (13.02, 1.08, .40, .30), (12.78, 1.12, .48, .26), (12.56, 1.02, .46, .26), (12.38, .80, .38, .24), (12.33, .60, .30, .24)]: R.append(np.stack([e + (f - e) * np.clip(cs, 0, 1) ** .8 - .12 * (cs < .05), w * sn * 1.06, z - .05 * sn ** 2], 1))
    def paint(c): c.lay(c.all, rubber, .8); light(c, .08); d = np.maximum(np.abs(c.y) - .20, np.abs(c.z - 12.84) - .22); c.lay((1 - step(-.03, .03, d)) * (c.x > .6), rubber * 1.28, .7, .035); seam(c, np.where(c.x > .5, np.abs(c.y) - .36, 9), .03)
    m.add(name, np.array(R), HEAD, paint, loop=False, fine=1.3, inside=(.2, 0, 12.8))
    for s, side in ((1, ''), (-1, '2')): m.add(name + '-strap' + side, np.array([[V(*p) * V(1, s, 1) + o * V(0, 0, .075) for o in (-1, 1)] for p in [(.66, .42, 12.84), (.56, .70, 12.86), (.34, .96, 12.90), (.10, 1.02, 12.96)]]), HEAD, plain(m.look['strap']), loop=False, fine=.7, inside=(0, 0, 12.9))
    way = [(.92, .03, 12.56), (1.06, .05, 12.40), (1.22, .12, 12.16), (1.32, .26, 11.82), (1.34, .46, 11.40), (1.26, .64, 10.98), (1.06, .74, 10.66)]; end = unit(V(*way[1]) - V(*way[0]))
    m.add(name + '-ring', pipe([V(*way[0]) + end * t for t in (-.06, .0, .17, .20)], [.20, .24, .24, .14], 8, up=(0, 1, 0), close=(False, False)), HEAD, plain(rubber * 1.28, .7), flat=2, fine=.8)
    m.add(name + '-joint', turned([(-.10, .20), (.04, .20), (.07, 0)], 7, way[-1], about('y', -30)), stuck(W_TRUNK, way[-1]), plain(rgb(140, 144, 142), .6), fine=.8)
    ribbed(m, name + '-hose', way, .125, chain(('chest',), ('head', Z, 11.0, 12.15)), rubber * .92)

def ribbed(m, name, path, r, bones, colour):
    """A hose with ribs."""
    def paint(c): c.lay(c.all, colour, .8); w = .5 + .5 * np.sin(c.s * 32); c.H += .025 * w; c.col = c.col * (.86 + .16 * w)[..., None]
    return m.add(name, pipe(path, [r] * len(path), 6, up=(0, 1, 0), close=(False, False)), bones, paint, fine=.8)

def parachute(m, w=2.5, h=2.7, d=1.05, z=10.66, colour=rgb(46, 50, 54)):
    """The pack of his parachute: a full soft bag high on the back, closed by four flaps that meet in the middle; its upper edge has the army's colour, which one sees from above."""
    B = solid('pack'); x = -1.16
    def paint(c):
        c.lay(c.all, colour); drape(c, .04, 1.1, (1, 1, .8), 12); y, q = c.y / (w / 2), (c.z - z) / (h / 2); on = c.x < x - d * .55; e = np.maximum(np.abs(y), np.abs(q))
        seam(c, np.where(on & (e > .22) & (e < .95), np.abs(y) - np.abs(q), 9), .035, .03, .20)
        c.lay(on * (1 - step(.17, .21, np.hypot(c.y, c.z - z))), colour * 1.3, rise=.04); c.lay(band(-.06, .06, c.y, .012) * on * (e < .6), colour * 1.45, rise=.02); c.lay(step(z + h * .5 - .66, z + h * .5 - .62, c.z), ARMY, .9, .03, team=True)
    m.add('pack', pillow((x, 0, z), (0, -1, 0), (-.06, 0, 1), (-1, 0, -.06), w, h, d, .26, rows=2, cols=2, sink=0, bulge=.16, wall=.62, top=1.06), B, paint, loop=False, flat=1.4)
    m.back('pack-back', (x - .02, 0, z), (0, -1, 0), (0, 0, 1), w * .96, h * .96, colour, B)

def loop_at(v): return 7.02 - .34 * np.cos(v * 2 * np.pi - np.pi / 2)          # how high the loop round a thigh lies, round the leg
def harness(m, colour=None, width=.34, thighs=True, apart=1.):
    """The straps that hold what is on his back: from the belt over both shoulders, across the chest with a buckle, and those of a parachute round each thigh too. apart: how far from each other they lie on the shoulders; less below a wide collar."""
    C = m.look['web'] if colour is None else colour; over = lambda p: V(p[0], p[1] * (1 - (1 - apart) * step(9.2, 11.4, p[2])), p[2]); near = lambda p: m.body.near(over(p))
    def web(c): c.lay(c.all, C); d = np.minimum(c.t, c.p.lv - c.t); seam(c, d - .09, .02, .01, .12)
    def bones(P): t = step(-.80, -1.08, X(P)); return {**{b: w * (1 - t) for b, w in W_SPINE(P).items()}, 'pack': t}
    way = [near(p) for p in [(2, .50, 8.9), (2, .58, 9.6), (2, .68, 10.4), (2, .78, 11.1), (1.4, .84, 11.6)]] + [(over(p), unit(V(*n))) for p, n in [((.40, .86, 12.05), (.7, .15, 1)), ((-.12, .87, 12.20), (0, .15, 1)), ((-.62, .86, 12.06), (-.7, .15, 1)), ((-1.02, .82, 11.66), (-1, 0, .4)), ((-1.14, .80, 11.2), (-1, 0, 0))]]
    p, n = np.array([q[0] for q in way]), np.array([q[1] for q in way]); n = unit(n); t = unit(np.gradient(p, axis=0)); w = unit(np.cross(n, t)) * width / 2
    m.add('harness', np.array([[a - b - e * .05, a - b * .92 + e * .05, a + b * .92 + e * .05, a + b - e * .05] for a, b, e in zip(p, w, n)]), bones, web, loop=False, both=True, fine=.9, inside=(0, .8, 10.8))
    def buckle(c): web(c); c.lay(1 - step(.15, .18, np.maximum(np.abs(c.y), np.abs(c.z - 10.55) * 1.2)), rgb(150, 152, 148), .5, .04)
    m.over_chest('harness-chest', [(-.72, 10.6), (-.3, 10.56), (.3, 10.56), (.72, 10.6)], width * .8, buckle, thick=.09)
    if not thighs: return
    old = m.leg.paint
    def loops(c): old(c); c.lay(band(-.12, .12, c.z - loop_at(c.v), .015), C, rise=.035)
    m.leg.paint = loops

def holster(m, colour=rgb(70, 66, 62)):
    """A pistol in a closed holster on his right thigh, flat and low enough that the hand which hangs beside it does not touch it; he never draws it. Both legs share one picture, so the left one has the strap too: there it holds the pad for his notes."""
    L = m.look; c0 = V(.16, -1.34, 5.72); W = stuck(right(W_LEG), c0)
    def leather(c): c.lay(c.all, colour, .8); seam(c, edge_of(c) - .10, .025); c.lay(band(6.02, 6.17, c.z, .015), colour * 1.25, rise=.03); c.lay(1 - step(.05, .07, np.hypot(c.x - .30, c.z - 6.10)), rgb(160, 160, 150), .5, .02)
    m.add('holster', pillow(c0, (1, -.10, 0), (.03, .02, 1), (.10, -1, .02), .70, 1.30, .21, .09, sink=.30, top=1.18), W, leather, loop=False, flat=2.4)
    m.add('pistol', pipe([(.03, -1.44, 6.22), (-.03, -1.44, 6.50), (-.12, -1.43, 6.72)], [(.09, .18), (.09, .16), (.10, .18)], 6, up=(0, 1, 0), close=(False, True)), W, plain(L['gun'] * .8, .7), flat=2, fine=.8)
    old = m.leg.paint
    def strap(c): old(c); c.lay(band(5.42, 5.62, c.z, .015), colour, rise=.03)
    m.leg.paint = strap

def pocket(m):
    """A flat pocket on the left thigh, where the hand that hangs beside it does not touch it."""
    c0 = V(.52, 1.30, 5.95); n = (.62, .80, .02)
    def paint(c): m.cloth(c, 7); drape(c); c.lay(1 - step(.34, .37, c.p.lu - c.s), m.look['cloth'][2] * 1.12, rise=.04); seam(c, edge_of(c) - .12, .025)
    m.add('pocket', pillow(c0, (-.80, .62, 0), (0, 0, 1), n, .92, 1.10, .17, .09, sink=.22), stuck(W_LEG, c0), paint, loop=False, flat=3)

def board(m, colour=rgb(176, 172, 152)):
    """The pad with his notes, strapped on the left thigh."""
    c0 = V(.76, .86, 5.9); n = (1, .10, .02)
    def paint(c): c.lay(c.all, rgb(84, 88, 84), .8); d = edge_of(c, .17); c.lay(step(0, .03, d), colour, .8, -.01); [seam(c, np.where(d > .05, c.z - q, 9), .02, .0, .16) for q in np.arange(5.55, 6.3, .14)]
    m.add('board', pillow(c0, (-.10, 1, 0), (0, 0, 1), n, .78, 1.05, .12, .05, sink=.10), stuck(W_LEG, c0), paint, loop=False, flat=3, fine=1.1)

# ---------------------------------------------------------------- the man who cleans poison away
def face_behind(m, c, **head):
    """The head of body.py seen from straight ahead, for a pane before it: colour at the places of the canvas c, and how much of it is head. So a clear pane needs no glass that one sees through."""
    who = Man(**m.look); who.head(**head); h = Canvas(who.parts[0], 420, 620); h.p.paint(h); n = h.normal(); lit = .60 + .30 * np.clip(n @ unit(V(.75, 0, .66)), 0, 1) + .18 * np.clip(n[..., 0], 0, 1); K = .016
    on = (h.N[..., 0] > .05) & (h.x > 0); i, j = np.rint((h.z[on] - 12.0) / K).astype(int), np.rint((h.y[on] + 1.2) / K).astype(int); order = np.argsort(h.x[on]); img = np.zeros((170, 151, 4)); img[np.clip(i[order], 0, 169), np.clip(j[order], 0, 150)] = np.c_[(h.col * lit[..., None])[on], np.ones(on.sum())][order]
    img = blur(img, .7); a = img[..., 3]; col = img[..., :3] / np.maximum(a, 1e-3)[..., None]; a = step(.25, .6, a); i, j = np.clip((c.z - 12.0) / K, 0, 168.9), np.clip((c.y * .94 + 1.2) / K, 0, 149.9); q, r = i.astype(int), j.astype(int); u, v = (i - q)[..., None], (j - r)[..., None]
    at = lambda M: (M[q, r] * (1 - v) + M[q, r + 1] * v) * (1 - u) + (M[q + 1, r] * (1 - v) + M[q + 1, r + 1] * v) * u; return at(col * a[..., None]), at(a[..., None])[..., 0]

def hood(m, name='hood'):
    """A wide closed hood, sewn to the suit: it lies in a fold round the neck and turns with the head."""
    a = np.array(sides(22, 45, 68, 92, 116, 140, 160)); R = []
    for z, f, b, w, x in [(11.62, .98, 1.04, 1.16, -.10), (11.82, 1.12, 1.18, 1.22, -.09), (12.08, 1.10, 1.18, 1.14, -.07), (12.30, .96, 1.08, 1.02, -.05), (12.56, 1.04, 1.22, 1.10, -.04), (12.95, 1.10, 1.32, 1.17, -.04), (13.45, 1.12, 1.38, 1.18, -.04), (13.95, 1.08, 1.34, 1.11, -.05), (14.34, .92, 1.16, .93, -.06), (14.60, .62, .80, .62, -.08), (14.74, .28, .36, .28, -.10), (14.77, 0, 0, 0, -.10)]: R.append(ring((x, 0, z), f, b, w, w, 2.15, a))
    def paint(c):
        m.cloth(c, 21); drape(c, .03, 1.1, (1, 1, .8), 22); folds(c, c.p.lu * c.row(3), .30, 11, .045, .12, .9, (-.25, .25), seed=23); folds(c, c.p.lu * c.row(6), .6, 4, .03, .16, .8, (-.5, .5), (.0, .25), 24); folds(c, c.p.lu * c.row(6), .6, 4, .03, .16, .8, (-.5, .5), (.75, 1.0), 25)
        seam(c, np.where((c.u > c.row(5)) & (c.x < .2), np.abs(c.y) - .52, 9), .03, .015, .08)
    m.add(name, np.array(R), W_NECK, paint, fine=1.1, point=False)

def pane(m, name='pane', **head):
    """The large clear pane before the face, in a soft dark frame, and behind it, over nose and mouth, a white half mask. head: as of Man.head."""
    a = np.radians(np.linspace(-70, 70, 11)); c_, s_ = np.cos(a), np.sin(a); side = np.abs(np.degrees(a) / 70) ** 4; lo, hi = 12.58 + .24 * side, 14.06 - .22 * side; R = []
    for t, o in [(-.07, -.14), (-.045, .05), (.02, .075), (.30, .12), (.66, .10), (.98, .03), (1.045, -.01), (1.07, -.20)]: z = lo + (hi - lo) * t; r = o - .13 * np.clip(z - 13.55, 0, 1) - .10 * side * (1 + 2 * (np.abs(np.degrees(a)) > 69)); R.append(np.stack([-.04 + (1.16 + r) * c_, (1.18 + r) * s_, z], 1))
    def paint(c):
        face, on = face_behind(m, c, **head); y, z = c.y, c.z; inside = mix(np.broadcast_to(m.look['cloth'][2] * .42, c.P.shape), m.look['cloth'][2] * .62, step(12.6, 13.9, z)); col = mix(inside, face / np.maximum(on, 1e-3)[..., None], on)
        # the mask: round over nose and mouth, a box on each side
        d = np.hypot(y / (.36 - .16 * step(12.95, 13.2, z)), (z - 12.84) / .36); col = mix(col, rgb(206, 208, 202) * (1.04 - .26 * np.clip(d, 0, 1) ** 2 - .18 * step(12.85, 12.55, z))[..., None], 1 - step(.94, 1.04, d)); q = np.hypot((np.abs(y) - .33) / .17, (z - 12.76) / .17); col = mix(col, rgb(122, 128, 126) * (1.1 - .25 * np.clip(q, 0, 1))[..., None], 1 - step(.9, 1.05, q)); col = mix(col, rgb(150, 154, 150), band(-.035, .035, z - 12.92 - .30 * (np.abs(y) - .3), .012) * step(.36, .40, np.abs(y)) * on)
        sky = .27 + .36 * step(13.25, 13.85, z + .12 * y) + .20 * band(-.12, .12, (y - .52) + (z - 13.2) * .32, .05) * step(12.7, 13.0, z); col = mix(col, rgb(206, 220, 224), np.clip(sky, 0, .66))
        c.lay(c.all, col, .12); c.open = .5; d = edge_of(c, .25); c.lay(1 - step(-.015, .015, d), m.look['rubber'] * .9, .9, .05)
    m.add(name, np.array(R), HEAD, paint, loop=False, fine=1.75, inside=(0, 0, 13.3))

def gauntlets(m):
    """The wide cuffs of his rubber gloves, drawn over the sleeves. Sleeve and wrist lie drawn in below them, and nothing of either comes through."""
    R = [(6.18, .30, .30, .33, .33), (6.04, .46, .46, .48, .48), (5.64, .62, .62, .64, .64), (5.10, .74, .74, .76, .78), (5.05, .74, .74, .76, .78), (5.08, .60, .60, .62, .64)]; L = m.look; hand = m.part('palm'); old = hand.paint
    m.add('gauntlet', limb([((-.05, y, 11.45), f, b, l, r, 2.) for y, f, b, l, r in R], round_(10), ((0, 0, 1), (1, 0, 0))), W_ARM, lambda c: (c.lay(c.all, L['glove'], .6), folds(c, .6, .4, 4, .03, .10, .7, seed=3), c.lay(band(4.9, 5.24, c.y, .02), L['glove'] * 1.2, rise=.02)), both=True, fine=.8)
    def rubber(c): keep, L['web'] = L['web'], L['glove']; old(c); L['web'] = keep          # no cloth strap at the wrist
    hand.paint = rubber; thumb = m.part('thumb').net; thumb[..., 2] += .15 * step(6.5, 7.1, thumb[..., 1]); slip(m, 'sleeve', .55, 1, (-.05, 11.45), lambda y: step(5.1, 5.6, y))

def danger(c, across, up, size, colour, dark=rgb(30, 32, 32)):
    """The sign that one knows him by from behind: a yellow field with cut corners in a broad black edge, and three black rings that meet. across, up: where on the part, from its middle."""
    a, b = np.abs(across) / size, np.abs(up) / (size * 1.12); d = np.maximum(np.maximum(a, b), (a + b) / 1.42); c.lay(1 - step(.98, 1.02, d), dark, .8, .02); c.lay(1 - step(.80, .84, d), colour, .7)
    x, y = across / size, up / size; far = np.hypot(x, y); ring_ = np.zeros_like(x)
    for k in (90, 210, 330): q = np.hypot(x - .30 * math.cos(math.radians(k)), y - .30 * math.sin(math.radians(k))); ring_ = np.maximum(ring_, band(.20, .345, q, .025))
    c.lay(np.maximum(ring_ * step(.10, .13, far), (1 - step(.10, .13, far)) * step(.04, .07, far)) * (far < .72), dark, .8)

def tank(m, r=.86, low=9.15, high=12.0, colour=rgb(206, 180, 58), sign=rgb(244, 210, 44)):
    """The tank on his back, upright on a dark plate to which the straps go, with a valve above, a pump below and the danger sign behind."""
    B = solid('pack'); x = -1.14 - r; dark = m.look['rubber']; up = about('y', -90)
    def metal(c):
        c.lay(c.all, colour, .5); z = c.z; c.col = c.col * (.92 + .14 * step(-.9, .2, c.LN[..., 2] * .6 - c.LN[..., 1] * .5))[..., None]; [c.lay(band(q - .10, q + .10, z, .015), dark, .9, .03) for q in (low + .28, high - .30)]
        danger(c, np.arctan2(c.y, x - c.x) * r, z - (low + high) / 2 + .01, .94, sign)
    m.add('tank', turned([(low - .22, 0), (low - .20, .34), (low - .10, r * .80), (low + .12, r), (high - .30, r), (high - .02, r * .84), (high + .14, r * .46), (high + .18, 0)], 14, (x, 0, 0), up), B, metal, fine=1.15)
    m.add('valve', turned([(high + .10, .17), (high + .34, .17), (high + .36, .30), (high + .50, .30), (high + .52, 0)], 8, (x, 0, 0), up), B, plain(rgb(112, 50, 44), .7), flat=2, fine=.8)
    def plate(c): c.lay(c.all, dark); drape(c, .01); seam(c, edge_of(c) - .34, .03)
    m.add('frame', pillow((-1.06, 0, 10.45), (0, -1, 0), (-.04, 0, 1), (-1, 0, -.04), 2.02, 2.7, .30, .12, sink=.12, top=1.0), B, plate, loop=False, flat=3, fine=.7)
    m.add('pump', pillow((-1.10, -.10, 8.90), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.15, .62, 1.05, .12, sink=0, wall=.8), B, plain(dark * 1.25, .8), loop=False, flat=3, fine=.8)

class Sprayer:
    """What he sprays with: a thick silver cone that grows wider ahead, from it a barrel that goes over into blue, the grip of a pistol below and a ribbed waist for the left hand. In the space of `weapon`."""
    Y, Z = .10, 1.0; HOSE = (.62, .10, .62); MUZZLE = (7.42, .10, 1.0)
    def __init__(l, m):
        L = m.look; steel = rgb(146, 152, 156); dark = L['rubber']; on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); at = (0, l.Y, l.Z); seat('muzzle', 'weapon', l.MUZZLE)
        def metal(c): c.lay(c.all, steel, .45); light(c, .24)
        def rear(c): metal(c); [c.lay(band(q - .06, q + .06, c.a, .012), dark, .9, .03) for q in (-.72, .72)]
        on('housing', turned([(-1.16, 0), (-1.14, .22), (-.94, .40), (.86, .50), (1.08, .34)], 11, at), rear)
        def waist(c): c.lay(c.all, dark * 1.45, .9); w = .5 + .5 * np.sin(c.a * 30); c.H += .02 * w; c.col = c.col * (.85 + .2 * w)[..., None]
        on('waist', turned([(1.00, .22), (2.50, .22)], 9, (0, l.Y + .14, l.Z + .05)), waist, fine=.8)          # where his fingers close
        def cone(c): metal(c); c.lay(band(2.50, 2.62, c.a, .012), dark, .9, .03); c.lay(step(4.66, 4.70, c.a) + (c.u > c.row(3)), rgb(62, 84, 78), .8, .03)
        on('cone', turned([(2.36, .28), (2.54, .48), (4.76, .84), (4.92, .84), (5.03, .70), (4.99, .22)], 13, at), cone)
        def barrel(c): metal(c); c.col = mix(c.col, rgb(52, 76, 158), step(5.3, 6.5, c.a)); c.lay((c.u > c.row(4)) * 1., rgb(34, 40, 56), .8)
        on('barrel', turned([(4.90, .27), (6.92, .25), (7.06, .32), (7.40, .34), (7.42, .25), (7.16, .13), (7.14, 0)], 9, at), barrel)
        on('grip', pipe([(.10, .06, .72), (.06, .02, .42), (0, 0, .12), (-.06, 0, -.22), (-.14, 0, -.58)], [(.13, .22), (.12, .19), (.12, .17), (.12, .17), (.14, .19)], 8, up=(0, 1, 0)), plain(dark, .9), fine=.8)
        on('guard', pipe([(.24, .04, .62), (.26, 0, .0), (.54, 0, -.05), (.74, .04, .62)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), plain(dark * .9), fine=.4)

def hose(m, start, end, out, r=.15, colour=None, pose='hip/stand', rows=14, half=.64):
    """A hose from a place on his pack to one on what he holds (in the space of `weapon`). It is laid out as he stands, hanging in a bow past his right hip, and brought back from there to the rest. Up to `half` it goes with his hips, from there on with the weapon, and no point with both: so, when the
    weapon has left his hands, it is a plain line from the one to the other, and never stands up in the air. out: the two places that draw the bow, in the space of his chest."""
    import stage
    P = stage.Moves(os.path.join(HERE, '../../../models/men/movements.glb')).pose(pose, 0); D = {n: P[n] @ inv(REST[n]) for n in ('pack', 'hips', 'weapon', 'chest')}; spot = lambda n, p: move(D[n], V(*p)[None])[0]
    Q = np.array([spot('pack', start), *[spot('chest', q) for q in out], move(P['weapon'], V(*end)[None])[0]]); t = np.linspace(0, 1, rows)[:, None]; way = (1 - t) ** 3 * Q[0] + 3 * t * (1 - t) ** 2 * Q[1] + 3 * t * t * (1 - t) * Q[2] + t ** 3 * Q[3]
    net = pipe(way, [r] * rows, 6, up=(0, 1, 0), close=(False, False)); low = step(.05, .42, t[:, 0]); mine = t[:, 0] < half; length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]; C = m.look['rubber'] if colour is None else colour
    rest = np.array([move(inv((1 - w) * D['pack'] + w * D['hips'] if on else D['weapon']), row) for w, on, row in zip(low, mine, net)])
    def bones(X_): i = np.concatenate([((x[:, None] - rest.mean(1)[None]) ** 2).sum(-1).argmin(1) for x in np.array_split(X_, 1 + len(X_) // 4000)]); w, on = low[i], mine[i]; return {'pack': (1 - w) * on, 'hips': w * on, 'weapon': 1. - on}
    def ribs(c): c.lay(c.all, C, .8); w = .5 + .5 * np.sin(np.interp(c.u, c.p.ku, length) * 28); c.H += .02 * w; c.col = c.col * (.86 + .16 * w)[..., None]
    return m.add('hose', rest, bones, ribs, flat=-3, fine=.6)
