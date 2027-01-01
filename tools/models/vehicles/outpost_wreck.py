# What is left of the Listening outpost: burnt out, its left front wheel torn from the axle and lying aside, so that the cab hangs down on that corner; its dish broken down over the roof, and one leg torn off beside it.
from vehicles.carriers_parts import *
from vehicles.outpost import WHEELS, arches, box, driver, frame, house, wheels
from vehicles.outpost_dish import gear, places

REPLACES = DAMAGED = 'nvloutpost_d1'

def make(hurt=True):
    v = Carrier(box); v.look.update(side=.46, deep=.3, dusty=0); v.ash = .86; lean = put((0, .3, -.45), turned(('x', -6.5), ('y', 2.6))); v.on('CHASSIS', lean=lean)
    v.fires = [((-3.3, 1, 17.4), 3.5, (-1, .1, -.25), 12), ((9, 0, 13), 3.5, (1, .1, .2), 8), ((-9.5, 5.6, 9), 2.2, (.25, 0, 1), 6)]; v.shots = [(-9.5, 5.6, 9.4, .9), (5.9, -5.6, 9.2, .9), (-15.6, -5.6, 9.2, .6)]
    frame(v); house(v, True); driver(v, True); v.on('HOUSECOLOR02', lean=lean); arches(v, True)
    v.on('CHASSIS'); wheels(v, askew={'TIRE01': put((14.6, 7.3, 1.25), turned(('x', 66), ('z', 34))) @ put(-V(*WHEELS['TIRE01'])), 'TIRE02': (('z', -17), ('x', -7)), 'TIRE04': (('x', -12),)})
    v.round([(-2.4, .34), (-.3, .34), (-.3, .8), (.2, .8), (.2, 0)], lean @ put((13.1, 4.6, 2.6), LEFT), IRON, 9, w=.06)          # the bare end of the axle
    at = {k: lean @ M for k, M in places(0).items()}; tip = put((0, -1.5, 0)) @ hinged((-16.4, 0, 16.2), ('x', 13), ('y', 5)); at |= {k: tip @ at[k] for k in ('LINE27', 'BOX31', 'HOUSECOLOR03')}; fall = hinged((13.5, .2, 13.7), ('x', -38), ('y', 12)); at |= {k: fall @ at[k] for k in ('SMALLDISH', 'HOUSECOLOR01')}
    down = put((-1.2, 5.6, .78), turned(('x', -94), ('z', 3))) @ np.linalg.inv(places(0)['ARM06']); at |= {k: down @ places(0)[k] for k in ('ARM06', 'HOUSECOLOR05', 'TOE16', 'TOE17', 'TOE18')}
    gear(v, at, True); v.folds = {'TURRET01': np.eye(4)}; return v          # so that no face is thrown away: from straight above one looked through the torn leg's foot
