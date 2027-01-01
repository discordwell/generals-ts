# The women among the people: the trunk, head, hair and hands of lotus_parts.py on fewer corners, and what they wear: bare arms and legs, short and wide sleeves, a skirt that goes over both legs, shoes, a handbag, a long coat without sleeves,
# and cloth over head and shoulders. About 2,500 triangles for each, since many of them walk about at once and nobody commands them.
import copy, china_parts
from lotus_parts import *
from china_parts import act

# ---------------------------------------------------------------- fewer corners
def coarse(p, rows=None, cols=None):
    """The same surface and the same paint on fewer corners. rows, cols: which of them stay."""
    full = copy.copy(p); rows = range(len(p.ku)) if rows is None else rows; cols = range(len(p.kv)) if cols is None else cols
    p.net, p.ku, p.kv, p.at = p.net[np.ix_(rows, cols)], p.ku[rows], p.kv[cols], full.at
    def paint(c, old=p.paint): c.p = full; old(c); c.p = p
    p.paint = paint; return p
def figure(m, skirted=False, **k):
    """Her trunk. skirted: what lies below the belt is thinner and dark: it is seen only from below."""
    k = {**k, 'below': [q * .22 for q in map(np.asarray, k['below'])]} if skirted else k; body = trunk(m, **k); coarse(body, [1, 3, 5, 7, 8, 10, 11, 12, 13, 14, 15] + [i for i in (16, 17) if i < len(body.ku)] if skirted else None, [0, 2, 4, 5, 7, 9, 11, 13, 14, 16]); skirted and body.net.__setitem__((..., slice(0, 2)), body.net[..., :2] * (1 - (.45 if way('skirt') == 'skirt' else .30) * step(8.75, 8.1, body.net[..., 2:]))); body.net[-1] = V(-.06, 0, 12.03) + (body.net[-1] - V(-.10, 0, 11.98)) * V(.62, .58, 1); return body          # it closes round her neck, or one looks down into it past the collar
def face(m, under=None, parted=False, **k):
    """Her head, without the corners that lie under her hair. under: the colour of a cloth over it, where one looks below its edge; parted: it is her own hair that one sees there, combed to both sides from the middle."""
    head(m, **k); p = m.parts[-1 - bool(k.get('ears'))]; old = p.paint
    def paint(c): old(c); low = 13.66 + .30 * np.exp(-(c.y / .09) ** 2) - .16 * np.abs(c.y) if parted else 13.68; c.lay(step(low, low + .05, c.z), under, .9); parted and setattr(c, 'col', c.col * (1 + .5 * step(low, low + .05, c.z) * (noise(np.stack([c.y * 9 + c.z * 5 * np.sign(c.y), 0 * c.y, 0 * c.y], -1), 1., 5) - .4))[..., None])
    if under is not None: p.paint = paint
    q = coarse(m.part(k.get('name', 'head')), [0, 1, 3, 4, 5, 6, 8, 9, 11, 12, 14, 15], [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]); N = q.net; N[..., :2] *= (1 - .10 * step(13.7, 13.95, N[..., 2]) - .06 * step(-.1, -.4, N[..., 0]) * step(12.9, 13.2, N[..., 2]))[..., None]; return q          # its crown stays below hair and cloth
def locks(p, ribbon=None, at=.22, wide=.16):
    """Her hair. ribbon: the colour of a band that goes over her head from ear to ear; `at`: how far ahead it lies."""
    old = p.paint; p.point = False          # the band crosses the crown
    def paint(c): old(c); on = band(-wide, wide, c.x - at + .25 * (14.2 - c.z), .015) * step(13.0, 13.1, c.z); c.H *= 1 - on; c.glow *= (1 - on)[..., None]; c.lay(on, ribbon, .7, .05)
    if ribbon is not None: p.paint = paint
    return coarse(p, [0, 1, 3, 4, 5, 6, 8, 9, 10], range(0, 22, 2))

# ---------------------------------------------------------------- arms and hands
ARM_AT = (1., 1.5, 2., 2.5, 3., 3.5, 4.1, 4.7, 5.3, 5.8, 6.1)
SLEEVE = dict(up=(.14, .25, .33, .36, .36, .36, .36, .35, .33, .31, .30), down=(.34, .42, .44, .41, .38, .37, .38, .36, .33, .31, .30), ahead=(.46, .48, .44, .41, .39, .38, .38, .36, .33, .30, .29), behind=(.60, .55, .47, .43, .40, .39, .40, .37, .33, .30, .29))
BARE = dict(up=(.14, .25, .30, .30, .28, .26, .26, .25, .22, .18, .18), down=(.34, .40, .36, .33, .31, .29, .28, .27, .23, .19, .18), ahead=(.44, .42, .36, .32, .30, .28, .29, .30, .27, .23, .23), behind=(.55, .48, .38, .34, .31, .30, .31, .30, .26, .23, .23))
def arm_net(at, shape, more=0., cols=8):
    """Rings round her arm at the places `at` along it. more: so much thicker, one number or one for each ring."""
    q = {k: np.interp(at, ARM_AT, v) + more for k, v in shape.items()}; return limb([((-.05, y, 11.45), q['up'][i], q['down'][i], q['ahead'][i], q['behind'][i], 2.) for i, y in enumerate(at)], round_(cols), ((0, 0, 1), (1, 0, 0)))
def bare_arms(m, start=2.5):
    S = m.look['skin']
    def paint(c): c.open = .3; c.lay(c.all, S * .97, .7); c.col = mix(c.col, S * V(.97, .88, .84), .5 * np.exp(-((c.y - 4.15) / .22) ** 2) * step(.0, -.2, c.x)); c.col = c.col * (.96 + .07 * cloud(c.P, 1.3, 4, 2))[..., None]
    return m.add('arm', arm_net([start, 3.2, 3.75, 4.1, 4.5, 5.1, 5.7, 6.12], BARE), W_ARM, paint, both=True, fine=.7)
def short_sleeves(m, cloth, until=2.95, wide=.06, edge=None, slim=0.):
    """To above the elbow. edge: the colour of its border. slim: so much less stands out at the outer side of a hanging arm: narrow shoulders."""
    at = [1., 1.5, 2., 2.5, until, until + .01, until - .25]; more = np.array([0, 0, .02, .04 + wide * .5, .05 + wide, .01 + wide, -.02])
    def paint(c):
        c.lay(c.all, camo(c, *cloth, seed=5, k=.5)); drape(c, .03, stretch=(1, .5, 1)); folds(c, .5, .4, 4, .035, .14, .8, (-.5, .5), seed=8); folds(c, 1.4, .4, 3, .03, .15, .7, (-.7, .7), seed=9)
        if edge is not None: c.lay(step(until - .17, until - .14, c.y), edge, rise=.02)
        else: seam(c, c.y - until + .16, .03, .015, .10)
    return m.add('sleeve', arm_net(at, {**SLEEVE, 'up': np.array(SLEEVE['up']) - slim * step(1.2, 2., np.array(ARM_AT))}, more), W_ARM, paint, both=True, fine=.9)
