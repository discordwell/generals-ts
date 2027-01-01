# What men in a suit or a dress uniform wear beyond body.py: a jacket with lapels or a closed tunic, shirt and tie, trousers with a crease, low shoes, hair, sunglasses, an earpiece, a dress cap, and what they hold, a pistol or a case.
# Each is a function that takes the man, as those of body.py do. His colours: `cloth` the jacket, `slacks` the trousers, `shirt`, `tie`, `shoe`, `metal`.
from body import *

# A suit is nearly black, and a soft light lies on its shoulders, down the arms and down the crease: so one finds him on any ground. `gleam`, `shine`: that light on jacket and trousers; `sheen`: how strong it is on shoulders, back and arms. By night it is all that stands out of a dark street.
SUIT = dict(cloth=(rgb(3, 11, 33), rgb(5, 14, 39), rgb(2, 8, 28)), skin=rgb(217, 147, 98), gleam=rgb(90, 102, 138), slacks=(rgb(17, 21, 33), rgb(20, 24, 37), rgb(15, 18, 29)), shine=rgb(160, 163, 170), shirt=rgb(237, 237, 233), tie=rgb(47, 47, 58), shoe=rgb(20, 20, 27), sole=rgb(18, 18, 22), metal=rgb(224, 188, 104), gun=rgb(76, 79, 89))


def W_JACKET(P):
    """The spine, and below the waist the skirt of the jacket goes with the thigh on its side as the trousers do, in the middle with both."""
    out = W_SPINE(P); d = 1 - step(6.75, 8.1, Z(P)); s = step(-.38, .38, Y(P)); out = {k: x * (1 - d) for k, x in out.items()}; out['leg_l'] = d * s; out['leg_r'] = d * (1 - s)
    top = .8 * step(.7, 1.5, np.abs(Y(P))) * step(10.2, 11.3, Z(P)); out = {k: x * (1 - top) for k, x in out.items()}; out['shoulder_l'] = top * (Y(P) > 0); out['shoulder_r'] = top * (Y(P) <= 0); return out          # its shoulders rise with the arms

def W_LEFT(P): return {k: x for k, x in W_JACKET(P).items() if not k.endswith('_r')}          # for what lies on both halves of it
def gleam(c, colour, where):
    """A broad soft light on dark cloth."""
    c.col = mix(c.col, colour, np.clip(where, 0, 1)); return c
soft = lambda x, w: np.exp(-(x / w) ** 2)
def bright(c):
    """Strong red, which kit.depth takes for dark, stays as bright as it is painted."""
    c.glow += c.col * (step(.30, .45, c.col[..., 0] - c.col[..., 1:].max(-1)) * .8 * (1 - np.minimum(.3 + .72 * (c.col @ V(.3, .59, .11)), 1)))[..., None]

def lying(m, y, z, lift=0., side=1):
    """The place on his jacket seen from before him (side -1: from behind) at y, z, lifted off it."""
    if getattr(m, 'lies', None) is None or m.lies[0] is not m.body: b = m.body; G = b.at(np.linspace(0, 1, 360), np.linspace(0, 1, 360, endpoint=False)); m.lies = (b, G.reshape(-1, 3), (normals(G, True) * b.sign).reshape(-1, 3))
    _, P, N = m.lies; d = np.where(N[:, 0] * side > .05, np.hypot(P[:, 1] - y, P[:, 2] - z), 99); i = np.argsort(d)[:6]; w = 1 / (d[i] + .01); w = (w / w.sum())[:, None]; return (P[i] * w).sum(0) + unit((N[i] * w).sum(0)) * lift

# ---------------------------------------------------------------- the jacket
def jacket(m, closed=False, hem=6.78, over=None, handkerchief=None, open_=0.):
    """From the hem over the shoulders to the neck in one skin. Open: shirt and tie in the opening, lapels and a collar; `open_`: how far the lapels bow to the sides, for a broad tie. closed: a tunic with a standing collar."""
    L = m.look; cols = COLS; b = .02 if closed else 0; m.vee = lambda t: .50 * t + 4 * open_ * t * (1 - t)          # half the opening, from its foot (0) to the neck (1)
    #     z       cx    front  back  half width boxy, lower at the sides
    R = [(hem + .05, .0, 1.02, 1.16, 1.58, 2.2, 0), (hem, 0, 1.20, 1.32, 1.76, 2.3, 0), (7.25, 0, 1.19, 1.32, 1.74, 2.3, 0), (7.95, -.01, 1.09, 1.20, 1.63, 2.2, 0), (8.70, -.04, 1.01, 1.04, 1.47, 2.3, 0), (9.45, -.06, 1.07, 1.06, 1.50, 2.4, 0),
         (10.20, -.08, 1.15 + b, 1.10, 1.60, 2.5, -.05), (10.90, -.10, 1.12 + b, 1.12, 1.68, 2.6, -.18), (11.46, -.11, 1.00, 1.06, 1.86, 2.5, -.16), (11.76, -.12, .86, .92, 1.66, 2.3, -.06), (12.00, -.12, .66, .74, 1.02, 2.1, .01)]
    R += [(12.10, -.10, .58, .64, .72, 2., 0), (12.42, -.05, .60, .62, .65, 2., 0), (12.36, -.05, .50, .52, .55, 2., 0)] if closed else [(12.10, -.10, .50, .56, .60, 2., 0)]
    dip = lambda low: np.array([low * abs(math.sin(math.radians(a))) ** 3 for a in cols]); net = np.array([ring((cx, 0, z), f, k, w, w, n, cols, dip(d)) for z, cx, f, k, w, n, d in R])
    def paint(c):
        y, z, front = np.abs(c.y), c.z, c.x > 0; m.cloth(c); drape(c, .03, .8); up = step(.15, .9, c.N[..., 2])
        gleam(c, L['gleam'], L.get('sheen', 1.) * .46 * up * step(10.6, 11.5, z) * step(1.95, 1.5, y) + .42 * soft(y - .74, .44) * soft(z - 10.75, .66) * L.get('sheen', 1.) * ~front + .24 * soft(y - .78, .36) * soft(z - 10.7, .55) * front + .24 * soft(y - .62, .34) * soft(z - 7.6, .60) + .16 * soft(y - .55, .30) * soft(z - 9.1, .8) * ~front); at = lambda i: c.p.lu * c.row(i)
        folds(c, at(4), .55, 6, .035, .16, .9, (-.4, .4), seed=2); folds(c, at(8), .4, 6, .035, .15, .7, (-.5, .5), seed=6); seam(c, np.where(~front & (z < 11.8), c.y, 9), .03); seam(c, np.where(z < 10.6, y - 1.15 + .1 * (z - 9) * (z < 9), 9), .03, .012, .06)
        if not closed:
            slit = np.abs(c.y + .02 - .16 * step(8.6, 6.6, z) * np.sign(c.y + .02)); on = front * (z < 9.9); c.lay(on * (1 - step(.012, .045, slit)), L['cloth'][2] * .62, rise=-.04)
            v = np.clip((z - 9.80) / 2.22, 0, 1); inner = front * (z > 9.80) * (1 - step(-.03, .03, y - .02 - m.vee(v) - .03 * v)); c.H *= 1 - inner; c.lay(inner, L['shirt'], .9, -.05); c.col = c.col * (1 - .22 * inner * np.exp(-(y - .01 - m.vee(v) + .01 * v) ** 2 / .006))[..., None]
            for q in (9.42, 8.72): c.lay(front * (1 - step(.055, .085, np.hypot(c.y - .07, z - q))), L['cloth'][2] * .7, .7, .03)
        d = np.maximum(np.abs(y - .92) - .36, np.abs(z - 8.02 - (y - .92) * .12) - .13); c.lay(front * (1 - step(-.02, .03, d)), L['cloth'][1] * 1.03, rise=.022)          # pockets on the hips
        if handkerchief is not None: d = np.maximum(np.abs(c.y - .86) - .22, np.abs(z - 10.92 - (c.y - .86) * .2) - .07); c.lay(front * (1 - step(-.02, .02, d)), handkerchief, rise=.03, team=handkerchief is ARMY)
        if over: over(c)
        if not closed: seam(c, c.s - at(1) - .12, .025, .012, .06)
    m.body = m.add('trunk', net, W_JACKET, paint, fine=1.); return m.body

