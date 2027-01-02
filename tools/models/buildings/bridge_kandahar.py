# The stone bridge of the desert (docs/buildings.md, "Bridges"): most bridges of the maps on which people play are this one.
from buildings.bridge_parts import *

REPLACES = dict(whole=['cbwbridgekh'], damaged=['cbwbridgekh_d', 'cbwbridgekh_e'], ruin=['cbwbridgekh_r'])
def make(state): return Stone().make(state)
