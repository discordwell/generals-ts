# What China's gattling cannon and bunker need of a turret: one that is painted and shaded as it stands in the game, with its guns raised (`raised`), skin torn open along a ragged line with a pale edge (`torn`), and a body seen from inside (`lining`)
from buildings.kit import *
from buildings import kit as toolbox
from buildings.warfactory_parts import finer, world

def raised(b, parts, pivot, degrees, above):
    """The parts that rise: what follows on them is built, painted and shaded as they stand in the game, `degrees` up round `pivot`, and laid down in the file, as the game's bones are at rest. above: what lies higher turns, so that its shade falls softly all round on what lies lower.
    Gives the matrix for `b.on(part, lean=..)`."""
    b.raised, b.above = (parts, put(pivot, about('y', -degrees)) @ put(-V(*pivot))), above; toolbox.Sky, tank.meshes = Turning, laid_down; return b.raised[1]
def laid_down(b, plain=tank.meshes):
    out = plain(b); parts, M = b.raised; back = np.linalg.inv(M)
    for name in parts:
        if name in out: out[name][0], out[name][1] = v_lean(back, out[name][0]), out[name][1] @ back[:3, :3].T
    return out
class Turning(toolbox.Sky):
    """The shade of a building of which the upper part turns (`b.on(part, turns=True)`)"""
    def __init__(s, b): tank.Sky.__init__(s, b); q = np.concatenate([s.hull, s.turret]).reshape(-1, 3); s.ROOM, s.above = 1000, b.above; s.mid = (q.min(0) + q.max(0)) / 2; s.hull, s.turret, s.ring = s.hull - s.mid, s.turret - s.mid, V(*b.ring, 0) - s.mid; s.SCALE = (s.ROOM - 8) / np.linalg.norm(np.ptp(q, axis=0))
    def of(s, at, normal, turns, n=90, low=-.25, near=.45, **k):
        up, out = at[:, 2] > s.above, np.zeros(len(at))
        for on, turret in ((up, True), (~up, False)):
            if on.any(): out[on] = tank.Sky.of(s, at[on] - s.mid, normal[on], turret, n, low, max(near, .2), **k)
        return out


# ---------------------------------------------------------------- what is torn
def torn(b, first, holes, rough=1.1):
    """What has been built since b.pieces had `first` entries is torn open at these places, (x, y, z, radius): cut along a ragged line, with a pale edge. Small things in the middle of a hole are gone."""
    def field(p): return np.min([np.linalg.norm(p - V(*h[:3]), axis=1) / h[3] + .8 * (cloud(p, .9 / h[3] ** .5, 9 + i, 2) - .5) for i, h in enumerate(holes)], 0)
    def cut(sh, M):
        size = lambda P: np.where(np.abs(field(P) - 1) < .5, rough, 99.); sh = finer(sh, M, size); f = field(world(M, sh.at)) - 1; at, no, flat, tri = [list(q) for q in (sh.at, np.asarray(sh.normal, float), sh.flat)] + [[]]
        def between(i, j): t = f[i] / (f[i] - f[j]); [q.append(q[i] + (q[j] - q[i]) * t) for q in (at, no, flat)]; return len(at) - 1
        for t in sh.tri:
            on = [k for k in range(3) if f[t[k]] > 0]
            if len(on) == 3: tri.append(tuple(t))
            elif len(on) == 1: a, u, v = np.roll(t, -on[0]); tri.append((a, between(a, u), between(a, v)))
            elif len(on) == 2: k = ({0, 1, 2} - set(on)).pop(); a, u, v = np.roll(t, -k); p, q = between(u, a), between(v, a); tri += [(u, v, q), (u, q, p)]
        if not tri: return None
        new = object.__new__(Sheet); new.__dict__ = dict(at=np.array(at), normal=unit(np.array(no)), flat=np.array(flat), tri=np.array(tri), edge=sh.edge); return new
    left = []
    for p in b.pieces[first:]:
        if len(p.places) > 1 or max(np.linalg.norm(np.ptp(sh.at, axis=0)) for sh in p.sheets) < 1.5: p.places = [M for M in p.places if field(world(M, p.sheets[0].at).mean(0)[None])[0] > 1]; left += [p] if p.places else []; continue
        p.sheets = [q for q in (cut(sh, p.places[0]) for sh in p.sheets) if q is not None]
        def pale(c, paint=p.paint): paint(c); k = step(1.13, 1.03, field(c.P)); c.lay(.7 * k, np.minimum(c.col * 1.7 + .1, 1)); c.edge = np.where(k > .3, 9, c.edge)
        p.paint = pale; left += [p] if p.sheets else []
    b.pieces[first:] = left
def lining(sheets): return [Sheet(sh.at, -np.asarray(sh.normal, float), sh.flat, sh.tri, sh.edge) for sh in sheets]          # the same body seen from inside


# ---------------------------------------------------------------- what stands still
