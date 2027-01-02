# Shops and restaurants in the towns of Central Asia. Signs are plain fields of colour: no writing.
#   cbtrestrn2: a narrow house of ochre stone, a railing round its roof and its terrace behind, two long balconies over a striped awning in front.
#   cbtrestrn1: a tall grey house with steep slopes of green scale slates, across the street front a broad carved band of scrolls, pale storeys with a few blue shutters, arches over a dark red shop below; behind a gable, a green awning and tables with white cloths.
#   cbtsmlrtl03, cbtsmlrtl1: a shop of two steps with a brown felt roof whose edges turn up, teal awnings at one side, striped ones at the other; the first pale, the second of ochre bricks.
from houses.stan_ruins import *

def stone_restaurant(house, told):
    """U: the house; V: the lower part behind, with the terrace."""
    state = plain(told); hurt, ruin = state != 'whole', state == 'ruin'; U, W, UW = box(-16.6, 16.5, -15, 7.6), box(-16.3, 16.2, 7.1, 15.1), box(-16.6, 16.5, -15, 15.1); OCHRE, pale = rgb(216, 187, 138), rgb(222, 206, 172); corners = [(x, y) for x in (-16.6, 16.5) for y in (-15, 7.6, 15.1)]
    rough_ = rugged(OCHRE, (3.6, 1.9), 6, .2, .3, rgb(170, 130, 84), .11); coat = toothed(lambda c: (rough_(c), streaks(c, 47, .3, rgb(104, 80, 52), 9, 6), c.lay(.3 * step(9, 0, c.z + 4 * (cloud(c.P, .14, 3, 2) - .5)) * (np.abs(c.N[:, 2]) < .5), OCHRE * .5)), corners, pale * .97, (3.2, 2.1), 2.5, .45, 4, rgb(138, 102, 68)); b = Home(house, coat, told, 'FENCES TRANSPAR|MESH08|RESTAURANT|CBTRESTRN2|DEBRIS01|DEBRIS02|RUBBLE|RUBBLE01', points=1024); iron = rgb(66, 66, 68); cloth = rgb(168, 154, 112); striped = (rgb(132, 116, 84), 2.4); cover = gravel(rgb(150, 136, 108), (11, 0), walk=1.9)
    if state == 'rubble':                                                # one wall of stone stands, before it lies all the rest
        b.fires = [(-4, 7, 9, 9, 9), (9, -8, 6, 7, 8), (-9, 15, 9, 5, 12)]; o = block(UW, 50, left=23, coat=coat, cover=cover, sizes=(1.7, 1.4), sag=lambda x, y: np.clip(15 - 1.15 * y, 0, 19) * (1 - .4 * (x < -12) * (y < -10)), bites=[(16.5, -6, 12, 1.5), (-4, -15, 9, 1)], bed=(5.5, 4.4, 0, .15), slabs=3, openings=gaps(UW, [on_wall(x, 15.1, 12, 90) for x in (-9, 8)], 5, 5.6) + gaps(UW, [on_wall(3, 15.1, 1, 90)], 4.4, 7.4))
        raise_(b, [o]); foot(b, UW); fallen(b, (-7, -12, 3), (3, 4, 15), 18, cover); fallen(b, (11, -10, 3), (8, 6, 12.5), 11, coat); [beam(b, *q, .5, CHAR * 1.3) for q in (((-14, 9, 15), (5, -3, 9)), ((13, 10, 14), (2, -9, 7)))]
        mound(b, (-18, -1, -.2), (11, 13), 7, 7, n=20); mound(b, (14, -14, -.2), (9, 7), 4.5, 11, n=14); rails(b, [[(-12, -17.5, 1.6), (2, -19, .9)]], 3.4, paint=iron); awning(b, [put((8, -18, 2.6), turned(('x', 16), ('z', 8)))], 15, 4.6, 1.8, cloth, 1.8, striped); scrap(b, (-16, 24), (-27, -18), 10, coat, 4); scrap(b, (17, 27), (-12, 16), 7, coat, 5); return settle(b, 21, much=.62)
    b.fires = {'whole': [], 'damaged': [(6.6, -15, 24, 4.6, 20), (10, -8, 49, 9, 6), (-7, 7.6, 34, 3.6, 12), (-16.6, 3, 21, 3.2, 15), (16.5, -6, 31, 4, 14)], 'ruin': [(-6.6, -15, 24, 6, 20), (16.5, -2, 20, 7, 24), (-16.6, -4, 6, 7, 22), (0, 3, 27, 9, 9), (8, 15.1, 13, 5, 15), (-16.6, 11, 17, 4, 12)]}[state]
    look = dict(cover=cover, edge=stone(pale, None, None, (6, 3), 8, worn=.3), deep=.45, skirt=1.1, rim=1.9, coat=coat); tear = rent(9, -7.4, 5.6, 3.2, 32, 3)
    blocks = [block(U, 49.2, **look, tears=[tear] * hurt), block(W, 33.7, **look)] if not ruin else [block(U, 49, left=49, sizes=(1.4, .9), sag=lambda x, y: np.clip((y + 3) * 1.45, 0, 15), bites=[(16.5, -15, 12, 41)], bed=(29, 2.6, .14, -.42), ground=rgb(104, 101, 92), slabs=3, **look), block(W, 33.7, left=33.4, sizes=(1.4, .8), bites=[(-16.3, 15.1, 8, 27)], bed=(27.5, 1.8, 0, -.4), ground=rgb(104, 101, 92), slabs=1, **look)]
    u, w = blocks; kinds = ('dark', 'lit', 'drawn', 'dark', 'dark', 'lit') if not hurt else ('dark', 'out', 'drawn', 'dark', 'dark') if not ruin else ('out', 'dark', 'out'); blue = (.46, .55, .6)
    sides = [[M for looks, x in ((0, 16.5), (180, -16.6)) for M in wall_spots(looks, x, *q)] for q in (((-9.5, -.5), (11.5, 21.5, 31.5, 40), (), 999, 6), ((11.2,), (11.5, 21.5), (), 999, 6))]; rear = wall_spots(90, 15.1, (-9, 8), (12, 22)); front = wall_spots(-90, -15, (-6.6, 6.6), (18, 32.7)); door, last = wall_spots(90, 7.6, (-7,), (33.3,)), wall_spots(90, 7.6, (6,), (35.5,))
    if ruin: sides[0], sides[1], rear, front, door, last = (burst(o, q, wide, tall, r) for o, q, wide, tall, r in ((u, sides[0], 3.4, 5.4, 0), (w, sides[1], 3.4, 5.4, 0), (w, rear, 5, 6, 1), (u, front, 5.6, 7.4, 1), (u, door, 4, 7, 0), (u, last, 3.4, 5.6, 0)))
    raise_(b, blocks); foot(b, UW); many(b, sides[0] + sides[1], 5.4, 6, kinds, casement, leaf=blue); many(b, rear, 6.6, 6.4, kinds, twin); many(b, front, 7.4, 7.8, kinds[::-1], twin); flat(b, door, 4.2, 7.4, leaf_door(rgb(86, 92, 96))); many(b, last, 5.4, 6, kinds[1:] or kinds, casement, leaf=blue)
    flat(b, [on_wall(0, -15, .4, -90)], 29, 10, shopfront(29, 10, (.3, .72), (.5, .34, .2), lit=not ruin)); flat(b, [on_wall(-2, 15.1, .4, 90)], 5, 8, leaf_door(rgb(120, 62, 48)))
    for z, t in ((17.6, (('y', 7), ('x', 8))), (32.3, (('y', -3), ('x', 3)))):
        if not (ruin and z > 20): balcony(b, [on_wall(0, -15, z, -90) @ put((0, 0, 0), turned(*t) if hurt else None)], 23.2, 4.7, 4.3, iron, pale * .55, 11)
    awning(b, [on_wall(0, -15, 14.3, -90) @ (put((0, 0, 0), turned(('y', -7), ('x', 8))) if not ruin else put((3, 0, -2.5), turned(('y', -12), ('x', 20)))) if hurt else on_wall(0, -15, 14.3, -90)], 28.8 if not ruin else 24, 5.6, 2.3, cloth, 2.4, striped)
    if not ruin:
        h, z = 48.75, 33.25; edge = [[(-15.4, -4, h), (-15.4, -13.8, h), (15.3, -13.8, h), (15.3, 6.2, h), (-15.4, 6.2, h), (-15.4, -4, h)]] if not hurt else [[(1, -13.8, h), (-15.4, -13.8, h), (-15.4, 6.2, h), (15.3, 6.2, h), (15.3, -2, h)]]; rails(b, edge + ([[(-15.4, 8, z), (-15.4, 13.9, z), (15.3, 13.9, z), (15.3, 8, z)]] if not hurt else [[(-15.4, 8, z), (-15.4, 13.9, z), (-3, 13.9, z)], [(4, 13.9, z), (15.3, 13.9, z), (15.3, 8, z)]]), 4.6, paint=iron); sign(b, (-10.1, -9.3), (-20.4, -15), (25.2, 29), rgb(150, 168, 172))
        grey = metal(rgb(128, 126, 116), rust=.25); b.box((-9.5, -2.5), (-4, 3.5), (h - .5, h + 2), grey); [b.round([(0, 2.2), (.5, 2.2)], put((-6, y, h + 2), UP), lambda c: (grey(c), c.lay(step(1.9, 1.7, np.hypot(c.b, c.c)) * (.6 + .4 * ridges(np.arctan2(c.b, c.c), np.pi / 4)), DARK)), cols=12) for y in (-2, 1.6)]
        if not hurt: b.box((3.5, 10.5), (-6, 1), (h - .5, h + .9), lambda c: (c.lay(c.all, pale * .8), c.lay((c.N[:, 2] > .9) * step(.4, .6, np.minimum(3.5 - np.abs(c.x - 7), 3.5 - np.abs(c.y + 2.5))), rgb(74, 84, 88), .5), joints(c, (2.3, c.x, .2), dark=.3, wide=.2)))
        else: rails(b, [[(6, -17, 30), (14, -16, 25)]], 4, paint=iron)
    sign(b, (12.2, 13.1), (15.1, 20.4), (11.6, 16), rgb(128, 60, 52))
    if hurt: scrap(b, (-14, 24), (-27, -18), 10, coat, 4); scrap(b, (17, 26), (-16, 14), 7, coat, 5); scrap(b, (-16, 14), (17, 25), 6, cover, 6)
    if state == 'damaged': sinks(b, (-16.6, -2, 9, 16.5), (-15, -5, 4, 15.1), 49.2, (0, 1.6, 3.8, 4.4), (.2, 2., 4.8, 3.2), (.1, .6, 1.4, .6), (1.4, .5, .6, .2))
    if ruin: mound(b, (-25, -1, -.2), (9.5, 13), 6.6, 7, n=18); mound(b, (19, -13, -.2), (5, 6), 2.8, 9, n=9); [beam(b, *q, .5, CHAR * 1.4) for q in (((-14, -11, 37), (9, 4, 30)), ((-10, 6, 33), (4, -12, 33)))]; gives(b, (-16.6, 0, 16.5), (-15, 0, 15.1), (0, 18, 49), lambda x, y, z: ((.03 * z if y < 0 else 0), -.03 * z * (x > 0), 0), .4)
    return settle(b, 48 if not ruin else 46, gain=1.4 if ruin else 1.03, much=.45)
