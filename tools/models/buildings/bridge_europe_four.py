# Europe's narrow bridge with the lines of four lanes (docs/buildings.md, "Bridges")
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbbridgearc cbbridgearc'], damaged=['cbbridgearc_d cbbridgearc_d', 'cbbridgearc_e cbbridgearc_e'], ruin=['cbbridgearc_r cbbridgearc_r'])
def make(state): return narrow(4).make(state)
