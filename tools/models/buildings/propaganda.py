# China's propaganda center: a pagoda of three storeys with eight sides on a stone terrace, each of its brown roofs smaller than the one below, the two lower ones edged in the army's colour; red posts, a railing of crossed bars, a broad stair with a red runner; two long red banners on its top and painted boards along its lower roof; beside it a low hall with a gate under a roof of the same kind, a steel machine on top of it behind a railing; on the other side a mast with three great horns and two green cloths, a large painted board before it; a fence of bamboo behind.
# The hall's gate is propaganda_door.py.
from buildings.propaganda_parts import *
from buildings.warfactory_china_parts import Eaves, covering, crossed, grimy, hips, moulding, oblong, rafters, slabs, sticks, struck, waved
from buildings.warfactory_china_parts import seal as sign_
from buildings.supply_china_parts import covered
from buildings.kit import scorch as tongues

REPLACES = {s: [f'nbpcenter{k}{n}' for n in (('', '_s', '_n', '_ns') if not k else ('', 's', 'n', 'ns'))] for s, k in (('whole', ''), ('damaged', '_d'), ('ruin', '_e'))}
# What goes of the game's beside all that is solid: railings, horns and fence are none. Its beams and pools of light by night stay, and its red lamp.
HIDDEN = {'whole': ['BOX32', 'MESH11', 'OBJECT01', 'OBJECT03', 'NBPTOWER', 'NBPTOWER2', 'BOX26', 'BOX1375'] + [f'BOX{i}' for i in range(1377, 1382)], 'damaged': ['OBJECT01', 'OBJECT07', 'MESH11', 'RAIL', 'NBPTOWER'], 'ruin': ['OBJECT01', 'OBJECT02', 'OBJECT07']}
PLOT = [(-36.4, -59.5), (8, -59.5), (18, -56.6), (26.6, -50.4), (32.8, -42.4), (36.2, -33.5), (37.4, -24), (37.4, 5.8), (28.4, 15.8), (28.4, 25), (37.4, 32), (37.4, 68.8), (-36.4, 68.8)]
X, Y, GROUND, FLOOR = 0, -8.45, 1., 4.4                                  # the middle of the pagoda; the yard; the terrace
EAVE, INNER, WALLS = oblong((-18.3, 17.2), (25.6, 62.6), (9.2, 6.)), oblong((-11.2, 10.5), (30.2, 57.5), (5.6, 3.7)), oblong((-15.4, 14.6), (28.2, 59.4), (7.6, 5))      # the hall
MX, MY = -18.8, -48.7                                                    # the mast
LOOK_ = {'whole': dict(bright=.8), 'damaged': dict(bright=.84, dusty=.35), 'ruin': dict(bright=.82, dusty=.35)}
# What has been hit. Fire and smoke of the game's come out of the same places.
# Holes in the roofs, (x, y, radius): the lower one of the pagoda, the one above it, the one on top, that of the hall
HOLES = {'whole': ((), (), (), ()), 'damaged': ([(19.6, 1.4, 5), (19.4, -15.6, 6.2), (2.6, -28.6, 5.2), (-16.4, 4.2, 5), (-19.5, -15, 3.8)], [(9.6, -18.6, 4.8), (-2.4, -21, 3.4), (-10.6, -2.6, 3.8)], [(5, -12.6, 2.9)], [(14, 34.5, 5), (13.4, 52.6, 4), (-13.4, 50, 4.4)]),
         'ruin': ([(20, -1, 9), (12.4, -20.6, 6.), (4, -31, 5.5), (-9.6, 13.9, 5.5), (-20, -16, 4.5)], [(6, -18.4, 6), (11.5, -9, 5), (-10.6, -4, 4)], [(4.6, -12.4, 3.6)], [(13.5, 46, 7.5), (12, 33.5, 6.5), (-6, 60.5, 5)])}
# Walls that are broken down, (x, y, radius, height): of the pagoda below and above, of the hall, the fence, the terrace's edge
WALL = {'whole': ((), (), (), ()), 'damaged': ((), [(10.6, -17, 5.4, 24.4)], [(13.5, 32, 7, 14.4)], [(-35.9, 30, 9, 2.6), (-35.9, -42, 6, 4.5), (4, 68.4, 6.5, 3)]),
        'ruin': ([(15, -18.5, 8.5, 7)], [(8.6, -18, 7, 23)], [(12, 30.5, 8, 6)], [(-35.9, 23, 15, 2.2), (-35.9, -32, 10, 2.6), (-12, 68.4, 12, 2.3)])}
# Where it has burnt: (x, y, z, radius)
BURNT = {'whole': [], 'damaged': [(19, 0, 19, 9), (22, 2, 10, 9), (12.5, -24.6, 20, 8), (15, -27, 9, 8), (7.6, -19.5, 29, 6), (-14, -14, 21, 7), (-8, 6, 21, 7), (14, 34.5, 18, 7), (15, 33, 8, 8), (-3.6, 48.5, 22, 8), (-14, 52, 18, 7), (-7, -2, 30, 7), (9, -3, 30, 6), (0, -8, 40, 4.5), (-8, 30, 18, 6), (MX, MY, 45, 5), (MX + 3, MY - 3, 12, 6), (-10, -50, 9, 6), (-36, 30, 4, 12), (-36, -42, 4, 8), (4, 68, 4, 9), (14, -50, 0, 9), (30, 43, 1.5, 8), (26, 60, 0, 9), (-26, 20, 0, 9), (0, 21, 17, 5)],
         'ruin': [(19, -3, 18, 12), (16, -22, 18, 13), (22, -10, 7, 12), (4, -31, 18, 8), (-10, 14, 18, 9), (-20, -16, 18, 8), (7, -18, 27, 9), (0, -8, 39.5, 5), (-8, -6, 30, 7), (14, 44, 18, 10), (12, 33, 14, 10), (4.6, 46.6, 21, 8), (-7, 60, 18, 8), (-14, 42, 18, 7), (14, 50, 7, 9), (MX, MY, 14, 8), (17, -51, 2, 8), (-2, -50, 1, 9), (-36, 23, 3, 17), (-36, -32, 3, 12), (-12, 68, 3, 13), (31, -18, 0, 11), (28, 43, 1.5, 12), (26, 62, 0, 11), (-25, 14, 0, 12), (20, 24, 0, 9), (0, -40, 2, 8)]}
dent = lambda *pits: lambda x, y: sum(deep * np.exp(-((x - u) ** 2 + (y - v) ** 2) / wide) for u, v, deep, wide in pits)      # (x, y, how deep, how wide)
SAG = {'whole': (None,) * 4, 'damaged': (dent((21, -18, 4.2, 120), (1, -31, 1.8, 60)), dent((10, -18, 3.2, 62)), dent((4, -14, 1., 40)), dent((15, 33, 2.4, 90), (14, 54, 1.2, 50))), 'ruin': (dent((19, -17, 4.2, 150)), dent((9, -17, 2.8, 70)), None, dent((15, 40, 3.2, 110)))}
CHAR, RUBBISH = lacquer(rgb(74, 50, 40)), heavy(rgb(160, 146, 118), None)
up_ = lambda holes, z: [(x, y, z, r) for x, y, r in holes]

stones = rubble(rgb(198, 166, 112) * 1.12, (3.1, 1.9))
coping = heavy(rgb(206, 194, 162) * 1.08, None)
# Windows out of which it has burnt: (x, y, height, half the width, how high the soot goes)
FLAMES = [(18.5, 2, 9, 3, 17), (14, -20, 9, 3, 17), (5, -27, 9, 2.5, 17), (-6, -27, 10, 2, 17), (9, -17, 24, 2.4, 29), (12.4, -6, 24, 2, 29), (-3, -21, 24, 2, 29), (6, -14, 33, 2, 38), (-6, -14, 34, 1.6, 38), (11, 30, 9, 3, 16), (14.6, 34, 10, 2.5, 16), (-15.4, 46, 10, 2.5, 16)]
def pale(top):
    plain = heavy(PALE * 1.2, (7.6, 9), top, 5, .3)
    def paint(c):
        plain(c)
        if HURT[0] == 'whole': return
        tongues(c, 7., FLAMES, .8 if HURT[0] == 'damaged' else 1.); n = cloud(np.c_[np.arctan2(c.y - Y, c.x - X) * 4, c.z * .22, c.z * 0], .55, 11, 3); up = c.z > 20; c.lay(.93 * up * step(.34, .52, n), SOOT * 1.15); c.lay(.5 * up, rgb(86, 76, 66))      # the two upper storeys are black, as people know them
        c.lay(.85 * (c.N[:, 2] > .7), rgb(70, 60, 52))
    return paint
