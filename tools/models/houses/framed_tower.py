# The framed tower (AsianOffice02): a plain high block all of black steel frames with tall dusky panes between them, four wide and three high; its flat roof of dusky red lies deep in a black rim, with a low house and a mast on it; below it a broad hall with the same rim. Hit, one corner has given way from top to middle and the whole roof slants down to it; in ruins it is half as high, open above, with its frame curling inwards
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnhongk03', False, 'gd'); BLACK, GLASS__, DUSK, STONE, WOODEN = rgb(24, 29, 35), rgb(146, 158, 160), rgb(100, 86, 93), rgb(146, 144, 156), rgb(164, 148, 114)
LEVELS = [17.6, 46.4, 75.2, 104, 110]; HALL, SHAFT = oblong(-40, 40, -40, 40), oblong(-30.4, 30.4, -29.8, 29.8)
def field_(top=False, seed=3):
    """One field of the frame: a tall pane with the fine upright lines of its blinds, the steel round it standing out dark"""
    def f(c, u, v, w, h):
        a = v / h; c.lay(c.all, mix(GLASS__ * V(.66, .74, .8), GLASS__ * 1.12, step(-.1, 1.1, a + .22 * np.sin(u / w * 2.6 + seed))), .4); c.col = c.col * (1 - .07 * step(.5, .9, ridges(u, 2.5)))[:, None]; c.lay(.3 * field(u, v, 1.4, w - 1.4, h * .1, h * .32, 3.) , GLASS__ * .55)
        if now['much']: x, y = u / w * 3, v / h * (2 if h > 9 else 1); i, j = np.clip(np.floor(x), 0, 2), np.clip(np.floor(y), 0, 1 if h > 9 else 0); gone = broken(c, c.all, i, j, x - i, y - j, w / 3, h / (2 if h > 9 else 1), seed + round(float(np.abs(c.P).mean()), 1), GLASS__ * 1.2, .05); c.lay(.5 * (1 - gone) * step(.2, .1, np.minimum(np.abs(x - np.round(x)) * w / 3, np.abs(y - np.round(y)) * 14)), BLACK * 2)
        e = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v)); c.lay(step(1.75, 1.6, e), BLACK, .55); c.lay(.6 * band(1.05, 1.3, e, .05), BLACK * 2.6); c.lies -= 1
    return f
def hall(door, seed=3):
    def f(c, u, v, w, h):
        plaster(STONE, seed, h, .4)(c); glazed(c, u, v, (1.3, w - 1.3, 2.6, h * .66), (2, 1), rgb(50, 60, 68), .4, BLACK * 1.3, 0, seed=seed, tone=1.5); joints(c, (w, u, 0), dark=.35, wide=.3); c.lay(band(h * .72, h * .8, v, .1), STONE * .7)
        if door: c.lay(field(u, v, 1.3, w - 1.3, 0, h * .66), BLACK * .9); glazed(c, u, v, (1.9, w - 1.9, .3, h * .6), (2, 1), rgb(74, 90, 98), .35, BLACK * 1.4, 0, seed=6)
    return f
