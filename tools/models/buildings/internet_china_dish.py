# What the first upgrade lifts out of the two open rooms of China's internet center (internet_china.py): on a short tower of bars a dish that turns. States `whole`, `damaged`, `ruin` for the dishes that stand there; `rising` for the moment in which they come up, in all three states of the house.
from buildings.internet_china import *

EVENLY = False                                                           # nothing level on it
REPLACES = {'whole': ['nbintcnt_ac'], 'damaged': ['nbintcnt_dac'], 'ruin': ['nbintcnt_eac'], 'rising': ['nbintcnt_ab', 'nbintcnt_dab', 'nbintcnt_eab']}
# Each dish: the names of its tower, of its axle and of itself; where its joint is, and which way it leans
DISHES = (('CROWS NEST03', 'NESTSTICK01', 'RADARDISH', (31.5, 17.37, 18.02), 3), ('CROWS NEST2', 'NESTSTICK', 'RADARDISH13', (-16.86, -30.57, 18.02), -86))
# Where a dish has been hit: (degrees round it, how far out, radius), in shares of its own radius
HITS = {'whole': [], 'rising': [], 'damaged': [(205, .62, .25), (75, .96, .2)], 'ruin': [(215, .84, .56), (20, .5, .2), (100, 1., .26)]}
LEAN = 62                                                                # how steeply a dish looks up, in degrees
DOWN = 13.76                                                             # so far below its place all of it lies before it rises
bars_ = steel(rgb(150, 152, 148), .3)

def bowl(b, M, r, deep, paint, back, start=0, end=360, cols=28, rows=6):
    """A dish, or a sector of one from start to end in degrees, round the X of M: hollow inside, with a back of its own and a thick rim."""
    a = np.radians(np.linspace(start, end, cols + 1))[None]; q = np.linspace(.06, 1, rows)[:, None]; net = lambda off, k=1.: np.stack([deep * q ** 2 + off + 0 * a, r * q * np.cos(a) * k, r * q * np.sin(a) * k], -1); n = unit(np.stack([0 * a + 1. * q ** 0, -2 * deep / r * q * np.cos(a), -2 * deep / r * q * np.sin(a)], -1))
    b.add([grid(net(0), n)], paint, M); b.add([grid(net(-.45), -n)], back, M, fine=.6); edge = net(0)[-1], net(-.45)[-1]; out = np.stack([0 * a[0], np.cos(a[0]), np.sin(a[0])], -1); b.add([grid(np.stack(edge), np.stack([unit(out + (.5, 0, 0)), out]))], rgb(214, 212, 202), M, fine=.6)
    if end - start < 360:
        for t, s in ((a[0, 0], -1), (a[0, -1], 1)): line = lambda off: np.stack([deep * q[:, 0] ** 2 + off, r * q[:, 0] * math.cos(t), r * q[:, 0] * math.sin(t)], -1); b.add([grid(np.stack([line(0), line(-.45)]), np.broadcast_to(V(0, -math.sin(t), math.cos(t)) * s, (2, rows, 3)))], DARK * 1.5, M, fine=.4)
def skins(r, state='whole'):
    """Paint of a dish: pale plates between seams, some of them darker, a grey heart; its back with ribs."""
    def face_(c):
        q, t = np.hypot(c.b, c.c) / r, np.degrees(np.arctan2(c.c, c.b)) % 360; n = np.floor(t / (360 / 14) + .5) % 14; ring = np.floor(q * 2.6); k = dice(np.c_[n, ring, n * 0], 5); c.lay(c.all, rgb(206, 201, 191), .55); c.col = c.col * (.84 + .22 * k)[:, None]; c.lay(.5 * (k > .84) * step(.3, .34, q), rgb(140, 138, 130)); blotch(c, 1.04, .9, .2, 6)
        seam = np.abs((t / (360 / 14)) % 1 - .5) * 2; c.col = c.col * (1 - .4 * step(.5 / (q * r + .2), .2 / (q * r + .2), 1 - seam) * step(.2, .26, q))[:, None]; c.col = c.col * (1 - .34 * np.maximum(band(.755, .775, q, .008), band(.37, .39, q, .008)))[:, None]; c.lay(step(.22, .2, q), rgb(120, 122, 120)); c.lies -= .55; burnt(c, c.b / r, c.c / r, state)
    def back_(c): t = np.degrees(np.arctan2(c.c, c.b)) % 360; steel(rgb(190, 190, 182), .25)(c); c.col = c.col * (1 - .3 * step(.62, .8, ridges(t, 360 / 14)))[:, None]; c.lies -= .6; burnt(c, c.b / r, c.c / r, state)
    return face_, back_
