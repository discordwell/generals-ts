# The GLA: no two alike. Ideas with a story that fit several of its vehicles: a coat of paint that stopped halfway, a crack that is laced up like a boot, panes that are still masked for painting, a table
# top over a hole. Each only adds to a vehicle and is made for any of them; who has it, and how often, says whoever calls it (`with choice(v, 'd:4/10'): laced(..)`), and the numbers that count stand in models/traits.json5.
# None of it wears the army's colour or covers it, and nothing is written anywhere. Walls are felt with a `Skin`, so all of it lies right on a hit one as well: where there is a hole nothing is laid.
from vehicles.finds import *
from vehicles.brought import cat, slab

OLDGREEN, NEWSAND, HEMP, PAPER, TAPE = rgb(104, 120, 100), rgb(222, 194, 132), rgb(238, 230, 206), rgb(240, 238, 228), rgb(214, 184, 112)

def lies(s, way, at, size, turn=0., near=np.inf):
    """As `Skin.on`, and None where most of it would lie over a hole."""
    there = [s.far(way, at[0] + p * size[0], at[1] + q * size[1], near) is not None for p in (-.8, 0, .8) for q in (-.8, 0, .8)]; return s.on(way, *at, size, turn, near) if sum(there) > 5 else None
def leaf(P, out, back=True):
    """A thin thing through rows by columns of points, its face towards `out`; back: one sees its other side too."""
    P = np.asarray(P, float); n = men.normals(P, False); n = n * (1 if n.mean((0, 1)) @ V(*out) > 0 else -1); return [grid(P, n)] + ([grid(P - n * .03, -n)] if back else [])

# ---------------------------------------------------------------- the paint ran out
def bare(v, paint, c):
    """A copy of the canvas c with this paint on it and without what fires and shells have done to it, whatever the toolbox of the vehicle calls those."""
    one = copy.copy(c); [setattr(one, k, getattr(c, k).copy()) for k in ('col', 'team', 'rough', 'bare', 'lies')]; log = getattr(v, 'painted', []); n = len(log); was = {k: getattr(v, k) for k in ('fires', 'burns', 'holes', 'hits') if hasattr(v, k)}
    for k in was: setattr(v, k, [])
    paint(one); del log[n:]
    for k, q in was.items(): setattr(v, k, q)
    return one
def stroked(c, x, ahead, new, old, deep=2., lane=1.15, seed=12):
    """Two coats, colours for each point: the new one stops at x in broad dry strokes of the brush, and ahead of it, or behind, the old one is still there."""
    flat = np.abs(c.N[:, 2]) > .6; w = np.where(flat, c.y, c.z); i = np.floor((w + .2 * np.sin(c.x * .8 + seed)) / lane); end = (np.abs(np.sin(i * 12.99 + seed * 7.1)) * 43758.5 % 1 - .5) * 2 * deep; t = (c.x - x) * (1 if ahead else -1) - end; hair = cloud(np.c_[c.x * .2, w * 5, w * 0], 1, seed, 2)
    k = step(.38, .62, .5 + t / 2.6 + 1.7 * (hair - .5)); return mix(new * (.95 + .1 * cloud(c.P, .5, seed + 1, 2))[:, None], old * (.86 + .28 * cloud(c.P, .7, seed + 5, 3))[:, None], k)
def half_painted(v, pick, x, here, *there, ahead=True, like=None, but=(), part='CHASSIS', old=OLDGREEN, new=NEWSAND, deep=2., lane=1.15, seed=12):
    """In the choice `here` the new coat on the pieces for which pick(their corners) is true stops at x in broad dry strokes of the brush, and what lies ahead of it (ahead=False: behind) is still old. In the choices `there` they are as ever. What has a choice of its own already stays as it is;
    or `like`: a choice of the same letter, and `here` has all that this one has, with these pieces painted so, without what only the choices `but` have. new: None leaves the paint that is there."""
    if like: found = [p for p in v.pieces if p.part == part and like in tags(p) and not set(tags(p)) <= set(but)]; mine = [p for p in found if pick(places(p))]; [setattr(p, 'tags', (*p.tags, here)) for p in found if not any(p is q for q in mine)]
    else: mine = of(v, pick, *there, part=part)
    for p in mine:
        q = another(p); q.tags = (here,); v.pieces.append(q)
        def skin(c, paint=q.paint, coat=getattr(p, 'coat', None)):
            under = bare(v, coat or paint, c); paint(c); burnt = np.clip((c.col + .01) / (under.col + .01), 0, 1); bright = under.col.mean(1); keep = (1 - c.team) * step(.35, .6, under.rough) * step(.05, .11, bright)          # not on glass, nor in what is black; what a fire has done lies over it
            grey = np.clip(bright / max(np.median(bright), .02), .55, 1.25)[:, None]; flat = np.abs(c.N[:, 2]) > .6; w = np.where(flat, c.y, c.z); i = np.floor((w + .2 * np.sin(c.x * .8 + seed)) / lane); mine = under.col
            if new is not None: mine = mix(mine, new * (.5 + .5 * grey) * (.95 + .1 * cloud(c.P, .5, seed + 1, 2))[:, None], keep * .92)
            end = (np.abs(np.sin(i * 12.99 + seed * 7.1)) * 43758.5 % 1 - .5) * 2 * deep; t = (c.x - x) * (1 if ahead else -1) - end; hair = cloud(np.c_[c.x * .2, w * 5, w * 0], 1, seed, 2); k = step(.38, .62, .5 + t / 2.6 + 1.7 * (hair - .5)) * keep; worn = cloud(c.P, .7, seed + 5, 3)
            mine = mix(mine, old * (.72 + .28 * grey) * (.86 + .28 * worn)[:, None], k); mine = mix(mine, rgb(122, 92, 66), k * step(.62, .74, worn) * .5); c.col = mine * burnt
        q.paint = skin
def coats(v, pick, own, paints, part='CHASSIS', fine=.75):
    """The pieces of this part, or of these parts, for which pick(their corners) is true have a coat of their own in each of the choices of `paints`, {choice: a colour or f(canvas, grey)}, and the one they have in the choices `own`. Each coat costs its place in the picture and nothing more: the shape is in the file once."""
    found = [p for p in v.pieces if p.part in ((part,) if isinstance(part, str) else part) and not tags(p) and pick(places(p))]; form = f'{part}{min(own)}{len(v.pieces)}'
    if not found: raise ValueError(f'no piece of {part} is meant')
    for p in found: p.tags, p.form = own, form
    for which, paint in paints.items():
        for p in found:
            q = another(p); q.tags, q.form, q.fine = (which,), form, p.fine * fine; v.pieces.append(q)
            for new, old in zip(q.sheets, p.sheets): new.twin = getattr(old, 'twin', old)
            def skin(c, was=q.paint, coat=getattr(p, 'coat', None), paint=paint):
                under = bare(v, coat or was, c); was(c); burnt = np.clip((c.col + .01) / (under.col + .01), 0, 1); bright = under.col.mean(1); keep = (1 - c.team) * step(.35, .6, under.rough) * step(.05, .11, bright); grey = np.clip(bright / max(np.median(bright), .02), .55, 1.25)[:, None]
                c.col = mix(under.col, paint(c, grey) if callable(paint) else paint * (.35 + .65 * grey) * (.88 + .24 * cloud(c.P, .5, 31, 3))[:, None], keep) * burnt
            q.paint = skin
