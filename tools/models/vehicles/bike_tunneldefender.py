# The tunnel defender on the combat bike: our tunnel defender with the pack of rockets on his back. His launcher lies in the case beside the bike.
from vehicles.rider_parts import *
import tunneldefender

REPLACES = DAMAGED = 'uitunf_skn2'
def here(man): shoes(man, rgb(104, 62, 36)); lower(man, ('pack', 'spare'), (-.15, 0, -1.55))          # his rockets end below his turban
make = ride(tunneldefender, 'UITUNF', measure(**HIGH), without=('warhead',), fix=here, cover=('wrap', 'fall'))
