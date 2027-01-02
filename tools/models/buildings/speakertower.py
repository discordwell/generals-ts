# China's speaker tower: a slim mast of crossed steel with red legs on a concrete plate; on top of it a green drum with three great square horns in white frames, a little roof in the army's colour and a tall aerial with a red lamp; half way up a green cloth on each of its four sides; at its foot two cupboards in the army's colour.
# Hit, the mast bends and a horn lies at its foot; in ruins it has buckled half way up and its head hangs over.
from buildings.propaganda_parts import *

# The game's damaged tower leans another way by night and in snow than by day, and the cloths hang on its bones: so those have files of their own (`_dark`).
REPLACES = {'whole': ['nbptower', 'nbptower_s', 'nbptower_n', 'nbptower_ns'], 'damaged': ['nbptower_d'], 'damaged_dark': ['nbptower_ds', 'nbptower_dn', 'nbptower_dns'], 'ruin': ['nbptower_e'], 'ruin_dark': ['nbptower_es', 'nbptower_en', 'nbptower_ens']}
# The game's mast is no solid thing, so each of its names goes by hand. Its red lamp stays, and by night its beams of light (OBJECT01 of the whole one, LIGHT06).
things = lambda n, *more: [*more, *(f'OBJECT{i:02}' for i in range(1, n + 1))]
HIDDEN = {'whole': ['NBPTOWER', 'NIGHT', 'BOX02'], 'damaged': things(6, 'NBPTOWER'), 'damaged_dark': things(1, 'BOX02'), 'ruin': things(5, 'NBPTOWER', 'BOX01'), 'ruin_dark': things(2, 'BOX02', 'PLANE01')}
# How the mast has given way: (how far along it, degrees), and towards where
BENT = {'whole': (((0, 0),), 0), 'damaged': (((0, 0), (1.5, 3), (28.6, 3.5), (28.9, 18), (47, 18)), 0), 'damaged_dark': (((27.3, 0), (27.6, 18), (47, 18)), 0), 'ruin': (((0, 0), (1.5, 4), (29.8, 5), (30.1, 36), (47, 36)), 27), 'ruin_dark': (((0, 0), (1.5, 10.5), (27.2, 11), (27.5, 34), (37, 34), (37.3, 61), (47, 61)), 14)}
# What breaks at the knee, for `Mast.draw`: the leg that is pulled apart, the two that give way, and the bays whose bars hang
BROKEN = {'whole': {}, 'damaged': dict(snapped=[(2, 27, 30.6)], buckled=[(3, 28.7, 1.1), (0, 28.7, .9)], torn=(3, 4)), 'damaged_dark': dict(snapped=[(2, 25.8, 29.4)], buckled=[(3, 27.5, 1.1), (0, 27.5, .9)], torn=(3, 4)),
          'ruin': dict(snapped=[(2, 27.4, 32)], buckled=[(3, 30, 1.9), (0, 30, 1.6), (1, 9, .7)], torn=(1, 3, 4, 5)), 'ruin_dark': dict(snapped=[(2, 25, 29.6)], buckled=[(3, 27.4, 1.8), (0, 27.4, 1.5), (3, 37.2, 1.2)], torn=(1, 3, 4, 5))}
# Where the game's bones let the cloths hang, each as (x, y, height) of its rows from above, the last one is its lower edge; and along which way
straight = lambda x, y: [(x, y, z) for z in (28.72, 25.27, 21.84, 18.3)]
ACROSS = dict(A=(1, 0), B=(1, 0), C=(0, 1), D=(0, 1))
CLOTHS = {'whole': dict(A=straight(6.77, 0), B=straight(-6.77, 0), C=straight(.15, -6.6), D=straight(.15, 6.74)),
          'damaged': dict(B=[(-4.31, 0, 28.72), (-4.79, 0, 25.31), (-5.27, 0, 21.91), (-5.75, 0, 18.4)], C=[(1.45, -6.6, 28.72), (1.42, -6.6, 25.27), (1.42, -6.6, 21.8)], D=straight(1.44, 6.74)),
          'damaged_dark': dict(B=straight(-6.77, 0), C=straight(.15, -6.6), D=straight(.15, 6.74)),
          'ruin': dict(B=[(-3.83, 0, 28.72), (-4.4, 0, 25.32), (-4.97, 0, 21.94), (-5.5, 0, 18.4)], C=[(3.16, -4.79, 29.19), (2.76, -5.14, 25.78), (2.4, -5.5, 22.4)], D=straight(1.44, 6.74)),
          'ruin_dark': dict(B=[(-.91, 0, 30.31), (-1.48, 0, 26.91), (-2.05, 0, 23.53), (-2.6, 0, 20.1)], C=straight(5.63, -6.6), D=straight(5.63, 6.74))}
