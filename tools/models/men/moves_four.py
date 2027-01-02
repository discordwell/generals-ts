# moves_four.py: what sets the four soldiers one sees most apart from each other while they live: America's Ranger (the rest of him stands in moves_shoulder.py), China's Red Guard and Tank Hunter, the GLA's rebel. In new clothes one man in the movements of another stays that other man.
# moves.py brings it in before the files of the single makers, and the rebel's ways to carry (moves_gla_rebels.py) come out of CARRY['rifle_upright'] as it stands here: his hip, his back and his legs are in all of them.
from moves import *

AS = {}

# ---------------------------------------------------------------- stopping
def braking(carry, seconds=.9, runs=None, front='l', ahead=2.0, past=1.4, leans=8., dip=.5, at=.1, up_at=.45, draws=(.40, .72), lean=17.):
    """Out of the run to rest, hips, trunk and feet: one foot is set ahead and stops him, his hips run on over it while his trunk is thrown back, the knee gives way, he rocks back onto the other foot, which has come up meanwhile, and the front one is drawn in last.
    runs: how he carries it in the run, whose elbows he begins with. front: the foot that stops him; ahead: how far it is set before where he comes to stand, past: how far his hips run on; leans: degrees that his trunk goes back; dip: how deep his knee gives; at: when that foot is down; up_at: when the other one has come up; draws: when the front one is drawn in; lean: degrees of the run that he comes from.
    `thrown_ahead` in its about: how far what he carries is still on its way ahead, 0 to 1, rows over time."""
    c = CARRY[carry]; runs = runs or c; A = {**STAND, **c['base']}; m = Move(seconds, False, c['base'], c['lie'], carry=carry); z = V(*A['hips.place']); h, b = V(*A['hips.turn']), V(*A['back.turn']); e = SIDES[front]; k = m.key; T = seconds; deep = .17 + (at - .1)
    k('hips.place', (0, (.25, .05, 7.45)), (at, (.72 * past, .1 * e, 7.5 - .45 * dip)), (deep + .03, (past, .12 * e, 7.55 - dip)), (max(up_at - .08, deep + .14), (.42 * past, z[1] * .5, z[2] - .12)), (up_at + .14, (z[0] - .14, z[1], z[2] - .03)), (min(up_at + .36, T - .02), z), (T, z))
    k('hips.turn', (0, (0, lean * .5, 0)), (at, (-7 * e, -leans * .55, 2 * e)), (deep + .04, (-9 * e, -leans * .45, 3 * e)), (up_at, h + V(-2 * e, 2, 0)), (min(up_at + .25, T - .02), h), (T, h)); k('back.turn', (0, (0, lean * .75, 0)), (at, (4 * e, -leans * .75, 0)), (deep + .03, (5 * e, -leans * .5, 0)), (up_at - .03, b + V(0, 7, 0)), (min(up_at + .27, T - .02), b), (T, b)); k('look.turn', (0, (0, 3, 0)), (at, (0, 9, 0)), (deep + .08, (0, 3, 0)), (min(up_at + .2, T - .02), None), (T, None))
    rest = dict(zip('lr', c['feet'])); other = 'r' if e > 0 else 'l'; (fx, fy, fa), (ox, oy, oa) = rest[front], rest[other]; way = {front: ((-.9, .9 * e, 6 * e), (-.16, at, ahead, 1.0 * e, 7 * e, 1.9), (*draws, fx, fy, fa, .30)), other: ((-2.1, -.85 * e, -8 * e), (deep - .03, up_at, ox, oy, oa, .75))}
    m.feet(way['l'], way['r'], {front: [(0, -10), (at, -17), (at + .07, 0), (T, 0)], other: [(0, 52), (at, 44), (deep + .06, 20), (up_at - .05, 0), (T, 0)]})
    for n in ('elbow_l', 'elbow_r'): run_, rest_ = (V(*{**STAND, **x['base']}[n]) for x in (runs, c)); m.set(n, run_ + (rest_ - run_) * soft((m.t - .2) / (up_at - .1))[:, None])
    m.about['thrown_ahead'] = curve(((0, 0), (at + .02, 1), (deep + .05, 1), (up_at - .05, -.25), (up_at + .15, 0), (T + .01, 0)), m.t)[:, 0]; return m

