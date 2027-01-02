# What the posts of the maps are made of, in which soldiers stand and shoot: the bunker of concrete, the watch towers, the Great Wall. On top of the toolbox (../buildings/kit.py).
#
#   Post        a building with four states: whole, damaged, ruin (the game's `_e`) and rubble (`_r`), and the first two once more with soldiers in it: held, held_damaged. Sandbags, wire, flag and strip of colour that they bring stay the game's; the planks before windows and doors are ours (`nailed`)
#               Three of them have all six once more for winter: winter, winter_held, winter_damaged .. (`snowed`, `b.winter`), since people know them by their white roofs; then no sand has to lie on those roofs in the desert
#   smoked      where it has burnt: black tongues that begin at openings and hits (`b.tongue`) and are drawn upwards, the wall clear between them
#   names       the game's models that one file stands for: day, night, snow, night in snow, each also held by soldiers
#   cut, broken a body of which a corner is broken off along a ragged line, with steel in the break; `holes` in its top
#   ruins       a heap of its own pieces
#   slopes      a roof of flat faces between two outlines, with holes in which one sees its rafters
#   merlons, frame_of, shutter, pane_window   what stands on and in the walls of towers
# Paint: boarded_concrete (walls: the boards it was poured between), poured (what one sees from above), stones (walls of dressed or of rough stone), slated (roofs), beaten (flat roofs of earth)
import json, struct
from buildings import kit as toolbox
from houses import town
from buildings.kit import *
from vehicles.kit import face, solid, inset, lathe

_ALL, _WINTER, _PLATE = ' whole damaged ruin rubble held held_damaged', ' winter winter_damaged winter_ruin winter_rubble winter_held winter_held_damaged', ' whole damaged'          # held: with soldiers in it, and planks nailed before its windows; of the other towers one file does for both
HOUSES = {'cbtower03': 'post_minaret' + _ALL, **{k: v + _ALL + _WINTER for k, v in dict(cbbunker01='post_bunker', cbtower2='post_guard', cbtower='post_wood').items()}, **dict.fromkeys(('cbtower01', 'cbtower02', 'cbtower04', 'cbtower05'), 'post_spires'), **dict.fromkeys(('cbtower01_tr', 'cbtower02_tr', 'cbtower04_tr', 'cbtower05_tr'), 'post_bibs' + _PLATE)}
LETTER = {'whole': '', 'damaged': 'd', 'ruin': 'e', 'rubble': 'r'}
WEATHER = '', 'n', 's', 'sn'
GREY, PALE, STEEL_, BAR = rgb(148, 149, 149), rgb(206, 206, 202), rgb(92, 96, 96), rgb(96, 62, 44)

def plain(state):
    """Of `winter_held_damaged`: (damaged, held?, winter?)"""
    bare = state.replace('winter', '').replace('held', '').strip('_') or 'whole'; return bare, 'held' in state, state.startswith('winter')
def names(house, state, weather=WEATHER, ruins=WEATHER, ruin_held=False):
    """weather: by which its whole and damaged models end, ruins: the other two. Of those with files of their own for winter (HOUSES) each names its own half"""
    bare, held, winter = plain(state); mine = lambda w: 'winter' not in HOUSES[house] or ('s' in w) == winter; return ['_'.join(filter(None, (house, LETTER[bare] + w + g))) for g in (('g',) if held else ('', 'g') if ruin_held and bare == 'ruin' else ('',)) for w in (weather if bare in ('whole', 'damaged') else ruins) if mine(w)]
