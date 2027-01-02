# Three poor houses at the water: a grey shack whose tin roof runs on, flatter, over a porch on both its long sides (cbnshack); a house on piles with faded green boards below a rusty red roof, a deck before both ends (cbnriverho); a larger one under a patched blue roof, with a gangway to either side and poles to moor at (cbnriverh2).
from houses.river_parts import *

def eave_x(s, low, high, half): return [(s * half, s * low[0], low[1]), (-s * half, s * low[0], low[1]), (-s * half, s * high[0], high[1]), (s * half, s * high[0], high[1])]       # a slope on the side s (1 or -1) of a ridge along X; low, high: (y, z) of its lower and upper edge
def eave_y(s, low, high, half): return [(s * low[0], -s * half, low[1]), (s * low[0], s * half, low[1]), (s * high[0], s * half, high[1]), (s * high[0], -s * half, high[1])]       # the same for a ridge along Y; low, high: (x, z)
def sunk(spots, low, high):
    """For `House.bend`: at each spot (x, y, radius along x, along y, how deep) what lies at the height `high` comes down so much, nothing below `low`"""
    def f(P):
        down = np.zeros(len(P))
        for x, y, rx, ry, d in spots: r = np.hypot((P[:, 0] - x) / rx, (P[:, 1] - y) / ry); down = np.maximum(down, d * np.clip(1 - r, 0, 1) ** .85)
        return P - np.c_[0 * P[:, :2], down * np.clip((P[:, 2] - low) / (high - low), 0, 1)]
    return f
def prism(b, half, ends, points):
    """Throws the shadow of a roof: its outline, (across, height), from one end to the other; ends: the axis of the ridge"""
    b.cast.append(solid([[(x, u, z) if ends == 'x' else (u, x, z) for u, z in points] for x in (-half, half)], 0))
# ---------------------------------------------------------------- the shack
RIDGE, KNEE, PORCH = (0., 24.1), (8.3, 15.9), (15.6, 13.6)                 # across its ridge and up: where the upper slope begins, where it bends, where the porch's roof ends
SHACK = dict(
    whole=dict(),
    damaged=dict(gone=[(1, 0), (1, 1)], loose={(2, 1): (.6, -3.2, .9, ('z', 13), ('x', -5))}, off={(3, 0): (1.2, -1.6, .5, ('z', -9))}, fires=[(-7, 5, 18, 7.5), (10, 2, 9, 6), (-3, 14, 5, 5), (7, -12, 12.5, 5)], holes=[(-4, 11.5, 2.6)], leans=(.012, .02)),
    ruin=dict(gone=[(1, 0), (1, 1), (2, 0), (0, 1)], loose={(3, 1): (-.5, -3, .8, ('z', 11), ('x', -6))}, off={(0, 0): (-.8, -2.5, .5, ('z', 12))}, fires=[(-6, -2, 19, 8), (10, 2, 9, 7), (0, 12, 5, 7), (8, -11, 13, 4.5), (-10, -6, 7, 6)], sunk=[(-1, 1, 15, 12, 7.5)], holes=[(-4, 11.5, 3), (5, -11, 3.5)], leans=(.03, .10), fallen=1),
    rubble=dict(fires=[(-3, -3, 4, 8.5), (-12, -4, 1, 7), (9, -5, 4, 4)], tongues=[(-6.2, 8, 12, 2.4, 17), (0, 8, 11.6, 2.2, 15), (10, 0, 12, 2.6, 16)], holes=[(5, -11, 2.4), (-7, 12, 2.)]))
