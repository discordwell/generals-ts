# What the first half of the Asian towns has beside asia_parts.py and asia2_parts.py: fronts that are one large pattern, boards that are plain fields of colour (no writing, no picture), and smoke that goes up from a few windows of a house that is hit.
#
# glazed, broken               panes in a field: each of another tone, lit by night one by one; where the house is hit whole panes are dark
# heat, char                   how much soot lies where: each fire has one place, and its smoke goes up
# sign, flagboard, strip       a plain board: on a wall or a roof; upright, standing out from a wall; an awning along a wall
# ashlar, sheet                paint: rough stones in rows, no two alike; a flat roof of felt, mended and worn
# strew, fallen                pieces, planks and sheets on the pavement all round; heaps, one for each broken corner
# sag, warp                    the roof and what stands on it come down along folds; all of a tower is bent
# skylight, crates, ducts, plant   what stands on roofs; parapet_casts: the shade of a high parapet on its own roof
# mound                        the black heap that is left of a high house, with rusty posts in it
from houses.asia2_parts import *
from houses import asia2_parts, asia_parts
from vehicles import kit as tank
from buildings.kit import parted as kit_parted
from houses import town

HIT = {'damaged': .2, 'ruin': .4, 'rubble': .5}                          # what share of the panes is gone far from any fire
GRIME = {'damaged': .2, 'ruin': .3, 'rubble': .3}                     # how dark the smoke has made all of it
CINDER = rgb(40, 39, 40)
now = dict(much=0., fires=())                                            # of the house that is being painted
PALE, COOL = V(1., .96, .74), V(.78, .96, 1.)                            # light in offices; in shop windows


