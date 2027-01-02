# Europe's broad bridge over a deep gorge in winter (docs/buildings.md, "Bridges")
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbwbrdgelarc cbwbrdgearc_s'])                      # The game has none that is hurt.
def make(state): return snowy(broad, deep=-122.).make(state)
