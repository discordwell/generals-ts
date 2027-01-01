# China's nuclear power plant: a cooling tower on a heavy block, round, hollow and narrower towards its top, with a ring of the army's colour at its foot and a railing with signs round it; beside it a control house of rough stone under a brown curved roof, with a gate as high as its wall, two green vessels, pipes to a dark turbine hall, and the line that leads the current away.
# Hit, the tower has sunk into its foot and leans, its flank torn open towards who looks at it; wall, railing, vessels, roof and gantries have got their share. In ruins a third of its rim is gone down to the foot and it burns inside, the house has sunk with its roof, the hall is tipped over, pipes lie across the yard. What burns, smokes and shines in the game does so at these places: so our tower, gantries and eaves lean as its do (TILT, `line`, `house`).
# powerplant_china_nuke.py is that of the nuclear general.
from buildings.china_parts import *

kinds = lambda name: {s: [f'{name}{k}{n}' for n in (('', '_s', '_n', '_ns') if not k else ('', 's', 'n', 'ns'))] for s, k in (('whole', ''), ('damaged', '_d'), ('ruin', '_e'))}
REPLACES = kinds('nbpwrplant')
# The line's and the railing's pictures in the game are half seen through, so they have to be named. Lamps and their beams stay the game's.
HIDDEN = ['WIRES', 'RAILING']
TOWER = X, Y = -11.7, 11.8
PLOT = [(-26, -35.1), (25.3, -35.1), (25.3, -10), (20.7, -7.9), (20.7, .7), (27.2, 2.8), (27.2, 27.1), (-26, 27.1)]
# The tower from its foot up, (height, radius): narrow at its waist, wider again at the rim
SHELL = [(20.6, 9.0), (21.8, 8.6), (23.5, 8.12), (25.5, 7.65), (28, 7.2), (31, 6.88), (33.5, 6.8), (36, 6.9), (38, 7.1), (39.4, 7.3)]
ring = lambda t, r, z: (X + r * math.cos(t), Y + r * math.sin(t), z)
# What moves whole pieces of it: `at` goes to `to`, and it is turned about that place
moved = lambda at, to, *turns: put(to, turned(*turns)) @ put(-V(*at))
# A broken tower stands on its crushed foot: from this height of SHELL on it is left, and leans
CRUSHED = 22.4
TILT = {'whole': np.eye(4), 'damaged': moved((X, Y, 23.5), (X, 9.9, 18.4), ('x', -17)), 'ruin': moved((X, Y, 23.5), (X, 12, 15.3), ('x', -20))}
to_ = lambda M, p: tuple((M @ (*p, 1))[:3]); tip_ = lambda p, *turns: moved(p, p, *turns)
# Where it has burnt: (x, y, z, radius). What lies on the ground stands in BURNS: (x, y, radius, drawn out towards, in degrees)
BURNT = {'whole': [], 'damaged': [(18, 13.4, 16.5, 5.5), (20, 21, 15, 4), (23.5, 9, 12, 4), (18, -25.5, 8, 6.5), (-23.5, -.8, 11, 5.5), (-8.5, -1.6, 12, 5), (-4, -2, 5, 4), (-1.2, 6, 12.5, 4.5), (-.5, 12, 6, 4), (7.5, 1.5, 3.5, 3), (-16, -7, 2.5, 4), (1.5, 12.4, 14, 1.7)] + [(*to_(TILT['damaged'], ring(math.radians(t), 7, h)), r) for t, h, r in ((-28, 27.5, 5.5), (-60, 36, 3.8), (8, 37, 3.6), (133, 36.5, 4))],
         'ruin': [(18, 12.2, 8.6, 7.6), (13.5, -24, 6, 7.5), (4.5, -21, 3, 6), (-24, -1.6, 7.6, 5.6), (-7, -2, 12, 5.4), (-7, 1, 16, 4), (-1.2, 5, 11, 6), (1.5, 9, 6, 7), (7.5, 1.5, 3, 5), (-15, -8, 2.5, 4), (-22.5, -20, 8, 5)] + [(*to_(TILT['ruin'], ring(math.radians(t), 7, h)), r) for t, h, r in ((-16, 25, 4.6), (150, 24, 3.4))] + [(-13.5, -3, 10.2, 2.7), (16.5, -28, 3.5, 5)]}
BURNS = {'whole': [], 'damaged': [(17, -30, 3.4, 200), (-3, -14.5, 3.6, 20), (-20.5, -6.5, 4, 250), (24.6, 11, 3, -60), (9.5, -31.5, 2, 130)], 'ruin': [(5, -15.5, 5.2, 205), (-19, -30.5, 4.2, 40), (-20, -7, 4.4, 250), (23.5, 12, 4, -70), (20.5, -32, 3.6, 170), (-6, -30.5, 2.6, -20), (23, 25, 3, 60)]}

# ---------------------------------------------------------------- the tower
def weathered(c):
    """The tower's concrete: rings of its boards, water and soot that run down from the rim, pits, darker at its foot. By night lamps that stand apart light its middle."""
    concrete(rgb(255, 252, 242) * 1.09, None, None, 5)(c); joints(c, (4.7, c.s, 20.6), dark=.13, wide=.28); joints(c, (5.4, c.t, 0), dark=.05, wide=.3); blotch(c, 1.05, .9, .3, 11, .8); pitted(c)
    streaks(c, 39.3, .8, rgb(122, 104, 84), 7, 5); streaks(c, 39.4, .62, rgb(104, 96, 84), 15, 9); streaks(c, 34, .5, rgb(150, 122, 92), 6, 12); streaks(c, 39.2, .5, rgb(252, 250, 244), 20, 23); c.col = c.col * (1 - .26 * step(26, 20, c.z))[:, None]; c.lay(.34 * band(38.2, 39.6, c.z, .2), rgb(116, 108, 94)); uplight(c, X, Y, 21, (45, 135, 225, 315), V(.42, .46, .25), 6.5, 3.4, 9)
def mouth(c):
    """Its inner side: pale above, where the sun falls in, and black with depth."""
    heavy(rgb(250, 244, 230), (5, 4.7))(c); streaks(c, 39.4, .5, rgb(120, 110, 96), 9, 6); c.col = c.col * (.1 + .9 * step(22, 35, c.z))[:, None]; c.lies -= 1
