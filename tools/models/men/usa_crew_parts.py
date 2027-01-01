# What the pilot and the man who cleans poison away need beyond body.py: each a function that takes the man, as those of body.py do.
from body import *

def carries(own, other):
    """His own way to stand, go and fall, as soon as the movements have it (moves_usa_crew.py)."""
    b = open(os.path.join(HERE, '../../../models/men/movements.glb'), 'rb').read(); J = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); return own if any(a['name'] == own + '/stand' for a in J['animations']) else other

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
    lies = lambda y, z, off: (lambda q, n: q + n * off)(*m.body.near(V(2, y, z))); way = [V(.92, .03, 12.56), V(1.03, .05, 12.38), V(1.05, .12, 12.14), (V(1.05, .12, 12.14) + lies(.38, 11.58, .17)) / 2 + V(.03, -.02, .06), lies(.38, 11.58, .17), lies(.52, 11.22, .17), lies(.60, 10.88, .17)]; end = unit(way[1] - way[0]); down = unit(way[-1] - way[-2])          # from his chin straight to the chest, and it lies there: so it stands in no bow over who lies on his back
    m.add(name + '-ring', pipe([way[0] + end * t for t in (-.06, .0, .17, .20)], [.20, .24, .24, .14], 8, up=(0, 1, 0), close=(False, False)), HEAD, plain(rubber * 1.28, .7), flat=2, fine=.8)
    m.add(name + '-joint', turned([(-.07, .12), (-.05, .19), (.06, .19), (.08, .155), (.34, .155), (.38, 0)], 8, way[-1], np.stack([down, unit(np.cross(V(1, 0, 0), down)), unit(np.cross(down, np.cross(V(1, 0, 0), down)))], 1)), stuck(W_TRUNK, way[-1]), plain(rgb(150, 154, 150), .6), flat=2, fine=.8)          # the hose ends in it, on the strap
    ribbed(m, name + '-hose', way, .125, chain(('chest',), ('head', Z, 11.55, 12.25)), rubber * .92)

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
    m.add('pack-back', np.array([[(x - .02, y * w / 2 * k, z + q * h / 2) for y in (1, 0, -1)] for q, k in ((-1, 1.), (1, 1.06))]), B, plain(colour * .8), loop=False, fine=.3, inside=(x - 1, 0, z))          # as wide as the pack, else one looks past it at the colour inside

def loop_at(v): return 7.02 - .34 * np.cos(v * 2 * np.pi - np.pi / 2)          # how high the loop round a thigh lies, round the leg
def harness(m, colour=None, width=.34, thighs=True, apart=1.):
    """The straps that hold what is on his back: from the belt over both shoulders, across the chest with a buckle, and those of a parachute round each thigh too. apart: how far from each other they lie on the shoulders; less below a wide collar."""
    C = m.look['web'] if colour is None else colour; over = lambda p: V(p[0], p[1] * (1 - (1 - apart) * step(9.2, 11.4, p[2])), p[2]); near = lambda p: (lambda q, n: (q + n * .07 * step(10.4, 11.0, p[2]), n))(*m.body.near(over(p)))          # under the collar it lies a little higher, else the coarse mesh of the chest comes through
    def web(c): c.lay(c.all, C); d = np.minimum(c.t, c.p.lv - c.t); seam(c, d - .09, .02, .01, .12)
    way = [near(p) for p in [(2, .50, 8.9), (2, .58, 9.6), (2, .68, 10.4), (2, .78, 11.0), (1.9, .81, 11.35), (1.5, .84, 11.62)]] + [(over(p), unit(V(*n))) for p, n in [((.40, .86, 12.05), (.7, .15, 1)), ((-.12, .87, 12.20), (0, .15, 1)), ((-.62, .86, 12.06), (-.7, .15, 1)), ((-1.02, .82, 11.66), (-1, 0, .4)), ((-1.14, .80, 11.2), (-1, 0, 0))]]
    p, n = np.array([q[0] for q in way]), np.array([q[1] for q in way]); n = unit(n); t = unit(np.gradient(p, axis=0)); w = unit(np.cross(n, t)) * width / 2
    m.add('harness', np.array([[a - b - e * .05, a - b * .92 + e * .05, a + b * .92 + e * .05, a + b - e * .05] for a, b, e in zip(p, w, n)]), W_SPINE, web, loop=False, both=True, fine=.9, inside=(0, .8, 10.8))          # not with the pack: that is torn off whoever falls on his back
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

