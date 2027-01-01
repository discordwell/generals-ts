# What the people of our own example packs wear (packs/): a pointed hat, a long beard, a robe to the ground with wide sleeves, a staff with a stone that shines; and the sheet of a ghost. Functions that take the man, as in body.py.
from body import *
from gla_heroes_parts import sided

def shine(c, mask, colour, k=1.):
    """Shines by itself: no shade lies on it."""
    c.lay(mask, colour, .3); c.glow += np.clip(mask, 0, 1)[..., None] * colour * k

# ---------------------------------------------------------------- on his head
def pointed_hat(m, colour, band_=None, name='hat', bend=1., army=False):
    """A wide brim that droops, and a tall cone whose tip has bent over behind him. army: the cone has the army's colour, and the brim the hat's."""
    a = np.array(round_(16)); q = np.radians(a); cs, sn = np.cos(q), np.sin(q); R = []
    #     z     x     radius  droop of the brim
    for z, x, r, d in [(13.90, -.10, .80, 0), (13.78, -.10, .96, .02), (13.66, -.10, 1.62, .10), (13.52, -.12, 2.18, .20), (13.60, -.12, 2.22, .20), (13.82, -.10, 1.62, .10), (14.00, -.10, 1.02, .02), (14.30, -.12, .98, 0), (14.9, -.18, .80, 0), (15.6, -.34, .58, 0), (16.2, -.62 * bend, .40, 0), (16.65, -1.05 * bend, .26, 0), (16.75, -1.50 * bend, .15, 0), (16.60, -1.78 * bend, .05, 0), (16.58, -1.80 * bend, 0, 0)]:
        R.append(np.stack([x + r * cs, r * sn * .98, z - d * (np.abs(sn) ** 2) * 1.2 + .05 * (r > 1.5) * np.cos(q * 3 + 1)], 1))
    def paint(c):
        c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], .6 * cloud(c.P * V(1, 1, .6), .9, 4, 2)); i = np.interp(c.u, c.p.ku, np.arange(len(c.p.ku))); drape(c, .04, .8, (1, 1, .6), 3)
        if army: c.lay(step(7.4, 7.6, i), ARMY, .95, team=True)
        c.H += .05 * step(8, 9, i) * np.sin(c.s * 7 + 2 * np.sin(c.v * 6.28)) * step(.2, .8, cloud(c.P, .8, 9, 2))
        c.lay(band(6.15, 7.35, i, .08), colour[1] * .5 if band_ is None else band_, .6, .04); seam(c, (i - 3.6) * .3, .05, .03, .2)
        c.col = c.col * (1 - .55 * (1 - step(2.6, 3.4, i)))[..., None]           # below the brim it is dark
    return m.add(name, np.array(R), HEAD, paint, fine=1.05)
def great_beard(m, colour, to=9.9, name='beard', wide=1.):
    """From ear to ear and down over his chest to a point; where it lies on him it goes with the chest. With a moustache."""
    face = np.array([(.58, 0), (.52, .28), (.46, .45), (.30, .60), (.02, .72)]); out = unit(face * V(1, .8)); R = []
    #    out   wide  forward  middle z ... outer z
    for off, w, x, z in [(-.05, 1., 0, (12.96, 12.96, 13.02, 13.14, 13.46)), (.09, 1.02, 0, (12.90, 12.89, 12.92, 13.0, 13.2)), (.17, 1.05, .02, (12.68, 12.68, 12.70, 12.76, 12.90)), (.22, 1.04, .12, (12.36, 12.36, 12.38, 12.44, 12.56)), (.22, .98, .30, (11.9, 11.9, 11.94, 12.0, 12.14)), (.20, .84, .50, (11.3, 11.3, 11.34, 11.4, 11.52)), (.18, .62, .60, (10.7, 10.7, 10.74, 10.8, 10.9)), (.15, .34, .64, (to + .2, to + .22, to + .28, to + .4, to + .5)), (-.02, .05, .58, (to, to, to + .03, to + .06, to + .1))]:
        half = np.c_[(face + out * off) * V(1, w * wide) + V(x, 0), np.array(z)]; R.append(np.r_[half[::-1], half[1:] * V(1, -1, 1)])
    def paint(c):
        y = np.abs(c.y); hair = .5 + .5 * np.sin(c.y * 15 + 3 * noise(c.P * V(1, 1, .5), 1.6, 5) + 1.2 * np.sin(c.z * 2.2)); c.lay(c.all, colour, .95); c.col = c.col * (.80 + .22 * hair + .14 * cloud(c.P * V(2, 2, .6), 1.4, 9, 2))[..., None]; c.H += .035 * hair; c.open = .45
        d = c.z - (12.845 - .30 * y ** 1.6); on = (c.x > .2) * (1 - step(.38, .52, y)); c.H += .05 * on * step(0, .05, d); c.col = c.col * (1 - .5 * on * np.exp(-((d + .015) / .025) ** 2) * (1 - step(.18, .34, y)))[..., None]
    return m.add(name, np.array(R), chain(('chest',), ('neck', Z, 11.3, 12.1), ('head', Z, 12.0, 12.8)), paint, loop=False, fine=1.25, inside=(-.3, 0, 11.7))
