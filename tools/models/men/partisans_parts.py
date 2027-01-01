# What the people of the campaign have who are neither army nor townspeople: a long belted coat that goes over both legs, a peaked hood with a cloth that falls to a point before and behind, a sash, leaner limbs, hands closed for good round a grip, short guns. Each takes the man `m`, as the functions of body.py do.
#
# They are seen seldom and from far, so all of it has about half the faces of an army's men: torso, arms, legs, low_boots and lean_hands stand in the place of trunk, sleeves, trousers, boots and hands.
import copy
from body import *
from gla_heroes_parts import W_OVER, sided
from weapons import grip_and_magazine, gunmetal, stout
import lotus_parts as lotus

def over(part, more):
    """More paint on what a part has already."""
    old = part.paint; part.paint = lambda c: (old(c), more(c)); return part
def tint(c, colour, mask, rise=0., rough=.9):
    """A soft patch of a colour; 'army': the army's."""
    army = isinstance(colour, str); c.lay(mask, ARMY if army else colour, rough, rise, team=army)

def along(c, axis):
    """How far down a limb each point lies, by the rows of its net: bands that follow it keep straight edges where the cloth folds."""
    return np.interp(c.u, c.p.ku, c.p.net[..., axis].mean(1))

# ---------------------------------------------------------------- the lean man
def torso(m, paint=None, lean=1., fine=.95):
    """The upper half of a coat or a shirt, closed below: nobody sees under it."""
    a = np.array(round_(14)); s = np.abs(np.sin(np.radians(a))) ** 3; R = []
    for z, x, f, b, w, low in [(7.0, 0, .30, .42, .55, 0), (7.5, 0, .84, .96, 1.36, 0), (8.2, -.01, .98, 1.10, 1.50, 0), (8.75, -.03, .94, 1.02, 1.44, 0), (9.3, -.05, 1.00, 1.00, 1.42, 0), (10.1, -.08, 1.13, 1.06, 1.49, 0), (10.9, -.10, 1.10, 1.08, 1.55, -.12), (11.5, -.11, .92, 1.0, 1.42, -.55), (11.86, -.12, .70, .78, 1.16, -.12), (12.08, -.10, .56, .62, .74, 0), (12.34, -.06, .50, .54, .54, 0)]: R.append(ring((x, 0, z), f * lean, b * lean, w * lean, w * lean, 2.3, a, low * s))
    def cloth(c):
        m.cloth(c); drape(c, .04); at = lambda z: c.p.lu * np.interp(z, c.p.net[..., 2].mean(1), c.p.ku); folds(c, at(9.5), .5, 7, .05, .14, .9, (-.5, .5), seed=4); folds(c, at(10.6), .6, 7, .04, .16, .9, (-.7, .7), seed=8); paint and paint(c)
    m.body = m.add('trunk', np.array(R), W_TRUNK, cloth, fine=fine); return m.body
WRIST = (4.52, 4.74), (5.02, 5.24), (5.60, 5.82)
def arms(m, loose=1., until=5.98, name='sleeve', fine=.95):
    """Both sleeves. until < 5: they end there, hemmed, and `m.forearms` go on. A band between two of their rows, as WRIST has them, keeps its straight edges when the arm twists."""
    R = [(1.0, .46, .47, .50, .50), (1.5, .72, .74, .80, .77), (1.72, .72, .73, .79, .76), (1.95, .71, .71, .77, .73), (2.65, .64, .64, .67, .67), (3.35, .58, .58, .60, .62), (4.1, .56, .54, .53, .67), (4.52, .57, .57, .57, .62), (4.74, .57, .57, .58, .60), (5.02, .55, .55, .56, .57), (5.24, .54, .54, .55, .55), (5.60, .52, .52, .54, .53), (5.82, .51, .51, .53, .52), (5.98, .40, .40, .42, .42)]
    R = [(y, *(r * (1 + (loose - 1) * step(1.5, 2.5, y)) for r in q)) for y, *q in R if y <= until]
    if until < 5.5: y, *q = R[-1]; R = R[:-1] + [(until - .22, *q), (until, *(r + .03 for r in q)), (until - .04, *(r * .70 for r in q))]
    net = crumple(limb([((-.05, y, 11.45 + .05 * step(2.4, 1.4, y)), *q, 2.) for y, *q in R], round_(9), ((0, 0, 1), (1, 0, 0))), 1, [(3.2, min(4.8, until - .3), .035)], 2)
    def paint(c): m.cloth(c, 5); drape(c, .03, stretch=(1, .45, 1)); folds(c, 3.1, .55, 6, .05, .15, .75, (-.55, .55), (.45, 1.0), 2); folds(c, 2.0, .6, 4, .035, .17, .9, (-.9, .9), seed=9); folds(c, 4.4, .5, 4, .035, .15, .8, (-.6, .6), seed=7)
    return m.add(name, net, W_ARM, paint, both=True, fine=fine)
def legs(m, loose=1., low=2.5, fine=.9, slim=False, hem=None, seat_=False):
    """Two legs, down into boots that begin at `low`. slim: stockings that follow calf and ankle. hem: from, to: an even band there, for paint. seat_: nothing hangs over them: each goes up over its half of the seat to below the belt."""
    R = [(0, 8.0, .72, .84, .66, .60), (0, 7.2, .84, .92, .82, .72), (.05, 5.9, .78, .80, .77, .70), (.07, 4.8, .70, .67, .68, .66), (.07, 4.15, .68, .60, .65, .62)]
    if slim: R += [(.04, 3.5, .54, .66, .56, .55), (.0, 2.6, .46, .62, .50, .49), (-.03, 1.8, .40, .47, .42, .41), (-.04, 1.1, .38, .43, .38, .38)]
    else: R += ([(.05, 3.5, .63, .70, .64, .62)] if hem is None else [(.05, hem[1], .64, .69, .65, .63), (.04, hem[0], .64, .69, .65, .63), (.03, hem[0] - .05, .58, .63, .59, .57)]) + [(-.01, low + .55, .62, .72, .64, .62)] * (hem is None) + [(-.03, low - .05, .48, .56, .50, .48), (-.03, low - .35, .46, .52, .46, .44)]
    turn = round_(9); net = crumple(limb([((x, .8, z), *(r * (1 + (loose - 1) * step(8, 6.5, z)) for r in q), 2.1) for x, z, *q in R], turn, ((1, 0, 0), (0, 1, 0))), 2, [(2.6 if hem is None else hem[1] + .2, 5.2, .02)], 5)
    if seat_:          # a line from the middle of the thigh comes out of the trunk, and the cloth lies a little outside of that; in the middle it goes under
        G = m.body.at(np.linspace(0, 1, 260), np.linspace(0, 1, 240, endpoint=False)); up = []; C = V(0, .62)
        for z, off in ((8.44, .03), (8.05, .07), (7.62, .09)):
            q = G[np.abs(G[..., 2].mean(1) - z).argmin()][:, :2] - C; ring_ = []
            for w in np.radians(turn): d = V(np.cos(w), np.sin(w)); far = q @ d; hit = np.where((far > 0) & (np.abs(q @ V(-d[1], d[0])) < .12), far, 0).max() + off; hit = min(hit, .58 / max(-d[1], .01)); ring_.append((*(C + d * hit), z))
            up.append(ring_)
        net = np.concatenate([np.array(up), net[1:]])
    def paint(c): m.cloth(c, 7); drape(c, .04); z = -c.z; folds(c, -4.3, .6, 6, .05, .16, .8, (-.5, .5), (-.25, .25), 3, z); hem is None and not slim and folds(c, -2.9, .6, 4, .03, .19, 1.1, (-.3, .3), None, 8, z); folds(c, -6.3, .8, 5, .04, .19, 1.0, (-.9, .9), None, 5, z)
    m.leg = m.add('trouser', net, W_LEG, paint, both=True, fine=fine); return m.leg
