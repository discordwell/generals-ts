# The flats with open galleries (AsianApartmentSingle01): a long grey house of four storeys. Along both long sides run galleries, open from end to end and nearly black inside, between broad pale parapets; what stands in them is uneven, here glass, there a cloth, a few thin posts set back from the edge. Blind ends with two windows a storey, a stair tower at one end, and deep behind a high parapet a worn roof, rusty along its rims, with a pale water tank
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnaptsingle', False); REPLACES |= {'whole': ['cbnaptsingle'], 'held': ['cbnaptsingle_g']}          # with men on it the game's roof lies 3 higher, and what they bring with it
GREY, SHADE, ROOF_, RUSTED, GLASS__ = rgb(150, 146, 147), rgb(27, 29, 33), rgb(114, 104, 88), rgb(124, 86, 56), rgb(74, 104, 120)
H, LOW, HIGH, X0, X1, Y, IN = 13.3, 3.9, 11., -42., 48., 26.8, 3.9; ROOF, TOP_ = 50.3, 55.6; LEVELS = [0, 10.3, 23.6, 36.9, ROOF - .5]           # LOW to HIGH: how much of each storey is open
BAYS = [0, 15.5, 38, 43.5, 66.5, 85.6]                                   # where the posts stand, from one end wall to the other: none as wide as the next
def room_(k, seed):
    """The wall behind a gallery: black, with a little glass in it, a curtain, a door that is not quite shut, a cloth over the line"""
    def f(c, u, v, w, h):
        c.lay(c.all, SHADE, .95); c.col = c.col * (.7 + .5 * step(h, 0, v))[:, None]; q = lambda n: float(one(k, seed, n)); tall = h - 1.
        if w < 8: c.lay(field(u, v, .4, w - .4, 0, tall), GREY * .78); c.lay(.5 * band(tall - 1.5, h + 1, v, .6), DARK); return     # a closed bay, pale, between the black ones
        a = w * (.1 + .25 * q(1)); glazed(c, u, v, (a, w - 1.2 - w * .2 * q(2), .6 + 1.3 * (q(3) > .5), 4.6 + q(4)), (max(2, round(w / 4.4)), 1), GLASS__ * (.62 + .5 * q(5)), .22, rgb(66, 74, 80), seed=seed + k, tone=1.7, blind=.16, cover=rgb(138, 132, 120), vary=.7)
        for i in range(2):
            x = w * (.08 + .8 * q(6 + i)); c.lay(.8 * field(u, v, x, x + 1.3 + 2.2 * q(8 + i), 1.6 + q(10 + i), 4.8), (rgb(140, 136, 130), rgb(86, 92, 108), rgb(112, 90, 82), rgb(98, 104, 92))[int(q(12 + i) * 3.99)], .9)
        c.lay(.7 * band(h - 1.8, h + 1, v, 1.), DARK * .6)
    return f
def floor_(c): c.lay(c.all, SHADE * 1.15, .95); k = np.floor(c.x / 3.7); q = one(k, np.round(c.P[:, 2].mean()), 5); c.lay(.6 * (q > .72) * step(1.1, .9, np.abs(c.x / 3.7 % 1 - .5) * 3.7) * step(.5, .7, np.abs(c.y) - Y + IN), mix(rgb(92, 84, 72), rgb(66, 82, 62), (q * 31) % 1)); c.lies -= 1
def parapet(c):
    """A pale band, from one end of the house to the other, rain stains on it, the joint of each bay hardly seen"""
    concrete(GREY * 1.06, None, None, 5, .4)(c); up = np.abs(c.N[:, 2]) < .5; streaks(c, c.z.max(), .5, seed=6, long=4.); joints(c, (22.4, c.x, 3), dark=.16); c.lay(.5 * up * step(.5, 0, c.z - c.z.min()), DARK); c.lay(.35 * ~up * (c.N[:, 2] < 0), DARK)
