# A soldier who dies of the violet poison of General Thrax.
from dying_parts import HEADS, gas_man

REPLACES, CARRIES = 'citoxdth_sknp', 'gas'
CHOICES = HEADS

def make(): return gas_man('violet')
MOVES = [[('stand', .36, 30), ('stand', .86, 60), ('stand', 1.36, -40), ('stand', 1.82, 30)], [('stand', 2.75, 30), ('stand', 3.1, 120), ('stand', 3.9, 30), ('stand', 5.5, -50)]]
