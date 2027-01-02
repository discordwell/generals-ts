# China's supply center: a hall under a curved roof of tiles, open ahead, where the trucks drive in over a plate with red lines; its flat top in a border of the army's colour. Two lower houses lean against it, behind and on the right, each with a ridge in the army's colour and golden horns. On the left two round silos with a spout; round about crates, loads below green tarpaulin, drums.
# Nothing of it moves. Trucks stand in the hall all match long: between its side walls it is empty from the gate to x = HALF.
from buildings.supply_china_parts import *

EVENLY = True                                                            # snow lies on the yard, the lids and the flat top as softly as `snowfields` and the rest of the paint say (evenly.py)
TILES_ = covered(eaves=.9, snow=.25)
def EAVES_(c): lacquer(rgb(186, 134, 90))(c); c.lies += .5 - .9 * step(.56, .7, cloud(c.P, .2, 27, 2))      # where snow comes to rest that has slid down the tiles: a white edge, here and there broken off

kinds = lambda name: {s: [f'{name}{k}{n}' for n in (('', '_s', '_n', '_ns') if not k else ('', 's', 'n', 'ns'))] for s, k in (('whole', ''), ('damaged', '_d'), ('ruin', '_e'))}
REPLACES = kinds('nbsupcent')
HIDDEN = {'ruin': ['INDOOR']}                                           # the light that fills the hall by night: through the broken roof one would see it as a yellow ball. The walls inside shine in its place, `lamplight`
PLOT = [(-51.3, -46.6), (41.2, -46.6), (41.2, -25.7), (52, -14.9), (52, 17.3), (46, 26.1), (46, 47.9), (-51.3, 47.9)]
GROUND = .6
HALL = area_(-17, 22.2, -11.7, 12.8)                                     # its walls
EAVE, CROWN = area_(-18.3, 26.4, -12.6, 15.1), area_(-5.9, 13.3, -4.7, 7.7)             # its roof, below and above
HALF = -11.
SILOS = ((-8.3, 24.9), (15.1, 24.3))
# Where it has burnt: (x, y, z, radius). Fire and smoke of the game's come out of the same places.
BURNT = {'whole': [],
         'damaged': [(20, -3, 20, 9), (-7, -9, 21, 8), (13.5, -6, 24, 4), (1, -24, 14, 11), (12, -22, 8, 7), (8, -35, 8, 5), (-27.7, 9.9, 12, 10), (-36, -6, 13, 7), (-30, -9, 6, 6), (16, 27, 17, 7), (24, 21, 13, 5), (-14, 30, 17, 5), (20, -12, 10, 6), (23, 11, 9, 5), (27, -25, 8, 6), (-36, 30, 8, 6), (-33, -22, 8, 5), (9.6, 29.1, 15.4, 4.4)],
         'ruin': [(20, -6, 19, 14), (-9, -7, 21, 10), (4, 11, 20, 8), (9, -3, 23, 4), (2, -23, 9, 16), (9, -35, 8, 6), (-28, 2, 10, 14), (-38, -7, 9, 6), (20, 24, 6, 9), (9, 30, 14, 5), (-6, 28, 17, 8), (-13, 21, 12, 6), (22, -12, 8, 9), (23.5, 11, 10, 6), (27, -25, 6, 9), (-36, 31, 6, 8), (-33, -22, 6, 8), (19.9, 5.6, 18.4, 4.6)]}
# Where the ground has burnt: ways out from walls and rubble, (from x, y, to x, y, half as wide, the same at its end). All of them together are one field, `fires`.
FIRES = {'whole': [],
         'damaged': [(-8, -15, -11, -42, 7, 6), (-8, -41, 9, -43, 4.5), (-32, 41.5, 36, 42.5, 4.6), (3.4, 30, 3.4, 42, 5), (-21, 24, -23, 42, 3.4), (23, -12, 43, -20, 4, 2.6), (15, -24, 21, -43, 4, 2.6), (-20, -10.5, -47, -14, 4, 3), (-41, 8, -44, 22, 3), (25, 17, 33, 21, 4.4, 2), (33, 23, 45, 36, 2.8, 2), (22, -7, 34, -5, 3, 1.4), (22, 9.6, 41, 5, 2.4, 1.6), (21.8, 6.4, 16.6, 3.6, 2.8, 1.7), (17, -6, 20.6, -3.8, 2.4, 1.6)],
         'ruin': [(-9, -15, -13, -43, 9, 6.5), (-8, -41, 20, -43, 5), (-38, 41.5, 42, 42.5, 5.6), (3.4, 28, 3.4, 42, 7), (-21, 22, -25, 42, 5), (23, -13, 47, -20, 6, 4), (15, -24, 27, -41, 6.5, 4), (-20, -11, -48, -15, 5.5, 4.5), (-41, 8, -46, 30, 5, 3.5), (-30, 12, -24, 24, 5), (25, 16, 36, 20, 6, 3.4), (33, 23, 47, 34, 4, 3), (22, -8, 34, -6, 3.4, 1.6), (22, 9.4, 44, 6, 2.6, 1.6), (21.8, 6, 14.6, 3.4, 3.4, 2.4), (16.4, -6.4, 21, -3.6, 3.2, 2)]}
