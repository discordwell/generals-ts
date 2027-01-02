# moves_night.py: what America's men who have night vision on the helmet do by night. In the quiet it is turned up, as by day; whoever goes, aims, shoots or looks far has it before his eyes, and his left hand folds it down and up again. moves.py brings these in as ways to carry of their own, `rifle_night` (`shoulder_night` once moves_shoulder.py has laid his rifle on his shoulder) and `tube_night`; whatever is not here they do as by day.
# The owner, 2027-01-01: "Night vision comes down over the eyes when he attacks by night or looks far." So it stays, until the owner asks for something else.
# The tubes hang on the bone `nv`, whose middle is the hinge on the helmet's front. A movement that says nothing of it leaves them turned up. Seconds, feet and ways are those of the movements that everybody has, but for those in which his hand needs longer; no shot and no order waits for any of them.
from moves import *
from moves_hat import stopping, one
TUBE = __import__('moves_tube')

HINGE = SKELETON.way('hat', 'nv'); FROM_HEAD = SKELETON.way('head', 'nv'); DOWN, SLIDES = 64., V(-.15, 0, -.40)          # so far it turns, and so far it slides down its rail until the tubes lie level before his eyes
def lies(k):
    """Where the tubes are on the helmet, 0 up, 1 down: how far from where they are turned up, and their turn."""
    k = np.asarray(k, float); return k[:, None] * SLIDES, turn(0, DOWN * k, 0)
def folded(m, k):
    """The tubes, as far down as k says in each picture."""
    k = np.broadcast_to(np.asarray(k, float), (m.n,)); hasattr(m, 'W') or m.solve(); p, R = m.W['hat']; at, T = lies(k); m.W['nv'] = (p + mul(R, HINGE + at), R @ T); return m.place_bones()
def down(make): return lambda c: folded(make(c), 1.)
def flips(t, at, to=1, takes=.13):
    """From up to down at the second `at` (to=1), or back: it strikes against its stop and is still."""
    x = soft((t - at) / takes); y = x + .07 * knock(t, at + takes * .8, 5., .4); return y if to else 1 - y
def at_it(k, out=0., up_=0.):
    """His left hand at the tubes: the palm at their left side, the fingers over them. It goes with them."""
    at, T = lies(k); grip = V(.50, .66 + out, .42 + up_); n = len(T); H = turn(0, .45 * DOWN * np.asarray(k, float), 0)
    return Hold('head', FROM_HEAD + at + mul(T, np.broadcast_to(grip, (n, 3))), mul(H, np.broadcast_to(V(-.10, -.86, .50), (n, 3))), mul(H, np.broadcast_to(V(-.86, .05, -.50), (n, 3))))
FREE = Loose('chest', (2.3, 2.0, 1.1))          # before his breast, where a hand turns over by itself
def reaches(m, k, first, there, leaves, back_, then, home=FREE, fist=.45):
    """The left hand goes from `first` to the tubes, is there from the second there[1] on, leaves them at the second `leaves` and has `then` at back_. All else of m stays."""
    a, b = there; d, e = b - a, back_ - leaves; T = m.seconds; m.hold('hand_l', first, (a, a + .6 * d, FREE), (a + .4 * d, b, at_it(k)), (leaves, leaves + .6 * e, home), (leaves + .45 * e, back_, then))
    for h, f in (('fist_l', fist), ('index_l', fist * .7)): m.key(h, (0, None), (max(a, .01), None), (b, f), (leaves, f), (back_, None), (max(T, back_ + .01), None))
    return m
def nods(m, t, much=7.): x = np.exp(-((m.t - t) / .09) ** 2); return m.add('look.turn', rows(0, much * x, 0))

# ---------------------------------------------------------------- the rifle
def raises(carry, seconds=.62):
    """Out of the quiet into the aim: on its way to the barrel his left hand goes by the helmet."""
    c = CARRY[carry]; m = into_aim(carry, seconds); k = flips(m.t, .17); return folded(nods(reaches(m, k, c['left'], (0., .16), .30, .56, c['aim_left']), .24), k)
def lowers(carry, seconds=1.05):
    """The fight is over: he stands at ease again and turns it up."""
    c = CARRY[carry]; m = into_aim(carry, seconds, back_=True); k = flips(m.t, .46, 0, .16); return folded(reaches(m, k, c['aim_left'], (.12, .42), .64, 1.0, c['left']), k)
def sets_off(go, way, first, rounds=1, hand=(0., .14, .26, .50)):
    """From `stand` into walking or running: so many rounds without the beginning (`first` of one), and with the first steps he folds it down. It is down from the first picture on, since he passes over into it in .15 s: so it comes down with his hand, and who sets off out of the fight only makes sure of it."""
    def made(carry):
        c = CARRY[carry]; whole = go(carry); N = whole.n - 1; n = int(round(first * N)); at = np.arange(n, rounds * N + 1); m = begin((len(at) - 1) / RATE, carry); m.ch = {a: v[np.where(at == rounds * N, N, at % N)].copy() for a, v in whole.ch.items()}; w = 2 * np.pi * at / N; a, b, leaves, back_ = hand
        m.about.update(way=whole.about['way'] * (len(at) - 1) / N, steps=[x for k in range(rounds) for x in (k * N / RATE + whole.about['steps'][1] - n / RATE, (k + 1) * N / RATE - n / RATE) if x > 0]); m.hold('weapon', bounced(c[way], w, 2.5 if way == 'run' else .8)).hold('hand_r', c['right'])
        return folded(reaches(m, 1 + 0 * m.t, c['left'], (a, b), leaves, back_, c['left']), 1.)
    return made
