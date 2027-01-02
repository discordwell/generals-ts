# The cars that stand and drive in the towns of the maps: thirty out of one body and a list of numbers for each (how long, wide and high it is, where its windscreen and its roof begin, its lamps, its paint). They are of a class and of nobody's make: no badge, no writing, and the number plates are empty.
# X is ahead. A tank can have driven over its front (_d1), its back (_d2) or all of it (_d); `settle` presses it flat once it is painted, so that the paint is bent with it.
from things.things import *
from vehicles.kit import Piece
import zlib

BLACK, CHROME, TYRE, LAMP, REDLAMP, AMBER, PLATE = rgb(36, 36, 38), rgb(196, 198, 196), rgb(46, 45, 44), rgb(232, 232, 220), rgb(142, 16, 20), rgb(214, 128, 44), rgb(212, 210, 196)
DARKNESS, SHARD = rgb(24, 24, 25), rgb(130, 141, 143)          # the inside of its arches; what is left of a broken pane
WINDOW, SKY, MUD, PRIMER = rgb(52, 58, 62), rgb(150, 160, 164), rgb(92, 80, 62), rgb(150, 146, 140)
GLASS = dict(green=(rgb(30, 50, 48), rgb(74, 92, 84)), brown=(rgb(46, 39, 37), rgb(112, 96, 84)), grey=(rgb(36, 41, 48), rgb(92, 98, 106)), black=(rgb(20, 21, 24), rgb(62, 63, 66)))          # the dark behind a pane, and the seats in it

def line(x, *points):
    """The height at x of a line through points (x, height), straight from one to the next."""
    p = sorted(points); return np.interp(x, [q[0] for q in p], [q[1] for q in p])

def smooth(G):
    """The normals of a net of points. Each face counts by its size, so a narrow strip between two large faces is a rounded edge."""
    n = np.cross(G[1:, 1:] - G[:-1, :-1], G[1:, :-1] - G[:-1, 1:]); N = np.zeros_like(G)
    for a in (0, 1):
        for b in (0, 1): N[a:len(G) - 1 + a, b:G.shape[1] - 1 + b] += n
    for i, j in np.argwhere(np.linalg.norm(N, axis=2) < .02): k = np.linalg.norm(N[i], axis=1) > .02; N[i, j] = N[i, np.nonzero(k)[0][np.abs(np.nonzero(k)[0] - j).argmin()]] if k.any() else N[i, j]          # where points of a row lie on each other, as at the corner of a bumper, the next one's
    return unit(N)

def creased(sheets, whole, sharp=.93):
    """The normals of bent metal: faces that lean more than 21 degrees away from each other keep a hard fold between them. whole: f(points), 1 where nothing is bent and a corner keeps its own normal."""
    T = np.concatenate([q.at[q.tri] for q in sheets]); F = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]).repeat(3, 0); n = unit(F); key = np.unique(T.reshape(-1, 3).round(2), axis=0, return_inverse=True)[1].ravel(); N = np.zeros_like(F)
    for on in np.split(np.argsort(key, kind='stable'), np.cumsum(np.bincount(key))[:-1]): N[on] = ((n[on] @ n[on].T > sharp)[..., None] * F[on][None]).sum(1)
    N, i, out = unit(N), 0, []
    for q in sheets:
        t = q.tri.ravel(); k = whole(q.at[t])[:, None]; m = unit(N[i:i + len(t)] * (1 - k) + q.normal[t] * k); i += len(t); _, first, tri = np.unique(np.c_[t, (m * 6).round()], axis=0, return_index=True, return_inverse=True)
        p = Sheet.__new__(Sheet); p.at, p.normal, p.flat, p.edge, p.spot, p.tri = q.at[t[first]], m[first], q.flat[t[first]], q.edge, q.spot, tri.reshape(-1, 3); out.append(p)
    return out

def facing(sheet):
    """Turns the triangles round that look against their normals."""
    T = sheet.at[sheet.tri]; away = (np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]) * sheet.normal[sheet.tri].sum(1)).sum(1) < 0; sheet.tri = np.where(away[:, None], sheet.tri[:, ::-1], sheet.tri); return sheet

def twins(sheets): return [Sheet(q.at, q.normal, q.flat, q.tri, q.edge) for q in sheets]


