# China's uniform: what all its soldiers wear alike. A green tunic with breast pockets and a stand-up collar, bands in the army's colour, cloth wound round the lower legs.
from body import *

GREEN = (rgb(110, 138, 60), rgb(134, 158, 78), rgb(90, 116, 50))
COLOURS = dict(cloth=GREEN, canvas=rgb(96, 74, 50), vest=rgb(150, 132, 92), web=rgb(108, 86, 58), leather=rgb(54, 60, 62), lace=rgb(92, 98, 94), sole=rgb(34, 34, 34), skin=rgb(218, 168, 124), hair=rgb(58, 52, 50), wood=rgb(108, 66, 38))
FACES = dict(beard=.1, jaw=.92, mood=-.2), dict(beard=.15, jaw=1.14, mood=.1), dict(beard=.5, jaw=1.0, mood=-.4)

def tunic(m, to=6.75, hem=None, cloth=GREEN):
    def front(c):          # buttons, breast pockets
        on = (c.x > 0) * (c.u > c.row(7)); [c.lay(on * (1 - step(.05, .08, np.hypot(c.y, c.z - z))), rgb(190, 170, 110), .6, .03) for z in (9.5, 10.1, 10.7, 11.3)]
        d = np.maximum(np.abs(np.abs(c.y) - .62) - .32, np.abs(c.z - 10.95) - .30); c.lay(on * (1 - step(-.02, .02, d)), cloth[0] * .94, rise=.03)
    m.trunk(vest=False, over=front); m.skirt(to=to, flare=1.08, hem=hem); trunk = m.part('trunk'); old = trunk.paint
    def collar(c): old(c); c.lay(c.rows(15, 18, .004) * (c.x > .1) * band(.10, .48, np.abs(c.y), .03), ARMY, .9, .02, team=True)
    trunk.paint = collar
def armband(m, a=2.35, b=3.15, colour=None):
    """A broad band round each upper arm; without a colour it has the army's."""
    sleeve = m.part('sleeve'); old = sleeve.paint
    def paint(c): old(c); on = band(a, b, c.y, .02); c.H *= 1 - .6 * on; c.lay(on, ARMY if colour is None else colour, .9, .02, team=colour is None)
    sleeve.paint = paint
def puttees(m, colour=rgb(92, 120, 140), top=3.45):
    old = m.leg.paint; army = isinstance(colour, str)          # 'army': in the army's colour
    def paint(c): old(c); on = 1 - step(top, top + .05, c.z); c.H *= 1 - on; c.lay(on, ARMY if army else colour, team=army); d = (c.z + c.v * .30) % .30; c.H += on * .03 * step(.0, .05, d); c.col = c.col * (1 - on * .16 * np.exp(-(d / .03) ** 2))[..., None]
    m.leg.paint = paint
def wraps(m, low=1.2, shoe=False):
    """The army's cloth goes on over his boots, down to `low`, with `shoe` to the sole: in the dark spot in which each man stands his feet are lost without it."""
    for name in ('shaft', 'foot')[:1 + shoe]:
        p = m.part(name)
        def paint(c, old=p.paint, edge=.34 if name == 'foot' else low): old(c); c.lay(step(edge, edge + .06, c.z), ARMY, .9, team=True)
        p.paint = paint
def straps(m, y=.75):
    for name, s, back_ in (('strap', 1, [(-.5, 9.4), (.1, 10.3), (.6, 11.2), (.8, 11.8)]), ('strap2', -1, None)): m.over_chest(name, [(s * y, 10.25), (s * (y + .1), 10.9), (s * (y + .1), 11.6), (s * (y + .05), 11.95)], .26, plain(m.look['vest'] * .9), back_=back_)
def faces(m, **k):
    for i, f in enumerate(FACES): m.only = f'a:{i + 1}'; m.head(f'head{i + 1}', skull=True, **{**f, **k})
    m.only = None
