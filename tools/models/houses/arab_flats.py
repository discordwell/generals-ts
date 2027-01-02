# The house of flats of raw concrete that stands over the towns of the desert (MogadishuHighrise01, cbmogdis01): six floors of glass between bands of concrete, heavy balconies round all four corners on every second floor, a pier of pale tiles up the middle of each side, and a low house for the lift on its roof.
from houses.arab_rubble import *

PLAN, ROOF, TOP = box(-22, 22, -31, 31), 72., 75.5
LEVELS, UP_ = [13.5, 25.2, 36.9, 48.6, 60.3], 11.7          # the floors, and how high each is
CONC, GROOVE, SLATE_, TILES_ = rgb(202, 194, 184), rgb(132, 120, 106), rgb(72, 76, 72), rgb(200, 196, 194)
PENT = box(-14.5, 15.8, -19, 20.6)
TURNS = [np.diag([a, b, 1., 1.]) for a in (1, -1) for b in (1, -1)]                                                                   # the four corners

def raw(base=CONC, top=None, seed=4, groove=0.):
    """Concrete with the print of its boards, rain below its upper edge"""
    def paint(c):
        up = np.abs(c.N[:, 2]) < .6; c.lay(c.all, base, .9); blotch(c, 1.08, .88, .07, seed, .8); c.col = c.col * (1 + up * (.07 * men.noise(np.c_[np.floor(c.t / 1.5), c.t * 0, c.t * 0] * 1., 1.7, seed) - .035))[:, None]; groove and c.lay(groove * up * step(.45, .62, cloud(np.c_[c.t * .8, c.z * .05, c.t * 0], 1., seed + 2, 3)), GROOVE)
        top is not None and streaks(c, top, .5, GROOVE * .7, 4, seed); c.col = c.col * (1 + .18 * up)[:, None]
    return paint
def ribbon(z0, high, seed, lit=.92, gone=False):
    """One floor as people live in it: from the pier to the corner a band of glass, pale with the sky that lies in it, over a low rail; on both sides of the corner a wall of light concrete with a large window. By night the light goes round the house as a broad band, from edge to edge, and up in the windows beside the corner. lit: in so many of the flats there is light. gone: after the blast, half of the glass out."""
    def paint(c):
        turned_ = np.abs(c.N[:, 0]) > .5; along = np.where(turned_, c.P[:, 1], c.P[:, 0]); half = np.where(turned_, 31., 22.); side = np.round(np.arctan2(c.N[:, 1], c.N[:, 0]) * 2 / np.pi) + 3 * (along > 0); v = (c.z - z0) / high; u = np.abs(along) - 3.8; r = lambda k: men.noise(np.c_[side * 1., side * 0 + seed, side * 0 + k] * 1., 1.37, 5 + k)
        end = half - 3.8; wall = (u > end - 8.6) | turned_ & (np.abs(u - 9.6) < 1.1); far = end - u; window = (far > 1.1) & (far < 7.2) & (v > .20) & (v < .90); pane = np.where(wall, 1.5, 2.9); bars = np.minimum(np.minimum(np.abs(far - 1.1), np.abs(far - 7.2)), np.minimum(np.abs(far - 4.15), np.minimum(np.abs(v - .20), np.abs(v - .90)) * high)) < .24; split = np.abs(far - 4.15) < .3
        q = np.floor(u / pane); tone = chance(q, side * 5 + seed, seed=7); sky = cloud(np.c_[along, c.z * 1.6, turned_ * 40.], .10, seed + 1, 3); glass_ = mix(rgb(112, 124, 144), rgb(206, 208, 216), np.clip(1.5 * (sky - .36) + .5 * v, 0, 1)) * ((.86 + .22 * tone) * np.where(chance(np.floor(u / 8.7), side * 5 + seed, seed=3) > .68, .42, 1.))[:, None]; post = np.abs((u / pane) % 1 - .5) * pane > pane / 2 - .17
        c.lay(c.all, glass_, .45); c.lay(.5 * step(.86, 1., v), rgb(40, 42, 50)); c.lay(.8 * post, rgb(112, 112, 114)); c.lay(1. * (np.abs(v - .30) * high < .22), rgb(150, 146, 140)); c.lay(.55 * (v < .28), rgb(146, 142, 138))
        pale = mix(rgb(214, 206, 196), rgb(176, 168, 158), .7 * r(3)); panel_ = pale * (1 - .30 * step(.52, .72, cloud(c.P * V(1, 1, .25), .3, seed + 4, 3)) - .16 * step(.3, 0, v))[:, None]; c.lay(1. * wall, panel_); c.lay(1. * window, glass_ * .92); c.lay(.9 * (window & bars), rgb(128, 124, 118))
        room = chance(np.floor(u / 8.7), side * 3 + seed, seed=9) > 1 - lit; on = room & (window & ~split | (v > .05) & (v < .56) & ((far > 7.2) | (far < 1.1))); c.lies -= 1
        if gone: out = chance(q, side * 7 + seed, seed=12) > .62; c.lay(.92 * (out & ~post & (window & ~bars | ~wall & (v > .30))), DARK * .55); c.col = c.col * .82; on = on & ~out
        if lit: c.glow = c.glow + GLOW_ * (on * (.95 if not gone else .62))[:, None]
    return paint
