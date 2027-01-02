# The lorries and buses of the maps, one line for each, out of the cabs, beds and wheels of lorry_parts.py (docs/vehicles.md):
#
#   python3 tools/models/vehicles/lorries.py FOLDER [NAME ...] [--grey]
#
# makes FOLDER/NAME.glb for each, NAME being the game's model in whose place it stands. A name that ends in _d is the same lorry after a hit, _d1 its wreck. Needs numpy, Pillow and a C compiler.
#
# Tractor and trailer are parts of their own, CAB and TRAILER, since the game lets them swing against each other in a bend, and so is each wheel that it rolls. The trucks and buses of the towns are one stiff thing there, and have `CHASSIS` alone.
import os, sys, time
if __name__ == '__main__': sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:1] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'men')]           # so `kit` is that of the men, and ours is `vehicles.kit`
import smaller
from vehicles.lorry_parts import *

BLUE, FIRE, GREEN, TEAL, MOSS, PLUM, INK, OLD = rgb(38, 54, 118), rgb(178, 36, 24), rgb(64, 118, 52), rgb(40, 128, 158), rgb(74, 126, 72), rgb(112, 50, 52), rgb(68, 72, 78), rgb(116, 94, 86)
DENIM, DRAB = rgb(50, 64, 90), rgb(98, 102, 84)
GREY_WOOD, SHEET, BARN = rgb(142, 106, 80), rgb(140, 152, 158), rgb(96, 90, 62)

def axle(x, names, y=4.75, z=2.4, off=0.): a, b = names; return {f'TIRE{a:02}': (x, off - y, z), f'TIRE{b:02}': (x, off + y, z)}          # the part on the right, and the one on the left
RIG = {**axle(20.47, (1, 2)), **axle(5.69, (3, 4)), **axle(.07, (5, 6)), **axle(-36.32, (8, 10)), **axle(-41.95, (9, 7))}
TANKER = {**axle(20.68, (1, 2)), **axle(5.78, (3, 4)), **axle(.11, (5, 6)), **axle(-36.57, (8, 10)), **axle(-42.25, (9, 7))}
CONVOY = {**axle(19.22, (1, 2), 4.83, 2.5), **axle(4.58, (3, 4), 4.83, 2.5), **axle(-1.21, (5, 6), 4.83, 2.5), **axle(-34.04, (7, 8), 4.83, 2.5), **axle(-39.83, (9, 10), 4.83, 2.5)}
TIPPER = {'TIRE01': (18.54, -4.94, 2.76), 'TIRE02': (18.54, 4.94, 2.76), 'TIRE07': (-2.93, -4.3, 2.53), 'TIRE08': (-2.25, 4.25, 2.53), 'TIRE09': (-9.76, -4.34, 2.53), 'TIRE10': (-9.76, 4.25, 2.53)}
FIELD = {'TIRE01': (13.93, 4.61, 2.48), 'TIRE02': (13.93, -5.24, 2.48), 'TIRE03': (-6.02, 5.68, 2.48), 'TIRE04': (-6.02, -6.1, 2.48), 'TIRE05': (-11.6, 5.68, 2.48), 'TIRE06': (-11.6, -6.1, 2.48)}


# ---------------------------------------------------------------- lorries of more than one part
def warned(c, wall, t):
    """What a tank of fuel wears: a broad belt of yellow and black along each side, a red one above it, and the sign for what burns."""
    z = np.abs(c.c - 9.6); c.lay(wall * step(1.72, 1.62, z), TAR * .7); zebra(c, wall * step(1.42, 1.32, z), c.a + (c.c - 9.6) * 1.0, rgb(250, 206, 24) * 1.5, wide=2.1); c.lay(wall * band(11.9, 12.7, c.c, .06) * step(1.2, 1.1, t), FIRE * 1.4); [burning(c, wall, c.a, c.c, (x, 9.7), 2.9, rgb(214, 34, 20) * 1.4) for x in (-38.5, -22.3, -6.1)]
