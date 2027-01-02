# The broad motorway bridge of concrete, which lies a little off its middle (docs/buildings.md, "Bridges")
from buildings.bridge_concrete import *
from buildings.bridge_tampico import ORANGE, CHALK

REPLACES = dict(whole=['cbwbrdgst'], damaged=['cbwbrdgst_d', 'cbwbrdgst_e'])
def make(state): return Flyover((-183.1, -60.1, 59.2, 182.), (-75.3, 76.4), (-119.6, -.4, 119.4), lanes=3, tone=.84, lines_=[(0., CHALK * .86, .55, 4.4), (4.8, ORANGE * 1.1, .9, .4), (22., CHALK * 1.15, .95, .55, True), (39., CHALK * 1.15, .95, .55, True), (56., CHALK * 1.05, .7, .45)], soot=(.0, 6.)).make(state)
