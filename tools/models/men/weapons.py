# What our soldiers hold, in the space of the bone `weapon`: X ahead, Y left, Z up, 0 in the middle of the grip in the right hand.
from kit import *

class Javelin:
    """An anti-tank missile in its tube with round caps, and on the tube's left the sight with a large lens, an eyepiece and two grips. The tube is the `load`: it can be taken off. No maker's mark."""
    Y, Z, EYE = -.95, .80, (-1.95, .68, 1.46)             # the tube's axis; where the right eye looks in
    LEFT = (0., 1.45, 0.)                                  # the grip for the left hand
    MUZZLE = (2.62, -.95, .80)
    MIDDLE = (-2.48, -.95, .80)                            # of the tube: there the bones `load` and `other` lie on it
    HANDLE = (-2.48, -.95, 1.95)                           # by which one can carry it
    def __init__(j, m):
        L = m.look; OLIVE, IRON, RUBBER = L['olive'], L['iron'], L['rubber']; W = solid('weapon'); mid = V(*j.MIDDLE); seat('muzzle', 'weapon', j.MUZZLE); seat('load', 'weapon', j.MIDDLE)
        on = lambda name, net, paint, **k: m.add(name, net, W, paint, space='weapon', **k)
        # The tube lies round its own middle, x ahead, on `load`; the new one on `other`, with fewer faces and the same picture
        def tubes(name, shape, paint, **k):
            m.add(name, shape(16), solid('load'), paint, space='load', **k); only, m.only = m.only, 'other'; m.add(name + '-new', shape(8), solid('other'), paint, space='other', like=name, **k); m.only = only
        def tube(c):
            c.lay(c.all, OLIVE, .7); light(c, .26)
            for x in (-3.62, -2.02, 1.18): c.lay(band(x - .14, x + .14, c.a, .02), OLIVE * .72, .7, .035)
            c.lay(band(-1.02, -.86, c.a, .02), L['canvas'] * 1.1, .7)
        tubes('tube', lambda n: turned([(-4.22, .63), (-2.18, .63), (-2.14, .69), (-1.90, .69), (-1.86, .63), (4.38, .63)], n), tube, fine=.7)
        def rear(c): c.lay(c.all, ARMY, .8, team=True); c.lay(1 - step(.40, .46, c.s), RUBBER * 1.25, .9); [seam(c, c.a - x, .08, .025, .06) for x in (-4.32, -4.70)]; c.lay(step(-4.08, -4.02, c.a), OLIVE * .8, .8)
        tubes('rearcap', lambda n: turned([(-5.10, 0), (-5.10, .46), (-5.00, .82), (-4.74, 1.0), (-4.30, 1.01), (-4.04, .86), (-3.96, .61)], n), rear)
        def front(c): c.lay(c.all, RUBBER * 1.25, .85); light(c, .12); c.lay(band(4.15, 4.96, c.a, .015) * (c.u < c.row(5) - .03), ARMY, .8, .03, team=True); c.lay((c.u > c.row(6)) * 1., RUBBER * .8)
        tubes('frontcap', lambda n: turned([(4.12, .61), (4.18, .86), (4.42, 1.0), (4.82, 1.01), (5.04, .86), (5.10, .70), (5.04, .55), (4.78, .49)], n), front)
        tubes('warhead', lambda n: turned([(4.74, .51), (4.92, .39), (5.02, .20), (5.04, 0)], n), lambda c: (c.lay(c.all, rgb(106, 104, 78), .6), c.lay(step(c.row(1) - .1, c.row(1) + .15, c.u), rgb(66, 70, 60), .5)), fine=.8)
        T = lambda name, net, paint, **k: m.add(name, net, solid('load'), paint, space='load', **k)
        def coolant(c): c.lay(c.all, IRON * .9, .7); c.lay(band(-.96, -.82, c.c, .02), IRON * .7, .7)
        T('coolant', turned([(.1, .30), (.72, .30), (.80, .24), (.80, 0)], 10, (3.63, 0, -.45), about('y', 90)), coolant, fine=.7)
        T('saddle', pillow((-1.07, 0, -.56), (1, 0, 0), (0, 1, 0), (0, 0, -1), 2.3, .84, .26, .1), plain(RUBBER * 1.2, .9), loop=False, flat=3, fine=.5)
        T('handle', pipe([(-.62, 0, .50), (-.56, 0, .88), (-.36, 0, 1.08), (0, 0, 1.13), (.36, 0, 1.08), (.56, 0, .88), (.62, 0, .50)], [(.20, .10)] * 2 + [(.15, .12)] * 3 + [(.20, .10)] * 2, 6, up=(0, 1, 0), close=(False, False)), plain(RUBBER * 1.15), fine=.6)
        x = np.linspace(0, 1, 11); d = 4 * x * (1 - x); T('sling', pipe([(-3.47 + 5.0 * t, -.62 - .12 * q, -.30 - 1.05 * q ** .8) for t, q in zip(x, d)], [(.05, .17)] * 11, 4, up=(0, 0, 1), close=(False, False), turn=45), plain(L['web']), flat=3, fine=.55)
        # the sight: a box that is wider than high, a large hooded lens and a small one, the eyepiece with its cup
        y0, y1, z0, z1 = -.24, 1.86, .52, 2.06
        def box(c):
            c.lay(c.all, IRON, .8); light(c, .10); x = c.a; up, left = c.LN[..., 2], c.LN[..., 1]
            for q in (-.55, .78): seam(c, np.where((c.u > c.row(2)) & (c.u < c.row(3)), x - q, 9), .05, .02, .05)
            for q in np.arange(-.30, .62, .22): c.lay(band(q - .05, q + .05, x, .012) * step(.9, .99, up) * band(.25, 1.45, c.b, .03), IRON * .78, rise=-.04)          # cooling ribs above
            on_ = band(-.35, .6, x, .02) * band(.85, 1.7, c.c, .02) * step(.9, .99, left); c.lay(on_, IRON * .86, rise=-.025); [c.lay((1 - step(.06, .09, np.hypot(x + .12 - .24 * i, c.c - 1.28))) * (left > .9), L['canvas'], rise=.03) for i in range(3)]
        on('sight', block([-.95, 1.15], y0, y1, z0, z1, .17), box, flat=3)
        on('bridge', block([-.5, .7], -.55, -.1, .55, 1.2, .08), plain(IRON * .8, .8), flat=3, fine=.5)
        def lens(y, z, r): return lambda c: (c.lay(c.all, RUBBER * 1.05, .85), light(c, .1), glass(c, (c.u > c.row(4)) * 1., y, z, r, rgb(22, 52, 62), rgb(64, 122, 134), .42))
        on('lens', turned([(1.02, .60), (1.44, .62), (1.52, .56), (1.48, .50), (1.28, .47), (1.34, .26), (1.36, 0)], 14, (0, 1.12, 1.30)), lens(1.12, 1.30, .47), flat=2, fine=1.1)
        on('daylens', turned([(1.04, .32), (1.34, .33), (1.38, .28), (1.34, .24), (1.24, .23), (1.27, .12), (1.28, 0)], 10, (0, .20, 1.62)), lens(.20, 1.62, .23), flat=2, fine=1.1)
        _, ey, ez = j.EYE
        def cup(c): c.lay(c.all, IRON * .9, .8); c.lay((c.u > c.row(2) - .03) * 1., RUBBER, .95); [seam(c, np.where(c.a < -1.45, c.a - q, 9), .04, .02, .05) for q in (-1.52, -1.66)]; c.lay((c.u > c.row(6)) * 1., rgb(40, 50, 52), .4)
        on('eyepiece', turned([(-.90, .30), (-1.32, .29), (-1.46, .36), (-1.78, .44), (-1.84, .38), (-1.62, .24), (-1.62, 0)], 10, (0, ey, ez)), cup, flat=2)
        for n, y in (('gripR', 0), ('gripL', j.LEFT[1])):
            def rubber(c): c.lay(c.all, RUBBER, .9); c.H += .015 * np.sin(c.s * 42)
            on(n, pipe([(-.03, y, .62), (0, y, .34), (0, y, 0), (-.03, y, -.34), (-.08, y, -.56)], [.21, .165, .165, .17, .19], 8, up=(0, 1, 0)), rubber, fine=.6)

