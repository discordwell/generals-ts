# The shopping centre with the violet cube (AsianMegaMall01): a long white hall of square panels, its narrow end all green glass between white frames with red arches over the doors, moving stairs in glass tubes down its front; a striped tower at the other end with a great red board on the roof, a violet cube with a pale ring on the hall, and behind it a low wing whose walls slant, white and black in turn
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnmegamal')
WHITE, JOINT, ROOF_, BLACK, GREEN_, VIOLET, LILAC, RED_, NIGHT, MAUVE = rgb(238, 234, 216), rgb(128, 120, 106), rgb(168, 160, 142), rgb(28, 28, 32), rgb(42, 72, 64), rgb(70, 58, 132), rgb(168, 164, 196), rgb(188, 52, 44), rgb(40, 52, 104), rgb(206, 196, 200)
HALL = [(2.7, -49.5), (12.5, -66), (35, -66), (44.5, -49.5), (44.5, 20), (2.7, 20)]; LEVELS = [0, 13.2, 26.4, 39.6, 52.8, 66]; STRIPES = [0, 12, 25, 39, 52, 65, 77]
def squares(c, u, v, w, h): plaster(WHITE, 3)(c); streaks(c, c.z.max(), .2, seed=4); joints(c, (w / 3, u, 0), (h / 3, v, 0), dark=.5, wide=.3); c.col = c.col * (.95 + .08 * one(np.floor(u / w * 3), np.floor(v / h * 3)))[:, None]
def glassy(lit, seed):
    def f(c, u, v, w, h): glazed(c, u, v, (-.1, w + .1, -.1, h + .1), (4, 4), GREEN_, .34, rgb(120, 136, 124), lit, V(.6, 1., .7), seed, 1.5, shine=.85); side = np.minimum(u, w - u); c.lay(step(1.3, 1.1, side), WHITE * .96); c.glow = c.glow * step(1., 1.4, side)[:, None]
    return f
