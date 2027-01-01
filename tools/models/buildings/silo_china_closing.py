# China's missile silo after the missile has left: the arm goes down, the roof closes again. As silo_china_open.py, without the missile.
from buildings.silo_china_open import *

REPLACES = {'whole': kinds('', 'a3 a3n a3s a3ns'), 'damaged': kinds('', 'a3d a3dn a3ds a3dns'), 'ruin': kinds('', 'a3e a3en a3es a3ens')}
def make(state='whole'): return opened(state, {p: stowed(p, state == 'ruin') for p in SLIDES}, False)
