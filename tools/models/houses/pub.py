# The pub of the German maps (cbgpub02): a broad low house, field stone below and half-timber above, a zigzag of beams under the eaves, a dark carved front with an arched gate on each side, and a red roof that is cut off level, with gravel, chimneys and flues on it.
from houses.german_parts import *

S, W, U = (8., 28.2, -18.4, 18.4), (-20., 8., -20., 20.), (-20., 29.7, -20., 20.)                # the stone half, the carved half, the floor above
DEEP, FIELD, GATE = rgb(62, 45, 37), rgb(160, 162, 172), (-11.2, 7.4)     # its wood, its stone; where the gate stands and how wide it is
WOUNDS = {
    'whole': {}, 'damaged': dict(walls=[(29.7, 20, 5.5, 13)], L=[(-3, 27, 6.2, 3.6), (22, 26, 3.4, 2.6)], R=[(3, 27.5, 5.4, 3.2)], A=[(-8, 26.5, 4.4, 3)], sag=[(-21.7, 0), (-6, 1.6), (6, 2.6), (21.2, 0)], deck=[(5, -2, 4.)], burnt=[(-2, 16, 27, 10), (2, -15, 28, 10), (28, -7, 26, 8), (5, -2, 34, 10), (29, 17, 18, 8), (-20, 5, 14, 8)])}

def holes(lost=0.):
    g = np.random.default_rng(3); glass = casement(3.3, 5., 2, 3); small = casement(2.9, 3.2, 2, 2); dead = lambda w, h, q: burnt_out(w, h) if g.uniform() < lost else q; way = lambda q, s, u: {0: u - q[0], 1: u - q[2], 2: q[1] - u, 3: q[3] - u}[s]
    above = [hole(s, way(U, s, x), 3.3, 14.7, 5., dead(3.3, 5., glass), .45) for s in (0, 2) for x in (-17., -10.6, -2., 4.6, 13.6, 25.)] + [hole(1, way(U, 1, y), 3.3, 14.7, 5., dead(3.3, 5., glass), .45) for y in (15., 5., -5., -15.)] + [hole(3, way(U, 3, y), 3.3, 14.7, 5., dead(3.3, 5., glass), .45) for y in (13., 0., -13.)]
    stone = [hole(s, way(S, s, 17.8), 2.9, 6., 3.2, dead(2.9, 3.2, small), .8) for s in (0, 2)] + [hole(1, way(S, 1, y), 2.9, 6., 3.2, dead(2.9, 3.2, small), .8) for y in (11.5, 0., -11.7)]
    return above, stone, [hole(s, way(W, s, GATE[0]), GATE[1], 4.4, 8.6, gate, 1.4, arch=3.4) for s in (0, 2)]
def gate(c, u, v): a = np.abs(u - GATE[1] / 2); c.lay(c.all, rgb(112, 56, 36), .6); c.col = c.col * (1 - .5 * np.exp(-(a / .14) ** 2) - .3 * step(.3, .15, np.abs(a - 1.8)) + .12 * step(.5, .8, np.abs(a - 1.8)))[:, None]; c.lay(step(5.9, 6.2, v), rgb(40, 38, 42)); c.lay(step(.3, .15, np.abs(v - 6.)), DEEP)

def zigzag(long, lo=18., hi=21., n=None):
    n = n or max(3, round(long / 6.2)); p = np.linspace(0, long, 2 * n + 1); return [(a, lo if i % 2 == 0 else hi, e, hi if i % 2 == 0 else lo, .36) for i, (a, e) in enumerate(zip(p, p[1:]))]