def long_sleeves(m, cloth, wide=.05, until=5.95, cuff=None, cap=None, cap_at=2.16, deep=1., slim=0.):
    """Loose ones to the wrist, a little wider there. cap: the colour of a garment without sleeves, or of a cloth, that goes over their beginning as far as `cap_at`. deep: how deep the folds are: half for white cloth, or it looks like metal. slim: so much lower its upper side begins at the shoulder, below a cloth that lies there."""
    at = [1., 1.5, 2., 2.7, 3.4, 3.9, 4.3, 5., 5.55, until, until + .01, until - .3]; more = wide + np.array([-wide, -wide, .0, .02, .01, .05, .04, .04, .05, .09, .03, -.06])
    def paint(c):
        c.lay(c.all, camo(c, *cloth, seed=5, k=.5)); drape(c, .035 * deep, stretch=(1, .45, 1)); folds(c, 3.1, .55, 5, .05 * deep, .15, .7, (-.5, .5), seed=2); folds(c, 1.9, .6, 3, .035 * deep, .17, .9, (-.8, .8), seed=9); folds(c, 4.3, .5, 4, .04 * deep, .15, .8, (-.5, .5), seed=7)
        if cuff is not None: c.lay(step(until - .42, until - .39, c.y), cuff, rise=.02)
        seam(c, c.y - until + .14, .03, .015, .10)
        if cap is not None: c.lay(step(cap_at, cap_at - .06, c.y + .12 * np.cos(c.v * 2 * np.pi)), cap, rise=.05)
    return m.add('sleeve', arm_net(at, {**SLEEVE, 'up': np.array(SLEEVE['up']) - slim * np.interp(ARM_AT, (1., 1.5, 2.2, 3.4), (.4, 1, 1, 0))}, more), W_ARM, paint, both=True, fine=.9)
def her_hands(m, size=.96):
    """Without a glove and without a cuff: the wrist stays in the arm, however far the hand bends."""
    hands(m, size); palm = m.part('palm'); c = V(-.05, 0, 11.45); net = palm.net; net[:2] = c * V(1, 0, 1) + net[:2] * V(0, 1, 0) + (net[:2] - c) * V(.95, 0, .72)
    palm.bones = chain(('twist_l',), ('hand_l', Y, 5.85, 6.3), ('fist_l', Y, 6.8, 7.05), ('fist2_l', Y, 7.22, 7.45)); coarse(palm, [0, 3, 5, 7, 9, 11], [0, 2, 4, 5, 7, 9, 10, 12])
    for n in ('index', 'thumb'): coarse(m.part(n), [0, 2, 4, 5] if n == 'thumb' else [0, 2, 4, 6], [0, 2, 4])

# ---------------------------------------------------------------- legs and feet
LEG_AT = (.55, .9, 1.2, 1.7, 2.3, 2.9, 3.4, 3.9, 4.3, 4.8, 5.6, 6.6, 7.4)
LEGS = dict(front=(.27, .27, .26, .29, .34, .36, .36, .39, .42, .46, .54, .64, .70), back=(.34, .31, .28, .33, .45, .53, .52, .42, .40, .46, .58, .74, .84), side=(.25, .24, .23, .27, .35, .40, .39, .37, .38, .42, .52, .62, .66))
def leg_net(at, more=0., cols=8):
    """Rings round her left leg at the heights `at`, and so much thicker."""
    q = {k: np.interp(at, LEG_AT, v) + more for k, v in LEGS.items()}; x = np.interp(at, (.9, 2.5, 4.2, 7.5), (-.06, -.04, .04, 0.)); return limb([((x[i], .8 - .06 * step(5., 7., z), z), q['front'][i], q['back'][i], q['side'][i], q['side'][i], 2.1) for i, z in enumerate(at)], round_(cols), ((1, 0, 0), (0, 1, 0)))
def in_shade(c, low, high=6.6): c.col = c.col * (1 - .86 * step(low, high, c.z))[..., None]          # below a skirt it gets dark
def bare_legs(m, top=7.35, stocking=None, hem=4.25, shorts=None):
    """From her hips down into the shoes, darker from the hem of her skirt up. shorts: the colour of those she has on under her skirt: who looks up into it when she falls sees them and not her."""
    S = m.look['skin'] if stocking is None else stocking
    def paint(c): c.open = .3; c.lay(c.all, S * .95, .75); c.col = mix(c.col, S * V(.96, .88, .84), .5 * np.exp(-((c.z - 4.2) / .25) ** 2) * step(.1, .4, c.x)); c.H += .03 * np.exp(-((c.z - 4.3) / .22) ** 2 - (c.y - .8) ** 2 / .05) * step(.1, .4, c.x); c.col = c.col * (.96 + .07 * cloud(c.P, 1.2, 4, 2))[..., None]; shorts is not None and c.lay(step(hem + .58, hem + .62, c.z), shorts, .9, .03); in_shade(c, hem - .3)
    m.leg = m.add('leg', leg_net([top, 5.6, 4.5, 4.1, 3.7, 2.9, 2.2, 1.5, 1.05, .6], np.array([-.28, -.20, -.09, 0, 0, 0, 0, 0, 0, 0])), W_LEG, paint, both=True, fine=.7); return m.leg
FOOT = ((-.60, 0, .30, 0), (-.56, .17, .40, .12), (-.30, .25, .66, .14), (.06, .25, .72, .14), (.48, .29, .50, .14), (.92, .34, .36, .14), (1.24, .27, .28, .14), (1.40, 0, .16, 0))
def feet(m, paint, size=1., high=0., name='foot'):
    """Her feet in flat shoes. paint(c, x, w): x along the foot from the heel (-.6) to the toes (1.4), w across it. high: how much fuller the instep is, for shoes that cover it."""
    R = []
    for x, w, h, s in FOOT:
        w, h = w * (1 + high), h * (1 + high * (x < .9))
        R.append([(x, 0, h)] * 8 if not w else [(x, y, z) for y, z in ((-w, 0), (-w * 1.08, s), (-w * .82, s + (h - s) * .72), (-w * .34, h), (w * .34, h), (w * .82, s + (h - s) * .72), (w * 1.08, s), (w, 0))])
    P = np.array(R, float) * V(size, size, 1) @ about('z', 6).T + V(-.02, .8, 0); return m.add(name, P, W_FOOT, lambda c: paint(c, (c.x + .02) / size, c.y - .8 - .1 * c.x), both=True, flat=1.5, point=False, fine=.9)
