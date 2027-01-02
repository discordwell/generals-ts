# China's missile silo while it opens: the same house as silo_china.py, with its inside and with the parts that the game moves. The three pieces of the roof slide one after the other into the house behind; the arm of steel bars lifts the missile off its bed until it stands over the round table in the floor.
# whole, damaged, ruin: for the models in which the missile still lies and the roof is closed before they move; `whole_up` for the one that the game keeps with its roof open and the missile raised.
from buildings.silo_china import *

REPLACES = {'whole_up': ['nbnmissle_a2'], 'whole': kinds('', 'a2n a2s a2ns'), 'damaged': kinds('', 'a2d a2dn a2ds a2dns'), 'ruin': kinds('', 'a2e a2en a2es a2ens')}
PARTS = 'BOX19', 'NGON01', 'NGON27', 'ROCKET'                            # the arm, the axle behind it, the two rams, the missile with its fins
# Where the game has each part when the arm is up and when it lies: a place of it, and how far it has turned about X
UP, LOW = {'BOX19': (-20.22, -.87, 3.55), 'NGON01': (-11.17, 3.02, 37.13), 'NGON27': (-13.33, .58, 38.53), 'ROCKET': (-20.44, -6.28, 3.55)}, {'BOX19': (-20.22, -12.87, 3.55), 'NGON01': (-11.17, 20.7, -.34), 'NGON27': (-13.33, 22.1, 2.11), 'ROCKET': (-20.44, -12.87, 8.96)}
UPRIGHT = tank.UP                                                        # X of a round body looks up
TURNS = {'NGON27': 42.4}
def laid(part): return put(LOW[part], turned(('x', TURNS.get(part, -90)))) @ put(-V(*UP[part]))
STOWED = {'LINE38': ((-20.5, -17.11, 24.44), (0, -24.62, .28)), 'LINE37': ((-20.5, 6.36, 24.44), (0, -47.83, .69)), 'LINE13': ((-20.3, 29.86, 24.84), (0, -71.16, .94))}
SUNK = {'LINE38': (0, -24.62, -11.92), 'LINE37': (0, -48.03, -11.43), 'LINE13': (0, -71.65, -11.17)}        # in ruins they slide below the roof that has given way
def stowed(part, sunk=False): at, way = STOWED[part]; return put(V(*at) + V(*(SUNK[part] if sunk else way)), turned(('x', 25 if sunk else 0))) @ put(-V(*at))
AWAY = (0, 0, 260.)                                                      # so far off the roof and the arm are while the inside is shaded


# ---------------------------------------------------------------- the inside of the hall
field_mark = lambda c: step(.1, -.1, np.minimum(np.maximum(np.abs(c.x - AXIS) - .35, np.abs(c.y - 44.6) - 3.6), np.maximum(np.abs(c.x - AXIS) - 3.6, np.abs(c.y - 44.6) - .35)))         # a cross below the missile's head
def bed(c):
    """The floor: worn steel plates, the ring of yellow and black round the table, the field below the missile's head, trenches where the rams come out."""
    x, y = PAD; q = np.hypot(c.x - x, c.y - y); steel(rgb(150, 150, 138), .45)(c); joints(c, (8.2, c.x - AXIS, 4.1), (8.2, c.y, 2), dark=.28, wide=.24); blotch(c, 1.1, .8, .12, 5, .9)
    warned(c, band(8.9, 10.9, q, .08), np.degrees(np.arctan2(c.y - y, c.x - x)) / 12 * 4, 4); c.lay(step(8.9, 8.6, q), rgb(74, 74, 72)); c.lay(.6 * step(10, 5, q + 3 * (cloud(c.P, .3, 7, 2) - .5)), SOOT)
    field = np.maximum(np.abs(c.x - AXIS) - 6.4, np.abs(c.y - 44.6) - 5.6); c.lay(step(.05, -.05, field), rgb(146, 148, 138)); warned(c, band(-1.5, 0, field, .06), c.x + c.y, 3.8); c.lay(field_mark(c), COAL)
    for u in RAMS: ditch = np.maximum(np.abs(c.x - u) - 2.3, np.abs(c.y - 27.4) - 5.4); warned(c, band(0, 1.3, ditch, .06), c.x + c.y, 3.4); c.lay(step(.05, -.05, ditch), DARK * .7)
    c.lies -= .5