ALIGHT = []                                                              # the fires of the state that is being made
def smoked(c, much=1.): return fires(c, ALIGHT, much=much) if ALIGHT else c.x * 0
# What has been hit. Two of the game's small fires burn on the lid of the silo ahead (9.6, 29.1) when it is hit, and on the roof beside it (19.9, 5.6) in the ruin: both are still there. roof: holes in that of the hall, (x, y, radius); below: where one looks down through it into the hall; top: where the border of its flat top is broken, walls: the walls of the hall, (x, y, radius, height).
# right, back: of both low houses, in their own space (x away from the hall, y to the left): sag: (x, how deep, how wide) the roof has given way; holes: (slope, along, up, radius); gap: of the ridge; walls; eaves: how little of the sag its eaves feel, so that the windows below them are still seen. burst: the silo ahead, (degrees, how many degrees to each side, down to what height, to what height behind); lids: holes in those of the silos
WOUNDS = {
    'whole': {},
    'damaged': dict(roof=[(20.4, -2.6, 5), (-7.4, -9.2, 4.2)], top=[(14, -5.4, 3.4, 22.9)],
                    right=dict(sag=(10.6, 3.2, 5), holes=[(1, .48, .62, 5), (-1, .46, .72, 4.8)], gap=(7, 14), walls=[(11.4, 8.8, 1.5, 5.4)], eaves=.86), back=dict(sag=(10.7, 1.6, 4), holes=[(-1, .48, .4, 4.6), (1, .78, .5, 3.8)]),
                    burst=(-8, 46, 11.5, 17.8), lids=([(20.6, 23.6, 4.9)], [(-13, 29, 2.6)])),
    'ruin': dict(roof=[(19.6, -2.4, 5.2), (21, -8.8, 7.5), (11, -9.6, 5.4), (-10.5, -6.5, 4.8), (3.5, 12.4, 4.4)], below=[(17, -4, (5.4, 7))], top=[(14, -5.4, 4.4, 22.7)], walls=[(22.2, -11.7, 7.5, 8.6)],
                 right=dict(sag=(11, 7.6, 7.2), holes=[(1, .45, .6, 7.2), (1, .62, .2, 5), (1, .3, .2, 4), (-1, .48, .6, 6.8)], gap=(5, 17), walls=[(11, 8.8, 7, 2.6), (13, -8.8, 6, 4)]), back=dict(sag=(12, 7.4, 7), holes=[(1, .52, .6, 6.8), (1, .36, .22, 4.4), (-1, .55, .6, 7)], gap=(6.4, 17.6), walls=[(13, 9.55, 6.4, 3), (10, -9.55, 6, 3)]),
                 burst=(4, 95, 3.4, 14.6), lids=(None, [(-5, 29.5, 4.4), (-13.5, 21, 2.6)]))}


# ---------------------------------------------------------------- the ground
def near_wall(c):
    """How far each place on the yard is from the nearest wall"""
    box = lambda x0, x1, y0, y1: np.hypot(np.maximum(np.maximum(x0 - c.x, c.x - x1), 0), np.maximum(np.maximum(y0 - c.y, c.y - y1), 0)); return np.min([box(-17.5, 22.5, -12.3, 13.4), box(-41, -16, -8.5, 10.6), box(-5, 12.6, -36, -10)] + [np.hypot(c.x - x, c.y - y) - 9.7 for x, y in SILOS], 0)
def beside_goods(c): return np.minimum(near_wall(c), np.min([np.maximum(np.maximum(np.abs(c.x - x), np.abs(c.y - y)) - 7, 0) for x, y in ((-34.6, 30.8), (-32.5, -22), (25.7, -23.6))], 0))
EDGE_ = ways([PLOT])
def snowed(c, much): k = snowfields(c, np.minimum(beside_goods(c), 2.4 * EDGE_(c.P[:, :2])), much, thin=.06); c.col = c.col * (1 - k[:, None] * V(.11, .11, .05))      # where much snow lies in winter sand lies in the desert: below it the stone is darker and cooler
def earth(c):
    """What lies against the plate where the ground falls away: dust or snow as all round it."""
    heavy(rgb(152, 143, 126), None)(c); blotch(c, 1.06, .9, .2, 5); c.lies -= .3 * step(.45, .6, cloud(c.P, .12, 9, 2)); c.bare = c.all * 1.
