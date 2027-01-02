# The burnt-out hulls of America's and China's vehicles, each out of the program of the living one and a line that says how it burnt (wreck_parts.py): python3 tools/models/vehicles/make.py wrecks FOLDER/nvbtmstr_d1.glb
from functools import partial
from vehicles import wreck_parts
from vehicles.wreck_parts import *
from vehicles.humvee_parts import cracks, rounded, within
Wreck.ink, Wreck.rust, Wreck.chalk = .82, .35, 0.          # black and hardly brown: on the sand of a map what is brown looks old and dusty

def dark(y, x, z):
    """An upright face lengthwise under a hull, which looks to the side of y: without it one sees between the wheels to the ground beyond, and the far wheels from within."""
    return face(np.array([(x[0], y, z[0]), (x[1], y, z[0]), (x[1], y, z[1]), (x[0], y, z[1])])[::-int(np.sign(y))], V(0, np.sign(y), 0))

def notch(way, r0, r1, a, b=None):
    """A notch or a crack for `bore`: outwards from r0 to r1 at `way` (degrees), half its width at both ends."""
    w = np.radians(way); u, s = V(np.cos(w), np.sin(w)), V(-np.sin(w), np.cos(w)); return [tuple(u * r + s * k) for r, k in ((r0, -a), (r1, -(a if b is None else b)), (r1, a if b is None else b), (r0, a))]
def crack(path, wide):
    """A crack for `bore` along a path, `wide` at its beginning and closed at its end."""
    p = np.array(path, float); k = wide / 2 * np.linspace(1, .12, len(p)); d = [unit(b - a) for a, b in zip(p, p[1:])]
    return [[tuple(q) for q in (a - d_ * .15 - s * i, b + d_ * .15 - s * j, b + d_ * .15 + s * j, a - d_ * .15 + s * i)] for a, b, i, j, d_ in zip(p, p[1:], k, k[1:], d) for s in (V(-d_[1], d_[0]),)]
def upright(x, z, x1, z1):
    """A wall that looks ahead and leans back from (x, z) to (x1, z1): X to its left, Y up along it, Z out of it, from its middle."""
    u = unit(V(x1 - x, 0, z1 - z)); return put(((x + x1) / 2, 0, (z + z1) / 2), np.stack([V(0, 1, 0), u, np.cross(V(0, 1, 0), u)], 1))
def shard(tone):
    """A rest of a pane: dull, darker where soot has run."""
    def skin(c): n = cloud(c.P, .9, 52, 2); c.lay(c.all, tone, .35); c.col = c.col * (.55 + .8 * step(.35, .65, n))[:, None]; c.lay(.7 * step(.14, .03, c.edge), rgb(200, 206, 204), .5); c.lies -= 1; c.bare = c.all
    return skin
GLASS, TEAL_, IVORY_ = rgb(116, 130, 134), rgb(22, 92, 104), rgb(206, 200, 180)

def battlemaster():
    """Its turret has gone up with the shells below it, and the engine has burnt: a hole as wide as the turret was, its ring bent up on one side and notched, and the right track has run off its wheels."""
    v = Wreck('battlemaster', bright=1.06, lean=put((0, 0, -.1), turned(('x', 2.5), ('y', -1))), runs=(None, GONE), fires=[(1, 2.5, 6.8, 6.5), (-9.5, -3, 7, 4)], soot=[(-7.2, .5, 7, 3.5), (5, -5, 6.8, 4)], saved=[(11, 6, 5, 7), (-11, -7, 5, 5)]); hole = put((2.5, 0, 6.76))
    at = bore(v, hole, round_(4, 11, 8, rough=.1, seed=3), .5, (.1, .3, .2, -.2, 0, .2, .1, -.2, -.1, 0, .2), more=[notch(38, 2.6, 5.4, 1.1, .7), notch(-62, 3, 4.9, .5, .9)], floor=depths(4, -30, teeth=22))
    collar(v, at, 4.05, [[(92, 0), (104, .9), (118, .7), (126, 1.7), (146, 1.9), (158, 1.3), (176, 1.6), (190, .8), (204, 0)], [(232, 0), (243, .8), (262, .6), (274, 0)]], .55)
    v.chain([(-9, 4.9), (-11.3, 4.7), (-12.3, 3.4), (-11.4, 2), (-8.6, .45), (-2, .3), (5, .25), (9, .2), (11.6, .35), (12.9, .9), (13.2, 1.7)], (-8.2, -5.6), put((0, -.25, 0), turned(('z', -1.5)))); return v

def gattling():
    """The tub with the barrels has gone, and the ring on which it turned has tipped into its hole; its left track and wheels are torn outwards behind, soot has run down over the nose, and one of its grilles is burnt through."""
    swing = hinged((11, 7.6, 1), ('z', -9), ('x', 3)); gear = lambda part, m, s: swing if abs(m[1]) > 5.9 and m[1] > 0 and m[2] < 5.2 else GONE if m[0] > 9 and m[1] < -2 and m[2] > 5.9 and s[0] < 4 else None
    v = Wreck('gattling', bright=.95, left=.3, lean=put((0, 0, -.3), turned(('x', -2), ('y', 1.5))), moved=gear, runs=(swing, None), fires=[(-7.5, 2, 9, 6.5), (2, 2, 8, 3.5)], soot=[(4.5, -3, 8, 4), (-3, -5, 8, 4), (9.3, -2.6, 6.6, 3.1), (11.2, .9, 6.3, 1.1)], saved=[(13.4, 2.6, 5.5, 4.4), (-11, 8, 6, 6)])
    at = bore(v, put((-5.8, .1, 9.06)), round_(4.5, 12, rough=.06), .6, (.1, .3, .5, .2, -.1, -.2, 0, .2, .1, -.1, -.1, 0), floor=depths(4.5, 160, .22))
    bore(v, put((11.5, -3.85, 6.28), turned(('y', 9.3))), [(-1.5, -1), (.2, -1.3), (1.3, -.7), (1.1, .9), (-.4, 1.2), (-1.6, .6)], .4, (.3, -.2, .4, .1, .5, 0), 1, 1.2)
    a, tip = np.radians(np.linspace(66, 306, 11)), at @ put((.4, .3, .1), turned(('y', -17), ('x', 9))); row = lambda r, z: np.c_[r * np.cos(a), r * np.sin(a), 0 * a + z]; flat_ = lambda r, k: np.c_[k * np.cos(a), k * np.sin(a), 0 * a]
    def bearing(c): q, w = np.hypot(c.a, c.b), np.arctan2(c.b, c.a); n = cloud(c.P, .5, 53, 3); c.lay(c.all, mix(SMOKED * 1.3, IRON * .8, step(.46, .6, n))); c.lay(.9 * step(.54, .42, n), CHAR * 1.5); c.lay((c.LN[:, 2] > .5) * step(.17, .1, np.hypot(q - 3.45, ((w * 20 / (2 * np.pi)) % 1 - .5) * 1.08)), CHAR * .6); c.lies -= .8; c.bare = c.all
    v.add([CUBE[2](np.stack([row(2.95, .4), row(3.9, .4)], 1), np.broadcast_to(V(0, 0, 1.), (11, 2, 3))), CUBE[2](np.stack([row(3.9, .4), row(3.9, -.3)], 1), np.stack([flat_(0, 1)] * 2, 1)), CUBE[2](np.stack([row(2.95, .4), row(2.95, -.3)], 1), np.stack([flat_(0, -1)] * 2, 1))], bearing, tip, raw=True); return v

