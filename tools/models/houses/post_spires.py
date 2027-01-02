# Four slender towers of the towns, from which one sees far: the tall one of blue-white plaster with an open gallery under a blue ribbed dome and a needle (cbtower01); the six-sided one in three stages with a bulb on top (cbtower02); the square one of rose stone with a blue band and a white cap (cbtower04); the eight-sided one of patterned brick (cbtower05).
# When they fall they lie along X, as people have known them.
import re
from houses.posts_parts import *

CHALK, INDIGO, AZURE, BAND, PALE_STEEL, DARKWOOD = rgb(214, 218, 224), rgb(52, 68, 90), rgb(80, 106, 130), rgb(112, 100, 86), rgb(170, 180, 190), rgb(56, 52, 50)
HONEY, HONEY2, RAIL_ = rgb(182, 144, 90), rgb(196, 158, 102), rgb(44, 48, 52)
ROSE_, ROSE2, TEAL, CREAM_, WHITE_ = rgb(232, 190, 168), rgb(122, 74, 58), rgb(98, 130, 154), rgb(226, 216, 198), rgb(214, 210, 212)
BRICK_, BRICK2 = rgb(196, 156, 106), rgb(76, 62, 42)
def lie(x, z, y=0., turn=0., tilt=0., roll=0.):
    """Where a fallen piece lies: its lower end, how it is turned on the ground, how much its far end is higher, how far it has rolled"""
    return put((x, y, z), about('z', turn) @ about('y', -tilt) @ LYING @ about('z', roll))

def bent_top(x, y, at, by):
    """Everything above the height `at` leans: degrees about X and about Y, and so far aside"""
    return put((by[0], by[1], at), turned(('x', x), ('y', y))) @ put((0, 0, -at))

# ---------------------------------------------------------------- the tall one with the dome
TIERS = [(.2, 12.35, 10.0, 3.3), (2.9, 10.45, 9.1, 3.3), (5.7, 9.4, 8.2, 3.1), (8.4, 8.5, 5.5, 3.7)]          # of the dome, from below: where each begins, how wide it is there and where the next one begins, how high it is
def tier(c, low, high):
    """Plaster run down like cloth: pale above, blue below, and a dark wavy line before its edge"""
    q = np.arctan2(c.c, c.b) * 8 / (2 * np.pi); wave = .5 * np.cos(q * 2 * np.pi) + .16 * np.cos(q * 6 * np.pi); v = (c.a - low) / (high - low) - .13 * wave; thread = cloud(np.c_[np.cos(q * np.pi / 4) * 9, np.sin(q * np.pi / 4) * 9, c.a * .10], 1.1, 4, 2); c.lay(c.all, mix(mix(INDIGO * 1.5, AZURE * 1.35, step(.10, .34, v)), rgb(176, 196, 208), .85 * step(.32, .70, v)), .55); c.col = c.col * (.52 + .98 * thread)[:, None]; c.lay(.9 * np.exp(-((v - .17) / .055) ** 2), INDIGO * .42); c.lay(.45 * np.exp(-((v - .40) / .04) ** 2), INDIGO * .6); c.lay(.5 * step(.06, -.02, v), rgb(150, 172, 186)); c.lies -= .75
def frieze_(base, tile):
    """A dark band with a row of tiles in it"""
    def paint(c): c.lay(c.all, base, .8); u, v = c.t / 2.4 - np.floor(c.t / 2.4), c.s / 2.1 - np.floor(c.s / 2.1); on = band(.14, .86, u, .05) * band(.18, .82, v, .05) * (np.abs(c.N[:, 2]) < .6); c.lay(on * .8, tile); c.col = c.col * (.86 + .28 * chance(np.floor(c.t / 2.4), np.floor(c.s / 2.1), seed=4))[:, None]; blotch(c, 1.08, .9, .2, 3)
    return paint
def panelled(c):
    """The breast wall of the gallery: brown boards carved into fields, a blue-green edge above and below"""
    c.lay(c.all, rgb(122, 104, 86), .7); flat = np.abs(c.N[:, 2]) < .6; into = flat * ((c.LN[:, :2] * c.L[:, :2]).sum(1) < 0); h = c.P[:, 2] if np.ptp(c.L[:, 2]) > 6 else c.s; u = c.t / 4.2 - np.floor(c.t / 4.2); z = c.L[:, 2] - 74.5; frame = np.minimum(np.minimum(u, 1 - u) * 4.2, np.minimum(z - 1.2, 6.5 - z)); c.lay(flat * .6 * np.exp(-((frame - .5) / .16) ** 2), rgb(44, 36, 30)); c.lay(flat * .35 * step(.9, 1.2, frame), rgb(150, 128, 104)); c.lay(flat * .8 * np.maximum(step(6.5, 6.7, z), step(1.2, 1., z)), TEAL * .72); blotch(c, 1.08, .86, .25, 3); streaks(c, 82, .3, rgb(60, 50, 42), 5); chip = chance(np.floor(c.t / 1.7), seed=5); c.lay(.8 * (np.abs(c.N[:, 2]) >= .6) * step(.55, .6, chip), rgb(168, 172, 170)); c.lay(.8 * (np.abs(c.N[:, 2]) >= .6) * step(.35, .3, chip), rgb(40, 44, 50)); c.lay(flat * .7 * step(7.2, 7.3, z + 1.1 * chip) * step(.5, .55, chip), rgb(160, 164, 162)); c.lies -= .7; c.col = c.col * (1 - .68 * into)[:, None]
def dome_(b, M, needle=True, paint=None):
    """The dome over its posts: it stands at the height 0 of M"""
    b.add(lathe([(-.5, 11.4), (.1, 12.2), (.1, 0)], 16, 0), INDIGO * .5, M @ put((0, 0, 0), UP), fine=.5)
    n = 32; a = np.arange(n + 1) * 2 * np.pi / n
    for k, (z, r0, r1, high) in enumerate(TIERS):                       # each hangs over the one below, its edge in waves
        wave = .5 * np.cos(a * 8 + np.pi * (k % 2)) + .5; low = z - .55 * wave; rows = [(low, r0 - .45, -.25), (low, r0 + .2 * wave, -.2), (low + .26 * high, r0 - .36 * (r0 - r1), .25), (low * .35 + (z + .62 * high) * .65, r0 - .74 * (r0 - r1), .3), (np.full(n + 1, z + high), r1, .5)]
        P = np.stack([np.c_[np.full(n + 1, 0.) + h, np.cos(a) * r, np.sin(a) * r] for h, r, _ in rows]); N = np.stack([np.c_[np.full(n + 1, up), np.cos(a), np.sin(a)] for *_, up in rows]); N = N / np.linalg.norm(N, axis=-1, keepdims=True); b.add([grid(P, N)], (lambda k, z, high: lambda c: tier_(c, k, z, high, paint))(k, z, high), M @ put((0, 0, 0), UP), fine=.9)
    b.add(lathe([(11.6, 5.6), (12.3, 5.65), (12.75, 5.2), (12.5, 4.4), (11.5, 3.9), (11.5, 0)], 16, 0), lambda c: (c.lay(c.all, AZURE * .8), c.lay(step(5.3, 4.9, np.hypot(c.b, c.c)), rgb(16, 20, 26)), c.__setattr__('lies', c.lies - 2)), M @ put((0, 0, 0), UP), fine=.9)          # open at its top: a dark ring, and the needle out of it
    needle and b.add(lathe([(11.4, 1.5), (13., 1.35), (13.6, .8), (16.6, .62), (17., 1.05), (17.8, 1.05), (18.3, .55), (28, .34), (33.3, .1), (33.3, 0)], 8, 0), metal(PALE_STEEL * 1.15, 4), M @ put((0, 0, 0), UP), fine=.9); shade_of(b, M, [ring(8, r, 0, z) for z, r in ((0, 12.2), (6, 8.8), (12.4, 4))])
