# The shop for lamps and wireless sets, on the plot of AsianElectricRetail: a low house round a street corner, hollowed out behind, all of small panes of blue glass in which by day a pale sky stands, below them a broad dark shop front with two strips of red, yellow and blue pictures; in the corner stands a tower with six sides that is wider above than below and narrows to its top
# How it falls: its left wing has gone down on its own shop windows, the crown of the tower has burst; soot takes the sky from its glass, and it is deep blue
from houses.asia2_rubble import *

SIZE = 1024; REPLACES = names('cbnelecrtl'); SHEET, FRAME_, ROOF_, RED_, CYAN, YELL, INK, PALE_ = rgb(171, 168, 179), rgb(58, 62, 74), rgb(133, 128, 115), rgb(176, 48, 44), rgb(60, 146, 158), rgb(196, 162, 62), rgb(40, 46, 62), rgb(206, 200, 184)
HUES = (RED_, CYAN, YELL)
def ribbed(c, v, base=SHEET, pitch=1.3):
    """Small panes of blue glass between pale bars. By day the sky lies on them; the more the house has burnt the less of it is left, and they are blue as they are by night"""
    u = np.where(np.abs(c.LN[:, 2]) > .5, c.a, c.t); burnt_ = now['much']; row = np.floor(v / 2.9); cell = one(np.floor(u / 1.7), row, 3); clear = .84 - 1.15 * min(burnt_, .62); sky = np.clip(clear + .22 * (cloud(c.P, .09, 8, 3) - .5) + .1 * (cell - .5), .04, .9); blue = rgb(38, 62, 150) * (.72 + .5 * cell + .3 * step(0, 1, v / 2.9 % 1))[:, None]; c.lay(c.all, mix(blue, np.broadcast_to(base, c.col.shape), sky), .4); bar = np.maximum(step(.2, .1, np.abs((u / 1.7) % 1 - .5) * -1.7 + .85), step(.3, .18, np.abs((v / 2.9) % 1 - .5) * -2.9 + 1.45)); c.lay(bar * .7, rgb(186, 190, 204)); c.glow = c.glow + V(.045, .11, .34) * (.42 * (np.abs(c.N[:, 2]) < .8) * (1 - .6 * bar) * (.6 + .7 * cell))[:, None]
def high_(c, u, v, w, h): ribbed(c, v); c.lay(.5 * step(1., 0, v), DARK)
def show(k, lit=True):
    """Two rows of shop windows, above each a strip of boards with pictures"""
    def f(c, u, v, w, h):
        c.lay(c.all, FRAME_, .6)
        for a, z0, z1 in ((0, .5, h * .34), (1, h * .5, h * .84)): pane(c, u, v, .3, w - .3, z0, z1, 3, lit, rgb(70, 112, 116), glass=rgb(30, 46, 54), colour=V(1.15, 1.2, .7))
        for a, z0, z1 in ((0, h * .36, h * .47), (1, h * .86, h * .98)): signboard(c, u, v - z0, w, z1 - z0, INK * .8 if (k + a) % 3 else HUES[k % 3], np.minimum(HUES[(k + a) % 3] * 1.25, 1) if (k + a) % 3 else PALE_, [['lamp', 'ring', 'bolt', 'sun'], ['ring', 'lamp', 'sun', 'fan'], ['sun', 'bolt', 'fan', 'lamp']][(k + a) % 3], on=field(u, v, .2, w - .2, z0, z1), frame=.12, shine=1.5)
    return f
def belt_(k):
    """A storey of the tower: glass, and below it a strip of boards"""
    def f(c, u, v, w, h): ribbed(c, v); pane(c, u, v, .2, w - .2, h * .3, h * .92, 3, True, FRAME_ * 1.5, glass=rgb(34, 50, 84), across=1, colour=V(1.15, 1.2, .7)); signboard(c, u, v, w - .4, h * .26, INK * .8 if k else HUES[0], PALE_ if k != 1 else np.minimum(HUES[1] * 1.25, 1), [['sun', 'lamp', 'bolt'], ['lamp', 'ring', 'sun'], ['fan', 'sun', 'lamp']][k], on=field(u, v, .2, w - .2, .1, h * .26), frame=.12, shine=1.5)
    return f
