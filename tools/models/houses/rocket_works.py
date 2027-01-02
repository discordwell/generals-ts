# The works for fireworks, on the plot of ChineeseFireworksFactory: a long low hall of pinkish-brown plaster, stained, with a dark roof sunk behind its rim and two round vents that the wind turns; on each long side two rows of wide grey panels, over each of the upper ones a hood, below it a dark box with slats; a ledge above the ground floor, a blue-green door of glass in the middle, a lean-to of boards at one end and over it a great board with rockets
# How it falls: blown open from within. One half of the roof slants from its wall down to the floor, over the other half there is none, only rubble; the front has been pushed out
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = names('cbfwfctry'); WALL, BELOW, ROOF_, RIM, PANEL_, INK, RED_, GOLD_, BOARD = rgb(124, 108, 98), rgb(112, 84, 68), rgb(46, 32, 28), rgb(136, 125, 109), rgb(136, 136, 128), rgb(44, 30, 32), rgb(186, 52, 40), rgb(214, 166, 74), rgb(122, 96, 66)
PLAN, HIGH, RIM_ = oblong(-35.2, 35., -15.2, 17.2), 31.6, 1.5; GROUND = oblong(-36, 36, -16, 18); TEAL = rgb(74, 104, 112)
def coat(i):
    """Plaster, pinkish brown, dark where water has run from the rim and below the panels, grey where it was mended"""
    def f(c): v = c.b; c.lay(c.all, WALL, .95); run = cloud(np.c_[c.a, v * .06, c.a * 0 + i], .42, 12, 3); c.col = c.col * (1 - .3 * step(.5, .68, run) * step(2, 26, v) - .2 * step(.5, .64, cloud(c.P, .08, 14 + i, 4)))[:, None]; c.lay(.45 * step(.54, .62, cloud(c.P, .11, 31 + i, 4)), BELOW); c.lay(.4 * step(.6, .68, cloud(c.P, .15, 36 + i, 3)), WALL * 1.3); c.lay(.5 * step(HIGH - 2.6, HIGH, v), DARK * 1.6); c.lay(.4 * step(3, 0, v + 2.5 * (run - .5)), DARK * 1.5); joints(c, (3.1, v, 0), dark=.1, wide=.16)
    return f
def panel_(lit, warm=V(.94, .86, .5), much=.62):
    """Frosted glass in a dark frame, upright slats in it; by night the light stands between them"""
    def f(c, u, v, w, h):
        out_ = now['much'] and who(c, 1.) < now['much']; c.lay(c.all, rgb(92, 88, 80), .8); on = field(u, v, .6, w - .6, .6, h - .5); c.lay(on, PANEL_ * (.9 + .14 * step(0, h, v))[:, None], .6); blotch(c, 1.08, .78, .35, 5); n = round(w / 1.55); x = np.abs((u / w * n + .5) % 1 - .5) * w / n; c.lay(.55 * on * step(.24, .1, x), PANEL_ * .6); c.lay(.5 * on * step(.24, .1, np.abs(v - h * .5)), PANEL_ * .55); c.lay(.5 * on * step(h - 1.6, h - .5, v), DARK)
        if out_: splinters_(c, on * step(.35, .55, cloud(c.P, .4, 7, 3)), np.minimum(np.minimum(u - .6, w - .6 - u), np.minimum(v - .6, h - .5 - v)), PANEL_); return
        if lit: c.glow = c.glow + warm * (much * on * step(.16, .36, x) * step(h, h * .3, v) * (.5 + .5 * one(np.floor(u / w * n / 2), 3)))[:, None]
    return f
def low_(c, u, v, w, h): panel_(False)(c, u, v, w, h); c.col = c.col * .92
def gate_(c, u, v, w, h):
    c.lay(c.all, TEAL * .62, .5); m = np.abs(u - w / 2); on = (m < w / 2 - .7) * (v < h - 1.1) * (v > .3); c.lay(on, TEAL * (.95 + .5 * step(0, h, v))[:, None], .35); c.lay(on * step(.3, .15, m), TEAL * .4); c.lay(on * step(.25, .12, np.abs(m - w * .25)), TEAL * .55); c.lay(on * step(.25, .12, np.abs(v - h * .38)), TEAL * .55); c.lay(on * step(.22, .1, np.abs(m - .9)) * band(h * .36, h * .56, v, .1), PANEL_ * 1.2); c.lies -= on
    if now['much'] and who(c, 1.) < now['much']: splinters_(c, on, np.minimum(np.abs(m - w * .25), np.abs(v - h * .38)) + .1, TEAL)
COLUMNS = (10.6, 35.1, 59.6)
BLOCKS = {'hall': Block(PLAN, [0, 10.8, HIGH], lambda *q: None, {}, 14., moss(ROOF_, 5), plaster(RIM, 4), RIM_, False, 3, rgb(132, 118, 100))}
FIRES = {'damaged': [(10, -15, 24, 10), (-8, 2, 31, 11), (-20, -16, 14, 9), (35, 8, 20, 9)], 'ruin': [(14, -15, 20, 12), (-14, 6, 24, 13), (4, 17, 18, 12), (35, 6, 18, 10)], 'rubble': [(0, 0, 5, 18)]}

