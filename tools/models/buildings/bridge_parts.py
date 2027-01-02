# What the bridges are made with that a map lays like roads (docs/buildings.md, "Bridges"). Such a bridge is a file with three pieces that have names, `bridge_left`, `bridge_span` and `bridge_right`: the page lays as many spans as fit between both ends,
# a little longer or shorter than they are here. So a piece begins just where the one before it ends, and all that lies over a joint comes again after each span: `loop` lays places along the bridge on a ring that is as long as one span.
# X goes along the bridge, units drive at the height 0 over all its width, also over its pavements: nothing between the parapets may stand out of it by more than a hand.
import json, struct
from buildings.kit import *

LEFT_, SPAN, RIGHT = 'bridge_left', 'bridge_span', 'bridge_right'


class Bridge(Building):
    """ends: where its four joints lie along X: the left bank, the first joint, the next one, the right bank. size: below 1 for a large one, whose picture gets no more than 4 points a unit."""
    def __init__(b, coat, ends, state='whole', pages=2, size=1., names=(LEFT_, SPAN, RIGHT)): super().__init__(coat, state, pages=pages); b.size, b.names = size, names; b.ends = ends; b.long = ends[2] - ends[1]; b.casts_of, b.scars, b.tears, b.kind, b.mesh = [], [], [], None, (17., .42); b.look |= dict(dusty=0.)
    def add(b, *a, fine=1., **k): super().add(*a, fine=fine * b.size, **k)
    def loop(b, c, high=1.):
        """The places of a canvas where the picture comes again after each span: for `cloud` and `noise`"""
        return b.around(c.x, c.y, c.z * high)
    def around(b, x, y, z=0.):
        r = b.long / 2 / np.pi; a = (x - b.ends[1]) / r; return np.stack([r * np.cos(a), y + 2.3 * z, r * np.sin(a) + z * .2], -1)
    def turn(b, x, wide):
        """Which plank or stone of this width lies at x, counted within one span, and where in it, 0 to 1. wide has to go into a span without rest: `even`."""
        q = (x - b.ends[1]) / wide; n = np.floor(q); return n % round(b.long / wide), q - n
    def even(b, wide): return b.long / max(1, round(b.long / wide))
    def pieces_(b):
        """(name, from, to) of each"""
        return [(n, b.ends[i], b.ends[i + 1]) for i, n in enumerate(b.names)]
    def cast_(b, piece, plan, z):
        """A simple body for the shadow of this piece"""
        b.casts(plan, z); b.casts_of.append(piece)
    def wound(b, mid, half, kind='planks'):
        """Where a damaged one was hit. Each span is the same as the next, so what one counts is kept small and off any line, one large and one small crater on a span and another one at each end, and what one sees from afar goes on over the joints: burnt fields, and torn planks or a net of cracks (`hit`)."""
        e, L, k = b.ends, b.long, half / 68; a = e[1]; b.kind, b.across = kind, (mid, half)
        if kind == 'net': b.scars = [(e[0] + .60 * (e[1] - e[0]), mid + 31 * k, 5., 3), (e[-1] - .48 * (e[-1] - e[-2]), mid - 24 * k, 4.2, 11)]; return       # concrete keeps its grey: what one reads from above are black cracks, sharp and across the whole way, as in the game's
        if kind == 'snow': b.scars = [(e[0] + .56 * (e[1] - e[0]), mid + 24 * k, 8., 3), (e[-1] - .40 * (e[-1] - e[-2]), mid - 19 * k, 6.5, 11)]; return         # snow shows each of them from afar, and each span would have the same: so there is one before each bank, and along the spans only soot that was trodden into it
        b.scars = [(e[0] + .60 * (e[1] - e[0]), mid + 31 * k, 9., 3), (a + .83 * L, mid + 36 * k, 4.2, 8), (e[-1] - .48 * (e[-1] - e[-2]), mid - 24 * k, 7., 11)]
    def hit(b, c, flat=True, pale=None):
        """Burns, craters, torn planks or cracks, over all other paint. flat: of the way itself; else of what stands beside it or under it"""
        if flat and b.kind == 'snow': P = b.loop(c); fine = cloud(P * V(.5, 1, .5), 1.1, 94, 2); k = np.clip(.44 * step(.38, .74, .72 * cloud(P * V(.6, 1, .6), .045, 91, 3) + .28 * cloud(P * V(.7, 1, .7), .2, 92, 3)) * (.45 + 1.1 * fine), 0, .6); c.col = c.col * (1 - k[:, None] * V(.60, .64, .70)); c.lies -= .55 * k
        elif flat and b.kind: P = b.loop(c); wood = b.kind == 'planks'; k = step(.42, .74, cloud(P * (V(.9, .40, .9) if wood else V(.75, 1, .75)), .06, 91, 3) + (.34 if wood else .10) * (cloud(P * V(1, .10, 1), .8, 92, 2) - .5)); c.col = c.col * (1 - (.36 if wood else .07) * k)[:, None]; c.lies -= (.6 if wood else .1) * k; torn(b, c) if wood else net(b, c, *b.mesh)
        for x, y, r, k in b.scars:
            on = [(a, e) for a, e in zip(b.ends, b.ends[1:]) if a <= x < e][0]; alone = np.minimum(np.where(on[0] > b.ends[0] + 1, c.x - on[0], 99), np.where(on[1] < b.ends[-1] - 1, on[1] - c.x, 99)).clip(0, 99)
            if flat: scar(c, (x, y), r, k, pale=pale if b.kind in ('planks', 'snow') or pale is None else pale * .6, much=step(.5, 9, alone), **(dict() if b.kind in ('planks', 'snow') else dict(grain=(.8, .8, 1), deep=rgb(33, 32, 32))))
            else: far = np.sqrt((c.x - x) ** 2 + .4 * (c.y - y) ** 2 + .6 * c.z ** 2) / r; q = np.clip(1.6 - .62 * far + .9 * (cloud(c.P * V(1, 1, .5), .12, k, 3) - .5), 0, 1) * step(.5, 9, alone); c.col = c.col * (1 - .8 * q)[:, None]; c.lies -= q
            if flat and b.kind == 'snow': near = step(3.4, 1.6, np.hypot(c.x - x, c.y - y) / r); clod = near * step(.50, .64, cloud(b.loop(c), 1.0, 95, 3)); c.col = mix(c.col, np.broadcast_to(rgb(178, 184, 196), c.col.shape), .62 * clod); c.lies += .5 * clod
    def done(b):
        """At the end: the bodies of the shadow lie piece by piece, for `after`. Each is a hair larger than it was built, and no two by as much: where two have the same corners to the last bit, as the parapets of two spans at their joint, the drawing takes them for one body with a wall in it, and both lose their shadow there."""
        for i, body in enumerate(b.cast):
            q = np.concatenate([s.at for s in body]); mid = (q.min(0) + q.max(0)) / 2
            for s in body: s.at = s.at + np.sign(np.round(s.at - mid, 6)) * V(.10 + .011 * (i % 13), .012 + .003 * (i % 5), .012 + .002 * (i % 7))
        order = sorted(range(len(b.cast)), key=lambda i: b.names.index(b.casts_of[i])); b.cast[:], b.casts_of[:] = [b.cast[i] for i in order], [b.casts_of[i] for i in order]; return b
    def approach(b, piece, joint, bank, ys, z, paint, over=8., fine=1.):
        """The way of an end in one sheet, so that no joint lies across it, from the first span on to `over` units beyond the bank, where it runs out on the ground (`left`). `after` gives it a material that lets the ground through."""
        d = 1 if bank > joint else -1; xs = [joint - d * .5, joint, bank - d * 9, bank, bank + d * over]; b.on(f'{piece} edge'); P = np.array([[(x, y, h) for y in ys] for x, h in zip(xs, (z - .04, z, z, z + .2, z + 1.))]); b.add([grid(P, np.broadcast_to(V(0, 0, 1.), P.shape))], lambda c: (paint(c), b.left(c, bank, d, ys, over)), fine=fine); b.on(piece)
    def left(b, c, bank, d, ys, over=8.):
        """How much of the way is left, 1 to 0, for its last units: it gets thinner in tongues and grains, and what shows through is the ground of this map, whatever that is. No board ends on asphalt or gravel, and no other earth begins there with an edge."""
        far = (bank - c.x) * d; n = 11 * (cloud(c.P, .07, 81, 2) - .5) + 6 * (cloud(c.P, .26, 82, 2) - .5); k = step(-over * .75, 5., far + n); k = np.clip(k * 1.8 - .8 * (.55 * cloud(c.P, 1.1, 83, 2) + .45 * cloud(c.P, 2.4, 84, 1)), 0, 1); k = np.maximum(k, step(3., 8., far)) * step(-over, -over + 3, far)
        side = np.minimum(c.y - ys[0], ys[-1] - c.y); c.team = k * np.where(far < 0, step(.2, 5.5, side + .35 * n + .5 * far), 1.)
    def cast_side(b, piece, outline, y):
        """The same for an outline (x, z) between two Y"""
        o = flatly(outline); b.cast.append(solid([np.c_[o[:, 0], np.full(len(o), h), o[:, 1]] for h in y], 0)); b.casts_of.append(piece)


