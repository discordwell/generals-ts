# The terrace on which the Temple of Heaven stands: three rounds of white marble, one on the other, each with a balustrade, rosy paving on them, and six stairs that go up in three flights. Where the game has it, its height too: 5.1, 10.3 and 15.8, and the rails 3 above.
from houses.plates_parts import *

MARBLE, ROSE = rgb(238, 230, 218), (rgb(178, 132, 108), rgb(190, 148, 122), rgb(164, 118, 98), rgb(196, 160, 134), rgb(172, 128, 110))
ROUNDS = ((98.6, 0., 5.1), (83.6, 5.1, 10.3), (67.6, 10.3, 15.8))           # how far out, from, to
STAIRS = (0, 53, 90, 127, 180, 270)                                          # the ways in which they go up, in degrees
MID, RAIL, HALF = V(0, .9, 0), 2.9, 7.3                                      # of the three rounds; how high the rails are; half of a stair with its cheeks
PANEL, DEEP = 9., 15.                                                        # how long a piece of balustrade is; how deep a ring of paving

def marble(seed=3, dark=1.):
    """White stone, old: grey where rain runs down, yellow in the corners, soft veins"""
    def paint(c):
        P = own(c, seed); c.lay(c.all, MARBLE * dark, .8); vein = np.abs(cloud(P + .9 * cloud(P, .5, 5, 2)[:, None], .32, seed, 3) - .5); hit(c, MARBLE * V(.80, .80, .80), .5 * step(.035, .0, vein)); c.col = c.col * (1 + .12 * (cloud(P, .8, seed + 2, 3) - .5))[:, None]
        run = cloud(np.c_[(c.a + c.b) * 1.2, c.c * .16, 0 * c.a], 1., seed + 5, 2); hit(c, MARBLE * V(.66, .62, .54), .5 * step(.5, .72, run) * (np.abs(c.LN[:, 2]) < .5)); c.lies[:] = -.3
    return paint
def wallpiece(high):
    """A piece of the wall of a round, along X, what one sees of it at -Y: a foot, courses of stone, a cornice; on the cornice the balustrade, a post at its left end"""
    return strake([(-.7, -2.), (-.7, .9), (-.3, 1.1), (-.3, high - 1.1), (-.95, high - .7), (-.95, high), (.9, high)], 0, PANEL)
def courses(high):
    stone = marble(3)
    def paint(c): stone(c); row = np.floor((c.c - 1.1) / 1.35); d = np.minimum(np.abs((c.c - 1.1) / 1.35 - np.round((c.c - 1.1) / 1.35)) * 1.35, np.abs((c.a / 4.5 + .5 * (row % 2)) % 1 - .5) * -4.5 + 2.25); hit(c, MARBLE * .5, .6 * step(.14, .04, d) * (c.c > 1) * (c.c < high - 1.2)); c.col = c.col * (1 - .35 * step(high - 1.9, high - 1.1, c.c) * (c.c < high - 1.05))[:, None]; hit(c, MARBLE * V(.62, .58, .5), .55 * step(2., 0, c.c + 1.2 * (cloud(own(c), .5, 7, 2) - .5)))
    return paint
def strake(rows, x0, x1):
    """Flat faces along X, one after the other: each (y, z) to the next"""
    at, no, flat, tri, far = [], [], [], [], 0.
    for (y, z), (u, w) in zip(rows, rows[1:]): n = unit(V(0, -(w - z), u - y)); k, long = len(at), math.hypot(u - y, w - z); at += [(x0, y, z), (x1, y, z), (x1, u, w), (x0, u, w)]; no += [n] * 4; flat += [(x0, far), (x1, far), (x1, far + long), (x0, far + long)]; tri += [(k, k + 1, k + 2), (k, k + 2, k + 3)]; far += long
    return [Sheet(np.array(at, float), np.array(no, float), np.array(flat, float), np.array(tri))]