def bushy_brows(m, colour, name='brows'):
    def paint(c): c.lay(c.all, colour * (.85 + .25 * cloud(c.P, 3, 2, 2))[..., None], .95); c.open = .5
    return m.add(name, pipe([(.64, .05, 13.50), (.66, .22, 13.58), (.58, .42, 13.58), (.44, .62, 13.44)], [(.07, .06), (.09, .08), (.08, .07), (.04, .03)], 5), HEAD, paint, both=True, fine=.8)

# ---------------------------------------------------------------- the robe
def W_ROBE(P):
    """From the belt down half with the hips and half with the leg on its side, before and behind more so than between: who runs in it kicks it up and does not step out of it."""
    d = step(8.3, 6.0, Z(P)) * .86; s = step(-1.1, 1.1, Y(P)); k = .46 * step(5.0, 3.0, Z(P)); out = {b: x * (1 - d) for b, x in W_SPINE(P).items()}
    out.update(leg_l=d * s * (1 - k), leg_r=d * (1 - s) * (1 - k), shin_l=d * s * k, shin_r=d * (1 - s) * k); return out
def robe(m, colour, hem, to=.55, name='robe', wide=1., army=True, stars=None):
    """A bell from the belt to the ground in deep folds. army: all but the hem is of the army's colour. stars: a colour for small ones strewn over it."""
    a = np.array(round_(20)); q = np.radians(a); R = []
    for z, k in [(9.0, .98), (8.4, 1.0), (7.4, 1.10), (6.0, 1.24), (4.4, 1.42), (2.6, 1.62), (1.2, 1.78), (to, 1.84)]:
        u = (9.0 - z) / (9.0 - to); f = 1 + .07 * u * np.cos(q * 7 + .5) * wide; P = ring((-.02, 0, z), 1.12 * k * wide, 1.18 * k * wide, 1.46 * k ** .8 * wide, 1.46 * k ** .8 * wide, 2.1, a); P[:, :2] *= f[:, None]; R.append(P)
    R += [R[-1] * V(.90, .90, 1) + V(0, 0, .10)]
    def paint(c):
        i = np.interp(c.u, c.p.ku, np.arange(len(c.p.ku))); t = c.v * 2 * np.pi; down = step(0, .7, c.u); c.lay(c.all, camo(c, *colour, seed=17))
        if army: c.lay(c.all, ARMY * (.9 + .1 * cloud(c.P * V(1, 1, .4), .9, 6, 2))[..., None], .95, team=True)
        c.H += .11 * down * np.sin(t * 7 + .5 + .5 * np.sin(c.s * .8)); drape(c, .05, .8, (1, 1, .3), 5); c.col = c.col * (1 - .22 * down * step(.3, 1, -np.sin(t * 7 + .5 + .5 * np.sin(c.s * .8))))[..., None]
        on = step(5.95, 6.1, i); c.lay(on, hem, .6, .05); seam(c, (i - 6.05) * .5, .05, .03, .25)
        if stars is not None: strewn(c, stars)
        c.col = c.col * (1 - .6 * step(7.05, 7.3, i))[..., None]
    return m.add(name, np.array(R), W_ROBE, paint, fine=1.1)
