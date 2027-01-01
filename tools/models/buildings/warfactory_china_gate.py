# The two wings of the gate of China's war factory, which slide apart before a vehicle comes out: green steel in a frame, across both a red disc with a star. Damaged, the right one hangs out of its track; in ruins the left one has sunk too.
from buildings.warfactory_china_parts import *

REPLACES = {'whole': ['nbwarfact_a8'], 'damaged': ['nbwarfact_a8d'], 'ruin': ['nbwarfact_a8e']}
LEAF, EDGE_ = rgb(116, 136, 86), rgb(150, 152, 146)
MID, LOW, HIGH = -27.28, 2.45, 22.7
# How each wing has gone out of its place: where about, and the turns
GONE = {'damaged': {'DOOR01': ((21.4, -34.7, .4), (('x', 7), ('z', -8)))}, 'ruin': {'DOOR01': ((21.4, -34.7, .4), (('x', 7), ('z', -8))), 'DOOR02': ((21.4, -19.9, -1.6), (('x', -18.8), ('z', 7.6)))}}

def leaf(c):
    """Upright ribs on green steel, a disc with a star in the middle of the gate, slanting stripes below"""
    steel(LEAF, .25)(c); front = np.abs(c.N[:, 0]) > .7; c.col = c.col * (1 - front * (.3 * ridges(c.y - MID, 2.45) ** 3))[:, None]; joints(c, (6.4, np.where(front, c.z, 3), 9.4), dark=.3, wide=.25)
    q = np.hypot(c.y - MID, c.z - 13.4); on = front * step(5.3, 5.2, q); c.lay(on, DARK * 1.3); c.lay(front * band(4.3, 5., q, .06), GOLD); c.lay(front * step(4.3, 4.24, q), rgb(178, 46, 36)); c.lay(front * step(.1, -.1, star(c.y - MID, c.z - 13.4, 3.1)), rgb(246, 232, 196))
    low = front * step(5.6, 5.5, c.z); k = np.abs(((c.y + c.z) / 3.4) % 1 - .5) * 2; c.lay(low * step(.45, .55, k), rgb(222, 178, 56)); c.lay(low * step(.55, .45, k), DARK * 1.5)
def make(state='whole'):
    b = Building(steel(EDGE_, .3), state); b.soot = {'whole': [], 'damaged': [(22, -30, 6, 8), (22, -38, 18, 6), (22, -17, 20, 6)], 'ruin': [(22, -31, 8, 11), (22, -19, 15, 10), (22, -39, 20, 7)]}[state]; b.look |= dict(bright={'whole': 1.1, 'damaged': .92, 'ruin': .84}[state], side=1.)
    for part, (y0, y1) in {'DOOR01': (-42, MID - .05), 'DOOR02': (MID + .05, -12.6)}.items():
        at, turns = GONE.get(state, {}).get(part, ((0, 0, 0), (('z', 0),))); b.on(part, lean=put(at, turned(*turns)) @ put(-V(*at))); b.box((20.85, 21.95), (y0 + .3, y1 - .3), (LOW + .3, HIGH - .3), leaf, w=.1)
        for z in ((LOW, LOW + 1.1), (HIGH - 1.2, HIGH)): b.box((20.35, 22.45), (y0, y1), z, w=.18)
        for y in ((y0, y0 + 1.2), (y1 - 1.2, y1)): b.box((20.35, 22.45), y, (LOW, HIGH), w=.18)
    b.on('body'); return b
