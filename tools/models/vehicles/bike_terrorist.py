# The terrorist on the combat bike: our terrorist with his red block before his chest and his tall pack, without the trigger, since he has both hands on the grips.
from vehicles.rider_parts import *
import terrorist

REPLACES = DAMAGED = 'uiter_local_skn, uitrst_skn rider'
def here(man):
    """He looks ahead while he lies on the tank, so his hood hangs far down his back: the pack sits below it. His shoes are dark."""
    man.parts = [p for p in man.parts if not p.name.startswith(('pack', 'pad', 'back', 'loop', 'box'))]; terrorist.sticks_behind(man, 7.2, 11.8); shoes(man, ARMY * .42, True)
make = ride(terrorist, 'UITRST', measure(head=(-.26, 0, 12.28)), off=('trigger', 'wire', 'socket'), fix=here, cover=('headcloth',))
