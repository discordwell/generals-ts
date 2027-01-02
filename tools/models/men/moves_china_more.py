# moves_china_more.py: what China's people do that is theirs alone: ways to carry that come with a thing one of them wears, and movements of a state the others do not have. moves.py brings it in behind all others.
#   case_umbrella: the hacker who opens an umbrella over his computer and not over himself. bayonet_asleep, rpg_asleep: who falls asleep on his feet while the row stands. pistol_leads: China's officer. What they wear is in china_more.py.
# The game's logic knows nothing of it: seconds and ways are those of the movement that everybody has.
import math
from moves import *
from moves_china import at_the_keys, dish_up, falls_over_the_keys
from china_more import CANOPY, GRIP, HUB, ON_PACK

def rest_of(b): M = np.eye(4); M[:3, 3], M[:3, :3] = SKELETON.place[b], SKELETON.turn[b]; return M
def sized(m, bone, k): m.ch[bone + '.size'] = np.broadcast_to(np.asarray(k, float), (m.n,)).copy(); return m

# ---------------------------------------------------------------- the umbrella
FOOT, LEANS = V(3.95, 4.0, 0), unit(V(1.3, -3.1, 5.2))                                                      # it stands beside the case on his left and leans over it
def upright(way):
    """The turn whose third axis points along `way`, its first as far ahead as it can."""
    z = unit(np.asarray(way, float)); x = unit(V(1, 0, 0) - z * z[..., :1]); return np.stack([x, np.cross(z, x), z], -1)
def holds_up(m, o, R, open_):
    """Its foot is at o and its stick goes along the third axis of R; the canopy is so far open."""
    A = back(ON_PACK[:3, :3]); p0, T = SKELETON.place['pet'], R @ A; m.W['pet'] = (o + mul(T, np.broadcast_to(p0 - ON_PACK[:3, 3], o.shape)), T); m.W['hat'] = (o + R[:, :, 2] * HUB, R); sized(m, 'hat', open_); return m.place_bones()
def puts_it_up(carry='case', seconds=4.):
    """With the lid open he reaches behind him with his left hand, draws the umbrella out from behind his pack, plants it beside the case, and it springs open over the computer. He himself sits in the sun."""
    m = dish_up(carry, seconds).solve(); f = seconds / 4.; t = m.t / f; n = m.n; P, Q = m.W['pet']; A = back(ON_PACK[:3, :3]); R0 = Q @ ON_PACK[:3, :3]; o0 = P + mul(Q, np.broadcast_to(ON_PACK[:3, 3] - SKELETON.place['pet'], (n, 3)))
    k = soft((t - 2.92) / .52); R = part_way(R0, np.repeat(upright(LEANS)[None], n, 0), k); o = o0 * (1 - k)[:, None] + FOOT * k[:, None] + V(.2, 1.5, 1.6) * (4 * k * (1 - k))[:, None]
    grip = o + R[:, :, 2] * (GRIP + 2.5 * k)[:, None] + V(-.35, .45, .25); first, then = m.holds['hand_l']; then = [q for q in then if q[1] < 2.8 * f]; m.hold('hand_l', first, *then, (2.72 * f, 2.94 * f, Loose('ground', grip), (-.3, .8, .2)), (3.52 * f, 3.98 * f, keys(m.t, 1), (0, .3, .5)))
    for h in ('fist_l', 'index_l'): y = m.of(h); y[:] = y + (.9 - y) * (soft((t - 2.84) / .1) * (1 - soft((t - 3.52) / .14)))
    pop = soft((t - 3.40) / .14) + .09 * knock(m.t, 3.52 * f, 3.6, .3) * (t < 3.99); m.solve(); return holds_up(m, o, R, pop)
def under_it(carry='case', seconds=4.8):
    """He works, and it trembles a little with the wind."""
    m = at_the_keys(carry, seconds).solve(); w = 2 * np.pi * m.t / seconds; R = np.repeat(upright(LEANS)[None], m.n, 0) @ turn(0, 1.3 * np.sin(w) + .5 * np.sin(3 * w), .9 * np.sin(2 * w + 1)); return holds_up(m, np.repeat(FOOT[None], m.n, 0), R, 1.)
def left_standing(carry='case', seconds=3.3):
    """Shot at the keys: his arm flies up and strikes it over to the side, and there it lies on its rim before he comes down on the case."""
    m = falls_over_the_keys(carry, seconds); hasattr(m, 'W') or m.solve(); s = np.clip((m.t - .18) / .70, 0, 1); k = s ** 1.6 - .05 * np.abs(np.sin((m.t - .88) * 15)) * np.exp(-np.maximum(m.t - .88, 0) * 7) * (m.t > .88); R = part_way(np.repeat(upright(LEANS)[None], m.n, 0), np.repeat(upright(V(.28, .80, .56))[None], m.n, 0), k); return holds_up(m, np.repeat(FOOT[None], m.n, 0) + V(0, 0, .1), R, 1.)
def furled(make):
    """All else that he does he does with it closed behind his pack."""
    def made(c): m = make(c); hasattr(m, 'W') or m.solve(); return sized(m, 'hat', 0.)
    return made

# ---------------------------------------------------------------- asleep on his feet
def shut(m, k):
    """His eyelids lie on his face where k is 1, and are gone where it is 0."""
    hasattr(m, 'W') or m.solve(); p, R = m.W['head']; m.W['sway3'] = (p + mul(R, np.broadcast_to(SKELETON.way('head', 'sway3'), p.shape)), R); return sized(m, 'sway3', np.broadcast_to(k, (m.n,)) > .5).place_bones()