def poison(c, wall, t):
    """Another load: rust, and a black drop in a yellow field."""
    for x in (-34.5, -11): q = np.hypot(c.a - x, c.c - 9.9); c.lay(wall * step(3.1, 2.95, q), NIGHT); c.lay(wall * step(2.75, 2.62, q), rgb(244, 200, 30) * 1.35); drop = np.hypot((c.a - x) * (1 + .5 * np.maximum(c.c - 9.5, 0)), (c.c - 9.3) * np.where(c.c > 9.3, .62, 1)) - 1.15; c.lay(wall * step(.06, -.06, drop), NIGHT); [dot(c, wall, c.a, c.c, (x + u, 9.9 + w), .3, NIGHT) for u, w in ((-1.6, .5), (1.6, .5))]; c.lay(wall * step(3.6, 3, q) * step(8, 6, c.c) * .6, rgb(96, 110, 40))
def rig(v, cab, trailer): v.on('CAB'); cab(v); v.on('TRAILER'); trailer(v)
def tanker(metal, signs, cab): return lambda v: (rig(v, lambda v: longnose(v, cab, WHITE, 3), lambda v: tank_trailer(v, metal, signs)), v.wheels_(TANKER, 2.45, 2.15, DULL * 1.15, cols=11))
team = painted(5, 1.05, .25)
def convoy(load): return lambda v: (v.on('CAB'), snub(v, TEAL, rgb(150, 44, 34), 2), silver_roll(v, TEAL, team), v.on('TRAILER'), flatbed(v), edges(v, team), load(v), v.wheels_(CONVOY, 2.5, 2.2, DULL * 1.1, cols=11))
def loaded(**k): return lambda v: (v.on('BOXES'), crates(v, **k))
def ram(v, shine):
    for s in (1, -1): v.box((22.8, 24.7), (s * 3.4 - .3, s * 3.4 + .3), (4.6, 5.6), dark(), w=.05, fine=.4)
    bar(v, 26.5, 7.0, (4.7, 7.5), 1.3, 1.6, lambda c: (shine(c), line(c, 1., np.abs(c.c - 6.1) - .75, .12, .6), c.lay(step(.5, .7, c.LN[:, 0]) * step(.05, -.05, rounded(c.b, c.c, (-1.9, 1.9, 5.1, 7.1), .15)), TAR)), w=.2)
def nuke_lorry(v):
    v.on('FRONT'); snub(v, MOSS, rgb(150, 34, 26), 4, 1.2, -.35, ram)
    flare = lacquer(rgb(150, 34, 26), 6); [v.add(guard((18.54, 2.76), 3.95, (5.3, 7.75), 18, 168, .35), lambda c: (flare(c), c.lay(step(.5, .8, -c.LN[:, 2]), NIGHT)), M) for M in (NOTHING, FLIP)]; v.box((12.9, 14.9), (5.1, 7.5), (3.2, 3.9), lambda c: tread_plate(c, c.a, c.b, .5, SILVER * .8, TAR), both=True, w=.08)
    tipper(v, MOSS * 1.02, rgb(118, 40, 30)); drum_tank(v, 5.2, 12.6, 5.0, 3.6, 1.85, steel(SILVER * .9, .5)); v.box((11.4, 13.8), (-4.6, 4.6), (5.6, 11), dark(1.1), w=.15, fine=.5); [chimney(v, 12.7, s * 5.6, 6, 11.5, 16.4, .6, .36) for s in (1, -1)]; v.box((12.4, 13.0), (4.4, 5.6), (8.6, 9.1), dark(1.2), both=True, w=0, fine=.3); axles(v, (-9.76, -2.6, 18.54), 4, 2.6); warhead(v, -3.6, 12.85)
    v.on('HOUSECOLOR01'); v.shape([[(14.3, y, 15.2), (14.3, y, 16.95 - k), (16.9, y * .97, 16.5 - k), (18.8, y * .93, 15.65 - k), (18.6, y * .93, 15.0)] for y, k in ((-4.5, .35), (-3.5, 0), (3.5, 0), (4.5, .35))], team, .1); v.on('HOUSECOLOR02'); v.box((26.3, 26.75), (-1.7, 1.7), (5.3, 6.9), team, w=.06); v.wheels_(TIPPER, 2.95, 2.5, DULL)
