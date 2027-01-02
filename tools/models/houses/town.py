# The picture that all houses of a town share (docs/own-models.md, "Pictures that several models share"), on top of the toolbox for buildings, which stays as it is. make.py calls it; who draws a house needs nothing of it.
#
# Nobody says what is common. Each house is painted whole, as if it were alone, with the shade, the dust and the soot of each place; then every flat piece of it is held against the sheet of its town, as one sees both from where one plays. Where the
# sheet looks the same the piece takes its picture from there, and the rest stays on a small picture of the house's own. A roof with soot on it is cut: what is black stays, its clean fields go. So nothing is shared that would look wrong there.
#
#   sheet(family, folder)      paints all houses in all states and lays on the sheet what saves most: FAMILY-1a2b.webp (colour), FAMILY-1a2b-facts.webp (snow and dust, roughness), FAMILY-1a2b-glow.webp (what shines at night), FAMILY.json (which of them is the last, where what lies)
#   house(b, sheet)            paints one, with what the sheet has. Out: what kit.write takes
import copy, functools, hashlib, io, json, math, os, struct, time
from multiprocessing import Pool
import numpy as np
from buildings import kit
from buildings.kit import tank

POINTS, STEP = 1024, 4                                                   # of the sheet. What lies on it begins and ends at every fourth, since the picture of what shines has a quarter as many
SHARP = 6.5, 10.                                                         # points a unit there, for a piece that is as `fine` as a wall: no more goes onto the sheet than has the first, and more than the second nobody sees
CELL = .8                                                                # units: fields of this size are held against each other, 3 to 6 points of the screen
NEAR, FAR, CLEAN = .08, .12, .92                                         # a field is good when its colour is off by less than the first; a piece is the same when so much of it is good and nothing of it is off by more than the second,
SHIFT, MEAN = .020, .035                                                 # the whole of it by less than this, and its fields by less than that in the mean
SEEN, OFTEN = 5., 1.25                                                   # points a unit when it is painted to be held against others; and how `fine` at least what a house has at more than three places, as its windows
SOFT = 2.                                                                # points a unit that the own picture has at least, if three quarters of its points on a side are enough for that
SMALL, EASY = 8., 1.8                                                    # of a piece with fewer square units nobody sees so exactly what is on it: all four times so much
WEIGHT = np.array([1, 1, 1, .25, .15, .8, .8, .8])                       # of red, green, blue; snow and dust, roughness; what shines
PLAIN = .014                                                             # how far its points may be off when it lies there with fewer
TRIES = 30                                                               # so many places are tried, those of like tone and size first
LEAST = 25.                                                              # square units of a piece for which it is worth being cut out of a larger one
NAMES = '', '-facts', '-glow'


