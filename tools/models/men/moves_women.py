# moves_women.py: what hangs on a woman and has weight of its own: the handbag on its strap (`handbag`), and the cloth of a skirt between her legs (`skirt`). Both do all that `bare` does, whatever that gets later.
# moves.py brings them in with one line behind SETS: SETS |= {'handbag': __import__('moves_women').with_bag(SETS['bare']), 'skirt': __import__('moves_women').with_skirt(SETS['bare'])}; write.py has to keep the places of the bones `bag` and `pack`.
# Who carries nothing has bones to spare. handbag: `bag` is the bag, `load` and `other` are the middles of the two halves of its strap, so that a strap without a pull on it lies in a curve. skirt: `bag` is the front of the cloth between her knees, `pack` its back.
from rig import *

G, STEPS = 73.6, 32
NO_SKY = ('free_fall', 'chute_opens', 'hang', 'hang_dead', 'die_landed', 'touch_down')          # who lives on a map has no parachute
def hangs(m, P0, heavy, strings, thick, body, held=(), pulls=None, slide=18., air=1.2, low=0.):
    """Points with weight that hang on strings, for the whole movement: (pictures, points, 3). P0: where they are in the first picture; heavy: how heavy each is; strings: (i, j, shortest, longest); thick: how thick it is round each point.
    body: (a, b, thick): rows of places between which a limb lies. held: (i, row of places, until when) what somebody or something holds. pulls: (i, row of places, how strongly, until when) something soft that wants it there. low: how high the ground is for each."""
    n, k = m.n, len(P0); dt = 1 / RATE / STEPS; w = 1 / np.asarray(heavy, float); i, j = (np.array([s[a] for s in strings]) for a in (0, 1)); short, long_ = (np.array([s[a] for s in strings], float) for a in (2, 3)); share = w[i] + w[j]; many = np.maximum(np.bincount(np.r_[i, j], minlength=k), 1) ** .5; thick = np.asarray(thick, float); low = np.broadcast_to(np.asarray(low, float), (n, k))
    A, B = (np.stack([c[a] for c in body], 1) for a in (0, 1)); R = np.array([c[2] for c in body]) + thick[:, None]; x = P0.astype(float).copy(); v = np.zeros_like(x); out = np.zeros((n, k, 3)); all_ = np.arange(k)
    for turn_ in range(5 if m.loop else 1):
        for f in range(n - 1 if m.loop else n):
            out[f] = x; g = min(f + 1, n - 1); s_ = np.linspace(1 / STEPS, 1, STEPS)
            for t in s_:
                now = m.t[f] + t / RATE; row = lambda q: q[f] + (q[g] - q[f]) * t; was = x; a = np.zeros_like(x); a[:, 2] = -G
                for p, q, hard, until in pulls or (): a[p] += (hard[f] if np.ndim(hard) else hard) * (row(q) - x[p]) * (now < until)
                v = (v + a * dt) * (1 - air * dt); x = x + v * dt
                for p, q, until in held:
                    if now < until: x[p] = row(q)
                for _ in range(2):
                    d = x[i] - x[j]; L = np.linalg.norm(d, axis=1); d = d * ((np.clip(L, short, long_) - L) / np.maximum(L, 1e-6) / share)[:, None]; np.add.at(x, i, d * (w[i] / many[i])[:, None]); np.add.at(x, j, -d * (w[j] / many[j])[:, None])
                a_, d = row(A), row(B) - row(A); q = x[:, None] - a_; u = np.clip((q * d).sum(-1) / (d * d).sum(-1), 0, 1); q = q - d * u[..., None]; far = np.linalg.norm(q, axis=-1); deep = R - far; c = deep.argmax(1); e = np.maximum(deep[all_, c], 0); x = x + q[all_, c] / np.maximum(far[all_, c], 1e-3)[:, None] * e[:, None]
                floor = thick + low[f]; on = x[:, 2] < floor; x[:, 2] = np.maximum(x[:, 2], floor)
                for p, q, until in held:
                    if now < until: x[p] = row(q)
                v = (x - was) / dt; v[on, :2] *= 1 - slide * dt; fast = np.linalg.norm(v, axis=1, keepdims=True); v *= np.minimum(1, 90 / np.maximum(fast, 1e-6))
    if m.loop: w_ = (np.arange(n) / (n - 1))[:, None, None] ** 2; out[-1] = x; out = out + (out[0] - x) * w_          # the round closes
    return smooth(out.reshape(n, -1), .02, m.loop).reshape(out.shape)
def along(u, y):
    """Turns whose z goes along u and whose y is as near to y as it can be."""
    z = unit(np.asarray(u, float)); y = unit(y - z * (y * z).sum(-1, keepdims=True)); return np.stack([np.cross(y, z), y, z], -1)
