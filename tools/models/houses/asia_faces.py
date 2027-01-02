# What the first half of the Asian towns has beside asia_parts.py and asia2_parts.py: fronts that are one large pattern, boards that are plain fields of colour (no writing, no picture), and fire all over a house that is hit.
#
# glazed                       panes in a field: each of another tone, lit by night one by one, and where the house is hit black with splinters in the frame
# sign, flagboard, strip       a plain board: on a wall or a roof; upright, standing out from a wall; an awning along a wall
# ashlar, sheet                paint: rough stones in rows, no two alike; a roof that is patched
# strew, fallen                broken pieces on the pavement all round; heaps, one for each broken corner
# sag                          the roof and what stands on it come down along folds
from houses.asia2_parts import *
from houses import asia2_parts, asia_parts
from vehicles import kit as tank
from buildings.kit import parted as kit_parted
from houses import town

HIT, SOOTY = {'damaged': .34, 'ruin': .58, 'rubble': .5}, {'damaged': .12, 'ruin': .26, 'rubble': .34}          # what share of the panes is gone, and how much of the walls is black
CINDER = rgb(40, 39, 40)
now = dict(much=0.)                                                     # of the house that is being painted
PALE, COOL = V(1., .96, .74), V(.78, .96, 1.)                            # light in offices; in shop windows


# ---------------------------------------------------------------- fire
def char(c, fires, much, seed=71):
    """Soot is grey and no brown: fields of unlike size drawn upwards, thick about each fire, clean wall between them; and pits where shots have struck, pale round a black middle"""
    up = (np.abs(c.N[:, 2]) < .6)[:, None]; P = c.P * np.where(up, V(1, 1, .42), 1.); k = 1.9 * (cloud(P, .085, seed, 4) - .5) + 1.9 * (cloud(P, .3, seed + 1, 4) - .5) + 1.3 * (cloud(c.P * np.where(up, V(1, 1, .6), 1.), 1.1, seed + 2, 3) - .5) + .9 * much - .2; near = np.zeros(len(k))
    for x, y, z, r in fires: d = c.P - V(x, y, z); d[:, 2] *= np.where(d[:, 2] > 0, .45, 1.1); near = np.maximum(near, step(1.7, .2, np.linalg.norm(d, axis=1) / max(r, 4)))
    k = np.clip(k + .5 * near, 0, 1); film, core = step(.0, .62, k), step(.36, .95, k); c.col = c.col * (1 - .6 * film)[:, None]; c.lay(.84 * core, CINDER * (.7 + .9 * cloud(c.P, .6, seed + 3, 2))[:, None]); c.glow = c.glow * (1 - .9 * step(.3, .6, k))[:, None]; c.lies -= .6 * film
    pit = specks(c.P, 6.5, .45 + .3 * much, seed + 4, (.16, .5)) + .4 * (cloud(c.P, 1.1, seed + 5, 2) - .5); c.lay(.45 * step(.42, .12, pit), BROKEN * .9); c.lay(.85 * step(.05, -.12, pit), DARK * .8)