def lapels(m, name='lapel', wide=1.):
    """Two lapels along the opening, and the collar that goes on from them round the neck."""
    L = m.look; cloth = lambda c: (c.lay(c.all, L['cloth'][1] * 1.06), gleam(c, L['gleam'], .14 + .26 * step(.3, .95, c.N[..., 2])), drape(c, .012, 1.2)); q = np.array([0, .18, .4, .62, .80, .84, 1.]); w = np.array([.05, .17, .32, .45, .55, .40, .30]) * wide; R = []
    for t, k in zip(q, w): y, z = .04 + m.vee(t), 9.74 + 2.24 * t; R.append([lying(m, y - .01, z, -.05), lying(m, y, z, .05), lying(m, y + k * .5, z + k * .10, .075), lying(m, y + k, z + k * .20, .05), lying(m, y + k + .02, z + k * .20, -.03)])
    m.add(name, np.array(R), W_LEFT, cloth, loop=False, both=True, inside=(0, 0, 10.5))
    a = np.radians(np.linspace(48, 312, 11)); back = .5 - .5 * np.cos(a); R = []
    for r, dz in ((.60, -.14), (.67, .0), (.75, -.04), (.93, -.40), (.90, -.47)): R.append(np.stack([-.10 + (r - .04) * np.cos(a), (r + .03) * np.sin(a), 12.02 + .32 * back + dz + (.10 if dz < -.3 else .16) * np.abs(np.sin(a))], 1))          # beside the neck it stands nearly as high as the shirt: no white there, where he stands against the ground
    m.add('collar', np.array(R), W_JACKET, cloth, loop=False, inside=(-.1, 0, 11.6))

def shirt(m, tie=None, army=False, wide=1.):
    """The collar of his shirt round the neck with two points, and the tie, `wide` times as broad as a narrow one. army: it has the army's colour."""
    L = m.look; a = np.radians(np.linspace(7, 353, 13)); f = np.exp(-(np.minimum(a, 2 * np.pi - a) / .55) ** 2); R = []
    for r, z, drop in ((.47, 12.04, 0), (.47, 12.44, .08), (.515, 12.455, .08), (.63, 12.15, .22)): R.append(np.stack([-.05 + (r + .02) * np.cos(a) + .05 * f * (drop > .2), r * np.sin(a) * (1 + .55 * f * (drop > .2)), z - drop * f], 1))
    m.add('shirt', np.array(R), W_NECK, lambda c: (c.lay(c.all, L['shirt']), c.lay(step(.25, -.05, c.x), L['shirt'] * V(.50, .52, .58)), seam(c, c.p.lu - c.s - .06, .02, .01, .06)), loop=False, fine=.9, inside=(-.05, 0, 12.2))
    colour = L['tie'] if tie is None else tie; k_ = .5 + .5 * wide; R = []
    for z, w, d in ((12.33, .09, .08), (12.27, .15 * k_, .13), (12.02, .105 * k_, .13), (11.97, .09 * k_, .09), (11.3, .14 * wide, .10), (10.5, .17 * wide, .10), (10.08, .145 * wide, .09), (9.76, .02, .03)):
        R.append([lying(m, s * w, min(z, 11.95), d * k) + V(-.06 * (z > 12), 0, max(z - 11.95, 0)) for s, k in ((-1, .3), (-.7, 1), (0, 1.15), (.7, 1), (1, .3))])
    def silk(c): c.lay(c.all, ARMY if army else colour, .75, team=army); seam(c, c.s - c.p.lu * c.row(3), .04, .02, .16); drape(c, .012, 1.4); army or bright(c)
    m.add('tie', np.array(R), W_JACKET, silk, loop=False, inside=(0, 0, 11), fine=1.1)

def belt(m, colour, z=(8.50, 8.94)):
    """A broad belt over the tunic, with a plain buckle."""
    lo, hi = z; base = [m.body.at(np.array([np.interp(q, m.body.net[1:9, 0, 2], m.body.ku[1:9])]), m.body.kv)[0] for q in (lo, lo + .03, hi - .03, hi)]; c = V(-.04, 0, 0); R = [p + unit((p - c) * V(1, 1, 0)) * o for p, o in zip(base, (-.02, .065, .065, -.02))]
    def paint(c): c.lay(c.all, colour, .8); c.col = c.col * (1 - .35 * step(.9, 1.5, np.abs(c.y)))[..., None]; d = np.maximum(np.abs(c.y) - .30, np.abs(c.z - (lo + hi) / 2) - .19); c.lay((c.x > 0) * (1 - step(-.02, .02, d)), m.look['metal'], .5, .05); seam(c, np.where(c.x > 0, d + .09, 9), .03, .03, .16)
    m.add('belt', np.array(R), W_JACKET, paint)