# ---------------------------------------------------------------- fire
def heat(P, fires, up=None):
    """How much soot lies at these places, 1 where it has burnt. Each fire (x, y, z, radius) has one source: on a wall the smoke goes up from there, narrow and far, and hardly down; on a roof it lies round about. Its edge is soft. up: which of the places are on a wall, None: whichever gives more"""
    k = np.zeros(len(P))
    for x, y, z, r in fires:
        q = (math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1; wide, high = .62 + .34 * q, 2.3 - .8 * q          # no two alike: one broad, the next narrow and high
        far, dz = np.hypot(P[:, 0] - x, P[:, 1] - y), P[:, 2] - z; wall = np.exp(-1.45 * ((far / (r * (wide + .2 * np.clip(dz / r, 0, 3)))) ** 2 + np.where(dz > 0, dz / (high * r), -dz / (.6 * r)) ** 2)); flat = np.exp(-1.7 * ((far / r) ** 2 + (dz / (.4 * r)) ** 2)); k = np.maximum(k, np.maximum(wall, flat) if up is None else np.where(up, wall, flat))
    return k
def char(c, fires, much, grime=.2, seed=71):
    """Soot has a source and a direction: black above a window that has burnt, soft at its edge, and the wall between two fires is clean but for a little dust and a few places where shots have struck"""
    up = np.abs(c.N[:, 2]) < .6; P = c.P * np.where(up[:, None], V(1, 1, .3), 1.); k = np.clip(heat(c.P, fires, up) * (.62 + .9 * cloud(P, .22, seed, 3)) + .34 * (cloud(P, .7, seed + 1, 3) - .5) * step(.05, .4, heat(c.P, fires, up)), 0, 1)
    film, core = step(.02, .8, k), step(.38, 1., k); c.col = c.col * (1 - .66 * film)[:, None]; c.lay(.84 * core, CINDER * (.75 + .6 * cloud(c.P, .5, seed + 3, 2))[:, None]); c.glow = c.glow * (1 - step(.15, .45, k))[:, None]; c.lies -= .7 * film
    low = step(.36, .68, cloud(P, .045, seed + 2, 3)); dirt = grime * (.16 + 1.05 * low * (.55 + .9 * cloud(P, .3, seed + 6, 3))); c.col = c.col * (1 - np.clip(dirt, 0, .9))[:, None]; c.lies -= .5 * dirt                          # smoke that has gone over all of it: wide and soft, with no edge anywhere
    pit = specks(c.P, 8.5, .3 + .3 * much, seed + 4, (.1, .3)) + .35 * (cloud(c.P, 1.3, seed + 5, 2) - .5); c.lay(.4 * step(.42, .12, pit), BROKEN * .9); c.lay(.8 * step(.05, -.12, pit), DARK * .8)
def weathered(c):
    """Years of rain on what is flat: dirt along the rims, and no clouds"""
    flat = (c.N[:, 2] > .8) * (c.P[:, 2] > 7.); k = flat * .2 * step(2.6, .2, c.edge + 2.4 * (cloud(c.P, .35, 62, 2) - .5)); c.col = c.col * (1 - k[:, None] * V(.9, 1., 1.06)); c.lies -= flat * (.06 + .2 * step(.44, .7, cloud(c.P, .16, 63, 3)))
class Building(asia2_parts.Building):
    """As of the second half, with the fire of this page on every piece"""
    kinds, grime, panes = 0, None, 1.                                    # panes: how many of them are gone far from a fire, of what is usual
    def __init__(b, *a, **k): super().__init__(*a, **k); b.heaps = []
    def casts(b, plan, z):
        """The ragged outline of a broken storey, with twelve corners at most: nobody counts them in a shadow"""
        q = [V(*p) for p in flatly(plan)]
        while len(q) > 12: size = [abs((q[i] - q[i - 1])[0] * (q[(i + 1) % len(q)] - q[i])[1] - (q[i] - q[i - 1])[1] * (q[(i + 1) % len(q)] - q[i])[0]) for i in range(len(q))]; q.pop(int(np.argmin(size)))
        z[1] - 1.4 > z[0] + .2 and super().casts(q, (z[0], z[1] - 1.4))              # below the roof, or it would lie in its own shade
    def share(b, sheets, paint, places, **k):
        """In a house that is hit what the fires have reached lies on the picture by itself. Of the rest what is alike shares one piece; a front with windows is there in `kinds` forms, other panes gone in each, and two of a form never stand side by side"""
        fires, new = getattr(b, 'fires', b.soot), lambda: [Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets]
        if not b.hurt or len(places) < 2: return b.add(sheets, paint, places, **k)
        q = np.concatenate([sh.at for sh in sheets]); lo, hi = q.min(0), q.max(0); net = np.array([lo + (hi - lo) * (i, j, .5) for i in (0, .5, 1) for j in (0, .5, 1)]); hot = np.array([heat(v_lean(b.lean @ M, net), fires).max() > .09 for M in places]); clean = [M for M, on in zip(places, hot) if not on]
        for M in [M for M, on in zip(places, hot) if on]: b.add(new(), paint, [M], **k)
        n = min(b.kinds if sum(len(sh.tri) for sh in sheets) == 2 else 1, max(1, len(clean) // 2)) or 1; floor = {z: i for i, z in enumerate(sorted({round(float(M[2, 3]), 1) for M in clean}))}; groups = [[] for _ in range(n)]
        for i, M in enumerate(clean): groups[(i + 2 * floor[round(float(M[2, 3]), 1)]) % n].append(M)
        for group in groups: group and b.add(new(), paint, group, **k)
    def add(b, sheets, paint=None, at=None, both=False, fine=1.):
        coat = b.painter(paint)
        @functools.wraps(coat)
        def skin(c):
            fires = getattr(b, 'fires', b.soot); now.update(much=HIT.get(b.state, 0) * b.panes, fires=fires); coat(c); now.update(much=0., fires=())
            if b.hurt and not getattr(coat, 'clean', False): char(c, fires, HIT[b.state], GRIME[b.state] * (b.grime or 1.))
        @functools.wraps(coat)
        def all_(c): skin(c); weathered(c); c.glow = c.glow * (not b.unlit)
        super(asia2_parts.Building, b).add(sheets, all_, at, both, fine)
        if getattr(coat, '__qualname__', '').startswith(('sign.', 'flagboard.')):
            for sh in b.pieces[-1].sheets: sh.own = True                 # a board stays on the house's own picture: on the town's its rim would be taken from one that is nearly alike
asia_parts.Building = Building
def burnt_room(paint, state):
    @functools.wraps(paint)
    def f(c): paint(c); c.col = c.col * (.74 if state == 'damaged' else .58)
    return f
BRIGHT = {'damaged': dict(bright=1.05, dusty=.3), 'ruin': dict(bright=1.1, dusty=.35), 'rubble': dict(bright=1.06, dusty=.45)}
def house(plot, state, blocks, wounds, ground, burnt=(), dark=False, module=None, kinds=6, every=1, grime=None, panes=1., **k):
    """As of the second half. dark: no window of it shines by night, as in the game"""
    asia_parts.Building = Building; Building.unlit, Building.module, Building.kinds, Building.grime, Building.panes = dark, module, kinds, grime, panes; burnt = [(x, y, z, r * (1.18 if state == 'damaged' else 1.)) for x, y, z, r in burnt]; b, up = asia_parts.house(plot, state, blocks, wounds, ground, burnt, **k); Building.unlit, Building.module, Building.kinds, Building.grime, Building.panes = False, None, 0, None, 1.; b.unlit, b.kinds, b.grime, b.panes = dark, kinds, grime, panes; b.look |= BRIGHT.get(state, {}); b.quality = (76, 66) if b.hurt else b.quality
    for p in b.pieces:
        if getattr(p.paint, '__qualname__', '').startswith('block.'):
            for sh in p.sheets: q = sh.at[sh.tri]; flat = (np.ptp(q, axis=1)[..., 2] < 1e-6) & (q[..., 1].max(1) < .5); sh.tri = sh.tri[~flat] if flat.any() else sh.tri
            p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    b.pieces = [p for p in b.pieces if p.sheets]; b.fires, b.soot = b.soot, []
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
def broken(c, on, i, j, x, y, w, h, own, glass, share=None):
    """Panes that are gone: each dark from frame to frame, in some a few points of glass still stick in the frame. i, j: which pane; x, y: where in it, 0 to 1; w, h: its size. Where it has burnt hardly one is left. Out: where nothing is left"""
    key = (i * 64 + j).astype(int); count = np.maximum(np.bincount(key), 1); mid = np.stack([np.bincount(key, q) / count for q in c.P.T], 1)[key]; gone = on * (one(i, j, own + 7) < (now['much'] if share is None else share) + np.clip(1.9 * heat(mid, now['fires']) - .5, 0, 1)); rest = np.zeros(len(x))
    teeth = np.floor(x * 5 + one(i, j, own + 20)); t = (x * 5 + one(i, j, own + 20)) % 1; low = (1 - t) * one(teeth + 7 * i, j, own + 30) + t * one(teeth + 1 + 7 * i, j, own + 30); slant = one(i, j, own + 50); rest = (one(i, j, own + 60) < .6) * step(.03, -.03, y - .04 - .24 * low)
    rest = np.maximum(rest, (slant < .16) * step(.03, -.03, (1 - y) * 1.6 + x - .5)); rest = np.maximum(rest, (slant > .84) * step(.03, -.03, (1 - y) * 1.6 + 1 - x - .5))         # a low jagged line in the frame below, seldom a corner above: nothing that stands free
    c.lay(gone, DARK * (.42 + .3 * step(.6, 0, y))[:, None], .9); c.lay(.55 * gone * rest, glass); return gone * (1 - rest)
def glazed(c, u, v, at, n=(3, 1), glass=GLASS_, bar=.3, frame=STEELY, lit=0., warm=PALE, seed=0, tone=1.5, blind=0., cover=rgb(186, 180, 160), shine=.8, rooms=1, deep=.5, vary=.28):
    """at: (u0, u1, v0, v1). n: panes along and up. lit: the share of rooms that shine by night, each `rooms` panes wide. blind: the share behind a pale blind"""
    u0, u1, v0, v1 = at; on = field(u, v, u0, u1, v0, v1); x, y = (u - u0) / (u1 - u0) * n[0], (v - v0) / (v1 - v0) * n[1]; i, j = np.clip(np.floor(x), 0, n[0] - 1), np.clip(np.floor(y), 0, n[1] - 1); w, h = (u1 - u0) / n[0], (v1 - v0) / n[1]; e = np.minimum(np.minimum(x - i, 1 - x + i) * w, np.minimum(y - j, 1 - y + j) * h); own = seed + round(float(np.abs(c.P).mean()), 1)
    q = one(i, j, own); sky = mix(glass * .8, glass * tone, step(0, 1.1, y - j + .2 * np.sin((x - i) * 2.5 + 6 * q))) * (1 - vary / 2 + vary * q)[:, None]; c.lay(on, sky, .4); closed = one(i, j, own + 5) < blind; c.lay(on * closed * step(0, .12, y - j - .25 * one(i, j, own + 9)), cover * (.9 + .2 * q)[:, None], .8); c.lay(deep * on * step(h - 1.1, h - .1, (y - j) * h) * (j == n[1] - 1), DARK)
    shines = on * (one(np.floor(i / rooms), j, own + 2) < lit); c.glow = c.glow + warm * (shines * step(bar * .2, bar * .7, e) * shine * (.72 + .28 * one(i, j, own + 3)))[:, None]
    if now['much']: gone = broken(c, on, i, j, x - i, y - j, w, h, own, glass * 1.5); c.glow = c.glow * (1 - gone)[:, None]
    bar and c.lay(on * step(bar, bar * .55, e), frame, .7); c.lies = c.lies - on


# ---------------------------------------------------------------- boards: plain fields of colour
def plainly(c, u, v, w, h, ground, ink=None, form=None, on=1., shine=.6, edge=None, frame=.3):
    """A field of w by h. form: None, plain; 'foot' and 'head', its lower or upper part in another colour, from edge to edge; 'side', its left part; 'rim', a broad rim; ('discs', n); ('ring',). No line runs round anything and no bar ends within the field: from where one plays both are read as letters. ink: the other colour; edge, frame: a darker edge, so wide"""
    form, n = form if isinstance(form, tuple) and len(form) > 1 else (form[0] if isinstance(form, tuple) else form, 1); on = on * field(u, v, 0, w, 0, h); a, e = np.abs(u / w - .5) * w, v / h; side = min(w, h); pic = np.zeros(len(u)); d = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))
    if form == 'discs': x = (np.abs((u / w * n) % 1 - .5) * w / n) if w > h else a; y = (v - h / 2) if w > h else (np.abs((v / h * n) % 1 - .5) * h / n); pic = step(.04 * side, -.04 * side, np.hypot(x, y) - .36 * min(side, max(w, h) / n))
    if form == 'foot': pic = step(.35, .33, e)
    if form == 'head': pic = step(.67, .69, e)
    if form == 'side': pic = step(.37, .355, u / w)
    if form == 'rim': pic = step(.17 * side, .15 * side, d)
    if form == 'ring': r = np.hypot(a, v - h / 2) / side; pic = band(.22, .36, r, .01)
    pic = np.clip(pic, 0, 1) * on; c.lay(on, ground * (.92 + .12 * step(0, 1, e))[:, None], .7); ink is not None and c.lay(pic, ink * (.94 + .1 * step(0, 1, e))[:, None], .7); rim_ = on * step(frame, frame * .6, d); c.col = c.col * (1 - .3 * rim_ * (edge is None))[:, None]; edge is not None and c.lay(rim_, edge); c.lies = c.lies - on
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
    b.add(slabby((-x, x), (-y, y), (-.4, h)), paint, put(at, turned(('z', turn))), fine=.8); h > 2.5 and throws(b, at, size, turn)


def throws(b, at, size, turn=0):
    """The shadow of a box on a roof: at its foot in the middle, size along, across and up"""
    x, y, h = V(*size) / (2, 2, 1) - (.25, .25, .25); M = b.lean @ put(at, turned(('z', turn))); b.cast.append([Sheet(v_lean(M, sh.at), sh.normal, sh.flat, sh.tri, sh.edge) for sh in solid([[(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)] for z in (-.6, h)], 0)])
def skylight(b, at, size, turn=0, glass=rgb(34, 38, 44), frame=rgb(150, 148, 138), high=.9, pitch=0., n=1):
    """Glass in a roof, n panes side by side in a low frame; pitch: so much higher is its middle line, as of a tent"""
    x, y = V(*size) / 2; ring = lambda q, z, p=1.: [(-x * q, -y * p, z), (x * q, -y * p, z), (x * q, y * p, z), (-x * q, y * p, z)]
    def paint(c): up = c.LN[:, 2] > .3; c.lay(c.all, frame, .7); k = np.abs(((c.b + y) / (2 * y) * n) % 1 - .5) * 2 * y / n; on = up * step(x - .45, x - .65, np.abs(c.a)) * step(y / n - .35, y / n - .55, k); c.lay(on, glass * (.85 + .5 * step(-x, x, c.a + .5 * c.b))[:, None], .35); c.lies -= on
    b.add(solid([ring(1, -.4), ring(1, high)] + ([ring(.06, high + pitch, .78)] if pitch else []), 0), paint, put(at, turned(('z', turn))), fine=1.)
def crates(b, at, turn=0, seed=1, colour=rgb(168, 142, 98), size=5.):
    """A few crates that somebody has left on a roof, no two laid alike"""
    g = np.random.default_rng(seed)
    def paint(c): planks(colour, size / 4, seed)(c); c.lay(.75 * step(size * .14, size * .1, c.edge), colour * 1.18); c.lay(.5 * band(size * .13, size * .17, c.edge, .1), colour * .45)
    M = put(at, turned(('z', turn))); places = [M @ put((x * size, y * size, z * size), turned(('z', g.uniform(-16, 16)))) @ np.diag((1., 1, h, 1)) for x, y, z, h in ((-.9, 0, 0, .8), (.25, .35, 0, 1.), (.4, -.9, 0, .7), (-.35, .15, .78, .6), (1.3, .5, 0, .55))]; b.share(slabby((-size / 2, size / 2), (-size / 2, size / 2), (-.05, size * .9)), paint, places, fine=1.)
def ducts(b, path, z, wide=3., high=3., colour=rgb(202, 206, 208), end=True):
    """Bright sheet that carries air over a roof, bent where the path (x, y) bends, its last end open and turned down"""
    p = [V(*q) for q in path]; paint = lambda c: (c.lay(c.all, colour, .5), blotch(c, 1.06, .88, .3, 5), joints(c, (3.4, c.a, 0), dark=.3, wide=.22), c.lay(.8 * step(.9, .6, np.abs(c.LN[:, 0]) * 0 + 1 - (c.LN[:, 0] > .7)) * step(.35, .6, np.minimum(wide / 2 - np.abs(c.b), np.minimum(c.c, high - c.c))), DARK))
    for i, (a, e) in enumerate(zip(p, p[1:])): d = unit(e - a); long = np.linalg.norm(e - a); last = i == len(p) - 2; ring = lambda x, h: [(x, -wide / 2, -.3), (x, wide / 2, -.3), (x, wide / 2, h), (x, -wide / 2, h)]; b.add(solid([ring(-wide / 2, high - .02 * i), ring(long + (wide / 2 if not last else 0), high - .02 * i)] if not (last and end) else [ring(-wide / 2, high - .02 * i), ring(long - high * .7, high - .02 * i), ring(long, high * .35)], 0), paint, put((*a, z), turned(('z', math.degrees(math.atan2(d[1], d[0]))))), fine=.9)
def parapet_casts(b, plan, z, high, thick=1.2, cuts=()):
    """The shadow that a high parapet throws onto its own roof: a dark strip along its sunny side, by which one sees how deep the roof lies"""
    q = flatly(plan); n = len(q); inner = inset(np.c_[q, np.zeros(n)], V(0, 0, 1), thick - .3, False)[:, :2]; outer = inset(np.c_[q, np.zeros(n)], V(0, 0, 1), .35, False)[:, :2]
    for i in range(n):
        j = (i + 1) % n; t = np.linspace(0, 1, 25); on = [all(math.hypot(*(q[i] + (q[j] - q[i]) * s - V(x, y))) > r + 1 for x, y, r in cuts) for s in t]; ends = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2)
        for a, e in ends:
            if e - a > 2: w = lambda p, s: p[i] + (p[j] - p[i]) * s; s0, s1 = max(t[a], .003), min(t[e - 1], .997); b.cast.append(solid([np.c_[np.array([w(outer, s0), w(outer, s1), w(inner, s1), w(inner, s0)]), np.full(4, h)] for h in (z - 1.2, z + high - .3)], 0))          # no corner is shared with the next piece, or the drawing takes the two for one body and finds no edge that throws


