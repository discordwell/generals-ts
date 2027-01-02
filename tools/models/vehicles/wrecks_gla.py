# The burnt-out hulls of the GLA's vehicles, each out of the program of the living one and a few lines that say how it burnt (wreck_parts.py): python3 tools/models/vehicles/make.py wrecks_gla FOLDER/uvlitetank_d1.glb
from vehicles.wreck_parts import *
from vehicles.fallen_parts import BARED, RUSTED, Fallen, Loose, bore, buried, coarsely, in_halves, middled, off, sheeting, stand, sunk, tyre, wheel_off          # first: others change the toolbox
from vehicles import technical as cars, marauder as tank, radarvan as van_

def lies(x=0., y=0., down=0., z=0., at=(0, 0)): return put((*at, -down), turned(('x', x), ('y', y), ('z', z)))          # x: its left side is so many degrees up; y: its nose is so many down

def scorpion():
    """Its turret has gone and the shells below it have burnt; the lid of the engine is off, and the left track has run off its wheels."""
    lean = lies(-2.5, 1, .3); lid = hinged((-8.8, -1, 8.2), ('y', -12), ('x', 4), ('z', 7))
    v = Wreck('scorpion', lean=lean, runs=(GONE, None), moved=lambda part, m, s: lean @ lid if part == 'HOUSECOLOR01' and m[2] > 8.3 else None, fires=[(-.4, 0, 9.6, 6), (-7, -1, 8.2, 4)], soot=[(-7, -1, 8.2, 2.8), (3, 5.5, 7.5, 3)], saved=[(9.5, -3, 6, 5), (-12, -6, 4, 4), (8, 7, 6, 3)], most=1600)
    bore(v, put((-.4, .1, 9.6)), round_(3, 10), 3.2, (.1, .9, 1.3, .5, .1, .1, .6, .2, .1, .1)); bore(v, put((-7, -1, 8.2)), square((-2.6, 1.8), (-1.5, 1.4)), 1.6)
    v.chain([(-13.4, 3.6), (-13.8, 2.3), (-12.6, .7), (-9, .3), (-2, .25), (5, .25), (9.4, .3), (11.3, .8), (11.8, 1.7)], (6.2, 8.3), put((0, .5, 0), turned(('z', 2)))); return v

def marauder():
    """Hit from the left: that track lies on the ground, one of its wheels with it, and the hull is down on that side; the turret has gone, one lid of the engine stands open, and the chimney leans."""
    lean = lies(-3.5, 1, .5); lid, pipe = hinged((-4, 5.5, 7), ('x', -48), ('z', 5)), hinged((-13.3, -6, 6), ('x', 16), ('y', -12))
    def moved(part, m, s):
        if part == 'HOUSECOLOR01' and m[0] < 0 and m[1] > 0: return lean @ lid
        if s[0] > 8 and m[2] > 8 and m[1] < -7: return lean @ pipe
        if m[1] > 6 and m[0] < -6 and m[2] < 3: return GONE
    sheets = tank.ribbed; tank.ribbed = lambda *a, lift=None, **k: sheets(*a, **k)          # the sheet over its right track lies flat: bent up it was a pale sail with teeth, and a fish from behind
    v = Wreck('marauder', lean=lean, runs=(GONE, None), moved=moved, fires=[(6.3, 0, 7, 7), (-14, 0, 7.3, 4.5)], soot=[(5, 6, 6, 3.5), (-14, -3, 7.4, 3), (-5, -6, 5.5, 2.5)], saved=[(3, -9, 5.4, 4), (11, -8, 5, 5), (12, 3, 6, 3.5), (-15, 5, 6, 3)], most=1600, bright=1.2)
    bore(v, put((6.3, 0, 7.4)), round_(4.2, 12), 3.8, (.2, .5, 1.4, 1.1, .3, .1, .1, .4, 1, .6, .1, .1)); v.caved(-.5, 8, 5.3, 3.5, 1.2)
    v.chain([(-10.2, 3.2), (-11.6, 2.4), (-11.3, 1), (-8, .3), (-1, .25), (6, .25), (10.5, .3), (12.4, .9), (12.9, 2)], (8.3, 12.5), put(turn=turned(('z', 1.5)))); v.wheel_(1.6, 1.5, put((-9.8, 11.4, 1.1), turned(('y', -78), ('x', -20)))); return v