def tier_(c, k, z, high, paint): tier(c, z - .3, z + high)
def well(c):
    """The floor of the gallery: in the shade of the dome, dark, and no sand is blown onto it"""
    c.lay(c.all, rgb(66, 58, 54)); joints(c, (2.2, c.y, 0), dark=.35, wide=.2); blotch(c, 1.2, .75, .2, 4); c.lay(.45 * step(9.6, 7.2, np.hypot(c.a, c.b)), rgb(28, 26, 28)); c.lies -= 3; c.bare = c.all
def gallery_(b, M, state, posts=range(8)):
    """The round-going gallery with its eight posts"""
    plan = ring(8, 11.); bites = {'damaged': [(9, -6, 3.2, 79.4)], 'ruin': [(10.5, -4, 4, 78.4), (-6, 9, 3.4, 79)]}.get(state, []); held = b.lean; b.on('body', lean=M)
    b.add(solid(prism(8, 0, [(68.8, 6.72), (74.2, 10.72), (74.3, 10.95), (74.6, 11)]), .1), rendered(CHALK * .68, 6, 74), fine=.8); b.walls(plan, (74.5, 82.4), .9, (), bites, paint=panelled, inside=lambda c: (c.lay(c.all, rgb(62, 54, 48)), blotch(c, 1.3, .7, .3, 9), c.__setattr__('lies', c.lies - 1)), fine=.95); b.floor(ring(8, 10.4), 79.6, well, fine=.6)
    b.share(solid(prism(6, 0, [(0, .55), (11.8, .5)]), .1), DARKWOOD, [put((*q, 82.2)) for i, q in enumerate(ring(8, 10.3)) if i in posts], fine=.6); shade_of(b, M, prism(8, 0, [(69.5, 6.5), (74.6, 10.5), (82, 10.5)])); b.on('body', lean=held)
def streaked(c):
    """Plaster, bluish white, with grey runs of rain down all of its height"""
    rendered(CHALK * V(.97, 1., 1.04), 3, 68, .42, bare=.3)(c); up = np.abs(c.N[:, 2]) < .6; run = cloud(np.c_[c.t * 1.1, c.P[:, 2] * .035, c.t * 0], 1., 6, 3); c.lay(up * .42 * step(.50, .66, run), CHALK * V(.50, .56, .64)); c.lay(up * .5 * step(.52, .38, run), rgb(236, 240, 246)); c.lay(up * .34 * step(50, 68, c.z + 8 * (run - .5)), CHALK * .46)
def tall(b):
    state = b.state; wall = streaked; foot_ = frieze_(BAND * 1.05, TEAL * .8)
    if b.down:
        b.walls(ring(8, 11.), (-3, 9), 1.6, [], [(8, 3, 9, 1.5), (-9, -6, 6, 5)], paint=lambda c: (foot_(c), smut(c, 9)), inside=torn(GREY * .6)); b.casts(ring(8, 10.6), (-1, 4)); ruins(b, (0, 0, 0), (11.5, 11.5), 7.5, 14, CHALK * .7, 2)
        grimy = lambda seed: lambda c: (streaked(c), smut(c, seed), np.subtract(c.lies, .5, out=c.lies))
        lump(b, prism(8, 22.5, [(0, 7.), (19, 6.9)]), grimy(3), lie(13.5, 5.4, 2, 10, -3), 3, fine=.85, jag=2.6); lump(b, prism(8, 22.5, [(0, 6.9), (17, 6.9)]), grimy(5), lie(35.5, 4.6, 3.4, -13, 2, 30), 4, fine=.85, jag=3.); lump(b, prism(8, 22.5, [(0, 6.9), (18, 6.9)]), grimy(7), lie(55, 5.2, -1.6, 7, 1, 12), 6, fine=.85, jag=2.6)
        u, w = unit(V(.15, -.72, .68)), unit(V(1., .28, .10)); w = unit(w - u * (u @ w)); own = np.stack([V(math.cos(math.radians(150)), math.sin(math.radians(150)), 0), V(-math.sin(math.radians(150)), math.cos(math.radians(150)), 0), V(0, 0, 1.)], 1); aim = np.stack([u, np.cross(w, u), w], 1) @ own.T; wreck(b); half_dome(b, put((119, 8.5, .2), aim))
        b.rods([((133, 17, .4), (144, 34, .7))], .5, metal(PALE_STEEL, 4), 6); flakes(b, (66, 2), (72, 20), 84, (2., 5.2), (CHALK * .74, GREY * .55, AZURE * .85, INDIGO, BAND * .8), 6); [flakes(b, at, r, 15, (3., 6.4), (GREY * .62, AZURE * .8, GREY * .4, CHALK * .8), 7 + i) for i, (at, r) in enumerate((((112, -13), (17, 9)), ((104, 23), (17, 9))))]
        for x, y, r, h, n in ((33.5, 6, 4.5, 1.6, 6), (53.5, -5, 4.5, 1.7, 7), (75, 7, 4.5, 1.6, 6), (104, -5, 5, 1.6, 7)): ruins(b, (x, y, 0), (r, r * .8), h, n, CHALK * .62, int(x), (1., 2.2))
        return
    lean = {'whole': np.eye(4), 'damaged': bent_top(0, 2.2, 66, (.4, 0)), 'ruin': bent_top(-1, 6.5, 11, (0, 0)) @ bent_top(-2, 3.5, 69, (.3, 0))}[state]; whole_lean = np.eye(4) if state != 'ruin' else bent_top(-1, 6.5, 11, (0, 0))          # nearly dead it leans from its foot on, whole as it is
    # Foot, shaft and the cone below the gallery stand a hair inside the rings in the army's colour that lie on them while soldiers hold it
    b.add(solid(prism(8, 0, [(-4, 11.2), (.6, 11.2), (.7, 10.9), (6.1, 10.8), (12.7, 6.72)]), .15), foot_, fine=.8); b.casts(ring(8, 10.3), (-1, 6.))
    b.add(solid([[(-1.8, -10.65, .5), (1.8, -10.65, .5), (1.8, -10.65, 5.6), (-1.8, -10.65, 5.6)], [(-1.8, -9.8, .5), (1.8, -9.8, .5), (1.8, -9.8, 5.6), (-1.8, -9.8, 5.6)]], .1), rgb(86, 66, 54), put((0, 0, 0), about('z', 22.5)))
    b.on('body', lean=whole_lean); b.add(solid(prism(8, 0, [(11.4, 6.85), (69, 6.85)]), .2), wall, fine=.74); b.casts(ring(8, 6.6), (5, 70)); b.on('body'); b.ruin and ruins(b, (11, 8, 0), (5, 6), 3, 8, CHALK * .8, 4)
    gallery_(b, lean, state, {'whole': range(8), 'damaged': (0, 1, 2, 3, 4, 5, 6), 'ruin': (1, 2, 3, 4, 6)}[state]); dome_(b, lean @ put((0, 0, 93.8), turned(('x', {'damaged': 3., 'ruin': -7}.get(state, 0)), ('y', {'damaged': 4, 'ruin': 10.}.get(state, 0)))) if state != 'ruin' else lean @ put((3.6, -1., 91.2), turned(('x', -7), ('y', 20))))
    def rung(c): c.lay(c.all, rgb(214, 219, 222)); c.bare = c.all; c.lies -= 2
    # the ladder: open between its rungs, and it stands before a side of the tower that looks a little to where one sees it from, so that from afar too one can count them
    long = {'whole': 78, 'damaged': 76, 'ruin': 75}[state]; b.on('body', lean=whole_lean); M = put((9.9, -4.15, 0), about('z', -23)); b.add([q for y in (-1.7, 1.7) for q in block((-.17, .17), (y - .26, y + .26), (.2, long))], rung, M, fine=.4); b.share(block((-.13, .13), (-1.5, 1.5), (-.27, .27)), rung, [M @ put((0, 0, z)) for z in np.arange(1.6, long, 2.6)], fine=.6); b.on('body'); state == 'whole' and b.rods([((9.4, -3.9, z), (6.4, -2.7, z)) for z in (24, 41, 58)], .2, DARKWOOD, 4)