def mark_(c, u, v, w, h): ribbed(c, v); r = w * .36; x, y = (u - w / 2) / r, (v - h * .5) / r; pic = MARKS['bolt'](x, y) * (np.abs(x) < 1) * (np.abs(y) < 1); c.lay(pic, RED_ * 1.1, .6); c.glow = c.glow + RED_ * (1.1 * pic)[:, None]
TILES = {'h': (high_, None), 'm': (mark_, None), 'B': (belt_(0), None), 'C': (belt_(1), None), 'D': (belt_(2), None), 'w': (front(SHEET, None), None)} | {'s%d' % k: (show(k), None) for k in range(3)} | {'e': (lambda c, u, v, w, h: (high_(c, u, v, w, h), leaves(c, u, v, w / 2 - 2, w / 2 + 2, 0, 8, FRAME_)), None)}
hollow = [(-18 + 16 * math.cos(t), 18 - 16 * math.sin(t)) for t in np.linspace(.02, np.pi / 2 - .02, 6)]
BODY = [(-27.2, -27.4), (3.2, -27.4), (27.2, -3.4), (27.2, 27.6), (-2., 27.6)] + hollow + [(-27.2, 2.)]; six = lambda r, x=12.4, y=-12.8: [(x + r * math.cos(t), y + r * math.sin(t)) for t in np.arange(6) * np.pi / 3 + math.radians(15)]
def kind(i, j, n, s):
    if s == 0: return 'e' if i == 4 or (i == 3 and j == 1) else 's%d' % ((i + j) % 3)
    return 'h'
BLOCKS = {'body': Block(BODY, [0, 11.4, 29.6], kind, TILES, 10, concrete(ROOF_, (9, 9), seed=5), lambda c: ribbed(c, c.z), 1.3, False, 3), 'foot': Block(six(10.4), [0, 11.4], lambda i, j, n, s: 's%d' % (i % 3), TILES, 12, None, None, .1, False, 4),
          'tower': Block(six(13.2), [11.4, 20.6, 29.8, 39.8], lambda i, j, n, s: ('B' if i % 2 else 'C') if s == 0 else ('D' if i % 2 else 'B') if s == 1 else 'm' if i in (0, 4, 5) else 'h', TILES, 14, None, None, .1, False, 6)}
FIRES = {'damaged': [(-10, -27, 20, 9), (4, 8, 30, 10), (22, -20, 24, 8)], 'ruin': [(-16, -26, 12, 11), (-10, -8, 26, 12), (20, 12, 30, 12), (8, -24, 30, 11), (27, 6, 12, 9)], 'rubble': [(-12, -12, 5, 12), (12, 14, 5, 12)]}