class Building(asia2_parts.Building):
    """As of the second half, with the fire of this page on every piece. burns: how much more or less than others"""
    burns, kinds = 1., 0
    def __init__(b, *a, **k): super().__init__(*a, **k); b.heaps = []
    def casts(b, plan, z):
        """The ragged outline of a broken storey, with twelve corners at most: nobody counts them in a shadow"""
        q = [V(*p) for p in flatly(plan)]
        while len(q) > 12: size = [abs((q[i] - q[i - 1])[0] * (q[(i + 1) % len(q)] - q[i])[1] - (q[i] - q[i - 1])[1] * (q[(i + 1) % len(q)] - q[i])[0]) for i in range(len(q))]; q.pop(int(np.argmin(size)))
        z[1] - 1.4 > z[0] + .2 and super().casts(q, (z[0], z[1] - 1.4))              # below the roof, or it would lie in its own shade
    def share(b, sheets, paint, places, **k):
        """kinds: for a large house, in so many kinds does a bay that occurs often lie on the picture, from the cleanest to the most burnt; each goes where the fire has been about so"""
        if not (b.hurt and b.kinds and len(places) > b.kinds): return super().share(sheets, paint, places, **k)
        mid = sheets[0].at.mean(0); at = np.array([(b.lean @ M @ (*mid, 1))[:3] for M in places]); heat = np.max([np.linalg.norm(at - V(*q[:3]), axis=1) / -q[3] for q in b.soot], axis=0) if b.soot else at[:, 2] * 0; order = np.argsort(heat, kind='stable')
        for group in np.array_split(order, b.kinds): m = len(group) // 2; b.add([Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets], paint, [places[i] for i in np.r_[group[m:], group[:m]]], **k)
    def add(b, sheets, paint=None, at=None, both=False, fine=1.):
        coat = b.painter(paint)
        @functools.wraps(coat)
        def skin(c):
            now['much'] = HIT.get(b.state, 0) * b.burns; coat(c); now['much'] = 0.
            if b.hurt: char(c, getattr(b, 'fires', b.soot), SOOTY[b.state] * b.burns)
        @functools.wraps(coat)
        def all_(c): skin(c); weather(c); c.glow = c.glow * (not b.unlit)
        super(asia2_parts.Building, b).add(sheets, all_, at, both, fine)
        if getattr(coat, '__qualname__', '').startswith(('sign.', 'flagboard.')):
            for sh in b.pieces[-1].sheets: sh.own = True                 # a board stays on the house's own picture: on the town's its rim would be taken from one that is nearly alike
asia_parts.Building = Building
def burnt_room(paint, state):
    @functools.wraps(paint)
    def f(c): paint(c); c.col = c.col * (.74 if state == 'damaged' else .58)
    return f
BRIGHT = {'damaged': dict(bright=.98, dusty=.35), 'ruin': dict(bright=.96, dusty=.45), 'rubble': dict(bright=.92, dusty=.6)}
def house(plot, state, blocks, wounds, ground, burnt=(), dark=False, burns=1., module=None, kinds=6, every=1, **k):
    """As of the second half. dark: no window of it shines by night, as in the game"""
    asia_parts.Building = Building; Building.unlit, Building.burns, Building.module, Building.kinds = dark, burns, module, kinds; b, up = asia_parts.house(plot, state, blocks, wounds, ground, burnt, **k); Building.unlit, Building.burns, Building.module, Building.kinds = False, 1., None, 0; b.unlit, b.burns, b.kinds = dark, burns, kinds; b.look |= BRIGHT.get(state, {})
    for p in b.pieces:
        if getattr(p.paint, '__qualname__', '').startswith('block.'):
            for sh in p.sheets: q = sh.at[sh.tri]; flat = (np.ptp(q, axis=1)[..., 2] < 1e-6) & (q[..., 1].max(1) < .5); sh.tri = sh.tri[~flat] if flat.any() else sh.tri
            p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    b.pieces = [p for p in b.pieces if p.sheets]; b.fires = b.soot; b.soot = [(*q, r * .5) for *q, r in b.soot]
    every = max(every, 2) if state == 'ruin' else every
    for p in b.pieces if b.hurt else ():                                 # what lies in the dark of a broken house needs few points, and of the pieces in its heaps every second may do
        kind = getattr(p.paint, '__qualname__', '')
        if kind.startswith(('block.<locals>.<lambda>', 'rooms_')) and kind.count('lambda') < 2: p.fine *= .5 if every == 1 else .3; p.paint = burnt_room(p.paint, state)
        if every > 1 and kind.startswith('plaster') and len(p.places) > 3 and sum(len(sh.tri) for sh in p.sheets) < 16: p.places = p.places[::every]
    for p in b.pieces:
        for sh in p.sheets: sh.often = len(p.places) > 5
    if state == 'rubble': b.floor(inset(np.c_[flatly(ground[0]), np.zeros(len(ground[0]))], V(0, 0, 1), 1.5, False)[:, :2], .5, lambda c: (c.lay(c.all, BROKEN * .5), blotch(c, 1.3, .6, .2, 5)), fine=.3)
    return b, up