def shack(state):
    w = SHACK[state]; b = House('cbnshack', state, boarded(), 'UPRIGHTS,SHACK,SHACK FLOOR,SHACK INNER WAL,SHACK WALLS', w.get('fires', ()), singed=(.08, .12, .10), tongues=w.get('tongues', ()), sooty=.62, bright=dict(whole=1., damaged=1.03, ruin=1.08).get(state, 1.13)); b.grain = V(.42, .07, .17), 1.6; hurt, ruin, flat = state != 'whole', state == 'ruin', state == 'rubble'; roofing = sheets(TIN, 1., .93, 1.05, .98, rust=.2); wood = plank(GREYWOOD, 6); low = boarded(DARKWOOD * 1.35, 1.5, 8, upright=False, damp=3.)
    # The floor it stands on, with a skirt of boards, a porch on both sides and steps up to it
    for a, e in (((-9.7, -14.2), (9.7, -14.2)), ((9.7, -14.2), (9.7, 14.2)), ((9.7, 14.2), (-9.7, 14.2)), ((-9.7, 14.2), (-9.7, -14.2))): b.side(a, e, 2.7, -3., paint=low, fine=.8)
    for s in (1, -1): b.deck((-10, 10), sorted((s * 7.9, s * 14.5)), 3.1, 2.2, (wood, plank(GREYWOOD * .9, 7), plank(GREYWOOD * 1.07, 8)), [q for q in w.get('holes', ()) if q[1] * s > 0], seed=2 + s); b.boards([((0, s * 15.1, 2.1), 6.2), ((0, s * 16.2, 1.)[:3], 6.2)], 1.5, .5, (wood,)); b.beams([((x, s * 14.4, -1.5), (x, s * 16.6, -.1)) for x in (-2.6, 2.6)], .8)
    c = box(-10, 10, -8, 8); stood = b.now()
    if flat: return shack_down(b, c, wood, roofing)
    if 'leans' in w: b.on('body', lean=racked(*w['leans'], 3))
    # Walls: a door and two windows on the long sides, one window in each gable
    glass_, door_ = lambda wide, high, n=(2, 3): dark if ruin else sash(wide, high, n), dark if ruin else planked_door(4.2, 9., rgb(96, 92, 80)); skin, ends = boarded(GREYWOOD * .97, 1.75, 4, worn=.35), boarded(GREYWOOD * .92, 1.75, 11, worn=.35); inner = dict(inside=COAL) if ruin else {}
    for i, (a, e) in enumerate(((c[0], c[1]), (c[2], c[3]))): W = b.side(a, e, 15.9, 2.9, [(10, 3.3, 4.2, 9., door_, .5), (4.2, 7.2, 3.6, 4.8, glass_(3.6, 4.8), .4), (15.8, 7.2, 3.6, 4.8, glass_(3.6, 4.8), .4)], skin, [(3.5, 14.5, 4.5)] if ruin and i else (), **inner); b.manned and [b.nailed(W @ put((u, 7.2, 0)), 3.6, 4.8, 3, round(u) + i) for u in (4.2, 15.8)]
    for i, (a, e) in enumerate(((c[1], c[2]), (c[3], c[0]))): W = b.side(a, e, [(0, 15.9), (8, 24.), (16, 15.9)], 2.9, [(8, 8.4, 4.8, 5.4, glass_(4.8, 5.4), .4)], ends, [(3, 19, 4.5)] if ruin and not i else (), **inner); b.manned and [b.nailed(W @ put((8, 8.4, 0)), 4.8, 5.4, 4, 5 + i), *(b.shot(W @ put((u, z, .1)), r, seed=i + k) for k, (u, z, r) in enumerate(((8, 18, 1.5), (13, 12, 1.7))))]
    b.beams([((x * 10.1, y * 8.1, 2.9), (x * 10.1, y * 8.1, 16)) for x in (1, -1) for y in (1, -1)], 1., wood); b.beams([((x * 10.15, -8.3, 3.5), (x * 10.15, 8.3, 3.5)) for x in (1, -1)], .9, wood)
    # The porch: posts, a beam on them, a rail beside the way in
    for s in (1, -1):
        broken = ruin and s > 0; b.piles([(x, s * 14, 2.8, 13.7 - (7 if broken and abs(x) < 9 else 0), .3 * hurt * (x > 0), 0) for x in (-9.4, -3.4, 3.4, 9.4) if not (broken and x > 9)], .42, plank(GREYWOOD * .95, 9), 6)
        if not broken: b.beams([((-10.3, s * 14, 13.35), (10.3, s * 14, 13.35))], .7, wood)
        if not (ruin or (hurt and s > 0)): b.beams([((x, s * 14, z), (x + 6, s * 14, z)) for x in (-9.4, 3.4) for z in (5.9, 4.5)], .45, wood)
    # The roof: the flatter sheets of the porch lie below the edge of the steep ones
    since = b.now()
    for s in (1, -1):
        fallen = ruin and s > 0; b.tin(eave_x(s, (14.6, 4.2), (8.9, 11.5), 10.6) if fallen else eave_x(s, PORCH, (7.7, 16.0), 10.9), 4, 1, roofing, 4, seed=3 + s, loose=w.get('off') if s > 0 else None, under=not fallen); b.tin(eave_x(s, (KNEE[0] + .5, KNEE[1] + .1), (.1, RIDGE[1] + .15), 10.9), 4, 2, roofing, 4, seed=8 + s, gone=w.get('gone', ()) if s > 0 else (), loose=w.get('loose') if s > 0 else None)
        for x in (10.9, -10.9): b.verge((x, s * (KNEE[0] + .4), KNEE[1] + .3), (x, 0, RIDGE[1] + .3), wood); fallen or b.verge((x, s * PORCH[0], PORCH[1] + .2), (x, s * (KNEE[0] - .6), KNEE[1] + .2), wood, .9)
    b.ridge((-11, 0, RIDGE[1] + .75), (11, 0, RIDGE[1] + .75), roofing[1])
    if b.manned:                                                         # two large holes in the roof: by these one knows from above that somebody is in there
        for s in (1, -1): b.shot(put((-1, s * 4.9, 19.3), plane(eave_x(s, KNEE, RIDGE, 10.9))[0][:3, :3]) @ put((0, 0, .85)), (3.1, 3.9), roofing[2], seed=4 + s)
    black = metal(rgb(92, 92, 90), rust=.5); b.pipe([(8.5, -4.6, 18.5), (8.5, -4.6, 21.6), (8.5, -5.9, 22.8), (8.5, -5.9, 24.9)] if not hurt else [(8.5, -4.6, 18.5), (8.3, -4.8, 21.4), (7.2, -7.4, 22.6), (6.9, -8.4, 23.6)], .58, black, 8, flanges=False)
    if not hurt: b.round([(0, 1.1), (.75, .1), (.75, 0)], put((8.5, -5.9, 25.1), UP), black, 9, w=0, fine=.7)
    if not ruin: b.tyre((-5.4, 4.4, 20.35), 1.7, .9, (('y', 90), ('x', -45.5)))
    if 'sunk' in w: b.bend(since, sunk(w['sunk'], 13, 24))
    if state == 'damaged': b.bend(stood, lambda P: P - V(0, 0, 4.2) * (np.clip((P[:, 0] + 11) / 22, 0, 1.1) * np.clip((11 - P[:, 1]) / 22, 0, 1.1) * np.clip((P[:, 2] - 9) / 5, 0, 1))[:, None])          # one corner of it has sunk, as the strip of colour that the game lays round it when soldiers are in
    # What stands on the porches
    b.drum((7.9, -10.4, 3.1), 1.35, 3.9, metal(rgb(92, 112, 108), rust=1.)); b.crate((-7.6, -10.6, 3.1), (2.8, 2.6, 2.4), 12, GREYWOOD * .95); hurt or b.net_over((4.2, 14.1, 6.1), (9., 14.1, 6.1), (0, 1, 0), 2.6, seed=3)
    b.casts(box(-9.9, 9.9, -14.2, 14.2), (-3, 3)); b.casts(box(-9.7, 9.7, -7.7, 7.7), (2.8, 15.6)); prism(b, 10.6, 'x', [(-15.3, 13.3), (-8.3, 15.6), (0, 23.6), (8.3, 15.6), (8.4, 15.) if ruin else (15.3, 13.3), (8.3, 14.6) if not ruin else (4, 14.6), (-8.3, 14.6)])
    if hurt:
        b.on('body'); more = int(ruin); old = [sheet(TIN * .5, .8, 3), sheet(TIN * .42, .8, 7)]; b.strew((-4, 17.5, 0), (8, 3.4), 9 + 5 * more, seed=3, tin=old[:1 + more]); b.strew((11.6, 3, 0), (3.4, 7), 7 + 5 * more, seed=5); b.cinders((13, 2), (3.6, 6.5), 2, .5 + .5 * more); b.cinders((-5, 18), (8, 3.6), 4, .5 + .4 * more)
        if ruin: b.strew((-12.5, -7, 0), (3.5, 6), 9, seed=9, tin=old[1:]); b.cinders((-12.6, -6), (4, 7), 6, .9)
    return b
def shack_down(b, c, wood, roofing):
    """Two pale walls still stand at a corner, the one behind with its door and both windows, the one beside it with a window; before them lies all the rest, black"""
    pale = boarded(GREYWOOD * 1.14, 1.75, 4, worn=.35, streak=.5); inner = sooted(pale, 4, 8.5); bone = plank(GREYWOOD * 1.3, 6, .4); home = b.lean
    b.on('body', lean=home @ racked(.03, .12, 3.1)); b.side(c[2], (-9.7, 8), [(0, 15.8), (4, 16.1), (6.6, 15.2), (9, 15.9), (15, 15.3), (19.7, 14.2)], 2.9, [(10, 3.3, 4.2, 8.7, None, 0), (4.2, 7.8, 3.8, 4.9, None, 0), (16.2, 7.8, 3.8, 4.9, None, 0)], pale, inside=inner, within=1., torn=GREYWOOD * .8, trim=bone)
    b.beams([((x + o, 7.3, 7.6), (x + o, 7.3, 12.9)) for x in (-6.2, 5.8) for o in (-2.1, 2.1)] + [((x - 2.4, 7.3, z), (x + 2.4, 7.3, z)) for x in (-6.2, 5.8) for z in (7.6, 12.9)] + [((-2.3, 7.3, 3.2), (-2.3, 7.3, 12.2)), ((2.3, 7.3, 3.2), (2.3, 7.3, 12.2)), ((-2.6, 7.3, 12.2), (2.6, 7.3, 12.2))], .5, bone); b.beams([((-9.9, 8.1, 2.9), (-9.9, 8.1, 14.6)), ((-7.8, 7.3, 9.9), (-4.6, 7.3, 10.8))], .8, bone)
    b.on('body', lean=home @ racked(.17, .03, 3.1)); b.side(c[1], c[2], [(0, 11.6), (3, 13.4), (5.5, 12.9), (8, 14.9), (12, 15.3), (16, 15.9)], 2.9, [(8, 7.8, 4.6, 5., None, 0)], pale, inside=inner, within=1., torn=GREYWOOD * .8, trim=bone); b.beams([((9.4, y, 7.7), (9.4, y, 12.9)) for y in (-2.5, 2.5)] + [((9.4, -2.8, z), (9.4, 2.8, z)) for z in (7.7, 12.9)], .5, bone); b.beams([((10.1, 8.1, 2.9), (10.1, 8.1, 16.2))], 1., bone); b.on('body', lean=home)
    b.add([panel(put((0, 0, 3.15)), box(-9.9, 9.9, -7.9, 7.9))], COAL, fine=.5); b.cinders((-2.6, -1.2), (11, 8.6), 3, 3.4, 3.1, 44); b.cinders((-12.6, -4.5), (4.6, 8), 7, 2.2, 0, 16); charred = plank(CHAR, 3), plank(COAL * 1.4, 4), plank(GREYWOOD * .55, 6)
    b.strew((-3, -2, 4.4), (8, 6), 12, charred, (4, 9), 2.6, 4, wide=1.1); b.share(waves(8.6, 6.4, 6, .24, rows=3, curl=.7), roofing[1], [put((3.6, 1.4, 6.9), turned(('x', -13), ('y', 9), ('z', -12))) @ put((0, -3.2, 0))], fine=1.); b.share(waves(5.4, 6, 4, .24, rows=3, curl=.9), roofing[3], [put((-8.6, -6.6, 5.2), turned(('x', 12), ('y', -14), ('z', 38))) @ put((0, -3, 0))], fine=1.)
    b.piles([(-9.4, -14, 2.8, 10.5, -.8, -.5), (3.4, -14, 2.8, 6, .4, -.7), (9.4, 14, 2.8, 12, .7, .8), (-3.4, 14, 2.8, 7, 0, .6)], .42, plank(GREYWOOD * .8, 9), 6)
    for i, (x, y, rx, ry) in enumerate(((-12.5, 13, 5, 4.5), (-13, -14.5, 5, 3.6), (13.6, -8, 4, 6))): b.cinders((x, y), (rx, ry), i + 1, .5, n=12)
    b.casts(box(-9.9, 9.9, -14.2, 14.2), (-3, 3)); b.casts(box(-9.6, 9.8, 8.4, 9.2), (3, 14)); b.casts(box(10.5, 11.4, -7.8, 8), (3, 13)); b.casts(box(-9, 6, -6.5, 5), (3, 5)); return b