@seasons(REPLACES)
def make(state='whole'):
    b, up = house('cbnelecrtl', state, BLOCKS, (BODY, concrete(rgb(140, 134, 122), (6, 6))), FIRES.get(state, ()), gaps={'body': {(0, 0, 0), (0, 1, 0)}, 'tower': {(4, 0, 1)}} if state == 'ruin' else {'body': {(0, 0, 0)}} if state == 'damaged' else (), colour=rgb(168, 164, 160)); strewn(b, oblong(-27.2, 27.2, -27.4, 27.6), 48, 8.)
    if state == 'rubble':                                                # the two wings with their shop windows round two hills, and in the corner the stump of the blue tower
        crown(b, BLOCKS['body'], 10.4, 1.5, 4, {0: 11, 1: 9, 3: 12, 4: 14}, None, None, .42); crown(b, BLOCKS['tower']._replace(plan=six(11.6), levels=[0, 11.4, 20.6, 30], kind=lambda i, j, n, s: 's%d' % (i % 3) if s == 0 else 'h'), 17, 2.4, 7, {0: 24, 2: 15, 4: 26, 5: 20}, None, None, .4)
        pale = (rgb(150, 150, 152), rgb(96, 96, 100), SHEET * .7, rgb(44, 44, 48)); hill(b, (-26, 3), (-26, 1), 3.5, [(-11, -11, 9, 15)], pale, 5); hill(b, (-1.5, 26), (-1, 26.4), 3.5, [(13, 12, 10.5, 16)], pale, 7)
        for at, tip, t in (((-12, -9, 13), (0, 9), 24), ((16, 9, 14.4), (0, -11), 112)): slab_of(b, at, (23, 3.4), tip, t, planks(rgb(126, 84, 56), 1.6), 1.1)
        slab_of(b, (-19, -16, 9), (11, 8), (20, 8), 18, high_, .5, 4); slab_of(b, (8, 17, 13.4), (12, 9), (-18, 14), 50, high_, .5, 6); lay_board(b, (7, -3, 14), 52, 34, 11, 9.4, INK, [RED_ * 1.2], ['bolt'], edge=SHEET * .8, frame=.4); lay_board(b, (-20, -30.4, .8), 84, 12, 14, 3.6, RED_, [PALE_], ['lamp', 'ring', 'sun'], edge=INK); return b
    nail(b, in_bays(BLOCKS['body'], {'s%d' % k: [(.5, .18, 8.4, 3.4), (.5, .66, 8.4, 3.4)] for k in range(3)}) + in_bays(BLOCKS['tower'], {k: [(.5, .6, 10.5, 5.)] for k in 'BCD'}) + in_bays(BLOCKS['foot'], {'s%d' % k: [(.5, .18, 8.6, 3.4), (.5, .66, 8.6, 3.4)] for k in range(3)}), .5, rgb(204, 180, 134), 5); coils(b, round_rim(BODY[:5] + [(-2, 18), (-12, 12), (-27.2, 2)], 30.6, 4) + [((-22, -31.6), (0, -31.4), .2), ((30.8, 2), (30.6, 22), .2)])
    cap_ = np.array(six(13.3)); c = cap_.mean(0)
    since = len(b.pieces)
    ring = lambda k, z: np.c_[c + (cap_ - c) * k, np.full(6, z)]; net = np.array([ring(1, 39.7), ring(.74, 48.8), ring(.64, 48.8), ring(.6, 46.4)]); net = np.concatenate([net, net[:, :1]], 1)
    for i in range(6):
        p = net[:, i:i + 2]; n = unit(np.cross(p[0, 1] - p[0, 0], p[1, 0] - p[0, 0])); b.add([grid(p[:2], np.broadcast_to(n, (2, 2, 3)))], lambda c: ribbed(c, c.z), fine=.8); b.add([grid(p[1:3], np.broadcast_to(V(0, 0, 1.), (2, 2, 3))), grid(p[2:4], np.broadcast_to(-n * (1, 1, 0) + (0, 0, .2), (2, 2, 3)))], SHEET * 1.08, fine=.6)
    b.add([face(ring(.61, 46.5), V(0, 0, 1.))], concrete(ROOF_, seed=3), fine=.5); state != 'ruin' and b.casts(c + (cap_ - c) * .8, (39, 46)); state != 'ruin' and aerial(b, (c[0] + 3, c[1], 46.4), 4., 40)
    state in ('damaged', 'ruin') and tear(b, since, [(6, -22, 45, 7.), (20, -8, 46, 5.)] if state == 'ruin' else [(6, -22, 44, 4.)], fine=2.5); state == 'ruin' and b.add([panel(put((0, 0, 40)), six(12.6))], floor_(BROKEN * .6), fine=.5)
    if up('body', -14, -12, 3): coolers(b, (-14, -10, 29.6), 3, 3.4, 90, 2.6)
    if up('body', 14, 14, 3): b.box((9, 17), (11, 18), (29.3, 31.6), rgb(176, 172, 160), w=.25, fine=.6); b.fan((13, 14.5, 31.5), 2.4, None, rgb(160, 158, 150), high=.8)
    if up('body', 20, 3, 2): b.vent((20, 4, 29.6), (4, 4, 2.2), paint=rgb(160, 158, 150))
    if state == 'ruin': bent(b, [(-29, -29, 11), (-6, -29, 9), (3, -29, 1), (30, -29, 0), (30, 30, 1.5), (-4, 30, 0), (-29, 4, 3.5), (0, -2, 1)], [(0, 1, 6), (1, 7, 6), (1, 2, 7), (2, 3, 7), (3, 4, 7), (4, 5, 7), (5, 6, 7)], 2, 30)
    elif state == 'damaged': bent(b, [(-29, -29, 3), (-4, -29, 0), (30, -29, 0), (30, 30, 0), (-29, 4, 0)], [(0, 1, 4), (1, 2, 3), (1, 3, 4)], 9, 30)
    return b