def burnt(c, u, v, state):
    """Soot round the holes, drawn out from each, and a grey veil over the rest."""
    if state not in ('damaged', 'ruin'): return
    c.lay((.25 if state == 'damaged' else .5) * step(.4, .62, cloud(c.L, .3, 11, 3)), SOOT * 1.5)
    for t, q, r in HITS[state]: d = np.hypot(u - q * math.cos(math.radians(t)), v - q * math.sin(math.radians(t))) / r + .7 * (cloud(c.L, .5, 9, 3) - .5); c.lay(.9 * step(2., 1.1, d), SOOT); c.lay(.7 * band(.7, 1.1, d, .06), rgb(150, 132, 116))
def feed(b, M, r, deep, long):
    """Three struts to the horn in front of the dish, and the pole that stands out of it; behind it the joint."""
    at = lambda *p: v_lean(M, V(*p)[None])[0]; f = r * .72; sticks(b, [(at(deep * .55, r * .74 * math.cos(t), r * .74 * math.sin(t)), at(f, 0, 0)) for t in np.radians((90, 330) if b.state == 'ruin' else (90, 210, 330))], .17 * (r / 7.3) ** .5, IRON, 3); k = (r / 7.3) ** .6
    b.round([(0, .9 * k), (f - .8, .5 * k), (f - .7, .95 * k), (f + .8, .8 * k), (f + 1.2, .34 * k), (long - 1, .2 * k), (long, 0)], M, steel(rgb(96, 98, 100), .2), 8, w=0, fine=.5)
def dish(b, part, joint, r, turn, pitch, deep, gap, long):
    """gap: how far its middle lies before the joint."""
    k = b.state; b.on(part); F = put(joint, turned(('y', -pitch), ('z', turn))); M = F @ put((gap, 0, 0)); since = len(b.pieces); hits = HITS[k]; bowl(b, M, r, deep, *skins(r, k), **(dict(cols=40, rows=10) if hits else {}))
    hits and pierce(b, since, [(*v_lean(M, V(deep * q * q, r * q * math.cos(math.radians(t)), r * q * math.sin(math.radians(t)))[None])[0], r * w) for t, q, w in hits], 3); feed(b, M, r, deep, (long - gap) * {'damaged': .8, 'ruin': .5}.get(k, 1)); mount(b, F, r, gap)
def mount(b, F, r, gap): k = r / 7.3; b.round([(-1.1 * k, 0), (-1.1 * k, .9 * k), (gap - .5, 1.5 * k), (gap + .1, 2.4 * k)], F, dull, 10, w=0, fine=.6); b.box((-.9 * k, .9 * k), (-1.7 * k, 1.7 * k), (-.9 * k, .9 * k), BLACK_, at=[F], w=.12)
def make(state='whole'):
    b = Building(heavy(), state, hidden=[], pages=1); b.soot = []; b.look |= dict(bright={'damaged': .88, 'ruin': .8}.get(state, .95), dusty=0.); b.hurt &= state != 'rising'; b.hurt and grimy(b, .5); b.from_below = True; M = put((0, 0, -DOWN)) if state == 'rising' else np.eye(4); rest = {}
    for nest, stick, name, (x, y, z), turn in DISHES:
        b.on(nest, lean=put((x, y, 0), turned(('z', turn)))); girder(b, 0, 0, (2.2, 13.6), (6.4, 6.4), 5.7, .34, bars_); b.box((-3.7, 3.7), (-3.7, 3.7), (13.5, 14.2), dull, w=.15); b.box((-3.4, -1.6), (-1.5, 1.5), (14, 15.6), steel(rgb(200, 196, 182), .2), w=.15)
        b.tube([(1.5, 2, 14.3), (2.8, 3.6, 13.2), (3.6, 3.9, 9), (3.7, 4, 2.4)], .24, rgb(50, 48, 48), 4, fine=.5)
        b.on(stick); b.round([(0, 1.9), (.6, 1.7), (.9, 1.15), (3.2, 1.1), (3.2, 0)], put((x, y, 14.1), UP), BLACK_ * 1.3, 12, w=.1); dish(b, name, (x, y, z), 7.5, turn, LEAN, 2.9, 2.5, 13.4); rest |= {nest: ((0, 0, 0), M), stick: ((0, 0, 60), M), name: ((0, 0, 200), M)}
    shown(b, **rest); return b
