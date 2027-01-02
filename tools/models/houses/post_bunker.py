# The bunker that stands on hills and at passes: a low block of pale concrete with a nose, all round it in front a slit to shoot out of, a heavy roof above it; behind a door at the end of a walled way; on its right an air shaft with two aerials. It goes deep into the ground in front, since it stands on edges of slopes.
from houses.posts_parts import *

FOOT = [(-11.5, -12.4), (11.8, -12.4), (18.6, -6), (18.6, 6), (11.8, 12.4), (-11.5, 12.4)]          # the block where it leaves the ground
BROW = [(-11.5, -9.9), (9.3, -9.9), (16.1, -4.9), (16.1, 4.9), (9.3, 9.9), (-11.5, 9.9)]           # the upper edge of its slope, and the outline of the roof
FIELD = [(-9.9, -8.3), (8.7, -8.3), (14.5, -4.1), (14.5, 4.1), (8.7, 8.3), (-9.9, 8.3)]            # the flat top of the roof
CORE = [(-11.3, -9.6), (2.4, -9.6), (2.4, -6.6), (7.6, -6.6), (12.4, -3.2), (12.4, 3.2), (7.6, 6.6), (2.4, 6.6), (2.4, 9.6), (-11.3, 9.6)]
SILL, LINTEL, EAVES, TOP = 4.1, 6.8, 9.1, 10.8
at = lambda plan, z: [(x, y, z) for x, y in plan]
BURNS = {'whole': [], 'damaged': [(7, 2.7, 10.8, 4.4), (15.5, 5, 5, 3.4), (12, -6.5, 8, 3.2)], 'ruin': [(6.5, 2.7, 10.4, 5.6), (-3.5, 4, 10.8, 4.2), (15.5, 5, 5, 4), (14.6, -6, 5, 4.2), (-17, 7, 6, 4.2), (-5, -14, 2, 4)], 'rubble': [(13, 9, 2.4, 4.5), (14.5, -6, 2.4, 4.5), (-22, 0, 1, 5), (-5, -14, 1, 4.5), (-11, 5, 4, 4)]}
SPREADS = {'damaged': [(0, 4.6, 3.4, 5.4), (5, 7.4, 4, 5.6), (2, 4, 4.4, 6.4)], 'ruin': [(0, 4.6, 5, 6.4), (0, 15, 4, 6), (5, 7.4, 4.6, 6.4), (2, 4, 5, 6.6), (1, 3, 5, 6.4), (3, 4.6, 4, 6)], 'rubble': []}          # out of the slit: which side of the brow, where along it, how wide, how high