def rust_(c, grey): k = cloud(c.P, .45, 41, 3); return mix(rgb(126, 70, 42), rgb(190, 116, 66), step(.35, .68, k)) * (.45 + .55 * grey)
def bucket(v, M, paint=NEWSAND, r=.68, high=1.5):
    """The empty bucket, hanging on a wall by its handle, with the brush in it. M: the hook, its Z out of the wall."""
    hook, out = M[:3, 3], M[:3, 2]; way = unit(np.cross(V(0, 0, 1), out)); mid = hook + out * (r + .1) - V(0, 0, high + .75); tin = rgb(190, 192, 190)
    def skin(c): run = .35 + 1.1 * cloud(np.c_[np.arctan2(c.b, c.c) * 1.6, c.b * 0, c.c * 0], 1, 4, 2); c.lay(c.all, tin); c.col = c.col * (.86 + .26 * cloud(c.P, .9, 3, 2))[:, None]; c.lay(step(run + .1, run - .1, high - c.a), paint * 1.12); c.lay(step(.62, .5, c.a / high) * (c.LN[:, 0] > .5), DARK); c.lies -= 1
    v.round([(0, 0), (.02, r * .78), (high, r), (high, r * .86), (high * .55, r * .74), (high * .55, 0)], put(mid, UP), skin, 9, w=0, fine=1.2); top = mid + V(0, 0, high)
    v.tube([top + way * r, top + way * r * .7 + V(0, 0, .55) - out * r * .4, hook, top - way * r * .7 + V(0, 0, .55) - out * r * .4, top - way * r], .07, DARK * 1.5, 3)
    v.add(slab((-.16, .16), (-.07, .07), (0, 1.5), .02), rgb(150, 92, 56), put(mid + V(0, 0, high * .6), turned(('x', 16), ('y', 22))))

# ---------------------------------------------------------------- laced up like a boot
def laced(v, s, way, path, bow=None, near=np.inf, wide=.85, step_=1.5, r=.2, seed=3):
    """A long crack along `path` on one wall ((along, up), ..), laced crosswise with rope as thick as an arm and tied in a bow at `bow`, a place on that wall, or at the end of the path. Where the wall is gone it has no rope."""
    k, sign = (2, 1) if way == 'z' else (1, 1 if way == 'y+' else -1) if way[0] == 'y' else (0, 1 if way == 'x+' else -1); out = np.zeros(3); out[k] = sign; i, j = [n for n in range(3) if n != k]; g = np.random.default_rng(seed)
    def on(a, b, h=0.):
        f = s.far(way, a, b, near)
        if f is None: return None
        q = np.zeros(3); q[i], q[j], q[k] = a, b, sign * (f + h); return q
    p = np.array(path, float); long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; n = max(3, round(long[-1] / step_) + 1); t = np.linspace(0, long[-1], n); at = np.stack([np.interp(t, long, p[:, m]) for m in (0, 1)], 1); d = unit(np.gradient(at, axis=0)); side = np.c_[-d[:, 1], d[:, 0]]
    t2 = np.linspace(0, long[-1], 2 * n + 1); mid = np.stack([np.interp(t2, long, p[:, m]) for m in (0, 1)], 1); d2 = unit(np.gradient(mid, axis=0)); across = np.c_[-d2[:, 1], d2[:, 0]]; mid = mid + across * (g.uniform(.1, .26, len(t2)) * (-1.) ** np.arange(len(t2)))[:, None]; gap = np.r_[.05, g.uniform(.34, .5, len(t2) - 2), .05]
    rows = [(on(*(m + a * w), .05), on(*(m - a * w), .05)) for m, a, w in zip(mid, across, gap + .2)]; rows = [q for q in rows if q[0] is not None and q[1] is not None]
    def torn_(c): e = c.edge; c.lay(c.all, DARK * .45); c.lay(step(.2, .12, e), rgb(206, 200, 186)); c.lay(step(.34, .2, e) * step(.1, .16, e) * .6, RUST); c.rough[:] = 1; c.lies -= 1; c.bare = c.all
    if len(rows) > 2:
        ring = [q[0] for q in rows] + [q[1] for q in rows[::-1]]; P = np.array(rows); flat = P - P.mean((0, 1)); w = np.linalg.norm(P[:, 0] - P[:, 1], axis=1); sh = grid(P, np.broadcast_to(out, P.shape).copy()); sh.edge = lambda q, v_=sh.flat.reshape(-1, 2, 2)[:, 1, 1].max(): np.minimum(np.abs(q[:, 1]), np.abs(v_ - q[:, 1])); v.add([sh], torn_, fine=1.3)
    def rope(c): c.lay(c.all, HEMP * 1.12); q = np.abs((c.P @ V(1.9, 2.3, 2.7)) % 1 - .5) * 2; c.col = c.col * (1 - .3 * step(.5, .95, q))[:, None]; c.bare = c.all * .6; c.lies -= .5; c.spared = c.all * .8
    def strand(a, b, h): m = [(1 - u) * np.array(a) + u * np.array(b) for u in (0, .5, 1)]; q = [on(*m[0], .0), on(*m[1], h), on(*m[2], .0)]; all(x is not None for x in q) and v.add(soft(men.pipe(q, [r] * 3, 4, up=(.01, .02, 1), close=(False, False)), True), rope, fine=.35)
    for m in range(n - 1): a, b = at[m], at[m + 1]; strand(a + side[m] * wide, b - side[m + 1] * wide, r * 1.1); strand(a - side[m] * wide, b + side[m + 1] * wide, r * 2.6)
    o = on(*(bow if bow is not None else at[-1]), r * 2.2)
    if o is not None:
        X = np.zeros(3); X[i] = 1.; M = np.stack([X, np.cross(out, X), out], 1); up = 1 if (M.T @ V(0, 0, 1))[1] >= 0 else -1; on_ = lambda *q: o + M @ (V(*q) * (1.35, 1.35 * up, 1))
        for q in (1, -1): v.tube([on_(0, 0, 0), on_(q * .85, .75, .15), on_(q * 1.75, .7, .2), on_(q * 1.8, -.05, .2), on_(q * .9, -.1, .1), on_(0, 0, .05)], r * .95, rope, 4, fine=.4); v.tube([on_(0, 0, .1), on_(q * .55, -.7, .1), on_(q * .95, -1.7, .0)], [r, r * 1.1, r * 1.5], rope, 4, fine=.4)
        v.add(slab((-.42, .42), (-.36, .36), (-.1, .5), .08, .05), rope, put(o, M))

# ---------------------------------------------------------------- still masked for painting
def paper(seams=(), seed=5):
    """Pale paper, with broad tape along its edges and across it at `seams`. Nothing is printed on it."""
    def skin(c):
        c.lay(c.all, PAPER * 1.25); c.col = c.col * (.92 + .16 * cloud(c.L, .7, seed, 2))[:, None]; c.lay(.35 * step(.6, .75, cloud(c.P, .8, seed + 3, 2)), NEWSAND); tape = np.maximum(step(.42, .36, c.edge), np.max([step(.24, .18, np.abs(c.a - q)) for q in seams] or [c.all * 0], 0)); c.lay(tape, TAPE); c.col = c.col * (1 - .18 * np.exp(-((c.edge - .42) / .07) ** 2))[:, None]; c.rough[:] = 1; c.lies -= .4; c.spared = c.all * .7
    return skin
