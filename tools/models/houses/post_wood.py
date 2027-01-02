# The watch tower of wood: a cabin of dark planks on four splayed legs with crossed braces, a steep ladder up into it, a window on each side, a low roof of sheets, and on that a searchlight and an aerial.
from houses.posts_parts import *

PLANK, LEG, BARE, SHEET, TRIM, DRUM = rgb(104, 78, 53), rgb(112, 92, 70), rgb(158, 152, 144), rgb(64, 72, 76), rgb(122, 112, 104), rgb(118, 118, 120)
FLOOR, EAVES_, APEX = 15.3, 28.1, 31.5
BURNS = {'whole': [], 'damaged': [(5, -6.5, 23, 6), (-6, 3, 20, 5), (1, 2, 31, 4)], 'ruin': [(5, -6, 14, 7), (-6, 5, 12, 7), (2, 0, 20, 7)], 'rubble': [(0, 0, 3, 11), (-8, 6, 1, 8), (8, -6, 2, 7)]}
SOOTED = {'damaged': [(0, 0, 23, 2.8, 8), (3, 0, 23, 2.6, 7), (0, 5, 17, 3, 9), (1, -4.6, 16, 3, 10), (2, 2.6, 18, 2.4, 8)], 'ruin': [(s, 0, 22, 3.4, 9) for s in range(4)] + [(0, 4, 15, 3.6, 10), (1, -4, 15, 3.8, 11), (2, 4.4, 15, 3.4, 10), (3, -4, 15, 3.2, 10)]}
SUNK = put((.5, -.4, EAVES_ - 2.7), turned(('x', -5), ('y', 6.5))) @ put((0, 0, -EAVES_))          # how the roof lies in the ruin
LEGS = [(-1, -1), (1, -1), (1, 1), (-1, 1)]

def boarding(c, tone=1.): planks(PLANK * tone, 1.2, 5, False)(c); blotch(c, 1.14, .74, .13, 6); c.lay(.34 * step(.54, .68, cloud(c.P * V(1, 1, .3), .55, 9, 3)), PLANK * .42); c.lay(.25 * step(6, 0, c.z - FLOOR), PLANK * .55); streaks(c, EAVES_, .35, PLANK * .4, 5)
def sheets(c): metal(SHEET, 5)(c); joints(c, (3.4, c.t, 0), (4.6, c.s, 0), dark=.30, wide=.2); c.lay(.28 * step(.56, .72, cloud(c.P, .3, 8, 3)), RUST); c.lies -= .5
def charcoal(c):
    """What a fire has left of a roof: black, cracked, a little ash on it and hardly any snow"""
    n = cloud(c.P, .35, 7, 3); c.lay(c.all, SOOT * .75); c.col = c.col * (.6 + .8 * n)[:, None]; joints(c, (3.4, c.t, 0), dark=.4, wide=.25); c.lay(.5 * step(.60, .72, cloud(c.P, .27, 12, 3)), rgb(122, 120, 122)); c.lies -= 1.5; c.no_snow = True
def grain(base): return lambda c: (c.lay(c.all, base, .9), np.multiply(c.col, (.80 + .36 * cloud(c.L * V(.16, 1.4, 1.4), 1., 5, 2))[:, None], out=c.col))

