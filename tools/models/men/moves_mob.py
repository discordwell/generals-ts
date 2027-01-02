# moves_mob.py: the angry mob (moves_folk.py brings it in): three with a pistol (`angry`), two with a stone or a bottle (`angry_throw`), and all five with a rifle once they are armed (`angry_rifle`). None of them was ever taught to fight, and all of them are furious.
#   They stand with their legs wide apart, bent ahead, and brandish what they have: `stand`, `stand_2`, `stand_3`, which begin and end in one pose, so that each may follow each. Who begins to stand begins somewhere in it, each elsewhere.
#   The pistol is fired with one arm flung far out. The stone goes up behind the head out of a crouch, a whole step and the whole body throw it, and the next one comes from the ground. What is in the hand falls where he falls.
from moves import *
from moves_folk import STRAPS, hang_on, keys
from moves_people import falls

WIDE = ((1.05, 1.35, 20), (-1.15, -1.40, -34)); SHAKES = {'hips.place': (-.05, -.05, 7.28), 'hips.turn': (-10, 5, 0), 'back.turn': (2, 10, 0), 'look.turn': (4, -2, 0), 'knee_l.out': 10, 'knee_r.out': 14, 'elbow_l': (-.5, .9, -.3), 'elbow_r': (-.5, -.9, -.4), 'fist_l': .9, 'index_l': .85, 'fist_r': .92, 'index_r': .5}
IN_HIS_HAND = {'angry': {}, 'angry_throw': {'fist_r': .66, 'index_r': .6}}          # a stone is thicker than a grip
READY = Hold('chest', (2.75, -1.75, -.35), (.92, .22, .30), (-.30, .05, .95)); FIST = Loose('chest', (1.9, 2.6, -1.1))          # what he has in his hand, before him at the height of his belt; the other hand a fist
FLUNG = {'hips.place': (-.10, 0, 7.05), 'hips.turn': (40, 0, 0), 'back.turn': (16, 4, 4), 'look.turn': (2, 2, -3), 'knee_l.out': 10, 'knee_r.out': 8, 'elbow_l': (-.3, .9, -.2), 'elbow_r': (0, -.3, -1), 'elbow_r.own': .3, 'fist_l': .5, 'index_l': .4, 'fist_r': .92, 'index_r': .5}; FLUNG_FEET = ((-1.75, 1.35, 66), (1.75, -1.15, 6))
for c_, like, more in (('angry', 'pistol', {}), ('angry_throw', 'pistol', dict(lie={}, rest=(88, .5)))):
    CARRY[c_] = {**CARRY[like], 'base': {**CARRY[like]['base'], **SHAKES, **IN_HIS_HAND[c_]}, 'feet': WIDE, 'weapon': IN_HAND, 'left': FIST, 'right': READY, 'aim': FLUNG, 'aim_feet': FLUNG_FEET, **more}
CARRY['angry'] |= dict(sight=seen_from(FLUNG, FLUNG_FEET, 'chest', (5.35, -.95, 11.55), (1, 0, .02), (0, .30, .95)), aim_left=Loose('chest', (-1.2, 3.5, .2)), aim_right=Hold('weapon', (0, 0, 0)))

# ---------------------------------------------------------------- standing: one act and another, out of the same pose and back into it
def rages(c, seconds):
    m = begin(seconds, c, True); m.feet((WIDE[0],), (WIDE[1],)); breathe(m, 2., .55, sway=1.6); return m.hold('weapon', IN_HAND).hold('hand_l', FIST).hold('hand_r', READY)
def path(t, first, *k):
    """A hand with something in it on its way: (second, place, where it points, its upper side), in the space of the chest."""
    K = [(0, first.at, first.x, first.z), *k, (t[-1], first.at, first.x, first.z)]; return Hold('chest', *(curve([(q[0], V(*q[i])) for q in K], t) for i in (1, 2, 3)))
def shakes(t, start, until, pace=4.2): return np.sin(2 * np.pi * pace * (t - start)) * soft((t - start) / .15) * soft((until - t) / .15)
def brandishes(c, seconds=7.):
    """He thrusts it at them, twice; then he shakes it high over his head, and calls to those beside him."""
    m = rages(c, seconds); t = m.t; s = shakes(t, 2.5, 4.3); up_ = curve([(0, 0), (2.0, 0), (2.5, 1), (4.3, 1), (4.9, 0), (seconds, 0)], t)[:, 0]; thrust = snap(t, .55, .09, .10, .35) + snap(t, 1.25, .09, .12, .45)
    (lx, ly, la), _ = WIDE; m.feet(((lx, ly, la), (.38, .62, lx + 1.4, ly, 10, .5), (1.75, 2.1, lx, ly, la, .5), (4.55, 4.85, lx - .5, ly + .7, 52, .4), (6.1, 6.4, lx, ly, la, .4)), None)
    keys(m, hips_place=((.35, (-.7, 0, -.05)), (.64, (1.5, -.1, -.45)), (1.05, (.5, 0, -.1)), (1.34, (1.75, -.1, -.55)), (2.0, (0, 0, 0)), (2.6, (-.2, .1, .34)), (4.2, (-.2, .1, .34)), (5.2, (-.3, .75, 0)), (6.0, (-.25, .6, 0))), hips_turn=((.35, (-14, -4, 0)), (.64, (18, 8, 0)), (1.05, (-8, 0, 0)), (1.34, (22, 9, 0)), (2.0, (0, 0, 0)), (2.6, (0, -8, 0)), (4.2, (0, -8, 0)), (5.2, (30, 0, 0)), (6.0, (26, 0, 0))),
         back_turn=((.35, (-16, -6, 0)), (.64, (20, 20, 0)), (1.05, (-8, -2, 0)), (1.34, (22, 22, 0)), (2.0, (0, 0, 0)), (2.6, (2, -22, 4)), (4.2, (0, -20, 4)), (5.2, (34, 4, 0)), (6.0, (28, 4, 0))), look_turn=((.64, (0, -5, 0)), (2.0, (0, 0, 0)), (2.7, (0, -9, 0)), (4.3, (0, -8, 0)), (5.0, (84, 0, -4)), (6.0, (76, 2, -4)), (6.6, (4, 0, 0))))
    m.add('back.turn', rows(0, 5 * s, 3 * s)).add('hips.place', .07 * np.abs(s), 2); m.hold('hand_r', path(t, READY, (.35, (1.7, -2.6, -.2), (.9, .1, .3), (-.3, 0, .95)), (.64, (4.55, -.7, 1.25), (1, .1, .05), (-.05, .1, 1)), (1.05, (1.9, -2.6, 0), (.9, .1, .3), (-.3, 0, .95)), (1.34, (4.6, -.6, 1.35), (1, .1, .05), (-.05, .1, 1)), (1.95, (2.6, -2.2, .6), (.8, 0, .6), (-.6, 0, .8)), (2.5, (.75, -2.2, 5.6), (.55, .1, .85), (-.85, 0, .5)), (4.3, (.75, -2.2, 5.6), (.55, .1, .85), (-.85, 0, .5)), (4.9, (2.2, -2.6, 2.2), (.8, 0, .5), (-.5, 0, .8)), (5.8, (2.6, -2.2, .4), (.9, .1, .3), (-.3, 0, .95))))
    h = m.holds['hand_r'][0]; h.at = h.at + rows(.75 * s, .1 * s, .35 * s); fist = lambda *a: Loose('chest', a); return m.hold('hand_l', FIST, (.3, .7, fist(.4, 3.2, .2)), (1.9, 2.5, fist(1.6, 3.2, 1.4)), (4.4, 4.9, fist(1.2, 4.0, 2.6), (.3, .4, 0)), (4.95, 5.2, fist(2.4, 2.4, 2.0)), (5.25, 5.55, fist(1.2, 4.0, 2.6)), (5.6, 5.85, fist(2.4, 2.4, 2.0)), (6.05, 6.7, FIST))
