# The Patriot battery of America's superweapon general, whose rockets switch off engines: the same four tubes on a plate with a low slotted wall, and at both sides of them a coil of copper. In snow its launcher is painted white, and so it has files of its own there: one knows it by that from afar.
from buildings.patriot import *

REPLACES = {f'{w}{s}': [f'abpatriotsw_{k}{n}'.rstrip('_')] for w, n in (('', ''), ('snow-', 's')) for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
WHITE = rgb(204, 214, 232), rgb(222, 230, 244), rgb(56, 74, 52)          # cold white over dark green, which shows in streaks between the ribs and at the ends
COPPER, BLUE, LIFT = rgb(196, 124, 74), rgb(120, 190, 255), 1.72

def coils(b, M, sides=(1, -1), copper=COPPER):
    """A core with windings at each side of the upper tubes, thicker behind; its ends shine by night"""
    b.on('TURRETEL', True, M @ put((0, 0, LIFT)))
    def core(c): metal(LID)(c); c.lay(step(-3.5, -3.6, c.a), DARK); c.glow = c.glow + BLUE * (band(-3.3, -2.9, c.a) + band(3.1, 3.4, c.a))[:, None]
    r = lambda x: .98 - .05 * (x + 4); b.share(lathe([(-4.05, 0), (-4.05, .7), (-3.9, .98), (3.3, .62), (3.6, .4), (3.6, 0)], 14, .08), core, [put((0, s * 3.42, 14.55)) for s in sides])
    for x in (-2.4, -1.5, -.6, .3, 1.2, 2.1): b.share(lathe([(-.34, r(x) - .05), (-.22, r(x) + .12), (.22, r(x) + .1), (.34, r(x) - .07)], 12, 0), metal(copper), [put((x, s * 3.42, 14.55)) for s in sides], fine=.7)

def make(state='whole'):
    snow, state = state.startswith('snow-'), state.removeprefix('snow-'); b = Building(concrete(BLOCK), state); M = build(b, HURT[state], LIFT, *([WHITE] if snow else [])); b.on('body'); plate(b, EDGES[state]); coils(b, M, (1,) if state == 'ruin' else (1, -1), mix(COPPER, WHITE[0], .86) if snow else COPPER); burn(b, HURT[state], LIFT); b.on('body'); return b