def upper_wall(above):
    way = {}
    for q in above: way.setdefault(q.side, []).append((q.at, q.wide, (q.low + q.high) / 2, q.high - q.low))
    P = flatly(box(*U)); long = [np.linalg.norm(P[(i + 1) % 4] - P[i]) for i in range(4)]; frames = framed(sides_of(box(*U), {i: framing(long[i], (11.2, 18.), way.get(i, []), w=.5) + [(0, 21.1, long[i], 21.1, .45)] + zigzag(long[i]) for i in range(4)}), stucco(rgb(255, 246, 234), seed=6), DEEP)
    def paint(c):
        frames(c)
        if not reveal(c): dark = (np.abs(c.LN[:, 1]) > .9) * (c.a < 8) * (c.c < 17.7); k = .75 + .45 * ridges(c.a, 1.55); c.lay(dark * .92, DEEP * .95); c.col = c.col * (1 + dark * (k - 1) * .6)[:, None]
    return paint
def carved(c):
    """As deep as an arcade: nearly black between pale posts of stone, one on each side of the gate and a row of them beside it"""
    c.lay(c.all, rgb(40, 32, 30), .9); c.col = c.col * (.80 + .36 * ridges(c.a if np.abs(c.LN[:, 1]).mean() > .5 else c.b, 1.55))[:, None]
    if reveal(c): return
    side = np.abs(c.LN[:, 1]) > .9; field = side * (np.abs(((c.a + 4.4) % 4.1) - 2.05) < .8 - .12 * (np.floor((c.c - .3) / 1.55) % 2)) * (((c.a > -5.6) * (c.a < 7.)) + (c.a < -17.6)) * band(.3, 9.4, c.c); c.lay(field * 1., rgb(214, 205, 196)); c.col = c.col * (1 - .55 * field * np.exp(-((np.abs((c.c - .3 + .775) % 1.55 - .775)) / .2) ** 2))[:, None]; c.col = c.col * (1 - .45 * side * (1 - field) * step(4., 9.5, c.c))[:, None]; back = c.LN[:, 0] < -.9; rough = fieldstone(FIELD, 2.3, spread=.50, joint=rgb(224, 218, 208)); keep = c.col.copy(); rough(c, c.b, c.c); c.col = mix(keep, c.col, back * 1.); arch = np.abs(np.hypot(c.a - GATE[0], np.maximum(c.c - 5.3, 0)) - 4.3); c.lay(side * step(.75, .55, arch) * (np.abs(c.a - GATE[0]) < 5), rgb(222, 212, 200)); c.lay(side * band(9.6, 10.6, c.c, .1), DEEP * .8)
def gravel(c):
    c.lay(c.all, rgb(94, 87, 81), .95); blotch(c, 1.1, .86, .12, 4, .9); c.lies -= .30 if c.winter else .42; d = np.minimum(9.6 - np.abs(c.y), np.minimum(c.x + 21, 21 - c.x)); c.col = c.col * (1 - .25 * step(1.5, 0, d))[:, None]
    for x in (4., 13.): c.lay(.5 * step(.25, 0, np.maximum(np.abs(c.x - x) - 1.7, np.abs(np.abs(c.y + .5) - 4.6) - 1.1)), rgb(62, 57, 54))

