# Europe's broad bridge over a deep gorge (docs/buildings.md, "Bridges")
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cbwbrdgelarc'])                                    # The game has none that is hurt.
def make(state): return broad(deep=-122.).make(state)