def after(path, b):
    """The shadow of each piece goes with that piece: in the file it is one mesh, whose triangles lie body by body, and here it becomes three. And what runs out on the bank gets a material of its own."""
    with open(path, 'rb') as f: whole = f.read()
    n = struct.unpack('<I', whole[12:16])[0]; J, rest = json.loads(whole[20:20 + n]), whole[20 + n:]; at = next((i for i, q in enumerate(J['nodes']) if q['name'] == 'shadow'), None)
    if at is not None and b.casts_of:                                    # who casts without saying for which piece (`casts`) has one shadow that stands still
        one = J['meshes'][J['nodes'][at]['mesh']]['primitives'][0]; whole_ = J['accessors'][one['indices']]; size = [3 * sum(len(s.tri) for s in body) for body in b.cast]; first = np.cumsum([0] + size); new = []
        for name in dict.fromkeys(b.casts_of):
            i = b.casts_of.index(name); J['accessors'].append({**whole_, 'byteOffset': int(first[i]) * 2, 'count': sum(n for n, q in zip(size, b.casts_of) if q == name)}); J['meshes'].append(dict(name=f'{name} shadow', primitives=[{**one, 'indices': len(J['accessors']) - 1}])); J['nodes'].append(dict(name=f'{name} shadow', mesh=len(J['meshes']) - 1)); new.append(len(J['nodes']) - 1)
        top = J['nodes'][0]['children']; top.remove(at); J['nodes'][at] = dict(name='none'); J['scenes'][0]['nodes'] += new
    soft = {}                                                            # the ends that run out: the same pictures, whose alpha counts here
    for q in J['nodes']:
        if 'mesh' in q and q['name'].endswith(' edge'):
            part = J['meshes'][q['mesh']]; part['name'] = q['name'] = q['name'].removesuffix(' edge'); one = part['primitives'][0]; was = one['material']
            if was not in soft: soft[was] = len(J['materials']); J['materials'].append(J['materials'][was] | dict(name=f'edge{was or ""}', alphaMode='BLEND'))
            one['material'] = soft[was]
    if b.names == (LEFT_, SPAN, RIGHT):                                  # no bone of the game's moves these, so they stand on the one at the foot, and whoever shows our files alone (tools/models/anywhere.ts) can show them
        mine = [i for i, q in enumerate(J['nodes']) if 'mesh' in q and q['name'].startswith('bridge_')]; J['nodes'][0]['children'] = J['nodes'][0].get('children', []) + mine; J['scenes'][0]['nodes'] = [i for i in J['scenes'][0]['nodes'] if i not in mine]
    text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(rest) + 20) + struct.pack('<I4s', len(text), b'JSON') + text + rest)


# ---------------------------------------------------------------- paint of ways
def worn(b, c, lanes, wide=6., much=.07, shine=.12):
    """Where wheels run: a little darker, smoother and free of sand and snow. lanes: the middle of each track across the bridge."""
    n = cloud(b.loop(c) * V(.35, 1, .35), .2, 31, 2); way = np.clip(sum(np.exp(-(np.abs(c.y - y + 1.6 * (n - .5)) / (wide / 2)) ** 2) for y in lanes), 0, 1) * (.7 + .6 * n).clip(0, 1); c.col = c.col * (1 - much * way)[:, None]; c.rough = c.rough - shine * way; c.lies -= .75 * way; return way
def rutted(b, c, much=.62):
    """Snow and sand do not lie on a way as on a field: what drives there leaves them in long strips, and bare planks between them"""
    P = b.loop(c) * V(.05, 1, .05); way = c.y + 5 * (cloud(P, .09, 60, 2) - .5); n = .34 * ridges(way, 8.3) + .42 * cloud(P, .26, 61, 2) + .24 * cloud(b.loop(c) * V(.22, 1, .22), .55, 63, 2); k = step(.44, .78, n); c.lies -= .10 + 1.1 * much * k; c.col = c.col * (1 - .03 * k)[:, None]
def drift(b, c, lines, wide, colour, much=.55, seed=9):
    """Sand or dirt that wind and wheels have laid along these lines across the bridge"""
    n = cloud(b.loop(c), .11, seed, 3); k = np.clip(sum(np.exp(-np.maximum(np.abs(c.y - y) - .6, 0) / wide) for y in lines), 0, 1); k = much * step(.25, .95, k * (.45 + 1.2 * n)); c.lay(k, colour); c.lies += .25 * k; return k
def weathered(b, c, way, pale, dark, wide=2.1, seed=3, streak=1., gaps=.20):
    """An old way of planks that lie across the bridge: no floor of a house. Planks of unlike width, length, tone and wear, hardly a joint to be seen, short torn streaks along their grain, here and there a long dark split."""
    wide = b.even(wide); n, u = b.turn(c.x, wide); O = n * 0; cut = .30 + .4 * chance(n, O, seed=seed + 7); one = chance(n, O, seed=seed + 8) > .62; left = one | (u < cut); who = 2 * n + ~left; gap = np.where(one, np.minimum(u, 1 - u), np.minimum(np.minimum(u, 1 - u), np.abs(u - cut))) * wide
    long = 15 + 30 * chance(who, O, seed=seed); v = c.y / long + 7 * chance(who, O, seed=seed + 1); row = np.floor(v); end = np.minimum(v - row, 1 - v + row) * long; tone, old = chance(who, row, seed=seed + 2), chance(who, row, seed=seed + 3); P = b.loop(c); c.lay(c.all, way, .92)
    c.col = c.col * (.90 + .20 * tone)[:, None]; c.lay(.26 * step(.55, .9, old), pale); c.lay(.18 * step(.34, .06, old), dark); fine, broad = cloud(P * V(1, .045, 1), 1.5, seed, 2), cloud(P * V(1, .10, 1), .55, seed + 5, 2); c.col = c.col * (1 + streak * (.98 * (fine - .5) + .26 * (broad - .5)))[:, None]
    c.lay(.55 * streak * step(.63, .76, fine) * step(.46, .62, cloud(P * V(1, .13, 1), .30, seed + 9, 2)), dark * .8); c.lay(.38 * streak * step(.40, .24, fine) * step(.5, .64, cloud(P * V(1, .11, 1), .34, seed + 11, 2)), pale * 1.08)
    some = .25 + 1.1 * step(.42, .62, cloud(P, .5, seed + 13, 2)); c.col = c.col * (1 - gaps * some * np.exp(-(gap / .2) ** 2) - .8 * gaps * some * np.exp(-(end / .2) ** 2))[:, None]; return who, row, gap, end
def fringed(b, c, far, deep, dark, much=.8, seed=31):
    """Dirt that lies along a kerb and runs from there along the planks in tongues of unlike length. far: how far each point is from the kerb; deep: how far the tongues reach"""
    P = b.loop(c); d = deep * (.16 + 2.1 * cloud(P * V(1, .04, 1), .85, seed, 2) ** 2.2 + .5 * (cloud(P * V(1, .2, 1), .2, seed + 3, 2) - .3)).clip(.08, 2); k = much * np.clip(1.15 - far / d, 0, 1) ** .7 * (far > -.2); c.lay(k, dark); c.lies -= .4 * k; return k
def sway(b, x, i, much, seed=51):
    """How far a track strays to one side at each x: slowly, once or twice on a span, and at its end it is where the next one begins"""
    g = np.random.default_rng(seed + 7 * i).uniform(0, 2 * np.pi, 3); a = (x - b.ends[1]) / b.long * 2 * np.pi; return much * (.72 * np.sin(a + g[0]) + .30 * np.sin(2 * a + g[1]) + .10 * np.sin(5 * a + g[2]))
def polished(b, c, tracks, wide, pale, much=.5, wander=1.6, seed=51):
    """Where wheels run on old planks: pale worn tracks that wander a little, free of sand. Two and two go side by side, and between them it stays darker."""
    way = 0
    for i, y in enumerate(tracks):
        for m in (-1, 1): way = np.maximum(way, np.exp(-((c.y - y - m * wide / 2 + sway(b, c.x, i, wander, seed)) / (wide * .25)) ** 2) * (.85 + .3 * cloud(b.around(c.x, c.y * .7), .05, seed + 20 + i, 2)))
    way = np.clip(way, 0, 1); c.col = mix(c.col, c.col * .5 + pale * .5, much * way); c.rough = c.rough - .12 * way; c.lies -= .55 * way; return way
def trodden(b, c, ends, pale, dark, wide=12., much=.96, snow=False):
    """The last steps of a way at a bank: earth and sand that feet and wheels have carried there, with a torn edge towards the planks. ends: X of both banks. Nothing of the way is left at the very end, so nobody sees where it stops."""
    far = np.minimum(c.x - ends[0], ends[1] - c.x); edge = far + 20 * (cloud(c.P, .075, 41, 2) - .5) + 12 * (cloud(c.P * V(.45, 1.5, 1), .42, 42, 3) - .5); k = np.clip(step(wide, wide * .62, edge) + .45 * step(wide * 1.9, wide * .5, edge) * step(.52, .66, cloud(c.P, .8, 43, 2)), 0, 1) * much
    n = .6 * cloud(c.P, .17, 44, 3) + .4 * cloud(c.P, .9, 45, 2); c.lay(k, mix(np.broadcast_to(dark, c.col.shape), np.broadcast_to(pale, c.col.shape), step(.36, .62, n)) * (.86 + .28 * cloud(c.P, 1.9, 46, 2))[:, None]); grit = cloud(c.P, 2.2, 47, 2); c.lay(.5 * k * step(.66, .78, grit), pale * 1.15); c.lay(.5 * k * step(.34, .22, grit), dark * .6); c.lies += k * (.25 - c.lies); return k
def cobbles(b, c, base, x, y, size=(2.5, 1.9), dark=.34, seed=6):
    """Small old cobbles in crooked courses, each other than the next, moss and dirt between them"""
    gap = rubble(b, c, base, x, y, size, dark, seed); P = b.loop(c); c.col = c.col * (1 + .26 * (cloud(P, .07, seed + 20, 2) - .5) + .20 * (cloud(P, .7, seed + 21, 2) - .5))[:, None]; c.lay(.34 * step(.5, .72, cloud(P, .2, seed + 22, 3)), base * V(.62, .70, .50)); return gap