def end_wall(c): concrete(GREY, (22, H), 51, 4, .45)(c); streaks(c, 55, .35, seed=9, long=16.)
def pane_(c): w, h = np.ptp(c.a), np.ptp(c.b); u, v = c.a - c.a.min(), c.b - c.b.min(); c.lay(c.all, GREY * .66, .8); glazed(c, u, v, (.45, w - .45, .9, h - .4), (2, 1), rgb(70, 92, 104), .26, rgb(118, 120, 118), seed=5, tone=1.5, blind=.3); c.lay(step(.6, .5, v), GREY * 1.15)
def landing(c, u, v, w, h): concrete(GREY, None, 50, 6, .5)(c); c.lay(field(u, v, -1, w + 1, LOW + 1.4, HIGH - 1.6), SHADE); glazed(c, u, v, (w * .3, w - 1., LOW + 1.4, HIGH - 3.4), (3, 1), rgb(66, 84, 96), .2, rgb(70, 76, 80), seed=3); c.lay(.6 * band(HIGH - 3, HIGH - 1.4, v, .5), DARK)
TILES = {'t': (landing, None), 'n': (lambda c, u, v, w, h: concrete(GREY, None, 50, 6, .5)(c), None)}
TOWER = [k * H for k in range(4)] + [51.6]; ROOFING = sheet(ROOF_, ROOF_ * .8, 4, .5, 7.4, True, patches=[(-41, -31, -25, 25, ROOF_ * (.72, .66, .66)), (20, 34, -22, -8)], worn=RUSTED, wear=.75, joint=.12, stains=[(-5.6, -4, 11), (30, 13, 5)])
BLOCKS = {'tower': Block(oblong(-48, X0, -9.6, 9.6), TOWER, lambda i, j, n, s: None if i == 1 else 't', TILES, 9.6, concrete(GREY * .94, None), concrete(GREY, None), 1.3, rooms=False)}
WOUND = {'whole': [], 'damaged': [(49, -28, 15, 36)], 'ruin': [(49, -29, 25, 16), (-14, 28, 17, 30)]}; WOUNDS = {'ruin': dict(tower=[(-49, -8, 12, 28)])}
BURNT = {'damaged': [(-22, -25, 31, 9), (24, 25, 18, 9), (48, 15, 32, 7), (12, 10, ROOF, 11), (-30, -14, ROOF, 7), (44, -24, 38, 10)], 'ruin': [(-20, -25, 18, 11), (14, -25, 32, 11), (26, 25, 19, 11), (-34, 25, 32, 9), (48, 8, 32, 9), (42, -24, 22, 15), (8, 2, ROOF - 12, 30), (-42, 17, 32, 8)]}

def galleries(b, wounds, top=ROOF):
    """Both long sides: a parapet and a black room behind it on each storey, posts behind the parapets, a closed fin at both ends. Where the corner has been shot away they end, and one sees the floors"""
    there = lambda x, y, z: all(z < q[3] - 2 or math.hypot(x - q[0], y - q[1]) > torn_at(q, max(z, q[3] + .1), TOP_) for q in wounds); bands = [(-.3, LOW), *[(HIGH + H * k, LOW + H * (k + 1)) for k in range(3)], (HIGH + H * 3, top + .5)]
    for s in (-1, 1):
        flip = lambda x: (x, s * Y)
        for z0, z1 in bands:                                             # each band in pieces, which end raggedly where it has been broken
            xs = np.linspace(X0, X1, 46); on = np.array([there(x, s * Y, (z0 + z1) / 2) for x in xs]); ends = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2)
            for a, e in ends:
                if e - a < 2: continue
                j0, j1 = (0 if a == 0 else 1.6 * dice(a, z0, s)), (0 if e == len(xs) else -1.6 * dice(e, z0, s)); x0, x1 = xs[a] + j0, xs[e - 1] + j1; ring = lambda x, t: [(x + t * .6, s * (Y - 1.1), z0), (x - t * .4, s * Y, z0), (x + t * .3, s * Y, z1), (x - t * .5, s * (Y - 1.1), z1)]; b.add(solid([ring(x0, j0), ring(x1, j1)] if s < 0 else [ring(x1, j1), ring(x0, j0)], 0 if b.hurt else .25), parapet, fine=.8)
                lo, hi = sorted((s * (Y - 1), s * (Y - IN - .2))); z1 < top and b.add([panel(np.array([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, z1 - 1.5], [0, 0, 0, 1.]]), [(x0, lo), (x1, lo), (x1, hi), (x0, hi)])], floor_, fine=.5)
        for k in range(4):
            order = BAYS if (k + (s > 0)) % 2 == 0 else [BAYS[-1] - q for q in BAYS[::-1]]
            for i, (a, e) in enumerate(zip(order, order[1:])):
                a, e = X0 + 2.2 + a, X0 + 2.2 + e; z = LOW + H * k - 1.4; h = min(HIGH - LOW + 1.5, ROOF - .3 - z)
                if not there((a + e) / 2, s * Y, z + 4): continue
                shut = e - a < 8; y = s * (Y - (.6 if shut else IN)); M = upright((a if s < 0 else e, y, z), (1., 0.) if s < 0 else (-1., 0.)); b.add([panel(np.eye(4), oblong(0, e - a, 0, h))], lambda c, k=i + 7 * k + (s > 0) * 31, w=e - a: room_(k, 5)(c, c.a, c.b, w, h), M, fine=1.)
                i and b.add(slabby((a - .45, a + .45), tuple(sorted((s * (Y - 2.4), s * (Y - IN)))), (z, z + h)), GREY * .62, fine=.6)
        for x0, x1 in ((X0, X0 + 2.2), (X1 - 2.2, X1)): there(x0, s * Y, ROOF) and b.add(slabby((x0, x1), tuple(sorted((s * Y, s * (Y - IN)))), (-.3, top + .4)), end_wall, fine=.7)
