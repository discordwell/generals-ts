# The house of games (AsianArcade): a dark brown house whose narrow front is all boards and light: on the roof a great green one on its struts, below it a slanting crown of crimson ribs, a front of yellow-lit glass squares, a bay with a violet rim over the door, and upright boards at both corners; on the long sides iron stairs and a ladder, at the back tall fields of white, blue and green
from houses.asia_faces import *

REPLACES = replaces('cbnarcade'); BROWN, TRIM, ROOF_, GLASS__, IRONS = rgb(120, 102, 93), rgb(146, 131, 118), rgb(126, 120, 112), rgb(58, 66, 72), rgb(84, 88, 86)
GREEN_, INK, CRIMSON, PINK, AMBER, VIOLET, BLUE, WHITE, LIME = rgb(38, 132, 64), rgb(24, 58, 42), rgb(134, 36, 52), rgb(212, 120, 150), rgb(214, 190, 84), rgb(92, 64, 140), rgb(50, 92, 166), rgb(222, 226, 220), rgb(138, 190, 70)
LEVELS = [0, 11, 22, 33, 44.4]
def pairs(lit, seed):
    """Dark bricks, two windows side by side"""
    def f(c, u, v, w, h): bricks(BROWN, (2.8, 1.3), seed)(c); c.col = mix(c.col, np.broadcast_to(BROWN, c.col.shape), .5); blotch(c, 1.1, .8, .12, seed); c.lay(band(h - .7, h + 1, v, .1), TRIM); [(glazed(c, u, v, (w / 2 + s * 2.3 - 1.5, w / 2 + s * 2.3 + 1.5, 2.7, 8.3), (2, 2), GLASS__, .28, TRIM * 1.1, lit, seed=seed + s, rooms=2, tone=1.5), c.lay(field(u, v, w / 2 + s * 2.3 - 2, w / 2 + s * 2.3 + 2, 1.9, 2.5), TRIM * 1.1)) for s in (-1, 1)]
    return f
def squares(lit, seed):
    """The front: squares of yellow glass in a dark net"""
    def f(c, u, v, w, h):
        c.lay(c.all, rgb(56, 58, 60), .6); glazed(c, u, v, (.3, w - .3, .3, h - .3), (4, 4), rgb(136, 128, 72), .36, rgb(74, 78, 74), lit, V(1., .96, .42), seed, 1.5, shine=.8); q = one(np.floor(u / w * 4), np.floor(v / h * 4), seed + 3) < .22; c.lay(.7 * q * field(u, v, .3, w - .3, .3, h - .3), rgb(60, 84, 76))
    return f
def door_(c, u, v, w, h): plaster(rgb(66, 62, 74), 4)(c); glazed(c, u, v, (.5, w - .5, .4, 8.4), (3, 1), rgb(70, 84, 104), .3, VIOLET, 1., V(.9, .84, 1.), 3, shine=.8); c.lay(band(8.8, 11.2, v, .1), VIOLET * 1.2); c.glow = c.glow + V(.5, .3, .9) * (.5 * band(8.9, 11, v, .1))[:, None]
TILES = {'a': (pairs(.6, 3), None), 'b': (pairs(0, 5), None), 'n': (lambda c, u, v, w, h: (bricks(BROWN, (2.8, 1.3), 4)(c), blotch(c, 1.1, .8, .12, 4), c.lay(band(h - .7, h + 1, v, .1), TRIM)), None), 'g': (squares(.62, 3), None), 'G': (squares(.4, 6), None), 'd': (door_, None)}
def kind(i, j, n, s):
    k = dice(i, j, s, 1)
    if i == 1: return 'd' if s == 0 else 'n' if s == 3 else 'gG'[j % 2]
    return 'n' if s == 0 or k < .18 else 'ab'[k > .5]
BLOCKS = {'house': Block(oblong(-20, 20, -14, 14), LEVELS, kind, TILES, 9.6, sheet(ROOF_, ROOF_ * .8, 4, .7, 5.4, patches=[(-4, 6, -12, -6)], stains=[(-8, -4, 7)]), plaster(TRIM, 4), 1.2, seed=4, inside=rgb(112, 96, 88))}
WOUNDS = {'damaged': dict(house=[(-20, -14, 9, 31)]), 'ruin': dict(house=[(-21, -15, 19, 9), (4, 15, 10, 24)])}
BURNT = {'damaged': [(-3, -14, 28, 8), (20, 5, 27, 7), (5, 14, 28, 8), (-20, 5, 22, 7), (0, 0, 44, 9)], 'ruin': [(2, -14, 27, 11), (20, 3, 27, 9), (12, 14, 26, 10), (-12, 14, 24, 9), (-20, 4, 22, 10), (4, 0, 44, 12)]}
def crown(c): c.lay(c.all, CRIMSON, .7); c.col = c.col * (.7 + .5 * ridges(c.y, 2.4))[:, None]; c.lay(step(44.8, 45.4, c.z), PINK * .9); c.lay(step(36.4, 35.9, c.z), PINK * .9); c.glow = c.glow + (PINK * .7) * (step(44.8, 45.4, c.z) + .35 * step(.5, .8, ridges(c.y, 2.4)))[:, None]; c.lies -= 1

