# The Technical with the body of a cross-country car: technical.py draws it.
from vehicles.technical import jeep as make

REPLACES, DAMAGED = 'uvtechjeep', 'uvtechjeep_d'

def various(hurt=False): from vehicles import finds, rank_finds, technical_mixed; return finds.dealt(technical_mixed.jeep(hurt, rank_finds.bed(make(hurt), hurt, (-9.9, -2), 5.5, 7.56, 5.85, (-3.1, 5.6))))
