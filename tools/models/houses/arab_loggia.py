# The house with the tiled roof (MogadishuHouse02, cbthouse01): sand-coloured, its middle a tower of three floors under a low roof of brown tiles; before it a terrace over three pointed arches, and above that a deep niche in which a door opens; a lower house behind.
from houses.arab_parts import *

UPPER, FRONT, BACK = box(-20, 20, -15, 16), [(-20, -14), (-20, -30), (20, -30), (20, -14)], [(14.5, 15), (14.5, 31.8), (-14.5, 31.8), (-14.5, 15)]
EAVES, TERRACE, BEHIND = 44., 18., 31.5
SAND, SANDY, BRICKS, TILES_ = rgb(208, 175, 101), rgb(160, 136, 90), rgb(158, 112, 70), rgb(97, 60, 21)
STATES = {
    'whole': dict(),
    'damaged': dict(upper=[(20, 16, 8, 34)], front=[(20, -30, 9, 10), (-20, -22, 5, 17)], back=[(-14.5, 31.8, 7, 24)], scars=[(-20, -2, 30, 6), (20, -6, 24, 5.5), (-9, -30, 17, 4.5), (6, 31.8, 22, 5)], holes={0: [ragged(5, 7, (6, 4), 4, 11)], 1: [ragged(3, 6, (5, 4.4), 6, 11)]}, deep=[ragged(12, -23, (4.5, 3.6), 7, 10)],
                    bare=[(5, -10, 47, 8), (14, 3, 46, 7), (-12, 2, 47, 4)], soot=[(6, -9, 48, 11), (15, 4, 47, 11), (20, 15, 40, 13), (-20, -3, 34, 13), (14, -24, 18, 11), (20, -28, 14, 11), (-9, -30, 20, 10), (-13, 30, 32, 11), (6, 32, 26, 11), (20, -6, 27, 11), (0, 21, 32, 8)], strewn=[(21.5, -32, (8, 7), 3.2, 16), (-16, 34, (6, 5), 2.4, 11), (23, 17, (5, 7), 2, 10)]),
    'ruin': dict(eaves=38.5, niche=29.8, hat=5.2, upper=[(20, 16, 9, 27)], front=[(9, -30, 7, 16.5), (-20, -18, 4.5, 15)], back=[(-14.5, 31.8, 9, 19)], scars=[(-20, -4, 22, 5), (20, -8, 23, 5)], holes={2: [ragged(3, 6, (5, 3.6), 6, 11)]}, bare=[(4, -11, 40, 5.5), (-11, -12, 40, 4), (15, 3, 40, 5.5), (-15, 5, 40, 4.5), (2, 12, 40, 4)], deep=[ragged(12, -22.5, (3.6, 3), 7, 10)],
                 soot=[(2, 2, 43, 13), (18, 14, 34, 14), (-20, -4, 26, 13), (12, -23, 19, 11), (10, -30, 18, 9), (-10, 30, 28, 13), (6, 32, 28, 11), (20, -8, 27, 12)], strewn=[(14, -33.5, (9, 4.4), 2.8, 16), (-17, 35, (8, 5), 2.8, 13), (24.5, 16, (5, 8), 2.8, 14), (-24, -14, (4, 7), 2, 10)]),
    'rubble': dict(strewn=[(0, 2, (22, 20), 8, 46), (3, -24, (17, 11), 5, 26), (0, 26, (15, 10), 5.5, 24), (22, -33, (7, 6), 2, 10), (-22, 20, (6, 9), 2.4, 12)], soot=[(2, 0, 8, 22), (12, -26, 5, 13), (-8, 27, 6, 13), (-20, -12, 8, 10)]),
}
GONE = {'whole': (), 'damaged': (), 'ruin': ('DEBRIS01', 'PLANE01', 'PLANE02', 'PLANE03', 'PLANE05'), 'rubble': ('PLANE01', 'PLANE02', 'PLANE03')}