def round_about(feet, yaw):
    """Where his feet stand when all of him has turned by so much."""
    a = math.radians(yaw); return [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), f + yaw) for x, y, f in feet]
SALUTE = Hold('head', (.25, 2.32, .62), (.30, -.93, .22), (-.90, -.22, .36))                                 # flat hand, its tips at the edge of cap or helmet, the elbow far out
WRONG = 118.                                                                                                # so many degrees to his left, where nobody stands
def nods_off(carry, seconds=14.):
    """His chin sinks, comes up once more, sinks; his knees give way and he goes over to one side. With a jerk he is awake, whirls round and salutes, straight as a post, to where nobody is. Slowly he sees that. He turns back, looks to the left and to the right whether anybody has noticed, and stands there as all others do."""
    c = CARRY[carry]; m = begin(seconds, carry, True); breathe(m, 1.1, .36); o = (0, 0, 0); r = lambda *q: row(m, *q); T = seconds; up = 5.1; there, home = round_about(c['feet'], WRONG), c['feet']; turned_ = r((0, 0), (up + .05, 0), (up + .50, WRONG), (up + 3.1, WRONG), (up + 3.9, 0), (T, 0))[:, 0]
    sinks = r((0, 0), (.5, 0), (1.5, .42), (1.75, .46), (1.95, .18), (2.3, .22), (3.3, .80), (4.3, 1.), (up - .05, 1.04), (up + .14, -.20), (up + .5, -.10), (up + 3.1, -.06), (up + 4.2, 0), (T, 0))[:, 0]; gives = r((0, 0), (2.9, 0), (3.9, .55), (4.2, .50), (up - .05, 1.), (up + .12, -.16), (up + .34, 0), (T, 0))[:, 0]
    m.add('hips.place', np.stack([.35 * gives, -.75 * gives, -1.45 * np.maximum(gives, 0) - .30 * np.minimum(gives, 0)], -1)).add('hips.turn', np.stack([turned_, 7 * gives, 7 * gives], -1)).add('back.turn', np.stack([-5 * gives, 9 * sinks + 17 * gives, 8 * gives], -1))
    sees = r((0, 0), (up + 1.7, 0), (up + 2.1, 24), (up + 2.45, -52), (up + 3.1, -64), (up + 3.9, 0), (up + 4.3, 58), (up + 4.9, 62), (up + 5.3, -50), (up + 6., -56), (up + 6.6, 0), (T, 0))[:, 0]; m.add('look.turn', np.stack([turned_ + sees, 46 * sinks + 8 * gives, 12 * gives], -1))
    (lx, ly, la), (rx, ry, ra) = home; (Lx, Ly, La), (Rx, Ry, Ra) = there; m.feet(((lx, ly, la), (up, up + .30, Lx, Ly, La, .7), (up + 3.15, up + 3.55, lx, ly, la, .5)), ((rx, ry, ra), (up + .22, up + .50, Rx, Ry, Ra, .7), (up + 3.4, up + 3.85, rx, ry, ra, .5)))
    held_still(m, left=((up + .06, up + .44, SALUTE, (.5, 1.2, .2)), (up + 2.5, up + 3.15, c['left'], (.4, .8, 0)))); on = soft((m.t - up) / .2) * (1 - soft((m.t - up - 2.5) / .3))
    for h in ('fist_l', 'index_l'): y = m.of(h); y[:] = y * (1 - on) + .03 * on
    m.set('elbow_l.own', .8 * on).set('elbow_l', m.of('elbow_l') * (1 - on)[:, None] + V(.1, 1., -.05) * on[:, None])
    return shut(m, (sinks > .40) & (m.t < up))
def dozes(carry, seconds=2.6):
    """In between he stands as all do, and his eyes are shut."""
    return shut(held_still(waiting(carry, seconds)), 1.)

# ---------------------------------------------------------------- who gives the orders
CARRY['pistol_leads'] = {**CARRY['pistol'], 'base': {**CARRY['pistol']['base'], 'hips.place': (-.05, -.04, 7.66), 'hips.turn': (-2, -2, 0), 'back.turn': (1, -6, 0), 'look.turn': (2, -3, 0), 'fist_l': .7, 'index_l': .6}, 'feet': ((.30, .72, 14), (-.10, -.72, -16)), 'left': Loose('chest', (-1.30, .15, -2.25))}          # heels near each other, breast out, his left hand behind his back
def leads(f): return lambda c: f('pistol_leads')

def mended(sets):
    asleep = dict(stand=dozes, look_about=nods_off, helmet=nods_off, shift_weight=nods_off); case = {n: furled(f) for n, f in sets['case'].items()} | dict(unpack=puts_it_up, busy=under_it, pack=backwards(puts_it_up), die_at_work=left_standing)
    p = sets['pistol']; command = p | {n: leads(p[n]) for n in ('stand', 'look_about', 'helmet', 'hurt')}
    return sets | {'pistol_leads': command, 'case_umbrella': case, 'bayonet_asleep': asleep, 'rpg_asleep': asleep}
AS = {'pistol_leads': 'pistol', 'case_umbrella': 'case', 'bayonet_asleep': 'bayonet', 'rpg_asleep': 'rpg'}          # for a new way to carry the usual one that it comes from, as {'rifle_pitch': 'rifle'}: what it does not have is that one's
