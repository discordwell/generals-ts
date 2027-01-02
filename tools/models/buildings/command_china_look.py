# How China's command center looks in snow, in the desert and when it has burnt, on top of command_china_parts.py (the director's round 2).
#
# sanded               what has been built since then lies on the one picture on which the drawing lays sand too: the yard, the plate, all with the army's colour. All the rest lies on the other, in a material that says it has holes, of which it has none: there the drawing lays snow and no sand, so a brown roof is white in winter and brown in the desert
# c.red                how thick snow lies, 0 to 1, in place of the toolbox's rule; the shade under eaves takes it away by itself
# heaped               snow on a slope: thick below the ridge and above the eaves, in soft drifts between, the tiles looking out of it
# squared              small rough stones in low courses: the foot of all its walls
# cream                the pale wall above them, full of small pits
# barred               a window behind dark bars, which shine with it by night
# old_sign             the round sign on the plate, worn: a thin wreath with gaps, a grey star, the plate showing through; burnt, what is left of it
# showing              rows of boards that show through the cinders on a roof
from buildings.command_china_parts import *
import json, struct

HELD = kit.finish, kit.write, kit.lying
STEEP = .915                                                             # so much does a roof look up at most: what looks up more loses its snow to the drawing's wind, in hard flakes (enhance_lain.rs)
def sanded(b, since):
    for p in b.pieces[since:]: p.sanded = True
def quartered(sh, most=75.):
    """A level field as large as the yard as four: the picture is filled in rows, and beside one so high half of it would stay empty."""
    q = sh.flat[sh.tri].reshape(-1, 2); lo, hi = q.min(0), q.max(0)
    if (hi - lo).min() < most: return [sh]
    at = sh.at, np.asarray(sh.normal, float), sh.flat; tri, mid, out = sh.tri, (lo + hi) / 2, []
    for k in (0, 1): at, tri = kit.parted(at, tri, at[2][:, k] - mid[k])
    side = (at[2][tri].mean(1) > mid) @ (1, 2)
    for k in range(4): new = object.__new__(Sheet); new.__dict__ = {**sh.__dict__, 'at': at[0], 'normal': at[1], 'flat': at[2], 'tri': tri[side == k]}; out.append(new)
    return [new for new in out if len(new.tri)]
def finish(b, grey=False):
    """As of the toolbox, but what may be sanded on the first picture, the rest on the second, and the slopes a little steeper for the snow."""
    if not any(getattr(p, 'sanded', False) for p in b.pieces): return HELD[0](b, grey)
    tank = kit.tank; tank.drop_hidden(b, kit.Sky(b)); sky, out = kit.Sky(b), []; room = lambda p: sum(np.prod(np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine + 1.2) for sh in p.sheets)
    for p in b.pieces:
        p.sheets = [new for sh in p.sheets for part in (quartered(sh) if p.part == 'body' else [sh]) for new in (kit.shorter(part) if p.part == 'body' else [part])]; R = p.places[0][:3, :3] / np.cbrt(abs(np.linalg.det(p.places[0][:3, :3]))); level_, all_ = 0., 1e-9
        for sh in p.sheets:
            n = np.asarray(sh.normal, float) @ R.T; level = np.linalg.norm(n[:, :2], axis=1); on = (n[:, 2] > STEEP) & (level > .09); big = np.linalg.norm(np.cross(sh.at[sh.tri[:, 1]] - sh.at[sh.tri[:, 0]], sh.at[sh.tri[:, 2]] - sh.at[sh.tri[:, 0]]), axis=1); all_ += big.sum(); level_ += big[n[sh.tri].mean(1)[:, 2] > .3].sum()
            if on.any(): n[on] = np.c_[n[on, :2] / level[on, None] * math.sqrt(1 - STEEP ** 2), np.full(on.sum(), STEEP)]; sh.normal = n @ R
        p.upright = level_ < .2 * all_
    first, rest = ([p for p in b.pieces if getattr(p, 'sanded', False) == k] for k in (True, False)); full, other = sum(map(room, first)), sum(map(room, rest))
    def low(p): return max((sh.at @ M[:3, :3].T + M[:3, 3])[:, 2].max() for sh in p.sheets for M in p.places) < 5
    for p in sorted((p for p in rest if p.upright or low(p)), key=room, reverse=True):         # no sand lies on what stands upright, and as much on rubble as on the yard: so much of it goes to the first that both are as full
        if full + room(p) <= other - room(p): first.append(p); rest.remove(p); full += room(p); other -= room(p)
    for b.pieces in (first, rest): tank.pack(b, 0); colour, *more = kit.page(b, sky, grey); out.append((tank.meshes(b), (colour, *more)))
    out[1][1][0][..., 3] = 1; b.pieces, b.holed = first + rest, 1; return out