def strewn(c, colour, size=.17, far=1.25):
    """Small stars with four points, in rows that stand between each other."""
    x, y = c.s / far, c.t / far; i = np.round(x); y2 = y + .5 * (i % 2); j = np.round(y2); dx, dy = (x - i) * far, (y2 - j) * far; r = np.sqrt(np.abs(dx) + 1e-6) + np.sqrt(np.abs(dy) + 1e-6); c.lay(1 - step(.9, 1.1, r / np.sqrt(size * 1.6)), colour, .5, .02)
def wide_sleeves(m, colour, hem, army=True, name='bell'):
    """From the elbow on the sleeve widens and hangs below the wrist."""
    a = round_(12); R = []
    for y, r, low in [(3.5, .58, 0), (4.1, .66, .06), (4.8, .84, .22), (5.4, 1.00, .42), (5.95, 1.10, .58), (6.0, 1.0, .54), (5.4, .80, .30), (4.9, .5, .1)]:
        t = np.radians(a); cs, sn = np.cos(t), np.sin(t); R.append(np.stack([r * .86 * sn, np.full(12, y) - .22 * (sn * 0 + cs) * (y > 5), 11.43 + np.where(cs > 0, .62, 1) * r * cs - low * np.clip(-cs, 0, 1)], 1))
    def paint(c):
        i = np.interp(c.u, c.p.ku, np.arange(len(c.p.ku))); c.lay(c.all, camo(c, *colour, seed=3))
        if army: c.lay(c.all, ARMY, .95, team=True)
        drape(c, .05); c.H += .06 * np.sin(c.v * 2 * np.pi * 5) * step(.5, 2, i); c.lay(band(3.55, 4.6, i, .05), hem, .6, .04); c.col = c.col * (1 - .6 * step(4.5, 5, i))[..., None]; c.team = c.team * (1 - step(4.5, 5, i))
    return m.add(name, np.array(R), W_ARM, paint, both=True, fine=1.)
def sash(m, colour, name='sash'):
    """A broad cloth round the waist, with a knot and its two ends at his left side."""
    a = round_(14); paint = lambda c: (c.lay(c.all, colour, .8), drape(c, .05, 1.2, (1, 1, 2)), [seam(c, np.sin(c.s * 9 + k + np.sin(c.v * 6.28 * 2)) * .2, .05, .03, .15) for k in (0, 2)])
    m.add(name, np.array([ring((-.04, 0, z), f, b, w, w, 2.2, a) for z, f, b, w in [(8.45, 1.06, 1.14, 1.50), (8.5, 1.18, 1.25, 1.62), (8.85, 1.20, 1.26, 1.64), (9.2, 1.14, 1.20, 1.56), (9.25, 1.02, 1.08, 1.44)]]), W_SPINE, paint, fine=.9)
    m.add(name + 'ends', np.array([[(1.0 + .18 * u, .75 + w * (.24 + .10 * u) + .18 * u, 8.8 - 2.9 * u) for w in (-1, -.3, .3, 1)] for u in np.linspace(0, 1, 5)]) + V(.18, 0, 0), W_ROBE, paint, loop=False, fine=.9, inside=(0, .5, 8))

