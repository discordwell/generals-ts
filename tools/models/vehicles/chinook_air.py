# The Chinook of the air force general: a fifth larger, with an armoured box at each side from which the men inside shoot.
from vehicles import chinook

REPLACES, DAMAGED = 'avchinookag', 'avchinookag_d'
def make(hurt=False): return chinook.make(hurt, air=True)
def various(hurt=False): from vehicles import brought; return brought.chinook(make(hurt), hurt, air=True)