def pointing(m, h):
    """Where a thing held so on his chest points in the first picture, in degrees to the left and up, and how far it is rolled: for `level`."""
    b = m.of('back.turn')[:1]; R = turn(*m.of('hips.turn')[:1].T) @ turn(*(b * .45).T) @ turn(*(b * .55).T); H = h.world({'chest': (np.zeros((1, 3)), R)}, 1)[1][0]; x = H[:, 0]; yaw, up_ = np.degrees(np.arctan2(x[1], x[0])), np.degrees(np.arcsin(x[2])); q = (turn(yaw, -up_)).T @ H; return yaw, up_, np.degrees(np.arctan2(q[2, 1], q[1, 1]))

# ---------------------------------------------------------------- China's Red Guard
# One knows him by the blade over his cap: in 2003 a hedge of them came at you. So he has the rifle in both fists slantwise before his breast, the bayonet up over his left shoulder and so far out that it stands free of cap and pack from wherever one looks, standing and running; and he is drilled: heels together, upright, both hands where they belong.
def round_it(gun, along, fingers):
    """A fist round the rifle, its thumb towards the mouth: so far along it, and where the fingers point, seen from his chest."""
    R = gun.world({'chest': (np.zeros((1, 3)), np.eye(3)[None])}, 1)[1][0]; return Hold('weapon', (along, 0, .05), back(R) @ V(*fingers), (1, 0, 0))
GUARD = Hold('chest', (1.90, -.30, -3.00), (.19, .48, .86), (-.95, 0, .10)); COMES_ON = Hold('chest', (2.50, .10, -1.35), (.26, .50, .83), (-.90, 0, .30))
CARRY['bayonet'] = {**CARRY['bayonet'], 'base': {**CARRY['bayonet']['base'], 'hips.place': (-.10, 0, 7.62), 'hips.turn': (0, -2, 0), 'back.turn': (0, -3, 0), 'look.turn': (0, 0, 0), 'elbow_r': (-.25, -1, -.15), 'elbow_r.own': .55, 'elbow_l': (-.1, .9, -.6), 'fist_l': .9, 'index_l': .9, 'index_r': .85},
    'feet': ((.05, .66, 16), (.0, -.66, -16)), 'weapon': GUARD, 'walk': GUARD, 'run': COMES_ON, 'right': round_it(GUARD, -.25, (.75, .6, -.3)), 'left': round_it(GUARD, 2.40, (.5, -.85, 0)), 'aim_right': RIFLE_HANDS['right'],
    'sprint': dict(lean=15, hips=dict(yaw=7, pitch=6.5, roll=3, sway=.10), back=dict(yaw=13, pitch=12.5, roll=2.5), bob=.50, toe_out=3, wide=.68, land=2.15, swing=[(.2, -3.6, 2.9, 82), (.45, -1.1, 3.75, 62), (.68, 2.1, 3.3, 14), (.88, 3.0, 1.35, -14)])}          # drilled: upright, his shoulders hardly turn, his knees come up, and his feet go straight ahead
def comes_on(go, way, up_, yaw):
    """He goes with it so, and it hardly swings: his shoulders turn below it, and the blade stays over the left one."""
    def made(carry):
        m = go(carry); w = 2 * np.pi * m.t / m.seconds; much = 1. if way == 'run' else .5; m.set('elbow_l', (.1, 1, -.25)).set('elbow_l.own', .45).set('elbow_r', (-.35, -1, -.05)).set('elbow_r.own', .55)
        return m.hold('weapon', level(m, COMES_ON, rows(0, .07 * np.cos(w - .6), .15 * np.cos(2 * w - 2.)) * much, yaw + 3 * much * np.cos(w), -up_ + 2.5 * much * np.cos(2 * w - 1.6), 0, .25))
    return made
def regrips(make, there, again=None):
    """What all do with a rifle: for that his right hand goes from the neck of the stock to the grip, and back. there, again: from when until when, in seconds."""
    def made(c): m = make(c); first, then = m.holds['hand_r']; m.holds['hand_r'] = first, tuple(sorted(((*there, RIFLE_HANDS['right']), *then, *(((*again, first),) if again else ())), key=lambda s_: s_[0])); return m
    return made