def rect(x0, x1, y0, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

def rect_(x0, x1, y0, y1, z): return [(x, y, z) for x, y in rect(x0, x1, y0, y1)]

class Post(Building):
    """burns: (x, y, z, radius) by state, where it has burnt: small, for what lies level. Soot on walls: `b.tongue`. film: how much darker all of it is, by state; marks: how many shells have left their pale spot on it. charred: of what has fallen so much is black: it has no openings left out of which soot could come. b.battered: (how black its stones are in spots, on how many a shot has left its ring)"""
    def __init__(b, coat, state, burns, hidden, keep=(), points=512, film=(0, .22, .34, .42), marks=(0, .22, .30, .2), charred=0., wire=()):
        """keep: what of the game's stays, a list: while soldiers hold it, a tuple: always. wire: the names of the game's wire, which in winter goes for ours (`coils`)"""
        state, b.held, b.winter = plain(state); keep = keep if b.held or not isinstance(keep, list) else []; i = list(LETTER).index(state)
        super().__init__(coat, state, [*hidden[state], *(wire if b.held and b.winter else ())], 1, keep); b.ruin, b.down, b.points, b.soot, b.film, b.marks, b.charred, b.tongues = state == 'ruin', state == 'rubble', points, list(burns[state]), film[i], marks[i], charred * (state == 'rubble'), []; b.battered = None
    def walls(b, *a, **k): _torn[0] = True; super().walls(*a, **k); _torn[0] = False
    def casts(b, plan, z): super().casts(plan, z); b.cast[-1] = [Sheet(v_lean(b.lean, sh.at), sh.normal @ b.lean[:3, :3].T, sh.flat, sh.tri) for sh in b.cast[-1]]
    def tongue(b, plan, side, at, z, wide, up, much=1.):
        """Fire has come out of the side of an outline, `at` along it and at the height z: a tongue of soot, `wide` at its root and `up` high. Say it before you build; it leans as what is built then does"""
        b.tongues.append((*on_wall(plan, side, at, z, 0)[:2, 3], z, wide / 2, up, much))
    def share(b, sheets, paint, places, **k):
        """As the toolbox's, and what a tongue of soot reaches has a picture of its own"""
        mid, size = sheets[0].at.mean(0), np.linalg.norm(np.ptp(np.concatenate([sh.at for sh in sheets]), axis=0)) / 2; far = lambda p, t: math.hypot(p[0] - t[0], p[1] - t[1]) < 1.3 * t[3] + .6 * min(size, 3.) and t[2] - 1 - .8 * size < p[2] < t[2] + t[4] + .8 * size
        hit = [any(far((M @ (*mid, 1))[:3], t) for t in b.tongues) or any(np.linalg.norm((b.lean @ M @ (*mid, 1))[:3] - V(*q[:3])) < 1.3 * q[3] + 1 for q in b.soot) for M in places]; new = lambda: [Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets]
        for group in [[M for M, on in zip(places, hit) if not on]] + [[M] for M, on in zip(places, hit) if on]: group and b.add(new(), paint, group, **k)
    def painter(b, paint):
        """In winter snow on all that looks up; then the soot, and where it is no snow and no sand lies"""
        coat = super().painter(paint)
        if not (b.hurt or b.winter): return coat
        back, tongues, soot = np.linalg.inv(b.lean), list(b.tongues), list(b.soot)
        def skin(c):
            coat(c); k = c.all * 0
            if getattr(c, 'has_burnt', False): return                    # a frame is painted as its wall is, and then once more as itself
            c.has_burnt = True
            for i, (*p, r) in enumerate(soot): k = np.maximum(k, step(1.15, .45, np.linalg.norm(c.P - V(*p), axis=1) / r + .9 * (cloud(c.P, .3, 31 + i, 3) - .5)))
            if b.winter: snowed(c, k)
            if b.hurt: smoked(c, v_lean(back, c.P), tongues, b.film, b.marks); c.lies -= .9 * k
            if b.battered and np.ptp(c.L, axis=0).max() > 2.5: grained(c, b.battered[0]); struck(c, b.battered[1])
            if b.charred: n = step(.50, .62, .6 * cloud(c.P * V(1, 1, .7), .15, 21, 3) + .4 * cloud(c.P, .55, 23, 2) + .35 * (b.charred - .5)); c.lay(.92 * n, SOOT * (.7 + .5 * cloud(c.P, .8, 11, 2))[:, None]); c.lies -= .8 * n
        return skin
def snowed(c, burnt=0., much=1., seed=9):
    """Snow as thick as people know it on these in winter: painted, since the drawing's own is a thin one: white on all that looks up, thinner where it is steep and where the wind has been, none where it has burnt (or `c.no_snow`). The drawing lays only a little more on it, or it is whiter than the ground"""
    if getattr(c, 'no_snow', False): return
    n = cloud(c.P, .15, seed, 3); k = np.clip(much * step(.30, .58, c.N[:, 2] + .5 * (n - .5)) * (1 - .34 * step(.50, .66, cloud(c.P, .11, seed + 4, 3))) - 1.1 * burnt * step(.3, .55, n + .5 * burnt), 0, 1) * (c.glow.sum(1) < .05); c.lay(k, mix(rgb(198, 206, 220), rgb(228, 233, 243), step(.35, .6, cloud(c.P, .5, seed + 2, 2)))); c.lies -= .75 * k
def white(b):
    """Thick snow on a roof, blown into soft runs down from its top; once it is hit, black with soot between them: one sees from every side that it is"""
    dirty = .0 if not b.hurt else .62 if not b.ruin else .9
    def paint(c):
        turn, r = np.arctan2(c.b, c.a), np.hypot(c.a, c.b); run = lambda k, seed: cloud(np.c_[np.cos(turn) * k, np.sin(turn) * k, r * .05], .9, seed, 3); c.lay(c.all, SNOW * V(.84, .86, .93)); c.lay(.4 * step(.48, .68, run(4.5, 4)), rgb(182, 192, 214)); c.lay(.34 * step(.50, .62, cloud(np.c_[np.cos(turn) * 16, np.sin(turn) * 16, r * .5], .9, 21, 2)), rgb(150, 160, 190)); c.lay(.5 * step(.52, .40, cloud(np.c_[np.cos(turn) * 13, np.sin(turn) * 13, r * .45], .9, 27, 2)) * (1 - dirty), rgb(236, 240, 248)); k = dirty * step(.47, .62, run(2.6, 14) + .12 * step(8, 1, r)); c.lay(k, SOOT * 1.5); c.lies -= .6 + .6 * k; c.no_snow = True; c.edge = c.edge * 0 + 9          # no light along its edges, or it is an umbrella with ribs
    return paint
def smoked(c, P, tongues, film=.22, marks=0., seed=5):
    """Fire came out of openings and hits: from each of `tongues` (x, y, height, half its width, how high, how much) soot goes up, black at its root, torn into threads, a grey veil where it ends. Between them the wall is only dusty: one still sees of what it is. P: the places as they were before it leant"""
    run, fine, wave = cloud(P * V(1, 1, .11), .95, seed + 3, 3), cloud(P, .8, seed + 6, 2), cloud(P * V(1, 1, .45), .30, seed + 12, 3); rough = 1.5 * (run - .5) + .7 * (fine - .5); k, far = c.all * 0, c.all * 0
    for i, (x, y, z, w, up, much) in enumerate(tongues):
        h = (P[:, 2] - z) / up; u = np.hypot(P[:, 0] - x, P[:, 1] - y) / (w * (1.05 + .25 * np.clip(h, 0, 1))) + 1.5 * (wave - .5); low = step(-.9, .15, h * up / w + .8 * (wave - .5) - .45 * u + .5 * rough)
        k = np.maximum(k, much * np.clip(1.5 - .95 * np.maximum(u, 0) - .85 * np.clip(h, 0, 2) + rough, 0, 1.1) * low); far = np.maximum(far, much * np.clip(1.5 - .62 * np.maximum(u, 0) - .62 * np.clip(h, 0, 3) + .6 * rough, 0, 1) * low)
    dusty = film * (1 - .8 * (c.col.min(1) > .8)) * (.75 + .5 * step(.4, .62, cloud(P * V(1, 1, .2), .2, seed + 9, 3))); c.col = c.col * (1 - dusty[:, None] * V(.92, 1., 1.04)); veil, core = np.maximum(step(.06, .6, k), .62 * step(.15, 1., far)), step(.34, .86, k); c.col = c.col * (1 - veil[:, None] * V(.50, .55, .58)); c.lay(.94 * core, SOOT * (.7 + .5 * fine)[:, None]); c.lies -= .9 * veil + .25; c.glow = c.glow * (1 - step(.75, 1., k))[:, None]
    if marks and np.ptp(c.L, axis=0).max() > 4.5: shot(c, marks * (np.abs(c.N[:, 2]) < .6), rgb(150, 142, 128), seed + 2, 4.4)
SNOW = rgb(224, 230, 242)
def drift(b, plan, z, high=.7, out=.35, fine=.6, turn=None):
    """A bank of snow along an outline, or a cushion on a sill: rounded above"""
    p = np.array([(*q, 0.) for q in flatly(plan)]); rows = [np.c_[inset(p, V(0, 0, 1), d, False)[:, :2], np.full(len(p), h)] for d, h in ((-out, z), (-out * .9, z + high * .45), (high * .35, z + high * .9), (high * 1.1, z + high))]; b.add(solid(rows, 0), lambda c: (c.lay(c.all, SNOW), c.__setattr__('lies', c.lies - .6)), turn, fine=fine)


# ---------------------------------------------------------------- barbed wire for winter
def barbed(wide=512, high=128, long=15., tall=3.55, seed=8, k=4):
    """The picture of a roll of barbed wire from its side: black loops that run into each other, a quarter of a unit thick, and a veil beside them that is itself a hole keeps them as thick from afar, where points of the picture are laid together"""
    from PIL import Image, ImageDraw
    g = np.random.default_rng(seed); n = 6; t = np.linspace(-.5, n + .5, 2400); w = t * 2 * np.pi; at = [np.interp(t, np.arange(-1, n + 2), g.uniform(lo, hi, n + 3)) for lo, hi in ((1.3, 1.7), (1.25, 1.5), (-.3, .3))]; u, v = (t / n) * (long - 1.6) + .8 - at[0] * np.sin(w), tall / 2 + at[1] * np.cos(w) + at[2] * np.sin(w); X, Y = wide * k / long, high * k / tall; im = Image.new('L', (wide * k, high * k)); d = ImageDraw.Draw(im)
    def dots(u, v, r, full): [d.ellipse([(x - r) * X, (tall - y - r) * Y, (x + r) * X, (tall - y + r) * Y], fill=full) for x, y in zip(u, np.clip(v, .2, tall - .2))]
    dots(u, v, .24, 50); dots(u, v, .135, 255)
    for i in range(20, len(u), 110): s_ = g.uniform(0, np.pi); q = np.linspace(-.5, .5, 9); dots(u[i] + q * math.cos(s_), v[i] + q * math.sin(s_), .08, 255)
    a = np.maximum(np.asarray(im.resize((wide, high), Image.BOX)) / 255., toolbox.HOLE); return np.dstack([np.broadcast_to(rgb(25, 23, 23), (high, wide, 3)), a])
_wire = toolbox.wire
toolbox.wire = lambda loops=False, **k: barbed() if loops else _wire(**k)
def coils(b, places):
    """Rolls of wire as long and wide as those that soldiers bring, where theirs are: (x, y, z of the middle of its foot, along which axis, a matrix in which it leans). The game's own gets white under the snow that the drawing lays on all that looks up, and black wire on a white roof is how one sees from afar that a post is held. So in winter ours lies there, and it looks to the side"""
    b.wiring = dict(loops=True); nets = []
    for x, y, z, way, M in places:
        d, s = (V(7.5, 0, 0), V(0, 1.77, 0)) if way == 'x' else (V(0, 7.5, 0), V(1.77, 0, 0))
        for k in (1, -1): p = V(x, y, z); nets.append(v_lean(M, np.array([[p - d - s * k, p + d - s * k], [p - d + s * k + V(0, 0, 3.55), p + d + s * k + V(0, 0, 3.55)]]).reshape(-1, 3)).reshape(2, 2, 3))
    at = np.array(nets); b.wires.append((b.part, at, unit(V(.64, -.64, .1)), np.broadcast_to(np.array([[(0, 0), (1, 0)], [(0, 1), (1, 1)]], float), (*at.shape[:3], 2)).copy()))
def small(path, sheet=None, of=town.small):
    """As the town's, which takes the last material for that of the shared picture: here the wire's comes before it"""
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top = json.loads(f[20:20 + n]); m = top['materials']
    if sheet and m[-1]['name'] == 'wire':
        m[-2:] = m[:-3:-1]; i = len(m) - 1
        for q in top['meshes']:
            for p in q['primitives']: p['material'] = {i: i - 1, i - 1: i}.get(p['material'], p['material'])
        text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(text) + len(f) - 20 - n) + struct.pack('<I4s', len(text), b'JSON') + text + f[20 + n:])
    of(path, sheet)
