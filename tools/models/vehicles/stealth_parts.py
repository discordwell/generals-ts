# First made for the Stealth fighter, for whoever wants a body of flat facets: corners with names, faces between them, and between all faces narrow slopes that catch the light.
from vehicles.air import *

other = lambda n: n[:-1] if n.endswith('~') else n + '~'          # the same corner on the right

def mirrored(at, faces):
    """Corners and faces of the left half, and those of the right. Corners on the middle line belong to both."""
    mid = {n for n, p in at.items() if abs(p[1]) < 1e-6}; flip = lambda n: n if n in mid else other(n)
    return {**at, **{flip(n): (p[0], -p[1], p[2]) for n, p in at.items() if n not in mid}}, {**faces, **{other(k): [flip(n) for n in f] for k, f in faces.items() if {flip(n) for n in f} != set(f)}}

def facets(v, at, faces, paint, inside, w=.1, sharp=.985, slope=None, skip=(), fine=1.):
    """A body of flat faces. at: {corner: (x, y, z)}; faces: {name: its corners in order, round it}. paint: f(Canvas, name of the face). inside: a place from which one sees all faces from behind, or one for each face, f(name).
    Every edge is cut off by w, and `c.edge` counts only those at which the surface really bends. slope: the paint of these narrow slopes, a colour or f(Canvas)."""
    P = {n: np.array(p, float) for n, p in at.items()}; ring, normal, cut = {}, {}, {}; of, round_ = {}, {}
    for k, names in faces.items():
        q = np.array([P[n] for n in names]); n = unit(area(q)); o = V(*(inside(k) if callable(inside) else inside))
        if n @ (q.mean(0) - o) < 0: names, q, n = names[::-1], q[::-1], -n
        ring[k], normal[k], cut[k] = list(names), n, inset(q, n, w)
        for i, a in enumerate(names): of.setdefault(frozenset((a, names[(i + 1) % len(names)])), []).append(k); round_.setdefault(a, []).append(k)
    bends = lambda e: len(of[e]) < 2 or normal[of[e][0]] @ normal[of[e][1]] < sharp; spot = lambda k, a: cut[k][ring[k].index(a)]
    for k, names in ring.items():
        if k in skip: continue
        s = face(cut[k], normal[k]); q = s.flat; hard = [i for i in range(len(names)) if bends(frozenset((names[i], names[(i + 1) % len(names)])))]
        def edge(p, q=q, hard=hard):
            if not hard: return np.full(len(p), 9.)
            a, d = q[hard], np.roll(q, -1, 0)[hard] - q[hard]; t = np.clip(((p[:, None] - a) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1); return np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=-1).min(1)
        s.edge = edge; v.add([s], lambda c, k=k: paint(c, k), fine=fine)
    strips, tips = {True: [], False: []}, []
    for e, ks in of.items():
        if len(ks) != 2 or ks[0] in skip or ks[1] in skip: continue
        (a, b), (k, m) = tuple(e), ks; at_ = np.array([[spot(k, a), spot(m, a)], [spot(k, b), spot(m, b)]]); hard = bends(e)
        strips[hard].append(grid(at_, np.array([[normal[k], normal[m]]] * 2), ((), (0,) if hard else ())))
    for a, ks in round_.items():
        ks = [k for k in ks if k not in skip]
        if len(ks) < 3: continue
        o = np.array([spot(k, a) for k in ks]); n = unit(sum(normal[k] for k in ks)); x = unit(np.cross(n, V(.3, .5, .8))); y = np.cross(n, x); r = o - o.mean(0); turn = np.argsort(np.arctan2(r @ y, r @ x)); tips.append(Sheet(o[turn], np.array([normal[k] for k in ks])[turn], np.c_[r @ x, r @ y][turn], np.array([(0, i, i + 1) for i in range(1, len(ks) - 1)]), lambda q: np.zeros(len(q))))
    plain = lambda c: paint(c, None); v.add(strips[True] + tips, slope or plain, fine=.6)
    if strips[False]: v.add(strips[False], plain, fine=.6)

def enamel(c, ways=(), seed=4):
    """A field in the army's colour that is paint on plates: a little lighter and darker in large soft fields, a joint where one of these ways is 0, and its edge rubbed."""
    c.lay(c.all, ARMY, team=True); c.col = c.col * (.9 + .16 * step(.38, .62, cloud(c.P * V(.4, 1, 1), .5, seed, 2)) + .1 * np.exp(-(c.edge / .16) ** 2))[:, None]; plates(c, ways, .34, .07)

