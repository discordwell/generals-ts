# The aircraft that have come down, each out of the program of the living one and a few lines that say how it broke and burnt (wreck_parts.py, fallen_parts.py): python3 tools/models/vehicles/make.py wrecks_air FOLDER/avchinook_d1.glb
from vehicles.crusader_parts import star
from vehicles.fallen_parts import *

def chinook():
    """Broken behind the middle: its nose is in the ground, the tail has rolled over to the right with the tall tower. The blades have beaten themselves to pieces on the ground."""
    parts = lambda part, m, s: GONE if part.startswith('PROPELLER') or (abs(m[2] - 13) < .2 and s[0] < 2.8 and abs(m[1]) > 1.3) else None          # its rotors, and the pale marks on the tower
    v = Fallen('chinook', hurt=False, moved=parts, fires=[(-4, 0, 9, 6), (-17, 0, 11, 4)], soot=[(-4, 1, 8, 5), (-14, 3.5, 10, 3), (13, 2, 6, 3)], saved=[(6, 3, 6, 8), (5, -4, 7, 6), (-15, -3, 6, 7), (-20, 3, 6, 5), (16, -2, 5, 4)], most=1650)
    nose, tail = put((.3, 1.2, -3.2), turned(('x', 5), ('y', 3.5), ('z', -5))), put((-2.2, .6, -2.4)) @ hinged((-5, 0, 3), ('z', 19), ('x', 22), ('y', -2))
    v.snap((-4, 0, 5.8), (1, .12, .1), nose, tail, rough=1.5, deep=4.5); v.without += ['PROPS01', 'PROPS02']
    for S, x, z, blades in ((nose, 11.13, 14.2, ([(0, 0, .3), (-2.4, -1.8, 2), (-5.4, -5, .7), (-8.6, -8.8, 3)], [(0, 0, .3), (4.4, 1.6, .3), (7.6, 1.5, -4.2), (9.6, .4, -10)], [(0, 0, .3), (-.8, 3.4, -.3)])), (tail, -18.67, 15.2, ([(0, 0, .3), (.3, 4.2, .6), (1.4, 8, -1.4)], [(0, 0, .3), (-2.2, -2, .5), (-3.4, -3.4, -.6)]))):          # on each rotor one long blade stands off, bent, and the others are broken short; one in front hangs down to the ground
        v.round([(-.9, .9), (.5, .8), (.8, .3), (.8, 0)], S @ put((x, 0, z), UP), head, 7, fine=.6)
        for path in blades: v.strip(S @ put((x, 0, z)), path)
    return buried(v)

def head(c): c.lay(c.all, IRON * .8); c.lay(.6 * step(.4, .6, cloud(c.P, .6, 5, 2)), CHAR)
def at_y(s, y0, x): return lambda lo, hi: max(lo[1] * s, hi[1] * s) > y0 + .5 and lo[0] > x[0] and hi[0] < x[1]          # what reaches further out than y0 on that side, a wing and not a tailplane

def comanche():
    """The boom has broken off behind the engines and lies on its side, one of its stub wings lies beside it with its rockets; its rotor has come down by itself (`blades`)."""
    v = Fallen('comanche', hurt=False, moved=lambda part, m, s: GONE if part == 'PROPELLER01' else None, fires=[(-3, 0, 8, 5), (-14, 0, 5, 3)], soot=[(-4, 2, 7, 3), (-12, 0, 5, 3), (3, -1, 6, 2)], saved=[(9, 0, 4, 9), (-21, 0, 5, 7), (1, 6, 2, 4), (1, -6, 2, 4)], left=.72)
    hull, tail = put((0, 1, -1.2), turned(('x', -11), ('y', 2.5))), put((-1.6, -.5, -.3)) @ hinged((-12, 0, 2.6), ('z', 10), ('x', 76)); v.snap((-11.5, 0, 4.6), (1, 0, .15), hull, tail, sectors=10, deep=2)
    v.snap((0, -2.4, 2), (0, -1, 0), put((4, -1.6, -.3), turned(('x', 25), ('z', -28))), None, who=lambda lo, hi: hi[1] < -2 and lo[1] < -6, flat=True, sectors=5, rough=.6, deep=.5); v.leaned = hull
    fan = tail @ put((-21.96, 0, 3.4), turned(('x', 90))); v.round([(-.45, .55), (.45, .55), (.45, 0)], fan @ put(turn=UP), head, 6, fine=.5)
    for a, long in ((20, 2.2), (110, 2.15), (200, 1.3), (290, 2.2)): v.plate([(.3, -.16), (long, -.3), (long, .3), (.3, .16)], fan @ put(turn=turned(('z', a), ('x', 24))), .1, 0, lambda c: c.lay(c.all, IRON * .9))          # the rotor in the ring of its tail, by which one knows what lies there
    v.round([(-.5, 1), (.6, .9), (.9, .3), (.9, 0)], hull @ put((0, 0, 8.6), UP), head, 7, fine=.6); return buried(v)