@functools.cache
def _door(colour): return lambda c, u, v: (c.lay(c.all, V(*colour) * .6, .8), c.lay(step(.3, .45, np.minimum(u, c.a.max() - np.abs(c.a))), V(*colour)), c.lay(.6 * step(.18, .1, np.abs(c.a)), DARK), c.lay(.35 * (np.abs(v % 2.6 - 1.3) > 1.15), DARK), c.__dict__.update(lies=c.lies - 1))
def leaf_door(colour): return _door(tuple(colour))

GREY, SCALE, GREEN, BLUES = rgb(222, 215, 198), rgb(86, 104, 90), rgb(46, 74, 58), rgb(66, 86, 110)
def scales(base=SCALE, size=(1.7, 1.25), seed=4): return lambda c: scaled(c, c.t / size[0], c.s / size[1], base, seed, much=.42, wide=.15)
@functools.cache
def carved(wide, high, seed=1):
    """A band of scrolls cut into pale stone: two waves that end in spirals on each side of a round shield"""
    ways = []
    for s in (-1, 1):
        for m, (x, turn, r) in enumerate(((.19, 1, .40), (.36, -1, .36), (.47, 1, .22))): t = np.linspace(0, 1, 40); a = turn * t * 3.4 * np.pi + (0 if turn > 0 else np.pi); ways.append(np.c_[wide * (.5 + s * x) + s * np.cos(a) * r * high * (1 - .82 * t) * 1.25, high * .5 + np.sin(a) * r * high * (1 - .82 * t)])
        t = np.linspace(0, 1, 50); ways.append(np.c_[wide * (.5 + s * (.07 + .42 * t)), high * (.5 + .34 * np.sin(t * 3.1 * np.pi + .4) * (1 - .3 * t))])
    t = np.linspace(0, 2 * np.pi, 30); ways.append(np.c_[wide * .5 + np.cos(t) * high * .42, high * .5 + np.sin(t) * high * .34]); ends = [(q[:-1], q[1:]) for q in ways]; A, E = (np.concatenate(q) for q in zip(*ends))
    def far(u, v):
        p, out = np.c_[u, v], np.empty(len(u))
        for i in range(0, len(p), 20000): q = p[i:i + 20000, None] - A; d = E - A; k = np.clip((q * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1); out[i:i + 20000] = np.linalg.norm(q - k[..., None] * d, axis=-1).min(1)
        return out
    def paint(c, u, v):
        ridge, under = far(u, v), far(u + .2, v + .42); edge = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); c.lay(c.all, GREY * .66, .9); blotch(c, 1.1, .8, .3, 3); c.lay(.96 * step(.56, .3, under), rgb(40, 36, 32)); c.lay(.97 * step(.36, .22, ridge), GREY * 1.12); c.lay(.7 * step(.42, .3, edge), rgb(70, 64, 56)); c.lay(step(.3, .2, edge), GREY); c.lies -= 1
    return paint
