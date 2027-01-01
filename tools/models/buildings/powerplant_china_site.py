# The building site of China's power plant, in three files: `site`, the fence and what lies ready (the game's _a4), which rises out of the ground; `scaffold` (_a6), seven open blocks of bamboo that rise one after the other where the house will stand; `crane` (_a5). make.py powerplant_china_site OUT.glb --state site
# Each part hangs on the game's part of that name and moves with it. In some of the game's models the parts lie elsewhere before they move, so each file is made twice: `site_low`, `crane_low`, `scaffold_up` (MOVED). The plate below the scaffold stays the game's, so these files do not leave out all that is solid (`without`).
from buildings.china_site import *

REPLACES = {'site': ['nbpwrplant_a4'], 'site_low': ['nbpwrplant_a4n', 'nbpwrplant_a4s', 'nbpwrplant_a4sn'], 'scaffold': ['nbpwrplant_a6', 'nbpwrplant_a6n', 'nbpwrplant_a6sn'], 'scaffold_up': ['nbpwrplant_a6s'], 'crane': ['nbpwrplant_a5'], 'crane_low': ['nbpwrplant_a5n', 'nbpwrplant_a5s', 'nbpwrplant_a5sn']}
# The game's snow on its scaffold: the drawing lays its own on ours.
SNOW = ['SCAFF01', 'SCAFF02', 'SCAFF05', 'SCAFF07', 'SCAFF08', 'SCAFF09', 'SCAFF10']

def site(b):
    b.on('LINE03'); fence(b, [(7, 42), (-34.5, 42), (-34.5, -54.6), (52.2, -54.6), (52.2, 2)][::-1]); b.on('POSTERS'); [poster(b, *q) for q in (((-35.1, -6, 8.6), (-1, 0), 22), ((-12, -55.2, 8.6), (0, -1), 26), ((52.8, -41.4, 8.6), (1, 0), 22.6), ((52.8, -14.6, 8.6), (1, 0), 25, 8.2))]
    b.on('BOX02'); container(b, (-24, 14), (-52, -41)); b.on('PMCONSUP02'); pipes(b, (-19.7, 34, 0), 18.4, turn=-1.5); b.on('PMCONSUP08'); pipes(b, (7.5, 34, 0), 18.4, turn=1)
    b.on('CARGOBOXES01'); crates(b, [(21.3, 33.6, 0, -25, 1.15), (26.2, 32.6, 0, 30, .9), (25.9, 36.2, 0, -12, .9), (26, 34.5, 2.7, 15, .85), (27.2, 27.8, 0, -18, 1)]); b.on('CARGOBOXES'); crates(b, [(-29.4, -32.4, 0, -20, .9), (-28.8, -36.8, 0, 30, .95), (-28.2, -40.6, 0, 10, .9), (-28.6, -38.8, 2.8, -15, .85), (-23.4, -38.2, 0, -28, 1.15)])
    b.on('PMCONSUP07'); canes(b, (39, 30.8, 0), 19, 10.5, 5); b.on('PMCONSUP21'); girders(b, [((29.4, 17.8, 1.2), (48.2, 19.6, 1.2)), ((29.4, 15, 1.2), (48.6, 14.2, 1.2)), ((29.8, 13.6, 3.6), (48.2, 18.6, 3.6))]); b.on('PMCONSUP10'); beams(b, [((31, 4.6, 1.2), (47.6, -4.6, 1.2)), ((33.6, 8.6, 1.2), (48.8, -1.9, 1.2)), ((32.4, 7, 3.5), (47.8, -3.2, 3.5))], (2.3, 2.3), planks(rgb(128, 100, 74), 1.1))
    for part, M, n in (('PMCONSUP03', put((-27.5, -21.6, 0), turned(('z', 88))), 12), ('PMCONSUP06', put((9.6, -38.2, 0)), 12)): b.on(part, lean=M); [b.pipe([(-n / 2, y, z), (n / 2, y, z)], 1., steel(rgb(182, 122, 84), .4), 9, flanges=False) for y, z in ((-1.05, 1), (1.05, 1), (0, 2.75))]
    b.on('BOX09'); deck(b, (32.8, 49), (-50, -30.4), 4.2); b.on('BOX70'); generator(b, (38, 44.8), (-36, -30.2), (4.3, 12))

def frames(b):
    for k, (part, x, y, z) in enumerate((('OBJECT01', (-26, 27), (-35, 27), (-9, -.3)), ('OBJECT02', (-26, 1), (-35, -8), (-23, -4)), ('OBJECT07', (-24, 3), (-35, -8), (-14, -5)), ('BOX05', (-25, 2), (-23, -9), (-7, -2)), ('OBJECT08', (-26, 1), (0, 27), (-25, -4)), ('OBJECT09', (-26, 1), (-8, 27), (-15, -5)), ('OBJECT10', (-26, 1), (5, 27), (-15, -4)))): b.on(part); scaffold(b, x, y, z, k)

