# Used by scorpion.py. For vehicles with parts that are never seen together: a turret that another one replaces, rockets that come with an upgrade.
# Each such part belongs to a set. It is shaded, and its hidden faces are taken away, as if only the sets were there that one sees with it.
# Further down: paint of riveted plates, and what shells have done to them.
import copy
import numpy as np
from vehicles import kit
from vehicles.crusader_parts import against
from vehicles.kit import V, band, cloud, mix, put, rgb, step, unit

class Sets(kit.Vehicle):
    """seen: {set: the sets that one sees with it, itself among them}. What is in no set, hull and tracks, is shaded with those of seen[None]."""
    def __init__(v, coat, ring=(0, 0), seen=None): super().__init__(coat, ring); v.seen, v.set, v.painted, v.hits, v.singed = seen, None, [], [], 0.          # hits, singed: see `scarred`
    def on(v, part, turns=False, lean=None, set=None): super().on(part, turns, lean); v.set = set
    def add(v, *a, **k):
        super().add(*a, **k); p = v.pieces[-1]; p.set, paint = v.set, p.paint
        def count(c): v.painted.append((p, len(c.P))); paint(c); scarred(c, [h for h in v.hits if h[3] == p.set], v.singed)
        p.paint = count

class Sky:
    """`kit.Sky` of each set. The kit asks for the painted places of all pieces at once, one piece after the other: so many are each one's."""
    def __init__(s, v): s.v = v; views = {sets: Whole(part(v, k)) for k, sets in v.seen.items()}; s.skies = {k: views[sets] for k, sets in v.seen.items()}
    def of(s, at, normal, turns):
        each = [(p, n) for p, n in s.v.painted if p.turns == turns]; assert sum(n for _, n in each) == len(at); of = np.concatenate([np.full(n, list(s.skies).index(p.set)) for p, n in each]); out = np.zeros(len(at))
        for i, sky in enumerate(s.skies.values()):
            on = of == i
            if on.any(): out[on] = sky.of(at[on], normal[on], turns)
        return out

def part(v, k):
    """The vehicle as one sees it with the set k."""
    some = kit.Vehicle(v.coat, v.ring); some.pieces, some.tracks = [copy.copy(p) for p in v.pieces if p.set is None or p.set in v.seen[k]], v.tracks; return some
def drop_hidden(v):
    """A triangle stays if one sees it with any of the sets."""
    sheets = list({id(sh): sh for p in v.pieces for sh in p.sheets}.values()); all_ = [sh.tri for sh in sheets]; seen = [np.zeros(len(t), bool) for t in all_]; key = lambda t: t @ np.array([1, 10**5, 10**10])
    for k in {sets: k for k, sets in v.seen.items()}.values():
        some = part(v, k); there = {id(sh) for p in some.pieces for sh in p.sheets}; Drop(some, Whole(some))
        for sh, tri, on in zip(sheets, all_, seen):
            if id(sh) in there: on |= np.isin(key(tri), key(sh.tri))
            sh.tri = tri
    for sh, tri, on in zip(sheets, all_, seen): sh.tri = tri[on]
    for p in v.pieces: p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    v.pieces = [p for p in v.pieces if p.sheets]

Whole, Drop = kit.Sky, kit.drop_hidden
kit.Sky = lambda v: Sky(v) if isinstance(v, Sets) else Whole(v)
kit.drop_hidden = lambda v, sky: drop_hidden(v) if isinstance(v, Sets) else Drop(v, sky)