class Car(Thing):
    """at: how far all of it stands ahead. nose, tail: x of both ends. wide: half the width of the body. cowl, roof, rear, boot: x where the windscreen and the roof begin, and where the roof and the rear window end. high: of the roof. belt: how high the windows begin, at the cowl and at the boot. ends: how high nose and tail are at their edges. axles: x of both.
    top: half the width of the roof. arch: more points (x, height) of a roof that is round. bow: how far nose and tail bulge in plan. lip: how far the bumpers stand out. pillars: x of those between the side windows. doors: x of the gaps. glass: side windows only ahead of this x. bumper: its colour, None for that of the car. lamps, tails: a kind of front and of tail and where it lies, see `lamp_marks`. grille: see `face`. trim: a strip along the side. rims: of the wheels.
    dome: how much higher the middle of the roof is than its eaves. shoulder: how far the windows stand inside of the walls. film: how much dust lies in its paint. sweep: how bright the sky lies as a bow at the foot of its rear window. gloss: how much of the sky lies on what is flat. tint: how pale the glass is. bumps: from where to where the bumpers reach up. ribs: how far apart the ribs of a van are. lines: more points (x, height) of bonnet and boot. wings: the wheels have mudguards of their own, and the body is narrower. wheel_names: the game's names of the wheels, front left and right, back left and right. extra: f(v), what stands on it.
    chin: how high its lower edge is at the nose and at the tail, if it rises towards them. post, tilt: half the width of the pillars, and how far they lean back for each unit up. swing: how fast the lower line of the last side window climbs to the rear. wrapped: the rear window goes round both corners. frames: a thin edge of this colour round all windows.
    flares: the colour of the lips that stand out over its wheels. shatters: run over in front (f) or behind (b), the window at the other end is broken too.
    bar: the colour of the rim and the bar of a wide round grille. pinch: how wide nose and tail are, in parts of the body.
    glassy: what lies behind its windows, `GLASS`. seed: what breaks, folds and is shot through otherwise on each car. paint: a colour, or a function of the points and the car that gives one. over: what a tank has driven over, 'f', 'b' or both. hit: shot at, and smoking. fires: where it burns, (x, y, z, how wide).
    burnt: what a fire has left of it; beaten, flat: how bright it is once it has been run over, at one end or all of it; pit: the hole that it has in its roof, (x, y, how long, how wide); lost: where its wheels lie then, (name, x, y, z, how far they lean)."""
    def __init__(v, part, paint, nose, tail, wide, cowl, roof, rear, boot, high, belt, ends, axles, tyre=1.95, sill=1.35, top=None, arch=(), bow=.8, lip=.3, rake=.2, tuck=.55, crown=.28, pillars=(0,), doors=None, glass=None, panes=True, bumper=BLACK, lamps=('box', .46, .9, .32, .8), tails=('box', .55, 1.1, .3, .82), grille=(.42, .3, .82, BLACK), trim=BLACK, rims='star', plate=True, lines=(), wings=False, bumps=(1.7, 3.), dome=.22, shoulder=.62, gloss=.14, tint=0., ribs=None, wheel_names=None, extra=None, chin=None, post=.24, tilt=.1, swing=0., wrapped=False, frames=None, flares=None, shatters='', bar=None, pinch=(.93, .95), size=512, over='', hit=False, burnt=False, lost=(), at=0., snow=.32, bright=1., glassy='grey', seed=0, fires=(), pit=(), sink=1., beaten=1., flat=1., film=.16, sweep=0., **look):
        nose, tail, cowl, roof, rear, boot = (x + at for x in (nose, tail, cowl, roof, rear, boot)); axles, pillars = ([x + at for x in q] for q in (axles, pillars))
        super().__init__(None, size, snow=.1 if burnt else min(snow, .25) if over else snow, bright=bright * (.84 * (min(beaten, 1) * flat if len(over) > 1 else beaten) if over else 1.02 if hit else 1), **{**dict(side=.86, deep=.36, rim=.2, dusty=.16), **look}); v.on(part)
        for k, q in locals().items():
            if k not in ('v', 'look', 'part', '__class__', 'size'): setattr(v, k, q)
        v.top = top or wide - 1.15; v.chin, v.shattered = chin or (sill, sill), len(over) == 1 and over in shatters; v.stiff = set(); v.glint = (seed * .618 % 1) * .7 - .35; v.shell(); v.lips(); v.wheels(10 if len(over) > 1 else 12); v.inside()
        if 'f' not in over and not burnt: v.box((cowl - 1.1, cowl - .62), (wide - .7, wide + .06), (belt[0] - .02, belt[0] + .58), lambda c: (v.lacquer(c, .9), c.lay(step(-.5, -.7, c.LN[:, 0]), WINDOW)), w=.1, top=.06, both=True)
        if extra: extra(v)

    def painter(v, paint):
        skin = super().painter(paint)
        def char(c):
            """Burnt out: black with soot, pale ash where it lies flat, metal laid bare along the edges. What was chrome stays a little so."""
            c.hollow, c.frame, c.spare = np.zeros((3, len(c.x))); skin(c); was, g = c.col, lambda size, seed, n=3: cloud(c.P, size, seed + v.seed, n); up = step(.35, .85, c.N[:, 2]); c.col = rgb(36, 36, 37) * (.6 + .8 * g(.25, 61))[:, None]
            c.lay(.7 * step(.47, .62, cloud(c.P * (.5, .9, 1), .24, 62 + v.seed, 5)) * (.2 + .8 * up), rgb(122, 121, 120)); c.lay(.3 * step(.52, .66, g(.3, 71)) * step(3.6, 2.4, c.z), rgb(96, 64, 44)); rub = step(.44, .54, g(.7, 75)); b = v.belt_at(c.x)
            c.lay(.55 * rub * np.maximum(np.exp(-((c.z - b - .03) / .11) ** 2), step(1.2, 1., np.abs(np.abs(c.y) - v.top)) * np.exp(-((c.z - v.ridge(c.x) + v.dome) / .13) ** 2)), rgb(162, 156, 146)); c.lay(.5 * rub * c.frame, rgb(140, 138, 134)); c.col = c.col * (1 - .5 * step(v.top - 1.1, v.top - .2, np.abs(c.y)) * step(v.high - 1.2, v.high - .6, c.z) * step(.4, .6, g(.45, 79)))[:, None]
            r = np.random.default_rng(v.seed + 11); flat = np.abs(c.N[:, 2]) > .6
            for _ in range(28):                                          # scratches down to the metal, in strokes of unlike length
                a, far, x, y, z, side = r.normal(0, .35), r.uniform(.4, 2.6), r.uniform(v.tail + 1, v.nose - 1), r.uniform(-.85, .85) * v.wide, r.uniform(v.sill + .8, v.belt[0]), r.choice([-1, 1]); p, q = c.x - x, np.where(flat, c.y - y, np.where(c.y * side > 0, c.z - z, 99)); q, p = q * np.cos(a) - p * np.sin(a), p * np.cos(a) + q * np.sin(a); c.lay(.75 * step(.1, .04, np.abs(q + .03 * p * p * np.sin(a * 9))) * step(far, far * .5, np.abs(p)) * step(.35, .5, g(1.1, 85)), rgb(176, 172, 164))
            if v.pit:
                x, y, a, w = v.pit; q = np.hypot((c.x - x) / a, (c.y - y) / w) + 1.1 * (g(.5, 81) - .5); on = (c.z > v.high - 1.) * up; c.lay(.8 * step(1.75, 1.1, q) * on, rgb(58, 44, 32)); c.lay(step(1.22, 1.14, q) * step(.5, .58, g(.7, 83)) * on, rgb(140, 120, 96)); c.lay(step(1.06, 1., q) * on, rgb(6, 6, 6))
            v.shots(c); c.lay(c.hollow, rgb(5, 5, 5)); c.col = mix(c.col, was * .74, np.clip(c.spare, 0, 1) * .85); c.rough[:] = .95
        return char if v.burnt else skin

    # ---- the lines of the body, each by x
    def belt_at(v, x): return line(x, (v.nose, v.ends[0]), (v.cowl, v.belt[0]), (v.boot, v.belt[1]), (v.tail, v.ends[1]), *v.lines)
    def ridge(v, x): return np.where((x < v.cowl) & (x > v.boot), line(x, (v.cowl, v.belt[0] + v.crown), (v.roof, v.high - .12), *(v.arch or [(v.roof * .6 + v.rear * .4, v.high)]), (v.rear, v.high - .1), (v.boot, v.belt[1] + v.crown)), v.belt_at(x) + v.crown)
    def half(v, x): w = (v.wide - .75) if v.wings else v.wide; return w * line(x, *(((v.nose, .72), (v.nose - 1.6, .88), (v.cowl + 1, 1), (v.rear, 1), (v.tail + 2, .9), (v.tail, .72)) if v.wings else ((v.nose, v.pinch[0]), (v.nose - 2.2, .8 + .2 * v.pinch[0]), (v.nose - 5, 1), (v.tail + 5, 1), (v.tail, v.pinch[1]))))
    def eave(v, x):
        w = (v.wide - 1.3) if v.wings else v.wide - v.shoulder; k = (.66, .72) if v.wings else (.93, .95); return line(x, (v.nose, w * k[0]), (v.cowl, w), (v.roof, v.top), (v.rear, v.top), (v.boot, w), (v.tail, w * k[1]))          # half the width of the roof, and of both screens on their way down
    def ahead(v, x, y):
        """How far a point lies ahead of its station: nose, windscreen and tail are bent in plan."""
        return v.bow * (.65 - (y / v.wide) ** 2) * line(x, (v.nose, 1.), (v.nose - 3, .5), (v.cowl, .7), (v.roof, .45), ((v.roof + v.rear) / 2, 0), (v.rear, -.3), (v.boot, -.6), (v.tail, -.7))
    def foot(v, x):
        """The lower edge of the body, with the arches over its wheels."""
        R, (a, b) = v.tyre + .3, v.axles; z = v.sill + (v.chin[0] - v.sill) * (.5 * (x > a) + .5 * step(a + R, v.nose, x)) + (v.chin[1] - v.sill) * (.5 * (x < b) + .5 * step(b - R, v.tail, x))
        for a in () if v.wings else v.axles: z = np.where(np.abs(x - a) < R * .999, np.maximum(z, v.tyre * .95 + np.sqrt(np.maximum(R * R - (x - a) ** 2, 0))), z)
        return np.minimum(z, v.belt_at(x) - .5)

    def stations(v):
        e, R = .13, v.tyre + .3; rims = [] if v.wings else [a + R * k for a in v.axles for k in (1, .985, -.985, -1)]; out = [v.nose, v.tail]          # both ends of an arch come first: without one of them the sill ends in a slanting wedge
        fixed = [q + s * e for q in (v.cowl, v.roof, v.rear, v.boot) for s in (1, -1)] + [x for x, _ in v.arch]; more = [x for x, *_ in (*v.folds, *(() if v.over else v.lines))] + [a + R * k for a in (() if v.wings else v.axles) for k in ((.86, 0, -.86) if v.over else (.86, .5, 0, -.5, -.86))]; fill = [v.nose - .5, (v.nose + v.cowl) / 2, (v.roof + v.rear) / 2, v.tail + .5]
        for group, room in ((rims, .01), (fixed, .05), (more, .1), (fill, .8)): out += [x for x in group if v.tail <= x <= v.nose and not any(abs(x - q) < room for q in out)]
        return np.array(sorted(out, reverse=True))

    def section(v, x):
        """One side of the body at x, from its lower edge over the shoulder to the middle: (y, z)."""
        b, r, h, w, f = (float(q(np.array([x]))[0]) for q in (v.belt_at, v.ridge, v.half, v.eave, v.foot)); mid = max((v.sill + b) * .5 + .25, f + .15); deck = lambda y: b + .06 + (r - b - .06) * (1 - (y / h) ** 2); on = v.boot < x < v.cowl; edge = b + .06 + max(r - v.dome - b, 0)
        k = v.shoulder / .62; low = [(h - v.tuck * .55, f), (h, min(mid, b - .46)), (h - .1 * k, b - .45), (h - .42 * k, b), (h - .6 * k, b + .06)]; return low + ([(w, max(edge - .2, b + .07)), (w - .28, edge + .03), (w * .52, edge + (r - edge) * .8), (0, r)] if on else [(y, deck(y)) for y in (w - .1, w - .3, w * .52, 0)])

    def shell(v):
        xs = v.stations(); P = np.array([v.section(x) for x in xs]); P = np.concatenate([P, (P * (-1, 1))[:, -2::-1]], 1); S = np.dstack([np.broadcast_to(xs[:, None], P.shape[:2]), P]); S[..., 0] += v.ahead(S[..., 0], S[..., 1]); C = P.shape[1] - 1
        def end(E, s, top):
            """Nose or tail: the last section as if cut off lower and lower, with the bumper standing out."""
            a, b = v.bumps; f, out = E[0, 2], []; a = max(a, f + .2)
            for z, d, low in ((top - .28, .14, a), (b + .12, v.rake, a), (b, v.rake + v.lip, a), (a, v.rake + v.lip, a), (f, v.rake * .6, f)): q = E.copy(); q[[0, -1], 0] = q[[1, -2], 0]; q[:, 2] = np.clip(q[:, 2], low, z); q[[0, -1], 1] = np.interp(low, E[:3, 2], E[:3, 1]) * np.sign(q[[0, -1], 1]); side = np.interp(z, E[:3, 2], E[:3, 1]); q[:, 1] = np.clip(q[:, 1], -side, side); q[:, 0] += s * d * (1 - .3 * (np.abs(q[:, 1]) / v.wide) ** 4); out.append(q)
            return out
        front, back = end(S[0], 1, v.ends[0]), end(S[-1], -1, v.ends[1]); G = np.array(front[::-1] + list(S) + back); k, last = len(front), len(G) - 1; N = smooth(G); N = N * np.sign(N[len(G) // 2, 1, 1]); u = lambda x: k + int(np.argmin(np.abs(xs - x)))
        c0, r0, q1, b1 = u(v.cowl + .13), u(v.roof + .13), u(v.rear - .13), u(v.boot - .13); piece = lambda i, j, a, b: [grid(G[i:j + 1, a:b + 1], N[i:j + 1, a:b + 1])]
        for a, b in ((0, 4), (C - 4, C)): v.add(piece(k, last - k, a, b), v.flank)
        v.add(piece(0, k, 0, C), v.face, fine=1.3); v.add(piece(last - k, last, 0, C), v.stern, fine=1.2); v.add(piece(k, c0, 4, C - 4), v.hood); v.add(piece(c0, r0, 5, C - 5), v.screen); v.pieces[-1].glass = True; v.add(piece(r0, q1, 5, C - 5), v.lid); v.add(piece(q1, b1, 5, C - 5), v.rear_screen); v.pieces[-1].glass = True
        if b1 < last - k: v.add(piece(b1, last - k, 4, C - 4), v.hatch_)
        for a, b in ((4, 5), (C - 5, C - 4)): v.add(piece(c0, b1, a, b), v.windows)
        for side in (G[:, 0], G[:, C]):                                  # the lower edge goes on inwards, so that one sees no ground between an arch and its tyre
            within = np.c_[side[:, 0], np.sign(side[:, 1]) * np.minimum(np.abs(side[:, 1]) - .05, v.wide - 1.8), side[:, 2]]; net = np.stack([side, within], 1); N = smooth(net); v.add([facing(grid(net, N * np.where(N[..., 2:] > 0, -1, 1)))], DARKNESS, fine=.3); v.pieces[-1].dark = True
    def lips(v):
        """Pale lips round the arches, which stand out a little from the sides."""
        if v.flares is None or v.burnt: return
        R = v.tyre + .3
        for a, end in zip(v.axles, 'fb'):
            for s in (1, -1):
                net = np.array([[(a + r * np.cos(q), s * y, v.tyre * .95 + r * np.sin(q)) for r, y in ((R - .16, v.wide - .5), (R - .1, v.wide + .08), *(() if v.over else ((R + .08, v.wide + .13),)), (R + .42, v.wide + .08), (R + .55, v.wide - .12))] for q in np.radians(np.linspace(28, 152, 7) if end in v.over else np.linspace(-6, 186, 7 if v.over else 11))]); net[..., 2] = np.maximum(net[..., 2], v.sill); N = smooth(net); v.add([facing(grid(net, N * np.sign((N[:, 2] * (0, s, .1)).sum())))], lambda c: (c.lay(c.all, v.flares), c.rough.fill(.6)))

    def inside(v):
        """What one sees through the arches: nothing but the dark."""
        over = lambda a: [(a, min(v.tyre * 1.95 + .35, float(v.belt_at(a)) - .45))] if v.cowl + .5 < a < v.nose - 1.2 or v.tail + 1.2 < a < v.boot - .5 else []
        v.hull([(v.nose - .6, v.chin[0] - .25), (v.nose - .6, 2.9), *over(v.axles[0]), (v.cowl, v.belt[0] - .7), (v.boot, v.belt[1] - .7), *over(v.axles[1]), (v.tail + .6, 2.9), (v.tail + .6, v.chin[1] - .25), (v.axles[1], v.sill - .25), (v.axles[0], v.sill - .25)], v.wide - (2.2 if v.wings else 1.75), DARKNESS, w=0, fine=.25)

    def wheels(v, cols=12):
        r, w, n = v.tyre, 1.45, len(v.pieces); sheets, body = lathe([(-w / 2, r * .9), (-w / 2 + .1, r), (w / 2 - .15, r), (w / 2, r * .9), (w / 2, r * .68), (w / 2 - .22, r * .62), (w / 2 - .1, 0)], cols, 0.), v.part
        for name, x, y, z, lean in v.lost: v.part = name; v.add(twins(sheets), v.rim, [put((x, y, z), turned(('x', lean * np.sign(y))) @ (LEFT if y > 0 else LEFT @ about('z', 180)))]); v.part = body
        for i, x in enumerate(() if v.burnt else v.axles):
            flat = 'fb'[i] in v.over
            for s in (1, -1):
                turn = LEFT if s > 0 else LEFT @ about('z', 180); M = put((x, s * (v.wide - .24 - w / 2), r), turn) if not flat else put((x + .2 * s, s * (v.wide - .1), .8 * r), np.diag([1., 1., .74]) @ about('z', 6) @ about('x', s * (40 + 4 * s)) @ turn)
                if v.wheel_names: v.part = v.wheel_names[2 * i + (s < 0)]
                v.add(twins(sheets), v.rim, [M], fine=1.1); v.part = body
        v.stiff |= set(v.pieces[n:]); v.tyres += [(x, v.wide - .24 - w / 2, w, r) for x in v.axles]

    # ---- paint
    def lacquer(v, c, k=1.):
        """Calm paint, with a breath of dust where it lies flat."""
        c.lay(c.all, (v.paint(c, v) if callable(v.paint) else v.paint) * k); spot = cloud(c.P, .14, 5, 2); c.col = c.col * (1 + .1 * (spot - .5))[:, None]; flat = step(.5, .95, c.N[:, 2]); c.lay(v.gloss * flat * np.exp(-(c.y / (.5 * v.wide)) ** 2) * (.55 + .9 * cloud(c.P * (.5, 1, 1), .2, 8, 2)), SKY * 1.15); c.lay(1.1 * v.gloss * step(.5, .8, np.abs(c.N[:, 1])) * np.exp(-((c.z - v.belt_at(c.x) + .75) / .3) ** 2), SKY * 1.1); c.lay(v.film * step(.35, .7, spot) * (.4 + .6 * flat), rgb(160, 148, 126)); c.rough[:] = .4
        if v.ribs: c.col = c.col * (1 + step(v.cowl - 1, v.cowl - 1.1, c.x) * step(v.belt[0] - 3.4, v.belt[0] - 3.3, c.z) * (.03 * np.exp(-(((c.x / v.ribs) % 1 - .5) * v.ribs / .12) ** 2) - .07 * np.exp(-(((c.x / v.ribs) % 1 - .5) * v.ribs / .12 - 1.9) ** 2)))[:, None]
    def joint(v, c, d, deep=.5, wide=.1): c.col = c.col * (1 - deep * np.exp(-(d / wide) ** 2))[:, None]
    def cabin(v, c, u, t, wheel=True):
        """What one sees through a screen: two seats, a steering wheel, the mirror, and the sky as one slanting gleam. u: from its right to its left, -1 to 1; t: 0 below, 1 above."""
        dark, seat = GLASS[v.glassy]; s, a = np.abs(np.abs(u) - .46), .62 if wheel else .4; lay = lambda col, k, to: mix(col, to, np.clip(k, 0, 1)); col = lay(np.broadcast_to(dark * 1.25, c.col.shape), .5 * step(.3, 1., t), dark * .7)
        col = lay(col, a * np.maximum(step(.36, .2, s) * step(.66, .5, t), step(.2, .1, s) * band(.56, .8, t, .08)), seat); col = lay(col, .8 * step(.2, .13, t), dark * .5)
        if wheel: col = lay(col, .75 * band(.78, 1., np.hypot((u - .46) / .24, (t - .14) / .36), .1), dark * .45); col = lay(col, step(.13, .1, np.abs(u)) * band(.8, .92, t, .02), rgb(120, 122, 122))
        q = u - .6 * (t - .5) - (v.glint if wheel else -v.glint); return lay(col, (.36 * band(-.17, .17, q, .12) + .2 * band(.3, .38, q, .07)) * (.45 + .55 * t), SKY * 1.1) if wheel or not v.sweep else lay(col, v.sweep * step(.5, .04, t - .2 * (1 - u * u)) ** 1.4 * (1 - .35 * u * u), WHITE * 1.05)
    def torn(v, s, k, room=.5):
        """A torn edge along s, from -1 to 1: points and bays of unlike width and depth, other ones for each car and each k."""
        g = np.random.default_rng(v.seed * 7 + k); at = np.cumsum(room * g.choice([.35, .6, 1., 1.9], 64, p=[.3, .3, .25, .15])); return np.interp(s - s.min(), at, g.uniform(-1, 1, 64), period=at[-1] + room)
    def left(v, c, d, t, u):
        """How much of a broken pane is still there, above 0 where it is: a large piece in one corner, a smaller one in another, and a low ragged rest along one edge. Glass all round would be a mouth with teeth."""
        side, low = (1 if v.seed & 1 else -1), v.seed >> 1 & 1
        if u is None: return np.maximum((.22 + .3 * v.torn(c.x, 1, .45)) * (t < .5) - np.minimum(d, 1.2), .62 + .3 * v.torn(c.x + c.z, 2, .4) - 1.3 * d - 1.4 * np.abs(c.x - v.roof - .5 * v.seed % 3))
        y, h = u * v.top, t * 3.4; corner = lambda s, b, wide, high, k: 1 - (np.abs(y - s * v.top) / wide) ** 1.3 - (np.abs(h - 3.4 * b) / high) ** 1.3 + (v.torn(y * s + (1 - 2 * b) * -h, k, .8) * .3 + v.torn(y * s + (1 - 2 * b) * -h, k + 10, .28) * .2)
        return np.maximum(np.maximum(corner(side, low, (.9 + .05 * (v.seed % 5)) * v.top, 2.3 + .1 * (v.seed % 7), 3), corner(-side, 1 - low, .5 * v.top, 1.1, 4)), .5 * (.3 + .5 * v.torn(y, 5, .7) + .22 * v.torn(y, 6, .25) - np.abs(h - 3.4 * low)))
    def pane(v, c, d, t, u=None):
        """Glass where d, the way to its edge, is above 0, in a dark seal. t: 0 below, 1 above, where the sky lies in it. u: across it, -1 to 1, if it is a screen and one sees the seats."""
        on = step(-.04, .05, d); c.lay(step(-.2, -.1, d), mix(BLACK, WINDOW * 1.5, v.tint) if v.frames is None else v.frames); dark, seat = GLASS[v.glassy]
        inner = v.cabin(c, u, t, c.x.mean() > v.rear) if u is not None else mix(mix(np.broadcast_to(dark * 1.1, c.col.shape), seat, .4 * step(.55, .3, t)), SKY, .5 * step(.45, 1.1, t + .3 * (cloud(c.P, .2, 11, 2) - .5)))
        c.lay(on, mix(inner, SKY * .86, .6 * v.tint)); c.rough = np.where(on > .5, .42, c.rough); c.lies -= .55 * on; w = v.pressed(c.P)
        if v.burnt: c.hollow, c.frame = np.maximum(c.hollow, on), np.maximum(c.frame, band(-.42, -.1, d, .1))
        elif v.over or v.hit:                                            # broken: a black hole, and what is left of the glass is thin, dark and pointed
            gone = step(.3, .5, w) if not v.shattered else np.ones(len(w)); k = v.left(c, d, t, u); stays = step(-.02, .03, k); c.lay(on * gone, rgb(10, 10, 11) if u is None else mix(inner * .3, rgb(9, 9, 10), .75))
            c.lay(on * gone * stays, mix(SHARD, SHARD * 1.25, np.clip(step(.1, .03, k) + .5 * step(.55, .75, cloud(c.P * (.6, 1, 1), .5, 95, 2)), 0, 1))); c.rough = np.where(on * gone > .5, .9, c.rough)
    def crushed(v, c):
        """Bent metal: along each fold the paint is rubbed off and one side of it lies in the dark; and the dirt of the tracks."""
        if v.burnt or not (v.over or v.hit): return
        if v.hit: v.burns(c); v.shots(c); return
        w = v.pressed(c.P); up = step(.3, .7, c.N[:, 2]); c.col = c.col * (1 - .62 * w * step(.47, .7, cloud(c.P * (.5, 1, 1), .34, 41 + v.seed, 3)) - .08 * w)[:, None]; c.lay(.3 * w * step(.5, .7, cloud(c.P * (.35, 1, 1), .5, 43 + v.seed, 2)), MUD)
        for x0, high, wide in v.folds: q, on = c.x - x0, w * up * step(.42, .56, cloud(c.P, .5, int(abs(x0) * 9) + v.seed, 2)); c.lay(.6 * on * (high > 0) * np.exp(-(q / .1) ** 2), PRIMER); c.col = c.col * (1 - .4 * w * up * np.where(high > 0, band(.1, wide * .8, q, .3), np.exp(-(q / .3) ** 2)))[:, None]
        c.lay(.6 * w * step(.64, .69, cloud(c.P * (1, .5, .5), .6, 31 + v.seed, 2)) * step(.2, .05, np.abs(c.z - v.belt_at(c.x) + .4)), PRIMER)
    def burns(v, c):
        """Where it burns: black with a ragged edge, brown smoke beside it, and the paint between the fires as bright as ever."""
        for x, y, z, r in v.fires:
            q = np.linalg.norm((c.P - V(x, y, z)) * (.72, 1, 1), axis=1) / r + 2.1 * (cloud(c.P * (.7, 1, 1), .5, 60 + v.seed, 3) - .5) + .6 * (cloud(c.P, 2.2, 63, 2) - .5); c.lay(.5 * step(1.6, .7, q), rgb(72, 62, 54)); c.lay(.6 * step(1., .62, q), rgb(66, 46, 34)); c.lay(.95 * step(.74, .46, q), rgb(24, 21, 20)); c.lay(.22 * step(.3, 0., q), rgb(96, 92, 88)); c.rough = np.where(q < .7, .95, c.rough)
    def shots(v, c):
        """Where bullets went in: some bursts, each with holes of unlike size near to each other, torn, and with bare metal on one side."""
        up, g = np.abs(c.N[:, 2]) > .6, np.random.default_rng(v.seed + 5); ragged = .8 * (cloud(c.P, 2., 77, 2) - .5)
        for k in range(3 if v.burnt else 5):
            x, y, z, side, turn = g.uniform(v.tail + 2, v.nose - 1.5), g.uniform(-.5, .5) * v.wide, g.uniform(v.sill + 1.2, v.belt[0] - .6), g.choice([-1, 1]), g.uniform(0, 6.3)
            for i in range(g.integers(2, 6)):
                r = (.32, .18, .13, .22, .12)[i]; a, b = x + (i - 1) * 1. * np.cos(turn) + g.normal(0, .35), (i - 1) * .8 * np.sin(turn) + g.normal(0, .35); p, q = c.x - a, np.where(up, c.y - y - b, np.where(c.y * side > 0, c.z - z - b * .7, 99)); d = np.hypot(p, q) / r + ragged; lit = step(-.2, .5, (p * np.cos(k + i) + q * np.sin(k + i)) / r)
                c.lay(.75 * step(1.8, 1.45, d) * lit, PRIMER * 1.15); c.lay(step(1.15, 1., d), BLACK * .35)
    def body(v, c): v.lamp_marks(c); v.crushed(c)
    def hood(v, c):
        v.lacquer(c, 1.03); y, x = np.abs(c.y), c.x - v.ahead(c.x, c.y); e = v.eave(c.x) + .1; v.joint(c, y - e + .2, .5); k = v.cowl + .16 + min(.6, .12 * (v.nose - v.cowl)); c.lay(step(k + .04, k - .1, x), BLACK * 1.2); c.col = c.col * (1 + .1 * np.exp(-((y - e * .56) / .22) ** 2) - .06 * np.exp(-((y - e * .56 - .35) / .22) ** 2))[:, None]; v.body(c)
    def hatch_(v, c): v.lacquer(c); v.joint(c, np.abs(c.y) - v.eave(c.x) + .12, .5); v.joint(c, c.x - v.ahead(c.x, c.y) - v.boot + .4, .45); v.body(c)
    def lid(v, c): v.lacquer(c, 1.05); v.joint(c, np.abs(c.y) - v.top + .5, .25, .13); v.crushed(c)
    def slope(v, c, a, b, za, zb):
        """On a screen: the way to its edge, and how far up one is."""
        t = (c.z - za) / (zb - za); long = np.hypot(a - b, zb - za); w = v.eave(line(t, (0, a), (1, b))); return np.minimum(w - .36 - np.abs(c.y), np.minimum(t * long - .25, (1 - t) * long - .25)), t
    def across(v, c, t, a, b): return c.y / (v.eave(line(t, (0, a), (1, b))) - .3)
    def screen(v, c):
        v.lacquer(c); d, t = v.slope(c, v.cowl, v.roof, v.belt[0] + .2, v.high - .15); v.pane(c, d, t, v.across(c, t, v.cowl, v.roof))
        for y in (-.02, .5) if v.seed % 3 else (.2,):                    # wipers, lying along the lower edge
            a, b = V(y * v.wide, .05), V((y - .58) * v.wide, .1); p = np.c_[c.y, t]; k = np.clip(((p - a) * (b - a) * (1, 30)).sum(1) / ((b - a) ** 2 * (1, 30)).sum(), 0, 1); q = (p - a - k[:, None] * (b - a)) * (1, 5); c.lay(.7 * step(.13, .07, np.hypot(*q.T)) * (v.pressed(c.P) < .3), BLACK * .6)
    def rear_screen(v, c):
        v.lacquer(c); d, t = v.slope(c, v.boot, v.rear, v.belt[1] + .2, v.high - .15); d = np.minimum(c.z - v.belt[1] - .2, v.high - .5 - c.z) if v.wrapped else d if v.panes else np.minimum(d, np.minimum(np.abs(c.y) - .35, c.z - v.belt[1] - 1.2)); v.pane(c, d, t, v.across(c, t, v.boot, v.rear)); v.lamp_marks(c)
    def windows(v, c):
        v.lacquer(c, .97); b, h = v.belt_at(c.x), v.high; off = lambda x0, z0, x1, z1: ((c.x - x0) * (z1 - z0) - (c.z - z0) * (x1 - x0)) / np.hypot(x1 - x0, z1 - z0)
        d = np.min([-off(v.cowl, v.belt[0], v.roof, h) - .42, off(v.boot, v.belt[1], v.rear, h) - .55 if not v.wrapped else 9 + 0 * c.x, (c.z - b) * .95 - .2, v.ridge(c.x) - v.dome - .33 - c.z if v.arch else np.where(np.abs(c.x * 2 - v.roof - v.rear) < v.roof - v.rear, h - v.dome - .28 - c.z, 9)], 0)
        for x in v.pillars: d = np.minimum(d, np.abs(c.x - x + (c.z - b) * v.tilt) - v.post)
        if v.swing:
            climb = (c.z - b - .2 - v.swing * np.maximum(v.pillars[-1] - c.x, 0) ** 2) / np.hypot(1, 2 * v.swing * np.maximum(v.pillars[-1] - c.x, 0)); behind = np.minimum(np.minimum(-climb - .95, c.z - b - .2), np.minimum(h - .5 - c.z, v.pillars[-1] - 1.2 - c.x)) if v.wrapped else -9; d = np.maximum(np.minimum(d, climb), behind)
        if v.glass is not None: d = np.minimum(d, c.x - v.glass)
        v.pane(c, d, (c.z - b) / (h - b) * .9)
        if v.glass is not None: v.crushed(c)
    def flank(v, c):
        v.lacquer(c); b, R = v.belt_at(c.x), v.tyre + .3; z = v.foot(c.x)
        for x in v.gaps(): v.joint(c, np.where(c.z > v.sill + .3, c.x - x, 9), .6, .09)
        for x in v.gaps()[1:]: c.lay(step(.5, .42, np.abs(c.x - x - .75)) * step(.16, .1, np.abs(c.z - b + .75)), BLACK if v.trim is not CHROME else CHROME)
        if v.trim is not None: m = (v.sill + b) * .5; c.lay(band(m - .17, m + .17, c.z, .05) * np.min([np.abs(c.x - a) > R + .35 for a in v.axles], 0), v.trim)
        for a in v.axles: q = np.hypot(c.x - a, c.z - v.tyre * .95); c.col = c.col * (1 + .14 * np.exp(-((q - R - .3) / .13) ** 2) - .35 * step(R + .16, R + .02, q))[:, None]
        c.col = c.col * (1 - .3 * step(v.sill + .7, v.sill, c.z))[:, None]; v.body(c)
    def gaps(v): return v.doors or [v.cowl - .5, *v.pillars[:1], *(v.pillars[1:] or [v.pillars[0] * 2 - v.cowl + .9])]
    def rim(v, c):
        r, t, q, on = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) / 2 / np.pi, v.tyre, c.a > 0; k = .84 if v.rims == 'pale' else .69; dish = step(q * k + .03, q * k - .03, r) * on; c.lay(c.all, TYRE); c.lay(dish, dict(steel=rgb(148, 148, 146), pale=rgb(226, 227, 230)).get(v.rims, CHROME * .9)); c.spare = dish; holes = {'star': (5, .2), 'steel': (8, .34), 'pale': (8, .4), 'disc': (1, 9)}[v.rims]; c.lay(band(q * .24, q * .56, r, .06) * step(holes[1], holes[1] + .08, np.abs((t * holes[0]) % 1 - .5)) * on, rgb(60, 60, 60)); c.col = c.col * (1 - .4 * np.exp(-((r - q * .68) / .07) ** 2) * on)[:, None]; c.rough[:] = .7
    def nplate(v, c, s, z): f = c.N[:, 0] * s > .5; c.lay(step(1.42, 1.36, np.abs(c.y)) * step(.42, .36, np.abs(c.z - z)) * f, BLACK); c.lay(step(1.32, 1.26, np.abs(c.y)) * step(.32, .26, np.abs(c.z - z)) * f, PLATE)

    def lamp(v, c, d, colour, bulb=None):
        """d: the way to its edge, above 0 inside. It sits in a dark seal; bulb: the way to the middle of what shines in it."""
        on = step(-.02, .07, d); c.lay(step(-.13, -.06, d), BLACK); c.lay(on, colour); c.col = c.col * (1 - .25 * on * np.exp(-(d / .14) ** 2))[:, None]
        if bulb is not None: c.lay(on * step(.52, .38, bulb), V(1, 1, .97)); c.col = c.col * (1 - .3 * on * np.exp(-((bulb - .56) / .07) ** 2))[:, None]
        c.rough = np.where(on > .4, .2, c.rough); c.lies -= on
    def field(v, c, s, y0, y1, z0, z1, slant=0.):
        """The way to the edge of a field on the nose (s = 1) or the tail that goes on round the corner: y0 to y1 in parts of the half width, z0 to z1 in parts of the way from the bumper to the edge above."""
        a, b = v.bumps[1], v.ends[0 if s > 0 else 1]; top = b + .1; X = (c.x - v.tail) if s < 0 else (v.nose - c.x); side = (np.abs(c.N[:, 1]) > .6) | (X > .6); y = np.abs(c.y) / v.wide; wrap = max(y1 - .93, 0) * 7; t = (c.z - a) / (top - a); yy = np.where(side, 1, np.clip((y - y0) / (min(y1, 1) - y0), 0, 1)); z0, z1 = z0 + slant * .45 * yy, z1 - slant * (1 - yy)          # slant: it is narrow at its inner end and climbs to the outer one
        return np.where(X < 3, np.minimum(np.minimum(t - z0, z1 - t) * (top - a), np.where(side, (wrap - X) if wrap else -9, np.minimum(y - y0, (y1 - y) if y1 < .93 else 9) * v.wide)), -9)
    def lamp_marks(v, c):
        """Lamps in front and behind, on whatever face they lie. Each kind is a face or a tail of its own, since a street of one face looks stamped."""
        y = np.abs(c.y)
        if v.lamps and (c.x > v.nose - 4).any(): kind, *q = v.lamps; getattr(v, 'front_' + kind)(c, y, *q)
        if v.tails and (c.x < v.tail + 3).any(): kind, *q = v.tails; getattr(v, 'tail_' + kind)(c, y, *q)
    def level(v, s, z0, z1):
        """The middle of a lamp and half its height, from parts of the way between bumper and edge."""
        low, high = v.bumps[1], v.ends[0 if s > 0 else 1] + .1; return low + (z0 + z1) / 2 * (high - low), (z1 - z0) * (high - low) / 2
    def front_round(v, c, y, y0, y1, z0, z1, n=1):
        m, r = v.level(1, z0, z1)
        for i in range(n): q = np.where((c.x > v.nose - 3) & (c.N[:, 0] > .3), np.hypot(y - (y0 + (y1 - y0) * (i + .5) / n) * v.wide, c.z - m), 9); c.lay(step(r + .16, r + .06, q), CHROME); v.lamp(c, r - q, LAMP * .9, q / r * .75)
    def front_pair(v, c, y, y0, y1, z0, z1):
        """Two round ones behind one dark glass."""
        d = v.field(c, 1, y0, y1, z0, z1); v.lamp(c, d, rgb(44, 47, 50)); m, r = v.level(1, z0, z1); r *= .88
        for k in (.27, .74): q = np.hypot(y - (y0 + (min(y1, 1) - y0) * k) * v.wide, c.z - m); on = d > .02; c.lay(on * step(r, r - .1, q), LAMP * .8); c.lay(on * step(r * .6, r * .4, q), V(1, 1, .97)); c.col = c.col * (1 - .35 * on * np.exp(-((q - r * .74) / .08) ** 2))[:, None]
        v.lamp(c, v.field(c, 1, .97, y1 + .03, z0, z1), AMBER * .8)
    def front_slant(v, c, y, y0, y1, z0, z1):
        """One glass that is narrow beside the grille and wide at the corner."""
        m, r = v.level(1, z0, z1); f = lambda a, b: v.field(c, 1, a, b, z0, z1, .55); v.lamp(c, f(y0, y1), LAMP * .8, np.hypot((y - (y0 * .35 + min(y1, 1) * .65) * v.wide) * .6, c.z - m - .06) / max(r, .3) * .62); v.lamp(c, np.minimum(f(y0, y1), v.nose - c.x - 3.2 * (y1 - .93)), AMBER)
    def front_box(v, c, y, y0, y1, z0, z1):
        """One wide glass with an orange corner."""
        m, r = v.level(1, z0, z1); w = (min(y1, .93) - y0) * v.wide / 2; v.lamp(c, v.field(c, 1, y0, y1, z0, z1), LAMP * .84, np.where(c.x > v.nose - 1, np.hypot((y - y0 * v.wide - w) / max(w, .3), (c.z - m) / max(r, .3)) * .72, 9))
        if y1 > .93: v.lamp(c, v.field(c, 1, .88, y1, z0, z1), AMBER)
    def front_deep(v, c, y, y0, y1, z0, z1):
        """Two square lamps a side, each at the bottom of a hole of its own."""
        m, r = v.level(1, z0, z1); w = (y1 - y0) * .48
        for a in (y0, y1 - w): d = v.field(c, 1, a, a + w, z0, z1); c.lay(step(-.04, .05, d), BLACK * .45); v.lamp(c, d - .17, rgb(166, 170, 168), np.hypot(y - (a + w / 2) * v.wide, c.z - m + .1) / r * .9); c.col = c.col * (1 - .7 * step(.1, .2, d) * step(m + .05 * r, m + .7 * r, c.z))[:, None]
    def front_band(v, c, y, y0, y1, z0, z1):
        """Black glass from one corner to the other; the lamps are only a paler end of it."""
        v.lamp(c, v.field(c, 1, -.1, y1, z0, z1), rgb(30, 31, 34)); m, r = v.level(1, z0, z1); d = v.field(c, 1, y0, .96, z0, z1) - .08; c.lay(step(0, .08, d), mix(rgb(112, 118, 122), rgb(176, 182, 184), step(m - .2 * r, m + .5 * r, c.z))); c.lay(step(0, .07, v.field(c, 1, 1., y1, z0, z1)), AMBER * .9)
    def front_lids(v, c, y, y0, y1, z0, z1):
        """Lamps under lids in the bonnet: one sees their joints, and narrow orange slits beside the mouth."""
        X = v.nose - c.x + v.ahead(c.x, c.y); d = np.minimum(np.minimum(y - y0 * v.wide, y1 * v.wide - y), np.minimum(X - .75, 3.2 - X)); c.col = c.col * (1 - .5 * np.exp(-(d / .09) ** 2) * (c.N[:, 2] > .6))[:, None]; v.lamp(c, v.field(c, 1, y0, 1.08, z0, z1), AMBER)
    def tail_box(v, c, y, y0, y1, z0, z1):
        """Red, and at its inner end orange over white."""
        v.lamp(c, v.field(c, -1, y0, y1, z0, z1), REDLAMP); w, z = (y1 - y0) * .26, (z0 + z1) / 2; v.lamp(c, v.field(c, -1, y0, y0 + w, z0, z), LAMP * .8); v.lamp(c, v.field(c, -1, y0, y0 + w, z, z1), AMBER)
    def tail_strip(v, c, y, y0, y1, z0, z1):
        """A narrow black band over all the width, its ends red over a thin white line."""
        v.lamp(c, v.field(c, -1, -.1, y1, z0, z1), BLACK * .9); z = z0 + .3 * (z1 - z0); v.lamp(c, v.field(c, -1, y0, y1, z + .04, z1), REDLAMP); c.lay(step(.02, .07, v.field(c, -1, y0, .9, z0 + .03, z)), LAMP * .7)
    def tail_bar(v, c, y, y0, y1, z0, z1):
        """A black band, and in it side by side white, orange and red."""
        v.lamp(c, v.field(c, -1, -.1, y1, z0, z1), BLACK); w = y1 - y0
        for a, b, k in ((0, .18, LAMP * .78), (.2, .48, AMBER), (.5, 1, REDLAMP)): v.lamp(c, v.field(c, -1, y0 + a * w, y0 + b * w, z0 + .06, z1 - .06), k)
        c.col = c.col * (1 - .35 * np.exp(-((c.z - v.level(-1, z0, z1)[0]) / .05) ** 2) * (v.field(c, -1, y0, y1, z0, z1) > .1))[:, None]
    def tail_tall(v, c, y, y0, y1, z0, z1):
        """Upright at the corners: red, and below it orange and white."""
        v.lamp(c, v.field(c, -1, y0, y1, z0, z1), REDLAMP); a, b = z0 + .17 * (z1 - z0), z0 + .36 * (z1 - z0); v.lamp(c, v.field(c, -1, y0, y1, a, b), AMBER); v.lamp(c, v.field(c, -1, y0, y1, z0, a), LAMP * .75)
    def tail_pairs(v, c, y, y0, y1, z0, z1):
        """Two red lamps a side, apart, in a black field."""
        v.lamp(c, v.field(c, -1, -.1, min(y1 + .05, .92), z0 - .08, z1 + .08), BLACK * .8); w = (y1 - y0) * .45
        for a in (y0, y1 - w): v.lamp(c, v.field(c, -1, a, a + w, z0 + .05, z1 - .05), REDLAMP, None); c.lay(.5 * step(.1, .2, v.field(c, -1, a, a + w, (z0 + z1) / 2, z1 - .05)), rgb(206, 40, 32))
    def tail_ell(v, c, y, y0, y1, z0, z1):
        """Red like an L lying on its back: wide above, and below only at the corner, with white beside it."""
        z, m = z0 + .48 * (z1 - z0), y0 + .46 * (min(y1, 1) - y0); v.lamp(c, v.field(c, -1, y0, y1, z, z1), REDLAMP); v.lamp(c, v.field(c, -1, m, y1, z0, z), REDLAMP * .72); v.lamp(c, v.field(c, -1, m - .1, m, z0, z), LAMP * .75)
    def tail_wing(v, c, y, y0, y1, z0, z1):
        """Thin at its inner end and high at the corner, with a white tick in it."""
        f = lambda a, b, lo, hi: v.field(c, -1, a, b, lo, hi, .6); v.lamp(c, f(y0, y1, z0, z1), REDLAMP); c.lay(step(.08, .16, f(y0, y1, z0, z1)) * np.exp(-((y / v.wide - y0 - .5 * (min(y1, 1) - y0)) / .035) ** 2), LAMP * .8)
    def tail_drops(v, c, y, y0, y1, z0, z1):
        """Small round ones, one over the other, on a dark drop at the corner."""
        m, r = v.level(-1, z0, z1); k = (y0 + y1) / 2 * v.wide; w = (y1 - y0) / 2 * v.wide; on = c.N[:, 0] < -.3; v.lamp(c, np.where(on & (c.x < v.tail + 1), (1 - np.hypot((y - k) / w, (c.z - m) / r)) * min(w, r), -9), REDLAMP * .5)
        for i, col in ((-.52, LAMP * .8), (0, AMBER), (.5, REDLAMP * 1.2)): c.lay(on * (c.x < v.tail + 1) * step(.27, .2, np.hypot(y - k, c.z - m - i * r) / r), col)
    def bump(v, c): a, b = v.bumps; k = band(a - .25, b + .04, c.z, .05); c.lay(k, (v.bumper if v.bumper is not None else c.col) * 1.); c.rough = np.where(k > .5, .55 if v.bumper is not CHROME else .25, c.rough); v.joint(c, c.z - b - .06, .55, .09); v.joint(c, c.z - (a + b) / 2, .25, .1)
    def face(v, c):
        v.lacquer(c); v.bump(c); w, z0, z1, colour = v.grille; a, b = v.bumps[1], v.ends[0]; z = a + np.array((z0, z1)) * (b - a); on = step(w * v.wide, w * v.wide - .1, np.abs(c.y)) * band(*z, c.z, .05) * (c.N[:, 0] > .3)
        if colour is not None and v.bar is not None:                                 # a wide mouth with round ends, a bright rim and one bar across it
            m, r = v.level(1, z0, z1); d = (1 - (np.abs(c.y / (w * v.wide)) ** 7 + np.abs((c.z - m) / r) ** 7) ** (1 / 7)) * r * (c.N[:, 0] > .3) - 9 * (c.N[:, 0] <= .3); c.lay(step(-.03, .03, d), v.bar); c.lay(step(.13, .19, d), colour); c.lay(step(.13, .19, d) * step(.15, .09, np.abs(c.z - m)), v.bar)
        elif colour is not None: c.lay(on, colour); c.col = c.col * (1 + .45 * on * step(.3, .45, np.abs(c.z * 3.2 % 1 - .5)))[:, None] if colour is not CHROME else c.col * (1 - .7 * on * step(.2, .3, np.abs(c.y * 2.2 % 1 - .5)))[:, None]
        c.lay(step(.62 * v.wide, .58 * v.wide, np.abs(c.y)) * band(v.chin[0] + .15, v.chin[0] + .6, c.z, .05), BLACK * .6)
        if v.plate: v.nplate(c, 1, sum(v.bumps) / 2 + .15)
        v.body(c)
        if v.burnt: c.spare = np.maximum(on, step(.5, .6, c.col.min(1)) * (c.z > v.bumps[1]))
    def stern(v, c):
        v.lacquer(c); v.bump(c)
        if v.plate: v.nplate(c, -1, (v.bumps[1] + v.ends[1]) / 2 + .05)
        v.body(c)

    # ---- what is left of it
    def pressed(v, P):
        """How much of it has been pressed down at a place, 0 to 1."""
        x = P[:, 0]; m = (v.cowl + v.rear) / 2; f = step(m - .6, v.roof + .5, x) if 'f' in v.over else 0 * x; b = step(m + .6, v.rear - .5, x) if 'b' in v.over else 0 * x; return np.maximum(np.maximum(f, b), 1 if v.burnt or len(v.over) > 1 else .6 if v.hit else 0)
    @property
    def folds(v):
        """Where sheet metal has buckled: (x, how high the fold stands, or how deep it lies, and how wide it is)."""
        k = .85 + .3 * ((v.seed * .37) % 1); front, back = v.nose - v.cowl, v.boot - v.tail; return ([(v.cowl + front * .46, .62 * k, front * .26), (v.cowl + front * .2, -.3, front * .2), (v.cowl + front * .78, -.34, front * .22), (v.roof - 1.1, -.3 * k, 1.3)] if 'f' in v.over else []) + ([(v.tail + back * .5, .5 * k, max(back * .4, .7)), (v.rear + 1.1, -.32 * k, 1.4)] if 'b' in v.over else [])
    def bend(v, P):
        """Where a place goes when a tank drives over it: the end that was under it is pressed to the ground, its roof goes on standing behind a hard fold at the pillars, and the sides spread. A flat tyre and a dent in the roof if it was only hit; burnt out it lies on its sills."""
        x, y, z = P.T; n = [cloud(P, .5, s + v.seed, 2) - .5 for s in (51, 52, 53)]
        if not v.over:
            deep, sink, k = (.8, v.sink, .5) if v.burnt else (.6, .45 * step(-3, v.nose, x) * step(-4, 4, y), .35); dent = np.exp(-((x - (v.pit[0] if v.pit else (v.roof + v.rear) / 2)) / (.24 * (v.roof - v.rear))) ** 2 - ((y - (v.pit[1] if v.pit else 0)) / (.55 * v.wide)) ** 2) * step(v.belt[0], v.high - .4, z)
            return np.c_[x + k * n[0], y + k * n[1], np.maximum(z - sink - deep * dent + 1.2 * k * n[2] * step(1.5, 3, z), .06)]
        w = v.pressed(P); both = len(v.over) > 1; ends = [(v.nose, .6), (v.cowl, .68), (v.roof, .88), (v.rear, 1.), (v.tail, 1.)]
        k = line(x, *ends) if v.over == 'f' else line(x, (v.tail, .62), (v.boot, .7), (v.rear, .88), (v.roof, 1.), (v.nose, 1.)) if v.over == 'b' else line(x, (v.nose, .56), (v.cowl, .6), (v.roof, .56), (v.rear, .56), (v.boot, .6), (v.tail, .56)); roof = step(v.belt[0], v.high, z); top = step(2.6, 4., z); lean = (v.seed % 2 * 2 - 1)
        buckle = sum(high * np.maximum(1 - np.abs(x - x0) / wide, 0) * (1 + .5 * lean * np.sin(y * .9 + x0)) for x0, high, wide in v.folds) * np.where((x < v.cowl) & (x > v.boot), step(v.high - 1.2, v.high - .5, z), 1.)
        zz = z * k + buckle * top + .9 * n[2] * w * top + (lean * y * (.06 + .05 * roof) * w if both else lean * y * .05 * w); out = (1 - step(1.2, 4.2, z)) * .5 * w + .7 * n[1] * w * step(1.2, 2.5, z)
        return np.c_[x + .7 * n[0] * w, y + np.sign(y) * np.where(np.abs(y) > 1, out, 0) + (lean * .6 * roof * w if both else 0), np.maximum(zz, .06)]
    def settle(v):
        if not (v.over or v.hit or v.burnt): return
        out, h = [], .35
        for p in v.pieces:
            p.glass, p.dark = (getattr(p, k, False) for k in ('glass', 'dark'))
            if p in v.stiff: out.append(p); continue
            for M in p.places:
                sheets = []
                for sh in p.sheets:
                    at, no = sh.at @ M[:3, :3].T + M[:3, 3], sh.normal @ M[:3, :3].T; J = np.stack([(v.bend(at + h * e) - v.bend(at - h * e)) / (2 * h) for e in np.eye(3)], -1); q = Sheet(v.bend(at), unit(np.einsum('nji,nj->ni', np.linalg.inv(J + 1e-3 * np.eye(3)), no)), sh.flat, sh.tri[:, ::-1] if np.linalg.det(M[:3, :3]) < 0 else sh.tri, sh.edge); q.spot = sh.spot; T = q.at[q.tri]; away = (np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]) * q.normal[q.tri].sum(1)).sum(1) < 0; q.tri = np.where(away[:, None], q.tri[:, ::-1], q.tri); sheets.append(q)
                out.append(Piece(p.part, p.turns, sheets, [np.eye(4)], p.paint, p.fine)); out[-1].glass, out[-1].dark = p.glass, p.dark
        bent = []
        for p in out:
            if p.dark or p.glass and (v.shattered or min(v.pressed(q.at).min() for q in p.sheets) > .5):          # a hole takes no light: even black paint shines grey in the sun, so what is broken looks to the ground
                for q in p.sheets: q.normal = np.broadcast_to(V(0, 0, -1), q.normal.shape)
            elif p not in v.stiff: bent.append(p)
        sheets = iter(creased([q for p in bent for q in p.sheets], (lambda at: np.zeros(len(at))) if v.burnt else lambda at: step(.3, .12, v.pressed(at)) if v.over else np.ones(len(at))))
        for p in bent: p.sheets = [next(sheets) for _ in p.sheets]
        v.pieces = out