TILES = {'p': (field_(), None), 'q': (field_(seed=6), None), 't': (field_(True, 5), None), 'h': (hall(False), None), 'd': (hall(True), None)}
def kind(i, j, n, s): return 't' if s == 3 else 'pq'[(i + j + s) % 2]
TOP = sheet(DUSK, DUSK * .84, 4, .7, patches=[(-26, -18, -24, 22), (17, 27, -20, 4)], stains=[(20, 18, 6)]); LOW_TOP = sheet(DUSK * .96, DUSK * .8, 5, .7, patches=[(-38, -32, -30, 10), (4, 24, -38, -32), (32, 38, 8, 30)])
SHAFT_ = Block(SHAFT, LEVELS, kind, TILES, 15.2, TOP, plaster(BLACK * .9, 4), .05, seed=4, inside=rgb(92, 88, 88), rooms=False)
HALL_ = Block(HALL, [0, 17.6], lambda i, j, n, s: 'd' if j == n // 2 else 'h', TILES, 8.9, LOW_TOP, plaster(BLACK, 4), .05, rooms=False)
WOUNDS = {'damaged': dict(hall=[(-41, -41, 10, 7)]), 'ruin': dict(hall=[(-42, -40, 20, 1), (36, 41, 11, 5)])}
BURNT = {'damaged': [(-30, -22, 58, 18), (30, 8, 40, 15), (6, 30, 62, 16), (-20, -19, 112, 15), (40, -24, 7, 8)], 'ruin': [(-20, -30, 34, 20), (30, 4, 36, 18), (-6, 30, 38, 18), (-30, 16, 40, 15), (-12, 20, 64, 12), (40, 14, 6, 10), (-14, -40, 6, 10)]}
corner = lambda P: np.clip((30.4 - P[:, 0]) / 60.8, 0, 1) * np.clip((29.8 - P[:, 1]) / 59.6, 0, 1)
def wrench(P):
    """The corner at -X -Y has buckled at half its height: it has gone inwards there, and all above it came down with it, most at the corner and nothing opposite"""
    s, z = corner(P), P[:, 2]; g = np.exp(-((z - 48) / 15) ** 2) * s ** .8; t = math.radians(-3.5) * step(36, 108, z); x, y = P[:, 0], P[:, 1]; return np.c_[x * np.cos(t) - y * np.sin(t) + 9.5 * g, x * np.sin(t) + y * np.cos(t) + 10.5 * g, z - 32 * s * step(20, 110, z)]
def crushed(P):
    """Two storeys are left, and one corner of them is pressed down to a third"""
    s, z = corner(P), P[:, 2]; k = (z - 17.6) / 57.6; q = np.clip(k, 0, 1.4); far = lambda a, b: np.clip(.5 + a * P[:, 0] / 60.8, 0, 1) * np.clip(.5 + b * P[:, 1] / 59.6, 0, 1); g = np.exp(-((k - .25) / .3) ** 2) * s; return np.c_[P[:, 0] + 8 * g + 5 * q * far(1, -1) - 2 * q * far(-1, 1), P[:, 1] + 9 * g + 6 * q * far(-1, 1) + 5 * q * far(1, 1), np.where(k > 0, 17.6 + (z - 17.6) * (1 - .7 * s ** .75 * np.clip(k * 4, 0, 1)), z)]
def room(c): z = c.z - 17.6; k = np.abs((z / 9.6 + .5) % 1 - .5) * 9.6; c.lay(c.all, rgb(62, 60, 62), .95); blotch(c, 1.1, .7, .16, 5); c.lay(step(.9, .6, k), rgb(128, 122, 118)); c.lay(.7 * step(.4, .2, np.abs((c.t / 15.2 + .5) % 1 - .5) * 15.2), BLACK)
def inner(b, z):
    """What one sees where the glass is out: dark rooms, one floor above the other"""
    q = flatly(oblong(-28.6, 28.6, -28, 28))
    for i in range(4): a, e = q[i], q[(i + 1) % 4]; d = unit(e - a); F = upright((*a, 0), d); b.add([panel(F, oblong(0, np.linalg.norm(e - a), *z)), panel(F, oblong(0, np.linalg.norm(e - a), *z), (), True)], room, fine=.35)

def make(state='whole'):
    ruin = state == 'ruin'; b, up = house('cbnhongk03', state, {'hall': HALL_} | ({'shaft': SHAFT_} if state in ('whole', 'rubble') else {}), WOUNDS, (HALL, None), BURNT.get(state, ()), True, grime=.6, colour=STONE * .8)
    if state == 'rubble':                                                # fields of its frame lie crosswise over the heap
        mound(b, inset(np.c_[flatly(HALL), np.zeros(4)], V(0, 0, 1), 2, False)[:, :2], 20, (STONE, GLASS__ * .8, BLACK * 1.8, DUSK), 5, posts=4, peak=(4, 4), tall=(8, 15))
        for x, y, z, l, t, p in ((-10, -14, 19, 32, 20, 34), (16, 12, 18, 30, 130, 26), (-22, 18, 14, 28, 250, 40), (26, -22, 12, 24, 300, 48)): b.add([panel(np.eye(4), oblong(-l / 2, l / 2, -l * .46, l * .46)), panel(put((0, 0, -.5)), oblong(-l / 2, l / 2, -l * .46, l * .46), (), True)], lambda c, l=l: field_(seed=3)(c, (c.a + l / 2) % 15, c.b + l * .46, 15, l * .92), put((x, y, z), turned(('x', p), ('z', t))), fine=.8)
        strew(b, HALL, 46, 4, (1.4, 3.8), (BLACK * 1.6, GLASS__ * .8, BROKEN * .8)); return b
    def rims(plan, z, bites=()):
        torn = runs(inset(np.c_[flatly(plan), np.zeros(4)], V(0, 0, 1), -.3, False)[:, :2], bites) if bites else None; k = dict(low=z, paint=plaster(BLACK * 1.1, 4), fine=.7)
        [b.walls(p, (z - 1.5, z + 2.6), 2.4, closed=torn is None, **k) for p in torn or [inset(np.c_[flatly(plan), np.zeros(4)], V(0, 0, 1), -.3, False)[:, :2]]]
    rims(HALL, 17.6, [q[:3] for q in WOUNDS.get(state, {}).get('hall', ())])
    def crown(z=110):
        throws(b, (0, 0, z), (30, 30, 7))
        b.walls(oblong(-15, 15, -15, 15), (z - .5, z + 6.6), 1, paint=plaster(DUSK * 1.16, 5, z + 7), fine=.7); b.roof(oblong(-15, 15, -15, 15), z + 6.2, .8, .9, paint=sheet(DUSK * 1.2, DUSK, 6), edge=plaster(DUSK * 1.35, 4), fine=.5)
        for x, y, l, w, h in ((-7.6, -.2, 4.6, 17, 3.4), (-3.4, -4.6, 7, 6.6, 4.6)): plant(b, (x, y, z + 6.2), (l, w, h), 0, WOODEN)
    if state == 'whole': rims(SHAFT, 110); crown(); b.tube([(6, 7.2, 116), (6, 7.2, 143.6)], .5, STEELY * .8, 6, fine=.5); parapet_casts(b, SHAFT, 110, 2.6, 2.2); return b
    since = b.now(); glass = lambda levels, **k: block(b, SHAFT, levels, kind, TILES, 15.2, roof=TOP, rim_=plaster(BLACK * .9, 4), high=.05, seed=4, rooms=False, **k)
    if not ruin:
        glass(LEVELS); tear(b, since[0], [(-31, -24, 44, 9), (-22, -31, 60, 8), (-31, -12, 74, 6)], 4, 5.); inner(b, (17.6, 109)); rims(SHAFT, 110); crown(); b.tube([(6, 7.2, 116), (-3, -5, 130)], .5, STEELY * .8, 6, fine=.5)
        for z0, z1 in ((17, 50), (50, 80), (80, 108.4)): b.cast.append(solid([np.c_[flatly(SHAFT) * .96, np.full(4, z)] for z in (z0, z1)], 0))
        warp(b, since, wrench); strew(b, HALL, 40, 5, (1.2, 3.4), (BLACK * 1.5, GLASS__ * .9, BROKEN * .8)); return b
    glass(LEVELS[:3], lid=False, floors=False); tear(b, since[0], [(-31, -26, 30, 11), (-10, -31, 74, 15), (12, -31, 66, 8), (31, 8, 76, 12), (31, -16, 50, 6), (6, 30.5, 77, 13), (-31, 8, 73, 14), (-24, 30.5, 58, 6)], 4, 5.);
    for i, (a, e) in enumerate(zip(flatly(SHAFT), np.roll(flatly(SHAFT), -1, 0))):       # the other side of the glass, and the posts of the frame above it, which curl inwards
        d = unit(e - a); n = V(-d[1], d[0]); F = upright((*(a + n * .9), 0), d); long = np.linalg.norm(e - a); first = len(b.pieces); b.add([panel(F, oblong(0, long, 17.6, 74), (), True)], room, fine=.35); tear(b, first, [(-31, -26, 30, 10), (-10, -31, 74, 14), (12, -31, 66, 7), (31, 8, 76, 11), (6, 30.5, 77, 12), (-31, 8, 73, 13)], 4, 6.)
        for k in range(5):
            p = V(*(a + d * np.clip(long * k / 4, .6, long - .6) + n * .6), 58); up_ = 9 + 16 * dice(i, k, 3); bow = V(*n, 0) * (5 + 13 * dice(i, k, 7)) + V(*d, 0) * (dice(i, k, 9) - .5) * 9; b.tube([p, p + (0, 0, up_ * .7) + bow * .08, p + (0, 0, up_ * 1.15) + bow * .45, p + (0, 0, up_ * 1.25) + bow], [1., .95, .8, .55], BLACK * 1.15, 4, fine=.7)
    b.cast.append(solid([np.c_[flatly(SHAFT) * .96, np.full(4, z)] for z in (17, 50)], 0)); parapet_casts(b, SHAFT, 48, 18, 2.2); warp(b, since, crushed)
    since = b.now(); net = np.array([[(x, y, 0.) for x in np.linspace(-28, 28, 9)] for y in np.linspace(-27.5, 27.5, 9)]); s = corner(net.reshape(-1, 3)).reshape(9, 9); net[..., 2] = 69 - 37 * s ** .85 - 7 * np.clip(net[..., 0] / 28, 0, 1) * np.clip(-net[..., 1] / 28 + .3, 0, 1) - 3 * (1 - np.hypot(net[..., 0], net[..., 1]) / 40) + 2.4 * (men.noise(net.reshape(-1, 3), .17, 5) - .5).reshape(9, 9)
    b.add(level(net), TOP, fine=.6); tear(b, since[0], [(20, 17, 66, 8), (24, -18, 58, 6)], 3, 5.); b.floor(oblong(-28, 28, -27.5, 27.5), 24, rgb(38, 36, 38), fine=.3)       # the roof has come down into it and lies aslant
    b.lean = put((-5, -4, 54.5), turned(('x', 17), ('y', -18), ('z', 12))) @ put((0, 0, -110.6)); crown(); b.lean = np.eye(4); b.tube([(4, 6, 62), (-6, -6, 80)], .5, STEELY * .8, 6, fine=.5)
    for x, y, z, l, t, p in ((-33, -36, 17, 17, 30, 34), (-20, -41, 9, 15, 100, 22), (31, -35, 18, 14, 70, 40)):       # fields of the frame that have come off
        b.add([panel(np.eye(4), oblong(0, l, 0, l * .9)), panel(put((0, 0, -.5)), oblong(0, l, 0, l * .9), (), True)], lambda c, l=l: field_(seed=3)(c, c.a, c.b, l, l * .9), put((x, y, z), turned(('x', 90 - p), ('z', t))), fine=.8)
    strew(b, HALL, 56, 5, (1.4, 3.8), (BLACK * 1.5, GLASS__ * .9, BROKEN * .8)); return b
