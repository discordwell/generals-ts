# The turret of the Avenger by itself, which the game sets on the bed of the car (avenger.py).
from vehicles.avenger import *

REPLACES, DAMAGED = 'avavnger_g', 'avavnger_gd'

def make(hurt=False, marks=None):
    v = Vehicle(coat(IVORY, IVORY * 1.05, PALE)); v.look['side'] = .5; v.look['bright'] = 1.24 if hurt else 1.14; v.look['dusty'] = 0; v.without.append('RECTANGLE02')
    if hurt: v.fires = [(.2, 1.9, 6.1, 2.8), (-4.4, 0, 4.9, 1.5), (4.6, -1.5, 1.6, 2)]; v.holes = [(1.9, 1.7, 5.4, .55)]
    arms = laser(v, ('TURRET01', *(('HOUSECOLOR02', 'BARREL') if hurt else ('HOUSECOLOR04', 'BARREL01')), 'HOUSECOLOR03'), (0, 0, 0), 0, hurt); marks and marks(v, arms); return v
def various(hurt=False): from vehicles import finds, rank_finds; return finds.dealt(make(hurt, rank_finds.avenger_gun))
