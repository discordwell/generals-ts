# What Jarmen Kell, the terrorist and the toxin rebel have that others have not: a turban, cloth over head and nape, a long beard, a cloak with a shawl and its loose ends, lean sleeves, sticks of explosive in block and pack, a gas mask, canisters with pipes, a tube that throws poison, an old rifle with brass. Functions that take the man, as in body.py.
from body import *
from weapons import gunmetal

def over(m, name, more):
    """Paints something over what a part has already."""
    p = m.part(name); before = p.paint
    def paint(c): before(c); more(c)
    p.paint = paint; return p
def dyed(m, name, colours):
    """A part out of cloth of its own colours (base, light, dark), not those of all his cloth."""
    p = m.part(name); old = p.paint
    def paint(c): keep, m.look['cloth'] = m.look['cloth'], colours; old(c); m.look['cloth'] = keep
    p.paint = paint; return p
def sided(f):
    """Weights said for his left side, for a piece that lies over both."""
    def w(P):
        left = Y(P) > 0; out = {}
        for k, x in f(P * V(1, 0, 1) + V(0, 1, 0) * np.abs(P)).items():
            x = np.broadcast_to(x, len(P))
            if k.endswith('_l'): out[k] = out.get(k, 0) + x * left; out[k[:-2] + '_r'] = out.get(k[:-2] + '_r', 0) + x * ~left
            else: out[k] = out.get(k, 0) + x
        return out
    return w

# ---------------------------------------------------------------- on his head
def calm_face(m, name, beard=12.90, k=.35):
    """A head of body.py whose cheeks have no brown smears: a shallower relief, less shade in the hollows, one tone from the cheekbone down to where his beard begins (`beard`)."""
    def more(c):
        skin = m.look['skin']; c.open = .7; c.H *= k; y = np.abs(c.y); c.lay(np.minimum(1.6 * np.exp(-((c.z - 13.04) / .20) ** 2 - ((y - .44) / .25) ** 2), 1) * step(.12, .5, c.x) * step(beard, beard + .10, c.z), skin * V(1.0, .96, .93))
        c.col = c.col * (1 - .12 * step(.12, .5, c.x) * np.exp(-((y - .16) / .05) ** 2 - ((c.z - 13.05) / .09) ** 2))[..., None]          # a soft shade beside the nose
    return over(m, name, more)
def turban(m, colour, name='turban', seed=3, size=1.):
    """A long cloth wound round the head in three turns, one aslant over the other, in their middle the round crown; close over the brow, so that an eye gets behind a telescope."""
    a = np.array(m.DOME); cs, sn = np.cos(np.radians(a)), np.sin(np.radians(a)); R = []
    #     z     wide  tilt to a side, higher before
    for z, k, t, f in [(13.62, .84, 0, .08), (13.49, 1.00, .07, .14), (13.58, 1.15, .14, .17), (13.80, 1.19, .16, .17), (13.97, 1.10, .02, .14), (14.05, 1.19, -.18, .13), (14.27, 1.15, -.17, .08), (14.42, .98, -.08, .05), (14.43, .80, -.02, .04), (14.58, .74, 0, .02), (14.74, .50, 0, 0), (14.80, .22, 0, 0), (14.81, 0, 0, 0)]:
        P = ring((-.10, 0, 0), .88 * k * size, 1.08 * k * size, .95 * k * size, .95 * k * size, 2.1, m.DOME); P[:, 2] = z + t * sn + f * cs - .07 * np.clip(-cs, 0, 1) * (z < 13.9); R.append(P)
    def paint(c):
        t = c.v * 2 * np.pi; c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], .6 * cloud(c.P * V(1, 1, 2), 1.0, seed, 2)); i = np.interp(c.u, c.p.ku, np.arange(len(c.p.ku)))
        for k in range(7): w = .10 * np.sin(t * (1 if k % 2 else -1) + k); d = (i - 1.6 - k * .98 - w * 4) * .15; c.H += .030 * (np.exp(-((d - .05) / .055) ** 2) - .8 * np.exp(-((d + .02) / .035) ** 2)); c.col = c.col * (1 - .10 * np.exp(-((d + .02) / .03) ** 2))[..., None]
        for q in (4, 8): c.col = c.col * (1 - .38 * np.exp(-((i - q) / .5) ** 2))[..., None]
    return m.add(name, np.array(R), HEAD, paint, fine=1.3)
def nape(m, colour, name='nape', front=52, seed=4):
    """The end of the turban's cloth, which goes once round ears and nape before it vanishes in what lies round his neck: its turns lie slanting over each other round him, since upright folds are hair. Below it is narrower than the neck of that, so that one even line goes round him and no jags. front: how far round it leaves the face open."""
    a = np.radians(np.r_[np.linspace(front, 152, 6), 180, 360 - np.linspace(front, 152, 6)[::-1]]); cs, sn = np.cos(a), np.sin(a); R = []; turns = lambda z, t: 1.9 * z - .30 * t + .05 * np.sin(2 * t); slant = lambda z, t: np.sin(2 * np.pi * turns(z, t))
    for z, f, b, w, deep in [(13.75, .88, .98, .88, 0), (13.50, .96, 1.04, .92, .04), (13.28, .97, 1.03, .93, .07), (13.06, .95, 1.01, .92, .07), (12.86, .89, .92, .86, .065), (12.68, .76, .78, .74, .04), (12.44, .62, .64, .62, 0)]: k = 1 + deep * slant(z, a); R.append(np.stack([-.06 + np.where(cs > 0, f, b) * cs * k, w * sn * k, z + .06 * cs], 1))
    def paint(c):
        t = np.interp(c.v, c.p.kv, a); q = (turns(c.z, t) + .30) % 1; c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], .5 * cloud(c.P, 1.1, seed, 2)); c.col = c.col * (1 + .16 * (q - .5) - .30 * np.exp(-(q / .10) ** 2) - .30 * step(13.42, 13.66, c.z))[..., None]; c.H += .04 * q * step(1, .84, q); drape(c, .03, .9, (1, 1, .4), seed); c.open = .1
    return m.add(name, np.array(R), chain(('chest',), ('neck', Z, 11.8, 12.4), ('head', Z, 12.3, 12.95)), paint, loop=False, fine=1.1, inside=(0, 0, 12.9))

def head_cloth(m, colour, name='headcloth', seed=5, top=14.72):
    """One plain cloth laid over the head, open before the face: from the crown it falls in folds of unlike depth over nape and shoulders, and behind one end lies across the other."""
    #    how far round, how far the fold stands off at the hem
    C = [(-180, .07), (-160, -.06), (-141, .12), (-122, -.05), (-103, .09), (-84, -.05), (-66, .06), (-52, 0), (-43, 0), (-20, 0), (0, 0), (20, 0), (43, 0), (52, 0), (67, .09), (86, -.06), (106, .05), (126, -.04), (144, .10), (162, -.05)]
    a, fold = np.array(C).T; s_ = np.abs(a); q = np.radians(a); cs, sn = np.cos(q), np.sin(q); R = []
    rim = np.interp(s_, [0, 20, 43, 58, 80, 102, 126, 152, 180], [13.68, 13.64, 13.34, 12.62, 12.16, 12.02, 11.84, 11.62, 11.56]) + .6 * fold
    for t, tuck in [(.02, .90), (0, 1.), (.15, 1.), (.30, 1.), (.45, 1.), (.62, 1.), (.79, 1.), (.93, 1.), (1., 1.)]:
        z = rim + (top - rim) * t; side = np.interp(z, [11.6, 12.0, 12.3, 12.7, 13.1, 13.5, 13.9, 14.2, 14.45, 14.62, 14.7, 14.72], [1.62, 1.48, 1.30, 1.10, 1.04, 1.05, 1.04, .97, .78, .50, .26, 0]); back = np.interp(z, [11.5, 12.2, 12.7, 13.3, 13.9, 14.2, 14.45, 14.62, 14.7, 14.72], [1.14, 1.10, 1.04, 1.03, 1.02, .97, .78, .50, .26, 0])
        front = np.minimum(side, 1.10); k = tuck * (1 + fold * step(14.55, 12.8, z)) * (t < 1); R.append(np.stack([-.07 + np.where(cs > 0, front, 1.06 * back) * cs * k, .92 * side * sn * k, z + .04 * (1 - t) * (s_ < 50)], 1))
    def paint(c):
        c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], .6 * cloud(c.P * V(1, 1, .6), .8, seed, 2)); kv = np.r_[c.p.kv, 1]; turn_ = np.interp(c.v, kv, np.r_[a, 180]) % 360; f = np.interp(c.v, kv, np.r_[fold, fold[0]]) * step(14.72, 13.3, c.z); c.col = c.col * (1 + 2.4 * np.clip(f, -.1, .1))[..., None]; c.H += .7 * f
        g = np.clip((turn_ - 70) / 220, 0, 1); d = c.z - (13.95 - 1.9 * g - .25 * np.sin(np.pi * g)); edge = step(70, 110, turn_) * step(292, 262, turn_); c.H += .05 * step(-.05, .05, d) * edge; c.col = c.col * (1 - .24 * edge * np.exp(-((d + .07) / .07) ** 2))[..., None]          # the end that lies across
        drape(c, .03, .7, (1, 1, .5), seed); seam(c, c.s - c.p.lu * c.row(1) - .14, .03, .025, .12); c.open = .1
    return m.add(name, np.array(R), sided(chain(('chest',), ('neck', Z, 11.9, 12.5), ('head', Z, 12.4, 13.1))), paint, fine=1.1)
