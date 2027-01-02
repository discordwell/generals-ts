# What moves in America's particle cannon: three silver leaves that close the shaft, turn and slip away under the ring, and the cannon that rises between them: a column in three lengths with a wide bowl on it, and in the bowl the lens from which the beam goes up.
from buildings.particle_cannon import *
from buildings.particle_cannon_hit import pierced

REPLACES = {'whole': ['absdilink_a1'], 'damaged': ['absdilink_a1d'], 'ruin': ['absdilink_a1e']}
# Where the game's bones lie while nothing moves: (x, y, degrees). In the ruin's file they lie as when it is open.
LEAVES = {'DOOR03': (43.13, 0, 0), 'DOOR02': (15.28, 15.9, 120), 'DOOR01': (15.64, -16, 240)}
OPENED = {'DOOR03': (6.16, 0, 144), 'DOOR02': (34.01, -15.9, -96), 'DOOR01': (33.65, 16, 24)}

GUNMETAL = rgb(164, 156, 164)                                             # cool and a little violet beside the warm ring: one sees that it is a door and no floor
def bare(c): c.lies -= .93                                               # the leaves slip under the ring again and again: neither sand nor snow stays on them, as on the original's
def tip(c): return np.hypot(c.a + 18.49, c.b), np.degrees(np.arctan2(c.b, c.a + 18.49))      # how far from where all three meet, and where between its two straight sides (0 to 120)
def leaf(c):
    """The broad frame on which the bolts sit: a dark joint at the straight sides, worn bright beside it"""
    metal(GUNMETAL)(c); q, a = tip(c); side = np.minimum(q * np.sin(np.radians(np.clip(a, 0, 90))), q * np.sin(np.radians(np.clip(120 - a, 0, 90)))); top = c.LN[:, 2] > .7; c.lay(.6 * top * step(.55, .2, side), DARK); c.col = c.col * (1 + .13 * top * band(.6, 1.1, side, .2))[:, None]; c.lay(.35 * top * step(6, 1, q), IRONED); bare(c)
def field(c):
    """The raised plate in it: one calm sheet, lighter along its edge, a few stains"""
    metal(GUNMETAL * .97)(c); q, _ = tip(c); c.col = c.col * (1.07 - .2 * cloud(c.P, .1, 7, 2))[:, None]; c.lay(.3 * step(.56, .72, cloud(c.P * V(1, 1, 0), .16, 15, 3)), GUNMETAL * .62); c.col = c.col * (1 - .3 * (c.LN[:, 2] < .8))[:, None]; bare(c)
def bolt(c): r = np.hypot(c.b, c.c); c.lay(c.all, rgb(56, 50, 56)); c.lay(.8 * step(.42, .34, r), GUNMETAL * .8); c.lies -= 1
def cup(c):
    """Inside the bowl: silver staves, brighter towards the lens"""
    metal(rgb(226, 228, 226))(c); q = np.hypot(c.b, c.c); joints(c, (36, np.degrees(np.arctan2(c.c, c.b)), 0), dark=.3, wide=1.6); joints(c, (40, q, 6.7), dark=.3, wide=.2); c.lay(.55 * step(5.5, 2, q), BEAM); c.glow = c.glow + BEAM * (.8 * step(6.5, 2, q))[:, None]