def masked(v, s, panes, lamps=(), flap=0, corner=(1, 1), near=np.inf, seed=5):
    """Paper over its panes: (way, (from, to) along, (from, to) up), one sheet for each, and over its lamps: (x, y, z, radius), which look ahead. Of the pane number `flap` one corner has come off and flaps, (along, up)."""
    g = np.random.default_rng(seed)
    for n, (way, a, b) in enumerate(panes):
        size = (a[1] - a[0]) / 2, (b[1] - b[0]) / 2; M = lies(s, way, (sum(a) / 2, sum(b) / 2), (size[0] * .9, size[1] * .9), 0, near)
        if M is None: continue
        w, h = size; seams = [q for q in np.arange(-w, w, 2.7)[1:] if w - q > .8] if w > 2.6 else []; up = 1 if (M[:3, :3].T @ V(0, 0, 1))[1] >= 0 else -1
        if n != flap: v.add([face(np.array([(x * w + g.uniform(-.15, .15), y * h + g.uniform(-.12, .12), .07) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]), V(0, 0, 1.))], paper(seams, seed + n), M); continue
        X, Y = np.meshgrid(np.linspace(-w, w, 6), np.linspace(-h, h, 5), indexing='ij'); t = np.maximum(0, (X * corner[0] / w + Y * corner[1] * up / h) / 2 - .22) / .78; P = np.stack([X - corner[0] * 1.5 * t ** 2, Y - corner[1] * up * 1.0 * t ** 2, .07 + 1.9 * t ** 1.4], -1)
        whole = leaf(P, (0, 0, 1)); rim = lambda q, W=whole[0].flat.max(0): np.min([q[:, 0], W[0] - q[:, 0], q[:, 1], W[1] - q[:, 1]], 0); [setattr(sh, 'edge', rim) for sh in whole]; v.add(whole, paper(seams, seed + n), M)
    for x, y, z, r in lamps: q = r * 1.25; v.add([face(np.array([(x + .1, y + a * q + g.uniform(-.06, .06), z + b * q) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))]), V(1., 0, 0))], paper((), seed + 9))

# ---------------------------------------------------------------- mended with the kitchen table: whoever was badly hurt and is well again (`when: "healed"`)
def tabletop(v, M, size=(2.7, 1.6), hurt=False, seed=6):
    """A whole kitchen table over the hole in its flank, its top to the wall: the checked oilcloth folded round its edge and nailed down, and four stumps where the legs were sawn off."""
    a, b = size; cloth_, white, wood = rgb(172, 62, 52), rgb(236, 230, 214), rgb(178, 132, 84)
    def skin(c):
        c.lay(c.all, wood); c.col = c.col * (.82 + .3 * cloud(c.L * V(.35, 3, 1), 1, seed, 2))[:, None]; [c.lay(step(.05, .02, np.abs(c.b - q)) * .7, DARK) for q in (-b * .32, b * .32)]; e = np.minimum(a - np.abs(c.a), b - np.abs(c.b)); hem = step(.06, -.06, e - .62 - .12 * np.sin(c.a * 3.1 + c.b * 2)); rim = np.maximum(hem, c.LN[:, 2] < .6)
        p, q = (np.abs(x / .8 % 1 - .5) < .25 for x in (c.a, c.b)); c.lay(rim, white); c.lay(rim * (p ^ q) * .55, cloth_); c.lay(rim * (p & q), cloth_); c.col = c.col * (1 - .35 * np.exp(-((e - .66) / .08) ** 2) * (c.LN[:, 2] > .6))[:, None]; c.lies -= .5
    v.add(slab((-a, a), (-b, b), (0, .3), .05), skin, M, fine=1.3)
    def leg(c): c.lay(c.all, wood * .9); c.lay(c.LN[:, 2] > .8, rgb(226, 190, 138) * 1.1)
    for i, (x, y) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))): v.add(slab((-.26, .26), (-.26, .26), (.25, (1.0, .75, 1.1, .85)[i]), .03, .03), leg, M @ put((x * (a - .75), y * (b - .7), 0), turned(('x', (3, -4, 2, -3)[i]))))

# ---------------------------------------------------------------- things out of a house and a yard
CREAM, TROUSERS, BOOT, REDBOX = rgb(238, 232, 212), rgb(92, 104, 120), rgb(66, 50, 38), rgb(160, 70, 52)
def skylit(v, n, k=.45):
    """What was made from piece n on takes more of its light from above than it does: a thin upright thing is black on the side away from the sun."""
    for sh in {id(sh): (sh, p) for p in v.pieces[n:] for sh in p.sheets}.values(): up = sh[1].places[0][:3, :3].T @ V(0, 0, 1); sh[0].normal = unit(sh[0].normal * (1 - k) + up * k)
def bedstead(v, x, half, foot, high, hurt=False, bars=5, knob=.62, r=.24):
    """The headboard of a grand old iron bed across the stern, its foot at `foot` and the top of its curve at `high`: cream-white, with fat round knobs. Hit: one post leans out and a bar is gone."""
    long = high - foot; curve = lambda y: foot + long * (.60 + .40 * .5 * (1 + np.cos(np.pi * np.clip(abs(y) / half * 1.15, 0, 1)))); n = len(v.pieces); M = put((x, 0, foot), turned(('y', -7), ('z', 4)) if hurt else turned(('y', -2))) @ put((-x, 0, -foot))
    def iron_(c): c.lay(c.all, CREAM * 1.12); k = cloud(c.P, .9, 8, 3); c.lay(step(.66, .74, k) * .8, rgb(132, 88, 58)); c.col = c.col * (.9 + .2 * cloud(c.P, .4, 9, 2))[:, None]; c.bare = c.all * .4; c.lies -= .7; c.spared = c.all * .6
    y = np.linspace(-half, half, 9); v.tube([(x, q, curve(q)) for q in y], r * 1.25, iron_, 5, at=M, fine=.8); v.tube([(x, -half, foot + long * .22), (x, half, foot + long * .22)], r * .9, iron_, 4, at=M)
    for s in (1, -1): top = curve(half) + .55; v.round([(0, r * 1.5), (top - foot, r * 1.35), (top - foot + .12, r * 2), (top - foot + .25, r * 1.2), *((top - foot + .25 + knob + knob * .98 * math.sin(a), knob * math.cos(a)) for a in np.radians((-58, -20, 20, 58))), (top - foot + .25 + 2 * knob, 0)], M @ put((x, s * half, foot), UP), iron_, 7, w=0)
    for i, q in enumerate(np.linspace(-half, half, bars + 2)[1:-1]):
        if not (hurt and i == 1): v.tube([(x, q, foot + long * .22), (x, q, curve(q))], r * .62, iron_, 4, at=M); 
    skylit(v, n)
