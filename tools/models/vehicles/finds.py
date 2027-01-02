# No two quite alike: what a vehicle may have and others of its kind have not (the owner, 1 and 2 January 2027). Each such thing is a piece by itself with a letter of its own (docs/own-models.md): `a:1`, `a:2`, `a:3` take turns, each vehicle has
# one of them; `e:1/25` has one in so many, and the others have nothing of that letter.
#
# A program's `make(hurt)` is the plain vehicle. `various(hurt)`, which make.py takes if there is one, adds the rest: `of(v, pick, 'a:1')` gives pieces that are there to a choice, `with choice(v, 'a:2')` makes what belongs to another one, and
# `dealt(v)` at the end sees to it that each choice is shaded, and loses the faces that nobody sees, as if those beside it in its letter were not there. It goes on top of whatever toolbox the program uses.
# `Skin` feels where a surface is, so that what is added lies on it, also where a hit has bent it. `plate`, `patch`, `sign`, `cans`, `canvas` go onto any vehicle.
import contextlib, copy, sys
import numpy as np
from vehicles import kit
was = {k: getattr(kit, k) for k in ('Sky', 'drop_hidden', 'extras', 'meshes', 'links')} if 'vehicles.quad_parts' not in sys.modules else {}
from vehicles.quad_parts import *
for k, f in was.items(): setattr(kit, k, f)          # a vehicle that is made with another toolbox keeps that


# ---------------------------------------------------------------- who has what
def places(p): return np.concatenate([sh.at @ M[:3, :3].T + M[:3, 3] for sh in p.sheets for M in p.places])
def tags(p): return getattr(p, 'tags', ())
def of(v, pick, *which, part='CHASSIS'):
    """The pieces of this part for which pick(their corners) is true belong to these choices, and nobody else has them."""
    found = [p for p in v.pieces if p.part == part and not tags(p) and pick(places(p))]
    if not found: raise ValueError(f'no piece of {part} is meant for {which}: one that a hit has bent lies elsewhere')
    for p in found: p.tags = which
    return found
@contextlib.contextmanager
def choice(v, *which):
    """What is made here belongs to these choices."""
    n = len(v.pieces); yield
    for p in v.pieces[n:]: p.tags = which
def another(p, sheets=None):
    """A piece once more, which goes its own way from here."""
    q = copy.copy(p); q.sheets = sheets or [copy.copy(sh) for sh in p.sheets]; q.places = list(p.places); paint = p.paint
    if hasattr(p, 'of'): q.of = list(p.of)
    def painted(c):
        paint(c)
        if (log := getattr(q.v, 'painted', None)): log[-1] = (q, len(c.P))
    q.paint = painted; return q

def repaint(v, pick, colour, here, *there, part='CHASSIS'):
    """The pieces for which pick(their corners) is true come from another vehicle in the choice `here`: the same dirt, joints and holes on another paint. In the choices `there` they are its own."""
    for p in of(v, pick, *there, part=part):
        q = another(p); q.tags = (here,); v.pieces.append(q)
        def skin(c, paint=q.paint):
            paint(c); grey = c.col.mean(1); usual = np.median(grey); k = step(.35, .55, grey / usual) * step(.1, .05, np.abs(c.col.max(1) - c.col.min(1)) < .02) * (1 - c.team); c.col = mix(c.col, colour * np.clip(grey / usual, .5, 1.25)[:, None], k)
        q.paint = skin

# Paints that cover most of it, so that one sees from afar that no two are alike: each is a number by which the picture is multiplied in the drawing (`baseColorFactor`), so a whole patchwork costs no point of the picture and no corner. On sand they come out washed out, so grey that none is taken for the colour of an army, which has to be seen first
TURQUOISE, BRICKRED, CHALKWHITE, OLDOLIVE, SKYGREY, ROSE, CHOCOLATE = (.72, .84, .98), (.80, .70, .84), (1.04, 1.12, 1.42), (.70, .80, .84), (.76, .84, 1.14), (.98, .88, 1.16), (.66, .60, .68)
SANDY, CLAY, MOSS = (.96, .84, .62), (.80, .64, .54), (.62, .68, .50)          # for what is nearly white or bare metal: there the seven above would be lilac and sky blue
def patchwork(v, groups, mixes, rare='', letter='p', part='CHASSIS'):
    """Everybody has one of these mixtures in turns (`p:1`, `p:2`, ..). groups: {its name: pick(their corners)}, the first that fits has a piece; '' takes what is left. mixes: for each {name: tint}; a name that is not there stays as it is. What wears the army's colour is left alone. rare: a choice of the same letter with paint of its own,
    for which `half_painted` is called after this: what that does not take it has untinted."""
    keys = [f'{letter}:{i + 1}' for i in range(len(mixes))]; part = (part,) if isinstance(part, str) else part
    for p in v.pieces:
        if not set(getattr(p, 'of', [p.part])) & set(part) or tags(p) or getattr(p, 'tints', ()): continue
        P = places(p); name = next((n for n, pick in groups.items() if pick(P)), None)
        if name is not None: p.tints = tuple((k, m.get(name)) for k, m in zip(keys, mixes)) + (((rare, None),) if rare else ())
    return keys