def smut(c, seed, much=1.):
    """Burnt, but in soft clouds: black at torn ends and in streaks along it, grey between, here and there the plaster still pale"""
    n, fine = cloud(c.L * V(1, 1, .4), .17, seed, 3), cloud(c.P, .6, seed + 3, 2); end = np.minimum(c.c - c.c.min(), c.c.max() - c.c); k = np.clip(1.5 * step(5., 0, end + 3 * (fine - .5)) + step(.44, .66, n + .18 * (fine - .5)), 0, 1); c.col = c.col * (1 - .46 * step(.34, .62, n))[:, None]; c.lay(much * .86 * k, SOOT * (.9 + .9 * fine)[:, None])
def sheet_iron(seed, base):
    """Bent sheets of the gallery: dark, a bluish edge, scorched"""
    def paint(c): c.lay(c.all, base, .85); joints(c, (2.3, c.t, 0), dark=.35, wide=.22); blotch(c, 1.25, .6, .22, seed); c.lay(.7 * step(.9, .3, c.edge), TEAL * .8); c.lay(.7 * step(.5, .66, cloud(c.P, .25, seed + 2, 3)), SOOT); c.lies -= .9
    return paint
def crumple(b, M, long, wide, paint, seed):
    """A sheet that has been bent twice, seen from both sides"""
    g = np.random.default_rng(seed); x = np.r_[0, np.sort(g.uniform(.25, .75, 2)), 1] * long; z = np.r_[0, g.uniform(-.28, .28, 3) * long]; P = np.array([[(a + g.uniform(-.4, .4), y * wide / 2 + g.uniform(-.7, .7), h + g.uniform(-.5, .5)) for y in (-1, 1)] for a, h in zip(x, z)])
    for k in range(3): q = np.array([P[k, 0], P[k + 1, 0], P[k + 1, 1], P[k, 1]]); n = unit(np.cross(q[2] - q[0], q[3] - q[1])); [b.add([face(r, m), ], paint, M, fine=.9) for t in ((0, 1, 2), (0, 2, 3)) for r, m in [(q[list(t)], unit(np.cross(q[t[1]] - q[t[0]], q[t[2]] - q[t[0]])))] + [(q[list(t)][::-1], -unit(np.cross(q[t[1]] - q[t[0]], q[t[2]] - q[t[0]])))]]
def wreck(b):
    """What was the gallery: torn open, its dark sheets bent up, and out of it the posts that carried the dome"""
    held = b.lean; M = lie(77, 6.2, .8, 6, 5, 11); b.on('body', lean=M); b.walls(ring(8, 9.8), (2, 15), .9, [], [(9.8, 0, 7, 5), (0, 9.8, 6, 8), (-6, -7, 6, 9), (7, -7, 5, 11)], paint=sheet_iron(3, BAND * .62), inside=sheet_iron(5, INDIGO * .6), fine=.9); b.add(solid(prism(8, 0, [(-5, 7.2), (2.4, 9.8)]), .15), sheet_iron(4, CHALK * .46), fine=.8); b.floor(ring(8, 9.), 4, DARK * .8, fine=.3); b.on('body', lean=held)
    for i, (x, y, z, turn, pitch, roll, long, wide) in enumerate(((80, -6, 2, 20, -58, 10, 11, 7), (86, 5, 3, -30, -66, 25, 12, 6), (90, -3, 1, 70, -48, -15, 10, 7), (84, 9, 1, 110, -35, 20, 9, 6), (92, 6, .6, 10, -22, 30, 9, 6.5), (78, -11, .4, 200, -18, 12, 8, 6))): crumple(b, put((x, y, z), about('z', turn) @ about('y', pitch) @ about('x', roll)), long, wide, sheet_iron(7 + i, (BAND * .55, INDIGO * .8, AZURE * .62)[i % 3]), 3 + i)
    b.rods([((86, -2, 4), (97, -6, 12.5)), ((85, 3, 5), (99, 6, 9.5)), ((84, 0, 7), (91, 2, 16)), ((88, 6, 3), (102, 13, 2.2)), ((88, -6, 2), (106, -2, 1.4)), ((90, 1, 3), (104, 3, 7)), ((109, -6, .5), (119, -3, .5)), ((16, 2, 2), (26, 3, 8))], .5, DARKWOOD * .8, 5)
    b.cast.append(solid([rect_(76, 94, -7, 8, z) for z in (.2, 6.5)], 0))
def half_dome(b, M, cols=(5, 15)):
    """A piece of the dome, aside from all else, still blue and grey: its tiers and wavy edges, and one sees into it"""
    n = 24; a = np.arange(cols[0], cols[1] + 1) * 2 * np.pi / n; torn_ = 1.3 * np.sin(np.arange(len(a)) * 2.4)
    for k, (z, r0, r1, high) in enumerate(TIERS[:3]):
        wave = .5 * np.cos(a * 8 + np.pi * (k % 2)) + .5; rows = [(z - .55 * wave, r0 + .2 * wave, -.2), (z - .55 * wave + .26 * high, r0 - .36 * (r0 - r1), .25), (z * 1. + .62 * high * .65, r0 - .74 * (r0 - r1), .3), (np.full(len(a), z + high) + (torn_ if k == 2 else 0), r1, .5)]; P = np.stack([np.c_[np.cos(a) * r, np.sin(a) * r, np.full(len(a), 0.) + h] for h, r, _ in rows]); N = np.stack([unit(np.c_[np.cos(a), np.sin(a), np.full(len(a), up)]) for *_, up in rows]); out = grid(P, N); t = out.at[out.tri]; out.tri = out.tri if (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * out.normal[out.tri[:, 0]]).sum(1).mean() > 0 else out.tri[:, ::-1]
        back = Sheet(out.at - .25 * out.normal, -out.normal, out.flat + V(0, 200), out.tri[:, ::-1], out.edge)
        def skin(c, k=k, z=z, high=high): w = copy.copy(c); w.a, w.b, w.c = c.c, c.a, c.b; tier(w, z - .3, z + high); c.col, c.lies = w.col, w.lies - .4; c.lay(.5 * step(.56, .70, cloud(c.P, .16, 5, 3)), SOOT)
        b.add([out], skin, M, fine=.95); b.add([back], lambda c: (c.lay(c.all, rgb(34, 36, 42)), c.lay(.4 * step(.5, .65, cloud(c.P, .3, 4, 2)), INDIGO), c.__setattr__('lies', c.lies - 1)), M, fine=.35)
    b.cast.append([Sheet(v_lean(M, sh.at), sh.normal @ M[:3, :3].T, sh.flat, sh.tri) for sh in solid([rect_(-7, 7, 1, 9, z) for z in (1, 7)], 0)])

