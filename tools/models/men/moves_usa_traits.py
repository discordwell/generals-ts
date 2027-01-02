# moves_usa_traits.py: what a few of America's people do in a way of their own because of a thing they have (`brings` of their files): the pilot who got out of his wreck and steers on, the ranger who throws like a pitcher, the missile defender who sits down on his helmet. moves.py brings these in as ways to carry of their own, `pilot_wheel`, `rifle_pitch` and `tube_seat`; whatever is not here they do as all others.
# The game's logic knows nothing of it: seconds, ways and the picture in which something leaves the hand are those of the movement that everybody has.
from moves import *
from moves_folk import rounds

# ---------------------------------------------------------------- the pilot and his steering wheel. It hangs on `weapon`, 0 in his right hand on the rim: where a movement says nothing of it, he has it in that hand.
RIM = 1.9                                                                                                    # from the middle of the wheel to that of its rim
LEFT_ON = Hold('weapon', (0, 2 * RIM, 0))
def steering(m, a, at=(2.95, 0, -.45), tilt=30.):
    """Both hands on the wheel before his chest, which is turned by `a` degrees, to the right above 0; head and trunk lean into the curve."""
    a = np.broadcast_to(np.asarray(a, float), (m.n,)); t, c, s = np.radians(tilt), np.cos(np.radians(a))[:, None], np.sin(np.radians(a))[:, None]; x, z0 = V(np.cos(t), 0, -np.sin(t)), V(np.sin(t), 0, np.cos(t)); y0 = np.cross(z0, x); y, z = y0 * c + z0 * s, z0 * c - y0 * s
    m.hold('weapon', Hold('chest', np.asarray(at, float) - RIM * y, np.broadcast_to(x, y.shape), z)).hold('hand_r', Hold('weapon', (0, 0, 0))).hold('hand_l', LEFT_ON)
    for h in ('fist_l', 'fist_r', 'index_l', 'index_r'): m.set(h, .9)
    m.set('elbow_l', (-.35, 1, -.45)).set('elbow_r', (-.35, -1, -.45)); return m.add('back.turn', rows(-.10 * a, 0, .20 * a)).add('look.turn', rows(-.34 * a, 0, .22 * a))
def drives(make, much, k, lean, seed=0.):
    """He goes as all do, and steers: to the left, to the right, and a little beside it, in so many rounds of two steps."""
    def made(carry):
        m = rounds(make(carry), k); m.about['carry'] = carry; w = 2 * np.pi * m.t / m.seconds; turn_ = np.tanh(1.9 * (np.sin(w) + .22 * np.sin(3 * w + 1 + seed))); m.pass_through(lambda y: y * V(.45, 1, .6), 'back.turn'); jolt = np.cos(2 * k * w - 2.)
        return steering(m, much * turn_ + 3 * np.cos(k * w), np.stack([2.9 + 0 * w, 0 * w, .25 + .07 * jolt], -1), lean)
    return made
def at_the_lights(carry, seconds=6.):
    """He stands as one waits at a red light: small turns of the wheel, a look up, and on."""
    m = waiting(carry, seconds); return steering(m, row(m, (0, 0), (.8, 0), (1.1, 9), (1.5, -6), (1.9, 0), (3.4, 0), (3.7, -11), (4.2, 7), (4.6, 0), (seconds, 0))[:, 0], (2.85, 0, -.8), 34)
def backs_up(carry, seconds=7.5):
    """He looks over his right shoulder, turns the wheel hand over hand and backs out of a place that only he sees; then he looks ahead again, content."""
    m = waiting(carry, seconds); o = (0, 0, 0); steering(m, row(m, (0, 0), (1.3, 0), (2.1, 62), (2.6, 48), (3.3, 66), (4.2, -40), (4.9, -30), (5.7, 0), (seconds, 0))[:, 0], (2.85, 0, -.8), 34)
    m.add('look.turn', row(m, (0, o), (.3, o), (1.0, (-78, 2, 0)), (3.3, (-86, 4, 0)), (4.1, (-60, 0, 0)), (4.8, (30, 4, 0)), (5.6, (10, 4, 0)), (6.2, (0, 9, 0)), (6.5, (0, -2, 0)), (6.9, (0, 6, 0)), (seconds, o))); return m.add('back.turn', row(m, (0, o), (.3, o), (1.1, (-26, 2, 0)), (3.3, (-30, 3, 0)), (4.8, (6, 0, 0)), (5.8, o), (seconds, o))).add('hips.turn', row(m, (0, o), (.3, o), (1.1, (-9, 0, 0)), (3.3, (-9, 0, 0)), (4.8, o), (seconds, o)))