def snowed(b, c, pairs, mid, half, slush, white=rgb(222, 227, 236), blue=rgb(136, 150, 188), heaps=(), seed=80):
    """Snow on a way that was driven on, painted as it lies: soft lumps with a bright and a blue side; where wheels went it is pressed, grey and streaked lengthwise, and brown where they came through; and snow heaped up along these lines across the bridge. Where it is white the drawing lays the snow of the map over it (`lies`), so this has its tone.
    pairs: (middle, half of what lies between its two tracks, half the breadth of one, how deep, where it goes over to another middle on each span and from where to where of the span, or None). They run straight along the bridge, as far apart as those of a tank or a truck; who goes over to another lane ends in the track that lies there, so it goes on over the joint."""
    def low(x, y):
        """How much a wheel has pressed it, 0 to 1"""
        out = 0 * x; near = np.clip(np.maximum(b.ends[1] - x, x - b.ends[-2]) / 74, 0, 1) ** 2; far = (y - mid) / (1 - .14 * near); u = ((x - b.ends[1]) / b.long) % 1; a = u * 2 * np.pi
        for i, (one, gauge, broad, deep, over) in enumerate(pairs):
            g = np.random.default_rng(seed + 7 * i).uniform(0, 2 * np.pi, 4); at = one + .45 * (np.sin(a + g[0]) + .3 * np.sin(2 * a + g[1]))
            if over: two, u0, u1 = over; at = at + (two - one) * step(u0, u1, u)
            for m in (-1, 1): d = np.abs(far - at - m * gauge + .5 * (cloud(b.around(x, y * .3 + 9 * m), .3, seed + 20 + i, 2) - .5)); out = np.maximum(out, deep * step(broad + .55, broad - .75, d) * (.66 + .6 * cloud(b.around(x, y * .2), .1, seed + 30 + i, 2)))
        return out.clip(0, 1)
    def high(x, y): P = b.around(x, y); q = P * V(.55, 1, .55); return 3.0 * cloud(q, .15, seed + 40, 2) + 1.5 * cloud(q, .42, seed + 41, 2) + .62 * cloud(P * V(.75, 1, .75), 1.15, seed + 42, 2) + sum(2.2 * np.exp(-np.maximum(np.abs(y - h) - 1.4, 0) / 2.6) * (.4 + 1.2 * cloud(P, .14, seed + 43, 2)) for h in heaps) - .8 * low(x, y)
    e = .5; dx, dy = (high(c.x + e, c.y) - high(c.x - e, c.y)) / (2 * e), (high(c.x, c.y + e) - high(c.x, c.y - e)) / (2 * e); r = low(c.x, c.y); P = b.around(c.x, c.y); fine = cloud(P * V(.09, 1, .09), .95, seed + 47, 3); edge = half - np.abs(c.y - mid); sun = np.clip(.52 + .80 * (.45 * dx + .8 * dy), 0, 1)
    # in the middle many have gone: there it is grey and trodden, and at the kerbs it lies as it fell
    trod = np.clip(step(5, 15, edge) * (.18 + .55 * step(.34, .62, cloud(P * V(.35, 1, .35), .10, seed + 44, 3)) + 1.1 * (fine - .5)), 0, 1); pressed = np.clip(r * (.62 + .75 * fine), 0, 1); mud = .9 * np.clip(r, 0, 1) * step(.38, .74, .62 * cloud(P, .055, seed + 45, 2) + .38 * fine)
    col = mix(np.broadcast_to(blue, c.col.shape), np.broadcast_to(white, c.col.shape), step(.15, .66, sun)); clod = step(.58, .72, cloud(P, 1.5, seed + 48, 2)); trod = trod * (1 - .55 * clod); pressed = pressed * (1 - .35 * clod); col = mix(col, np.broadcast_to(rgb(138, 136, 130), col.shape), .80 * trod); col = mix(col, np.broadcast_to(rgb(126, 128, 136), col.shape), .85 * pressed); col = mix(col, slush * (.62 + .75 * fine)[:, None], mud); c.lay(c.all, col, .95); want = step(.18, .66, sun) * (1 - .72 * trod) * (1 - .92 * pressed) * (1 - mud); c.lies = .84 * want - .97; return r
def boards(b, c, base, wide=2.3, long=27., dark=.3, rows=None, seed=3, grain=.12):
    """Planks that lie across the bridge, each a little other than the next, no two joints beside each other."""
    wide = b.even(wide); n, u = b.turn(c.x, wide); v = c.y / long + chance(n, n * 0, seed=seed) * .9; row = np.floor(v); who = chance(n, row, seed=seed + 1); P = b.loop(c); c.lay(c.all, base, .9)
    c.col = c.col * (.915 + .17 * who)[:, None]; c.col = mix(c.col, c.col * V(.95, 1., 1.04), .8 * chance(n, row, seed=seed + 2)); c.col = c.col * (1 - grain * (cloud(P * V(1, .06, 1), 1.5, seed, 2) - .45))[:, None]
    gap = np.minimum(u, 1 - u) * wide; end = np.minimum(v - row, 1 - v + row) * long; c.col = c.col * (1 - dark * np.exp(-(gap / .17) ** 2) - .8 * dark * np.exp(-(end / .17) ** 2) * (gap > .15))[:, None]; c.lies += .1 * np.exp(-(gap / .3) ** 2); return n, row, gap, end
def flags(b, c, base, wide, deep, x, y, dark=.24, seed=5, spread=.16):
    """Cut stones in courses, each half a stone further: wide along x (c.x, or any other place along the bridge), deep along y"""
    wide = b.even(wide); course = np.floor(y / deep); n, u = b.turn(x + wide / 2 * (course % 2), wide); w = y / deep - course; who = chance(n, course, seed=seed); c.lay(c.all, base, .88); c.col = c.col * (1 - spread / 2 + spread * who)[:, None]; c.col = mix(c.col, c.col * V(1.05, 1., .92), .7 * chance(n, course, seed=seed + 4))
    gap = np.minimum(np.minimum(u, 1 - u) * wide, np.minimum(w, 1 - w) * deep); c.col = c.col * (1 - dark * np.exp(-(gap / .2) ** 2) + .06 * np.exp(-((gap - .5) / .25) ** 2))[:, None]; return gap
def rubble(b, c, base, x, y, size=(4.4, 2.5), dark=.32, seed=8):
    """Rough masonry: courses of unlike stones"""
    wide = b.even(size[0]); wave = .5 * size[1] * (cloud(b.around(x, y * 0, y * .3), .09, seed, 2) - .5); course = np.floor((y + wave) / size[1]); push = chance(course, course * 0, seed=seed); q = x + push * b.long; n, u = b.turn(q, wide); cut = .32 * (chance(n, course, seed=seed + 1) - .5); left = u < .5 + cut; half = np.where(left, u, u - .5 - cut) * wide; whole = np.where(left, .5 + cut, .5 - cut) * wide; who = chance(2 * n + ~left, course, seed=seed + 2)
    w = (y + wave) / size[1] - course; gap = np.minimum(np.minimum(half, whole - half), np.minimum(w, 1 - w) * size[1]); c.lay(c.all, base, .92); c.col = c.col * (.80 + .38 * who)[:, None]; c.col = mix(c.col, c.col * V(1.08, 1., .86), .8 * chance(2 * n + ~left, course, seed=seed + 5)); c.col = c.col * (1 - dark * np.exp(-(gap / .22) ** 2) + .07 * np.exp(-((gap - .6) / .3) ** 2))[:, None]; return gap


def scar(c, at, r, seed=3, deep=rgb(38, 31, 25), pale=None, much=1., grain=(1, .14, 1)):
    """A way that a shell has hit, painted, since a hole would have to be a hole for the wheels too: a torn black heart that is longer than wide and no circle, splinters at its edge that are pale where they broke, soot drawn out to one side. at: (x, y); grain: along which its splinters lie, here across the bridge as planks do"""
    a = seed * 1.9; d = np.array([math.cos(a), math.sin(a)]); q = np.c_[c.x - at[0], c.y - at[1]]; P = np.c_[c.x, c.y, 0 * c.x + seed * 7.]; u, v = q @ d / r, q @ np.array([-d[1], d[0]]) / r; rough = cloud(P, 1.5 / r, seed, 3) - .5; far = np.hypot(u * .78, v * 1.35) + 1.35 * rough + .5 * (cloud(P * V(1, .25, 1), .8, seed + 2, 2) - .5); k = step(.78, .62, far) * (much if np.ndim(much) else 1); rim_ = k * 0 + step(.60, .78, far) * step(1.12, .84, far)
    soot = np.clip(1.15 - .50 * np.hypot((u - .8) * .62, v) + 1.3 * (cloud(P, .07, seed + 3, 3) - .5), 0, 1) * step(3.6, 1., np.hypot(u - .8, v)); bits = cloud(P * V(*grain), 1.25, seed + 9, 2); c.col = c.col * (1 - .74 * min(1., r / 8) * much * np.clip(soot * (.45 + 1.1 * bits), 0, 1))[:, None]; c.lay(.8 * rim_ * step(.54, .42, bits), deep); c.lay(.96 * k, deep); light_ = pale if pale is not None else rgb(150, 134, 108); c.lay(.55 * rim_ * step(.60, .74, bits), light_ * .8); c.lay(.6 * k * step(.58, .72, bits), deep + light_ * .34); c.lies -= .9 * np.maximum(k, soot * min(1., r / 9) * (.4 + bits)); return k
def torn(b, c, seed=71):
    """Planks that a blast has torn out, some beside each other and some alone, out of the middle or from a kerb on: long black gaps across the bridge, never straight, their ends in splinters, and round them scorched wood"""
    mid, half = b.across; wide = b.even(7.1); g, w = b.turn(c.x, wide); each = wide / 5; P = b.loop(c); n, u = b.turn(c.x + 1.1 * (cloud(P, .22, seed + 7, 2) - .5), each); O = g * 0; on = chance(g, O, seed=seed) > .44; kerb = chance(g, O, seed=seed + 8) > .5; long = 7 + 34 * chance(g, O, seed=seed + 2) ** 1.5; own = .18 + 1.0 * chance(n, O, seed=seed + 3) ** 1.4; where = np.where(kerb, np.sign(chance(g, O, seed=seed + 1) - .5) * (half * .74 - .4 * long * own), half * 1.3 * (chance(g, O, seed=seed + 1) - .5) + 9 * (chance(n, O, seed=seed + 4) - .5))
    far = np.abs(c.y - mid - where) - long * own / 2 + 7 * (cloud(P * V(1, .06, 1), 1.9, seed + 5, 2) - .5); rough = .5 * cloud(P * V(1, .2, 1), 1.0, seed + 9, 2); k = on * (chance(n, O, seed=seed + 6) > .36) * step(.8, -.8, far) * step(rough - .22, rough, np.minimum(u, 1 - u)); near = on * step(0., .35, np.minimum(w, 1 - w)) * np.exp(-np.maximum(np.abs(c.y - mid - where) - long * .35, 0) / 6) * (.4 + 1.2 * cloud(P * V(1, .07, 1), .9, seed + 10, 2)); c.col = c.col * (1 - .46 * near.clip(0, 1))[:, None]; c.lay((.42 + .36 * (chance(n, O, seed=seed + 11) > .4)) * k, rgb(36, 28, 21)); c.lies -= k; return k