def sooted(c): mouth(c); k = step(27, 41, c.z); c.col = np.minimum(c.col, rgb(150, 142, 124)) * (.2 + .8 * k)[:, None]
def smoked(c):
    """The ruin's tower: pale as ever, with ragged soot beside the breach and low down, where it burns. Soft streaks from above to below would make steel of it."""
    weathered(c); c.col = c.col * (1.14, 1.12, 1.06); pitted(c, .9, 11); joints(c, (4.7, c.s, 20.6), dark=.16, wide=.3); a = np.arctan2(c.y - Y, c.x - X); top = breach('ruin'); way = np.c_[a * 7, c.z, a * 0]; rough = cloud(way, .42, 8, 3) - .5
    far = np.min([np.hypot(np.maximum(top(a + d / 7.) - c.z, 0), d) for d in np.linspace(-6, 6, 13)], 0) + 7.5 * rough; c.lay(.45 * step(9, 2.5, far), rgb(108, 94, 76)); c.lay(.88 * step(4.2, .4, far), SOOT * 1.3)
    low = c.z + 9 * (cloud(way, .5, 19, 3) - .5); c.lay(.4 * step(27, 23.5, low), rgb(104, 92, 76)); c.lay(.7 * step(24.6, 21.6, low), SOOT * 1.5)
def breach(state):
    """How high the tower still stands all round."""
    g = np.random.default_rng(3); rough = np.repeat(g.uniform(-1, 1, 45), 2) + g.uniform(-.5, .5, 90); way = lambda a, at: np.abs((np.degrees(a) - at + 180) % 360 - 180)
    def top(a):
        r = np.interp(np.degrees(a) % 360, np.arange(90) * 4, rough)
        if state == 'damaged': h = np.minimum(27.2 + 13 * step(24, 48, way(a, -29)) ** .7, 36.2 + 4 * step(4, 17, way(a, 133))); return h + 1.5 * r * (h < 39.4)
        h = 25.6 + 14.4 * np.clip((way(a, -21) - 9) / 47, 0, 1) ** .8 - 2.6 * step(13, 5, way(a, 136)) - 2.6 * step(12, 6, way(a, 70)); return h + 1.7 * r * (h < 39.4)
    return None if state == 'whole' else top

def tower(b):
    M, at, cols, hit, ruin = TILT[b.state], put((X, Y, 0), UP), 40, b.state == 'damaged', b.state == 'ruin'; skin, a = own(wound(weathered if not ruin else smoked, *TOWER)), np.radians(np.arange(16) * 22.5); top = breach(b.state)
    def foot(c): steel(rgb(206, 204, 196), .2)(c); k = np.abs((c.t / (2 * np.pi * 11.4 / 16)) % 1 - .5) * 2 * np.pi * 11.4 / 16; c.lay(step(1.3, 1.1, k) * band(13.9, 15.6, c.z, .1) * (np.abs(c.N[:, 2]) < .8), DARK * 1.3); joints(c, (2 * np.pi * 11.4 / 16, c.t, 0), dark=.2)
    lo = 16.1 if not b.nuclear else 16.65; b.round([(13, 11.75), (lo + .2, 11.2), (lo + .2, 10.9)], at, wound(foot, *TOWER), cols); b.round([(lo, 11.1), (17.7, 10.65), (17.7, 9.9), (17.6, 9.9)], at, army, cols); b.round([(17.5, 10), (18, 9.9), (18, 8)] if not b.hurt else [(17.5, 10), (18, 9.9), (17.2, 9.3), (14, 8.6), (13.2, 0)], at, heavy() if not b.hurt else heavy(CONCRETE_ * .4, None), cols); struts = [(t, t + s * math.radians(11.25)) for t in a for s in (1, -1)]
    if not b.hurt: b.round([(17.9, 8), (21, 8)], at, DARK, 24, w=0); b.rods([(ring(t, 9.35, 17.9), ring(u, 8.75, 20.9)) for t, u in struts], .36, CONCRETE_)
    else:                                                                # the struts of its foot have given way: where it has sunk they stick out, on the high side some still reach it
        g = np.random.default_rng(8); stumps = []
        for t, u in struts:
            e = V(*to_(M, ring(u, 8.2, CRUSHED + .3))); f = V(*ring(t, 9.35, 17.9))
            if e[2] > 19.2 and g.uniform() < .62: stumps.append((f, e))
            elif g.uniform() < .8: stumps.append((f, f + V(math.cos(u) * g.uniform(-.6, 1.4), math.sin(u) * g.uniform(-.6, 1.4), g.uniform(1.2, 2.8))))
        b.rods(stumps, .36, CONCRETE_ * .8); b.heap((X + .5, Y - 2.4, 14.6), (8.2, 6.6), 4.6, heavy(rgb(96, 88, 76), None)); debris(b, (X + 1, Y - 8.4, 17.4), (6, 1.6), 14, (.8, 2.), heavy(rgb(150, 140, 120), None), 4)
    b.on('body', lean=M); low = CRUSHED if b.hurt else SHELL[0][0]; form = SHELL if not b.hurt else [(CRUSHED, 8.4)] + [q for q in SHELL if q[0] in (25.5, 31, 36, 39.4)]
    shell(b, (X, Y, 0), form, .8, skin, own(mouth) if not b.hurt else own(sooted), top, cols if not b.hurt else 54, rgb(176, 166, 146) if b.hurt else None); b.floor([ring(t, 7.4, low)[:2] for t in np.radians(np.arange(0, 360, 20))], low + .9, DARK)
    for t in np.radians((0, 90, 180, 270) if not b.hurt else (90, 180)): b.round([(0, .45), (.5, .45), (.9, .25), (.95, 0)], put(ring(t, 6.56, 39.3), UP), lambda c: (c.lay(c.all, rgb(214, 40, 28)), np.add(c.glow, V(1, .12, .06), out=c.glow)), 8, w=.05, fine=.6)
    if hit:                                                              # bare iron across the breach, as its builders laid it, bent by the blow
        bar_ = lambda t0, h0, t1, h1, out, sag=0.: b.tube([ring(math.radians(t0 + (t1 - t0) * k), np.interp(h0 + (h1 - h0) * k, *zip(*SHELL)) - .4 + out * k * k, h0 + (h1 - h0) * k - sag * math.sin(k * np.pi)) for k in np.linspace(0, 1, 6)], .23, RUST * .55, 5, fine=.5)
        bar_(-76, 36.9, 18, 35.7, .3, 1.5); bar_(-71, 33.4, -36, 31.6, 1.8); bar_(13, 32.8, -12, 33.6, 1.5); bar_(-65, 30.3, 4, 30.9, -.4, .9); bar_(-52, 27.4, -47, 37.6, .6); bar_(-24, 27, -30, 34.2, 2.1); bar_(-9, 28, -5, 31.8, -1.2)
    if b.hurt:
        skin_ = heavy(rgb(158, 148, 128), None); torn_iron(b, brink((X, Y, 0), form, .8, top, (-66, -60, -2, 6, 11, 128, 136) if hit else (-64, -57, -49, -40, -27, -18, -6, 5, 14, 24, 33, 60, 66, 136), 54), 2.3); b.on('body')
        debris(b, ring(math.radians(-25), 10.3, 18), (.9, 2.4), 8, (.8, 1.8), skin_, 5); debris(b, (-3.4, 3.4, 13.3), (2, 2.8), 10, (1, 2.2), skin_, 7)
        if ruin: b.heap((X, Y + .6, 15.6), 6.6, 3.4, heavy(rgb(110, 100, 86), None)); debris(b, (X, Y, 17.6), 6, 17, (1.2, 3.6), skin_, 9, 1.6); debris(b, ring(-.2, 13, 13.3), (1.8, 6), 10, (1, 3), skin_, 11); debris(b, (4.5, 15, .6), (2.4, 9), 13, (1.3, 3.6), skin_, 12, 1.); b.heap((4.4, 18, .2), (2.8, 6), 1.6, heavy(rgb(150, 138, 114), None))