@seasons(REPLACES)
def make(state='whole'):
    hit, ruin = state == 'damaged', state == 'ruin'; b, up = house('cbfwfctry', state, BLOCKS, (GROUND, concrete(rgb(132, 124, 110), (8, 8))), FIRES.get(state, ()), open_=('hall',) if ruin else (), colour=WALL * 1.15); strewn(b, GROUND, 52, 9.)
    if state == 'rubble':                                                # its long walls stand askew round a slope of stones; one end is held up by what was the roof, and there leans the board with the rockets
        crown(b, BLOCKS['hall'], 13, 1.5, 6, {0: 11, 1: 17, 2: 15, 3: 19}, None, {0: 8, 1: 16, 2: 18, 3: 14}, .4, teeth=8, paint=walled(coat, {i: [(u, 3.4) for u in COLUMNS] for i in (0, 2)}, (11, 5.4)), lip=RIM * .8); pale = (rgb(176, 172, 164), rgb(120, 116, 112), rgb(150, 124, 116), rgb(52, 50, 50)); hill(b, (-3, 33.6), (-13.8, 15.8), 3, [(16, 2, 10, 19)], pale, 5); hill(b, (-34, -2), (-13.8, 15.8), 1.6, [(-20, -2, 3.5, 12)], (WALL, BELOW, rgb(60, 52, 48)), 7, base=rgb(40, 34, 32))
        slab_of(b, (-16, 2, 9.6), (30, 26), (3, 15), 4, cracked(BLOCKS['hall'].roof, 4, 4), 1.5, 4, .5); slab_of(b, (7, -8, 9.4), (13, 10), (20, 12), -24, BLOCKS['hall'].roof, 1.3, 6); lay_board(b, (-22, 2, 15), 60, 62, 26.4, 11.2, INK, [GOLD_, RED_, GOLD_], ['burst', 'burst', 'burst'], thick=1., edge=GOLD_ * .8, frame=.5); b.lean = np.eye(4)
        for x, y, z, t in ((22, 7, 11, 24), (14, -4, 12.6, -18)): b.lean = put((x, y, z), turned(('y', t), ('x', 10))); turbine(b, (0, 0, 0), 2.1); b.lean = np.eye(4)
        girders(b, [((2, -10, 7), (20, 8, 17)), ((9, 11, 7), (27, 2, 14)), ((-6, -12, 6), (5, 2, 15))], .6, rgb(70, 54, 46)); lay_board(b, (-39, -17, 1.2), 84, 30, 3.9, 17, INK, [RED_, GOLD_], ['burst', 'lamp', 'burst', 'fish']); return b
    wall(b, PLAN, 0, HIGH, coat, fine=.55); q = flatly(PLAN); d = np.roll(q, -1, 0) - q; at = lambda i, u, z: upright((*q[i], 0), d[i] / np.linalg.norm(d[i])) @ put((u, z, 0)); long_ = [(i, u) for i in (0, 2) for u in COLUMNS]; box_ = metal(rgb(44, 42, 42), 4, .3)
    set_(b, PLAN, [(i, u, 20.6) for i, u in long_], panel_(True), (12.8, 7.6)); set_(b, PLAN, [(i, u, 12.3) for i, u in long_], panel_(True, V(.8, .7, .22), .42), (12.8, 7.)); set_(b, PLAN, [(i, u, 4.6) for i, u in long_ if u != 35.1] + [(i, u, 4.6) for i in (1, 3) for u in (8.6, 24)], low_, (11.6, 3.8)); set_(b, PLAN, [(0, 35.1, 0), (2, 35.1, 0)], gate_, (12.2, 8.4)); set_(b, PLAN, [(i, u, 15.5) for i in (1, 3) for u in (8.6, 24)], panel_(False), (9.6, 7.))
    b.share(slabby((-6.9, 6.9), (-.5, .2), (0, 1.5)), plaster(WALL * .8), [at(i, u, 28.9) for i, u in long_], fine=.7); ledge(b, PLAN, 10.1, .9, .7, plaster(rgb(70, 62, 54), 3))
    if not ruin: b.share(slabby((-3, 3), (0, 3.6), (0, 2.9)), lambda c: (box_(c), c.lay((c.LN[:, 2] > .5) * band(.4, 3.2, c.b, .1) * step(.4, .7, ridges(c.a, .85)), rgb(118, 112, 104)), c.lay((c.LN[:, 2] > .5) * step(.3, .15, np.abs(c.a)), DARK)), [at(i, u - .6, 21.2) for i, u in long_], fine=1.)
    wood = planks(BOARD, 1.3); nail(b, in_walls(PLAN, [(i, u + e, z) for i, u in long_ for e in (-3.2, 3.2) for z in (20.6, 12.3)], (6.4, 7.2)), .5, rgb(216, 146, 56), 5); coils(b, round_rim(PLAN, 32.9, 5) + [((-30, -19.4), (-8, -19.6), .2), ((10, -19.6), (30, -19.4), .2), ((38.6, -8), (38.4, 12), .2)])
    b.lean = put((-43, 0, 0), turned(('y', 0 if not ruin else -8))) @ put((43, 0, 0)); b.add([grid(np.array([[(-35.2, 5.2, 11.), (-35.2, -10.4, 11.)], [(-43.2, 5.2, 7.4), (-43.2, -10.4, 7.4)]]), np.broadcast_to(unit(V(-3.6, 0, 8)), (2, 2, 3))), grid(np.array([[(-43.2, 5.2, 7.5), (-43.2, -10.4, 7.5)], [(-43.2, 5.2, 0), (-43.2, -10.4, 0)]]), np.broadcast_to(V(-1., 0, 0), (2, 2, 3)))], lambda c: (setattr(c, 't', c.y), wood(c)), fine=.8); b.add([Sheet(np.array([(-35.2, y, 0), (-43.2, y, 0), (-43.2, y, 7.4), (-35.2, y, 11.)], float), np.broadcast_to(V(0, s, 0.), (4, 3)), np.array([(-35.2, 0), (-43.2, 0), (-43.2, 7.4), (-35.2, 11.)]), np.array([(0, 1, 2), (0, 2, 3)])) for y, s in ((5.2, 1), (-10.4, -1))], wood, fine=.7); b.lean = np.eye(4); b.casts(oblong(-42.6, -35, -10, 4.8), (-1, 7))
    marks = dict(shine=1., edge=GOLD_ * .8, frame=.5)
    if not ruin: b.lean = put((-32.4, .7, 33), turned(('y', 0 if not hit else 10), ('z', 0))); board(b, facing(.3, 13.2, .4, 180), 26.4, 11.2, INK, [GOLD_, RED_, GOLD_], ['burst', 'burst', 'burst'], thick=1.2, **marks); b.rods([((.9, y, -1), (.9, y, 9)) for y in (-11, 0, 11)] + [((6, y, -1.2), (1, y, 8)) for y in (-11, 0, 11)], .25, STEELY * .6, 4); b.lean = np.eye(4)
    else: b.lean = put((-27, 2, 32), turned(('y', 66), ('z', 12))); board(b, facing(0, 13.2, 0, 180), 26.4, 11.2, INK, [GOLD_ * .7, RED_ * .8, GOLD_ * .7], ['burst', 'burst', 'burst'], thick=1., **marks); b.lean = np.eye(4)
    if not ruin: board(b, facing(-32.1, -19.4, 10.2, 0), 3.9, 21.4, INK, [RED_, GOLD_], ['burst', 'lamp', 'burst', 'fish', 'burst'], **marks)
    if not ruin: [turbine(b, (21.3, y, HIGH), 2.1) for y in (7.6, -6.4)]; b.vent((-4, 9, HIGH), (6, 4, 2), paint=metal(rgb(110, 100, 90), rust=.4))
    if ruin:
        k = BLOCKS['hall']; parapet(b, k); shell(b, k, 1, WALL * .66, None, edge=RIM); b.floor(oblong(-34, 33.8, -14, 16), 1., floor_(WALL * .6), fine=.35); plate(b, torn_field(-33.8, 5, -13.8, 15.8, (1,), 3, 3.6, 1.7), 17.5, (-.52, .04), cracked(k.roof, 4, 4), 1.5, .5); b.casts([(-32, -13), (-6, -13), (-6, 15), (-32, 15)], (-.5, 15))
        rubble_field(b, (-4, 33.8), (-14, 16), 13.5, 2.2, tone=BROKEN * .62, edge=-3.); debris(b, (12, 0, 13), (16, 11), 22, (1.6, 4.8), plaster(BROKEN * .95), 5, 3.); b.rods([((6, -10, 14), (26, -3, 20)), ((10, 12, 14), (22, -8, 19)), ((4, 2, 14), (-10, 12, 23))], .55, rgb(58, 48, 42), 4); [turbine(b, (x, y, z), 2.1) for x, y, z in ((23, 8, 15.5), (20, -5, 15))]
        bent(b, [(-37, -17, 0), (-6, -17, 2), (8, -17, 8.5), (37, -17, 1.5), (37, 19, 0), (10, 19, 6), (-37, 19, 0)], [(0, 1, 6), (1, 5, 6), (1, 2, 5), (2, 3, 5), (3, 4, 5)], 12, 33)
    elif hit: bent(b, [(-37, -17, 0), (8, -17, 2.4), (37, -17, .6), (37, 19, 0), (10, 19, 1), (-37, 19, 0)], [(0, 1, 5), (1, 4, 5), (1, 2, 4), (2, 3, 4)], 14, 33)
    return b