def lens(c): c.lay(c.all, mix(rgb(238, 252, 255), BEAM, np.clip(np.hypot(c.b, c.c) / 2.4, 0, 1)), .25); c.bare += 1; c.lies -= 1; c.glow = c.glow + rgb(210, 246, 255) * c.all[:, None]
# How the leaves lie once they have been hit: crooked in their hinges (their tips stand up and apart); and those that have lost their tip, so much of it
BENT = {'whole': [()] * 3, 'damaged': [(('y', 2.6), ('x', -1)), (('y', .6),), (('y', -.4), ('x', 1.6))], 'ruin': [(('y', 4.2), ('x', -1.8)), (('y', 1.), ('x', 2.4)), (('y', 2.4), ('x', -1.5))]}
TORN = {'whole': {}, 'damaged': {}, 'ruin': {'DOOR01': 5.2}}
# Where the soot on the leaves comes from, (x, y, how far it reaches): from where the ring is torn
SMOKE = {'damaged': [(MID + 17, -3, 19), (MID - 14, 9, 13), (MID - 3, -16, 8)], 'ruin': [(MID + 5, -17, 21), (MID - 14, 9, 17), (MID + 16, 6, 15)]}
def smeared(paint, closed, state):
    """Steel on which the smoke has settled: broad and soft, thickest towards where the ring is torn, wiped away in a few places; it goes on from one leaf to the next as they lie closed. closed: the matrix that brings a place there"""
    ruin = state == 'ruin'
    def skin(c):
        paint(c); P = move(closed, c.P); wide, fine, run = cloud(P, .085, 3, 3), cloud(P, .33, 8, 3), cloud(P * V(1, .35, 1), .3, 14, 3); near = np.max([np.clip(1.25 - np.hypot(P[:, 0] - x, P[:, 1] - y) / q, 0, 1) for x, y, q in SMOKE[state]], 0)
        k = np.clip(near + 1.9 * (wide - .5) + .9 * (fine - .5) + .5 * (run - .5) + (.17 if ruin else .06), 0, 1); film, core = step(.1, .75, k), step(.55, .98, k); c.col = c.col * (1 - film[:, None] * V(.56, .58, .58) * (1. if ruin else .85)); c.lay(.8 * core, SOOT * (.8 + .7 * fine)[:, None]); c.rough = np.maximum(c.rough, .9 * film)
        pierced(c, [(*move(np.linalg.inv(closed), V(x, y, 1.9)[None])[0], r) for x, y, r in ([(31, 9, .75), (18, -7, 1.05), (35, -8, .42), (21, 10.5, .36)] + [(28.5, 4, 1.2), (14, -2, .6), (27, -12, .5)] * ruin)])
    return skin
def column(c): steel(c); c.col = c.col * 1.1; joints(c, (60, np.degrees(np.arctan2(c.c, c.b)), 0), dark=.25, wide=2.5)

