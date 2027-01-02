# moves_lotus.py: what China's heroine does in a way of her own. She carries a case as the hacker does and is no copy of him. moves.py brings it in with one line behind SETS: SETS['lotus'] = __import__('moves_lotus').hers(ALL)
#   stand, look_about, helmet: ready to run, feet wide apart, knees bent, and her left hand goes to the headset. walk, run: the case hangs from a long arm, clear of her leg, and swings a moment later than she does.
#   die_back, die_front, die_spin: nobody throws her about. She reels with her hand on the wound and sinks to her knees; or crawls after her case; or pushes herself away from who has shot. die_at_work: shot at the keys, she falls over the open case.
#   unpack, busy, pack: on one knee; she lays the case down by its handle; both hands at the locks, the lid comes up in her left hand, and with the right one she takes a flat aerial on a mast out of the case and sets it up beside her (`other`).
from moves import *

FEET = ((1.35, 1.25, 12), (-1.3, -1.3, -34))
READY = {**CARRY['case']['base'], 'hips.place': (-.1, -.05, 6.72), 'hips.turn': (-15, 12, 2), 'back.turn': (7, 11, -3), 'look.turn': (8, 0, 0), 'knee_l.out': 6, 'knee_r.out': 10, 'elbow_l': (-.6, .8, -.2), 'fist_l': .45, 'index_l': .35, 'fist_r': 1.1, 'index_r': 1.1}
LONG = 5.12                                                                                               # from her shoulder to the handle, the arm nearly straight
def hangs(S, ahead, out, yaw=0., tip=0.):
    """The case on a long arm: S: her shoulder; degrees that it swings ahead and away from the leg; where its front end points."""
    a, o, y, t = (np.radians(np.asarray(q, float)) for q in (ahead, out, yaw, tip)); return S + LONG * rows(np.sin(a), -np.sin(o) * np.cos(a), -np.cos(o) * np.cos(a)), rows(np.cos(y) * np.cos(t), np.sin(y) * np.cos(t), np.sin(t))
def beside_her(base, feet, *way):
    m = Move(1 / RATE, base=base).feet((feet[0],), (feet[1],)).solve(); p, x = hangs(m.W['arm_r'][0][:1], *way); return seen_from(base, feet, 'chest', p[0], x)
HERS = {**CARRY['case'], 'base': READY, 'feet': FEET, 'aim': READY, 'aim_feet': FEET, 'left': Loose('chest', (1.35, 2.95, -1.75)), 'weapon': beside_her(READY, FEET, -9, 17, -6), 'sprint': dict(seconds=.6667, stride=15.4, lean=44, bob=.5, wide=.62, high=7.42, back=dict(yaw=24, pitch=31, roll=6)), 'gait': dict(seconds=.9667, stride=10.6, lean=17, high=7.3, wide=.7)}
def as_hers(f):
    """What all men do with a case, from her own stance."""
    keep = CARRY['case']; CARRY['case'] = HERS
    try: m = f('case'); return m if hasattr(m, 'W') else m.solve()
    finally: CARRY['case'] = keep
def by_its_weight(m, ahead, out, yaw=0., tip=0.):
    """The case hangs from her shoulder, wherever that goes."""
    S = m.hold('weapon', HERS['weapon']).hold('hand_r', CASE_GRIP).solve().W['arm_r'][0]; p, x = hangs(S, ahead, out, yaw, tip); return m.hold('weapon', Hold('ground', p, x))
def strides(f, way):
    """She goes, and the case hangs from her shoulder by its own weight: it answers a tenth of a second late, stays level, and she leans a little against it."""
    def made(c):
        m = going(f, 'case', way); w = 2 * np.pi * m.t / m.seconds; running_ = way == 'run'; m.add('back.turn', V(0, 0, -3.5)).add('hips.turn', V(0, 0, -1)); n = m.solve().W['arm_r'][0]; S = spring(n, 4.5, .8, True); S = S * V(.6, .45, .6) + n * V(.4, .55, .4); late = w - (.95 if running_ else .6)
        p, x = hangs(S, (-3 + 11 * np.cos(late)) if running_ else -2 + 9 * np.cos(late), 20 + 2.5 * np.cos(2 * late) if running_ else 17, 4 + 5 * np.cos(late - .8), 5 * np.sin(late) + (2 * np.cos(2 * late) if running_ else 0)); m.hold('weapon', Hold('ground', p, x)).hold('hand_r', CASE_GRIP)
        return m.hold('hand_l', reaching(w) if running_ else swinging(w, 1, way, .85, .3)).solve()
    return made

def reaching(w):
    """Her free arm in the run: it reaches far ahead and out to the side, against the weight on her right, and flies up behind her."""
    a = .5 - .5 * np.cos(w - .15); return Loose('chest', rows(-2.0 + 6.0 * a, 3.0 - .6 * a, -1.5 + 2.9 * a ** 2 + 1.5 * (1 - a) ** 2))

# ---------------------------------------------------------------- while she waits
def breaths(t, seconds, pace=1.9):
    """How deep she has sunk in each breath: nothing at its beginning and end, soon down and slowly up, and no two alike."""
    n = max(1, round(seconds / pace)); x = t / seconds * n; k = np.minimum(x.astype(int), n - 1); return V(1., .70, .92, .62, .84)[k % 5] * (.5 - .5 * np.cos(2 * np.pi * (x - k) ** .85))