def dealt(v):
    """To be said last."""
    drop, sky, meshes = kit.drop_hidden, kit.Sky, kit.meshes; all_ = list(dict.fromkeys(k for p in v.pieces for k in tags(p))); first = {}
    for k in all_: '/' in k or first.setdefault(k[0], k)
    group = lambda p: None if not tags(p) or set(tags(p)) & set(first.values()) else next(k for k in tags(p) if k in other)
    def those(pieces, **k): one = copy.copy(v); one.pieces = list(pieces); vars(one).update(k); return one
    def dressed(k): want = {**first, **({k[0]: k} if k else {})}.values(); return [p for p in v.pieces if not tags(p) or set(tags(p)) & set(want)]          # all that one sees of a vehicle that has this thing and else what is usual
    other, had = [None], {frozenset(map(id, dressed(None)))}          # what dresses it as another choice does, as paints that are only tints, is worked out once
    for k in all_:
        if k not in first.values() and (d := frozenset(map(id, dressed(k)))) not in had: other.append(k); had.add(d)
    def drop_(v, _):
        whole = {sh: sh.tri for p in v.pieces for sh in p.sheets}; seen = {sh: np.zeros(len(t), bool) for sh, t in whole.items()}; code = lambda t: (t * (1, 1 << 20, 1 << 40)).sum(1)
        for k in other:
            held = [(p, p.sheets) for p in dressed(k)]; one = those(p for p, _ in held); kit.Sky = sky; drop(one, sky(one)); kit.Sky = Skies          # a toolbox may ask for its own sky in there
            for p in one.pieces:
                for sh in p.sheets: seen[sh] |= np.isin(code(whole[sh]), code(sh.tri))
            for p, sheets in held: p.sheets = sheets
            for sh, t in whole.items(): sh.tri = t
        for p in v.pieces:
            if getattr(p, 'keep', False):
                for sh in p.sheets: seen[sh][:] = True
        twins = {}; [twins.setdefault(id(getattr(sh, 'twin', sh)), []).append(sh) for sh in whole]
        for q in twins.values(): on = np.any([seen[sh] for sh in q], 0); seen.update({sh: on for sh in q})          # a shape in several paints stays one shape (`coats` of gla_ideas.py), or the file has its corners more than once
        for sh, t in whole.items(): sh.tri = t[seen[sh]]
        for p in v.pieces: p.sheets = [sh for sh in p.sheets if len(sh.tri)]
        v.pieces = [p for p in v.pieces if p.sheets]
        for p in v.pieces:
            def counted(c, p=p, paint=p.paint): p.count = len(c.P); paint(c); p.teamed = bool((c.team > .05).any())
            p.paint = counted
    class Skies:
        def __init__(s, _): s.skies = {}
        def of(s, at, normal, turns, *a, **k_):
            mine = [p for p in v.pieces if p.turns == turns]; whose = np.repeat([other.index(group(p)) for p in mine], [p.count for p in mine]); out = np.zeros(len(at))
            for i, k in enumerate(other):
                on = whose == i
                if on.any(): s.skies[k] = s.skies.get(k) or sky(those(dressed(k), painted=[q for q in getattr(v, 'painted', []) if group(q[0]) == k])); out[on] = s.skies[k].of(at[on], normal[on], turns, *a, **k_)
            return out
    def meshes_(v):
        kit.TINTS.clear(); out, whose = {}, lambda p: tuple(dict.fromkeys(getattr(p, 'of', [p.part]))) if getattr(v, 'tight', False) else ('',); tints = lambda p: () if getattr(p, 'teamed', False) else getattr(p, 'tints', ())          # the army's colour is never tinted
        def lay(pieces, which=('',), tint=(), **k):
            for part, q in meshes(those(pieces, **k)).items():
                for w in which:
                    name = next(name for n in range(99) if (name := f'{w} {part}'.strip() + (f'.{n:03d}' if n else '')) not in out); out[name] = q
                    if (t := dict(tint).get(w)) is not None: kit.TINTS[name] = tuple(t)
        plain = [p for p in v.pieces if not tags(p) and not tints(p)]; shared = [w for w in dict.fromkeys(map(whose, plain)) if len(w) > 1]; lay([p for p in plain if whose(p) not in shared])
        for w in shared: lay([p for p in plain if whose(p) == w], tracks=[])          # what several parts of the game's share, as the three cradles of a rocket: a mesh of its own in each, and the file has its corners once (kit.write)
        for t in dict.fromkeys(tints(p) for p in v.pieces if not tags(p) and tints(p)): lay([p for p in v.pieces if not tags(p) and tints(p) == t], [k for k, _ in t], t, tracks=[])
        like = lambda p: (tags(p), tints(p), getattr(p, 'form', None))
        for g in dict.fromkeys(like(p) for p in v.pieces if tags(p)): lay([p for p in v.pieces if like(p) == g], g[0], g[1], tracks=[])          # what several choices share is a mesh of its own for each, `a:1 CHASSIS.001`, and smaller.py keeps its corners once; so is what has one form in several paints (`coats` of gla_ideas.py)
        return out
    for p in v.pieces: p.v = v
    kit.drop_hidden, kit.Sky, kit.meshes = drop_, Skies, meshes_; return v