# ---------------------------------------------------------------- in his hands
def staff(m, wood, stone, hold=rgb(206, 168, 80), long=(-4.4, 6.0), name='staff'):
    """A crooked staff longer than he is, round whose stone three claws close. It points where he wants it to happen, and there the spell begins: at `muzzle`."""
    lo, hi = long; on = lambda n, net, paint, **k: m.add(n, net, solid('weapon'), paint, space='weapon', **k); xs = np.linspace(lo, hi, 11); g = np.random.default_rng(5); path = [(x, .10 * g.uniform(-1, 1) * (abs(x) > 1.2) * (i not in (0, 10)), .10 * g.uniform(-1, 1) * (abs(x) > 1.2) * (i not in (0, 10))) for i, x in enumerate(xs)]
    def bark(c): c.lay(c.all, wood, .85); c.col = c.col * (.78 + .36 * noise(c.L * V(.9, 5, 5), 1.6, 3))[..., None]; c.H += .05 * np.sin(c.v * 6.28 * 3 + c.a * 1.1); light(c, .2)
    on(name, pipe(path, [.20 + .05 * (i % 3 == 0) + .012 * i for i in range(11)], 7, close=(True, False)), bark, fine=.9); seat('muzzle', 'weapon', (hi + 1.15, 0, 0)); seat('load', 'weapon', (1.0, 0, .2))
    on(name + 'ring', turned([(hi - .45, .30), (hi - .35, .44), (hi - .05, .46), (hi + .05, .30)], 8), lambda c: (c.lay(c.all, hold, .4), light(c, .3)), fine=.5)
    for i in range(3): R = about('x', 120 * i); on(f'{name}claw{i}', pipe([(hi - .1, 0, .28), (hi + .30, 0, .78), (hi + .85, 0, .88), (hi + 1.30, 0, .50), (hi + 1.45, 0, .30)], [.15, .15, .13, .10, .05], 5, up=(0, 1, 0)) @ R.T, lambda c: (c.lay(c.all, hold, .4), light(c, .3)), fine=.4)
    def gem(c): n = .5 + .5 * np.clip(c.LN @ unit(V(.3, .3, .9)), -1, 1); shine(c, c.all, mix(stone * .55, np.minimum(stone * 1.25 + .12, 1), n), .45)
    on(name + 'stone', turned([(hi + .12, 0), (hi + .25, .36), (hi + .62, .58), (hi + 1.0, .44), (hi + 1.3, 0)], 6), gem, flat=3, fine=.9)

# ---------------------------------------------------------------- a ghost
def W_SHEET(P):
    """It hangs on head, shoulders and arms; below the hips it goes with him as one, a little behind his steps."""
    d = step(7.5, 4.5, Z(P)); s = step(-1.4, 1.4, Y(P)); arm = step(1.1, 2.0, np.abs(Y(P)) + .55 * (Z(P) - 11.4)) * step(7.0, 9.5, Z(P)); out = {}
    for b, x in chain(('hips',), ('spine', Z, 7.2, 9.0), ('chest', Z, 9.0, 10.6), ('neck', Z, 11.9, 12.4), ('head', Z, 12.3, 12.9))(P).items(): out[b] = x * (1 - arm) * (1 - .34 * d)
    out['leg_l'] = .34 * d * s * (1 - arm); out['leg_r'] = .34 * d * (1 - s) * (1 - arm)
    for b, x in sided(W_ARM)(P).items(): out[b] = out.get(b, 0) + x * arm
    return out