def ready(seconds):
    """Ready to run, and out of breath: with each breath she sinks into her knees and comes up again, head, shoulders and the free hand go with it, and the case swings a moment later. Every movement of her waiting begins and ends so."""
    m = begin(seconds, 'case', True).feet((FEET[0],), (FEET[1],)); t = m.t; b = breaths(t, m.seconds); late = lambda by: np.interp((t - by) % m.seconds, t, b); q = lambda seed, pace=.2: (lambda y: y - y[0])(wander(t, seed, pace, m.seconds)); m.about['late'] = late
    m.add('hips.place', rows(.10 * b + .05 * q(1), .14 * q(2), -.26 * b)).add('hips.turn', rows(.8 * q(3), 2.2 * b, 1.1 * q(2))).add('back.turn', rows(1.2 * q(6), 5.5 * late(.06), .6 * q(7))).add('look.turn', rows(3 * q(4, .3), 3.5 * late(.12), 1.2 * q(5, .3))).add('shoulder_l', -4 * late(.08), 0).add('shoulder_r', -3 * late(.08), 0); m.about['left'] = moved(HERS['left'], rows(.30 * late(.16), .1 * late(.1), -.12 * late(.16))); return m.hold('hand_l', m.about['left'])
def hangs_ready(m, yaw=0., out=0.):
    """The case beside her, while she waits."""
    late = m.about['late']; return by_its_weight(m, -9 + 7.5 * late(.22), 17 + 1.5 * late(.3) + out, -6 + 3 * late(.34) + yaw).solve()
def scout(c, seconds=6.5):
    """She ducks, looks far to the left and then over the case to the right, her weight from one leg to the other, and comes up to see further."""
    m = ready(seconds); o = (0, 0, 0); r = lambda *k: row(m, *k); left = m.about['left']
    m.add('look.turn', r((0, o), (.25, o), (.75, (58, 4, -4)), (1.9, (64, 2, -4)), (2.5, (-44, 2, 3)), (3.7, (-60, 4, 4)), (4.5, (6, -6, 0)), (5.5, (-4, -4, 0)), (6.5, o))).add('back.turn', r((0, o), (.3, o), (.95, (13, 5, -3)), (2.0, (14, 5, -3)), (2.75, (-12, 6, 4)), (3.8, (-15, 6, 4)), (4.7, (0, -7, 0)), (5.6, (0, -6, 0)), (6.5, o)))
    m.add('hips.place', r((0, o), (.3, o), (1.0, (.35, .42, -.5)), (2.1, (.35, .45, -.52)), (2.9, (-.4, -.3, -.42)), (3.8, (-.42, -.34, -.42)), (4.7, (.1, 0, .38)), (5.6, (.1, 0, .36)), (6.5, o))).add('hips.turn', r((0, o), (.4, o), (1.1, (7, 3, -3)), (2.1, (7, 3, -3)), (3.0, (-7, 2, 3)), (3.9, (-7, 2, 3)), (4.8, (0, -5, 0)), (5.6, (0, -5, 0)), (6.5, o)))
    m.hold('hand_l', left, (.3, 1.0, Loose('chest', (2.2, 2.7, -1.2))), (2.2, 2.9, Loose('chest', (1.9, 2.3, -.9))), (4.1, 4.8, Loose('chest', (.9, 3.0, -2.1))), (5.5, 6.3, left)); way = m.of('hips.turn')[:, 0] + m.of('back.turn')[:, 0] - READY['hips.turn'][0] - READY['back.turn'][0]; return hangs_ready(m, np.where(way > 0, .15, .8) * way, r((0, 0), (.3, 0), (1.0, 11), (2.0, 11), (2.8, 10), (3.9, 10), (4.7, 0), (6.5, 0))[:, 0])          # further out as long as she ducks: her knee is there
CUP = Hold('head', (-.02, 1.16, .42), (-.80, .15, .58), (-.55, .30, -.78))                                 # her palm on the left cup of the headset, two fingers up
def listening(m, t, at, until, left):
    """Her left hand goes to the headset and presses it on, and her head bends to that side."""
    a, b = at, until; near = Loose('chest', (2.0, 2.9, .6)); push = .05 * np.sin(2 * np.pi * 1.7 * t) * soft((t - a - .2) / .2) * soft((b - t) / .2); m.hold('hand_l', left, (a - .75, a - .3, near, (.3, .3, 0)), (a - .32, a, moved(CUP, rows(0 * push, push, 0 * push))), (b, b + .35, near), (b + .3, b + .85, left, (.3, .3, 0)))
    for n, v in (('fist_l', .3), ('index_l', .12)): u = soft((t - a + .5) / .4) * soft((b + .5 - t) / .4); m.ch[n] = m.of(n) * (1 - u) + v * u
    u = soft((t - a + .8) / .4) * soft((b + .7 - t) / .4); m.ch['elbow_l'] = m.of('elbow_l') * (1 - u[:, None]) + V(.15, .7, -.8) * u[:, None]; m.set('elbow_l.own', .45 * u); return soft((t - a + .45) / .5) * soft((b + .5 - t) / .5)
def radio(c, seconds=4.6):
    """Somebody speaks to her: she ducks, two fingers on the cup of the headset, answers in a few words and nods."""
    m = ready(seconds); k = listening(m, m.t, 1.0, 3.2, m.about['left']); nod = k * (knock(m.t, 2.55, 1.5, .25) + .5 * knock(m.t, 1.5, 1.2, .3)); turn_ = row(m, (0, 0), (1.2, 1), (2.1, 1), (2.7, -.5), (3.6, -.3), (4.6, 0))[:, 0]
    return hangs_ready(m.add('look.turn', rows(-22 * k + 7 * k * turn_, 6 * k + 8 * nod, -5 * k)).add('back.turn', rows(-3 * k, 5 * k, 3 * k)).add('hips.place', rows(.1 * k, .18 * k, -.45 * k)))

