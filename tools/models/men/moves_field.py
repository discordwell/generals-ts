# moves_field.py: what the two Americans of the field do in a way of their own. moves.py brings it in with one line behind SETS, as it does moves_tube.py, and write.py has to keep the places of the bone `bag`.
# Colonel Burton shoots his heavy rifle from the shoulder, draws his knife and stabs, and in a long quiet he plays with a charge out of his pack. The pathfinder carries his rifle as all do who have a `long` one, holds it better, and in a long quiet he sets it down on its two legs.
# He has one knife, and it is there twice: sheathed on the bone `bag`, which goes with his left thigh in all he does, and drawn on `other`. As his fist closes round the grip the one in the sheath goes inside his trunk, where nobody sees it, and the other lies where it was.
from rig import *

# The sheathed knife as he stands at rest: the middle of its grip, which way the blade points, which way the back of the blade. knife() in usa_field_parts.py makes it there.
GRIP_AT, BLADE, BACK = V(-.14, 1.83, 7.84), unit(V(.20, -.045, -.98)), unit(V(.98, 0, .20))
INSIDE = V(-.10, 0, 11.35)          # the middle of its grip while the other is out: upright along his spine, from between the shoulders to the hips

def fist(space, at, blade, back_, slant=58.):
    """The left hand round the grip of a knife that lies there. slant: how far the blade points along the fingers (90) and not out of the thumb's side of the fist (0)."""
    a = np.radians(slant); x, z = np.asarray(blade, float), np.asarray(back_, float); return Hold(space, at, np.sin(a) * x - np.cos(a) * z, np.cos(a) * x + np.sin(a) * z)
def in_fist(slant=58.):
    """And the knife in that hand."""
    a = np.radians(slant); return Hold('hand_l', SKELETON.way('hand_l', 'other'), (np.cos(a), np.sin(a), 0), (np.sin(a), -np.cos(a), 0))
def at_thigh(far=0., out=0.):
    """Where the knife is on his thigh, drawn out so far along the blade and lifted off it."""
    return GRIP_AT - SKELETON.place['leg_l'] - BLADE * far + V(0, out, 0)
SHEATHED, DRAWING = Hold('leg_l', at_thigh(), BLADE, BACK), 80.          # his hand hangs down to it, so the blade goes on where his fingers point
REACHES = fist('leg_l', at_thigh(), BLADE, BACK, DRAWING)

def sheath_goes(m, out=None):
    """The bone `bag` goes with the left thigh. out: the pictures in which he has the knife in his hand."""
    if not hasattr(m, 'W'): m.solve()
    K = SKELETON; (p, R), (q, S) = m.W['leg_l'], m.W['spine']; gone = np.zeros(m.n, bool) if out is None else out; z = -BLADE; x = unit(BACK - z * (BACK @ z)); upright = np.stack([x, np.cross(z, x), z])          # turns the blade straight down
    at = np.where(gone[:, None], q + mul(S, INSIDE - K.place['spine'] + upright @ (K.place['bag'] - GRIP_AT)), p + mul(R, K.way('leg_l', 'bag'))); m.W['bag'] = (at, np.where(gone[:, None, None], S @ upright, R)); return m.place_bones()

def lets_hang(m):
    """The heavy rifle in his right hand alone, beside his thigh: its mouth points ahead and only a little down, so that from above it is seen clear of the ground and of his own boot, however far he leans. For rows that are there already: call it behind those of hips and back."""
    deg = lambda a: turn(*a.T); b = m.of('back.turn'); C = deg(m.of('hips.turn')) @ deg(b * .45) @ deg(b * .55); side = np.degrees(np.arctan2(C[:, 1, 0], C[:, 0, 0])); R = back(C) @ turn(.5 * side + .24 * np.minimum(side, 0) - 8, 15, 0) @ turn(0, 0, -38); return Hold('chest', (-.2, -2.75, -2.25), R[:, :, 0], R[:, :, 2])
