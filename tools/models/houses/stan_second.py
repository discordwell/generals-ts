# What the later houses of Central Asia (stan_sheds, stan_corner, stan_columns, stan_station, stan_town) have beside stan_ruins.py, so that all of the town burn, crumble, are held and lie in snow in the same way.
#   told(state)          a state as these programs compare it: whole, damaged, ruin or rubble; its .held: with soldiers inside
#   House(..)            a wall that is broken crumbles in steps of stones; b.soot, before the first wall: where it has burnt, (x, y, z, r)
#   block(..)            in the words of stan_parts: pits, holes in its roof (x, y, (r, r)); fill, how high the rubble lies inside; floors, their heights
#   shard, slab_, mounds, strewn    what a fallen house is made of, each anew: a slanted piece of wall that still stands; a piece of roof, deck or wall as it came down; heaps; splinters far out on the street
#   debris, bared        paint of a heap; plaster or glaze that has come off what is below it
#   done(b, top, gain)   the last word: soot with one wind, no sand, and thin wet snow that lets the roof through, also on steep roofs; snow: so much thicker than on the others
from houses.stan_ruins import *
from houses import stan_ruins

class Told(str): held = False
def told(state): s = Told(plain(state)); s.held = state.startswith('held'); return s
class House(Home):
    def __init__(b, house, coat, state, *a, **k): super().__init__(house, coat, {'whole': 'held', 'damaged': 'held_damaged'}[state] if state.held else state, *a, **k)
    BURNT_IN = staticmethod(lambda c: (c.lay(c.all, INSIDE * .62), blotch(c, 1.15, .8, .1, 5), c.lay(.7 * step(.4, .62, cloud(c.P * V(1, 1, .3), .13, 8, 3)), CHAR)))
    def walls(b, path, z, thick=1.2, openings=(), bites=(), closed=True, lean=0., low=None, paint=None, inside=None, trim=None, seed=1, **k):
        if b.hurt and len(bites) and not isinstance(bites, Crumbled) and not lean:
            bites = Crumbled(bites, 1.5, .35); paint = edged(b.painter(paint), toolbox.Outline(path, z, closed, lean, bites, seed))
        if b.hurt: inside = b.BURNT_IN
        super().walls(path, z, thick, openings, bites, closed, lean, low, paint, inside, trim, seed=seed, **k)
def block(plan, top, pits=(), fill=0., floors=(), **k):
    o = stan_ruins.block(plan, top, **k); o.tears = [rent(x, y, *np.broadcast_to(r, 2), 25 * (i % 3) - 20, o.seed + 5 * i) for i, (x, y, r) in enumerate(pits)]; o.floors = [(z, *[(x, y, r * 1.45) for x, y, r, _ in o.bites]) for z in floors]
    if o.left is not None and fill: o.bed = max(o.low, 0) + .5 * fill, .55 * fill
    return o
def lid(b, plan, low, planes, coat, cover, bites=(), pits=(), over=0., thick=.7, seed=1, ends=None, fine=.6, skip=()):
    """As of stan_parts; its holes are torn, black round their edge, with charred joists in them"""
    tears = [rent(x, y, *np.broadcast_to(r, 2), 30 * (i % 3) - 25, seed + 7 * i) for i, (x, y, r) in enumerate(pits)]; stan_parts.lid(b, plan, low, planes, coat, torn_field(b.painter(cover), tears) if tears else cover, bites, (), over, thick, seed, ends, fine, skip, tears)
    for q in tears: x, y = q.mean(0); ribs(b, q, min(h + a * x + e * y for h, a, e in planes) - thick - .4 - 1.2 * (min(abs(a) + abs(e) for _, a, e in planes) > .3))