def long_beard(m, colour, name='beard', long=1.):
    """A full beard to the collar with a moustache over the mouth, in strands."""
    face = np.array([(.57, 0), (.50, .28), (.45, .43), (.31, .58), (.04, .69)]); out = unit(face * V(1, .8)); R = []
    for off, wide, z in [(-.05, 1., (12.96, 12.95, 13.00, 13.08, 13.30)), (.08, 1., (12.90, 12.89, 12.92, 12.98, 13.14)), (.14, 1., (12.74, 12.74, 12.76, 12.80, 12.90)), (.18, .93, (12.52, 12.52, 12.54, 12.58, 12.66)), (.18, .78, (12.28, 12.29, 12.33, 12.40, 12.48)), (.12, .52, (12.06, 12.09, 12.18, 12.29, 12.40)), (-.18, .36, (12.14, 12.16, 12.22, 12.32, 12.42))]:
        half = np.c_[(face + out * off) * V(1, wide), 12.9 + (np.array(z) - 12.9) * (long if off > .1 or off < -.1 else 1)]; R.append(np.r_[half[::-1], half[1:] * V(1, -1, 1)])
    def paint(c):
        y = np.abs(c.y); a = np.arctan2(c.y, c.x + .25); hair = .5 + .5 * np.sin(a * 46 + 5 * noise(c.P * V(1, 1, 1.2), 2.2, 5) + 2 * np.sin(c.z * 5)); n = cloud(c.P * V(2, 2, .8), 1.6, 9, 2); c.lay(c.all, colour, .95); c.col = c.col * (.82 + .06 * hair + .38 * n)[..., None]; c.H += .009 * hair; c.open = .35
        lip = 12.845 - .30 * y ** 1.6; d = c.z - lip; on = (c.x > .2) * (1 - step(.34, .46, y)); c.H += .05 * on * step(0, .05, d); c.col = c.col * (1 - .45 * on * np.exp(-((d + .015) / .022) ** 2) * (1 - step(.18, .34, y)) - .12 * on * np.exp(-((d + .05) / .05) ** 2))[..., None]; c.col = c.col * (1 - .10 * on * step(.03, .0, y) * step(0, .03, d))[..., None]
    return m.add(name, np.array(R), HEAD, paint, loop=False, fine=1.7, inside=(-.3, 0, 12.7))

# ---------------------------------------------------------------- over his shoulders
def sheet_of(paths, n, start=None, part=1.):
    """A net out of paths that run down a cloth side by side, n points on each at even distances. start: how far along each begins, since what is above is hidden; part: how much of each."""
    N = []
    for i, p in enumerate(paths): p = np.array(p, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; q = np.linspace(0 if start is None else start[i], s[-1] * part, n); N.append(np.stack([np.interp(q, s, p[:, k]) for k in range(3)], 1))
    return np.array(N).transpose(1, 0, 2)
def W_OVER(P):
    """What lies over chest and shoulders: on the arm it goes as the sleeve below it does, else with the spine."""
    a = step(.9, 1.9, Y(P) + .7 * (Z(P) - 11.6)) * step(-1.5, -.9, X(P)); out = {k: x * (1 - a) for k, x in W_SPINE(P).items()}
    for k, x in W_ARM(P).items(): out[k] = out.get(k, 0) + x * a
    return out
def W_CLOAK(P):
    """Over the shoulders as `W_OVER`; below the hips each half goes two thirds of the way with its leg, for the rest it hangs: less and the thighs come through it when he falls, more and it runs into his heels."""
    d = .65 * step(8.6, 7.0, Z(P)); s = step(-.6, .6, Y(P)); out = {k: x * (1 - d) for k, x in sided(W_OVER)(P).items()}; out['leg_l'] = out.get('leg_l', 0) + d * s; out['leg_r'] = out.get('leg_r', 0) + d * (1 - s); return out
def outward(N, inside, loop):
    """The direction away from him at each point of a net."""
    n = normals(N, loop); return n * np.sign((n * (N - V(*inside))).sum(-1).mean())
def with_legs(m, name='skirt', top=8.45, hem=6.9):
    """What hangs below the belt goes wholly with the thighs at its hem, so that none comes through it when he kneels or aims."""
    def w(P): d = step(top, hem, Z(P)); s = step(-.5, .5, Y(P)); return {'hips': 1 - d, 'leg_l': d * s, 'leg_r': d * (1 - s)}
    m.part(name).bones = w
def cloak(m, colour, to=6.0, name='cloak', seed=12, below=(.26, .17, .10, .03), split=7.9):
    """Over shoulders and back: before him open, on the arms to above the elbow, behind it falls in deep folds to `to` and is split up to `split`, so that each half goes with its leg. Its edges go round his sides and it lies close, or it is in the ground when he lies on his back, which is 1.2 behind the middle of him. below: how much closer its first rows lie, where a shawl covers it. colour: above, below, and a lighter one in large clouds."""
    half = [[(.36, .46, 12.20), (.58, .96, 11.98), (.72, 1.46, 11.76), (.78, 2.08, 11.62)],
            [(.18, .54, 12.28), (.34, 1.10, 12.18), (.42, 1.74, 11.97), (.42, 2.56, 11.94)],
            [(-.08, .58, 12.32), (-.06, 1.15, 12.40), (-.06, 1.85, 12.36), (-.06, 2.85, 12.20)],
            [(-.30, .54, 12.32), (-.54, 1.08, 12.20), (-.76, 1.72, 11.96), (-.92, 2.60, 11.60)],
            [(-.44, .46, 12.32), (-.86, .96, 12.06), (-1.18, 1.50, 11.50), (-1.20, 1.98, 10.70), (-1.10, 2.08, 9.70)],
            [(-.49, .39, 12.32), (-.95, .84, 12.03), (-1.26, 1.33, 11.40), (-1.27, 1.88, 10.2), (-1.19, 2.05, 8.9), (-1.16, 2.10, to + 1.9)],
            [(-.53, .30, 12.32), (-1.05, .62, 11.99), (-1.33, 1.02, 11.28), (-1.37, 1.54, 9.9), (-1.38, 1.78, 8.2), (-1.38, 1.84, to + .7)],
            [(-.55, .21, 12.32), (-1.10, .44, 11.97), (-1.37, .72, 11.22), (-1.41, 1.06, 9.7), (-1.47, 1.26, 7.9), (-1.52, 1.34, to + .05)],
            [(-.57, .11, 12.32), (-1.14, .22, 11.95), (-1.39, .36, 11.18), (-1.43, .54, 9.6), (-1.49, .62, 7.8), (-1.56, .74, to + .25)],
            [(-.58, .0, 12.32), (-1.16, 0, 11.94), (-1.40, 0, 11.15), (-1.44, 0, 9.6), (-1.50, 0, split)]]
    s = [.85, .95, 1.05, .95, .85, .75, .68, .66, .66, .68]; n = len(half); N = sheet_of(half + [[(x, -y, z) for x, y, z in p] for p in half[-2::-1]], 8, s + s[-2::-1]); u = np.linspace(0, 1, 8)[:, None]; q = len(below); way = np.r_[np.zeros((1, N.shape[1])), np.cumsum(np.linalg.norm(np.diff(N, axis=0), axis=-1), 0)]; deep = .20 * step(1.15, .55, way) * step(1.0, 1.4, np.abs(N[..., 1])); deep[:q] = np.maximum(deep[:q], V(*below)[:, None]); N -= outward(N, (-.1, 0, 10.5), False) * deep[..., None]
    fold = np.array([0, 0, 0, 0, .05, -.03, .25, -.04, .22, .0]); fold = np.r_[fold, [0, .20, .02, .27, -.04, .08, 0, 0, 0]]; deep = fold * step(.22, .95, u); out = outward(N, (-.1, 0, 10.5), False); out[..., 2] = 0; N += unit(out) * deep[..., None]          # ridges stand off from him, valleys stay where his back is
    def paint(c):
        f = np.interp(c.v, c.p.kv, fold) * step(.15, .6, c.u); c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], step(11.9, 9.4, c.z + .8 * np.abs(c.y) * (c.z > 11) - 3.2 * f)); c.col = mix(c.col, colour[2], .35 * step(.35, .75, cloud(c.P, .9, seed, 2))); c.col = c.col * (.86 + .9 * np.clip(f, 0, .3))[..., None]
        c.H += .05 * step(.1, .8, c.u) * np.sin(c.v * 46 + 1.4 * np.sin(c.s * 1.1)); drape(c, .05, .8, (1, 1, .4), seed); d = c.p.lu - c.s; seam(c, d - .16, .035, .03, .12)
    return m.add(name, N, W_CLOAK, paint, loop=False, fine=.95, inside=(0, 0, 10.5))
