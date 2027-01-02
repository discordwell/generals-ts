# America's buildings while they are built and when they are sold: what stands round each of them, one line for each thing. The plate below the scaffold is the house's own.
#
#   make.py america_site OUT.glb --state barracks_yard       the fence, its lamps and what lies ready behind it (the game's _a4): comes up out of the ground
#                                        barracks_scaffold   open blocks of steel that rise one after the other round the house, and the plate below them (_a6)
#                                        barracks_crane      (_a5 while it is at work, _ab when it comes and goes; that of the command center is called _a3)
# Every part is made where it stands in the end and hangs on the game's part of that name. Before they move they lie elsewhere in the game's files, mostly deep in the ground, and not in all four of day, night, snow and night in snow in the same place: a file for each such place, with a number behind its name (barracks_yard2).
# In winter it is another file again, with `_snow` behind its name (barracks_yard_snow, for day and night): snow lies on all that is level and hangs in icicles from the scaffold, since what the drawing lays on by itself comes only after a minute, when the house stands.
import importlib
from buildings.america_site_parts import *

FORMS = '', 'n', 's', 'sn'
def round_(x, y, gap): return [(gap[0], y[1]), (x[0], y[1]), (x[0], y[0]), (x[1], y[0]), (x[1], gap[1])]          # the fence: all round, but for the corner at which one drives in

CENTRED = (-6, 6.5)                                                     # the game's site of the barracks stands so far beside the house; ours stands round it, but for the crane, which turns about its own foot

# ---------------------------------------------------------------- what lies ready
def command_yard(b):
    b.lean = put((0, 0, .5)); fence(b, round_((-74.2, 75.8), (-85.5, 87), (15.9, 6.3))); lamp(b, -72.6, -83.5, 45); lamp(b, 73.6, -82.5, 135); lamp(b, -72.4, 83.4, -45)
    girders(b, 8.1, -78.6, 14.5); pipes(b, -21, -75.9); pipes(b, -64.4, 30.9, 90); lumber(b, -64.3, 76, 88); generator(b, -19.1, 76.4); tanker(b, 11.7, 78.3); tubes_(b, -69, 4.3, 90); tubes_(b, -48.5, -76.8, 35); blocks(b, 62.6, -13.1, 90, ((73, -13.2, 53), (69.6, -8.7, 118))); goods(b, 57.3, -76.4); crate(b, 64, -63.8); crate(b, 37.5, -78.3); container(b, -67.7, -45.1, 90); foot(b, 58.7, 29.1, 90, (59.3, 36.3))
def barracks_yard(b):
    b.lean = put((*CENTRED, 0))
    fence(b, round_((-69, 81.7), (-70.6, 59.1), (15.9, 6.3))); lamp(b, -67.5, -68.8, 45); lamp(b, 79.5, -68, 135); lamp(b, -67.2, 56.8, -45)
    girders(b, 75.7, -42.2, 99.5); girders(b, 40, 57.6, 105, 62); pipes(b, -20.8, -61.7, 165); pipes(b, -60.9, 21.7, 90); lumber(b, -59.4, -33.7, 73); goods(b, 2.3, -61.8); crate(b, 30.2, 51.3, 145); tubes_(b, -48.5, -66.4, 35); container(b, -8.5, 52.7); tanker(b, 62.4, -62.5); generator(b, 31.6, -64.4); blocks(b, 76.3, -12.2, 90, ((66, -12.1, 53), (69.3, -16.6, 118))); b.lean = np.eye(4); foot(b, 82.1, 25.9, 90, (82.7, 33.1))
def factory_yard(b):
    fence(b, round_((-67.4, 74.5), (-85.2, 79.4), (15.9, 6.3))); lamp(b, -64.3, -82.8, 45); lamp(b, 71.8, -81.3, 135); lamp(b, -65.2, 75.7, -45)
    generator(b, 65.9, -70.4, 90); tanker(b, 63.9, -39.5, 90); blocks(b, 61, -13.1, 90, ((71.3, -13.2, 53), (68, -8.7, 118))); girders(b, 1.1, 72.6, 159.5); tubes_(b, -48.5, -74.4, 35); pipes(b, -58.3, 30.9, 90); lumber(b, -57.3, -33.7, 68); goods(b, 19.3, -76.1); container(b, -41.7, 69.3); crate(b, 30.4, 70.9, 145); foot(b, 69.6, 44.4, 90, (70.2, 51.7))