def sole(c, colour): c.lay(step(.11, .08, c.z), colour, .9)
def pumps(m, colour, skin=None, dark=rgb(56, 34, 30)):
    """Flat shoes, cut out over the instep."""
    S = m.look['skin'] if skin is None else skin
    def paint(c, x, w): c.open = .3; c.lay(c.all, S * .94, .75); rim = .20 + .36 * step(.05, -.5, x) + .42 * step(.62, .95, x - .5 * w * w); c.lay(step(-.02, .02, rim - c.z), colour, .6, .05); sole(c, dark)
    return feet(m, paint)
def sandals(m, strap=rgb(40, 32, 30), sole_=rgb(70, 48, 34)):
    """Two broad straps over bare feet, and her ankles, which one sees when her foot bends."""
    S = m.look['skin']
    def ankle(c): c.open = .3; c.lay(c.all, S * .93, .75)
    m.add('ankle', leg_net([2.1, 1.3, .95, .55]), W_LEG, ankle, both=True, fine=.6)
    def paint(c, x, w):
        c.open = .3; c.lay(c.all, S * .93, .75); [seam(c, np.where((x > 1.02) & (c.z > .15), w - q, 9), .02, .02, .18) for q in (-.14, -.03, .07, .17)]
        c.lay(band(.34, .96, x - .15 * np.abs(w), .02) + band(-.9, .06, x + (c.z - .5) * .5, .02) * band(.2, .62, c.z, .03), strap, .7, .04); c.lay(step(.16, .13, c.z), sole_, .9, .02)
    return feet(m, paint)
def soft_boots(m, colour, top=3.4, stocking=None, hem=None):
    """Soft boots to below the knee, and above them her legs in stockings up to the hips: one piece, so that nothing ends or stands open below the skirt. stocking: a shade of the skirt or f(Canvas), so that a knee that comes near to it is not seen as a slit. hem: from there up they get dark."""
    S = colour * .8 if stocking is None else stocking
    def over(c): c.lay(c.all, colour, .8); folds(c, c.p.lu * .75, .4, 4, .03, .10, .6, (-.3, .3), seed=3); c.lay(step(top - .03, top + .03, c.z), S(c) if callable(S) else S, .9, -.03); hem is not None and in_shade(c, hem)
    m.add('boot', leg_net([7.35, 5.6, 4.3, 3.9, 2.9, 1.6, 1.1, .55], V(-.28, -.18, -.06, .0, .05, .07, .08, .05)), W_LEG, over, both=True, fine=.6)
    def paint(c, x, w): c.lay(c.all, colour, .8); sole(c, colour * .5); seam(c, np.where(c.z > .14, x - .72 + w * w * .8, 9), .03); seam(c, np.where(c.z > .14, x + .18 + (c.z - .4) * .3, 9), .03)
    return feet(m, paint, high=.10)

# ---------------------------------------------------------------- a skirt over both legs
FOLLOWS = 'hips', 'leg_l', 'leg_r', 'shin_l', 'shin_r'
SEEN = [('stand', 0, 6), ('look_about', 3., 2), ('cheer', .3, 1), ('cheer', .75, 1), *(('walk', 1.1 * i / 10, 2) for i in range(10)), *(('run', .7333 * i / 12, 2) for i in range(12)), *(('limp', .18 * i, .5) for i in range(5)), *((d, t, .7) for d in ('die_back', 'die_front', 'die_spin') for t in (.3, .55, .8, 1.1, 2.2)), *((d, t, .7) for d in ('die_back_2', 'die_back_3') for t in (.8, 2.2)), *(('die_poison', t, .8) for t in (1.5, 2.6, 3.3, 3.8, 4.5)),
        ('give_up', 1., .5), ('hang', 0, .5), ('hang', 1., .5), ('flail', .2, .4), ('flail', .6, .4), ('free_fall', .5, .5), ('crash', .4, .4), ('crash', 1.3, .6), ('wounded', 1., .5),
        ('stand_2', 3., 1), ('stand_3', 4.2, 1), *(('panic', .18 * i, 1.5) for i in range(10)), *(('panic_2', .2 * i, 1.5) for i in range(10)), *((d, t, .7) for d in ('die_back', 'die_front', 'die_spin') for t in (1.4, 1.7, 2.9))]          # what somebody does not have in his way to carry is passed over