class Laid:
    """The surface of a part as it is drawn, in flat pieces: where a cloth lies that is laid on it, and with which bones each place of it goes. What takes its weights from here (`w`) keeps its distance in every movement; with weights of its own it stands off or is pierced."""
    def __init__(s, p, n=10):
        net = np.concatenate([p.net, p.net[:, :1]], 1) if p.loop else p.net; r, c = net.shape[:2]; flat = net.reshape(-1, 3); W = p.bones(flat); s.names = list(W); W = np.stack([np.broadcast_to(x, len(flat)) for x in W.values()], -1).reshape(r, c, -1)
        t = (np.arange(n) + .5) / n; a, b = np.meshgrid(t, t, indexing='ij'); k = np.stack([(1 - a) * (1 - b), (1 - a) * b, a * (1 - b), a * b], -1); q = lambda G: np.stack([G[:-1, :-1], G[:-1, 1:], G[1:, :-1], G[1:, 1:]], 2)
        short = (np.linalg.norm(net[:-1, :-1] - net[1:, 1:], axis=-1) <= np.linalg.norm(net[:-1, 1:] - net[1:, :-1], axis=-1))[..., None, None]          # a square is two triangles, as kit.Mesh cuts it
        one = np.where((b > a)[..., None], np.stack([1 - b, b - a, 0 * a, a], -1), np.stack([1 - a, 0 * a, a - b, b], -1)); two = np.where((a + b < 1)[..., None], np.stack([1 - a - b, b, a, 0 * a], -1), np.stack([0 * a, 1 - a, 1 - b, a + b - 1], -1)); K = np.where(short[..., None], one[None, None], two[None, None]); d = k.shape[-1]
        s.at = np.einsum('ijabk,ijkx->ijabx', K, q(net)).reshape(-1, 3); s.out = unit(np.einsum('ijabk,ijkx->ijabx', K, q(normals(net, False) * p.sign)).reshape(-1, 3)); s.weight = np.einsum('ijabk,ijkx->ijabx', K, q(W)).reshape(-1, W.shape[-1])
    def near(s, P):
        """Of each point: the nearest place, the direction away from it, the weights there, and how far."""
        P = np.atleast_2d(P); i = np.concatenate([((P[k:k + 200, None] - s.at) ** 2).sum(-1).argmin(1) for k in range(0, len(P), 200)]); return s.at[i], s.out[i], s.weight[i], np.linalg.norm(P - s.at[i], axis=1)
    def w(s, other, far=(.35, .9)):
        """Weights for what lies on it; what is further away than `far` goes as `other` says."""
        def f(P):
            _, _, W, d = s.near(P); k = step(far[1], far[0], d); out = {n: np.asarray(x) * (1 - k) for n, x in other(P).items()}
            for i, n in enumerate(s.names): out[n] = out.get(n, 0) + W[:, i] * k
            return out
        return f
def lies_on(P, under, off=.05, most=.6):
    """Points laid onto the first of these parts that is near enough, `off` above it (a number, or one for each point): so cloth on cloth goes where the cloth below goes."""
    Q = P.copy(); off = np.broadcast_to(off, P.shape[:2])
    for i in np.ndindex(P.shape[:2]):
        for p in under:
            q, n = p.near(P[i])
            if np.linalg.norm(P[i] - q) < most or p is under[-1]: Q[i] = q + n * off[i]; break
    return Q
def shawl(m, name='shawl', colour=None, seed=8, long=.64, cols=20, on='cloak'):
    """A cloth round the neck and over both shoulders, its point before him, laid close onto what he wears below it, its hem turned in; without a colour it has the army's."""
    half = [[(-.84, 0, 12.66), (-1.16, 0, 12.24), (-1.42, 0, 11.70), (-1.56, 0, 10.85)], [(-.76, .34, 12.66), (-1.10, .56, 12.26), (-1.36, .76, 11.72), (-1.50, .98, 10.95)], [(-.50, .64, 12.66), (-.86, 1.02, 12.42), (-1.16, 1.46, 12.02), (-1.34, 1.86, 11.25)], [(-.10, .78, 12.64), (-.10, 1.22, 12.58), (-.14, 1.76, 12.56), (-.20, 2.34, 12.46)],
            [(.28, .66, 12.52), (.56, 1.08, 12.36), (.84, 1.56, 12.12), (1.02, 2.02, 11.70)], [(.50, .42, 12.36), (.90, .70, 12.02), (1.16, .98, 11.58), (1.30, 1.22, 11.00)], [(.60, .18, 12.30), (1.0, .30, 11.90), (1.26, .40, 11.30), (1.36, .46, 10.55)], [(.62, 0, 12.28), (1.04, 0, 11.84), (1.32, 0, 11.18), (1.42, 0, 10.30)]]
    N = sheet_of(half + [[(x, -y, z) for x, y, z in p] for p in half[-2:0:-1]], 5, part=long); k = knots(N.transpose(1, 0, 2), True)[0]; N = curve(k, N.transpose(1, 0, 2), np.arange(cols) / cols, True).transpose(1, 0, 2); t = np.arange(cols) / cols * 2 * np.pi; top = N[0]
    n = outward(N, (-.06, 0, 11.2), True); u = np.linspace(0, 1, 5)[:, None, None]; free = N + n * (.04 + .05 * u + .05 * u * np.cos(t * 5 + 1.)[None, :, None]); close = lies_on(N[1:], [m.part(on), m.body], .07 + .06 * (1 + np.cos(t * 5 + 1.))[None] * V(1, 1, .8, .2)[:, None] + .07 * (np.abs(N[1:, :, 1]) > .9))
    for _ in range(2): close = (2 * close + np.roll(close, 1, 1) + np.roll(close, -1, 1)) / 4
    N = mix(close, free[1:], step(-.1, .6, N[1:, :, 0]))          # behind and on the shoulders it lies on the cloak, before him it hangs in its own fold
    for i in np.ndindex(N.shape[:2]):          # and nowhere does the cloak or his back come through it
        for p, off in ((m.part(on), .13), (m.body, .10)):
            q, n = p.near(N[i]); d = (N[i] - q) @ n
            if np.linalg.norm(N[i] - q - d * n) < .25: N[i] += n * max(0, off - d)
    N = np.concatenate([[top * V(.84, .84, 1) - V(0, 0, .10), top * V(.92, .92, 1) + V(0, 0, .05), top * V(1.06, 1.06, 1)], N]); n = outward(N, (-.06, 0, 11.2), True); N = np.concatenate([N, N[-1:] - n[-1:] * .10 - unit(N[-1:] - N[-2:-1]) * .04])
    def paint(c):
        c.lay(c.all, ARMY if colour is None else colour[0], .95, team=colour is None); t = c.v * 2 * np.pi; c.H += .05 * step(.2, .9, c.u) * np.sin(t * 8 + 1.2 * np.sin(c.s * 2.)); folds(c, c.p.lu * .45, .7, 10, .055, .16, 1.5, (-.45, .45), seed=seed); drape(c, .04, .8, (1, 1, 1), seed); seam(c, c.s - c.p.lu * c.row(6) + .15, .03, .025, .10)
    return m.add(name, N, Laid(m.part(on)).w(sided(W_OVER)), paint, fine=1.05)
