# The combat bike of a tunnel defender: a case for rockets on its right side.
from vehicles import bike

REPLACES, DAMAGED = 'uvcombiketn, uvcombiketn_a1', 'uvcombiketn_d, uvcombiketn_a1d'
def make(hurt=False): return bike.make(hurt, 'rocket')
def various(hurt=False): return bike.various(hurt, 'rocket')
