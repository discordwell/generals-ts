# America's command center for three of its generals: our house (command_usa.py) with one word more. Each has a large sign painted on the yard before the hangar, flat, since bulldozers drive over it, and a small landmark at the far corner of the yard, where it hides nothing of the sign.
# A sign is one bold shape filled with the army's colour, with a dark edge and one pale mark, or from where one plays it is a grey plate. The shapes are made up here and are nobody's: `wing`, an aircraft from above; `beam`, a pointed kite with a black beam right across it, from edge to edge, that bursts in its middle; `star`, a star of eight unlike points.
from buildings import command_usa
from buildings.command_usa import *

LETTER = {'wing': 'a', 'beam': 'l', 'star': 's'}
STATES = {who + end: (who, form) for who in LETTER for end, form in (('', 'whole'), ('_damaged', 'damaged'), ('_ruin', 'ruin'))}
REPLACES = {s: [f'abbtcmdhq{LETTER[who]}_' + {'whole': '', 'damaged': 'd', 'ruin': 'e'}[form] + n for n in ('', 's', 'n', 'ns')] for s, (who, form) in STATES.items()}
REPLACES = {s: [m.rstrip('_') for m in names] for s, names in REPLACES.items()}
BONE = {'wing': 'SWORD', 'beam': 'LASER_LOGO', 'star': 'SWORD'}           # the game's own sign, which goes
BLACK, PALE, TEAL = rgb(26, 27, 28), rgb(226, 222, 206), rgb(122, 214, 206)
AT, CORNER = (21.3, 34.), (-46., 57.)                                   # the middle of the sign; where the landmark stands

def tinted(c, m):
    """The army's colour, in part: m from 0 to 1"""
    col, team, rough = c.col.copy(), c.team.copy(), c.rough.copy(); army(c); c.col, c.team, c.rough = mix(col, c.col, m), team * (1 - m) + c.team * m, rough * (1 - m) + c.rough * m

# ---------------------------------------------------------------- signs: ahead (into the hangar, which is up on the screen) and to the side, 0 in the middle
both = lambda half: half + [(u, -v) for u, v in half[::-1] if v]
JET = both([(13.6, 0), (12.3, .8), (9.4, 1.5), (5.6, 2.1), (3.6, 3.), (-3.4, 9.9), (-6.6, 10.), (-5.4, 3.5), (-7.8, 3.3), (-11.4, 6.9), (-13.4, 6.8), (-12.2, 2.1), (-13.4, 1.3), (-12.8, 0)])
KITE = both([(13.2, 0), (-4.2, 10.3), (-11.4, 0)])
BURST = [(r * 1.04 * math.cos(t), r * .98 * math.sin(t)) for r, t in zip((16.2, 11.2, 15.6, 11., 14.4, 11, 15.6, 11.2) * 2, np.radians(np.arange(16) * 22.5))]
def canopy(u, v, more=0.): return step(.1, -.1, np.hypot((u - 6.4) / (2.5 + more), v / (.95 + more)) - 1)
def beam_(c, u, v):
    """Black and broad, from one edge to the other, a little aslant, with a pale core; in the middle it bursts into short points"""
    t = math.radians(18); x, y = (u + 2.2) * math.cos(t) - v * math.sin(t), v * math.cos(t) + (u + 2.2) * math.sin(t); out = np.abs(x) - 1.45
    for k in range(8): a = math.radians(45 * k + 22.5); p, q, long = y * math.cos(a) + x * math.sin(a), np.abs(x * math.cos(a) - y * math.sin(a)), (4.9, 6.1)[k % 2]; out = np.minimum(out, np.maximum(-p, q - 1.75 * (1 - p / long)))
    c.lay(step(.12, -.12, out), BLACK); c.lay(step(.1, -.1, np.minimum(np.abs(x) - .5, np.hypot(x, y) - 1.5)), PALE)
def marked(mark): return lambda c, u, v: (c.lay(.9 * mark(u, v, .45), BLACK), c.lay(.97 * mark(u, v), PALE))
def spark(u, v, more=0.): return step(.05, -.05, np.sqrt(np.abs(u) / 1.1) + np.sqrt(np.abs(v)) - 2.6 - .3 * more)
SIGN = {'wing': (JET, marked(canopy)), 'beam': (KITE, beam_), 'star': (BURST, marked(spark))}
# It stays whole when the yard is hit, as one has to see whose base it was: what struck there has struck beside it
CRATERS_ = CRATERS | {'damaged': [(34.6, 56.8, 4.6), (38.4, 23.4, 2.4), (38, 47.8, 2.1), (48.6, 7.4, 1.5)], 'ruin': [(33.6, 57.2, 5.2), (37.6, 21.8, 3.5), (37.6, 48.2, 2.7), (49.2, 9.4, 1.9), (10, 50.5, 1.7)]}
FIRES_ = FIRES | {'ruin': [f for f in FIRES['ruin'] if f[:2] != (12, 38)] + [(0, 47, 1, 5, 1)]}