def raises_his_fist(c, seconds=6.2):
    """His free fist goes up, three times, he stamps his foot with it; then he leans ahead and shouts, and what he holds points at whom he means."""
    m = rages(c, seconds); t = m.t; (lx, ly, la), (rx, ry, ra) = WIDE; beat = curve([(0, 0), (.3, .15), (.55, 1), (.85, .45), (1.1, 1), (1.4, .45), (1.65, 1), (2.1, .8), (2.7, 0), (seconds, 0)], t)[:, 0]; stamp = (.55, 1.1, 1.65)
    low = sum(np.exp(-((t - a - .03) / .09) ** 2) for a in stamp); m.add('hips.place', rows(0, .15 * beat, .30 * beat - .22 * low)); m.feet(((lx, ly, la), *[x for a in stamp for x in ((a - .2, a, lx, ly, la, 1.1),)]), None)
    keys(m, hips_place=((2.5, (0, 0, 0)), (3.1, (1.35, .1, -.50)), (4.9, (1.3, .1, -.50)), (5.6, (0, 0, 0))), back_turn=((.5, (-16, -14, -4)), (1.7, (-16, -14, -4)), (2.4, (0, 0, 0)), (3.1, (16, 19, 0)), (4.9, (12, 19, 0)), (5.7, (0, 0, 0))), hips_turn=((2.5, (0, 0, 0)), (3.1, (18, 8, 0)), (4.9, (18, 8, 0)), (5.7, (0, 0, 0))), look_turn=((.5, (2, -12, -4)), (1.7, (2, -12, -4)), (2.6, (-26, 0, 0)), (3.1, (-4, -4, 0)), (4.9, (-2, -4, 0))))
    s = shakes(t, 3.1, 4.9, 2.6); m.add('look.turn', rows(0, 5 * s, 0)).add('back.turn', rows(0, 2.5 * s, 0)).add('shoulder_l', rows(14 * beat, 0))
    m.hold('hand_l', FIST, (.05, .4, Loose('chest', rows(1.5 - .7 * beat, 2.5 - .3 * beat, 1.2 + 4.6 * beat)), (.2, .6, 0)), (2.2, 2.8, Loose('chest', (.2, 3.6, -.9))), (5.0, 5.8, FIST)); m.hold('hand_r', path(t, READY, (.5, (2.0, -2.5, -1.2), (.8, 0, -.4), (.4, 0, .9)), (2.4, (2.2, -2.4, -.9), (.9, 0, -.1), (.1, 0, 1)), (3.0, (4.4, -1.1, 1.3), (1, .1, .1), (-.1, .1, 1)), (4.9, (4.4, -1.1, 1.3), (1, .1, .1), (-.1, .1, 1)), (5.6, READY.at, READY.x, READY.z))); h = m.holds['hand_r'][0]; h.at = h.at + rows(.45 * s, .1 * s, .25 * s); return m
