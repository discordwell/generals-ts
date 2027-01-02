# Europe's narrow bridge with the lines of two lanes (docs/buildings.md, "Bridges")
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbbridgearc cbbridgearc2'], damaged=['cbbridgearc_d cbbridgearc2_d', 'cbbridgearc_e cbbridgearc2_e'], ruin=['cbbridgearc_r cbbridgearc2_r'])
def make(state): return narrow(2).make(state)