@seasons
def make(house, state):
    if state in ('ruin', 'rubble'): return fallen(state)
    w = WOUNDS[state]; hurt = state != 'whole'; tile = tiles_(rgb(96, 63, 53), 1.75, 2.4, seed=12, hit=.35 * hurt); b = House('cbgpub02', state, carved, 'DEBRIS01' if hurt else '', 'SANDBG_02,SNDBG,SNDBG01', soot=w.get('burnt', ())); above, stone, gates = holes(.35 if hurt else 0.); bites = w.get('walls', ()); inner = dict(low=99) if not hurt else dict(inside=gloom); rough = fieldstone(FIELD, 2.3, spread=.50, joint=rgb(224, 218, 208))
    b.walls(box(*S), (-3, 11.), 1., stone, bites, paint=lambda c: (rough(c), reveal(c) and np.multiply(c.col, .75, out=c.col)), fine=.9, **inner); b.walls(box(*W), (-3, 11.), 1., gates, paint=carved, fine=.8, **inner); b.walls(box(*U), (10.6, 21.6), 1., above, bites, paint=upper_wall(above), fine=.95, **inner); beam = lambda c: c.lay(c.all, DEEP)
    for s in (1, -1): b.box((7.6, 29.9), sorted((s * 18, s * 20.25)), (10.1, 11.1), beam, w=.12, fine=.5)
    b.box((28, 29.95), (-20.2, 20.2), (10.1, 11.1), beam, w=.12, fine=.5); wall = box(*S); b.shutters([b.on_wall(wall, 0, 17.8 - S[0], 6.), b.on_wall(wall, 2, S[1] - 17.8, 6.), *(b.on_wall(wall, 1, y - S[2], 6.) for y in (11.5, 0., -11.7))], 3., 3.5, louvred(rgb(126, 112, 100)), 1.7, gone=((1, 1), (4, -1)) if hurt else ())
    # The roof, cut off level, and what stands on it
    since = b.now(); at = b.roofing((-21.6, 31.7), (-21.5, 21.5), (21.2, 34.2), tile, (0, 10.2), None, {k: q for k, q in w.items() if k in 'LRA'} | ({'bites': [(31, 21, 21.5, 6)]} if hurt else {}), .5, flat=10., alike=False); deck = [ragged(x, y, r, 5, 12) for x, y, r in w.get('deck', ())]; b.floor(box(-21.4, 21.4, -9.9, 9.9), 33.7, gravel, deck, fine=.8); rim_ = lambda c: c.lay(c.all, rgb(116, 70, 54))
    for y in (-9.9, 9.9): b.box((-21.6, 21.6), (y - .4, y + .4), (33, 34.9), rim_, w=.12, fine=.6)
    for x in (-21.3, 21.3): b.box((x - .4, x + .4), (-9.6, 9.6), (33, 34.9), rim_, w=.12, fine=.6)
    hoods = [(x, k) for x in (-11.8, 15.4) for k in 'LR' if not (hurt and (x, k) in ((-11.8, 'L'),))]; b.shed([at(x, 24.8, k) for x, k in hoods], 4.5, 24.7, 29., .35, at.slant, tile, lambda c: c.lay(c.all, DEEP), (3.7, 27., 3.3, casement(3.7, 3.3, 3, 2)), over=.2, out=.4, cheek=stucco(rgb(240, 230, 216)))
    gable = framed([(V(-20.9, 21.2), V(0, -1.), [(0, 21.6, 42.4, 21.6, .5), (2, 22, 11.5, 34, .45), (40.4, 22, 31, 34, .45), (21.2, 21.6, 21.2, 34, .45), (11.5, 21.6, 21.2, 33.6, .4), (31, 21.6, 21.2, 33.6, .4), (21.2, 21.6, 11.5, 33.6, .4), (21.2, 21.6, 31, 33.6, .4), (11.4, 33.7, 31, 33.7, .5)])], stucco(rgb(255, 246, 234), seed=6), DEEP); b.add([face(np.array([(-20.9, 21.2, 21.3), (-20.9, -21.2, 21.3), (-20.9, -9.8, 34), (-20.9, 9.8, 34)]), V(-1., 0, 0))], gable, fine=.9)
    stones = ashlar(rgb(170, 166, 156), (2.2, 1.3), 5, .18); b.stack_of((-19.4, -16.5), (-2.6, 3.9), (32, 41.6 if not hurt else 38), stones); b.stack_of((22.9, 26), (1.4, 7.9), (26, 37.3), stones); [b.flue((17.3, y, 33.8), 4.2) for y in (-2, -5.9)]; hurt or b.vent((-8.2, -1.8, 33.7), (6.4, 5.4, 1.3), 0, rgb(132, 122, 112)); b.vent((-10.5, 5.4, 33.7), (4, 2.6, 1.6), 0, rgb(132, 122, 112))
    sign(b)
    if hurt: b.sag(since, w['sag'], 21.2, 34.2); b.attic(box(-19, 28.6, -19, 19), 21.4, 3); b.rooms(box(-20, 28.2, -18.4, 18.4), .4, 10.8); tiles = tiles_(tile.base * .85, 1.75, 2.4, 7, hit=.4); b.strewn((-31, 39), (-32, 30), [U], 108, 1.12, seed=7); b.litter((29.5, 20, 0), (7, 7), 15, lambda c: rough(c), tiles, 2.4, seed=2, beams=3); b.litter((3, -22, 0), (7, 4), 8, stucco(CREAM), tiles, 1.2, seed=5)
    b.casts(box(-19.6, 29.3, -19.6, 19.6), (-1, 21)); b.casts_body([[(-21, 21, 21), (31, 21, 21), (31, -21, 21), (-21, -21, 21)], [(-21, 9.8, 33.8), (21.2, 9.8, 33.8), (21.2, -9.8, 33.8), (-21, -9.8, 33.8)]]); [b.casts(box(*q), (33, h)) for q, h in (((-19.2, -16.7, -2.4, 3.7), 41 if not hurt else 37.4), ((23, 25.8, 1.6, 7.7), 37))]
    return b