def comes_on(c, seconds=6.6):
    """He steps ahead, throws his arms apart, come on, then!, goes back a step, and cannot stand still."""
    m = rages(c, seconds); t = m.t; (lx, ly, la), (rx, ry, ra) = WIDE; wide = curve([(0, 0), (.5, 0), (1.0, 1), (2.3, 1), (2.8, 0), (seconds, 0)], t)[:, 0]; dare = np.sin(2 * np.pi * 1.6 * (t - 1.)) * soft((t - 1.) / .2) * soft((2.3 - t) / .2)
    m.feet(((lx, ly, la), (.35, .75, lx + 1.9, ly + .1, 14, .6), (3.15, 3.55, lx - .2, ly, la, .5), (4.45, 4.8, lx - .1, ly + .25, la, .9), (5.6, 5.95, lx, ly, la, .5)), ((rx, ry, ra), (.8, 1.15, rx + 1.5, ry - .1, ra, .5), (2.75, 3.1, rx, ry, ra, .5), (4.0, 4.35, rx + .3, ry - .2, ra, .9), (5.1, 5.45, rx, ry, ra, .5)))
    keys(m, hips_place=((.3, (-.1, 0, -.1)), (1.0, (1.75, 0, .15)), (2.5, (1.7, 0, .15)), (3.5, (-.1, 0, -.1)), (4.2, (.1, .45, .05)), (4.65, (0, -.45, .05)), (5.3, (.1, .35, 0)), (5.9, (0, 0, 0))), back_turn=((.5, (0, 6, 0)), (1.1, (0, -26, 0)), (2.3, (0, -24, 0)), (2.9, (0, 0, 0)), (3.5, (-10, 4, 0)), (4.2, (14, 0, 4)), (4.65, (-14, 0, -4)), (5.3, (12, 2, 3)), (6.0, (0, 0, 0))), hips_turn=((1.1, (0, -8, 0)), (2.3, (0, -8, 0)), (2.9, (0, 0, 0)), (4.2, (8, 0, 3)), (4.65, (-10, 0, -3)), (5.3, (8, 0, 2)), (6., (0, 0, 0))), look_turn=((1.1, (0, -10, 0)), (1.6, (16, -10, 6)), (2.2, (-14, -10, -6)), (2.9, (0, 0, 0)), (3.6, (-38, 2, 0)), (4.3, (-34, 2, 0)), (4.9, (6, 0, 0))))
    m.add('hips.place', .10 * np.abs(dare), 2).add('shoulder_l', rows(10 * wide, 0)).add('shoulder_r', rows(10 * wide, 0)); m.hold('hand_l', FIST, (.45, .95, Loose('chest', rows(1.3 + .5 * dare, 4.3, 1.3 + .7 * dare)), (.2, .3, 0)), (2.4, 2.9, Loose('chest', (1.7, 2.9, -.4))), (3.9, 4.3, Loose('chest', (2.3, 2.4, .2))), (5.6, 6.2, FIST)).key('fist_l', (0, None), (.5, None), (.9, .15), (2.4, .15), (2.9, None), (seconds, None)).key('index_l', (0, None), (.5, None), (.9, .1), (2.4, .1), (2.9, None), (seconds, None))
    m.hold('hand_r', path(t, READY, (.45, READY.at, READY.x, READY.z), (.95, (1.4, -4.15, 1.5), (.75, -.55, .4), (-.35, .2, .9)), (2.35, (1.4, -4.15, 1.5), (.75, -.55, .4), (-.35, .2, .9)), (2.95, (2.4, -2.5, -.2), (.9, 0, .3), (-.3, 0, .95)), (4.2, (3.0, -1.8, .9), (.9, .1, .3), (-.3, 0, .95)), (4.65, (2.3, -2.4, .0), (.9, .1, .3), (-.3, 0, .95)), (5.3, (3.0, -1.8, .7), (.9, .1, .3), (-.3, 0, .95)), (6.0, READY.at, READY.x, READY.z))); h = m.holds['hand_r'][0]; h.at = h.at + rows(.5 * dare, 0, .7 * dare); return m
def in_his_fist(make):
    """What lies in a hand that hangs loose turns with the arm: the pistol, the stone, the bottle stay in the fist."""
    def made(c):
        m = make(c); hasattr(m, 'W') or m.solve(); W = m.W; gone = m.about.get('gone', np.inf); on = m.t < gone - .5 / RATE; p, R = W['hand_r']; P = p + mul(R, SKELETON.way('hand_r', 'weapon')); Q = R @ SKELETON.turn['weapon']
        W['weapon'] = np.where(on[:, None], P, W['weapon'][0]), np.where(on[:, None, None], Q, W['weapon'][1]); return rides(m).place_bones()
    return made
def rides(m):
    """What is on the weapon goes with it, unless it is somewhere of its own."""
    hang_on(m, 'muzzle', *(() if 'load' in m.holds else ('load',)))
    if 'load' not in m.holds: p, R = m.W['weapon']; m.W['load'] = p + mul(R, m.lie['load']), R
    m.holds.pop('pack', None); hang_on(m, 'pack')          # none of them has one
    return hang_on(m, *STRAPS)

# ---------------------------------------------------------------- going: bent, and what he has in his hand first
def charges(c, seconds=.68, stride=14.2):
    """He runs at them, bent ahead. The pistol is thrust out before him; a stone is up over his shoulder, ready to be thrown."""
    m, (w, c1, c2) = running(seconds, stride, 32., high=7.4, bob=.46, back=dict(yaw=17, pitch=20, roll=6)); m.about['carry'] = c; m.lie.update({a: V(*b) for a, b in CARRY[c]['lie'].items()}); S = np.sin
    m.hold('weapon', IN_HAND).hold('hand_l', swinging(w, 1, 'run', 1.15, 0)).set('elbow_l', (-.95, .5, -.3)).set('fist_l', .9).set('index_l', .85).set('fist_r', CARRY[c]['base']['fist_r']).set('index_r', CARRY[c]['base']['index_r']).add('look.turn', rows(0, -6, 0))
    if c == 'angry_rifle': return m.hold('weapon', Hold('chest', rows(2.6 + .25 * S(w), -2.35 + .2 * np.cos(w), 4.3 + .45 * np.cos(2 * w - 1)), rows(-.20 + .07 * np.cos(2 * w), .10 * S(w), 1), (-.42, .90, -.10))).hold('hand_r', GRIP)
    if c == 'angry': return m.hold('hand_r', Hold('chest', rows(3.55 + .25 * S(w), -1.45 + .25 * np.cos(w), 3.7 + .30 * np.cos(2 * w - 1)), rows(.86, .05 + .1 * S(w), .42 + .08 * np.cos(2 * w)), (-.42, .1, .88)))
    return m.set('elbow_r', (-.3, -1, .1)).hold('hand_r', Loose('chest', rows(.9 + .25 * S(w), -2.9 + .15 * np.cos(w), 3.9 + .35 * np.cos(2 * w - 1))))
