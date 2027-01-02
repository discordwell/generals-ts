# China's listening post in a town (cbnspypost): a low house of dressed stone under a steep brown roof that is cut off flat, a strip of the army's colour along its eaves, a porch of rough stone and a side room under grey corrugated sheets, and on the roof a lattice mast with two white drums and a long aerial, by which it is known from afar. The red boards on its walls have no writing.
from houses.river_parts import *

KHAKI, BROWN, LEAD, WHITE, CLOTH, TEAL, GREYTIN = rgb(186, 162, 108), rgb(112, 80, 48), rgb(96, 98, 98), rgb(206, 204, 196), rgb(206, 26, 16), rgb(112, 148, 142), rgb(150, 150, 138)
X0, X1, Y0, Y1, TOP = -19.3, 18.9, -13.6, 21.3, 24.4                     # its walls, and how high its flat roof lies
EAVE, CROWN = box(-21, 20.4, -15.3, 22.9), box(-13.4, 12.8, -7.4, 15.2)   # the outline of the roof below and above
MAST, PORCH, ROOM = V(-8.1, -2.7), (18.6, 26.2, -10.2, 6), (-16.8, 1.2, -19.9, -13.2)
ALL_ROUND = [(x, Y0, 9.5, 2.2, 17) for x in (-16, 7.7, 14.5)] + [(X1, y, 9.5, 2.2, 17) for y in (-9, 4, 17.5)] + [(x, Y1, 9.5, 2.4, 17) for x in (14.9, -7.5, -15)] + [(X0, y, 9.5, 2.2, 17) for y in (17.3, -4.7, -10.2)]          # where the fire has come out of its windows
FOOT = [(x, y, z, w, z + 14) for x, y, z, w in ((-10, Y0, -2, 4.4), (11, Y0, -3, 5), (X1, -12, -2, 4), (X1, 8.5, -4, 5), (X1, 20, 0, 4), (8, Y1, -3, 5.4), (-16, Y1, -1, 5), (X0, 11, -3, 5.4), (X0, -12, -2, 4.6), (26, -8.5, 0, 3.4), (26, 4.5, -2, 3), (20, -10.2, 0, 4), (-12, -20, 0, 4), (-1.5, -20, -2, 4))]          # and where it has gone up the walls from the ground
POST = dict(
    whole=dict(),
    damaged=dict(fires=[(-6, 7, 24, 6.5), (16, 2, 21, 6.5), (-3, -11, 21, 6.5), (8, 18, 21, 6), (-17, 9, 20, 6), (27, 4, 14, 3.5), (-9, -18, 14, 4)], tongues=[(x, y, z, 1.5 * w, end) for x, y, z, w, end in ALL_ROUND] + FOOT, holes={1: (5, 4.9, (8.4, 4.4), 5), 0: (-8, 5, (7.4, 4.2), 8), 3: (4, 5, (7, 4.), 11), 2: (-5, 5, (7.4, 4.), 14)}, lean=7.),
    ruin=dict(fires=[(-2, -8, 22, 9), (13, 14, 20, 9), (-4, 5, 22, 8), (16, 0, 19, 8), (-17, 15, 19, 8), (26, -4, 14, 5), (-9, -18, 14, 6)], tongues=[(x, y, z, 1.5 * w, end) for x, y, z, w, end in ALL_ROUND] + FOOT, holes={1: (6, 5, (9, 4.6), 5), 0: (-9, 5, (8, 4.4), 8), 2: (8, 5, (7.6, 4.2), 11), 3: (-4, 5, (7, 4.), 14)}, lean=15., sunk=[(0, 4, 21, 18, 5.5)]),
    rubble=dict(fires=[(-2, 3, 1, 15), (21, 1, 3, 7), (-8, -17, 3, 8)], tongues=[(x, y, z, 1.8 * w, 16) for x, y, z, w, _ in ALL_ROUND] + FOOT))

def dressed(base, size=(3.4, 1.7), odd=.10, dark=.24, seed=5):
    """Stones in courses, each a little lighter or darker than the next"""
    def paint(c): row = np.floor(c.s / size[1]); u = c.t + size[0] / 2 * (row % 2); c.lay(c.all, base, .9); c.col = c.col * (1 + 2 * odd * (chance(np.floor(u / size[0]), row, seed=seed) - .5))[:, None]; joints(c, (size[1], c.s, 0), (size[0], u, 0), dark=dark, wide=.2)
    return paint