def turns_to(carry, seconds=6.5):
    """He keeps watch as he was taught: head and shoulders go to the left at once, half a step with them, and stay; then to the right; then he looks straight ahead again, heels together. Both hands stay on the rifle."""
    m = waiting(carry, seconds); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']; o = (0, 0, 0); k = lambda n, *q: m.add(n, row(m, *q))
    k('look.turn', (0, o), (.35, o), (.62, (58, -2, 0)), (2.3, (62, -1, 0)), (2.62, (-20, 0, 0)), (2.85, (-58, -2, 0)), (4.75, (-62, -1, 0)), (5.15, (0, 2, 0)), (5.5, o), (seconds, o)); k('back.turn', (0, o), (.5, o), (.85, (22, 2, 0)), (2.45, (24, 2, 0)), (2.9, (-20, 2, 0)), (4.85, (-22, 2, 0)), (5.3, o), (seconds, o))
    k('hips.turn', (0, o), (.5, o), (.9, (30, 3, 0)), (2.45, (31, 3, 0)), (3.0, (-26, 3, 0)), (4.85, (-27, 3, 0)), (5.35, o), (seconds, o)); k('hips.place', (0, o), (.5, o), (.85, (.75, .62, -.12)), (2.4, (.82, .70, -.13)), (2.95, (.75, -.62, -.12)), (4.8, (.82, -.70, -.13)), (5.35, o), (seconds, o))
    return held_still(m.feet(((lx, ly, la), (.45, .76, 1.55, 1.25, 44, .5), (2.52, 2.85, lx, ly, la, .4)), ((rx, ry, ra), (2.68, 3.0, 1.55, -1.25, -44, .5), (4.95, 5.3, rx, ry, ra, .4))))
def stands_fast(carry, seconds=.5667):
    """He is the fastest of them and stops as he was drilled: one foot far ahead, the rifle swings on and comes back, the other foot up, and the heels together last."""
    c = CARRY[carry]; m = braking(carry, seconds, front='l', ahead=2.3, past=1.6, leans=8, dip=.5, up_at=.34, draws=(.33, .50), lean=14); on = m.about['thrown_ahead']; click = knock(m.t, .48, 5., .5) * (m.t < seconds - .01); m.add('hips.place', rows(0, 0, .05 * click)).add('back.turn', rows(0, -1.5 * click, 0))
    return hands_on(m.hold('weapon', moved(c['run'], rows(.30 * on, 0, -.10 * on), turn(0, 13 * on, 0)), (.19, .48, c['weapon'])), c)
def keeps_hold(carry, seconds=.5):
    """A blow: he is thrown back as all are, the blade sinks by 30 and comes up again, and both his hands stay where they belong."""
    m = hurt(carry, seconds); a = snap(m.t, 0, .07, .07, .28) * soft((seconds - m.t) / .15); yaw, up_, roll = pointing(m, CARRY[carry]['weapon']); return m.hold('weapon', level(m, CARRY[carry]['weapon'], rows(-.35 * a, 0, .25 * a), yaw + 22 * a, 30 * a - up_, roll))
def red_guard(sets):
    """What he does in a way of his own. moves.py calls it before moves_hat.py, so that those of them who have a hat, a helmet or a goose do it too."""
    planted = regrips(plant_flag, (.45, .88)); sets['bayonet'] |= dict(run=comes_on(run, 'run', 56, 71), walk=comes_on(walk, 'walk', 58, 71), look_about=turns_to, halt=stands_fast, hurt=keeps_hold, cheer=regrips(cheer, (.18, .42), (2.5, 2.95)), unpack=planted, pack=backwards(planted)); return sets