def no_horn(carry, seconds=5.6):
    """He presses the horn in the middle of the wheel. Nothing. Twice more, harder; he looks at it, looks up, and holds on again."""
    m = waiting(carry, seconds); o = (0, 0, 0); hit = sum(knock(m.t, t, 3.4, .5) for t in (1.25, 1.95, 2.25)); steering(m, 3. * hit, np.stack([2.85 + .16 * np.maximum(hit, 0), 0 * hit, -.8 + 0 * hit], -1), 34); middle = Hold('weapon', np.stack([-.55 + .42 * np.clip(hit, 0, 1), RIM + 0 * hit, .1 + 0 * hit], -1), (.35, .45, .82), (-.9, .35, .2))
    m.hold('hand_r', Hold('weapon', (0, 0, 0)), (.55, 1.1, middle, (-.5, -.3, .5)), (3.3, 3.9, Hold('weapon', (0, 0, 0)), (-.5, -.4, .2))).key('fist_r', (0, .9), (.5, .9), (.8, .15), (3.3, .15), (3.9, .9), (seconds, .9)).key('index_r', (0, .9), (.5, .9), (.8, .1), (3.3, .1), (3.9, .9), (seconds, .9))
    return m.add('look.turn', row(m, (0, o), (.4, o), (1.0, (0, 22, 0)), (1.45, (0, 24, 0)), (1.75, (14, 2, 6)), (1.95, (0, 24, 0)), (2.9, (0, 30, 9)), (3.5, (0, 30, -7)), (4.3, (0, -6, 0)), (5.0, o), (seconds, o))).add('back.turn', rows(0, 4 * np.maximum(hit, 0), 0))
def steers_the_air(carry):
    """Below the parachute too."""
    m = hang(carry); w = 2 * np.pi * m.t / m.seconds; return steering(m, 40 * np.sin(w), (2.85, 0, -.3), 24)

BESIDE = Hold('chest', (.15, -2.95, -2.9), (0, -1, 0), (1, 0, 0)); FROM_ABOVE = Hold('weapon', (0, 0, 0), (0, 1, 0), (0, 0, 1))          # it hangs from his right hand beside his thigh
def beside(make): return lambda c: make(c).hold('weapon', BESIDE).hold('hand_r', FROM_ABOVE).set('fist_r', .9).set('index_r', .9)
def with_both(make, much, **how):
    """What he does with his legs all others do; his hands stay on the wheel."""
    def made(carry): m = make(carry); return steering(m, much * np.sin(2 * np.pi * m.t / m.seconds), **how)
    return made
def rolls_away(make, at=.12, pace=(5., -3., 9.), spin=420.):
    """Who falls lets go of it: it flies out of his hands, comes down on its rim, and falls flat a few steps from him."""
    def made(carry):
        m = make(carry); hasattr(m, 'W') or m.solve(); s = np.maximum(m.t - at, 0); i = int(round(at * RATE)); P, R = m.W['weapon']; C0 = P[i] + R[i] @ V(0, RIM, 0); v = V(*pace); low = .24; end = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(C0[2] - low, .1))) / G; u = np.minimum(s, end); hop = np.clip((s - end) / .34, 0, 1)
        C = C0 + v * V(1, 1, 0) * (u + .45 * .34 * soft(hop) * (s > end))[:, None] + V(0, 0, 1) * (v[2] * u - G * u ** 2 / 2)[:, None] + V(0, 0, 1) * (1.1 * 4 * hop * (1 - hop))[:, None]; flat = frame(V(0, 0, 1), V(1, 0, 0)); k = soft(s / end) * .8 + .2 * hop; Q = about((0, 0, 1), spin * (1 - np.exp(-2.2 * s))) @ part_way(np.repeat(R[i][None], m.n, 0), np.repeat(flat[None], m.n, 0), k)
        on = (s > 0)[:, None]; W = np.where(on[..., None], Q, R); m.W['weapon'] = (np.where(on, C - mul(Q, V(0, RIM, 0)), P), W); return m.place_bones()
    return made