town.small = small


# ---------------------------------------------------------------- faces with several holes (by the maker of the works, industry_parts.py)
def _cut(loops):
    """Ears off one outline to which each hole is joined by a cut. loops: the first against the clock, the holes with it. Out: triangles"""
    q = np.concatenate(loops); cross = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0]); first = np.cumsum([0] + [len(l) for l in loops]); rings = [list(range(a, b)) for a, b in zip(first, first[1:])]; ring, left = rings[0], sorted(rings[1:], key=lambda r: -q[r, 0].max())
    def within(r, i, v): p, u, n = (q[r[(i + k) % len(r)]] for k in (-1, 0, 1)); one, two = cross(u, n, v) > 0, cross(p, u, v) > 0; return one and two if cross(p, u, n) > 0 else one or two          # does the way to v begin on the inner side of this corner? At a corner that has been joined already only one of its copies is right
    while left:
        hole = left.pop(0); all_ = [ring, hole, *left]; a = np.array([x for r in all_ for x in r]); b = np.array([x for r in all_ for x in r[1:] + r[:1]])
        for k in np.argsort(np.linalg.norm(q[ring][:, None] - q[hole][None], axis=-1), axis=None):
            i, j = divmod(k, len(hole)); u, v = q[ring[i]], q[hole[j]]
            if within(ring, i, v) and within(hole, j, u) and not ((cross(u, v, q[a]) * cross(u, v, q[b]) < 0) & (cross(q[a], q[b], u) * cross(q[a], q[b], v) < 0) & (a != ring[i]) & (b != ring[i]) & (a != hole[j]) & (b != hole[j])).any(): break
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, at = [], 0
    while len(ring) > 3:
        for k in range(len(ring)):
            i = (at + k) % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1)); p = q[[x for x in ring if x not in (a, b, c)]]
            if cross(q[a], q[b], q[c]) > 0 and not ((cross(q[a], q[b], p) >= 0) & (cross(q[b], q[c], p) >= 0) & (cross(q[c], q[a], p) >= 0)).any(): break
        else: i = at % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1))
        tri.append((a, b, c)); ring.pop(i); at = i + 1
    return np.array(tri + [tuple(ring)])