def undercroft(c):
    """The ground floor is open: a dark hall behind its posts, with some counters and crates in it"""
    turned_ = np.abs(c.N[:, 0]) > .5; along = np.where(turned_, c.P[:, 1], c.P[:, 0]); v = c.z; c.lay(c.all, rgb(22, 21, 21)); things = men.noise(np.c_[np.floor(along / 2.6), np.floor(v / 1.5), turned_ * 3.] * 1., 1.37, 8); c.lay(.7 * (v < 4.6) * (things > .55), mix(rgb(70, 54, 40), rgb(96, 92, 84), things)); c.lay(.5 * step(8, 12, v), rgb(8, 8, 9)); c.lay(1. * (np.abs((np.abs(along) / 8.8) % 1 - .5) * 8.8 > 3.8), CONC * .55 * (1 - .4 * step(9, 13, v))[:, None]); c.lies -= 1

STATES = {
    'whole': dict(hurt=[], floors=5, broken=()),
    'damaged': dict(hurt=[(22, -31, 15, 58), (-22, 14, 8, 64)], floors=3, broken=(('1', 2), ('0', 1)), holes=[ragged(-3, 26, (6.5, 3), 4, 11)], deep=ragged(3, -6, (7, 6), 6, 12), scars=[(-22, -18, 44, 6.5), (11, 31, 32, 6), (-12, -31, 54, 6), (22, 20, 18, 5)],
                    soot=[(17, -26, 72, 18), (-22, 13, 70, 13), (3, -6, 78, 13), (-3, 26, 73, 9), (-23, -19, 47, 13), (11, 32, 36, 13), (-12, -32, 58, 14), (23, 20, 21, 10), (-19, -27, 74, 9)], strewn=[(24, -34, (10, 8), 3.8, 20), (-28, 14, (5, 8), 2, 10), (10, 38, (8, 4), 1.8, 9)]),
    'ruin': dict(hurt=[(22, 2, 7, 47)], floors=2, lost=1, broken=(), scars=[(-22, -20, 32, 6), (22, -18, 29, 5.5), (-13, -31, 41, 5), (8, 31, 30, 6)], holes=[ragged(-3, 25, (6, 3), 4, 11)], deep=ragged(-2, -3, (6.4, 5), 6, 12),
                 askew={(1, 1): ('y', 19), (3, 1): ('y', -22), (3, 0): ('x', -8), (1, 0): ('y', 9), (0, 1): ('x', 16), (2, 0): ('y', -10)}, soot=[(-2, -3, 64, 17), (16, -24, 50, 16), (-20, 10, 44, 16), (8, 30, 36, 15), (-23, -20, 36, 14), (23, -18, 33, 13), (-13, -32, 46, 13), (22, 4, 50, 14), (4, -30, 26, 10)], strewn=[(13, -38, (14, 6), 3.8, 24), (-28, 10, (6, 10), 3., 14), (16, 37, (12, 6), 4.4, 20), (29, 18, (6, 12), 4, 18)]),
}
GONE = {'whole': (), 'damaged': ('PLANE03', 'A PLANE03'), 'ruin': ('PLANE04', 'A PLANE04', 'BOX01'), 'rubble': ('PLANE04', 'MESH01', 'MESH02')}