RAMS = -26.4, -13.2
def inside(b, rocket=True):
    k = b.state; x, y = PAD; b.floor(area_(-37.2, -3.8, -17.4, 53.2), 1.25, bed, fine=1.1); iron, dull = steel(rgb(150, 152, 148), .3), steel(rgb(88, 90, 88), .35)
    b.walls([(-3.8, -17.3), (-37.2, -17.3)], (1, 21.6), .4, closed=False, paint=DARK_STONE)
    # The round table: a ring, four feet, below it the pit for the flame; beside it both halves of the door that covers it
    b.round([(0, 7.9), (1.2, 7.6), (1.2, 6.2), (.15, 6.)], put((x, y, 1.2), UPRIGHT), iron, 20, w=.2); b.floor([(x + 6.1 * math.cos(t), y + 6.1 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 20, endpoint=False)], 1.45, DARK * .6, fine=.4)
    b.round([(0, 4.6), (.9, 4.4), (.9, 3.2), (0, 3.)], put((x, y, 2.6), UPRIGHT), dull, 14, w=.15); [b.box((3.4, 7.2), (-.7, .7), (1.5, 2.9), iron, at=[put((x, y, 0), turned(('z', t)))], w=0) for t in (45, 135, 225, 315)]
    for s in (-1, 1):
        o = [(s * (6.9 * math.cos(t)) * .82, 6.9 * math.sin(t)) for t in np.linspace(-np.pi / 2, np.pi / 2, 11)]; o = o if s > 0 else o[::-1]; M = put((x + s * 9.9, y, 1.3)); mid = x + s * 9.9
        def leaf(c, mid=mid): steel(rgb(176, 178, 170), .3)(c); u, v = (c.x - mid) / .82, c.y - y; q = np.hypot(u, v); warned(c, band(5.5, 6.7, q, .06), np.degrees(np.arctan2(v, u)) / 10 * 3.4, 3.4); c.lies += .2
        b.add(solid([[(*p, z) for p in o] for z in (0, 1.3)], .2), leaf, M)
    # Along the walls: cabinets, pipes, the lamps that turn red when it opens, on arms where the game has their light
    def box_(c): iron(c); up = c.N[:, 2] > .7; c.lay(up * step(1.55, 1.4, np.minimum(np.hypot(c.a, c.b - 2.1), np.hypot(c.a, c.b + 2.1))), DARK * 1.1); c.col = c.col * (1 - .4 * (~up) * band(3, 6.4, c.z, .1) * step(.35, .7, ridges(c.z, 1.1)))[:, None]; warned(c, (~up) * band(1, 2.6, c.z, .06), c.t + c.z, 3.2)
    for u in (-34.2, -6.8): b.box((u - 2.3, u + 2.3), (30.6, 39.6), (1, 7.6), box_, w=.25)
    for u, s in ((-36.3, 1), (-4.7, -1)): [b.pipe([(u, -12, z), (u, 29.8, z)], .7, colour, 6) for z, colour in ((9.4, iron), (11.6, steel(YELLOW * .92, .2)))]; [b.box((u - .8, u + .8), (v - .4, v + .4), (9.6, 14.5), dull, w=0, fine=.7) for v in (-8, 6, 20)]
    for u, v in ((-33.6, 47), (-33.6, 14)): b.round([(0, 2.5), (.9, 2.3), (.9, 1.7), (.3, 1.5), (.3, 0)], put((u, v, 1.2), UPRIGHT), lambda c: (dull(c), c.lay(step(1.6, 1.4, np.hypot(c.b, c.c)), DARK)), 10, w=0, fine=.8)
    for u, v, _ in LIGHTS_:
        for wall_ in (-37.2 if u < AXIS else -3.8,): beacon(b, (u, v, 21.6), wall_)
    # The bed on which the missile lies: two saddles
    for v in (31, 50): b.bar((AXIS - 5, v, 1), (AXIS + 5, v, 1), [(-.8, 0), (.8, 0), (.6, .9), (-.6, .9)], iron)
