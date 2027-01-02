# Europe's broad bridge of stone, also in snow (docs/buildings.md, "Bridges")
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbwbrdgearc'], damaged=['cbwbrdgearc_d', 'cbwbrdgearc_e'], ruin=['cbwbrdgearc_r'])
def make(state): return broad().make(state)