class Round(Car):
    """The small round car: one curve from its windscreen over the roof down to the rear bumper, with small windows set into the paint, and mudguards that grow out of its sides."""
    TOP = (9.35, 3.1), (9., 4.1), (7.9, 5.), (6., 5.75), (4.3, 6.15), (3.3, 6.4), (2.5, 7.45), (1.5, 8.55), (.5, 9.1), (-1.2, 9.4), (-3.2, 9.25), (-5., 8.65), (-6.6, 7.7), (-8., 6.35), (-9.1, 4.75), (-9.75, 3.2), (-9.95, 2.3)          # the line of its back: (x, z)
    SIDE = (9.35, 1.7), (8.2, 2.35), (6., 2.95), (3.3, 3.5), (1., 3.72), (-2.5, 3.78), (-5., 3.6), (-7., 3.2), (-8.6, 2.65), (-9.6, 2.05), (-9.95, 1.7)          # half its width
    EDGE = (9.35, 2.3), (8.2, 3.3), (6., 4.1), (3.3, 4.9), (0, 5.2), (-4., 5.1), (-6.6, 4.5), (-8.4, 3.5), (-9.95, 2.)           # where its sides begin to turn inwards
    def wall(v, x, z):
        """How far its side is from the middle at x and z."""
        w, b, r = (line(x, *q) for q in (v.SIDE, v.EDGE, v.TOP)); k = np.clip((z - b) / np.maximum(r - b, .1), 0, 1); return w * (1 - k ** 2.5) ** (1 / 2.5)
    def shell(v):
        rows = []
        for x in [q[0] for q in v.TOP][::1]:
            w, b, r = (float(line(x, *q)) for q in (v.SIDE, v.EDGE, v.TOP)); a = np.radians([8, 20, 34, 48, 62, 76, 90]); half = [(w - .35, 1.35), (w, 1.9 if b > 2.3 else 1.6), (w, b)] + list(zip(w * np.cos(a) ** .8, b + (r - b) * np.sin(a) ** .8)); rows.append([(x - .012 * y * y * np.sign(x + 1), y, z) for y, z in half + [(-y, z) for y, z in half[-2::-1]]])
        shut = lambda r, x: [(x, y * .3, 1.5 + (z - 1.5) * .3) for _, y, z in r]; G = np.array([shut(rows[0], 9.5)] + rows + [shut(rows[-1], -10.05)]); N = smooth(G); N = N * np.sign(N[9, 9, 2]); piece = lambda i, j, a, b: [grid(G[i:j + 1, a:b + 1], N[i:j + 1, a:b + 1])]; n = len(G) - 1
        for a, b in ((0, 5), (13, 18)): v.add(piece(0, n, a, b), v.skin)
        for i, j in ((0, 6), (6, 12), (12, n)): v.add(piece(i, j, 5, 13), v.skin, fine=1.1)
        v.bumpers(); v.mudguards()
    def inside(v): v.hull([(8.6, 1.1), (8.6, 2.4), (3.4, 4.), (-7., 4.), (-9.3, 2.4), (-9.3, 1.1)], 1.9, rgb(24, 24, 25), w=0, fine=.25)
    def mudguards(v):
        R = v.tyre + .22
        for a, ahead, behind, high in ((v.axles[0], 3.95, 3.5, 3.05), (v.axles[1], 3.3, 3.35, 3.2)):
            for s in (1, -1):
                net = []
                for q in np.radians(np.linspace(-8, 188, 11)):
                    lip = V(a + R * np.cos(q), v.tyre * .97 + R * np.sin(q)); root = V(a + (ahead if np.cos(q) > 0 else behind) * np.sign(np.cos(q)) * abs(np.cos(q)) ** .8, v.tyre * .97 + high * np.sign(np.sin(q)) * abs(np.sin(q)) ** .8); row = [(lip[0], v.wide - .22, lip[1] - .02)]
                    for t in np.radians((0, 24, 46, 66, 82)): p = lip + (root - lip) * np.sin(t); y = max(float(v.wall(p[0], p[1])) - .08, 0); row.append((p[0], y + (v.wide - y) * np.cos(t) ** .75, p[1]))
                    p = lip + (root - lip) * 1.1; row.append((p[0], max(float(v.wall(p[0], p[1])) - .14, 0), p[1])); net.append(row)
                net = np.array(net) * (1, s, 1); N = smooth(net); v.add([grid(net, N * (np.sign(N[5, 2] @ (0, s, 1)) or 1))], v.fender)
            lens, seat = ((lambda c: (v.lacquer(c), c.lay(step(-.1, -.04, c.a), CHROME), c.lay(step(.58, .52, np.hypot(c.b, c.c)) * (c.a > .05), LAMP * .8), c.lay(step(.3, .2, np.hypot(c.b, c.c)) * (c.a > .2), V(1, 1, .97)), c.rough.fill(.35))), ((8.0, 3.2, 3.85), (('y', -26), ('z', 5)))) if a > 0 else ((lambda c: (v.lacquer(c), c.lay(step(-.1, -.06, c.a), CHROME), c.lay(step(.06, .1, c.a), REDLAMP), c.lay(step(-.1, -.16, c.c) * (c.a > .1), AMBER), c.rough.fill(.35))), ((-8.75, 3.35, 3.95), (('y', 24), ('z', 173))))
            r = .7 if a > 0 else .5; v.add(lathe([(-.7, r * .7), (0, r), (.14, r), (.26, r * .72), (.32, 0)], 10, .05), lens, [put(V(*seat[0]) * (1, s, 1), turned(*[(k, q if k == 'y' else q * s) for k, q in seat[1]])) for s in (1, -1)], fine=1.4)
        for s in (1, -1): v.hull([(3.2, 1.25), (3.2, 1.7), (-4.2, 1.7), (-4.2, 1.25)], (v.wide - 1.2, v.wide - .25) if s > 0 else (.25 - v.wide, 1.2 - v.wide), BLACK * 1.2, w=.08, fine=.5)
    def bumpers(v):
        """Rounded bars of chrome that go round the corners into the mudguards."""
        for x, s in ((9.95, 1), (-10.45, -1)):
            y = np.linspace(-1, 1, 9); mid = np.c_[x - s * (.35 * y ** 2 + .75 * np.abs(y) ** 6), y * 3.95, np.full(9, 2.35)]; a = np.radians(np.arange(0, 360, 60)); r = np.where(np.abs(y) > .99, .35, 1.)[:, None]; net = mid[:, None] + np.stack([np.cos(a) * .2 * r, 0 * a * r, np.sin(a) * .42 * r], -1); v.add(soft(net, True), lambda c: (c.lay(c.all, CHROME), c.lay(.5 * step(.2, -.5, c.N[:, 2]), BLACK), c.rough.fill(.4)), fine=.8)
            for y in (1.9, -1.9): v.box((x - s * .3 - .28, x - s * .3 + .28 + .1 * s), (y - .16, y + .16), (1.95, 2.95), CHROME * .95, w=.1, fine=.7)

    def fender(v, c): c.wing = True; v.lacquer(c); q = np.hypot(c.x - v.axles[0], c.z - v.tyre), np.hypot(c.x - v.axles[1], c.z - v.tyre); c.col = c.col * (1 - .3 * step(v.tyre + .36, v.tyre + .22, np.minimum(*q)))[:, None]
    def skin(v, c):
        """Paint, the gaps of doors and lids, and panes with round corners and a broad rim of paint."""
        v.lacquer(c); y, near = np.abs(c.y), lambda *d: -.16 * np.log(sum(np.exp(-np.clip(q, -6, 6) / .16) for q in d)); side = step(.3, .4, np.abs(c.N[:, 1])) > .5
        front = c.x > 4.2; v.joint(c, np.where(front | (c.x < -6.9), y - np.where(front, .74, .66) * line(c.x, *v.SIDE), 9), .5, .1); v.joint(c, np.where(y < .74 * line(c.x, *v.SIDE), c.x + .012 * c.y ** 2 - 4.1, 9), .5, .1); v.joint(c, np.where(y < .66 * line(c.x, *v.SIDE), c.x + 6.9, 9), .5, .1)
        c.col = c.col * (1 + .22 * np.exp(-(y / .16) ** 2) * front)[:, None]; c.lay((c.x < -6.3) * (c.x > -6.85) * step(.3, .22, np.abs(y * 2.2 % 1 - .5)) * (y < 1.9), BLACK)                # slots for its engine, which is behind
        for x in v.doors: v.joint(c, np.where((c.z > 1.7) & (c.z < 8.4) & side, c.x - x - .1 * np.maximum(c.z - 5.4, 0) * (x < 0), 9), .55, .09)
        c.lay(step(.42, .34, np.abs(c.x + 1.)) * step(.13, .08, np.abs(c.z - 4.9)) * side, CHROME)
        top = line(c.x, *v.EDGE) + (line(c.x, *v.TOP) - line(c.x, *v.EDGE)) * .74; z = c.z - 5.75; on = np.where(side & (c.x < 2.9) & (c.x > -6.4), 0, -9)
        v.pane(c, near(z, top - c.z, 1.95 - .72 * z - c.x, c.x + 1.6) + on, z / 2.4); v.pane(c, near(z, top - c.z, -2.2 - c.x, c.x + 5.6 - .22 * z - .25 * np.sin(z)) + on, z / 2.4)
        v.pane(c, near(c.z - 6.85, 8.35 - c.z + .05 * c.y ** 2 * 0, 2.5 - y + .1 * (8.3 - c.z)) + np.where((c.x > .6) & (c.N[:, 0] > .25), 0, -9), (c.z - 6.85) / 1.5, c.y / 2.6)
        v.pane(c, near(c.z - 7.15, 8.55 - c.z, 2.0 - y) + np.where((c.x < -4.5) & (c.N[:, 0] < -.2), 0, -9), (c.z - 7.15) / 1.4, c.y / 2.1)


