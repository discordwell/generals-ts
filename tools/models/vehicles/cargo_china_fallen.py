# What falls when the transport of cargo_china.py has been shot down: its burning body with stumps of wings.
from vehicles import cargo_china

REPLACES = DAMAGED = 'nvcargopln_d1'
def make(hurt=False): return cargo_china.make(True, fallen=True)