def smoky(paint, low, high):
    """The same paint; where the house is hit, soot has climbed it from the ground (`sooty`)."""
    coat = paint if callable(paint) else lacquer(paint)
    def skin(c): coat(c); HURT[0] == 'whole' or sooty(c, low, high, 1., 3, .32)
    return skin
def burnt_over(c, least, size=.26, seed=45):
    """Black patches where fire has gone over something level. least: below .5 more than half of it."""
    k = step(least - .04, least + .07, cloud(c.P, size, seed, 3)); c.col = c.col * (1 - .3 * step(least - .16, least, cloud(c.P, size, seed, 3)))[:, None]; c.lay(.93 * k, SOOT * (.8 + .8 * cloud(c.P, .8, seed + 3, 2))[:, None]); c.lies -= .8 * k; c.bare = np.maximum(c.bare, k)
def frosted(paint, much=.7, seed=3):
    """The same paint, with snow or sand on it as a soft veil (`leaning` goes with it)."""
    def skin(c): paint(c); veil(c, much * (1 if HURT[0] == 'whole' else .85), np.c_[c.P[:, 0] * .22 + .06 * c.P[:, 1], c.P[:, 1] * .4], seed, .9)
    return skin
def char(c, much=1.):
    """Patches where the fire has gone over a roof."""
    c.lay(.8 * much * step(.47, .6, cloud(c.P, .13, 37, 3)), rgb(52, 46, 42)); c.col = c.col * (1 - .25 * much * c.all)[:, None]
HURT = ['whole']
def TILES(c):
    """Snow slides down the rows of tiles in streaks: near the top of each roof it is white, at the eaves one still sees what the roof is made of."""
    covered(rgb(142, 80, 52))(c); c.lies[:] = 0; row = dice(np.floor(c.t / 2.15)[:, None], 5); gap = np.exp(-((np.abs(c.t / 2.15 % 1 - .5) - .5) * 2.15 / .3) ** 2); c.col = c.col * (1 - .4 * gap)[:, None]
    strewn(c, .1 + .04 * np.clip(c.s, 0, 9), np.c_[c.t * .5 + 2.3 * row, c.s * .09], 5, .4 - .018 * np.clip(c.s, 0, 11)); c.lies -= .5 * gap; HURT[0] == 'whole' or char(c, .7 + .3 * step(23, 28, c.z))
def EAVES_(c): lacquer(rgb(184, 132, 88))(c); c.lies -= .3; HURT[0] == 'whole' or char(c, .8)
SASH = lacquer(rgb(118, 56, 42))
red = lacquer(rgb(158, 44, 34))
def rows(at):
    """Tiles with rows of golden studs, so far up the slope."""
    def paint(c):
        TILES(c); on = sum(band(q, q + .95, c.s, .06) for q in at) * step(.7, .6, np.abs(c.t / 2.7 % 1 - .5) * 2); c.lay(on * (1 if HURT[0] == 'whole' else .6), rgb(255, 204, 48) * 1.05); c.lies -= on
    return paint
LAMPS, WOOD_ = LAMPLIGHT * V(.9, .92, .72), .42                              # yellow lamps, as in all of China's houses by night; how wide the frame of a window is
@functools.cache
def shine(wide, high, panes, lit):
    """Glass in a red wooden frame, which is painted: a frame of its own would take a tenth of the file. By night the picture of what shines has only two points a unit, so bars and frame shine too, or the whole window is dull. A lit one stays lit after the fire, with soot on its glass."""
    def fill(c, u, v):
        glass(c, u - WOOD_, v - WOOD_, wide, high, panes, lit, LAMPS); d = np.minimum(np.minimum(u, wide + 2 * WOOD_ - u), np.minimum(v, high + 2 * WOOD_ - v)); on = step(WOOD_ + .05, WOOD_ - .05, d); HURT[0] == 'whole' or c.lay(.8 * step(.46, .6, cloud(c.P, .5, 9, 2)), DARK * .7); c.lay(on, rgb(128, 62, 46), .7)
        if lit: c.glow = LAMPS * (1 - .28 * (c.glow.max(1) < .6 * LAMPS.max()) - .3 * on)[:, None]; c.bare = c.all * 1.
        else: c.glow = c.glow * 0
    return fill
def pane_(side, at, wide, low, high, panes, lit=True):
    """A window flush with the wall: its pale sides would be seen from above, and not the dark glass."""
    return window(side, at, wide + 2 * WOOD_, low - WOOD_, high + WOOD_, panes, deep=.12, frame=0)._replace(fill=shine(wide, high - low, panes, lit))
def sharper(b, since, fine=2.):
    """The windows among the pieces since then get more room in the picture."""
    for p in b.pieces[since:]:
        if all(len(sh.at) == 4 and np.ptp(sh.flat, axis=0).max() < 10 for sh in p.sheets): p.fine = fine
def lamplit_(paint, r, much=.15, far=4.5):
    """By night the windows throw their light onto the roof before them, which begins r from the middle of the pagoda."""
    def skin(c): paint(c); c.glow = c.glow + c.col * V(1., .8, .3) * (much * np.exp(-(np.maximum(far_from(c, r), 0) / far) ** 2))[:, None]
    return skin

# ---------------------------------------------------------------- the pagoda
class Roof(Eaves):
    """Its net is fine only where a hole is to be torn into it."""
    holes = ()
    def steps(o, i, torn, each=4.5):
        plain = super().steps(i, ()); long = np.linalg.norm(o.A[(i + 1) % o.n] - o.A[i])
        if i not in torn: return plain
        s = np.linspace(0, 1, int(long / 1.9) + 1); near = lambda q, k: any(abs((V(x, y) - o.A[i]) @ o.d[i] - q * long) < r * k + 1.5 for x, y, r in o.holes); s = np.array([q for q in s if near(q, 1.25)]); return np.unique(np.r_[0, [q for q in plain if not len(s) or np.abs(s - q).min() * long > 2.], s, 1])
def roof_(b, n, low, z0, high, z1, edge=.75, stud=None, lift=1., r=.55):
    """n: which of the four in HOLES. edge: how wide the army's colour lies on it, or None."""
    holes, sag, since = HOLES[b.state][n], SAG[b.state][n], len(b.pieces); o = Roof(low, z0, high, z1, 1.3, lift, sag); o.holes = holes; cut = struck(o, holes) if holes else (); at = [(*q[:2], z0 + .4 * (z1 - z0) - (sag(*q[:2]) if sag else 0), q[2]) for q in holes]; w = (edge or .8) * {'whole': 1, 'damaged': 1.45, 'ruin': 2.5}[b.state]; skin = lambda paint: torn(paint, at)
    tiles_ = rows(stud) if stud else TILES; covering(b, o, skin(lamplit_(tiles_, {0: 12.4, 1: 7.9}[n], far=6) if n < 2 else tiles_), torn=cut); edges = len(b.pieces); moulding(b, o, 0, [(0, -.85), (.15, .45), (-w, .7), (-w - .1, .1)], skin(banded if edge else EAVES_), torn=cut); edge and moulding(b, o, 0, [(-w - .05, .55), (-w - 1.05, .3)], skin(EAVES_), torn=cut); hips(b, o, r, EAVES_, n=4)
    if holes: torn_away(b, since, at, 1 + n); torn_away(b, edges, [(x, y, z, r * (.95 if b.state == 'damaged' else .74)) for x, y, z, r in at], 2 + n, 3); rafters(b, o, holes, 3.4, .34, .9, CHAR, 3 + n)
    steeper(b, since); return o
def embers(b, n, z, deep=1.2):                                            # in the ruin none of it may hang in the air beyond the wall
    """What fell into the holes of a roof: grey rubble and tiles that one sees from above, up to just below the boards."""
    for i, (x, y, r) in enumerate(HOLES[b.state][n]): u, v = (V(x, y) - (X, Y)) * .97 + (X, Y) if n < 3 else (x, y); low = z - (SAG[b.state][n](u, v) if SAG[b.state][n] else 0) * .8; k = min(1, 14.5 / math.hypot(u - X, v - Y)) if b.state == 'ruin' and n == 0 else 1; u, v, r = (u - X) * k + X, (v - Y) * k + Y, r if k == 1 else min(r, 4.4); shards(b, (u, v, low), (r * .8, r * .8), 4 + int(r * .7), (1.5, 3.4), GREY_, 90 + 7 * n + i, deep); shards(b, (u, v, low + .5), (r * .7, r * .7), 2, (1.4, 2.6), TILES, 95 + 7 * n + i, deep)
