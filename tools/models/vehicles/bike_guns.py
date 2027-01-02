# The combat bike of a rebel or of Jarmen Kell: two machine guns beside the tank, over their boxes of cartridges, in place of the bags.
from vehicles import bike

REPLACES, DAMAGED = 'uvcombikeg', 'uvcombikeg_d'
def make(hurt=False): return bike.make(hurt, 'guns')
def various(hurt=False): return bike.various(hurt, 'guns')
