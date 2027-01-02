# What the lorries and buses of the maps are put together from: cabs, beds, wheels, and their paint. Each of these functions draws one piece out of a few numbers, and lorries.py says which lorry has which.
# They all paint by the place in the shape's own space (c.a, c.b, c.c and c.LN), so that doors, lamps and stripes go along with a plate that a hit has bent.
from things.things import block, chance, timber          # first, since the next ones put other functions into the toolbox
from vehicles import convoy_parts, quad_parts
from vehicles.convoy_parts import *

WHITE, SILVER, DUST, PANE, SKY = rgb(236, 234, 226), rgb(190, 194, 196), rgb(138, 122, 96), rgb(58, 74, 84), rgb(188, 204, 214)
AMBER, RED, NIGHT, TAR = rgb(255, 156, 36), rgb(206, 30, 20), rgb(18, 18, 20), rgb(40, 39, 38)
NOTHING = np.eye(4)


class Lorry(Vehicle):
    """hurt: it has been hit. dead: the side on which its lamp is out then, 1 left and -1 right, 0 for both."""
    burns = None          # holes that fire has eaten into it, as `convoy_parts.scorched` wants them
    lift = 0.             # by how many degrees its walls look upwards, see `lifted`
    def __init__(v, hurt=False, dead=-1, **look): v.hurt, v.dead = hurt, dead; super().__init__(kit.coat(SILVER, SILVER * 1.1, SILVER * .9)); v.look.update(dict(dusty=.06, rim=.12)); v.look.update(look)
    def sag(v): return put((0, 0, -.25), turned(('x', -2.2), ('y', .9))) if v.hurt else NOTHING          # hit, it hangs down at its right, and its wheels stay where they were
    def on(v, part, turns=False, lean=None, **k): super().on(part, turns, v.sag() if lean is None and not k.get('rolls') else lean, **k)
    def tongues(v, at, r, paint, seed=1):
        """Sheet iron bent up round a hole in a roof, three pieces of unlike length."""
        for i in range(3): a = seed * 77 + i * 128; k = .8 + .5 * chance(seed, i); v.shape([[(0, -.62 * k, 0), (0, .62 * k, 0), (1.5 * k, .12, 0)], [(0, -.62 * k, .12), (0, .62 * k, .12), (1.5 * k, .12, .1)]], lambda c: ((paint or v.coat)(c), c.lay(step(.3, .6, -c.LN[:, 2]), TAR), c.lay(.5 * step(.9, 1.4, c.a), NIGHT), np.maximum(c.bare, 1, out=c.bare)), 0, at=put((at[0] + 1.35 * r * math.cos(math.radians(a)), at[1] + .9 * r * math.sin(math.radians(a)), at[2]), turned(('y', -20 - 9 * i), ('z', a + 20))), fine=.8)
    def still(v, at): return np.linalg.inv(v.lean) @ put(at)          # a place that stays where it is while all the rest hangs askew: the game's beams of light begin where they always did
    def lit(v, s): return 'dead' if v.hurt and v.dead in (0, s) else 'lit'
    def add(v, sheets, paint=None, at=None, both=False, fine=1., of=None):
        if getattr(paint, 'ours', False): return super().add(sheets, paint, at, both, fine, of)          # what a fire has burnt on one side comes by here again for the other one
        coat_ = scorched(v.painter(paint), v.burns, rim=.62) if v.burns and not v.more['rolls'] else v.painter(paint); sheets, lift = [copy.copy(sh) for sh in sheets], 0 if v.more['rolls'] else v.lift; R = (v.lean @ (np.eye(4) if at is None else at if np.shape(at) == (4, 4) else at[0]))[:3, :3]
        if lift:
            for sh in sheets: sh.normal = lifted(unit(sh.normal @ R.T), lift) @ R
        def driven(c):
            light = c.N
            if lift: c.N = lifted(light, lift, back=True); c.LN = unit(c.N @ R)          # paint goes by where a face really looks
            coat_(c); c.N = light; c.rough = np.maximum(c.rough, .3 + lift / 75) if lift else c.rough          # a smooth pane that looks upwards would mirror nothing but white sky
            c.lies -= .28 + .5 * step(.38, .62, cloud(c.P, .22, 97, 2))          # its large roofs would be nothing but sand or snow, and it drives: about half of it has blown off, in patches
        driven.ours = True; super().add(sheets, driven, at, both, fine, of)
    def shape(v, rings, paint=None, w=.2, **k): v.add(solid(rings, w), paint, **k)
    def box(v, x, y, z, paint=None, w=kit.EDGE, **k):
        """As the toolbox's, but its own space is that of the lorry, and not one about its middle, so that paint finds its place on it."""
        v.shape([[(x[1], y[1], q), (x[0], y[1], q), (x[0], y[0], q), (x[1], y[0], q)] for q in z], paint, w, **k)


# ---------------------------------------------------------------- shapes
def lifted(n, t, back=False):
    """Where a face that looks along n takes its light from: one that stands upright from t degrees above the horizon (less than 45, or the cut edge at its foot is lit from within), one that looks up or down from there, and all others from in between. So a wall on the side away from the sun is still white or red, as the game's are, whose light is soft round each corner. back: the way from there to n."""
    flat = np.linalg.norm(n[:, :2], axis=1); e = np.degrees(np.arctan2(n[:, 2], flat)); e = np.where(e > t, (e - t) * 90 / (90 - t), (e - t) * 90 / (90 + t)) if back else np.where(e > 0, t + e * (90 - t) / 90, t + e * (90 + t) / 90); e = np.radians(e)
    return np.where((flat > 1e-4)[:, None], np.c_[n[:, :2] / np.maximum(flat, 1e-9)[:, None] * np.cos(e)[:, None], np.sin(e)], n)
def carved(P, faces, w=.2):
    """A body out of flat faces of any form, so that it can have a step or a notch: its points, and for each face the numbers of its corners in turn. All its edges are cut off by w, as `solid` does it."""
    P, faces = np.array(P, float), [list(f) for f in faces]; edges = lambda f: list(zip(f, f[1:] + f[:1])); beside = {}
    for i, f in enumerate(faces): [beside.setdefault(frozenset(e), []).append(i) for e in edges(f)]
    assert all(len(q) == 2 for q in beside.values()), [(tuple(P[i] for i in e), q) for e, q in beside.items() if len(q) != 2]
    done, todo = {0}, [0]          # all of them the same way round, and that way outwards
    while todo:
        i = todo.pop()
        for a, b in edges(faces[i]):
            j = next(k for k in beside[frozenset((a, b))] if k != i)
            if j not in done:
                if (a, b) in edges(faces[j]): faces[j].reverse()
                done.add(j); todo.append(j)
    if sum(area(P[f] - P[f[0]]) @ P[f[0]] for f in faces) < 0: [f.reverse() for f in faces]
    n = [unit(area(P[f] - P[f[0]])) for f in faces]; cut = [dict(zip(f, inset(P[f], n[i], w))) for i, f in enumerate(faces)]; out = [face(np.array(list(cut[i].values())), n[i]) for i in range(len(faces))]; after = {(f, v): w_ for f, q in enumerate(faces) for w_, v in edges(q)}
    for i, f in enumerate(faces):
        assert np.abs((P[f] - P[f].mean(0)) @ n[i]).max() < .03, ('a face that is not flat warps all that is painted on it', P[f])
        hard = [out[i].flat[[k, (k + 1) % len(f)]] for k, e in enumerate(edges(f)) if n[i] @ n[next(k for k in beside[frozenset(e)] if k != i)] < .94]
        def far(q, hard=hard):          # no light and no rubbed paint where a wall is only cut, and not bent
            ways = [np.linalg.norm(q - a - np.clip((q - a) @ (b - a) / max((b - a) @ (b - a), 1e-9), 0, 1)[:, None] * (b - a), axis=1) for a, b in hard]; return np.min([np.full(len(q), 9.)] + ways, 0)
        out[i].edge = far
        for a, b in edges(f):
            j = next(k for k in beside[frozenset((a, b))] if k != i)
            if i < j: out.append(grid(np.array([[cut[i][a], cut[i][b]], [cut[j][a], cut[j][b]]]), np.array([[n[i]] * 2, [n[j]] * 2]), ((0,), ()) if n[i] @ n[j] < .94 else ((), ())))
    for v in range(len(P)):          # and where three or more of them meet, the corner between them
        ring = [next((i for i, f in enumerate(faces) if v in f), None)]
        while ring[0] is not None:
            j = next(k for k in beside[frozenset((after[ring[-1], v], v))] if k != ring[-1])
            if j == ring[0]: break
            ring.append(j)
        if len(ring) < 3: continue
        q = np.array([cut[i][v] for i in ring]); big = area(q - q[0])
        if np.linalg.norm(big) > 1e-4: sh = face(q if big @ n[ring[0]] > 0 else q[::-1], unit(big) * (1 if big @ n[ring[0]] > 0 else -1)); sh.normal = np.array([n[i] for i in (ring if big @ n[ring[0]] > 0 else ring[::-1])]); out.append(sh)
    return out
def tapered(outline, edge, w=.2, nose=None):
    """A body by its outline from the side and by how far out its walls stand at each height, [(z, half as wide)], from below to above. Each wall is cut where it bends, so that every piece of it is flat and a line along it is straight; in one piece with corners at unlike depths it is warped.
    nose: (x, x of its tip, half as wide there): ahead of x it narrows; it has to lie below the first bend."""
    levels = [z for z, _ in edge][1:-1]; o = []; inside = lambda a, b, h: min(a, b) + 1e-6 < h < max(a, b) - 1e-6
    for p, q in zip(outline, list(outline[1:]) + [outline[0]]): (x, z), (x1, z1) = p, q; cuts = sorted([(h - z) / (z1 - z) for h in levels if inside(z, z1, h)] + [(nose[0] - x) / (x1 - x) for _ in '1' if nose and inside(x, x1, nose[0])]); o += [(x, z)] + [(x + (x1 - x) * t, z + (z1 - z) * t) for t in cuts]
    half = lambda x, z: np.interp(z, *zip(*edge)) if not nose or x < nose[0] else np.interp(x, (nose[0], nose[1]), (edge[0][1], nose[2])); N = len(o); P = [(x, s * half(x, z), z) for s in (1, -1) for x, z in o]; faces = [(j, (j + 1) % N, N + (j + 1) % N, N + j) for j in range(N)]
    for lo, hi in zip([-1e9] + levels, levels + [1e9]):
        band_ = [j for j, (_, z) in enumerate(o) if lo - 1e-6 < z < hi + 1e-6]
        for part in [band_] if not nose or lo > -1e9 else [[j for j in band_ if o[j][0] < nose[0] + 1e-6], [j for j in band_ if o[j][0] > nose[0] - 1e-6]]: faces += [part, [N + j for j in part]]
    return carved(P, faces, w)
def skin_of(net, out, calm=0.):
    """A smooth sheet through rows by columns of points, and the side of it that one sees looks along `out`. calm: how much of its light it takes as if it were flat, so that its folds stay soft."""
    P = np.asarray(net, float); n = kit.men.normals(P, False); return grid(P, unit(n * (1 if (n @ V(*out)).sum() > 0 else -1) * (1 - calm) + V(*out) * calm))


# ---------------------------------------------------------------- paint
def faces(c): n = c.LN; return step(.5, .75, n[:, 0]), step(.5, .75, -n[:, 0]), step(.5, .75, np.abs(n[:, 1])), step(.55, .85, n[:, 2])          # ahead, behind, beside, above
def line(c, on, d, w=.09, k=.55): c.col = c.col * (1 - k * on * np.exp(-(np.abs(d) / w) ** 2))[:, None]
def lacquer(base, seed=1, worn=.35, dirt=.45, foot=5.5, bleach=.3, runs=.3, rust=0.):
    """Paint of a lorry that is driven every day: one colour in large soft fields, paler where the sun lies on it, dust at its foot, dirt that the rain has drawn down, and edges rubbed pale. rust: how much of it there is."""
    pale, deep = mix(base, WHITE, .32), base * .76; coat_ = kit.coat(base, mix(base, pale, .5), mix(base, deep, .6), .14, seed)
    def paint(c):
        up = step(.5, .85, c.LN[:, 2]); coat_(c); c.lay(up * bleach * (.75 + .5 * step(.35, .7, cloud(c.L * V(.5, 1, 1), .25, seed + 11, 2))), pale); c.lay((1 - up) * runs * step(.46, .66, cloud(c.L * V(.9, .9, .12), .7, seed + 31, 3)), deep)
        if rust: c.lay(rust * step(.5, .64, cloud(c.L * V(.8, 1, 1), .42, seed + 21, 3)), mix(RUST, base, .15)); c.lay(rust * .8 * step(.62, .72, cloud(c.L, .6, seed + 23, 3)), RUST * .62)
        c.lay((1 - .6 * up) * dirt * step(foot, foot - 4, c.c + 2 * (cloud(c.L, .4, seed + 5, 2) - .5)), DUST); c.lay(worn * np.exp(-(c.edge / .34) ** 2) * step(.42, .6, cloud(c.L, .6, seed + 7, 2)), pale)
    return paint
def flat(colour, rough=.9): return lambda c: c.lay(c.all, colour, rough)
def dark(k=1.): return lambda c: (c.lay(c.all, TAR * k * (.86 + .28 * cloud(c.L, .5, 5, 2))[:, None], .95), c.lay(.3 * step(6, 2, c.c), DUST * .7))
def chrome(k=1., dirty=.25):
    """Bright metal in which the day lies: sky above, a dark line where the ground begins, the ground below. For what is round."""
    at = [-1, -.35, -.06, .1, .3, .52, .72, 1]; tone = np.array([(78, 70, 60), (120, 108, 92), (74, 72, 72), (110, 112, 114), (196, 202, 204), (255, 255, 252), (232, 236, 236), (214, 220, 222)]) / 255 * k
    def paint(c): n = c.N[:, 2] + .09 * (cloud(c.P * V(.25, 1, 1), .5, 5, 2) - .5); c.lay(c.all, np.stack([np.interp(n, at, tone[:, i]) for i in range(3)], 1), .35); c.lay(dirty * step(.45, .65, cloud(c.P * V(.8, 1, .4), .4, 9, 3)), DUST * .9); c.bare = c.all; c.lies -= .6
    return paint
def steel(base=SILVER, dirty=.3, seed=4): return lambda c: (c.lay(c.all, base * (.88 + .24 * cloud(c.L * V(.4, 1, 1), .5, seed, 2))[:, None], .5), c.lay(dirty * step(.48, .66, cloud(c.L * V(1, 1, .5), .5, seed + 3, 3)), DUST * .85))
def shattered(c, on, u, w, half, tall, seed=3):
    """The pane is gone, black, and dull glass is left in two corners of its frame, along a ragged line. u, w: from its middle. Teeth all round would be the jaws of a shark."""
    c.lay(on, NIGHT * .5, .95); g = np.random.default_rng(seed); rough = .5 * (cloud(np.c_[u, w, u * 0 + seed], 1.1, seed, 3) - .5); a, b = min(half * 1.1, 2.2), min(tall * 1.1, 2.)
    for s, t in ((1, 1), (-1, -1)) if seed % 2 else ((-1, 1), (1, -1)): k = (half - s * u) / (a * g.uniform(.7, 1.25)) + (tall - t * w) / (b * g.uniform(.7, 1.25)) + rough; c.lay(on * step(1.02, .96, k), rgb(66, 78, 80), .5); c.lay(on * band(.9, 1.0, k, .03) * .6, rgb(150, 164, 166))
def window(c, on, u, w, at, r=.35, hit=None, glass=PANE, seed=3, frame=.16, wide=1., shine=1.):
    """A pane in its dark rubber, at = (from, to, from, to) of (u, w): the sky lies in its upper part, and a pale streak across it. hit: `gone`, or the stars of bullets, (across, up, radius), the first two in parts of half its width and height. shine: how much of the sky lies in it; panes that are to look black want little, since smooth ones shine white in the sun."""
    d = rounded(u, w, at, r); mid, half, tall = (at[0] + at[1]) / 2, (at[1] - at[0]) / 2, at[3] - at[2]; up = (w - at[2]) / tall; c.lay(on * step(frame, frame - .1, d), NIGHT); inside = on * step(.02, -.07, d)
    c.lay(inside, mix(glass * .5, glass * 1.3, step(.05, 1.05, up)), .9 - .7 * shine); t = (u - mid) / wide + (w - at[2]) * .55 + seed * 1.7; c.lay(inside * .34 * shine * band(.12, .4, t / 3.4 % 1, .04) * step(.1, .5, up), SKY); c.lies -= on * step(.2, 0, d); c.bare = np.maximum(c.bare, on * step(.1, 0, d))
    if hit == 'gone': shattered(c, inside, u - mid, (up - .5) * tall, half, tall / 2, seed)
    elif hit: [star(c, inside, u - mid - a * half, (up * 2 - 1 - b) * tall / 2, q, seed + i) for i, (a, b, q) in enumerate(hit)]
def leaf_door(c, on, x0, x1, z0, z1, pull=None, r=.35, x=None):
    """A door: the dark joint all round it, and its handle at `pull`."""
    u = c.a if x is None else x; line(c, on, rounded(u, c.c, (x0, x1, z0, z1), r), .1, .62); pull = pull or (x0 + .9, (z0 + z1) / 2 + .3); d = rounded(u, c.c, (pull[0] - .5, pull[0] + .5, pull[1] - .14, pull[1] + .14), .1); c.lay(on * step(.14, .04, d) * .5, NIGHT); c.lay(on * step(.03, -.04, d), SILVER * 1.25)
def slats(c, on, u, w, at, n, pale, deep=TAR * .5, share=.5, r=.15):
    """`n` bars side by side along u, in a dark field at = (from, to, from, to)."""
    inside = on * step(.05, -.05, rounded(u, w, at, r)); t = (u - at[0]) / (at[1] - at[0]) * n; c.lay(inside, deep); c.lay(inside * step(share / 2 + .06, share / 2 - .06, np.abs(t % 1 - .5)), pale); c.lies -= inside
def spot(c, on, d, colour, k=1.): c.lay(on * step(.06, -.06, d), colour * k, .4); c.bare = np.maximum(c.bare, on * step(.06, -.06, d))
def dot(c, on, u, w, at, r, colour): spot(c, on, np.hypot(u - at[0], w - at[1]) - r, colour)
def zebra(c, on, way, a=rgb(246, 198, 20), b=NIGHT, wide=1.5): t = way / wide % 2; c.lay(on, a); c.lay(on * band(.0, 1., t, .05), b)
def flame(a, b, r):
    """How far a place lies outside of a flame, a round belly with three tongues, `r` high: on the sign for what burns."""
    a, b = a / r, b / r; belly = np.hypot(a, (b + .22) * 1.05) - .3; return np.minimum.reduce([belly, outline(a, b, [(-.3, -.15), (-.34, .2), (-.18, .05), (-.05, .62), (.1, .16), (.22, .34), (.3, -.15)])]) * r
def burning(c, on, u, w, at, r, field=rgb(214, 34, 20)):
    """The sign for what burns, as on any tank of fuel: a red square on its corner with a white edge, and in it a flame."""
    u, w = u - at[0], w - at[1]; d = (np.abs(u) + np.abs(w) - r) * .707; c.lay(on * step(.1, 0, d), WHITE * 1.05); c.lay(on * step(-.05, -.14, d + r * .09), field); c.lay(on * step(.05, -.04, flame(u, w, r * .78)), WHITE * 1.1); c.bare = np.maximum(c.bare, on * step(.1, 0, d)); c.spared = np.maximum(getattr(c, 'spared', 0), .7 * on * step(.1, 0, d))


# ---------------------------------------------------------------- what goes over the ground, and what carries it
DULL, RUSTY = rgb(152, 148, 138), rgb(152, 112, 82)
def tyre_skin(r, wide, dish, rim=.6, lugs=19, seed=3):
    """A wheel about its X: dark rubber with narrow black gaps between its lugs, in the left half staggered against those in the right one, so that near by it is a tread and from afar one calm grey; a dull rim hardly brighter than its dish, with holes, a hub, and the brown of the road."""
    h, inner = wide / 2, r * rim
    def skin(c):
        q = np.hypot(c.b, c.c); way = np.arctan2(c.c, c.b) / (2 * np.pi); side = np.abs(c.a) / h; front = step(0, .1, c.a); c.lay(c.all, rgb(76, 73, 68) * (.9 + .2 * cloud(c.L, .7, seed + 4, 2))[:, None], .95)
        t = np.abs((way * lugs + .5 * (c.a < 0) + .28 * side) % 1 - .5); c.lay(step(.34, .44, t) * step(r * .8, r * .86, q) * step(.14, .3, side), rgb(40, 38, 35), .95); c.lay(.35 * front * band(inner + .1, r * .8, q, .05), rgb(50, 48, 45))
        c.lay(front * step(inner + .03, inner - .03, q), dish * .62, .7); c.lay(front * band(inner * .84, inner * .98, q, .05), dish * 1.12, .7); c.lay(front * step(r * .1, r * .07, np.hypot(q - inner * .6, ((way * 8) % 1 - .5) * 2 * np.pi / 8 * q)), BLACK * .5); c.lay(front * step(inner * .36, inner * .3, q), dish * .95); c.lay(front * step(inner * .15, inner * .1, q), dish * .5)
        c.lay(front * .5 * step(.46, .62, cloud(c.L, .9, seed, 2)) * step(inner, inner - .05, q), RUST * .8); c.lies -= 1
    return skin