# ---------------------------------------------------------------- paint
def ashlar(tones, size=(3., 1.5), seed=3, joint=.3):
    """Stones in rows, each of one of these tones"""
    tones = np.array(tones)
    def paint(c): row = np.floor(c.s / size[1]); shift = one(row * 3.1, seed); n = np.floor(c.t / size[0] + shift); q = one(n, row, seed); c.lay(c.all, tones[np.clip((q * len(tones)).astype(int), 0, len(tones) - 1)] * (.88 + .24 * one(n, row, seed + 4))[:, None], .95); joints(c, (size[1], c.s, 0), (size[0], c.t + shift * size[0], 0), dark=joint, wide=.2); blotch(c, 1.06, .86, .1, seed)
    return paint
def sheet(base, other=None, seed=4, much=.6, lane=6.2, turn=False, patches=(), worn=None, wear=.55, stains=(), joint=.2):
    """A flat roof of felt in lanes, each a little off in tone. other: what it has been mended with. patches: (x0, x1, y0, y1) or that and a colour, fields with an edge; worn: the colour where the weather has come through, along the rims; stains: (x, y, radius), dark and soft, where something drips"""
    other = base * .8 if other is None else other
    def paint(c):
        t, q = (c.y, c.x) if turn else (c.x, c.y); k = np.floor(t / lane + .31); c.lay(c.all, base, .92); c.col = c.col * (.95 + .1 * one(k, seed))[:, None]; blotch(c, 1.04, .95, .5, seed, .5); joints(c, (lane, t, -.31 * lane), dark=joint, wide=.24); joints(c, (23., q + 9 * one(k, seed + 1), 0), dark=joint, wide=.22)
        if worn is not None: n = cloud(c.P, .11, seed + 5, 4); m = wear * step(.5, .62, n + .24 * step(11, 0, c.edge) - .1); c.lay(m, worn); c.lay(.55 * step(.03, .0, np.abs(cloud(c.P, .2, seed + 6, 3) - .5)) * step(.02, .3, m), worn * .55)
        for x0, x1, y0, y1, *tone in patches: on = field(c.x, c.y, x0, x1, y0, y1, .15); c.lay(much * on, tone[0] if tone else other); c.lay(.35 * on * (1 - field(c.x, c.y, x0 + .35, x1 - .35, y0 + .35, y1 - .35, .15)), DARK)
        for x, y, r in stains: c.lay(.6 * step(1.1, .3, np.hypot(c.x - x, c.y - y) / r + .5 * (cloud(c.P, .3, seed + 8, 2) - .5)), base * .4)
    return paint