GREY_ = lambda c: (c.lay(c.all, rgb(172, 168, 160), .9), np.multiply(c.col, (.55 + .8 * cloud(c.P, .6, 3, 2))[:, None], out=c.col), np.subtract(c.lies, .6, out=c.lies))
def soft_post(): return lathe([(-.2, 1.25), (.9, 1.2), (1., .8), (12.2, .74), (12.3, 1.05), (12.9, 1.05)], 8, 0)
def post_skin(c): lacquer(rgb(164, 46, 34))(c); c.lay(step(.95, .85, c.a), rgb(196, 180, 146)); c.lay(band(1.7, 2.2, c.a, .05) + band(11, 11.5, c.a, .05), GILT)
def eaves_piece(c):
    """A length of a roof's edge that has come down: the army's colour outside, tiles behind it, half burnt."""
    covered(rgb(122, 70, 46))(c); on = step(.15, -.05, c.b); c.lay(on, ARMY * 1.15, team=True); burnt = step(.53, .64, cloud(c.P, .32, 77, 3)); c.lay(.9 * burnt, SOOT * 1.2); c.bare = .8 * on * (1 - burnt); c.lies -= .6
def pagoda_(b):
    plate_ = len(b.pieces); b.stack(eight(X, Y, 26.1), [(-1, 0), (3.7, .15)], stones); b.stack(eight(X, Y, 26.3), [(3.6, 0), (FLOOR, 0)], lambda c: (coping(c), joints(c, (4.4, np.hypot(c.x - X, c.y - Y), 0), dark=.14), veil(c, .7, np.c_[c.x * .25, c.y * .25], 12, 1.), c.lay(.5 * step(4., .5, far_from(c, 18.5)) * (c.N[:, 2] > .8), rgb(92, 82, 54)), HURT[0] == 'whole' or burnt_over(c, .5, .17, 61)), fine=.8)
    leaning(b, plate_); low_, high_ = WALL[b.state][:2]; k = b.state; ruin = k == 'ruin'; half = 18.5 * TURN; since = len(b.pieces); b.walls(eight(X, Y, 18.5), (FLOOR - .3, 18), 1.2, [pane_(i, half + q, 3.3, 5.9, 13.4, (1, 2), not (b.hurt and (i, q) in ((1, 0), (2, 4.9), (4, -4.9)))) for i in range(8) for q in (-4.9, 0, 4.9) if i != 6 or q] + [door(6, half, 5, FLOOR, 13, rgb(140, 40, 30), 'double', frame=.7)], low_, paint=pale(17), trim=SASH, inside=DARK * 2); sharper(b, since)
    near = [(x, y, r * 1.2) for x, y, r in HOLES[k][0] if math.hypot(x - X, y - Y) > 18] + [(21.5, -18, 13 + 2.5 * ruin)] * b.hurt; beam_round(b, eight(X, Y, 19.1), (16, 17.6), 1., red, [(x, y, r * 1.1) for x, y, r, _ in low_]); beam_round(b, eight(X, Y, 24.1), (16.3, 17.5), .9, red, near); corners = eight(X, Y, 23.8); lost = {'whole': (), 'damaged': (0,), 'ruin': (0, 1)}[k]
    b.share(soft_post(), post_skin, [put((x, y, FLOOR), UP) for i, (x, y) in enumerate(corners) if i not in lost]); [lantern(b, (*(V(X, Y) + (V(x, y) - (X, Y)) * 1.065), 16.6), .85) for i, (x, y) in enumerate(corners) if i in {'whole': (0, 1, 6, 7), 'damaged': (6, 7), 'ruin': (6,)}[k]]
    gone = {'whole': {}, 'damaged': {0: (1,), 7: (0,)}, 'ruin': {0: (0, 1), 7: (0, 1), 1: (0,), 5: (1,)}}[k]
    for i in range(8):
        if i != 6 and len(gone.get(i, ())) < 2: crossed(b, corners[i], corners[(i + 1) % 8], (FLOOR, 9), 2, .32, 1.8 if (i % 2 == 0 or i == 7) and i not in gone else 0, gone.get(i, ()))
    roof_(b, 0, eight(X, Y, 26), 17.9, eight(X, Y, 12.6), 21.1, .75, (2.6, 11.2)); embers(b, 0, 18.1)
    if b.hurt:                                                           # what one sees through the holes: a burnt ceiling, and what fell down
        b.add([grid(np.stack([np.array([(*p, 17.9 - 2 * ruin) for p in (eight(X, Y, r) * 2)[:9]]) for r in (18, 12)]), np.broadcast_to(V(0, 0, 1.), (2, 9, 3)))], rgb(46, 39, 33)); [shards(b, (x * 1.12, (y - Y) * 1.12 + Y, FLOOR), (r * .8, r * .8), 4 + 9 * ruin, (1, 2.8), TILES if i % 2 else RUBBISH, 30 + i, 1.) for i, (x, y, r) in enumerate([q for q in near if q[2] < 12][:3])]
    beam_round(b, eight(X, Y, 12.9), (20.4, 21.6), 1., EAVES_, [(x, y, r * .9) for x, y, r, _ in high_]); half = 12.4 * TURN; since = len(b.pieces); b.walls(eight(X, Y, 12.4), (20, 28.6), 1., [pane_(i, half + q, 3., 22.5, 26.9, (1, 2), (q < 0) == (i % 2 == 0) if not b.hurt else (i, q) not in ((1, -2.5), (4, 2.5))) for i in range(8) for q in (-2.5, 2.5)], high_, paint=pale(28), trim=SASH, inside=rgb(70, 60, 50)); sharper(b, since)
    if ruin:                                                             # the middle storey is open at its corner
        b.floor(eight(X, Y, 11.6), 21.9, rgb(50, 42, 35)); shards(b, (6, -15, 22.2), (7, 6), 13, (1.8, 4.2), GREY_, 3, 2.); shards(b, (8, -17, 22.4), (7, 7), 9, (1.4, 3.6), TILES, 41, 2.6); bars(b, [((3, -12, 22.5), (13, -21, 27)), ((11, -11, 22.5), (4, -20, 26.5)), ((6, -9, 23), (13, -17, 25))], .42, CHAR, 4)
        x, y, *_ = low_[0]; b.heap((x + 3, y - 3, FLOOR - .5), (9, 8), 2.4, RUBBISH, 4); shards(b, (x + 4, y - 4, FLOOR), (11, 10), 24, (1.5, 4.2), heavy(rgb(206, 190, 156), None), 42, 3.4); shards(b, (28, -28, GROUND), (6, 8), 8, (1.2, 3.2), TILES, 43, .2); b.bent([(x - 7, y - 1, 9), (x + 2, y + 9, 9)], 2, 3.2); bars(b, [((15, -12, 5), (25, -24, 13)), ((24, -15, 5), (16, -25, 12)), ((12, -24, 5), (27, -19, 9))], .5, CHAR, 4)
        b.bar((30.8, -20.6, 1.9), (34.4, -12.4, 1.8), [(-1., -.95), (.5, -.9), (4., -.3), (3.3, .2), (.3, .5), (-1., .75)], eaves_piece, fine=1.2); b.bar((34.2, -12.2, 1.6), (34.9, -7.2, 2.1), [(-1., -.95), (.5, -.9), (2.8, -.3), (2.1, .2), (.3, .5), (-1., .75)], eaves_piece, fine=1.2)      # a length of the eaves with the army's colour, broken in its middle, lies in the yard
        # The corner under the red board still hangs on: a broken post, and charred beams from the wall and from the terrace; the post beside it leans out, bare, where the roof is gone
        x, y = corners[0]; b.on('body', lean=put((x - .4, y - .4, FLOOR), turned(('x', 4), ('y', 5)))); b.round([(-.2, 1.25), (.9, 1.2), (1., .8), (9.3, .74), (9.9, .3)], put((0, 0, 0), UP), post_skin, 8, w=0); b.on('body', lean=put((31, -27.5, GROUND + .7), turned(('y', 88), ('z', 64)))); b.round([(0, .4), (.4, .76), (3.6, .74), (3.7, 1.05), (4.3, 1.05)], put((0, 0, 0), UP), post_skin, 8, w=0)
        x, y = corners[1]; b.on('body', lean=put((x, y, FLOOR), turned(('y', 27), ('z', 14)))); b.add(soft_post(), post_skin, put((0, 0, 0), UP)); b.on('body'); sticks(b, [((10.6, -24.4, 12.2), (18.6, -27.2, 14.9)), ((15.4, -19.6, 8.6), (22.4, -21.6, 13.7)), ((17.6, -25.2, FLOOR), (20.6, -25.6, 14.2))], .6, CHAR, 5)
    elif b.hurt:                                                         # the corner of the roof has lost its post, and hangs
        b.floor(eight(X, Y, 11.6), 22, rgb(40, 34, 30)); bars(b, [((5, -14, 22.5), (13, -20, 27)), ((11, -11, 22.5), (6, -20, 27.5))], .42, CHAR, 4); x, y = corners[0]; b.on('body', lean=put((x - .2, y - .6, FLOOR), turned(('x', 9), ('y', 13)))); b.round([(-.2, 1.25), (.9, 1.2), (1., .8), (7.6, .76), (8.3, .3)], put((0, 0, 0), UP), post_skin, 8, w=0); b.on('body', lean=put((31.5, -27.5, GROUND + .7), turned(('y', 88), ('z', 64)))); b.round([(0, .5), (.4, .76), (5.6, .74), (5.7, 1.05), (6.3, 1.05)], put((0, 0, 0), UP), post_skin, 8, w=0); b.on('body')
    b.hurt and b.floor(eight(X, Y, 13), 26.6, rgb(40, 34, 30), fine=.5); roof_(b, 1, eight(X, Y, 15.5), 28.8, eight(X, Y, 8), 30.7, .7, (2.2, 5.6), .9, .5); embers(b, 1, 28.6); beam_round(b, eight(X, Y, 8.3), (30.2, 31.2), .8, EAVES_)
    half = 7.9 * TURN; b.state == 'damaged' and b.on('body', lean=put((X, Y, 29.2), turned(('x', 5.5), ('y', 5.5))) @ put((-X, -Y, -30)))      # the storey on top sinks towards the same corner
    since = len(b.pieces); b.walls(eight(X, Y, 7.9), (30 - .8 * b.hurt, 37.6 - .9 * ruin), .9, [pane_(i, half, 3., 31.9 - .2 * ruin, 36.3 - .7 * ruin, (1, 2), not (ruin and i == 2)) for i in range(8)], paint=pale(37), trim=SASH); sharper(b, since); ruin and b.on('body', lean=put((X, Y, 36.8), turned(('x', 5), ('y', 6))) @ put((-X, -Y, -37.5))); roof_(b, 2, eight(X, Y, 9.7), 37.5, eight(X, Y, .8), 41, None, (1.9,), .8, .42); k == 'damaged' and (b.floor(eight(X, Y, 7.4), 37, rgb(44, 37, 32)), embers(b, 2, 37.4, .6)); b.round([(0, 1.7), (.7, 1.7), (1., 1.1), (1.8, .9), (1.9, 0)], put((X, Y, 40.6), UP), GILT, 12, w=.1); b.on('body')
    ruin and b.floor(eight(X, Y, 7.4), 37, rgb(44, 37, 32))
