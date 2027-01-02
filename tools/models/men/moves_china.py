# moves_china.py: what China's men do in a way of their own. moves.py brings these movements in among the others (SETS), as it does those of moves_tube.py.
#   hip: the barrels turn on the bone `spin`, the gun fires a stream and does not kick, and the belt of cartridges hangs on `sway`, `sway2`, `sway3` between the drum and the gun.
#   case: the aerial of who has one swings on `sway` and `sway2`, and a lamp at its tip blinks on `sway3`; a dish stands beside him (`other`) while he is at the keys. Shot there he falls over the open case (die_at_work).
#   police: as case, but no keys: now and then he holds it far out before him and turns with it.
#   pistol: the two tails of a long coat hang on `sway` (left) and `sway2` (right); now and then he gives those around him a sign.
from moves import *

def after(m):
    """He is posed; what hangs on him comes now."""
    return m if hasattr(m, 'W') else m.solve()
def bring(a, b):
    """The smallest turn that brings the directions a to b."""
    c = np.cross(a, b); s = np.linalg.norm(c, axis=-1); return about(np.where(s[:, None] > 1e-6, c, V(1, 0, 0)), np.degrees(np.arctan2(s, (a * b).sum(-1))))
def at_rest(b): return SKELETON.place[b], SKELETON.turn[b]

# ---------------------------------------------------------------- the gun of many barrels
def shouldered():
    """He stands with the gun upright at his right shoulder: its barrels rise pale beside his cap, and one knows him by them. Its handle looks to his left, and the left hand has it in a fist from the side; while he fires that hand comes from above, as one carries a case."""
    c = CARRY['hip']; c |= dict(weapon=Hold('chest', (1.95, -1.35, -1.75), (.04, -.36, .93), (-.35, .88, .30)), left=Hold('weapon', (1.7, .15, 1.18), (0, -.2, -.98), (1, 0, 0)), right=Hold('weapon', (0, 0, 0), (.5, .85, 0), (0, 0, 1)), level_right=c['right'], aim_left=Hold('weapon', (1.7, .15, 1.18), (0, -.97, -.24), (-1, 0, 0)))
AXIS = (2.4, 0, .06)                                                                                       # the middle of the bundle, in the space of the gun: there `spin` lies
IDLE_TURN, FULL_TURN = 120., 660.                                                                         # degrees a second, while he aims and while he fires
def from_above(*when, hands='lr'):
    """Where the gun lies level the left hand holds its handle from above, and the right one the grip from behind. when: from standing into it and back again, in seconds; without them, all the time."""
    def g(m):
        c = CARRY['hip']
        for h, up_, level_ in (('hand_l', c['left'], c['aim_left']), ('hand_r', c['right'], c['level_right'])):
            if h[-1] in hands: m.hold(h, *((up_, (*when[:2], level_), (*when[2:], up_)) if when else (level_,)))
        return m
    return g
def laid_down(m):
    """On the gun's way to the ground his right hand comes round behind the grip."""
    first, then = m.holds['hand_r']; return m.hold('hand_r', first, (.05, .36, CARRY['hip']['level_right']), *then)
def farther(*way):
    """He limps bent over the thigh, and the heavy gun goes before it and not through it."""
    def g(m): first, then = m.holds['weapon']; assert not hasattr(m, 'W'); return m.hold('weapon', moved(first, way), *then)
    return g
def spins(m, pace):
    """The bundle turns: pace in degrees a second for each picture. It ends with a whole third of a turn, and since every second barrel is alike, nobody sees where one movement goes over into the next."""
    after(m); a = np.r_[0, np.cumsum((pace[1:] + pace[:-1]) / 2)] / RATE; whole = max(1, round(a[-1] / 120)) * 120; p, R = m.W['weapon']; m.W['spin'] = (p + mul(R, V(*AXIS)), R @ turn(0, 0, a * whole / a[-1])); m.place_bones(); return m