# ---------------------------------------------------------------- paint of more than one colour, and what stands on a roof
RED, BLUE, TEAL, SILVER, WHITE, NIGHT, YELLOW, NAVY = rgb(202, 18, 18), rgb(58, 60, 158), rgb(88, 106, 112), rgb(172, 176, 180), rgb(216, 218, 216), rgb(44, 45, 48), rgb(204, 162, 42), rgb(44, 56, 92)
def over(c, *masks):
    """Colours, each laid over the ones before it: a colour, then (mask, colour)."""
    col = np.broadcast_to(masks[0], c.col.shape).copy()
    for m, k in masks[1:]: col = mix(col, k, np.clip(m, 0, 1))
    return col
def wall(c): return step(.5, .7, np.abs(c.N[:, 1]))
def chequer(u, w, size=.62): return ((np.floor(u / size) + np.floor(w / size)) % 2)[:, None] * rgb(128, 128, 124) + rgb(66, 66, 66)

def patrol(c, v):
    """Dark blue, with white doors and a white roof, and on both front doors a round gold badge with nothing on it."""
    g = v.gaps(); q = np.hypot(c.x - v.cowl + 2.3, c.z - 3.75) + 9 * (1 - wall(c)); return over(c, rgb(44, 88, 134), (step(v.high - 1., v.high - .7, c.z), WHITE), (wall(c) * band(g[-1], g[0], c.x, .04) * step(v.belt_at(c.x) + .2, v.belt_at(c.x), c.z), WHITE), (step(.84, .78, q), rgb(112, 82, 30)), (step(.68, .62, q), rgb(224, 176, 64)), (.6 * step(.34, .26, q), rgb(150, 112, 44)))
