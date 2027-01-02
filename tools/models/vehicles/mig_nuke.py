# The MiG of China's nuclear general: black and yellow at its nose and on the tips of its wings, and the sign for radiation where the other one has its stars.
from vehicles import mig

REPLACES, DAMAGED = 'nvmign', 'nvmign_d'
def make(hurt=False): return mig.make(hurt, nuke=True)

def various(hurt=False): from vehicles import finds, ideas_china, rank_finds; v = rank_finds.mig(make(hurt), hurt); ideas_china.mig(v, hurt); return finds.dealt(v)
