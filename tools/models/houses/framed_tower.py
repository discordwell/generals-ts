# The framed tower (AsianOffice02): a plain high block all of black steel frames with tall pale panes between them, four wide and three high; its flat roof of dusky red lies deep in a black rim, with a low house and a mast on it; below it a broad hall with the same rim. Broken, its upper half lies askew in its frame
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnhongk03', False, 'gd'); BLACK, GLASS__, DUSK, STONE, WOODEN = rgb(24, 31, 34), rgb(164, 170, 164), rgb(116, 100, 104), rgb(146, 144, 156), rgb(170, 150, 110)
LEVELS = [17.6, 46.4, 75.2, 104, 110]; HALL, SHAFT = oblong(-40, 40, -40, 40), oblong(-30.4, 30.4, -29.8, 29.8)
def field_(top=False, seed=3):
    """One field of the frame: a tall pane with fine lines of blinds, the steel round it standing out dark"""
    def f(c, u, v, w, h):
        a = v / h; c.lay(c.all, mix(GLASS__ * V(.54, .72, .76), GLASS__ * 1.1, step(-.1, 1.1, a + .22 * np.sin(u / w * 2.6 + seed))), .4); blotch(c, 1.07, .9, .06, seed); c.col = c.col * (1 - .05 * step(.4, .8, ridges(v, 2.2)))[:, None]; c.lay(.34 * field(u, v, 1.4, w - 1.4, h * .1, h * .32, 3.) , GLASS__ * .55)
        if now['much']: wild = cloud(c.P, .13, 31, 4) + .3 * (men.noise(c.P, .7, 7) - .5); gone = step(.0, .025, wild - .56 - .3 * (.42 - now['much'])); c.lay(gone, DARK * .55, .9); c.lay(.8 * band(-.03, .0, wild - .56 - .3 * (.42 - now['much']), .008), GLASS__ * 1.25)
        e = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v)); c.lay(step(1.75, 1.6, e), BLACK, .55); c.lay(.6 * band(1.05, 1.3, e, .05), BLACK * 2.6); c.lies -= 1
    return f
def hall(door, seed=3):
    def f(c, u, v, w, h):
        plaster(STONE, seed, h, .4)(c); glazed(c, u, v, (1.3, w - 1.3, 2.6, h * .66), (2, 1), rgb(50, 60, 68), .4, BLACK * 1.3, 0, seed=seed, tone=1.5); joints(c, (w, u, 0), dark=.35, wide=.3); c.lay(band(h * .72, h * .8, v, .1), STONE * .7)
        if door: c.lay(field(u, v, 1.3, w - 1.3, 0, h * .66), BLACK * .9); glazed(c, u, v, (1.9, w - 1.9, .3, h * .6), (2, 1), rgb(74, 90, 98), .35, BLACK * 1.4, 0, seed=6)
    return f