def stalks(c, seconds=.9333, stride=10.6):
    """He goes with long heavy steps, bent ahead, and shakes what he has at every step."""
    m, (w, c1, c2) = walking(seconds, stride, 17., wide=.95, hips=dict(yaw=11, pitch=7, roll=6, sway=.34), back=dict(yaw=17, pitch=14, roll=6), high=7.3); m.about['carry'] = c; m.lie.update({a: V(*b) for a, b in CARRY[c]['lie'].items()})
    if c == 'angry_rifle': return m.hold('weapon', Hold('chest', rows(2.6 + .45 * np.cos(w), -2.4, 1.7 + .55 * np.cos(2 * w - .8)), (-.15, -.05, 1), (-.42, .90, -.05))).hold('hand_r', GRIP).hold('hand_l', swinging(w, 1, 'walk', 1.2, .35)).set('fist_l', .9).set('index_l', .85)
    return m.hold('weapon', IN_HAND).hold('hand_l', swinging(w, 1, 'walk', 1.2, .35)).set('fist_l', .9).set('index_l', .85).set('fist_r', CARRY[c]['base']['fist_r']).set('index_r', CARRY[c]['base']['index_r']).hold('hand_r', Hold('chest', rows(2.75 + .55 * np.cos(w), -2.1, .25 + .35 * np.cos(2 * w - .8)), (.9, .1, .35), (-.35, 0, .95)))

# ---------------------------------------------------------------- shooting
def fires(c, seconds=.7): return shot(c, seconds, 1.15, 40, 11, -15, 9, .45, .25, .05, .40)          # the arm is thrown up and back, and that shoulder with it

# ---------------------------------------------------------------- throwing
BEHIND = Loose('chest', (-1.95, -2.85, 3.15))          # no thing of his has an upper side, so the hand lies as the arm likes
def winds_up(c, seconds=.8):
    """He goes down into a crouch and back over the right foot, the stone goes up and far behind his head, the left arm points at whom he means, and the left foot comes off the ground."""
    m = begin(seconds, c); k = m.key; f = seconds / .8; K = lambda n, *q: k(n, *[(a * f, b) for a, b in q]); (lx, ly, la), (rx, ry, ra) = WIDE
    K('hips.place', (0, None), (.22, (-.5, -.2, 6.1)), (.5, (-1.7, -.3, 5.9)), (.8, (-2.15, -.3, 6.35))); K('hips.turn', (0, None), (.22, (-26, 14, 0)), (.5, (-58, 2, 4)), (.8, (-66, -8, 8))); K('back.turn', (0, None), (.22, (-10, 22, 2)), (.5, (-22, -4, 12)), (.8, (-30, -22, 20))); K('look.turn', (0, None), (.3, (0, 2, 0)), (.8, (-4, -10, 0)))
    m.feet(((lx, ly, la), (.36 * f, .78 * f, 1.5, 1.0, 0, 2.6)), ((rx, ry, ra), (.04 * f, .34 * f, -3.3, -1.3, -76, .6)), dict(l=[(0, 0), (.5 * f, 0), (.8 * f, -18)], r=[(0, 0)]))
    return m.hold('weapon', IN_HAND).hold('hand_r', READY, (.02 * f, .34 * f, Loose('chest', (.9, -3.3, -.6)), (.5, -.9, 0)), (.28 * f, .72 * f, BEHIND, (.2, -1.1, .4))).hold('hand_l', FIST, (.1 * f, .6 * f, Loose('chest', (3.1, 2.7, 3.1)))).key('fist_l', (0, None), (.5 * f, .1)).key('index_l', (0, None), (.5 * f, .05))
LEAVES, PICKS = .10, 1.12          # the stone is out of his hand; the next one is in it
def hurls(c, seconds=2.3):
    """The whole body throws it: hips, shoulder, arm, a whole step ahead with the right foot, and his own force carries him down to the ground. There lies the next one; he takes it, comes up with it, and goes back to where he stood."""
    a = winds_up(c).solve(); m = begin(seconds, c); k = m.key; t = m.t; was = lambda n: a.of(n)[-1]; (lx, ly, la), (rx, ry, ra) = WIDE
    k('hips.place', (0, was('hips.place')), (.11, (.5, 0, 6.6)), (.30, (2.5, .1, 6.0)), (.48, (3.5, .1, 5.3)), (.80, (3.3, .1, 4.5)), (1.12, (3.1, .1, 4.25)), (1.25, (3.0, .1, 4.35)), (1.65, (1.5, 0, 6.3)), (2.05, None), (seconds, None)); k('hips.turn', (0, was('hips.turn')), (.10, (2, 6, 0)), (.30, (34, 26, 0)), (.50, (36, 32, 0)), (.85, (24, 42, 0)), (1.2, (20, 42, 0)), (1.65, (-4, 20, 0)), (2.1, None), (seconds, None))
    k('back.turn', (0, was('back.turn')), (.05, (4, -8, 8)), (.15, (26, 20, 0)), (.32, (38, 42, -6)), (.55, (30, 44, -4)), (.95, (14, 50, 2)), (1.2, (12, 48, 2)), (1.65, (0, 22, 0)), (2.1, None), (seconds, None)); k('look.turn', (0, was('look.turn')), (.14, (0, 8, 0)), (.45, (-4, 8, 0)), (.75, (-8, 52, 0)), (1.15, (-8, 54, 0)), (1.5, (0, 4, 0)), (2.0, None), (seconds, None))
    m.feet(((1.5, 1.0, 0), (1.72, 2.05, lx, ly, la, .4)), ((-3.3, -1.3, -76), (.07, .34, 4.9, -1.2, 0, 1.0), (1.36, 1.72, rx, ry, ra, .5)), dict(l=[(0, -18), (.10, 0), (.3, 26), (.5, 46), (1.2, 54), (1.55, 30), (1.8, 0), (seconds, 0)], r=[(0, 0), (.1, 34), (.3, 4), (.45, 0), (seconds, 0)]))
    k('knee_l.out', (0, None), (.45, 36), (1.3, 36), (1.9, None)); k('knee_r.out', (0, None), (.45, 20), (1.3, 20), (1.9, None))          # his arm goes down between them
    from_ground = Hold('ground', (6.8, 1.0, .70), (1, .15, .10), (0, 1, .1)); L = lambda *q: Loose('chest', q)
    m.hold('weapon', IN_HAND).hold('hand_r', BEHIND, (.0, LEAVES, L(1.3, -2.2, 4.9)), (LEAVES - .01, .22, L(3.5, -.6, 2.0)), (.26, .6, L(3.4, -.9, .6)), (.6, 1.0, from_ground), (1.13, 1.45, Hold('chest', (3.9, .1, .7), (.95, .15, .45), (-.15, .9, .4))), (1.45, 1.85, READY, (.3, 0, .2))); m.set('weapon.size', 1. * ((t < LEAVES) | (t > PICKS)))
    m.hold('hand_l', Loose('chest', (3.1, 2.7, 3.1)), (.04, .26, L(-1.6, 3.7, .8)), (.6, .95, L(1.9, 2.8, -.5)), (1.5, 2.1, FIST)); k('fist_l', (0, .1), (.5, .3), (1.6, None), (seconds, None)); k('index_l', (0, .05), (.5, .25), (1.6, None), (seconds, None)); k('fist_r', (0, None), (LEAVES, .8), (LEAVES + .07, .05), (.9, .15), (PICKS - .03, .35), (PICKS + .06, None), (seconds, None)); k('index_r', (0, None), (LEAVES, .5), (LEAVES + .07, .02), (.9, .1), (PICKS + .06, None), (seconds, None)); return m

