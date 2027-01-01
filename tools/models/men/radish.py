# A radish (packs/towers): small, red, in a hurry, and there are always more of them.
from vegetables_parts import *

REPLACES, CARRIES = '', 'bare'
PLAIN = True          # as the pictures of his pack show him
CHOICES = {'a': ('leaf', 'many leaves', 'few leaves')}
RED, WHITE, GREEN = rgb(208, 34, 66), rgb(246, 232, 230), rgb(74, 150, 44)

def make(RED=RED, WHITE=WHITE, GREEN=GREEN, limb=rgb(238, 160, 170)):
    m = Man()
    def skin(c): c.lay(c.all, RED, .45); c.col = c.col * (.88 + .22 * cloud(c.P, .9, 3, 2))[..., None]; c.lay(step(7.2, 5.9, c.z + .4 * np.sin(c.v * 31) * .5), WHITE, .6); light(c, .22); face(c, 10.6, .78, .50); c.open = .3
    body_of(m, [(4.3, 0), (4.5, .14), (5.2, .30), (6.0, .95), (7.0, 1.95), (8.2, 2.62), (9.5, 2.82), (10.8, 2.60), (11.9, 1.95), (12.6, 1.05), (12.8, .5), (12.8, 0)], skin); limbs(m, limb, at=8.6); banner(m, 8.1, 2.66)
    m.only = 'a:1'; leaves(m, (0, 0, 12.6), 6, 4.2, .8, GREEN, name='leaf'); m.only = 'a:2'; leaves(m, (0, 0, 12.6), 3, 5.0, 1.0, GREEN * 1.1, lean=.35, name='blade'); m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('cheer', .8, 30), ('run', .5, 200), ('limp', .1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('blown_up', .1, 30), ('give_up', 2, 0)]]
