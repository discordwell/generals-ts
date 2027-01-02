# Ideas with a story for the GLA's vehicles, second half (2 January 2027): Battle Bus, Radar Van, SCUD launcher, Bomb Truck, Rocket Buggy, combat bike, toxin tractor. ideas.py has the first of them, gla_ideas.py what several kinds share.
# Each only adds to a vehicle, and is a letter by itself (finds.py). None looks like something earned or like a sign that the unit is busy or unmanned; what covers the army's colour wears as much of it.
from vehicles.finds import *
from vehicles.brought import lifted
from vehicles.gla_ideas import bucket, half_painted, laced, lies, masked, tabletop
from vehicles.gla_mended import heavy, within


# ---------------------------------------------------------------- the combat bike
# The sheepskin on its handlebars and the crash helmet are worn by who rides it: `brought` in rider_parts.py.
ROPE = rgb(226, 210, 170)
def cliff_rope(v, hurt=False, which='d:1/8'):
    """A thick coil of pale climbing rope on each side of the tail, and on the right an ice axe through its straps: this bike drives up rock walls."""
    g = np.random.default_rng(8); t = np.linspace(0, 2 * np.pi, 17)[:-1]; m = 6; a = np.arange(m) * 2 * np.pi / m
    way = np.c_[1.25 * np.cos(t), 1.75 * np.sin(t) - .25 * np.cos(2 * t)]; out = unit(np.c_[way, 0 * t])[:, :2]
    net = np.stack([np.stack([np.r_[w + o * .46 * k * math.cos(q), .5 * k * math.sin(q)] for q in a]) for w, o, k in zip(way, out, g.uniform(.86, 1.14, len(t)))]); net = np.concatenate([net, net[:1]])
    def rope(c):
        q = np.hypot(c.a / 1.25, c.b / 1.75); lay = (q * 3.3 + c.c * 1.3 + .25 * np.sin(3 * np.arctan2(c.b, c.a))) % 1; c.lay(c.all, ROPE); c.lay(step(.2, .08, np.minimum(lay, 1 - lay)) * .85, rgb(112, 88, 58)); tw = (np.arctan2(c.b, c.a) * 9 + 6 * np.floor(q * 3.3)) % 1
        c.lay(step(.16, .1, np.abs(tw - .5)) * .6, rgb(196, 92, 52)); c.bare = c.all * .7; c.lies -= .5
    def band_(c): c.lay(c.all, rgb(74, 58, 44)); c.col = c.col * (.8 + .5 * (np.abs(c.b / .3 % 1 - .5) > .2))[:, None]
    steel = lambda c: (c.lay(c.all, rgb(206, 210, 212)), c.lay(.3 * step(.5, .7, cloud(c.P, 1, 4, 2)), rgb(140, 140, 136)))
    v.on('CHASIS')
    with choice(v, which):
        for s in (1, -1):
            M = put((-5.9, s * 2.35, 7.75), turned(('x', 90), ('x', 24 * s if s > 0 else -24), ('y', -14), *((('y', -18),) if hurt and s > 0 else ())))
            v.add(soft(net, True), rope, M, fine=.9); v.box((-.34, .34), (1.05, 2.1), (-.6, .6), band_, w=.08, at=[M])
        H = put((-5.7, -3.05, 7.3), turned(('x', 66), ('y', -52)))          # the axe over the right coil: its handle along X, its head at the far end
        v.hull([(-2.6, -.13), (1.9, -.1), (1.9, .1), (-2.6, .13)], .12, lambda c: (c.lay(c.all, rgb(178, 122, 66)), c.lay(step(-2.0, -2.1, c.a), rgb(206, 210, 212))), at=H)
        v.add(solid([[(1.75, -.1, -1.35), (2.05, -.1, -.3), (2.2, -.1, .45), (2.35, -.1, 1.0), (1.95, -.1, 1.05), (1.75, -.1, .3), (1.6, -.1, -.35)], [(1.75, .1, -1.35), (2.05, .1, -.3), (2.2, .1, .45), (2.35, .1, 1.0), (1.95, .1, 1.05), (1.75, .1, .3), (1.6, .1, -.35)]], .03), steel, H, fine=1.3)


# ---------------------------------------------------------------- what stands out from afar, on one kind each
def tint(c, tone, much=.3, seed=3, scale=.8): c.lay(c.all, tone); c.col = c.col * (1 - much / 2 + much * cloud(c.P, scale, seed, 2))[:, None]
def line_(v, path, r=.2, tone=ROPE, cols=5):
    """A thick rope, drawn tight: pale, its strands dark between each other."""
    def skin(c): way = (c.P @ V(1, 1.3, .8) * 1.5 + .25 * np.sin(c.P @ V(2, -1, 3))) % 1; c.lay(c.all, tone); c.lay(step(.3, .12, np.minimum(way, 1 - way)) * .7, tone * .45); c.lies -= .5
    v.tube(path, r, skin, cols, fine=.8)