def humvee():
    """Gutted: both doors are out and one looks into the black, the roof is pale with ash, one front wheel has folded under the corner that it held, and the wheel across stands off the ground."""
    v = Wreck('humvee', bright=1.8, lean=put((0, 0, -2.5), turned(('x', 6.5), ('y', 5))), moved=lambda part, m, s: GONE if part.startswith('TIRE') or m[1] > 5.9 and m[2] < 4 else None, fires=[(-3, 1.5, 11, 6.5), (9.5, 2, 8, 4)], soot=[(8.5, 0, 8, 2), (-10.5, 0, 9, 3)], saved=[(-5, 2, 11, 7), (11, 3, 7, 8), (-9, -6, 6, 6), (4, 4, 11, 4.5), (4, -5, 11, 3.5)])
    bore(v, put((-1.2, 0, 11.3)), [(2.3, -1.2), (2.7, .4), (1, 1.9), (-.9, 2.2), (-2.5, 1), (-2.2, -1.5), (.4, -2.3)], .9, (.1, .8, .4, -.3, -.6, .1, .6), 1.6, 3, floor=depths(2.5, 30, fallen=[(.2, -.4, 1.6, .14, 30, .8)]), more=[notch(118, 1.4, 3.6, .7, .15), notch(-38, 1.6, 3.5, .5, .1)]); bore(v, put((-8.6, 0, 9.7), turned(('y', -24))), [(-1.9, -2.6), (1.5, -2.9), (2, 1.2), (.6, 2.8), (-1.7, 2.4)], .9, (.3, -.3, .2, .6, 0), 1.2, 2)
    for s in (1, -1): bore(v, put((1.2, 6.9 * s, 7.1), turned(('x', -76 * s))), [(-5.6 if s > 0 else -2.4, -2.7), (3.4, -2.9), (3.7, 1.4), (2.9, 2.7), (-5.2 if s > 0 else -2.6, 2.6)], 1.2, (), blown=2, up=1.6)
    v.caved(3.5, 3, 11, 5, .9); v.caved(-3.5, -4, 11, 4.5, .8)
    v.splayed([(10.2, 6.9, 30), (-7.1, 6.6, 14), (-7.1, -6.6, 28)], 2.5, 1.8, tyre=190, few=True); v.leaning(10.4, -8.1, 2.5, 1.9, 40, way=20, tyre=240, few=True); return v

def crusader():
    """The shells in its hull have gone off: from the turret's ring to the nose it is one open pit, and the lid of the engine has been blown up at its front edge. Both skirts on the right are gone."""
    lid = put((0, 0, -1.1)) @ hinged((-15, 0, 6.3), ('y', -9), ('x', 4)); moved = lambda part, m, s: GONE if m[1] < -7.6 and m[2] > 2.8 and s[0] < 9 else lid if part == 'HOUSECOLOR02' or m[0] < -9 and m[2] > 6.5 else None
    v = Wreck('crusader', bright=.77, lean=put((0, 0, .2), turned(('x', -1), ('y', -.4))), moved=moved, fires=[(-4, 4, 7, 5), (9, -3, 6, 4)], soot=[(-12, 0, 7.5, 3.5), (7, 4, 6, 4)], saved=[(11, 7, 5, 6), (-12, 8, 5, 6), (11, -8, 5, 4)])
    bore(v, put((-.4, 0, 6.7)), [(-7.2, 3.2), (-6.4, -4.1), (-2, -4.6), (4.6, -4.4), (7.1, -2.4), (7.3, 2.6), (4.4, 4.5), (-4.4, 4.6)], .15, (.3, .9, .4, -.3, -.1, .8, .5, 0), 2.5, floor=depths(7, 185, .2, fallen=[(-2.6, -1.9, 3, 1.5, -12, .5), (1.5, 2.2, 1.9, .7, 200, .35)])); v.plate([(-3, -2), (2.5, -2.4), (3, 1.6), (-2, 2.2)], v.leaned @ put((6.6, -3.2, 7.25), turned(('x', 9), ('y', 5), ('z', 25))), bend=-18); return v

def paladin():
    """The turret has been torn off its ring, the engine has burnt, and the right track has run off ahead."""
    v = Wreck('paladin', bright=1.28, left=.5, lean=put((0, 0, -.1), turned(('x', 2), ('y', 1))), moved=lambda part, m, s: GONE if part == 'HOUSECOLOR03' and m[1] < 0 or m[1] < -7.5 and 0 < m[0] < 6 else None, runs=(None, GONE), fires=[(-8, 3, 7, 4)], soot=[(-11, -2, 7, 4)], saved=[(12, 7, 5, 7), (-14, 7, 5, 6), (-13, -7, 5, 5)],
              seams=[((-7.5, -5.8), (-7.5, 5.8)), ((6, -5.8), (6, 5.8)), ((-16, 0), (-7.5, 0)), ((-11.8, -5.8), (-11.8, 5.8)), ((-7.5, 3.6), (6, 3.6)), ((-7.5, -3.6), (6, -3.6))])
    bore(v, put((-.5, 0, 7.2)), round_(4.5, 13, 5, rough=.05, seed=5), .5, (.1, .2, 1.1, .3, -.2, -.3, 0, .2, .1, -.2, -.3, .8, .5), more=crack([(2.6, -3), (4, -3.7), (4.3, -4.9), (6, -5.4), (6.2, -6.6)], 1.3) + crack([(-3.8, 2), (-5.2, 2.2), (-6.4, 3.6)], .9), floor=depths(4.5, 110, .24, teeth=34, fallen=[(-1.4, -.8, 1.7, 1.3, 75, .42)])); v.chain([(-12, 5.2), (-15, 4.6), (-15.8, 3.4), (-14.6, 1.8), (-12, .4), (-4, .28), (5, .28), (10.5, .3), (13.4, .6), (14.9, 1.5), (14.6, 2.6)], (-8.7, -6.2), put((0, -.5, 0), turned(('z', -2)))); return v