@functools.cache
def niche(light=True):
    """The back of the deep niche over the terrace: smooth plaster, a door of wood, a lamp beside it"""
    def fill(c, u, v):
        plastered(SAND * .92, seed=7, bare=0, gain=1.)(c); c.lay(.5 * step(7, 14, v), SAND * .6); x = np.abs(u - 10); door_ = step(.1, -.1, np.maximum(x - 2.5, np.where(v > 6, np.hypot(x, v - 6) - 2.5, -9))); ring = step(.1, -.1, np.maximum(x - 3.2, np.where(v > 6, np.hypot(x, v - 6) - 3.2, -9))) * (1 - door_)
        c.lay(ring, SAND * .62); c.lay(door_, PAINTS['brown']); c.col = c.col * (1 - .4 * door_ * np.exp(-(x / .14) ** 2))[:, None]; c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (.5 * np.exp(-((u - 14.5) ** 2 + (v - 7) ** 2) / 22) * (1 - door_))[:, None])
    return fill
def sinks(b):
    """The tower has gone down into the terrace, more in front than behind, and its roof lies on it tilted; the terrace hangs in its middle"""
    T = table((-20, -7, 7, 20), (-30, -22, -15, 0, 16, 31.8), (-3.5, -3, -4.5, -2), (-4, -4, -5, -2.5), (-8, -6.5, -4.5, -2.5), (-5.5, -3, -2, -1.5), (-1.5, -.5, -1, -2.5), (-6, -5, -4, -4))
    def f(x, y, z): h = max(z, 0) / (21. if y < -16 else 34. if y > 17 else 38.5); u = math.sin(math.pi * min(h, 1.)); return 1.6 * h * (y > -16) + 1.4 * u * (y < -20), -2. * u * (-16 < y < -14) + 1.2 * h * (y < -20), T(x, y) * min(h, 1.1)
    gives(b, (-20, -7, 7, 20), (-30, -22, -15, 0, 16, 31.8), (0, 9, 18, 23, 31, 38.5, 46), f, .4, 4)
