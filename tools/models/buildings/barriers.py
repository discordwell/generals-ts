# The walls of America and China, and the trap of the demolition general. Each is as high and as thick as the one people know, so that one sees at once whose it is and what one can see or shoot through.
#   usa_post, usa_wall: blunt blocks of boarded concrete that lean in on all sides; between them a low kerb and three ropes of steel in the army's colour. One looks through.
#   china_post, china_wall: rough brown masonry up to the cap. The post has a pointed roof of tiles, its eaves in the army's colour; the wall is a walk between two parapets, its floor in the army's colour.
#   trap: one large old drum with a plain dark lid, hung round with bundles of red charges with gaps between them, small timers on its side.
# Each wall also as _damaged and _ruin. What is hit stands nearly as high as before, for a wall is a wall until it is gone; and it stays solid: it leans and sags, and in the breach lies broken stone.
from buildings.barracks_usa import box
from buildings.china_parts import *
from buildings.defense_china_parts import rough, scorched as burnt
from buildings.patriot_parts import torn
from buildings.broken_stone import Wound, chipped, gravel, mass, nearest, raw, spots

KINDS = {'usa_post': 'absecwallx', 'usa_wall': 'absecwally', 'china_post': 'nbwall02x', 'china_wall': 'nbwall02y'}
END = {'': ('whole', ''), '_damaged': ('damaged', 'd'), '_ruin': ('ruin', 'e')}
STATES = {k + e: (k, form) for k in KINDS for e, (form, _) in END.items()} | {'trap': ('trap', 'whole')}
REPLACES = {k + e: [(f'{m}_{d}{n}').rstrip('_') for n in (('', 's') if k.startswith('china') else ('',))] for k, m in KINDS.items() for e, (_, d) in END.items()} | {'trap': ['exhidebombd']}
CAST, KERB, MASON, COPING, ZINC, CHARGE, DRUM = rgb(190, 182, 160), rgb(150, 142, 122), rgb(170, 138, 92), rgb(168, 162, 146), rgb(128, 132, 130), rgb(176, 30, 24), rgb(122, 126, 128)
PALE_TILE = rgb(214, 206, 180)
ring = lambda r, n, a=0.: [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + a)]
square = lambda r, cut=0.: [(r - cut, -r), (r, cut - r), (r, r - cut), (r - cut, r), (cut - r, r), (-r, r - cut), (-r, cut - r), (cut - r, -r)] if cut else box(-r, r, -r, r)

def boarded(base=CAST, pitch=1.1, top=None):
    """Concrete with the marks of the boards between which it was cast, upright, each a little another tone; rain and dust on it"""
    def paint(c): q = np.floor(c.t / pitch); c.lay(c.all, base, .9); c.col = c.col * (.9 + .2 * men.noise(np.c_[q, q * 0, q * 0] * 1., 1.7, 5))[:, None]; joints(c, (pitch, c.t, 0), dark=.2, wide=.12); blotch(c, 1.08, .84, .2, 4); top and streaks(c, top, .5, rgb(92, 84, 68), 5., 6); c.lay(.35 * step(2.2, -.6, c.z + 2 * (cloud(c.P, .5, 7, 2) - .5)) * (c.N[:, 2] < .8), rgb(108, 94, 72))
    return paint
def rope(c):
    """Steel rope in the army's colour, its strands seen near by; round as it is, it takes the light from above"""
    army(c); c.col = c.col * (1.08 - .09 * step(.5, .9, ridges(c.a * .9 + np.arctan2(c.c, c.b) * .32, 1.6)))[:, None]; c.lies -= .8