# ---------------------------------------------------------------- at work
WORK = {**READY, 'hips.place': (-.9, -.15, 2.95), 'hips.turn': (2, 14, 0), 'back.turn': (-2, 36, 0), 'look.turn': (0, 24, 0), 'fist_l': .45, 'fist_r': .45, 'index_l': .35, 'index_r': .35, 'elbow_l': (-.3, 1, .1), 'elbow_r': (-.5, -.8, .2), 'knee_l.out': 26, 'knee_r.out': 12}
WORK_FEET = ((.75, 2.15, 24), (-2.0, -1.0, -16)); HEEL = 70                                                # the left foot stands beside the case, on the right knee she kneels
HINGE, WIDE = V(5.25, 0, .47), 2.43                                                                       # of the case as it lies on the ground; from the hinge to the lid's edge
LAID = Hold('ground', (4.02, -2.15, .66), (0, 0, -1), (0, 1, 0))                                           # the aerial in the case, on its face, the mast along it
SPOT = Hold('ground', (1.55, -3.95, 0), (.985, -.17, 0)); MAST = Hold('other', (0, 0, 1.75), (0, -1, 0), (0, 0, 1))          # and where it stands; her right hand round its mast, the thumb up
def lowered(lean):
    """The case before her: by so many degrees it leans towards her from where it stands on its lower edge (90: it lies flat as ON_GROUND has it)."""
    a = np.radians(lean); return Hold('ground', rows(5.71 - 3.36 * np.sin(a) + .46 * np.cos(a), 0, .01 + 3.36 * np.cos(a) + .46 * np.sin(a)), (0, -1, 0), rows(-np.sin(a), 0 * a, np.cos(a)))
ON_THE_LID = Hold('weapon', (-1.75, .86, -1.05), (.05, -.2, -1), (1, .1, 0))                                # her left hand flat on the lid, its fingers away from the handle
def set_up(c, seconds=4.):
    """Down on one knee; the case goes round before her, comes down on its lower edge, and she lays it flat by its handle, the other hand on its lid. Both thumbs on the locks, they spring open; her left hand lifts the lid by its edge, the right one takes the aerial out, swings it up and sets it into the ground beside her. Then both are at the keys."""
    m = begin(seconds, 'case'); f = seconds / 4.; t = m.t / f; k = lambda n, *q: m.key(n, *[(a * f, b) for a, b in q]); s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; W = WORK; g = lambda *a: Loose('ground', a)
    k('hips.place', (0, None), (.3, (.1, .1, 5.9)), (.66, (.25, 0, 4.1)), (.9, (-.1, 0, 3.4)), (1.15, (-.5, 0, 3.2)), (1.5, (-.45, -.05, 3.2)), (2.2, (.05, 0, 3.35)), (2.5, (.05, -.15, 3.3)), (2.85, (-.55, -.55, 3.1)), (3.4, W['hips.place']), (4, W['hips.place'])); k('hips.turn', (0, None), (.4, (-10, 20, 3)), (.7, (-5, 32, 2)), (1.1, (-2, 29, 2)), (1.5, (0, 26, 0)), (2.3, (-4, 24, 0)), (2.85, (-16, 16, 5)), (3.5, W['hips.turn']))
    k('back.turn', (0, None), (.4, (-12, 26, 4)), (.7, (-8, 40, 4)), (1.12, (-3, 48, 2)), (1.5, (0, 44, 0)), (2.25, (-8, 44, 0)), (2.55, (-10, 38, 3)), (2.9, (-24, 22, 8)), (3.5, W['back.turn'])); k('look.turn', (0, None), (.5, (-12, 22, 0)), (1.2, (-3, 36, 0)), (2.1, (2, 30, 0)), (2.45, (-10, 32, 0)), (2.85, (-46, 12, 4)), (3.1, (-44, 2, 4)), (3.6, W['look.turn']))
    (lx, ly, la), (rx, ry, ra) = FEET; a, b = WORK_FEET; m.feet(((lx, ly, la), (.42 * f, .85 * f, *a, .3)), ((rx, ry, ra), (.08 * f, .5 * f, *b, .3)), dict(l=[(0, 0)], r=[(0, 0), (.1 * f, 0), (.7 * f, 54), (1.1 * f, HEEL), (4 * f, HEEL)]))
    o = curve([(0, 0), (1.72, 0), (1.77, .05), (1.9, .07), (2.45, .93), (2.62, 1), (4, 1)], t)[:, 0]; A = np.radians(108 * o); edge = HINGE + rows(-WIDE * np.cos(A) + .30 * np.sin(A), 0, WIDE * np.sin(A) + .30 * np.cos(A))          # where the edge of the lid is in each picture, and her hand with it
    press = .10 * (soft((t - 1.64) / .06) - soft((t - 1.74) / .08)); lock = lambda e: Hold('ground', rows(2.95, 1.5 * e, 1.36 - press), (.97, .05 * e, -.25), (.1, -e, .15)); lift = Hold('ground', edge + rows(.06, 1.15 + 0 * t, .10), (.96, -.12, -.25), (-.05, -.97, .2))
    lean = curve([(0, 24), (.66, 24), (.74, 30), (1.0, 66), (1.14, 90), (1.19, 87.5), (1.25, 90), (4, 90)], t)[:, 0]; m.hold('weapon', HERS['weapon'], *s_((.08, .46, Hold('ground', (4.5, -3.5, 4.5), (.80, -.6, 0)), (1.1, -1.5, .5)), (.40, .70, lowered(lean), (.3, -.3, .2)))).hold('load', lid(o))
    m.hold('other', LAID, *s_((2.34, 2.62, Hold('ground', (2.9, -3.1, 1.7), (.62, -.1, -.78), (.35, .62, .7))), (2.58, 2.86, SPOT))).set('other.size', (t >= 1.93) * 1.)
    m.hold('hand_r', CASE_GRIP, *s_((.6, 1.12, Hold('weapon', (0, 0, 0), (.1, -.5, -.85), (1, 0, .1))), (1.25, 1.56, lock(-1), (0, 0, 1.)), (1.82, 2.1, g(2.6, -1.3, 2.3)), (2.08, 2.34, MAST), (3.0, 3.18, g(1.5, -3.1, 2.9)), (3.14, 3.55, keys(m.t, -1), (0, 0, .4)))); m.hold('hand_l', HERS['left'], *s_((.3, .62, g(4.4, 2.4, 4.6)), (.62, .84, ON_THE_LID), (1.26, 1.52, lock(1), (0, 0, .25)), (1.77, 1.9, lift), (2.62, 2.85, g(4.3, 1.7, 3.2)), (2.82, 3.3, keys(m.t, 1))))
    k('fist_l', (0, None), (1.2, .3), (1.5, .35), (1.8, .35), (1.95, .6), (2.6, .6), (2.8, .35), (3.4, W['fist_l'])); k('index_l', (0, None), (1.2, .25), (1.95, .5), (2.6, .5), (2.8, .3), (3.4, W['index_l'])); k('fist_r', (0, None), (1.2, None), (1.34, .3), (1.5, .35), (1.95, .25), (2.14, .3), (2.34, .9), (2.95, .9), (3.12, .3), (3.5, W['fist_r'])); k('index_r', (0, None), (1.2, None), (1.34, .25), (1.5, .3), (2.14, .25), (2.34, .85), (2.95, .85), (3.12, .25), (3.5, W['index_r']))
    for n in ('elbow_l', 'elbow_r', 'knee_l.out', 'knee_r.out'): k(n, (0, None), (1.1, W[n]))
    return m.solve()