def flung(make, gone=False):
    """Who is thrown into the air by a blast loses it far away."""
    def made(carry):
        m = make(carry)
        if gone: return m.set('weapon.size', 0.)
        hasattr(m, 'W') or m.solve(); P, R = m.W['weapon']; s = m.t; m.W['weapon'] = (P[:1] + V(26, -34, 30) * s[:, None], R[:1] @ turn(0, 700 * s, 300 * s)); return m.place_bones()
    return made

# ---------------------------------------------------------------- the pitcher
def winds_up(carry, seconds=.5):
    """Both hands before his chest, and the left knee comes up to them; he stands on his right leg like a stork."""
    m = begin(seconds, carry); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; f = seconds / .5; k = lambda n, *q: m.key(n, *[(a * f, b) for a, b in q])
    k('hips.place', (0, None), (.2, (-.25, -.75, 7.35)), (.38, (-.35, -.95, 7.5)), (.5, (-.35, -.95, 7.5))); k('hips.turn', (0, None), (.2, (-40, -4, -3)), (.5, (-78, -12, -6))); k('back.turn', (0, None), (.2, (-14, 6, 4)), (.5, (-22, -4, 8))); k('look.turn', (0, None), (.5, (-4, -6, 0))); k('knee_l.out', (0, None), (.5, -14))
    m.feet(None, ((rx, ry, ra), (0, .2 * f, -.35, -.95, -84, .2)), dict(r=[(0, 0)])); foot = lambda *q: m.key('foot_l.place', *[(a * f, b) for a, b in q]); foot((0, (lx, ly, .9)), (.12, (lx, ly + .1, 1.5)), (.34, (1.2, .5, 5.8)), (.5, (1.3, .3, 6.5))); m.key('foot_l.turn', (0, (la, 0, 0)), (.3 * f, (-40, 22, 0)), (.5 * f, (-62, 26, 0)))
    both = lambda e: Loose('chest', (1.9, .45 * e, .9)); m.hold('weapon', c['weapon'], (.0, .3 * f, aside(None))).hold('hand_l', c['left'])
    return m.hold('hand_r', c['right'], (.02 * f, .24 * f, both(-1)), (.27 * f, .5 * f, Loose('chest', (-1.6, -3.2, 1.5)), (-.2, -.6, -.9))).key('fist_r', (0, None), (.2 * f, .7), (seconds, .7))