def razed(b, plans, paint, seed=1, high=.12, walls=(), slabs=None, beams=True, most=7.):
    """What is left of a house that has come down, in the words of stan_parts: a burnt field as large as each of its parts (x0, x1, y0, y1, top), its walls' stones and pieces of its roof on it, and pieces of wall that still stand: (path, height)"""
    g = np.random.default_rng(seed); ground = lambda q: mix(EARTH, paint, q)
    for n, (x0, x1, y0, y1, top) in enumerate(plans):
        w, d = (x1 - x0) / 2, (y1 - y0) / 2; cx, cy, h = (x0 + x1) / 2, (y0 + y1) / 2, min(most, max(2., top * high)); over = bed(b, box(x0 - .6, x1 + .6, y0 - .6, y1 + .6), -.2, h, seed=seed + 7 * n, base=ground(.22), pieces=int(min(10 + w * d * .05, 30)), slabs=int(min(2 + w * d / 130, 6)), flags=slabs)
        mound(b, (cx + g.uniform(-.35, .35) * w, cy + g.uniform(-.35, .35) * d, .3 * h), (.55 * w, .5 * d), h * .8, seed + n, ground(.3), 12); b.soot = [*b.soot, (cx + .3 * w, cy, h * .6, .5 * min(w, d)), (cx - .5 * w, cy - .5 * d, h * .4, .4 * min(w, d))]
        for _ in range((2 + (w * d > 300)) * beams): a = g.uniform(0, 2 * np.pi); q = V(math.cos(a) * w, math.sin(a) * d) * .6; beam(b, (cx + q[0], cy + q[1], over(cx + q[0], cy + q[1]) + .3), (cx - q[0] * .6, cy - q[1] * .6, over(cx - q[0] * .6, cy - q[1] * .6) + 1.5 + g.uniform(0, 3)), .5, CHAR * 1.2)
    for i, (path, h) in enumerate(walls): alone(b, path, h * 1.1, coat=b.coat, seed=seed + i)
def bared(c, much, clay=rgb(118, 78, 56), seed=14, soot=.75):
    """Where plaster or glaze has come off one sees what is below it, with dark edges, and where it has burnt soot on top. much: 0 worn a little by the years, 1 most of it gone"""
    n = .6 * cloud(c.P * V(1, 1, .7), .15, seed, 3) + .4 * cloud(c.P, .62, seed + 2, 2); at = .62 - .2 * much; c.lay((.55 + .4 * much) * step(at, at + .05, n), clay * (.72 + .6 * cloud(c.P, 1.1, seed + 3, 2))[:, None]); c.lay(.5 * np.exp(-((n - at) / .012) ** 2), DARK); much > .3 and c.lay(soot * step(.54, .66, .6 * cloud(c.P * V(1, 1, .5), .11, seed + 6, 3) + .4 * cloud(c.P, .5, seed + 7, 2)), CHAR)
GREYS = rgb(192, 190, 178), rgb(122, 122, 118), rgb(80, 78, 76), rgb(210, 204, 184)
def strewn(b, x, y, out=14., n=36, tones=GREYS, size=(1.4, 3.9), seed=5):
    """Flat splinters on the ground round a broken house, whose plan is x, y: (from, to): most of them near its walls, some far out on the street. Three kinds, each one piece of the picture."""
    g = np.random.default_rng(seed); places = [[] for _ in tones]; (x0, x1), (y0, y1) = x, y; w, d = x1 - x0, y1 - y0
    for i in range(n):
        t, far = g.uniform(0, 2 * (w + d)), 1 + out * g.uniform() ** 1.7; u, v = (x0 + t, y0 - far) if t < w else (x1 + far, y0 + t - w) if t < w + d else (x1 - t + w + d, y1 + far) if t < 2 * w + d else (x0 - far, y1 - t + 2 * w + d); s = g.uniform(*size)
        places[i % len(tones)].append(put((u, v, .24), turned(('x', g.uniform(-7, 7)), ('y', g.uniform(-7, 7)), ('z', g.uniform(0, 360)))) @ np.diag([s, s * g.uniform(.45, .9), 1, 1]))
    near, b.soot = b.soot, []; dim = {'damaged': .72, 'ruin': .58, 'rubble': .84}.get(b.state, 1.)             # what is hit is made brighter as a whole
    for k, (tone, spots) in enumerate(zip(tones, places)): q = np.array([(-.5, -.36), (.1, -.5), (.55, -.1), (.2, .42), (-.42, .3)]) * (1, 1 - .2 * k); spots and b.share([panel(np.eye(4), q), rim(np.eye(4), q, .2)], lambda c, tone=V(*tone) * dim: (c.lay(c.all, tone, .95), blotch(c, 1.2, .6, .7, 4)), spots, fine=.8)
    b.soot = near
