# The body of a soldier of ours and what he wears: each a function with numbers to turn. A man is a list of calls (defender.py is the first); his colours are words in `look`.
from kit import *

PALETTE = dict(
    cloth=(rgb(118, 144, 80), rgb(154, 164, 106), rgb(86, 112, 60)), cover=(rgb(148, 158, 112), rgb(190, 186, 146), rgb(106, 122, 80)),          # base, light, dark
    vest=rgb(140, 121, 86), web=rgb(112, 96, 69), canvas=rgb(140, 129, 92), pad=rgb(108, 106, 76), leather=rgb(96, 72, 54), lace=rgb(128, 112, 84), sole=rgb(44, 38, 32),
    glove=rgb(134, 110, 77), palm=rgb(88, 74, 56), skin=rgb(212, 160, 122), hair=rgb(92, 72, 52), strap=rgb(84, 92, 62), iron=rgb(98, 102, 82), rubber=rgb(74, 74, 64), olive=rgb(95, 103, 67), gun=rgb(64, 70, 76), wood=rgb(146, 92, 50), scarf=(rgb(176, 166, 138), rgb(200, 190, 160), rgb(140, 128, 102)))

# ---------------------------------------------------------------- weights, on his left side
def W_TRUNK(P):
    """The spine, and below the belt the skirt of the jacket goes half way with the thigh on its side."""
    out = W_SPINE(P); low = .55 * (1 - step(7.6, 8.5, Z(P))) * step(.25, .9, np.abs(Y(P))); out = {k: x * (1 - low) for k, x in out.items()}
    out['leg_l'] = low * (Y(P) > 0); out['leg_r'] = low * (Y(P) <= 0); return out
W_SPINE = chain(('hips',), ('spine', Z, 8.2, 9.3), ('chest', Z, 9.4, 10.7), ('neck', lambda P: Z(P) - np.abs(Y(P)) * .5, 11.6, 12.3))
W_ARM = chain(('chest',), ('shoulder_l', Y, .6, 1.3), ('arm_l', Y, 1.15, 2.1), ('forearm_l', Y, 3.62, 4.58), ('twist_l', Y, 4.7, 5.4), ('hand_l', Y, 5.85, 6.35))
W_LEG = chain(('hips',), ('leg_l', lambda P: -Z(P), -8.0, -6.7), ('shin_l', lambda P: -Z(P), -4.7, -3.7), ('foot_l', lambda P: -Z(P), -1.75, -.85))
W_FOOT = chain(('foot_l',), ('toes_l', X, .75, 1.35))
W_NECK = chain(('chest',), ('neck', Z, 11.7, 12.2), ('head', Z, 12.25, 12.85))
def W_FIST(P):
    """The hand without its index finger: palm, and three fingers as one that bend at the knuckles and in the middle."""
    return chain(('hand_l',), ('fist_l', Y, 6.86, 7.12), ('fist2_l', Y, 7.38, 7.62))(P)
W_INDEX = chain(('hand_l',), ('index_l', Y, 6.84, 7.12), ('index2_l', Y, 7.38, 7.62))
HEAD = solid('head')

COLS = sides(18, 38, 60, 80, 100, 122, 143, 162)
def crumple(net, axis, zones, seed=1):
    """Folds in the outline: between from and to the rings of a sleeve or a leg bulge and pinch by turns, aslant, each side by itself. zones: [(from, to, how much)] along the net's axis (0, 1, 2)."""
    g = np.random.default_rng(seed); net = net.copy(); others = [k for k in range(3) if k != axis]
    for i, row in enumerate(net):
        c = row.mean(0); amp = max((a * step(0, .25, min((c[axis] - lo), (hi - c[axis])) / (hi - lo) + .05) for lo, hi, a in zones if lo < c[axis] < hi), default=0)
        if not amp: continue
        d = row - c; t = np.arctan2(d[:, others[1]], d[:, others[0]]); w = (1 if i % 2 else -1) * (.65 + .55 * np.cos(t - g.uniform(0, 6.3))) + .35 * np.cos(2 * t + g.uniform(0, 6.3))
        for k in others: net[i, :, k] = c[k] + d[:, k] * (1 + amp * w)
        net[i, :, axis] += amp * .9 * np.cos(t + g.uniform(0, 6.3))
    return net

# 2027-01-02: nothing on a man makes a real flag or a real badge, in whatever army's colour. A golden star on a red cap did.
def the_badge(c, z, size=.21):
    """China's badge at the front of what he wears on his head: a plain round button of brass with a raised rim, and no sign on it."""
    q = np.hypot(c.y, c.z - z) / size; on = (1 - step(.62, .68, q)) * (c.x > .3); c.lay(on, rgb(214, 176, 84), .6, .02); c.lay(band(.40, .48, q, .03) * on, rgb(150, 116, 48), .6, -.01)