def supply_yard(b):
    fence(b, round_((-68.5, 73.7), (-63, 65), (15.9, 6.3))); lamp(b, -66.7, -61.2, 45); lamp(b, 71.6, -60.6, 135); lamp(b, -66.7, 62.8, -45)
    generator(b, -54.2, 54.1); tanker(b, -23.3, 56); girders(b, 16.7, -54.7, 3); girders(b, 65.4, -17.3, 90); pipes(b, -53.1, -53.6, .5); pipes(b, -58.3, 21.3, 90); tubes_(b, -58.7, -16.7, 65); tubes_(b, -21.7, -55.9, 121.5); goods(b, 57, -53.4); crate(b, 30.4, 55.3, 145); foot(b, 65.7, 25.9, 90, (66.2, 33.1))
def power_yard(b):
    fence(b, round_((-44.1, 44.2), (-51.2, 52.6), (15.9, 6.3))); lamp(b, -41.3, -47.7, 45); lamp(b, 41.3, -47.5, 135); lamp(b, -41.4, 49.6, -45)
    girders(b, 35.3, -8.9, 99.5); tubes_(b, -32.6, 39.4, 175); tubes_(b, -36.6, -43, 135); pipes(b, -35, 18.9, 90); goods(b, 19.3, -42.5); crate(b, -16.6, 43.2); generator(b, -9.9, -42.1); tanker(b, 4.5, 42.7); foot(b, 38.1, 17.6, 90, (38.6, 24.9))
def patriot_yard(b, lit=True): lit and lamp(b, -8.5, 10.6, -45); fence(b, [(7.8, -18.7), (-11.4, -18.7), (-11.4, 13.5), (23.2, 13.5), (23.2, -10)], gap=17)
def airfield_yard(b):
    fence(b, [(-38.4, -88), (-132.9, -88), (-132.9, 94.2), (130.1, 94.2), (130.1, 4.7)]); lamp(b, -128.7, -84.4, 45); lamp(b, 126.6, 90.4, -135); lamp(b, -128.4, 90.6, -45)
    pipes(b, -118, 40.1, 94); pipes(b, 96.1, 41.7, 49); lumber(b, 113.3, 75.9, 22); lumber(b, -118.7, 76.3, 158); tubes_(b, 50.9, -60.9, 172.5); tubes_(b, -58.2, 82.4, 125); blocks(b, -5, 88.4, 0, ((-5, 78.1, 143), (-.5, 81.4, 28))); girders(b, -124.8, 2.8, 85.5); goods(b, -122.7, -57.9, 90); container(b, 77.7, 78.5); generator(b, 119.5, 21.4); tanker(b, 30.3, 86.4); crate(b, 76, 56.8, 55); foot(b, -27.3, -85.7, 0, (-20.1, -86.2))
def strategy_yard(b):
    fence(b, round_((-83.1, 84.1), (-69.4, 61.3), (15.9, 6.3))); lamp(b, -81.1, -67.3, 45); lamp(b, 82.2, -66.8, 135); lamp(b, -79.9, 58.9, -45)
    girders(b, -77.3, -21.2, 99.5); girders(b, 47.5, 52.8, 34.5); lumber(b, -69.5, 49.8, 178); generator(b, -37.8, 51.5); tanker(b, -6.9, 53.4); blocks(b, 79.4, -13.1, 90); tubes_(b, -73.5, -52.6, 165); pipes(b, -76.5, 24.9, 90); goods(b, 62.2, -58.9); container(b, -.5, -60.8); crate(b, 26.5, 53.3, 145); foot(b, 84.1, 20.7, 90, (84.7, 27.9))
def cannon_yard(b):
    fence(b, round_((-66.1, 85.2), (-46.1, 54.8), (15.9, 6.3))); lamp(b, -64.1, -45.6 + 1, 45); lamp(b, 83.1, -43.8, 135); lamp(b, -64.5, 51.4, -45)
    generator(b, -54.2, 40.2); tanker(b, -23.3, 42.1); girders(b, 74.4, -17.3, 90); girders(b, 6.7, 43.1, 13.5); pipes(b, -20.9, -39.2, .5); tubes_(b, -58.7, -16.7, 65); goods(b, 47.5, -38.3); crate(b, 30.4, 43.2, 145); foot(b, 76.9, 25.9, 90, (77.4, 33.1))