def debris(base=EARTH, pale=rgb(150, 142, 126), dark=CHAR, seed=3, much=.5):
    """What lies in a heap of this house: lumps of its own stone, brown or grey, sharp splinters of it in black gaps"""
    def paint(c):
        c.lay(c.all, base, .95); blotch(c, 1.3, .6, .12, seed, .9); blotch(c, 1.25, .66, .5, seed + 1, .9); n = .5 * cloud(c.P * V(.6, 1, 1), .2, seed + 5, 3) + .5 * cloud(c.P, .6, seed + 6, 2); c.lay(.8 * step(.5, .64, n), dark)
        for size, part in ((2.6, .4), (1.3, .34)): joint, who = toolbox.splinters(c, size, seed + int(size * 7)); there = (who > 1 - part) * step(.3, .14, joint); c.lay(1.5 * much * there, pale * (.4 + .8 * ((who * 7.3) % 1))[:, None])
        c.lies -= .3
    return paint
def mounds(b, *at, paint=None, flat=12, seed=1):
    """Heaps of rubble that no one has laid out: (x, y, half its length along X, along Y, how high), each an uneven dome with its own ragged foot, which goes into the earth"""
    skin = b.painter(paint if paint is not None else debris())
    for k, (x, y, rx, ry, high) in enumerate(at):
        g = np.random.default_rng(seed + 7 * k); cols = flat; a = (np.arange(cols) + g.uniform(-.25, .25, cols)) * 2 * np.pi / cols; net = []; lump = g.uniform(.82, 1.16, cols)
        for i, q in enumerate((1, .74, .48, .24, 0)): r = q * lump * (g.uniform(.86, 1.14, cols) if 0 < i < 4 else 1); h = high * (1 - q ** 1.5) * (g.uniform(.55, 1.2, cols) if 0 < i < 4 else 1) - .9 * (i == 0); net.append(np.stack([x + np.cos(a) * rx * r, y + np.sin(a) * ry * r, np.broadcast_to(h, cols)], -1))
        b.add(soft(np.array(net), True), skin, fine=.75); c, s = np.cos(np.arange(6) * np.pi / 3), np.sin(np.arange(6) * np.pi / 3); b.stiff.append(solid([np.c_[x + c * rx * e, y + s * ry * e, np.full(6, h)] for e, h in ((.8, -.5), (.5, high * .5), (.16, high * .8))], 0))
def shard(b, a, e, tops, coat=None, lean=0., thick=1., fine=.7):
    """What still stands of a wall when the rest is down: from a to e, its outside to the right of that way, along the top of it points (how far along, how high): a slanted broken plate and no stairs. lean: degrees outwards. Out: f(how far along, height), a place for what hangs on it"""
    a, e = V(*a), V(*e); L = np.linalg.norm(e - a); d = (e - a) / L; M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1.), V(d[1], -d[0], 0)], 1); M[:3, 3] = (*a, 0); M = M @ put((0, 0, 0), about('x', lean)); g = np.random.default_rng(int(L * 7 + tops[0][1])); line = [V(*tops[0])]
    for p, q in zip(tops, tops[1:]): p, q = V(*p), V(*q); k = max(1, round(np.linalg.norm(q - p) / 2.6)); line += [p + (q - p) * (i + g.uniform(-.3, .3) * (i < k)) / k + (0, g.uniform(-.45, .35) * (i < k)) for i in range(1, k + 1)]
    q = flatly([(tops[0][0], -1), (tops[-1][0], -1), *line[::-1]]); skin = b.painter(coat); flat_ = lambda c: step(1.2, .2, c.edge) * (c.z > 1.5)
    b.add([panel(np.eye(4), q)], lambda c: (skin(c), c.lay(.75 * flat_(c), BURNT * .8)), M, fine=fine); b.add([panel(put((0, 0, -thick)), q, back=True)], lambda c: (skin(c), c.lay(.45, INSIDE * .8), c.lay(.6 * step(.48, .64, .7 * cloud(c.P * V(1, 1, .5), .13, 8, 3) + .3 * cloud(c.P, .6, 9, 2)), CHAR), c.lay(.6 * flat_(c), BURNT * .7)), M, fine=.5); b.add([rim(np.eye(4), q, thick)], BURNT * .75, M, fine=.5)
    low = flatly([(tops[0][0], -1), (tops[-1][0], -1), *[V(*t) - (0, .6) for t in tops[::-1]]]); b.stiff.append(solid([[move(M, V(*u, z)) for u in low] for z in (-thick * .8, -.2)], 0)); return lambda along_, h: M @ put((along_, h, 0), about('x', -90)) @ np.diag([1., 1, 1, 1])