def torn(at, across, path, mid):
    """What a hit has bitten out of a flat body: at gets the corners of the hole from `path`, [(name, (x, y, z) or None for one that is there already)], and for each inner one a lower one, its name with a bar below. across: the height of the lower side. Back: the walls of the hole, and for each a place from which one sees it from behind."""
    low = lambda n: n + '_' if n in inner else n; inner = [n for n, _ in path[1:-1]]
    for n, p in path:
        if p is not None: at[n] = p
        if n in inner: at[n + '_'] = (*at[n][:2], across)
    walls, seen = {}, {}
    for (a, _), (b, _) in zip(path, path[1:]): k = f'wall_{a}'; walls[k] = list(dict.fromkeys([a, b, low(b), low(a)])); m = (V(*at[a]) + V(*at[b])) / 2; seen[k] = m * 2 - V(*mid)
    return walls, seen, [low(n) for n, _ in path]


class Hit(Craft):
    """A craft that burns in flight. streams: [(x, y, z, radius, how many of that radius it is drawn out to the back)], where smoke has come out and the wind has laid it along the skin: few and large, each with something one sees at its head. tears: lines along which something has been shot away, [[(x, y), ..]], seen from above, with how far the black reaches from them. ash: the colour of what the smoke leaves beside the black. shots: [(x, y, z, radius)], where something has gone in. grime: how much thin smoke lies over all the rest, 0 to 1. rust: how brown the paint is beside the black; 0 on a black craft, where brown is camouflage."""
    def __init__(v, coat, ash=rgb(118, 116, 112), rust=.3, **k): super().__init__(coat, **k); v.ash, v.rust, v.streams, v.tears, v.shots, v.grime = ash, rust, [], [], [], 0.
    def add(v, sheets, paint=None, *a, **k): coat = v.painter(paint); super().add(sheets, (lambda c: (coat(c), stream(c, v.streams, v.ash, v.grime, v.rust, v.tears), shot(c, v.shots))) if v.streams else coat, *a, **k)

def beside(c, line):
    """How far a place is from a line of points, seen from above."""
    q = np.c_[c.x, c.y]; out = np.full(len(q), 99.)
    for a, b in zip(line, line[1:]): a, d = V(*a), V(*b) - V(*a); t = np.clip((q - a) @ d / max(d @ d, 1e-9), 0, 1); out = np.minimum(out, np.linalg.norm(q - a - t[:, None] * d, axis=1))
    return out

def stream(c, streams, ash, grime=0., rust=.3, tears=()):
    """Black where it has burnt, with a ragged edge, drawn to the back by the wind, and a little ash where it ends. What lies below is black too: no joint and no light edge shows through the heart of it. The army's colour only dims, and `c.spared` keeps its share."""
    if not streams: return
    keep = np.maximum(.8 * c.team, getattr(c, 'spared', 0)); long_ = cloud(c.P * V(.3, 1., .6), .75, 71, 3) - .5; fine_ = cloud(c.P * V(.45, 1.5, 1), 1.3, 72, 3) - .5; d = np.full(len(c.x), 9.)
    for x, y, z, r, far in streams:
        back = x - c.x; w = np.hypot(c.y - y, .8 * (c.z - z)) / (r * (1 - .45 * np.clip(back / (r * far), 0, 1))); d = np.minimum(d, np.hypot(np.where(back < 0, -back / (r * .7), back / (r * far)), w))
    for line, r in tears: d = np.minimum(d, beside(c, line) / r)
    c.col = c.col * (1 - grime * (1 - keep) * (.35 + .65 * step(.4, .6, cloud(c.P * V(.25, .9, 1), .5, 73, 3))))[:, None]; d = d + 1.1 * long_ + .5 * fine_; black = step(1.04, .64, d) * (1 - keep); c.col = c.col * (1 - .45 * step(1.45, .95, d) * (1 - keep))[:, None]          # smoke far round it, so that no burn is a patch with a hard edge
    c.lay(.3 * band(1, 1.5, d, .2) * step(.0, .16, fine_) * (1 - keep), ash); c.lay(rust * band(.86, 1.12, d, .1) * step(.02, -.1, fine_) * (1 - keep), GLOWED * .8)
    sooty(c, CHAR, .96 * black); c.rough = np.maximum(c.rough, .95 * black); c.bare = np.maximum(c.bare, black)

