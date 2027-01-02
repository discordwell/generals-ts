# The store below the great boards, on the plot of AsianRetailStore01: five narrow storeys with rows of small windows, dark at their corners and round the brown roof; iron stairs down one side, orange boards at the front, and on the roof a cage of iron that carries three boards
# How it falls: it stands, burnt black, its glass front to the street torn open over three storeys; the cage of boards has bent over the edge of the roof, the iron stairs hang
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = names('cbnretal01'); WALL, DARKER, BROWN, ORANGE, PALE = rgb(170, 170, 155), rgb(41, 41, 42), rgb(116, 99, 83), rgb(188, 92, 42), rgb(206, 196, 172)
def edge_(f, left, right):
    """The dark stones at a corner of the house"""
    def g(c, u, v, w, h):
        f(c, u, v, w, h); q = np.where(left & (u < w / 2), u, np.where(right & (u >= w / 2), w - u, 99)); long = np.where((v % 3) < 1.5, 1.9, 1.2); c.lay(step(.1, -.1, q - long), DARKER); c.lay(step(.1, -.1, q - long) * step(.22, .1, np.abs((v % 1.5) - .75) - .55), DARKER * 1.35)
    return g
two, one = panes(WALL, 2, 2., 2.6, 2.4, 1, (0, 1), coat=plaster(WALL, 4)), panes(WALL, 2, 2., 2.6, 2.4, 1, (), coat=plaster(WALL, 5)); blank = plain(WALL, much=.25)
COOL_, ROSE, BLUE_, LIME = V(.42, .92, .95), V(1., .5, .82), rgb(34, 50, 150), rgb(150, 164, 74); WIDE, FLOORS = 27.6, [0, 9.6, 18.9, 28.2, 37.5, 46.8]
def front_(c, u, z):
    """The side to the street, from below: a shop window full of rose light, a deep blue board, two long bands of blue-green windows and between them a yellow board and a red one; above them hangs the great sign"""
    plaster(rgb(150, 152, 150), 4)(c); edge = np.minimum(u, WIDE - u); c.lay(step(1.7, 1.5, edge), DARKER); c.lay(.5 * band(34.4, 35.4, z, .1), DARK)
    on = field(u, z, 1.6, WIDE - 1.6, .5, 7.8); post = np.abs(((u - 1.6) / 6.1 + .5) % 1 - .5) * 6.1; glass = mix(rgb(120, 66, 104), rgb(196, 132, 168), step(0, 7, z + 1.5 * (cloud(np.c_[u, z * .3, u * 0], .5, 3, 2) - .5))); c.lay(on, glass, .4); c.lay(on * step(.3, .18, post) + band(7.6, 8.2, z, .08), DARKER * 1.3); c.glow = c.glow + ROSE * (.95 * on * step(.2, .4, post) * (.5 + .5 * step(.35, .6, cloud(np.c_[u, z * .25, u * 0], .6, 7, 2))))[:, None]
    signboard(c, u - 1.2, z - 8.5, WIDE - 2.4, 3.7, BLUE_, rgb(112, 150, 226), ['wave', 'leaf', 'ring', 'drop', 'wave', 'ring'], on=field(u, z, 1.2, WIDE - 1.2, 8.5, 12.2), frame=.25, edge=rgb(70, 92, 190), shine=1.1, back=.9)
    for a in (13.2, 26.8): on = field(u, z, 2.2, WIDE - 2.2, a, a + 7.2); wide = WIDE - 4.4; x = (u - 2.2) / wide; bars = np.min([np.abs(x - k) for k in (.1, .5, .9)], 0) * wide; cell = np.minimum(bars, np.abs(z - a - 5.) + 9 * (bars > 9)); room = .7 + .5 * step(.35, .62, cloud(np.c_[u, z * .5, u * 0 + a], .55, 9, 3)); c.lay(step(.5, .4, np.maximum(np.maximum(2.2 - u, u - WIDE + 2.2), np.maximum(a - z, z - a - 7.2))), rgb(112, 116, 116)); c.lay(on, rgb(88, 130, 132) * room[:, None] * (.75 + .5 * step(a, a + 7, z))[:, None], .35); c.lay(on * step(.3, .18, cell), rgb(150, 156, 154)); c.glow = c.glow + COOL_ * (on * step(.16, .3, cell) * room * .88)[:, None]; c.lies -= on
    for x0, x1, tone, ink, marks in ((2., 16.6, rgb(206, 190, 84), rgb(60, 62, 120), ['lamp', 'fan', 'flower', 'lamp']), (18.2, WIDE - 2., rgb(176, 30, 34), rgb(214, 120, 96), ['ring', 'sun'])): signboard(c, u - x0, z - 21.5, x1 - x0, 4., tone, ink, marks, on=field(u, z, x0, x1, 21.5, 25.5), frame=.2, shine=1.05, back=.85)
    if now['much']:                                                      # its panes go one by one
        pane_ = np.floor((u - 2.2) / 5.8) + 7 * np.floor(z / 13.4); gone = (one_(pane_, 5) < .8 * now['much']) * (np.maximum(field(u, z, 2.2, WIDE - 2.2, 13.2, 20.4), field(u, z, 2.2, WIDE - 2.2, 26.8, 34)) + field(u, z, 1.6, WIDE - 1.6, .5, 7.8)); splinters_(c, gone, np.minimum(np.abs((u - 2.2) / 5.8 % 1 - .5) * -5.8 + 2.9, 9), rgb(88, 130, 132)); c.glow = c.glow * (1 - gone)[:, None]