def stair(b):
    """Broad steps with a red runner between two low walls."""
    def skin(c): heavy(rgb(206, 198, 176), None)(c); c.lies -= .75; c.lay(step(3.4, 3.2, np.abs(c.x - X)) * (c.z > 1.1), rgb(178, 36, 28)); c.lay(band(2.75, 3.1, np.abs(c.x - X), .05) * (c.z > 1.1), GILT); HURT[0] == 'whole' or burnt_over(c, .47)
    y = Y - 26; treads(b, X, y, -90, 15.4, 6.6, 3.5, GROUND - .1, 4, skin)
    for s in (1, -1): b.bar((X + s * 8.5, y + .4, 0), (X + s * 8.5, y - 7.4, 0), [(-.85, -.5), (.85, -.5), (.85, 4.1), (-.85, 4.1)], smoky(coping, .5, 5.5)); b.round([(0, 1.), (.5, 1.25), (1.5, 1.25), (2.2, .7), (2.5, 0)], put((X + s * 8.5, y - 6.3, 4.1), UP), smoky(stones, 3, 8), 12, w=.1)
def flags(b):
    wood = lacquer(TIMBER); b.rod((X, Y, 39), (X, Y, 57.2), .5, wood, 8); b.box((-7.8, 7.5), (Y - .45, Y + .45), (53.5, 54.3), wood, w=.15); b.round([(0, .5), (.3, .8), (.9, .6), (1.1, 0)], put((X, Y, 56.4), UP), GILT, 10, w=.1)
    for first, rest in ((1, [(3.77, -8.18, 53.5), (3.77, -8.97, 49.05), (3.77, -10.53, 44.89), (3.77, -12.2, 40.9)]), (4, [(-4.33, -8.18, 53.5), (-4.33, -8.47, 48.99), (-4.33, -8.54, 44.55), (-4.33, -7.6, 40.2)])):
        (functools.partial(tattered, seed=first + (b.state == 'ruin'), least=.72) if b.hurt else hanging)(b, {f'BANNERE0{first + i}': p for i, p in enumerate(rest[:-1])} | {None: rest[-1]}, 6.3, (1, 0), cloth(CLOTH_RED * (1 - .18 * b.hurt), 6.3, 13.4, sign='column', burnt={'whole': 0, 'damaged': .3, 'ruin': .55}[b.state] * (1 if first == 1 else .6)))

# ---------------------------------------------------------------- the hall and the way between both
def gateway(plan, y0, y1):
    """The outline of the hall as a path that begins and ends beside its gate, which lies ahead. Its sides are then: 0 beside the gate, 1 ahead to the left, 2 left, 4 behind, 6 right, 7 ahead to the right, 8 beside the gate."""
    return [(plan[2][0], y1), *plan[3:], *plan[:3], (plan[2][0], y0)]