def quadcannon():
    """The guns have gone with a piece of the floor, the cab is torn askew on its frame, and the left front wheel lies beside it."""
    lean = lies(-3.6, 3, 1); cab = hinged((4.6, 0, 4), ('z', 7), ('x', 4))
    v = Wreck('quadcannon', lean=lean, moved=lambda part, m, s: GONE if part.startswith('TIRE') and m[1] > 0 or abs(m[1]) > 6 and m[2] < 2.2 and m[0] < 2 and s[0] < 3.5 or part.startswith('OBJECT') or part == 'RADARDISH01' else lean @ cab if m[0] > 4.6 else None,
              fires=[(-11, 2, 6.2, 2.5)], soot=[(-6, 0, 6.2, 5.5), (8, 2, 10, 4), (15, 2, 8, 3)], saved=[(8, -3, 10.9, 4), (16, -4, 7, 4), (-14, 5, 5.6, 4)], most=1700, least=1.5)
    v.add(CUBE[1]([(-.6, 1.3), (.5, 1.3), (.5, 0)], 8, 0.), hub(1.3), [lean @ put((x, 7.1 * s, 1.8), turned(('z', 90 * s))) for x in (-10.7, -7.9, -5.1, -2.3, .5) for s in (1, -1)], raw=True)          # road wheels with few faces
    bore(v, put((-6, .3, 6.2)), round_(3.4, 11, rough=.45, seed=3), 2.4, (.1, .6, .2, .9, .1, .3, .1, .7, .2, .1, .4)); v.caved(8, 1.5, 10.9, 4, 1.4); stand(v, [(15.8, 8.4, 42, 26, .35)], 2.3, 2, cols=12); return v

def technical(program, fires, soot, saved, lean, gone, bonnet, beside):
    """A pickup of the GLA: burnt from the bed to the bonnet, which stands open, some of its wheels off. gone: f(x, y) for wheels that are off."""
    cars.daubed = lambda c, on, *a, **k: 0 * on          # no signs on what is burnt
    lid = hinged((5.4, 0, 7.3), ('y', -bonnet), ('x', 5))
    v = Wreck(program, lean=lean, moved=lambda part, m, s: GONE if part.startswith('TIRE') and gone(m[0], m[1]) else lean @ lid if 8.5 < m[0] < 10 and 6.3 < m[2] < 7 and 7 < s[0] < 10 else None, fires=fires, soot=soot, saved=saved)
    for at, turn in beside: v.wheel_(1.9, 1.5, put(at, turned(*turn)))
    return v
def truck(): return technical('technical', [(-5, -1, 3, 2.5)], [(-9, 1, 3, 4.5), (2, 3, 9, 3)], [(-10, 5, 5, 5), (2, -5, 5, 5), (12, 4, 5, 4), (10, -4, 7, 3.5)], lies(-4, 5, 1.2), lambda x, y: (x > 0) == (y > 0), 40, [((11.5, 6, .9), (('y', -84), ('x', 6)))])
def van(): return technical('technical_van', [(3, 0, 9.4, 3)], [(-7, 0, 4, 5), (10, 2, 7, 3)], [(-9, 5, 6, 6), (8, -5, 5, 5), (0, -5, 7, 4.5)], lies(3.5, 2.5, 1.2), lambda x, y: x > 0 and y < 0, 0, [((10.5, -6.3, .9), (('y', -84), ('x', -8)))])
def jeep(): return technical('technical_jeep', [(8, 0, 7, 3)], [(-7, 0, 4, 4.5), (3, -2, 9, 3)], [(-8, 5, 6, 5), (3, 5, 6, 5), (11, -3, 6, 4.5)], lies(-3, -3, 1.1), lambda x, y: x < 0, 30, [((-10.5, 5, .9), (('y', -84), ('x', 10)))])