# ---------------------------------------------------------------- the block below it
def star_wall(c): heavy(rgb(232, 220, 190) * 1.18, (8.4, 9), 13.8, 5, .6)(c); c.col = c.col * (1 - .16 * step(10.5, 8, c.z))[:, None]; c.lay((c.N[:, 0] < -.5) * step(.08, -.08, star(-c.y + 4.5, c.z - 11, 1.9)), rgb(176, 52, 38))
# What is left of the railing: (side, from, to (0 to 1 along it), bays, how far it leans out over the wall in degrees)
RAILS = {'whole': [(i, 0, 1, 4, 0) for i in range(4)],
         'damaged': [(0, .25, .5, 1, 11), (0, .5, .74, 1, 62), (0, .78, 1, 1, 6), (1, 0, .25, 1, 16), (1, .25, .5, 1, 34), (1, .5, 1, 2, -7), (2, 0, 1, 4, 0), (3, 0, .5, 2, 0), (3, .5, .75, 1, 18)],
         'ruin': [(0, .48, .74, 1, 48), (0, .76, 1, 1, 9), (1, 0, .24, 1, 30), (1, .5, .74, 1, 70), (1, .76, 1, 1, 8), (2, 0, .25, 1, 0), (2, .5, 1, 2, 14), (3, 0, .5, 2, -8), (3, .5, .75, 1, 25)]}
def block(b):
    low, high, k = area_(-25.2, 1.6, -2.2, 26.2), area_(-24.4, .8, -1.4, 25.4), b.state; gone = {'whole': [], 'damaged': [(-24.4, -1.4, 5.2, 9.2), (-8.4, -1.6, 4.6, 9.2)], 'ruin': [(-24.4, -1.4, 6, 5.4), (-6.4, -1.6, 5.2, 8.6), (.8, 8, 4.4, 9)]}[k]
    b.walls(low, (-2, 8.2), 1.3, lean=.3, paint=rubble(FOOT * 1.1), inside=DARK * 1.6, bites=[(x, y, r * .8, h - 2.4) for x, y, r, h in gone[:1]] if k == 'ruin' else ()); coping = heavy(CONCRETE_ * .92, None); torn = runs(area_(-24.95, 1.35, -1.95, 25.95), [(x, y, r * .95) for x, y, r, _ in gone[:1]]) if k == 'ruin' else None
    b.walls(area_(-24.95, 1.35, -1.95, 25.95), (7.6, 8.5), 1., paint=coping) if torn is None else [b.walls(q, (7.6, 8.5), 1., paint=coping, closed=False) for q in torn]
    b.walls(high, (8, 13.9), 1.2, [lamplit(i, q, 2.4, 9.8, 12.6, (1, 1)) for i, q in ((0, 3.4), (0, 6.4 if b.state != 'ruin' else 7.8), *([(0, 10.4)] if b.state == 'ruin' else []), (1, 20.4), (1, 23.4), (2, 3.4), (2, 6.4), (3, 3.4), (3, 6.4))], gone, paint=star_wall, inside=heavy(CONCRETE_ * .4))
    plate = area_(-23.5, -.1, -.5, 24.5); b.floor(bitten(plate, [(x, y, r + .4) for x, y, r, _ in gone]) if gone else plate, 13.1, heavy(CONCRETE_ * .8, (6, 6))); skin_ = heavy(rgb(158, 148, 128), None)
    if gone:
        b.floor(area_(-23.6, .2, -.9, 13), 8.3 if k == 'damaged' else 3.5, rgb(40, 35, 31)); torn_iron(b, torn_top(high, (8, 13.9), gone, 1.2)[::2], 2.4, 5); b.heap((-22.2, -4, .3), (3.6, 2.6), 1.5, heavy(rgb(150, 138, 114), None)); debris(b, (-21, -4.6, .6), (4.2, 3), 14 if k == 'damaged' else 18, (1.2, 3), skin_, 3, 1.2)
        debris(b, (-14.6, -3.2, 4.2), (2.4, .9), 4, (.9, 2), skin_, 14, .2); debris(b, (-7, -4, .5), (2.6, 1.5), 9, (.9, 2.2), skin_, 19, .6); debris(b, (-2, -6.2, .5), (4, 2), 10, (.8, 2.), skin_, 16)
    corners = [(-24.0, -1.), (.4, -1.), (.4, 25.), (-24.0, 25.)]; way = lambda i, t: V(*corners[i]) + (V(*corners[(i + 1) % 4]) - V(*corners[i])) * t; z = (13.8, 18.6)
    for i, t0, t1, bays, lean in RAILS[k]:
        p, q = way(i, t0), way(i, t1); F = along((*p, z[0]), (*q, z[0])); b.on('body', lean=F @ put(turn=about('x', lean)) @ np.linalg.inv(F)); lattice(b, p, q, z, bays)
    b.on('body')
    for i in range(4):                                                   # the signs: when hit those in front hang askew, half over the wall
        p, d = way(i, .5), unit(way(i, 1) - way(i, 0)); out = V(d[1], -d[0]); at, face_ = (V(*p, 16.2), V(*out, 0)) if not b.hurt or i > 1 else {'damaged': ((V(-13.2, -2.4, 14.3), V(.2, -1, .5)), (V(1.5, 11.4, 14.9), V(1, -.25, .45))), 'ruin': ((V(-13.5, -3.2, 10.4), V(-.3, -1, .7)), (V(1.6, 15.4, 12.6), V(1, -.35, .4)))}[k][i]
        if k != 'ruin' or i != 3: star_disc(b, along(at, at + face_), 2.)
    if gone: b.on('body', lean=put((-22, -6.4, .4), turned(('x', -38), ('z', 7)))); lattice(b, (-3.2, 0), (3.2, 0), (0, 4.8), 1); b.on('body')           # it has come down and leans on the wall
    for i, (x, y, t) in enumerate(((-22.2, .8, 45), (-1.4, .8, 135), (-1.4, 23.2, 225), (-22.2, 23.2, 315))):
        if not b.nuclear and not (gone and i == 0): flood(b, (x, y, 13.1), t, 50)
    b.box((-18.2, -11.3), (-4.4, -1.8), (-.5, 4.1), steel(GREEN), w=.4)