def balcony(b, places):
    """A heavy tray of concrete round a corner, its rim leaning out. One piece of the picture for all of them."""
    path = [(21.5, 12.6), (26.4, 12.6), (26.4, 35.4), (11.6, 35.4), (11.6, 30.5)]; rows = [(0, -.9), (-.7, 3.3), (.25, 3.3), (.4, .1)]; o = toolbox.Outline(path, (0, 1), False, 0, (), 1); net = np.array([[(*o.corner(j, t), z) for j in range(5)] for t, z in rows]); skin, inner = raw(top=None, groove=.55), raw(CONC * .8)
    sheets = []
    for i in range(4):
        n = V(*-o.inn[i], 0)
        for r, no in ((0, n), (1, up_), (2, -n)): q = net[r:r + 2, i:i + 2]; sheets.append(grid(q, np.broadcast_to(no, q.shape), ((), ())))
    b.share(sheets, skin, places, fine=1.3); b.share([panel(put((0, 0, .1)), [(21.5, 13), (26, 13), (26, 35), (12, 35), (12, 30.5), (21.5, 30.5)])], inner, places)
def hung(way=None, by=0.):
    """A tray that has broken off on one side and hangs at the corner of the house"""
    return np.eye(4) if way is None else put((21.7, 30.7, 1.5), turned((way, by))) @ put((-21.7, -30.7, -1.5))
def piers(b, top, snapped=None):
    def tiled(c): c.lay(c.all, TILES_, .6); blotch(c, 1.06, .9, .12, 3); joints(c, (1.9, c.t, .95), (1.9, c.s, 0), dark=.20, wide=.2); c.lay(.3 * step(8, 0, c.z), GROOVE); c.col = c.col * (1 + .1 * (np.abs(c.N[:, 2]) < .5))[:, None]
    at = [put((22, .3, 0)), put((0, 31, 0), about('z', 90)), put((-22, .3, 0), about('z', 180)), put((0, -31, 0), about('z', -90))]; strip = lambda lo, hi, a=0, e=0: solid([[(x, y, z + k * y) for x, y in box(-1, 1.7, -3.8, 3.8)] for z, k in ((lo, a), (hi, e))], .3); b.share(strip(-2, top), tiled, [at[i] for i in range(4) if i != snapped], fine=.8)
    if snapped is not None: b.share(strip(31, top, -.7), tiled, [at[snapped]], fine=.8); b.share(strip(-31, 0, 0, -.8), tiled, [at[snapped] @ put((1.2, .8, 29), turned(('x', -4), ('y', -6)))], fine=.8)          # the strip up the front has snapped: its foot has been pushed out
def slide(b, top):
    """The tower after the blast: one floor of it is gone, its storeys lie unevenly on each other, the uppermost has slid off and tilted with the house that stands on it, the far corner has gone down"""
    T = table((-22, -8, 8, 22), (-31, -10, 8, 31), (-.5, -2.5, -4.5, -6.5), (-.5, -3.5, -7, -10), (-1, -5, -10, -15), (-1.5, -7.5, -15, -22)); share = lambda z: float(np.interp(z, (0, 13.5, 25.2, 36.9, 47.4, 49.4, 60.3, 68), (0, .05, .14, .30, .48, .66, 1, 1.02)))
    def f(x, y, z): up = z > 48.5; return .7 * math.sin(z * .31) * (0 < z < 48.5) + up * (2.6 - .075 * y), up * (-1.8 + .075 * x) - .6 * (z > 30), T(x, y) * share(max(z, 0))
    gives(b, (-22, -8, 8, 22), (-31, -10, 8, 31), (0, 13.5, 25.2, 36.9, 47.4, 49.4, 60.3, 68), f, .3, 6)