def above(m, x, y, names=('trunk', 'sleeve')):
    """How high his shoulder is at x, y."""
    best = 0
    for n in names: p = m.part(n); G = p.at(np.linspace(0, 1, 200), np.linspace(0, 1, 120, endpoint=False)).reshape(-1, 3); near = np.hypot(G[:, 0] - x, G[:, 1] - y) < .07; best = max(best, G[near, 2].max() if near.any() else 0)
    return best
def shoulder_boards(m, colour=None, edge=ARMY, team=False):
    """A flat board on each shoulder, sewn on the jacket from the collar to the sleeve: one sees it from above, so its field is broad and its edge a line. team: its edge has the army's colour."""
    C = m.look['cloth'][1] if colour is None else colour; R = []
    for y, w, o in ((.70, .28, .0), (.74, .32, .05), (.98, .38, .065), (1.24, .43, .07), (1.46, .44, .055), (1.53, .42, -.05)): R.append([(-.08 + s * w, y, above(m, -.08 + s * w, y) + o - .09 * (abs(s) > 1)) for s in (-1.05, -1, 0, 1, 1.05)])
    def paint(c): c.lay(c.all, C); c.lay(1 - step(.05, .09, edge_of(c, .02)), edge, .9, .02, team=team); c.lay(1 - step(.05, .08, np.hypot(c.x + .08, c.y - .92)), m.look['metal'], .5, .03); bright(c)
    m.add('board', np.array(R), W_JACKET, paint, loop=False, both=True, inside=(0, 1.2, 11.5))

def arms(m, cuff=None, over=None):
    """Two sleeves, tidy, with a finger's breadth of `cuff` at the wrist. over: more paint."""
    L = m.look; cuff = L['shirt'] if cuff is None else cuff
    R = [(1.00, .10, .40, .30, .34), (1.42, .24, .58, .46, .50), (1.80, .42, .74, .67, .66), (2.40, .55, .67, .69, .69), (3.05, .59, .60, .62, .63), (3.60, .56, .56, .57, .60), (4.10, .56, .53, .53, .62), (4.55, .55, .53, .55, .59), (5.10, .52, .51, .53, .53), (5.62, .51, .50, .52, .51), (5.78, .51, .50, .52, .51), (5.79, .43, .43, .46, .46), (6.03, .42, .42, .45, .45)]
    z = lambda y: 11.45 + .05 * step(2.4, 1.4, y); net = crumple(limb([((-.05, y, z(y)), p, q, l, r, 2.5 if y > 5.7 else 2.) for y, p, q, l, r in R], round_(11), ((0, 0, 1), (1, 0, 0))), 1, [(3.3, 5.1, .035)], 2)
    def paint(c):
        m.cloth(c, 5); drape(c, .025, .9, (1, .45, 1)); gleam(c, L['gleam'], L.get('sheen', 1.) * (step(.1, 1., c.N[..., 2]) * (.34 * step(2.6, 1.5, c.y) + .12 * soft(c.y - 4.6, .8)) + .26 * soft(c.y - 2.5, 1.0) * soft(c.LN[..., 2] - .45, .42) + .16 * soft(c.y - 4.7, .7) * soft(c.LN[..., 2] - .45, .42))); el = np.interp(4.12, c.P[:, 0, 1], c.s[:, 0]); folds(c, el, .6, 5, .045, .16, .75, (-.5, .5), (.45, 1.), 2); folds(c, el - 1.5, .6, 3, .03, .18, .9, (-.8, .8), seed=9); folds(c, .5, .4, 3, .03, .15, .8, (-.5, .5), seed=8)
        if over: over(c)
        seam(c, np.where(c.u < c.row(10), c.y - 5.72, 9), .025, .012, .06); on = step(c.row(10) + .002, c.row(11), c.u); c.H *= 1 - on; c.lay(on, cuff)
    return m.add('sleeve', net, W_ARM, paint, both=True)

def hands(m, glove=False, tag='', skin=None):
    """The hands of body.py, with a wrist that goes into the cuff of a shirt or a tunic. tag, skin: for a second man of another skin."""
    look = m.look; m.look = {**look, 'skin': look['skin'] if skin is None else skin}; old = len(m.parts); m.hands(glove=glove); m.look = look; p = m.part('palm') if not tag else next(q for q in m.parts[old:] if q.name == 'palm'); net = p.net.copy(); m.parts.remove(p)
    for i, k in ((0, .46), (1, .60), (2, .92)): c = V(-.05, net[i, :, 1].mean(), 11.45); net[i] = c + (net[i] - c) * V(k, 1, k)
    m.add('palm', net, p.bones, p.paint, both=True, fine=p.fine)
    for q in m.parts[old:]: q.name += tag

# ---------------------------------------------------------------- trousers and shoes
def slacks(m, stripe=False, seed=7, light=.95, wide=31):
    """Long trousers with a crease before and behind, that end on the shoe. light, wide: how much of `shine` lies along the creases and how broad, in degrees: from where one plays that is the colour of the trousers, and their dark sides set them off from any ground. stripe: a line of the army's colour down the outer side."""
    L = m.look; C = L['slacks']
    R = [(0, 8.05, .68, .76, .66, .60), (0, 7.30, .82, .86, .80, .70), (.03, 6.55, .84, .86, .78, .72), (.05, 5.75, .78, .79, .74, .68), (.06, 5.00, .71, .71, .68, .64), (.06, 4.50, .69, .64, .64, .62), (.06, 4.15, .69, .62, .63, .61), (.04, 3.70, .65, .68, .64, .62), (.01, 3.00, .64, .71, .64, .62), (-.02, 2.20, .64, .69, .63, .61), (-.03, 1.45, .66, .68, .62, .60), (.0, .92, .72, .72, .61, .59), (.02, .56, .74, .76, .62, .60), (.02, .66, .62, .64, .52, .50)]
    a = round_(12); net = limb([((x, .8, z), f, b, l, w, 2.1) for x, z, f, b, l, w in R], a, ((1, 0, 0), (0, 1, 0))); ca = np.cos(np.radians(a)); net = crumple(net, 2, [(3.4, 5.2, .03), (.9, 1.9, .03)], 5)
    for i, (x, z, *_) in enumerate(R):
        k = step(7.6, 6.4, z); net[i, :, 0] += .05 * k * np.sign(ca) * (np.abs(ca) > .99)
        if z < 1.: net[i, :, 2] += .20 * np.clip(ca, 0, 1) - .10 * np.clip(-ca, 0, 1)
    def paint(c):
        c.lay(c.all, camo(c, *C, seed=seed)); drape(c, .03, .8); z = -c.z; turn = (c.v - .5) * 360; gleam(c, L['shine'], light * (.50 * soft(turn - 6, wide) + .42 * soft(np.abs(turn) - 176, wide)) * (.62 + .38 * np.maximum(soft(c.z - 5.9, .95), soft(c.z - 2.7, 1.3))) * step(7.6, 6.9, c.z)); d = np.minimum(np.abs(c.v - .5), np.minimum(c.v, 1 - c.v)) * c.p.lv; on = 1 - step(6.6, 7.4, c.z); c.H += .035 * on * np.exp(-(d / .08) ** 2)
        folds(c, -4.3, .5, 4, .035, .17, .7, (-.5, .5), (-.25, .25), 3, z); folds(c, -6.9, .6, 4, .035, .2, .9, (-.9, .9), None, 5, z); folds(c, -1.25, .35, 3, .045, .15, .8, (-.3, .3), None, 8, z); seam(c, (c.v - .75) * c.p.lv, .025, .012, .06)
        if stripe: c.lay(1 - step(.09, .12, np.abs(c.v - .75) * c.p.lv), ARMY, .9, .01, team=True)
    m.leg = m.add('trouser', net, W_LEG, paint, both=True, fine=.9)
    def seat_(c): c.lay(c.all, camo(c, *C, seed=seed)); drape(c, .03, .8); gleam(c, L['shine'], .3 * light * step(7.2, 6.99, c.z)); c.open = .9          # one sees it only when he lies with his legs apart, and then it is no darker than they are
    m.add('seat', np.array([ring((0, 0, z), f, b, w, w, 2.1, round_(12)) for z, f, b, w in [(6.96, 0, 0, 0), (7.0, .30, .36, .50), (7.2, .60, .66, .95), (7.6, .80, .84, 1.28), (8.2, .84, .84, 1.3)]]), W_JACKET, seat_, fine=.6); return m.leg