BURNT = {'whole': [], 'damaged': [(2, -6, 1, 6), (-5, 5, 1, 5), (1, 0, 22, 6), (5, 0, 42, 4)], 'ruin': [(1, -6, 1, 7), (-5, 5, 1, 7), (2, 0, 26, 8), (8, 3, 40, 5)]}

def plate(c):
    """Grey stone with a worn red line, dirty under the mast."""
    far = np.maximum(np.abs(c.x), np.abs(c.y)); heavy(rgb(168, 164, 140), None, None, 8)(c); c.lies -= .5; up = c.N[:, 2] > .8; c.lay(up * band(5.35, 5.8, far, .08) * step(.35, .5, cloud(c.P, .4, 5, 2)) * .8, rgb(150, 60, 44)); c.lay(.6 * up * step(5.4, 2.4, far + 1.6 * (cloud(c.P, .5, 9, 2) - .5)), rgb(78, 74, 58))
def cinders(c):
    """The same plate after a fire: black from its middle out to two of its sides, the line gone there."""
    plate(c); k = step(.42, .6, cloud(c.P, .22, 31, 3) + .2 * step(6.5, 1., np.hypot(c.x - 1, c.y + 1.5)) - .08 * (c.N[:, 2] < .5)); c.col = c.col * (1 - .25 * c.all)[:, None]; c.lay(.93 * k, SOOT * (.8 + .8 * cloud(c.P, .8, 33, 2))[:, None]); c.lies -= .8 * k; c.bare = np.maximum(c.bare, k)
