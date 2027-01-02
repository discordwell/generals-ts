# What our soldiers hold, in the space of the bone `weapon`: X ahead, Y left, Z up, 0 in the middle of the grip in the right hand.
from kit import *

TIP_RED = rgb(226, 40, 32)          # the tip of a launcher is red whoever's it is: by that one has known these men since 2003
def two_tone(c, dark, pale, rolled=False):
    """A long tube that one sees on any ground: its edges are dark, which stands out from snow and sand, and a soft pale line runs along the side that looks at whoever plays, for asphalt, grass and night, and before dark clothes. rolled: while he runs its left side is uppermost, and that is pale as a whole. A broad pale side on all of it was tried: with that he is found a tenth later on sand."""
    up, left = c.LN[..., 2], c.LN[..., 1]; on = step(.12, .38, up) * (1 - step(.76, .94, up)); on = np.maximum(on, step(.30, .55, left) * rolled); c.lay(c.all, dark, .7); c.col = mix(c.col, pale, on * .95)

class Javelin:
    """An anti-tank missile in its long thin tube with a red tip, and on the tube's left a small sight with a lens, an eyepiece and two grips. The tube is the `load`: it can be taken off. No maker's mark."""
    Y, Z, EYE = -.95, .80, (-1.95, .68, 1.46)             # the tube's axis; where the right eye looks in
    LEFT = (0., 1.45, 0.)                                  # the grip for the left hand
    MUZZLE = (3.12, -.95, .80)
    MIDDLE = (-2.48, -.95, .80)                            # of the tube: there the bones `load` and `other` lie on it
    HANDLE = (-2.48, -.95, 1.95)                           # by which one can carry it
    @staticmethod
    def strap(t):
        """A point of the strap as it lies at rest, in the space of `load`: t from 0, behind, to 1."""
        d = 4 * t * (1 - t); return V(-3.47 + 5. * t, -.50 - .12 * d, -.24 - 1.05 * d ** .8)
    @staticmethod
    def loose_strap(t):
        """The same of the tube that is thrown away, in the space of `other`: as it lies beside it on the ground, on the side on which the tube comes to rest (`thrown` of moves_tube.py)."""
        d = 4 * t * (1 - t); return V(-3.47 + 5. * t + .7 * np.sin(2 * np.pi * t) + .25 * np.sin(5 * np.pi * t), -.50 - .12 * min(1, 2.2 * d), -.24 - 1.75 * d ** .8 - .22 * np.sin(3 * np.pi * t))
    @staticmethod
    def strap_bones(P):
        """From quarter to quarter one bone hands it over to the next."""
        u = np.clip((P[:, 0] + 3.47) / 5. * 4, 0, 4); out = {}
        for k, bone in enumerate(('load', 'strap', 'strap2', 'strap3', 'load')): w = np.clip(1 - np.abs(u - k), 0, 1); out[bone] = out.get(bone, 0) + w * w * (3 - 2 * w)
        return out
    def __init__(j, m):
        L = m.look; DARK, PALE, IRON, RUBBER = L['tube'], L['gleam'], L['case'], L['rubber']; W = solid('weapon'); mid = V(*j.MIDDLE); seat('muzzle', 'weapon', j.MUZZLE); seat('load', 'weapon', j.MIDDLE)
        on = lambda name, net, paint, **k: m.add(name, net, W, paint, space='weapon', **k)
        # The tube lies round its own middle, x ahead, on `load`; on `other` the empty one that he throws away, with fewer faces and the same picture
        def tubes(name, shape, paint, **k):
            m.add(name, shape(16), solid('load'), paint, space='load', **k); only, m.only = m.only, 'other'; m.add(name + '-new', shape(8), solid('other'), paint, space='other', like=name, **k); m.only = only
        def tube(c):
            two_tone(c, DARK, PALE, rolled=True); c.lay(band(-5.2, -3.4, c.a, .02), ARMY, .8, team=True); c.lay(step(2.6, 2.64, c.a), TIP_RED, .7)
            for x in (-3.32, -2.02, 1.18, 2.52): c.lay(band(x - .08, x + .08, c.a, .02), DARK * .8, .7, .03)
        tubes('tube', lambda n: turned([(-4.72, .55), (-2.18, .55), (-2.14, .60), (-1.90, .60), (-1.86, .55), (4.82, .55)], n), tube, fine=.7)
        def rear(c): c.lay(c.all, ARMY, .8, team=True); c.lay(1 - step(.26, .32, c.s), RUBBER * 1.25, .9); seam(c, c.a + 5.1, .08, .025, .06)
        tubes('rearcap', lambda n: turned([(-5.60, 0), (-5.60, .38), (-5.52, .54), (-5.34, .61), (-4.86, .61), (-4.70, .59), (-4.64, .54)], n), rear)
        def front(c): c.lay(c.all, TIP_RED, .7); light(c, .14); c.lay((c.u > c.row(5)) * 1., TIP_RED * .5)
        tubes('frontcap', lambda n: turned([(4.70, .54), (4.76, .59), (4.92, .61), (5.34, .61), (5.54, .56), (5.60, .46), (5.54, .40), (5.26, .36)], n), front)
        tubes('warhead', lambda n: turned([(5.24, .38), (5.42, .29), (5.52, .14), (5.54, 0)], n), lambda c: c.lay(c.all, TIP_RED * 1.1, .5), fine=.8)
        T = lambda name, net, paint, **k: m.add(name, net, solid('load'), paint, space='load', **k)
        T('saddle', pillow((-1.07, 0, -.42), (1, 0, 0), (0, 1, 0), (0, 0, -1), 2.1, .74, .40, .1), plain(RUBBER * 1.2, .9), loop=False, flat=3, fine=.5)
        tubes('handle', lambda n: pipe([(-.56, 0, .38), (-.52, 0, .84), (-.34, 0, 1.07), (0, 0, 1.13), (.34, 0, 1.07), (.52, 0, .84), (.56, 0, .38)], [(.15, .09)] * 2 + [(.12, .10)] * 3 + [(.15, .09)] * 2, 6, up=(0, 1, 0), close=(False, False)), plain(RUBBER * 1.15), fine=.6)
        # The strap, from a ring at the rear of the tube to one before its middle. Its quarters hang on bones of their own, `strap` behind, `strap2`, `strap3`; its ends on the tube. At rest it lies close below the tube, as it does from far away, where those bones do not move.
        x = np.linspace(0, 1, 13)
        def web(c): c.lay(c.all, L['strap'] * .72, .85); [seam(c, c.a - q, .03, .012, .04) for q in (-3.2, 1.26)]
        m.add('sling', pipe([j.strap(t) for t in x], [(.05, .19)] * 13, 4, up=(0, 0, 1), close=(False, False), turn=45), j.strap_bones, web, space='load', flat=3, fine=.55); only, m.only = m.only, 'other'
        m.add('sling-new', pipe([j.loose_strap(t) for t in np.linspace(0, 1, 9)], [(.05, .19)] * 9, 4, up=(0, 0, 1), close=(False, False), turn=45), solid('other'), web, space='other', like='sling', flat=3, fine=.55); m.only = only
        for k, bone in enumerate(('strap', 'strap2', 'strap3')): seat(bone, 'load', j.strap((k + 1) / 4))
        # the sight: a low box that is wider than high, a hooded lens, the eyepiece with its cup. Small, so that it does not hide the line of the tube
        y0, y1, z0, z1 = -.20, 1.62, .58, 1.36
        def box(c):
            c.lay(c.all, IRON, .8); light(c, .10); x = c.a; up, left = c.LN[..., 2], c.LN[..., 1]
            for q in np.arange(-.26, .34, .2): c.lay(band(q - .05, q + .05, x, .012) * step(.9, .99, up) * band(.25, 1.25, c.b, .03), IRON * .78, rise=-.04)          # cooling ribs above
            c.lay(step(.02, .06, x), TIP_RED, .7)          # the front half of the sight is red like the tip beside it, all round: when he runs away from whoever plays, the tube is short and one knows him by these two
            on_ = band(-.3, .36, x, .02) * band(.74, 1.3, c.c, .02) * step(.9, .99, left); c.lay(on_, IRON * .86, rise=-.025); [c.lay((1 - step(.06, .09, np.hypot(x + .17 - .2 * i, c.c - 1.02))) * (left > .9), L['canvas'], rise=.03) for i in range(3)]
        on('sight', block([-.56, .68], y0, y1, z0, z1, .14), box, flat=3)
        on('bridge', block([-.34, .46], -.66, -.06, .58, 1.06, .07), plain(IRON * .8, .8), flat=3, fine=.5)
        def lens(y, z, r): return lambda c: (c.lay(c.all, TIP_RED * .94, .8), light(c, .1), glass(c, (c.u > c.row(4)) * 1., y, z, r, rgb(22, 52, 62), rgb(64, 122, 134), .42))
        on('lens', turned([(.60, .40), (.92, .42), (.98, .38), (.95, .34), (.80, .32), (.85, .18), (.86, 0)], 12, (0, 1.10, .97)), lens(1.10, .97, .32), flat=2, fine=1.1)
        _, ey, ez = j.EYE
        def cup(c): c.lay(c.all, IRON * .9, .8); c.lay((c.u > c.row(2) - .03) * 1., RUBBER, .95); [seam(c, np.where(c.a < -1.45, c.a - q, 9), .04, .02, .05) for q in (-1.52, -1.66)]; c.lay((c.u > c.row(6)) * 1., rgb(40, 50, 52), .4)
        on('eyepiece', turned([(-.52, .22), (-1.30, .24), (-1.46, .36), (-1.78, .44), (-1.84, .38), (-1.62, .24), (-1.62, 0)], 10, (0, ey, ez)), cup, flat=2)
        for n, y in (('gripR', 0), ('gripL', j.LEFT[1])):
            def rubber(c): c.lay(c.all, RUBBER, .9); c.H += .015 * np.sin(c.s * 42)
            low = [(-.07, -.58, .18), (-.10, -.84, .25), (-.12, -.98, .25)] if n == 'gripL' else [(-.08, -.56, .19)]                 # the left one is longer, so that one sees what his hand is closed round
            on(n, pipe([(-.03, y, .62), (0, y, .34), (0, y, 0), (-.03, y, -.34)] + [(x_, y, z_) for x_, z_, _ in low], [.21, .165, .165, .17] + [r for *_, r in low], 8, up=(0, 1, 0)), rubber, fine=.6)