def slab_(b, corners, paint, wall=False, thick=.9, fine=.7, rough=.55, seed=1, below=None):
    """A piece of a roof or of a wall that has come down whole: its four corners (x, y, z), in turn, the first two along its lower edge; its border is broken. wall: its paint is that of an upright wall and finds its heights and its windows as if it still stood. Out: its matrix, for what hangs on it"""
    P = np.array(corners, float); g = np.random.default_rng(seed); n = unit(np.cross(P[1] - P[0], P[3] - P[0]))
    if n[2] < -.05: P = P[[1, 0, 3, 2]]; n = unit(np.cross(P[1] - P[0], P[3] - P[0]))      # its face looks up
    M = np.eye(4); M[:3, :3] = np.stack([unit(P[1] - P[0]), np.cross(n, unit(P[1] - P[0])), n], 1); M[:3, 3] = P[0]; lie = (P - P[0]) @ M[:3, :2]; q = []
    for a, e in zip(lie, np.roll(lie, -1, 0)): L = np.linalg.norm(e - a); k = max(1, round(L / 3.3)); t = np.r_[(np.arange(1, k) + g.uniform(-.34, .34, k - 1)) / k, 1 - g.uniform(.03, .1)]; inn = V(-(e - a)[1], (e - a)[0]) / L; q += [a + (e - a) * s + inn * g.uniform(-.5, 1.3) * rough for s in np.r_[g.uniform(.03, .1), t]]
    skin = b.painter(paint)
    def over(c):
        held = {k: getattr(c, k) for k in ('P', 'N', 'x', 'y', 'z', 's', 't')}; c.s, c.t = c.b, c.a
        if wall: c.P = np.stack([c.a, c.a * 0, c.b], 1); c.N = np.broadcast_to(V(0, -1., 0), c.P.shape); c.x, c.y, c.z = c.P.T
        skin(c); c.__dict__.update(held); c.lay(.6 * (np.abs(c.LN[:, 2]) < .5), BURNT * .8)
    b.add([panel(np.eye(4), q), rim(np.eye(4), q, thick)], over, M, fine=fine); b.add([panel(put((0, 0, -thick)), q, back=True)], below if below is not None else DARK * 1.5, M, fine=.3); return M
def pile(b, at, r, high, pieces, seed=1, colour=None, paint=None, slabs=0, flags=None):
    """As of stan_parts, burnt"""
    dark = lambda f: (lambda skin: lambda c: (skin(c), c.col.__imul__(.58), c.lay(.6 * step(.45, .62, cloud(c.P, .2, 5, 3)), CHAR)))(b.painter(f)); stan_parts.pile(b, at, r, high, pieces, seed, EARTH * .8 if colour is None else colour, dark(paint) if paint is not None else None, slabs, [dark(f) for f in flags] if flags else None)
def fires(b, k=.62):
    """Of round places where it has burnt: fires that begin a little lower and reach higher. k: how wide, of each place"""
    if not b.fires: b.fires = [(x, y, z - .35 * r, k * r, 2.7 * k * r) for x, y, z, r in b.soot]
def raise_(b, blocks): fires(b); stan_ruins.raise_(b, blocks)
def done(b, top=30., gain=1., k=.62, snow=1., **more):
    low = b.state in ('ruin', 'rubble'); more = more | dict(veil=.0, much=.28, level=.25, smut=.1) if b.state == 'rubble' else dict(veil=.04 * low, much=.42, **({'smut': .32 if low else .45} if b.hurt else {})) | more; fires(b, k * (1 + .3 * low)); settle(b, top, gain.get(b.state, 1.) if isinstance(gain, dict) else gain, **more)
    for p in b.pieces: p.paint = steep(p.paint, snow)
    return b
def steep(paint, snow):
    def skin(c): paint(c); c.steep = snow
    return skin
def lying(c, a):
    """On a roof of 45 degrees snow lies too, and on the shoulders of a hangar"""
    return np.clip(wet(c) * c.steep * step(.38, .62, c.N[:, 2]) * step(.06, .3, a) * (1 - .2 * np.exp(-(c.edge / .2) ** 2)) + np.minimum(c.lies, 0), 0, 1) if getattr(c, 'steep', 0) else town_lying(c, a)
town_lying = toolbox.lying; toolbox.lying = lying