def low_boots(m, top=2.5, paint=None, size=1., fine=.9, toe=0., wound=False):
    """Boots without laces: a shaft up to `top`, whose rim lies close to the leg, and a foot with a sole. toe: how much lighter the leather is worn there. wound: no shaft: `puttees` come in its place."""
    L = m.look; net = limb([((-.04, .8, top - .04), .48, .55, .50, .48, 2.1), ((-.04, .8, top), .60, .67, .62, .60, 2.1), ((-.05, .79, max(1.75, top - .9) if top > 2 else .6 * top + .44), .54, .62, .55, .53, 2.1), ((-.04, .78, 1.1), .60, .62, .52, .51, 2.1), ((-.05, .78, .74), .50, .56, .45, .44, 2.1)], round_(8), ((1, 0, 0), (0, 1, 0)))
    def shaft(c): c.lay(c.all, L['leather'], .8); folds(c, c.p.lu * .6, .4, 4, .04, .10, .8, (-.2, .2), seed=3); c.lay(1 - step(.16, .19, c.s - c.p.lu * c.row(1)), L['leather'] * .82, rise=.03); c.col = c.col * (1 - .6 * step(c.row(1), c.row(0), c.u))[..., None]; paint and paint(c)
    R = []
    for x, w, h in [(-.97, 0, .2), (-.92, .38, 1.0), (-.42, .56, 1.38), (.16, .57, 1.40), (.72, .63, 1.06), (1.40, .67, .86), (1.84, .50, .68), (2.02, 0, .2)]:
        x, w, h = x * (size if x > 0 else 1), w * size, h * (.5 + .5 * size); R.append([(x, 0, h)] * 8 if not w else [(x, y, z) for y, z in [(-w * 1.05, .0), (-w * 1.08, .25), (-w * .90, h * .70), (-w * .44, h), (w * .44, h), (w * .90, h * .70), (w * 1.08, .25), (w * 1.05, .0)]])
    def foot(c):
        c.lay(c.all, L['leather'], .8); k = c.p.kv; c.lay(1 - step(k[1] - .004, k[1] + .010, c.v) * (1 - step(k[6] - .010, k[6] + .004, c.v)), L['sole'], .9); x = c.a - .2; w = c.y - .78; seam(c, np.where(c.z > .32, x - 1.20 + w * w * .9, 9), .03); seam(c, np.where(c.z > .32, x + .35 + (c.z - .6) * .25, 9), .03); c.col = c.col * (1 - .22 * step(.60, .30, c.z) - .10 * step(.3, 1, cloud(c.P, 1.2, 5, 2)))[..., None]
        if toe: c.col = c.col * (1 + toe * step(.7, 1.45, x) * step(.34, .62, c.z) * (.75 + .5 * cloud(c.P, .5, 8, 2)))[..., None]
        paint and paint(c)
    if not wound: m.add('shaft', net, W_LEG, shaft, both=True, fine=fine)
    return m.add('foot', np.array(R) @ about('z', 5).T + V(.2, .78, 0), W_FOOT, foot, both=True, flat=2, point=False, fine=fine)
def astride(m, by, parts=('trouser', 'shaft', 'foot')):
    """He stands with his legs apart, in every movement: what is made of his legs leans outwards, `by` at the ground."""
    for p in parts: N = m.part(p).net; N[..., 1] += by * np.clip((7.8 - N[..., 2]) / 6.6, 0, 1)
    m.apart = by
def as_before(p):
    """Its paint goes on as if it lay where it does now, wherever its net is moved afterwards: eyes and seams are painted at a height."""
    was, old = copy.copy(p), p.paint; was.net = p.net.copy()
    def paint(c): q = Canvas(was, c.h, c.w); old(q); [setattr(c, k, getattr(q, k)) for k in ('col', 'team', 'rough', 'H', 'glow', 'open')]
    p.paint = paint
def bowed(m, ahead=.3, down=.25):
    """Head and neck carried low before him, with all that is made of them so far."""
    for p in m.parts:
        if p.name in ('hood', 'mask', 'cowl') or p.name.startswith('head'): as_before(p); N = p.net; k = step(11.7, 12.9, N[..., 2]); N[..., 0] += ahead * k; N[..., 2] -= down * k
def puttees(m, colour='army', low=1.05, high=3.06, n=5):
    """Cloth wound round ankles and shins, close to the leg, over shoes (low_boots with wound=True); the trouser leg falls over its upper end. 'army': in the army's colour."""
    R = [((-.02, .8, high), .50, .58, .52, .50, 2.1), ((-.03, .8, high - .5), .56, .66, .58, .56, 2.1), ((-.05, .79, 1.95), .50, .60, .52, .50, 2.1), ((-.05, .78, 1.30), .46, .52, .45, .44, 2.1), ((-.04, .78, low), .54, .56, .48, .47, 2.1), ((-.05, .78, .74), .48, .54, .44, .43, 2.1)]
    def wound(c): tint(c, colour, c.all); q = ((c.z - low) / (high - low) * n + .9 * c.v) % 1; c.H += .05 * q; c.col = c.col * (1 - .32 * step(.22, .0, q) + .06 * q)[..., None]; drape(c, .02, 1.2)
    return m.add('shaft', limb(R, round_(9), ((1, 0, 0), (0, 1, 0))), W_LEG, wound, both=True, fine=.9)