DRAWN, BACK_IN = 8 / RATE, 31 / RATE          # the pictures in which his fist closes round the grip, and opens again
def draw_knife(carry, seconds=.8333):
    """He lets the rifle hang, and the left hand goes down to the sheath, closes round the grip and pulls the knife up out of it; then he coils: the fist back beside his left shoulder, the point ahead at the man before him: so high that one sees it from every side."""
    import moves as M
    m = M.begin(seconds, carry); c = M.CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k = m.key
    k('hips.place', (0, None), (.26, (-.15, -.05, 7.2)), (.46, (-.4, .0, 6.95)), (.83, (-1.25, .1, 6.2))); k('hips.turn', (0, None), (.26, (-4, 6, 0)), (.5, (12, 6, 0)), (.83, (26, 10, 0)))
    k('back.turn', (0, None), (.24, (-2, 14, -9)), (.42, (6, 9, -4)), (.83, (24, 18, 2))); k('look.turn', (0, None), (.16, (26, 24, -4)), (.34, (22, 18, -4)), (.56, (-8, 0, 0)), (.83, (-4, 2, 0)))
    k('fist_l', (0, None), (.10, .25), (.19, .35), (DRAWN, 1.), (seconds, 1.)); k('index_l', (0, None), (.10, .2), (.19, .3), (DRAWN, .95), (seconds, .95)); k('elbow_l', (0, None), (.22, (-.7, .7, .1)), (.45, (-.8, .6, 0)), (seconds, (-.9, .6, -.1)))
    m.feet(((lx, ly, la), (.38, .70, -2.7, 1.3, 40, .6)), ((rx, ry, ra), (.56, .82, 1.7, -1.05, -4, .5))); m.hold('weapon', c['weapon'], (.03, .44, lets_hang(m)))
    m.hold('other', SHEATHED, (DRAWN - .01, DRAWN, in_fist(DRAWING)), (DRAWN + .10, DRAWN + .30, in_fist())).set('other.size', m.t > DRAWN - .001)
    m.hold('hand_l', c['left'], (.0, DRAWN - .02, REACHES, (.1, .8, .3)), (DRAWN + .03, DRAWN + .17, fist('leg_l', at_thigh(2.3, .35), BLADE, BACK, DRAWING)), (DRAWN + .15, .74, fist('ground', (-.9, 3.9, 10.9), (.98, -.10, -.14), (.1, -.35, .92)), (.0, .5, -.1)))
    return sheath_goes(M.hands_right(m, c), m.t > DRAWN - .001)