def masonry(c):
    """Rough brown blocks in uneven courses, no two as long or as high, dark gaps between them, up to the cap"""
    wild = lambda n, k: cloud(c.P, n, k, 2) - .5; s = c.s / 1.42 + .5 * wild(.35, 11); row = np.floor(s); long = 1.9 + 1.5 * chance(row, seed=4); t = c.t / long + 7 * chance(row, seed=6) + .3 * wild(.45, 12); cell = np.floor(t); tone, kind = chance(cell, row, seed=5), chance(cell, row, seed=8)
    near = np.minimum(np.minimum(t - cell, cell + 1 - t) * long, np.minimum(s - row, row + 1 - s) * 1.42) + .2 * wild(1.4, 5); c.lay(c.all, mix(MASON * .66, MASON * 1.24, tone), .92); c.col = mix(c.col, rgb(138, 128, 108), .55 * (kind > .76)); c.col = mix(c.col, rgb(112, 80, 50), .5 * (kind < .2))
    c.col = c.col * (.84 + .5 * (cloud(c.P, 1.1, 7, 3)) - .12 + .16 * np.clip((s - row - .5) * 2, -1, 1) * (np.abs(c.N[:, 2]) < .7))[:, None]; c.lay(.85 * step(.2, .04, near), rgb(52, 42, 30)); c.col = c.col * (1 - .3 * step(.5, .15, near))[:, None]; c.col = c.col * (1.03 - .2 * step(3, -1, c.z))[:, None]; c.lay(.25 * step(.56, .74, cloud(c.P, .16, 9, 2)), rgb(96, 86, 66))
def coping(c): concrete(COPING, None)(c); joints(c, (3.34, c.x, 1.67), dark=.5, wide=.16); blotch(c, 1.12, .8, .3, 8); c.lies += .5 * step(.42, .5, cloud(c.P, .3, 4, 3))
def charred(c): planks(rgb(62, 50, 40), .8)(c); c.lies -= .7

# ---------------------------------------------------------------- America
ROPES = (3.2, 5.55, 7.9)
def usa_post(b, form):
    lean = {'whole': np.eye(4), 'damaged': put((0, .2, 0), turned(('x', -5), ('y', 3))), 'ruin': put((.3, .5, -.2), turned(('x', -11), ('y', 7)))}[form]; b.on('body', lean=lean); levels = ((-2, 3.3), (9.25, 1.75), (9.7, 1.4)); cast = boarded(top=9.3)
    if not b.hurt: b.add(solid([np.c_[np.array(square(r, r * .17)), np.full(8, z)] for z, r in levels], .14), cast, fine=1.3)
    else:
        wounds = [Wound((1.5, -1.3, 9.3), 2.5, 1.9, (.8, -.7, 1))] + ([Wound((-2, -2.6, 4.2), 2.1, .9, (-.6, -1, .1), 6)] if form == 'ruin' else [])
        chipped(b, [np.c_[np.array(square(r, r * .17)), np.full(8, z)] for z, r in levels], cast, wounds, broken=lambda c, far: raw(c, far, CAST * .66), fine=1.3); b.bent([(.8, -.4, 7.7), (1.3, -1.1, 7.5)], 2, 2.2)
    for i in range(4):                                                   # the eyes that hold the ropes, on all four sides, since a wall may begin on any
        for z in ROPES[:3 if not b.hurt else 2]: b.round([(0, .62), (.22, .62), (.34, .4), (.34, .24), (.7, .2)], put(turn=about('z', 90 * i)) @ put((3.02 - .137 * (z + 2), 0, z)), lambda c: (metal(ZINC)(c), c.lay(step(.5, .42, np.hypot(c.b, c.c)) * (c.a < .36), DARK)), 8, w=.06, fine=.8)
    b.on('body')
    if b.hurt: b.chunks((2.2, -2.6, 0), 2.6, 7 if form == 'damaged' else 14, (.5, 1.5), boarded(), high=.4, seed=3)
def torn_rope(b, points, break_):
    """A rope that has snapped: it runs straight from where it is held, kinks sharply and hangs, black where it broke"""
    def burnt_(c): rope(c); k = step(2.4, .5, np.linalg.norm(c.P - V(*break_), axis=1)); c.lay(k, SOOT); c.team = c.team * (1 - k)
    P = [V(*p) for p in points]; path = [P[0]]
    for a, m, e in zip(P, P[1:], P[2:]): path += [m - unit(m - a) * .22, m + unit(e - m) * .22]
    b.tube(path + [P[-1]], .27, burnt_, 6, fine=1.)