def buggy():
    """It has come down on its belly with all four wheels splayed out, and its cage is pressed in."""
    lean = lies(-4, 3, 2.2, 3)
    def moved(part, m, s):
        return GONE if part.startswith(('TURRET', 'TIRE')) or m[2] > 9 else None
    v = Wreck('rocketbuggy', lean=lean, moved=moved, fires=[(1, 0, 6, 5), (-6, 0, 6, 3.5)], soot=[(-5, 1, 6, 3), (3, 2, 7, 2.5)], saved=[(8, 0, 5, 3.5), (-7, -3, 5, 2.5)]); v.caved(1, .5, 8.7, 6, 1.6)
    out, skin = wheel_off(2.55, 2.8, 'ribs', .85, few=True)          # its four fat wheels are whole still, and one sees their ribs
    v.round(out, [along((x, y, 2.55 * np.cos(a) + .5 * np.sin(a) - .25), (x + steer, y + np.sign(y) * 3 * np.cos(a), 2.55 * np.cos(a) + .5 * np.sin(a) - .25 + 3 * np.sin(a))) for x, y, steer, a in ((7.2, 6, 1, .5), (6.9, -5.6, -.7, .28), (-6.2, 5.9, -.6, .25), (-6.4, -5.9, .4, .42))], skin, 12, w=0, raw=True); return buried(v)

def tractor():
    """Its great wheels are off: it lies on its belly, the cab burnt out, the mudguards bent, the drums gone with what was in them."""
    lean = lies(5, -4, 4.4, 0, (-1, 0))
    def moved(part, m, s):
        if part.startswith('TOX') or part.startswith('TIRE') or part.startswith('HOUSECOLOR'): return GONE
        if m[1] > 4 and m[2] > 7: return lean @ hinged((m[0], 4, 8), ('x', 22))
        if m[1] < -3.6 and 7 < m[2] < 12: return lean @ hinged((m[0], -4, 7), ('x', 35))
    v = Wreck('toxintractor', lean=lean, moved=moved, fires=[(-4, 0, 16, 5), (6, 0, 8, 5)], soot=[(-4, 2, 12, 4), (8, -2, 8, 2.5)], saved=[(9, 2, 10, 4), (-8, -3, 14, 4)]); bore(v, put((-3.8, 0, 16.4)), round_(1.9, 9), 3, (.1, .6, .2, .9, .1, .3, .1, .7, .2)); return buried(v)