def scarf_ends(m, name='scarf-end', colour=None, ends=(((6.55, 8.35), 5.35), ((8.75, 9.75), 2.9)), on=('shawl', 'cloak'), thick=.07):
    """The loose ends of the shawl, out of the cloak's own net: each runs down between two of its columns, with a corner on each column and row that it crosses, so it follows every fold and goes where the cloak goes; its edges touch the cloak, so that no light comes below it. ends: between which columns, and down to which row."""
    top, N = m.part(on[0]), m.part(on[1]).net; out = outward(N, (-.1, 0, 10.5), False); first = Laid(top)
    def at(G, r, c): i, j = min(int(r), len(G) - 2), min(int(c), G.shape[1] - 2); a, b = r - i, c - j; return (1 - a) * ((1 - b) * G[i, j] + b * G[i, j + 1]) + a * ((1 - b) * G[i + 1, j] + b * G[i + 1, j + 1])
    for i, ((c0, c1), low) in enumerate(ends):
        e = .09 * (c1 - c0); cols = [c0, c0 + e, *(k for k in range(math.ceil(c0), math.floor(c1) + 1) if c0 + 2 * e < k < c1 - 2 * e), c1 - e, c1]; mid = (c0 + c1) / 2; R = []
        for r in [.25, .85, 1.2, 1.55, *(x for x in range(2, 9) if x < low - .2), low - .07, low]:
            line = []
            for c in cols:
                side = (c - mid) / (c1 - c0); p, n = at(N, r + .22 * (r > low - .1) * side, mid + (c - mid) * (.8 + .2 * step(1., 2.6, r))), unit(at(out, r, c)); p = p + n * (.004 if c in (c0, c1) or r == low else thick)
                if r < 1.4: q, _, _, d = first.near(p); p = p + n * max(0, (-.08 if r < .3 else thick if abs(side) < .5 else .004) + (q[0] - p) @ n) * (d[0] < .6)          # above the shawl's hem it lies on the shawl
                line.append(p)
            R.append(line)
        def paint(c): c.lay(c.all, ARMY if colour is None else colour, .95, team=colour is None); c.H += .04 * np.sin(c.t * 11 + .8 * np.sin(c.s * 1.5)); drape(c, .03, .9, (1, 1, .5), 6); seam(c, c.p.lu - c.s - .20, .03, .025, .12)
        m.add(f'{name}{i}', np.array(R), Laid(m.part(on[1])).w(W_CLOAK), paint, loop=False, fine=.95, inside=(0, 0, 10.5))

# ---------------------------------------------------------------- arms and legs
def sleeves_to(m, until, below=None, thin=.40, close=.84, **k):
    """Sleeves that end above the elbow, their hem gathered (`close`) and going with the upper arm alone: a wide hem that bends with the elbow hangs below it as a ring. below: up to there something lies over them, and they are thinner."""
    p = m.sleeves(until=until, army=False, **k); net = p.net[:-5]; c = net.mean(1, keepdims=True); y = c[..., 1:2]; end = lambda dy, r: c[-1:] + (net[-1:] - c[-1:]) * r + V(0, dy, 0)
    if below: net = c + (net - c) * (1 - thin * step(below + .4, below - .2, y) * step(1.0, 1.4, y))
    def w(P): out = W_ARM(P); up = sum(out.pop(b) for b in [b for b in out if b.startswith(('forearm', 'twist', 'hand'))]); out['arm_l'] = out['arm_l'] + up; return out
    p.__init__(p.name, np.concatenate([net, end(.18, close + .06), end(.26, close), end(.28, close - .10), end(.14, close - .22)]), w, p.paint, both=True, fine=p.fine, only=p.only); return p
def slimmer(p, arm=.86, shoulder=.90, calm=.7):
    """A sleeve that lies close on a lean arm, without rings that stand out. calm: how much of the folds in its outline goes."""
    net = p.net; c = net.mean(1, keepdims=True); d = net - c; y = c[..., 1:2]; r = d.copy(); r[1:-1] = (d[:-2] + 2 * d[1:-1] + d[2:]) / 4; r[:2] = d[:2]; r[-2:] = d[-2:]; on = step(1.2, 1.7, y); net = c + (d + (r - d) * calm * on) * (1 - (1 - shoulder) * on * step(3.2, 2.4, y) - (1 - arm) * step(2.4, 3.2, y) * step(5.75, 5.35, y))
    p.__init__(p.name, net, p.bones, p.paint, both=True, fine=p.fine, only=p.only); return p
def worn(m, name='sleeve', k=.45, warm=(1.03, 1., .95), calm=.6):
    """Old cotton, washed soft: folds and shadows are shallower (`k`), light and dark nearer to each other (`calm`), a little warmer."""
    def more(c): c.H *= k; mean = c.col.mean((0, 1)); c.col = (c.col + (mean - c.col) * calm) * V(*warm)
    return over(m, name, more)
def wrists(m, k=.74):
    """Without gloves the hand begins thinner and bends at the wrist as the sleeve does, so that it stays inside a long sleeve or a bandage, however far it is bent."""
    p = m.part('palm'); N = p.net; c = N[:2].mean(1, keepdims=True); N[:2] = c + (N[:2] - c) * k; hand = p.bones
    def w(P): d = step(6.30, 6.55, Y(P)); a, b = W_ARM(P), hand(P); return {n: a.get(n, 0) * (1 - d) + b.get(n, 0) * d for n in {**a, **b}}
    p.bones = w
def bracers(arm, leather, cloth):
    """On bare lower arms: leather from below the elbow, strips of pale cloth wound round the wrist and over the heel of the hand, where they end as an edge of their own."""
    bare = arm.paint; N = arm.net; mid = N.mean(1, keepdims=True); wide = np.interp(mid[..., 1:2], [5.2, 5.4, 5.8, 6.12], [1, 1.04, 1.06, 1.12]); net = mid + (N - mid) * wide; last = net[-1:]; c = mid[-1:]; arm.__init__(arm.name, np.concatenate([net, c + (last - c) * .96 + V(0, .05, 0), c + (last - c) * .70 + V(0, .02, 0)]), arm.bones, arm.paint, both=True, fine=arm.fine, only=arm.only)
    def paint(c):
        bare(c); on = step(4.33, 4.37, c.y); c.H *= 1 - on; c.lay(band(4.35, 5.30, c.y, .02), leather, .85, .05); [c.lay(band(q - .05, q + .05, c.y, .015), leather * .72, .8, .02) for q in (4.62, 5.06)]
        c.lay(step(5.20, 5.24, c.y), cloth, .95, .06); d = (c.y + c.v * .24) % .24; w = step(5.20, 5.24, c.y); c.H += w * .03 * step(0, .06, d); c.col = c.col * (1 - w * .14 * np.exp(-(d / .03) ** 2))[..., None]
    arm.paint = paint
def wound_legs(m, z0, z1, colour=None, slope=.5, thick=.05, width=.5, down=1., lines=1., uneven=0.):
    """Strips of cloth wound round the legs between two heights; without a colour they have the army's. down: how much of their brightness is left at the ankle; lines: how deep their edges are, less on pale cloth; uneven: how unlike one turn is to the next, as cloth that has been washed."""
    def more(c): on = band(z0, z1, c.z, .03); c.H *= 1 - on; q = (c.z + c.v * slope + .04 * np.sin(c.v * 12)) / width; k = np.floor(q); tone = 1 + uneven * (np.sin(k * 2.4) + step(.35, 1, q - k) - .5); c.lay(on, tone[..., None] * (ARMY if colour is None else colour) * (1 - (1 - down) * step(z1 - .4, z0 + .2, c.z))[..., None], .95, thick, team=colour is None); d = (c.z + c.v * slope + .04 * np.sin(c.v * 12)) % width; c.H += lines * on * .03 * step(0, .12, d) * (1 - .8 * step(.12, width, d)); c.col = c.col * (1 - lines * on * .06 * np.exp(-(d / .05) ** 2))[..., None]
    return over(m, 'trouser', more)

def trouser_seat(m, colours, top=8.0):
    """The seat in the cloth of the trousers, with a seam in the middle: one sees it below the hem of a shirt when he lies on his back."""
    def more(c): on = 1 - step(top - .06, top + .06, c.z); c.lay(on, camo(c, *colours, seed=13), .95); c.H *= 1 - .6 * on; seam(c, np.where(c.z < top, c.y, 9), .04, .02, .22)
    return over(m, 'trunk', more)
def low_shafts(m, rows=2):
    """Boots whose shaft ends inside the trouser leg: what nobody sees of it is not there."""
    p = m.part('shaft'); p.__init__(p.name, p.net[rows:], p.bones, p.paint, both=True, fine=p.fine, only=p.only)
