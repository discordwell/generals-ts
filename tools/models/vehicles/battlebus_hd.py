# The Battle bus as the films of the campaign show it: with mudguards, and without what scrap brings (battlebus.py).
from vehicles import battlebus

REPLACES = DAMAGED = 'uvbattbushd'
def make(hurt): return battlebus.make(False, True)
def various(hurt): return battlebus.various(False, True)
