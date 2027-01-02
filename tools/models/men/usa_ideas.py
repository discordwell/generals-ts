# What a few of America's people have out of the page of ideas, each a thing by itself as in finds.py: a little ball, pie for the road. Their movements are in moves_usa_more.py.
from body import *
import finds
from usa_waits import told

HIDDEN = V(-.05, 0, 9.6)          # in the middle of his trunk, where nobody sees what he does not have in use (POCKET in moves_usa_more.py)
def little_ball(m, name='footbag', bone='sway3', r=.40):
    """A small pale ball sewn out of cloth, filled with grain, that he keeps in the air with boot and knee while nothing happens; else it is in his pocket."""
    at = HIDDEN - REST[bone][:3, 3]; a = np.linspace(0, np.pi, 7)
    def sewn(c): q = (c.P - c.P.reshape(-1, 3).mean(0)) / r; c.lay(c.all, rgb(238, 226, 190), .95); c.lay(band(-.30, .30, q[..., 0], .03), rgb(214, 92, 52), .95); light(c, .08); [seam(c, np.abs(np.abs(q[..., 0]) - .30), .03, .02, .2)]; c.open = .8
    m.add(name, np.array([[V(-math.cos(x) * r, math.sin(x) * r * math.cos(t), math.sin(x) * r * math.sin(t)) + at for t in np.arange(9) * 2 * np.pi / 9] for x in a]), solid(bone), sewn, space=bone, fine=1.3)

def watch(m, y=5.46, name='watch', strap=rgb(44, 42, 42), case=rgb(206, 208, 206), dial=rgb(240, 238, 226)):
    """A wristwatch on his left arm, over whatever he wears there: he who notices everybody has one, and one sees it as he puts his hand above his eyes (`brings`)."""
    a = np.radians(np.arange(12) * 30.); c0 = V(-.05, 0, 11.45); reach = np.zeros(12) + .3
    for p in m.parts:
        if p.space or p.only and p.only[2:3] not in '1' or not any(b in p.bones(V(c0[0], y, c0[2])[None]) for b in ('forearm_l', 'twist_l', 'hand_l')): continue
        G = p.at(np.linspace(0, 1, 60), np.linspace(0, 1, 48)).reshape(-1, 3); G = G[np.abs(G[:, 1] - y) < .16] - c0
        for i, t in enumerate(a):
            q = G[:, 0] * math.cos(t) + G[:, 2] * math.sin(t); on = q > .96 * np.hypot(G[:, 0], G[:, 2])
            if on.any(): reach[i] = max(reach[i], q[on].max())
    R = np.maximum(reach, np.median(reach)) + .03; W = stuck(W_ARM, (c0[0], y, c0[2])); at = lambda d, h: np.stack([c0[0] + np.cos(a) * (R + h), np.full(12, y + d), c0[2] + np.sin(a) * (R + h)], 1)
    m.add(name, np.array([at(-.13, 0), at(-.12, .05), at(.12, .05), at(.13, 0)]), W, plain(strap, .7), fine=.7, inside=(c0[0], y, c0[2])); top = c0 + V(0, y, R[3] + .05)
    def face(c): q = np.hypot(c.x - top[0], c.y - top[1]); c.lay(c.all, case, .35); c.lay(1 - step(.17, .19, q), dial, .5); c.lay((np.abs(c.x - top[0]) < .018) * (c.y > top[1]) * (q < .15) + (np.abs(c.y - top[1]) < .018) * (c.x < top[0]) * (q < .11), rgb(30, 30, 32), .5); light(c, .08)
    m.add(name + '-face', turned([(-.06, .24), (.06, .24), (.09, .19), (.09, 0)], 10, tuple(top), about('y', -90)), W, face, fine=1.5, flat=1)

