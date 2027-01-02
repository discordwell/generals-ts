# The stadium in its pieces, which stand wall to wall on the maps: a straight stand (cbstadside), the stand of a corner (cbstadend), the gate (cbstadgate), the pitch (cbstadfield), the goal (cbstadgoal). Rows, walls and rails of both stands lie at the same heights, so that they meet without a seam.
from houses.city_wreck import *

GREY, SEAT, AISLE, RAIL, GRASS = rgb(172, 170, 172), rgb(86, 138, 192), rgb(206, 176, 70), rgb(40, 42, 46), rgb(71, 97, 37)
ROWS, LOW, RISE = 10, 2.9, 3.19
LOOKS = dict(whole={}, damaged=dict(bright=.92, dusty=.4), ruin=dict(bright=.84, dusty=.5), rubble=dict(bright=.82, dusty=.6))
conc = lambda top=None, gap=10.7: lambda c: (plaster(GREY, 5)(c), np.multiply(c.col, np.where(np.abs(c.N[:, 2]) < .5, 1.26, 1)[:, None], out=c.col), joints(c, (gap, c.t, 0), dark=.2, wide=.25), joints(c, (12.4, c.z, .5), dark=.12, wide=.25), streaks(c, top, .3, rgb(92, 90, 92), 12) if top else None, c.lay(.3 * step(6, 0, c.z) * (np.abs(c.N[:, 2]) < .5), rgb(122, 116, 110)))
def rail(b, path, high=5., gap=6.4): b.railing(path, high, gap, RAIL, .24)
def bare(b, blast, x, y, z): return any(math.hypot(x - u, y - v) < r for u, v, r in blast.at(z))