def make(house, state='whole'):
    H = STATES[state]; coat = plastered(SAND, 43, 3, .35, BRICKS, 1.2, None, .3, .3); b = House(house, coat, state, GONE[state]); b.soot = [(x, y, z, r * (.85 if state != 'damaged' else 1)) for x, y, z, r in H.get('soot', [])]; strewn(b, H.get('strewn', []), SAND * .8); sc = H.get('scars', []); broken = lambda hurt, top: torn(coat, hurt, top, BRICKS, sc) if b.hurt else coat; roof = tarred(SANDY, 6, (13, 1), bare=0.); dim = lambda c: c.lay(c.all, SAND * .22); E_, arch = H.get('eaves', EAVES), H.get('niche', 33.)
    if state == 'rubble': return fallen(b, coat)
    up, fr, ba = (H.get(k, []) for k in ('upper', 'front', 'back')); w = lambda side, at, low, light=True, size=(2.4, 4.4): opening(side, at, size[0], low, low + size[1], -1.6, .9, glazed(*size, (1, 2), light, 'brown') if not b.hurt else dark(*size, light and state == 'damaged'), .45)
    # The tower: small windows, and the niche over the terrace
    holes = [opening(0, 20, 20, TERRACE + .4, arch, -11.3, 4.6, niche(state != 'ruin')), *(w(0, x, 29) for x in (4.2, 35.8)), *(w(1, y, 28, k) for y, k in ((8, True), (12.5, False), (24, True))), w(1, 18, 37.5), *(w(3, y, 28, k) for y, k in ((7, False), (18, True), (22.5, True))), w(3, 12, 37.5, False), *(w(2, x, 37.5, k) for x, k in ((12, True), (28, False)))]; z = (-2, E_); holes = left(UPPER, z, holes, up)
    doors = [opening(s, at, 5.4, .1, 9.6, 0., .8, leaf(5.4, 9.5, 'brown', 1), .7) for s, at in ((1, 17), (3, 14))] + ([opening(0, 20, 6, .1, 10, -2.6, .8, leaf(6, 9.9, 'brown', 2), .6)] if not b.hurt else [])
    b.walls(UPPER, z, 1.3, holes + doors, up, low=E_ - 1 if not b.hurt else 28, w=.6, paint=(lambda q: lambda c: (q(c), c.lay(.93 * step(-14.2, -14.6, c.y) * step(TERRACE - .5, TERRACE - 1.2, c.z), rgb(34, 28, 20))))(broken(up, E_)), inside=within(plastered(SAND * .7, bare=.3), 99), sharp=1.3)
    # The face by which one knows it: a carved square frame as wide as the storey, and in it the pointed arch
    high = arch + 4.6 - TERRACE; surround(b, [spot(UPPER, z, 0, 20, TERRACE)], 24.4, high, [Opening(0, 0., 20., .4, arch - TERRACE, -11.3, None, 0., None)], skin=carved(24.4, high, SAND * V(.60, .56, .50), rgb(226, 200, 138), rgb(188, 166, 108), rgb(150, 124, 76)), out=.7)
    [b.box((x0, x1), (-16.1, -14.6), (z0, z1), aged(SAND * 1.12), w=.2, fine=.8) for x0, x1, z0, z1 in ((-13.3, -12.1, TERRACE, TERRACE + high), (12.1, 13.3, TERRACE, TERRACE + high), (-13.3, 13.3, TERRACE + high - .2, TERRACE + high + 1.1))]
    # The terrace over its three arches: piers, a dark hall behind them, a step
    z = (-2, 21.9); arches = [opening(1, x, 8.6, .1, 12.9, -4.6, None) for x in (10.3, 20, 29.7)]; b.walls(FRONT, z, 1.5, left(FRONT, z, arches, fr, closed=False), fr, closed=False, low=TERRACE if not b.hurt else 1, w=.6, paint=(lambda q: lambda c: (q(c), np.multiply(c.col, (1 + .24 * step(.5, .8, -c.N[:, 1]))[:, None], out=c.col), np.divide(c.col, np.maximum(c.col.max(1), 1)[:, None], out=c.col)))(broken(fr, 22)), inside=dim)
    b.floor(box(-18.6, 18.6, -29, -15), .5, lambda c: (c.lay(c.all, SAND * .32), flags(c, 1, 5, SAND * .40), c.lay(.85 * step(-29, -26, c.y), rgb(30, 25, 18)), np.subtract(c.lies, 1, out=c.lies)), fine=.5); b.hull([(-32, -1), (-32, .5), (-29, .5), (-29, -1)], (-15, 15), aged(SILL * .9), at=about_x(), w=.15, fine=.8)
    b.floor(box(-9.9, 9.9, -14.9, -10.5), TERRACE + .5, lambda c: (c.lay(c.all, SANDY * .62), np.subtract(c.lies, .8, out=c.lies)), fine=.6)
    top_(b, FRONT, TERRACE, 22.5, fr, H.get('deep', []), roof, box(-18.6, 18.6, -28.7, -15)); b.hurt or b.add([panel(put((0, 0, 14.6)) @ np.diag([1, -1, -1, 1.]), [(x, -y) for x, y in box(-18.6, 18.6, -28.7, -15)][::-1])], dim, fine=.3)
    # The house behind
    z = (-2, 35.4); holes = [w(0, 9, 22), w(1, 8, 22), w(1, 21, 22, False), w(1, 8, 9, False), w(1, 21, 9), w(2, 8, 22, False)]; b.walls(BACK, z, 1.3, left(BACK, z, holes, ba, closed=False), ba, closed=False, low=BEHIND if not b.hurt else 16, w=.6, paint=broken(ba, 36), inside=within(plastered(SAND * .7, bare=.3), BEHIND), sharp=1.3); top_(b, BACK, BEHIND, 36, ba, [ragged(1, 21, (4, 3.4), 9, 9)] if b.hurt else [], roof, box(-13.3, 13.3, 16, 30.6))
    if b.hurt: [b.floor(p, h, lambda c: (c.lay(c.all, rgb(30, 26, 20)), np.subtract(c.lies, 1, out=c.lies)), fine=.4) for p, h in ((box(-13, 13, 16, 30), 16), (box(-18.8, 18.8, -14, 15), 28))]
    # Its roof
    bare = H.get('bare', []); tile = tiled(TILES_, bare=bare)
    hip(b, (-20, 20), (-15, 16), E_, H.get('hat', 8.9), .7, tile, holes=H.get('holes', {}))
    if b.hurt: b.floor(box(-19, 19, -14, 15), E_ - 1, rgb(30, 26, 20), fine=.3); state == 'damaged' and b.rods([((3, -15, 44.5), (3, -4, 50)), ((8, -15, 44.5), (7, -3, 50)), ((20, -2, 44.5), (9, -1, 49)), ((20, 4, 44.5), (9, 3, 49))], .45, TIMBER * .7, 5)
    b.casts(shrink(UPPER, .8), (0, E_)); b.casts(box(-19, 19, -29, -14), (0, 20)); b.casts(box(-13.6, 13.6, 15, 31), (0, 34)); state != 'ruin' and b.casts(shrink(UPPER, 9), (44, 47.5))
    if b.hurt: grimy(b, lambda P: np.where(P[:, 1] < -16, 22., np.where(P[:, 1] > 17, 36., E_)), .5)
    if state == 'ruin': sinks(b)
    if not b.hurt: lived(b)
    return b
