# What the GLA's men with launchers have that others have not: two launchers, a mantle, a cloth that falls from the head, wound shins, a pack of rockets, a canister. Functions that take the man, as in body.py.
from body import *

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
def W_OVER(P):
    """What lies over chest and shoulders: on the arm it goes with the arm, before the chest with the chest, and behind longer with the back."""
    a = step(.75, 2.2, Y(P) + .8 * (Z(P) - 11.5) - .6 * step(0, -1.1, X(P))); out = {k: x * (1 - a) for k, x in W_TRUNK(P).items()}
    for k, x in W_ARM(P).items(): out[k] = out.get(k, 0) + x * a
    return out

# ---------------------------------------------------------------- cloth
def spots(c, base, dark, size=.62, seed=3, k=.95, cover=.5):
    """Cloth with large soft spots of a second colour. cover: how much of it they take."""
    n = cloud(c.P * V(1, 1, .8), size, seed, 2); return mix(np.broadcast_to(base, c.P.shape), dark, k * step(-.03, .03, n - 1.06 + cover))
def mantle(m, name='mantle', colour=None, long=1., seed=12, cols=22):
    """A cloth laid round neck and shoulders, down to the middle of chest and back; without a colour it has the army's."""
    N = []          # from before him over his left to behind, five rows from the neck down
    R = [[(.46, 0, 12.2), (.42, .24, 12.2), (.34, .42, 12.22), (.16, .54, 12.26), (-.08, .58, 12.30), (-.32, .54, 12.3), (-.46, .42, 12.3), (-.56, .24, 12.3), (-.62, 0, 12.3)],
         [(.84, 0, 11.86), (.78, .44, 11.92), (.66, .84, 12.04), (.36, 1.02, 12.24), (-.07, 1.10, 12.40), (-.50, 1.02, 12.28), (-.76, .84, 12.08), (-.90, .44, 11.98), (-.96, 0, 11.94)],
         [(1.12, 0, 11.30), (1.08, .62, 11.40), (.94, 1.20, 11.68), (.58, 1.62, 12.12), (-.05, 1.72, 12.42), (-.66, 1.62, 12.12), (-1.0, 1.20, 11.70), (-1.14, .62, 11.44), (-1.18, 0, 11.38)],
         [(1.24, 0, 10.72), (1.20, .74, 10.86), (1.04, 1.44, 11.24), (.84, 2.06, 11.92), (-.05, 2.30, 12.46), (-.92, 2.06, 11.92), (-1.10, 1.44, 11.26), (-1.24, .74, 10.90), (-1.28, 0, 10.80)],
         [(1.32, 0, 10.18), (1.27, .80, 10.36), (1.10, 1.60, 10.86), (.95, 2.46, 11.62), (-.05, 2.84, 12.42), (-1.03, 2.46, 11.62), (-1.16, 1.60, 10.90), (-1.31, .80, 10.42), (-1.36, 0, 10.30)]]
    R = np.array(R, float); R[4] = R[3] + (R[4] - R[3]) * long; g = np.random.default_rng(seed)
    for k, row in enumerate(R):
        full = np.concatenate([row[::-1] * V(1, -1, 1), row[1:-1]]); a = np.linspace(0, 1, cols, endpoint=False); full = curve(np.arange(16) / 16, full, a, True); full[:, 2] += .05 * (k > 1) * np.sin(6 * np.pi * a + g.uniform(0, 6)); N.append(full)          # behind, his right, before him, his left
    N.append(N[-1] - unit((N[-1] - V(-.1, 0, 11.6)) * V(1, 1, 0)) * .05 + V(0, 0, .02))          # a hem as thin as cloth: a broad one would go with other bones than its edge
    def paint(c):
        c.lay(c.all, ARMY if colour is None else colour[0], .9, team=colour is None)
        if colour is not None: c.col = mix(c.col, colour[1], .5 * cloud(c.P, 1.2, 4, 2))
        t = c.v * 2 * np.pi; c.H += .05 * step(.15, .8, c.u) * np.sin(t * 7 + 1.2 * np.sin(c.s * 2.2)); folds(c, c.p.lu * .45, .8, 12, .07, .15, 1.6, (-.4, .4), seed=seed); drape(c, .05, .8, (1, 1, 1), seed)
        seam(c, c.s - c.p.lu * c.row(4) + .16, .035, .03, .12)
    return m.add(name, np.array(N), sided(W_OVER), paint, fine=1.05)