_torn = [False]                                                          # while walls are made: near a corner the upper line of a torn one runs a little over its end
def triangles(outline, holes=()):
    """As the toolbox's, for a wall with rows of windows: there corners lie on one line and no ear comes off. So they are moved by a hair while it is cut up, and the areas are compared."""
    loops = [flatly(outline) * 1.] + [flatly(h) for h in holes]; loops[0][:, 0] = np.clip(loops[0][:, 0], *(sorted(loops[0][:2, 0]) if _torn[0] else (-1e9, 1e9))); loops = [q if (turning(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(loops)]; q = np.concatenate(loops); want = abs(turning(loops[0])) - sum(abs(turning(h)) for h in loops[1:]); cuts = np.cumsum([len(l) for l in loops])[:-1]; best = None
    for seed in range(6):
        tri = _cut(np.split(q + np.random.default_rng(seed).uniform(-1, 1, q.shape) * 1e-3, cuts)); u, v = q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]]; off = abs(np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]).sum() / 2 - want)
        if best is None or off < best[0]: best = off, tri
        if off < 1e-3 * want + .05: break
    else: best[0] > .01 * want and print('A FACE WITH HOLES IS NOT CUT UP RIGHT:', round(best[0], 2), 'of', round(want, 1))
    return q, best[1]
toolbox.triangles = triangles
_loop = toolbox.o_loop
def o_loop(o, slope):
    """As the toolbox's; an arch below 0 is a horseshoe: that is the radius of its round, wider than the opening below"""
    if o.arch >= 0: return _loop(o, slope)
    a, r, y = o.wide / 2, -o.arch, o.high - o.low + o.arch; t = math.acos(min(a / r, 1)); return flatly([(-a, 0), (a, 0)] + [(r * math.cos(s), y + r * math.sin(s)) for s in np.linspace(-t, np.pi + t, 13)]) * (1, slope)
toolbox.o_loop = o_loop

def pack(v, top=0):
    """As the toolbox's, but each piece goes where what lies there already is lowest, so less of the picture stays empty"""
    N, P = tank.SIZE, 2; items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in v.pieces for sh in p.sheets]; order = sorted(range(len(items)), key=lambda i: (-min(items[i][3]), -max(items[i][3])))
    def fit(k):
        high, out = np.zeros(N, int), {}
        for i in order:
            long, short = (math.ceil(f(items[i][3]) * k) + 2 * P for f in (max, min)); best = None
            for turned, (w, h) in enumerate(((long, short), (short, long))):
                if w > N: continue
                y = np.lib.stride_tricks.sliding_window_view(high, w).max(1); x = int(np.argmin(y))
                if y[x] + h <= N and (best is None or y[x] + h < best[0]): best = y[x] + h, x, int(y[x]), w, turned
            if best is None: return None
            t, x, y, w, turned = best; high[x:x + w] = t; out[i] = x + P, y + P, turned
        return out
    lo, hi = .5, 60.
    for _ in range(12): m = (lo + hi) / 2; lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.1f} points a unit')
    for i, (p, sh, least, size) in enumerate(items): x, y, turned = where[i]; sh.spot = lambda q, o=V(x, y), least=least, k=lo * p.fine, lying=(size[1] >= size[0]) != bool(turned): o + (q - least)[:, ::-1 if lying else 1] * k
tank.pack = pack


# ---------------------------------------------------------------- paint
def boarded_concrete(base=GREY, board=1.35, lift=5.4, top=None, seed=3, stain=.34, pocks=0., bolts_=True):
    """Concrete as it was poured between level boards, a calm tone for each, joints where one day's work ended, runs of rain below the height `top`. pocks: how many shots have hit it, 0 to 1"""
    def paint(c):
        up = np.abs(c.N[:, 2]) < .9; row = np.floor(c.s / board); long = np.floor(c.t / 7.5 + .37 * (row % 3)); c.lay(c.all, base, .9); blotch(c, 1.08, .90, .07, seed); blotch(c, 1.04, .95, .22, seed + 4)
        c.col = c.col * (1 + up * .11 * (chance(row, long, seed=seed) - .5))[:, None]; joints(c, (board, c.s, 0), dark=.11, wide=.13); joints(c, (lift, c.s, .6), (9., c.t, 0), dark=.16, wide=.2)
        if top is not None: streaks(c, top, stain, base * .5, 7., seed)
        shot(c, pocks, base, seed)
    return paint
def poured(base=PALE, seed=5, gap=(8.6, 8.6), stain=.22, pocks=0., sandy=0.):
    """What one sees from above: pale, large soft fields, a few seams, darker where water stands. sandy: so much less sand and snow stays on it"""
    def paint(c):
        c.lay(c.all, base, .92); blotch(c, 1.05, .93, .05, seed); gap and joints(c, (gap[0], c.t, 2.1), (gap[1], c.s, 0), dark=.14, wide=.17); n = cloud(c.P, .10, seed + 3, 3); c.lay(stain * step(.54, .70, n), base * .66); c.lay(.10 * step(1.6, .3, c.edge), base * .5); c.lies -= sandy; shot(c, pocks, base, seed)
    return paint
def stones(base, course=1.9, long=3.6, top=None, seed=3, rough=.16, stain=.3, dark=.2, pocks=0., foot=0.):
    """Walls of stone in level courses, each stone a tone of its own. rough: how unlike they are; foot: so high the wall is darker where it stands on the ground"""
    def paint(c):
        row = np.floor(c.s / course); wide = long * (.8 + .4 * chance(row, seed=seed + 1)); q = c.t / wide + .5 * (row % 2) + chance(row, seed=seed + 2); who = chance(row, np.floor(q), seed=seed); flat = np.abs(c.N[:, 2]) > .8
        c.lay(c.all, base, .92); blotch(c, 1.08, .90, .07, seed); c.col = c.col * (1 + rough * (who - .5))[:, None] + (rough * .10 * (chance(row, np.floor(q), seed=seed + 5) - .5))[:, None] * V(1, .1, -.8)
        joints(c, (course, c.s, 0), dark=dark, wide=.17); d = np.abs(q - np.round(q)) * wide; c.col = c.col * (1 - dark * np.exp(-(d / .17) ** 2) * ~flat)[:, None]
        if top is not None: streaks(c, top, stain, base * .48, 8., seed)
        if foot: c.lay(.45 * step(foot, 0, c.z + 2.5 * (cloud(c.P, .3, seed, 2) - .5)), base * .55)
        shot(c, pocks, base, seed)
    return paint