def carving(b, M, wide=27.4, high=4.5): flat(b, [M], wide, high, carved(wide, high), out=.12, fine=2.)
@functools.cache
def french(wide, tall, kind):
    """A tall window in a frame of stone with a low rail of iron before it"""
    inner = niche(wide, tall, kind, tuple(GREY * .5), tuple(GREY * .97), False, .3)
    def paint(c, u, v): inner(c, u, v); x = np.abs(u - wide / 2); on = (x < wide / 2 - .2) * step(tall * .34, tall * .33, v) * (v > .25); bars = np.maximum(np.maximum(step(.17, .1, np.abs(v - tall * .32)), step(.17, .1, np.abs(v - .5))), step(.14, .07, np.abs((u - .2) % .8 - .4))); c.lay(.92 * on * bars, rgb(34, 34, 36)); c.glow = c.glow * (1 - .8 * on * bars)[:, None]
    return paint
@functools.cache
def lunette(wide, tall, kind):
    """A broad window under an arch of long stones"""
    def paint(c, u, v):
        x, r, out = np.abs(u - wide / 2), wide / 2 - 1.25, wide / 2; y = v - (tall - out); d = np.where(y > 0, np.hypot(x, y), x); inside = step(r + .06, r - .06, d) * step(.3, .45, v); ring = (d > r) * (d < out); a = np.arctan2(np.maximum(y, 0), u - wide / 2); n = np.floor(a / np.pi * 9); joint = np.where(y > 0, np.abs((a / np.pi * 9) % 1 - .5) > .44, np.abs(v / 1.6 % 1 - .5) > .42); k = step(.1, 1, v / tall)
        c.lay(c.all, GREY * .9, .9); c.lay(ring, GREY * (.94 + .1 * (n % 2))[:, None]); c.lay(.6 * ring * joint, GREY * .45); c.lay(.55 * step(.3, .05, np.abs(d - out + .1)), GREY * .4); pane = mix(rgb(30, 34, 38), rgb(86, 98, 102), .7 * k) if kind != 'out' else np.broadcast_to(rgb(18, 17, 16), c.P.shape); c.lay(inside, pane); bar = step(.18, .1, np.minimum(np.abs(x - r * .36), np.abs(v - tall * .5))) * (kind != 'out'); c.lay(inside * bar, GREY * .8); c.lay(.5 * inside * step(r - .7, r, d), DARK); c.rough = c.rough - .3 * inside; c.lies -= 1
        if kind == 'lit': c.glow = c.glow + EVENING * (inside * (1 - bar) * .9)[:, None]
    return paint
@functools.cache
def red_front(wide, tall, lit=True):
    """The shop on the street: dark red wood and marble under a beam, two doors, glass between them"""
    RED_, MARBLE = rgb(122, 40, 34), rgb(118, 92, 82); gap = wide / 9
    def paint(c, u, v):
        n = np.floor(u / gap); x = np.abs(u % gap - gap / 2); leaf = np.isin(n, (1, 2, 6)); glass_ = np.isin(n, (3, 5)); k = step(0, 1, v / tall); c.lay(c.all, MARBLE, .7); blotch(c, 1.2, .74, .4, 5); c.lay(leaf, RED_); c.lay(leaf * step(gap / 2 - .7, gap / 2 - .8, x) * (v > 1) * (v < tall - 3.2) * (np.abs(v - tall * .4) > .4), RED_ * .5); c.lay(glass_, mix(rgb(20, 20, 22), rgb(58, 60, 62), k)); c.lay(step(gap / 2 - .28, gap / 2 - .2, x), RED_ * .55); c.lay(step(tall - 2.1, tall - 2, v), RED_ * .8); c.lay(.8 * step(.16, .08, np.abs(v - tall + 2.1)), GREY * .7); c.lay(.5 * step(tall - 2.2, tall - 3.6, v) * step(tall - 5, tall - 3.6, v), DARK); c.lies -= 1
        if lit: c.glow = c.glow + EVENING * ((glass_ + .8 * leaf * (x < gap / 2 - .8) * (v > tall * .42) * (v < tall - 3.2)) * (x < gap / 2 - .3) * (v < tall - 2.2) * (.72 + .28 * (1 - k)))[:, None]
    return paint