def crane(b):
    b.on('CYLINDER01'); b.stack([(41.6 + 6.3 * math.cos(a), -42.6 + 6.3 * math.sin(a)) for a in np.radians(np.arange(8) * 45 + 22)], [(4, 0), (6.6, .5)], heavy(CONCRETE_ * .84)); b.on('BOX07'); lattice_mast(b, 42.4, -43.8, (0, 20), 5.6, .55, 5); b.on('BOX03'); lattice_mast(b, 42.4, -43.2, (-24, 49), 3.9)
    b.on('BOX64'); lattice_mast(b, 42.4, -44, (-70, 3), 3.6, .34); b.on('BOX65'); cable(b, 43.4, -44.5, (-43, 2)); b.on('BOX13'); cable(b, 43.4, -44.5, (-70, -44)); b.on('BOX66'); cable(b, 39.6, -40.6, (-23, 2)); b.on('BOX14'); b.round([(-26, 0), (-25.6, .7), (-24.4, .8), (-23.4, .3), (-23.4, 0)], put((39.6, -40.6, 0), UP), rgb(226, 178, 44), 8, w=.05)
    b.on('BOX08', lean=np.linalg.inv(LAID['BOX08'])); weight(b, put((56.6, -57.2, 54.4), turned(('z', -45))), (8.4, 14.1, 5.2))

# The crane's arm grows upright out of the ground, and then the game lays it down with all that hangs on it, towards the site: so those parts are painted lying, and the weight is made there
laid = lambda foot, to, degrees: put(to, about((-1, -1, 0), degrees)) @ put(-V(*foot))
LAID = {'BOX64': laid((41.6, -42.7, -44.4), (41.6, -42.7, 57.4), 90), 'BOX08': laid((37.7, -38.6, -65.4), (56.6, -57.3, 51.9), 90), 'BOX65': laid((43.4, -44.5, 2), (8.5, -10.1, 60), 105.5), 'BOX13': laid((43.3, -44.4, -69.9), (59.7, -60.6, 59.8), 61.5), 'BOX66': put((-31.6, 31.1, 53)), 'BOX14': put((-31.8, 30.3, 53)), 'BOX03': put((0, 0, 23.6))}
# Where the parts stand while they are painted, from where they lie in the game before they move
APART = {'scaffold': {p: put((x, y, 26)) for p, x, y in (('OBJECT01', 0, 80), ('OBJECT02', 80, 0), ('OBJECT07', 80, 50), ('BOX05', 80, 90), ('OBJECT08', -60, 0), ('OBJECT09', -60, 50), ('OBJECT10', -60, 90))}, 'crane': LAID}
# How much elsewhere the parts lie before they move, in the second form of each file
MOVED = {'site_low': {p: (0, 0, -21) for p in ('LINE03', 'POSTERS', 'BOX02', 'PMCONSUP02', 'PMCONSUP08', 'CARGOBOXES01', 'CARGOBOXES', 'PMCONSUP07', 'PMCONSUP21', 'PMCONSUP10', 'PMCONSUP03', 'PMCONSUP06', 'BOX09', 'BOX70')},
         'crane_low': {'CYLINDER01': (0, 0, -24.8), 'BOX07': (0, 0, -40.7), 'BOX03': (0, 0, -80.5), **{p: (0, 0, -109.3) for p in ('BOX64', 'BOX65', 'BOX13', 'BOX08', 'BOX66', 'BOX14')}},
         'scaffold_up': {'OBJECT01': (0, 0, 8.8), 'OBJECT02': (0, -.4, 31.6), 'OBJECT07': (24.8, -.3, 22.5), 'BOX05': (25.8, 14.5, 15.7), 'OBJECT08': (0, 0, 44.1), 'OBJECT09': (0, 0, 23.7), 'OBJECT10': (26.6, .2, 23.6)}}
def make(state='site'):
    kind = state.split('_')[0]; b = Building(heavy(), state, hidden=SNOW if kind == 'scaffold' else [], pages=2 if kind == 'scaffold' else 1); b.without.remove('solid'); b.hurt = False; b.closed = ('BOX08',); b.look |= dict(bright=1.08, side=.92); dict(site=site, scaffold=frames, crane=crane)[kind](b)
    moved = MOVED.get(state, {}); ways = {p.part: APART.get(kind, {}).get(p.part, np.eye(4)) @ put(-V(*moved.get(p.part, (0, 0, 0)))) for p in b.pieces}
    for p in b.pieces: p.places = [put(moved.get(p.part, (0, 0, 0))) @ M for M in p.places]
    apart(b, ways); return b
