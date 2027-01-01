# The people who live on the maps: one light body in everyday clothes, half the faces of a soldier's, and what they wear and carry. Each takes the man `m`, as the functions of body.py do. No army's colour on any of it.
#
# trousers() comes first, then the shirt, shoes or sandals, arms, hands, neck, somebody. What is laid down or lost lies on a bone of its own: yoke(), hoe(), basket(), moved by moves_people.py.
from body import *

TC = sides(30, 62, 90, 118, 150)          # columns of trunk and skirt
soft = lambda x, w: np.exp(-(x / w) ** 2)
def cloth(c, colour, seed=3, k=.10):
    """One colour, a little lighter and darker in large soft places."""
    c.lay(c.all, colour, .92); c.col = c.col * (1 - k * .55 + k * cloud(c.P * V(1, 1, .6), .9, seed, 2))[..., None]
def on_faces(c):
    """Where each point of the picture lies on the man's faces and not on the round surface behind them. What is measured here has straight edges on few faces; else they run in zigzags."""
    p = c.p; net, kv = p.net, p.kv
    if p.loop: net, kv = np.concatenate([net, net[:, :1]], 1), np.r_[kv, 1.]
    u, v = c.u[:, 0], c.v[0] % 1. if p.loop else c.v[0]; i = np.clip(np.searchsorted(p.ku, u, 'right') - 1, 0, len(p.ku) - 2); j = np.clip(np.searchsorted(kv, v, 'right') - 1, 0, len(kv) - 2); s, r = ((u - p.ku[i]) / (p.ku[i + 1] - p.ku[i]))[:, None, None], ((v - kv[j]) / (kv[j + 1] - kv[j]))[None, :, None]
    A, B, C, D = (net[i + a][:, j + b] for a, b in ((0, 0), (0, 1), (1, 0), (1, 1))); far = lambda E: np.linalg.norm(E, axis=-1, keepdims=True)          # each field is two triangles, parted along the shorter way across it
    return np.moveaxis(np.where(far(A - D) <= far(B - C), np.where(r >= s, A + (B - A) * r + (D - B) * s, A + (C - A) * s + (D - C) * r), np.where(r + s <= 1, A + (B - A) * r + (C - A) * s, D + (C - D) * (1 - r) + (B - D) * (1 - s))), -1, 0)
def vee(c, foot, wide=.46):
    """Above 0 inside an opening before his neck that ends at the height `foot`. wide: half its width for a unit of height."""
    x, y, z = on_faces(c); return np.where(x > 0, z - foot, -9) * wide - np.abs(y)
def sided(c, k=.14):
    """A broad soft shade on his sides and below the arms. Deep, it is soot on a pale shirt."""
    c.col = c.col * (1 - k * step(.25, 1., np.abs(c.N[..., 1])) * (1 - step(10.0, 11.1, c.z)))[..., None]
def below_hem(c, n):
    """Where the cloth ends whose last ring is row n: just inside of it, so that no chip of what comes out of it shows at the hem."""
    return c.row(n + 1) + .1 * (c.row(n + 2) - c.row(n + 1)) if n + 2 < len(c.p.ku) else 9.
def skin(c, colour, k=.95): c.open = .25; c.lay(c.all, colour * k, .72); c.col = c.col * (.95 + .09 * cloud(c.P, 1.3, 4, 2))[..., None]
def thinner(part, rows=(), cols=()):
    """The same part without these rows and columns of its net: fewer faces, the same paint."""
    net = np.delete(np.delete(part.net, list(rows), 0), list(cols), 1); new = Part(part.name, net, part.bones, part.paint, part.loop, part.flat, part.space, len(part.places) > 1, part.fine, part.point, part.only); part.__dict__.update(new.__dict__); return part