def drop_yard(b): fence(b, [(7.8, -32.7), (-32.6, -32.7), (-32.6, 32.5), (31.3, 32.5), (31.3, -10)], gap=32); lamp(b, -31.6, 31.3, -45)

# ---------------------------------------------------------------- the scaffold: (part, x, y, z), and the plate below it: (part, x, y, height)
HUT, SMALL = dict(k=.75, bay=10.4), dict(k=.5, bay=7.6, storey=9.8)          # finer bars for what is small
BLOCKS = dict(command=[('BOX02', (-63.9, 56.6), (-41.1, 18), (0, 50.4), dict(bay=15)), ('BOX71', (-56.7, 44.6), (-67.4, -13.2), (0, 31.2), dict(bay=15)), ('BOX68', (-56.7, 44.6), (12.5, 66.8), (0, 31.2), dict(bay=15)), ('BOX04', (11.5, 49.7), (-67, -28.8), (0, 92.1))],
    barracks=[('BOX11', (-55.8, 57.4), (-44.7, 45.7), (0, 14.8), dict(k=.8, bay=13)), ('BOX10', (6, 47.7), (6.7, 38.6), (14.8, 24.3), HUT), ('BOX05', (-43.9, -2), (7.4, 38.4), (14.8, 23.1), HUT), ('BOX04', (-44.9, -1.3), (-36.5, -4.2), (14.8, 23.9), HUT)],
    factory=[('BOX04', (-48.7, 55.5), (-65.1, 5.3), (0, 42.8)), ('BOX05', (-48.9, 55.3), (5, 59.7), (0, 15.9)), ('BOX10', (-28.7, 3.2), (5, 25), (16, 31.1), HUT), ('BOX06', (-38.4, 11), (25, 51.6), (16, 50.7), HUT)],
    supply=[('BOX02', (-50, 54.6), (-.8, 45.4), (0, 41.1)), ('BOX68', (-39, 43.8), (-59.2, 4.7), (0, 20.4)), ('BOX04', (1.7, 20.6), (-56.8, -35.5), (0, 36.2))],
    power=[('BOX04', (-25.8, 25), (-31.9, 33), (0, 8.7), SMALL), ('BOX06', (-20.9, 7.2), (-11.3, 32.7), (9.1, 28.6), SMALL), ('BOX11', (-21.4, 6.4), (-30.8, -16.3), (9.1, 28.5), SMALL), ('BOX10', (9.3, 22.7), (15.3, 30.7), (9.1, 16), SMALL), ('BOX05', (-20.3, -12.5), (20.9, 29.3), (28.6, 44.1), SMALL)],
    patriot=[('BOX01', (-10.2, 21.7), (-18, 12.4), (0, 24.5), dict(bay=40, storey=30, k=1.4, every=1, rays=True))], drop=[('BOX01', (-30.2, 29.7), (-30.8, 30.7), (0, 24.5), dict(bay=30, storey=30, k=1.4, every=1))],
    airfield=[(part, *at, dict(row='dim', bay=16.5)) for part, *at in (('BOX02', (-41, 41.1), (8.7, 76.8), (0, 30.5)), ('BOX72', (-113.3, -42.7), (-75.9, 8.5), (0, 30.5)), ('MESH04', (-43, 34), (-72.3, 7.6), (0, 16)), ('BOX68', (34.4, 115.4), (-73.2, 7.6), (0, 16)), ('BOX04', (-88, -61.7), (18.9, 43.1), (0, 69.1)))],
    strategy=[(f'OBJECT{n}', x, y, (0, 25.1), dict(storey=26)) for n, x, y in (('01', (0, 64.5), (19.2, 41.6)), ('02', (0, 64.5), (-3.5, 19.2)), ('07', (0, 64.5), (-26.3, -3.5)), ('08', (0, 64.5), (-48.7, -26.3)), ('12', (-64.3, 0), (19.2, 41.6)), ('11', (-64.3, 0), (-3.5, 19.2)), ('10', (-64.3, 0), (-26.3, -3.5)), ('09', (-64.3, 0), (-48.7, -26.3)))],
    cannon=[('BOX72', (-.6, 68.5), (-31.8, 35), (.4, 27.4)), ('BOX71', (-56.8, -1), (8.2, 35), (0, 39.1)), ('BOX02', (-56.8, -.9), (-31.8, 8.9), (1.3, 51.7))])