def storeyed(paint, bands):
    """A street front: between its storeys a moulding of pale stone over a carved dark band, and in the fields between its windows frames of stone"""
    def over(c):
        paint(c); up = np.abs(c.N[:, 2]) < .5; z = c.z; front = np.abs(c.N[:, 1]) > .5; u = np.where(front, np.abs(c.x), np.abs(c.y - 4.3)); half = np.where(front, 5.4, 3.3)
        for lo in bands: h = z - lo; c.lay(.55 * up * step(-1.5, 0, h) * (h < 0), DARK); c.lay(.95 * up * band(0, 2.3, h, .1), GREY * .98); c.lay(.75 * up * band(.45, 1.25, h, .1) * step(.16, .3, np.abs((c.t / 1.7) % 1 - .5) + .12 * np.sin(h * 7)), GREY * .36); c.lay(.6 * up * np.exp(-((h - 1.55) / .16) ** 2), GREY * .4)
        for lo, hi in ((25.9, 31.3), (36.2, 42.4)): d = np.maximum(u - half, np.abs(z - (lo + hi) / 2) - (hi - lo) / 2); c.lay(.62 * up * np.exp(-(d / .2) ** 2), GREY * .42); c.lay(.5 * up * np.exp(-((d + .55) / .26) ** 2), GREY * 1.1); c.lay(.14 * up * step(-.7, -1., d), GREY * .7)
    return over
