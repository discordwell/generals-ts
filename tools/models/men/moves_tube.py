# moves_tube.py: what the man with the tube does, the American missile defender. moves.py brings these movements in among the others (SETS) and has what all men have in common.
# The tube's space: x to the mouth, z up, 0 in the right grip. It is carried on the right shoulder.
from moves import *

TUBE = dict(left=((0, 1.45, 0), (.2, -.98, 0), (-.3, 0, .95)), right=((0, 0, 0), (.8, .6, 0), (-.3, 0, .95)), below=((1.2, -.9, -.05), (0, -1, .15), (1, 0, 0)))
TUBE_EYE = V(-1.95, .68, 1.46)                                                                              # where his right eye looks into the sight
LIE_TUBE = {'load': (-2.48, -.95, .8), 'muzzle': (3.12, -.95, .8)}                                           # the middle of the tube, and its mouth
LEFT, RIGHT, BELOW = (Hold('weapon', *TUBE[k]) for k in ('left', 'right', 'below')); LEFT = moved(LEFT, turn_=turn(5, -15))
NEAR = .54                                                                                                 # from his eye to the sight: his goggles lie between
TO_SIGHT = to_sight(AIM, AIM_FEET, TUBE_EYE, NEAR)
STANDS = {**EASE, 'elbow_r': (-.09, -.54, -1.04)}; ON_SHOULDER = seen_from(STANDS, EASE_FEET, 'chest', (2.51, -1.62, 11.37), (1, .08, .22), (0, -.77, .85))
LOW = Hold('chest', (1.9, -.3, -.75), (.62, .75, .1), (-.2, .1, .97))                                          # before the belly, its mouth ahead to the left
def tube(seconds, base, loop=False): return Move(seconds, loop, base, LIE_TUBE)
def tube_aim(seconds=4., loop=True):
    m = tube(seconds, AIM, loop).feet((AIM_FEET[0],), (AIM_FEET[1],)); breathe(m, .5, sway=.45); m.hold('weapon', TO_SIGHT).hold('hand_l', LEFT).hold('hand_r', RIGHT); return m
def tube_stand(seconds=5., loop=True):
    m = tube(seconds, STANDS, loop).feet((EASE_FEET[0],), (EASE_FEET[1],)); breathe(m); m.hold('weapon', ON_SHOULDER).hold('hand_l', BELOW).hold('hand_r', RIGHT); return m
# Slung: the strap over the right shoulder bears it. It lies across before him with its mouth to the left, rolled so that the sight is upon it and the handle ahead, and nothing of it comes into his body.
ACROSS = lambda ahead, left, up, lean: (lambda x: (x, unit(np.cross(x, np.cross(V(1, 0, lean), x)))))(unit(V(ahead, left, up)))
def slung(middle, points, lean=.5):
    """The tube's middle in the space of the chest, and where its mouth points. lean: how far the handle looks up."""
    x, z = ACROSS(*points, lean); R = np.stack([x, np.cross(z, x), z], -1); return Hold('chest', V(*middle) - R @ V(*LIE_TUBE['load']), x, z)
SLUNG_RUN = slung((1.95, -1.0, 1.15), (.34, .88, -.22), -.4); SLUNG_LOAD = slung((2.68, -1.1, -1.17), (.38, .82, .1), .16); HANDLE = Hold('weapon', (-2.48, -.95, 1.93), (0, -1.34, .21), (1, 0, 0)); ELBOW = (-.45, -.86, -.28); UNDER = Hold('weapon', (.1, -1.67, .375), (0, -.5, .85), (1, 0, 0))
# while he goes with it at his chest: the right hand from below round the handle, the palm of the left one against the tube from his side
FROM_BELOW = Hold('weapon', (-2.48, -.95, 1.93), (0, .87, .5), (-1, 0, 0)); AGAINST = Hold('weapon', (1.05, -.66, .03), (0, .94, .34), (-1, 0, 0))
class Level(Hold):
    """Carried low: its middle goes where the chest goes, and its mouth points where it is told, whatever the chest does. yaw, up: degrees in the world, for each picture; lean: how far the handle looks up."""
    def __init__(s, middle, yaw, up, lean):
        yaw, up = (np.radians(np.asarray(a, float)) for a in np.broadcast_arrays(yaw, up)); x = np.stack([np.cos(yaw) * np.cos(up), np.sin(yaw) * np.cos(up), np.sin(up)], -1); z = unit(np.cross(x, np.cross(V(1, 0, lean), x))); s.space, s.middle, s.points = 'chest', np.asarray(middle, float), np.stack([x, np.cross(z, x), z], -1)
    def world(s, where, n): p, r = where['chest']; return p + mul(r, np.broadcast_to(s.middle, (n, 3))) - mul(s.points, np.broadcast_to(V(*LIE_TUBE['load']), (n, 3))), np.broadcast_to(s.points, (n, 3, 3))
RUNS_AT, FAST_ELBOW = (1.98, -1.0, 1.5), (-.33, -.85, -.13)
SLUNG_LOW = slung((2.5, -1.2, -1.75), (.38, .82, .04), .16)
def level_run(w): return Level(np.array(RUNS_AT) + np.stack([0 * w, .08 * np.cos(w - .6), .14 * np.cos(2 * w - 2.0)], -1), 69 + 5 * np.cos(w - .4), -16 + 2.5 * np.cos(2 * w - 1.9), -.5)
def level_walk(w): return moved(SLUNG_RUN, np.stack([0 * w, .06 * np.cos(w - .6), .07 * np.cos(2 * w - 2.0)], -1), turn(2.5 * np.cos(w - .4), 1.2 * np.cos(2 * w - 1.9), 0))
def tube_run():
    """The strap bears it, the right hand holds it by its handle, the left one steadies it from below. It lies level before him, whatever his shoulders do, so that one sees from above what he carries."""
    m, (w, c1, c2) = running(lean=20.); m.lie.update({k: V(*v) for k, v in LIE_TUBE.items()}); return m.hold('weapon', level_run(w)).hold('hand_l', AGAINST).hold('hand_r', FROM_BELOW).set('elbow_r', FAST_ELBOW)
def tube_walk():
    m, (w, c1, c2) = walking(); m.lie.update({k: V(*v) for k, v in LIE_TUBE.items()}); return m.hold('weapon', level_walk(w)).hold('hand_l', AGAINST).hold('hand_r', FROM_BELOW).set('elbow_r', ELBOW)
def shrug(m, a, b, on=True):
    """Between the seconds a and b the strap goes on his shoulder, or off it. On: the shoulder drops and comes up under it. Off: it jerks up and drops away below it."""
    d = b - a; o = (0, 0, 0); y = curve([(a - .1, o), (a + .45 * d, (-17, 9, 7)), (b + .01, (10, -4, -5)), (min(b + .16, m.seconds), o)] if on else [(a - .12, o), (a + .1 * d, (11, -3, -4)), (a + .6 * d, (-16, 8, 7)), (b + .12, (3, 0, -1)), (b + .26, o)], m.t)
    return m.add('shoulder_r', y[:, :2]).add('back.turn', y[:, 2], 2)
def first_steps(go, level, elbow, first, worn, tube_, left, right, out):
    """From `stand` into walking or running: the round without its beginning, so that the left foot stands below him and the right one goes ahead. The tube comes down from the shoulder, the right hand goes from the grip through the strap to the handle, and the left one stays below the tube."""
    whole, (w, *_) = go(); n = int(round(first * (whole.n - 1))); m = Move((whole.n - 1 - n) / RATE, False, STANDS, LIE_TUBE); m.ch = {k: v[n:].copy() for k, v in whole.ch.items()}; T = whole.seconds; m.about.update(way=whole.about['way'] * (1 - n / (whole.n - 1)), steps=[m.seconds, whole.about['steps'][1] - n / RATE]); t = m.t
    m.hold('weapon', ON_SHOULDER, (.0, worn[1], level(w[n:]), tube_)).hold('hand_l', BELOW, (.0, .2, Loose('chest', (2.5, 2.1, .1)), left), (.16, .4, AGAINST, (0., .2, 0.))).hold('hand_r', RIGHT, (.05, worn[1] - .06, FROM_BELOW, right)); m.key('elbow_r', (0, None), (worn[1], elbow), (m.seconds, elbow)); m.key('elbow_l', (0, None), (.25, out), (.5, None), (m.seconds, None)); m.about['worn'] = soft((t - worn[0]) / (worn[1] - worn[0])); return shrug(m, *worn)
def tube_set_off(): return first_steps(walking, level_walk, ELBOW, .21, (.16, .6), (.1, 0, .2), (0, .2, 0), (0, -.2, 0), (.44, 1.19, -.71))
def tube_dash_off(): return first_steps(lambda: running(lean=20.), level_run, FAST_ELBOW, .1, (.14, .5), (.1, 0, -.1), (0, 0, -.2), (0, 0, -.1), (-.19, .81, -.63))

