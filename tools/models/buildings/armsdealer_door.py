# The two wings of the gate of the GLA's arms dealer, which swing out when a vehicle leaves: tall boards in old dark red paint in a dark frame, and above them, across each wing, a wrought-iron grille. Each hangs on the game's bone at its post. Broken, they have lost boards.
from buildings.gla_parts import *

REPLACES = {'whole': ['ubarmdeal_a7'], 'damaged': ['ubarmdeal_a7d'], 'ruin': ['ubarmdeal_a7e']}
RED, OLD, FRAME = rgb(128, 48, 36), rgb(92, 52, 38), rgb(66, 42, 34)
X, LOW, HIGH, SILL = 7.7, .7, 18.7, 14.3                                 # where they stand, their foot and head, and the lower edge of the grille
WINGS = {'DOOR02': (-27.3, -13.25), 'DOOR': (1.1, -12.95)}               # from its post to the middle

def boards(c):
    """Upright boards whose red has darkened, and has worn off below and at their edges"""
    n = np.floor(c.y / 2.05); c.lay(c.all, RED, .85); c.col = c.col * (.84 + .32 * chances(4, n))[:, None]; old = cloud(c.P * V(1, 1.8, .3), .5, 6, 3); c.lay(.8 * step(.52, .66, old + .25 * step(6, 0, c.z)), OLD); joints(c, (2.05, c.y, 0), dark=.55, wide=.2); c.col = c.col * (1.12 - .25 * step(12, 2, c.z))[:, None]
def make(state='whole'):
    b = Building(boards, state, pages=1); hurt, ruin = state != 'whole', state == 'ruin'; b.soot = {'whole': [], 'damaged': [(X, -5, 12, 7), (X, -22, 3, 6)], 'ruin': [(X, -3, 13, 10), (X, -20, 4, 9), (X, -14, 16, 5)]}[state]; b.look |= {'whole': {}, 'damaged': dict(bright=.9), 'ruin': dict(bright=.82)}[state]; iron = metal(IRON * .8, rust=.4); dark = planks(FRAME, 3, level=False)
    for part, (post, mid) in WINGS.items():
        b.on(part); s = 1 if mid > post else -1; long = abs(mid - post); n = 7; wide = long / n; lost = {('damaged', 'DOOR'): (5,), ('ruin', 'DOOR'): (1, 4, 5), ('ruin', 'DOOR02'): (3, 6)}.get((state, part), ()); bare = ruin and part == 'DOOR'          # this wing has lost its grille, and half of its head
        for i in range(n):
            if i in lost: continue
            y = sorted((post + s * (i * wide + .03), post + s * ((i + 1) * wide - .03))); b.box((X - .22, X + .22), y, (LOW + (2.5 if hurt and i == 2 else .2), SILL + .3 - (4 if hurt and i == 6 else 0)), w=.07, fine=.6)
        across = lambda z0, z1, out=.5, paint=dark: b.box((X - out, X + out), sorted((post, mid)), (z0, z1), paint, w=.12, fine=.6)
        across(LOW, 2.3); across(SILL - .5, SILL + .5); across(7.6, 8.5, .38)
        for y0 in (post, mid - s * 1.05): b.box((X - .5, X + .5), sorted((y0, y0 + s * 1.05)), (LOW, SILL if bare and y0 != post else HIGH), dark, w=.12, fine=.6)
        if not bare:
            across(HIGH - 1., HIGH); m, w, h = (post + mid) / 2, long - 2.1, HIGH - 1.5 - SILL
            def grille(c, m=m, w=w, h=h): on = iron_scrolls(c.y - m, c.z - (SILL + .5 + h / 2), w, h); c.lay(c.all, DARK * .5); c.lay(on, IRON * 1.15 * (.8 + .4 * cloud(c.P, .5, 3, 2))[:, None], .6)
            b.box((X - .12, X + .12), sorted((m - w / 2, m + w / 2)), (SILL + .5, HIGH - 1.), grille, w=0, fine=1.3)
        for z in (3.2, 12.4): b.box((X + .22, X + .46), sorted((post - s * .1, post + s * 5)), (z - .35, z + .35), iron, w=.05, fine=.5)
        b.round([(0, .75), (.22, .75), (.22, 0)], put((X + .36, mid - s * 1.9, 8.05)), iron, 10, w=.06, fine=.5)
    b.on('body'); return b