def make(state):
    b = Post(None, state, BURNS, HIDDEN, KEEP, film=(0, .18, .30, .36), wire=WIRE); b.coat = boarding if not b.winter else lambda c: boarding(c, V(.97, 1.02, .97)); b.look |= dict(dusty=.08); state = b.state; [b.tongue(square(6.55), s, 6.55 + x, z, w, up) for s, x, z, w, up in SOOTED.get(state, [])]
    if b.down: fallen(b); return b
    M = {'whole': np.eye(4), 'damaged': put((.6, .5, 15), turned(('x', -3.5), ('y', 4))) @ put((0, 0, -15.2)), 'ruin': put((1.8, -2., 7.2), turned(('x', 13), ('y', 9), ('z', 7))) @ put((0, 0, -15.3))}[state]
    top = lambda x, y: v_lean(M, V(x * 6., y * 6., FLOOR - .2)[None])[0]; foot = lambda x, y: V(x * 8.3, y * 8.3, -1.2)
    bare = grain(BARE) if b.hurt else grain(LEG)
    if not b.ruin:
        beams(b, [(foot(*q), top(*q)) for q in LEGS], .74, bare); cross = [(q, LEGS[(i + 1) % 4]) for i, q in enumerate(LEGS)]; at = lambda q, t: foot(*q) + (top(*q) - foot(*q)) * t
        beams(b, [(at(q, .10), at(r, .93)) for q, r in cross] + [(at(r, .10), at(q, .93)) for i, (q, r) in enumerate(cross) if not b.hurt or i != 1], .48, bare)
    else: beams(b, [((-9., -8.1, -1), (-5.3, -5.6, 10.4)), ((8.9, 8.6, -1), (6.4, 6.3, 10.2)), ((-10.3, 5., -1), (-4.8, 7.4, 11.4)), ((8.8, -7.9, -1), (6.2, -7.2, 7.9))], .72, bare); beams(b, [((8., 10.4, 1.5), (6.1, -8.2, 5.8)), ((10.6, -13.5, 1.2), (-7., -1.3, .4)), ((8.7, 9., .8), (-4.6, 5.8, 10.4)), ((-15.5, 8.5, .4), (-5.5, 11.5, .6))], .48, bare)
    if not b.hurt: ladder_(b, (-5.2, 0, -.4), (1.6, 0, FLOOR - .3))
    else: ladder_(b, (-15.3, -2.9, .45), (.3, 3.4, .55), fallen=True); b.ruin or beams(b, [((-7, -1.5, .4), (10.6, -13.6, 1.1))], .48, bare)
    b.on('body', lean=M); cabin(b, state); b.on('body')
    if b.winter and b.held: T = np.eye(4) if not b.hurt else put((-1.35, 0, 28.2), turned(('y', -20.3))) @ put((.1, 0, -30.14)); coils(b, [(7.05, 0, 28.5, 'y', T), (-7.2, 0, 28.5, 'y', T), (-.1, 7.05, 28.5, 'x', T), (-.1, -7.05, 28.5, 'x', T)]); coils(b, [(10.75, .2, 3.6, 'y', np.eye(4)), (-11.75, .2, 3.6, 'y', np.eye(4)), (-.5, -11.05, 3.6, 'x', np.eye(4)), (-.5, 10.25, 3.6, 'x', np.eye(4))])
    if b.hurt: b.litter((-4, 0, .1), (15, 14), 22, (.9, 2.8), (PLANK * .8, SOOT * 1.8, SHEET), 5, flat=12); loose(b, [((-11, 6, .5), 20, 5), ((-9, -9, .5), 75, 6), ((6, 12, .5), -15, 4.4)] + ([((12, -9, .6), 40, 6), ((-14, -3, .5), 100, 5)] if b.ruin else []))
    N = M if not b.ruin else M @ SUNK; b.cast.append([Sheet(v_lean(m, sh.at), sh.normal @ m[:3, :3].T, sh.flat, sh.tri) for m, body in ((M, solid([square(6.3 if not b.ruin else 5.9, FLOOR + .1), square(6.3 if not b.ruin else 5.9, EAVES_ - (.2 if not b.ruin else 4.))], 0)), (N, solid([square(7.2 if not b.ruin else 6.7, EAVES_ - (.1 if not b.ruin else -.25)), square(.6, APEX - .5)], 0))) for sh in body]); return b

def beams(b, ends, r, paint=None):
    """Square posts, each from (x, y, z) to (x, y, z); those of one length share their picture"""
    long = {}; [long.setdefault(round(math.dist(a, e), 0), []).append((a, e)) for a, e in ends]; h = r / 2
    for group in long.values():
        for l, rows in {1: group}.items(): d = math.dist(*rows[0]); b.share(solid([[(x, y, z) for y, z in square(h)] for x in (0, d)], .1), paint or grain(LEG), [along(V(*a), V(*a) + unit(V(*e) - V(*a))) for a, e in rows], fine=.7)
def ladder_(b, a, e, fallen=False):
    """fallen: it lies on the ground before the tower, and neither sand nor snow covers it: the first sign from afar that nobody gets up there any more"""
    a, e = V(*a), V(*e); s = unit(np.cross((0, 0, 1), e - a)) * 1.5; n = 8 if not fallen else 7
    def rung(c): grain(LEG * 1.12)(c); c.lies -= 1.5; c.no_snow = True
    for group, r in (([(a + m * s, e + m * s) for m in (1, -1)], .5 if not fallen else .62), ([(a + (e - a) * (i + .5) / n - s, a + (e - a) * (i + .5) / n + s) for i in range(n)], .42 if not fallen else .56)): beams(b, group, r, rung if fallen else None)