def halts(carry, seconds=1.15):
    """He has come to where he wanted to be, catches himself and turns it up."""
    c = CARRY[carry]; m = stopping(carry, seconds); held_still(m); k = flips(m.t, .52, 0, .16); return folded(reaches(m, k, c['left'], (.16, .48), .72, 1.08, c['left']), k)
def looks_far(carry, seconds=7.6):
    """He folds it down and looks far, to the left and to the right, slowly and with his hand at the tubes; then he turns it up and has his weapon in both hands again."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); k = flips(m.t, .80) * flips(m.t, 6.15, 0, .18)
    m.add('look.turn', row(m, (0, o), (.35, o), (.8, (4, 6, 0)), (1.1, (6, -1, 0)), (2.1, (44, -3, -2)), (2.9, (50, -3, -2)), (4.3, (-36, -3, 2)), (5.2, (-44, -3, 2)), (6.0, (4, 3, 0)), (6.5, (2, 1, 0)), (seconds, o))).add('back.turn', row(m, (0, o), (.5, o), (1.1, (2, 4, 0)), (2.2, (14, 5, 0)), (2.9, (16, 5, 0)), (4.4, (-14, 5, 0)), (5.2, (-17, 5, 0)), (6.2, o), (seconds, o)))
    m.add('hips.place', row(m, (0, o), (.5, o), (1.6, (.1, .30, -.05)), (2.9, (.1, .32, -.05)), (4.2, (.1, -.10, -.05)), (5.3, (.1, -.12, -.05)), (6.4, o), (seconds, o))); held_still(m)
    return folded(reaches(m, k, c['left'], (.25, .75), 6.45, 7.2, c['left']), k)

# ---------------------------------------------------------------- the tube. His right hand has it while the left one is at the helmet
def tube_raises(seconds=.68):
    m = TUBE.tube_raise(seconds); k = flips(m.t, .17); return folded(nods(reaches(m, k, TUBE.BELOW, (0., .16), .30, .60, TUBE.LEFT), .24), k)
def tube_lowers(seconds=1.1):
    m = TUBE.tube_lower(seconds); k = flips(m.t, .48, 0, .16); return folded(reaches(m, k, TUBE.LEFT, (.14, .44), .66, 1.04, TUBE.BELOW), k)
def tube_sets_off(make):
    def made(): m = make(); return folded(reaches(m, 1 + 0 * m.t, TUBE.BELOW, (0., .14), .26, min(.56, m.seconds - .02), TUBE.AGAINST, Loose('chest', (2.6, 2.3, .1))), 1.)
    return made
def tube_halts(seconds=1.15):
    m = TUBE.tube_halt(seconds); k = flips(m.t, .54, 0, .16); return folded(reaches(m, k, TUBE.AGAINST, (.18, .50), .74, 1.1, TUBE.BELOW), k)
def tube_looks_far(seconds=8.6):
    """The tube stands upright and he leans on it, as by day; with the free hand he folds it down and looks far."""
    m = TUBE.tube_look_about(seconds); k = flips(m.t, 2.15) * flips(m.t, 5.75, 0, .18); m.hold('hand_l', TUBE.BELOW, (.15, .45, Loose('chest', (2.2, 1.9, -.8))), (.6, 1.3, SIDE), (1.55, 2.1, at_it(k), (.3, .5, 0)), (6.0, 6.6, SIDE, (.2, .5, 0)), (7.1, 7.5, Loose('chest', (2.3, 1.6, .2))), (7.6, 8.2, TUBE.BELOW)); return folded(m, k)

def mended(sets):
    """Ways to carry that have only what they do otherwise. `dash_off` has three kinds, each on another foot: who set off together by one order would run in step. What belongs to the aim stands there as a whole (`goes_with` in rust/draw/src/enhance_men.rs), and `load`, which begins and ends in the quiet, as by day."""
    r, t = sets['rifle'], sets['tube']; slung = lambda f, worn: TUBE.with_strap(lambda c: f(), worn); its = lambda m: m.about['worn']
    return sets | {'rifle_night': {n: down(r[n]) for n in ('run', 'walk', 'limp', 'aim', 'fire', 'hurt_aim', 'take_aim', 'ready_b', 'strike_b')} | {'load': r['load'], 'raise': raises, 'lower': lowers, 'dash_off': sets_off(run, 'run', .1), 'dash_off_2': sets_off(run, 'run', .43, 2, (.06, .24, .38, .62)), 'dash_off_3': sets_off(run, 'run', .77, 2, (.14, .34, .48, .74)), 'set_off': sets_off(walk, 'walk', .2), 'halt': halts, 'look_about': looks_far},
        'tube_night': {n: down(t[n]) for n in ('run', 'walk', 'limp', 'aim', 'fire', 'brace', 'fire_on', 'fire_on_2', 'fire_on_3', 'recover', 'hurt_aim', 'hurt_brace', 'take_aim')} | {'load': t['load'], 'raise': slung(tube_raises, 0.), 'lower': slung(tube_lowers, 0.), 'dash_off': slung(tube_sets_off(TUBE.tube_dash_off), its), 'set_off': slung(tube_sets_off(TUBE.tube_set_off), its), 'halt': slung(tube_halts, its), 'look_about': slung(tube_looks_far, 0.)}}