def high_boots(m, top=2.35, sole=.30, k=.92, dark=rgb(58, 46, 34)):
    """Boots of suede in the army's colour up over the ankle, loose at their dark edge, on a thick sole, with dark laces before him; the legs go down into them."""
    leg = m.part('trouser'); N = leg.net; mid = N.mean(1, keepdims=True); low = step(top + .35, top - .10, mid[..., 2:3]); leg.net[:] = mid + (N - mid) * (1 - .30 * low); leg.__init__(leg.name, leg.net, leg.bones, leg.paint, both=True, fine=leg.fine, only=leg.only)
    p = m.part('shaft'); R = [((-.03, .8, top - .22), .58, .64, .58, .55), ((-.03, .8, top), .70, .76, .70, .65), ((-.03, .8, top + .03), .76, .82, .76, .70), ((-.04, .8, top - .28), .73, .79, .73, .68), ((-.05, .79, 1.62), .65, .73, .66, .63), ((-.04, .78, 1.22), .68, .68, .60, .58), ((-.03, .78, .98), .72, .64, .56, .55), ((-.05, .78, .70), .50, .56, .45, .44)]
    def suede(c, z): c.lay(c.all, ARMY * k, .9, team=True); c.col = c.col * (.90 + .16 * cloud(c.P, 1.3, 6, 2))[..., None]; c.lay(1 - step(sole - .02, sole + .02, z), m.look['sole'], .9)
    def shaft(c):
        suede(c, c.z); folds(c, c.p.lu * c.row(5), .5, 5, .05, .10, .9, (-.3, .3), seed=3); c.lay(1 - step(c.row(3) - .02, c.row(3) + .02, c.u), dark, .9, .04); f = (c.v - .5) * c.p.lv; lace = (np.abs(f) < .30) * (c.u > c.row(3) + .03)
        c.lay(band(-.09, .09, f, .03) * lace, dark * .8, .9, -.03); [c.lay(band(-.045, .045, (c.z - q) - side * f * .55, .015) * lace, dark * 1.25, .9, .03) for q in np.arange(.95, top - .2, .30) for side in (1, -1)]
    def shoe(c): suede(c, c.z); x = c.a - .2; seam(c, np.where(c.z > sole + .05, x - 1.20 + (c.y - .78 - np.maximum(x, 0) * .087) ** 2 * .9, 9), .04, .02, .28); seam(c, np.where((c.z > sole + .05) & (c.z < 1.1), x + .42, 9), .03, .02, .2)
    p.__init__(p.name, limb([(c, *r, 2.1) for c, *r in R], round_(10), ((1, 0, 0), (0, 1, 0))), W_LEG, shaft, both=True, fine=.9); m.part('foot').paint = shoe

def army_boots(m, top=0, k=.92):
    """Boots in the army's colour above their dark soles, up over the ankle when what is on the legs begins higher (`top`)."""
    for n in ('shaft', 'foot'): over(m, n, lambda c: c.lay(step(.24, .28, c.z), ARMY * k, .85, team=True))
    if top: over(m, 'trouser', lambda c: c.lay(1 - step(top - .03, top + .03, c.z), ARMY * k, .85, .03, team=True))

# ---------------------------------------------------------------- explosive
PAPER, WIRE, UPRIGHT = rgb(188, 82, 62), rgb(64, 60, 56), about('y', -90)
def stick(m, name, at, bones, R=UPRIGHT, r=.155, h=.60, cols=6, like=None):
    """One stick, its middle at `at`: a roll of red paper with pale ends."""
    def paint(c): d = c.p.lu - c.s; c.lay(c.all, PAPER, .8); c.col = c.col * (.90 + .16 * cloud(c.P, 2., 3, 2))[..., None]; c.lay(1 - step(.10, .13, np.minimum(d, c.s)), rgb(206, 176, 132), .85); c.lay(band(r + .20, r + .32, d, .015), PAPER * .62, .85)
    return m.add(name, turned([(-h, 0), (-h + .01, r), (h - .05, r), (h, r * .72), (h + .02, 0)], cols, tuple(at), R), bones, paint, fine=.8, **({'like': like} if like else {}))
def sticks_before(m, colour=rgb(196, 44, 36), z=9.92, w=2.30, h=1.66, d=.86, n=4):
    """A red block before his chest with black straps round it and a plain pale label, out of which thick sticks look, wired to each other."""
    L = m.look; c0 = V(m.body.near(V(1, 0, z))[0][0] - .02, 0, z); B = stuck(W_TRUNK, c0); top = z + h / 2; black = rgb(44, 42, 42)
    def block_(c):
        c.lay(c.all, colour, .9); drape(c, .02, 1.1, (1, 1, .6), 8); face = step(.5, .8, c.LN[..., 0]); [c.lay(band(q - .11, q + .11, c.z, .015), black, .9, .035) for q in (z - .58, z + .50)]
        e = np.maximum(np.abs(c.y) - .46, np.abs(c.z - z + .04) - .30); c.lay((1 - step(-.02, .02, e)) * face, rgb(224, 214, 190), .9, .03); seam(c, np.where(face > .5, e + .07, 9), .02, .0, .12)
    m.add('bag-front', pillow(c0, (0, 1, 0), (0, 0, 1), (1, 0, 0), w, h, d, .13, cols=2, sink=.25, bulge=.05, wall=.80), B, block_, loop=False, flat=2.5); ends = []
    for i in range(n): k = i - (n - 1) / 2; R = about('x', -3 * k) @ UPRIGHT; at = V(c0[0] + .44, k * .50, top - .06 + .08 * (i % 2)); stick(m, f'front{i}', at, B, R, r=.22, h=.56, cols=6, like='front0' if i else None); ends.append(at + R @ V(.56, 0, 0))
    path = [p + V(.02, 0, q) for a, b in zip(ends, ends[1:] + [None]) for p, q in ([(a, .0), ((a + b) / 2, .18)] if b is not None else [(a, .0)])]; m.add('fuse', pipe(path, [.045] * len(path), 4), B, plain(WIRE), fine=.4)
    for k, y in (('strap', 1), ('strap2', -1)): m.over_chest(k, [(y * .90, 10.5), (y * .96, 11.0), (y * 1.0, 11.6), (y * 1.0, 11.9)], .28, plain(L['web']), back_=[(y * .90, 10.4), (y * 1.0, 11.2), (y * 1.02, 11.85)])
