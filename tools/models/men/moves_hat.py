# moves_hat.py: what three of China's soldiers do in a way of their own: who has lost his cap and has a hat, who has a helmet that is too large, and who has a live goose in his pack (china_finds.py). moves.py brings these movements in as ways to carry of their own, `bayonet_hat`, `bayonet_helmet` and `bayonet_goose`; the man's file names them in `brings`, and whatever is not here he does as all others.
# Hips, back, legs and feet are those of the movement that everybody has, and so are its seconds and its way: only his arms, what he carries and what he wears do something else. The game's logic knows nothing of it.
# What he wears hangs on the bone `hat`. A movement that says nothing of it leaves it as it lies at rest: a little askew on his head, or over his eyes.
from moves import *
from china_finds import HAT_LIES, HAT_RIM, HELMET_LIES, HELMET_RIM

ON_HEAD = SKELETON.way('head', 'hat')
def worn(m, yaw=0., pitch=0., roll=0., at=(0, 0, 0)):
    """What he wears, turned and pushed on his head against where it lies at rest: degrees, and places in the space of the head; rows over time."""
    hasattr(m, 'W') or m.solve(); p, R = m.W['head']; m.W['hat'] = (p + mul(R, np.broadcast_to(ON_HEAD + np.asarray(at, float), (m.n, 3))), R @ turn(*(np.broadcast_to(a, (m.n,)) for a in (yaw, pitch, roll)))); return m.place_bones()
def stopping(carry, seconds):
    """Out of the run he comes to stand, gives way in the knees for a moment, and goes on waiting."""
    m = waiting(carry, seconds); m.loop = False; down = curve(((0, .5), (.16, 1), (.5, .25), (.8, 0), (seconds, 0)), m.t)[:, 0]; return m.add('hips.place', rows(.25 * down, 0, -.42 * down)).add('hips.turn', rows(0, -4 * down, 0)).add('back.turn', rows(0, 9 * down, 0))
def one(m, *keys): return row(m, *keys)[:, 0]

# ---------------------------------------------------------------- the hat
STRAIGHT = dict(yaw=0., pitch=-7., roll=-9.)                                                               # as he likes it. At rest it has slipped from there, to the right and over his brow
CROWN = Hold('head', (.10, .80, 1.86), (.20, -.80, .55), (-.95, -.25, -.10))                                # the palm on the crown from his left, the fingers over its top: so low that the elbow stands far out
BRIM = Hold('head', (1.20, 1.08, 1.06), (-.45, -.88, -.10), (-.88, .45, 0))                                  # the fingers on its rim and the thumb below, left before his face
ONE_HANDED = Hold('weapon', (1.6, -.05, .22), (0, .1, -1), (1, 0, 0))                                       # the rifle in one hand, where it hangs level
def at_his_side(w=0., way='run', c=None):
    """The rifle beside his right thigh, its mouth ahead and a little up; it swings as the arm does."""
    a = -np.cos(np.asarray(w, float) - .15); far, (x, z) = (.62, (.78, .62)) if way == 'run' else (.40, (.93, .36)); at = V(.35, -2.35, -2.75) if way == 'run' else V(-.55, -2.35, -3.35)
    return Hold('chest', at + np.stack([-.85 * far * a, 0 * a, -.4 * far * a], -1), np.stack([x + 0 * a, .04 + 0 * a, z - .10 * a], -1), (-z, 0, x))
def holds_it_on(make, way):
    """He goes as all do, and his left hand lies on the hat, the elbow high: so his outline is another one from every side, and one knows him from above."""
    def made(carry):
        m = make(carry); w = 2 * np.pi * (m.t / m.seconds); jolt = np.cos(2 * w - 2.0); m.hold('weapon', at_his_side(w, way)).hold('hand_r', ONE_HANDED).hold('hand_l', CROWN)
        m.set('elbow_l', (.12, 1, -.05)).set('elbow_l.own', 1.).add('shoulder_l', 12, 0).set('elbow_r', (-.9, -.45, -.3)).set('elbow_r.own', .3).set('fist_l', .30).set('index_l', .22).set('fist_r', .85).set('index_r', .85)
        return worn(m, STRAIGHT['yaw'] + 2 * np.cos(w), STRAIGHT['pitch'] + 2.5 * jolt, STRAIGHT['roll'] + 2 * np.cos(w - .5), rows(0, 0, .03 * jolt))
    return made