# ---------------------------------------------------------------- the shot. It goes through the whole man: tube, shoulder, head, chest, hips, the right foot, and what he holds comes after
# Braced: a long step back with the right foot, which takes the weight on a bent knee; the left one stands where it stood when he took aim, its leg stretched against the next push.
BRACED = {**AIM, 'hips.place': (-1.95, -.5, 6.55), 'hips.turn': (-38, 2, 0), 'back.turn': (8, 7, 2), 'look.turn': (0, 5, 11), 'knee_r.out': 6, 'knee_l.out': 2}
BRACED_FEET = (AIM_FEET[0], (-4.85, -2.3, -76))
BRACED_SIGHT = to_sight(BRACED, BRACED_FEET, TUBE_EYE, NEAR)

SADDLE = V(-3.55, -.95, .1)                                                                                # where the tube lies upon the shoulder, in its own space
class OnShoulder(Hold):
    """The tube upon his shoulder: it goes where the chest goes, and points where it is told, whatever the chest does. at: the saddle in the space of the chest; kick: the way that the tube slides along and upon the shoulder, in its own space; points: its turn in the world."""
    def __init__(s, at, kick, points): s.space, s.at, s.kick, s.points, s.x, s.z = 'chest', np.asarray(at, float), kick, points, V(1, 0, 0), V(0, 0, 1)
    def world(s, where, n):
        p, r = where['chest']; return p + mul(r, np.broadcast_to(s.at, (n, 3))) - mul(s.points, SADDLE - s.kick), s.points
def saddle(hold): z = unit(hold.z); y = unit(np.cross(z, hold.x)); return hold.at + np.stack([np.cross(y, z), y, z], -1) @ SADDLE

def between(a, b, w):
    """A hold on its way from one to another in the same space: w of it in each picture."""
    A, B = (np.stack([np.cross(unit(np.cross(h.z, h.x)), unit(h.z)), unit(np.cross(h.z, h.x)), unit(h.z)], -1) for h in (a, b)); R = part_way(np.repeat(A[None], len(w), 0), np.repeat(B[None], len(w), 0), w); return Hold(a.space, a.at + (b.at - a.at) * w[:, None], R[:, :, 0], R[:, :, 2])
def struck(t, *keys, hard=3.):
    """A curve through (time, value) that leaves the first one at once, as what is hit does: its largest step is the first. hard: how much faster than the straight line to the second key, 3 at most."""
    k = np.array([a for a, _ in keys], float); v = np.array([b for _, b in keys], float); v = v[:, None] if v.ndim == 1 else v; h, d = k[1] - k[0], v[1] - v[0]; s = np.clip((t - k[0]) / h, 0, 1)[:, None]
    first = v[0] + d * (hard * s * (1 - s) ** 2 + s * s * (3 - 2 * s)); rest = curve(list(zip(k[1:], v[1:])), t); y = np.where((t < k[1])[:, None], first, rest); return y if np.ndim(keys[0][1]) else y[:, 0]
turned = lambda a: turn(a[:, 0], a[:, 1], a[:, 2])
def ahead_of_his_goggles(t): return np.interp(t, (0, 1 / RATE, 2 / RATE, .13), (0, 1, .5, 0))[:, None] * V(.4, 0, .08)             # in the first pictures of a shot the sight flies up before the head does: so far ahead his goggles stay out of it

def dangles(m, out=1.):
    """Bag and pack come after what the hips do, swing past and settle; over the bent knee the bag is pushed outwards, `out` of it in each picture."""
    h = m.of('hips.place'); late = np.stack([spring(h[:, k], 2.7, .22, m.loop) for k in (0, 1, 2)], -1) - h; one = 0 * m.t + 1
    m.set('bag.turn', np.stack([0 * one, np.clip(-20 * late[:, 0], -30, 24), np.clip(20 * late[:, 1], -20, 20) - 40 * out * one], -1)); return m.set('pack.turn', np.stack([0 * one, np.clip(-5 * late[:, 0] - 5 * late[:, 2], -9, 7), 0 * one], -1))
def strained(m, since, from_=0.):
    """He stands braced with the heavy tube and is not still: he breathes hard after the push, his weight works between the knees, the tube sinks a little and is lifted again. since: seconds since he was hit, so that one movement takes it over from the other. Returns how the tube sinks."""
    p = 2 * np.pi * .75 * (since - 1.); on = soft((since - from_) / .25) if from_ else 1. + 0 * since; b = np.sin(p) * on; c = np.sin(p / 3 + .9) * on; d = np.sin(p - 1.1) * on
    m.add('back.turn', np.stack([.9 * c, -2.2 * b, .7 * c], -1)).add('hips.place', np.stack([.10 * c, .05 * c, .09 * b - .05 * c], -1)).add('shoulder_l', np.stack([4.5 * b, 0 * b], -1)).add('shoulder_r', np.stack([3 * b, 0 * b], -1)).add('hips.turn', np.stack([1.1 * c, .6 * b, 0 * b], -1)).add('look.turn', np.stack([-.8 * c, .9 * d, .6 * c], -1))
    return np.stack([.8 * c, 2.2 * d + 1.2 * c, .8 * d], -1)
def tube_fire(seconds=1.):
    """The first shot, from `aim`. It leaves in the first picture. The tube jumps and its mouth flies up, his head is thrown back and to the left a moment later than the sight, the shoulder drags chest and hips round after it; he loses his footing and catches himself a long
    step behind, sinks into that knee, and the heavy tube swings down and is caught."""
    m = tube(seconds, AIM).feet((AIM_FEET[0],), (AIM_FEET[1], (.07, .37, *BRACED_FEET[1], .55)), dict(l=[(0, 0), (.1, 0), (.36, -17), (.56, 0)], r=[(0, 0), (.1, 8), (.3, 24), (.38, 30), (.52, 0)])); t = m.t; w = softer((t - .1) / .6); K = lambda *q, **k: struck(t, *q, **k); b = BRACED; o = (0, 0, 0)
    m.add('foot_r.turn', -30 * np.sin(np.pi * np.clip((t - .08) / .28, 0, 1)) ** 2, 0)                          # it comes down turned far out, and the heel follows
    m.ch['hips.place'] = K((0, AIM['hips.place']), (.1, (-.62, -.12, 6.95)), (.3, (-2.1, -.42, 6.55)), (.46, (-2.8, -.58, 6.1)), (.72, (-2.0, -.52, 6.62)), (1., b['hips.place']), hard=1.6)
    m.ch['hips.turn'] = K((0, AIM['hips.turn']), (.1, (-29, -2, 1)), (.26, (-50, -6, 2)), (.44, (-54, -3, 2)), (.72, (-40, 3, 0)), (1., b['hips.turn']), hard=1.5)
    m.ch['back.turn'] = K((0, AIM['back.turn']), (.11, (-9, -16, -7)), (.27, (-5, -10, -5)), (.46, (8, 16, 1)), (.68, (10, 10, 3)), (1., b['back.turn']))
    m.ch['look.turn'] = K((0, AIM['look.turn']), (.17, (30, -45, -30)), (.27, (26, -38, -27)), (.38, (11, -18, -6)), (.52, (-3, 8, 9)), (.7, (-1, 4, 11)), (1., b['look.turn']), hard=2.1)
    m.add('shoulder_r', K((0, (0, 0)), (.08, (10, -15)), (.3, (4, -6)), (.48, (-7, 3)), (.72, (0, 0)), (1., (0, 0)))).add('shoulder_l', K((0, (0, 0)), (.1, (9, 9)), (.45, (-4, 2)), (.72, (0, 0)), (1., (0, 0))))
    kick = K((0, o), (.09, (.15, 0, .25)), (.24, (.2, 0, .3)), (.45, (.4, 0, -.05)), (.66, (.1, 0, .0)), (.85, o), (1., o)) + ahead_of_his_goggles(t); way = K((0, o), (.12, (-10, -27, 13)), (.25, (-10, -20, 9)), (.47, (1, 13, -4)), (.68, (-1, -4.5, 1)), (.88, o), (1., o)) + strained(m, t, .55)
    dangles(m, soft((t - .1) / .2)); A, B = saddle(TO_SIGHT), saddle(BRACED_SIGHT); return m.hold('weapon', OnShoulder(A + (B - A) * w[:, None], kick, turned(way))).hold('hand_l', LEFT).hold('hand_r', RIGHT)

def braced(seconds, loop=False): return tube(seconds, BRACED, loop).feet((BRACED_FEET[0],), (BRACED_FEET[1],)).hold('weapon', BRACED_SIGHT).hold('hand_l', LEFT).hold('hand_r', RIGHT)
def tube_brace(seconds=4.):
    """He stands braced and aims on."""
    m = braced(seconds, True); way = strained(m, m.t + 1.); dangles(m); return m.hold('weapon', OnShoulder(saddle(BRACED_SIGHT), 0 * way, turned(way)))
