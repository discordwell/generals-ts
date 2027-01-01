# The three gates of the hall of China's airfield, each a model of its own in the game for all its states, out of three leaves that go up one behind the other and lie down below the roof: --state whole is the middle one, right and left those beside it. The left one lies open in the game's file, and so it is made here.
from buildings.airfield_china import *

REPLACES = {'whole': ['nbairfield_a9'], 'right': ['nbairfield_a10'], 'left': ['nbairfield_a8']}
AT, HIGH_, LEAVES = -39.2, 6.2, (12.8, 6.55, .3)                          # where they hang along X, how high each is, where its lower edge lies

RIB = 2.05                                                                # so high is each rib: three to a leaf, nine to a gate
def leaf(c):
    """Pale cool steel in level ribs of one width: a light upper edge, a dark joint below; rust and dents here and there"""
    h = c.a; steel(rgb(122, 127, 131), .14)(c); q = h / RIB % 1; c.lies -= .6; c.col = c.col * (.86 + .2 * step(.25, .7, q))[:, None]; c.col = c.col * (1 + .26 * band(.78, .97, q, .05))[:, None]; c.lay(.86 * step(.2, .1, np.minimum(q, 1 - q + .1)), rgb(38, 39, 42)); streaks(c, 19, .22, rgb(112, 92, 74), 5); c.col = c.col * (.94 + .1 * men.noise(np.c_[np.floor(h / RIB), 0 * h, 0 * h], 1.7, 6))[:, None]
def foot(c): leaf(c); on = band(.1, .85, c.a, .06) * (.45 + .5 * step(.62, .4, cloud(c.P, .5, 3, 3))); k = step(.45, .55, np.abs((c.b + c.a) / 2.6 % 1 - .5) * 2); c.lay(on * k, rgb(190, 152, 54)); c.lay(on * (1 - k), DARK * 1.3)

def make(state='whole'):
    b = Building(steel(), 'whole', []); y = BAYS[{'whole': 1, 'right': 2, 'left': 0}[state]]
    for k, z in enumerate(LEAVES):                                       # X of a leaf runs up it, Y across, and it looks ahead
        M = put((AT, y, z), turned(('y', -90))) if state != 'left' else put((AT, y, 19.7 + .1 * k), turned(('y', -90), ('y', -76.5))); b.on(f'DOOR0{k + 1}', lean=M); b.box((0, HIGH_), (-13.8, 13.8), (-.12, .12), foot if k == 2 else leaf, w=.06)
    return b
