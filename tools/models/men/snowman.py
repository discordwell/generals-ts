# A snowman of our own (packs/hill): three balls, a carrot, coal, a hat that somebody has lost, a scarf in the army's colour, twigs for arms, and in the right one the next snowball.
from magic_parts import *

REPLACES, CARRIES = '', 'thrower'
PLAIN = True          # as the pictures of his pack show him
CHOICES = {'a': ('head', 'a top hat', 'a bucket', 'a paper crown')}
SNOW, COAL, TWIG = rgb(232, 238, 246), rgb(26, 26, 30), rgb(92, 64, 42)

def snow(c, seed=4): c.lay(c.all, SNOW, .9); c.H += .16 * (cloud(c.P, .8, seed, 3) - .5); c.open = .4; c.col = mix(c.col, SNOW * V(.66, .78, .96), .55 * step(.1, -.9, c.N[..., 2]))
def dots(c, places, r, colour, rise=.06):
    """Something round pressed into the snow at each of these places (y, z), before him."""
    for y, z in places: c.lay((1 - step(r * .8, r * 1.1, np.hypot(c.y - y, c.z - z))) * (c.x > 0), colour, .6, rise)
def ball(z, r, squash=1., x=0.):
    """(height, radius) from below to above, on a round of sixteen."""
    a = round_(16); t = np.radians(np.linspace(-90, 90, 9)); return np.array([ring((x, 0, z + r * squash * np.sin(k)), *[max(r * np.cos(k), 0)] * 4, 2, a) for k in t])

def make():
    m = Man(); below = ball(3.0, 3.1, .97)
    m.add('foot', below, chain(('foot_l',), ('hips', lambda P: np.full(len(P), 1.), 0, .5)), lambda c: (snow(c, 4), dots(c, [(0, 4.6), (0, 3.2)], .30, COAL)), fine=.75)
    m.add('body', ball(7.9, 2.35), chain(('hips',), ('spine', Z, 6.0, 7.2), ('chest', Z, 7.8, 9.2)), lambda c: (snow(c, 7), dots(c, [(0, 8.9), (0, 7.7), (0, 6.6)], .27, COAL)), fine=.85)
    def face(c): snow(c, 9); dots(c, [(.58, 12.85), (-.58, 12.85)], .25, COAL); dots(c, [(y, 11.55 + .42 * abs(y) ** 1.6) for y in (-.72, -.38, 0, .38, .72)], .13, COAL)
    m.add('ball', ball(12.3, 1.62), HEAD, face, fine=1.25)
    def carrot(c): c.lay(c.all, rgb(240, 124, 30), .7); c.col = c.col * (1 - .25 * step(.6, 1, np.sin(c.s * 11 + np.sin(c.v * 6.28) * .6)))[..., None]; c.open = .4
    m.add('carrot', turned([(1.35, .30), (1.9, .25), (2.7, .14), (3.25, .03), (3.27, 0)], 7, (0, 0, 12.3)), HEAD, carrot, fine=.9)
    wool = lambda c: (c.lay(c.all, ARMY, .95, team=True), [seam(c, np.sin(c.s * 8 + k) * .2, .06, .03, .12) for k in (0,)], drape(c, .05, 1.1))
    m.add('scarf', np.array([ring((.02, 0, z), r, r, r, r, 2, round_(14)) for z, r in [(10.35, 1.35), (10.35, 1.72), (10.75, 1.86), (11.15, 1.74), (11.2, 1.4)]]), chain(('chest',), ('neck', Z, 10.6, 11.4)), wool, fine=1.)
    m.add('scarfend', np.array([[(1.62 + .55 * np.sin(u * 2.2), 1.0 + w * .46 + .25 * u, 10.8 - 3.1 * u) for w in (-1, -.35, .35, 1)] for u in np.linspace(0, 1, 6)]), chain(('chest',), ('spine', Z, 9.2, 7.8)), wool, loop=False, fine=1., inside=(0, .5, 9))
    bark = lambda c: (c.lay(c.all, TWIG, .9), light(c, .2))
    m.add('twig', pipe([(0, 1.5, 9.2), (0, 2.4, 10.9), (-.06, 3.9, 11.35), (.06, 5.2, 11.45), (0, 6.4, 11.45)], [.20, .18, .16, .14, .12], 5), W_ARM, bark, both=True, fine=.7)
    for i, (x, y, z) in enumerate([(.55, 7.3, 11.35), (.05, 7.6, 11.2), (-.45, 7.3, 11.3)]): m.add(f'finger{i}', pipe([(0, 6.25, 11.45), (x * .55, 6.85, 11.45), (x, y, z)], [.11, .09, .05], 4), chain(('hand_l',), ('fist_l', Y, 6.8, 7.1)), bark, both=True, fine=.5)
    m.add('snowball', turned([(-.62, 0), (-.5, .42), (0, .66), (.5, .42), (.62, 0)], 8, (.1, 0, .1)), solid('weapon'), lambda c: (c.lay(c.all, SNOW * 1.04, .9), setattr(c, 'open', .5)), space='weapon', fine=.9)
    a = round_(14); cloth = lambda colour, ribbon: lambda c: (c.lay(c.all, colour, .8), c.lay(band(14.05, 14.55, c.z, .03) * step(.2, .3, c.u), ribbon, .7, .03))
    m.only = 'a:1'; m.add('tophat', np.array([ring((-.06, 0, z), r, r, r, r, 2, a) for z, r in [(13.55, 1.0), (13.5, 2.05), (13.66, 2.08), (13.72, 1.22), (14.6, 1.16), (15.85, 1.30), (15.9, 1.1), (15.9, 0)]]), HEAD, cloth(rgb(34, 34, 40), rgb(178, 40, 40)), fine=.9)
    def zinc(c): c.lay(c.all, rgb(150, 160, 168), .4); light(c, .35); [seam(c, c.z - z, .05, .04, .25) for z in (13.95, 15.1)]
    m.only = 'a:2'; m.add('bucket', np.array([ring((-.10, .05, z), r, r, r, r, 2, a, None, ((1, 0, .10), (0, 1, 0))) for z, r in [(13.45, 1.48), (13.45, 1.64), (13.65, 1.60), (15.4, 1.12), (15.45, 1.0), (15.45, 0)]]), HEAD, zinc, fine=.9)
    m.only = 'a:3'; crown(m, rgb(236, 196, 70), rgb(40, 120, 220), at=(-.05, 0, 13.35), wide=1.32); m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('ready', .4, 30), ('strike', .1, -40), ('strike', .4, 60), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('cheer', .8, 30), ('blown_up', .1, 30)]]