def walls_(c):
    """Dressed stone with the rain of years below the eaves, darker and greener at its foot"""
    up = np.abs(c.N[:, 2]) < .6; dressed(KHAKI)(c); blotch(c, 1.10, .80, .12, 4, .9); streaks(c, 17, .5, rgb(92, 82, 58)); c.lay(.35 * step(13.5, 17, c.z) * up, rgb(84, 74, 52)); c.lay(.6 * step(5., .5, c.z + 2.5 * (cloud(c.P, .35, 6, 3) - .5)) * up, rgb(96, 88, 64))
def rough_(c):
    """The porch: stones as they were found, brown, grey and yellow, in mortar"""
    row = np.floor(c.s / 1.9 + .35 * (men.noise(np.c_[c.t * .4, c.s * 0, c.s * 0], 1., 4) - .5)); u = c.t / 2.7 + chance(row, row * 0, seed=3); d = np.minimum(np.abs(u - np.round(u)) * 2.7, np.abs(c.s / 1.9 - np.round(c.s / 1.9)) * 1.9); who = chance(np.floor(u), row, seed=8); tones = np.array((rgb(112, 86, 48), rgb(150, 124, 76), rgb(92, 78, 54), rgb(170, 148, 98), rgb(126, 104, 68))); c.lay(c.all, V(0, 0, 0), .95); c.col = tones[np.clip(who * 5, 0, 4).astype(int)] * (.82 + .36 * cloud(c.P, .8, 5, 2))[:, None]; c.col = c.col * (1 - .5 * np.exp(-(d / .22) ** 2))[:, None]; c.lay(.45 * step(3.5, .3, c.z), rgb(74, 66, 48))
def tealdoor(wide, high):
    """A steel door, pale blue-green, in a light frame"""
    def paint(c, u, v): d = np.minimum(np.minimum(u, wide - u), high - v); c.lay(c.all, TEAL, .6); blotch(c, 1.1, .82, .4, 5); c.col = c.col * (1 - .28 * band(.9, 1.15, d, .1) - .35 * step(.12, .04, np.abs(v - high * .55)))[:, None]; c.lay(step(.45, .3, d), rgb(178, 176, 160)); c.lay(.5 * step(1.6, 0, v), rgb(78, 74, 60))
    return paint
def slope_(c):
    """Brown boards that run up the roof, a batten over each joint"""
    i = np.floor(c.a / 3.5 + .5); d = c.a - i * 3.5; concrete(BROWN, None, None, 7)(c); c.col = c.col * (.84 + .32 * chance(i, seed=7))[:, None]; blotch(c, 1.2, .78, .11, 9, .9); c.col = c.col * (1 + .34 * step(.5, .3, np.abs(d)) - .42 * np.exp(-((d - .72) / .28) ** 2))[:, None]
def strip_(c): army(c); c.lies -= 1                                     # no snow on it, or nobody knows whose the house is
strip_.army = True
def inner_(c):
    """The walls of its rooms: the same concrete under soot that has gone up them"""
    concrete(KHAKI * .74, (6.4, 3.4), None, 5)(c); blotch(c, 1.1, .7, .14, 6, .9); c.lay(.85 * step(.44, .60, cloud(c.P * V(1, 1, .5), .13, 12, 3) + .10 * step(12, 3, c.z)), CHAR)
def flat_(c): concrete(rgb(60, 59, 57), (7, 7), None, 8)(c); blotch(c, 1.22, .74, .12, 3, .9)
def board_(c):
    """A plain red board in a golden line and nothing else"""
    c.lay(c.all, CLOTH, .9); blotch(c, 1.06, .90, .2, 3); d = np.minimum(np.abs(c.a).max() - np.abs(c.a), np.abs(c.b).max() - np.abs(c.b)); c.lay(.85 * band(.55, .95, d, .08), rgb(214, 160, 52)); c.lay(step(.34, .22, d), rgb(122, 30, 20)); c.lies -= 2; c.bare = c.all