def loose(b, rows):
    """Planks on the ground: where, which way, how long"""
    for p, turn, l in rows: b.add(block((-l / 2, l / 2), (-.7, .7), (-.15, .15)), grain(PLANK), put(p, turned(('x', 5), ('y', 3), ('z', turn))), fine=.8)

def window_(c, u, v): pane_window(2.5, 3.6, 2, 2, rgb(110, 122, 132), rgb(58, 52, 46), lit=True)(c, u, v)
def window_out(c, u, v): pane_window(2.5, 3.6, 2, 2, out=True)(c, u, v)
def cabin(b, state):
    hurt, ruin = b.hurt, b.ruin; r = 6.55; b.box((-r - .45, r + .45), (-r - .45, r + .45), (FLOOR - .55, FLOOR + .1), grain(LEG * 1.1), w=.12, fine=.5); glass_ = lambda s: window_out if ruin or hurt and s in (0, 3) else window_
    bites = {'whole': [], 'damaged': [(r, -r, 4.2, 21)], 'ruin': [(r, -r, 6.2, 18.4), (-r, r, 4.4, 22)]}[state]; holes = [opening(s, r, 2.5, 21.6 - 1.7 * ruin, 25.2 - 1.7 * ruin, deep=.45, fill=glass_(s), frame=.4) for s in range(4)]
    b.walls(square(r), (FLOOR, EAVES_ + (.3 if not ruin else -2.2)), .5, holes, bites, trim=TRIM, inside=rgb(44, 34, 26), seed=3); b.share(block((-.42, .42), (-.42, .42), (FLOOR, EAVES_ - 3. * ruin)), grain(LEG * .9), [put((x * (r - .05), y * (r - .05), 0)) for x, y in LEGS if not any(math.hypot(x * r - q[0], y * r - q[1]) < q[2] for q in bites)], fine=.8)
    hurt and b.floor(square(r - .5), FLOOR + .4, rgb(46, 36, 28), fine=.3); b.held and nailed(b, [on_wall(square(r), s, r, 21.3, .1) for s in range(4)], 2.6, 4.2, 3, 6)
    holes_ = {'whole': {}, 'damaged': {0: [(1.5, 2.6, (1.8, 1.6))]}, 'ruin': {0: [(.7, 2.8, (2.3, 1.9))], 2: [(-1.8, 2.6, (1.8, 1.5))]}}[state]; low, high = square(7.5, EAVES_), square(.35, APEX)
    held = b.lean
    if ruin: b.on('body', lean=held @ SUNK)          # burnt through: it has sunk down over the box
    slopes(b, low, high, sheets if not ruin else charcoal, holes_, eave=.35, rafter=LEG * (.8 if not ruin else .35)); b.on('body', lean=held); b.winter and not ruin and white_roof(b, holes_)
    b.winter or ruin or b.rods([(V(*low[i]) * (.985, .985, 1) + (0, 0, .1), V(*high[i]) + (0, 0, .05)) for i in range(4)], .24, SHEET * .85, 5, fine=.5)
    dark = b.hurt; light_ = put((.4, 0, 33.5), turned(('y', 4))) if not ruin else put((-15.6, .6, 1.5), turned(('y', -24), ('z', 15)))
    if ruin: b.on('body')                                                 # it has fallen down and lies beside the ladder
    def drum(c): metal(DRUM, 4, .15)(c); q = np.hypot(c.b, c.c); on = (c.a > 1.3) * step(1.8, 1.68, q); c.lay(on, rgb(214, 216, 206) if not dark else DARK); c.glow = c.glow + (on * (0 if dark else 1))[:, None] * rgb(255, 246, 210); c.col = c.col * (1 - .25 * (1 - on) * (np.exp(-((c.a + .7) / .16) ** 2) + np.exp(-((c.a - .4) / .16) ** 2)))[:, None]; c.lies -= on
    b.add(lathe([(-1.7, 0), (-1.7, 1.7), (-1.5, 2.), (1.4, 2.), (1.6, 2.1), (1.6, 1.82), (1.4, 1.76), (1.4, 0)], 14, .06), drum, light_, fine=1.2)
    if ruin: return
    b.rods([((.4, s * 2.3, 33.5), (.4, s * 2.3, 31.2)) for s in (-1, 1)] + [((.4, -2.3, 31.3), (.4, 2.3, 31.3))], .22, DARK * 1.8, 4); dark or b.tube([(-1.5, 0, 31), (-1.5, 0, 39.4)], [.2, .11], DARK * 2, 4, fine=.4)