def hung(net, rounds=500, room=.15, sag=.05, when=SEEN, cut=1., firm=0., even=1.2, carry='bare', free=(), loose=1.):
    """Which share of each corner of a skirt goes with hips, thighs and shins, so that it hangs over her legs in every movement: (rows, columns, 5). net: rings from the belt down.
    It begins as close to each leg as trousers. Then, as cloth does, it draws together, sinks a little, and stays outside the legs by `room` and above the ground, in all the pictures `when` at once (name, time, how much it counts). cut: how much cloth there is in its folds: so far it may be drawn apart. firm: so far down from its upper edge it goes with the hips alone. even: how much alike neighbours have to be. carry, free: in which way to carry she is seen, and bones of its own that the cloth has there (moves_women.py): their shares stand behind the five. loose: so much further round her may it be drawn apart where she lies, so that it sinks to the ground between her legs."""
    act('bare', 'stand'); names = FOLLOWS + tuple(free); when = [w for w in when if f'{carry}/{w[0]}' in china_parts._moves.all]; n, k = net.shape[:2]; at = np.r_[net.reshape(-1, 3).T, [np.ones(n * k)]].T; P = [act(carry, *w[:2]) for w in when]; much = np.array([w[2] for w in when], float); much /= much.sum(); lying = np.array([p['hips'][2, 3] < 3 for p in P]); much = much * np.where(lying, 4 if free else 1, 1); much /= much.sum(); fall = np.where(lying, 6 if free else 10 * sag, sag)[:, None]          # of who lies on the ground it falls down between the legs
    G = np.array([[(p[b] @ inv(REST[b]))[:3] @ at.T for b in names] for p in P]).transpose(0, 3, 1, 2)          # picture, corner, bone: where that bone alone would bring it
    z = np.linspace(7.4, .95, 22); r = np.interp(z, LEG_AT, np.maximum(LEGS['front'], LEGS['back'])) * .5 + np.interp(z, LEG_AT, LEGS['side']) * .5; c = np.c_[np.interp(z, (.9, 2.5, 4.2, 7.5), (-.10, -.08, .03, -.04)), np.full(len(z), .78), z]; c = np.r_[c, [(.0, .8, .6), (.5, .85, .4), (1.0, .9, .3)]]; r = np.r_[r, .32, .28, .28]; W = W_LEG(c)
    def balls(p): return np.concatenate([sum(w[:, None] * move(p[b.replace('_l', s)] @ inv(REST[b.replace('_l', s)]), c * V(1, e, 1)) for b, w in W.items()) for s, e in (('_l', 1), ('_r', -1))])
    B = np.array([balls(p) for p in P], np.float32); r = (np.r_[r, r] + room).astype(np.float32); G = G.astype(np.float32)
    # the samples: corners, the middle of each field, and of each piece of the hem
    I = np.arange(n * k).reshape(n, k); J = np.roll(I, -1, 1); field = np.stack([I[:-1], J[:-1], I[1:], J[1:]], -1).reshape(-1, 4); field = np.concatenate([field, np.stack([I[-1], J[-1]] * 2, -1)]) if free else field; edges = np.concatenate([np.stack([I, J], -1).reshape(-1, 2), np.stack([I[:-1], I[1:]], -1).reshape(-1, 2)]); long = np.linalg.norm(at[edges[:, 0], :3] - at[edges[:, 1], :3], axis=1).astype(np.float32); long[:n * k] *= cut; long = np.where(lying[:, None], long * np.where(np.arange(len(long)) < n * k, loose, 1), long).astype(np.float32)
    y, h = at[:, 1], at[:, 2]; d = step(8.6, 6.9, h); s = step(-.75, .75, y); low = .97 * step(4.7, 3.5, h); q = np.stack([1 - d + .02, d * s * (1 - low) + .01, d * (1 - s) * (1 - low) + .01, d * s * low + .002, d * (1 - s) * low + .002] + [np.full(len(y), .002)] * len(free), 1); q /= q.sum(1, keepdims=True); mine = step(7.3, 4.9, h) * .94 * np.clip(1.2 - np.abs(y) / .42, 0, 1)          # the middle before and behind is theirs, and the rest finds its way to it
    for i, e in enumerate((1, -1)[:len(free)]): k_ = (mine * (at[:, 0] * e > 0))[:, None]; q = q * (1 - k_) + np.eye(len(names))[5 + i] * k_
    q = np.log(q); m1, m2 = np.zeros_like(q), np.zeros_like(q); fixed = h >= h[:k].min() - firm - 1e-6; given = (np.abs(y) < .02) & ~fixed if free else fixed & False; w_ = much[:, None, None].astype(np.float32)
    for i in range(rounds):
        e = np.exp(q - q.max(1, keepdims=True)); S = (e / e.sum(1, keepdims=True)).astype(np.float32); X_ = np.einsum('vb,pvbx->pvx', S, G); F = np.zeros_like(X_)          # F: the way the loss grows
        M = X_[:, field].mean(2); A = np.concatenate([X_, M], 1); D = A[:, :, None] - B[:, None]; L = np.linalg.norm(D, axis=-1); deep = np.maximum(r - L, 0); f = -(deep / np.maximum(L, .05))[..., None] * D; f = 200 * w_ * f.sum(2); F += f[:, :n * k]; np.add.at(F, (slice(None), field.T), np.repeat(f[:, n * k:][:, None], 4, 1) / 4)
        E = X_[:, edges[:, 0]] - X_[:, edges[:, 1]]; L = np.linalg.norm(E, axis=-1); over = L / long - 1; g = (4 * np.maximum(over, 0) + .6 * np.minimum(over + .25, 0))[..., None] * E / np.maximum(L, .05)[..., None] * w_; np.add.at(F, (slice(None), edges[:, 0]), g); np.add.at(F, (slice(None), edges[:, 1]), -g)
        F[..., 2] += much[:, None] * (fall - (150 if free else 30) * np.maximum((.10 if free else .06) - X_[..., 2], 0))
        K = S.reshape(n, k, len(names)); lap = 2 * K - np.roll(K, 1, 1) - np.roll(K, -1, 1); lap[1:] += .6 * (K[1:] - K[:-1]); lap[:-1] += .6 * (K[:-1] - K[1:])
        gS = np.einsum('pvx,pvbx->vb', F, G) + even * lap.reshape(-1, len(names)); gq = S * (gS - (S * gS).sum(1, keepdims=True)); gq[fixed | given] = 0
        m1 = .9 * m1 + .1 * gq; m2 = .99 * m2 + .01 * gq ** 2; q = q - .06 * (1 - .8 * i / rounds) * (m1 / (1 - .9 ** (i + 1))) / (np.sqrt(m2 / (1 - .99 ** (i + 1))) + 1e-5)
    S = np.where(S < .02, 0, S); S[fixed] = np.eye(len(names))[0]; return (S / S.sum(1, keepdims=True)).reshape(n, k, len(names))