# ---------------------------------------------------------------- the GLA's rebel
# Nobody has trained him. He shoots from the hip, the butt clamped under his elbow, and it climbs away from him; he runs bent far ahead with his head up, his shoulders roll, and one step is longer than the other. The ways in which each of them carries his rifle are in moves_gla_rebels.py and have all of this, since they come out of `rifle_upright`.
FROM_HIP = {'hips.place': (.05, -.10, 6.48), 'hips.turn': (-30, 7, 0), 'back.turn': (-9, 19, 2), 'look.turn': (0, -4, 3), 'shoulder_l': (4, 6), 'elbow_r': (-.9, -.55, .1), 'elbow_r.own': .25, 'elbow_l': (.1, .5, -.85), 'knee_l.out': 12, 'knee_r.out': 14}; ASTRIDE = ((2.15, 1.25, 4), (-2.05, -1.40, -56))
LOW = Hold('chest', (.45, -2.35, -2.75), (.84, .05, .54), (-.54, 0, .84)); BALANCED = Hold('weapon', (1.6, -.05, .22), (0, .1, -1), (1, 0, 0))          # running: in one hand round its balance point, low beside him
CARRY['rifle_upright'] = {**CARRY['rifle_upright'], 'aim': FROM_HIP, 'aim_feet': ASTRIDE, 'sight': seen_from(FROM_HIP, ASTRIDE, 'chest', (1.55, -2.35, 8.50)), 'aim_left': Hold('weapon', (2.35, .02, .28), (.15, -.95, .10), (.95, .15, .10)), 'aim_right': Hold('weapon', (0, 0, -.10), (.80, .52, .28), (-.30, 0, .95)),
    'run': LOW, 'sprint': dict(lean=39, high=7.25, bob=.50, hips=dict(yaw=14, pitch=17, roll=8, sway=.28), back=dict(yaw=34, pitch=30, roll=18)), 'gait': dict(lean=15, high=7.28, hips=dict(yaw=9, pitch=7, roll=6, sway=.34), back=dict(yaw=15, pitch=12, roll=8))}
LIMPS = .035          # the right foot comes down so much of a round sooner, and the step behind it is as much longer: 7.4 and 8.6 of the 16 that a round of his run goes
def uneven(go, way, late=LIMPS):
    """Who has run through the hills all his life and never beside others: one step is longer than the other, he drops into it, and his head stays up."""
    def made(carry, **k):
        m = go(carry, **k); other = go(carry, **{**k, 'first': late}); T = m.seconds; w = 2 * np.pi * m.t / T
        for n in ('place', 'turn', 'toe'): m.ch[f'foot_r.{n}'] = other.ch[f'foot_r.{n}'].copy()
        m.about['steps'] = [m.about['steps'][0], (.5 - late) * T]; drops = np.cos(w - 2 * np.pi * (.16 if way == 'run' else .3)); return m.add('hips.place', rows(0, 0, -.10 * drops)).add('look.turn', rows(5 * np.cos(w - .6), -8 if way == 'run' else -3, 0))
    return made
rebel_run, rebel_walk = uneven(run, 'run'), uneven(walk, 'walk', .03)
CARRY['rifle_low'] = {**CARRY['rifle_upright'], 'swing': 'l', 'right': BALANCED, 'walk': LOW, 'base': {**CARRY['rifle_upright']['base'], 'fist_l': .4, 'index_l': .35}}
def low_beside_him(go, way, up_):
    """He goes with the rifle low in his right hand, its mouth ahead, and his left arm swings."""
    def made(_):
        m = go('rifle_low'); w = 2 * np.pi * m.t / m.seconds; much = 1. if way == 'run' else .5; m.set('fist_r', .85).set('index_r', .85).set('elbow_r', (-.9, -.45, -.3)).set('elbow_r.own', .3)
        return m.hold('weapon', level(m, LOW, rows(0, 0, .16 * np.cos(2 * w - 2.)) * much, 4, -up_ + 4 * much * np.cos(2 * w - 1.6) - 5 * much * np.cos(w), 0, .30))
    return made
CLIMB = ((0, 7), (.034, 9), (.067, 11), (.10, 13.5), (.20, 21), (.25, 21.5), (.42, 9), (.58, -3), (.70, 0), (9, 0))          # degrees of the mouth, by the second behind a shot. The next shot of a burst begins it anew, a tenth of a second later: so it is up by 6 behind the first, hangs about 12 while he fires, and goes to 21 behind the last
def from_hip(carry, seconds=.8):
    """He holds on to it and it climbs away from him, a little to the side; his shoulder is jerked back, his elbows fly, and then he pulls it down again. His cheek is nowhere near it: he looks where he wants it to go."""
    m = aim(carry, seconds, False); c = CARRY[carry]; t = m.t; k = snap(t, 0, .034, .02, .12); a = snap(t, 0, .06, .16, .40); b = snap(t, .02, .12, .14, .42); up_ = curve(CLIMB, t)[:, 0]; shakes_ = np.cos(np.pi * RATE * t) * soft(t * RATE) * (1 - soft((t - .2) / .2))
    m.add('back.turn', rows(-13 * a, -12 * a, 5 * a)).add('hips.turn', rows(-5 * b, -3 * b, 0)).add('hips.place', rows(-.45 * b, -.05 * b, -.16 * snap(t, .03, .14, .1, .4))).add('look.turn', rows(5 * k, -9 * k - 3 * a, -7 * k)).add('shoulder_r', rows(6 * k, -14 * k)).add('shoulder_l', rows(5 * k, 8 * k))
    (x, y, yaw) = c['aim_feet'][1]; m.feet((c['aim_feet'][0],), ((x, y, yaw),), dict(l=[(0, 0), (.09, -7), (.30, -7), (.5, 0), (9, 0)], r=[(0, 0)])); return m.hold('weapon', level(m, c['sight'], rows(-.85 * k - .30 * a, .15 * shakes_, .12 * shakes_), -5 * soft(up_ / 20) - 2 * shakes_, -up_ * (t > 0) - 2 * shakes_, 0, .25, V(-2.7, 0, .25)))