def make(state):
    b = Post(None, state, BURNS, HIDDEN, tuple(KEEP) if 'ruin' in state else KEEP, film=(0, .08, .26, .10), wire=('BWRSM_DK', 'BWRSM_DK01')); state, hurt, ruin, down = b.state, b.hurt, b.ruin, b.down; pocks = {'whole': 0., 'damaged': .26, 'ruin': .40, 'rubble': .46}[state]; grey = GREY if not b.winter else mix(GREY, rgb(226, 232, 238), .42)
    for side, at_, wide, up in SPREADS.get(state, []): b.tongue(BROW, side, at_, 5.4, wide, up)
    b.coat = wall = boarded_concrete(grey, top=SILL + .2, pocks=pocks, stain=.5); roof, inner = poured(PALE, pocks=pocks * .8, sandy=.25), boarded_concrete(grey * .96, top=7.9, seed=6, pocks=pocks, stain=.5)
    # The block: what is under the ground as coarse as nobody sees it, above it the slope up to the slit
    b.add(solid([[(x, y, -1.6 if x < 0 else -31.) for x, y in FOOT], at(FOOT, -1.)], .05), wall, fine=.34)
    *sides, sill = solid([at(FOOT, -1.4), at(FOOT, .9), at(BROW, SILL)]); b.add(sides, wall, fine=1.15); way(b, state, inner); shaft(b, state, inner)
    if down: fallen(b, roof, wall); return b
    # The slit: black in front all round, its floor too, and neither dust nor snow lies there: by this line one sees that men shoot out of it
    def black(c, on): c.lay(on, rgb(9, 8, 8)); c.lies -= 4. * on; c.bare = np.maximum(c.bare, 1. * on); c.edge = np.where(on > .5, 9., c.edge); c.no_snow = True; c.has_burnt = True
    def floor_(c): wall(c); far = np.abs(c.edge); b.winter and snowed(c); black(c, step(.1, .25, far) * (c.x > 1.5))
    def dark(c): boarded_concrete(grey * .9, seed=8)(c); black(c, 1. * (c.x > 2.2))
    b.add([sill], floor_, fine=.45)
    b.add(solid([at(CORE, SILL - .2), at(CORE, LINTEL + .2)], .1), dark, fine=.6)
    slab = [at([(x * .985, y * .98) for x, y in BROW], LINTEL), at(BROW, LINTEL + .35), at(BROW, EAVES), at(FIELD, TOP)]; skin = skinned(roof, pocks, grey)
    if not ruin:
        broken(b, slab, [(11.9, -5.35, -50)] if hurt else (), [ragged(6.6, 2.7, (2.5, 2.1), 4, 11)] if hurt else (), skin, seed=3, rough=.9)
        b.casts(BROW, (LINTEL - .5, TOP - .3)); hurt and b.rods([((3.8, y, 9.9), (9.4, y, 9.9)) for y in (1.9, 3.5)], .17, BAR, 3); top(b, hurt)
    else:                                                                # the roof has broken across, and its front has sunk onto the slope; but its outline is there as it was, and it is pale between the holes: so one still knows it
        broken(b, slab, [(2.6, 0, 8)], [ragged(-3.5, 4, (2.3, 2), 5, 11)], skin, seed=5, rough=.8); M = put((3.2, 0, 8.8), turned(('x', 3.5), ('y', 6.5))) @ put((-3.2, 0, -8.8)); broken(b, slab, [(3.3, 0, 184), (11.6, -5.2, -48)], [ragged(7.6, 2.4, (3.1, 2.5), 6, 11)], skin, (M,), seed=6, rough=.8); b.rods([((4, y, 9.2), (11, y, 8.6)) for y in (1.2, 3.4)], .17, BAR, 3); b.floor(ring(8, 4.6, 0) + (6, 2), LINTEL + .5, rgb(22, 20, 19), fine=.3)
        b.casts([(-11.2, -9.5), (2, -9.5), (2, 9.5), (-11.2, 9.5)], (LINTEL - .5, TOP - .3)); b.casts([(2, -8.9), (9, -8.9), (14.6, -4.3), (14.6, 4.3), (9, 8.9), (2, 8.9)], (4, 8.4)); ruins(b, (15.5, -9.5, .2), (4.4, 3.6), 2.2, 8, grey, 4); ruins(b, (-13, 10, 0), (3.4, 3), 2.2, 6, grey, 8); b.litter((0, 0, .1), (23, 19), 26, (.8, 2.2), (grey * .8, SOOT * 1.6, grey * .5), 5, free=lambda x, y: -11 < x < 18 and abs(y) < 12)
    if b.winter: drift(b, FOOT, -.3, 1.1, .9); b.held and coils(b, [(1.45, 6.5, 10.9, 'x', np.eye(4)), (1.7, -6.5, 10.9, 'x', np.eye(4))])
    b.casts([(-11.3, -12.1), (11.7, -12.1), (18.3, -5.9), (18.3, 5.9), (11.7, 12.1), (-11.3, 12.1)], (-1, 1.)); b.casts([(-11.2, -9.3), (4, -9.3), (4, 9.3), (-11.2, 9.3)], (0, LINTEL)); return b

def skinned(roof, pocks, grey=GREY):
    """The roof: pale above, its edge the grey of the walls, with runs of rain"""
    side = boarded_concrete(grey * 1.02, board=1.2, top=EAVES + .6, seed=9, pocks=pocks, lift=99, stain=.6)
    def paint(c): roof(c); up = step(.5, .85, c.N[:, 2]); a, lies = c.col, c.lies; side(c); c.col = mix(c.col, a, up)
    return paint

