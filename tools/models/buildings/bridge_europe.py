# Europe's narrow bridge of stone (docs/buildings.md, "Bridges")
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbbridgearc'], damaged=['cbbridgearc_d', 'cbbridgearc_e'], ruin=['cbbridgearc_r'])
def make(state): return narrow().make(state)