# ---------------------------------------------------------------- from below
def belly(v, x, y, z, axles=None, part='CHASSIS', tank=True, over=()):
    """The underside, for whoever is blown into the air and turns over close to the camera: a dark floor from x[0] to x[1], y wide to each side, with the frame, an axle at each place (x, radius) in `axles`, or where its tyres stand, a tank and an exhaust; over the wheels, where they stand in notches of the floor, it lies deeper. z: how high the floor and the
    roofs over the wheels lie. over: more such dark roofs beside the frame, (x from, x to, y from, y to, z). The toolbox takes away what looks down, so all of this is kept (`keep`); it has the light of day in its picture, and no snow."""
    def lit(paint):
        def skin(c): paint(c); c.N = np.broadcast_to(V(0, 0, 1.), c.N.shape).copy(); c.P = c.P + V(0, 0, 60); c.bare = c.all * 1.; c.lies -= 9
        return skin
    def dirt(c, a=46, b=86): k = cloud(c.P * V(.5, .8, 1), .6, 17, 3); c.lay(c.all, mix(rgb(a, a * .95, a * .9), rgb(b, b * .84, b * .7), step(.35, .68, k))); c.col = c.col * (.8 + .4 * cloud(c.P, 1.6, 18, 2))[:, None]
    def floor(c):
        dirt(c); a = np.abs(c.y)
        for q, w in ((2.3, .34), (y - .5, .2)): c.lay(band(q - w, q + w, a, .06) * .8, rgb(104, 88, 70)); c.lay(np.exp(-((a - q + w + .12) / .1) ** 2) * .8, DARK * .6)
        for q in np.arange(x[0] + 1.2, x[1], 3.1): c.lay(band(q - .22, q + .22, c.x, .05) * (a < y - .7) * .6, rgb(96, 82, 66)); c.lay(np.exp(-((c.x - q - .36) / .1) ** 2) * .7, DARK * .6)
    axles = axles or sorted({(q[0], q[3]) for q in v.rubber}); n = len(v.pieces); v.on(part); inner = min(abs(y) - .1, y - 1.35); plan = []
    for ax, r in sorted(axles): plan += [(ax - r * 1.3, y), (ax - r * 1.3, inner), (ax + r * 1.3, inner), (ax + r * 1.3, y)]
    side = [(x[0], y), *plan, (x[1], y)]; v.add([face(np.array([(a, b, z[0]) for a, b in side] + [(a, -b, z[0]) for a, b in side[::-1]], float), V(0, 0, -1.))], lit(floor), fine=.45)
    for ax, r in axles:
        v.add([face(np.array([(ax - r * 1.4, inner - .1, z[1]), (ax - r * 1.4, y, z[1]), (ax + r * 1.4, y, z[1]), (ax + r * 1.4, inner - .1, z[1])], float), V(0, 0, -1.))], lit(lambda c: dirt(c, 26, 44)), both=True, fine=.3)
        v.tube([(ax, -y + .9, r), (ax, -.6, r), (ax, .6, r), (ax, y - .9, r)], [.3, .34, .34, .3], lit(lambda c: dirt(c, 60, 104)), 5, fine=.4)
    for a, b, c_, d, h in over: v.add([face(np.array([(a, c_, h), (a, d, h), (b, d, h), (b, c_, h)], float), V(0, 0, -1.))], lit(lambda c: dirt(c, 34, 58)), both=True, fine=.3)
    v.round([(-.55, 0), (-.5, .62), (.5, .62), (.55, 0)], put((min(axles)[0], 0, min(axles)[1])), lit(lambda c: dirt(c, 66, 110)), 8, w=0, fine=.5)
    if tank: a = (min(axles)[0] + max(axles)[0]) / 2; v.box((a - 1.9, a + 1.4), (-y + .9, -2.9), (z[0] - .55, z[0] + .1), lit(lambda c: (dirt(c, 58, 96), c.lay(band(.62, .8, np.abs(c.a) / 1.65, .05) * .7, DARK))), w=.12, fine=.5)
    v.tube([(max(axles)[0] - 2.5, 1.2, z[0] - .15), (0, 1.35, z[0] - .25), (min(axles)[0] + 3, 1.5, z[0] - .2), (x[0] + .2, 3.2, z[0] - .1)], .24, lit(lambda c: dirt(c, 84, 128)), 5, fine=.4)
    for p in v.pieces[n:]: p.keep = True