def usa_wall(b, form):
    block = lambda x0, x1, a=0., e=0., M=np.eye(4): b.bar((x0, 0, 0), (x1, 0, 0), [(-1.3, -2), (1.1, -2), (1.0, 1.15), (.7, 1.5), (-.95, 1.5), (-1.22, 1.15)], kerb, w=.1, at=M, fine=1.3)
    def kerb(c): boarded(KERB, 1.3)(c); joints(c, (5, c.x, 0), dark=.5, wide=.14)
    line = lambda z, sag=.08: b.tube([(-10, 0, z), (-4, 0, z - .8 * sag), (1, 0, z - sag), (10, 0, z)], .37, rope, 8, fine=1.2)
    if form == 'whole': block(-10, 10); [line(z) for z in ROPES]; b.box((-.16, .16), (-.42, .42), (1.4, 8.5), metal(ZINC), w=.08); return
    gap = (1.2, 5.6) if form == 'damaged' else (-3.4, 5.8); b.bar((gap[0] - 1, 0, 0), (gap[1] + 1, 0, 0), [(-1.1, -2), (.9, -2), (.8, .2), (-.9, .3)], rgb(104, 94, 76), w=.1); first = len(b.pieces); block(-10, gap[0] + 1.2); block(gap[1] - .6, 10); torn(b, first, [(gap[0] + 1.2, 0, 1.3, 1.5), (gap[1] - .6, .2, 1.4, 1.3)], .7); mid = sum(gap) / 2
    b.bar((-1.5, 0, 0), (1.5, 0, 0), [(-1.1, -.9), (.9, -.9), (.8, .9), (-.9, .9)], kerb, w=.12, at=put((mid - .3, .7, .8), turned(('x', 24), ('y', 17), ('z', 21)))); b.chunks((mid, .4, .1), (3.4, 2.4), 9 if form == 'damaged' else 18, (.5, 1.5), boarded(KERB), high=.7, seed=6); b.bent([(gap[0] + .5, 0, .9), (gap[1], .1, .9)], 2, 1.8)
    # What is left of the ropes is still taut; where one has snapped only short ends are left at the stay in the middle, no two alike, each with a sharp kink. Nothing hangs where two pieces of wall meet: there is nothing there that could hold it
    def stay(x, lean): M = put((x, 0, 1.3), turned(('y', lean))); b.box((-.16, .16), (-.42, .42), (-.4, 7.2), metal(ZINC * .8), w=.08, at=[M]); return lambda z: V(*(M @ (0, 0, z - 1.3, 1))[:3])
    if form == 'damaged': line(ROPES[0], .15); line(ROPES[1], .35); P = stay(0, -5)(ROPES[2]); torn_rope(b, [P, P + (3.6, .1, -.6), P + (3.8, .4, -3.3)], P + (3.8, .4, -3.3)); torn_rope(b, [P, P + (-.7, -.1, -.1), P + (-.9, -.2, -.9)], P + (-.9, -.2, -.9))
    else: line(ROPES[0], .5); P = stay(-5.2, 13)(ROPES[1]); torn_rope(b, [P, P + (2.7, -.1, -.5), P + (3., -.4, -2.3)], P + (3., -.4, -2.3))

# ---------------------------------------------------------------- China
def leaning(to, tip, top=14.6):
    """How a post leans: its top moved by `to` and tipped by `tip` (ahead, to the left: how far it comes down there on each unit), its foot where it was. Out: f(places), and the same for what sits on the top, as a matrix"""
    def give(P): t = np.clip(P[:, 2] / top, 0, 1.2)[:, None] ** 1.3; return P + np.c_[t * to[0], t * to[1], -t * (P[:, :1] * tip[0] + P[:, 1:2] * tip[1])]
    return give, put((*to, 0)) @ put((0, 0, top)) @ put(turn=turned(('y', math.degrees(math.atan(tip[0]))), ('x', -math.degrees(math.atan(tip[1]))))) @ put((0, 0, -top))