def stream(carry, seconds=.95, holds=.56):
    """A shot of a gun with many barrels is no blow but a stream: in the first picture it pushes him back, and as long as it runs he lies against it, the gun shakes without a pause and its mouth climbs, and he presses it down again. The next shot finds him so (`holds`: until then nothing of it gives way), and the one after the last lets go of him."""
    m = aim(carry, seconds, False); t = m.t; n = len(t); on = 1 - soft((t - holds) / (seconds - holds)); g = np.random.default_rng(8); wild = lambda k: g.uniform(-1, 1, (n, k)) * on[:, None]; a, b, c = wild(3), wild(3), wild(2); a[1:] = .75 * a[1:] - .45 * a[:-1]          # from picture to picture to the other side
    w = 2 * np.pi * t / .5; climbs = (4.2 - 4.6 * np.cos(w)) * on; late = (1. - 1.6 * np.cos(w - .9)) * on          # a swell for each shot of the slowest pace: up with the mouth, and down with it
    m.add('hips.place', rows(-1.05 * on - .14 * late, 0, -.5 * on - .06 * late) + b * V(.05, .03, .04)).add('hips.turn', rows(-9 * on, -2 * on, 0) + .8 * b).add('back.turn', rows(-7 * on, 15 * on - 2.4 * late, 3 * on) + b * V(1.9, 1.5, 1.1)).add('look.turn', rows(4 * on, -5 * on + 1.8 * late, 6 * on) + a * V(1.6, 2.4, 1.6))
    m.add('shoulder_r', rows(4 * on, -14 * on) + 3.2 * c).add('shoulder_l', rows(4 * on, 7 * on) - 2.4 * c).add('knee_l.out', 5 * on).add('knee_r.out', 4 * on); m.hold('weapon', level(m, CARRY[carry]['sight'], rows(-.7 * on, 0, -.05 * on) + a * V(.17, .09, .13), 2.0 * b[:, 0], -climbs + 2.5 * a[:, 1], 3 * b[:, 2]))
    return spins(m, IDLE_TURN + (FULL_TURN - IDLE_TURN) * on)