def wheels(v, at, r, wide, dish=DULL, cols=12, skew=(), rim=.6, parts=True):
    """Wheels: a tyre with bars, a pale ring, a dish with holes, and a dark disc that closes them on the inner side, where one sees the far ones from. at: {part of the game's: its middle}, and then each rolls and, in front, steers; or, parts=False, a list of middles for those that the game has made fast, in the part that `on` has named."""
    h = wide / 2; skin = tyre_skin(r, wide, dish, rim); out = [(-h, 0), (-h, r * .84), (-h * .74, r), (h * .74, r), (h, r * .87), (h - .05, r * rim), (h - .45, r * rim * .82), (h - .2, 0)]; spots = list(at.values()) if parts else at; v.rubber += [(x, y, wide, r) for x, y, _ in spots if y > 0]
    places = [put(p, turned(('z', (90 if p[1] > 0 else -90) + dict(skew).get(i, 0)), *([('x', 7)] if i in dict(skew) else []))) for i, p in enumerate(spots)]
    if parts: v.on(tuple(at), rolls=True); v.round(out, places, skin, cols, w=0, of=list(at), fine=1.15)
    else: old = v.lean, v.lift; v.lean, v.lift = NOTHING, 0; v.round(out, places, skin, cols, w=0, fine=1.15); v.lean, v.lift = old
def mirrored(at): return [(x, s * y, z) for x, y, z in at for s in (1, -1)]
def frame(v, x0, x1, half=2.3, z0=2.9, z1=4.9): v.box((x0, x1), (-half, half), (z0, z1), dark(.8), w=.05, fine=.35)
def axles(v, xs, half, z): v.box((-.35, .35), (-half, half), (-.35, .35), dark(.7), at=[put((x, 0, z)) for x in xs], w=0, fine=.25)
def eye(v, at, r, state='lit', cols=10, pod=0., shell=None):
    """A round lamp; at: its middle and where it looks. It stands where the beam of light begins that the game lays on the ground. pod: so long is the bucket behind it, when it stands free, and shell its paint."""
    def skin(c):
        q = np.hypot(c.b, c.c) / r; c.lay(c.all, SILVER * .9); c.lay(step(.86, .76, q), V(2.2, 2.15, 1.95) if state == 'lit' else GLASS * .7, .3); c.lay(step(.95, .8, np.abs(q - .82) * 9 + .2) * .5, NIGHT)
        if state != 'lit': star(c, step(.8, .7, q), c.b, c.c, r * .9, 5)
        c.bare = c.all; c.lies -= 1
    v.round([(-.3, r), (.06, r), (.16, r * .7), (.2, 0)], at, skin, cols, w=0, fine=1.4)
    if pod: v.round([(-pod, 0), (-pod * .96, r * .42), (-pod * .6, r * .86), (-.28, r * 1.04)], at, shell, cols, w=.05, fine=.8)
def mirror(v, x, y, z0, z1, wide=.95, root=None):
    """A mirror on each side on two arms. y: where it begins."""
    for s in (1, -1):
        gone = v.hurt and s == v.dead; M = put((x, s * y, z1), turned(('x', s * 13), ('y', 24), ('z', -s * 25))) if gone else put((x, s * y, z1)); lo, hi = sorted((0, s * wide)); tall = z1 - z0
        v.box((-.16, .16), (lo, hi), (-tall, 0), lambda c: (c.lay(c.all, TAR * .8), c.lay(step(.7, .9, -c.LN[:, 0]), SKY * 1.3, .3), c.lay(.4 * step(.7, .9, c.LN[:, 2]), SILVER), np.maximum(c.bare, 1, out=c.bare)), at=[M], w=0, fine=.8)
        for k in (.2, .8): v.box((-.07, .07), tuple(sorted((-s * (root or 1.2), s * .1))), (-tall * k - .08, -tall * k + .08), SILVER * .7, at=[M], w=0, fine=.3)
def chimney(v, x, y, z0, z1, top, r=.85, pipe=.4, lean=None):
    """An exhaust that stands behind the cab: a jacket with rows of holes, and out of it the bright pipe, its mouth cut off aslant."""
    def skin(c):
        steel(SILVER * 1.15, .15)(c); way = np.arctan2(c.c, c.b) / (2 * np.pi); c.col = c.col * (.8 + .5 * step(.1, .9, np.cos((way - .1) * 4 * np.pi)))[:, None]; jacket = (c.a < z1 - z0 - .15); hole = np.maximum(np.abs((way * 10) % 1 - .5) / .28, np.abs((c.a / .95) % 1 - .5) / .33); c.lay(jacket * step(1.1, .8, hole) * (c.a > .6) * (c.a < z1 - z0 - .7), NIGHT); c.lay(.5 * step(top - z0 - 2.5, top - z0, c.a), SOOT); c.lay(step(top - z0 - .05, top - z0 - .02, c.a), NIGHT)
    long = top - z0; M = put((x, y, z0), (np.eye(3) if lean is None else lean) @ UP); sh = lathe([(0, r), (z1 - z0, r), (z1 - z0 + .25, pipe), (long, pipe), (long - .02, 0)], 10, .08)
    for q in sh: q.at = q.at.copy(); on = q.at[:, 0] > long - .5; q.at[on, 0] += .45 * q.at[on, 2] / pipe * .8 - .4
    v.add(sh, skin, M, fine=.9)
def drum_tank(v, x0, x1, y, z, r, paint=None, steps=True, cols=12):
    """A tank for fuel on each side under the cab, with straps, and a step on it."""
    def skin(c): (paint or chrome(1., .3))(c); [(line(c, 1., c.a - t, .22, .45), c.lay(band(t - .12, t + .12, c.a, .03), SILVER * .55)) for t in (.18 * (x1 - x0), .82 * (x1 - x0))]; q = np.hypot(c.b, c.c); c.lay(step(.6, .8, np.abs(c.LN[:, 0])) * step(r * .5, r * .9, q) * .4, TAR)
    v.round([(0, 0), (.12, r * .82), (.4, r), (x1 - x0 - .4, r), (x1 - x0 - .12, r * .82), (x1 - x0, 0)], put((x0, y, z)), skin, cols, w=.1, both=True, fine=.9)
    if steps: v.box((x0 + .8, x1 - .8), (y - .5, y + .75), (z + r - .2, z + r + .1), lambda c: tread_plate(c, c.a, c.b, .5, SILVER * .8, TAR), both=True, w=0, fine=.8)
def bar(v, x, half, z, deep=.8, back=1.6, paint=None, M=None, w=.14):
    """A bumper bent round the front (or, x below 0, the stern). z: from, to."""
    s = 1 if x > 0 else -1; v.shape([[(x - s * back, half, q), (x - s * deep * .8, half, q), (x, half * .74, q), (x, -half * .74, q), (x - s * deep * .8, -half, q), (x - s * back, -half, q)] for q in z], paint, w, at=M)
def rails(v, points, r=.1, colour=SILVER, both=False, M=None): v.tube(points, r, lambda c: (c.lay(c.all, colour), np.maximum(c.bare, 1, out=c.bare)), 4, both=both, at=M, fine=.4)


# ---------------------------------------------------------------- cabs
def longnose(v, colour, trim, seed=1):
    """A tractor with a long nose: bonnet and round mudguards, a split windscreen under a visor, a tall grille of chrome, tanks at its sides, and one tall exhaust on its right. Its front axle lies at 20.5."""
    main = lacquer(colour, seed, foot=6.2); shine = chrome(1.05, .25)
    frame(v, -2.7, 24.4, 2.2, 2.9, 4.8); axles(v, (.07, 5.69), 4.2, 2.4); v.box((-2.9, 11.9), (-2.35, 2.35), (4.75, 5.05), lambda c: tread_plate(c, c.a, c.b, .62, SILVER * .7, TAR * 1.2), w=.04, fine=.8); v.round([(0, 1.9), (.35, 1.9), (.4, 0)], put((2.9, 0, 5), UP), dark(.6), 12, w=.1, fine=.5)
    def bonnet(c):
        main(c); ahead, behind, beside, up = faces(c); line(c, up, np.abs(c.b) - .32, .1, .28); line(c, 1 - behind, np.abs(c.a - 17.9) - .05, .1, .6); slats(c, beside, c.a, c.c, (18.6, 21.4, 7.9, 8.7), 7, colour * .9, share=.45); c.lay(beside * band(9.0, 9.22, c.c - .1 * (c.a - 21) * -1.2, .04), SILVER * 1.2)
    v.hull([(17.1, 5), (17.1, 9.75), (18.3, 9.75), (23.9, 8.95), (24.8, 8.35), (24.8, 3.6)], [3.7, 3.65, 3.6, 3.15, 3.0, 3.0], bonnet, w=.4)
    def wing(c): main(c); d = np.hypot(c.a - 20.47, c.c - 2.4); beside = step(.4, .7, np.abs(c.LN[:, 1])); c.lay(beside * step(3.55, 3.4, d) * .85, NIGHT); c.lay(beside * band(3.5, 3.8, d, .05) * .6, mix(colour, WHITE, .35))
    v.hull([(16.3, 3.6), (16.5, 5.2), (17.3, 6.7), (18.7, 7.4), (20.8, 7.6), (23, 7.2), (24.5, 6.2), (25, 4.8), (25, 3.3), (23.7, 3.3), (23.1, 4.5), (22, 5.3), (20.5, 5.55), (19, 5.3), (17.9, 4.5), (17.4, 3.3)], (2.9, 5.8), wing, both=True, w=.36)
    def cabin(c):
        main(c); ahead, behind, beside, up = faces(c); slope = step(.3, .5, c.LN[:, 0]); leaf_door(c, beside, 13, 17.3, 5.7, 12.35, (13.8, 8.7)); window(c, beside, c.a, c.c, (13.5, 16.75 - .0, 9.35, 12), .4, seed=2); line(c, beside * (c.c > 9.3) * (c.c < 12), c.a - 15.9, .12, .7)
        for s in (1, -1): window(c, slope, c.b, c.c, (min(s * .2, s * 3.95), max(s * .2, s * 3.95), 9.95, 12.1), .35, seed=4 + s, wide=1.3)
        window(c, behind, c.b, c.c, (-2, 2, 9.9, 11.7), .4, seed=6); c.lay(beside * band(7.35, 8.05, c.c + .05 * (c.a - 15), .05), trim); c.lay(beside * band(7.0, 7.2, c.c + .05 * (c.a - 15), .04), trim); line(c, up, np.abs(c.b) - 3.1, .12, .25)
    v.add(tapered([(12.2, 5), (12.2, 12.2), (12.8, 12.8), (16.8, 12.8), (17.3, 12.45), (18.15, 9.5), (18.15, 5)], [(5, 4.6), (9.5, 4.6), (12.3, 4.38), (12.8, 4.15)], .3), cabin)
    v.shape([[(x, s * 4.5, z) for s, x, z in ((1, 16.7, 12.35), (1, 18.3, 11.95), (-1, 18.3, 11.95), (-1, 16.7, 12.35))], [(x, s * 4.4, z) for s, x, z in ((1, 16.7, 12.6), (1, 18.25, 12.12), (-1, 18.25, 12.12), (-1, 16.7, 12.6))]], lambda c: (main(c), c.lay(c.all * .25, NIGHT)), .06)
    for y in (-3, -1.5, 0, 1.5, 3): v.box((16.35, 16.9), (y - .28, y + .28), (12.75, 13.1), flat(AMBER * 1.25), w=0, fine=.9)
    v.round([(0, .12), (1.5, .16), (1.9, .34), (1.92, .2)], put((13.9, 1.9, 13.02)), shine, 6, w=0, both=True, fine=.7)
    def face(c):
        steel(SILVER * 1.15, .15)(c); ahead, *_, up = faces(c); slats(c, ahead, c.b, c.c, (-2.1, 2.1, 4.4, 8.35), 15, SILVER * 1.3, share=.42); c.lay(ahead * step(.16, .06, np.abs(c.b)), SILVER * 1.35); c.lay(ahead * step(.14, .05, np.abs(c.c - 6.4)), SILVER * 1.2)
    v.hull([(24.5, 3.7), (24.5, 8.6), (25.05, 8.45), (25.25, 3.7)], 2.45, face, w=.16)
    bar(v, 25.6, 5.8, (1.9, 3.5), paint=lambda c: (steel(SILVER * 1.25, .2)(c), spot(c, step(.5, .7, c.LN[:, 0]), rounded(np.abs(c.b), c.c, (4.1, 4.9, 2.4, 2.9), .1), AMBER)))
    for s in (1, -1): eye(v, put((24.95, s * 4.45, 4.75)), .68, v.lit(s))
    drum_tank(v, 9.5, 16.1, 5.05, 3.45, 1.62); chimney(v, 11.1, -5.05, 5.3, 12.1, 18.5); mirror(v, 17.3, 5.5, 8.9, 11.9)
    v.round([(0, .95), (3.2, .95), (3.5, .6), (3.6, 0)], put((11.1, 4.95, 7.6), UP), lambda c: (steel(SILVER * 1.1, .3)(c), line(c, 1., c.a - 1.6, .12, .5)), 10, w=.12, fine=.8); v.box((10.8, 11.4), (4.6, 5.2), (5, 7.7), dark(), w=0, fine=.4)          # the air filter, on the side without an exhaust

def snub(v, colour, trim, seed=1, dx=0., dz=0., bumper=None, stripe=rgb(206, 58, 38)):
    """A round cab whose brow bends from the roof into the windscreen without an edge: the day gleams on it, its face runs out into white, its panes are black, and a red stripe goes from the windscreen over the roof. A grille of four bars, large lamps, a flare round the front wheel. Its front axle lies at 19.2."""
    main = lacquer(colour, seed, foot=6.5, bleach=.12); v.lean = put((dx, 0, dz)); shine = steel(SILVER * 1.25, .2); white = mix(colour, WHITE, .76); black = rgb(24, 29, 35)
    def cabin(c):
        main(c); ahead, behind, beside, up = faces(c); low = step(10.75, 10.2, c.c); look = c.LN[:, 0]; c.lay(up * .72 * np.exp(-((c.a - 19.0) / 1.6) ** 2), white); c.lay(up * .3 * np.exp(-(c.b / 3.2) ** 2), white); c.lay(low * step(.2, .8, look) * .92 * (1 - .5 * step(3.4, 5.8, np.abs(c.b))), white * 1.3); c.lay(low * step(.5, .9, look) * step(6.2, 4.6, c.c) * .5, colour * .7)
        d = np.hypot(c.a - 19.2, c.c - 2.5); c.lay(beside * step(3.35, 3.2, d), NIGHT); c.lay(beside * band(3.3, 4.3, d, .06) * (c.c > 3), trim); line(c, beside, d - 4.35, .1, .5)
        leaf_door(c, beside * step(4.2, 4.4, d) * (1 - low * step(.2, .5, look)), 16.2, 21.2, 5.2, 14.0, (17.1, 9.3)); e = np.maximum(rounded(c.a, c.c, (16.75, 24, 10.3, 13.7), .5), c.a - 22.1 + .62 * (c.c - 10.3)); window_at(c, step(.5, .65, np.abs(c.LN[:, 1])), e, (c.c - 10.3) / 3.4, c.a, black, shine=.3); line(c, beside * (c.c > 10.3) * (c.c < 13.7), c.a - 19.6, .13, .8); window(c, beside, c.a, c.c, (14.45, 15.75, 10.5, 13.5), .4, seed=3, glass=black, shine=.3)
        screen = step(.28, .4, look); window(c, screen, c.b, c.c, (-5.3, 5.3, 10.8, 13.95), 1.1, seed=5, wide=2.2, glass=black, shine=.15); c.lay(screen * step(.16, .08, np.abs(c.b)) * band(10.8, 13.95, c.c, .05), colour * .5)
        for s in (1, -1): c.lay(screen * step(.15, .06, np.abs(c.c - 11.35 - .5 * (s * c.b - 1.1))) * band(1.1, 4.0, s * c.b, .05), SILVER)
        c.lay(step(.5, .36, np.abs(c.b)) * step(14.05, 14.2, c.c) * (look > -.3), stripe); c.lay(up * step(.05, -.05, rounded(c.a, np.abs(c.b), (15.2, 16.8, 1.6, 3.9), .2)), NIGHT)
        front = step(.75, .9, look); e = rounded(c.b, c.c, (-2.75, 2.75, 5.7, 9.3), .5); c.lay(front * step(.14, .02, e), SILVER * 1.25); slats(c, front, c.c, c.b, (5.95, 9.05, -2.5, 2.5), 5, SILVER * 1.35, share=.5, r=.3); window(c, behind, c.b, c.c, (-2.6, 2.6, 11.4, 13.7), .5, seed=8, glass=black, shine=.3)
    rows = []          # slices from behind to ahead: where, half as wide, its foot, its roof
    for x, w, z0, z1 in ((13.5, 5.55, 5.2, 15.75), (13.75, 5.8, 5.1, 16.05), (15.2, 5.9, 5.0, 16.15), (16.6, 5.9, 4.95, 16.05), (17.4, 5.9, 5.5, 15.85), (18.5, 5.9, 5.85, 15.45), (19.8, 5.9, 5.85, 14.7), (20.9, 5.9, 5.5, 13.8), (21.8, 5.9, 4.9, 12.75), (22.6, 5.88, 4.2, 11.5), (23.15, 5.85, 4.15, 10.4), (23.5, 5.6, 4.25, 9.95), (23.62, 5.15, 4.45, 9.6)):
        high = lambda y: z1 - .35 * (y / (w - 2)) ** 2; half = [(w, z0), (w, (z0 + z1) / 2 - .6)] + [(w - 2 + 2 * np.cos(t), high(w - 2) - 1.8 + 1.8 * np.sin(t)) for t in np.radians((0, 32, 62, 90))] + [(w * .33, high(w * .33)), (0, z1)]; half = [(y * (1 - .012 * max(z - 9.5, 0)), z) for y, z in half]; rows.append([(x, y, z) for y, z in half] + [(x, -y, z) for y, z in half[-2::-1]])
    v.add(soft(rows) + [face(np.array(rows[0]), V(-1, 0, 0)), face(np.array(rows[-1])[::-1], V(1, 0, 0))], cabin); v.box((13.9, 23), (-5, 5), (4.9, 7), dark(.5), w=0, fine=.2)
    for s in (1, -1): eye(v, put((23.7, s * 4.2, 7.6)), .95, v.lit(s)); v.box((23.4, 23.75), (s * 4.2 - .5, s * 4.2 + .5), (9.0, 9.4), flat(AMBER * 1.15), w=.08)
    for y in (-3.5, -1.75, 1.75, 3.5): v.box((19.5, 20.1), (y - .28, y + .28), (14.0, 15.05), flat(AMBER * 1.2), w=0, fine=.9)
    mirror(v, 21.3, 5.65, 10.4, 13.6, .6)
    if bumper: bumper(v, shine)
    else: bar(v, 23.9, 5.9, (3.7, 5.4), .5, 1.2, lambda c: (shine(c), line(c, 1., c.c - 4.55, .1, .5)))
    v.lean = v.sag()
def window_at(c, on, d, up, u, glass=PANE, seed=3, shine=1.): c.lay(on * step(.16, .06, d), NIGHT); inside = on * step(.02, -.07, d); c.lay(inside, mix(glass * .5, glass * 1.3, step(.05, 1.05, up)), .9 - .7 * shine); c.lay(inside * .34 * shine * band(.12, .4, (u + up * 2 + seed * 1.7) / 3.4 % 1, .04) * step(.1, .5, up), SKY); c.lies -= on * step(.2, 0, d); c.bare = np.maximum(c.bare, on * step(.1, 0, d))          # as `window`, for a pane of any outline, d outside of it

def silver_roll(v, colour, team, ribs=9):
    """Behind the cab lies a thick roll of ribbed tin, as broad as the cab and higher than it, the brightest thing on the lorry, on two posts of pierced sheet. The army's colour is a kite on the roof and a strip along the back of the roll."""
    over = [(13.5, 14.6), (13.95, 16.2), (13.8, 17.8), (13.0, 18.85), (12.0, 19.15), (11.15, 18.75), (10.8, 17.5), (11.1, 15.4), (12.1, 12.9)]; mid = V(12.4, 16.2); net = []
    for i in range(2 * ribs + 1): y = (i / ribs - 1) * 6.0; k = 1 if i % 2 else .9; net.append([(mid[0] + (x - mid[0]) * k, y, mid[1] + (z - mid[1]) * k) for x, z in over])
    def tin(c): steel(SILVER * .95, .25)(c); t = np.abs((c.b / 6.0 + 1) * ribs / 2 % 1 - .5) * 2; c.lay(step(.5, .85, t), TAR * 1.15); c.lay(.45 * step(.35, .1, t), WHITE); c.lay(.5 * step(15.2, 13.6, c.c), TAR); c.bare = c.all; c.lies -= .5
    def lid(c): steel(SILVER * 1.1, .2)(c); line(c, 1., np.hypot(c.a - 12.4, c.c - 16.6) - 1.7, .14, .5); c.bare = c.all
    v.add(soft(net), tin); [v.add([face(np.array([(x, s * 6.0, z) for x, _, z in net[0]]), V(0, s, 0))], lid) for s in (1, -1)]
    v.on('HOUSECOLOR02'); v.stack([(14.0, 1.9), (14.0, -1.9), (15.5, -1.45), (17.7, 0), (15.5, 1.45)], [(15.4, 0), (16.5, 0)], team, .1, at=put((14, 0, 16.4), turned(('y', 7))) @ put((-14, 0, -16.4))); v.shape([[(10.55, y, 17.1), (10.9, y, 18.5), (11.2, y, 18.5), (10.9, y, 17.1)] for y in (-5.0, 5.0)], team, .06); v.on('CAB')
    def pierced(c): steel(SILVER * 1.15, .15)(c); way = np.arctan2(c.c, c.b) / (2 * np.pi); c.lay(step(1.1, .8, np.maximum(np.abs(way * 10 % 1 - .5) / .28, np.abs(c.a / .95 % 1 - .5) / .33)), NIGHT)
    v.round([(0, 1.05), (7.4, 1.05)], [put((12.2, y, 6), UP) for y in (-3.9, 3.9)], pierced, 10, fine=.9)
    v.hull([(11, 5.4), (11, 10), (13.9, 11), (13.9, 5.4)], 3, dark(1.1), w=.2, fine=.5); drum_tank(v, 8.6, 15.2, 4.5, 3.2, 1.7, steel(SILVER * .9, .5), False); frame(v, -1.7, 23, 2.2, 3.1, 5.3); axles(v, (-1.21, 4.58), 4.2, 2.5); v.box((-1.8, 11.5), (-3, 3), (5.2, 5.5), lambda c: (lacquer(colour, 6, dirt=.7)(c), line(c, 1., np.abs(c.b) - 2.4, .1)), w=.06, fine=.6)