def ground(c):
    """Large worn plates, each row moved by half a plate, darker where they meet a wall and where oil has run."""
    row = np.floor((c.y + 46.6) / 15.8); k = men.noise(np.c_[np.floor((c.x + 51.3) / 23 + .5 * (row % 2)), row, row * 0] * 1., 1.37, 4); heavy(rgb(160, 155, 136), None, None, 8)(c); c.col = c.col * (.88 + .24 * k)[:, None]; joints(c, (15.8, c.y + 46.6, 0), (23, c.x + 51.3 + 11.5 * (row % 2), 0), dark=.42, wide=.32); blotch(c, 1.07, .8, .07, 6, .9)
    near = near_wall(c); c.lay(.5 * step(6.5, .5, near + 4 * (cloud(c.P, .16, 31, 2) - .5)), rgb(92, 84, 56)); c.lay(.3 * step(.58, .74, cloud(c.P, .07, 41, 2)), rgb(100, 90, 62)); snowed(c, .38); smoked(c)
MIDDLE = .7                                                              # of the drive, across
def sign(c, u, v, r):
    """The round sign on the floor of the gate: black at its rim with yellow teeth, a dark red field, a small grey star. Trucks have driven over it for years."""
    q, a = np.hypot(u, v) / r, np.arctan2(v, u); on = step(1.02, .98, q); c.lay(on, rgb(40, 36, 34)); c.lay(step(.3, .62, .5 + .5 * np.cos(a * 18)) * band(.7, .93, q, .03), rgb(232, 188, 56) * 1.15); c.lay(band(.64, .72, q, .025), rgb(206, 160, 50)); c.lay(step(.655, .625, q), rgb(176, 40, 32) * 1.1); c.lay(step(.1, -.1, star(u, v, r * .28)), rgb(178, 170, 156))
    worn = cloud(c.P * V(.35, 1, 1), .8, 71, 3); lane = band(2.9, 7.4, np.abs(c.y - MIDDLE), .8); c.lay(on * (.2 + .5 * step(.52, .7, worn + .1 * lane)), rgb(112, 104, 88)); c.col = c.col * (1 - .3 * on * lane * step(.45, .65, cloud(c.P * V(.2, 1, 1), 1.1, 73, 2)))[:, None]; sooty = .5 if ALIGHT == FIRES['ruin'] else .16; ALIGHT and c.lay(on * (.08 + sooty * 1.3 * step(.46, .68, cloud(c.P, .33, 75, 3))), SOOT * 1.3)
def drive(c):
    """Where the trucks go: two tracks that run into the hall, each of close sleepers between two rails; outside of them a broad worn red edge; the round sign on the floor of the gate."""
    heavy(rgb(172, 166, 148), None, None, 6)(c); y = np.abs(c.y - MIDDLE); joints(c, (11.4, c.x, 4), dark=.24, wide=.26); dirt = cloud(c.P * V(.25, 1, 1), .5, 4, 2); worn = cloud(c.P * V(.4, 1, 1), .55, 9, 3); bed = band(3., 7.4, y, .25)
    c.lay(.42 * bed, rgb(112, 102, 86)); c.lay(bed * (.4 + .42 * step(.66, .4, worn)) * step(.38, .62, ridges(c.x, 1.9)) * band(3.3, 7.1, y, .1), rgb(58, 50, 42)); c.lay(.86 * np.maximum(band(3.1, 3.55, y, .08), band(6.85, 7.3, y, .08)), rgb(50, 46, 44)); c.lay(.3 * band(2., 8.2, y, 1.2) * step(.42, .7, dirt), rgb(84, 74, 58))
    c.lay(.5 * np.maximum(band(8.15, 8.6, y, .1), band(9.85, 10.3, y, .1)) * step(.66, .5, worn), rgb(206, 200, 180)); c.lay(band(8.6, 9.85, y, .1) * (.9 - .75 * step(.56, .68, worn)), rgb(126, 48, 36)); sign(c, c.y - MIDDLE, c.x - 15.4, 5.6)
    snowfields(c, near_wall(c) + 9, .36, thin=.06); c.lies -= .06 + .34 * np.maximum(bed, band(8.3, 10.2, y, .3)) + .95 * step(5.8, 5.4, np.hypot(c.x - 15.4, c.y - MIDDLE)) + step(23.5, 20, c.x); held = c.col.copy(); smoked(c); c.col = mix(c.col, held, (.9 if ALIGHT != FIRES['ruin'] else .5) * step(5.8, 5.5, np.hypot(c.x - 15.4, c.y - MIDDLE)))      # the round sign is still to be read after a hit; by night the floor of the gate has the game's own light (INDOOR) and none of ours: with both the sign was lost in a glare