def stab(carry, seconds=1.3667):
    """The blow is in the first pictures, and the whole man is behind it: a long step, hips and shoulders turn after the fist, and the arm stands out straight ahead at the height of a man's chest, the blade flat and ahead of it. He stays so for a moment, pulls it out, puts it back into its sheath and is himself again."""
    import moves as M
    a = draw_knife(carry); m = M.begin(seconds, carry); c = M.CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k = m.key; was = lambda n: a.of(n)[-1]
    k('hips.place', (0, was('hips.place')), (.1, (3.3, .1, 6.2)), (.2, (4.1, .1, 5.95)), (.48, (4.2, .1, 5.9)), (.84, (1.0, 0, 7.0)), (1.18, None), (seconds, None)); k('hips.turn', (0, was('hips.turn')), (.1, (-32, 10, 0)), (.22, (-44, 18, 0)), (.48, (-43, 18, 0)), (.86, (-6, 8, 0)), (1.2, None))
    k('back.turn', (0, was('back.turn')), (.1, (-28, 10, 0)), (.2, (-36, 20, 0)), (.48, (-34, 20, 0)), (.84, (-2, 12, -6)), (1.03, (-2, 13, -8)), (1.28, None)); k('look.turn', (0, was('look.turn')), (.1, (-4, 4, 0)), (.24, (-3, 5, 0)), (.5, (-3, 4, 0)), (.86, (24, 24, -4)), (1.02, (22, 22, -4)), (1.24, None))
    k('fist_l', (0, 1.), (BACK_IN, 1.), (1.12, .3), (1.3, None), (seconds, None)); k('index_l', (0, .95), (BACK_IN, .95), (1.12, .3), (1.3, None), (seconds, None)); k('elbow_l', (0, was('elbow_l')), (.1, (-.2, .5, -.8)), (.5, (-.2, .5, -.8)), (.8, (-.7, .7, .1)), (1.05, (-.7, .7, .1)), (1.3, None), (seconds, None)); k('shoulder_l', (0, (0, 0)), (.1, (2, 16)), (.48, (2, 16)), (.7, (0, 0)), (seconds, None))
    m.feet(((-2.7, 1.3, 40), (.0, .2, 6.5, .95, 2, .8), (.56, .92, lx, ly, la, .5)), ((1.7, -1.05, -4), (.02, .2, -.1, -1.15, -42, .2), (.72, 1.12, rx, ry, ra, .3)), dict(l=[(0, 0)], r=[(0, 0), (.1, 12), (.24, 34), (.5, 34), (.75, 0), (1.3, 0)])); m.hold('weapon', lets_hang(m), (.86, 1.3, c['weapon']))
    far = lambda x: fist('ground', (x, .35, 9.0), (1, -.03, .02), (0, -1, .1))
    m.hold('other', in_fist(), (.74, .92, in_fist(DRAWING)), (BACK_IN, BACK_IN + .01, SHEATHED)).set('other.size', m.t < BACK_IN + .001)
    m.hold('hand_l', a.holds['hand_l'][1][-1][2], (.0, .1, far(10.4)), (.08, .2, far(11.9)), (.46, .66, fist('chest', (1.2, 2.3, -1.2), (1, -.1, .1), (0, -.3, 1))), (.64, .88, fist('leg_l', at_thigh(2.6, .4), BLADE, BACK, DRAWING)), (.88, BACK_IN - .02, REACHES), (1.06, 1.33, c['left'], (.1, .7, .3)))
    return sheath_goes(M.hands_right(m, c), m.t < BACK_IN + .001)

# ---------------------------------------------------------------- the heavy rifle at his shoulder
FOREGRIP = V(2.95, 0, -.20)          # the middle of the upright grip below the guard of his rifle, in the space of `weapon`: heavy() in usa_field_parts.py makes it there
LEFT = Hold('weapon', FOREGRIP, (.93, -.34, .12), (-.12, 0, 1))          # a fist round it, thumb above
AIMS = {'hips.place': (.05, -.1, 6.9), 'hips.turn': (-31, 7, 0), 'back.turn': (9, 13, 1), 'look.turn': (0, 13, 22), 'shoulder_r': (11, -10), 'elbow_r': (-.3, -.9, -.45), 'elbow_l': (.1, .45, -.9), 'knee_l.out': 6, 'knee_r.out': 10}
AIM_FEET, EYE, BUTT = ((2.35, 1.05, -2), (-2.15, -1.25, -52)), V(-1.46, .14, 1.80), V(-2.65, 0, .1)
def from_the_shoulder():
    """He holds his rifle as a marksman does, his right eye behind its sights, and his left hand has an upright grip to close round, in all he does."""
    import moves as M
    c = M.CARRY['commando']; tight = {'fist_l': 1.02, 'index_l': 1.}; c |= dict(base=c['base'] | tight, aim={**{k: v for k, v in c['aim'].items() if k not in AIMS}, **AIMS, **tight}, aim_feet=AIM_FEET, sight=M.to_sight(AIMS, AIM_FEET, EYE), left=LEFT, aim_left=LEFT)
def heavy_shot(carry, seconds=.9):
    """One round of a heavy rifle, and the whole man takes it: the butt drives the shoulder back, the chest turns behind it, the mouth flies up round the butt, he goes down into the knee behind him and back into the next one."""
    import moves as M
    m = M.aim(carry, seconds, False); t = m.t; snap, rows = M.snap, M.rows; k, a = snap(t, 0, .034, .02, .15), snap(t, 0, .06, .12, .5); b, h = snap(t, .01, .11, .10, .45), snap(t, 0, .05, .07, .34)
    m.add('back.turn', rows(-16 * a, -18 * a, 5 * a)).add('look.turn', rows(-3 * h, -6 * h, 8 * h)).add('hips.turn', rows(-5 * b, -5 * b, 0)).add('hips.place', rows(-1.15 * b, 0, -.5 * M.snap(t, .03, .14, .06, .5))).add('shoulder_r', rows(5 * k, -15 * k)).add('shoulder_l', rows(3 * k, 5 * k))
    return m.hold('weapon', M.level(m, M.CARRY[carry]['sight'], rows(-.34 * (.75 * k + .25 * a), 0, .06 * k), 0, -(15 * k + 4 * a - 4 * snap(t, .2, .12, .02, .3)), 3 * k, about_=BUTT))