# ---------------------------------------------------------------- its belt: a cord with weight, whose thirds lie on three bones
DRUM, FEED, WIDE = V(-.55, -1.05, -1.1), V(1.4, -.80, -.55), .9                                             # where it comes out of the drum (`pack`), where it goes into the gun (`weapon`), and how far it may come through his clothes at least
BELT = 6.2                                                                                                 # how long it is; the drum gives more when the gun is farther away
BELT_AT_REST = V(-1.75, -1.05, 9.5), V(0, 0, -1), V(1, 0, 0)                                               # in the man's file it hangs down straight from the drum: where it begins, which way it goes, which way it is wide
LIMBS = [('hips', (-.1, .5, -.3), 'chest', (-.05, .5, 1.2), 1.35), ('hips', (-.1, -.5, -.3), 'chest', (-.05, -.5, 1.2), 1.35), ('pack', (-.5, 0, -.5), 'pack', (-.5, 0, -.6), 1.05), ('arm_r', (0, 0, 0), 'forearm_r', (0, 0, 0), .72), ('forearm_r', (0, 0, 0), 'hand_r', (0, 0, 0), .66), ('hand_r', (0, 0, 0), 'weapon', (0, 0, -.1), .62), ('leg_r', (0, 0, 0), 'shin_r', (0, 0, 0), 1.0), ('shin_r', (0, 0, 0), 'foot_r', (0, 0, 0), .72), ('leg_l', (0, 0, 0), 'shin_l', (0, 0, 0), 1.0), ('head', (0, 0, .5), 'head', (0, 0, 1.3), 1.2), ('weapon', (.7, 0, .06), 'weapon', (5.5, 0, .06), .96)]
def belt(m):
    """The belt swings, is stopped by him and by the ground, and when the gun flies out of his hands it is torn out of the drum and goes with the gun."""
    after(m); W, n, N = m.W, m.n, 13; u = np.linspace(0, 1, N); spot = lambda b, q: W[b][0] + mul(W[b][1], V(*q)); A, B = spot('pack', DRUM), spot('weapon', FEED); torn = m.about.get('gone', np.inf); long_ = np.maximum(BELT, 1.06 * np.linalg.norm(A - B, axis=1) * (m.t <= torn)) / (N - 1)
    a, b = np.stack([spot(k, x) for k, x, *_ in LIMBS], 1), np.stack([spot(k, y) for _, _, k, y, _ in LIMBS], 1); rad = np.array([q[4] for q in LIMBS]); dt = 1 / RATE / 6; out = -W['chest'][1][0][:, 1]
    x = A[0] + (B[0] - A[0]) * u[:, None] + (out * 1.2 + V(0, 0, -1.8)) * (4 * u * (1 - u))[:, None]; v = x * 0
    def step_(x, v, i, j, f, slow):
        mix = lambda y: y[i] + (y[j] - y[i]) * f; held = (i + f) / RATE <= torn; w = np.ones(N); w[-1] = 0; w[0] = 1. - held; l0 = mix(long_); new = x + v * dt + V(0, 0, -G) * dt * dt; new[-1] = mix(B); e0, e1 = mix(a), mix(b)
        if held: new[0] = mix(A)
        for _ in range(9):
            for first in (0, 1):
                k = np.arange(first, N - 1, 2); d = new[k + 1] - new[k]; l = np.linalg.norm(d, axis=1); c = np.maximum(l - l0, 0) / np.maximum(l, 1e-9) / np.maximum(w[k] + w[k + 1], 1); new[k] += d * (c * w[k])[:, None]; new[k + 1] -= d * (c * w[k + 1])[:, None]
            d = e1 - e0; s = np.clip(np.einsum('nkj,kj->nk', new[:, None] - e0, d) / np.maximum((d * d).sum(-1), 1e-9), 0, 1); q = new[:, None] - (e0 + d * s[..., None]); far = np.linalg.norm(q, axis=-1); deep = np.maximum(rad - far, 0); new += (q / np.maximum(far, 1e-6)[..., None] * deep[..., None]).sum(1) * (w * (np.minimum(np.arange(N), N - 1 - np.arange(N)) > 0))[:, None]
            new[:-1, 2] = np.maximum(new[:-1, 2], .16)
        v = (new - x) / dt * (1 - slow); v[new[:, 2] < .17] *= .7; return new, v
    for _ in range(300): x, v = step_(x, v, 0, 0, 0., .03)
    X = np.empty((n, N, 3))
    for _ in range(3 if m.loop and m.seconds < 5.2 else 1):
        X[0] = x
        for i in range(1, n):
            for q in range(6): x, v = step_(x, v, i - 1, i, (q + 1) / 6, .015)
            X[i] = x
    if m.loop: k = min(max(3, n // 4), 12); X[-k:] += (X[0] - X[-1]) * soft((np.arange(k) + 1) / k)[:, None, None]
    X = smooth(X, .015, m.loop); third = (N - 1) // 3; O, down, wide = BELT_AT_REST; F0 = frame(down, wide); wa, wb = W['pack'][1][:, :, 0], W['weapon'][1][:, :, 0]
    for k, bone in enumerate(('sway', 'sway2', 'sway3')):
        i, j = k * third, (k + 1) * third; s = (k + .5) / 3; T = X[:, j] - X[:, i]; low = soft((1. - X[:, i:j + 1, 2].mean(1)) / .6)[:, None]; level_ = np.cross(unit(T), V(0, 0, 1)); y = unit(wa * (1 - s) + wb * s); y = y * (1 - low) + low * level_ * np.sign((level_ * y).sum(1) + 1e-9)[:, None]
        R = frame(T, y) @ F0.T; e = (0, .5, 1)[k]; spot_ = X[:, i] if k == 0 else X[:, j] if k == 2 else X[:, N // 2]; p, Q = at_rest(bone); W[bone] = (spot_ + mul(R, p - O - down * BELT * (k + e) / 3), R @ Q)          # the outer ones hold on to drum and gun, the middle one lies in the middle of it
    m.place_bones(); return m

# ---------------------------------------------------------------- an aerial on a pack
FOOT, ROD = V(-1.64, 1.0, 12.0), 6.1                                                                       # where it stands on the pack of a man at rest, and how long it is
def whips(m, trembles=0.):
    """It lags behind what the pack does, swings past it, and bends under its own weight when he stoops: its lower half on `sway`, its upper one farther on `sway2`. It lies upon the ground and not in it. trembles: how far it shakes in degrees, as from fingers that strike keys."""
    after(m); W = m.W; p, R = W['pack']; foot = p + mul(R, FOOT - SKELETON.place['pack']); u = R[:, :, 2]; tip = foot + ROD * u; late = spring(tip, 1.7, .13, m.loop) - tip + V(0, 0, -.9); late = late - (late * u).sum(1)[:, None] * u
    if m.loop: k = min(max(3, m.n // 4), 12); late[-k:] += (late[0] - late[-1]) * soft((np.arange(k) + 1) / k)[:, None]
    if trembles: w = 2 * np.pi * m.t / m.seconds; k = lambda q: round(q * m.seconds); late = late + ROD * np.radians(trembles) * (R[:, :, 0] * (np.sin(k(3.1) * w) * (.6 + .4 * np.sin(2 * w)))[:, None] + .7 * R[:, :, 1] * np.sin(k(4.3) * w + 1)[:, None])
    far = np.linalg.norm(late, axis=1, keepdims=True); late = late / np.maximum(far, 1e-6) * np.tanh(far / ROD / .8) * .8; at = foot; half = ROD / 2
    for bone, much in (('sway', .55), ('sway2', 1.4)):
        d = unit(u + much * late); need = np.clip((.15 - at[:, 2]) / half, -.95, .95); z = np.maximum(d[:, 2], need); flat = unit(d * V(1, 1, 0) + 1e-9); d = flat * np.sqrt(1 - z * z)[:, None] + V(0, 0, 1) * z[:, None]
        T = bring(u, d) @ R; q, Q = at_rest(bone); W[bone] = (at + mul(T, q - FOOT - V(0, 0, 0 if bone == 'sway' else half)), T @ Q); at = at + half * d
    t = m.t; gone = m.about.get('gone', np.inf); p = (t / m.seconds * max(1, round(m.seconds / 1.3))) % 1; lit = .30 + .70 * np.maximum(1 - soft((p - .25) / .5), soft((p - .92) / .08)); dying = np.where(t > gone + 1.0, 0., np.where((t * 11).astype(int) % 2, .15, .9))          # the lamp: it comes up at once and goes down slowly; who dies has it flicker and go out
    m.ch['sway3.size'] = lit = np.where(t > gone, dying, lit); W['sway3'] = (at + (.14 + .5 * lit)[:, None] * d, T); m.place_bones(); return m

# ---------------------------------------------------------------- the dish
SPOT = (.1, -3.2, 0); DISH = Hold('ground', SPOT, (.94, -.34, 0))                                        # its foot is the 0 of `other`, its X the way that it looks
POLE = Hold('other', (0, 0, 2.05), (0, -1, 0), (0, 0, 1))                                               # a fist round its leg, below the bowl
OUTSIDE = Hold('ground', (5.2, -3.6, 4.0), (.94, -.34, 0)), (1.15, -.95, .6)                                     # on its way to the ground the case goes round the knee that he sets down, and not through it
def dish_up(carry='case', seconds=4.):
    """While the left hand opens the lid the right one goes into the side of his pack, draws the dish out by its leg, where it lay folded, and swings it round outside of the arm to its place beside him."""
    m = open_case(carry, seconds); f = seconds / 4.; H = Hold; first, then = m.holds['hand_r']; case, (down, until, *_), on_ground = m.holds['weapon'][0], *m.holds['weapon'][1]; m.hold('weapon', case, (down, until, *OUTSIDE), on_ground); s_ = lambda *q: [(a * f, b * f, *r) for a, b, *r in q]; t = m.t / f; size = .5 + .5 * soft((t - 1.98) / .36)
    m.hold('other', H('pack', (-.55, -.60, -1.8), (-1, -.05, 0)), *s_((1.94, 2.14, H('pack', (-.5, -2.5, -1.7), (-.6, -.8, 0), (0, -.2, 1))), (2.10, 2.38, H('chest', (1.0, -4.4, -2.2), (.5, -.86, .1), (.3, -.1, 1))), (2.34, 2.72, DISH))).set('other.size', size * (t > 1.72)); pole = H('other', POLE.at * size[:, None], POLE.x, POLE.z)
    m.hold('hand_r', first, *s_((1.34, 1.76, Loose('pack', (-.3, -2.5, -.3)), (.2, -1.2, 0)), (1.76, 1.94, pole), (2.76, 3.0, Loose('chest', (.9, -2.9, .6))), (2.96, 3.42, then[-1][2], (0, 0, .5))))
    for n in ('fist_r', 'index_r'): m.key(n, (0, None), (1.35 * f, None), (1.6 * f, .25), (1.84 * f, .25), (1.96 * f, .95), (2.72 * f, .95), (2.86 * f, .25), (3.4 * f, TYPING[n]))
    return m
def at_the_keys(carry='case', seconds=4.8):
    m = hack(carry, seconds); w = 2 * np.pi * m.t / seconds; return m.hold('other', moved(DISH, turn_=turn(9 * np.sin(w) + 3 * np.sin(2 * w + 1), 0, 0))).set('other.size', 1.)

def falls_over_the_keys(carry='case', seconds=3.3):
    """Shot at the keys: it throws his trunk back from them and both arms up, and the right one strikes the dish over. So he sits on his heels for a moment, swaying, a hand at his breast; then he tips ahead, his hand comes down on the keys and slides off, and he falls with his breast on the open case. His head knocks the lid back."""
    m = Move(seconds, False, {**CARRY[carry]['base'], **TYPING}, CARRY[carry]['lie'], carry=carry).feet((TYPING_FEET[0],), (TYPING_FEET[1],), dict(l=[(0, 72)], r=[(0, 72)])); t = m.t; k = m.key; L = lambda *a: Loose('chest', a); end = seconds; o = (0, 0, 0)
    k('hips.place', (0, None), (.05, (-1.0, -.1, 2.95)), (.2, (-1.55, -.2, 3.0)), (.46, (-1.6, -.25, 2.8)), (.8, (-1.3, .1, 2.75)), (1.2, (-1.0, .15, 2.85)), (1.56, (-.4, .05, 3.15)), (1.76, (.05, 0, 3.55)), (1.86, (.05, 0, 3.72)), (1.98, (.08, 0, 3.55)), (end, (.08, 0, 3.5)))
    k('hips.turn', (0, None), (.05, (-10, 2, -2)), (.2, (-20, -18, -6)), (.46, (-16, -22, -8)), (.8, (2, -6, 5)), (1.2, (8, 10, 6)), (1.56, (4, 38, 2)), (1.76, (2, 63, 0)), (1.86, (2, 58, 0)), (1.98, (2, 64, 0)), (end, (2, 65, 0)))
    k('back.turn', (0, None), (.05, (-14, 4, 4)), (.18, (-24, -26, 8)), (.46, (-16, -20, 8)), (.8, (8, 12, -4)), (1.2, (10, 34, -7)), (1.56, (-2, 36, -2)), (1.76, (-6, 34, 0)), (1.86, (-6, 26, 0)), (2.0, (-6, 34, 0)), (end, (-6, 36, 0)))
    k('look.own', (0, 1), (.05, .6), (.16, 0)); k('neck.turn', (0, (0, -12, 0)), (.06, (0, 24, 0)), (.2, (4, -30, -4)), (.5, (8, -32, -8)), (.85, (-6, 14, 8)), (1.25, (-4, 22, 4)), (1.56, (0, -10, 0)), (1.76, (-8, 20, 0)), (1.88, (-16, -20, 0)), (2.1, (-36, -4, 0)), (end, (-42, -2, 0)))
    down = lambda y, *at: Hold('ground', rows(4.0 + 0 * t, y, 1.36), (.96, -.1, -.05), (.05, -1, .3)); m.hold('weapon', ON_GROUND).hold('load', lid(1 + curve([(0, 0), (1.70, 0), (1.84, .52), (1.96, .44), (2.1, .5), (end, .5)], t)[:, 0]))
    a = np.radians(80 * np.clip((t - .04) / .42, 0, 1) ** 2.2 - 7 * np.maximum(knock(t, .46, 3.2, .4), 0) * (t > .46)); x, z = DISH.x, V(0, 0, 1); off = np.cross(x, z) * 1.; m.set('other.size', 1.).hold('other', Hold('ground', V(*SPOT) + rows(0 * t, 0 * t, .12 * np.sin(a)), np.repeat(x[None], m.n, 0), off * np.sin(a)[:, None] + z * np.cos(a)[:, None]))
    m.hold('hand_l', keys(0 * t, 1), (0, .12, L(2.0, 3.0, 3.6)), (.18, .46, L(.4, 4.1, 2.0)), (.62, .95, L(1.5, .5, -.5)), (1.5, 1.74, Loose('ground', (4.3, 3.6, 1.2))), (1.76, 1.96, Loose('ground', (4.9, 4.1, .5)))).hold('hand_r', keys(0 * t, -1), (0, .11, L(1.2, -3.9, 3.0)), (.16, .42, L(-.3, -4.4, .8)), (.7, 1.1, L(2.4, -2.6, -.6)), (1.24, 1.54, down(-.7)), (1.66, 1.86, Loose('ground', (5.0, -3.7, .9))), (1.86, 1.98, Loose('ground', (5.1, -3.9, .5))))
    for h in 'lr': k(f'fist_{h}', (0, None), (.14, .15), (.5, .3), (.95, .55 if h == 'l' else .2), (1.6, .2), (end, .35)); k(f'index_{h}', (0, None), (.14, .1), (.9, .25), (end, .3)); k(f'knee_{h}.out', (0, None), (1.5, None), (1.8, 24), (end, 24))
    m.about |= AT_THE_KEYS; return m.settle()

# ---------------------------------------------------------------- the secret policeman
OUT_THERE = Hold('chest', (3.75, -.45, 1.55), (-.10, .97, .12), (.12, -.10, 1)); OVERHAND = Hold('weapon', (0, 0, 0), (0, -1, -.25), (1, 0, 0)); BELOW_IT = Hold('weapon', (1.35, .1, -3.25), (.25, -1, .1), (.95, .2, .2))
def listens_round(carry, seconds=6.6):
    """He has the hacker's case and nothing that he could do at its keys. In the quiet he takes it in both hands and holds it far out before him, its broad side to whom he suspects, leans back against its weight and turns with it from the left to the right; there he stops, goes back a little, and has heard somebody."""
    m = waiting(carry, seconds); c = CARRY[carry]; r = lambda *q: row(m, *q); o = (0, 0, 0); way = r((0, o), (.9, o), (1.9, (38, 0, 0)), (2.5, (40, 0, 0)), (4.0, (-34, 0, 0)), (4.35, (-36, 0, 0)), (4.6, (-25, 0, 0)), (5.1, (-24, 0, 0)), (6.0, o), (seconds, o)); out = r((0, 0), (.45, 0), (1.15, 1), (5.1, 1), (5.9, 0), (seconds, 0))
    m.add('hips.turn', .35 * way + rows(0, -4 * out[:, 0], 0)).add('back.turn', .65 * way + rows(0, -5 * out[:, 0], 0)).add('look.turn', .9 * way + rows(0, 5 * out[:, 0], 6 * soft((m.t - 4.5) / .2) * (1 - soft((m.t - 5.1) / .4)))).add('hips.place', rows(-.22 * out[:, 0], 0, -.12 * out[:, 0]))
    m.hold('weapon', c['weapon'], (.45, 1.15, OUT_THERE, (.5, -.8, 0)), (5.1, 5.85, c['weapon'], (.5, -.8, 0))).hold('hand_r', c['right'], (.5, 1.05, OVERHAND), (5.15, 5.8, c['right'])).hold('hand_l', c['left'], (.55, 1.2, BELOW_IT, (.8, 1.2, 0)), (5.05, 5.75, c['left'], (.8, 1.2, 0)))
    return m.key('fist_l', (0, None), (.6, None), (1.0, .2), (5.1, .2), (5.6, None), (seconds, None)).key('index_l', (0, None), (.6, None), (1.0, .15), (5.1, .15), (5.6, None), (seconds, None))

# ---------------------------------------------------------------- the tails of a long coat
TAIL, LONG, MOST = V(-1.0, .8, 8.2), 4.6, 74                                                                         # where the left one hangs on his belt, in a man at rest, how long it is, and how high heavy cloth flies, in degrees
def tails(m):
    """Each hangs like a pendulum, is blown back when he runs, and is thrown up by the thigh and the heel on its side; on the ground it lies upon it. So the coat flies open and one sees his boots."""
    after(m); W = m.W; p, R = W['hips']; n = m.n; speed = m.about.get('way', 0) / m.seconds
    flown = {}
    for bone, k, e in (('sway', 'l', 1), ('sway2', 'r', -1)):
        at = p + mul(R, TAIL * V(1, e, 1) - SKELETON.place['hips']); q = np.concatenate([at[-3:-1], at, at[1:3]]) if m.loop else np.concatenate([at[:1], at[:1], at, at[-1:], at[-1:]]); push = smooth((q[3:-1] - 2 * q[2:-2] + q[1:-3]) * RATE ** 2, .04, m.loop) * (1. if m.loop else soft(m.t / .1)[:, None])
        g = mul(back(R), V(-.9 * speed, 0, -G) - np.clip(push, -60, 60)); need = []
        for b, v in (*((f'shin_{k}', (x, 0, z)) for x, z in ((-.66, -.1), (-.74, -.9), (-.66, -1.8))), (f'foot_{k}', (-.5, 0, .9)), (f'foot_{k}', (-.85, 0, -.5))):          # how far behind him calf and heel are, seen from the belt: 0 straight below it. The cloth lies upon them, and not upon what is farther away than it is long
            d = mul(back(R), W[b][0] + mul(W[b][1], V(*v)) - at); far = np.hypot(d[:, 0], d[:, 2]); need.append(np.degrees(np.arctan2(.28 - d[:, 0], -d[:, 2])) - 70 * soft((far - LONG - .1) / 1.5))
        least = np.minimum(smooth(np.max(need, 0), .03, m.loop), MOST)
        a = np.clip(np.degrees(np.arctan2(-g[0, 0], -g[0, 2])), least[0], MOST); v = 0.; out = np.empty(n); dt = 1 / RATE / 8
        for _ in range(4 if m.loop else 1):
            out[0] = a
            for i in range(1, n):
                for j in range(8):
                    f = (j + 1) / 8; G_, L_ = g[i - 1] + (g[i] - g[i - 1]) * f, least[i - 1] + (least[i] - least[i - 1]) * f; r = np.radians(a); v += dt * (np.degrees((-G_[0] * np.cos(r) + G_[2] * np.sin(r)) / (LONG * .65)) - 7. * v); a += v * dt
                    if a < L_: v = max(v, (L_ - a) / dt * .15); a = L_
                    if a > MOST: a, v = MOST, 0.
                out[i] = a
        if m.loop: z = min(max(3, n // 4), 12); out[-z:] += (out[0] - out[-1]) * soft((np.arange(z) + 1) / z)
        flown[bone] = at, e, out
    far = [flown[b][2] for b in ('sway', 'sway2')]; far = [smooth(np.maximum(x, y - 12), .03, m.loop) for x, y in (far, far[::-1])]          # whichever flies takes the other along
    for (bone, (at, e, _)), out in zip(flown.items(), far):
        u = mul(R, rows(-np.sin(np.radians(out)), 0, -np.cos(np.radians(out)))); need = np.clip((.15 - at[:, 2]) / LONG, -1, .97); z = np.maximum(u[:, 2], need); flat = unit((u - .7 * R[:, :, 2]) * V(1, 1, 0) + 1e-9); u2 = flat * np.sqrt(1 - z * z)[:, None] + V(0, 0, 1) * z[:, None]
        T = bring(u, u2) @ R @ turn(0, out, 0); q_, Q = at_rest(bone); W[bone] = (at + mul(T, q_ - TAIL * V(1, e, 1)), T @ Q)
    m.place_bones(); return m

# ---------------------------------------------------------------- who carries a pistol leads
def sign(carry, seconds=6.5):
    """He looks round at those behind his left shoulder, raises the left arm high, throws it ahead, `over there`, and waves them on once more."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); k = lambda *q: row(m, *q)
    m.add('look.turn', k((0, o), (.4, o), (1.0, (64, -2, -4)), (1.75, (60, -6, -4)), (2.3, (4, -4, 0)), (3.5, (8, -2, 0)), (4.0, (52, 0, -3)), (4.7, (40, 0, 0)), (5.5, (0, 2, 0)), (6.5, o))).add('back.turn', k((0, o), (.5, o), (1.15, (20, -5, -2)), (1.8, (22, -8, -3)), (2.2, (-12, 7, 2)), (3.4, (-10, 5, 2)), (4.1, (10, -2, 0)), (4.55, (-4, 4, 0)), (5.4, o), (6.5, o)))
    m.add('hips.place', k((0, o), (.5, o), (1.3, (-.2, .1, .03)), (1.85, (-.22, .1, .04)), (2.25, (.34, .2, -.14)), (3.5, (.3, .2, -.12)), (4.6, (.15, .1, -.05)), (5.6, o), (6.5, o))).add('hips.turn', k((0, o), (.5, o), (1.3, (8, 0, 0)), (2.25, (-8, 3, 0)), (3.5, (-7, 2, 0)), (5.5, o), (6.5, o))); U = lambda *q: Loose('chest', q)
    held_still(m, left=((.55, 1.25, U(-.3, 2.2, 5.7), (.6, .9, 0)), (1.3, 1.75, U(-.7, 1.9, 5.9)), (1.84, 2.18, Hold('chest', (5.1, .7, 2.3), (1, -.1, .12), (0, .25, 1)), (.2, .4, .9)), (3.3, 3.85, U(.8, 2.6, 4.9), (0, .5, .5)), (4.05, 4.4, U(3.9, 1.9, 2.7), (0, .3, .6)), (5.0, 5.95, c['left'], (.3, .6, 0)))); m.add('shoulder_l', k((0, (0, 0)), (.6, (0, 0)), (1.25, (16, -4)), (1.8, (17, -6)), (2.2, (4, 12)), (3.4, (3, 9)), (4.1, (12, 0)), (5., (2, 2)), (5.9, (0, 0)), (6.5, (0, 0))))
    return m.key('fist_l', (0, None), (.5, None), (1.2, .1), (1.8, .1), (2.1, .75), (3.3, .75), (3.8, .12), (4.6, .2), (5.9, None), (seconds, None)).key('index_l', (0, None), (.5, None), (1.2, .05), (3.3, 0), (4.6, .15), (5.9, None), (seconds, None))

def with_(f, *then):
    def made(c):
        m = f(c)
        for g in then: m = g(m)
        return m
    return made
def mended(sets):
    """The movements of moves.py with those of China's men in their place."""
    shouldered(); hip, case = dict(sets['hip']), dict(sets['case']); slow = lambda f, a, b: with_(f, lambda m: spins(m, a + (b - a) * soft(m.t / m.seconds)))
    flag = with_(hip['unpack'], laid_down); hip |= dict(unpack=flag, pack=backwards(flag), fire=stream, walk=with_(hip['walk'], from_above()), run=with_(hip['run'], from_above()), limp=with_(hip['limp'], farther(.5, -1., .8), from_above(hands='r')), cheer=with_(hip['cheer'], from_above(.14, .48, 2.45, 3.1)), aim=slow(hip['aim'], IDLE_TURN, IDLE_TURN), **{n: slow(hip[n], a, b) for n, a, b in (('raise', 20., IDLE_TURN), ('take_aim', 20., IDLE_TURN), ('lower', IDLE_TURN, 10.)) if n in hip}); case |= dict(unpack=dish_up, busy=at_the_keys, pack=backwards(dish_up), die_at_work=falls_over_the_keys)
    CARRY['police'] = CARRY['case']; as_case = lambda f: lambda c: f('case'); police = {n: as_case(f) for n, f in case.items() if n not in ('unpack', 'busy', 'pack', 'die_at_work')} | {'shift_weight': listens_round}
    return sets | {'police': {n: with_(f, whips) for n, f in police.items()}, 'hip': {n: with_(f, belt) for n, f in hip.items()}, 'case': {n: with_(f, lambda m, n=n: whips(m, 1.3 * (n == 'busy'))) for n, f in case.items()}, 'pistol': {n: with_(f, tails) for n, f in (sets['pistol'] | {'look_about': sign}).items()}}