def replaces(m, night=True, held='dg'):
    """Which models of the game one file stands for. night: whether it has any of its own for night and snow; held: how the one that is hit and held by soldiers is called"""
    return names(m) if night else few(m, held)


cut_up = town.parts
def parts(sh, a, all_, fine=1., deep=0):
    """As town.parts, but a front that stands at many places goes onto the town's picture whole or not at all: cut up there it would have five times the triangles at each of them"""
    if getattr(sh, 'own', False): return [(sh, a, None)]
    if not getattr(sh, 'often', False): return cut_up(sh, a, all_, fine, deep)
    there = town.best(a, all_) if len(all_.looks) else None; return [(sh, a, there[0] if there and there[3] else None)]
town.parts = parts


# ---------------------------------------------------------------- glass
def one(*n): return np.modf(np.abs(np.sin(sum(x * k for x, k in zip(n, (12.9898, 78.233, 37.719))) + 1.3)) * 43758.5453)[0]          # a chance for each pane, 0 to 1
def glazed(c, u, v, at, n=(3, 1), glass=GLASS_, bar=.3, frame=STEELY, lit=0., warm=PALE, seed=0, tone=1.5, blind=0., cover=rgb(186, 180, 160), shine=.8, rooms=1, deep=.5, vary=.28):
    """at: (u0, u1, v0, v1). n: panes along and up. lit: the share of rooms that shine by night, each `rooms` panes wide. blind: the share behind a pale blind"""
    u0, u1, v0, v1 = at; on = field(u, v, u0, u1, v0, v1); x, y = (u - u0) / (u1 - u0) * n[0], (v - v0) / (v1 - v0) * n[1]; i, j = np.clip(np.floor(x), 0, n[0] - 1), np.clip(np.floor(y), 0, n[1] - 1); w, h = (u1 - u0) / n[0], (v1 - v0) / n[1]; e = np.minimum(np.minimum(x - i, 1 - x + i) * w, np.minimum(y - j, 1 - y + j) * h); own = seed + round(float(np.abs(c.P).mean()), 1)
    q = one(i, j, own); sky = mix(glass * .8, glass * tone, step(0, 1.1, y - j + .2 * np.sin((x - i) * 2.5 + 6 * q))) * (1 - vary / 2 + vary * q)[:, None]; c.lay(on, sky, .4); closed = one(i, j, own + 5) < blind; c.lay(on * closed * step(0, .12, y - j - .25 * one(i, j, own + 9)), cover * (.9 + .2 * q)[:, None], .8); c.lay(deep * on * step(h - 1.1, h - .1, (y - j) * h) * (j == n[1] - 1), DARK)
    shines = on * (one(np.floor(i / rooms), j, own + 2) < lit); c.glow = c.glow + warm * (shines * step(bar * .2, bar * .7, e) * shine * (.72 + .28 * one(i, j, own + 3)))[:, None]
    if now['much']: gone = on * (one(i, j, own + 7) < 1.05 * now['much']); jag = .15 + 1.5 * np.clip(men.noise(c.P, 1.1, 9) - .42, 0, 1) * min(w, h) * .6; c.lay(gone, DARK * .42, .9); c.lay(.75 * gone * step(jag + .12, jag - .12, e), glass * 1.7); c.glow = c.glow * (1 - gone)[:, None]
    bar and c.lay(on * step(bar, bar * .55, e), frame, .7); c.lies = c.lies - on