def drum(b, M, r=4.5, deep=3.8):
    """A white drum, by which one knows the post. Of a hit house it stays white, with black soot over a part of it that runs out in tongues"""
    def skin(c):
        metal(WHITE, rust=.15)(c); c.lay(.35 * band(r * .5, r * .56, np.hypot(c.b, c.c), .06) * (c.LN[:, 0] > .8), LEAD)
        if b.hurt: n = .62 * (c.b * .75 + c.c * .55) / r + 1.5 * (cloud(np.c_[c.a * .3, (c.b * .75 + c.c * .55) * .12, (c.b * .55 - c.c * .75) * .42], 1., 7, 3) - .5); c.lay(.5 * step(-.02, .22, n), rgb(120, 110, 98)); c.lay(.95 * step(.16, .36, n), COAL); c.burnt_out = True
        c.lies -= .5
    b.round([(0, 0), (0, r * .8), (.5, r * .97), (deep - .2, r), (deep, r - .2), (deep - .25, r - .45), (deep - .25, 0)], M, skin, 16, w=0, fine=.8)
def slatted(b, at, size, n=5, turn=0, tone=rgb(176, 177, 172)):
    """A cooling unit: a white steel box with bold black slits over all of its top and its long sides, so broad that one sees them from any height. at: the middle of its foot; n: how many slits"""
    x, y, h = V(*size) / (2, 2, 1); bare = metal(tone, rust=.3)
    def skin(c):
        bare(c); up, end = np.abs(c.LN[:, 2]) > .6, np.abs(c.LN[:, 0]) > .6; v, high = np.where(up, c.b + y, c.c + h / 2), np.where(up, 2 * y, h); m = np.where(up, n, max(2, round(n * h / (2 * y)))); q = (v - .45) / (high - .9) * m; i = np.floor(q); slit = band(.17, .80, q - i, .05) * (i >= 0) * (i < m) * step(.45, .6, x - np.abs(c.a)) * ~end
        c.lay(.97 * slit, VOID * 1.4); c.col = c.col * (1 - .25 * band(.80, .95, q - i, .05) * (i >= 0) * (i < m) * ~end)[:, None]; c.lies -= 1.2 * slit
    b.box((-x, x), (-y, y), (0, h), skin, at=[put(at, turned(('z', turn)))], w=.15, fine=1.3)
def tower(b, at, lean, drums=(1, 2), top=True, iron_=None):
    """The mast: four legs with bars across, drums at two heights, above it one long aerial"""
    held = b.lean; b.on('body', lean=held @ at @ lean); iron_ = iron_ or metal(rgb(84, 86, 88), rust=.25 + .3 * b.hurt); b.truss((0, 0, 0), (0, 0, 26.2), 7.4, 3.1, 5, .42, iron_, fine=.5); b.box((-1.9, 1.9), (-1.9, 1.9), (25.9, 26.8), iron_)
    if top: b.mast((0, 0, 26.6), 25.2, .5, metal(rgb(128, 128, 124), rust=.2), ball=False)
    if 1 in drums: drum(b, put((1., -1.9, 20.5)))
    if 2 in drums: drum(b, put((.4, 2.1, 12.9), LEFT), 4.5, 3.4)
    b.on('body', lean=held)