def make(state='whole'):
    b = Building(steel, state); b.look |= dict(reach=3., dusty=0., bright={'whole': 1., 'damaged': 1.05, 'ruin': .95}[state]); ruin = state == 'ruin'; at = OPENED if ruin else LEAVES; up = 34.3 if ruin else 0.
    if state != 'whole': b.soot = [(MID + 6, -4, -10 + up, 3.6), (MID - 2, 2, -24 + up, 3)] + [(MID - 7, 4, -10 + up, 4)] * ruin
    arc = np.radians(np.linspace(0, 120, 16)); g = .16; plan = np.r_[[(.16, .28)], np.c_[18.05 * np.cos(arc), 18.05 * np.sin(arc)]]; plan[1] += (0, g); plan[-1] += (g * .87, g * .5); wide = 3.5; corner = V(wide / math.tan(math.radians(60)), wide); way = np.radians(np.linspace(12.2, 107.8, 13)); inner = np.r_[[corner + (1.7, 0), corner + (.45, .26), corner + (-.02, .74) + V(-.5, .87) * .95], np.c_[16.9 * np.cos(way), 16.9 * np.sin(way)][::-1]][::-1]
    for i, (name, (x, y, t)) in enumerate(at.items()):
        b.on(name, True, put((x, y, .71), about('z', t)) @ put(turn=turned(*BENT[state][i]))); mine, nose = plan, TORN[state].get(name); first = len(b.pieces); home = LEAVES[name]
        if nose: k = np.linspace(4, 116, 9); far = nose * np.array([1, .72, 1.1, .84, 1.16, .7, .95, .8, 1.12]); mine = np.r_[np.c_[far * np.cos(np.radians(k)), far * np.sin(np.radians(k))][::-1], plan[1:]]
        b.stack(mine - (18.49, 0), [(.1, .2), (.84, 0)], leaf, w=.12)
        if nose: start = len(b.pieces); b.stack(inner - (18.49, 0), [(.8, 0), (1.14, .32)], field, w=.14); broken(b, start, None, [(*move(b.lean, V(-18.49 + .5 * nose, .87 * nose, 1.)[None])[0], nose * .8)], rough=2.)
        else: b.stack(inner - (18.49, 0), [(.8, 0), (1.14, .32)], field, w=.14)
        spots = [(q * math.cos(s) + u * 1.72 * math.sin(s) - 18.49, q * math.sin(s) - u * 1.72 * math.cos(s)) for s, u in ((0, -1), (np.radians(120), 1)) for q in (3.3, 6.9, 10.5, 14.1) if q > (nose or 0) + 1.5]; b.share(lathe([(0, .66), (.2, .66), (.34, .5), (.34, 0)], 9, .06), bolt, [put((u, v, .84), UP) for u, v in spots], fine=1.6)
        for p in b.pieces[first:] if state != 'whole' else (): p.paint = smeared(p.paint, put((*home[:2], .71), about('z', home[2])) @ np.linalg.inv(put((x, y, .71), about('z', t))), state)
    leaves = len(b.pieces)
    b.on('BEAM EMITTER', lean=put((0, 0, up))); M = put((MID, 0, 0), UP)
    b.round([(-33.8, 6), (-30.8, 6), (-29.2, 4.9), (-29.2, 2.7), (-26.5, 2.7)], M, bright_steel, 24); b.share(solid([[(x, y, z) for x, z in ((5.2, -33.8), (6.3, -33.8), (6.3, -30.9), (4.6, -29), (3.9, -29))] for y in (-.6, .6)], .2), steel, [around(30 + 60 * i) for i in range(6)])
    # Here the rays of the five emitters meet
    b.round([(-29.2, 3.3), (-28.9, 3.5), (-28.6, 3.3)], M, bright_steel, 20, w=0); b.round([(-28.7, 3.1), (-27.5, 3.1)], M, lambda c: (c.lay(c.all, BEAM * .9, .3), c.__dict__.update(glow=c.glow + BEAM * .8, lies=c.lies - 1)), 20, w=0); b.round([(-27.6, 3.3), (-27.3, 3.5), (-27, 3.3)], M, bright_steel, 20, w=0)
    b.round([(-26.5, 3.8), (-21, 3.8), (-21, 2.7), (-16, 2.7)], M, column, 20); b.round([(-26.6, 3.9), (-26.6, 4.15), (-25.9, 4.15), (-25.9, 3.9)], M, bright_steel, 20, w=.1); b.round([(-21.7, 3.9), (-21.7, 4.15), (-21, 4.15), (-21, 3.5)], M, bright_steel, 20, w=.1)
    b.round([(-16, 2.6), (-16, 4.4), (-13.4, 4.4), (-13, 5), (-12, 7.1), (-10.6, 9.2), (-9.9, 9.55)], M, bright_steel, 30); s = np.linspace(0, 1, 7); b.round([(-9.85, 9.55), (-9.8, 9.1)] + [(-12.9 + 3.1 * t * t, 9.1 * t) for t in s[-2::-1]], M, cup, 30, w=.1)
    b.share(solid([[(x, y, z) for x, z in ((9.3, -9.95), (8.9, -9.75), (6.6, -11), (3, -12.3), (3, -13), (8, -11))] for y in (-.28, .28)], .1), bright_steel, [around(18 + 36 * i) for i in range(10)])
    b.round([(-12.9, 2.9), (-11.9, 2.9), (-11.7, 2.5), (-11.7, 2)], M, dark_steel, 20, w=.1); b.round([(-12, 2.1), (-11.2, 1.9), (-10.5, 1.2), (-10.3, 0)], M, lens, 16, w=0)
    if state != 'whole': done, b.pieces = b.pieces[:leaves], b.pieces[leaves:]; struck(b, b.soot); b.pieces = done + b.pieces; b.soot = []
    return b
