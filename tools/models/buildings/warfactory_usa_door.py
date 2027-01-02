# The gate of America's war factory: three plates of ribbed steel. When a vehicle leaves they go up one after the other and lie down below the roof, each on the game's bone. Broken, they are burnt and torn open.
from buildings.warfactory_parts import *

REPLACES = {'whole': ['abwarfact_a8'], 'damaged': ['abwarfact_a8d'], 'ruin': ['abwarfact_a8e']}
X, HALF = 36.9, 15.9
PLATES = {'MESH01': (.9, 8.9), 'MESH02': (8.9, 15.1), 'DOOR': (15.1, 22.9)}                # from where to where each goes while the gate is shut

def door(c):
    """Grey steel in level ribs, America's sign large and pale across all three plates, a star over a bar in a shield, yellow and black at the lower edge"""
    metal(rgb(128, 116, 98))(c); rib_ = ridges(c.z - .9, 1.55); c.col = c.col * (.84 + .16 * rib_)[:, None]; u = c.y - MID; front = (c.N[:, 0] > .5) * 1.; c.lay(front * .7 * np.maximum(star(u, c.z - 14.2, 4.4), step(.1, -.1, np.maximum(np.abs(u) - 2.6, np.abs(c.z - 8.6) - .6))), rgb(226, 214, 188)); c.lay(front * .55 * band(-.7, -.1, shielded(u, c.z - 12.3, 1.95), .1), PAINT)
    c.lay(.3 * front * step(.5, .75, cloud(c.P * V(1, 1, .2), .5, 4, 2)), rgb(92, 80, 64)); stripes(c, (c.z < 2.6) * front, 1.6, c.z + c.y); c.lies -= step(1.4, 2.2, c.z)          # it stands upright: snow on its ribs would be a grille of white stripes

def make(state='whole'):
    b = Building(door, state, pages=1); hurt, ruin = state != 'whole', state == 'ruin'; b.look |= dict(bright={'whole': 1.1, 'damaged': 1., 'ruin': .92}[state], dusty=.2, rim=.05, deep=.62)
    b.soot = {'whole': [], 'damaged': [(X, -22, 14, 9), (X, -42, 4, 6)], 'ruin': [(X, -24, 15, 12), (X, -40, 5, 9), (X, -18, 3, 5)]}[state]
    for part, (z0, z1) in PLATES.items():
        b.on(part); first = len(b.pieces); cut = lambda z: HALF - max(0, z - 16.8) * 1.08; zs = [z for z in np.arange(.9, 23, 1.55) if z0 - .01 < z < z1 - .2] + [z1]
        profile = [(z, w) for z in (z0, *([16.8] if part == 'DOOR' else []), z1) for w in (cut(z),)]; outline = [(MID - w, z) for z, w in profile] + [(MID + w, z) for z, w in profile[::-1]]
        b.add(solid([np.array([(x, y, z + .04 * (z < 10)) for y, z in outline]) for x in (X - .25, X + .1)], .08))
        for a, e in zip(zs, zs[1:]):                                     # the ribs: flat ones, which look ahead nearly as one field, or their upper edges glitter from where one plays
            w = min(cut(a), cut(e)) - .3; b.box((X, X + .3), (MID - w, MID + w), (a + .1, e - .06), w=.16)
            for sh in b.pieces[-1].sheets: sh.normal = unit(.1 * np.asarray(sh.normal, float) + V(1., 0, 0))
        if hurt and not ruin: broken(b, first, holes=[(X, -23.5, 13, 3.2)], rough=None)
        if ruin: broken(b, first, holes=[(X, -23, 14, 4.6), (X, -41, 7, 2.6)], rough=None)
        if hurt: b.add([panel(np.array([[0, 0, 1, X - 1.], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]), outline)], DARK * .6, fine=.3)          # behind its holes it is dark, and not the sunny floor of the hall
    b.on('body'); return b