def top(b, hurt):
    """On the roof: the hatch and a short air pipe"""
    lid = iron(PALE * .78, .12); b.round([(-.2, 1.75), (.35, 1.75), (.55, 1.5), (.7, .5), (.7, 0)], put((-4.3, -1.2, TOP), UP), lid, 14, w=.1, fine=1.4); b.box((-2.75, -2.1), (-1.7, -.7), (TOP - .1, TOP + .45), lid, w=.08)
    b.round([(-.2, .5), (.8, .5), (.8, .95), (1.25, .8), (1.4, 0)], put((5.2, 1.4 if not hurt else -2.2, TOP), UP), iron(PALE * .7, .15), 10, w=.08)

def way(b, state, paint):
    """Behind: the walled way down to the door"""
    hurt = state != 'whole'
    for s in (-1, 1):
        plan = [(-11.2, 6.1), (-17.7, 6.1), (-17.7, 2.3), (-19.1, 2.3), (-19.1, 7.7), (-11.2, 7.7)]; plan = [(x, y * s) for x, y in plan][::s]; gone = {'whole': 7.8, 'damaged': 7.8, 'ruin': 7.8 if s > 0 else 5.4, 'rubble': 4.6 if s > 0 else 3.2}[state]
        torn_ = lambda q, k: [(x, y, gone if gone == 7.8 else gone + (1.6 * math.sin(2.3 * x + 4.1 * y + k))) for x, y in q]; b.add(solid([at(plan, -1.6), torn_(plan, s)], .25), paint, fine=.9)
        low, far = (7.6, -29.5) if state in ('whole', 'damaged') or (ruin_ := state == 'ruin' and s > 0) else (3., -27); y0, y1 = sorted((2.3 * s, 3.7 * s)); b.add(solid([[(-18.9, y, -1.6), (-18.9, y, low), (far, y, .35), (far, y, -1.6)] for y in (y0, y1)], .2), paint, fine=.9)
        b.casts([(x, y * s) for x, y in [(-11.5, 6.3), (-18.9, 6.3), (-18.9, 7.5), (-11.5, 7.5)]][::s], (-1, gone - 1.5)); b.cast.append(solid([[(-19, y, -1), (-19, y, low - .4), (far + .6, y, 0), (far + .6, y, -1)] for y in (y0 + .2, y1 - .2)], 0))
    floor = poured(PALE * .74, 8, (4.3, 4.3), .3); b.box((-29, -17.6), (-2.5, 2.5), (-1.6, .22), floor, w=.1, fine=.7); b.box((-18, -11), (-6.3, 6.3), (-1.6, .26), floor, w=.1, fine=.7)
    M = put((-11.5, 0, 0), np.array([(-1., 0, 0), (0, -1, 0), (0, 0, 1)])); steel = iron(rgb(78, 88, 86), .3)
    def leaf(c): steel(c); d = np.minimum(2.5 - np.abs(c.b), np.minimum(c.c, 6.3 - c.c)); c.col = c.col * (1 - .4 * np.exp(-((d - .55) / .13) ** 2) + .12 * step(.5, .3, d))[:, None]; c.lay(step(.36, .2, np.abs(c.b + 1.6) + 2.4 * np.maximum(np.abs(c.c - 3.1) - .5, 0)), rgb(150, 148, 138)); c.lies -= 1
    if state == 'rubble': return
    b.add(solid([[(.05, y, z) for y, z in ((-3.5, .1), (3.5, .1), (3.5, 7.3), (-3.5, 7.3))], [(.75, y, z) for y, z in ((-3.5, .1), (3.5, .1), (3.5, 7.3), (-3.5, 7.3))]], .15), lambda c: (paint(c), np.multiply(c.col, 1.08, out=c.col)), M, fine=.9)
    b.box((.3, .95), (-2.6, 2.6), (.2, 6.4), leaf if not hurt else lambda c: (leaf(c), c.lay(.5 * step(.45, .65, cloud(c.P, .3, 3, 3)), SOOT)), at=[M], w=.1, fine=1.3); b.held and nailed(b, [put((-12.5, 0, .5), np.array([(0, 0, -1.), (-1, 0, 0), (0, 1, 0)]))], 5.2, 6., 4)