def hall(b):
    ruin, bites = b.state == 'ruin', WALL[b.state][2]; since = len(b.pieces); b.walls(gateway(WALLS, 35, 51.8), (-.5, 17.4), 1.3, [pane_(i, q, 2.8, 6.8, 13, (1, 2), False) for i, where in ((6, (4, 10.8)), (2, (4, 10.8)), (4, (4, 9, 14)), (7, (4.5,)), (1, (4.5,))) for q in where], bites, closed=False, paint=pale(16), inside=DARK * 2, trim=SASH); sharper(b, since); b.walls(gateway(oblong((-16, 15.1), (27.6, 60), (7.8, 5.2)), 34.1, 52.7), (-.5, 4.4), 1., closed=False, paint=stones); b.box((13.3, 14.6), (34.9, 51.9), (13.9, 17.4), pale(16))
    beam_round(b, oblong((-16, 15.2), (27.6, 60), (7.8, 5.2)), (15.6, 17), 1., red, [(x, y, r * 1.05) for x, y, r, _ in bites] + [(15.2, 45, 11)] * ruin); b.floor(WALLS, GROUND + .05, DARK * 1.5)
    roof_(b, 3, EAVE, 17.2, INNER, 19.9, .75, None, .9); embers(b, 3, 17.6); flat = len(b.pieces); beam_round(b, INNER, (19.2, 20.5), .9, EAVES_, [(x, y, r) for x, y, r in HOLES['ruin'][3][:2]] if ruin else ()); hole = [ragged(7, 44, (4.5, 9), 5)] if ruin else []; b.floor(INNER, 19.8, frosted(heavy(rgb(96, 92, 80), (6.5, 6.5)), .5, 15), hole); leaning(b, flat)
    if b.hurt: b.floor(oblong((-14, 13), (30, 58), (7, 4.6)), 16.4 if not ruin else 12, rgb(44, 37, 32)); [shards(b, (x + 4.5, y, GROUND + .4), (4, r), 6 + 9 * ruin, (1, 2.8), TILES if i else RUBBISH, 50 + i, .5) for i, (x, y, r) in enumerate(HOLES[b.state][3][:2])]
    if ruin: b.heap((14, 30.5, GROUND), (7, 6), 3.6, RUBBISH, 6); shards(b, (15, 30, GROUND), (9, 7), 13, (1.5, 3.8), heavy(rgb(206, 190, 156), None), 53, 2.4); bars(b, [((7, 38, 13), (17, 31, 17)), ((12, 36, 12), (9, 27, 15)), ((6, 50, 13), (14, 42, 18.5))], .45, CHAR, 4)
    # The steel machine on its roof, and the railing round it
    iron = steel(rgb(150, 154, 156), .25)
    def top(c): iron(c); HURT[0] == 'whole' or c.lay(.8 * step(.36, .58, cloud(c.P, .16, 13, 3)), SOOT * 1.3); c.lies[:] = 0; strewn(c, .2, np.c_[c.x * .16, c.y * .2], 8, .4 if HURT[0] == 'whole' else .5); joints(c, (4.4, c.y, 43.6), (6, c.x, -.6), dark=.25); on = (c.N[:, 2] > .8) * band(-4.6, 3.4, c.x, .1) * band(45, 50.4, c.y, .1); c.lay(on * (.35 + .55 * ridges(c.x, 1.3)), DARK); c.lay(.5 * (np.abs(c.N[:, 2]) < .5) * band(20.4, 21.8, c.z, .1) * ridges(c.t, 1.5), DARK)
    box_ = len(b.pieces); b.on('body', lean=put((-.6, 43.6, 18.6), turned(('y', 13), ('x', -5))) @ put((.6, -43.6, -20.4)) if ruin else None); b.box((-6.7, 5.4), (34.8, 52.4), (19, 22.3), top, top=.35); b.on('body'); leaning(b, box_); plan = oblong((-10.7, 10), (30.7, 57), (5.4, 3.6))
    for i, n in enumerate((2, 1, 3, 1, 2, 1, 3, 1)): i in {'whole': (), 'damaged': (1,), 'ruin': (0, 1, 2, 3)}[b.state] or crossed_(b, plan[i], plan[(i + 1) % 8], (20, 23.2), n)
    if b.hurt: b.on('body', lean=put((9.4, 33.5, 20.2) if not ruin else (19, 56, 1.6), turned(('x', 62 if not ruin else 84), ('z', -52 if not ruin else 20)))); crossed_(b, (-3.5, 0), (3.5, 0), (0, 3.2), 1); b.on('body')
    for s in (1, -1): b.box((13.6, 16), (43.4 + s * 9.4 - 1, 43.4 + s * 9.4 + 1), (-.5, 15.6), steel(rgb(140, 140, 136), .25))
    b.box((13.4, 16.2), (33, 53.8), (13.9, 15.9), steel(rgb(150, 150, 146), .25))
def crossed_(b, a, e, z, bays):
    """The dark railing of crossed bars on a roof."""
    a, e = V(*a), V(*e); q = np.linspace(0, 1, bays + 1); at = lambda t, h: (*(a + (e - a) * t), h); (lo, hi), wood = z, lacquer(rgb(112, 76, 62)); sticks(b, [(at(0, hi), at(1, hi)), (at(0, lo + .6), at(1, lo + .6))] + [(at(t, lo - .3), at(t, hi)) for t in q[:-1]], .3, wood); sticks(b, [r for s, t in zip(q, q[1:]) for r in ((at(s, lo + .6), at(t, hi)), (at(s, hi), at(t, lo + .6)))], .2, wood, 3)
def link(b):
    if b.state == 'ruin': b.on('body', lean=put((3, 21.5, 7.2), turned(('y', 46), ('x', 9), ('z', 8))) @ put((0, -21.6, -16)))          # it has come down
    sheet_ = len(b.pieces); b.box((-9.3, 8.6), (16.8, 26.4), (15.7, 16.7), lambda c: (waved(rgb(150, 154, 156), 1.9)(c), c.lies.__imul__(0), veil(c, .75, np.c_[c.x * .6, c.y * .1], 4, .9), c.lay(.3 * step(.5, .7, cloud(c.P, .2, 8, 2)), rgb(96, 84, 70)))); [b.box(x, (16.8, 26.4), (15.6, 17.1), banded) for x in ((-9.8, -9.), (8.3, 9.1))]; b.on('body'); leaning(b, sheet_)
def ramp(b):
    def skin(c):
        heavy(rgb(166, 157, 134), None)(c); veil(c, .5, np.c_[c.y * .3, c.x * .1], 6, 1.); up = c.N[:, 2] > .8; joints(c, (6.2, c.x, 15), dark=.16); u, v = c.y - 43.35, 24.5 - c.x; side = np.abs(u); c.lay(.5 * up * band(6.4, 8.4, side, .1) * step(.45, .55, np.abs(((c.x + side) / 2.6) % 1 - .5) * 2), rgb(110, 102, 90)); c.lay(.7 * up * band(38, 43.5, c.x, .1) * step(.45, .55, np.abs((c.y / 3.) % 1 - .5) * 2), rgb(126, 64, 46)); sign_(c, u, v, 5.2, up)
    way_ = len(b.pieces); b.hull([(12, 1.5), (39, 1.5), (44.9, .1), (44.9, -2), (12, -2)], (34.1, 52.6), skin); leaning(b, way_)

# ---------------------------------------------------------------- the mast, the boards, the walls
def mast(b):
    """In ruins it has broken off its foot and lies across the yard, its head before the stair."""
    k, ruin = b.state, b.state == 'ruin'; b.stack(area_(MX - 6.4, MX + 6.4, MY - 6.4, MY + 6.4), [(0, 0), (2.1, .2)], smoky(stones, 1, 7)); b.stack(area_(MX - 5.2, MX + 5.2, MY - 5.2, MY + 5.2), [(1.6, 0), (17.6, 2.7)], smoky(heavy(PALE * .94, (30, 5), 17, 5, .5), 1.6, 12.5))
    M = put((MX, MY, 17.4)) if not ruin else put((-7.6, -49.3, 3.4), turned(('y', 88.5), ('z', -5))); at = lambda z: M @ put((0, 0, z - 17.4)); skin = lambda c: (steel(rgb(190, 188, 178), .2 + .3 * b.hurt)(c), c.lay(band(0, .5, (c.a - 2) % 8, .05) * (c.a > 2), rgb(150, 52, 40)), b.hurt and (sooty(c, 17, 35, 1., 3, .4) if not ruin else c.lay(.9 * step(.42, .56, cloud(c.P, .3, 3, 3)), SOOT * 1.2)))
    b.round([(0, 2.1), (.9, 2.1), (1., 1.), (27, .78), (27, 0)] if not ruin else [(0, 0), (0, .95), (27, .78), (27, 0)], M @ put((0, 0, 0), UP), skin, 12, w=.1); drum(b, at(43.6), 3.7, 2.7, lacquer(rgb(66, 86, 50)))
    if ruin: b.round([(0, 2.1), (.9, 2.1), (1., 1.), (4.2, .95), (4.2, 0)], put((MX, MY, 17.4), turned(('y', -90), ('x', 7))), skin, 12, w=.1); b.bent([(MX + .4, MY, 21)], 4, 2.4)
    for i, t in enumerate((0, 120, 240)):
        if ruin and i == 0: bell(b, put((22.5, -43, 3.2), turned(('y', -28), ('z', 64))), 4.3, 2.85, .5, 7, rim=1.22); continue
        bell(b, at(44.9) @ put((3.2 * math.cos(math.radians(t)), 3.2 * math.sin(math.radians(t)), 0), turned(('y', 4 if not b.hurt or i == 1 else 48), ('z', t))), 4.3, 2.85, .4 * b.hurt, i, rim=1.22)
    cap(b, at(46.1), 2.2, 2.6); aerial(b, at(48.6), 16.2 if not ruin else 11, (.3, .1), (15.9,) if not ruin else ())
    if not ruin: b.rod((-28.9, MY, 36.3), (-8.8, MY, 36.3), .3, TIMBER * 1.4, 6)
    else: a = (at(36.3) @ (0, 0, 0, 1))[:3]; b.rod(a + (1.6, -9, -1.9), a + (-1.2, 7.5, .6), .3, TIMBER * 1.4, 6)
    burnt = {'whole': 0, 'damaged': .4, 'ruin': .5}[k]
    if not ruin: [(functools.partial(tattered, seed=ord(name)) if b.hurt else hanging)(b, {f'BANNER{name}0{i + 1}': (x, MY - .03, z) for i, z in enumerate((35.96, 32.51, 29.08))} | {None: (x, MY, 25.5)}, 5.9, (1, 0), cloth(wide=5.9, burnt=burnt * f, lit=.9)) for name, x, f in (('A', -12.03, 1), ('B', -25.56, .5))]
    else: draped(b, {'BANNERA01': (6.55, -51.78, 2.67), 'BANNERA02': (3.3, -50.6, 2.7), 'BANNERA03': (.08, -49.42, 2.68), None: (-3.2, -48.2, 2.2)}, 5.9, (.34, .94), cloth(wide=5.9, burnt=burnt))