def under(m, sleeve='sleeve', below=.76):
    """What lies below a mantle gets thinner there and simpler, so that it nowhere comes through: the upper arm in its sleeve. What of collar and scarf nobody sees goes."""
    s = m.part('scarf'); s.__init__(s.name, s.net[:-2], s.bones, s.paint, fine=s.fine); p = m.part(sleeve); net = np.delete(p.net, (1, 2), 0); y = net[..., 1].mean(1); k = 1 + (below - 1) * step(3.0, 2.4, y) * step(1.0, 1.4, y); c = net.mean(1, keepdims=True)
    p.__init__(p.name, c + (net - c) * k[:, None, None], p.bones, p.paint, both=True, fine=p.fine, only=p.only); t = m.body; t.__init__(t.name, t.net[:-2], t.bones, t.paint, fine=t.fine)
def fall(m, name='fall', colour=None, to=11.95, wide=1., seed=4):
    """The cloth that falls from below the wound head cloth over ears and nape onto the shoulders."""
    C = m.look['scarf'] if colour is None else colour; a = np.radians([62, 80, 100, 122, 144, 162, 180, 198, 216, 238, 260, 280, 298]); cs, sn = np.cos(a), np.sin(a); R = []
    for i, (z, f, b, w, wave) in enumerate([(13.80, .90, .98, .88, 0), (13.40, 1.0, 1.04, .92, .01), (12.95, .98, 1.06, .94, .03), (12.50, .96, 1.12, 1.0, .05), (to, 1.02, 1.30, 1.22, .06)]):
        k = 1 + wave * np.cos(a * 7 + .6 * i); R.append(np.stack([-.06 + np.where(cs > 0, f, b) * cs * k, w * wide * sn * k, z + .10 * cs - .12 * (i == 4) * np.abs(sn)], 1))
    def paint(c):
        c.lay(c.all, C[0], .9); c.col = c.col * (.90 + .16 * cloud(c.P, 1.1, seed, 2))[..., None]; c.H += .05 * step(.1, .7, c.u) * np.sin(c.v * 40 + 1.1 * np.sin(c.s * 2)); drape(c, .04, .9, (1, 1, .4), seed); seam(c, c.p.lu - c.s - .12, .03, .02, .10)
    return m.add(name, np.array(R), chain(('chest',), ('neck', Z, 11.8, 12.4), ('head', Z, 12.3, 12.95)), paint, loop=False, fine=1.1, inside=(0, 0, 12.9))
def with_legs(m, name='skirt'):
    """What hangs below the belt goes wholly with the thighs at its hem, so that none comes through it when he kneels or runs."""
    def w(P): d = step(8.45, 6.9, Z(P)); s = step(-.5, .5, Y(P)); return {'hips': 1 - d, 'leg_l': d * s, 'leg_r': d * (1 - s)}
    m.part(name).bones = w
def bands(arm, lo=5.12, hi=5.86):
    """Cloth in the army's colour wound round an arm: by itself above the wrist."""
    bare = arm.paint
    def paint(c): bare(c); c.lay(band(lo, hi, c.y, .02), ARMY, .9, .05, team=True); seam(c, np.where(np.abs(c.y - (lo + hi) / 2) < (hi - lo) / 2 - .03, (c.y + c.v * .25) % .25 - .12, 9), .03, .03, .08)
    arm.paint = paint; return arm