# ---------------------------------------------------------------- the house with the rusty roof
def gabled(low, high, z):
    """A front of old boards, above the height z in the bright colour by which one knows the house"""
    below, above = boarded(low * .94, 2.1, 9, second=GREYWOOD * .95, much=.22, worn=.5, damp=1.6), boarded(high, 2.1, 9, second=rgb(150, 146, 116), much=.22, worn=.25, damp=0, odd=.2)
    def paint(c): above(c); col = c.col.copy(); below(c); c.col = np.where((c.b > z)[:, None], col, c.col)
    return paint
def panelled(wide, high, colour):
    """A pale door with two sunken panels and a dark line round it"""
    def paint(c, u, v): x, q = np.abs(u - wide / 2), v / high; c.lay(c.all, colour, .9); blotch(c, 1.06, .88, .3, 4); inner = band(.8, wide / 2 - .8, x, .08) * np.maximum(band(.10, .44, q, .012), band(.52, .90, q, .012)) + step(.9, .8, x) * np.maximum(band(.10, .44, q, .012), band(.52, .90, q, .012)); c.col = c.col * (1 - .30 * np.clip(inner, 0, 1))[:, None]; c.lay(.8 * step(.35, .2, np.minimum(wide / 2 - x, high - v)), DARKWOOD); c.lay(.4 * step(1.2, 0, v), TAR)
    return paint

GREEN, RED, TURQUOISE, SILL = rgb(66, 94, 92), rgb(108, 60, 46), rgb(84, 142, 142), rgb(206, 198, 176)
RIVERHO = dict(
    whole=dict(),
    damaged=dict(gone=[(1, 1)], loose={(0, 1): (-.4, -2.6, .8, ('z', -12), ('x', -5))}, off={(2, 0): (.4, -1.2, .3, ('z', 8))}, fires=[(-8, 5, 23, 7.5), (-10.5, 4, 12, 5), (-6, -13, 9.5, 4.4), (6, 12, 21, 5)], sunk=[(-3, 2, 11, 9, 2.4)], holes=[(-5, -11, 2.6)], leans=(-.07, .02), tongues=[(-5.2, -8, 15.6, 2.6, 21.4), (0, -8, 17, 2.4, 22), (-10, 4, 19, 1.8, 23.5), (0, 8, 17, 2.4, 22)]),
    ruin=dict(gone=[(1, 1), (0, 0), (2, 1)], loose={(2, 0): (.4, -2.4, .7, ('z', 10), ('x', -6))}, off={(1, 0): (.2, -2.2, .4, ('z', -12))}, fires=[(-8, -5, 21, 7), (10, 6, 12, 5), (-9, -12, 8, 5), (-4, 11, 14, 7), (3, 3, 25, 6)], sunk=[(0, 0, 40, 9.5, 4.2)], holes=[(7, 11, 3)], leans=(-.13, .05), tongues=[(x, y, 19, 1.9, 23) for x in (-10, 10) for y in (-4, 4)], fallen=1),
    rubble=dict(fires=[(5, 3, 9, 11), (-8, -11, 7, 9), (-4, 5, 10, 9)]))