def lean_hands(m, colour=None, cuff=False):
    """Bare hands, or with `colour` gloves (cuff: that go over the sleeve); three skins each, as in body.py: palm with three fingers, index finger, thumb."""
    glove = colour is not None; back = colour if glove else m.look['skin']; w0 = 1.42 if cuff else .80; N = []
    for y, z, x0, x1, t, w in [(5.62, 11.45, -.36, .28, .34, w0), (6.06, 11.45, -.32, .24, .25, w0 if cuff else 1.), (6.32, 11.43, -.41, .30, .22, 1.), (6.92, 11.40, -.46, .40, .19, 1.), (7.06, 11.38, -.45, .12, .16, 1.), (7.46, 11.32, -.45, .12, .145, 1.), (7.86, 11.20, -.41, .09, .11, 1.)]:
        m_ = (x0 + x1) / 2; x = [x0 - .03, x0 + .10, m_, x1 - .10, x1 + .03, x1 - .10, m_, x0 + .10]; h = [0, .78, 1, .78, 0, -.78, -1, -.78]; N.append([(m_ + (a - m_) * w, y, z + t * b * w) for a, b in zip(x, h)])
    N.append([tuple(np.mean(N[-1], 0) + V(0, .07, -.02))] * 8)
    def skin(c):
        c.lay(c.all, back, .85); below = step(.45, .8, -c.LN[..., 2]); c.open = 0 if glove else .2; c.col = mix(c.col, back * (.80 if glove else .9), below * .7)
    def palm(c):
        skin(c); [seam(c, np.where(c.y > 6.98, c.x - x, 9), .035, .03, .22) for x in (-.27, -.07)]; [seam(c, np.where(c.LN[..., 2] > 0, c.y - y, 9), .05, .015, .10) for y in (7.06, 7.49)]
        if cuff: seam(c, c.y - 6.10, .05, .03, .15)
    def finger(c): skin(c); [seam(c, c.y - y, .05, .015, .12) for y in (7.06, 7.49)]
    m.add('palm', np.array(N), W_FIST, palm, both=True)
    m.add('index', pipe([(.26, 6.82, 11.40), (.26, 7.06, 11.39), (.26, 7.48, 11.33), (.24, 7.88, 11.19)], [.14, .145, .14, .10], 5, close=(False, True), turn=30), W_INDEX, finger, both=True)
    m.add('thumb', pipe([(.18, 6.24, 11.34), (.36, 6.46, 11.23), (.47, 6.90, 11.08), (.45, 7.12, 11.02)], [.17, .18, .15, .11], 5, close=(False, True), turn=30), solid('thumb_l'), finger, both=True)
def grasping(m, fist=.95, index=.75):
    """His hands stay closed as round a grip, whatever he does, also in movements in which they are open."""
    bend = lambda a: about('x', -a)          # the left one's fingers go down
    def closed(part, chain_):
        """The corners of a part where its bones are after so many degrees at each of their joints."""
        W = part.bones(part.net.reshape(-1, 3)); M = {'hand_l': np.eye(4)}; before = 'hand_l'
        for bone, degrees, R in chain_: p = REST[bone][:3, 3]; M[bone] = M[before] @ place(p) @ place((0, 0, 0), R @ bend(degrees)) @ place(-p); before = bone
        P = part.net.reshape(-1, 3); part.net = sum(np.broadcast_to(w, len(P))[:, None] * move(M[b], P) for b, w in W.items()).reshape(part.net.shape); part.bones = solid('hand_l')
    E = np.eye(3); closed(m.part('palm'), [('fist_l', fist * 78, E), ('fist2_l', fist * 78, E)]); closed(m.part('index'), [('index_l', index * 78, E), ('index2_l', index * 78, E)]); closed(m.part('thumb'), [('thumb_l', fist * 42, about('z', fist * 12))])

# ---------------------------------------------------------------- the same for a woman, by proportion (lotus_parts.py)
def her(m, part, *a, **k):
    """One of arms, legs, low_boots and lean_hands on her limbs."""
    f = {arms: lotus.slim_arm(1.06, .9, True), legs: lotus.round_leg((2., .74), (3.3, .76), (5., .78), (7., .84), (8., .80)), lean_hands: lotus.round_arm((5.5, .74), (6.1, .74), (8., .80))}.get(part, lambda N: np.stack([N[..., 0] * .80, .8 + (N[..., 1] - .8) * .78, N[..., 2]], -1) if np.ptp(N[..., 0]) < 2 else np.stack([-.40 + (N[..., 0] + .5) * .74, .8 + (N[..., 1] - .8) * .64, N[..., 2] * np.where(N[..., 2] > .3, .88, 1)], -1))
    return lotus.finer(m, f, lambda: part(m, *a, **k))
def her_torso(m, paint, fine=1., **numbers):
    """A bodice, closed below, and above round her neck."""
    a = np.array(round_(14)); F = lotus.form(**numbers); R = [ring((cx, 0, z), f, b, w, w, n, a) - V(0, 0, 1) * (d * np.abs(np.sin(np.radians(a))) ** 3)[:, None] * -1 for z, cx, f, b, w, n, d in [F[i] for i in (0, 1, 3, 6, 8, 9, 10, 11, 12, 13, 14, 15)] + [(12.0, -.08, .26, .32, .30, 2., 0)]]
    def cloth(c): m.cloth(c); drape(c, .03); paint(c)
    m.body = m.add('trunk', np.array(R), W_TRUNK, cloth, fine=fine); return m.body

def caps(m, colour, colour2=None, wide=.10, long=.46):
    """The short sleeves of a waistcoat: a fold of its cloth over each shoulder that stands off from the arm at its edge, dark inside. 'army': in the army's colour."""
    R = [ring((-.05, y, 11.45 + lift), r, r * 1.04, r * 1.06, r * .96, 2., round_(11), axes=((0, 0, 1), (1, 0, 0))) for y, r, lift in ((1.02, .54, .0), (1.36, .665, .0), (1.70, .67, .0), (1.70 + long, .60 + wide, -.03), (1.68 + long, .55 + wide, -.03), (1.50 + long * .6, .50, -.02))]
    def paint(c): tint(c, colour, c.all); q = np.sin(c.v * 2 * np.pi * 7); c.H += .05 * q * step(.15, .5, c.u); c.col = c.col * (1 - .25 * step(.1, -1, q) * step(.1, .5, c.u))[..., None]; c.lay(step(c.row(4) - .004, c.row(4) + .01, c.u), rgb(40, 26, 26)); d = np.abs((c.u - c.row(3)) * c.p.lu + .12); colour2 is not None and c.lay(1 - step(.05, .07, d), colour2, .9, .02)
    N = m.part('sleeve').net; k = 1 - .16 * step(1.70 + long, 1.55, N[..., 1]); N[..., 0] = -.05 + (N[..., 0] + .05) * k; N[..., 2] = 11.45 + (N[..., 2] - 11.45) * k          # the shirt below it stays below it
    return m.add('cap', np.array(R), W_ARM, paint, both=True, fine=.95)
def her_collar(m, cloth, high=12.42, open_=34):
    """The turned-down collar of her shirt: close round the neck, over the edge of the waistcoat, open before her."""
    a = np.linspace(open_, 360 - open_, 13); c_, s_ = np.cos(np.radians(a)), np.sin(np.radians(a)); tip = np.exp(-((np.abs(a - 180) - (180 - open_)) / 22) ** 2); R = [np.stack([-.08 + f * c_ + .10 * tip, w * s_, np.full(13, z) - low * tip - .10 * (c_ > 0) * c_], 1) for f, w, z, low in ((.34, .34, 12.10, .1), (.41, .42, high, .22), (.47, .49, high + .02, .24), (.66, .76, 12.08, .42), (.64, .72, 12.02, .42))]
    return m.add('collar', np.array(R), W_NECK, lambda c: (c.lay(c.all, cloth), drape(c, .03, 1.3), seam(c, c.p.lu - c.s - .16, .025, .02, .12)), loop=False, fine=1.0, inside=(-.08, 0, 12.1))