# Three further shots, each with its own way to hit him: what is added to the pose, by the time. The first drives him back and down; the second wrenches him round to the right and deep into the knee; the third lifts him: his left foot leaves the ground and stamps down again.
FURTHER = [
    dict(left=[(0, 0), (.04, 0), (.17, -24), (.34, 0)], right=[(0, 0), (.05, 0), (.14, 16), (.27, 0)], hips=((.18, (-1.05, -.2, -.62)), (.3, (-.75, -.15, -.5)), (.5, (.08, 0, .03))), hips_turn=((.15, (-13, -5, 2)), (.32, (-6, 1, 0)), (.52, (1, 1, 0))), back=((.1, (-11, -17, -8)), (.22, (-7, -6, -4)), (.36, (4, 9, 1)), (.55, (1, 1, 0))),
         look=((.14, (26, -46, -32)), (.22, (22, -37, -27)), (.31, (8, -15, -8)), (.42, (-4, 6, 2)), (.55, (0, 0, 0))), kick=((.08, (.18, 0, .25)), (.18, (.2, 0, .28)), (.34, (.45, 0, -.05)), (.5, (.05, 0, 0))), way=((.1, (-9, -27, 12)), (.19, (-8, -19, 8)), (.35, (1, 11, -3)), (.5, (-.5, -2.5, .5)))),
    dict(left=[(0, 0), (.04, 0), (.17, -12), (.34, 0)], right=[(0, 0), (.05, 0), (.15, 32), (.33, 0)], hips=((.2, (-.7, -.6, -1.05)), (.34, (-.5, -.4, -.85)), (.56, (.04, .05, .05))), hips_turn=((.17, (-27, 0, 4)), (.36, (-14, 4, 0)), (.58, (2, 1, 0))), back=((.12, (-17, -10, -6)), (.25, (-12, -3, -2)), (.42, (6, 10, 1)), (.6, (1, 1, 0))),
         look=((.16, (38, -40, -24)), (.25, (33, -33, -24)), (.36, (12, -14, -9)), (.48, (-5, 7, 2)), (.62, (0, 0, 0))), kick=((.1, (.3, -.2, .3)), (.22, (.35, -.25, .35)), (.4, (.5, -.05, -.05)), (.56, (.05, 0, 0))), way=((.12, (-19, -21, 14)), (.22, (-18, -18, 9)), (.41, (3, 12, -4)), (.57, (-1, -3, .5)))),
    dict(left=[(0, 0), (.05, 14), (.16, 20), (.27, -16), (.36, 0)], right=[(0, 0), (1., 0)], lift=.85, hips=((.13, (-.75, .05, .12)), (.24, (-.95, .1, -.1)), (.38, (-.3, 0, -.62)), (.56, (.04, 0, .04))), hips_turn=((.13, (-4, -11, -5)), (.28, (-3, -4, -3)), (.42, (2, 5, 0)), (.6, (0, 0, 0))), back=((.1, (-4, -21, -10)), (.24, (-2, -12, -8)), (.4, (2, 14, 2)), (.58, (0, 1, 0))),
         look=((.14, (16, -50, -38)), (.24, (18, -41, -32)), (.34, (7, -12, -10)), (.45, (-2, 9, 2)), (.6, (0, 0, 0))), kick=((.08, (.15, 0, .3)), (.2, (.2, 0, .4)), (.38, (.45, 0, -.1)), (.55, (.05, 0, 0))), way=((.1, (-4, -30, 6)), (.2, (-4, -26, 6)), (.39, (0, 15, -2)), (.56, (0, -3.5, 0))))]
def tube_fire_on(which=0, seconds=1.):
    """A further shot, while he stands braced. It is told within half a second: by then he has caught the tube again. There are three, so that shots one behind the other are no loop."""
    f = FURTHER[which]; (x, y, a), right = BRACED_FEET; up = f.get('lift'); m = braced(seconds).feet(((x, y, a), *([(.03, .33, x, y, a, up)] if up else [])), (right,), dict(l=f['left'], r=f['right'])); t = m.t; o = (0, 0, 0)
    K = lambda q, hard=3., o=o: struck(t, (0, o), *q, (q[-1][0] + .22, o), (1.01, o), hard=hard); m.add('hips.place', K(f['hips'], 2.)).add('hips.turn', K(f['hips_turn'], 2.)).add('back.turn', K(f['back'])).add('look.turn', K(f['look'], 2.2))
    m.add('shoulder_r', K(((.08, (10, -15)), (.34, (-5, 3)), (.55, (0, 0))), o=(0, 0))).add('shoulder_l', K(((.1, (8, 9)), (.34, (-3, 2)), (.55, (0, 0))), o=(0, 0)))
    way = K(f['way']) + strained(m, t, .45); dangles(m); return m.hold('weapon', OnShoulder(saddle(BRACED_SIGHT), K(f['kick']) + ahead_of_his_goggles(t), turned(way)))
def tube_recover(seconds=1.2):
    """Behind the last shot: the weight goes ahead onto the left leg, the right foot comes up beside it, the tube sinks from his eye, he lets go of his breath, and takes aim again."""
    m = tube(seconds, BRACED).feet((AIM_FEET[0],), (BRACED_FEET[1], (.14, .58, *AIM_FEET[1], .7)), dict(l=[(0, 0)], r=[(0, 0), (.14, 14), (.3, 10), (.5, 0)])); t = m.t; k = lambda *q: curve(q, t); w = softer((t - .12) / .6); A = AIM; o = (0, 0, 0)
    m.ch['hips.place'] = k((0, BRACED['hips.place']), (.1, (-2.05, -.55, 6.4)), (.5, (.12, .12, 7.0)), (.72, (-.1, -.05, 7.42)), (.92, (-.22, -.12, 7.1)), (1.2, A['hips.place'])); m.ch['hips.turn'] = k((0, BRACED['hips.turn']), (.45, (-20, 9, -2)), (.72, (-18, 1, 1)), (1.05, A['hips.turn']), (1.2, A['hips.turn']))
    m.ch['back.turn'] = k((0, BRACED['back.turn']), (.1, (10, 12, 2)), (.42, (2, 15, 0)), (.7, (2, -6, -2)), (.95, (4, 8, 2)), (1.2, A['back.turn'])); m.ch['look.turn'] = k((0, BRACED['look.turn']), (.35, (3, 9, 6)), (.68, (10, -7, 0)), (.92, (2, 7, 8)), (1.2, A['look.turn']))
    m.set('knee_r.out', 6 + 2 * w).set('knee_l.out', 2 + 2 * w); up = k((0, 0.), (.4, 0.), (.7, 1.), (.95, -.5), (1.2, 0.))[:, 0]; m.add('shoulder_l', np.stack([10 * up, -3 * up], -1)).add('shoulder_r', np.stack([8 * up, -3 * up], -1))
    kick = k((0, o), (.3, (.1, 0, .05)), (.7, (.4, 0, .15)), (.98, (.05, 0, 0)), (1.2, o)); way = k((0, o), (.3, (3, 6, 0)), (.7, (6, 13, -3)), (1., (0, -2, 0)), (1.2, o))
    dangles(m, 1 - softer((t - .4) / .6)); a, b = saddle(BRACED_SIGHT), saddle(TO_SIGHT); return m.hold('weapon', OnShoulder(a + (b - a) * w[:, None], kick, turned(way))).hold('hand_l', LEFT).hold('hand_r', RIGHT)

# ---------------------------------------------------------------- up to the eye and down again: one foot is set and then the other
def on_the_way(m, a, b, w):
    """The pose a on its way to b: w in each picture."""
    for n in {**a, **b}: x, y = (np.asarray(q.get(n, STAND[n]), float) for q in (a, b)); m.ch[n] = x + (y - x) * (w[:, None] if x.ndim else w)
    return m
def tube_raise(seconds=.6):
    """From `stand` to `aim`: the left foot goes ahead, the weight onto it, the right one is set behind, and the sight comes down before his eye."""
    m = tube(seconds, STANDS).feet((EASE_FEET[0], (.02, .24, *AIM_FEET[0], .4)), (EASE_FEET[1], (.2, .46, *AIM_FEET[1], .4))); t = m.t; on_the_way(m, STANDS, AIM, soft(t / .5)); k = lambda *q: curve(q, t); o = (0, 0, 0)
    m.add('hips.place', k((0, o), (.14, (.1, -.08, -.1)), (.32, (.12, .18, -.16)), (.5, (0, 0, -.1)), (.6, o))).add('back.turn', k((0, o), (.2, (0, 4, 0)), (.44, (0, 3, 0)), (.6, o))); u = soft(t / .48)
    return m.hold('weapon', moved(between(ON_SHOULDER, TO_SIGHT, u), k((0, o), (.28, (0, -.12, .32)), (.5, o), (.6, o)))).hold('hand_l', BELOW, (.1, .38, LEFT, (.1, .6, -.2))).hold('hand_r', RIGHT)