def legs(v, M):
    """Two legs in work trousers stick out from under it along the X of M, which lies on the ground; one knee is drawn up, and an open toolbox stands beside them. Nobody lies there who has an order."""
    def cloth_(c): c.lay(c.all, TROUSERS); c.col = c.col * (.8 + .4 * cloud(c.L * V(.6, 1, 1), 1.1, 5, 2))[:, None]; c.lay(step(.66, .74, cloud(c.P, .8, 6, 2)) * .6, rgb(50, 46, 42)); c.bare = c.all * .5
    def shoe(c): c.lay(c.all, BOOT); c.lay(step(.7, .9, c.LN[:, 0]), rgb(150, 122, 88))
    for s, path in ((1, [(-1.6, .85, .75), (.6, .95, .75), (2.6, 1.05, .62), (4.3, 1.2, .5)]), (-1, [(-1.6, -.85, .8), (.4, -1.0, 1.7), (1.25, -1.05, 2.15), (2.0, -1.1, 1.6), (2.8, -1.15, .55)])):
        v.tube(path, [.72, .68, .56, .44][:4] if s > 0 else [.72, .7, .66, .54, .44], cloth_, 6, at=M, fine=.6); x, y, z = path[-1]
        v.add(slab((-.1, .75), (-.42, .42), (-.45, 1.25), 0, .1), shoe, M @ put((x, y, z), turned(('z', 10 * s), ('y', 8)) if s > 0 else turned(('y', 78))))
    B = M @ put((2.6, 3.6, 0), turned(('z', 24))); tin = lambda c: (c.lay(c.all, REDBOX), np.multiply(c.col, (.85 + .3 * cloud(c.P, .8, 7, 2))[:, None], out=c.col), c.lay(step(.12, .04, c.edge) * .5, rgb(200, 190, 180)))
    v.add(slab((-1.3, 1.3), (-.75, .75), (0, 1.0), .05), lambda c: (tin(c), c.lay((c.LN[:, 2] > .8) * step(.1, .2, c.edge), DARK)), B)
    for s in (1, -1): v.add(slab((-1.25, 1.25), (0, .7), (0, .3), .04), tin, B @ put((0, s * .75, 1.0), turned(('x', -28)) if s > 0 else turned(('z', 180), ('x', 28))))
    v.add(slab((-.9, .9), (-.13, .13), (.95, 1.15), .02), rgb(206, 208, 206), B @ put(turn=turned(('z', 12)))); v.add(slab((-.7, .7), (-.12, .12), (0, .16), .02), rgb(206, 208, 206), M @ put((4.4, 2.6, 0), turned(('z', -40))))

def leaves(v, at, size=.95, tone=rgb(96, 158, 48), seed=4):
    """Fresh green leaves, each a flat thing with two sides, at these places: (place, way it points). All of them share one small piece of the picture."""
    g = np.random.default_rng(seed); P, N, F, T = [], [], [], []
    for q, way in at:
        d = unit(V(*way) + g.uniform(-.35, .35, 3)); side = unit(np.cross(d, V(*g.uniform(-.4, .4, 2), 1.))); up = unit(np.cross(side, d)); k = size * g.uniform(.8, 1.25)
        for s in (1, -1): n = len(P); P += [V(*q), V(*q) + d * k * .5 + side * k * .36, V(*q) + d * k * 1.1, V(*q) + d * k * .5 - side * k * .36]; N += [up * s] * 4; F += [(0, .36), (.5, .72), (1.1, .36), (.5, 0)]; T += [(n, n + 1, n + 2), (n, n + 2, n + 3)]
    sh = Sheet(np.array(P), np.array(N), np.array(F) * size, np.array(T)); sh.normal = unit(sh.normal * .6 + V(0, 0, .8))
    def green(c): c.lay(c.all, tone * 1.25); c.rough[:] = .9; c.bare = c.all; c.lies -= 1; c.spared = c.all * .7
    v.add([sh], green, fine=2.5)
def log(v, a, b, r=.85, out=(-1, 0, 0), straps=(.22, .78), seed=5):
    """The log that is to help it out of the mud, strapped on from a to b for so long that fresh twigs with leaves grow from it, upwards and to the side `out`."""
    a, b = V(*a), V(*b); long = np.linalg.norm(b - a); d = (b - a) / long; g = np.random.default_rng(seed); M = along(a, b)
    def bark(c):
        t = np.arctan2(c.c, c.b); k = cloud(np.c_[c.a * .35, np.cos(t) * 2.2, np.sin(t) * 2.2], 1.3, seed, 3); c.lay(c.all, mix(rgb(84, 62, 44), rgb(150, 118, 84), step(.35, .65, k))); end = step(.6, .9, np.abs(c.LN[:, 0])); q = np.hypot(c.b, c.c); c.lay(end, rgb(224, 186, 128) * 1.1); c.lay(end * step(.6, .9, np.sin(q * 16)) * .45, rgb(150, 104, 64))
        for s in straps: c.lay((1 - end) * step(.26, .2, np.abs(c.a - s * long)), rgb(46, 42, 38))
    v.round([(0, 0), (.01, r * .96), (long * .5, r), (long - .01, r * .9), (long, 0)], M, bark, 9, w=0); at = []
    for i, q in enumerate((.07, .33, .46, .60, .92)):
        root = a + d * q * long + V(0, 0, r * .7) + V(*out) * r * .5; way = unit(V(*out) * g.uniform(.3, .75) + d * g.uniform(-.5, .5) + V(0, 0, 1.)); h = (2.9, 2.2, 3.3, 2.3, 3.0)[i]; bend = V(*g.uniform(-.25, .25, 3)); v.tube([root, root + way * h * .55 + bend, root + way * h], [.13, .1, .05], rgb(108, 128, 58), 3)
        for k in (.5, .78, 1.): p = root + way * h * k + bend * (1 - abs(k - .55) * 2 if k < 1 else 0); at += [(p, d * s * .9 + V(*out) * .3 + V(0, 0, .45)) for s in ((1, -1) if k < 1 else (.1,))]
    leaves(v, at, 1.4, seed=seed)
def chess(v, M, size=5.8, seed=3):
    """A chessboard painted on its deck, size wide, and on it nuts, bolts and valves as thick as a fist, bright ones against rusty ones, in the middle of a game."""
    q = size / 8; h = size / 2; pale, dark = rgb(238, 226, 190), rgb(54, 48, 42)
    def board(c): i, j = np.floor((c.a + h) / q), np.floor((c.b + h) / q); c.lay(c.all, rgb(120, 84, 54)); on = (np.abs(c.a) < h) & (np.abs(c.b) < h) & (c.LN[:, 2] > .5); c.lay(on, mix(np.broadcast_to(dark, c.col.shape), pale * 1.1, ((i + j) % 2).astype(float))); c.col = c.col * (.9 + .2 * cloud(c.L, 1.1, seed, 2))[:, None]; c.bare = c.all * .6; c.lies -= .5
    v.add(slab((-h - .25, h + .25), (-h - .25, h + .25), (-.12, .08), 0), board, M, fine=1.25); steel_, rusty = rgb(206, 210, 212) * 1.1, rgb(150, 80, 46)
    nut = [(.08, q * .46), (.55, q * .46), (.56, 0)]; bolt = [(.08, q * .46), (.42, q * .46), (.42, q * .2), (1.35, q * .2), (1.36, 0)]; valve = [(.08, q * .16), (1.2, q * .16), (1.3, q * .46), (1.5, q * .46), (1.52, 0)]
    for tone, rows in ((steel_, ((nut, ((0, 1), (2, 2), (6, 2))), (bolt, ((5, 3),)), (valve, ((3, 1),)))), (rusty, ((nut, ((1, 6), (4, 5))), (bolt, ((7, 7),)), (valve, ((5, 5),))))):
        for profile, at in rows: v.round(profile, [M @ put(((i + .5) * q - h, (j + .5) * q - h, 0), UP) for i, j in at], lambda c, tone=tone: (c.lay(c.all, tone), np.multiply(c.col, (.85 + .3 * cloud(c.L, 1.5, 4, 2))[:, None], out=c.col), np.subtract(c.lies, 1, out=c.lies)), 6 if profile is nut else 5, w=0, fine=.7)
