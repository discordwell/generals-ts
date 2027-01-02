# The gate of the propaganda center's hall: a steel shutter in the frame, which rises with the game's. One file for all states, as in the game.
from buildings.propaganda_parts import *

REPLACES = {'whole': ['nbpcenter_a1']}
def make(state='whole'):
    b = Building(steel(rgb(112, 120, 112), .3), state); b.look |= dict(bright=.8, dusty=.4)
    def slats(c):
        """Green plates with a stud on each, darker above, where the frame shades them."""
        steel(rgb(98, 112, 66), .4)(c); u, v = c.y - 43.4, c.z - 1.1; joints(c, (2.13, v, 0), dark=.42, wide=.22); joints(c, (2.05, u, 0), dark=.24, wide=.16); q = np.hypot((u / 2.05 + .5) % 1 - .5, ((v / 2.13) % 1 - .55)); c.col = c.col * (1 + .28 * step(.26, .18, q) - .3 * band(.24, .36, q, .03))[:, None] * (.72 + .3 * step(13, 5, v))[:, None]; c.lies -= .6
    b.on('GARAGE DOOR03'); b.box((12.7, 13.3), (35, 51.8), (1.1, 13.9), slats, w=.1); [b.box((13.2, 13.6), (43.4 + s * 3 - .8, 43.4 + s * 3 + .8), (3.4, 3.8), IRON, w=.08) for s in (1, -1)]; return b