def calm(m, name, k=.5):
    """The same paint with folds less deep and less dark."""
    p = m.part(name); old = p.paint
    def paint(c): old(c); mean = c.col.mean((0, 1)); c.H *= k; c.col = mean + (c.col - mean) * k
    p.paint = paint; return p
def wound_shins(m, top=3.72, tight=.88, colour=None):
    """Strips of cloth wound round the lower legs, over trousers that are not bloused; without a colour the army's."""
    leg = m.leg; net = np.delete(leg.net, (12, 14), 0); m.parts.remove(leg)
    for row in net:
        c = row.mean(0); z = c[2]; k = 1 + (tight - 1) * step(top + .05, top - .35, z) + .07 * np.exp(-((z - top - .15) / .25) ** 2); row[:, :2] = c[:2] + (row[:, :2] - c[:2]) * k
    def paint(c):
        leg.paint(c); on = 1 - step(top - .03, top + .03, c.z); c.H *= 1 - on; c.lay(on, ARMY if colour is None else colour, .9, .03, team=colour is None)
        d = (c.z + c.v * .62 + .05 * np.sin(c.v * 12)) % .62; c.H += on * .05 * step(.0, .14, d) * (1 - .8 * step(.14, .62, d)); c.col = c.col * (1 - on * .05 * np.exp(-(d / .05) ** 2))[..., None]
    m.leg = m.add('trouser', net, W_LEG, paint, both=True); return m.leg

# ---------------------------------------------------------------- on his back
WARHEAD = [(-.72, .24), (-.50, .42), (-.14, .72), (.16, .82), (.48, .76), (1.44, .40), (2.16, .16), (2.44, .11), (2.46, 0)]          # of a rocket, along x: pointed before, tapering behind
def rocket_paint(m, at=None, R=None):
    """Green behind, a pale ring, red before, whoever's it is, and a fuze of bare metal at its tip; at, R: of a rocket that stands somewhere on him."""
    L = m.look
    def paint(c):
        a = c.a if at is None else (c.P - at) @ R[:, 0] / .84; metal(c, L['tube'] * 1.1, .24, .24); red = step(.30, .34, a); c.lay(red, L['rocket'], .7, .02); c.lay(band(.24, .33, a, .015), rgb(170, 152, 104), .7); c.lay(step(2.10, 2.14, a), rgb(150, 146, 130), .5)
        c.col = c.col * (1 + red * (.16 * step(.2, 1, c.LN[..., 2]) if at is None else .20 * step(-.3, .6, -c.N[..., 0]) - .08))[..., None]
    return paint
def rocket_pack(m, colour, rockets=((-.56, 4), (.03, 0), (.60, -4)), z=10.25):
    """A tall pack of brown canvas in which spare rockets stand, their heads above its rim, which has the army's colour."""
    L = m.look; B = solid('pack'); x, w, h, d = -1.20, 1.96, 2.5, .98
    def body(c):
        c.lay(c.all, colour); drape(c, .05, 1., (1, 1, .6), 12); c.col = c.col * (.92 + .14 * cloud(c.P, .9, 6, 2))[..., None]
        e = np.maximum(np.abs(c.y) - .66, np.abs(c.z - z + .42) - .52); on = c.x < x - .5 * d; c.lay((1 - step(-.03, .03, e)) * on, colour * 1.10, rise=.06); flap = np.maximum(np.abs(c.y) - .70, np.abs(c.z - z + .02) - .17); c.lay((1 - step(-.02, .02, flap)) * on, colour * .88, rise=.04)
        for q in (-.42, .42): c.lay(band(q - .07, q + .07, c.y, .015) * on, L['web'], rise=.03)
        c.lay(step(z + h / 2 - .50, z + h / 2 - .46, c.z), ARMY, .9, .05, team=True)
    m.add('pack', pillow((x, 0, z), (0, -1, 0), (0, 0, 1), (-1, 0, 0), w, h, d, .20, rows=2, cols=2, sink=0, bulge=.12, wall=.74), B, body, loop=False, flat=1.6); m.back('pack-back', (x - .02, 0, z), (0, -1, 0), (0, 0, 1), w * .97, h * .97, colour, B)
    for i, (y, lean) in enumerate(rockets):
        up = about('x', lean) @ about('y', -102 - 5 * (i % 2)); at = V(x - .50 * d, y, z + h / 2 + .04 - .12 * (i % 2)); net = turned([(a * .84, r * .74) for a, r in WARHEAD[2:]], 7)
        m.add(f'spare{i}', net @ up.T + at, B, rocket_paint(m, at, up), fine=.8, **({'like': 'spare0'} if i else {}))