def pitches(carry, seconds=1.3):
    """Out of that he falls ahead into a long step, his arm comes over the top, and it carries him round until his right leg flies up behind him. It leaves his hand where it leaves everybody's: in the first pictures."""
    a = winds_up(carry).solve(); m = begin(seconds, carry); c = CARRY[carry]; (lx, ly, la), (rx, ry, ra) = c['feet']; k = m.key; was = lambda n: a.of(n)[-1]; o = None
    k('hips.place', (0, was('hips.place')), (.1, (.9, -.3, 6.7)), (.24, (2.5, 0, 5.9)), (.42, (3.0, .25, 6.15)), (.62, (2.7, .3, 6.5)), (.95, (.9, .1, 7.2)), (1.22, o), (seconds, o)); k('hips.turn', (0, was('hips.turn')), (.08, (-20, 4, 0)), (.22, (26, 24, 0)), (.42, (52, 34, 0)), (.62, (40, 26, 0)), (.95, (8, 6, 0)), (1.25, o), (seconds, o))
    k('back.turn', (0, was('back.turn')), (.06, (2, -8, 6)), (.18, (26, 24, 0)), (.36, (44, 46, -8)), (.52, (40, 44, -8)), (.95, (6, 10, 0)), (1.25, o), (seconds, o)); k('look.turn', (0, was('look.turn')), (.15, (0, 8, 0)), (.5, (0, 2, 0)), (1.2, o), (seconds, o)); k('knee_l.out', (0, was('knee_l.out')), (.2, o), (seconds, o))
    k('foot_l.place', (0, was('foot_l.place')), (.08, (3.2, .7, 3.0)), (.17, (4.4, .8, .9)), (.74, (4.4, .8, .9)), (.90, (2.5, .9, 1.7)), (1.06, (lx, ly, .9)), (seconds, (lx, ly, .9))); k('foot_l.turn', (0, was('foot_l.turn')), (.1, (-10, -8, 0)), (.17, (0, 0, 0)), (.74, (0, 0, 0)), (1.06, (la, 0, 0)), (seconds, (la, 0, 0)))
    k('foot_r.place', (0, was('foot_r.place')), (.1, (-.3, -.95, 1.35)), (.22, (-.1, -1.0, 2.4)), (.42, (.3, -1.5, 5.6)), (.56, (.6, -1.6, 5.2)), (.80, (1.0, -1.3, 2.2)), (.94, (.6, -1.1, .9)), (1.0, (.6, -1.1, .9)), (1.1, ((.6 + rx) / 2, -1.0, 1.3)), (1.22, (rx, ry, .9)), (seconds, (rx, ry, .9))); k('foot_r.turn', (0, was('foot_r.turn')), (.1, (-60, 34, 0)), (.42, (-6, 96, 0)), (.56, (0, 90, 0)), (.82, (0, 24, 0)), (.94, (-10, 0, 0)), (1.22, (ra, 0, 0)), (seconds, (ra, 0, 0)))
    m.hold('hand_r', a.holds['hand_r'][1][-1][2], (.0, .1, Loose('chest', (1.2, -2.0, 5.0))), (.09, .2, Loose('chest', (3.6, -.6, 2.0))), (.22, .46, Loose('chest', (2.2, 2.2, -1.9))), (.7, 1.15, c['right'])).hold('weapon', aside(carry), (.55, 1.1, c['weapon'])).hold('hand_l', c['left']); k('fist_r', (0, .7), (.1, .1), (.5, .3), (1.1, o), (seconds, o)); return m