def tube_lower(seconds=.9):
    """From `aim` to `stand`: the tube off his eye and onto the shoulder, the right foot beside the left, which is set back, and his weight settles."""
    m = tube(seconds, AIM).feet((AIM_FEET[0], (.36, .62, *EASE_FEET[0], .35)), (AIM_FEET[1], (.1, .38, *EASE_FEET[1], .45))); t = m.t; on_the_way(m, AIM, STANDS, soft((t - .05) / .65)); k = lambda *q: curve(q, t); o = (0, 0, 0)
    m.add('hips.place', k((0, o), (.22, (.15, .2, -.05)), (.48, (0, -.22, -.08)), (.68, (0, .05, -.16)), (.9, o))).add('back.turn', k((0, o), (.3, (0, 4, 0)), (.68, (0, 5, 0)), (.9, o))).add('look.turn', k((0, o), (.25, (6, -4, 0)), (.6, (4, 3, 0)), (.9, o)))
    u = soft((t - .04) / .6); return m.hold('weapon', moved(between(TO_SIGHT, ON_SHOULDER, u), k((0, o), (.3, (0, -.12, .36)), (.68, (0, -.02, -.06)), (.9, o)))).hold('hand_l', LEFT, (.22, .7, BELOW, (.2, .7, -.3))).hold('hand_r', RIGHT)
def tube_take_aim(seconds=.55):
    """Out of the run to `aim`: the strap slips off his shoulder while the tube goes up past it, the hands change from the handle to the grips."""
    low = {**AIM, 'hips.place': (.25, .1, 7.0), 'hips.turn': (-6, 7, 0), 'back.turn': (4, 9, 0), 'look.turn': (0, 5, 0), 'elbow_r': ELBOW}; m = tube(seconds, low).feet((AIM_FEET[0],), ((-.5, -.95, -20), (0., .24, *AIM_FEET[1], .5)), dict(l=[(0, -14), (.1, 0)], r=[(0, 0)])); t = m.t; on_the_way(m, low, AIM, soft(t / .42)); k = lambda *q: curve(q, t); o = (0, 0, 0)
    m.add('hips.place', k((0, o), (.2, (0, 0, -.2)), (.36, (0, 0, .06)), (.55, o))).add('back.turn', k((0, o), (.16, (-7, 0, 5)), (.34, (2, -3, -2)), (.55, o)))
    m.about['worn'] = 1 - soft((t - .02) / .3); shrug(m, .02, .3, False); return m.hold('weapon', SLUNG_RUN, (.02, .44, TO_SIGHT)).hold('hand_l', AGAINST, (.06, .34, LEFT)).hold('hand_r', FROM_BELOW, (.13, .37, RIGHT, (0, -.1, 0)))
def tube_halt(seconds=.9):
    """Out of walking or running to `stand`: he comes up, sets the right foot beside the left, shrugs the strap off and has the tube on his shoulder."""
    low = {**STANDS, 'hips.place': (.2, .05, 7.25), 'hips.turn': (-6, 5, 0), 'back.turn': (4, 7, 0), 'look.turn': (0, 4, 0), 'elbow_r': ELBOW}; m = tube(seconds, low).feet((EASE_FEET[0],), ((-1.1, -.95, -14), (.02, .3, *EASE_FEET[1], .5)), dict(l=[(0, -12), (.1, 0)], r=[(0, 20), (.06, 0)])); t = m.t; on_the_way(m, low, STANDS, soft(t / .6)); k = lambda *q: curve(q, t); o = (0, 0, 0)
    m.add('hips.place', k((0, o), (.22, (.12, 0, -.22)), (.5, (-.05, 0, .04)), (.7, (0, 0, -.06)), (.9, o))).add('back.turn', k((0, o), (.18, (-4, 5, 5)), (.46, (2, -5, -2)), (.7, (0, 2, 0)), (.9, o)))
    m.key('elbow_l', (0, None), (.3, (.2, .92, -.62)), (.7, None), (seconds, None)); m.about['worn'] = 1 - soft((t - .12) / .34); shrug(m, .12, .46, False); return m.hold('weapon', SLUNG_RUN, (.06, .62, ON_SHOULDER, (.15, 0, 0))).hold('hand_l', AGAINST, (.16, .4, Loose('chest', (2.5, 2.1, .1))), (.38, .66, BELOW, (.1, .1, .1))).hold('hand_r', FROM_BELOW, (.2, .52, RIGHT, (0, -.25, -.25)))

# ---------------------------------------------------------------- a new tube
BAR = lambda bone, x=(0, 0, -1), high=1.13: Hold(bone, (0, 0, high), x, (1, 0, 0))                              # the right hand on the handle of a tube, from above or from its side
def thrown(m, bone, at, lies=1.9, sinks=.85, deep=4.4):
    """What flies out of his hand at the time `at` while `bone` is where it was: it goes on as that was going, falls, turns over a little and lies there, and then the ground takes it, slowly at first and faster and faster, so that nothing of it is left lying."""
    m.solve(); i = int(round(at * RATE)); P, R = m.W[bone]; C, c = m.W['chest'][1][i], m.W['chest'][0][i]; h, H_ = m.W['hand_r'][0], m.W['hand_r'][1] @ SKELETON.turn['weapon']; g = h + mul(m.W['hand_r'][1], SKELETON.way('hand_r', 'weapon')); del m.W
    p0, R0 = P[i], R[i]; v = (P[i] - P[i - 2]) * RATE / 2; s = np.maximum(m.t - i / RATE, 0); high = .61; end = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(p0[2] - high, .01))) / G; air = np.minimum(s, end); on = s - air
    hop = np.maximum(1.1 * np.sin(np.clip(on / .24, 0, 1) * np.pi), 0) * .35; z = p0[2] + v[2] * air - G * air ** 2 / 2 + hop - deep * np.clip((on - lies) / sinks, 0, 1) ** 2.4; way = air + .25 * (1 - np.exp(-on / .25)); yaw = np.degrees(np.arctan2(R0[1, 0], R0[0, 0])); flat = turn(yaw - 24 * way, 0, 90. + 0 * s)
    Q = part_way(np.repeat(R0[None], m.n, 0), flat, soft(s / (end + .1))) @ turn(0, 9 * np.exp(-on / .12) * np.sin(on * 22) * (on > 0), 0); before = (np.arange(m.n) <= i)[:, None]; Q = np.where(before[..., None], R, Q)
    hand = Hold('chest', back(C) @ (g[i] - c) + .05 * (1 - np.exp(-s / .05))[:, None] * (back(C) @ (g[i] - g[i - 2]) * RATE / 2), back(C) @ H_[i][:, 0], back(C) @ H_[i][:, 2])          # the hand that let it go swings on a little
    return Hold('ground', np.where(before, P, np.stack([p0[0] + v[0] * way, p0[1] + v[1] * way, z], -1)), Q[:, :, 0], Q[:, :, 2]), (np.arange(m.n) > i) * (on < lies + sinks), hand
def by_its_handle(t, hand, points, handle, space='chest'):
    """A tube that hangs from his fist by its handle: keys of where the handle is, where the mouth points and where the handle looks, in the space of a bone."""
    at, x, z = (curve(k, t) for k in (hand, points, handle)); x = unit(x); z = unit(z - x * (x * z).sum(-1, keepdims=True)); return Hold(space, at - 1.13 * z, x, z)
GRIP = [(0, -40), (2.7, -40), (3.2, -80), (3.5, -75), (3.82, 15), (4.06, 33), (6.5, 33)]
def round_the_bar(t, keys):
    """The right fist on the handle of `load`: keys of how far it has turned round it, 90 from below and -90 from above."""
    a = np.radians(curve(keys, t)[:, 0]); return Hold('load', (0, 0, 1.13), np.stack([0 * a, -np.cos(a), np.sin(a)], -1), (1, 0, 0))