def field(wreck=False):
    def draw(v):
        v.on('CHASSIS'); field_lorry(v, DRAB, rgb(214, 172, 106), wreck=wreck, lean=put((-.2, .5, -.75), turned(('x', -4.5), ('y', 2.2))) if wreck else NOTHING)
        if not wreck: return v.wheels_(FIELD, 2.48, 2.1, rgb(146, 116, 72), skew={'TIRE02': -8} if v.hurt else {})
        # two wheels are broken out and lie with their hubs up, the one ahead on the left from under its mudguard, the last one on the right
        v.lean = NOTHING; skin = tyre_skin(2.48, 2.1, rgb(140, 110, 70)); askew = {'TIRE01': ((13.9, 7.0, 2.6), ('x', 38), ('z', -24)), 'TIRE02': (None, ('z', -8)), 'TIRE04': (None, ('x', 6), ('z', 5)), 'TIRE05': (None, ('z', -5)), 'TIRE06': ((-11.9, -7.3, 2.6), ('x', -34), ('z', 14))}
        for name, home in FIELD.items(): at, *turn = askew.get(name, (None,)); v.round([(-1.05, 0), (-1.05, 2.1), (-.78, 2.48), (.78, 2.48), (1.05, 2.15), (1.0, 1.49), (.6, 1.2), (.85, 0)], put(at or home, turned(('z', 90 if home[1] > 0 else -90), *turn)), skin, 12, w=0)
    return draw

POISON = {'TIRE03': (-12.7, 5.4, 2.65), 'TIRE04': (-12.7, -5.4, 2.65), 'TIRE01': (8.4, 5.9, 2.65), 'TIRE02': (8.4, -5.9, 2.65)}
def toxic(wreck=False):
    """It carries drums of poison to the GLA. BOX04 is its load, which the game shows while it has one."""
    def draw(v):
        v.on('CHASSIS', lean=put((-.3, .4, -.9), turned(('x', -5), ('y', 2.5))) if wreck else None); lean = v.lean; slopecab(v, rgb(84, 102, 90)); poison_bed(v, rgb(84, 102, 90), team, wreck); r, long = DRUM; v.on('BOX04', lean=lean)
        stack_ = [(-17.75, y * 2.34, 6.5 + r + k * 2 * r * .97) for k in (0, 1) for y in (-2, 0, 2)]
        for i, at in enumerate(stack_[:3] if wreck else stack_): drums(v, at, 4, i, .8 * wreck or .35 * v.hurt)
        if not wreck: return v.wheels_(POISON, 2.65, 2.3, rgb(150, 130, 92), skew={'TIRE02': -7} if v.hurt else {})
        # its load has come down: some lie across each other on the bed, two have rolled away to the left
        for i, (at, *turn) in enumerate((((-15.5, -4.9, 13.3), ('z', 9), ('y', 4)), ((-9.6, .6, 13.5), ('z', -28), ('y', 7)))): drums(v, put(at, turned(*turn)), 2, 11 + i, .8)
        v.on('BOX04', lean=NOTHING); [drums(v, put(at, turned(*turn)), 1, 21 + i, .7) for i, (at, *turn) in enumerate((((-15.6, 15.9, 2.2), ('z', 64)), ((1.2, 11.2, 2.2), ('z', -38))))]
        v.on('CHASSIS', lean=NOTHING); skin = tyre_skin(2.65, 2.3, rgb(140, 120, 84)); askew = {'TIRE01': ((9.2, 7.3, 1.2), ('x', 78), ('z', 15)), 'TIRE02': (None, ('z', -9)), 'TIRE04': (None, ('x', 6))}
        for name, home in POISON.items():
            if name == 'TIRE03': continue          # it has flown off
            at, *turn = askew[name]; v.on(name, lean=NOTHING); v.round([(-1.15, 0), (-1.15, 2.25), (-.85, 2.65), (.85, 2.65), (1.15, 2.3), (1.1, 1.6), (.65, 1.3), (.9, 0)], put(at or home, turned(('z', 90 if home[1] > 0 else -90), *turn)), skin, 12, w=0)
    return draw


# ---------------------------------------------------------------- those of one part
ROTTEN = [(rgb(114, 74, 58), .52, .17), (rgb(70, 52, 50), .6, .2), (rgb(160, 150, 148), .56, .23)]          # what has come through its paint: rust, dark old rust, bare metal
BLEAK = [(rgb(108, 76, 62), .38, .17), (rgb(34, 36, 40), .62, .2), (rgb(150, 156, 160), .58, .23)]
def work(colour, spots, sheet, load=None):
    def draw(v):
        v.on('CHASSIS01' if v.hurt and not load else 'CHASSIS'); workcab(v, colour, spots); planked_bed(v, -16, 3.2, 7.75, 7.35, 13, GREY_WOOD, sheet, lambda v: stern_lamps(v, -15.9, 5, 5.2)); v.wheels_(mirrored([(10, 6.1, 2.55), (-8.2, 6.1, 2.55)]), 2.55, 2.1, RUSTY, parts=False, skew={2: -9} if v.hurt else {})
        if load: v.on('TRASH'); load(v, 7.35)
    return draw