# ---------------------------------------------------------------- the six-sided one
def stage_rail(b, r, z, high, n=6, turn=0., gone=(), parts=3):
    """A rail of iron round a stage: posts, two bars, blue tiles between them low down"""
    q = ring(n, r, turn); keep = [i for i in range(n) if i not in gone]
    for i in keep: a, e = q[i], q[(i + 1) % n]; b.rods([((*a, z + h), (*e, z + h)) for h in (high, high * .55)], .2, RAIL_, 4, fine=.5); b.rods([((*(a + (e - a) * t), z), (*(a + (e - a) * t), z + high)) for t in np.arange(parts) / parts], .2, RAIL_, 4, fine=.5); M = on_wall(q, i, np.linalg.norm(e - a) / 2, z, -.1); w = np.linalg.norm(e - a) / 2; b.add([panel(M, rect(-w, w, 0, high * .45)), panel(M @ put((0, 0, -.1)), rect(-w, w, 0, high * .45), (), True)], lambda c: (c.lay(c.all, INDIGO * 1.25, .5), joints(c, (1.1, c.a, 0), dark=.4, wide=.16)), fine=.7)
def staged(b):
    state = b.state; wall = stones(HONEY, 1.5, 2.5, seed=3, top=40, rough=.24); mid_ = stones(HONEY2, 1.5, 2.5, seed=6, top=64, rough=.18); edge = stones(HONEY2 * 1.05, 2, 3, seed=8, rough=.1)
    slit = lambda c, u, v: (c.lay(c.all, DARK * .7), c.__setattr__('glow', c.glow + EVENING * (.9 * (not b.hurt or b.state == 'damaged') * np.ones(len(u)))[:, None]), c.__setattr__('lies', c.lies - 1))
    top_rows = [(0, 2.9), (2.4, 1.75), (4.2, 1.4), (7.6, 1.75), (7.9, 1.3), (8.9, 2.3), (10.4, 2.7), (12., 2.15), (13.2, 1.1), (14.4, 1.), (14.5, .45), (15.2, .75), (16.2, .7), (16.9, 0)]
    def upper(M, hurt=False):
        """The third stage with its rail, the cone and the bulb"""
        b.on('body', lean=M); b.add(solid(prism(6, 0, [(64, 4.65), (67.9, 5.9), (68.5, 5.9)]), .12), edge, fine=.9); stage_rail(b, 5.6, 68.5, 4., gone=(0, 5) if hurt else ()); b.walls(ring(6, 3.6), (68.3, 76.6), .6, [opening(s, 1.8, 1.5, 69.2, 74.6, .75, .5, slit, .0) for s in range(6)], [(3.4, -1, 3, 72)] if hurt else [], paint=mid_, fine=.9)
        b.add(solid(prism(6, 0, [(76.3, 3.7), (76.8, 4.1), (77.5, 4.1)]), .1), edge, fine=.8); b.add(lathe(top_rows, 12, 0), lambda c: (rendered(HONEY2, 9, None)(c), c.lay(.6 * band(7.4, 8.4, c.a, .2), HONEY * .5)), put((0, 0, 77.4), UP) if not hurt else put((.5, -.3, 77.2), turned(('y', 9), ('x', 6)) @ UP), fine=1.1); b.on('body'); shade_of(b, M, prism(6, 0, [(64, 4.6), (68, 5.6), (72, 5.4)])); shade_of(b, M, prism(6, 0, [(72, 3.5), (77, 3.9), (84, 1.5)])); shade_of(b, M, prism(6, 0, [(85, 1.5), (88, 2.5), (93, .4)]))
    def middle(M, hurt):
        b.on('body', lean=M); b.walls(ring(6, 4.65), (44.4, 64.6), .8, [opening(s, 2.33, 1.5, 48.5, 60.5, .75, .6, slit, .35) for s in range(6)], [(4, 2.5, 3.6, 55)] if hurt else [], paint=mid_, fine=.85); b.on('body'); shade_of(b, M, prism(6, 0, [(44, 4.5), (64, 4.5)]))
    def ledges(): [b.add(solid(prism(6, 0, [(z0, r), (z1, r)]), .15), edge, fine=.8) for z0, z1, r in ((40.5, 42.6, 6.35), (42.5, 44.6, 6.75))]
    if b.down:
        b.walls(ring(6, 6.), (-3, 8.5), 1.2, [], [(5, 2, 6, 1.5)], paint=wall, inside=torn(HONEY)); b.casts(ring(6, 5.8), (-1, 4)); ruins(b, (1, 0, 0), (8, 8), 5, 12, HONEY * .85, 2)
        lump(b, prism(6, 0, [(0, 6), (17, 6)]), wall, lie(10, 4.6, .6, -4, 0, 30), 3, fine=.9); lump(b, prism(6, 0, [(0, 6), (9, 6), (9.2, 6.7), (12, 6.7)]), wall, lie(30, 4.8, -.6, 6, 2, 30), 4, fine=.9); lump(b, prism(6, 0, [(0, 4.65), (16, 4.65)]), mid_, lie(45, 3.6, 1, -5, 0, 30), 5); lump(b, prism(6, 0, [(0, 4.6), (3.6, 5.9), (4.4, 5.9)]), edge, lie(62, 4.2, -1, 12, 4), 6)
        b.add(lathe(top_rows, 12, 0), rendered(HONEY2, 9), put((68.5, 2, 2.3), about('z', -14) @ about('y', 0)), fine=1.); [ruins(b, (x, y, 0), (5, 4), 2.3, 7, HONEY * .85, x) for x, y in ((28, 4), (44, -4), (61, 4))]; b.litter((38, 0, .1), (46, 11), 44, (.9, 2.6), (HONEY * .8, SOOT * 1.8, HONEY * .5), 6); return
    b.add(solid(prism(6, 0, [(-4, 6.3), (1.2, 6.3), (1.5, 6)]), .15), edge, fine=.7); b.walls(ring(6, 6.), (1, 40.8), 1., [opening(1, 3, 3, 1.4, 8, 1.5, .7, shutter(3, 6.6), .5), opening(4, 3, 3, 1.4, 8, 1.5, .7, shutter(3, 6.6), .5)], paint=wall, fine=.8); b.casts(ring(6, 5.8), (-1, 44)); ledges()
    stage_rail(b, 7.1, 44.6, 5., gone={'whole': (), 'damaged': (4,), 'ruin': (0, 1, 4)}[state]); b.add(solid(prism(6, 0, [(44.2, 7.3), (44.9, 7.3)]), .1), edge, fine=.6); M1, M2 = {'whole': (np.eye(4),) * 2, 'damaged': (np.eye(4), bent_top(1.5, 2.5, 64, (.2, 0))), 'ruin': (bent_top(-3, 4, 44.6, (.4, 0)), bent_top(-3, 4, 44.6, (.4, 0)) @ bent_top(-4, 7, 64, (.5, -.3)))}[state]; middle(M1, b.hurt); upper(M2, b.hurt)
    if b.hurt: ruins(b, (8, 5, 0), (4, 4), 2.3, 7, HONEY * .85, 4); b.litter((1, 0, .1), (14, 13), 22, (.8, 2.2), (HONEY * .8, SOOT * 1.8, HONEY * .5), 6)

