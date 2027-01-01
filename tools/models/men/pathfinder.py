# The American pathfinder: a sniper in a suit of rags from his hood to his calves, and a very long rifle with a scope, cloth in the army's colour wound round it.
from usa_field_parts import *

REPLACES, CARRIES = 'aipfdr_skn', 'sniper'
CHOICES = {'a': ('head', 'patches of green and brown on his face', 'a cloth over mouth and nose')}

def make():
    m = Man(cloth=(rgb(92, 102, 60), rgb(108, 116, 70), rgb(76, 88, 52)), leather=rgb(66, 58, 38), lace=rgb(92, 84, 54), sole=rgb(44, 40, 34), iron=rgb(42, 45, 38), web=rgb(92, 88, 62)); L = m.look
    coarse(m, cols=6); m.boots(laced=False); m.neck(); m.hands(); army_gloves(m); holding(m, ((.18, 6.22, 11.33), (.28, 6.47, 11.36), (.44, 6.67, 11.36), (.64, 6.81, 11.38), (.84, 6.91, 11.43))); ghillie(m)
    def smears(c):          # large soft patches of green and brown, on one side otherwise than on the other; eyes and mouth stay free
        y, z = np.abs(c.y), c.z; on = step(-.15, .2, c.x) * (1 - .9 * np.exp(-((y - .30) / .17) ** 4 - ((z - 13.33) / .07) ** 2) - .7 * np.exp(-(y / .24) ** 4 - ((z - 12.81) / .06) ** 2))
        for seed, C in ((23, (96, 108, 66)), (37, (112, 92, 62))): c.col = mix(c.col, rgb(*C), .55 * on * step(.47, .60, cloud(c.P * V(1, 1, .9), 1.25, seed, 2)))
    m.only = 'a:1'; m.head('head1', beard=.3); over(m, 'head1', smears).fine *= 1.35          # the calm things get more of the picture, the rags less: so the file stays below 300 KB
    m.only = 'a:2'; m.head('head2', beard=.3); m.part('head2').like = 'head1'; veil(m, 'veil2', rgb(118, 116, 72))
    m.only = None; sniper(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('look_about', 1, 200), ('shift_weight', 3.3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