def a_step_too_far(carry, seconds=.7333, run_=None, right=None, over=(.5, -.3, .3)):
    """Nobody has taught him to stop: he runs a step too far, his trunk flies back and one arm out, he catches himself, stands, and sags into the way he waits. run_, right: where he has the rifle in the run and his right hand on it, if it is not low beside him; over: how far out of the straight way the rifle goes from where he has it in the run to where he has it then, seen from his chest."""
    c, low = CARRY[carry], CARRY['rifle_low']; T = seconds; m = braking(carry, T, front='l', ahead=2.95, past=2.1, leans=13, dip=.75, up_at=.44, draws=(.40, .64), lean=36); t = m.t; on = m.about['thrown_ahead']; sags = curve(((0, 0), (.36, 0), (.46, -.35), (.60, 1), (T, 0)), t)[:, 0]
    m.add('hips.place', rows(0, 0, -.20 * sags)).add('back.turn', rows(0, 7 * sags, 0)).add('look.turn', rows(0, 8 * sags, 0)).add('shoulder_l', rows(-5 * sags, 0)).add('shoulder_r', rows(-5 * sags, 0)).add('hips.turn', rows(-10 * np.maximum(on, 0), 0, 0))
    m.hold('weapon', level(m, LOW, rows(.9 * on, -.35 * on, .55 * on), 4 - 14 * on, -9 - 17 * on, 0, .3) if run_ is None else moved(run_, rows(.5 * on, 0, .3 * on)), (.32, .66, c['weapon'], over)).hold('hand_r', low['right'] if run_ is None else right, (.40, .64, c['right']))
    return m.hold('hand_l', Loose('chest', (-.6, 2.7, -1.2)), (0., .15, Loose('chest', (.9, 4.6, 1.0))), (.34, .68, c['left'], (.5, .5, .3))).key('fist_l', (0, .4), (.14, .12), (.4, .2), (.62, None), (T, None)).key('index_l', (0, .35), (.14, .08), (.4, .15), (.62, None), (T, None))

def ducks(carry, seconds=.5):
    """A blow: he flinches, pulls his head between his shoulders and is half a step aside before he knows it. Who has stood in front of it all his life does not wait for the second one."""
    m = begin(seconds, carry); c = CARRY[carry]; t = m.t; (lx, ly, la), (rx, ry, ra) = c['feet']; ends = soft((seconds - t) / .15); k = snap(t, 0, .034, .03, .14) * ends; a = snap(t, .01, .09, .12, .24) * ends
    m.feet(((lx, ly, la), (.05, .19, lx + .1, ly - .45, la, .3), (.33, seconds - .02, lx, ly, la, .3)), ((rx, ry, ra), (-.03, .11, rx - .35, ry - .95, ra - 12, .45), (.25, seconds - .06, rx, ry, ra, .35)))
    m.add('hips.place', rows(-.55 * k - .25 * a, -.75 * a, -.75 * a)).add('hips.turn', rows(-6 * a, 7 * a, 4 * a)).add('back.turn', rows(16 * k + 8 * a, 15 * a - 13 * k, 7 * a)).add('look.turn', rows(14 * a, 16 * a - 8 * k, 12 * a)).add('shoulder_l', rows(17 * a, 9 * a)).add('shoulder_r', rows(17 * a, 9 * a)); held_still(m); h = c['weapon']
    return m.hold('weapon', moved(h, rows(-.1 * a, 0, .15 * k), turn(0, 16 * a, 0))) if h.space == 'chest' else m