# ---------------------------------------------------------------- a charge out of his small pack
IN_DRUM = V(.45, 0, -.10)          # the middle of the drum, in the space of `load`: there the charge lies hidden in all he does. It hangs on the bone `strap`, which nobody else with this rifle needs
CHARGE_AT = IN_DRUM + V(1.0, 0, -.35) - back(SKELETON.turn['load']) @ SKELETON.way('load', 'strap')          # so its middle lies in the space of that bone, which is at rest where all men have it, while the drum of this rifle lies 1 ahead and .35 down
def charge_goes(m, rows_=()):
    """Puts the charge where it is said: rows of (pictures, place of its middle, turn). Without them it lies in the drum, and goes with it wherever that goes."""
    d, R = m.W['load']; p = d + mul(R, IN_DRUM - CHARGE_AT)
    for on, q, Q in rows_: R = np.where(on[:, None, None], Q, R); p = np.where(on[:, None], q - mul(Q, CHARGE_AT), p)
    m.W['strap'] = (p, R); return m.place_bones()
def juggles(carry, seconds=7.8):
    """In a long quiet he lets the rifle hang from his right hand, takes a charge out of the pack behind his shoulder with the left one, looks at it, throws it up twice and catches it, and puts it back: nobody else is so sure of himself."""
    import moves as M
    m = M.begin(seconds, carry); c = M.CARRY[carry]; k = m.key; t = m.t; (lx, ly, la), (rx, ry, ra) = c['feet']; o = (0, 0, 0); row = lambda *q: curve(q, t); m.feet(((lx, ly, la),), ((rx, ry, ra),)); M.breathe(m, .6)
    OUT, IN, TOSS = 1.62, 6.10, ((3.42, 4.0), (4.5, 5.2)); give = sum(row((0, 0), (a - .22, 0), (a - .09, -1), (a, .8), (a + .12, 0), (b - .03, .25), (b + .09, -.8), (b + .26, 0), (seconds, 0))[:, 0] for a, b in TOSS)          # the hand dips, throws, waits, and gives way below what comes down
    up_ = sum(row((0, 0), (a, 0), ((a + b) / 2, 1), (b, 0), (seconds, 0))[:, 0] for a, b in TOSS)
    m.add('look.turn', row((0, o), (.3, o), (1.0, (18, 8, 0)), (1.7, (22, 4, 0)), (2.3, (12, 20, -2)), (3.2, (12, 22, -4)), (3.5, (10, 14, 0)), (5.3, (10, 14, 0)), (5.7, (18, 6, 0)), (6.3, (18, 4, 0)), (7.1, o), (seconds, o)) + np.stack([0 * t, -34 * up_, 0 * t], -1))
    m.add('back.turn', row((0, o), (.3, o), (.9, (-4, 2, 2)), (1.5, (12, -5, -4)), (2.2, (0, 2, 0)), (5.4, (0, 2, 0)), (6.0, (12, -5, -4)), (6.7, (-2, 2, 0)), (7.5, o), (seconds, o)) + np.stack([0 * t, -2.5 * up_, 0 * t], -1)).add('hips.place', row((0, o), (.4, o), (1.1, (0, -.22, -.04)), (6.4, (0, -.22, -.04)), (7.3, o), (seconds, o)) + np.stack([0 * t, 0 * t, .10 * give], -1)).add('hips.turn', row((0, o), (.4, o), (1.1, (-4, 0, 3)), (6.4, (-4, 0, 3)), (7.3, o), (seconds, o)))
    m.hold('weapon', c['weapon'], (.2, .95, lets_hang(m), (.5, -.3, 0)), (6.5, 7.35, c['weapon'], (.5, -.3, 0))); M.hands_right(m, c)
    past = Loose('chest', (1.0, 2.75, 1.9))          # over the shoulder and not through himself
    lid = Hold('chest', (-1.15, 1.05, 2.05), (-.72, -.25, -.64), (.40, -.80, .25)); palm = Hold('chest', np.stack([2.65 + 0 * t, 1.35 + 0 * t, .15 + .62 * give], -1), (.86, -.45, .15), (.35, .50, .78))
    m.hold('hand_l', c['left'], (.40, 1.05, Loose('chest', (.6, 2.7, 1.0)), (1.0, .8, .1)), (1.05, 1.52, lid, (0, .5, .6)), (1.70, 2.0, past), (2.0, 2.45, palm), (5.4, 5.72, past), (5.72, 6.04, lid), (6.15, 6.6, Loose('chest', (1.0, 2.6, .6)), (0, .5, .8)), (6.65, 7.3, c['left'], (.5, .3, 0))); k('elbow_l.own', (0, None), (.9, .8), (1.2, 1), (2.0, .3), (5.2, .3), (5.7, 1), (6.3, 1), (7.1, None), (seconds, None)); k('elbow_l', (0, None), (1.1, (.2, .9, .7)), (1.7, (.2, .9, .7)), (2.3, (-.5, .8, -.5)), (5.4, (-.5, .8, -.5)), (5.9, (.2, .9, .7)), (6.3, (.2, .9, .7)), (7.1, None), (seconds, None))
    grip_ = ((0, None), (.38, None), (.7, .2), (1.5, .25), (OUT, .5), (2.1, .42), (3.38, .42), (3.5, .08), (3.95, .08), (4.06, .46), (4.46, .42), (4.58, .08), (5.14, .08), (5.26, .48), (IN, .5), (6.2, .2), (6.7, .3), (7.25, None), (seconds, None)); k('fist_l', *grip_); k('index_l', *((a, None if b is None else .9 * b) for a, b in grip_)); m.solve()
    K = SKELETON; (h, H), (q, Q) = m.W['hand_l'], m.W['pack']; inner = (np.arange(m.n) > 0) & (np.arange(m.n) < m.n - 1); held, turned_ = h + mul(H, K.way('hand_l', 'other') + V(.10, -.12, .10)), H @ K.turn['other'] @ turn(0, 0, 90); rows_ = [(inner, q + mul(Q, V(-.25, 0, -.05)), Q), ((t > OUT) & (t < IN), held, turned_)]
    for a, b in TOSS:
        i, j = int(round(a * RATE)), int(round(b * RATE)); x = np.clip((t - t[i]) / (t[j] - t[i]), 0, 1); far = held[i] + (held[j] - held[i]) * x[:, None] + np.outer(M.G * (t[j] - t[i]) ** 2 * x * (1 - x) / 2, V(0, 0, 1)); rows_.append(((t > t[i]) & (t < t[j]), far, part_way(np.repeat(turned_[i:i + 1], m.n, 0), np.repeat(turned_[j:j + 1], m.n, 0), x) @ turn(0, 360 * x, 0)))
    m.about['charge'] = rows_; return m