def make(house, state='whole'):
    H = STATES.get(state); b = House(house, raw(), state, GONE[state])
    if state == 'rubble': return fallen(b)
    b.soot = H.get('soot', []); less = UP_ * H.get('lost', 0); hurt, top, n = H['hurt'], H.get('top', TOP - less), H['floors']; levels = LEVELS[:len(LEVELS) - H.get('lost', 0)]; coat = lambda t, z=None: torn(raw(groove=.7, top=z), hurt, t, CONC * .8, H['scars']) if b.hurt else raw(groove=.7, top=z); lit = .93 if state == 'whole' else .7 if state == 'damaged' else 0
    strewn(b, H.get('strewn', []), CONC * .72, size=(1.4, 4)); ring = lambda z: [put((0, 0, q)) for q in z]
    # Floors that are whole share two pictures, one over the other by turns
    if n:
        for k in (0, 1): at = ring([s - LEVELS[k] for s in LEVELS[k:n] if (LEVELS.index(s) - k) % 2 == 0]); b.walls(PLAN, (LEVELS[k] + 3, LEVELS[k] + UP_ - .4), 1, paint=ribbon(LEVELS[k] + 3.2, 7.9, 3 + k, lit, b.hurt), at=at, fine=1.1, w=.1); k or b.walls(shrink(PLAN, -.9), (LEVELS[k] - .7, LEVELS[k] + 3.3), 1.2, paint=raw(groove=.75, top=LEVELS[0] + 3.3), at=ring([s - LEVELS[0] for s in LEVELS[:n]]), w=.25)
    # The ground floor: a shop front behind piers, in shade
    b.walls(PLAN, (-2, LEVELS[0] - .5), 1, paint=undercroft, w=.1); b.walls(shrink(PLAN, -.5), (-2, 1.6), 1, paint=raw(CONC * .7), w=.2)
    for z in levels[n:]:          # where it is broken each floor has its own
        if z < top: storey(b, PLAN, (z + 3, min(z + UP_ - .4, top)), 1, hurt, top, paint=torn(ribbon(z + 3.2, 7.9, 3 + int(z) % 5, lit, True), hurt, top, CONC * .8, H['scars']), inside=CONC * .2, w=.1); storey(b, shrink(PLAN, -.9), (z - .7, z + 3.3), 1.9, hurt, top, paint=coat(top, z + 3.3), inside=CONC * .22, w=.25); field = bitten(shrink(PLAN, .8), reach(hurt, z, top, .92), 3); M = put((0, 0, z)); b.add([panel(M, field), rim(M, field, .9)], raw(CONC * .24), fine=.5)
    piers(b, top - .5, 3 if state == 'ruin' else None)
    at = [(str(i), k) for k in (0, 1, 2) for i in range(4) if state != 'ruin' or k < 2]; balcony(b, [put((0, 0, LEVELS[2 * k])) @ TURNS[int(i)] @ hung(*H.get('askew', {}).get((int(i), k), ())) for i, k in at if (i, k) not in H['broken']])
    b.casts(shrink(PLAN, .8), (0, top - 3)); b.casts(shrink(PENT, .5), (top - 5, 78 - less))
    roof_(b, H, hurt, less)
    if state == 'whole': lived(b)
    if b.hurt: grimy(b, top, .34)
    if state == 'ruin': slide(b, top)
    return b