def riverho(state):
    w, tipped = RIVERHO[state], state in ('damaged', 'ruin'); stand = put((0, 0, 7.3), about('x', 7.5)) @ put((0, 0, -9.1)) if tipped else np.eye(4); where = lambda x, y, z: v_lean(stand, V(x, y, z)[None])[0].tolist(); level = lambda y: 8.5 if not tipped else 6.7 + .13 * y          # hit it has sunk: the deck is tipped, lower before its front, and the house on it leans to the side, in ruins more than before
    b = House('cbnriverho', state, boarded(GREEN), 'POSTS,UPRIGHTS2,SHACK FLOOR,RIVERHOUSE INNE,RIVERHOUSE WALL,WALLS', [(*where(x, y, z), r) for x, y, z, r in w.get('fires', ())], singed=(.45, .6, .8), tongues=[(*where(x, y, z), r, end - z + where(x, y, z)[2]) for x, y, z, r, end in w.get('tongues', ())], bright=dict(whole=1.15, damaged=1.12, ruin=.96).get(state, 1.02)); b.ridged, b.grain = (21.8, 29), (V(.24, .24, .17), 1.5); hurt, ruin, flat = state != 'whole', state == 'ruin', state == 'rubble'; roofing = sheets(RED, 1.06, .88, 1.2, rust=.6, rusty=rgb(92, 44, 30), streak=.72); decking = (plank(OCHRE * .9, 3), plank(OCHRE * .82, 4), plank(OCHRE * V(.92, .86, .82), 5)); b.pools = [(*where(x, s * 11.4, 9.1), 4.6, .2) for s in (1, -1) for x in (-2.6, 2.6)] if state in ('whole', 'damaged') else []; wood = plank(OCHRE * .85, 6)
    # Piles with braces, and a deck before both ends, wider than the house
    b.piles([(x, y, -4, level(y), *((.5, -.9 if y < 0 else .3) if tipped else ())) for x in (-9, 0, 9) for y in (-13.2, 13.2)] + [(x, y, -4, level(y)) for x in (-9, 9) for y in (-6.6, 0, 6.6)], .8, pile(DARKWOOD * 1.3, wet=0), 7); b.on('body', lean=stand); b.beams([((x, -14.2, 7.9), (x, 14.2, 7.9)) for x in (-9.2, 9.2)] + [((-10.5, y, 7.9), (10.5, y, 7.9)) for y in (-13.6, 13.6)], 1., wood); tipped or b.beams([((x, y, 1.), (x, -y * .05, 7.4)) for x in (-9.6, 9.6) for y in (-13., 13.)] + [((-8.6, y, 1.), (-.6, y, 7.4)) for y in (-13.8, 13.8)] + [((8.6, y, 1.), (.6, y, 7.4)) for y in (-13.8, 13.8)], .55, plank(DARKWOOD * 1.2, 4))
    for s in (1, -1): b.deck((-11.7, 11.7), sorted((s * 7.9, s * 14.2)), 9.1, 2.1, decking, [q for q in w.get('holes', ()) if q[1] * s > 0], seed=5 + s)
    b.add([panel(put((0, 0, 8.4)), box(-9.9, 9.9, -8, 8))], BED, fine=.3); c = box(-10, 10, -8, 8)
    if flat: return riverho_down(b, c, wood, roofing)
    if 'leans' in w: b.on('body', lean=stand @ racked(*w['leans'], 9))
    # Its face: a pale door with panels in the middle and a wide window to either side, close behind the posts of the porch; on the long sides two tall windows. A light sill runs below all of them
    gape = void if hurt else None; tall = sash(2.9, 7.4, (1, 2), rgb(176, 164, 138)); front = sash(5., 5.4, (2, 1), rgb(190, 180, 156), .9); burnt = void if ruin else None          # of a hit house one window to each side is black; in the others there is still light by night
    skin = boarded(GREEN, 2.1, 5, second=GREEN * V(.86, .96, 1.02), worn=.5, damp=1.6); ends = gabled(GREEN, TURQUOISE, 21.6); trim, pale, inner = plank(rgb(150, 138, 114), 5), plank(SILL, 7, .1), dict(inside=COAL) if ruin else {}
    for i, (a, e) in enumerate(((c[1], c[2]), (c[3], c[0]))): W = b.side(a, e, 21.6, 8.9, [(3.9, 12.9, 2.9, 7.4, gape if i else burnt or tall, .15), (12.1, 12.9, 2.9, 7.4, burnt or tall, .15)], skin, [(14, 20, 4)] if ruin and i else (), trim=trim, **inner); b.manned and [*(b.nailed(W @ put((u, 12.9, 0)), 2.9, 5.6, 5, round(u) + i) for u in (3.9, 12.1)), b.shot(W @ put((8, 19.4, .1)), 1.5, seed=i)]
    for i, (a, e) in enumerate(((c[0], c[1]), (c[2], c[3]))): b.side(a, e, [(0, 21.4), (10, 27.6), (20, 21.4)], 8.9, [(10, 9.3, 4.6, 8.8, gape or panelled(4.6, 8.8, rgb(168, 140, 104)), .35), (4.5, 11.1, 5., 5.4, burnt or (front if i else gape or front), .35), (15.5, 11.1, 5., 5.4, burnt or front, .35)], ends, [(15, 22, 4)] if ruin and i else (), trim=plank(rgb(112, 84, 58), 5), **inner)
    b.beams([((x * 10.1, y * 8.1, 8.9), (x * 10.1, y * 8.1, 21.5)) for x in (1, -1) for y in (1, -1)], 1., plank(OCHRE * .92, 5)); b.beams([((x * 10.2, -7.6, 12.5), (x * 10.2, 7.6, 12.5)) for x in (1, -1)] + [((x - 3, y * 8.3, 10.7), (x + 3, y * 8.3, 10.7)) for x in (-5.5, 5.5) for y in (1, -1)], .6, pale); b.beams([((x * 10.15, -8.4, 9.4), (x * 10.15, 8.4, 9.4)) for x in (1, -1)], .6, trim)
    for s in (1, -1):
        broken = ruin and s < 0; b.piles([(x, s * 13.6, 8.8, 19.3 if not broken else 14 + .2 * x, .3 * hurt, -1.2 * broken) for x in (-9.3, 9.3)], .5, wood, 6)
        if not broken: b.beams([((-10, s * 13.6, 19.1), (10, s * 13.6, 19.1))], .7, wood)
    since = b.now()
    for s in (1, -1):                                                    # the canopies. In ruins the front one hangs from the wall down over the windows, a piece of it on the deck, and the other has come loose at one end
        hung = b.lean
        if ruin or hurt and s < 0: b.on('body', lean=hung @ put((0, s * 8.4, 20.6), turned(('x', 5 * (not ruin)), ('y', -7 * s), ('z', (5 + 4 * s) * ruin))) @ put((0, -s * 8.4, -20.6)))
        b.tin(eave_x(s, (13., 12.4), (8.3, 20.4), 10.) if ruin and s < 0 else eave_x(s, (15.3, 19.5), (7.9, 22.1), 10.), 3, 1, roofing, 5, seed=3 + s, loose=w.get('off') if s > 0 and not ruin else None, under=not (ruin and s < 0)); b.on('body', lean=hung)
    if ruin: b.tin([(-9.4, -15.4, 9.9), (-1.6, -14.6, 10.3), (-1.2, -11.4, 16.4), (-9., -12.2, 16.)], 1, 1, roofing[1:2], 5, seed=9, under=False)
    for s in (1, -1):
        b.tin(eave_y(s, (11.2, 21.4), (.1, 28.0), 8.6), 3, 2, roofing, 4, seed=7 + s, gone=w.get('gone', ()) if s < 0 else (), loose=w.get('loose') if s < 0 else None)
        for y in (8.65, -8.65): b.verge((s * 11.1, y, 21.6), (0, y, 28.1), plank(rgb(74, 98, 88), 4), .8)
    b.ridge((0, -8.8, 28.45), (0, 8.8, 28.45), roofing[1], 1.5, .9)
    if 'sunk' in w: b.bend(since, sunk(w['sunk'], 18, 28))
    b.drum((8.6, 10.2, 9.1), 1.3, 3.8, metal(rgb(112, 96, 78), rust=1.)); b.crate((-8.4, 10.4, 9.1), (2.6, 2.8, 2.4), 8, OCHRE * .9)
    held = b.now(); b.casts(box(-11.5, 11.5, -14, 14), (7.6, 9)); b.casts(box(-9.7, 9.7, -7.7, 7.7), (8.8, 21.2)); prism(b, 8.4, 'y', [(-11, 21.1), (0, 27.6), (11, 21.1), (9, 20.6), (-9, 20.6)])
    for s in (1, -1): (ruin and s < 0) or b.cast.append(solid([[(x, s * y, z) for y, z in ((7.8, 21.8), (15.1, 19.3), (15.1, 18.9), (7.8, 21.2))] for x in (-9.8, 9.8)], 0))
    if tipped: b.bend(held, lambda P: v_lean(stand @ racked(*w['leans'], 9), P) - V(0, 0, .3))
    if hurt:
        b.on('body'); more = int(ruin); b.strew((-2, 17.5, 0), (8, 3.4), 8 + 6 * more, seed=3, tin=roofing[:1 + more]); b.cinders((-2, 17.5), (8, 3.5), 2, .5 + .5 * more); b.strew((13, 2, 0), (3.5, 7), 8 + 5 * more, seed=5, tones=(plank(GREEN * .8, 2), plank(DARKWOOD, 3), CHAR)); b.cinders((13, 2), (3.8, 7), 4, .5 + .5 * more)
        if ruin: b.strew((-4, -16.5, 0), (8, 3), 10, seed=9, tin=roofing[1:2]); b.cinders((-4, -16.5), (8, 3.5), 6, .8)
    return b