# ---------------------------------------------------------------- the control house
# Its roof: thrown askew when hit, and in ruins it lies on what is left of the walls
ROOF_ = {'whole': np.eye(4), 'damaged': moved((16.3, 14.2, 15), (16.3, 14.1, 15.1), ('x', -2.5), ('y', 2.5), ('z', 5)), 'ruin': moved((16.3, 14.2, 15.3), (16.3, 14.2, 8.7), ('x', -4), ('y', 5), ('z', 5))}
SUNK = moved((16.3, 14.2, 15.3), (16.3, 14.2, 8.7), ('x', -4), ('y', 5))  # in ruins its walls have gone down with the roof: so they end below it everywhere
def house(b):
    x, y, k = (9.4, 23.2), (6.8, 21.7), b.state; ruin = k == 'ruin'; T = ROOF_[k]; down = SUNK if ruin else np.eye(4); stone = rubble(FOOT * .95, (2.5, 1.5)); panes = lamplit(2, 7.2, 10.8, *((4.4, 11) if not ruin else (8.2, 12.4)), (5, 1)) if k != 'damaged' else lamplit(2, 8.9, 7, 4.4, 11, (3, 1)); wood = lacquer(rgb(92, 52, 38)); black = rgb(44, 38, 34)
    b.on('body', lean=down); b.walls(area_(x[0] - .7, x[1] + .7, y[0] - .7, y[1] + .7), (-1 if not ruin else 5, 14.3), 1.3, [panes], {'whole': (), 'damaged': [(23.9, 22.4, 3.6, 9.6)], 'ruin': [(23.9, 6.1, 6.2, 9.6), (8.7, 22.4, 3, 11)]}[k], lean=.6, paint=stone, inside=heavy(CONCRETE_ * .4), trim=lacquer(rgb(96, 66, 48)))
    b.on('body', lean=down @ tip_((24.4, 14.2, 7), ('y', 3), ('x', 4)) if ruin else None); b.walls([(24.5, 10.3), (24.5, 18.3)], (-.5 if not ruin else 5, 13.5), .9, [gate(0, 4, 5.8, .5 if not ruin else 6, 12.2, GREEN * 1.22, 1 if not b.hurt else .62)], closed=False, paint=steel(rgb(146, 142, 132) * (1 if not b.hurt else .75), .25)); b.on('body')
    M, size, torn = {'whole': (put(), (7.6, 6.4), 0), 'damaged': (put((.3, -.7, 0), about('z', -9)), (7.6, 6.4), .42), 'ruin': (put((-.6, -4.6, .25), about('z', 15)), (7.6, 5.4), .85)}[k]; banner(b, on_wall((16.3, 6.15 if not ruin else 5.9, 9.6 if not ruin else 6.4), (0, -1)) @ M, *size, torn)
    if ruin: [b.rod(a, e, .55, lacquer(rgb(120, 42, 34)), 8) for a, e in (((9.6, 7, 4.5), (8.2, 5.4, 9.8)), ((23, 7.2, 3), (26, 4.9, 5.2)), ((9.6, 21.4, 5), (8.9, 22.4, 8.2)))]
    b.on('body', lean=T); pagoda(b, x, y, 15.3, 3.6, over=1.1, holes={'whole': (), 'damaged': [(19.3, 11.6, 3.9)], 'ruin': [(18.6, 12.4, 5.2), (23.4, 7.4, 4.6)]}[k], n=9 if not b.hurt else 19, knob=not ruin)
    [lantern(b, (px, py, 15.2)) for i, px in enumerate((9.0, 23.6)) for j, py in enumerate((6.4, 22.1)) if not ruin or j]; b.on('body')
    if b.hurt:
        b.floor(area_(x[0] + .5, x[1] - .5, y[0] + .5, y[1] - .5), 13.4 if not ruin else 5.4, black)
        b.on('body', lean=T); b.rods([((16.4, q, 18.2), (23.4, q + (q - 14.2) * .3, 15.4)) for q in (9.2, 11.1, 13.2)] + ([((16.6, 9.4, 17.4), (22.6, 8, 15.3)), ((14, 7.2, 15.6), (25.6, 5.4, 14.6))] if ruin else []), .34, wood); b.on('body')
        if ruin: b.heap((16.5, 13.6, 5), (5.8, 5.8), 2.6, heavy(rgb(70, 62, 54), None)); debris(b, (18.5, 11.5, 6.6), 5, 11, (1.2, 3.), tiled(ROOF * .55), 6, 1.4); b.rods([((18, 12, 6), (27, 8.4, 7.4)), ((20, 9.5, 5.4), (25.4, 4.6, 10.4)), ((14.5, 13, 7), (19, 9, 14.4))], .42, black); debris(b, (25.3, 6, .6), (1.3, 3.2), 9, (1.2, 3), heavy(rgb(150, 140, 120), None), 8, .8); b.heap((24.8, 6.2, .2), (1.8, 2.8), 1.4, heavy(rgb(140, 126, 104), None))
        debris(b, (25.2, 12, .5), (1.4, 4), 9, (.8, 1.9), tiled(), 4); debris(b, (15, 4.9, .9), (4, .9), 7, (.8, 1.8), tiled(), 13)
    if b.nuclear: stacks(b); b.hurt or b.mast((14.2, 12.4, 17.6), 11, .28)
    elif k == 'whole': b.mast((16.3, 14.2, 19.5), 9.2, .3); b.mast((14.2, 12.4, 17.6), 7, .25)
    elif k == 'damaged': b.on('body', lean=moved((16.3, 14.2, 18), (16.3, 14.4, 18.2), ('x', -13), ('y', 4))); b.mast((16.3, 14.2, 19.5), 9.2, .3); b.on('body'); b.tube([(13.8, 12.6, 17), (13.5, 12.2, 19.4), (12, 10.8, 21), (10.6, 9, 20.4)], .24, IRON * 1.5, 6)
    else: b.tube([(13.4, 15.6, 9.8), (13.2, 15, 14), (12.4, 13.2, 18.4)], [.3, .26, .18], IRON * 1.5, 6)


