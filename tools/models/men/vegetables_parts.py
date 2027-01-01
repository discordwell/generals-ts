# Vegetables who have had enough and march (packs/towers): a body turned on a lathe, a face, leaves, and arms and legs like twigs, on the skeleton of our men.
from magic_parts import *

def W_VEGETABLE(P):
    """All of one piece: it bends as little as a vegetable does, and its upper end nods with his head."""
    return chain(('hips',), ('spine', Z, 5.5, 7.5), ('chest', Z, 7.5, 9.5), ('head', Z, 10.5, 13.0))(P)
def body_of(m, profile, paint, name='body', cols=18, ribs=0):
    """profile: (height, radius) from below to above. ribs: so many, as a pumpkin has."""
    a = np.array(round_(cols)); q = np.radians(a); k = 1 + (.07 * np.cos(q * ribs) if ribs else 0)
    return m.add(name, np.array([np.stack([r * np.cos(q) * k, r * np.sin(q) * k, np.full(cols, z)], 1) for z, r in profile]), W_VEGETABLE, paint, fine=1.1)
def face(c, z, apart, size, white=rgb(244, 240, 226), angry=.5, mouth=1.):
    """Two large eyes below angry brows, and a mouth with teeth that stands open."""
    y = np.abs(c.y); before = c.x > 0; e = np.hypot((y - apart) / size, (c.z - z) / (size * 1.15)); lid = c.z - (z + size * .55 - angry * (apart - y))
    c.lay((1 - step(.92, 1.05, e)) * before * (1 - step(-.03, .03, lid)), white, .4, .03); c.lay((1 - step(.34, .44, np.hypot((y - apart * .86) / size, (c.z - z + size * .1) / size))) * before * (1 - step(-.03, .03, lid)), rgb(20, 18, 18), .3)
    c.lay(band(-.02, size * .34, lid, .03) * (1 - step(.95, 1.2, np.abs(y - apart) / size)) * before, rgb(34, 24, 22), .8, .06)
    u, d = c.y / (apart * 1.5 * mouth), (c.z - (z - size * 2.3)) / (size * .62 * mouth); hole = (1 - step(.9, 1.05, np.hypot(u, d))) * before; c.lay(hole, rgb(66, 14, 18), .7, -.05); c.lay(hole * step(.25, .35, d + .25 * np.abs(np.sin(c.y / size * 4.5))), white, .5, .04)
def limbs(m, colour, thick=.26, shoe=rgb(70, 44, 30), glove=rgb(236, 232, 220), at=8.3):
    """Arms from the sides of the body, with gloves, and legs in boots."""
    stick = lambda c: (c.lay(c.all, colour, .8), light(c, .15), [seam(c, np.sin(c.s * 5) * .15, .05, .03, .12)])
    m.add('arm', pipe([(0, 1.0, at), (0, 2.0, 10.4), (0, 3.0, 11.3), (0, 4.4, 11.45), (0, 5.9, 11.45)], [thick * 1.2, thick, thick, thick * .95, thick * .9], 6), W_ARM, stick, both=True, fine=.6)
    a = round_(9); t = np.radians(a); m.add('glove', np.array([np.stack([r * .9 * np.sin(t), np.full(9, y), 11.42 + r * np.cos(t)], 1) for y, r in [(5.6, .2), (5.6, .46), (5.85, .46), (5.95, .34), (6.3, .52), (6.9, .62), (7.4, .50), (7.7, .22), (7.72, 0)]]), chain(('forearm_l',), ('hand_l', Y, 5.7, 6.2), ('fist_l', Y, 6.8, 7.2)), plain(glove), both=True, fine=.7)
    m.add('leg', pipe([(0, .85, 7.0), (0, .85, 5.2), (0, .82, 3.6), (0, .8, 1.2)], [thick * 1.4, thick * 1.25, thick * 1.15, thick * 1.1], 6), W_LEG, stick, both=True, fine=.6)
    def boot(c): c.lay(c.all, shoe, .6); light(c, .25); c.lay(step(.24, .18, c.z), shoe * .5, .8)
    m.add('boot', np.array([ring((x, .8, z), f, b, w, w, 2.2, round_(10)) for z, x, f, b, w in [(.02, .2, 0, 0, 0), (0, .2, 1.25, .62, .56), (.22, .2, 1.3, .66, .60), (.55, .16, 1.15, .62, .56), (.9, 0, .66, .55, .48), (1.35, -.05, .50, .50, .46), (1.5, -.05, .56, .56, .52), (1.5, -.05, .3, .3, .3)]]), W_FOOT, boot, both=True, fine=.7)
def leaves(m, at, n, long, wide, colour, lean=.6, name='leaf', stalk=.12, droop=.5):
    """A bunch of leaves that stands on his head and nods."""
    g = np.random.default_rng(len(name) + n)
    for i in range(n):
        R = about('z', 360 * i / n + g.uniform(-14, 14)); tall = long * g.uniform(.8, 1.1); N = []
        for u in np.linspace(0, 1, 7): w = stalk + (wide - stalk) * np.sin(np.pi * min(1, max(0, u - .18) / .82)) ** .8 if u > .18 else stalk; x = lean * tall * (u + droop * u ** 3); z = tall * (u - droop * .7 * u ** 3); N.append([(x + .10 * abs(s), s * w, z + .16 * abs(s) * wide) for s in (-1, -.5, 0, .5, 1)] + [(x - .05, s * w * .96, z - .08) for s in (.5, 0, -.5)])
        def paint(c, k=i): v = np.abs(((c.v * 8) % 8) - 2) / 2; c.lay(c.all, colour * (.84 + .22 * (k % 2)), .8); c.col = c.col * (.85 + .3 * cloud(c.P, 1.2, k, 2))[..., None]; c.lay(1 - step(.0, .16, v), colour * 1.35 + .05, .7, .04); c.open = .4
        m.add(f'{name}{i}', np.array(N) @ R.T + V(*at), HEAD, paint, fine=.8)
def banner(m, z, r, colour=None, name='band'):
    """A cloth round him in the colour of whom he goes with."""
    a = round_(16); m.add(name, np.array([ring((0, 0, z + d), k, k, k, k, 2, a) for d, k in [(-.3, r * .96), (-.3, r * 1.05), (0, r * 1.07), (.3, r * 1.05), (.3, r * .96)]]), W_VEGETABLE, lambda c: (c.lay(c.all, ARMY, .95, team=True) if colour is None else c.lay(c.all, colour, .9), drape(c, .05, 1.4)), fine=.9)