# Painted boards: (x, y, height of the middle, degrees, wide, high, what is on it). No writing and nobody's face: a horn that calls over red hills, rhombs for luck, waves
SIGNS = [(-10.1, -47.9, 9.9, 0, 17.6, 9.4, 'call'), (-14.2, -28.8, 24.4, -135, 7, 6.4, 'hills'), (-5.3, -33, 24.2, -90, 7, 6.6, 'waves'), (4.4, -33, 24, -90, 9.6, 5.8, 'sun'), (16.5, -27.4, 24.8, -45, 11, 7.4, 'luck')]
# Those that have fallen lie in the yard with their faces up, where people know them: the board of the stair's corner, in ruins the large one too, over the front edge of the yard
LYING = {'whole': {}, 'damaged': {3: put((19.6, -38.6, 1.75), turned(('x', 3), ('y', -2), ('z', 35)))}, 'ruin': {3: put((4.6, -56.4, 1.9), turned(('x', 2), ('y', 3), ('z', 35))), 0: put((32.2, -36.4, 1.95), turned(('x', -3), ('y', 2), ('z', 100)))}}
# What the fire has done to each of them: broken off at its edge, burnt through, burnt black, each (x, y, radius) from its middle. What people know it by stays
EATEN = {'damaged': {0: ([(8.8, -4.7, 2.7), (-3.4, 4.7, 1.3)], [(4.3, -1.9, .95), (-6.7, 2.3, .75), (1.3, 3., .6)], [(-1.9, -3.2, .5), (7.6, 3.6, .35), (-7.5, -1.9, .6), (2.3, .2, .3), (-4.4, 3.4, .25)]), 1: ([(3.5, 3.2, 1.7)], [(-1.4, .4, .6)], [(1.2, -1.4, .5), (-2.4, -2.1, .4)]),
                     2: ([(-3.5, 3.3, 1.5)], [(1.5, 1., .6)], [(-1.2, -1.6, .5), (2.6, -2.2, .45)]), 3: ([(4.8, 2.9, 2.)], [(-2.6, -.9, .75), (1.7, -1.5, .5)], [(-3.7, 1.5, .5), (.2, 1.9, .5), (3.2, .2, .45)]), 4: ([(-5.5, -3.7, 1.6)], [(4.1, 2.3, .55)], [(-4.5, 2.1, .4), (.4, -2.8, .3), (4.8, -1.9, .45), (-1.7, 3., .25)])},
         'ruin': {0: ([(-8.8, 4.7, 3.2), (8.8, -1.6, 1.8)], [(3.4, -2.3, 1.), (-5.4, .3, .85), (.7, 3.1, .7)], [(-1.7, -3.2, .6), (7.4, 3.7, .35), (-7.3, -2.4, .7), (2.5, .2, .35), (-3.1, 3., .3), (6.1, -3.5, .5)]), 1: ([(3.5, 3.2, 2.1)], [(-1.4, .4, .7)], [(1.2, -1.4, .5), (-2.4, -2.1, .5)]),
                  2: ([(-3.5, 3.3, 1.8)], [(1.5, 1., .7)], [(-1.2, -1.6, .6), (2.6, -2.2, .5)]), 3: ([(-4.8, -2.9, 2.2)], [(2.4, 1., .8), (-1.3, 1.6, .5)], [(3.7, -1.5, .5), (.2, -1.9, .5), (-3.4, 1.7, .5)]), 4: ([(-5.5, -3.7, 1.9), (5.5, 2.9, 1.2)], [(3.6, -2.5, .6)], [(-4.5, 2., .45), (.3, 2.9, .3), (-1.6, -2.9, .35)])}}
def on_eaves(b, p):
    """The place on the sagging eaves of the lower roof below p, on the side that looks to the front right."""
    n, t = V(math.sqrt(.5), -math.sqrt(.5)), V(math.sqrt(.5), math.sqrt(.5)); q = V(X, Y) + n * 25. + t * ((V(*p[:2]) - (X, Y)) @ t); return V(*q, 18. - SAG[b.state][0](*q))
def boards_(b):
    frame_ = smoky(steel(rgb(206, 204, 196), .15), 0, 11)
    for n, (x, y, z, turn, w, h, what) in enumerate(SIGNS):
        t = math.radians(turn); M = on_wall((x, y, z), (math.cos(t), math.sin(t))); move_ = {'damaged': {0: (0, 0, 0, -6, 0), 4: (0, -.6, .9, -17, -18)}, 'ruin': {4: (.2, -4.7, -.3, -17, -20)}}.get(b.state, {}).get(n)
        if move_: u, v, d, roll, tip = move_; M = M @ put((u, v, d), turned(('z', roll), ('x', tip)))
        M = LYING[b.state].get(n, M); first = len(b.pieces); board(b, M, w, h, painted(what, w, h, {1: 1.2, 2: 1.2, 3: 1.45, 4: 1. if b.hurt else 1.25}.get(n, 1.)), *(EATEN[b.state][n] if b.hurt else ())); at = lambda u, v, d: (M @ (u, v, d, 1))[:3]
        if n in ((1, 2, 3) if b.hurt else (1, 2, 3, 4)) and n not in LYING[b.state]:                   # upright they stand in the shade of a match and would be as dark as the roof: they take the light of a slope
            for sh in b.pieces[first].sheets: sh.normal = unit(np.asarray(sh.normal, float) + M[:3, :3].T @ V(0, 0, .75))
        if n in LYING[b.state]: n or sticks(b, [((-10.1, -38.6, 0), (-8.3, -36.9, 13.6)), ((-10.1, -57.2, 0), (-9.2, -58.4, 7.2)), ((21.6, -47.4, 1.7), (29.6, -51.9, 2.1))], .42, frame_, 5)
        elif n == 0: b.rods([(at(s * (w / 2 + .35), -z - .5, 0), at(s * (w / 2 + .35), h / 2 + .6, 0)) for s in (1, -1)], .42, frame_, 6)
        else: sticks(b, [(at(s * w * .4, -h / 2, -.4), at(s * w * .4, -h / 2 - 3.4, -.4) if not (n == 4 and b.hurt) else on_eaves(b, at(s * w * .4, -h / 2, 0))) for s in (1, -1)] + [(at(s * w * .4, h * .2, -.3), at(s * w * .4, -h * .42, -3.6 - h * .2)) for s in (1, -1)], .26, frame_, 4)
    if b.state != 'ruin':                                                # the narrow green bed before the stair, in a kerb of stone
        for x, y in (((9.3, 9.9), (-57.9, -43.4)), ((11.7, 12.3), (-57.9, -43.4)), ((9.9, 11.7), (-57.9, -57.3)), ((9.9, 11.7), (-44, -43.4))): b.box(x, y, (.6, 1.75), coping, w=.12)
        b.box((9.9, 11.7), (-57.3, -44), (.6, 1.95), lambda c: (c.lay(c.all, rgb(66, 128, 44) if not b.hurt else rgb(74, 88, 40), .95), blotch(c, 1.35, .6, .7, 7), blotch(c, 1.2, .8, 1.5, 9), c.lies.__isub__(.55)), w=.3)
    hedge = lambda c: (c.lay(c.all, rgb(74, 104, 44) if not b.hurt else rgb(74, 78, 42), .95), blotch(c, 1.25, .7, .5, 7), blotch(c, 1.15, .85, 1.3, 9)); [b.box((-9.7 + 1.1 * s, -9.7 + 1.1 * s + 1.7), (-56.6, -39.8), (.6, 2.5 - .5 * (s > 0)), hedge, w=.45, top=.2) for s in (-1.6, .5)]