def scud():
    """The rocket has burnt on its back and the frame has broken below it: its belly lies on the ground, the tail is held up by its last wheels, and the front has rolled over to the left, where that wheel has come off. The cradle has fallen askew over the trough, with plates and lids that the blast has thrown there."""
    front, rear = sunk((2, 0), 1.7, 1.3, 11), sunk((2, 0), 1.7, -4.6, -3); under = np.linalg.inv(front)
    v = Wreck('scudlauncher', moved=lambda part, m, s: GONE if part[:4] in ('TURR', 'WEAP', 'TIRE') or m[2] > 13.2 or part in ('HOUSECOLOR00', 'HOUSECOLOR06', 'HOUSECOLOR02', 'HOUSECOLOR03', 'HOUSECOLOR04') or abs(m[1]) > 7.2 and m[2] < 5 and abs(m[0]) < 4 or abs(m[1]) < 3 and s[0] > 15 and s[1] < 2 else None,
              fires=[(0, 0, 8, 5)], soot=[(3, 0, 8, 7), (-12, 0, 8, 5), (-10, -5, 8, 4), (22, 4, 12, 3)], saved=[(23, -6, 9, 5), (14, 7, 8, 5), (-22, 6, 9, 5), (-14, -7, 8, 5), (8, -6, 9, 4)], most=3000, least=2, bright=1.25); v.worn = .8; in_halves(.8, 3.2, rear, front)
    stand(v, [(17.4, -6.1, 8, -14, .3), (14.9, 9, 38, 30, .35)], 3.1, 2.3, cols=10, under=under, seed=3); stand(v, [(-17.5, 6, -4, 0, .3), (-17.5, -6, 5, 0, .3), (-7.4, 7.3, 24, 8, .3)], 3.1, 2.3, cols=10, under=np.linalg.inv(rear), seed=4)
    lying = put((-3.5, -.6, 10.6), turned(('x', 7), ('y', -2.5), ('z', -11))); iron = sheeting(rgb(132, 124, 104), 5, .64)
    for y in (-1.9, 1.9): v.box((-14, 14), (y - .5, y + .5), (-.45, .45), iron, at=[lying], w=0, raw=True)
    for x in (-13.2, -4.5, 4.5, 13.2): v.box((x - .55, x + .55), (-2.6, 2.6), (-.3, .75), iron, at=[lying], w=0, raw=True)
    for o, at, bend, tone, seed in (([(-4.2, -3.9), (3.1, -4.2), (4.4, -2.6), (3.9, 3.3), (1.4, 4.1), (-3.5, 3.6), (-4.4, .8)], put((13, .3, 10.9), turned(('x', 6), ('z', 9))), 16, rgb(150, 140, 98), 2), ([(-3.4, -3.2), (2.6, -3.8), (3.4, .4), (2.2, 3.9), (-2.6, 3.4), (-3.7, .9)], put((-9.6, .8, 9.7), turned(('x', -9), ('z', -14))), 22, rgb(118, 118, 78), 3), ([(-3.1, -2.9), (2.5, -3.1), (3.2, 1.9), (.4, 2.9), (-3.3, 2.3)], put((21.6, .2, 9.3), turned(('x', -7), ('y', 9), ('z', 5))), 14, rgb(128, 118, 84), 4)):
        v.plate(o, at, .3, bend, sheeting(tone, seed, .58))
    return v

def radarvan():
    """Burnt out, its dish has fallen backwards onto the roof."""
    lean = lies(-3.5, 2.5, 1.2); dish = lean @ put((-.6, 1.2, .5)) @ hinged((8.3, 0, 12), ('y', -66), ('x', 10), ('z', 24))
    van_.scorched = lambda paint, *a, **k: paint          # the hit one's burns, small and ragged, were a worn stencil here
    v = Wreck('radarvan', lean=lean, moved=lambda part, m, s: GONE if part.startswith('RADARU') or part.startswith('RADARP') or part.startswith('TIRE') and m[0] > 0 and m[1] > 0 else dish if part == 'RADAR' else None,
              fires=[(-9, 0, 12, 3)], soot=[(-9, 4, 12, 4), (3, -6, 9, 3.5), (-1, -1, 12, 3), (12, -4, 10, 3)], saved=[(12.5, 4, 9, 8), (4, 4, 11.5, 6.5), (8, 0, 17, 6), (-11, -6, 7, 6), (-6, 6, 8, 5), (6, -5, 12, 4)], most=1500, bright=1.25)
    v.plumes, v.eaves = [(9.8, 1, 8.3, 2.4, 5), (-8, 1, 8.2, 2.9, 5.5), (9.8, -1, 8.3, 2.4, 5), (-7.6, -1, 8.2, 3.2, 5.5)], 4.95
    v.under = rgb(186, 166, 120); bore(v, put((-1, -1.2, 12)), round_(2.4, 10, rough=.4, seed=6), 3, (.1, .8, .2, 1.1, .1, .3, .1, .9, .2, .1)); v.wheel_(2.2, 1.7, put((11, 7, 1), turned(('y', -84), ('x', 6)))); return v

