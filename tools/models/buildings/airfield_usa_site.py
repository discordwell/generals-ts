# The plate of America's airfield while it is built: it comes up under the scaffold, before the house does, and has to be the same plate as afterwards. The game has it in the model of its scaffold (_a6), whose bars stay the game's own.
# --state whole for day and night, where it lies deep below the ground before it rises; snow for the one model in which it lies above it from the beginning.
from buildings.airfield_usa_plate import *

REPLACES = {'whole': ['abarfrccmd_a6', 'abarfrccmd_a6n', 'abarfrccmd_a6sn'], 'snow': ['abarfrccmd_a6s']}
HIGH, DEEP = .24, {'whole': -53.75, 'snow': 0.}                            # a little lower than the finished one, which comes up through it

def make(state='whole'):
    b = Building(tarmac, 'whole'); low = put((0, 0, DEEP[state]))
    def level(c): c.P = c.P - (0, 0, DEEP[state]); c.z = c.P[:, 2]; tarmac(c)
    b.on('MESH02', lean=low)
    for x, y in (((-77, 20), (-66.9, 4.6)), ((20, 110.6), (-66.9, 4.6)), ((-36.7, 25.9), (4.6, 61.8))): b.floor(box(*x, *y), HIGH, level)
    if state == 'snow': leaning(b, 0)
    b.on('body'); return b
