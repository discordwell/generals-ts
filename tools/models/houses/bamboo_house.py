# The farm house of the rice fields (cbnfarmhse): a high house of bamboo and woven mats, its upper floor a little wider than the lower one; a steep roof of poles whose back runs on, flatter, far down; on each side a window below a mat that is propped open.
from houses.village_parts import *

Y = -.7                                                                  # its middle, a little to the right
x0, x1, y0, y1 = -27, 11, Y - 11, Y + 11; X0, X1, Y0, Y1 = -28, 12.2, Y - 12, Y + 12       # the lower floor, the upper one
BELT, EAVE, TOP, AT = 12.3, 27., 39.9, 12.                               # heights: of the upper floor, of the eaves, of the ridge; and how far behind the front its windows are
FRONT, BACK = [(14.2, Y - 13.9, EAVE - .4), (14.2, Y + 13.9, EAVE - .4), (.3, Y + 8.3, TOP), (.3, Y - 8.3, TOP)], [(-13.9, Y + 13.9, EAVE - .1), (-13.9, Y - 13.9, EAVE - .1), (-.1, Y - 8.3, TOP), (-.1, Y + 8.3, TOP)]
LEFT, RIGHT = [(14.2, Y + 13.9, EAVE - .4), (-13.9, Y + 13.9, EAVE - .1), (.1, Y + 8.5, TOP)], [(-13.9, Y - 13.9, EAVE - .1), (14.2, Y - 13.9, EAVE - .4), (.1, Y - 8.5, TOP)]
LONG = [(-29.6, Y + 13.2, 17.3), (-29.6, Y - 13.2, 17.3), (-13.5, Y - 13.2, EAVE + .3), (-13.5, Y + 13.2, EAVE + .3)]
WICKER, CANE = rgb(182, 166, 144), rgb(190, 166, 134)
def slats(c):
    """Rough rails across a dark wall, below the window at the back"""
    f = c.b / 1.55 + .12 * np.sin(c.a * .6); i = np.floor(f); f = f - i; c.lay(c.all, rgb(44, 32, 26), .95); c.lay(step(.34, .24, np.abs(f - .5)) * 1., CANE * (.72 + .4 * chance(i, seed=4))[:, None] * (.8 + .4 * cloud(c.P, .8, 3, 2))[:, None]); c.bare = c.all * .5
FLOOR = dict(front=zones((-9, staves(CANE * .86, 1.35)), (9.2, woven(WICKER, 4, much=.12))), side=zones((-9, woven(WICKER * .84, 5, pale=rgb(178, 172, 172), much=.42)), (9.2, woven(WICKER, 6, much=.10))), back=zones((-9, slats), (7.6, woven(WICKER * .9, 7, much=.12))))
ABOVE = zones((0, staves(CANE * .86, 1.35, 5)), (17.2, woven(WICKER * 1.12, 8, pale=rgb(214, 206, 200), much=.36)), ground=False)
SIDES = zones((0, woven(WICKER * .96, 9, much=.10)), ground=False)
# Where it is hit. roof: holes (x, y, z, radius); walls: of each side of the upper floor (way along it, height, radius); fires: soot (x, y, z, radius), where it is once all has come down; sunk: how far the roof has come down, (x, y, how far); twist: of its height so much it leans ahead and to the left, and how far the edge of its upper floor has given way
WOUNDS = dict(whole={}, damaged=dict(roof=[], fires=[(6.5, -9, 32, 8.5), (-15, 9, 22, 7.5), (-25, -12, 17, 5), (12.5, 6, 14, 6), (-20, -12, 6, 6), (-6, 11, 7, 6)], sunk=[(.3, Y - 8.1, .3), (.3, Y + 7.9, 5.2), (14.3, Y - 14, 3.), (14.3, Y + 14, .6), (-12.5, Y - 14, 3.6), (-12.5, Y + 14, 4.4), (-30, Y + 13, 2.), (-30, Y - 13, 0)], twist=(-.03, .05, 1.)),
              ruin=dict(roof=[(-13, 8.3, 27.2, 3.4), (9.1, -7.5, 31.5, 2.8), (-27, .7, 18.9, 2.6)], walls=dict(front=[(5, 26, 5.5)], left=[(27, 23, 6)], back=[(18, 18, 5)]), fires=[(-13.5, 8, 23, 10.5), (9, -7.5, 25, 8.5), (-27, 1, 15, 7), (2, 13, 17, 8), (-12, -13, 14, 8), (12, 4, 8, 7)],
                        sunk=[(16, -16, 7), (16, 0, 4.8), (16, 15, 2), (-31, 15, 2.6), (-31, 0, 3.2), (-31, -16, 2.6), (-14, -16, 6), (-13.5, 15, 4.6), (9, -8, 7.8), (8, 8, 4), (4, -3, 7), (4, 5, 5.5), (0, -9.5, 3), (0, -4, 5.4), (0, 1, 8), (0, 8.2, 6.4), (-8, -8, 6.6), (-8, 1, 5.8), (-8, 8, 6), (-13.5, 0, 5.4), (-13.5, 8.2, 6), (-20, -8, 5.5), (-20, 4, 5), (-26.6, .7, 4.8)], twist=(-.02, .03, .5)))

