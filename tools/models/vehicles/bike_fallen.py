# The combat bike in the moment in which it topples over, since nobody sits on it any more: the same bike without a load. The game tips it.
from vehicles import bike

REPLACES, DAMAGED = 'uvcombike_f', 'uvcombike_df'
def make(hurt=False): return bike.make(hurt, '')
def various(hurt=False): return bike.various(hurt, '')
