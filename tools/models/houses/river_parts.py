# What the poor houses at the water have in common: names of their models, roofs of corrugated sheets laid one over the other, old boards, decks, piles, windows, things of fishermen, what breaks and burns. On top of the toolbox for buildings (docs/buildings.md), whose words hold here too.
#
# Roofs, decks and heaps are made of single sheets and boards. So a hit roof has sheets missing and a broken deck has boards missing, and nothing has to be cut.
import functools, itertools
from buildings import kit
from buildings.kit import *
from houses import town

# Those of which the game has forms with snow have files of their own for winter: a dark roof that shall be white in snow would be as pale as the beach in summer, and no sand lies on these houses in the game
_FOUR, _WINTER = ' whole damaged ruin rubble', ' winter winter_damaged winter_ruin winter_rubble'
# When soldiers go in, the windows of the three houses are nailed up with planks and shots have torn holes in roof and walls: one sees from above that somebody is in there. These are files of their own, too
_MANNED, MANNED = ' manned manned_damaged winter_manned winter_manned_damaged', ('cbnshack', 'cbnriverho', 'cbnriverh2')
HOUSES = {**dict.fromkeys(('cbnboatdoc', 'cbnboatdo2'), 'river_docks' + _FOUR + _WINTER), **dict.fromkeys(MANNED, 'river_houses' + _FOUR + _WINTER + _MANNED), 'cbnspypost': 'spy_post' + _FOUR, **dict.fromkeys(('pmouthouse01', 'pmouthouse02'), 'outhouses whole damaged ruin')}      # which program makes which house, and in which states (make.py)
REDWOOD, GREYWOOD, OCHRE, DARKWOOD, TAR = rgb(118, 72, 44), rgb(138, 130, 116), rgb(146, 106, 62), rgb(86, 62, 44), rgb(58, 46, 38)
TIN, RUSTY, MOSS = rgb(200, 192, 176), rgb(134, 80, 52), rgb(92, 96, 62)
STONES = rgb(104, 100, 94), rgb(48, 45, 43), rgb(70, 62, 54), rgb(164, 156, 142), rgb(36, 33, 32), rgb(72, 82, 90), rgb(56, 46, 38)          # what lies about when walls of boards, tin and mortar have burnt: grey, pale, a little blue
EVENING = rgb(255, 232, 160)                                              # the light in their windows
COAL, CHAR, BED, VOID = rgb(30, 27, 25), rgb(56, 46, 39), rgb(26, 22, 19), rgb(8, 7, 7)
LETTER = {'whole': '', 'damaged': 'd', 'ruin': 'e', 'rubble': 'r'}
SOLDIERS = ['POLE', 'FLAGPOLE', 'BARRICADE', 'BARRICADE01', 'HOUSECOLOR01', 'HOUSECOLOR02', 'HOUSECOLOR03', 'HOUSECOLOR04', 'SNDBG1', 'SNDBG2', *(f'SNDBG{i:02}' for i in range(2, 9))]      # what soldiers bring with them stays the game's: flag, sandbags, strip of colour; their wire is no solid part and stays by itself
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

def names(house, state, winter=False, manned=False):
    """The game's models in whose place one state stands: by day and by night, or in winter in snow, by day and by night; whole and hit ones also with soldiers in them"""
    held = ('',) if state not in ('whole', 'damaged') else ('', 'g') if house not in MANNED else ('g',) if manned else ('',)
    return ['_'.join(filter(None, (house, LETTER[state] + w + g))) for g in held for w in (('s', 'sn') if winter else ('', 'n'))]


# ---------------------------------------------------------------- the toolbox, for small pictures and for rows of windows (as stan_parts.py has them)
def triangles(outline, holes=()):
    """As the toolbox's, for walls with openings in line: a cut that begins at the wrong side of an older one lays the wall over a window."""
    loops = [flatly(outline)] + [flatly(h) for h in holes]; loops = [q if (turning(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(loops)]; whole = np.concatenate(loops); q = whole + np.random.default_rng(1).uniform(-.004, .004, whole.shape)
    first = np.cumsum([0] + [len(l) for l in loops]); ring, *left = [list(range(a, b)) for a, b in zip(first, first[1:])]; cross = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0]); left.sort(key=lambda r: -q[r, 0].max())
    def within(r, i, to): p, c, n = q[r[i - 1]], q[r[i]], q[r[(i + 1) % len(r)]]; a, b = cross(p, c, to) > 0, cross(c, n, to) > 0; return a and b if cross(p, c, n) > 0 else a or b
    while left:
        hole = left.pop(0); every = [ring, hole, *left]; a = np.array([x for r in every for x in r]); b = np.array([x for r in every for x in r[1:] + r[:1]])
        for k in np.argsort(np.linalg.norm(q[ring][:, None] - q[hole][None], axis=-1), axis=None):
            i, j = divmod(k, len(hole)); u, v = q[ring[i]], q[hole[j]]; free = (a != ring[i]) & (b != ring[i]) & (a != hole[j]) & (b != hole[j])
            if within(ring, i, v) and within(hole, j, u) and not (free & (cross(u, v, q[a]) * cross(u, v, q[b]) < 0) & (cross(q[a], q[b], u) * cross(q[a], q[b], v) < 0)).any(): break
        ring = ring[:i + 1] + hole[j:] + hole[:j + 1] + ring[i:]
    tri, at = [], 0
    while len(ring) > 3:
        for k in range(len(ring)):
            i = (at + k) % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1)); p = q[[x for x in ring if x not in (a, b, c)]]
            if cross(q[a], q[b], q[c]) > 0 and not ((cross(q[a], q[b], p) >= 0) & (cross(q[b], q[c], p) >= 0) & (cross(q[c], q[a], p) >= 0)).any(): break
        else: i = at % len(ring); a, b, c = (ring[(i + n) % len(ring)] for n in (-1, 0, 1))
        tri.append((a, b, c)); ring.pop(i); at = i + 1
    return whole, np.array(tri + [tuple(ring)])
def panel(M, outline, holes=()): q, tri = triangles(outline, holes); at = np.c_[q, 0 * q[:, :1]] @ M[:3, :3].T + M[:3, 3]; return Sheet(at, np.broadcast_to(M[:3, 2], at.shape), q, tri, ways([outline, *holes]))

def pack(v, top=0):
    """Each piece goes where what lies there already is lowest: rows leave a third of a small picture empty"""
    N, P = tank.SIZE, 2; items = [(p, sh, sh.flat[sh.tri].reshape(-1, 2).min(0), np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine) for p in v.pieces for sh in p.sheets]; order = sorted(range(len(items)), key=lambda i: (-min(items[i][3]), -max(items[i][3])))
    def fit(k):
        high, out = np.zeros(N, int), {}
        for i in order:
            long, short = (math.ceil(f(items[i][3]) * k) + 2 * P for f in (max, min)); best = None
            for turn, (w, h) in enumerate(((long, short), (short, long))):
                if w > N: continue
                y = np.lib.stride_tricks.sliding_window_view(high, w).max(1); x = int(np.argmin(y))
                if y[x] + h <= N and (best is None or y[x] + h < best[0]): best = y[x] + h, x, int(y[x]), w, turn
            if best is None: return None
            t, x, y, w, turn = best; high[x:x + w] = t; out[i] = x + P, y + P, turn
        return out
    lo, hi = .5, 60.
    for _ in range(12): m = math.sqrt(lo * hi); lo, hi = (m, hi) if fit(m) else (lo, m)
    where = fit(lo); print(f'picture: {lo:.1f} points a unit')
    for i, (p, sh, least, size) in enumerate(items): x, y, turn = where[i]; sh.spot = lambda q, o=V(x, y), least=least, k=lo * p.fine, lying=(size[1] >= size[0]) != bool(turn): o + (q - least)[:, ::-1 if lying else 1] * k
