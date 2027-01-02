# The Battle bus once it has been shot down and has become a bunker (battlebus.py): it stands on its nose, its wheels are off, bonnet up, burnt out, and its men still shoot from its windows. The game has no colour of an army on it.
from vehicles.battlebus import *
from vehicles import battlebus

REPLACES = DAMAGED = 'uvbattbus_d1'
def make(hurt):
    v = Vehicle(battlebus.coat_); v.fires, v.singed = [(14.6, 0, 6, 5.6), (19, -4, 1.5, 4), (-16.5, -5.4, 14.8, 3.8), (-9, 5, 13.6, 3.4)], .3; lean = put((0, 0, -1.95), turned(('y', 5.5), ('x', -1)))
    bus(v, 2, lean); scrap(v, True, lean, 2)
    # Its wheels: those behind stand where they stood, one ahead is pressed below it, and one lies on its side
    v.on('BOX01', set=('b0', 'b1', 'b2'))
    for at, turn in (((-9.25, 5.75, 2.9), ('z', 84)), ((-9.25, -5.75, 2.7), ('z', -96)), ((8.7, 5.2, 1.9), ('z', 112))): spare(v, put(at, turned(('x', 5), turn)), 2.95, 2.3, lugs=14)
    spare(v, put((8.6, -8.15, 1.25), turned(('y', -90), ('x', 9))), 2.9, 2.2, lugs=14); v.without = ['OBJECT01']; return v
def various(hurt): from vehicles import finds, ideas_gla2; v = make(hurt); ideas_gla2.bunker(v, put((0, 0, -1.95), turned(('y', 5.5), ('x', -1)))); return finds.dealt(v)