def make(state='whole'):
    b, up = house('cbnarcade', state, BLOCKS, WOUNDS, (oblong(-20, 20, -14, 14), None), BURNT.get(state, ()), colour=BROWN * 1.3)
    if state == 'rubble': lying(b, 9, 2, 11, 42, 20, 24, 13, INK, rgb(70, 214, 104), 'foot', 10); lying(b, -12, -5, 7, 34, 230, 16, 7, CRIMSON, PINK, 'side', -12); mound(b, oblong(-17.5, 17.5, -11.5, 11.5), 11, (BROWN * 1.3, BROWN * .7, CRIMSON * .7, TRIM), 4, posts=3, tall=(8, 13)); strew(b, oblong(-19, 19, -13, 13), 28, 3, (.9, 2.6), tones=(BROWN * 1.3, BROWN * .6, CRIMSON * .7)); return b
    ruin, whole = state == 'ruin', state == 'whole'; z = 44.4
    b.bar((20, -14, 0), (20, 14, 0), [(0, 35.4), (-2, 36.6), (-2.8, 47.4), (-1.4, 47.6), (0, 44)], crown, w=0, fine=.9)
    b.stack([(20, -10.2), (22.9, -10.2), (26.1, -6.2), (26.1, 6.2), (22.9, 10.2), (20, 10.2)], [(8.4, 0), (16, 0)], lambda c: (c.lay(c.all, rgb(70, 64, 82), .6), glazed(c, c.t, c.z, (-40, 40, 9.6, 14.6), (30, 1), rgb(150, 144, 176), .3, VIOLET, .8, V(.92, .8, 1.), 3, shine=.8), c.lay((c.N[:, 2] > .5) * 1., rgb(150, 142, 150)), c.lay((np.abs(c.N[:, 2]) < .5) * band(14.8, 16.2, c.z, .1), VIOLET * 1.25)), w=0)
    def great(): sign(b, 19.4, 0, 47.5, 0, 25.8, 14.8, INK, rgb(70, 214, 104), 'foot', thick=.7, back=rgb(176, 178, 166), shine=1.2)
    if not ruin:
        b.lean = put((19, 0, 47), turned(('x', -5))) @ put((-19, 0, -47)) if b.hurt else np.eye(4); great(); b.lean = np.eye(4); [b.bar((19, y, 61), (6.6, y, z - .3), [(-.9, -.5), (.9, -.5), (.9, .5), (-.9, .5)], rgb(186, 184, 172), w=0, fine=.6) for y in (-9, 9)]
    else: b.bar((3, -8, z), (16, -11, z + 9), [(-.9, -.5), (.9, -.5), (.9, .5), (-.9, .5)], rgb(186, 184, 172), w=0, fine=.6)
    flagboard(b, 20, 12.6, 17, 0, 6., 17.6, VIOLET, AMBER, 'foot', shine=.9); (whole or state == 'damaged') and flagboard(b, 20, -12.8, 17, 0, 6., 17.6, BLUE, LIME, 'head', shine=.9); sign(b, 20.4, 5.2, 22.4, 0, 11, 7.2, AMBER, CRIMSON, 'foot', shine=.8)
    for y, w, lo, h, q, ink, form in ((-7.4, 9.6, 10, 30, WHITE, BLUE, 'foot'), (1.6, 6.8, 12, 27, rgb(150, 178, 200), None, None), (8.9, 6.4, 10, 30, GREEN_, WHITE, 'head')):
        if not (ruin and y < 0): sign(b, -20.4, y, lo, 180, w, h, q, ink, form, shine=.5)
    for s in (-1, 1):                                                    # iron stairs: a landing, the way up to it, a ladder to the roof
        if ruin and s < 0: continue
        b.lean = np.eye(4) if s < 0 else put((0, 0, 0), turned(('z', 180))); x0, x1 = (-14.3, 16.7) if s < 0 else (-16.7, 14.3); grate = lambda c: (c.lay(c.all, IRONS, .6), c.lay(.5 * step(.5, .8, ridges(c.a, 1.2)) * (c.LN[:, 2] > .5), IRONS * .45), c.lies.__isub__(.5)); b.add(slabby((x0, x1), (-19.7, -14), (15.8, 16.3)), grate, fine=.7)
        a, e = (-9, -17, .2), (6, -17, 16); M = along(a, e); long = math.dist(a, e); b.add(slabby((0, long), (-1.5, 1.5), (-.3, .2)), grate, M, fine=.8); rods = [((a[0], y, 3), (e[0], y, 19)) for y in (-18.5, -15.5)] + [((x, -19.5, 16), (x, -19.5, 19.2)) for x in np.linspace(x0 + .3, x1 - .3, 7)] + [((x0 + .3, -19.5, h), (x1 - .3, -19.5, h)) for h in (17.7, 19.2)] + [((x, -14.6, 16), (x, -14.6, z + 1.6)) for x in (9, 11)] + [((9, -14.6, h), (11, -14.6, h)) for h in np.arange(18, z, 2.2)]; b.rods(rods, .2, IRONS * .9, 3); b.lean = np.eye(4)
    pale = rgb(162, 158, 146)
    if up('house', -8, -4, 4): plant(b, (-8.8, -4.8, z), (10, 4.4, 4.2), 0, pale); ducts(b, [(-8.4, -3), (-8.4, 6), (-3, 6)], z, 2.4, 2.4, rgb(190, 192, 188))
    up('house', 13, 4, 4) and plant(b, (13.2, 4, z), (11.8, 6.2, 2.9), 0, pale)
    if ruin: sag(b, [(-20, -14, 6), (20, -14, 1), (20, 14, 1), (-20, 14, 2), (1, 0, 8)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 20, 44.4); b.lean = put((11, 1, z - 2.5), turned(('y', -70), ('z', 14))) @ put((-19.4, 0, -47.5)); great(); b.lean = np.eye(4)          # the great board lies on the sunken roof
    b.hurt and strew(b, oblong(-20, 20, -14, 14), 24 if not ruin else 36, 4, (.8, 2.4), (BROWN * 1.3, BROWN * .6, SOOT * 1.3)); return b