# ---------------------------------------------------------------- boards: plain fields of colour
def plainly(c, u, v, w, h, ground, ink=None, form=None, on=1., shine=.6, edge=None, frame=.4):
    """A field of w by h with a pale rim. form: None, plain; ('discs', n); 'bar', a broad line across it; 'bars', a broad one and a narrow one; 'frame', a line all round and a short one in it; 'ring'. ink: its colour"""
    on = on * field(u, v, 0, w, 0, h); a, e = np.abs(u / w - .5) * w, v / h; side = min(w, h); pic = np.zeros(len(u))
    if form and form[0] == 'discs': n = form[1]; x = (np.abs((u / w * n) % 1 - .5) * w / n) if w > h else a; y = (v - h / 2) if w > h else (np.abs((v / h * n) % 1 - .5) * h / n); pic = step(.04 * side, -.04 * side, np.hypot(x, y) - .36 * min(side, max(w, h) / n))
    if form and form[0] == 'bar': pic = band(.34, .66, e, .02) * step(w * .4, w * .39, a) if w > h else step(w * .17, w * .15, a) * band(.08, .92, e, .01)
    if form and form[0] == 'bars': pic = (band(.44, .78, e, .02) + band(.16, .3, e, .02)) * step(w * .43, w * .42, a) if w > h else (band(.14, .46, u / w, .02) + band(.62, .8, u / w, .02)) * band(.05, .95, e, .01)
    if form and form[0] == 'ring': r = np.hypot(a, v - h / 2) / side; pic = band(.22, .36, r, .01)
    if form and form[0] == 'frame': d = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v)); pic = band(.1 * side, .2 * side, d, .02 * side) + band(.42, .6, e, .02) * step(w * .3, w * .29, a)
    pic = np.clip(pic, 0, 1) * on; c.lay(on, ground * (.92 + .12 * step(0, 1, e))[:, None], .7); ink is not None and c.lay(pic, ink, .7); c.lay(on * step(frame, frame * .6, np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))), edge if edge is not None else np.minimum(ground * 1.5, .86)); c.lies = c.lies - on
    hue = np.broadcast_to(ground, c.col.shape) * (.1 + .6 * np.ptp(ground) / max(np.max(ground), .05)); c.glow = c.glow + (mix(hue, np.broadcast_to(np.minimum(ink * 1.2 + .03, 1), hue.shape), pic) if ink is not None else hue * 1.25) * (on * shine)[:, None]
def sign(b, x, y, z, out, w, h, ground, ink=None, form=None, thick=.6, back=None, legs=0, deep=5., **k):
    """A board that looks towards `out` degrees: the middle of its lower edge. back: the colour behind, None: as in front. legs: on a roof, iron that reaches `deep` back from it"""
    d, s = (V(math.cos(math.radians(a)), math.sin(math.radians(a)), 0) for a in (out, out + 90)); p = V(x, y, z)
    def paint(c): f, r = c.LN[:, 2] > .5, c.LN[:, 2] < -.5; c.lay(c.all, STEELY * .8 if back is None else back, .7); plainly(c, np.where(r, w - c.a, c.a), c.b, w, h, ground, ink, form, (f | (r & (back is None))) * 1., **k)
    b.add(slabby((0, w), (0, h), (-thick, 0)), paint, facing(*(p - s * w / 2), out), fine=1.1); bars = []
    for t in np.linspace(-.42, .42, legs) * w if legs else (): q = p + s * t - d * (thick + .2); bars += [(q - (0, 0, 1.2), q + (0, 0, h * .9)), (q - d * deep - (0, 0, 1.2), q + (0, 0, h * .8))]
    bars and b.rods(bars, .28, STEELY * .7, 4)
def flagboard(b, x, y, z, out, deep, high, ground, ink=None, form=None, off=.3, thick=.6, **k):
    """An upright board that stands out from a wall, seen from both sides. x, y: on the wall, z: its lower edge; out: where the wall looks"""
    d = V(math.cos(math.radians(out)), math.sin(math.radians(out)), 0); a = V(x, y, z) + d * off
    def paint(c): f = np.abs(c.LN[:, 2]) > .5; c.lay(c.all, np.minimum(ground * 1.3, .8), .7); plainly(c, c.a, c.b, deep, high, ground, ink, form, f * 1., **k)
    b.add(slabby((0, deep), (0, high), (-thick, 0)), paint, facing(*a, out - 90) @ put((0, 0, thick / 2)), fine=1.)