LOOSE = sides(13, 26, 37, 46, 56, 70, 88, 104, 119, 134, 149, 165)
def loose_hair(m, to=10.3, cut=11.7, fringe=13.62, name='hair'):
    """Long hair that hangs loose: parted in the middle, round her face down to her shoulders, behind down her back to `to`, where it lies on her clothes and ends in single locks, none as long or as wide as the next."""
    was, lotus.LOCKS = lotus.LOCKS, LOOSE; p = lotus.hair(m, name, cut=cut, nape=to, fringe=fringe, sweep=0., face=(44, 62), volume=1.03, turned_in=0., thick=.10, bones=chain(('chest',), ('neck', Z, 11.5, 12.2), ('head', Z, 12.2, 13.0)), fine=1.05); lotus.LOCKS = was; C = m.look['hair']
    N = p.net; s = np.abs(np.array(LOOSE)); F = np.array([CREASES[j % 24] for j in range(len(s))]); U = np.linspace(0, 1, 60); G = m.body.at(U, np.linspace(0, 1, 60, endpoint=False)).reshape(-1, 3); B = G[G[:, 0] < -.1]
    def lies(q, out):
        """Below the neck hair lies on her clothes, so far off."""
        k = step(12.1, 11.3, q[2])
        if q[0] < -.3: q[1] *= 1 - .34 * step(11.9, 10.3, q[2]); g = B[((B - q) ** 2 * V(0, 1, 1)).sum(-1).argmin()]; q[0] += k * (g[0] - out - q[0])          # behind it falls straight down
        elif q[2] < 12.1 and q[0] < .5: g = G[((G - q) ** 2 * V(1, 1, 3)).sum(-1).argmin()]; d = unit(V(q[0] + .08, q[1], 0)); r0 = np.hypot(g[0] + .08, g[1]) + out; q[:2] = q[:2] * (1 - k) + (d[:2] * r0 - V(.08, 0)) * k; q[1] *= 1 - .25 * step(11.3, 10.2, q[2])
        return q
    for i in range(len(N)):
        for j in range(N.shape[1]): N[i, j, 2] += (.05 * F[j] + .10) * (i < 2) * (s[j] > 50); lies(N[i, j], (.09 + .04 * F[j]) if i else .02)
    near_ = s < 50
    for i, k in ((0, 1), (1, 1), (2, .8), (3, .5), (4, .2)): N[i, near_, 2] += k * np.interp(s[near_], [0, 13, 26, 37, 46], [.36, .22, .08, .0, -.05])
    def hair(c, t, k=0.):          # strands of unlike brightness, which the light round the crown crosses; seed by seed broad locks, then fine ones
        q = lambda a, l: np.stack([np.cos(t) * a, np.sin(t) * a, c.s * l + k], -1); n, f = noise(q(4.2, .22), 1., 4), noise(q(11., .30), 1., 7); far = step(14.34, 14.05, c.z); c.lay(c.all, C, .75)
        c.H += far * (.08 * (n - .5) + .03 * (f - .5)); c.col = c.col * (.86 + far * (.52 * (n - .42) + .34 * (f - .5)))[..., None]; c.glow += ((.11 * np.exp(-((c.z - 13.86 - .10 * n) / .15) ** 2) + .05 * np.exp(-((c.z - 11.75 - .2 * n) / .3) ** 2) * step(0, -.5, c.x)) * (.3 + 1.1 * f))[..., None] * V(1, .78, .60)
    def paint(c): hair(c, c.v * 2 * np.pi); way = np.exp(-(c.y / .035) ** 2) * step(.0, .2, c.x) * step(13.6, 13.75, c.z); c.H -= .05 * way; c.col = c.col * (1 - .45 * way - .30 * step(.14, .0, c.s - c.p.lu * c.row(1)) * (c.x < .3))[..., None]
    p.paint = paint; K = p.at(U, np.linspace(0, 1, 90, endpoint=False)); K = K[K[..., 0] < .1]
    for i, (y, wide, long) in enumerate(((-.42, .12, .20), (-.26, .16, .50), (-.08, .15, .28), (.10, .17, .62), (.28, .15, .36), (.42, .11, .14))):          # the locks at its end
        R = []
        for t, w in ((0., .5), (.35, 1.), (.72, .8), (1., 0.)):
            z = to + 1.1 - t * (1.0 + long); q = V(-1, y * (1 - .15 * t), z); g = K[((K - q) ** 2 * V(.2, 3, 3)).sum(-1).argmin()]; q[0] = g[0]; z > to + .15 or lies(q, .10); n = unit(V(q[0], q[1] * .8, 0)); v = V(n[1], -n[0], 0); R.append([q - v * w * wide - n * .03, q + n * .07 * (w > 0), q + v * w * wide - n * .03])
        m.add(f'lock{i}', np.array(R), p.bones, lambda c, i=i: hair(c, c.v * 1.3 + i, i * 3.), loop=False, fine=.9, inside=(0, 0, 10.6))
    return p

# ---------------------------------------------------------------- the coat
def girdle(m, z, a, off=0.):
    """A ring round the trunk at the height z, `off` away from it, its points at the angles a."""
    G = m.body.at(np.linspace(0, 1, 160), np.linspace(0, 1, 120, endpoint=False)); i = np.abs(G[..., 2].mean(1) - z).argmin(); q = G[i, :, :2]; t = np.degrees(np.arctan2(q[:, 1], q[:, 0])); k = np.argsort(t); r_ = np.interp(np.asarray(a, float), t[k], np.hypot(*q.T)[k], period=360) + off; c = np.radians(a)
    return np.stack([np.cos(c) * r_, np.sin(c) * r_, np.full(len(c), float(z))], 1)
def W_TAILS(P):
    """From the hips down each side goes wholly with its leg, so no knee comes out of the cloth; what lies between the legs hangs from both. Below the knee the cloth before him goes half with the shin: it bends over the knee and does not stand out beyond it."""
    front = step(-.3, .6, X(P)); d = step(8.5, 6.9, Z(P)); s = step(-.42, .42, Y(P)) * (1 - front) + step(-.17, .17, Y(P)) * front; k = .55 * step(5.5, 4.0, Z(P)) * front
    return {'hips': 1 - d, 'leg_l': d * s * (1 - k), 'leg_r': d * (1 - s) * (1 - k), 'shin_l': d * s * k, 'shin_r': d * (1 - s) * k}