# ---------------------------------------------------------------- China's Tank Hunter
def dragged(make, sight, seconds, steps=True):
    """A blow with that on his shoulder nearly fells him: the launcher swings round, its tip down and to his left, and takes him along. steps: his left foot goes with it, a step and back; who aims or stands braced has his feet where they are and is bent after it."""
    def made(carry):
        m = make(carry, seconds); c = CARRY[carry]; t = m.t; ends = soft((seconds - t) / .13); f = seconds / .5; k = snap(t, 0, .034, .03, .2) * ends; a = snap(t, 0, .07, .06 * f, .30 * f) * ends; b = snap(t, .01, .12, .04 * f, .28 * f) * ends; far = 1. if steps else .62
        if steps: (lx, ly, la), (rx, ry, ra) = c['feet']; m.feet(((lx, ly, la), (.01, .15, lx + .45, ly + .95, la + 18, .45), (.28, seconds - .03, lx, ly, la, .35)), ((rx, ry, ra), (.12, .24, rx + .1, ry + .35, ra + 8, .2), (.30, seconds - .05, rx, ry, ra, .2)))
        m.add('hips.place', rows(-.25 * k + .15 * b, 1.05 * far * b, -.62 * b)).add('hips.turn', rows(13 * b, 5 * b, -7 * b)).add('back.turn', rows(18 * a, 9 * a - 10 * k, -15 * a)).add('look.turn', rows(-10 * a, 14 * a - 14 * k, -16 * a)).add('shoulder_r', rows(-9 * a + 8 * k, 12 * a)).add('shoulder_l', rows(10 * k, 0))
        yaw, up_, roll = pointing(m, sight(c)); return hands_on(m.hold('weapon', level(m, sight(c), rows(.1 * a, .15 * a, -.30 * a), yaw + 27 * a, 13 * a - up_, roll)), c, not steps)
    return made
def heaves_it_over(carry, seconds=.7667):
    """He stops and the launcher does not: its tip runs on and dips, he gets under that swing, goes down with it, and heaves the whole thing over onto his shoulder, which gives way below it."""
    c = CARRY[carry]; T = seconds; m = braking(carry, T, front='l', ahead=2.0, past=1.35, leans=9, dip=.35, up_at=.46, draws=(.52, .70), lean=17); t = m.t; r = lambda *q: curve(q, t)[:, 0]
    sinks = r((0, 0), (.16, 0), (.30, 1), (.44, .15), (.50, 0), (T, 0)); under = r((0, 0), (.50, 0), (.59, 1), (.72, 0), (T, 0)); heave = r((0, 0), (.24, 0), (.32, 1), (.46, -.7), (.60, 0), (T, 0)); m.add('hips.place', rows(0, 0, -.42 * sinks - .27 * under)).add('back.turn', rows(0, 14 * heave + 4 * under, -3 * under)).add('hips.turn', rows(0, 5 * heave, 0)).add('look.turn', rows(0, 7 * heave, 0)).add('shoulder_r', rows(-9 * under, 0))
    on = r((0, 0), (.08, .55), (.17, 1), (.26, .9), (.45, 0), (T, 0)); return hands_on(m.hold('weapon', level(m, c['run'], rows(.55 * on, .15 * on, -.40 * on), 60 - 8 * on, 30 + 15 * on, 16, .3), (.25, .56, c['weapon'], (.9, -.1, 1.1))), c)

def mended(sets):
    his = lambda f, *a, **k: lambda _: f('rifle_upright', *a, **k); r = sets['rifle'] = dict(sets['rifle'])
    r |= dict(aim=his(aim), fire=his(from_hip), hurt_aim=lambda _: flinch(aim('rifle_upright', FLINCH, False), CARRY['rifle_upright']['sight'], V(-2.7, 0, .25)), take_aim=his(into_aim, .45, ran=True), run=low_beside_him(rebel_run, 'run', 9), walk=low_beside_him(rebel_walk, 'walk', 4))
    r['halt'] = lambda _: a_step_too_far('rifle_upright'); r['hurt'] = sets['rifle_upright']['hurt'] = his(ducks)
    sets['rpg'] |= dict(halt=heaves_it_over, hurt=dragged(lambda c, s: begin(s, c), lambda c: c['weapon'], .5), hurt_aim=dragged(lambda c, s: aim(c, s, False), lambda c: c['sight'], FLINCH, False), hurt_brace=dragged(lambda c, s: brace(c, s, False), lambda c: c['braced_sight'], FLINCH, False)); return sets
