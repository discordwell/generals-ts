# The Raptor on the lift of the aircraft carrier: the one that flies from it (raptor_carrier.py), as it stands below deck before the lift brings it up. It hangs on the part AIRPLANE01 of the lift's model, which the game moves.
from vehicles import raptor
from vehicles.kit import V, put

REPLACES = DAMAGED = 'psaircarrier_a2'
def make(hurt=False): v = raptor.make(size=.745, shift=-.85, part='AIRPLANE01'); v.stands = put((205.2, 0., 24.9)); return v