def blades(reach=25.6, wide=1.5):
    """The Comanche's rotor, which comes down by itself: five blades, one broken short and one bent."""
    v = Loose(part='PROPELLER01'); v.round([(-.5, .5), (-.1, 1.5), (.35, 1.4), (.5, .7), (.5, 0)], put((0, 0, .5), UP), head, 10)
    for a, long, bend in ((0, 1, 0), (72, .97, 7), (144, 1, 0), (216, .62, -9), (288, .98, 4)): v.blade(put((0, 0, .55), turned(('z', a))), reach * long, wide, bend, long < .9)
    return v

def raptor():
    """It lies flat on its belly, burnt black, one wing off and one fin bent down."""
    v = Fallen('raptor', hurt=False, fires=[(-2, 0, 1.5, 4)], soot=[(-4, 2, 1.5, 10), (5, -2, 1, 7), (-9, 0, 0, 7)], saved=[(15, 0, 1, 3.5), (-4, -11, 0, 3.5)], left=.2)
    v.snap((0, 5, 0), (0, 1, 0), put((-4.4, -4.4, -.5), turned(('x', 9), ('z', -30))), None, who=at_y(1, 5, (-11, 6)), flat=True, sectors=7, deep=.5)
    for s in (1, -1): v.snap((-7, 0, 1.3), (0, -.35 * s, 1), GONE if s > 0 else hinged((-7, -2.7, 1.2), ('x', 54), ('z', 8)), None, who=lambda lo, hi: hi[2] > 4 and hi[1] * s > 0, flat=True, sectors=5, rough=.5, deep=.3)
    v.leaned = np.eye(4); v.lay(put((-2.4, 0, -.6), turned(('x', -4), ('y', 2)))); return buried(v)

def raptor_falls():
    """Still in the air: one wing is shot away, and it burns from the engines on."""
    v = Fallen('raptor', around=True, hurt=False, fires=[], soot=[(-9, 0, 0, 5), (-2, 4, 1, 4), (1, -2, 1, 2.5)], saved=[(10, 0, 0, 16), (-4, -8, 0, 12), (-12, 0, 2, 9)], left=.9); v.field = .9
    v.snap((0, 5, 0), (0, 1, 0), GONE, None, who=at_y(1, 5, (-11, 6)), flat=True, sectors=7, deep=.5); return v

def stealth():
    """Its right wing is gone. It is the same model while it falls and where it lies."""
    v = Fallen('stealth', around=True, hurt=False, fires=[], soot=[(-4, 0, 3, 12), (3, -4, 2, 7), (-6, 7, 0, 6)], saved=[(13, 0, 1, 5)], bright=.9, rim=.04)
    v.snap((0, -4.9, 0), (0, -1, 0), GONE, None, who=at_y(-1, 5, (-13, 10)), flat=True, sectors=7, deep=.5); return v

def ribs(v, ends):
    """The beams that stand out of a torn wing: short and thick, in line with the span, each broken off at another length."""
    for a, b in ends: long = math.dist(a, b); v.add(CUBE[0]([[(x, y, z) for y, z in ((w, h), (-w, h), (-w, -h), (w, -h))] for x, w, h in ((0, .24, .2), (long * .8, .2, .16), (long, .05, .12))], 0), lambda c, long=long: (c.lay(c.all, IRON * 1.1), c.lay(step(.62, .2, c.a / long + .5 * (cloud(c.P, 1.2, 5, 2) - .5)), CHAR * 2)), along(a, b), raw=True)
def aurora():
    """Its needle has broken off at the cockpit, one half of its wing is torn away with the beams standing out, and the fin and half of the tailplane on that side are gone. It is the same model while it falls and where it lies."""
    v = Fallen('aurora', around=True, hurt=False, fires=[(-1, -5, 1.6, 3.4), (7.5, 1.5, 2.6, 2.6), (-8.5, .8, 2.4, 2.8)], soot=[(-5, 2, 2, 7.5), (4, 5, 2, 6), (-3, -9, 1, 4.5), (15, 0, 2, 4), (3, -2.5, 2.5, 3.6), (-12, -2, 2, 3)], saved=[(10, -2, 2, 4.5), (-7, -14, 1, 4.5), (-13, -5, 1.6, 4.5), (0, 3.6, 2, 2.4), (4, -5, 1.5, 2.2)], bright=.75, moved=lambda part, m, s: GONE if part == 'WEAPONA01' or m[0] > 21 else None); v.blotched = .7
    v.snap((14.8, 0, 1.9), (1, .2, .15), GONE, None, sectors=8, rough=1.3, deep=2., seed=5)
    v.snap((0, 6.3, 0), (-.3, 1, 0), GONE, None, who=at_y(1, 6, (-10, 20)), flat=True, sectors=6, rough=3.6, deep=1.4, seed=9)
    v.snap((-11.5, 2.4, 2.9), (.35, 0, 1), GONE, None, who=lambda lo, hi: hi[2] > 4 and lo[1] > 0, flat=True, sectors=4, rough=.6, deep=.2); v.snap((-14, 5.4, 1.4), (.35, 1, 0), GONE, None, who=lambda lo, hi: lo[1] > 2.5 and hi[0] < -9 and hi[2] < 2, flat=True, sectors=5, rough=.8, deep=.2, seed=7)
    ribs(v, [((3.2, 5.2, 1.5), (2.9, 8.9, 1.5)), ((-3.4, 3.8, 1.45), (-3.8, 6.6, 1.3))]); return v

