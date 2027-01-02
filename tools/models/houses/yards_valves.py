# The valve station: a low house of pale concrete whose walls lean outwards, half of it grey ribs, half a white front with small windows, and three steel pipes that leave it in dark green sleeves, each a little further out than the last, turn a white elbow below a red hand wheel and end in a long closed green sleeve. Three fans stand in the wall above them. The rails below the pipes are the game's.
from houses.yards_halls import *

PALE_, GREY_, STEELY, GREEN_, WHITE_, WHEEL = rgb(186, 176, 164), rgb(116, 108, 102), rgb(150, 140, 146), rgb(34, 58, 51), rgb(255, 252, 244), rgb(206, 26, 20)
def steely(c, seed=3): v = c.b * 0 + np.arctan2(c.c, c.b); c.lay(c.all, STEELY * .9, .35); c.col = c.col * (.88 + .22 * step(-.2, .9, c.N[:, 2]) + .08 * cloud(c.P, .3, seed, 2))[:, None]; c.lay(.6 * np.exp(-(((c.a % 5.4) - 2.7) / .16) ** 2), STEELY * .45); c.lay(.4 * step(.48, .66, cloud(c.P, .35, seed + 4, 3)), rgb(122, 82, 62)); c.lies -= .6
def sleeve(c, seed=5):
    """Dark green, with lighter bands round it"""
    c.lay(c.all, GREEN_, .8); blotch(c, 1.2, .76, .4, seed); q = np.abs(c.a % 3.4 - 1.7); c.lay(.85 * step(.36, .22, q), rgb(104, 122, 118)); c.lay(.6 * np.exp(-((q - .5) / .14) ** 2), GREEN_ * .35); c.col = c.col * (.84 + .34 * step(.1, .95, c.N[:, 2]))[:, None]; c.lay(.3 * step(.56, .7, cloud(c.P, .5, seed, 3)), rgb(104, 84, 62)); c.rough = c.all * .5; c.lies -= 1.
