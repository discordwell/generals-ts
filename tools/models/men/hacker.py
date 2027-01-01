# China's hacker: a bright green woollen cap, round glasses, a jacket with yellow-green shoulders, open over a shirt in the army's colour, yellow sleeves below, a large black pack with a tall aerial, and a big green case that opens into keys and a green picture.
from china_parts import *
from gla_rockets_parts import with_legs

REPLACES, CARRIES = 'nihckr_skn', 'case'
CHOICES = {'a': ('head', 'a narrow face', 'a round face', 'a beard of some days')}
YOKE, WOOL, YELLOW, GREEN, TROUSERS = rgb(140, 168, 40), rgb(76, 136, 22), rgb(222, 168, 48), rgb(12, 104, 12), (rgb(48, 100, 32), rgb(64, 120, 46), rgb(36, 80, 24))

def make(army=False):
    m = Man(**{**china.COLOURS, 'cloth': (rgb(62, 84, 24), rgb(76, 100, 32), rgb(50, 68, 18)), 'web': rgb(40, 32, 28), 'leather': rgb(184, 164, 116), 'lace': rgb(128, 112, 80), 'sole': rgb(92, 82, 66), 'glove': rgb(70, 52, 40), 'palm': rgb(58, 44, 36)})
    open_jacket(m, YOKE, TROUSERS[0]); m.skirt(to=7.5, flare=1.08, hem='army' if army else None); with_legs(m); m.neck(); m.hands(); bare_fingers(m); m.sleeves(until=3.75, army=False); sloping(m); china.armband(m, 1.3, 3.42); yoke(m, YOKE); jersey(m, YELLOW); breeches(m, TROUSERS, 1.0); tucked(m, 7.5); m.boots(); china.wraps(m, 0, shoe=True)
    strap(m, 'strap', [(2, .93, 8.84), (2, .96, 9.6), (2, 1.0, 10.6), (1.4, .95, 11.9), (0, .90, 13), (-1.4, .88, 11.9), (-2, .85, 11.0)], .34, rgb(46, 48, 48), both=True)
    radio(m, army=army); sewn(m, .90, .42, rgb(52, 54, 54)); woolly(m, WOOL); round_glasses(m)
    for i, k in enumerate((dict(beard=.05, jaw=.90, mood=.1), dict(beard=.05, jaw=1.12, mood=.1), dict(beard=.8, jaw=1.0, mood=-.1))): m.only = f'a:{i + 1}'; face(m, f'head{i + 1}', **k)
    m.only = None; case(m, GREEN); dish(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('busy', 1, 30), ('busy', 2.7, 120), ('unpack', 1.2, 30), ('unpack', 2.5, -60)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