def door_(c, u, v, w, h): plaster(WHITE * .84, 5)(c); glazed(c, u, v, (1.3, w - 1.3, .3, 8.6), (4, 1), rgb(66, 84, 88), .35, WHITE * .7, 1., PALE, 4, 1.5); c.lay(band(9.2, 11.8, v, .1), RED_ * .9); c.glow = c.glow + V(.8, .2, .14) * (.6 * band(9.4, 11.6, v, .1))[:, None]
def slats(c, u, v, w, h): k = np.floor(v / h * 10 + .5) % 2; c.lay(c.all, WHITE * .95, .7); c.lay(k * 1., BLACK, .6); c.col = c.col * (.95 + .06 * one(np.floor(v / h * 10)))[:, None]; joints(c, (w, u, 0), dark=.2, wide=.3); c.lies -= k
def show(c, u, v, w, h): plaster(MAUVE, 4)(c); glazed(c, u, v, (.4, w - .4, 1.4, h - 1.2), (3, 1), rgb(196, 192, 200), .3, WHITE * .95, 1., COOL, 5, 1.15, shine=.85)
def shops(c, u, v, w, h): plaster(WHITE * .74, 6)(c); glazed(c, u, v, (.5, w - .5, .4, 6.8), (3, 1), rgb(62, 78, 84), .32, WHITE * .6, 1., PALE, 6, 1.6); q = one(np.floor(u / w * 2), 3.); c.lay(band(7.4, 10.8, v, .1), RED_ * .9); c.lay(band(7.4, 10.8, v, .1) * (u > w / 2), rgb(56, 84, 140)); c.glow = c.glow + c.col * (.7 * band(7.5, 10.7, v, .1))[:, None]
TILES = {'w': (squares, None), 'g': (glassy(.95, 3), None), 'G': (glassy(.8, 6), None), 'd': (door_, None), '=': (slats, None), 'o': (show, None), 's': (shops, None)}
def hall(i, j, n, s): return ('d' if s == 0 else 'gG'[(i + j + s) % 2]) if i < 3 else 'w'
def tower(i, j, n, s): return 's' if s == 0 else 'o' if s == 2 else '='
BLOCKS = {'hall': Block(HALL, LEVELS, hall, TILES, 13.4, sheet(ROOF_, ROOF_ * .82, 4, .7, 7.2, patches=[(6, 18, 6, 18), (30, 43, -30, -12)], stains=[(36, -4, 7), (14, -28, 5)]), plaster(WHITE * .95, 4), 1.5, seed=4, inside=rgb(140, 134, 122)), 'tower': Block(oblong(2, 45, 20, 43), STRIPES, tower, TILES, 11, sheet(ROOF_, ROOF_ * .82, 6, .7, 7.2, patches=[(24, 40, 23, 31)]), plaster(WHITE * .9, 4), 1.4, seed=6, inside=rgb(140, 134, 122)), 'end': Block(oblong(11.5, 35.5, 43, 66), STRIPES, tower, TILES, 11.6, sheet(ROOF_, ROOF_ * .82, 7, .7, 7.2), plaster(WHITE * .9, 4), 1.4, seed=7, inside=rgb(140, 134, 122))}
WOUNDS = {'damaged': dict(end=[(36, 66, 13, 52)], hall=[(3, -48, 11, 46)]), 'ruin': dict(end=[(37, 67, 23, 22)], hall=[(2, -46, 22, 26), (46, -20, 15, 36)], tower=[(2, 30, 13, 50)])}
BURNT = {'damaged': [(45, -38, 34, 12), (24, -66, 22, 11), (2, 34, 34, 11), (45, 30, 40, 10), (22, -2, 66, 13), (-34, 8, 18, 12), (-14, -34, 30, 9), (-20, -8, 46, 11)], 'ruin': [(45, -42, 26, 17), (45, 6, 42, 14), (22, -66, 24, 16), (2, 28, 30, 14), (22, 66, 34, 14), (24, -14, 66, 17), (-16, 0, 46, 17), (-36, 14, 16, 15), (-16, -34, 24, 13)]}
LOW, HIGH = [(-45.5, -42), (2.9, -42), (2.9, 40), (-45.5, 40)], [(-29, -24), (2.9, -24), (2.9, 22), (-29, 22)]
def wing(c):
    """White and black in turn, all round"""
    plaster(WHITE, 4)(c); c.lay(band(11.4, 21., c.z, .15), BLACK); c.lay(band(28.4, 38.6, c.z, .15), BLACK); glass_ = band(11.4, 21., c.z, .15) + band(28.4, 38.6, c.z, .15); sky = step(0, 1, np.where(c.z < 24, (c.z - 11.4) / 9.6, (c.z - 28.4) / 10.2)); c.lay(glass_ * .5 * sky, rgb(64, 70, 80), .4)
    q = np.floor(c.t / 3.6); k = one(q, c.z > 24, 3.); bar = np.abs((c.t / 3.6) % 1 - .5) * 3.6; c.lay(glass_ * step(1.55, 1.7, bar), rgb(70, 70, 76)); c.lay(band(-1, 7.6, c.z, .2), MAUVE * .84); c.lies -= glass_
    if now['much']: gone = broken(c, glass_, q + 32, (c.z > 24) * 1., (c.t / 3.6) % 1, np.where(c.z < 24, (c.z - 11.4) / 9.6, (c.z - 28.4) / 10.2), 3.6, 9.8, 3., rgb(120, 130, 140))
    else: gone = 0
    c.glow = c.glow + mix(np.broadcast_to(V(1., .5, .76), c.col.shape), V(1., 1., .62), step(.3, .7, sky)) * (glass_ * (1 - gone) * (.3 + .55 * k) * step(1.7, 1.5, bar) * .8)[:, None]
def tube_(c):
    """A glass tube for moving stairs, its ribs pale"""
    c.lay(c.all, rgb(176, 186, 156), .5); c.lay(.6 * step(.3, -.2, c.N[:, 2]), rgb(104, 120, 100)); k = np.abs((c.y / 4.1) % 1 - .5) * 4.1; c.lay(step(1.5, 1.7, k), WHITE); c.lay(step(.9, .6, c.edge), WHITE); c.lay(step(-.1, -.7, c.N[:, 2]) * .4, DARK); q = one(np.floor(c.y / 4.1)); c.col = c.col * (.86 + .24 * q)[:, None]; c.lies -= 1
    if now['much']: gone = (q < now['much'] + heat(c.P, now['fires'])) * step(1.7, 1.4, k); c.lay(gone, DARK * .5)
    else: gone = 0
    c.glow = c.glow + V(.3, 1., .34) * (.95 * step(1.7, 1.4, k) * (1 - gone) * (.7 + .3 * q))[:, None]