@seasons
def make(state):
    told, state = state, plain(state); w = WOUNDS.get(state); b = House('cbnfarmhse', told, cane(), 'CBNFARMHSE,CBNFARMHSE_N,CBNFARMHSE_S,FARM HOUSE,FARM HOUSE ROOF,INSIDE WALLS,PLANE01,DAMAGE BITS03', 'SNDBG_D03,SNDBG_D1', (FALLEN if w is None else w).get('fires', ()), 768, brown=.5); b.ledges, b.frost = (BELT + .4, 17.4, 9.5), (3.3, .84); b.fires += [(-20.9, Y, 22.6, 3.9)] * b.held; b.cuts = 8. * (state == 'ruin')
    if state == 'rubble': return fallen(b)
    hit, hurt = w.get('walls', {}), state != 'whole'; inner = dict(inside=COAL) if hit else {}
    begun = b.now()
    # Lower floor, with the door at the left of who stands in it, and one behind
    door = lambda at, tone: (at, -.5, 5.4, 10.4, dark if state == 'ruin' else planked(rgb(70, 42, 34) * tone, 1.1), .5); frame = cane(PALE * .95); b.wall((x1, y0), (x1, y1), BELT, openings=[door(17., 1.)], paint=FLOOR['front'], trim=frame); b.wall((x1, y1), (x0, y1), BELT, paint=FLOOR['side']); b.wall((x0, y1), (x0, y0), BELT, openings=[(9.6, 6.4, 5.6, 5., dark if state == 'ruin' else lambda c, u, v: lamp(c, u, v, 5.6, 5.), .9), door(18., .9)], paint=FLOOR['back'], trim=frame); b.wall((x0, y0), (x1, y0), BELT, paint=FLOOR['side'])
    # Upper floor, which goes down with the long slope behind
    peep = lambda at: [(at, 15., 1.5)] * b.held; L = X1 - X0; glow = lambda c, u, v: lamp(c, u, v, 8., 7., .75); b.wall((X1, Y0), (X1, Y1), EAVE, BELT, paint=ABOVE, bites=hit.get('front', ()), **inner); b.wall((X0, Y1), (X0, Y0), 18.3, BELT, paint=ABOVE, bites=hit.get('back', ()), **inner)
    b.wall((X1, Y1), (X0, Y1), [(0, EAVE), (L - 14, EAVE), (L, 18.2)], BELT, [(AT, 19.2, 8., 7., glow, .9)], SIDES, hit.get('left', ()), peeps=peep(21), **inner); b.wall((X0, Y0), (X1, Y0), [(0, 18.2), (14, EAVE), (L, EAVE)], BELT, [(L - AT, 19.2, 8., 7., glow, .9)], SIDES, hit.get('right', ()), peeps=peep(L - 21), **inner); b.floor(box(X0, X1, Y0, Y1), BELT, COAL, fine=.3)
    # Posts, and the poles that tie them
    wood = cane(PALE * .86); b.poles([((x + s * .1, y + t * .1, -2.5), (x + s * .1, y + t * .1, BELT)) for x, s in ((x0, -1), (x1, 1)) for y, t in ((y0, -1), (y1, 1))] + [((x, y + t * .2, -2.5), (x, y + t * .2, BELT)) for x in (-9.5, -7.6) for y, t in ((y0, -1), (y1, 1))] + [((x1 + .2, Y + 2.4, -2.5), (x1 + .2, Y + 2.4, BELT))], .6, wood)
    b.poles([((X1, y, BELT - .4), (X1, y, EAVE)) for y in (Y0, Y1)], .6, wood); b.poles([((X0, y, BELT - .4), (X0, y, 18)) for y in (Y0, Y1)], .6, wood)
    for z, lift in ((BELT + .1, 0), (17., .1)): b.poles([((X1 + .2 + lift, Y0 - .8, z), (X1 + .2 + lift, Y1 + .8, z)), ((X0 - .2 - lift, Y1 + .8, z), (X0 - .2 - lift, Y0 - .8, z))], .5, wood); b.poles([((X0 - .6, y, z + .15), (X1 + .8, y, z + .15)) for y in (Y0 - .25 - lift, Y1 + .25 + lift)], .5, wood)
    b.poles([((x0 - .5, y, z), (x1 + .5, y, z)) for y in (y0 - .2, y1 + .2) for z in (9.1, 1.)], .42, wood); b.poles([((x1 + .3, y0 - .4, z), (x1 + .3, Y + 3, z)) for z in (9.2, 1.)], .42, wood)
    # The roof: poles from ridge to eave, paler ones across them. Where it is hit it comes down along the ridge
    since = b.now(); holes = list(w.get('roof', ())); more = state == 'ruin'; slit = [(-20.9 - s * .857, Y, 22.6 - s * .515, r) for s, r in ((-2.6, 1.55), (-1.3, 2.25), (0, 2.55), (1.3, 2.251), (2.6, 1.551))] if b.held else []          # soldiers have cut a loophole into the long slope behind
    bands = {3: [(0, 1.5), (6.6, .9)], 4: [(0, 1.5), (6.6, .9)], 5: [(0, 1.5), (17.4, 1.3)]}; burnt = dict(damaged=.78, ruin=.62).get(state, 1.); poles = lambda w_, r, seed: canes(w_, r, seed, tuple(burnt * (.86 if seed < 3 else 1.) * q for q in (rgb(214, 188, 152), rgb(236, 218, 190), rgb(194, 162, 126), rgb(226, 202, 168))), snow=.75, bare=b.winter)
    b.slits = slit
    for q, seed in ((FRONT, 1), (BACK, 2), (LEFT, 3), (RIGHT, 4), (LONG, 5)): b.roof_field(q, holes + slit * (seed == 5), not b.held, (5, 3) if more else (2, 2) if hurt else (1, 1), bands=bands.get(seed, [(0, 1.5), (7.4, 1.)]), pitch=1.12, seed=seed, eave=.9 if q is not BACK else .1, paint=poles, rows=3 if more else 2)
    free = lambda a, e: cut(a, e, holes, long=4.5 if hurt else None); rail = under_snow(cane(PALE * .9)) if b.winter else cane(PALE * 1.02 * burnt)
    b.poles([p for q, ts in ((FRONT, (.1, .42)), (BACK, (.42,)), (LEFT, (.12, .46)), (RIGHT, (.12, .46)), (LONG, (.07, .93))) for t in ts for p in free(*on(q, t, .75))], .4, rail, 4 if more else 6); b.poles([p for q in (FRONT, BACK) for i, j in ((0, -1), (1, -2)) for p in free(q[i], V(*q[j]) + (0, 0, .35))], .5, rail, 4 if more else 6); b.poles(free((.1, Y - 9.3, TOP + .3), (.1, Y + 9.3, TOP + .3)), .6, rail)
    b.casts([(-29, Y - 13), (13.6, Y - 13), (13.6, Y + 13), (-29, Y + 13)], (17., 17.3)); b.cast.append(solid([[(x, t * y + Y, z) for x, z, y in ((-28.8, 17., 13), (-14, 26.4, 13.2), (0, 39.2, 8.2), (13.6, 26.2, 13.2), (12, 17., 12))] for t in (-1, 1)], 0))
    if state == 'damaged': b.sag(since, hollow(w['sunk']), 12, 20)
    # Mats above both windows: one hangs, one has come down
    for s in (1, -1):
        M = put((X1 - AT, Y + s * 12.1, 26.4), np.array([(-s, 0, 0), (0, 0, 1), (0, s, 0)], float).T)
        if b.held and not hurt: b.awning(M @ put((0, .6, .1)), 8.6, .5, 7.8, False)      # soldiers have let the mats down before the windows
        elif not hurt: b.awning(M @ put((0, 1.2, 0)), 8., 7.6, 4.4)
        elif s > 0 and state == 'damaged': b.awning(M @ put((0, .2, 0)), 8., 1.6, 8.6, hang=15)
    b.casts(box(x0 + .5, x1 - .5, y0 + .5, y1 - .5), (-2, BELT)); b.casts(box(X0 + .5, X1 - .5, Y0 + .5, Y1 - .5), (BELT - .5, 17.4))
    if b.held:                                                           # and boards across the door and both windows
        b.nailed(put((x1 + .2, y0 + 17, .8), np.array([(0, 1, 0), (0, 0, 1), (1, 0, 0)], float).T), 5.4, 8.5, 4, 3); b.nailed(put((x0 - .2, y1 - 9.6, 6.2), np.array([(0, -1, 0), (0, 0, 1), (-1, 0, 0)], float).T), 5.6, 5., 3, 4)
    if hurt:
        ahead, left, slip = w['twist']
        def leans(P):                                                    # it leans a little, so that what soldiers hang on it still fits; but the belt between its floors has come down in front and most at its back left corner, and all that hangs on it is askew
            k = np.clip(P[:, 2], 0, 60); x, y = np.clip((P[:, 0] + 28) / 40, 0, 1), np.clip((P[:, 1] - Y) / 12, -1, 1); belt = (1 - x) * (1.9 + 1.9 * y) + x * (2.5 + .5 * y); near = np.clip((P[:, 2] - 1) / (BELT - 1), 0, 1) * np.clip((EAVE - 1 - P[:, 2]) / (EAVE - 1 - BELT - 3), 0, 1); return P + np.c_[ahead * k * (1 + .7 * y), left * k * (.55 + .45 * x) + .5 * (P[:, 2] > BELT - .6), -slip * belt * near]
        b.twist(begun, leans)
        if more: b.sag(begun, hollow(w['sunk']), BELT - 1, 18)               # the roof has come down, and the walls below it as far
        b.awning(put((.3, -21.4, .9), turned(('x', 3), ('z', 28))) @ put((0, 4, 0)), 8., .3, 8.6, False)
        for i, (x, y, rx, ry) in enumerate(((13, -9, 6, 7), (-20, 14, 9, 5), (4, 13.5, 7, 4)) + ((-29, -2, 6, 9), (12.5, 8, 5, 6), (-8, -14, 10, 5)) * more): b.cinders((x, y), (rx, ry), i + 1, .9 + .7 * more, .7); b.wreck((x, y, .4), (rx, ry), 9 + 5 * more, i + 3, (2.5, 7), 1. + more, mats=1 + more)
    return b

