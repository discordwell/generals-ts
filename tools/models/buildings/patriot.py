# America's Patriot battery: four square tubes in two frames of the army's colour, raised on a round table that turns, on a small block of concrete. Every American builds it by the dozen.
from buildings.patriot_parts import *

REPLACES = {s: [f'abpatriot_{k}{n}'.rstrip('_') for n in ('', 's')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}

# What it has suffered. Where it has burnt is said as it stands, tubes raised; holes in the tubes as they lie at rest
HURT = {'whole': dict(), 'damaged': dict(bites=[(6.7, -5.9, 5.6, 2.9)], holes=[(1.2, -2.6, 15.2, 1.7)], look=dict(bright=.86), soot=[(6, -5.5, 5, 6), (-1, -3.5, 16.5, 5), (-2.5, -8, 2, 4), (-4, 4, 7, 4)]),
        'ruin': dict(bites=[(7.15, 3.1, 3.1, 1.9, 1), (6.9, -6.2, 6.9, 1.5), (-6.6, 6, 5.6, 3.)], sunk=3.3, tilt=(('x', 5), ('y', 4)), holes=[(6.6, -2.2, 15.2, 3.9), (-1.6, 2.7, 15.4, 2.), (2, -2.8, 11.2, 1.5)], bent=[(1, 3)], crushed=(0, 1, 2), roll=5, much=.5, look=dict(bright=.94), soot=[(6.5, -6.5, 1, 2.6), (-3.2, -8, 3, 4.6), (-1, -2, 17, 4.5), (-6, 6, 5, 4), (1, 8, 2.5, 3.2), (3.5, -1, 21, 4), (7.5, 3.4, 4.5, 2.4)])}

EDGES = {'whole': (), 'damaged': [(10, -12.1, 4.5, 1.6)], 'ruin': [(11.5, -11.5, 6.5, 1.2), (-11.3, 9, 4.5, 1.6)]}          # where the low wall of the generals' own ones is broken down
SCORCHED = {'whole': [], 'damaged': [(10, -11.5, 2, 6), (-9, 6, 1, 5)], 'ruin': [(11, -11, 2, 5), (-10, 8.5, 2, 4.5), (-5, -9.5, 2, 4), (12, 5, 2, 3.5)]}          # and the plate burnt

def build(b, hurt, z=0., tone=(TUBE, TUBE_TOP)):
    """Block, boxes, table and launcher, its tubes in these two tones. Gives the matrix with which the launcher is raised."""
    M = raised(b, ('TURRETEL', 'HOUSECOLOR02'), HINGE + (0, 0, z), 45, 7 + z); foot(b, hurt, z); lean = aslant(hurt, z); b.on('TURRET01', True, lean); turntable(b, z); M = lean @ M @ rolled(hurt, HINGE + (0, 0, z)); launcher(b, M, z, hurt.get('holes', ()), hurt.get('bent', ()), tone); return M
def foot(b, hurt, z=0.):
    """All that stands still: the block and its boxes, and where it has burnt"""
    b.soot = [(x, y, h + z, r) for x, y, h, r in hurt.get('soot', ())] + (SCORCHED[b.state] if z else []); b.look |= dict(bright=.92) | hurt.get('look', {}); block(b, z, hurt.get('bites', ()), hurt.get('sunk', 0), hurt.get('tilt', ())); boxes(b, z, hurt.get('crushed', ()))
def aslant(hurt, z=0.): return put((0, 0, 7.1 + z - .45 * ('tilt' in hurt)), turned(*hurt.get('tilt', ()))) @ put((0, 0, -7.1 - z))          # how the table leans, and with it all that it carries
def rolled(hurt, pivot): return put(pivot, turned(('x', hurt.get('roll', 0)))) @ put(-V(*pivot))
def burn(b, hurt):
    """A ruin has black patches on all its walls, its boxes, its plate and what turns on it"""
    if hurt.get('much'): [charred(b, [p for p in b.pieces if (p.part == 'body') == still and not p.part.startswith('HOUSECOLOR')], hurt['much'] - .08 * (not still)) for still in (True, False)]

def make(state='whole'): b = Building(concrete(BLOCK), state); build(b, HURT[state]); burn(b, HURT[state]); b.on('body'); return b