def warthog():
    """Both wings have been torn off when it struck the ground, and one of its engines; the body lies on its belly with its double tail."""
    v = Fallen('warthog', hurt=False, moved=lambda part, m, s: GONE if part.startswith('MISSILE') or abs(m[1]) > 6 and m[0] > -5 and abs(m[1]) < 21 and s[0] < 12 else None, fires=[(-2, 0, 3, 5)], soot=[(-3, 0, 3, 5), (-8, -2, 3, 4), (9, 1, 4, 2.5)], saved=[(9, 0, 2, 8), (-16, 4, 3, 7), (-16, -6, 3, 5), (1, 3, 1, 3)], most=1500, bright=.88)
    v.send(lambda lo, hi: hi[1] < -1.2 and lo[2] > 1 and lo[0] > -11 and hi[0] < 0, put((-4.6, -7.4, 1.35), turned(('z', 31), ('x', -75), ('y', 3))) @ put((6, 3.6, -3.4)))          # an engine lies beside it, a little sunk in
    for s in (1, -1): v.snap((0, s * (4.6 if s > 0 else 3), 0), (0, s, 0), GONE, None, who=at_y(s, 9, (-9, 6)), flat=True, sectors=6, deep=.6, seed=3 + s)
    return buried(v)

def mig():
    """It lies on its belly with a broken neck: the nose with its two small wings has turned aside."""
    v = Fallen('mig', hurt=False, fires=[(-2, 0, 4, 2)], soot=[(-4, 0, 3, 4.5), (3, 0, 3, 3.5), (-12, 0, 2, 3.5)], saved=[(12, 0, 2, 6), (-5, 8, 2, 7.5), (-5, -8, 2, 7.5), (-12, -4, 4, 4), (8, 4, 3, 4)])
    body = put((0, 0, -.9), turned(('x', 5))); v.snap((3, 0, 2.4), (1, .1, 0), put((.2, .6, -1.2), turned(('y', 5), ('z', 8), ('x', -12))), body, sectors=10, deep=1.6, rough=.8); v.leaned = body; return buried(v)

def helix():
    """Its tail has broken off at the root and its wheels have given way; what is left of the great hull leans to one side."""
    v = Fallen('helix', hurt=False, moved=lambda part, m, s: GONE if part.startswith(('PROPELLER', 'MINIGUN', 'BOMB')) or abs(m[1]) > 9 and m[0] > -5 and m[2] < 9 else None, fires=[(-3, 0, 18, 4)], soot=[(-8, 3, 16, 5.5), (-20, 0, 10, 5), (12, 4, 15, 3.5)], saved=[(14, 0, 7, 13), (-38, 0, 9, 11), (-2, -6, 8, 8), (0, 6, 7, 7)], most=1400, bright=.95)
    hull = put((-2.6, 0, -2.8), turned(('x', 6), ('y', 2.5))); boom = lambda lo, hi: hi[0] < -18
    v.snap((-16.4, 0, 8), (1, 0, -.12), hull, GONE, who=lambda lo, hi: not boom(lo, hi), sectors=13, rough=1.9, deep=6); v.snap((-21.4, 0, 9), (1, .2, 0), GONE, None, who=boom, sectors=10, rough=1.4, deep=5); v.snap((-38, 9, 9.6), (0, .25, 1), None, GONE, who=lambda lo, hi: boom(lo, hi) and lo[1] > 7.5, flat=True, sectors=5, rough=.7, deep=.4)
    lies = put((-23.2, -1.2, -.5), turned(('x', -26), ('y', 2), ('z', -8))) @ put((21.4, 0, -5.4)); v.send(boom, lies); v.leaned = hull          # the lower half of its left fin has broken off, and it lies on what is left of that and on the torn end of the boom
    for a, long, down in ((-14, 11, 30), (168, 6, 18), (250, 8, 34)): v.blade(hull @ put((-1, 0, 18.5), turned(('y', down * .35), ('z', a))), long, 2.4, -down)
    return buried(v)

