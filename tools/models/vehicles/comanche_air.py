# The Comanche of the air force general: the same. The white rings on its blades are in the game's own blur.
from vehicles.comanche import make

REPLACES, DAMAGED = 'avcomancheag', 'avcomancheag_d'

def various(hurt=False): from vehicles import finds, rank_finds; return finds.dealt(rank_finds.comanche(make(hurt), hurt))