# ---------------------------------------------------------------- pie for the road
CRUST, BAKED, PALE = rgb(222, 156, 74), rgb(150, 82, 34), rgb(240, 234, 218)
def pie(m, at=(-2.02, 0, 10.72), out=(-.80, 0, .60), r=1.14, high=.52, name='pie'):
    """A big round pie in its tin that somebody has given him for the road. It lies slantwise on his pack, its lattice of crust outwards, in a cloth checked in white and the army's colour, or from behind one would see less of that than before; it goes across and is knotted in the middle, with two ears."""
    n = unit(V(*out)); x = V(0, 1, 0); y = np.cross(n, x); M = np.stack([x, y, n], 1); c0 = V(*at); W = solid('pack'); t = np.arange(20) * 2 * np.pi / 20; ring_ = lambda q, h, wave=0.: np.stack([np.cos(t) * q * (1 + wave * np.cos(t * 10)), np.sin(t) * q * (1 + wave * np.cos(t * 10)), np.full(20, h)], 1)
    def baked(c):
        q = (c.P - c0) @ M; a, b, rad = q[..., 0], q[..., 1], np.hypot(q[..., 0], q[..., 1]); c.lay(c.all, CRUST, .8); c.col = c.col * (.88 + .22 * cloud(c.P, 3., 5, 2))[..., None]; lid = step(high * .5, high * .7, q[..., 2]) * (1 - step(r * .74, r * .80, rad)); u, v = (a + b) * .7071, (a - b) * .7071; gap = lid * np.minimum(step(.12, .15, np.abs((u / .46) % 1 - .5) * .46), step(.12, .15, np.abs((v / .46) % 1 - .5) * .46)); c.lay(gap, rgb(132, 34, 40), .5, -.05); c.lay(.5 * band(r * .93, r * 1.1, rad, .03) * step(.4, .7, noise(c.P, 6., 3)), BAKED); light(c, .06); c.lay(1 - step(high * .34, high * .40, q[..., 2]), rgb(176, 180, 182), .4)
    m.add(name, np.array([ring_(r * .72, 0), ring_(r * .90, high * .36), ring_(r * 1.0, high * .44, .03), ring_(r * 1.0, high * .78, .04), ring_(r * .80, high * .80), ring_(r * .45, high), ring_(.0, high * 1.06)]) @ M.T + c0, W, baked, flat=1, fine=1.2, inside=tuple(c0))
    def checked(c): q = (c.P - c0) @ M; c.lay(c.all, PALE, .95); f = lambda k: step(.0, .12, np.sin(k * 2 * np.pi / .40)); g = .5 * f(q[..., 0]) + .5 * f(q[..., 1] + q[..., 2]); c.lay(step(.30, .55, g), ARMY * 1.05, .95, team=True); c.H += .02 * noise(c.P, 9., 8); light(c, .06)
    for i, a in enumerate((-20.,)):          # one broad band of the cloth goes across it: two would be a cross
        d = V(math.cos(math.radians(a + 45)), math.sin(math.radians(a + 45)), 0); e = np.cross(V(0, 0, 1), d); way = [(-r * 1.02, -.02, .66), (-r * 1.07, high * .55, .60), (-r * .84, high * .95, .46), (-r * .4, high * 1.14, .26), (0, high * 1.2, .16), (r * .4, high * 1.14, .26), (r * .84, high * .95, .46), (r * 1.07, high * .55, .60), (r * 1.02, -.02, .66)]
        m.add(f'{name}-cloth{i}', np.array([[d * s + e * k * w + V(0, 0, h + .03 * (1 - k * k) + .02 * i) for k in (-1, -.4, .4, 1)] for s, h, w in way]) @ M.T + c0, W, checked, loop=False, fine=1., inside=tuple(c0))
    k0 = V(0, 0, high * 1.25); m.add(name + '-knot', turned([(-.2, 0), (-.14, .17), (.1, .19), (.2, 0)], 7, tuple(k0), about('y', -90)) @ M.T + c0, W, checked, fine=.8)
    for i, s in enumerate((1, -1)): u = unit(V(s * .80, .62, .40)); e = unit(np.cross(u, V(0, 0, 1))); m.add(f'{name}-ear{i}', np.array([[k0 + u * q * 1.05 + V(0, 0, -.25 * q * q) + e * k * w + V(0, 0, .04 * (1 - k * k)) for k in (-1, 0, 1)] for q, w in ((.05, .10), (.35, .36), (.7, .40), (1., .05))]) @ M.T + c0, W, checked, loop=False, fine=.9, inside=tuple(c0))