# ---------------------------------------------------------------- the pathfinder and the two legs of his rifle
HINGE, LEG = V(4.30, 0, .26), 2.45          # where the two legs hang below the barrel, and how long they are: sniper() in usa_field_parts.py makes them there, on the bone `load`. At rest they lie along the barrel
STOCK_END = V(-3.0, 0, -.36)          # the lowest point of the stock
FOLDED, DOWN = Hold('weapon', HINGE, (1, 0, 0), (0, 0, 1)), Hold('weapon', HINGE, (.10, 0, -1), (1, 0, .10))
def on_its_legs(x, y, yaw=0.):
    """Where the rifle is when it stands on the ground by itself, on the end of its stock and on its two legs, its grip at (x, y)."""
    foot = HINGE + LEG * unit(DOWN.x); a, b = STOCK_END, foot; tip = np.degrees(np.arctan2(b[2] - a[2], b[0] - a[0])); R = turn(yaw, 0, 0) @ turn(0, tip, 0); return Hold('ground', (x, y, -(R @ a)[2] + .03), R[:, 0], R[:, 2])
def sets_it_down(carry, seconds=9.2):
    """In a long quiet he goes down on one knee, swings the two legs of his rifle out, sets it down on them before him, and looks out from below his hand, to the left and to the right. Then he takes it up, folds them and stands again."""
    import moves as M
    m = M.begin(seconds, carry); c = M.CARRY[carry]; k = m.key; (lx, ly, la), (rx, ry, ra) = c['feet']; M.breathe(m, .5, sway=.3); rows = M.rows; o = (0, 0, 0)
    k('hips.place', (0, None), (.15, None), (.55, (.2, -.1, 6.6)), (1.0, (.25, -.1, 4.5)), (1.45, (.25, -.1, 4.35)), (2.1, (-.15, -.2, 3.3)), (2.5, (-.15, -.2, 3.3)), (2.9, (-.25, -.2, 3.35)), (5.6, (-.25, -.2, 3.35)), (6.1, (-.15, -.2, 3.3)), (6.9, (.2, -.1, 4.4)), (7.6, (.25, -.1, 4.5)), (8.3, (.1, -.1, 7.0)), (8.8, None), (seconds, None))
    k('hips.turn', (0, None), (.15, None), (1.0, (-8, 8, 0)), (1.5, (-8, 8, 0)), (2.1, (-10, 27, 0)), (2.5, (-10, 27, 0)), (2.95, (-4, 6, 0)), (5.5, (-4, 6, 0)), (6.1, (-10, 27, 0)), (6.9, (-8, 8, 0)), (7.6, (-8, 10, 0)), (8.1, (-8, 16, 0)), (8.8, None), (seconds, None))
    k('back.turn', (0, None), (.15, None), (1.0, (0, 16, 0)), (1.5, (2, 20, 0)), (2.1, (0, 36, 2)), (2.5, (0, 36, 2)), (3.0, (2, 12, 0)), (3.5, (10, 12, 0)), (4.5, (-12, 12, 0)), (5.5, (0, 14, 0)), (6.1, (0, 36, 2)), (6.9, (2, 20, 0)), (7.6, (0, 18, 0)), (8.8, None), (seconds, None))
    k('look.turn', (0, None), (.5, (4, 18, 0)), (1.1, (6, 30, 0)), (2.3, (0, 34, 0)), (2.9, (0, 2, 0)), (3.3, (28, 0, 0)), (3.9, (30, 0, 0)), (4.5, (-34, 0, 0)), (5.0, (-36, 0, 0)), (5.5, (0, 20, 0)), (6.2, (0, 34, 0)), (7.0, (6, 30, 0)), (7.7, (4, 20, 0)), (8.8, None), (seconds, None))
    for h, far in (('l', 26), ('r', 4)): k(f'knee_{h}.out', (0, None), (.3, None), (1.2, far), (7.6, far), (8.5, None), (seconds, None))
    m.feet(((lx, ly, la), (.2, .62, 3.0, 1.35, 12, .5), (8.1, 8.75, lx, ly, la, .45)), ((rx, ry, ra), (.45, .95, -1.35, -1.0, -8, .2), (7.7, 8.3, rx, ry, ra, .25)), dict(l=[(0, 0)], r=[(0, 0), (.5, 0), (1.0, 58), (7.6, 58), (8.15, 0), (seconds, 0)]))
    held = M.seen_from({'hips.place': (.25, -.1, 4.4), 'hips.turn': (-8, 8, 0), 'back.turn': (2, 20, 0)}, ((3.0, 1.35, 12), (-1.35, -1.0, -8)), 'chest', (1.35, -1.85, 5.5), (1, .36, .04), (0, .12, 1)); stands = on_its_legs(2.45, -1.95, 10)
    m.hold('weapon', c['weapon'], (.2, 1.05, held, (.3, 0, .2)), (1.55, 2.15, stands, (.5, -1.1, .4)), (6.0, 6.7, held, (.5, -1.1, .4)), (7.7, 8.6, c['weapon'], (.3, 0, .2)))
    m.hold('load', FOLDED, (1.28, 1.56, DOWN), (7.0, 7.3, FOLDED)); pull = Loose('load', (.55, .62, -.30)); rests = Loose('ground', (2.55, 1.75, 4.25))
    brow = Hold('head', (1.22, .30, 1.22), (-.15, -.93, .22), (.40, -.20, -.88)); knee = Loose('ground', (2.3, -1.35, 3.9))
    m.hold('hand_l', c['left'], (.85, 1.2, pull, (.1, .3, -.3)), (1.56, 1.95, rests), (2.35, 2.9, brow, (.4, .5, 0)), (5.35, 5.85, rests, (.4, .5, 0)), (6.55, 6.95, pull), (7.32, 7.75, c['left'], (.1, .3, -.3)))
    return m.hold('hand_r', c['right'], (2.35, 2.9, knee, (.1, -.3, .2)), (5.35, 5.9, c['right'], (.1, -.3, .2))).key('fist_l', (0, None), (.85, None), (1.0, .45), (1.56, .5), (2.0, .3), (2.8, .18), (5.4, .2), (6.5, .3), (6.9, .5), (7.35, .5), (7.8, None), (seconds, None)).key('index_l', (0, None), (.85, None), (1.0, .4), (1.56, .45), (2.0, .25), (2.8, .12), (5.4, .2), (6.5, .3), (6.9, .45), (7.35, .45), (7.8, None), (seconds, None)).key('fist_r', (0, None), (2.35, None), (2.8, .4), (5.4, .4), (5.9, None), (seconds, None))
