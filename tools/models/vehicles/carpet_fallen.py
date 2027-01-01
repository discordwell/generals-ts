# What falls when China's carpet bomber has been shot down: its burning body, the left wing folded back along it.
from vehicles import carpet

REPLACES = DAMAGED = 'nvcbomber_d1'
def make(hurt=False): return carpet.make(True, fallen=True)