# ---------------------------------------------------------------- the bird on the sharpshooter
def little_bird(m, name='bird', back_=rgb(172, 160, 138), breast=rgb(242, 234, 214), dark=rgb(58, 52, 48)):
    """A small pale bird as they live in every hedge, of no kind in particular. Its body, wings folded, hangs on `other`, 0 between its feet; two open wings hang on `sway2` and `sway3` and are seen only while it flies."""
    def coat(c):
        x, y, z = c.a, np.abs(c.b), c.c; c.lay(c.all, back_, .9); c.lay(1 - step(.44, .56, z - .30 * x), breast, .9); c.lay(.8 * band(-.62, -.02, x, .05) * step(.22, .27, y) * band(.44, .78, z, .05), dark * 1.5, .9); c.lay(.7 * (np.abs((x * 9) % 1 - .5) > .32) * band(-.62, -.05, x, .03) * step(.22, .27, y) * band(.44, .78, z, .05), breast)
        c.lay((1 - step(.05, .065, np.hypot(x - .50, z - 1.0))) * (y > .1), rgb(18, 16, 16), .2); light(c, .03); c.open = .8
    a = np.arange(9) * 2 * np.pi / 9; rows_ = [(-.98, .74, .03, .02), (-.96, .74, .15, .03), (-.55, .60, .12, .07), (-.38, .55, .25, .22), (-.05, .50, .34, .33), (.22, .62, .31, .32), (.36, .82, .23, .23), (.48, .96, .23, .22), (.64, .95, .14, .13), (.70, .93, .05, .05)]
    m.add(name, np.array([[(x, math.cos(t) * w, z + math.sin(t) * h) for t in a] for x, z, w, h in rows_]), solid('other'), coat, space='other', fine=1.5, inside=(0, 0, .55))
    m.add(name + '-beak', np.array([[(x, math.cos(t) * w, .92 + math.sin(t) * w) for t in np.arange(4) * np.pi / 2] for x, w in ((.66, .07), (.88, .01))]), solid('other'), plain(rgb(214, 140, 62), .6), space='other', fine=.5); [m.add(f'{name}-leg{i}', np.array([[(x + math.cos(t) * .035, e * .13 + math.sin(t) * .035, z) for t in np.arange(3) * 2 * np.pi / 3] for x, z in ((.02, .36), (.06, -.02))]), solid('other'), plain(rgb(168, 112, 74), .8), space='other', fine=.3) for i, e in enumerate((1, -1))]
    for bone, e in (('sway2', 1), ('sway3', -1)):
        at = HIDDEN - REST[bone][:3, 3]; out_ = [(0, .26, -.34), (.45, .34, -.42), (.9, .28, -.36), (1.25, .06, -.20), (1.42, -.12, -.16)]
        def vane(c): c.lay(c.all, back_, .9); c.lay(step(.55, .8, 1 - c.v), dark * 1.5, .9); light(c, .03); c.open = .8
        m.add(f'{name}-{bone}', np.array([[V(a_ + (b_ - a_) * k, e * s, .05 * math.sin(math.pi * k)) + at for k in (0, .5, 1)] for s, a_, b_ in out_]), solid(bone), vane, loop=False, space=bone, fine=1., inside=tuple(at - V(0, 0, 1)))

# ---------------------------------------------------------------- the silk of his parachute
SILK, FOLD = rgb(226, 222, 206), rgb(150, 144, 124)
def parachute_silk(m, name='parachute'):
    """Who came down by parachute walks home with the silk bundled under his left arm: a soft bale with cords round it on `sway`, and a pale tail of it that trails over the ground behind him, on `sway`, `sway2` and `sway3` (moves_usa_more.py)."""
    def cloth(c): c.lay(c.all, SILK, .7); k = np.sin(c.t / max(c.p.lv, .1) * 31 + 2.2 * np.sin(c.s * 1.7)); c.col = c.col * (1 - .16 * step(.1, .9, k))[..., None]; c.H += .05 * k; c.lay(.5 * step(.62, .7, noise(c.P, 3., 5)), FOLD); light(c, .05); c.open = .6
    O = REST['sway'][:3, 3]; t = np.arange(11) * 2 * np.pi / 11; lump = lambda x, r, s: [(x, math.cos(a) * r * .74 * (1 + .09 * math.sin(a * 3 + s)), math.sin(a) * r * (1 + .09 * math.cos(a * 4 + s))) for a in t]
    m.add(name, np.array([lump(x, r, x * 3) for x, r in ((-1.62, .05), (-1.52, .42), (-1.1, .74), (-.45, .88), (.3, .84), (.95, .70), (1.30, .36), (1.38, .05))]), solid('sway'), cloth, space='sway', fine=.9, inside=(0, 0, 0))
    for i, x in enumerate((-.72, .55)): m.add(f'{name}-cord{i}', np.array([[(x + d, math.cos(a) * r * .74, math.sin(a) * r) for a in t] for d, r in ((-.07, .84), (-.05, .94), (.05, .94), (.07, .84))]), solid('sway'), plain(rgb(96, 84, 60), .9), space='sway', fine=.5)
    # the tail lies at rest as a straight way down from the bale through the two other bones, in the model; its weights go over softly
    A = REST['sway'][:3, 3] + V(-1.3, 0, 0); B, C = REST['sway2'][:3, 3], REST['sway3'][:3, 3]; way = [A, A + V(-.5, 0, .7), B, B + (C - B) * .5, C, C + V(0, 0, .9), C + V(0, 0, 1.9)]; wide = [.30, .42, .62, .90, 1.10, 1.20, .85]; z0, z1, z2 = A[2], B[2], C[2]
    def w(P): z = P[:, 2]; a, b = step(z0 + .3, z1, z), step(z1 + .2, z2, z); return {'sway': 1 - a, 'sway2': a * (1 - b), 'sway3': a * b}
    def tail(c): cloth(c); c.lay(band(.0, .03, np.minimum(c.v, 1 - c.v), .005), FOLD)
    m.add(name + '-tail', np.array([[p + V(.14 * math.cos(k * 7) * h, k * h, 0) for k in (-1, -.5, 0, .5, 1)] for p, h in zip(way, wide)]), w, tail, loop=False, fine=.9, inside=(9, 0, 13))