# ---------------------------------------------------------------- beds and trailers
def bogie(v, xs, x0, half=5.6, rear=-49.):
    """What lies under a trailer: two rails, the block that carries its wheels, the legs on which it stands alone, flaps of rubber, and at its end a bar with lamps."""
    frame(v, xs[0] - 3, xs[1] + 4.5, 2.6, 3.6, 5.7); axles(v, xs, 4.2, 2.4); v.box((xs[1] + 4.5, x0), (-1.9, 1.9), (4.9, 5.7), dark(.8), w=0, fine=.25)
    v.box((-8.3, -7.5), (3.2, 4), (.9, 5.6), steel(SILVER * .7, .5), both=True, w=.05, fine=.5); v.box((-8.7, -7.1), (2.9, 4.3), (.5, .95), dark(1.1), both=True, w=0, fine=.4); v.box((xs[0] - 3.3, xs[0] - 3.1), (3.3, 5.7), (1.1, 5.5), dark(1.1), both=True, w=0, fine=.5)
    def stern(c):
        steel(SILVER, .4)(c); behind = step(.5, .8, -c.LN[:, 0]); t = np.abs(c.b) / 1.1 % 2; c.lay(behind * step(1, 1.05, t) * (np.abs(c.b) > 1.2), RED * 1.15); c.lay(behind * step(1.05, 1, t) * (np.abs(c.b) > 1.2), WHITE)
    v.box((rear, rear + .5), (-half, half), (2.7, 3.5), stern, w=.08); v.box((rear + .1, rear + .5), (2.6, 3.2), (3.5, 6), dark(1.1), both=True, w=0, fine=.5)
def lamps_behind(c, behind, y, z):
    """Three lamps at each side, red, red and amber."""
    for i, tone in ((0, RED * 1.3), (1, RED * 1.3), (2, AMBER)): dot(c, behind, np.abs(c.b), c.c, (y - 1.05 * i, z), .36, tone)

def van_trailer(v, colour, belt, sun):
    """A long box of ribbed sheet: bright roof with a joint at each rib, along its foot a belt of colour, on each side a picture that takes half of it: a loaf before a low sun. Behind two doors with their bars."""
    X0, X1, H, Z0, Z1 = -49.05, 5.1, 6.35, 5.7, 18.1; main = lacquer(colour, 31, .3, .45, 8.5, .35, .35); pitch = (X1 - X0) / 12
    def side(c, beside):
        line(c, beside, (((c.a - X0) / pitch + .5) % 1 - .5) * pitch, .09, .3); c.lay(beside * step(8.05, 7.95, c.c), belt); c.lay(beside * band(8.15, 8.55, c.c, .04), sun)
        # a ribbon that swings up behind, the sun, and the loaf with four cuts and its steam
        t = np.clip((c.a + 44) / 40, 0, 1); way = 9.2 + 6.6 * (1 - t) ** 2.2; c.lay(beside * step(0, .05, t) * band(way, way + 1.7 * (1 - .75 * t), c.c, .05) * (c.a < -5), belt); c.lay(beside * step(0, .05, t) * band(way - .75 * (1 - .5 * t), way - .18, c.c, .05) * (c.a < -5), sun)
        u, w = c.a + 24.5, c.c - 12.6; disc = np.hypot(u, w); c.lay(beside * step(4.95, 4.82, disc), colour * 1.05); c.lay(beside * step(4.7, 4.55, disc), sun); c.lay(beside * step(4.7, 4.55, disc) * step(-1.2, 3.5, w) * .5, rgb(255, 214, 96))
        loaf = np.hypot(u / 1.25, (w + 1.5) * np.where(w < -1.5, 1.6, 1.0)) - 2.75; c.lay(beside * step(.3, .16, loaf), rgb(112, 60, 24)); c.lay(beside * step(.04, -.1, loaf), mix(rgb(178, 104, 44), rgb(232, 168, 84), step(-2.6, .9, w)))
        for k in (-2.1, -.7, .7, 2.1): q = np.abs((u - k) - .45 * (w + .4)); c.lay(beside * step(-.3, -.5, loaf) * step(.24, .12, q) * (w > -1.9), rgb(255, 226, 160))
        for k in (-1.5, 0, 1.5): c.lay(beside * step(4.5, 4.3, disc) * band(1.75, 3.5, w, .2) * step(.17, .06, np.abs(u - k - .3 * np.sin(w * 2.6))) * .9, WHITE)
        for x in (-46, -33, -11, 2): dot(c, beside, c.a, c.c, (x, 6.5), .24, AMBER)
    def box_(c):
        main(c); ahead, behind, beside, up = faces(c); rib = (((c.a - X0) / pitch + .5) % 1 - .5) * pitch; line(c, up, rib, .15, .2); c.col = c.col * (1 + .05 * up * np.exp(-((rib - .25) / .14) ** 2))[:, None]; c.lay(up * .3 * step(.52, .68, cloud(c.L * V(.5, 1, 1), .35, 37, 3)), DUST * 1.1); c.lay(up * step(.5, .35, H - np.abs(c.b)) * .6, colour * .72); side(c, beside)
        line(c, behind, c.b, .1, .7); line(c, behind, rounded(c.b, c.c, (-5.9, 5.9, 6.3, 17.6), .2), .1, .5); c.lay(behind * step(8.05, 7.95, c.c), belt)
        for y in (1.3, 3.9): c.lay(behind * step(.17, .09, np.abs(np.abs(c.b) - y)) * (c.c > 6.4) * (c.c < 17.4), SILVER * 1.3); c.lay(behind * step(.05, -.05, rounded(np.abs(c.b), c.c, (y - .5, y + .9, 9.6, 10), .1)), TAR)
        for z in (7.4, 10.5, 13.6, 16.7): c.lay(behind * step(.05, -.05, rounded(np.abs(c.b), c.c, (5, 6, z - .22, z + .22), .05)), SILVER * .55)
        lamps_behind(c, behind, 5.5, 6.05)
    v.hull([(X0, Z0), (X0, Z1), (X1, Z1), (X1, Z0)], H, box_, w=.22)
    def cooler(c): steel(SILVER * .8, .4)(c); ahead, *_ = faces(c); slats(c, ahead, c.c, c.b, (11.9, 14.3, -2.7, 2.7), 6, SILVER * .5); line(c, ahead, c.c - 11.3, .1, .5); c.lay(ahead * step(11.1, 11, c.c), belt)
    v.hull([(5, 9.8), (5, 16.9), (6, 16.7), (6.7, 15.9), (6.7, 10.2), (6.3, 9.8)], 3.6, cooler, w=.2); bogie(v, (-41.95, -36.32), 4)

def tank_trailer(v, metal, side_, seed=1):
    """A long round tank with domed ends: along its top a walk of grating between two rails, with three manholes; a belt along each side with what warns of it; hoops; behind a ladder; below the valves and a tray with the hose."""
    X0, X1, ZC, RY, RZ, N = -49.4, 4.9, 10.25, 6.55, 5.55, 24; a = np.radians(np.linspace(-90, 270, N + 1)); ends = [(0, 0), (.1, .45), (.4, .78), (.9, .95), (1.5, 1.)]
    rows = [(X0 + q, k) for q, k in ends] + [(X1 - q, k) for q, k in ends[::-1]]; way = np.array([(-1, .02), (-1, .2), (-.85, .5), (-.55, .85), (-.1, 1), (.1, 1), (.55, .85), (.85, .5), (1, .2), (1, .02)])
    at = np.array([[(x, RY * k * np.cos(t), ZC + RZ * k * np.sin(t)) for t in a] for x, k in rows]); no = unit(np.array([[(n * 1., m * np.cos(t) / RY * RZ, m * np.sin(t)) for t in a] for n, m in way])); shell = grid(at, no); shell.normal = no.reshape(-1, 3); turn = lambda c: np.arctan2((c.c - ZC) / RZ, np.abs(c.b) / RY)
    def skin(c):
        metal(c); t = turn(c); wall = step(.9, .6, np.abs(c.LN[:, 0])); c.edge = np.full(len(c.P), 9.)
        for x in np.linspace(X0 + 1.7, X1 - 1.7, 7): line(c, wall, c.a - x, .17, .26); c.col = c.col * (1 + .07 * wall * np.exp(-((c.a - x - .32) / .14) ** 2))[:, None]
        c.lay(wall * .3 * step(.5, .68, cloud(c.L * V(1, 1, .12), .8, 43 + seed, 3)) * step(1.2, .6, t), DUST * .8); side_(c, wall, t); behind = step(.5, .7, -c.LN[:, 0]); c.lay(behind * .25, TAR); burning(c, behind, c.b, c.c, (-2.6, 10.8), 1.9)
    v.add([shell], skin)
    def walk(c):
        up = step(.6, .8, c.LN[:, 2]); c.lay(c.all, TAR * 1.2); c.lay(up * .6 * step(.62, .2, np.abs(c.a / .9 % 1 - .5) * 1.3), SILVER * .72); c.lay(up * .7 * step(.14, .05, np.abs(np.abs(c.b) - 1.35)), rgb(212, 170, 40)); c.bare = c.all; c.lies += .1
    v.box((X0 + 3, X1 - 2.6), (-1.75, 1.75), (15.45, 15.85), walk, w=0, fine=1.1)
    def cap(c): q = np.hypot(c.b, c.c); steel(SILVER * 1.15, .25)(c); line(c, c.all, q - 1.02, .13, .6); c.lay(step(.34, .26, np.abs(q - 1.2) * 3 + .25 * np.abs(np.sin(np.arctan2(c.b, c.c) * 4))) * .7, TAR); c.lay(step(.1, .02, np.maximum(np.abs(c.b) - .8, np.abs(c.c) - .16)), TAR)
    v.round([(0, 1.5), (.35, 1.5), (.42, 1.1), (.62, .95), (.64, 0)], [put((x, 0, 15.8), UP) for x in (-35.5, -23.3, -11)], cap, 8, w=0, fine=1.1)
    for s in (1, -1):
        rails(v, [(X0 + 3.2, s * 2.05, 15.3), (X0 + 3.6, s * 2.1, 16.25), (X1 - 3.4, s * 2.1, 16.25), (X1 - 3, s * 2.05, 15.3)], .13, SILVER * 1.1)
    for s in (1, -1): v.box((X0 - .28, X0 + .0), (s * .75 + 2.6 - .13, s * .75 + 2.6 + .13), (4.5, 15.2), steel(SILVER * 1.1), w=0, fine=.5)
    v.box((X0 - .22, X0 - .05), (1.9, 3.3), (-.1, .1), steel(SILVER * 1.1), at=[put((0, 0, z)) for z in np.arange(5.6, 15, 1.9)], w=0, fine=.4)
    def skirt(c): lacquer(TAR * 2.2, 8, dirt=.6, foot=6)(c); beside = step(.5, .8, np.abs(c.LN[:, 1])); line(c, beside, np.abs(c.a % 9 - 4.5) - 4.4, .12, .5); [dot(c, beside, c.a, c.c, (x, 5.6), .24, AMBER) for x in (-46, -33, -22, -3)]
    v.hull([(X0 + .6, 4.7), (X0 + .6, 6.3), (X1 - 1, 6.3), (X1 - 1, 4.7)], 4.6, skirt, w=.12, fine=.7)
    def tray(c): steel(SILVER * 1.05, .4)(c); beside = step(.5, .8, np.abs(c.LN[:, 1])); c.lay(beside * step(.05, -.05, rounded(c.a, c.c, (-20.6, -12.4, 3.7, 5.4), .2)), TAR * .6); [(dot(c, beside, c.a, c.c, (x, 4.55), .62, RED * .9), dot(c, beside, c.a, c.c, (x, 4.55), .3, SILVER * 1.1)) for x in (-19.2, -16.5, -13.8)]
    v.box((-21.2, -11.8), (4, 5.9), (3.2, 5.9), tray, both=True, w=.1); v.round([(0, .5), (9.5, .5), (9.55, 0)], put((-31.5, 5.1, 4.9)), dark(1.3), 6, w=0, both=True, fine=.5)
    def stern(c): steel(SILVER, .35)(c); behind = step(.5, .8, -c.LN[:, 0]); lamps_behind(c, behind, 5.1, 5.4)
    v.box((X0 - .1, X0 + .4), (-5.8, 5.8), (4.9, 5.9), stern, w=.06); bogie(v, (-42.25, -36.57), 4, rear=-49.5)

def flatbed(v, boards=rgb(70, 65, 59), head=rgb(146, 112, 68)):
    """A long low bed of dark boards in a frame of steel, with its front raised over the coupling and a tall wall of planks there. The army's colour runs along its edge and over its end."""
    def deck(c):
        up = step(.5, .8, c.LN[:, 2]); planks(c, c.b + 6.2, 1.55, boards, 7); c.lay(.35 * up * step(.5, .66, cloud(c.L * V(.35, 1, 1), .4, 17, 3)), DUST * 1.05); c.lay((1 - up), TAR * 1.25); line(c, up, (c.a / 6.05 % 1 - .5) * 6.05, .1, .35); rim = 6.2 - np.abs(c.b); c.lay(up * step(.5, .42, rim), TAR * 1.5); c.lay(up * step(.2, .1, np.hypot(rim - .25, (c.a / 3.02 % 1 - .5) * 3.02)), NIGHT)
    v.box((-48.1, 2.4), (-6.2, 6.2), (6.05, 6.95), deck, w=.08); frame(v, -47.6, -6.5, 2.4, 4.3, 6.1); v.box((-6.6, 7.4), (-2.2, 2.2), (5.5, 6.2), dark(.9), w=.05, fine=.3)
    def hump(c): planks(c, c.b + 6.2, 1.55, boards * 1.12, 9); c.lay(step(.5, .8, np.abs(c.LN[:, 0])) * .6, TAR * 1.4); line(c, c.all, np.abs(c.b) - 4.4, .12, .5)
    v.hull([(-5.8, 6.9), (-3.6, 9.1), (4.3, 9.1), (4.3, 6.9)], 4.6, hump, w=.1)
    def wall(c): planks(c, c.b + 6.2, 1.77, head, 12); c.lay(.5 * step(.5, .7, cloud(c.L * V(1, 1, .2), .6, 19, 3)), head * .55); c.col = c.col * (1 + .25 * step(.7, .9, np.abs(c.LN[:, 0])))[:, None]; c.lay(step(.3, .2, np.minimum(np.abs(c.c - 9), np.abs(c.c - 16.6)) - .12), TAR * 1.5); c.bare = c.all * .6
    v.shape([[(x0, y, z) for x0, z in ((3.3, 6.9), (3.5, 18.2), (4, 18.2), (4.4, 6.9))] for y in (-6.1, 6.1)], wall, .08); axles(v, (-39.83, -34.04), 4.2, 2.5); v.box((-43, -31), (-3.2, 3.2), (3.3, 5), dark(.7), w=0, fine=.25)
    v.box((-30.3, -30.1), (3.4, 5.9), (1.2, 6.1), dark(1.1), both=True, w=0, fine=.4); v.box((-8.9, -8.1), (3.6, 4.4), (.9, 6.1), steel(SILVER * .6, .5), both=True, w=0, fine=.4); v.box((-26, -14), (4.4, 5.9), (3.7, 6.1), lambda c: (lacquer(TAR * 2, 5, dirt=.6)(c), line(c, 1., (c.a / 4 % 1 - .5) * 4, .1, .5)), both=True, w=.1, fine=.6)
def edges(v, team):
    """The army's colour on the bed: the beam across its end, and round both corners."""
    def stern(c): team(c); behind = step(.5, .8, -c.LN[:, 0]); k = behind * step(.05, -.05, rounded(np.abs(c.b), c.c, (4.2, 5.6, 6.15, 6.7), .1)); c.lay(k, RED * 1.2); c.team = c.team * (1 - k); c.bare = c.all * .8
    v.on('HOUSECOLOR03'); v.box((-48.35, -47.6), (-5.95, 5.85), (5.95, 7.0), stern, w=.05); v.box((-47.6, -46.2), (5.62, 6.24), (6.3, 7.02), lambda c: (team(c), np.maximum(c.bare, 1, out=c.bare)), both=True, w=0, fine=.9)

def crate(v, at, half, tone, seed, turn=0.):
    """One crate on a bed, its foot at `at`: boards in a frame of laths."""
    a, b, h = half; skin = timber((a, b, h), tone, mix(tone, rgb(214, 186, 130), .6), .85, 1.25, 1 + seed % 2, seed)
    def paint(c): skin(c); c.lay(.3 * step(.52, .7, cloud(c.L, .35, seed + 51, 3)), tone * .6); d = np.abs(np.abs(c.a) - a * .52); c.lay(step(.24, .17, d), TAR * 1.15); c.bare = c.all * .5
    v.add(block(2 * a, 2 * b, 2 * h, .14), paint, put(at, about('z', turn)), fine=.95)
def crates(v, rows, sheeted=False):
    """The load of a convoy: crates of unlike wood in two layers, each pulled down by two dark straps. rows: the middle of each row across the bed and half its width. sheeted: one half of it lies under a sheet of canvas."""
    tones = [rgb(168, 130, 78), rgb(150, 114, 70), rgb(184, 150, 96), rgb(138, 108, 72)]
    for j, (y, b) in enumerate(rows):
        for i, x in enumerate((-9.5, -16.6, -23.7, -30.8)):
            for k, (z, h) in enumerate(((6.95, 2.55), (12.1, 2.55 if (i + 2 * j) % 3 else 2.05))):
                low = .25 if sheeted and k and i > 1 else 0
                crate(v, (x + .12 * np.sin(i * 7 + k * 3 + j), y, z), (3.42, b - .07, h - low), tones[(i * 3 + k + j * 2) % 4], i + 4 * k + 8 * j + 1, (chance(i, k, j) - .5) * 2.6 * k)
    if sheeted:
        y0, y1 = min(y - b for y, b in rows) - .14, max(y + b for y, b in rows) + .14; xs = np.linspace(-34.45, -19.9, 9); hem = lambda t: 8.5 + .7 * np.sin(t * .9) + .4 * np.sin(t * 2.3 + 1)          # its lower edge, no two places equally high; its folds are painted, since real ones threw shade on each other and were a chessboard
        def canvas(c):
            kit.cloth(c, rgb(118, 124, 92)); up = step(.35, .8, c.LN[:, 2]); c.lay(.35 * step(.48, .66, cloud(c.L * V(1, 1, .5), .3, 61, 3)), rgb(158, 150, 112)); c.lay((1 - up) * .45 * step(.48, .66, cloud(c.L * V(1, 1, .12), .8, 64, 3)), rgb(78, 82, 58)); c.lay(.5 * step(9.0, 7.9, c.c), rgb(74, 74, 54)); t = np.where(np.abs(c.LN[:, 0]) > .6, c.b, c.a) + .5 * np.sin(c.c * .5); c.lay((1 - up) * .55 * step(.5, 1., np.sin(t * 2.1) * (.5 + .5 * np.sin(t * .7 + 1)) + .25) * step(17, 10, c.c), rgb(84, 90, 64))
            k = np.where(np.abs(c.LN[:, 0]) > .6, np.min([np.abs(c.b - y) for y in (-5.2, -.2, 5.0)], 0), np.min([np.abs(c.a - x) for x in (-33.4, -28.6, -24.2, -20.8)], 0)); c.lay(step(.16, .08, k), rgb(196, 178, 132)); c.lay(.5 * step(.45, .1, k), TAR)
        profile = ((y0, 16.5), (y0 + .25, 17.0), (y0 + 1.1, 17.35), (y0 / 2, 17.5), (0, 17.2), (y1 / 2, 17.5), (y1 - 1.1, 17.35), (y1 - .25, 17.0), (y1, 16.5)); roof = [[(x, y, z - (.2 * (i % 2) + .12 * chance(i, j) + .1 * (i == 0)) * (abs(y) < 7)) for j, (y, z) in enumerate(profile)] for i, x in enumerate(xs)]; v.add([skin_of(roof, (0, 0, 1))], canvas, fine=.9)
        # it hangs down on both sides and over the tail as far as the lower crates, close to them, with a fold here and there
        for s, y in ((-1, y0), (1, y1)): v.add([skin_of([[(x, y + s * .05 * (i % 2) * (z < 16), z) for z in (16.5, 12.5, hem(x + 9 * s))] for i, x in enumerate(xs)], (0, s, 0), .65)], canvas, fine=.9)
        v.add([skin_of([[(xs[0] - .05 * (j % 2) * (z < 16), y, z) for z in (q, 12.5, hem(y + 3) + .4)] for j, (_, y, q) in enumerate(roof[0])], (-1, 0, 0), .65)], canvas, fine=.9)