def riverho_down(b, c, wood, roofing):
    """Two burnt walls stand at a corner. The bright gable, by which one knows the house, has come down on the heap before them, and the canopy lies over the edge of the deck"""
    home, burnt = b.lean, sooted(boarded(GREEN * .9, 2.1, 5, second=TURQUOISE * .8, much=.3, streak=.4), 10, 17); split = lambda c: (c.lay(c.all, CHAR), blotch(c, 1.4, .5, .8, 3))
    b.on('body', lean=home @ racked(0, .09, 9.1)); b.side(c[2], c[3], [(0, 15.2), (3.5, 15.6), (6.4, 14.4), (8.2, 11.2), (11.8, 10.8), (13.5, 13.9), (17, 14.6), (20, 13.2)], 8.9, (), burnt, inside=burnt, within=.8, torn=split); b.on('body', lean=home @ racked(.07, 0, 9.1)); b.side(c[1], c[2], [(0, 10.4), (2, 12.6), (5, 15.4), (9, 16.9), (12.5, 15.4), (16, 15.2)], 8.9, [(5.2, 11., 2.9, 2.6, None, 0), (11.8, 11., 2.9, 3.2, None, 0)], burnt, inside=burnt, within=.8, torn=split, trim=plank(rgb(112, 90, 66), 5)); b.on('body', lean=home)
    b.cinders((-1.4, -.8), (9, 7.4), 3, 3., 9.1, 38); b.strew((-1, 0, 10), (8, 6), 12, seed=4, tones=(plank(GREEN * .7, 2), plank(DARKWOOD, 3), plank(OCHRE * .6, 4), COAL), high=2.4, wide=1.2)
    b.on('body', lean=home @ put((-1.2, -9.4, 10.4), turned(('x', -57), ('z', 9)))); b.side((-8.6, 0), (8.6, 0), [(0, .5), (8.6, 7.4), (17.2, .5)], 0, (), sooted(boarded(TURQUOISE, 2.1, 9, second=rgb(150, 146, 116), much=.22, damp=0, streak=.4), 9.5, 12.5), torn=split); b.beams([((-9.2, -.2, .3), (0, -.2, 7.8)), ((9.2, -.2, .3), (0, -.2, 7.8))], .8, plank(rgb(96, 104, 88), 4)); b.on('body', lean=home)
    b.tin([(-9, 6.4, 11.2), (-9, -3, 11.2), (-2.5, -3.6, 15), (-2.5, 5.8, 15)], 2, 1, roofing, 4, seed=5, under=False, loose={(1, 0): (.6, -1.5, .4, ('z', 9))}); b.tin(eave_x(-1, (18.5, 1.2), (12.6, 8.8), 9.5), 3, 1, roofing, 5, seed=6, under=False, loose={(0, 0): (-.8, -1.2, .6, ('z', 14))})
    b.piles([(-9.3, 13.6, 8.8, 16, -.8, .5), (3.1, 13.6, 8.8, 12, .2, .9), (9.3, -13.6, 8.8, 14, .9, -.3)], .45, plank(OCHRE * .6, 6), 6)
    for i, (x, y, rx, ry) in enumerate(((13.5, 3, 4, 8), (-3, 18, 9, 4), (-13.5, -3, 4, 8), (4, -19, 9, 4))): b.cinders((x, y), (rx, ry), i + 1, .8); b.strew((x, y, 0), (rx, ry), 9, seed=i + 11, tin=roofing[i % 3:i % 3 + 1 - i % 2])
    b.casts(box(-11.5, 11.5, -14, 14), (7.6, 9)); b.casts(box(-9, 9, -7, 7), (8.8, 11.5)); return b

# ---------------------------------------------------------------- the house with the blue roof
RUBBLE = rgb(150, 148, 144), rgb(112, 110, 108), rgb(74, 72, 72), rgb(178, 174, 166), rgb(52, 49, 47)          # grey, so that one sees it against the black of the doorway
BLUE, YELLOW, BROWN = rgb(50, 72, 96), rgb(112, 106, 50), rgb(108, 78, 54)
def faded(light, seed, much=.62):
    """A sheet of the old blue roof, over all of which yellow-green rust runs in soft uneven patches, from sheet to sheet, browner towards the ridge and least at the eaves; in winter the snow (much) lies at the eaves and the middle is bare"""
    tin = sheet(BLUE * light, .25, seed, .24, furrow=.60, streak=.42)
    def paint(c):
        tin(c); t = np.abs(c.x) / 13.8; n = .62 * cloud(np.c_[c.x * .07, c.y * .15, c.x * 0], 1., 41, 3) + .38 * cloud(np.c_[c.x * .09, c.y * .9, c.x * 0], 1., 42, 3) + .035 * (chance(c.all * 0 + seed, seed=5) - .5); tone = lambda to: np.broadcast_to(to * light, c.col.shape) * (c.col.mean(1) / (BLUE.mean() * light))[:, None]
        k = .9 * step(.455, .61, n + .19 * (.47 - t)); c.col = mix(c.col, tone(YELLOW), k); c.col = mix(c.col, tone(BROWN), .75 * step(.50, .66, n * .6 + .4 * cloud(np.c_[c.x * .1, c.y * .6, c.x * 0], 1., 47, 3) + .28 * (.3 - t))); c.snow = np.clip(.06 + much * step(.10, .95, t + .7 * (n - .5)), 0, .7)
    return paint
def patched(c):
    """Its long sides: grey-blue sheets with rust on them, and low at one end old boards where a sheet is missing"""
    siding(rgb(92, 102, 110), 5.2, 1.3, 6, .7)(c); col = c.col.copy(); boarded(rgb(146, 104, 72), 1.7, 8, worn=.3, streak=.5)(c); c.col = np.where(((c.a > 17.6) & (c.b < 15.4))[:, None], c.col, col)
RIVERH2 = dict(
    whole=dict(),
    damaged=dict(gone=[(1, 1)], loose={(2, 1): (.5, -3.4, .9, ('z', 12), ('x', -5))}, fires=[(-7.5, 8.5, 27.8, 5.8), (7.8, 8, 27.6, 5.6), (-8.4, -7.5, 27.4, 5.6), (7.6, -8.2, 27.8, 6.), (1, -15, 8.6, 5.5), (-15, 16, 8, 5)], sunk=[(0, 2, 15, 15, 3)], holes=[(4, -15, 2.8), (-5, -15.4, 2.2), (11, -15, 2.2), (-8, 15, 2.6), (3, 15, 2.)], leans=(.01, .015),
        tongues=[(x, y * 12.5, 18, 3.3, 24) for x in (-7.4, 7.4) for y in (1, -1)] + [(.6, y * 12.5, 19, 3.6, 28) for y in (1, -1)] + [(x * 12.3, x * 5, 16, 3.4, 23) for x in (1, -1)]),
    ruin=dict(gone=[(1, 1), (1, 0), (2, 1)], loose={(3, 1): (-.6, -3.4, .9, ('z', -12), ('x', -5)), (0, 1): (.3, -2, .6, ('z', 8))}, fires=[(-9, 9, 26, 5.5), (8.5, 9, 26, 5), (8, -7, 26, 5), (-8, -9, 26, 5), (-13, 15, 7, 8), (-3, -15, 7, 4), (12, 5, 14, 5)], sunk=[(0, 0, 90, 15.5, 9.5)], holes=[(-4, 15, 2.6)], leans=(-.04, .05),
        tongues=[(x, y * 12.5, 17, 3.3, 22.5) for x in (-7.4, 7.4) for y in (1, -1)] + [(.6, y * 12.5, 18, 3.6, 26) for y in (1, -1)]),
    rubble=dict(fires=[(0, 0, 7, 11), (13, -8, 4, 8), (-13, 8, 3, 8), (12, 12, 2, 7)]))