kit.triangles, tank.pack = triangles, pack

def look(sh, picture, plain=town.look, count=itertools.count(5)):
    """What has the army's colour stays on the house's own picture: the town's knows nothing of armies, so such a piece looks like no other to town.py"""
    l = plain(sh, picture)
    if getattr(sh, 'army', False): l.px = l.px.copy(); l.px[..., 5:] += next(count)
    return l
town.look = look

def lying(c, a, plain=kit.lying):
    """Where a paint says itself how much snow lies (c.snow, 0 none, above .5 closed) no edge and no joint is bare: it lies across them, or a deck of boards is striped like a zebra"""
    return plain(c, a) if getattr(c, 'snow', None) is None else np.clip(c.snow * step(.1, .4, a), 0, 1)
kit.lying = lying


# ---------------------------------------------------------------- shapes
def plane(pts):
    """The plane of a slope: X along its first side, Y up it, Z outwards; and its corners in it. They go round against the clock for who looks at it from outside, the eave first"""
    P = np.array(pts, float); x = unit(P[1] - P[0]); z = unit(area(P - P[0])); M = np.eye(4); M[:3, :3] = np.stack([x, np.cross(z, x), z], 1); M[:3, 3] = P[0]; return M, (P - P[0]) @ M[:3, :2]
def board(long, wide, thick):
    """One board, lying, its middle above at 0: 10 triangles, its edges round in the light"""
    w = .1; ring = flatly([(-1, -1), (1, -1), (1, 1), (-1, 1)]); top, low = ring * (long / 2 - w, wide / 2 - w), ring * (long / 2, wide / 2); out = np.c_[ring / math.sqrt(2), 0 * ring[:, :1]]; j, m = np.arange(4), np.roll(np.arange(4), -1)
    return [Sheet(np.r_[np.c_[top, np.zeros(4)], np.c_[low, np.full(4, -thick)]], np.r_[unit(out * .30 + (0, 0, 1)), unit(out + (0, 0, .15))], np.r_[top, top + ring * (thick + w)], np.r_[[(0, 1, 2), (0, 2, 3)], np.c_[j, 4 + j, 4 + m], np.c_[j, 4 + m, m]], ways([top]))]
def waves(wide, long, n=4, high=.24, lap=.0, curl=0., rows=1):
    """One sheet with n waves from its lower edge (Y 0) up. curl: so much its lower end is bent up"""
    t = np.linspace(0, n, 4 * n + 1); x = (t / n - .5) * wide; k = 2 * np.pi * n / wide; y = np.linspace(0, long, rows + 1); up = curl * np.clip(1 - y / (long * .6), 0, 1) ** 2; z = high * np.cos(k * x); at = np.stack([np.c_[x, np.full(len(x), v), z + u] for v, u in zip(y, up)]); no = np.broadcast_to(unit(np.c_[high * k * np.sin(k * x), 0 * x, 0 * x + 1]), at.shape)
    sh = grid(at, no); sh.edge = lambda q, L=sh.flat[:, 0].max(): np.minimum(q[:, 0], L - q[:, 0]); return [sh]
def sunless(sh, down=V(0, -.66, .75)):
    """A black hole in a wall (its picture's Y goes up): its normals look down, or the drawing lays a grey film of sky on it, and what is painted black is grey from where one plays"""
    sh.normal = np.broadcast_to(down, sh.at.shape).astype(float); return sh
def sunlit(sheets, up=.9):
    """What hangs or stands upright in colours that one is to see from above: its normals look half to the sky, or on the side away from the sun red and white are brown and grey"""
    for sh in sheets: n = np.asarray(sh.normal, float); sh.normal = unit(n + np.where(np.abs(n[:, 2:]) < .6, V(0, 0, up), 0))
    return sheets
def racked(x, y, z=0., turn=0.):
    """A house that leans: so much further ahead and to the left for each unit that it is higher, from the height z on, and turned a little"""
    M = np.eye(4); M[:2, 2] = x, y; M[:2, 3] = -x * z, -y * z; return put((0, 0, 0), about('z', turn)) @ M