def tail(v, path, r, hurt=False):
    """The Scorpion's tail: its exhaust, put together from fat rusty rings of pipe, curls up over the stern and ends in a point. path: the joints between the rings; r: how thick the first and the last are."""
    n = len(path) - 1; A, B = rgb(206, 118, 60) * 1.2, rgb(146, 82, 48) * 1.15
    for i, (a, b) in enumerate(zip(path, path[1:])):
        long = math.dist(a, b); k = r[0] + (r[1] - r[0]) * i / max(n - 1, 1); tone = (A, B, A * 1.12)[i % 3]
        def ring(c, tone=tone, long=long, k=k): c.lay(c.all, tone); c.lay(step(.5, .72, cloud(c.P, .8, 21, 3)) * .6, rgb(96, 62, 44)); c.lay(step(.3, .12, np.minimum(c.a, long - c.a)) * .8, DARK * .7); c.col = c.col * (1 + .35 * np.exp(-((c.a / long - .5) / .16) ** 2) * step(.2, .9, c.N[:, 2]))[:, None]; c.lies -= 1
        M = along(a, b); last = i == n - 1
        v.round([(-.12, k * .62), (.1, k * .98), (long * .5, k * 1.06), (long - .1, k * .94), (long + .1, k * .6)] if not last else [(-.1, k * .6), (long * .18, k * 1.25), (long * .42, k * 1.15), (long * .72, k * .42), (long, .05)], M, ring if not last else lambda c, long=long: (ring(c), c.lay(step(long * .55, long * .8, c.a), DARK * .8)), 8, w=0, fine=.8)

# ---------------------------------------------------------------- large things that change how it looks from afar
def ribs(tone, rust=.55, wide=.62, seed=3): return lambda c: (c.lay(c.all, tone), np.multiply(c.col, (1 - .45 * step(.3, .9, np.abs(c.z / wide % 1 - .5) * 2))[:, None], out=c.col), c.lay(rust * step(.42, .66, cloud(c.P * V(.5, 1, 1), .5, seed, 3)), rgb(138, 74, 44)), c.lay(.5 * np.exp(-(c.edge / .2) ** 2), rgb(96, 58, 40)))
def hazard(c):
    """A plate from road works: broad slanting bars of yellow and black, worn."""
    k = ((c.x + c.z * .9) / 3.1) % 1; c.lay(c.all, rgb(214, 188, 104) * 1.1); c.lay(step(.66, .69, k), rgb(44, 40, 36)); c.lay(.7 * step(.58, .7, cloud(c.P, .7, 12, 3)), rgb(134, 104, 70)); c.lay(.5 * np.exp(-(c.edge / .2) ** 2), rgb(120, 110, 96))
def long_skirt(v, x, z, y, paint, sides=(1, -1)):
    """One long plate in place of a skirt, its lower edge cut to no measure."""
    a, b = x; lo, hi = z; v.hull([(a, hi), (a + .15, lo + .5), (a + (b - a) * .3, lo + .1), (a + (b - a) * .32, lo + .55), (a + (b - a) * .7, lo), (b - .1, lo + .3), (b, hi)], y, lambda c: (paint(c), np.multiply(c.col, 1.9, out=c.col)), at=[np.eye(4) if s > 0 else FLIP for s in sides], w=.04)
def awning(v, x, y, high, paint, sag=.8, hang=1.3, drop=0., seed=3):
    """Cloth over a cage: it lies on the rails at y from and to, sags between them, and hangs down outside. drop: so much lower lies its corner behind on the left."""
    g = np.random.default_rng(seed); rows = []; out = .45
    for a in np.linspace(*x, 4):
        k = (x[1] - a) / (x[1] - x[0]); lower = drop * k
        rows.append([(a, y[0] - out, high - hang * g.uniform(.75, 1.1)), *((a, y[0] + (y[1] - y[0]) * t, high + .08 - sag * 4 * t * (1 - t) * g.uniform(.8, 1.1) - lower * t) for t in np.linspace(0, 1, 5)), (a, y[1] + out, high - hang * g.uniform(.75, 1.1) - lower)])
    v.add(leaf(np.array(rows), (0, 0, 1)), paint)
def cloth_of(tone, other=None):
    def skin(c):
        c.lay(c.all, tone * 1.1)
        if other is not None: q = (c.y / 3.3 + .2) % 1; c.lay(np.maximum(band(.0, .42, q, .015), band(.58, .7, q, .015)), other)
        c.col = c.col * (.8 + .4 * cloud(c.P * V(.5, 1.2, 1), .55, 9, 3))[:, None]; c.lay(.4 * step(.6, .74, cloud(c.P, .5, 19, 3)), rgb(150, 128, 98)); c.bare = c.all * .6
    return skin
REDCLOTH, GREENCLOTH, WHITECLOTH = rgb(170, 96, 80), rgb(74, 122, 88), rgb(228, 222, 204)
def sacks(v, M, n=3):
    """Fat sacks of flour, tied at one end, side by side along the Y of M."""
    from vehicles.brought import ball
    jute = lambda c: (c.lay(c.all, rgb(206, 180, 132) * 1.12), np.multiply(c.col, (.82 + .36 * cloud(c.L, 1.0, 5, 2))[:, None], out=c.col), c.lay(step(1.0, 1.15, c.a), rgb(110, 84, 56)), np.subtract(c.lies, .4, out=c.lies))
    v.add(ball(1.35, 1.1, .9, 2, 6), jute, [M @ put((0, (i - (n - 1) / 2) * 1.95, .85), turned(('z', (-9, 7, 12)[i % 3]))) for i in range(n)])
def drum(v, M, long=4.4, r=1.15, tone=rgb(72, 122, 128)):
    """An oil drum lashed on crosswise, along the Y of M."""
    def skin(c): c.lay(c.all, tone * 1.15); c.col = c.col * (1 + .35 * np.exp(-((np.abs(c.a - long / 2) - long * .17) / .12) ** 2))[:, None]; c.lay(.7 * step(.54, .68, cloud(c.P, .8, 8, 3)), rgb(146, 84, 50)); [c.lay(step(.2, .14, np.abs(c.a - q * long)), rgb(40, 36, 32)) for q in (.1, .9)]
    v.round([(0, 0), (.02, r), (long - .02, r), (long, 0)], M @ put((0, -long / 2, r), LEFT), skin, 9, w=0)
