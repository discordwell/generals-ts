# The fan that turns on the generator behind China's internet center (internet_china.py), in every state of the house: in the original four blades painted on one pane.
from buildings.command_china_look import *

EVENLY = False
REPLACES = ['nbintcnt_f']
def make(state='whole'):
    b = Building(IRON, hidden=['FAN01']); b.on('FAN01'); x, y, z = -37.62, 34.12, 8.75
    def blade(c): steel(rgb(150, 138, 116), .25)(c); c.col = c.col * (1 - .35 * step(1.9, 2.5, np.hypot(c.x - x, c.y - y)))[:, None]; c.lies -= 1
    for i in range(5): b.box((.35, 2.35), (-.52, .52), (-.06, .06), blade, at=[put((x, y, z), turned(('x', 26), ('z', i * 72)))], w=.03)
    b.round([(-.35, .6), (.3, .55), (.42, .3), (.42, 0)], put((x, y, z), UP), steel(rgb(120, 112, 98), .2), 8, w=.05); return b
