# The lid on the roof of America's power plant, a model of its own in the game. With the upgrade of the control rods it rises (LINE01) and draws the rods that hang from it out of the reactor: between them the green core shines, so one sees from afar which plant gives more.
# The core itself (POWER GLOW01, `core`) shines by day too (`always` in the toolbox). Our rods stand before it, thin and near black as the streaks in it: whatever stands there takes away from the one thing by which one knows from above that the upgrade is bought. The superweapon general's shines blue: powerplant_usa_rods_super.py.
from buildings.powerplant_usa import *

REPLACES = {'whole': ['abpwrplant_a1'], 'damaged': ['abpwrplant_a1d'], 'ruin': ['abpwrplant_a1e']}
ROOF = {'whole': put((MID, 7.55, 25.42)), 'damaged': put((MID, 7.55, 25.38), turned(('x', 1.5), ('y', 1))), 'ruin': put((MID, 7.5, 23.2), turned(('y', 2), ('x', 9.5)))}       # the middle of the lid's lower edge, at rest

def lid(c):
    """Plates of silver sheet with dark seams, each with a hard streak of light aslant over it"""
    sheet(c, False); v = np.where(np.abs(c.LN[:, 1]) > .6, c.a, c.b); u = (v + .5 * c.c) % 4.05; c.col = c.col * (.93 + .12 * np.cos((u - 1.5) * 1.55))[:, None]; c.lay(.5 * band(1.2, 1.75, u, .06), rgb(252, 254, 255)); joints(c, (4.05, c.b, 0), dark=.45, wide=.17); streaks(c, 40, .16, rgb(104, 102, 98), 30.)
def top(c):
    """The raised middle: dark and worn, with two small grilles near one side, slats at its front and two round fans in its flank"""
    concrete(rgb(104, 99, 88), None, seed=5)(c); blotch(c, 1.14, .84, .3, 6, .8); up, flank, front = c.LN[:, 2] > .8, c.LN[:, 0] > .6, c.LN[:, 1] < -.6; joints(c, (5.2, c.b, 0), dark=.16, wide=.18)
    d = np.maximum(np.abs(c.a - 1.7) - .42, np.abs(np.abs(c.b - 1.1) - 2.7) - 1.5); c.lay(up * step(.2, .1, d), rgb(54, 52, 48)); c.lay(up * step(0, -.1, d) * (.3 + .7 * ridges(c.b, .8)), rgb(30, 38, 46))
    for y in (4.5, 6.6): q = np.hypot(c.b - y, (c.c - 3.4) * 1.05); c.lay(flank * step(.86, .78, q), rgb(158, 154, 136)); c.lay(flank * step(.68, .6, q), DARK); c.lay(flank * step(.68, .6, q) * step(.15, .08, np.minimum(np.abs(c.b - y), np.abs(c.c - 3.4))), rgb(128, 124, 110))
    c.lay(front * step(2.75, 2.6, np.abs(c.a)) * band(2.75, 4.15, c.c, .05), rgb(150, 146, 130)); c.lay(front * step(2.5, 2.4, np.abs(c.a)) * band(2.9, 4., c.c, .05) * (.35 + .65 * ridges(c.c, .5)), DARK); veil(c, .42, np.c_[c.x * .5, c.y * .12], 7)