def cab(main, field, roof=None):
    """A taxi: fields of a second colour on bonnet, boot and doors, each with a chequered rim."""
    def paint(c, v):
        x, y = c.x - v.ahead(c.x, c.y), np.abs(c.y); e, flat, b = v.wide * .66, step(.55, .75, c.N[:, 2]), v.belt_at(c.x); deck = (band(v.cowl + .9, v.nose - 1.6, x, .05) + band(v.tail + 1.1, v.boot - .6, x, .05)) * flat; side = wall(c) * band(v.axles[1] + v.tyre + .9, v.axles[0] - v.tyre - .9, c.x, .05) * step(b + .05, b - .05, c.z); low = (v.sill + b) * .5 + .25
        return over(c, main, (step(v.high - 1., v.high - .7, c.z), main if roof is None else roof), (deck * step(e, e - .08, y), field), (deck * band(e, e + .62, y, .04), chequer(x, y - e)), (side, field), (side * band(low, low + 1.24, c.z, .04), chequer(c.x, c.z - low)))
    return paint
def striped(c, v): return over(c, SILVER, (step(.4, .6, c.N[:, 2]), WHITE), (step(.4, .6, c.N[:, 2]) * band(.5, 1.6, np.abs(c.y), .05), rgb(52, 104, 172)))
def racer(c, v): return over(c, NAVY, (step(v.high - .9, v.high - .6, c.z), SILVER))
PALE_TRIM = rgb(176, 180, 186)
def clad(c, v):
    """The off-road car: green, with a pale sill and bumpers, a pale edge round its roof and along both sides of its bonnet, and a light shoulder."""
    x, y = c.x - v.ahead(c.x, c.y), np.abs(c.y); up, b = step(.45, .75, c.N[:, 2]), v.belt_at(c.x); roof = 1. - np.hypot(np.maximum(1.1 - v.top + y, 0), np.maximum(1.1 - np.minimum(v.roof - x, x - v.rear), 0)); e = v.eave(x) * line(x, (v.cowl, .9), (v.nose, .56)) - y
    return over(c, rgb(84, 128, 126), (up, rgb(62, 106, 104)), (up * (c.z > v.high - 1) * band(-.02, .36, roof, .1), PALE_TRIM * 1.1), (up * (c.z < v.high - 2) * band(0, .3, e, .07) * band(v.cowl + 1.2, v.nose - 1.1, x, .1), PALE_TRIM * 1.12), (.6 * wall(c) * np.exp(-((c.z - b + .6) / .24) ** 2), PALE_TRIM), (wall(c) * step(v.sill + 1., v.sill + .9, c.z), PALE_TRIM * 1.25))