def write(path, b, made, name, extras):
    HELD[1](path, b, made, name, extras)
    if not hasattr(b, 'holed'): return
    with open(path, 'rb') as f: q = f.read()
    n = struct.unpack('<I', q[12:16])[0]; J = json.loads(q[20:20 + n]); J['materials'][b.holed] |= dict(name=f'{name}_plain', alphaMode='MASK', alphaCutoff=.35); text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); rest = q[20 + n:]
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(rest) + 20) + struct.pack('<I4s', len(text), b'JSON') + text + rest)
def lying(c, a): return HELD[2](c, a) if getattr(c, 'red', None) is None else np.clip(c.red, 0, 1) * step(.1, .42, a)
kit.finish, kit.write, kit.lying = finish, write, lying

def heaped(c, above, below, much=1., seed=3, more=0., deep=3.6):
    """above: how far each point is from the eaves, below: from the ridge, where it lies thick so far down as `deep`. more: so much more of it is covered, or less."""
    n, f = cloud(c.P, .09, seed, 3), cloud(c.P, .5, seed + 4, 3); k = 2. * (n - .5) + .75 * np.exp(-(below / deep) ** 2) + .5 * np.exp(-(above / 2.4) ** 2) + .55 * (f - .5) + .08 + more; return much * step(-.14, .3, k)
def patches(much=1., seed=8, more=0.): return lambda c: heaped(c, c.all * 99, c.all * 99, much, seed, more)
def snowy(paint, much=patches()):
    def skin(c): paint(c); c.red = much(c)
    return skin

# ---------------------------------------------------------------- walls
def squared(base=rgb(206, 166, 104) * 1.3, high=1.28, long=2.5, seed=3):
    """Courses of uneven height, long and short stones, a few brown or grey, narrow gaps: many small ones make a house large. One hand with the internet center's (`courses`)."""
    def paint(c):
        n = lambda size, k: cloud(c.P, size, seed + k, 2) - .5; y = c.s / high + .42 * n(.3, 1); row = np.floor(y); own = lambda k: dice(np.c_[row, row * 0 + k], seed); x = c.t / long + 7 * own(1) + .4 * n(.4, 2); x = x + .13 * np.sin(2 * np.pi * (x + own(2))); who = np.c_[np.floor(x), row]; tone, kind = dice(who, seed + 3), dice(who, seed + 4)
        u, v = np.minimum(x % 1, 1 - x % 1) * long, np.minimum(y % 1, 1 - y % 1) * high; gap = step(.26, .1, np.minimum(u, v) + .22 * n(1.2, 5)); c.lay(c.all, mix(base * .78, base * 1.16, tone), .92); c.col = mix(c.col, rgb(142, 98, 60) * 1.2, .5 * (kind < .2)); c.col = mix(c.col, rgb(184, 170, 140) * 1.1, .5 * (kind > .82)); c.col = c.col * (1 + .4 * n(1.1, 6))[:, None]; c.lay(.7 * gap, rgb(88, 62, 38)); blotch(c, 1.06, .8, .11, seed + 2)
    return paint
def cream(top, much=1., base=rgb(236, 218, 164)):
    """Brighter than white can be: it stands in the shade of its roof. The pits are as large as they are seen from where one plays."""
    def paint(c):
        c.lay(c.all, base * 1.24 * much, .92); blotch(c, 1.05, .86, .13, 5, .8); streaks(c, top, .26, rgb(120, 92, 56) * much, 7., 9); pit = np.minimum(specks(c.P, 2.3, .55, 3, (.1, .2)), specks(c.P + 4, 3.7, .55, 5, (.07, .15))) + 1.1 * (cloud(c.P, 1.8, 8, 2) - .5); c.lay(.66 * step(1.15, .7, pit), rgb(104, 76, 46)); joints(c, (7.6, c.t, 3.8), dark=.12, wide=.2)
    return paint