def core(b, shine):
    """What hangs below the lid and shines by day and by night: one yellow-green light with dark streaks that hang into it from above and stand in it from below; eight triangles, as the game's"""
    def light(c):
        up = np.clip((c.z - c.z.min()) / max(np.ptp(c.z), 1e-6), 0, 1); t = c.t; line = lambda seed: cloud(np.c_[t, 0 * t, 0 * t + 7. * seed], .85, seed, 2); streak = np.zeros(len(t))
        for seed, from_top in ((3, True), (8, False), (14, True)): far = 1 - up if from_top else up; streak = np.maximum(streak, step(.57, .63, line(seed)) * step(.12, -.06, far - 1.15 * np.clip(line(seed + 30) * 1.7 - .45, .1, .95)))
        k = (.80 + .30 * cloud(c.P, .35, 5, 2)) * (1 - .93 * streak); hot = step(.62, .8, line(21)) * (1 - streak); c.lay(c.all, np.asarray(shine) * .22); c.glow = np.asarray(shine) * k[:, None] + .25 * hot[:, None]; c.lies -= 1; c.edge[:] = 9; c.bare = c.all * 1.
    low = {'whole': ([(-11.1, -1.4), (-3.1, -1.4), (-3.1, 16.2), (-11.1, 16.2)], 17.1), 'damaged': ([(-11.1, -1.4), (-3.1, -1.4), (-3.1, 16.2), (-11.1, 16.2)], 17.)}.get(b.state)
    foot, top_ = ([(*q, low[1]) for q in low[0]], [(*q, low[1] + 10) for q in low[0]]) if low else ([(-11.3, -2., 13.7), (-2.6, -2., 13.7), (-2.6, 16.7, 13.7), (-11.3, 16.7, 13.7)], [(-11.1, -1.1, 21.7), (-3.7, -1.1, 21.7), (-3.7, 16., 23.7), (-11.1, 16., 23.7)])
    b.on('POWER GLOW01D' if b.state == 'damaged' else 'POWER GLOW01'); since = len(b.pieces); sides_ = []
    for i in range(4): j = (i + 1) % 4; P = np.array([foot[i], foot[j], top_[j], top_[i]]); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); sides_.append(grid(np.array([P[:2], P[[3, 2]]]), np.broadcast_to(n, (2, 2, 3))))
    b.add(sides_, light, fine=2.); always(b, since, 1.); b.on('body')

def make(state='whole', shine=rgb(196, 238, 22)):
    b = Building(lid, state); b.look |= dict(dusty=0., bright={'whole': .97, 'damaged': 1.02, 'ruin': 1.}[state]); b.soot = {'whole': [], 'damaged': [(-2, -2, 28, 6), (-11, 16, 29, 5)], 'ruin': [(-2, -1, 25, 8), (-3, 13, 27, 6), (-12, 6, 27, 5)]}[state]
    b.on('LINE01D' if state == 'damaged' else 'LINE01', lean=ROOF[state]); o = [(-3.9, -10.1), (3.9, -10.1), (5, -9), (5, 9), (3.9, 10.1), (-3.9, 10.1), (-5, 9), (-5, -9)]; first = len(b.pieces)
    b.stack(o, [(0, .1), (.15, 0), (2.1, 0), (2.9, 1.2)], lid, w=.16); skyward(b, first, .2); b.stack([(-3.2, -8.2), (3.2, -8.2), (3.2, 8.2), (-3.2, 8.2)], [(2.5, 0), (4.3, .45)], top)
    for y in (-3.7, 3.7): b.box((-4.6, -3.3), (y - 1, y + 1), (1.7, 3.4), steel, top=.1); b.box((3.3, 4.6), (y - 1, y + 1), (1.7, 3.4), steel, top=.1)
    # Torn and dented where the fire was, but what one sees through the holes is black and not the core, which lies right below
    if b.hurt: x, y, z, deep = (-3.2, -1.2, 25.6, 1.7) if state == 'damaged' else (-2.8, -.5, 23, 2.2); broken(b, first, lambda p: deep * np.exp(-((p[:, 0] - x) ** 2 + (p[:, 1] - y) ** 2) / 9) * step(z, z + 2.4, p[:, 2]), [(-9.6, 15, 29.2, 1.9)] if state == 'damaged' else [(-10, 15.5, 28.2, 2.6), (-3, 7, 27.3, 2.2)], fine=3.6, rough=1.6); b.box((-4.5, 4.5), (-9.6, 9.6), (.15, 2.2), inside, fine=.4, w=.1); b.box((-2.9, 2.9), (-7.8, 7.8), (2, 3.2), inside, fine=.4, w=.1)
    def rod(c): metal(IRON * .3)(c); c.lies -= 1
    places = [(x, y) for x in (-4.1, 4.1) for y in (-5.6, 5.6)]; b.round([(-7.9, 0), (-7.75, .13), (.3, .13)], [put((x, y, 0), UP) for x, y in places], rod, 6, w=0, fine=.6); winter(b, 0); core(b, shine)
    return b
