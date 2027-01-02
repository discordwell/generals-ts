# What the second upgrade lifts out of the crown of China's internet center (internet_china_up.py): a round foot, a tower of bars, on it a large dish that turns. States `whole`, `damaged`, `ruin` for the one that stands there; `rising` for the moment in which it comes up and its dish opens like a fan, blade after blade, in all three states of the house.
from buildings.internet_china_dish import *

EVENLY = False                                                           # nothing level on it
REPLACES = {'whole': ['nbintcnt_ag'], 'damaged': ['nbintcnt_dag'], 'ruin': ['nbintcnt_eag'], 'rising': ['nbintcnt_af', 'nbintcnt_daf', 'nbintcnt_eaf']}
FOOT_, MAST_, NEST_ = 'TPTWRSMLR2', 'MIDCLM2', 'CROWSNEST2'
AXIS, JOINT = (-16.85, 17.64), (-17.3, 17.6, 41.3)
SIZE, TURN, PITCH, DEEP, GAP, LONG = 11.8, -40.7, 62.7, 4.4, 4.2, 32.2
BLADES = 14                                                              # BLADE012, BLADE022 ..: each a sector of the dish, the first at 84 degrees, the others after it
# While it rises: how far below its place each part lies at first; the blades and the pole lie turned as well: about which axis, and how far
LOW = {FOOT_: 42.54, MAST_: 59.17, NEST_: 65.63}
FOLDED = {'BLADE012': ((.188, -.128, -.974), 145.49, 90.35)}
def folded(part):
    axis, degrees, low = FOLDED.get(part, ((-.238, .094, -.967), 140.98, 90.41 if part == 'RADARDISH012' else -.26)); k, t = unit(V(*axis)), math.radians(degrees); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return put(V(*JOINT) - (0, 0, low), np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K) @ put(-V(*JOINT))
def make(state='whole'):
    b = Building(heavy(), state, hidden=['TPTWRNRML2', 'BTMTWRTWR2'], pages=1); b.soot = []; b.look |= dict(bright={'damaged': .88, 'ruin': .8}.get(state, .88), dusty=0.); b.hurt &= state != 'rising'; b.hurt and grimy(b, .5); b.from_below = True; rising = state == 'rising'; x, y = AXIS; rest = {}
    def ring_(c): dull(c); warned(c, band(23., 23.8, c.z, .06) * (np.hypot(c.b, c.c) > 3.4), np.degrees(np.arctan2(c.c, c.b)) / 15 * 3., 3.)
    b.on(FOOT_); b.round([(0, 4.6), (5.4, 4.6), (5.8, 4.2), (5.8, 0)], put((x, y, 18), UP), ring_, 16, w=.15)
    b.on(NEST_); girder(b, x, y, (23.8, 35), (6, 6), 5.5, .42, bars_); b.box((x - 3.5, x + 3.5), (y - 3.5, y + 3.5), (34.8, 35.5), dull, w=.15); b.tube([(x + 2, y - 1, 35.2), (x + 3.5, y - 2.2, 33), (x + 3.4, y - 2.6, 24)], .24, rgb(50, 48, 48), 4, fine=.5)
    b.on(MAST_); b.round([(0, 1.9), (1.2, 1.7), (1.6, 1.25), (5.8, 1.15), (5.8, 0)], put((x, y, 35.5), UP), BLACK_ * 1.3, 12, w=.1); b.box((x - 1.1, x + 1.1), (y - 2.4, y + 2.4), (36.3, 38.6), zinc, w=.15)
    F = put(JOINT, turned(('y', -PITCH), ('z', TURN))); M = F @ put((GAP, 0, 0)); face_, back_ = skins(SIZE)
    if not rising: dish(b, 'RADARDISH', JOINT, SIZE, TURN, PITCH, DEEP, GAP, LONG); rest['RADARDISH'] = (0, 0, 200), np.eye(4)
    else:
        dish(b, 'RADARDISH2', JOINT, SIZE, TURN, PITCH, DEEP, GAP, LONG); rest['RADARDISH2'] = (0, 0, 200), np.eye(4); wide = 360 / BLADES
        for i in range(BLADES): part = f'BLADE{i + 1:02}2'; b.on(part); mid = 84 + wide * i; bowl(b, M, SIZE, DEEP, face_, back_, mid - wide / 2, mid + wide / 2, 2); rest[part] = (0, 0, 400), folded(part)
        b.on('RADARDISH012'); mount(b, F, SIZE, GAP); feed(b, M, SIZE, DEEP, LONG - GAP); rest['RADARDISH012'] = (0, 0, 600), folded('RADARDISH012')
    for part in (FOOT_, NEST_, MAST_): rest[part] = (0, 0, 0), put((0, 0, -LOW[part])) if rising else np.eye(4)
    shown(b, **rest); return b
