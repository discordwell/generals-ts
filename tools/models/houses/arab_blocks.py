# The two narrow high houses of flats that stand side by side in the towns of the desert: four floors and a dark roof behind a pale edge, windows out of line, a brown band over the ground floor and a deep entrance.
#   cbmogdis07 (MogadishuHighrise03)   cream; two coolers with their pipes across the roof and two flat ones before them, a line with washing; gutters on the long sides
#   cbmogdis06 (MogadishuHighrise02)   bluish white; two coolers that lead into a large one, a dish; gutters on the narrow sides
from houses.arab_rubble import *

PLAN, ROOF, TOP, BAND = box(-19.7, 17, -28.8, 29.7), 65.5, 68., (18.6, 20.4)
STONE_ = rgb(112, 84, 56)
HOUSES = {
    'cbmogdis07': dict(wall=rgb(176, 163, 134), brick=rgb(150, 110, 76), roof=rgb(66, 68, 60), frame='brown', sill=rgb(104, 82, 58), cope=rgb(186, 172, 140)),
    'cbmogdis06': dict(wall=rgb(158, 160, 164), brick=rgb(142, 112, 90), roof=rgb(54, 58, 56), frame='grey', sill=rgb(92, 84, 78), cope=rgb(184, 184, 180)),
}
BIG, SMALL = (5.2, 8.8), (3.7, 5.2)
# Along each side: where (x or y), which size, and from what height
NARROW = [(-12.2, SMALL, 57), (-1.8, BIG, 53.4), (-12.2, SMALL, 41), (-1.8, BIG, 37.4), (-12.4, BIG, 21.8), (-1.6, BIG, 21.8), (8.4, BIG, 21.8), (9.4, BIG, 4)]
WIDE_ = [(-20.5, BIG, 53.4), (7.6, BIG, 53.4), (20.5, SMALL, 57), (-20.5, BIG, 37.4), (7.6, BIG, 37.4), (20.5, SMALL, 41), (-20.2, BIG, 21.8), (-5.4, BIG, 21.8), (6, BIG, 21.8), (19.4, BIG, 21.8), (-20.8, BIG, 4), (7.6, BIG, 4), (20.5, SMALL, 7)]
DARK_ONES = {(0, 0), (0, 2), (0, 5), (1, 1), (1, 3), (1, 8), (1, 11), (2, 1), (2, 4), (2, 7), (3, 0), (3, 4), (3, 6), (3, 10)}
# The boards that soldiers nail over them, as the words of `boarded` say; on both narrow sides and on both wide ones alike, as in the original
NARROW_BOARDS = 'level', 'crossed', '', 'crossed', 'grid', 'one', 'two', 'crossed'
WIDE_BOARDS = 'crossed', 'crossed', 'level', 'crossed', '', 'level', 'two', 'crossed', 'grid', 'one', 'crossed', 'grid', ''
def along_(side, x): return (x + 19.7, x + 28.8, 17 - x, 29.7 - x)[side]