def make(state='whole'):
    ground = [(-45.5, -42), (2.7, -42), (12.5, -66), (35, -66), (44.5, -49.5), (45, 43), (35.5, 66), (11.5, 66), (2, 43), (-45.5, 40)]; b, up = house('cbnmegamal', state, BLOCKS, WOUNDS, (ground, None), BURNT.get(state, ()), grime=1.7 if state == 'ruin' else 1.2, colour=WHITE * .9)
    if state == 'rubble': mound(b, [(5, -46), (14, -62), (34, -62), (42, -48), (42, 40), (5, 40)], 17, (WHITE * .85, GREEN_ * 1.5, rgb(120, 112, 98), BLACK * 2), 6, posts=5, tall=(10, 17), peak=(24, -8)); mound(b, oblong(-42, 3, -38, 36), 11, (WHITE * .85, BLACK * 2.4, rgb(120, 112, 98)), 8, posts=3, tall=(8, 13), peak=(-16, 2)); ducts(b, [(-30, -16), (-20, -10), (-20, 2)], 9, 4, 4.4, rgb(186, 184, 172)); lying(b, 34, 8, 20, 52, 12, 34, 20, RED_, rgb(212, 206, 190), 'rim', 14); lying(b, 42, -24, 15, 40, 70, 24, 7, NIGHT, rgb(92, 158, 190), 'side', -8); lying(b, 22, -48, 16, 34, 200, 20, 20, LILAC, VIOLET, ('ring',), 10, edge=VIOLET, frame=1.6); strew(b, ground, 54, 5, (1.2, 3.6), (WHITE * .9, WHITE * .5, SOOT * 1.3)); return b
    ruin, whole = state == 'ruin', state == 'whole'
    since = len(b.pieces); net = lambda i, n: np.array([[(*(V(*A) + (V(*E) - V(*A)) * t), z) for t in np.linspace(0, 1, n)] for A, E, z in ((LOW[i], LOW[(i + 1) % 4], 0), (HIGH[i], HIGH[(i + 1) % 4], 46.2))])
    for i in (0, 2, 3): q = net(i, 2); b.add([grid(q, np.broadcast_to(unit(np.cross(q[0, 1] - q[0, 0], q[1, 0] - q[0, 0])), q.shape))], wing, fine=.85)
    if ruin: tear(b, since, [(-38, -22, 20, 9), (-20, 30, 34, 8), (-34, 20, 40, 6)], 3)
    b.roof(HIGH, 46.2, 1.2, 1., paint=sheet(ROOF_, ROOF_ * .8, 8, .7, 7.2, True, patches=[(-26, -14, -20, -4)], stains=[(-8, 12, 6), (-20, 4, 4)]), edge=plaster(WHITE * .92, 5), holes=[ragged(-15, 4, (9, 11), 4)] if ruin else (), fine=.5)
    if ruin: b.floor(oblong(-34, 2, -30, 28), 30, DARK * 1.2); fallen(b, [(-15, 4, 30, 8, 9, 6, 14)], WHITE * .7)
    b.cast.append(solid([np.c_[flatly(q) * .97, np.full(4, z)] for q, z in ((LOW, -1.), (HIGH, 46.))], 0))
    def cube():
        def paint(c):
            u, v = np.where(np.abs(c.N[:, 0]) > .5, c.y + 60, c.x - 12.6), c.z - 66; plaster(WHITE * .84, 4)(c); f = np.abs(c.N[:, 2]) < .5; plainly(c, u, v, 23.3, 23, LILAC, VIOLET, ('ring',), f * 1., 1.1, VIOLET, 1.7); back = c.N[:, 1] > .5; c.lay(back * 1., rgb(112, 106, 116)); c.lay(back * .7 * ridges(u, 3.4), BLACK); c.glow = c.glow * (1 - back)[:, None]
        b.add(slabby((12.6, 35.9), (-60, -36.7), (65.6, 89)), paint, fine=.8)
    b.lean = put((24, -48, 66), turned(('x', 9), ('y', -14), ('z', 8))) @ put((-24, 48, -68)) if ruin else np.eye(4); cube(); b.lean = np.eye(4); b.casts(oblong(13, 35.5, -59.6, -37), (64, 88 if not ruin else 84))
    [b.add(solid([[(-4.3, y0, 0), (4.3, y0, 0), (4.3, y1, 0), (-4.3, y1, 0)], [(-.7, y0 + 1.6, 7.2), (1.3, y0 + 1.6, 7.2), (1.3, y1 - 1.6, 7.2), (-.7, y1 - 1.6, 7.2)]], 0), lambda c: (c.lay(c.all, mix(rgb(150, 160, 166), rgb(228, 232, 232), step(0, 7, c.c + .3 * c.a)), .4), joints(c, (4.4, c.b, 0), dark=.3, wide=.25), c.lay(step(.6, .4, c.edge) * (np.abs(c.LN[:, 2]) < .99), rgb(222, 222, 214)), c.lies.__isub__(.7)), put((18, 0, 66)), fine=.9) for y0, y1 in ((-36.4, -24.6), (-23.4, -11)) if not (ruin and y0 > -30)]; up('hall', 27, 10, 5) and (coolers(b, (31.4, 10.5, 66), 3, 6.4, 90, 4.4, rgb(176, 174, 162)), plant(b, (24.6, 9, 66), (5.6, 17, 4.8), 0, rgb(160, 156, 142))); up('tower', 8, 32, 5) and (plant(b, (8.2, 29, 77), (7.6, 11, 7), 0, rgb(170, 164, 146)), ducts(b, [(8.2, 34), (8.2, 40), (16, 40)], 77, 4, 4.4, rgb(186, 184, 172)))
    parapet_casts(b, BLOCKS['hall'].plan, 66, 1.5, 1., [q[:3] for q in WOUNDS.get(state, {}).get('hall', ())])
    def board(): sign(b, 34.4, 42.6, 79.2, 0, 37.8, 22.4, RED_, rgb(212, 206, 190), 'rim', .8, rgb(222, 218, 202), shine=.7); [b.bar((33.6, y, 99), (14, y, 77), [(-1.2, -.7), (1.2, -.7), (1.2, .7), (-1.2, .7)], rgb(196, 192, 176), w=0, fine=.6) for y in (29.5, 56.5)]
    if ruin: b.lean = put((34, 50, 77.4), turned(('x', -33), ('y', -24), ('z', 6))) @ put((-34.4, -58, -79.2)); sign(b, 34.4, 42.6, 79.2, 0, 37.8, 22.4, RED_, rgb(212, 206, 190), 'rim', .8, rgb(222, 218, 202), shine=.5); b.lean = np.eye(4); b.bar((32, 56, 77), (22, 50, 98), [(-1.2, -.7), (1.2, -.7), (1.2, .7), (-1.2, .7)], rgb(196, 192, 176), w=0, fine=.6)
    else: board()
    for z in (54, 33):                                                   # the moving stairs, one tube above the other
        line = [(19.8, z), (1.5, z), (-28, z - 14.5), (-48.6, z - 14.5)]; ring = [(0, -6.6), (2.3, -4.2), (2.3, 4.2), (0, 6.6)]; at = np.array([[(44.4 + d, y, h + e) for d, e in ring] for y, h in line]); faces = []
        for k in range(3): q = np.transpose(at[:, k:k + 2], (1, 0, 2)); n = unit(np.cross(q[0, 1] - q[0, 0], q[1, 0] - q[0, 0])); n = n if n[0] + n[2] * .01 > 0 else -n; faces.append(grid(q, np.broadcast_to(n, q.shape)))
        first = len(b.pieces); b.add(faces, tube_, fine=.9); ruin and tear(b, first, [(46, -20, z - 10, 8)], 3)
    for y, q, ink in ((-43.4, rgb(214, 184, 62), NIGHT), (-33, NIGHT, rgb(214, 184, 62))): (whole or y < -40) and sign(b, 44.9, y, 2.6, 0, 9.4, 7.6, q, ink, 'foot', shine=.8)
    sign(b, 44.9, -4, 3.4, 0, 24, 15, rgb(208, 200, 184), RED_, 'side', shine=.9); ruin or flagboard(b, 45, 20.4, 19, 0, 8., 57.4, NIGHT, rgb(92, 158, 190), 'head', shine=1.)
    for x, y, out in ((23.8, -66.3, -90), (40.2, -58, -30), (7.2, -58, 210)):       # on the glass end: two upright fields of colour, and a red arch over each door
        d, s = (V(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in (out, out + 90)); [sign(b, *(V(x, y) + s * t + d * .5), 20, out, 2.6, 42 if not (ruin and t > 0) else 20, q, rgb(216, 190, 120), 'foot', shine=.7, frame=.25) for t, q in ((-4.2, rgb(196, 84, 40)), (4.2, rgb(52, 130, 84)))]
        M = put((*(V(x, y) + d * .2), 8.4), turned(('z', out))); b.add([panel(np.eye(4), [(6 * math.cos(t), 5.4 * math.sin(t)) for t in np.linspace(0, np.pi, 9)])], lambda c: (c.lay(c.all, RED_, .6), c.lay(step(.62, .58, np.hypot(c.a / 6, c.b / 5.4)), RED_ * .5), np.add(c.glow, V(.55, .08, .05), out=c.glow)), M @ put((1.4, 0, 0), turned(('x', 90), ('z', 90))))
    b.hurt and strew(b, ground, 40 if not ruin else 56, 5, (1.2, 3.2), (WHITE * .9, WHITE * .5, SOOT * 1.3)); return b