def strip(b, x, y, turn, long, colour, z, deep=4., drop=2.4, stripe=None):
    """An awning along a wall from the corner x, y on. turn: the way of the wall; z: its upper edge"""
    awning(colour, z, deep, drop, 0., stripe)(b, [put((x, y, 0), turned(('x', 90), ('z', turn))) @ np.diag((2., 1, 1, 1))], long / 2, 10)                 # stripes three units wide, or from where one plays they are one pale colour


# ---------------------------------------------------------------- on roofs
def plant(b, at, size, turn=0, colour=rgb(150, 144, 128)):
    """A box with slats and a pale lid: what blows air into the house, in twelve triangles"""
    x, y, h = V(*size) / (2, 2, 1)
    def paint(c): top = c.LN[:, 2] > .5; c.lay(c.all, colour, .8); blotch(c, 1.08, .86, .2, 5); u = np.where(np.abs(c.LN[:, 0]) > .5, y - np.abs(c.b), x - np.abs(c.a)); c.lay(~top * band(.6, h - 1., c.c, .1) * step(.4, .7, u) * (.4 + .45 * ridges(c.c, 1.1)), DARK); c.lay(~top * band(h - .7, h + 1, c.c, .1), np.minimum(colour * 1.2, 1)); e = np.minimum(x - np.abs(c.a), y - np.abs(c.b)); c.lay(.35 * top * band(.7, 1.1, e, .1), DARK); c.lay(top * step(.7, .5, e), np.minimum(colour * 1.14, 1))
    b.add(slabby((-x, x), (-y, y), (-.4, h)), paint, put(at, turned(('z', turn))), fine=.8)


# ---------------------------------------------------------------- paint
def ashlar(tones, size=(3., 1.5), seed=3, joint=.3):
    """Stones in rows, each of one of these tones"""
    tones = np.array(tones)
    def paint(c): row = np.floor(c.s / size[1]); shift = one(row * 3.1, seed); n = np.floor(c.t / size[0] + shift); q = one(n, row, seed); c.lay(c.all, tones[np.clip((q * len(tones)).astype(int), 0, len(tones) - 1)] * (.88 + .24 * one(n, row, seed + 4))[:, None], .95); joints(c, (size[1], c.s, 0), (size[0], c.t + shift * size[0], 0), dark=joint, wide=.2); blotch(c, 1.06, .86, .1, seed)
    return paint
def sheet(base, other=None, seed=4, much=.6):
    """A flat roof that has been patched and on which water has stood"""
    other = base * .76 if other is None else other
    def paint(c): concrete(base, None, None, seed, .2)(c); c.lay(much * step(.47, .6, cloud(c.P, .05, seed + 2, 3)), other); blotch(c, 1.1, .84, .16, seed + 3, .7)
    return paint


