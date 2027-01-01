# A pumpkin (packs/towers): the great one, slow, hollow, with a light in him. His pack makes him larger than a tank.
from vegetables_parts import *

REPLACES, CARRIES = '', 'bare'
PLAIN = True          # as the pictures of his pack show him
CHOICES = {}
SKIN, GREEN, GLOW = rgb(232, 128, 22), rgb(98, 120, 44), rgb(255, 214, 92)

def make():
    m = Man()
    def skin(c):
        t = c.v * 2 * np.pi; c.lay(c.all, SKIN, .6); c.col = c.col * (.86 + .20 * cloud(c.P, .8, 3, 2))[..., None]; groove = np.exp(-((np.cos(t * 9) + 1) / .12)); c.col = c.col * (1 - .35 * groove)[..., None]; c.H -= .08 * groove; light(c, .22); c.open = .3
        y = np.abs(c.y); before = c.x > 0; u = c.z - 9.6; eye = (u > -.55) * (u < .95 - 1.1 * np.abs(y - 1.35)) * (y > .5) * (y < 2.3); grin = (np.abs(c.z - (7.4 + .16 * y * y)) < .62 - .10 * y - .34 * (np.sin(c.y * 4.4) > .1)) * (y < 2.7); nose = (np.abs(c.z - 8.75) < .30 - .8 * (y - .0)) * (y < .35); shine(c, (eye | grin | nose) * before * 1., GLOW, .8)
    body_of(m, [(4.2, 0), (4.0, 1.2), (4.4, 2.6), (5.4, 3.5), (7.0, 4.15), (8.6, 4.2), (10.2, 3.8), (11.4, 2.9), (11.9, 1.7), (11.7, .7), (11.6, 0)], skin, cols=36, ribs=9); limbs(m, GREEN, thick=.42, shoe=rgb(52, 40, 34), glove=rgb(150, 160, 70), at=8.4)
    m.add('stalk', pipe([(0, 0, 11.5), (.05, 0, 12.5), (.3, .1, 13.4), (.9, .2, 14.0)], [.85, .5, .42, .5], 7), HEAD, lambda c: (c.lay(c.all, GREEN, .8), light(c, .2), [seam(c, np.sin(c.v * 6.28 * 5) * .1, .05, .05, .2)]), fine=.8); leaves(m, (0, 0, 11.7), 3, 3.0, 1.1, rgb(70, 120, 40), lean=1.1, droop=.6); banner(m, 5.3, 3.6); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('cheer', .8, 30), ('run', .5, 200), ('limp', .1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('blown_up', .1, 30), ('give_up', 2, 0)]]