def sign(b, s_=(1, -1)):
    """A green shield on an iron arm beside each gate; nothing is written on it"""
    for s in s_: b.rod((-6.4, s * 19.6, 15), (-6.4, s * 23.3, 15), .2, IRON, 4); b.box((-6.65, -6.15), sorted((s * 20.3, s * 23.)), (10.2, 14.6), lambda c: (c.lay(c.all, rgb(74, 102, 62)), c.lay(step(.5, .3, c.edge) * (np.abs(c.N[:, 0]) > .8), rgb(206, 180, 96)), c.lay(.8 * step(.9, .7, np.hypot(c.b, c.c)) * (np.abs(c.N[:, 0]) > .8), rgb(214, 194, 120))), w=.1, fine=1.3)

def plate(b, outline, M, rims, seed=5):
    """A piece of the level roof that came down in one, its gravel still on it and its red rim along `rims`, numbers of its sides"""
    q = flatly(outline); b.add([panel(np.eye(4), q), rim(np.eye(4), q, .7)], lambda c: (gravel(c), np.multiply(c.col, 1.45, out=c.col), c.lay((np.abs(c.LN[:, 2]) < .5) * .8, BURNT), c.lay(.5 * step(.52, .66, cloud(c.P, .22, seed, 3)), BURNT)), M, fine=.8)
    for i in rims: b.bar((*q[i], .2), (*q[(i + 1) % len(q)], .2), [(-.4, -.6), (.4, -.6), (.4, .9), (-.4, .9)], rgb(116, 70, 54), w=.1, at=M, fine=.6)

