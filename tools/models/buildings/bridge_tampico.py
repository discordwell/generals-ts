# The broad motorway bridge of concrete (docs/buildings.md, "Bridges"): thin orange lines and pale ones, where the road of the maps has them
from buildings.bridge_concrete import *

REPLACES = dict(whole=['cbtampico'], damaged=['cbtampico_d', 'cbtampico_e'])
ORANGE, CHALK = rgb(186, 142, 66), rgb(168, 170, 166)
class Tampico(Flyover): pale = 1.6
def make(state): return Tampico(pave=30.5, tone=1.06 if state == 'whole' else .99, lines_=[(15., ORANGE, .62, .35), (0., CHALK, .34, .5), (31., CHALK, .30, .6)], airy=.32).make(state)
