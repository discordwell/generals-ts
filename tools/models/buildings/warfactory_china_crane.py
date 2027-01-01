# The crane beside the plate on which vehicles are mended: a green post on a wheel that runs in a track, a cab under a small roof in the army's colour, a long arm, and on its cable a block with two claws. In the game it stands still (_a1), or rides up and down and lets its hook run along the arm while a vehicle is built (_a2).
# In both its cable hangs another way before it moves, so each state is made twice: `whole` and `whole_rides`, and so on.
from buildings.warfactory_china_parts import *

REPLACES = {s + w: [f'nbwarfact_a{n}{k}'] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e')) for w, n in (('', 1), ('_rides', 2))}
POLE, ARM_ = rgb(116, 142, 84), rgb(214, 166, 58)
MID, TOP = (48.5, 23.7), (33, 24.2, 21.8)                                # the axis of its cab; where the cable leaves the arm

def paint_(base, rust): return lambda c: (steel(base, rust)(c), blotch(c, 1.1, .86, .2, 7))
def post_(b):
    k = b.state; rust = .35 + .3 * b.hurt; green = paint_(POLE, rust); dark = steel(rgb(92, 94, 92), rust); b.on('MESH07'); b.box((47.5, 50), (22.5, 25), (1.2, 20.2), green, w=.3); b.box((47.1, 50.1), (21.9, 25.6), (18.9, 20.2), dark, w=.25)
    for s in (1, -1): b.add(solid([[(x, 23.75 + s * y, z) for y, z in ((1, 12.4), (1, 9), (3.2, 1.9), (3.2, 1.05), (5.2, 1.05), (5.2, 1.9))] for x in (47.6, 49.9)], .2), green)
    b.box((47.4, 50.1), (18.9, 28.8), (1.05, 2.1), dark, w=.2); arm(b, green, dark, rust)
def arm(b, green, dark, rust):
    """Two girders side by side, tied above and below; its tip has white and red stripes."""
    def side_(c): paint_(ARM_, rust)(c); k = (np.abs(c.N[:, 1]) > .5) * band(22.25, 23.4, c.z, .08); u = np.abs(((c.x - 45) / 3.4) % 1 - .5) * 2; c.lay(.85 * k * step(.52, .62, np.abs((c.z - 22.8) / .6 * (1 - 2 * (np.floor((c.x - 45) / 3.4) % 2)) - (((c.x - 45) / 3.4) % 1 - .5) * 2)) * (c.x > 24.5), rgb(84, 82, 70)); tip = step(24.4, 24.2, c.x); c.lay(tip * step(.45, .55, np.abs(((c.x + c.z) / 2.4) % 1 - .5) * 2), rgb(188, 54, 40)); c.lay(tip * step(.55, .45, np.abs(((c.x + c.z) / 2.4) % 1 - .5) * 2), rgb(236, 230, 212))
    for y in (22.95, 24.35): b.add(solid([[(x, y + d, z) for d in (0, .75)] + [(x, y + .75, z1), (x, y, z1)] for x, z, z1 in ((46.2, 21.8, 23.9), (20.6, 21.8, 23.9), (19.5, 23, 23.9))], .12), side_)
    b.rods([((x, 23.3, 23.6), (x, 24.8, 23.6)) for x in np.arange(22, 46, 3.4)], .3, green); b.box((19.5, 20.1), (22.95, 25.1), (22.9, 23.9), green, w=.1)
    if b.state != 'ruin': b.bar((47.9, 24, 12.6), (40, 24, 22), [(-.7, -.6), (.7, -.6), (.7, .6), (-.7, .6)], dark)
    else: b.bar((47.9, 23.4, 13.6), (37.9, 21.6, 17.4), [(-.7, -.6), (.7, -.6), (.7, .6), (-.7, .6)], dark)      # torn off above
def cab(b):
    def skin(c):
        paint_(POLE, .3 + .3 * b.hurt)(c); u = np.where(np.abs(c.N[:, 0]) > .5, c.y - 23.8, c.x - 48.65); w = np.where(np.abs(c.N[:, 0]) > .5, 2.6, 3.05); on = (np.abs(c.N[:, 2]) < .5) * band(21.9, 24.3, c.z, .08) * step(.3, .45, w - np.abs(u)); bar = step(.12, .24, np.abs(u))
        c.lay(on, IRON * .8); pane_ = on * bar; c.lay(pane_, mix(rgb(44, 54, 62), rgb(120, 138, 146), step(22, 24.6, c.z + .3 * u))); c.lies -= pane_; c.rough = c.rough - .4 * pane_; c.glow = c.glow + LAMP * (pane_ * (.7 if not b.hurt else 0))[:, None]
    b.on('MESH10'); b.box((45.65, 51.65), (21.25, 26.35), (19.9, 25.1), skin, w=.25)
def cap(b):
    """A small curved roof in the army's colour."""
    M = np.eye(4) if not b.hurt else put((49.4, 24.7, 25.5), turned(('x', -10), ('y', 5))) @ put((-48.5, -23.7, -25.5)); b.on('HOUSECOLOR03', lean=M); o = Eaves(round_(*MID, 4.6), 24.9, round_(*MID, .5), 26.7, 1.25, .5); covering(b, o, lambda c: (army(c), joints(c, (1.5, c.t, 0), dark=.2, wide=.2)), rows=4); moulding(b, o, 0, [(-.2, -.45), (.15, -.45), (.15, .18), (-.4, .25)], army); hips(b, o, .24, army, tip=.3); b.round([(0, .8), (.35, .6), (.5, 0)], put((*MID, 26.5), UP), army, 8, w=.06)
def wheel(b):
    b.on('GEAR01', lean=np.eye(4) if b.state != 'ruin' else put((50.9, 25.3, 3.4), turned(('y', 13), ('x', 7))) @ put((-50.9, -25.3, -3.4)))
    def skin(c): q = np.hypot(c.b, c.c); steel(rgb(112, 112, 108), .5)(c); c.lay(band(.9, 1.75, q, .08) * step(.35, .5, np.abs(((np.arctan2(c.c, c.b) / (np.pi / 3)) % 1) - .5) * 2), DARK * 1.2)
    b.round([(0, 0), (0, 2.45), (.5, 2.45), (.5, 2.1), (1.3, 2.1), (1.3, 2.45), (1.75, 2.45), (1.75, 1.8), (1.5, 1.7), (1.5, .8), (1.85, .7), (1.85, 0)], put((50.1, 25.3, 3.4)), skin, 16, w=.08)
def hook(b, tilt):
    """Everything on the cable hangs in one line, `tilt` degrees off the plumb."""
    x, y, z = TOP; M = put(TOP, turned(('x', tilt))) @ put(-V(*TOP)); ring = steel(rgb(188, 190, 186), .25 + .3 * b.hurt)
    b.on('CABLE01', lean=M); b.rods([((x + d, y, z), (x + d, y, 15)) for d in (-.45, .45)], .2, IRON * .8, 5)
    b.on('HOUSECOLOR02', lean=M); b.stack(oblong((x - 1.65, x + 1.65), (y - 1.3, y + 1.3), (.7, .6)), [(12.3, .5), (13, 0), (14.3, 0), (15.1, .6)], army, w=.2)
    for part, s in (('HOOK01', 1), ('HOOK02', -1)): b.on(part, lean=M); b.tube([(x + s * d, y, h) for d, h in ((.9, 13.2), (2.4, 12.5), (3.35, 11.2), (3.4, 9.9), (2.5, 8.5), (1.7, 8.2))], [.5, .62, .62, .55, .42, .2], ring, 7, fine=.8)
def make(state='whole'):
    kind, rides = state.split('_')[0], 'rides' in state; b = Building(steel(), kind); b.soot = {'whole': [], 'damaged': [(49, 24, 26, 4), (34, 24, 23, 6), (48, 20, 2, 5)], 'ruin': [(49, 24, 25.5, 5.5), (30, 24, 23, 9), (48, 22, 4, 9), (42, 24, 22, 4)]}[kind]
    b.look |= dict(bright={'whole': 1.05, 'damaged': .88, 'ruin': .8}[kind], side=.92, dusty=.2); post_(b); cab(b); cap(b); wheel(b); hook(b, -7.8 if not rides else 2.9); return b