def arm(b):
    """Steel bars behind the missile, with two clamps round it; the axle; the rams."""
    x, y, z = UP['BOX19']; b.on('BOX19'); frame = steel(rgb(122, 140, 92), .3); girder(b, x, y, (z + .2, 64), (6.6, 2.8), 6.1, .32, frame); b.box((x - 3.8, x + 3.8), (y - 1.9, y + 1.7), (z, z + 1.6), BLACK_, w=.2)
    for h, r in ((22.8, 4.35), (54.4, 2.85)):                               # two narrow clamps of plain dark steel, clear of the ring and the fins in the army's colour
        for s in (-1, 1): b.box((x + s * (r + .25) - .25, x + s * (r + .25) + .25), (y - 5.4, y - 1.2), (h, h + .9), dull_, w=.1)
        b.box((x - r - .5, x + r + .5), (y - 1.6, y - .9), (h, h + .9), dull_, w=.1)
    b.on('NGON01'); u, v, h = UP['NGON01']
    a = np.radians(np.arange(6) * 60 - 90); o = np.c_[np.cos(a), np.sin(a)] * 4.4          # a block of six plates, a deep hole in each of its ends
    def block(c):
        """Worn steel plates, a black band at each end, a hatch on the two that look up, oil."""
        t = unit(np.cross(V(1, 0, 0), c.N) + 1e-9); q = (c.P - V(0, v, h)) * t; up = q.sum(1); x = c.x + 28.2; steel(rgb(146, 149, 148), .15)(c); blotch(c, 1.12, .78, .2, 7, .8); c.lies -= .6
        scratch = cloud(np.c_[x * .25, up * 2.6, c.N[:, 1] * 9], 1., 4, 2); c.lay(.5 * step(.62, .72, scratch), rgb(206, 204, 194)); c.lay(.45 * step(.36, .28, scratch), rgb(74, 72, 68)); joints(c, (5.2, x, 3.3), dark=.6, wide=.2)
        for lo, hi in ((0, .5), (1.1, 2.9), (14.1, 15.9), (16.5, 17)): c.lay(.88 * band(lo, hi, x, .1), BLACK_ * .8)
        far = np.maximum(np.abs(x - 10.9) - 1.5, np.abs(up) - 1.35) + 9 * (c.N[:, 2] < .3); c.lay(.7 * band(-.2, .14, far, .08), BLACK_ * .7); c.lay(.3 * step(-.2, -.3, far), rgb(196, 194, 184)); c.lay(.6 * step(.42, .3, np.hypot(x - 10.9, up - .7)) * (c.N[:, 2] > .3), BLACK_ * .7)
        c.lay(.55 * step(.5, .68, cloud(np.c_[x * .8, c.y * .2, c.z * .12], 1., 9, 3)) * step(.35, -.3, c.N[:, 2]), rgb(40, 34, 28))
    b.bar((-26.2, v, h), (-13.2, v, h), o, lambda c: (block(c), c.lay(np.abs(c.N[:, 0]) > .7, DARK * .25)), w=.3)
    for x, s in ((-28.2, -1), (-11.2, 1)):
        M = on_wall((x, v, h), (s, 0)); eye = [(2.35 * math.cos(t), 2.35 * math.sin(t)) for t in np.arange(14) * np.pi / 7]
        def end(c): block(c); q = np.hypot(c.y - v, c.z - h); c.lay(.85 * step(3.15, 2.95, q), BLACK_ * .55); c.lay(step(2.45, 2.3, q) * (np.abs(c.N[:, 0]) < .5), DARK * .3)
        b.add([panel(M, o, [eye]), rim(M, o, 2.05), rim(M, eye, 2.05, out=False)], end, fine=1.15)
    b.on('NGON27'); d = RAM
    def polished(c): steel(rgb(226, 218, 206), .1)(c); c.lies -= .6; c.lay(.5 * step(.6, .7, cloud(np.c_[c.a * .12, c.b * 2.4, c.c * 2.4], 1., 3, 2)), rgb(112, 104, 92)); c.lay(.75 * step(13, 20, c.a + 4 * (cloud(c.P, .5, 5, 2) - .5)), rgb(48, 42, 36))
    def sleeve(c):
        """Scratched and oily: two black bands below its mouth, one in the middle; the lower half is ribbed and dark."""
        n = cloud(np.c_[c.a * .1, c.b * 1.5, c.c * 1.5], 1., 6, 3); steel(rgb(206, 194, 182), .2)(c); c.lies -= .6; c.lay(.42 * step(.55, .68, n), rgb(92, 84, 74)); c.lay(.4 * step(.36, .28, n), rgb(222, 216, 204)); low = step(31, 36, c.a + 3 * (n - .5)); c.lay(.6 * low, rgb(84, 78, 72)); c.col = c.col * (1 - .42 * low * step(.45, .85, ridges(c.a, 1.5)))[:, None]
        for lo, hi in ((19.9, 21.3), (22.9, 24.4), (33, 34.6)): c.lay(.9 * band(lo, hi, c.a, .08), COAL)
        c.lay(.8 * step(.5, .62, n) * np.exp(-np.maximum(c.a - 24.4, 0) / 4) * (c.a > 24.4), rgb(42, 36, 30))
    for u in RAMS: top = V(u, UP['NGON27'][1] + 1.6, UP['NGON27'][2] - 1.9); b.round([(0, 0), (0, 1.6), (22, 1.6), (22, 0)], along(top, top + d), polished, 10, w=0); b.round([(19.9, 0), (19.9, 2.35), (24.4, 2.35), (24.4, 2.1), (49, 2.1)], along(top, top + d), sleeve, 12, w=.1); b.round([(-1.7, 0), (-1.7, 2.3), (1.7, 2.3), (1.7, 0)], along(top - (1.5, 0, 0), top + (1.5, 0, 0)), BLACK_, 10, w=0)
    b.on('body')

