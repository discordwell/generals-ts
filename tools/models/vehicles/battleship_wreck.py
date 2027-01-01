# The battleship that sinks: its mast has come down over the funnels, the room from which the guns were led is torn open, the guns hang.
from vehicles import battleship

REPLACES = DAMAGED = 'avbattlesh_d1'
def make(hurt=False): return battleship.make('wreck')
