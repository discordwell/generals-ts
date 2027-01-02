# moves_gla_rebels.py: what the rebel, the toxin rebel, the partisans and the angry mob do that is theirs alone: ways to carry that come with a thing one of them wears, and movements of a state the others do not have. moves.py brings it in behind all others.
# `angry_keeper` is who of the mob wears a goalkeeper's gloves: what he does stands in `look_about`, which comes when one has stood for a while.
from moves import *

AS = {'angry_keeper': 'angry'}          # for a new way to carry the usual one that it comes from: what it does not have is that one's
def before_a_penalty(carry, seconds=7., pistol=False):
    """He sets the rifle between his feet (a pistol stays in his hand), claps his huge gloves together twice, goes low with his arms spread and shifts from one leg to the other as a goalkeeper does before the shot. Then he remembers where he is."""
    m = waiting(carry, seconds); c = CARRY[carry]; T = seconds; o = (0, 0, 0); t = m.t; k = lambda n, *q: m.add(n, row(m, *q)); low = curve(((0, 0), (1.9, 0), (2.45, 1), (5.1, 1), (5.6, 0), (T, 0)), t)[:, 0]; side = low * np.sin(2 * np.pi * (t - 2.5) / .9); claps = [knock(t, s_, 2.4, .6) for s_ in (1.30, 1.72, 5.72)]; clap = sum(claps)
    m.add('hips.place', rows(-.35 * low, .55 * side, -1.75 * low + .10 * low * np.abs(side))).add('hips.turn', rows(0, 12 * low, -4 * side)).add('back.turn', rows(0, 20 * low, 3 * side) + row(m, (0, o), (.5, (0, 9, 0)), (1.0, (0, 2, 0)), (T, o))).add('look.turn', rows(0, -24 * low, 0)); m.set('knee_l.out', 16 * low).set('knee_r.out', 16 * low)
    (lx, ly, la), (rx, ry, ra) = c['feet']; m.feet(((lx, ly, la), (1.95, 2.3, .55, 1.75, 20, .35), (5.2, 5.55, lx, ly, la, .35)), ((rx, ry, ra), (2.1, 2.45, .35, -1.75, -20, .35), (5.3, 5.65, rx, ry, ra, .35)))
    near_ = .30 * np.clip(1 - np.abs(clap), 0, 1); palm = lambda e: Hold('chest', rows(2.25, e * (.20 + 1.1 * near_), .15), (.72, -.10 * e, .68), (-.55, 0, .80)); wide = lambda e: Hold('chest', rows(1.75 + .15 * side, e * 3.35, -1.15 + .35 * e * side), (.30, .52 * e, .80), (.25, -.85 * e, .45))
    pistol or m.hold('weapon', c['weapon'], (.10, .65, LEANS, (.3, 0, .2)), (T - .95, T - .25, c['weapon'], (.3, 0, .2)))
    m.hold('hand_l', c['left'], (.45, .95, palm(1), (.3, .3, .1)), (1.95, 2.4, wide(1)), (5.15, 5.6, palm(1)), (T - 1.0, T - .5, c['left'], (.2, .3, 0))).hold('hand_r', c['right'], (.50, .98, palm(-1), (.3, -.3, .1)), (1.95, 2.4, wide(-1)), (5.15, 5.6, palm(-1)), (T - 1.05, T - .75, c['right'], (.2, -.3, 0)))
    for h in 'lr':
        if pistol and h == 'r': continue          # a man of the mob keeps his in it
        for n in ('fist_', 'index_'): m.key(n + h, (0, None), (.5, None), (.9, .12), (T - 1.1, .12), (T - .6, None), (T, None))
    return m
def mended(sets):
    sets['angry_keeper'] = {**{n: sets['angry'][n] for n in ('stand',)}, **{n: lambda _: before_a_penalty('angry', pistol=True) for n in ('look_about', 'shift_weight')}}
    return sets
