# The block of old stone (StanApartmentSingle01): one heavy house of three high storeys, small worn stones that run into each other, dark where rain and smoke have been; six tall windows a storey, each with its stone frame and sill, in most of them a pale blind; on both long sides a broad gate of dull red-brown wood; a bay at each end; and deep behind its parapet a red-brown roof with two green huts and aerials
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnaptbuil', False)
TONES = [rgb(186, 166, 112), rgb(172, 150, 102), rgb(158, 134, 90), rgb(146, 124, 84), rgb(178, 152, 110), rgb(168, 126, 92), rgb(150, 138, 104)]
CAP, BROWN, STREAK, GREEN_, GATE, BLIND = rgb(166, 144, 98), rgb(104, 75, 60), rgb(80, 58, 49), rgb(80, 94, 78), rgb(88, 40, 36), rgb(206, 202, 190)
LEVELS = [0, 13.7, 27.3, 41]
def STONES(c):
    """Low courses, the stones in them of unlike length and hardly parted, in large fields lighter, redder and darker, and stained below the eaves"""
    row = np.floor(c.s / .95); shift = one(row * 3.1, 3) * 5; n = np.floor((c.t + shift) / (2.2 + 1.6 * one(row, 9))); q, t = one(n, row, 3), np.array(TONES); field_ = cloud(c.P, .06, 5, 3); c.lay(c.all, mix(t[2], t[0], step(.3, .7, field_)), .95); c.col = mix(c.col, t[np.clip((q * 7).astype(int), 0, 6)], .6); c.lay(.5 * step(.52, .66, cloud(c.P, .13, 8, 3)), rgb(206, 190, 138)); c.col = c.col * (.93 + .14 * one(n, row, 7))[:, None]
    c.lay(.3 * step(.56, .72, cloud(c.P, .08, 12, 3)), rgb(150, 92, 66)); c.lay(.42 * (np.abs(c.N[:, 2]) < .5) * step(.54, .7, cloud(c.P * V(1, 1, .5), .12, 15, 3)), rgb(76, 64, 48)); joints(c, (.95, c.s, 0), dark=.14, wide=.16)
def bay(kind, seed=3):
    """A bay of the wall: a tall window in its stone frame, behind it a pale blind half drawn or the dark room; a low one; or only stones"""
    def f(c, u, v, w, h):
        STONES(c); m = w / 2
        if kind == 'n': return
        half, low, high = (2.05, 2.7, 11.1) if kind != 's' else (2.5, 5.2, 9.2); c.lay(field(u, v, m - half - .75, m + half + .75, low - .4, high + .95), CAP, .9); c.lay(.5 * field(u, v, m - half - .9, m + half + .9, high + .7, high + 1.2, .2), DARK); glazed(c, u, v, (m - half, m + half, low, high), (1, 2), rgb(58, 54, 46), .26, rgb(112, 98, 72), seed=seed, tone=1.5)
        if kind in 'lh': down = {'l': .48, 'h': .24}[kind] * (high - low); gone = now['much'] and heat(c.P, now['fires']).max() > .5; gone or (c.lay(field(u, v, m - half + .25, m + half - .25, high - down, high - .3), BLIND, .8), c.lay(.3 * field(u, v, m - half + .25, m + half - .25, high - down, high - down + .5), DARK))
        c.lay(field(u, v, m - half - 1., m + half + 1., low - 1., low - .25), CAP * 1.14); c.lay(.5 * field(u, v, m - half - .9, m + half + .9, low - 1.9, low - 1., .3), rgb(60, 50, 38)); c.lay(.4 * step(.5, .68, cloud(c.P * V(1, 1, .12), .5, seed, 2)) * field(u, v, m - half - .6, m + half + .6, low - 4, low - 1., .8), rgb(70, 58, 42))
    return f
TILES = {'w': (bay('w'), None), 'W': (bay('w', 5), cooler(3.2, 1.2, (3., 1.7, 1.2))), 'l': (bay('l', 7), None), 'h': (bay('h', 9), None), 's': (bay('s', 4), None), 'n': (bay('n'), None)}
def kind(i, j, n, s):
    if i % 2: return 's' if j in (0, n - 1) else 'n'
    return 'n' if s == 0 and j in (1, 2) else 'hlwlhwWlwhlh'[(j * 5 + s * 3 + i) % 12]
def ends(i, j, n, s): return 'lhl'[s] if i in (1, 3) else 'n'
RED_ROOF = sheet(BROWN, STREAK, 4, .5, 5.2, True, patches=[(-36, 36, -21, -15), (8, 24, 6, 16)], worn=rgb(70, 50, 42), wear=.5, stains=[(-27, 7, 13), (4, -12, 5)], joint=.26)
BLOCKS = {'house': Block(oblong(-39.5, 39, -23.3, 23.3), LEVELS, kind, TILES, 13.1, RED_ROOF, STONES, 7.1, seed=4, inside=rgb(132, 110, 84)), 'left': Block(oblong(-44.7, -39.5, -8.3, 8.3), [*LEVELS[:3], 46.6], ends, TILES, 16.6, STONES, STONES, 1.2, rooms=False), 'right': Block(oblong(39, 44.5, -8.3, 8.3), [*LEVELS[:3], 46.6], ends, TILES, 16.6, STONES, STONES, 1.2, rooms=False)}
WOUNDS = {'damaged': dict(house=[(38, 24, 14, 26)]), 'ruin': dict(house=[(38, 26, 25, 9), (-20, -26, 17, 24)], right=[(44, 8, 12, 20)])}
BURNT = {'damaged': [(-20, -23, 23, 10), (19, -23, 9, 8), (-6, 23, 23, 10), (39, -17, 21, 8), (12, 4, 41, 11), (-44, 0, 22, 8)], 'ruin': [(7, -23, 21, 12), (33, -23, 8, 9), (-20, 23, 21, 12), (39, -14, 22, 10), (6, 4, 32, 26), (-44, 0, 20, 10)]}
def gate(c):
    """Two leaves of old boards between stone posts, under a beam"""
    u, v = c.a, c.b; c.lay(c.all, CAP * .86, .9); on = field(u, v, .9, 11.9, -1, 12.6); c.lay(on, GATE, .8); blotch(c, 1.2, .7, .25, 5); joints(c, (1.1, u, .4), dark=.35, wide=.14); c.lay(on * step(.3, .15, np.abs(u - 6.4)), DARK); c.lay(.4 * on * (band(3.4, 4.3, v, .1) + band(9.2, 10.1, v, .1)), GATE * .45); c.lay(.6 * on * step(1.8, 0, v), rgb(50, 36, 30)); c.lay(.5 * on * band(11.6, 13, v, .5), DARK)