FORE_END = V(2.72, -.10, .50)          # where his left hand closes round the slim fore-end of the stock
def sniper_sets(sets):
    import moves as M
    c = M.CARRY['long']; tight = {'fist_l': .80, 'index_l': .80}; under = Hold('weapon', FORE_END, (.45,-.80,.40), (.85,.45,-.1)); M.CARRY['sniper'] = {**c, 'lie': {**c['lie'], 'load': HINGE}, 'base': c['base'] | tight, 'aim': c['aim'] | tight, 'left': under, 'aim_left': under}
    return sets['long'] | dict(shift_weight=sets_it_down)

def new_drum(f):
    """A drum is taken by its flat side and not, as a slim magazine, by its middle, and struck home from farther below: there the hand would be inside it."""
    def made(c):
        m = f(c); first, then = m.holds['hand_l']; low = m.lie['load'][2] - .5
        def round_it(h): return Hold('load', (.40, .90, -.25), (.80, -.15, -.58), (.58, 0, .80)) if h.space == 'load' else Hold('weapon', h.at + V(.45, 0, -.62), h.x, h.z) if h.space == 'weapon' and np.ndim(h.at) == 1 and h.at[2] < low else h
        *then, (a, b, h) = [(a, b, round_it(h), *way) for a, b, h, *way in then]; m.holds['hand_l'] = first, (*then, (a, b, h, (.2, .9, -.2))); return m          # and back to the guard round it
    return made
def mended(sets):
    """The movements of moves.py with those of his knife in their place."""
    def made(f): return lambda c: (lambda m: charge_goes(sheath_goes(m), m.about.get('charge', ())))(f(c))
    def with_knife(f): return lambda c: charge_goes(f(c))
    import moves as M
    from_the_shoulder(); sets['commando'] |= dict(shift_weight=juggles, fire=heavy_shot, hurt_aim=lambda c: M.flinch(M.aim(c, M.FLINCH, False), M.CARRY[c]['sight'], BUTT))
    return sets | {'sniper': sniper_sets(sets), 'commando': {n: made(f) for n, f in sets['commando'].items()} | dict(load=made(new_drum(sets['commando']['load'])), ready_b=with_knife(draw_knife), strike_b=with_knife(stab))}