def make(state='whole'):
    more = 3.1 if state == 'held' else 0.; state = 'whole' if state == 'held' else state; roof_ = ROOF + more; wounds = WOUND.get(state, []); b, up = house('cbnaptsingle', state, BLOCKS, WOUNDS, (oblong(-48, 48, -26.8, 26.8), None), BURNT.get(state, ()), True, colour=GREY * .95)
    if state == 'rubble':
        plan = oblong(-40, 46, -25, 25); mound(b, plan, 11, (GREY, GREY * 1.15, rgb(120, 108, 92), SHADE * 2), 3, posts=3, tall=(6, 11), peak=(6, 2))
        for path, z, bites in (([(-41, -6), (-41, 25.6), (-14, 25.6)], 25, [(-41, -8, 20, 4), (-12, 26, 24, 3)]), ([(20, -25.8), (47, -25.8), (47, -6)], 11, [(18, -26, 15, 2), (47, -4, 13, 2)])): b.walls(path, (-.5, z), 1.4, closed=False, bites=bites, paint=lambda c: (end_wall(c), [c.lay(field(c.t, c.z, a, a + 9, LOW + H * k, HIGH + H * k), SHADE) for k in (0, 1) for a in (-36, -24, 24, 35)]), seed=4, fine=.8)
        for x, y, z, l, w, a, t in ((20, 8, 11, 30, 11, 24, 12), (-10, -12, 9, 26, 10, -28, 160), (-22, 8, 9, 22, 9, 30, 70)): b.lean = put((x, y, z), turned(('x', a), ('z', t))); b.add([panel(np.eye(4), oblong(-l / 2, l / 2, -w / 2, w / 2)), panel(put((0, 0, -.9)), oblong(-l / 2, l / 2, -w / 2, w / 2), (), True)], lambda c, l=l, w=w: (end_wall(c), c.lay(field(c.a, c.b, -l * .46, l * .46, -w * .06, w * .42), SHADE), c.lay(.8 * step(.9, .2, c.edge), BROKEN)), fine=.8); b.lean = np.eye(4)
        b.lean = put((4, 2, 12), turned(('x', 30), ('y', -24), ('z', 30))) @ put((5.6, 4, -56)); water(b); b.lean = np.eye(4); strew(b, oblong(-46, 46, -25, 25), 46, 4, (1.2, 3.4), (GREY, GREY * .6, SHADE * 2)); return b
    since = b.now(); galleries(b, wounds, roof_)
    for x, q, turn in ((X0, [(-Y, -9.6), (9.6, Y)], -1), (X1, [(-Y, Y)], 1)):        # the two ends
        for a, e in q:
            bites = [w for w in wounds if abs(w[0] - x) < 9]; path = [(x, e), (x, a)] if turn < 0 else [(x, a), (x, e)]; b.walls(path, (-.3, ROOF + .4), 1.2, closed=False, bites=bites, paint=end_wall, fine=.7, seed=3)
    wins = [put((X1 + .05, y - 2.6, 4.6 + H * k), turned(('x', 90), ('z', 90))) for k in range(4) for y in (-19, 19) if all(math.hypot(y - q[1], X1 - q[0]) > q[2] * .9 or 4 + H * k < q[3] - 7 for q in wounds)] + [put((X0 - .05, y + 2.6, 4.6 + H * k), turned(('x', 90), ('z', -90))) for k in range(4) for y in (-18.5, 18.5) if all(math.hypot(y - q[1], X0 - q[0]) > q[2] for q in wounds)]
    b.share(slabby((0, 5.2), (0, 5.4), (-.1, .22)), pane_, wins, fine=1.1)
    plan = oblong(X0, X1, -Y, Y); cuts = [(x, y, torn_at(q, ROOF - .5, TOP_)) for q in wounds for x, y in [q[:2]]]
    if wounds:
        block(b, inset(np.c_[flatly(plan), np.zeros(4)], V(0, 0, 1), IN + .3, False)[:, :2], LEVELS, lambda i, j, n, s: None, TILES, 30, wounds, lid=False, seed=4, inside=rgb(104, 98, 92))
    cover(b, plan, ROOF, TOP_ - ROOF, cuts, (), ROOFING, concrete(GREY * 1.04, None, TOP_, 7, .5), 3, .55) if cuts else b.roof(plan, roof_, 1.75, TOP_ - roof_, 1., (), (), ROOFING, concrete(GREY * 1.04, None, TOP_, 7, .5), seed=3, fine=.55)
    if state == 'whole': parapet_casts(b, plan, roof_, TOP_ - roof_, 2.); b.casts(oblong(X0 + 1, X1 - 1, -Y + 4.9, Y - 4.9), (-1, ROOF + .6)); [b.cast.append(solid([np.c_[flatly(oblong(X0 + 1, X1 - 1, *sorted((s * (Y - .4), s * (Y - 1))))), np.full(4, z)] for z in q], 0)) for s in (-1, 1) for q in ((-.5, LOW - .3), *[(HIGH + H * k + .3, LOW + H * (k + 1) - .3) for k in range(3)], (HIGH + H * 3 + .3, ROOF))]
    else:
        for z0, z1 in ((-1, 26), (26, ROOF)):
            left = torn_plan(inset(np.c_[flatly(plan), np.zeros(4)], V(0, 0, 1), 1., False)[:, :2], [(q[0], q[1], torn_at(q, z1 - 1, TOP_)) for q in wounds if q[3] < z1], 3, .5); b.casts(left, (z0, z1 + .6))
        parapet_casts(b, plan, ROOF, TOP_ - ROOF, 2., cuts)
    free = lambda x, y, r: all(math.hypot(x - q[0], y - q[1]) > q[2] + r for q in cuts)
    b.lean = put((0, 0, more)); free(-5, -4, 4) and state != 'ruin' and water(b); b.lean = np.eye(4)
    if state != 'ruin' and free(-27, 16, 3): comb(b, (-27, 15.8, roof_), 12., 10, 90, 6, 4.4)
    free(30, 13, 3) and plant(b, (30, 13, roof_), (5, 5, 1.6), 0, SLATE); free(22, -15, 3) and state != 'ruin' and ducts(b, [(16, -18), (22, -18), (22, -10)], roof_, 2., 1.8, rgb(150, 152, 150))
    if state == 'ruin':                                                  # the middle has sunk, and the tank has gone through the roof
        sag(b, [(-43, -28, 2), (49, -28, 3), (49, 28, 7), (-43, 28, 3), (8, 2, 19), (8, -28, 12), (8, 28, 15)], [(0, 5, 4), (5, 1, 4), (1, 2, 4), (2, 6, 4), (6, 3, 4), (3, 0, 4)], 3, 50, since[0]); b.lean = put((-3, -2, 33), turned(('y', 24), ('x', -16))) @ put((5.6, 4, -55)); water(b); b.lean = np.eye(4)
        b.lean = put((-30, 14, 46), turned(('y', 60), ('z', 30))); comb(b, (0, 0, 0), 12, 10, 90, 6, 4.4); b.lean = np.eye(4)
    b.hurt and strew(b, oblong(-46, 48, -26.8, 26.8), 34 if state == 'damaged' else 46, 4.5, (1.2, 3.2), (GREY, GREY * .6, SOOT * 1.3)); b.look |= dict(wide=.45, deep=.42); return b
def water(b):
    """The tank: a pale house of sheet on a dark foot"""
    throws(b, (-5.6, -4.2, 50), (8, 13, 12.2)); b.box((-9, -2.2), (-9.9, 1.4), (50, 56), SLATE * .62, w=0); b.box((-9.7, -1.5), (-11, 2.6), (55.2, 62.3), lambda c: (plaster(rgb(184, 192, 198), 5, 62)(c), c.lay(.9 * (np.abs(c.N[:, 2]) < .5) * band(57.2, 60., c.z, .1) * (np.maximum(band(-7.6, -6.2, c.y, .1), band(-2.6, -1.2, c.y, .1)) * (np.abs(c.N[:, 0]) > .5) + band(-6.4, -4.8, c.x, .1) * (np.abs(c.N[:, 1]) > .5)), DARK)), w=.2)
