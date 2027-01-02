# While radar, aerials and dishes come up out of the roof of America's strategy center (strategy_usa_radar.py): all of it lies at rest deep below the house, the wings of the radar folded, and the game's bones lift and open it. Of the dishes the game shows one pair after the other.
from buildings.strategy_usa_radar import *
from buildings.strategy_parts import at_rest

REPLACES = {'whole': ['abstrategy_a2']}
LOW, LEFT_, RIGHT_ = V(-33.65, -17.81, -34.05), ((.68, .73, 0), (.73, -.68, .01)), ((.68, -.73, 0), (-.73, -.68, .01))
REST = {'BOX02': (LOW, (1, 0, 0), (0, .01, 1)), 'RADARPEICE04': (LOW, *RIGHT_), 'RADAR PEICE03': (LOW, *LEFT_), 'RADAR PEICE02': ((-33.27, -20.22, -34.03), *RIGHT_), 'RADAR PEICE01': ((-34.34, -20.54, -34.03), *LEFT_),
        'BIGC01': ((-28.33, 6.05, -67.51), (-1, 0, 0), (0, 0, -1)), 'BIGC02': ((-28.33, 6.05, 34.03), (-1, 0, 0), (0, 1, 0)), 'CYLINDER07': BONES['CYLINDER07'], 'SMALLO01': ((-36.14, 2.35, -65.22), (1, 0, 0), (0, -.01, -1)), 'SMALLO02': ((-36.24, 1.33, 36.27), (1, 0, 0), (0, -1, 0)), 'CYLINDER01': BONES['CYLINDER01']}
LIFT = {'ANTENNA ARRAY01': 50.03, 'RADAR BLOCK': 49.3, 'RADAR POLE': 63.79, 'BOXES': 101.54} | {f'ANTENNA0{i}': 101.55 for i in (1, 2, 3, 4)}

def make(state='whole'):
    b = Building(case, state, pages=1); b.look |= dict(dusty=0); dishes, rest = [], {part: put((0, 0, -q)) for part, q in LIFT.items()}; rest |= {part: frame(*REST[part]) @ inv(frame(*BONES[part])) for part in ('BOX02', 'RADARPEICE04', 'RADAR PEICE03', 'RADAR PEICE02', 'RADAR PEICE01')}
    for names, (last, shape), shut, half in zip((('BIGC01', 'BIGC02'), ('SMALLO01', 'SMALLO02')), DISHES, ((1.3, 6.5), (1.3, 3.7)), ((4.6, 6.5), (3.8, 3.9))):
        (x, y, z), *way = BONES[last]; dishes.append((last, shape, BONES[last], 0)); aside = lambda i, more=0: (x + 16 * (i + 1), y + 14 * (shape[0] > 5) + more, z)      # beside each other, or one would hide the other
        made = {names[0]: (aside(0), (1, 0, 0), (0, 0, -1)), names[1]: (aside(1), *way), names[0] + '|lid': (aside(0, 9), (1, 0, 0), (0, 0, 1))}; rest |= {part: frame(*REST[part.split('|')[0]]) @ inv(frame(*at)) for part, at in made.items()}          # first shut as an umbrella, upside down as they rise; then half open
        dishes += [(names[0], shut, made[names[0]], 6), (names[1], half, made[names[1]], 8), (names[0] + '|lid', shut, made[names[0] + '|lid'], -6)]
    build(b, dishes); return at_rest(b, rest)