def shares(net, names, S):
    """Weights that are given for each corner of a net: what lies between corners goes half with each, so that no field of the baked light has an edge."""
    at, S = net.reshape(-1, 3), np.asarray(S).reshape(-1, len(names))
    def w(P):
        out = []
        for q in np.array_split(P, len(P) // 4096 + 1): d = ((at[None] - q[:, None]) ** 2).sum(-1) + 1e-9; k = np.argpartition(d, 4, 1)[:, :4]; f = 1 / np.take_along_axis(d, k, 1) ** 1.5; out.append((S[k] * (f / f.sum(1, keepdims=True))[..., None]).sum(1))
        return dict(zip(names, np.concatenate(out).T))
    return w
def table(parts):
    """(names, shares) of rows of corners: [(row, weights), ...]."""
    W = [f(np.asarray(r)) for r, f in parts]; names = sorted({k for w in W for k in w}); return names, np.array([np.stack([np.broadcast_to(w.get(k, 0.), len(r)) for k in names], 1) for w, (r, _) in zip(W, parts)])

def left_of(bones):
    """For a part that is there on both sides: what goes with his right side goes with his left one, since the mirror knows that one alone."""
    def w(P):
        out = {}
        for k, x in bones(P).items(): k = k[:-2] + '_l' if k.endswith('_r') else k; out[k] = out.get(k, 0) + x
        return out
    return w

# ---------------------------------------------------------------- trunk
def W_SHIRT(P):
    """The spine; below the waist the thighs, each on its side and both in the middle; the shoulders rise with the arms."""
    out = W_SPINE(P); d = 1 - step(7.1, 8.5, Z(P)); s = step(-.42, .42, Y(P)); out = {k: x * (1 - d) for k, x in out.items()}; out['leg_l'] = d * s; out['leg_r'] = d * (1 - s)
    top = .7 * step(.7, 1.5, np.abs(Y(P))) * step(10.3, 11.3, Z(P)); out = {k: x * (1 - top) for k, x in out.items()}; out['shoulder_l'] = top * (Y(P) > 0); out['shoulder_r'] = top * (Y(P) <= 0); return out
def W_HEM(P):
    """What hangs over the trousers: before him each half goes up with the thigh below it, behind him it hangs from the hips and gives way to a leg that goes back only a little. So it bares no seat and is not drawn through between his legs."""
    out = W_SPINE(P); front = step(-.55, .75, X(P)); d = step(8.7, 7.3, Z(P)) * (.34 + .56 * front); s = step(-.60, .60, Y(P)); out = {k: x * (1 - d) for k, x in out.items()}; out['leg_l'] = d * s; out['leg_r'] = d * (1 - s); return out
def by_thighs(net, S, names):
    """Above the knee a shin has no say in a skirt: it would throw the cloth ahead as a horn when the knee bends."""
    S = S.copy(); k = step(4.5, 5.6, net[..., 2])
    for e in 'lr': a, b = names.index('leg_' + e), names.index('shin_' + e); S[..., a] += k * S[..., b]; S[..., b] *= 1 - k
    return S
def long_shirt(net, room):
    """For `hangs` of shirt(): the share of hips, thighs and shins in each corner of a shirt down to his knees, and of the two bones on which cloth hangs between the legs (moves_women.py), so that no leg comes through it and it sinks down between the legs of who lies. room: how far his trousers reach out from the legs of women_parts.py."""
    import women_parts as W
    free = W.FREE if W.way('skirt') == 'skirt' else (); S = W.hung(net, room=room, **(dict(carry='skirt', free=free, loose=1.6, even=4., firm=.3, sag=.1) if free else {})); return [dict(zip(W.FOLLOWS + free, row.T)) for row in by_thighs(net, S, W.FOLLOWS + free)]
def UPPER(b, w_):
    """The shirt from the belt to the collar: height, middle, before, behind, to each side, how boxy, lower at the sides. The sleeves lie on its shoulders."""
    return [(9.5, -.06, 1.05 + .6 * b, 1.04, 1.50, 2.3, 0), (10.25, -.08, 1.13, 1.05, 1.51, 2.4, -.03), (10.90, -.10, 1.10, 1.07, 1.48 * w_, 2.4, -.10), (11.44, -.11, .96, 1.00, 1.47 * w_, 2.3, -.12), (11.76, -.12, .78, .86, 1.28 * w_, 2.2, -.05), (11.98, -.11, .58, .66, .86, 2.1, 0), (12.10, -.10, .49, .55, .60, 2., 0), (12.04, -.08, .39, .46, .46, 2., 0)]
def shirt(m, colour, below, hem=None, girth=1., belly=0., over=None, opening=None, folded=.5, belt=None, flare=1., shoulders=1., hangs=None, shade=.14):
    """Hips and shirt in one skin. hem: how far down it hangs over the trousers, None: tucked in below a belt. below: the colour of the trousers. opening: how far it is open at the neck, in units down from the collar. flare: how much wider it is at the hem. shade: how dark his sides are. hangs: f(rings from the belt down) gives the share of hips and legs in each corner of a long one; None: W_HEM."""
    b = belly; tucked = hem is None; drop = np.array([abs(math.sin(math.radians(a))) ** 3 for a in TC]); cut = lambda R: np.array([ring((cx, 0, z), f * girth, k * girth, w * girth, w * girth, n, TC, drop * d) for z, cx, f, k, w, n, d in R]); seat_ = [(6.84, 0, .02, .02, .02, 2., 0), (6.90, 0, .46, .54, .30, 2.0, 0)]
    if tucked: low = cut(seat_ + [(7.45, 0, .90, 1.01, 1.18, 2.1, 0), (8.05, -.01, .99, 1.09, 1.55, 2.2, 0), (8.50, -.03, .98 + b, 1.05, 1.48, 2.3, 0), (8.53, -.03, 1.03 + b, 1.10, 1.53, 2.3, 0), (8.80, -.04, 1.03 + b, 1.09, 1.52, 2.3, 0), (8.83, -.04, .98 + b, 1.04, 1.47, 2.3, 0), (9.08, -.05, 1.10 + b, 1.14, 1.58, 2.3, 0)]); weights = [W_SHIRT(q) for q in low]; edge_, hem_ = 7, 7
    else:
        seat_ = cut([(z, x, f * (1 if hangs is None else .25), k * (1 if hangs is None else .7), w * (1 if hangs is None else .72), n_, d) for z, x, f, k, w, n_, d in seat_ + [(7.25, 0, .60, .76, .90, 2.1, 0), (7.95, 0, .86, .96, 1.30, 2.2, 0)]]); n = max(1, int(round((7.95 - hem) / .75))); u = (8.72 - np.r_[8.72, np.linspace(7.95, hem, n + 1)]) / (8.72 - hem)
        rings = cut([(8.72 + (hem - 8.72) * q, -.03, (1.05 + b + .12 * q) * (1 + (flare - 1) * q), (1.10 + .18 * q) * (1 + (flare - 1) * q), (1.54 + .17 * q) * (1 + (flare - 1) * q), 2.3, 0) for q in u]); share = [W_HEM(q) for q in rings] if hangs is None else hangs(rings)
        low = np.concatenate([seat_, rings[-1:] * V(.94, .94, 1) + V(0, 0, .07), rings[::-1]]); weights = [W_SHIRT(q) for q in seat_] + share[-1:] + share[::-1]; edge_, hem_ = 4, 5
    w_ = shoulders; up_ = cut(UPPER(b, w_))
    net = np.concatenate([low, up_]); weights += [W_SHIRT(q) for q in up_]; names, S = table([(q, lambda _, w=w: w) for q, w in zip(net, weights)]); i = len(low) - 1
    def paint(c):
        edge = c.row(edge_) if hangs is None else c.row(3) * .9 + c.row(4) * .1; on = step(edge - .002, edge + .002, c.u); y = np.abs(c.y); front = c.x > 0; at = lambda k: c.p.lu * c.row(k)
        cloth(c, colour); drape(c, .035 * folded, .9); folds(c, at(i), .5, 5, .05 * folded, .17, .7, (-.8, .8), seed=2); folds(c, at(i + 2), .8, 5, .04 * folded, .18, .8, (-1.2, 1.2), seed=6); folds(c, at(i + 3), .4, 5, .04 * folded, .14, .6, (-1.2, 1.2), seed=11)
        if over: over(c)
        if opening: v = vee(c, 12.02 - opening); q = step(-.025, .025, v); c.lay(q, m.look['skin'] * (.80 + .14 * step(12.1, 12.1 - opening, c.z))[..., None], .72); c.H = c.H * (1 - step(-.12, .02, v)); c.col = c.col * (1 - .30 * q * soft(v, .07))[..., None]
        sided(c, shade)
        if not tucked: seam(c, np.where(c.u > c.row(hem_), c.s - at(hem_) - .17, 9), .025, .015, .07); c.col = c.col * (1 - .5 * step(c.row(hem_) - .002, c.row(hem_) - .006, c.u))[..., None]
        col, H, rough, open_ = c.col, c.H, c.rough, c.open; c.col = np.zeros_like(col); c.H = np.zeros_like(H); below(c); seam(c, np.where(c.x > 0, c.y, 9), .03, .02, .12)
        if not tucked and hangs is None: c.col = c.col * (1 - .45 * step(c.row(3), edge, c.u))[..., None]
        if belt is not None: c.lay(c.rows(4, 7, .003), belt, .8, .01); c.lay(c.rows(4, 7, .003) * front * band(-.22, .22, c.y), rgb(176, 168, 148), .5, .03); c.lay(c.rows(4, 7, .003) * front * band(-.12, .12, c.y) * band(8.60, 8.74, c.z), belt * .8, .7)
        c.col = mix(c.col, col, on); c.H = c.H * (1 - on) + H * on; c.rough = c.rough + (rough - c.rough) * on; c.open = open_
    m.form = sorted((z, cx, f * girth, k * girth, w * girth, n, -d) for z, cx, f, k, w, n, d in UPPER(b, w_)[:-1]); m.body = m.add('trunk', net, shares(net, names, S), paint, fine=1.05); return m.body
def collar(m, colour, wide=1., points=.22, gap=14, stand=12.36):
    """A turned-down collar, open in front between its two points."""
    a = np.linspace(gap, 360 - gap, 11); t = np.radians(a); cs, sn = np.cos(t), np.sin(t); tip = np.exp(-(np.minimum(a, 360 - a) - gap) / 26); R = []
    for r, z, o in ((.50, 12.02, 0), (.52, stand, .0), (.58, stand + .02, .2), (.76 * wide, 12.10, 1.)): R.append(np.stack([-.08 + r * cs * .96 + .10 * o * tip, r * sn * (1.02 + .18 * o * tip), z - points * o * tip - .10 * np.clip(cs, 0, 1)], 1))
    m.add('collar', np.array(R), W_NECK, lambda c: (cloth(c, colour), seam(c, c.p.lu - c.s - .06, .018, .01, .08)), loop=False, fine=1.1, inside=(-.08, 0, 11.9))
def neck(m, colour=None, name='neck'):
    S = m.look['skin'] if colour is None else colour; m.add(name, np.array([ring((x, 0, z), f, b, w, w, 2, round_(8)) for x, z, f, b, w in [(-.08, 11.8, .42, .48, .46), (-.05, 12.36, .38, .47, .42), (-.05, 12.72, .36, .46, .40)]]), W_NECK, lambda c: (skin(c, S, .88), setattr(c, 'open', .4)), fine=.5)

# ---------------------------------------------------------------- arms and hands
W_RAISED = chain(('chest',), ('shoulder_l', Y, .6, 1.3), ('arm_l', Y, 1.25, 2.7), ('forearm_l', Y, 3.62, 4.58), ('twist_l', Y, 4.7, 5.4), ('hand_l', Y, 5.85, 6.35))          # of who holds his arms up: it turns with them little by little, else they wring it at the shoulder
def sewn_on(net, under, W):
    """The head of a sleeve: its edge lies on the shirt, a little over it, and goes with it, so that one round line goes over the shoulder whatever the arm does; below the arm it begins inside. The net, and its weights."""
    a = np.radians(round_(8, 157.5)); up_, ahead = np.cos(a), np.sin(a); E = [under.near(V(-.07 + .56 * x, 1.50 - .22 * max(z, 0), 11.26 + z * (.54 if z > 0 else .80))) for z, x in zip(up_, ahead)]; P, n = (np.array([e[k] for e in E]) for k in (0, 1))
    net = np.concatenate([[P + n * np.interp(up_, (-.9, -.3, .3), (-.35, -.05, .02 if under.name == 'trunk' else .06))[:, None]], net[1:]]); names, S = table([(P, left_of(under.bones))] + [(r, W) for r in net[1:]]); return net, shares(net, names, S)
def arms(m, colour, hem=3.0, lean=1., loose=1., rolled=False, cuff=None, over=None, name='arm', skin_=None, shade=.35, on=None, lower=None, soft_=1., raised=False):
    """Both arms in one skin each: a sleeve down to `hem` and the bare arm below it. hem 5.9: down to the wrist. rolled: a thick roll at the hem; cuff: a band there in this colour. shade: how much darker the sleeve is below and towards its hem. on: the part on which the sleeves are sewn, if it is not the shirt. lower: the colour of a second sleeve that comes out of the first one and ends at his wrist. soft_: how deep its folds are. raised: he carries something with his arms up."""
    S = m.look['skin'] if skin_ is None else skin_; S = S if lower is None else lower; k = lambda y: 1 + (lean - 1) * step(1.4, 2.4, y)
    bare = lambda y: [np.interp(y, *q) for q in (((2.2, 2.7, 3.2, 3.6, 4., 4.6, 5.2, 5.7, 6.1), v) for v in ((.56, .52, .47, .43, .41, .44, .38, .31, .25), (.56, .55, .52, .46, .42, .43, .38, .32, .26), (.60, .56, .53, .47, .43, .47, .41, .34, .31), (.58, .54, .51, .47, .48, .46, .39, .32, .30)))]
    sleeve = lambda y: [np.interp(y, *q) * (1 + (loose - 1) * step(1.5, 2.6, y)) for q in (((1., 1.68, 2.1, 2.6, 3.4, 4.1, 4.8, 5.9), v) for v in ((.18, .26, .43, .56, .58, .56, .55, .46), (.34, .62, .66, .66, .59, .55, .55, .47), (.34, .60, .65, .68, .62, .58, .57, .48), (.34, .59, .64, .66, .63, .61, .56, .47)))]
    R = [(y, sleeve(y)) for y in (1., 1.68, 2.1, 2.6, 3.3, 3.9, 4.5, 5.1) if y < hem - .25]; n = len(R)
    if rolled: R += [(hem - .30, sleeve(hem)), (hem - .27, [r + .10 for r in sleeve(hem)]), (hem, [r + .11 for r in sleeve(hem)])]; n += 2
    else: R += [(hem, sleeve(hem))]
    R += [(hem - .05, [r - .02 for r in bare(hem)])] + [(y, bare(y)) for y in (3.35, 3.9, 4.45, 5.1, 6.1) if y > hem + .25] if lower is None else [(hem - .05, [r - .02 for r in bare(hem)])] + [(y, [r + q for r in bare(y)]) for y, q in ((4.45, .03), (5.1, .05), (5.7, .11), (6.06, .15), (6.02, .04))]; z = lambda y: 11.45 + .05 * step(2.4, 1.4, y)
    net = limb([((-.05, y, z(y)), *(q * k(y) for q in r), 2.) for y, r in R], round_(8, 157.5), ((0, 0, 1), (1, 0, 0))); net, weights = sewn_on(net, on or m.body, W_RAISED if raised else W_ARM)
    def paint(c):
        edge = below_hem(c, n); on = 1 - step(edge - .002, edge + .002, c.u); skin(c, S); c.H += .03 * soft(c.y - 4.1, .22) * step(.2, .9, -c.N[..., 0]) + .03 * soft(c.y - 3., .45) * step(.1, .8, c.N[..., 0])
        col, H, rough = c.col, c.H, c.rough; c.H = np.zeros_like(H); cloth(c, colour, 5); drape(c, .035, stretch=(1, .45, 1)); folds(c, 1.0, .5, 4, .018, .16, .8, (-.5, .5), seed=8)
        if hem > 3.6: el = np.interp(4.05, c.P[:, 0, 1], c.s[:, 0]); folds(c, el, .6, 6, .05, .15, .75, (-.5, .5), (.45, 1.), 2)
        if hem > 2.6: folds(c, 1.5, .6, 4, .022, .16, .8, (-.7, .7), seed=9)
        if cuff is not None: c.lay(band(hem - .34, hem + .1, c.y, .015), cuff, .9, .02)
        if not rolled: seam(c, c.y - hem + .17, .025, .015, .08)
        c.H = c.H * soft_
        if over: over(c)
        c.col = c.col * ((1 - .28 * shade * step(.1, -.9, c.N[..., 2])) * (1 - .30 * shade * step(1.5, 3.2, c.y)))[..., None]          # darker below, and towards the hem
        c.col, c.H, c.rough = mix(col, c.col, on), H * (1 - on) + c.H * on, rough + (c.rough - rough) * on
    return m.add(name, net, weights, paint, both=True)
def hands(m, colour=None, glove=False, tag=''):
    """The hands of body.py with fewer faces; the wrist goes into the arm."""
    look = m.look; m.look = {**look, 'skin': look['skin'] if colour is None else colour}; old = len(m.parts); m.hands(glove=glove); new = m.parts[old:]; m.look = look; palm = new[0]; net = palm.net; mid = V(-.05, 0, 11.45)
    if not glove: net[:2] = mid * V(1, 0, 1) + net[:2] * V(0, 1, 0) + (net[:2] - mid) * V(.62, 0, .58); palm.bones = chain(('twist_l',), ('hand_l', Y, 5.85, 6.35), ('fist_l', Y, 6.86, 7.12), ('fist2_l', Y, 7.38, 7.62))
    thinner(palm, (1, 2, 7, 9) if not glove else (7, 9), (2, 3, 5, 9, 11, 12)); [thinner(p, (1, 4), (2, 5)) for p in new[1:]]
    for p in new: p.name += tag
    return new

# ---------------------------------------------------------------- legs and feet
def trousers(m, paint_, to=.62, wide=1., bare=None, seed=3, hidden=False, belted=False, below=7.5, under=.78, close=None):
    """Two legs. to: where they end; above the ankle the bare shin goes on below them. paint_: how their cloth is painted, the hips' too. hidden: below a robe, thin and with fewer faces. belted: nothing hangs over them, so they reach up under the belt. below: how far the shirt hangs over them, and under: how much thinner they are where it covers them. close: the shirt's colour, which they have where a long one lies over them: where a bent leg comes up against its few faces nothing is seen of that."""
    S = m.look['skin'] if bare is None else bare; W = (8.34, 7.9, 7.2, 6.3, 5.4, 4.7, 4.1, 3.3, 2.2, 1.2, .6); cut = lambda z: [np.interp(-z, [-w for w in W], v) for v in ((-.01, 0, 0, .03, .05, .06, .06, .02, -.02, -.03, 0), (.74, .93, .90, .86, .78, .72, .70, .67, .67, .69, .74), (.82, 1.02, .97, .89, .79, .67, .64, .73, .73, .74, .77), (.66, .76, .84, .80, .75, .68, .67, .68, .66, .67, .67), (.52, .66, .72, .73, .69, .65, .64, .66, .64, .65, .65))]
    R = [(z, cut(z) if belted or z < below else [cut(z)[0]] + [under * q for q in cut(z)[1:]], wide) for z in (W[1::2] if hidden else W[2 if belted else 1:]) if z > to + .35]; n = len(R) + 3 * belted; R += [(to, cut(to), wide)]
    if to > .9: shin = lambda z: [np.interp(-z, (-3.75, -3.1, -2.45, -1.8, -1.25, -.7), v) for v in ((.04, .03, .0, -.04, -.05, -.05), (.48, .48, .42, .34, .31, .34), (.60, .66, .57, .42, .37, .42), (.50, .53, .47, .36, .33, .36), (.48, .50, .45, .35, .32, .34))]; R += [(to + .05, shin(to), 1)] + [(z, shin(z), 1) for z in (2.5, 1.7, .7) if z < to - .3]
    else: R += [(to + .08, [x - .12 * (i > 0) for i, x in enumerate(cut(to))], wide)]
    k = lambda z, w: (1 + (w - 1) * step(7.8, 6.6, z)) * (1 - (.32 + .20 * band(3.4, 7., z, .4)) * hidden * step(1.2, 2., z)); net = limb([((q[0], .8, z), *(r * k(z, w) for r in q[1:]), 2.1 + 1.5 * step(6.4, 7.2, z)) for z, q, w in R], round_(9), ((1, 0, 0), (0, 1, 0))); net = crumple(net, 2, [(2.4, 5.6, .03)], 5)
    weights = W_LEG
    if belted:
        from gla_street_parts import half_of_seat
        seat_ = np.concatenate([half_of_seat(m, round_(9), ((8.51, .02), (8.22, .06)), .10), limb([((0, .8, 7.82), 1.08, 1.17, .76 * wide, .74, 3.0)], round_(9), ((1, 0, 0), (0, 1, 0)))]); names, W_ = table([(q, left_of(m.body.bones)) for q in seat_] + [(q, W_LEG) for q in net]); net = np.concatenate([seat_, net]); weights = shares(net, names, W_)
    if to < .9: net[-2:, :, 2] += .14 * np.cos(np.radians(round_(9)))
    def paint(c):
        edge = below_hem(c, n); on = 1 - step(edge - .002, edge + .002, c.u); z = -c.z; skin(c, S); c.H += .04 * soft(c.v - .5, .07); col, H, rough = c.col, c.H, c.rough; c.H = np.zeros_like(H)
        paint_(c); c.col = c.col * (1 - .16 * step(.3, 1., np.abs(c.N[..., 1])))[..., None]; close is not None and c.lay(step(below + .1, below + .35, c.z), close * .8); drape(c, .04); folds(c, -4.3, .6, 5, .038, .17, .8, (-.5, .5), (-.25, .25), seed, z); folds(c, -6.9, .7, 5, .032, .20, 1.0, (-.9, .9), None, 5, z); folds(c, -5.5, .6, 3, .035, .2, .9, (-.9, .9), None, 11, z); folds(c, -max(to, .4) - .5, .5, 4, .032, .17, .8, (-.5, .5), None, 8, z); seam(c, (c.v - .75) * c.p.lv, .03); seam(c, np.where(on > .5, c.z - to - .2, 9), .025, .015, .10)
        c.col, c.H, c.rough = mix(col, c.col, on), H * (1 - on) + c.H * on, rough + (c.rough - rough) * on
    m.leg = m.add('trouser', net, weights, paint, both=True); return m.leg
def denim(blue=rgb(84, 118, 170)):
    """The paint of jeans: paler down the front of the thighs, over the knees and the seat; pockets."""
    def paint(c):
        cloth(c, blue, 7, .12); turn = (c.v - .5) * 360; worn = .55 * soft(turn, 42) * (soft(c.z - 6.0, 1.1) + .8 * soft(c.z - 4.3, .5)) + .35 * soft(np.abs(turn) - 180, 40) * soft(c.z - 7.3, .7) + .25 * soft(turn, 50) * soft(c.z - 2.6, 1.); c.col = mix(c.col, blue * .55 + V(.35, .36, .38), np.clip(worn, 0, 1)); y = np.abs(c.y)
        if c.p.name == 'trunk': q = np.maximum(np.abs(y - .80) - .36, np.abs(c.z - 7.85) - .38) + 9 * (c.x > 0); seam(c, q, .025, .025, .14); seam(c, np.where(c.x > 0, c.z - 8.05 - .5 * (y - 1.0), 9) + 9 * (y < .7), .025, .02, .14); seam(c, np.where(c.x < 0, c.y, 9), .03, .02, .12)
    return paint
def plain_cloth(colour, k=.12): return lambda c: cloth(c, colour, 7, k)
FOOT = [(-.90, 0, .20), (-.84, .30, .72), (-.58, .44, 1.00), (-.10, .48, 1.06), (.44, .52, .88), (1.0, .60, .66), (1.48, .58, .54), (1.84, .40, .42), (1.98, 0, .18)]
def shoes(m, colour=rgb(78, 54, 40), sole=rgb(50, 42, 36), laced=True, size=1.):
    """Low shoes of everyday."""
    R = [[(x, 0, h)] * 8 if not w else [(x, y * size, z) for y, z in ((-w * 1.02, .0), (-w * 1.05, .22), (-w * .92, h * .70), (-w * .42, h), (w * .42, h), (w * .92, h * .70), (w * 1.05, .22), (w * 1.02, .0))] for x, w, h in FOOT]
    def paint(c):
        c.lay(c.all, colour, .75); c.col = c.col * (.94 + .1 * cloud(c.P, 1.5, 3, 2))[..., None]; x, w = c.a - .2, c.y - .78 - np.maximum(c.a - .2, 0) * .087; k = c.p.kv; c.lay(1 - step(k[1] - .004, k[1] + .008, c.v) * (1 - step(k[6] - .008, k[6] + .004, c.v)), sole, .9); top = c.z > .28; seam(c, np.where(top, x - 1.22 + w * w * .8, 9), .03, .025, .14)
        if laced: c.lay(band(.05, .85, x) * band(-.17, .17, w) * top, colour * .78, .8, -.02); [c.lay(band(q - .045, q + .045, x, .015) * band(-.22, .22, w) * top, mix(colour, V(.9, .86, .78), .55), .9, .03) for q in (.20, .42, .64)]
    m.add('shoe', np.array(R, float) @ about('z', 5).T + V(.2, .78, 0), W_FOOT, paint, both=True, flat=1.6, point=False, fine=.9)
def sandals(m, strap=rgb(50, 36, 30), sole=rgb(64, 46, 34), colour=None, crossed=True):
    """Bare feet on a thick sole with two straps."""
    S = m.look['skin'] if colour is None else colour; R = [[(x - (.30 * max(y, 0) if x > 1.2 else 0), y, z) for y, z in ((-w, 0), (-w * 1.03, .17), (-w * .88, .17 + (h - .17) * .62), (-w * .38, h), (w * .38, h), (w * .88, .17 + (h - .17) * .55), (w * 1.03, .17), (w, 0))] if w else [(x, 0, h)] * 8 for x, w, h in ((-.84, 0, .20), (-.78, .30, .66), (-.54, .42, .96), (-.12, .45, 1.14), (.40, .47, .90), (.95, .56, .60), (1.40, .58, .46), (1.72, .46, .38), (1.84, 0, .18))]
    def paint(c):
        skin(c, S, 1.08); x = c.x - .18; w = c.y - .78 - np.maximum(x, 0) * .087; up = c.LN[..., 2]; top = step(.1, .5, up); tip = 1.82 - .42 * np.clip(w, 0, 1)
        for q in (-.22, .02, .22, .39): d = soft(w - q, .026) * step(tip - .55, tip - .42, x) * top; c.H -= .05 * d; c.col = c.col * (1 - .30 * d)[..., None]
        for q, r in ((-.40, .09), (-.10, .065), (.12, .055), (.31, .05), (.47, .045)): c.lay(.55 * (1 - step(.75, 1.1, np.hypot((w - q) / r, (x - tip + .17) / .08))) * top, S * V(1.16, 1.14, 1.16), .5)
        k = c.p.kv; c.lay(1 - step(k[1] - .002, k[1] + .010, c.v) * (1 - step(k[6] - .010, k[6] + .002, c.v)), sole, .9, .02)
        bands = np.maximum(band(.58, .94, x + .12 * np.abs(w), .015), band(-.36, -.08, x + .55 * (c.z - .8), .015)) if crossed else np.maximum(band(-.05, .05, np.abs(w + .16) - .55 * np.clip(1.25 - x, 0, .8), .02) * band(.35, 1.3, x, .03), 0)
        c.lay(bands * (c.z > .18), strap, .85, .06)
    m.add('foot', np.array(R, float) @ about('z', 5).T + V(.18, .78, 0), W_FOOT, paint, both=True, flat=1.4, point=False, fine=.95)

# ---------------------------------------------------------------- the head
FACE = sides(10, 24, 42, 62, 90, 130)
def somebody(m, name='head', skin_=None, hair=None, jaw=1., cheek=1., nose=1., long=1., full=1., brows=1., lips=1., mood=.1, age=0., shaven=.25, beard=0., moustache=0., ears=True, crop=None, grey=None, covered=False, apart=1., under=False):
    """A face of his own. jaw, cheek, nose, long, full, brows, lips, apart: each more or less than usual, near 1 (apart: his eyes). age: 0 young, 1 old. shaven: the shade that his beard leaves; beard, moustache: 0 to 1, in the colour of his hair or `grey`.
    crop: hair cut close, painted on; how high it begins over the brow. covered: something lies over his head, which is open above. under: a hat or cap sits on it: his hair comes out below the rim, over the brow and before the ears."""
    L = m.look; S = L['skin'] if skin_ is None else skin_; HAIR = L['hair'] if hair is None else hair; BEARD = HAIR if grey is None else grey; J = jaw
    #      z     front, half width, back    in the middle, beside it, at the eye, its outer end, the cheek
    R = [(12.28, .06, .34, .48, 0, 0, 0, 0, 0), (12.40, .36, .39 * J, .62, .03, .02, 0, 0, 0), (12.56, .52, .52 * J, .74, .04, .03, 0, -.02, 0), (12.74, .54, .61 * J, .82, 0, 0, 0, -.01, .0), (12.90, .55, .645, .85, .045 * lips, .03 * lips, 0, 0, .02 * cheek), (13.05, .55, .68, .87, .165 * nose, .055 * nose, .01, .03 * cheek, .035 * cheek), (13.17, .55, .70, .88, .125 * nose, .03, 0, .035 * cheek, .03 * cheek),
         (13.335, .55, .71, .88, .045, -.02, -.055, -.02, .01), (13.49, .575, .715, .88, .012 * brows, .015 * brows, .015 * brows, .01, 0), (13.84, .55, .70, .87, 0, 0, 0, 0, 0)] + ([] if covered else [(14.12, .41, .60, .76, 0, 0, 0, 0, 0), (14.30, .22, .36, .48, 0, 0, 0, 0, 0), (14.37, 0, 0, 0, 0, 0, 0, 0, 0)]); N = []; tall = lambda z: 13.335 + (z - 13.335) * (1 + (long - 1) * 1.)
    for z, f, w, b, *d in R:
        P = ring((-.02, 0, tall(z) if z < 13.4 else z), f, b, w * full, w * full, 2.2, FACE)
        for j, a in enumerate(FACE): P[j, 0] += np.interp(abs(a), [0, 10, 24, 42, 62, 90], [*d, 0]) if abs(a) < 90 else 0
        if f: P[(np.abs(np.array(FACE)) == 10), 1] *= 1.10 if 12.95 < z < 13.1 else .95
        N.append(P)
    def paint(c):
        y, x = np.abs(c.y), c.x; z = np.where(c.z < 13.335, 13.335 + (c.z - 13.335) / long, c.z); c.open = .42; c.lay(c.all, S * .97, .7); f = step(.05, .35, x); ey, ez = .275 * apart, 13.345; n = cloud(c.P * V(1, 1, .6), 2.4, 3, 2)
        c.col = mix(c.col, S * V(1.04, .87, .80), .40 * np.exp(-((z - 13.05) / .15) ** 2 - ((y - .40) / .18) ** 2) * f); c.col = mix(c.col, S * V(1.02, .86, .78), .35 * np.exp(-((z - 13.03) / .07) ** 2 - (y / .12) ** 2) * f)
        # the shade of a shaven beard, or the beard itself
        zone = step(13.04, 12.86, z + .10 * step(.25, .55, y) * -1) * step(-.30, .10, x) * (1 - .75 * np.exp(-((y - .46) / .16) ** 2) * step(12.82, 12.95, z)); lip_ = np.exp(-((z - 12.80) / .055) ** 2 - (y / .19) ** 4) * f; c.col = c.col * (1 - .55 * shaven * zone * (1 - .8 * lip_))[..., None] * mix(np.ones(3), V(.96, 1., 1.05), shaven * zone)
        if beard: edge = 12.86 + .40 * step(.45, -.05, x) + .02 * np.sin(y * 26); hair_ = (1 - step(-.05, .06, z - edge)) * step(-.45, -.25, x) * (1 - lip_); hair_ = np.maximum(hair_ * np.minimum(1, beard * 1.3), 0); c.lay(hair_ * .92, BEARD * (.80 + .45 * n)[..., None], .9); c.H += (.05 * beard + .05 * (n - .5)) * hair_
        # mouth
        m_ = 12.835 + (mood * .10) * (y / .2) ** 2; c.lay(.45 * f * np.exp(-((z - m_ + .032) / .040) ** 2) * step(.20, .15, y) * lips, S * V(.84, .58, .54)); c.lay(.30 * f * np.exp(-((z - m_ - .03) / .028) ** 2) * step(.20, .14, y) * lips, S * V(.84, .60, .56)); c.col = c.col * (1 - .58 * f * np.exp(-((z - m_) / .013) ** 2) * step(.235, .18, y))[..., None]; c.H -= .012 * np.exp(-((z - m_) / .02) ** 2) * step(.23, .17, y) * f; c.col = c.col * (1 - .14 * np.exp(-((z - 12.72) / .035) ** 2 - (y / .15) ** 2) * f)[..., None]
        if moustache: d = (z - 12.915 + y * .14) / (.055 + .020 * moustache); on = np.exp(-d ** 4) * (1 - step(.20 + .06 * moustache, .27 + .08 * moustache, y)) * f * moustache; c.lay(on * .95, BEARD * (.85 + .35 * n)[..., None], .9); c.H += .05 * on
        # nose
        c.col = c.col * (1 - .50 * (np.exp(-((z - 12.995) / .016) ** 2 - ((y - .065) / .024) ** 2) * f))[..., None]; c.col = c.col * (1 - .11 * np.exp(-((y - .145 + (z - 13.06) * .2) / .038) ** 2) * band(13.02, 13.40, z, .05) * f)[..., None]; c.col = c.col * (1 - .16 * np.exp(-((z - 12.975) / .03) ** 2 - (y / .15) ** 4) * f)[..., None]
        # eyes: an almond, the line of the lid above it, a fold over that
        q = (y - ey) / .150; lid = np.sqrt(np.clip(1 - q ** 2, 0, 1)); hi = ez + .008 * q + (.052 - .010 * age) * lid * (1 - .12 * q); lo = ez + .008 * q - .042 * lid; on = f * step(1.0, .93, np.abs(q)) * step(-.007, .007, hi - z) * step(-.007, .007, z - lo); r = np.hypot(y - ey + .004, z - ez - .006)
        c.lay(on, rgb(222, 216, 206), .4); c.lay(on * (1 - step(.050, .062, r)), L.get('eye', rgb(74, 52, 38)), .3); c.lay(on * (1 - step(.022, .032, r)), rgb(26, 22, 20), .3); c.glow += (on * (1 - step(.008, .018, np.hypot(c.y - ey * np.sign(c.y) - .018, z - ez - .028))) * .5)[..., None]
        c.col = c.col * (1 - .24 * f * np.exp(-((z - hi - .035) / .035) ** 2) * step(1.15, .8, np.abs(q)))[..., None]; c.lay(.85 * f * band(-.010, .016, z - hi, .008) * step(1.12, .96, np.abs(q)), S * .28); c.col = c.col * (1 - (.20 + .12 * age) * f * np.exp(-((z - lo + .010) / .018) ** 2) * step(1.05, .8, np.abs(q)))[..., None]
        b = z - 13.485 - .028 * (1 - ((y - .30) / .18) ** 2) - (.28 - y) * mood * .12; c.lay(.88 * f * band(-.020 * brows, .026 * brows, b, .014) * band(.115, .47, y, .03), BEARD if grey is not None else HAIR, rise=.015)
        if age:          # from the nose to the mouth, over the brow, beside the eye, below it
            for d, near in ((y - .26 - (13.02 - z) * .42, np.exp(-((z - 12.94) / .09) ** 4)), (z - 13.64 - .02 * np.cos(y * 9), np.exp(-(y / .36) ** 4)), (z - 13.74 - .02 * np.cos(y * 7 + 1), np.exp(-(y / .30) ** 4)), (z - 13.30 - (y - .44) * .5, np.exp(-((y - .49) / .06) ** 4)), (z - 13.22 + .05 * np.cos((y - .28) * 9), np.exp(-((y - .28) / .14) ** 4))): q = np.exp(-(d / .022) ** 2) * near * f * age; c.col = c.col * (1 - .24 * q)[..., None]; c.H -= .012 * q
        line = (crop if crop is not None else 13.90) + .03 * np.sin(y * 11) + (-.46 * step(.44, .66, y) * step(.52, .30, x) if under else .10 * step(.30, .58, y)); hair_ = np.maximum(step(-.02, .05, z - line + .55 * step(.22, -.10, x) * (x < .22)), step(-.24, -.36, x) * step(-.04, .06, z - 12.72 - .5 * np.maximum(x + .62, 0))); c.lay(hair_ * .95, HAIR * (.86 + .28 * n)[..., None], .85)
    m.add(name, np.array(N), HEAD, paint, fine=1.75)
    if ears:
        old = m.look; m.look = {**old, 'skin': S}; m.ears(name + '-ear'); m.look = old; p = m.parts[-1]; p.net[..., 1] = .69 * full + (p.net[..., 1] - .74) * .85; p.net[..., 2] += -.02
LOCKS = sides(22, 48, 72, 92, 114, 142)
def strands(c, colour, tint=None, seed=4, gloss=.05, roots=.0, parting=None, along=1.):
    """The paint of hair: locks that run from the crown to their ends, some lighter, some darker; roots: how much darker it is on top; parting: at which y a soft line runs back from the brow."""
    t = c.v * 2 * np.pi; near = step(.995, .90, c.u) if c.p.loop else 1.; way = lambda k, l: np.stack([np.cos(t) * k, np.sin(t) * k, c.s * l * along], -1); n = .55 * noise(way(4.2, .45), 1., seed) + .45 * noise(way(10.5, .6), 1., seed + 5); n = .5 + (n - .5) * near
    c.lay(c.all, colour, .85); tint is not None and c.lay(.75 * near * step(.50, .66, noise(way(6., .35), 1., seed + 3)), tint); c.col = c.col * (.70 + .60 * n)[..., None] * (1 - roots * step(13.9, 14.5, c.z))[..., None]; c.H += .11 * (n - .5)
    c.glow += (gloss * np.exp(-((c.z - 14.02 - .22 * n) / .17) ** 2) * (.4 + 1.2 * n))[..., None] * mix(V(1, 1, 1), colour / max(colour.max(), .01), .5)
    if parting is not None: x, y, z = on_faces(c); d = np.abs(y - parting - .05 * np.sin(x * 4)); on = step(-.55, -.25, x) * (z > 13.9); c.col = c.col * (1 - .30 * np.exp(-(d / .05) ** 2) * on)[..., None]; c.H -= .03 * np.exp(-(d / .06) ** 2) * on
def hair(m, name='hair', colour=None, rim=(13.92, 13.94, 13.90, 13.56, 13.34, 13.10, 12.98, 12.94), thick=1., parting=None, high=0., sweep=0., seed=4, tint=None, gloss=.05):
    """Hair over the whole head, cut short: thinner towards its edge, above the ears and at the nape. rim: where it ends, from the middle of the brow round to the nape. thick: .4 is cut close. parting: at which y. high: how far it stands up over the brow. sweep: how much lower it falls over the brow on his right than on his left. tint: a second colour in locks. gloss: how much the light lies on it."""
    C = m.look['hair'] if colour is None else colour; a = np.array(LOCKS); ca, sa = np.cos(np.radians(a)), np.sin(np.radians(a)); r = np.interp(np.abs(a), [0, 22, 48, 72, 92, 114, 142, 180], rim) + sweep * sa * (np.abs(a) < 60); R = []; top = 14.50 + .5 * high; mid = V(-.06, 0, 13.45); back_ = step(70, 120, np.abs(a))
    for t, o in ((-.02, -.10), (0., .03), (.16, .075), (.38, .12), (.62, .12), (.82, .10), (.94, .05), (1., 0)):
        z = r + (top - r) * t; o = .05 + (o - .05) * thick if o > .05 else o; o = o - .045 * back_ * (0 <= t < .3) * (o > .03); up = np.clip((z - mid[2]) / (top - mid[2]), 0, 1); k = np.sqrt(np.maximum(1 - up ** 2.4, 0)) if t < 1 else 0 * a; x = np.where(ca > 0, .59 + o, .89 + o); P = np.stack([mid[0] + ca * x * k, sa * (.765 + o) * k, z], 1)
        if t < .3: P[:, 0] += .10 * step(13.3, 12.9, z) * (ca < 0)          # the nape goes in below the back of the head
        if high: P[:, 2] += high * .35 * (t > .3) * (t < 1) * np.clip(ca, 0, 1) ** 2 * k
        if parting is not None: P[:, 2] += .07 * (t > .5) * (t < 1) * np.exp(-((P[:, 1] - parting + .34) / .30) ** 2)
        R.append(P)
    def paint(c): strands(c, C, tint, seed, gloss, parting=parting); c.col = c.col * (1 - .25 * step(.30, .0, c.s - c.p.lu * c.row(1)) * step(.2, -.4, c.x))[..., None]
    return m.add(name, np.array(R), HEAD, paint, fine=1.25, point=False)          # with one corner at the crown the locks would be wrung there
def long_hair(m, name='mane', colour=None, low=11.5, brow=13.95, tint=None, parting=.22, seed=7, roots=.30):
    """Long hair in one piece: from the crown over the whole head, at the brow it ends, beside his face and behind it falls on, down to `low`, in locks of unlike length. Its ends go with neck and shoulders."""
    C = m.look['hair'] if colour is None else colour; a = np.array(sides(24, 46, 64, 84, 106, 130, 156)); w = np.abs(a); ca, sa = np.cos(np.radians(a)), np.sin(np.radians(a)); g = np.random.default_rng(seed); falls = step(44, 66, w); R = []; g_ = g.uniform(-.20, .20, len(a)); g_[0] *= .5
    edge = np.interp(w, [0, 24, 46, 64, 84], [brow, brow - .03, brow - .20, 13.66, 13.60]) + .10 * np.exp(-((sa * .75 - parting) / .16) ** 2) * (w < 50) + .4 * g_ * (w < 50); end = np.where(falls > .5, low + .45 * step(110, 60, w) + g_, edge); end = np.where(w == 46, edge - .05, end)
    for t, o in ((1., 0), (.93, .05), (.78, .10), (.56, .125), (.30, .12), (.0, .07)):          # over the head
        z = edge + (14.50 - edge) * t; up = np.clip((z - 13.45) / 1.05, 0, 1); k = np.sqrt(np.maximum(1 - up ** 2.4, 0)) if t < 1 else 0 * a; o = o + .05 * falls * (t < .5); P = np.stack([-.06 + ca * np.where(ca > 0, .59 + o, .89 + o) * k, sa * (.765 + o) * k, z], 1); P[:, 2] += .05 * (.5 < t < 1) * np.exp(-((P[:, 1] - parting + .34) / .30) ** 2); R.append(P)
    for u, o in ((.30, .09), (.62, .10), (.96, .05), (1., -.06)):          # and down
        z = edge + (end - edge) * u; k = 1 - .07 * np.sin(np.pi * min(u * 1.2, 1)); wide = .82 + .05 * u; P = np.stack([-.08 + ca * np.where(ca > 0, .60, .93 + .07 * u) * k + o * ca, sa * wide * k + o * sa, z], 1); tuck = np.stack([-.06 + ca * .60, sa * .76, edge - .05 * u], 1); R.append(np.where((falls > .5)[:, None], P, tuck))
    def paint(c): strands(c, C, tint, seed, .04, roots, parting, .8); c.col = c.col * (1 - .22 * step(12.6, 11.4, c.z) * step(.3, -.3, c.x))[..., None]
    return m.add(name, np.array(R[::-1]), chain(('chest',), ('neck', Z, 11.2, 12.2), ('head', Z, 12.0, 12.9)), paint, fine=1.3, point=False, inside=(-.1, 0, 12.9))
# ---------------------------------------------------------------- on his head
STRAW = rgb(224, 192, 112)
def straw_hat(m, r=1.95, low=13.62, high=15.16, colour=STRAW, strap=rgb(58, 46, 40), back=7.):
    """A wide pointed hat of straw, sewn in rings, and the string that holds it below his chin. back: how far he has pushed it back, so that one sees his eyes."""
    a = round_(14); R = [ring((-.06, 0, z), q, q, q, q, 2., a) for z, q in ((14.05, .70), (low + .02, r - .05), (low - .02, r), (low + .06, r + .01), (low + (high - low) * .40, r * .64), (low + (high - low) * .74, r * .31), (high - .06, .11), (high, 0))]
    def straw(c):
        c.lay(c.all, colour, .9); out = c.u > c.row(3); d = np.hypot(c.x + .06, c.y); t = c.v * 2 * np.pi; k = d / .235; c.col = c.col * (1 - .11 * step(.25, .5, np.abs(k % 1 - .5)) - .07 * (np.floor(k) % 2) + .08 * noise(np.stack([np.cos(t) * 9, np.sin(t) * 9, d * 1.2], -1), 1., 3))[..., None]; c.H += .018 * np.cos(k * 2 * np.pi)
        under = 1 - step(c.row(2) - .004, c.row(2) + .004, c.u); c.lay(under * .75, colour * V(.52, .46, .38)); c.lay(out * band(r - .13, r + .2, d, .015), colour * V(.80, .74, .62), rise=.02)
    m.add('hat', (np.array(R) - V(-.06, 0, 13.9)) @ about('y', -back).T + V(-.06, 0, 13.9), HEAD, straw, fine=1.1, inside=(-.06, 0, 13.9))
    m.add('hat-string', np.array([[np.array(p) + o * V(.05, 0, .03) for o in (-1, 1)] for p in ((.0, .80, 13.66), (.12, .73, 13.0), (.34, .50, 12.52), (.44, .0, 12.33), (.34, -.50, 12.52), (.12, -.73, 13.0), (.0, -.80, 13.66))]), HEAD, plain(strap), loop=False, fine=.5, inside=(0, 0, 12.9))
def nape_hair(m, colour=None, low=12.0):
    """Longer hair that comes out below the hat behind."""
    C = m.look['hair'] if colour is None else colour; R = [[(x - .16 * k * k * -1, k * w, z + .12 * k * k) for k in (-1, -.5, 0, .5, 1)] for x, w, z in ((-.90, .74, 13.5), (-.95, .72, 12.9), (-.99, .60, 12.4), (-1.0, .40, low))]
    m.add('nape', np.array(R), chain(('chest',), ('neck', Z, 11.3, 12.0), ('head', Z, 12.0, 12.9)), lambda c: (c.lay(c.all, C, .8), c.__setattr__('col', c.col * (.8 + .5 * noise(c.P * V(1, 5, .5), 1., 3))[..., None]), c.__setattr__('H', .05 * np.sin(c.t * 14 + c.s))), loop=False, fine=.8, inside=(0, 0, 12.6))
def round_cap(m, colour, trim, high=14.66, name='cap'):
    """A round cap with upright sides and a flat top, a band of another colour round its foot."""
    R = []
    for z, k in ((13.66, .93), (13.62, 1.), (13.66, 1.04), (high - .34, 1.05), (high - .07, 1.0), (high, .80), (high + .02, 0)): P = ring((-.10, 0, 0), .76 * k, .88 * k, .82 * k, .82 * k, 2.1, sides(26, 52, 78, 104, 130, 156)); P[:, 2] = z + (.10 * np.cos(np.radians(sides(26, 52, 78, 104, 130, 156))) * (z < 14)) + .05 * np.cos(np.radians(sides(26, 52, 78, 104, 130, 156))) * (z > 14) * k; R.append(P)
    def paint(c): cloth(c, colour, 9, .14); d = c.s - c.p.lu * c.row(2); c.lay(band(.0, .24, d, .012), trim, .9, .02); c.H += .005 * np.cos(c.t * 42) * (c.u < c.row(4)); seam(c, c.s - c.p.lu * c.row(4), .035, .03, .14); seam(c, np.where(c.u < c.row(4), d - .40, 9), .02, .015, .10)
    m.add(name, np.array(R), HEAD, paint, fine=1.25)
def wound_cloth(m, colour, shade, name='wrap'):
    """A soft cloth laid round the head in two or three turns, its end on his nape."""
    a = np.array(sides(26, 52, 78, 104, 130, 156)); t = np.radians(a); cs, sn = np.cos(t), np.sin(t); R = []
    for z, f, b, w, back in ((13.62, .56, .84, .74, .30), (13.56, .70, .96, .86, .34), (13.74, .80, 1.06, .95, .26), (13.98, .80, 1.08, .97, .14), (14.22, .74, 1.02, .90, .02), (14.40, .54, .80, .70, 0), (14.53, .27, .43, .37, 0), (14.60, 0, 0, 0, 0)):
        P = ring((-.08, 0, z), f, b, w, w, 2.05, a); P[:, 2] += .10 * np.clip(cs, 0, 1) - back * np.clip(-cs, 0, 1) + .05 * np.sin(t * 2 + .6) * (z < 14.3); R.append(P)
    def soft_(c): cloth(c, colour, 5, .12); c.col = mix(c.col, shade, .30 * cloud(c.P, 1.2, 8, 2))
    def paint(c):
        soft_(c); w = c.v * 2 * np.pi
        for k in range(4): d = c.z - (13.62 + .20 * k + .15 * np.cos(w + k * 2.2) + .05 * np.cos(2 * w + k)); on = step(14.46, 14.28, c.z); c.H += .035 * on * (soft(d - .09, .11) - .5 * soft(d + .01, .07)); c.col = c.col * (1 - .10 * on * soft(d + .01, .07))[..., None]
    m.add(name, np.array(R), HEAD, paint, fine=1.15, point=False); R = []
    for x, w, z, b, f in ((-.86, .40, 13.62, .22, .0), (-1.06, .50, 13.15, .22, .05), (-1.10, .52, 12.55, .18, .07), (-1.22, .55, 11.95, .08, .07), (-1.36, .56, 11.35, .05, .06), (-1.42, .50, 10.85, .03, .05)): R.append([(x + b * (k / 3) ** 2 - f * (i % 2), k / 3 * w - .05, z - (.26 * k / 3 + .05 * (i % 2)) * (z < 11)) for i, k in enumerate((-3, -2, -1, 0, 1, 2, 3))])          # its end: folded lengthwise, cut aslant, it lies on neck and back
    def end(c): soft_(c); q = np.cos(c.v * 6 * np.pi); c.H += .03 * q; c.col = c.col * (1 + .07 * q)[..., None]; d = c.p.lu - c.s; c.col = c.col * (1 - .22 * step(.10, .0, np.abs(d - .22)) - .10 * step(.16, .0, d) * (np.sin(c.t * 60) > 0))[..., None]
    m.add(name + '-end', np.array(R), chain(('chest',), ('neck', Z, 11.6, 12.3), ('head', Z, 12.5, 13.2)), end, loop=False, inside=(0, 0, 12.5))

# ---------------------------------------------------------------- what they wear besides
def bib(blue, shirt_, brass=rgb(206, 178, 104)):
    """The upper half of overalls, painted over the shirt: a bib with a pocket before him, high at the back, two straps over the shoulders."""
    paint_ = denim(blue)
    def over(c):
        x, y, z = on_faces(c); y = np.abs(y); front = x > 0; top = np.where(front, 10.72, 10.05 - .5 * y); side = np.where(front, .92 + .9 * step(9.9, 9.05, z), 9); d = np.maximum(z - top, y - side); d = np.minimum(d, np.where(z > 9.3, np.abs(y - (lambda a, b, t: a + (b - a) * t)(.30 + .28 * np.clip(z - 10.0, 0, 2), .68 + .10 * (z - 10.7), step(-.6, .6, x))) - .17, 9)); on = 1 - step(-.015, .015, d)
        keep = c.col, c.H, c.rough; c.H = np.zeros_like(c.H); paint_(c); drape(c, .03, .9); seam(c, d + .10, .022, .02, .12); q = np.maximum(y - .48, np.abs(z - 10.18) - .34) + 9 * ~front; seam(c, q, .022, .03, .16); c.lay(front * (1 - step(.075, .10, np.hypot(y - .68, z - 10.55))), brass, .5, .04)
        c.col, c.H, c.rough = mix(keep[0], c.col, on), keep[1] * (1 - on) + (c.H + .05) * on, keep[2]
    return over
def buttons(colour=rgb(150, 138, 118)):
    """The front of a plain shirt: an edge and five buttons."""
    def over(c): front = (c.x > 0) * (c.u > c.row(4)); seam(c, np.where(front > 0, c.y + .14, 9), .025, .025, .12); [c.lay(front * (1 - step(.045, .07, np.hypot(c.y, c.z - z))), colour, .7, .03) for z in (8.1, 8.9, 9.7, 10.5)]
    return over
def zipped(knit):
    """The front of a short jacket: a zip, two pockets, a knitted band at its foot."""
    def over(c): front = c.x > 0; d = c.s - c.p.lu * c.row(5); on = (c.u > c.row(5)); c.lay(np.where(front, 1, 0) * band(-.045, .045, c.y, .012) * on, rgb(92, 90, 92), .5, .02); seam(c, np.where(front, np.abs(c.y) - .15, 9), .025, .03, .12); y = np.abs(c.y); q = np.maximum(np.abs(y - .88 + (c.z - 8.9) * .18) - .06, np.abs(c.z - 8.9) - .40) + 9 * ~front; c.lay(1 - step(-.01, .03, q), rgb(120, 118, 118), rise=-.03); foot = on * (1 - step(.34, .38, d)); c.lay(foot, knit, .95, .0); c.H += foot * .02 * np.sin(c.t * 40)
    return over
def neckcloth(m, colour, name='neckcloth'):
    """A cloth knotted round the neck: its corner hangs on the breast, one end lies over his left shoulder."""
    from gla_street_parts import lay_on
    a = np.array(round_(12)); cs = np.cos(np.radians(a)); tip = np.clip(cs, 0, 1) ** 3; R = [ring((-.07, 0, 0), q + .36 * k * tip, q, q * 1.02, q * 1.02, 2., a) + V(0, 0, 1) * (z - 1.05 * k * tip)[:, None] for z, q, k in ((12.44, .52, 0), (12.50, .64, 0), (12.26, .84, .35), (11.98, .96, .92), (11.90, .80, .95))]
    def paint(c): cloth(c, colour, 6, .16); folds(c, c.p.lu * .5, .6, 7, .05, .11, 1.1, (-.5, .5), seed=12)
    m.add(name, np.array(R), W_NECK, paint, fine=1.05); k = V(-.98, .46, 12.02)          # a knot, and out of it two ends, one shorter than the other, each with a corner that hangs down
    for n, points, wide in (('-end', [k, (-1.28, .52, 11.5), (-1.55, .60, 10.95), (-1.65, .74, 10.45), (-1.65, .86, 10.15)], (.20, .50, .66, .56, .06)), ('-end2', [k, (-1.2, .86, 11.62), (-1.35, 1.14, 11.2), (-1.4, 1.28, 10.98)], (.20, .46, .50, .06))):
        lay_on(m, name + n, [m.body], points, wide, lambda c: (cloth(c, colour, 6, .16), c.__setattr__('H', .05 * np.sin(c.v * 9 + .8 * c.s)), c.__setattr__('col', c.col * (1 - .25 * step(.5, 0., c.s))[..., None])), (.16, .12, .08, .09, .05)[:len(points)], bones=W_SHIRT, aim=True)
    m.add(name + '-knot', pipe([k + V(.10, -.20, .10), k + V(-.06, -.02, .04), k + V(-.02, .20, -.06)], [(.15, .13), (.23, .19), (.15, .13)], 6, close=(True, True)), W_SHIRT, lambda c: cloth(c, colour * .92, 6, .2), fine=.8)
def robe(m, coat, cape, tunic, belt, red, to=1.25):
    """A long tunic with a belt, and over it an open coat to his feet with a short cape over the shoulders. The trousers have to be there. Both go over his legs as cloth does: hung() in women_parts.py."""
    from women_parts import gown, girdle, goes_with, mantle
    def neck_(c): v = vee(c, 11.05); q = step(-.025, .025, v); c.H = c.H * (1 - q); c.lay(q, red * (.8 + .2 * cloud(c.P, 2., 3, 2))[..., None], .85); c.col = c.col * (1 - .25 * soft(v, .05))[..., None]
    shirt(m, tunic, plain_cloth(tunic), belt=tunic, over=neck_); shade = lambda C: [C, C * 1.22, C * .74]
    def skirt(c): c.col = mix(c.col, tunic * .55, .8 * step(to + 1.25, to + 1.15, c.z)); c.H += .03 * step(to + 1.15, to + 1.25, c.z)
    gown(m, to + .12, shade(tunic), flare=1.22, deep=1.10, valley=.12, room=.22, n=9, pleats=6, dusk=.18, over=skirt, cut=1.4)
    net, _, S, names, a = m.gown; S = by_thighs(net, S, names); w = goes_with(net, S, names); m.part('gown').bones = w; m.gown = net, w, S, names, a
    girdle(m, belt, buckle=rgb(176, 168, 148))
    coat_ = mantle(m, to, shade(coat), gap=(33, 33), dusk=.15, out=.10); old = coat_.paint; names, W = table([(r, coat_.bones) for r in coat_.net])
    for _ in range(8):
        for k in (slice(0, 3), slice(-3, None)): W[5:-1, k] = (W[4:-2, k] + 2 * W[5:-1, k] + W[6:, k]) / 4          # no corner of its front edges goes its own way
    coat_.bones = shares(coat_.net, names, W)
    def paint(c):
        old(c); a = (c.v - .5) * 2 * np.pi * .82; stripe = step(.15, .75, np.sin(a * 9 + .9 + .25 * np.sin(c.z * .9))); c.col = mix(c.col, cape * .82, .62 * stripe * step(2.2, 1.6, np.abs(a)))
        e = c.z - 10.15 - .30 * np.cos(a * 2) - .07 * np.sin(a * 11); on = step(-.02, .02, e); H = c.H.copy(); c.lay(on, cape, .95); c.H = H * (1 - .5 * on) + .09 * on; c.col = c.col * (1 - .34 * soft(e + .10, .12) * (1 - on) - .10 * soft(e - .10, .05))[..., None]; folds(c, c.p.lu * .10, .5, 6, .03, .14, .7, (-.6, .6), seed=4)
    coat_.paint = paint; return coat_

# ---------------------------------------------------------------- what they carry
WOOD = rgb(112, 72, 44)
def bark(c, colour=WOOD): c.lay(c.all, colour, .8); c.col = c.col * (.86 + .26 * noise(c.L * V(.9, 9, 9) if np.ptp(c.L[..., 0]) > np.ptp(c.L[..., 1]) else c.L * V(9, .9, 9), 1., 3))[..., None]
END, WIDE, TOP, BOTTOM = 7.28, 1.72, 1.65, -1.75          # where the ropes hang on the pole; half the width of a bucket, the height of its rim and of its foot from its middle: as in moves_people.py
def dark_hole(c, edge, full=None, level=0.):
    """The mouth of an empty thing that lies on its side: dark. full: the colour of what is still in it, up to the height `level`."""
    c.lay(c.all, edge * .22, .95); c.open = .9
    if full is not None: n = noise(c.L, 3.6, 4); c.lay(step(-.05, .05, level - c.c + .10 * np.sin(c.b * 4)), full * (.62 + .4 * n)[..., None], .95)
def mouth(m, name, bone, high, back, tip, rx, rz, paint, cols=10):
    """A disc that stands in the mouth of a thing that lies, and hides what was in it. high: of its middle over the ground; back: how far inside the rim; tip: how many degrees the thing leans up."""
    a = np.radians(np.arange(cols) * 360 / cols); R = about('y', -tip); disc = lambda x, k: np.stack([0 * a + x, k * rx * np.cos(a), k * rz * np.sin(a)], 1) @ R.T + V(back, 0, high); m.add(name, np.array([disc(-.06, 0), disc(-.05, .97), disc(0, 1), disc(.01, 0)]), solid(bone), paint, space=bone, fine=.5, inside=V(back - .03, 0, high))
def yoke(m, r=WIDE, thick=.19, staves=rgb(168, 130, 82)):
    """A pole for both shoulders and a bucket of water on a rope at each end (`yoke` in moves_people.py): the pole on `weapon`, the buckets on `pack` and `bag`. What runs out of them lies on `other` and `load`, and is there only when one has tipped over."""
    half = END + .22; y = np.array([-half, -half * .6, -1.4, 1.4, half * .6, half]); dark = rgb(70, 56, 44); a = round_(10)
    m.add('pole', pipe([(0, q, -.32 * (q / half) ** 2) for q in y], [(thick * k, thick * .85 * k) for k in (.8, .95, 1.1, 1.1, .95, .8)], 6, close=(True, True)), solid('weapon'), bark, space='weapon', flat=1.5, fine=.7)
    def wood(c):
        c.lay(c.all, staves, .8); t = c.v * 11; c.col = c.col * (.90 + .16 * noise(np.stack([np.cos(c.v * 2 * np.pi) * 9, np.sin(c.v * 2 * np.pi) * 9, c.c * .7], -1), 1., 3))[..., None]; q = t % 1 - .5; line_ = np.exp(-((np.abs(q) - .5) / .07) ** 2); c.H -= .04 * line_; c.col = c.col * (1 - .24 * line_)[..., None] * (.93 + .14 * noise(np.stack([np.floor(t), 0 * t, 0 * t], -1) * 1.7, 1., 2))[..., None]
        out = c.u > c.row(4); c.col = c.col * (1 - .22 * out * step(0, BOTTOM, c.c))[..., None]; [c.lay(out * band(z_ - .15, z_ + .15, c.c, .015), rgb(66, 60, 56), .7, .05) for z_ in (TOP - .55, BOTTOM + .65)]; c.lay(1 - step(c.row(2) - .10, c.row(2), c.u), staves * .35, .9); c.open = .3
    def water(c): c.lay(c.all, mix(np.broadcast_to(rgb(30, 148, 184), c.P.shape), rgb(120, 222, 232), .85 * step(.46, .62, cloud(c.L * V(1, 1.6, 1), 1.3, 5, 2))), .35)
    def puddle(c): water(c); c.col = c.col * (.86 + .14 * step(0, .5, edge_of(c)))[..., None]
    lean = math.degrees(math.atan2((1.02 - .84) * r, TOP - BOTTOM)); flat = np.radians(round_(12)); spread = lambda k, z: np.stack([1.35 + k * (1.75 + .28 * np.cos(2 * flat + .6) + .22 * np.cos(3 * flat)) * np.cos(flat), k * (1.45 + .25 * np.sin(3 * flat + 1)) * np.sin(flat), 0 * flat + z], 1)
    for e, side, bone, out in ((1, 'l', 'pack', 'other'), (-1, 'r', 'bag', 'load')):
        m.add('bucket-' + side, np.array([ring((0, 0, z), q, q, q, q, 2., a) for z, q in ((.3, 0), (.3, r * .80), (TOP, r * .90), (TOP, r * 1.02), (0, r * .93), (BOTTOM, r * .84), (BOTTOM, 0))]), solid(bone), wood, space=bone, flat=1.5, fine=.8, inside=(0, 0, 0))
        m.add('water-' + side, np.array([ring((0, 0, z), q, q, q, q, 2., a) for z, q in ((TOP - .42, 0), (TOP - .40, r * .88), (TOP - .36, 0))]), solid(bone), water, space=bone, fine=.7, inside=(0, 0, TOP - .41))
        m.add('bail-' + side, pipe([(0, r * .98 * s, TOP + 1.5 - s * s * 1.55) for s in (-1, -.72, 0, .72, 1)], [.08] * 5, 4, up=(1, 0, 0), close=(False, False)), solid(bone), plain(dark), space=bone, fine=.5)
        m.add('puddle-' + side, np.array([spread(k, z) for k, z in ((0, .01), (.98, .01), (1, .05), (.86, .10), (0, .11))]), solid(out), puddle, space=out, fine=.8, inside=(1.35, 0, .05)); mouth(m, 'hollow-' + side, out, 1.02 * r, -.27, lean, r * .90, r * .90, lambda c: dark_hole(c, staves))
        rope(m, 'rope-' + side, 'weapon', (0, e * END, -.24), bone, (0, 0, TOP + 1.5), dark)
def rope(m, name, above, a, below, b, colour, r=.085):
    """A rope from the place a on one bone to b on another. It is straight, whatever the two do."""
    up_, low = move(REST[above], V(*a)[None])[0], move(REST[below], V(*b)[None])[0]; t = unit(low - up_); x = unit(np.cross(t, V(.3, .2, 1))); y = np.cross(t, x); ends = lambda o, k: np.array([o + (x * c + y * s) * k for c, s in ((1, 0), (0, 1), (-1, 0), (0, -1))])
    return m.add(name, np.array([ends(up_ - t * .1, r * 2.2), ends(up_, r * 2), ends(low, r), ends(low, .01)]), lambda P: (lambda q: {above: q, below: 1 - q})((((P - low) @ (up_ - low)) / ((up_ - low) @ (up_ - low)) > .5) * 1.), lambda c: (c.lay(c.all, colour), c.__setattr__('H', .03 * np.sin(c.v * 12 + c.u * 60))), fine=.4)
def hoe(m, long=5.6, back=-3.2, steel=rgb(92, 96, 102), wood=rgb(62, 42, 30)):
    """A long hoe on the bone `weapon`: 0 in his right hand, the blade at the far end and away from its upper side (`hoe` in moves_people.py)."""
    m.add('handle', pipe([(x, 0, 0) for x in np.linspace(back, long + .15, 4)], [(.20, .20), (.18, .18), (.18, .18), (.20, .20)], 6, close=(True, True)), solid('weapon'), lambda c: bark(c, wood), space='weapon', fine=.7)
    def iron(c): c.lay(c.all, steel, .55); c.lay(step(.80, .88, c.u), steel * 1.8, .4); c.lay(1 - step(.12, .16, c.u), steel * .6)
    R = [[(long + .05 + h_ + k * .05 * s2, s * w, -o) for s, s2 in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for o, w, h_, k in ((-.24, .20, 0, 2.2), (.28, .24, .02, 2.), (.55, .62, -.02, 1.2), (1.68, .80, -.40, .7), (1.70, .80, -.41, .1))]; m.add('blade', np.array(R), solid('weapon'), iron, space='weapon', flat=3, fine=.9)
def clear_of(S, under, least=.045, rounds=6):
    """Moves the corners of a strip that lies on another part until no place on it is nearer than `least` to that part's faces as they are drawn."""
    grid = lambda N, u, v, loop=False: (lambda N, i, j, s, r: (N[i][:, j] * (1 - r) + N[i][:, j + 1] * r) * (1 - s) + (N[i + 1][:, j] * (1 - r) + N[i + 1][:, j + 1] * r) * s)(np.concatenate([N, N[:, :1]], 1) if loop else N, u.astype(int), v.astype(int), (u % 1)[:, None, None], (v % 1)[None, :, None])
    k = len(under.net) - 1 - 1e-6, under.net.shape[1] - 1e-6; G = grid(under.net, np.linspace(0, k[0], 100), np.linspace(0, k[1], 120), True); n = (normals(G, False) * under.sign).reshape(-1, 3); G = G.reshape(-1, 3); u, v = np.linspace(0, len(S) - 1 - 1e-6, 3 * len(S) - 2), np.linspace(0, S.shape[1] - 1 - 1e-6, 2 * S.shape[1] - 1); S = S.copy()
    for _ in range(rounds):
        P = grid(S, u, v); d = ((G[None] - P.reshape(-1, 1, 3)) ** 2).sum(-1); near = d.argmin(1); deep = (least - ((P.reshape(-1, 3) - G[near]) * n[near]).sum(1)) * (d.min(1) < .3); more = np.zeros(S.shape[:2]); way = np.zeros_like(S)
        for q in np.flatnonzero(deep > 1e-3):
            a, b = int(np.rint(u[q // len(v)])), int(np.rint(v[q % len(v)]))
            if deep[q] > more[a, b]: more[a, b] = deep[q]; way[a, b] = n[near[q]]
        S += way * more[..., None] * .9
    return S
def sling(m, points, width, colour, rim, bone='load', thick=.07):
    """A strap over his shoulder that bears a basket: it lies on his shirt along its points, leaves it at the first and the last one and ends at two places of the rim. points: places near him, from the front of his hip over the shoulder to behind it; rim: two places in the space of the bone on which both ends lie (moves_people.py)."""
    k = 2 * len(points) - 1; Q = curve(np.arange(len(points)) * 1., V(*points), np.linspace(0, len(points) - 1, k)); p, up_ = (np.array(x) for x in zip(*(m.body.near(q) for q in Q))); B = REST[bone]; ends = []
    for to in rim: e, out = move(B, V(*to)[None])[0], B[:3, :3] @ unit(V(to[0], to[1], 0)); ends.append((V(e - V(0, 0, .25), e + V(0, 0, .12)), V(out, out)))
    p = np.concatenate([ends[0][0], p, ends[1][0][::-1]]); up_ = np.concatenate([ends[0][1], up_, ends[1][1]]); t = unit(np.gradient(p, axis=0)); v = unit(np.cross(up_, t)) * width / 2; S = np.array([[q - w, q - w * .9 + a * thick, q + w * .9 + a * thick, q + w] for q, w, a in zip(p, v, up_)]); S[2:-2] = clear_of(S[2:-2], m.body, .02)
    names, W = table([(r, solid(bone) if i < 2 or i >= k + 2 else m.body.bones) for i, r in enumerate(S)]); m.add('strap', S, shares(S, names, W), plain(colour), loop=False, fine=.6, inside=(0, 0, 10.5))
def basket(m, filled, r=1.3, half=1.25, colour=rgb(172, 128, 72), foot=.68, bone='weapon', out='other'):
    """A round woven basket round the middle of a bone with seed in it. What runs out of it when he loses it lies on the bone `out`, and is there only then (moves_people.py): a heap with a trail from the mouth, and single grains. r: half its width; half: half its height."""
    a = round_(11); R = [ring((0, 0, z), r * k, r * k, r * k, r * k, 2.1, a) for z, k in ((-.1, 0), (-.1, .70), (half, .93), (half, 1.06), (half - .24, 1.03), (0, .52 + .5 * foot + .06), (-half, foot), (-half, 0))]
    def weave(c):
        c.lay(c.all, colour, .9); rows_ = (c.c + half) / .235; cols_ = c.v * 15 + .5 * (np.floor(rows_) % 2); q = np.cos(2 * np.pi * cols_) * np.sin(np.pi * (rows_ % 1)); c.H += .03 * q; c.col = c.col * (.94 + .12 * q)[..., None]; c.lay(c.rows(3, 4, .004), colour * .80, .9, .04); c.lay(1 - step(c.row(2) - .08, c.row(2), c.u), colour * .36, .95)
    def grain(c): n = noise(c.L, 4.6, 4); q = noise(c.L, 9., 6); c.lay(c.all, filled, .95); c.H += .08 * n; c.col = c.col * (.66 + .30 * n + .22 * (q > .55))[..., None]
    m.add('basket', np.array(R), solid(bone), weave, space=bone, fine=.95, flat=1.4, inside=(0, 0, 0)); m.add('seed', np.array([ring((0, 0, z), r * k, r * k, r * k, r * k, 2.1, a) for z, k in ((half - .02, 0), (half - .08, .48), (half - .26, .90))]), solid(bone), grain, space=bone, fine=.9, inside=(0, 0, 0))
    lean = math.degrees(math.atan2(.38 * r, 2 * half)); mouth(m, 'hollow', out, 1.06 * r, -.03, lean, r * .93, r * .93, lambda c: dark_hole(c, colour, filled, .85 * r)); t = np.radians(round_(13)); g = np.random.default_rng(5); far = g.uniform(.72, 1.22, 13); far[0] = far[1] = far[-1] = 1.; heap = lambda k, z: np.stack([1.35 + k * (1.75 * np.cos(t) * far), k * (1.10 + .25 * np.cos(t)) * np.sin(t) * far, 0 * t + z], 1)
    m.add('heap', np.array([heap(1.06, .0), heap(.99, .035), heap(.66, .15), heap(.30, .36), heap(0, .42)]), solid(out), grain, space=out, fine=1.1, inside=(1.2, 0, .05))
    for i, (x, y) in enumerate(((3.2, .5), (3.0, -.85), (3.8, -.2), (2.5, 1.5), (2.3, -1.5), (4.3, .8), (1.3, 1.65), (3.5, 1.3), (4.1, -1.1), (.2, 1.3))): w = np.radians(round_(5, 70 * i)); l = .15 + .05 * (i % 3); ring_ = lambda k, z: np.stack([x + k * l * np.cos(w), y + k * l * np.sin(w) * .7, 0 * w + z], 1); m.add(f'grain{i}', np.array([ring_(1, .01), ring_(.8, .09), ring_(0, .12)]), solid(out), plain(filled), space=out, fine=.5, inside=(x, y, 0), like='grain0' if i else None)
