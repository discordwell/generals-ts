# China's secret policeman: the hacker once more, with a lamp that shines at the tip of his aerial; the lid of his pack, the skirt of his jacket and a broad stripe down each trouser leg have the army's colour.
import hacker
from hacker import *

REPLACES, CARRIES, WITHOUT = 'nihacker', 'police', 'hacker, suitcase, suitcase lid, antenna 1, antenna 2, mesh02'          # the game's man is put together of parts: all of them go

def make():
    m = hacker.make(army=True); lamp(m); cloth = m.leg.paint
    def striped(c): cloth(c); c.lay(band(.54, .96, c.v, .012) * step(2.96, 3.02, c.z), ARMY, .9, .02, team=True)
    skirt = m.part('skirt'); hem = skirt.paint
    def whole(c): hem(c); c.lay(c.all, ARMY * .96, .9, team=True)
    m.leg.paint, skirt.paint = striped, whole; return m