def throw(b, rest, rocket):
    """The shadow: the walls stand, the roof, the arm and the missile take theirs along."""
    shade(b, False); place = lambda part, at: v_lean(rest.get(part, np.eye(4)), V(*at)[None])[0]
    for part, (y0, y1) in SLIDES.items(): casts_on(b, part, place(part, STOWED[part][0]), prism((y0 + .1, y1 - .1), 17.2, 21.8, 27.2, AXIS, 21.2))
    x, y, z = UP['BOX19']; [casts_on(b, 'BOX19', place('BOX19', UP['BOX19']), solid([area3(x + s * 3.1, y, .4, 1., h) for h in (z, 64)], 0)) for s in (-1, 1)]; u, v, h = UP['NGON01']; casts_on(b, 'NGON01', place('NGON01', UP['NGON01']), column(along((-28, v, h), (-11.4, v, h)), [(0, 3.6), (16.6, 3.6)], 6))
    for u in RAMS: top = V(u, UP['NGON27'][1] + 1.6, UP['NGON27'][2] - 1.9); casts_on(b, 'NGON27', place('NGON27', UP['NGON27']), column(along(top, top + RAM), [(0, 1.1), (47, 1.8)], 5))
    if rocket: casts_on(b, 'ROCKET', place('ROCKET', UP['ROCKET']), column(put(UP['ROCKET'], UPRIGHT), [(0, 3.5), (31, 3.5), (40, 2.5), (59, 2.1), (64.5, .2)]))
area3 = lambda x, y, a, b, z: [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)]
RAM = unit(V(0, 32.4, -43.6))                                            # which way the rams go down from the axle
def opened(state, rest, rocket=True):
    """rest: {part: where it lies in the game's model, a matrix} for those that do not lie as they are built here: the roof closed, the arm up."""
    b = house(state); inside(b); [segment(b, part) for part in SLIDES]; arm(b); parts = PARTS
    if rocket: b.on('ROCKET'); n = len(b.pieces); missile(b, UP['ROCKET'], burnt=b.hurt); on_page(b, n, 1); b.on('body')
    else: parts = PARTS[:3]
    shown(b, **{part: (V(*AWAY) * (i // 3 + 1), rest.get(part, np.eye(4))) for i, part in enumerate((*SLIDES, *parts))}); throw(b, rest, rocket); return b
def make(state='whole'):
    up = state.endswith('_up'); return opened(state.removesuffix('_up'), {p: stowed(p) for p in SLIDES} if up else {p: laid(p) for p in PARTS})