def shoes(m, polish=.5):
    """Low shoes of dark leather, with a toecap and a heel. polish: how much light lies on them."""
    L = m.look; S = [(-.80, 0, .14), (-.77, .30, .70), (-.60, .43, .94), (-.32, .48, 1.08), (.12, .50, 1.06), (.52, .54, .86), (1.0, .60, .66), (1.42, .60, .58), (1.74, .49, .50), (1.95, .28, .40), (2.02, 0, .15)]; R = []
    for x, w, h in S: R.append([(x, 0, h)] * 10 if not w else [(x, y, z) for y, z in [(-w * 1.02, .0), (-w * 1.06, .15), (-w, .20), (-w * .92, h * .66), (-w * .48, h * .98), (w * .48, h * .98), (w * .92, h * .66), (w, .20), (w * 1.06, .15), (w * 1.02, .0)]])
    P = np.array(R) @ about('z', 5).T + V(.2, .78, 0)
    def paint(c):
        c.lay(c.all, L['shoe'], .6); gleam(c, rgb(143, 147, 162), polish * soft(c.a - 1.2, .36 + .5 * (polish - .5)) * soft(c.y - .88, .30 + .4 * (polish - .5)) * step(.3, .9, c.LN[..., 2])); x = c.a - .2; k = c.p.kv; w = c.y - .78 - np.maximum(x, 0) * .087; c.lay(1 - step(k[1] - .004, k[1] + .008, c.v) * (1 - step(k[8] - .008, k[8] + .004, c.v)), L['sole'], .9); top = c.z > .24
        seam(c, np.where(top, x - 1.30 + w * w * .8, 9), .03, .02, .14); c.lay(band(.1, .78, x) * band(-.17, .17, w) * top, L['shoe'] * .8, .7, -.02); [c.lay(band(q - .04, q + .04, x, .015) * band(-.2, .2, w) * top, L['shoe'] * .62, .9, .025) for q in (.25, .42, .59)]
    m.add('shoe', P, W_FOOT, paint, both=True, flat=2, point=False)

# ---------------------------------------------------------------- the head
def neck(m, name='neck', skin=None):
    """Slimmer than that of body.py: nowhere does it come out below the jaw."""
    skin = m.look['skin'] if skin is None else skin; m.add(name, np.array([ring((x, 0, z), f, b, w, w, 2, round_(10)) for x, z, f, b, w in [(-.07, 11.9, .42, .48, .43), (-.05, 12.36, .36, .46, .385), (-.06, 12.66, .34, .44, .37)]]), W_NECK, lambda c: (c.lay(c.all, skin * .9, .7), setattr(c, 'open', .45)), fine=.5)