def painted(what, w, h, bright=1.):
    CREAM, AMBER, SCARLET = rgb(250, 236, 196), rgb(240, 170, 56), rgb(206, 36, 26)
    def paint(c):
        u, v = c.a, c.b; d = np.minimum(w / 2 - np.abs(u), h / 2 - np.abs(v)); c.lay(c.all, SCARLET if what not in ('waves', 'sun') else rgb(238, 234, 218), .75); on = step(-.05, .05, d - (.75 if what != 'sun' else .45))
        if what == 'call':                                               # rays of sound out of a great red horn, a hill below
            x, y = u + w * .3, v + h * .06; t = np.degrees(np.arctan2(y, x)); c.lay(on, CREAM); c.lay(on * step(-.15, .15, np.sin(np.radians(t) * 15)) * (x > 0), AMBER); k = np.clip(x / (w * .24), 0, 1); horn = step(.08, -.08, np.abs(y) - h * (.06 + .24 * k ** 2)) * band(-w * .02, w * .24, x, .08); hill = h * (-.28 + .09 * np.sin(u / w * 7 + .6)); c.lay(on * step(.08, -.08, v - hill), SCARLET * .8); c.lay(on * band(-.5, 0, v - hill - .1, .08), GILT)
            c.lay(on * np.maximum(horn, step(.08, -.08, np.maximum(np.abs(x + w * .05) - w * .05, np.abs(y) - h * .11))), rgb(176, 28, 22)); c.lay(on * step(.08, -.08, np.hypot((x - w * .235) / .35, y) - h * .27), rgb(74, 18, 16)); c.lay(on * step(.08, -.08, star(u - w * .32, v - h * .2, h * .15)), SCARLET)
        elif what == 'luck': r = np.minimum(h * .27, w * .17); q = np.min([np.abs(np.abs(u - s) + np.abs(v) - r) for s in (-.55 * r, .55 * r)], 0) / 1.41; p = np.abs(np.abs(np.abs(u) - w * .33) + np.abs(v) - r * .55) / 1.41; c.lay(on * np.maximum(step(.34, .2, q), step(.3, .18, p)), rgb(255, 236, 190)); c.lay(band(.12, .62, d, .06), rgb(250, 244, 228))
        elif what == 'sun': c.lay(on, rgb(255, 208, 48)); far, near = v + h * .2 - h * .11 * np.sin(u / w * 9), v + h * .33 - h * .08 * np.sin(u / w * 11 + 2); c.lay(on * step(.1, -.1, far), rgb(222, 62, 34)); c.lay(on * step(.1, -.1, near), rgb(176, 26, 22)); c.lay(on * band(-.05, .3, near, .06), rgb(255, 226, 120)); c.lay(on * step(.08, -.08, star(u - w * .2, v - h * .24, h * .15)), SCARLET)
        elif what == 'waves': k = np.abs((v + .5 * np.sin(u * 2.1)) % 2.1 - 1.05); c.lay(on, rgb(250, 246, 226)); c.lay(on * step(.42, .28, k), rgb(38, 140, 84)); c.lay(band(.1, .7, d, .06), rgb(38, 130, 78))
        else: c.lay(on, rgb(232, 232, 186)); c.lay(on * step(.1, -.1, v + h * .08 - h * .1 * np.sin(u / w * 6)), rgb(122, 164, 72)); c.lay(on * step(.1, -.1, v + h * .26 - h * .08 * np.sin(u / w * 8 + 2)), rgb(70, 122, 54)); c.lay(on * step(.08, -.08, star(u, v - h * .26, h * .15)), rgb(206, 60, 30)); c.lay(band(.1, .7, d, .06), rgb(70, 122, 54))
        blotch(c, 1.05, .9, .2, 3); c.col = c.col * bright; c.lies -= 1; HURT[0] == 'whole' or np.maximum(c.bare, .9, out=c.bare)
    return paint
def back(b):
    bites, ruin = WALL[b.state][3], b.state == 'ruin'; reeds(b, [(13., 68.4), (-35.9, 68.4), (-35.9, -59.2)], 11, bites=bites)
    for at, out, wide, high in (((-36.7, 47.2, 6.3), (-1, 0), 20, 5), ((-36.7, -23.6, 5.8), (-1, 0), 11, 6.2), ((-7.2, 69.1, 5.8), (0, 1), 26, 6.8)):
        if not any(math.dist(at[:2], q[:2]) < q[2] * .9 + wide * .4 for q in bites): banner(b, on_wall(at, out), wide, high, .5 * b.hurt)
    for n, (x, y, r, _) in enumerate(bites): shards(b, (x + 2 * (x < -30), y - 2 * (y > 60), GROUND), (3, r * .9) if x < -30 else (r * .9, 3), 6 + 6 * ruin, (1.2, 3.4), planks(CANE * .8, .8), 60 + n)
    if ruin:                                                             # a length of it has fallen into the yard
        b.on('body', lean=put((-35, 24, 1.4), turned(('y', 83), ('z', 4)))); b.walls([(0, 11), (0, -12)], (0, 10), .5, closed=False, bites=[(0, 11, 6, 3), (0, -12, 5, 4)], paint=lambda c: (c.__dict__.update(t=c.a), bamboo(1.35, 4)(c), np.multiply(c.col, 1.15, out=c.col))); bars(b, [((.5, y, 0), (.5, y, 10.6)) for y in (-10, 0, 9)], .45, TIMBER * 1.5, 4); b.on('body')

# ---------------------------------------------------------------- the yard
ring_ = lambda x, y, r: lambda c: np.max([(c.x - x) * n[0] + (c.y - y) * n[1] for n in (side_of(i)[0] for i in range(8))], 0) - r
def far_from(c, r): return ring_(X, Y, r)(c)
def uneven(a, e, least, most, seed):
    """Where one stone ends and the next begins, from a to e."""
    g = np.random.default_rng(seed); at = [a]
    while at[-1] < e: at.append(at[-1] + g.uniform(least, most))
    return np.array(at) if at[-1] - e < least / 2 else np.r_[at[:-2], e + most]
# The stones of the yard: rings round the terrace, each (from, to, from the terrace's edge), and where one stone ends and the next begins; a way from the stair to the front; the kerb
RINGS = [(q0, q1, 26.3 + (q0 + q1) / 2, uneven(-np.pi * (26.3 + (q0 + q1) / 2), np.pi * (26.3 + (q0 + q1) / 2), *long, seed)) for q0, q1, long, seed in ((.4, 9., (6.2, 10.4), 4), (9., 17.4, (7, 11.5), 5), (17.4, 27, (7.5, 12), 8))]
WAY, KERB = uneven(-62, -30, 4.2, 7.6, 6), uneven(-np.pi * 44, np.pi * 44, 5.5, 8.5, 9)
def ground(c):
    """Worn grey stone: old flagstones in rings round the terrace up to a pale kerb at the front edge, a way of them from the stair; behind, round the hall, plates of unlike size; dirt where they meet a wall. Snow and sand lie stone by stone, never in clouds, and the joints stay dark through all of it."""
    base = rgb(142, 142, 120); near_edge = ways([PLOT])(c.P[:, :2]); d = slabs(c, base, (12.6, 10.4), 6); q, t = far_from(c, 26.3), np.arctan2(c.y - Y, c.x - X); c.lay(.5 * step(.42, .16, d), rgb(78, 71, 56))
    c.lies[:] = 0; strewn(c, .1, np.c_[c.x * .09 + .05 * c.y, c.y * .26], 23, .5); c.lies -= .9 * step(.7, .3, d); inner = (near_edge > 2.6) * (c.y < 20.); gaps = 0 * c.all
    for n, (q0, q1, r, at) in enumerate(RINGS): on = inner * (q > q0) * (q <= q1); gaps = np.maximum(gaps, flagstones(c, on, t * r, q - q0, at, q1 - q0, rgb(160, 160, 132) * (1, .94, .9)[n], (rgb(66, 64, 47), rgb(82, 79, 61), rgb(86, 82, 64))[n], seed=3 + 4 * n, gap=.5, loose=(1.1, .6, .6)[n], frost=(.36, 1.05)))
    way = (c.x > -8.3) * (c.x < 8.6) * (c.y < -42.9) * (near_edge > 2.6); gaps = np.maximum(gaps * (1 - way), flagstones(c, way, c.y, c.x + 8.3, WAY, (0, 8.9, 16.9), rgb(152, 151, 124), rgb(70, 67, 51), seed=7, gap=.55, frost=(.32, 1.))); flagstones(c, 1. * (near_edge <= 2.6), t * 44, near_edge + .9, KERB, 3.75, rgb(172, 168, 140), rgb(84, 79, 62), seed=12, gap=.35, loose=.2, frost=(.85, 1.25))
    box = lambda x0, x1, y0, y1: np.maximum(np.maximum(x0 - c.x, c.x - x1), np.maximum(y0 - c.y, c.y - y1)); near = np.min([q, box(-16, 15.1, 27.6, 60), box(MX - 6.4, MX + 6.4, MY - 6.4, MY + 6.4), c.x + 35.4, np.where(c.x < 13, 68 - c.y, 99)], 0); c.lay(.55 * step(3.6, .3, near + 3 * (cloud(c.P, .16, 31, 2) - .5)), rgb(84, 76, 48)); c.lay(.16 * step(.56, .72, cloud(c.P, .06, 41, 2)), rgb(104, 94, 62))
    c.lies += .45 * step(2.6, .5, near) * (1 - gaps)
    if HURT[0] != 'whole': part = 1 - .8 * step(20, 27, c.x) * step(0, -8, np.abs(c.y + 10) - 24) * (HURT[0] == 'damaged'); c.lay((.42 if HURT[0] == 'damaged' else .6) * part * step(.42, .62, cloud(c.P, .07, 17, 4)), rgb(66, 62, 54)); c.lay(.4 * part * step(.55, .7, cloud(c.P, .5, 19, 2)), rgb(40, 37, 34)); c.col = c.col * .92
    for n, (x, y, r, turn) in enumerate(SCARS[HURT[0]]): a = math.radians(turn); u, v = (c.x - x) * math.cos(a) + (c.y - y) * math.sin(a), (c.y - y) * math.cos(a) - (c.x - x) * math.sin(a); ash(c, np.hypot(u / 1.3, v) / r, n + 1)