def eaves(c): army(c); c.lay(.3 * step(.3, .08, c.edge), PALE_TILE); c.lies -= .3
EAVES = [(6.3, 13.9), (7.05, 14.35), (7.05, 14.75), (4.55, 15.95), (4.3, 13.9)]
def eave(b, side, a=-1., e=1., at=None, seed=1):
    """The eaves on one side of the post, from corner to corner (-1 to 1), or a piece of them, broken off where it ends"""
    g = np.random.default_rng(seed + side); end = lambda t: [(r, r * t + (0 if abs(t) == 1 else g.uniform(-.7, .7)), z) for r, z in EAVES]; b.add(solid([end(a), end(e)], .14), eaves, (np.eye(4) if at is None else at) @ put(turn=about('z', 90 * side)), fine=1.2)
def china_post(b, form):
    R = 6.; to, tip = {'whole': ((0, 0), (0, 0)), 'damaged': ((.5, -.5), (.075, -.07)), 'ruin': ((1.1, -1.2), (.15, -.15))}[form]; give, T = leaning(to, tip)
    wounds = {'whole': [], 'damaged': [Wound((6, -6, 6.6), 5.2, 3.2, (1, -1, .1))], 'ruin': [Wound((6, -6, 10.4), 6.6, 5.2, (1, -1, .25)), Wound((-6, -5, 3.4), 3.6, 1.6, (-.3, -1, 0))]}[form]
    if not b.hurt: b.stack(square(R), [(-2, 0), (14.6, .25)], masonry, fine=1.3); b.stack(square(R + .35), [(-2, 0), (1.1, 0), (1.5, .35)], masonry, w=.2)
    else:
        t = [spots(-R, R, [q * s for w in wounds for q, on in ((w.at[1 - i % 2], w.out[i % 2] * (1, 1, -1, -1)[i] > .2),) if on for s in ((1, 1, -1, -1)[i],)]) for i in range(4)]; line = np.concatenate([np.c_[np.full(len(u) - 1, R), u[:-1]] @ about('z', 90 * i)[:2, :2].T for i, u in enumerate(t)]); line = np.r_[line, line[:1]]; z = spots(-2, 14.6, [w.at[2] for w in wounds]); mass(b, [[(*(p * (1 - .002 * max(h, 0))), h) for p in line] for h in z], masonry, wounds, give, fine=1.2)
        top = np.array([(x, y) for x, y in line[:-1]]); q = give(np.c_[top * .97, np.full(len(top), 14.6)]); [q.__isub__(w.out * (w.deep * step(1., .45, w.far(np.c_[top, np.full(len(top), 14.6)])))[:, None]) for w in wounds]; b.add([face(q, V(0, 0, 1.))], gravel)
    b.on('body', lean=T); b.stack(square(6.1 if not b.hurt else 5.6), [(13.5, .1), (13.6, 0), (14.4, 0)], lacquer(RED * .82), w=.12) if form != 'ruin' else None
    if form != 'ruin': b.stack(square(7.05), [(14.3, .35), (14.35, 0), (14.75, 0), (15.95, 2.5)], eaves, w=.16, fine=1.2)
    else: eave(b, 0, -.28, 1); eave(b, 1); eave(b, 2); eave(b, 3, -1, .24)
    def roof_(c): side = np.abs(c.a) > np.abs(c.b); c.t, c.s = np.where(side, c.b, c.a), np.maximum(np.abs(c.a), np.abs(c.b)) * 1.35; tiled(ROOF * 1.05, 1.5)(c); c.lies += .95 * step(.47, .55, cloud(c.P, .24, 9, 3) + .1 * step(16, 19.5, c.z)) - .1
    def burst(c, far):
        """A hole in the roof: the tiles are gone, below lie black rafters and what has fallen"""
        k = step(1.04, .9, far + .12 * np.sign(np.sin(c.t * 2 * np.pi / 1.5))); c.lay(k, rgb(44, 37, 32)); c.lay(.8 * k * step(.34, .2, np.abs((c.t + 60) % 2.2 - 1.1)) * step(.5, .8, far), rgb(88, 66, 46)); c.lay(.5 * step(1.5, 1., far) * (1 - k), SOOT); c.lies -= 1.2 * k; c.edge = np.where(k > .2, 9., c.edge)
    dents = {'whole': [], 'damaged': [Wound((2.4, -3.3, 17), 2.9, 1.7, (0, 0, 1), 5)], 'ruin': [Wound((1.2, -2.2, 17), 4.4, 5.4, (0, 0, 1), 5), Wound((5.2, -5.2, 16), 4.2, 4.6, (.3, -.3, 1), 6)]}[form]
    slope = [(15.85, 4.75), (16.5, 4.2), (17.6, 3.05), (19., 1.55), (20.2, .3)]
    for i in range(4):
        rows = np.array(slope) if not dents else np.stack([np.interp(np.linspace(0, 1, 8), np.linspace(0, 1, 5), np.array(slope)[:, k]) for k in (0, 1)], 1); s = np.linspace(-1, 1, 3 if not dents else 10); net = np.array([[(r, r * t, h) for t in s] for h, r in rows]); turn = about('z', 90 * i); mass(b, net @ turn.T, roof_, dents, inner=(0, 0, 0), broken=burst, fine=1.3)
        if not dents: b.tube([turn @ V(r, r, h + .1) for h, r in slope], .3, metal(ROOF * .8), 6, fine=.7)
        else: P = np.array([turn @ V(r, r, h + .1) for h, r in rows]); P = P[nearest(dents, P) > 1.]; len(P) > 1 and b.tube(P, .3, metal(ROOF * .8), 6, fine=.7)
    if form != 'ruin': b.round([(0, .55), (.3, .75), (.55, .5), (.9, .2)], put((0, 0, 20), UP), metal(COPING), 8, w=.06, fine=.6)
    if form == 'damaged': b.bar((.6, -1.6, 16.5), (4.3, -4.9, 15.2), [(-.35, -.35), (.35, -.35), (.35, .35), (-.35, .35)], charred, w=.08)
    if form == 'ruin':
        for a, e in (((-4, -1, 16.2), (3.2, -3.4, 13.6)), ((-1, 4.2, 16.4), (2.2, -4.4, 12.6)), ((3.9, 2.6, 15.6), (.2, -3.2, 13.2))): b.bar(a, e, [(-.38, -.38), (.38, -.38), (.38, .38), (-.38, .38)], charred, w=.08)
    b.on('body')
    if form == 'damaged': b.heap((5.8, -6.2, -.5), 3.8, 2., gravel, 5, n=11); debris(b, (6., -6.4, .1), 4.4, 20, (1., 2.5), masonry, high=1.9, seed=4)
    if form == 'ruin': b.heap((5.4, -6., -.5), 5.4, 3.9, gravel, 5, n=12); debris(b, (5.4, -6., .2), 5.9, 38, (1.1, 3.), masonry, high=3.9, seed=4); eave(b, 0, -.9, -.3, put((-1.2, -10.4, .9), turned(('y', -38), ('x', 8), ('z', 64))) @ put((-5.8, 3.6, -14.9))); debris(b, (-6.4, -7.4, 0), 2.4, 7, (.8, 1.9), masonry, high=.6, seed=8)