def rail(high, long=PANEL): t = high + RAIL - .5; return strake([(-.85, high), (-.85, t - .3), (-.5, t), (.3, t), (.6, t - .3), (.6, high)], .5, long - .5)
def carved(c): marble(5)(c); front = np.abs(c.LN[:, 1]) > .7; u, w = (c.a - .5) / (PANEL - 1.) * 2 % 1, c.c % 50; z = c.c - c.c.min(); hole = front * band(.16, .84, u, .04) * band(.55, 1.5, z, .12); hit(c, MARBLE * .5, .5 * hole); hit(c, MARBLE * .6, .5 * front * band(.02, .08, u, .02))
def post(high):
    """A square post with a cap that comes to a blunt point"""
    at, no, flat, tri, w = [], [], [], [], .8; top = high + RAIL
    for k in range(4):
        M = turned(('z', 90 * k))
        for p, n, f in (([(-w, -w, high), (w, -w, high), (w, -w, top), (-w, -w, top)], (0, -1, 0), 0), ([(-w, -w, top), (w, -w, top), (.2, -.2, top + .42), (-.2, -.2, top + .42)], (0, -.6, 1), RAIL)):
            q = len(at); at += [tuple(M @ V(*r) + V(0, -.3, 0)) for r in p]; no += [tuple(M @ V(*n))] * 4; flat += [(x + k * 1.25, f + z) for x, z in ((-w, 0), (w, 0), (w if not f else .2, RAIL if not f else .7), (-w if not f else -.2, RAIL if not f else .7))]; tri += [(q, q + 1, q + 2), (q, q + 2, q + 3)]
    return [Sheet(np.array(at, float), unit(np.array(no, float)), np.array(flat, float), np.array(tri))]
def paved(v, size=(18., DEEP), deep=1.):
    """Rosy stones in courses, each course its own: no two stones alike"""
    def paint(c):
        P = own(c, v); row = np.floor(c.b / 3.); long = 3.4 + 2.2 * chance(row, seed=v + 3); k = np.floor(c.a / long + chance(row, seed=v + 9)); who = chance(k, row, seed=v + 5); u = np.abs((c.a / long + chance(row, seed=v + 9)) % 1 - .5) * -long + long / 2; d = np.minimum(u, np.abs(c.b / 3. - np.round(c.b / 3.)) * 3.) + .16 * (cloud(P, 1.3, 7, 2) - .5)
        c.lay(c.all, np.array(ROSE)[(who * 997).astype(int) % 5] * (.9 + .2 * chance(k, row, seed=v + 7))[:, None], .85); c.col = c.col * (1 + .18 * (cloud(P, .7, 3, 3) - .5))[:, None]; hit(c, ROSE[2] * .5, .75 * step(.2, .06, d)); c.col = c.col * (1 - deep * (.42 * step(3.2, 0, size[1] - c.b) + .28 * step(1.6, .2, c.b)))[:, None]; c.lies[:] = -.2 - .4 * step(.3, .6, cloud(P, .22, 11, 2))
    return paint
def sector(inner, outer, angle):
    """A piece of a ring of paving, flat as it lies: its own X goes round, its Y inwards"""
    w = np.radians(angle / 2); at = [(-np.sin(w) * outer, 0), (np.sin(w) * outer, 0), (np.sin(w) * inner, np.cos(w) * (outer - inner)), (-np.sin(w) * inner, np.cos(w) * (outer - inner))]; q = np.array(at); q[:, 0] += np.sin(w) * outer; return [Sheet(np.c_[q, 0 * q[:, :1]], np.broadcast_to(V(0, 0, 1.), (4, 3)), q.copy(), np.array([(0, 1, 2), (0, 2, 3)]))]
def flight(high, deep=11.6, n=7):
    """Steps that go up along -Y to Y, and a cheek of marble at each side with its rail"""
    at, no, flat, tri, far = [], [], [], [], 0.; rows = [(0., 0.)] + [q for i in range(n) for q in ((deep * i / n, high * (i + 1) / n), (deep * (i + 1) / n, high * (i + 1) / n))]
    for (y, z), (u, w) in zip(rows, rows[1:]): n_ = V(0, 0, 1.) if u > y else V(0, -1., .25); k, long = len(at), u - y + w - z; at += [(-5.4, y, z), (5.4, y, z), (5.4, u, w), (-5.4, u, w)]; no += [n_] * 4; flat += [(0, far), (10.8, far), (10.8, far + long), (0, far + long)]; tri += [(k, k + 1, k + 2), (k, k + 2, k + 3)]; far += long
    return [Sheet(np.array(at, float), unit(np.array(no, float)), np.array(flat, float), np.array(tri))]
def stepped(c): marble(7, .94)(c); hit(c, MARBLE * .55, .55 * (np.abs(c.LN[:, 2]) < .5)); hit(c, MARBLE * V(.76, .72, .64), .5 * step(3.2, .6, np.abs(c.a)) * step(.35, .6, cloud(own(c), .5, 3, 2)))

