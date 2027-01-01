# The Aurora of the superweapon general: nearly black, with a black box for his bomb's fuel on its back.
from vehicles import aurora
REPLACES, DAMAGED = 'avaurorasw', 'avaurorasw_d'
def make(hurt=False): return aurora.make(hurt, True)
