# The GLA's tunnel defender with poison: the same man, but in place of the rockets he has a fat barrel in the army's colour on his back, with a pale lid and a light hose over his left shoulder.
import tunneldefender
from gla_rockets_parts import canister
from tunneldefender import CARRIES, CHOICES, MOVES, WITHOUT

REPLACES = 'uitunftox_skn'
def make(): return tunneldefender.make(back=canister)