class Stand:
    """Rows that rise. place(s, t): where a spot lies, s behind the first row, t along it; deep: of all rows; half(s): how far the rows reach to each side there."""
    def __init__(s, place, deep, half, blast, rows=ROWS): s.place, s.deep, s.half, s.blast, s.rows, s.step = place, deep, half, blast, rows, deep / ROWS
    def spans(s, k, a, e):
        """What is left of the row k from a to e along it"""
        t = np.arange(a, e + .3, .5); z = LOW + RISE * k; on = np.array([not bare(None, s.blast, *s.place((k + .5) * s.step, u), z) for u in t]); q = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2); return [(a if i == 0 else t[i], e if j == len(t) else t[j - 1]) for i, j in q if t[j - 1] - t[i] > 1.5]
    def piece(s, s0, s1, a, e, z0, z1, w=.14):
        q = [(s0, max(a, -s.half(s0))), (s0, min(e, s.half(s0))), (s1, min(e, s.half(s1))), (s1, max(a, -s.half(s1)))]; q = [p for i, p in enumerate(q) if i == 0 or np.hypot(*np.subtract(p, q[i - 1])) > .05]; return solid([np.c_[np.array([s.place(*p) for p in q]), np.full(len(q), z)] for z in (z0, z1)], w)
    def build(s, b, aisles, free=lambda k: [], seats=True):
        """The steps of concrete, and on each a row of blue seats between the aisles. free(k): (from, to) along the row k where something else stands."""
        tread = lambda c: (c.lay(c.all, GREY * .6), blotch(c, 1.06, .9, .1, 3), c.lay(.5 * step(.9, .3, c.edge) * (c.N[:, 2] > .9), GREY * .6))
        way = lambda c: (c.lay(c.all, GREY * .95), c.lay(.55 * (c.N[:, 2] > .9), AISLE))
        def seat(c): c.lay(c.all, SEAT, .7); t = c.own; gap = np.abs((t + .9) % 1.8 - .9); c.col = c.col * (1 - .5 * np.exp(-((gap - .9) / .2) ** 2))[:, None] * np.where(c.N[:, 2] > .8, 1.12, .8)[:, None]; n = men.noise(np.c_[np.floor(t / 1.8), c.z // 2, t * 0] * 1., 1.3, 4); c.col = c.col * (.93 + .14 * n)[:, None]
        for k in range(s.rows):
            z, s0, s1 = LOW + RISE * k, k * s.step, (k + 1) * s.step; side = s.half(s1); cuts = sorted(free(k)); parts = [(a, e) for a, e in zip([-side] + [q[1] for q in cuts], [q[0] for q in cuts] + [side]) if e - a > .3]
            for a, e in parts:
                for a_, e_ in s.spans(k, a, e): b.add(s.piece(s0, s1 + .3, a_, e_, z - RISE - .5, z), tread, fine=.5)
                if not seats: continue
                stops = sorted([(q - 1.1, q + 1.1) for q in aisles if a < q < e and abs(q) < side - 2]); inner = s.half((s0 + s1) / 2) - .5; runs_ = [(u, v) for u, v in zip([max(a + .2, -inner)] + [q[1] for q in stops], [q[0] for q in stops] + [min(e - .2, inner)]) if v - u > 2]
                for u, v in runs_:
                    for u_, v_ in s.spans(k, u, v):
                        o, d = V(*s.place(0, 0)), V(*s.place(0, 1)) - V(*s.place(0, 0))
                        b.add(s.piece(s0 + s.step * .24, s1 - .15, u_, v_, z, z + 1.5, .12), lambda c, o=o, d=d: (setattr(c, 'own', (c.P[:, :2] - o) @ d), seat(c)), fine=.85)
                for q0, q1 in stops:
                    if not bare(None, s.blast, *s.place((k + .5) * s.step, (q0 + q1) / 2), z): b.add(s.piece(s0 + .1, s0 + s.step * .5, q0, q1, z, z + RISE * .5, .1), way, fine=.6)

def slope(s, z, thick, M, top, **k):
    """A wall whose top rises with the rows: its outline (s, z) in the plane M"""
    return [panel(M, np.c_[s, z]), panel(M @ put((0, 0, -thick)), np.c_[s, z], back=True), rim(M, np.c_[s, z], thick)]

def cbstadside(state):
    """A straight stand, 64 long, with a way in below it that comes out between the rows."""
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'
    b = house('cbstadside', state, conc(), LOOKS[state], 512, ('',), False, hidden=['RAILINGS', 'RAILING', 'DEBRIS01'])
    blast = dict(whole=Blast(), damaged=Blast([(-8, 21, 27, 7.5)]), ruin=Blast([(-7, 20, 27, 12), (7, -19, 14, 8), (-14, -24, 34, 8)]), rubble=Blast([(4, 20, 12, 13), (6, -20, 10, 12)]))[state]
    b.soot = dict(whole=[], damaged=[(-8, 21, 27, 15), (-19, 24, 38, 10), (2, 18, 17, 9), (-22, 20, 24, 10)], ruin=[(-7, 20, 27, 20), (7, -19, 14, 15), (-14, -24, 34, 15), (4, 2, 22, 9), (-20, 6, 38, 10), (16, 14, 6, 10), (-22, -20, 20, 14), (-22, 22, 26, 14)], rubble=[(0, 0, 8, 20), (-10, 20, 8, 16), (8, -20, 8, 16), (-14, -18, 8, 16)])[state]
    st = Stand(lambda s, t: (19.2 - s, .35 + t), 35.6, lambda s: 30.5, blast, ROWS if not gone else 4)
    way = lambda k: [(-7.4, 6.5)] if 2 <= k < 7 else []; st.build(b, (-20.2, 19.6), way)
    # Walls: behind, in front, both ends with a top that rises
    hi, lo = (39.4, 38) if not gone else (15, 15); bites = dict(whole=[], damaged=[(-19, 23, 7, 31)], ruin=[(-19, 21, 13, 18), (-19, -25, 9, 26)], rubble=[(-19, 18, 16, 3), (-19, -18, 12, 5)])[state]
    b.walls([(-21.1, 32.3), (-21.1, -31.7)], (-2, hi), 4.7, [opening(0, 32.4, 10.2, .3, 13 if gone else 16.9, deep=4, fill=lambda c, u, v: (c.lay(c.all, rgb(176, 138, 92)), np.multiply(c.col, (.35 + .5 * step(16, 2, v) - .22 * (np.abs(v % 2.6 - 1.3) > 1))[:, None], out=c.col)))], closed=False, bites=bites, paint=conc(hi), inside=GREY * .9, fine=.55); b.walls([(21.4, -31.7), (21.4, 32.3)], (-2, 8.4), 2.2, closed=False, paint=conc(), fine=.55)
    M = np.array([[-1, 0, 0, 19.2], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])                        # s to the back, z up
    for y, s in ((-31.7, -1), (32.3, 1)):
        E = np.array([[-1, 0, 0, 21.4], [0, 0, s, y], [0, 1, 0, 0], [0, 0, 0, 1.]]); line = np.array([(0, -2), (37.8, -2), (37.8, hi), (2.2, 9.4), (0, 7.7)]) if not gone else np.array([(0, -2), (37.8, -2), (37.8, 13), (24, 12), (19, 17), (12, 15), (2.2, 9.4), (0, 7.7)])
        b.add(slope(line[:, 0], line[:, 1], 1.55, E, None), conc(), fine=.5)
    b.floor(box(-17, 19.5, -30.5, 31), .2, rgb(52, 50, 50), fine=.2) if hurt else None
    # The way in: a hall of concrete between the rows, a porch behind
    box_ = lambda c: (conc()(c), c.lay(.6 * step(.5, .2, c.edge), GREY * 1.08)); top = 22.4 if not gone else 15
    for y0, y1 in ((-7.1, -5.4), (5.2, 6.9)): b.box((-5.8, 13), (y0, y1), (0, top), box_, w=.2, fine=.6); b.box((-23, -4.7), (y0, y1), (-1, 17), box_, w=.2, fine=.6)
    if not ruin: b.box((-5.8, 13.1), (-7.1, 6.9), (top, top + 1.5), box_, w=.25, fine=.7)
    elif not gone: b.box((-9.5, 9.5), (-7, 7), (-.8, .8), box_, at=[put((3.5, -1, 19.6), turned(('x', 14), ('y', 7)))], w=.2, fine=.7)
    b.box((-23.1, -4.6), (-7.1, 6.9), (17, 18.5), box_, w=.25, fine=.7)
    b.box((-5, 13), (-5.5, 5.3), (.3, 8.5), lambda c: c.lay(c.all, AISLE * np.where(c.N[:, 2] > .5, .9, .55)[:, None]), w=.1, fine=.6); b.add([panel(np.array([[0, 0, 1, -5.4], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]), box(-5.5, 5.3, 8.4, top))], lambda c: dark_(c), fine=.4)
    b.steps((-22.9, 0, .2), (-17.6, 0, 2.6), 10.1, 3, GREY * .8, fine=.4)
    # Rails
    if not gone:
        for a, e in [(-31.4, 32)] if not hurt else [(-31.4, 13)] if not ruin else [(-14, 7)]: rail(b, [(-17, a, hi), (-17, e, hi)], 5.2, 6.4)
        ruin or rail(b, [(2.4, 6.6, 23.9), (12.7, 6.6, 23.9), (12.7, -6.8, 23.9), (2.4, -6.8, 23.9)], 5, 5)
    for a, e in [(-31.4, 32)] if not ruin else [(-31.4, -4), (12, 32)]: rail(b, [(20.9, a, 8.2), (20.9, e, 8.2)], 4.5, 6.4)
    if state == 'damaged': rubble(b, (-24, 22, -.2), (5, 9), 2, 16, GREY, (1.2, 3), 2); bits(b, (-3, 20, 19), (8, 8), 12, (1, 2.4), plaster(GREY), 5, 4)
    if state == 'ruin': rubble(b, (-25, 20, -.2), (6, 13), 3.4, 26, GREY, (1.3, 4), 3, 2); rubble(b, (-6, 20, .2), (11, 10), 7, 24, GREY, (1.3, 3.6), 4, 2); rubble(b, (6, -18, .2), (8, 7), 5, 14, GREY, (1.2, 3), 6); b.bent([(-6, 12, 27), (-14, 30, 33), (2, -24, 16), (-18, 12, 32)], 3, 5)
    if gone: rubble(b, (-6, 0, -.2), (15, 29), 9, 60, GREY, (1.6, 5), 3, 7); rubble(b, (-25, 0, -.2), (6, 27), 3.6, 24, GREY, (1.3, 4), 6, 2); b.bent([(-14, 22, 12), (-10, -24, 12), (4, 10, 9)], 3, 5)
    if not gone: b.casts([(-20.6, -31.2), (-16.4, -31.2), (-16.4, 31.8), (-20.6, 31.8)], (-1, 37.5)); b.cast.append(solid([[(x, y, z) for x, z in ((20.8, -1), (20.8, 8), (-17, 35), (-17, -1))] for y in (-31.2, 31.8)], 0)); b.casts(box(-5, 12.5, -6.6, 6.4), (8, 23)); b.casts(box(-22.6, -16, -6.6, 6.4), (-1, 18))
    else: b.casts(box(-18, 18, -28, 28), (-1, 6))
    return b

def cbstadend(state):
    """The stand of a corner: rows that look into the field, between two walls that meet the straight stands."""
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'
    b = house('cbstadend', state, conc(), LOOKS[state], 512, ('',), False, hidden=['RAILINGS', 'RAILING', 'DEBRIS01']); r = math.sqrt(.5); C = V(12.8, -12.1)
    blast = dict(whole=Blast(), damaged=Blast([(-4, 12, 30, 6.5)]), ruin=Blast([(-4, 9, 27, 10), (6, -7, 12, 6)]), rubble=Blast([(4, 0, 12, 8)]))[state]
    b.soot = dict(whole=[], damaged=[(-4, 12, 30, 13), (-9, 14, 38, 9), (2, 2, 20, 8), (-12, 12, 22, 9)], ruin=[(-4, 9, 27, 17), (6, -7, 12, 13), (-16, 2, 38, 12), (-12, 12, 24, 15), (10, 18, 34, 11), (2, -14, 10, 9)], rubble=[(0, 0, 8, 18), (-10, -4, 8, 12), (6, 12, 8, 12), (8, -8, 6, 10)])[state]
    place = lambda s, t: tuple(C + V(-r, r) * s + V(r, r) * t); st = Stand(place, 26.2, lambda s: max(s - .02, .01), blast, ROWS if not gone else 4); st.build(b, (0,))
    hi = 39.4 if not gone else 15; bites = dict(whole=[], damaged=[(-9, 9.5, 7, 30)], ruin=[(-9, 9.5, 14, 17)], rubble=[(-8, 9, 13, 3)])[state]
    [b.stack(q, [(-2, 0), (hi - .4, 0)], conc(hi), w=.15, fine=.5) for q in ([(11.2, 28.1), (14.3, 25), (14.3, 29.6), (12.8, 29.7)], [(-29, -12.1), (-28.9, -13.6), (-24.3, -13.6), (-27.4, -10.5)])]      # the tips of its ends
    b.walls([(11.3, 28.2), (-27.5, -10.6)], (-2, hi), 4.4, closed=False, bites=bites, paint=conc(hi), inside=GREY * .9, fine=.55)
    line = lambda front: np.array([(0, -2), (42.6, -2), (42.6, hi - 1), (38.4, hi), (1.6, 9.4), (0, 7.7)]) if not gone else np.array([(0, -2), (42.6, -2), (42.6, 12), (30, 13), (24, 17), (12, 14), (1.6, 9.4), (0, 7.7)])
    for E in (np.array([[-1, 0, 0, 14.0], [0, 0, -1, -13.7], [0, 1, 0, 0], [0, 0, 0, 1.]]), np.array([[0, 0, 1, 14.4], [1, 0, 0, -13.3], [0, 1, 0, 0], [0, 0, 0, 1.]])): l = line(0); b.add(slope(l[:, 0], l[:, 1], 1.6, E, None), conc(), fine=.5)
    b.stack([(12.6, -13.7), (13.7, -13.7), (14.4, -13), (14.4, -11.9), (12.6, -11.9)], [(-2, 0), (8.3, 0)], conc(), w=.15, fine=.6); hurt and b.floor([(12, -11), (12, 24), (-23, -11)], .2, rgb(52, 50, 50), fine=.2)
    if not gone:
        p, q = V(12.6, 25.4), V(-24.2, -11.6); ends = [(0, 1)] if not hurt else [(0, .3), (.68, 1)] if not ruin else [(.78, 1)]
        for u, v in ends: rail(b, [(*(p + (q - p) * u), hi), (*(p + (q - p) * v), hi)], 5.2, 6.4)
    if state == 'damaged': rubble(b, (-12, 13, -.2), (6, 6), 2, 14, GREY, (1.2, 3), 2); bits(b, (-3, 8, 20), (6, 6), 9, (1, 2.2), plaster(GREY), 5, 3)
    if state == 'ruin': rubble(b, (-13, 13, -.2), (8, 8), 3.2, 20, GREY, (1.3, 4), 3, 2); rubble(b, (-2, 6, .2), (9, 9), 7, 20, GREY, (1.3, 3.6), 4, 2); b.bent([(-10, 4, 30), (4, 16, 30), (2, -4, 15)], 3, 5)
    if gone: rubble(b, (-3, 3, -.2), (14, 14), 9, 36, GREY, (1.6, 5), 3, 5); rubble(b, (-13, 13, -.2), (8, 8), 3.4, 14, GREY, (1.3, 4), 6, 2); b.bent([(-10, -4, 12), (6, 10, 12)], 3, 5)
    if not gone: a, e, f, g = [(12.4, 29), (-28.4, -11.8), (-24.3, -12.1), (12.8, 25)]; b.casts([a, e, f, g], (-1, 37.5)); b.cast.append(solid([[(13.6, -13, -1), (13.6, 25, -1), (-24, -13, -1)], [(13.6, -13, 7), (13.6, 25, 34), (-24, -13, 34)]], 0))
    else: b.casts([(12, -11), (12, 20), (-20, -11)], (-1, 6))
    return b

def cbstadgate(state):
    """The gate: two walls that rise like the rows beside them, and across them behind a wide arch."""
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; PALE = GREY * 1.08
    b = house('cbstadgate', state, conc(), LOOKS[state], 512, ('',), False, hidden=['DEBRIS01', 'SMOKES02'])
    b.soot = dict(whole=[], damaged=[(-18, 22, 46, 13), (-18, 29, 26, 11), (0, 29, 16, 9), (-16, -6, 47, 7)], ruin=[(-18, 16, 46, 17), (-18, -28, 30, 15), (0, 29, 16, 14), (6, -29, 12, 11), (-18, 29, 20, 13)], rubble=[(-18, 28, 20, 14), (-18, -28, 16, 14), (0, 0, 0, 16), (4, 29, 10, 10)])[state]
    a = np.radians(np.linspace(0, 180, 15)); hole = np.c_[27.3 * np.cos(a), 33.5 + 11.4 * np.sin(a) ** .9]; outer = [(31.6, -2), (31.6, 45.9), (24.8, 50.4), (-24.8, 50.4), (-31.6, 45.9), (-31.6, -2)]
    face_ = lambda c: (plaster(PALE, 5)(c), streaks(c, 50, .28, rgb(92, 90, 92), 12), joints(c, (12.4, c.z, .5), dark=.13, wide=.3), c.lay((np.abs(c.N[:, 0]) > .5) * band(46.6, 48.6, c.z, .1) * (np.abs(c.y) < 24), SEAT * .9))
    M = np.array([[0, 0, 1, -14.5], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
    def arch(line, **k): q = flatly(line); b.add([panel(M, q), panel(M @ put((0, 0, -7.1)), q, back=True), rim(M, q, 7.1)], face_, fine=.62, **k)
    full = [*outer[::-1][:0], (27.3, -2), (31.6, -2), *outer[1:5], (-31.6, -2), (-27.3, -2), *hole[::-1]]
    if not hurt: arch(full)
    else:
        g = np.random.default_rng(3); cut = (23, 9) if not ruin else (26, -12) if not gone else (40, -40); inner = lambda y: 33.5 + 11.4 * math.sqrt(max(1 - (y / 27.3) ** 2, 0)) ** .9; over = lambda y: 50.4 if abs(y) < 24.8 else 50.4 - (abs(y) - 24.8) * .66
        torn = lambda y, s: [(y + s * q, inner(y) + (over(y) - inner(y)) * t) for q, t in ((0, 0), (1.4, .3), (-.6, .55), (1.8, .8), (.2, 1))]
        if state == 'damaged': up = [(y, over(y) - (4.4 if 11 < y < 20 else 0) - g.uniform(0, 1) * (10 < y < 21)) for y in (31.6, 24.8, 21, 20, 17, 14, 11, 10, -24.8, -31.6)]; arch([(27.3, -2), (31.6, -2), *up, (-31.6, -2), (-27.3, -2), *hole[::-1]])
        elif not gone:
            right = [h for h in hole if h[0] > cut[0]]; left_ = [h for h in hole if h[0] < cut[1]]; arch([(27.3, -2), (31.6, -2), (31.6, 45.9), *torn(cut[0], 1)[::-1], *right[::-1]]); arch([(-27.3, -2), *left_[::-1], *torn(cut[1], -1), (-24.8, 50.4), (-31.6, 45.9), (-31.6, -2)])
            b.box((-3.5, 3.5), (-14, 14), (-3.4, 3.4), face_, at=[put((-15, 6, 4), turned(('x', 12), ('z', 9)))], w=.25, fine=.7)
        else: arch([(27.3, -2), (31.6, -2), (31.6, 27), (30.4, 31), (29, 26), (27.3, 28)]); arch([(-27.3, -2), (-27.3, 19), (-28.6, 23), (-30, 20), (-31.6, 24), (-31.6, -2)])
    side = np.array([(0, -2), (36.1, -2), (36.1, 35.2), (0, 7.5)]) if not gone else np.array([(0, -2), (36.1, -2), (36.1, 22), (30, 25), (22, 19), (12, 16), (0, 7.5)])
    for y, s in ((-31.6, -1), (31.6, 1)): E = np.array([[-1, 0, 0, 21.6], [0, 0, s, y], [0, 1, 0, 0], [0, 0, 0, 1.]]); b.add(slope(side[:, 0], side[:, 1], 4.3, E, None), conc(), fine=.55)
    if not gone: [b.railing([(20, y, 8.9), (-13, y, 34.2)], 4, 8, RAIL, .22) for y in (-29.4, 29.4)]
    # The turnstiles below the arch
    for y in (-18, -10.8, -3.6, 3.6, 10.8, 18)[:6 if not ruin else 2]: b.box((-19.5, -15), (y - .7, y + .7), (-.5, 4), lambda c: (metal(STEEL_ * .9)(c), c.lay(band(3, 3.7, c.z), SEAT)), w=.2)
    b.rods([((-17.2, y + .7, 3), (-17.2, y + 3.6, 3)) for y in (-18, -10.8, -3.6, 3.6, 10.8)[:5 if not ruin else 2]], .2, STEEL_, 4)
    if state == 'damaged': rubble(b, (-18, 17, -.2), (7, 8), 2, 16, PALE, (1.2, 3.4), 2)
    if state == 'ruin': rubble(b, (-16, 8, -.2), (9, 17), 4, 34, PALE, (1.4, 4.4), 3, 4); b.bent([(-18, 23, 46), (-18, -13, 46)], 4, 5)
    if gone: rubble(b, (-14, 0, -.2), (13, 27), 7, 56, PALE, (1.6, 5), 3, 8); b.bent([(-18, 29, 28), (-18, -29, 22), (-14, 6, 6)], 3, 5)
    for y in (-31.4, 27.5): b.cast.append(solid([[(21.4, v, -1), (21.4, v, 7), (-14.5, v, 34 if not gone else 20), (-14.5, v, -1)] for v in (y, y + 3.9)], 0))
    if not ruin: b.casts(box(-21.2, -14.8, -31, -27.5), (-1, 46)); b.casts(box(-21.2, -14.8, 27.5, 31), (-1, 46)); b.casts(box(-21.2, -14.8, -25, 25), (44.6, 50))
    return b

class Shelled:
    """Where shells have gone into the lawn. Large ones (x, y, radius) have thrown earth out in rays; round them lie many small ones."""
    def __init__(s, large, small, seed=3):
        g = np.random.default_rng(seed); s.large = large; s.small = [(x, y, r) for x, y, r in zip(g.uniform(-84, 84, small), g.uniform(-52, 52, small), .8 + 2. * g.uniform(0, 1, small) ** 2.5) if all(math.hypot(x - u, y - v) > q * .9 for u, v, q in large)]
    def earth(s, c):
        """How much thrown earth lies at each place, how black it is there, and how near the nearest shell is"""
        x, y = c.x, c.y; much, black, near = np.zeros(len(x)), np.zeros(len(x)), np.full(len(x), 9.); grain = cloud(c.P, .55, 5, 3)
        for k, (u, v, r) in enumerate([*s.large, *s.small]):
            d = np.hypot(x - u, y - v) / r; close = d < 4; a = np.arctan2(y - v, x - u)[close]; d = d[close]; rays = men.noise(np.c_[np.cos(a) * 3.1 + 7 * k, np.sin(a) * 3.1, a * 0], 1., 11) * .65 + men.noise(np.c_[np.cos(a) * 7.3, np.sin(a) * 7.3 + 5 * k, a * 0], 1., 12) * .35; far = 1. + 3.7 * np.clip(rays - .46, 0, 1) ** 1.25 * (2.2 if k < len(s.large) else 1.4); n = grain[close]
            much[close] = np.maximum(much[close], step(far * 1.12, far * .72, d + 1.1 * (n - .5) * np.clip(d, .4, 1.6))); black[close] = np.maximum(black[close], step(.62, .3, d + .5 * (n - .5))); near[close] = np.minimum(near[close], d)
        return much, black, near
def crater(b, x, y, r, paint, seed=1, z=2.2, cols=17):
    """A hole in the lawn: a ragged wall of earth round it, and what is in it lower than the lawn. Nothing of it is lower than 1.4 above the ground, or the map would show through."""
    g = np.random.default_rng(seed); a = np.arange(cols) * 2 * np.pi / cols; wide = g.uniform(.82, 1.22, cols); wide = (wide + np.roll(wide, 1)) / 2; rows = [(1.5, -.25, 0), (1.12, .35, .3), (.8, 1.25, .55), (.52, -.1, .3), (.26, -.62, .1), (0, -.7, 0)]
    net = np.array([[(x + math.cos(t) * q * r * w, y + math.sin(t) * q * r * w, z + h * min(1, r / 6) * (1 if h < 0 else e)) for t, w, e in zip(a, wide * g.uniform(1 - wild * .2, 1 + wild * .2, cols), g.uniform(1 - wild, 1 + wild, cols))] for q, h, wild in rows]); b.add(soft(net, True), paint, fine=1.5)
def cbstadfield(state):
    """The pitch: mown in stripes, white lines; hit, it is ploughed up by shells: earth in rays, burnt and trodden grass, lines that are broken."""
    hurt = state != 'whole'; b = house('cbstadfield', state, GRASS, dict(rim=0, dusty=0), 1536, ('',), False); X, Y = 86.7, 54.3; burnt = (0, .55, 1., 1.5)[('whole', 'damaged', 'ruin', 'rubble').index(state)]
    hit = Shelled(dict(whole=[], damaged=[(31, -18, 7.4), (-37, 18, 6.6), (66, 20, 4.4), (-66, -28, 3.6)], ruin=[(31, -18, 8.6), (-37, 18, 8.), (66, 20, 5.8), (-66, -26, 5.4), (2, 36, 4.4), (-12, -30, 4.8)], rubble=[(31, -18, 9.6), (-37, 18, 9.), (66, 20, 7.), (-66, -26, 6.8), (2, 36, 6.), (-12, -30, 6.6), (0, 2, 7.4), (72, -36, 5.)])[state], (0, 22, 34, 44)[('whole', 'damaged', 'ruin', 'rubble').index(state)])
    def turf(c):
        x, y = c.x, c.y; stripe = step(-.06, .06, np.sin(x / 11.2 * np.pi)); scorched = np.zeros(len(x)); trodden = scorched
        if hurt: much, black, near = hit.earth(c); wild = cloud(c.P, .034, 41, 4) + .22 * (cloud(c.P, .5, 43, 3) - .5); scorched = np.clip(burnt * step(.50, .64, wild + .10 * step(2.6, 1, near)), 0, 1); trodden = np.clip(burnt * step(.44, .62, cloud(c.P, .06, 47, 4) + .2 * (cloud(c.P, .7, 48, 2) - .5)), 0, 1)
        c.lay(c.all, mix(GRASS, GRASS * 1.16, (stripe - .5) * np.clip(1 - 1.15 * np.maximum(scorched, trodden), 0, 1) * (1 - .5 * min(burnt, 1)) + .5), .97); inside = step(.4, -.4, np.maximum(np.abs(x) - 82, np.abs(y) - 50)); c.lay(1 - inside, GRASS * .8); blotch(c, 1.07, .9, .05, 5); blotch(c, 1.12, .88, .5, 7); worn = np.exp(-(((np.abs(x) - 78) / 6) ** 2 + (y / 9) ** 2)) + .6 * np.exp(-((x / 9) ** 2 + (y / 9) ** 2)); c.lay(np.clip(worn * (.3 + cloud(c.P, .16, 4, 3)), 0, .75), rgb(140, 126, 78))
        if hurt: tuft = cloud(c.P * V(1, .6, 1), 1.1, 51, 2); c.col = c.col * (1 - .1 * min(burnt, 1)); c.lay(.5 * trodden, mix(rgb(112, 104, 52), rgb(126, 92, 54), cloud(c.P, .3, 49, 2))); c.col = c.col * (1 - .2 * min(burnt, 1) * step(.44, .66, tuft))[:, None]; c.lay(.84 * scorched, mix(rgb(34, 38, 22), rgb(56, 54, 32), tuft))
        line = lambda d, w=.7: step(w, w - .26, np.abs(d)); a = np.abs(x); r = np.hypot(x, y); ink = np.maximum.reduce([line(np.maximum(a - 74, np.abs(y) - 50)), line(x) * (np.abs(y) < 50), line(r - 15), step(1.1, .8, r), line(np.maximum(82 - a - 25, np.abs(y) - 29)) * (a < 82.3), line(np.maximum(82 - a - 9, np.abs(y) - 14)) * (a < 82.3), line(np.hypot(a - 65, y) - 14) * (a < 57), step(.9, .6, np.hypot(a - 65, y)), line(np.hypot(a - 74, np.abs(y) - 50) - 2.6) * (a < 74.2) * (np.abs(y) < 46.2)])
        if hurt: ink = ink * np.clip(1 - burnt * (.9 * step(.5, .62, cloud(c.P, .13, 61, 3)) + .5 * step(.45, .6, cloud(c.P, .9, 62, 2)) + .5 * scorched), .04, 1)          # worn away in long pieces, and crumbling where it is left
        c.lay(ink * (1 - .2 * cloud(c.P, .3, 9, 2)), rgb(240, 242, 232)); c.bare = c.bare * 0 + .2
        if hurt: soil(c, much, black); c.lies -= np.maximum(much, scorched)
    def soil(c, much, black): n, clod = cloud(c.P, .42, 71, 3), cloud(c.P, 1.3, 72, 2); c.lay(.95 * much, mix(rgb(92, 58, 38), rgb(172, 106, 64), np.clip(.5 + 1.9 * (n - .5) + .9 * (clod - .5), 0, 1)), .98); c.lay(.5 * much * step(.58, .66, clod), rgb(58, 42, 32)); c.lay(.93 * black, mix(rgb(24, 20, 18), rgb(62, 46, 36), n))
    plan = box(-X, X, -Y, Y); b.add([panel(put((0, 0, 2.2)), plan, [ragged(x, y, r * .74, k, 13, .1) for k, (x, y, r) in enumerate(hit.large)])], turf, fine=1); b.add([rim(put((0, 0, 2.2)), plan, 5)], rgb(86, 84, 60), fine=.2)
    for k, (x, y, r) in enumerate(hit.large):
        crater(b, x, y, r * .66, lambda c: (turf(c), soil(c, c.all * (1. * (np.hypot(c.x - x, c.y - y) < r * .7)), hit.earth(c)[1])), k + 2); bits(b, (x, y, 2.3), r * 1.5, 7 + int(r), (.7, 1.9), crumbled(rgb(122, 80, 52), k, .2), k + 5, 0, 2)
    b.casts(box(-4, 4, -4, 4), (.5, 1)); return b

def cbstadgoal(state):
    """A goal of white pipes with its net."""
    b = house('cbstadgoal', state, rgb(232, 232, 230), {}, 256, ('',), False, hidden=['GOAL04']); ruin = state in ('ruin', 'rubble'); tilt = put((0, 0, 0)) if state == 'whole' else put((-2, 0, 0), turned(('y', -14))) if not ruin else put((3, 2, 1), turned(('x', 9), ('y', -58), ('z', 8)))
    b.on('body', lean=tilt); w, white = 16.3, lambda c: c.lay(c.all, rgb(232, 232, 230) if not ruin else rgb(150, 142, 134), .5)
    b.share(solid([np.c_[flatly([(.5 * math.cos(t), .5 * math.sin(t)) for t in np.radians(np.arange(6) * 60)]), np.full(6, z)] for z in (-1, 17.1)], 0), white, [put((5.3, y, 0)) for y in (-w, w)]); b.rod((5.3, -w, 16.8), (5.3, w, 16.8), .5, white, 6)
    b.rods([((5.3, y, 16.8), (.5, y, 16.8)) for y in (-w, w)] + [((.5, y, 16.8), (-5.7, y, 10.6)) for y in (-w, w)] + [((-5.7, y, 10.6), (-5.7, y, -1)) for y in (-w, w)] + [((-5.7, -w, 10.6), (-5.7, w, 10.6)), ((.5, -w, 16.8), (.5, w, 16.8))], .22, white, 4)
    for p, q in (((5.3, 16.8), (.5, 16.8)), ((.5, 16.8), (-5.7, 10.6)), ((-5.7, 10.6), (-5.7, 0))): at = np.array([[(p[0], -w, p[1]), (p[0], w, p[1])], [(q[0], -w, q[1]), (q[0], w, q[1])]]); l = math.dist(p, q); b.wires.append((b.part, v_lean(b.lean, at), b.lean[:3, :3] @ unit(V(-(p[1] - q[1]), 0, p[0] - q[0]) * (1 if p[0] != q[0] else -1)), np.array([[(0, 0), (2 * w, 0)], [(0, l), (2 * w, l)]]) / WIRE))
    for y in (-w, w): at = np.array([[(5.3, y, 0), (-5.7, y, 0)], [(5.3, y, 16.8), (-5.7, y, 10.6)]]); b.wires.append((b.part, v_lean(b.lean, at), b.lean[:3, :3] @ V(0, np.sign(y), 0), np.array([[(0, 0), (11, 0)], [(0, 16.8), (11, 10.6)]]) / WIRE))
    if state != 'whole': return b                                          # it leans, and throws its shadow itself
    b.casts(box(4.9, 5.7, -16.4, -15.8), (0, 16.8)); b.casts(box(4.9, 5.7, 15.8, 16.4), (0, 16.8)); b.casts(box(4.9, 5.7, -16, 16), (16.3, 17)); return b

HOUSES = dict(cbstadside=cbstadside, cbstadend=cbstadend, cbstadgate=cbstadgate, cbstadfield=cbstadfield, cbstadgoal=cbstadgoal)
def make(name, state='whole'): return roomy(HOUSES[name](state))