class House(Building):
    """loose: parts of the game's model that are not solid and go all the same, a text with commas. fires: (x, y, z, radius) where it has burnt; tongues: (x, y, height, half its width, how high up it ends) of openings out of which the fire has come: soot above them and the wall clear between; singed: how black the rest of it is, 0 to 1, when it is hit, in ruins, as rubble: little, or all of a house is one tone. b.pools, before what stands there: (x, y, z, radius, how bright) where by night the light of a lamp lies on the boards.
    sooty: how black its roof of sheets gets there. winter: the file for snow. bare: how much less sand, and in winter snow, stays on it, 1 none"""
    pools, winter, manned, grain = (), False, False, (V(.17, .17, .17), .9); ridged = (90, 99)          # ridged: between these heights the snow on a roof ends; grain: how soot is drawn out along x, y, z (small numbers: far), and how ragged it ends
    def __init__(b, house, state, coat, loose='', fires=(), points=512, singed=None, tongues=(), bare=None, sooty=1., **look):
        super().__init__(coat, state, [q for q in loose.split(',') if q] + [f'DAMAGE BITS{i:02}' for i in range(3, 9)] * (state != 'whole'), keep=SOLDIERS if state in ('whole', 'damaged') and (b.manned or house not in MANNED) else ()); b.replaces, b.points, b.fires, b.tongues = names(house, state, b.winter, b.manned), points * (2 if state in ('damaged', 'ruin') and points == 512 else 1), list(fires), list(tongues); b.sooty = sooty          # soot is nowhere the same twice: a hit house needs a larger picture of its own
        b.look |= dict(rim=.10, dusty=.22, dusthigh=4., dust=rgb(118, 102, 78), deep=.44, bright=1.) | look; b.singed = dict(zip(('damaged', 'ruin', 'rubble'), singed or (.3, .6, .7))).get(state, 0.); b.cleared = bare if bare is not None else 1. if not b.winter else .06 if state == 'whole' else .22          # in winter, too, the roof shows through
    def add(b, sheets, paint=None, at=None, both=False, fine=1.):
        """As of the toolbox; what stands near a fire is black, and all the rest of a hit house is a little singed. Old boards burn to coal with a brown edge, sheets of tin only go dark and rusty; and one still sees what is below the soot, or a burnt front is one smudge from where one plays. Where it has burnt no snow lies."""
        coat = b.painter(paint)
        def burnt(c):
            coat(c)
            if getattr(c, 'burnt_out', False): return                    # black as it is: soot on it would only make it brown
            tin = getattr(c, 'tin', False); coal, char, much = (rgb(13, 12, 12), rgb(48, 38, 32), 1.1 * b.sooty) if tin else (COAL, CHAR, 1.); c.lies -= b.cleared; snow, before = getattr(c, 'snow', None) if b.winter else None, c.lies.copy()
            if b.winter and tin and snow is None: snow = (.52 if b.state == 'whole' else .28) + .55 * (cloud(np.c_[c.a * .55, c.b * .035, c.a * 0], 1., 23, 3) - .5) - .34 * step(*b.ridged, c.z)          # closed above .5 and nothing below .1: so the roof shows through in streaks, most near the ridge
            if b.singed: k = b.singed * step(.44, .68, cloud(c.P, .08, 51, 3)); c.col = mix(c.col, c.col * .40 + char * .16, .9 * much * k); c.lies -= .6 * k; c.glow = c.glow * (b.state == 'damaged')
            if b.fires:
                wild = b.grain[1] * (cloud(c.P * b.grain[0], 1., 31, 3) - .5)
                for x, y, z, r in b.fires: k = step(1.15, .4, np.linalg.norm(c.P - V(x, y, z), axis=1) / r + wild); c.col = mix(c.col, c.col * .34 + char * .22, .95 * much * step(0, .4, k)); c.lay(np.minimum(.80 * much * step(.30, .8, k) * (1.15 if tin else 1), .97), coal * (1 + .7 * cloud(c.P, .5, 33, 2))[:, None]); c.lies -= (.34 if b.winter and tin else .8) * step(0, .8, k); c.glow = c.glow * (1 - step(.2, .5, k))[:, None]; c.bare = np.maximum(c.bare, k); c.rough = np.maximum(c.rough, k)
            if b.tongues: tongued(c, b.tongues)
            c.snow = None if snow is None else snow + .7 * (c.lies - before)
            for x, y, z, r, *most in b.pools: c.glow = c.glow + LAMP * ((most or [.44])[0] * step(1., .45, np.hypot(c.x - x, c.y - y) / r) * (c.N[:, 2] > .5) * (np.abs(c.z - z) < 1.5))[:, None] * (c.col / .45)
        super().add(sheets, burnt, at, both, fine); b.pieces[-1].army = getattr(paint, 'army', False)
    def share(b, sheets, paint, places, **k):
        """One picture for all places that no fire has reached and no lamp shines on"""
        at = np.concatenate([sh.at for sh in sheets]); mid, half = (at.min(0) + at.max(0)) / 2, np.linalg.norm(np.ptp(at, axis=0)) / 2; near = [any(np.linalg.norm(v_lean(b.lean @ M, mid[None])[0] - V(x, y, z)) < 1.4 * r + half * .7 for x, y, z, r in [*b.fires, *((x, y, z, r * .62) for x, y, z, r, *_ in b.pools), *((x, y, (z + up) / 2, w + .2 * (up - z)) for x, y, z, w, up in b.tongues)]) for M in places]
        for group in [[M for M, on in zip(places, near) if not on]] + [[M] for M, on in zip(places, near) if on]: group and b.add([Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets], paint, group, **k)
    def bend(b, since, f):
        """What was built since then (`b.now()`) gives way: f takes places to where they come to lie. Nothing is cut and no corner is new, so roofs of sheets and decks of boards sag for nothing"""
        def moved(sh, M):
            P = v_lean(M, sh.at); Q = f(P); N = np.asarray(sh.normal, float) @ M[:3, :3].T; J = np.stack([(f(P + e) - Q) / .05 for e in np.eye(3) * .05], -1); N = unit(np.einsum('nij,nj->ni', np.linalg.inv(J + np.eye(3) * 1e-4).transpose(0, 2, 1), N)); return Sheet(Q, N, sh.flat, sh.tri, sh.edge)
        def was(Q):
            """Where a place lay before, so that its paint is the one it had: a sheet of tin that hangs lower is no furrow"""
            P = Q.copy()
            for _ in range(14): P = Q - (f(P) - P)
            return np.where(np.abs(f(P) - Q).max(1, keepdims=True) < .25, P, Q)
        made = []
        for p in b.pieces[since[0]:]:
            stay = []
            for M in p.places:
                P = np.concatenate([v_lean(M, sh.at) for sh in p.sheets])
                if np.abs(f(P) - P).max() < .04: stay.append(M); continue
                new = copy.copy(p); new.places = [np.eye(4)]; new.sheets = [moved(sh, M) for sh in p.sheets]; own = p.paint
                def painted(c, own=own, back=np.linalg.inv(M), M=M): c.L, c.LN = v_lean(back, was(c.P)), c.N @ M[:3, :3]; c.a, c.b, c.c = c.L.T; own(c)
                new.paint = painted; made.append(new)
            if stay: p.places = stay; made.append(p)
        b.pieces[since[0]:] = made; b.cast[since[1]:] = [[moved(sh, np.eye(4)) for sh in body] for body in b.cast[since[1]:]]

    def settle(b):
        """The last word of each house. Pieces that are alike have one picture, with the shade of the first place at which they stand: let that be one on which nothing throws a shade, or each board of a deck has the print of the same post"""
        for p in b.pieces:
            for sh in p.sheets: sh.army = p.army
        many = [p for p in b.pieces if len(p.places) > 1]; spots = [(p, M, sh) for p in many for M in p.places for sh in p.sheets[:1]]
        if spots:
            pick = lambda sh: np.linspace(0, len(sh.at) - 1, 6).astype(int); at = np.concatenate([v_lean(M, sh.at[pick(sh)]) for _, M, sh in spots]); no = np.concatenate([unit(sh.normal[pick(sh)] @ M[:3, :3].T) for _, M, sh in spots]); free = kit.Sky(b).of(at, no, False, 30, reach=b.look['reach']).reshape(len(spots), 6).sum(1); i = 0
            for p in many: n = len(p.places); p.places = [p.places[k] for k in np.argsort(-free[i:i + n], kind='stable')]; i += n
        return b

    # ---- boards and piles
    def boards(b, items, wide=2., thick=.45, tones=None, **k):
        """Single boards, each (its middle above, how long, turns): those of like length and tone share their picture"""
        tones = tones or (plank(REDWOOD),); by = {}; [by.setdefault((round(l * 2) / 2, i % len(tones)), []).append(put(at, turned(*turns))) for i, (at, l, *turns) in enumerate(items)]
        for (l, i), places in by.items(): b.share(board(l, wide, thick), tones[i], places, **{'fine': 1., **k})
    def deck(b, x, y, z, wide=2.1, tones=None, holes=(), over=.35, thick=.5, seed=1, at=None, bed=True, left=1., snow=.42, **k):
        """A way of boards that lie across it, along Y from y[0] to y[1]; at: all of it moved so. holes: (x, y, radius) where boards are broken. left: so much of it is left at all, single boards and pairs, some of them broken off. snow: how much of it lies there in winter, in patches that run on from board to board. Below it lies the dark, so that one does not see between them"""
        M = np.eye(4) if at is None else at; g = np.random.default_rng(seed); n = max(1, round((y[1] - y[0]) / wide)); w = (y[1] - y[0]) / n; items = []
        for i in range(n):
            v = y[0] + (i + .5) * w; a, e = x[0] - g.uniform(0, over), x[1] + g.uniform(0, over); parts_ = [(a, e)]
            if b.winter: parts_ = [(a, e)] = [(x[0] - over / 2, x[1] + over / 2)]
            if left < 1:
                there = g.uniform() < (.62 if there else left * .8) if i else True
                if not there: continue
                if g.uniform() < .6: q = g.uniform(.3, .8); parts_ = [(a, a + (e - a) * q) if g.uniform() < .5 else (e - (e - a) * q, e)]
            for hx, hy, r in holes:
                half = r ** 2 - (v - hy) ** 2
                if half > 0: c, d = hx - math.sqrt(half) * g.uniform(.6, 1.2), hx + math.sqrt(half) * g.uniform(.6, 1.2); parts_ = [p for s, t in parts_ for p in ((s, min(t, c)), (max(s, d), t)) if p[1] - p[0] > 1.]
            for s, t in parts_: cut = t - s < e - a - .1; items.append((i, put(((s + t) / 2, v, z + g.uniform(.06, .2))), t - s, ('x', g.uniform(-1.6, 1.6)), ('y', g.uniform(-4, 4) * cut), ('z', g.uniform(-.8, .8) * (1 + 2 * cut))))
        by = {}; tones = tones or (plank(REDWOOD),)
        for k_, (i, T, l, *turns) in enumerate(items): by.setdefault((round(l * 2) / 2, i % ROWS if b.winter else k_ * 2 % 3 % len(tones)), []).append(M @ T @ put((0, 0, 0), turned(*turns)))
        for (l, i), places in by.items(): b.share(board(l, w + .03, thick), snowed(tones[i % len(tones)], i, w, snow) if b.winter else tones[i], places, **{'fine': 1., **k})
        if bed: b.add([panel(put((0, 0, z - thick - .2)), box(x[0] + .5, x[1] - .5, y[0] + .2, y[1] - .2), [ragged(hx, hy, r * .8, 3, 9) for hx, hy, r in holes if r > 2.5 and x[0] + r * .8 < hx - .6 and hx + .6 < x[1] - r * .8])], lambda c: (c.lay(c.all, BED), np.subtract(c.lies, 1, out=c.lies)), M, fine=.3)
    def piles(b, spots, r=.95, paint=None, cols=7, **k):
        """Round piles, each (x, y, from, to) or (x, y, from, to, so much its head stands ahead, and to the left), their heads cut flat"""
        by = {}; [by.setdefault(round(math.dist((x, y, z0), (x + sum(d[:1]), y + sum(d[1:2]), z1)) * 2) / 2, []).append(along((x, y, z0), (x + sum(d[:1]), y + sum(d[1:2]), z1))) for x, y, z0, z1, *d in spots]
        for l, places in by.items(): b.share(lathe([(0, r * 1.04), (l, r * .93), (l, 0)], cols, .22), paint or pile(), places, **{'fine': .8, **k})
    def beams(b, ends, size=.9, paint=None, **k):
        """Square timbers from (x, y, z) to (x, y, z); long ones of a hit house in pieces, so that they can bend"""
        ends = [(V(*a) + (V(*e) - V(*a)) * i / n, V(*a) + (V(*e) - V(*a)) * (i + 1) / n) for a, e in ends for n in [max(1, round(math.dist(a, e) / 7)) if b.hurt else 1] for i in range(n)]; by = {}; [by.setdefault(round(math.dist(a, e) * 2) / 2, []).append(along(a, e)) for a, e in ends]; s = size / 2
        for l, places in by.items(): b.share(solid([[(x, y, z) for y, z in ((-s, -s), (s, -s), (s, s), (-s, s))] for x in (0, l)], 0), paint or plank(DARKWOOD), places, **{'fine': .6, **k})

    # ---- walls
    def side(b, a, e, top, low=0., openings=(), paint=None, bites=(), inside=None, thick=.5, seed=1, fine=1., trim=None, torn=None, within=.4):
        """One side of a house from a to e (x, y), its outer side to the right of who walks there. top: its height, or [(way along it, height), ..] for a gable. Paint sees c.a, the way along, and c.b, the height. openings: (middle, low, wide, high, paint(c, u, v), how deep), with None in place of the paint one sees through; bites: (way along, height, radius) where it is broken. torn: paint of its broken upper edge, as thick as the wall. inside: what one sees of it from within, `within` so fine"""
        d = V(e[0] - a[0], e[1] - a[1]); L = np.linalg.norm(d); d = d / L; M = put((*a, 0), np.stack([V(*d, 0), V(0, 0, 1), V(d[1], -d[0], 0)], 1)); top = [(0, top), (L, top)] if np.ndim(top) == 0 else list(top); out = flatly([(0, low), (L, low), *top[::-1]]); out = bitten(out, bites, seed) if bites else out
        mine = [q for q in openings if all(math.hypot(q[0] - x, q[1] + q[3] / 2 - y) > r + max(q[2:4]) * .45 for x, y, r in bites)]; rect = lambda w, h: flatly([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]); holes = [rect(w, h) + (u, z) for u, z, w, h, *_ in mine]; b.add([panel(np.eye(4), out, holes)], paint, M, fine=fine)
        if bites or torn is not None: b.add([rim(np.eye(4), out, thick)], DARKWOOD * .8 if torn is None else torn, M, fine=.5)
        if inside is not None: b.add([panel(np.eye(4), flatly(out) * (-1, 1), [q * (-1, 1) for q in holes])], inside, M @ put((0, 0, -thick), np.diag([-1., 1, -1])), fine=within)
        kinds = {}; [kinds.setdefault((w, h, fill, deep), []).append(M @ put((u, z, 0))) for u, z, w, h, fill, deep in mine]
        for (w, h, fill, deep), places in kinds.items():
            loop = rect(w, h); big = rect(w + 1.1, h + 1.1) - (0, .55); F = put((0, 0, .22)); b.share([rim(np.eye(4), loop, deep if fill else thick, False)], DARKWOOD * .7 if torn is None else torn, places, fine=.5)
            if fill: b.share([sunless(panel(put((0, 0, -deep)), loop)) if fill in (void, smoulder, dark) else panel(put((0, 0, -deep)), loop)], lambda c, w=w, fill=fill: fill(c, c.a + w / 2, c.b), places, fine=1.3)
            if trim is not False: b.share([panel(F, big, [loop]), rim(F, big, .3)], trim or plank(GREYWOOD * 1.12, 5), places, fine=1.1)
        return M

    # ---- roofs of sheets
    def tin(b, pts, cols, rows=1, paint=None, n=4, high=.22, lap=.5, lift=.16, seed=1, gone=(), loose=None, under=True, eave=.35, slack=1., each=False, fine=1.):
        """A slope of corrugated sheets, `cols` beside each other and `rows` one above the other, each upper one lying on the one below. pts as of `plane`, a rectangle. paint: a list of paints, which the sheets have by turns; each: none shares its picture, so that a paint may run on from one to the next (c.x, c.y). gone: (column, row) of sheets that are not there; loose: {(column, row): (along, up, out of the slope, turns..)} of those that have come off"""
        M, q = plane(pts); L, H = q[:, 0].max(), q[:, 1].max(); w, h = L / cols, H / rows; g = np.random.default_rng(seed); rise = math.degrees(math.asin(min(1., M[2, 2]))); tilt = about('x', -min(max(0., math.degrees(math.asin(.84)) - rise), 18))      # a steep roof is lit as a less steep one, or the drawing lets the snow slide off it, which the game's own roofs keep
        places, pieces, paints = {}, (waves(w + .12, h + lap + eave, n, high), waves(w + .12, h + lap, n, high)), paint if isinstance(paint, (list, tuple)) else [paint]
        for i in range(cols):
            for j in range(rows):
                if (i, j) in gone: continue
                off = (loose or {}).get((i, j)); T = put((-L / 2 + (i + .5) * w + L / 2 + g.uniform(-.1, .1) * slack, j * h - (eave if j == 0 else 0) + g.uniform(-.22, .22) * slack, lift * (1 + .4 * (i % 2)) + .05), turned(('x', -math.degrees(math.atan2(lift, h))), ('z', g.uniform(-.7, .7) * slack)))
                if off: T = put(off[:3]) @ T @ put((0, h / 2, 0), turned(*off[3:])) @ put((0, -h / 2, 0))
                places.setdefault((int(j > 0), (i * 2 + j + int(g.integers(0, 2))) % len(paints)), []).append(M @ T)
        for (j, k), at in places.items(): sheets = [Sheet(s.at, s.normal @ tilt.T, s.flat, s.tri, s.edge) for s in pieces[j]]; [b.share(sheets, paints[k], q, fine=fine) for q in ([[M_] for M_ in at] if each else [at])]
        if under: u, v = np.meshgrid(np.linspace(0, L, 2 * cols + 1), np.linspace(0, H, 3 * rows + 1), indexing='ij'); b.add([grid(np.stack([u, v, 0 * u - .45], -1), np.broadcast_to(V(0, 0, 1), (*u.shape, 3)))], lambda c: (c.lay(c.all, BED), np.subtract(c.lies, 1, out=c.lies)), M, fine=.25)
        bare_ = [*gone, *(loose or {})]; lay = lambda *p: tuple(v_lean(M, V(*p)[None])[0])
        if bare_: b.beams([(lay(x, j * h - .3, .0), lay(x, (j + 1) * h, .0)) for i, j in bare_ for x in ((i + .2) * w, (i + .8) * w)] + [(lay(i * w, (j + .5) * h, .05), lay((i + 1) * w, (j + .5) * h, .05)) for i, j in bare_], .55, plank(DARKWOOD * 1.25, 3))
        return M
    def ridge(b, a, e, paint=None, wide=1.25, drop=1.1):
        """Bent sheets over the ridge, one behind the other"""
        a, e = V(*a), V(*e); M = along(a, e); long = np.linalg.norm(e - a); n = max(2, round(long / 4.5)); rows = lambda x: [(x, -wide, -drop), (x, 0, .12), (x, wide, -drop)]; net = np.array([[*rows(0)], [*rows(long / n + .25)]]); no = np.array([[(0, -.6, .8), (0, 0, 1.), (0, .6, .8)]] * 2); sh = grid(net, unit(no)); sh.edge = lambda q: np.minimum(q[:, 1], sh.flat[:, 1].max() - q[:, 1]); tin = b.painter(paint)
        def skin(c): c.c, c.b = c.all * .1, c.b + 5; tin(c); c.col = c.col * .84
        b.share([sh], skin, [M @ put((long * i / n, 0, .05 * (i % 2))) for i in range(n)], fine=.9)
    def verge(b, a, e, paint=None, wide=1.1, thick=.35, **k):
        """A board on edge along the end of a roof, below the line from a up to e"""
        M = along(a, e); l = math.dist(a, e); b.share(solid([[(x, y, z) for y, z in ((-thick / 2, -wide), (thick / 2, -wide), (thick / 2, .1), (-thick / 2, .1))] for x in (0, l)], .08), paint or plank(GREYWOOD, 4), [M], **{'fine': .9, **k})

    # ---- things
    def tyre(b, at, r=2., wide=1.1, turn=()):
        """Black, as a fender is: no dust and no sand on it"""
        b.round([(-wide / 2, r * .55), (-wide / 2, r * .86), (-wide * .3, r), (wide * .3, r), (wide / 2, r * .86), (wide / 2, r * .55), (0, r * .5)], put(at, turned(*turn)), lambda c: (c.lay(c.all, rgb(34, 33, 34)), c.lay(.5 * step(.5, .7, cloud(c.P, .5, 4, 2)), rgb(54, 52, 52)), np.maximum(c.bare, .8, out=c.bare), np.subtract(c.lies, .6, out=c.lies)), 12, w=.0, fine=.7)
    def drum(b, at, r=1.5, high=4., paint=None, turn=()):
        """An oil drum with its two rings"""
        b.round([(0, r), (high * .33, r), (high * .36, r * 1.05), (high * .39, r), (high * .64, r), (high * .67, r * 1.05), (high * .7, r), (high, r), (high, r - .2), (high - .15, r - .25), (high - .15, 0)], put(at, turned(('y', -90), *turn)), paint or metal(rgb(84, 104, 104), rust=.9), 12, w=0, fine=.8)
    def tray(b, M, wide, long, high, fruit, wood=None, heap=.5):
        """A box of goods for sale, its front edge lower, filled with round fruit. M: the middle of its foot, X towards the buyer"""
        b.add(solid([[(x, y, z) for x, y, z in ((-wide / 2, s, 0), (wide / 2, s, 0), (wide / 2, s, high * .78), (-wide / 2, s, high))] for s in (-long / 2, long / 2)], .1), wood or plank(OCHRE, 6, across=True), M, fine=1.); x, y = np.meshgrid(np.linspace(-.46, .46, 4) * wide, np.linspace(-.47, .47, 6) * long, indexing='ij')
        z = high * (.89 - .11 * 2 * x / wide) + .06 + heap * np.clip(1 - (2 * x / wide) ** 4, 0, 1) * np.clip(1 - (2 * y / long) ** 4, 0, 1); b.add(sheet_up(np.stack([x, y, z], -1)), fruit if callable(fruit) else balls(fruit), M, fine=1.6 if not callable(fruit) else 1.)
    def net_over(b, a, e, out, drop, paint=None, seed=1):
        """A fishing net that hangs over a rail from a to e, `drop` deep on the side `out`"""
        a, e, out = V(*a), V(*e), V(*out); g = np.random.default_rng(seed); n = 9; t = np.linspace(0, 1, n)[:, None]; low = np.array([drop * (.75 + .3 * math.sin(7 * u + seed) + g.uniform(-.1, .1)) for u in t[:, 0]])[:, None]; rows = [a + (e - a) * t - out * .25 - V(0, 0, .6), a + (e - a) * t + V(0, 0, .22)] + [a + (e - a) * t + out * (.3 + .5 * k + .18 * np.sin(t * 19 + k * 2)) - V(0, 0, 1) * low * k for k in (.25, .6, 1.)]; net = np.array(rows); no = men.normals(net, False); b.add([grid(net, no * np.sign((no * (out + V(0, 0, .6))).sum(-1, keepdims=True)))], paint or mesh_, fine=1.)

    # ---- what has come down
    def strew(b, at, r, n, tones=None, long=(3, 8), high=.6, seed=1, tin=(), wide=1.5, steep=14):
        """Broken boards that lie across each other, and bent pieces of the roof (tin: their paints). r: one number, or (along x, along y); high: of the heap in its middle"""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); tones = tones or (plank(REDWOOD * .8, 2), plank(DARKWOOD, 3), CHAR, COAL); items = []
        def spot(): t, q = g.uniform(0, 2 * np.pi), g.uniform(0, 1) ** .6; return at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + .5 + high * (1 - q) * g.uniform(.4, 1)
        for i in range(n): items.append((spot(), g.uniform(*long), ('x', g.uniform(-12, 12)), ('y', g.uniform(-steep, steep)), ('z', g.uniform(0, 180))))
        b.boards(items, wide, .35, tones, fine=.7)
        for i, paint in enumerate(tin): b.share(waves(5.2, g.uniform(5, 7), 4, .24, curl=g.uniform(.3, .8), rows=3), paint, [put(spot(), turned(('x', g.uniform(-16, 16)), ('y', g.uniform(-16, 16)), ('z', g.uniform(0, 360)))) @ put((0, -3, .3))], fine=.8)
    def shards(b, at, r, n, high=0., size=(1.2, 3.2), tones=STONES, seed=2, steep=38, thick=.32, fall=.6):
        """Broken pieces that lie on and across each other, 10 triangles each: what a heap is made of. r: one number, or (along x, along y); high: of the heap in its middle"""
        g = np.random.default_rng(seed); rx, ry = np.broadcast_to(r, 2); places = [[] for _ in tones]; j = np.arange(4); m = (j + 1) % 4
        for i in range(n): q, t, k = g.uniform(0, 1) ** fall, g.uniform(0, 2 * np.pi), g.uniform(*size); M = put((at[0] + rx * q * math.cos(t), at[1] + ry * q * math.sin(t), at[2] + high * (1 - q) * g.uniform(.6, 1.05) + .14 * k), turned(('x', g.uniform(-steep, steep)), ('y', g.uniform(-steep, steep)), ('z', g.uniform(0, 360)))); M[:3, :3] *= k * V(1, g.uniform(.5, .95), 1); places[i % len(tones)].append(M)
        for i, (at_, tone) in enumerate(zip(places, tones)):
            a = (j + .5 + g.uniform(-.28, .28, 4)) * np.pi / 2; ring = np.c_[np.cos(a) * .7, np.sin(a) * .56] * g.uniform(.66, 1, 4)[:, None]; o = np.r_[np.c_[ring * .88, 0 * a + thick / 2], np.c_[ring * 1.06, 0 * a - thick / 2]]; out = unit(np.c_[ring, 0 * a])
            if at_: b.share([Sheet(o, np.r_[unit(out * .35 + (0, 0, 1)), unit(out + (0, 0, .05))], np.r_[ring * .88, ring * 1.06 + unit(ring) * thick], np.r_[[(0, 1, 2), (0, 2, 3)], np.c_[j, 4 + j, 4 + m], np.c_[j, 4 + m, m]], lambda q: np.full(len(q), 9.))], lambda c, tone=tone, i=i: (c.lay(c.all, tone, .9), blotch(c, 1.25, .65, 1.6, i + 3, .9), np.subtract(c.lies, .55, out=c.lies)), at_, fine=1.2)
    def cinders(b, at, r, seed=1, high=.5, z=0., n=None, tones=STONES):
        """Where it has burnt on the ground: a low black patch with a torn edge, full of splinters, and on it n broken pieces, so that nobody sees a mound"""
        g = np.random.default_rng(seed); m = 20; rx, ry = np.broadcast_to(r, 2); a = (np.arange(m) + g.uniform(-.3, .3, m)) * 2 * np.pi / m; way = g.uniform(.62, 1.06, m); up = lambda k, q: z + k * high * (g.uniform(.5, 1.4, m) if k > 0 else 1) + (.06 if q == 1 else 0) - (.8 if q > 1 else 0)
        net = np.array([np.c_[at[0] + np.cos(a) * q * rx * (way if q > .4 else 1), at[1] + np.sin(a) * q * ry * (way if q > .4 else 1), np.full(m, 1.) * up(k, q)] for q, k in ((1.05, 0), (1., 0), (.72, .45), (.36, .9))] + [np.tile((at[0], at[1], z + high), (m, 1))])
        def skin(c): k, who = splinters(c, 1.5, seed); c.lay(c.all, rgb(17, 15, 14), .98); c.col = c.col * (.45 + 1.3 * who)[:, None]; c.lay(.85 * (who > .70) * (1 - k), np.array(tones)[np.clip((who - .70) / .30 * 4, 0, 3).astype(int)] * .8); c.lay(.6 * (who < .14) * (1 - k), rgb(92, 66, 46)); c.lies -= b.cleared + .5; c.bare = c.all; c.burnt_out = True
        b.add(soft(net, True), skin, fine=.6); b.shards((at[0], at[1], z + .1), (rx * .86, ry * .86), n if n is not None else min(34, 7 + round(.28 * rx * ry)), high, tones=tones, seed=seed)
    def shot(b, M, r=2.3, petals=None, seed=1, n=13):
        """A hole that a shell has torn into a wall or a roof, black, Z of M outwards. petals: paint of the bent edge round it"""
        rim_ = ragged(0, 0, r, seed, n, .38); b.add([sunless(panel(np.eye(4), rim_))], void, M, fine=.5)
        if petals is not None:
            g = np.random.default_rng(seed); flap = lambda a, e: np.c_[np.stack([a, e, (a + e) / 2 * g.uniform(1.15, 1.5)]), (0, 0, g.uniform(.3, .9))]
            b.add([face(P, unit(area(P))) for P in (flap(rim_[i], rim_[(i + 1) % n]) for i in range(0, n, 2))], petals, M, fine=.8)
    def nailed(b, M, wide, high, n=4, seed=1, tone=None):
        """Pale planks that somebody has nailed across a window, no two alike. M: the middle of its lower edge, X along the wall, Z out of it"""
        g = np.random.default_rng(seed); wood = tone or plank(rgb(206, 160, 90), 4, .25); tone = lambda c: (wood(c), setattr(c, 'burnt_out', True))          # they came after the fire
        for i in range(n): b.share(board(round(wide * 1.28 * 2) / 2, high / n * .78, .3), tone, [M @ put((g.uniform(-.4, .4), (i + .5) * high / n, .55), about('z', g.uniform(-7, 7)))], fine=1.)