# ---------------------------------------------------------------- what is broken
def strew(b, plan, n=40, far=5., size=(1.1, 3.), tones=None, seed=5, z=.1):
    """Broken pieces on the pavement round the foot of a house, in clumps"""
    if b.state in ('ruin', 'rubble'): n, far = int(n * 1.3), far * 1.7
    q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); g = np.random.default_rng(seed); tones = tones or (BROKEN, BROKEN * .6, SOOT * 1.3); spots = []
    for i in range(max(3, n // 5)): k = g.choice(len(q), p=long / long.sum()); p = q[k] + d[k] * g.uniform(.04, .96); o = unit(V(d[k][1], -d[k][0])); spots.append(p + o * g.uniform(.5, far * .5))
    for i, p in enumerate(spots): b.litter((*p, z), (far * .9, far * .9), 7, size, tones, seed + i, 30.)
def fallen(b, lots, *a, **k):
    """As of the second half, but where two walls are broken at one corner there is one heap and not one for each"""
    lots = [q for q in lots if not any(math.hypot(q[0] - x, q[1] - y) < .7 * max(r, 6) and abs(q[2] - z) < 14 for x, y, z, r in b.heaps)]; b.heaps += [(*q[:3], max(q[3:5])) for q in lots]; lots and asia2_parts.fallen(b, lots, *a, **k)
asia_parts.fallen = fallen
def lying(b, x, y, z, tilt, turn, w, h, ground, ink=None, form=None, roll=0., **k):
    """A board that has come down and lies askew on a heap, by which one still knows whose it is: its middle, how steep it stands, which way it looks"""
    b.lean = put((x, y, z), turned(('x', roll), ('y', tilt - 90), ('z', turn))); sign(b, 0, 0, -h / 2, 0, w, h, ground, ink, form, shine=0., **k); b.lean = np.eye(4)
def sag(b, corners, tri, low, high, since=0):
    fold = folded(corners, tri); cast, b.cast = b.cast, []; b.sink((since, 0), fold, low, high); b.cast = cast                                  # its shadow sinks with its corners only, or it would have more triangles than all the house
    for body in cast:
        for sh in body: at = np.array(sh.at, float); at[:, 2] -= fold[0](at)[0] * np.clip((at[:, 2] - low) / (high - low), 0, 1); sh.at = at
def tear(b, since, holes, seed=1, fine=4., wild=.3):
    """What was made since is torn open at these places (x, y, z, radius): cut exactly along a ragged line, so that no row of teeth is left and no thorns"""
    for p in b.pieces[since:]:
        M = p.places[0]
        for sh in p.sheets:
            c, tri = [np.asarray(q, float) for q in (sh.at, sh.normal, sh.flat)], sh.tri; at = lambda q: q @ M[:3, :3].T + M[:3, 3]; small = fine * (2.5 if np.ptp(c[2][tri].reshape(-1, 2), axis=0).min() < 4 else 1)          # a strip has no room for a ragged edge
            for _ in range(12):                                          # near a tear each triangle is halved across its longest side until it is small
                q = at(c[0])[tri]; side = np.linalg.norm(q - np.roll(q, -1, 1), axis=2); long = side.max(1); mid = q.mean(1); near = np.any([np.abs(np.linalg.norm(mid - V(*h[:3]), axis=1) - h[3] * .95) < h[3] * .22 + long * .5 for h in holes], 0) & (long > small * 1.6)
                if not near.any(): break
                k = side[near].argmax(1); i = np.arange(len(k)); a = tri[near]; u, v, w = a[i, k], a[i, (k + 1) % 3], a[i, (k + 2) % 3]; n = len(c[0]) + i; c = [np.concatenate([z, (z[u] + z[v]) / 2]) for z in c]; tri = np.concatenate([tri[~near], np.stack([u, n, w], 1), np.stack([n, v, w], 1)])
            for *h, r in holes:
                q = at(c[0]); hold = lambda q: np.linalg.norm(q - V(*h), axis=1) / r - 1 - wild * 2.6 * (men.noise(q, .32, seed) - .5) - wild * 1.2 * (men.noise(q, .9, seed + 1) - .5); far = hold(q)
                if (far < 0).any() and len(tri): c, tri = kit_parted(tuple(c), tri, far * r); tri = tri[hold(at(c[0])[tri].mean(1)) > 0]; c = list(c)
            sh.at, sh.normal, sh.flat, sh.tri = *c, tri
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    b.pieces[since:] = [p for p in b.pieces[since:] if p.sheets]
def slabs(b, lots, colour=BROKEN, seed=3, thick=.9):
    """Broken floors that lie tipped against what stands: (x, y, z, long, wide, lean, turn)"""
    for i, (x, y, z, l, w, lean, turn) in enumerate(lots): o = ragged(0, 0, (l / 2, w / 2), seed + i, 8, .28); b.add(solid([np.c_[o * k, np.full(len(o), h)] for h, k in ((-thick, .97), (0., 1))], 0), lambda c: (plaster(colour, 5)(c), c.lay(.8 * step(.9, .2, c.edge), colour * .62), joints(c, (4., c.a, 0), dark=.2)), put((x, y, z), turned(('x', lean), ('y', .4 * lean), ('z', turn))), fine=.8)