# ---------------------------------------------------------------- the square one of rose stone
OCHRE_, PIERCED, GREEN_ = rgb(214, 160, 104), rgb(58, 34, 26), rgb(36, 92, 78)
def rosework(c, u, v, wide=10.4, high=33.):
    """A carved field. Above a pale gable with green in its corners, a small green roof over dark openings; below it pierced ornament, the same on both sides of the middle, which gets thinner downwards; then one large rosette on warm ochre, and a dark row at the foot"""
    x, y, m = u - wide / 2, v, np.abs(u - wide / 2); e = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); t = high - y; low = step(20, 5, y); c.lay(c.all, mix(ROSE_ * .98, OCHRE_, .85 * low)); blotch(c, 1.08, .9, .12, 4)
    # the gable: two pale bands that rise to the middle, green above them in the corners
    rise = t - (1.3 + .62 * m); c.lay(step(0., -.2, rise) * step(.5, .7, e) * (m > 1.2), GREEN_); c.lay(step(-.1, .1, rise) * step(1.5, 1.3, rise), ROSE_ * 1.1); c.lay(.55 * np.exp(-((rise - 1.5) / .16) ** 2), ROSE2)
    # the small roof
    roof = t - (5. + .62 * m); c.lay(step(-.1, .1, roof) * step(1.75, 1.55, roof) * step(3.3, 3.1, m), GREEN_ * .55); c.lay(.8 * np.exp(-((roof - .25) / .16) ** 2) * (m < 3.2), GREEN_ * 1.5); k = np.floor(x / 1.25 + .5); hole = np.maximum(np.abs(x - k * 1.25) / .42, np.abs(t - 8.6) / .62); c.lay(.95 * step(1.1, .9, hole) * (np.abs(k) <= 1), PIERCED * .8); c.lay(.95 * step(1.1, .9, np.maximum(np.abs(m - 3.9) / .55, np.abs(t - 9.) / .7)), PIERCED * .7)
    # pierced work: curls, and openings between them, the same on both sides of the middle and above and below; the lower the fewer
    q = np.abs((t - 10.) % 11. - 5.5); n, n2 = (cloud(np.c_[m * k_, q * k_, 0 * m], .62, seed_, 2) for k_, seed_ in ((1., 11), (1.35, 23))); there = step(.9, 1.1, e) * step(10., 10.5, t); deep = there * step(23., 11., t); c.lay(.92 * deep ** .5 * step(.055, .03, np.abs(n - .5)) * (t < 23), PIERCED * 1.1); c.lay(.95 * step(.585, .61, n2) * there * step(21., 18., t), PIERCED * .75); c.lay(.38 * there * step(.05, .03, np.abs(n2 - .47)), ROSE2); c.lay(.35 * there * step(.60, .64, n2) * (t >= 19), ROSE2)
    # the rosette: a square knot with four arms
    ry = y - 7.6; far = np.maximum(m, np.abs(ry)); arm = np.minimum(np.maximum(np.abs(m - 2.7) / 1., np.abs(ry) / .75), np.maximum(m / .9, np.abs(np.abs(ry) - 2.4) / .85)); c.lay(step(4.3, 4.1, np.hypot(m, ry)), mix(ROSE_ * .98, OCHRE_, .7)); c.lay(.66 * step(.3, .1, np.abs(far - 1.25)), PIERCED * 1.5); c.lay(.6 * step(.3, .1, np.abs(arm - 1.)), PIERCED * 1.6); c.lay(.5 * step(.3, .15, np.abs(np.hypot(m, ry) - 4.1)), ROSE2)
    c.lay(.85 * step(1.1, .9, np.maximum(np.abs(x - np.round(x / 2.6) * 2.6) / .55, np.abs(y - 1.6) / .5)), PIERCED); c.lay(step(.8, .7, e), ROSE_ * 1.04); c.lay(.6 * np.exp(-((e - .85) / .14) ** 2), ROSE2 * .8); c.lies -= 1
LIGHTS = (34.95, .72, (-4.1, -2.05, 0, 2.05, 4.1)), (10.4, .7, (-4., 0, 4.))          # two rows of small openings with a light in them: height, half as wide, where along each side
def lit_rows(b):
    """Small openings in the walls, black by day; by night a lamp burns in each, also when the tower is hit"""
    on = b.state in ('whole', 'damaged')
    def hole(c): far = np.maximum(np.abs(c.a), np.abs(c.b)); wide = np.ptp(c.a) / 2; c.lay(c.all, rgb(62, 38, 32)); c.glow = c.glow + rgb(255, 205, 36) * 1.35 * (on * (far < wide - .12))[:, None]; c.lies -= 2; c.bare = c.all; c.has_burnt = True
    for h, r, row in LIGHTS:
        kinds = {}; [kinds.setdefault(r * (1.35 if k == 0 and h < 20 else 1.), []).append(on_wall(square(6.85), s, 6.85 + k, h, -.28)) for s in range(4) for k in row if (s != 2 or h > 20) and not (b.ruin and s < 2 and h > 20)]
        for w, places in kinds.items(): b.share([panel(np.eye(4), rect(-w, w, -r, r))], hole, places, fine=1.5)
def blueband(c): c.lay(c.all, TEAL, .6); u, v = c.t / 2.6, c.s / 2.4; f = lambda q: np.abs(q - np.round(q)); c.lay(.7 * step(.2, .1, np.minimum(f(u + v), f(u - v))), CREAM_ * .92); c.lay(.6 * step(.2, .12, np.hypot(f(u + .5), f(v))), INDIGO); blotch(c, 1.06, .9, .2, 4)
def lattice4(c, u, v): p = 1.3; f = lambda q: np.abs(q - np.round(q)); m = np.minimum(f(u / p + v / p), f(u / p - v / p)); on = step(.15, .07, m); c.lay(c.all, DARK * .9); c.lay(on, WHITE_ * .8); c.glow = c.glow + rgb(246, 212, 48) * (1 - .85 * on)[:, None]; c.lies -= 1
def toothed(c):
    """The lantern's walls: plain and pale, and under the roof a dark band out of which pale teeth hang, each as long as it likes"""
    stones(WHITE_ * .96, 1.9, 3., seed=5, rough=.08, dark=.1)(c); up = np.abs(c.LN[:, 2]) < .6; z = c.c if np.ptp(c.c) > 4 else c.s; k = np.floor(c.t / 1.05); q = np.abs(c.t / 1.05 - k - .5); ends = 55.5 + 1.1 * chance(k, seed=6); c.lay(up * .94 * step(ends - .1, ends + .1, z), GREEN_ * .28); c.lay(up * .9 * step(.25, .15, q) * step(ends + .3, ends + .5, z) * (chance(k, seed=9) > .2), WHITE_ * .96); c.lay(up * .7 * step(58.1, 58.3, z), DARK); c.lies -= .3 * up