# ---------------------------------------------------------------- paint
def plank(base=REDWOOD, seed=3, worn=.22, across=False, streak=0.):
    """One old board, its grain along c.a (across: along c.b): long soft streaks, bleached in places, dark at its ends and along its edges, or a deck of them is one pale field from where one plays. streak: how black the rain of years has made it"""
    def paint(c):
        a, q = (c.b, c.a) if across else (c.a, c.b); long = np.abs(a).max() if len(a) else 1.; g = cloud(np.c_[a * .09, q * .9, c.c * .9], 1., seed, 3); c.lay(c.all, base, .92); c.col = c.col * (.58 + .84 * g)[:, None]; c.lay(worn * step(.55, .75, cloud(np.c_[a * .12, q * .5, c.c * 0], 1., seed + 5, 2)), GREYWOOD * 1.05)
        if streak: c.lay(streak * step(.54, .72, cloud(np.c_[a * .07, q * 1.1, c.c * 0] + 4.7, 1., seed + 8, 3)), TAR * .8)
        half = np.abs(q).max() if len(q) else 1.; c.col = c.col * (1 - .22 * np.exp(-((long - np.abs(a)) / .7) ** 2) - .38 * np.exp(-((half - np.abs(q)) / .28) ** 2) * (half > .6))[:, None]; c.lies -= .22; c.bare = c.all * .7
    return paint