def farm(part, bed, *paint, high=10.3, roof=None, rims=DULL, **k):
    def draw(v):
        v.on(part); farmcab(v, *paint, **k); stakes(v, -14.2, 2.5, 5.75, 4.7, high, BARN, 3); bed(v); v.wheels_(mirrored([(10.1, 5.75, 2.15), (-7.2, 5.75, 2.15)]), 2.15, 1.9, rims, parts=False, skew={0: 8} if v.hurt else {})
        if roof: roof(v)
    return draw


class Made:
    """One line: who draws it; what it is called in the game when it is hit, if the game has a model for that; what of the game's parts is left out, since ours has it in another part; where it burns then, [(x, y, z, radius)], and how much thin smoke lies over it; which lamp is out (1 left, -1 right, 0 both); its holes, {the side: [(where, half as long, half as wide, askew, seed)]}; its size and how far ahead it stands beside the one that has been drawn; and by how many degrees its walls look up to the light (`lifted`)."""
    def __init__(m, draw, hit=None, without=(), without_hit=None, fires=(), singed=.3, dead=-1, size=1., ahead=0., burns=None, lift=0.): vars(m).update(burns=burns, lift=lift, draw=draw, hit=hit, without=without, without_hit=without if without_hit is None else without_hit, fires=list(fires), singed=singed, dead=dead, size=size, ahead=ahead)