FAR = dict(command=dict(far=(0, 3)))                        # the command center stands with its tower behind, and one looks at that through two other blocks
PLATES = dict(command=('BUILDING', 'command_usa', 'paving', [(-54, -65), (42, -65), (42, -38), (54.4, -38), (54.4, 16.5), (42, 16.5), (42, 65), (-54, 65)], .9), barracks=('BOX07', 'barracks_usa', 'paving', area_(-55.1, 55.1, -44, 44), .3), factory=('MESH02', 'warfactory_usa', 'yardfloor', area_(-47.1, 53.5, -63.8, 58.2), .5), supply=('BOX27', 'supply_usa', 'padfloor', area_(-.2, 40.2, -38, 10), .7),
    power=('BOX04', 'powerplant_usa', 'paving', area_(-22.9, 22.8, -30.3, 31.1), .9), strategy=('MESH01', 'strategy_usa', 'paving', area_(-62.8, 64.2, -48.3, 41.1), 1.1))
def pit(c):
    """The strategy center is known by it from the first day: a deep black hole, its rim soft and dark. Neither sand nor snow lies there"""
    importlib.import_module('buildings.strategy_usa').paving(c); far = np.maximum(np.abs(c.x - 20.5) - 12.5, np.abs(c.y + 23) - 9.3) + 1.6 * (cloud(c.P, .35, 4, 2) - .5); k = step(3., -.8, far); c.col = mix(c.col, rgb(13, 12, 12), np.sqrt(k)); c.lies -= 2 * step(0, .3, k); c.rough[:] = .95
def plate(b, name):
    """The plate on which the house will stand, from the first day, painted by the house's own program: it lies a little lower than that, which comes up through it"""
    part, program, paint, plan, high = PLATES[name]; b.on(part); b.floor(plan, high, getattr(importlib.import_module(f'buildings.{program}'), paint), fine=.8); b.sides(plan, high)
    if name == 'strategy': b.floor(area_(4.6, 36.4, -35.7, -10.3), high + .06, pit)
def scaffolds(b, name):
    all_ = [block[1:4] for block in BLOCKS[name]]
    for i, (part, x, y, z, *how) in enumerate(BLOCKS[name]): b.on(part); scaffold(b, x, y, z, others=all_[:i] + all_[i + 1:], before=all_[:i], **FAR.get(name, {}), **(how[0] if how else {}))
    if name in PLATES: plate(b, name)
    if name == 'airfield': b.on('MESH02'); tarmac = importlib.import_module('buildings.airfield_usa_plate').tarmac; [b.floor(area_(*x, *y), .24, tarmac, fine=.55) for x, y in (((-77, 20), (-66.9, 4.6)), ((20, 110.6), (-66.9, 4.6)), ((-36.7, 25.9), (4.6, 61.8)))]
    if name == 'cannon':                                                 # its plate with the black shaft
        own = importlib.import_module('buildings.particle_cannon_site').make('whole').pieces
        def unlit(paint): return lambda c: (paint(c), setattr(c, 'glow', c.glow * 0))
        for p in own: p.fine *= .6; p.paint = unlit(p.paint)               # its rings shine in the finished house only: while it is built it has no power
        b.pieces += own