def at_work(c, seconds=4.8):
    """Her hands run over the keys; now and then she looks up at the aerial, which searches to and fro, and listens, her left hand at the headset, while the right one types on."""
    m = Move(seconds, True, WORK, HERS['lie'], carry='case').feet((WORK_FEET[0],), (WORK_FEET[1],), dict(l=[(0, 0)], r=[(0, HEEL)])); breathe(m, .8, sway=.4); t = m.t; w = 2 * np.pi * t / seconds; m.hold('weapon', ON_GROUND).hold('load', lid(np.ones(m.n))).hold('hand_r', keys(t, -1)); k = listening(m, t, 2.45, 3.85, keys(t, 1))
    m.add('look.turn', rows(-26 * k * soft((t - 2.7) / .4), -16 * k, -7 * k)).add('back.turn', rows(-4 * k, -9 * k, -2 * k)).add('hips.place', rows(.45 * k, 0 * k, .1 * k)); return m.hold('other', moved(SPOT, turn_=turn(11 * np.sin(w) + 4 * np.sin(2 * w + 1), 0, 0))).set('other.size', 1.).solve()
# ---------------------------------------------------------------- how she dies: nobody throws her about, she struggles
WOUND = Hold('chest', (.80, .10, .35), (-.12, -.97, -.1), (.15, -.1, 1))                                    # her left palm on it, the fingers to her right
def struggle(seconds, hips, turned_, bend, neck, left, right, feet, rolls, limp, knees=()):
    """A death out of rows of keys: hips, trunk, head, where her feet go, and `limp`: for each leg from when on it carries her no more, and where it goes then. left, right: the ways of her hands."""
    m = hands_open(begin(seconds, 'case', base={'fist_r': 1.1, 'index_r': 1.1})); k = m.key; (l, la), (r, ra) = (((x, y, a), a) for x, y, a in FEET); k('hips.place', (0, None), *hips); k('hips.turn', (0, None), *turned_); k('back.turn', (0, None), *bend); k('look.own', (0, 1), (.05, .6), (.16, 0)); k('neck.turn', (0, (0, 0, 0)), *neck)
    m.feet((l, *feet[0]), (r, *feet[1]), dict(l=rolls[0], r=rolls[1]))
    for h, (at, *way) in zip('lr', limp): slack(m, h, at, *way)
    for h, way in zip('lr', knees): k(f'knee_{h}.out', (0, None), *way)
    return m.hold('weapon', HERS['weapon']).hold('hand_l', HERS['left'], *left).hold('hand_r', CASE_GRIP, *right)