STOUT = V(1, 1.55, 1.18)          # as in 2003 what a man holds is stouter than life, or nobody sees it from above
def stout(net, axis=.55): return (np.asarray(net, float) - V(0, 0, axis)) * STOUT + V(0, 0, axis)
def gunmetal(m, k=1.): return lambda c: (c.lay(c.all, m.look['gun'] * k, .6), light(c, .16))
def grip_and_magazine(m, metal, grip, curve_, height=1.15):
    """What all rifles have alike: the pistol grip at 0, the guard, and the magazine on `load` at x 1, z .2."""
    on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); at = V(1.0, 0, .2); seat('load', 'weapon', at)
    on('grip', pipe([(.10, 0, .46), (.03, 0, .14), (-.05, 0, -.22), (-.14, 0, -.56)], [(.13, .20), (.12, .17), (.12, .17), (.13, .18)], 8, up=(0, 1, 0)), grip, fine=.8)
    on('guard', pipe([(.16, 0, .30), (.22, 0, -.02), (.50, 0, -.06), (.66, 0, .30)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), metal, fine=.4)
    q = np.linspace(0, 1, 5); m.add('magazine', pipe([(curve_ * t * t, 0, .15 - height * t) for t in q], [(.11, .25)] * 5, 6, up=(0, 1, 0), turn=30), solid('load'), metal if m.look.get('magazine') is None else plain(m.look['magazine'], .7), space='load', fine=.9)
def carbine(m):
    """The American one: short barrel with a ribbed hand guard, a sight on the rail, a stock that slides."""
    metal, L = gunmetal(m), m.look; on = lambda name, net, paint, **k: m.add(name, stout(net), solid('weapon'), paint, space='weapon', **k); grip_and_magazine(m, metal, plain(L['gun'] * .8, .8), .16, 1.05); seat('muzzle', 'weapon', (6., 0, .55))
    on('receiver', block([-.62, .5, 1.95], -.17, .17, .24, .84, .07), metal, flat=3)
    def guard(c): c.lay(c.all, L['gun'] * .92, .75); light(c, .14); c.H += .014 * np.sin(c.a * 13) * band(2.05, 4.3, c.a, .02); c.col = c.col * (1 - .05 * step(.1, -.3, np.sin(c.a * 13)) * band(2.05, 4.3, c.a, .02))[..., None]
    on('handguard', turned([(1.93, .20), (1.97, .29), (4.34, .26), (4.40, .15)], 8, (0, 0, .55), start=-67.5), guard, flat=3)
    on('barrel', turned([(4.3, .085), (5.5, .085), (5.52, .13), (5.98, .13), (6.0, .07), (5.9, 0)], 8, (0, 0, .55)), metal, flat=2, fine=.8)
    on('frontsight', block([4.48, 4.72], -.05, .05, .60, 1.10, .02), metal, flat=3, fine=.7)
    def sight(c): c.lay(c.all, L['gun'] * .86, .7); light(c, .12); c.lay(step(.9, .99, np.abs(c.LN[..., 0])) * (np.hypot(c.b, c.c - 1.13) < .11), rgb(66, 96, 104), .2)
    on('optic', block([-.05, .85], -.14, .14, .96, 1.30, .05), sight, flat=3); on('rail', block([-.45, 1.9], -.09, .09, .80, .96, .03), metal, flat=3, fine=.7)
    on('stocktube', turned([(-1.9, .11), (-.58, .13)], 8, (0, 0, .58)), metal, fine=.6)
    S = block([-2.6, -1.55], -.11, .11, .16, .78, .05); S[..., 2] += np.where(S[..., 2] < .4, .34 * step(-2.5, -1.5, S[..., 0]), 0) ; S[..., 2] -= np.where(S[..., 2] < .4, .22 * step(-1.9, -2.6, S[..., 0]), 0); on('stock', S, plain(L['gun'] * .88, .8), flat=3)
def kalashnikov(m, bayonet=False, folding=False):
    """The Russian one, and China's after it: wooden furniture and a long curved magazine."""
    metal, L = gunmetal(m), m.look; on = lambda name, net, paint, **k: m.add(name, stout(net), solid('weapon'), paint, space='weapon', **k)
    def wood(c): c.lay(c.all, L['wood'], .75); n = noise(c.L * V(1.2, 5, 5), 1.6, 3); c.col = c.col * (.90 + .18 * n)[..., None]; light(c, .12)
    grip_and_magazine(m, metal, wood, .62, 1.30); seat('muzzle', 'weapon', (6., 0, .55))
    on('receiver', block([-.72, .4, 1.75], -.16, .16, .24, .80, .08), metal, flat=2); on('handguard', turned([(1.72, .18), (1.80, .27), (3.35, .24), (3.45, .15)], 8, (0, 0, .50)), wood, flat=2); on('gastube', turned([(1.75, .12), (4.05, .12), (4.10, .07)], 6, (0, 0, .80)), wood, fine=.8)
    on('barrel', turned([(3.4, .085), (5.66, .085), (5.68, .12), (6.0, .12), (5.95, 0)], 8, (0, 0, .55)), metal, flat=2, fine=.8); on('frontsight', block([5.18, 5.40], -.05, .05, .58, 1.10, .02), metal, flat=3, fine=.7); on('rearsight', block([1.55, 1.95], -.07, .07, .82, 1.05, .03), metal, flat=3, fine=.7)
    S = block([-2.65, -1.6, -.70], -.13, .13, .22, .74, .06); k = step(-.75, -2.6, S[..., 0]); S[..., 2] -= k * np.where(S[..., 2] < .45, .46, .12); on('stock', S, wood, flat=2)
    if bayonet:
        def blade(c): c.lay(c.all, rgb(204, 208, 210), .35); c.H -= .01 * np.exp(-(c.c - .32) ** 2 / .002)
        on('bayonet', np.array([[(x, .035 * math.sin(a), .33 + h * math.cos(a)) for a in np.radians([0, 90, 180, 270])] for x, h in [(5.3, .10), (5.9, .11), (7.5, .09), (7.95, .01)]]), blade, flat=2, fine=.8)
def longer(m, more, thick=1.6, blade=1., broad=1.):
    """A kalashnikov of 2003, as one knew its man by it from above: `more` of barrel, the barrel so many times as thick, and the bayonet, if there is one, so many times as long and broad, and broader still by `broad`: from above one knows a parade by it. Grip and hand guard stay, since his hands are closed round them."""
    seat('muzzle', 'weapon', (6. + more, 0, .55)); names = [p.name for p in m.parts]
    for name, k in (('barrel', thick), ('frontsight', thick), ('bayonet', 1), ('gastube', 1.25), ('receiver', 1.2), ('stock', 1.2)):
        if name in names: N = m.part(name).net; N[..., 0] += more * (N[..., 0] > 4); N[..., 1] *= k; N[..., 2] = .55 + (N[..., 2] - .55) * (k if name == 'barrel' else 1)
    if 'bayonet' in names: N = m.part('bayonet').net; x0, z0 = N[..., 0].min(), N[..., 2].mean(); N[..., 0] = x0 + (N[..., 0] - x0) * blade; N[..., 1] *= blade; N[..., 2] = z0 + (N[..., 2] - z0) * blade * broad
class Rocket:
    """The rocket launcher of the east: a long thin tube that is longer than the man, two grips below it, a small sight on its left, and in its mouth a pointed rocket, the `load`. rocket: its colour, whoever's it is; without one it has a band in the army's. large: how much longer and thicker it is."""
    Z, MIDDLE, MUZZLE, EYE = .62, (4.2, 0, .62), (5.35, 0, .62), (-1.1, .95, 1.15)
    TIP = [(-1.05, .18), (-.76, .22), (-.56, .36), (-.34, .66), (-.02, .74), (.40, .57), (.84, .28), (1.02, .17), (1.15, .15), (1.17, 0)]          # the warhead, round the middle of the load
    def __init__(j, m, tube=rgb(40, 47, 37), gleam=rgb(150, 160, 136), rocket=None, large=(1, 1)):
        L = m.look; metal = gunmetal(m); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', j.MUZZLE); seat('load', 'weapon', j.MIDDLE); at = (0, 0, j.Z)
        def body(c):
            two_tone(c, tube, gleam)
            for x in (-7.2, -4.1, -.7, 2.96): c.lay(band(x - .11, x + .11, c.a, .02), tube * .8, .7, .03)
            c.lay((c.u < c.row(1) - .004) * 1., rgb(44, 44, 42), .9)
        on('tube', turned([(-7.55, 0), (-7.85, .58), (-7.82, .66), (-7.55, .60), (-7.20, .50), (-4.20, .50), (-4.10, .55), (-.70, .55), (-.60, .50), (2.90, .50), (2.96, .58), (3.28, .58), (3.30, .44), (3.0, .34)], 12, at), body, fine=.95)
        on('breech', block([-.55, .6, 1.75], -.20, .20, .06, .42, .08), metal, flat=3, fine=.7)
        for n, x in (('grip', 0), ('grip2', 1.3)): on(n, pipe([(x + .08, 0, .30), (x + .02, 0, .05), (x - .05, 0, -.28), (x - .13, 0, -.62)], [(.14, .21), (.13, .18), (.13, .18), (.15, .20)], 8, up=(0, 1, 0)), plain(L['wood'], .8), fine=.6)
        on('guard', pipe([(.16, 0, .22), (.24, 0, -.10), (.56, 0, -.14), (.72, 0, .20)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), metal, fine=.4)
        # the sight and its foot on the tube
        _, y, z = j.EYE; on('sightfoot', block([-.50, .05], .30, y - .10, .84, 1.10, .05), metal, flat=3, fine=.6)
        def sight(c): c.lay(c.all, L['gun'] * 1.05, .7); light(c, .12); c.lay((c.u < c.row(2)) * 1., L['rubber'], .9); glass(c, (c.u > c.row(6)) * 1., y, z, .2, rgb(34, 54, 58), rgb(74, 112, 116), .25)
        on('sight', turned([(-.98, 0), (-1.08, .24), (-.84, .25), (-.78, .18), (-.05, .18), (.05, .27), (.42, .27), (.36, .20), (.34, 0)], 10, (0, y, z)), sight, flat=2, fine=.9)
        def warhead(c): c.lay(c.all, rgb(112, 116, 86), .6); on_ = band(c.row(3) - .01, c.row(6) + .02, c.u, .008); c.lay(on_, ARMY, .7, team=True) if rocket is None else c.lay(step(c.row(2) - .01, c.row(2) + .01, c.u), rocket, .7); light(c, .18); c.lay(step(c.row(7) - .01, c.row(7) + .01, c.u), rgb(172, 158, 112), .5)
        TIP = [(max(x, x * large[0]), r * large[1] if x > -.5 else r) for x, r in j.TIP]
        m.add('warhead', turned(TIP, 12), solid('load'), warhead, space='load', fine=1.1); only, m.only = m.only, 'other'
        m.add('warhead-new', turned(TIP, 8), solid('other'), warhead, space='other', like='warhead'); m.add('stem-new', turned([(-2.6, 0), (-2.6, .15), (-1.0, .15), (-.95, 0)], 6), solid('other'), plain(rgb(132, 124, 92), .7), space='other', fine=.5); m.only = only
def spare_rockets(m, at=(-1.55, .55, 10.1), n=3, colour=None, rocket=None):
    """A narrow bag upright on his back, out of which the points of his rockets look. rocket: their colour; without one they have a band in the army's."""
    x, y, z = at; B = solid('pack'); C = m.look['canvas'] if colour is None else colour; w = .30 + .62 * n; W_ = m.look['web']
    def bag(c): c.lay(c.all, C); drape(c, .04, 1., (1, 1, .5), 12); [c.lay(band(q - .09, q + .09, c.z, .015), W_, rise=.035) for q in (z - .75, z + .55)]
    m.add('quiver', np.array([ring((x, y, z + h), .44 * k, .46 * k, w / 2 * k, w / 2 * k, 2.8, round_(12)) for h, k in ((-1.52, 0), (-1.50, .80), (-1.30, 1.0), (.2, 1.04), (1.20, 1.06), (1.24, .98), (.9, .90), (.88, 0))]), B, bag, flat=2)
    for i in range(n):
        up = about('x', -7 * (i - (n - 1) / 2)) @ about('y', -90); p = (x, y + .62 * (i - (n - 1) / 2), z + 1.95)
        def tip(c): c.lay(c.all, rgb(112, 116, 86), .6); on = band(c.row(1) + .02, c.row(3) + .06, c.u, .01); c.lay(on, ARMY, .7, team=True) if rocket is None else c.lay(on, rocket, .7); c.lay(step(c.row(4) - .02, c.row(4) + .01, c.u), rgb(172, 158, 112), .5)
        m.add(f'spare{i}', turned([(-1.1, .13), (-.52, .17), (-.22, .33), (.30, .29), (.72, .13), (.95, .10), (.97, 0)], 8, p, up), B, tip, **({} if not i else dict(like='spare0')))
