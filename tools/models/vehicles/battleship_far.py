# The same battleship where a map lets it lie far out at sea: its after turret looks ahead while it rests, and it has no lamps.
from vehicles import battleship

REPLACES = DAMAGED = 'avbattship'
def make(hurt=False): return battleship.make(False, aft=0.)
