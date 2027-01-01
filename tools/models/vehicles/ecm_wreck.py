# What is left of the ECM tank: burnt out, and askew. The left track has been torn off and lies beside him, two of its wheels have gone with it, so his stern is down on that side and the nose stands up with the right track in the air; the great dish has come off its mast and lies dented before the bow.
from vehicles.carriers_parts import *
from vehicles.ecm import GEAR, RING, ROOF, cab, deck, dish, hull, lights, plates_, works

REPLACES = DAMAGED = 'nvbanshee_d1'
LEAN = put((0, -.5, -.85), turned(('x', -9.5), ('y', -5.5)))               # he stands on the front wheels at the left and on the end of the right track

def make(hurt=True):
    v = Carrier(hull); v.look.update(side=.46, deep=.3, dusty=0); v.ash, v.left = .84, 0; v.on('CHASSIS', lean=LEAN)
    v.fires = [((-5, 0, 9), 4, (-1, .2, 0), 9), ((4, 4, 6.5), 2.6, (-1, .2, 0), 7)]; v.shots = [(-.6, 7.5, 6.5, 1), (4.4, -4.4, 6.7, .8)]
    deck(v, 2); cab(v, True); works(v, True); lights(v, 2); plates_(v, 2); gear(v)
    v.on('CHASSIS', lean=LEAN @ put((*RING, ROOF))); dish(v, True, np.linalg.inv(LEAN @ put((*RING, ROOF))) @ put((10.9, -2.3, 3.5), turned(('y', -14), ('x', 7), ('z', -4)))); return v

def gear(v):
    """Both sides of the running gear: whole at the right, at the left bare wheels, and the track that has run off them on the ground."""
    road, r, rise, ends, y, rollers = GEAR; out = y[1]; circles = [(x, rise, rise - .58) for x in road] + list(ends); p = belt(circles); place = lambda x, z: put((x, out - .56, z), LEFT); gone = (-10.6, -3.6)
    v.add(solid([np.c_[p[:, 0], np.full(len(p), k), p[:, 1]] for k in (y[0] + .6, out - .56)], 0), BLACK * 3, at=[FLIP], fine=.3); v.hull([(-14, 4.4), (-12.6, 2.2), (9.6, 2.2), (11.4, 4.4)], (y[0], y[0] + .9), BLACK * 3, fine=.3)
    right, left = [(x, rise, r) for x in road] + [(x, z, ends[0][2] - .06) for x, z, _ in ends], [(x, rise, r) for x in road if x not in gone] + [(ends[0][0], ends[0][1], ends[0][2] - .06)]
    for q in (r, ends[0][2] - .06): ringed(v, [FLIP @ place(x, z) for x, z, k in right if k == q] + [place(x, z) for x, z, k in left if k == q], q)
    ringed(v, [FLIP @ place(x, ends[0][1] + ends[0][2] - .32) for x in rollers], .5); chain(v, p, (-out, -y[0]), .56, tone=.5)
    v.round([(-1.6, .42), (.9, .42), (.9, 0)], [place(x, rise) @ put((-.9, 0, 0)) for x in gone] + [place(*ends[1][:2]) @ put((-.9, 0, 0))], IRON * .8, 8, w=.05); v.on('CHASSIS'); v.without += ['TREADSR02']
    ringed(v, [put((-10.4, 7.95, .4), turned(('y', -80), ('x', -14)))], r)          # one of the two that are gone
    chain(v, [(11.6, 2.6), (12., 1.5), (11.6, .6), (10.2, .12), (4, .1), (-2, .1), (-5.2, .2), (-6.5, .7), (-7.1, 1.6), (-6.7, 2.5)], (-1.6, 1.6), .5, put((0, 7.75, 0), about('z', -3)), tone=.62)