def ambulance():
    """It has burnt from the inside: the roof of the box has sunk, its door is gone and one looks into it, and it kneels on its front axle."""
    v = Wreck('ambulance', bright=1.75, lean=put((0, 0, -2), turned(('y', 5), ('x', -3))), moved=lambda part, m, s: GONE if part.startswith('TIRE') or part == 'BACKDOOR01' or m[0] < -11.5 else None, fires=[(9, 1, 8, 3.5)], soot=[(1, 6, 9, 3), (-11, 0, 9, 3), (9, 0, 8.3, 2), (-3, -7, 9, 2.6), (3, -4, 11, 2.5)], saved=[(-6, 1, 12, 6.5), (3, -6, 9, 4), (11, 4, 7, 6.5), (-8, -7, 7, 6)], marks=[(-4.35, 0, 12, 4.4)])
    bore(v, put((2.5, -.9, 11.5)), [(1.9, .2), (1.2, 2.2), (-.6, 2.5), (-1.9, 1.2), (-2, -1.5), (.1, -2.9), (1.6, -1.7)], 1.2, (-.6, -.2, -.5, .3, .6, -.2, -.5), blown=1.6, up=1.6, floor=depths(2.4, 200)); v.caved(-9.5, 4.5, 12, 4, .9); bore(v, put((-11.3, 0, 8), turned(('y', -90))), square((-2.4, 2.3), (-2.7, 2.7)), 1.2)
    v.splayed([(10.2, 6.7, 46), (10, -6.6, 40), (-7.1, 6.2, 8)], 2.4, 1.8, tyre=190, few=True); v.leaning(-9.2, -8.2, 2.5, 1.9, 36, way=-25, tyre=250, few=True); return v

def dozer_usa():
    """Its cab has been thrown back, the arms have let go and the bucket lies on its edge; one front wheel has come off."""
    cab = put((0, 0, -2.6)) @ hinged((-9, 0, 8), ('y', -7), ('x', 9))
    def moved(part, m, s):
        if part == 'BUCKET': return put((-7, 2.5, -6)) @ hinged((13, 0, 8), ('y', 24), ('x', 5), ('z', 16))
        if part == 'ARMS': return hinged((3, 0, 9), ('y', 24), ('z', 4)) @ put((0, 0, -2.5))
        if part.startswith('TIRE'): return GONE
        if part == 'HOUSECOLOR03': return GONE
        if m[2] > 7.9 and -9.5 < m[0] < 1 and abs(m[1]) < 4 and s[0] > 6 or part == 'HOUSECOLOR01': return cab
    v = Wreck('dozer_usa', most=1900, bright=1.95, shift=7.96, lean=put((0, 0, -2.6), turned(('x', 3), ('y', -1))), moved=moved, fires=[(-13, 1, 12, 5), (-3, 0, 15, 4)], soot=[(-17, 0, 11, 4), (-1, 0, 11, 5), (-9, 6, 8, 3)], saved=[(-13, -6, 8, 7.5), (15, 4, 9, 9), (-4, 4, 14, 5.5), (-17, 3, 11, 5)])
    v.splayed([(-14.5, 7.2, 24), (-14.5, -7.2, 30), (-2, -7.3, 42)], 2.9, 2.7, tyre=220, lugs=9); v.leaning(1.8, 9.2, 3.3, 2.9, 30, way=20, tyre=290, lugs=9)
    bore(v, upright(0, 11.6, -.35, 15.3) @ put((0, .12, 0)), square((-1.2, 1.2), (-1.3, 1.25)), .8, (), blown=0, up=.5, on=cab, more=[square((1.85, 4.2), (-1.3, 1.25)), square((-4.2, -1.85), (-1.3, 1.25))])          # three panes side by side, by whose posts one knows it
    for o in ([(-4.2, -1.3), (-2.3, -1.3), (-3, -.2), (-4.2, .5)], [(-1.2, 1.25), (-1.2, -.3), (-.4, .5), (.5, 1.25)], [(4.2, -1.3), (4.2, 0), (3.4, -.6), (2.4, -1.3)]): v.add([face(np.array([(a, b, -.15) for a, b in o]), V(0, 0, 1.))], shard(GLASS), cab @ upright(0, 11.6, -.35, 15.3) @ put((0, .12, 0)), raw=True, fine=1.5)
    return v

def crawler(program='troopcrawler', left=((-17, 7, 10, 7), (-12, -7, 10.5, 3.6), (17, -1.5, 10.5, 2)), **k):
    """Shot through the roof over the soldiers: a long torn hole; it has gone down on its belly, nose first, and its wheels stand all ways."""
    v = Wreck(program, bright=1.7, lean=put((0, 0, -3.1), turned(('y', 2.2), ('x', 3.5))), moved=lambda part, m, s: GONE if abs(m[1]) > 4.4 and (m[2] < 4.2 and s[0] < 7 or m[2] < 6.6 and s[0] < 2.6) else None, left=left, field=.95, fires=[(-3, 0, 12, 6), (17, 1, 9, 3.5)], soot=[(-13, 1, 12, 4.5), (3, -5, 11, 4), (-5, 7, 9, 4)], saved=[(12, 5, 9, 9), (-19, -5, 9, 7), (19, -4, 6, 6)], most=1550, **k)
    v.ink = .6; bore(v, put((-2.6, .3, 12.4)), [(3.8, -.6), (3.4, 1.8), (1, 2.8), (-2.2, 2.4), (-4.2, .9), (-3.5, -1.9), (-.6, -2.8), (2.3, -2.4)], 1.2, (.2, .9, .3, -.5, .6, 1.1, .1, -.4), floor=depths(3.4, 70, fallen=[(-.6, .4, 1.6, .5, 18, .7)]), more=[notch(165, 3, 5.6, .6, .1)]); v.splayed([(11, 7.4, 44), (-7.5, 7.2, 18), (-15, 7.3, 30), (11, -7.4, 30), (-7.5, -7.2, 12), (-15, -7.3, 36)], 2.5, 2, tyre=200, lugs=9, few=True); v.leaning(4.2, 9.2, 2.7, 2.2, 32, way=15, tyre=265, lugs=9, few=True); v.add([dark(y, (-19, 17), (.1, 4.5)) for y in (.05, -.05)], lambda c: c.lay(c.all, CHAR), raw=True); return v

