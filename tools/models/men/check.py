# check.py: what is wrong with a movement, in words and numbers.
#   python3 tools/models/men/check.py [NAME ...]        NAME as in moves.MOVES: tube/run, rifle/hang ...; none: all of them
# Whether it looks like a man nobody but an eye can say. This finds what an eye overlooks: feet that slide, hands beside the weapon, limbs in each other, joints that bend the wrong way, jerks, a round that does not close.
import sys
import numpy as np
from rig import *

TALL = 13.5                                                                # a man: a slide of a hundredth of it is where it begins to be seen
LIMBS = [('hips', (0, 0, 0), 'chest', (0, 0, 0), .95), ('chest', (0, 0, .2), 'chest', (0, 0, 1.5), 1.0), ('head', (0, 0, .2), 'head', (0, 0, 1.0), .75)] + [x for k in 'lr' for x in ((f'forearm_{k}', (0, 0, 0), f'hand_{k}', (0, 0, 0), .42), (f'leg_{k}', (0, 0, -.9), f'shin_{k}', (0, 0, 0), .6), (f'shin_{k}', (0, 0, -.3), f'foot_{k}', (0, 0, 0), .48))]
APART = [(a, b) for a in range(len(LIMBS)) for b in range(a) if {LIMBS[a][0][:-2], LIMBS[b][0][:-2]} not in ({'leg', 'shin'}, {'hips'[:-2], 'chest'[:-2]}, {'hips'[:-2], 'leg'}, {'chest'[:-2]}, {'chest'[:-2], 'head'[:-2]}) or LIMBS[a][0][-1] != LIMBS[b][0][-1] and {LIMBS[a][0][:-2], LIMBS[b][0][:-2]} == {'leg', 'shin'}]

def nearest(a, b, c, d):
    """How near two stretches come to each other, in each picture."""
    s = np.linspace(0, 1, 9)[None, :, None]; P = a[:, None] + (b - a)[:, None] * s; Q = c[:, None] + (d - c)[:, None] * s; return np.linalg.norm(P[:, :, None] - Q[:, None], axis=-1).min((1, 2))
def check(m):
    """{what: (how much, in which second)} and the list of faults."""
    W, out, bad = m.W, {}, []; held = {**W, 'weapon': W['other']} if m.of('weapon.size').max() < .5 < m.of('other.size').min() else W; speed = m.about.get('way', 0) / m.seconds; n = m.n
    def say(what, row, most, unit_='', least=False):
        i = int(np.argmin(row) if least else np.argmax(row)); v = float(row[i]); out[what] = (round(v, 3), round(i / RATE, 2))
        if (v < most) if least else (v > most): bad.append(f'{what}: {v:.2f}{unit_} at {i / RATE:.2f} s')
    for k in SIDES:
        p, R = W[f'foot_{k}']; tp, tR = W[f'toes_{k}']; at = {'heel': p + mul(R, V(-.8, 0, -.9)), 'ball': tp + mul(tR, V(0, 0, -.3))}; still = m.of(f'foot_{k}.limp') < .05; air = np.full(n, bool(m.about.get('air'))) | (m.t < m.about.get('air_until', 0)); planted = m.of(f'foot_{k}.limp') < .05
        worst = np.zeros(n)
        for q in at.values():
            on = (q[:, 2] < .03) & still; go = np.r_[0, np.hypot(q[1:, 0] - q[:-1, 0] + speed / RATE, q[1:, 1] - q[:-1, 1])] * (on & np.r_[False, on[:-1]]); run = 0.
            for i in range(n): run = run + go[i] if go[i] or on[i] else 0.; worst[i] = max(worst[i], run)
        say(f'foot {k} slides, of his height', worst / TALL, .01); say(f'foot {k} in the ground', -np.minimum(at['heel'][:, 2], at['ball'][:, 2]) * ~air, .12 + PRESSED_IN * ('down' in m.about))
        h, kn, an = W[f'leg_{k}'][0], W[f'shin_{k}'][0], W[f'foot_{k}'][0]; side = (kn - (h + an) / 2) * W[f'leg_{k}'][1][:, :, 0]; say(f'knee {k} bends back', -side.sum(-1), .05); say(f'leg {k} too short', m.reach[f'leg_{k}'] * planted, .1); say(f'arm {k} too short', m.reach[f'arm_{k}'], .12)
        tw, bend, dev = m.about['_wrist'][k]; free = 1 - m.loose[f'hand_{k}']; say(f'wrist {k} twisted', np.abs(tw) * free, 110); say(f'wrist {k} bent', np.maximum(np.abs(bend), np.abs(dev)) * free, 75)
        if k == 'l' or 'hand_r' in m.holds or 'weapon' in m.holds:                       # is the hand where the thing is that it holds?
            if f'hand_{k}' in m.holds and m.holds[f'hand_{k}'][0].space == 'weapon' and not m.holds[f'hand_{k}'][1]:
                h = m.holds[f'hand_{k}'][0]; p, R = W[f'hand_{k}']; g = p + mul(R, SKELETON.way(f'hand_{k}', HELD[k])); w = h.world(held, n)[0]; say(f'hand {k} off the weapon', np.linalg.norm(g - w, axis=1), .1)
    ends = [(W[a][0] + mul(W[a][1], V(*x)), W[b][0] + mul(W[b][1], V(*y)), r, a) for a, x, b, y, r in LIMBS]
    for i, j in APART:
        a, b = ends[i], ends[j]; d = a[2] + b[2] - nearest(a[0], a[1], b[0], b[1]); d[0] = d[0]; say(f'{a[3]} in {b[3]}', d, .45)
    for b in ('hips', 'chest', 'head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'):
        p = W[b][0]; q = np.concatenate([p[-3:-1], p, p[1:3]]) if m.loop else p; a = np.linalg.norm(q[2:] - 2 * q[1:-1] + q[:-2], axis=1); say(f'{b} jerks', a, 2.0 if 'speed' not in m.about else 9)
    if 'way' in m.about: say('goes at a squat, his hips never higher below those of who stands than', np.full(n, SKELETON.place['hips'][2] - W['hips'][0][:, 2].max()), .3)
    if 'butt' in m.about: p, R = W['weapon']; b = mul(back(W['chest'][1]), p + mul(R, m.about['butt']) - W['arm_r'][0]); say('butt beside or above the shoulder', np.hypot(b[:, 1], b[:, 2]), .85)
    if m.loop: say('the round does not close', np.array([max(np.abs(W[b][0][0] - W[b][0][-1]).max() for b in W if b != 'other')]), .02)
    return {k: v for k, v in out.items()}, bad

if __name__ == '__main__':
    from moves import MOVES
    for name in sys.argv[1:] or MOVES:
        m = MOVES[name]()
        if not hasattr(m, 'W'): m.solve()
        n, bad = check(m); print(f"{name}: {m.seconds:.2f} s{' round' if m.loop else ''}" + (f", {m.about['way'] / m.seconds:.1f} a second" if 'way' in m.about else '') + ('' if bad else ', nothing found'))
        for b in bad: print('   ', b)