def pad(c): heavy(rgb(182, 177, 162), (10.3, 9.7), None, 9)(c); blotch(c, 1.08, .8, .14, 15, .9); c.lay(.35 * step(.52, .7, cloud(c.P, .18, 21, 2)), rgb(112, 102, 78)); snowed(c, .38); smoked(c)
ground.done = drive.done = pad.done = earth.done = True                               # no other dirt on them after a fire, or all of the yard is one soft blur
def yard(b):
    b.slab(PLOT, GROUND, 2.5, ground, bank=.55, earth=earth, fine=.9); b.box((-15.6, 51.2), (-10.2, 11.6), (-1, .85), drive, w=.1)
    for x, y in (((-26, 27.6), (13, 38)), ((-45, -26), (22.4, 41.2)), ((-41, -22), (-42, -12)), ((17.2, 36.4), (-43, -13.4))): b.box(x, y, (-1, .9), pad, w=.15)


# ---------------------------------------------------------------- the hall
def settled(x, y):
    """So far the roof of the hall has come down in the ruin: most at its corner ahead on the right, and its flat top slopes that way."""
    return TILT * np.interp(x, [-5.9, 13.3, 26.4], [0, 19.2, 3]) + 3.4 * np.exp(-((x - 24) ** 2 + (y + 11) ** 2) / 70)
TILT = .13
def flat_top(c): heavy(rgb(140, 132, 112), (6.4, 6.4), None, 11)(c); c.lies -= .3 + .6 * step(.4, .56, cloud(c.P, .15, 15, 2))
def within(c):
    """The walls of the hall inside: pale, on a high course of yellow stone. Day falls on them through the gate, so they are paler the nearer they are to it; the roof's shade lies on them by itself."""
    stone(c); low = c.col.copy(); heavy(rgb(222, 210, 180), (8, 6), None, 12)(c); foot = step(8.4, 8.1, c.z + .5 * (cloud(c.P, .8, 14, 2) - .5)); c.col = mix(c.col, low, foot) * (1 - .35 * np.exp(-((c.z - 8.3) / .25) ** 2))[:, None] * (np.interp(c.x, [-17, 22], [1.25, 1.95]))[:, None]; c.lies -= 1
stone = rubble(rgb(214, 176, 112), (4.4, 2.2), 6)
def lamplight(c): within(c); c.glow = c.glow + rgb(240, 214, 60) * (.2 * step(10, 2, c.z) * step(6, 18, c.x))[:, None]; c.bare = c.all * .6
gold = lambda c: (c.lay(c.all, GILT, .5), blotch(c, 1.06, .88, .3, 4))
def horn_paint(b): return gold if not b.hurt else charred(gold, .84 if b.state == 'damaged' else 1., 23)      # after a fire the golden ends of the roofs are black, with a little gold left
def hall(b):
    k, w = b.state, WOUNDS[b.state]; ruin = k == 'ruin'; o = Eaves(EAVE, 18.3, CROWN, 23.2, 1.25, 1.2, settled if ruin else None); bites = w.get('walls', ())
    for path in ([(-17.6, -12.3), (22, -12.3)], [(22, 13.4), (-17.6, 13.4)]): b.walls(path, (-2, 4.6), 1.4, closed=False, paint=FOOT_)
    b.walls([(22.2, 12.8), (-17, 12.8), (-17, -11.7), (22.2, -11.7)], (-1, 18.4), 1.2, [], bites, closed=False, paint=upper(18), inside=within if not ruin else lamplight, low=.6); beam_round(b, [(22.8, 13.4), (-17.6, 13.4), (-17.6, -12.3), (22.8, -12.3)], (17, 18.4), 1., lacquer(), bites) if not bites else None
    for y, high in ((-9.7, 17.3 if not ruin else 11.4), (10.9, 17.3)): b.box((22.3, 25), (y - .85, y + .85), (-1, high), FRAME)            # the gate
    for y, high in (((-11.55, -9.9), 17 if not ruin else 7.6), ((11.1, 12.65), 17)): b.box((21.2, 22.95), y, (-1, high), heavy(rgb(120, 114, 102), None), w=.05, fine=.6)      # between post and wall: without it the light of the hall fell through as a bright strip
    b.bar((23.6, 11.7, 16.1), (23.6, -10.5, 16.1 if not ruin else 11.8), [(-1.3, -1.2), (1.3, -1.2), (1.3, 1.2), (-1.3, 1.2)], FRAME)
    holes, torn_ = w.get('roof', ()), struck(o, w.get('roof', ())); spots = [(x, y, 21 - (settled(x, y) if ruin else 0), r) for x, y, r in holes]; since = len(b.pieces); covering(b, o, torn(TILES_, spots), torn=torn_); moulding(b, o, 0, [(-.3, -.9), (.25, -.9), (.25, -.3), (-.5, .42), (-1., .5), (-1.1, .1)], torn(EAVES_, spots), torn=torn_)
    if holes: pierce(b, since, spots); rafters(b, o, holes, 3.1, .36, .9, lacquer(rgb(74, 50, 40)), left=.7 if not ruin else .45); b.floor(area_(-15.6, 21, -10.4, 11.5), 17.2 - 2.2 * ruin, burnt_floor, [ragged(x, y, r, i + 5, 13) for i, (x, y, r) in enumerate(w.get('below', ()))], fine=.5)
    sloped(b, since); [spine(b, o, i, gilt=horn_paint(b) if b.hurt else None) for i in range(4) if not (ruin and i == 1)]; [lantern(b, (25.4, y, 16.9), .8) for y in ((-11.7, 14) if not ruin else (14,))]
    lean = np.eye(4); lean[2, 0], lean[2, 3] = -TILT * ruin, -TILT * 5.9 * ruin; b.on('body', lean=lean); b.walls(area_(-6.7, 14.1, -5.5, 8.5), (22.4, 24.2), 1.5 + .5 * ruin, bites=w.get('top', ()), paint=ours); b.floor(CROWN, 23.1, flat_top)
    cooler(b, (-.8, 1.1, 23.1), (4.2, 6.2, 2.4), 1.7); b.on('body', lean=lean @ {'whole': np.eye(4), 'damaged': put((9.6, 1, 22.6), turned(('x', 9), ('z', 17))) @ put((-9.2, -1.1, -23.1)), 'ruin': put((9.4, -1.6, 22.6), turned(('x', 24), ('y', 9), ('z', 32))) @ put((-9.2, -1.1, -23.1))}[k]); cooler(b, (9.2, 1.1, 23.1), (4.1, 4.1, 2.4), 1.5); b.on('body')

