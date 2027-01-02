# Europe's broad bridge with the lines of four lanes (docs/buildings.md, "Bridges")
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbwbrdgearc cbwbrdgearc2'], damaged=['cbwbrdgearc_d cbwbrdgearc2', 'cbwbrdgearc_e cbwbrdgearc2_r'], ruin=['cbwbrdgearc_r cbwbrdgearc2_r'])
def make(state): return broad(4).make(state)