def tipper(v, colour, rim):
    """The tub of a lorry for earth, deep ahead and shallow behind, with ribs along its sides and a shield over the cab. In it stands a warhead in a cradle."""
    main = lacquer(colour, 41, .45, .5, 8, .2, .4, .35); M = np.eye(4); foot = lambda x: 15.3 - 7.2 * np.clip((x + 17.9) / 27.9, 0, 1)
    def tub(c):
        main(c); ahead, behind, beside, up = faces(c); t = (c.a + 17) / 5.5 % 1; low = c.c - foot(c.a); inner = beside * step(.55, .7, np.minimum(t, 1 - t) * 5.5) * band(.9, 20, low, .1) * (c.c < 17.3) * (c.a < 10.2); c.lay(inner * .5, colour * .5); line(c, beside, np.abs(np.minimum(t, 1 - t) * 5.5 - .62), .12, .45); line(c, beside, c.c - 17.4, .1, .5); c.lay(beside * band(17.5, 18.1, c.c, .05) * .5, mix(colour, WHITE, .4))
    for s in (1, -1): v.hull([(-18, 18.6), (-17.8, 15.3), (10, 8.1), (12.1, 18.6)], (6.35, 6.95) if s > 0 else (-6.95, -6.35), tub, w=.12)
    def inside(c): c.lay(c.all, rgb(62, 50, 38) * (.7 + .6 * cloud(c.L, .4, 6, 2))[:, None]); c.lay(.5 * step(.5, .68, cloud(c.L * V(.5, 1, 1), .5, 9, 3)), rgb(112, 78, 48)); c.bare = c.all
    v.shape([[(-17.9, y, 15.2), (-17.9, y, 15.9), (9.4, y, 9.2), (9.9, y, 8.1)] for y in (-6.4, 6.4)], inside, .05); v.shape([[(10, y, 8.1), (9.3, y, 9), (11.2, y, 18.5), (12.1, y, 18.5)] for y in (-6.4, 6.4)], lambda c: (tub(c), inside(c) if False else c.lay(step(.3, .6, -c.LN[:, 0]), rgb(70, 58, 44))), .08)
    for s in (1, -1): v.shape([[(-17.8, y, 15.5), (-17.8, y, 18.3), (11, y, 18.3), (9.4, y, 9)] for y in ((6.3, 6.36) if s > 0 else (-6.36, -6.3))], inside, .02, fine=.7)
    v.hull([(-18.15, 15.1), (-18.15, 18.5), (-17.5, 18.5), (-17.5, 15.3)], 6.9, tub, w=.1)
    def edge(c): c.lay(c.all, mix(colour, WHITE, .3)); c.lay(.5 * step(.5, .66, cloud(c.L, .6, 47, 2)), colour * .8); c.bare = c.all * .7
    for s in (1, -1): v.box((-18.15, 12.4), (s * 6.7 - .5, s * 6.7 + .5), (18.35, 18.85), edge, w=.1)
    v.box((-18.15, -17.3), (-7.1, 7.1), (18.35, 18.85), edge, w=.1); v.shape([[(11.2, y, 18.3), (11.2, y, 18.85), (14.7, y, 19.1), (14.7, y, 18.7)] for y in (-7.1, 7.1)], edge, .1); v.box((11.6, 12.4), (-2.2, 2.2), (6.2, 17.5), dark(1.1), w=.05, fine=.3)
    v.hull([(-17, 3.9), (-17, 5.6), (-6, 5.9), (10.5, 6), (10.5, 4)], 2.9, lambda c: (lacquer(rim, 5, dirt=.6)(c), c.lay(c.all * .2, TAR)), w=.1, fine=.6); v.hull([(-14.6, 4.9), (-13.6, 6.4), (1.0, 6.4), (2.2, 5.0), (.4, 5.9), (-13.1, 5.9)], 6.25, lacquer(rim * 1.15, 6, dirt=.5), w=.12, fine=.8); 
    def cradle(c): dark(1.25)(c); ahead, behind, beside, up = faces(c); line(c, beside, (c.a / 3.1 % 1 - .5) * 3.1, .13, .6); line(c, behind, np.abs(c.b) - 1.3, .13, .6); c.lay((beside + behind) * band(6.3, 6.8, c.c, .05), TAR * 1.9); c.lay(behind * step(.1, 0, rounded(c.b, c.c, (-.55, .55, 6.9, 12.4), .3)), SILVER * .55)
    v.hull([(-15.9, 5.9), (-15.9, foot(-15.9) + .1), (8, foot(8) + .1), (8, 5.9)], 3.9, cradle, w=.15, fine=.7)          # what carries the tub: closed, and dark
    def tail(c): steel(rgb(112, 106, 98), .4)(c); behind = step(.5, .8, -c.LN[:, 0]); c.lay(behind * step(.1, 0, rounded(np.abs(c.b), c.c, (3.5, 5.5, 3.95, 4.85), .2)), NIGHT); c.lay(behind * step(.05, -.05, rounded(np.abs(c.b), c.c, (3.65, 5.35, 4.08, 4.72), .15)), RED * 1.35); spot(c, behind, rounded(np.abs(c.b), c.c, (2.5, 3.2, 4.1, 4.7), .1), AMBER); spot(c, behind, rounded(c.b, c.c, (-1.2, 1.2, 4.0, 4.8), .1), WHITE, .8); line(c, behind, np.abs(c.b) - 1.9, .1, .5)
    v.box((-17.3, -16.6), (-6.0, 6.0), (3.7, 5.1), tail, w=.1); v.box((-16.7, -14), (1.9, 2.5), (4, 4.9), dark(1.1), both=True, w=0, fine=.4); v.round([(0, .95), (4.2, .95), (4.25, .6), (7, .6)], along((-3, 0, 5.8), (2.5, 0, 10.6)), steel(SILVER * .8, .4), 10, w=0, fine=.5)
def warhead(v, x, z):
    """A warhead on end, which fills the tub from wall to wall and stands well above its rim: a drum with a yellow belt and the sign of radiation, and on it a blunt cone of pale steel, held by a ring and four struts."""
    top = 10.8; r_at = lambda a: np.interp(a, [0, 3, 8.6], [5.9, 5.75, 3.3])
    def skin(c):
        way = np.arctan2(c.c, c.b); r = r_at(c.a); steel(rgb(178, 186, 166), .3, 9)(c); c.lay(band(2.7, 6.3, c.a, .05), rgb(244, 190, 24)); t = way * 4 / (2 * np.pi) + .5          # four signs all round, on the yellow belt, between the struts
        u, w = ((t % 1) - .5) * 2 * np.pi / 4 * r, (c.a - 4.55) * 1.08; q, a = np.hypot(u, w), np.arctan2(w, u); blade = np.abs(((a + np.pi / 6) / (2 * np.pi / 3)) % 1 - .5) * 2; c.lay(step(1.5, 1.4, q) * step(.4, .46, q) * step(.5, .44, blade), NIGHT); c.lay(step(.3, .23, q), NIGHT)
        for h in (2.3, 8.35): line(c, 1., c.a - h, .1, .55)
        c.lay(band(6.7, 7.3, c.a, .05), RED); c.lay(step(9.15, 9.25, c.a), rgb(60, 62, 60)); c.lay(step(.14, .07, np.hypot(c.a - 7.85, (way * 10 / (2 * np.pi) % 1 - .5) * 2 * np.pi / 10 * r)), NIGHT); c.bare = c.all * .6
    v.round([(0, 0), (0, 5.9), (2.6, 5.9), (3.2, 5.68), (8.6, 3.3), (9.5, 2.7), (10.2, 1.85), (10.65, .95), (top, 0)], put((x, 0, z), UP), skin, 18, w=.12, fine=1.15)
    def ring(c): steel(rgb(96, 104, 92), .35)(c); zebra(c, c.all * (c.a > .0), np.arctan2(c.c, c.b) * 5.6 + c.a, wide=1.45)
    v.round([(0, 5.8), (0, 6.27), (1.0, 6.27), (1.0, 5.7)], put((x, 0, z + 1.5), UP), ring, 18, w=.08)
    for a_ in (45, 135, 225, 315): k, s = np.cos(np.radians(a_)), np.sin(np.radians(a_)); v.add(solid([[(-.3, -.35, 0), (-.3, .35, 0), (.5, .35, 0), (.5, -.35, 0)], [(-.3, -.35, 5.9), (-.3, .35, 5.9), (.0, .35, 5.9), (.0, -.35, 5.9)]], .08), lacquer(rgb(112, 118, 100), 4, dirt=0), put((x + 6.2 * k, 6.2 * s, z - 1.2), turned(('y', -10), ('z', a_))), fine=.8)

def weathered_planks(c, u, wide, seed=1):
    """Boards that have stood in the rain for thirty years: beside a pale grey one a dark one, a violet one, one still brown, each split along its grain."""
    n = np.floor(u / wide); t = u / wide - n; tones = np.array([rgb(*q) for q in ((126, 108, 104), (72, 58, 58), (160, 144, 134), (100, 80, 84), (116, 84, 68), (60, 50, 52), (142, 118, 114))]); k = (n * 3 + np.floor(chance(n, seed) * 2.99)).astype(int) % len(tones); c.lay(c.all, tones[k] * 1.42)
    w = np.where(np.abs(c.LN[:, 2]) > .6, c.a, c.c); grain = cloud(np.c_[u * 2.2, w * .16 + n * 7, u * 0 + seed], 1, seed, 3); c.col = c.col * (.66 + .68 * step(.25, .75, grain))[:, None]; c.lay(.55 * step(.64, .7, grain), rgb(50, 40, 40)); c.lay(.4 * step(.34, .26, grain), rgb(186, 172, 160)); c.col = c.col * (1 - .62 * np.exp(-(np.minimum(t, 1 - t) * wide / .12) ** 2))[:, None]
def planked_bed(v, x0, x1, half, floor, top, wood, sheet, behind=None):
    """An open bed: a floor of sheet iron in a beam of wood, and along both sides a wall of old boards with a slanting lath nailed over them. behind: what closes it at the end, or nothing."""
    def floor_(c): up = step(.5, .8, c.LN[:, 2]); grooves(c, c.b, 1.3, sheet, .3, .22); c.lay(up * .5 * step(.48, .66, cloud(c.L * V(.6, 1, 1), .32, 23, 3)), mix(RUST, sheet, .35)); line(c, up, c.a - (x0 + x1) / 2, .1, .5); c.lay((1 - up), wood * 1.1); line(c, 1 - up, c.c - floor + .55, .1, .5)
    v.box((x0, x1), (-half, half), (floor - 1.15, floor), floor_, w=.08)
    def boards(c):
        weathered_planks(c, c.a + 40, 1.28, 21); beside = step(.5, .8, np.abs(c.LN[:, 1]))
        k = (c.a - x0 - 3.4) / (x1 - x0 - 6.5); d = np.abs(c.c - floor - .9 - (top - floor - 1.8) * k) * .9; on = beside * (k > -.1) * (k < 1.1); c.lay(on * step(.62, .55, d), rgb(112, 98, 96) * (.8 + .5 * cloud(c.L * V(.4, 1, 1), 1.1, 29, 2))[:, None]); line(c, on, d - .62, .12, .7)
        e = np.abs(c.c - floor - .55); c.lay(beside * step(.42, .36, e), rgb(118, 100, 94)); line(c, beside, e - .42, .08, .5)
        c.lay(step(.6, .8, c.LN[:, 2]) * .7, rgb(168, 154, 142)); c.bare = c.all * .5
        if v.hurt and c.L[:, 1].mean() < 0: c.u, c.v = c.a, c.c; torn(c, HOLE(x0, x1, floor, top), 1, .3)          # only the right wall has the hole
    HOLE = lambda x0, x1, z0, z1: [(x0 + 7.9, z1 + .1), (x0 + 7.3, z1 - 1.5), (x0 + 6.5, z1 - 1.2), (x0 + 5.9, z1 - 3.1), (x0 + 5.1, z1 - 2.7), (x0 + 4.4, z1 - 3.9), (x0 + 3.7, z1 - 2.4), (x0 + 3.1, z1 - 2.9), (x0 + 2.5, z1 - .9), (x0 + 2.0, z1 + .1)]
    upper = lambda lo, hi, seed: [(x, top - .15 - .75 * chance(i, seed) ** 2 + .1 * (k > 0)) for i, x in enumerate(np.arange(lo, hi - .7, 1.28 * 1.5)) for k, x in ((0, x), (1, min(x + 1.28 * 1.5, hi)))]          # splintered: no two boards end equally high
    for s in (1, -1):
        wall = [(x0 + 1, floor - .1), *upper(x0 + 1, x1 - .25, 5 + s), (x1 - .25, floor - .1)]; broken = [wall[0], (x0 + 1, top), *HOLE(x0, x1, floor, top)[::-1], *[q for q in wall if q[0] > x0 + 8.2], ]
        M = hinge((0, s * (half - 1), floor), ('x', -s * (14 if s > 0 else 5)), ('z', s * 1.5)) if v.hurt else np.eye(4); ring = broken if v.hurt and s < 0 else wall
        v.hull(ring, (half - 1.1, half - .7) if s > 0 else (.7 - half, 1.1 - half), boards, at=[M], w=.05)
        v.box((-.3, .3), (-.16, .16), (floor - 1, top + .25), flat(TAR * 1.5), at=[M @ put((x, s * (half - .58), 0)) for x in (x0 + 1.9, (x0 + x1) / 2, x1 - 1.3)], w=0, fine=.5)
    v.box((x1 - .55, x1 - .15), (-half + .9, half - .9), (floor - .2, top + .1), lambda c: weathered_planks(c, c.b + 20, 1.5, 33), w=.05)
    if behind: behind(v)

def blotched(base, seed=1, spots=()):
    """The paint of a wreck that still drives. In large fields, no two alike and with a ragged border, it has gone: to rust, to bare grey metal, to an old pale ground. spots: (colour, how much of it, how large), the last one on top."""
    main = lacquer(base, seed, .5, .5, 5.5, .3, .4)
    def paint(c):
        main(c)
        for i, (tone, much, size) in enumerate(spots): k = cloud(c.L * V(.8, 1, 1.1), size, seed * 7 + 40 + 9 * i, 2) + .1 * (cloud(c.L, 1.5, seed + 60 + i, 3) - .5); at = .66 - .3 * much; c.lay(.85 * step(at, at + .07, k), tone * (.78 + .44 * cloud(c.L * V(.6, 1, 1), .9, seed + 80 + i, 2))[:, None])
        c.lay(.35 * step(.56, .66, cloud(c.L * V(.35, 1.6, 1.6), .9, seed + 90, 2)) * step(.5, .8, c.LN[:, 2]), rgb(178, 170, 166))          # scoured along the way it drives
    return paint
def workcab(v, colour, spots, seed=1):
    """The front of an old lorry: a rounded roof, a bonnet with a ridge, flat mudguards, two lamps beside a grille that has rusted through. Its front axle lies at 10."""
    main = blotched(colour, seed, spots)
    def cabin(c):
        main(c); ahead, behind, beside, up = faces(c); slope = step(.35, .5, c.LN[:, 0]); leaf_door(c, beside, 3.9, 8.3, 4.2, 11.2, (4.7, 7)); window(c, beside, c.a, c.c, (4.2, 7.6, 7.85, 10.7), .4, 'gone' if v.hurt else None, seed=3); line(c, beside * (c.c > 7.8) * (c.c < 10.7), c.a - 6.85, .11, .8)
        window(c, slope, c.b, c.c, (-4.5, 4.5, 8.5, 10.75), .5, 'gone' if v.hurt else [(-.5, .1, .4)], seed=5, wide=1.5); line(c, slope, c.b, .12, .7); window(c, behind, c.b, c.c, (-2.6, 2.6, 8.3, 10.4), .4, seed=8); line(c, up, np.abs(c.b) - 3.6, .1, .3)
    v.add(tapered([(3.3, 4), (3.3, 10.8), (3.9, 11.7), (6.3, 11.75), (7.2, 11.2), (8.6, 8.2), (8.6, 4)], [(4, 5.93), (8.2, 5.82), (10.9, 5.5), (11.75, 5.1)], .4), cabin)
    def bonnet(c): main(c); ahead, behind, beside, up = faces(c); line(c, up, c.b, .14, .35); line(c, up, np.abs(c.b) - 3.5, .11, .6); slats(c, up, c.a, np.abs(c.b), (9.6, 11.6, 1.1, 3), 4, colour * .8, share=.5); line(c, beside + up, c.a - 8.75, .1, .6)
    lid_ = hinge((8.7, 0, 8.2), ('y', -17), ('z', 3)) if v.hurt else None
    if v.hurt: v.box((8.6, 14.6), (-3.7, 3.7), (5, 7.5), lambda c: (c.lay(c.all, NIGHT), c.lay(step(.5, .66, cloud(c.L, .7, 3, 2)), TAR * 1.5), c.lay(step(.9, .7, np.hypot(c.a - 11.5, c.b - .4)) * .8, RUST)), w=.05)
    v.hull([(8.5, 6.6), (8.5, 8.35), (9.2, 8.45), (13.9, 7.75), (14.6, 7.2), (14.7, 6.6)], [4.5, 4.4, 4.4, 4, 3.9, 3.9], bonnet, w=.4, at=lid_)
    def side(c): main(c); beside = step(.5, .8, np.abs(c.LN[:, 1])); d = np.hypot(c.a - 10, c.c - 2.55); c.lay(beside * step(3.3, 3.15, d) * .85, NIGHT); line(c, beside, d - 3.55, .1, .4)
    v.hull([(8.4, 3.1), (8.4, 7.2), (12.6, 7.1), (14.5, 6.5), (15.1, 5.6), (15.1, 3.3), (13.3, 3.2), (12.5, 4.7), (11.2, 5.5), (8.9, 5.5), (8.3, 4.6)], (3.4, 6.05), side, both=True, w=.35)
    def grille(c): steel(SILVER * .55, .7)(c); ahead, *_ = faces(c); slats(c, ahead, c.c, c.b, (3.95, 6.5, -3, 3), 5, SILVER * .6, share=.42); c.lay(.7 * step(.46, .58, cloud(c.L, .6, 5, 3)), RUST * .9)
    v.box((14.3, 14.95), (-3.5, 3.5), (3.6, 6.9), grille, w=.12)
    for s in (1, -1): eye(v, put((14.7, s * 4.75, 7.4)), .74, v.lit(s) if v.dead else 'dead' if v.hurt else 'lit', pod=1.5, shell=main)
    def bent(c): steel(rgb(138, 134, 132), .5)(c); c.lay(.85 * step(.5, .56, cloud(c.L * V(1, .6, 1), .45, 7, 3)), rgb(112, 68, 46)); c.lay(.7 * step(.6, .66, cloud(c.L, .7, 17, 3)), rgb(58, 46, 42)); [c.lay(step(.5, .7, c.LN[:, 0]) * step(.05, -.05, rounded(c.b, c.c, (y - .45, y + .45, 3.0, 3.5), .1)), NIGHT) for y in (-4.6, -2.2, 2.6, 4.9)]
    # its bumper has been driven against something: pushed in and down on the left, and its right end is bent forward
    way = [(14.9, 6.2, -.35), (15.1, 5.2, -.35), (14.85, 3.6, -.55), (15.7, 1.6, -.1), (15.95, -2.6, 0), (15.8, -4.9, .1), (16.0, -6.2, .3)]; v.add(solid([[(x - .5, y, 2.7 + d), (x, y, 2.7 + d), (x + .05 * (i % 3 - 1), y, 3.9 + d), (x - .5, y, 3.9 + d)] for i, (x, y, d) in enumerate(way)], .1), bent, hinge((15.6, -5, 3.3), ('x', -7), ('z', -3)) if v.hurt else None)
    # where its mirrors were, plates of sheet iron stand off that somebody has bent
    def plate(c): c.lay(c.all, rgb(196, 158, 148)); c.lay(.85 * step(.5, .55, cloud(c.L, .55, 12, 3)), rgb(124, 76, 62)); c.lay(.7 * step(.6, .64, cloud(c.L, .8, 15, 3)), rgb(92, 84, 86)); c.lay(step(.4, .7, -c.LN[:, 0]) * .5, TAR); c.bare = c.all
    for s, leaf in ((1, [(0, 0), (.35, 1.7), (.1, 3.3), (1.0, 2.9), (1.75, 1.6), (1.1, .1)]), (-1, [(0, .3), (0, 2.4), (.7, 3.0), (1.5, 2.5), (1.0, .9)])): v.shape([[(-.06 + q - .3 * y * (z > 2), s * y, z) for y, z in leaf] for q in (0, .14)], plate, .02, at=put((7.9, s * 5.55, 8.0), turned(('z', -s * 14), ('x', -s * 8))), fine=1.1)
    v.tube([(7.4, -5.3, 8.6), (7.9, -6.1, 9.2)], .1, TAR, 4)
    frame(v, -14.5, 14.6, 2.3, 2.7, 4.4); axles(v, (-8.2, 10), 5.4, 2.55); v.box((3.4, 8.5), (-5.7, 5.7), (2.9, 4.1), dark(.8), w=.05, fine=.4); v.round([(0, 0), (.1, 1.0), (4.9, 1.0), (5, 0)], put((-3.6, 5.5, 4.0)), steel(SILVER * .7, .6), 8, w=0, both=True, fine=.5); v.box((-2.6, -2.0), (2.2, 5.5), (3.5, 4.3), dark(), both=True, w=0, fine=.3)
def stern_lamps(v, x, half, z):
    """A beam across the end with lamps and a blank plate."""
    def beam(c): steel(SILVER * .65, .6)(c); behind = step(.5, .8, -c.LN[:, 0]); dot(c, behind, np.abs(c.b), c.c, (half - .9, z), .4, RED * 1.25); dot(c, behind, np.abs(c.b), c.c, (half - 2, z), .3, AMBER); spot(c, behind, rounded(c.b, c.c, (-1.1, 1.1, z - .35, z + .35), .08), WHITE, .85)
    v.box((x, x + .5), (-half, half), (z - .6, z + .6), beam, w=.08); v.box((x + .1, x + .45), (half - 1.9, half - 1.3), (z + .5, z + 1.2), dark(1.1), both=True, w=0, fine=.4)          # it hangs from the floor on two straps
