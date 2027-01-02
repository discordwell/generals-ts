# The tiled plates on which the slender towers stand (post_spires.py): eight-sided with a rim of stone, and for the square tower a court with a path of red earth to its door.
from houses.posts_parts import *

GREYRIM, GOLDRIM, BLUE_, GREENISH, LINE, EARTH_ = rgb(150, 150, 152), rgb(186, 152, 92), rgb(98, 124, 152), rgb(112, 142, 130), rgb(196, 182, 128), rgb(184, 122, 80)
# its outline, the rim, the tiles, their lines
PLATES = {'cbtower01_tr': (ring(8, 19.3), 3.1, GREYRIM, BLUE_, BLUE_ * .72), 'cbtower02_tr': (ring(8, 11.9), 1.9, GOLDRIM, BLUE_, BLUE_ * .72), 'cbtower05_tr': (ring(8, 14.9), 2.4, GOLDRIM, GREENISH, LINE), 'cbtower04_tr': (flatly(rect(-12.3, 11.1, -10.1, 18.6)), 1.5, BLUE_ * .8, BLUE_, LINE)}
def plate(house):
    def make(state):
        plan, wide, rim_, blue, line = PLATES[house]; b = Post(None, state, {k: [] if k == 'whole' else [(7, -5, 1.8, 5), (-6, 6, 1.8, 4.4)] for k in LETTER}, dict.fromkeys(LETTER, []), points=256, film=(0, .3, .4, .4), marks=(0, 0, 0, 0)); b.coat = tiles_ = mosaic(blue, line, 2.9 if house != 'cbtower01_tr' else 3.6)
        b.stack(plan, [(-3, 0), (1.45, 0)], stones(rim_, 1.6, 3.4, seed=4, rough=.14), fine=.8); q = np.c_[plan, 0 * plan[:, :1]]; inner = inset(q, V(0, 0, 1.), wide)[:, :2]; b.add([panel(put((0, 0, 1.52)), inner)], lambda c: (tiles_(c), c.lay(step(.5, .35, c.edge), DARK * 1.5), b.hurt and c.lay(.8 * step(.60, .66, cloud(c.P, .35, 9, 3)), EARTH_ * .45)))
        if house == 'cbtower04_tr': b.stack(rect(-2.7, 2.2, .7, 17.8), [(1, 0), (1.75, 0)], lambda c: (c.lay(c.all, EARTH_, .95), blotch(c, 1.1, .85, .3, 4)), w=.12)
        if b.hurt: b.litter((0, 0, 1.6), np.ptp(plan, axis=0) * .42, 22, (.8, 2.), (rim_ * .8, blue * .6, SOOT * 1.8), 4)
        b.casts(plan * .97, (-1, 1.3)); return b
    return make
KINDS = {k: plate(k) for k in PLATES}
replaces = lambda house, state: {'whole': [house], 'damaged': [house + 'd']}[state]
