# Europe's broad bridge in winter (docs/buildings.md, "Bridges"): snow that was driven on
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbwbrdgearc cbwbrdgearc_s'], damaged=['cbwbrdgearc_d cbwbrdgearc_s', 'cbwbrdgearc_e cbwbrdgearc_rs'], ruin=['cbwbrdgearc_r cbwbrdgearc_rs'])
def make(state): return snowy(broad).make(state)