def kite(v, hurt=False, which='c:1/10'):
    """A child's big kite has caught in the bars of the cage, its painted face to the sky, and its tail of fat bows flies behind along the left side. It lies lower than the crates turn, and before the lamp."""
    SUN, CORAL, TEAL, CREAMY, INK = rgb(250, 206, 70), rgb(236, 112, 84), rgb(74, 170, 160), rgb(250, 240, 212), rgb(48, 40, 40); a, b, up = 3.5, 5.2, 2.7          # half its width, how long it is below its cross and above it
    M = put((6.0, 1.0, 8.95), turned(('z', 128), ('y', 27), ('x', -7)))          # X of it to its upper corner
    def sail(c):
        q, w = c.a, c.b; c.lay(c.all, np.where(((q > 0) == (w > 0))[:, None], SUN, CORAL)); c.lay(step(.1, .04, np.abs(w)) + step(.1, .04, np.abs(q)), rgb(122, 84, 52))
        face = lambda x, y, r: step(r + .04, r - .04, np.hypot(q - x, w - y)); mouth = np.hypot(q - .1, w); c.lay(np.maximum(face(.55, .95, .42), face(.55, -.95, .42)), INK); c.lay(np.maximum(face(.68, 1.05, .14), face(.68, -.85, .14)), CREAMY); c.lay(band(1.35, 1.75, mouth, .05) * (q < -.15), INK)
        c.col = c.col * (.93 + .12 * cloud(c.P, .7, 3, 2))[:, None]; c.lies -= 1; c.bare = c.all
    v.on('CHASSIS')
    with choice(v, which):
        o = [(up, 0), (0, a), (-b, 0), (0, -a)]; bulge = lambda q, w: .35 * (1 - abs(w) / a) * (1 if abs(q) < .1 else 0)
        rim = [V(*o[i]) * (1 - t) + V(*o[(i + 1) % 4]) * t for i in range(4) for t in (0, .5)]; net = [[np.r_[p * k, .42 * (1 - k ** 2)] for p in rim] for k in (.02, .55, 1)]
        if hurt: net[2][2] = V(-.3, a * .45, .5); net[2][3] = V(-b * .4, a * .3, .6)          # a corner is torn off
        v.add(soft(net, True), sail, M, fine=1.5); v.add(soft([[q - V(0, 0, .07) for q in row[::-1]] for row in net], True), lambda c: tint(c, CORAL * .7), M, fine=.4)
        v.tube([(up, 0, .1), (-b, 0, .1)], .1, rgb(150, 106, 66), 4, at=M, fine=.5); v.tube([(0, a, .1), (0, 0, .3), (0, -a, .1)], .1, rgb(150, 106, 66), 4, at=M, fine=.5)
        end = (M @ V(-b, 0, 0, 1))[:3]; way = [end, end + V(-1.9, 1.0, .5), V(1.8, 5.5, 8.3), V(-1.2, 5.4, 7.2), V(-4.2, 6.1, 7.6), V(-7.2, 6.0, 6.7), V(-10.2, 6.5, 7.1)]; way = way[:4] if hurt else way
        v.tube([tuple(p) for p in way], .09, CREAMY * .8, 4, fine=.5)
        for tone, n in ((TEAL, 0), (SUN, 1), (CORAL, 2)):
            at = []
            for i in range(1, len(way)):
                if i % 3 != n: continue
                d = unit(way[min(i + 1, len(way) - 1)] - way[i - 1]); x = unit(np.cross(d, V(0, 0, 1))); z = np.cross(x, d); at.append(put(way[i], np.stack([x, d, z], 1)) @ put(turn=turned(('x', 38), ('z', 20 * (-1) ** i))))
            wing = lambda s: solid([[(0, -.16, h), (s * 1.4, -.78, h), (s * 1.55, 0, h), (s * 1.4, .78, h), (0, .16, h)] for h in (-.07, .07)], 0)
            if at: v.add([*wing(1), *wing(-1)], lambda c, tone=tone: (tint(c, tone), c.lay(step(.25, .18, np.abs(c.a)), tone * .55)), at, fine=.8)

def pumpkin(v, hurt=False, which='c:1/7'):
    """A pumpkin as large as the driver, roped on beside the bonnet on a board over the front wheel. It is a little too shiny for a vegetable, and round its stalk a little green. Hit: it has burst at one side."""
    SKIN, FURROW, STALK, GLOW = rgb(244, 128, 20), rgb(168, 66, 12), rgb(106, 116, 58), rgb(176, 232, 60); at, r, n, ribs = V(8.35, -5.15, 8.1), 2.45, 24, 8; t = np.arange(n) * 2 * np.pi / n; k = lambda t: 1 - .13 * np.abs(np.cos(t * ribs / 2)) ** 6
    rows = [(0, .62), (.34, .86), (.8, .82), (1.0, .38), (1.0, -.1), (.9, -.5), (.5, -.8), (0, -.82)]; net = np.array([[(r * w * k(a if w > .4 else 0) * math.cos(a), r * w * k(a if w > .4 else 0) * math.sin(a), r * .92 * h) for a in t] for w, h in rows])
    def skin(c):
        a = np.arctan2(c.b, c.a); f = np.abs(np.cos(a * ribs / 2)) ** 5; c.lay(c.all, SKIN, .22); c.lay(f * .75, FURROW); q = np.hypot(c.a, c.b); c.lay(step(1.1, .5, q) * (c.c > 0) * .85, GLOW)
        c.col = c.col * (1 + .5 * np.exp(-((c.c - 1.25) / .35) ** 2) * (1 - f))[:, None]; c.lies -= 1; c.bare = c.all
        if hurt: d = np.hypot(c.b + .9, c.c - .3) + .5 * (cloud(c.P, 1.6, 9, 2) - .5) + 9 * (c.a < 0); c.lay(step(1.15, 1.05, d), rgb(252, 196, 90)); c.lay(step(.85, .75, d), rgb(90, 36, 10)); c.lay(step(.85, .75, d) * step(.6, .68, cloud(c.P, 2.6, 4, 2)), rgb(250, 236, 190))
    v.on('CHASSIS'); M = put(at, turned(('z', 20), ('x', 7)))
    with choice(v, which):
        v.box((6.2, 10.6), (-6.9, -1.6), (5.72, 6.02), lambda c: (tint(c, rgb(150, 112, 70)), gaps_(c, c.y)), w=.05, fine=.7); v.tube([(8.4, -6.3, 5.8), (8.4, -2, 4.4)], .2, STEEL * .7, 4, fine=.5)
        v.add(soft(net, True), skin, M, fine=1.2); v.tube([(0, 0, 1.25), (.08, .05, 1.9), (.35, .15, 2.45), (.85, .2, 2.7)], [.5, .3, .26, .36], lambda c: tint(c, STALK, .5), 6, at=M)
        v.add(soft([[(x * .8, .5 + 1.5 * q, 1.62 - .55 * q * q + .18 * (-1) ** i + .12 * abs(x)) for x in (-1 * w, 0, w)] for i, (q, w) in enumerate(((0, .15), (.35, .9), (.7, 1.15), (1.05, .7), (1.3, .1)))]), lambda c: (tint(c, rgb(84, 128, 52), .4), c.lay(step(.1, .04, np.abs(c.a)) * .6, rgb(150, 176, 96))), M)
        over = lambda turn, tilt: [tuple((put(at, turned(('z', turn))) @ V(0, (r + .2) * math.cos(q) * (1 if abs(math.cos(q)) < .96 else .99), (r * .9 + .16) * math.sin(q) + tilt, 1))[:3]) for q in np.radians((-35, -8, 20, 45, 68, 90, 112, 135, 160, 188, 215))]
        line_(v, over(28, 0), .19); line_(v, over(-42, 0), .19); line_(v, [(6.3, -2.7, 9.4), (6.9, -3.6, 9.2), (7.1, -3.9, 9.0)], .17); line_(v, [(10.0, -2.5, 9.6), (9.7, -3.4, 9.4), (9.5, -3.7, 9.2)], .17)
def gaps_(c, q, each=1.1): c.lay(step(.09, .03, np.abs(q / each % 1 - .5) * each) * .7, DARK)