def sheet(m, colour, eyes=rgb(20, 24, 34), glow=None, name='sheet', torn=.55, mouth=True):
    """A large cloth over somebody of whom nobody knows who he is: two holes to look through, a mouth that howls, and a hem in rags that does not reach the ground."""
    a = np.array(round_(24)); q = np.radians(a); cs, sn = np.cos(q), np.sin(q); R = []; g = np.random.default_rng(3); rag = np.repeat(g.uniform(-1, 1, 12), 2) * np.tile([1, -1], 12)
    #      z     x    front  back  wide
    for i, (z, x, f, b, w) in enumerate([(14.75, -.08, 0, 0, 0), (14.66, -.08, .40, .44, .42), (14.3, -.08, .80, .84, .82), (13.7, -.07, 1.00, 1.02, .98), (13.0, -.06, 1.02, 1.04, 1.02), (12.45, -.06, 1.02, 1.08, 1.16), (12.0, -.06, 1.12, 1.18, 1.60), (11.4, -.05, 1.26, 1.28, 1.92), (10.4, -.04, 1.34, 1.34, 1.86), (9.0, -.02, 1.38, 1.44, 1.80), (7.2, -.02, 1.52, 1.66, 1.90), (5.2, -.10, 1.72, 2.00, 2.08), (3.4, -.22, 1.90, 2.38, 2.24), (1.9, -.34, 2.00, 2.66, 2.32)]):
        u = np.clip((11.4 - z) / 9.5, 0, 1); P = ring((x, 0, z), f, b, w, w, 2.1, a); P[:, :2] *= (1 + .10 * u * np.cos(q * 6 + .8))[:, None]; P[:, 2] += (torn * rag * u ** 6); R.append(P)
    R.append(R[-1] * V(.86, .86, 1) + V(-.03, 0, .5))
    def paint(c):
        i = np.interp(c.u, c.p.ku, np.arange(len(c.p.ku))); t = c.v * 2 * np.pi; down = step(.35, .9, c.u); y = np.abs(c.y); before = step(.2, .5, c.x); c.lay(c.all, colour, .95); c.open = .35
        c.H += .13 * down * np.sin(t * 6 + .8 + .4 * np.sin(c.s * .9)); drape(c, .07, .7, (1, 1, .35), 8); c.col = c.col * (1 - .20 * down * step(.2, 1, -np.sin(t * 6 + .8 + .4 * np.sin(c.s * .9))))[..., None]
        c.col = mix(c.col, colour * V(.62, .74, .92), .75 * step(.45, 1, c.u)); e = np.hypot((y - .40) / .23, (c.z - 13.42 + .25 * (y - .4)) / .33); hole = (1 - step(.85, 1.05, e)) * before
        if mouth: hole = np.maximum(hole, (1 - step(.85, 1.05, np.hypot(c.y / .24, (c.z - 12.55) / .36))) * before)
        c.lay(hole, eyes, .9, -.10)
        if glow is not None: shine(c, (1 - step(.25, .55, e)) * before, glow, .8)
        c.col = c.col * (1 - .6 * step(13.1, 13.6, i))[..., None]
    return m.add(name, np.array(R), W_SHEET, paint, fine=1.)
def loose_arms(m, colour, name='arm', until=6.9):
    """Arms under the cloth that end in a flap in the place of a hand."""
    rows = [(1.2, .66, 0), (2.2, .78, .18), (3.4, .74, .38), (4.6, .76, .55), (5.6, .80, .62), (6.4, .70, .5), (until, .34, .25), (until + .05, 0, .1)]; t = np.radians(round_(10)); cs, sn = np.cos(t), np.sin(t)
    N = [np.stack([r * .80 * sn, np.full(10, y), 11.42 + np.where(cs > 0, .8, 1) * r * cs - low * np.clip(-cs, 0, 1) * 1.6], 1) for y, r, low in rows]
    def paint(c): c.lay(c.all, colour, .95); c.open = .35; drape(c, .07, .9, (1, .5, 1), 2); c.col = mix(c.col, colour * V(.70, .80, .95), .6 * step(.4, -.8, c.LN[..., 2]))
    return m.add(name, np.array(N), W_ARM, paint, both=True, fine=.9)
def crown(m, colour=rgb(232, 190, 70), stones=rgb(200, 30, 40), name='crown', at=(-.09, 0, 14.05), wide=1.06):
    a = np.array(round_(20)); q = np.radians(a); up = np.array([.0, .62, 1.0, .62] * 5)
    N = [np.stack([at[0] + r * np.cos(q), at[1] + r * np.sin(q), at[2] + z + up * k], 1) for z, r, k in [(.0, wide * .86, 0), (-.02, wide, 0), (.42, wide * 1.04, 0), (.48, wide * 1.10, .62), (.48, wide * 1.00, .60), (.40, wide * .92, 0), (.05, wide * .88, 0)]]
    def paint(c): c.lay(c.all, colour, .35); light(c, .35); t = (c.v * 5 + .5) % 1 - .5; c.lay((1 - step(.5, .7, np.hypot(t * 4.5, (c.z - at[2] - .24) / .22))) * (c.u < .45), stones, .2, .04)
    return m.add(name, np.array(N), HEAD, paint, flat=2, fine=.9)
