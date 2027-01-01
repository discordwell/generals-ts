# The Raptor that flies from the aircraft carrier: the same, and smaller.
from vehicles import raptor

REPLACES, DAMAGED = 'pscarrapt', 'pscarrapt_d'
def make(hurt=False): return raptor.make(hurt, size=.745, shift=-.05 if hurt else -.85, singed=.35, charred=.97 if hurt else 0.)
