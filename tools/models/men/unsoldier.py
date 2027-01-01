# A soldier of the United Nations: a large blue helmet with a grey visor, grey-blue shirt with short sleeves, grey gloves, a dark vest with green borders, tall green boots, a long rifle. No emblem and no letters.
from partisans_parts import *

REPLACES, CARRIES = 'ciunsl_skn', 'sentry'
CHOICES = {'a': ('head', 'light skin', 'dark skin, a moustache')}
BLUE, GREEN, PALE = rgb(36, 152, 172), rgb(58, 172, 66), rgb(196, 204, 214)

def make():
    m = Man(cloth=(rgb(55, 66, 83), rgb(72, 84, 103), rgb(45, 54, 68)), leather=rgb(32, 134, 74), sole=rgb(22, 30, 26), skin=rgb(210, 156, 116), hair=rgb(72, 54, 40), gun=rgb(44, 56, 56), vest=rgb(38, 42, 44)); L = m.look; dark = L['cloth']; shirt = (rgb(104, 116, 132), rgb(124, 136, 152), rgb(88, 99, 115))
    def vest(c):          # closed before him, with a row of small brass studs; green along its edges and over the shoulders
        y, front = np.abs(c.y), c.x > 0; on = step(8.98, 9.02, c.z) * (c.u < c.row(9)); c.lay(c.all, camo(c, *shirt, seed=5)); c.lay(1 - on, camo(c, *dark, seed=7)); c.lay(on, L['vest'], .9, .05); g = np.minimum(np.abs(y - .74 - .08 * (c.z - 10)) - .17, 99); c.lay(on * (1 - step(-.02, .02, g)), GREEN, .8, .04); c.lay(band(8.98, 9.42, c.z, .02), GREEN, .8, .05)
        seam(c, np.where(front & (on > .5), c.y, 9), .035, .03, .3); [c.lay(front * (1 - step(.06, .09, np.hypot(c.y, c.z - q))), rgb(214, 184, 84), .5, .03) for q in (9.75, 10.2, 10.65, 11.1)]
    torso(m, vest); legs(m, .94, low=3.3, hem=(3.68, 3.96), seat_=True); over(m.leg, lambda c: c.lay(band(3.60, 3.98, along(c, 2), .015), PALE * .9, .9)); sash(m, PALE * .8, z=8.52, high=.40, name='belt', twist=False, thick=.13); low_boots(m, top=3.4, size=.90, toe=.3)
    def cuff(c): c.lay(c.all, camo(c, *shirt, seed=6)); c.lay(step(3.0, 3.04, along(c, 1)), PALE * .86, .9, .03)
    over(arms(m, until=3.5), cuff); m.forearms(3.3); lean_hands(m, PALE * .54, cuff=True); m.neck()
    for s, name in ((1, 'pocket'), (-1, 'pocket2')): m.pouch(name, (1.5, .80 * s, 9.72), .62, .70, .30, colour=L['vest'] * 1.1, flap=.4)
    bowl(m, BLUE)
    m.only = 'a:1'; one = m.head('head1', eyes=False, beard=.4) or m.parts[-1]
    m.only = 'a:2'; m.head('head2', eyes=False, beard=.9, jaw=1.05, skin=rgb(130, 88, 62)); two = m.parts[-1]; m.only = None; chinstrap(m, (one, two)); service_rifle(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('look_about', 2.4, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