# ---------------------------------------------------------------- falling: what he has in his hand drops where he falls
GRIP = Hold('weapon', (0, 0, -.10), (.88, .30, .30), (-.30, 0, .95)); SHOULDERED = Hold('chest', (1.75, -2.2, 2.35), (-.72, -.12, .68), (-.25, .84, -.48))          # armed: over his right shoulder by the grip, its magazine up and outwards. So turned, in all that he does, his arm comes from beside the stock and not through it
BOTTLE = [V(*(k * V(.86, .16, -.48))) + r * V(*o) for k, r in ((1.9, .43), (.7, .43), (-1.3, .1), (0, .6)) for o in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]          # where it reaches to in her hand, neck up, and a stone with it (mob_parts.py)
RIFLE = [(x, y, z) for x in (-2.7, 6.) for y in (-.3, .3) for z in (-1.3, 1.1)]          # the same of a rifle, from its grip
def held_by(h, grip):
    """Where the hand is that has hold of a thing by its grip while the thing is at h."""
    R = np.stack(frame_of(h), -1); return Hold(h.space, h.at + R @ grip.at, R @ grip.x, R @ grip.z)
def frame_of(h): z = unit(h.z); y = unit(np.cross(z, h.x)); return np.cross(y, z), y, z
def drops(make, side=(.9, -1.5), at=.067, out=None):
    """The blow opens his hand: what was in it falls and lies beside him, near the hand. out: so far away from him as he stood, for who is whirled through the place where it would fall."""
    def made(c):
        armed = c == 'angry_rifle'; bare = {**CARRY[c], 'weapon': None, **({'right': held_by(SHOULDERED, GRIP)} if armed else {})}; was, CARRY[c] = CARRY[c], bare          # he falls as with empty hands, and the thing has a way of its own
        try: m = make(c)
        finally: CARRY[c] = was
        m.hold('weapon', IN_HAND).solve(); in_his_fist(lambda _: m)(c); P, R = m.W['weapon']; R = R @ back(np.stack(frame_of(GRIP), -1)) if armed else R; roll, high = was['rest']; go = m.about.get('lets_go', at); i = int(round(go * RATE)); yaw = np.degrees(np.arctan2(R[i][1, 0], R[i][0, 0])); end = turn(yaw + 50) @ (turn(0, -29) if c == 'angry_throw' else turn(0, 0, roll)); T = m.W['hips'][0][-1]; h = m.W['hand_r'][0][-1]
        box = RIFLE if armed else [(a * 1.1, b * high, d * high) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)] if c == 'angry' else BOTTLE; to = P[i, :2] + (h[:2] + V(*side) - V(0, 1.2 * (c == 'angry_throw')) - P[i, :2]) * .8 if out is None else P[i, :2] + out * unit(P[i] - m.W['hips'][0][i] * V(1, 1, 0) - P[i] * V(0, 0, 1))[:2]; A, B = falls(m.t, go, P, R, box, end, (0, 0, 0), (.1, 1.1), keeps=.1, to=to, springs=.12)
        m.about['gone'] = at; m.W['weapon'] = A, B; return rides(m).place_bones()
    return made

# ---------------------------------------------------------------- armed: each has got hold of a rifle, and none of them knows how one holds it
#   He has it over his shoulder by the grip, its magazine up. He tears it down and waves it over his head, sets it on his hip and shouts through his hand, holds it up with both. He runs with it in the air and shoots from the hip, and it climbs away from him with every shot.
ON_HIP = (1.75, -3.0, .60), (.40, -.06, .90), (-.45, .86, .30); OVERHEAD = (1.9, -2.3, 4.8), (-.12, -.14, 1), (-.40, .92, .08)
FROM_HIP = {'hips.place': (-.30, -.1, 6.95), 'hips.turn': (-44, -5, 0), 'back.turn': (4, -3, 0), 'look.turn': (0, 6, 6), 'elbow_r': (-.5, -1, .1), 'elbow_l': (.1, .5, -.9), 'knee_l.out': 12, 'knee_r.out': 16}; HIP_FEET = ((2.3, 1.25, 4), (-2.2, -1.4, -58))
CARRY['angry_rifle'] = {**CARRY['rifle'], 'base': {**CARRY['angry']['base'], 'elbow_r': (-.2, -.9, -.6), 'fist_r': .9, 'index_r': .55}, 'feet': WIDE, 'weapon': SHOULDERED, 'left': FIST, 'right': GRIP, 'aim': FROM_HIP, 'aim_feet': HIP_FEET, 'sight': seen_from(FROM_HIP, HIP_FEET, 'chest', (1.8, -2.25, 8.45), (1, .08, .20), (-.15, .45, .85)), 'aim_left': Hold('weapon', (1.65, .02, .28), (-.15, -.97, -.1), (.95, .15, .25)), 'aim_right': Hold('weapon', (0, 0, -.10), (.78, .55, .28), (-.30, 0, .95))}
def waved(m, *k, by=(0, 0, 0)):
    """What the rifle does in one of his stances: (second, place, where the barrel points, its upper side), from the shoulder and back onto it. by: how it is shaken, rows over time."""
    h = path(m.t, SHOULDERED, *k); h.at = h.at + np.asarray(by); return m.hold('weapon', h).hold('hand_r', GRIP)