# ---------------------------------------------------------------- the pathfinder's outline
def ragged(m, seed=5, greens=(rgb(118, 158, 40), rgb(92, 126, 44), rgb(134, 116, 66))):
    """Loose strips of sacking that stand off him, no two alike, at hood, shoulders and hem, and broad ones that fall from the back of the hood onto his shoulders: so his edge is torn against the ground and his head has no round crown. Somebody who saw him without colour and from where one plays took him for a man in a turban and a smooth cloak. None is narrower than .3, or nobody sees it from there."""
    g = np.random.default_rng(seed); first = {}; DOWN = V(.55, 0, -.84)          # he waits, goes and aims stooped by a good thirty degrees: what hangs down then hangs so at rest
    def strip_(name, part, u, v, out, long_, wide, drop, kind, DOWN=DOWN):
        """One strip, sewn on where (u, v) is on a part: it stands `out` from it and hangs down by `drop`."""
        q = part.at(np.array([u]), np.array([v]))[0, 0]; (q,), (n,) = finds.surface(part, [q]); side = unit(np.cross(V(0, 0, 1), n) if abs(n[2]) < .95 else V(0, 1, 0)); d = unit(n * out + DOWN * drop + side * g.uniform(-.35, .35)); w = unit(np.cross(d, n)); lift = unit(np.cross(w, d)); lift = lift * np.sign(lift @ n)
        net = np.array([[q - n * .05 + d * long_ * t + lift * .02 * (1 - k * k) + w * k * wide * b + DOWN * (.42 * t * t * long_ + .10 * e * k * long_) for k in (-1, 0, 1)] for t, b, e in ((0, .50, 0), (.45, .54, 0), (.8, .52, 0), (1, .47, 1))])          # flat, blunt and cut askew at its end: with a bright middle and a point it is a leaf
        def cloth(c): C = greens[kind]; c.lay(c.all, C, .98); c.col = c.col * ((.66 + .38 * step(0, .35, c.u)) * (.94 + .12 * noise(np.stack([c.t * 9, c.s * .8, 0 * c.s + kind], -1), 1.)))[..., None]; c.lay(step(.86, 1., c.u) * .6, mix(C, rgb(226, 214, 170), .5)); c.open = .6
        m.add(name, net, stuck(part.bones, q), cloth, loop=False, fine=.5, inside=tuple(q - n * 2), like=first.get(kind)); first.setdefault(kind, name)
    hood, yoke = m.part('hood'), m.part('yoke'); U = lambda part, r: np.interp(r, range(len(part.ku)), part.ku)
    for i, (r, v, long_, wide) in enumerate(((7.2, .32, 1.55, .62), (7.4, .66, 1.70, .66), (7.9, .44, 1.90, .74), (7.8, .56, 1.65, .70), (6.3, .17, 1.45, .52), (6.0, .84, 1.55, .50), (5.2, .13, 1.25, .46))): strip_(f'loose-hood{i}', hood, U(hood, r), v, .80, long_, wide, .85 if i < 4 else .75, i % 3)
    mid = len(yoke.ku) - 1.4; n_ = 11
    for i in range(n_):
        v = (i + .5 + g.uniform(-.25, .25)) / n_; q = yoke.at(np.array([U(yoke, mid)]), np.array([v % 1]))[0, 0]
        if q[0] > .55: continue          # none before his breast, where the rifle is
        strip_(f'loose-shoulder{i}', yoke, U(yoke, mid), v % 1, .9, g.uniform(1.1, 1.7), g.uniform(.46, .66), g.uniform(.35, .7), (i + 1) % 3)
    cape = m.part('cape')          # its broad smooth sides, most of all the left one: on them one saw a cloak
    for i, (r, v) in enumerate(((.45, .10), (.75, .24), (1.15, .06), (1.35, .20), (.50, .78), (.85, .92), (1.25, .82), (.95, .45), (1.45, .60))): strip_(f'loose-cape{i}', cape, U(cape, r), v, .62, g.uniform(1.5, 2.3), g.uniform(.58, .84), .9, i % 3, V(.25, 0, -.97))