def rubbish(c):
    """What is left of a load of drums, crates and dynamite: ash and cinders, and in them scraps, pale, rusty and black, no two alike."""
    c.lay(c.all, CHAR * 2.2); c.lay(.8 * step(.5, .6, cloud(c.P, .5, 61, 2)), ASH * .62)
    for k, tone in enumerate((BARED * .8, RUSTED * 1.2, rgb(150, 132, 92), CHAR * .5)): c.lay(step(.66, .7, cloud(c.P * V(1, 1.5, 1), .75, 62 + k, 2)), tone * .85)
    c.lies -= .8; c.bare = c.all
def bombtruck():
    """What it carried has gone off: an axle is broken and it lies on its left front corner with that wheel turned out from under it, the sides of the bed are blown outwards round a heap of burnt drums and scraps, the board over the cab is torn in two, and half of the plough hangs on by one end."""
    lean = sunk((-10.5, -6.75), .2, 3.9, 9.3); out = {s: hinged((0, 6.3 * s, 7.3), ('x', -s * (17 if s > 0 else 13))) for s in (1, -1)}
    def moved(part, m, s):
        if part.startswith(('BOMB', 'TIRE')) or m[2] > 14.9 and m[0] > .5 or m[1] > 5.5 and 6 < m[0] < 7 and m[2] > 10 or s[0] < 4.5 and 9 < m[0] < 12 and m[1] > 3 and m[2] > 8 or m[0] > 14.5 and m[1] > 2: return GONE          # also the left mirror, chimney, arm and half of the plough
        if m[0] < 1 and abs(m[1]) > 5.5 and m[2] > 7: return lean @ out[int(np.sign(m[1]))]
        if m[0] < -17 and m[2] > 7: return lean @ hinged((-19.6, -5.5, 7.2), ('y', -166), ('x', 7))
        if m[0] > 17.5: return lean @ put((-1.1, 0, .2)) @ hinged((18, -5.4, 4.6), ('x', 17), ('y', -13), ('z', -6))
        if m[1] > 4.3 and 6.5 < m[0] < 15 and 4.5 < m[2] < 8.2: return lean @ hinged((7.2, 5.5, 5.5), ('y', -13), ('x', 7))
    v = Wreck('bombtruck', lean=lean, moved=moved, fires=[(-9, 0, 9, 3)], soot=[(-10, 0, 9, 11), (5, 0, 13, 7), (13, 3, 8, 4)], saved=[(13, -4, 7, 5), (14, 4, 6, 3.5), (4, 5, 7, 3.5), (-17, 7, 10, 4), (-4, -7, 10, 4)], most=1450, least=1.7, bright=1.); v.worn = 1.; coarsely(.3)
    stand(v, [(13.4, 8.5, 32, 34, .35), (10.6, -6.9, 6, 20, .3)], 2.85, 2.1, seed=7); v.wheel_(2.7, 2, [put((x, -6.75, 2.5), turned(('z', -90))) for x in (-7.35, -13.76)]); v.splayed([(-8.2, 7.4, 28)], 2.7, 2)
    for s in (1, -1): v.caved(-10, s * 8.3, 9 - s, 6.5, 1.5, (0, s, .1))
    high = np.array([[.1, .2, .4, .2, .1], [.3, 1.3, .9, 1.5, .2], [.5, 1.8, 2.5, 1.2, .5], [.2, 1, 2.9, 2.1, .6], [.6, 2.2, 1.7, 2.6, .3], [.3, 1.1, 2.2, 1, .5], [.1, .6, .4, .9, .1]]); net = np.array([[(x + .9 * (i % 2 - .5) * (j % 2), y, 9.2 + high[i, j]) for j, y in enumerate((-6.1, -3.2, 0, 3, 6.1))] for i, x in enumerate(np.linspace(-19.2, -.6, 7))]); n = np.cross(np.gradient(net, axis=0), np.gradient(net, axis=1)); v.add([CUBE[2](net, n / np.linalg.norm(n, axis=-1, keepdims=True))], rubbish, lean, raw=True)
    for x, y, z, way, tilt, tone, k in ((-14.6, 2.6, 11.5, 40, 24, rgb(128, 66, 44), 1), (-9.6, -2.9, 11.7, -28, 12, rgb(122, 124, 120), 2), (-5.2, 2.2, 11.6, 74, -30, rgb(104, 98, 78), 3), (-17, -3, 10.9, 84, 8, rgb(92, 84, 74), 4)): v.round([(-1.75, 0), (-1.75, 1.3), (1.75, 1.3), (1.75, 0)], lean @ put((x, y, z), turned(('y', tilt), ('z', way))), sheeting(tone, k, .55), 9, w=0, raw=True)
    for x, y, z, way, tilt, long in ((-11.8, 4.1, 11.5, 62, 17, 3.1), (-7.2, .2, 12.1, -15, -14, 3.6), (-13.2, -4.6, 11, 24, 22, 2.6)): v.box((-long, long), (-.5, .5), (-.16, .16), sheeting(rgb(150, 124, 84), int(long * 9), .5), at=[lean @ put((x, y, z), turned(('y', tilt), ('z', way)))], w=0, raw=True)
    board = rgb(150, 138, 112); v.plate([(.1, -7.3), (5.2, -7.3), (5.3, -2.2), (4.3, .9), (5, 2.3), (3.2, 3.6), (2.3, 2.1), (.1, 3.2)], lean @ put((0, 0, 15.5), turned(('x', -2), ('y', -4))), .34, 7, sheeting(board, 6, .47)); v.plate([(-1.5, -1.9), (1.6, -2.1), (1.9, 1.2), (.3, 2.2), (-1.7, 1.3)], lean @ put((4.6, 6, 11.8), turned(('x', 78), ('z', 6))), .3, 20, sheeting(board, 8, .47))
    return buried(v)