def lattice_out(c, u, v): lattice4(c, u, v); c.glow = c.glow * 0
def rose(b):
    state = b.state; hurt = b.hurt; wall, white = stones(ROSE_, 1.9, 3.4, seed=3, rough=.12, dark=.12, foot=9), stones(CREAM_, 1.9, 4., seed=8, rough=.07, dark=.1); field = lambda c, u, v: rosework(c, u, v)
    def upper(M, bites=(), cap=True):
        """The blue band, the white ledge, the lantern and its cap"""
        b.on('body', lean=M); b.walls(square(6.85), (42.8, 47.6), 1.2, [], bites, paint=blueband, fine=.95); b.walls(square(7.), (47.4, 49.5), 1.5, [], bites, paint=white, fine=.95); b.floor(bitten(square(6.4), bites) if bites else square(6.4), 48.4, white, fine=.7)
        b.walls(square(4.2), (48.2, 58.8), .7, [opening(s, 4.2, 4.5, 49.2, 54.9, 0, .45, lattice4 if state in ('whole', 'damaged') else lattice_out, .4) for s in range(4)], [(-4.2, 4.2, 3.4, 53)] if hurt else [], paint=toothed, fine=1.1); slopes(b, square(4.55, 58.7), square(.08, 61.8), white, {1: [(.3, 2.2, (1.5, 1.4))]} if hurt else {}, eave=.35); b.on('body'); shade_of(b, M, [square(6.6, 42), square(6.6, 48.8)]); shade_of(b, M, [square(4, 48), square(4, 58.4), square(.4, 61)])
    if b.down:
        b.walls(square(6.85), (-3, 29), 1.3, [], [(6.85, 0, 8, 2.4), (0, 6.85, 7, 5), (-6.85, 6, 5, 9), (0, -6.85, 4.4, 12)], paint=wall, inside=torn(ROSE2), fine=.9); b.casts(square(6.6), (-1, 5)); ruins(b, (1, 0, 0), (10, 9), 6, 16, ROSE_ * .8, 2)
        lump(b, [square(6.6, z) for z in (0, 13)], lambda c: (wall(c), c.lay(.45, ROSE2)), lie(11, 5, 1, 7, 2, 6), 4, fine=.9); upper(put((28.6, 2.2, 4.8), about('z', 12) @ about('y', -3) @ LYING) @ put((0, 0, -47.5)), [(6.85, 6.85, 5, 44)]); [ruins(b, (x, y, 0), (5, 4.4), 2.6, 8, ROSE_ * .8, x) for x, y in ((11, -7), (23, 6), (32, -6))]; b.litter((17, 1, .1), (27, 15), 46, (.9, 2.6), (ROSE_ * .8, SOOT * 1.8, ROSE2), 6); return
    b.stack(square(7.), [(-4, 0), (1.5, 0), (1.8, .25)], stones(ROSE_ * .8, 1.9, 3.4, seed=6), fine=.6); bites = {'whole': [], 'damaged': [(6.85, -6.85, 5.4, 41)], 'ruin': [(6.85, -6.85, 9, 33), (-6.85, 6.85, 5, 40)]}[state]; door2 = opening(2, 6.85, 4.4, 1.6, 8, 2.2, 1., shutter(4.4, 6.4), .3)
    b.walls(square(6.85), (1.5, 43), 1.4, [opening(s, 6.85, 10.4, 9.2 if s != 2 else 11.6, 42.2, deep=.4, fill=field if s != 2 else lambda c, u, v: rosework(c, u, v + 2.4), frame=.3) for s in range(4)] + [door2], [(x, y, r, h) for x, y, r, h in bites] if state == 'ruin' else [], paint=wall, inside=torn(ROSE2), fine=.62); b.casts(square(6.6), (-1, 42.8 if state != 'ruin' else 34))
    lit_rows(b); porch = rect(-4.7, 4.7, 5.5, 8.7); b.walls(porch, (-2, 10.9), .8, [opening(2, 4.7, 5., .3, 9.2, 2.5, 1.4, shutter(5., 8.9), .55)], [(-4.7, 8.7, 4, 7)] if state == 'ruin' else [], paint=wall, fine=.9); b.floor(rect(-4.5, 4.5, 5.6, 8.5), 10.5, white, fine=.6); b.casts(rect(-4.5, 4.5, 6, 8.5), (-1, 10.5))
    upper({'whole': np.eye(4), 'damaged': np.eye(4), 'ruin': bent_top(-5, 6, 43, (1., -.9))}[state], [(x, y, r, 43.6 if state == 'damaged' else 43.2) for x, y, r, h in bites]); hurt and b.floor(square(5.6), 41.6, rgb(44, 34, 30), fine=.3)
    if hurt: ruins(b, (9, -9, 0), (5, 4.6), 2.8 if state == 'damaged' else 4., 9, ROSE_ * .8, 4); b.litter((1, 0, .1), (16, 18), 30, (.8, 2.3), (ROSE_ * .8, SOOT * 1.8, ROSE2), 6, free=lambda x, y: max(abs(x), abs(y)) < 8)

# ---------------------------------------------------------------- the eight-sided one of patterned brick
RUST_, LINE_, PALEBRICK = rgb(112, 54, 32), rgb(44, 40, 32), rgb(212, 170, 112)
def aside(c):
    """How far from the middle of its side a point of a tower lies, before the tower leant"""
    out = c.LN[:, :2] / np.maximum(np.linalg.norm(c.LN[:, :2], axis=1, keepdims=True), 1e-6); return c.L[:, 1] * out[:, 0] - c.L[:, 0] * out[:, 1]
def lozenges(base=PALEBRICK, wide=4.5, tall=8.4, gap=1.5, seed=3, top=None, level=0.):
    """Brick laid in rhombs that lie one in the other, a row of them up the middle of each side; the lines are nearly black there and rust red towards the corners. wide, tall: half as wide as a side is, and how far one middle is above the next; gap: from line to line"""
    def paint(c):
        u, z = np.abs(aside(c)), c.L[:, 2] - level; row = np.round(z / tall); v = np.abs(z - row * tall); d = (u + v * (wide * .86) / tall * 2 * .62) / gap; q = np.abs(d - np.round(d)) * gap; who = np.round(d)
        c.lay(c.all, base, .94); blotch(c, 1.08, .88, .12, seed); c.col = c.col * (1 - .16 * (who % 2))[:, None]; red = step(.45, .85, u / wide + .2 * (chance(who, row, seed=seed) - .5)); worn = .55 + .45 * step(.36, .56, cloud(c.P, .42, seed + 4, 2)); c.lay(.80 * worn * step(.50, .20, q), mix(LINE_, RUST_, red)); c.lay(.6 * step(.55, .35, d), LINE_); joints(c, (.95, c.s, 0), dark=.14, wide=.14)
        if top is not None: streaks(c, top, .3, base * .4, 8., seed)
    return paint