def net(b, c, size=17., wide=.42, seed=61):
    """A net of black cracks over a way of concrete or asphalt: fields of unlike size, some of whose sides end in nothing, thick in one place and thin in the next, and some fields have sunk a little and are darker. The way between them keeps its tone. It comes again after each span."""
    P = b.loop(c); all_ = 0 * c.x; spot = lambda f, k: np.stack([cloud(P, f, seed + k + i, 2) for i in (1, 2)], 1) - .5
    for size, wide, least, seed in ((size, wide, .42, seed), (size * .5, wide * .55, .58, seed + 7)):
        n = max(3, round(b.long / size)); w = b.long / n; far_ = .55 * spot(.07, 0) + .26 * spot(.30, 2) + .16 * spot(.9, 4); q = np.stack([(c.x - b.ends[1]) / w, c.y / size], 1) + far_; cell = np.floor(q); near, next_, who = np.full(len(q), 9.), np.full(len(q), 9.), 0 * c.x; A, B = np.zeros_like(q), np.zeros_like(q)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1): k = cell + (i, j); h = k[:, 0] % n; at = k + .5 + .86 * (np.stack([chance(h, k[:, 1], seed=seed + 11), chance(h, k[:, 1], seed=seed + 12)], 1) - .5); d = np.linalg.norm(q - at, axis=1); new = d < near; B = np.where(new[:, None], A, np.where((d < next_)[:, None], at, B)); next_ = np.where(new, near, np.minimum(next_, d)); A = np.where(new[:, None], at, A); who = np.where(new, chance(h, k[:, 1], seed=seed + 13), who); near = np.where(new, d, near)
        # how far from the line between two fields, in units: so a crack is as wide where three meet as elsewhere
        way = B - A; far = np.abs(((A + B) / 2 - q)[:, 0] * way[:, 0] + ((A + B) / 2 - q)[:, 1] * way[:, 1]) / np.maximum(np.linalg.norm(way, axis=1), .05) * size; pair = chance(np.round(13 * (A + B)[:, 0] % (2 * n * 13)), np.round(13 * (A + B)[:, 1]), seed=seed + 17); much = step(least, least + .10, .55 * cloud(P, .07, seed + 5, 2) + .45 * pair); own = wide * (.35 + 1.2 * cloud(P, .16, seed + 6, 2)) * much
        all_ = np.maximum(all_, (own > .1) * step(own + .18, own * .55, far)); c.col = c.col * (1 - .14 * much * np.exp(-far / (1.5 * wide)) - .12 * (who > .74))[:, None]
    c.col = c.col * 1.08; c.lay(.97 * all_, rgb(20, 18, 18)); c.lies -= all_; return all_
class Seen(Sheet):
    """Faces that look down and are seen all the same, by the camera of a film or since their piece turns over: `drop_hidden` leaves them"""
    tri = property(lambda s: s.all_, lambda s, q: s.__dict__.setdefault('all_', q))
def seen(sh): return Seen(sh.at, sh.normal, sh.flat, sh.tri, sh.edge)
class Turned:
    """A canvas whose level field is turned and drawn out, for `splinters`: pieces that are longer than wide"""
    def __init__(t, c, turn, scale): x, y = c.x + .6 * c.z, c.y; t.x, t.y = (np.cos(turn) * x - np.sin(turn) * y) * scale[0], (np.sin(turn) * x + np.cos(turn) * y) * scale[1]; t.P = c.P
noise_ = men.noise
def crag(net, towards):
    """A torn face of stones out of rows of places: each of its triangles level, with sharp edges between them. towards: f(middles) gives for each which way is out"""
    net = np.asarray(net, float); sh = grid(net, net * 0); T = sh.at[sh.tri]; n = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); out = np.asarray(towards(T.mean(1))); n = n * np.where((n * out).sum(1) < 0, -1, 1)[:, None]; return type(sh)(T.reshape(-1, 3), n.repeat(3, 0), sh.flat[sh.tri].reshape(-1, 2), np.arange(3 * len(T)).reshape(-1, 3))
def laid(ends):
    """Where a beam lies from one place to the other, X along it, and how long it is"""
    return along(*ends), np.linalg.norm(V(*ends[1]) - V(*ends[0]))
def stick(ends, wide, high, w=.16):
    """A squared beam from one place to the other, for `add`"""
    M, l = laid(ends); o = np.array([(-wide / 2, -high / 2), (wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2)]); made = solid([np.c_[np.full(4, x), o] for x in (0, l)], w)
    for sh in made: sh.at = sh.at @ M[:3, :3].T + M[:3, 3]; sh.normal = np.asarray(sh.normal) @ M[:3, :3].T
    return made
def sides(wide, high, which='ltr'):
    """Of a squared beam's outline those sides that somebody sees, one behind the other round it: below, left, top, right"""
    y, z = wide / 2, high / 2; o = dict(b=((-y, -z), (y, -z)), l=((y, -z), (y, z)), t=((y, z), (-y, z)), r=((-y, z), (-y, -z))); return [o[q] for q in which]
def lath(l, outline):
    """A beam as long as l along X with sharp edges, open at both ends, out of the sides of its outline: two faces for each, where a `stick` has 44. For all that is thin, stands in rows or is seen from afar."""
    P, N = [], []
    for p, q in outline: n = unit(V(0, q[1] - p[1], p[0] - q[0])); P += [[(x, *p) for x in (0, l)], [(x, *q) for x in (0, l)]]; N += [[n, n]] * 2
    return [grid(np.array(P, float), np.array(N), (range(1, len(P) - 1, 2), ()))]
def log(l, r, cols=5):
    """A round one, open at both ends. r: how thick at its beginning and at its end"""
    return soft(np.array([[(x, q * math.cos(a), q * math.sin(a)) for a in np.arange(cols) * 2 * np.pi / cols] for x, q in zip((0, l), r)]), True)