STATES = {
    'whole': dict(top=TOP),
    'damaged': dict(top=TOP, hurt=[(17, -28.8, 12, 50), (-19.7, 12, 7, 57), (8, 29.7, 6, 60)], holes=[ragged(0, 8, (8.5, 7), 4, 12), ragged(-9, -15, (4, 4.4), 7, 9)], scars=[(17, 10, 32, 6), (-6, -28.8, 33, 5.5), (-19.7, -14, 27, 6), (-4, 29.7, 46, 6)],
                    soot=[(0, 8, 66, 17), (13, -24, 60, 16), (-9, -15, 66, 10), (17, 10, 34, 13), (-6, -29, 36, 12), (-19.7, -12, 30, 13), (-19.7, 12, 60, 12), (-4, 30, 49, 13), (8, 30, 62, 9), (10, 22, 66, 9)], strewn=[(19, -31, (9, 7), 3.4, 18), (-23, 12, (4, 7), 2, 10), (8, 33, (7, 3.6), 1.8, 9)]),
    'ruin': dict(top=49.5, roof=46.8, hurt=[(17, 9, 8, 33)], holes=[ragged(-2, 7, (7.4, 5.6), 4, 12)], scars=[(17, -16, 31, 6), (-12, -28.8, 33, 4.4), (-19.7, 8, 28, 6), (4, 29.7, 30, 6)],
                 soot=[(-2, 7, 47, 19), (13, -24, 42, 15), (17, 8, 38, 15), (-19.7, 4, 32, 15), (-12, -29, 35, 12), (17, -16, 34, 12), (4, 30, 34, 13), (-14, 22, 47, 11)], strewn=[(-3, -33.5, (17, 6), 5, 22), (22.5, -2, (6, 16), 4.2, 20), (-24, 2, (5, 9), 2.8, 12), (19, -31, (8, 6), 3, 12)]),
}
# It kneels: the ground floor is crushed at the front, and all above it leans over it, its roof still on. How far the band over the ground floor and the edge of the roof have come down, from the front to the back
BELT_, EDGE_ = table((-19.7, 17), (-28.8, -12, 8, 29.7), (-9.5, -11.5), (-6.5, -8.5), (-3, -5.5), (-.8, -4)), table((-19.7, 0, 17), (-28.8, -12, 8, 29.7), (-15, -17.5, -17), (-12, -15, -14.5), (-6.5, -9.5, -11.5), (-2.5, -4.5, -8.5))
def kneel(b, mirrored):
    def f(x, y, z): q = -x - 2.7 if mirrored else x; h = max(z, 0); low, top = BELT_(q, y), EDGE_(q, y); return (-1 if mirrored else 1) * (1.2 * min(h / 18.6, 1) - 3.2 * max(h - 18.6, 0) / 31), -2.6 * min(h / 49.5, 1) + 1.2 * (0 < h < 19), low * h / 18.6 if h < 18.6 else low + (top - low) * (h - 18.6) / 31.
    gives(b, (-19.7, -7, 6, 17), (-28.8, -12, 8, 29.7), (0, 9, 18.6, 20.4, 35, 49.5), f, .45, 5 + mirrored)
GONE = {'whole': (), 'damaged': ('DAMAGE BITS03',), 'ruin': ('DAMAGE BITS03', 'BOX01'), 'rubble': ('DAMAGE BITS03', 'XDAMAGE BITS03', 'BOX01', 'MESH01', 'TRANS')}

def body(b, L, H):
    top, hurt, bare = H['top'], H.get('hurt', []), not b.hurt; Z = (-2, top - .8); holes, how, kinds = [], [], ('plain', 'blind', 'plain', 'up')
    for side in range(4):
        for n, (x, (w, h), low) in enumerate(NARROW if side % 2 == 0 else WIDE_):
            on = (side, n) not in DARK_ONES; how.append((NARROW_BOARDS, WIDE_BOARDS)[side % 2][n]); holes.append(opening(side, along_(side, x), w, low, low + h, deep=.9, frame=0., fill=sash(w, h, kinds[(n + side) % 4], on, L['frame']) if bare else dark(w, h, on and b.state == 'damaged' and n % 2 == 0)))
    doors = [opening(s, along_(s, -9.5), 14.4, .1, 15.4, deep=2.2, frame=0., fill=entry(14.4, 15.3)) for s in (0, 2)]; b.held and boarded(b, PLAN, Z, holes + doors, hurt, how=how + ['door'] * 2); holes = left(PLAN, Z, holes, hurt); doors = spared(b, PLAN, Z, doors, hurt); coat = plastered(L['wall'], top - 1, 4, .35, L['brick'], 1.2, 17, .26, .25)
    roof = H.get('roof', ROOF); inner, MID = ROOF if bare else 38 if top > ROOF else 33, 19.5
    for z, low, which in (((-2, MID), MID - .3, lambda q: q.low < MID), ((MID, Z[1]), inner, lambda q: q.low > MID)):          # in two parts, whose seam the band hides: so they find room in a small picture
        b.walls(PLAN, z, 1.3, [q for q in holes + doors if which(q)], hurt, low=min(low, z[1] - .2), w=.5, paint=torn(coat, hurt, z[1] + .1 if z[1] == MID else top, L['brick'], H['scars']) if b.hurt else coat, inside=within(plastered(L['wall'] * .7, bare=.4, brick=L['brick']), roof), seed=2, sharp=1.6)
    sills(b, PLAN, Z, holes, 0, L['sill'], .6, .9, .9); belt_(b, PLAN, BAND, 1.2, hurt, aged(STONE_)); b.casts(shrink(PLAN, .8), (0, min(top, 66))); return Z
