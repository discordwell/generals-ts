# Crates that bring money, a rank or scrap, and crates that only stand about.
from things.things import *

BLUE, WHITE, LAMP = rgb(94, 142, 172), rgb(222, 228, 226), rgb(150, 34, 30)
CASE, CASE_EDGE, OLIVE, CLAY = rgb(66, 84, 82), rgb(108, 128, 124), rgb(122, 124, 52), rgb(178, 112, 92)

def stroke(u, w, a, b, r):
    """A mask: a line from a to b with round ends, r thick at its middle line."""
    a, d = V(*a), V(*b) - V(*a); t = np.clip(((u - a[0]) * d[0] + (w - a[1]) * d[1]) / (d @ d), 0, 1); return step(r + .08, r - .08, np.hypot(u - a[0] - t * d[0], w - a[1] - t * d[1]))

def aid(u, w, r):
    """What tells that help is in it, without a word and after nobody's emblem: on the left of a wall a cob of maize between its leaves in a ring, on its right an open hand in one."""
    left = u < 0; x = np.abs(u) - r - 1.15; x = np.where(left, -x, x) * 3.5 / r; y = w * 3.5 / r; ring = step(.56, .4, np.abs(np.hypot(x, y) - 3.5))
    cob = step(1.06, .94, np.hypot(x / .82, (y - .55) / 1.95)) * (1 - .55 * step(.1, .04, np.abs((y * 1.25 + .5) % 1 - .5)) * (np.abs(x) < .6))
    for s in (1, -1): t = np.hypot(x * s - .1, y - .5); cob = np.maximum(cob, step(2.5, 2.38, t) * step(1.5, 1.66, np.hypot(x * s + .35, y - .85)) * (x * s > .12) * step(.9, .75, y)); cob = np.maximum(cob, stroke(x, y, (0, -2.7), (0, -1.6), .26))
    hand = stroke(x, y, (-.45, -1.35), (.45, -1.2), 1.)
    for a, b in (((-1.05, -.8), (-1.5, 1.3)), ((-.4, -.6), (-.52, 2.1)), ((.3, -.6), (.47, 2.05)), ((.95, -.8), (1.4, 1.3)), ((1., -1.5), (2.15, -.2))): hand = np.maximum(hand, stroke(x, y, a, b, .3))
    return np.maximum(ring, np.where(left, cob, hand))

def tray(v, a, b, high, wood=TAN, seed=0, wide=1.):
    """A flat pallet with a raised rim."""
    def skin(c): boards(c, c.y, c.x, 2.1, wood * .8, seed, .14)
    def rim(c): c.lay(c.all, wood * (1 + .16 * (cloud(c.L * V(.3, 1, 1), .9, seed, 2)[:, None] - .5)))
    v.add(block(a - .4, b - .4, high * .5, .1), skin); [v.add(block(wide, b, high, .2), rim, [put((s * (a - wide) / 2, 0, 0)) for s in (1, -1)], fine=.8), v.add(block(a - 2 * wide, wide, high * .92, .2), rim, [put((0, s * (b - wide) / 2, 0)) for s in (1, -1)], fine=.8)]