CREASES = (1., -.8, .7, -1.1, 1.2, -.7, .5, -.9, 1.1, -1., .8, -.6, 1.2, -1.1, .6, -.8, 1., -1.2, .7, -.9, .9, -.6, 1.1, -1.)          # how far each fold stands out or in: no two alike
def which(c): return np.interp(c.v, np.r_[c.p.kv, 1.], np.arange(len(c.p.kv) + 1))          # at which column of its net each point lies
def lined(other):
    """Paint for coat_tails: every fourth fold shows the other colour."""
    def paint(c):
        cols = len(c.p.kv); j = which(c); k = np.floor(j + .5).astype(int) % cols; near = 1 - np.abs(j - np.floor(j + .5)) * 2; c.col = mix(c.col, other, (.85 * (k % 4 == 1) * step(.05, .55, near) * step(.10, .5, c.u) * (c.u < c.row(c.p.net.shape[0] - 2)) * (.75 + .25 * cloud(c.P, .8, 4, 2))))
    return paint
def coat_tails(m, colour, to=4.6, flare=1.16, top=8.95, point=.35, name='tails', paint=None, lean=1., rows=6, cols=16, deep=.05, between=0., light_=.42, lining=.30, cleft=None, ahead=1., hem=None):
    """What of a belted coat hangs below the belt: a bell over both legs in upright folds, a little longer before him than at the sides. Below it his legs are thin: nobody sees it.
    deep: how far the folds stand out at the hem, by a part of its width; between: how far it sinks in between the legs there; light_: how bright their backs are; lining: how dark it is inside, where a cloth hangs across from leg to leg.
    cleft: before him it goes in between his legs as one deep fold, as far as this x: where a coat is laid over itself, or the pleat of a skirt. So there is cloth enough to fall between his legs when he lies there, and no board from knee to knee. ahead: how much of the flare it has before him. hem: the colour of a broad border at its end, 'army': the army's."""
    a = np.array(round_(cols)); n = rows; F = np.array(CREASES[:cols]); R = []; h = cols // 2
    if cleft is not None: a = np.r_[a[:h], [360.] * 5, a[h + 1:]]; F = np.r_[F[:h], .7, -.3, -1.2, -.3, .7, F[h + 1:]]
    cs = np.cos(np.radians(a)); cols = len(a)
    for i in range(n + 1):
        u = i / n; u = (top - 7.95) / (top - to) + (1 - (top - 7.95) / (top - to)) * (i - 1) / (n - 1) if i else 0.; k = (1 + (flare - 1) * u) * lean; P = ring((0, 0, top + (to - top) * u), (.97 + .11 * step(0, .4, u)) * (1 + (flare - 1) * u * ahead) * lean, (1.05 + .16 * step(0, .3, u)) * k, *[(1.43 + .10 * step(0, .5, u)) * k] * 2, 2.2, a)
        P[:, :2] *= (1 + deep * (.15 + .85 * u) * F)[:, None]; P[:, 0] *= 1 - between * u ** 1.5 * np.exp(-(P[:, 1] / .46) ** 2); z = P[0, 2]; P[:, 2] -= point * u * np.abs(cs) ** 3 - .9 * deep * u * F
        if cleft is not None: q = P[h:h + 5]; x = q[0, 0]; q[:, 1] = V(-.15, -.10, 0, .10, .15) * (.5 + .5 * u); q[:, 0] = x + (cleft - x) * V(0, .55, 1, .55, 0) * step(8.1, 5.2, z); q[:, 2] += .15 * u * V(0, .4, 1, .4, 0)
        R.append(P if i else girdle(m, top, a, .05))
    net = np.array(R)
    if to < 6:          # what is below it gets thinner
        for row in m.leg.net: q = row.mean(0); row[:] = q + (row - q) * (1 - .36 * band(to + .1, 8.4, q[2], .5))
        for row in m.body.net: row[:, :2] *= .90 if row[0, 2] < 8.6 else 1
    inner = [net[-1] * V(.94, .94, 1) + V(0, 0, .06)] + ([net[-1] * V(.42, .62, 1) + V(0, 0, .70)] if to < 6 else [])
    if cleft is not None:          # the lining stays inside where the fold goes in
        for I, up in zip(inner, (.06, .7)): f = up / (net[-2, 0, 2] - net[-1, 0, 2]); I[h:h + 5] = net[-1, h:h + 5] * (1 - f) + net[-2, h:h + 5] * f - V(.2, 0, 0)
    def cloth(c):
        c.lay(c.all, camo(c, *colour, size=.5, seed=17, k=.5)); down = step(.02, .45, c.u); j = which(c); i = np.floor(j).astype(int); w = .5 - .5 * np.cos((j - i) * np.pi); q = F[i % cols] * (1 - w) + F[(i + 1) % cols] * w; c.H += .05 * down * q
        c.col = mix(c.col * (1 - .30 * down * step(-.1, -1, q))[..., None], colour[1] * 1.6 + .06, down * light_ * step(.1, 1, q) * (.6 + .8 * cloud(c.P * V(1, 1, .5), .8, 9, 2))); drape(c, .03, .9, (1, 1, .35)); seam(c, c.p.lu * c.row(n) - c.s - .20, .035, .02, .10); paint and paint(c); hem is not None and tint(c, hem, band(.10, .52, c.p.lu * c.row(n) - c.s, .02), .03); inside = step(c.row(n) + .002, c.row(n + 1), c.u); c.team = c.team * (1 - inside); c.col = mix(c.col, colour[2] * lining, inside)
    whole = np.concatenate([net, inner])
    def bones(P):          # the bottom of the fold hangs more from the hips than from the legs: it stays down when they go up
        if cleft is None: return W_TAILS(P)
        on = np.array([np.linalg.norm(P[:, None] - whole[None, :, h + j], axis=-1).min(1) < 1e-4 for j in range(5)]).T; w = W_TAILS(np.where(on.any(1)[:, None], P * V(0, 1, 1) + V(1, 0, 0), P)); q = on @ V(0, .2, .45, .2, 0)
        return {k: x * (1 - q) + q * (k == 'hips') for k, x in w.items()}
    part = m.add(name, whole, bones, cloth, fine=.95); m.tails = part if to < 6 else m.tails; return part
def sash(m, colour, z=8.92, high=.62, name='sash', twist=True, thick=.24):
    """Cloth wound round the waist, where coat and tails meet. 'army': in the army's colour."""
    a = np.array(round_(14)); h = high / 2; R = np.array([girdle(m, z, a, o) + V(0, 0, d * h) for d, o in ((-1.05, -.02), (-.92, .7 * thick), (0, thick), (.92, .66 * thick), (1.05, -.04))])
    def paint(c): tint(c, colour, c.all); twist and folds(c, c.p.lu * .5, high * .45, 6, .05, .08, 1.3, (-.16, .16), seed=3); drape(c, .02, 1.3)
    return m.add(name, R, W_TRUNK, paint, fine=.95)
