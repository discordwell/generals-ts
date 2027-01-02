# The bridge of stone that is a thing of the map, and that a flood or a train tears down in a mission (docs/buildings.md, "Bridges"): two ends and two spans, each with the name of the game's piece that falls.
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cmfldbrdg'])
def make(state): return Europe(4, ends=(-128.9, -61.3, -.9, 59.3, 126.4), y=(-38.4, 38.6), pave=3.4, names=(LEFT_, SPAN, 'bridge_span01', RIGHT)).make(state)
