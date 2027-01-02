# The Temple of Heaven: which program makes which of its houses. What they are made with is in landmarks_parts.py; the terrace under the round hall is terrace_temple.py.
from houses.landmarks_parts import *

HOUSES = dict(cbntmhvgt='heaven_houses', cbntmhvfh='heaven_houses', cbntmhvsh='heaven_houses', cbntmhvmn='heaven_hall')
TILE, PALE_ = rgb(60, 73, 93), rgb(88, 98, 108)                                                 # of its houses; those of the round hall are darker
TONES = rgb(186, 180, 170), TILE * .6, COAL * 2.6, rgb(132, 126, 118), RED * .42, COAL * 2., rgb(208, 202, 192), TILE * .35, rgb(96, 90, 86), COAL * 3., rgb(158, 150, 140)
WINTERS = {'cbntmhvfh': 'cbtmphvnfh', 'cbntmhvsh': 'cbtmhvsh'}            # the game calls these two otherwise in snow
HIDDEN = ['FENCE', 'FANCE', 'PLANE_RUBBLE_08', 'RPILE_MN']
KEEP = [f'HOUSECOLOR0{i}' for i in range(1, 5)] + ['MESH02', 'FLAGPOLE'] + [f'SNDBG{i:02}' for i in range(8, 12)]
def replaces(house, state):
    """In summer the day's and that which soldiers hold, in winter the same two. What has fallen has one look for all the year"""
    state, _, snow = state.partition('_'); k, s = LETTER[state], 's' if snow else ''; end = k + s; return [(WINTERS.get(house, house) if snow else house) + (end and '_' + end)] + ([f'{house}_g{end}'] if state in ('whole', 'damaged') else [])
# How a hit one has burnt: smoke on all of it, its roof burnt through in pale patches, its walls black, slabs gone from its railings
BURNT = {'whole': {}, 'damaged': dict(film=.42, near=.52, scars=dict(much=.36), grime=dict(much=.62), gone=.28), 'ruin': dict(film=.52, near=.66, scars=dict(much=.34), grime=dict(much=.98), gone=.45), 'rubble': dict(film=.22, near=.8, grime=dict(much=1.25), gone=.5)}
def burn(b, state): how = BURNT[state]; b.film, b.scars, b.grime = how.get('film', 0), how.get('scars'), how.get('grime'); b.fires = [(x, y, z, r * how.get('near', 1)) for x, y, z, r in b.fires]; return how.get('gone', 0.)
CHARRED = rgb(62, 50, 42)                                               # what was painted wood
ASHEN = rgb(52, 43, 39)                                                  # the broken side and the inner side of a burnt wall
def sooty(c):
    """The railing of a burnt one: white marble, black in places, so that one still sees from above that it is broken"""
    marble(MARBLE * 1.02)(c); c.col = c.col * (1 - .8 * step(.56, .66, cloud(c.P, .22, 5, 3)))[:, None]; c.lies -= .3
sooty.sooted = True