RADIO_AT = V(-.06, 1.20, 8.30)
def radio(m, colour=rgb(44, 48, 50)):
    """What he calls for help with: a black set as long as a hand, in the left one (`other`), its aerial on `load`, which draws it out. As long as he does not need it, it is in the pouch on his belt before the left hip."""
    B, turned_ = solid('other'), about('y', -90); on = lambda name, net, paint, **k: m.add(name, net, B, paint, space='other', **k)
    def case(c): c.lay(c.all, colour, .8); seam(c, c.c - .86, .03); c.lay(band(.50, .78, c.c, .015) * band(-.15, .15, c.b, .015) * (c.a > .2), rgb(126, 148, 126), .4, .01); [c.lay((1 - step(.035, .05, np.hypot(c.b - y, c.c - z))) * (c.a > .2), rgb(188, 186, 172), .7, .02) for y in (-.1, 0, .1) for z in (.30, .18, .06)]
    on('radio', block([-.52, 1.12], -.25, .25, -.27, .27, .09, R=turned_), case, flat=3, fine=1.2); on('radio-knob', turned([(1.08, .10), (1.26, .10), (1.28, 0)], 7, (-.10, -.11, 0), turned_), plain(rgb(150, 150, 142), .6), flat=2, fine=.6)
    m.add('aerial', turned([(-.1, .05), (1.42, .045), (1.44, .085), (1.62, .085), (1.66, 0)], 5, (0, 0, 0), turned_), solid('load'), lambda c: (c.lay(c.all, rgb(120, 122, 120), .5), c.lay(step(1.40, 1.43, c.c), rgb(206, 92, 40), .7)), space='load', flat=2, fine=.6)
def radio_pouch(m):
    """Where the radio is: a stiff case with a lid, upright on his belt at the left side, behind the thigh that he lifts when he kneels."""
    q, n = m.body.near(RADIO_AT * V(1, 2, 1)); C = m.look['strap']
    def paint(c): c.lay(c.all, C * .92, .9); drape(c, .02); z = c.z - q[2]; c.lay(step(.14, .17, z), C * 1.16, rise=.05); c.lay(band(-.10, .10, c.x - q[0], .012) * band(-.06, .30, z, .012), m.look['web'], rise=.03); seam(c, edge_of(c) - .09, .025)
    m.add('radio-pouch', pillow(q, unit(np.cross((0, 0, 1), n)), (0, 0, 1), n, .74, 1.12, .44, .11, sink=.14, top=1.05), stuck(W_TRUNK, q), paint, loop=False, flat=3)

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
    m.add('pump', pillow((-1.36, -.10, 8.96), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.15, .56, .92, .12, sink=0, wall=.8), B, plain(dark * 1.25, .8), loop=False, flat=3, fine=.8)