ROWS = 11                                                                # so many boards lie before the patches of snow come again
def snowed(own, i, w, much):
    """The board i of a deck in winter: patches of snow that run on from one board to the next, and where the boards are bare one sees them as they are in summer"""
    def paint(c):
        own(c); v, L = i * w + c.b, ROWS * w; k = v / L; field = lambda v: cloud(np.c_[c.a * .10, v * .17, 0 * v], 1., 61, 3) - .5; n = ((1 - k) * field(v) + k * field(v - L)) / np.hypot(1 - k, k); c.snow = np.clip(much + 1.35 * n + .4 * (cloud(np.c_[c.a * .22, v * 1.1, 0 * v], 1., 7, 2) - .5), .02, .75); c.col = mix(c.col, rgb(186, 178, 178), .5 * step(0, .32, c.snow))          # a breath of it lies everywhere
    return paint
def pile(base=DARKWOOD * 1.25, seed=4, wet=-3.):
    """A pile in the water: pale where it is cut, dark and green below the height `wet`"""
    def paint(c): plank(base, seed)(c); c.lay(.5 * (c.LN[:, 0] > .8), GREYWOOD * 1.15); c.lay(.6 * step(wet + 1.5, wet - 2, c.z + 1.5 * (cloud(c.P, .5, 2, 2) - .5)), MOSS * .55); c.lies -= step(wet + 1, wet, c.z)
    return paint
