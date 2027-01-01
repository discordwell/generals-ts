# What stands on the Listening outpost on the road, and while it sets itself up or packs: the dish lies face down over the roof, and the legs along its sides. The same things as in outpost_dish.py, folded; the game unfolds them.
from vehicles import outpost_dish

REPLACES, DAMAGED = 'nvloutpost_a, nvloutpost_c', 'nvloutpost_ad, nvloutpost_cd'          # at rest both are alike
def make(hurt=False): return outpost_dish.make(hurt, up=False)