def supplytruck():
    """Its goods have gone: charred planks, three crates that have fallen in, the boards turned down all round, and the cab tipped over the wheel that is missing."""
    lean = put((0, 0, -1.6), turned(('x', -3), ('y', 1.5))); cab = lean @ hinged((7.5, -3, 5.6), ('y', 8), ('x', -11), ('z', -8)); crates = {(-14, 3): ((-14, 3, 8.4), ('x', 24), ('y', -14)), (-10, -5): ((-10, -5, 8.4), ('x', -12), ('z', 24)), (-2, 5): ((-2, 5, 8.4), ('y', 20), ('z', -18))}
    def moved(part, m, s):
        if part == 'CARGO01': return next((lean @ put((0, 0, -1.5)) @ hinged(*how) for (x, y), how in crates.items() if np.hypot(m[0] - x, m[1] - y) < 1.2), GONE)
        if part.startswith('TIRE') or part == 'HOUSECOLOR01': return GONE
        if m[0] < 3 and m[2] > 7.5 and s[1] < 5.5 or m[0] < -16 and m[2] > 7.5: return lean @ (hinged((0, 7, 8.2), ('x', -68), ('z', 2)) if m[1] > 6 else hinged((-17, 0, 7.6), ('y', -74), ('x', 5)) if m[0] < -16 else hinged((4, -7, 8.2), ('x', 13), ('z', 2.5)))
        if m[0] > 15.4 and 8.5 < m[2] < 11: return GONE          # its nose, or it hangs over the grille
        if m[0] > 6.3 and m[2] > 7: return cab
    v = Wreck('supplytruck', bright=1.25, lean=lean, moved=moved, fires=[(-5, 1, 8.4, 4)], soot=[(-9, -3, 8.4, 6), (0, 2, 8.4, 5), (10, 2, 11, 3.6), (6, 5, 10, 4), (12, 2.5, 14, 2.6)], saved=[(-16, 5, 9, 2.5), (9, -6, 8, 4), (16, -4.5, 9.5, 5), (15.5, 4.8, 11, 4)])
    def planks(c): k = np.digitize(c.b, (-5.1, -3.2, -1.2, .7, 2.7, 4.6)); e = np.abs(c.b[:, None] - V(-6.6, -5.1, -3.2, -1.2, .7, 2.7, 4.6, 6.6)).min(1); n = cloud(c.P * V(.35, 1.4, 1), .4, 71, 3); c.lay(c.all, rgb(58, 52, 45) * np.array([.9, 1.25, .7, 1.05, .8, 1.3, .95])[k][:, None]); c.lay(step(.4, .6, n), CHAR * 1.6); c.lay(step(1.3, .5, np.hypot((c.a + 5) / 8, c.b / 5.2) + .5 * (n - .5)), CHAR * 1.2); c.lay(.6 * step(.62, .75, n), ASH * .8); c.lay(step(.16, .08, e), CHAR * .3); c.lies -= 1
    v.add([face(np.array([(-16.9, -6.6, 8.46), (4.2, -6.6, 8.46), (4.2, 6.6, 8.46), (-16.9, 6.6, 8.46)]), V(0, 0, 1.))], planks, lean, raw=True)
    v.bend(lambda P: P - V(0, 0, 1.5) * (np.clip((P[:, 2] - 12.9) / .9, 0, 1) * np.minimum(np.clip(1 - np.abs(P[:, 0] - 10.6) / 3.3, 0, 1), np.clip(1.3 - np.abs(P[:, 1] - 1.2) / 3.6, 0, 1)))[:, None], cab)          # its roof has been pressed in, in four straight folds
    front, mouth = upright(15.75, 8.9, 14.5, 13.1), upright(16, 5.7, 15.75, 8.9)
    bore(v, front, [(-4.3, -1.6), (4.3, -1.6), (4.45, .9), (3.8, 1.75), (-1, 1.5), (-3.7, 1.8), (-4.45, .8)], .9, (.2, 0, .3, -.3, -.2, .1, 0), 1.2, 2.2, up=.5, on=cab); bore(v, mouth, [(-3.7, .9), (-3.5, -.9), (-2.2, -1.25), (2.2, -1.25), (3.5, -.9), (3.7, .9), (2.4, 1.2), (-2.4, 1.2)], .55, (), 1, 0, up=.4, on=cab)
    for o in ([(-4.3, -1.55), (-1.7, -1.55), (-2.6, -.5), (-3.4, -.2), (-4.35, .9)], [(4.4, .9), (3.75, 1.7), (2.2, 1.6), (3.4, .7), (4.3, -.3)]): v.add([face(np.array([(a, b, -.12) for a, b in o]), V(0, 0, 1.))], shard(GLASS), cab @ front, raw=True, fine=1.5)
    def steel(c): n = cloud(c.P, .8, 54, 2); c.lay(c.all, rgb(156, 156, 148)); c.lay(.8 * step(.54, .66, n), CHAR * 3); c.lies -= 1; c.bare = c.all
    for path in ([(-3.7, .85, .1), (-1.2, .75, .15), (1.1, .3, .3), (2.2, -.15, .2)], [(-3.6, .15, .1), (-.6, .1, .15), (3.6, .25, .1)], [(-3.5, -.5, .1), (.4, -.6, .1), (1.6, -.95, .5), (3.5, -.45, .1)], [(-2.6, -1.1, .1), (2.6, -1.1, .1)]): v.tube(path, .26, steel, 4, at=cab @ mouth, raw=True, fine=1.2)
    v.splayed([(10.2, -6.3, 20), (-6.5, 6.2, 12), (-12.5, 6.2, 16), (-6.5, -6.2, 14), (-12.5, -6.2, 10)], 2.35, 1.9, tyre=190, few=True); v.leaning(12.4, 7.9, 2.45, 2, 36, way=-20, tyre=250, few=True); return v

def dozer_china():
    """The blade and its arms have been torn off, the cab has burnt out and leans, and both tracks still hold it up."""
    def moved(part, m, s):
        if part in ('BUCKET', 'ARMS') or abs(m[1]) > 8.8: return GONE
        if m[2] > 11.9 and -13 < m[0] < 1 and s[0] > 3: return hinged((-12, 0, 9), ('y', -4), ('x', -8)) @ put((0, 0, -2.6))
    v = Wreck('dozer_china', bright=1.25, shift=6.62, lean=put((0, 0, -.6), turned(('x', -2), ('y', 2))), moved=moved, fires=[(-8, 0, 17, 4), (1, 1, 11.5, 4)], soot=[(-8, 3, 13, 4), (-8, -3, 13, 4), (5, 0, 8, 4), (-14, 0, 12, 3)], saved=[(-14, 6, 10, 5), (-17, -5, 7, 5), (3, -6, 6, 4)])
    bore(v, put((1, 0, 11.5)), [(2.2, -1), (2.5, .9), (.3, 1.8), (-2, 1.1), (-2.3, -1.1), (.2, -1.7)], 1, (.7, .2, .9, .1, .6, .2), 1.6, floor=depths(2, 20)); return v

def dragon():
    """Its fuel has burnt: one drum has burst and is gone, the other has rolled over the empty bed, and the left track has come away behind."""
    swing = hinged((9, 9, 1), ('z', -7), ('x', 2)); roll = put((-1.2, 1.8, -.7), turned(('z', 24), ('x', 6)))
    def moved(part, m, s):
        if m[0] < -2.5 and abs(m[1]) < 6.5 and m[2] > 4.4: return hinged((-6, -3.5, 5), ('z', 24), ('y', -5)) @ put((.6, 1.6, -.6)) if m[1] < -1.5 and s[0] > 3 else GONE
        if m[1] > 7 and m[2] < 5.5: return swing
        if m[0] > 9.9 and s[0] < 5: return hinged((11, m[1], 4.5), ('y', 12 + 5 * m[1]), ('x', 3 * m[1]))
    v = Wreck('dragon', bright=1.6, left=[(-7, 9, 4.7, 3), (-7, -9, 4.7, 3), (1, 3, 10, 2.5)], field=.95, lean=put((0, 0, -.3), turned(('x', -2), ('y', -1.5))), moved=moved, runs=(swing, None), fires=[(-6, 2, 4, 5)], soot=[(-7, -3, 7, 5), (-1, 3, 6, 4), (4, 5, 8, 3), (9, -3, 8, 4.5), (12, -1.5, 3.5, 2.5), (12, 4.5, 3, 3)], saved=[(9.5, 4, 7.5, 3), (-9, 9, 4, 3), (7, 5, 5, 4)])
    bore(v, put((3.6, -.3, 9.85)), [(4, -2.2), (3.4, .9), (2, 2.1), (-.7, 2.6), (-2.6, 1.8), (-2.9, -.9), (-1.6, -2.7), (1.7, -3.9)], 1.5, (-1.6, .5, -.6, 1., -.3, .6, -.2, -1.1), 2.2, 4.5, up=1.2); return v