TILES = {'p': (field_(), None), 'q': (field_(seed=6), None), 't': (field_(True, 5), None), 'h': (hall(False), None), 'd': (hall(True), None)}
def kind(i, j, n, s): return 't' if s == 3 else 'pq'[(i + j + s) % 2]
TOP = sheet(DUSK, DUSK * .8, 4, .7)
SHAFT_ = Block(SHAFT, LEVELS, kind, TILES, 15.2, TOP, plaster(BLACK * .9, 4), .05, seed=4, inside=rgb(92, 88, 88)); STUMP = Block(SHAFT, LEVELS[:3], kind, TILES, 15.2, TOP, plaster(BLACK * .9, 4), .02, seed=4, inside=rgb(92, 88, 88))
HALL_ = Block(HALL, [0, 17.6], lambda i, j, n, s: 'd' if j == n // 2 else 'h', TILES, 8.9, TOP, plaster(BLACK, 4), .05, rooms=False)
WOUNDS = {'damaged': dict(shaft=[(-31, -30, 15, 84)], hall=[(38, -40, 9, 6)]), 'ruin': dict(shaft=[(0, 0, 64, 30), (-30, -34, 34, 18)], hall=[(-40, -38, 24, 1), (36, 40, 12, 4)])}
BURNT = {'damaged': [(-30, 6, 60, 15), (8, -30, 66, 16), (30, 10, 36, 14), (-8, 30, 70, 15), (-18, -18, 110, 14), (12, 20, 110, 9), (-20, -40, 10, 10), (40, 12, 10, 9)], 'ruin': [(-34, 0, 44, 22), (10, -30, 60, 20), (30, 6, 70, 20), (0, 30, 60, 20), (-10, -14, 108, 22), (0, -38, 18, 16), (38, 10, 16, 14), (-38, 20, 16, 14)]}
def askew(points, M): return solid([v_lean(M, np.c_[flatly(SHAFT) * .88, np.full(4, z)]) for z in points], 0)

def make(state='whole'):
    ruin = state == 'ruin'; b, up = house('cbnhongk03', state, {'hall': HALL_, 'shaft': STUMP if ruin else SHAFT_}, WOUNDS, (HALL, None), BURNT.get(state, ()), True, .45 if ruin else .8, colour=STONE * .8)
    if state == 'rubble':                                                # fields of its frame lie crosswise over the heap
        for x, y, z, l, t, p in ((-8, -14, 15, 30, 20, 34), (16, 10, 13, 28, 130, 26), (-20, 18, 12, 26, 250, 40), (26, -22, 9, 20, 300, 48)): b.add([panel(np.eye(4), oblong(-l / 2, l / 2, -l * .46, l * .46)), panel(put((0, 0, -.5)), oblong(-l / 2, l / 2, -l * .46, l * .46), (), True)], lambda c, l=l: field_(seed=3)(c, (c.a + l / 2) % 15, c.b + l * .46, 15, l * .92), put((x, y, z), turned(('x', p), ('z', t))), fine=.8)
        strew(b, HALL, 40, 4, (1.4, 3.4), (BLACK * 1.6, GLASS__ * .7, BROKEN * .8)); return b
    rims = lambda plan, z, bites=(): b.walls(inset(np.c_[flatly(plan), np.zeros(4)], V(0, 0, 1), -.3, False)[:, :2], (z - 1.5, z + 2.6), 2.4, (), bites, low=z, paint=plaster(BLACK * 1.1, 4), fine=.7); rims(HALL, 17.6, [(*q[:3], 15) for q in WOUNDS.get(state, {}).get('hall', ())]); ruin or rims(SHAFT, 110, [(*q[:2], q[2] * .9, 108.6) for q in WOUNDS.get(state, {}).get('shaft', ())])
    def crown(z=110):
        b.walls(oblong(-15, 15, -15, 15), (z - .5, z + 6.6), 1, paint=plaster(DUSK * 1.16, 5, z + 7), fine=.7); b.roof(oblong(-15, 15, -15, 15), z + 6.2, .8, .9, paint=sheet(DUSK * 1.2, DUSK, 6), edge=plaster(DUSK * 1.35, 4), fine=.5)
        for x, y, l, w, h in ((-7.6, -.2, 4.6, 17, 3.4), (-3.4, -4.6, 7, 6.6, 4.6)): plant(b, (x, y, z + 6.2), (l, w, h), 0, WOODEN)
    if ruin:                                                             # the upper half has slid off its stump: it leans over the corner where the wall has gone, its frame still holding it
        M = put((-12, -12, 34), turned(('y', -17), ('x', 13), ('z', 7))) @ put((11, 11, -46)); b.lean = M; since = len(b.pieces)
        block(b, SHAFT, [44, *LEVELS[2:]], kind, TILES, 15.2, [(30, -32, 30, 62), (-32, 31, 20, 80), (2, -31, 11, 88)], (), TOP, plaster(BLACK * .9, 4), 2.6, inside=rgb(84, 80, 80), seed=6, rooms=False); crown(); b.lean = np.eye(4)
        for z0, z1 in ((48, 75.2), (75.2, 106)): b.cast.append(askew((z0, z1), M))
        for x, y, z, l, t, p in ((-33, -34, 17, 17, 30, 34), (-22, -38, 8, 15, 100, 18), (30, -33, 18, 14, 70, 40), (34, 30, 18, 12, 10, 26)):       # fields of the frame that have come off
            F = put((x, y, z), turned(('x', 90 - p), ('z', t))); b.add([panel(np.eye(4), oblong(0, l, 0, l * .9)), panel(put((0, 0, -.5)), oblong(0, l, 0, l * .9), (), True)], lambda c, l=l: (field_(seed=3)(c, c.a, c.b, l, l * .9), c.lay(.0 * c.all, DARK)), F, fine=.8)
        strew(b, HALL, 50, 5, (1.4, 3.6), (BLACK * 1.5, GLASS__ * .8, BROKEN * .8))
        b.rods([((-44 + 88 * t, -41 - 3 * s, .5), (-38 + 88 * t, -42 + 2 * s, 1 + 9 * k)) for t, s, k in ((.1, 1, .6), (.3, -1, .2), (.55, 1, .8), (.8, -1, .3))], .5, BLACK * 1.3, 4); return b
    crown(); b.tube([(6, 7.2, 116), (6, 7.2, 143.6)], .5, STEELY * .8, 6, fine=.5); b.hurt and strew(b, HALL, 34, 5, (1.2, 3.2), (BLACK * 1.5, GLASS__ * .8, BROKEN * .8)); return b