def fallen(state):
    """In ruins: the ground floor stands with its gates, and into it has come the whole level roof, broken in two, its red rim still on it. As rubble both pieces lie over the last stones, beside a heap, and one gate still stands."""
    ruin = state == 'ruin'; bites = [(28.2, 18.4, 8, 3), (28.2, -6, 5, 5), (-20, -10, 5, 6)] if ruin else [(-20, 20, 30, 2.4), (10, 20, 30, 2.4), (28.2, 2, 30, 2.4), (9, -19, 9, 2.4)]; tile = tiles_(rgb(92, 61, 51), 1.75, 2.4, seed=12, hit=.6); rough = fieldstone(FIELD, 2.3, spread=.50, joint=rgb(224, 218, 208)); dirty = lambda c: (c.lay(c.all, rgb(146, 128, 108)), c.lay(.6 * cloud(c.P, .5, 4, 2), rgb(80, 66, 54)))
    b = House('cbgpub02', state, carved, 'A OBJECT01,A RUBBLE,BOX02,CBGPUB02,DEBRIS01,DEBRIS02,OBJECT01,RUBBLE,WALL' if ruin else 'CBGPUB02,DEBRIS01,DEBRIS02,OBJECT01,OBJECT03,WALL2', soot=[(-4, 4, 9, 9), (14, 8, 9, 8), (18, -11, 9, 7), (28, -6, 9, 7), (-18, 16, 8, 7), (6, -20, 8, 6)]); b.char = .55; _, stone, gates = holes(.8); high = 11. if ruin else 5.
    b.walls(box(*S), (-3, high), 1., stone, bites, paint=lambda c: (rough(c), reveal(c) and np.multiply(c.col, .75, out=c.col)), inside=gloom, fine=.9); b.walls(box(*W), (-3, high if ruin else 10.6), 1., gates, bites, paint=carved, inside=gloom, fine=.8); b.rooms(box(-20, 28, -18.4, 18.4), .4); z = 9. if ruin else 6.4
    if ruin: wall = box(*S); b.shutters([b.on_wall(wall, 0, 17.8 - S[0], 6.), b.on_wall(wall, 1, -11.7 - S[2], 6.)], 3., 3.5, louvred(rgb(126, 112, 100)), 1.7)
    b.heap((4, 2, 0), (20, 15), z - .6, lambda c: b.broken(c, tile), seed=4, n=15, fine=.7)
    plate(b, [(-20.5, -9.4), (3, -9.4), (5.2, -4), (2, 1.5), (4.4, 5.), (1.8, 9.4), (-20.5, 9.4)], put((0, -1, z + .6), turned(('y', -4 if ruin else 5), ('x', 5), ('z', 3))), (0, 5, 6)); plate(b, [(4.4, -9.4), (21.5, -9.4), (21.5, 9.4), (3, 9.4), (5.6, 4.4), (3.4, 1.), (6.4, -4.4)], put((1, 1, z + .3), turned(('y', 8 if ruin else -6), ('x', -7), ('z', -6))), (0, 1, 2), 8)
    for s in (1, -1): b.slab_of_roof((-6, s * 14.2, z - .6), (24, 8), tile, ('x', -s * 13), ('y', 3 * s), ('z', 4), seed=6 + s)
    b.slab_of_roof((23, -8 if ruin else 4, z - 1.5), (13, 9), tile, ('y', 16), ('x', 6), ('z', 84), seed=9)
    for (x, y), turn in (((13, 5), 35), ((9, -4), 110)): b.round([(0, .9), (4.6, .9), (4.6, .6), (4, 0)], put((x, y, z + 2.), turned(('y', 8), ('z', turn))), rgb(176, 176, 172), 9, w=0, fine=.7)
    if ruin: b.stack_of((-19.4, -16.5), (-2.6, 3.9), (4, 15), ashlar(rgb(150, 144, 134), (2.2, 1.3), 5, .18))
    else: b.heap((-9, 3, 5), (8, 8), 7, lambda c: (b.broken(c, tile), c.lay(.45 * c.all, rgb(112, 108, 102))), seed=7, n=15, fine=1.)
    b.litter((-8 if not ruin else 10, -4, z + (1 if not ruin else .5)), (8, 8), 8, dirty, tile, 2, (1.2, 2.8), 11, 5, 1)
    for i, (at, r) in enumerate((((-19, 18, 0), (7, 6)), ((26, 18, 0), (7, 6)), ((29, -4, 0), (4, 8)), ((6, -20.5, 0), (9, 4)))): b.litter(at, r, 9, dirty if i % 2 else lambda c: (rough(c), c.lay(.4 * c.all, rgb(90, 80, 72))), tile, 1.5, seed=20 + i, beams=2)
    b.strewn((-31, 37), (-32, 34), [U], 148, 1.12, seed=8); b.casts(box(-19.6, 27.6, -18, 18), (-1, 9 if ruin else 4)); return b