def mattresses(v, hurt=False, which='c:1/5'):
    """Two fat striped mattresses, each out of another house, lie along the load and let its middle with the red lamp look out between them, and three thick ropes go round the whole: so it rides softly."""
    PALE_, TONES = rgb(250, 242, 222), (rgb(196, 92, 74), rgb(84, 116, 152)); long, wide, thick, ropes = 8.6, 2.15, 1.12, (-15.6, -10.0, -4.3); g = np.random.default_rng(5)
    x = np.array([-long, -long + .12, -long + .7, -6.9, -5.3, -3.7, -2.0, .1, 1.7, 3.3, 5.6, 7.4, long - .6, long - .12, long]); t = np.radians(np.arange(0, 360, 30)); p = lambda q, n: np.sign(q) * np.abs(q) ** n
    def body_(s):
        rows = []
        for q in x:
            e = min(1, (long - abs(q)) / .7 + .05) ** .45; tight = 1 - .26 * max(math.exp(-((q - r - 9.9) / .6) ** 2) for r in ropes)
            rows.append([(q, wide * (.35 + .65 * e) * p(math.cos(a), .62), thick * tight * e * p(math.sin(a), .75) * (1 + g.uniform(-.06, .06))) for a in t])
        return soft(rows, True)
    def ticking(tone, s):
        def skin(c):
            c.lay(c.all, PALE_); w = (c.b / 1.45 + .5) % 1; c.lay(band(.28, .72, w, .05), tone); c.col = c.col * (.96 + .2 * cloud(c.P, .5, 7 + s, 2))[:, None]; c.lay(.4 * step(.62, .74, cloud(c.P, .35, 11 + s, 2)), rgb(190, 160, 110))
            d = np.hypot((c.a / 2.1 + .5) % 1 - .5, ((c.b + 1.02) / 2.04 + 0) % 1 - .5) * 2.05; c.col = c.col * (1 - .55 * np.exp(-(d / .3) ** 2) * (np.abs(c.LN[:, 2]) > .6))[:, None]; c.lay(step(.1, .06, np.abs(c.c)) * (np.abs(c.LN[:, 2]) < .55), tone * .7); c.lies -= .4
            if hurt and s > 0: q = np.hypot(c.a - 3.2, c.b - .3) + 1.3 * (cloud(c.P, .9, 3, 2) - .5); c.lay(step(1.9, 1.7, q), rgb(60, 48, 42)); c.lay(step(1.2, 1.0, q), rgb(244, 238, 222))          # burst open, its wool looks out
        return skin
    v.on('CHASSIS')
    with choice(v, which):
        for s, tone in ((1, TONES[0]), (-1, TONES[1])): v.add(body_(s), ticking(tone, s), put((-9.9, s * 5.35, 13.35), turned(('x', -7 * s), ('z', 1.2 * s), *((('y', 3),) if hurt and s < 0 else ()))))
        for i, r in enumerate(ropes):
            if hurt and i == 1: continue
            top = 14.25; line_(v, [(r, 7.45, 11.2), (r, 7.75, 12.6), (r, 7.35, 13.75), (r, 5.6, top), (r, 3.6, top + .08), (r, 0, top - .05), (r, -3.6, top + .08), (r, -5.6, top), (r, -7.35, 13.75), (r, -7.75, 12.6), (r, -7.45, 11.2)], .26)


