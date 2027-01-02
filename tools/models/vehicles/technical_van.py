# The Technical with the body of a van: technical.py draws it.
from vehicles.technical import van as make

REPLACES, DAMAGED = 'uvtechvan', 'uvtechvan_d'

def various(hurt=False): from vehicles import finds, rank_finds, technical_mixed; return finds.dealt(technical_mixed.van(hurt, rank_finds.bed(make(hurt), hurt, (-12.3, 0), 5.25, 9.7, 6.45, (-3.6, 5.4))))