# ---------------------------------------------------------------- vessels, pipes, the turbine hall
def works(b):
    k = b.state; ruin = k == 'ruin'; b.box((3.8, 19.4), (-2.2, 4.6), (-.5, 1.3), heavy(CONCRETE_ * .8, None))
    def ball(c):
        """Green paint that has gone dark and green in patches, with rust below the band and the neck."""
        t = np.arctan2(c.c, c.b); run = cloud(np.c_[np.cos(t) * 5, np.sin(t) * 5, c.a * .3], 1., 7, 2); steel(rgb(130, 158, 90), .15)(c); c.col = mix(c.col, rgb(194, 204, 150), .42 * step(.35, .95, c.LN[:, 0])); c.lay(.6 * step(.52, .68, cloud(c.L, .34, 9, 3)), rgb(84, 98, 54)); c.lay(.5 * step(.54, .7, run) * step(6, 5, c.a), rgb(74, 84, 50))
        rust = np.maximum(step(3.2, 1.6, c.a) * (c.a < 3.3), step(5.4, 3.6, c.a) * (c.a > 3.3)) * step(.5, .66, cloud(np.c_[np.cos(t) * 4.4, np.sin(t) * 4.4, c.a * .22], 1., 13, 2)); c.lay(.72 * rust, rgb(116, 82, 54)); c.lay(.6 * step(.6, .72, cloud(c.L, .6, 21, 2)), rgb(98, 76, 50)); c.lay(band(3.1, 3.5, c.a, .05), BLACK_)
    places = [7.5, 15.2]; form = [(1.2, 1.7), (1.7, 2.45), (2.6, 3.0), (3.6, 3.05), (4.7, 2.6), (5.5, 1.7), (5.8, 1.1), (6.4, 1.1), (6.4, 0)]; tipped = moved((7.5, 1.5, 1.2), (7.3, 1.2, .9), ('x', 13), ('y', -9)); aside = moved((15.2, 1.5, 1.2), (15.6, .4, 1.1), ('x', 15), ('y', 8)) if ruin else np.eye(4); stand = {'whole': [put()] * 2, 'damaged': [tipped, put()], 'ruin': [put(), aside]}[k]; b.round(form, [M @ put((x, 1.5, 0), UP) for x, M in zip(places, stand)][ruin:], ball, 20, w=.12, fine=1.2)
    if ruin: shell(b, (7.5, 1.5, 0), form[:5], .3, wound(lambda c: (steel(rgb(84, 98, 58), .6)(c), c.lay(band(3.1, 3.5, c.z, .05), BLACK_)), 7.5, 1.5), RUST * .5, lambda a: 4.1 + .9 * np.sin(a * 2 + 1) + .5 * np.sin(a * 5), 28); b.floor([(7.5 + 2.6 * math.cos(t), 1.5 + 2.6 * math.sin(t)) for t in np.radians(np.arange(0, 360, 30))], 2.4, rgb(54, 60, 36))
    pale = steel(STEEL_, .5); b.pipe([to_(stand[1], (15.2, 1.5, h)) for h in (6.3, 9)], .75, pale, 9)
    if k == 'whole': b.pipe([(7.5, 1.5, 6.3), (7.5, 1.5, 9)], .75, pale, 9); b.pipe([(1, 1.5, 9), (16, 1.5, 9)], .8, pale, 9)
    elif k == 'damaged': snapped(b, [to_(tipped, (7.5, 1.5, h)) for h in (6.3, 8.4)], .75, pale); snapped(b, [(1, 1.5, 9), (3.6, 1.6, 8.9), (6.2, 2.4, 7.9)], .8, pale); snapped(b, [(16, 1.5, 9), (12, 1.7, 9.2), (10.2, 2.6, 8.7)], .8, pale)
    else: snapped(b, [(1, 1.5, 9), (4.2, 1.5, 8.7), (5.4, 1.1, 7.2)], .8, pale)
    b.pipe([(9.5, 14, 5), (.5, 14, 5)], .75, pale, 9)
    for y, x0, x1, x2 in ((-9.3, -16, 16.9, -7.2), (-7, -13.7, 19.2, -5.4)):
        if not b.hurt: plumbing(b, [(x0, -4, 2.5), (x0, y, 2.5), (x1, y, 2.5), (x1, -18.4, 2.5)], .8, None, [(x, y, 0) for x in (-7.5, .8, 9)]); continue
        far = 4.6 if not ruin else 9.8; near = x2 + 5 if not ruin else x2; end = -18.4 if not ruin else -14.2
        plumbing(b, [(x0, -4, 2.5), (x0, y, 2.5), (near - 2, y, 2.5), (near, y + .3, 3.2)], .8, pale, [(-7.5, y, 0)] if near > -6 else [], True); plumbing(b, [(far, y - .5, 1.9), (far + 2, y, 2.5), (x1, y, 2.5), (x1, end, 2.5 if not ruin else 1.5)], .8, pale, [(9, y, 0)] if not ruin else [], True)
    if b.hurt: snapped(b, [(-.6, -8.8, 1.3), (3.8, -11.4, 1.3)], .8, pale); debris(b, (2.5, -8.5, .5), (4, 2.5), 8, (.7, 1.6), heavy(), 15)
    if ruin:                                                             # long pipes, thrown across the yard
        burnt = steel(rgb(120, 114, 106), .8); snapped(b, [(-13.5, -13.6, 1.2), (-1.5, -8.4, 3.6), (8, -4.8, 5.), (15.8, -2.9, 6.9)], .85, burnt); snapped(b, [(-5.5, -17.4, 1.2), (3.5, -13.2, 1.3), (11.2, -12.6, 2.4), (12.4, -11.6, 6.6)], .8, burnt)
    [b.box((x - .5, x + .5), (-10.5, -5.8), (-.5, 1.8), heavy(CONCRETE_ * .85, None), turn=turned(('z', t))) for x, t in zip((-7.5, .8, 9), (0, 0, 0) if k == 'whole' else (0, 16, -9) if not ruin else (-24, 30, 12))]
    b.box((13, 23.5), (-33.5, -10.8), (-.5, 1.3), heavy(CONCRETE_ * .76, (5, 5))); dark = steel(rgb(72, 72, 74), .2); rib = steel(rgb(104, 104, 104), .2); H = moved((18.2, -22.5, 1), (17.4, -22.4, 1.1), ('x', -13), ('y', 9), ('z', 31)) if ruin else np.eye(4); b.on('body', lean=H)
    b.walls(area_(13.8, 22.6, -25.9, -18.7), (1 if not ruin else -1, 5.4), 1, paint=dark); since = len(b.pieces); barrel(b, (18.2, -26.1, 4.8), (18.2, -18.5, 4.8), 4.8, 10, 18, dark); hole = [(*to_(H, q[:3]), q[3]) for q in {'whole': [], 'damaged': [(17.2, -24, 9.2, 3.4), (22, -20.6, 7.6, 1.9)], 'ruin': [(15.6, -23.6, 8.8, 4.6), (21, -20, 8.6, 2.2)]}[k]]; hole and pierce(b, since, hole)
    for i, q in enumerate((-25.9, -24, -22.1, -20.2, -18.7)):
        since = len(b.pieces); b.vault((18.2, q - .35, 4.8), (18.2, q + .35, 4.8), 5.15, 5.15, rib) if not (b.hurt and i in ((1, 2) if ruin else (1,))) else b.tube([(18.2 + 4.9 * math.cos(t), q + (i - 1.5) * .8 * math.sin(t), 4.8 + (4.9 - (1.6 if t > 1.6 else 0)) * math.sin(t)) for t in np.linspace(0, np.pi, 11)], .4, rib, 5); hole and k == 'damaged' and pierce(b, since, [(*hole[0][:3], 1.8)])
    b.add([panel(on_wall((18.2, -26.12, 4.8), (0, -1)), [(4.8 * math.cos(t), 4.8 * math.sin(t)) for t in np.linspace(0, np.pi, 17)])], dark)
    if b.hurt: b.floor(area_(14.4, 22, -25.4, -19), 5, rgb(44, 40, 38)); b.round([(0, 0), (.3, 1.7), (5, 1.7), (5.3, 0)], put((18.2, -25, 6), LEFT), steel(rgb(120, 110, 96), .5), 12)
    porch = heavy(CONCRETE_ * (1 if not ruin else .62), None); b.walls(area_(15, 21.6, -27.2, -25), (1 if not ruin else -1, 6.4), .8, [door(0, 3.3, 4.2, 1.4, 5.4, BLACK_ * (1 if not ruin else .5), 'roller' if not ruin else 'plain')], bites=[(21.6, -27.2, 4.2, 1.6)] if ruin else (), paint=porch); b.box(*(((14.7, 21.9), (-27.5, -25), (6.2, 6.9)) if not ruin else ((14.7, 19.3), (-28.5, -26), (5.1, 5.8))), porch, turn=turned(('y', 14)) if ruin else None); b.box((15.2, 21.4), (-19, -17.6), (1, 5.6), heavy(CONCRETE_, None)); b.on('body')
    if b.hurt: debris(b, (15, -28.5, 1.3) if not ruin else (15, -18, 1.4), (3, 2.4), 9, (.8, 2), dark, 9)
    def drum(c): c.lay(c.all, rgb(226, 178, 44), .6); blotch(c, 1.05, .82, .4, 5); c.lay(.5 * step(.56, .72, cloud(c.P, .6, 8, 2)), rgb(146, 94, 50)); c.lay(band(1.0, 1.45, c.a, .05), BLACK_); c.lay(.5 * band(.3, .5, c.a, .05) + .5 * band(1.95, 2.15, c.a, .05), BLACK_)
    lie = lambda x, y, turn, z=1.3, up=0: put((x, y, z + .78), turned(('y', up), ('z', turn))); drums = {'whole': [put((x, y, 1.3), UP) for x, y in ((14.6, -32.2), (16.4, -32.4), (15.5, -30.7), (18.2, -32.3))], 'damaged': [put((14.6, -32.2, 1.3), UP), put((16.3, -32.5, 1.4), turned(('y', -76), ('z', 40))), lie(18.6, -31, 25), lie(10.2, -30.4, -50, .5)], 'ruin': [lie(13.9, -32, 70), lie(20.8, -30.6, 15), lie(9, -32.6, -35, .5), lie(3.2, -29.4, 100, .5), lie(21.8, -15.2, 60, 1.3, -24)]}[k]
    b.round([(0, .78), (2.4, .78), (2.4, 0)] if not b.hurt else [(0, 0), (0, .78), (2.4, .78), (2.4, 0)], drums, drum if not ruin else lambda c: (drum(c), np.multiply(c.col, .62, out=c.col)), 12 if not b.hurt else 9, w=.1 if not b.hurt else 0, fine=.8)