def patched(c, v):
    """Put together out of three cars: a grey bonnet, a blue-grey door, yellow front wings; and rust that eats the roof and the back unevenly, with primer where somebody began to mend it."""
    g, n = v.gaps(), lambda size, k, o=3: cloud(c.P, size, k, o); side, back = wall(c), step(3.5, -6., c.x); rust = n(.42, 21) + .1 * back + .06 * step(7., 9., c.z)
    bonnet = step(4.05, 4.15, c.x) * step(.78, .74, np.abs(c.y) / line(c.x, *v.SIDE)) * (c.N[:, 2] > .1); door = side * band(g[1], g[0], c.x, .04) * step(v.belt_at(c.x), v.belt_at(c.x) - .1, c.z); wing = 1. * getattr(c, 'wing', False) * (c.x > 1.)
    return over(c, rgb(196, 108, 40), (.5 * step(.5, .7, n(.2, 22)), rgb(168, 84, 36)), (.75 * step(.5, .72, rust + .12 * (n(1.6, 28) - .5)), rgb(120, 68, 38)), (.6 * step(.56, .7, n(.55, 23)) * back, rgb(162, 142, 122)), (bonnet, mix(rgb(118, 120, 122), rgb(146, 146, 142), step(.45, .6, n(.5, 24)))), (.6 * bonnet * step(.62, .7, n(.5, 25)), rgb(112, 66, 42)), (door, rgb(74, 86, 102)), (.7 * door * step(.6, .68, n(.6, 26)), rgb(104, 66, 46)), (wing, rgb(214, 168, 42)), (.6 * wing * step(.56, .72, n(.55, 27)), rgb(160, 94, 38)))
def streaks(c, v):
    """Where bonnet, roof and boot of a polished car shine: long along both shoulders, sharp towards the edge and soft towards the middle, and a fainter one nearer to the middle. Also what looks up, and how far a place lies below the belt line."""
    x, y = c.x - v.ahead(c.x, c.y), np.abs(c.y); edge = np.where((c.z > v.high - 1.1) & (x < v.cowl) & (x > v.boot), v.top, v.eave(x)); q = y / edge; thin = .8 + .5 * (cloud(c.P * (.22, 1, 1), .5, 90 + v.seed, 2) - .5)
    return step(.3, .8, c.N[:, 2]), v.belt_at(c.x) - c.z, (np.where(q > .72, np.exp(-((q - .74) / .1) ** 2), np.exp(-((q - .74) / .3) ** 2)) + .3 * np.exp(-((q - .2) / .1) ** 2) * (x > v.cowl)) * thin * (1 - .6 * v.pressed(c.P))
def polished(dark, gleam, much=.62, streak=0., lift=.3):
    """Black polished paint, which shows the sky as one long streak on bonnet and roof, and is nearly black where it goes down at the sides and on the boot. streak: how narrow it is; lift: how much of it lies on all that looks up."""
    def paint(c, v):
        up = step(.3, .8, c.N[:, 2]); x, y = c.x - v.ahead(c.x, c.y), c.y; soft_ = (1. + .5 * (cloud(c.P * (.4, .8, 1), .2, 90 + v.seed, 2) - .5)) * (1 - .55 * v.pressed(c.P))
        bonnet = np.exp(-((x - (v.nose + v.cowl) / 2) / (.5 * (v.nose - v.cowl))) ** 4) * np.exp(-np.abs(y / (much * v.wide)) ** 2.2); roof = np.exp(-((x - v.roof * .55 - v.rear * .45) / (.46 * (v.roof - v.rear))) ** 2) * np.exp(-np.abs(y / (much * 1.1 * v.top)) ** 2.2)
        k = np.exp(-((y - .16 * v.wide + .04 * (x - v.cowl)) / (streak * v.wide)) ** 2); bonnet, roof = bonnet * (.12 + .88 * k), roof * (.16 + .84 * k)
        b = v.belt_at(c.x); return over(c, dark, (lift * up * (.35 + .65 * (x > v.boot)), gleam * .6), (up * soft_ * (bonnet + roof), gleam), (.34 * (1 - up) * np.exp(-((c.z - b + .9) / .26) ** 2), gleam), (.16 * (1 - up) * np.exp(-((c.z - b + 2.1) / .4) ** 2), gleam))
    return paint
BLACKENED = polished(rgb(19, 20, 23), rgb(204, 210, 220), .7, .24, .1)
def silver(boot=.72):
    """Polished silver: pale metal all round, with the ground as a thin dark line along its sides, and the sky in long streaks along both shoulders. boot: how bright its boot is."""
    def paint(c, v):
        up, t, shine = streaks(c, v); x = c.x - v.ahead(c.x, c.y); back = up * step(v.boot + .1, v.boot - .2, x); low = np.clip(t / 3.6, 0, 1)[:, None]
        return over(c, rgb(206, 210, 216) * (1.1 - .24 * low), (.7 * (1 - up) * np.exp(-((t - .55) / .24) ** 2), WHITE * 1.1), (.72 * (1 - up) * np.exp(-((t - 1.02) / .12) ** 2), rgb(66, 69, 76)), (.34 * (1 - up) * np.exp(-((t - 2.25) / .3) ** 2), rgb(88, 92, 100)), (up, rgb(114, 118, 126)), (up * shine, rgb(250, 251, 252)), (.55 * up * step(v.cowl + 1.8, v.cowl + .7, x) * step(v.cowl + .2, v.cowl + .5, x), rgb(78, 82, 90)), (back, rgb(205, 209, 214) * boot), (.7 * back * shine, WHITE * 1.1))
    return paint
def midnight(c, v):
    """The classic sports car: nearly black, a pale shine on the roof, and a light edge along the tops of its wings and over its hips."""
    up, t, shine = streaks(c, v); x, y = c.x - v.ahead(c.x, c.y), np.abs(c.y); roof = (c.z > v.high - 1.) * up; wing = (1 - roof) * up * np.exp(-((y - v.eave(x) * .84) / .22) ** 2)
    return over(c, rgb(38, 42, 48), (.3 * up, rgb(92, 98, 106)), (.85 * roof * (.55 + .45 * shine), rgb(178, 184, 192)), (.5 * wing, rgb(196, 204, 214)), (.42 * (1 - up) * np.exp(-((t - .6) / .24) ** 2), rgb(182, 190, 200)), (.2 * (1 - up) * np.exp(-((t - 1.9) / .3) ** 2), rgb(150, 158, 168)))
STATELY = polished(rgb(19, 21, 26), rgb(200, 206, 218), .75, .34, .2)
def old(c, v):
    """The sheikh's: black and polished as the other state cars, over a pale lower band, with a pale swept bow on its boot."""
    bow = step(.3, .8, c.N[:, 2]) * step(v.boot, v.boot - .3, c.x) * band(-.3, .3 - .5 * (c.y / 2.6) ** 2, c.x - v.tail - 2.3 + .17 * c.y ** 2, .07) * step(2.7, 2.5, np.abs(c.y))
    return over(c, STATELY(c, v), (.8 * bow, rgb(190, 194, 200)), (step(3.95, 3.83, c.z), rgb(184, 186, 190) * (1 + .3 * step(v.sill + .7, v.sill, c.z))[:, None]))
def dairy(c, v):
    """The van of a dairy: a yellow ring round a blue sky and a white hill."""
    x, z = c.x + 3.2, c.z - 6.4; q = np.hypot(x, z); return over(c, rgb(206, 200, 188), (wall(c) * step(3.1, 3., q), rgb(226, 190, 40)), (wall(c) * step(2., 1.9, q), rgb(70, 134, 188)), (wall(c) * step(2., 1.9, q) * step(.05, -.05, z + .3 + .05 * x * x), rgb(206, 204, 196)))
def banded(c, v): return over(c, rgb(216, 214, 206), (wall(c) * band(4.4, 5.9, c.z, .08), rgb(100, 122, 160)), (wall(c) * band(6.1, 6.4, c.z, .05), rgb(100, 122, 160)))

def sign(x, half, high, deep=.55):
    """The sign on a taxi: a pale box with a dark foot, without a word."""
    def put_on(v): v.hull([(x - deep, v.high - .1), (x + deep, v.high - .1), (x + deep * .55, v.high + high), (x - deep * .55, v.high + high)], half, lambda c: (c.lay(c.all, rgb(236, 226, 178)), c.lay(step(v.high + .3, v.high + .22, c.z) + step(half - .22, half - .15, np.abs(c.y)), BLACK)), w=.09)
    return put_on
def beacon(x, half):
    """The bar of the police across the roof: red on its left, where the game's own red light shines, orange in the middle, blue on its right."""
    def lens(c):
        k = c.b / half; c.lay(c.all, BLACK)
        for a, b, col in ((.3, .97, rgb(206, 32, 26)), (-.24, .24, rgb(232, 158, 40)), (-.97, -.3, rgb(40, 92, 214))): on = band(a, b, k, .02); c.lay(on, col); c.lay(.45 * on * step(.5, .9, c.N[:, 2]) * band(.15, .3, np.abs(c.b) % .8, .05), mix(col, V(1, 1, 1), .6))
        c.rough[:] = .25; c.lies -= 1
    def put_on(v): v.box((x - .55, x + .55), (-half, half), (v.high + .12, v.high + 1.), lens, w=.16, top=.1); v.box((x - .3, x + .3), (-half * .7, half * .7), (v.high - .15, v.high + .2), BLACK, w=.05, fine=.5)
    return put_on