# What shells have burnt into the yard: (x, y, radius, degrees: where to)
SCARS = {'whole': [], 'damaged': [(24, -24, 6, 40), (10, -51, 11, 170), (29, 60, 10, 10), (-24, 24, 10, 90), (-28, -36, 7, 0), (22, 22, 6, 90)], 'ruin': [(30, -18, 13, 60), (12, -50, 13, 170), (28, 61, 12, 10), (-24, 16, 11, 90), (-28, -32, 8, 30), (18, 22, 7, 0), (-4, 64, 6, 180), (30, 38, 7, 20)]}
def shade(b):
    """The simple body that throws the shadow, a little inside of all walls. In ruins what has fallen throws none, and the roofs only where they still stand, so that light falls in."""
    ruin = b.state == 'ruin'; rise = lambda *rings: b.cast.append(solid(rings, 0)); ring = lambda r, z: [(*p, z) for p in eight(X, Y, r)]; rest = lambda r, z: [(X, Y, z)] + [(*p, z) for p in eight(X, Y, r)[2:7]]; oct_ = lambda x, y, cut, z: [(*p, z) for p in oblong(x, y, cut)]; near = rest if ruin else ring
    b.casts(eight(X, Y, 25), (-1, 4)); b.casts(eight(X, Y, 17.8), (4, 19 if not ruin else 15)); rise(near(24.6, 17.2), near(24.6, 18.2), near(12, 20.4)); rise(near(12, 20), near(12, 28)); rise(near(14.4, 28.2), near(14.4, 29), near(7.4, 30.2)); rise(ring(7.4, 30), ring(7.4, 36.6)); ruin or rise(ring(8.7, 37), ring(8.7, 37.7), ring(.6, 40.4))
    b.casts(oblong((-14.6, 13.8), (29, 58.6), (7.4, 4.8)), (-1, 17 if not ruin else 12)); low = oct_((-17.2, 16.1 if not ruin else 2), (26.7, 61.5), (8.8, 5.8), 16.6), oct_((-17.2, 16.1 if not ruin else 2), (26.7, 61.5), (8.8, 5.8), 17.4), oct_((-11.2, 10.5 if not ruin else 1), (30.2, 57.5), (5.6, 3.7), 19.4); rise(*low); ruin or b.casts(area_(-6.2, 5, 35.2, 52), (19, 22)); ruin or b.casts(area_(-9, 8.3, 16, 27), (15.8, 16.5))
    rise(area_3(MX, MY, 4.9, -1), area_3(MX, MY, 2.2, 17.2)); ruin or (b.casts(eight(MX, MY, .7), (17, 46)), b.casts(eight(MX, MY, 3.2), (43.9, 46)), b.casts(eight(MX, MY, 1.7), (46, 49)), b.casts(area_(-10.3, -9.9, -56.4, -39.4), (5.4, 14.3)), b.casts(area_(-28.8, -8.9, MY - .2, MY + .2), (36.1, 36.5)), [flat_cast(b, (x, MY, 35.9), (x, MY, 25.6 + 2.6 * b.hurt), 5.9, (1, 0)) for x in (-12.03, -25.56)])
    for a, e in (((-35.9, -59), (-35.9, 68.4)), ((-35.9, 68.4), (12.8, 68.4))):
        a, e = V(*a), V(*e); free = [all(np.linalg.norm(a + (e - a) * t - q[:2]) > q[2] * .9 for q in WALL[b.state][3]) for t in np.linspace(0, 1, 41)]
        for n, m in np.nonzero(np.diff(np.r_[0, free, 0]))[0].reshape(-1, 2): p, q = (a + (e - a) * t / 40 for t in (n, m - 1)); m - n > 1 and b.casts(area_(min(p[0], q[0]) - .2, max(p[0], q[0]) + .2, min(p[1], q[1]) - .2, max(p[1], q[1]) + .2), (-1, 10.6))
    b.casts(area_(X - .35, X + .35, Y - .35, Y + .35), (40, 56.5)); [flat_cast(b, (x, Y - .4, 53.5), (x, Y - 2.4, 41.5 + 3 * b.hurt), 6.3, (1, 0)) for x in (3.77, -4.33)]      # the banners on top of it
    for x, y, z, turn, w, h, _ in SIGNS[1:3 if b.hurt else 5]: t = math.radians(turn); d, n = V(-math.sin(t), math.cos(t)) * w * .47, V(math.cos(t), math.sin(t)) * .2; p = V(x, y); b.casts([p - d + n, p + d + n, p + d - n, p - d - n], (z - h * .46, z + h * .46))
def area_3(x, y, r, z): return [(x + a * r, y + e * r, z) for a, e in ((1, 1), (-1, 1), (-1, -1), (1, -1))]

def unsnowed(b):
    """Where it has burnt neither snow nor sand lies, or the black would be gone."""
    plain = b.painter
    def painter(paint):
        if getattr(paint, 'clean', False): return paint
        coat = plain(paint)
        def skin(c):
            coat(c)
            for x, y, z, r in b.soot: c.lies -= .9 * step(1.2, .6, np.linalg.norm(c.P - V(x, y, z), axis=1) / r + .5 * (cloud(c.P, .2, 40, 2) - .5))
        skin.clean = skin.done = True; return skin
    b.painter = painter
def make(state='whole'):
    b = Building(heavy(), state, hidden=HIDDEN[state], pages=2); b.quality = (88, 80) if state == 'whole' else (74, 66); b.soot = list(BURNT[state]); b.look |= dict(side=.95, deep=.3) | LOOK_[state]
    HURT[0] = state; b.slab(PLOT, GROUND, 2.5, ground, fine=.95); leaning(b, 0); b.hurt and (grimy(b, .6 if state == 'damaged' else .66), unsnowed(b)); pagoda_(b); stair(b); flags(b); hall(b); link(b); ramp(b); mast(b); boards_(b); back(b)
    if b.hurt: n = 1 + (state == 'ruin'); [b.litter((x, y, GROUND), r, k * n, (1, 2.6), (rgb(196, 180, 148), rgb(120, 80, 54), SOOT * 1.6, rgb(150, 148, 142)), 70 + i) for i, (x, y, r, k) in enumerate(((26, -22, 11, 9), (4, -50, 12, 7), (30, 30, 7, 5), (28, 58, 8, 5), (-26, 8, 8, 5)))]
    shade(b); return b