def boarded(base=GREYWOOD, wide=1.7, seed=3, upright=True, dark=.62, odd=.34, damp=2.6, worn=.3, second=None, much=.3, streak=0.):
    """A wall of boards, each with a tone of its own, dark joints between them, some patched; below it is damp. streak: how dark and how pale the rain of years has made it in long streaks. second: another colour that `much` of the boards have"""
    def paint(c):
        u, v = (c.a, c.b) if upright else (c.b, c.a); i = np.floor(u / wide); f = (u / wide - i); at = v / 9. + 7 * chance(i, seed=seed + 2); j = np.floor(at); who = chance(i, j, seed=seed); c.lay(c.all, base, .92)
        if second is not None: c.lay(chance(i, j, seed=seed + 6) < much, second)
        c.col = c.col * (1 + odd * 2 * (who - .5))[:, None] * (.84 + .32 * cloud(np.c_[u * .8, v * .07, u * 0], 1., seed + 4, 3))[:, None]; c.lay(worn * step(.56, .72, cloud(np.c_[u * .3, v * .1, u * 0], 1., seed + 5, 3)), GREYWOOD * 1.1)
        if streak: n = cloud(np.c_[u * 1.05, v * .05, u * 0], 1., seed + 7, 3); c.lay(.8 * streak * step(.52, .68, n), TAR * .9); c.lay(.7 * streak * step(.46, .32, n), GREYWOOD * 1.25)
        d = np.minimum(f, 1 - f) * wide; e = np.abs(at - np.round(at)) * 9; c.col = c.col * (1 - dark * np.exp(-(d / .21) ** 2) - .6 * dark * np.exp(-(e / .14) ** 2))[:, None]
        if damp: k = step(damp, 0, c.b - c.b.min() + 2 * (cloud(c.P, .35, 8, 2) - .5)) if len(c.b) else 0; c.lay(.45 * k, TAR)
        c.bare = c.all * .5
    return paint