def elbow_(c): c.lay(c.all, WHITE_, .3); c.col = c.col * (.90 + .16 * step(-.1, .9, c.N[:, 2]))[:, None]; c.lay(.25 * step(.56, .7, cloud(c.P, .5, 4, 3)), rgb(150, 128, 104)); c.rough = c.all * .32; c.lies -= 1.
def make(state):
    BURNING.clear(); b = Works(concrete(), state, 1024); wall = lambda c: (concrete(PALE_, (9, 7), 22, 4, .5)(c), c.lay(.5 * upright(c) * step(6, 0, c.z + 3 * (cloud(c.P, .3, 5, 2) - .5)), rgb(112, 100, 80)), c.__dict__.update(col=np.minimum(c.col * (1 + .38 * upright(c))[:, None], 1))); dark = concrete(GREY_, (7, 7), 20, 6, .4)
    Q = (-42.7, 10, -24, 20.6)
    def sides(c):                                                        # grey between its ribs, and on both long sides a bright white field with the windows in it
        wall(c); long_ = np.abs(c.N[:, 1]) > .6; grey = long_ * (c.x < np.where(c.y < 0, -18.3, -14.4)); c.lay(.86 * grey, GREY_ * 1.22); c.lay(.9 * long_ * (1 - grey), WHITE_)
    def white_(c): c.lay(c.all, WHITE_, .6); blotch(c, 1.05, .9, .12, 7); c.lay(.26 * step(.54, .72, cloud(np.c_[c.x * .5, c.z * .07, 0 * c.x], 1., 9, 2)) * step(23, 16, c.z), rgb(150, 138, 124)); c.lay(.4 * step(1.2, .2, c.edge), GREY_); c.lies -= 1
    for s_, x0 in ((-1, -18.2), (1, -14.3)): y = -24.06 if s_ < 0 else 20.66; q = np.array([(x0, y, 6.5), (9.8, y, 6.5), (9.8, y, 22.8), (x0, y, 22.8)]); b.add([face(q[::-s_], V(0, float(s_), 0))], white_); b.pieces[-1].sheets[0].normal = unit(np.array([(-.4 * -s_, s_ * .9, 0), (.9 * -s_, s_ * .45, 0), (.75 * -s_, s_ * .6, -.16), (-.3 * -s_, s_ * .7, -.30)], float))[::-s_]          # it takes its light as if it hung below a wide eave: bright at its foot towards the pipes, shaded above. So the low sun makes it white by day, and the moon, high up, leaves it as dull as the other walls (round 2 of the director; with a normal that leans up it shone by night)
    b.stack(rect(*Q), [(-2, 0), (23.4, 0)], sides, w=.3); b.casts(EDGE_(Q, -.3), (-1, 24))
    def top(c): k = c.N[:, 2] > .7; concrete(rgb(130, 116, 94), (12, 12), 27, 5)(c); c.lay(.45 * k * step(.5, .68, cloud(c.P, .07, 6, 3)), rgb(84, 72, 62)); c.lay(.35 * k * step(.55, .7, cloud(c.P, .16, 9, 3)), rgb(146, 128, 108)); c.col = c.col * (1 + .2 * upright(c) - .14 * k)[:, None]; c.lies -= .2 * k
    R = (-43.5, 12.1, -26, 22.2); b.walls(rect(*R), (22.8, 27), 1.7, (), (), low=26, paint=wall, w=.25); b.floor(EDGE_(R, -1.5), 26.1, top); b.casts(EDGE_(R, -.4), (23, 26.5))
    for x0, x1, y0, y1 in ((-40.6, -28.8, 2.2, 20.4), (-8.4, 7.1, 2.2, 20.4)):          # two sunk fields behind pale kerbs
        for x, y in (((x0 - .7, x0 + .7), (y0, y1)), ((x1 - .7, x1 + .7), (y0, y1)), ((x0 + .7, x1 - .7), (y0 - .7, y0 + .7))): b.box(x, y, (25.6, 27.2), wall, w=.25)
    hatch_ = lambda c: (c.lay(c.all, rgb(176, 160, 138), .8), blotch(c, 1.1, .85, .3, 4), c.lay((c.LN[:, 2] > .5) * step(.55, .7, np.minimum(c.edge, 2)) * (.45 + .5 * ridges(c.b, 1.3)), DARK * 1.4), c.lies.__isub__(.4)); b.share(solid([rect_(-2.6, 2.6, -1.7, 1.7, z) for z in (-.3, 1.)], .2), hatch_, [put((x, y, 26.1)) for x, y in ((-9.7, -8.8), (-9.7, -2.4), (-35.6, -8.8), (-35.6, -2.4), (-26, -16.4))])
    b.share(solid([rect_(-2.5, 2.5, -2.3, 2.3, z) for z in (-.3, 1.2)], .2), lambda c: (c.lay(c.all, rgb(168, 138, 96), .8), blotch(c, 1.15, .8, .4, 6)), [put((-38, -18, 26.1))])
    barrel = lambda c: (c.lay(c.all, rgb(74, 62, 56), .8), np.multiply(c.col, (.50 + .74 * ridges(c.a, 1.15))[:, None], out=c.col), c.lay(.3 * step(.5, .8, c.N[:, 2]), rgb(132, 118, 108)), c.lies.__isub__(.8)); arch_ = [(2.3 * math.cos(q), 2.5 * math.sin(q)) for q in np.linspace(0, np.pi, 7)]; b.share(solid([np.array([(x, y, z) for y, z in arch_]) for x in (-2.9, 2.9)], .15), barrel, [put((x, y, 26.)) for x, y in ((-25, 10.4), (-18.7, 10.4), (-12.4, 10.4), (.4, -6.6))], fine=1.2)          # round vents, dark and ribbed
    # Ribs that lean outwards, a foot all round with low doors in it
    def rib(at, turn, wide, out=4.6, low=6.4): M = put((*at, 0), turned(('z', turn))); b.add(solid([[(-.6, s * wide / 2, -1), (.4, s * wide / 2, -1), (.9, s * wide / 2, low), (out, s * wide / 2, 24.4), (-.6, s * wide / 2, 24.4)] for s in (-1, 1)], .25), wall, M)
    for y in (4.4, -9): rib((10, y), 0, 5., 3.4)
    for y in (-2, ): rib((-42.7, y), 180, 5., 2.4)
    for x in (-21, ): rib((x, 20.6), 90, 5., 2.9); rib((x, -24), -90, 5., 3.4)
    for x in (-39.9, -35.4, -30.8, -26.4): gla.plain_box(b, (x - .7, x + .7), (-25.6, -23.6), (6.2, 22.8), dark)
    for x in (-27.6, -31.6, -35.8, -40.): gla.plain_box(b, (x - .6, x + .6), (20.4, 22.), (6.2, 22.8), dark)
    b.stack(rect(-43.6, 11.4, -25, 21.6), [(-2, 0), (5.6, 0), (6.4, .9)], dark, w=.3)
    for y, w in ((15.7, 5), (5.5, 5), (-9.5, 5), (-19.6, 5)): b.add(solid([[(10.6, y + s * w / 2, -1), (17, y + s * w / 2, -1), (17, y + s * w / 2, 2.6), (11.4, y + s * w / 2, 6.3), (10.6, y + s * w / 2, 6.3)] for s in (-1, 1)], .25), dark)
    green_box = lambda c: (c.lay(c.all, GREEN_ * 1.1, .8), blotch(c, 1.2, .76, .4, 6), c.lay(.8 * step(.36, .22, np.abs(c.x % 3.4 - 1.7)), rgb(104, 122, 118)), c.lies.__isub__(1))
    for x0, x1 in ((-39.2, -25.6), (-6, 7.6)): b.box((x0, x1), (-27.8, -24), (-1, 4.6), green_box, w=.3)
    hung(b, [on(s, x, z, (-42.7, 10, -24, 20.6)) for s, x, z in [(0, x, z) for x in (-13, -6.6, -.2, 6.2) for z in (9.6, 16)] + [(2, x, z) for x in (-9.7, -4.1, 1.5, 7.1) for z in (9.6, 16)] + [(3, y, 15) for y in (-18, -11, 8, 15)]], 4., 3.2, grid_window(4., 3.2, 2, 1, rgb(84, 90, 88), rgb(146, 144, 136), (), False, .4), .2, rgb(178, 174, 164), .4)
    # Fans, pipes, hand wheels, the culvert
    def fan_(c): q = np.hypot(c.b, c.c); a = np.arctan2(c.c, c.b); steely(c); face_ = c.LN[:, 0] > .5; c.lay(face_ * step(2.4, 2.2, q), DARK * .8); c.lay(face_ * step(2.15, 2., q) * (np.cos(a * 4 + .5) > .15), STEELY * .95); c.lay(face_ * step(.7, .55, q), STEELY * .6)
    b.share(lathe([(-.5, 3), (1., 3), (1., 2.4), (.6, 2.3), (.6, 0)], 16, .12), fan_, [put((10, y, 16.9)) for y in (10.6, -1.8, -14.4)], fine=1.3)
    for i, (y, x1, s0, s1, t0, t1) in enumerate(((10.7, 25.1, 17.6, 19., 13.6, 16.6), (-1.7, 32.3, 20.4, 25.4, 1.6, 12.6), (-14.4, 39.3, 24.4, 32.5, -10.6, 10.4))):
        b.round([(0, 2.7), (2.6, 2.7), (3.2, 1.9)], put((9.8, y, 10.4)), steely, 12, w=.12); b.tube([(11, y, 10.4), (x1 - 4, y, 10.4)], 1.45, steely, 10); b.tube([(x1, y + 3, 10.4), (x1, 25.4, 10.4)], 1.45, steely, 10)
        b.round([(0, 1.5), (0, 2.25), (s1 - s0 + 1.6, 2.25), (s1 - s0 + 1.6, 1.5)], put((s0 - 1.4, y, 10.4)), sleeve, 12, w=.1); b.round([(0, 1.5), (0, 2.15), (t1 - t0, 2.15), (t1 - t0, 1.5)], put((x1, t0, 10.4), about('z', 90)), sleeve, 12, w=.1)
        b.tube([(x1 - 5.6, y, 10.4), (x1 - 2., y, 10.4), (x1 - .6, y + .6, 10.4), (x1, y + 2., 10.4), (x1, y + 4., 10.4)], 1.95, elbow_, 10); b.round([(0, 2.35), (.8, 2.35)], put((x1 - 6, y, 10.4)), elbow_, 12, w=.1); b.round([(0, 2.35), (.8, 2.35)], put((x1, y + 3.6, 10.4), about('z', 90)), elbow_, 12, w=.1)
        b.casts([(11, y - 1), (x1 + 1, y - 1), (x1 + 1, 25), (x1 - 1, 25), (x1 - 1, y + 1), (11, y + 1)], (9.6, 11.4)); red = lambda c: (c.lay(c.all, WHEEL, .5), np.multiply(c.col, (.8 + .3 * step(0, .9, c.N[:, 2]))[:, None], out=c.col), c.lies.__isub__(1.))
        b.add(lathe([(0, .42), (2.4, .42), (2.4, 0)], 7, 0), steely, put((x1, y, 11.8), UP), fine=.6); b.tube([(x1 + 1.9 * math.cos(q), y + 1.9 * math.sin(q), 14.) for q in np.linspace(0, 2 * np.pi, 11)], .42, red, 5, fine=.8); b.rods([((x1 - 1.8 * math.cos(q), y - 1.8 * math.sin(q), 14.), (x1 + 1.8 * math.cos(q), y + 1.8 * math.sin(q), 14.)) for q in (.3, 1.87)], .3, red)
        b.round([(0, 1.6), (0, 3.), (10.4, 3.), (13.6, .9), (13.9, 0)], put((x1, 24.4, 10.4), about('z', 90)), sleeve, 10, w=.15); b.casts([(x1 - 2.6, 24.6), (x1 + 2.6, 24.6), (x1 + 2.6, 35), (x1, 38), (x1 - 2.6, 35)], (8, 13)); b.box((x1 - .8, x1 + .8), (29.4, 30.6), (-1, 7.8), iron(rgb(52, 52, 50), .3), w=.15)
    little_lies(b, .6); b.replaces = ['zbvalvstat', 'zbvalvstat_g']; b.without += ['FAN03', 'FAN04', 'FAN05']; return b