def junk(v, z):
    """Scrap on its way: a radiator with its ribs, a large red cabinet of sheet iron that stands on the floor and leans on the front wall, a boiler, two pipes, a tyre."""
    tip = put((0, 0, 0), turned(('z', 24))) if v.hurt else np.eye(4)
    def ribs(c): steel(rgb(70, 74, 76), .3, 4)(c); k = step(.62, .8, np.maximum(np.abs(c.LN[:, 2]), np.abs(c.LN[:, 0]))); t = np.abs(c.b / .62 % 1 - .5) * 2; c.lay(k * step(.5, .3, t), NIGHT); c.lay(k * step(.55, .75, t) * .8, rgb(150, 158, 156)); c.lay(step(.0, .3, np.abs(c.b) - 3.05), rgb(96, 104, 104)); c.bare = c.all * .6
    v.box((-3.6, 3.6), (-3.5, 3.5), (0, 3.9), ribs, w=.22, at=[put((-10.2, -2.3, z)) @ tip @ put((0, 0, .1), turned(('y', -7), ('z', 3)))])
    # its foot stands on the floor at a, 45 degrees from upright, and its upper edge rests on the planks of the front wall, whose inner side is at 2.6
    long, half, deep, lean = 8.3, 3.7, 2.9, 45; a = 2.55 - long * math.sin(math.radians(lean)) - (.5 if v.hurt else 0); M = put((a, 2.0, z), turned(('y', lean - 90), ('z', -7 if v.hurt else 0)))
    def chest(c):
        lacquer(rgb(212, 62, 42), 8, .5, 0, 0, .3, .3, .18)(c); broad = step(.6, .8, c.LN[:, 2]); ends = step(.6, .8, np.abs(c.LN[:, 0])); u = np.abs(c.b); line(c, broad, rounded(c.a, c.b, (.45, long - .45, -half + .45, half - .45), .4), .14, .5); line(c, broad, c.a - 5.2, .13, .55); c.lay(broad * step(.05, -.05, rounded(c.a, c.b, (5.8, 7.4, -2.5, 2.5), .3)) * .75, mix(rgb(212, 62, 42), WHITE, .62)); c.lay(broad * step(.05, -.05, rounded(c.a, c.b, (1.7, 3.6, -2.75, -2.3), .15)), SILVER * 1.1)
        line(c, ends, rounded(c.b, c.c, (-half + .4, half - .4, .4, deep - .4), .3), .12, .45); c.lay(step(.6, .8, np.abs(c.LN[:, 1])) * band(.0, .55, c.c, .05), TAR)
    v.shape([[(0, -half, q), (long, -half, q), (long, half, q), (0, half, q)] for q in (0, deep)], chest, .12, at=[M])
    def boiler(c): lacquer(rgb(178, 184, 178), 14, .3, 0, 0, .3, .3, .55)(c); line(c, 1., np.abs(c.a - 2.9) - 1.8, .1, .5); c.lay(step(.5, .42, np.hypot(c.a - 1.2, c.b)) * (c.c > 0), NIGHT)
    v.round([(0, 0), (.25, 1.3), (.6, 1.6), (5.2, 1.6), (5.6, 1.3), (5.8, 0)], put((-12.9, 4.0, z + 1.6), turned(('z', -4))), boiler, 12, w=.1)
    for a, b in (((-15.9, 5.4, z + .6), (-4.2, 1.2, z + 1.1)), ((-15.4, 1.8, z + .5), (-5.2, 5.3, z + 1.3))): v.tube([a, b], .32, mix(RUST, SILVER, .2), 6, fine=.5)
    v.round([(-.75, 1.1), (-.8, 1.9), (-.4, 2.35), (.4, 2.35), (.8, 1.9), (.75, 1.1), (.2, 1.0), (.2, 0)], put((-.9, -4.1, z + 1.1), turned(('y', -78), ('z', 20))), tyre_skin(2.35, 1.6, RUSTY), 12, w=0)

def farmcab(v, colour, roof, bonnet, seed=1, rust=.1, ridge=None, lamp=(13.5, 5.45, 5.4), flames=None):
    """The front of a farmer's lorry: a cab with round edges, large round mudguards that stand off on both sides, and between them a bonnet that runs to a point over a grille like a shield. ridge: what colour its two lines have, or the paint is only rubbed pale there. flames: (yellow, orange) of a fire that runs over it from the grille to the windscreen and goes on over the roof. Its front axle lies at 10.1."""
    main = lacquer(colour, seed, .4, .5, 5, .3, .3, rust); top = lacquer(roof, seed + 3, .4, 0, 0, .3, 0, rust)
    def cabin(c):
        main(c); ahead, behind, beside, up = faces(c); k = step(10.55, 10.65, c.c); low = c.col.copy(); top(c); flames and c.lay(.9 * step(.53, .58, cloud(c.L, .34, seed + 18, 3)), flames[1]); c.col = mix(low, c.col, k); slope = step(.3, .45, c.LN[:, 0]); leaf_door(c, beside, 3.2, 8, 3.2, 10.9, (4, 6.5))
        window(c, beside, c.a, c.c, (3.6, 7.35, 7.3, 10.3), .5, 'gone' if v.hurt else None, seed=4, glass=PANE * 1.25); line(c, beside * (c.c > 7.3) * (c.c < 10.3), c.a - 6.5, .11, .8); window(c, behind, c.b, c.c, (-2.4, 2.4, 7.9, 9.9), .4, seed=8)
        for s in (1, -1): window(c, slope, c.b, c.c, (min(s * .12, s * 4.5), max(s * .12, s * 4.5), 7.6, 10.35), .55, 'gone' if v.hurt and s < 0 else [(.3, 0, .45)] if v.hurt else None, seed=5 + s, wide=1.3, glass=PANE * 1.45)
    v.add(tapered([(2.6, 3), (2.6, 11), (3.2, 11.85), (5.9, 11.9), (6.7, 11.3), (8.7, 7.2), (8.7, 3)], [(3, 5.5), (7.2, 5.38), (11.0, 5.0), (11.9, 4.5)], .45), cabin)
    for y in (-3.2, -1.1, 1.1, 3.2): v.box((5.5, 6.15), (y - .25, y + .25), (11.75, 12.1), flat(AMBER * 1.2), w=0, fine=.9)
    shut = hinge((8.4, 0, 7.5), ('y', -13), ('x', 3)) if v.hurt else None; out = lacquer(bonnet, seed + 6, .4, .2, 5, .35, .2, rust)
    def burns_(c, d):
        """d: how far inside of the fire a place lies. Yellow in its middle, orange along its edge, and a dark line round it."""
        d = d + 1.1 * (cloud(c.L * V(.45, 1.3, 1), .8, seed + 15, 2) - .5); c.lay(step(-.14, .02, d), flames[1] * .55); c.lay(step(.0, .16, d), flames[1]); c.lay(step(.35, 1.1, d), flames[0]); c.lay(.5 * step(.52, .68, cloud(c.L * V(.5, 1, 1), .5, seed + 16, 2)) * step(.5, 1, d), mix(flames[0], WHITE, .35))
    def nose(c):
        out(c); up = step(.3, .6, c.LN[:, 2])
        if flames: wide = np.interp(c.a, (8.2, 9.3, 10.4, 11.4, 12.6, 13.9), (4.3, 3.6, 3.75, 2.9, 2.75, 2.2)); burns_(c, np.minimum(wide - np.abs(c.b), c.c - 5.9)); line(c, up, c.b, .13, .3); return line(c, up, c.a - 8.9, .1, .5)
        line(c, up, c.b, .13, .3); line(c, up, c.a - 8.9, .1, .5); [c.lay(up * step(.13, .05, np.abs(np.abs(c.b) - k)) * band(9.3, 13.2, c.a, .05), ridge) if ridge is not None else c.lay(.5 * up * np.exp(-((np.abs(c.b) - k) / .16) ** 2) * step(.4, .6, cloud(c.L, .6, seed + 9, 2)), mix(bonnet, WHITE, .5)) for k in (.55, 1.4)]
    if v.hurt: v.box((8.4, 13.6), (-2.8, 2.8), (4.5, 6.9), lambda c: (c.lay(c.all, NIGHT), c.lay(step(.5, .66, cloud(c.L, .7, 3, 2)), TAR * 1.6)), w=.05)
    v.shape([[(8.2, 4.2, 6), (8.2, 4.0, 7.3), (8.2, 2.2, 8.05), (8.2, -2.2, 8.05), (8.2, -4.0, 7.3), (8.2, -4.2, 6)], [(12.4, 3.2, 5.7), (12.4, 2.9, 6.8), (12.4, 1.5, 7.45), (12.4, -1.5, 7.45), (12.4, -2.9, 6.8), (12.4, -3.2, 5.7)], [(14.0, 2.2, 5.6), (13.9, 2, 6.2), (13.75, 1, 6.6), (13.75, -1, 6.6), (13.9, -2, 6.2), (14.0, -2.2, 5.6)]], nose, .3, at=shut)
    def shield(c): steel(SILVER * 1.15, .25)(c); ahead = step(.4, .6, c.LN[:, 0]); slats(c, ahead, c.b, c.c, (-2.2, 2.2, 2.9, 5.7), 9, SILVER * 1.2, share=.45, r=.6)
    v.shape([[(x0, y * .8, 2.6), (x0, y, 4.6), (x0, y * .85, 6.1), (x0, -y * .85, 6.1), (x0, -y, 4.6), (x0, -y * .8, 2.6)] for x0, y in ((12.9, 3.1), (14.3, 2.4))], shield, .2)
    # the mudguards: bows over the wheels that run out into a step under the door
    def wing(c): main(c); d = np.hypot(c.a - 10.1, c.c - 2.15); beside = step(.45, .7, np.abs(c.LN[:, 1])); c.lay(beside * step(3.05, 2.9, d) * .85, NIGHT)
    for s in (1, -1):
        M = hinge((7.5, 5, 4), ('x', 9), ('z', -5)) if v.hurt and s > 0 else np.eye(4)
        v.hull([(5.9, 2.5), (6.3, 4.2), (7.5, 5.8), (9.2, 6.5), (11, 6.4), (12.7, 5.6), (13.9, 4.2), (14.3, 2.7), (13.2, 2.4), (12.7, 3.8), (11.5, 4.8), (10.1, 5.05), (8.6, 4.7), (7.4, 3.7), (6.9, 2.5)], (3.2, 6.85), wing, at=[M if s > 0 else FLIP], w=.4)
        x, y, z = lamp; eye(v, v.still((x, s * y, z)), .8, v.lit(s), pod=1.5, shell=main)
    bar(v, 14.55, 6.2, (1.5, 2.6), .5, .9, lambda c: (steel(SILVER * 1.1 if ridge is not None else mix(bonnet, SILVER, .3), .4)(c), c.lay(rust * 3 * step(.5, .64, cloud(c.L, .6, 7, 3)), RUST)), hinge((14, 4, 2), ('x', 5)) if v.hurt else None); mirror(v, 7.9, 5.25, 7.6, 9.9, .9, .4)
    frame(v, -13.6, 13, 2.2, 2.2, 3.9); axles(v, (-7.2, 10.1), 5.2, 2.1); v.box((2.9, 7), (4.6, 6.3), (2.1, 2.7), dark(1.3), both=True, w=.08, fine=.6)

def stakes(v, x0, x1, half, z0, z1, wood, rows=3, seed=3):
    """The bed of a farmer's lorry: a dark chest below, and above it boards with gaps between posts, through which one sees the load."""
    def chest(c): lacquer(TAR * 1.8, seed, .2, .6, 4.4)(c); beside = step(.5, .8, np.abs(c.LN[:, 1])); line(c, beside, (c.a / 4.2 % 1 - .5) * 4.2, .1, .5); d = np.hypot(c.a + 7.2, c.c - 2.15); c.lay(beside * step(3.0, 2.85, d), NIGHT); behind = step(.5, .8, -c.LN[:, 0]); dot(c, behind, np.abs(c.b), c.c, (half - 1, 3.2), .38, RED * 1.25); dot(c, behind, np.abs(c.b), c.c, (half - 2, 3.2), .3, AMBER); spot(c, behind, rounded(c.b, c.c, (-1.1, 1.1, 2.9, 3.6), .08), WHITE, .85)
    v.hull([(x0 + .1, 2.1), (x0 + .1, z0 + .1), (x1, z0 + .1), (x1, 2.1), (-4.2, 2.1), (-4.9, 3.9), (-6.2, 4.6), (-8.2, 4.6), (-9.5, 3.9), (-10.2, 2.1)], half - .35, chest, w=.12)
    def board(c): c.lay(c.all, wood * (.82 + .36 * cloud(c.L * V(.3, 1, 2), .7, seed + 5, 2))[:, None]); n = chance(np.round(c.c * 2), seed); c.col = c.col * (.88 + .24 * n)[:, None]; c.lay(.35 * step(.5, .68, cloud(c.L * V(.5, 1, 1), .6, seed + 8, 3)), wood * .5); c.lay(step(.2, .1, np.abs(np.abs((c.a - x0) / 4.15 % 1 - .5) - .5) * 4.15) * .5, TAR); c.bare = c.all
    tall = (z1 - z0) / rows
    for s in (1, -1):
        M = hinge((x0, s * half, z0), ('x', -4), ('z', 1.5)) if v.hurt and s < 0 else np.eye(4)
        for k in range(rows):
            z = z0 + .12 + tall * k; gone = v.hurt and ((s > 0 and k == rows - 1) or (s < 0 and k == rows - 2)); N = M @ (hinge((x1, s * half, z), ('y', -7), ('z', s * 2)) if gone else np.eye(4)); v.box((x0 + (4.5 if gone else 0), x1), (s * half - .16, s * half + .16), (z, z + tall * .62), board, at=[N], w=0, fine=.9)
        v.box((-.25, .25), (-.24, .24), (z0 - .3, z1 + .2), flat(TAR * 1.35), at=[M @ put((x, s * half, 0)) for x in np.linspace(x0 + .3, x1 - .3, 5)], w=0, fine=.5)
    for k in range(rows): z = z0 + .12 + tall * k; v.box((x0 - .14, x0 + .14), (-half, half), (z, z + tall * .62), lambda c: (board(c), c.lay(step(.16, .08, np.abs(np.abs(c.b) - half * .5)), TAR)), w=0, fine=.9, at=[hinge((x0, -half, z), ('x', 6)) if v.hurt and k == 1 else np.eye(4)])
STRAW = rgb(222, 184, 104)
def hay(v, x0, x1, half, z0, z1):
    """Bales of hay, close together, each with two cords round it, the uppermost not all equally high."""
    def straw(c, tone=1., n=0):
        g = cloud(c.L * V(.55, 3.2, 2.2), 1.5, 3 + n, 3); k = cloud(c.L * V(3, .6, 2.6), 1.4, 9 + n, 2); c.lay(c.all, STRAW * tone); c.col = c.col * (.78 + .28 * step(.25, .75, g) + .18 * step(.3, .7, k))[:, None]; c.lay(.35 * step(.56, .7, g), rgb(250, 226, 156)); c.lay(.45 * step(.44, .32, k), rgb(146, 108, 52)); c.bare = c.all
        if v.hurt: c.lay(.75 * step(.42, .6, cloud(c.P, .35, 77, 3) + .12 * step(-4, -12, c.x)), rgb(70, 52, 34))
    def heap(c): straw(c, .8); [line(c, c.all, (u / w % 1 - .5) * w, .2, .6) for u, w in ((c.a - x0, 4.15), (c.c - z0, 2.9))]
    v.box((x0 + .3, x1 - .2), (-half + .2, half - .2), (z0, z1 - 1.2), heap, w=.1, fine=.8); long, deep = (x1 - x0 - .5) / 4, (2 * half - .3) / 2
    for i in range(4):
        for j in range(2):
            n = i * 2 + j; h = z1 - .75 * chance(n, 5) - (.9 if v.hurt and n in (1, 4) else 0)
            def bale(c, n=n, h=h): straw(c, .9 + .22 * chance(n, 2), n * 7); [line(c, 1., np.abs(c.a) - long * .24, .11, .55)]
            v.box((-long / 2 + .08, long / 2 - .08), (-deep / 2 + .06, deep / 2 - .06), (z1 - 2.4, h), bale, w=.32, at=[put((x0 + .3 + long * (i + .5), -half + .15 + deep * (j + .5), 0), turned(('z', (chance(n, 9) - .5) * 5)))])
def cages(v, x0, x1, half, z0, z1):
    """Cages of laths and wire in two layers, in each of them white and brown hens that stand close together."""
    a, b, h = (x1 - x0) / 3, half - .25, (z1 - z0) / 2
    def cage(c, n=0):
        u, w, U, W, top = (np.where(np.abs(c.LN[:, 0]) > .6, c.b, c.a), np.where(np.abs(c.LN[:, 2]) > .6, c.b, c.c - h / 2), np.where(np.abs(c.LN[:, 0]) > .6, b / 2, a / 2), np.where(np.abs(c.LN[:, 2]) > .6, b / 2, h / 2), np.abs(c.LN[:, 2]) > .6)
        c.lay(c.all, rgb(84, 70, 52)); c.lay(step(.45, .6, cloud(c.L, .8, n, 2)) * .6, STRAW * .7); tall = 1.55; row = np.floor((w + W) / tall); q = u / 1.35 + .5 * (row % 2); i = np.floor(q); p = (q - i - .5) * 1.35; r = (w + W) / tall - row; m = chance(i, row, n + top * 3)
        body = np.hypot(p * 1.5, (r - .36) * tall * 1.6) - .95; s = np.where(m > .5, 1, -1); head = np.hypot(p * s - .3, (r - .74) * tall) - .25; hen = np.minimum(body, head); tone = np.where((m * 7 % 1 > .2)[:, None], rgb(246, 242, 232), np.where((m * 13 % 1 > .5)[:, None], rgb(178, 104, 54), rgb(210, 196, 168)))
        c.lay(step(.07, -.07, hen), tone * (.95 + .3 * r)[:, None]); c.lay(step(.16, .08, np.hypot(p * s - .32, (r - .93) * tall)), RED * 1.1); c.lay(step(.13, .05, np.hypot(p * s - .6, (r - .72) * tall)), AMBER)
        wire = np.minimum(np.abs((u / .78) % 1 - .5), np.abs((w / .78) % 1 - .5)) * .78; c.lay(step(.07, .03, .39 - np.maximum(np.abs((u / .78) % 1 - .5), np.abs((w / .78) % 1 - .5)) * .78) * .75, rgb(120, 122, 116)); lath = np.minimum(np.minimum(U - np.abs(u), W - np.abs(w)), np.abs(u) + .18); c.lay(step(.34, .28, lath), rgb(128, 100, 66) * (.85 + .3 * chance(n, 3))); line(c, c.all, lath - .42, .1, .6)
        bars = np.minimum(np.abs((u / (2 * U) * 3 + .5) % 1 - .5) * 2 * U / 3, np.abs((w / (2 * W) * np.where(top, 3, 2) + .5) % 1 - .5) * 2 * W / np.where(top, 3, 2)); c.lay(step(.19, .12, bars), NIGHT * .8); c.bare = c.all          # the black grid that says cage and not box
    for i in range(3):
        for j in range(2):
            for k in range(2):
                n = i * 4 + j * 2 + k; M = put((x0 + a * (i + .5), (j - .5) * (b + .1), z0 + h * k + .02), turned(('z', (chance(n, 4) - .5) * 4 * k)))
                if v.hurt and n in (1, 7): M = M @ turned_at((0, 0, 0), ('x', 9 if j else -9), ('z', 8))
                v.box((-a / 2 + .08, a / 2 - .08), (-b / 2, b / 2), (0, h - (.0 if k == 0 else .5 * chance(n, 6))), lambda c, n=n: cage(c, n), w=0, at=[M])
def turned_at(at, *turns): return put(at, turned(*turns))
def hen(v, at, size=1., tone=WHITE):
    """A hen as large as a man sits on the roof of the cab, of painted plaster: who sees it knows what is in the cages."""
    s = size; M = put(at, turned(('y', -6), ('z', 4)) if not v.hurt else turned(('x', -16), ('z', -8)))
    def skin(c): c.lay(c.all, tone * (1.1 + .16 * cloud(c.L, .8, 3, 2))[:, None]); c.lay(.5 * step(.7, 1.6, -c.a / s) * step(.6, 1.6, c.c / s), rgb(206, 128, 62)); q = c.a / s; c.bare = c.all
    rows = [(-2.3, 2.5, .12, .5), (-1.9, 2.1, .45, .75), (-1.1, 1.25, 1.0, .95), (0, 1.0, 1.25, 1.0), (1.0, 1.35, 1.05, 1.05), (1.45, 2.2, .68, .78), (1.55, 3.0, .5, .5), (1.75, 3.5, .5, .45), (2.1, 3.65, .2, .2)]; t = np.radians(np.arange(8) * 45 + 22.5)
    v.add(raised(soft(np.array([[(x * s, y * np.cos(a) * s, (z + h * np.sin(a)) * s) for a in t] for x, z, y, h in rows]), True), .6, lambda n: n[:, 2] > -.7), skin, M, fine=1.1)
    v.shape([[(x * s, y, z * s) for x, z in ((1.2, 3.75), (1.3, 4.45), (1.6, 4.2), (1.75, 4.5), (2.0, 4.1), (2.0, 3.85))] for y in (-.13 * s, .13 * s)], flat(RED * 1.25), .03, at=M); v.shape([[(2.0 * s, -.18 * s, 3.45 * s), (2.0 * s, .18 * s, 3.45 * s), (2.0 * s, 0, 3.8 * s)], [(2.75 * s, -.03, 3.42 * s), (2.75 * s, .03, 3.42 * s), (2.75 * s, 0, 3.5 * s)]], flat(AMBER * 1.15), .02, at=M); v.box((1.95 * s, 2.15 * s), (-.12 * s, .12 * s), (2.75 * s, 3.35 * s), flat(RED * 1.2), at=[M], w=0)
    v.box((-1.3 * s, 1.1 * s), (-.9 * s, .9 * s), (-.25, .25), flat(TAR * 1.4), at=[put(at)], w=.05, fine=.6)