# ---------------------------------------------------------------- what is broken
def level(net):
    """A surface out of rows by columns of points that looks upwards everywhere, whichever way it slants as a whole"""
    P = np.asarray(net, float); n = men.normals(P, False); return [grid(P, n * np.where(n[..., 2:] < 0, -1, 1))]
def clean(f): f.clean = True; return f                                  # paint on which no smoke lies: pale pieces are what one sees on a dark street
def lain(sheets):
    """What lies on the ground without its underside, which nobody sees"""
    for sh in sheets: sh.tri = sh.tri[np.asarray(sh.normal, float)[sh.tri].mean(1)[:, 2] > -.9]
    return [sh for sh in sheets if len(sh.tri)]
def strew(b, plan, n=40, far=5., size=(1.1, 3.), tones=None, seed=5, z=.1, wood=rgb(150, 122, 78), sheets=rgb(120, 126, 124)):
    """What has come down lies well out over the pavement, thick at the foot of the house and thinner outwards: pieces in clumps, planks, bent sheets"""
    grow = {'damaged': 1., 'ruin': 1.35, 'rubble': 1.7}[b.state]; reach = {'damaged': 11, 'ruin': 15, 'rubble': 17}[b.state]; q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); g = np.random.default_rng(seed); tones = tones or (BROKEN, BROKEN * .6, SOOT * 1.3); m = max(6, int(n * grow / 3.4));
    def spot(): k = g.choice(len(q), p=long / long.sum()); o = unit(V(d[k][1], -d[k][0])); return q[k] + d[k] * g.uniform(.02, .98) + o * (1.5 + reach * g.uniform(0, 1) ** 1.7)
    at = [spot() for _ in range(m)]; lots = [[] for _ in tones]
    for p in at:
        for i in range(int(g.integers(3, 8))): t, r, s = g.uniform(0, 2 * np.pi), 4.4 * g.uniform(0, 1) ** .7, g.uniform(*size); M = put((p[0] + r * math.cos(t), p[1] + r * math.sin(t), z + .12 * s), turned(('x', g.uniform(-26, 26)), ('y', g.uniform(-26, 26)), ('z', g.uniform(0, 360)))); M[:3, :3] *= s * V(1.25, g.uniform(.65, 1.2), .8); lots[int(g.integers(len(tones)))].append(M)
    for i, (places, tone) in enumerate(zip(lots, tones)): a = (np.arange(4) + .5 + g.uniform(-.2, .2, 4)) * np.pi / 2; ring = np.c_[np.cos(a) * .66, np.sin(a) * .5] * g.uniform(.72, 1, 4)[:, None]; places and b.share(lain(solid([np.c_[ring * 1.08, 0 * a - .22], np.c_[ring * .9, 0 * a + .2]], 0)), clean(lambda c, tone=tone * 1.12, i=i: (c.lay(c.all, tone, .9), np.multiply(c.col, (.84 + .34 * cloud(c.L, 2.6, seed + i, 2))[:, None], out=c.col), np.subtract(c.lies, .5, out=c.lies), setattr(c, 'bare', c.all * .7))), places, fine=1.3)
    flat = lambda p, h, tilt: put((*p, z + h), turned(('x', g.uniform(-tilt, tilt)), ('y', g.uniform(-tilt, tilt)), ('z', g.uniform(0, 360))))
    b.share(lain(slabby((-3.4, 3.4), (-.42, .42), (-.2, .2))), clean(lambda c: (planks(wood, .5, 3)(c), setattr(c, 'bare', c.all * .7))), [flat(spot(), .4, 8) for _ in range(int(m * .9))], fine=1.)
    b.share([grid(np.array([[(x, y, .5 * math.sin(x * 1.1)) for x in np.linspace(-2.4, 2.4, 5)] for y in (-1.5, 1.5)]), np.broadcast_to(V(0, 0, 1.), (2, 5, 3)))], clean(lambda c: (c.lay(c.all, sheets, .6), blotch(c, 1.1, .7, .5, 4), setattr(c, 'bare', c.all * .7))), [flat(spot(), .7, 10) for _ in range(int(m * .45))], fine=1.)