def tube_load(seconds=6.5):
    """In the quiet: down from the shoulder, the right hand takes the empty tube by its handle, turns it loose and draws it off the sight; it drops into its strap, and by that he swings it behind his back and lets it fly. With that swing he goes down on his haunches: another one lies in the sand
    beside his right foot, where nobody has seen it. He tears it out by its handle, its whole weight hangs from his arm, he leans against it, comes up with it and lets it swing round his right side, steps under it with the right foot and catches it with a bent knee; the sight goes on, both hands
    heave it up, the shoulder gives way below it, and he lets go of his breath.
    `load` is the old one until it flies. Then that is `other`, and `load` is not there until he pulls: then it is the new one, still below the ground."""
    m = tube_stand(seconds, True); T = m.seconds; H = Hold; t = m.t; o = (0, 0, 0); dip = lambda *q: curve([*q, (T, o)], t); lie = V(*LIE_TUBE['load'])
    gone, grasp, pulls, caught, on, there = 1.9, 2.5, 2.6, 3.72, 3.96, 4.25                                  # the old one flies; his hand closes round the handle of the new one; it comes out of the sand; its weight is before him; it meets the sight; it is fast
    m.feet((EASE_FEET[0],), (EASE_FEET[1], (3.14, 3.48, .95, -2.0, -34, .55), (5.4, 5.72, *EASE_FEET[1], .4)), dict(l=[(0, 0), (2.1, 0), (2.46, 10), (3.1, 12), (3.6, 0), (T, 0)], r=[(0, 0), (2.1, 0), (2.44, 16), (2.8, 10), (3.14, 0), (T, 0)]))
    m.add('hips.place', dip((0, o), (.6, (.05, .1, -.22)), (1.3, (-.05, .1, -.2)), (1.62, (.0, .2, -.36)), (1.95, (-.05, .15, -.3)), (2.2, (-.1, -.1, -2.0)), (2.46, (-.15, -.4, -4.4)), (2.62, (-.1, -.25, -4.2)), (2.85, (0, .1, -3.0)), (3.12, (.1, .45, -1.5)), (3.45, (.04, .1, -.5)), (caught, (.12, -.26, -1.15)), (4.1, (.04, -.1, -.52)), (4.48, (0, -.05, -.86)), (4.86, (.06, -.05, .02)), (5.08, (.02, -.05, .04)), (5.26, (-.02, -.12, -.5)), (5.6, (0, 0, -.06)), (6.05, (0, 0, -.1)), (6.4, o)))
    m.add('hips.turn', dip((0, o), (.6, (4, 2, 0)), (1.25, (-4, 2, -1)), (1.55, (2, 2, 2)), (1.95, (-20, 2, 2)), (2.46, (-34, 16, 4)), (2.64, (-33, 18, 2)), (3.12, (-14, 8, -10)), (3.45, (8, 3, -6)), (caught, (10, -1, 2)), (4.1, (5, 3, 1)), (4.48, (2, 9, 0)), (4.86, (0, -4, 1)), (5.26, (-2, 4, 4)), (5.7, o)))
    m.add('back.turn', dip((0, o), (.6, (4, 9, 2)), (1.25, (-4, 10, 1)), (1.55, (2, 10, -4)), (1.95, (-26, 6, 6)), (2.46, (-34, 42, 16)), (2.64, (-33, 42, 11)), (2.86, (-27, 33, 0)), (3.12, (-15, 18, -11)), (3.45, (6, 7, -9)), (caught, (8, -5, -1)), (4.1, (6, 10, 0)), (4.48, (4, 17, 0)), (4.86, (0, -8, 0)), (5.08, (0, -7, 0)), (5.26, (0, 8, 4)), (5.65, (0, -5, 0)), (6.1, (0, 4, 0)), (6.45, o)))
    m.add('look.turn', dip((0, o), (.5, (-6, 24, 0)), (1.2, (-22, 27, 3)), (1.65, (-44, 26, 4)), (1.95, (-62, 20, 4)), (2.36, (-66, 44, 4)), (2.64, (-62, 43, 4)), (3.15, (-46, 32, 0)), (3.5, (-10, 30, 0)), (4, (-8, 30, 0)), (4.45, (-6, 27, 0)), (4.86, (-2, 0, 0)), (5.26, (-6, 9, 5)), (5.65, (-2, -8, 0)), (6.1, (0, 8, 0)), (6.45, o)))
    m.add('shoulder_r', curve([(0, (0, 0)), (1.95, (0, 0)), (2.46, (-12, 4)), (2.66, (-16, 2)), (3.15, (-10, 4)), (3.5, (-5, 8)), (caught, (-9, 4)), (4.2, (0, 0)), (4.8, (8, 0)), (5.27, (-11, 2)), (5.6, (3, -3)), (6.1, (-2, 0)), (T, (0, 0))], t))
    m.add('shoulder_l', curve([(0, (0, 0)), (4.5, (0, 0)), (4.9, (9, 3)), (5.27, (-3, 0)), (5.65, (7, -3)), (6.1, (-4, 0)), (T, (0, 0))], t))
    down = soft((t - 2.05) / .35) * soft((3.3 - t) / .5); m.add('bag.turn', dip((0, o), (1.2, o), (1.57, (0, 0, -12)), (2.1, (0, 0, -10)), (2.5, (0, 0, -25)), (3.8, (0, 0, -40)), (4.6, (0, 0, -30)), (5.4, (0, 0, -28)), (5.8, o)))
    wob = 1.6 * knock(t, 1.14, 2.2, .4) - 1.6 * knock(t, caught, 2.2, .4) - 2.6 * knock(t, on, 2.6, .4) - 1.2 * knock(t, there, 3, .4); low = moved(SLUNG_LOAD, np.stack([0 * wob, .03 * wob, .05 * wob], -1), turn(wob, wob, 0)); grip = H('weapon', (-.06, 1.39, -.05), (1.27, .22, -.23), (-.48, .17, .89)); reach = V(0, .5, 0) * (soft((t - .4) / .3) * soft((4.52 - t) / .25))[:, None] + down[:, None] * V(.6, .8, .8)
    m.hold('weapon', ON_SHOULDER, (.05, .78, moved(low, reach), (1.56, -1.95, .11)), (4.58, 5.3, ON_SHOULDER, (.08, -1.48, -.76)))
    m.hold('hand_l', BELOW, (.05, .32, Loose('chest', (2.3, 1.9, -.2))), (.5, .95, grip, (1.69, 1.19, .03)), (4.24, 4.54, moved(BELOW, turn_=turn(40)), (-.41, .72, -.66)), (4.6, 5.15, BELOW))
    m.key('elbow_r', (0, None), (.6, ELBOW), (1.6, ELBOW), (2.2, (-.9, -1.2, .1)), (2.7, (-.6, -1.2, -.3)), (3.5, ELBOW), (4.6, ELBOW), (5.25, None), (T, None)).key('elbow_l', (0, None), (.5, (0, .55, -.71)), (4.5, (-.1, .8, -.6)), (5.2, None), (T, None))
    take = BAR('load', (0, -0.73, 0.68)); slip = BAR('load', (0, -0.88, 0.47), 2.4); new = round_the_bar(t, GRIP)
    free = H('weapon', lie); loose = H('weapon', lie, (1, 0, 0), (0, .35, .94)); off = H('weapon', lie + V(-2.47, -1.03, 0.41), (1, 0, .08), (0, .35, .94)); dropped = H('chest', (1.01, -3.81, -2.29), (.93, .3, .14), (.21, -.5, .76)); flung = H('chest', (-4.46, -1, -2.04), (-.21, -.88, .2), (.52, -.17, .86))
    parts = [(1.05, 1.15, loose), (1.15, 1.5, off, (.58, .23, -.15)), (1.48, 1.68, dropped), (1.62, 2.1, flung, (-2.28, -2.29, .17))]; hands = [(.17, .6, take, (.47, 2.25, -.41)), (1.5, 1.68, slip)]
    m.hold('load', free, *parts).hold('hand_r', RIGHT, *hands); old, seen, open_ = thrown(m, 'load', gone); then = gone + .01, gone + .03
    torn = by_its_handle(t, [(grasp, (-1.2, -4.0, -.06)), (pulls, (-1.2, -4.0, -.04)), (2.74, (-1.15, -3.95, 1.2)), (2.88, (-.9, -3.85, 2.7)), (3.0, (-.5, -3.65, 4.1)), (3.12, (0, -3.65, 5.2)), (3.26, (.6, -3.7, 6.0)), (3.44, (1.4, -3.65, 6.6))], [(grasp, (.80, -.60, -.0)), (pulls + .02, (.8, -.6, -.01)), (2.74, (.8, -.58, -.16)), (2.94, (.83, -.54, -.26)), (3.2, (.93, -.3, -.32)), (3.44, (.95, .1, -.3))], [(grasp, (.0, .1, 1)), (2.94, (.1, .3, .95)), (3.3, (.15, .3, .95))], 'ground')
    swing = by_its_handle(t, [(3.4, (1.3, -3.1, -3.15)), (caught, (2.8, -2.3, -2.0)), (3.9, (2.9, -2.1, -1.1))], [(3.4, (.98, .1, -.2)), (caught, (.55, .8, .02)), (3.9, (.42, .9, .1))], [(3.4, (.15, .3, .95)), (caught, (.2, .2, .95)), (3.9, (.2, 0, 1))])
    m.hold('load', free, *parts, (*then, torn), (3.26, 3.54, swing), (3.6, 3.86, off), (3.8, on, loose), (on + .1, there, free))
    m.hold('hand_r', RIGHT, *hands, (*then, open_), (1.97, grasp, new, (.3, -1.6, .5)), (4.76, 5.18, RIGHT, (.64, 2.74, -.31))).key('fist_r', (0, None), (.15, None), (.35, .15), (.65, .9), (1.86, .9), (1.94, .25), (2.3, .2), (grasp + .03, .95), (4.8, .9), (4.96, .2), (5.25, None), (T, None))
    i, comes = (int(round(a * RATE)) for a in (gone, pulls)); k = np.arange(m.n); m.about.update(by_hand=soft((t - 1.46) / .06) * (k <= i), anew=i + 1)
    for b in ('load', 'strap', 'strap2', 'strap3'): m.ch[b + '.size'] = np.where((k > i) & (k < comes), 0., 1.)
    m.hold('other', old).set('other.size', seen); return m