BURNS = ((287, 45, 8.0), (214, 50, 8.9), (334, 53, 7.4), (22, 47, 8.2), (108, 48, 7.8), (236, 75, 6.6), (312, 75.5, 6.2), (28, 75, 6.7), (154, 75, 6.4), (203, 91, 6.3), (296, 90.5, 6.8), (343, 91, 5.8), (72, 91, 6.4))          # a dozen small ones on the paving, none before a stair: way, how far out, how large
def foot(z): return lambda c: .78 * step(1.5, .1, c.c - z)                 # so much soot stays on a wall or a rail whose foot is at z: its white ring is what one knows the place by
def at_(w, r, z=0.): w = np.radians(w); return put(MID + V(np.cos(w) * r, np.sin(w) * r, z), turned(('z', np.degrees(w) + 90)))      # X goes round against the clock, Y inwards
def make(state='whole'):
    b = Plate(state, [(MID[0] + 98 * np.cos(w), MID[1] + 98 * np.sin(w)) for w in np.linspace(0, 2 * np.pi, 32, endpoint=False)], 'pale', [(MID[0] + r * np.cos(np.radians(w)), MID[1] + r * np.sin(np.radians(w)), size) for w, r, size in BURNS], 5, more=False); b.points = 1024; b.replaces = replaces('cbntmplhvn_tr', state)
    for i, (r, z0, z1) in enumerate(ROUNDS):
        half = np.degrees(HALF / r); gaps_ = [(a + half, (STAIRS[(k + 1) % 6] + 360 * (k == 5)) - half) for k, a in enumerate(STAIRS)]; n = 36; high = z1 - z0; walls, rails, posts = [], [], []
        for a, e in gaps_:
            m = max(1, round(np.radians(e - a) * r / PANEL)); step_ = (e - a) / m; long = 2 * r * np.sin(np.radians(step_ / 2)); posts += [at_(a + step_ * k, r, z0) for k in range(m + 1)]
            for k in range(m): M = at_(a + step_ * (k + .5), r * np.cos(np.radians(step_ / 2)), z0) @ np.diag([long / PANEL, 1, 1, 1]) @ put((-PANEL / 2, 0, 0)); walls.append(M); rails.append(M)
        b.lay(wallpiece(high), courses(high), walls, soot=foot(0.)); b.lay(rail(high), carved, rails, soot=foot(high)); b.lay(post(high), marble(9), posts, soot=foot(high)); inner = ROUNDS[i + 1][0] - .4 if i < 2 else 50.
        for o, q in ((r - .4, inner),) + (((50., 33.), (33., 14.)) if i == 2 else ()):
            m = 24 if i == 2 else round(2 * np.pi * o / 17); sheets, where = spread(sector(q, o, 360 / m)), {}          # all rounds of the upper paving have as many pieces, or their straight sides leave slits between them
            [where.setdefault(int(b.dice.integers(4)), []).append(at_(360 * (k + .5) / m, o * np.cos(np.pi / m), z1) @ put((-np.sin(np.pi / m) * o, 0, .05))) for k in range(m)]; [b.lay(sheets, paved(v, deep=float(i < 2)), p) for v, p in sorted(where.items())]
        b.lay(flight(high + .02), stepped, [at_(a, r + 9.4, z0) for a in STAIRS], soot=.6)
        for s in (-1, 1): b.lay(solid([[(x, y, z) for y, z in ((-.9, -1.6), (12.4, -1.6), (12.4, high + RAIL - .6), (10.6, high + RAIL - .6), (.6, RAIL - .9), (-.9, RAIL - .9))] for x in (s * 5.3, s * 6.7)], .3), marble(11), [at_(a, r + 9.4, z0) for a in STAIRS])
    b.add([panel(put(MID + V(0, 0, 15.8)), [(14.4 * np.cos(w), 14.4 * np.sin(w)) for w in np.linspace(0, 2 * np.pi, 24, endpoint=False)])], lambda c: (marble(13)(c), hit(c, MARBLE * .5, .6 * step(.25, .08, np.abs(np.hypot(c.x, c.y - .9) - 8)))))
    for r, z0, z1 in ROUNDS: b.casts([(MID[0] + (r - .5) * np.cos(w), MID[1] + (r - .5) * np.sin(w)) for w in np.linspace(0, 2 * np.pi, 28, endpoint=False)], (z0 - 1, z1 + 1.))
    return b
def replaces(house, state): return [house if state == 'whole' else house + 'd']