def china_wall(b, form):
    E = 5.; down, at = {'whole': (0, 0), 'damaged': (2.7, .7), 'ruin': (5.2, .5)}[form]; LOW = 1.
    def sag(x): u = np.abs(x - at) / (E + np.sign(x - at) * -at + 1e-6); return down * np.clip(1 - u, 0, 1) ** .9
    def give(P): return P - np.c_[0 * P[:, :2], sag(P[:, 0]) * np.clip((P[:, 2] - LOW) / (11.4 - LOW), 0, 1.1)]
    def bent(paint):
        """The courses hang down as the wall does"""
        def skin(c): s = sag(c.x); c.s = c.s + s * np.clip((c.z - LOW) / np.maximum(11.4 - LOW - s, 1), 0, 1); paint(c)
        return skin
    side = [(5.35, -2), (3.9, 11.6)]; body = [(-5.35, -2), (5.35, -2), (3.9, 11.6), (-3.9, 11.6)]
    wounds = {'whole': [], 'damaged': [Wound((.9, -4.7, 6.2), 3.3, 1.5, (0, -1, .1))], 'ruin': [Wound((.5, -4.9, 4.6), 4.4, 2., (0, -1, .1)), Wound((-.4, 4.9, 4.2), 3.6, 1.6, (0, 1, .1))]}[form]
    if not b.hurt: b.bar((-E, 0, 0), (E, 0, 0), body, masonry, w=.06, fine=1.3)
    else:
        u = spots(-E, E, [w.at[0] for w in wounds], keep=(at,)); z = spots(-2, 11.6, [w.at[2] for w in wounds]); wide = lambda h: 5.35 - 1.45 * (h + 2) / 13.6
        for s in (-1, 1): mass(b, [[(x, s * wide(h), h) for x in u] for h in z], bent(masonry), wounds, give, inner=(0, 0, 4), fine=1.2)
        for s in (-1, 1): b.add([face(np.array([(s * E, y, h) for y, h in body]), V(s, 0, 0.))], masonry)
    def walk(c): army(c); c.lay(.22 * step(.55, .75, cloud(c.P, .4, 6, 3)), rgb(86, 74, 54)); joints(c, (5, c.x, 0), dark=.3, wide=.12); c.lies -= .35
    def dusty(c): walk(c); k = step(*((1.9, .7) if form == 'damaged' else (2.1, 1.)), np.abs(c.x - at) + 1.4 * (cloud(c.P, .7, 6, 2) - .5)) * (.5 if form == 'damaged' else .8); c.lay(k, rgb(96, 82, 62)); c.team = c.team * (1 - k)
    if not b.hurt: b.add([panel(put((0, 0, 11.75)), box(-E, E, -1.9, 1.9))], walk, fine=1.3)
    else: mass(b, [[(x, y, 11.6) for x in u] for y in (-3.9, 3.9)], gravel, (), give, inner=(0, 0, 0)); mass(b, [[(x, y, 11.75) for x in u] for y in (-1.95, 1.95)], dusty, (), give, inner=(0, 0, 0), fine=1.3)
    stones = [(-E, -1.67), (-1.67, 1.67), (1.67, E)]; gone = {'damaged': ((-1, 1),), 'ruin': ((-1, 1), (1, 1), (-1, 2))}.get(form, ())
    for s in (1, -1):
        for i, (a, e) in enumerate(stones if b.hurt else [(-E, E)]):
            if (s, i) not in gone: za, ze = 11.6 - sag(np.array([a, e])); b.bar((a, s * 2.95, za), (e, s * 2.95, ze), [(-1.1, -.3), (1.1, -.3), (1.1, .5), (.85, .8), (-.85, .8), (-1.1, .5)], coping, w=.06 if not b.hurt else .12, fine=1.2)
    stone = lambda x, y, h, *t: b.bar((-1.55, 0, 0), (1.55, 0, 0), [(-1.1, -.5), (1.1, -.5), (1.1, .3), (.85, .6), (-.85, .6), (-1.1, .3)], coping, w=.12, at=put((x, y, h + .35), turned(*t)), fine=1.2)
    if form == 'damaged': stone(2.6, -7.2, .5, ('x', 14), ('z', 24)); b.heap((1, -5., -.5), (3.8, 2.9), 1.7, gravel, 5, n=10); debris(b, (1., -5.4, .1), (4.1, 3.1), 17, (1., 2.4), masonry, high=1.6, seed=4); debris(b, (.7, -.6, 11.75 - down), (1.9, 2.4), 6, (.9, 1.8), masonry, high=.4, seed=9)
    if form == 'ruin':
        stone(-3., -7.4, .5, ('x', 12), ('z', -31)); stone(2.4, 7.2, .6, ('x', -18), ('z', 12)); stone(.4, -1.6, 7.6, ('y', 12), ('z', 62), ('x', 15))
        for s, hi in ((-1, 2.9), (1, 2.2)): b.heap((.5, s * 4.6, -.5), (4.5, 4.), hi, gravel, 5 + s, n=12); debris(b, (.5, s * 5., .1), (4.5, 3.9), 26 if s < 0 else 14, (1., 2.8), masonry, high=hi, seed=4 + s)
        debris(b, (.5, 0, 11.75 - down), (2.6, 3.4), 11, (1., 2.3), masonry, high=.8, seed=9)