def waves_it(c, seconds=7.):
    """Down from the shoulder, twice thrust into the air before him, shaken high over his head with a stretched arm; then it lies on his shoulder again, and he calls to those beside him."""
    m = brandishes(c, seconds); s = shakes(m.t, 2.5, 4.3); up_, down = ((3.1, -1.8, 3.1), (.10, 0, 1), (-.40, .92, .04)), ((2.0, -2.7, 1.3), (-.12, -.05, 1), (-.40, .92, 0))
    return waved(m, (.34, *down), (.64, *up_), (1.05, *down), (1.34, *up_), (1.95, (2.3, -2.5, 2.7), (0, 0, 1), (-.40, .92, 0)), (2.5, *OVERHEAD), (4.3, *OVERHEAD), (4.75, (2.1, -2.5, 3.0), (-.25, -.05, .97), (-.40, .90, -.1)), (5.2, SHOULDERED.at, SHOULDERED.x, SHOULDERED.z), by=rows(.35 * s, .1 * s, .70 * s))
AT_HIS_MOUTH = Hold('head', (1.30, .98, .28), (.40, -.22, .90), (-.86, -.36, .36))          # a hand beside it, so that it is heard farther
def shouts(c, seconds=6.2):
    """The butt on his hip, the barrel up, and his free fist goes up with every stamp of his foot; then he leans ahead, shouts through his hand, and the barrel shows whom he means."""
    m = raises_his_fist(c, seconds); s = shakes(m.t, 3.1, 4.9, 2.6); there = (2.75, -3.3, .7), (.78, -.25, .58), (.05, .93, .36); m.add('back.turn', rows(-20 * soft((m.t - 2.3) / .7) * soft((5.6 - m.t) / .7), 0, 0)); first, k = m.holds['hand_l']; m.hold('hand_l', first, k[0], (2.2, 2.85, AT_HIS_MOUTH), (4.95, 5.7, FIST)).key('fist_l', (0, None), (2.2, None), (2.8, .25), (4.9, .25), (5.5, None), (seconds, None)).key('index_l', (0, None), (2.2, None), (2.8, .18), (4.9, .18), (5.5, None), (seconds, None))
    return waved(m, (.5, *ON_HIP), (2.3, *ON_HIP), (3.0, *there), (4.9, *there), (5.25, (2.5, -3.0, 1.2), (.2, 0, .98), (-.40, .90, .1)), (5.75, SHOULDERED.at, SHOULDERED.x, SHOULDERED.z), by=rows(.45 * s, 0, .22 * s))
AS_A_BAR = dict(l=Hold('weapon', (3.2, .02, .35), (-.15, -.97, -.1), (.95, .15, .25)), r=Hold('weapon', (-.55, 0, .45), (-.10, -.95, .25), (.97, -.10, .1)))          # both hands round it, palms ahead
def holds_it_up(c, seconds=6.6):
    """A step ahead, both arms thrown apart, come on, then! Then he takes it in both hands, holds it crosswise over his head for all to see, and rocks from foot to foot with it."""
    m = comes_on(c, seconds); t = m.t; d = np.sin(2 * np.pi * 1.6 * (t - 1.)) * soft((t - 1.) / .2) * soft((2.3 - t) / .2); u = curve([(0, 0), (3.5, 0), (3.75, 1), (4.0, 0), (4.25, 1), (4.5, 0), (4.8, 1), (5.1, 0), (seconds, 0)], t)[:, 0]; out = (1.6, -3.5, 2.2), (.05, -.10, 1), (-.40, .92, .1); high = (.85, -1.55, 5.2), (.06, 1, .06), (-.92, .02, .40); first, k = m.holds['hand_l']
    m.hold('hand_l', first, k[0], (2.75, 3.3, AS_A_BAR['l'], (1.2, .6, 0)), (5.2, 5.8, FIST, (1.2, .6, 0))).key('fist_l', (0, None), (.5, None), (.9, .15), (2.8, .15), (3.3, .85), (5.2, .85), (5.8, None), (seconds, None)).key('index_l', (0, None), (.5, None), (.9, .1), (2.8, .1), (3.3, .8), (5.8, None), (seconds, None)).add('back.turn', rows(0, -9 * soft((t - 2.9) / .5) * soft((5.5 - t) / .5), 0))
    waved(m, (.35, SHOULDERED.at, SHOULDERED.x, SHOULDERED.z), (.95, *out), (2.35, *out), (3.3, *high), (5.2, *high), (5.55, (1.3, -2.4, 4.0), (-.1, .35, .93), (-.65, .70, -.3)), (6.05, SHOULDERED.at, SHOULDERED.x, SHOULDERED.z), by=rows(.3 * d, 0, .5 * d + .75 * u)); return m.hold('hand_r', GRIP, (2.7, 3.25, AS_A_BAR['r']), (5.2, 5.6, GRIP))
def cheers_with_it(c, seconds=3.2):
    """He leaps, the rifle upright over his head, and thrusts it up twice more."""
    m = cheer(c, seconds); u = curve([(0, 0), (.28, .05), (.52, 1), (.95, 1.), (1.16, .5), (1.4, .75), (1.62, .35), (1.8, 1), (2.05, .35), (2.24, 1), (2.5, .85), (3.2, 0)], m.t)[:, 0]; (x, y, _), *way = OVERHEAD
    m.key('elbow_r', (0, None), (seconds, None)); return m.hold('weapon', SHOULDERED, (.08, .46, Hold('chest', rows(x, y, 1.9 + 3.4 * u), *way), (.5, -.3, 0)), (2.5, 3.1, SHOULDERED, (.5, -.3, 0)))