def pack_straps(m, colour):
    """The straps of a pack before his chest, coming from below a mantle."""
    for k, s in (('strap', 1), ('strap2', -1)): m.over_chest(k, [(s * 1.28, 9.5), (s * 1.06, 10.0), (s * .92, 10.7), (s * .86, 11.3)], .27, plain(colour))

def missile_bag(m, colour, at=(-1.52, 1.28, 8.0)):
    """A narrow bag behind his left hip, on a strap over his right shoulder and round him, out of which two missiles look: there his hand goes for the next one."""
    L = m.look; B = solid('pack'); x, y, z = at; along, out = V(.5, .87, 0), V(-.87, .5, 0)
    def bag(c): c.lay(c.all, colour); drape(c, .05, 1., (1, 1, .5), 12); c.lay(step(z + .86, z + .90, c.z), ARMY, .9, .04, team=True); c.lay(band(z - .62, z - .40, c.z, .015), L['web'], rise=.035)
    m.add('bag', np.array([ring((x, y, z + h), .68 * k, .68 * k, .44 * k, .44 * k, 2.4, round_(10), axes=(along, out)) for h, k in ((-1.50, 0), (-1.48, .78), (-1.25, 1.), (1.20, 1.04), (1.22, .92), (.9, .86), (.88, 0))]), B, bag, flat=2)
    def nose(c): c.lay(c.all, rgb(150, 152, 146), .6); c.lay(step(z + 1.72, z + 1.76, c.z), rgb(70, 66, 92), .3); c.col = c.col * (.9 + .2 * step(-.3, .6, -c.N[..., 0]))[..., None]
    for i, q in enumerate((-.33, .33)): p = V(x, y, z + .9 + .14 * i) + along * q; m.add(f'spare{i}', turned([(0, .27), (.84, .27), (1.10, .18), (1.24, 0)], 7, p, about('y', -90)), B, nose, **({'like': 'spare0'} if i else {}))
    P = np.array([m.body.near(V(*q)) for q in ((-1.3, 1.5, 8.95), (-2, .9, 9.25), (-2, .3, 9.85), (-2, -.4, 10.7), (-1.6, -.9, 11.5), (-.1, -1., 12.6), (1.6, -.92, 11.5), (2, -.5, 10.8), (2, .12, 10.1), (2, .8, 9.42), (1.2, 1.7, 9.05), (0, 2.2, 8.95), (-1.1, 1.7, 8.95))]); p, n = P[:, 0], unit(P[:, 1]); w = np.cross(n, unit(np.gradient(p, axis=0))) * .15
    m.add('sling', np.array([[q - v - k * .04, q - v + k * .08, q + v + k * .08, q + v - k * .04] for q, v, k in zip(p, w, n)]), W_TRUNK, plain(L['web']), loop=False, fine=.8, inside=(0, 0, 10.5))
