# What lies under the scaffold of America's particle cannon from the first day: its plate with the black shaft in it. The game has it as a solid part in the model of the scaffold (_a6), a little above that of the house, which grows through it; the bars of the scaffold stay the game's own.
# --state whole for the two models in which it lies there from the beginning, low for the two in which it waits deep below the ground.
from buildings.particle_cannon import *

REPLACES = {'whole': ['absdilink_a6', 'absdilink_a6sn'], 'low': ['absdilink_a6n', 'absdilink_a6s']}
HIGH = {'whole': 1.35, 'low': -73.35}

def plate(b, up):
    """The plate and the shaft, `up` above where the finished house has them, on the part that the game calls ABSDILINK2"""
    def level(paint):
        def skin(c): at = c.P, c.z; c.P = c.P - (0, 0, up); c.z = c.P[:, 2]; paint(c); c.P, c.z = at      # the shade is reckoned from where it lies
        return skin
    b.on('ABSDILINK2', lean=put((0, 0, up))); b.round([(.1, 31.8), (1.9, 30.5), (1.9, 22.3), (.2, 21.8)], put((MID, 0, 0), UP), level(lambda c: skirt(c, False)), 36, fine=.8); b.floor(circle(23, 30), .5, level(shaft_floor))
    for plan, high in ((box(-56.7, -12.7, 2.8, 29.6), 1.3), (box(-38.6, -13.8, -26.2, -3.9), 1.3), (box(-21, 2, -15.5, 18.5), .95)): b.stack(plan, [(.1, 0), (high, 0)], level(yard), fine=.8)
    b.on('body')

def make(state='whole'):
    b = Building(yard, 'whole'); b.look |= dict(bright=.96); plate(b, HIGH[state])
    b.casts(box(23, 25, -1, 1), (HIGH[state] + .2, HIGH[state] + .4)); return b      # with no body at all for its shadow its own faces would throw one, and it lay in it
