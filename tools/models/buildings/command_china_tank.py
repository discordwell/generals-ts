# The command center of China's tank general, with a tank on the plate before its garage.
from buildings import command_china as china

EVENLY = True
REPLACES = china.kinds('nbconyardt')
def make(state='whole'): b = china.center(state, china.tank_); b.without.append('PLANE03-'); return b