# ---------------------------------------------------------------- the strap. It hangs on two rings of the tube, and its quarters on bones of their own: `strap` behind, `strap2`, `strap3` (Javelin.strap of weapons.py says how it lies at rest)
STRAP_REST = lambda t: np.stack([-3.47 + 5. * t, -.50 - .48 * t * (1 - t), -.24 - 1.05 * (4 * t * (1 - t)) ** .8], -1)
# Over his right shoulder, in the space of the chest: behind it beside the pack, upon it near the neck, and before the chest; and where it is pressed to there
# On its way there it goes over his hand and up his arm: where its middle is when `worn` is that much
ALONG = (0., .16, .32, .5, .68, .84, 1.)
WORN = np.array([(-1.32, -1.5, 1.05), (.02, -1.14, 2.36), (1.5, -.72, 1.0)]); PRESSED = np.array([(1, .25, -.1), (.1, .1, -1), (-1, 0, -.15)])
WEBS = (6.9, 10.2)                                                                                          # how long it is when it hangs loose, and over the shoulder
BODY = [('hips', (-.1, .5, .1), 'chest', (-.05, .5, 1.2), 1.3), ('hips', (-.1, -.5, .1), 'chest', (-.05, -.5, 1.2), 1.3), ('pack', (-.3, 0, -.8), 'pack', (-.3, 0, .7), .95), ('arm_r', (0, 0, 0), 'forearm_r', (0, 0, 0), 1.1), ('forearm_r', (0, 0, 0), 'hand_r', (0, 0, 0), .85), ('leg_r', (0, 0, 0), 'shin_r', (0, 0, 0), .85), ('shin_r', (0, 0, 0), 'foot_r', (0, 0, 0), .6), ('leg_l', (0, 0, 0), 'shin_l', (0, 0, 0), .85), ('head', (0, 0, .5), 'head', (0, 0, 1.3), 1.25)]
def strap(m, worn=0., wind=0., by_hand=None):
    """What the strap does while he does all that: a cord with weight that is drawn along by the tube, falls, swings, is stopped by him and by the ground, and is held by the shoulder where `worn` is 1, lies with its middle on the arm between hand and shoulder where it is less, hangs from the tube where it is 0 (for each picture), and is held in its middle by his right hand as far as `by_hand` says."""
    if not hasattr(m, 'W'): m.solve()
    by_hand = m.about.get('by_hand', 0 * m.t) if by_hand is None else by_hand; fist = m.W['hand_r'][0] + mul(m.W['hand_r'][1], SKELETON.way('hand_r', 'weapon'))
    W, n, N = m.W, m.n, 17; worn = np.broadcast_to(np.asarray(worn, float), (n,)); t = np.linspace(0, 1, N); (lp, lR), (cp, cR) = W['load'], W['chest']; A, B = (lp + mul(lR, STRAP_REST(k)) for k in (0., 1.)); pins = cp[:, None] + np.einsum('tij,kj->tki', cR, WORN); quarter = np.array([4, 8, 12])
    away = lambda a, b, p: unit((p - lp) - unit(b - a) * ((p - lp) * unit(b - a)).sum(-1, keepdims=True)); wrist, elbow, top = (W[k][0] for k in ('hand_r', 'forearm_r', 'arm_r')); upper = (elbow + top) / 2; tips = fist + unit(fist - wrist) * .9                 # the side of his arm that is turned away from the tube
    arm = np.stack([tips, fist + away(wrist, fist, fist) * .7, wrist + away(elbow, wrist, wrist) * .8, elbow + away(wrist, top, elbow) * .95, upper + away(elbow, top, upper) * 1.1, top + unit(mul(cR, V(-.1, -.8, 1.))) * 1.1, pins[:, 1]], 1); k = np.clip(np.searchsorted(ALONG, worn, 'right') - 1, 0, len(ALONG) - 2); f = (worn - np.array(ALONG)[k]) / np.diff(ALONG)[k]; i = np.arange(n)
    lies = arm[i, k] * (1 - f)[:, None] + arm[i, k + 1] * f[:, None]
    solid_ = [(top, elbow, 1.25), (elbow, wrist, 1.), (wrist, tips, .8)] + [(W[a][0] + mul(W[a][1], V(*x)), W[b][0] + mul(W[b][1], V(*y)), r + .15) for a, x, b, y, r in BODY[:2]] + [tuple(W['weapon'][0] + mul(W['weapon'][1], V(x, .8, 1.3)) for x in (-.5, .8)) + (.95,)]
    for _ in range(3):                                                       # from one side of the arm to the other it goes round it
        lies = smooth(lies, .02, m.loop)
        for p0, p1, r in solid_: d = p1 - p0; q = lies - p0 - d * np.clip(((lies - p0) * d).sum(1) / (d * d).sum(1), 0, 1)[:, None]; l = np.linalg.norm(q, axis=1); lies = lies + q / np.maximum(l, 1e-6)[:, None] * (np.maximum(r - l, 0) * np.clip((.97 - worn) / .1, 0, 1))[:, None]
    pins[:, 1] = lies; firm = np.stack([soft((worn - .74) / .26), soft(worn / .1), soft((worn - .74) / .26)], -1)[..., None]
    limbs = [(W[a][0] + mul(W[a][1], V(*x)), W[b][0] + mul(W[b][1], V(*y)), r) for a, x, b, y, r in BODY] + [(lp + mul(lR, V(-5.3, 0, 0)), lp + mul(lR, V(5.3, 0, 0)), .6)]; a, b, rad = np.stack([l[0] for l in limbs], 1), np.stack([l[1] for l in limbs], 1), np.array([l[2] for l in limbs])
    low = np.minimum(.07, lp[:, 2] + .2); out = unit(((A + B) / 2 - cp)[0] * V(1, 1, 0)); dt = 1 / RATE / 6; fall = V(0, 0, -G + wind); w_ = np.where(np.arange(N) % (N - 1) == 0, 0., 1.)
    def hold_apart(x, e0, e1):
        d = e1 - e0; s = np.clip(np.einsum('nkj,kj->nk', x[:, None] - e0, d) / np.maximum((d * d).sum(-1), 1e-9), 0, 1); q = x[:, None] - (e0 + d * s[..., None]); far = np.linalg.norm(q, axis=-1); deep = np.maximum(rad - far, 0); return x + (q / np.maximum(far, 1e-6)[..., None] * deep[..., None]).sum(1) * w_[:, None]
    def step_(x, v, i, j, f, slow):
        mix = lambda y: y[i] + (y[j] - y[i]) * f; z = mix(worn); held = mix(firm); long_ = (WEBS[0] + (WEBS[1] - WEBS[0]) * z) / (N - 1); new = x + v * dt + fall * dt * dt; new[0], new[-1] = mix(A), mix(B); P = mix(pins); e0, e1 = mix(a), mix(b)
        for _ in range(9):
            for first in (0, 1):
                k = np.arange(first, N - 1, 2); d = new[k + 1] - new[k]; l = np.linalg.norm(d, axis=1); c = np.maximum(l - long_, 0) / np.maximum(l, 1e-9) / np.maximum(w_[k] + w_[k + 1], 1); new[k] += d * (c * w_[k])[:, None]; new[k + 1] -= d * (c * w_[k + 1])[:, None]
            new[quarter] += (P - new[quarter]) * held; new[N // 2] += (mix(fist) - new[N // 2]) * mix(by_hand)
            if z < .97: new = hold_apart(new, e0, e1)
            new[1:-1, 2] = np.maximum(new[1:-1, 2], mix(low))
        v = (new - x) / dt * (1 - slow); on = new[:, 2] < mix(low) + .01; v[on] *= .7; return new, v
    def at_rest(i):
        x = A[i] + (B[i] - A[i]) * t[:, None] + (out * 1.6 + V(0, 0, -1.6)) * (4 * t * (1 - t))[:, None]; v = x * 0
        for _ in range(360): x, v = step_(x, v, i, i, 0., .03)
        return x, v
    x, v = at_rest(0); anew = m.about.get('anew')                                                            # from the picture `anew` on it is another strap
    turns = 3 if m.loop and m.seconds < 5.2 else 1; X = np.empty((n, N, 3)); X[0] = x
    for _ in range(turns):
        X[0] = x
        for i in range(1, n):
            if i == anew: x, v = at_rest(i)
            else:
                for q in range(6): x, v = step_(x, v, i - 1, i, (q + 1) / 6, .012)
            X[i] = x
    if m.loop: k = min(max(3, n // 4), 12); X[-k:] += (X[0] - X[-1]) * soft((np.arange(k) + 1) / k)[:, None, None]
    X = np.concatenate([smooth(q, .018) for q in (X[:anew], X[anew:])]) if anew else smooth(X, .018, m.loop); m.web = X; rest = STRAP_REST(t); toward = mul(np.swapaxes(cR, -1, -2) * 0 + cR, unit(PRESSED)[:, None])                # the side that lies on him
    for k, (bone, q) in enumerate(zip(('strap', 'strap2', 'strap3'), quarter)):
        T = X[:, q + 2] - X[:, q - 2]; face = unit(lR[:, :, 1] * (1 - worn)[:, None] + toward[k] * worn[:, None]); F = frame(T, face); F0 = frame(rest[q + 2] - rest[q - 2], V(0, 1, 0)); W[bone] = (X[:, q], F @ F0.T)
    m.place_bones(); return m

CARRY['tube'] = dict(base=STANDS, feet=EASE_FEET, weapon=ON_SHOULDER, left=BELOW, right=RIGHT, lie=LIE_TUBE, rest=(90, 1.6),
    aim=AIM, aim_feet=AIM_FEET, sight=TO_SIGHT, run=Hold('chest', (2.0, -.7, -.35), (.62, .72, .12), (-.35, .1, .9)), walk=SLUNG_RUN, slung=SLUNG_LOW, strap=HANDLE)

# ---------------------------------------------------------------- in the quiet
def tube_shift_weight(seconds=6.6):
    """It has been heavy on his shoulder for long: he lets it down into its strap, takes his hand away, pulls the strap from his neck with a thumb, rolls the shoulder twice, and lifts it up again by the handle."""
    m = tube_stand(seconds, True); t = m.t; k = lambda *q: curve(q, t); o = (0, 0, 0); roll = lambda a: np.clip((t - a) / .62, 0, 1); ring = [(np.sin(2 * np.pi * roll(a)) * (roll(a) < 1), 1 - np.cos(2 * np.pi * roll(a))) for a in (2.25, 3.0)]; ahead, up = (sum(q[j] for q in ring) for j in (0, 1)); drop = .18 * knock(t, .82, 1.9, .3)
    m.add('hips.place', k((0, o), (.45, (.05, 0, -.12)), (.85, (0, .12, -.3)), (1.3, (-.05, .22, -.06)), (4.2, (-.05, .26, -.05)), (4.75, (0, .1, -.35)), (5.35, (0, 0, .03)), (5.7, (0, 0, -.1)), (6.2, o), (seconds, o))).add('hips.turn', k((0, o), (1.3, (3, 0, -4)), (4.2, (3, 0, -4)), (5.2, o), (seconds, o)))
    m.add('back.turn', k((0, o), (.5, (3, 7, 3)), (1.3, (0, 1, -4)), (2.2, (0, -2, -5)), (4.0, (0, -1, -5)), (4.7, (2, 10, 2)), (5.3, (0, -3, 0)), (5.9, o), (seconds, o)) + np.stack([-5 * ahead, -2.5 * up, 2 * up], -1)).add('look.turn', k((0, o), (.5, (-8, 16, 0)), (1.3, (-10, 8, 6)), (2.1, (10, -3, -12)), (3.6, (8, -4, -12)), (4.5, (-10, 18, 2)), (5.3, o), (seconds, o)))
    m.add('shoulder_r', np.stack([11 * up, 15 * ahead], -1)); low = moved(SLUNG_LOW, np.stack([0 * t, .1 * drop, -drop + .25 * up], -1), turn(5 * drop + 2 * ahead, 9 * drop, 0)); under_strap = Hold('chest', WORN[2] + V(.42, -.25, .05), (-.11, .96, 1.1), (.02, -.03, 2.08))
    m.hold('weapon', ON_SHOULDER, (.1, .9, low, (2.06, -1.59, .52)), (4.7, 5.5, ON_SHOULDER, (1.69, -1.6, -.08))).hold('hand_r', RIGHT, (.24, .7, HANDLE, (.28, 1.51, -.23)), (1.15, 1.75, under_strap, (.5, -.5, .2)), (3.75, 4.35, HANDLE, (.5, -.5, .2)), (4.9, 5.37, RIGHT, (.12, 1.61, -.49)))
    m.hold('hand_l', BELOW, (.1, .4, Loose('chest', (2.3, 1.9, -.2))), (.75, 1.1, UNDER), (1.3, 1.9, SIDE, (.2, .7, 0)), (4.0, 4.5, UNDER, (.2, .6, 0)), (4.7, 5.0, Loose('chest', (2.3, 1.9, -.2))), (5.15, 5.7, BELOW)); m.key('elbow_r', (0, None), (.7, ELBOW), (1.2, ELBOW), (1.8, (-.2, -.9, -.4)), (3.7, (-.2, -.9, -.4)), (4.3, ELBOW), (4.8, ELBOW), (5.5, None), (seconds, None))
    for h, a, b in (('r', 1.15, 3.9), ('l', 1.3, 4.1)): m.key(f'fist_{h}', (0, None), (a, None), (a + .3, .3), (a + .6, .75 if h == 'r' else .35), (b, .6 if h == 'r' else .35), (b + .5, None), (seconds, None))
    m.about['worn'] = soft((t - .4) / .5) * soft((5.28 - t) / .5); shrug(m, .4, .9); return shrug(m, 4.78, 5.28, False)
OVERHAND = Hold('load', (0, 0, 1.13), (0, 1, 0), (-1, 0, 0))                                                  # the handle from above, the thumb to the rear
def tube_look_about(seconds=8.6):
    """He tips it over his shoulder and sets it upright on its front cap, leans on the other end, looks to the left and over his right shoulder, bends for the handle and has it up again."""
    m = tube_stand(seconds, True); t = m.t; k = lambda *q: curve(q, t); o = (0, 0, 0); tap = .3 * knock(t, 1.22, 2.6, .35)
    m.add('hips.place', k((0, o), (.6, (.25, -.15, -.35)), (1.2, (.2, -.5, -1.9)), (1.9, (.15, -.22, -.1)), (4.4, (.15, -.26, -.07)), (6.2, (.2, -.3, -.3)), (6.8, (.2, -.5, -1.95)), (7.5, (0, 0, -.3)), (7.9, (0, 0, .03)), (8.3, o), (seconds, o))).add('hips.turn', k((0, o), (1.2, (-16, 8, 7)), (2.0, (-4, 2, 5)), (6.1, (-4, 2, 5)), (6.8, (-16, 9, 7)), (7.7, o), (seconds, o)))
    m.add('back.turn', k((0, o), (.6, (-4, 10, 3)), (1.2, (-12, 18, -1)), (2.0, (-6, 4, 5)), (3.0, (6, 4, 4)), (4.4, (-10, 3, 5)), (6.0, (-6, 4, 5)), (6.8, (-12, 20, -1)), (7.5, (0, 5, 0)), (7.9, (0, -3, 0)), (8.3, o), (seconds, o))).add('shoulder_r', np.stack([9 * soft((t - 1.5) / .4) * soft((6.3 - t) / .4), 0 * t], -1)).add('look.turn', k((0, o), (.7, (-20, 24, 0)), (1.3, (-22, 30, -30)), (2.1, (10, 4, 0)), (2.8, (44, 2, -3)), (3.7, (48, 3, -3)), (4.6, (-46, 1, 3)), (5.6, (-50, 3, 3)), (6.4, (-22, 24, 0)), (6.9, (-20, 30, -30)), (7.7, o), (seconds, o)))
    m.add('hips.place', -.14 * soft((t - .8) / .8) * soft((7.2 - t) / .8), 1).add('knee_r.out', -2. * soft((t - .6) / .4) * soft((7.4 - t) / .4))                 # it stands beside his knee and not before it
    stands = Hold('ground', np.stack([2.41 + .02 * tap, -5.19 + 0 * t, 3.16 + .06 * np.abs(tap)], -1), V(.04, .0, -1) + np.stack([.06 * tap, .04 * tap, 0 * tap], -1), V(-.95, -.3, 0)); over = Hold('ground', (2.64, -4.15, 11.49), (0.97, 0.13, -0.54), (-0.54, -0.72, -1.26))
    m.hold('weapon', ON_SHOULDER, (.1, .82, over, (-1.35, 0.60, 2.65)), (.72, 1.25, stands, (-0.16, -1.63, 0.73)), (6.85, 7.35, over, (0.37, -1.66, -0.25)), (7.1, 7.85, ON_SHOULDER, (0.21, 1.24, 2.69))); top = Loose('ground', (2.95, -3.55, 11.2))          # his lower arm lies across the cap, and the hand hangs over
    m.hold('hand_r', RIGHT, (.2, .6, OVERHAND, (.03, -.76, .14)), (1.3, 1.84, top, (0, -2.2, 2.7)), (6.05, 6.75, OVERHAND, (-2, 1.09, 2)), (7.42, 7.93, RIGHT, (.75, .6, -.23))); m.hold('hand_l', BELOW, (.15, .45, Loose('chest', (2.2, 1.9, -.8))), (.6, 1.5, SIDE), (7.1, 7.5, Loose('chest', (2.3, 1.6, .2))), (7.6, 8.2, BELOW))
    for h, a, b in (('r', 1.3, 6.3), ('l', .3, 7.5)): m.key(f'fist_{h}', (0, None), (a, None), (a + .4, .3), (b, .3), (b + .5, None), (seconds, None))
    return m.key('elbow_r', (0, None), (1.0, (-.5, -.9, -.2)), (1.9, (-.3, -1, .66)), (6.2, (-.3, -1, .66)), (6.9, (-.5, -.9, -.2)), (7.7, None), (seconds, None))

# ---------------------------------------------------------------- under the parachute, hurt, and dying: what is special for him
def tube_limp(): m = limp('tube'); return m.hold('weapon', moved(SLUNG_RUN, (.5, 0, .2))).hold('hand_l', AGAINST).hold('hand_r', FROM_BELOW).set('elbow_r', ELBOW)
def tube_touch_down():
    """His knees come up before him as he takes the blow: he holds the tube above them, and then it goes onto the shoulder."""
    m = touch_down('tube'); low = soft(m.t / .22) * soft((.95 - m.t) / .5); return m.hold('weapon', moved(SLUNG_LOW, low[:, None] * V(1.14, -.25, 3.06), turn(3 * low, -20 * low, 0)), (.55, 1.4, ON_SHOULDER, (1.71, -2.2, .31))).hold('hand_r', HANDLE, (.77, 1.25, RIGHT, (0, 1.9, -.35))).set('elbow_r', ELBOW)
def falls(m, at, push, spin=40., slide=.9, heavy=.12):
    """He loses it at the time `at`: it goes on as it went and is pushed away from him, falls by its own weight, strikes the ground, rocks and lies there on its side, the sight uppermost."""
    at = round(at * RATE) / RATE; first, then = m.holds['weapon']; then = tuple(x for x in then if x[2].space != 'ground' or x[0] < at - 1 / RATE); m.hold('weapon', first, *then); m.solve(); roll, high = CARRY['tube']['rest']; i = int(round(at * RATE)); P, R = m.W['weapon']; p0, R0 = P[i], R[i]; v = (P[i] - P[max(i - 2, 0)]) * RATE / min(max(i, 1), 2) * slide; v = v * min(1, 9 / max(np.linalg.norm(v), 1e-6)) + V(*push); s = np.maximum(m.t - at, 0)          # it is heavy: a blow that tears him away does not take it along
    middle = V(*LIE_TUBE['load']); c0 = p0 + R0 @ middle; low = .62; end = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(c0[2] - low, .01))) / G; air = np.minimum(s, end); on = s - air; z = c0[2] + v[2] * air - G * air ** 2 / 2; b = G * .28 * end * heavy * 2; z = np.maximum(z, low) + np.maximum(b * on - G * on ** 2 / 2, 0)      # its middle falls, the rest turns about it
    way = air + .22 * (1 - np.exp(-on / .22)); yaw = np.degrees(np.arctan2(R0[1, 0], R0[0, 0])); flat = turn(yaw + spin * way, 0, np.full(m.n, float(roll))); tip = 9 * np.exp(-on / .12) * np.sin(on * 22) * (on > 0); Q = part_way(np.repeat(R0[None], m.n, 0), flat, soft(s / max(end, .05))) @ turn(0, tip, 0)
    c = np.stack([c0[0] + v[0] * way, c0[1] + v[1] * way, z], -1); m.hold('weapon', first, *then, (at - .5 / RATE, at + .5 / RATE, Hold('ground', c - mul(Q, middle), Q[:, :, 0], Q[:, :, 2]))); return m.solve()
AWAY = {'die_back': (.07, (2.1, -12, 4.7), 34.), 'die_front': (.05, (2.8, -16.7, 4.1), 45.), 'die_spin': (.07, (-.6, -13, 3.5), 46.), 'die_poison': (.27, (-3, -17, 3), 50.), 'crash': (0., (0, -4, -18), 60.)}                # when he loses it, how it is pushed, how it turns
CARRY['tube_low'] = {**CARRY['tube'], 'weapon': SLUNG_RUN, 'left': AGAINST, 'right': FROM_BELOW}                  # as he has it while he walks and runs: so he dies who is hit then
AWAY_LOW = {'die_back': (.034, (-3.3, -11, -4.7), 5.), 'die_front': (.034, (1.8, -16.4, 0), 45.), 'die_spin': (.034, (1.3, -7, -5.8), 5.)}          # at once, and downwards: it is not lifted by the blow, and hardly turns, or its mouth would come round onto his shins
def first_of(name): return name.removesuffix('_2').removesuffix('_3')          # of movements that take turns
def tube_dies_low(name):
    m = falls(ALL[name]('tube_low'), *AWAY_LOW[first_of(name)]); m.about['worn'] = 1 - soft((m.t - .03) / .22); return m
WIDE = V(1.5, -6.6, 7.6)
def tube_helmet():
    """The left hand comes out from below the tube before it goes up to the helmet, and goes back the same way."""
    m = helmet('tube'); first, steps = m.holds['hand_l']; up_ = next(x for x in steps if x[2].space == 'head'); out = Loose('chest', (2.2, 2.3, .2)); return m.hold('hand_l', first, (.2, .62, out), (.55, 1.2, *up_[2:]), (2.5, 2.95, out), (2.9, 3.6, BELOW))
def tube_dies(name): return lambda c: falls(tube_far(first_of(name), ALL[name](c)), *AWAY[first_of(name)])
def tube_far(name, m):
    """In the air it flies farther from him."""
    one = tumbling(m.t / m.seconds, 1, WIDE); first = Hold('ground', one.at[0], one.x[0], one.z[0])
    if name == 'free_fall': return m.hold('hand_r', STRAP)
    if name == 'chute_opens': return m.hold('weapon', m.holds['weapon'][0], (.2, .72, SLUNG_LOW, (1.2, -.6, 0))).hold('hand_r', STRAP, (.2, .62, HANDLE, (.3, .2, .3)))
    return m.hold('weapon', one) if name == 'flail' else m.hold('weapon', ON_SHOULDER, (.03, m.seconds, first, (0, -1, .6))) if name == 'blown_up' else m.hold('weapon', first) if name == 'crash' else m

def with_strap(f, worn=0., **k): return lambda c: (lambda m: strap(m, worn(m) if callable(worn) else worn, **k))(f(c))
MOVES_OF_THE_TUBE = ALL | dict(walk=lambda c: tube_walk(), run=lambda c: tube_run(), stand=lambda c: tube_stand(), aim=lambda c: tube_aim(), fire=lambda c: tube_fire(), brace=lambda c: tube_brace(), fire_on=lambda c: tube_fire_on(0), fire_on_2=lambda c: tube_fire_on(1), fire_on_3=lambda c: tube_fire_on(2), **{'raise': lambda c: tube_raise()}, lower=lambda c: tube_lower(), take_aim=lambda c: tube_take_aim(), halt=lambda c: tube_halt(), set_off=lambda c: tube_set_off(), dash_off=lambda c: tube_dash_off(), **{first_of(k) + '_low' + k[len(first_of(k)):]: (lambda c, k=k: tube_dies_low(k)) for k in ALL if first_of(k) in AWAY_LOW}, recover=lambda c: tube_recover(), load=lambda c: tube_load(), shift_weight=lambda c: tube_shift_weight(), look_about=lambda c: tube_look_about(), helmet=lambda c: tube_helmet(), limp=lambda c: tube_limp(), touch_down=lambda c: tube_touch_down(), **{k: tube_dies(k) for k in ALL if first_of(k) in AWAY}, **{k: (lambda c, k=k: tube_far(k, ALL[k](c))) for k in ('flail', 'blown_up', 'free_fall', 'chute_opens')})
SLIPS = {'run': 1., 'walk': 1., 'limp': 1., 'shift_weight': lambda m: m.about['worn'], 'chute_opens': 1., 'hang': 1., 'hang_dead': 1., 'touch_down': lambda m: soft((1.18 - m.t) / .5), **{k: lambda m: m.about['worn'] for k in ('take_aim', 'halt', 'set_off', 'dash_off', *(k for k in MOVES_OF_THE_TUBE if '_low' in k))}}                        # where the strap is over his shoulder
MOVES_OF_THE_TUBE = {k: with_strap(f, SLIPS.get(k, 0.)) for k, f in MOVES_OF_THE_TUBE.items()}