# ---------------------------------------------------------------- the trap
def trap(b, form):
    R = 4.3; lid = metal(rgb(104, 106, 104), rust=.35)
    def drum(c):
        """Old zinc: dents, rust from below and under the rolled hoops, two belts of the army's colour; its lid plain dark steel"""
        h = c.P[:, 2]; metal(DRUM, rust=.5)(c); c.lay(.6 * step(2.6, .2, h + 2.4 * (cloud(c.P, .5, 4, 3) - .5)), RUST * .9); [c.lay(.55 * band(z - .9, z - .2, h, .25) * step(.42, .6, cloud(c.P, .7, 5, 2)), RUST) for z in (4.2, 9.)]; side = np.abs(c.N[:, 2]) < .7; m = side * np.maximum(band(8.95, 10.05, h, .06), band(4.1, 5.35, h, .06)); col, team = c.col.copy(), c.team.copy(); army(c); c.col, c.team = mix(col, c.col, m), team * (1 - m) + c.team * m
        q = np.hypot(c.x, c.y); top = (c.N[:, 2] > .8) * (q < R - .35); c.lay(top, rgb(98, 100, 99), .5); c.col = c.col * (1 - top * (.34 * step(.45, .7, cloud(c.P, .55, 8, 3)) - .12 * np.exp(-((q - 2.9) / .16) ** 2) + .3 * np.exp(-((q - 3.15) / .14) ** 2) + .35 * step(R - .9, R - .35, q)))[:, None]; c.lay(.3 * top * step(.58, .7, cloud(c.P, .8, 12, 2)), RUST); [c.lay(.5 * top * step(1, .2, np.hypot(c.x - x, c.y - y) / r), DARK) for x, y, r in ((1.5, -.9, 1.), (-1.2, .9, .8), (-.3, -2.2, .7))]
    b.round([(0, R - .1), (.25, R + .1), (.5, R), (4.5, R), (4.8, R + .16), (5.1, R), (10.1, R), (10.3, R + .14), (10.55, R + .1), (10.6, R - .1), (10.55, R - .3), (10.15, R - .42), (10.15, 0)], put((0, 0, 0), UP), drum, 22, w=.05, fine=1.1)
    b.round([(0, .62), (.22, .62), (.3, .5), (.3, 0)], put((-2., 1.3, 10.1), UP), lid, 8, w=.05)
    def stick(c): end = c.LN[:, 2] > .6; c.lay(c.all, CHARGE, .6); c.col = c.col * (.92 + .2 * step(.1, .5, c.LN @ V(1., 0, 0)))[:, None]; c.lay(.85 * end, rgb(142, 104, 82)); c.lay(.8 * end * step(.17, .1, np.hypot(c.a, c.b)), DARK); c.lay(.45 * step(.5, 0, c.c), DARK)
    wide, long, n = .45, 3.1, 5; each = 11.4; sticks, straps = [], []
    for z, turn in ((.75, -90), (5.5, -45)):                             # two rows of four bundles, the upper one over the gaps of the lower: between them one sees the drum
        for i in range(4):
            at = turn + 90 * i
            for k in range(n): t = math.radians(at + (k - (n - 1) / 2) * each); sticks.append(put(((R + wide * .86) * math.cos(t), (R + wide * .86) * math.sin(t), z + .1 * ((k * 7 + i * 3) % 3 - 1)), turned(('z', math.degrees(t)))))
            straps.append((at, z))
    half = np.array([(math.cos(t), math.sin(t), 0) for t in np.radians(np.linspace(-112, 112, 6))]); b.share([grid(np.array([half * wide, half * wide + (0, 0, long)]), np.array([half, half])), face(np.array([(math.cos(t) * wide, math.sin(t) * wide, long) for t in np.radians(np.arange(7) * 360 / 7)]), V(0, 0, 1.))], stick, sticks, fine=.9)      # one sees only their outer side
    arc = np.radians(np.linspace(-30, 30, 7)); ring_ = lambda r, h: [(r * math.cos(t), r * math.sin(t), h) for t in arc]; b.share([grid(np.array([ring_(R + 2 * wide, 0), ring_(R + 2 * wide, .6)]), np.array([[(math.cos(t), math.sin(t), 0) for t in arc]] * 2))], rgb(132, 112, 70), [put((0, 0, z + 1.2), turned(('z', at))) for at, z in straps], fine=.8)
    # Small timers on its side, over the gaps of the upper row, each with a dull dial and two lamps, and a dark wire down to the charges
    def box_(c):
        front = c.LN[:, 0] > .8; metal(rgb(138, 136, 124))(c); q, a = np.hypot(c.b + .32, c.c), np.arctan2(c.c, c.b + .32); c.lay(front * step(.55, .5, q), rgb(58, 56, 50)); c.lay(front * step(.46, .42, q), rgb(176, 170, 148)); c.lay(front * (q < .4) * (np.abs(c.c - .2 * (c.b + .32)) < .07) * (c.b > -.4), DARK); c.lay(front * (q < .34) * (np.abs(c.b + .32) < .06) * (c.c > 0), DARK)
        for h in (.26, -.26): k = front * step(.19, .13, np.hypot(c.b - .58, c.c - h)); c.lay(k, rgb(176, 34, 26)); c.glow = c.glow + rgb(255, 50, 36) * (.35 * k)[:, None]
        c.lies -= .8
    for t in (-90, 0, 90, 180): b.box((R - .1, R + .42), (-1.02, 1.02), (8.72, 10.02), box_, at=[put(turn=about('z', t))], w=.08, fine=2.2)
    for t, s in ((-90, 1), (-90, -1), (0, -1), (180, 1)): u = lambda q, r, h: (r * math.cos(math.radians(q)), r * math.sin(math.radians(q)), h); b.tube([u(t + 9 * s, R + .3, 8.9), u(t + 11 * s, R + .4, 8.), u(t + 20 * s, R + .5, 8.1), u(t + 28 * s, R + .65, 8.5)], .12, rgb(44, 42, 38), 4, fine=.5)