def over(b, L, H):
    """What stands on the roof"""
    k = -1 if b.hurt else 1; z = H.get('roof', ROOF); pipe_ = lambda *p: b.pipe(p, .6, PALE_SHEET, 6, False); cooler = functools.partial(globals()['cooler'], paint=PALE_SHEET, fan=.56)
    if L is HOUSES['cbmogdis07']:
        cooler(b, (-8.6, 17, z)); b.hurt or cooler(b, (-8.6, 5.6, z))
        for y in (17, 5.6) if not b.hurt else (17,): pipe_((-5.8, y, z + 4), (-1, y, z + 4), (2.5, y, z + .9), (15.6, y, z + .9))
        cooler(b, (7.4, -19, z), (6.6, 6.6, 2.9), 90); b.hurt or cooler(b, (-10.2, -19, z), (6.6, 6.6, 2.9))
    else:
        for x in (-6.4, 4.2): (b.hurt and x < 0) or (cooler(b, (x, 17.2, z), (5.4, 6, 5.2), 90), pipe_((x, 14, z + 4), (x, 9, z + 4), (x, 5.5, z + .9), (x, -6, z + .9), (x, -6.5, z + 1.6)))
        cooler(b, (-1, -14.2, z), (15, 15, 3.4)) if not b.hurt else cooler(b, (3, -18, z), (11, 11, 3.4), 24); b.hurt or (b.rod((12.4, 24, z), (12.4, 24, z + 3.2), .3, IRON), b.dish((12.4, 24, z + 3.4), 2.1, -60, 38, .28, rgb(190, 188, 178), IRON * 1.5, 14, False))
def make(house, state='whole'):
    form, state = state, plain_(state); L, H = HOUSES[house], STATES.get(state); b = House(house, plastered(L['wall'], brick=L['brick']), state, GONE[state]); b.held = form != state; b.replaces = names(house, form)
    if state == 'rubble': return fallen(b, L, house)
    b.soot = H.get('soot', []); hurt = H.get('hurt', []); Z = body(b, L, H); tar = tarred(L['roof'], 6, (11.5, 1), L['roof'] * 1.35, .40); strewn(b, H.get('strewn', []), L['wall'] * .72)
    roof, top = H.get('roof', ROOF), H['top']; roof_of(b, PLAN, roof, top, 1.5, hurt, H.get('holes', []), tar, L['cope'])
    over(b, L, H)
    for s, at, to in ((1, .5, 13.4), (3, -.5, 13.4)) if house == 'cbmogdis07' else ((0, 14, 4.7), (2, 14, 4.7)): q = along_(s, at); b.hurt and s in (0, 3) or spout(b, PLAN, Z, s, q, top - 1.5, to=along_(s, -11.5 if house == 'cbmogdis07' else 4.7), colour=ZINC * (1.02 if house == 'cbmogdis07' else .85))
    if not b.hurt: boxes_(b, [spot(PLAN, Z, s, along_(s, x), h) for s, x, h in (((0, -1.8, 37.2), (1, 7.6, 53.2), (1, 6, 21.6), (3, 7.6, 37.2), (2, -1.8, 53.2)) if house == 'cbmogdis07' else ((0, -12.4, 21.6), (1, 7.6, 53.2), (1, -20.2, 21.6), (3, -20.5, 37.2), (2, 8.4, 21.6)))])
    else: b.add([panel(put((0, 0, 38 if state == 'damaged' else 33)), shrink(PLAN, 1.3))], lambda c: (c.lay(c.all, rgb(30, 26, 21)), blotch(c, 1.3, .7, .15, 4), np.subtract(c.lies, 1, out=c.lies)), fine=.5)
    if b.hurt: grimy(b, H['top'], .62 if state == 'ruin' else .55)
    if state == 'ruin': kneel(b, house == 'cbmogdis06')
    return b