def splintered(c): k, who = splinters(c, 1.25, 4); c.lay((who > .45) * (1 - k), np.array((rgb(132, 128, 118), rgb(92, 90, 84), rgb(66, 62, 58)))[np.clip((who - .45) / .55 * 3, 0, 2).astype(int)])
def crown(b, holes, strip=True):
    """The roof: four steep sides with a pale rib on each corner and a rim round the flat field above"""
    e, t = ([(*p, z) for p in plan] for plan, z in ((EAVE, 17.3), (CROWN, TOP)))
    for i in range(4):
        j = (i + 1) % 4; M, q = plane([e[i], e[j], t[j], t[i]]); h = holes.get(i); cuts = [ragged(q[:, 0].mean() + h[0], h[1], h[2], h[3], 13, .5)] if h else []
        if h:                                                            # below the hole lies what has fallen in: grey rubble on black
            b.add([panel(put((0, 0, -.5)), cuts[0] * 1.)], lambda c: (c.lay(c.all, COAL), splintered(c)), M, fine=.9)
        b.add([panel(np.eye(4), q, cuts)] + [rim(np.eye(4), c, .7, False) for c in cuts], slope_, M, fine=.9); tone = plank(rgb(178, 168, 146), 4, .2)
        n = 4 if b.hurt else 1; E, T = V(*e[i]), V(*t[i]); [b.bar(E + (T - E) * k / n, E + (T - E) * (k + 1) / n, [(-.75, -.2), (.75, -.2), (.55, .4), (-.55, .4)], tone, w=.1, fine=.7) for k in range(n)]; m = 5 if b.hurt else 1
        for (A, B), lower, paint, o in (((e[i], e[j]), True, strip_ if strip else tone, [(-.5, -1.), (.8, -1.), (.5, .45), (-.5, .45)]), ((t[i], t[j]), False, tone, [(-.7, -.2), (.7, -.2), (.7, .75), (-.7, .75)])):
            A, B = V(*A), V(*B); [b.bar(A + (B - A) * k / m, A + (B - A) * (k + 1) / m, o, paint, w=.12, fine=.8) for k in range(m)]
    k = 5; u, v = np.meshgrid(np.linspace(-13.2, 12.6, k), np.linspace(-7.2, 15, k), indexing='ij'); b.add([grid(np.stack([u, v, 0 * u + TOP - .5], -1), np.broadcast_to(V(0, 0, 1), (k, k, 3)))], flat_, fine=.8)
