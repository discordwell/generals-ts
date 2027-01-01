# What is left of the Emperor when he is dead: sunk on his tracks, one gun lost, his mast askew.
from vehicles.emperor import build

REPLACES = DAMAGED = 'nvovrlrdt_d1'

def make(hurt=True): return build('wreck')