# ---------------------------------------------------------------- the line
def line(b):
    """Two gantries, the cables, the transformer. Broken they lean so that the game's lamps still sit on the ends of their arms and legs."""
    iron, k = steel(BLACK_, .15), b.state; ruin = k == 'ruin'; stand = heavy(CONCRETE_ * .9, None); b.box((-24.4, -20.6), (-25.4, -18.5), (-1, 1.2), stand); [b.box((-11.4, -8.6), (y - 1.4, y + 1.4), (-1, 1.3), stand) for y in (-17.6, -26.4)]
    tip = lambda p, *turns: moved(p, p, *turns); up = np.eye(4); first, second = (tip((-22.5, -22, 0), ('x', -20), ('y', -2)), tip((-10, -22, 0), ('x', -19))) if ruin else (up, up); legs = (first, first if k != 'damaged' else tip((-22.5, -20.2, 0), ('x', -10)))
    arm, short = {'whole': (up, up), 'damaged': (tip((-22.5, -26, 21.4), ('x', -15)), tip((-10, -26, 14.5), ('x', -11))), 'ruin': (first @ tip((-22.5, -22, 21.4), ('x', 12), ('z', -27)), put((.9, -.8, -1.3)) @ second @ tip((-10, -22, 14.5), ('x', -15)))}[k]; ends, far = {'whole': ((-16.6, -27.3), (-16.6, -27.3)), 'damaged': ((-15.2, -27.3), (-16.6, -27.3)), 'ruin': ((-14.4, -27.3), (-18.2, -27.3))}[k]; at = lambda M, *p: V(*to_(M, p))
    for y, M in zip((-23.7, -20.2), legs): b.on('body', lean=M); b.box((-23.1, -21.9), (y - .5, y + .5), (.5, 27), iron, top=.1)
    b.on('body', lean={'whole': up, 'damaged': tip((-22.5, -23.6, 25.6), ('x', -24))}.get(k, first @ tip((-22.5, -23.6, 25.6), ('x', -16)))); b.box((-22.9, -22.1), (-23.4, -20.5), (24.8, 26.2), army); b.on('body'); b.rods([(at(legs[0], -22.5, -23.7, z), at(legs[1], -22.5, -20.2, z + 3.6)) for z in ((4, 8, 12, 16) if k == 'whole' else (4, 12))], .22, iron)
    b.on('body', lean=arm); b.box((-23, -22), (-28.3, ends[0] + 1), (20.9, 21.8), iron); [insulator(b, (-22.5, y, 21.7), .8, 1.7) for y in ends]
    for y in (-17.6, -26.4): b.on('body', lean=second); b.box((-10.6, -9.4), (y - .5, y + .5), (.5, 14.6 if k != 'damaged' or y < -20 else 12.9), iron, top=.1)
    b.on('body', lean=short); b.box((-10.5, -9.5), (-29.9, far[0] + 2.5), (14, 14.9), iron); [insulator(b, (-10, y, 14.8), .8, 1.7) for y in far]; b.on('body')
    one, two = [at(arm, -22.5, y, 23.2) for y in ends], [at(short, -10, y, 16.3) for y in far]; foot = [(4.9, -21, 5.3), (4.9, -23.5, 5.3)]
    def fins(c): steel(rgb(112, 120, 108), .2)(c); c.col = c.col * (1 - .45 * ridges(np.where(np.abs(c.N[:, 0]) > .5, c.y, c.x), 1.1) * (np.abs(c.N[:, 2]) < .5))[:, None]
    b.box((3.5, 9), (-24.6, -19.9), (-.5, 3.7), fins); b.box((4.2, 8.3), (-23.9, -20.6), (3.5, 4.2), iron) if not ruin else b.box((4.2, 8.3), (-23.9, -20.6), (4.2, 4.8), iron, turn=turned(('x', 14), ('z', 20))); ruin or b.tank((6.9, -23.6, 5), (6.9, -20.9, 5), .8, steel(), 12); [insulator(b, (4.9, y, 4.1), .55, 1.3, 2) for y in (-23.5, -21)]
    wire(b, one[1], two[1], .8); wire(b, two[1], foot[1], .9)
    if not b.hurt: wire(b, one[0], two[0], .8); wire(b, two[0], foot[0], .9); wire(b, (-22.1, -22, 21.4), (-10, -22, 14.9), .8, .2, paint=BLACK_); wire(b, (-10, -22, 14.9), (6.9, -22.2, 5.8), .9, .2, paint=BLACK_)
    else:                                                                # one cable is torn: it hangs from each side down to the ground
        p = two[0]; b.tube([p, p + (.9, .2, -3.4), p + (1.3, .3, -8), (p[0] + 1.6, p[1] + .8, .8), (p[0] + 4, p[1] + 1.6, .75), (p[0] + 5.4, p[1] + .4, .75)], .26, rgb(196, 194, 186), 4, fine=.4); p = one[0]; b.tube([p, p + (.7, .1, -4), p + (.9, .3, -12), (p[0] + 1.4, p[1] + .6, .8), (p[0] + 4.4, p[1] - 1, .75)], .26, rgb(196, 194, 186), 4, fine=.4)
    for x in (-20.2, -14.4): b.grille((x - 2, x + 2), (-32.4, -29.4), .5, 5, IRON)

