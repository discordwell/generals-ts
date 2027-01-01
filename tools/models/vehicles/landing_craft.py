# The landing craft: a broad raft on a cushion of air, a tunnel over it out of which tanks drive, on each side a row of engine houses, behind them two great fans in rings.
# What moves in the game: FAN01 (right) and FAN02 (left) are shaft and blades and turn; LIGHT01 and LIGHT02 blink. Its ramp is a model of its own (landing_ramp.py).
from vehicles.boats_parts import *

REPLACES = DAMAGED = 'avamphib'          # the game has no damaged one
RUBBER_, SEAM, FLOOR, STRIPE, DARK_, PIPE, HOLE = rgb(88, 99, 104), rgb(44, 50, 54), rgb(88, 84, 64), rgb(128, 124, 126), rgb(58, 58, 62), rgb(150, 166, 174), rgb(20, 21, 22)
IRON_, BAND = rgb(104, 108, 108), rgb(40, 58, 204)
GRIME, SALT, MARK = rgb(94, 88, 62), rgb(156, 150, 116), rgb(206, 206, 198)          # what water leaves at the foot of a wall, where it stood on a plate, and the white marks on the skirt
RING = (-33.9, -29.4, 16.8, 15.2)          # of a fan: from where to where, how far out, how high its middle

def round_corners(x, y, front, back, n=4):
    """An outline from above with round corners, against the clock from the middle of its back."""
    out = []
    for cx, cy, r, a in ((x[1] - front, -y + front, front, -90), (x[1] - front, y - front, front, 0), (x[0] + back, y - back, back, 90), (x[0] + back, -y + back, back, 180)): q = np.radians(np.linspace(a, a + 90, n + 1)); out.append(np.c_[cx + r * np.cos(q), cy + r * np.sin(q)])
    return np.concatenate(out)

def studs(c, u, w, pitch, on=1., r=.2):
    """A row of rivets where w is 0, `pitch` apart along u: a dark ring, light on the head."""
    d = np.hypot(every(u, pitch, pitch / 2), w); dark(c, .5, on * step(r + .1, r, d)); dark(c, -.75, on * step(r * .55, r * .3, d))