class Sprayer:
    """What he sprays with: one long pale wedge that grows from a narrow end behind his hand to a dark rim far ahead, from it a long barrel that goes over into blue. Below it the grip of a pistol, and a bar for the left hand with the wedge lying over it, so that from above it is one piece. In the space of `weapon`."""
    Y, Z = .10, 1.10; MUZZLE = (9.84, .10, 1.10)
    def __init__(l, m):
        L = m.look; steel = rgb(176, 182, 184); dark = L['rubber']; green = rgb(58, 84, 76); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', l.MUZZLE)
        #     along  below  above  half width
        R = [(-1.30, 1.30, 1.30, 0), (-1.28, 1.12, 1.48, .20), (-1.10, 1.00, 1.62, .30), (-.30, .86, 1.74, .41), (.90, .66, 1.89, .55), (.96, .66, 1.90, .56), (1.72, .54, 1.97, .64), (2.48, .42, 2.03, .72), (2.54, .42, 2.03, .72), (4.24, .25, 2.12, .87), (4.44, .25, 2.12, .87), (4.52, .36, 2.01, .76), (4.42, .66, 1.70, .46)]
        net = np.array([ring((x, l.Y, (a + b) / 2), (b - a) / 2, (b - a) / 2, w, w, 2.4, sides(28, 62, 90, 118, 152), axes=((0, 0, 1), (0, 1, 0))) for x, a, b, w in R]); net[5:8, :, 2] = np.maximum(net[5:8, :, 2], 1.46)          # open over his hand
        def wedge(c):
            c.lay(c.all, steel, .5); up = (c.c - 1.19) / .9; c.col = c.col * (.80 + .22 * step(-.3, 1., up) - .26 * step(.1, -1., up))[..., None]; c.lay(band(-1.02, -.88, c.a, .012), dark, .9, .03)
            c.lay(step(4.14, 4.20, c.a + .85 * np.clip(1 - np.abs(up), 0, 1)) + (c.u > c.row(11)), green, .8, .02); c.col = c.col * (1 - .5 * band(.93, 2.51, c.a, .04) * step(1.56, 1.47, c.c))[..., None]
        on('wedge', net, wedge, flat=3)
        def waist(c): c.lay(c.all, dark * 1.45, .9); w = .5 + .5 * np.sin(c.a * 30); c.H += .02 * w; c.col = c.col * (.85 + .2 * w)[..., None]
        on('waist', turned([(.86, .22), (2.60, .22)], 9, (0, .24, 1.05)), waist, fine=.8)          # where his fingers close
        def barrel(c): c.lay(c.all, steel * .92, .5); light(c, .16); c.col = mix(c.col, rgb(46, 70, 160), step(6.3, 8.5, c.a)); c.lay(c.rows(1, 2), dark, .8); c.lay((c.u > c.row(6)) * 1., rgb(34, 40, 56), .8)
        on('barrel', turned([(4.38, .42), (4.78, .42), (4.84, .34), (9.16, .32), (9.28, .41), (9.80, .43), (9.84, .32), (9.56, .17), (9.54, 0)], 9, (0, l.Y, l.Z)), barrel)
        on('grip', pipe([(.12, .07, .92), (.06, .02, .42), (0, 0, .12), (-.06, 0, -.22), (-.14, 0, -.58)], [(.13, .22), (.12, .19), (.12, .17), (.12, .17), (.14, .19)], 8, up=(0, 1, 0)), plain(dark, .9), fine=.8)
        on('guard', pipe([(.24, .04, .62), (.26, 0, .0), (.54, 0, -.05), (.74, .04, .62)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), plain(dark * .9), fine=.4)

# From the pump over his right arm to the foot of the grip, as it lies when his arms are straight out. The places come from a cord six units long that hung in all movements of `hip`, and are the best that these weights can do for all of them.
HOSE = [(-1.62, -.57, 8.88), (-1.64, -.86, 8.69), (-1.43, -1.21, 8.34), (-.99, -1.85, 7.89), (-.42, -2.90, 7.74), (.03, -4.04, 8.25), (.18, -4.83, 9.20), (.06, -5.29, 9.92), (-.26, -5.67, 10.24), (-.70, -5.81, 10.37), (-.97, -5.76, 10.45), (-1.05, -5.87, 10.52), (-1.10, -6.14, 10.61), (-1.14, -6.38, 10.72), (-1.09, -6.59, 10.82), (-.92, -6.80, 10.88), (-.60, -6.87, 10.93)]
def hose(m, way=HOSE, r=.165, colour=None):
    """For the movements of `hip`, where nothing moves it by itself (else cord() below, and this goes as soon as the movements have `spray`). A hose from what he has on his back to what he holds in his right hand, hanging in a bow. It goes with chest, arm and hand, and neither with the pack nor with the weapon: as long as he has both, nobody sees the difference, and when they are torn from him or fall, the hose is torn off and stays with him."""
    C = m.look['rubber'] if colour is None else colour; way = np.array(way); n = len(way); thick = r * (1 + .18 * np.sin(np.linspace(0, np.pi, n)))          # a little thicker where the bones draw it thin
    def bones(P):
        t = np.concatenate([((x[:, None] - way[None]) ** 2).sum(-1).argmin(1) for x in np.array_split(P, 1 + len(P) // 4000)]) / (n - 1); arm, fore, hand = step(.05, .5, t), step(.3, .7, t), step(.55, .9, t)
        return {'chest': (1 - arm) * (1 - fore) * (1 - hand), 'arm_r': arm * (1 - fore) * (1 - hand), 'forearm_r': fore * (1 - hand), 'hand_r': hand}
    def ribs(c): c.lay(c.all, C, .8); w = .5 + .5 * np.sin(np.interp(c.u, c.p.ku, np.arange(len(c.p.ku))) * 12); c.H += .02 * w; c.col = c.col * (.86 + .16 * w)[..., None]; c.lay(c.u > c.row(n - 2), rgb(150, 152, 146), .5)
    return m.add('hose', pipe(way, thick, 6, up=(0, 1, 0), close=(False, True)), bones, ribs, fine=.6)

def cord(m, colour=None):
    """The same hose where movements move it (`spray` in moves_usa_crew.py): in his own file it hangs straight down from the pump, and its thirds end at the bones `sway`, `sway2` and `sway3`."""
    import moves, moves_usa_crew as ways
    C = m.look['rubber'] * .92 if colour is None else colour; (top, down), long_, n = ways.HOSE_AT_REST, ways.LONG, 19; t = np.linspace(0, 1, n); way = top + down * (t * long_)[:, None]; names = ('pack', 'sway', 'sway2', 'sway3')
    def bones(P): u = np.clip((P - top) @ down / long_, 0, 1) * 3; return {b: np.clip(1 - np.abs(u - k), 0, 1) ** 2 * (3 - 2 * np.clip(1 - np.abs(u - k), 0, 1)) for k, b in enumerate(names)}
    def ribs(c): c.lay(c.all, C, .8); w = .5 + .5 * np.sin((top[2] - c.z) * 30); c.H += .02 * w; c.col = c.col * (.86 + .16 * w)[..., None]; c.lay(c.u > c.row(n - 2), rgb(150, 152, 146), .5)
    return m.add('hose', pipe(way, [ways.HALF] * n, 6, up=(0, 1, 0), close=(False, True)), bones, ribs, fine=.6)
