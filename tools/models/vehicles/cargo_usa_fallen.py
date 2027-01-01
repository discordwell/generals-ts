# What falls when the transport of cargo_usa.py has been shot down: its burning body with stumps of wings.
from vehicles import cargo_usa

REPLACES = DAMAGED = 'avcargopln_d1'
def make(hurt=False): return cargo_usa.make(True, fallen=True)
