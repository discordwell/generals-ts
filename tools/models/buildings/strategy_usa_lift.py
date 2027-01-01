# While the gun of America's strategy center comes up: both lids of the pit turn open (DOOR01, DOOR02), the platform rises (GUN BASE), its table turns (GUN TURRET), and the barrel, which stood upright below, comes down (GUN). Shut, this is what covers the pit at all times.
from buildings.strategy_usa_gun import *
from buildings.strategy_parts import at_rest

REPLACES = {'whole': ['abstrategy_a1']}
DEEP, AWAY = put((0, 0, -41.18)), 60.                                     # so far the gun lies below; so far beside it the shut lids are made, or they would shade it

def make(state='whole'):
    b = Building(iron, state, pages=1); b.look |= dict(dusty=0); rest = {'GUN BASE': DEEP, 'GUN TURRET': DEEP, 'GUN': DEEP @ put(AXIS_, turned(('y', -90))) @ inv(put(AXIS_, turned(('y', -TILT))))}
    for part in LIDS: lid(b, part, part, 'above', AWAY); lid(b, part, part + '|below', 'below'); rest |= {part: put((0, -AWAY, 0)), part + '|below': inv(opened(part))}
    b.on('GUN BASE'); platform(b); b.on('GUN TURRET'); carriage(b); gun(b, put(AXIS_, turned(('y', -TILT))), ('GUN', 'GUN'), lambda c: polished(c, under=.84))      # upright as it comes, it shows its lower side: that is as bright here
    return at_rest(b, rest)
