# The missile of China's silo on its way: the same that stands in silo_china_open.py, painted as it stands, then laid along X with its tip ahead and one fin up, as the game's flies; whole from all sides, since it rises and comes down again. The game makes its fire, its smoke and its flight.
from buildings.silo_china import *

REPLACES = {'whole': ['nbnrocket']}
def make(state='whole'):
    b = Building(heavy(), state, pages=1); b.look |= dict(bright=BRIGHT['whole'], side=.95, dusty=0.); b.from_below = True; b.on('ROCKET'); missile(b, (0, 0, 0), sky=.35); shown(b, ROCKET=((0, 0, 0), put((0, 0, 0), turned(('x', -90))) @ put((0, 0, 0), turned(('y', 90))))); return b