class Man:
    """Collects the parts of one man."""
    def __init__(m, **look): m.look = {**PALETTE, **look}; m.parts = []; m.only = None
    def add(m, name, net, bones, paint, **k): p = Part(name, net, bones, paint, **{'only': m.only, **k}); m.parts.append(p); return p
    def part(m, name): return next(p for p in m.parts if p.name == name)
    def cloth(m, c, seed=3, **k): c.lay(c.all, camo(c, *m.look['cloth'], seed=seed, **k))

    # ------------------------------------------------------------ trunk and limbs
    def trunk(m, girth=1., vest=True, shoulders=0., army=False, belt=True, over=None):
        """Hips, belt, jacket, shoulders and collar in one skin; with `vest` the plate carrier over it, with `army` its chest and back in the army's colour. over: more paint (a waistcoat)."""
        L = m.look; v = .0 if vest else -.13
        #     z     cx    front back  half width  boxy  lower at the sides
        R = [(7.00, 0, .30, .42, .55, 2.0, 0), (7.40, 0, .70, .84, 1.20, 2.1, 0), (7.62, 0, 1.00, 1.12, 1.64, 2.2, 0), (8.12, -.01, 1.00, 1.12, 1.58, 2.3, 0), (8.60, -.03, .91, .98, 1.42, 2.3, 0),
             (8.66, -.03, .98, 1.04, 1.48, 2.3, 0), (9.00, -.05, .98, 1.02, 1.46, 2.3, 0), (9.06, -.05, .93, .94, 1.39, 2.3, 0), (9.38, -.06, 1.06, 1.00, 1.45, 2.3, 0),
             (9.42, -.07, 1.20 + v, 1.12 + v, 1.54 + v, 2.8 if vest else 2.3, 0), (10.15, -.08, 1.28 + v, 1.13 + v, 1.58 + v, 2.8 if vest else 2.3, -.05), (10.9, -.10, 1.24 + v, 1.14 + v, 1.60 + v, 2.8 if vest else 2.3, -.2), (11.62, -.11, .98, 1.02, 1.46, 2.8, -.95),
             (11.66, -.11, .82, .88, 1.32 + shoulders, 2.6, -.95), (11.92, -.12, .68, .72, 1.20, 2.2, 0), (12.08, -.11, .58, .64, .78, 2.0, 0), (12.34, -.05, .64, .66, .70, 2.0, 0), (12.24, -.06, .50, .54, .55, 2.0, 0)]
        dip = lambda low: np.array([low * abs(math.sin(math.radians(a))) ** 3 for a in COLS])
        net = np.array([ring((cx, 0, z), f * girth, b * girth, w * girth, w * girth, n, COLS, dip(d)) for z, cx, f, b, w, n, d in R]); net = crumple(net, 2, [(7.5, 8.6, .035)], 3)
        def paint(c):
            y = np.abs(c.y); front = c.x > 0; m.cloth(c); drape(c, .03); at = lambda i: c.p.lu * c.row(i)
            folds(c, at(3), .55, 7, .045, .14, .8, (-.5, .5), seed=2); folds(c, at(8), .22, 5, .04, .11, .7, (-.3, .3), seed=4); folds(c, at(14), .35, 6, .035, .12, .6, (-.5, .5), seed=6)
            if not vest: folds(c, at(10), .8, 8, .05, .16, .9, (-.6, .6), seed=8)
            seam(c, np.where(front & ((c.u < c.row(9)) | (not vest)), c.y, 9), .035)
            if belt: c.lay(c.rows(5, 7, .003), L['web'], rise=.03); c.lay(c.rows(5, 7, .003) * band(-.3, .3, c.y) * front, L['web'] * 1.12, .6, .03)
            if over: over(c)
            if vest:
                on = c.rows(9, 13, .003); c.H *= 1 - on; c.lay(on, L['vest'])
                for z in (9.68, 10.03, 10.38, 10.73, 11.08): c.lay(on * band(z - .09, z + .09, c.z, .02) * (1 - step(10.95, 11.25, c.z) * .6), L['vest'] * .97, rise=.014)
                c.lay(on * np.maximum(1 - step(0, .10, (c.u - c.row(9)) * c.p.lu), step(-.16, -.04, (c.u - c.row(13)) * c.p.lu)), L['web'], rise=.02); seam(c, np.where(on > .5, y - 1.18, 9), .03)
                if army: d = np.maximum(np.maximum(10.12 - c.z, (c.u - c.row(13)) * c.p.lu + .20), .09 - np.abs(c.x + .05)); c.lay(1 - step(-.03, .03, d - .07), L['vest'] * .8, rise=.02); c.lay(1 - step(-.03, .03, d), ARMY, .9, .02, team=True)
        m.body = m.add('trunk', net, W_TRUNK, paint, fine=.95); return m.body

    def sleeves(m, until=5.98, name='sleeve', army=True, loose=1., fine=1.):
        """Both arms in cloth; until < 5 they are rolled up there, and `forearms` go on."""
        R = [(1.00, .45, .45, .5, .5), (1.46, .72, .74, .80, .78), (1.84, .74, .73, .80, .76), (2.30, .69, .68, .73, .71), (2.80, .62, .61, .65, .66), (3.18, .59, .59, .60, .63), (3.50, .55, .55, .57, .59), (3.74, .59, .57, .58, .62), (3.95, .55, .53, .53, .62), (4.14, .57, .54, .52, .68), (4.36, .54, .53, .53, .61),
             (4.60, .58, .56, .58, .60), (4.84, .54, .54, .56, .55), (5.10, .55, .56, .57, .55), (5.40, .49, .50, .52, .51), (5.72, .47, .49, .49, .49), (5.98, .37, .37, .38, .38)]
        rolled = until < 5.5; R = [(y, *(r * (1 + (loose - 1) * step(1.6, 2.6, y)) for r in rs)) for y, *rs in R if y <= until]
        if rolled: y, *rs = R[-1]; R = R[:-1] + [(y - .30, *(r + .02 for r in rs)), (y - .28, *(r + .11 for r in rs)), (y + .05, *(r + .12 for r in rs)), (y + .10, *(r - .02 for r in rs)), (y - .05, *(r - .12 for r in rs))]
        z = lambda y: 11.45 + .05 * step(2.4, 1.4, y); net = crumple(limb([((-.05, y, z(y)), a, b, l, r, 2.) for y, a, b, l, r in R], round_(11), ((0, 0, 1), (1, 0, 0))), 1, [(3.2, min(5.2, until - .35), .07 * loose), (1.9, 3.1, .03)], 2)
        def paint(c):
            m.cloth(c, 5); drape(c, .03, stretch=(1, .45, 1)); el = np.interp(4.12, c.P[:, 0, 1], c.s[:, 0])
            folds(c, el, .55, 6, .055, .15, .75, (-.55, .55), (.45, 1.0), 2); folds(c, el - 1.1, .6, 3, .035, .17, .9, (-.9, .9), seed=9); folds(c, .5, .4, 4, .04, .14, .8, (-.5, .5), seed=8)
            if not rolled: folds(c, el + 1.3, .55, 4, .035, .15, .8, (-.6, .6), seed=7)
            else: seam(c, c.y - until + .28, .05, .03, .12); seam(c, c.y - until + .06, .04, .02, .10)
            dark = m.look['cloth'][0] * .84
            if army:          # a large calm field on the upper arm, and a band at the wrist
                d = (c.v * 360 - 180) * .0115; q = (np.abs((c.y - 2.62) / .95) ** 4 + np.abs(d / 1.16) ** 4) ** .25; on = 1 - step(.98, 1.02, q); c.H *= 1 - .7 * on; c.lay(on, dark, rise=.012); c.lay(1 - step(.89, .92, q), ARMY, .9, .012, team=True)
                if not rolled: c.lay(band(5.36, 5.80, c.y, .02), dark, rise=.012); c.lay(band(5.41, 5.75, c.y, .015), ARMY, .9, team=True)
        return m.add(name, net, W_ARM, paint, both=True, fine=fine)

    def forearms(m, start=3.9, name='forearm', colour=None, fine=.9):
        """Bare lower arms, up to the glove."""
        R = [(start, .40, .40, .41, .42), (4.35, .43, .42, .43, .47), (4.85, .42, .42, .44, .43), (5.35, .35, .36, .37, .36), (5.8, .29, .30, .33, .32), (6.12, .25, .26, .32, .31)]
        net = limb([((-.05, y, 11.45), a, b, l, r, 2.) for y, a, b, l, r in R], round_(10), ((0, 0, 1), (1, 0, 0))); skin = m.look['skin'] if colour is None else colour
        def paint(c): c.open = .25; c.lay(c.all, skin * .95, .7); c.H += .04 * np.exp(-((c.x + .2) / .08) ** 2) * (c.z > 11.5); c.col = c.col * (.94 + .1 * cloud(c.P, 1.4, 4, 2))[..., None]
        return m.add(name, net, W_ARM, paint, both=True, fine=fine)

    def trousers(m, loose=1., bloused=True, army=False, seed=7, colour=None):
        """Two legs; bloused: gathered over the top of the boots. colour: base, light and dark, if they are of another cloth than the rest."""
        R = [(0, 8.05, .72, .84, .66, .60), (0, 7.30, .84, .94, .82, .72), (.03, 6.60, .85, .88, .80, .73), (.05, 5.90, .80, .81, .78, .70), (.06, 5.35, .76, .77, .74, .68), (.07, 5.00, .71, .71, .69, .66), (.07, 4.74, .73, .69, .70, .67), (.07, 4.46, .69, .63, .66, .63), (.07, 4.18, .71, .60, .66, .63),
             (.05, 3.90, .65, .66, .64, .62), (.03, 3.60, .67, .73, .69, .66), (.01, 3.28, .65, .75, .69, .66), (0, 2.98, .71, .80, .75, .71), (-.02, 2.70, .67, .76, .70, .66), (-.03, 2.44, .75, .84, .77, .73), (-.03, 2.20, .54, .62, .56, .54)]
        if not bloused: R = R[:13] + [(-.02, 2.5, .72, .80, .74, .71), (-.03, 1.9, .73, .80, .74, .71), (-.03, 1.35, .74, .80, .75, .72), (-.03, 1.15, .66, .72, .67, .64)]
        net = crumple(limb([((x, .8, z), *(r * (1 + (loose - 1) * step(8, 6.5, z)) for r in (f, b, l, w)), 2.1) for x, z, f, b, l, w in R], round_(12), ((1, 0, 0), (0, 1, 0))), 2, [(3.3, 5.3, .05 * loose), (2.3, 3.3, .055 * loose), (5.3, 7.2, .025)], 5)
        def paint(c):
            m.cloth(c, seed) if colour is None else c.lay(c.all, camo(c, *colour, seed=seed)); drape(c, .04); z = -c.z
            folds(c, -4.3, .6, 6, .055, .16, .8, (-.5, .5), (-.25, .25), 3, z); folds(c, -6.9, .7, 5, .045, .19, 1.0, (-.9, .9), None, 5, z); folds(c, -5.4, .6, 3, .035, .2, .9, (-.9, .9), None, 11, z); folds(c, -2.95, .42, 5, .05, .17, 1.1, (-.3, .3), None, 8, z); seam(c, (c.v - .75) * c.p.lv, .03)
            if army: c.lay(band(5.1, 6.9, c.z, .03) * band(.55, .95, c.v, .01), ARMY, .9, .015, team=True)
        m.leg = m.add('trouser', net, W_LEG, paint, both=True); return m.leg
    def knees(m, army=True):
        """Pads over the trousers, on straps."""
        a = np.radians([-76, -56, -28, 0, 28, 56, 76]); R = []; net = m.leg.net
        for z, o in [(5.06, -.10), (4.88, .14), (4.52, .20), (4.18, .21), (3.84, .17), (3.64, -.10)]:
            R.append([(.07 + (.72 + (o if abs(t) < 1.2 else -.12)) * math.cos(t), .8 + (.68 + (o if abs(t) < 1.2 else -.12)) * math.sin(t), z) for t in a])
        def paint(c): c.lay(c.all, m.look['pad'], .85); d = edge_of(c, .12); army and c.lay(step(0, .05, d), ARMY, .8, .04, team=True); [seam(c, np.where(d > .08, c.z - q, 9), .07, .025, .05) for q in (4.60, 4.12)]
        m.add('knee', np.array(R), W_LEG, paint, loop=False, both=True)
        old = m.leg.paint
        def straps(c): old(c); [c.lay(band(q - .09, q + .09, c.z + .06 * np.cos(c.v * 2 * np.pi), .02), m.look['web'], rise=.03) for q in (4.72, 3.74)]
        m.leg.paint = straps

    def boots(m, length=1., wide=1., laced=True):
        """Shaft and shoe with a sole."""
        L = m.look; net = limb([((-.04, .8, 2.5), .52, .60, .54, .52, 2.1), ((-.05, .79, 1.95), .50, .58, .52, .50, 2.1), ((-.05, .78, 1.45), .55, .61, .53, .51, 2.1), ((-.04, .78, 1.1), .62, .62, .52, .51, 2.1), ((-.05, .78, .74), .50, .56, .45, .44, 2.1)], round_(10), ((1, 0, 0), (0, 1, 0)))
        def shaft(c):
            c.lay(c.all, L['leather'], .8); f = np.abs(c.v - .5) * c.p.lv; folds(c, 1.25, .4, 4, .035, .09, .8, (-.2, .2), seed=3); c.lay(c.rows(0, 1, .003) * (1 - step(0, .22, c.s)), L['leather'] * .8, rise=.03)
            if laced: c.lay(band(-1, .17, f, .02), L['leather'] * .72, rise=-.02); [c.lay(band(z - .05, z + .05, c.z + (f - .1) * .35, .015) * band(-1, .22, f, .02), L['lace'], rise=.03) for z in np.arange(.9, 2.5, .2)]
        S = [(-.98, 0, .14, 0), (-.94, .34, .96, .24), (-.78, .50, 1.20, .24), (-.40, .57, 1.38, .24), (.12, .57, 1.42, .24), (.55, .62, 1.18, .24), (1.0, .68, 1.0, .24), (1.42, .68, .88, .24), (1.74, .58, .76, .24), (1.95, .36, .60, .26), (2.02, 0, .15, 0)]; R = []
        for x, w, h, s in S:
            w *= wide
            if not w: R.append([(x, 0, h)] * 10); continue
            R.append([(x, y, z) for y, z in [(-w * 1.05, .0), (-w * 1.09, s), (-w, s + .04), (-w * .90, h * .68), (-w * .45, h * .98), (w * .45, h * .98), (w * .90, h * .68), (w, s + .04), (w * 1.09, s), (w * 1.05, .0)]])
        P = np.array(R); P[..., 0] = np.where(P[..., 0] > 0, P[..., 0] * length, P[..., 0]); P = P @ about('z', 5).T + V(.2, .78, 0)
        def shoe(c):
            c.lay(c.all, L['leather'], .8); s = .26; x = c.a - .2; k = c.p.kv; c.lay(1 - step(k[1] - .004, k[1] + .008, c.v) * (1 - step(k[8] - .008, k[8] + .004, c.v)), L['sole'], .9); cut = (1 - step(.10, .13, c.z)) * (.5 + .5 * np.sign(np.sin(x * 15))); c.H -= cut * .04; c.col = c.col * (1 - .25 * cut[..., None])
            w = c.y - .78 - np.maximum(x, 0) * .087
            if laced: c.lay(band(.0, 1.02, x) * band(-.20, .20, w), L['leather'] * .74, rise=-.02); [c.lay(band(q - .05, q + .05, x - np.abs(w) * .3, .015) * band(-.25, .25, w) * step(.5, .6, c.z), L['lace'], rise=.03) for q in np.arange(.15, 1.0, .2)]
            seam(c, np.where(c.z > s + .05, x - 1.28 + w * w * .9, 9), .03); seam(c, np.where(c.z > s + .05, x + .35 + (c.z - .6) * .25, 9), .03)
        m.add('shaft', net, W_LEG, shaft, both=True, fine=.9); m.add('foot', P, W_FOOT, shoe, both=True, flat=2, point=False, fine=.9)

    def rags(m, top, army=(1, 4, 7), foot=(1,), width=.66, pale=rgb(224, 206, 150), dust=rgb(178, 148, 98), dusty=1.):
        """Torn strips wound round the legs from the feet up to `top`, each another piece: undyed cloth, and some in the army's colour (`army`, counted from the ground; `foot`, from the toes). They overlap and crumple, here and there what is below shows between two, and they are dusty at the feet (`dusty`: how much; on snow and grass the dust takes the feet from who looks for him)."""
        def wind(c, top, along, army):
            n = 2 * noise(c.P, 2.2, 21) - 1; q = along + .10 * n + .05 * np.sin(c.v * 12.6); i = np.floor(q / width).astype(int); d = q - i * width; on = 1 - step(top - .04, top + .04, c.z + .10 * np.sin(c.v * 9) + .06 * n)
            tone = np.array([.96, 1.02, .88, 1., .93, .85, 1.03, .90])[i % 8] * (.90 + .20 * cloud(c.P, 1.3, 15, 2)); dyed = np.isin(i, army) * 1.
            crease = 2 * noise(np.stack([c.v * c.p.lv * .9 + i * 3.7, q * 5.5, i * 2.3], -1), 1., 27) - 1; edge = step(0, .10, d) * (1 - .55 * step(.12, width, d))
            c.H *= 1 - on; c.lay(on * (1 - dyed), pale * 1., .95); c.lay(on * dyed, ARMY * .92, .95, team=True); c.H += on * (.045 * edge + .035 * crease)
            c.col = c.col * (1 + on * (tone - 1) + on * .10 * crease - on * .10 * np.exp(-(d / .09) ** 2))[..., None]
            hole = on * step(.55, .80, noise(np.stack([c.v * c.p.lv * .55, i * 5.1, i * 1.7], -1), 1., 33)) * (1 - step(.03, .15, d)) * step(1.2, 1.5, c.z); c.lay(hole * .8, rgb(104, 84, 58), .95, -.04)
            old = on * np.clip((1 - step(.15, 1.7, c.z)) * (.18 + .8 * cloud(c.P, 1.6, 9, 2)), 0, .65) * dusty; c.col = mix(c.col, dust, old); c.team = c.team * (1 - old)
        leg = m.part('trouser'); old = leg.paint
        def shin(c): old(c); wind(c, top, c.z + c.v * width, army)
        leg.paint = shin
        for name in ('shaft', 'foot'):
            part = m.part(name); was = part.paint
            def below(c, was=was, name=name): was(c); keep, sole = c.H.copy(), step(.24, .30, c.z); col, team = c.col.copy(), c.team.copy(); wind(c, 9, *((c.z + c.v * width, army) if name == 'shaft' else ((2.15 - c.x) * .8 + .3 * c.z, foot))); c.col = mix(col, c.col, sole); c.team = team + (c.team - team) * sole; c.H = keep + (c.H - keep) * sole
            part.paint = below

    def hands(m, glove=True, fine=1.05):
        """Each in three skins: palm with three fingers, index finger, thumb. At rest half open; the bones close them."""
        L = m.look; back = L['glove'] if glove else L['skin']; inner = L['palm'] if glove else L['skin'] * .9
        # columns: round the hand from the little finger's edge over the back; dips between the fingers
        def sec(y, z, x0, x1, t, dip=0., lift=0.):
            w = x1 - x0; k = np.array([.04, .20, .34, .50, .66, .96]); top = [(x0 + w * a, y, z + t * (.7 if a in (.04, .96) else 1) - (dip if a in (.34, .66) else 0) + lift * math.sin(a * 3.14)) for a in k]; return [(x0 - .03, y, z)] + top + [(x1 + .03, y, z)] + [(x0 + w * a, y, z - t * (.7 if a in (.04, .96) else 1) + (dip if a in (.34, .66) else 0)) for a in k[::-1]]
        R = [sec(5.72, 11.45, -.36, .28, .34), sec(5.98, 11.45, -.36, .28, .33), sec(6.08, 11.45, -.30, .22, .24), sec(6.30, 11.43, -.40, .30, .22, 0, .03), sec(6.65, 11.42, -.47, .40, .20, .01, .04), sec(6.95, 11.40, -.46, .40, .19, .02, .04), sec(7.06, 11.38, -.45, .12, .16, .03), sec(7.30, 11.35, -.45, .12, .145, .035), sec(7.48, 11.32, -.45, .12, .145, .03), sec(7.68, 11.26, -.44, .11, .135, .035), sec(7.86, 11.20, -.41, .09, .11, .02)]
        R.append([tuple(np.mean(R[-1], 0) + V(0, .07, -.02))] * len(R[0])); net = np.array(R)
        def palm(c):
            c.lay(c.all, back, .85); u = c.u; below = step(.45, .8, -c.LN[..., 2])
            if glove: c.lay(below * (c.y > 6.1), inner); c.lay(c.rows(0, 2, .01), L['glove'] * .9, rise=.02); c.lay(band(5.80, 5.92, c.y, .02), L['web'], rise=.03); c.lay(band(6.78, 7.02, c.y, .03) * step(.5, .8, c.LN[..., 2]) * (c.x > -.44) * (c.x < .36), L['palm'] * 1.1, .8, .05)
            else: c.open = .2; c.col = mix(c.col, inner, below * .6)
            for x in (-.27, -.07): seam(c, np.where(c.y > 7.0, c.x - x, 9), .035, .03, .22)
            for y in (7.06, 7.49): seam(c, np.where(c.LN[..., 2] > 0, c.y - y, 9), .05, .015, .10)
        def finger(c): c.lay(c.all, back, .85); c.open = 0 if glove else .2; c.lay(step(.3, .8, -c.LN[..., 2]) * .8, inner); [seam(c, c.y - y, .05, .015, .12) for y in (7.06, 7.49)]
        m.add('palm', net, W_FIST, palm, both=True, fine=fine)
        m.add('index', pipe([(.26, 6.82, 11.40), (.26, 7.02, 11.40), (.26, 7.26, 11.37), (.26, 7.50, 11.33), (.25, 7.72, 11.26), (.24, 7.90, 11.18)], [.14, .145, .138, .14, .13, .10], 6, close=(False, True), turn=30), W_INDEX, finger, both=True, fine=fine)
        m.add('thumb', pipe([(.18, 6.24, 11.34), (.34, 6.44, 11.24), (.45, 6.70, 11.14), (.47, 6.92, 11.07), (.45, 7.12, 11.02)], [.17, .18, .155, .15, .11], 6, close=(False, True), turn=30), solid('thumb_l'), finger, both=True, fine=fine)

    # ------------------------------------------------------------ head
    def head(m, name='head', eyes=True, beard=.55, jaw=1., mood=0., fine=1.7, skull=False, full=0., skin=None, bald=False):
        """Face with sockets, nose, cheekbones and chin; neck. eyes: painted open eyes (under dark glasses nobody sees them). skull: closed above, with hair; full: how thick a full beard is."""
        L = m.look; A = sides(9, 21, 35, 54, 78, 104, 140); SKIN = L['skin'] if skin is None else skin
        #      z    middle line, beside it, socket or mouth's end, cheek   half width  back
        R = [(12.36, .06, .05, .03, .02, .40, .55), (12.44, .46, .43, .36, .24, .46 * jaw, .70), (12.56, .52, .49, .42, .33, .55 * jaw, .80), (12.72, .49, .47, .42, .37, .62 * jaw, .85), (12.80, .53, .50, .44, .39, .65, .87), (12.90, .55, .51, .45, .41, .68, .88), (13.03, .70, .57, .46, .45, .72, .88), (13.16, .66, .54, .48, .47, .75, .88), (13.32, .55, .49, .42, .45, .76, .88), (13.48, .56, .53, .50, .45, .76, .88), (13.74, .50, .49, .45, .40, .76, .88)] + ([(14.0, .40, .39, .36, .30, .70, .84)] if skull else []); N = []
        for z, mid, b, so, ch, w, k in R:
            P = ring((-.02, 0, z), .5 + ch, k, w, w, 2.3, A)
            for j, a in enumerate(A):
                if abs(a) < 80: P[j, 0] = .02 + np.interp(abs(a), [0, 9, 21, 35, 54, 78], [mid, b, so, ch, ch - .14, ch - .40])          # round towards the temples
                if abs(a) == 9: P[j, 1] = math.copysign(.14 if 12.95 < z < 13.1 else .12, a)
            if full and z < 13.0: k_ = full * (.16 if z > 12.5 else .10) * step(13.05, 12.85, z); d = P - V(-.02, 0, z); P = P + unit(d * V(1, .8, 0)) * step(118, 70, np.abs(np.array(A)))[:, None] * k_ * (np.array([abs(a) > 30 or z < 12.75 for a in A]))[:, None]; P[:, 2] -= full * .10 * (z < 12.6)
            N.append(P)
        if skull: N += [ring((-.22, 0, z), l, l, w, w, 2.1, A) for z, l, w in [(14.20, .50, .57), (14.32, .32, .36), (14.37, .13, .15), (14.38, 0, 0)]]
        def paint(c):
            y, z, x = np.abs(c.y), c.z, c.x; c.open = .4; c.lay(c.all, SKIN, .7); f = step(.15, .55, x)
            chin = step(12.97, 12.74, z) * step(-.05, .45, x); c.col = mix(c.col, SKIN * V(.80, .78, .78), beard * chin * (1 - band(-1, .25, y, .05) * band(12.74, 12.87, z, .03)))
            c.col = mix(c.col, SKIN * V(1.05, .88, .80), .5 * np.exp(-((z - 13.04) / .15) ** 2 - ((y - .42) / .2) ** 2) * f); c.col = mix(c.col, SKIN * V(1.02, .86, .78), .4 * np.exp(-((z - 13.02) / .08) ** 2 - (y / .13) ** 2) * f)
            lip = np.exp(-(y / .21) ** 4) * f; c.lay(.6 * lip * band(12.755, 12.85, z + y * y * .5, .018), SKIN * V(.86, .66, .62)); seam(c, np.where((y < .25) & (x > .4), z - 12.80 + y * y * (.5 - mood), 9), .016, .006, .36)
            c.H += .05 * lip * np.exp(-((z - 12.82) / .07) ** 2) + .05 * np.exp(-((z - 12.52) / .09) ** 2 - (y / .2) ** 2) * f - .04 * np.exp(-((z - 12.67) / .05) ** 2 - (y / .25) ** 2) * f + .04 * np.exp(-((z - 13.08) / .12) ** 2 - ((y - .45) / .16) ** 2) * f
            c.H -= .016 * np.exp(-(((y - .30) - (13.0 - z) * .5) / .06) ** 2) * band(12.79, 13.06, z, .05) * f; c.col *= 1 - .5 * (np.exp(-((z - 12.95) / .03) ** 2 - ((y - .075) / .04) ** 2) * (x > .5))[..., None]
            if eyes:
                e = np.hypot((y - .30) / .155, (z - 13.325) / .062); on = (1 - step(.85, 1.1, e)) * f; c.lay(on, rgb(226, 222, 212), .4); c.lay(on * (1 - step(.050, .070, np.hypot(y - .29, z - 13.33))), rgb(58, 48, 38), .3); c.lay(.8 * f * band(-.02, .025, z - 13.385 + (y - .30) ** 2 * 1.4, .012) * band(.13, .47, y, .02), SKIN * .42)
                c.col *= 1 - .22 * (np.exp(-((z - 13.24) / .05) ** 2 - ((y - .30) / .16) ** 2) * f)[..., None]
            brow = f * band(-.03, .035, z - 13.475 + np.abs(y - .28) * .20 - (.28 - y) * mood * .3, .018) * band(.12, .50, y, .03); c.lay(.85 * brow, L['hair'], rise=.02)
            if not bald: c.lay(np.maximum(step(-.27, -.5, x) * step(12.55, 12.75, z), step(13.72, 13.86, z + .25 * step(.2, -.3, x))), L['hair'])
            if full: edge = 12.90 + .42 * step(.42, -.05, x) + .02 * np.sin(y * 30); hair = (1 - step(-.05, .05, z - edge)) * step(-.42, -.22, x) * (1 - np.exp(-((z - 12.80) / .04) ** 4 - (y / .17) ** 4)); hair = np.maximum(hair, .9 * np.exp(-((z - 12.895 + y * .12) / .04) ** 2) * (1 - step(.24, .32, y)) * f); c.lay(hair * .9, L['hair'] * (.95 + .25 * cloud(c.P * V(3, 3, 1), 1.5, 8, 2))[..., None]); c.H += .02 * hair
        m.add(name, np.array(N), HEAD, paint, fine=fine)
    def ears(m, name='earlobe', skin=None):
        """For who wears nothing over them."""
        S = m.look['skin'] if skin is None else skin
        def paint(c): c.open = .3; c.lay(c.all, S * V(1.02, .92, .88), .7); d = np.hypot((c.x + .10) / .09, (c.z - 13.18) / .15); c.lay(.5 * (1 - step(.6, 1.1, d)), S * .62, rise=-.03)
        m.add(name, pillow((-.10, .74, 13.16), (-1, .35, 0), (.05, 0, 1), (.25, 1, 0), .30, .46, .13, .06, top=1.25, sink=.08), HEAD, paint, loop=False, flat=1.3, both=True, fine=1.3)
    def neck(m, name='neck'):
        m.add(name, np.array([ring((x, 0, z), f, b, w, w, 2, round_(8)) for x, z, f, b, w in [(-.07, 12.0, .44, .5, .46), (-.02, 12.72, .46, .5, .48)]]), W_NECK, lambda c: (c.lay(c.all, m.look['skin'] * .9, .7), setattr(c, 'open', .45)), fine=.4)
    def goggles(m, name='goggles', up=0., lens=(rgb(34, 40, 42), rgb(70, 84, 86)), frame=rgb(84, 80, 62)):
        """Goggles over the eyes."""
        a = np.linspace(-84, 84, 11); c_, s_ = np.cos(np.radians(a)), np.sin(np.radians(a)); nose = .10 * np.exp(-(a / 14) ** 2); R = []
        for z, o in [(13.10, -.10), (13.12, .06), (13.34, .12), (13.60, .07)]: R.append(np.c_[-.02 + (1.14 + o) * c_, (.80 + o) * s_, z + up + nose * (1 if z < 13.3 else 0)])
        def paint(c):
            c.lay(c.all, frame, .8); d = edge_of(c, .13); on = step(-.015, .02, d - .05 * np.exp(-((c.v - .5) / .05) ** 2)) * band(.12, .88, c.v, .02); q = (c.z - 13.14 - up) / .42
            c.H -= .03 * on; c.lay(on, mix(np.broadcast_to(lens[0], c.P.shape), lens[1], step(.2, 1.1, q)), .25); c.glow += (on * band(.52, .86, q + .10 * np.cos(2 * np.pi * (c.v - .5)), .07) * band(.2, .8, c.v, .1) * .14)[..., None] * V(.9, 1, 1)
        m.add(name, np.array(R), HEAD, paint, loop=False, fine=1.4)

    DOME = sides(20, 41, 62, 82, 102, 122, 142, 161)
    def helmet(m, wide=1.15, front=1.24, back=1.36, top=14.66, army=True, name='helmet', fine=1.2):
        """The American one: covered with cloth, low over the neck, cut over the ears, a short brim. With strap and ear pieces."""
        L = m.look; a = np.array(m.DOME); s = np.abs(np.sin(np.radians(a))); c_ = np.cos(np.radians(a)); rim = np.where(c_ > 0, 13.62 - .52 * s ** 2.5, 13.10 - .22 * np.abs(c_)); R = []
        for t, k in [(.16, .68), (-.02, .90), (0, 1.0), (.10, 1.035), (.26, 1.037), (.45, .985), (.64, .87), (.80, .67), (.92, .42), (.98, .21), (1., 0.)]:
            P = ring((-.02, 0, 0), front * k + (.07 if t < .05 else 0), back * k, wide * k, wide * k, 2.1, m.DOME); P[:, 2] = rim + (top - rim) * t; R.append(P)
        def paint(c):
            c.lay(c.all, camo(c, *L['cover'], size=.85, seed=21, k=.9)); drape(c, .014, 1.2, (1, 1, 1)); t = c.u
            for q in (-.62, .62): seam(c, np.where(t > c.row(4) + .36 * (c.row(5) - c.row(4)), c.y - q, 9), .035, .014, .07)
            if army: a, b = c.row(3), c.row(4) + .5 * (c.row(5) - c.row(4)); c.lay(band(a - .02, b + .014, t, .005), L['cover'][2]); c.lay(band(a, b, t, .004), ARMY, .9, .0, team=True)
            c.lay(1 - step(c.row(2) - .01, c.row(2) + .012, t), L['strap'] * .7)
        m.add(name, np.array(R), HEAD, paint, fine=fine)
        def ear(c): c.lay(c.all, L['strap'] * .95, .8); d = edge_of(c, .2); c.lay(step(0, .05, d), L['strap'] * 1.2, .7, .03)
        m.add('ear', pillow((-.04, .78, 12.92), (-1, 0, 0), (0, 0, 1), (0, 1, 0), .74, .76, .26, .18, rows=2, cols=2, bulge=.08, sink=.3), HEAD, ear, loop=False, both=True)
        m.add('chinstrap', np.array([[np.array(p) + o * np.array(w) for o in (-1, 1)] for p, w in [((.10, .80, 12.95), (.06, 0, .03)), ((.34, .66, 12.60), (.05, 0, .06)), ((.50, .34, 12.43), (.02, .03, .07)), ((.57, .0, 12.40), (.02, 0, .075)), ((.50, -.34, 12.43), (.02, -.03, .07)), ((.34, -.66, 12.60), (.05, 0, .06)), ((.10, -.80, 12.95), (.06, 0, .03))]]) * V(1.03, 1.03, 1), HEAD, plain(L['strap'] * .9), loop=False, fine=.8, inside=(0, 0, 12.9))
    def steel_helmet(m, name='helmet', colour=rgb(92, 104, 62), army=True, badge=True, top=14.72, crown=False):
        """A plain round helmet of steel with a rim that stands out a little all round, and its strap. army: a band in the army's colour; crown: all above the rim."""
        L = m.look; a = np.array(m.DOME); cs = np.cos(np.radians(a)); rim = 13.36 + .26 * np.clip(cs, 0, 1) ** 2 - .10 * np.clip(-cs, 0, 1); R = []
        for t, k in [(.10, .78), (-.015, 1.07), (0, 1.11), (.035, 1.08), (.13, 1.0), (.31, .985), (.50, .925), (.68, .80), (.83, .61), (.94, .37), (.987, .18), (1., 0.)]:
            P = ring((-.03, 0, 0), 1.20 * k, 1.27 * k, 1.11 * k, 1.11 * k, 2.1, m.DOME); P[:, 2] = rim + (top - rim) * t; R.append(P)
        def paint(c):
            c.lay(c.all, colour, .6); c.col = c.col * (.95 + .09 * cloud(c.P, 1.1, 6, 2) + .10 * step(.3, 1, c.LN[..., 2]))[..., None]; c.lay(1 - step(c.row(1) - .01, c.row(1) + .01, c.u), L['web'] * .8, .9)
            if army: c.lay(band(c.row(4) - .004, 2 if crown else c.row(5) + .55 * (c.row(6) - c.row(5)), c.u, .005), ARMY, .8, .02, team=True)
            if badge: the_badge(c, 14.36, .17)
        m.add(name, np.array(R), HEAD, paint, fine=1.25)
        for s, side in ((1, ''), (-1, '2')): m.add('chinstrap' + side, np.array([[np.array(p) * V(1, s, 1) + o * V(.06, 0, .03) for o in (-1, 1)] for p in ((.02, 1.0, 13.45), (.10, .82, 12.95), (.30, .66, 12.60), (.46, .36, 12.42), (.52, 0, 12.38))]), HEAD, plain(L['web'] * .8), loop=False, fine=.8, inside=(0, 0, 12.9))
    def night_vision(m, name='nv', tubes=2, at=(1.27, 14.02)):
        """The bracket at the front of the helmet and on it the tubes, turned up; tubes=0: the bracket alone. The tubes hang on the bone `nv`, whose middle is the hinge: moves_night.py folds them down before his eyes."""
        L = m.look; ON = solid('nv'); iron, rubber = L['iron'], L['rubber']; x, z = at; tilt = about('y', -14); up = about('y', -64)
        def bracket(c): c.lay(c.all, iron * .92, .75); d = edge_of(c, .14); c.lay(step(0, .05, d) * (np.abs(c.y) < .2), iron * .62, .8, -.03); [c.lay(1 - step(.035, .055, np.hypot(np.abs(c.y) - .26, c.z - z - q)), iron * 1.35, .6, .02) for q in (-.17, .17)]
        m.add(name + '-plate', pillow((x - .02, 0, z), (0, 1, 0), tuple(tilt @ V(0, 0, 1)), tuple(tilt @ V(1, 0, 0)), .74, .62, .17, .09), HEAD, bracket, loop=False, flat=3, fine=1.3)
        if not tubes: m.add(name + '-shoe', block([0, .22], -.17, .17, -.13, .13, .05, at=(x + .10, 0, z), R=tilt), HEAD, plain(iron * .75, .7), flat=3); return
        m.add(name + '-arm', block([0, .26, .50], -.17, .17, -.13, .13, .05, at=(x + .04, 0, z + .04), R=about('y', -38)), ON, plain(iron * .8, .7), flat=3)
        o = V(x + .34, 0, z + .16); ys = (-.29, .29) if tubes == 2 else (0.,)
        def tube(c):
            c.lay(c.all, iron, .7); light(c, .1); c.lay((c.u < c.row(2)) * 1., rubber, .9); c.lay((c.u > c.row(4)) * 1., rubber, .85)
            c.lay((c.u > c.row(6)) * 1., mix(np.broadcast_to(rgb(30, 46, 42), c.P.shape), rgb(78, 110, 96), .5 + .5 * np.sin(c.v * 2 * np.pi)), .3)
        for i, y in enumerate(ys): m.add(f'{name}-tube{i}', turned([(-.10, 0), (-.10, .20), (.08, .24), (.46, .24), (.50, .30), (.72, .30), (.72, .23), (.64, 0)], 10, tuple(o + V(0, y, 0)), up), ON, tube, fine=1.3)
        if tubes == 2: m.add(name + '-bridge', block([0, .24], -.3, .3, -.16, .17, .05, at=tuple(o + up @ V(.12, 0, 0)), R=up), ON, plain(iron * .88, .7), flat=3)

    def cap(m, name='cap', army=True, badge=True, peak=.62, colour=None, puffy=1.):
        """A soft field cap with a band and a short peak; army: its crown has the army's colour, which one sees from above."""
        C = m.look['cloth'] if colour is None else colour; a = np.array(m.DOME); cs = np.cos(np.radians(a)); R = []
        for z, k, f in [(13.42, .88, 0), (13.40, 1.0, 0), (13.72, 1.02, 0), (13.78, 1.05, 0), (14.06, 1.12 * puffy, .06), (14.30, 1.08 * puffy, .10), (14.44, .86, .08), (14.49, .50, .04), (14.50, .18, .01), (14.50, 0, 0)]:
            P = ring((-.03, 0, 0), .99 * k + f, .96 * k, .86 * k, .86 * k, 2.1, m.DOME); P[:, 2] = z + .10 * np.clip(cs, 0, 1) - .10 * np.clip(-cs, 0, 1) + (z > 14) * .08 * cs * k; R.append(P)
        def paint(c):
            c.lay(c.all, camo(c, *C, size=.9, seed=31, k=.5)); army and c.lay((c.u > c.row(3)) * 1., ARMY, .9, team=True); drape(c, .02, 1.3, (1, 1, 1)); seam(c, np.where(c.u > c.row(4), c.s - c.p.lu * c.row(5), 9), .05, .02, .12)
            on = band(c.row(1) + .01, c.row(3) - .004, c.u, .006); c.lay(on, C[2], .9, .015)
            if badge: the_badge(c, 14.0)
        m.add(name, np.array(R), HEAD, paint, fine=1.3)
        if peak:
            a = np.radians(np.linspace(-62, 62, 9)); R = []
            for o, d in ((-.06, .0), (.34, -.05), (.60, -.16), (.58, -.20), (.30, -.10), (-.06, -.05)): R.append(np.stack([-.03 + (.99 + o * peak / .6 * np.cos(a * 1.25)) * np.cos(a), (.86 + o * .25) * np.sin(a), 13.50 + .10 * np.cos(a) + d - .05 * np.sin(a) ** 2], 1))
            m.add(name + '-peak', np.array(R), HEAD, lambda c: (c.lay(c.all, C[0] * .92), seam(c, edge_of(c) - .1, .03)), loop=False, fine=1.1, inside=(.5, 0, 13.45))
    def wrap(m, name='wrap', army=True, colour=None, high=14.62, wide=1.0, tail=True, low=0., seed=3):
        """Cloth wound round the head, its end hanging down behind."""
        C = m.look['scarf'] if colour is None else colour; a = np.array(m.DOME); cs = np.cos(np.radians(a)); g = np.random.default_rng(seed); R = []
        for z, k in [(13.50, .86), (13.44, 1.0), (13.62, 1.13), (13.82, 1.10), (13.92, 1.16), (14.12, 1.12), (14.24, 1.06), (14.42, .88), (high - .04, .58), (high + .03, .24), (high + .04, 0)]:
            P = ring((-.06, 0, 0), .98 * k, 1.04 * k, .92 * k * wide, .92 * k * wide, 2.1, m.DOME); P[:, 2] = z + (.16 * cs + .10 * np.sin(np.radians(a) * 2 + .6)) * (z < 14.5) - low * (cs < -.2) * (z < 13.7); P[:, :2] *= 1 + .035 * np.cos(np.radians(a) * 3 + g.uniform(0, 6)) [:, None] * (k > .5); R.append(P)
        def cloth(c, along): c.lay(c.all, ARMY if army else C[0], .9, team=army); n = cloud(c.P, 1.1, seed, 2); c.col = c.col * (.90 + .16 * n)[..., None]
        def paint(c):
            cloth(c, c.s); t = c.v * 2 * np.pi
            for k in range(7): d = c.z - (13.48 + .15 * k + .14 * np.cos(t + k * 1.9) + .05 * np.cos(2 * t + k)); c.H += .035 * (np.exp(-((d - .06) / .07) ** 2) - .7 * np.exp(-((d + .02) / .045) ** 2)); c.col = c.col * (1 - .10 * np.exp(-((d + .02) / .04) ** 2))[..., None]
        m.add(name, np.array(R), HEAD, paint, fine=1.25)
        if tail:
            path = np.array([(-.86, .15, 13.75), (-1.16, .2, 13.3), (-1.24, .24, 12.6), (-1.30, .26, 11.9), (-1.34, .30, 11.25)]); R = []
            for i, p in enumerate(path): w = (.40, .56, .66, .70, .64)[i]; R.append([p + V(-.05 * math.cos(x * 2.2 + i), x * w, -.10 * abs(x)) for x in np.linspace(-1, 1, 5)])
            def hang(c): cloth(c, c.s); c.H += .04 * np.sin(c.t * 9 + .8 * c.s); c.lay(step(.90, .93, c.u), (ARMY if army else C[0]) * .8, team=army)
            m.add(name + '-tail', np.array(R), chain(('chest',), ('head', Z, 11.9, 13.0)), hang, loop=False, inside=(0, 0, 12.5))
    def scarf(m, name='scarf', army=False, colour=None, face=False):
        """Cloth laid round the neck, with a fold that falls onto the chest; `face`: drawn up over mouth and nose."""
        C = m.look['scarf'] if colour is None else colour; a = np.array(round_(14)); cs = np.cos(np.radians(a)); R = []
        for z, r, k in [(12.55, .62, 0), (12.62, .74, .1), (12.45, .98, .25), (12.18, 1.06, .45), (11.95, 1.10, .75), (11.72, .98, 1.0), (11.70, .72, .9)]: P = ring((-.06, 0, 0), r * .96, r * .92, r, r, 2., a); P[:, 2] = z - .42 * k * np.clip(cs, 0, 1) ** 2 + .06 * np.sin(np.radians(a) * 3 + z * 3); R.append(P)
        def paint(c):
            c.lay(c.all, ARMY if army else C[0], .9, team=army); q = .5 + .5 * np.sin(c.s * 24) * np.sin(c.t * 24)
            if not army: c.col = mix(c.col, C[2], .22 * step(.5, .8, q)); c.col = mix(c.col, C[1], .5 * cloud(c.P, 1.2, 4, 2))
            folds(c, c.p.lu * .5, .7, 9, .07, .13, 1.4, (-.35, .35), seed=12)
        m.add(name, np.array(R), W_NECK if not face else chain(('chest',), ('neck', Z, 11.6, 12.1), ('head', Z, 12.1, 12.6)), paint, fine=1.05)
        if face:
            a = np.radians(np.linspace(-88, 88, 11)); R = [np.stack([-.02 + (r + b * np.exp(-(a / .22) ** 2)) * np.cos(a), (r - .17) * np.sin(a), z + .12 * np.cos(a) - .10 * np.sin(a) ** 2 * 0], 1) for z, r, b in [(13.06, .93, .14), (12.96, 1.0, .12), (12.74, 1.03, .05), (12.5, 1.02, 0), (12.3, 1.0, 0)]]
            m.add(name + '-face', np.array(R), HEAD, paint, loop=False, fine=1.2, inside=(0, 0, 12.8))
    def skirt(m, name='skirt', to=6.5, flare=1.12, colour=None, hem=None, open_=False, top=8.72):
        """What of a tunic, a shirt or a coat hangs down below the belt; it goes with both legs."""
        C = m.look['cloth'] if colour is None else colour; a = np.array(round_(18)); n = 3 if to > 6 else 5; R = []
        for i in range(n + 1):
            u = i / n; z = top + (to - top) * u; k = 1 + (flare - 1) * u; P = ring((0, 0, z), (1.06 + .05 * u) * k, (1.16 + .05 * u) * k, 1.58 + .18 * step(0, .5, u) * k + .2 * (k - 1), 1.58 + .18 * step(0, .5, u) * k + .2 * (k - 1), 2.3, a)
            P[:, :2] *= (1 + .035 * u * np.cos(np.radians(a) * 6 + .5))[:, None]; R.append(P)
        R.append(R[-1] * V(.92, .92, 1) + V(0, 0, .04))
        def w(P):
            d = step(8.3, 6.0, Z(P)) * .92; s = step(-.55, .55, Y(P)); return {'hips': 1 - d, 'leg_l': d * s, 'leg_r': d * (1 - s)}
        def paint(c):
            c.lay(c.all, camo(c, *C, seed=17)); t = c.v * 2 * np.pi; down = step(0, .6, c.u); c.H += .05 * down * np.sin(t * 6 + .5 + .6 * np.sin(c.s * 2)); drape(c, .03); seam(c, c.u * c.p.lu - c.p.lu * c.row(n) + .16, .03)
            if hem is not None: on = step(-.02, .02, c.s - c.p.lu * c.row(n) + .46); c.lay(on, ARMY if hem == 'army' else hem, .9, .02, team=hem == 'army')
            if open_: c.lay(np.exp(-(c.y / .05) ** 2) * (c.x > 0), C[2] * .55, rise=-.05)
        m.add(name, np.array(R), w, paint, fine=.9)
    def over_chest(m, name, points, width, paint, thick=.07, back_=None):
        """A strap that lies on the trunk: points (y, z) before him, and back_ behind him."""
        for end, pts, sx in ((name, points, 1), (name + '-back', back_, -1)):
            if not pts: continue
            P = np.array([m.body.near(V(sx * 2, y, z)) for y, z in pts]); p, n = P[:, 0], unit(P[:, 1]); t = unit(np.gradient(p, axis=0)); w = np.cross(n, t) * width / 2
            m.add(end, np.array([[q - v - k * .04, q - v + k * thick, q + k * (thick + .03), q + v + k * thick, q + v - k * .04] for q, v, k in zip(p, w, n)]), W_TRUNK, paint, loop=False, fine=.9, inside=(0, 0, 10.5))

    # ------------------------------------------------------------ gear
    def back(m, name, c, right, up, w, h, colour, bones):
        """The side of a bag that lies against him, for poses in which one sees it."""
        c, r, u = V(*c), unit(V(*right)), unit(V(*up)); m.add(name, np.array([[c + r * x * w / 2 + u * y * h / 2 for x in (-1, 0, 1)] for y in (-1, 1)]), bones, plain(colour * .8), loop=False, fine=.3, inside=c + np.cross(r, u) * .5)
    def pouch(m, name, at, w, h, d, tall=(0, 0, 1), both=False, colour=None, flap=.42, tab=True, edge=.1, on=None, sink=.15, weights=W_TRUNK, out=None, **k):
        """A pouch on the trunk, where its surface is nearest to `at`, or on another part."""
        body = on or m.body; c0, n = body.near(V(*at)); n = unit(V(n[0], n[1], 0) if out is None else V(*out)); r = np.cross(V(*tall), n); colour = m.look['vest'] if colour is None else colour
        def paint(c):
            c.lay(c.all, colour); drape(c, .02, 1.2, (1, 1, .6), 8); s = c.p.lu * flap; q = c.p.lu - c.s if c.c[-1].mean() > c.c[0].mean() else c.s
            c.lay(1 - step(s - .01, s + .02, q), colour * 1.05, rise=.045); c.col = c.col * (1 - .2 * band(s, s + .07, q, .025)[..., None]); t = np.abs(c.t - c.p.lv / 2)
            if tab: c.lay(band(-1, .11, t, .015) * (1 - step(s + .10, s + .14, q)), colour * .82, rise=.03)
            seam(c, np.where(q < s, edge_of(c) - .16, 9), .025)
        return m.add(name, pillow(c0, r, tall, n, w, h, d, edge=edge, sink=sink, **k), stuck(weights, c0), paint, loop=False, flat=3, both=both)
    def braces(m, army=False):
        """The shoulder straps of the plate carrier."""
        over = [(-1.04, .78, 11.48), (-.79, .80, 11.98), (-.16, .84, 12.28), (.48, .82, 12.04), (.84, .76, 11.50)]; S = np.array(over); o = unit(S - V(-.09, .8, 11.2)); w = V(0, .30, 0); L = m.look
        def paint(c): c.lay(c.all, ARMY if army else L['vest'], team=army); d = np.minimum(c.t, c.p.lv - c.t); c.lay(1 - step(.08, .12, d), L['web']); [c.lay(band(q - .05, q + .05, c.u, .008), L['web'], rise=.02) for q in (.2, .8)]
        m.add('braces', np.array([[p - w - n * .05, p - w * .8 + n * .07, p + w * .8 + n * .07, p + w - n * .05] for p, n in zip(S, o)]), lambda P: W_TRUNK(P * V(1, .2, 1)), paint, loop=False, both=True)
    def cargo(m):
        """The pocket on the outer side of the left thigh."""
        c0 = V(.05, 1.62, 6.15)
        def paint(c): m.cloth(c, 7); drape(c); c.lay(1 - step(.38, .41, c.p.lu - c.s), m.look['cloth'][2] * 1.12, rise=.04)
        m.add('cargo', pillow(c0, (-1, .08, 0), (0, .02, 1), (.1, 1, 0), 1.0, 1.15, .24, .13, sink=.34), stuck(W_LEG, c0), paint, loop=False, flat=3)
    def pack(m, w=1.84, h=2.2, d=1.05, z=10.55, roll=True, army=True, side=True, above=None):
        """A pack on his back; army: its lid has the army's colour, which one sees from above."""
        L = m.look; C = L['canvas']; B = solid('pack'); x = -1.18; top = z + h / 2
        def body(c):
            c.lay(c.all, C); drape(c, .04, 1., (1, 1, .6), 12); [c.lay(band(q - .09, q + .09, c.y, .015), L['web'], rise=.035) for q in (-.55, .55)]
            e = np.maximum(np.abs(c.y) - .7, np.abs(c.z - z + .5) - .36); on = c.x < x - .5 * d; c.lay((1 - step(-.03, .03, e)) * on, C * 1.04, rise=.05); seam(c, np.where(on, e + .08, 9), .025)
        m.add('pack', pillow((x, 0, z), (0, -1, 0), (0, 0, 1), (-1, 0, 0), w, h, d, .22, rows=2, cols=2, sink=0, bulge=.14, wall=.72), B, body, loop=False, flat=1.6)
        m.back('pack-back', (x - .02, 0, z), (0, -1, 0), (0, 0, 1), w * .97, h * .97, C, B)
        a = np.array([(x - .10, top + .02), (x - .22, top + .12), (x - .70 * d, top + .10), (x - d + .02, top - .10), (x - d - .10, top - .46), (x - d - .09, top - .86)]); n = unit(np.array([(0, 1), (0, 1), (-.3, 1), (-1, .6), (-1, 0), (-1, 0)], float)); k = w / 1.9
        def lid(c): c.lay(c.all, C * .9); q = edge_of(c, .10); army and c.lay(step(0, .05, q), ARMY, .9, .02, team=True); drape(c, .018, 1., (1, 1, 1), 14); [c.lay(band(q - .09, q + .09, c.y, .015) * step(.62, .66, c.u), L['web'], rise=.03) for q in (-.55, .55)]
        m.add('lid', np.array([[(px - nx * e, y * k, pz - nz * e) for y, e in ((-.95, .20), (-.88, .06), (0, 0), (.88, .06), (.95, .20))] for (px, pz), (nx, nz) in zip(a, n)]), B, lid, loop=False, flat=1.6, inside=(x, 0, z))
        if roll:
            p = V(x - .56 * d, 0, z - h / 2 - .34)
            def rolled(c): c.lay(c.all, L['cloth'][1]); [c.lay(band(q - .09, q + .09, c.y, .015), L['web'], rise=.04) for q in (-.7, .7)]; r = np.hypot(c.x - p[0], c.z - p[2]); c.H += .014 * np.sin(r * 38 + np.arctan2(c.z - p[2], c.x - p[0])) * (np.abs(c.y) > 1.19); drape(c, .02, 1., (1, .5, 1), 15)
            m.add('roll', pipe([tuple(p + V(0, y, 0)) for y in (-1.0, 1.0)], [.36, .36], 10, close=(True, True)), B, rolled, flat=2, fine=.7)
        if above:          # a rolled blanket across the top: 'army' in the army's colour
            p = V(x - .34, 0, z + h / 2 + .40)
            def blanket(c): c.lay(c.all, ARMY if above == 'army' else L['cloth'][1], .9, team=above == 'army'); [c.lay(band(q - .09, q + .09, c.y, .015), L['web'], rise=.04) for q in (-.62, .62)]; r = np.hypot(c.x - p[0], c.z - p[2]); c.H += .016 * np.sin(r * 30 + np.arctan2(c.z - p[2], c.x - p[0])) * (np.abs(c.y) > 1.42); drape(c, .03, 1.2, (1, .6, 1), 16)
            m.add('blanket', pipe([tuple(p + V(0, y, -.06 * y * y)) for y in (-1.36, -.6, .6, 1.36)], [.40, .43, .43, .40], 10, close=(True, True)), B, blanket, flat=2)
        if side: m.add('tail', pillow((x - .5 * d, w / 2 - .02, z - .3), (1, 0, 0), (0, 0, 1), (0, 1, 0), .72, 1.15, .22, .12), B, plain(C * .96), loop=False, flat=3, both=True, fine=.7)
    def bag(m, colour=None):
        """A bag on his right hip."""
        C = m.look['canvas'] if colour is None else colour
        def paint(c): c.lay(c.all, C); drape(c, .02, 1.2, (1, 1, .6), 8); s = .5; c.lay(step(1 - s - .01, 1 - s + .01, c.u), C * 1.05, rise=.045); c.col = c.col * (1 - .2 * band(1 - s - .06, 1 - s, c.u, .015)[..., None]); [c.lay(band(q - .08, q + .08, c.x, .015) * step(7.0, 7.1, c.z), m.look['web'], rise=.03) for q in (-.45, .35)]
        m.back('bag-back', (-.08, -1.44, 7.45), (1, 0, 0), (0, 0, 1), 1.6, 1.65, C, solid('bag'))
        m.add('bag', pillow((-.08, -1.42, 7.45), (1, 0, 0), (0, 0, 1), (0, -1, 0), 1.7, 1.75, .85, .2, rows=2, cols=2, sink=0, bulge=.08, wall=.7), solid('bag'), paint, loop=False, flat=1.6)