def make(hurt=False):
    clean = navy(6.5, 9, plate=(6, 5), rust=.3)
    def steel(c):          # it goes through salt water with tanks in it: brown where water stood on a plate, dirt at the foot of each wall
        clean(c); q = cloud(c.P * V(.7, 1, 1), .15, 51, 3); c.lay(c.roof * .55 * step(.4, .74, q), SALT); c.lay(c.roof * .3 * step(.42, .8, cloud(c.P * V(.8, 1, 1), .3, 52, 3)), GRIME * 1.2); c.lay(c.roof * .3 * np.exp(-(c.edge / 1.1) ** 2) * step(.35, .7, cloud(c.P, .3, 60, 2)), GRIME)
        high_ = c.z - 6.5 + 3.4 * (cloud(c.P * V(1, 1, .5), .34, 53, 3) - .5); c.lay(c.wall * .62 * step(4.6, .4, high_), GRIME); c.lay(c.wall * .3 * step(.5, .66, cloud(np.c_[c.t * .8, c.z * .12, 0 * c.t], .5, 54, 3)), GRIME * 1.1)
    v = Ship(steel, hurt=hurt, reach=5.)
    v.on('CHASSIS')
    # ---- the cushion: a fat bag, and below it fingers of rubber
    o = round_corners((-36.6, 31.5), 23, 6.5, 4.5); o = np.concatenate([a + (b - a) * np.linspace(0, 1, max(1, round(math.dist(a, b) / 8)), endpoint=False)[:, None] for a, b in zip(o, np.roll(o, -1, 0))]); d = unit(np.roll(o, -1, 0) - np.roll(o, 1, 0)); out = np.c_[d[:, 1], -d[:, 0]]; way = np.r_[0, np.cumsum(np.linalg.norm(np.roll(o, -1, 0) - o, axis=1))]
    rows = [(.2, -.3), (1.1, 1.5), (1.38, 3), (1.1, 4.4), (.2, 5.5), (-1.6, 6.1)]; net = np.array([np.c_[o + out * g, np.full(len(o), z)] for g, z in rows]); normal = men.normals(net, True); normal = normal * np.sign((normal[2, :, :2] * out).sum(1).mean()); ring = lambda q: np.concatenate([q, q[:, :1]], 1)
    def bag(c):
        flank = np.abs(c.N[:, 1]) > np.abs(c.N[:, 0]); t = np.where(flank, c.x, c.y); c.lay(c.all, mix(np.broadcast_to(RUBBER_ * .8, c.col.shape), RUBBER_, step(2.2, 4.5, c.z + 1.4 * (cloud(c.P, .16, 3, 3) - .5)))); low = step(2.5, 2.2, c.z); c.lay(low * .55, SEAM * 1.1); c.lay(low * .5, SEAM * .8); dark(c, .5, low * line(every(t, 1.7), .2)); dark(c, -.16, low * line(every(t, 1.7) - .75, .3)); dark(c, .22, (1 - low) * line(every(t, 6.8), .18))
        wet = cloud(c.P * V(.6, .6, 1.4), .2, 55, 3); c.lay((1 - low) * .55 * step(.42, .74, wet), SEAM * 1.15); c.lay((1 - low) * .4 * step(.5, .3, wet), RUBBER_ * 1.35); c.lay(.45 * step(5.4, 6.1, c.z + .8 * (cloud(c.P, .5, 56, 2) - .5)), GRIME); c.lay(.5 * step(1.9, .2, c.z + 1.4 * cloud(c.P, .4, 8, 2)), STAIN * .55)
        dark(c, .75, line(c.z - 2.35, .2)); c.lay(.5 * line(c.z - 2.75, .1) * step(.62, .45, wet), MARK * .8); c.lay(.85 * step(.72, .62, every(t, 6.8, 3.4)) * step(.2, .12, np.abs(c.z - 3.9)) * step(.75, .55, cloud(c.P, .5, 57, 2)), MARK)          # the white marks by which one sees how far it is blown up
    v.add([grid(ring(net), ring(normal))], bag, fine=.85)
    def floor(c): c.lay(c.all, mix(FLOOR, FLOOR * 1.25, step(.4, .65, cloud(c.P, .1, 3, 3)))); dark(c, .25, line(every(c.x, 7.4), .16)); dark(c, .2, line(every(c.y, 6.2), .14)); dark(c, .3, step(.5, .0, c.edge)); dark(c, .32, step(.34, .8, cloud(c.P * V(.5, 1, 1), .16, 58, 3))); dark(c, .34, step(4, .3, c.edge + 2 * cloud(c.P, .4, 59, 2))); c.lay((np.abs(c.y) < 11) * .5 * step(.35, .5, every(c.x, 1.5)) * (c.x > -26), FLOOR * .72)
    v.stack(np.c_[o - out * 1.5], [(5.6, 0), (6.5, .1), (6.7, .35)], floor, w=.24, fine=.6)

    # ---- the tunnel: a roof bent down at both sides, open ahead, its front edge on two slanting cheeks
    arch = lambda g, low=6.4, i=0.: [(13.8 + g, low), (13.8 + g, 14.6 + .4 * g), (10.8 + .7 * g, 18.7 + g), (-10.8 - .7 * g, 18.7 + g), (-13.8 - g, 14.6 + .4 * g), (-13.8 - g, low), (-12.9 - i, low), (-12.9 - i, 14.2 + .4 * i), (-10.3 - .7 * i, 17.8 + i), (10.3 + .7 * i, 17.8 + i), (12.9 + i, 14.2 + .4 * i), (12.9 + i, low)]          # i: how much further out its inner side lies
    def aft_door(c):          # a door of steel as wide as the hold, with ribs, rivets round its frame, and two black eyes
        m = (c.N[:, 0] < -.7) * (c.x < -27); w, h = np.abs(c.y), c.z - 6.4; q = np.maximum(w - 10.3, h - 9.1); dark(c, .5, m * line(q, .17)); inner = m * step(-.3, -.4, q); dark(c, .5, inner * line(every(c.y, 2.3, 1.15), .15)); dark(c, -.2, inner * line(every(c.y, 2.3, 1.15) - .34, .13)); c.lay(inner * .3, GRIME)
        studs(c, c.z, w - 11.1, 1.5, m * (h < 9.7), .26); studs(c, c.y, h - 9.95, 1.72, m * (w < 11.5), .26); e = np.maximum(np.abs(w - 8.05) - .8, np.abs(h - 7.7) - .62); c.lay(m * step(.34, .26, e), WALL * 1.3); c.lay(m * step(.05, -.05, e), HOLE)
    def inside(c): return step(.2, -.2, c.N[:, 1] * c.y + c.N[:, 2] * (c.z - 10)) * (np.abs(c.N[:, 0]) < .5)
    def roof(c):
        steel(c); up = c.roof * (1 - inside(c)); c.lay(up * band(7.6, 10.9, np.abs(c.y), .08), STRIPE); slant = (c.N[:, 2] > .3) * (c.N[:, 2] < .9); c.lay(slant * .8, WALL * 1.28); dark(c, .4, up * line(np.abs(c.y) - 7.5, .16)); dark(c, .35, up * sum(line(c.x - x, .16) for x in (-21, -1.5, 5.5)))
        [studs(c, c.x, np.abs(c.y) - y, 1.8, up, .24) for y in (7, 11.2)]; [studs(c, c.y, np.abs(c.x - x) - .55, 2.35, up * (np.abs(c.y) < 6.6), .24) for x in (-21, -1.5, 5.5)]; studs(c, c.y, c.x - 20.5, 2.35, up, .24); dark(c, .35, c.wall * line(every(c.x, 2.4), .15) * (c.z < 14)); aft_door(c)
        for x, y in ((9, 0), (-5.6, 3.2)): q = np.maximum(np.abs(c.x - x), np.abs(c.y - y)); dark(c, .5, up * line(q - 1.05, .14)); c.lay(up * step(.95, .85, q) * .5, PALE); c.lay(up * step(.5, .42, np.hypot(c.x - x, c.y - y)), HOLE)          # small hatches, each with a ring to lift it
        c.lay(inside(c), mix(FLOOR * .9, FLOOR * .5, step(16, -6, c.x))); dark(c, .4, inside(c) * line(every(c.x, 4.2), .3))
    for a, b in ((-10.6, 14.4), (16.2, 21.2)): v.add(solid([[(x, y, z) for y, z in arch(0)] for x in (a, b)], .3), roof, fine=1.25)
    v.add(solid([[(x, y * k, 6.4 + (z - 6.4) * k_) for y, z in arch(0)[:6]] for x, k, k_ in ((-28, .93, .93), (-27, 1, 1), (-12.4, 1, 1))], .3), roof, fine=1.25)
    frame = lambda c: (c.lay(c.all, DARK_), dark(c, -.5, step(.34, .2, np.hypot(every(c.x - c.x.min() - .4, 20), every(np.where(c.roof > .5, c.y, c.z), 2.4)))))
    for x in (-11.4, 15.3): v.add(solid([[(x + s_, y, z) for y, z in arch(.4)] for s_ in (-2.1, 2.1)], .26), frame)
    v.on('HOUSECOLOR01'); own = lambda c: (c.lay(c.all, BAND), dark(c, .22, c.roof * line(every(c.y, 7.2), .16)))          # the game never gives this one the colour of an army: its bands are blue, whoever sends it
    for x in (-11.4, 15.3): v.add(solid([[(x + s_, y, z) for y, z in arch(.95, i=.75)] for s_ in (-1.18, 1.18)], .26), own)          # they end at the outer wall and are not seen in the hold
    v.on('CHASSIS'); v.box((-9, -8.6), (-13, 13), (6.4, 17.9), HOLE * 1.5, w=0, fine=.3)
    def cheek(c): steel(c); d = (c.x - 21.1) * .79 + (c.z - 18.6) * .61; c.lay(step(-1.5, -1.7, d) * (np.abs(c.N[:, 1]) > .7), mix(STRIPE * .9, FLOOR, step(14, 6, c.z))); dark(c, .4, line(d + 1.6, .15))
    v.hull([(21, 6.5), (30.4, 6.5), (30.4, 7.2), (21.6, 18.6), (21, 18.6)], (12.5, 13.8), cheek, w=.26, both=True); v.hull([(20.9, 17.2), (22.2, 16.6), (21.6, 18.9), (20.9, 18.9)], 12.6, steel, w=.24)

    # ---- on the right ahead the cabin from which it is steered, on the left a house for the pumps; a sign on both
    box = [(12, 6.6), (20.7, 6.6), (20.7, 13.4), (19.7, 18.3), (12, 18.3)]
    def cabin(c): steel(c); windows(c, (14.4, 17), 2.15, .45, frame=WALL * 1.3, at=-18.3 * (np.abs(c.N[:, 0]) > .7) * np.sign(c.N[:, 0]) + 16 * (np.abs(c.N[:, 1]) > .7) * -np.sign(c.N[:, 1])); dark(c, .3, c.wall * line(c.z - 13.2, .16)); front(c); door(c, 14.2, 6.9, 1.9, 4.8, WALL * .86, on=c.N[:, 1] < -.8)
    def front(c): [studs(c, c.t, c.z - z, 1.5, c.wall, .22) for z in (13.75, 17.75)]; studs(c, c.z, np.abs(np.abs(c.y) - 18.3) - 2.85, 1.6, (c.N[:, 0] > .7) * (c.z < 13), .2)
    def pumps(c): steel(c); dark(c, .3, c.wall * line(c.z - 13.2, .16)); front(c); q = np.maximum(np.abs(c.x - 16.4) - 2.4, np.abs(c.y - 18.3) - 2.2); c.lay(c.roof * step(.5, .4, q), IRON_ * 1.3); c.lay(c.roof * step(.1, 0, q) * step(.2, .32, every(c.y, 1.1)), HOLE); door(c, -15, 6.9, 1.9, 4.8, WALL * .86, on=c.N[:, 1] > .8)
    v.hull(box, (-21.6, -15), cabin, w=.28); v.hull(box, (15, 21.6), pumps, w=.28); v.hatch((15, -18.3, 18.2), 1.5, .35, PALE)
    def plate_(c): steel(c); was, c.t = c.t, c.y; [sign(c, y, 10.1, 3.3) for y in (-18.3, 18.3)]; c.t = was; c.bare = c.all; dark(c, .5, step(.16, .1, c.edge))
    for y in (18.3, -18.3): v.add([face(np.array([(20.75, y - 2.1, 7.6), (20.75, y + 2.1, 7.6), (20.75, y + 2.1, 12.5), (20.75, y - 2.1, 12.5)]), V(1., 0, 0))], plate_, fine=2.6)          # a plate of its own with more points, so that the shield has clean edges
    v.round([(0, .8), (.7, .8), (1, .5), (1, 0)], put((18, -16.6, 18.2), UP), PIPE, 8, w=0); v.round([(0, .18), (4, .1), (4, 0)], put((13, -20.6, 18.2), UP), DARK_, 5, w=0, fine=.5)

    # ---- along each side: engine house with two humps, its bent funnel, low chests, and the bearing of the shaft
    def house_(c): steel(c); q = c.wall * (c.z < 13.2); studs(c, c.t, c.z - 13.72, 1.6, c.wall, .2); dark(c, .36, q * line(every(c.x, 1.9), .16) * (np.abs(c.N[:, 1]) > .7)); dark(c, .3, c.wall * line(c.z - 13.4, .16)); k = np.maximum(np.abs(c.x + 3.5) - 2.6, np.abs(np.abs(c.y) - 18.3) - 2.3); c.lay(c.roof * step(.4, .3, k), IRON_ * 1.3); c.lay(c.roof * step(.1, 0, k) * step(.2, .32, every(c.x, 1.2)), HOLE)
    v.box((-12.8, 4.2), (15, 21.6), (6.5, 14), house_, w=.28, both=True)
    def hump(c): steel(c); q = np.maximum(np.abs(c.a) - 1.9, np.abs(c.c - 1.75) - .95); m = np.abs(c.LN[:, 1]) > .7; c.lay(m * step(.4, .3, q), WALL * 1.35); c.lay(m * step(.06, -.06, q), HOLE); r_ = np.maximum(np.abs(c.b) - 1.9, np.abs(c.c - 1.75) - .95); m = np.abs(c.LN[:, 0]) > .6; c.lay(m * step(.06, -.06, r_), HOLE)
    v.add(solid([[(-2.75 + g, -3.2 + h, z), (2.75 - g, -3.2 + h, z), (2.75 - g, 3.2 - h, z), (-2.75 + g, 3.2 - h, z)] for z, g, h in ((-.1, 0, 0), (1.2, .1, 0), (3.3, .75, .5))], .16), hump, [put((x, 18.3, 13.9)) for x in (-10, 1.4)], both=True)
    bend = [(2.2, 18.3, 17), (2.2, 18.3, 18.7), (1.9, 18.3, 19.8), (1, 18.3, 20.5), (-.2, 18.3, 20.7), (-1.9, 18.3, 20.7)]; v.add(soft(men.pipe(bend, np.array([1.5, 1.5, 1.5, 1.5, 1.5, 1.65]), 10, up=(.01, .02, 1), close=(False, False)), True), lambda c: (c.lay(c.all, PIPE), dark(c, .3, step(-.6, -1.8, c.x)), setattr(c, 'rough', c.all * .5)), both=True, fine=.8)
    v.round([(0, 0), (-.05, 1.6), (.35, 1.66), (.3, 1.25), (-.9, 1.1), (-.9, 0)][1:], put((-1.9, 18.3, 20.7), turned(('z', 180))), lambda c: (c.lay(c.all, PIPE * .8), c.lay(step(1.35, 1.2, np.hypot(c.b, c.c)), HOLE * .6)), 10, w=0, both=True, fine=.7)
    def chest(c): steel(c); dark(c, .3, c.wall * (line(c.z - 10.2, .14) + line(every(c.x, 3.6, 1.2), .14))); c.lay(c.roof * step(.5, .6, c.edge) * .45, STRIPE); dark(c, .3, c.roof * line(c.edge - .55, .12)); studs(c, c.x, np.abs(np.abs(c.y) - 18.2) - 1.7, 1.55, c.roof * step(.8, 1, c.edge), .2)
    for a, b in ((-21.2, -13.2), (4.6, 11.6)): v.box((a, b), (15.4, 21), (6.5, 11.3), chest, w=.28, both=True)
    def bearing(c): steel(c); q = np.maximum(np.abs(np.abs(c.y) - 17) - 1.6, np.abs(c.z - 14.6) - 1.3); m = np.abs(c.N[:, 0]) > .7; c.lay(m * step(.4, .3, q), WALL * 1.3); c.lay(m * step(.06, -.06, q), HOLE)
    v.box((-25, -21.4), (14.2, 19.8), (6.5, 17), bearing, w=.28, top=.25, both=True)

    # ---- the fans: rings that stand on feet, in each five blades on a long shaft
    a, b, out_, up = RING
    def ring_(c): q = np.hypot(c.b, c.c); c.lay(c.all, DARK_); c.lay((q > 7.2) * (band(.5, 1.1, c.a, .08) + band(b - a - 1.1, b - a - .5, c.a, .08)), PALE); c.lay((np.abs(c.LN[:, 0]) > .7) * band(6.75, 7.1, q, .06), PALE * .85); c.lay((q > 7.2) * band(1.1, b - a - 1.1, c.a, .06) * step(.3, .2, every(np.arctan2(c.b, c.c), math.pi / 8) * 7.2) * .7, PIPE)
    v.round([(0, 6.55), (0, 7.3), (b - a, 7.3), (b - a, 6.55), (0, 6.55)], put((a, out_, up)), ring_, 24, w=.24, both=True)
    v.stack([(-29.6, 12.6), (-29.6, 21), (-33.7, 21), (-33.7, 12.6)], [(6.5, -.4), (9.4, 0)], lambda c: (c.lay(c.all, RUBBER_ * .8), dark(c, .3, c.wall * line(every(c.y, 2.1), .15))), both=True, w=.26)
    for turn in (35, 125): v.box((-.25, .25), (-.35, .35), (-6.7, 6.7), DARK_ * 1.5, w=0, at=put((b - .5, out_, up), turned(('x', turn))), both=True, fine=.5)
    for part, s in (('FAN01', -1), ('FAN02', 1)):
        v.on(part); v.round([(0, 0), (.3, .7), (1.2, 1.2), (2.6, 1.3), (3.4, .9), (19.6, .9), (19.6, 0)], put((-32.9, s * 16.8, up)), lambda c: (c.lay(c.all, PIPE), c.lay(band(5.2, 5.9, c.a, .05), DARK_), setattr(c, 'rough', c.all * .5)), 9, w=0, fine=.6)
        def blade(c): c.lay(c.all, mix(rgb(96, 122, 128), rgb(70, 92, 100), step(1, 6, c.c))); c.lay(step(5.35, 5.45, c.c), PALE); c.bare = c.all
        v.add(solid([[(.12, -w, z), (.12, w, z), (-.12, w, z), (-.12, -w, z)] for z, w in ((.9, .7), (3, 1.35), (6.25, 1.15))], 0), blade, [put((-31.4, s * 16.8, up), turned(('z', 38 * s), ('x', i * 72 + 10))) for i in range(5)])
    # Lamps on the roof, a red one and a white one, lit in turn by the game
    v.on('CHASSIS'); v.add(solid([[(-g, -g, z), (g, -g, z), (g, g, z), (-g, g, z)] for g, z in ((1.9, 18.6), (1.2, 19.9))], .12), STEEL * .8, [put((-17.8, y, 0)) for y in (3.6, -2.9)])
    for n, y, z, colour in ((1, 3.6, 20.1, rgb(255, 60, 40)), (2, -2.9, 18.3, rgb(250, 250, 240))): v.on(f'LIGHT0{n}'); v.box((-18.75, -16.85), (y - .95, y + .95), (z - .3, z + .05), lambda c, k=colour: (c.lay(c.all, k), np.add(c.glow, k, out=c.glow)), w=0, fine=2, keep=True)          # one of the two lies below the roof while the other is lit
    v.without = ['MIST03', 'MIST04', 'TREADFX02']; return v