ROOM = {'usa_wall': (box(-9.9, 9.9, -.9, .7), (-1, 1.3)), 'china_post': (square(5.6), (-1, 14)), 'china_wall': (box(-4.9, 4.9, -3.7, 3.7), (-1, 12)), 'trap': (ring(4.2, 12), (-1, 10.4))}
def make(state='usa_wall'):
    kind, form = STATES[state]; b = Building(concrete(CAST, None), form, pages=1)
    if form != 'whole': b.quality = (80, 70); b.soot = {'usa_post': [(2, 1.6, 8, 3.2), (0, 2, 1, 2.4)], 'usa_wall': [(3, .4, 1.6, 3.6), (-4, -1, 1.5, 2)], 'china_post': [(5, -5, 11, 6), (-5, 1, 12, 4.4)], 'china_wall': [(1.2, -4.6, 8, 4.), (0, 4.6, 8, 3.2)]}[kind]
    if form == 'ruin': b.soot = [(x, y, z, r * 1.3) for x, y, z, r in b.soot]
    globals()[kind](b, form); form != 'whole' and burnt(b)
    if kind == 'usa_post': b.cast.append(solid([np.c_[np.array(square(r)), np.full(4, z)] for z, r in ((-1, 2.8), (8.8, 1.4))], 0))
    elif form == 'whole' or kind == 'usa_wall': b.casts(*ROOM[kind]); kind == 'china_post' and b.cast.append(solid([np.c_[np.array(square(r)), np.full(4, z)] for z, r in ((14.3, 6.8), (15.8, 4.5), (20, .3))], 0)); kind == 'usa_wall' and form == 'whole' and [b.casts(box(-9.9, 9.9, -.14, .14), (z - .14, z + .14)) for z in ROPES]
    return b