def patterned(b):
    """Foot and gallery have eight sides, the shaft between them and the lantern four: so it is slender, one side of it is light and the next one dark, and the gallery stands out over it"""
    state = b.state; hurt = b.hurt; net, plain = lozenges(level=24., top=74), stones(BRICK_ * 1.06, 1.2, 2.6, seed=5, rough=.16, dark=.14); dark = lambda c, u, v: (c.lay(c.all, DARK * .5), c.__setattr__('lies', c.lies - 2), c.__setattr__('bare', c.all)); T = 22.5; R, L = 6.37, 4.97          # where the first corner of the square ones lies; how far the corners are from the middle
    glow_ = lambda c, u, v: (dark(c, u, v), c.__setattr__('glow', c.glow + EVENING * .85)) if state in ('whole', 'damaged') else dark(c, u, v); base_ = (lambda c, u, v: (dark(c, u, v), c.__setattr__('glow', c.glow + EVENING * .9))) if state == 'whole' else dark; side = L * math.sqrt(2) / 2
    def foot_(z1, bites=()): w = 8.2 * 2 * math.sin(math.pi / 8) / 2; b.walls(ring(8, 8.2), (-4, z1), 1.3, [opening(s, w, 2.8, 2.4, 10.4, 1.4, .6, base_, .35) for s in range(8) if s != 6] + [opening(s, w + k, .9, 14.2, 16., .45, .4, dark) for s in range(8) for k in (-1.3, 1.3)] + [opening(6, w, 3., .5, 7.4, 1.5, .7, shutter(3, 6.9), .4)], bites, paint=plain, inside=torn(BRICK_), fine=.85)
    def room_(c):
        """Walls of the lantern: small carved bricks in columns, and above them a row of narrow blind arches"""
        stones(PALEBRICK * .98, .95, 1.5, seed=6, rough=.34, dark=.30)(c); u, z = aside(c), c.L[:, 2]; up = np.abs(c.LN[:, 2]) < .6
        c.lay(.55 * up * step(.38, .2, np.abs(np.abs(u) - 2.55)) * (z < 90), PALEBRICK * 1.12); q = (u / 1.75 - np.round(u / 1.75)) * 1.75; h = z - 90.3; arch = np.maximum(np.abs(q) / .5, np.hypot(q, np.maximum(h - 1.9, 0)) / .5); c.lay(up * .9 * step(1.1, .9, arch) * (h > 0) * (h < 2.5), LINE_ * .8); c.lay(.6 * up * np.exp(-((z - 89.7) / .2) ** 2), LINE_); c.lay(.7 * up * step(93.6, 93.9, z), RUST_)
    def flare():
        """From the four corners of the shaft to the eight of the gallery"""
        q, o = ring(4, R, T, 71.9), ring(8, 7.0, 0, 78.4); out = []
        for k in range(4):
            a, e = o[2 * k], o[(2 * k + 1) % 8]; n = unit(np.cross(a - q[k], e - q[k])); n = n * (1 if n[:2] @ q[k][:2] > 0 else -1); out.append(face(np.array([q[k], a, e] if np.cross(a - q[k], e - q[k]) @ n > 0 else [q[k], e, a]), n)); p = np.array([q[k], q[(k + 1) % 4], o[(2 * k + 2) % 8], e]); n = unit(np.cross(p[1] - p[0], p[2] - p[0])); n = n * (1 if n[:2] @ p.mean(0)[:2] > 0 else -1); out.append(face(p, n))
        def skin(c): net(c); z = c.L[:, 2]; wave = cloud(c.L, .5, 3, 2); c.lay(.7 * step(.9, .5, np.abs(z - 73.4 + 1.6 * (wave - .5))), LINE_); c.lay(.35 * step(74, 76, z), BRICK_ * .7)
        b.add(out, skin, fine=.9)
    def upper(M, bites=()):
        b.on('body', lean=M); flare()
        # Its corners stand where those of the ring in the army's colour do, a little inside it: who holds the tower is seen all round
        b.add(solid(prism(8, 0, [(78.2, 6.9), (78.5, 7.02), (80.9, 7.02)]), .12), lambda c: (stones(BRICK_ * 1.04, 1.1, 1.5, seed=7, rough=.2, dark=.22)(c), c.lay(.72 * step(6.3, 4.9, np.hypot(c.a, c.b)) * (c.LN[:, 2] > .5), DARK), c.__setattr__('lies', c.lies - .5)), fine=.95)
        b.walls(ring(4, L, T), (80.6, 94.8), .7, [opening(s, side, 3.3, 81.3, 87.4, 1.65, .55, glow_, .3) for s in range(4)], bites, paint=room_, inside=torn(BRICK_), fine=1.)
        slopes(b, ring(4, 5.35, T, 94.4), ring(4, .05, T, 100.2), lozenges(wide=3.7, tall=5., gap=1.0, seed=8), {1: [(0, 2.4, (1.2, 1.4))], 3: [(.1, 2.5, (.9, 1.1))]} if hurt else {}, eave=.35); b.round([(0, .5), (.3, .3), (.5, 0)], put((0, 0, 99.9), UP), BRICK2, 6, w=0, fine=.5); b.on('body'); shade_of(b, M, prism(8, 0, [(71.3, 5.), (78.6, 6.8), (80.6, 6.8)])); shade_of(b, M, prism(4, T, [(80, 4.7), (94.6, 4.8), (99.6, .3)]))
    if b.down:
        foot_(10, [(7, 3, 8, 1.6), (-7, -5, 5, 5)]); b.casts(ring(8, 7.8), (-1, 4)); ruins(b, (1, 0, 0), (9.6, 9.6), 6, 14, BRICK_ * .8, 2); net = lozenges(level=0.)
        for i, (x, l, y, t) in enumerate(((11.5, 17, .8, -3), (31, 14, -.6, 5), (48, 16, .8, -5))): lump(b, prism(4, 0, [(0, R), (l, R)]), net, lie(x, 4.1, y, t, 1, 45 + 12 * i), 3 + i, fine=.85)
        lump(b, prism(8, T, [(0, 5.4), (6.6, 7.2), (8.6, 7.2)]), net, lie(69, 5.4, .6, 9, 3, 10), 8); lump(b, prism(4, 0, [(0, L), (13, L)]), net, lie(83, 3.2, 1, 2, 0, 50), 9); lump(b, prism(4, 0, [(0, 5.3), (5.8, .15)]), net, lie(99.5, 3.1, 2, -12, -6, 45), 10, ends=(True, False))
        [ruins(b, (x, y, 0), (5.4, 4.6), 2.6, 8, BRICK_ * .8, x) for x, y in ((29, 4), (46, -4), (66, 5), (80, -4))]; b.litter((50, 0, .1), (62, 13), 60, (1, 2.8), (BRICK_ * .8, SOOT * 1.8, BRICK2), 6); return
    foot_(20.4); b.add(solid(prism(8, 0, [(20., 8.35), (20.7, 8.35), (21.2, 7.6)]), .12), plain, fine=.7); b.casts(ring(8, 7.8), (-1, 20)); M = {'whole': np.eye(4), 'damaged': bent_top(1, -1.5, 72, (0, 0)), 'ruin': bent_top(-3.5, 8, 58, (1.1, -.5))}[state]
    if state != 'ruin': b.add(solid(prism(4, T, [(20.6, R), (72, R)]), .15), net, fine=.76); b.casts(ring(4, R - .25, T), (18, 72))
    else: b.add(solid(prism(4, T, [(20.6, R), (58.4, R)]), .15), net, fine=.76); b.casts(ring(4, R - .25, T), (18, 58)); lump(b, prism(4, T, [(57.4, R), (72, R)]), net, M, 6, ends=(True, False), fine=.85)
    upper(M, [(4.6, 1.9, 3.4, 87)] if hurt else [])
    if hurt: b.litter((1, 0, .1), (18, 17), 34, (.8, 2.6), (BRICK_ * .8, SOOT * 1.8, BRICK2, GREY * .8), 6, free=lambda x, y: math.hypot(x, y) < 8.6)