def from_the_hip(c, seconds=3.2):
    """He cannot stand still while he looks for the next one: he goes up and down in his knees, and the barrel goes from one to the other."""
    m = aim(c, seconds); w = 2 * np.pi * m.t / seconds; m.add('hips.place', rows(0, .10 * np.sin(w), -.11 * (1 - np.cos(4 * w)))).add('back.turn', rows(7 * np.sin(w), 0, 0)).add('look.turn', rows(5 * np.sin(2 * w), 2 * (1 - np.cos(2 * w)), 0)); return m
def sprays(c, seconds=.7):
    """Nobody has told him to hold it down: with every shot it jumps up and to the side, and him it throws back."""
    m = shot(c, seconds, .6, 38, 12, 18, -8, .55, .28, .05, .38); k = snap(m.t, 0, .034, .02, .14); a = snap(m.t, 0, .06, .05, .38); return m.hold('weapon', moved(CARRY[c]['sight'], rows(-.45 * k - .15 * a, 0, .22 * k), turn(5 * a, -18 * k - 12 * a, 0)))
def hit_at_the_hip(c): m = flinch(aim(c, FLINCH, False), CARRY[c]['sight']); k = snap(m.t, 0, .034, .03, .2); return m.hold('weapon', moved(CARRY[c]['sight'], rows(-.45 * k, 0, -.20 * k), turn(-5 * k, 9 * k, 0)))
AHEAD = V(6.0 - 2.3, 0, .05)          # from the end of a pistol to that of a rifle, in the space of both
def rifle_on_other(make):
    """The rifle lies on `other`, and what he has before he is armed on `weapon`, where nobody sees it now. Yet the flash hangs there (docs/men.md, "Another way to carry"): so `weapon` stands as far ahead as the rifle is longer, and stays in his hand when the rifle falls out of it."""
    def made(c):
        m = make(c); hasattr(m, 'W') or m.solve(); W = m.W; P, R = (x.copy() for x in W['weapon']); W['other'] = P, R; q, Q = P + mul(R, AHEAD), R.copy(); n = int(np.ceil(m.about.get('gone', np.inf) * RATE)) if 'gone' in m.about else m.n
        if n < m.n: i = max(n - 1, 0); p, H = W['hand_r']; q[i:] = p[i:] + mul(H[i:], back(H[i]) @ (q[i] - p[i])); Q[i:] = H[i:] @ back(H[i]) @ Q[i]
        W['weapon'] = q, Q; p, C = W['chest']; W['bag'] = p + mul(C, ON_HIS_BACK[0]), C @ ON_HIS_BACK[1]
        for b, size in (('weapon', 0.), ('load', 0.), ('other', 1.)): m.set(b + '.size', size)
        return rides(m).place_bones()
    return made

# ---------------------------------------------------------------- a thing in the left hand, as some of them have brought one along from home (mob_finds.py): a broom, a pan, a placard. It hangs on the bone `bag`, since nobody here has a bag: x is ahead, z up along its handle, and that is at 0 in his fist
ALONG = [(x, y, z) for x in (-.25, .25) for y in (-1.6, 1.6) for z in (-3.6, 5.)]          # as large is the largest of them
HORN = [(x, y, z) for x in (-.9, .9) for y in (-1.3, 1.3) for z in (-.6, 2.)]
ON_HIS_BACK = V(-1.55, .55, .1), turn(0, 0, 20)          # in the space of his chest, once he has a rifle
def in_his_left(m): p, R = m.W['hand_l']; return p + mul(R, SKELETON.way('hand_l', 'other')), R @ SKELETON.turn['other']
def upright(m, P, lean=.22):
    """How he holds it: up, a little ahead, and its upper end comes after his hand. The higher he holds it the more it leans back, as a wrist will have it."""
    C, arm = m.W['chest'][1], (P - m.W['arm_l'][0]) * V(1, 1, 0); q = mul(back(C), P - m.W['chest'][0])[:, 2]; lean = (lean - .75 * soft((q - 1.8) / 2.6))[:, None]; ahead = unit(unit(C[:, :, 0] * V(1, 1, 0)) + 2. * arm / np.maximum(np.linalg.norm(arm, axis=1, keepdims=True), 1.))
    z = unit(V(0, 0, 1) + lean * ahead + .16 * (spring(P, 2.4, .4, m.loop) - P) * V(1, 1, .3)); return unit(ahead - z * (ahead * z).sum(-1, keepdims=True)), z
def brought(make, high=None):
    """The same with a thing in his fist, which he holds up. high(m): where his fist is, in the space of his chest; without it where it is with nothing in it, but never so high that his arm is straight."""
    def made(c):
        m = make(c); hasattr(m, 'W') or m.solve(); p, C = m.W['chest']; q = high(m) if high else mul(back(C), in_his_left(m)[0] - p); over = np.maximum(q[:, 2] - 1.8, 0); P = p + mul(C, q + rows(.5 * over, .75 * soft((.6 - q[:, 2]) / 1.2), -.6 * over))          # low down it is off his thigh
        x, z = upright(m, P); low = np.maximum(3.7 * z[:, 2] + .1 - P[:, 2], 0); P = P + np.maximum(low, smooth(low, .06, m.loop))[:, None] * V(0, 0, 1); m.hold('hand_l', Hold('ground', P, x, z)).set('fist_l', .95).set('index_l', .92).set('elbow_l', (-.3, 1, -.5)).solve(); m.W['bag'] = in_his_left(m); return m
    return made
def speaks(make):
    """The same with a loudhailer before his mouth, which he holds by its grip."""
    def made(c): m = make(c); m.hold('hand_l', Hold('head', (2.15, .05, -.50), (.45, -.62, .64), (-.35, .52, .77))).set('fist_l', .95).set('index_l', .8).set('elbow_l', (-.1, 1, -.6)).solve(); m.W['bag'] = in_his_left(m); return m
    return made
