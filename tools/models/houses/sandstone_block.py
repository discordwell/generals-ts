# The block of old sandstone (StanApartmentSingle01): one heavy house of rough yellow stones, no two alike, a bay at each end, small windows some of which have pale blinds, an arched red door on both long sides, and deep behind its parapet a red-brown roof with two green huts and aerials
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnaptbuil', False)
TONES = [rgb(190, 170, 122), rgb(176, 154, 106), rgb(162, 136, 94), rgb(146, 122, 84), rgb(184, 158, 118), rgb(198, 182, 138), rgb(168, 146, 112)]
STONES, CAP, BROWN, STREAK, GREEN_, DOOR = ashlar(TONES, (3.4, 1.7)), rgb(184, 166, 118), rgb(98, 70, 54), rgb(76, 54, 44), rgb(74, 88, 72), rgb(112, 44, 38)
LEVELS = [0, 10.2, 20.4, 30.6, 41]
def bay(kind, seed=3):
    """A bay of the wall: a window under a stone lintel, dark or behind a blind; a narrow one; an arched door; or only stones"""
    def f(c, u, v, w, h):
        STONES(c); m = w / 2
        if kind == 'n': return
        if kind == 'd':
            r = 3.6; arch = np.where(v < 5.4, np.abs(u - m) - r, np.hypot(u - m, v - 5.4) - r); c.lay(step(.9, .7, arch), CAP * .8); c.lay(step(.05, -.05, arch), DOOR, .7); c.lay(.5 * step(.05, -.05, arch) * step(.16, .06, np.abs(np.abs(u - m) % 1.8 - .9)), DOOR * .5); c.lay(step(.05, -.05, arch) * step(.18, .1, np.abs(u - m)), DARK); return
        half = 1.1 if kind == 's' else 1.75; c.lay(field(u, v, m - half - .5, m + half + .5, 7.9, 8.7), CAP); c.lay(field(u, v, m - half - .5, m + half + .5, 2.2, 2.9), CAP); glazed(c, u, v, (m - half, m + half, 2.9, 7.9), (1, 2), rgb(66, 64, 58), .3, rgb(112, 98, 78), seed=seed, tone=1.3, blind=1. if kind == 'l' else 0., cover=rgb(196, 192, 176))
    return f
TILES = {'w': (bay('w'), None), 'W': (bay('w', 5), cooler(5.6, 1.2)), 'l': (bay('l', 7), None), 's': (bay('s', 4), None), 'n': (bay('n'), None), 'd': (bay('d'), None)}
def kind(i, j, n, s):
    k = dice(i, j, s, 7)
    if i % 2 == 0: return 'd' if s == 0 and j == n // 2 else 'n' if s == 0 and k > .7 else 'l' if k < .24 else 's' if k > .8 else 'wW'[k > .7]
    return 's' if k > .45 else 'n'
def ends(i, j, n, s): return 'l' if dice(i, s, 3) > .7 else 'sw'[i % 2]
BLOCKS = {'house': Block(oblong(-39.5, 39, -23.3, 23.3), LEVELS, kind, TILES, 9.3, sheet(BROWN, STREAK, 4, .8), STONES, 7.1, seed=4, inside=rgb(132, 110, 84)), 'left': Block(oblong(-44.7, -39.5, -8.3, 8.3), [*LEVELS[:4], 46.6], ends, TILES, 8.4, STONES, STONES, 1.2, rooms=False), 'right': Block(oblong(39, 44.5, -8.3, 8.3), [*LEVELS[:4], 46.6], ends, TILES, 8.4, STONES, STONES, 1.2, rooms=False)}
WOUNDS = {'damaged': dict(house=[(38, 24, 14, 26)]), 'ruin': dict(house=[(38, 26, 25, 9), (-20, -26, 17, 24)], right=[(44, 8, 12, 20)])}
BURNT = {'damaged': [(-12, -23, 20, 9), (22, -23, 30, 8), (-28, 23, 24, 9), (39, -12, 24, 8), (10, 4, 41, 11), (-20, -12, 41, 7), (-44, 0, 20, 8)], 'ruin': [(8, -23, 22, 13), (30, -23, 12, 10), (-24, 23, 22, 13), (39, -10, 26, 12), (4, 4, 41, 15), (-26, 4, 41, 10), (-44, 0, 20, 10)]}

def make(state='whole'):
    b, up = house('cbnaptbuil', state, BLOCKS, WOUNDS, (oblong(-44.5, 44.3, -23.3, 23.3), None), BURNT.get(state, ()), True, colour=TONES[1])
    if state == 'rubble': strew(b, oblong(-42, 42, -22, 22), 30, 4, tones=(TONES[0], TONES[2], SOOT)); return b
    ruin = state == 'ruin'; slats = lambda c: (metal(GREEN_, 4, .25)(c), c.lay(.6 * (np.abs(c.N[:, 2]) < .5) * band(42, 47.6, c.z, .2) * ridges(c.z, 1.3), DARK))
    if up('house', -27, 7, 5): hut(b, (-32.7, -21.6), (-1.5, 16.7), 41, 9.6, GREEN_, GREEN_ * 1.15, 1, .35)
    if up('house', -12, 8, 5): b.box((-17.7, -6.3), (2.7, 13.4), (41, 46.8), slats, w=.25); b.box((-18, -6), (2.4, 13.7), (46.8, 47.5), metal(GREEN_ * 1.15, 5, .2), w=.2)
    for x, y, h, t in ((25, 15, 14, 20), (2, -13.3, 11, 100)):
        if up('house', x, y, 4) and not ruin: comb(b, (x, y, 41), h, 10, t, 7, 5)
    if ruin: b.lean = put((26, 6, 42), turned(('y', 70), ('z', 30))); comb(b, (0, 0, 0), 13, 10, 20, 7, 5); b.lean = np.eye(4); sag(b, [(-40, -24, 0), (39, -24, 2), (39, 24, 6), (-40, 24, 0), (9, 5, 12)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 14, 41)
    b.hurt and strew(b, oblong(-44, 44, -23.3, 23.3), 28 if not ruin else 42, 4.5, tones=(TONES[0], TONES[2], SOOT)); return b