def money():
    """Blue, with a white frame and two tan straps crossed over its lid, on a pallet: everybody looks for it."""
    v = Thing(size=512); v.on('BOX01'); a, b, low, top = 14.6, 18.6, 1.2, 12.1; h = top - low
    tray(v, 20.4, 23.6, 2.5)
    def panel(c):
        u, w, U, W, k = walls(c, (a / 2, b / 2, h / 2)); c.lay(c.all, BLUE); c.col = c.col * np.where(k == 2, .96 + .3 * step(.1, .9, np.maximum(np.abs(u) / U, np.abs(w) / W)) + .5 * (cloud(c.L * V(1, .6, 1), .2, 4, 2) - .5), 1 + .2 * np.sin(u * 2 * np.pi / 1.75) * step(W - 1.2, W - 1.8, np.abs(w)))[:, None]; c.lay((k < 2) * aid(u, w, 3.3), WHITE * 1.1); c.rough[:] = .55
    v.add(block(a, b, h, .1), panel, put((0, 0, low)))
    def frame(c): c.lay(c.all, WHITE * (1 - .12 * step(.5, .7, cloud(c.P, .7, 8, 2)))[:, None]); worn(c, c.all, rgb(132, 120, 104), 3, .8, .28); c.rough[:] = .6
    t = 1.35; X, Y = a / 2 - t / 2 + .22, b / 2 - t / 2 + .22
    v.add(block(t, t, h + .25, .16), frame, [put((x, y, low)) for x in (X, -X) for y in (Y, -Y)], fine=.8)
    for z in (low, top - t + .25): v.add(block(2 * X - t, t, t, .16), frame, [put((0, y, z)) for y in (Y, -Y)], fine=.8); v.add(block(t, 2 * Y - t, t, .16), frame, [put((x, 0, z)) for x in (X, -X)], fine=.8)
    def strap(c): c.lay(c.all, TAN * 1.06); c.col = c.col * (1 - .25 * band(-.12, .12, np.abs(np.where(np.ptp(c.a) > np.ptp(c.b), c.b, c.a)) - .45, .06) + .1 * (cloud(c.P, 1.1, 2, 2) - .5))[:, None]
    lid = top + .3; v.add(block(2 * X + t + .5, 1.7, .42, .12), strap, put((0, -.6, lid - .1))); v.add(block(1.7, 2 * Y + t + .5, .42, .12), strap, put((.5, 0, lid)))
    lean = lambda p, q: put(p, unit_to(V(*q) - V(*p)))
    for s in (1, -1): v.add(block(.4, 1.7, 10.4, .1), strap, lean((s * (X + t / 2 + 1.05), -.6, 2), (s * (X + t / 2 + .1), -.6, lid))); v.add(block(1.7, .4, 10.4, .1), strap, lean((.5, s * (Y + t / 2 + .9), 2), (.5, s * (Y + t / 2 + .1), lid)))
    v.round([(0, .7), (.3, .7), (.4, .45), (.4, 0)], [put((x, y, top + .2), UP) for x in (6.65, -6.65) for y in (8.7, -8.7)], lambda c: (c.lay(c.all, LAMP), c.lay(step(.5, .6, np.hypot(c.b, c.c)), rgb(70, 40, 36))), 8, .1, fine=1.)
    return v

def unit_to(d):
    """A turn that brings Z to this direction and leaves X and Y as they are as far as it goes."""
    z = unit(d); x = unit(V(1, 0, 0) - z * z[0]); return np.stack([x, np.cross(z, x), z], 1)

