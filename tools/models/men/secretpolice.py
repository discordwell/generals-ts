# China's secret policeman: the hacker once more, with a lamp that shines at the tip of his aerial; the lid of his pack and the hem of his jacket have the army's colour.
import hacker
from hacker import *

REPLACES, WITHOUT = 'nihacker', 'hacker, suitcase, suitcase lid, antenna 1, antenna 2, mesh02'          # the game's man is put together of parts: all of them go

def make():
    m = hacker.make(army=True); tip = m.part('aerial').net[-1].mean(0)
    def shine(c): c.lay(c.all, rgb(255, 206, 40), .4); c.glow += V(.30, .22, .04); c.open = 1.
    m.add('lamp', turned([(-.62, 0), (-.44, .44), (0, .62), (.44, .44), (.62, 0)], 9, tuple(tip + V(0, 0, .1)), about('y', -90)), solid('pack'), shine, fine=.5); return m