def bulge(v):
    """What one knows the classic sports car by: a long bulge down the middle of the bonnet, round at its front end, with a bright line along both its sides; and large round lamps set back into the wings."""
    deck = lambda x, y: float(v.belt_at(x)) + .06 + (float(v.ridge(x)) - float(v.belt_at(x)) - .06) * (1 - (y / v.wide) ** 2); at = lambda x, y: x + float(v.ahead(np.array([x]), np.array([y]))[0])
    net = np.array([[(at(x, y * w), y * w, deck(x, y * w) + h * r) for y, h in ((1., -.06), (.8, .14), *(((0, .3),) if v.over else ((.45, .26), (0, .3), (-.45, .26))), (-.8, .14), (-1., -.06))] for x, w, r in ((v.cowl + .7, 1.5, 1), *(() if v.over else ((v.cowl + 2.6, 1.42, 1),)), (v.nose - 3.4, 1.3, 1), (v.nose - 2.5, 1.14, .9), (v.nose - 2.0, .86, .5), (v.nose - 1.8, .5, 0))]); N = smooth(net)
    def skin(c): v.lacquer(c, 1.1); w = line(c.x - v.ahead(c.x, c.y), (v.cowl, 1.5), (v.nose - 3.4, 1.3), (v.nose - 2.5, 1.12), (v.nose - 2., .8), (v.nose - 1.8, .1)); c.lay(.9 * np.exp(-((np.abs(c.y) - w * .68) / .17) ** 2), rgb(208, 216, 224)); c.lay(.35 * np.exp(-(c.y / .4) ** 2), rgb(120, 128, 138)); v.crushed(c)
    v.add([facing(grid(net, N * np.sign(N[2, len(net[0]) // 2, 2])))], skin, fine=1.4)
    def eye(c): q, front = np.hypot(c.b, c.c), step(-.06, 0, c.a); v.lacquer(c); c.lay(front, CHROME); c.lay(front * step(.66, .6, q), LAMP * .86); c.lay(front * step(.36, .26, np.hypot(c.b + .1, c.c - .1)), V(1, 1, .97)); c.col = c.col * (1 - .4 * front * np.exp(-((q - .63) / .07) ** 2))[:, None]; c.rough[:] = .4; c.lies -= front
    v.add(lathe([(-1.6, .5), (0, .8), (.12, 0)], 8, .03) if 'f' in v.over else lathe([(-3.6, .1), (-2.4, .5), (-1., .76), (-.1, .82), (0, .8), (.04, .68), (0, .6), (.16, .34), (.2, 0)], 10 if v.over else 12, .03), eye, [put((v.nose + .36, s * v.wide * .76, v.ends[0] - .42), turned(('y', -7), ('z', 3 * s))) for s in (1, -1)], fine=1.5)
def rod(v):
    """A nose in three parts: a long snout with a tall round grille between two blocks with large lamps; and a dark scoop that stands up from the bonnet with its mouth open."""
    arch = lambda x, w, top, low, lean=0.: [(x + lean * (top - z) / (top - low), y, z) for y, z in [(w * np.sign(np.cos(a)) * abs(np.cos(a)) ** .7, low + (top - low) * (.45 + .55 * np.sin(a) ** .8)) for a in np.radians(np.linspace(0, 180, 9))]]
    ring = lambda *q: np.array([(arch(*q)[0][0] + q[4] * .45, q[1] * .92, q[3])] + arch(*q) + [(arch(*q)[0][0] + q[4] * .45, -q[1] * .92, q[3])])
    rows = np.array([ring(x, w, top, low, lean) for x, w, top, low, lean in ((1.2, 1.9, 4.7, 2.6, 0.), (3.4, 1.8, 4.86, 2.2, 0.), (6.2, 1.55, 4.72, 1.5, .1), (8.2, 1.36, 4.5, 1.2, .4), (9.45, 1.24, 4.2, 1.15, .75))]); N = smooth(rows); N = N * np.sign(N[2, 5, 2]); v.add([grid(rows, N)], lambda c: v.lacquer(c, 1.04))
    front = lambda w, top, low, x: ring(x, w, top, low, .75); mid = V(9.7, 0, 2.7); mouth = np.array([front(1.24, 4.2, 1.15, 9.45), front(1.2, 4.14, 1.2, 9.56), front(1.02, 3.96, 1.34, 9.56), front(.96, 3.9, 1.4, 9.36)] + [[mid] * 11]); mouth = np.concatenate([mouth, mouth[:, :1]], 1); 
    def grille(c):
        d = np.minimum(1. - np.abs(c.y), np.where(c.z > 2.7, 1.3 - np.hypot(c.y * 1.25, c.z - 2.7), c.z - 1.3)); c.lay(c.all, CHROME); on = step(.0, .08, d); c.lay(on, BLACK * .7); c.lay(on * step(.3, .36, np.abs((c.y * 2.6) % 1 - .5)), CHROME * .8); c.lay(on * step(.42, .46, np.abs((c.z * 2.) % 1 - .5)), CHROME * .55); c.rough[:] = .4; c.lies -= 1
    v.add([grid(mouth, np.broadcast_to(unit(V(1, 0, .45)), mouth.shape).copy())], grille, fine=1.5)
    def block(c):
        v.lacquer(c); f = step(.45, .6, c.N[:, 0]); y = np.abs(c.y); d = np.hypot(y - 2.8, (c.z - 3.18) * 1.06); c.lay(f * step(.92, .84, d), CHROME); c.lay(f * step(.76, .7, d), LAMP); c.lay(f * step(.4, .3, d), V(1, 1, .97)); c.col = c.col * (1 - .35 * f * np.exp(-((d - .6) / .09) ** 2))[:, None]; c.lay(f * step(.14, .08, np.abs(c.z - 2.02)) * step(.95, .88, np.abs(y - 2.8)), AMBER); c.rough = np.where(f * (d < .8) > .5, .35, c.rough)
    for s in (1, -1): v.add(kit.solid([np.array([(7., 1.72 * s, z0), (8.85 - .25 * k, 1.72 * s, z0), (8.2 - .25 * k, 3.72 * s, z0), (7., 3.9 * s, z0)][::s]) for z0, k in ((1.3, 0), (4.12, 1))], .16), block, fine=1.3)
    v.hull([(5.3, 4.5), (4.75, 5.55), (2.2, 5.3), (1.5, 4.5)], 1.05, lambda c: (c.lay(c.all, rgb(36, 37, 41)), c.lay(.3 * step(.6, .9, c.N[:, 2]) * step(.35, .3, np.abs(np.abs(c.y) - .5)), rgb(92, 96, 104)), c.lay(step(.5, .6, c.N[:, 0]), CHROME * .85), c.lay(step(.5, .6, c.N[:, 0]) * step(.9, .84, np.abs(c.y)) * step(5.42, 5.36, c.z), rgb(5, 5, 6)), c.rough.fill(.6)), w=.12, fine=1.3)
def lightbar(v):
    """The bar on the roof of the black van: a red half, a dark middle and a blue-green half. The game's own lamps blink over it."""
    def lens(c): c.lay(c.all, rgb(20, 20, 23)); c.lay(step(-.72, -.78, c.y), rgb(150, 34, 26)); c.lay(step(.5, .56, c.y), rgb(44, 142, 150)); k = .5 + .5 * np.sin(c.y * 9); c.col = c.col * (.86 + .2 * k * (np.abs(c.y) > .7))[:, None]; c.rough[:] = .4; c.lies -= 1; c.bare = c.all
    v.box((3.83, 4.65), (-3.38, 3.1), (v.high - .05, v.high + .3), lens, w=.06, fine=1.3)          # a little smaller than the game's lamps, which then show over it
def skylight(v): v.box((-6.2, -4.9), (-2.6, 2.6), (v.high - .1, v.high + .05), lambda c: (c.lay(c.all, rgb(22, 24, 28)), c.rough.fill(.2)), w=.04)

def aged(v):
    """Two exhausts under its stern; the right one is a part of its own in the game's."""
    pipe = lambda c: (c.lay(c.all, CHROME * .9), c.lay(step(.28, .24, np.hypot(c.b, c.c)) * (c.a > 2.7), BLACK * .3), c.rough.fill(.4))
    v.round([(0, .38), (3.1, .38), (3.1, .26), (2.8, 0)], along((-13.8, 3.3, 2.1), (-16.9, 3.3, 2.1)), pipe, 8, w=.04); v.on('OBJECT01'); v.round([(0, .38), (3.1, .38), (3.1, .26), (2.8, 0)], along((-13.8, -3.3, 2.1), (-16.9, -3.3, 2.1)), pipe, 8, w=.04); v.on('CHASSIS')

def scooter():
    """A scooter of a town in the east: a shield before the knees, a board for the feet, a wide seat. Its rider is the game's."""
    v = Thing(size=256, side=.86, deep=.36, rim=.2, dusty=.16); v.on('CHASSIS'); WINE, PALE, TIRE = rgb(122, 40, 58), rgb(186, 182, 178), TYRE
    wine = lambda c: (c.lay(c.all, WINE), c.lay(.25 * step(.5, .9, c.N[:, 2]), SKY), c.rough.fill(.4)); ring = lambda q, x: [(x, np.sign(np.cos(t)) * abs(np.cos(t)) ** .7 * q[1], q[0] + np.sign(np.sin(t)) * abs(np.sin(t)) ** .7 * q[2]) for t in np.radians(np.arange(0, 360, 36))]
    def loaf(rows, paint, **k): v.add(soft(np.array([ring(q, x) for x, *q in rows]), True), paint, **k)
    tyre = lambda c: (c.lay(c.all, TIRE), c.lay(step(.98, .92, np.hypot(c.b, c.c)) * (np.abs(c.a) > .2), CHROME * .7), c.lay(step(.4, .35, np.hypot(c.b, c.c)) * (np.abs(c.a) > .2), BLACK))
    v.add(lathe([(-.42, 0), (-.42, 1.), (-.44, 1.3), (-.2, 1.48), (.2, 1.48), (.44, 1.3), (.42, 1.), (.42, 0)], 12, 0.), tyre, [put((x, 0, 1.46), LEFT) for x in (3.35, -3.9)])
    loaf([(-.85, 3.3, .1, .2), (-.95, 3.4, .6, 1.3), (-1.7, 3.5, .95, 1.6), (-3.2, 3.8, 1.08, 1.35), (-4.5, 4.05, .95, .95), (-5.2, 4.2, .6, .5), (-5.35, 4.2, .1, .1)], wine)
    loaf([(-.7, 5.1, .1, .1), (-.85, 5.15, .7, .38), (-2., 5.2, .92, .42), (-3.2, 5.3, .98, .46), (-4.3, 5.5, .8, .42), (-4.7, 5.55, .1, .1)], lambda c: (c.lay(c.all, PALE), c.lay(step(5.05, 4.95, c.z), BLACK), c.rough.fill(.8)))
    v.box((-1.6, 2.1), (-1., 1.), (1.65, 2.05), lambda c: (c.lay(c.all, PALE * .9), c.lay(step(.3, .4, np.abs(c.y / .5 % 1 - .5)) * (c.N[:, 2] > .8), PALE * .6)), w=.1)
    shield = np.array([[(x - .38 * (y / w) ** 2, y, z) for y in np.linspace(-w, w, 7)] for x, z, w in ((2.35, 1.7, .9), (2.5, 2.8, 1.15), (2.2, 4.4, 1.25), (1.85, 5.7, 1.1), (1.65, 6.6, .7))]); N = smooth(shield); N = N * np.sign(N[2, 3, 0]); v.add([grid(shield, N)], lambda c: (wine(c), c.lay(step(.12, .06, np.abs(np.abs(c.y) - .75)) * band(2.6, 5.4, c.z, .1), PALE))); v.add([grid(shield - (.16, 0, 0), -N)], PALE * .8)
    guard = np.array([[(3.35 + r * np.cos(t), y, 1.46 + r * np.sin(t)) for y, r in ((-.62, 1.5), (-.5, 1.72), (0, 1.8), (.5, 1.72), (.62, 1.5))] for t in np.radians(np.linspace(-5, 165, 7))]); N = smooth(guard); v.add([grid(guard, N * np.sign(N[3, 2, 2]))], wine)
    v.tube([(2.2, 0, 2.6), (1.35, 0, 7.5)], .26, BLACK, 6); v.add(lathe([(-.5, .2), (-.2, .62), (.35, .66), (.45, .52), (.5, 0)], 10, .05), lambda c: (wine(c), c.lay(step(.36, .4, c.a), LAMP)), put((1.75, 0, 6.95)))
    v.tube([(.75, -2., 7.55), (1.3, -1., 7.75), (1.35, 0, 7.6), (1.3, 1., 7.75), (.75, 2., 7.55)], .15, lambda c: (c.lay(c.all, CHROME * .8), c.lay(step(1.05, 1.15, np.abs(c.y)), BLACK)), 6)
    v.box((-5.5, -5.2), (-.45, .45), (3.7, 4.15), lambda c: (c.lay(c.all, REDLAMP), c.rough.fill(.25)), w=.08); v.tube([(-2.6, -.95, 1.5), (-4.9, -1.05, 1.7)], .3, CHROME * .7, 6); return v

# ---------------------------------------------------------------- the cars, one line for each
def luxury(part, paint, **k): return dict(dict(flat=.86, part=part, paint=paint, glassy='brown', tails=('ell', .5, 1.12, .2, .95), lamps=('pair', .44, .97, .22, .92), nose=11.2, tail=-11.2, wide=5.6, gloss=.2, cowl=4.5, roof=1.4, rear=-5.4, boot=-9., high=8.3, belt=(5.6, 5.9), ends=(4.7, 5.4), axles=(7.8, -7.2), pillars=(-1.9,), bumper=None), **k)
def taxi(part, paint, **k): return dict(dict(part=part, paint=paint, lamps=('box', .44, 1.1, .2, .9), tails=('box', .5, 1.1, .25, .9), glassy='green', nose=13.2, tail=-13., wide=5.4, cowl=4.5, roof=1.4, rear=-5.7, boot=-8.6, high=8.1, belt=(5.4, 5.6), ends=(4.7, 5.2), axles=(8.7, -7.8), pillars=(-2.,), trim=None, rims='steel', bumper=BLACK), **k)
def van(part, paint, **k): return dict(part=part, paint=paint, nose=10.4, tail=-11.5, wide=4.6, cowl=6.2, roof=4.9, rear=-11.2, boot=-11.44, high=12.7, belt=(6.9, 7.), ends=(5.9, 7.), axles=(7.4, -7.5), tyre=2., glassy='green', top=4.5, shoulder=.12, ribs=2.1, crown=.2, bow=.35, lip=.5, glass=2.9, pillars=(2.6,), doors=(5.6, 2.3, -10.9), panes=False, trim=None, rims='steel', lamps=('round', .6, .95, .3, .8), tails=('box', .78, 1.1, .0, .22), **k)
def bug(paint, **k): return dict(body=Round, part='BUG', paint=paint, tint=.3, nose=9.35, tail=-9.95, wide=4.3, cowl=3.3, roof=.9, rear=-4.6, boot=-9.5, high=9.3, belt=(5.5, 5.5), ends=(3., 2.5), axles=(5.3, -6.3), tyre=1.9, wings=True, pillars=(-1.9,), doors=(2.75, -1.9), lamps=None, tails=None, rims='disc', plate=False, trim=None, **k)
def stretched(part, paint, nose, tail, wide, cowl, roof, rear, boot, high, axles, pillars, **k): return dict(part=part, paint=paint, nose=nose, tail=tail, wide=wide, cowl=cowl, roof=roof, rear=rear, boot=boot, high=high, belt=(5.8, 6.2), ends=(4.8, 5.9), axles=axles, pillars=pillars, doors=(cowl - .5, pillars[0], pillars[-1], boot + 2.), trim=CHROME, gloss=.14, snow=.1, grille=(.34, .05, 1., CHROME), lamps=('box', .46, 1.1, .3, .85), tails=('ell', .5, 1.1, .3, .95), glassy='brown', **k)

CARS = {
    'cvcmpcar': dict(lamps=('band', .62, 1.1, .1, .62), tails=('strip', .48, 1.1, .3, .85), grille=(.4, .3, .8, None), tint=.6, glassy='green', trim=rgb(128, 130, 130), bumper=rgb(66, 66, 68), part='OBJECT01', paint=rgb(206, 208, 206), nose=10.9, tail=-10.9, wide=4.2, cowl=5., roof=.8, rear=-7.4, boot=-10.8, high=7.1, belt=(4.9, 5.1), ends=(4.2, 4.9), axles=(7.1, -7.6), tyre=1.8, pillars=(-3.4,), rims='steel', bright=0.9),
    'cvsedan01': dict(gloss=.25, tint=.35, bow=1.4, rake=.35, lamps=('slant', .4, 1.12, .08, 1.), tails=('wing', .4, 1.12, .2, .95), shatters='fb', flat=.89, grille=(.3, .3, .85, BLACK), lines=((9.2, 4.95),), part='CVSEDAN01', paint=WHITE, nose=11.5, tail=-11.3, wide=4.9, cowl=6.3, roof=2.2, rear=-5., boot=-8.6, high=8., belt=(5.3, 5.5), ends=(4.15, 5.1), axles=(8.8, -7.6), pillars=(-1.3,), bumper=None, trim=rgb(150, 150, 150), bright=0.81),
    'cvbmw': luxury('BOX01', RED, bright=0.86), 'cvbmw2': luxury('BOX01', BLUE, bright=.86, at=-.9), 'cvbmw3': luxury('BOX01', TEAL, bright=0.91), 'cvbmw4': luxury('BOX01', silver(.62), gloss=.05, bright=.94),
    'cvcamaro': dict(beaten=1.2, tint=.85, glassy='green', part='OBJECT01', paint=rgb(190, 112, 70), nose=11.9, tail=-11.9, wide=5.2, cowl=4.4, roof=.2, rear=-3.6, boot=-9.8, high=7.2, belt=(4.9, 5.1), ends=(3.9, 4.9), axles=(7.5, -7.1), pillars=(-3.3,), doors=(3.9, -3.), lamps=('deep', .42, .93, .08, .86), tails=('bar', .4, 1.08, .2, .88), grille=(.34, .2, .7, BLACK), shatters='fb', bumper=None, trim=None, top=3.9, bright=1.02),
    'cvsptcar01': dict(part='CVSPTCAR01', glassy='brown', tint=.25, paint=midnight, nose=10., tail=-10.3, wide=4.6, cowl=2.3, roof=-.5, rear=-5.2, boot=-9.6, high=7., belt=(4.9, 5.1), lines=((-6.6, 5.3),), ends=(4., 4.5), axles=(7.4, -6.6), pinch=(.91, .8), chin=(2.1, 2.5), bumps=(2.72, 3.02), lip=.16, bow=1.2, pillars=(-3.7,), swing=.3, frames=CHROME * .92, doors=(1.8, -3.4), lamps=None, tails=('pairs', .3, .86, .2, .78), grille=(.52, .02, .66, BLACK * .5), plate=False, bumper=CHROME, beaten=1.32, trim=None, top=3.3, gloss=.05, extra=bulge, bright=1.04, snow=.2),
    'cvsptcar02': dict(part='CVSPTCAR02', paint=racer, nose=7.6, tail=-9.5, wide=3.95, cowl=.4, roof=-1.6, rear=-5.2, boot=-8.9, high=6.8, belt=(4.6, 4.8), ends=(4., 4.5), axles=(4.9, -6.), tyre=1.8, pillars=(-4.6,), doors=(-.2, -4.3), grille=(0, 0, 0, None), lamps=None, tails=('drops', .68, .92, .1, .95), bumper=None, lip=0., rake=.05, bow=.1, plate=False, trim=None, top=2.8, extra=rod, bright=1.02),
    'cvsuv01': dict(beaten=.87, tint=.35, glassy='brown', part='CVSUV01', paint=clad, nose=11.3, tail=-11.35, wide=4.5, cowl=5.2, roof=2.2, rear=-10.1, boot=-11.45, high=10., belt=(6.5, 6.6), ends=(5.8, 6.5), axles=(8., -7.1), tyre=2.3, sill=2.35, chin=(2.6, 2.7), bumps=(2.9, 4.1), pillars=(-2.4, -5.6), post=.46, tilt=-.34, doors=(4.7, -2.6), top=3.7, flares=PALE_TRIM * 1.15, bumper=PALE_TRIM * .9, lamps=('slant', .6, 1.07, .25, .98), tails=('tall', .84, 1.08, .02, .98), grille=(.5, .25, .9, BLACK * .7), bar=CHROME, trim=None, flat=.9, bright=.92, snow=.18),
    'cvasncar1': dict(lamps=('slant', .42, 1.14, .3, .95), tails=('tall', .76, 1.1, .1, .95), grille=(.3, .4, .9, BLACK), glassy='green', part='BOX02', paint=striped, nose=11.4, tail=-11.4, wide=4.8, cowl=5.3, roof=2.3, rear=-9., boot=-11., high=8.4, belt=(5.2, 5.5), ends=(4.4, 5.4), axles=(7.4, -6.9), pillars=(-1.6, -5.9), bumper=None, bright=0.94),
    'cvasncar2': dict(part='BOX02', paint=rgb(214, 70, 46), nose=11.2, tail=-11.2, wide=3.95, cowl=3.7, roof=.7, rear=-5.6, boot=-11., high=7.9, belt=(5., 5.3), ends=(3.5, 5.), axles=(6.8, -7.4), pillars=(-4.3,), doors=(3.1, -4.), lamps=('lids', .42, .86, .1, .42), tails=('pairs', .36, .9, .2, .85), grille=(.4, .05, .5, BLACK * .7), bumper=None, trim=None, top=2.9, bright=1.02),
    'cvbug1': bug(rgb(218, 188, 34), bright=.94), 'cvbug2': bug(patched, bright=.92), 'cvbug3': bug(rgb(12, 138, 196), bright=.93),
    'cvswatch01': dict(tint=.1, glassy='brown', part='CVSWATCH01', paint=rgb(206, 210, 216), nose=5.65, tail=-6.05, wide=4.95, cowl=4.3, roof=1.6, rear=-5.3, boot=-5.75, high=8.5, belt=(5., 5.1), lines=((5.1, 4.5),), arch=((-.3, 8.72), (-3.5, 8.7)), dome=.45, ends=(3.75, 5.), bow=1.15, pinch=(.9, .97), chin=(1.8, 1.9), axles=(3.3, -3.95), tyre=1.75, pillars=(-.3,), post=.2, tilt=.04, swing=.34, wrapped=True, doors=(3.7, -.1), lamps=('slant', .32, 1.16, -.2, 1.), tails=('drops', .76, .96, .05, .95), grille=(.34, .1, .75, BLACK), trim=None, bumper=None, lip=.15, rake=.35, bright=.81),
    'cvpolicecar': dict(lamps=('slant', .46, 1.12, .15, 1.), tails=('wing', .44, 1.12, .25, .95), grille=(.34, .25, .95, BLACK), shatters='f', flat=.84, tint=.3, part='CXPOLICECAR003', paint=patrol, nose=11.9, tail=-11.9, wide=4.85, cowl=6., roof=2.8, rear=-5.5, boot=-9.6, high=8., belt=(5.3, 5.5), ends=(4.5, 5.1), axles=(8.4, -8.2), pillars=(-1.5,), bumper=None, trim=None, extra=beacon(.1, 3.1), bright=0.83),
    'cvtaxi01': taxi('TAXICAB', cab(YELLOW, rgb(206, 206, 198), rgb(214, 214, 206)), extra=sign(.3, 1.1, .75, .45), beaten=1.13, bright=0.8), 'cvtaxi02': taxi('TAXI YELLOW', cab(YELLOW, rgb(176, 174, 168)), extra=sign(-1.4, 2.4, 1.5), bright=0.79), 'cvtaxi03g': taxi('CVTAXI03G', cab(rgb(46, 148, 52), rgb(196, 196, 188)), extra=sign(-1.4, 2.4, 1.5), bright=.88),
    'cvtaxi04r': taxi('CVTAXI04R', cab(rgb(190, 40, 40), rgb(196, 196, 188)), extra=sign(-1.4, 2.4, 1.5), bright=.88), 'cvtaxi05': taxi('TAXI YELLOW', cab(YELLOW, rgb(44, 44, 46)), extra=sign(-1.4, 2.4, 1.5), bright=0.86),
    'cveurovan1': van('CBEUROVAN1', dairy, bright=0.82), 'cveurovan2': van('CBEUROVAN1', banded, bright=.92), 'cveurovan3': van('BOX01', rgb(44, 42, 50), extra=lightbar, bright=0.74, snow=.35),
    'cvlimo1': stretched('BOX01', BLACKENED, 20.6, -20., 5.6, 13.4, 10.1, -14., -17., 9., (16.6, -15.2), (7., 2.4, -2.2, -6.8, -11.), bright=.76), 'cvlimo2': stretched('BOX01', silver(1.), 18.2, -19., 5.4, 12., 8.7, -11.6, -14.6, 8.3, (15., -14.5), (6.2, 2.4, -1.6, -5.6, -9.2), bumper=None, bright=.85),
    'cvlimo3': stretched('BOX01', BLACKENED, 17.9, -17.9, 5.3, 10.6, 7.9, -11., -14.4, 8.9, (13.2, -12.7), (4.6, .2, -4.2, -8.2), wheel_names=('WHEELS04', 'WHEELS01', 'WHEELS03', 'WHEELS02'), extra=skylight, bright=.68),
    'cvshklimo': dict(part='CHASSIS', paint=old, nose=15.8, tail=-16.2, wide=4.75, cowl=7., roof=3.4, rear=-7.9, boot=-11., high=9.3, belt=(6.3, 6.5), ends=(6., 6.2), axles=(10.9, -8.5), tyre=2.1, pillars=(-1.9,), doors=(6.3, -1.7, -8.6), bow=.3, lip=.5, rake=.08, bumper=rgb(206, 208, 214), trim=None, gloss=.14, snow=.06, film=.04, dusty=.05, sweep=.8, bumps=(1.7, 3.7), glassy='black', rims='pale', grille=(.4, .08, .9, CHROME), lamps=('round', .48, .98, .3, .85, 2), tails=('box', .5, 1.1, .1, .35), wheel_names=('TIRE01', 'TIRE02', 'TIRE04', 'TIRE03'), extra=aged, tuck=-.1, deep=.72, bright=.8),
}
OVER = 'cvbmw cvbmw2 cvbmw3 cvbmw4 cvcamaro cvcmpcar cvpolicecar cvsedan01 cvsptcar01 cvsuv01 cvtaxi01'.split()          # those over which a tank can drive
def built(name, **more):
    """A car of the list, with what is different about it."""
    k = {**CARS[name], 'seed': zlib.crc32(name.encode()) % 997, **more}; return k.pop('body', Car)(**k)
ALL = {name + end: (lambda name=name, over=over, more=dict(over=over, at=0.) if over else {}: built(name, **more, **(dict(part=f'{name}_D{"12"["fb".index(over)]}'.upper()) if len(over) == 1 else {}))) for name in CARS for end, over in (('', ''), ('_d1', 'f'), ('_d2', 'b'), ('_d', 'fb')) if not end or name in OVER}
ALL |= {
    'cvasncar1_d': lambda: built('cvasncar1', hit=True, part='CHASSIS', fires=((10.2, -1.4, 4.6, 3.), (5.4, 4.2, 5.4, 1.9), (-4.5, -1.6, 8.3, 1.7), (-8.5, 4.5, 4., 1.5))), 'cvasncar2_d': lambda: built('cvasncar2', hit=True, fires=((10.2, 1.6, 4.3, 2.1), (4.8, -3.2, 5.3, 1.8), (-2.2, 1.4, 7.9, 1.4), (-8., -3.6, 4., 1.6))),
    'cvlimo3_d': lambda: built('cvlimo3', hit=True, fires=((16.6, -3., 4.6, 3.8), (-6.7, 1.9, 8.6, 3.), (3., 5.2, 4., 2.2))), 'cvshklimo_d': lambda: built('cvshklimo', hit=True, fires=((14.6, 1.3, 6., 3.4), (-2.7, -.2, 9.2, 3.), (-16, -3.6, 3.5, 2.4), (2., -4.7, 4., 2.))),
    'cvlimo3_d1': lambda: built('cvlimo3', burnt=True, extra=None, pit=(-3., .4, 3.4, 2.4), sink=1.2, high=8., lost=(('WHEELS01', 12.1, -7.4, .75, 88), ('WHEELS01', -13.2, 6.6, 1.25, 74))),
    'cvshklimo_d1': lambda: built('cvshklimo', burnt=True, bright=.88, pit=(-2.6, .2, 2.7, 2.2), sink=.6, lost=(('TIRE05', 10.9, -4.3, 2.2, 14), ('TIRE03', -8.4, 4.3, 2.2, 24), ('TIRE04', -8.5, -4.6, 2.2, 8))),
    'cvsctr_skn': scooter}
