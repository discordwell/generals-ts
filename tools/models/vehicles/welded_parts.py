# The front of one car welded to the back of another: takes pieces out of another vehicle's program, fits them onto this one, and saws in two what goes through.
from vehicles.finds import *

ALL = lambda P: True


# ---------------------------------------------------------------- the front of another car
class Fit:
    """Lays one car onto another: along by pairs of places (there, here), and everything between them evenly; across and up by a number."""
    def __init__(f, along, across=1., up=1.): a, b = zip(*along); f.a, f.b, f.k = np.array([a[0] - 50, *a, a[-1] + 50], float), np.array([b[0] - 50, *b, b[-1] + 50], float), (across, up)
    def slope(f, x): i = np.clip(np.searchsorted(f.a, x) - 1, 0, len(f.a) - 2); return (np.diff(f.b) / np.diff(f.a))[i]
    def here(f, P, N): x = P[:, 0]; return np.c_[np.interp(x, f.a, f.b), P[:, 1] * f.k[0], P[:, 2] * f.k[1]], unit(np.c_[N[:, 0] / f.slope(x), N[:, 1] / f.k[0], N[:, 2] / f.k[1]])
    def there(f, P, N): x = np.interp(P[:, 0], f.b, f.a); return np.c_[x, P[:, 1] / f.k[0], P[:, 2] / f.k[1]], unit(np.c_[N[:, 0] * f.slope(x), N[:, 1] * f.k[0], N[:, 2] * f.k[1]])

def graft(v, other, fit, pick):
    """The pieces of another car for which pick(their corners there) is true, in its own paint, as `fit` lays them onto this one. It burns where this one does."""
    other.fires, other.singed = [], 0
    for p in other.pieces:
        if p.rolls or not pick(places(p)): continue
        M = p.places[0]; whole = len(p.places) == 2 and np.allclose(p.places[1], FLIP @ M)
        for M in [M] if whole else p.places:
            sheets = []
            for sh in p.sheets: new = copy.copy(sh); new.at, new.normal = fit.here(sh.at @ M[:3, :3].T + M[:3, 3], np.asarray(sh.normal) @ M[:3, :3].T); new.tri = sh.tri[:, ::-1] if np.linalg.det(M[:3, :3]) < 0 else sh.tri; sheets.append(new)
            def paint(c, p=p, M=M):
                P, N = fit.there(c.L, c.LN); back = np.linalg.inv(M); d = Canvas(M, P @ back[:3, :3].T + back[:3, 3], N @ back[:3, :3].T, c.edge); p.coat(d)
                for k in ('col', 'team', 'rough', 'bare', 'lies'): setattr(c, k, getattr(d, k))
                if hasattr(d, 'spared'): c.spared = d.spared
            v.add(sheets, paint, both=whole, fine=p.fine)

def cut(v, x, pick):
    """Saws the pieces for which pick(their corners) is true in two at x, so that what lies ahead can be another's."""
    was, v.pieces = v.pieces, []
    for p in was:
        P = places(p)
        if p.rolls or not pick(P) or P[:, 0].min() > x - .05 or P[:, 0].max() < x + .05: v.pieces.append(p); continue
        M = p.places[0]; n, d = M[0, :3], x - M[0, 3]          # the plane, in the piece's own space
        for s in (-1, 1):
            v.pieces.append(another(p, [new for new in (sawn(sh, n * s, d * s) for sh in p.sheets) if len(new.tri)]))
def sawn(sh, n, d):
    """What of a sheet lies where n times the place is more than d."""
    A = np.c_[sh.at, sh.normal, sh.flat]; s = sh.at @ n - d; tri, rows, made = [], [], {}
    def cross(i, j):
        k = (min(i, j), max(i, j))
        if k not in made: made[k] = len(A) + len(rows); t = s[i] / (s[i] - s[j]); rows.append(A[i] + (A[j] - A[i]) * t)
        return made[k]
    for t in sh.tri:
        poly = []
        for i, j in zip(t, np.roll(t, -1)):
            if s[i] >= 0: poly.append(i)
            if (s[i] >= 0) != (s[j] >= 0): poly.append(cross(i, j))
        tri += [(poly[0], poly[k], poly[k + 1]) for k in range(1, len(poly) - 1)]
    A = np.r_[A, np.array(rows)] if rows else A; use, tri = np.unique(np.array(tri, int), return_inverse=True); A = A[use]; new = copy.copy(sh); new.at, new.normal, new.flat, new.tri = A[:, :3], A[:, 3:6], A[:, 6:], tri.reshape(-1, 3); return new