def cupboard(b, x, high, lean=None, dent=0.):
    """Steel with slats, in the army's colour, the height 0 at its foot. dent: a hit has pushed its upper corner in by so much, its lid hangs; soot on it."""
    def skin(c):
        banded(c); c.col = c.col * .92; on = (np.abs(c.LN[:, 1]) < .3) * (np.abs(c.LN[:, 2]) < .5) * band(.68 * high, .88 * high, c.c + high / 2, .08) * step(1.05, .9, np.abs(c.b)); c.lay(on * (.25 + .45 * ridges(c.c, .8)), DARK)
        if dent: d = c.L - V(x[1] if x[0] > 0 else x[0], 1.5 if x[0] < 0 else -1.8, high * .72); fold = np.hypot(d[:, 0] + .5 * d[:, 1], d[:, 2] * .8); c.col = c.col * (1 - .5 * band(1.15, 1.5, fold, .2))[:, None]; sooty(c, 1., 1.4 + high * .3, .85, 7, .5); k = step(.6, .7, cloud(c.P, .45, 15, 3)); c.lay(.8 * k, SOOT * 1.3); c.team = c.team * (1 - .7 * k)
    b.on('body', lean=lean)
    if dent:                                                             # the corner that looks to the camera is pushed in, its edges stay sharp: sheet that has buckled
        o = np.array([(x[0], -1.8), (x[1], -1.8), (x[1], 1.5), (x[0], 1.5)], float); hit_ = 1 if x[0] > 0 else 3; into = unit(o.mean(0) - o[hit_]); q = []
        for z, k, turn in ((-.2, 0, 0), (high * .34, .12, 0), (high * .7, 1., 2), (high - .2, .45, 5)): p = o.copy(); p[hit_] += into * dent * k; p[(hit_ + 1) % 4] += into * dent * .25 * k; a = math.radians(turn); p = (p - o.mean(0)) @ np.array([(math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))]) + o.mean(0); q.append(np.c_[p, np.full(4, z)])
        q[-1][hit_, 2] -= dent * .8; b.add(solid(q, .12), skin); lid = put((*o.mean(0), high - .1), turned(('x', 11 if x[0] > 0 else -9), ('y', 9 if x[0] > 0 else -12), ('z', 7))); a, e = (x[1] - x[0]) / 2 + .15, 1.8; b.add(solid([[(u * a, v * e, z) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (0, .35)], .1), skin, lid); b.on('body'); return
    b.box(x, (-1.8, 1.5), (-.2, high), skin, w=.18); b.box((x[0] - .15, x[1] + .15), (-1.95, 1.65), (high - .1, high + .25), banded, w=.1); b.on('body')

def make(state='whole'):
    k = state.replace('_dark', ''); hurt, ruin = k != 'whole', k == 'ruin'; b = Building(heavy(), k, HIDDEN[state]); b.soot = BURNT[k]; b.look |= dict(bright=1.05 if hurt else .96, dusty=.15); ways, turn = BENT[state]; m = Mast((0, 0, 1.4), [(0, 4.35), (47, 1.9)], ways, turn); foul = .25 + .35 * hurt; climbs = lambda paint, high: (lambda c: (paint(c), sooty(c, 1.4, high, .96, 9))) if hurt else paint
    b.slab(area_(-6.4, 6.4, -6.4, 6.4), 1.4, 3, cinders if hurt else plate); [b.box((x - .95, x + .95), (y - .95, y + .95), (1.2, 2.3), climbs(heavy(rgb(150, 142, 124), None), 7), top=.2) for x in (-4.3, 4.3) for y in (-4.3, 4.3)]
    m.draw(b, 7, .52, .33, climbs(steel(rgb(122, 42, 34), foul), 19), climbs(steel(rgb(150, 146, 138), foul), 15), **BROKEN[state])
    top = m.at(46.8); drum(b, top, 3.9, 2.8, lacquer(rgb(66, 86, 50)), crown=True if state not in ('damaged', 'ruin_dark') else 'edge')      # the game's own has less of the army's colour there
    for i, t in enumerate((0, 120, 240)):
        if hurt and i == 1: bell(b, put((-6.6, 4.2, 3.2), turned(('y', -38), ('z', 205))), 4.3, 2.85, .5, 3); continue
        droop = 5 if not hurt or i == 2 else 42 if not ruin else 74; bell(b, top @ put((3.45 * math.cos(math.radians(t)), 3.45 * math.sin(math.radians(t)), 1.2 if droop < 9 else .6), turned(('y', droop), ('z', t))), 4.3, 2.85, .45 * hurt, i)
    cap(b, top @ put((0, 0, 2.7)), 2.7 if not ruin else 2.9, 2.9)
    if not hurt: aerial(b, top @ put((0, 0, 5.5)), 15, (.34, .12), (9.6, 13.95))
    elif not ruin: a = (top @ (0, 0, 5.3, 1))[:3]; q = [a, a + (V(13.9, .1, 59.6) - a) * .6 - V(0, 0, .6), V(14.2, .1, 60.6), V(15, .1, 66)]; b.tube(q, [.34, .26, .2, .12], steel(rgb(150, 146, 138), .4), 5)
    else: b.tube([(12, 2.4, .9), (9.3, -2.6, 1.5), (6.6, -7.6, .9), (4.8, -11, .7)], [.34, .26, .2, .12], steel(rgb(150, 146, 138), .4), 5)
    cupboard(b, (4.2, 6.2), 6.8, put((0, 0, 1.4)) if not ruin else put((2.6, 3.2, 3.4), turned(('y', 80), ('z', -12))), dent=1.5 * hurt); cupboard(b, (-6.2, -4.2), 4.6, put((0, 0, 1.4)), dent=1.1 * hurt)
    for name, rest in CLOTHS[state].items():
        long = sum(math.dist(p, q) for p, q in zip(rest, rest[1:])); hangs = hanging if not hurt else functools.partial(tattered, seed=ord(name) + 5 * ruin, least=.6 - .1 * ruin); hangs(b, {f'BANNER{name}0{i + 1}': p for i, p in enumerate(rest[:-1])} | {None: rest[-1]}, 5.8, ACROSS[name], cloth(wide=5.8, long=long, burnt=.3 * hurt, lit=.5)); p = V(*rest[0]) + (0, 0, .25); d = V(*ACROSS[name], 0) * (1 if name in 'AD' else -1); mast = m.at(27.4)[:3, 3]; a = p - d * max((p - mast) @ d - 1.5, 1); b.rod(a, p + d * 3.1, .24, TIMBER * 1.4, 5); flat_cast(b, rest[0], rest[-1] if not hurt else V(*rest[-1]) + (V(*rest[0]) - V(*rest[-1])) * .25, 5.8, ACROSS[name])
    if hurt: litter_(b, [((7, -6, .2), (4, 4), 5 + 5 * ruin), ((-8, 0, .2), (3, 5), 3 + 5 * ruin)], rgb(122, 112, 96))
    m.shadow(b); b.cast.append(solid([[(top @ (3.3 * math.cos(t), 3.3 * math.sin(t), z, 1))[:3] for t in np.radians(np.arange(6) * 60 + 30)] for z in (.1, 2.6)], 0)); b.cast.append(solid([[(top @ (r * u, r * v, z, 1))[:3] for u, v in ((1, 0), (0, 1), (-1, 0), (0, -1))] for z, r in ((2.6, 2.), (5.2, 1.5))], 0))
    return b
def litter_(b, places, tone):
    for i, (at, r, n) in enumerate(places): shards(b, at, r, n, (.8, 2.2), heavy(tone, None), 11 + i)