# ---------------------------------------------------------------- those that are one body
def arches(c, beside, at, r, tone=None):
    """Black inside the cut for each wheel, and a lip round it. at: the middles (along, up)."""
    d = np.min([np.hypot(c.a - x, c.c - z) for x, z in at], 0); c.lay((np.abs(c.LN[:, 1]) < .4) * (d < r + .5) * (c.c < at[0][1] + r + .4), NIGHT); c.lay(beside * step(r + .07, r - .07, d) * (c.c < at[0][1] + r), NIGHT); c.lay(beside * band(r + .05, r + .4, d, .05) * (c.c > at[0][1] - r * .6), NIGHT * 2 if tone is None else tone)
def under(v, x0, x1, half, z0, z1): v.box((x0, x1), (-half, half), (z0, z1), dark(.55), w=0, fine=.25)

def ambulance(v):
    """A tall white box with two red belts behind the front of a van, blue and red lamps over the windscreen and at its corners; on its roof a red heart in a red ring, the sign of those who heal (`healing` in service_parts.py): a cross is a protected emblem."""
    main = lacquer(rgb(250, 250, 250), 51, .1, .3, 5, .0, .2); wheel_ = [(8.2, 2.35), (-8.2, 2.35)]
    def belts(c, on, u): c.lay(on * band(4.9, 6.35, c.c, .05), RED); c.lay(on * band(6.75, 7.15, c.c, .05), RED)
    def heart(c, on, u, w, r): q = np.hypot(u, w); a, b = u / r * 1.8, w / r * 1.8 + .12; c.lay(on * step(r + .05, r - .05, q), WHITE * 1.05); c.lay(on * np.maximum(band(r * .78, r, q, .06), step(.05, -.05, (a * a + b * b - 1) ** 3 - a * a * b ** 3) * (q < r * .8)), RED)
    def body(c):
        main(c); ahead, behind, beside, up = faces(c); belts(c, beside + behind, c.a); c.lay(beside * step(-.05, .05, -11.4 - .55 * (c.c - 7) - c.a) * (c.c > 7.1), RED); arches(c, beside, wheel_[1:], 2.85); line(c, beside + behind, c.c - 11.9, .1, .35)
        window(c, beside, c.a, c.c, (-9.4, -5.2, 8.6, 10.6), .4, seed=2, glass=rgb(50, 84, 120)); window(c, beside, c.a, c.c, (-3.4, -1.2, 8.6, 10.8), .4, seed=3, glass=rgb(50, 84, 120)); leaf_door(c, beside, -4.3, .1, 3.4, 11.5, (-3.6, 7.6)); line(c, beside, rounded(c.a, c.c, (-10.1, -4.9, 3.6, 8), .2), .08, .0)
        heart(c, up, -c.b, c.a + 6.1, 4.3); line(c, up, rounded(c.a, c.b, (-13.4, 1.7, -5.5, 5.5), .6), .14, .16); c.lies -= .5 * up * step(4.4, 4.1, np.hypot(c.a + 6.1, c.b))
        line(c, behind, c.b, .1, .7); line(c, behind, rounded(c.b, c.c, (-4.4, 4.4, 3.5, 11.6), .3), .1, .5)
        for s in (1, -1): window(c, behind, c.b, c.c, (min(s * .8, s * 3.6), max(s * .8, s * 3.6), 8.2, 10.9), .4, seed=6 + s, glass=rgb(50, 84, 120)); c.lay(behind * step(.05, -.05, rounded(s * c.b, c.c, (.25, .55, 6.9, 8.1), .1)), TAR)
        for z, tone in ((9.9, RED * 1.3), (7.9, AMBER), (4.0, RED * 1.3)): spot(c, behind, rounded(np.abs(c.b), c.c, (4.8, 5.9, z - .55, z + .55), .1), tone)
    v.hull([(-14.35, 2.9), (-14.35, 12.5), (2.5, 12.5), (2.5, 2.9), (-5.3, 2.9), (-5.9, 4.4), (-7.1, 5.3), (-9.3, 5.3), (-10.5, 4.4), (-11.1, 2.9)], 6.25, body, w=.3)
    def front(c):
        main(c); ahead, behind, beside, up = faces(c); slope = step(.25, .42, c.LN[:, 0]) * (c.c > 7.2); belts(c, beside, c.a); arches(c, beside, wheel_[:1], 2.85); leaf_door(c, beside, 2.9, 7.1, 3, 11, (3.6, 7.5)); e = np.maximum(rounded(c.a, c.c, (3.3, 9.5, 7.75, 10.7), .4), (c.a - 9.1 + .95 * (c.c - 7.75)) * .72); window_at(c, beside, e, (c.c - 7.75) / 2.95, c.a, rgb(54, 92, 128)); line(c, beside * (c.c > 7.75) * (e < 0), c.a - 6.7, .11, .8)
        window(c, slope, c.b, c.c, (-4.75, 4.75, 7.75, 10.85), .6, seed=5, wide=1.6, glass=rgb(54, 92, 128)); line(c, up, np.abs(c.b) - 3.8 + .1 * (c.a - 9), .11, .35); line(c, up, c.a - 9.9, .11, .4)
        nose = step(.6, .8, c.LN[:, 0]) * (c.c < 7.2); slats(c, nose, c.c, c.b, (4.3, 6.0, -2.5, 2.5), 5, SILVER * 1.2, share=.5); [spot(c, nose, rounded(s * c.b, c.c, (4.9, 5.35, 4.3, 5.9), .1), AMBER) for s in (1, -1)]
    v.add(tapered([(2.4, 2.6), (2.4, 10.9), (3, 11.35), (5.4, 11.3), (6.1, 10.9), (9.4, 7.5), (13.2, 6.75), (14.0, 6.1), (14.1, 2.9), (11.1, 2.9), (10.4, 4.4), (9.2, 5.25), (7.2, 5.25), (6, 4.4), (5.3, 2.6)], [(2.6, 5.7), (7.5, 5.7), (10.9, 5.38), (11.35, 5.05)], .35, nose=(9.4, 14.1, 5.2)), front); under(v, -13.6, 13.6, 4.9, 2, 5)
    for s in (1, -1): eye(v, put((14.05, s * 3.75, 5.1)), .72)
    def beacon(c): c.lay(c.all, np.where((np.abs(c.b) < .5)[:, None], WHITE, np.where((c.b > 0)[:, None], rgb(40, 90, 230), rgb(236, 34, 26))) * 1.35, .3); line(c, 1., np.abs(np.abs(c.b) - 2.2), .1, .5); c.bare = c.all
    v.box((3.5, 4.7), (-4.1, 4.1), (11.3, 12.35), beacon, w=.2); [v.box((2.35, 2.75), (s * 4.9 - .6, s * 4.9 + .6), (11.65, 12.25), flat(RED * 1.35), w=.08) for s in (1, -1)]; [v.box((-14.5, -14.2), (s * 4.9 - .6, s * 4.9 + .6), (11.5, 12.2), flat(RED * 1.35), w=.08) for s in (1, -1)]
    v.box((-13, -10.3), (-2, 2), (12.45, 12.8), lambda c: (steel(WHITE * .9)(c), slats(c, step(.6, .8, c.LN[:, 2]), c.a, c.b, (-12.8, -10.5, -1.7, 1.7), 4, WHITE * .9, SILVER * .6)), w=.1)
    bar(v, 14.8, 5.9, (2.3, 3.8), .5, 1.1, lambda c: (steel(SILVER * 1.25, .15)(c), line(c, 1., c.c - 3.05, .12, .5))); bar(v, -14.8, 6.1, (2.1, 3.0), .1, .8, lambda c: tread_plate(c, c.b, np.where(c.LN[:, 2] > .5, c.a, c.c), .5, SILVER, TAR)); mirror(v, 7.6, 5.55, 7.9, 10.3, .75, .4)
    wheels(v, mirrored([(8.2, 5.05, 2.35), (-8.2, 5.05, 2.35)]), 2.35, 2.0, DULL * 1.1, parts=False)

def fire_engine(v):
    """A fire engine: a long cab with four doors, behind it the silver board of its pump, then lockers with shutters, a hose laid in folds on top, and over it all the ladder, a part of its own."""
    red = rgb(212, 24, 20) * (.84 if v.hurt else .93); main = lacquer(red, 61, .25, .35, 6, .12, .25); axle = [(15, 3.0), (-9.3, 3.0), (-16.4, 3.0)]; gold = rgb(240, 208, 74); hit = v.hurt
    def belt(c, on): k = np.clip((.2 - c.a) / 4.2, 0, 1); z = c.c - 2.2 * k; c.lay(on * band(6.5, 7.8 + .45 * k, z, .05), WHITE * 1.3); c.lay(on * band(6.0, 6.25, z, .04), gold * 1.3)          # broad and white, and behind the pump it climbs
    def lockers(c):
        main(c); ahead, behind, beside, up = faces(c); belt(c, beside)
        for x0, x1 in ((-20.9, -17.9), (-15.7, -12.7), (-10.5, -7.5), (-5.3, -2.3)):          # small shutters, and red between them
            z0, z1 = 10.75, 12.2; d = rounded(c.a, c.c, (x0, x1, z0, z1), .12); c.lay(beside * step(.05, -.05, d), SILVER * 1.05 * (1 - .25 * step(.3, .45, np.abs(c.c / .5 % 1 - .5)))[:, None]); line(c, beside, d, .11, .6)
        [line(c, beside * (np.abs(c.c - 9) > 1.1) * (c.c > 3.4), c.a - x, .1, .45) for x in (-21.5, -17.2, -12.0, -6.4, -1.0)]; leaf_door(c, beside, -5.6, -.9, 3.9, 7.1, (-4.7, 5.6)); leaf_door(c, beside, -21.7, -20.3, 6.9, 8.1)
        arches(c, beside, axle[1:], 3.45); c.lay(behind * step(.05, -.05, rounded(c.b, c.c, (-3.9, 3.9, 4.6, 12.2), .3)), SILVER * .85 * (1 - .28 * step(.3, .45, np.abs(c.c / .6 % 1 - .5)))[:, None]); line(c, behind, rounded(c.b, c.c, (-3.9, 3.9, 4.6, 12.2), .3), .12, .6); zebra(c, behind * step(4.1, 4.2, np.abs(c.b)) * (c.c < 9.4), np.abs(c.b) * .7 + c.c * .7, gold, red, 1.1); [spot(c, behind, rounded(np.abs(c.b), c.c, (4.6, 5.6, z - .5, z + .5), .1), t) for z, t in ((11.6, RED * 1.4), (10.3, AMBER))]
        c.lay(up * step(.05, -.05, rounded(c.a, c.b, (-17, -6.8, -3.6, 3.6), .3)), TAR); line(c, up, np.abs(c.b) - 4.3, .12, .5); line(c, up, rounded(c.a, c.b, (-21.3, -17.7, -3.6, 3.6), .3), .12, .55); [line(c, up, c.a - x, .1, .4) for x in (-17.3, -6.4)]; c.lay(up * step(.05, -.05, rounded(c.a, c.b, (-5.9, -.7, -3.6, 3.6), .3)), TAR * 1.2)
    v.hull([(-22.2, 3.2), (-22.2, 12.9), (-.1, 12.9), (-.1, 3.2), (-5.3, 3.2), (-5.9, 5), (-7.3, 6.3), (-18.4, 6.3), (-19.8, 5), (-20.4, 3.2)], 6.0, lockers, w=.18)
    def hose(c): up = step(.6, .8, c.LN[:, 2]); t = np.abs(c.b / 1.1 % 1 - .5) * 2; c.lay(c.all, rgb(192, 174, 132) * (.8 + .3 * step(.9, .3, t))[:, None]); line(c, c.all, (1 - t) * .55, .12, .6); c.lay(up * band(.0, .5, (c.a + 14) / 9 % 1, .02) * .12, TAR); c.bare = c.all
    v.box((-16.6, -7.2), (-3.2, 3.2), (12.7, 13.3), hose, w=.2, fine=.9)
    def pump(c):
        steel(SILVER * 1.05, .2)(c); beside = step(.5, .8, np.abs(c.LN[:, 1])); up = step(.6, .8, c.LN[:, 2]); [(dot(c, beside, c.a, c.c, (x, z), .58, TAR), dot(c, beside, c.a, c.c, (x, z), .42, WHITE)) for x, z in ((1.0, 9.7), (2.6, 9.7), (4.2, 9.7), (1.8, 8.2), (3.5, 8.2))]; [(dot(c, beside, c.a, c.c, (x, 5.7), .85, TAR * 1.2), dot(c, beside, c.a, c.c, (x, 5.7), .5, rgb(214, 160, 60))) for x in (1.4, 3.7)]; line(c, beside, np.abs(c.c - 7.0), .1, .5); c.lay(up, TAR * 1.3)
    v.box((-.3, 5.5), (-5.75, 5.75), (3.2, 11.3), pump, w=.1); v.box((-.1, 5.4), (-6.1, 6.1), (3.1, 3.5), lambda c: tread_plate(c, c.a, c.b, .5, SILVER, TAR), w=.04)
    def cab(c):
        main(c); ahead, behind, beside, up = faces(c); belt(c, beside); arches(c, beside, axle[:1], 3.45); leaf_door(c, beside, 6.1, 11.3, 4, 12.5, (10.5, 8.6)); leaf_door(c, beside, 18.4, 23.2, 4, 12.5, (19.2, 8.6)); window(c, beside, c.a, c.c, (6.6, 10.8, 9, 12.1), .4, 'gone' if hit else None, seed=2); window(c, beside, c.a, c.c, (12.1, 16.9, 9, 12.1), .4, seed=3); e = np.maximum(rounded(c.a, c.c, (18, 25, 8.6, 12.1), .4), (c.a - 23.4 + .22 * (c.c - 8.6))); window_at(c, beside, e, (c.c - 8.6) / 3.5, c.a, seed=5)
        face = step(.5, .7, c.LN[:, 0]); [window(c, face, c.b, c.c, (min(s * .15, s * 5.1), max(s * .15, s * 5.1), 8.9, 12.1), .5, 'gone' if hit and s > 0 else [(.2, 0, .5)] if hit else None, seed=6 + s, wide=1.5, glass=rgb(56, 86, 116)) for s in (1, -1)]
        c.lay(face * step(.1, 0, rounded(c.b, c.c, (-2.6, 2.6, 5.4, 7.9), .3)), SILVER * 1.25); slats(c, face, c.c, c.b, (5.6, 7.7, -2.4, 2.4), 6, SILVER * 1.1); c.lay(face * step(.1, 0, rounded(np.abs(c.b), c.c, (3.0, 5.4, 5.4, 7.9), .3)), SILVER * 1.1); c.lay(face * band(8.15, 8.45, c.c, .04), WHITE); [spot(c, face, rounded(np.abs(c.b), c.c, (4.5, 5.2, z - .35, z + .35), .1), t) for z, t in ((7.25, RED * 1.4),)]; c.lay(up * .25 * step(.05, -.05, rounded(c.a, c.b, (8, 22.5, -4.6, 4.6), .5)), WHITE)
    dent = hinge((6, 0, 3), ('x', 2)) if hit else None
    if hit: v.tongues((-19.4, -1.6, 12.9), 1.9, main, 6)
    v.add(tapered([(5.4, 3.2), (5.4, 12.8), (5.9, 13.15), (23.3, 13.15), (23.9, 12.7), (24.8, 8.7), (24.9, 3.6), (19, 3.2), (18.4, 4.8), (17, 6.2), (13, 6.2), (11.6, 4.8), (11, 3.2)], [(3.2, 6.0), (8.6, 5.97), (12.6, 5.82), (13.15, 5.5)], .35), cab, dent)
    for s in (1, -1):
        eye(v, v.still((24.95, s * 4.2, 6.0)), .62, v.lit(s))
        v.box((24.7, 25.1), (s * 4.2 - .55, s * 4.2 + .55), (6.85, 7.45), flat((rgb(40, 90, 230) if s > 0 else RED) * 1.3), w=.06)
    def beacon(c): c.lay(c.all, np.where((np.abs(c.b) < .8)[:, None], WHITE, np.where((c.b > 0)[:, None], rgb(40, 90, 230), rgb(236, 34, 26))) * 1.35, .3); line(c, 1., np.abs(np.abs(c.b) - 2.7), .1, .5); c.bare = c.all
    v.box((20.3, 21.6), (-4.9, 4.9), (13.05, 14.2), beacon, w=.22)
    bar(v, 25.75, 5.9, (3.2, 4.9), .35, 1.3, lambda c: (steel(SILVER * 1.25, .2)(c), line(c, 1., c.c - 4.05, .12, .5)), hinge((25, 5, 4), ('x', 4)) if hit else None); mirror(v, 23.7, 5.85, 8.9, 11.9, .0 + .25, .2)
    v.box((-26.1, -22.1), (-5.9, 5.9), (3.2, 3.95), lambda c: (tread_plate(c, c.b, np.where(c.LN[:, 2] > .5, c.a, c.c), .62, SILVER * 1.1, TAR * 1.2), zebra(c, step(.5, .8, -c.LN[:, 0]), c.b, gold, red, 1.1)), w=.06); rails(v, [(-22.3, 4.9, 4.2), (-22.9, 4.9, 4.6), (-22.9, 4.9, 11.4), (-22.3, 4.9, 11.8)], .14, both=True)
    under(v, -21.5, 24, 4.6, 2.4, 6.4); axles(v, [x for x, _ in axle], 5, 3)
    wheels(v, mirrored([(x, 4.85, z) for x, z in axle]), 3.0, 2.4, DULL * 1.1, parts=False, cols=14)
def ladder(v, a, b, half=4.3):
    """Two lengths of a ladder, one in the other, from a to b, (x, z), the upper one narrower."""
    M = along((a[0], 0, a[1]), (b[0], 0, b[1])); long = math.dist(a, b)
    if v.hurt: M = put((0, 0, .0), turned(('z', -3))) @ M
    metal = lambda k=1.: lambda c: (c.lay(c.all, WHITE * 1.05 * k), c.lay(.3 * step(.5, .68, cloud(c.L * V(.4, 1, 1), .5, 8, 3)), TAR * 2), line(c, step(.6, .8, np.abs(c.LN[:, 1])), np.abs((c.a + .9) / 1.9 % 1 - .5) * 1.9, .2, .5), np.maximum(c.bare, 1, out=c.bare))
    for y, x0, x1, z0, z1 in ((half - .42, 0, long - 1, -.9, .55), (half - 1.35, 3, long, .15, 1.25)):
        v.box((x0, x1), (y - (.42 if z0 < 0 else .3), y + (.42 if z0 < 0 else .3)), (z0, z1), metal((.94 if z0 < 0 else .84) * (.84 if v.hurt else 1)), both=True, at=[M], w=0)
    for x0, x1, y, z, n in ((.9, long - 1.8, half - .5, -.25, 13), (4, long - .8, half - 1.6, .7, 12)): v.box((-.24, .24), (-y, y), (-.16, .16), flat(SILVER * (.78 if z < 0 else .9)), at=[M @ put((x, 0, z)) for x in np.linspace(x0, x1, n)], w=0, fine=.45)
    v.box((long - .7, long - .05), (-half + 1, half - 1), (.1, 1.3), lambda c: zebra(c, c.all, c.b, RED, WHITE, 1.1), at=[M], w=.05)

