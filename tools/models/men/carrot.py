# A carrot (packs/towers): long, thin, and the fastest in the garden.
from vegetables_parts import *

REPLACES, CARRIES = '', 'bare'
PLAIN = True          # as the pictures of his pack show him
CHOICES = {}
ORANGE, GREEN = rgb(240, 122, 24), rgb(96, 168, 50)

def make():
    m = Man()
    def skin(c): c.lay(c.all, ORANGE, .55); c.col = c.col * (.88 + .2 * cloud(c.P * V(1, 1, 2), .9, 3, 2))[..., None]; n = np.sin(c.z * 4.3 + 1.6 * np.sin(c.v * 6.28 * 2)); c.H -= .05 * np.exp(-((n - 1) / .03) ** 2); c.col = c.col * (1 - .22 * np.exp(-((n - 1) / .03) ** 2))[..., None]; light(c, .2); face(c, 12.2, .62, .40, angry=.7); c.open = .3
    body_of(m, [(3.4, 0), (3.5, .12), (4.4, .34), (6.0, .78), (8.0, 1.22), (10.0, 1.58), (11.8, 1.80), (13.2, 1.84), (14.2, 1.55), (14.8, .9), (14.9, .4), (14.9, 0)], skin); limbs(m, rgb(250, 176, 90), thick=.22, shoe=rgb(40, 74, 130), at=9.4); banner(m, 10.0, 1.6)
    leaves(m, (0, 0, 14.7), 7, 4.6, .42, GREEN, lean=.42, droop=.3); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('cheer', .8, 30), ('run', .5, 200), ('limp', .1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('blown_up', .1, 30), ('give_up', 2, 0)]]