def bars(h, v):
    """The strip of a track of dark links, each with one narrow bright bar across that ends before the edge: one counts them from where one plays, and the dark sets off the hull. In place of `kit.links` for a vehicle with `bar` in its look, the colour of the bars."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE * v.look['links'], indexing='ij'); out, side = y < kit.OUTSIDE[1], y < kit.BESIDE[1]; t = np.abs(x % 1 - .5) * 2; d = np.abs(y / kit.OUTSIDE[1] - .5) * 2
    edge = v.look.get('edge'); side_bar = .3 * step(.4, .24, t) if edge is None else step(.5, .34, t)          # edge: the colour of its side, on which the lugs are pale, so that one sees the belt below the wheels
    bar = step(.34, .2, t) * step(.9, .74, d); link = step(.99, .86, t); k = np.where(out, .35 + .65 * link, np.where(side, .4 + .6 * step(.9, .75, t), .4 + .4 * step(.9, .6, t)))
    return mix(np.where((side & ~out)[..., None], np.array(v.look['track'] if edge is None else edge)[None, None], np.array(v.look['track'])[None, None]) * k[..., None], np.where((side & ~out)[..., None], (1 if edge is None else 1.5) * np.array(v.look['bar']), np.array(v.look['bar'])), np.where(out, bar, np.where(side, side_bar, 0))), np.where(out, .7 * (1 - bar), .4)
Links = kit.links
kit.links = lambda h, v: bars(h, v) if 'bar' in v.look else Links(h, v)


# ---------------------------------------------------------------- plates with rivets. All of it is painted in a piece's own space (c.L), so what is done on the left is on the mirrored piece too, and leans with the turret.
SUN = V(.5, -.45, 0)               # from where the light falls in the game, so that a dent or a head has its bright and its dark side
JOINT, STAIN, RUSTED, WORN = rgb(34, 27, 16), rgb(190, 150, 68), rgb(142, 97, 42), rgb(236, 222, 166)
def off(P, a, b):
    """How far places are from the line between a and b."""
    a, d = V(*a), V(*b) - V(*a); t = np.clip((P - a) @ d / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1)
def rise(plan, low, high):
    """The lines along which the sides of a `stack` meet, between two of its levels."""
    o = np.c_[np.array(plan, float), np.zeros(len(plan))]; up = kit.unit(kit.area(o)); return list(zip(*(kit.inset(o, up, g, False) + V(0, 0, z) for z, g in (low, high))))
def joints(c, ways, wide=.15, deep=.88):
    """Dark joints between plates where one of these ways is 0, wide enough for where one plays, and paint rubbed pale beside them."""
    d = np.min(ways, 0); c.lay(.45 * band(wide + .12, wide + .6, d, .16), WORN); c.lay(deep * step(wide + .09, wide - .07, d), JOINT)
def rivets(c, places, r=.25):
    """Round heads: pale on top, and dark round them where the light does not fall."""
    for p in places: q = c.L - V(*p); d = np.linalg.norm(q, axis=1) / r; c.col = c.col * (1 - .42 * step(1.5, .9, d) - .25 * step(1.5, .9, np.linalg.norm(q + SUN * r * .45, axis=1) / r))[:, None]; c.lay(.85 * step(.9, .45, np.linalg.norm(q - SUN * r * .2, axis=1) / r), WORN)
def stains(c, places, seed=5):
    """Rust that has come through in the middle of a plate: a yellow-brown field, wider than one unit, with a darker heart. places: (x, y, z, radius)."""
    for i, (*p, r) in enumerate(places):
        d = np.linalg.norm(c.L - V(*p), axis=1) / r + 2.4 * (cloud(c.P, .5, seed + 7 * i, 1) - .5); c.lay(.8 * step(1.15, .3, d), STAIN); c.lay(.55 * step(.5, 0, d), RUSTED)

def thin(paint):
    """Of a sheet, a skirt or a mudguard: no light on its edges, which would be a row of dots from above, and its narrow sides dark."""
    def skin(c): paint(c); c.col = c.col * (1 - .5 * np.maximum(np.exp(-(c.edge / .16) ** 2), np.abs(c.N[:, 0]) > .6))[:, None]; c.bare = np.maximum(c.bare, 1)
    return skin
def level(plan, i, walls):
    """`against`, but with X level: where the corners of a side are unlike, that one's X climbs."""
    M = against(plan, i, *walls); n = M[:3, 2]; x = unit(np.cross((0, 0, 1), n)); x = x * np.sign(x @ M[:3, 0]); return put(M[:3, 3], np.stack([x, np.cross(n, x), n], 1))


# ---------------------------------------------------------------- what shells have done
HOLE, TORN, BURNT, SMOKE = rgb(13, 11, 9), rgb(236, 226, 196), rgb(104, 72, 40), rgb(38, 33, 27)
def scarred(c, hits, singed):
    """hits: (place, radius of the hole, how far its soot reaches, the set it belongs to, and for a shot that has only grazed the plate its way along it). A hole is torn: longer than wide, and bright only on the lip that the light falls on, since a pale ring round black is an eye; the plate is dented round it, and soot starts there and is drawn out backwards. Radius 0: only burnt.
    singed: how much thin smoke has drawn over all the rest, 0 to 1. The army's colour stays clean but for its edges, and `c.spared` keeps its share of anything else."""
    on = 1 - np.asarray(getattr(c, 'spared', 0.)); paint = on * (1 - c.team); edges = on * c.team * np.exp(-(c.edge / .3) ** 2) * .7
    def dark(k, colour): new = mix(c.col, colour, k); c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col)          # what is darker already stays
    if singed: dark(singed * step(.4, .68, cloud(c.P * V(.6, 1, .8), .24, 77, 3)) * paint, BURNT * .5)
    for p, r, far, *_ in hits:
        q = (c.P - p) * V(1, 1, .8); q[:, 0] *= np.where(q[:, 0] < 0, .65, 1.2); k = step(1.1, .15, np.linalg.norm(q, axis=1) / far + (.9 if r else .6) * (cloud(c.P * V(.7, 1.2, 1), .8 / far, 40, 2) - .5))
        dark(.8 * step(0, .45, k) * paint, BURNT); dark((.9 if r else .97) * step(.35 if r else .2, .9 if r else .7, k) * (paint + edges), SMOKE if r else SMOKE * .55)
    for i, (p, r, far, _, *way) in enumerate(hits):
        if not r: continue
        q = c.P - p
        if way: d = V(*way[0]); long = np.linalg.norm(d); q = q - np.outer(np.clip(q @ d / long, -long, long), d / long)
        else: d = V(np.cos(2.4 * i + .5), np.sin(2.4 * i + .5), .4); q = q - .4 * np.outer(q @ d, d) / (d @ d)
        e = np.linalg.norm(q, axis=1) / r; lit = (q @ -SUN) / (r * .67) / np.maximum(e, .3); e = e * (1 + 1.8 * (cloud((c.P - p) / r, .5, 9 + 5 * i, 2) - .5))
        c.col = c.col * (1 + .4 * lit * band(1.4, 2.6, e, .4) * paint)[:, None]; c.lay(.95 * step(.1, .6, lit) * band(1, 1.5, e, .16) * on, TORN); c.lay(step(1.16, .92, e) * on, HOLE); c.bare = np.maximum(c.bare, step(1.9, 1.5, e) * on)