def spares(v, places_, r=1.55, wide=.85):
    """Road wheels of its own, carried on its flank: at each place the X of the matrix looks out of the wheel."""
    def skin(c): q = np.hypot(c.b, c.c) / r; c.lay(c.all, rgb(192, 172, 122)); c.lay(step(.76, .8, q), RUBBER * 1.1); c.lay(step(.3, .26, q), rgb(140, 96, 60)); c.col = c.col * (1 - .5 * np.exp(-((q - .76) / .05) ** 2))[:, None]; c.lies -= .5
    v.round([(0, r), (wide, r), (wide + .02, r * .78), (wide * .6, 0)], places_, skin, 11, w=0)

# ---------------------------------------------------------------- who has what of them
TECHNICALS = dict(          # the middle of the bonnet's old paint; panes and lamps; the wall that is laced; the hook of the bucket; the stern: x, half the width, from, to; where a cat lies; where somebody lies under it
    pickup=dict(x=8.4, panes=[('x+', (-4.6, 4.6), (6.85, 9.25)), ('y-', (-.7, 4.2), (6.85, 9.2)), ('x-', (-4.5, 4.5), (6.85, 9.2)), ('x+', (-3.6, 3.6), (3.6, 5.9))], lamps=[(13.8, s * 4.8, 4.95, .8) for s in (1, -1)], crack=[(-13.4, 5.15), (-9.2, 5.45), (-4.6, 5.05)], hook=(6.6, 5.7), stern=(-14.65, 5.5, 2.9, 9.5), cat=(9.3, -1.0), under=(1.5, 5.0), table=((-12.0, 4.5), (2.2, 1.4))),
    van=dict(x=9.4, panes=[('x+', (-5.3, 5.3), (7.2, 9.3)), ('y-', (1.6, 6.3), (7.1, 9.2)), ('x+', (-3.8, 3.8), (3.9, 6.2))], lamps=[(13.05, s * 4.95, 5.4, .8) for s in (1, -1)], crack=[(-11.6, 8.1), (-6.5, 8.4), (-1.4, 8.0)], hook=(7.9, 6.2), stern=(-12.45, 5.6, 7.1, 11.0), cat=(10.6, -1.3), under=(1.0, 5.4), table=((-5.0, 8.1), (2.6, 1.0))),
    jeep=dict(x=6.3, panes=[('x+', (-4.5, 4.5), (7.85, 10.2)), ('y-', (-1.4, 2.6), (7.8, 10.1)), ('x+', (-2.9, 2.9), (4.1, 6.5))], lamps=[(11.6, s * 4.0, 5.55, .75) for s in (1, -1)], crack=[(-9.6, 5.9), (-6.0, 6.3), (-2.4, 5.9)], hook=(4.9, 6.6), stern=(-10.2, 5.3, 3.5, 10.0), cat=(7.5, 0), under=(.8, 4.8), table=((-4.2, 5.9), (2.1, 1.35))))
def technical(v, hurt, which):
    """a:5 the coat that stopped on its bonnet, d:4 the crack, g the bedstead, j the paper, e:2 a cat on its bonnet, i somebody under it."""
    q = TECHNICALS[which]; s = Skin(v); panel = lambda P: np.ptp(P[:, 0]) > 3.6 and P[:, 2].max() > 6.2 and P[:, 2].min() < 7.34; v.tight = True
    half_painted(v, panel, q['x'], 'a:5/9', like='a:1')
    with choice(v, 'a:5/9'): v.on('CHASSIS'); bucket(v, lies(s, 'y-', q['hook'], (.4, .4)))
    with choice(v, 'd:4/10'): v.on('CHASSIS'); laced(v, s, 'y-', [(max(a, -9.6), b) for a, b in q['crack']] if hurt and which == 'pickup' else q['crack'])
    with choice(v, 'j:1/11'): v.on('CHASSIS'); masked(v, s, q['panes'], [l for l in q['lamps'] if not (hurt and l[1] < 0)], 0, (-1, 1))
    with choice(v, 'g:1/10'): v.on('CHASSIS'); bedstead(v, *q['stern'], hurt)
    with choice(v, 'e:2/14'): v.on('CHASSIS'); M = lies(s, 'z', q['cat'], (1.1, 1.0)); cat(v, M @ put(turn=turned(('z', 200))))
    with choice(v, 'i:1/30'): v.on('CHASSIS'); legs(v, put((q['under'][0], q['under'][1], 0), turned(('z', 90))))
    with choice(v, 'k:1/3'): v.on('CHASSIS'); M = lies(s, 'y+', q['table'][0], q['table'][1]); tabletop(v, M @ put((0, 0, .28)), q['table'][1], hurt)

SOCKS = ((rgb(226, 64, 54), rgb(246, 236, 210), 'toe'), (rgb(244, 196, 52), rgb(60, 92, 78), 'hoop'), (rgb(70, 168, 158), rgb(246, 240, 226), 'dots'), (rgb(214, 120, 158), rgb(112, 72, 58), 'heel'))          # wool; the other wool; where that is
def sock(v, M, wool, r=.84, roll=0.):
    """A thick knitted sock over a muzzle at M, whose X looks out of it: its leg round the barrel, its foot hanging down before it, turned by `roll` about it."""
    main, other, kind = wool
    def knit(c):
        c.lay(c.all, main * 1.15); foot = step(.1, .5, c.a) * step(-1.3, -1.7, c.c)
        if kind == 'toe': c.lay(np.maximum(foot, step(-2.35, -2.5, c.a)), other * 1.1)
        if kind == 'hoop': c.lay(np.maximum(band(-2.2, -1.5, c.a, .05), np.maximum(band(-.75, -.45, c.a, .05), foot)), other * 1.1)
        if kind == 'dots': q = np.hypot((c.a * .9 % 1 - .5) / .9, (np.arctan2(c.b, c.c) * 1.4 % 1 - .5) / 1.6); c.lay(step(.27, .2, q), other * 1.15)
        if kind == 'heel': c.lay(np.maximum(step(-2.3, -2.5, c.a), step(.0, .3, c.a) * step(-.9, -.5, c.c)), other * 1.1)
        c.col = c.col * (.9 + .2 * (np.sin(c.a * 9 + np.arctan2(c.b, c.c) * 2) > 0))[:, None]; c.rough[:] = 1; c.lies -= .8; c.bare = c.all * .5
    way = [(-2.9, 0, 0), (-2.6, 0, 0), (-.3, 0, 0), (.45, 0, -.25), (.75, 0, -1.1), (1.0, 0, -2.0)]; v.add(soft(men.pipe(np.array(way), np.array([1.12, .98, .98, .95, .72, .5]) * r, 6, up=(0, 1, .01), close=(False, True)), True), knit, M @ put(turn=turned(('x', roll))), fine=.8)