def sticks_behind(m, low=8.95, high=13.6, w=3.05, d=.74, roof=1.22, lean=.07):
    """A tall pack on his back in the army's colour, its broad top striped yellow and black as the game has it: below four long sticks under a strap, above them a grey box, from which a wire goes over his shoulder to the block before him. roof: how deep it is at the top; lean: how far it stands off there for each unit of height, so that his head has room."""
    B = solid('pack'); x = -1.28; first = len(m.parts); h = high - low; z = (low + high) / 2; YELLOW, BLACK = rgb(236, 198, 44), rgb(42, 40, 38); wide = high - .66
    def stripes(c, on): c.lay(on, YELLOW, .9, .02); c.lay(on * step(-.15, .15, np.sin((c.y + .9 * (c.z + c.x)) * 4.9)), BLACK, .9)
    def body(c): c.lay(c.all, ARMY, .9, team=True); drape(c, .03, 1., (1, 1, .6), 12); q = c.z; face = (c.LN[..., 0] < -.5) * 1.; e = np.maximum(np.abs(c.y) - 1.18, np.abs(q - low - 1.36) - 1.08); c.lay((1 - step(-.03, .03, e)) * face, rgb(58, 54, 50), rise=-.04); stripes(c, step(wide - .02, wide + .02, q))
    side = [(low, 0), (low, .10), (low + .10, d), (low + .7, d), (wide - .55, d), (wide, roof - .06), (wide + .06, roof), (high - .10, roof), (high, roof - .10), (high, 0)]; N = []          # its outline from the side, from below before him round behind and up again before him
    for q, depth in side: N.append([(x + .02, -w / 2 + .06, q), (x - max(depth - .02, .0), -w / 2, q), (x - depth, -w / 2 + .12, q), (x - depth, 0, q), (x - depth, w / 2 - .12, q), (x - max(depth - .02, .0), w / 2, q), (x + .02, w / 2 - .06, q)])
    m.add('pack', np.array(N), B, body, loop=False, flat=2.5, inside=(x - .4, 0, z))
    def front(c): c.lay(c.all, rgb(64, 60, 54), .9); stripes(c, step(wide - .02, wide + .02, c.z))
    m.add('pack-back', np.array([[(x + .02, y * (w / 2 - .06), q) for y in (-1, 0, 1)] for q in (low, wide, high)]), B, front, loop=False, flat=3, fine=.7, inside=(x - .4, 0, z))
    m.add('pad', pillow((x + .04, 0, low + 1.38), (0, 1, 0), (0, 0, 1), (1, 0, 0), 1.9, 2.2, .50, .30, cols=2, sink=.05, bulge=.06, wall=.9), B, plain(rgb(52, 48, 44)), loop=False, flat=2.5, fine=.5)          # a cushion to his back: when he bends and the pack tips, no light comes between them
    for i in range(4): stick(m, f'back{i}', (x - d - .08, (i - 1.5) * .56, low + 1.36), B, r=.24, h=.95, cols=6, like='back0' if i else None)
    def strap(c): c.lay(c.all, rgb(104, 128, 78), .9); seam(c, edge_of(c) - .05, .02, .02, .12)
    m.add('loop', np.array([[(x - d - .02 - (.33 if 0 < k < 4 else 0), (-1.12, -1.02, 0, 1.02, 1.12)[k], low + 1.38 + s_) for k in range(5)] for s_ in (-.13, .13)]), B, strap, loop=False, flat=3, fine=.6, inside=(x, 0, low + 1.2))
    def box(c): c.lay(c.all, rgb(158, 160, 158), .75); seam(c, edge_of(c) - .20, .03, .02, .10); [c.lay(1 - step(.07, .095, np.hypot(c.y - y, c.z - low - 3.05)), rgb(84, 84, 82), .7, .02) for y in (-.62, .62)]
    m.add('box', pillow((x - d + .04, 0, low + 3.05), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.96, .86, .16, .06, sink=.05), B, box, loop=False, flat=3)
    for p in m.parts[first:]: p.net[..., 0] -= lean * (p.net[..., 2] - low)
    at = V(x - lean * (12.62 - low), 1.24, 12.62)          # where the cable goes in: the face of the pack towards him, beside his head
    def socket(c): c.lay(c.all, rgb(150, 152, 150), .6); light(c, .15); c.lay((c.u > c.row(3) - .004) * 1., BLACK, .9)
    m.add('socket', turned([(-.05, .25), (.16, .25), (.19, .20), (.17, .15), (.02, 0)], 8, tuple(at)), B, socket, flat=2, fine=.8)
    def cable(c): c.lay(c.all, WIRE, .8); light(c, .12); c.lay(1 - step(.62, .66, c.s), rgb(84, 84, 80), .7, .02); c.lay(band(.50, .62, c.s, .012), rgb(214, 176, 60), .6, .03)
    path = [at + V(-.46, 0, 0), at + V(.20, .01, 0), at + V(.24, .01, 0), at + V(.52, .07, -.01), (-.66, 1.42, 12.52), (-.20, 1.49, 12.38), (.28, 1.45, 12.20), (.74, 1.34, 11.84), (1.12, 1.16, 11.20), (1.40, .98, 10.60)]; m.add('wire', pipe(path, [.12, .12] + [.075] * (len(path) - 2), 6), solid('chest'), cable, fine=.6)          # all of it goes with him, and its plug only sits in the pack, which is never further off than .3 while he wears it: when the pack is torn off him the plug comes out
def trigger(m):
    """What he holds in his right hand: a grip with a button under the thumb, its wire going up into the sleeve."""
    def grip(c): c.lay(c.all, rgb(70, 72, 70), .75); light(c, .15); c.lay((c.u > c.row(4)) * 1., rgb(176, 52, 40), .6)
    m.add('trigger', turned([(-.52, 0), (-.52, .15), (.44, .18), (.50, .15), (.52, .10), (.66, .09), (.68, 0)], 8, (-.08, -6.98, 11.06)), solid('hand_r'), grip, flat=2)          # on the hand itself: with empty hands `weapon` lies somewhere else
    path = [(-.56, -6.98, 11.06), (-.66, -6.84, 11.07), (-.52, -6.60, 11.12), (-.34, -6.30, 11.18), (-.22, -5.95, 11.20), (-.2, -5.6, 11.3)]; m.add('trigger-wire', pipe(path, [.045] * len(path), 5), chain(('hand_r',), ('forearm_r', Y, -6.3, -5.9)), plain(WIRE), fine=.4)

# ---------------------------------------------------------------- poison
def leggings(m, colour, z0=1.2, z1=4.35):
    """Smooth rubber up to the knee, with a strap below it and one at the ankle."""
    def more(c): on = band(z0, z1, c.z, .03); c.H *= 1 - .6 * on; c.lay(on, colour, .7, .05); [seam(c, np.where(on > .5, c.z - q, 9), .05, .03, .22) for q in (z1 - .34, z0 + .50)]
    return over(m, 'trouser', more)
def army_gloves(m):
    """His gloves in the army's colour."""
    for n in ('palm', 'index', 'thumb'):
        p = m.part(n); keep = m.look['glove'], m.look['palm']; old = p.paint
        def paint(c, old=old): c.col[:] = 1; old(c); c.col = np.broadcast_to(ARMY * .95, c.P.shape) * np.clip(c.col.mean(-1, keepdims=True) / max(c.col.mean(), .01), .7, 1.1); c.team = c.all.copy()
        p.paint = paint
def tighter(m, name, k=.84, up=.10):
    """A cloth round the head sits closer over his brow, so that one sees from above what is before his eyes."""
    N = m.part(name).net; ahead = step(.1, .9, N[..., 0]); N[..., 0] *= 1 - (1 - k) * ahead; N[..., 2] += up * ahead * (N[..., 2] < 14.1)
def gas_mask(m, name='mask', rubber=rgb(66, 66, 70), pane=rgb(206, 218, 216)):
    """A rubber mask over his whole head below the cloth, with two large round pale panes."""
    a = np.radians([-180, -148, -116, -88, -62, -38, -14, 14, 38, 62, 88, 116, 148]); R = []; cs, sn = np.cos(a), np.sin(a)
    for z, f, w, k in [(12.30, .40, .52, .60), (12.40, .62, .66, .74), (12.60, .80, .78, .86), (12.84, .86, .82, .92), (13.06, .78, .84, .94), (13.32, .74, .85, .94), (13.58, .74, .85, .92), (13.78, .60, .76, .84)]: R.append(np.stack([-.02 + np.where(cs > 0, f, k) * np.sign(cs) * np.abs(cs) ** .75, w * sn, z + .10 * (z < 12.7) * (1 - cs) * (cs > 0)], 1))
    def paint(c): c.lay(c.all, rubber, .6); light(c, .25); c.H += .04 * np.exp(-((c.z - 12.98 + .10 * (c.y / .6) ** 2) / .05) ** 2) * step(.1, .4, c.x); [seam(c, np.where(c.x < .25, c.z - q, 9), .05, .03, .12) for q in (12.74, 13.28)]
    m.add(name, np.array(R), HEAD, paint, fine=1.1)
    def eye(c): d = np.clip((c.u - c.row(3)) / (1 - c.row(3)), 0, 1); c.lay(c.all, rubber * .8, .5); on = (c.u > c.row(3) - .003) * 1.; c.lay(on, mix(np.broadcast_to(pane, c.P.shape), pane * .74, d * step(.3, -1, c.z * 0 + np.sin(c.v * 2 * np.pi))), .2)
    for s, side in ((1, 'l'), (-1, 'r')): m.add(f'{name}-pane-{side}', turned([(-.12, .30), (.10, .32), (.14, .285), (.11, .255), (.16, .15), (.17, 0)], 10, (.70, s * .335, 13.30), about('z', s * 20) @ about('y', -16)), HEAD, eye, flat=2, fine=1.5, **({'like': f'{name}-pane-l'} if s < 0 else {}))
def filters(m, name, kind):
    """What a mask breathes through: 1 before the mouth, 2 on the left cheek, 3 a small one on each."""
    def paint(c): c.lay(c.all, rgb(136, 142, 138), .6); light(c, .2); c.lay((c.u > c.row(3) - .003) * 1., rgb(66, 68, 66), .8)
    for i, (r, at, R) in enumerate({1: [(.27, (.78, 0, 12.66), about('y', 22))], 2: [(.27, (.62, .42, 12.64), about('z', 48) @ about('y', 20))], 3: [(.21, (.56, s * .50, 12.66), about('z', s * 62) @ about('y', 16)) for s in (1, -1)]}[kind]): m.add(f'{name}{i}', turned([(-.10, r * .75), (.08, r * .75), (.10, r), (.35, r), (.39, r * .84), (.36, 0)], 8, at, R), HEAD, paint, flat=2, fine=1.1, **({'like': f'{name}0'} if i else {}))