BURNS = {'cbtower01': ([], [(-7, 5, 79.6, 3.5)], [(2, 0, 79, 5), (5, -5, 12, 4)], [(0, 0, 4, 10), (42, 2, 6, 7), (78, 2, 8, 7), (103, 3, 8, 7)]),
    'cbtower02': ([], [], [(2, -4, 69, 3.5)], [(0, 0, 4, 7), (28, 1, 4, 6), (48, 0, 4, 5), (66, 0, 4, 5)]),
    'cbtower04': ([], [(4, -4, 48.6, 3)], [(4, -4, 47, 4), (-4, 4, 48.6, 3)], [(0, 0, 6, 10), (18, 1, 6, 8), (33, 2, 5, 7)]),
    'cbtower05': ([], [], [(0, 0, 81, 3.4)], [(0, 0, 4, 9), (30, 0, 5, 7), (64, 1, 5, 7), (92, 1, 4, 7)])}
# Soot out of openings and where shells have hit: degrees round the tower, how far from its middle, from which height, how wide, how high. The ruin has these, larger, and some more
ROUND = {'cbtower01': ([(143, 11, 75, 6, 8), (-56, 7.4, 15, 5, 12), (-100, 7.2, 36, 3.4, 11), (-20, 7.2, 50, 3.2, 10), (35, 7.2, 24, 4, 12), (120, 7.2, 44, 3.6, 12), (200, 7.2, 20, 4.4, 13), (-60, 11, 76, 4, 6), (-120, 10.8, 1, 4.4, 9), (60, 10.8, 1, 4, 8)], [(-50, 7.2, 56, 5, 13), (90, 7.2, 58, 5, 12), (-90, 7.2, 14, 5, 12), (180, 7.2, 40, 4.4, 14), (0, 11, 75, 6, 9), (250, 11, 76, 5, 8)]),
    'cbtower02': ([(194, 4.6, 66, 2.6, 7), (-11, 4.6, 46, 2.6, 7), (-90, 5.8, 8, 2.4, 6), (30, 5.8, 20, 2.4, 7), (150, 5.8, 12, 2.6, 8)], [(-63, 4.6, 68, 3., 7), (-90, 4.6, 44, 2.8, 7), (30, 4.6, 45, 3., 8), (200, 5.8, 26, 3., 9), (-60, 5.8, 22, 2.6, 9)]),
    'cbtower04': ([(90, 8.6, 6, 4, 8), (-56, 8, 36, 5, 10), (-90, 6.9, 19, 4, 13), (-60, 7.4, 3, 4, 9), (0, 6.9, 12, 4.4, 13), (-12, 6.9, 31, 3.4, 10), (180, 6.9, 16, 4.6, 14), (200, 7, 33, 3.4, 9), (90, 6.9, 30, 4.4, 12), (-90, 4.3, 57.6, 2.4, 3), (90, 4.3, 54.6, 3.4, 5), (0, 4.3, 57.6, 2.4, 3)], [(-90, 6.9, 31, 5, 13), (-30, 7.6, 22, 5, 14), (150, 7.6, 24, 5, 14), (60, 7.6, 10, 4.4, 12), (230, 8, 6, 5, 12), (180, 4.3, 53, 4, 6)]),
    'cbtower05': ([(-18, 4.8, 88, 2.8, 7), (-90, 4.8, 90, 2., 5), (108, 6.2, 24, 4, 12), (30, 6.2, 60, 3.8, 12), (-72, 6.2, 45, 3.6, 13), (-110, 6.2, 64, 3, 9), (190, 6.2, 52, 3.8, 13), (-30, 6.2, 27, 3.2, 10), (250, 6.2, 24, 3.4, 11), (-90, 8.1, 7, 3, 8), (-45, 8.1, 9, 2.6, 6), (0, 8.1, 9, 2.8, 7), (90, 8.1, 9, 2.8, 7), (180, 8.1, 9, 2.8, 7)], [(-60, 6.2, 58, 4.4, 13), (60, 6.2, 34, 4.4, 14), (160, 6.2, 30, 4, 13), (-90, 6.2, 22, 4, 12), (0, 4.8, 86, 3.6, 8), (180, 4.8, 87, 3.4, 8), (225, 8.1, 8, 3.4, 9)])}
FILM = {'cbtower01': (0, .12, .14, .42), 'cbtower02': (0, .0, .0, .34), 'cbtower04': (0, .56, .50, .5), 'cbtower05': (0, .26, .08, .42)}          # how dusty the stone between the soot is
HIDES = {'cbtower01': ('LADDER, PEEK, NGON01, NGON04, CBTOWER01_S', 'NGON04, LADDER, LADER', 'NGON04, LADDER', 'NGON04, PLANE06, STATION BUILDIN'), 'cbtower02': ('OBJECT02, OBJECT01, BOX02, TOWER, STAIR, STAIR2', 'OBJECT02, OBJECT01, BOX02, TOWER, STAIR, STAIR2', 'OBJECT02, OBJECT01, PLANE01', 'PLANE03, BOX01'), 'cbtower04': ('', 'PLANE10', 'PLANE09', 'PLANE09'), 'cbtower05': ('', '', ', '.join(f'PLANE{i:02}' for i in range(1, 17)), 'PLANE08')}
STAYS = {'cbtower01': ['SNDBG2'], 'cbtower02': ['SNDBG03', 'SNDBG2'], 'cbtower04': ['OBJECT02'], 'cbtower05': ['OBJECT07', 'OBJECT06', 'OBJECT01', 'BOX01', 'OBJECT05', 'OBJECT04']}
def post(house, build):
    def make(state):
        on = lambda t, r, z: r if house != 'cbtower05' or z < 20 else r / 6.2 * 4.5 / math.cos(math.radians((t - 22.5) % 90 - 45)) if z < 79 else 3.52 / math.cos(math.radians((t - 22.5) % 90 - 45)); i = list(LETTER).index(state.replace('held_', '').replace('held', 'whole')); keep = [f'HOUSECOLOR{k}' for k in ('01', '02', '03', '04')] + ['POLE'] + (STAYS[house] if i < 2 else []); b = Post(None, state, dict(zip(LETTER, BURNS[house])), {k: v.split(', ') if v else [] for k, v in zip(LETTER, HIDES[house])}, tuple(keep), film=FILM[house], marks=(0, .3, .36, .2), charred=dict(cbtower01=.0, cbtower02=.36, cbtower04=.66, cbtower05=.72)[house]); first, more = ROUND[house]; grown = [(t, r, z, w * (1.1 if b.ruin else 1.), up * (1.1 if b.ruin else 1.)) for t, r, z, w, up in (first + more * b.ruin) * (b.hurt and not b.down)]; b.tongues += [(math.cos(math.radians(t)) * on(t, r, z), math.sin(math.radians(t)) * on(t, r, z), z, w / 2, up, 1.) for t, r, z, w, up in grown]; b.coat = stones(HONEY); b.look |= dict(dusty=.08); build(b); return b
    return make
KINDS = {k: post(k, f) for k, f in dict(cbtower01=tall, cbtower02=staged, cbtower04=rose, cbtower05=patterned).items()}
def replaces(house, state):
    """cbtower01 is named as most houses are; the other three turn the letters round"""
    hurt = state in ('whole', 'damaged')
    if house == 'cbtower01': return names(house, state, ruins=('', 's') if state == 'rubble' else WEATHER) + (names(house, {'whole': 'held', 'damaged': 'held_damaged'}[state]) if hurt else [])
    ends = [LETTER[state]] + ([g + LETTER[state] + n for g, n in (('', 'n'), ('g', ''), ('g', 'n'))] if hurt else []) + ([LETTER[state] + 's'] if house == 'cbtower02' else []); return ['_'.join(filter(None, (house, e))) for e in ends]