def sash_ends(m, colour, y=1.0, to=(6.7, 7.35), name='sash-end', x=1.6, wide=.44, seed=3):
    """A knot and the two loose ends of a sash, which hang down over the coat side by side, one longer than the other: folded lengthwise, cut slantwise, with a fringe. They go with the leg they lie on."""
    for i, low in enumerate(to):
        y0 = y + (-.14, .20)[i]; P = np.array([m.tails.near(V(x, y0 + d, z)) for z, d in zip(np.linspace(8.72, low, 5), (0, (-.05, .06)[i], (-.08, .13)[i], (-.10, .20)[i], (-.10, .25)[i]))]); p, n = P[:, 0], unit(P[:, 1]); t = unit(np.gradient(p, axis=0)); v = np.cross(n, t); R = []
        for j, (q, a, b) in enumerate(zip(p, n, v)):
            w = wide * (.34, .42, .50, .56, .58)[j] * (1, .84)[i]; lift = .05 + .06 * i; R.append([q + b * w * k + a * (lift + h) - V(0, 0, .30 * (k + 1) / 2 * (j == 4) * (1, -1)[i] + (.15 * (1 - i)) * (j == 4)) for k, h in ((-1, -.03), (-.52, .13), (-.05, .03), (.45, .15), (1, -.03))])
        def cloth(c): tint(c, colour, c.all); q = np.sin(c.v * 2 * np.pi * 2.); c.H += .03 * q; c.col = c.col * (1 - .22 * step(.0, -1, q) - .25 * step(1.0, .55, c.s) * (i == 0))[..., None]; d = c.p.lu - c.s; drape(c, .03, 1.1); c.col = c.col * (1 - .35 * step(.22, .20, d) * (.5 + .5 * np.sin(c.t * 46)) - .25 * band(.20, .28, d, .02))[..., None]
        m.add(f'{name}{i}', np.array(R), W_TAILS, cloth, loop=False, fine=1.0, inside=(0, 0, 8))
    q, n = m.tails.near(V(x, y, 8.9)); m.add(name + '-knot', pillow(q + unit(n) * .12, np.cross(unit(n), V(0, 0, 1)), (0, 0, 1), unit(n), .44, .40, .20, .12), stuck(W_TRUNK, q), lambda c: (tint(c, colour, c.all), drape(c, .05, 1.4, (1, 1, 1))), loop=False, fine=.9)
def laid(m, name, on, points, width, paint, bones, thick=.06, **k):
    """A strip that lies on the part `on`, near the points given."""
    P = np.array([on.near(V(*p)) for p in points]); p, n = P[:, 0], unit(P[:, 1]); t = unit(np.gradient(p, axis=0)); v = np.cross(n, t) * np.broadcast_to(width, (len(p),))[:, None] / 2
    return m.add(name, np.array([[q - x - a * .03, q - x + a * thick, q + a * (thick + .03), q + x + a * thick, q + x - a * .03] for q, x, a in zip(p, v, n)]), bones, paint, loop=False, **{'fine': .9, 'inside': (0, 0, points[0][2]), **k})

# ---------------------------------------------------------------- hood and mask
W_HOOD = chain(('chest',), ('neck', Z, 11.9, 12.4), ('head', Z, 12.4, 13.1))
def hood(m, cloth, hem=None, dark=.42, name='hood', peak=0., point=1.62):
    """A hood whose peak stands out over the brow, highest far back, from where it falls into the neck. cloth: 'army', or its colour; hem: the same of the border round his face. peak: so much farther ahead; point: how narrow its ridge is, 1 a round one."""
    q = np.array([0, .2, .4, .56, .7, .85, 1.]); R = []
    #    x, z of its top; x, half width, z beside the temples; the same where it goes into the collar
    rows = [(.30, 14.06, .10, .78, 13.34, .20, .60, 12.42), (.92 + peak, 14.04, .44, .90, 13.28, .66, .68, 12.26), (1.02 + peak, 14.14, .50, .99, 13.32, .70, .80, 12.14), (.78 + peak * .6, 14.36, .42, 1.04, 13.40, .52, .90, 12.10), (.32, 14.74, .04, 1.08, 13.46, .08, .94, 12.10), (-.34, 15.12, -.44, 1.04, 13.46, -.42, .92, 12.06), (-.98, 14.94, -.88, .86, 13.36, -.80, .76, 12.02), (-1.32, 14.10, -1.16, .56, 13.06, -1.04, .50, 12.0), (-1.27, 13.1, -1.19, .36, 12.7, -1.08, .32, 11.96), (-1.14, 12.45, -1.10, .05, 12.2, -1.04, .05, 11.9)]
    for i, (xt, zt, xs, ys, zs, xl, yl, zl) in enumerate(rows):
        a = np.minimum(q / .7, 1) * np.pi / 2; d = np.clip((q - .7) / .3, 0, 1); half = np.stack([xs + (xt - xs) * np.cos(a) + (xl - xs) * d, ys * np.sin(a) ** (1.12 + (point - 1.12) * step(1, 4, i)) + (yl - ys) * d, zs + (zt - zs) * np.cos(a) + (zl - zs) * d], 1); R.append(np.r_[half[::-1], half[1:] * V(1, -1, 1)])
    def paint(c):
        tint(c, cloth, c.all); c.col = c.col * (.93 + .12 * cloud(c.P, 1.0, 5, 2))[..., None]; drape(c, .06, 1.0, (1, 1, 1)); H = c.H.copy(); folds(c, c.p.lu * .58, .95, 13, .10, .17, 1.3, (-.35, .35), seed=7); k = 1 - step(c.row(5), c.row(7), c.u); c.H = H + (c.H - H) * k; c.col = c.col * (1 - .9 * np.clip(H - c.H, 0, .2))[..., None]
        t = np.abs(c.y); behind = step(.0, -1.1, c.x) * step(12.0, 12.5, c.z); q = np.sin(c.z * 5.2 + 2.2 * t * t + 1.1 * np.sin(c.y * 2.1 + .8)); sag = behind * step(14.6, 13.0, c.z); c.H += .05 * sag * q; c.col = c.col * (1 - .09 * sag * step(.4, -1, q))[..., None]; line = np.exp(-((c.y - .03) / .035) ** 2) * step(-.55, -.95, c.x) * step(12.2, 12.5, c.z); c.H -= .05 * line; c.col = c.col * (1 - .20 * line[..., None])          # behind it sags in folds, and a seam runs down from its tip
        on = band(c.row(1) - .002, c.row(2) + .55 * (c.row(3) - c.row(2)), c.u, .004)
        if hem is not None: tint(c, hem, on, .03)
        seam(c, (c.u - c.row(2) - .6 * (c.row(3) - c.row(2))) * c.p.lu, .03, .02, .12); c.col = c.col * (1 - (1 - dark) * (1 - step(c.row(1) - .03, c.row(1) + .004, c.u)))[..., None]
    return m.add(name, np.array(R), W_HOOD, paint, loop=False, fine=1.05, inside=(-.2, 0, 13.2))