def limbs(m, thigh, shin, trunk=None, arm=None):
    """Her legs, trunk, head and right arm as what other things cannot go through."""
    at = lambda b, p=(0, 0, 0): m.W[b][0] + mul(m.W[b][1], V(*p)); out = [(at(f'leg_{s}'), at(f'shin_{s}'), thigh) for s in 'lr'] + [(at(f'shin_{s}'), at(f'foot_{s}'), shin) for s in 'lr']
    if trunk: out += [(at('hips', (-.05, y, -.2)), at('chest', (0, y * .8, 1.1)), trunk) for y in (-.42, .42)] + [(at('neck'), at('head', (0, 0, .9)), .66)]
    if arm: out += [(at('arm_r', (0, -.5, 0)), at('forearm_r'), arm), (at('forearm_r'), at('hand_r'), arm * .8)]
    return out

# ---------------------------------------------------------------- the handbag
SHOULDER = V(-.12, -1.12, 11.95)                                                          # where the strap lies on her shoulder; it leaves it at the two places FROM, ahead and behind
BAG, SIZE = V(-.30, -1.74, 6.75), (1.56, 1.16, .46)                                     # the middle of the bag at rest, and how long, high and thick it is
FROM = V(.50, -1.24, 10.95), V(-.72, -1.22, 10.85)
CORNERS = BAG + V((.52, 0, .52), (-.52, 0, .52), (.62, 0, -.42), (-.62, 0, -.42))
HALVES = [[CORNERS[k] + (FROM[k] - CORNERS[k]) * t for t in (.25, .5, .75)] for k in (0, 1)]          # from the bag up; the middle one is where the bone is
REST_ = np.concatenate([CORNERS, *HALVES, FROM])                                          # 0 to 3 the bag, 4 to 6 and 7 to 9 the strap ahead and behind, 10 and 11 the shoulder
def bag_on(m, hand='strap'):
    """Lets the bag hang on her shoulder. hand: what her right hand does: 'strap': it lies about the strap before her shoulder; 'bag': it presses the bag to her hip, as who is afraid for it; None: nothing."""
    K = SKELETON; loose = hand is None or not m.loop; first, then = m.holds['hand_r']
    if hand == 'strap': m.hold('hand_r', AT_STRAP, *then[:-1], *[(a, b, AT_STRAP, *w) for a, b, _, *w in then[-1:]])          # whatever it does in between, it comes back to the strap
    if hand and m.loop and (np.ptp(m.of('fist_r')) == 0 or hand == 'strap' and not then): m.set('fist_r', .95 if hand == 'strap' else .22).set('index_r', .9 if hand == 'strap' else .12)
    if hand == 'strap':
        m.set('elbow_r', (-.45, -.12, -.95)).set('elbow_r.own', .7); left, more = m.holds['hand_l']
        if 'way' not in m.about: m.set('elbow_l', (-.85, .25, -.4)); near_ = lambda h: Loose('chest', h.at * V(1, .80, 1.13)) if isinstance(h, Loose) and h.space == 'chest' and h.at.ndim == 1 and abs(h.at[1] - 2.75) < .05 else h; m.hold('hand_l', near_(left), *[(a, b, near_(h), *w) for a, b, h, *w in more])          # the other arm hangs close to her
    m.solve(); W = m.W; n = m.n; at = lambda b, p: W[b][0] + mul(W[b][1], p - K.place[b]); up = soft((W['hips'][1][:, 2, 2] - .3) / .5)
    L = lambda a, b, k=0.: (a, b, k * np.linalg.norm(REST_[a] - REST_[b]), np.linalg.norm(REST_[a] - REST_[b])); strings = [L(a, b, 1.) for a in range(4) for b in range(a)] + [L(0, 4), L(4, 5), L(5, 6), L(6, 10), L(1, 7), L(7, 8), L(8, 9), L(9, 11), L(0, 10), L(1, 11)]; held = [(10, at('chest', FROM[0]), 99), (11, at('chest', FROM[1]), 99)]; pulls = []; start = np.stack([at('hips' if k < 4 else 'chest', p)[0] for k, p in enumerate(REST_)])
    grip = W['weapon'][0]
    if hand == 'strap' and m.loop: held.append((6, grip, 99))
    if hand == 'bag': pulls = [(k, at('hips', p + PRESSED), 900., 99) for k, p in enumerate(CORNERS)]
    if not m.loop: pulls = [(k, at('hips', p + V(0, -1.5, 0)), 25. * up, .45) for k, p in enumerate(CORNERS)]          # who falls throws it out to her right, so that it comes to lie beside her
    P = hangs(m, start, [6.] * 4 + [1.] * 8, strings, [.23] * 4 + [.05] * 6 + [-9] * 2, limbs(m, .62, .48, .88, .36 if loose else None), held, pulls)
    for a in (0, 1): P[:, 10 + a] = held[a][1]
    mid = P[:, :4].mean(1) + (BAG - CORNERS.mean(0))[2] * unit(P[:, 0] + P[:, 1] - P[:, 2] - P[:, 3]); x = unit(P[:, 0] - P[:, 1] + P[:, 2] - P[:, 3]); z = P[:, 0] + P[:, 1] - P[:, 2] - P[:, 3]; z = unit(z - x * (x * z).sum(-1, keepdims=True)); R = np.stack([x, np.cross(z, x), z], -1)
    if hand == 'bag':
        h = Hold('ground', mid + mul(R, V(.10, .17 - SIZE[2] / 2, .22)), mul(R, V(.88, 0, -.47)), mul(R, V(.47, 0, .88))); m.hold('hand_r', h).set('elbow_r', (-.9, -.45, -.1)).solve(); W = m.W
    def put(b, p, R_, p0): W[b] = (p + mul(R_, K.place[b] - p0), R_ @ K.turn[b])
    put('bag', mid, R, BAG); side = unit(W['chest'][1][:, :, 1] + R[:, :, 1])
    for b, k, e in (('load', 4, 0), ('other', 7, 1)): d = along(P[:, k + 2] - P[:, k], side) @ along(HALVES[e][2] - HALVES[e][0], V(0, 1., 0)).T; put(b, P[:, k + 1], d, HALVES[e][1])
    m.hold('load', Hold('chest', (0, 0, 0))).set('other.size', 1.); return m.place_bones()