# ---------------------------------------------------------------- the missile defender who sits on his helmet
TUBES = __import__('moves_tube'); ON_HEAD = SKELETON.way('head', 'hat')
EDGE = (V(1.20, 1.08, 1.06) - ON_HEAD, V(-.45, -.88, -.10), V(-.88, .45, 0))                                   # how the left hand has the helmet by its edge, in the space of `hat`: place, where the fingers point, the thumb's side
SEAT, SEATED = V(-1.0, .30, 1.08), (-1.15, 0, 3.08)                                                          # the helmet on the ground, and his hips upon it
LAP = Hold('ground', V(1.75, 0, 5.75) - V(0, 2.48, 0) + V(-.95, 0, -.8), (0, -1, 0), (0, 0, 1))                # the tube across his knees, its mouth to the right, the sight ahead of it
def takes_a_seat(carry, seconds=14.):
    """In a long quiet he takes his helmet off, puts it on the ground behind him and sits down on it, the tube across his knees and his chin in his hand. He sighs, looks to the left and to the right, taps with one foot. Then he gets up and puts it on again."""
    off, down, sat, up_, on = 1.15, 2.55, 3.25, 10.6, 12.5; T = seconds; m = TUBES.tube(T, TUBES.STANDS, True); breathe(m, .8, sway=.4); k = m.key; o = None; (lx, ly, la), (rx, ry, ra) = EASE_FEET; z = V(*TUBES.STANDS['hips.place'])
    k('hips.place', (0, o), (1.5, o), (2.1, (-.9, .1, 5.4)), (down, (-1.0, .15, 4.5)), (sat, SEATED), (sat + .18, V(*SEATED) + V(0, 0, -.10)), (sat + .4, SEATED), (up_, SEATED), (up_ + .35, (-.55, .15, 4.0)), (up_ + .62, (-.6, .2, 4.3)), (up_ + 1.0, (-.5, .15, 5.7)), (up_ + 1.5, o), (T, o)); k('hips.turn', (0, o), (1.5, o), (2.1, (8, 14, 0)), (down, (10, 16, 0)), (sat, (0, -6, 0)), (up_, (0, -6, 0)), (up_ + .3, (4, 24, 0)), (up_ + .62, (12, 22, 0)), (up_ + 1.0, (8, 14, 0)), (up_ + 1.5, o), (T, o))
    sigh = curve(((0, 0), (5.2, 0), (5.9, 1), (6.6, -.5), (7.3, 0), (T, 0)), m.t)[:, 0]; side = curve(((0, 0), (sat + .5, 0), (4.4, -1), (5.0, -1), (7.4, -.2), (8.0, 1), (8.9, 1), (9.5, 0), (T, 0)), m.t)[:, 0]
    k('back.turn', (0, o), (.5, o), (1.2, (2, 4, 0)), (2.1, (14, 26, -14)), (down, (16, 32, -20)), (sat, (0, 22, 0)), (sat + .5, (4, 30, 0)), (up_ - .2, (4, 30, 0)), (up_ + .3, (16, 32, -20)), (up_ + .62, (16, 32, -18)), (up_ + 1.5, (2, 4, 0)), (T, o)); m.add('back.turn', rows(3 * side, -5 * sigh, 0))
    k('look.turn', (0, o), (.3, o), (.9, (0, 10, 6)), (off + .25, (0, 20, 0)), (off + .7, (26, 30, 0)), (down, (52, 42, 0)), (sat, (0, 10, 0)), (sat + .5, (0, 12, 0)), (up_, (0, 8, 0)), (up_ + .8, (50, 40, 0)), (up_ + 1.3, (10, 20, 0)), (on, (0, 12, -4)), (T - .5, o), (T, o)); m.add('look.turn', rows(30 * side, -9 * np.maximum(sigh, 0) + 5 * np.maximum(-sigh, 0), 5 * side))
    sits = lambda x, y, yaw, e, a: (e, (a, a + .5, x, y, yaw, .5)); ahead = ((2.35, 1.45, 14), (2.5, -1.4, -16)); tap = np.maximum(np.sin(2 * np.pi * 2.6 * (m.t - 6.9)), 0) * soft((m.t - 6.9) / .1) * (1 - soft((m.t - 9.2) / .1))
    m.feet(((lx, ly, la), (down - .15, sat + .05, *ahead[0], .5), (up_ + .7, up_ + 1.1, lx, ly, la, .5)), ((rx, ry, ra), (down - .45, sat - .25, *ahead[1], .5), (up_ + .95, up_ + 1.35, rx, ry, ra, .5)), dict(l=[(0, 0)], r=[(0, 0)])); m.add('foot_r.turn', rows(0, -13 * tap, 0)).add('foot_r.place', rows(-.22 * tap, .05 * tap, .157 * tap))
    for h in ('knee_l.out', 'knee_r.out'): k(h, (0, o), (down, o), (sat, 10), (up_ + .6, 10), (up_ + 1.1, o), (T, o))
    high = moved(TUBES.ON_SHOULDER, (.6, -.9, 1.8), turn(0, -26, 0)); m.hold('weapon', TUBES.ON_SHOULDER, (1.5, 2.3, high), (down, sat + .55, LAP, (.9, -.3, 1.4)), (up_ - .1, up_ + .45, high, (.9, -.3, 1.2)), (up_ + .9, up_ + 1.5, TUBES.ON_SHOULDER)).hold('hand_r', TUBES.RIGHT); m.about['worn'] = 0 * m.t
    # first where his head is, then the way of the helmet, and the hand goes with it
    m.hold('hand_l', TUBES.BELOW).solve(); HP, HR = m.W['head']; worn_ = HP + mul(HR, np.broadcast_to(ON_HEAD, (m.n, 3))); t = m.t; way = lambda *q: curve(q, t); w = lambda a, b: soft((t - a) / (b - a)); stands = np.broadcast_to(turn(58, 0, 0), HR.shape); i, j = int(off * RATE), int(on * RATE)
    by = lambda s_, *d: worn_[int(s_ * RATE)] + V(*d); path = way((0, worn_[i]), (off, worn_[i]), (off + .30, by(off + .30, .05, .15, 1.55)), (off + .58, by(off + .58, .5, 2.5, .9)), (2.25, (-.2, 2.7, 3.9)), (down, SEAT), (up_ + .56, SEAT), (up_ + .85, (-.1, 2.9, 3.6)), (on - .62, by(on - .62, .6, 2.6, .4)), (on - .32, by(on - .32, .05, .15, 1.55)), (on, worn_[j]), (T, worn_[j])); held = w(off, off + .05) * (1 - w(on - .05, on)); P = worn_ + (path - worn_) * held[:, None]
    R = part_way(part_way(HR, stands, w(off + .2, down)), HR, w(up_ + .6, on - .05)); free = Loose('chest', (2.3, 2.3, .8)); at, x, zs = EDGE; edge = Hold('ground', P + mul(R, np.broadcast_to(at, P.shape)), mul(R, np.broadcast_to(x, P.shape)), mul(R, np.broadcast_to(zs, P.shape)))
    low_ = Loose('ground', P + mul(R, np.broadcast_to(at, P.shape)) + V(-.05, .50, .85)); chin = Hold('head', (1.02, .50, -.66), (-.15, -.62, .77), (-.45, -.70, -.55)); knee = Loose('ground', (1.6, 1.9, 5.3))
    m.hold('hand_l', TUBES.BELOW, (.2, .55, free, (.2, .4, 0)), (.5, off - .05, edge, (.2, .3, 0)), (off + .35, off + .75, low_), (down + .1, sat + .1, knee, (.2, .6, .2)), (sat + .2, sat + .75, chin, (.4, .2, 0)), (up_ - .45, up_ - .1, knee, (.3, .4, 0)), (up_ - .05, up_ + .45, low_, (-.2, .6, .1)), (on - .80, on - .35, edge), (on + .1, on + .5, free, (.3, .4, 0)), (on + .45, on + 1.1, TUBES.BELOW, (.2, .4, 0)))
    for h, a, b in (('fist_l', .55, .35), ('index_l', .45, .25)): k(h, (0, o), (.3, o), (.8, .25), (off, a), (down, a), (down + .25, .3), (sat + .6, b), (up_ - .3, b), (up_ + .5, .3), (up_ + .7, a), (on, a), (on + .25, .3), (on + .9, o), (T, o))
    m.solve(); m.W['hat'] = (P, R); return m.place_bones()

def mended(sets):
    """Ways to carry that have only what they do otherwise."""
    p = sets['pilot']; without = lambda f: lambda c: (lambda m: m.set('load.size', 0.))(f(c))          # the aerial of his radio
    return sets | {'pilot_wheel': {n: without(f) for n, f in dict(stand=at_the_lights, look_about=backs_up, shift_weight=no_horn, helmet=no_horn, run=drives(run, 44, 4, 6.), walk=drives(walk, 34, 4, 16., .8), hang=steers_the_air, hang_dead=beside(p['hang_dead']), limp=with_both(p['limp'], 14, tilt=20.), wounded=beside(p['wounded']), cheer=with_both(p['cheer'], 24, at=(1.5, 0, 3.1), tilt=-55.), free_fall=with_both(p['free_fall'], 30, tilt=10.),
        blown_up=flung(p['blown_up']), flail=flung(p['flail'], True), **{n: flung(f, True) for n, f in p.items() if n.startswith('crash')}, **{n: rolls_away(f) for n, f in p.items() if n.startswith('die_')}).items()}, 'rifle_pitch': dict(ready_b=winds_up, strike_b=pitches), 'tube_seat': dict(look_about=TUBES.with_strap(takes_a_seat))}