def cowl(m, cloth, front=9.25, back=9.5, wide=1.42, name='cowl', border=None):
    """The cloth of a hood below the chin: a soft roll round the neck, and from there over the collar bones to a point far down before him and another behind him. It lies on the trunk."""
    a = np.array(round_(16)); s = np.abs(a - 180 * np.round(a / 180)); edge = []
    for d in a:
        r = math.radians(d); before = math.cos(r) > -.01; tip = front if before else back; k = abs(math.sin(r)) ** 1.5; side = math.copysign(1, math.sin(r)) * (abs(math.sin(r)) > .01)
        edge.append((math.copysign(1, math.cos(r)) * (1.5 - 1.5 * step(.75, 1., abs(math.sin(r)))) - .1, side * (.10 + 1.0 * k * wide) * (abs(math.sin(r)) > .01), tip + (12.10 - tip) * min(1, k * 1.12)))
    edge = np.array(edge); roll = [ring((-.06, 0, z), f, b, f, f, 2., a) for z, f, b in ((12.52, .66, .80), (12.60, .78, 1.10), (12.40, .98, 1.27))]; roll[2][:, 2] -= .22 * np.clip(np.cos(np.radians(a)), 0, 1); net = list(roll); neck = ring((-.06, 0, 12.06), .98, 1.12, 1.0, 1.0, 2., a); neck[:, 2] -= .25 * np.abs(np.cos(np.radians(a)))
    for u, off in ((0, .17), (.34, .15), (.68, .12), (.97, .10), (1., -.03)): net.append(np.array([(lambda p, q, f: (q[0] + unit(q[1]) * off) * (1 - f) + p * f)(p + (e - p) * u, m.body.near(p + (e - p) * u), step(.72, .95, abs(math.sin(math.radians(d))))) for p, e, d in zip(neck, edge, a)]))
    net = np.array(net)
    for row, off in zip(net[3:], (.18, .15, .13, .09, -.05)):          # where it lies on the arms it goes over them
        for q in row: y = abs(q[1]); d = V(q[0] + .05, 0, q[2] - 11.47); r_ = np.interp(y, [.9, 1.2, 1.5, 2.3], [.45, .66, .76, .73]) + off; r0 = np.linalg.norm(d); q += unit(d) * max(0, r_ - r0) * step(.85, 1.1, y)
    def w(P): n = step(11.95, 12.45, Z(P)); h = step(12.35, 12.75, Z(P)) * .6; out = {k: x * (1 - n) for k, x in sided(W_OVER)(P).items()}; out['neck'] = out.get('neck', 0) + n * (1 - h); out['head'] = n * h; return out
    def paint(c):
        tint(c, cloth, c.all); t = c.v * 2 * np.pi; down = step(c.row(2), c.row(5), c.u); q = np.sin(c.s * 7.5 + 2.2 * np.cos(t)) ; c.H += .06 * q * (1 - .4 * down); c.col = c.col * (1 - .16 * step(-.1, -1, q))[..., None]; drape(c, .05, 1.2, (1, 1, 1)); folds(c, c.p.lu * .45, .8, 9, .06, .13, 1.3, (-.5, .5), seed=12)
        if border is not None: tint(c, border, step(c.p.lu - .30, c.p.lu - .26, c.s), .02)
    return m.add(name, net, w, paint, fine=1.05)
def mask(m, colour, name='mask', high=13.02):
    """A cloth over mouth and nose, whose lower end goes into the collar."""
    a = np.radians(np.linspace(-92, 92, 9)); R = [np.stack([-.02 + (r + b * np.exp(-(a / .24) ** 2)) * np.cos(a), (r - .13) * np.sin(a), z + .10 * np.cos(a)], 1) for z, r, b in [(high - .03, .70, .05), (high, .82, .16), (high - .22, .90, .15), (high - .45, .92, .05), (12.25, .84, 0)]]
    def paint(c): c.lay(c.all, colour); drape(c, .05, 1.1, (1, 1, 1.4), 9); folds(c, c.p.lu * .5, .5, 6, .05, .12, 1.0, (-.3, .3), seed=6)
    return m.add(name, np.array(R), HEAD, paint, loop=False, fine=1.1, inside=(0, 0, 12.8))

# ---------------------------------------------------------------- weapons
def short_guns(m, enamel=rgb(92, 148, 116), size=(1.06, 1.25, 1.15), out=17, aside=0, free=False):
    """A short gun in each hand, both alike: a broad square body of green enamel, longer than his hand, with a slot and a knob for the bolt on top, two sights, a guard before the trigger, a stub of a barrel, and the magazine in the grip, so that nothing stands out behind. They hang from his hands, mouth down, and point `out` ahead and `aside` from him by so many degrees.
    free: the right one lies on the bone `weapon` and the left one on `other`, so that he can lose them; else each is a part of its hand."""
    R_ = about('z', -out) @ about('y', aside); G = REST['weapon'] @ place((0, 0, 0), R_); metal = gunmetal(m, .8); iron = m.look['gun'] * .7; seat('muzzle', 'weapon', R_ @ V(3.3 * size[0], 0, .66 * size[2]))
    def on(name, net, paint, **k): N = move(FLIP @ G, (np.asarray(net, float) * V(*size)).reshape(-1, 3)).reshape(np.shape(net)); m.add(name, N, solid('other' if free else 'hand_l'), paint, both=not free, **k); free and m.add(name + '-right', N * V(1, -1, 1), solid('weapon'), paint, like=name, **k)
    place_ = lambda c: np.moveaxis((move(inv(FLIP @ G), c.P.reshape(-1, 3)) / V(*size)).reshape(c.h, c.w, 3), -1, 0)
    def body(c):
        x, y, z = place_(c); c.lay(c.all, enamel, .6); c.col = c.col * (.92 + .12 * cloud(c.P, .8, 4, 2) + .30 * step(-.2, 2.4, x))[..., None]; side = np.abs(y) > .2
        c.lay(1 - step(-.60, -.56, x), iron, .8); c.lay(band(2.14, 2.34, x, .02), iron, .7, -.03); [c.lay(side * (1 - step(.10, .13, np.hypot(x - q, (z - .62) * .8))), iron * .8, .8, -.04) for q in (1.15, 1.48, 1.81)]; c.lay((z > .98) * band(.10, 1.02, x, .02) * (np.abs(y) < .09), iron * .7, .8, -.04); c.lay(side * (y < 0) * band(.28, .86, x, .02) * band(.62, .86, z, .02), iron * .8, .7, -.04)
        seam(c, np.where(side, z - .46, 9), .03, .02, .18)
    on('gun', block([-.78, .2, 2.5], -.30, .30, .18, 1.06, .09), body, flat=3, fine=1.0); on('barrel', turned([(2.45, .19), (3.05, .19), (3.07, .24), (3.34, .24), (3.34, .13), (3.1, 0)], 7, (0, 0, .64)), metal, flat=2, fine=.8)
    on('grip', pipe([(.10, 0, .30), (.02, 0, 0), (-.06, 0, -.46), (-.10, 0, -.74)], [(.12, .20), (.11, .18), (.12, .19), (.13, .20)], 6, up=(0, 1, 0)), metal, fine=.7)
    on('guard', pipe([(.28, 0, .22), (.40, 0, -.16), (.78, 0, -.16), (.90, 0, .22)], [(.05, .09)] * 4, 4, up=(0, 1, 0), close=(False, False)), metal, fine=.5)
    on('bolt', block([.52, .80], -.10, .10, 1.0, 1.26, .04), metal, flat=3, fine=.6); on('sight', block([2.16, 2.32], -.07, .07, 1.0, 1.32, .03), metal, flat=3, fine=.5); on('sight2', block([-.48, -.30], -.16, .16, 1.0, 1.20, .03), metal, flat=3, fine=.5)