def about_x(): return [put((0, 0, 0), about('z', 90))]
def top_(b, path, z, top, hurt, holes, paint, field, over=.25, thick=1.4):
    """The roof of a low part that leans on the tower: its coping on three sides, its field"""
    o = toolbox.Outline(path, (0, 1), False, 0, (), 1); line = np.array([o.corner(j, -over) for j in range(4)]); gone = [(x, y, r * 1.02) for x, y, r, h in hurt if h < top - .8]; d = np.linspace(0, 1, 60)
    parts = [line]
    if gone:
        p = np.concatenate([a + (e - a) * d[:-1, None] for a, e in zip(line, line[1:])] + [line[-1:]]); ok = np.all([np.linalg.norm(p - q[:2], axis=1) > q[2] for q in gone], 0); corner = np.zeros(len(p), bool); corner[::59] = True; cuts = np.nonzero(np.diff(np.r_[0, ok, 0]))[0].reshape(-1, 2); parts = [p[[i for i in range(a, e) if corner[i] or i in (a, e - 1)]] for a, e in cuts if e - a > 2]
    for q in parts: worn(b, q, (top - .9, top), thick + over, 0, .35, 0, False, (), .2, 9., .7, aged(COPE * 1.08), low=max(z, top - 1.4), seed=4)
    M = put((0, 0, z)); low = [(x, y, r * .95) for x, y, r, h in hurt if h < z]; f = bitten(field, low, 2); b.add([panel(M, f, holes)] + [rim(M, h, 1., False) for h in holes] + ([rim(M, f, 1.)] if low else []), paint)
def lived(b):
    cooler(b, (-9, 26.5, BEHIND), (4.4, 4.4, 2.6)); barrel(b, (9.6, 27, BEHIND), 2, 3.4); drums(b, [(16.3, -18, TERRACE)], rgb(150, 92, 58), 1.2, 2.3, True)
def fallen(b, coat):
    """Only heaps are left, stumps of its walls, two arches of the three, and on top of all the roof, which has come down in one piece"""
    b.floor(box(-19, 19, -29, 30), .3, lambda c: (c.lay(c.all, SAND * .6), blotch(c, 1.15, .7, .2, 4)), fine=.4)
    b.walls(UPPER, (-2, 15), 1.3, (), [(20, -15, 22, 2), (4, 16, 15, 3), (-20, 0, 8, 6)], low=.4, w=.5, paint=torn(coat, [(20, -15, 22, 2), (4, 16, 15, 3), (-20, 0, 8, 6)], 15, BRICKS), inside=plastered(SAND * .7, bare=.5))
    z = (-2, 16); hurt = [(20, -30, 21, 2), (-20, -18, 7, 6)]; b.walls(FRONT, z, 1.5, left(FRONT, z, [opening(1, x, 8.6, .1, 12.9, -4.6, None) for x in (10.3, 20, 29.7)], hurt, closed=False), hurt, closed=False, w=.5, paint=torn(coat, hurt, 16, BRICKS))
    hip(b, (-16, 16), (-12, 13), 4, 7.6, .2, tiled(TILES_, bare=[(5, -8, 8, 8), (10, 6, 7, 7), (-9, 3, 8, 6)]), holes={0: [ragged(4, 6, (5, 3.6), 4, 11)], 2: [ragged(-3, 5, (5, 3.6), 6, 11)]}, at=put((3, 2, 2), turned(('x', 8), ('y', -9), ('z', 14))))
    b.rods([((12, -6, 3), (19, -12, 12)), ((-8, 12, 4), (-15, 20, 14)), ((6, 14, 4), (9, 24, 11)), ((-4, -14, 3), (-9, -22, 10))], .5, TIMBER * .7, 5); b.casts(box(-14, 14, -10, 12), (0, 7)); return b