def face(m, name='head', colour=None, shaven=.3, east=False, eyes=True, **k):
    """The head of body.py without a helmet: its cheeks go round to the temples and down to the jaw in one calm curve, for who shows them, and nothing on them is darker than a soft shade. colour: of his hair and brows. shaven: how much of a shade his beard leaves on lip, jaw and chin. east: a flatter face with a low bridge of the nose, broad cheekbones and narrow dark eyes below a full lid."""
    look = m.look; m.look = {**look, 'hair': look['hair'] if colour is None else colour}; m.head(name, beard=0., eyes=eyes and not east, **k); m.look = look; p = m.parts.pop(); net = p.net.copy(); A = np.abs(np.array(sides(9, 21, 35, 54, 78, 104, 140))); brow = m.look['hair'] if colour is None else colour
    for row in net:
        if np.ptp(row[:, 1]) < .1: continue
        w = np.abs(row[:, 1]).max(); cheek = row[A == 35, 0].mean(); back = row[A == 104, 0].mean(); deep = cheek - back
        for a, x, y in ((35, .93, .64), (54, .70, .86), (78, .40, .985)): row[A == a, 0] = back + deep * x; row[A == a, 1] = np.sign(row[A == a, 1]) * w * y
        if row[0, 2] > 13.9: row[:, :2] = V(-.15, 0) + (row[:, :2] - V(-.15, 0)) * .9          # nowhere does it come through hair that is cut close
    for row in net: row[:, 1] *= 1 + (k.get('jaw', 1) - 1) * np.interp(row[0, 2], [12.72, 12.80, 12.90, 13.03, 13.2], [0, .85, .6, .3, 0])          # a broad jaw narrows upwards without a ledge
    z = net[:, 4, 2]; on = (z > 12.5) & (z < 13.45); bow = np.sin(np.pi * np.clip((z[on] - 12.5) / .95, 0, 1))
    for a, chin, lip in ((0, -.022, .018), (9, -.022, .018), (21, -.015, .018)): net[np.ix_(np.abs(z - 12.56) < .02, A == a, [0])] += chin; net[np.ix_(np.abs(z - 12.72) < .02, A == a, [0])] += lip          # a chin that looks ahead and not up
    for a, full in ((21, .0), (35, .03), (54, .05), (78, .035)):          # from the cheekbone one way down to the jaw: no hollow, no ledge
        if a == 21: q = (z > 12.6) & (z < 13.4); net[np.ix_(q, A == a, [0])] = np.interp(z[q], [12.72, 12.80, 12.90, 13.03, 13.16, 13.32], [.488, .50, .515, .535, .525, .485])[:, None, None]; continue
        for j in np.flatnonzero(A == a): e = np.polyfit(z[on], net[on, j, 0], 1); net[on, j, 0] = .08 * net[on, j, 0] + .92 * np.polyval(e, z[on]) + full * bow; net[on, j, 1] *= 1 + (.06 if east else .035) * bow
    if east:
        for a, x in ((0, .55), (9, .6)): q = (z > 12.97) & (z < 13.5); net[np.ix_(q, A == a, [0])] -= (np.interp(z[q], [12.97, 13.03, 13.16, 13.32, 13.5], [0, .07, .09, .03, 0]) * x / .55)[:, None, None]
        for a in (21, 35): q = (z > 13.2) & (z < 13.45); net[np.ix_(q, A == a, [0])] += .045
    def paint(c):
        p.paint(c); y, z, f = np.abs(c.y), c.z, step(.15, .55, c.x); c.open = .85; c.H *= .30          # a low relief: what looks down on a cheek is a brown smear from where one plays
        tone = look['skin'] if k.get('skin') is None else k['skin']; c.lay(np.minimum(1.5 * soft(z - 13.02, .20) * soft(y - .44, .24), 1) * f, tone * V(1.01, .96, .93))
        lips = f * np.exp(-(y / .20) ** 4) * soft(z - 12.79 + y * y * .4, .05); c.col = c.col * (1 - shaven * .6 * (step(12.98, 12.80, z - .12 * step(.3, .7, y)) * step(-.25, .15, c.x) * (1 - .8 * lips))[..., None] * V(.34, .40, .40))
        c.col = c.col * (1 - .10 * lips[..., None] * V(.2, 1, .9)); c.col = c.col * (1 - .13 * (f * soft(y - .155, .05) * soft(z - 13.05, .09) + f * soft(y, .12) * soft(z - 12.925, .03) + .5 * f * soft(y, .16) * soft(z - 12.68, .035)))[..., None]          # a soft shade beside and below the nose, and below the lip
        if east and eyes:
            u = (y - .305) / .155; mid = 13.315 + .020 * u; top, low = .036 * (1 - u * u), .034 * (1 - u ** 2); on = f * (np.abs(u) < 1) * band(-1, 1, (z - mid) / np.where(z > mid, np.maximum(top, .004), np.maximum(low, .004)), .18)
            c.lay(on, rgb(222, 216, 206), .4); c.lay(on * (1 - step(.040, .058, np.hypot(y - .295, z - 13.32))), rgb(40, 31, 27), .3); c.lay(.85 * f * (np.abs(u) < 1.1) * soft(z - mid - np.maximum(top, 0) - .008, .016), look['skin'] * .30); c.col = c.col * (1 - .10 * f * soft(u, .9) * soft(z - mid - .085, .03))[..., None]
        c.col = c.col * (1 - .18 * step(.52, .74, y) * step(13.95, 13.7, z))[..., None]          # the sides of the face lie in a soft shade: so his head stands off from snow
    return m.add(name, net, p.bones, paint, fine=p.fine)

def low_ears(m, name, skin=None):
    """The ears of body.py, in the shade of the side of his head."""
    m.ears(name, (m.look['skin'] if skin is None else skin) * .88)

def cropped(m, name, colour, k=.82):
    """Hair cut so short that it has no height: a dark shade on the skull, with soft edges. Call it behind `face`."""
    p = m.part(name); old = p.paint
    def paint(c): old(c); q = np.abs(c.y); edge = np.interp(np.degrees(np.arctan2(q, c.x + .05)), [0, 41, 62, 80, 100, 180], [13.96, 13.95, 13.80, 13.30, 13.15, 12.72]); on = step(-.07, .10, c.z - edge); c.col = mix(c.col, colour * (.9 + .2 * cloud(c.P, 7., 3, 2))[..., None], k * on)
    p.paint = paint

def under_cap(m, name='hair', colour=None, seed=4):
    """Hair cut short, as far as one sees it below a cap: down before the ears, round them, and tapered on the neck."""
    C = m.look['hair'] if colour is None else colour; a = np.array(sides(35, 55, 68, 80, 92, 106, 122, 142, 161)); ca, sa = np.cos(np.radians(a)), np.sin(np.radians(a)); rim = np.interp(np.abs(a), [0, 35, 55, 68, 80, 92, 106, 122, 142, 161, 180], [13.72, 13.72, 13.66, 13.12, 13.06, 13.40, 13.34, 12.98, 12.74, 12.66, 12.64]); R = []
    for t, o in ((-.03, -.06), (0, .012), (.25, .045), (.6, .06), (1, .05), (1.04, -.10)):
        z = rim + (13.76 - rim) * t; x = np.where(ca > 0, .56 + o, .88 + o - .05 * np.clip((13.0 - z) / .4, 0, 1)); R.append(np.stack([-.05 + ca * x, sa * (.76 + o), z], 1))
    def paint(c): c.lay(c.all, C, .85); n = cloud(c.P * V(1.2, 1.2, .5), 3.0, seed, 2); c.col = c.col * (.88 + .24 * n)[..., None]; c.open = .4
    m.add(name, np.array(R), HEAD, paint, fine=1.1)

