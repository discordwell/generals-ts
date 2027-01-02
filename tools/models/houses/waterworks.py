# The water works: three white tanks in a row, before them two long halls of brick, a tall brick stack on the nearer one, pipes on trestles between all of them.
from houses.works_parts import *

BRICK, MOSS, SLATE = rgb(182, 124, 80), rgb(104, 106, 92), rgb(64, 66, 66)
NEAR, FAR = (-16, 18, -65, 71), (52, 86, -65, 71)
TANKS = [(-66.5, 57), (-66.5, 4), (-66.5, -48.5)]
BURNS = {'whole': [], 'damaged': [(-56, 0, 44, 18), (-60, -58, 30, 16), (4, -30, 25, 17), (68, 46, 25, 17), (70, -36, 27, 13), (2, 58, 25, 12), (-8, -60, 16, 13), (86, -34, 16, 12), (0, 30, 112, 10), (30, 2, 0, 12)],
         'ruin': [(-60, 50, 24, 22), (-60, -50, 10, 20), (-54, 8, 40, 18), (2, -34, 20, 22), (4, 56, 22, 16), (68, 30, 22, 22), (70, -40, 24, 18), (0, 30, 76, 14), (34, 0, 0, 18), (-30, 0, 0, 16), (12, -66, 10, 12)],
         'rubble': [(-62, 52, 6, 20), (-64, 2, 6, 18), (-62, -50, 4, 20), (2, -36, 4, 22), (0, 40, 4, 22), (68, 24, 4, 22), (70, -40, 4, 22), (34, -6, 0, 16), (-30, 4, 0, 16)]}

