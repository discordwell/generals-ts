# China's internet center: a house with eight sides under two roofs of boards, a railed walk between them, the upper one in a band of the army's colour, with a railed crown and two aerials on top; two long wings at right angles to each other, in green frames with golden horns; between them a mossy yard with two red boards, slabs that lead to the door and a round sign.
# With its first upgrade the outer half of both wings' roofs slides towards the middle: below it lie the rooms of the hackers, out of which the dishes rise (internet_china_dish.py). With the second one the floor of the crown sinks, and a tower rises (internet_china_tower.py); that form of the house is internet_china_up.py.
from buildings.silo_china_parts import *
from buildings.supply_china_parts import burnt_floor, fires, planks_, scorched

kinds = lambda *ups: {s: [f'nbintcnt{u}{n}' if u or k else f'nbintcnt{n and "_" + n}' for u_ in ups for u in [f'{u_}{k}' if u_ else k and f'_{k}'] for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
REPLACES = kinds('', '_a2')
EVENLY = True                                                            # evenly.py: snow lies soft on its plate and its crown, and not in flakes
PLOT = [(-34, -45.3), (16.3, -45.3), (46, -15.6), (46, 34.9), (8.4, 34.9), (-1.3, 44.4), (-43.7, 44.4), (-43.7, 2.5), (-34, -7.3)]
X, Y = -17, 17.7                                                         # the middle of the house with eight sides
GROUND = 1.5
WINGS = {'ROOF_RGT': 0, 'ROOF_LFT': -90}                                 # the part that slides, and which way its wing looks. A wing is built along X from the middle of the house: near half, frame, outer half
NEAR, MID, END = 24.4, 40.3, 59.5
HALF = 10.6
def spot(part, x, y, z=0.):
    """From a place in a wing to one on the plot."""
    return (X + x, Y + y, z) if WINGS[part] == 0 else (X + y, Y - x, z)
around = lambda degrees, r, z=0.: (X + r * math.cos(math.radians(degrees)), Y + r * math.sin(math.radians(degrees)), z)
# What has been hit. Holes: in the upper and the lower roof of the house (degrees, how far from its middle, radius), in both halves of the wings' roofs (along the wing, to its left, radius); storey, walls: where walls are broken down (.., radius, height); rail, crown: bays of the railings that are gone
WOUNDS = {
    'whole': {},
    'damaged': dict(high=[(-58, 13.2, 4.6), (158, 13.4, 4)], low=[(-24, 22.2, 4.8), (112, 22.4, 4)], rail={7: (0,), 2: (1,)}, crown={0: (0,)},
                    near={'ROOF_LFT': [(34.4, 3, 4.8)], 'ROOF_RGT': [(36, -7.4, 3.6)]}, out={'ROOF_LFT': [(54, 6.6, 4.4)], 'ROOF_RGT': [(48.5, -5.4, 5), (54.4, -9, 3.4)]}, walls={'ROOF_LFT': [(47, -10.6, 5.4, 7)], 'ROOF_RGT': [(54.8, -10.6, 3.8, 7)]}),
    'ruin': dict(high=[(-46, 14, 6.4), (-16, 13.4, 5.6), (-76, 15, 4.6), (150, 14, 5.6)], low=[(-20, 22.4, 7), (-66, 22.4, 5.4), (128, 22.4, 6.4), (200, 23, 4)], storey=[(*around(-34, 15)[:2], 9.5, 19.6)], rail={7: (0, 1), 0: (0,), 6: (1,), 3: (0, 1)}, crown={7: (0,), 0: (0,), 4: (0,)},
                 near={'ROOF_LFT': [(34.4, 3.4, 6.6), (29, -6, 4)], 'ROOF_RGT': [(33, -5.6, 6.4), (37, 6, 4)]}, out={'ROOF_LFT': [(50.5, 5, 6.8), (56.5, -5, 4.6)], 'ROOF_RGT': [(50, -5, 7), (45, 5.4, 4.6), (56.6, -8.6, 3.6)]}, walls={'ROOF_LFT': [(59.8, -4, 7.5, 3.2), (48, 10.6, 7, 4.4)], 'ROOF_RGT': [(51, -10.6, 8.6, 3), (59.8, 5, 5, 8)]})}
# Where it has burnt: (x, y, z, radius). The game's fire and smoke come out of the same places
BURNT = {'whole': [],
         'damaged': [(*around(-58, 13, 26), 9), (*around(158, 14, 25), 10), (*around(-24, 22, 17), 9), (*around(112, 22, 17), 8), (*around(20, 16, 26), 6), (*around(-100, 22, 12), 9), (*spot('ROOF_LFT', 34.4, 2, 16), 10), (*spot('ROOF_LFT', 54, 7, 15), 9), (*spot('ROOF_LFT', 46, 11, 8), 7), (*spot('ROOF_LFT', 46, -11, 8), 11), (*spot('ROOF_LFT', 60, -4, 9), 8), (*spot('ROOF_LFT', 30, 11, 8), 7), (*spot('ROOF_RGT', 50, -7, 15), 11), (*spot('ROOF_RGT', 36, -8, 14), 8), (*spot('ROOF_RGT', 31, -11, 7), 7), (*spot('ROOF_RGT', 40, 11, 8), 11), (*spot('ROOF_RGT', 60, 6, 8), 7), (*spot('ROOF_RGT', 46, 6, 15), 6), (-40, 30, 6, 8)],
         'ruin': [(*around(-46, 14, 25), 13), (*around(-12, 14, 25), 10), (*around(150, 14, 25), 12), (*around(-84, 15, 25), 8), (*around(70, 15, 26), 9), (*around(-22, 22, 15), 12), (*around(-66, 22, 15), 10), (*around(128, 22, 16), 11), (*around(200, 22, 12), 11), (*around(60, 22, 11), 9), (*around(-45, 24, 9), 8), (*spot('ROOF_LFT', 34, 2, 15), 12), (*spot('ROOF_LFT', 50, 5, 14), 11), (*spot('ROOF_LFT', 58, -5, 12), 11), (*spot('ROOF_LFT', 46, 11, 7), 12), (*spot('ROOF_LFT', 32, 11, 7), 9), (*spot('ROOF_LFT', 42, -11, 8), 12), (*spot('ROOF_RGT', 50, -6, 14), 13), (*spot('ROOF_RGT', 33, -6, 14), 11), (*spot('ROOF_RGT', 46, 6, 14), 9), (*spot('ROOF_RGT', 59, 3, 9), 10), (*spot('ROOF_RGT', 38, 11, 8), 13), (-40, 30, 6, 11)]}

# ---------------------------------------------------------------- paint
def courses(base=rgb(214, 172, 102) * 1.16, high=1.2, long=2.8, seed=3):
    """The foot of its walls: flat ochre stones in rows, long and short ones, some brown or grey, a dark gap round each."""
    def paint(c):
        n = lambda size, k: cloud(c.P, size, seed + k, 2) - .5; y = c.s / high + .34 * n(.34, 1); row = np.floor(y); own = lambda k: dice(np.c_[row, row * 0 + k], seed); x = c.t / long + 7 * own(1) + .5 * n(.4, 2); x = x + .13 * np.sin(2 * np.pi * (x + own(2))); who = np.c_[np.floor(x), row]; tone, kind = dice(who, seed + 3), dice(who, seed + 4)
        u, v = np.minimum(x % 1, 1 - x % 1) * long, np.minimum(y % 1, 1 - y % 1) * high; gap = step(.3, .1, np.minimum(u, v) + .3 * n(1.2, 5)); c.lay(c.all, mix(base * .74, base * 1.28, tone), .92); c.col = mix(c.col, rgb(138, 94, 56) * 1.1, .55 * (kind < .2)); c.col = mix(c.col, rgb(186, 170, 138), .6 * (kind > .82)); c.col = c.col * (1 + .5 * n(1.1, 6) + .22 * (y % 1 - .5))[:, None]; c.lay(.72 * gap, rgb(84, 58, 34))
    return paint
stone = courses()
PLASTER_ = rgb(216, 200, 146) * 1.34                                     # cream yellow, brighter than white can be: it stands in the shade of its roof
def wall(top, much=1.):
    """Old cream plaster full of small brown flecks, rain stains below the eaves; its upper edge, which one sees when the roof has slid away, is worn concrete. much: how bright it is, where the eaves take the light."""
    def coat(c):
        c.lay(c.all, PLASTER_ * much, .92); blotch(c, 1.07, .86, .13, 5, .8); c.lay(.34 * step(.56, .74, cloud(c.P, .24, 15, 3)), rgb(176, 138, 84) * much); streaks(c, top, .3, rgb(120, 92, 56), 7., 9); fleck = np.minimum(specks(c.P, 2.3, .6, 3, (.1, .2)), specks(c.P + 4, 3.7, .6, 5, (.07, .15))) + 1.1 * (cloud(c.P, 1.8, 8, 2) - .5); c.lay(.7 * step(1.15, .7, fleck), rgb(104, 76, 46)); c.lay(step(.6, .9, c.N[:, 2]), rgb(150, 144, 126))
    return coat
char = lacquer(rgb(74, 50, 40))
boards_ = boarded(rgb(116, 79, 53), 2.3)
def wood(c): boards_(c); c.lies += .3 * step(5.5, .8, c.s + 3.4 * (cloud(c.P, .45, 33, 2) - .5))      # snow slides down the boards and stays at the eaves
def crown_(c): wood(c); c.col = c.col * .88; c.lies -= .12              # nearly level: it gets more sun and more of the desert's sand than the others, and the belt of wall below it has to shine out
EAVE = lacquer(rgb(160, 114, 78))
GREEN_ = steel(rgb(92, 120, 58), .15)
sash = lacquer(rgb(112, 62, 46))
zinc, dull = steel(rgb(178, 180, 174), .3), steel(rgb(104, 108, 108), .35)
SCREEN = V(.42, .95, .9)                                                 # the light of their screens
BAND = {'whole': .62, 'damaged': .8, 'ruin': .95}                          # how wide the army's colour lies on the upper eaves: on the broken ones so much of it is gone or black
def banded(c): army(c); c.col = c.col * 1.2
def worn_(c):
    """The same on a house that has burnt: half of the soot stays off it, or nobody would know whose ruin it is."""
    banded(c); c.bare = np.maximum(c.bare, .55)
LAMPS = V(.95, .92, .36)                                                 # by night all windows shine yellow, as the original's, also in a house that is hit
@functools.cache
def shine(wide, high, lit):
    def fill(c, u, v):
        glass(c, u, v, wide, high, (1, 1), False); bar = np.minimum(np.abs(u - wide / 2), 9); c.col = c.col * (1 - .4 * step(.2, .1, bar))[:, None]
        if lit: c.glow = c.glow + LAMPS; c.bare = np.maximum(c.bare, .9)   # no soot on it, or it would be dark
    return fill
def pane_(side, at, wide, low, high, lit=True):
    """A window flush with the wall: its pale sides would be seen from above, and not the glass."""
    return opening(side, at, wide, low, high, fill=shine(wide, high - low, lit), deep=.12, frame=.42)
def flags(c, on, u, v, size, seed=1, left=1., pale=rgb(186, 176, 146)):
    """Old paving in rows: large square stones, no two alike in size, tone and lie, dark earth in the joints, here a corner broken off, there a crack. left: the share of them that is still there. Out: how much joint is at each place, and how much bare middle of a stone."""
    cell = np.floor(np.c_[u / size[0], v / size[1]]); near, tone, kind, crack = np.full(len(u), 9.), np.zeros(len(u)), np.zeros(len(u)), np.full(len(u), 9.); rough = .5 * (cloud(c.P, .8, seed, 3) - .5) + .34 * (cloud(c.P, 2.2, seed + 1, 2) - .5)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            k = cell + (i, j); r = lambda n: dice(k, seed + n); t = np.radians((r(1) - .5) * 9); x, y = u - (k[:, 0] + .5 + .1 * (r(2) - .5)) * size[0], v - (k[:, 1] + .5 + .1 * (r(3) - .5)) * size[1]; x, y = x * np.cos(t) + y * np.sin(t), y * np.cos(t) - x * np.sin(t); hx, hy = size[0] * (.43 + .05 * r(4)), size[1] * (.43 + .05 * r(5)); sx, sy = np.sign(r(6) - .5), np.sign(r(7) - .5)
            d = np.maximum(np.maximum(np.abs(x) - hx, np.abs(y) - hy), (sx * x + sy * y - hx - hy + .9 + .26 * size[0] * r(8) ** 2) * .707) + rough; d = np.where(r(9) < left, d, 9.); new = d < near; way = 3.1 * r(11); line = np.where(r(10) > .5, np.abs((x - .2 * hx) * np.cos(way) + y * np.sin(way) + 2.4 * rough), 9.); near, tone, kind, crack = np.where(new, d, near), np.where(new, r(12), tone), np.where(new, r(13), kind), np.where(new, line, crack)
    block, gap = on * step(.14, -.1, near), on * step(1.3, .25, near); c.lay(.86 * gap, rgb(54, 50, 34)); c.lay(block, mix(pale * .72, pale * 1.1, tone), .9); c.col = mix(c.col, c.col * V(1.07, .95, .84), .8 * block * (kind > .6)); c.col = c.col * (1 + .15 * block * band(-.62, -.12, near, .12) - .2 * block * step(.5, .68, cloud(c.P, .32, seed + 5, 3)))[:, None]; c.lay(.42 * block * np.exp(-(crack / .14) ** 2), rgb(72, 62, 44)); return np.stack([gap * (1 - block), on * step(-.5, -1.7, near)])
def near_wall(c):
    """How far each place on the plate is from the nearest wall"""
    x, y = c.x - X, c.y - Y; box = lambda u, v: np.hypot(np.maximum(np.maximum(19.5 - u, u - END - .9), 0), np.maximum(np.abs(v) - HALF - .7, 0)); t = np.radians(45 * np.arange(8)); return np.min([np.maximum((np.outer(x, np.cos(t)) + np.outer(y, np.sin(t))).max(1) - 23.2, 0), box(x, y), box(-y, x)], 0)
brink_ = ways([PLOT])
def snowed(c, near, edge, gap, bare, moss):
    """What the winter leaves here, as the red of the second picture; with EVENLY the drawing lays just so much. Deep along walls, at the edge of the plate and in the joints of its stones, in long drifts over all of it, thin where moss looks out. In the desert sand lies in the same places."""
    u, v = (c.x + c.y) * .7, (c.y - c.x) * .7; big = .7 * cloud(np.c_[u * .05, v * .12, u * 0], 1., 61, 3) + .3 * cloud(c.P, .3, 63, 3); drift = step(.4, .58, big); much = (.24 - .2 * moss + .66 * drift * (1 - .34 * moss)) * (1 - .5 * bare) + .7 * np.exp(-(near / 2.6) ** 2) * (.5 + .5 * drift) + .34 * np.exp(-(edge / 2.4) ** 2) + .6 * gap; c.lies += np.where(c.N[:, 2] > .6, np.clip(much, .06, 1) - .8, 0)
def sign(c, on, u, v, r, burnt_=0.):
    """The round sign before the yard, as on the floors of all of China's houses: a dark rim with short yellow leaves, open towards the door, a red field, a small grey star. It is old: the stone shows through."""
    w, a = np.hypot(u, v) / r, np.arctan2(v, u); n = cloud(c.P, .42, 71, 3); bare = rgb(138, 126, 98) * (.66 + .6 * cloud(c.P, .8, 79, 3))[:, None]; fine = cloud(c.P, 1.3, 73, 2); rim = 1 - step(.24, .12, np.abs(a - np.pi / 2) + .3 * (n - .5)); c.lay(on * step(1.03, .97, w + .1 * (fine - .5)), rgb(48, 42, 32), .9)
    out = np.abs(w - .86) / .1; leaf = np.abs((a * 23 / 2 / np.pi - np.sign(u) * .5 * out) % 1 - .5) * 2; c.lay(.95 * on * rim * step(1.02, .8, out + .5 * (fine - .5)) * step(.78, .5, leaf + .3 * out ** 2), rgb(226, 180, 44) * 1.05); c.lay(on * step(.72, .67, w + .08 * (fine - .5)), rgb(196, 30, 24) * 1.12); c.lay(on * step(.1, -.14, star(u, v, r * .25)), rgb(186, 176, 156))
    c.col = mix(c.col, bare * .94, on * np.clip(.08 + .74 * step(.53, .67, n + .1 * (fine - .5)), 0, 1)); c.col = c.col * (1 - .34 * on * step(.5, .68, cloud(c.P, .5, 75, 3)))[:, None]; c.lay(burnt_ * on * (.3 + .7 * step(.38, .6, cloud(c.P, .3, 77, 3))), SOOT * 1.3)
pebbles = rubble(rgb(98, 96, 66), (1.9, 1.7), 6)
FIRES = {'whole': [], 'damaged': [(-6, 36, -11, 43, 5, 3), (31, 5, 38, -6, 3.4, 1.8), (2, -29, 15, -41, 6, 2.2), (-3, -13, -2, -25, 3.6, 2.6), (12, 4, 25, 0, 3, 1.6), (-28, 2, -39, -6, 4.6, 3), (-30, 28, -42, 34, 5, 3)],
         'ruin': [(-4, 34, -13, 44, 8, 4), (26, 7, 40, -7, 8, 4.5), (-4, -34, 10, -41, 8, 4), (-26, 4, -41, -7, 7, 4), (30, 22, 46, 20, 6, 3), (-24, -30, -34, -44, 6, 4), (0, 0, 12, -14, 7, 4), (-30, 26, -44, 36, 8, 5), (-34, -44, -20, -44, 4, 3)]}   # from a wall out: (x, y, x, y, radius, radius there)
def ground(c, state='whole'):
    """Worn plates of unlike size, stained and cracked up to their edge; a yard of small mossy stones, old square slabs that lead from the door to the round sign, two rows of them along both edges of the yard."""
    up = c.N[:, 2] > .8; x, y = c.x - X, c.y - Y; far, side = (x - y) * .7071, (x + y) * .7071; near, edge = near_wall(c), brink_(np.c_[c.x, c.y])
    yard = up * step(.3, -.3, np.maximum(np.maximum(c.x - 28.6, -27.1 - c.y), np.maximum(-6 - c.x, c.y - 7)) + 1.6 * (cloud(c.P, .5, 4, 2) - .5)); pebbles(c); c.lay(.55 * step(.4, .6, cloud(c.P, .2, 9, 2)), rgb(66, 72, 34)); moss = c.col.copy()
    slabs(c, rgb(160, 150, 124), (12.5, 11), 8, V(.3, .7, 1)); stain = cloud(c.P, .13, 23, 3); c.lay(.5 * step(.5, .68, stain), rgb(92, 78, 52)); c.lay(.5 * step(.56, .72, cloud(c.P, .36, 25, 3)), rgb(72, 64, 46)); joint, _ = splinters(c, 6.4, 27, .34); c.lay(.7 * up * joint * step(.48, .58, cloud(c.P, .1, 29, 2)), rgb(62, 54, 38)); c.lay(.5 * up * step(3.4, .2, edge + 5 * (cloud(c.P, .4, 31, 3) - .42)), rgb(84, 70, 46)); upright = np.abs(c.N[:, 2]) < .5; c.col = c.col * (1 + .6 * upright)[:, None]; c.col = mix(c.col, moss, yard)
    ring = np.hypot(far - 54.4, side); free = (ring > 9.3) * up; gap = flags(c, free * step(-.4, .4, c.x - 28) * (c.x < 45) * (c.y < 5) * (edge > .8), c.y + .4, c.x - 28.2, (8.3, 8.1), 1, .86); gap = gap + flags(c, free * step(.4, -.4, c.y + 26.7) * (c.y > -45) * (c.x > -5) * (edge > .8), c.x + .6, c.y + 51.2, (8.3, 8.1), 2, .86); path = (np.abs(side) < 5.3) * band(24, 46.4, far, .05) * free; gap = gap * (1 - path) + flags(c, path, side + 5.1, far - 24.2, (10.2, 7.4), 3, 1., rgb(132, 124, 104)); gap = np.clip(gap, 0, 1)
    c.col = c.col * (1 + .11 * up)[:, None]; china.earth(c, near + 9. * ~up, 4.6, .62, colour=rgb(78, 64, 36)); snowed(c, near, edge, *gap, yard * (1 - path)); on = up * step(9.2, 8.8, ring); sign(c, on, side, 54.4 - far, 8.6, {'whole': 0, 'damaged': .45, 'ruin': .78}[state]); c.lies += on * (.34 * step(.54, .68, cloud(c.P, .36, 81, 3)) - .66)
    if FIRES[state]: c.col = c.col * (1 - up * ({'damaged': .16, 'ruin': .24}[state] + .42 * step(.44, .66, cloud(c.P, .15, 83, 4))))[:, None]; fires(c, FIRES[state], 7, .8 if state == 'damaged' else 1.)

# ---------------------------------------------------------------- the house with eight sides
def house(b, up=False):
    k, w, ruin = b.state, WOUNDS[b.state], b.state == 'ruin'; ring = lambda r: china.eight(X, Y, r); half = 21.8 * china.TURN; d = V(*around(-36, 1)[:2]) - (X, Y); ahead = lambda x, y: (x - X) * d[0] + (y - Y) * d[1]; dent = lambda x, y, at, deep, r: deep * np.exp(-((x - at[0]) ** 2 + (y - at[1]) ** 2) / r ** 2)
    sink = (lambda x, y: 5.2 * step(8.6, 20, ahead(x, y)) + dent(x, y, around(150, 17), 2.4, 6)) if ruin else (lambda x, y: dent(x, y, around(-58, 16), 1.3, 6)) if b.hurt else None; give = (lambda x, y: dent(x, y, around(-20, 25), 4.2, 8) + dent(x, y, around(-68, 25), 3, 6) + dent(x, y, around(128, 26), 3.4, 8) + dent(x, y, around(202, 26), 3, 6)) if ruin else None
    low, top = china.Brim(X, Y, (25.1, 16.2), (18.7, 18.4), 1.1, .15, give), china.Brim(X, Y, (17.8, 26.), (8.1, 27.3), 1, .0, sink); above, below = [[(*o.spot(a, q), r) for a, q, r in w.get(n, ())] for o, n in ((top, 'high'), (low, 'low'))]; near = lambda n: [i for i in range(8) if any(abs((a - 45 * i + 180) % 360 - 180) < 22.5 + math.degrees(r / q) * 1.2 for a, q, r in w.get(n, ()))]
    b.walls(ring(23.2), (-1, 8.4), 1.4, lean=.5, paint=stone); china.beam_round(b, ring(22.9), (8.1, 8.9), 1.6, heavy(rgb(206, 194, 162), None))
    def outer(c): wall(15.6)(c); b.hurt and c.lay(step(.6, .9, c.N[:, 2]), DARK * 1.4); i = np.round(np.degrees(np.arctan2(c.N[:, 1], c.N[:, 0])) / 45) % 8; c.lay((i == 3) * step(.08, -.08, star((c.y - Y) * c.N[:, 0] - (c.x - X) * c.N[:, 1], c.z - 12.3, 2.)), rgb(176, 46, 36))
    b.walls(ring(21.8), (8.4, 16 if not ruin else 13.4), 1.2, [pane_(i, half + q, 2.4, 10.1 if not ruin else 9.7, 13.6 if not ruin else 12.8, not (ruin and i == 3)) for i in (1, 2, 3, 4, 5) for q in (-6.4, -3., 3., 6.4)], paint=outer, inside=DARK * 2, trim=sash)
    since, cut = len(b.pieces), near('low'); china.tiles_on(b, low, burst(wood, below), rows=4, n=4 if not ruin else 7, torn=cut, net=(6, 9)); china.moulding(b, low, 25.1, [(0, -.9), (.1, .35), (-1.2, .5), (-1.3, .1)], burst(EAVE, below), n=4 if not ruin else 7, torn=cut); china.hips(b, low, .42, EAVE, .3); below and pierce(b, since, below)
    b.add([face(np.array([(*p, 18.3) for p in ring(19.2)]), V(0, 0, 1.))], rgb(70, 62, 54)); china.railing_on(b, X, Y, 18.7, (18.3, 22.1), 0, (), w.get('rail', {}), 2); [badge(b, V(*around(45 * i, 18.95, 20.2)), china.side_of(i)[0], 1.75) for i in (0, 2, 4, 6) if not w.get('rail', {}).get(i)]
    skirt = china.Brim(X, Y, (18.1, 18.4), (14.9, 21.2), 1, 0); china.tiles_on(b, skirt, slats, rows=2, n=2)
    half = 14.8 * china.TURN; b.walls(ring(14.8), (18, 25.9 if not ruin else 24), 1., [pane_(i, half + q, 2., 22. if not ruin else 20.8, 25. if not ruin else 23.2, not (ruin and i in (0, 7))) for i in range(8) for q in (-2.9, 2.9)], w.get('storey', ()), paint=wall(25.6, 1.62), inside=DARK * 2, trim=sash)
    since, cut = len(b.pieces), near('high'); china.tiles_on(b, top, burst(crown_, above), rows=3 if not ruin else 4, n=2 if not ruin else 4, torn=cut, net=(6, 9)); china.moulding(b, top, 17.8, [(0, -.3 if k != 'ruin' else -.8), (.08, .45), (-BAND[k], .6), (-BAND[k] - .1, .1)], burst(worn_ if b.hurt else banded, above), n=2 if not ruin else 5, torn=cut); china.hips(b, top, .3, lacquer(rgb(122, 80, 52)), 0); above and pierce(b, since, above)
    b.walls(ring(8.3), (20 if up else 26.9, 28), .6, paint=EAVE, inside=(lambda c: (steel(rgb(112, 114, 110), .3)(c), warned(c, band(25.4, 27.6, c.z, .08), c.t + c.z, 3.2))) if up else None); china.railing_on(b, X, Y, 8., (27.8, 31.4), gone=w.get('crown', {}))
    if b.hurt:                                                           # what one sees through the holes: a burnt floor, beams
        b.floor(ring(14), 20.6 if ruin else 22.6, burnt_floor, [ring(8.4)] if up else ()); b.floor(ring(21.2), 11.4, burnt_floor)
        for o, n, (r0, r1) in ((top, 'high', (8.6, 17.2)), (low, 'low', (18.8, 24.6))): sticks(b, [(o.spot(a + e, r0, -.7), o.spot(a + e * .85, r1, -.7)) for a, _, r in w[n] for e in ((-9, 7) if r < 5 else (-13, -2, 11))], .4, char, 4)
    if ruin: p = around(-34, 12, 20.4); b.heap(p, (5, 5), 2.6, rubbish, 2, 9); china.shards(b, p, (6, 6), 16, (1.2, 3.4), plank_, 6, 2.2); sticks(b, [(around(-20, 9, 21), around(-34, 17.5, 25.6)), (around(-52, 9, 21), around(-44, 18, 23.6)), (around(-30, 8.8, 23), around(-14, 17, 21.4))], .45, char, 4)
    up and b.on('ROOF_MID')
    def deck(c): dull(c); q, a = np.hypot(c.x - X, c.y - Y), np.degrees(np.arctan2(c.y - Y, c.x - X)); joints(c, (45, a, 22.5), dark=.25, wide=1.4); joints(c, (3.7, q, 0), dark=.2, wide=.24); b.hurt and c.lay((.6 if ruin else .35) * step(.35, .6, cloud(c.P, .2, 15, 3)), SOOT)
    b.floor(ring(7.7), 27.4, deck); [aerial(b, (x, y, 27.3), h, .38, t) for x, y, h, t in ((-15.6, 20.9, 42.7, {'whole': 0, 'damaged': (-7, 9), 'ruin': (-24, 20)}[k]), (-17.9, 14.5, 38.9, {'whole': 0, 'damaged': (38, 16), 'ruin': (62, -20)}[k]))]; b.on('body')
    for a in (67.5, 112.5, 157.5, 202.5): p = low.at(round((a - 22.5) / 45), 1., 25.2, -.15); bulb(b, p)
    china.portal(b, X + 24.2 * .7071, Y - 24.2 * .7071, -45, 8, 13, (5.4, 9.6), GROUND, .12)
def slats(c): waved(rgb(150, 146, 138), 1.7, rust=.2)(c); c.col = c.col * (.5 + .62 * ridges(c.t, 1.7))[:, None]; c.lies -= .55
def badge(b, at, out, r):
    """The sign on its railing: black, a thin yellow ring with teeth, a small dark red middle with a speck of a star. (`star_disc` at this size is a yellow button.)"""
    def face_(c): q, t = np.hypot(c.b, c.c) / r, np.arctan2(c.c, c.b); flat = np.abs(c.LN[:, 0]) > .5; c.lay(c.all, rgb(24, 22, 22), .7); c.lay(flat * band(.74, .86 + .07 * step(-.2, .2, np.cos(t * 16)), q, .03), rgb(236, 196, 30) * 1.1); c.lay(flat * step(.4, .34, q), rgb(150, 26, 20)); c.lay(flat * step(.05, -.05, star(c.b, c.c, r * .2)), rgb(226, 212, 184)); c.lies -= 1
    b.round([(-.3, 0), (-.3, r), (.3, r), (.3, 0)], along(at, at + out), face_, 18, w=.06, fine=2.)
def tip(b, at, s, long=2.5, high=1.7):
    """The golden end of a frame, which curves up; s: to the left 1, to the right -1."""
    t = np.array([-.2, .35, .7, 1.]); mid = V(*at) + np.stack([0 * t, s * t * long, high * np.clip(t, 0, 1) ** 1.8], 1); w = np.array([.36, .34, .28, .2]); b.add(solid([[q + V(x, 0, z) * k for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, k in zip(mid, w)][::s], 0), lambda c: c.lay(c.all, GILT, .5), fine=.8)
GILT = china.GILT
def bulb(b, at, r=.7):
    """A yellow lamp under the eaves, where the game's has its light by night."""
    b.round([(-r, 0), (-r * .4, r * .95), (r * .5, r * .9), (r, 0)], put(at, UP), lambda c: (c.lay(c.all, rgb(250, 214, 104), .4), np.add(c.glow, LAMPLIGHT, out=c.glow), np.subtract(c.lies, 1, out=c.lies)), 6, w=0, fine=.7)
plank_ = planks(rgb(122, 82, 54), 1.2)
rubbish = heavy(rgb(168, 154, 126), None)
def aerial(b, at, top, r=.35, lean=0):
    """A pole on a box of instruments. lean: how far it has been bent, in degrees about X and Y."""
    x, y, z = at
    def case(c): zinc(c); on = (np.abs(c.N[:, 2]) < .5) * band(.6, 1.9, c.z - z, .06); c.lay(on * step(.4, .6, ridges(c.z, .75)), DARK * 1.4)
    b.box((x - 1.4, x + 1.4), (y - 1.4, y + 1.4), (z - 1.2, z + 2.5), case, w=.16); held = b.part, b.lean; lean and b.on(held[0], lean=held[1] @ put((x, y, z + 2.5), turned(('x', lean[0]), ('y', lean[1]))) @ put((-x, -y, -z - 2.5))); b.mast((x, y, z + 2.5), top - z - 3.2, r * (1 if not b.hurt else .8), steel(rgb(214, 214, 206), .1) if not b.hurt else steel(rgb(120, 116, 110), .4), ball=not b.hurt); b.on(held[0], lean=held[1])
def cable(b, path, r=.26): b.tube(path, r, rgb(52, 50, 50), 4, fine=.5)
def machines(b):
    """The generator behind the house with its fan, which is the game's, and a cooler behind each wing."""
    b.on('body', lean=put((X, Y, 0), turned(('z', 135))) @ (put((24, 0, -1.6), turned(('x', 5), ('y', 4))) @ put((-24, 0, 0)) if b.state == 'ruin' else np.eye(4)))
    def body(c): dull(c); on = (np.abs(c.N[:, 2]) < .5) * band(2.4, 6.2, c.z, .1); c.col = c.col * (1 - .5 * on * step(.4, .8, ridges(c.b, 1.3)))[:, None]
    b.box((22, 29), (-5.8, 6.6), (-.5, 7.2), body); b.round([(0, 2.9), (1.5, 2.9), (1.5, 2.5), (.4, 2.4), (.4, 0)], put((26.2, 2.95, 7.2), UP), lambda c: (zinc(c), c.lay(step(2.5, 2.35, np.hypot(c.b, c.c)), DARK * .6)), 16, w=.12); b.box((23.4, 28), (-4.6, -1.2), (7, 8.9), zinc, w=.2); b.box((29, 31.6), (-4.4, 4.6), (-.5, 5.2), zinc)
    b.pipe([(24.6, -5.6, 5.4), (24.6, -8, 5.4), (20.5, -8, 5.4)], .55, IRON); b.on('body')
def wing(b, part, up=False):
    k, w_, ruin = b.state, WOUNDS[b.state], b.state == 'ruin'; M = put((X, Y, 0), turned(('z', WINGS[part]))); b.on('body', lean=M); x0, w, east = 19.5, HALF, part == 'ROOF_RGT'; places = (28.8, 33, 43.8, 47.3, 51.9, 55.4); bites = w_.get('walls', {}).get(part, ())
    # Its outline goes round against the clock: its right side, its end, its left side
    b.walls([(x0, -w - .7), (END + .9, -w - .7), (END + .9, w + .7), (x0, w + .7)], (-1, 7.6), 1.4, (), [(x, y, r * .8, h - 1) for x, y, r, h in bites if h < 7], closed=False, lean=.45, paint=stone); b.walls([(x0, -w), (END + .3, -w), (END + .3, w), (x0, w)], (7.5, 13.5), 1.2, [pane_(i, q - x0 if i == 0 else END + .3 - q, 2.3, 9.2, 12.5) for i in (0, 2) for q in places] + [pane_(1, w + q, 2.6, 9.2, 12.8) for q in (-4.6, 4.6)], [(x, y, r, max(h, 7.6)) for x, y, r, h in bites], closed=False, paint=wall(13.4), inside=inner, trim=sash)
    open_ = any(x > END and r > 6 for x, y, r, h in bites); b.bar((END - .9, 0, 0), (END + .3, 0, 0), [(-w, 13.4), (w, 13.4), (0, 17.)] if not open_ else [(2.6, 13.4), (w, 13.4), (1.4, 16.5), (.4, 15.2)], wall(40), w=.1)
    for name, o, paint, half_, high in ((None, Ridge((NEAR, MID), 0, (11.5, 13.6), 17.3, 1, 0, (lambda x, y: 2.5 * step(MID + .5, MID - 5, x) + 1.6 * np.exp(-((x - 33) / 5) ** 2)) if ruin else None), EAVE, .42 if k == 'whole' else .6, .2), (part, Ridge((MID + .3, END - .7), 0, (11.3 if not ruin else 10.5, 13.35), 17., 1, 0, (lambda x, y: 1.5 * np.exp(-((x - 50) / 5) ** 2)) if ruin else None), EAVE, .38 if k == 'whole' else .55, .1)):
        if name and up: continue
        b.on(name or 'body', lean=M); holes = w_.get('out' if name else 'near', {}).get(part, ()); at = [(x, y, float(o.at(1 if y > 0 else -1, (x - o.x[0]) / (o.x[1] - o.x[0]), 1 - abs(y) / o.w)[2]), r) for x, y, r in holes]; since = len(b.pieces); 
        for side in (1, -1): boards_on(b, o, burst(wood, [(*spot(part, x, y, z), r) for x, y, z, r in at]), paint, wide=(.8, 1.2 if name else .8), sides=(side,), **(dict(high=.2) if name else {}), **(dict(n=11, rows=8) if any(y * side > -r for _, y, r in holes) else dict(n=7, rows=2) if ruin else dict(n=2, rows=2)))
        holes and pierce(b, since, [(*spot(part, x, y, z), r) for x, y, z, r in at], 3); comb(b, o, half_, high + .35, ruin); purlins(b, o, holes, .36)
    b.on('body', lean=M)
    if b.hurt: b.floor(area_(NEAR, MID, -w + 1, w - 1), 7, burnt_floor, fine=.5)
    for x in (NEAR + .3, MID, END):
        if x > NEAR + 1: [b.bar((x, s * 11.9, 13.1), (x, 0, 17.6), [(-.62, -.5), (.62, -.5), (.62, .75), (-.62, .75)], GREEN_ if not (open_ and x == END and s < 0) else char, w=.15) for s in (1, -1)]
        for s in (1, -1): b.box((x - .6, x + .6), sorted((s * (w - .2), s * (w + 1.2))), (1, 13.6), GREEN_, w=.2); x > NEAR + 1 and tip(b, (x, s * 11.4, 13.6), s); bulb(b, (x, s * 12.1, 12.9), .62)
    for i, (x, y, h) in enumerate(((37.4, 4.1, 30.7), (33, -4.1, 27)) if east else ((30.7, -4, 30.7), (36.3, -4, 27))): aerial(b, (x, y, 15.6 - (2.8 if ruin else 0)), h - (2.8 if ruin else 0), lean={'whole': 0, 'damaged': ((9, -6), (-28, 40))[i], 'ruin': ((-48, 22), (30, -58))[i]}[k])
    ends = ((37.4, 4.1), (33, -4.1)) if east else ((30.7, -4), (36.3, -4)); z = lambda y: 17.5 - abs(y) * .32 - (2.6 if ruin else 0)
    for x, y in ends[:1 if ruin else 2]: q = math.copysign(1, y); cable(b, [(x - 1.2, y, z(y) + .7), (x - 2.6, y + q * .6, z(y + q) + .25), (x - 3.4, y + q * 3, z(y + q * 3) + .2), (x - 3.1, y + q * 6.4, z(y + q * 6.4) + .3), (x - 3.1, y + q * 7.7, 12.6), (x - 2.9, q * 11.1, 7.9), (x - 2.9, q * 11.6, 1.4)])
    s = 1 if east else -1; lower = -8.2 if not (open_ and ruin) else 8.2; b.pipe([(END + .6, math.copysign(.8, -lower) if ruin else .8, 16.4 if not ruin else 14.6), (END + .75, lower * .92, 13.6), (END + .75, lower, 7.8), (END + 1.7, lower, 7.2), (END + 1.7, lower, 1.4)], .36, steel(rgb(216, 212, 198), .15), 6)
    def cooler_(c): dull(c); face_ = np.abs(c.N @ M[:3, 1]) > .7; u = c.a; q = np.hypot(np.abs(u) - 2.2, c.c - .2); c.lay(face_ * step(1.95, 1.8, q), DARK); c.lay(face_ * band(1.95, 2.2, q, .06), IRON * 1.6)
    ruin and b.on('body', lean=M @ put((30, s * 14, 0), turned(('x', -7 * s), ('z', 5))) @ put((-30, -s * 14, -.2))); b.box((25.5, 34.5), sorted((s * 10.5, s * 14.2)), (0, 7.1 if not ruin else 6), cooler_); b.on('body', lean=M); room(b, M)
    for n, (x, y, r, h) in enumerate(bites):                              # as much lies below a broken wall as is missing in it
        o = (x - 3.6, y) if x > END else (x, y + math.copysign(2.4, y)); p = spot(part, *o, GROUND if x < END else 2.2); wide = (r * .9, r * .45) if (x > END) != east else (r * .45, r * .9); b.on('body'); b.heap((*p[:2], GROUND - .3), (wide[0], wide[1]), 1.1 if not ruin else 2.2, rubbish, 3 + n, 9); china.shards(b, p, (wide[0] * 1.4, wide[1] * 1.15), 7 if not ruin else 12, (1.1, 3.2), heavy(WALL_ * .8, None), 7 + n, 1. if not ruin else 1.8); planks_(b, p, (wide[0] * 1.5, wide[1] * 1.2), 3 if not ruin else 5, 4 + n, rgb(112, 76, 52)); b.on('body', lean=M)
def comb(b, o, half, high, bent=False):
    """The beam on the ridge in the army's colour; it follows the roof where that has given way."""
    x = np.linspace(o.x[0], o.x[1], 8 if bent else 2); z = o.at(1, (x - o.x[0]) / (o.x[1] - o.x[0]), 1, 0)[:, 2]; row = lambda y, h: np.stack([x, 0 * x + y, z + h], -1); sheets = [grid(np.stack([row(*p), row(*q)]), np.broadcast_to(unit(V(*n)), (2, len(x), 3))) for p, q, n in (((-half - .2, -.3), (-half, high), (0, -1, .15)), ((-half, high), (half, high), (0, 0, 1)), ((half, high), (half + .2, -.3), (0, 1, .15)))]
    b.add(sheets + [face(np.array([(x[k], y, z[k] + h) for y, h in ((-half - .2, -.3), (half + .2, -.3), (half, high), (-half, high))]), V(s, 0, 0)) for k, s in ((0, -1), (-1, 1))], worn_ if b.hurt else banded)
def inner(c):
    """The rooms' inner side: pale concrete, its upper edge, which one sees when the roof has slid away, striped."""
    heavy(WALL_ * .74, (9, 9), None, 5)(c); warned(c, step(.7, .9, c.N[:, 2]), c.x + c.y, 3.4); c.glow = c.glow + LAMPLIGHT * (.3 * step(2, 12, c.z) * (np.abs(c.N[:, 2]) < .5))[:, None]
def room(b, M):
    """Below the roof that slides: racks along the end, tables with screens, men before them, in the middle the lift of the dish."""
    w = HALF - 1.2; x0, x1 = MID + .4, END - .9; fled, ruin = b.hurt, b.state == 'ruin'
    def floor_(c): steel(rgb(120, 122, 116), .3)(c); u, v = c.L[:, 0] - 48, c.L[:, 1]; joints(c, (4.5, u, 2), (4.5, v, 2.2), dark=.25, wide=.24); q = np.hypot(u, v); warned(c, band(4.6, 5.7, q, .08), np.degrees(np.arctan2(v, u)) / 15 * 3.4, 3.4); c.lay(step(4.6, 4.4, q), DARK * .7); c.lies -= .7 * b.hurt
    b.add([panel(put((0, 0, 2.2)), area_(x0, x1, -w, w))], floor_); b.add([panel(on_wall((x0, 0, 0), (1, 0)), [(-w, 2), (w, 2), (w, 13.4), (0, 16.6), (-w, 13.4)])], lambda c: (c.lay(c.all, rgb(70, 62, 54)), c.lay(step(13, 12.7, c.z), WALL_ * .6)))
    def rack(c): c.lay(c.all, rgb(66, 70, 74), .5); on = (np.abs(c.LN[:, 0]) > .7) * (np.abs(c.b % 3.1 - 1.55) < 1.15); row = np.floor((c.c + 3.4) / .85); cell = np.c_[np.floor(c.b / .55), row]; lamp_ = on * (dice(cell, 3) > .52) * step(.35, .25, np.abs((c.c + 3.4) / .85 % 1 - .5)); c.lay(on * .5, rgb(40, 44, 48)); c.lay(lamp_, mix(np.broadcast_to(rgb(90, 230, 150), c.col.shape), rgb(255, 190, 70), 1. * (dice(cell, 8) > .75))); c.glow = c.glow + c.col * (.9 * lamp_)[:, None]
    b.box((x1 - 2.2, x1 - .2), (-7.75, 7.75), (2, 8.9), rack if not ruin else (lambda c: (rack(c), c.glow.fill(0), np.multiply(c.col, .5, out=c.col))), w=.12, fine=1.3)
    def table(c): planks(rgb(150, 116, 80), 1.3)(c)
    if ruin: china.shards(b, (50, 0, 2.4), (7, 7), 5, (1.2, 3.2), plank_, 12, 1.2); sticks(b, [((44, -7, 2.4), (55, -2, 10)), ((57, 6, 2.4), (49, -3, 8.5))], .42, char, 4)
    for s in (1, -1):
        b.box((x0 + 1.5, x1 - 4), sorted((s * (w - 2.8), s * (w - .1))), (4.6, 5.1), table, w=.1)
        for x in (43.4, 47.6, 51.8):
            on_ = not fled or (x > 50 and s > 0 and not ruin)
            if ruin and x < 46: continue
            def screen(c, s=s, on_=on_): c.lay(c.all, rgb(60, 62, 62), .5); on = on_ * (c.LN[:, 1] * s < -.7) * (np.abs(c.a) < 1.45) * (np.abs(c.c) < 1.1); c.lay(on * 1., SCREEN * (.82 + .18 * ridges(c.c, .62))[:, None]); c.glow = c.glow + SCREEN * (on * .95)[:, None]; c.bare = np.maximum(c.bare, on)
            b.box((x - 1.7, x + 1.7), sorted((s * (w - .9), s * (w - .4))), (5.4, 8.1), screen, w=0, fine=1.2); fled or man(b, (x, s * (w - 4.2), 2.2), s)
def man(b, at, s):
    """Somebody who sits before a screen, seen from above: shoulders, arms, a head with dark hair, the back of his chair."""
    x, y, z = at; coat = rgb(96, 108, 70); row = lambda w, d, h: [(x + u * w, y + v * d, z + h) for u, v in ((-1, -.6), (-.6, -1), (.6, -1), (1, -.6), (1, .6), (.6, 1), (-.6, 1), (-1, .6))]; b.add(soft(np.array([q + q[:1] for q in (row(.7, .45, 1.4), row(.95, .55, 2.9), row(.75, .45, 3.5), row(.2, .15, 3.7))]), False), coat, fine=.8)
    sticks(b, [((x + k * .85, y, z + 3.2), (x + k * .6, y + s * 1.8, z + 2.8)) for k in (1, -1)], .28, coat, 4); b.round([(0, .35), (.45, .7), (1., .55), (1.25, 0)], put((x, y, z + 3.5), UP), lambda c: (c.lay(c.all, rgb(206, 160, 122)), c.lay(step(.45, .6, c.a + .5 * s * (c.y < y if s > 0 else c.y > y)), rgb(38, 34, 32))), 7, w=0, fine=.8); b.box((x - .9, x + .9), (y - s * .95 - .15, y - s * .95 + .15), (z + 1., z + 3), DARK * 1.6, w=0, fine=.6)
def boards(b):
    """Two red boards on white posts; when it is hit one hangs by its corner, in ruins one has fallen in and the other leans."""
    for n, (a, e, out) in enumerate((((29.9, 2.2), (29.9, -14.9), (1, 0)), ((-.9, -28.4), (16.4, -28.4), (0, -1)))):
        white = steel(rgb(226, 224, 214), .1); m = (V(*a) + V(*e)) / 2; o = V(*out); lean = np.eye(4)
        if b.state == 'ruin': lean = put((*m, 0), turned(('y', -62)) if n == 0 else turned(('x', -11), ('z', 4))) @ put((*-m, 0))
        b.on('body', lean=lean); b.rods([((*p, .5), (*p, 10.3)) for p in (a, e)], .42, white, 6); hang = put((*a, 9.6), turned(('x' if n == 0 else 'y', 12))) @ put((-a[0], -a[1], -9.6)) if b.state == 'damaged' and n == 0 else np.eye(4); b.on('body', lean=lean @ hang)
        for s in (1, -1): banner(b, on_wall((*(m + o * s * .12), 7.7), o * s), 16.6, 4.5, {'whole': 0, 'damaged': .3, 'ruin': .55}[b.state], n + 1)
        b.on('body')
def strewn(b):
    """What has been thrown over the yard."""
    if not b.hurt: return
    ruin = b.state == 'ruin'; stone_ = heavy(WALL_ * .8, None); places = ((8, -6, 6, 4), (34, 1, 5, 5), (-2, -36, 6, 4)) if not ruin else ((6, -4, 9, 7), (34, -2, 7, 7), (-1, -36, 9, 5), (22, -33, 8, 5), (-12, 42, 8, 2.5), (18, 36, 9, 3))
    for n, (x, y, r, q) in enumerate(places): china.shards(b, (x, y, GROUND + .1), (r, q), 5 if not ruin else 6, (1, 2.8), (stone_, plank_)[n % 2], 30 + n); planks_(b, (x, y, GROUND), (r, q), 2 if not ruin else 3, 40 + n, rgb(104, 72, 50))
    if ruin: sticks(b, [((-3, -7, 1.9), (10, -1, 2.3)), ((-4, -14, 1.9), (7, -10, 3.)), ((31, -3, 1.9), (22, -6, 2.6))], .45, char, 4)      # they lie across the view from where one plays: along it they look like posts that somebody has set there
def shade(b, up):
    """The simple body that throws the shadow; each roof that slides takes its own along."""
    b.casts(china.eight(X, Y, 21), (-1, 16)); b.casts(china.eight(X, Y, 17), (16, 18.2)); b.casts(china.eight(X, Y, 14), (18, 25.6)); b.casts(china.eight(X, Y, 15.2), (25.7, 26.1)); b.cast.append(solid([china_ring(r, z) for r, z in ((15.2, 26.1), (7.6, 27))], 0))      # less wide than the roof: below it a pale belt of wall has to stay in the sun
    for part, turn in WINGS.items():
        M = put((X, Y, 0), turned(('z', turn))); g = lambda x, w, low, top: [v_lean(M, V(*q)[None])[0] for q in ((x, -w, -1), (x, w, -1), (x, w, low), (x, 0, top), (x, -w, low))]
        b.cast.append(solid([g(x, 10.2, 13.2, 16.9) for x in (18, MID - .2)], 0)); b.cast.append(solid([g(x, 10.2, 13, 16.6) for x in (END - .5, END - .1)], 0))
        for s in (1, -1): b.cast.append(solid([[v_lean(M, V(*q)[None])[0] for q in ((x, s * 10 - .2, -1), (x, s * 10 + .2, -1), (x, s * 10 + .2, 13), (x, s * 10 - .2, 13))] for x in (MID - .2, END - .1)], 0))
        if not up: h = lambda x: [v_lean(M, V(*q)[None])[0] for q in ((x, -10.4, 12.8), (x, 10.4, 12.8), (x, 0, 16.5))]; casts_on(b, part, BONES[part], solid([h(x) for x in (MID + .5, END - 1)], 0))
def china_ring(r, z): return [(*p, z) for p in china.eight(X, Y, r)]
BONES = {'ROOF_RGT': (32.52, 17.68, 15.27), 'ROOF_LFT': (-16.75, -31.71, 15.27), 'ROOF_MID': (-16.85, 17.64, 27.65)}
AWAY = {'ROOF_RGT': (0, 0, 300.), 'ROOF_LFT': (0, 0, 600.)}              # so far off they are while the rooms below them are shaded

def center(state, up=False):
    def floor_(c): ground(c, state)
    floor_.melted = True                                                 # no other dirt on it after a fire, or all of the yard is one soft blur
    b = Building(heavy(), state, hidden=['ROOF RAILING01'], pages=2); b.soot = list(BURNT[state]); b.quality = (88, 80) if state == 'whole' else (83, 72); b.look |= dict(bright={'whole': .88, 'damaged': .85, 'ruin': .79}[state]); b.hurt and scorched(b, .45 if state == 'damaged' else .55)
    b.slab(PLOT, GROUND, 2.5, floor_, fine=1.); house(b, up); [wing(b, part, up) for part in WINGS]; machines(b); boards(b); strewn(b); shade(b, up)
    shown(b, **({'ROOF_MID': ((0, 0, -6.52), np.eye(4))} if up else {p: (AWAY[p], np.eye(4)) for p in WINGS})); return b
def make(state='whole'): return center(state)