def sheet(base=TIN, rust=.5, seed=3, high=.22, furrow=.46, long=7., rusty=RUSTY, streak=0.):
    """One corrugated sheet (`waves`): dark in its furrows, rust that runs down it from its upper edge and eats at the lower one. streak: how black the rain of years has made it in long streaks"""
    def paint(c):
        u = np.c_[c.a * .55, c.b * .09, c.a * 0]; c.lay(c.all, base, .7); blotch(c, 1.10, .88, .14, seed, .8); n = cloud(u + seed * 3.1, 1., seed, 3); low = step(1.6, 0, c.b + 1.4 * (cloud(c.L, .9, seed + 1, 2) - .5)); k = np.clip(step(.50, .70, n + .12 * (c.b / long - .5)) + .6 * low, 0, 1) * rust
        c.lay(k, rusty * (.85 + .4 * cloud(c.L, .6, seed + 2, 2))[:, None]); c.col = c.col * (1 - furrow * step(.5, -.9, c.c / high))[:, None]; c.lies += .12 * step(.2, -.6, c.c / high) + .02; c.bare = c.all * .4; c.tin = True
        if streak: n = cloud(np.c_[c.a * 1.1, c.b * .07, c.a * 0] + seed * 1.7, 1., seed + 4, 3); c.lay(streak * np.clip(step(.50, .64, n) + .7 * step(long - 1.6, long, c.b + 1.2 * (cloud(c.L, .8, seed + 6, 2) - .5)), 0, 1), rgb(34, 24, 21))
    return paint
def sheets(base, *tones, rust=.5, **k): return [sheet(base * t, rust * (.6 + .4 * i), 3 + 4 * i, **k) for i, t in enumerate(tones)]
def siding(base, wide=5.6, wave=1.3, seed=3, rust=.6, rusty=RUSTY * .75):
    """A wall of upright corrugated sheets, each of another age: dark in its furrows, rust that has run down it, black at its foot"""
    def paint(c): i = np.floor(c.a / wide); f = c.a / wide - i; who = chance(i, seed=seed); c.lay(c.all, base, .9); c.col = c.col * (.72 + .56 * who)[:, None]; n = cloud(np.c_[c.a * .5, c.b * .07, c.a * 0], 1., seed + 2, 3) + .22 * (who - .5); c.lay(rust * step(.48, .66, n), rusty); c.lay(.5 * step(.46, .34, n), GREYWOOD); c.col = c.col * (1 - .46 * step(.5, -.9, np.cos(2 * np.pi * c.a / wave)) - .4 * np.exp(-(np.minimum(f, 1 - f) * wide / .2) ** 2))[:, None]; c.lay(.5 * step(3.2, 0, c.b - c.b.min() + 2 * (cloud(c.P, .35, 8, 2) - .5)) if len(c.b) else 0 * c.a, TAR); c.bare = c.all * .5
    return paint