def inferno():
    """The gun has been torn out between its cheeks, and the turret has slid off its ring and hangs to the left."""
    off = put((-.6, 1, -3.3)) @ hinged((-5, 0, 10), ('z', 14), ('x', -7), ('y', -4))
    v = Wreck('inferno', bright=1.32, lean=put((0, 0, -1.4), turned(('x', -2.5), ('y', 2))), turns=True, moved=lambda part, m, s: (off if part == 'TURRET' and m[0] < 1.5 else GONE) if part in ('TURRET', 'BARREL01', 'HOUSECOLOR01') else None, runs=(None, None), fires=[(1, 0, 11, 5)], soot=[(-3, 0, 13, 5), (6, -4, 9, 4)], saved=[(13, 4, 6, 6), (-15, -4, 8, 5), (-10, 6, 15, 4), (7, -4.5, 12, 2.6), (6, 4.5, 10, 2.4), (-2, 8, 6, 3)]); return v

def nukecannon():
    """Its back is broken between the two pairs of tracks; the great gun has come down beside the cab, and the front shields of the turret have flown off."""
    gun = put((-3, 1, -9)) @ hinged((-5, 0, 17), ('y', 38), ('x', 5), ('z', -21)); ring = put((0, 0, -2.3), turned(('x', -3)))
    def moved(part, m, s):
        if part == 'TURRETEL' and abs(m[1]) > 2.9: return GONE          # the cheeks that it hung between
        if part in ('TURRETEL', 'BARREL01'): return gun
        if part == 'TURRET01': return ring if m[0] < 0 else GONE
        if part.startswith('ARM') or part in ('HOUSECOLOR01', 'HOUSECOLOR02', 'HOUSECOLOR03', 'HOUSECOLOR04') or abs(m[1]) > 9.9: return GONE          # its wheels too: `run` has them
    v = Wreck('nukecannon', bright=2.05, lean=put((0, 0, -.9), turned(('x', 2))), turns=True, moved=moved, fires=[(-9, 0, 9, 6), (8, 0, 24, 5)], soot=[(0, 5, 8, 7), (24, 0, 15, 4), (-14, -6, 14, 5), (-27, 3, 11, 4)], saved=[(29, -5, 9, 6), (-28, -7, 9, 6), (-14, 6, 14, 5), (16, -9, 6, 5)], most=1900)
    v.ink = .65
    def run(c):
        c.lay(c.all, CHAR); c.lies -= 1
        for x, z, r in ((-7.6, 1.45, 1.35), (-4.2, 1.45, 1.35), (-.9, 1.45, 1.35), (2.4, 1.45, 1.35), (-9.6, 3, 1.2), (7.4, 3, 1.5)): q = np.hypot(c.a - x, c.c - z) / r; c.lay(step(1.04, .98, q), SMOKED * 2.4); c.lay(.9 * band(.66, .9, q, .05), IRON * .95); c.lay(step(.3, .24, q), IRON * .8)
    for x in (13.4, -10.4): v.add([face(np.array([(-9.4, 9.9, 3.4), (-7.6, 9.9, .4), (7, 9.9, .4), (9.4, 9.9, 2.6), (8.6, 9.9, 4.4), (-8.6, 9.9, 4.4)])[::-1], V(0, 1, 0))], run, [v.leaned @ put((x, 0, 0)), v.leaned @ FLIP @ put((x, 0, 0))], raw=True)
    v.bend(lambda P: P - V(0, 0, 1.9) * np.clip(1 - np.abs(P[:, :1] - 1) / 24, 0, 1)); return v

def overlord():
    """Both guns have been torn from the turret, which sits askew on the sunken hull; the tracks have burst away, one to each side."""
    tower = put((.5, -1, -4.8)) @ hinged((-5, 0, 10), ('z', -9), ('x', 5), ('y', 2))
    front, rear = put((1, 2.2, .1)) @ hinged((13, 10, 1), ('z', 9), ('x', 4)), put((-.5, .8, .1)) @ hinged((-10, 10, 1), ('z', -5))
    def moved(part, m, s):
        if part in ('BARREL01', 'BARREL02', 'HOUSECOLOR01', 'HOUSECOLOR04'): return GONE
        if part == 'TURRET01': return tower
        if m[2] < 5.3 and abs(m[1]) > 7.5: return (front if m[0] > 0 else rear) if m[1] > 0 else FLIP @ (rear if m[0] > 0 else front @ put((-.5, 0, 0))) @ FLIP
    v = Wreck('overlord', bright=1.25, lean=put((0, 0, -4), turned(('x', 2), ('y', -1))), turns=True, moved=moved, runs=lambda m: (front, FLIP @ rear @ FLIP) if m[0] > 0 else (rear, FLIP @ front @ put((-.5, 0, 0)) @ FLIP), fires=[(5, 0, 13, 5), (-16, 3, 15, 5)], soot=[(-12, 0, 15, 6), (15, 2, 8, 5), (-4, -7, 9, 5)], saved=[(19, -6, 8, 8), (-21, 7, 11, 6), (3, 9, 7, 5), (-19, -8, 11, 5)], most=1900)
    bore(v, put((-11.5, 0, 14.9)), round_(3, 9, 15, rough=.14, seed=4), 1.3, (.3, .9, 1.2, .2, -.4, -.3, .5, .8, .1), on=tower, floor=depths(3, -60, fallen=[(.3, .2, 1.7, .22, 50, .8)]), more=[notch(200, 2, 4.4, .9, .2)]); return v

