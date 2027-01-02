# The Battlemaster of the nuclear general: the same tank with a reactor's housing and two pale pipes behind its turret, rings round its barrel and a thick green brake at its end.
from vehicles import battlemaster

REPLACES, DAMAGED = 'nvbtmstrng', 'nvbtmstrng_d'
def make(hurt=False): return battlemaster.make(hurt, nuclear=True)
def various(hurt=False): return battlemaster.various(hurt, nuclear=True)
