# What falls when the transport of cargo_gla.py has been shot down: its burning body with stumps of wings.
from vehicles import cargo_gla

REPLACES = DAMAGED = 'uvcargopln_d1'
def make(hurt=False): return cargo_gla.make(True, fallen=True)