def roof_(b, H, hurt, less=0.):
    slate = SLATE_ * (.62 if b.hurt else .9); tar = tarred(slate, 7, (14, 3), slate * 1.3, .22); ROOF, TOP = globals()['ROOF'] - less, globals()['TOP'] - less; holes = H.get('holes', []); M = put((0, 0, ROOF)); low = reach(hurt, ROOF, TOP, .96); field = bitten(shrink(PLAN, .6), low, 2)
    storey(b, shrink(PLAN, -.9), (ROOF - 1.4, TOP), 2.2, hurt, TOP, low=ROOF if not b.hurt else ROOF - 1.3, paint=torn(raw(groove=.6, top=TOP), hurt, TOP, CONC * .8) if b.hurt else raw(groove=.6, top=TOP), w=.3); b.add([panel(M, field, holes)] + [rim(M, h, 1., False) for h in holes] + ([rim(M, field, 1.)] if low else []), tar)
    vents = [opening(s, a, 4.4, 74 - less, 76 - less, deep=.5, frame=.2, fill=dark(4.4, 2)) for s in (0, 1, 2, 3) for a in ((7, 15, 23) if s % 2 == 0 else (8, 20, 32))]; deep = H.get('deep'); b.walls(PENT, (ROOF - .5, ROOF + 7), 1.2, vents, paint=raw(CONC * 1.04, ROOF + 7, 6), low=ROOF + 5.5, w=.3); M = put((0, 0, ROOF + 5.5)); b.add([panel(M, shrink(PENT, 1), [deep] if deep is not None else [])] + ([rim(M, deep, 1, False)] if deep is not None else []), tarred(slate * 1.02, 9, (13, 2), slate * 1.3, .22))
    if deep is not None: b.floor(shrink(PENT, 1.3), ROOF + 1, CONC * .14, fine=.4)
def lived(b):
    """What people have hung out: washing over some rims, two dishes, coolers"""
    for s, i, k, t in ((1, 0, 0, 1), (4, 3, 1, 0)):
        M = put((0, 0, LEVELS[2 * k])) @ TURNS[i]
        for y, w, h, colour in ((16 + s, 3.2, 2.6, rgb(138, 88, 72)), (21 + s, 2.6, 3.1, CREAM * .98), (28, 3.6, 2.4, rgb(84, 112, 134)))[t:]: b.add(solid([[(27.45 + d, y + a * w / 2, z) for a, z in ((-1, 3.5), (1, 3.5), (1, 3.5 - h), (-1, 3.5 - h))] for d in (-.25, .05)], .05), lambda c, colour=colour: (c.lay(c.all, colour, .95), blotch(c, 1.06, .88, .3, 3)), M, fine=.7)
    for x, y, t in ((18.6, 26.5, -50), (-19, -26, -70)): b.rod((x, y, ROOF), (x, y, ROOF + 3.4), .3, IRON); b.dish((x, y, ROOF + 3.8), 2.2, t, 38, .28, rgb(186, 184, 174), IRON * 1.5, 14, False)
    for x, y in ((-18.4, 4), (-18.4, 11)): cooler(b, (x, y, ROOF), (4.6, 5, 3.4), 90, PALE_SHEET, None, .56)
    for x, y, z in ((6, 2, 77.5),): cooler(b, (x, y, z), (6, 6, 1.5), 0, PALE_SHEET * .85, None, .56)