def fallen(b, L, house):
    """The ground floor still stands round all that was above it, its walls burnt and pushed outwards, broken where the windows of the next floor began"""
    other = house == 'cbmogdis06'; wall, brick = L['wall'], L['brick']; coat_ = plastered(wall * .9, None, 4, .9, brick, 1.2, 15, .25, .25); stone = aged(STONE_)
    def coat(c): coat_(c); held = c.col.copy(); stone(c); m = band(18.6, 20.4, c.b, .12)[:, None]; c.col = held * (1 - m) + c.col * m
    k = dict(coat=coat, brick=brick, inside=plastered(wall * .52, None, 9, .9, brick, 1.1, 14, .3, .2)); tar = tarred(L['roof'], 6, (11.5, 1), L['roof'] * 1.35, .36); edge = lambda c: (aged(L['cope'])(c), np.multiply(c.col, (.78 + .3 * cloud(c.P, .2, 7, 2))[:, None], out=c.col)); F = [((-19, 16), (-28, 29))]; s = -1 if other else 1
    on = mound(b, F, [(2 * s, 4, 30, 36, 12.4), (-4 * s, -14, 22, 18, 9.5)], spoil(mix(wall, rgb(168, 132, 92), .55), brick, 5 + other), level=2.5, over=7., gap=4., rough=1.7, seed=5 + other); big, small, door = (lambda q: pane_of(*q, dark(*q), frame=.5)), pane_of(*SMALL, dark(*SMALL), frame=.5), hole_of(14.4, 15.3)
    notch = lambda *q: [p for a, w, low, high in q for p in ((a, high), (a + .4, low), (a + w - .4, low), (a + w, high))]          # the broken top: between two windows of the next floor it still stands a little higher
    shard(b, at_wall((-19.7, -28.8), (17, -28.8), -4, .6 * s), [(0, 20), (4, 22.4), (8, 21), (13, 17.4), (18, 18.6), (23, 21.6), (27, 21), (31, 24.6), (36.7, 25)], [(10.2, 0, door), (29.1, 4, big(BIG))], **k, seed=3 + other); shard(b, at_wall((17, 29.7), (-19.7, 29.7), 4, 0), [(0, 25), (5, 26.6), (9, 24.6), *notch((11.4, 5.4, 21.4, 23.4)), (19, 19), (24, 16.6), (28, 19), (32, 23.6), (36.7, 26.4)], [(26.5, 0, door), (7.6, 4, big(BIG))], **k, seed=7 + other)
    shard(b, at_wall((17, -28.8), (17, 29.7), 5, -.5), [(0, 25), (5, 23), (11, 21), (17, 22), (21, 15), (27, 11), (32, 13), (35, 19), (44, 22), (51, 24), (58.5, 26)], [(8, 4, big(BIG)), (49.3, 7, small)], **k, seed=4 + other); shard(b, at_wall((-19.7, 29.7), (-19.7, -28.8), 5, .5), [(0, 23), *notch((7.6, 5.4, 21.4, 25)), (18, 23), (25, 19), (30, 9), (36, 7), (41, 14), (45, 20), (52, 21), (58.5, 20.4)], [(50.5, 4, big(BIG)), (22.1, 4, big(BIG)), (9.2, 7, small)], **k, seed=5 + other)
    slabs(b, on, [(-5 * s, 12, 24, 19, 20 * s, 9, 13 * s, 1.8, 3), (6 * s, -10, 20, 15, -35 * s, 12, -10 * s, 1.8, 5), (7 * s, 20, 15, 12, 60, -12, 9, 1.6, 7)], tar, brick * .7); beams(b, on, [(-15, -19, 1, 4, -6, 2.4), (-2, 26, 1.4, 12, 8, 3), (12, -26, 1, 15, -4, 2), (-24, 8, 1.4, -27, -8, 1.6)], edge, (2.6, 3.)); at = lambda x, y, *t: put((x, y, on(x, y) + 1.4), turned(*t))
    cooler(b, (0, 0, 0), paint=PALE_SHEET * .7, lean=at(-7 * s, 14, ('x', 14), ('y', 9), ('z', 50))); cooler(b, (0, 0, 0), (6.6, 6.6, 2.9), paint=PALE_SHEET * .7, lean=at(6 * s, -12, ('x', -18), ('z', 70))); pale = PALE_SHEET * .75; b.pipe([(-10 * s, -2, on(-10 * s, -2) + 1.4), (4 * s, 1, on(4 * s, 1) + 2), (12 * s, -3, on(12 * s, -3) + 3)], .6, pale, 6, False)
    sticks(b, on, [(-12, -8, -1, -6, 3, 9), (4, -2, -1, 12, 8, 9), (-4, 20, -1, -9, 26, 11), (8, 14, -1, 13, 24, 8), (0, -22, -1, 6, -30, 8)]); stones(b, on, F, (wall * .8, brick * .7, wall * .55), 30, (2.2, 5), seed=6 + other, small=18, spread=9.); b.casts(box(-15, 12, -24, 25), (0, 7))
    b.soot = [(0, 0, 12, 30), (-18, 20, 18, 15), (16, -24, 20, 15), (-17, -24, 20, 12), (12, 30, 20, 13), (-2, -30, 18, 11)]; grimy(b, 24, .6); return b