L = lambda *a: Loose('chest', a)
G = lambda *a: Loose('ground', a)
HER_BACK = [('hips', (-.15, .36, -.2), .98), ('hips', (-.15, -.36, -.2), .98), ('spine', (-.1, 0, .5), 1.0), ('chest', (-.1, .50, 1.1), .95), ('chest', (-.1, -.50, 1.1), .95), ('head', (-.1, 0, .95), 1.0), ('shoulder_l', (0, 1.2, -.1), .42), ('shoulder_r', (0, -1.2, -.1), .42), ('arm_l', (0, 1.3, 0), .42), ('arm_r', (0, -1.3, 0), .42)]          # where she touches the ground when she lies: slighter than the men, which counts on her side
def lies(m, *lost):
    """To the end of a death: what she lets go of, and that she lies on the ground and neither in it nor above it."""
    import rig; keep = rig.TRUNK; rig.TRUNK = HER_BACK
    try: return let_go(m, *lost[0], **lost[1]) if lost else m.settle()
    finally: rig.TRUNK = keep
def die_at_the_wound(c):
    """Shot from ahead: it knocks her back, the case flies out of her hand, and she reels after her own feet, doubled up, her left hand on the wound and the right one out for a hold. She nearly stands again; then her knees give way. On her knees she lifts her face once more, sinks back on her heels, goes over on her side, draws up her legs, and the breath goes out of her."""
    m = struggle(4.2, ((.05, (-.6, -.1, 6.75)), (.2, (-1.8, -.2, 6.4)), (.42, (-2.9, .35, 6.05)), (.64, (-3.3, .55, 6.3)), (.92, (-3.0, -.35, 6.2)), (1.2, (-2.5, -.45, 6.55)), (1.46, (-2.0, -.2, 6.2)), (1.74, (-.75, -.1, 4.15)), (1.86, (-.8, -.1, 4.38)), (2.1, (-1.0, -.1, 4.15)), (2.5, (-1.7, -.15, 3.2)), (2.72, (-1.8, -.35, 3.05)), (2.98, (-1.65, -1.2, 2.5)), (3.2, (-1.4, -2.1, 1.3)), (3.3, (-1.4, -2.2, 1.55)), (3.46, (-1.4, -2.25, 1.2)), (4.2, (-1.4, -2.25, 1.2))),
        ((.05, (-20, -10, 0)), (.2, (-28, -20, -6)), (.42, (-4, 14, 8)), (.64, (8, 20, 7)), (.92, (-12, 10, -8)), (1.2, (-6, 0, 2)), (1.46, (-2, 10, 1)), (1.74, (0, 4, 0)), (1.86, (0, 9, 0)), (2.5, (4, -2, 2)), (2.72, (6, -2, 9)), (2.98, (10, 4, 48)), (3.2, (14, 8, 84)), (3.3, (14, 8, 73)), (3.46, (14, 8, 78)), (4.2, (14, 8, 79))),
        ((.05, (2, -24, 4)), (.18, (-8, -32, 6)), (.4, (8, 36, 8)), (.64, (12, 30, 4)), (.92, (-10, 26, -8)), (1.2, (-4, 6, 4)), (1.46, (0, 20, 0)), (1.76, (0, 40, 2)), (1.95, (2, 30, 0)), (2.3, (5, 0, -2)), (2.5, (5, -4, -2)), (2.75, (4, 8, 5)), (3.0, (8, 16, 14)), (3.2, (8, 22, -4)), (3.5, (6, 34, 2)), (3.8, (5, 30, 2)), (4.2, (5, 34, 2))),
        ((.05, (0, 26, 0)), (.18, (-4, -24, 6)), (.42, (4, 24, 0)), (.7, (6, 30, 0)), (1.2, (-8, 4, -4)), (1.5, (0, 20, 0)), (1.76, (0, 36, 0)), (2.1, (2, 10, 0)), (2.42, (8, -26, 0)), (2.66, (8, -20, 6)), (2.98, (0, 6, -24)), (3.2, (0, 6, 26)), (3.32, (0, 0, 20)), (3.5, (-4, 10, 34)), (3.85, (-6, 4, 32)), (4.2, (-10, 14, 38))),
        ((.05, .22, L(2.5, 2.4, .7)), (.24, .42, WOUND), (3.86, 4.14, G(1.7, -3.3, .5))),
        ((.09, .26, L(1.3, -3.8, 2.6)), (.3, .56, L(2.3, -3.3, -.4)), (.66, .95, L(.4, -4.3, 1.7)), (1.05, 1.4, L(1.7, -2.9, -1.9)), (1.6, 1.8, L(2.5, -2.5, -1.3)), (2.0, 2.4, L(1.7, -2.3, -2.5)), (2.74, 3.05, G(.3, -7.6, .5)), (3.05, 3.24, G(.5, -10.3, .5))),
        (((.36, .64, -3.3, 1.35, 14, .7), (.98, 1.24, -3.9, .95, 0, .25)), ((.05, .28, -3.9, -1.7, -40, .8), (.70, .96, -4.2, -1.0, -4, .5))), (((0, 0), (1.42, 4), (1.74, 64), (4.2, 66)), ((0, 0), (1.44, 6), (1.70, 62), (4.2, 66))),
        ((2.9, (3.14, (-2.9, .9, 1.9)), (3.3, (-2.6, .9, 1.3)), (3.6, (-1.5, .7, 1.1)), (4.2, (-1.4, .7, 1.05))), (2.8, (3.1, (-3.2, -.7, .9)), (3.5, (-2.5, -.2, .7)), (4.2, (-2.5, -.2, .7)))), (((1.6, 2), (3.4, 0)), ((1.6, 2), (3.4, 4))))
    return lies(m, (.10, .4, 70), dict(throw=(12, -14, 8)))