def service_rifle(m):
    """A long dark rifle of no particular army: a smooth guard to half of its barrel, a low sight, a straight stock."""
    metal, L = gunmetal(m), m.look; on = lambda name, net, paint, **k: m.add(name, (stout(net) - V(0, 0, .55)) * V(1, 1.15, 1.22) + V(0, 0, .55), solid('weapon'), paint, space='weapon', **k); grip_and_magazine(m, metal, plain(L['gun'] * .8, .8), .22, 1.15); seat('muzzle', 'weapon', (7.3, 0, .55))
    hull = lambda c: (c.lay(c.all, L['gun'] * .92, .75), light(c, .16))
    on('receiver', block([-.75, 1.9], -.17, .17, .46, .84, .06), metal, flat=3); on('well', block([.62, 1.62], -.15, .15, .20, .56, .04), metal, flat=3, fine=.7);          # above his thumb and his index finger it is thin, or they come out of its left side
    on('handguard', turned([(1.86, .18), (1.92, .30), (4.9, .25), (5.0, .14)], 7, (0, 0, .55), start=-67.5), hull, flat=3)
    on('barrel', turned([(4.9, .10), (6.6, .10), (6.62, .15), (7.28, .15), (7.22, 0)], 6, (0, 0, .55)), metal, flat=2, fine=.8); on('sight', block([.15, 1.35], -.10, .10, .84, 1.12, .04, ends=(False, False)), metal, flat=3, fine=.7)
    S = block([-2.75, -.72], -.13, .13, .20, .76, .06, ends=(True, False)); S[..., 2] -= step(-1.2, -2.7, S[..., 0]) * np.where(S[..., 2] < .45, .34, .08); on('stock', S, hull, flat=2)

# ---------------------------------------------------------------- the soldier of the United Nations
def bowl(m, colour, name='helmet', glass_=(rgb(18, 34, 44), rgb(70, 108, 128), rgb(168, 204, 214))):
    """A large smooth helmet with a raised border, low over ears and neck, and a visor of dark glass before the eyes, in which the sky is seen: dark below, pale above, one broad gleam. Nothing is written on it."""
    a = np.array(sides(24, 50, 76, 102, 130, 156)); s = np.abs(np.sin(np.radians(a))); cs = np.cos(np.radians(a)); rim = np.where(cs > 0, 13.84 - .84 * s ** 2.5, 13.00 - .34 * np.abs(cs)); R = []
    for t, k in [(.14, .74), (-.02, .97), (.0, 1.075), (.09, 1.075), (.13, 1.03), (.28, 1.04), (.48, .97), (.70, .78), (.88, .49), (.97, .22), (1., 0.)]: P = ring((-.06, 0, 0), 1.18 * k, 1.36 * k, 1.12 * k, 1.12 * k, 2.1, a); P[:, 2] = rim + (14.72 - rim) * t; R.append(P)
    def shell(c): c.lay(c.all, colour, .5); c.col = c.col * (.88 + .22 * step(13.1, 14.6, c.z) + .05 * cloud(c.P, .9, 4, 2))[..., None]; edge = band(c.row(1), c.row(4) - .004, c.u, .004); c.col = mix(c.col, colour * .62, edge); seam(c, (c.u - c.row(4)) * c.p.lu, .035, .03, .25); c.lay(1 - step(c.row(1) - .02, c.row(1) + .004, c.u), colour * .34)
    m.add(name, np.array(R), HEAD, shell, fine=1.1); a = np.radians(np.linspace(-82, 82, 9)); R = [np.stack([-.04 + (1.06 + o) * np.cos(a), (.94 + o) * np.sin(a), z + .05 * np.cos(a)], 1) for z, o in ((12.97, -.06), (12.99, .06), (13.36, .13), (13.92, .04))]
    def pane(c):
        d = edge_of(c, .09); c.lay(c.all, rgb(30, 34, 38), .7); q = step(-.015, .02, d); h = (c.z - 13.02) / .80 + .10 * np.cos((c.v - .5) * 6); sky = mix(mix(np.broadcast_to(glass_[0], c.P.shape), glass_[1], step(.18, .62, h)), glass_[2], step(.55, .95, h)); c.lay(q, sky, .08); c.open = .6
        gleam = band(.26, .40, c.v + .16 * c.u, .02) + .6 * band(.44, .48, c.v + .16 * c.u, .012); c.glow += (q * gleam * step(.1, .6, h) * .42)[..., None] * V(.85, .97, 1)
    m.add('visor', np.array(R), HEAD, pane, loop=False, fine=1.5, inside=(0, 0, 13.3))

def chinstrap(m, heads, colour=rgb(52, 56, 54), wide=.055):
    """From both ears over the cheeks and below the chin, close to the skin of every one of his `heads`."""
    G = np.concatenate([h.at(np.linspace(0, 1, 120), np.linspace(0, 1, 120, endpoint=False)).reshape(-1, 3) for h in heads]); R = []; mid = V(-.05, 0, 13.3)
    for y, z in ((.90, 13.16), (.80, 12.96), (.72, 12.78), (.56, 12.60), (.34, 12.48), (0, 12.44)):
        x = {.90: .02, .80: .05, .72: .12, .56: .24, .34: .40, 0: .46}[y]; d = unit(V(x, y, z) - mid); q = G - mid; far = q @ d; near_ = np.linalg.norm(q - far[:, None] * d, axis=1); hit = far[(near_ < .09) & (far > 0)].max() + .035; R.append((mid + d * hit, d))
    R = R + [(q * V(1, -1, 1), d * V(1, -1, 1)) for q, d in R[-2::-1]]; P = np.array([q for q, _ in R]); T = unit(np.gradient(P, axis=0))
    m.add('chinstrap', np.array([[q - v * wide - d * .05, q - v * wide * .8 + d * .02, q + v * wide * .8 + d * .02, q + v * wide - d * .05] for (q, d), v in zip(R, [unit(np.cross(t, d)) for t, (_, d) in zip(T, R)])]), HEAD, plain(colour), loop=False, fine=.8, inside=(0, 0, 13.0))
