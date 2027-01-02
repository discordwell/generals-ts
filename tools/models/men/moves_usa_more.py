# moves_usa_more.py: what America's people do that is theirs alone: ways to carry that come with a thing one of them wears. moves.py brings it in behind all others.
# Out of the page of ideas: who keeps a little ball in the air while he waits, who notices that somebody looks at him from near by, whom a bird visits, who drags his parachute home. The things themselves are in usa_ideas.py.
# The game's logic knows nothing of it: all of this is waiting, and the first order takes him out of it.
from moves import *
from usa_waits import told
TUBE = __import__('moves_tube')

def put_bone(m, bone, P, R, size=None):
    """A bone that lies where nobody holds it: P and R of it in the model, for all pictures; its size beside that."""
    hasattr(m, 'W') or m.solve(); m.W[bone] = (P, R)
    if size is not None: m.ch[bone + '.size'] = np.asarray(size, float)
    return m.place_bones()

# ---------------------------------------------------------------- the little ball. It hangs on `sway3` and lies in his trunk as long as he does not play: that is his pocket (usa_ideas.py)
BALL, POCKET = 'sway3', V(-.05, 0, 9.6)                                                                      # where its middle is at rest, in the model
def flight(t, touches):
    """The way of a ball that falls as things fall, from one touch to the next: (second, place)."""
    k = np.array([a for a, _ in touches]); P = np.array([b for _, b in touches], float); i = np.clip(np.searchsorted(k, t, 'right') - 1, 0, len(k) - 2); T = (k[i + 1] - k[i])[:, None]; s = np.clip((t - k[i])[:, None], 0, T); return P[i] + (P[i + 1] - P[i]) * s / T + V(0, 0, .5 * G) * s * (T - s)