# What flies off them when they die: turrets, guns, wheels, a box, a board
def scorpion_turret():
    """The small turret with the stump of its gun."""
    v = Fallen('scorpion', turns=True, flies=True, runs=(GONE, GONE), moved=lambda part, m, s: None if part in ('TURRET01', 'TURRETEL', 'BARREL01') else GONE, soot=[(-2, 1.5, 12, 3.5)], saved=[(2, -1.5, 11.5, 4)])
    v.snap((7.4, .1, 11.6), (1, 0, 0), GONE, None, sectors=6, rough=.5, deep=.5); v.lay(np.diag([.9, .9, .9, 1])); return middled(v, (1.8, 0, 0))
def piece(make):
    """Something that has no number of its own on the living one."""
    def one(): v = Loose('body'); make(v); return v
    return one
def charred(colour): return lambda c: (c.lay(c.all, colour), c.lay(.85 * step(.5, .68, cloud(c.P, .35, 51, 2)), CHAR * 1.6))
def drum(v):
    """A drum of poison, closed at both ends: old pale paint, half of it burnt, a band of black and yellow round its middle, and green at the bung that has burst."""
    def skin(c):
        q, way = np.hypot(c.b, c.c), np.arctan2(c.c, c.b) / (2 * np.pi); lid = step(.6, .8, np.abs(c.LN[:, 0])); rust = cloud(c.P, .5, 52, 3); c.lay(c.all, rgb(170, 161, 132))
        c.lay((1 - lid) * step(.72, .64, np.abs(c.a)), rgb(196, 158, 44)); c.lay((1 - lid) * step(.72, .64, np.abs(c.a)) * step(.3, .2, np.abs((way * 7 + c.a * .45) % 1 - .5)), CHAR * 1.5); c.lay((1 - lid) * band(.66, .8, np.abs(c.a), .04), CHAR * 2)
        c.lay(lid * band(1.42, 1.6, q, .05), CHAR * 2.5); c.lay(lid * step(.42, .3, np.abs(c.b * .8 + c.c * .6)) * step(1.42, 1.36, q), rgb(196, 158, 44)); c.lay(lid * step(.36, .28, np.hypot(c.b - .7, c.c + .75)), rgb(120, 190, 44)); c.lay(.6 * lid * step(.9, .3, np.hypot(c.b - .7, c.c + .75) + .5 * (rust - .5)), rgb(78, 112, 34))
        c.lay(.9 * step(.5, .6, rust - .08 * c.a - .4 * (c.a > 2.2)), CHAR * 1.5); c.lies -= .5
    half = [(.66, 1.72), (.76, 1.86), (.9, 1.86), (1., 1.72), (2.3, 1.72), (2.34, 1.84), (2.5, 1.84), (2.5, 1.66), (2.36, 1.62), (2.36, 0)]; v.round([(-x, y) for x, y in half[::-1]] + half, put(turn=turned(('y', -90))), skin, 16, w=0)