def coach(v, seed=71):
    """A coach for journeys: windows from end to end in one dark band, a white roof with a hatch and the box that cools it, along its sides a red and a blue ribbon that run upwards at the front."""
    main = lacquer(rgb(232, 232, 230), seed, .1, .5, 5.5, .15, .3); blue, hit = rgb(30, 62, 160), v.hurt; axle = [(19.0, 1.85), (-11.1, 1.85), (-16.3, 1.85)]; posts = (-20.3, -14.6, -8.9, -3.2, 2.5, 8.2, 13.9)
    def body(c):
        main(c); ahead, behind, beside, up = faces(c); wall = step(.35, .6, np.abs(c.LN[:, 1])); slope = step(.3, .5, c.LN[:, 0]); rise = .2 * np.maximum(c.a - 13, 0) ** 1.3 * 1.0
        c.lay(wall * band(8.55, 9.15, c.c - np.minimum(rise, 1.0), .05) * (c.a < 21.5), RED * 1.05); c.lay(wall * band(6.95, 8.05, c.c - np.minimum(rise, 3.0), .05) * (c.a < 25), blue); c.lay(wall * step(5.2, 5.1, c.c) * .55, SILVER * .8)
        e = np.maximum(rounded(c.a, c.c, (-24.6, 27, 9.95, 13.1), .5), c.a - 23.6 + .3 * (c.c - 10)); window_at(c, wall, e, (c.c - 9.95) / 3.2, c.a * .55, rgb(50, 62, 60)); [line(c, wall * (e < 0), c.a - x, .17, .9) for x in posts]; [c.lay(wall * step(-.1, -.2, e) * step(.1, .03, np.abs(c.a - x - .3)) * .5, SKY * .6) for x in posts]
        if hit:
            for i, x in enumerate((-17.4, -6, 5.4)): d = rounded(c.a, c.c, (x - 2.5, x + 2.5, 10.1, 13), .2); shattered(c, wall * step(.02, -.07, d) * (np.sign(c.b) == (1 if i != 1 else -1)), c.a - x, c.c - 11.5, 2.5, 1.45, 4 + i)
        [line(c, wall * (c.c < 6.6) * (c.c > 2.6), c.a - x, .1, .45) for x in (-22, -19.6, -7.6, -3.2, 1.2, 5.6, 10, 14.4)]; line(c, wall * (c.a < 15), c.c - 6.6, .1, .4); arches(c, wall, axle, 2.35); dot(c, wall, c.a, c.c, (23.4, 6.3), .28, AMBER); leaf_door(c, wall, 20.9 + .6, 24.3, 3, 9.5, (22.2, 6.2))
        window(c, slope, c.b, c.c, (-5.9, 5.9, 7.6, 13.0), .7, 'gone' if hit else None, seed=8, wide=1.9, glass=rgb(52, 66, 70)); line(c, slope * (c.c > 7.6), c.b, .12, .8); c.lay(slope * step(.05, -.05, rounded(c.b, c.c, (-5.6, 5.6, 3.1, 4.6), .3)) * .6, TAR * 1.6); c.lay(slope * band(5.7, 6.2, c.c, .05), RED); c.lay(slope * band(6.4, 7.1, c.c, .05), blue)
        edge_ = rounded(c.a, c.b, (-24.3, 22.9, -5.0, 5.0), 1.2); c.lay(step(13.05, 13.2, c.c) * (1 - behind) * step(-.25, .1, edge_), rgb(30, 34, 33)); [c.lay((slope + step(.35, .6, c.LN[:, 2])) * step(.05, -.05, rounded(np.abs(c.b), c.a + .9 * (c.c - 13.9), (k, k + .5, 23.7, 23.95), .1)), AMBER * .9) for k in (.9, 2.7, 4.3)]; line(c, step(.75, .95, c.LN[:, 2]), edge_ - .3, .15, .5)
        slats(c, behind, c.b, c.c, (-4.2, 4.2, 6.2, 9.2), 13, SILVER * .85, share=.55); window(c, behind, c.b, c.c, (-4.4, 4.4, 10.4, 12.9), .5, seed=9, glass=rgb(50, 62, 60)); [spot(c, behind, rounded(np.abs(c.b), c.c, (5.1, 6.1, z - .5, z + .5), .1), t) for z, t in ((8.2, AMBER), (7.0, RED * 1.3), (5.8, RED * 1.3))]; c.lay(behind * band(4.4, 5.0, c.c, .05), blue)
        top = step(.75, .95, c.LN[:, 2]); [line(c, top, c.a - x, .12, .45) for x in (-17, -10.5, 11.5, 17)]; t = c.a + .8 * np.abs(c.b); c.lay(top * step(5.2, 5.1, np.abs(c.b)) * band(2.0, 3.5, t, .06), RED * 1.05); c.lay(top * step(5.2, 5.1, np.abs(c.b)) * band(4.4, 8.0, t, .06), blue); c.lies += .0
    outline_ = [(-26.5, 2.5), (-26.3, 9.5), (-25.5, 13.4), (-24.7, 14.0), (23.2, 14.0), (24.4, 13.3), (26.4, 7.3), (26.5, 2.5)]
    v.add(tapered(outline_ + [(21.5, 2.5), (20.9, 3.6), (19.9, 4.2), (18.1, 4.2), (17.1, 3.6), (16.5, 2.5), (-8.6, 2.5), (-9.2, 3.6), (-10.1, 4.2), (-17.3, 4.2), (-18.2, 3.6), (-18.8, 2.5)], [(2.5, 6.9), (9.4, 6.9), (13.3, 6.62), (14.0, 5.9)], .36), body)
    if hit:
        v.tongues((17.6, 1.6, 14), 1.9, main, 2); v.tongues((-20.5, -2, 14), 2.1, main, 3); v.box((-26.9, -26.45), (-3.9, 3.9), (4.6, 9.3), lambda c: (main(c), slats(c, step(.5, .8, -c.LN[:, 0]), c.b, c.c, (-3.2, 3.2, 5.4, 8.6), 10, SILVER * .7, share=.55), c.lay(step(.5, .8, c.LN[:, 0]), TAR)), w=.08, at=[hinge((-26.5, 0, 9.3), ('y', 12), ('x', 4))])
        v.box((-26.62, -26.4), (-3.7, 3.7), (4.7, 9.2), lambda c: (c.lay(c.all, NIGHT * .6), c.lay(step(.5, .66, cloud(c.L, .7, 3, 2)), TAR * 1.3)), w=0)
    def cooler(c): lacquer(rgb(214, 216, 216), 73, .2, 0, 0, .2, .2)(c); up = step(.6, .8, c.LN[:, 2]); slats(c, up, c.a, np.abs(c.b), (-15.4, -12.1, .5, 2.7), 7, SILVER * .9); line(c, up, rounded(c.a, c.b, (-15.9, -11.6, -3.2, 3.2), .4), .12, .4)
    v.box((-16.3, -11.2), (-3.6, 3.6), (13.9, 14.35), cooler, w=.15); v.box((12.4, 15.4), (-1.5, 1.5), (13.9, 14.2), lambda c: (steel(WHITE * .9)(c), line(c, step(.6, .8, c.LN[:, 2]), rounded(c.a, c.b, (12.8, 15, -1.1, 1.1), .3), .14, .6)), w=.08, at=[hinge((12.4, 0, 14), ('y', -8)) if hit else np.eye(4)])
    for s in (1, -1):
        eye(v, put((26.4, s * 5.1, 5.0)), .62, v.lit(s)); eye(v, put((26.42, s * 3.7, 5.0)), .5, v.lit(s)); M = hinge((25, s * 6, 11), ('x', -s * 30)) if hit and s < 0 else np.eye(4); v.shape([[(25.0, s * 6.3, z), (25.5, s * 6.3, z), (26.3, s * 7.35, z), (25.9, s * 7.35, z)] for z in (10.6, 11.1)], dark(1.1), .03, at=M, fine=.5); v.box((25.8, 26.2), tuple(sorted((s * 6.75, s * 7.38))), (8.7, 11.1), lambda c: (c.lay(c.all, NIGHT * 1.6), c.lay(step(.6, .8, -c.LN[:, 0]), SKY)), at=[M], w=.06)
    rubber = lambda c: (dark(1.0)(c), line(c, 1., c.c - 2.1, .1, .5)); bar(v, 27.25, 7.2, (1.35, 2.85), .7, 1.9, rubber, hinge((26, -6, 2), ('x', 4)) if hit else None); bar(v, -27.25, 7.2, (1.35, 2.85), .2, 1.4, rubber); under(v, -25.5, 25.5, 6.2, 1.5, 4.4)
    wheels(v, mirrored([(x, 5.85, z) for x, z in axle]), 1.85, 1.9, DULL * 1.25, parts=False)

def double_decker(v, seed=81):
    """A bus with two decks whose upper one juts out over the bonnet. Below it the driver has a narrow cab on the right, and beside him there is an open step with a red floor, from the bonnet back to the saloon. An open platform at its back, two rows of windows, and between them a picture of the sea where others have an advertisement."""
    hit = v.hurt; red = rgb(226, 38, 18) * (.9 if hit else .97); main = lacquer(red, seed, .25, .4, 7.5, .1, .25); cream = rgb(240, 222, 178); axle = [(17.05, 3.3), (-19.4, 3.3)]; H, CAB, STEP, NOSE, FLOOR, DECK = 6.15, -.9, 4.5, 19.05, 9.15, 16.55          # half its width; the cab's inner wall; where the step begins and ends; its floor; the joint between the decks
    def picture(c, on, x0, x1, z0, z1):
        u, w = (c.a - x0) / (x1 - x0), (c.c - z0) / (z1 - z0); d = rounded(c.a, c.c, (x0, x1, z0, z1), .15); c.lay(on * step(.3, .2, d), cream); inside = on * step(.05, -.05, d); c.lay(inside, mix(rgb(250, 214, 130), rgb(84, 168, 222), step(.45, .95, w))); c.lay(inside * step(1.35, 1.2, np.hypot(c.a - x0 - 15.4, (c.c - z0 - 1.5))), rgb(255, 240, 170)); c.lay(inside * step(.43, .4, w), rgb(28, 112, 158)); c.lay(inside * step(.43, .4, w) * step(.1, .04, np.abs(np.sin(c.a * 1.1 + c.c * 9) * .5 + (c.c * 2.1 % 1) - .5)) * .7, rgb(168, 214, 230))
        c.lay(inside * step(.02, -.03, w - .34 * np.exp(-((u - .1) / .16) ** 2) - .06), rgb(238, 206, 138)); sail = lambda x, h: np.maximum(np.maximum(x - c.a, (c.a - x) / .62 + (c.c - z0 - 1.5) / h - 1), z0 + 1.5 - c.c); [c.lay(inside * step(.06, -.06, sail(x, h)), t) for x, h, t in ((x0 + 9, 1.9, WHITE * 1.05), (x0 + 19.5, 1.3, RED))]
        for x, lean, h in ((x0 + 2.3, .3, 2.3), (x0 + 4.0, -.2, 1.8)):
            k = np.clip((c.c - z0 - .5) / h, 0, 1); c.lay(inside * step(.16, .08, np.abs(c.a - x - lean * k ** 2 * 1.6)) * (c.c < z0 + .5 + h), rgb(104, 72, 44)); a, b = c.a - x - lean * 1.6, c.c - z0 - .5 - h; t = np.arctan2(b, a); c.lay(inside * step(.06, -.06, np.hypot(a, b * 1.25) - 1.15 * (.45 + .55 * np.abs(np.sin(t * 2.5 + .6)))) * (b > -.75), rgb(34, 116, 56))
        c.col = np.where((inside > .5)[:, None], c.col * 1.35, c.col)          # the toolbox takes half the light from what stands upright
    def lower(c):
        main(c); ahead, behind, beside, up = faces(c); left, right = beside * step(H - .2, H - .1, c.b), beside * step(H - .2, H - .1, -c.b); wall = left + right
        for i, x in enumerate((-19.7, -13.1, -6.5, .1, 6.7)):
            for on, k in ((left, 0), (right, 1)):
                if k == 0 and i > 3: continue
                x1 = x + (5.6 if i < 3 or k else 3.5); window(c, on, c.a, c.c, (x, x1, 10.8, 14.4), .45, 'gone' if hit and i in (0, 3 - k) else None, seed=i + 9 + k); line(c, on * (c.a > x) * (c.a < x1) * (c.c > 10.8) * (c.c < 14.4), c.c - 13.2, .08, .6)
        window(c, right, c.a, c.c, (13.1, 18.3, 10.2, 14.9), .5, seed=4); line(c, right * (c.c > 10.2) * (c.c < 14.9), c.a - 15.7, .12, .8); leaf_door(c, right, 12.7, 18.7, 7.4, 15.6, (13.4, 9.7), x=c.a)
        c.lay(wall * step(.05, -.05, rounded(c.a, c.c, (-28.9, -22.6, 4.9, 15.0), .6)), NIGHT); c.lay(wall * step(.16, .08, np.abs(c.a + 23.9)) * band(4.9, 14.9, c.c, .1), cream); c.lay(wall * band(4.9, 5.5, c.c, .05) * (c.a < -22.7) * (c.a > -28.9), TAR * 2.4)
        line(c, wall, c.c - 9.7, .1, .35); c.lay(wall * band(9.25, 9.5, c.c, .04) * (1 - left * (c.a > STEP - .2)), cream); arches(c, wall, axle, 3.7)
        cab = ahead * (c.a > NOSE - .5); d = rounded(c.b, c.c, (.55 - H, CAB - .5, 9.9, 15.9), .5); c.lay(cab * step(.34, .24, d), cream); window(c, cab, c.b, c.c, (.55 - H, CAB - .5, 9.9, 15.9), .5, [(.1, .1, .6)] if hit else None, seed=7, wide=1.4)          # the driver's windscreen
        # what one sees in the notch: the side window of the cab, and where the step ends the door of the saloon
        inner = beside * (1 - wall); d = rounded(c.a, c.c, (STEP + 5.6, NOSE - .7, 10.2, 15.7), .5); c.lay(inner * step(.3, .2, d), cream); window(c, inner, c.a, c.c, (STEP + 5.6, NOSE - .7, 10.2, 15.7), .5, 'gone' if hit else None, seed=2, wide=1.6); c.lay(inner * .25 * step(STEP + 5, STEP, c.a), NIGHT)
        end = ahead * (1 - step(NOSE - .6, NOSE - .5, c.a)); d = rounded(c.b, c.c, (CAB + 1.2, H - .75, FLOOR + .3, 15.9), .4); c.lay(end * step(.32, .22, d), cream); window(c, end, c.b, c.c, (CAB + 1.2, H - .75, FLOOR + .3, 15.9), .4, seed=3, shine=.6); c.lay(end * step(.16, .08, np.abs(c.b - 3.1)) * band(FLOOR + .3, 15.9, c.c, .05), cream * .8)
        floor = up * band(FLOOR - .6, FLOOR + .6, c.c, .1); c.lay(floor, red * 1.1); c.lay(floor * .45 * step(.3, .15, np.abs((c.b / 1.15) % 1 - .5)), red * .62); c.lay(floor * step(.1, 0, H - .5 - c.b) * .8, cream)
        window(c, behind, c.b, c.c, (-4, 4, 11, 14.3), .5, seed=13); [spot(c, behind, rounded(np.abs(c.b), c.c, (4.7, 5.5, z - .5, z + .5), .2), t) for z, t in ((8.3, RED * 1.3), (6.9, AMBER))]; line(c, behind, rounded(c.b, c.c, (-3.9, 3.9, 4.6, 10.4), .3), .1, .4)
    X0, foot = -29.5, 3.7; under_ = [(NOSE, 7.0), *[(x + q, z) for x in (17.05, -19.4) for q, z in ((3.9, foot), (3.15, 5.8), (1.55, 7.2), (-1.55, 7.2), (-3.15, 5.8), (-3.9, foot))][2:], (X0, foot)]          # its lower edge, from ahead to behind
    left = under_ + [(X0 + .15, DECK), (STEP, DECK), (STEP, FLOOR), (NOSE, FLOOR)]; right = under_ + [(X0 + .15, DECK), (NOSE, DECK)]; n, m = len(under_), len(left); P = [(x, H, z) for x, z in left] + [(x, -H, z) for x, z in right] + [(STEP, CAB, DECK), (STEP, CAB, FLOOR), (NOSE, CAB, FLOOR), (NOSE, CAB, DECK)]; A, B, C, D = range(len(P) - 4, len(P)); bl, sl, fl, nl = n, n + 1, n + 2, n + 3; br, nr = m + n, m + n + 1
    v.add(carved(P, [list(range(m)), list(range(m, m + len(right)))] + [(i, i + 1, m + i + 1, m + i) for i in range(n)] + [(bl, sl, A, D, nr, br), (sl, fl, B, A), (A, B, C, D), (fl, nl, C, B), (nl, 0, m, nr, D, C)], .25), lower)
    def upper(c):
        main(c); ahead, behind, beside, up = faces(c); wall = step(.5, .75, np.abs(c.LN[:, 1])) * (c.c < 24.8); c.lay(wall * band(20.3, 20.65, c.c, .05), cream); c.lay(step(24.9, 25.2, c.c) * .05, WHITE)
        for i, x in enumerate((-27.2, -20.9, -14.3, -7.7, -1.1, 5.5, 12.1)): window(c, wall, c.a, c.c, (x, x + 5.6, 21.1, 24.3), .45, 'gone' if hit and i in (1, 4, 5) else None, seed=i); line(c, wall * (c.a > x) * (c.a < x + 5.6) * (c.c > 21.1) * (c.c < 24.3), c.c - 23.2, .08, .6)
        picture(c, wall, -20.6, 4.2, 17.0, 20.0); face_ = step(.5, .7, c.LN[:, 0]) * (c.c < 24.8); sign = rounded(c.b, c.c, (-3, 3, 17.3, 19.8), .3)
        for s in (1, -1): window(c, face_, c.b, c.c, (min(s * .2, s * 5.3), max(s * .2, s * 5.3), 21.1, 24.2), .5, 'gone' if hit and s < 0 else None, seed=5 + s, wide=1.4)
        c.lay(face_ * band(20.3, 20.65, c.c, .05), cream); c.lay(face_ * step(.1, 0, sign), NIGHT); c.lay(face_ * step(-.25, -.32, sign), rgb(36, 40, 44)); c.lay(face_ * step(-.5, -.57, sign) * band(18.35, 18.75, c.c, .04), rgb(250, 214, 90))
        rear = behind * (c.c < 24.8); window(c, rear, c.b, c.c, (-4.3, 4.3, 21.1, 24.1), .6, seed=12); c.lay(rear * step(.05, -.05, rounded(c.b, c.c, (-2.4, 2.4, 17.4, 19.2), .2)), NIGHT); c.lay(rear * band(20.3, 20.65, c.c, .05), cream)
        top = step(.75, .95, c.LN[:, 2]); [line(c, step(.3, .6, c.LN[:, 2]), c.a - x, .14, .35) for x in (-21, -11, -1, 9)]; c.lay(top * .12 * step(.2, .8, cloud(c.L * V(.3, 1, 1), .2, seed + 3, 2)), WHITE)
    v.shape([[(x1, y, z), (x0, y, z), (x0, -y, z), (x1, -y, z)] for x0, x1, y, z in ((X0 + .15, NOSE + .05, H, DECK - .05), (X0 + .35, 18.75, H, 24.75), (X0 + 1.0, 18.1, 5.6, 26.05), (X0 + 3.0, 16.0, 4.3, 26.95))], upper, .3)
    v.box((X0 + .05, NOSE + .15), (-H - .08, H + .08), (DECK - .22, DECK + .22), lambda c: (c.lay(c.all, cream), c.lay(.3 * step(.5, .66, cloud(c.L, .5, seed + 5, 2)), DUST), np.maximum(c.bare, 1, out=c.bare)), w=0, fine=.8)          # the belt between the decks, a ledge of its own
    # the bonnet is as broad as the bus: a crown in the middle, a mudguard at each side, and between them the grille
    lid_ = hinge((19, 0, 9), ('y', -9), ('z', 3)) if hit else None
    def crown(c): main(c); up = step(.5, .8, c.LN[:, 2]); line(c, up, c.b, .14, .4); line(c, up, np.abs(c.b) - 2.9, .12, .5); c.lay(up * .1, WHITE)
    v.hull([(18.9, 6.5), (18.9, 9.45), (19.6, 9.4), (23.6, 8.35), (24.3, 7.7), (24.4, 6.5)], [3.9, 3.8, 3.75, 3.3, 3.1, 3.1], crown, w=.45, at=lid_)
    if hit: v.tongues((8.5, -1.2, 26.9), 2.5, main, 4); v.tongues((-18, 1.8, 26.9), 1.5, main, 5); v.box((18.9, 24), (-3.2, 3.2), (5, 7.6), lambda c: (c.lay(c.all, NIGHT), c.lay(step(.5, .66, cloud(c.L, .7, 3, 2)), TAR * 1.5)), w=.05)
    def wing(c): main(c); beside = step(.45, .7, np.abs(c.LN[:, 1])); arches(c, beside, axle[:1], 3.75); line(c, step(.4, .7, c.LN[:, 2]), c.a - 19.05, .12, .5)
    v.hull([(13.2, 3.7), (13.2, 7.6), (18.9, 9.1), (21.6, 8.75), (23.6, 7.9), (24.5, 6.6), (24.6, 3.5), (21.2, 3.5), (20.2, 5.8), (18.6, 7.0), (15.5, 7.0), (13.9, 5.8)], (2.7, 6.2), wing, both=True, w=.4)
    def grille(c): steel(SILVER * .95, .3)(c); ahead = step(.5, .8, c.LN[:, 0]); slats(c, ahead, c.b, c.c, (-2.2, 2.2, 3.9, 7.2), 11, NIGHT * 3, SILVER * .95, .6, r=.6); c.lay(ahead * step(.16, .08, np.abs(c.b)), SILVER * 1.2)
    v.box((24.0, 24.72), (-2.7, 2.7), (3.4, 7.7), grille, w=.3)
    for s in (1, -1): eye(v, put((24.55, s * 4.4, 5.95)), .8, v.lit(s), pod=.6, shell=main)
    bar(v, 24.85, 6.1, (2.3, 3.3), .5, 1.2, lambda c: steel(SILVER * .9, .4)(c), hinge((24, 5, 3), ('x', 6)) if hit else None); under(v, -29, 18.9, 5.2, 2.7, 7.3); under(v, 18.8, 23.4, 3.0, 2.7, 6.4); v.box((-29.6, -22.8), (-6.1, 6.1), (3.3, 4.2), dark(1.3), w=.08, fine=.6)
    wheels(v, mirrored([(x, 4.9, z) for x, z in axle]), 3.1, 2.3, rgb(112, 120, 110), parts=False, cols=14)