# ---------------------------------------------------------------- what a piece looks like
class Look:
    """A flat piece as one sees it: `px`, rows by columns of its eight numbers (as WEIGHT), `on`: which of these points are on it, lo and size: where it lies in its own units, k: points a unit."""
    def __init__(l, px, on, lo, size, k): l.px, l.on, l.lo, l.size, l.k = px, on, np.asarray(lo, float), np.asarray(size, float), k
    def mean(l): return l.px[l.on].mean(0) if l.on is not None and l.on.any() else l.px.mean((0, 1))
    def enough(l):
        """So many points a unit are enough for it: a plain wall needs few, and the sheet has room for more"""
        for k in (1.5, 3., 5.):
            n = round(l.k / k); h, w = (q // max(n, 1) for q in l.on.shape)
            if n < 2 or not h or not w: continue
            px, on = l.px[:h * n, :w * n].reshape(h, n, w, n, -1), l.on[:h * n, :w * n].reshape(h, n, w, n, 1); mid = (px * on).sum((1, 3), keepdims=True) / np.maximum(on.sum((1, 3), keepdims=True), 1)
            if ((np.abs(px - mid) * WEIGHT).max(-1, keepdims=True) * on).sum() / max(on.sum(), 1) < PLAIN: return 1.3 * l.k / n
        return np.inf
    def need(l, fine): return min(fine, l.enough() / SHARP[0])
    def cut(l, axis, n):
        """The same as two, parted before its column (axis 0) or row (axis 1) n"""
        i = slice(None, n), slice(n, None); far = np.eye(2)[axis] * n / l.k; pick = lambda a, s: a[:, s] if axis == 0 else a[s]; keep = 1 - np.eye(2)[axis]
        return Look(pick(l.px, i[0]), pick(l.on, i[0]), l.lo, l.size * keep + far, l.k), Look(pick(l.px, i[1]), pick(l.on, i[1]), l.lo + far, l.size - far, l.k)

def span(sh): q = sh.flat[sh.tri].reshape(-1, 2); return q.min(0), np.maximum(np.ptp(q, axis=0), 1e-3)
def points(sh, k):
    """Places all over a flat piece, k a unit: which of a grid lie on it, and what page() of the toolbox gives a canvas: where they are, where they look, how far the next edge is"""
    lo, size = span(sh); w, h = np.maximum(np.ceil(size * k), 1).astype(int).tolist(); which, share, _ = tank.draw(np.dstack([(sh.flat[sh.tri] - lo) * k, np.ones((len(sh.tri), 3))]), w, h); on = np.nonzero(which >= 0)[0]
    t, s = sh.tri[which[on]], np.c_[share[on], 1 - share[on].sum(1)][..., None]; return (which >= 0).reshape(h, w), ((sh.at[t] * s).sum(1), (sh.normal[t] * s).sum(1), sh.edge((sh.flat[t] * s).sum(1)))
def stacked(pictures): N = len(pictures[0]); wide = lambda a: a.repeat(N // len(a), 0).repeat(N // len(a), 1); return np.dstack([pictures[0][..., :3], wide(pictures[1][..., :2]), wide(pictures[2][..., :3])]).astype(np.float32)
def look(sh, picture):
    """Taken from the picture on which it lies (sh.spot)"""
    lo, size = span(sh); o, x = sh.spot(np.array([lo, lo + (1, 0)])); k = np.linalg.norm(x - o); on, _ = points(sh, k); h, w = on.shape; u, v = np.meshgrid((np.arange(w) + .5) / k, (np.arange(h) + .5) / k); at = np.clip(sh.spot(lo + np.c_[u.ravel(), v.ravel()]), 0, len(picture) - 1).astype(int)
    return Look(picture[at[:, 1], at[:, 0]].reshape(h, w, -1), on, lo, size, k)

def held(a, r, stretched):
    """The piece a held against r, at the same place of its own units or stretched onto it. Out: for each field how far it is off, and what share of the piece it is; and how far the whole is off"""
    (h, w), to = a.on.shape, []
    for n, i in ((w, 0), (h, 1)): q = (np.arange(n) + .5) / a.k; q = q * r.size[i] / a.size[i] if stretched else q + a.lo[i] - r.lo[i]; to.append(np.clip((q * r.k).astype(int), 0, r.px.shape[1 - i] - 1))
    d = (a.px - r.px[to[1][:, None], to[0][None]]) * a.on[..., None]; cuts = [np.unique((np.arange(max(1, round(s / CELL))) * n / max(1, round(s / CELL))).astype(int)) for s, n in ((a.size[1], h), (a.size[0], w))]
    add = lambda q: np.add.reduceat(np.add.reduceat(q, cuts[0], 0), cuts[1], 1); count = add(a.on.astype(float)); n = np.maximum(count, 1)[..., None]; dark = lambda rgb: np.clip(.35 + 1.1 * rgb.mean(-1), .4, 1)              # where it is dark the eye sees smaller differences
    off = (np.abs(add(d) / n) * WEIGHT).max(-1) / dark(add(a.px[..., :3] * a.on[..., None]) / n); return off, count / max(count.sum(), 1), (np.abs(d.sum((0, 1)) / max(a.on.sum(), 1)) * WEIGHT).max() / dark(a.mean()[:3]), cuts

def best(a, all_):
    """Where on the sheet this piece looks the same: (number of the place there, stretched), what share of the piece each of its fields is and which of that is good, and whether all of it is. all_: its places, with `means`, `los`, `sizes`, `ks` as arrays"""
    ease = EASY if np.prod(a.size) < SMALL else 1; mean, hi, far = a.mean(), a.lo + a.size, None; tone = (np.abs(all_.means - mean) * WEIGHT).max(1); inside = ((all_.los <= a.lo + .15) & (all_.los + all_.sizes >= hi - .15)).all(1) & (tone < .16); ratio = a.size / all_.sizes; ratio = np.maximum(ratio, 1 / ratio).max(1); near = (ratio < 2.2) & (tone < 1.5 * ease * SHIFT); far_ = tone + .05 * np.log(ratio)
    for _, i, stretched in sorted([(far_[i], i, False) for i in np.nonzero(inside)[0]] + [(far_[i] + .01, i, True) for i in np.nonzero(near)[0]])[:TRIES]:
        off, count, shift, cuts = held(a, all_.looks[i], stretched); good = (off < ease * NEAR) * count; share = good.sum(); is_same = share > CLEAN and (count * (off > ease * FAR)).sum() < .005 and (count * off).sum() < ease * MEAN and shift < ease * SHIFT
        if far is None or is_same or share > far[0]: far = share, (i, stretched), good, count, is_same, cuts
        if is_same: break
    return far and far[1:]

class Places:
    """Places that may lie on the sheet, to be held against"""
    def __init__(p, looks): p.looks = looks; p.means, p.los, p.sizes = (np.array(q).reshape(len(looks), -1) for q in ([l.mean() for l in looks], [l.lo for l in looks], [l.size for l in looks]))

def parts(sh, a, all_, fine=1., deep=0):
    """A flat piece as [(piece, its look, place on the sheet or None)]: whole, or cut where the good fields end"""
    there = best(a, all_) if len(all_.looks) else None
    if there is None: return [(sh, a, None)]
    place, good, count, is_same, (rows, cols) = there; size = np.prod(a.size) * a.need(fine) ** 2
    if is_same: return [(sh, a, place)]
    if good.sum() * size < LEAST or deep > 4: return [(sh, a, None)]
    mixed, cut = lambda g, n: g * (1 - g / max(n, 1e-9)), None               # as a tree that decides: the cut after which both sides are most nearly all good or all bad
    for axis, starts in ((0, cols), (1, rows)):
        G, M = (np.cumsum(q.sum(axis)) for q in (good, count))
        for i in range(1, len(starts)):
            at = starts[i] / a.k
            if min(at, a.size[axis] - at) < 4: continue
            cost = mixed(G[i - 1], M[i - 1]) + mixed(G[-1] - G[i - 1], M[-1] - M[i - 1])
            if cut is None or cost < cut[0]: cut = cost, axis, int(starts[i])
    if cut is None: return [(sh, a, None)]
    _, axis, n = cut; (P, N, flat), tri = kit.parted((sh.at, np.asarray(sh.normal, float), sh.flat), sh.tri, sh.flat[:, axis] - a.lo[axis] - n / a.k); side = flat[tri].mean(1)[:, axis] > a.lo[axis] + n / a.k; out = []
    for on, l in zip((~side, side), a.cut(axis, n)):
        if on.any() and l.on.any(): out += parts(tank.Sheet(P, N, flat, tri[on], sh.edge), l, all_, fine, deep + 1)
    return out if any(p is not None for _, _, p in out) else [(sh, a, None)]


# ---------------------------------------------------------------- painting
def ready(b):
    """As kit.finish begins: what nobody can see is gone, long strips are cut up. Out: how much of the sky each place sees"""
    tank.drop_hidden(b, kit.Sky(b)); sky = kit.Sky(b)
    for p in b.pieces: p.sheets = [new for sh in p.sheets for new in (kit.shorter(sh) if p.part == 'body' else [sh])]
    return sky
def paint(b, sky, pieces, size, grey=False, glow=kit.GLOW):
    """These pieces on a picture with so many points on a side, as they lie there (sheet.spot); glow: points of the picture of what shines"""
    all_, before = b.pieces, kit.GLOW; b.pieces, tank.SIZE, kit.GLOW = pieces, size, min(glow, size)
    try: return kit.page(b, sky, grey)
    finally: b.pieces, kit.GLOW = all_, before
def part_of(p, sheets, rest, k, fine=None):
    """Some of its sheets as a piece of their own. Paint may ask for all of a piece (how long it is, whether it is the side of a window), so points on the rest of it are painted too, and forgotten."""
    new = copy.copy(p); new.sheets, new.fine = sheets, fine or p.fine; more = [np.concatenate(q) for q in zip(*(points(sh, k * p.fine)[1] for sh in rest))] if rest else []
    def whole(c):
        n = len(c.P)
        if not n: return                                                 # too narrow for a point of this picture
        if not rest: return p.paint(c)
        w = kit.Canvas(p.places[0], *(np.concatenate(q) for q in zip((c.L, c.LN, c.edge), more))); p.paint(w)
        for name, q in w.__dict__.items(): c.__dict__[name] = q[:n] if isinstance(q, np.ndarray) and len(q) == n + len(more[0]) else q
    new.paint = whole; return new
def lay(sizes, N, step_=1):
    """Where rectangles of so many points, (along, up), go on a picture of N, each as low as it goes: [(x, y, turned)], or None when they have no room. All on steps of step_"""
    high, out = np.zeros(N // step_, int), [None] * len(sizes); need = [[math.ceil((q + 2 * tank.PAD) / step_) for q in s] for s in sizes]
    for i in sorted(range(len(sizes)), key=lambda i: (-min(need[i]), -max(need[i]))):
        found = None
        for turned in (1, 0):
            w, h = need[i][::-1] if turned else need[i]
            if w > len(high): continue
            x = np.unique(np.r_[0, np.nonzero(np.diff(high))[0] + 1]); x = np.unique(np.r_[x[x + w <= len(high)], len(high) - w]); y = np.array([high[a:a + w].max() for a in x]); j = np.argmin(y); found = min(found or (1e9,), (y[j] + h, x[j], y[j], w, turned))
        if found is None or found[0] > len(high): return None
        top, x, y, w, turned = found; high[x:x + w] = top; out[i] = int(x) * step_, int(y) * step_, turned
    return out
def spot(lo, x, y, k, turned): return lambda q: (q - lo)[:, ::-1 if turned else 1] * k + (x, y)
def laid(b):
    """All its pieces onto a picture of tank.SIZE, as large as they fit. Out: points a unit"""
    rows = [(sh, *span(sh), p.fine) for p in b.pieces for sh in p.sheets]; at = lambda k: lay([size * fine * k for _, _, size, fine in rows], tank.SIZE); lo, hi = .2, 80.
    for _ in range(13): m = math.sqrt(lo * hi); lo, hi = (m, hi) if at(m) else (lo, m)
    if not (where := at(lo)): raise ValueError(f'{len(rows)} pieces have no room on a picture of {tank.SIZE} points')
    for (sh, least, _, fine), (x, y, turned) in zip(rows, where): sh.spot = spot(least, x + tank.PAD, y + tank.PAD, lo * fine, turned)
    return lo

def seen(b):
    """The house painted whole, so sharp that one can tell its pieces from others. Out: the sky over it, the picture"""
    sky = ready(b)
    for p in b.pieces: p.fine = max(p.fine, OFTEN) if len(p.places) > 3 else p.fine
    tank.SIZE = 32 * math.ceil(math.sqrt(1.15 * sum(np.prod(span(sh)[1] * p.fine * SEEN + 2 * tank.PAD) for p in b.pieces for sh in p.sheets)) / 32); laid(b); rough = copy.copy(sky); rough.of = functools.partial(sky.of, n=45)          # half as many directions do for comparing
    return sky, stacked(paint(b, rough, b.pieces, tank.SIZE, glow=tank.SIZE // 2))
def house(b, size, sheet=None, grey=False):
    """What kit.write takes, [(its pieces, its pictures)]: of its own, and behind it, if it has something of the sheet, of that. size: points of its picture if it has all on it; with a sheet its own has half as many, a quarter of the room, and more only where it would be too soft (SOFT)"""
    if sheet is None or grey: sky = ready(b); tank.SIZE = size; laid(b); return [(tank.meshes(b), paint(b, sky, b.pieces, size, grey))]
    (sky, all_), own, theirs, made = seen(b), [], [], []
    for p in b.pieces:
        mine, shared, need = [], [], 0.
        for sh in p.sheets:
            for part, l, place in parts(sh, look(sh, all_), sheet.places, p.fine):
                if place is None: mine.append(part); need = max(need, l.enough()); continue
                part.spot = sheet.spot(l, *place); shared.append(part)
        if mine: own.append((p, mine, shared, need))
        if shared: new = copy.copy(p); new.sheets = shared; theirs.append(new)
    if own:
        wide, tank.PAD, tank.SIZE = tank.PAD, 1, size // 2 if theirs else size    # a point here is as large as two there
        b.pieces = [part_of(p, mine, [], 1) for p, mine, *_ in own]; k = laid(b); b.pieces = [part_of(p, mine, shared, k, min(p.fine, need / k)) for p, mine, shared, need in own]          # what is plain gives its room to the others
        while (sharp := laid(b)) < SOFT and tank.SIZE < size * 3 // 4: tank.SIZE += 32
        b.sharp = sharp
        made.append((tank.meshes(b), (*(q := paint(b, sky, b.pieces, tank.SIZE, glow=tank.SIZE // 2))[:2], q[2] * (q[2].max() > .1)))); tank.PAD = wide
    mine, b.pieces, tank.SIZE = b.pieces if own else [], theirs, POINTS; theirs and made.append((tank.meshes(b), [np.full((2, 2, 4), .5)] * 2 + [np.full((2, 2, 3), .5)])); b.pieces, b.own = mine + theirs, len(mine); return made


# ---------------------------------------------------------------- the sheet
class TownSheet:
    """The sheet as it lies in a folder. rows: for each place its corner and size in units of the piece, its corner in points, points a unit, whether it lies turned"""
    def __init__(s, folder, family):
        from PIL import Image
        top = json.load(open(f'{folder}/{family}.json')); s.name, s.rows = top['name'], top['places']; s.pictures = [np.asarray(Image.open(f'{folder}/{s.name}{n}.webp').convert('RGB')).astype(np.float32)[::-1] / 255 for n in NAMES]; all_ = stacked(s.pictures); small = all_.reshape(POINTS // 2, 2, POINTS // 2, 2, -1).mean((1, 3)); looks = []
        for lu, lv, w, h, x, y, k, turned in s.rows:
            source, f = (small, 2) if k > 7 else (all_, 1); kk = k / f; n, m = (max(1, math.ceil(q * kk)) for q in (w, h)); i, j = np.meshgrid((np.arange(n) + .5) / kk, (np.arange(m) + .5) / kk); at = (np.stack([j, i] if turned else [i, j], -1) * k + (x, y)) / f; at = np.clip(at, 0, len(source) - 1).astype(int); looks.append(Look(source[at[..., 1], at[..., 0]], None, (lu, lv), (w, h), kk))
        s.places = Places(looks)
    def spot(s, l, i, stretched):
        """f(places of a piece with the look l) -> points of the sheet"""
        lu, lv, w, h, *at = s.rows[i]; there = spot((0, 0), *at); return lambda q: there((q - l.lo) * (w, h) / l.size if stretched else q - (lu, lv))

def survey(job):
    """All flat pieces of a house with their looks: [(number of the piece, of its sheet, how fine, at how many places, its look)]."""
    make, name = job; b = make(); all_, out = seen(b)[1], []
    for i, p in enumerate(b.pieces):
        for j, sh in enumerate(p.sheets): l = look(sh, all_); l.px = l.px.astype(np.float16); out.append((i, j, p.fine, len(p.places), l))
    return name, out
def chosen(found):
    """What goes onto the sheet: [(house, piece, sheet, fine, its look)]. Each piece of every house is held against those before it, the largest first; what has the same look needs one place. What saves most for its room comes first, as long as all of it is sharp; a whole house counts twice, since all stand whole when a match begins, and a window that it has thirty times more than a wall, and what shines at night most."""
    rows = sorted(((name, *q) for name, all_ in found for q in all_), key=lambda r: -np.prod(r[5].size) * r[3] ** 2); first, looks, places = [], [], None
    for name, i, j, fine, places_, l in rows:
        l.px = l.px.astype(np.float32); size = np.prod(l.size) * l.need(fine) ** 2; weight = (2 if name[1] == 'whole' else 1) * math.sqrt(places_) * (3 if l.px[..., 5:].max() > .2 else 1); there = best(l, places) if looks else None
        if there: (n, _), good, _, is_same, _ = there; share = good.sum(); first[n][5] += size * (1 if is_same else share if share * size > LEAST else 0) * weight
        if there and is_same: continue
        first.append([name, i, j, l.need(fine), l, 0.]); looks.append(Look(l.px, None, l.lo, l.size, l.k)); places = grown(places, looks)
    room = lambda r: np.prod(r[4].size * r[3] + 7 / SHARP[0]); rows = sorted((r for r in first if r[5] > 0), key=lambda r: -r[5] / room(r)); left, out = (POINTS / SHARP[0]) ** 2 * .9, []
    for r in rows:
        if r[5] > .5 * room(r) and room(r) < left: out.append(r); left -= room(r)
    most = sum(map(room, rows)) / (POINTS / SHARP[0]) ** 2; print(f'{sum(len(q) for _, q in found)} pieces, {len(first)} looks, {len(rows)} of them more than once, {len(out)} on the sheet (all of them would fill {most:.1f} sheets)'); return out
def grown(places, looks):
    if places is None: return Places(looks)
    l = looks[-1]; places.means, places.los, places.sizes = (np.r_[q, [new]] for q, new in ((places.means, l.mean()), (places.los, l.lo), (places.sizes, l.size))); return places
def painted(job):
    """These of its pieces, [(piece, sheet, where the sheet has it)], as they come onto the sheet: their rectangles out of each picture"""
    make, rows = job; b = make(); sky = ready(b); pieces = []
    for i in sorted({r[0] for r in rows}):
        p, mine = b.pieces[i], {r[1]: r[2] for r in rows if r[0] == i}
        for j, (lu, lv, w, h, *at) in mine.items(): p.sheets[j].spot = spot((lu, lv), *at)
        pieces.append(part_of(p, [p.sheets[j] for j in mine], [sh for j, sh in enumerate(p.sheets) if j not in mine], next(iter(mine.values()))[6] / p.fine))
    pictures = paint(b, sky, pieces, POINTS); out = []
    for _, _, (_, _, w, h, x, y, k, turned) in rows: box = [(int(a) - tank.PAD, STEP * math.ceil((s * k + 2 * tank.PAD) / STEP)) for a, s in zip((x, y), (h, w) if turned else (w, h))]; out.append([(box, a[tuple(slice(o * len(a) // POINTS, (o + n) * len(a) // POINTS) for o, n in box[::-1])]) for a in pictures])
    return out

def sheet(family, folder, jobs, workers):
    """jobs: {name: f() -> the house} of all houses in all states"""
    start = time.time()
    with Pool(workers) as pool:
        found = pool.map(survey, [(make, name) for name, make in jobs.items()], chunksize=1); print(f'{time.time() - start:.0f} s: all painted', flush=True); out = chosen(found); print(f'{time.time() - start:.0f} s: chosen', flush=True); k = SHARP[1]; sizes = lambda: [r[4].size * r[3] * k for r in out]
        while (where := lay(sizes(), POINTS, STEP)) is None: k *= .97
        rows = {}; places = []
        for r, (x, y, turned) in zip(out, where): name, i, j, fine, l, _ = r; place = [*(round(float(q), 4) for q in (*l.lo, *l.size)), x + tank.PAD, y + tank.PAD, round(float(k * fine), 4), turned]; places.append(place); rows.setdefault(name, []).append((i, j, place))
        pictures = [np.zeros((n, n, 3)) for n in (POINTS, POINTS // 2, POINTS // 4)]; pictures[0][:] = .4, .36, .32; pictures[1][:] = 0, .85, 0
        for done in pool.imap_unordered(painted, [(jobs[name], r) for name, r in rows.items()]):
            for piece in done:
                for to, (box, a) in zip(pictures, piece): (x, w), (y, h) = ((o * len(to) // POINTS, n * len(to) // POINTS) for o, n in box); to[y:y + h, x:x + w] = a[..., :3]
    from PIL import Image
    os.makedirs(folder, exist_ok=True)
    files = [io.BytesIO() for _ in NAMES]; [Image.fromarray(np.rint(np.clip(a, 0, 1) * 255).astype(np.uint8)[::-1]).save(f, 'WEBP', quality=quality, method=6) for a, f, quality in zip(pictures, files, (88, 80, 85))]
    name = f'{family}-{hashlib.sha256(b"".join(f.getvalue() for f in files)).hexdigest()[:4]}'             # a house made on another sheet would have its neighbour's windows here, so each sheet has a name of its own
    for f, n in zip(files, NAMES): open(f'{folder}/{name}{n}.webp', 'wb').write(f.getvalue())
    json.dump(dict(name=name, places=places), open(f'{folder}/{family}.json', 'w'), separators=(',', ':')); print(f'the sheet of {family}: {k:.1f} points a unit, {100 * sum(np.prod(s + 2 * tank.PAD) for s in sizes()) / POINTS ** 2:.0f} % full,', *(f'{len(f.getvalue()) / 1000:.0f} KB' for f in files), f'{time.time() - start:.0f} s', flush=True)


# ---------------------------------------------------------------- the file
def small(path, sheet=None):
    """What kit.write has written, a sixth smaller: places as whole numbers of two bytes, a thousandth of a unit apart or so. sheet: the name of the town's; the last material gets its pictures from there and has nothing of an army's colour."""
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top, old, new = json.loads(f[20:20 + n]), f[28 + n:], bytearray()
    if sheet:
        m = top['materials'][-1]; m['name'] = sheet; base = m['pbrMetallicRoughness']
        for name, texture in zip(NAMES, (base['baseColorTexture'], base['metallicRoughnessTexture'], m['emissiveTexture'])): top['images'][top['textures'][texture['index']]['extensions']['EXT_texture_webp']['source']] = dict(uri=f'{sheet}{name}.webp', mimeType='image/webp')
    short = {}
    for node in top['nodes']:                                            # each has a mesh of its own
        if 'mesh' in node and 'skin' not in node: a = top['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']; most = max(map(abs, top['accessors'][a]['min'] + top['accessors'][a]['max'])); short[top['accessors'][a]['bufferView']] = a, most; node['scale'] = [most] * 3
    used = {q['bufferView'] for q in (*top['accessors'], *top['images']) if 'bufferView' in q}; number, views = {}, []
    for i, v in enumerate(top['bufferViews']):
        if i not in used: continue
        q = old[v['byteOffset']:v['byteOffset'] + v['byteLength']]
        if i in short: a, most = short[i]; P = np.rint(np.frombuffer(q, '<f4').reshape(-1, 3) / most * 32767).astype('<i2'); q = np.c_[P, P[:, :1] * 0].tobytes(); v['byteStride'] = 8; top['accessors'][a] |= dict(componentType=5122, normalized=True, min=(P.min(0) / 32767).tolist(), max=(P.max(0) / 32767).tolist())
        number[i] = len(views); views.append(v | dict(byteOffset=len(new), byteLength=len(q))); new += q + bytes(-len(q) % 4)
    for q in (*top['accessors'], *top['images']):
        if 'bufferView' in q: q['bufferView'] = number[q['bufferView']]
    top['bufferViews'], top['buffers'] = views, [dict(byteLength=len(new))]; text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(new)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(new), b'BIN\0') + new)
