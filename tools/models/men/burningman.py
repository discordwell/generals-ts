# A soldier in flames: his clothes are charred and glow at their seams. The fire itself is the game's.
from dying_parts import HEADS, burning_man

REPLACES, CARRIES = 'ciburn_skn', 'burning'
CHOICES = HEADS

def make(): return burning_man()
MOVES = [[('stand', .2, 30), ('stand', .9, 200), ('die_back', .9, 30), ('die_front', 2.1, 60)], [('die_back', 4.0, 30), ('die_back', 4.9, 30), ('die_spin', 6.5, 60), ('die_back', 9.6, 30)]]
