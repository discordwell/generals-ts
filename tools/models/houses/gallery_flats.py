# The flats with open galleries (AsianApartmentSingle01): a long grey slab of five storeys, galleries behind parapets along both long sides, blind ends with few windows, a stair tower at one end, and on the patched roof behind a high parapet a pale water tank and an aerial
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnaptsingle', False)
GREY, SHADE, ROOF_, PATCH = rgb(146, 143, 146), rgb(40, 42, 47), rgb(110, 100, 86), rgb(84, 68, 58)
H, DEEP_ = 10.1, 3.2; LEVELS = [k * H for k in range(6)]; XS = np.linspace(-38.6, 44.6, 5)
def inner(door, seed):
    """The wall behind a gallery: a door and a wide window, in the shade"""
    def f(c, u, v, w, h):
        plaster(SHADE * 1.25, seed)(c); glazed(c, u, v, (w * .34, w - .8, 3., h - 1.2), (2, 1), rgb(84, 104, 120), .25, rgb(120, 122, 124), seed=seed, tone=1.7, blind=.25); c.lay(field(u, v, .9, 2.9, .2, h - 1.6), door, .7); c.lay(.5 * band(h - 1.3, h + 1, v, .4), DARK)
    return f
def end(win):
    def f(c, u, v, w, h):
        concrete(GREY, (11, H), 50, 4, .5)(c)
        if win: glazed(c, u, v, (w / 2 - 1.9, w / 2 + 1.9, 3.8, 7.8), (2, 1), rgb(70, 92, 104), .28, GREY * .7, seed=5)
    return f
def landing(c, u, v, w, h): concrete(GREY, None, 50, 6, .5)(c); c.lay(field(u, v, .9, w - .9, 5., h - .7), DARK * 1.1); glazed(c, u, v, (w * .3, w - 1.4, 5., h - 1.6), (2, 1), rgb(66, 84, 96), .25, seed=3)
TILES = {'a': (inner(rgb(92, 102, 104), 3), None), 'b': (inner(rgb(104, 92, 82), 4), None), 'c': (inner(rgb(80, 92, 108), 8), None), 'w': (end(True), None), 'W': (end(True), cooler(1., 1.)), 'n': (end(False), None), 't': (landing, None), 'p': (lambda c, u, v, w, h: concrete(GREY, None, None, 4)(c), None)}
def house_kind(i, j, n, s): return 'abc'[int(dice(i, j, s) * 2.99)] if i % 2 == 0 else None
def end_kind(i, j, n, s):
    if i not in (1, 3): return 'n'
    return 'wW'[dice(i, j, s) > .8] if j == 0 or (j == n - 1 and s in (1, 4)) else 'n'
BLOCKS = {'front': Block(oblong(44.6, 48, -26.8, 26.8), LEVELS, end_kind, TILES, 10.8, high=.02, rooms=False), 'back': Block(oblong(-42, -38.6, -26.8, 26.8), LEVELS, end_kind, TILES, 10.8, high=.02, rooms=False), 'house': Block(oblong(-38.6, 44.6, -23.6, 23.6), LEVELS, house_kind, TILES, 10.4, high=.02, seed=4, rooms=False, inside=ROOM * .8),
          'tower': Block(oblong(-48, -42, -9.6, 9.6), [*LEVELS[:5], 53.8], lambda i, j, n, s: None if i == 1 else 't', TILES, 9.6, concrete(GREY * .92, None), concrete(GREY, None), 1.4, rooms=False), 'top': Block(oblong(-42, 48, -26.8, 26.8), [49.6, 53.4], lambda *q: 'p', TILES, 30, sheet(ROOF_, PATCH), concrete(GREY * 1.02, None, 55.6, 7), 2.2, rooms=False, seed=3)}