def house(b, M, long, half, high, wide, gate, places, size, sign=None, hit={}, still=False):
    """A low house that leans against the hall: local X is away from it. half: how far its eaves are from the ridge, wide: the same of its walls; gate: f(b, x), what closes its end; places: of the middles of its windows, size: (how wide, from, to): both as the original has them, since one counts the lit ones by night; sign: of the red star between them; still: after the hit light burns in it; hit: as in WOUNDS."""
    x0, deep, far = hit.get('sag', (0, 0, 1)); sag = (lambda x, y: deep * np.exp(-((x - x0) / far) ** 2) * (1 - hit.get('eaves', .6) * np.abs(y) / half)) if deep else None; bites = hit.get('walls', ())
    b.on('body', lean=M); o = Gable((-2, long), 0, (half, 11), high, 1.15, .9, sag); plan = [(-2, -wide), (long - 1.4, -wide), (long - 1.4, wide), (-2, wide)]
    def wall(c): upper(11, rgb(226, 212, 176) * 1.4)(c); sign and c.lay((np.abs(c.LN[:, 1]) > .8) * step(.08, -.08, star((c.L[:, 0] - sign) * np.sign(c.LN[:, 1]), c.z - 6.1, 2.35)), rgb(176, 40, 32) * 1.15)
    b.walls(plan, (-1, 11.4), 1.1, [lit_pane(i, q + 2 if i == 0 else long - 1.4 - q, *size, still) for i in (0, 2) for q in places], bites, closed=False, paint=wall, inside=heavy(rgb(104, 92, 76), None), trim=shining(SASH, .8, 7, rgb(240, 228, 88))); b.walls([(-2, -wide - .5), (long - .9, -wide - .5), (long - .9, wide + .5), (-2, wide + .5)], (-2, 4.2), 1.4, closed=False, lean=.3, paint=FOOT_, bites=[(x, y, r * .8, 2.4) for x, y, r, h in bites] if b.state == 'ruin' else ())
    ends = [o.at(s, 1, v)[1:] for s, v in [(-1, q) for q in (.16, .45, .7)] + [(1, q) for q in (1, .7, .45, .16)]]; b.add([panel(on_wall((long - 1.4, 0, 0), (1, 0)), [(-wide, 11.2), (wide, 11.2)] + [(y, z - .3) for y, z in ends][::-1])], upper(17)); beam_round(b, plan, (10, 11.3), 1, lacquer()) if not bites else None
    holes = [(*v_lean(M, o.at(a, u, v)), r) for a, u, v, r in hit.get('holes', ())]; since = len(b.pieces); low_roof(b, o, torn(TILES_, holes), torn(EAVES_, holes), *((7, 5) if not holes else (21, 8)))
    if holes: pierce(b, since, holes); wood = lacquer(rgb(74, 50, 40)); bars(b, [(o.at(a, u + e, .04, -.9), o.at(a, u + e, .97, -.9)) for a, u, v, r in hit['holes'] for e in (-.12, 0, .12)], .4, wood, 4); b.floor(area_(-1, long - 2.4, -wide + 1, wide - 1), 9.2 if b.state == 'damaged' else .8, burnt_floor, fine=.5)
    sloped(b, since)
    if b.state == 'ruin': b.heap((x0, 0, .7), (9, wide - 1.5), 4.2, heavy(rgb(150, 136, 112), None), 2, fine=.8); shards(b, (x0, 0, 1), (8.5, wide - 2), 11, (1.4, 3.6), TILES_, 6, 3.4); planks_(b, (x0, 0, 3.4), (7, 5), 7, 4, WOOD * .55, 3.4)
    ridge(b, o, ours, .1, .2, hit.get('gap'), 1 if not deep else 9); horn(b, (long - .2, 0, high + .3), (1, 0), 2.4, 1.3, .8, horn_paint(b)); [horn(b, (long - .9, s * (half - .5), 11.9), (0, s), 2.9, 1.5, .8, horn_paint(b)) for s in (1, -1)]; gate(b, long); b.on('body')
    if b.hurt: roof_cast(b, o, hit.get('holes', ()), M)
    if b.state == 'ruin':
        for s in (0, 2): wall_cast(b, plan[:2] if not s else plan[2:], (-1, 11.4), 1.1, bites, M)
        b.cast.append(solid([v_lean(M, np.array([(x, -wide + .4, -1), (x, wide - .4, -1), (x, wide - .4, 10.9), (x, 0, o.at(1, x / long, 1)[2] - .9), (x, -wide + .4, 10.9)], float)) for x in (long - 2.3, long - 1.7)], 0))