ALL = {
    'cvbigrig': Made(lambda v: (rig(v, lambda v: longnose(v, BLUE, rgb(240, 138, 40)), lambda v: van_trailer(v, rgb(104, 114, 114), rgb(44, 64, 136), rgb(240, 138, 40))), v.wheels_(RIG, 2.4, 2.15, DULL * 1.15)), lift=9),
    'cvtanker': Made(tanker(chrome(1.08, .12), warned, FIRE), lift=8),
    'cvtankerhd': Made(tanker(chrome(1.08, .12), warned, FIRE), size=.867, ahead=-.43, lift=8),
    'cvtankercn': Made(tanker(lacquer(rgb(162, 146, 126), 9, .2, .3, 7, .15, .25, .18), poison, GREEN), without=('OBJECT01',), size=.867, ahead=-.43, lift=14),
    'cvconvoy1': Made(convoy(lambda v: None), lift=6),
    'cvconvoy2': Made(convoy(loaded(rows=((-.1, 4.5),))), lift=6),
    'cvconvoy4': Made(convoy(loaded(rows=((-3.9, 3.8), (3.8, 3.8)), sheeted=True)), lift=10),
    'nvconvoy': Made(nuke_lorry, lift=16),
    'cvamblnce': Made(lambda v: (v.on('CHASSIS'), ambulance(v)), lift=44),
    'cvtruck': Made(work(OLD, ROTTEN, SHEET), 'cvtruck_d', ('MIRRORS', 'WHEELS'), ('MIRRORS01', 'WHEELS01'), [(11.4, -1, 7, 4.2), (-9.6, -6.6, 9.4, 4.6), (5.6, 3, 10.6, 3)], .12, 0, lift=24, burns=dict(top=[((-6.5, 2.2), 2.6, 1.5, 25, 3), ((5, -2.6), 1.4, .9, -30, 4)], left=[((5.6, 6.4), 1.5, 1.0, 60, 6)], right=[((5.4, 6.2), 1.6, .8, -20, 7)])),
    'cvtruck02': Made(work(INK, BLEAK, rgb(164, 84, 70), junk), 'cvtruck02_d', ('MIRRORS', 'WHEELS'), None, [(11.4, -1, 7, 4.2), (-9.6, -6.6, 9.4, 4.6), (5.6, 3, 10.6, 3)], .08, 1, 1.073, lift=24, burns=dict(top=[((5, 2.4), 1.5, .9, 30, 5)], left=[((5.6, 6.4), 1.5, 1.0, 60, 6)], right=[((5.4, 6.2), 1.6, .8, -20, 7)])),
    'cvspplytrk': Made(field(), 'cvspplytrk_d', (), None, [(11.6, 2.6, 8.2, 3.0), (-9.8, 3, 12.4, 4.4)], .22, lift=18, burns=dict(left=[((-10.5, 9.6), 2.6, 1.3, 30, 3), ((7.4, 6.9), 1.3, .8, 50, 4)], right=[((-3, 9.4), 2.4, 1.4, -35, 6)])),
    'cvspplytrk_d1': Made(field(True), None, ('03', '05', '01', '02', '06', '04'), None, [(11.6, 2.6, 7.8, 3.6), (-14, -2, 12.4, 4.6), (-1, 4, 11, 3.6)], .25, 0, lift=18, burns=dict(left=[((-10.5, 9.6), 3.4, 1.8, 30, 3), ((7.4, 6.9), 1.7, 1.2, 50, 4), ((-1, 8.6), 2.6, 1.5, -20, 8)], right=[((-3, 9.4), 3.2, 1.9, -35, 6), ((-12, 9), 2.6, 1.6, 20, 9)], top=[((8, 1.5), 1.9, 1.1, 20, 7)])),
    'cvtoxspplytk': Made(toxic(), 'cvtoxspplytk_d', (), None, [(11.2, 2.2, 8.2, 3.0), (-9, 5, 9, 4.), (3.6, -3, 12.7, 2.6)], .22, lift=18, burns=dict(left=[((4.8, 6.6), 1.4, .9, 40, 3)], top=[((3.4, -2.6), 1.6, 1., 30, 4)])),
    'cvtoxspplytk_d1': Made(toxic(True), None, ('HOUSECOLOR01',), None, [(11.2, 2.2, 7.8, 3.8), (-14, 3, 9.5, 5.), (3.6, -2, 12.2, 3.6)], .25, 0, lift=18, burns=dict(left=[((4.8, 6.6), 1.9, 1.2, 40, 3)], top=[((3.4, -2.2), 2.2, 1.4, 30, 4)])),
    'cvfiretck': Made(lambda v: (v.on('CHASSIS'), fire_engine(v), v.on('LADDER'), ladder(v, (-5.9, 14.7), (25.9, 17.0))), 'cvfiretck_d', (), None, [(-19, -2, 13, 4.6), (2.6, -6, 8, 4.2), (24.6, 4, 8, 3.6)], .25, 1, lift=44, burns=dict(left=[((-7.2, 10.2), 2.8, 1.5, 12, 2), ((9, 7), 2.0, 1.1, 70, 3), ((-18.6, 8), 1.8, 1.1, -40, 4)], right=[((-13, 10.2), 3.0, 1.5, -8, 5), ((15.6, 10.6), 2.2, 1.2, 25, 7), ((-2.4, 6.6), 1.8, 1.2, 60, 8)], top=[((-19.4, -1.6), 2.6, 1.6, 35, 4), ((12.5, 5), 2.2, .8, 5, 8)], ahead=[((2.6, 8.4), 1.8, 1.1, 30, 9)])),
    'cvtourbus': Made(lambda v: (v.on('CHASSIS'), coach(v)), 'cvtourbus_d', (), None, [(17.5, 1.8, 14, 4.4), (-19, -3, 13.4, 5.0), (1, 5, 13, 3.6)], .3, 1, burns=dict(top=[((17.6, 1.6), 2.8, 1.6, 20, 3), ((-20.5, -2), 3.0, 1.8, -15, 5)], left=[((-8.5, 7.4), 3.2, 1.7, 10, 2), ((11.5, 6), 2.2, 1.3, -25, 4), ((1, 12.6), 2.2, 1.1, 0, 8)], right=[((-14, 7.6), 3.0, 1.8, -12, 6), ((6, 8.6), 2.6, 1.3, 30, 7)], ahead=[((-3.6, 5.4), 1.9, 1.0, 15, 9)])),
    'cvdblbus': Made(lambda v: (v.on('CHASSIS' if v.hurt else 'CBDBLBUS'), double_decker(v)), 'cvdblbus_d', (), None, [(21.5, -1, 9, 4.2), (8.5, -1.2, 27, 4.0), (-17, 6, 16, 4.4)], .08, 0, lift=25, burns=dict(top=[((8.5, -1.2), 3.6, 2.1, 20, 5), ((-18, 1.8), 2.4, 1.2, -30, 6)], left=[((-14, 18.4), 3.8, 2.2, 15, 2), ((2.4, 9.2), 2.6, 1.5, -20, 3), ((12.4, 20.4), 2.4, 1.3, 35, 4)], right=[((-4, 17.8), 3.8, 2.1, -15, 7), ((9, 9.4), 2.6, 1.6, 25, 8)], ahead=[((3.2, 19.8), 1.9, 1.3, 20, 9)], behind=[((1.6, 9), 2.0, 1.6, 50, 4)])),
    'cvfrmrtrk': Made(farm('TRUCK LEFT HEMI', lambda v: hay(v, -14.2, 2.5, 5.55, 4.7, 12.2), DENIM, DENIM * 1.05, DENIM, 7), 'cvfrmrtrk_d', (), None, [(11.4, 1, 7.4, 3.8), (-10, -3.4, 11.6, 4)], .3, -1, lift=14, burns=dict(left=[((5.6, 5.4), 1.5, .9, 55, 3)], right=[((5.4, 5.6), 1.6, .8, -30, 4)], top=[((4.6, -2), 1.3, .8, 25, 5)])),
    'cvchkntrk': Made(farm('CHASSIS', lambda v: cages(v, -14.0, 2.4, 5.5, 4.7, 10.9), PLUM, rgb(232, 180, 78), PLUM * 1.05, 17, high=9.0, rims=RUSTY, ridge=SILVER * 1.0, flames=(rgb(244, 190, 66), rgb(214, 116, 36)), lamp=(13.6, 5.55, 4.5), roof=lambda v: hen(v, (4.3, 0, 11.75), .74)), 'cvchkntrk_d', (), None, [(11.4, 1, 7.4, 3.8), (-10, -3.4, 10.4, 3.2)], .0, -1, 1.115, lift=18, burns=dict(left=[((5.6, 5.4), 1.5, .9, 55, 3)], right=[((5.4, 5.6), 1.6, .8, -30, 4)], top=[((4.6, -2.6), 1.3, .8, 25, 5)])),
}