# ---------------------------------------------------------------- where the parts lie before they move: (how far along x, y, z) from where they stand, turned before that by degrees about z, y, x
down = lambda z, *parts: {p: (0, 0, -z) for p in parts}
YARD = dict(command=(44.6, 0, 44.6, 0), barracks=(40.04, 40.04, 40.04, 49.14), factory=(40.54, 0, 40.54, 0), supply=(41.04, 0, 41.04, 0), power=(41.09, 0, 41.09, 0), patriot=(21.53,) * 4, airfield=(0, 0, 40.54, 0), strategy=(34.6, 0, 40.44, 0), cannon=(41.04, 0, 41.04, 0), drop=(21.53, 0, 21.53, 0))
FLIPPED = {'BOX11': (-15, 0, 7.35, 0, 180), 'BOX10': (0, 46.03, 7.46, 0, 0, 180), 'BOX06': (-13.76, 0, 7.27, 0, 180), 'BOX05': (0, 50.14, 7.31, 0, 0, 180), **down(10.08, 'BOX04')}
tower = lambda x, z: {**down(53.74, 'BOX02', 'MESH02', 'BOX72'), 'BOX04': (x, 0, z, 0, 89.5), 'MESH04': (40.38, 8.34, -73.82, 0, 0, -90), 'BOX68': (-38.73, 8.31, -76.93, 0, 0, -90)}
SCAFFOLD = dict(command=[('', 'n', {'BOX04': (53.88, 0, 0, 0, 180), 'BOX71': (0, 27, -54.03), 'BOX68': (0, -46.42, -54.03), **down(54.03, 'BUILDING', 'BOX02')}), ('s', 'sn', {})],
    barracks=[('', 'sn', {}), ('n', 's', {**down(15.45, 'BOX07', 'BOX11'), 'BOX10': (38.91, 0, 10.76, 0, 90), 'BOX05': (0, 17.08, -.75, 0, 0, -90), 'BOX04': (-10.12, 0, -40.62, 0, 90)})],
    factory=[(*FORMS, {'BOX10': (0, -20.09, -43.69), 'BOX06': (-27.4, 0, 0, 0, 180), 'BOX05': (0, -55.06, -43.66), **down(43.66, 'MESH02', 'BOX04')})],
    supply=[('', 's', 'sn', s := {'BOX04': (26.05, 0, 0, 0, 180), 'BOX68': (0, 58.73, -54.03), **down(54.03, 'BOX02', 'BOX27')}), ('n', s | {'BOX27': (0, 58.73, -54.03)})],
    power=[('', 'n', 'sn', FLIPPED), ('s', {})], patriot=[(*FORMS, down(29.14, 'BOX01'))], drop=[('', 'n', 'sn', down(29, 'BOX01')), ('s', down(.21, 'BOX01'))],
    airfield=[('', tower(-69.06, -128.9)), ('n', tower(-71.26, -128.92)), ('s', {}), ('sn', tower(-74.03, -128.94))],
    strategy=[('', 'n', 'sn', {}), ('s', {**down(7.79, 'MESH01'), 'OBJECT02': (5.03, 0, -71.59, 0, -90), **{f'OBJECT{n}': (5.44 * s, 0, -71.59, 0, -90 * s) for n, s in (('07', 1), ('08', 1), ('01', 1), ('10', -1), ('11', -1), ('12', -1), ('09', -1))}})],
    cannon=[('', {'BOX71': (0, -26.86, -13.01), **down(.32, 'ABSDILINK2', 'BOX02')}), ('n', 's', {'BOX72': (-3.04, 0, -75.5, 0, -88.41), 'BOX71': (0, -26.86, -45.53), **down(74.98, 'ABSDILINK2', 'BOX02')}), ('sn', {'BOX71': (0, -12.51, 0)})])

# ---------------------------------------------------------------- the crane: one for all. Where it stands, where its arm looks, and for each place in which its parts wait: whose that is, where the arm looks then, and how each part lies, seen along the arm
def pose(low, mast, arm, front, back, hook, ring=0.): up = lambda z: (0, 0, -z) if np.ndim(z) == 0 else z; return {'BOX07': up(low), 'BOX03': up(mast), 'BOX64': arm, 'BOX08': arm, 'BOX65': front, 'BOX13': back, 'BOX66': hook, 'BOX14': hook, 'CYLINDER01': up(ring)}
def sunk(low=19.78, mast=83.13, arm=133.3, ring=3.84, x=0., y=0., hook=None):
    """Arm and cables upright, all of it one in another below the ground"""
    tip = (0, .31 - .2 * bool(x), 0) if x else (0, 0, 0); return pose(low, mast, (58.97 + x, -.32 + y, -arm, 89.69, -89.69, -90), (69.44 + x * .963, -.38 + y, 17.89 - arm - 5.75 * bool(x), -1.49, -105.5, 1.13), (63.33 + x * .879, -.35 + y, -31.76 - arm + 10.27 * bool(x), .34, -61.5, -.58), (-43.37 + x * .018, -1.47 + .59 * bool(x), -(hook or 142.25), .22, -1.03, -1.57), ring)