def bright_shop(c, u, v): shopfront(28, 11.4, (.36,), (.17, .2, .2), 4.6, True)(c, u, v); c.glow = c.glow * 1.9             # by night the brightest thing in its street, as people know it
def slate_restaurant(house, told):
    state = plain(told); hurt, ruin = state != 'whole', state == 'ruin'; H = box(-15.2, 15.1, -8.4, 17); wall = storeyed(smeared(GREY, 43, 8, 8, .24, .25), (11.9, 22.5, 32.8))
    bound = toothed(wall, H, GREY * .98, (2.5, 1.5), 2.6, .5); coat = bound if not ruin else lambda c: (bound(c), c.__dict__.update(col=c.col.mean(1, keepdims=True) * V(.66, .65, .62)))             # burnt out it is evenly grey from top to bottom
    b = Home(house, coat, told, 'RESTAURANT_TRAN|VENT01|MESH08|DEBRIS01|BROKEN BLIND|SIGN|UPPERWALL01|CBTRESTRN1|OBJECT02', points=1024); slate, tar = scales(), tarred(rgb(66, 64, 60), 6, 1.); char = rgb(44, 40, 38); cornice = smeared(GREY * .82, None, 0, 3)
    def attic(M=None, whole=True):
        """The carved front over the street, with its mouldings. M: where it has fallen to"""
        k = dict(at=[M]) if M is not None else {}; line = lambda c: (cornice(c), c.lay(.45 * (np.abs(c.N[:, 2]) < .8) * step(.3, .1, np.abs((c.s if M is None else c.c) % 1.2 - .6)), GREY * .4)); b.stack(box(-15.8, 15.7, 12.4, 18.8), [(47.7, 0), (48.6, 0)], cornice, **k); b.stack(box(-15.3, 15.2, 12.8, 18.3), [(48.5, 0), (53.3, 1.5)], line, **k); b.stack(box(-14.3, 14.2, 13.6, 17.3), [(53.2, 0), (54, .1)], cornice, **k); carving(b, (np.eye(4) if M is None else M) @ on_wall(0, 18.42, 48.7, 90) @ put((0, 0, 0), about('x', -17.4)))
    if state == 'rubble':                                                # a high black frame of beams over a black floor, and before it the carved front
        b.fires = [(0, 4, 5, 13, 9), (8, 17, 5, 6, 9), (-15.2, 2, 6, 6, 12)]; o = block(H, 52, left=14, coat=coat, sizes=(1.6, 1.6), sag=lambda x, y: 4 + .32 * (17 - y) * (x < 8) + .2 * (x + 15), bites=[(4, 17, 11, 1.2), (-15.2, -2, 8, 3), (15.1, 2, 9, 2.5)], bed=(3.6, 2.6, 0, 0), slabs=1); raise_(b, [o]); foot(b, H)
        posts = {'a': (-12.6, -5.6, 29), 'c': (12.6, -4, 19), 'd': (12.4, 13.6, 13), 'e': (-12.8, 13.4, 9)}; [beam(b, (x, y, -1), (x + .5, y + .3, h), .95, char) for x, y, h in posts.values()]; [beam(b, *q, .75, char) for q in (((-12.4, -5.4, 24.5), (-15, 9, 21.5)), ((-12.4, -5.5, 25), (2, -6.4, 18.6)), ((2, -6.4, 18.9), (12.9, -4, 17.6)), ((-9, 2, 2), (4, 10, 9)), ((9, -1, 3), (-3, 8, 7)))]
        attic(put((0, 19, .6), turned(('x', 27), ('z', 5))) @ put((0, -17.5, -47.6))); fallen(b, (-9, -5, 3), (-1, 6, 8), 12, lambda c: (slate(c), c.__dict__.update(col=c.col * .45))); awning(b, [put((8, -13, 2.8), turned(('x', 20), ('z', -10)))], 12, 3.6, 1.6, GREEN, 2); scrap(b, (-22, 22), (22, 31), 9, coat, 4); scrap(b, (-21, 20), (-20, -11), 8, slate, 5); return settle(b, 15, much=.7, veil=.5)
    b.fires = {'whole': [], 'damaged': [(8, 17, 35, 4.2, 15), (4, -2, 51.6, 10, 6), (-15.2, 10, 25, 3.6, 18), (5, -8.4, 11, 5, 16), (15.1, 1, 15, 3, 9)], 'ruin': [(2, 4, 21, 12, 9)]}[state]
    o = block(H, 44.5, roofed=False, coat=coat) if not ruin else block(H, 46.5, left=47.5, coat=coat, sizes=(1.4, .9), bites=[(15.1, 17, 7, 42)], bed=(20, 2.6, .12, 0), slabs=2)
    kinds = ('dark', 'drawn', 'lit', 'dark', 'dark', 'lit', 'drawn') if not hurt else ('dark', 'out', 'drawn', 'dark') if not ruin else ('out',); all_ = lambda wide, *rows: [M for a, at, along_, z in rows for M in wall_spots(a, at, along_, (z,))]
    tall = all_(5.6, (90, 17, (-10, 10), 34.5), (-90, -8.4, (-10, 10), 34.5), (0, 15.1, (-3.4, 12), 34.5), (180, -15.2, (-3.4, 12), 34.5)); mid = all_(4.6, (90, 17, (-10, 10), 24.9), (-90, -8.4, (-10, 10), 24.9), (0, 15.1, (-3.4, 12), 24.9), (180, -15.2, (-3.4, 12), 24.9)); arches = all_(8.4, (90, 17, (-9, 9), 13.6), (-90, -8.4, (-9, 9), 13.6)); small = all_(4, (0, 15.1, (-4.5, 1.5, 7.5, 13), 14.2), (180, -15.2, (-4.5, 1.5, 7.5, 13), 14.2), (90, 17, (0,), 14.6), (-90, -8.4, (0,), 14.6))
    tall, mid = (burst(o, q, *s) for q, s in ((tall, (3.6, 7.4)), (mid, (3.2, 5.4)))) if ruin else (tall, mid); raise_(b, [o]); foot(b, H); n = len(b.pieces); many(b, tall, 5, 8, kinds, french); many(b, mid, 4.4, 6.2, kinds[::-1], niche, round_=False, colour=tuple(GREY * .5), frame=tuple(GREY * .98)); many(b, arches, 8.6, 8, kinds[2:] or kinds, lunette); many(b, small, 3.8, 6, kinds[1:] or kinds, niche, colour=tuple(GREY * .45), frame=tuple(GREY * .96))
    ruin and [setattr(p, 'paint', lambda c, paint=p.paint: (paint(c), c.__dict__.update(col=c.col * .5))) for p in b.pieces[n:]]             # the frames of its windows are as black as its walls
    b.share(solid([[(x, y, z) for x, z in ((-1.1, 0), (1.1, 0), (1.1, 7.6), (-1.1, 7.6))] for y in (0, .3)], .05), lambda c: (c.lay(c.all, BLUES), c.col.__imul__((.66 + .5 * ridges(c.c, .95))[:, None]), c.__dict__.update(lies=c.lies - 1)), [put((x, 18, z), turned(('z', t))) for x, z, t in ((13, 34.9, 64), (-6.9, 34.9, 110), (-13, 34.9, 66), (6.9, 24.4, 110), (13, 24.4, 68))][1 if hurt else 0:3 if ruin else 5], fine=1.)
    flat(b, [on_wall(-.2, -8.4, .3, -90)], 28, 11.4, bright_shop if not ruin else shopfront(28, 11.4, (.36,), (.17, .2, .2), 4.6, False)); flat(b, [on_wall(0, 17, .3, 90)], 27.6, 11.4, red_front(27.6, 11.4, not ruin)); flat(b, [on_wall(x, 4.2, .6, 0 if x > 0 else 180) for x in (15.1, -15.2)], 21, 9.8, shopfront(21, 9.8, (), (.2, .21, .22), 7, False))
    if not ruin:
        b.stack(inside_(H, -.7), [(44.1, .5), (45.2, 0), (47.7, 0), (48, .4)], lambda c: (cornice(c), c.lay(.5 * (np.abs(c.N[:, 2]) < .5) * step(.3, .12, np.abs(c.z - 45.9)), GREY * .4)), fine=.7)
        b.bar((0, -8.9, 0), (0, 12.9, 0), [(15.6, 47.9), (8.2, 52), (-8.2, 52), (-15.6, 47.9)], lambda c: split(c, slate, tar)); attic()
        face = lambda c: (cornice(c), c.lay(.75 * (np.abs(c.N[:, 1]) > .5) * np.maximum(step(.22, .1, np.abs(c.edge - .55)), step(.2, .1, np.abs(c.edge - 1.25))), GREY * .36)); b.bar((0, -10, 0), (0, -8.5, 0), [(15.5, 47.8), (15.5, 48.9), (9.4, 51.4), (7.4, 53), (4.4, 56), (-4.4, 56), (-7.4, 53), (-9.4, 51.4), (-15.5, 48.9), (-15.5, 47.8)], face)
        grey = metal(rgb(150, 138, 120), rust=.25); b.box((-5.5, 5), (-2.4, 2.3), (51.6, 55.2), lambda c: (grey(c), c.lay((c.N[:, 2] > .9) * step(.3, .5, np.minimum(np.abs(c.x + .25), np.minimum(np.abs(c.x + 5.5), np.abs(c.x - 5))) - .25) * step(1.9, 1.7, np.abs(c.y)), DARK)), top=.2, turn=turned(('y', -9), ('z', 8)) if hurt else None); b.box((-1.3, 1.3), (2.3, 11.8), (51.6, 54), lambda c: (grey(c), joints(c, (2.4, c.y, 0), dark=.3)))
        awning(b, [on_wall(7.2, -8.6, 12.2, -90) @ put((0, 0, 0), turned(('y', 12), ('x', 10)) if hurt else None)], 12.1, 4.6, 1.8, GREEN, 2.3, hem=rgb(196, 186, 140)); sign(b, (-.7, .1), (17.2, 21.4), (9.8, 13.5), rgb(150, 132, 84))
        if hurt: q = np.array([(3, -6), (7, -5), (9.5, -8), (12, -3), (9, 0), (11, 4), (6, 2.6), (2.4, 4), (4, -1)]); z = lambda x: 52 - max(x - 8.2, 0) * .554 + .16; P = lambda k: np.array([(x, y, z(x)) for x, y in k]); b.add([tank.face(P(k), n) for k, n in ((np.array([(3, -6), (7, -5), (8.2, -6.4), (8.2, 3.2), (6, 2.6), (2.4, 4), (4, -1)]), V(0, 0, 1.)), (np.array([(8.2, -6.4), (9.5, -8), (12, -3), (9, 0), (11, 4), (8.2, 3.2)]), unit(V(.554, 0, 1.))))], lambda c: (cinders(c, BURNT * .5, 3, .25), c.__dict__.update(lies=c.lies - 1)), fine=.7); [beam(b, *r, .3, rgb(70, 54, 42)) for r in (((3, -3.4, 52.3), (11, -4.4, 51)), ((3.4, .6, 52.3), (10, .9, 51.2)), ((5.4, -5.4, 52.4), (6.4, 3, 52.4)))]
    else: awning(b, [on_wall(7.4, -8.6, 11, -90) @ put((0, 0, -1), turned(('y', 20), ('x', 26)))], 12, 4.4, 1.8, GREEN, 2); beam(b, (-13.6, -6.8, 18), (-13.4, -6.6, 54), .8, char); [beam(b, *q, .6, char) for q in (((-14, 12, 36), (9, 5, 22)), ((-11, -6, 31), (6, 13, 21)))]
    white, seat = plaster(rgb(226, 222, 208) * (1 if not hurt else .5)), planks(rgb(96, 72, 50), 1.3); cloth = lambda c: (white(c), c.lay(.25 * ridges(np.arctan2(c.a, c.b), .5) * (np.abs(c.LN[:, 2]) < .5), DARK))
    for x, y, t, r in ((-4, -15.4, 0, 2.5), (6.9, -16.3, 45, 2.5)): b.box((x - r, x + r), (y - r, y + r), (1.2, 3.3) if not hurt else (.6, 2.7), cloth, turn=turned(('z', t)) if not hurt else turned(('x', 24), ('z', t)), top=.25, w=.15)
    for x, y, t in ((-9.2, -15.6, 90), (3.2, -19.6, 200), (10.5, -19.6, 160)): R = put((x, y, 0 if not hurt else .9), turned(('z', t)) if not hurt else turned(('x', 80), ('z', t))); b.box((-1.1, 1.1), (-1.1, 1.1), (0, 1.8), seat, at=[R], w=.1); b.box((-1.1, 1.1), (.85, 1.15), (1.8, 3.9), seat, at=[R], w=.06)
    if hurt: scrap(b, (-20, 22), (20, 30), 11, coat, 4); scrap(b, (17, 27), (-10, 16), 7, slate, 5); scrap(b, (-26, -17), (-8, 16), 7, coat, 7)
    if state == 'damaged': sinks(b, (-15.2, -2, 8.2, 15.1), (-8.4, 0, 8, 17), 47.7, (0, .6, 2., 1.2), (0, 2.6, 4.6, 2.4), (.2, 1., 3., 2.), (0, .2, 1., 1.2), from_=.6)
    if ruin: gives(b, (-15.2, 0, 15.1), (-8.4, 4, 17), (0, 20, 47), lambda x, y, z: (.035 * z * (1 if x < 0 else -.4), .03 * z * (y < 0), 0), .5)
    return settle(b, 45, gain=1.04 if ruin else 1.05, much=.45 if not ruin else .2, level=.36 if not ruin else .5, ring=.16 if ruin else None, smut=.34 if ruin else None)