def armour(v):
    """A plate of armour that the blast has bent: pale metal, a slot to look through, rivets, and two holes of shots."""
    def skin(c):
        x, y = c.a, c.b; c.lay(c.all, rgb(196, 194, 178) * (.86 + .28 * cloud(c.P, .3, 51, 2))[:, None]); c.lay(.8 * step(.35, .1, c.edge), rgb(206, 204, 190))
        d = np.maximum(np.abs(x - 2.5) - .62, np.abs(y) - 1.35); c.lay(band(.05, .24, d, .05), rgb(206, 204, 190)); c.lay(step(.06, -.02, d), CHAR * .6)
        for u, w in ((4.1, 1.6), (4.1, -1.5), (-4.3, 1.6), (-4.3, -1.6), (.4, 1.6), (.4, -1.6)): q = np.hypot(x - u, y - w); c.lay(step(.34, .26, q), CHAR * 3); c.lay(step(.17, .1, q), rgb(196, 194, 180))
        for u, w, r in ((-1.5, .75, .62), (-3.1, -.3, .36), (-.5, -1.1, .3)): q = np.hypot((x - u) * .85 + .3 * (y - w), y - w) + 1.1 * r * (cloud(c.P, 1.3, 53, 2) - .5); c.lay(.6 * step(r * 2.4, r * 1.1, q), SCORCHED * 1.5); c.lay(step(r, r * .8, q), CHAR * .5)          # torn, each of another size: two round ones are eyes
        c.lay(.75 * step(.56, .7, cloud(c.P, .22, 55, 3) + .05 * (-x - 3)), CHAR * 2); c.lies -= .5
    v.plate([(-4.9, -2.1), (4.2, -2.1), (4.9, -1.2), (4.7, 2.1), (-4.9, 2.1)], put(turn=turned(('y', 90))), .24, 14, skin)
def panel(v):
    """A piece of the buggy's skin: sand paint, folded along its middle, its edge torn, eaten through by the fire in black patches. The game throws eight of them about."""
    def skin(c):
        k = cloud(c.L, .3, 57, 3); c.lay(c.all, rgb(204, 188, 132)); c.lay(.6 * step(.3, .1, c.edge), rgb(224, 212, 168)); c.lay(.5 * band(-.1, .1, c.b + .9, .06), CHAR * 3)
        for x in (-1.7, 1.5): d = np.maximum(np.abs(c.a - x) - 1.05, np.abs(c.b - .55) - .75) + .7 * (k - .5); c.lay(.6 * band(0, .3, d, .1), rgb(224, 212, 168)); c.lay(step(.08, -.05, d), CHAR * .6)
        c.lay(step(.58, .62, k), CHAR * .8); c.lay(.5 * band(.53, .6, k, .02), SCORCHED); c.lies -= .5
    v.plate([(-3.9, -1.7), (-.5, -2.1), (3.1, -2), (3.9, -.9), (3.5, 1.4), (1.4, 2.1), (-2.6, 2), (-3.9, .6)], put(turn=turned(('x', 60))), .16, 38, skin)