def swung(at, hook): return pose(at, at, at, at, at, hook)
day, rest = ('a5', 'ab'), ('a5n', 'a5s', 'a5sn', 'abn', 'abs', 'absn')
CRANES = dict(command=(61.26, 28.09, 161.24, [(('a5', 'a5n', 'a5s', 'a5sn', 'a3', 'a3n', 'a3s', 'a3sn'), None, sunk())]), barracks=(83.6, 22.49, 161.24, [(day + rest, None, sunk())]),
    factory=(71.09, 41.06, 161.24, [(day, 135.93, swung((.02, .57, 0), (-.31, -5.6, .56, .61, .4, -5.82))), (rest, None, sunk())]),
    supply=(67.39, 22.39, 161.24, [(day, 173.16, swung((-.1, -.25, 0), (6.77, 4.93, -4.94, -.2, -6.75, 5.19))), (rest[:-1], None, sunk()), (('absn',), None, pose(0, 0, (16.66, -.09, 2.14, 0, -16.67, -.09), (25.33, -.14, -.68, 0, -23.46, -.14), (6.53, -.04, -4.54, 0, -5.98), (-.19, -1.02, 12.51, .41, -1.15, -.71)))]),
    power=(40.58, 16.63, 161.24, [(day + rest[1:], None, sunk()), (('a5n',), None, pose(0, 0, (46.89, -.26, 22.51, .21, -53.33, -.42), (65.97, -.36, 30.61, .56, -68.83, -.81), (31.42, -.17, -5.57, .03, -24.83, -.15), (-13.54, -1.77, 35.49, .61, -3.45, -1.44), 1.39))]),
    airfield=(-30.79, -85.22, 65.74, [(('a5',), None, swung((0, 0, 0), (-.03, -.29, .04, 0, .05, -.5))), (('a5n', 'a5sn', 'ab', 'abn', 'abs', 'absn'), None, sunk(38.79, 102.14, 173.84, 22.85, -21.53, .11, 161.27)), (('a5s',), None, sunk(21.26, 84.61, 156.31, 13.58, -21.53, .11, 143.74))]),
    strategy=(85.93, 19.75, 161.24, [(day + rest[3:], None, sunk()), (('a5n',), 136.66, swung((.02, .55, 0), (.13, -4.54, .09, .71, -.06, -4.63))), (('a5s',), None, sunk(16.31, 78.22, 127.54, 3.16, hook=136.49)), (('a5sn',), None, pose(0, 0, (54.15, -.3, 34.78, .51, -67.47, -.76), (70.68, -.39, 47.29, 2.25, -82.96, -2.55), (46.01, -.25, 3.77, .09, -38.97, -.25), (-22.09, -1.83, 40.78, .68, -4.58, -1.51), 2.35))]),
    cannon=(73.97, 26., -147.26, [(day, -172.47, swung((.02, .55, 0), (-.04, -8.6, .71, .28, .1, -9.19))), (rest, None, sunk())]))