def canister(m, white=rgb(186, 152, 88), cap=rgb(96, 100, 100), z=10.42, colour=None, r=1.42, y=.34):
    """A fat barrel upright on his back, wider than his shoulder on the side where no launcher lies: in the army's colour or in a given one, with hoops and a pale lid. A light hose goes from the lid over his left shoulder and below his mantle."""
    L = m.look; B = solid('pack'); h = 1.84; x = -1.14 - r; up = about('y', -90); at = V(x, y, z); top = z + h
    def shell(c):
        q = c.z - z; rim = np.hypot(c.x - x, c.y - y); c.lay(c.all, ARMY * .84 if colour is None else colour, .6, team=colour is None)
        for k in (-.62, .62): d = q - k; c.H += .07 * np.exp(-(d / .09) ** 2); c.col = c.col * (1 - .16 * np.exp(-((d + .13) / .07) ** 2))[..., None]
        for k in (-h + .14, h - .14): c.lay(band(k - .13, k + .13, q, .02) * (rim > r - .2), cap * .9, .5, .05)
        c.lay(step(h - .10, h - .07, q) * (1 - step(r - .24, r - .20, rim)), white, .7); c.H -= .05 * band(.62, .70, rim, .02) * (q > h - .1)
    m.add('canister', turned([(-h, 0), (-h, r - .3), (-h + .06, r), (0, r + .02), (h - .03, r), (h, r - .08), (h - .05, r - .22), (h, .5), (h, 0)], 14, tuple(at), up), B, shell, fine=.95)
    m.add('frame', np.array([[(-1.10, q, p) for q in (-.80, .80)] + [(-1.60, q, p) for q in (.80, -.80)] for p in (z - 1.5, z + 1.45)]), B, plain(L['leather'] * .8), flat=3, fine=.5)
    a, b = x + .25, y + .45; path = [(a, b, top - .1), (a + .02, b + .02, top + .42), (a + .42, b + .22, top + .98), (a + 1.15, 1.12, top + 1.10), (a + 1.90, 1.24, top + .84), (.42, 1.20, 12.64), (.86, 1.10, 12.10), (.88, 1.04, 11.66), (.60, .98, 11.28)]
    def hose(c): metal(c, rgb(152, 162, 168), .1, .2); c.H += .007 * np.sin(c.s * 26); ends = 1 - step(.34, .38, c.s); c.lay(ends, cap * .62, .5, .05)
    m.add('hose', pipe(path, [.26, .24, .19, .19, .19, .19, .19, .19, .17], 7, up=(1, 0, .2)), chain(('pack',), ('chest', X, -1.7, -.5)), hose, fine=.9)

# ---------------------------------------------------------------- what they hold
def metal(c, colour, over=.34, below=.34):
    """Painted metal under the sky: a broad soft light above, its own shade below."""
    c.lay(c.all, colour, .6); c.col = c.col * (1 + over * step(.1, 1, c.LN[..., 2]) - below * step(.1, -.9, c.LN[..., 2]))[..., None]