def boards(v):
    for y, a, b in ((-1.5, -5.4, 4.2), (0, -4.1, 5.4), (1.5, -5, 3.1)): v.plate([(a, y - .68), (b, y - .68), (b + .5, y - .2), (b - .4, y + .1), (b + .2, y + .68), (a + .3, y + .68), (a - .2, y)], put(), .5, 0, charred(rgb(140, 102, 66)))
OFF = {
    'avpowtruck_d2': tyre(3.1, 2.3, 'blocks', rim=.66), 'avpowtruck_d3': piece(armour), 'avpowtruck_d4': scorpion_turret,
    'uvmarauder_d2': piece(lambda v: v.round([(-6, 0), (-6, .5), (3.4, .45), (3.45, .85), (5.9, .8), (5.9, 0)], put(), charred(IRON * 1.3), 8)), 'uvmarauder_d3': off('marauder', lambda p, m: m[1] < -7 and m[0] < -12 and m[2] > 8, bright=1.4), 'uvmarauder_d4': off('marauder', lambda p, m: p == 'TURRET' and m[0] < 9.4, most=900, bright=1.4),
    'uvquadcann_d2': piece(boards), 'uvquadcann_d3': tyre(2.35, 2.2, 'blocks'), 'uvquadcann_d4': off('quadcannon', lambda p, m: p == 'CHASSIS' and m[0] > 18.8),
    'uvscudlchr_d2': off('scudlauncher', lambda p, m: p == 'CHASSIS' and -23 < m[0] < -16 and m[1] > 3.6 and m[2] > 8.5), 'uvscudlchr_d3': tyre(3.4, 3, 'blocks', pale=1.25, seed=3), 'uvscudlchr_d4': piece(lambda v: v.round([(-2, 0), (-2, .68), (1.4, .68), (2, .4), (2, 0)], put(turn=UP), charred(IRON * 1.2), 8)),
    'uvtoxintrk_d2': off('toxintractor', lambda p, m: p in ('TURRET', 'TURRETEL'), at=(3.4, 0, .6)), 'uvtoxintrk_d3': tyre(2.7, 2.3, 'rings'), 'uvtoxintrk_d4': tyre(5.4, 3.3, 'lugs'), 'uvtoxintrk_d5': piece(drum),
    'uvradarvan_d2': off('radarvan', lambda p, m: p.startswith('RADARPIECE'), lean=np.diag([.76, .8, .8, 1]), bright=1.6), 'uvradarvan_d3': off('radarvan', lambda p, m: p == 'RADAR' and m[2] > 14.5, without=['UVRADARVAN_D3'], bright=1.4), 'uvradarvan_d4': tyre(2.4, 2.3, 'blocks', seed=5),
    'uvbmbtruk_d2': tyre(2.9, 2.9, 'blocks', pale=.75, seed=7), 'uvbmbtruk_d3': off('bombtruck', lambda p, m: p == 'CHASSIS' and m[0] > 17.5), 'uvbmbtruk_d4': off('bombtruck', lambda p, m: p == 'CHASSIS' and m[0] < -18.5 and m[2] > 7, lean=np.diag([1, 1, .7, 1])), 'uvrockbug_d2': tyre(2.5, 2.8, 'ribs'), 'uvrockbug_d3': piece(panel)}

ALL = {'uvlitetank_d1': scorpion, 'uvmarauder_d1': marauder, 'uvquadcann_d1': quadcannon, 'uvtechtrck_d1': truck, 'uvtechvan_d1': van, 'uvtechjeep_d1': jeep, 'uvrockbug_d1': buggy, 'uvtoxintrk_d1': tractor, 'uvscudlchr_d1': scud, 'uvradarvan_d1': radarvan, 'uvbmbtruk_d1': bombtruck, **OFF}