def canisters(m, z=11.0, r=.79, h=1.62, apart=.82, white=rgb(232, 226, 204), dark=rgb(56, 56, 54)):
    """Two large canisters side by side on his back in the army's colour between dark hoops, with pale lids; from each a pipe stands over its shoulder and goes into a white box before his chest with a tap, from which he fills the bottle of his weapon."""
    L = m.look; B = solid('pack'); x = -1.16 - r; at = (x, apart, z); up = about('y', -90); steel = rgb(150, 164, 170)
    def shell(c):
        q = c.z - z; c.lay(c.all, ARMY, .7, team=True); c.lay(step(h - .10, h - .06, q), white, .6); c.lay(1 - step(-h + .06, -h + .10, q), dark, .7)
        for k in (-h + .12, -.35, .55, h - .08): c.lay(band(k - .06, k + .06, q, .012), dark, .7, .05)
        c.lay((1 - step(.40, .44, np.hypot(c.x - x, c.y - apart))) * (q > h), dark * 1.3, .6, -.03)
    m.add('canister', turned([(-h - .06, 0), (-h - .04, r * .7), (-h + .06, r * .98), (-h + .16, r), (h - .10, r), (h + .04, r * .97), (h + .14, r * .78), (h + .15, 0)], 10, at, up), B, shell, both=True)
    m.add('frame', np.array([[(-1.10, y, q) for y in (-1.1, 1.1)] + [(-1.36, y, q) for y in (1.1, -1.1)] for q in (z - 1.2, z + 1.1)]), B, plain(dark), flat=3, fine=.4)
    def hose(c): c.lay(c.all, steel * .84, .6); c.H += .010 * np.sin(c.s * 24); c.lay(1 - step(.12, .16, c.s) + step(c.p.lu - .16, c.p.lu - .12, c.s), dark, .6)
    top = z + h; path = [(x, apart, top + .08), (x - .02, apart + .05, top + .44), (x + .22, apart + .22, top + .74), (x + .66, apart + .38, top + .74), (-.66, 1.24, 12.86), (-.10, 1.22, 12.52), (.52, 1.18, 12.20), (1.02, 1.04, 11.50), (1.26, .80, 10.92), (1.38, .42, 10.70)]
    m.add('hose-pack', pipe(path[:3] + [(-1.29, 1.20, 13.36), (-1.02, 1.215, 13.19)], [.15] * 4 + [.11], 5, up=(0, 1, 0)), B, hose, fine=.7, both=True)          # of the canister, and its end only sits in the coupling of the other half: so the two come apart when the pack is torn off him, and nothing is drawn out between them
    def coupled(c): hose(c); c.lay(1 - step(.58, .61, c.s), dark, .6); [c.lay(band(q - .05, q + .05, c.s, .012), steel, .5, .03) for q in (.10, .50)]
    m.add('hose', pipe([(-1.55, 1.14, 13.38), (-1.29, 1.20, 13.36), (-1.03, 1.215, 13.20), (-.99, 1.22, 13.17), (-.66, 1.24, 12.86), *path[5:]], [.21, .21, .21, .15] + [.15] * len(path[4:]), 5, up=(0, 1, 0)), solid('chest'), coupled, fine=.7, both=True); c0 = V(m.body.near(V(1, 0, 10.45))[0][0] - .02, 0, 10.45); on = stuck(W_TRUNK, c0)
    def box(c): c.lay(c.all, white, .7); seam(c, edge_of(c) - .22, .03, .02, .12); q = np.hypot(c.y, c.z - 10.52); c.lay(1 - step(.15, .18, q), dark, .6, .02); c.lay(1 - step(.09, .11, q), rgb(206, 200, 180), .5)
    def metal(c): c.lay(c.all, steel, .5); light(c, .2)
    m.add('mixer', pillow(c0, (0, 1, 0), (0, 0, 1), (1, 0, 0), .98, .86, .32, .08, sink=.2), on, box, loop=False, flat=3); m.add('tap', turned([(-.20, 0), (-.20, .09), (.06, .10), (.10, .17), (.20, .17), (.22, 0)], 7, (c0[0] + .16, 0, 9.92), up), on, metal, flat=2, fine=.7)
def poison_gun(m, long=6.8, tooth=1.9, slant=40):
    """What throws his poison: a long flat body of blue steel, a thick pipe out of it with a flared mouth, and below them the large bottle, which slants down ahead of his hand like the second tooth of a fork: it is the `load`. Nothing of it is as high as his face before the grip; from there a bent rod goes outward past his cheek to a pad that lies against the shoulder from before."""
    L = m.look; on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); steel = gunmetal(m); black = rgb(50, 54, 58); YELLOW = rgb(222, 212, 62); seat('muzzle', 'weapon', (long, 0, .56)); seat('load', 'weapon', (1.0, 0, .2))
    def dark_(c): c.lay(c.all, black, .75); light(c, .14)
    def body(c): steel(c); [c.lay(band(q - .07, q + .07, c.a, .015), black, .6, .03) for q in (.62, 3.12)]; [c.lay(band(q - .05, q + .05, c.a, .012) * band(-.17, .17, c.b, .02) * (c.LN[..., 2] > .8), black, .8, -.03) for q in (.9, 1.08, 1.26, 1.44)]
    B = block([.20, .5, 1.5, 1.75, 2.8, 3.02, 3.14, 3.34], -.36, .36, .27, .86, .13); waist = (B[..., 0] > 1.7) & (B[..., 0] < 2.9); B[waist] *= V(1, .53, 1); on('body', B, body, flat=2.5)          # slim where his left hand closes round it
    def tube(c): steel(c); c.lay(band(5.30, 5.46, c.a, .015), YELLOW, .6, .03); c.lay((c.u > c.row(4) - .004) * 1., black * .6, .9)
    on('tube', turned([(3.2, .24), (long - .80, .24), (long - .30, .40), (long, .42), (long - .02, .31), (long - .5, 0)], 10, (0, 0, .56)), tube, flat=2)
    on('grip', pipe([(.14, 0, .40), (.05, 0, .10), (-.05, 0, -.24), (-.14, 0, -.58)], [(.15, .22), (.13, .18), (.13, .18), (.15, .20)], 7, up=(0, 1, 0)), dark_, fine=.7); on('guard', pipe([(.20, 0, .30), (.26, 0, -.02), (.52, 0, -.06), (.68, 0, .30)], [.05] * 4, 4, up=(0, 1, 0), close=(False, False)), steel, fine=.4)
    on('stock', pipe([(.28, -.05, .58), (-.14, -.20, .58), (-.56, -.47, .46), (-.98, -.54, .22), (-1.5, -.56, .14), (-2.05, -.56, .14)], [.11] * 6, 6, close=(False, False)), dark_, fine=.6); on('butt', block([-2.24, -1.99], -.74, -.38, -.24, .54, .08), dark_, flat=2, fine=.7)
    on('sight', pipe([(.95, 0, .84), (.95, 0, 1.16)], [(.07, .24), (.06, .18)], 4, up=(0, 1, 0), turn=45), dark_, flat=3, fine=.6)
    def bottle(c): c.lay(c.all, YELLOW, .5); light(c, .2); c.lay((c.u < c.row(3)) * 1., black, .7); [c.lay(band(q - .05, q + .05, c.s - c.p.lu * c.row(4), .012), black, .7, .03) for q in (.35, 1.25)]
    m.add('bottle', turned([(-.22, .14), (.10, .14), (.14, .24), (.34, .24), (.46, .34), (tooth - .22, .34), (tooth - .04, .24), (tooth, 0)], 9, (0, 0, 0), about('y', slant)), solid('load'), bottle, space='load', flat=2, fine=.9)
def along(path, weights):
    """Weights for a cable or hose: each ring goes as the place of its path does, for which `weights` says how."""
    P = np.array(path, float); names = sorted({n for w in weights for n in w}); W = np.array([[w.get(n, 0) for n in names] for w in weights], float); A, D = P[:-1], np.diff(P, axis=0)
    def f(Q):
        t = np.clip(((Q[:, None] - A) * D).sum(-1) / (D * D).sum(-1), 0, 1); i = np.linalg.norm(Q[:, None] - A - t[..., None] * D, axis=-1).argmin(1); t = t[np.arange(len(Q)), i][:, None]; x = W[i] * (1 - t) + W[i + 1] * t; return {n: x[:, k] for k, n in enumerate(names)}
    return f