# ---------------------------------------------------------------- what holds things together
BEAD, BURNT, GALVANISED = rgb(222, 218, 208), rgb(50, 38, 32), rgb(176, 178, 176)
def bead(v, path, r=.24, seed=1, step_=.5, cols=5):
    """A seam of weld, thick and uneven, laid on by a hand that was in a hurry: lumps, a wander to both sides, and bright where it was ground."""
    g, ways = np.random.default_rng(seed), []
    for a, b in zip(path, path[1:]):          # one after the other, since a tube that turns back is twisted
        a, b = V(*a), V(*b); n = max(2, round(math.dist(a, b) / step_)); d = unit(b - a); side = unit(np.cross(d, V(.3, .2, 1) if abs(d[2]) < .9 else V(1, .2, 0))); up = np.cross(d, side); t = np.linspace(0, 1, n + 1)
        ways += soft(men.pipe(a + (b - a) * t[:, None] + side * (g.uniform(-.4, .4, n + 1) * r)[:, None] + up * (g.uniform(-.2, .2, n + 1) * r)[:, None], r * g.choice([.6, .85, 1.1, 1.45] if cols > 4 else [.75, 1, 1.25], n + 1), cols, up=side, close=(cols > 4, cols > 4)), True)
    def skin(c): c.lay(c.all, BEAD, .55); c.col = c.col * (.8 + .4 * cloud(c.P, .9, 4 + seed, 2))[:, None]; c.lay(step(.66, .76, cloud(c.P, .8, 9 + seed, 2)) * .75, rgb(120, 82, 56)); c.lies -= 1; c.bare = c.all
    v.add(ways, skin, fine=.6)
def heat(c, d, wide=1.5, much=.95):
    """What the torch has done to the paint beside a seam, where d is the way to it: burnt off next to it, then brown, then blistered."""
    d = np.abs(d) / wide + .5 * (cloud(c.P, .6, 15, 3) - .5); c.lay(step(1.1, .5, d) * much * .8, rgb(104, 74, 50)); c.lay(step(.6, .25, d) * much, BURNT); c.bare = np.maximum(c.bare, step(1, .5, d) * .6)
def strap(v, at, size, tone=GALVANISED, seed=3, **k):
    """A flat piece of steel across a seam or over a hole, held by screws in its corners. at: a matrix, its X along, its Z out of the wall. size: half its length and width."""
    a, b = size; heads = [(q * a, .12 * b * (-1) ** i) for i, q in enumerate((-.8, -.45, .42, .78))] if b < .7 else [(s * (a - .32), t * (b - .28)) for s in (1, -1) for t in (1, -1)]          # in one row on a narrow one: two and two are a figure 8
    def skin(c):
        c.lay(c.all, tone); c.col = c.col * (.86 + .28 * cloud(c.L * V(.5, 1.4, 1), .8, seed, 2))[:, None]; c.lay(.55 * step(.56, .7, cloud(c.L, .6, seed + 1, 3)), rgb(132, 92, 62)); c.lay(.5 * np.exp(-(c.edge / .16) ** 2), tone * 1.25)
        d = np.min([np.hypot(c.a - x, c.b - y) for x, y in heads], 0); c.lay(step(.3, .2, d) * step(.5, .8, c.LN[:, 2]), DARK * 1.4); c.lay(step(.14, .08, d) * step(.5, .8, c.LN[:, 2]), tone * 1.3); c.bare = np.maximum(c.bare, .5)
    v.add(solid([[(-a, -b, z), (a, -b * .94, z), (a * .97, b, z), (-a, b * .96, z)] for z in (-.06, .1)], .06), skin, at, fine=1.3, **k)
def scorch(v, x0, x1, seam, y, z, paint, part='CHASSIS'):
    """The strip of both sides beside a seam at `seam`, from x0 to x1, with the paint burnt by the torch: a skin over the wall, y and z from and to."""
    v.on(part); v.hull([(x0, z[1]), (x1, z[1]), (x1, z[0]), (x0, z[0])], y, lambda c: (v.painter(paint)(c), heat(c, c.x - seam)), both=True, w=.02)
def straps(v, x, y, zs, hurt, lean=0.):
    """A flat iron over a seam on each side, neither of them straight; of a hit one that on the right is gone."""
    for s, z in zip((1, -1), zs):
        if not (hurt and s < 0): strap(v, [onside(x + .15 * s, z, s * y, lean, 7 * s)], (1.5, .5), GALVANISED * .9, 3)
