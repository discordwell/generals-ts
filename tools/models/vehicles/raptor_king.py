# The King Raptor of America's air force general: the Raptor, a little larger, with dark bands along its wings and its back, and red lines.
from vehicles import raptor

REPLACES, DAMAGED = 'avraptorag', 'avraptorag_d'
def make(hurt=False): return raptor.make(hurt, king=True, size=1.1, shift=.3)