def die_for_the_case(c):
    """Shot from behind: she is pushed ahead and runs two steps after herself, the case flies ahead of her and slides. She falls on her knees and on her hands, sinks on her breast, lifts her head, drags herself on and stretches out her arm for the case. Her hand closes round the handle, and her head goes down."""
    m = struggle(4.3, ((.05, (.5, -.1, 6.8)), (.16, (1.5, 0, 6.95)), (.36, (3.0, .1, 6.5)), (.6, (4.3, 0, 6.2)), (.8, (5.1, -.1, 5.4)), (.98, (5.7, 0, 4.1)), (1.08, (5.75, 0, 4.3)), (1.3, (6.1, 0, 3.8)), (1.44, (6.25, 0, 3.65)), (1.9, (6.15, .05, 3.65)), (2.14, (6.4, .1, 3.3)), (2.4, (7.5, .15, 1.2)), (2.5, (7.7, .15, 1.45)), (2.64, (7.8, .15, 1.1)), (2.8, (7.8, .15, 1.1)), (3.16, (8.5, .05, 1.15)), (4.3, (8.55, .05, 1.08))),
        ((.05, (-10, 6, 0)), (.16, (-6, 0, 2)), (.36, (-2, 20, 4)), (.6, (4, 28, -4)), (.8, (2, 22, 0)), (.98, (0, 12, 0)), (1.08, (0, 20, 0)), (1.3, (0, 62, 2)), (1.44, (0, 68, 0)), (1.9, (0, 66, 3)), (2.14, (2, 72, 5)), (2.4, (4, 90, 4)), (2.5, (4, 84, 6)), (2.64, (4, 89, 4)), (2.9, (0, 88, 8)), (3.16, (-6, 88, 2)), (4.3, (-6, 89, 3))),
        ((.05, (4, -18, -2)), (.16, (6, -30, -4)), (.36, (4, -6, 0)), (.6, (-4, 16, 4)), (.8, (0, 12, 0)), (1.0, (0, 30, 0)), (1.3, (0, 12, 0)), (1.44, (0, 20, 2)), (1.66, (0, 6, 2)), (1.9, (0, 16, -2)), (2.14, (0, 6, 4)), (2.42, (0, -12, 2)), (2.52, (0, 2, 0)), (2.64, (0, -4, 0)), (2.9, (6, -14, 4)), (3.2, (-12, -14, -2)), (3.6, (-14, -12, -2)), (3.9, (-10, 0, 2)), (4.3, (-10, 1, 2))),
        ((.05, (0, -22, 0)), (.16, (0, -30, 4)), (.36, (0, 6, 0)), (.8, (0, -6, 0)), (1.02, (0, 24, 0)), (1.3, (0, -14, 0)), (1.55, (0, 20, 0)), (1.96, (0, -30, 0)), (2.2, (0, -10, 0)), (2.42, (0, -30, 0)), (2.52, (0, -6, 0)), (2.9, (-4, -42, 0)), (3.5, (-6, -40, 0)), (3.86, (22, -4, 0)), (3.94, (24, -12, 0)), (4.1, (34, -2, 0)), (4.3, (36, -2, 0))),
        ((.04, .2, L(-.2, 3.5, 3.6)), (.24, .5, L(2.6, 2.8, 2.2)), (.6, .9, L(2.9, 1.9, .2)), (1.06, 1.36, G(9.9, 1.5, .5)), (2.06, 2.34, G(11.6, 2.5, .5)), (2.66, 2.84, G(12.2, 2.5, .5), (0, 0, .4))),
        ((.11, .26, L(1.5, -3.4, 2.8)), (.28, .52, L(2.8, -2.8, 1.4)), (.6, .9, L(2.8, -2.0, .2)), (1.06, 1.34, G(10.0, -1.5, .5)), (2.1, 2.36, G(12.4, -1.9, .5)), (2.68, 2.98, G(14.6, -1.9, .9), (0, 0, .4)), (3.06, 3.36, Hold('weapon', (0, 0, 0), (0, -.35, -1), (-1, 0, 0)), (0, 0, .3))),
        (((.06, .30, 2.5, 1.0, 4, .7),), ((.28, .56, 2.3, -1.05, -6, .8),)), (((0, 0), (.3, 0), (.66, 12), (.96, 64), (4.3, 66)), ((0, 0), (.06, 8), (.28, 44), (.42, 20), (.6, 0), (.78, 20), (.96, 62), (4.3, 66))),
        ((2.16, (2.42, (2.0, 1.2, 1.3)), (2.56, (1.7, 1.3, 1.0)), (2.7, (1.6, 1.4, .72)), (3.0, (2.2, 1.7, .8)), (3.2, (2.0, 1.6, .72))), (2.12, (2.4, (2.2, -1.1, 1.5)), (2.52, (1.9, -1.3, 1.2)), (2.66, (1.7, -1.4, .75)), (2.86, (3.3, -1.8, .85)), (3.16, (2.3, -1.7, .75)), (4.3, (2.3, -1.7, .72)))), (((2.5, 10), (3.0, 30), (3.4, 12)), ((2.5, 12), (2.9, 40), (3.4, 16))))
    k = m.key; k('fist_r', (0, None), (.1, None), (.26, .2), (1.3, .05), (3.1, .1), (3.4, .9), (4.3, .8)); k('index_r', (0, None), (.1, None), (.26, .15), (1.3, .05), (3.1, .1), (3.44, .85), (4.3, .75)); return lies(m, (.12, .3, -150), dict(throw=(11.5, 1., 7)))