def hair(m, name='hair', colour=None, temples=None, parting=.34, high=1., thick=1., seed=4, crown=None, streaks=None):
    """Short hair, cut round the ears and parted on one side (None: no parting). thick: .4 is cut close. temples: the colour above the ears, for who goes grey. streaks: a second colour in lines from the brow back. crown: the skin of who is bald on top, behind a last lock over the brow."""
    C = m.look['hair'] if colour is None else colour; a = np.array(m.DOME); ca, sa = np.cos(np.radians(a)), np.sin(np.radians(a)); rim = np.interp(np.abs(a), [0, 20, 41, 62, 82, 102, 122, 142, 161, 180], [13.93, 13.92, 13.95, 13.76, 13.18, 13.40, 13.06, 12.80, 12.70, 12.68]); R = []; mid = V(-.05, 0, 13.45); top = 14.52 + .06 * (high - 1)
    bare = lambda P, s=.16: 1 - step(1 - s, 1 + s, np.hypot((P[..., 0] + .46) / .62, P[..., 1] / .56))
    for t, o in ((-.02, -.10), (0., .03), (.10, .08), (.30, .10), (.52, .11), (.72, .11), (.88, .09), (.97, .05), (1., 0)):
        z = rim + (top - rim) * t; o = .05 + (o - .05) * thick if o > .03 else o; up = np.clip((z - mid[2]) / (top - mid[2]), 0, 1); k = np.sqrt(np.maximum(1 - up ** 2.3, 0)) if t < 1 else 0 * a; down = .06 * np.clip((13.2 - z) / .5, 0, 1); x = np.where(ca > 0, .59 + o, .88 + o - down); P = np.stack([mid[0] + ca * x * k, sa * (.76 + o - down) * k, z], 1)
        if crown is not None: q = (bare(P, .45) * step(13.7, 14.1, z))[:, None]; P = P - q * (P - V(-.2, 0, 13.45)) * .05
        if parting is not None: P[:, 2] += .07 * high * (t > .4) * (t < 1) * np.exp(-((P[:, 1] - parting + .34) / .30) ** 2)
        R.append(P)
    def paint(c):
        c.lay(c.all, C, .85); q = np.abs(c.y); n = cloud(c.P * V(.5, 2.2, 1.2), 2.2, seed, 2); c.col = c.col * (.86 + .28 * n)[..., None]; c.H += .05 * (n - .5)
        if streaks is not None: l = cloud(c.P * V(.45, 4.6, .9), 1.9, seed + 3, 2); c.col = mix(c.col, streaks, .75 * step(.38, .68, l) * step(13.3, 13.9, c.z))
        if temples is not None: c.col = mix(c.col, temples * (.8 + .4 * cloud(c.P * V(.5, 1, 3.2), 2.4, seed + 5, 2))[..., None], .92 * (1 - step(13.62, 14.02, c.z + .45 * step(-.15, -.75, c.x))) * step(.40, .62, q))
        if parting is not None: seam(c, np.where(c.z > 13.9, c.y - parting - .05 * np.sin(c.x * 3), 9) + .1 * step(-.1, -.6, c.x), .035, .02, .18)
        if crown is not None: on = bare(c.P, .24) * step(13.7, 14.05, c.z); c.H *= 1 - on; c.lay(on, crown, .65); c.open = .3
    m.add(name, np.array(R), HEAD, paint, fine=1.3)

def sunglasses(m, name='glasses', lens=rgb(38, 41, 50), frame=rgb(44, 42, 48), wrap=False):
    """Two thin dark panes close to the face, the bridge and the arms back to the ears. wrap: one curved pane from temple to temple."""
    if wrap:
        a = np.linspace(-80, 80, 13); ca, sa = np.cos(np.radians(a)), np.sin(np.radians(a)); nose = np.exp(-(a / 15) ** 2); side = np.abs(sa) ** 3; R = [np.c_[-.02 + (.70 + o + .05 * nose) * ca, (.78 + o) * sa, z + low * nose + k * side] for z, o, low, k in ((13.16, -.06, .17, .19), (13.15, .03, .17, .19), (13.33, .075, .06, .08), (13.48, .03, -.02, -.01), (13.49, -.06, -.02, -.01))]
        def pane(c): c.lay(c.all, frame, .6); q = (c.z - 13.15) / .34; on = step(c.row(1) + .03, c.row(1) + .09, c.u) * (1 - step(c.row(3) - .09, c.row(3) - .03, c.u)) * band(.03, .97, c.v, .02); c.lay(on, mix(np.broadcast_to(lens, c.P.shape), rgb(78, 86, 98), .6 * step(.3, 1., q)), .25); c.glow += (on * band(.50, .78, q + .5 * (np.abs(c.y) - .34), .08) * .16)[..., None] * V(.9, 1, 1)
        m.add(name, np.array(R), HEAD, pane, loop=False, fine=1.5, inside=(0, 0, 13.3)); m.add(name + '-arm', pipe([(.10, .80, 13.40), (-.05, .82, 13.39), (-.22, .82, 13.34)], [(.03, .05)] * 3, 4, close=(True, True)), HEAD, plain(frame, .7), both=True, fine=.5); return
    R = []; a = np.radians([7, 9, 20, 33, 46, 49]); ca, sa = np.cos(a), np.sin(a); low = np.array([.10, .055, .0, .0, .05, .10])          # each pane bows round the face, close to it, its lower corners round
    for z, o, k in ((13.19, -.05, 1), (13.18, .015, 1), (13.335, .035, 0), (13.475, .02, -.3), (13.475, -.05, -.3)): R.append(np.c_[-.02 + (.70 + o) * ca + .02 * np.exp(-(a / .26) ** 2), (.79 + o) * sa, z + k * low])
    def dark(c): c.lay(c.all, frame, .5); q = (c.z - 13.18) / .30; on = band(.08, .92, q, .05) * band(.06, .94, c.v, .03); c.lay(on, mix(np.broadcast_to(lens, c.P.shape), lens * 1.5, step(.3, 1.1, q)), .22); c.open = .7; c.glow += (on * band(.62, .80, q, .06) * band(.52, .76, c.v, .05) * .22)[..., None] * V(.9, 1, 1)          # one small gleam in each
    m.add(name, np.array(R), HEAD, dark, loop=False, both=True, fine=1.8, inside=(0, 0, 13.3))
    m.add(name + '-bridge', pipe([(.66, -.10, 13.43), (.685, 0, 13.45), (.66, .10, 13.43)], [.026] * 3, 4, close=(False, False)), HEAD, plain(frame, .6), fine=.5)
    m.add(name + '-arm', pipe([(.44, .585, 13.43), (.20, .76, 13.42), (-.20, .815, 13.36)], [(.02, .035)] * 3, 4, close=(True, True)), HEAD, plain(frame, .7), both=True, fine=.5)

def earpiece(m, side=-1, colour=rgb(196, 178, 156)):
    """A bud in his ear, and a thin tube from it behind the ear down into the collar."""
    P = [(.0, .84, 13.10), (-.08, .90, 13.12), (-.24, .85, 13.04), (-.32, .66, 12.74), (-.37, .51, 12.36)]
    m.add('earpiece', pipe([(x, y * side, z) for x, y, z in P], [.055, .036, .03, .03, .03], 4, close=(True, False)), W_NECK, plain(colour, .6), fine=.5)