def salvage():
    """What a wreck leaves for the GLA: two wooden crates on a pallet, dark cases, four shells with bright heads."""
    v = Thing(size=512, bright=.93); v.on('BOX01'); box = lambda a, b, c, at, turn=0, paint=None, w=.22, **k: v.add(block(a, b, c, w), paint, put(at, turned(('z', turn))), **k)
    def planks(c): boards(c, c.a, c.b, 1.5, DARK_WOOD * .8, 5, .16)
    box(8.2, 8.6, .5, (-3.9, -2.8, .55), 0, planks, .08); [box(1, 8.4, .55, (-3.9 + x, -2.8, 0), 0, DARK_WOOD * .8, .08) for x in (-3.3, 0, 3.3)]
    box(6.3, 6.3, 4., (-4., -2.8, 1.05), 4, timber((3.15, 3.15, 2.), WOOD, PALE_WOOD, .7, 1.25)); box(4.8, 4.8, 2.9, (-4.3, -2.6, 5.05), 21, timber((2.4, 2.4, 1.45), WOOD * .96, PALE_WOOD, .55, 1.1, 2, 7))
    v.on('PMJNKCRATE1')
    def case(a, b, c, seed):
        skin = sheet_metal((a / 2, b / 2, c / 2), CASE, CASE_EDGE, .5, 0, seed)
        def paint(q): skin(q); u, w, U, W, k = walls(q, (a / 2, b / 2, c / 2)); q.lay((k < 2) * band(.1, .28, w / W, .04), CASE * .5); q.lay((k < 2) * step(.55, .4, np.abs(np.abs(u) - U * .5)) * band(-.1, .5, w / W, .05), CASE_EDGE * 1.25); q.lay((k == 2) * step(.14, .06, np.abs(u)) * .6, CASE * .5)
        return paint
    for i, (a, b, c, x, y, z, t) in enumerate(((6.4, 4.4, 2.55, -1.4, 5., 0, 2), (6.4, 4.4, 2.55, -1.3, 5., 2.55, -1), (6.3, 4.4, 2.55, -1.5, 5.1, 5.1, 3), (6.3, 4.4, 2.55, -1.3, 4.9, 7.65, 0), (5.2, 4.2, 2.5, 4.9, -4.3, 0, 12), (5.2, 4.2, 2.5, 4.6, -4.1, 2.5, 34))): box(a, b, c, (x, y, z), t, case(a, b, c, i), .24)
    shell = [(0, 1.3), (2.9, 1.3), (3.1, 1.36), (3.35, 1.36), (4.4, 1.08), (5.6, .6), (6.45, .1), (6.5, 0)]
    def metal(c): c.lay(c.all, rgb(186, 156, 104)); c.lay(step(3.25, 3.4, c.a), rgb(206, 204, 208)); c.lay(band(2.85, 3.3, c.a, .05), rgb(150, 70, 44)); c.lay(step(5.5, 5.7, c.a), rgb(120, 112, 116)); c.rough[:] = .4
    for part, x, y in (('CYLINDER01', 2.5, 2.1), ('CYLINDER02', 6.6, 2.5), ('CYLINDER03', 4.3, 5.9), ('CYLINDER04', -6.7, 4.5)): v.on(part); v.round(shell, put((x, y, .1), UP), metal, 9, .0)
    return v

def rank():
    """What lifts a unit by a rank: an olive case on a wooden and a reddish one."""
    v = Thing(); v.on('PMCRATES'); v.add(block(5.9, 5.9, 3.6, .2), timber((2.95, 2.95, 1.8), rgb(188, 142, 76), rgb(200, 156, 90), .5, 1.95, 0, 2), put((-.02, 0, 0)))
    v.add(block(2.9, 3.4, 2.9, .18), sheet_metal((1.45, 1.7, 1.45), CLAY, rgb(190, 150, 132), .32, 0, 4), put((4.5, .1, 0), turned(('z', 2))))
    def olive(c): sheet_metal((1.45, 1.45, 1.2), OLIVE, OLIVE * 1.12, .3, 0, 5)(c); u, w, U, W, k = walls(c, (1.45, 1.45, 1.2)); c.lay((k < 2) * band(.25, .42, w / W, .05), OLIVE * .5); c.lay((k < 2) * step(.28, .2, np.abs(u)) * band(0, .6, w / W, .05), rgb(162, 158, 110))
    v.add(block(2.9, 2.9, 2.4, .2), olive, put((1.75, -.1, 3.6), turned(('z', 27)))); return v

def wooden():
    v = Thing(bright=.82); v.on('PMCRATES01')
    def planks(c): boards(c, c.a, c.b, 1.5, DARK_WOOD * .8, 5, .16)
    v.add(block(8.8, 9., .45, .08), planks, put((0, 0, .5))); v.add(block(.9, 8.8, .5, .06), DARK_WOOD * .75, [put((x, 0, 0)) for x in (-3.6, 0, 3.6)])
    v.add(block(6.7, 6.7, 4., .22), timber((3.35, 3.35, 2.), WOOD, PALE_WOOD, .7, 1.3), put((0, 0, .95), turned(('z', 3)))); v.add(block(5.3, 5.3, 2.95, .22), timber((2.65, 2.65, 1.5), WOOD, PALE_WOOD, .6, 1.1, 2, 7), put((-.1, .1, 4.95), turned(('z', -14)))); return v

ALL = {'pmuncrate03': money, 'pmjnkcrate': salvage, 'pmcrates': rank, 'pmcrates01': wooden}