def roller(b, x):
    b.walls([(x - 1.6, -7.8), (x + .6, -7.8), (x + .6, 7.8), (x - 1.6, 7.8)], (-1, 11), 1.3, [door(1, 7.8, 13, .4, 9.8, rgb(92, 116, 70), 'roller', frame=.5)], closed=False, paint=FRAME)
def doors(b, x):
    b.walls([(x - 1.6, -5.5), (x + .7, -5.5), (x + .7, 5.5), (x - 1.6, 5.5)], (-1, 9.9), 1.3, [door(1, 5.5, 8, .4, 8.6, rgb(92, 116, 70), 'double', frame=.5)], closed=False, paint=FRAME)


# ---------------------------------------------------------------- silos and goods
def silos(b):
    w = WOUNDS[b.state]; ruin = b.state == 'ruin'; left = None
    if b.hurt:
        mid, wide, low, back = w['burst']; left = lambda a: back - (back - low) * step(wide, wide * .35, np.abs((np.degrees(a) - mid + 180) % 360 - 180)) + 1.3 * np.sin(a * 9) * (.3 + .7 * ruin) * step(wide * 1.15, wide * .8, np.abs((np.degrees(a) - mid + 180) % 360 - 180)) - 1.1 * ruin * np.abs(np.sin(a * 5 + 1))
    (x, y), (u, v) = SILOS; silo(b, x, y, 9.7, 17.8, 90, holes=w['lids'][1] if b.hurt else ()); silo(b, u, v, 9.7, 17.8, 93, left, (w['lids'][0] or ()) if b.hurt else (), 5 if not ruin else 6.4)
    if ruin: b.heap((27.5, 23, .6), (8, 7), 2.6, grain, 7, fine=.8); b.on('body', lean=put((33, 18.5, 2.3), turned(('x', 78), ('z', -35))) @ put((-26.5, -24.1, -4)))
    spout(b, (24, 24.1, 8), (28.6, 24.1, .8), 2.2); cast_box(b, (26.9, 30.3), (22.4, 25.8), (-.6, 7.4), b.lean, .5); cast_box(b, (23.6, 27.4), (22.5, 25.7), (6.3, 9.7), b.lean, .3); b.on('body')
ORANGE, DRAB = rgb(196, 132, 66), rgb(84, 92, 52)
# After a hit the loads lie about: what, where (x, y, z), turned, colour. `cloth` is a load that still hangs together below its tarpaulin, `long` a long crate, `box` a small one.
STREWN = [('cloth', (17, -39.4, -3.6), (('x', 5), ('z', 42))), ('long', (18.8, -20.4, .7), (('y', 6), ('z', 84)), ORANGE), ('long', (31.6, -35, .6), (('x', -4), ('z', -56)), PINE), ('box', (30.5, -16.5, .6), (('z', 25),)), ('box', (37, -27.4, .6), (('z', 60),)),
          ('long', (-44.6, -15.6, .6), (('z', 36),), ORANGE), ('cloth', (-39, -25.4, -2.6), (('y', 13), ('z', -48))), ('long', (-29.4, -17.4, .6), (('x', 5), ('z', 24)), PINE), ('box', (-24, -28.4, .6), (('z', 40),)), ('box', (-30, -33, .6), (('z', 10),)),
          ('long', (-35, 27.4, .7), (('z', 12),), ORANGE), ('cloth', (-41, 36.6, -2.2), (('y', -12), ('z', 62))), ('long', (-28.6, 38.4, .6), (('y', 4), ('z', 76)), PINE), ('box', (-22, 44.4, .6), (('z', 30),))]
