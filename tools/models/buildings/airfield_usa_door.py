# The four gates of America's airfield, each a model of its own in the game, for all its states: --state whole and left, the two of the hall, three plates that fold together below the roof; shelter and shelter2, one plate that tilts and slides in. The second of them lies open in the game's file, and so it is made here.
from buildings.airfield_usa import *

REPLACES = {'whole': ['abarfrccmd_a2'], 'left': ['abarfrccmd_a3'], 'shelter': ['abarfrccmd_a7'], 'shelter2': ['abarfrccmd_a8']}
EVENLY = False                                                            # they stand upright, and are parts of their own
LEAF, SLAT = rgb(206, 204, 192), 1.22
OPEN = 7.8                                                                # how high the gate of a shelter lies when it has slid in, level below the roof
WIDE = np.interp(OPEN + .5, SKIN[len(SKIN) // 2:, 1][::-1], SKIN[len(SKIN) // 2:, 0][::-1]) - .4      # half as wide as the roof is there, so that no corner comes out through it

def leaf(c, much=1.):
    """A plain roller shutter: narrow level slats with a strong dark line below each, a little dirt at its foot"""
    metal(LEAF)(c); q = (c.z / SLAT) % 1; c.col = c.col * (.66 + .42 * step(.02, .55, q))[:, None]; c.lay(.78 * np.maximum(step(.17, .05, q), step(.93, .99, q)), DARK * 1.5); blotch(c, 1.04, .88, .1, 7); c.lay(.5 * step(4, .3, c.z + 3.4 * (cloud(c.P, .3, 5, 3) - .5)), rgb(96, 84, 66)); c.lies -= 1; c.col = c.col * much

def shelterleaf(c):
    """Darker, as all of the shelters. The second of them lies level in the game's file: its own height is c.c"""
    c.z = c.c; leaf(c, .66)

def make(state='whole'):
    b = Building(leaf, 'whole', [])
    if state in ('whole', 'left'):
        y, n = (LANES[1], 1) if state == 'whole' else (LANES[0], 2); plate = lambda outline: b.add(solid([[(x, y + u, v) for u, v in outline] for x in (-76, -75.4)], .08), leaf)
        b.on(f'DOOR0{n}A'); plate([(-12.7, 13.4), (12.7, 13.4), (10.8, 15.9), (7, 17.5), (-7, 17.5), (-10.8, 15.9)])
        b.on(f'DOOR0{n}B'); plate([(-12.7, 6.72), (12.7, 6.72), (12.7, 13.35), (-12.7, 13.35)])
        b.on(f'DOOR0{n}C'); plate([(-12.7, .1), (12.7, .1), (12.7, 6.68), (-12.7, 6.68)])
    else:
        x, n = (ROOMS[0], 3) if state == 'shelter' else (ROOMS[1], 4); b.on(f'DOOR0{n}', lean=None if n == 3 else put((x, 65, OPEN), about('x', -90)) @ put((-x, -40.6, -7.8))); o = arch(WIDE, 13.35); o[:, 1] = np.maximum(o[:, 1], .35); b.add(solid([[(x + u, y, v) for u, v in o] for y in (40.78, 40.42)], .08), shelterleaf)
    return b