def gunmetal(m, k=1.): return lambda c: (c.lay(c.all, m.look['gun'] * k, .6), light(c, .16))
def grip_and_magazine(m, metal, grip, curve_, height=1.15):
    """What all rifles have alike: the pistol grip at 0, the guard, and the magazine on `load` at x 1, z .2."""
    on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); at = V(1.0, 0, .2); seat('load', 'weapon', at)
    on('grip', pipe([(.10, 0, .46), (.03, 0, .14), (-.05, 0, -.22), (-.14, 0, -.56)], [(.13, .20), (.12, .17), (.12, .17), (.13, .18)], 8, up=(0, 1, 0)), grip, fine=.8)
    on('guard', pipe([(.16, 0, .30), (.22, 0, -.02), (.50, 0, -.06), (.66, 0, .30)], [.045] * 4, 4, up=(0, 1, 0), close=(False, False)), metal, fine=.4)
    q = np.linspace(0, 1, 5); m.add('magazine', pipe([(curve_ * t * t, 0, .15 - height * t) for t in q], [(.11, .25)] * 5, 6, up=(0, 1, 0), turn=30), solid('load'), metal if m.look.get('magazine') is None else plain(m.look['magazine'], .7), space='load', fine=.9)
def carbine(m):
    """The American one: short barrel with a ribbed hand guard, a sight on the rail, a stock that slides."""
    metal, L = gunmetal(m), m.look; on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); grip_and_magazine(m, metal, plain(L['gun'] * .8, .8), .16, 1.05); seat('muzzle', 'weapon', (6., 0, .55))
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
    metal, L = gunmetal(m), m.look; on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k)
    def wood(c): c.lay(c.all, L['wood'], .75); n = noise(c.L * V(1.2, 5, 5), 1.6, 3); c.col = c.col * (.90 + .18 * n)[..., None]; light(c, .12)
    grip_and_magazine(m, metal, wood, .62, 1.30); seat('muzzle', 'weapon', (6., 0, .55))
    on('receiver', block([-.72, .4, 1.75], -.16, .16, .24, .80, .08), metal, flat=2); on('handguard', turned([(1.72, .18), (1.80, .27), (3.35, .24), (3.45, .15)], 8, (0, 0, .50)), wood, flat=2); on('gastube', turned([(1.75, .12), (4.05, .12), (4.10, .07)], 6, (0, 0, .80)), wood, fine=.8)
    on('barrel', turned([(3.4, .085), (5.66, .085), (5.68, .12), (6.0, .12), (5.95, 0)], 8, (0, 0, .55)), metal, flat=2, fine=.8); on('frontsight', block([5.18, 5.40], -.05, .05, .58, 1.10, .02), metal, flat=3, fine=.7); on('rearsight', block([1.55, 1.95], -.07, .07, .82, 1.05, .03), metal, flat=3, fine=.7)
    S = block([-2.65, -1.6, -.70], -.13, .13, .22, .74, .06); k = step(-.75, -2.6, S[..., 0]); S[..., 2] -= k * np.where(S[..., 2] < .45, .46, .12); on('stock', S, wood, flat=2)
    if bayonet:
        def blade(c): c.lay(c.all, rgb(176, 178, 176), .35); c.H -= .01 * np.exp(-(c.c - .32) ** 2 / .002)
        on('bayonet', np.array([[(x, .035 * math.sin(a), .33 + h * math.cos(a)) for a in np.radians([0, 90, 180, 270])] for x, h in [(5.3, .10), (5.9, .11), (7.5, .09), (7.95, .01)]]), blade, flat=2, fine=.8)