def mound(b, plan, high, tones, seed=1, z=.2, steep=.55, cell=4., posts=0, rust=rgb(104, 62, 44), tall=(12, 22), peak=(0, 0), grain=1., ash=1.1, full=1.):
    """What is left of a high house: a black heap within its plan, highest at `peak` beside its middle, full of broken pieces in its colours, with rusty posts that stand out of it. ash: how light it is between them, full: how many there are"""
    q = flatly(plan); lo, hi = q.min(0), q.max(0); n = np.maximum(np.round((hi - lo) / cell), 4).astype(int); xs, ys = (np.linspace(lo[i], hi[i], n[i] + 1) for i in (0, 1)); X, Y = np.meshgrid(xs, ys); P = np.stack([X, Y, 0 * X], -1); e = np.min([((P[..., :2] - a) @ V(-(e_ - a)[1], (e_ - a)[0])) / np.linalg.norm(e_ - a) for a, e_ in zip(q, np.roll(q, -1, 0))], 0)
    wide = min(hi - lo) / 2; far = np.hypot(X - peak[0], Y - peak[1]) / wide; F = P.reshape(-1, 3); bumps = (cloud(F, .11, seed, 3) - .5 + .5 * (men.noise(F, .31, seed + 4) - .5)).reshape(X.shape); h = high * (step(0, wide * steep, e) * (.52 + .48 * step(1.3, .1, far)) + 1.1 * bumps * step(0, wide * .3, e)); P[..., 2] = z + np.where(e > .5, np.maximum(h, .1), -1.6); P[..., :2] += (np.stack([men.noise(F, .37, seed + k) for k in (7, 8)], -1).reshape(*X.shape, 2) - .5) * cell * .8 * (e > .5)[..., None]; tones = np.array(tones)
    def paint(c):
        c.lay(c.all, CINDER * ash, .95); c.col = c.col * (.6 + .9 * cloud(c.P, .2, seed + 2, 3))[:, None]
        for size, share in ((1.1, .2 * full), (2.1, .26 * full), (3.6, .14 * full)): near, who = splinters(c, size * grain, seed + int(size * 7)); k = (who > 1 - share) * step(.9, .3, near); c.lay(.92 * k, tones[np.clip(((who - 1 + share) / share * len(tones)).astype(int), 0, len(tones) - 1)] * (.62 + .6 * cloud(c.P, .9, seed, 2))[:, None]); c.lay(.5 * step(.3, .9, near) * (who > 1 - share), DARK)
        c.bare = c.all * .8; c.lies -= .35
    paint.clean = True; b.add(level(P), paint, fine=.75); g = np.random.default_rng(seed + 1); height = lambda x, y: float(P[np.abs(ys - y).argmin(), np.abs(xs - x).argmin(), 2])
    for k in range(posts):
        t = 2 * np.pi * (k + g.uniform(.1, .7)) / posts; r = g.uniform(.25, .62) * (hi - lo) / 2; x, y = (lo + hi) / 2 + r * (math.cos(t), math.sin(t)); l = g.uniform(*tall); d, o = (V(*g.uniform(-.34, .34, 2), 0) for _ in range(2)); p = V(x, y, height(x, y) - 1.5)
        b.tube([p, p + (0, 0, l * .55) + d * l * .3, p + (0, 0, l) + d * l * .5 + o * l * .5], .95 * grain ** .7, clean(lambda c: (metal(rust, 4, .5)(c), blotch(c, 1.15, .6, .3, 6))), 4, fine=.7)
    b.casts(list(inset(np.c_[q, np.zeros(len(q))], V(0, 0, 1), wide * .25, False)[:, :2]), (z - 1.2, z + high * .55)); return height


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
def warp(b, since, f, fine=6.):
    """What has been built since `b.now()` is bent by f(places) -> places: a tower whose corner has given way takes its frame, its glass, its roof and what stands on that along. Paint sees it as it was, so soot and panes go with the wall. f may not fold: what lies above stays above"""
    def slope(P): return np.stack([(f(P + o) - f(P - o)) / .2 for o in np.eye(3) * .1], -1)
    def back(P):
        Q = np.array(P, float)
        for _ in range(9): Q = Q - np.clip(np.linalg.solve(slope(Q), (f(Q) - P)[..., None])[..., 0], -12, 12)
        return Q
    def bent(sh, M, small):
        c, tri = [v_lean(M, np.asarray(sh.at, float)), np.asarray(sh.normal, float) @ M[:3, :3].T, np.asarray(sh.flat, float)], sh.tri
        for _ in range(0 if small else 12):
            q = c[0][tri]; side = np.linalg.norm(q - np.roll(q, -1, 1), axis=2); k = side.argmax(1); i = np.arange(len(tri)); p, e = q[i, k], q[i, (k + 1) % 3]; off = np.linalg.norm(f((p + e) / 2) - (f(p) + f(e)) / 2, axis=1); cut = (off > .3) & (side.max(1) > fine)
            if not cut.any(): break
            i, k, t = np.arange(cut.sum()), k[cut], tri[cut]; u, v, w = t[i, k], t[i, (k + 1) % 3], t[i, (k + 2) % 3]; n = len(c[0]) + i; c = [np.concatenate([z, (z[u] + z[v]) / 2]) for z in c]; tri = np.concatenate([tri[~cut], np.stack([u, n, w], 1), np.stack([n, v, w], 1)])
        J = slope(c[0]); return Sheet(f(c[0]), unit(np.einsum('nji,nj->ni', np.linalg.inv(J), unit(c[1]))), c[2], tri, sh.edge)
    def through(paint, M):
        I = np.linalg.inv(M)
        @functools.wraps(paint)
        def g(c):
            Q = back(c.P); N = np.einsum('nji,nj->ni', slope(Q), c.N); w = Canvas(M, v_lean(I, Q), unit(N) @ M[:3, :3], c.edge); paint(w)
            for k in ('col', 'team', 'lies', 'bare', 'rough', 'glow'): setattr(c, k, getattr(w, k))
        return g
    out = []
    for p in b.pieces[since[0]:]:
        for M in p.places: new = copy.copy(p); q = np.concatenate([v_lean(M, sh.at) for sh in p.sheets]); new.places, new.sheets, new.paint = [np.eye(4)], [bent(sh, M, np.ptp(q, axis=0).max() < 9) for sh in p.sheets], through(p.paint, M); [setattr(t, 'own', getattr(sh, 'own', False)) for t, sh in zip(new.sheets, p.sheets)]; out.append(new)
    b.pieces[since[0]:] = out
    for body in b.cast[since[1]:]:
        for sh in body: sh.at = f(np.asarray(sh.at, float))
def slabs(b, lots, colour=BROKEN, seed=3, thick=.9):
    """Broken floors that lie tipped against what stands: (x, y, z, long, wide, lean, turn)"""
    for i, (x, y, z, l, w, lean, turn) in enumerate(lots): o = ragged(0, 0, (l / 2, w / 2), seed + i, 8, .28); b.add(solid([np.c_[o * k, np.full(len(o), h)] for h, k in ((-thick, .97), (0., 1))], 0), lambda c: (plaster(colour, 5)(c), c.lay(.8 * step(.9, .2, c.edge), colour * .62), joints(c, (4., c.a, 0), dark=.2)), put((x, y, z), turned(('x', lean), ('y', .4 * lean), ('z', turn))), fine=.8)