AT_HER_SHOULDER = Hold('chest', (.62, -1.15, 1.35), (-.15, -.9, .42), (.35, .35, .9))                      # her left palm on the right shoulder
def die_looking_at_them(c):
    """Shot in the right shoulder: it tears her round to the right, the case flies off, she catches herself and lands on her seat. She sits there, the left hand on the shoulder, looks at who has shot, and pushes herself away from him with her heels, twice; then she has no more strength and lies down on her back, one knee still up, until it too sinks to the side."""
    m = struggle(4.0, ((.05, (-.4, -.2, 6.75)), (.2, (-1.3, -.2, 6.5)), (.4, (-2.3, -.1, 6.2)), (.62, (-3.3, 0, 5.2)), (.8, (-4.1, 0, 3.2)), (.94, (-4.6, 0, 1.2)), (1.02, (-4.75, 0, 1.5)), (1.14, (-4.85, 0, 1.12)), (1.5, (-4.9, 0, 1.14)), (1.78, (-6.0, .1, 1.3)), (1.98, (-6.05, .1, 1.14)), (2.06, (-6.05, .1, 1.14)), (2.34, (-6.8, 0, 1.25)), (2.5, (-6.85, 0, 1.1)), (2.86, (-7.0, 0, 1.08)), (4., (-7.0, 0, 1.06))),
        ((.05, (-34, -4, 2)), (.2, (-78, -4, 6)), (.36, (-90, 4, 5)), (.6, (-44, -4, -3)), (.82, (-14, -16, -4)), (.94, (-6, -30, 2)), (1.02, (-5, -22, 2)), (1.16, (-4, -27, 2)), (1.5, (-4, -20, 2)), (1.78, (5, -28, -3)), (2.06, (3, -22, -2)), (2.34, (-5, -32, 3)), (2.5, (-3, -34, 3)), (2.72, (-2, -66, 2)), (2.88, (-2, -90, 1)), (2.95, (-2, -84, 1)), (3.06, (-2, -88, 1)), (4., (-2, -89, 1))),
        ((.05, (-16, -8, 6)), (.14, (-34, -14, 12)), (.4, (-10, 16, 8)), (.62, (4, 26, 0)), (.82, (4, 34, 0)), (.96, (2, 34, 0)), (1.06, (2, 44, 2)), (1.3, (4, 32, 4)), (1.5, (4, 36, 4)), (1.78, (-5, 30, -3)), (2.06, (-2, 27, 0)), (2.34, (5, 34, 4)), (2.52, (4, 40, 4)), (2.74, (2, 30, 2)), (2.9, (0, -6, 0)), (2.98, (0, 8, 0)), (3.1, (2, 1, 3)), (4., (2, 0, 3))),
        ((.05, (22, 6, -10)), (.16, (40, 2, -14)), (.4, (30, 12, 0)), (.64, (14, 16, 0)), (.94, (0, 30, 0)), (1.08, (0, 22, 0)), (1.3, (0, -12, 0)), (1.78, (-4, -8, 4)), (2.1, (4, -16, -4)), (2.4, (2, 2, 0)), (2.56, (4, 14, 6)), (2.8, (0, 28, 0)), (2.93, (0, -22, 0)), (3.02, (-6, 2, 0)), (3.3, (-20, -4, -4)), (3.8, (-46, -4, -8)), (4., (-48, -4, -8))),
        ((.05, .18, L(2.2, 2.6, 1.6)), (.24, .44, AT_HER_SHOULDER), (3.3, 3.7, L(1.5, .5, .9))),
        ((.03, .19, L(-1.0, -4.0, 1.5)), (.22, .46, L(-.4, -3.9, .6)), (.68, .98, G(-7.1, -2.6, .5)), (1.44, 1.64, G(-8.8, -2.4, .5), (0, 0, .5)), (2.02, 2.2, G(-9.7, -2.5, .5), (0, 0, .5)), (2.5, 2.9, G(-9.0, -4.7, .5))),
        (((.10, .34, -1.5, 1.5, -24, .6), (.72, .94, -1.2, 1.2, 8, .3), (1.80, 1.98, -2.5, 1.15, 6, .3)), ((.26, .48, -3.0, -1.6, -60, .6), (.64, .92, -1.4, -1.25, -10, .6), (1.90, 2.06, -2.35, -1.25, -8, .3))), (((0, 0), (.9, -14), (1.1, 0), (4., 0)), ((0, 0), (.9, -16), (1.12, 0), (4., 0))),
        ((2.42, (2.7, (-2.0, 1.25, .95)), (3.1, (-.9, 1.5, .85)), (3.4, (-.7, 1.6, .8))), (3.9, (4., (-2.7, -1.2, .9)))), (((.9, 4), (2.6, 6), (3.3, 16)), ((.9, 4), (2.9, 6), (3.3, 10), (3.9, 42))))
    return lies(m, (.08, .4, 150), dict(throw=(4, -17, 8)))