QUAD = dict(crack=[(12.7, -3.0), (15.2, -1.9), (17.9, -2.7)], cat=(13.9, 1.1), under=(9.6, 6.0))
def quadcannon(v, hurt):
    """e:2 the crack along its bonnet, e:3 a cat there, k four odd socks over its muzzles while it has stood quiet, i:2 somebody under it. The armchair is in ideas.py."""
    from vehicles import quadcannon as quad
    v.tight = True; s = Skin(v)
    with choice(v, 'e:2/10'): v.on('CHASSIS'); laced(v, s, 'z', QUAD['crack'], wide=1.0)
    with choice(v, 'e:3/14'): v.on('CHASSIS'); cat(v, lies(s, 'z', QUAD['cat'], (1.1, 1.0)) @ put((0, 0, .12), turned(('z', 200))))
    with choice(v, 'l:1/30'): v.on('CHASSIS'); legs(v, put((*QUAD['under'], 0), turned(('z', 90))))
    with choice(v, 'k:1/25'):
        for set_, parts, at, end, ring, lifts, r in (('one', [f'BARREL0{i}' for i in (1, 2, 3, 4)], [(3.82, 14.67), (3.82, 12.5), (-3.9, 14.67), (-3.9, 12.5)], 8.6, quad.RING, quad.RAISE, .8), ('two', [f'BARRELUP010{i}' for i in (1, 2, 3, 4)], [(5.05, 15.87), (5.05, 12.14), (-5.2, 12.14), (-5.2, 15.85)], 9.5, quad.RING2, quad.RAISE2, .95),
                                                     ('three', [f'BARRELUP02MS0{i}' for i in (1, 2, 3, 4)], [(5.05, 15.9), (5.05, 12.18), (-5.2, 12.18), (-5.2, 15.88)], 9.9, quad.RING2, quad.RAISE2, 1.0)):
            for i, ((y, z), part) in enumerate(zip(at, parts)):
                if hurt and i == 1: continue          # the barrel that is bent has lost its own
                v.on(part, turns=True, lean=quad.leaning(ring, hurt), ring=ring, set=set_, lifts=lifts); low = z < 13; sock(v, put((end, y, z)), SOCKS[i], r, math.copysign(78 if low else -42, y))          # the lower ones to the outside, for the roof of the cab lies below them, and the upper ones inwards, out of their way

WHITER = (1.14, 1.30, 1.74)          # CHALKWHITE is too near the sand of a turret
RUSTBROWN = (.70, .54, .49)          # browner and greyer than BRICKRED, as DULLTEAL is beside TURQUOISE: on large plates both looked like a player's colour for a moment (the crowd trial, 2 January 2027)
DULLTEAL = (.60, .76, .84)
COATS = (None, OLDOLIVE, RUSTBROWN, WHITER, DULLTEAL, SKYGREY, CHOCOLATE)          # of a turret: its own, or that of a tank which was something else before. All are tints (finds.py, `patchwork`), and with one more there is no room for another: eight materials are the most
def turrets(v, parts, pick):
    """c:1 to c:7: whose turret it has, on each of the turrets that scrap brings."""
    patchwork(v, dict(turret=pick), [dict(turret=q) if q else {} for q in COATS], letter='c', part=parts)
def painted(v, groups, mixes, rare, more=(), **k):
    """`patchwork` of the letter a, with a choice `rare` that is painted (`coats`, for the pieces of the groups named in k['paints']) and others, `more`, that have everything in its own paint."""
    paints, fine = k['paints'], k.get('fine', .75); keys = patchwork(v, groups, mixes, rare=rare, letter='a')
    for p in v.pieces:
        if (t := getattr(p, 'tints', ())) and t[0][0] == keys[0]: p.tints = t + tuple((q, None) for q in more)
    for name, paint in paints.items(): coats(v, groups[name], (*keys, *more), {rare: paint}, fine=fine)
    return keys
def marauder(v, hurt):
    """No two alike, and seen from where one plays: c the turret, its own or one of three other tanks'; a the fenders, turquoise, brick red, mended, or half painted; s the skirts, own, one long rusty sheet, or a plate from road works; b what lies behind: cans, a plate, a red or a striped awning over the cage, or the log. On top of that now and then
    p sacks or a drum on the turret's back, q spare wheels on a fender, g the bedstead, f chess or a cat on the deck, i somebody under it, k the table top."""
    from vehicles.gla_mended import GREY, IRONED, within
    v.tight = True; s = Skin(v); deck = lies(s, 'z', (-14.1, 0), (2.4, 2.4)); fenders = lambda P: (np.abs(P[:, 1]).min() > 5.3 and within((-12.5, 13), z=(4.2, 7.3))(P)); big = lambda P: min(np.ptp(P[:, 0]), np.ptp(P[:, 1])) > 4
    turrets(v, ('TURRET', 'TURRETUP01', 'TURRETUP02'), big); body = lambda P: np.ptp(P[:, 0]) > 25 and P[:, 2].max() > 6.5
    stops = lambda c, grey: stroked(c, 2.2, False, NEWSAND * (.5 + .5 * grey), OLDGREEN * (.72 + .28 * grey)); T_, B_, C_, O_, S_, D_ = DULLTEAL, RUSTBROWN, WHITER, OLDOLIVE, SKYGREY, CHOCOLATE
    painted(v, dict(fenders=fenders, body=body), [dict(fenders=T_), dict(fenders=B_, body=D_), {}, dict(fenders=C_, body=O_), dict(fenders=O_, body=C_), dict(fenders=D_, body=S_)], 'a:7/4', paints=dict(fenders=stops, body=stops))
    with choice(v, 'a:3'): v.on('CHASSIS'); plate(v, s.on('z', 3.2, 8.3, (2.4, 2.1), 5), (2.4, 2.1), GREY * 1.15); plate(v, s.on('z', 3.5, -8.3, (2.4, 2.1), 93), (2.4, 2.1), IRONED * 1.1, ribs=.7, rust=.5)
    with choice(v, 'a:7/4'): v.on('CHASSIS'); bucket(v, lies(s, 'x-', (-3.2, 6.6), (.3, .25)))
    for which, x, z, paint in (('s:1/3', (-9.3, 10.9), (1.5, 5.15), ribs(rgb(176, 112, 74))), ('s:2/3', (-5.6, 10.9), (1.9, 5.15), hazard)):
        with choice(v, which): v.on('CHASSIS'); long_skirt(v, x, z, (10.98, 11.08), paint, (-1,) if hurt else (1, -1))
    with choice(v, 'b:1'): v.on('CHASSIS'); cans(v, s.on('z', -14.0, 5.4, (.6, .6), 90), 2)
    for which, paint in (('b:2', cloth_of(REDCLOTH)), ('b:5', cloth_of(WHITECLOTH, GREENCLOTH))):
        with choice(v, which): v.on('CHASSIS'); awning(v, (-16.7, -10.4), (-5.3, 5.3), 10.45, paint, drop=.9 * hurt)
    with choice(v, 'b:4/5'): v.on('CHASSIS'); log(v, (-18.35, -5.5, 5.9), (-18.35, 5.3, 5.7), .82)
    for part, x, z in (('TURRET', .6, 8.35), ('TURRETUP01', -.1, 8.5), ('TURRETUP02', -7.0, 8.15)):
        for which, thing in (('p:1/4', sacks), ('p:2/4', drum)):
            with choice(v, which): v.on(part, turns=True); M = put((x, 0, z)); v.box((-.9, 1.6), (-2.6, 2.6), (-.2, 0), IRONED * .6, w=0, at=[M], fine=.4); thing(v, M)
    with choice(v, 'q:1/4'): v.on('CHASSIS'); spares(v, [put((x, -8.2, 5.45), UP @ about('x', 20)) for x in (-4.9, -1.6)])
    with choice(v, 'f:2/12'): v.on('CHASSIS'); chess(v, deck @ put((0, 0, .12)), 5.6)
    with choice(v, 'f:3/14'): v.on('CHASSIS'); cat(v, deck @ put((0, 0, .05), turned(('z', 120))))
    of(v, lambda P: P[:, 0].max() < -16 and P[:, 2].max() > 8 and P[:, 2].min() > 6, 'g:1')
    with choice(v, 'g:2/6'): v.on('CHASSIS'); bedstead(v, -17.4, 5.3, 6.9, 10.9, hurt)
    with choice(v, 'i:1/30'): v.on('CHASSIS'); legs(v, put((-16.6, .4, 0), turned(('z', 180))))
    with choice(v, 'k:1/3'): v.on('CHASSIS'); M = lies(s, 'z', (2.4, 8.2), (2.4, 1.8)); tabletop(v, M @ put((0, 0, .28)), (2.9, 2.0), hurt)          # up on the fender, where one sees it