def tomahawk():
    """The launcher and its missile have gone up: a square hole between what is left of its mounts, the left track beside the bare wheels; the left one of the two arms before it has burnt black and is bent down."""
    v = Wreck('tomahawk', bright=1.3, lean=put((0, 0, -.1), turned(('x', -3), ('y', 1))), moved=lambda part, m, s: GONE if m[0] < -8.4 and m[1] > 0 else None, runs=(GONE, None), fires=[(3, 2, 5, 4)], soot=[(-5, -4, 6, 4), (7, 0, 5, 4), (11.6, 5.6, 4.8, 4.5), (10.2, -4.3, 5, 1.9), (13.3, -6.4, 4.5, 1.4)], saved=[(11.8, -6.4, 5, 3), (-7, 6, 5, 4)])
    at = bore(v, put((-2, .8, 6)), [(-2.9, -2.3), (-2.2, -2.9), (2.5, -2.7), (3, -2.1), (2.8, 2.5), (-2.4, 2.9), (-3, 2.2)], .45, (.1, .5, .1, -.2, .6, .1, -.1), blown=6, more=[[(2.5, -.9), (4.2, -.6), (4, .5), (2.5, .9)]], floor=depths(3.3, 60, .26, fallen=[(.6, -.8, 1.9, 1.1, 200, .5)]))
    def mount(c): n = cloud(c.P, .8, 56, 2); c.lay(c.all, mix(SMOKED * 1.4, IRON * .9, step(.42, .62, n))); c.lay(.8 * step(.46, .34, n), CHAR * 1.5); c.lay(.7 * step(.2, .05, c.edge), IRON * 1.3); c.lies -= .6; c.bare = c.all
    for x, y, way, lean, k in ((-2.9, -3.1, 8, -14, 1.), (3, -3, -12, 9, .8), (-2.8, 3.1, -6, 24, 1.15), (2.9, 3, 20, 38, .7)): v.add(CUBE[0]([[(a * k, b, c * k) for a, c in ((-.9, -.1), (.9, -.1), (.75, .5), (.1, 1.5), (-.55, 1.7), (-.7, .8))] for b in (-.16, .16)], 0), mount, at @ put((x, y, 0), turned(('x', lean), ('z', way))), raw=True, fine=1.3)
    v.bend(lambda P: P - V(0, 0, .34) * (np.clip(P[:, 0] - 9.7, 0, 9) * (P[:, 1] > 3.5))[:, None]); v.chain([(-7, 3.4), (-9, 2.6), (-9.1, 1.4), (-7.2, .4), (-2, .25), (4, .25), (9, .3), (11.6, .7), (13, 1.6), (12.6, 2.6)], (4.9, 7.2), put((0, 1, 0), turned(('z', 3)))); return v

def head(v, at):
    """What is left of the Avenger's turret: the slope with its broken blue-green pane and the slots below it; the left side is torn open, and one looks into it."""
    B, W, T = [(3.95, 2.75, .25), (2.6, 3.6, .25), (-3.2, 3.6, .25), (-4, 2.9, .25)], [(4, 2.7, 3.4), (3, 3.2, 3.6), (-3.3, 3.05, 3.5), (-3.9, 2.4, 3.5)], [(1, 2, 6.05), (.3, 2.3, 6.25), (-3.1, 2.15, 6.25), (-3.5, 1.7, 6.25)]; keel, chin = (5.35, 0, .25), (5.24, 0, 2.3); r = lambda q: (q[0], -q[1], q[2])
    def sheet(*P): P = np.array(P, float); n = unit(area(P)); return face(P, n if n @ (P.mean(0) - V(-.3, 0, 3)) > 0 else -n)
    def shell(c):
        n = cloud(c.P * V(1, 1, .7), .42, 44, 3); c.lay(c.all, mix(IVORY_ * .34, IVORY_ * .74, step(.47, .6, n))); c.lay(step(.5, .36, n), CHAR * 1.7); c.lay(step(1.15, .7, np.linalg.norm((c.L - V(-.4, 3, 4.6)) / V(4.2, 3, 3), axis=1) + .7 * (n - .5)), CHAR * 1.3); c.lay(.6 * np.exp(-((c.c - 3.5) / .1) ** 2), CHAR)
        c.lay(.75 * step(.5, .1, c.edge) * step(.5, .62, cloud(c.P, .8, 45, 2)), IVORY_ * .95); c.bare = c.all * .7; c.lies -= .5
    def slope(c):                                                        # in its own plane: x to its left, y up along it, from where its sides are widest
        x, y = c.b, (c.c - 3.4) / .662; n = cloud(c.P, .5, 46, 3); c.lay(c.all, mix(IVORY_ * .4, IVORY_ * .8, step(.44, .6, n))); c.lay(.92 * step(.5, .38, n), CHAR * 1.6); glass = within(x, y, [(0, .9), (2.3, 1.7), (2.05, 3.1), (-2.05, 3.1), (-2.3, 1.7)]); c.lay(step(.36, .22, glass), CHAR); on = step(.03, -.06, glass)
        c.lay(on, mix(TEAL_ * .75, TEAL_ * 1.5, step(-1.2, 1.8, x + .8 * y - 2)), .3); gap = np.hypot(x - .75, (y - 2.45) * 1.25) * (1 + .5 * np.sin(5 * np.arctan2(y - 2.45, x - .75) + 1)); c.lay(on * step(.95, .8, gap), CHAR * .7); cracks(c, on * step(.8, .95, gap), x, y, ((.7, 2.4, 2.6), (-1.5, 2.1, .9)), .11); c.lies -= on
        for w in (-1.5, -.5, .5, 1.5): c.lay(step(.05, -.05, rounded(x - w, y - .36 * np.abs(x), (-.26, .26, -.55, .5), .2)), CHAR * .6)
        c.lay(.7 * step(.3, .08, c.edge) * step(.42, .55, cloud(c.P, .9, 47, 2)), IVORY_); c.bare = c.all * .8; c.lies -= .5
    def inside(c): n = cloud(c.P, .8, 48, 2); c.lay(c.all, CHAR * .5); [c.lay(step(.16, .06, np.abs(c.a - x)) * .8, SMOKED * 1.5) for x in (-2.2, -.4, 1.5)]; c.lay(step(.14, .04, np.abs(c.c - 3.3 - .2 * c.a)) * .8, SMOKED * 1.6); c.lay(.5 * step(.6, .72, n), OXIDE); c.lies -= 1; c.bare = c.all
    v.add([sheet(chin, W[0], T[0], r(T[0]), r(W[0]))], slope, at, raw=True, fine=2.6)
    whole = [(keel, B[0], W[0], chin), (B[0], B[1], W[1], W[0]), (W[0], W[1], T[1], T[0]), (B[2], B[3], W[3], W[2])]; v.add([sheet(*(r(q) for q in f)) for f in whole] + [sheet(*f) for f in whole] + [sheet(*(r(q) for q in f)) for f in ((B[1], B[2], W[2], W[1]), (W[1], W[2], T[2], T[1]), (W[2], W[3], T[3], T[2]))] + [sheet(B[3], r(B[3]), r(W[3]), W[3]), sheet(W[3], r(W[3]), r(T[3]), (-3.6, .4, 5.9), (-3.8, 1.5, 4.4))], shell, at, raw=True, fine=1.2)
    v.add([sheet(T[0], r(T[0]), r(T[1]), r(T[2]), r(T[3]), (-3.5, .2, 6.25), (-2.5, 1.2, 6.2), (-2, .3, 6.25), (-.8, 1.6, 6.2), (.3, 1.2, 6.25))], shell, at, raw=True, fine=1.2)
    for s in (1, -1): v.add([face(np.array([(2.6, 3.6, .25), (-3.2, 3.6, .25), (-3.25, 3.3, 2.5), (-2.2, 3.35, 1.3), (-1.3, 3.3, 2.2), (.1, 3.4, 1.1), (1.2, 3.3, 2.6), (2.9, 3.25, 3.3)]), V(0, s, 0))], shell if s > 0 else inside, at, raw=True)
    v.add([face(np.array([(3.6, .5, .3), (3.1, .5, 5), (.6, .5, 6), (-3.2, .5, 6.2), (-3.6, .5, .3)]), V(0, 1., 0))], inside, at, raw=True); v.plate([(-2.2, -1.1), (1.9, -1.3), (1.2, .4), (1.6, 1.3), (-.6, .8), (-1.7, 1.5)], at @ put((-.4, 4.5, 1.1), turned(('x', 38), ('z', 4))), .14, 24)