def split(c, slope, field):
    """One paint on what slopes, another on what lies level"""
    level = c.N[:, 2] > .95; slope(c); held = c.col.copy(); field(c); c.col = np.where(level[:, None], c.col, held)

SHOPS = {'cbtsmlrtl03': dict(wall=rgb(232, 221, 207), other=rgb(66, 78, 78), strip=rgb(96, 106, 98), board=rgb(104, 142, 140), bricked=.5,
                             sunk=((0, 2.6, 4.2, .6), (.8, 5.2, 5.6, 1.2), (.4, 2., 1.6, .4), (1.6, 4.4, 1.4, .3), (.2, 1., .2, 0)), tears=([rent(-3, -9, 7.2, 3.3, 20, 2)], [rent(-9, 9.4, 4.6, 2.6, 75, 5)]),
                             fires=[(-6, -18.5, 27, 5, 13), (-4, -9, 36, 9, 7), (-16.5, 12, 24, 4, 17), (16.5, -3, 15, 3.4, 12)], scar=(-16.5, 10, 20, 3.1), broken=[(-16.5, -18.5, 10, 28)], breach=(-16.5, 3, 15, 3.4), burns=[(-4, 18.5, 27, 7, 16), (-16.5, 2, 13, 7, 22), (16.5, -6, 9, 5, 20), (9, -18.5, 24, 4, 12)]),
         'cbtsmlrtl1': dict(wall=rgb(216, 176, 124), other=rgb(68, 82, 62), strip=rgb(104, 114, 84), board=rgb(168, 92, 100), bricked=.75,
                            sunk=((.2, 1., 3.2, 3.), (.5, 2.4, 5.8, 3.8), (.2, 1., 1.8, .8), (.3, 1., 4.2, 2.6), (0, .2, 1., .6)), tears=([rent(8, -12, 4.4, 2.6, 110, 7)], [rent(8.6, 9, 6, 3.4, 65, 4)]),
                            fires=[(10.5, -18.5, 29, 4, 9), (9, -11, 36, 10, 7), (16.5, 9, 9, 4.6, 24), (-16.5, -8, 20, 3, 13)], scar=(16.5, -1, 22, 2.8), broken=[(16.5, -18.5, 12, 25)], breach=(17, -6, 12, 3.2), burns=[(7, 18.5, 27, 7, 17), (16.5, -6, 10, 8, 24), (-16.5, -9, 20, 5, 18), (-10.5, -18.5, 24, 4, 11)])}