def blade():
    """One blade of the Helix's rotor with what is left of the hub, which whirls away from it."""
    v = Loose(part='PROPELLER02'); metal = lambda c: (c.lay(c.all, IRON), c.lay(.6 * step(.4, .6, cloud(c.P, .5, 5, 2)), CHAR * 2))
    v.round([(-.5, 1.9), (-.2, 2.35), (.3, 2.3), (.55, 1.2), (.6, 0)], put((0, -10.6, 0), UP), metal, 10); v.hull([(-9.6, -.1), (11, .25), (11, .6), (-9.6, .3)], .55, metal, at=put(turn=turned(('z', 90))))
    def skin(c):
        c.lay(c.all, rgb(140, 146, 104)); c.lay(.5 * step(.42, .6, cloud(c.P, .2, 7, 2)), rgb(108, 116, 78)); c.lay(band(14.2, 16, c.y, .05) + band(32.4, 33.6, c.y, .05), rgb(128, 66, 40)); c.lay(step(.05, -.05, star(c.x - .1, c.y - 27.5, 1.7)), rgb(170, 34, 26))
        c.lay(.9 * step(.52, .66, cloud(c.P, .45, 23, 2) + .3 * np.exp(-(c.y - 10) / 2.5) + .3 * np.exp((c.y - 36.5) / 1.5)), CHAR * 1.6)
    v.stack([(-2.6, 10.4), (.6, 9.8), (2.3, 21), (2.7, 35.4), (1.5, 35.1), (.7, 36.6), (-.6, 35.5), (-1.6, 37), (-2.7, 36.6), (-2.7, 22)], [(.35, 0), (.62, .05)], skin, w=.05); return v

def scout():
    """America's scout drone without its wings, its propeller and its eye."""
    v = Fallen('scoutdrone', hurt=False, moved=lambda part, m, s: GONE if part == 'PROPELLER' or m[0] > 3 and m[2] < .8 else None, fires=[], soot=[(-.8, 0, 2, 1.1)], saved=[(2.5, 0, 1, 4), (-4, 0, 1, 3)], least=.4)
    for s in (1, -1): v.snap((0, s * .9, 1), (0, s, 0), GONE, None, who=lambda lo, hi: hi[1] - lo[1] > 4.5, flat=True, sectors=4, rough=.4, deep=.2, seed=3 + s)
    return v

def battle():
    """America's battle drone, on the edge of its ring, its gun and its rotor gone."""
    v = Fallen('battledrone', hurt=False, moved=lambda part, m, s: GONE if part in ('FAN', 'TURRETEL01', 'HOUSECOLOR02') else None, fires=[], soot=[(2.5, 1.5, 7, 1.6)], saved=[(-1, -1, 7, 5)], bright=.9, least=.4); v.lay(put((0, .4, 2.3), turned(('y', -66), ('x', 12))) @ np.diag([.82, .82, .82, 1]) @ put((0, 0, -6))); return v

# What flies off them: wings, fins, an engine
OFF = {
    'avraptor_d2': off('raptor', lambda p, m: m[2] > 2.2 and m[1] > 1 and m[0] < 0, air=True), 'avraptor_d3': off('raptor', lambda p, m: m[0] < -10 and m[1] > 3.5, air=True, bright=.65), 'avraptor_d4': off('raptor', lambda p, m: -8 < m[0] < 4 and m[1] > 4.5 and m[2] > -.3, air=True, bright=.7),
    'nvmig_d2': off('mig', lambda p, m: m[0] < -9 and m[1] > 3 and m[2] > 3.5, air=True), 'nvmig_d3': off('mig', lambda p, m: m[0] < -7 and m[1] > 3 and m[2] < 2, air=True), 'nvmig_d4': off('mig', lambda p, m: 4 < m[0] < 9 and m[1] > 2, air=True, bright=.8),
    'avwarthog_d2': off('warthog', lambda p, m: -5 < m[0] < 5 and m[1] > 5 and not p.startswith('MISSILE') and m[2] < 1.5, air=True, bright=.9), 'avwarthog_d3': off('warthog', lambda p, m: -10.5 < m[0] < -2 and m[1] > 1.8 and m[2] > 2, air=True)}

ALL = {'avchinook_d1': chinook, 'avcomanche_d1': comanche, 'avcomanche_d2': blades, 'avraptor_d1': raptor, 'avraptor_d1b': raptor_falls, 'avstealth_d1': stealth, 'avaurora_d1': aurora, 'avwarthog_d1': warthog, 'nvmig_d1': mig, 'nvhelix_d2': helix, 'nvhelix_prop': blade, 'avscoutdr_d1': scout, 'avbattledr_d1': battle, **OFF}