def shaft(b, state, paint):
    """On the right: the air shaft with its slats, and on it two aerials"""
    x0, x1 = -9.7, -2.2; out, up_ = (-15.6, -12.7), 4.8; b.add(solid([[(x0, -9.4, -1.6), (x1, -9.4, -1.6), (x1, out[0], -1.6), (x0, out[0], -1.6)], [(x0, -9.4, -.9), (x1, -9.4, -.9), (x1, out[0], -.9), (x0, out[0], -.9)], [(x0, -9.4, up_), (x1, -9.4, up_), (x1, out[1], up_), (x0, out[1], up_)]], .25), paint)
    d = unit(V(0, out[1] - out[0], up_ + .9)); n = V(0, -d[2], d[1]); M = put(((x0 + x1) / 2, (out[0] + out[1]) / 2, (up_ - .9) / 2 + .1), np.stack([V(1., 0, 0), d, n], 1)); w, h = 2.5, 2.
    b.add([panel(M @ put((0, 0, .06)), rect(-w, w, -h, h))], DARK, fine=.3); b.share(solid([rect_(-w, w, -.3, .25, 0), rect_(-w, w, -.02, .32, .3)], .05), iron(STEEL_ * 1.25, .2), [M @ put((0, y, .05)) for y in np.linspace(-h + .55, h - .45, 4)], fine=.7); frame = iron(STEEL_ * 1.1, .3)
    for s in (-1, 1): b.box((-w - .3, w + .3), (s * h - .25, s * h + .25), (-.1, .42), frame, at=[M], w=.1, fine=.6); b.box((s * w - .25, s * w + .25), (-h, h), (-.1, .42), frame, at=[M], w=.1, fine=.6)
    b.held and nailed(b, [M @ put((0, -h, .3))], 2 * w, 2 * h, 2, 5)
    bend = {'whole': (0, 0), 'damaged': (0, 5), 'ruin': (2.5, None), 'rubble': (9, None)}[state]
    for x, top_, lean in ((-7.9, 25.4, bend[0]), (-5.6, 21.6, bend[1])):
        if lean is None: b.rods([((x, -11.2, up_ - .2), (x + .7, -11.9, up_ + 2.4))], .24, STEEL_ * .8); continue
        high = top_ - up_ if state != 'rubble' else 9.; b.round([(-.2, .75), (.9, .62), (1.9, .34), (1.9, 0)], put((x, -11.2, up_), UP), iron(STEEL_ * .8, .1), 8, w=.1); b.tube([(x, -11.2, up_ + 1.6), (x + lean * .15, -11.2 - lean * .1, up_ + high * .5), (x + lean, -11.2 - lean * .5, up_ + high - abs(lean) * .3)], [.34, .27, .13], STEEL_ * .95, 5, fine=.5)
    b.casts(rect(x0 + .3, x1 - .3, out[1] + .1, -9.5), (-1, up_ - .4))

def cinders(c):
    """What has burnt and fallen in: black, with a few pale flakes of ash and stone in it"""
    n = cloud(c.P, .5, 7, 3); c.lay(c.all, SOOT * .55); c.col = c.col * (.55 + .9 * n)[:, None]
    for size, part, tone in ((1.1, .20, rgb(146, 138, 126)), (1.9, .12, rgb(112, 96, 80)), (1.5, .11, rgb(196, 190, 180))): joint, who = splinters(c, size, int(size * 10)); c.lay(.8 * (who > 1 - part) * step(.9, .35, joint), tone)
    c.lies -= 1.2; c.bare = c.all; c.no_snow = True