def make(state):
    w = POST[state]; b = House('cbnspypost', state, walls_, 'INNERTWR,OUTERTWR,DEBRIS01,OUTER WALLS,INNERWALLS', w.get('fires', ()), points=512, singed=(.14, .3, .5), tongues=w.get('tongues', ()), bare=.45, bright=dict(whole=1.06, damaged=1.10, ruin=1.09).get(state, 1.32), dust=rgb(120, 108, 80), dusty=.3); b.replaces, b.keep = [names('cbnspypost', state)[0]], []; hurt, ruin, flat = state != 'whole', state == 'ruin', state == 'rubble'; grey, plan = metal(LEAD, rust=.4), box(X0, X1, Y0, Y1); pane_ = lambda c, u, v: (glass(c, u, v, 3.4, 4., (3, 1), False), np.multiply(c.col, .8, out=c.col)); sheets_ = sheets(GREYTIN, 1., .88, 1.1, rust=.3, furrow=.6)
    if flat: return fallen(b, grey, sheets_)
    look_ = [opening(s, a, 3.4, 8, 12, fill=pane_, frame=.5, deep=.45 if not hurt else None) for s, a in ((0, 27), (0, 33), (1, 27.4 - 23.4), (2, 3.2), (2, 34.), (3, 4), (3, 26), (3, 31.5))]
    b.walls(plan, (-3, 17.2), 1.2, look_, (), paint=walls_, inside=inner_, fine=.9)
    if hurt:                                                             # burnt out: black behind each window
        for q in look_: a, e = V(*plan[q.side], 0), V(*plan[(q.side + 1) % 4], 0); d = unit(e - a); b.add([sunless(panel(put((0, 0, -.6)), box(-1.9, 1.9, -.2, 4.2)))], void, put(a + d * q.at + V(0, 0, q.low), np.stack([d, V(0, 0, 1), V(d[1], -d[0], 0)], 1)), fine=.4)
    # The porch of rough stone before its door, and the side room, each under grey corrugated sheets
    x0, x1, y0, y1 = PORCH; b.side((x0, y0), (x1, y0), [(0, 16), (x1 - x0, 13.4)], -2, paint=rough_); b.side((x1, y0), (x1, y1), 13.4, -2, [(8.4, 1.1, 5.4, 10.2, tealdoor(5.4, 10.2) if not hurt else void, .7)], rough_, trim=plank(rgb(176, 170, 148), 5, .1)); b.side((x1, y1), (x0, y1), [(0, 13.4), (x1 - x0, 16)], -2, paint=rough_)
    b.tin([(x1 + 1.5, y0 - .9, 13.), (x1 + 1.5, y1 + .9, 13.), (x0, y1 + .9, 16.5), (x0, y0 - .9, 16.5)], 3, 1, sheets_, 4, .26, eave=.3, seed=4, slack=1 + 2 * hurt, gone=[(1, 0)] if ruin else (), loose={(2, 0): (.6, -1.8, .6, ('z', 12), ('x', -5))} if hurt else None)
    x0, x1, y0, y1 = ROOM; b.side((x0, y1), (x0, y0), [(0, 15.4), (y1 - y0, 12.8)], -2, paint=walls_); b.side((x0, y0), (x1, y0), 12.8, -2, [(3.9, .4, 4., 9.4, tealdoor(4., 9.4) if not hurt else void, .5), (14.6, 8.2, 3.6, 3.2, void if hurt else sash(3.6, 3.2, (2, 1), rgb(128, 116, 92), 0), .4)], walls_); b.side((x1, y0), (x1, y1), [(0, 12.8), (y1 - y0, 15.4)], -2, paint=walls_)
    b.tin([(x0 - .9, y0 - 1.3, 12.5), (x1 + .9, y0 - 1.3, 12.5), (x1 + .9, y1, 16.), (x0 - .9, y1, 16.)], 3, 1, sheets_, 4, .26, eave=.3, seed=6, slack=1 + 2 * hurt, gone=[(2, 0)] if ruin else (), loose={(0, 0): (-.5, -1.9, .6, ('z', -13), ('x', -5))} if hurt else None)
    b.box((18, 32.8), (-6.2, 1.2), (-2, 1.1), concrete(rgb(150, 142, 122), (5, 5)), fine=.8); b.rods([((x, y, 1), (x, y, 4.6)) for x in (28, 32.3) for y in (-5.8, .8)] + [((28, y, 4.5), (32.3, y, 4.5)) for y in (-5.8, .8)], .2, grey, 5) if not hurt else None
    for at, turn, wide, high, gone in (((3.3, Y1 + .28, 9.8), 180, 18.6, 7., False), ((X0 - .28, 10.3, 9.3), -90, 10.6, 5.8, ruin), ((X1 + .28, 11.9, 9.3), 90, 11.2, 6.2, False), ((-3.8, ROOM[2] - .25, 3.6), 0, 7., 6.2, False)):
        if not gone: b.add(solid([[(x, y, z) for x, y in ((-wide / 2, -high / 2), (wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2))] for z in (-.15, .18)], .08), board_, put(at, turned(('x', 90), ('y', (9 if hurt else 0) * (1 if at[0] < 10 else -1)), ('z', turn))), fine=.9)
    since = b.now(); crown(b, w.get('holes', {})); steel = metal(rgb(142, 146, 148), rust=.3); slatted(b, (5.6, 8.6, TOP - .5), (7.2, 5.4, 3.4)); slatted(b, (-10, 5.4, TOP - .5), (5., 4.4, 3.2), 4); b.box((.4, 4.4), (-1.6, 2.2), (TOP - .5, 27), lambda c: (steel(c), blotch(c, 1.3, .7, 1.1, 5, .8)), fine=.8)          # two cooling units and a steel box
    for x, y, h, (ahead, left) in ((-9.5, 12, 50, (-.24, .10)), (-6.5, 8.6, 42, (.10, .34)), (.6, 11.9, 41, (.42, .20)), (3.5, 11.9, 36, (.5, -.16))): d = (h - TOP) * (hurt + .8 * ruin); b.rod((x, y, TOP - .7), (x + d * ahead, y + d * left, h - .22 * d * math.hypot(ahead, left)), .3 if h > 45 else .24, metal(rgb(134, 134, 130)), 5, fine=.4)
    if 'sunk' in w:
        from houses.river_houses import sunk
        b.bend(since, sunk(w['sunk'], 14, TOP))
    down = 3.4 if ruin else 0; tower(b, put((*MAST, TOP - .6 - down)), put((0, 0, 0), turned(('x', w.get('lean', 0) * .45), ('y', -w.get('lean', 0)))), (2,) if ruin else (1, 2))
    if ruin: drum(b, put((2, -1, 22.2), turned(('y', -58), ('z', 30))))
    b.cast.append(solid([[(x + MAST[0], y + MAST[1], z) for x, y in box(-r, r, -r, r)] for r, z in ((2.9, TOP), (1.2, 50))], 0)); b.cast.append(solid([[(x + MAST[0], y + MAST[1], z) for x, y in box(-r, r, -r, r)] for r, z in ((.35, 50), (.2, 74.5))], 0)) if not ruin else None
    b.cast.append(solid([[(*(np.array(p) * .97), z) for p in plan_] for plan_, z in ((EAVE, 16.9), (CROWN, 23.6 - 4 * ruin))], 0))
    for c, r in ((V(-5.1, -4.6, 44.8), 4.1), (V(-7.7, 1.2, 37), 4.1)): ruin or b.casts([(c[0] + r * .8 * math.cos(a), c[1] + r * .5 * math.sin(a)) for a in np.arange(8) * np.pi / 4], (c[2] - r * .8, c[2] + r * .8))
    if hurt: at_foot(b, 1 + ruin)
    b.casts(box(X0 + .4, X1 - .4, Y0 + .4, Y1 - .4), (-2, 16.8)); b.casts(box(18, 25.8, -9.8, 5.6), (-2, 13)); b.casts(box(-16.4, .8, -19.5, -13), (-2, 12.4)); return b

