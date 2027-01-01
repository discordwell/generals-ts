# The lid on the roof of America's power plant, a model of its own in the game. With the upgrade of the control rods it rises (LINE01) and draws the rods that hang from it out of the reactor: between them the green core shines, so one sees from afar which plant gives more.
# The core itself (POWER GLOW01) stays the game's own: it shines by day too, which no paint of ours does yet. Our rods stand in a ring round it. The superweapon general's shines blue: powerplant_usa_rods_super.py.
from buildings.powerplant_usa import *

REPLACES = {'whole': ['abpwrplant_a1'], 'damaged': ['abpwrplant_a1d'], 'ruin': ['abpwrplant_a1e']}
ROOF = {'whole': put((MID, 7.55, 25.2)), 'damaged': put((MID, 7.55, 25.2), turned(('x', 1.5), ('y', 1))), 'ruin': put((MID, 7.5, 23.2), turned(('y', 2), ('x', 9.5)))}       # the middle of the lid's lower edge, at rest

def lid(c):
    """Plates of silver sheet with dark seams, each with a hard streak of light aslant over it"""
    sheet(c, False); v = np.where(np.abs(c.LN[:, 1]) > .6, c.a, c.b); u = (v + .5 * c.c) % 4.05; c.col = c.col * (.93 + .12 * np.cos((u - 1.5) * 1.55))[:, None]; c.lay(.5 * band(1.2, 1.75, u, .06), rgb(252, 254, 255)); joints(c, (4.05, c.b, 0), dark=.45, wide=.17); streaks(c, 40, .16, rgb(104, 102, 98), 30.)
def top(c):
    """The raised middle: two long panes, and slats at its front"""
    concrete(rgb(98, 95, 88), None, seed=5)(c); up = c.LN[:, 2] > .8; joints(c, (5.2, c.b, 0), dark=.26, wide=.2); d = np.maximum(np.abs(c.a) - 1.5, np.abs(np.abs(c.b) - 3.7) - 2.3); c.lay(up * step(.5, .35, d), SILVER * .9); c.lay(up * step(.06, -.06, d), rgb(44, 58, 68)); c.lay(up * step(.06, -.06, d) * step(.62, .7, ridges(c.b, 1.55)), SLATE)
    front = np.abs(c.LN[:, 1]) > .6; c.lay(front * band(-2.6, 2.6, c.a, .06) * band(.5, 2.1, c.c - 2.6, .05) * (.3 + .6 * ridges(c.c, .75)), DARK)

def make(state='whole', shine=GREEN):
    b = Building(lid, state, keep=['POWER GLOW01D' if state == 'damaged' else 'POWER GLOW01']); b.look |= dict(dusty=0., bright={'whole': .97, 'damaged': 1.02, 'ruin': 1.}[state]); b.soot = {'whole': [], 'damaged': [(-2, -2, 28, 6), (-11, 16, 29, 5)], 'ruin': [(-2, -1, 25, 8), (-3, 13, 27, 6), (-12, 6, 27, 5)]}[state]
    b.on('LINE01D' if state == 'damaged' else 'LINE01', lean=ROOF[state]); o = [(-3.9, -10.1), (3.9, -10.1), (5, -9), (5, 9), (3.9, 10.1), (-3.9, 10.1), (-5, 9), (-5, -9)]; first = len(b.pieces)
    b.stack(o, [(0, .1), (.15, 0), (2.1, 0), (2.9, 1.2)], lid, w=.16); skyward(b, first, .2); b.stack([(-3.2, -8.2), (3.2, -8.2), (3.2, 8.2), (-3.2, 8.2)], [(2.5, 0), (4.3, .45)], top)
    for y in (-3.7, 3.7): b.box((-4.6, -3.3), (y - 1, y + 1), (1.7, 3.4), steel, top=.1); b.box((3.3, 4.6), (y - 1, y + 1), (1.7, 3.4), steel, top=.1)
    # Torn and dented where the fire was, but what one sees through the holes is black and not the core, which lies right below
    if b.hurt: x, y, z, deep = (-3.2, -1.2, 25.6, 1.7) if state == 'damaged' else (-2.8, -.5, 23, 2.2); broken(b, first, lambda p: deep * np.exp(-((p[:, 0] - x) ** 2 + (p[:, 1] - y) ** 2) / 9) * step(z, z + 2.4, p[:, 2]), [(-9.6, 15, 29.2, 1.9)] if state == 'damaged' else [(-10, 15.5, 28.2, 2.6), (-3, 7, 27.3, 2.2)], fine=3.6, rough=1.6); b.box((-4.5, 4.5), (-9.6, 9.6), (.15, 2.2), inside, fine=.4, w=.1); b.box((-2.9, 2.9), (-7.8, 7.8), (2, 3.2), inside, fine=.4, w=.1)
    def rod(c): metal(SILVER * .9)(c); c.lay(.6 * band(-7.6, -.2, c.a, .3), shine * 1.3); c.glow = c.glow + shine * .4; c.lies -= 1
    places = [(x, y) for x in (-4.3, 4.3) for y in np.linspace(-8.7, 8.7, 6)] + [(x, y) for x in (-1.5, 1.5) for y in (-9.3, 9.3)]; b.round([(-7.9, 0), (-7.7, .33), (.3, .33)], [put((x, y, 0), UP) for x, y in places], rod, 7, w=0)
    return b
