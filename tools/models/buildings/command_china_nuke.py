# The command center of China's nuclear general, with the sign for radiation on the plate before its garage.
from buildings import command_china as china

EVENLY = True
REPLACES = china.kinds('nbconyardn')
def make(state='whole'): b = china.center(state, china.atom); b.without.append('PLANE03'); return b