@functools.cache
def _bars(wide, high, n, lit, colour):
    def fill(c, u, v):
        a, e = (np.abs((q / size * k) % 1 - .5) * size / k for q, size, k in ((u, wide, n[0]), (v, high, n[1]))); half = wide / n[0] / 2, high / n[1] / 2; bar = np.maximum(step(half[0] - .3, half[0] - .16, a), .8 * step(half[1] - .26, half[1] - .12, e)) * (np.minimum(u, wide - u) > .12)
        c.lay(c.all, rgb(40, 32, 32)); c.lay(.5 * step(.3, .6, cloud(c.P, .8, 3, 2)) * step(high * .6, high * .2, v), rgb(96, 74, 58)); c.lay(bar, rgb(112, 84, 68)); c.rough[:] = .7; c.red = c.all * 0
        if lit: np.maximum(c.glow, colour * (1 - .22 * bar)[:, None], out=c.glow); c.bare = c.all * 1.          # soot beside it does not put it out
    return fill
def barred(side, at, wide, low, high, n, lit, black, colour, frame=.45):
    """n: how many fields across and up. Flush with the wall, or from above one would see only its thickness."""
    return opening(side, at, wide, low, high, deep=.12, frame=0 if black else frame, fill=_bars(wide, high - low, n, lit and not black, tuple(colour)))

# ---------------------------------------------------------------- the plate, and what has burnt
def old_sign(c, on, u, v, r, burnt=False):
    """v: away from the garage; the wreath is open towards it. burnt: ragged bites from all sides, and a piece of red is left in the middle."""
    w, a = np.hypot(u, v) / r, np.arctan2(v, u); n, mid, fine = cloud(c.P, .42, 71, 3), cloud(c.P, .8, 79, 3), cloud(c.P, 1.3, 73, 2); stays = step(.72, .54, n + .12 * (fine - .5)); leaf = (a * 25 / 2 / np.pi) % 1; out = np.abs(w - .9) / .075
    ring = step(1.05, .8, out + .5 * (fine - .5)) * step(.5, .3, np.abs(leaf - .5 + .22 * (w - .9) / .075)) * (1 - step(.42, .26, np.abs(a + np.pi / 2) + .4 * (n - .5))) * step(.76, .58, cloud(c.P, .3, 74, 2) + .18 * (fine - .5)); c.lay(.72 * on * band(.78, 1.02, w, .04) * (.5 + .5 * stays), rgb(58, 46, 32)); c.lay(.96 * on * ring, rgb(244, 196, 40) * 1.3)
    c.lay(on * step(.67, .61, w + .1 * (fine - .5)) * (.3 + .68 * stays), rgb(204, 28, 22) * 1.16); c.lay(.9 * on * step(.12, -.16, star(u, -v, r * .36) + .5 * (fine - .5)) * (.6 + .4 * step(.4, .52, mid)), rgb(168, 164, 152)); c.lay(.36 * on * step(1, .9, w) * step(.55, .66, mid), rgb(120, 106, 84))
    if burnt: way = np.stack([np.cos(a), np.sin(a), 0 * a], -1); edge = .2 + 1.3 * men.noise(way * 1.7 + 3, 1., 5) + .5 * (n - .5); c.lay(.94 * on * step(-.05, .12, w - edge) * step(1.5, .85, w + 1.3 * (n - .5)), SOOT * (.8 + .9 * mid)[:, None])
def showing(c, seed=5, pitch=1.8, much=.7):
    """How much of the cinders stays, row by row: one board in three has burnt less, and the wind has swept it."""
    row = np.floor(c.t / pitch + .5); side = c.t * 0 + 7. * (getattr(c, 'side', 0) + 2); gone = (kit.chance(row, side, seed=seed) > .6) * step(.3, .52, cloud(np.c_[c.t * .4, c.s * .2, side], 1., seed + 2, 3)); return 1 - much * gone