ALL_ = lambda P: True
def scorpion(v, hurt):
    """No two alike, and seen from where one plays: c the turret, its own or one of three other tanks'; a the bow, turquoise, rusty, mended, half painted, or with a chessboard on it, or white mudguards; s the skirts, own, one long rusty sheet, a plate from road works, or road signs; b what lies behind: cans, a red or a striped tarpaulin, or the log.
    On top of that now and then p sacks or a drum on the turret's back, q spare wheels on the walls of the crew's box, g:2 its tail in place of the two pipes, e a cat on the slots of its engine, i somebody under it, k the table top."""
    from vehicles.gla_mended import GREY, IRONED
    from vehicles.scorpion import BOX, CABIN, against
    v.tight = True; s = Skin(v); T = v.leans['turret']; bow = lambda P: P[:, 0].min() > .2 and P[:, 0].max() > 10 and np.ptp(P[:, 1]) > 2.5 and np.abs(P[:, 1]).max() < 5.7 and P[:, 2].max() > 7 and P[:, 2].min() > 4; guards = lambda P: np.abs(P[:, 1]).min() > 5.3 and np.abs(P[:, 1]).max() < 8.6 and P[:, 0].min() > .3 and P[:, 0].max() < 10.6 and P[:, 2].min() > 5.4
    turrets(v, ('TURRET01', 'TURRETUP01'), ALL_); box = lambda P: P[:, 2].max() > 9.4 and P[:, 2].min() > 5.8 and np.ptp(P[:, 0]) > 8 and np.ptp(P[:, 1]) > 10
    stops = lambda c, grey: stroked(c, 5.9, True, NEWSAND * (.5 + .5 * grey), OLDGREEN * (.72 + .28 * grey)); T_, B_, C_, O_, S_, D_ = DULLTEAL, RUSTBROWN, WHITER, OLDOLIVE, SKYGREY, CHOCOLATE
    painted(v, dict(bow=bow, guards=guards, box=box), [dict(bow=T_), dict(guards=C_, box=S_), {}, dict(bow=B_, guards=B_), dict(bow=O_, box=C_), dict(bow=D_, guards=T_, box=D_)], 'a:7/4', ('a:8/12',), paints=dict(bow=stops, guards=stops))
    with choice(v, 'a:2'): v.on('CHASSIS'); plate(v, s.on('z', 9.9, -2.6, (1.5, 1.5), 9), (1.5, 1.5), GREY * 1.15, 6)
    with choice(v, 'a:3'): v.on('CHASSIS'); plate(v, s.on('z', 6.6, -2.3, (2.6, 2.3), 94), (2.6, 2.3), IRONED * 1.15, ribs=.7, rust=.45)
    with choice(v, 'a:7/4'): v.on('CHASSIS'); bucket(v, lies(s, 'x-', (.2, 5.9), (.3, .25)))
    with choice(v, 'a:8/12'): v.on('CHASSIS'); chess(v, s.on('z', 6.3, 0, (1.9, 2.0)), 4.4)
    for which, x, paint in (('s:1/3', (-9.4, .2), ribs(rgb(176, 112, 74))), ('s:2/3', (-8.2, .2), hazard)):
        with choice(v, which): v.on('CHASSIS'); long_skirt(v, x, (2.5, 6.15), (8.4, 8.5), paint, (-1,) if hurt else (1, -1))
    with choice(v, 's:3/4'): v.on('CHASSIS'); sign(v, s.on('y+', -5.4, 4.5, (1.5, 1.3)), 1.9); sign(v, s.on('y-', -1.5, 4.4, (1.5, 1.3)), 1.9, 'square')
    for which, paint in (('b:1', cloth_of(REDCLOTH)), ('b:2', cloth_of(WHITECLOTH, GREENCLOTH))):
        with choice(v, which): v.on('CHASSIS'); canvas(v, s, (-12.1, -9.15), (-5.4, 5.5), paint, way=7, high=.14, hang=.9)
    with choice(v, 'b:3'): v.on('CHASSIS'); cans(v, put((-10.9, 4.1, 6.9), turned(('z', 90))), 2)
    with choice(v, 'b:4/5'): v.on('CHASSIS'); log(v, (-11.3, -6.0, 9.0), (-11.3, 4.6, 9.0), .78)
    for part, x, set_ in (('TURRET01', -4.9, 'small'), ('TURRETUP01', -7.1, 'large')):
        for which, thing in (('p:1/4', sacks), ('p:2/4', drum)):
            with choice(v, which): v.on(part, turns=True, lean=T, set=set_); M = put((x, .1, 9.95)); v.box((-1.1, 1.6), (-2.4, 2.4), (-.2, 0), IRONED * .6, w=0, at=[M], fine=.4); thing(v, M)
    with choice(v, 'q:1/4'): v.on('CHASSIS'); spares(v, [against(BOX, i, *CABIN) @ put((k, .1, .1), UP) for i, k in ((2, 2.0), (4, -2.0))], 1.45, .8)
    with choice(v, 'e:1/14'): v.on('CHASSIS'); cat(v, lies(s, 'z', (-8.6, 4.15), (1.1, .9)))
    of(v, lambda P: P[:, 0].max() < -12.4 and P[:, 1].min() > .8 and P[:, 2].min() > 3, 'g:1')
    with choice(v, 'g:2/6'): v.on('CHASSIS'); tail(v, [(-12.3, 3.3, 5.6), (-13.6, 3.1, 6.3), (-14.5, 2.8, 7.4), (-14.6, 2.4, 8.6), (-14.0, 2.0, 9.6), (-12.9, 1.6, 10.05), (-10.3, .9, 9.75)], (1.2, .62), hurt)
    with choice(v, 'i:1/30'): v.on('CHASSIS'); legs(v, put((-12.4, -.6, 0), turned(('z', 180))))
    with choice(v, 'k:1/3'): v.on('CHASSIS'); M = lies(s, 'y+', (-5.6, 4.6), (2.5, 1.4)); tabletop(v, M @ put((0, 0, .14)), (2.6, 1.5), hurt)          # where no rank hangs its plates