FREE = 'bag', 'pack'          # the front and the back of the cloth between her legs (moves_women.py)
ALL = FOLLOWS + ('spine', 'chest', 'neck', 'head') + FREE          # the trunk's come in where a skirt begins
def goes_with(net, share, names=FOLLOWS):
    """Weights: between the corners of a net as at the nearest of them."""
    at, s = net.reshape(-1, 3), share.reshape(-1, len(names))
    def w(P): near = np.concatenate([((at[None] - q[:, None]) ** 2).sum(-1).argmin(1) for q in np.array_split(P, len(P) // 4096 + 1)]); return dict(zip(names, s[near].T))
    return w
def lies(m, z, a, out):
    """A spot on her trunk or, below the belt, on her skirt: at the height z, `a` degrees round her, so far out from it; and its share of ALL."""
    F = np.array(m.form); k = [np.interp(z, F[:, 0], F[:, i]) for i in range(1, 7)]; p = ring((k[0], 0, z), k[1] + out, k[2] + out, k[3] + out, k[3] + out, k[4], [a], [k[5] * abs(math.sin(math.radians(a))) ** 3])[0]; s = np.zeros(len(ALL))
    for b, x in W_SPINE(p[None]).items(): s[ALL.index(b)] = x[0]
    t = step(8.72, 9.02, z)
    if t < 1:
        net, _, share, names, at = m.gown; n, c = net.shape[:2]; i = np.clip(np.interp(-z, -net[:, 0, 2], np.arange(n)), 0, n - 1.001); j = np.interp((a - 180) % 360 + 180, [*at, 540], range(c + 1)); i0, j0 = int(i), int(j); u, v = i - i0, j - j0; j0 %= c; j1 = (j0 + 1) % c
        mean = lambda A: (A[i0, j0] * (1 - v) + A[i0, j1] * v) * (1 - u) + (A[i0 + 1, j0] * (1 - v) + A[i0 + 1, j1] * v) * u; q = mean(net); q = q + unit(q - V(0, 0, q[2])) * out; q_ = mean(share); e = np.zeros(len(ALL)); e[[ALL.index(b) for b in names]] = q_; p = p * t + q * (1 - t); s = s * t + e * (1 - t)
    return p, s
def on_trunk(m, z, a, out=0.):
    """Her trunk at the height z, at the angles a, so far out from it."""
    F = np.array(m.form); k = [np.interp(z, F[:, 0], F[:, i]) for i in range(1, 7)]; return ring((k[0], 0, z), k[1] + out, k[2] + out, k[3] + out, k[3] + out, k[4], a)
def girdle(m, colour, low=8.60, high=8.98, cols=14, out=.09, buckle=None):
    """A belt of its own over the upper edge of a skirt, which goes with her trunk. buckle: its colour, in front."""
    a = round_(cols); m.add('girdle', np.array([on_trunk(m, low, a, -.03), on_trunk(m, low + .01, a, out), on_trunk(m, high - .01, a, out - .02), on_trunk(m, high, a, -.03)]), W_SPINE, lambda c: (c.lay(c.all, colour, .8), drape(c, .015), buckle is not None and c.lay((np.abs(c.y) < .2) * (c.x > 0) * band(low + .06, high - .06, c.z, .01), buckle, .6, .03)), flat=2, fine=.8)
SPREAD = 0, 10, 24, 46, 69, 90, 111, 134, 156, 170, 180          # where the columns of a skirt stand, in degrees: closer together between her legs, where it goes down from the one and up to the other
def gown(m, to, cloth, flare=1.2, n=6, pleats=7, hem=None, dusk=.35, size=1., name='gown', over=None, deep=None, valley=0., cut=1., room=.15, sag=.1):
    """A skirt from her belt down to `to`, over both legs in every movement. flare: how much wider it is at the hem; deep: how much of that before and behind. valley: how deep it falls in between the legs there, before and behind: cloth that is narrow from front to back and sinks between the legs lies flat on who lies on the ground, where a bell is a barrel. cut, room: see hung().
    pleats: how many folds run down it. hem: the colour of its border. dusk: how much darker it is below. Nothing closes it below: who looks up into it when she falls sees the inside of the cloth, and her legs go up to her hips in the dark (bare_legs, soft_boots). A second layer inside would come through it, where it runs from the leg that is ahead to the one behind. It keeps its net and weights for what lies over it."""
    a = np.array([180 + x for x in SPREAD[:-1]] + [360 + x for x in SPREAD[:-1]], float); t = np.radians(a); R = []; top = 8.80; z_ = np.r_[top, 8.42, 7.9, np.linspace(7.9, to, n - 1)[1:]]; deep = flare if deep is None else deep; mid = np.abs(np.cos(t)) ** 18
    for z in z_:
        u = np.clip((7.9 - z) / (7.9 - to), 0, 1); hip = step(top, 8.1, z); w, d = (1 + (f - 1) * u for f in (flare, deep)); P = ring((-.02, 0, z), .92 * d * size, 1.06 * d * size, 1.42 * w * size, 1.42 * w * size, 2.2, a); P = on_trunk(m, z, a, -.02 * (z == top) + .04 * hip) * (1 - hip) + P * hip
        P[:, :2] *= (1 + .035 * u * np.cos(t * pleats + .5))[:, None]; P[:, 0] *= 1 - valley * mid * step(0, .5, u); R.append(P)
    net = np.array(R); carry = way('skirt'); free = FREE if carry == 'skirt' else (); share = hung(net, room=room, cut=cut, firm=.95 if free else .45, sag=sag, carry=carry, free=free, loose=2.4 if free else 1., even=.6 if free else 1.2); T = [W_SPINE(P) for P in net]; share = np.array([np.c_[e[:, 0] * (w['hips'] / (w['hips'] + w['spine'])), e[:, 1:], e[:, 0] * (w['spine'] / (w['hips'] + w['spine']))] for e, w in zip(share, T)]); names = FOLLOWS + free + ('spine',); w = goes_with(net, share, names); n_ = len(net)
    def paint(c):
        c.lay(c.all, camo(c, *cloth, seed=17, k=.12)); q = c.v * 2 * np.pi; down = step(0, .45, c.u); c.H += .055 * down * (np.sin(q * pleats + .5 + .5 * np.sin(c.s * 1.1)) + .5 * np.sin(q * (pleats * 2 - 1) + 2)); drape(c, .03, .9, (1, 1, .4)); folds(c, .7, .4, 5, .03, .13, .5, (-.4, .4), seed=4)
        if hem is not None: on = step(-.02, .02, c.s - c.p.lu * c.row(n_ - 1) + .40); c.lay(on, hem, .9, .02)
        else: seam(c, c.s - c.p.lu * c.row(n_ - 1) + .16, .03)
        c.col = c.col * ((1 - dusk * step(.35, 1., c.u)) * (1 + .13 * down * np.sin(q * pleats + .5 + .5 * np.sin(c.s * 1.1))))[..., None]
        if over: over(c)
    m.gown = net.copy(), w, share, names, a; return m.add(name, net, w, paint, fine=.9)

# ---------------------------------------------------------------- trousers, a handbag, waves in her hair
def wide_trousers(m, cloth, hem=.82, wide=1., flare=0.):
    """Straight ones that fall down to the shoes. flare: so much wider at the hem."""
    at = [8.05, 7.3, 6.4, 5.5, 4.8, 4.2, 3.6, 2.6, 1.7, hem, hem + .02]; more = np.array([-.02, .06, .08, .09, .09, .11, .11, .16, .20, .22, .10]) * wide + flare * np.array([0, 0, .1, .2, .35, .5, .6, .8, .95, 1, 1]); net = leg_net(at, more, 9)
    def paint(c):
        c.lay(c.all, camo(c, *cloth, seed=7, k=.5)); drape(c, .04); z = -c.z; folds(c, -4.3, .6, 5, .05, .16, .8, (-.5, .5), (-.25, .25), 3, z); folds(c, -6.7, .7, 4, .04, .19, 1., (-.9, .9), None, 5, z); folds(c, -1.7, .5, 4, .045, .17, 1.1, (-.3, .3), None, 8, z)
        seam(c, np.where(c.x > .6, c.y - .82, 9), .04, -.02, .0); c.col = c.col * (1 + .10 * np.exp(-((c.y - .82) / .22) ** 2) * (c.x > .2) - .16 * step(5., 1.2, c.z))[..., None]; seam(c, c.z - hem - .16, .03)
    m.leg = m.add('trouser', net, W_LEG, paint, both=True, fine=.85); return m.leg
def way(name, other='bare'):
    """The way to carry of this name, or the other one as long as the movements do not have it (moves_women.py)."""
    act('bare', 'stand'); return name if f'{name}/stand' in china_parts._moves.all else other
def handbag(m, colour, strap):
    """On a strap over her right shoulder, between arm and hip, as moves_women.py lets it hang: the bag is on the bone `bag`, the middles of the two halves of its strap on `load` and `other`, and the piece that lies on the shoulder goes with that. Without these movements all of it is on `bag`."""
    from moves_women import BAG, SIZE, CORNERS, FROM; x, y, z = BAG; w, h, d = SIZE; net = block([x - w / 2, x - w * .2, x + w * .2, x + w / 2], y - d / 2, y + d / 2, z - h / 2, z + h / 2, .10)
    def leather(c):
        c.lay(c.all, colour, .7); light(c, .10); out = step(.3, .7, -c.LN[..., 1]); low = z + .02 - .20 * np.cos((c.x - x) * 2.2); c.lay(out * step(low - .02, low + .02, c.z), colour * 1.12, rise=.04); c.col = c.col * (1 - .3 * out * band(low - .07, low, c.z, .02))[..., None]
        c.lay(out * (1 - step(.07, .10, np.hypot(c.x - x, c.z - low - .04))), rgb(214, 180, 104), .5, .04)
    m.add('bag', net, solid('bag'), leather, flat=2, fine=1.); top = []
    for q in ((.30, -1.10, 11.60), (.10, -1.04, 11.98), (-.16, -1.04, 12.02), (-.44, -1.08, 11.72), (-.62, -1.14, 11.30)): p, n = m.body.near(V(*q)); top.append((p + n * .10, n))
    own = way('handbag') == 'handbag'; P, N, S = [], [], []; out = V(0, -1, 0)
    for e, mid in ((0, 'load'), (1, 'other')):          # each half from the bag up to where it leaves the shoulder
        R = []
        for t in (0, .14, .28, .42, .56, .70, .84, 1.): b = step(0., .45, t); R.append((CORNERS[e] + (FROM[e] - CORNERS[e]) * t, unit(out * (1 - t) + (V(.5, -.9, 0) if e == 0 else V(-.5, -.9, 0)) * t), {mid: b * (1 - step(.55, 1., t)), 'bag': 1 - b, 'chest': step(.55, 1., t)} if own else {'bag': 1 - step(.8, 1., t), 'chest': step(.8, 1., t)}))
        R = R + [(p, n, {'chest': 1.}) for p, n in top] if e == 0 else R[::-1]; P += [r[0] for r in R]; N += [r[1] for r in R]; S += [r[2] for r in R]
    p, n = np.array(P), np.array(N); t = unit(np.gradient(p, axis=0)); v = np.cross(unit(n), t) * .075; names = 'chest', 'bag', 'load', 'other'; net = np.array([[q - k - e * .02, q + e * .05, q + k - e * .02] for q, k, e in zip(p, v, n)])
    m.add('strap', net, goes_with(net, np.repeat(np.array([[s.get(b, 0) for b in names] for s in S])[:, None], 3, 1), names), plain(strap, .8), loop=False, fine=.8, inside=(0, 0, 10.))
def flowing(p, long=.32, share=.5):
    """Long hair whose ends fall in locks of unlike length, and the locks of each side go a little with the arm of that side: they fly with her steps, and spread when she falls."""
    N = p.net; n = N.shape[1]; a = np.arctan2(N[1, :, 1], N[1, :, 0] + .05); behind = step(.3, -.2, np.cos(a)); k = np.array([1, -.6, .5, -.9, .3, 0, 0, .2, -.7, .8, -.4])[np.arange(n) * 11 // n] * long; N[:2, :, 2] += k * (.4 + .6 * behind) - .1 * behind; N[:2, :, :2] *= (1 + .10 * np.sign(k) * behind)[:, None]; old = p.bones
    def w(P): s = share * step(12.5, 11.7, Z(P)); e = .5 + .5 * np.tanh(Y(P) * 3); out = {b: q * (1 - s) for b, q in old(P).items()}; return out | {'shoulder_l': s * e * .6, 'shoulder_r': s * (1 - e) * .6, 'arm_l': s * e * .4, 'arm_r': s * (1 - e) * .4}
    p.bones = w; return p
def lights(p, colour, k=.5, n=7.):
    """Soft lights in dark hair, lock by lock, above all round the crown: else it is one black lump from above."""
    old = p.paint
    def paint(c): old(c); t = c.v * 2 * np.pi; q = noise(np.stack([np.cos(t) * n, np.sin(t) * n, c.s * .5], -1), 1., 21); r = noise(np.stack([np.cos(t) * n * .4, np.sin(t) * n * .4, c.s * .9], -1), 1., 8); c.col = mix(c.col, colour, k * step(.42, .72, q) * (.35 + .65 * r) * (.35 + .65 * np.exp(-((c.z - 13.85) / .36) ** 2)))
    p.paint = paint; return p
def waves(p, deep=.05, k=.14):
    """Hair that lies in waves round her head."""
    old = p.paint
    def paint(c): old(c); q = np.sin(c.z * 11 + 1.6 * np.sin(c.v * 2 * np.pi * 3) + c.v * 9) * step(14.25, 13.9, c.z); c.H += deep * q; c.col = c.col * (1 + k * q)[..., None]
    p.paint = paint; return p

# ---------------------------------------------------------------- a long coat without sleeves, and cloth over head and shoulders
def below(m, p, high, gap):
    """Of a skirt under a coat only that is there which one can see: its front as far as the coat covers it, and behind a band at the hem, no higher than `high`. So nothing of it comes out through the coat."""
    a = m.gown[4] - 360; cols = np.nonzero((a < gap[0] + 30) & (a > -gap[1] - 30))[0]; i, j = cols[0], cols[-1]; n, c = p.net.shape[:2]; low = np.nonzero(p.net[:, 0, 2] < high)[0]; net, kv, at = np.concatenate([p.net, p.net[:, :1]], 1), np.r_[p.kv, 1.], p.at
    for name, r, q in (('back', low, range(0, i + 1)), ('back', low, range(j, c + 1)), ('front', range(n), range(i, j + 1))):
        b = p if name == 'front' else copy.copy(p); b.net, b.ku, b.kv = net[np.ix_(r, q)], p.ku[r], kv[q]; b.at = lambda u, v: at(u, v % 1); b.loop = False
        if b is not p: b.name, b.like = p.name + '-' + name, p.name; m.parts.append(b)
def mantle(m, to, cloth, gap=(30, 30), edge=None, out=.12, dusk=.3, name='mantle'):
    """A long coat without sleeves, open before her, over trunk and skirt, and it goes with them. gap: degrees that it stands open to her left and to her right. edge: the colour of its border."""
    net = m.gown[0]; a = np.sort(m.gown[4] % 360); a = np.r_[gap[0], a[(a > gap[0] + 9) & (a < 351 - gap[1])], 360 - gap[1]]; z_ = [11.86, 11.5, 11.05, 10.3, 9.4, 8.9, 8.5, *(z for z in net[1:, 0, 2] if z > to + .4), to]; R, S = [], []          # its corners stand over those of the skirt
    for p in [m.body] + [p for p in m.parts if p.name in ('gown', 'girdle')]:          # what it covers gives way
        P = p.net; round_her = np.degrees(np.arctan2(P[..., 1], P[..., 0])) % 360; on = step(gap[0] - 12, gap[0] + 8, round_her) * step(372 - gap[1], 352 - gap[1], round_her) * step(to - .1, to + .5, P[..., 2]) * step(11.9, 11.6, P[..., 2]); P[..., :2] -= unit(P[..., :2]) * ((.22 + .12 * (p.name == 'gown')) * on)[..., None]
        if p.name == 'gown': p.bones = goes_with(P, m.gown[2], m.gown[3]); below(m, p, to + 1.1, gap)          # each corner keeps its own share, wherever it has gone
    for z in z_ + [to + .08]:
        more = -.05 if z == z_[0] or z == to + .08 else out + .10 * step(8.6, to, z); q = [lies(m, z, x, more) for x in a]; q = [lies(m, z, a[0] + 2, more - .1)] + q + [lies(m, z, a[-1] - 2, more - .1)]; R.append([x[0] for x in q]); S.append([x[1] for x in q])
    S = np.array(S)
    for _ in range(2): S[7:-1, :3] = (S[6:-2, :3] + 2 * S[7:-1, :3] + S[8:, :3]) / 4; S[7:-1, -3:] = (S[6:-2, -3:] + 2 * S[7:-1, -3:] + S[8:, -3:]) / 4          # its front edges hang straight
    net = np.array(R)
    def paint(c):
        c.lay(c.all, camo(c, *cloth, size=.5, seed=17, k=.35)); down = step(9., 6.5, c.z); t = c.v * 2 * np.pi; c.H += .05 * down * (np.sin(t * 6 + .7 + .5 * np.sin(c.z * 1.1)) + .5 * np.sin(t * 11 + 2)); drape(c, .03, .9, (1, 1, .35), 17); folds(c, c.p.lu * .28, .6, 6, .035, .14, .8, (-.5, .5), seed=19)
        c.col = c.col * (1 - dusk * step(8., to, c.z))[..., None]; e = np.minimum(np.minimum(c.t, c.p.lv - c.t), c.p.lu * c.row(len(z_) - 1) - c.s)
        if edge is not None: c.lay(step(.30, .27, e), edge, .9, .03)
        else: seam(c, e - .22, .03, .02, .12)
    return m.add(name, net, goes_with(net, np.array(S), ALL), paint, loop=False, inside=(0, 0, 8.), fine=.9)
def cloth_paint(cloth, hem=None, seed=3):
    def paint(c):
        c.lay(c.all, camo(c, *cloth, seed=seed, k=.5)); drape(c, .04, 1.1, (1, 1, .6), seed + 2); hem is not None and c.lay(step(.24, .21, c.p.lu - c.s) if c.p.loop else step(.24, .21, np.minimum(c.p.lu - c.s, np.minimum(c.t, c.p.lv - c.t) + .12)), hem, .9, .015)
    return paint
W_SHOULDERS = chain(('chest',), ('neck', Z, 11.7, 12.2), ('head', Z, 12.2, 12.7))
def W_CAPE(P):
    """As the shoulders' cloth, and at its sides half with the shoulders, and where it lies on the upper arm half with that."""
    k = .6 * step(.9, 1.5, np.abs(Y(P))); arm = .25 * step(1.3, 1.95, np.abs(Y(P))); out = {b: w * (1 - k) * (1 - arm) for b, w in W_SHOULDERS(P).items()}
    for s, on in (('l', Y(P) > 0), ('r', Y(P) <= 0)): out['shoulder_' + s] = k * (1 - arm) * on; out['arm_' + s] = arm * on
    return out
def head_cloth(m, cloth, front=13.88, breast=10.7, back=10.9, hem=None, out=.24, name='cloth', shoulders=True):
    """Cloth laid over her head and round her neck, that lies on breast and shoulders. breast, back: how far down it hangs there. Without `shoulders` it is laid over her head alone, and her neck is free: then fall() and hanging() go on from it."""
    p = hair(m, name, cut=12.40, nape=12.16, fringe=front, sweep=0., face=(38, 56), volume=1.09, turned_in=.10, thick=.05, colour=cloth[0]); paint = cloth_paint(cloth)
    def over(c):
        paint(c); k = step(14.2, 13., c.z) * step(.05, -.25, c.x) * np.sin(c.v * 2 * np.pi * 7 + .8 * c.z); c.H += .05 * k; c.col = c.col * (1 + .07 * k)[..., None]
        d = c.z - 13.75 + .85 * (c.y + .2 * np.sin(c.y * 3)); behind = step(.1, -.2, c.x); c.H += .022 * step(-.11, .11, d) * behind; c.col = c.col * (1 - .07 * behind * np.exp(-((d + .09) / .12) ** 2))[..., None]          # one end lies across the other
        if not shoulders and hem is not None: c.lay(step(.17, .14, c.s - c.p.lu * c.row(1)), hem, .9)
        c.H *= step(0, .3, c.s - c.p.lu * c.row(1)); c.open = .5
    p.paint = over; p.point = False; coarse(p, [0, 1, 3, 4, 5, 6, 8, 10], range(0, 22, 2)); N = p.net; hang = step(14.3, 12.8, N[..., 2]) * np.array([.10, -.05, .07, 0, 0, 0, 0, 0, 0, .06, -.06]); N[..., :2] *= 1 + hang[..., None]
    if not shoulders: return p
    a = np.array(round_(12)); cs = np.cos(np.radians(a)); R = []
    for z, f, b, w in ((12.66, .42, .50, .50), (12.42, .62, .66, .64), (12.16, .76, .82, .84), (11.94, .88, .94, 1.16)): R.append(ring((-.06, 0, z - .0), f, b, w, w, 2.1, a) - np.outer(.16 * np.clip(cs, 0, 1) ** 2, V(0, 0, 1)))
    low = 11.30 + np.where(cs > 0, (breast - 11.30) * np.abs(cs) ** 2, (back - 11.30) * np.abs(cs) ** 2)
    for t, o in ((.45, out + .03), (1., out), (.98, out - .2)): R.append(np.array([lies(m, 11.72 + (q - 11.72) * t, x, o + .30 * math.sin(math.radians(x)) ** 2)[0] for x, q in zip(a, low)]))
    def lies_(c): paint(c); [folds(c, c.p.lu * q, .5, 6, .022, .15, 1.1, (-.4, .4), seed=s) for q, s in ((.35, 4), (.7, 9))]; seam(c, c.p.lu * c.row(5) - c.s - .14, .025, .015, .08)
    def over_hem(c): lies_(c); hem is not None and c.lay(step(.30, .27, c.p.lu * c.row(5) - c.s), hem, .9, .02)
    m.add(name + '-shoulders', np.array(R), W_CAPE, over_hem, fine=.9); return p
def fall(m, cloth, to, wide=(.95, .86, .80, .74), hem=None, out=.22, name='fall', hood='cloth', tip=.0):
    """What of the cloth hangs down her back. It begins as the back of the hood itself, a little over it, and goes on down over the shoulders in the same folds: so the hood flows into it and nothing begins below the hood. wide: half its width on the way down; tip: how much lower its middle hangs."""
    H = m.part(hood).net; way_ = np.degrees(np.arctan2(H[3, :, 1], -H[3, :, 0] - .05)); order = np.argsort(way_); u = np.linspace(-1, 1, 7); back_ = lambda P: np.stack([np.interp(u * 84, way_[order], P[order, k]) for k in range(3)], 1); c0 = V(-.05, 0, 0); R, S = [], []; n = len(wide); fold = np.cos(u * 2 * np.pi * 1.5) * .07
    over = lambda q, k: c0 + (q - c0) * V(k, k, 1); head_ = lambda P: np.stack([W_SHOULDERS(P).get(b, np.zeros(len(P))) for b in ALL], 1)
    for i, k in ((3, 1.02), (2, 1.035)): P = over(back_(H[i]), k); R.append(P); S.append(head_(P + V(0, 0, 9)))
    edge_ = back_(H[1]); P = edge_ * V(0, 1.02, 1) + np.outer(-np.sqrt(np.clip(1 - (u * .93) ** 2, 0, 1)) * 1.06 - .02, V(1, 0, 0)); P[:, 0] -= fold * .5; R.append(P); S.append(head_(P))
    under = [p for p in m.parts if p.name == hood + '-shoulders']; hem_ = under[0].net[-2, :, 2].min() - .05 if under else 99; z_ = np.r_[11.72, 11.22, np.linspace(11.22, to, n)[1:]]; w_ = np.interp(z_, np.linspace(11.72, to, n)[::-1], wide[::-1])          # over the shoulders' cloth, further out as long as that is below it
    for i, (z, w) in enumerate(zip(z_, w_)):
        a = [math.degrees(math.asin(np.clip(x * w / 1.42, -1, 1))) for x in u]; row = [lies(m, min(z, 11.3) - tip * (1 - abs(x)) * (11.72 - z) / (11.72 - to), 180 - q, max(out, (.36 + .22 * math.sin(math.radians(q)) ** 2) * (z > hem_ - .25)) + f) for x, f, q in zip(u, fold, a)]; P, W = np.array([q[0] for q in row]), np.array([q[1] for q in row])
        if z > 11.3: P = np.stack([-(1.30 if under else 1.36) * np.sqrt(1 - (u * w / 1.75) ** 2) + (.40 if under else .22) * np.abs(u) ** 3 - fold * .8, u * w, np.full(len(u), z) + .10 * np.abs(u) ** 2], 1); W = head_(P)
        R.append(P); S.append(W)
    net = np.array(R); paint = cloth_paint(cloth, None)
    def hang(c): paint(c); q = np.sin(c.v * 2 * np.pi * 3 + .5 * c.s + .6); k = step(12.9, 11.6, c.z); c.H += .05 * q * k; c.col = c.col * (1 + .07 * q * k)[..., None]; e = np.minimum(c.p.lu - c.s, np.minimum(c.t, c.p.lv - c.t) + 9 * step(11.2, 11.7, c.z)); c.lay(step(.20, .17, e), cloth[2] if hem is None else hem, .9, .015); c.open = .5
    return m.add(name, net, goes_with(net, np.array(S), ALL), hang, loop=False, inside=(0, 0, 11.), fine=.95)
def hanging(m, cloth, way, side=1, wide=.34, out=.14, name='end', hood='cloth', hem=None):
    """An end of the cloth over her head that comes down beside her cheek, over the collar bone, and lies on breast, coat and skirt: way: (height, degrees round her), from the breast down. side: 1 her left, -1 her right. It begins under the edge of the hood."""
    H = m.part(hood).net; a = np.degrees(np.arctan2(H[1, :, 1] * side, H[1, :, 0] + .05)); order = np.argsort(a); u = np.linspace(0, 1, 4); R, S = [], []; head_ = lambda P: np.stack([W_SHOULDERS(P).get(b, np.zeros(len(P))) for b in ALL], 1)
    for i, k in ((2, .95), (1, .96)): P = np.stack([np.interp(56 + 44 * u, a[order], H[i][order, q]) for q in range(3)], 1) * V(k, k, 1); R.append(P); S.append(head_(P + V(0, 0, .3)))
    for z, x, y, w in ((12.24, .50, .52, .46), (11.84, .74, .62, .48)): P = np.stack([x - u * .30 - .05 * np.cos(u * 9), side * (y + (u - .3) * w), np.full(4, z) - .06 * u], 1); R.append(P); S.append(head_(P))
    for z, b in way: q = [lies(m, z + .06 * e, side * (b + e * math.degrees(wide) * .5), out + d) for e, d in ((-1, -.03), (-.35, .07), (.3, 0), (1, .04))]; q = q if z < 11 else [(p + V(.06, 0, .04), w) for p, w in q]; R.append([x[0] for x in q]); S.append([x[1] for x in q])
    net = np.array(R); paint = cloth_paint(cloth)
    def hang(c): paint(c); q = np.sin(c.v * 2 * np.pi * 1.6 + .5 * np.sin(c.s * 1.3)); c.H += .05 * q; c.col = c.col * (1 + .07 * q)[..., None]; e = c.p.lu - c.s; on = np.maximum(band(.16, .30, e, .012), band(.40, .46, e, .012)) if hem is not None else 0 * e; c.lay(on, hem, .9, .01); seam(c, np.minimum(c.t, c.p.lv - c.t) - .05, .02, .012, .10)
    return m.add(name, net, goes_with(net, np.array(S), ALL), hang, loop=False, inside=(0, 0, 11.), fine=.9)