def arm_hose(m, rubber=rgb(84, 92, 98), dark=rgb(50, 52, 54), r=.13):
    """Out of the pipe over his right shoulder, at a coupling, down the outer side of his right arm to the heel of the hand, where the grip of his weapon ends: so the poison comes out of the canisters into the weapon. It lies on the sleeve and goes where that goes; round the elbow it takes the outer way, so that it bends and does not break. Two clips hold it. When he loses the weapon it stays with the arm."""
    skin = Laid(m.part('sleeve')); path, weights = [], []; pipe_ = m.part('hose').net.mean(1); root = pipe_[np.linalg.norm(pipe_ - V(-.10, 1.22, 12.52), axis=1).argmin()]
    for p in (root, root + V(.02, .22, .12)): path.append(p); weights.append({'chest': 1.})
    for y, a in [(1.62, 84), (1.95, 90), (2.5, 96), (3.1, 102), (3.5, 108), (3.8, 112), (4.1, 114), (4.4, 112), (4.7, 108), (5.15, 110), (5.55, 122)]:          # how far down the arm, and how far round: 90 above, 180 behind
        q, n, w, _ = skin.near(V(-.05, y, 11.45) + 1.1 * V(math.cos(math.radians(a)), 0, math.sin(math.radians(a)))); w = dict(zip(skin.names, w[0])); bow = math.exp(-((y - 4.1) / .45) ** 4) * .6; both = w['arm_l'] + w['forearm_l']; k = float(step(3.3, 4.9, y)); path.append(q[0] + n[0] * r * (.8 + .9 * bow)); weights.append({**w, 'arm_l': w['arm_l'] * (1 - bow) + both * (1 - k) * bow, 'forearm_l': w['forearm_l'] * (1 - bow) + both * k * bow})          # at the elbow in a wider bow than the sleeve
    for p, h in (((-.58, 6.02, 11.62), .5), ((-.66, 6.42, 11.28), 1.), ((-.60, 6.80, 11.05), 1.)): path.append(V(*p)); weights.append({'forearm_l': 1 - h, 'hand_l': h})
    path = np.array(path) * V(1, -1, 1); weights = [{k.replace('_l', '_r'): x for k, x in w.items()} for w in weights]; clip = [np.abs(path[:, 1] + y).argmin() for y in (3.1, 5.15)]; way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    def hose(c): c.lay(c.all, rubber, .6); light(c, .2); c.H += .012 * np.sin(c.s * 22); c.lay(1 - step(.30, .34, c.s) + step(c.p.lu - .36, c.p.lu - .33, c.s), dark, .6, .02); [c.lay(band(way[k] - .12, way[k] + .12, c.s, .015), dark, .6, .05) for k in clip]
    m.add('arm-hose', pipe(path, [r * 1.5, r * 1.35] + [r] * (len(path) - 2), 5, up=(1, 0, 0)), along(path, weights), hose, fine=.7)

# ---------------------------------------------------------------- what he holds
def old_rifle(m, cloth=rgb(118, 104, 82), stout=(1, 1.5, 1.2)):
    """A hunter's rifle of a hundred years, longer than any other: dark wood to near its mouth, held by bands of brass, a plate of brass at the butt, a long telescope of brass, a bolt with a round knob turned down, worn cloth wound round the stock, no paler than the wood, or its butt is a white wedge on his shoulder when it kicks. stout: as in 2003 it is thicker than life, or nobody sees it from above.
    His head goes forward over it when it kicks, by more than a unit: so the telescope sits ahead of the action, as on rifles that one aims with both eyes, the action begins before the trigger, and the stock falls off behind the hand and is short, so that its plate, of leather, lies against the shoulder from before and not upon it."""
    L = m.look; BRASS = rgb(206, 160, 74); on = lambda name, net, paint, **k: m.add(name, (np.asarray(net, float) - V(0, 0, .55)) * V(*stout) + V(0, 0, .55), solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (8.6, 0, .60)); seat('load', 'weapon', (1.0, 0, .2)); steel = gunmetal(m)
    def brass(c): c.lay(c.all, BRASS, .45); light(c, .26)
    def wood(c): c.lay(c.all, L['wood'], .7); c.col = c.col * (.88 + .22 * noise(c.L * V(.9, 5, 5), 1.6, 3))[..., None]; light(c, .16)
    #     x     middle z  half height  half width
    S = [(-1.92, -.05, .34, .13), (-1.82, -.04, .34, .17), (-1.52, .04, .30, .17), (-1.15, .18, .25, .15), (-.7, .36, .20, .15), (-.2, .45, .18, .16), (.4, .44, .20, .18), (1.55, .44, .20, .18), (1.85, .46, .18, .125), (2.85, .46, .18, .125), (3.15, .45, .19, .20), (4.2, .46, .19, .20), (5.9, .49, .16, .17)]          # slim where his left hand closes round it
    def stock(c): wood(c); [c.lay(band(q - .09, q + .09, c.a, .015), BRASS, .45, .03) for q in (3.35, 4.45)]; c.lay(step(5.62, 5.66, c.a), BRASS, .45, .03); c.lay(1 - step(-1.79, -1.75, c.a), rgb(46, 42, 40), .9, .04); e = np.hypot((c.a - 1.15) / .62, (c.c - .44) / .15); c.lay((1 - step(.9, 1., e)) * step(.5, .8, np.abs(c.LN[..., 1])), BRASS, .45, .02)
    on('stock', pipe([(x, 0, z) for x, z, h, w in S], [(w, h) for x, z, h, w in S], 8, up=(0, 1, 0), close=(True, True), turn=22.5)[:, :, :], stock, fine=.95)
    on('grip', pipe([(.06, 0, .36), (.0, 0, .08), (-.10, 0, -.24), (-.20, 0, -.50)], [(.13, .22), (.12, .17), (.12, .17), (.13, .18)], 6, up=(0, 1, 0)), wood, fine=.6)
    on('guard', pipe([(.16, 0, .28), (.24, 0, -.02), (.54, 0, -.05), (.72, 0, .28)], [.05] * 4, 4, up=(0, 1, 0), close=(False, False)), brass, fine=.4)
    on('action', turned([(.28, 0), (.32, .11), (.62, .15), (1.9, .17), (2.0, .12)], 8, (0, 0, .68), start=-67.5), steel, flat=2, fine=.7)
    on('bolt', pipe([(.66, -.08, .66), (.64, -.24, .54), (.58, -.27, .36)], [.05, .05, .10], 6), steel, fine=.4)
    m.add('magazine', block([-.30, .30], -.11, .11, -.24, .12, .05), solid('load'), steel, space='load', flat=3, fine=.5)
    def barrel(c): steel(c); c.lay(band(7.72, 7.92, c.a, .015), BRASS, .45)
    m.add('barrel', turned([(1.95, .21), (4.5, .20), (8.0, .17), (8.04, .25), (8.55, .25), (8.60, .15), (8.5, 0)], 8, (0, 0, .66)), solid('weapon'), barrel, space='weapon', flat=2, fine=.6); on('bead', pipe([(7.75, 0, .74), (7.75, 0, 1.02)], [(.05, .10)] * 2, 4, up=(0, 1, 0), turn=45), steel, flat=3, fine=.4)
    x = .92          # where its eyepiece begins
    def scope(c): brass(c); c.lay((c.u < c.row(3) - .01) * 1. + (c.u > c.row(8) - .02) * 1., L['gun'] * .9, .6); [c.lay(band(q - .06, q + .06, c.a, .012), BRASS * .74, .5, .02) for q in (x + .69, x + 1.59, x + 2.29)]; glass(c, (c.u > c.row(9) - .004) * 1., 0, 1.28, .24, rgb(26, 46, 56), rgb(70, 120, 132), .4); c.lay((c.u < c.row(1) - .004) * 1., rgb(40, 48, 50), .3)
    m.add('scope', turned([(x + q, r) for q, r in [(.12, 0), (0, .23), (.28, .24), (.34, .165), (1.58, .165), (1.60, .195), (2.34, .195), (2.64, .28), (3.40, .29), (3.34, .21), (3.34, 0)]], 10, (0, 0, 1.28)), solid('weapon'), scope, space='weapon', flat=2, fine=.95)
    for i, q in enumerate((x + .70, x + 2.09)): on(f'mount{i}', pipe([(q, 0, .70), (q, 0, 1.10)], [(.08, .12)] * 2, 4, up=(0, 1, 0), turn=45, close=(False, False)), brass, fine=.3)
    if cloth is not None:
        def wound(c): c.lay(c.all, cloth, .95); d = (c.a * 2.1 + c.v + .12 * np.sin(c.a * 5)) % 1; c.H += .05 * step(0, .25, d) * (1 - step(.7, 1, d)); c.col = c.col * (1 - .12 * np.exp(-(np.minimum(d, 1 - d) / .09) ** 2))[..., None]
        on('rag', pipe([(-1.70, 0, -.01), (-1.62, 0, .01), (-1.38, 0, .09), (-1.10, 0, .20), (-1.01, 0, .24)], [(.15, .31), (.20, .35), (.195, .31), (.18, .27), (.14, .23)], 8, up=(0, 1, 0), turn=22.5), wound, fine=.8)