def scored(c, cuts, colour):
    """Hard pale scratches where metal shows, and no smoke lies on them: few, straight, thickest where they begin, ragged, in the piece's own space seen from above. cuts: [(half its width, (x, y), (x, y), ..)]."""
    on = 0 * c.a; up = c.LN[:, 2] > 0; rag = cloud(c.P, 1.6, 47, 2)
    for w, *line in cuts:
        p = [V(*q) for q in line]; long = np.r_[0, np.cumsum([np.linalg.norm(b - a) for a, b in zip(p, p[1:])])]; q = np.c_[c.a, c.b]
        for a, b, s0, s1 in zip(p, p[1:], long, long[1:]):
            t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); s = (s0 + t * (s1 - s0)) / long[-1]; r = w * np.clip(np.minimum(9 * s, 1.6 * (1 - s)), 0, 1) * (1 - .9 * step(.4, .36, rag)); on = np.maximum(on, step(.05, -.03, np.linalg.norm(q - a - t[:, None] * (b - a), axis=1) - r) * (r > .03))
    c.lay(on * up, colour); c.spared = np.maximum(getattr(c, 'spared', 0), .85 * on * up)

def shot(c, places):
    """A torn hole: black, longer than wide, a dull lip only on the side on which the light falls, and only part of the way."""
    for x, y, z, r in places:
        a, b = (c.x - x) / 1.4, c.y - y; d = np.sqrt(a * a + b * b + (c.z - z) ** 2) / r * (1 + .6 * (cloud(c.P, 1.2, int(7 + 10 * abs(x)), 2) - .5)); lit = step(.25, .9, (a * .35 + b * .9) / np.maximum(np.hypot(a, b), .01))
        c.lay(band(.9, 1.3, d, .12) * .55 * lit, NAKED * .55); c.lay(step(.95, .85, d), CHAR * .3); c.bare = np.maximum(c.bare, step(1.3, 1.1, d))

def spars(v, ends, r=.2):
    """What is left of the beams where a wing is torn: short thick stumps of dark metal, in line with the span, whose ends are torn off slantwise. ends: [(from, to)], from inside of what still stands to inside of the outline that the wing had."""
    for a, b in ends:
        a, b = V(*a), V(*b); d = unit(b - a); s = unit(np.cross((0, 0, 1), d)) * r; u = V(0, 0, r * .8); v.add(solid([[a + s + u, a - s + u, a - s - u, a + s - u], [b + s + u - d * .35, b - s + u, b - s - u - d * .1, b + s - u - d * .5]], .05), lambda c: (c.lay(c.all, NAKED * .3), c.lay(.8 * step(.4, .6, cloud(c.P, 1.2, 5, 2)), CHAR * 2), setattr(c, 'spared', c.all * .7)), fine=.6)


# ---------------------------------------------------------------- signs of our own: no letters and no numbers, nobody's real ones
def winged(x, y, wide):
    """How far a place is from a winged sign, from above: a slim body with a pointed head, and at each side three feathers that reach out and ahead, each shorter than the one before. x: units ahead of its middle, y: to its left. Inside it is below 0."""
    u, t = np.abs(y) / wide, x / wide; out = np.maximum(u / .09, np.abs(t - .01) / .36 + u / .14) * .09 - .09
    for a, b, r in (((.05, .08), (.47, .34), .06), ((.05, 0), (.48, .15), .055), ((.05, -.09), (.36, -.03), .048)):
        p, d = V(*a), V(*b) - V(*a); k = np.clip(((u - p[0]) * d[0] + (t - p[1]) * d[1]) / (d @ d), 0, 1); out = np.minimum(out, np.hypot(u - p[0] - k * d[0], t - p[1] - k * d[1]) - r * (1 - .55 * k))
    return out * wide

def tailmark(c, x, y, size, dark, lean=.95, on=1.):
    """A squadron's mark on a fin, as large and as strong as the numbers on real ones, and without any: a solid star, and below it two bars. No outline and no shield: from where one plays a ring or a rim is a letter. x: units ahead of the middle of the star; y: above it; lean: how far the fin runs back for each unit that it rises."""
    c.lay(on * step(.05, -.05, star(x, y, size * .56)), dark)
    for low, high in ((-.84, -.64), (-1.24, -1.04)): c.lay(on * step(.05, -.05, np.max([low * size - y, y - high * size, np.abs(x + lean * y) - .52 * size], 0)), dark)
