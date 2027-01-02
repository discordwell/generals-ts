# The terrorist who dies of the blue poison.
from dying_parts import HEADS, gas_man, SHINES as SHINING

REPLACES, CARRIES = 'uitrst_sknb', 'gas'
SHINES = SHINING['blue']
CHOICES = HEADS

def make(): return gas_man('blue', pack=True)
MOVES = [[('stand', .36, 30), ('stand', .86, 60), ('stand', 1.36, -40), ('stand', 1.82, 30)], [('stand', 2.75, 30), ('stand', 3.1, 120), ('stand', 3.9, 30), ('stand', 5.5, -50)]]