RISE = dict(held=.62, held_damaged=1.6)                                   # so much higher the roof lies while soldiers are inside, above the strip of colour that they bring
def felt_shop(house, told):
    """P: the higher half to the left; Q: the lower to the right. In ruins it is one shell."""
    k, state = SHOPS[house], plain(told); hurt, ruin = state != 'whole', state == 'ruin'; P, Q, PQ = box(-16.5, 16.5, 0, 18.5), box(-16.2, 16.2, -18.5, .5), box(-16.5, 16.5, -18.5, 18.5); WALL, TEAL, RED, FELT = k['wall'], rgb(62, 112, 116), rgb(170, 72, 74), rgb(92, 77, 62)
    under = smeared(WALL, 34, 8, 5, .34, .36, rgb(96, 76, 58)); coat = lambda c: (under(c), bricky(c, WALL, k['bricked'])); field = gravel(rgb(140, 124, 102), (12, 0), 6, 1.2, [(-7, 9, 3), (8, 6, 2.6), (-6, -9, 3), (7, -11, 2.6)])
    b = Home(house, coat, told, 'MESH08|CBTSMLRTL1|CBTSMLRTL1_N|CBTSMLRTL1_S|CBTSMLRTL1_SN|BUILDING|DEBRIS01|RUBBLE|CBTSMRTL|OBJECT01|R2|CBTSMRTL2', weather=house != 'cbtsmlrtl03', bright=1.03, points=1024); felt = lambda c: (field(c), c.__dict__.update(lies=c.lies - .95)); hem = lambda c: (c.lay(c.all, FELT, .9), blotch(c, 1.15, .8, .2, 4), c.__dict__.update(lies=c.lies - .7))          # its warm roof stays brown in snow, as people know it
    places = dict(upper=(90, 18.5, (-11.2, -6, 6.3, 11.6), (24.2,)), front=(-90, -18.5, (-10.5, 0, 10.5), (24,))); dark = dict(round_=False, colour=(.2, .2, .2), frame=tuple(WALL * .8)); kinds = ('dark', 'lit', 'dark', 'drawn', 'dark') if not hurt else ('dark', 'out', 'dark', 'drawn') if not ruin else ('out',)
    shops = lambda: (flat(b, [on_wall(-3, 18.5, .3, 90)], 19, 12.6, shopfront(19, 12.6, (.5,), (.3, .3, .3), 3.8, not ruin)), flat(b, [on_wall(11.4, 18.5, .3, 90)], 5, 8.4, leaf_door(rgb(104, 74, 56))), flat(b, [on_wall(4.6, -18.5, .3, -90)], 21, 12.6, shopfront(21, 12.6, (.36,), (.22, .34, .34), 4.2, not ruin)), flat(b, [on_wall(-12, -18.5, .3, -90)], 6.6, 11, shopfront(6.6, 11, (.5,), (.22, .34, .34), 3.3, not ruin)))
    tilt = lambda a, down=1.4, aside=0.: put((aside, 0, -down), turned(('y', a), ('x', 6))) if hurt else np.eye(4); striped = dict(stripes=(k['strip'], 2))
    if state == 'rubble':
        s = 1 if house == 'cbtsmlrtl1' else -1; b.fires = [(10, -6, 9, 9, 8), (-8, 8, 9, 8, 8), (-16.5, 10, 8, 6, 12), (4, 18.5, 4, 6, 12)]
        o = block(PQ, 48, left=24, coat=coat, cover=felt, sizes=(1.6, 1.3), sag=corners(PQ, 12, [(1 if s > 0 else 0, 9), (2 if s < 0 else 3, 4)]), bites=[(5 * s, -18.5, 8, 1), (-16.5 * s, -3, 8, 3)], bed=(5.5, 4, 0, .06), slabs=3, openings=gaps(PQ, [on_wall(x, 18.5, 1, 90) for x in (-8, 1)], 7, 7.6) + gaps(PQ, [on_wall(-10.5 * s, 18.5, 13, 90)], 4, 4.6))
        raise_(b, [o]); foot(b, PQ); fallen(b, (-9, -13, 4), (-1.5, 1, 15.5), 17, felt); fallen(b, (13, -9, 5), (2.5, 3, 15), 15, felt); [beam(b, *q, .5, CHAR * 1.3) for q in (((-14, 4, 15), (4, -6, 9)), ((3, 14, 5), (9, 0, 17)))]
        awning(b, [put((-7 * s, 20.5, 9.6), turned(('y', -11 * s), ('x', 16), ('z', 180)))], 17, 6, 3, TEAL, .9, hem=RED); awning(b, [put((5 * s, -21, 5.2), turned(('x', 22), ('y', 9), ('z', -5)))], 16, 6, 2.6, k['other'], 1, **striped); mound(b, (17 * s, -14, -.2), (6, 7), 3.6, 5); mound(b, (-4, -23, -.2), (5, 4), 3.8, 7, n=8); scrap(b, (-26, 26), (-28, -21), 9, coat, 4); scrap(b, (-25, 25), (21, 28), 8, felt, 6); return settle(b, 22, much=.66)
    b.fires = {'whole': [], 'damaged': k['fires'], 'ruin': k['burns'] + [(0, -8, 20, 10, 9), (3, 10, 24, 9, 9), (-10.5, -18.5, 15, 7, 24), (2, -18.5, 14, 6, 26), (11, -18.5, 15, 7, 22), (16.5, 8, 10, 8, 30), (16.5, -12, 20, 7, 20), (-16.5, 11, 18, 7, 22), (-9, 18.5, 15, 7, 24), (9, 18.5, 14, 6, 26)]}[state]; b.scars = [k['scar']] if state == 'damaged' else [k['breach']]
    low = dict(edge=hem, cover=felt, deep=.5, rim=.5, skirt=.6 + RISE.get(told, 0), coat=coat, tears=()); up = RISE.get(told, 0); blocks = [block(P, 42.4 + up, **(low | (dict(tears=k['tears'][1]) if hurt else {}))), block(Q, 35.8 + up, **(low | (dict(tears=k['tears'][0]) if hurt else {})))] if not ruin else [block(PQ, 45, left=44.6, coat=coat, cover=felt, sizes=(1.4, .9), sag=lambda x, y: .16 * (18.5 - y) if y > 0 else 3 - .27 * y, bites=k['broken'], bed=(21, 2.2, 0, .17), slabs=3)]
    spots = [wall_spots(*q, (), 999, 6) for q in places.values()]; spots = spots if not ruin else [burst(blocks[0], q, 4, t) for q, t in zip(spots, (6.8, 7))]; raise_(b, blocks); foot(b, PQ); many(b, spots[0], 4, 6.8, kinds, niche, **dark); many(b, spots[1], 4.4, 7, kinds[1:] or kinds, niche, **dark)
    if not ruin:                                                         # the felt turns up over both gable walls, and the front follows it
        many(b, wall_spots(-90, 0, (-7, 7), (37.4,), (), 999, 3.8), 6.4, 3.8, kinds, niche, False, **dark)
        for (y0, y1), z in (((0, 18.5), 42.4), ((-18.5, .1), 35.8)):
            for s in (-1, 1): b.bar((s * 16.7, y0, z), (s * 16.7, y1, z), [(s * 4.2, -.6), (0, -.6), (0, 2.6), (s * 1.1, 2.6), (s * 4.2, .12)], hem, w=.2)
            b.bar((-16.6, y0 + .1, z), (16.6, y0 + .1, z), [(.6, -1), (-.2, -1), (-.2, .9), (.6, .9)], hem, w=.15)
        brown = metal(rgb(96, 82, 66), rust=.4); lost = k['tears'] if hurt else ([], []); free = lambda x, y: all(np.hypot(x - np.mean([p[0] for p in t]), y - np.mean([p[1] for p in t])) > 6.5 for q in lost for t in q)
        for x, y, z in ((-7, 9, 42.1), (8, 5, 42.1), (7, -11, 35.4), (-6, -9, 35.4)):
            if free(x, y): b.box((x - 1.9, x + 1.9), (y - 1.9, y + 1.9), (z - .5, z + .6), brown, top=.1); b.box((x - 1, x + 1), (y - 1, y + 1), (z + .6, z + 1.9), lambda c: (brown(c), c.lay((c.N[:, 2] > .9) * step(.8, .6, np.maximum(np.abs(c.a), np.abs(c.b))), DARK)), top=.15)
        if free(5, 12.7): b.box((1.6, 8.4), (10.2, 15.2), (41.8, 43.1), lambda c: (c.lay(c.all, rgb(188, 166, 126)), c.lay((c.N[:, 2] > .9) * step(1., 1.2, np.minimum(3.4 - np.abs(c.a), 2.5 - np.abs(c.b))), rgb(122, 104, 84)), c.__dict__.update(lies=c.lies - .6)))
        hurt or b.pipe([(-5, 9, 42.3), (2, 7.5, 42.3), (6, 5, 42.3)], .35, brown, cols=5, flanges=False)
    flat(b, [on_wall(-16.5, 11, 2.4, 180), on_wall(16.5, 8, 2.4, 0)], 4.6, 6.2, barred); shops()
    s = 1 if house == 'cbtsmlrtl1' else -1; awning(b, [on_wall(x, 18.5, 33.3, 90) @ (tilt(8 * s, 1) if x * s < 0 else tilt(0, 0)) for x in (-8.6, 8.9)], 11.2, 2.5, 2.4, TEAL, .4); awning(b, [on_wall(-3.2, 18.5, 19.2, 90) @ tilt(-13 * s, 3.4, -1.5 * s)], 19.4, 7.2, 5.2 if not hurt else 6.6, TEAL, .9, hem=RED)
    awning(b, [on_wall(-12.2, -18.5, 19, -90) @ (tilt(0, 0) if s > 0 else tilt(-11, 2))], 7.2, 8.6 if not hurt else 7, 5.4, k['other'], 1, (k['strip'], 1.8)); awning(b, [on_wall(4.6, -18.5, 19.4, -90) @ tilt(9 * s, 3)], 22.2, 8.9 if not hurt else 7.4, 5.6 if not hurt else 7.4, k['other'], 1, **striped)
    hurt or sign(b, (11.3, 12.2), (18.5, 25), (13.2, 18.5), k['board'])
    if hurt: b.box((-3.2, 3.2), (-.3, .3), (-2.6, 2.6), lambda c: (c.lay(c.all, k['board'] * .62), c.lay(.7 * step(.42, .6, cloud(c.L, .3, 4, 3)), SOOT)), turn=turned(('x', 84), ('z', 24 * s)), at=[put((12 * s, 27, .5))]); scrap(b, (-24, 24), (-29, -21), 8, coat, 4); scrap(b, (-22, 22), (21, 29), 8, felt, 6)
    if state == 'damaged': sinks(b, (-16.5, -6, 6, 16.5), (-18.5, -9, 0, 9, 18.5), 42.4, *k['sunk'])
    if ruin: fallen(b, (-12 * s, 12, 24), (4 * s, 3, 29), 12, felt); [beam(b, *r, .5, CHAR * 1.4) for r in (((-15, 3, 31), (9, 13, 25)), ((-12, -10, 27), (12, -4, 22)))]; gives(b, (-16.5, 0, 16.5), (-18.5, 0, 18.5), (0, 16, 45), lambda x, y, z: (.05 * z * np.sign(s) * (y < 0), .04 * z * (x < 0), 0), .5)
    return settle(b, 42 if not ruin else 40, **(dict(much=.5) if not ruin else dict(gain=1.1 if s < 0 else 1., much=.95, smut=1., ring=1.1)))          # burnt out it is black from its windows and its broken edge down, and never clean below the flames