AT_STRAP = Hold('chest', V(.56, -1.42, 10.15) - SKELETON.place['chest'], (-.25, .80, .55), (0, -.55, .83))
PRESSED = V(.15, .12, 1.15)                                                               # so much higher than it hangs, and nearer to her
def with_bag(bare):
    """All that she does with empty hands, with the bag on her shoulder."""
    hand = lambda k: 'bag' if k.startswith(('run', 'panic')) else 'strap' if k in ('stand', 'stand_2', 'stand_3', 'look_about', 'walk', 'limp', 'wounded', 'hurt') else None; return {k: (lambda c, f=f, k=k: bag_on(f('bare'), hand(k))) for k, f in bare.items() if k not in NO_SKY}

# ---------------------------------------------------------------- the cloth of a skirt between her legs
FRONT, BEHIND = V((.92, 0, 6.2), (.98, 0, 4.3), (1.0, 0, 2.2)), V((-1.02, 0, 6.2), (-1.04, 0, 4.3), (-1.06, 0, 2.2))          # three places on it, one below the other, before her and behind; the bone lies in the middle one
def skirt_on(m):
    """Lets the front and the back of her skirt hang between her legs: each leg draws at them, they lag behind and swing past, and between the legs of who lies on the ground they sink down onto it."""
    if not hasattr(m, 'W'): m.solve()
    K, W = SKELETON, m.W; at = lambda b, p: W[b][0] + mul(W[b][1], p - K.place[b]); flat = (1 - soft((W['hips'][1][:, 2, 2] - .25) / .45)) * soft((3.4 - W['hips'][0][:, 2]) / 1.2); rows_ = [np.concatenate([FRONT, V((.95, 0, 7.9))]), np.concatenate([BEHIND, V((-1.1, 0, 7.9))])]; P0 = np.concatenate(rows_)
    def drawn(p):          # where her legs would have it, each half
        d, low = soft((8.6 - p[2]) / 1.7), .8 * soft((4.7 - p[2]) / 1.4); return (1 - d) * at('hips', p) + d / 2 * sum((1 - low) * at(f'leg_{s}', p) + low * at(f'shin_{s}', p) for s in 'lr')
    T = [drawn(p) for p in P0]; L = lambda a, b, k=.75: (a, b, k * np.linalg.norm(P0[a] - P0[b]), np.linalg.norm(P0[a] - P0[b]) * 1.04); strings = [L(3, 0), L(0, 1), L(1, 2), L(7, 4), L(4, 5), L(5, 6)]; hard = [(1000 - 992 * flat) * k for k in (1, .9, .5)] if 'way' in m.about or m.loop and W['hips'][0][:, 2].max() < 9 or flat.max() > .5 else [1000.] * 3
    face = W['hips'][1][:, 2, 0]; above = np.repeat(.6 * np.stack([soft(face * 3), soft(-face * 3)], 1), 4, 1)          # what is on top when she lies comes to lie on the other half and not below it
    P = hangs(m, np.stack([q[0] for q in T]), [1.] * 8, strings, [.05] * 8, limbs(m, .52, .42), [(3, T[3], 99), (7, T[7], 99)], [(k + 4 * s, T[k + 4 * s], hard[k], 99) for s in (0, 1) for k in range(3)], air=5., low=above)
    knees = W['shin_l'][0] - W['shin_r'][0]; side = unit(W['hips'][1][:, :, 1] + .22 * knees)
    for b, k, rest in (('bag', 0, FRONT), ('pack', 4, BEHIND)): R = along((P[:, k] - P[:, k + 1]) * (1 - flat)[:, None] + P[:, k + 1] - P[:, k + 2], side) @ along(rest[0] - rest[2], V(0, 1., 0)).T; W[b] = (P[:, k + 1] + mul(R, K.place[b] - rest[1]), R)
    return m.place_bones()
def with_skirt(bare):
    """All that she does with empty hands, in a skirt."""
    return {k: (lambda c, f=f: skirt_on(f('bare'))) for k, f in bare.items() if k not in NO_SKY}
