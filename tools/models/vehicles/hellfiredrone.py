# America's Hellfire drone: a grey wing that is swept like an arrowhead, with a round silver tube down its middle that swallows air in front and glows behind, a fin, upright tips, and two rockets under each side whose noses look out before it.
from vehicles.drones_parts import *

REPLACES, DAMAGED = 'avhelldrone', 'avhelldrone_d'
HAZE, MIST, SLATE, SILVER = rgb(104, 112, 106), rgb(126, 133, 126), rgb(73, 81, 77), rgb(154, 162, 154)

def make(hurt=False):
    v = Drone(drone(HAZE, MIST, SLATE, stain=.12)); v.look.update(side=.66, deep=.42); bend, tip = (lambda P: P), 6.55
    if hurt:
        v.burnt = [(-2.9, 4.6, .2, 3.1, 0), (-.5, -1.5, .3, 2.6, 0)]
        def bend(P): x, y, z = P.T; k = np.clip(y - 2.8, 0, 9); return np.c_[x - .03 * k * k, y - .012 * k * k, z + .045 * k * k]
    front, back = (lambda y: 4.8 - 1.06 * abs(y)), (lambda y: -1.75 - .46 * abs(y))          # of the wing, by how far out

    v.on('CHASSIS')
    def wings(c):
        v.coat(c); y, up = np.abs(c.b), c.LN[:, 2] > .2; f, b = 4.8 - 1.06 * y, -1.75 - .46 * y; c.lay(step(.5, .44, c.a - b) * (y > .9), SLATE * .8); seam(c, np.where(y > .9, c.a - b - .5, 9), np.where(up, y - 2.9, 9), np.where(up & (c.a < f - .9), (y - 4.9), 9), wide=.05, deep=.3)
        c.lay(step(.3, .22, f - c.a), WHITE)
        c.lay(up * step(1.26, 1.1, np.abs(c.b)) * step(3.9, 2.9, c.a) * (c.a > -1.9), DARK * 1.2)          # the joint beside the tube
        q = np.hypot((c.a - 4.36) / 1.15, c.b); c.lay(up * step(.19, .15, q), DARK * .6); c.lay(up * step(.1, .05, q), EYE); c.bare = np.maximum(c.bare, up * step(.2, .15, q))
    rows = lambda end: [((front(y), y, .02 + .01 * y), (back(y), y, .02 + .01 * y), t) for y, t in ((0, .62), (.7, .58), (2, .42), (4.2, .28), (end, .16))]
    left, right = ([q for q in wing(rows(end))] for end in ((5.6 if hurt else tip), tip)); v.add(warped(left, bend) + [mirrored(q) for q in right], wings)
    # Its body: a silver tube, higher and paler than the wing, and its blunt front is a mouth that leans back
    half = lambda x, wide, up, down, n=14: [(x, math.cos(t) * wide, math.sin(t) * (up if math.sin(t) > 0 else down)) for t in np.arange(n) * 2 * np.pi / n]
    lean = lambda k, x, z, n=14: [(x - .52 * k * math.sin(t), math.cos(t) * k * .74, z + .3 * k * math.sin(t)) for t in np.arange(n) * 2 * np.pi / n]          # a ring of the mouth, k as wide as the whole
    def tube(c):
        c.lay(c.all, SILVER); shine = np.exp(-((c.b + .22) / .2) ** 2); c.col = c.col * (1 + .2 * shine)[:, None]; c.lay(.4 * band(-.5, .5, c.a, .25), SILVER * 1.18); seam(c, c.a + .75, c.a - .9, c.a - 2.2, wide=.06, deep=.4); c.lay(step(-1.55, -1.65, c.a), GUN); c.rough = np.full(len(c.a), .45)
        deep = (c.a * .5 + c.c * .866) - (3.2 * .5 + .58 * .866); inside = (c.a > 2.3) * step(.72, .64, np.hypot((c.a - 3.15) / .66, c.b / .74)) * step(-.03, -.1, deep); c.lay(inside, rgb(12, 13, 14)); c.bare = np.maximum(c.bare, inside); c.lies -= 1
    v.add(loft([half(*q) for q in ((-1.86, .74, .62, .58), (-1.2, .84, .78, .62), (.3, .88, .84, .66), (2.0, .84, .82, .6))] + [lean(*q) for q in ((1, 3.2, .56), (.84, 3.22, .61), (.64, 3.2, .57), (.5, 2.95, .25))]), tube)
    def glow(c): q = np.hypot(c.b, c.c); c.lay(c.all, GUN); c.lay(step(.5, .44, q) * (c.a > .05), rgb(236, 140, 40) * 1.5); c.lay(step(.3, .1, q) * (c.a > .05), rgb(255, 226, 150) * 1.6); c.bare = np.maximum(c.bare, step(.5, .46, q)); c.lies -= 1
    v.round([(0, .56), (.34, .54), (.34, .46), (.24, .44), (.24, 0)], put((-1.8, 0, -.05), about('z', 180)), glow, 14, .03)
    fin = wing([((.1, 0, .3), (-1.8, 0, .3), .22), ((-.6, 0, 1.2), (-2.15, 0, 1.2), .16), ((-1.25, 0, 2.15), (-2.5, 0, 2.15), .09)], (0, 1, 0)); v.add(fin, lambda c: (v.coat(c), seam(c, c.a + 1.3 + .38 * c.c, wide=.05, deep=.3)))
    for s in (1, -1):
        y, z = (tip, .08) if s < 0 or not hurt else (None, None)
        if y: v.add(wing([((-2.2, s * (y - .02), z), (-4.72, s * (y - .02), z), .12), ((-3.3, s * (y + .24), 1.08), (-4.86, s * (y + .24), 1.08), .05)], (0, 1, 0)))
    # The badge lies on the wing behind the bar, with grey between them
    thick = lambda x, y: .02 + .01 * y + np.interp(y, (.7, 2, 4.2), (.58, .42, .28)) * np.interp((front(y) - x) / (front(y) - back(y)), (.2, .45, .75, 1), (.46, .5, .28, .03)); spot = lambda x, y: V(x, y, thick(x, y)); x, y = spot(-.3, 2.3) - spot(-1.1, 2.3), spot(-.7, 2.7) - spot(-.7, 1.9); x, y = unit(x), unit(y); up = unit(np.cross(x, y))
    badge(v, put(spot(-.72, 2.3) + up * .03, np.stack([-np.cross(up, x), x, up], 1)), 1.1, 1.15, .8)
    # Rockets: pale, with a black glass nose, a yellow band, and four fins
    def rocket(c): c.lay(c.all, WHITE * 1.2); c.lay(step(2.72, 2.78, c.a), DARK * .6); c.lay(band(2.3, 2.5, c.a, .02), rgb(244, 206, 40)); seam(c, c.a - 1.2, wide=.05); c.lies -= 1
    at = [put((front(y) - 1.9, y, -.42)) for y in (1.75, -1.75, 3.45, -3.45) if not (hurt and y == 3.45)]
    v.add(lathe([(0, 0), (.02, .26), (2.5, .28), (2.85, .23), (3.05, .12), (3.1, 0)], 9, 0), rocket, at); v.add(wing([((.55, 0, 0), (0, 0, 0), .05), ((.25, 0, .44), (0, 0, .44), .03)], (0, 1, 0)), GREY, [m @ put(turn=about('x', a)) for m in at for a in (45, -45)])
    for m in at: x, y, _ = m[:3, 3]; v.box((x + .7, x + 1.9), (y - .07, y + .07), (-.3, .02), GUN, .02)

    # A long bar along each wing in the army's colour
    v.on('HOUSECOLOR01')
    def bar(s, out):
        line = lambda y, k: (front(y) - k, s * y, .06 + .01 * y); thick = lambda y: .5 * (.62 if y < .7 else .62 - .075 * (y + .2)); q = [(y, k) for y, k in ((1.5, 1.15), (out, .72), (out, 1.42), (1.5, 2.0))]
        flat = [np.array(line(y, k)) for y, k in q]; h = [thick(y) for y, k in q]; r = [[f + V(0, 0, a + g) for f, a in zip(flat, h)] for g in (-.1, .035)]; sheets = solid(r, .03); v.add(warped(sheets, bend) if s > 0 else sheets, lambda c: c.lay(c.all, ARMY * 1.12, team=True))
    bar(1, 4.9 if hurt else 5.9); bar(-1, 5.9)
    return v