def lets_go(m): return m.key('fist_l', (0, None), (.3, None), (.8, .62), (1.5, .6), (1.8, .3), (m.seconds - 1.2, .4), (m.seconds - .45, None), (m.seconds, None)).key('index_l', (0, None), (.3, None), (.8, .3), (m.seconds - 1.2, .3), (m.seconds - .45, None), (m.seconds, None))
FREE = Loose('chest', (2.0, 2.5, .6))
def slips(m, t0, t1):
    """It is straight until t0, and slides back askew by itself until t1, in two jerks."""
    return 1 - .55 * soft((m.t - t0) / .22) - .45 * soft((m.t - t1 + .25) / .25)
def sets_it_straight(carry, seconds=4.2):
    """He takes it by its rim, pulls it straight, claps it down on the crown, and is content. Then it slides askew again."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); pull = one(m, (0, 0), (.85, 0), (1.18, 1.25), (1.42, 1.), (seconds, 1)) * slips(m, 3.0, 3.75); clap = knock(m.t, 1.92, 2.2, .5) + .8 * knock(m.t, 2.28, 2.2, .5)
    m.add('look.turn', row(m, (0, o), (.3, o), (.9, (4, 11, 7)), (1.2, (2, 7, -6)), (1.6, (3, 5, 0)), (2.0, (3, 7, 0)), (2.7, (2, -3, 0)), (3.3, (2, -2, 0)), (seconds, o)) + rows(0, 3 * clap, 0)).add('back.turn', row(m, (0, o), (.3, o), (1.1, (3, 2, 0)), (2.3, (2, 1, 0)), (3.2, o), (seconds, o)))
    over = moved(CROWN, (0, .1, .75)); held_still(m, left=((.2, .6, FREE, (.3, .4, 0)), (.55, .92, moved(BRIM, np.stack([0 * pull, -.10 * pull, .22 * pull], -1)), (.2, .3, 0)), (1.45, 1.78, over, (.1, .5, .3)), (1.84, 1.94, CROWN), (2.02, 2.14, over), (2.2, 2.3, CROWN), (2.5, 2.9, FREE, (.3, .5, .3)), (2.85, 3.5, c['left'], (.3, .3, 0))))
    return worn(lets_go(m), 0, STRAIGHT['pitch'] * pull, STRAIGHT['roll'] * pull, rows(0, 0, -.05 * clap))
def comes_to_a_stop(carry, seconds=1.9):
    """Out of the run: he catches himself, pulls the hat straight with the hand that is on it already, and takes the rifle in both hands again."""
    m = stopping(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); pull = (1 + .9 * knock(m.t, .55, 1.6, .6)) * slips(m, 1.25, 1.8)
    m.add('look.turn', row(m, (0, o), (.3, (0, 4, 0)), (.7, (3, 5, -5)), (1.1, (2, -2, 0)), (seconds, o)))
    held_still(m, right=()); m.hold('weapon', at_his_side(np.pi / 2), (.30, .85, c['weapon'])).hold('hand_r', ONE_HANDED, (.62, .95, c['right'])).hold('hand_l', CROWN, (.34, .52, BRIM), (.86, 1.12, FREE, (.2, .3, 0)), (1.05, 1.5, c['left'], (.2, .3, 0)))
    m.key('fist_l', (0, .3), (.8, .35), (1.4, None), (seconds, None)).key('index_l', (0, .22), (.8, .3), (1.4, None), (seconds, None)); return worn(m, 0, STRAIGHT['pitch'] * pull, STRAIGHT['roll'] * pull)
def looks_from_under_it(carry, seconds=6.5):
    """He looks about as all do, and keeps two fingers at the rim, for it turns with his head a little later than he does."""
    m = look_about(carry, seconds); c = CARRY[carry]; yaw = m.of('look.turn')[:, 0]; late = spring(yaw, 1.5, .35) - yaw; on = soft((m.t - .9) / .4) * (1 - soft((m.t - 4.9) / .5))
    m.hold('hand_l', c['left'], (.3, .7, FREE, (.3, .4, 0)), (.65, 1.1, moved(BRIM, np.stack([0 * on, -.004 * late, .12 * on], -1)), (.2, .3, 0)), (4.75, 5.15, FREE, (.2, .3, 0)), (5.1, 5.9, c['left'], (.3, .3, 0)))
    return worn(m, .30 * late, STRAIGHT['pitch'] * .8 * on, STRAIGHT['roll'] * .8 * on)

# ---------------------------------------------------------------- it comes off when he falls
def rolls(m, at, pace, heading, bends, rim, lies, spins_in_air=1., lifts=7., runs=.85, done=.28, thick=.50):
    """What he wears leaves his head at the second `at`, flies, comes down on its rim, rolls on like a coin in a curve, leans over and lies on the ground, shaking a little. pace, lifts: how fast it goes off and up; heading: where to, in degrees; bends: to which side its way bends, 1 left, and the top of it with it; runs: seconds that it rolls; done: so long before the end it lies still; it stays near where he stood: six steps away the ground of a map is often a hand higher, and it would lie in it. lies: as askew as it is made, which is taken back, so that it lies level; thick: how high its middle is then: the rim a little above the ground, which is seldom as level as here."""
    hasattr(m, 'W') or m.solve(); i = int(round(at * RATE)); P, R = m.W.get('hat') or (m.W['head'][0], m.W['head'][1]); p0, R0 = P[i], R[i]; s = np.maximum(m.t - at, 0); lean0 = np.radians(14.); h0 = np.radians(heading)
    end = (lifts + np.sqrt(lifts ** 2 + 2 * G * (p0[2] - rim * np.cos(lean0) - thick))) / G; u = np.maximum(s - end, 0); tau = runs * .6; far = pace * tau * (1 - np.exp(-u / tau)); turned_ = bends * (1.1 * (u / runs) + .9 * soft(u / runs) ** 2) * (1 - .0 * u); stop = min(m.seconds - done - at - end, runs * 1.15)
    lean = lean0 + (np.pi / 2 - lean0) * soft((u - .55 * stop) / (.45 * stop)) ** 1.4; wobble = np.radians(9) * np.exp(-np.maximum(u - stop, 0) / .11) * np.sin(np.maximum(u - stop, 0) * 34); lean = lean - np.abs(wobble); head = h0 + np.minimum(turned_, turned_[np.argmin(np.abs(u - stop))] if (u > stop).any() else np.inf) if bends > 0 else h0 + np.maximum(turned_, turned_[np.argmin(np.abs(u - stop))] if (u > stop).any() else -np.inf)
    step_ = np.r_[0, np.diff(far)]; way = np.stack([np.cos(head), np.sin(head), 0 * head], -1); track = np.cumsum(step_[:, None] * way, 0); left_ = np.stack([-np.sin(head), np.cos(head), 0 * head], -1); side = -np.sign(bends) * left_          # the crown points away from the middle of the curve
    axis = side * np.cos(lean)[:, None] + V(0, 0, 1) * np.sin(lean)[:, None]; up_ = V(0, 0, 1) * np.cos(lean)[:, None] - side * np.sin(lean)[:, None]; base = np.stack([way, np.cross(axis, way), axis], -1); spin_ = np.degrees(far / rim) * -np.sign(bends); Q = base @ turn(spin_) @ back(about((1, 0, 0), lies[1]) @ about((0, 1, 0), lies[0]))
    land = p0 * V(1, 1, 0) + .35 * pace * end * V(np.cos(h0), np.sin(h0), 0); rolls_ = land + track + up_ * rim - up_[:1] * V(1, 1, 0) * rim + V(0, 0, thick); k = np.clip(s / end, 0, 1); flies = np.stack([p0[0] + (rolls_[0, 0] - p0[0]) * k, p0[1] + (rolls_[0, 1] - p0[1]) * k, p0[2] + lifts * s - G * s ** 2 / 2], -1)
    air = part_way(np.repeat(R0[None], m.n, 0), np.repeat(Q[:1], m.n, 0), soft(k)) @ turn(0, 360 * spins_in_air * k, 0); on = (s > 0)[:, None]; down = (s >= end)[:, None]
    m.about['beside_him'] = ('hat',); m.W['hat'] = (np.where(on, np.where(down, rolls_, flies), P), np.where(on[..., None], np.where(down[..., None], Q, air), R)); return m.place_bones()
def loses(make, at, **k): return lambda c: rolls(make(c), at, **k)

# ---------------------------------------------------------------- the helmet that is too large
SEES = dict(yaw=0., pitch=-17., roll=-3.)                                                                   # pushed up, so that he sees something
def bobs(make, deep):
    """It jumps with each of his steps, and comes down over his eyes again."""
    def made(carry): m = make(carry); w = 2 * np.pi * (m.t / m.seconds); j = .5 - .5 * np.cos(2 * w - 1.1); return worn(m, 5 * deep * np.cos(w - .6), deep * (-9 * j + 2), 3.5 * deep * np.cos(w - .9), rows(0, 0, deep * .17 * j ** 2))
    return made
RIM = lambda up_: Hold('head', np.stack([1.18 - .12 * up_, 0 * up_ + 1.08, -.24 + .54 * up_], -1), (-.20, -.75, .63), (-.20, .62, .74))          # the fingers below its rim, aslant from his left
def pushes_it_up(m, at, fall):
    """From the second `at` on: two fingers go up below the rim and push it back, twice; then he sees. fall: so many seconds before the end it comes down over his eyes again, and once more a little."""
    a, n = at, m.seconds; up_ = one(m, (0, 0), (a + .55, 0), (a + .75, .62), (a + .92, .50), (a + 1.12, 1.), (n, 1)); drop = soft((m.t - (n - fall)) / .13); up_ = up_ * (1 - drop) + .16 * knock(m.t, n - fall + .13, 3.2, .4) * (m.t < n - .02)
    o = (0, 0, 0); m.add('look.turn', row(m, (0, o), (max(a - .1, .02), o), (a + .5, (2, -13, 2)), (a + .9, (2, -6, 2)), (a + 1.4, (-4, 2, 0)), (n - .2, o), (n, o)))
    c = CARRY[m.about['carry']]; held_still(m, left=((a, a + .36, FREE, (.3, .3, 0)), (a + .30, a + .6, RIM(up_), (.3, .1, -.2)), (a + 1.25, a + 1.55, FREE, (.3, .1, 0)), (a + 1.5, a + 2.1, c['left'], (.3, .3, 0))))
    m.key('fist_l', (0, None), (a, None), (a + .45, .5), (a + 1.3, .5), (a + 1.9, None), (n, None)).key('index_l', (0, None), (a, None), (a + .45, .04), (a + 1.3, .1), (a + 1.9, None), (n, None)); return worn(m, 0, SEES['pitch'] * up_, SEES['roll'] * up_, rows(-.10 * up_, 0, .10 * up_))
def peers_out(carry, seconds=5.2): return pushes_it_up(waiting(carry, seconds), .5, 1.0)
def stops_blind(carry, seconds=3.4):
    """Out of the run: it has come down over his eyes, he stops and pushes it up."""
    return pushes_it_up(stopping(carry, seconds), .2, .55)
def turns_within_it(carry, seconds=6.5):
    """His head turns, and the helmet comes after it."""
    m = look_about(carry, seconds); yaw = m.of('look.turn')[:, 0]; late = spring(yaw, 1.15, .40) - yaw; return worn(m, .75 * late, 0, .05 * late)

# ---------------------------------------------------------------- the goose in his pack
NECK_FROM = V(-.94, .50, 1.06); NECK = float(np.linalg.norm(SKELETON.way('pack', 'pet') - NECK_FROM))          # where her neck comes out of the pack, in the space of that, and how long it is from there to her head
def looks(m, yaw=0., duck=0., nods=0., reach=0., upright=.65, lags=.35):
    """Her head: level, whatever the man does below her, and a little late behind him. yaw: where she looks, in degrees to the left of where he faces; duck: how much of her neck is drawn in; nods: degrees that her beak points down; reach: how far she stretches ahead; upright: how much her neck stands up straight and does not lean with the pack."""
    hasattr(m, 'W') or m.solve(); W, n = m.W, m.n; row_ = lambda a: np.broadcast_to(np.asarray(a, float), (n,)); yaw, duck, nods, reach, upright = map(row_, (yaw, duck, nods, reach, upright)); p, R = W['pack']; way = SKELETON.way('pack', 'pet') - NECK_FROM; foot = p + mul(R, NECK_FROM)
    C = W['chest'][1]; ahead = unit(C[:, :, 0] * V(1, 1, 0) + 1e-6); flat = np.stack([ahead, np.cross(np.broadcast_to(V(0, 0, 1), ahead.shape), ahead), np.broadcast_to(V(0, 0, 1), ahead.shape)], -1); leans = mul(R, way); stands = mul(flat, way); up_ = unit(leans * (1 - upright)[:, None] + stands * upright[:, None]) * NECK
    at = foot + up_ * (1 - duck)[:, None] + mul(flat, rows(reach - .12 * duck, 0 * yaw, 0 * yaw)); late = spring(at, 4., .6, m.loop) - at; W['pet'] = (at + lags * late * (1 - .6 * duck)[:, None], flat @ turn(yaw, nods, 0)); return m.place_bones()
def jerks(m, *keys, quick=.10):
    """She holds her head still and then has it elsewhere at once: (second, value), each reached so long after."""
    y = np.full(m.n, float(keys[0][1]))
    for (_, a), (t, b) in zip(keys, keys[1:]): y = y + (b - a) * soft((m.t - t) / quick)
    return y
def she(make, yaw=((0, 0),), **how):
    """What all do, and she looks where `yaw` says; everything else of `looks` as a number or as a function of the movement."""
    return lambda c: (lambda m: looks(m, jerks(m, *yaw), **{k: v(m) if callable(v) else v for k, v in how.items()}))(make(c))
def waddles(m): w = 2 * np.pi * m.t / m.seconds; return .16 * np.cos(2 * w - .6)          # her head goes ahead and waits for the rest of her, as with everything that has such a neck
PEEKS = .55                                                                                                 # so much of her neck is drawn in while he aims
def ducks(m): return PEEKS + (.94 - PEEKS) * snap(m.t, 0, .05, .30, .30)
def pulls_his_cap(m):
    """Three times she plucks at his cap. Up goes his hand, and she looks the other way."""
    pluck = sum(snap(m.t, t, .08, .03, .14) for t in (.34, .62, .90)); near = soft((m.t - .1) / .2) * (1 - soft((m.t - 1.08) / .16)); return looks(m, jerks(m, (0, 0), (.1, -24), (1.12, 128), (3.4, 40), (3.9, 0)), nods=10 * near + 14 * pluck, reach=.42 * near + .22 * pluck)
def lives(make):
    """The pack is torn off and she with it, her neck drawn in. It lies, she puts her head out, and looks at one thing after the other: nothing has happened to her."""
    def made(c): m = make(c); t = m.t; lands = m.about['down'] + .08; out = soft((t - lands - .28) / .22); return looks(m, jerks(m, (0, 0), (lands + .55, 62), (lands + .88, -58), (lands + 1.16, 24)), duck=.90 * soft(t / .10) * (1 - out) + .12 * out, upright=soft((t - lands + .1) / .15), lags=0.)
    return made
def goose(b):
    still = ((0, 0), (.5, 58), (1.25, 24), (1.9, -52), (2.7, -18), (3.2, 12), (4.4, 0)); dips = lambda m: soft((m.t - 3.25) / .16) * (1 - soft((m.t - 3.95) / .16)); falls_ = {n: lives(b[n]) for n in ('die_back', 'die_back_2', 'die_back_3', 'die_front', 'die_spin', 'crash', 'crash_2', 'crash_3')} | {n: she(b[n], duck=.9, upright=0., lags=0.) for n in ('blown_up', 'flail')}
    return dict(stand=she(b['stand'], still, nods=lambda m: 52 * dips(m), duck=lambda m: .26 * dips(m)), look_about=she(b['look_about'], ((0, 0), (.9, -60), (2.4, 20), (3.2, 70), (4.9, -25), (5.9, 0))), helmet=lambda c: pulls_his_cap(b['helmet'](c)), walk=she(b['walk'], ((0, 54), (.44, -54), (.99, 54)), reach=waddles), run=she(b['run'], ((0, 26), (.28, -26), (.62, 26)), reach=lambda m: .8 * waddles(m), duck=.10, nods=6.),
                aim=she(b['aim'], ((0, 0), (1.2, 34), (2.2, -30), (3.3, 0)), duck=PEEKS), fire=she(b['fire'], duck=ducks, nods=12), take_aim=she(b['take_aim'], duck=lambda m: PEEKS * soft(m.t / .25)), **{'raise': she(b['raise'], duck=lambda m: PEEKS * soft(m.t / .3))}, lower=she(b['lower'], ((0, 0), (.45, 30), (.68, 0)), duck=lambda m: PEEKS * (1 - soft((m.t - .3) / .3))), load=she(b['load'], ((0, 0), (.4, -46), (1.1, -64), (1.9, 30), (2.7, 0))), **falls_)

# ---------------------------------------------------------------- the ways to carry
def gives_way(make, **how):
    """What all others do with a cap: a wide rim is pushed aside by an arm beside his head, or by the pack when he looks up."""
    return lambda c: worn(make(c), **how)
def jumps(make, k):
    """With each shot it jumps up from his brow, comes down again, and has slipped as before."""
    def made(c): m = make(c); j = snap(m.t, 0, .05, .06, .40); return worn(m, 0, -7 * k * j, -2.5 * k * j, rows(-.16 * j, 0, .27 * j))
    return made
def both_ways(b, k):
    """Where a rim would go through something in the movements that all have: k says how much wider than the helmet it is."""
    how = dict(cheer=dict(roll=6 * k, at=(0, -.22, .10)), slide_down=dict(roll=7.5, at=(0, -.24, .06) if k > 1 else (0, -.38, -.04)), unpack=dict(pitch=13, at=(.12, 0, .10)), pack=dict(pitch=13, at=(.12, 0, .10))); return {n: gives_way(b[n], **q) for n, q in how.items() if n in b} | {'fire': jumps(b['fire'], k)}
def mended(sets):
    """Ways to carry that have only what they do otherwise; what is not here is as in `bayonet`, `hip` and so on. `_hat`, `_helmet`, `_goose`: who has lost his cap, who has too large a helmet, who carries a goose."""
    from moves_china import belt, with_
    def fallen(b, **k): return {n: loses(b[n], pace=11, heading=h, bends=c, **k) for n, h, c in (('die_back', 50, 1.5), ('die_back_2', 95, -1.5), ('die_back_3', 5, 1.5), ('die_front', 95, 1.5), ('die_spin', 10, -1.5))}          # to where nobody falls and nothing else lies
    def helmet_on(b, *then): return dict(run=bobs(b['run'], 1.), walk=bobs(b['walk'], .5), halt=with_(stops_blind, *then), helmet=with_(peers_out, *then), look_about=with_(turns_within_it, *then), **fallen(b, at=.07, rim=HELMET_RIM, lies=HELMET_LIES, thick=.55, spins_in_air=0., runs=.6, lifts=14.), **both_ways(b, 1.))
    b = sets['bayonet']; return sets | {'bayonet_hat': dict(run=holds_it_on(b['run'], 'run'), walk=holds_it_on(b['walk'], 'walk'), halt=comes_to_a_stop, helmet=sets_it_straight, look_about=looks_from_under_it, **fallen(b, at=.07, rim=HAT_RIM, lies=HAT_LIES, lifts=14.), **both_ways(b, 1.5)),
                                        'bayonet_helmet': helmet_on(b), 'bayonet_goose': goose(b), 'hip_helmet': helmet_on(sets['hip'], belt)}
