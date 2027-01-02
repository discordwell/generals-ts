# The small bridge of concrete with one road (docs/buildings.md, "Bridges")
from buildings.bridge_concrete import *
from buildings.bridge_tampico import ORANGE, CHALK

REPLACES = dict(whole=['cbbridgsm'], damaged=['cbbridgsm_d', 'cbbridgsm_e'])
def make(state): return Flyover((-106., -34.7, 34.6, 105.9), (-22.1, 23.2), (-69., 0., 69.), 7., 8.5, -74.9, 2.6, 1, 4.6, (-10., -12., -15.), lines_=[(0., ORANGE, .62, .4), (13., CHALK, .48, .4)], soot=(.0, 5.)).make(state)