from houses.asia_faces import one as one_                                 # a chance for each pane (`one` is a bay here)
TILES = {k + e: (edge_(f, e == 'l', e == 'r') if e != 'm' else f, None) for k, f in (('a', two), ('b', one), ('n', blank)) for e in 'lmr'} | sliced('F', front_, WIDE, 3, FLOORS) | {'u': (shopfront(ORANGE, .3, WALL), None), 'x': (lambda c, u, v, w, h: (plaster(WALL * .96, 5)(c), leaves(c, u, v, 1.4, w - 1.4, .2, 7.4, DARKER * 1.1)), None)}
def kind(i, j, n, s):
    if i == 1: return f'F{j}{s}'
    e = 'l' if j == 0 else 'r' if j == n - 1 else 'm'
    if s == 0: return 'u' if i == 2 and j in (1, 2) else 'x' if j == 2 else 'n' + e
    return ('n' if i == 0 and s == 2 and j in (1, 2) else 'n' if dice(i, j, s, 3) < .1 else 'ab'[dice(i, j, s) > (.72 if s > 1 else .3)]) + e
BLOCKS = {'house': Block(oblong(-19.8, 19.8, -13.8, 13.8), FLOORS, kind, TILES, 9., concrete(BROWN, (8, 8), seed=5), plaster(DARKER, 4), 1.3, seed=4)}
def great_(b, M, w, h, shine=1.):
    """One of the three great boards: violet and white strokes thrown aslant over black, a thin rim of yellow-green"""
    def paint(c):
        f = np.abs(c.LN[:, 2]) > .5; u, v = c.a, c.b; s = (u * .62 - v * .78 + 30) + 1.5 * (cloud(np.c_[u, v, u * 0], .34, 5, 3) - .5) * 2; k = s % 9.2; rag = 1.3 * (cloud(np.c_[u, v, u * 0], 1.1, 8, 2) - .5); c.lay(c.all, rgb(20, 17, 30), .7); violet = f * band(.6, 5.2, k + rag, .2); white = f * band(6.2, 7.5, k + 1.3 * rag, .18) * step(.36, .44, cloud(np.c_[u, v, u * 0], .22, 12, 2)); c.lay(violet, rgb(98, 62, 146)); c.lay(white, rgb(196, 190, 200)); rim_ = step(.5, .36, np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))); c.lay(rim_, LIME); c.lies -= 1
        c.glow = c.glow + (rgb(98, 62, 146) * (.62 * violet)[:, None] + V(.8, .76, .84) * (.3 * white)[:, None]) * (1 - rim_)[:, None] * shine + LIME * (.34 * shine * rim_)[:, None]
    b.add(slabby((0, w), (0, h), (-.6, 0)), paint, M, fine=1.1)
