# The same ramp, when it rises: the game has a model of its own for that.
from vehicles import landing_ramp

REPLACES = DAMAGED = 'avamphib_a1'
def make(hurt=False): return landing_ramp.make(part='CARGODOORCLOSE')