def ground(state): return lambda c: (worn(c, 1 if state != 'ruin' else .45), [scorch(c, *q, seed=i + 3) for i, q in enumerate(BURNS[state])])
def worn(c, sign=1):
    """Worn grey concrete, a road of darker plates, the border round the line, the sign for radiation before the block (sign: how much is left of it)."""
    heavy(rgb(130, 122, 104), (10.4, 8.7), None, 8)(c); blotch(c, 1.16, .76, .12, 6, .9); blotch(c, 1.08, .88, .45, 16, .8); c.lay(.3 * band(-16.6, -11.2, c.y, .3), rgb(112, 102, 84)); dashes(c, (-24.4, -5.2), (-33.8, -12.6)); trefoil(c, c.x - 8.4, c.y + 30.2, 3., (.55 + .35 * step(.38, .6, cloud(c.P, .4, 12, 2))) * (1 if sign == 1 else 1.3 * step(.52, .46, cloud(c.P, .33, 15, 2))))
    plate = np.maximum(np.abs(c.x + 2.6) / 2.9, np.abs(c.y + 22) / 2.7); c.lay(.8 * step(1, .97, plate), rgb(186, 156, 62)); c.lay(.8 * band(.84, 1, plate), rgb(92, 84, 66))
    for x, y, r, k in ((-14, -28, 5, .34), (26, 14, 4, .2), (17, -29.5, 4, .2)): c.glow = c.glow + V(1., .84, .58) * (k * np.exp(-((c.x - x) ** 2 + (c.y - y) ** 2) / r ** 2))[:, None]              # by night: below the lamps of the line, the house and the hall
    for x, y, r in ((6, -22, 6), (18, -22, 9), (-10, 12, 17), (-15, -3, 4)): c.lay(.3 * step(r * 1.25, r * .7, np.hypot(c.x - x, c.y - y) + 3 * (cloud(c.P, .25, 31, 2) - .5)), rgb(84, 76, 62))


# ---------------------------------------------------------------- what only the nuclear general has
def ducts(b):
    """Four ribbed ducts that lead from the tower down into the block. When hit they are eaten full of holes, one is gone and one has lost its upper half."""
    def skin(c): way = np.arctan2((c.z - 13.2) / 12, (np.hypot(c.x - X, c.y - Y) - 6.6) / 6.2) / (np.pi / 2) * 11; steel(rgb(190, 172, 166), .15 if not b.hurt else .7)(c); c.col = c.col * (1 - .55 * step(.62, .9, ridges(way, 1)))[:, None]; c.lies -= .6
    coat = skin if not b.hurt else riddled(skin, 2.5, .72, 4, (.18, .42)); cut = {'whole': {}, 'damaged': {1: .62, 2: None}, 'ruin': {0: None, 1: None, 2: 1.15, 3: .5}}[b.state]
    for i, turn in enumerate((45, 135, 225, 315)):
        if cut.get(i, 0) is None: continue
        t, start = math.radians(turn), cut.get(i, 0); u = V(math.cos(t), math.sin(t), 0); n = 23 if not start else 15; q = np.linspace(start, np.pi / 2, n); path = np.array([V(X, Y, 13.2) + u * (6.6 + 6.3 * math.sin(s)) + V(0, 0, 12 * max(math.cos(s), 0) ** .9) for s in q]); b.tube(path, 1.75 + .38 * (np.arange(n) % 2), coat, 11, fine=.8 if not b.hurt else 1.1); foot = path[-1]; b.round([(-.3, 2.7), (.9, 2.7), (.9, 1.6)], put((foot[0], foot[1], 13.2), UP), heavy(CONCRETE_ * .8, None), 12, w=.15)
        if start: b.round([(-.5, 2.2), (.1, 2.3), (.1, 1.7), (-.4, 1.5), (-.4, 0)], along(path[1], path[0]), lambda c: (c.lay(c.all, rgb(150, 138, 130)), c.lay(step(1.85, 1.7, np.hypot(c.b, c.c)), DARK * .5)), 11, w=0)