# ---------------------------------------------------------------- the stone bridge with its arches
STONE_ENDS = (-105.3, -32.5, 31.7, 104.3)
class Stone:
    """The old bridge of stone arches that most maps have: a way of planks between pavements, parapets with posts at both ends, arches on piers. Broad or narrow, pale as the desert or grey as Europe, by these numbers.
    y: the outer sides of its walls. way, cope, wall, ring, sand: colours of the planks, of the stones on the parapet and along the kerb, of the masonry, of the cut stones, of what the wind brings. pave: how wide a pavement is. deep: how far down its piers reach. tracks: the middle of each pair of wheels, from the middle of the way, and rubbed: how pale they have made it. sandy: how much sand lies there. pale, dark: what sun and dirt have made of the planks. stone: the cobbles of its pavements. earth: pale and dark, what lies over both ends. winter: ruts, for `snowed`, when snow lies on it. marks: f(bridge, canvas), lines on the way. broken: its ends and joints in ruins, where
    the game's pieces end elsewhere. lit: how much brighter all of its ruin is, for a bridge whose stone is dark. Heights: TOP of the parapet, CROWN of the arch, SPRING where it begins, FOOT of the pier, WALL how thick the parapet is, BANK how long and deep the block is with which it stands in the bank."""
    TOP, CROWN, SPRING, FOOT, WALL, BANK, HALF = 4.3, -11.4, -29., -33., 2.2, (9., -15.), 6.2
    def __init__(s, ends=STONE_ENDS, y=(-67., 69.1), way=rgb(196, 169, 122), cope=rgb(204, 184, 142), wall=rgb(172, 142, 100), ring=rgb(200, 178, 136), sand=rgb(206, 174, 118), pave=17.5, deep=-56.5, tracks=(-22., 21.), marks=None, sandy=.6, pale=rgb(214, 198, 160), dark=rgb(92, 68, 42), stone=rgb(160, 154, 122), earth=(rgb(190, 164, 118), rgb(146, 120, 84)), winter=None, rubbed=.62, broken=(-105.3, -40.6, 38., 104.4), names=(LEFT_, SPAN, RIGHT), lit=1.):
        s.ends, s.y, s.way, s.cope, s.wall, s.ring, s.sand, s.pave, s.deep, s.marks, s.sandy, s.pale, s.dark, s.stone, s.earth, s.winter, s.rubbed, s.broken, s.names, s.lit = ends, y, way, cope, wall, ring, sand, pave, deep, marks, sandy, pale, dark, stone, earth, winter, rubbed, broken, names, lit; s.mid = sum(y) / 2; s.half = (y[1] - y[0]) / 2; s.inner = s.half - s.WALL; s.step = s.inner - pave; s.tracks = [s.mid + q for q in tracks]
    # ---- paint
    def blown(s, b, c, much=.96):
        """Earth and sand over both ends of the way, in winter snow"""
        if s.winter: far = np.minimum(c.x - b.ends[0], b.ends[-1] - c.x) + 12 * (cloud(c.P, .15, 41, 3) - .5); k = step(15, 7, far) * (.35 + .65 * step(.40, .58, cloud(c.P * V(.5, 1, 1), .2, 48, 3))); c.lay(.8 * k, rgb(206, 212, 224)); c.lies += k * (.45 - c.lies)
        else: trodden(b, c, (b.ends[0], b.ends[-1]), *s.earth, much=much)
    def stains(s, b, c):
        """Large soft fields, paler and darker: what makes the way look old from afar"""
        P = b.loop(c); c.col = c.col * (1 + .40 * (cloud(P * V(.6, 1, .6), .035, 14, 3) - .5) + .10 * (cloud(P, .16, 15, 2) - .5))[:, None]; c.lay(.22 * step(.56, .76, cloud(P * V(.5, 1, .5), .085, 44, 3)), s.dark)
    def deck(s, b, c):
        side = np.abs(c.y - s.mid); far = s.step - side; kerb = step(.8 * s.pave + 2, .8 * s.pave + 9, np.minimum(c.x - b.ends[0], b.ends[-1] - c.x)); c.edge[:] = 9.                  # no light, and no gap in the snow, along the joint of two spans
        if s.winter: snowed(b, c, s.winter, s.mid, s.step, s.way * .92, heaps=(s.mid - s.step + .5, s.mid + s.step - .5)); k = np.exp(-np.maximum(far, 0) / .7) * (far > -.3) * (.35 + .9 * cloud(b.loop(c), .2, 68, 2)).clip(0, 1) * kerb; c.col = c.col * (1 - .62 * k)[:, None]; c.lies -= .9 * k
        else:
            weathered(b, c, s.way, s.pale, s.dark); s.stains(b, c); polished(b, c, s.tracks, 14., s.pale, s.rubbed); s.marks and s.marks(b, c); P = b.loop(c); k = s.sandy * step(.52, .74, cloud(P * V(.5, 1, .5), .10, 12, 3) + .16 * np.exp(-np.maximum(far, 0) / 5)) * (.55 + .6 * cloud(P, .8, 13, 2)); c.lay(k, s.sand); c.lies += .3 * k
            fringed(b, c, far, 12., s.dark * .72, .8 * kerb); c.col = c.col * (1 - .42 * np.exp(-np.maximum(far, 0) / 1.1) * (far > -.3) * kerb)[:, None]   # in the shade of the kerb, as if that stood higher than it may
        s.blown(b, c); s.hit(b, c)
    def pavement(s, b, c):
        """Small cobbles that lie a little rounded, pale towards the way and dark at the back, and behind them a ledge of large stones along the parapet"""
        side = np.abs(c.y - s.mid); c.edge[:] = 9.; ledge = s.pave > 8; w = s.pave - (4.6 if ledge else 0); t = (side - s.step) / w; P = b.loop(c); cobbles(b, c, s.stone, c.x, side - s.step); c.col = c.col * (1.16 - .46 * step(.15, 1., t))[:, None]; edge = side < s.step + .9; c.col = np.where(edge[:, None], s.stone * 1.22 * (.9 + .2 * cloud(P, .9, 24, 2))[:, None], c.col)
        if ledge: n, u = b.turn(c.x, b.even(10.7)); g = np.minimum(u, 1 - u) * 10.7; col = s.stone * .5 + s.cope * .46; col = col * (.9 + .2 * chance(n, c.y > s.mid, seed=4) + .22 * (cloud(P, .3, 23, 3) - .5))[:, None] * (1 - .32 * np.exp(-(g / .2) ** 2))[:, None]; c.col = np.where((t > 1)[:, None], col, c.col) * (1 - .55 * np.exp(-((side - s.step - w) / .35) ** 2))[:, None]
        c.col = c.col * (1 - .34 * np.exp(-np.maximum(s.inner - side, 0) / 1.6))[:, None]
        if s.winter: heap = 1.1 * np.exp(-np.maximum(s.inner - side, 0) / 3.2) + .35 * np.exp(-np.abs(side - s.step) / 2.) + .28 + .64 * cloud(P * V(.5, 1, .5), .15, 65, 3) + .5 * cloud(P, .6, 66, 2); clod = cloud(P, 1.3, 70, 2); k = np.clip(.10 + .72 * step(.58, 1.10, heap) + .9 * (clod - .5), 0, 1); k = np.maximum(k, step(4.2, 1.6, s.inner - side + 5 * (cloud(P, .25, 64, 2) - .5))); edge_ = np.exp(-np.maximum(side - s.step - .2, 0) / .8) * step(.35, .6, cloud(P, .25, 69, 2)); k = k * (1 - .7 * edge_); c.lay(.8 * k, rgb(172, 182, 204)); c.lies = .9 * k - .97
        else: k = .7 * s.sandy * step(.55, .78, cloud(P, .14, 67, 3) + .2 * np.exp(-np.maximum(s.inner - side, 0) / 2)); c.lay(k, s.sand); c.lies += .3 * k - .2
        # where it begins, aslant behind the bank, the same lies on it as on the way, and no line parts them
        far = np.minimum(c.x - b.ends[0], b.ends[-1] - c.x) - 4 - .8 * (s.inner - side) + 5 * (cloud(c.P, .35, 73, 3) - .5); k = step(7., 1.5, far); lies = c.lies.copy(); c.lay(.92 * k, rgb(206, 212, 224) if s.winter else s.earth[0] * (.80 + .36 * cloud(c.P, .9, 74, 3))[:, None]); c.lies = lies + k * ((.45 if s.winter else .2) - lies); s.blown(b, c, .8); s.hit(b, c)
    def masonry(s, b, c):
        """The side: rough stones, rain that has run down, damp at the foot"""
        face_ = np.where(np.abs(c.N[:, 0]) > .6, c.y, c.x); rubble(b, c, s.wall, face_, c.z); P = b.loop(c); c.col = c.col * (1 + .2 * (cloud(P, .07, 25, 2) - .5))[:, None]; run = cloud(b.around(face_, c.z * .05), .5, 26, 2); c.lay(.26 * step(.5, .78, run) * step(-26, -2, c.z), s.wall * .5); c.lay(.45 * step(s.deep * .62, s.deep * .8, c.z), s.wall * V(.42, .46, .40)); s.hit(b, c, False)
    def coping(s, b, c):
        n, u = b.turn(c.x, b.even(5.35)); g = np.minimum(u, 1 - u) * 5.35; c.lay(c.all, s.cope * 1.06, .85); c.col = c.col * (.93 + .14 * chance(n, c.y > s.mid, seed=7))[:, None] * (1 - .34 * np.exp(-(g / .2) ** 2))[:, None]; c.col = c.col * (1 + .2 * (cloud(b.loop(c), .12, 27, 2) - .5))[:, None]; s.hit(b, c, False)
    def inside(s, b, c): flags(b, c, s.cope * .9, 5.35, 2.15, c.x, c.z, seed=10); c.col = c.col * (1 + .16 * (cloud(b.loop(c), .15, 28, 2) - .5))[:, None]; s.hit(b, c, False)
    def dressed(s, b, c): c.lay(c.all, s.ring, .88); c.col = c.col * (1 + .2 * (cloud(c.P, .25, 29, 2) - .5))[:, None]; joints(c, (3.2, c.z, .6), dark=.22)
    def core(s, b, c):
        """What one sees where it is torn through: dark stones and mortar, pale where they broke last"""
        joint, who = splinters(c, 3.4, 5); n = cloud(c.P, .3, 51, 3); c.lay(c.all, s.wall * .62, .95); c.col = c.col * (.62 + .75 * n)[:, None]; c.lay(.7 * (who > .6) * step(.8, .2, joint), s.ring * .85); c.col = c.col * (1 - .4 * joint)[:, None]; c.lies -= .3
    def hit(s, b, c, flat=True): b.hit(c, flat, s.ring)

    # ---- form
    def arch(s, x0, x1, n=9):
        """Half an arch from the crown at x0 down to where it stands at x1"""
        a = np.linspace(0, np.pi / 2, n); return np.c_[x0 + (x1 - x0) * np.sin(a), s.SPRING + (s.CROWN - s.SPRING) * np.cos(a)]
    def bank_arch(s, x1, x0, n=8):
        """The half arch that meets the bank, from x0 down to the pier at x1"""
        a = np.linspace(0, np.pi / 2, n); return np.c_[x1 + (x0 - x1) * (1 - np.cos(a)), s.SPRING + (s.CROWN - s.SPRING) * np.sin(a)][::-1]
    def make(s, state='whole'):
        if state == 'ruin': return s.fallen()
        gaps_ = []
        b = Bridge(lambda c: s.masonry(b, c), s.ends, state, names=s.names); far = b.long / 2; e = s.ends
        if state == 'damaged': L, a = b.long, e[1]; b.wound(s.mid, s.half, 'snow' if s.winter else 'planks'); gaps_ = [(LEFT_, 1, e[0] + 31, e[0] + 45), *([] if s.winter else [(SPAN, -1, a + .2 * L, a + .46 * L)]), (SPAN, 1, a + .72 * L, a + .88 * L), (RIGHT, -1, e[-1] - 53, e[-1] - 38)]
        for name, x0, x1 in b.pieces_():
            b.on(name); first, last = name == s.names[0], name == s.names[-1]; foot = (x1 - far) if first else (x0 + far) if last else x0 + far
            s.ground(b, x0, x1, first, last)
            lo, hi = (x0 + 14.6, x1) if first else (x0, x1 - 14.9) if last else (x0, x1)
            for m, y in ((-1, s.y[0]), (1, s.y[1])):
                gone = [(max(a, lo), min(c_, hi)) for n, k, a, c_ in gaps_ if n == name and k == m]; runs_ = []; at = lo
                for a, c_ in gone: runs_.append((at, a)); at = c_
                [s.parapet(b, a, c_, y, m) for a, c_ in runs_ + [(at, hi)]]; [s.pilaster(b, x, y, m) for x in e[1] + (np.arange(-8, 16) + .5) * far / 2 if max(lo + 3, x0) < x < min(hi - 3, x1) and not any(a - 2 < x < c_ + 2 for a, c_ in gone)]
                # the side: one plate with the arches cut out of it
                z = s.TOP - .5; left = [(x0, .05), (x0, s.BANK[1]), (x0 + s.BANK[0], s.BANK[1]), *s.bank_arch(foot - s.HALF, x0 + s.BANK[0]).tolist()] if first else [(x0, z), *s.arch(x0, foot - s.HALF).tolist()]; right = [*s.bank_arch(foot + s.HALF, x1 - s.BANK[0])[::-1].tolist(), (x1 - s.BANK[0], s.BANK[1]), (x1, s.BANK[1]), (x1, .05)] if last else [*s.arch(x1, foot + s.HALF)[::-1].tolist(), (x1, z)]
                top = ([(x1 - 8, 1.9), (hi, 1.9), (hi, z)] if last else []) + [q for a, c_ in gone[::-1] for q in [(c_, z), *[(c_ + (a - c_) * t, .4 + h) for t, h in ((.06, 1.6), (.3, .5), (.52, 1.1), (.8, .2), (.93, 1.9))], (a, z)]] + ([(lo, z), (lo, 1.9), (x0 + 8, 1.9)] if first else []); s.side(b, left + right + top, y, m)
                s.rings(b, x0, x1, foot, y, m, first, last); (first or last) and s.end(b, x0 if first else x1, lo if first else hi, y, m, 1 if first else -1)
                for a, c_ in runs_ + [(at, hi)]: b.cast_(name, [(a, y - m * .4), (c_, y - m * .4), (c_, y - m * (s.WALL - .2)), (a, y - m * (s.WALL - .2))][::int(-m)], (-1, s.TOP - .3))
                [b.chunks(((a + c_) / 2, y - m * 5.5, .3), (7, 3), 9, (1., 2.6), s.ring * .85, seed=int(a) + 500) for a, c_ in gone]
            s.under(b, x0, x1, foot, first, last); s.shade(b, name, x0, x1, foot, first, last)
        return b.done()
    def ground(s, b, x0, x1, first, last):
        """The way and its pavements, which begin slantwise behind the bank"""
        I, K, mid = s.inner + .1, s.step, s.mid; end = lambda x, a, e: [(x, a), (x, e)]; way = K + .1
        if first or last: joint, bank = (x1, x0) if first else (x0, x1); b.approach(b.part, joint, bank, (mid - I, mid + I), .1, lambda c: s.deck(b, c))
        else: b.add([panel(put((0, 0, .1)), end(x1, mid - way, mid + way) + end(x0, mid + way, mid - way))], lambda c: s.deck(b, c), fine=1.)
        for m in (-1, 1):
            k, i = mid + m * K, mid + m * I; a, e = x0 + (4 if first else 0), x1 - (4 if last else 0); slant = .8 * s.pave; right = [(e, i), (e - slant, k)] if last else end(x1, i, k); left = [(a + slant, k), (a, i)] if first else end(x0, k, i); q = right + left; q = q if turning(flatly(q)) > 0 else q[::-1]; kerb = np.array([[(x, k, z) for x in ((a + slant) if first else x0, (e - slant) if last else x1)] for z in (.06, .38)]); parts = [panel(put((0, 0, .38)), q), grid(kerb, np.broadcast_to(V(0, -m, 0.), kerb.shape))]
            # before the first stones it goes down to the way, or a dark line lies there aslant
            for line, d in [(left, -1)] * first + [(right, 1)] * last: P = np.array([[(x + d * o, y, z) for x, y in line] for o, z in ((0, .38), (4., .08))]); b.add([grid(P, np.broadcast_to(V(0, 0, 1.), P.shape))], lambda c: s.deck(b, c), fine=.8)
            b.add(parts, lambda c: s.pavement(b, c), fine=1.)
    def parapet(s, b, a, e, y, m):
        """Its inner side, and flat stones on it, their edges cut off, a little wider than it"""
        if e - a < 1: return
        inn = y - m * s.WALL; b.add([grid(np.array([[(a, inn, z), (e, inn, z)] for z in (.3, s.TOP - .5)]), np.broadcast_to(V(0, -m, 0.), (2, 2, 3)))], lambda c: s.inside(b, c), fine=.9); o = [(y + m * .45, s.TOP - .75), (y + m * .45, s.TOP - .15), (y + m * .15, s.TOP + .1), (y - m * (s.WALL + .1), s.TOP + .1), (y - m * (s.WALL + .4), s.TOP - .15), (y - m * (s.WALL + .4), s.TOP - .75)]; P = np.array([[(x, *q) for x in (a, e)] for q in o]); rows, no = [], []
        for i in range(5): d = P[i + 1, 0] - P[i, 0]; n = unit(np.cross(V(1, 0, 0), d)) * m; n = n if n @ ((P[i, 0] + P[i + 1, 0]) / 2 - V(a, y - m * s.WALL / 2, s.TOP - 1.2)) > 0 else -n; rows += [P[i], P[i + 1]]; no += [np.broadcast_to(n, (2, 3))] * 2
        b.add([grid(np.array(rows), np.array(no), ((1, 3, 5, 7), ()))], lambda c: s.coping(b, c), fine=.95)
        if b.hurt: b.add([panel(put((x, 0, 0), np.stack([V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)], 1)), [(y, .2), (inn, .2), (inn, s.TOP), (y, s.TOP)], back=x == a) for x in (a, e)], lambda c: s.core(b, c), fine=.6)
    def pilaster(s, b, x, y, m): a, e = sorted((y + m * .75, y - m * (s.WALL + .7))); b.box((x - 1.5, x + 1.5), (a, e), (-5.5, s.TOP + .55), lambda c: s.coping(b, c), w=.25, fine=.75)
    def side(s, b, loop, y, m, fine=.62): b.add([panel(put((0, y, 0), np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1)), loop, back=m > 0)], lambda c: s.masonry(b, c), fine=fine)
    def end(s, b, bank, near, y, m, d):
        """At the bank: the low wall that runs out, the post before it, and the block below"""
        inn = y - m * s.WALL; ramp = [(bank, .05), (bank + d * 8, 1.9), (near, 1.9)]; stone = lambda c: s.coping(b, c)
        for p, q in zip(ramp, ramp[1:]): P = np.array([[(p[0], inn, p[1]), (q[0], inn, q[1])], [(p[0], y, p[1]), (q[0], y, q[1])]]); n = np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]); b.add([grid(P, np.broadcast_to(unit(n * np.sign(n[2])), P.shape))], stone, fine=.8); b.add([grid(np.array([[(p[0], inn, .0), (q[0], inn, .0)], [(p[0], inn, p[1]), (q[0], inn, q[1])]]), np.broadcast_to(V(0, -m, 0.), (2, 2, 3)))], lambda c: s.inside(b, c), fine=.8)
        if m > 0: b.add([grid(np.array([[(bank, h, z) for h in s.y] for z in (s.BANK[1], -.5)]), np.broadcast_to(V(-d, 0, 0.), (2, 2, 3)))], lambda c: s.masonry(b, c), fine=.3)
        x, y = near - d * .3, y - m * s.WALL / 2; cut = lambda c: s.dressed(b, c); w = 0 if b.state == 'ruin' else 1; b.box((x - 2.5, x + 2.5), (y - 2.6, y + 2.6), (-9, 5.9), cut, w=w * EDGE, fine=.7); b.box((x - 3., x + 3.), (y - 3.1, y + 3.1), (5.4, 6.5), cut, w=w * .3, fine=.7); b.stack([(x - 2.3, y - 2.4), (x + 2.3, y - 2.4), (x + 2.3, y + 2.4), (x - 2.3, y + 2.4)], [(6.4, 0), (7.3, 1.5)], cut, w=w * .2, fine=.7)
    def halves(s, x0, x1, foot, first, last): return [s.bank_arch(foot - s.HALF, x0 + s.BANK[0]) if first else s.arch(x0, foot - s.HALF), s.bank_arch(foot + s.HALF, x1 - s.BANK[0]) if last else s.arch(x1, foot + s.HALF)]
    def rings(s, b, x0, x1, foot, y, m, first, last, which=(0, 1), band=None):
        """The cut stones round each arch, which stand out of the wall, the band below the parapet, and the round stone over the pier"""
        def voussoirs(c): c.lay(c.all, s.ring, .86); a = np.arctan2(c.z - s.SPRING + 6, np.where(c.x < foot, 1, -1) * (c.x - np.where(c.x < foot, x0, x1)) * .8); q = a / .125; n = np.floor(q); c.col = c.col * (.88 + .24 * chance(n, (c.x < foot) * 1., seed=9))[:, None] * (1 - .34 * np.exp(-((q - n - .5) ** 2 - .25) ** 2 / .0016))[:, None]; s.hit(b, c, False)
        for line in [s.halves(x0, x1, foot, first, last)[i] for i in which]:
            d = np.gradient(line, axis=0); n = unit(np.c_[d[:, 1], -d[:, 0]]); n = n * np.where(n[:, 1:] < 0, -1, 1); n[:, 0] = np.where(np.minimum(np.abs(line[:, 0] - x0), np.abs(line[:, 0] - x1)) < .01, 0, n[:, 0]); upper = line + unit(n) * 3.; lay = lambda q, h: np.c_[q[:, 0], np.full(len(q), h), q[:, 1]]; P = np.stack([lay(line, y - m * .2), lay(line, y + m * .55), lay(upper, y + m * .55), lay(upper, y - m * .1)]); out = np.tile(V(0, m, 0), (len(line), 1)); no = np.stack([np.c_[-n[:, 0], 0 * n[:, 0], -n[:, 1]], out, out, np.c_[n[:, 0], 0 * n[:, 0], n[:, 1]]]); rows = [(0, 0), (1, 0), (1, 1), (2, 1), (2, 3), (3, 3)]; b.add([grid(np.stack([P[i] for i, _ in rows]), np.stack([no[k] for _, k in rows]), ((1, 3), ()))], voussoirs, fine=.7)
        o = [(y, -2.9), (y + m * .8, -2.3), (y + m * .8, -1.6), (y, -1.2)]; P = np.array([[(x, *q) for x in band or (x0, x1)] for q in o]); rows, no = [], []
        for i in range(3): d = P[i + 1, 0] - P[i, 0]; n = unit(V(0, d[2] * m, -d[1] * m)); rows += [P[i], P[i + 1]]; no += [np.broadcast_to(n, (2, 3))] * 2
        b.add([grid(np.array(rows), np.array(no), ((1, 3), ()))], lambda c: s.coping(b, c), fine=.6); b.round([(0, 3.2), (.7, 3.), (.7, 2.2), (.45, 2.), (.45, 0)], put((foot, y, -13.), about('z', 90 * m)), s.ring * .95, 14, w=.2, fine=.7)
    def under(s, b, x0, x1, foot, first, last, which=(0, 1)):
        """What one sees between the piers: the vault, and the pier itself with a pointed foot against the water"""
        (y0, y1), w = s.y, s.HALF; dim = lambda c: (s.masonry(b, c), np.multiply(c.col, .8, out=c.col))
        for line in [s.halves(x0, x1, foot, first, last)[i] for i in which]: d = np.gradient(line, axis=0); n = unit(np.c_[d[:, 1], -d[:, 0]]); n = n * np.where(n[:, 1:] > 0, -1, 1); P = np.stack([np.c_[line[:, 0], np.full(len(line), h), line[:, 1]] for h in (y0, y1)]); b.add([grid(P, np.broadcast_to(np.c_[n[:, 0], 0 * n[:, 0], n[:, 1]], P.shape))], dim, fine=.22)
        s.pier(b, foot, s.SPRING)
    def pier(s, b, foot, top):
        (y0, y1), w = s.y, s.HALF; dim = lambda c: (s.masonry(b, c), np.multiply(c.col, .8, out=c.col)); tip = lambda w, far: [(foot - w, y0 - .6), (foot, y0 - far), (foot + w, y0 - .6), (foot + w, y1 + .6), (foot, y1 + far), (foot - w, y1 + .6)]
        if top == s.SPRING: b.stack(tip(w + .9, 1.6), [(s.SPRING - 1.4, 0), (s.SPRING + .2, 0)], lambda c: s.coping(b, c), fine=.35)
        b.stack(tip(w, .9), [(s.FOOT - 4, 0), (s.SPRING - 1.2, 0)], dim, fine=.3); b.stack(tip(w + .8, 3.4), [(s.deep, 0), (s.FOOT - 3, 0), (s.FOOT - .5, .8)], dim, fine=.3)
    def shade(s, b, name, x0, x1, foot, first, last):
        """The body of its shadow. It begins some steps behind the bank, or a dark wedge lies on the ground there."""
        row = lambda q: [(x, z + .6) for x, z in q[::2]]; a, e = s.halves(x0, x1, foot, first, last); near = [(x0 + 11, -.6)] if first else [(x0, -.6)]; away = [(x1 - 11, -.6)] if last else [(x1, -.6)]; a, e = (np.maximum(a, (x0 + 11, -99)) if first else a), (np.minimum(e, (x1 - 11, 99)) if last else e); b.cast_side(name, near + row(a) + [(foot - s.HALF + .5, s.deep), (foot + s.HALF - .5, s.deep)] + row(e)[::-1] + away, (s.y[0] + .6, s.y[1] - .6))

    # ---- in ruins
    def soot(s, b, c, much=.9):
        """Burnt towards the line where the way broke off, in ragged patches with an edge, whole planks and stones of them, and between them it is as it was. b.tears: for both banks (1 or -1, places across, where it broke at each)"""
        p = 0 * c.x
        for d, ys, lips in b.tears: far = (np.interp(c.y, ys, lips) - c.x) * d; p = np.maximum(p, step(36, 0, far) * (far > -60))
        P = c.P; q = 1.15 * p + .95 * (cloud(P * V(1, .55, 1), .11, 71, 3) - .5) + .8 * (cloud(P * V(1, .30, 1), .7, 75, 3) - .5); k, halo = step(.66, .78, q), step(.34, .74, q); c.col = c.col * (1 - .42 * much * halo[:, None] * V(.9, 1, 1.1).clip(0, 1)); c.lay(.84 * much * k, rgb(46, 39, 33) * (.55 + .95 * cloud(P * V(1, .2, 1), 1.3, 76, 2))[:, None]); c.lies -= .9 * k + .35 * halo
    def broken_(s, b, c):
        """What lies between blocks and beams: gravel, mortar and splinters, dark, with single pale bits"""
        q = c.P; bit, one = splinters(Turned(c, -.7, (.7, 1.3)), 1.7, 15, .30); n = cloud(q, .35, 51, 3); c.lay(c.all, s.wall * .68 + s.dark * .14, .95); c.col = c.col * (.44 + .62 * one + .7 * (n - .3))[:, None].clip(.12, 2) * (1 - .38 * bit)[:, None]; lath, grain = cloud(q * V(.9, .07, 1), .8, 64, 2), cloud(q * V(1, .06, 1), 1.9, 65, 2); wood = step(.60, .63, lath) * step(.40, .5, cloud(q, .13, 66, 2)); c.lay(.92 * wood, s.way * .62 * (.35 + 1.3 * grain)[:, None]); c.lay(.8 * step(.59, .60, lath) * (1 - step(.605, .63, lath)), rgb(20, 17, 15)); c.lay(.8 * (one > .84) * (1 - bit), s.ring * .84); c.lay(.7 * step(.52, .62, cloud(q, .16, 55, 3)), rgb(36, 31, 26)); c.col = c.col * s.lit; c.lies -= .55
        if s.winter: c.lies += 1.1 * step(.54, .64, cloud(q, .22, 57, 3)) * (1 - bit)
    def block_(s, b, c):
        """One stone or a piece of the vault: its faces even, each of another tone, pale where it broke last, black with soot on one side"""
        n = cloud(c.P, .5, 58, 3); who = chance(np.round(c.N[:, 0] * 2.2), np.round(c.N[:, 1] * 2.2), seed=5); c.lay(c.all, mix(np.broadcast_to(s.wall * .86, c.col.shape), np.broadcast_to(s.ring * .94, c.col.shape), step(.3, .7, cloud(c.P, .12, 59, 2))), .92); c.col = c.col * (.88 + .34 * who + .44 * (n - .5))[:, None]; c.lay(.72 * step(.55, .66, cloud(c.P, .17, 60, 3)), rgb(44, 38, 33)); c.col = c.col * s.lit; c.lies -= .25
        if s.winter: c.lies += .9 * step(.44, .58, cloud(c.P, .3, 61, 2))
    def beam_(s, b, c):
        """Old heavy timber, charred, with its grain and a few pale streaks where it is still wood"""
        q = c.L * V(.10, 1.5, 1.5); n, m = cloud(q, 1., 3, 2), cloud(c.L * V(.2, 1, 1), .33, 62, 3); c.lay(c.all, mix(np.broadcast_to(s.dark * .46, c.col.shape), np.broadcast_to(s.way * .78, c.col.shape), .85 * step(.44, .62, m)), .9); c.col = c.col * (.50 + 1.0 * n)[:, None]; c.lay(.6 * step(.38, .28, n), rgb(24, 20, 17)); c.col = c.col * s.lit; c.lies -= .5
        if s.winter: c.lies += .9 * step(.52, .62, cloud(c.P, .35, 63, 2))
    def sheet(s, b, c):
        """The way and both pavements on one sheet"""
        side = np.abs(c.y - s.mid) > s.step; s.deck(b, c); col, lies, rough = c.col.copy(), c.lies.copy(), c.rough.copy(); c.lies[:] = 0; s.pavement(b, c); c.col, c.lies, c.rough = np.where(side[:, None], c.col, col), np.where(side, c.lies, lies), np.where(side, c.rough, rough)
    def floor_(s, b, c):
        """The same for an end that hangs"""
        s.sheet(b, c); s.soot(b, c); c.col = c.col * s.lit
        # gravel that the blast threw back onto it, with an edge
        far = np.min([np.where((np.interp(c.y, ys, lips) - c.x) * d > -60, (np.interp(c.y, ys, lips) - c.x) * d, 99) for d, ys, lips in b.tears], 0); k = step(.55, .63, 1 - far / 30 + 1.1 * (cloud(c.P, .24, 72, 3) - .5)) * (far < 28); col, lies = c.col.copy(), c.lies.copy(); c.lies[:] = 0; s.broken_(b, c); c.col = mix(col, c.col, .9 * k); c.lies = lies + k * (c.lies - lies)
    def fallen(s):
        """Both ends still stand with a pier each. Their way bends down a little and breaks off plank by plank, and before the break lies what came down: whole blocks, charred beams across each other, gravel between them. It lies high and nearly level and then goes down steeply, since a bank that slopes would cut a slope of ours into flaps. Between both ends stumps of piers, blocks and beams."""
        e = s.broken; b = Bridge(lambda c: (s.masonry(b, c), s.soot(b, c, .7)), e, 'ruin'); b.quality = 72, 70; y0, y1 = s.y; far = (s.ends[2] - s.ends[1]) / 2; stone, block, charred = (lambda c: s.broken_(b, c)), (lambda c: s.block_(b, c)), (lambda c: s.beam_(b, c))
        for name, d in ((LEFT_, 1), (RIGHT, -1)):
            b.on(name); first = d > 0; x0, x1 = (e[0], e[1]) if first else (e[2], e[3]); bank, tear = (x0, x1) if first else (x1, x0); foot = s.ends[1] - far if first else s.ends[2] + far; g = np.random.default_rng(4 if first else 7)
            # the break: every few planks end elsewhere, so it has corners
            cuts = [y0 + .3]
            while cuts[-1] < y1 - 9: cuts.append(cuts[-1] + g.uniform(3.2, 10.5))
            cuts[-1] = y1 - .3; ys = np.array([q for a, c_ in zip(cuts, cuts[1:]) for q in (a + .01, c_ - .01)]); n = len(ys); pairs = lambda v: np.repeat(v, 2); m_ = len(cuts) - 1; wave = lambda n=5: np.interp(ys, np.linspace(ys[0], ys[-1], n), g.uniform(-1, 1, n))
            lip = bank + d * (29 + 6 * wave() + pairs(g.uniform(-4.5, 4.5, m_)) + g.uniform(-.7, .7, n)); out = tear + d * (-6 + 5 * wave(6) + g.uniform(-1.5, 1.5, n)); low = -5.6 + 1.4 * wave(); b.tears.append((d, ys, lip))
            sag = lambda x, y: .1 + .9 * step(0, 7, (x - bank) * d) - 1.5 * np.clip(((x - bank) * d - 17) / np.maximum((np.interp(y, ys, lip) - bank) * d - 17, 1), 0, 1) ** 2 * (.75 + .25 * np.sin(y * .11 + d))       # nobody drives here any more, and a hand higher than the whole way the ground of the bank does not hide it
            rows = np.array([[(bank - d * 8, y, 1.) for y in ys]] + [[(bank + (l - bank) * t, y, sag(bank + (l - bank) * t, y)) for y, l in zip(ys, lip)] for t in (0, .2, .4, .55, .7, .85, 1)]); rows[:, [0, -1], 1] = s.mid - s.inner, s.mid + s.inner; no = men.normals(rows, False); b.on(f'{name} edge'); b.add([grid(rows, no * np.where(no[..., 2:] < 0, -1, 1))], lambda c, bank=bank, d=d: (s.floor_(b, c), b.left(c, bank, -d, (s.mid - s.inner, s.mid + s.inner))), fine=1.); b.on(name)
            # how thick the way was, seen at the break; what lies before it, and back below it to the pier
            thick = np.array([[(l + d * o, y, sag(l, y) - h) for l, y in zip(lip, ys)] for o, h in ((0, 0), (.15, 2.6))]); b.add([grid(thick, np.broadcast_to(V(d, 0, .2) / 1.02, thick.shape))], lambda c: (s.beam_(b, c), np.multiply(c.col, .8, out=c.col)), fine=.8)
            top = lambda x, y: np.interp((x - np.interp(y, ys, lip)) * d / np.maximum((np.interp(y, ys, out) - np.interp(y, ys, lip)) * d, 1), (-.01, 0, 1), (sag(x, y), sag(np.interp(y, ys, lip), y) - 2.2, np.interp(y, ys, low)))
            slope = [[(l + (o - l) * t + (0 if j in (0, n - 1) else g.uniform(-1.3, 1.3) * (0 < t < 1)), y, a + (z - a) * t + (0 if t == 0 else g.uniform(-.9, 1.6))) for j, (y, l, o, z, a) in enumerate(zip(ys, lip, out, low, sag(lip, ys) - 2.2))] for t in (0, .2, .4, .6, .8, 1)]; under = [[(o + d * (q + (0 if j in (0, n - 1) else g.uniform(-.9, .9))), y, z - h + g.uniform(-.8, .8)) for j, (y, o, z) in enumerate(zip(ys, out, low))] for q, h in ((1.2, 3.5), (.6, 7.5), (-3., 11.))] + [[(foot + d * (s.HALF + .2), y, s.SPRING) for y in ys]]
            b.add([crag(slope, lambda P: P * 0 + V(.3 * d, 0, 1))], stone, fine=.8); b.add([crag([slope[-1], *under], lambda P: P * 0 + V(d, 0, -.1))], lambda c: (s.broken_(b, c), np.multiply(c.col, .7, out=c.col)), fine=.5)
            lo = bank + d * 14.6
            for m, y, j in ((-1, y0, 0), (1, y1, n - 1)):
                stop = lip[j] - d * (2 if m * d > 0 else 6); s.parapet(b, *sorted((lo, stop)), y, m); [s.pilaster(b, x, y, m) for x in s.ends[1] + (np.arange(-8, 16) + .5) * far / 2 if min(lo, stop) + 3 < x < max(lo, stop) - 2]; z = s.TOP - .5; edge = [(r[j][0], r[j][2]) for r in slope + under[:-1]]
                half = s.bank_arch(foot - d * s.HALF, bank + d * s.BANK[0]).tolist(); loop = [(bank, .05), (bank, s.BANK[1]), (bank + d * s.BANK[0], s.BANK[1]), *half, (foot + d * s.HALF, s.SPRING), *edge[::-1], (stop + d * 1., .6), (stop, z), (lo, z), (lo, 1.9), (bank + d * 8, 1.9)]; s.side(b, loop, y, m); s.end(b, bank, lo, y, m, d)
                s.rings(b, *((x0, x1) if first else (x0, x1)), foot, y, m, first, not first, (0 if first else 1,), band=(min(bank, lip[j]), max(bank, lip[j]))); b.cast_(name, [(min(lo, stop), y - m * .4), (max(lo, stop), y - m * .4), (max(lo, stop), y - m * (s.WALL - .2)), (min(lo, stop), y - m * (s.WALL - .2))][::int(-m)], (-1, s.TOP - .3))
                # a piece of the parapet that lies before the break, and on one side a beam that stands out over the water
                if m * d > 0: b.add(stick([(stop - d * 5, y - m * 3.2, 1.4), (out[j] + d * 9, y - m * 1., -1.6)], 2.4, 2.1, 0), charred, fine=.7); b.cast_(name, [(stop, y - m * 3.2 - 1), (out[j] + d * 8, y - m - 1), (out[j] + d * 8, y - m + 1), (stop, y - m * 3.2 + 1)][::int(d)], (-1.4, -.2))
                b.add(stick([(stop + d * 3, y - m * 4, -.6), (stop + d * 14, y - m * 10, -2.6)], 3.4, 4., 0), block, fine=.7)
            s.under(b, x0, x1, foot, first, not first, (0 if first else 1,)); a = s.halves(x0, x1, foot, first, not first)[0 if first else 1][::2]; a = np.maximum(a, (x0 + 11, -99)) if first else np.minimum(a, (x1 - 11, 99)); mean = float(np.mean(out)); body = [(bank + d * 11, -.6), *[(x, z + .6) for x, z in a], (foot - d * s.HALF, s.deep), (foot + d * s.HALF, s.deep), (foot + d * s.HALF, s.SPRING), (mean - d * 4, -17.), (mean - d * 1, -7.5), (float(np.mean(lip)), -4.5)]; b.cast_side(name, body if first else body[::-1], (y0 + .6, y1 - .6))
            # heavy beams, most of them along the break as the planks lay, across each other; blocks on them, before them and on the way
            for i in range(round(24 * s.half / 68)):
                long = g.uniform(11, 20) if i % 3 else g.uniform(24, 44) * min(1., s.half / 60); turn = math.radians(g.normal(90, 13) if i % 4 else g.uniform(20, 160)); y = g.uniform(y0 + 6, y1 - 6); x = float(np.interp(y, ys, lip)) + d * g.uniform(-9, 22); p = V(x - math.cos(turn) * long / 2, y - math.sin(turn) * long / 2, 0); q = 2 * V(x, y, 0) - p
                if min(p[1], q[1]) < y0 + 2.5 or max(p[1], q[1]) > y1 - 2.5: continue
                wide = g.uniform(1.7, 3.3); up = .5 + .8 * (i % 3); p[2], q[2] = (float(top(*w[:2])) + up + g.uniform(0, .7) for w in (p, q)); made = stick([p, q], wide, wide * .8, 0); b.add(made, charred, fine=.7)
                if long > 20: side = unit(V(-(q - p)[1], (q - p)[0], 0)) * wide * .42; b.cast_(name, [(p + side)[:2], (p - side)[:2], (q - side)[:2], (q + side)[:2]], (min(p[2], q[2]) - .3, max(p[2], q[2]) + .5))
            for i in range(round(27 * s.half / 68)): y = g.uniform(y0 + 5, y1 - 5); x = float(np.interp(y, ys, lip)) + d * (g.uniform(1, 25) if i % 4 else g.uniform(-11, 0)); r = g.uniform(2.6, 5.4) if i % 3 else g.uniform(5, 7.5); o = np.array([(-.5, -.42), (.2, -.5), (.5, -.2), (.46, .34), (.1, .5), (-.42, .44)]) + g.uniform(-.08, .08, (6, 2)); b.add(solid([np.c_[o * (r, r * g.uniform(.6, 1.)) * k, np.full(6, z * r)] for z, k in ((-.34, 1.), (.30, .84))], 0), block, put((x, y, float(top(x, y)) + .12 * r), turned(('x', g.uniform(-22, 22)), ('y', g.uniform(-22, 22)), ('z', g.uniform(0, 360)))), fine=.7)
            mid_ = float(np.mean(lip + out)) / 2; b.chunks((mid_, s.mid, -3.6), (12, s.half * .9), 12, (1.3, 2.9), block, seed=7 if first else 9, high=1., fine=.6); b.chunks((float(np.mean(lip)) - d * 7, s.mid, .2), (9, s.half * .92), 13, (1., 2.5), block, seed=17 if first else 19, fine=.6); s.wreck(b, (foot + d * 24, s.mid + (18 if first else -16)), 13, 3 if first else 4)
        b.on(SPAN); x = (e[1] + e[2]) / 2; s.pier(b, x, s.SPRING - .5); w = s.HALF; g = np.random.default_rng(9); ys = np.linspace(y0 - .5, y1 + .5, 19); top_ = s.SPRING - 1.2 + np.where(np.abs(ys - s.mid - 14) < .36 * s.half, 11, 3.5) * g.uniform(.35, 1.1, 19); net_ = [[(x + o + g.uniform(-.9, .9) * (k < 1), y, (s.SPRING - 2) + (h - s.SPRING + 2) * k) for y, h in zip(ys, top_)] for o, k in ((-w, 0), (-w * .96, .6), (-w * .55, .95), (w * .1, 1), (w * .7, .8), (w * .97, .5), (w, 0))]; b.add([crag(net_, lambda P: (P - V(x, 0, s.SPRING - 6)) * V(1, 0, 1))], stone, fine=.6)
        for a, q in (((x - 13, s.mid + 27, s.SPRING - 16), (x + 19, s.mid + 20, s.SPRING + 13)), ((x + 12, s.mid + 33, s.SPRING - 17), (x - 9, s.mid + 13, s.SPRING + 9)), ((x + 2, s.mid - 31, s.SPRING - 9), (x + 20, s.mid - 41, s.SPRING + 3))): b.add(stick((a, q), 2., 1.7, 0), charred, fine=.6)
        s.wreck(b, (x + 20, s.mid - 24), 14, 12); s.wreck(b, (x - 21, s.mid + 26), 13, 13); b.cast_(SPAN, [(x - w, y0), (x + w, y0), (x + w, y1), (x - w, y1)], (s.deep, s.SPRING + 1))
        return b.done()
    def wreck(s, b, at, r, seed):
        """What lies in the river: whole blocks of the arches with sharp edges, askew and half under water, and smaller ones round them"""
        g = np.random.default_rng(seed); skin = lambda c: s.block_(b, c)
        for i in range(4):
            a = i * 1.7 + g.uniform(0, 1); x, y, h = g.uniform(7, 12), g.uniform(6, 10), g.uniform(4.5, 8); M = put((at[0] + .62 * r * math.cos(a), at[1] + 1.1 * r * math.sin(a), s.SPRING - 10.5 + g.uniform(-3, 2.5)), turned(('x', g.uniform(-34, 34)), ('y', g.uniform(-38, 38)), ('z', g.uniform(0, 180)))); q = np.array([(-.5, -.5), (.18, -.5), (.5, -.22), (.5, .34), (.24, .5), (-.38, .5)]) + g.uniform(-.07, .07, (6, 2)); b.add(solid([np.c_[q * (x, y) * k, np.full(6, z)] for z, k in ((-h / 2, .88), (h / 2, 1.))], 0), skin, M, fine=.6)
        b.chunks((*at, s.SPRING - 13), (r * 1.1, r * 1.6), 7, (2.6, 5.5), skin, seed, high=4, fine=.6)