def make(state='whole'):
    b, up = house('cbnaptbuil', state, BLOCKS, WOUNDS, (oblong(-44.5, 44.3, -23.3, 23.3), None), BURNT.get(state, ()), True, colour=TONES[1]); ruin = state == 'ruin'
    if state == 'rubble':
        mound(b, oblong(-37, 37, -21.5, 21.5), 11, (TONES[0], TONES[2], BROWN, rgb(110, 92, 66)), 7, posts=2, tall=(6, 10), peak=(-4, 2)); slats = metal(GREEN_, 4, .3)
        for path, z, bites in (([(-38.5, -2), (-38.5, 22.3), (-16, 22.3)], 27, [(-38.5, -4, 16, 4), (-14, 22.5, 22, 3)]), ([(18, -22.3), (38, -22.3), (38, -4)], 17, [(16, -22, 14, 2), (38, -2, 13, 2)])): b.walls(path, (-.5, z), 1.6, closed=False, bites=bites, paint=STONES, seed=4, fine=.8)
        for at, turn, size in (((-10, 4, 11), ((('x', 38), ('z', 40))), (-5.5, 5.5)), ((8, -6, 9), (('y', -34), ('z', 80)), (-4.5, 4.5))): b.box(size, (-6, 6), (-3, 4), slats, w=.25, at=[put(at, turned(*turn))])
        strew(b, oblong(-42, 42, -22, 22), 44, 4, (1.2, 3.4), (TONES[0], TONES[2] * .8, SOOT * 1.3)); return b
    slats = lambda c: (metal(GREEN_, 4, .25)(c), c.lay(.6 * (np.abs(c.N[:, 2]) < .5) * band(42, 47.6, c.z, .2) * ridges(c.z, 1.3), DARK)); wall_ = WOUNDS.get(state, {}).get('house', ())
    for s, x in ((-1, -14.6), (1, 1.8)):                                  # the gates, in the wall and not before it
        if all(math.hypot(x + 6.4 * -s - q[0], s * 23.3 - q[1]) > q[2] * .8 for q in wall_ if q[3] < 14): b.add(slabby((0, 12.8), (-.3, 13.4), (-.1, .3)), gate, put((x, s * 23.3, 0), turned(('x', 90), ('z', 0 if s < 0 else 180))), fine=1.)
    for x, a in ((-39.5, -90), (39, 90)):                                # beside the bays at both ends, where a field of the wall is hidden only in part
        for y0, y1 in ((-11.7, -8.2), (8.2, 11.7)):
            top = min([41.] + [q[3] - 2 for q in wall_ if math.hypot(x - q[0], (y0 + y1) / 2 - q[1]) < q[2] + 2]); b.add([panel(np.eye(4), oblong(0, y1 - y0, -.3, top))], STONES, put((x, y0 if a > 0 else y1, 0), turned(('x', 90), ('z', a))), fine=.8)
    if up('house', -27, 7, 5): throws(b, (-27.1, 7.6, 41), (11, 18, 10)); hut(b, (-32.7, -21.6), (-1.5, 16.7), 41, 9.6, GREEN_, GREEN_ * 1.15, 1, .35)
    if up('house', -12, 8, 5): throws(b, (-12, 8, 41), (11.4, 10.7, 6.3)); b.box((-17.7, -6.3), (2.7, 13.4), (41, 46.8), slats, w=.25); b.box((-18, -6), (2.4, 13.7), (46.8, 47.5), metal(GREEN_ * 1.15, 5, .2), w=.2)
    for x, y, h, t in ((25, 15, 14, 20), (2, -13.3, 11, 100)):
        if up('house', x, y, 4) and not ruin: comb(b, (x, y, 41), h, 10, t, 7, 5)
    ruin or parapet_casts(b, BLOCKS['house'].plan, 41, 7.1, 1.2, [(38, 24, 11)] if b.hurt else ())
    if up('house', 20, -6, 4): skylight(b, (20, -8, 41), (5, 7), 0, high=1.2, frame=rgb(120, 104, 88)); plant(b, (30, -14, 41), (3, 3, 2.4), 20, rgb(120, 112, 100))
    if ruin: b.lean = put((26, 6, 42), turned(('y', 70), ('z', 30))); comb(b, (0, 0, 0), 13, 10, 20, 7, 5); b.lean = np.eye(4); sag(b, [(-40, -24, 0), (39, -24, 2), (39, 24, 6), (-40, 24, 0), (9, 5, 12)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 14, 41)
    b.hurt and strew(b, oblong(-44, 44, -23.3, 23.3), 34 if not ruin else 46, 4.5, (1.2, 3.2), (TONES[0], TONES[2] * .8, SOOT * 1.3)); return b