# ---------------------------------------------------------------- the files
GAME = dict(command='abbtcmdhq', barracks='abbarracks', factory='abwarfact', supply='absupplyct', power='abpwrplant', patriot='abpatriot', airfield='abarfrccmd', strategy='abstrategy', cannon='absdilink', drop='absupdrop')
YARDS = dict(command=command_yard, barracks=barracks_yard, factory=factory_yard, supply=supply_yard, power=power_yard, patriot=patriot_yard, airfield=airfield_yard, strategy=strategy_yard, cannon=cannon_yard, drop=drop_yard)
def lying(x=0., y=0., z=0., a=0., e=0., i=0.): return put((x, y, z), turned(('x', i), ('y', e), ('z', a)))
# What else the game has there and is no solid part: its own snow on the bars, the block below the crane, and lamps that are ours by night too. Its beams of light and the red lamp of the crane stay.
SNOW = dict(command='SCAFF02 SCAFF04 SCAFF68 SCAFF71', barracks='SNOW01 SNOW02 SNOW03 SNOW04', factory='SCAFF04 SCAFF05 SCAFF06 SCAFF10', supply='SCAFF02 SCAFF04 SCAFF68', power='SCAFF04 SCAFF06', patriot='SCAFF01', airfield='SCAFF02 SCAFF04 SCAFF68 SCAFF72 SCAFFBOX04', strategy='SCAFF01 SCAFF02 SCAFF03 SCAFF07 SCAFF08 SCAFF09 SCAFF10 SCAFF11', cannon='SCAFF02 SCAFF70 SCAFF71 SCAFF72 SCAFF72B', drop='SCAFF01')
BESIDE = dict(command='BOX09 OBJECT02 LINE03B', factory='BOX09 CYLINDER01', patriot='', drop='')
BONE = dict(patriot=(11.05, .67, 0), drop=(11.05, .67, 0), airfield=(10.8, 11.73, 0), command=(4.92, 2.66, .46))          # where the game has the bone of the fence, on which the whole yard comes up
STATES = {}                                                              # name: the game's models for which it stands, where its parts wait, whether its lamps are lit
def seasons(forms): return [(end, q) for end, snow in (('', False), ('_snow', True)) if (q := [f for f in forms if ('s' in f.lstrip('ab')) == snow])]
def put_in(name, kind, groups):
    count = {}
    for forms, *more in groups:
        for end, q in seasons(forms): n = count[end] = count.get(end, 0) + 1; STATES[f'{name}_{kind}{n if n > 1 else ""}{end}'] = ([f'{GAME[name]}_{f}' for f in q], *more)
for name in GAME:
    drops = [(d, name != 'patriot' or f != '') for f, d in zip(FORMS, YARD[name])]                          # by day no lamp stands beside the Patriot
    put_in(name, 'yard', [([f'a4{f}' for f, q in zip(FORMS, drops) if q == d], down(d[0], 'LINE03'), d[1]) for d in sorted(set(drops), key=drops.index)])
    put_in(name, 'scaffold', [([f'a6{f}' for f in forms], lies) for *forms, lies in SCAFFOLD[name]])
    put_in(name, 'crane', CRANES[name][3] if name in CRANES else ())
REPLACES = {state: models for state, (models, *_) in STATES.items()}

def make(state='barracks_yard', standing=False):
    """standing: as it is in the end, to look at"""
    name, kind, *winter = state.split('_'); kind = kind.rstrip('0123456789'); lies = STATES[state][1]; b = Site(state, {'yard': BESIDE.get(name, 'BOX09'), 'scaffold': SNOW.get(name, '') if winter else '', 'crane': ''}[kind].split(), keep=['OBJECT01', *['OBJECT01C'] * (name == 'supply')] if kind == 'crane' else [], snow=bool(winter)); b.turned(-135 if name in ('command', 'factory') else -45)          # the game's PlacementViewAngle
    if kind == 'yard': b.on('LINE03'); b.hang = 'LINE03', BONE.get(name, (4.92, 2.66, 0)); YARDS[name](b, **(dict(lit=STATES[state][2]) if name == 'patriot' else {})); b.cast or b.casts(area_(-1, 1, -1, 1), (.2, 1))
    elif kind == 'scaffold': scaffolds(b, name); part = BLOCKS[name][0]; b.hang = None; x, y, z = (sum(q) / 2 for q in part[1:4]); x, y, z = v_lean(lying(*lies.get(part[0], ())), np.array([(x, y, z)]))[0]; b.casts(area_(x - 1, x + 1, y - 1, y + 1), (z, z + 1))          # its bars throw no shadow, as the game's do not: it would lie as a net over the house. This one stays below the ground or inside them
    else: x, y, turn, _ = CRANES[name]; stands = at_(x, y, turn); crane(b, stands @ put((0, 0, -21.53 if name == 'airfield' else 0)))          # the airfield's stands deeper, so that it is no higher than the tower
    if standing: return b
    b.waits = {part: at_(x, y, lies or turn) @ lying(*q) @ inv(stands) for part, q in STATES[state][2].items()} if kind == 'crane' else {part: lying(*q) for part, q in lies.items()}
    return b