SCORCHED = {0: 1., 1: .9, 2: .8, 4: 1.2, 5: .9, 6: .8, 7: 1., 8: 1.2, 10: .9, 11: 1.}      # those of them that lie beside a fire: more of them is black
def strewn(b):
    """In the ruin wood and cloth are black, orange only where it has not burnt, and of each tarpaulin no more hangs over its crates than the fire has left."""
    ruin = b.state == 'ruin'; since = len(b.pieces)
    for i, (what, at, turns, *colour) in enumerate(STREWN):
        burnt = (.66 if ruin else .42) * SCORCHED.get(i, .6)
        if what == 'cloth':
            M = put(at, turned(*turns)); b.on('body', lean=M); cloth_ = len(b.pieces); tarpaulin(b, 13, 6.2, 4, 10.3, DRAB * (1 if not ruin else .8), burnt)
            if ruin: g = np.random.default_rng(i); pierce(b, cloth_, [(*v_lean(M, V(x, y, 9.6)), r) for x, y, r in ((g.uniform(-4.6, -2.4), 1.6, 2.9), (g.uniform(2, 4.4), -1.4, 2.7), (6.4, 2, 2.2))]); chest(b, (12.4, 5.6, 5.), ORANGE * .95, (0, 0, 4.1), burnt=.6)
            b.on('body')
        elif ruin and i in (2, 7, 12): planks_(b, (at[0], at[1], .4), (4.6, 4), 9, i, colour[0] * .55, 3.6)
        else: chest(b, (12.6, 5.4, 4.8) if what == 'long' else (3.4, 3.2, 2.5), (colour[0] if colour else WOOD * 1.3) * (.86 if not ruin else .78), at, *turns, burnt=burnt, w=.15 * (what == 'long' or not ruin))
        if not (ruin and i in (2, 7, 12)): thrown(b, len(b.pieces) - 1, (.25, .25, .25) if what != 'cloth' or ruin else (.4, .55, .6))
def goods(b):
    mess = ('whole', 'damaged', 'ruin').index(b.state)
    if mess: strewn(b)
    else:
        for at, turn in (((-34.6, 30.8), 0), ((-32.5, -22), 90), ((25.7, -23.6), 90)): load(b, (*at, .9), turn); M = put((*at, .9), turned(('z', turn))); cast_box(b, (-6.9, 6.9), (-6., 6.), (-.9, 5.4), M); cast_box(b, (-6.7, 6.7), (-2.6, 2.6), (5.2, 9.7), M, .3)
        since = len(b.pieces)
        for (x, y), turn in (((-32.5, 39.2), 0), ((-37.4, 39), 90), ((-24.2, -24.1), 0), ((-24.3, -19.2), 90), ((34, -25.7), 0), ((33.9, -20.8), 90)): chest(b, (3.2, 3.2, 2.2), PINE if turn else WOOD * 1.15, (x, y, .9), ('z', turn))
        thrown(b, since, (.2, .2, .2))
    since = len(b.pieces)
    for (x, y), turn in (((39.2, 20.1), 90), ((39.1, 24.9), 0)): chest(b, (3.2, 3.2, 2.2), (PINE if turn else WOOD * 1.15) * (1, .8, .7)[mess], (x, y, .6), ('z', turn + 35 * mess), burnt=(0, .4, .6)[mess])
    thrown(b, since, (.2, .2, .2))
    for n, (x, y) in enumerate(((-22.2, 30), (-16, -19.9), (34.6, 30))):
        since = len(b.pieces); drums(b, x, y, mess=0 if not mess else (2, 2, 1)[n] + (mess > 1 and n == 2), far=1.3)
        if mess < 2 or n != 1: thrown(b, since, drums=True)             # between the two low houses all of the ground lies in their shade