def dress_cap(m, crown=rgb(241, 241, 237), band_=rgb(46, 49, 76), peak=rgb(40, 40, 50), army=False):
    """A cap that sits high, with a wide stiff crown, a band, a short dark peak that leaves his face free from where one plays, and a plain round button. army: its band has the army's colour."""
    a = np.array(m.DOME); cs = np.cos(np.radians(a)); R = []
    #     z     middle front back half width, higher before than behind
    for z, x, f, b, w, tilt in [(13.60, -.10, .66, .80, .74, 0), (13.58, -.10, .78, .88, .84, 0), (13.92, -.10, .80, .90, .86, .04), (13.96, -.10, .84, .93, .89, .05), (14.24, -.10, 1.04, 1.08, 1.06, .12), (14.42, -.10, 1.13, 1.16, 1.16, .17), (14.52, -.10, 1.11, 1.14, 1.14, .19), (14.58, -.10, .97, .99, 1.00, .16), (14.60, -.10, .66, .66, .68, .10), (14.61, -.10, .26, .26, .27, .04), (14.61, -.10, 0, 0, 0, 0)]:
        P = ring((x, 0, 0), f, b, w, w, 2.05, m.DOME); P[:, 2] = z + tilt * cs - .10 * np.clip(-cs, 0, 1) * (z < 13.95); R.append(P)
    def paint(c):
        c.lay(c.all, crown, .9); drape(c, .012, 1.2, (1, 1, 1)); seam(c, c.s - c.p.lu * c.row(5) - .03, .035, .03, .14); on = band(-.1, c.row(3) - .004, c.u, .004); c.lay(on, ARMY if army else band_, .9, .02, team=army)
        d = np.hypot(c.y, c.z - 14.14); c.lay((c.x > 0) * (1 - step(.12, .15, d)), m.look['metal'], .5, .05); c.H += (c.x > 0) * .03 * np.exp(-(d / .08) ** 2)
    m.add('dresscap', np.array(R), HEAD, paint, fine=1.3); a = np.radians(np.linspace(-66, 66, 9)); R = []; C, S = np.cos(a), np.sin(a)
    for o, d in ((-.06, .05), (.15, -.02), (.26, -.10), (.24, -.14), (.12, -.07), (-.06, -.01)): R.append(np.stack([-.10 + (.78 + o * np.cos(a * 1.25)) * C, (.84 + o * .15) * S, 13.66 + .03 * C + d * np.cos(a * .9) - .05 * S ** 2], 1))
    def leather(c): c.lay(c.all, peak, .5); gleam(c, rgb(141, 144, 154), .5 * soft(c.u - .20, .09) * soft(c.y - .2, .5))
    m.add('dresscap-peak', np.array(R), HEAD, leather, loop=False, fine=1.1, inside=(.4, 0, 13.50))

# ---------------------------------------------------------------- what they hold, in the space of the bone `weapon`
def pistol(m, charge=False):
    """A plain pistol; its magazine is the `load`, and the new one in his left hand when he loads the `other`. No maker's mark. charge: the `other` is a small flat charge with a lamp, which he lays in `unpack`; it is no larger than a magazine, since he also has it in his hand when he loads."""
    L = m.look; metal = lambda k=1.: lambda c: (c.lay(c.all, L['gun'] * k, .6), light(c, .18)); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('load', 'weapon', (0, 0, -.3)); seat('muzzle', 'weapon', (1.5, 0, .45))
    def slide(c): metal()(c); c.H += .012 * np.sin(c.a * 60) * band(-.56, -.28, c.a, .02); c.lay(band(.25, .60, c.a, .015) * step(.3, .8, c.LN[..., 2]), L['gun'] * .6, rise=-.02)
    on('slide', block([-.62, 1.44], -.14, .14, .28, .66, .05), slide, flat=3, fine=1.2); on('frame', block([-.52, 1.18], -.12, .12, .10, .32, .04), metal(.85), flat=3); on('mouth', turned([(1.40, .09), (1.50, .08), (1.48, .04), (1.40, 0)], 6, (0, 0, .47)), metal(.7), flat=2, fine=.6)
    on('grip', pipe([(.06, 0, .30), (-.02, 0, -.02), (-.12, 0, -.36), (-.18, 0, -.60)], [(.13, .23), (.13, .21), (.13, .21), (.14, .23)], 8, up=(0, 1, 0)), plain(L['gun'] * .72, .85), fine=.8); on('guard', pipe([(.24, 0, .16), (.30, 0, -.10), (.56, 0, -.12), (.68, 0, .14)], [.04] * 4, 4, up=(0, 1, 0), close=(False, False)), metal(.85), fine=.4)
    on('sights', pillow((-.51, 0, .655), (0, 1, 0), (1, 0, 0), (0, 0, 1), .13, .11, .07, .02), metal(.7), loop=False, flat=3, fine=.5); m.add('magazine', block([-.26, .12], -.10, .10, -.42, -.28, .03, at=(-.07, 0, 0)), solid('load'), metal(.8), space='load', flat=3, fine=.6)
    def packed(c): c.lay(c.all, rgb(86, 92, 84), .85); c.lay(band(-.22, -.14, c.c, .015) + band(.16, .24, c.c, .015), rgb(54, 54, 58), .7, .02); d = np.hypot(c.a, c.c - .02); up = step(.5, .9, c.LN[..., 1]); c.lay(up * (1 - step(.11, .14, d)), rgb(46, 46, 50), .6, .02); c.lay(up * (1 - step(.05, .08, d)), rgb(232, 50, 36), .4); c.glow += (up * (1 - step(.05, .10, d)) * .35)[..., None] * V(1, .25, .2)
    if charge: m.add('charge', block([-.24, .24], -.12, .12, -.42, .42, .04), solid('other'), packed, space='other', flat=3)
    else: m.add('new-magazine', block([-.20, .10], -.08, .08, -.42, .38, .03), solid('other'), metal(.9), space='other', flat=3, fine=.7)

def slab(x0, x1, y0, y1, z0, z1, edge=.07):
    """A flat box that stands on its narrow side. Its ends close along a line from below to above and not in one point, where paint would run out in teeth."""
    n = block([x0, x1], y0, y1, z0, z1, edge); mid = (y0 + y1) / 2
    for i, x in ((0, x0), (-1, x1)): n[i] = [(x, mid, z) for z in n[i - 1 if i else 1][:, 2]]
    return n