both_ = lambda *q: dict(front=q, house=q, back=q, top=q)
WOUNDS = {'damaged': both_((49, -27, 15, 34)), 'ruin': both_((49, -28, 26, 14), (-12, 28, 17, 30)) | dict(tower=[(-49, -8, 13, 30)])}
BURNT = {'damaged': [(-22, -27, 30, 8), (14, -27, 15, 9), (-6, 27, 36, 9), (30, 27, 20, 8), (-42, 20, 30, 7), (48, 14, 20, 8), (10, 8, 51, 9)], 'ruin': [(-22, -27, 26, 12), (12, -27, 14, 12), (30, 27, 26, 12), (-30, 27, 14, 10), (48, 12, 30, 12), (4, 4, 50, 20), (-42, 18, 20, 10), (20, 10, 50, 13)]}
def parapet(c):
    """A gallery seen from above: its floor in the shade, the rim of its parapet light"""
    w = np.ptp(c.a); top = c.LN[:, 2] > .5; concrete(GREY, None, None, 5)(c); streaks(c, c.z.max(), .6, seed=6); c.lay(top * step(.55, .8, np.minimum(np.abs(c.b + 1.6) * 0 + np.minimum(np.abs(c.a - c.a.min()), np.abs(c.a.max() - c.a)), np.abs(c.b) + .0)) * (np.abs(c.b) > .9), DARK * 1.5); c.lay(.5 * (c.LN[:, 2] < .5) * band(0, .9, c.c, .1), DARK)

def make(state='whole'):
    wounds = WOUNDS.get(state, {}); b, up = house('cbnaptsingle', state, BLOCKS, WOUNDS, (oblong(-48, 48, -26.8, 26.8), None), BURNT.get(state, ()), True, colour=GREY * .95)
    if state == 'rubble': strew(b, oblong(-46, 46, -25, 25), 30, 4); return b
    there = lambda x, y, z: all(z < q[3] or math.hypot(x - q[0], y - q[1]) > q[2] * .95 for q in wounds.get('house', ())); wide = XS[1] - XS[0]; at, fins = [], []
    for k in range(5):
        for x in XS[:-1]:
            for s in (1, -1):
                if there(x + wide / 2, s * 26, k * H + 3): at.append(put((x if s < 0 else x + wide, s * 23.6, k * H), turned(('z', 0 if s < 0 else 180))))
    b.share(slabby((.3, wide - .3), (-DEEP_, .1), (-.1, 4.9)), parapet, at, fine=.9)
    for x in XS[1:-1]: fins += [put((x, s * 25.2, 0)) for s in (1, -1) if there(x, s * 26, 46)]
    b.share(slabby((-.55, .55), (-1.7, 1.7), (0, 50)), concrete(GREY * .96, None, 50, 5, .5), fins, fine=.7)
    if up('top', -5, -4, 5):
        b.lean = put((-5, -4, 53), turned(('y', 16), ('x', 9))) @ put((5, 4, -53)) if state == 'ruin' else np.eye(4); b.box((-8.4, -2.6), (-9.6, 1.4), (53, 57.4), SLATE * .62, w=0); b.box((-9.7, -1.5), (-11, 2.8), (57.4, 62.4), lambda c: (plaster(rgb(184, 190, 196), 5, 62)(c), c.lay(.9 * (np.abs(c.N[:, 2]) < .5) * band(58.4, 60.9, c.z, .1) * (np.maximum(band(-7.6, -6.4, c.y, .1), band(-2.6, -1.4, c.y, .1)) * (np.abs(c.N[:, 0]) > .5)), DARK)), w=.2); b.lean = np.eye(4)
    if state != 'ruin' and up('top', -27, 16, 3): comb(b, (-27, 15.8, 53.4), 9., 10, 90, 6, 4.4)
    up('top', 30, 12, 3) and plant(b, (30, 12, 53.4), (4, 4, 1.6), 0, SLATE)
    if state == 'ruin': sag(b, [(-42, -27, 0), (48, -27, 1), (48, 27, 3), (-42, 27, 0), (7, 6, 17)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 18, 53.2)
    b.hurt or b.casts(oblong(-41.4, 47.4, -26.3, 26.3), (-1, 50.6)); b.hurt and strew(b, oblong(-46, 48, -26.8, 26.8), 28 if state == 'damaged' else 42, 4.5); b.look |= dict(wide=.45); return b
