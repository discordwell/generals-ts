# The Spectre when it is done and falls: its wings and guns are gone.
from vehicles import gunship

REPLACES = DAMAGED = 'avsgunship_d1'
def make(hurt=False): return gunship.make(True, wreck=True)