OUT, LET, CAUGHT, IN = .95, 1.55, 7.05, 7.95                                                                 # the ball is in his hand, falls from it, is in it again, is in the pocket
TOUCHES = ((1.98, 'foot', 'r', (3.60, -.55, 2.05)), (2.58, 'foot', 'r', (3.65, -.48, 2.10)), (3.22, 'knee', 'l', (2.55, .80, 8.20)), (3.86, 'foot', 'r', (3.62, -.50, 2.05)), (4.46, 'foot', 'l', (3.62, .55, 2.05)), (5.10, 'knee', 'r', (2.55, -.80, 8.20)), (5.78, 'foot', 'l', (3.95, .62, 2.05)))
def keeps_it_up(carry, seconds=9.):
    """He takes a small ball out of his pocket, lets it fall onto his boot and keeps it in the air, boot and knee by turns. The last one goes high; he catches it, looks at it, and it is in his pocket again."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); r = lambda *q: row(m, *q); t = m.t; (lx, ly, la), (rx, ry, ra) = c['feet']; base = {'l': (lx, ly, la), 'r': (rx, ry, ra)}
    hand, high = V(2.95, 1.25, 8.6), V(2.75, 1.75, 11.0); way = flight(t, [(LET, hand), *[(a, p) for a, _, _, p in TOUCHES], (CAUGHT, high)])
    lean_ = {'l': 0., 'r': 0.}; ups = {'l': [], 'r': []}
    for a, kind, k, p in TOUCHES: ups[k].append((a, kind, V(*p)))
    for k, e in SIDES.items():
        x, y, yaw = base[k]; P, T = [(0, (x, y, .9))], [(0, (yaw, 0, 0))]; rest = (x, y, .9)
        for i, (a, kind, p) in enumerate(ups[k]):
            top = p - V(1.35, .05 * e, .62) if kind == 'foot' else V(1.35, p[1] + .05 * e, 4.05); turned_ = (yaw * .3, -14, 0) if kind == 'foot' else (0, 34, 0); before, after = a - .25, a + .27
            if P[-1][0] < before - .02: P.append((before, rest)); T.append((before, (yaw, 0, 0)))
            if kind == 'foot' and P[-1][0] < a - .2: P.append((a - .16, V(*rest) + V(.55, 0, .95)))          # it leaves the ground before it goes ahead
            P += [(a - .02, top - V(0, 0, .12)), (a + .06, top + V(.10, 0, .22))]; T += [(a - .02, turned_), (a + .06, turned_)]; nxt = ups[k][i + 1][0] - .25 if i + 1 < len(ups[k]) else 99
            if nxt > after: P += [(a + .18, V(*rest) + V(.35, 0, .85))] * (kind == 'foot') + [(after, rest)]; T.append((after, (yaw, 0, 0)))
            else: q = (after + nxt) / 2; P.append((q, V(*rest) + V(.5, 0, .5))); T.append((q, (yaw, 0, 0)))
        P.append((seconds, rest)); T.append((seconds, (yaw, 0, 0))); m.key(f'foot_{k}.place', *P).key(f'foot_{k}.turn', *T); lean_[k] = sum(np.exp(-((t - a - .02) / .17) ** 2) for a, *_ in ups[k])
    one = np.clip(lean_['r'], 0, 1) - np.clip(lean_['l'], 0, 1); one = smooth(one, .05, True); play = soft((t - LET + .3) / .4) * (1 - soft((t - CAUGHT) / .5)); stands = V(*c['base']['hips.place'])          # above 0: he stands on his left leg
    knees = sum(np.exp(-((t - a) / .16) ** 2) for a, kind, *_ in TOUCHES if kind == 'knee'); m.add('hips.place', rows(.10 * play, .34 * one - stands[1] * play, -.10 * play - .05 * np.abs(one))).add('hips.turn', rows(-stands[0] * 0 - 5 * one, -4 * knees, 4 * one))
    m.add('back.turn', rows(4 * one, 7 * play - 9 * knees, -5 * one)); m.solve(); H = m.W['head'][0]; d = way - H; down = np.degrees(np.arctan2(-d[:, 2], np.maximum(d[:, 0] + .6, .4))); side = np.degrees(np.arctan2(d[:, 1], np.maximum(d[:, 0] + 1.5, .6)))
    first = soft((t - .5) / .4) * (1 - soft((t - 7.75) / .5)); palm = m.of('look.turn') * 0; sees = np.where((t < LET)[:, None], V(18, 34, 0), np.where((t > CAUGHT)[:, None], V(16, 24, 0), rows(np.clip(side, -24, 24), np.clip(down, -24, 48), 0))); m.add('look.turn', smooth(sees, .05) * first[:, None])
    thigh = Hold('hips', (.20, 1.35, -.55), (.25, .15, -.95), (.55, .8, .1)); show = Hold('chest', (2.45, 1.15, -1.55), (.9, -.25, .1), (.05, .35, .94)); bal = one * .5; wide = Loose('chest', rows(.55 + .25 * np.sin(2.1 * t), 3.25 + .25 * bal, -.35 + .5 * np.abs(one) + .2 * np.sin(1.7 * t + 1)))
    catch = Hold('ground', high + V(-.35, .10, -.62) - V(0, 0, 0) + rows(0, 0, -.5 * soft((t - CAUGHT) / .16) * (1 - soft((t - CAUGHT - .2) / .3))), (.85, -.5, .1), (.1, .3, .94))
    m.hold('hand_r', c['right']).hold('weapon', c['weapon']).hold('hand_l', c['left'], (.25, .75, thigh, (.1, .5, .1)), (OUT, LET - .12, show, (.4, .4, 0)), (LET + .05, LET + .45, wide), (CAUGHT - .42, CAUGHT - .08, catch), (CAUGHT + .25, CAUGHT + .55, show), (CAUGHT + .6, IN - .05, thigh, (.4, .4, 0)), (IN + .12, IN + .75, c['left'], (.1, .5, .1)))
    for n, grip in (('fist_l', .42), ('index_l', .36)): m.key(n, (0, None), (.3, None), (.7, .15), (OUT, .55), (LET - .12, grip), (LET, .05), (LET + .5, .2), (CAUGHT - .2, .08), (CAUGHT + .02, .5), (IN - .1, .55), (IN + .1, .15), (IN + .7, None), (seconds, None))
    del m.W; m.solve(); p, R = m.W['hand_l']; K = SKELETON; held = p + mul(R, V(.05, .95, .32)); cp, cR = m.W['chest']; rest = cp + mul(cR, POCKET - K.place['chest']); C = np.where((t < LET)[:, None], held, np.where((t > CAUGHT)[:, None], held, way))
    gap = held - way; near_ = np.exp(-(t - LET) / .06) * (t >= LET) ; a, b = int(round(LET * RATE)), int(round(CAUGHT * RATE)); C = C + np.where(t >= LET, 1, 0)[:, None] * (gap[a] * near_[:, None]) * (t <= CAUGHT)[:, None] + (gap[b] * (np.exp((t - CAUGHT) / .09) * (t <= CAUGHT) * (t >= LET))[:, None])          # so that it lies in his palm where he lets it go and where he has it again
    seen = (t >= OUT) & (t <= IN - .12); C = np.where(seen[:, None], C, rest); spin = np.where(seen, 160 * np.sin(2.3 * t) * play, 0); Q = np.where(seen[:, None, None], turn(spin * .4, spin, 0), cR); size = np.ones(m.n); edge = np.flatnonzero(np.diff(seen.astype(int)) != 0); size[edge] = size[edge + 1] = 0.
    m.about['ball'] = C; return put_bone(m, BALL, C - mul(Q, POCKET - K.place[BALL]), Q @ K.turn[BALL], size)

# ---------------------------------------------------------------- he notices that somebody looks at him
SHADES = Hold('head', (1.28, .78, 1.52), (-.30, -.93, .10), (.45, -.12, -.88))                                # the left hand above his eyes, its edge at his brow
def notices(carry, seconds=9., shades=SHADES, waves=None, make=waiting, nods=1.):
    """He lifts his face, puts his left hand above his eyes and looks who is there, from the one side to the other; then he waves, not much, and nods. What he has in his right hand stays where it is. He looks up for most of the round: whoever comes near sees it at once."""
    m = make(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); r = lambda *q: row(m, *q); t = m.t; L = lambda *a: Loose('chest', a)
    m.add('look.turn', r((0, o), (.25, o), (.8, (8, -27, 0)), (1.6, (22, -29, -3)), (2.3, (24, -28, -3)), (3.2, (-16, -28, 3)), (3.9, (-14, -27, 3)), (4.4, (4, -25, -5)), (6.3, (4, -25, -5)), (6.6, (4, -14, -3)), (6.85, (4, -24, -3)), (7.5, (4, -18, 0)), (8.4, o), (seconds, o)))
    m.add('back.turn', r((0, o), (.3, o), (.95, (4, -8, 0)), (1.7, (9, -8, 0)), (2.4, (9, -8, 0)), (3.3, (-7, -8, 0)), (4.5, (0, -7, -3)), (6.3, (0, -7, -3)), (7.4, (0, -3, 0)), (8.4, o), (seconds, o))).add('hips.place', r((0, o), (.5, o), (1.3, (0, .18, -.02)), (2.5, (0, .18, -.02)), (3.5, (0, -.10, -.02)), (5.0, (0, .05, 0)), (8.2, o), (seconds, o)))
    w = np.sin(2 * np.pi * 1.7 * (t - 4.55)) * soft((t - 4.5) / .15) * (1 - soft((t - 6.25) / .2)); up_ = waves or (lambda w: Loose('chest', rows(1.35, 2.75 + .62 * w, 4.35 - .14 * np.abs(w)))); free = L(2.0, 2.6, 1.2); m.hold('weapon', c['weapon']) if c['weapon'] else None
    m.hold('hand_r', c['right']).hold('hand_l', c['left'], (.2, .65, free, (.4, .5, 0)), (.6, 1.1, shades, (.3, .3, 0)), (3.95, 4.45, up_(w), (.5, .5, 0)), (6.35, 6.9, L(1.7, 2.9, .4), (.4, .3, 0)), (6.9, 7.8, c['left'], (.2, .3, 0)))
    m.key('fist_l', (0, None), (.3, None), (.8, .06), (6.4, .06), (7.5, None), (seconds, None)).key('index_l', (0, None), (.3, None), (.8, .04), (6.4, .04), (7.5, None), (seconds, None)); return m

ABOVE_VISOR = Hold('head', (1.42, .70, 1.62), (-.25, -.95, .12), (.55, -.10, -.82))                          # the same for who has a flying helmet on
def salutes_from_the_tube(carry):
    """The missile defender: his launcher stays on his shoulder in his right hand."""
    return notices(carry, make=lambda c, s: TUBE.tube_stand(s))

# ---------------------------------------------------------------- the bird. Its body hangs on `other`, which is not there where a movement does not say so, its open wings on `sway2` and `sway3`, and those lie in his trunk as long as it does not fly (usa_ideas.py)
PERCH = V(-.35, .12, 14.82)                                                                                  # on his hood, in the model at rest
def lying_in_him(m, bone): p, R = m.W['chest']; return p + mul(R, SKELETON.place[bone] - SKELETON.place['chest']), R @ SKELETON.turn[bone]
def is_visited(carry, seconds=15.):
    """He has stood so still that a bird takes his hood for a bush: it comes down on it, looks about, preens itself and hops round. He holds his breath, looks up without moving his head much, and looks after it when it flies on."""
    m = begin(seconds, carry, True); c = CARRY[carry]; m.feet((c['feet'][0],), (c['feet'][1],)); breathe(m, .35, sway=.12); o = (0, 0, 0); r = lambda *q: row(m, *q); t = m.t; LAND, OFF = 1.9, 12.3
    m.add('look.turn', r((0, o), (1.5, o), (1.95, (0, 4, 2)), (2.5, (-4, -7, 0)), (4.6, (-4, -8, 0)), (5.4, (3, -4, -5)), (9.4, (3, -4, -5)), (10.2, (0, -6, 7)), (11.9, (0, -7, 7)), (12.3, (4, 2, 3)), (12.8, (26, -20, 0)), (13.7, (38, -24, 0)), (14.7, o), (seconds, o))).add('back.turn', r((0, o), (12.3, o), (12.9, (8, -5, 0)), (13.7, (11, -6, 0)), (14.8, o), (seconds, o)))
    held_still(m).solve(); H, R = m.W['head']; spot = H + mul(R, np.broadcast_to(PERCH - SKELETON.place['head'], (m.n, 3))); i, j = int(LAND * RATE), int(OFF * RATE); A, B = spot[i], spot[j]
    come = curve(((0, A + V(17, -13, 15)), (.9, A + V(6.5, -4.6, 5.2)), (1.45, A + V(1.3, -.9, 1.5)), (1.7, A + V(.2, -.1, .55)), (LAND, A), (seconds, A)), t); go = curve(((0, B), (OFF, B), (12.5, B + V(.7, .9, 1.3)), (13.0, B + V(4.5, 5.0, 4.6)), (14.0, B + V(15, 15, 13)), (seconds, B + V(17, 17, 15))), t); hops = sum(.34 * np.maximum(1 - ((t - a) / .085) ** 2, 0) for a in (4.9, 7.95, 8.25, 10.35))
    C = np.where((t < LAND)[:, None], come, np.where((t > OFF)[:, None], go, spot)) + V(0, 0, 1) * hops[:, None]; sits = (t >= LAND - .07) & (t <= OFF)
    jerk = lambda *q: np.interp(t, *np.array([y for a, b in q for y in ((a, b[0]), (a + .07, b[1]))]).T); yaw = jerk((1.0, (145, 145)), (1.6, (145, 150)), (2.5, (150, 196)), (3.2, (196, 128)), (3.9, (128, 160)), (4.87, (160, 40)), (7.92, (40, -35)), (8.22, (-35, -95)), (9.3, (-95, -60)), (10.3, (-60, 20)), (11.4, (20, 62)), (11.9, (62, 46)))
    preen = soft((t - 5.3) / .15) * (1 - soft((t - 7.3) / .2)); peck = sum(np.exp(-((t - a) / .07) ** 2) for a in (8.75, 9.0, 9.7)); pitch = 6 + preen * (24 + 11 * np.sin(2 * np.pi * 5 * t)) + 50 * peck - 20 * np.exp(-((t - 1.75) / .16) ** 2) + 14 * np.exp(-((t - 12.2) / .09) ** 2) - 22 * soft((t - OFF) / .1); roll = preen * 24 * np.sign(np.sin(2 * np.pi * .9 * (t - 5.3))) + 5 * np.sin(2 * np.pi * 2.6 * t) * (sits & (t > 10.4) & (t < 11.3))
    Q = turn(yaw, smooth(pitch, .02), smooth(roll, .03)); there = (t >= 1 / RATE) & (t <= seconds - 1 / RATE); size = soft((t - .1) / .5) * (1 - soft((t - 13.7) / .6)); flies = (~sits | ((t > 10.5) & (t < 11.1))) & (size > .02) & there
    m.hold('other', Hold('ground', C, Q[:, :, 0], Q[:, :, 2])); del m.W; m.set('other.size', np.maximum(size, 1e-3) * there); m.solve(); m.W['other'] = (C, Q); beats = 2 * np.pi * 6.1 * t
    for bone, e in (('sway2', 1), ('sway3', -1)):
        a = np.where(t < 1.2, 14 + 48 * np.sin(beats), 22 + 52 * np.sin(beats)); W_ = Q @ turn(-8 * e, 0, a * e); hinge_ = C + mul(Q, V(.10, .17 * e, .62)); P0, R0 = lying_in_him(m, bone); off = POCKET - SKELETON.place[bone]; P = np.where(flies[:, None], hinge_ - mul(W_, off), P0); S = np.where(flies, size, 1.); edge = np.flatnonzero(np.diff(flies.astype(int)) != 0); S[edge] = S[edge + 1] = 0.
        if flies.any(): P = np.where(flies[:, None], hinge_ - mul(W_, off) * np.where(flies, size, 1.)[:, None], P0)
        m.W[bone] = (P, np.where(flies[:, None, None], W_, R0)); m.ch[bone + '.size'] = S
    return m.place_bones()
def startled(make):
    """The same as ever, and a bird that sat on his hood is up and away: between what he did and this it rises and is gone."""
    def made(carry): m = make(carry); m.hold('other', Hold('chest', (-1.5, 3.5, 13.))); hasattr(m, 'W') and delattr(m, 'W'); m.set('other.size', 1e-3); return m
    return made

# ---------------------------------------------------------------- the silk of his parachute under his left arm. The bale hangs on `sway`, its tail on `sway2` and `sway3`
BALE = Hold('chest', (.05, 2.02, -1.02), (.97, -.12, -.16), (.1, .28, .95)); ROUND_IT = Hold('chest', (1.45, 1.95, -1.75), (.35, -.80, .30), (.35, .25, .90))          # the left arm goes round it from outside, the hand before it
def with_silk(make, falls=None):
    """What he does with legs and right hand all do. The bale stays between arm and ribs; its tail hangs down behind him, lies on the ground and is drawn along. Who falls lets go of it: it drops beside him."""
    def made(carry):
        m = make(carry); K = SKELETON; t = m.t
        if falls is None: m.hold('hand_l', ROUND_IT).set('elbow_l', (-.55, .85, -.35)).set('elbow_l.own', .8).set('fist_l', .55).set('index_l', .5); hasattr(m, 'W') and delattr(m, 'W'); m.solve()
        hasattr(m, 'W') or m.solve(); W = m.W; P, R = BALE.world(W, m.n); P = P.copy()
        if falls is not None:          # from that second on it falls as things fall, and lies there on its side
            s = np.maximum(t - falls, 0); i = max(int(round(falls * RATE)), 0); v = (P[i] - P[max(i - 2, 0)]) * RATE / 2 * .5 + V(0, 9, 2); low = .62; end = (v[2] + np.sqrt(v[2] ** 2 + 2 * G * max(P[i][2] - low, .1))) / G; u = np.minimum(s, end); D = P[i] + v * V(1, 1, 0) * (u + .15 * (1 - np.exp(-(s - u) / .15)))[:, None]; D[:, 2] = P[i][2] + v[2] * u - G * u ** 2 / 2; on = s > 0
            yaw = np.degrees(np.arctan2(R[i][1, 0], R[i][0, 0])); P = np.where(on[:, None], D, P); R = np.where(on[:, None, None], part_way(np.repeat(R[i:i + 1], m.n, 0), turn(np.full(m.n, yaw + 30), 0, 84), soft(s / end)), R)
        way = m.about.get('way', 0.); w = 2 * np.pi * t / m.seconds; A = P + mul(R, np.broadcast_to(V(-1.3, 0, -.25), P.shape)); flat = lambda z: np.maximum(z, .16); hips = W['hips'][0]; goes_ = way > 0
        # where the two knots of the tail are: behind him by as much as the cloth is long, and the farther the faster he goes
        far = (4.6, 8.6) if way > 14 else (3.6, 7.4) if goes_ else (1.5, 4.2); side = 2.1; B = np.stack([hips[:, 0].mean() * (1 if goes_ or m.loop else 0) + (0 if goes_ or m.loop else 1) * hips[:, 0] - far[0] + .18 * np.sin(2 * w), side + .25 * np.sin(w + .6), flat((.9 if goes_ else .3) + (.45 if way > 14 else .2) * np.sin(2 * w - 1.) * goes_)], -1); C = np.stack([B[:, 0] - (far[1] - far[0]), side + .5 * np.sin(w - .5) * goes_ + .35, flat(.2 + (.22 * np.sin(2 * w - 2.4) if goes_ else 0 * w))], -1)
        if falls is not None:
            i = max(int(round(falls * RATE)), 0); k = soft((t - falls) / .7)[:, None]; B = B[i] + (P - V(1.9, -.9, 0) - B[i]) * k; C = C[i] + (P - V(4.1, -2.4, 0) - C[i]) * k; B[:, 2], C[:, 2] = flat(B[:, 2] - .4 * k[:, 0]), flat(C[:, 2])
        d0, d1, d2 = unit(B - A), unit(C - B), unit(C - B); up = V(0, 0, 1); lay = lambda d: np.stack([np.cross(np.cross(d, up) / np.maximum(np.linalg.norm(np.cross(d, up), axis=-1, keepdims=True), 1e-6), d), -np.cross(d, up) / np.maximum(np.linalg.norm(np.cross(d, up), axis=-1, keepdims=True), 1e-6) * -1, d], -1)          # the tail runs along z of its bones at rest
        def frame_z(d): y = np.cross(d, up); y = unit(y); x = np.cross(y, d); return np.stack([x, y, d], -1)
        W['sway'] = (P, R); W['sway2'] = (B, frame_z(unit(d0 + d1))); W['sway3'] = (C, frame_z(d2)); return m.place_bones()
    return made

AS = {'shoulder_ball': 'shoulder', 'shoulder_notice': 'shoulder', 'tube_notice': 'tube', 'pilot_notice': 'pilot', 'sniper_bird': 'sniper'} | ({'pilot_silk': 'pilot'} if told('landed') else {})
RESTS = ('stand', 'look_about', 'shift_weight', 'helmet')
def mended(sets):
    """Ways to carry that have only what they do otherwise; for the rest they are `AS` somebody."""
    rests = lambda way: {n: sets[way][n] for n in RESTS}; shown = lambda f: lambda c: (lambda m: m.set('load.size', 0.))(f(c))          # the aerial of the pilot's radio
    ways = {'shoulder_ball': rests('shoulder') | dict(look_about=keeps_it_up), 'shoulder_notice': rests('shoulder') | dict(stand=notices), 'tube_notice': rests('tube') | dict(stand=TUBE.with_strap(salutes_from_the_tube)), 'pilot_notice': rests('pilot') | dict(stand=shown(lambda c: notices(c, shades=ABOVE_VISOR))),
        'sniper_bird': rests('sniper') | dict(look_about=is_visited, helmet=is_visited) | {n: startled(sets['sniper'][n]) for n in ('run', 'walk', 'raise')}}
    if told('landed'):
        p = sets['pilot']; carried_on = {n: shown(with_silk(p[n])) for n in ('stand', 'walk', 'run', 'limp', 'wounded', 'hurt', 'cheer')} | {n: shown(with_silk(look_about)) for n in RESTS[1:]}          # one arm is full: no radio and no straps
        ways['pilot_silk'] = carried_on | {n: with_silk(f, .12) for n, f in p.items() if n.startswith(('die_', 'crash')) and n != 'die_landed' or n in ('blown_up', 'flail', 'surrender')} | {n: with_silk(p[n], -9.) for n in ('give_up',) if n in p}
    return sets | ways