def twice(m, name, shape, paint, sides_, **k):
    """A thing on `load`, and the new one of it on `other`, with fewer faces and the same picture."""
    m.add(name, shape(sides_), solid('load'), paint, space='load', **k); only, m.only = m.only, 'other'; m.add(name + '-new', shape(max(6, sides_ // 2)), solid('other'), paint, space='other', like=name, **k); m.only = only
ASIDE = -.24          # a launcher's tube lies so far outside of its grips: his head has room beside it
def grips(m, on, paint, steel, top=.36):
    """Two long grips below a tube, one behind the other, which show above and below the fists round them, and the guard before the trigger."""
    for n, x in (('grip', 0), ('grip2', 1.32)): on(n, pipe([(x + .10, 0, top), (x + .04, 0, .10), (x - .05, 0, -.34), (x - .15, 0, -.70), (x - .19, 0, -.92)], [(.17, .25), (.13, .18), (.13, .18), (.17, .23), (.16, .22)], 7, up=(0, 1, 0)), paint, fine=.8, **({'like': 'grip'} if x else {}))
    on('guard', pipe([(.18, 0, top), (.26, 0, -.04), (.56, 0, -.08), (.74, 0, top)], [.05] * 4, 4, up=(0, 1, 0), close=(False, False)), steel, fine=.4)
def side_sight(m, on, foot=.20):
    """A short telescope on the left of a tube, where his eye is."""
    L = m.look
    def paint(c): c.lay(c.all, L['gun'], .6); light(c, .2); c.lay((c.a < -.84) * 1., L['rubber'] * .9, .95); c.lay((c.u > c.row(6)) * 1., rgb(58, 92, 104), .2)
    on('sight', turned([(-1.02, 0), (-.98, .18), (-.84, .20), (-.78, .14), (-.36, .14), (-.28, .22), (.42, .22), (.40, .16), (.36, 0)], 8, (0, .78, 1.15)), paint, flat=2, fine=.9)
    on('sightfoot', pipe([(-.02, ASIDE + foot, .98), (-.02, .78, 1.06)], [(.24, .07)] * 2, 4, up=(0, 0, 1), close=(False, False), turn=45), plain(L['gun'] * .9, .7), flat=3, fine=.5)
def rocket_launcher(m):
    """The old Russian one, as one knows it from above: one thick dark green tube with a bell behind, two long grips below, a sight on its left, and a large pointed rocket in its mouth: the `load`. A new rocket, in his hand, has its stem with fins."""
    L = m.look; green = L['tube']; z, low = .80, .62; seat('muzzle', 'weapon', (5.3, ASIDE, z)); seat('load', 'weapon', (4.2, 0, low)); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); up = (0, ASIDE, z - low)          # the movements bring the load to `low`, over the grips
    steel = lambda c: metal(c, green * .8)
    def tube(c):
        metal(c, green, .55, .40); inside = (c.u < c.row(2) - .01) * 1.; c.lay(inside, green * .42, .9)
        for a, b in ((-2.35, .52), (-5.02, -4.72), (2.98, 3.3)): c.lay(band(a, b, c.a, .015) * (1 - inside) * (c.u < c.row(8) + .02), c.col * .80, .7, .04)          # where it lies on his shoulder, and two rings
    on('tube', turned([(-5.5, .12), (-6.3, .78), (-6.56, 1.02), (-6.50, 1.08), (-5.86, .82), (-5.05, .58), (-4.5, .54), (2.92, .54), (2.98, .63), (3.26, .63), (3.28, .48), (2.8, .36)], 12, (0, ASIDE, z)), tube, fine=.9); grips(m, on, plain(L['wood'], .75), steel); side_sight(m, on, foot=.42)
    on('frontsight', pipe([(2.40, ASIDE, z + .46), (2.40, ASIDE, z + .86)], [(.07, .12)] * 2, 4, up=(1, 0, 0), close=(False, True), turn=45), steel, flat=3, fine=.6)
    twice(m, 'rocket', lambda n: turned(WARHEAD, n, up), rocket_paint(m), 12); twice(m, 'rocketstem', lambda n: turned([(-2.4, 0), (-2.4, .17), (-.58, .19), (-.50, .24)], n, up), lambda c: metal(c, green * 1.25), 8, fine=.5)
    only, m.only = m.only, 'other'
    for n, r in (('fins', (.50, .04)), ('fins2', (.04, .50))): m.add(n + '-new', pipe([(-2.36, *up[1:]), (-1.62, *up[1:])], [r] * 2, 4, up=(0, 0, 1), close=(False, False), turn=0), solid('other'), plain(green * 1.4, .6), space='other', flat=3, fine=.5)
    m.only = only
def missile_launcher(m):
    """Against aircraft, one heavy piece of dark metal: a wide tube that grows, below the man's eye, into a long square box, in whose face are a window and the mouth; two grips below, a sight on its left. The missile is the `load`, its nose in the mouth."""
    L = m.look; grey, dark = L['tube'], L['iron']; z, low = .82, .62; seat('muzzle', 'weapon', (5.9, ASIDE, z)); seat('load', 'weapon', (4.2, 0, low)); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k)
    steel = lambda c: metal(c, dark)
    def shell(c):
        metal(c, grey, .62, .46)
        for q in (-4.0, -2.0): c.lay(band(q - .12, q + .12, c.a, .02), c.col * .72, .7, .03)
        c.lay((c.u < c.row(1)) * 1., dark * .4, .9); c.lay(band(-5.74, -4.70, c.a, .02) * (c.u > c.row(2)), ARMY, .8, .02, team=True)
    on('tube', turned([(-5.3, .14), (-5.66, .46), (-5.80, .60), (-5.72, .72), (-5.2, .72), (-5.12, .60), (.7, .60)], 12, (0, ASIDE, z)), shell, fine=.85)
    N = []          # from eight sides round the tube to a box: along x its half width, its lower and its upper side, how far its corners are cut
    for x, h, b, t, e in ((.20, .57, .25, 1.39, .34), (.24, .66, .16, 1.48, .39), (1.90, .80, .15, 1.78, .34), (3.0, 1.04, -.26, 2.16, .18), (3.12, 1.08, -.30, 2.22, .17), (5.62, 1.10, -.32, 2.26, .17), (5.80, 1.04, -.26, 2.20, .15), (5.80, .92, -.14, 2.08, .08), (5.62, .91, -.13, 2.07, .08)):
        N.append([(x, ASIDE + q, r) for q, r in ((-h + e, b), (h - e, b), (h, b + e), (h, t - e), (h - e, t), (-h + e, t), (-h, t - e), (-h, b + e))])
    mid = (2.07 - .13) / 2
    def box(c):
        metal(c, grey, .62, .46); side, over = step(.9, .99, np.abs(c.LN[..., 1])), step(.9, .99, c.LN[..., 2])
        for w, on_ in ((c.c - .96, side), ((c.b - ASIDE) * 1.22, over)): e = np.maximum(np.abs(c.a - 4.38) - 1.0, np.abs(w) - .80); c.lay((1 - step(-.03, .03, e)) * on_, c.col * .78, rise=-.035)
        c.lay(band(3.06, 3.24, c.a, .02), c.col * .72, .7, .03); c.lay((c.u > c.row(5) + .5 * (c.row(6) - c.row(5))) * 1., grey * 1.25, .6); c.lay(step(c.row(7), c.row(8), c.u), dark * .5, .9)
    def face(c):
        c.lay(c.all, dark * .55, .9); hole = np.hypot(c.b - ASIDE, c.c - z); q = np.maximum(np.abs(c.b - ASIDE) - .64, np.abs(c.c - 1.68) - .28); c.lay(1 - step(.53, .57, hole), grey * 1.25, .6); c.lay(1 - step(.43, .47, hole), dark * .2, .9)
        c.lay(1 - step(-.01, .03, q), grey * 1.1, .6); glass(c, 1 - step(-.07, -.04, q), ASIDE, 1.68, .60, rgb(42, 36, 86), rgb(96, 86, 166), .35)
    on('face', np.array([[(5.64, ASIDE + a * .92, mid + b * 1.11) for a in (-1, 1)] for b in (-1, 1)]), face, loop=False, flat=3, inside=(4, 0, mid), fine=1.3)
    on('box', np.array(N), box, flat=3); grips(m, on, steel, steel, top=.30); side_sight(m, on, foot=.50)
    on('cooler', turned([(-.02, .17), (.44, .17), (.50, .12), (.50, 0)], 8, (.80, ASIDE, .20), about('y', 90)), steel, fine=.6)
    def missile(c): c.lay(c.all, rgb(150, 152, 146), .6); light(c, .2); c.lay(step(1.24, 1.28, c.a), rgb(70, 66, 92), .3); [seam(c, c.a - q, .05, .02, .12) for q in (-1.0, .5)]
    twice(m, 'missile', lambda n: turned([(-2.0, 0), (-2.0, .26), (-1.9, .33), (1.28, .33), (1.58, .25), (1.76, .11), (1.80, 0)], n, (0, ASIDE, z - low)), missile, 10)