def fallen(b, roof, wall):
    """The roof has fallen in: between pale torn edges a black pit full of cinders, by which one sees from above that nobody can go in any more. Of the roof a few pieces lie on the rim"""
    lip = flatly([(-10.6, -9), (9, -9), (15.2, -4.5), (15.2, 4.5), (9, 9), (-10.6, 9)]); g = np.random.default_rng(4); around = np.concatenate([a + (e - a) * (np.arange(n) / n)[:, None] for a, e in zip(lip, np.roll(lip, -1, 0)) for n in [max(2, int(np.linalg.norm(e - a) / 2.1))]]); pit = around * (1 - g.uniform(-.03, .07, len(around)))[:, None]; M = put((0, 0, SILL)); bottom = .7
    b.add([panel(M, BROW, [pit])], roof, fine=1.1); black = lambda c: (torn(rgb(58, 54, 50))(c), c.lay(.75 * step(-.2, 2.2, SILL - c.z), SOOT * .6), c.__setattr__('lies', c.lies - 1), c.__setattr__('no_snow', True)); b.add([rim(M, pit, SILL - bottom, False)], black, fine=.7); b.floor(pit * 1.02, bottom, cinders, fine=.8)
    b.heap((-3.5, 1.5, bottom - .2), (8, 6.4), 2.7, cinders, 6, 14, fine=.8); b.heap((8, -1.5, bottom - .2), (5, 5), 1.7, cinders, 9, 12, fine=.8); b.chunks((1, 0, bottom), (10, 6), 12, (1., 2.4), lambda c: (torn(rgb(66, 62, 58), 4)(c), c.__setattr__('no_snow', True)), 3, 1.)
    b.walls([(3, -9.35), (-10.95, -9.35), (-10.95, 9.35), (-1, 9.35)][::-1], (SILL - .1, 6.6), .8, (), [(-1, 9.3, 5, SILL + .1), (3, -9.3, 7, SILL + .1), (-10.9, -2, 4.6, SILL + .5), (-10.9, 9.3, 2.6, SILL + .6)], closed=False, paint=wall, inside=black, seed=5, fine=.9)          # of the walls a little still stands behind
    skin = skinned(roof, .46, GREY if not b.winter else mix(GREY, SNOW, .4))
    for x, y, z, turns, seed, long in ((-6.4, -8.2, 4.9, (('x', -24), ('y', 6), ('z', 12)), 3, 4.3), (10.6, 7.6, 4.0, (('x', 34), ('y', 14), ('z', -34)), 5, 3.9), (12.9, -6.6, 3.5, (('x', -36), ('y', 20), ('z', 40)), 8, 3.8), (1.5, 8.6, 4.8, (('x', 22), ('y', -8), ('z', 3)), 11, 3.2)):
        q = np.random.default_rng(seed); piece = np.c_[np.cos(np.arange(6) * np.pi / 3 + .3) * long, np.sin(np.arange(6) * np.pi / 3 + .3) * long * .62] * q.uniform(.78, 1.12, 6)[:, None]; b.add(solid([np.c_[piece * k, np.full(6, h)] for h, k in ((-.85, .92), (.85, 1.))], .15), lambda c: (skin(c), (lambda on: c.lay(on, GREY * .72 * (.66 + .62 * cloud(c.P, .9, 7, 2))[:, None]))(np.abs(c.LN[:, 2]) < .5)), put((x, y, z), turned(*turns)), fine=1.1)
    b.bent([(8.6, -7.6, 4), (-9, 7, 4.4), (14, 2, 4)], 3, 2.8, 3, BAR); ruins(b, (16.6, 9.4, 0), (4.4, 3.6), 2., 7, seed=5); ruins(b, (-13.4, 9.4, 0), (4, 3.6), 2.4, 7, seed=8); ruins(b, (5, -14.2, 0), (6, 2.6), 1.7, 7, seed=11); b.litter((0, 0, .1), (25, 21), 40, (.8, 2.4), (GREY * .8, SOOT * 1.6, GREY * .5), 5, free=lambda x, y: -11 < x < 18 and abs(y) < 12)
    b.casts([(-11.3, -12.1), (11.7, -12.1), (18.3, -5.9), (18.3, 5.9), (11.7, 12.1), (-11.3, 12.1)], (-1, 1.)); b.casts([(-10.8, -9.3), (9, -9.3), (15.4, -4.7), (15.4, 4.7), (9, 9.3), (-10.8, 9.3)], (.9, 3.5))

KEEP = [f'HOUSECOLOR{i}' for i in ('', '01', '02', '03', '04')] + ['POLE', 'CANNON', 'SNDBG2', 'SNDBG03', 'SNDBG04', 'SNDBG05']          # what soldiers bring along
HIDDEN = {'whole': [], 'damaged': [], 'ruin': ['DEBRIS', 'PLANE02', 'CBBUNKER01_E'], 'rubble': ['CBBUNKER01_E01', 'CBBUNKER01_E', 'DEBRIS 1']}
KINDS = {'cbbunker01': make}
replaces = functools.partial(names, ruin_held=True)