def along_(s, way, *at):
    """A path over the surface through these places, for a seam of weld (`bead`)."""
    out = []
    for (a, b), (c, d) in zip(at, at[1:]): n = max(2, round(math.dist((a, b), (c, d)) / 1.1)); out += [(a + (c - a) * k / n, b + (d - b) * k / n) for k in range(n)]
    rows = [(a, b, s.far(way, a, b)) for a, b in [*out, at[-1]]]; return [{'z': (a, b, q), 'y+': (a, q, b), 'y-': (a, -(q or 0), b)}[way] for a, b, q in rows if q is not None]
def onside(x, z, y, lean=0., turn=0.): return put((x, y, z), turned(('z', turn), ('x', (-90 if y > 0 else 90) + (lean if y > 0 else -lean))))          # a place on a side: X along, Z out of it. lean: how far the wall leans in



# ---------------------------------------------------------------- things that lie, hang and stand on any vehicle
class Skin:
    """Feels where the surface of a vehicle is, so that what is added lies on it, also where a hit has bent it. way: from where one looks: `z` from above, `y+` from the left, `y-`, `x+` from ahead, `x-`. Places are (along, up) for a side, (across, up) ahead and behind, (along, across) from above."""
    def __init__(s, v):
        rows = [((sh.at @ M[:3, :3].T + M[:3, 3])[sh.tri], p.part) for p in v.pieces if not p.turns and not getattr(p, 'rolls', 0) and (not tags(p) or any(k.endswith(':1') for k in tags(p))) for sh in p.sheets for M in p.places]; s.T = np.concatenate([t for t, _ in rows]); s.army = np.concatenate([np.full(len(t), 'HOUSECOLOR' in str(part)) for t, part in rows])
    def far(s, way, a, b, near=np.inf):
        """How far out the outermost face lies there that is not beyond `near`, or None."""
        i, j, k, sign = {'z': (0, 1, 2, 1), 'y+': (0, 2, 1, 1), 'y-': (0, 2, 1, -1), 'x+': (1, 2, 0, 1), 'x-': (1, 2, 0, -1)}[way]; A, B, C = s.T[:, 0], s.T[:, 1], s.T[:, 2]; d = (B[:, j] - C[:, j]) * (A[:, i] - C[:, i]) + (C[:, i] - B[:, i]) * (A[:, j] - C[:, j])
        with np.errstate(all='ignore'): u = ((B[:, j] - C[:, j]) * (a - C[:, i]) + (C[:, i] - B[:, i]) * (b - C[:, j])) / d; w = ((C[:, j] - A[:, j]) * (a - C[:, i]) + (A[:, i] - C[:, i]) * (b - C[:, j])) / d; q = sign * (u * A[:, k] + w * B[:, k] + (1 - u - w) * C[:, k])
        on = (np.abs(d) > 1e-9) & (u > -1e-6) & (w > -1e-6) & (u + w < 1 + 1e-6) & (q < near)
        if not on.any(): return None
        n = np.nonzero(on)[0][q[on].argmax()]; s.hit = s.army[n]; return q[n]
    def on(s, way, a, b, size, turn=0., near=np.inf, army=False):
        """Where a flat thing of half the length and width `size` lies there: a matrix, X along, Z out of the surface. It rests on what stands out most below it. army: it may lie on the army's colour."""
        k, sign = (2, 1) if way == 'z' else (1, 1 if way == 'y+' else -1) if way[0] == 'y' else (0, 1 if way == 'x+' else -1); rows = []; t = math.radians(turn)
        for p in np.linspace(-.92, .92, 7):
            for q in np.linspace(-.92, .92, 7):
                x, y = a + p * size[0] * math.cos(t) - q * size[1] * math.sin(t), b + p * size[0] * math.sin(t) + q * size[1] * math.cos(t); f = s.far(way, x, y, near)
                if f is None: continue
                if s.hit and not army: raise ValueError(f'the army\'s colour lies below it at {x:.1f}, {y:.1f}')
                rows.append((x, y, f))
        x, y, f = np.array(rows).T; G = np.c_[x - a, y - b, np.ones(len(x))]; g, best = np.random.default_rng(1), (0, -1e9, None)
        for _ in range(160):                                             # the plane in which most of it lies, the outer one of two: not one that leans into the arch over a wheel
            k3 = g.choice(len(x), 3, replace=False)
            if abs(np.linalg.det(G[k3])) < .05: continue
            m = np.linalg.solve(G[k3], f[k3]); near_ = np.abs(f - G @ m) < .16; best = max(best, (near_.sum() // 3, m[2], tuple(near_)), key=lambda q: q[:2])
        flat = np.array(best[2]); m = np.linalg.lstsq(G[flat], f[flat], rcond=None)[0]
        up = np.clip(np.percentile(f - G @ m, 92), 0, .45); i, j = [n for n in range(3) if n != k]; at, n, X = np.zeros(3), np.zeros(3), np.zeros(3); at[i], at[j], at[k] = a, b, sign * (m[2] + up); n[i], n[j], n[k] = -m[0], -m[1], sign; n = unit(n); X[i], X[j], X[k] = math.cos(t), math.sin(t), sign * (m[0] * math.cos(t) + m[1] * math.sin(t)); X = unit(X); return put(at, np.stack([X, np.cross(n, X), n], 1))

def plate(v, M, size, colour, seed=3, ribs=0, thick=.12, rust=.4, weld=False, square=False):
    """A sheet of steel from elsewhere with another paint on it, not quite square, held by screws; ribs: corrugated iron, so wide each rib, which runs along it, since a row of upright ones looks like letters from afar; weld: in place of the screws a seam of bare weld round it; square: cut straight, by somebody who had the time."""
    a, b = size; g = np.random.default_rng(seed); o = [(s * a * (1 if square else g.uniform(.9, 1)), t * b * (1 if square else g.uniform(.88, 1))) for s, t in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; heads = [(x - math.copysign(.34, x), y - math.copysign(.34, y)) for x, y in o] + ([(0, t * (b * .9 - .3)) for t in (1, -1)] if a > 1.6 else [])
    paint = aged(colour, colour * 1.16, colour * .8, rust, seed, rust=rgb(132, 82, 50))
    def skin(c):
        paint(c); top = step(.5, .8, c.LN[:, 2])
        if ribs: t = np.abs(c.b / ribs % 1 - .5) * 2; c.col = c.col * (1 - .38 * top * step(.35, .9, t) + .1 * top * step(.4, .1, t))[:, None]
        c.lay(.55 * np.exp(-(c.edge / .2) ** 2) * step(.4, .6, cloud(c.L, .8, seed, 2)), GALVANISED)
        if not weld: d = np.min([np.hypot(c.a - x, c.b - y) for x, y in heads], 0); c.lay(top * step(.32, .22, d), DARK * 1.5); c.lay(top * step(.17, .1, d), GALVANISED * 1.1)
        c.lies -= .25
    v.add(solid([[(x, y, z) for x, y in o] for z in (-.05, thick)], .06), skin, [M], fine=1.2)
    if weld: bead(v, [(M @ V(x, y, thick * .6, 1))[:3] for x, y in o + o[:1]], .18, seed, 1.25, 4)
def patch(v, M, size, seed=4):
    """A hole that has been closed in bare steel: ground bright, the paint burnt off round it, and the weld still to be seen."""
    plate(v, M, size, GALVANISED * .96, seed, weld=True, rust=.15)
def door_(v, x, z, y, colour, hurt, seed=71):
    """A door of another car, which stands off a little since it does not quite fit."""
    a, b = (x[1] - x[0]) / 2, (z[1] - z[0]) / 2; paint, k = aged(colour, colour * 1.2, colour * .8, .3, seed, rust=rgb(142, 84, 48)), math.copysign(1, y)
    def skin(c):
        paint(c); on = step(.5, .8, c.LN[:, 2]); up = -c.b * k if k > 0 else c.b; c.col = c.col * (1 - .3 * on * np.exp(-((up - .1 * b) / .12) ** 2) + .2 * on * np.exp(-((up - .1 * b - .2) / .1) ** 2))[:, None]; seam(c, on, c.edge - .25, .07, .35)
        c.lay(on * step(.06, -.06, rounded(c.a, up, (-a + .35, -a + 1.3, b - 1.1, b - .75), .1)), DARK); shots(c, [(-.4, .5, .1), (1.2, -.3, .1), (.5, .9, .1)] if hurt else [])
    M = onside(sum(x) / 2, sum(z) / 2, y, 0, 1.2 * k + (4 if hurt else 0)); v.add(solid([[(-a, -b, h), (a, -b, h), (a, b, h), (-a, b, h)] for h in (-.25, .12)], .12), skin, [M])
    bead(v, [(M @ V(px, py, .08, 1))[:3] for px, py in ((-a, -k * b), (-a, k * b), (a * .55, k * b))], .19, seed, .6)          # welded on along its back and its foot
def sign(v, M, r, kind='ring', seed=5):
    """A road sign that serves as armour. Nothing is written on it: `ring`, a faded ring on white; `corner`, three corners with a faded rim; `square`, standing on its tip, yellow. Bent a little, a few holes in it, screwed on."""
    n, start = {'ring': (12, 15), 'corner': (3, 90), 'square': (4, 90)}[kind]; w = np.radians(start + np.arange(n) * 360 / n); o = np.c_[np.cos(w), np.sin(w)] * r; old_ = lambda c, colour: (c.lay(c.all, colour), c.lay(.5 * step(.52, .7, cloud(c.L, .5, seed, 3)), rgb(146, 118, 88)))
    def skin(c):
        top = step(.5, .8, c.LN[:, 2]); inner = r * math.cos(math.pi / n); d = np.max([c.a * math.cos(q) + c.b * math.sin(q) for q in w + math.pi / n], 0) / inner if kind != 'ring' else np.hypot(c.a, c.b) / r
        old_(c, rgb(208, 204, 190) if kind != 'square' else rgb(196, 160, 66)); faded = rgb(150, 82, 66) if kind != 'square' else rgb(64, 58, 48); c.lay(top * band(*((.68, .94) if kind != 'square' else (.8, .9)), d, .04) * (1 - .45 * step(.5, .66, cloud(c.L, .9, seed + 2, 2))), faded); c.lay(1 - top, GALVANISED * .6)
        c.lay(top * step(.2, .12, np.min([np.hypot(c.a - q * r * .6, c.b - q * r * (.5 if kind == 'ring' else -.1)) for q in (1, -1)], 0)), DARK * 1.3); c.lies -= .4
    v.add(solid([[(x, y, z + .05 * r * (x / r) ** 2) for x, y in o] for z in (-.04, .1)], .04), skin, [M], fine=1.5)
def cans(v, M, n=1, colour=rgb(98, 100, 70), size=(.95, 1.8, 2.1)):
    """Petrol cans side by side on a strap, standing on M, their flat sides along its X."""
    for i in range(n): can(v, M @ put(((i - (n - 1) / 2) * (size[0] + .12), 0, size[2] / 2), turned(('z', 3 - 7 * i))), size, colour * (1 - .2 * i), 31 + i)
    w = n * (size[0] + .12) / 2 + .03; v.add(solid([[(-w, -size[1] / 2 - .05, z), (w, -size[1] / 2 - .05, z), (w, size[1] / 2 + .05, z), (-w, size[1] / 2 + .05, z)] for z in (size[2] * .42, size[2] * .55)], .02), rgb(52, 46, 38), [M], fine=.5)
def can(v, M, size, colour, seed):
    a, b, c_ = size; r = lambda z, g: [(a / 2, b / 2 - g, z), (-a / 2, b / 2 - g, z), (-a / 2, -b / 2 + g, z), (a / 2, -b / 2 + g, z)]; paint = aged(colour, colour * 1.2, colour * .8, .3, seed, rust=RUST)
    def skin(q): paint(q); d = np.minimum(np.abs(q.b / b - q.c / c_), np.abs(q.b / b + q.c / c_)); q.col = q.col * (1 - .22 * np.exp(-(d / .06) ** 2) * (np.maximum(np.abs(q.b / b), np.abs(q.c / c_)) < .38))[:, None]
    v.add(solid([r(-c_ / 2, 0), r(c_ * .36, 0), r(c_ / 2, .28)], .13), skin, [M]); v.add(solid([[(s * .14, y, z) for s, y in ((1, -.5), (-1, -.5), (-1, .4), (1, .4))] for z in (c_ / 2 - .05, c_ / 2 + .22)], .04), DARK * 1.4, [M], fine=.6)
def canvas(v, skin_, x, y, colour=CANVAS, high=.16, hang=.9, seed=7, way=9, army=False):          # colour: or a paint of its own
    """A tarpaulin thrown over whatever lies between x[0] and x[1], y[0] and y[1]: it lies on what stands out, sags between, hangs down at its edges, and two ropes hold it."""
    n, m = way, way; X, Y = np.meshgrid(np.linspace(*x, n), np.linspace(*y, m), indexing='ij'); Z = np.full((n, m), np.nan)
    for i in range(n):
        for j in range(m):
            f = skin_.far('z', X[i, j], Y[i, j]); Z[i, j] = np.nan if f is None else f
            if f is not None and skin_.hit and not army: raise ValueError(f'the army\'s colour lies below the canvas at {X[i, j]:.1f}, {Y[i, j]:.1f}')
    top = np.nanmax(Z); Z = np.where(np.isnan(Z), np.nanmin(Z), Z)
    for _ in range(3):                                                   # cloth falls less steeply than what it lies on
        for axis in (0, 1):
            for s in (1, -1): near = np.roll(Z, s, axis); edge = [slice(None)] * 2; edge[axis] = 0 if s > 0 else -1; near[tuple(edge)] = -9; Z = np.maximum(Z, near - .55 * (x[1] - x[0] if axis == 0 else y[1] - y[0]) / (n - 1))
    g = np.random.default_rng(seed); Z = Z + high + g.uniform(-.05, .09, Z.shape); rim = (np.minimum(np.arange(n), n - 1 - np.arange(n))[:, None] == 0) | (np.minimum(np.arange(m), m - 1 - np.arange(m))[None] == 0); Z = np.where(rim, Z - hang * g.uniform(.5, 1, Z.shape), Z)
    def cloth_(c):
        cloth(c, colour); c.col = c.col * (1 + .22 * (cloud(c.P * V(.5, 1.4, 1), .6, seed, 2) - .5))[:, None]
        for t in (.3, .72): q = np.abs(c.x - (x[0] + (x[1] - x[0]) * t) - .12 * np.sin(c.y * 1.7)); c.lay(step(.2, .1, q), colour * .42)
        c.lay(.6 * np.exp(-((np.minimum(np.minimum(c.x - x[0], x[1] - c.x), np.minimum(c.y - y[0], y[1] - c.y)) - .45) / .1) ** 2), colour * .6)
    v.add(soft(np.stack([X, Y, Z], -1)), colour if callable(colour) else cloth_)


# ---------------------------------------------------------------- the funny ones, one in 25
def carpet(v, x, y):
    """A carpet over its bonnet, against the heat or for the looks: a dark field with lozenges, a pale border, fringes at both ends."""
    field, pale, blue = rgb(132, 66, 54), rgb(218, 196, 148), rgb(72, 76, 84)
    def woven(c):
        a, b = (c.x - x[0]) / (x[1] - x[0]), (c.y - y[0]) / (y[1] - y[0]); e = np.minimum(np.minimum(a, 1 - a) * (x[1] - x[0]), np.minimum(b, 1 - b) * (y[1] - y[0])); c.lay(c.all, field); q = np.abs((b * 3) % 1 - .5) + np.abs((a * 2) % 1 - .5)
        c.lay(step(.44, .40, q), blue); c.lay(step(.26, .22, q), pale); c.lay(step(.12, .09, q), field); c.lay(band(.5, 1.5, e, .05), pale); c.lay(band(.85, 1.1, e, .05), blue); c.lay(step(.3, .2, np.minimum(a, 1 - a) * (x[1] - x[0])) * step(.5, .6, np.abs((c.y / .34) % 1 - .5) * 2), pale)
        c.col = c.col * (.84 + .3 * cloud(c.P * V(.8, .8, 1), .6, 14, 2))[:, None]; c.bare = c.all * .8
    with choice(v, 'e:1/25'): canvas(v, Skin(v), x, y, woven, high=.1, hang=.7)
def hen(v, at):
    """A cage of laths with a white hen in it."""
    lath = lambda c: (c.lay(c.all, rgb(186, 152, 102)), np.multiply(c.col, (.8 + .4 * cloud(c.P, .9, 3, 2))[:, None], out=c.col)); M = put(at, turned(('z', 8))); a, b, h = 1.35, 1.5, 2.35; bar = lambda x, y, z: (lambda m, k, r: v.add(soft(men.pipe([m - k, m + k], [r, r], 4, up=(.01, .02, 1), close=(False, False), turn=45), True), lath, M, fine=.6))(V(sum(x), sum(y), sum(z)) / 2, (V(x[1] - x[0], y[1] - y[0], z[1] - z[0]) / 2) * (np.arange(3) == np.argmax([x[1] - x[0], y[1] - y[0], z[1] - z[0]])), .09)
    with choice(v, 'f:1/25'):
        v.box((-a, a), (-b, b), (0, .16), rgb(150, 124, 72), w=0, at=[M])
        for z in (.1, h - .2): [v.box((-a, a), (s * b - .1, s * b + .1), (z, z + .2), lath, w=0, at=[M]) for s in (1, -1)]; [v.box((s * a - .1, s * a + .1), (-b, b), (z, z + .2), lath, w=0, at=[M]) for s in (1, -1)]
        for s in (1, -1): [bar((x - .07, x + .07), (s * b - .05, s * b + .05), (.1, h)) for x in np.linspace(-a, a, 4)]; [bar((s * a - .05, s * a + .05), (y - .07, y + .07), (.1, h)) for y in np.linspace(-b, b, 4)[1:-1]]
        for y in np.linspace(-b, b, 4): bar((-a, a), (y - .07, y + .07), (h - .05, h + .07))
        white = lambda c: c.lay(c.all, rgb(232, 228, 216) * (1.75 - .25 * step(.5, .7, cloud(c.P, 1.2, 5, 2)))[:, None]); H = M @ put((-.15, .1, 1.0), turned(('z', 130))) @ np.diag([1.3, 1.3, 1.25, 1])
        v.round([(-1, .12), (-.75, .22), (-.3, .52), (.15, .55), (.5, .36), (.62, .2), (.7, 0)], H @ put(turn=turned(('y', -14))), white, 8, w=0); v.round([(-.1, .2), (.55, .17), (.7, .2), (.86, .12), (.9, 0)], H @ put((.42, 0, .2), turned(('y', -78))), white, 7, w=0)
        v.box((-.12, .2), (-.05, .05), (1.02, 1.28), rgb(190, 40, 30) * 1.4, w=0, at=[H @ put((.55, 0, 0))]); v.round([(0, .07), (.26, 0)], H @ put((.72, 0, .88)), rgb(222, 160, 50), 5, w=0)