def slated(base, row=1.55, long=2.4, seed=5, spread=.22, dark=.34, more=-.55):
    """Slates or flat tiles in rows, each row throwing a shade on the next one. more: so much less sand lies on it than its slope would hold, or it is pale brown in the desert; in winter these roofs have a snow of their own"""
    def paint(c):
        r = np.floor(c.s / row); q = c.t / long + .5 * (r % 2); u = c.s / row - r; c.lay(c.all, base, .8); blotch(c, 1.10, .90, .09, seed); c.col = c.col * (1 + spread * (chance(r, np.floor(q), seed=seed) - .5))[:, None] * (1 - dark * step(.76, 1., u) + .10 * step(.3, .05, u))[:, None]; d = np.abs(q - np.round(q)) * long; c.col = c.col * (1 - .24 * np.exp(-(d / .13) ** 2))[:, None]; c.lies += more
    return paint
def rendered(base, seed=3, top=None, stain=.3, bare=.5, stone=rgb(132, 120, 100)):
    """Smooth plaster, in spots gone from the stones below it"""
    def paint(c): c.lay(c.all, base, .85); blotch(c, 1.07, .90, .10, seed); n = cloud(c.P * V(1, 1, .6), .16, seed + 5, 3); k = bare * step(.60, .66, n); stones(stone, 1.6, 2.6, seed=seed)(w := copy.copy(c)); c.col = mix(c.col, w.col, k); streaks(c, top, stain, base * .5, 12., seed) if top is not None else None
    return paint
def diaper(base, dark, pitch=2.3, seed=3, wide=.2, top=None, tall=1.25):
    """Brick laid in a net of lozenges, a small one in each"""
    def paint(c):
        a, d = c.t / pitch, c.s / (pitch * tall); f = lambda q: np.abs(q - np.round(q)); m = np.minimum(f(a + d), f(a - d)); who = chance(np.round(a + d + .5), np.round(a - d + .5), seed=seed); c.lay(c.all, base, .92); blotch(c, 1.08, .90, .1, seed); c.col = c.col * (.93 + .14 * who)[:, None]; c.lay(.72 * step(wide * .5, wide * .22, m), dark); c.lay(.5 * step(.34, .42, m), dark); joints(c, (.95, c.s, 0), dark=.10, wide=.1)
        if top is not None: streaks(c, top, .3, base * .45, 8., seed)
    return paint
def mosaic(blue, line, cell=3.4, seed=3):
    """Small tiles in squares with lighter lines between them"""
    def paint(c):
        i, j = np.floor(c.t / cell), np.floor(c.s / cell); u, v = c.t / cell - i, c.s / cell - j; e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) * cell; p, q = np.floor(u * 4), np.floor(v * 4); c.lay(c.all, blue, .5); c.col = c.col * (.90 + .2 * chance(i, j, seed=seed))[:, None]; c.lay(.45 * ((p + q) % 2 > .5), blue * .5); c.lay(step(.34, .2, e), line)
    return paint
def beaten(base, seed=5, bare_=.5):
    def paint(c): c.lay(c.all, base, .95); blotch(c, 1.10, .88, .09, seed); n = cloud(c.P, .16, seed + 3, 3); c.lay(.25 * step(.54, .70, n), base * .66); c.lies -= bare_
    return paint
def shot(c, much, base, seed=3, cell=3.6):
    """Where shots have hit: a dark middle and a pale ring, one in some of the fields of a net"""
    if not np.any(much): return
    i, j = np.floor(c.t / cell), np.floor(c.s / cell); on = chance(i, j, seed=seed + 11) < much; r = .34 + .4 * chance(i, j, seed=seed + 12); u = (c.t / cell - i - .5 - .44 * (chance(i, j, seed=seed + 13) - .5)) * cell; v = (c.s / cell - j - .5 - .44 * (chance(i, j, seed=seed + 14) - .5)) * cell
    q = np.hypot(u, v) / r; c.lay(on * .55 * step(2.1, 1.1, q), base * 1.22); c.lay(on * .85 * step(1.05, .6, q), base * .34)
def torn(base=GREY, seed=7):
    """The inside of broken concrete: rough, with stones in it"""
    def paint(c): c.lay(c.all, base * .82, .95); c.col = c.col * (.66 + .62 * cloud(c.P, .9, seed, 2))[:, None]; c.lies -= .4; c.bare = c.all * .6
    return paint
def iron(base=STEEL_, rust=.25, seed=4): return metal(base, seed, rust)


# ---------------------------------------------------------------- towers
def ring(n, r, turn=0., z=None):
    """The corners of an even outline"""
    a = np.radians(turn) + np.arange(n) * 2 * np.pi / n; q = np.c_[np.cos(a) * r, np.sin(a) * r]; return q if z is None else np.c_[q, np.full(n, float(z))]
def square(r, z=None): return rect(-r, r, -r, r) if z is None else [(x, y, z) for x, y in rect(-r, r, -r, r)]
def side_frame(low, high, i):
    """The plane of a face between two outlines: its middle below, X along it, Y up it, Z out of it; and the face in it"""
    a, e, f, g = (V(*q) for q in (low[i], low[(i + 1) % len(low)], high[(i + 1) % len(high)], high[i])); x = unit(e - a); m = (a + e) / 2; u = (f + g) / 2 - m; y = unit(u - x * (u @ x)); M = np.eye(4); M[:3, :3] = np.stack([x, y, np.cross(x, y)], 1); M[:3, 3] = m; return M, np.array([((q - m) @ x, (q - m) @ y) for q in (a, e, f, g)])
def slopes(b, low, high, paint, holes={}, under=None, eave=.5, rafter=rgb(74, 56, 42), fine=1., gone=()):
    """A roof out of flat faces from one outline (x, y, z) up to another. holes: {number of a face: [(x, y, r)]} in units of that face from the middle of its eave; gone: faces that are not there. Below it lies the dark, with rafters where it is open"""
    low, high, out = np.asarray(low, float), np.asarray(high, float), []; point = np.ptp(high[:, :2]) < .5
    for i in range(len(low)):
        if i in gone: continue
        M, q = side_frame(low, high, i); q = q[:3] if point else q; h = [ragged(*p, 3 + i + k, 10) for k, p in enumerate(holes.get(i, ()))]; out.append(panel(M, q, h)); out.append(rim(M, q, eave)); h and b.add([rim(M, p, .5, False) for p in h], under if under is not None else rafter * .6, fine=.5)
    b.add(out, paint, fine=fine)
    if holes or gone:
        drop = V(0, 0, 1.1); b.add([face(np.array([low[i], low[(i + 1) % len(low)], high[(i + 1) % len(low)], high[i]])[:3 if point else 4] - drop, side_frame(low, high, i)[0][:3, 2]) for i in range(len(low))], lambda c: (c.lay(c.all, rgb(26, 22, 19)), c.__setattr__('lies', c.lies - 1)), fine=.3)
        b.rods([(low[i] * (1 - t) + low[(i + 1) % len(low)] * t - drop * .5, high[i] * (1 - t) + high[(i + 1) % len(low)] * t - drop * .5) for i in {*holes, *gone} for t in (.2, .5, .8)], .28, rafter, 4)