# ---------------------------------------------------------------- what several of them may have
def tufts(rows, each=(1.2, 2.4)):
    """Locks of hair, wool or frayed rope: each a narrow ridge from m, which stands on a surface whose normal is o, along d. rows: (m, o, d, how wide, how long)."""
    at, no, flat, tri = [], [], [], []
    for i, (m, o, d, w, l) in enumerate(rows):
        m, o, d = V(*m), unit(V(*o)), unit(V(*d)); side = unit(np.cross(d, o)); up = unit(np.cross(side, d)); up = up if up @ o > 0 else -up; f = V(i % 9 * each[0], i // 9 * each[1])
        at += [m - d * .2 + up * .12, m + side * w / 2 - up * .05, m + d * l, m - side * w / 2 - up * .05]; no += [unit(up - .4 * d), unit(up + side), unit(up + .4 * d), unit(up - side)]; flat += [f + V(0, .2), f + V(w / 2, 0), f + V(0, -l), f + V(-w / 2, 0)]; tri += [(4 * i, 4 * i + 1, 4 * i + 2), (4 * i, 4 * i + 2, 4 * i + 3)]
    return [kit.Sheet(np.array(at), np.array(no), np.array(flat), np.array(tri))]

HEMP, TARRED = rgb(244, 226, 184), rgb(70, 54, 40)
def beard(v, path, r, hurt=False, which='c:1/8', n=54):
    """A fender of old ship's rope along the whole front, as a tug wears it: fat in the middle, parted there and thin at its turned up ends like a moustache, with long frayed strands below. path: from its left end to its right one. Hit: one half of it is singed short."""
    g = np.random.default_rng(31); q = np.linspace(0, 1, 15); P = np.array(path, float); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; way /= way[-1]; mid = np.stack([np.interp(q, way, P[:, k]) for k in range(3)], 1); u = np.abs(q * 2 - 1); mid[:, 2] += r * (.75 * u ** 4 - .25 * np.exp(-(((u - .42) / .25) ** 2)))
    fat = r * np.where(u < .35, .8 + .25 * u / .35, 1.05 * np.maximum(1 - ((u - .35) / .68) ** 2, .0) ** .75); fat[[0, -1]] = .12 * r; fat[7] = .74 * r; a = np.arange(9) * 2 * np.pi / 9; d = unit(np.gradient(mid, axis=0)); out = unit(np.cross(d, V(0, 0, 1)) * np.sign(np.cross(d, V(0, 0, 1))[:, :1] + 1e-9)); up = np.cross(out, d); up *= np.sign(up[:, 2:])
    net = np.stack([m + f * (np.cos(a)[:, None] * o + np.sin(a)[:, None] * w) for m, f, o, w in zip(mid, fat, out, up)])
    def burnt(c): return step(.2, -1.2, c.y + .8 * np.sin(c.z * 3)) if hurt else 0 * c.all
    def rope(c):
        lay = (c.y * 1.5 * np.sign(c.y) + c.z * 1.5 + c.x * .9 + .5 * cloud(c.P, .8, 3, 2)) % 1; c.lay(c.all, HEMP); c.col = c.col * (.76 + .42 * cloud(c.P * V(1, .5, 1), .9, 5, 2))[:, None]; c.lay(step(.2, .06, np.minimum(lay, 1 - lay)) * .5, HEMP * .5); c.lay(step(.8, .2, np.abs(c.y)) * .6, HEMP * .45); c.lay(.85 * burnt(c), SOOT); c.lies -= .5; c.bare = c.all * .6
    def strands(c): c.lay(c.all, HEMP * 1.08); t = np.abs(c.L @ V(.2, 1, .1) * 3.1 % 1 - .5); c.col = c.col * (.72 + .6 * t)[:, None]; c.lay(.85 * burnt(c), SOOT); c.lies -= .5; c.bare = c.all * .6
    rows = []
    for i in range(n):
        k = (i + g.uniform(.1, .9)) / n; f = np.interp(k, q, fat); m = np.array([np.interp(k, q, mid[:, j]) for j in range(3)]); o = unit(np.array([np.interp(k, q, out[:, j]) for j in range(3)])); t = math.radians(g.choice([28, -5, -38, -68]) + g.uniform(-9, 9)); s = math.copysign(1, k - .5)
        nrm = o * math.cos(t) + V(0, 0, 1) * math.sin(t); side = unit(mid[-1] - mid[0]) * s; short = .45 if hurt and m[1] < 0 else 1; rows.append((m + nrm * f * .9, nrm, V(0, 0, -1) + .25 * o + side * (.35 + .35 * abs(2 * k - 1)), .62 * r ** .5, (.95 + .95 * f / r) * r * g.uniform(.75, 1.1) * short))
    v.on('CHASSIS')
    with choice(v, which):
        v.add(soft(net, True), rope, fine=1.1); v.add(tufts(rows), strands, fine=.9)
        for k in (.2, .5, .8):          # lashed to the bumper
            i = int(round(k * 14)); loop = [tuple(mid[i] + (fat[i] + .1) * (math.cos(b) * out[i] + math.sin(b) * up[i])) for b in np.radians((150, 110, 70, 30, -10, -50, -90))]; v.tube(loop, .2, TARRED, 4, fine=.5)



# ---------------------------------------------------------------- finds for whoever goes near
def egg(v, at, r, paint, M=np.eye(4), cols=7, rows=5, **k): a = np.radians(np.linspace(-90, 90, rows)); v.round([(r[0] * math.sin(q), max(r[1] * math.cos(q), 0)) for q in a], M @ put(at), paint, cols, w=0, **k)
def hammock(v, a, b, side, hurt=False, which='i:1/5'):
    """A striped hammock in the shade of the rocket, from hook a to hook b, and in it one of the crew, his straw hat over his face, one bare foot dangling out on that side (1 the left). Hit: he has gone, and it hangs by one end."""
    a, b = V(*a), V(*b); long = np.linalg.norm(b - a); PALE_, BROAD, SHIRT, HAT, SKIN_ = rgb(248, 238, 208), rgb(54, 148, 140), rgb(190, 96, 62), rgb(236, 206, 128), rgb(186, 132, 94)
    sag = lambda t: -1.5 * (1 - (2 * t - 1) ** 2); mid = lambda t: a + (b - a) * t + V(0, 0, sag(t)); wide = lambda t: .3 + 1.75 * max(1 - (2 * t - 1) ** 4, 0)
    if hurt: mid = lambda t: a + V(.25 * (b - a)[0] * t, .25 * math.sin(3 * t) * side, -2.1 * t ** .8); wide = lambda t: .2 + .5 * t
    def cloth_(c): w = (c.y * .95 + 20) % 1; c.lay(c.all, PALE_ * 1.1); c.lay(band(.25, .7, w, .05), BROAD * 1.15); c.col = c.col * (.86 + .24 * cloud(c.P, .8, 3, 2))[:, None]; c.lies -= .6; c.bare = c.all * .6
    with choice(v, which):
        t = np.linspace(.1, .9, 8); [v.add(lifted(soft([[mid(q) + V(0, y * wide(q), .55 * y * y * wide(q) / 1.7 - k) for y in np.linspace(-s_, s_, 5)] for q in t]), np.eye(4), .6), cloth_, fine=f) for k, s_, f in ((0, 1, 1.2), (.06, -1, .8))]
        for end, q in ((a, .1),) if hurt else ((a, .1), (b, .9)): [line_(v, [tuple(end), tuple(mid(q) + V(0, y * wide(q), .5 * wide(q) / 1.7))], .09, cols=3) for y in (-1, 0, 1)]
        if hurt: return
        on = lambda t, y, h: tuple(mid(t) + V(0, y, h)); plain_ = lambda tone: lambda c: (tint(c, tone, .25), np.add(c.lies, -1, out=c.lies))
        v.tube([on(.3, 0, .45), on(.42, 0, .75), on(.58, 0, .72), on(.66, 0, .5)], [.5, .78, .74, .5], plain_(SHIRT), 7); v.tube([on(.66, .3, .5), on(.8, .3, .45), on(.9, .28, .35)], [.42, .34, .26], plain_(rgb(96, 104, 96)), 5); [v.tube([on(.36, s * .7, .7), on(.47, s * .95, .8), on(.53, s * .3, 1.35)], [.24, .22, .18], plain_(SHIRT), 4) for s in (1, -1)]
        v.tube([on(.66, side * .4, .5), on(.74, side * 1.35, .85), on(.76, side * 1.95, .15), on(.77, side * 2.05, -.75)], [.42, .36, .26, .18], lambda c: (plain_(SKIN_)(c), c.lay(step(1.6, 1.4, np.abs(c.y - a[1])), rgb(96, 104, 96))), 5); v.hull([(-.25, .2), (-.25, -.2), (.95, -.25), (.95, 0), (.2, .22)], .3, plain_(SKIN_), at=put(on(.77, side * 2.08, -.95), turned(('z', 30 * side), ('y', 24))), w=.08)
        egg(v, on(.22, 0, .55), (.55, .52), plain_(SKIN_)); H = put(on(.225, 0, .95), turned(('y', -12), ('x', 9))); v.round([(-.12, 1.2), (0, 1.25), (.1, .68), (.62, .5), (.7, 0)], H @ put(turn=UP), lambda c: (tint(c, HAT, .2), np.multiply(c.col, (.86 + .2 * np.sin(np.hypot(c.b, c.c) * 16))[:, None], out=c.col), c.lay(band(.12, .3, c.a, .03), rgb(120, 60, 44))), 10, w=0)

def sleeper(v, x, z, y, lean, side=1, which='s:1/5'):
    """He sleeps through everything: his cheek flat against a pane, his mouth open, breath on the glass, his cap pushed askew. y: where the pane lies at z; lean: how far it leans in."""
    SKIN_, CHEEK, HAIR, CAP = rgb(206, 150, 108), rgb(236, 190, 150), rgb(40, 32, 28), rgb(208, 92, 56); M = onside(x, z, side * y, lean) @ (np.eye(4) if side > 0 else np.diag([1, -1, 1, 1.])); s = -1 if side > 0 else 1          # X ahead along the pane, Z out of it
    dome = lambda rx, ry, h, n=12, at=(0, 0): soft(np.stack([np.c_[at[0] + rx * k * np.cos(t := np.arange(n) * 2 * np.pi / n), at[1] + ry * k * np.sin(t), np.full(n, q)] for k, q in ((1, -.1), (.97, h * .7), (.8, h), (.02, h))]), True)
    def face_(c):
        u, w = c.a, -c.b if side > 0 else c.b; c.lay(c.all, SKIN_ * 1.15); c.lay(step(.62, .3, np.hypot(u - .05, w + .25)) * .9, CHEEK); c.lay(step(.07, .03, np.abs(np.hypot((u - .28) * .8, w - .42) - .2)) * (w < .4), HAIR); c.lay(step(-.45, -.55, u + .15 * np.sin(w * 7)) * (w > -.5), HAIR)
        c.lay(step(.24, .19, np.hypot((u - .52) * 1.3, w + .5)), rgb(96, 30, 26)); c.lay(band(-.34, -.2, w - .25 * (u - .5) ** 2, .04) * band(.2, .88, u, .05), HAIR); c.lies -= 1; c.bare = c.all
    def fog(c): c.lay(c.all, rgb(206, 216, 214)); c.lay(step(.3, .9, np.hypot(c.a, c.b)), rgb(118, 138, 140)); c.lies -= 1
    with choice(v, which):
        v.add(dome(1.0, 1.15, .02, at=(.8, .35 * s)), fog, M); v.add(lifted(dome(.98, 1.12, .2, 16), M, .55), face_, M, fine=2.2); v.add(lifted(dome(.2, .34, .26, 8, (.72, .1 * s)), M, .55), lambda c: (c.lay(c.all, CHEEK), np.add(c.lies, -1, out=c.lies)), M)          # his nose is flat too
        C = M @ put((-.12, -.78 if side > 0 else .78, .05), turned(('z', -22 if side > 0 else 22)))
        k = -1 if side > 0 else 1; half = [(-1.02, 0), (-.95, .5), (-.5, .92), (.1, 1.02), (.7, .8), (1.05, .35), (1.1, 0)]; v.add(solid([[(p, k * q * s_, h) for p, q in half] for h, s_ in ((-.1, 1), (.34, .92))], .1), lambda c: (tint(c, CAP, .25), c.lay(band(0, .16, np.abs(c.b), .03), CAP * .5)), C)
        v.add(solid([[(p, k * q, h) for p, q in ((.8, -.02), (1.75, .1), (1.8, .28), (.85, .3))] for h in (-.1, .42)], .06), CAP * .6, C)

def geraniums(v, lean, spots, window, which='g:1/2'):
    """The bus that is a bunker now has been lived in for a while: geraniums in big tins along its side, and a striped curtain that hangs out of one window. spots: (x, y, how large) on the ground; window: x from and to, z from and to, and how far out its wall is at a height."""
    TINS, LEAF_, BLOOM = (rgb(238, 226, 196), rgb(92, 158, 152), rgb(224, 172, 60)), rgb(84, 130, 60), (rgb(240, 74, 66), rgb(250, 130, 158), rgb(250, 240, 232)); g = np.random.default_rng(17); n = len(TINS)
    def tin(tone): return lambda c: (c.lay(c.all, tone), np.multiply(c.col, (.84 + .28 * cloud(c.P, .8, 3, 2))[:, None], out=c.col), c.lay(band(.55, 1.15, c.a, .04) * .9, tone * .55 + .25), c.lay(step(1.5, 1.56, c.a), rgb(80, 58, 40)), c.lay(.5 * step(.6, .72, cloud(c.P, .9, 5, 2)), RUST))
    def green(c): tint(c, LEAF_, .5, 4, 1.8); c.lay(.5 * step(.52, .62, cloud(c.P, 2.2, 8, 2)), LEAF_ * 1.6); c.lies -= .6; c.bare = c.all * .6
    with choice(v, which):
        v.on('BOX01', set=('b0', 'b1', 'b2')); at = [put((x, y, 0), turned(('z', g.uniform(0, 360)))) @ np.diag([1.25 * k, 1.25 * k, 1.25 * k, 1]) for x, y, k in spots]; clean = lambda f: lambda c: (f(c), setattr(c, 'spared', c.all))          # they came after the fire
        for i in range(n):
            mine = at[i::n]
            if not mine: continue
            v.round([(0, 0), (0, .86), (1.62, .94), (1.62, .8), (1.5, 0)], [M @ put(turn=UP) for M in mine], clean(tin(TINS[i])), 9, w=0); ring = np.arange(8) * np.pi / 4; v.add(soft(np.stack([np.c_[r * np.cos(ring), r * np.sin(ring), np.full(8, h)] * np.r_[g.uniform(.82, 1.18, (8, 2)).T, [np.ones(8)]].T for r, h in ((.7, 1.45), (1.3, 1.9), (1.25, 2.5), (.75, 3.0), (.05, 3.15))]), True), clean(green), mine, fine=.9)
            heads = [(math.cos(a) * r, math.sin(a) * r, h) for a, r, h in ((.3, .95, 2.75), (1.6, 1.0, 2.5), (2.9, .9, 2.85), (4.2, 1.02, 2.6), (5.4, .9, 2.7), (2.2, .1, 3.3))]; v.round([(-.36, .1), (-.1, .46), (.2, .42), (.4, 0)], [M @ put(h, turned(('y', -90 + 30 * h[0]), ('x', -30 * h[1]))) for M in mine for h in heads], clean(lambda c, i=i: (tint(c, BLOOM[i], .5, 6, 2.4), np.add(c.lies, -1, out=c.lies), np.maximum(c.bare, .8, out=c.bare))), 5, w=0, fine=1.3)
        v.on('CHASSIS', lean=lean); x0, x1, z0, z1, out = window
        def stripes_(c): w = (c.L[:, 0] * 1.05) % 1; c.lay(c.all, rgb(250, 242, 220)); c.lay(band(.25, .75, w, .05), rgb(228, 122, 62)); c.col = c.col * (.92 + .16 * np.cos(c.L[:, 0] * 6.6))[:, None]; c.bare = c.spared = c.all; c.lies -= 1
        net = [[(x0 + (x1 - x0) * t * (1 - .2 * h), out(z1 - (z1 - z0 + 1.5) * h) + .12 + .22 * math.sin(t * 15) * (.4 + h) + .75 * h * h, z1 - (z1 - z0 + 1.5) * h) for t in np.linspace(0, 1, 11)] for h in (0, .3, .6, .85, 1)]; v.add(lifted(soft(net), np.eye(4), .6), stripes_, fine=1.2); v.add(soft([[V(*q) - V(0, .05, 0) for q in row[::-1]] for row in net]), stripes_, fine=.5)


def luggage(v, x, y, z, hurt=False):
    """A roof rack with what a family takes along: a trunk, suitcases, a rolled mattress, a crate, tied down with one rope. x, y: from and to, z: the roof. Hit: the suitcase on top is gone, and the mattress has come undone at one end."""
    (a, b), (c_, d) = x, y; bar = lambda c: tint(c, rgb(150, 148, 142), .3)
    def case(tone, strap_=rgb(70, 52, 38)): return lambda c: (tint(c, tone, .25), c.lay(band(.36, .5, np.abs(c.a), .03) * (c.all > 0), strap_), c.lay(.6 * np.exp(-(c.edge / .1) ** 2), tone * .6))
    for q in (c_, d): v.tube([(a, q, z + .1), (a, q, z + .75), (b, q, z + .75), (b, q, z + .1)], .11, bar, 4, fine=.5)
    for q in (a, b): v.tube([(q, c_, z + .75), (q, d, z + .75)], .11, bar, 4, fine=.5)
    put_ = lambda at, size, tone, turn=0.: v.add(solid([[(p * size[0] / 2, q * size[1] / 2, h) for p, q in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for h in (0, size[2])], .12), case(tone), put(at, turned(('z', turn))))
    put_((a + 1.5, d - 1.5, z + .15), (2.5, 2.5, 1.7), rgb(126, 84, 58), 4); put_((a + 1.5, c_ + 1.4, z + .15), (2.3, 2.3, 1.2), rgb(206, 170, 92), -7); put_((b - 1.5, d - 1.4, z + .15), (2.3, 2.1, 1.1), rgb(112, 136, 128), 9); hurt or put_((a + 1.6, d - 1.6, z + 1.85), (1.9, 1.5, .75), rgb(214, 204, 178), 24)
    def roll_(c): w = (np.arctan2(c.b, c.c) * 3 / np.pi) % 1; c.lay(c.all, rgb(246, 238, 216)); c.lay(band(.3, .7, w, .06), rgb(150, 92, 74)); c.lay(step(.16, .1, np.abs(np.abs(c.a) - 1.5)), rgb(90, 70, 50)); c.lies -= .4
    v.round([(-2.5, .1), (-2.45, .95), (-1.5, .82), (0, 1.0), (1.5, .82), (2.45, .95 if not hurt else 1.3), (2.5, .1)], put((b - 1.5, c_ + 1.7, z + 1.1), turned(('z', 12))), roll_, 9, w=0)


# ---------------------------------------------------------------- who has what
# Each has one of eight patchworks (finds.patchwork): which of its large pieces come out of which paint. On top of that come the smaller things, each letter for itself, so that of six together no two are alike, also from where one plays.
SAND_ = (.98, .86, .62)          # on the bare metal of its rockets
T_, B_, C_, O_, S_, R_, D_ = TURQUOISE, BRICKRED, CHALKWHITE, OLDOLIVE, SKYGREY, ROSE, CHOCOLATE
def battlebus(v, hurt=False):
    """p the patchwork, p:9 the coat that stopped halfway, c the rope fender (below the plough that scrap brings it would be lost: the table says part: "!BUSUP02"), e a striped awning or a rack with luggage on its roof, j the paper, s the sleeper, k the table top."""
    from vehicles import battlebus as bus
    heavy(56, 42); v.tight = True; s = Skin(v); pane = lambda P: abs(P[:, 0].min() - 2.8) < .1 and abs(P[:, 0].max() - 7.7) < .1; old = dict(ahead=True, deep=2.6, seed=13); big = lambda P: np.ptp(P[:, 0]) > 2.4 or np.ptp(P[:, 2]) > 3.8
    groups = dict(left=within((-20.5, 15.6), (4.1, 7.0), (2.6, 10.1)), right=within((-20.5, 15.6), (-7.0, -4.1), (2.6, 10.1)), nose=lambda P: P[:, 0].min() > 7.9 and P[:, 2].min() > 7.9 and P[:, 2].max() < 10.4, shield=lambda P: P[:, 0].min() > 5.2 and P[:, 2].min() > 9.5 and np.ptp(P[:, 1]) > 11, frame=lambda P: P[:, 2].min() > 9.6 and P[:, 2].max() < 15.35 and np.abs(P[:, 1]).max() < 6.95 and np.abs(P[:, 0].min() + 19.8) > .1 and big(P) and not pane(P), roof=lambda P: P[:, 2].min() > 14.8 and P[:, 2].max() < 15.6 and np.ptp(P[:, 0]) > 1.5)
    patchwork(v, groups, [{}, dict(left=T_, right=T_, nose=T_, frame=T_, roof=C_), dict(left=C_, right=C_, frame=C_, shield=C_, nose=B_, roof=T_), dict(left=B_, right=B_, frame=B_, shield=B_, nose=C_), dict(left=O_, right=O_, nose=O_, shield=O_, frame=O_, roof=O_), dict(left=S_, right=R_, frame=C_, nose=S_, roof=S_), dict(left=D_, right=D_, nose=D_, frame=R_, shield=R_, roof=B_), dict(left=R_, right=R_, nose=R_, roof=D_)], 'p:9/7')
    sheet = lambda P: P[:, 0].max() > -3.5 and P[:, 2].max() < 15.6 and np.abs(P[:, 1]).max() < 6.97 and big(P) and (P[:, 2].min() > 9.6 and np.abs(P[:, 0].min() + 19.8) > .1 or P[:, 0].min() > 7.9 and np.ptp(P[:, 0]) < 7 and P[:, 0].max() < 15.6 and np.abs(P[:, 1]).max() > 5.5 or np.ptp(P[:, 0]) > 20 and P[:, 2].max() < 10.2) and not pane(P)
    half_painted(v, sheet, -1.5, 'p:9/7', *(f'p:{i}' for i in range(1, 9)), **old)          # its front half is old grey-green still
    with choice(v, 'p:9/7'): v.on('CHASSIS'); M = lies(s, 'y+', (-1.8, 7.6), (.5, .5)); M is None or bucket(v, M)
    beard(v, [(16.2, 7.3, 4.1), (17.5, 5.4, 4.1), (18.75, 2.6, 4.1), (18.75, -2.6, 4.1), (17.5, -5.4, 4.1), (16.2, -7.3, 4.1)], 1.45, hurt)
    with choice(v, 'j:1/6'): v.on('CHASSIS'); masked(v, s, [('x+', (-3.9, 3.9), (11.7, 14.3)), ('y-', (2.8, 6.6), (10.9, 14.8))], [(15.8, q * 4.15, 7.65, .78) for q in ((1,) if hurt else (1, -1))], 0, (1, 1))
    with choice(v, 'e:1/5'): v.on('CHASSIS'); canvas(v, s, (-2.3, 5.5), (-3.1, 3.1), awning(rgb(222, 120, 66)), way=7, high=.14, hang=.5)
    with choice(v, 'e:2/3'): v.on('CHASSIS'); luggage(v, (-2.1, 5.3), (-3.0, 3.0), 15.75, hurt)
    v.on('CHASSIS'); sleeper(v, 4.5, 12.6, bus.Y(12.6) - .04, 15)
    with choice(v, 'k:1/3'): v.on('CHASSIS'); M = lies(s, 'y-', (-15.8, 6.9), (2.8, 1.7)); M is None or tabletop(v, M, (2.9, 1.75), hurt)
def awning(tone, pale=rgb(250, 242, 220), each=1.7):
    """Striped cloth of a market stall or a beach."""
    def skin(c): w = (c.x / each + 40) % 1; cloth(c, pale * 1.12); c.lay(band(.25, .75, w, .03), tone * 1.1); c.col = c.col * (1 + .24 * (cloud(c.P * V(.6, 1, 1), .6, 4, 2) - .5))[:, None]; c.bare = c.all * .6; c.lies -= .4
    return skin
def bunker(v, lean):
    from vehicles import battlebus as bus
    v.tight = True; geraniums(v, lean, [(x, y, k) for x, y, k in ((-15.6, 9.1, 1.1), (-12.2, 9.4, .95), (-5.6, 9.2, 1.15), (-2.2, 9.5, .95), (1.2, 9.1, 1.1), (-15, -9.2, 1.05), (-5.2, -9.3, 1.1), (-1.6, -9.6, .95))], (-10.3, -5.0, 11.2, 14.6, bus.Y))
def radarvan(v, hurt=False):
    """p the patchwork, b:4 a crack along each side, c the rope fender, j the paper."""
    v.tight = True; s = Skin(v); groups = dict(box=lambda P: P[:, 0].max() < -3.9 and P[:, 2].min() > 11.7, hoods=within((4.9, 8.7), (-4.95, 4.95), (11.3, 13.9)), roof=within((-13.3, 11.2), (-5, 5), (11.3, 12.0)), low=lambda P: P[:, 2].max() < 7.6 and np.ptp(P[:, 2]) > 4.5 and np.abs(P[:, 1]).max() > 5.5, high=lambda P: P[:, 2].min() > 7.3 and P[:, 2].max() < 11.9 and np.ptp(P[:, 2]) > 3)
    patchwork(v, groups, [{}, dict(low=T_, high=T_, hoods=C_), dict(low=C_, high=C_, box=T_), dict(low=B_, high=B_, roof=B_, hoods=S_), dict(low=O_, high=O_, roof=O_, box=B_), dict(low=S_, high=C_, roof=C_, box=S_), dict(low=D_, high=R_, roof=D_, box=C_), dict(low=R_, high=R_, roof=C_, box=O_)])
    beard(v, [(14.8, 6.5, 3.1), (15.5, 3.5, 3.1), (15.6, 0, 3.1), (15.5, -3.5, 3.1), (14.8, -6.5, 3.1)], 1.35, hurt)
    with choice(v, 'b:4/5'): v.on('CHASSIS'); [laced(v, s, way, [(-4.4, 10.5), (-.8, 9.1), (3.4, 10.1)]) for way in ('y+', 'y-')]
    with choice(v, 'j:1/6'): v.on('CHASSIS'); masked(v, s, [('x+', (-4.7, 4.7), (7.5, 11.1)), ('y+', (6.0, 11.0), (8.0, 11.1)), ('y-', (6.0, 11.0), (8.0, 11.1))], [(14.2, q * 4.55, 5.9, .75) for q in ((1,) if hurt else (1, -1))], 0, (1, 1))
def scudlauncher(v, hurt=False):
    """p the patchwork, p:9 the coat that stopped halfway, b:4 a crack along its boxes, c the rope fender, e a striped awning over the boxes, i the hammock, k the table top."""
    v.tight = True; s = Skin(v); behind = lambda P: P[:, 0].max() < 6.7 and P[:, 2].max() < 11.4 and P[:, 2].min() > 1.5 and np.ptp(P[:, 0]) > 5.5 and np.abs(P[:, 1]).min() > 3; lids = lambda P: np.ptp(P[:, 2]) < .5
    groups = dict(rocket=lambda P: np.abs(P[:, 1]).max() < 3.3 and P[:, 2].min() > 8.3 and P[:, 2].max() < 15.5 and np.ptp(P[:, 0]) > 20 and np.ptp(P[:, 1]) > 3.4, cab_left=within((18.2, 28.7), (3.3, 7.8), (3.8, 13)), cab_right=within((18, 28.9), (-8.3, -3), (3.6, 13.9)), nose=within((26.3, 29), (-7.8, 7.8), (3.4, 9)), lids=lambda P: lids(P) and P[:, 2].min() > 9 and np.abs(P[:, 1]).min() > 2.5, middle=within((-7.4, 18.4), (-7.6, 7.6), (1.7, 10.5)), crates=within((-22.7, -16.2), (-7.6, 7.6), (7.7, 11.2)), sill=lambda P: np.ptp(P[:, 0]) > 50 and P[:, 2].min() > 6, rear=within((-26, -7.2), (-8.1, 8.1), (2.7, 9)))
    patchwork(v, groups, [{}, dict(cab_left=T_, cab_right=T_, nose=T_, crates=T_, middle=T_, rocket=SANDY), dict(cab_left=C_, cab_right=B_, middle=C_, sill=C_, lids=C_), dict(cab_left=B_, cab_right=B_, lids=B_, middle=B_, nose=C_, rocket=MOSS), dict(cab_left=O_, cab_right=O_, nose=O_, middle=O_, lids=O_, crates=O_, sill=O_), dict(cab_left=D_, cab_right=C_, middle=T_, crates=C_, lids=C_, rocket=SANDY), dict(cab_left=D_, cab_right=D_, nose=D_, lids=D_, crates=C_, rocket=SANDY), dict(cab_left=B_, cab_right=T_, nose=B_, middle=D_, lids=T_, crates=B_, rocket=MOSS)], 'p:9/7', part=('CHASSIS', 'WEAPONA01', 'WEAPONB01', 'WEAPONC01'))
    half_painted(v, behind, 1.2, 'p:9/7', *(f'p:{i}' for i in range(1, 9)), ahead=False)
    with choice(v, 'p:9/7'): v.on('CHASSIS'); M = lies(s, 'y+', (1.6, 8.6), (.5, .5)); M is None or bucket(v, M)
    with choice(v, 'b:4/5'): v.on('CHASSIS'); [laced(v, s, way, [(-5.8, 8.1), (-1.6, 6.4), (2.0, 7.6), (5.4, 6.9)], step_=2.) for way in ('y+', 'y-')]
    beard(v, [(28.7, 7.7, 4.5), (29.3, 4, 4.5), (29.4, 0, 4.5), (29.3, -4, 4.5), (28.7, -7.7, 4.5)], 1.6, hurt)
    with choice(v, 'e:1/4'):
        low = Skin(v); under = low.T[..., 2].max(1) < 11.5; low.T, low.army = low.T[under], low.army[under]          # not over the fins of its rocket
        for y in ((3.7, 7.6),) if hurt else ((3.7, 7.6), (-7.6, -3.7)): v.on('CHASSIS'); canvas(v, low, (-1.0, 6.2), y, awning(rgb(222, 120, 66)), way=6, high=.14, hang=.7)
    v.on('CHASSIS'); hammock(v, (-13.3, -5.9, 11.1), (-7.1, -5.9, 11.0), -1, hurt)
    with choice(v, 'k:1/3'): v.on('CHASSIS'); M = lies(s, 'y+', (-19.4, 9.3), (2.7, 1.3)); M is None or tabletop(v, M, (2.9, 1.5), hurt)
def bombtruck(v, hurt=False):
    """p the patchwork, c the mattresses, j the paper."""
    v.tight = True; s = Skin(v); groups = dict(nose=within((8.7, 15.8), (-4.8, 4.8), (4.5, 10.4)), left=within((-20.7, .2), (5.3, 7.3), (7.1, 12.2)), right=within((-20.7, .2), (-7.3, -5.3), (7.1, 12.2)), gate=lambda P: P[:, 0].max() < -18.4 and P[:, 2].min() > 5.4 and np.ptp(P[:, 1]) > 12, shield=within((-.8, 5.9), (-7.8, 7.8), (7, 16.9)), guards=lambda P: P[:, 2].max() < 9.3 and P[:, 2].min() > 2.6 and np.abs(P[:, 1]).max() > 7.2 and np.abs(P[:, 1]).min() > 3.5, cab=lambda P: within((1.3, 9.4), (-6.2, 6.2), (4.2, 15.3))(P) and (np.ptp(P[:, 0]) > 5 and not np.ptp(P[:, 2]) < .6 or np.ptp(P[:, 1]) > 9) and not (np.ptp(P[:, 2]) > 4 and np.ptp(P[:, 1]) > 6))
    patchwork(v, groups, [{}, dict(cab=T_, nose=T_, shield=C_), dict(left=B_, right=B_, gate=B_, nose=C_, shield=B_), dict(cab=C_, left=T_, right=T_, gate=T_, guards=B_), dict(cab=O_, nose=CLAY, left=O_, right=O_, gate=O_, shield=O_), dict(cab=B_, shield=MOSS, left=MOSS, right=MOSS, gate=MOSS), dict(cab=D_, nose=D_, left=C_, right=C_, gate=C_, shield=CLAY, guards=D_), dict(cab=CLAY, nose=D_, left=D_, right=CLAY, shield=CLAY, guards=T_)])          # its sheet is nearly cream: grey and rose would be sky blue and pink on it
    mattresses(v, hurt)
    with choice(v, 'j:1/6'): v.on('CHASSIS'); masked(v, s, [('x+', (-4.9, 4.9), (10.3, 13.4)), ('x+', (-3.0, 3.0), (4.9, 9.1))], [(15.45, q * 6.1, 7.25, .68) for q in ((1,) if hurt else (1, -1))], 0, (-1, 1))
def rocketbuggy(v, hurt=False):
    """p the patchwork, which takes in the sheet of its rockets, c the kite."""
    v.tight = True; groups = dict(rack=lambda P: P[:, 2].min() > 7.9 and np.ptp(P[:, 1]) > 8 and np.ptp(P[:, 0]) > 4, tub=lambda P: within((-3.4, 10.1), (-4.6, 4.6), (2.6, 7))(P) and np.ptp(P[:, 0]) > 7, doors=lambda P: within((-3.3, 5.5), (-4.6, 4.6), (5.3, 6.9))(P) and np.ptp(P[:, 2]) > .8, tail=within((-9.8, -2.7), (-2.3, 2.3), (3.5, 6.2)), roof=within((-2.4, 4.5), (-1.7, 1.7), (8.1, 8.9)))
    patchwork(v, groups, [{}, dict(rack=MOSS, tub=T_, doors=T_, roof=C_), dict(rack=SANDY, tub=B_, doors=B_, roof=B_), dict(rack=CLAY, tub=C_, doors=C_, tail=B_), dict(rack=MOSS, tub=D_, doors=D_, roof=D_, tail=T_), dict(rack=SANDY, tub=C_, doors=T_, roof=T_), dict(rack=CLAY, tub=D_, doors=C_, roof=C_, tail=D_), dict(tub=T_, doors=B_, roof=D_, tail=B_)], part=('CHASSIS', 'TURRET', 'TURRETUP01')); kite(v, hurt)
def toxintractor(v, hurt=False):
    """p the patchwork, c the pumpkin, e a carpet on its bonnet."""
    v.tight = True; s = Skin(v); groups = dict(house=lambda P: P[:, 2].min() > 16.5 and np.ptp(P[:, 0]) > 5 and P[:, 2].max() > 18.3, nose=within((.4, 11.6), (-2.8, 2.8), (7.7, 11.5)), grille=within((10, 11.9), (-2.7, 2.7), (4, 10)), cab=within((-8.8, 1), (-4.4, 4.4), (6.4, 16)), roof=within((-9.3, 1.7), (-4.9, 4.9), (15.7, 16.5)), left=within((-13.2, -.9), (3.9, 7), (4.7, 11.7)), right=within((-13.5, -.6), (-7.5, -3.5), (4, 12)), tray=within((-13.4, -8), (-3, 3), (3.5, 9.1)))
    patchwork(v, groups, [{}, dict(cab=T_, nose=T_, grille=T_), dict(nose=B_, grille=B_, left=CLAY, right=CLAY, house=SANDY), dict(roof=CLAY, house=CLAY, left=MOSS, right=MOSS, tray=B_), dict(cab=O_, nose=O_, grille=O_, roof=MOSS, left=MOSS, right=MOSS, house=MOSS), dict(cab=D_, nose=T_, grille=T_, roof=SANDY, left=CLAY, house=MOSS), dict(cab=D_, nose=D_, grille=D_, roof=CLAY, left=SANDY, right=SANDY), dict(cab=B_, nose=O_, grille=O_, left=CLAY, right=MOSS, roof=SANDY, house=CLAY)], part=('CHASSIS', 'TURRET', 'TURRETUP01', 'TURRETUP02')); pumpkin(v, hurt)
    v.on('CHASSIS'); carpet(v, (1.3, 7.4), (-2.5, 2.5))
def bike(v, hurt=False):
    """d the rope and the ice axe, p the patchwork."""
    groups = dict(tank=within((1.1, 5.7), (-1.8, .9), (7.9, 11)), sides=lambda P: within((-5, -1.2), (-2, 1.2), (6.6, 8.7))(P) and np.ptp(P[:, 0]) > 3, front=lambda P: np.ptp(P[:, 0]) > 4 and P[:, 0].max() > 10.3, tail=within((-9.4, -3.9), (-2.8, 2), (7.8, 10.9)), seat=within((-5.5, 1.9), (-1.8, 1), (8.2, 9.9)))
    patchwork(v, groups, [{}, dict(tank=B_, sides=B_, front=B_, tail=B_), dict(tank=T_, front=C_, sides=T_, tail=C_), dict(tank=C_, sides=D_, front=D_, tail=D_), dict(tank=O_, sides=O_, front=O_, tail=O_, seat=D_), dict(tank=D_, front=R_, sides=R_, tail=R_), dict(tank=R_, front=T_, sides=C_, tail=T_), dict(tank=S_, front=S_, sides=B_, tail=S_, seat=B_)], part=('CHASIS', 'HANDLEBAR', 'HOUSECOLOR03')); cliff_rope(v, hurt)
