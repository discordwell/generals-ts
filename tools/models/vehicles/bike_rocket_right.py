# The combat bike of a tunnel defender in a right bend: the same with a lower handlebar, since there the game has him and his hands lower.
from vehicles import bike

REPLACES, DAMAGED = 'uvcombiketn_a2', 'uvcombiketn_a2d'
def make(hurt=False): return bike.make(hurt, 'rocket', bend=', right')
def various(hurt=False): return bike.various(hurt, 'rocket', ', right')