def fallen(b):
    """Floor on floor, as they came down: thick slabs that lie tilted on each other, black between them; of the walls one corner stands, the pale strip of the front lies across it all, and one of the heavy balconies lies before it on the ground"""
    wall = CONC * .94; k = dict(coat=raw(wall, None, groove=.7), brick=CONC * .5, inside=raw(CONC * .36)); F = [((-21, 21), (-30, 30))]; on = mound(b, F, [(0, 2, 27, 36, 9), (-8, 14, 18, 20, 11)], spoil(mix(CONC * .78, rgb(120, 116, 112), .5), CONC * .5, 9), level=2., over=7., gap=4., rough=1.7, seed=9)
    def floor_(at, l, w, seed, *t, paint=None):
        q = jagged([(0, w), (l * .3, w * .94), (l * .55, w * .99), (l * .74, w * .8), (l * .93, w * .55), (l, w * .2)], seed, 1.3); o = np.r_[[(0, 0), (l * .99, 0)], q[::-1]] - (l / 2, w / 2); I, M = np.eye(4), put(at, turned(*t)); b.add([panel(I, o), rim(I, o, 2.2)], lambda c: ((paint or raw(CONC * .5))(c), c.lay(np.abs(c.LN[:, 2]) < .5, CONC * .72), c.lay(.6 * (np.abs(c.LN[:, 2]) < .5) * step(-1.1, -1.5, c.c), DARK)), M)
    tar = tarred(SLATE_ * .8, 7, (14, 3), SLATE_); floor_((3, -6, 7.5), 44, 50, 3, ('x', 5), ('y', 6), ('z', 4)); floor_((1, 0, 11.4), 41, 47, 5, ('x', -4), ('y', -8), ('z', 184)); floor_((-3, 7, 15.2), 36, 41, 7, ('x', 8), ('y', -11), ('z', -7), paint=tar); floor_((-6, 13, 20), 24, 25, 9, ('x', -12), ('y', 15), ('z', 22), paint=raw(CONC * .62))
    def flats(c): raw(wall, None, groove=.7)(c); v = (c.b - 13.5 * (c.b > 13.5)); pane = (np.abs((c.a / 9.4) % 1 - .5) < .36) * band(4., 11., v, .1); c.lay(pane, rgb(20, 20, 21)); c.lay(.8 * pane * (np.abs(np.abs((c.a / 9.4) % 1 - .5) - .18) < .025), wall * .7); c.lay(.5 * step(1.2, 0, np.abs(v)), DARK)
    k_ = k | dict(coat=flats); shard(b, at_wall((-22, 31), (-22, -8), 5, 0), [(0, 28), (5, 26), (9, 27), (15, 22), (19, 23.4), (25, 15), (31, 13.6), (36, 7), (39, 4)], (), **k_, seed=4, thick=2.); shard(b, at_wall((10, 31), (-22, 31), 4, 0), [(0, 5), (5, 11), (10, 14), (16, 19), (21, 22.6), (27, 26), (32, 28)], (), **k_, seed=6, thick=2.)
    shard(b, at_wall((-22, -31), (22, -31), -6, .6), [(0, 11), (6, 13.4), (13, 12), (18, 8), (26, 10), (33, 13), (40, 10), (44, 5)], (), **k_, seed=5, thick=2.); shard(b, at_wall((22, -31), (22, 20), 8, 0), [(0, 5), (7, 10), (15, 12.6), (24, 8), (33, 11), (42, 6), (51, 3)], (), **k_, seed=7, thick=2.)
    def strip(c): c.lay(c.all, TILES_ * .8, .6); blotch(c, 1.06, .84, .12, 3); joints(c, (1.9, c.b, .95), (1.9, c.a, 0), dark=.24, wide=.2)
    for a, e, t in (((-4, -40, 1.4), (1, -18, 15), 8), ((3, -14, 17), (6, 7, 20.6), -6)): M = along(a, e); M[:3, :3] = M[:3, :3] @ about('x', t); l = math.dist(a, e); b.add(solid([[(x + d, y, z) for (y, z), d in zip(((-3.6, -.9), (3.6, -.9), (3.6, .9), (-3.6, .9)), g)] for x, g in ((0, (0, 1.4, .6, 1.8)), (l, (-.4, -2, -1.2, 0)))], .2), strip, M)
    balcony(b, [put((21, -35, 1.6), turned(('x', -5), ('y', 4), ('z', 172))) @ put((-20, -24, 0))])
    beams(b, on, [(-10, -22, 4, 13, -10, 12), (12, 6, 6, 1, 26, 9), (-27, -12, 1.4, -24, 8, 1.6), (26, 2, 1.4, 24, 20, 1.6), (-6, 36, 1, 14, 38, 1)], raw(CONC * .78), (2.8, 2.6)); b.bent([(10, -18, 12), (-14, -6, 15), (14, 8, 13), (-2, 26, 14), (20, -24, 6)], 4, 6); sticks(b, on, [(16, -14, 0, 22, -20, 12), (-4, 30, 0, -9, 36, 9)], .45, IRON * .6)
    stones(b, on, F, (CONC * .74, CONC * .5, rgb(96, 98, 100)), 32, (2.2, 5.2), seed=9, small=22, spread=10.); b.casts(box(-18, 16, -24, 26), (0, 11)); b.soot = [(0, 0, 14, 30), (-20, 24, 22, 15), (16, -22, 12, 15), (-16, -28, 12, 12), (18, 18, 12, 14)]; grimy(b, 27, .5); return b