def field_lorry(v, colour, cloth_, seed=91, wreck=False, lean=NOTHING):
    """A lorry of a former army: a narrow bonnet between flat mudguards, a low cab, a pipe that stands at its right, and a bed under canvas on five hoops. wreck: shot down: its bed has broken down at the right behind, the canvas is burst open there, the pipe is bent over."""
    main = lacquer(colour, seed, .5, .5, 5.5, .2, .3, .1); hit = v.hurt; Y = -.2
    v.lean = lean @ v.sag() @ put((0, Y, 0))
    def cabin(c):
        main(c); ahead, behind, beside, up = faces(c); slope = step(.45, .65, c.LN[:, 0]); leaf_door(c, beside, 5.7, 10.2, 4.9, 11.0, (6.4, 7.9)); window(c, beside, c.a, c.c, (6.1, 9.9, 8.6, 10.7), .35, 'gone' if hit else None, seed=2)
        for s in (1, -1): window(c, slope, c.b, c.c, (min(s * .25, s * 4.3), max(s * .25, s * 4.3), 8.9, 10.75), .35, 'gone' if hit and (s < 0 or wreck) else None, seed=4 + s, wide=1.3)
        line(c, up, rounded(c.a, c.b, (5.9, 8.9, -3.6, 3.6), .4), .12, .5); star(c, beside * 0, c.a, c.c, 1)
    v.add(tapered([(5, 4.6), (5, 11), (5.5, 11.6), (9.5, 11.6), (10, 11.2), (10.7, 8.5), (10.7, 4.6)], [(4.6, 5.4), (8.5, 5.3), (11.0, 5.13), (11.6, 4.9)], .25), cabin)
    def sign(c, on, u, w, r):
        q = np.hypot(u, w); c.lay(on * step(r, r - .1, q), WHITE); k = np.min([np.abs(u * np.cos(t) + w * np.sin(t)) for t in (0, np.pi / 3, -np.pi / 3)], 0); c.lay(on * step(r * .78, r * .7, q) * step(.17 * r, .11 * r, k), colour * .8)          # a white wheel with six spokes, and nobody's star
        if hit:          # it stays what one knows the lorry by: three scratches, and soot over one edge alone
            sooty = step(.35, 1.0, (.8 * w - .6 * u) / r + .5 * (cloud(c.L, 1.1, 12, 3) - .5)); inside = on * step(r, r - .1, q)
            for at, lean, long in ((-.5, .5, .8), (.35, .7, .6), (.75, .35, .4)): c.lay(inside * step(.13, .05, np.abs(u - at * r - lean * w)) * (np.abs(w) < long * r), colour * .9)
            c.lay(inside * sooty * .8, NIGHT); c.spared = np.maximum(getattr(c, 'spared', 0), on * step(r + .35, r, q) * (1 - .7 * sooty))
    def bonnet(c): main(c); ahead, behind, beside, up = faces(c); line(c, up, np.abs(c.b) - 3, .12, .55); line(c, beside, c.c - 7.2, .1, .5); slats(c, beside, c.a, c.c, (12, 15.6, 5.9, 6.9), 7, colour * .9, share=.5); sign(c, up, c.a - 14, c.b, 1.95)
    v.hull([(10.5, 5), (10.5, 8.7), (11.3, 8.7), (16.8, 7.9), (17.4, 7.4), (17.5, 5)], [4.2, 4.1, 4.1, 3.6, 3.5, 3.5], bonnet, w=.35, at=hinge((10.6, 0, 8.4), ('y', -13), ('z', 4)) if hit else None)
    if hit: v.box((10.6, 17.3), (-3.4, 3.4), (4.6, 7.4), lambda c: (c.lay(c.all, NIGHT), c.lay(step(.5, .66, cloud(c.L, .7, 3, 2)), TAR * 1.5)), w=.05)
    def wing(c): main(c); beside = step(.5, .8, np.abs(c.LN[:, 1])); c.lay(beside * .2, NIGHT)
    for s in (1, -1): v.hull([(10.2, 4.9), (11.3, 6.0), (16.4, 6.1), (17.9, 5.3), (18, 4.7), (16.2, 5.5), (11.6, 5.4), (10.4, 4.4)], (3.4, 5.3 if wreck and s > 0 else 7.0), wing, at=[(np.eye(4) if s > 0 else FLIP) @ (hinge((11, 3.5, 5), ('x', 15 if wreck else -9)) if hit and s > 0 else np.eye(4))], w=.1)
    def grille(c): steel(colour * .9, .3)(c); ahead = step(.5, .8, c.LN[:, 0]); slats(c, ahead, c.c, c.b, (4.3, 7.0, -3.1, 3.1), 7, colour * 1.5, share=.5)
    v.box((17.2, 17.75), (-3.5, 3.5), (3.9, 7.4), grille, w=.12); 
    for s in (1, -1):          # the lamps stand free on two stalks beside the bonnet, where the game's beams begin; on the wreck one is left, and it looks up into the air
        lit, at = not (wreck and s > 0), (16.9, 4.3 if s > 0 else -4.8, 6.8 if wreck else 7.8); turn = turned(('y', -32), ('z', 16)) if wreck and lit else turned(('y', 24), ('z', -12)) if wreck else turned(('y', 12), ('z', 5)) if hit and s > 0 else None; eye(v, np.linalg.inv(v.lean) @ put(at, turn), .74, 'lit' if lit else 'dead', pod=1.35, shell=main); v.box((16.0, 16.5), (s * 4.45 - .25, s * 4.45 + .25), (5.6, 7.3), dark(1.2), w=0, fine=.4)
    bar(v, 18.65, 7.1, (3.2, 4.4), .2, .9, lambda c: (steel(colour * 1.1, .5)(c), zebra(c, step(.5, .8, c.LN[:, 0]) * step(5.0, 5.1, np.abs(c.b)), c.b + c.c, WHITE, TAR, .9)), hinge((18, 5, 4), ('x', 3.5 if wreck else 8)) if hit else None)
    if wreck: chimney(v, 10.6, -6.2, 5, 8.6, 9.2, .6, .3, turned(('x', 9))); v.tube([(10.6, -6.85, 8.8), (10.7, -7.1, 10.2), (11.2, -7.5, 11.2), (12.5, -8.0, 11.55), (14.0, -8.5, 11.0)], .33, lambda c: (steel(SILVER * 1.1, .3)(c), c.lay(step(12.2, 13.6, c.a), SOOT)), 6, fine=.9)
    else: chimney(v, 10.6, -6.2, 5, 9.6, 14.1, .6, .3, turned(('y', -9)) if hit else None)
    mirror(v, 10.1, 5.5, 8.7, 10.6, .9, .4); frame(v, -15.9, 17.4, 2.2, 3.1, 4.9); axles(v, (-11.6, -6.02, 13.93), 5, 2.48)
    drum_tank(v, .6, 4.6, 5.3, 3.5, 1.3, lacquer(colour, 5), False); v.box((-1.5, -.9), (2.1, 4.5), (3.6, 4.5), dark(), both=True, w=0, fine=.3); v.box((2.3, 2.9), (2.1, 4.9), (3.4, 4.3), dark(), both=True, w=0, fine=.3); v.box((-2.6, .1), (4.2, 6.6), (2.4, 4.9), lambda c: (main(c), line(c, step(.5, .8, np.abs(c.LN[:, 1])), rounded(c.a, c.c, (-2.2, -.3, 2.8, 4.6), .2), .1, .6)), both=True, w=.1)
    if wreck: v.lean = hinge((4.4, 3.5, 5), ('x', 9.5), ('y', -5.5)) @ v.sag() @ put((0, Y, 0))
    def side(c): main(c); beside = step(.5, .8, np.abs(c.LN[:, 1])); line(c, beside, np.abs(c.a / 4.1 % 1 - .5) * 4.1, .13, .5); line(c, beside, c.c - 5.9, .1, .4); behind = step(.5, .8, -c.LN[:, 0]); line(c, behind, np.abs(np.abs(c.b) - 2.4), .12, .5); dot(c, behind, np.abs(c.b), c.c, (6.2, 5.7), .4, RED * 1.2); wreck and c.lay(step(.5, .8, c.LN[:, 2]), NIGHT * .7)
    v.box((-16.3, 4.4), (-7.25, 7.25), (5.0, 7.7), side, w=.15)
    xs = np.linspace(-16.35, 4.5, 13); fall = lambda x: (.0 if not hit else 2.0 * np.exp(-((x + 9.8) / 2.6) ** 2)); EAVE, TOP = 12.3, 14.2          # upright walls, an edge, and over it a flat arch: a heavy square box and no barrel
    across = [(-7.3, 7.0), (-7.38, 9.6), (-7.25, EAVE), (-5.1, 13.25), (-2.6, 13.95), (0, TOP), (2.6, 13.95), (5.1, 13.25), (7.25, EAVE), (7.38, 9.6), (7.3, 7.0)]; burst = [.1, .3, 1.7, .7, 2.6, 1.0, 2.9, .6, 1.5, .4, 0]          # how far the canvas of the wreck is torn in behind, point by point
    net = np.array([[(x, y * (1 + .008 * (i % 2)) if z < EAVE else y, z - (.22 * (i % 3 != 0) + fall(x)) * np.clip((z - 11.5) / 2, 0, 1)) for y, z in across] for i, x in enumerate(xs)])
    if wreck: net[0, :, 0] += burst; net[1, :, 0] += .5 * np.array(burst)
    pale, tan, deep = mix(cloth_, rgb(250, 232, 190), .62), mix(cloth_, rgb(140, 92, 48), .55), mix(cloth_, rgb(92, 62, 36), .72)
    waves = [(-14.3, 1.5, 6.6, .3), (-10.1, 2.3, 5.0, -.6), (-5.2, 1.3, 6.3, .5), (-1.3, 1.9, 4.6, -.4), (3.3, 1.1, 6.0, .2)]          # broad and unlike each other: where, half as broad, how far to both sides, and where its middle is
    def canvas(c):
        kit.cloth(c, pale); up = step(.3, .55, c.LN[:, 2]); wander = 1.7 * (cloud(c.L * V(.5, 1, 1), .3, seed + 2, 2) - .5) + .5 * (cloud(c.L, .9, seed + 3, 2) - .5)
        for i, (x, half, long, y) in enumerate(waves): d = np.hypot(np.maximum(np.abs(c.b - y) - long + 2.2, 0) / 2.2, (c.a - x + wander * 1.5 + .5 * np.cos(c.b * .45 + 2 * i)) / half); c.lay(up * .8 * step(1.3, .6, d), tan if i % 2 else mix(tan, deep, .25)); c.lay(up * .5 * step(.8, .1, d + .4 * (cloud(c.L * V(1, .5, 1), .7, seed + 31, 2) - .5)), deep)
        c.lay((1 - up), mix(tan, deep, .05) * 1.12); c.lay((1 - up) * .5 * step(.44, .6, cloud(c.L * V(.9, 1, .22), .55, seed + 7, 3)), deep); c.lay((1 - up) * .5 * step(.56, .68, cloud(c.L * V(.7, 1, .5), .5, seed + 9, 3)), mix(tan, pale, .6))
        eave = np.abs(c.c - EAVE); c.lay(.55 * np.exp(-(eave / .22) ** 2) * (np.abs(c.b) > 6), pale * 1.05); c.lay(.5 * step(8.6, 7.2, c.c), cloth_ * .4); hoop = np.abs(((c.a + 16.35) / 5.21 + .5) % 1 - .5) * 5.21; c.lay(.3 * step(.3, .08, hoop), deep)
        beside = step(.5, .8, np.abs(c.LN[:, 1])); fold = np.abs((c.a / 1.74) % 1 - .5) * 2; rope = np.abs(c.c - 7.6 - 1.1 * fold); c.lay(beside * step(.13, .05, rope), rgb(214, 190, 140)); c.lay(beside * .5 * step(.2, .05, 1 - fold) * step(10.8, 8.4, c.c), deep * .7)
        if wreck: torn_ = c.a + 16.35 - np.interp(c.b, [q[1] for q in net[0]], burst) + 1.4 * (cloud(c.L, 1., 31, 3) - .5); c.lay(step(3.4, .6, torn_) * .7, rgb(66, 44, 26)); c.lay(step(1.5, .3, torn_), NIGHT)
        if hit:
            for n, p in enumerate([(-11, 2.5, 3.2, 1.9), (-3.4, -3.6, 2.6, 1.5)] + [(1.4, 1, 2.2, 1.6)] * wreck): d = rag(c.a, c.b, p[:2], p[2], p[3], 20 * n - 15, 5 + n); k = up; c.lay(k * step(1.3, .1, d) * .75, rgb(66, 44, 26)); c.lay(k * step(.35, .1, d), NIGHT); c.lay(k * step(.05, -.1, d), NIGHT * .5)
    v.add([skin_of(net[:, 2:9], (0, 0, 1)), skin_of(net[:, :3], (0, -1, 0)), skin_of(net[:, 8:], (0, 1, 0))], canvas)
    def end(c): kit.cloth(c, mix(tan, deep, .05) * 1.12); c.lay(.45 * step(.45, .62, cloud(c.L * V(1, .9, .22), .55, seed + 9, 3)), deep); c.lay(.45 * step(.58, .7, cloud(c.L * V(1, .7, .5), .5, seed + 19, 3)), mix(tan, pale, .6)); line(c, 1., np.abs(c.b) - 2.6, .2, .5); k = np.interp(np.abs(c.b), *zip(*[(y, z) for y, z in across if y >= 0][:4])) - c.c; c.lay(.5 * step(.4, .1, k), pale); c.lay(.5 * step(8.4, 7.2, c.c), deep * .6)
    if wreck:          # one sees into it: canvas from within, black with smoke, and the rags that hang from its edge
        sh = soft((net[:5] - (0, 0, 8)) * (1, .985, .985) + (0, 0, 7.95))[0]; v.add([Sheet(sh.at, -sh.normal, sh.flat, sh.tri, sh.edge), face(net[4] * (1, .97, 1) - (0, 0, .25), V(-1, 0, 0))], lambda c: (c.lay(c.all, NIGHT * .6), c.lay(.6 * step(-13.6, -16, c.a) * step(.4, .6, cloud(c.L, .7, 33, 3)), cloth_ * .4), np.subtract(c.lies, 1, out=c.lies)))
        for a, b, tip in (((-16.1, -6.6, 12.5), (-15.2, -4.0, 13.5), (-16.9, -5.9, 8.8)), ((-15.1, 3.1, 13.7), (-16.0, 5.6, 13.0), (-16.6, 4.3, 10.3))): v.shape([[a, b, tip], [tuple(V(*q) + V(-.12, 0, .05)) for q in (a, b, tip)]], lambda c, tip=tip: (kit.cloth(c, cloth_ * .75), c.lay(step(2.2, .6, np.linalg.norm(c.L - V(*tip), axis=1)) * .85, NIGHT)), .02)
    for x, s in ((-16.33, -1), (4.48, 1))[wreck:]: v.add([face(np.array([(x, y, z) for y, z in across])[::-s], V(s, 0, 0))], end)
    v.lean = v.sag()


# ---------------------------------------------------------------- the lorry with poison
def slopecab(v, colour, seed=51):
    """The cab of a newer lorry: windscreen and bonnet fall away in two slopes, a wide grille between two square lamps, a broad pale bumper. Its front axle lies at 8.4."""
    main = lacquer(colour, seed, .4, .5, 5.5, .25, .3)
    def cabin(c):
        main(c); ahead, behind, beside, up = faces(c); slope = step(.6, .7, c.LN[:, 0]) * (c.c > 8.9); hood = step(.3, .4, c.LN[:, 0]) * (1 - slope) * step(.5, .7, c.LN[:, 2])
        leaf_door(c, beside, 2.1, 7.3, 4.4, 12.1, (3., 7.9)); window(c, beside, c.a + .55 * (c.c - 9.2) * (c.a > 5.6), c.c, (2.5, 7.4, 9., 11.8), .4, 'gone' if v.hurt else None, seed=3); c.lay(beside * step(3.45, 3.3, np.hypot(c.a - 8.4, c.c - 2.65)), NIGHT); line(c, beside, np.hypot(c.a - 8.4, c.c - 2.65) - 3.7, .1, .5)
        window(c, slope, c.b, c.c, (-5.1, 5.1, 9.5, 11.95), .45, 'gone' if v.hurt else None, seed=5, wide=1.6, shine=.6); line(c, slope, c.b, .1, .6)
        line(c, hood, np.abs(c.b) - 4.4, .12, .6); [c.lay(hood * step(.05, -.05, rounded(c.a, np.abs(c.b), (x, x + .45, .5, 3.3), .15)), SILVER * 1.15) for x in (11.2, 12.2)]; line(c, up, np.abs(c.b) - 3.8, .12, .4)
        nose = ahead * (c.c < 7.3); slats(c, nose, c.c, c.b, (4.7, 6.7, -3.2, 3.2), 5, SILVER * .9, share=.5); c.lay(nose * step(.1, 0, rounded(np.abs(c.b), c.c, (3.55, 5.3, 5., 6.7), .2)), NIGHT); c.lay(nose * step(-.15, -.25, rounded(np.abs(c.b), c.c, (3.55, 5.3, 5., 6.7), .2)) * (1. if not v.hurt else (c.b > 0)), rgb(250, 238, 190) * 1.25, .3)
    v.add(tapered([(.2, 3.3), (.2, 12.1), (.9, 12.75), (6.5, 12.75), (7.5, 12.2), (10.3, 9.1), (13.2, 7.6), (13.8, 6.9), (13.8, 3.3)], [(3.3, 6.35), (9.1, 6.3), (12.1, 5.7), (12.75, 5.2)], .3, (10.3, 13.8, 5.7)), cabin)
    v.box((5.6, 6.1), (-4.6, 4.6), (12.7, 13.05), lambda c: (main(c), c.lay(step(.5, .8, c.LN[:, 0]) * (np.abs(np.abs(c.b) - 2.3) < 1.1), AMBER)), w=.06, fine=.7)
    def pale(c): steel(SILVER * 1.25, .35, 8)(c); line(c, 1., c.c - 3.5, .12, .5); c.lay(step(.5, .7, c.LN[:, 0]) * step(.05, -.05, rounded(c.b, c.c, (-1.5, 1.5, 2.8, 3.3), .1)), TAR)
    bar(v, 14.9, 7.7, (2.5, 4.5), 1.1, 1.7, pale, hinge((13.5, 6, 3.4), ('x', -5), ('z', 4)) if v.hurt else None, w=.2); mirror(v, 7.6, 6.2, 9.2, 11.6, .9, .4)
    frame(v, -17.4, 13.6, 2.4, 2.9, 4.7); axles(v, (-12.7, 8.4), 5.6, 2.65); v.box((-7.6, -2.2), (4.2, 7.), (2.4, 5.), lambda c: (main(c), line(c, step(.5, .8, np.abs(c.LN[:, 1])), rounded(c.a, c.c, (-7.1, -2.7, 2.8, 4.7), .2), .12, .6)), both=True, w=.12); chimney(v, .75, 6.9, 4.5, 11.5, 15.4, .6, .36, turned(('x', -7), ('y', -5)) if v.hurt else None)

DRUM = 2.33, 4.28          # how thick and how long a drum is
def drums(v, at, rows=4, seed=1, burnt=0.):
    """Drums one behind the other along X from `at` on: pale steel, each of another tone, with a belt in poisonous yellow-green."""
    r, long = DRUM; tones = rgb(196, 200, 206), rgb(184, 200, 206), rgb(212, 208, 190), rgb(190, 192, 204); path = [(0, 0)]
    for i in range(rows): x = i * long; path += [(x + .02, r * .84), (x + .16, r), (x + long - .16, r), (x + long - .02, r * .84)]
    def skin(c):
        n = np.clip((c.a / long).astype(int), 0, rows - 1); t = c.a - n * long; c.lay(c.all, np.array(tones)[(n * 3 + seed) % 4] * (.9 + .2 * cloud(c.L, .5, seed, 2))[:, None], .5); end = step(.6, .8, np.abs(c.LN[:, 0])); q = np.hypot(c.b, c.c)
        c.lay((1 - end) * band(1.82, 2.5, t, .05) * .85, rgb(178, 188, 72)); [line(c, 1 - end, t - x, .1, .5) for x in (1.2, 3.1)]; line(c, end, q - r * .74, .12, .6); c.lay(end * step(.3, .22, np.hypot(c.b - 1.1, c.c)), TAR); c.lay((1 - end) * step(.16, .06, np.minimum(t, long - t)), TAR)
        if burnt: c.lay(min(1, burnt * 1.2) * step(.36, .54, cloud(c.P, .4, seed + 5, 3)), rgb(46, 46, 50))
    v.round(path + [(rows * long, 0)], at if np.shape(at) == (4, 4) else put(at), skin, 11, w=0)
def poison_bed(v, colour, team, wreck=False):
    """A flat bed with a low rim, and on each side two rails between posts, in the colour of whoever owns it."""
    main = lacquer(colour, 57, .5, .5, 5.5, .2, .3, .1); x0, x1 = -18., -.5
    def side(c): main(c); ahead, behind, beside, up = faces(c); line(c, beside, (c.a / 4.3 % 1 - .5) * 4.3, .12, .5); line(c, beside + behind, c.c - 6.9, .1, .5); dot(c, behind, np.abs(c.b), c.c, (6.1, 5.9), .42, RED * 1.25); dot(c, behind, np.abs(c.b), c.c, (4.9, 5.9), .32, AMBER); spot(c, behind, rounded(c.b, c.c, (-1.1, 1.1, 5.5, 6.3), .08), WHITE, .85)
    v.box((x0, x1), (-7.1, 7.1), (4.9, 6.5), side, w=.12); v.box((x0 + .2, x1 - .2), (-6.9, 6.9), (6.4, 6.62), lambda c: weathered_planks(c, c.b, 1.3, 5), w=0); rim = lambda c: (main(c), c.lay(.4 * step(.5, .65, cloud(c.L, .6, 9, 3)), TAR))
    v.box((x0, x1), (6.8, 7.25), (6.4, 7.5), rim, both=True, w=.08); v.box((x0, x0 + .4), (-6.8, 6.8), (6.4, 7.5), rim, w=.08); v.box((x1 - .4, x1), (-6.8, 6.8), (6.4, 13.), rim, w=.08)
    for s in (1, -1):
        M = hinge((x0, 7. * s, 7.2), ('x', -62 if wreck else -7), ('z', 2)) if v.hurt and s > 0 else np.eye(4)
        v.on('CHASSIS'); v.box((-.28, .28), (-.2, .2), (7.2, 13.7), flat(TAR * 1.7), at=[M @ put((x, 7. * s, 0)) for x in np.linspace(x0 + .6, x1 - .8, 4)], w=.03, fine=.6)
        if not wreck: v.on('HOUSECOLOR01')
        for k, z in enumerate((9.1, 11.9)): N = M @ (hinge((x1, 7 * s, z), ('y', -6)) if v.hurt and k and s < 0 else np.eye(4)); v.box((x0 + .1, x1 - .1), (7.1 * s - .2, 7.1 * s + .2), (z, z + 1.25), team if not wreck else rim, at=[N], w=.06)