def bricky(c, tone, much):
    """Courses of brick that show through the paint of a wall, some bricks darker, some bare"""
    up, row = np.abs(c.N[:, 2]) < .5, np.floor(c.z / 1.25); t = c.t / 3. + .5 * (row % 2); who = chance(np.floor(t), row, np.floor(c.N[:, 0] * 2 + c.N[:, 1] * 5 + .5), seed=5); old = .55 + .45 * step(.38, .58, cloud(c.P, .1, 7, 3)); gap = np.maximum(np.exp(-((np.abs(c.z / 1.25 % 1 - .5) - .5) * 1.25 / .24) ** 2), .8 * np.exp(-((np.abs(t % 1 - .5) - .5) * 3. / .22) ** 2))
    c.col = c.col * (1 + .24 * much * up * (who - .5) * 2)[:, None]; c.lay(.5 * much * up * old * gap, tone * .42); c.lay(.4 * much * up * (who < .14), tone * V(.76, .68, .62))
def barred(c, u, v): niche(4.6, 6.2, 'dark', (.14, .14, .14), (.3, .28, .26), False, .2)(c, u, v); c.lay(.8 * step(.24, .12, np.abs((u - .3) % 1. - .5)) * (np.abs(u - 2.3) < 1.9) * (np.abs(v - 3.1) < 2.6), DARK * 1.2)

def make(house, state='whole'): return {'cbtrestrn2': stone_restaurant, 'cbtrestrn1': slate_restaurant}.get(house, felt_shop)(house, state)