def die_at_work(c):
    """Shot at the keys: it throws her back from them, her arm knocks the aerial over, and she holds the wound. She bends to the keys again, one hand gets there, finds a key and another; then she falls with her breast on the open case. So the case stays as it is, and whoever finds her sees what she was at."""
    m = Move(3.4, False, WORK, HERS['lie'], carry='case').feet((WORK_FEET[0],), (WORK_FEET[1],), dict(l=[(0, 0)], r=[(0, HEEL)])); t = m.t; k = m.key; a = np.radians(np.interp(t, [0, .2], [0, 0]) + 84 * np.clip((t - .2) / .42, 0, 1) ** 2.2 - 7 * np.maximum(knock(t, .62, 3.2, .4), 0) * (t > .62)); far = V(.80, -.60, 0)
    k('hips.place', (0, None), (.05, (-1.25, -.1, 3.1)), (.2, (-1.95, 0, 3.3)), (.45, (-1.85, .1, 3.05)), (.9, (-1.15, 0, 2.95)), (2.0, (-1.0, 0, 2.95)), (2.34, (-.30, 0, 3.15)), (2.46, (-.30, 0, 3.27)), (2.6, (-.28, 0, 3.12)), (3.4, (-.28, 0, 3.08))); k('hips.turn', (0, None), (.05, (-6, 2, 0)), (.2, (-16, -14, -4)), (.45, (-10, -6, 3)), (.9, (0, 12, 0)), (1.5, (2, 18, 0)), (2.0, (2, 20, 2)), (2.34, (0, 58, 0)), (2.46, (0, 53, 0)), (2.62, (0, 59, 0)), (3.4, (0, 60, 0)))
    k('back.turn', (0, None), (.05, (-8, 0, 4)), (.2, (-18, -26, 6)), (.45, (-8, 10, 4)), (.9, (4, 40, 2)), (1.3, (4, 46, 0)), (1.7, (6, 36, 4)), (2.0, (4, 38, 2)), (2.34, (2, 46, 0)), (2.46, (2, 42, 0)), (2.62, (2, 48, 0)), (3.4, (2, 49, 0))); k('look.own', (0, 1), (.05, .6), (.16, 0)); k('neck.turn', (0, (0, -14, 0)), (.06, (0, 24, 0)), (.2, (-6, -26, 6)), (.45, (0, 20, 0)), (.9, (0, 4, 0)), (1.3, (-4, -16, 0)), (1.7, (4, 0, 4)), (2.0, (4, -12, 4)), (2.34, (10, -10, 0)), (2.44, (20, -24, 0)), (2.7, (44, -18, 0)), (3.4, (48, -14, 0))); k('knee_l.out', (0, None), (2.0, None), (2.6, 44))
    press = lambda x, y, at: Hold('ground', rows(x, y, 1.3 - .09 * sum(snap(t, b, .05, .03, .08) for b in at)), (.96, .2, -.05), (.05, 1, .3)); m.hold('weapon', ON_GROUND).hold('load', lid(np.ones(m.n))).set('other.size', 1.).hold('other', Hold('ground', V(1.55, -3.95, 0) + rows(0 * t, 0 * t, .10 * np.sin(a)), rows(.985 * np.cos(a), -.17 * np.cos(a), -np.sin(a)), far * np.sin(a)[:, None] + rows(0 * t, 0 * t, np.cos(a))))
    m.hold('hand_l', keys(0 * t, 1), (0, .11, L(2.5, 2.2, .9)), (.22, .42, WOUND)).hold('hand_r', keys(0 * t, -1), (0, .13, L(1.0, -3.9, 1.9)), (.3, .55, L(1.9, -3.0, -.4)), (.72, 1.04, press(3.3, -.9, (1.2, 1.5))), (1.6, 1.82, press(4.1, -.4, (1.94,))), (2.1, 2.4, Hold('ground', (4.5, -1.3, 1.34), (.95, .25, -.05), (-.1, 1, .3))))
    for h in 'lr': k(f'fist_{h}', (0, None), (.15, .2), (.5, .3), (2.4, .2), (3.4, .35)); k(f'index_{h}', (0, None), (.15, .15), (1.1, .2), (2.4, .15), (3.4, .3))
    m.about |= AT_THE_KEYS; return lies(m)
def further_out(f, by):
    """The same, and the large case further from her leg: the hold that counts, moved in the space of her chest."""
    def made(c): m = f(c); first, then = m.holds['weapon']; m.hold('weapon', *((moved(first, by), *then) if not then else (first, (*then[0][:2], moved(then[0][2], by), *then[0][3:]), *then[1:]))); return m
    return made
GRIPS = ('walk', 'run', 'limp', 'wounded', 'hurt', 'cheer', 'hang', 'hang_dead', 'chute_opens', 'free_fall', 'touch_down')          # where the case is in her hand from beginning to end
def gripped(f):
    """All her fingers go round the handle: as men carry it the forefinger points down beside it."""
    return lambda c: f(c).set('fist_r', 1.1).set('index_r', 1.1).solve()
def hers(all_):
    """All that men do with a case, in her way."""
    own = dict(stand=lambda c, seconds=5.6: hangs_ready(ready(seconds)), walk=strides(walking, 'walk'), run=strides(running, 'run'), look_about=scout, helmet=radio, die_back=die_at_the_wound, die_front=die_for_the_case, die_spin=die_looking_at_them, die_back_2=die_looking_at_them, die_back_3=die_for_the_case, die_at_work=die_at_work, unpack=set_up, busy=at_work, pack=backwards(set_up), wounded=further_out(wounded, (.1, -.3, .1)), cheer=further_out(cheer, (0, -.5, 0)))
    return {n: (lambda c, f=gripped(f) if n in GRIPS else f: as_hers(f)) for n, f in {**but(all_, 'aim', 'die_poison'), **own}.items()}