def make(name, hurt=False):
    m = ALL[name]; v = Lorry(hurt or name.endswith('_d1'), m.dead); v.lift = m.lift; v.wheels_ = lambda *a, **k: wheels(v, *a, **k); v.fires, v.singed, v.burns = (m.fires, m.singed, m.burns) if v.hurt else ([], 0, None); m.draw(v); v.without += list(m.without_hit if hurt else m.without); return v, m

def finish(v, m, path, replaces, grey=False):
    """Paints it and writes the file. Long ones need a wider sky than the toolbox gives a tank. Out: how many triangles, its size, and for each part where it lies."""
    at = np.concatenate([sh.at @ M[:3, :3].T + M[:3, 3] for p in v.pieces for sh in p.sheets for M in p.places]); far = 2 * np.abs(at).max(); quad_parts.Plain.ROOM = 720; quad_parts.Plain.SCALE = min(9., .97 * 720 / far); convoy_parts.MOST = 178_000
    picture, facts = kit.finish(v, grey); parts = kit.meshes(v); facts_ = kit.extras(v, replaces)
    for q in parts.values(): q[0] = q[0] * m.size + V(m.ahead, 0, 0)
    for t in [facts_.get('tread')] + facts_.get('treads', []):
        if t: t.update({k: round(t[k] * m.size, 3) for k in ('width', 'apart', 'link')}, axles=[round(x * m.size + m.ahead, 3) for x in t['axles']])
    kit.write(path, parts, picture, facts, replaces, facts_); all_ = np.concatenate([q[0] for q in parts.values()]); return sum(len(q[3]) for q in parts.values()), all_.min(0).round(1), all_.max(0).round(1), {k: len(q[3]) for k, q in parts.items()}

if __name__ == '__main__':
    words = [w for w in sys.argv[1:] if not w.startswith('--')]; folder, only = words[0], words[1:]; os.makedirs(folder, exist_ok=True)
    for name, hurt in [(n, h) for n, m in ALL.items() for h in (False, True) if not h or m.hit]:
        called = ALL[name].hit if hurt else name
        if only and called not in only: continue
        start, path = time.time(), os.path.join(folder, f'{called}.glb'); v, m = make(name, hurt); triangles, lo, hi, parts = finish(v, m, path, called, '--grey' in sys.argv); smaller.file(path); print(f'{called}: {triangles} triangles, from {lo} to {hi}, {os.path.getsize(path)} bytes, {time.time() - start:.1f} s, {parts}', flush=True)