def block(x, y, z):
    """A small box with sharp edges, without its lower side: 10 triangles where `box` has 44"""
    q = lambda *p: np.array(p, float); (x0, x1), (y0, y1), (z0, z1) = x, y, z; return [face(q((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), V(0, 0, 1.))] + [face(q((a, c, z0), (e, f, z0), (e, f, z1), (a, c, z1)), V(*n, 0.)) for a, c, e, f, n in ((x0, y0, x1, y0, (0, -1)), (x1, y0, x1, y1, (1, 0)), (x1, y1, x0, y1, (0, 1)), (x0, y1, x0, y0, (-1, 0)))]
def prism(n, turn, rows):
    """Level outlines of n corners, one for each (height, radius)"""
    return [ring(n, r, turn, z) for z, r in rows]
def shade_of(b, M, rings):
    """A body that throws the shadow of something that leans"""
    b.cast.append([Sheet(v_lean(M, sh.at), sh.normal @ M[:3, :3].T, sh.flat, sh.tri) for sh in solid(rings, 0)])
def merlons(b, r, z, high, n, paint, wide=.55, thick=.8, free=lambda x, y: False):
    """Teeth on a square wall whose outer side is r from the middle: n on each side. wide: how much of their distance they take"""
    step_ = 2 * r / n; w, t = step_ * wide / 2, thick / 2; body, places = block((-w, w), (-t, t), (0, high)), []
    for i in range(4):
        for k in range(n): p = (about('z', 90 * i) @ V(-r + step_ * (k + .5), -r + t, 0)); free(*p[:2]) or places.append(put((p[0], p[1], z), about('z', 90 * i)))
    places and b.share(body, paint, places)
EVENING = rgb(248, 220, 92)
def shutter(wide, high, colour=rgb(104, 66, 48), seed=2, lit=0.):
    """Two wings of wood in a frame. lit: how much light there is behind them at night, 0 to 1"""
    def fill(c, u, v):
        m = np.abs(u - wide / 2); e = np.minimum(np.abs(m - wide / 4) * -1 + wide / 4, np.minimum(v, high - v)); planks(colour, 1.0, seed, True)(c); c.col = c.col * (1 - .42 * np.exp(-(m / .2) ** 2) - .20 * np.exp(-((e - .6) / .14) ** 2) + .10 * step(.5, .3, e))[:, None]; c.col = c.col * (1 - .28 * step(1.6, .2, high - v))[:, None]; c.lies -= 1
        bar = np.exp(-((v / high - .5) * high / .28) ** 2); c.lay(.55 * bar, colour * .6)
        if lit: c.glow = c.glow + EVENING * lit * ((1 - .8 * bar) * step(.1, .5, m) * step(.05, .6, e))[:, None]
    return fill
def pane_window(wide, high, cols=2, rows=3, glass_=rgb(96, 116, 130), bar=rgb(70, 66, 60), lit=False, out=False, glow=EVENING):
    """Panes in bars, the sky in them; out: broken, dark"""
    def fill(c, u, v):
        a, e = u / wide * cols, v / high * rows; d = np.minimum(np.abs(a - np.round(a)) * wide / cols, np.abs(e - np.round(e)) * high / rows); m = step(.34, .16, d); who = chance(np.floor(a), np.floor(e), seed=3); c.lay(c.all, glass_ if not out else DARK * .8, .45); c.col = c.col * (.82 + .3 * who + .26 * v / high)[:, None]; c.lay((who > .72) * out * .6, glass_ * .8); c.lay(m, bar if not out else bar * .5); c.lies -= 1
        if lit and not out: c.glow = c.glow + glow * ((1 - .55 * m) * (.85 + .15 * v / high))[:, None]
    return fill

def on_wall(plan, side, at, z, out=.3):
    """A place before the side of an outline, `at` along it: X along the wall, Y up, Z out of it"""
    p = flatly(plan); a = p[side]; d = unit(p[(side + 1) % len(p)] - a); M = np.eye(4); M[:3, :3] = np.array([(d[0], 0, d[1]), (d[1], 0, -d[0]), (0, 1, 0)]); M[:3, 3] = (*(a + d * at + V(d[1], -d[0]) * out), z); return M
def gutted(wide, high, leaf=rgb(70, 46, 34), seed=3, lit=0.):
    """An opening that has burnt out: black, low down what is left of a door. lit: how much light there still is behind it at night"""
    def fill(c, u, v): c.lay(c.all, rgb(13, 11, 10)); n = cloud(np.c_[u * .9, v * .35, u * 0], 1., seed, 3); rest = step(.02, -.02, v - high * (.10 + .55 * n * (u < wide * .47) + .16 * n)); c.lay(rest * .9, leaf * (.5 + .7 * (np.abs(u / 1.1 - np.round(u / 1.1)) > .12))[:, None]); c.lies -= 2; c.bare = c.all; c.glow = c.glow + EVENING * lit * ((1 - .85 * rest) * (.45 + .75 * cloud(np.c_[u * .5, v * .25, u * 0], 1., seed + 1, 2)))[:, None]
    return fill
def surround(b, plan, openings, wide, paint, out=.25):
    """A band of stones round openings of a wall that stands upright: as wide everywhere, and it ends at the sill"""
    kinds = {}; [kinds.setdefault(q._replace(side=0, at=0), []).append(on_wall(plan, q.side, q.at, q.low, out)) for q in openings]
    for q, places in kinds.items():
        loop = o_loop(q, 1); big = inset(np.c_[loop, loop[:, 0] * 0], V(0, 0, 1.), -wide, False)[:, :2]; big[:2, 1] = 0; way = [*range(1, len(loop)), 0]; P = np.stack([np.c_[r[way], 0 * r[way][:, :1]] for r in (loop, big)]); b.share([grid(P, np.broadcast_to(V(0, 0, 1.), P.shape)), rim(np.eye(4), big, out + .05)], paint, places)
def nailed(b, places, wide, high, n=4, seed=3):
    """Raw planks nailed across openings by those who hold the house. places: the middle below of each opening, as of on_wall"""
    g = np.random.default_rng(seed); w, out = wide / 2 + .55, []
    for M in places:
        for i in range(n): out.append(M @ put((g.uniform(-.25, .25), high * (i + .5) / n + g.uniform(-.2, .2), .18 + .12 * (i % 2)), turned(('z', g.uniform(6, 17) * (1 if g.uniform() < .5 else -1)))))
    def raw(c): planks(rgb(206, 142, 66), 9., 4)(c); c.col = c.col * (.82 + .30 * cloud(c.L * V(.25, 2.2, 1), 1., 5, 2) - .25 * step(.5, .1, np.abs(np.abs(c.a) - w + .45)))[:, None]; c.lies -= .7
    b.share(block((-w, w), (-.5, .5), (-.13, .13)), raw, out, fine=.9)


# ---------------------------------------------------------------- what is broken
def cut(ring, p, n, way, jag):
    """A level outline (x, y, z) without what lies beyond the line through p, across n; along the break as many more corners as `jag` has, moved by so much in the direction of n"""
    q = np.asarray(ring, float); p, n = V(*p), unit(V(*n)); far = (q[:, :2] - p) @ n; out = []
    for i in range(len(q)):
        j = (i + 1) % len(q)
        if far[i] <= 0: out.append(q[i])
        if far[i] * far[j] < 0:
            out.append(q[i] + (q[j] - q[i]) * far[i] / (far[i] - far[j]))
            if far[i] <= 0: at = len(out)
    a, e = out[at - 1], out[at % len(out)]; t = (np.arange(len(jag)) + 1) / (len(jag) + 1); return np.array(out[:at] + [a + (e - a) * s + V(*(n * k), 0) for s, k in zip(t, jag)] + out[at:])
def chipped(r, corners, rough, seed=1, gap=2.6):
    """A square with its corners knocked off, `corners` units along each side, and small pieces gone from its edges: one outline, for all heights of a ledge"""
    g = np.random.default_rng(seed); q, out = np.array(square(r)), []
    for i in range(4): a, e = q[i], q[(i + 1) % 4]; d = unit(e - a); inn = V(-d[1], d[0]); t = np.linspace(corners[i], 2 * r - corners[(i + 1) % 4], max(3, int(2 * r / gap))); out += [a + d * x + inn * (rough * g.uniform(0, 1) ** 2 * 1.8 if 0 < k < len(t) - 1 else 0) for k, x in enumerate(t)]
    return np.array(out)
def broken(b, rings, cuts=(), holes=(), paint=None, at=(), w=.3, rough=1.3, seed=1, steel=1.6, inside=None, fine=1., bars=True):
    """A body out of level outlines (`solid`), with pieces broken off along lines (x, y, its direction outwards in degrees), steel looking out of the break; holes: outlines (x, y) in its top, `inside` is the paint of their sides."""
    g = np.random.default_rng(seed); rings = [np.asarray(r, float) for r in rings]; long = []; M = functools.reduce(lambda a, e: a @ e, at, np.eye(4))
    for x, y, turn in cuts:
        n = V(math.cos(math.radians(turn)), math.sin(math.radians(turn))); m = 7; base = g.uniform(-rough, rough, m); rings = [cut(r, (x, y), n, turn, base + g.uniform(-.5, .5, m) * rough) for r in rings]; long.append((V(x, y), n))
    sheets = solid(rings, w); top = rings[-1]; z = top[0, 2]; coat = b.painter(paint)
    if holes:
        q = inset(top, V(0, 0, 1.), w)[:, :2]; sheets[-1] = panel(put((0, 0, z)), q, holes); b.add([rim(put((0, 0, z)), h, min(1.6, np.ptp([r[0, 2] for r in rings])), False) for h in holes], inside if inside is not None else torn(), M, fine=.7)
    def skin(c):
        coat(c)
        for p, n in long:                                                # the break itself is not painted wall but stone
            far = (c.L[:, :2] - p) @ n; on = (c.LN[:, :2] @ n > .55) * (far > -2 * rough); k = .66 + .62 * cloud(c.P, .9, 7, 2); c.lay(on, GREY * .8 * k[:, None]); c.lies -= .5 * on
    b.add(sheets, skin, M, fine=fine)
    if steel and bars:
        ends = []
        for p, n in long:
            s = V(-n[1], n[0]); lo, hi = np.min([r[0, 2] for r in rings]), np.max([r[0, 2] for r in rings])
            for t in np.linspace(-4.2, 4.2, 5):
                q = V(*(p + s * t), (lo + hi) / 2 + g.uniform(-.3, .3)); d = V(*(n + s * g.uniform(-.3, .3)), g.uniform(-.7, .25)); ends.append((q - V(*n, 0) * 1.2, q + d * steel * g.uniform(.7, 1.5)))
        b.rods([(v_lean(M, a[None])[0], v_lean(M, e[None])[0]) for a, e in ends if cut_in(rings[0], a)], .17, BAR, 3)
def cut_in(ring, p):
    """Is the place inside the outline?"""
    q = np.asarray(ring)[:, :2]; r = np.roll(q, -1, 0); on = (q[:, 1] > p[1]) != (r[:, 1] > p[1]); x = q[:, 0] + (p[1] - q[:, 1]) / np.where(on, r[:, 1] - q[:, 1], 1) * (r[:, 0] - q[:, 0]); return bool((on & (p[0] < x)).sum() % 2)
def flakes(b, at, r, n, size, tones, seed=1, free=None, thick=.35):
    """What has flown about, as it lies round a house that is hit: flat pieces of plaster, slate and sheet, grey and with corners, some of them tilted. They throw no shadow of their own. free: where none may lie"""
    g = np.random.default_rng(seed); by = {}
    for i in range(n):
        while True:
            a, k = g.uniform(0, 2 * np.pi), g.uniform(.25, 1) ** .6; x, y = at[0] + np.cos(a) * k * np.broadcast_to(r, 2)[0], at[1] + np.sin(a) * k * np.broadcast_to(r, 2)[1]
            if free is None or free(x, y): break
        by.setdefault(i % len(tones), []).append((x, y, g.uniform(*size), g.uniform(0, 360), g.uniform(-9, 9), g.uniform(-9, 9), g.uniform(.5, .85)))
    for t, rows in by.items():
        def paint(c, t=t): c.lay(c.all, tones[t], .95); blotch(c, 1.18, .72, .5, seed + t); c.lay(.4 * step(.55, .7, cloud(c.P, .5, seed, 2)), SOOT); c.lies -= 1.2
        for x, y, l, turn, p, q, k in rows: a = np.sort(g.uniform(0, 2 * np.pi, 5) * .35 + np.arange(5) * 2 * np.pi / 5 * .65 + .4 * np.arange(5)) % (2 * np.pi); a = np.sort(a); plan = np.c_[np.cos(a) * l / 2, np.sin(a) * l / 2 * k]; M = put((x, y, .22 + l * .035), turned(('x', p), ('y', q), ('z', turn))); b.add([panel(M, plan), rim(M, plan, thick)], paint, fine=.6)
def broken_spire(b, low, high, left, paint, seed=1, inside=rgb(18, 16, 15), jag=.16):
    """A pointed roof that has been shot off: from each corner of its foot a shard stands up, as much of its edge as `left` says for it, and between them it is torn down; one sees into it"""
    low, high, g = np.asarray(low, float), np.asarray(high, float), np.random.default_rng(seed); n = len(low)
    for i in range(n):
        M, q = side_frame(low, high, i); a, e, f, d = q[0], q[1], q[2], q[3]; u = np.linspace(0, 1, 6)[1:-1]; top = lambda t: a + (e - a) * t; up = lambda t: d + (f - d) * t; t0, t1 = left[(i + 1) % n], left[i]; way = [top(1 - t) + (up(1 - t) - top(1 - t)) * np.clip(min(t0, t1) * .62 * (1 - .35 * np.sin(t * np.pi)) + g.uniform(-jag, jag) * .7, .04, 1) for t in u]
        plan = np.array([a, e, e + (f - e) * t0, *way, a + (d - a) * t1]); b.add([panel(M, plan)], paint, fine=1.); b.add([panel(M @ put((0, 0, -.22)), plan, (), True)], lambda c: (c.lay(c.all, inside * 1.6), c.__setattr__('lies', c.lies - 1)), fine=.4)
    b.add([panel(put((0, 0, low[0, 2] + .15)), low[:, :2] * .97)], lambda c: (c.lay(c.all, inside), c.__setattr__('lies', c.lies - 3), c.__setattr__('bare', c.all)), fine=.4)
def grained(c, much=.62, seed=5, keep=rgb(150, 130, 92)):
    """Stone that has been under fire: coarse black spots all over it, as large as a stone, between them it is pale"""
    n, m = .55 * cloud(c.P, .42, seed, 3) + .45 * cloud(c.P, 1.25, seed + 1, 2), cloud(c.P * V(1, 1, .5), .13, seed + 3, 2); k = much * step(.43, .63, n + .55 * (m - .5)); c.lay(k, SOOT * 1.1); c.lay(.25 * step(.46, .36, n) * (1 - k), keep * 1.25); c.lies -= .5 * k
def struck(c, much, seed=5, cell=3.7, tone=rgb(178, 168, 150)):
    """Round each place that a shot has hit a pale ring with a dark middle, larger than `shot`'s and laid over the soot, so that it is seen from afar"""
    i, j = np.floor(c.t / cell), np.floor(c.s / cell); r = .42 + .42 * chance(i, j, seed=seed + 12); u, v = ((q / cell - k - .5 - .4 * (chance(i, j, seed=seed + w) - .5)) * cell for q, k, w in ((c.t, i, 13), (c.s, j, 14))); q = np.hypot(u, v * .85) / r; on = (chance(i, j, seed=seed + 11) < much) * (np.abs(c.LN[:, 2]) < .6); c.lay(on * .78 * step(2.1, 1.25, q + .5 * (cloud(c.P, .9, seed, 2) - .5)), tone); c.lay(on * .9 * step(.95, .6, q), rgb(30, 26, 23))
LYING = np.array([(0, 0, 1.), (0, 1, 0), (-1, 0, 0)])                        # what stood up lies along X
def lump(b, rings, paint, M, seed=1, w=.2, ends=(True, True), fine=1., jag=1.5, hollow=.55):
    """A piece of a tower that has fallen: level outlines (`prism`), torn at its ends, so that one sees that it is hollow"""
    g = np.random.default_rng(seed); rings = [np.array(r, float) for r in rings]; coat = b.painter(paint); lo, hi = rings[0][0, 2], rings[-1][0, 2]
    for end, r in zip(ends, (rings[0], rings[-1])):
        if end: r[:, 2] += g.uniform(-jag, jag, len(r))
    wide = [np.linalg.norm(rings[i][:, :2], axis=1).max() for i in (0, -1)]
    def skin(c):
        coat(c); up = c.LN[:, 2]; on = ((up > .55) * (c.c > hi - 2 * jag) * ends[1]) + ((up < -.55) * (c.c < lo + 2 * jag) * ends[0]); k = .6 + .6 * cloud(c.P, .8, 7, 2); q = np.hypot(c.a, c.b) / np.where(up > 0, wide[1], wide[0]); c.lay(on, GREY * .72 * k[:, None]); c.lay(on * step(hollow + .08, hollow - .05, q), DARK * .6); c.lies -= .5 * on
    b.add(solid(rings, w), skin, M, fine=fine); rows = [ring(6, np.linalg.norm(r[:, :2], axis=1).max() * .85, 0, r[:, 2].mean()) for r in (rings[0], rings[-1])]; shade_of(b, M, rows)
def ruins(b, at, r, high, n=10, tone=GREY, seed=1, size=(1.1, 3.), dust=.8):
    """A heap of broken concrete: its mound, larger pieces on it, small ones round it"""
    joint = torn(tone * dust, seed + 5); b.heap(at, r, high, joint, seed, 12, fine=.7); b.chunks(at, np.broadcast_to(r, 2) * .95, n, size, torn(tone, seed + 2), seed + 1, high * .8); b.litter(at, np.broadcast_to(r, 2) * 1.35, n, (.8, 1.8), (tone * .9, tone * .6), seed + 2)