FALLEN = dict(fires=[(-3, 4, 7, 9), (-25, 6.6, 3, 8), (15.5, -10, 1, 7), (8, 11, 4, 6), (-14, -12, 4, 7)])
def hollow(sunk):
    """For `House.sag`: a roof that has come down by so much at these places (x, y, how far)"""
    Q = np.array(sunk, float)[:, :2] + np.random.default_rng(1).uniform(-1e-3, 1e-3, (len(sunk), 2)); return folded(sunk, around(Q))

def fallen(b):
    """The posts have given way: stumps of the lower floor are left, and on it lies the roof, broken in two"""
    bites = {0: [(4, 10, 9), (17, 12, 6)], 1: [(10, 11, 9), (31, 9, 8)], 2: [(9, 12, 8), (20, 10, 7)], 3: [(6, 10, 8), (27, 11, 10)]}; c = [(x1, y0), (x1, y1), (x0, y1), (x0, y0)]
    for i, (a, e) in enumerate(zip(c, c[1:] + c[:1])): b.wall(a, e, 9., openings=[(17.4, -.5, 5., 7.6, dark, .6)] if i == 0 else (), paint=FLOOR[('front', 'side', 'back', 'side')[i]], bites=bites[i], inside=COAL, seed=i + 2)
    b.poles([((x, y, -2), (x + k, y - k * .4, h)) for x, y, h, k in ((x1, y0, 7, .6), (x1, y1, 11, -1.4), (x0, y1, 6, 1), (x0, y0, 10, 1.5), (-8.5, y0, 8, -1), (-8.5, y1, 5, .5))], .6, cane(BARK)); b.floor(box(x0, x1, y0, y1), .3, COAL, fine=.3)
    front, back = [(15.5, -15, 1.5), (16.5, 9, 2.2), (-1, 11, 9.6), (-3, -12, 7.4)], [(-32, 12, 1.6), (-31, -13, 2.4), (-9, -11, 9.4), (-7, 12, 6.6)]
    for q, holes, seed in ((front, [(8, 4, 5, 5.5), (15, -10.4, 1.9, 3.6)], 1), (back, [(-25, 5.6, 4, 5.4), (-14, -3, 7.4, 4.4), (-30, -11, 3, 5)], 2)): b.roof_field(q, holes, pitch=1.4, seed=seed, eave=1.5, swing=.3); b.poles([p for t in (.12, .6) for p in cut(*on(q, t, .8), holes)], .45, cane(PALE))
    for i, (x, y, rx, ry, h) in enumerate(((-4, 1, 8, 9, 4), (15, -13, 6, 7, 1), (12, 13, 8, 6, 1), (-22, 15, 9, 5, 1), (-16, -15, 11, 5, 1), (-31, 0, 5, 9, 1))): b.cinders((x, y), (rx, ry), i + 1, h, .8); b.wreck((x, y, .4), (rx, ry), 13, i + 3, (3, 8), h, mats=2)
    b.casts(box(x0 + 1, x1 - 1, y0 + 1, y1 - 1), (-2, 5)); return b