def avenger():
    """It lies on its rims like the Humvee that it is; the turret on its bed is torn open on the left and has sunk to that side, one laser has come down on the cab's roof, the other hangs over the side of the bed."""
    sunk = put((0, 0, -3)) @ hinged((-6, 0, 8), ('x', -5), ('z', 9)); rest = sunk @ hinged((-7.1, -4.25, 12.7), ('y', 50), ('z', 3)); hang = sunk @ put((0, .9, -1.2)) @ hinged((-7.1, 4.25, 12.7), ('y', 76), ('z', 9), ('x', 12))
    def moved(part, m, s):
        if part.startswith('TIRE'): return GONE
        if part in ('HOUSECOLOR02_TU', 'BARREL', 'HOUSECOLOR03'): return hang if m[1] > 0 else rest
        if part == 'TURRET01': return sunk if m[2] < 9 or m[0] < -10.6 else GONE
    v = Wreck('avenger', bright=1.13, left=[(-7, -4, 12, 2.6), (-7, 4, 12, 2.6), (-12, 5, 7, 3), (12, 0, 5, 3)], lean=put((0, 0, -3), turned(('x', 2.5), ('y', -1.5))), turns=True, moved=moved, fires=[(10, -1, 8, 3.5)], soot=[(3, 4, 10, 4), (-8, -3, 8.5, 4), (9, 1, 8.3, 2)], saved=[(12, 5, 6, 6), (-12, 6, 7, 5), (2, -5, 10, 5), (-11, -6, 6, 4), (-1.5, -4.2, 18, 7), (-1.5, 4.2, 18, 7)], most=1750)
    head(v, sunk @ put((-6.5, 0, 8.6))); bore(v, put((2.6, 1.9, 10.8)), [(1.9, -1.8), (1.6, .9), (.2, 1.9), (-1.8, 1.2), (-1.6, -1.3)], 1.1, (-.5, -.2, -.7, -.3, -.5), blown=4, floor=depths(1.9, 200)); v.splayed([(10.2, 6.9, 30), (-9, 6.6, 46), (-9, -6.6, 20)], 2.4, 1.8, tyre=190, few=True); v.leaning(10.6, -8.2, 2.5, 1.9, 42, way=25, tyre=250, few=True); return v

def microwave():
    """Nothing but the shell, flat on its belly: dish, drum, tracks and wheels have gone. Ahead it is the flat wedge that it was, with its louvre behind the nose; the right side is torn off behind and has folded down in two lengths, and one corner of the stern stands up."""
    def moved(part, m, s): return None if 3 < m[0] < 7.5 and 7.5 < m[2] < 9 and abs(m[1]) < 2 else GONE if m[2] > 7.6 or part == 'HOUSECOLOR03' or abs(m[1]) > 4.9 and m[2] < 4.3 or part == 'HOUSECOLOR02' and m[1] < 0 else None
    v = Wreck('microwave', hurt=False, tol=.2, most=1700, bright=1.25, lean=put((0, 0, -2.2), turned(('x', 2), ('y', 1))), moved=moved, runs=(GONE, GONE), soot=[(-8, -5, 7.6, 5), (-11, 1, 7.6, 3.5), (13, -4, 7, 4), (9, 6, 7, 3), (1.5, 4, 7.6, 2.5)], saved=[(-13, 6, 6, 4), (5, -7, 7, 3.4), (12.5, 7.4, 5, 2.6)], seams=[((7.7, -5.5), (7.7, 5.5)), ((7.7, 0), (12, 0)), ((-11, -5.5), (-11, 5.5)), ((-11, 5.5), (12, 5.5)), ((-11, -5.5), (12, -5.5))])
    def slab(c): c.lay(c.all, rgb(190, 184, 160)); up = c.LN[:, 2] > .8; [c.lay(.8 * up * step(.16, .06, np.abs(d)), DARK) for d in (c.a + 8.4, c.a - 3.1, np.abs(c.b) - 4.5)]; c.lay(.7 * ~up * step(.3, .1, c.edge), DARK)
    v.add(CUBE[0]([[(x, y, z) for x, z in ((6.15, 7.5), (6.15, 9), (-10.6, 8.8), (-11.7, 7.5))] for y in (-5.3, 5.3)], 0), slab, v.leaned)          # the deck behind the louvre, a step above the nose: without its drum one sees that step
    bore(v, put((-2.4, 0, 8.9)), [(2.9, -1.6), (2.9, 1.6), (.9, 4), (-4.4, 4.2), (-5.3, 2.8), (-5.3, -2.8), (-4.2, -4.1), (.9, -4)], .9, (.1, -.2, .3, .6, .1, .2, .1, -.1), 1.6, 1.6, floor=depths(4.8, 175, .34, fallen=[(-1.2, -1.6, 2.6, 1.3, 15, .8)]))
    v.chalk = .35
    v.add([face(np.array([(-13.3, -7, 5.4), (-1, -7, 5.4), (-1, 7.5, 5.4), (-13.3, 7.5, 5.4)]), V(0, 0, 1.))], lambda c: c.lay(c.all, CHAR), v.leaned, raw=True)          # below all cracks
    wreck_parts.folded = partial(folded, least=.2)          # thick plate: few and hard folds. One wreck for each run of make.py
    side = lambda P: np.clip(-5.35 - P[:, 1:2], 0, 3.4)
    v.bend(lambda P: P + side(P) * np.c_[0 * P[:, 0], np.interp(P[:, 0], (-9.5, -9, -1.5, -1), (.55, .1, .1, 0)), -np.interp(P[:, 0], (-9.5, -9, -1.5, -1), (1.25, .55, .55, 0))]); v.bend(lambda P: P + V(-.4, -.2, .5) * np.clip((-P[:, :1] - 10.2) + .55 * (P[:, 1:2] - 4), 0, 9)); v.bend(lambda P: np.c_[P[:, :2], np.where((P[:, 1] < -5.4) & (P[:, 0] < -1), np.maximum(P[:, 2], 2.4), P[:, 2])])          # and lies on the ground there
    skin = lambda c: (c.lay(c.all, mix(SMOKED * 1.9, IRON * .9, step(.4, .62, cloud(c.P, .25, 81, 3)))), c.lay(.9 * step(.5, .4, cloud(c.P * V(.6, 1, 1), .2, 82, 3)), CHAR * 1.4), np.subtract(c.lies, 1, out=c.lies))
    v.plate([(-3.6, -2.2), (1.2, -2.6), (3.6, -1.9), (2.8, -.4), (3.7, .6), (2.6, 1.9), (-.4, 1.6), (-3.2, 2)], v.leaned @ put((-7.6, 2.9, 9.35), turned(('y', 7), ('x', -5), ('z', 12))), .22, -14, skin); return v

