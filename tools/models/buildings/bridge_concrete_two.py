# The motorway bridge of concrete, half as broad (docs/buildings.md, "Bridges")
from buildings.bridge_concrete import *
from buildings.bridge_tampico import ORANGE, CHALK

REPLACES = dict(whole=['cbbridgest'], damaged=['cbbridgest_d', 'cbbridgest_e'])
def make(state): return Flyover((-181.5, -58.6, 60.8, 183.8), (-42.3, 43.5), pave=5., lanes=2, tone=.86, lines_=[(3.1, ORANGE * 1.1, .9, .35), (14.5, CHALK * 1.15, .95, .5, True), (28., CHALK * 1.05, .7, .4)], soot=(.8, 6.)).make(state)
