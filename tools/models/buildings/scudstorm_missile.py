# One missile of the SCUD storm in flight: a model of its own in the game. It is the one that lay on its ramp, call for call.
from buildings.scudstorm import *

REPLACES = {'whole': ['ubscudstrm_m']}


def make(state='whole'):
    b = Building(army, state); b.look |= dict(dusty=0, bright=1.03); missile(b, ['body'], [np.eye(4)]); return b