def stone_(c): dressed(KHAKI * .9, (2.4, 1.5))(c); c.lay(.8 * step(.50, .62, cloud(c.L, .5, 3, 2)), COAL); c.lies += .2
def at_foot(b, much):
    """What has come off the house lies round it: black ash, and pale broken stones on it"""
    for i, (x, y, rx, ry) in enumerate([(24, 11, 6, 5), (-11, 25.5, 9, 4), (9, -18.5, 7, 4.5), (-23.5, -2, 4.5, 9), (11, 26.5, 8, 4)][:3 if much < 2 else 5]): b.cinders((x, y), (rx, ry), i + 3, .3 + .2 * much, n=8); b.chunks((x, y, .1), (rx * 1.1, ry * 1.1), 6 + 2 * much, (1., 3.), stone_, high=.4, seed=i + 2)
    b.strew((24.5, 12, .5), (5, 4), 5, (plank(BROWN, 3), CHAR), (4, 8), .6, 7); b.strew((8, -19, .5), (6, 3), 5, (plank(BROWN, 3), CHAR), (4, 8), .6, 8)
def fallen(b, grey, sheets_):
    """Its walls stand as broken stumps with the holes of the windows in them, black with soot; the mast has fallen over them"""
    charred = lambda c: (dressed(KHAKI * .92)(c), blotch(c, 1.1, .7, .14, 4, .9), c.lay(.9 * step(.47, .60, cloud(c.P * V(1, 1, .45), .15, 12, 3) + .05 * step(3, 12, c.z)), COAL)); edge = lambda c: (c.lay(c.all, KHAKI * .55), blotch(c, 1.5, .5, .5, 3)); within = lambda c: (c.lay(c.all, rgb(58, 52, 44)), blotch(c, 1.5, .5, .16, 6, .9))
    def stump(a, e, heights, holes=(), skin=charred, low=-2.5, thick=1.3, seed=1):
        """One side, its upper edge in steps as its courses break"""
        long = math.dist(a, e); n = len(heights); g = np.random.default_rng(seed); u = np.r_[0, (np.arange(1, n) + g.uniform(-.3, .3, n - 1)) * long / n, long]; w = long / n; b.side(a, e, [(np.clip(q, 0, long), h + s) for i, h in enumerate(heights) for q, s in ((u[i] + (g.uniform(.02, .42) * w if i else 0), 0), (u[i + 1] - (g.uniform(.02, .3) * w if i < n - 1 else 0), g.uniform(-.9, .3)))], low, [(x, z, w, h, None, 0) for x, z, w, h in holes], skin, torn=edge, trim=False, inside=within, thick=thick, fine=.9, seed=seed)
    for i, (a, e, heights, holes) in enumerate((((X0, Y0), (X1, Y0), (16.8, 16, 13.4, 11.8, 7.6, 3.6, 3., 4.2, 8.8, 11.6, 14.2), [(24.5, 6.4, 3., 2.6), (34, 7.2, 3., 3.6)]), ((X1, Y0), (X1, Y1), (14.2, 12.4, 9.4, 4.8, 2.6, 5.4, 9.6, 12.2, 11.4, 9.8), [(4.4, 7., 3., 3.4), (25.4, 7.2, 3.2, 3.6)]), ((X1, Y1), (X0, Y1), (9.8, 11.6, 13.6, 14.8, 12.4, 8.8, 7.4, 10.8, 12.6, 14.8, 16.2), [(4, 7.2, 3., 3.6), (26, 7.2, 3., 3.2), (32, 7.2, 3., 3.6)]), ((X0, Y1), (X0, Y0), (16.2, 14.6, 11.4, 7.6, 5.2, 7., 10.4, 13.2, 15.4, 16.8), [(4.2, 7.2, 3., 3.6), (27, 7.2, 3., 3.4)]))): stump(a, e, heights, holes, seed=i + 1)
    x0, x1, y0, y1 = PORCH; stump((x0, y0), (x1, y0), (12.4, 10, 7.4), (), rough_, seed=5); stump((x1, y0), (x1, y1), (7.4, 9., 5., 1.4, 1.2, 4.6, 6.4), (), rough_, seed=6); stump((x1, y1), (x0, y1), (6.4, 8.6, 11), (), rough_, seed=7)
    x0, x1, y0, y1 = ROOM; stump((x0, y1), (x0, y0), (12.5, 11, 8), (), seed=8); stump((x0, y0), (x1, y0), (8, 9.4, 1.2, 1.2, 5, 7.4, 4.4), (), seed=9); stump((x1, y0), (x1, y1), (4.4, 6.6, 10), (), seed=10)
    b.tin([(27, -10.4, 3.6), (28, 1, 1.4), (20, 1.8, 9.6), (19, -9.6, 11.8)], 2, 1, sheets_, 4, .26, seed=4, slack=3, under=False); b.tin([(-17, -21.6, 2.4), (-6, -22, 4.4), (-5.4, -14, 11.4), (-16.4, -13.6, 9.4)], 2, 1, sheets_, 4, .26, seed=6, slack=3, under=False)
    b.floor(box(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1), .8, COAL, fine=.4); b.heap((-2, 5, .5), (15, 13), 3.6, lambda c: (c.lay(c.all, CHAR * .8), splintered(c), c.lay(.6 * step(.45, .6, cloud(c.P, .2, 9, 2)), COAL)), seed=9, n=14, fine=.7)
    b.chunks((-1, 4, 1.), (15, 14), 16, (1.6, 4.4), stone_, high=3, seed=5); b.strew((2, 3, 2.5), (13, 12), 10, (plank(BROWN, 3), CHAR), (5, 10), 2, 7)
    # The mast lies over the wall behind it, its foot torn off, both drums beside it; the long aerial has gone further than all the rest
    b.tower_(put((-8.5, 5, 3.4)), put((0, 0, 0), turned(('y', 83), ('z', -64)))); drum(b, put((9, 9, 4.6), turned(('y', -66), ('z', -40)))); drum(b, put((25, -14, 1.), turned(('y', -76), ('z', 120))))
    b.rod((3, 16, 2), (14, 25, 17.5), .32, grey, 5); b.rod((-25, 21, .6), (-4, 34, 1.), .34, grey, 5); b.rod((11, -4, 2), (15, 6, 18), .28, grey, 5)
    at_foot(b, 2); b.casts_ruin(); b.casts(box(18, 25.8, -9.8, 5.6), (-2, 4)); b.casts(box(-16.4, .8, -19.5, -13), (-2, 4)); return b

def _open(b):
    """Walls without a roof throw the shade of walls: four thin bodies, so that the sun falls in"""
    for x0, x1, y0, y1 in ((X0 + .1, X1 - .1, Y0 + .1, Y0 + .9), (X0 + .1, X1 - .1, Y1 - .9, Y1 - .1), (X0 + .1, X0 + .9, Y0, Y1), (X1 - .9, X1 - .1, Y0, Y1)): b.casts(box(x0, x1, y0, y1), (-2, 8))
House.casts_ruin, House.tower_ = _open, lambda b, at, lean: tower(b, at, lean, (), False, metal(rgb(196, 196, 190), rust=.15))
KINDS = kinds(cbnspypost=make)
SIZE = 512
