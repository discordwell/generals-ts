# The power plant of China's nuclear general: powerplant_china.py with four ribbed ducts round its tower and two chimneys on the roof of the house.
from buildings.powerplant_china import *

REPLACES = kinds('nbpwrpti')
def make(state='whole'): return plant(state, nuclear=True)