def ground_sign(b, who, form):
    """A thin plate of that outline on the yard, so its edge is sharp from any distance. Hit, it has a scratch or two and dust on it, no more"""
    shape, mark = SIGN[who]; M = put((*AT, 1.36)); shape = [(-u, v) for u, v in shape]
    def skin(c):
        u, v = AT[0] - c.x, c.y - AT[1]; army(c); worn = step(.56, .8, cloud(c.P, .5, 11, 3)); c.lay(.25 * worn, SAND); mark(c, u, v); c.lay(.97 * step(1.05, .85, c.edge), BLACK); c.lay(.3 * np.maximum(band(-4.9, -2.9, v, .5), band(2.9, 4.9, v, .5)) * cloud(c.P, .3, 5, 2), BLACK); c.edge = c.edge * 0 + 9; c.lies -= .6
        if form != 'whole': k = (.3 if form == 'damaged' else .45) * step(.54, .7, cloud(c.P, .22, 15, 3)); c.lay(k, rgb(72, 62, 50)); c.lay(.7 * step(.2, .1, np.abs(v - .5 * u - 4.4 + .5 * np.sin(u))) * band(-7, 2, u, .5), SAND * .8)
    b.add([panel(M, shape), rim(M, shape, .4)], skin, fine=1.6)

# ---------------------------------------------------------------- landmarks, on one foot of concrete
def windsock(b, lean):
    """A mast with a sock of cloth in rings, as on an airstrip"""
    b.on('body', lean=lean); b.mast((0, 0, 0), 21, .42, PALE * .85); hoops = [(0, 1.75), (2.6, 1.65), (5.2, 1.45), (7.8, 1.2), (10, .95)]
    for i, ((a, r), (e, s)) in enumerate(zip(hoops, hoops[1:])): b.round([(a, r), (e - .06, s)], put((.4, 0, 19.2), turned(('y', 12), ('z', 35))), army if i % 2 == 0 else PALE, 10, w=.1)
def lamp(b, lean):
    """A lens in a ring on two arms"""
    b.on('body', lean=lean); iron = metal(STEEL); b.stack([(2.1 * math.cos(t), 2.1 * math.sin(t)) for t in np.radians(np.arange(8) * 45)], [(0, 0), (3.4, .5)], iron)
    for s in (1, -1): b.rod((0, s * 1.2, 3), (0, s * 4.1, 10.4), .5, iron, 6)
    F = put((0, 0, 10.6), turned(('y', 68))); b.round([(-1.1, 4.1), (1.1, 4.1), (1.3, 3.3)], F, army, 18, w=.2); b.round([(-.5, 3.2), (.5, 2.6), (1.1, 1.2)], F, lambda c: (c.lay(c.all, TEAL * .8, .2), setattr(c, 'glow', c.glow + TEAL * (.5 * (not b.hurt)))), 18, w=.1)
def rack(b, lean):
    """Four upright flasks in a frame, each with a band of colour"""
    b.on('body', lean=lean); iron = metal(DARKSTEEL * 1.2)
    for x in (-2, 2):
        for y in (-2, 2): b.round([(0, 1.5), (11, 1.5), (12.6, .9), (13.2, .4)], put((x, y, .3), UP), lambda c: (metal(SILVER)(c), tinted(c, band(7.4, 9.4, c.P[:, 2] - 1, .1))), 12, w=.15)
    for z in (3.4, 10.4): b.stack(box(-3.9, 3.9, -3.9, 3.9), [(z, 0), (z + .6, 0)], iron)
LANDMARK = {'wing': windsock, 'beam': lamp, 'star': rack}

def make(state='wing'):
    who, form = STATES[state]; held = command_usa.CRATERS, command_usa.FIRES; command_usa.CRATERS, command_usa.FIRES = CRATERS_, FIRES_; b = command_usa.make(form); command_usa.CRATERS, command_usa.FIRES = held; b.without.append(BONE[who]); ground_sign(b, who, form); b.pieces[-1].paint = frosted(b.pieces[-1].paint); since = len(b.pieces); b.on('body')
    b.stack([(CORNER[0] + x, CORNER[1] + y) for x, y in box(-4.6, 4.6, -4.6, 4.6)], [(-1, 0), (1.9, .5)], concrete(SAND * 1.03, None, 2))
    LANDMARK[who](b, put((*CORNER, 1.9), turned(*{'whole': (('x', 0),), 'damaged': (('x', -13), ('y', 8)), 'ruin': (('x', -34), ('y', 21))}[form]))); b.on('body')
    for p in b.pieces[since:]: p.paint = frosted(p.paint) if form == 'whole' else scorched(frosted(p.paint), FIRES_[form], *((.55, .3) if form == 'damaged' else (.56, .26)))
    return b
