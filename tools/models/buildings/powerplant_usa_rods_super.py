# The lid and the control rods of the superweapon general's power plant: as powerplant_usa_rods.py, but they shine blue. The blue light round the roof is the game's own and stays.
from buildings import powerplant_usa_rods as rods
from buildings.kit import rgb

REPLACES = {'whole': ['abpwrplantsw_a1'], 'damaged': ['abpwrplants_a1d'], 'ruin': ['abpwrplants_a1e']}
def make(state='whole'): return rods.make(state, rgb(70, 235, 245))