def falls_from_him(make, at=.1, box=ALONG):
    """Who is shot lets go of it, and it lies beside his left hand. at: when; 0: it comes down out of the air."""
    def made(c):
        m = make(c); hasattr(m, 'W') or m.solve(); P = in_his_left(m)[0]; x, z = upright(m, P); R = np.stack([x, np.cross(z, x), z], -1); hand, hips = m.W['hand_l'][0][-1] * V(1, 1, 0), m.W['hips'][0][-1] * V(1, 1, 0); out = unit(hand - hips); z = np.cross(V(0, 0, 1), out); end = np.stack([V(0, 0, 1), np.cross(z, V(0, 0, 1)), z], -1)
        if not at: P, R = whirling(m)
        m.about['beside_him'] = ('bag',)
        m.W['bag'] = falls(m.t, at, P, R, box, end, (0, 0, 0 if at else -14), (.1, 1.1), keeps=.1, to=(hand + 1.8 * out)[:2], springs=.12); return m.place_bones()
    return made
def swung(make):
    """Who throws with the other hand has no thought for it: it stays up in his fist and leans away from him, wherever his arm goes."""
    def made(c):
        m = make(c); m.set('fist_l', .95).set('index_l', .92).solve(); P = in_his_left(m)[0]; C = m.W['chest'][1]; out = unit(C[:, :, 1] * V(1, 1, 0)); z = unit(V(0, 0, 1) + .75 * out); x = unit(np.cross(out, V(0, 0, 1))); low = np.maximum(3.7 * z[:, 2] + .1 - P[:, 2], 0)
        m.W['bag'] = P + smooth(low, .06)[:, None] * V(0, 0, 1), np.stack([x, np.cross(z, x), z], -1); return m
    return made
IN_THE_AIR = V(1.5, 7.4, 7.4)          # so far out on that side as the weapon is on the other
def whirling(m, p=0.):
    h = tumbling(p * np.ones(m.n), 1, IN_THE_AIR, 40).world({}, m.n); return h[0], np.stack([h[1][:, :, 2], -h[1][:, :, 1], h[1][:, :, 0]], -1)
def thrown_up(make):
    """An explosion tears it out of his hand, and it flies beside him."""
    def made(c):
        m = make(c); hasattr(m, 'W') or m.solve(); q = m.t / m.seconds
        if m.loop: m.W['bag'] = whirling(m, q)
        else: P, _ = in_his_left(m); x, z = upright(m, P); a, A = whirling(m); w = soft(q); m.W['bag'] = P + (a - P) * w[:, None], part_way(np.stack([x, np.cross(z, x), z], -1), A, w)
        return m.place_bones()
    return made
def with_things(way, hurts):
    """way: {name: movement} of a mob that has nothing in its left hand, as the programs above make them, hurts: how they fall. All of it for who holds something up, and for who has a loudhailer."""
    w = lambda m: 2 * np.pi * m.t / m.seconds; high = dict(walk=lambda m: rows(1.5 + .25 * np.cos(w(m)), 2.9, 1.5 + .4 * np.cos(2 * w(m) - .8)), run=lambda m: rows(1.5 + .25 * np.sin(w(m)), 2.9, 3.3 + .4 * np.cos(2 * w(m) - 1)), aim=lambda m: rows(.6, 3.2, 1.2 + 0 * m.t), fire=lambda m: rows(.6, 3.2, 1.2 + 0 * m.t), hurt_aim=lambda m: rows(.6, 3.2, 1.2 + 0 * m.t))
    held = {n: swung(f) if n in ('ready', 'strike') else brought(f, high.get(n)) for n, f in way.items()}; falls_ = lambda box: {n: falls_from_him(f, .1, box) if n.startswith('die_') else falls_from_him(f, 0, box) if n == 'crash' else thrown_up(f) for n, f in hurts.items()}; return held, held | {n: speaks(way[n]) for n in ('stand', 'stand_2', 'stand_3', 'walk')}, falls_(ALONG), falls_(HORN)
def brought_in(all_, falls_of_his):
    """The ways to carry. all_: what every man does in moves.py."""
    same = dict(hurt=hurt); stands = dict(stand=brandishes, stand_2=raises_his_fist, stand_3=comes_on, cheer=cheer, walk=stalks, run=charges); dies = {n: drops(f, out=1.3 if n == 'die_spin' else None) if n.startswith('die_') else f for n, f in falls_of_his.items()}
    armed = dict(stand=waves_it, stand_2=shouts, stand_3=holds_it_up, cheer=cheers_with_it, walk=stalks, run=charges, hurt=hurt, aim=from_the_hip, fire=sprays, hurt_aim=hit_at_the_hip) | dies
    shoots = dict(aim=aim, fire=fires, hurt_aim=lambda c: flinch(aim(c, FLINCH, False), CARRY[c]['sight'])); throws = dict(ready=winds_up, strike=hurls); fist = lambda fs: {n: in_his_fist(f) for n, f in fs.items()}; same |= stands
    held, loud, lost, lost_horn = with_things(same | shoots | throws, dies); only = lambda fs, *names: {n: fs[n] for n in names}; placed = lambda fs: {n: (lambda c, f=f: f(c).place_bones()) for n, f in fs.items()}; like = lambda c, fs: {n: (lambda _, f=f: f(c)) for n, f in fs.items()}
    return {'angry_rifle': {n: rifle_on_other(f) for n, f in armed.items()}, 'angry': fist(same) | shoots | dict(reload=quick_clip) | dies, 'angry_throw': fist(same | throws) | dies,
            'angry_aloft': like('angry', fist(only(held, *same)) | placed(only(held, *shoots)) | lost), 'angry_throw_aloft': like('angry_throw', fist(only(held, *same, *throws)) | lost), 'angry_loud': like('angry', fist(only(loud, *same)) | placed(only(loud, *shoots)) | lost_horn)}