def louvres(c, u, v):
    """What lies behind slats that are never opened: by night the light falls out between them"""
    slat = ridges(v, .95); c.lay(c.all, rgb(50, 44, 38), .9); c.col = c.col * (.62 + .8 * slat)[:, None]; c.lies -= 1; c.glow = c.glow + EVENING * .85
def sooted(paint, low, high, seed=12):
    """The same, black from below where the heap before it has burnt, clean above the height `high`"""
    return lambda c: (paint(c), c.lay(.92 * step(.52, .66, cloud(c.P * V(1, 1, .5), .16, seed, 3) + .20 * step(high, low, c.z)), COAL))
def dark(c, u, v): c.lay(c.all, BED, .95); c.lies -= 1
def void(c, u=0, v=0):
    """A black hole: a window or a door of a hit house"""
    c.lay(c.all, VOID, .98); c.lies -= 2; c.bare = c.all; c.edge = c.edge * 0 + 9; c.burnt_out = True
def smoulder(c, u, v):
    """Black by day, and by night light still falls out between the slats"""
    void(c); c.glow = c.glow + EVENING * (.08 + .46 * ridges(v, .95))[:, None]
def tongued(c, holes, seed=5):
    """Soot that the fire has left above openings (x, y, height, half their width, where it ends): black at the root, drawn upwards, its sides ragged. The wall between them stays as it was"""
    wave, fine = cloud(c.P * V(1, 1, .16), .8, seed + 3, 3), cloud(c.P, .7, seed + 6, 2); rough = .9 * (wave - .5) + .6 * (fine - .5); k = c.all * 0
    for i, (x, y, z, w, end) in enumerate(holes): up = (c.z - z) / (end - z); u = np.hypot(c.x - x, c.y - y) / (w * (1.1 + .3 * math.sin(3.1 * i + seed) * np.clip(up, 0, 1))); k = np.maximum(k, np.clip(1.45 - .95 * u - .75 * np.clip(up, 0, 2) + rough, 0, 1) * step(-.5, -.05, up + .2 * rough))
    k = k * (np.abs(c.N[:, 2]) < .85); film, core = step(.10, .6, k), step(.38, .8, k); c.col = c.col * (1 - .5 * film)[:, None]; c.lay(.92 * core, COAL * .7); c.lies -= film; c.glow = c.glow * (1 - step(.5, .8, k))[:, None]
def sash(wide, high, panes=(2, 3), frame=GREYWOOD * 1.1, lit=1.):
    """An old window: small dark panes between bars; by night a lamp behind it"""
    key = wide, high, panes, tuple(frame), lit
    if key not in MADE:
        def paint(c, u, v):
            a, q = u / wide * panes[0] % 1, v / high * panes[1] % 1; bar = np.minimum(np.minimum(a, 1 - a) * wide / panes[0], np.minimum(q, 1 - q) * high / panes[1]); pane = step(.16, .3, bar); up = step(.1, 1, v / high + .2 * u / wide); c.lay(c.all, mix(rgb(34, 38, 40), rgb(84, 94, 96), .7 * up)); c.lay(1 - pane, frame * .8); c.rough = .75 - .2 * pane; c.lies -= 1; c.glow = c.glow + EVENING * (lit * pane * (.8 + .2 * up))[:, None]
        MADE[key] = paint
    return MADE[key]
def planked_door(wide, high, colour, n=3):
    """A door of upright boards with two bars across"""
    key = 'door', wide, high, tuple(colour), n
    if key not in MADE:
        def paint(c, u, v): w = wide / n; i = np.floor(u / w); f = u / w - i; c.lay(c.all, colour, .9); c.col = c.col * (.86 + .28 * chance(i, seed=3))[:, None] * (1 - .45 * np.exp(-(np.minimum(f, 1 - f) * w / .13) ** 2))[:, None]; bar = np.maximum(band(.16, .26, v / high, .01), band(.70, .80, v / high, .01)); c.col = c.col * (1 + .18 * bar)[:, None]; c.lay(.5 * step(1.2, 0, v), TAR)
        MADE[key] = paint
    return MADE[key]
MADE = {}                                                                # so that openings that are alike are one thing
def balls(tones, r=.58):
    """Round fruit, one beside the other, each with its light and its shade. tones: their colours"""
    def paint(c):
        row = np.floor(c.b / (r * 1.75)); u = c.a / (2 * r) + .5 * (row % 2); i = np.floor(u); d = np.hypot((u - i - .5) * 2, (c.b / (r * 1.75) - row - .5) * 1.75); who = chance(i, row, seed=5); T = np.array(tones); k = np.clip(who * len(T), 0, len(T) - 1).astype(int); c.lay(c.all, V(0, 0, 0), .7); c.col = T[k] * (.55 + .65 * np.sqrt(np.clip(1.25 - d * d, 0, 1)))[:, None]; c.col = c.col * (1 - .5 * step(.9, 1.15, d))[:, None]; c.bare = c.all
    return paint
def mesh_(c):
    """A fishing net: brown, its meshes a little lighter"""
    d = np.minimum(*(np.abs((q + .5) % 1 - .5) for q in ((c.L @ V(.7, .7, .9)) * .95, (c.L @ V(.7, .7, -.9)) * .95))); c.lay(c.all, rgb(74, 70, 52), .95); c.lay(.6 * step(.2, .08, d), rgb(128, 120, 88)); c.col = c.col * (.8 + .4 * cloud(c.P, .4, 6, 2))[:, None]; c.bare = c.all
def matted(base=rgb(168, 146, 98), size=1.7, seed=3):
    """A mat of split reed: bundles that go over and under each other"""
    def paint(c): u, v = c.a / size, c.b / size; i, j = np.floor(u), np.floor(v); f, g = u - i, v - j; c.lay(c.all, base, .95); c.col = c.col * (.86 + .28 * chance(i, j, seed=seed))[:, None]; e = np.minimum(np.minimum(f, 1 - f), np.minimum(g, 1 - g)) * size; c.col = c.col * (1 - .24 * np.exp(-(e / .2) ** 2))[:, None]; c.lay(.45 * step(.5, .75, cloud(c.P, .2, seed + 5, 3)), DARKWOOD); c.bare = c.all * .5
    return paint
def kinds(**who):
    """For make.py: each house as `f(state)` makes it. `winter` and `winter_damaged` are `whole` and `damaged` in the file for snow, `manned` and `manned_damaged` with soldiers inside"""
    def made(state, f): words = state.split('_'); House.winter, House.manned = 'winter' in words, 'manned' in words; return f(words[-1] if words[-1] in LETTER else 'whole').settle()
    return {house: functools.partial(made, f=f) for house, f in who.items()}