# What flies off them when they die, turns over in the air and lies beside them for a while: turrets, guns, wheels
def flying(program, pick, shift, fires=(), soot=(), saved=(), **k):
    """Those pieces of the living one of which pick(part, middle) is true. shift: from where the living one has them to where the game's have their middle."""
    def one(): v = Wreck(program, turns=True, flies=True, shift=shift, most=900, moved=lambda part, m, s: None if pick(part, m) else GONE, runs=(GONE, GONE), fires=fires, soot=soot, saved=saved, **(dict(bright=1.55) | k)); v.ink, v.chalk = .6, 1; return v          # paler than the hull: it has flown out of the fire
    return one
def tyre(r, wide, lugs=0):
    """A wheel that is still burning: a dark rim, and its rubber torn open at one place."""
    def one():
        v = Wreck('humvee', turns=True, flies=True, moved=lambda *a: GONE, runs=(GONE, GONE)); v.chalk = 1; M, k, h = put(turn=LEFT), r * .68, wide / 2; sheets, skin = rubber(r, wide, lugs, (0, 325)); v.add(sheets, skin, M, raw=True)
        v.add(CUBE[1]([(-h * .5, 0), (-h * .5, k * .72), (-h * .85, k * .84), (-h * .85, k), (h * .85, k), (h * .85, k * .84), (h * .5, k * .72), (h * .5, 0)], 10, 0.), hub(k, .95), M, raw=True); return v
    return one
OFF = {
    'nvbtmstr_d2': flying('battlemaster', lambda p, m: p in ('TURRET01', 'HOUSECOLOR03'), (-2.5, 0, -7), [(0, 1, 11, 4)], [(6, 0, 9, 3.5), (-3, -4, 9, 3)], [(-4, 4, 9, 4), (2, -5, 9, 4)]),
    'nvbtmstr_d3': flying('battlemaster', lambda p, m: p in ('HOUSECOLOR02', 'BARREL01'), (-15.4, 0, -9), (), [(10, 0, 9, 4)], [(22, 0, 9, 4)]),
    'nvgatttank_d2': flying('gattling', lambda p, m: p == 'TURRET01' and m[0] > -12, (5.8, 0, -12), [(-9, 2, 13, 4)], [(-4, 0, 12, 4)], [(-4, -5, 12, 4), (-11, 3, 13, 3)]),
    'avleopard_d2': flying('crusader', lambda p, m: p in ('TURRET', 'HOUSECOLOR03', 'HOUSECOLOR04'), (-.4, 0, -7.2), [(-3, 2, 9.6, 4)], [(4, 0, 10, 4)], [(3, 5, 8, 5), (-6, -6, 9, 5)], bright=1.2),
    'avleopard_d3': flying('crusader', lambda p, m: p in ('BARREL01', 'HOUSECOLOR05'), (-16.5, 0, -9.3), (), [(9, 0, 9, 5)], [(20, 0, 9, 6)]),
    'avpaladin_d2': flying('paladin', lambda p, m: p in ('TURRET01', 'HOUSECOLOR01'), (5.4, 0, -9.8), [(-3, 2, 11, 4)], [(5, 0, 10, 4), (-13, 0, 11, 3)], [(1, 7, 9, 5), (-8, -6, 10, 5)]),
    'avpaladin_d3': flying('paladin', lambda p, m: p == 'BARREL01', (-14, 0, -10.3), (), [(9, 0, 10, 5)], [(18, 0, 10, 6)]),
    'nvdragon_d2': flying('dragon', lambda p, m: p == 'CHASSIS' and m[0] < -4 and m[1] < -1.5 and abs(m[1]) < 5 and m[2] > 4, (6, 3.5, -5), [(-6, -2, 7, 3)], [(-3, -3, 7, 3)]),
    'nvdragon_d3': flying('dragon', lambda p, m: p in ('TURRET', 'TURRETEL', 'HOUSECOLOR03'), (-3.5, 0, -11.5), [(3, 0, 12, 3)], [(6, 0, 13, 3)], [(2, -3, 11, 3)]),
    'nvinferno_d2': flying('inferno', lambda p, m: p == 'BARREL01' or p == 'HOUSECOLOR01' and m[0] > 10, (-17.5, 0, -13), (), [(5, 0, 13, 6)], [(24, 0, 13, 8)]),
    'nvnukecn_d2': flying('nukecannon', lambda p, m: p == 'TURRET01' and m[0] > 0, (2.1, 0, -7.1), [(3, 4, 14, 5)], [(6, -5, 12, 5)], [(10, 7, 10, 5)]),
    'nvconstdoz_d2': flying('dozer_china', lambda p, m: p == 'BUCKET', (-11.5, 0, -6.2), [(14, 2, 8, 5)], [(13, -6, 6, 5)], [(15, 8, 5, 5)]),
    'avthundrblt_d2': flying('microwave', lambda p, m: m[0] < -7 and m[2] > 12, (8.7, 0, -13.6), [], [(-8.5, 3, 12, 3)], [(-8.5, -1, 14, 5)], hurt=False, bright=2., lean=hinged((-8.7, 0, 13.6), ('y', -80))),
    'avtomahawk_d4': flying('tomahawk', lambda p, m: p == 'TURRETEL' and m[2] < 9, (3.5, 4, -8.2), [(-3, -4, 8, 5)], [(2, -4, 8, 3)], [(-9, -3, 8, 4)]),
    'avhummer_d2': tyre(2.9, 3), 'avambulance_d3': tyre(2.9, 3), 'avconstdoz_d2': tyre(3.3, 5.6, 9), 'nvssupplytk_d3': tyre(2.5, 3.6), **{f'nvtcrawler_d{i}': tyre(3.1, 2.8, 9) for i in (2, 3, 4, 5)}}

ALL = {'nvbtmstr_d1': battlemaster, 'nvgatttank_d1': gattling, 'avhummer_d1': humvee, 'avambulance_d1': ambulance, 'avleopard_d1': crusader, 'avconstdoz_d1': dozer_usa, 'nvtcrawler_d1': crawler, 'nvssupplytk_d1': supplytruck, 'nvconstdoz_d1': dozer_china, 'avpaladin_d1': paladin,
       'nvdragon_d1': dragon, 'nvinferno_d1': inferno, 'nvnukecn_d1': nukecannon, 'nvovrlrd_d1': overlord, 'avtomahawk_d1': tomahawk, 'avavnger_d1': avenger, 'avthundrblt_d1': microwave, 'nvtclri_d1': lambda: crawler('troopcrawler_assault', ((-16, 7, 10, 5), (18, -1, 10.5, 1.8))), **OFF}
