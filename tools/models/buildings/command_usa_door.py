# The door of the hangar of America's command center, an arch of steel in six leaves that sinks into the ground when a bulldozer drives out.
# The game's bone lies at rest where the door is open, so it is made there, and the game lifts it.
from buildings.command_usa import *

EVENLY = False
REPLACES = {'whole': ['abbtcmdhq_a7'], 'damaged': ['abbtcmdhq_a7d'], 'ruin': ['abbtcmdhq_a7e']}
LOW, HIGH = 1.3, 21.3
SUNK = {'whole': -21.8, 'damaged': -22.9, 'ruin': -.4}                    # so deep it lies where the game's bone is at rest

def make(state='whole'):
    sunk = SUNK[state]
    hurt = state != 'whole'; b = Building(steel, state, pages=1); fires = {'whole': [], 'damaged': [(3, 24, sunk + 14, 7, 1.3), (3, 45, sunk + 3, 7, 2)], 'ruin': [(3, 27, sunk + 14, 10, 1.2), (3, 44, sunk + 5, 9, 1.6)]}[state]; b.look |= {'whole': {}, 'damaged': dict(bright=.95), 'ruin': dict(bright=1.)}[state]
    half = lambda z: 13.45 * math.sqrt(max(0, 1 - (max(0, z - 12) / 9.4) ** 2)); rows = np.r_[LOW, 4.9, 8.3, 11.7, 14.9, 17.7, 20., HIGH]
    def leaf(c): metal(rgb(128, 130, 126))(c); c.col = c.col * (.9 + .2 * ridges(c.z - sunk, 1.1))[:, None]; z = c.z - sunk; joints(c, (4.5, c.y, AXIS), dark=.16, wide=.18); low = step(3.2, 2.9, z); slash = step(.45, .55, np.abs(((c.y + c.z) / 3.2) % 1 - .5) * 2); c.lay(low * slash, YELLOW); c.lay(low * (1 - slash), DARK * 1.3)
    b.on('GARAGE DOOR', lean=put((0, 0, sunk)))
    for i, (z, u) in enumerate(zip(rows, rows[1:])):
        zs = np.linspace(z + .05, u - .05, 2 if z < 11 else 3); ring = [(AXIS + half(q), q) for q in zs] + [(AXIS - half(q), q) for q in zs[::-1]]; at = .25 * (i % 2) + (.3 * (hurt and i in (4, 5)))
        b.add(solid([[(x + at, y, q) for y, q in ring] for x in (2.4, 3.05)], .2), leaf)
    if hurt:
        for p in b.pieces: p.paint = scorched(p.paint, fires, .5, .3)
    b.on('body'); return b