def case(m, army=True, leather=rgb(46, 36, 38), w=6.6, h=3.35, d=1.14, low=.65):
    """A flat case that hangs from its handle, in the army's colour, with edges and two straps of leather. The lid, on his left and the thinner half, so that it stays off his leg, is the `load`, with its hinge at the bottom. `muzzle` lies inside: nothing flashes.
    Open it is lined with dark cloth: before him a field telephone with keys, where the movement `busy` has his fingers, its receiver and a map beside it, and sheets of paper in the pocket of the lid."""
    L = m.look; seat('load', 'weapon', (0, 0, -2.9)); seat('muzzle', 'weapon', (-.9, 0, -1.8)); felt = rgb(88, 84, 96); on = lambda name, net, bone, paint, **k: m.add(name, net, solid(bone), paint, space=bone, **k)
    def side(inner):
        def paint(c):
            c.lay(c.all, ARMY * .95 if army else leather, .9, team=army); drape(c, .015, 1.); q = np.minimum(w / 2 - np.abs(c.a), h / 2 - np.abs(c.c - c.c.min() - h / 2)); flat = np.abs(c.LN[..., 1]) > .6; c.col = c.col * (1 - .28 * np.exp(-((q - .25) / .35) ** 2) * flat)[..., None]; c.lay(band(.13, .22, q, .015) * flat, leather, .85, .02)          # the line lies inside of the edge: from afar its corners alone say which colour it has
            for x in (-1.15, 1.15): c.lay(1 - step(.07, .10, np.abs(c.a - x)), leather, .85, .035); c.lay((c.LN[..., 2] > .6) * (1 - step(.13, .16, np.abs(c.a - x))) * (np.abs(c.b) < .22), L['metal'], .5)          # a lock on each strap
            c.lay(np.maximum(step(-.5, -.8, c.LN[..., 2]), 1 - step(.52, .58, np.minimum(w / 2 - np.abs(c.a), .6) + np.minimum(np.minimum(c.c - c.c.min(), c.c.max() - c.c), .6))), leather * .8, .85, .02)          # its bottom and its corners are leather: dark at its edge, where the army's colour would be lost on sand
            c.lay((c.LN[..., 1] * inner > .5) * step(.07, .10, q), felt, .95); c.col = c.col * (1 - .35 * (c.LN[..., 1] * inner > .5) * np.exp(-((q - .1) / .22) ** 2))[..., None]
        return paint
    x = w / 2; on('case', slab(-x, x, -.59 * d, .0, -2.9 - low, -2.9 - low + h), 'weapon', side(1), flat=3); on('caselid', slab(-x, x, .0, .41 * d, -low, h - low), 'load', side(-1), flat=3)
    top = -2.9 - low + h; lo, hi = -2.72, top - .22
    def desk(c):
        up = step(.5, .9, c.LN[..., 1]); x, z = c.a, c.c; v = (z - lo) / (hi - lo); c.lay(c.all, rgb(78, 82, 86), .8); c.open = .45; box = lambda x0, x1, v0, v1, e=.03: up * band(x0, x1, x, e) * band(v0, v1, v, e / 2)
        c.lay(box(-1.38, 1.38, .06, .94), rgb(108, 112, 112), .7, .03); a, b = (x * 2.5) % 1, (v * 6.) % 1; c.lay(box(-1.2, 1.2, .167, .833) * (1 - step(.30, .40, np.abs(a - .5))) * (1 - step(.26, .36, np.abs(b - .5))), rgb(196, 197, 190), .8, .03)          # keys
        for q, lamp in ((-1.0, rgb(226, 60, 40)), (-.75, rgb(240, 176, 50))): r_ = np.hypot(x - q, (v - .885) * (hi - lo)); c.lay(up * (1 - step(.05, .08, r_)), lamp, .4); c.glow += (up * (1 - step(.05, .09, r_)) * .25)[..., None] * lamp
        c.lay(box(-2.92, -1.52, .05, .95), rgb(226, 219, 196), .95, .02); lie = cloud(c.P * 0 + np.stack([x, 0 * x, z], -1), 1.6, 9, 2); c.lay(box(-2.86, -1.58, .08, .92) * step(.52, .56, lie), rgb(170, 190, 142)); c.lay(box(-2.86, -1.58, .08, .92) * (1 - step(.018, .045, np.abs(lie - .44))), rgb(120, 158, 188)); [seam(c, np.where((up > .5) & (x < -1.52) & (x > -2.92), z - lo - (hi - lo) * q, 9), .03, .012, .18) for q in (.35, .65)]; c.lay(up * (1 - step(.05, .09, np.hypot(x + 2.05, z + 1.5))), rgb(206, 44, 34))          # a map, folded, and a spot on it
    on('desk', block([-w / 2 + .3, -1.4, 1.4, w / 2 - .3], -.06, .20, lo - .1, hi + .1, .05), 'weapon', desk, flat=3, fine=1.1)
    on('receiver', pipe([(2.15, .22, lo + .25), (2.15, .24, lo + .50), (2.15, .33, lo + .75), (2.15, .33, hi - .75), (2.15, .24, hi - .50), (2.15, .22, hi - .25)], [(.24, .12), (.27, .15), (.13, .09), (.13, .09), (.27, .15), (.24, .12)], 6, up=(0, 1, 0), close=(True, True)), 'weapon', lambda c: (c.lay(c.all, rgb(58, 58, 64), .6), light(c, .3)), fine=.7)
    def sheets(c):
        c.lay(c.all, rgb(232, 230, 220), .95); c.open = .5; z = c.c; right = c.a > .15; v = (z * 5.2) % 1; c.lay((np.abs(v - .5) < .16) * (edge_of(c, .16) > 0) * (np.abs(c.a - .15) > .2) * (z > 1.1) * (.55 + .45 * right), rgb(168, 168, 168)); seam(c, c.a - .15, .03, .03, .3); c.lay(1 - step(1.0, 1.04, z - .04 * np.cos(c.a * 1.2)), felt * 1.25, .95, .04); seam(c, z - .93, .025, .02, .2)          # two sheets that look out of a pocket
    m.add('sheets', np.array([[(q, -.03, z) for q in (-2.0, .15, 2.2)] for z in (.12, 1.0, 2.28)]), solid('load'), sheets, space='load', loop=False, flat=3, fine=.8, inside=(0, 1, 1.3))
    m.add('handle', pipe([(-.55, 0, -.48), (-.50, 0, -.12), (-.30, 0, 0), (.30, 0, 0), (.50, 0, -.12), (.55, 0, -.48)], [.07, .08, .10, .10, .08, .07], 6, up=(0, 1, 0), close=(False, False)), solid('weapon'), plain(leather * .8), space='weapon', fine=.6)
