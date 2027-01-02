# The motorway bridge of concrete with four narrow lanes (docs/buildings.md, "Bridges")
from buildings.bridge_concrete import *
from buildings.bridge_tampico import ORANGE, CHALK

REPLACES = dict(whole=['cbbridgst2'])
def make(state): return Flyover((-181.5, -58.6, 60.8, 183.8), (-42.3, 43.5), pave=3., lanes=2, tone=.92, lines_=[(3.1, ORANGE, .66, .25), (20.5, CHALK, .52, .35)], soot=(.85, 15.)).make(state)
