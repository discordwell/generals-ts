# The B-52 when it is done and falls: a burning tube, its wings are gone (the game throws them off as pieces of their own).
from vehicles import b52

REPLACES = DAMAGED = 'avbomber_d1'
def make(hurt=False): return b52.make(True, wreck=True)