def make(state):
    b = Works(masonry(BRICK), state, 1024, BURNS[state], keep=FORTS); b.grime = 1.35; b.look |= dict(dusty=.3); breaks(2.6, 6, BRICK * 1.05); hurt, ruin = b.hurt, b.ruin; wall, coping, roof, inside, block = masonry(BRICK, 1.7, 3.6, 24), masonry(MOSS, 9, 12, seed=8), felt(SLATE, 6, 11, 'x', .3, bare_=.08), masonry(BRICK * .5, 1.7, 3.6), masonry(rgb(118, 116, 104), 3.4, 7)
    brick = brick_stack(rgb(158, 104, 68), 86); small = brick_stack(rgb(158, 104, 68), 34); roll = sheet_metal(rgb(98, 100, 96), .4)
    if b.down:
        hall_rubble(b, NEAR, wall, inside, roof, BRICK, (3, 12), 2, [(18, 10, 8), (-2, -65, 7)], 4, 9); hall_rubble(b, FAR, wall, inside, roof, BRICK, (3, 12), 5, [(52, -20, 8), (86, 40, 8)], 4, 9)
        [torn(b, x, y, 0, 36, 21, left, seed=s, lid=True) for (x, y), left, s in zip(TANKS, (.24, .30, .16), (4, 9, 6))]; b.box((-10, 10), (15, 45), (0, 9), block, w=.5, top=.6); stack_(b, 0, 30, 8, 86, 6.2, 4, brick, cut=13, seed=5); felled(b, (4, 18, 10), (12, -28, 6), 6, 5, brick); felled(b, (24, -36, 4.6), (34, -62, 4.2), 4.8, 4.2, brick, seed=4)
        rack(b, (18, 46), (50, 50), 3.2, 11, 3, 1.2, bend=2.4, seed=3); rack(b, (-44, -50), (-17, -46), 3.4, 9, 3, 1.1, bend=2.4, seed=5); rack(b, (-90, -60), (-92, 30), 3, 6, 3, 1.3, bend=2, seed=7); [b.rod(p, q, .6, IRONRED * .7, 4) for p, q in (((-40, 20, 0), (-24, 34, 9)), ((26, -50, 0), (44, -40, 10)), ((-90, 40, 0), (-86, 62, 16)))]; heaps(b, BRICK, ((24, 12, 0), (8, 12), 4, 12), ((46, -20, 0), (8, 11), 3.6, 10), ((-26, -12, 0), (7, 9), 2.6, 8)); return b
    near_bites = [] if not hurt else [(-16, -36, 9, 15)] if not ruin else [(-16, -40, 15, 8), (18, 2, 13, 7), (6, -65, 9, 12)]; far_bites = [] if not hurt else [(86, 30, 8, 14)] if not ruin else [(86, 24, 16, 7), (52, -38, 12, 9), (74, -65, 9, 11)]
    long_hall(b, NEAR, 25.6, (9, 2), wall, coping, roof, inside, doors=[(0, 17.5, 15, 13.5, 'roller')], bites=near_bites, holes=[] if not hurt else [(4, -32, (8, 7))] if not ruin else [(3, -28, (9, 8)), (2, 60, (8, 6))], sink=(lambda x, y: 9 * np.exp(-((y + 34) / 26) ** 2) + 4 * np.exp(-((y - 58) / 14) ** 2)) if ruin else None, every=2, lit=0)
    long_hall(b, FAR, 25.6, (9, 2), wall, coping, roof, inside, doors=[(1, 122, 15, 13.5, 'roller')], bites=far_bites, holes=[] if not hurt else [(60, 48, (6, 8))] if not ruin else [(66, 46, (9, 8)), (70, -44, (8, 7))], sink=(lambda x, y: 10 * np.exp(-((y - 26) / 30) ** 2) + 5 * np.exp(-((y + 46) / 16) ** 2)) if ruin else None, seed=2, every=2, lit=0)
    # On the further roof a long lantern with its vents; on the nearer one the stacks on their block
    if not ruin: b.box((63, 76), (-31, 37), (23.6, 29.4), sheet_metal(rgb(100, 102, 94), .3, seams=-5.6), w=.5); b.box((63.9, 75.1), (-30, 36), (29, 29.9), felt(SLATE * 1.05, 4), w=.3); cowls(b, [(69.5, y, 29.6) for y in (28.5, 18, -22)], .95, 7.6, sheet_metal(rgb(96, 84, 72), .7))
    b.box((-10, 10), (14, 46), (23.6, 38.2 if not ruin else 35), block, w=.5, top=.5); stack_(b, 0, 30, 37.6 if not ruin else 34, 84.6, 6.2, 4, brick, cols=16, cut=None if not ruin else 40, seed=5)
    for x, k in ((-8, 0), (9, 1)): stack_(b, x, -52.5, 23.6, 35, 3.2, 2.3, small, 10, .4, None if not (ruin or hurt and k) else 14 + 9 * k, seed=x) if not (ruin and k == 0) else None
    # The tanks, a walk from one to the next, and the pipes
    if ruin: [torn(b, *TANKS[i], 0, 50, 21, left, seed=4 + i) for i, left in ((0, .42), (2, .2))]
    cisterns(b, [(x, y, t, *([dent] if hurt else [])) for i, ((x, y), t, dent) in enumerate(zip(TANKS, (200, 80, 310), (0, 3.4 if not ruin else 4.5, 0))) if not ruin or i == 1], 0, 49.6, 21, 1.7)
    if not ruin: grate(b, (-66.5, -14), (-66.5, -31), 6, 49.4); grate(b, (-66.5, 22), (-66.5, 39), 6, 49.4) if not hurt else None
    sag = lambda k: dict(bend=0 if not ruin else k); dark = (rgb(96, 92, 90), rgb(78, 72, 70), rgb(112, 86, 66), rgb(84, 86, 92))
    rack(b, (-46, 30), (-16.5, 30), 17, 22, 7, 1.55, 11, dark, **sag(10)); ruin or rack(b, (-46, 31), (-10.5, 31), 29.4, 18, 5, 1.6, 15, dark, ground=18); rack(b, (18.5, 46.5), (51.5, 46.5), 15.5, 13, 5, 1.45, 11, dark, top=1 if not ruin else None); rack(b, (-46, -48.5), (-16.5, -48.5), 12.5, 12, 5, 1.45, 10, dark, top=1 if not ruin else None, **sag(8)); rack(b, (18.5, -48.5), (51.5, -48.5), 12.5, 12, 5, 1.45, 11, dark, **sag(9))
    rack(b, (-91.5, -63), (-91.5, 69), 24, 6.4, 3, 1.7, 18, dark, **sag(15)); rack(b, (-91.5, -60), (-91.5, 66), 13, 6, 3, 1.5, 130, dark)
    if not hurt: [b.tube([(-90, y, 13), (-87, y, 13)], 1.3, around_tube(PIPES[0]), 7) for _, y in TANKS]; [b.round([(0, 1.9), (.7, 1.9)], put((19 + 32 * k, y, z), np.eye(3)), IRON, 8, w=.1) for k in (0, 1) for y, z in ((44, 15.5), (-46, 12.5))]
    for x, y, w, d in ((87.2, -12, 1.4, 20), (87.2, -43, 1.4, 20)) if not ruin else (): b.box((x - w, x + w * .4), (y - d / 2, y + d / 2), (7.5, 17.4), lambda c: (roll(c), np.multiply(c.col, (.7 + .4 * ridges(c.z, 1.6) * (np.abs(c.N[:, 0]) > .5) + .3 * (np.abs(c.N[:, 0]) < .5))[:, None], out=c.col)), w=.25)
    b.box((-7.5, 10.5), (-68.5, -64.6), (14, 15.4), roll, w=.2); b.box((85.6, 89), (48, 66), (14, 15.4), roll, w=.2)
    if ruin: felled(b, (-2, 44, 30), (22, 8, 24), 4.9, 4.4, brick); felled(b, (30, -2, 4.4), (44, -28, 4.1), 4.4, 4, brick, seed=4)
    if hurt: heaps(b, BRICK, ((-20, -36, 0), (5, 9), 2.6, 10), ((90, 30, 0), (5, 8), 2.4, 9), *([((-22, -38, 0), (8, 16), 5, 16), ((24, 2, 0), (8, 14), 5, 16), ((91, 24, 0), (7, 16), 5, 14), ((47, -38, 0), (6, 12), 3.6, 10), ((36, -14, 0), (10, 8), 3, 12), ((-42, 46, 0), (8, 9), 3, 8)] if ruin else []))
    return b

KINDS = kinds(cbh2oplnt=make)