WAY = math.degrees(math.atan2(8.8 - 5.5, 12.6))                          # how steep the gangways are
def riverh2(state):
    w = RIVERH2[state]; b = House('cbnriverh2', state, boarded(), 'UPRIGHTS,RIVERHOUSE2,FLOOR,GROUND', w.get('fires', ()), singed=(.16, .30, .3), tongues=w.get('tongues', ()), bright=dict(whole=1.07, damaged=.99, ruin=1.06).get(state, 1.06)); b.grain = V(.07, .36, .17), 1.5; hurt, ruin, flat = state != 'whole', state == 'ruin', state == 'rubble'; roof_ = [faded(dict(whole=.97, damaged=1.12, ruin=1.12).get(state, 1.), 3 + 4 * i, dict(whole=.62, damaged=.20).get(state, .45)) for i in range(4)]; spare = [sheet(BLUE, .6, 3), sheet(mix(YELLOW[None], BLUE, .4)[0], .8, 7), sheet(BROWN, .5, 11)]; decking = (plank(REDWOOD, 3, .3, streak=.7), plank(REDWOOD * .91, 4, .3, streak=.4), plank(REDWOOD * V(1.06, 1.12, 1.14), 5, .5, streak=.6)); wood = plank(REDWOOD * .85, 6, streak=.4); home = np.eye(4); brown = rgb(126, 98, 80)
    sun = .98 if hurt and not flat else 1.5 if flat else 1.; ends = boarded(brown * 1.2 * sun, 1.5, 9, second=rgb(158, 106, 70) * sun, much=.35, worn=.45, dark=.85, odd=.45, streak=.95); trim = plank(rgb(140, 98, 70) * sun, 5, .5, streak=.9)          # the boards that no fire has reached stand out bright from the black
    if flat: return riverh2_down(b, roof_, spare, decking, wood, patched, ends, trim)
    # Twice the same, turned half round: a deck round one corner, a gangway that goes down to the bank, a ladder, two poles to moor at. Of a hit house the gangway before its front lies on the ground in two pieces; in ruins that side has sunk, its deck has broken in the middle and hangs down at the right, its boards torn
    for s in (1, -1):
        lost, low = hurt and s < 0, 1.4 * (ruin and s < 0); T = put((0, 0, -low), about('z', 0 if s > 0 else 180)); b.on('body', lean=T); holes = [(x * s, y * s, r) for x, y, r in w.get('holes', ())]; near = lambda x0, x1, y0, y1: [q for q in holes if x0 - q[2] < q[0] < x1 + q[2] and y0 - q[2] < q[1] < y1 + q[2]]; spot = lambda M, *q: tuple(v_lean(M, V(*q)[None])[0])
        kept, torn = ((-12.5, 14.8), None) if not ruin else ((.6, 14.8), -6.4) if s < 0 else ((-12.5, .4), 7.6)
        b.deck(kept, (12.3, 17.3), 8.8, 2.4, decking, near(-12.4, 15, 12.4, 17.4), seed=3 + s); b.beams([((kept[0], 17.2, 7.9), (kept[1], 17.2, 7.9))] + [((14.8, 12.4, 7.9), (14.8, 17.2, 7.9))] * (kept[1] > 14), .9, wood)
        if torn: M = put((torn, 17.6, 6.9 if s < 0 else 7.6), turned(('x', -17), ('y', 14 if torn > 0 else -14), ('z', 13))); b.deck((-6.8, 6.8), (-2.5, 2.5), 0, 1.25, decking, left=.86, seed=8 + s, at=M, bed=False); b.beams([(spot(M, -6.8, y, -.8), spot(M, 6.8, y, -.8)) for y in (-2.1, 2.2)], .8, wood)
        if ruin and s < 0: b.deck((-3.1, 3.1), (0, 12.6), 0, 2.1, decking, [(2, 8, 2)], seed=7 + s, at=put((-15.4, 5.6, 8.4), turned(('x', -36), ('z', -4))), bed=False)
        else: b.deck((-18.6, -12.3), (5.2, 17.3), 8.8, 2.1, decking, near(-18.6, -12.4, 5, 17.4), seed=7 + s, snow=.3); b.beams([((-18.6, 5.3, 7.9), (-18.6, 17.2, 7.9)), ((-18.6, 17.2, 7.9), (-12.5, 17.2, 7.9))], .9, wood)
        b.deck((-3.1, 3.1), (0, 13.05), 0, 2.1, decking, [(2, 7, 2)] if lost else (), at=put((-15.5, 17.3, 8.8), turned(('x', -WAY))) if not lost else put((-15.8, 19.6, .9 + low), turned(('y', -3), ('z', 38))), seed=11 + s, bed=not lost, snow=.27)
        way, rungs = [((-18, 17.2, 7.9), (-18, 29.5, 4.7)), ((-13, 17.2, 7.9), (-13, 29.5, 4.7)), ((-13.2, 29.6, 5.2), (-13.2, 33, -2.)), ((-17.8, 29.6, 5.2), (-17.8, 33, -2.))], [((-17.8, 29.6 + .47 * i, 4.9 - i), (-13.2, 29.6 + .47 * i, 4.9 - i)) for i in range(1, 7)]
        if lost: L = put((-10.5, 29, .6 + low), turned(('z', -32))); way, rungs = [(spot(L, x, 0, 0), spot(L, x, 7.5, .2)) for x in (-2.3, 2.3)], [(spot(L, -2.3, .8 + 1.15 * i, .2), spot(L, 2.3, .8 + 1.15 * i, .2)) for i in range(6)]
        b.beams(way, .6, wood); b.beams(rungs, .42, wood); foot = -4 + low
        b.piles([(-18.2, 5.8, foot, 8.2), (-12.8, 6, foot, 8.2), (0, 16.6, foot, 8.2), (14, 16.6, foot, 8.2 if kept[1] > 14 else 5.6, .8 * (kept[1] < 14), 1.4 * (kept[1] < 14))] + ([(-12.6, 15.8, foot, 5., -1.4, 2.4)] if ruin and s < 0 else [(-18.2, 16.6, foot, 8.2), (-12.8, 16.6, foot, 8.2)]) + ([(-17.9, 29, -4, 5), (-13.1, 29, -4, 5)] if not lost else []), .75, pile(DARKWOOD * 1.3, wet=0), 7); b.piles([(-19.5, 28.5, foot, 20, -.4 * hurt, .6 * hurt) if not lost else (-25, 19.5, .6 + low, .9 + low, 6, 16.5), (12.4, 28, foot, 16, 1.6 * hurt, 1.2 * hurt)], .55, pile(DARKWOOD * 1.25, 7, wet=0), 7)
    tip = put((0, 0, 7.7), about('y', 3.5)) @ put((0, 0, -8.6)) if ruin else home; c = box(-12.3, 12.3, -12.5, 12.5); b.on('body', lean=home); b.piles([(x, y, -4, 8.4 if not ruin else 7.2) for x in (-11, 11) for y in (-7, 0, 7)], .75, pile(DARKWOOD * 1.3, wet=0), 7); b.on('body', lean=tip); b.add([panel(put((0, 0, 8.2)), box(-12.4, 12.4, -12.4, 12.4))], BED, fine=.3); b.beams([((x, -12.4, 7.9), (x, 12.4, 7.9)) for x in (-12, 12)], .9, wood)
    if 'leans' in w: b.on('body', lean=tip @ racked(*w['leans'], 9))
    inner = dict(inside=COAL) if ruin else {}; front = louvres if not hurt else void if ruin else smoulder
    for i, (a, e) in enumerate(((c[1], c[2]), (c[3], c[0]))):
        W = b.side(a, e, 23.6, 8.6, (), patched, [(18, 22, 5)] if ruin and i else (), trim=trim, **inner); hurt and b.shot(W @ put((17.5, 14.6, .12)), 3.1, patched, seed=3 + i)
        if b.manned: [b.shot(W @ put((u, z, .12)), r, patched, seed=7 + k + i) for k, (u, z, r) in enumerate(((3.6, 18.4, 1.7), (13.4, 17, 1.5), (21.6, 17, 1.9)))]
    for i, (a, e) in enumerate(((c[0], c[1]), (c[2], c[3]))):
        W = b.side(a, e, [(0, 23.6), (12.3, 30.8), (24.6, 23.6)], 8.6, [(12.3, 9.2, 4.8, 9.8, planked_door(4.8, 9.8, rgb(96, 78, 62)), .6) if not hurt else (12.8, 9.2, 6., 10.6, void, .5), (4.9, 12.9, 6.2, 5.6, front, .4), (19.7, 12.9, 6.2, 5.6, front, .4)], ends, [(19, 24, 5)] if ruin and i else (), trim=trim, **inner)
        if b.manned: [b.nailed(W @ put((u, 12.9, .3)), 6.2, 5.6, 4, round(u) + i) for u in (4.9, 19.7)]
    hurt or b.beams([((x - 3, y, z), (x + 3, y, z)) for x in (-7.4, 7.4) for y in (-12.55, 12.55) for z in (13.5, 14.9, 16.3, 17.7)], .62, plank(DARKWOOD, 3))          # the slats before its windows
    b.beams([((x * 12.45, y * 12.65, 8.6), (x * 12.45, y * 12.65, 23.5)) for x in (1, -1) for y in (1, -1)], 1.1, trim); b.beams([((-12.6, y * 12.75, z), (12.6, y * 12.75, z)) for y in (1, -1) for z in (23.3,)] + [((-12.4, y * 12.75, 11.9), (-2.9, y * 12.75, 11.9)) for y in (1, -1)] + [((2.9, y * 12.75, 11.9), (12.4, y * 12.75, 11.9)) for y in (1, -1)] + [((x * 12.55, -12.4, z), (x * 12.55, 12.4, z)) for x in (1, -1) for z in (9.4, 22.8)], .7, trim)
    held = b.lean
    if ruin:                                                             # what has come down inside lies in the doorway and in a window, grey
        for y, (x, x2) in ((-12.4, (-7.4, 7.4)), (12.4, (7.4, -7.4))): b.shards((.4, y, 9.2), (3.3, 2.6), 26, 6.2, (1.5, 3.6), RUBBLE, 3); b.shards((x, y, 12.6), (3., 1.2), 15, 4., (1.4, 3.2), RUBBLE, 4); b.shards((x2, y, 12.6), (2.6, .9), 7, 1.6, (1.2, 2.6), RUBBLE, 5)
    for s in (1, -1):                                                    # the little roof over the door: of a hit house it hangs askew from its last nail, and the door from one hinge
        if hurt: b.on('body', lean=held @ put((-3.2 * s, s * 12.9, 21.6 - 1.2 * ruin), turned(('x', -16 * s), ('y', 27 * s))) @ put((3.2 * s, -s * 12.9, -21.6)))
        b.tin(eave_x(s, (16., 20.6), (12.5, 22.4), 3.9), 1, 1, spare[:1], 5, .2, under=False, seed=5 + s); hurt or b.beams([((x, s * 12.8, 18.4), (x, s * 15.6, 20.4)) for x in (-3.3, 3.3)], .4, trim); b.on('body', lean=held)
        if hurt and not ruin: face_ = 0 if s < 0 else 180; b.boards([((3.5 * s, s * 14.3, 13.5), 9., ('x', 90), ('y', 84), ('z', 58 + face_))], 4.2, .35, (plank(rgb(124, 94, 68), 5),)); b.boards([((.2, s * 13.1, 13.4), 6.8, ('x', 90), ('y', 34), ('z', face_))], 1.5, .35, (plank(rgb(124, 94, 68), 6),))
    since = b.now()
    for s in (1, -1):
        b.tin(eave_y(s, (13.9, 22.9), (.1, 31.1), 13.8), 4, 2, roof_, 4, .24, seed=12 + s, gone=w.get('gone', ()) if s < 0 else (), loose=w.get('loose') if s < 0 else None, each=True, fine=.8)
        for y in (13.85, -13.85): b.verge((s * 13.8, y, 23.1), (0, y, 31.2), trim)
    b.ridge((0, -14, 31.4), (0, 14, 31.4), spare[1], 1.15, .8)
    if 'sunk' in w: b.bend(since, sunk(w['sunk'], 19 if not ruin else 23, 31))
    if ruin: bright = plank(rgb(206, 158, 106), 4, .2, streak=.5); b.beams([((-9.2, 2.2, 19), (-6.2, 5.2, 29.4)), ((-10.4, 1.6, 23.6), (-4.2, 6.2, 26.2)), ((-5.6, 8, 20), (-4.8, 6.6, 27))], .75, bright)          # a broken rafter stands in the hole
    b.drum((10.8, 14.2, 8.8), 1.35, 3.9, metal(rgb(118, 82, 62), rust=.9)) if not ruin else None; b.crate((-16.6, 7.6, 8.8), (2.8, 2.8, 2.4), 10, OCHRE * .85); ruin or b.crate((9.4, -14.6, 8.8), (2.4, 2.6, 2.), -14, REDWOOD)
    for s in (1, -1): x1 = .4 if ruin and s > 0 else 14.6; b.casts([(s * x, s * y) for x, y in box(-18.4 if s > 0 or not ruin else .8, x1, 12.4, 17.1)], (6.2, 7.3) if ruin and s < 0 else (7.6, 8.7)); (ruin and s < 0) or b.casts([(s * x, s * y) for x, y in box(-18.4, -12.4, 5.4, 12.4)], (7.6, 8.7)); hurt and s < 0 or b.cast.append(solid([[(s * x, s * y, z) for y, z in ((17.3, 8.5), (29.8, 5.2), (29.8, 4.6), (17.3, 7.9))] for x in (-18.3, -12.7)], 0)); hurt and s < 0 or b.casts([(s * x, s * y) for x, y in ((-20, 28), (-19, 28), (-19, 29), (-20, 29))], (-4, 19.6)); b.casts([(s * x, s * y) for x, y in ((11.9, 27.5), (12.9, 27.5), (12.9, 28.5), (11.9, 28.5))], (-4, 15.6))
    b.casts(box(-12, 12, -12.2, 12.2), (8.4, 23 - 1.8 * ruin)); prism(b, 13.5, 'y', [(-13.6, 22.6), (0, 30.6), (13.6, 22.6), (11, 22), (-11, 22)]) if not ruin else [b.cast.append(solid([[(x, y, z) for x, z in ((-13.4, 21.4), (0, top), (13.4, 21.), (11, 20.4), (-11, 20.4))] for y, top in ((s * 13.4, 29), (s * .3, 22.4))][::s], 0)) for s in (1, -1)]
    if hurt:
        b.on('body'); more = int(ruin); b.strew((17, 3, 0), (4, 8), 9 + 6 * more, seed=3, tin=spare[:1 + more]); b.cinders((16.6, 3), (4.5, 8), 2, .5 + .6 * more); b.strew((-4, 21, 0), (8, 3.5), 8 + 5 * more, seed=5); b.cinders((-3, 20.6), (8, 4), 4, .5 + .5 * more)
        if ruin: b.strew((-16, -8, 0), (4, 7), 10, seed=9, tin=spare[2:3]); b.cinders((-16, -8), (4.5, 8), 6, .9); b.cinders((-4, -23), (8, 4.4), 7, .8)
    return b
