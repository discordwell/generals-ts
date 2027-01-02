# The command center of China's infantry general, with a rifle on the plate before its garage.
from buildings import command_china as china

EVENLY = True
REPLACES = china.kinds('nbconyardi')
def make(state='whole'): b = china.center(state, china.rifle); b.without.append('PLANE03'); return b