def stacks(b):
    """Two chimneys with red rings on the roof of the house. When hit both lean, their paint is burnt off and holes are torn in them; in ruins one stump looks out of the roof and the other lies behind the vessels."""
    def skin(c): heavy(rgb(206, 204, 198), (9, 4))(c); [c.lay(band(lo, hi, c.a, .1) * (1 if not b.hurt else .75 * step(.64, .5, cloud(c.P, .5, 6, 2))), rgb(168, 74, 62)) for lo, hi in ((8.2, 10.4), (4.4, 6.2))]
    def burnt(high, c): c.a = c.c; c.t, c.s = np.arctan2(c.b, c.a * 0 + c.L[:, 0]) * 2.5, c.c; skin(c); blotch(c, 1.02, .6, .3, 9); c.lay(.85 * step(high - 6, high - .5, c.c + 3 * (cloud(c.P, .5, 3, 2) - .5)), SOOT); c.lay(.4 * step(.54, .7, cloud(np.c_[c.t * .8, c.c * .12, c.t * 0], 1., 4, 2)), rgb(128, 80, 56))
    torn = lambda high, i: lambda a: high - 1.1 + 1.2 * np.sin(a + 2.6 * i) + .7 * np.sin(a * 4 + i) + .5 * np.sin(a * 9); inner = rgb(40, 35, 32)
    for i, (x, y, z, r) in enumerate(((13.4, 20., 32, 2.2), (20, 16, 28.3, 2.9))):
        foot = 15.8; long = z - foot; form = [(0, r), (long * .5, r * .96), (long, r * .92)]; coat = riddled(lambda c: burnt(long, c), 2.7, .62, 7 + i, (.14, .38))
        if b.state == 'whole': b.on('body', lean=put((x, y, foot))); b.chimney((0, 0, 0), long, r, r * .92, skin, 20, lip=.15)
        elif b.state == 'damaged': b.on('body', lean=put(((13, 21), (19.8, 14.8))[i] + (foot - .6,), turned(('y', (6, 2)[i]), ('x', (11, -13)[i])))); shell(b, (0, 0, 0), form, .5, coat, inner, torn(long, i), 30, rgb(150, 140, 130), fine=1.2)
        elif i: b.on('body', lean=put((x, y, 7), turned(('y', 14), ('x', -6)))); shell(b, (0, 0, 0), [(0, r), (7.6, r * .95)], .5, coat, inner, torn(7.6, i), 30, rgb(150, 140, 130), fine=1.2)
        else: b.on('body', lean=put((5.1, 22.5, 2.3), turned(('x', 90), ('z', 7)))); shell(b, (0, 0, 0), [(0, r), (13, r * .93)], .5, coat, inner, torn(13, i), 30, rgb(150, 140, 130), fine=1.2)
    b.on('body')

def shade(b):
    """The simple body that throws the shadow, a little inside of all walls. What is broken open ends below its floor."""
    k = b.state; M, ruin = TILT[k], k == 'ruin'; b.casts(area_(-24, .4, -1, 25), (-1, 12.6)); casts_round(b, X, Y, [(12, 10.6), (17.4, 9.6)] + ([(17.5, 8), (21, 7.9)] if not b.hurt else []))
    casts_tower(b, X, Y, SHELL if not b.hurt else [(CRUSHED, 8.4)] + [q for q in SHELL if q[0] in (25.5, 31, 36, 39.4)], breach(k), M)
    b.casts(area_(9.8, 22.8, 7.2, 21.3), (-1, {'whole': 15, 'damaged': 13.1, 'ruin': 5}[k])); b.hurt or b.cast.append(solid([[(x, y, z) for x, y in area_(16.3 - w, 16.3 + w, 14 - w, 14 + w)] for z, w in ((15, 7.2), (18.6, .8))], 0))
    for x in (7.5, 15.2): casts_round(b, x, 1.5, [(0, 1.5), (3, 2.4), (5 if not ruin or x > 9 else 3.5, 1.4)], 8)
    H = moved((18.2, -22.5, 1), (17.4, -22.4, 1.1), ('z', 31)) if ruin else np.eye(4); b.casts([to_(H, (*p, 0))[:2] for p in area_(14.2, 22.2, -25.6, -18.9)], (-1, 4.9 if not ruin else 3.6)); b.hurt or b.cast.append(solid([[(18.2 + 4.3 * math.cos(t), y, 4.6 + 4.3 * math.sin(t)) for t in np.linspace(0, np.pi, 7)] for y in (-25.7, -18.9)], 0))
    ruin or b.casts(area_(15.3, 21.3, -26.8, -25), (-1, 6)); b.casts(area_(3.8, 8.7, -24.3, -20.2), (-1, 3.4)); b.casts(area_(-17.9, -11.6, -4, -2), (-1, 3.8))
    if not b.hurt: [b.casts(q, (2.1, 2.8)) for q in (area_(-15, 16.6, -9.7, -8.9), area_(-13, 18.9, -7.4, -6.6), area_(16.5, 17.3, -18, -9), area_(18.8, 19.6, -18, -7))]; b.casts(area_(1.6, 15.4, 1.1, 1.9), (8.5, 9.3)); [b.casts(area_(x - .4, x + .4, y - .35, y + .35), (-1, h)) for x, y, h in ((-22.5, -20.2, 26), (-22.5, -23.7, 26), (-10, -17.6, 14), (-10, -26.4, 14))]; b.casts(area_(-22.8, -22.2, -28, -16), (21, 21.6)); b.casts(area_(-10.3, -9.7, -29.6, -14.4), (14.1, 14.7))
    if b.nuclear and not b.hurt: [casts_round(b, x, y, [(12, r - .4), (h, r - .6)], 10) for x, y, h, r in ((13.4, 20, 31.5, 2.2), (20, 16, 27.8, 2.9))]; [casts_round(b, X + 12.6 * math.cos(t), Y + 12.6 * math.sin(t), [(12, 1.5), (19, 1.4)], 8) for t in np.radians((45, 135, 225, 315))]

def plant(state, nuclear=False):
    b = Building(heavy(), state, hidden=HIDDEN, pages=2); b.nuclear, b.soot = nuclear, list(BURNT[state]); b.look |= dict(bright={'whole': .88, 'damaged': .78, 'ruin': .82}[state], side=.9, deep=.28, dusty=.3 if state == 'whole' else .4); b.slab(PLOT, .5, 2, ground(state), fine=.9); block(b); tower(b); house(b); works(b); line(b); nuclear and ducts(b); shade(b); return b
def make(state='whole'): return plant(state)