def white_roof(b, holes):
    """In winter: thick snow on the roof, a little over its edge, open where a shell has gone through"""
    rows = [square(7.55, EAVES_ - .3), square(7.85, EAVES_), square(7.8, EAVES_ + .45), square(7.3, EAVES_ + .85), square(1.1, APEX + .4)]
    for i in range(4):
        for lo, hi in zip(rows, rows[1:]): M, q = side_frame(lo, hi, i); b.add([panel(M, q, [ragged(x, y - .5, V(*r) * 1.2, 3 + i + k, 10) for k, (x, y, r) in enumerate(holes.get(i, ()))] if hi is rows[-1] else ())], white(b))
    b.add([panel(put((0, 0, APEX + .4)), square(1.1))], white(b), fine=.5)
def fallen(b):
    """Two legs still stand crooked over a heap of boards, a piece of the roof on top"""
    beams(b, [((-8.4, -8.2, -1), (-9.6, -5.6, 14.6)), ((8.3, 8.4, -1), (6.4, 9.8, 11)), ((8.2, -8.3, -1), (10.6, -8.6, 5.2)), ((-11, 4, .5), (3, 9, 3.6)), ((-3, -12, .5), (8, -3, 4.4)), ((2, 12.5, .5), (-12, 11, .7)), ((12, -3, .4), (4, 3, 5.4)), ((-9, -2, .4), (4, -10, 2.6))], .9)
    b.heap((0, 0, 0), (9.4, 8.8), 3.4, grain(PLANK * .5), 3, 12, fine=.6); M = put((1.2, .8, 3.2), turned(('x', 20), ('y', -15), ('z', 24))); b.on('body', lean=M); slopes(b, square(7.1, 0), square(.35, 3.2), sheets, {1: [(.5, 3.2, (2.2, 1.9))]}, eave=.35, gone=(3,), rafter=LEG * .8); b.on('body')
    for x, y, z, turn, tilt, gone in ((-7.6, -4.5, 1.4, 250, 26, 2), (7.6, -6.5, 1.6, 318, 30, 1)):      # two walls of the cabin, lying
        M = put((x, y, z), turned(('x', -90 + tilt), ('z', turn))); b.on('body', lean=M @ put((0, 0, -6))); b.walls([(-5.4, 0), (5.4, 0)], (0, 11.5), .45, [opening(0, 5.4, 2.5, 5, 8.6, deep=None, frame=.4)], [(5.4 if gone == 1 else -5.4, 0, 4.4, 4)], closed=False, trim=TRIM, seed=gone); b.on('body')
    loose(b, [((-12, 8, .4), 30, 6), ((12, 6, .4), 110, 6.4), ((3, -14, .4), -8, 7), ((-15, -2, .4), 80, 5), ((8, 13, .4), 20, 5), ((14, -11, .4), 50, 5)]); b.litter((0, 0, .1), (18, 16), 40, (.9, 2.8), (PLANK * .8, SOOT * 1.8, SHEET, PLANK * 1.15), 5, flat=14); b.casts(ring(8, 8), (-1, 3.4))

WIRE = ['BARBWIRESM_B', 'BARBWIRESM_W', *(f'BWRSM_DK{i}' for i in ('', '01', '02', '03'))]
KEEP = [f'HOUSECOLOR{i}' for i in ('01', '02', '03', '04')] + ['POLE'] + ['SNDBG', 'SNDBG01', 'SNDBG02', 'SNDBG03', 'SNDBG_D', 'SNDBG_D02', 'SNDBG_D03', 'SNDBG_D04']
HIDDEN = {'whole': ['CBTOWER'], 'damaged': ['DAMAGE BITS03', 'PMTOWER', 'PMTOWER2'], 'ruin': ['PMTOWER2', 'DAMAGE BITS03'], 'rubble': ['OBJECT01', 'DAMAGE BITS03', 'DAMAGE BITS04']}
KINDS = {'cbtower': make}
replaces = names