def fallen(b):
    """What lies at the foot of the walls."""
    ruin = b.state == 'ruin'; pale = heavy(rgb(196, 182, 150), None); earth = heavy(rgb(146, 132, 106), None)
    red, grey, black, white = rgb(176, 90, 70), rgb(132, 126, 116), rgb(60, 56, 52), rgb(206, 196, 172); more = 1.3 if ruin else 1.
    wrecked(b, (-10.6, -30, .4), (5.6, 12.5), 2.2 * more, 46, (red, red * 1.25, black, red * .7, grey), 4); wrecked(b, (6, 41.4, .4), (31, 4.6), 1.5 * more, 44, (grey, black, white * .8, grey * .7), 5, (1.2, 2.8)); wrecked(b, (-20.5, 38.6, .4), (4.6, 4), 1.3, 12, (red, red * 1.2, black), 6)
    for at, r, high, n, paint in (((16, -15.4, .6), (5, 2.6), .9, 9, TILES_), ((-30, -11.6, .6), (7, 2.2), .8, 9, TILES_), ((27, 18, .6), (4, 3), .9, 9, pale)) if not ruin else (((21, -17, .6), (7, 5), 2.2, 15, pale), ((15, -24, .6), (4, 8), 1.6, 10, TILES_), ((-30, -13, .6), (8, 3.6), 1.6, 10, pale), ((-28, 15, .6), (7, 4), 1.3, 7, pale), ((28, 15.5, .6), (5, 3), 1, 6, pale)):
        b.heap(at, r, high, earth, n, fine=.7); shards(b, at, r, n, (1.2, 3.4), paint, n, high)
    if ruin:                                                             # a piece of the roof's corner has come down, golden end and all
        o = Eaves(EAVE, 18.3, CROWN, 23.2, 1.25, 1.2); b.on('body', lean=put((33.5, -14.5, 1.1), turned(('y', -19), ('x', 14), ('z', 24))) @ put((-26.4, 12.6, -18.3))); spine(b, o, 1); b.on('body'); planks_(b, (31, -15, .6), (7, 5), 8, 12, WOOD * .55, 3.)
def shelves(b):
    """At the far end of the hall, behind where the trucks stop."""
    for i, y in enumerate((-7.6, -2.1, 3.4, 8.9)): b.crate((-13.6, y, .6), (4, 5, 4.6), 0, (PINE, WOOD)[i % 2], fine=.6); i % 3 and b.crate((-13.8, y + .3, 5.2), (3.6, 4.4, 3.8), 4, WOOD * 1.2, fine=.6)
def shade(b):
    """The simple body that throws the shadow, a little inside of all walls. What is broken open ends below its floor. What stands in the yard, and the broken roofs and walls of the low houses, throw their own (`goods`, `silos`, `house`)."""
    w = WOUNDS[b.state]; ruin = b.state == 'ruin'; b.casts(area_(-16.4, 21.6 if not ruin else 12, -11, 12.2), (-1, 18 if not b.hurt else 16.6 if not ruin else 14.4)); b.hurt or b.casts(area_(-12, 20, -8, 10.6), (17, 21)); ruin or b.casts(area_(-39, -16, -8, 10), (-1, 11 if not b.hurt else 9)); ruin or b.casts(area_(-4.5, 12, -34, -11), (-1, 11 if not b.hurt else 8.8))
    if ruin: [b.casts(area_(22.6, 24.8, y - .7, y + .7), (-1, high)) for y, high in ((10.9, 16), (-9.7, 11))]; b.casts(arc(*SILOS[1], 9, 9.6, 110, 260), (-1, 13))
    elif not b.hurt: b.cast.append(solid([[(x, 1.05 + q, z) for q, z in ((-10, 11.3), (10, 11.3), (0, 16.6))] for x in (-39.5, -16)], 0)); b.cast.append(solid([[(3.8 + q, y, z) for q, z in ((-9.2, 11.3), (9.2, 11.3), (0, 16.2))] for y in (-34.5, -11)], 0))
    [casts_round(b, x, y, [(-1, 9.3), (high, 9.3)]) for (x, y), high in zip(SILOS, (16, 16 if not b.hurt else .5 if ruin else 10.5))]

def make(state='whole'):
    ALIGHT[:] = FIRES[state]; b = Building(heavy(), state, hidden=HIDDEN.get(state, []), pages=2); b.soot = list(BURNT[state]); w = WOUNDS[state]; b.look |= dict(bright={'whole': .755, 'damaged': .84, 'ruin': .825}[state], side=.95, deep=.3); b.hurt and scorched(b, {'damaged': .55, 'ruin': .7}[state]); b.quality = (88, 80) if not b.hurt else (80, 72)
    yard(b); hall(b); house(b, put((-17, 1.05, 0), turned(('z', 180))), 23.9, 11.45, 17.3, 9.55, doors, (2., 6., 15.4, 19.7), (3., 5.7, 8.8), 10.7, w.get('back', {}), state == 'damaged'); house(b, put((3.8, -11.7, 0), turned(('z', -90))), 24.2, 10.6, 16.8, 8.8, roller, (2.7, 8., 14.8, 20.), (3.8, 5.4, 8.8), hit=w.get('right', {}), still=state == 'damaged'); silos(b); goods(b); state == 'ruin' or shelves(b); b.hurt and fallen(b); shade(b); return b
