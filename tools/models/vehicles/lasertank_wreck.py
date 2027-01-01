# What is left of the laser general's tank when it is dead.
from vehicles import lasertank

REPLACES = DAMAGED = 'avlasertnk_d1'
def make(hurt=False): return lasertank.make(True, wreck=True)