def riverh2_down(b, roof_, spare, decking, wood, skin, ends, trim):
    """It has come down off its piles. The front with its two windows, by which one knows it, leans back on what is behind it; the roof runs down from there into the heap, and its deck and both gangways lie about in pieces"""
    home = b.lean; b.tongues = [(-6.2, -10, 8.4, 2.9, 12.5), (8.8, -10, 8.4, 2.9, 12), (1.4, -10, 6.6, 2.4, 11.5)]; F = put((1.2, -12.6, 0), turned(('x', -19), ('y', 3.5))); b.on('body', lean=F)
    b.side((-12.3, 0), (12.3, 0), [(0, 11.4), (12.3, 18.4), (24.6, 11.4)], -3, [(4.9, 3.2, 6.2, 5.8, void, .5), (19.7, 3.2, 6.2, 5.8, void, .5), (12.4, -2.5, 5., 9.3, void, .5)], ends, trim=trim, inside=COAL)
    b.side((12.3, 0), (12.3, 15), [(0, 11.3), (4, 9.6), (7, 9.9), (11, 4.2), (15, 2.4)], -3, paint=skin, inside=COAL); b.side((-12.3, 13), (-12.3, 0), [(0, 1.5), (5, 5.2), (8, 8.9), (13, 11.3)], -3, paint=skin, inside=COAL)
    b.beams([((x, -.2, -3), (x, -.2, 11.3)) for x in (-12.4, 12.4)] + [((-12.5, -.25, 11.2), (12.5, -.25, 11.2)), ((-12.4, -.25, 2.3), (-2.9, -.25, 2.3)), ((2.9, -.25, 2.3), (12.4, -.25, 2.3))], .9, trim); b.on('body', lean=home)
    def down(P):
        x, y, z = P.T; t, h = np.clip((y + 14) / 28, 0, 1), (z - 22.9) / 8.2; low, rise = np.interp(t, (0, .3, .6, 1), (11.6, 8.2, 3.4, 1.5)), np.interp(t, (0, .3, .6, .8, 1), (7.6, 6.8, 4.2, 1.8, 3.)); return np.c_[x * (1 + .10 * t) + 1.2 + 2.6 * t * t, -10.6 + 2.3 * h + 29 * t + (y + 14 - 28 * t) + .8 * np.sin(x * .5) * t, low + h * rise + .7 * np.sin(x * .6 + 3 * t) * t]
    since = b.now()
    for s in (1, -1):
        b.tin(eave_y(s, (13.9, 22.9), (.1, 31.1), 13.8), 4, 2, roof_, 4, .24, seed=12 + s, each=True, fine=.8, gone=[(2, 1)] if s > 0 else [(2, 0)], loose={(0, 0): (.6, -2.2, .7, ('z', 11))} if s > 0 else {(1, 1): (-.5, -2.6, .8, ('z', -12))})
        b.verge((s * 13.8, -13.85, 23.1), (0, -13.85, 31.2), trim)
    b.ridge((0, -14, 31.4), (0, 14, 31.4), spare[1], 1.15, .8); b.bend(since, down)
    # What was its deck: one end of it still on a pile, the rest on the ground, charred
    decking = plank(REDWOOD * .8, 3), plank(CHAR * 1.1, 4), plank(REDWOOD * .6, 5)
    b.deck((-13, 11.5), (0, 5.4), 0, 2.6, decking, [(3, 2, 2.6)], at=put((-.6, -20.2, 3.), turned(('x', 5), ('y', 11), ('z', 3))), seed=4, bed=False); b.beams([((-13.4, -20.2, 5.), (10, -19.6, .4)), ((-13.2, -15.2, 5.4), (-13.6, -20.4, 5.))], .9, wood); b.piles([(-13, -19.8, -4, 4.8, -.3, .6), (-12.6, -15.6, -4, 5.2), (11, -20, -4, 1.4, 1.4, -.5), (13.6, 15, -4, 4.4, 1.2, .8), (-14, 14, -4, 3.6, -1., .6)], .75, pile(DARKWOOD * 1.3, wet=0), 7)
    b.deck((-3.1, 3.1), (0, 13), 0, 2.1, decking, [(2, 7, 2.4)], at=put((11.5, -19, 1.1), turned(('x', -2), ('z', -142))), seed=12, bed=False); b.deck((-3.1, 3.1), (0, 15), 0, 2.1, decking, [(-2, 4, 2.2)], at=put((-15.5, 6, 1.4), turned(('x', 3), ('z', 14))), seed=13, bed=False)
    b.beams([(v_lean(L, V(*q)[None])[0], v_lean(L, V(*r)[None])[0]) for L in (put((9.5, -32, .6), turned(('z', 32))), put((-20, 23, .6), turned(('z', -20)))) for q, r in (((-2.3, 0, 0), (-2.3, 6, .2)), ((2.3, 0, 0), (2.3, 6, .2)), *(((-2.3, .8 + 1.3 * i, .2), (2.3, .8 + 1.3 * i, .2)) for i in range(4)))], .45, wood)
    b.piles([(-12.4, -27.5, -4, 15.5, .6, .8), (15, 28, -4, 13, 3.4, 2.8), (19.4, 28.4, -4, 18, .6, -.8), (23, -36, .6, .9, -7, 17)], .55, pile(DARKWOOD * 1.25, 7, wet=0), 7)
    b.cinders((2, 3), (17, 15), 3, 1.6); b.strew((4, 13, .5), (13, 8), 14, seed=4, high=2.4, tin=spare[:1])
    for i, (x, y, rx, ry) in enumerate(((17, 3, 5, 10), (-2, -22, 11, 5), (-17, -3, 5, 8))): b.cinders((x, y), (rx, ry), i + 1, .7); b.strew((x, y, 0), (rx, ry), 9, seed=i + 11, tin=spare[i:i + 1] if i != 1 else ())
    b.cast.append(solid([[(x, y, z) for x, z in points] for y, points in ((-9.5, [(-11.5, 10.6), (1, 16.8), (13, 10.6), (13, -1), (-11, -1)]), (16, [(-12, .8), (3, 3), (16, .8), (16, -1), (-12, -1)]))], 0)); b.casts(box(-12.5, 0, -19.6, -15.2), (-1, 3.8)); return b

KINDS = kinds(cbnshack=shack, cbnriverho=riverho, cbnriverh2=riverh2)
SIZE = 512