GROUND = oblong(-20, 20.4, -14, 14)
FIRES = {'damaged': [(-4, -14, 36, 9), (20, 2, 36, 9), (-6, 12, 42, 9), (-8, -2, 47, 8)], 'ruin': [(-8, -14, 40, 10), (20, 0, 32, 12), (4, 14, 30, 11), (4, 0, 47, 12), (-18, -14, 22, 9)], 'rubble': [(0, 0, 6, 14)]}
GAPS = {'damaged': {(1, 1, 3)}, 'ruin': {(1, 0, 3), (1, 1, 3), (1, 2, 3), (1, 1, 2), (1, 0, 2), (1, 1, 1), (0, 3, 3), (0, 4, 3)}}

@seasons(REPLACES)
def make(state='whole'):
    ruin, hit = state == 'ruin', state == 'damaged'; b, up = house('cbnretal01', state, BLOCKS, (GROUND, concrete(rgb(128, 122, 112), (5, 5))), FIRES.get(state, ()), gaps={'house': GAPS[state]} if state in GAPS else (), burns=1.1 if ruin else 1., colour=WALL * .96); strewn(b, GROUND, 44, 8.)
    if state == 'rubble':                                                # the corner with the great sign stands highest; in the black hill lie a violet board and the cage that carried it, before the house its iron stairs
        crown(b, BLOCKS['house'], 12.5, 1.4, 3, {0: 15, 1: 29, 2: 13, 3: 17}, None, {0: 10, 1: 17, 2: 9, 3: 10}, .46); hill(b, (-18.4, 18.4), (-12.4, 12.4), 3.6, [(-3, 0, 10.5, 16)], (WALL * .85, DARKER * 1.3, BROWN, PALE * .7), 6)
        b.lean = put((5, 1, 17), turned(('x', -50), ('z', 34), ('y', 9))); great_(b, facing(-6.6, 0, -6.5, -90), 13.2, 13, 0.); b.lean = np.eye(4); lay_board(b, (21.6, -2, 6.4), 22, 84, 20, 8.6, rgb(206, 200, 184), ORANGE, ['pot', 'fish', 'bowl'], roll=-14, edge=DARKER, frame=.7); girders(b, [((-8, -8, 9), (9, 5, 22)), ((9, -9, 8), (-3, 7, 21)), ((-2, 9, 10), (13, 3, 20))], .34, rgb(150, 148, 136))
        b.lean = put((-4, -19, 1.2), turned(('x', 74), ('z', -7))); b.ladder((-15, 0, 0), (17, 0, 1.5), 4.4, DARKER * 1.3, 1.9); b.lean = np.eye(4); b.lean = put((-9, 2, 13), turned(('y', 24), ('z', 30))); coolers(b, (0, 0, 0), 3, 3.2, 0, 2.6, rgb(150, 148, 136)); b.lean = np.eye(4); slab_of(b, (9, -5, 11.4), (13, 9), (16, 12), -20, BLOCKS['house'].roof, 1.3, 5); return b
    nail(b, in_bays(BLOCKS['house'], {k + e: [(.25, .53, 2.6, 4.6), (.75, .53, 2.6, 4.6)] for k in 'ab' for e in 'lmr'}), .42, rgb(206, 186, 140), 5); nail(b, [(upright((19.8, -13.8, 0), (0., 1.)) @ put((u, z_, .1)), 9., 7.) for u in (6.2, 13.8, 21.4) for z_ in (16.8, 30.4)], .75, rgb(206, 186, 140), 8, 1.6); coils(b, round_rim(BLOCKS['house'].plan, 47.6, 4) + [((-15, -17.5), (6, -17.2), .2), ((23.4, -11), (23.2, 9), .2)])
    b.lean = put((19.8, 0, 36.2), turned(('x', 0 if state == 'whole' else 4 if hit else -7))); board(b, facing(.9, -13.5, 0, 0), 27, 9.8, rgb(212, 206, 190), rgb(214, 88, 30), ['pot', 'fish', 'bowl'], thick=.9, edge=DARKER * 1.2, frame=.8, shine=1.15 if state == 'whole' else .5 if hit else 0., back=.02, both_=False); b.lean = np.eye(4)
    x0, x1, z, high = 6.6, 19.6, 48.2, 13.; b.lean = put((x0, 0, 47), turned(('y', {'whole': 0, 'damaged': 4, 'ruin': 15}[state]), ('x', 0 if not ruin else 9))) @ put((-x0, 0, -47 if not ruin else -47.6))
    for q, wide in (((x0, -7, z, -90), x1 - x0), ((x1, 7, z, 90), x1 - x0), ((x1 + .3, -6.6, z, 0), 13.2)):
        if not (ruin and q[3] == 90): great_(b, facing(*q), wide, high, 1. if state == 'whole' else .6 if hit else 0.)
    c_ = [(x0, -7), (x1, -7), (x1, 7), (x0, 7)]; b.rods([((*p, 46.5), (*p, z + high + .6)) for p in c_] + [((*p, z + high + .4), (*q, z + high + .4)) for p, q in ((c_[0], c_[2]), (c_[1], c_[3]), (c_[3], c_[0]))] + [((x0, -7, z), (x0, 7, z + high)), ((x0, 7, z), (x0, -7, z + high))], .3, rgb(168, 166, 152) * (1. if not ruin else .5), 4); b.lean = np.eye(4); ruin or b.casts(oblong(x0, x1, -7, 7), (z, z + high - .5))
    b.lean = put((-3.5, 4, 46.8), turned(('z', 24 if ruin else 0), ('y', 5 if ruin else 0))) @ put((3.5, -4, -46.8)); coolers(b, (-3.5, 4, 46.8), 3, 3.2, 0, 2.6, rgb(150, 148, 136)); b.lean = np.eye(4); coolers(b, (-13.6, -4.4, 46.8), 3, 3.1, 90, 3.2, rgb(150, 148, 136)); duct(b, (-11.4, -5, 46.8), (-.6, -5, 46.8), 2.2, 2.4)
    if not ruin: escape(b, (-16, 13.4, -14.), (18.9, 34.6), (True, True), 3.6); b.ladder((9, -15.2, 34.6), (9, -14.6, 48), 2.2, DARKER)
    else: b.lean = put((-16, -14, 34.6), turned(('y', 9), ('z', -3))) @ put((16, 14, -34.6)); escape(b, (-16, 9, -14.), (18.9, 34.6), (True, True), 3.6); b.lean = np.eye(4)
    for k, (y, z0, m) in enumerate(((-12.9, 15, ['lamp']), (-.2, 12.4, ['flower']), (12.9, 3.4, ['fan']))):
        if not (ruin and k == 1): hanging(b, 19.8, y, z0, 0, 10.6, ORANGE, PALE, m, deep=5.6, shine=.12)
    if ruin: bent(b, [(-21, -15, 0), (21, -15, 3.5), (21, 15, 1), (-21, 15, 0)], [(0, 1, 3), (1, 2, 3)], 28, 47)
    elif hit: bent(b, [(-21, -15, 1.4), (21, -15, 0), (21, 15, 0), (-21, 15, 0)], [(0, 1, 3), (1, 2, 3)], 28, 47)
    return b
