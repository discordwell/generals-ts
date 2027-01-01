# The door of the garage of China's command center, which swings up under the roof when a dozer comes out: green steel in four fields between ribs. Broken, it is bent and black.
from buildings.command_china_parts import *

REPLACES = {'whole': ['nbconyard_a7'], 'damaged': ['nbconyard_a7d']}
LEFT_, RIGHT_, X = 51.1, 27.7, 3.4
def leaf(c): steel(rgb(104, 128, 76), .25)(c); blotch(c, 1.08, .86, .12, 7); joints(c, (4.35, c.z, .4), dark=.3, wide=.2); c.lay(band(.3, 1.5, c.z, .05) * step(.45, .55, np.abs(((c.y + c.z) / 2.6) % 1 - .5) * 2), rgb(206, 166, 50)); c.lay(band(.3, 1.5, c.z, .05) * step(.55, .45, np.abs(((c.y + c.z) / 2.6) % 1 - .5) * 2), DARK)
def make(state='whole'):
    b = Building(leaf, state, pages=1); hurt = state != 'whole'; b.soot = [(X, 34, 12, 8), (X, 47, 4, 7)] if hurt else []; b.look |= dict(bright=.88 if not hurt else .98); rib = steel(rgb(84, 104, 62), .3); b.on('GARAGE DOOR'); b.box((X - .2, X + .2), (RIGHT_, LEFT_), (.1, 17.6), w=.08)
    for z in (4.75, 9.1, 13.45): b.box((X - .35, X + .5), (RIGHT_ + .2, LEFT_ - .2), (z - .35, z + .35), rib, w=.12)
    for n, y in enumerate((RIGHT_ + .5, 33.4, 39.4, 45.4, LEFT_ - .5)): b.box((X - .35, X + .5), (y - .4, y + .4), (.3, 17.5), rib, w=.12)
    for y in (36.4, 42.4): b.box((X + .1, X + .45), (y - 1.6, y + 1.6), (10.3, 12.3), lambda c: (c.lay(c.all, rgb(44, 54, 60), .4), np.subtract(c.lies, 1, out=c.lies)), w=.08)
    return b
