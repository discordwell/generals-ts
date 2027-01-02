# What a man has earned, and what shows that he was badly hurt and is well again (docs/men.md, "Who has lived long looks like it"). One finds the heroic one among his soldiers by it, without reading chevrons.
# The owner, 2027-01-02: "we can also have variants trigger on veterancy!"
# Veteran: one small thing. Elite: two more. Both are told apart from half the distance from which one plays, so they lie on neck, shoulders, breast or arms, in contrast, and show from behind as well. Heroic: one thing that is seen from where one plays. America has cloth in the army's colour and things from home, the GLA brass, chains and booty, China red silk and gold.
# Letters, on all men: x from veteran on, t and u from elite on, r heroic, w well again. Nobody else takes these five.
# What is heroic was tried in crowds of twenty recruits and one, by somebody who did not know what to look for. What he wears on his back alone is not found when he faces one: it has to lie on both shoulders, round the neck or on the head, light, large and closed.
# What he has stays his when he rises, and nothing here takes the place of what somebody may have had before: each thing lies where no trait of finds.py, china_finds.py and gla_finds.py lies, or fits on all of them. A man's page takes all of his with one line before its end: rank_finds.wear(m, RANKS).
from typing import NamedTuple
from body import *
import finds

RANKS = ('recruit', 'veteran', 'elite', 'heroic')
class Earned(NamedTuple):
    """shares: how many of the recruits, veterans, elite and heroic ones have it; they never fall. word: its name in the file; what: what it is; make: who makes it, a function of the man."""
    shares: tuple; word: str; what: str; make: object
def from_(rank, word, what, make, share=1.): return Earned(tuple(share if i >= RANKS.index(rank) else 0. for i in range(4)), word, what, make)
def wear(m, earned):
    """earned: {'x:1': from_('veteran', ...)}. The table of traits says how often (`shares`); the 99 in the name is for a page that does not read it, so that hardly a recruit has a thing that he has not earned."""
    was = m.only
    for key, e in earned.items(): m.only = key + '/99'; e.make(m)
    m.only = was
def words(earned, usual):
    """His CHOICES: of each letter its word and what each form of it is."""
    out = dict(usual)
    for key, e in earned.items(): out[key[0]] = (*out.get(key[0], (e.word,)), e.what)
    return out

# ---------------------------------------------------------------- cloth and where it lies
def hem(c, off, wide, colour, team=False): c.lay(band(off, off + wide, np.minimum(c.t, c.p.lv - c.t), .012), colour, .8, .012, team=team)
def round_neck(rows, drop, cols=14, wave=.05):
    """Cloth wound round his neck: rows of (height, radius, how much of `drop` it hangs lower in front)."""
    a = np.array(round_(cols)); cs = np.cos(np.radians(a)); R = []
    for z, r, k in rows: P = ring((-.06, 0, 0), r * .96, r * .92, r, r, 2., a); P[:, 2] = z - drop * k * np.clip(cs, 0, 1) ** 2 + wave * np.sin(np.radians(a) * 3 + z * 3); R.append(P)
    return np.array(R)
def lying(m, x, points, lift=.07):
    """Places (y, z) on his trunk, before him with x 2 and behind him with x -2, and the way out from it there. Below 8.4 they hang free, straight down."""
    P, N = [], []
    for y, z in points: p, n = m.body.near(V(x, y, max(z, 8.9))); n = unit(n * V(1, 1, .4)); P.append(V(p[0], y, z) + n * lift + V(np.sign(x) * .02 * max(0, 8.9 - z), 0, 0)); N.append(n)
    return np.array(P), np.array(N)
def strip(P, N, widths, thick=.05):
    """A band of cloth along a way, five points across."""
    T = unit(np.gradient(P, axis=0)); return np.array([[p + np.cross(n, t) * w * k / 2 + n * o for k, o in ((-1, -thick), (-.94, thick * .6), (0, thick), (.94, thick * .6), (1, -thick))] for p, n, t, w in zip(P, N, T, widths)])

def round_shoulders(cols, low=1.):
    """Where a heavy ring lies that rests on both shoulders and hangs before him: for a part k of its width, 0 at the neck and 1 outside, and o off him, a row of places. low: how far it hangs down."""
    a = np.array(round_(cols)); t = np.radians(a); ca, sa = np.cos(t), np.sin(t); f_, b_ = np.clip(ca, 0, 1), np.clip(-ca, 0, 1); out = unit(np.stack([ca * .8, sa * .35, np.full(cols, .70)], 1))
    def at(k, o):
        x = .96 * ca + k * (.62 * f_ - .74 * b_); y = (1.10 + 1.06 * k) * sa * (1 - .10 * f_); z = 12.40 + .24 * np.abs(sa) ** 3 - f_ ** 1.3 * (.85 + 2.15 * k) * low - b_ ** 1.5 * (.35 + 1.35 * k) * low - .50 * k * np.abs(sa) ** 2 - .35 * k * f_ * sa; return np.stack([x - .06, y, z], 1) + out * (o + .16)
    return at, out, np.stack([-sa, ca, 0 * ca], 1)
W_COLLAR = chain(('chest',), ('shoulder_l', lambda P: Y(P), 1.2, 2.2), ('shoulder_r', lambda P: -Y(P), 1.2, 2.2))
TWO, SIX, REST = (3, 9), (1, 5, 7, 11), (0, 2, 4, 6, 8, 10)          # of twelve round him: one on each shoulder, then four more before and behind, and then all others
def strung(m, name, which, k, o, net, paint, size=1., turn=0., low=1., fine=1., count=12):
    """Many of one thing strung round neck and shoulders; which of them. net(i): one of them, flat in x and y, its face to z; all have the picture of the first."""
    at, out, along = round_shoulders(count, low); P = at(k, o); P[[3, 9]] = at(k * .72, o * .35)[[3, 9]]          # those on the shoulders lie close
    for i in which:
        n = out[i]; x = unit(along[i] - n * (along[i] @ n)); y = np.cross(n, x); a = turn * i; M = np.stack([x * math.cos(a) + y * math.sin(a), y * math.cos(a) - x * math.sin(a), n], 1); m.add(f'{name}{i}', net(i) * size @ M.T + P[i], stuck(W_COLLAR, P[i]), paint(P[i], M), fine=fine, inside=tuple(P[i] - n), **({} if i == which[0] else {'like': f'{name}{which[0]}'}))

def arm_band(m, on, lo, hi, name, paint, thick=.09, fine=.9):
    """Something round both arms, from lo to hi, over whatever he wears there. on: a part, or all those of which he wears one."""
    on = [on] if isinstance(on, str) else list(on); R = []
    for t, o in ((0, -.14), (.06, thick * .8), (.5, thick), (.94, thick * .8), (1, -.14)): row, c = sleeve_of_all(m, on, 1, lo + (hi - lo) * t); d = row - c; d[:, 1] = 0; R.append(row + unit(d) * o)
    m.add(name, np.array(R), W_ARM, paint, both=True, fine=fine)
def shell(part, turn, z, off=.05, mid=V(-.05, 0, 0)):
    """The outer side of a helmet, which has an inner one as well: where it is at these angles (degrees, 90 is his left) and heights, and off it."""
    G = part.at(np.linspace(0, 1, 160), np.linspace(0, 1, 160, endpoint=False)).reshape(-1, 3) - mid; a, far = np.degrees(np.arctan2(G[:, 1], G[:, 0])), np.hypot(G[:, 0], G[:, 1]); out = []
    for t, h in zip(np.ravel(turn), np.ravel(z)): near = np.hypot((a - t + 180) % 360 - 180, (G[:, 2] - h) * 60) < 9; d = far[near].max() + off; out.append(mid + V(math.cos(math.radians(t)) * d, math.sin(math.radians(t)) * d, h))
    return np.array(out).reshape(*np.shape(turn), 3)
def sleeves_of(m): return [p.name for p in m.parts if p.name.startswith(('sleeve', 'arm-', 'forearm')) and p.net[..., 1].max() > 3]          # whatever he may have on his arms

# ---------------------------------------------------------------- America
PALE = rgb(250, 244, 226)
def neckerchief(m, name='neckerchief'):
    """A cream cloth with an edge in the army's colour, tied round his neck: its corner lies on his breast, and its knot stands out behind with two broad ends, so that one sees it from both sides."""
    def cloth(c): c.lay(c.all, PALE, .9); light(c, .06); c.glow += .06; folds(c, c.p.lu * .5, .5, 8, .05, .10, 1.4, (-.35, .35), seed=21)
    def edged(c): cloth(c); on = 1 - step(.10, .13, edge_of(c)); c.lay(on, ARMY, .9, .02, team=True)
    N = round_neck([(12.50, .62, 0), (12.60, .78, .1), (12.44, 1.00, .2), (12.18, 1.08, .4), (11.96, 1.02, .6), (11.94, .78, .6)], .34); m.add(name, N, W_NECK, cloth, fine=.9)
    P, n = lying(m, 2, [(0, 11.95), (0, 11.55), (0, 11.15), (0, 10.78)], .20); P[0] += V(.10, 0, .12); m.add(name + '-corner', np.array([[p + V(0, y * w, 0) + k * (.05 - .07 * y * y) for y in (-1, -.5, 0, .5, 1)] for p, k, w in zip(P, n, (1.02, .78, .42, .04))]), W_TRUNK, edged, loop=False, fine=1., inside=(0, 0, 11))
    b = V(-1.22, 0, 12.30); W = stuck(W_NECK, (-.9, 0, 12.1)); m.add(name + '-knot', pillow(tuple(b), (0, -1, 0), (0, 0, 1), (-1, 0, .35), .62, .52, .38, .17, sink=.10), W, cloth, loop=False, fine=.7)
    for i, (y, z, l) in enumerate(((.92, -.62, 1.25), (-.80, -.86, 1.20))): u = unit(V(-.42, y, z)); Q = np.array([b + V(-.14, 0, 0) + u * t * l + V(-.10 * math.sin(3 * t), 0, 0) for t in (0, .35, .7, 1.)]); m.add(f'{name}-end{i}', strip(Q, np.repeat(unit(V(-1, 0, .45))[None], 4, 0), (.22, .46, .60, .52), .03), W, edged, loop=False, fine=.8, inside=(0, 0, 11.6))

def silk(m, name='silk'):
    """A very long, broad scarf: cream and the army's colour in bands of unlike width, a broad one and a narrow one by turns: even ones are the stripes of two flags in red and in blue. It lies thick round neck and shoulders, and its two ends fall to the hollows of his knees, one on each side of what he has on his back; there they go with his legs, so that they fly as he runs. One sees it from above and behind."""
    def bands_(c, q, long_=2.5): f = (q / long_) % 1; on = np.maximum(band(.0, .38, f, .01), band(.72, .82, f, .01)); c.lay(c.all, PALE, .8); c.lay(on, ARMY, .8, team=True); light(c, .08); c.glow += ((1 - on) * .10)[..., None]
    def cloth(c): bands_(c, c.v * 8, 2.); folds(c, c.p.lu * .5, .8, 9, .07, .14, 1.4, (-.35, .35), seed=12)
    N = round_neck([(12.46, .76, 0), (12.64, .92, .1), (12.56, 1.16, .2), (12.36, 1.40, .35), (12.06, 1.54, .6), (11.84, 1.50, .8), (11.74, 1.22, .9)], .40, cols=16); N[..., 0] = N[..., 0] * .92 - .06; m.add(name, N, chain(('chest',), ('neck', Z, 12.1, 12.7)), cloth, fine=1.)
    for i, (s, low) in enumerate(((1, 4.5), (-1, 5.1))):
        z = np.array([12.15, 11.6, 10.9, 10.1, 9.3, 8.5, 7.6, 6.6, 5.6, low]); x = np.array([-1.12, -1.34, -1.44, -1.48, -1.50, -1.58, -1.72, -1.92, -2.12, -2.34]); y = s * np.array([.80, 1.06, 1.22, 1.28, 1.30, 1.32, 1.36, 1.42, 1.48, 1.52]); P = np.stack([x - .07 * np.sin(np.arange(10) * 1.9 + i), y, z], 1); n = np.repeat(unit(V(-1, s * .12, .25))[None], 10, 0); n[0] = unit(V(-.7, 0, .7))
        def w(Q, s=s): g = step(8.4, 6.2, Z(Q)) * .80; k = W_SPINE(Q); k = {b: v * (1 - g) for b, v in k.items()}; k['leg_l' if s > 0 else 'leg_r'] = g; return k
        def end(c): bands_(c, c.s + .3); c.H += .04 * np.sin(c.t / c.p.lv * 13 + .8 * np.sin(c.s * 1.3)); c.col = c.col * (1 - .25 * (1 - step(0, .10, c.p.lu - c.s)))[..., None]
        m.add(f'{name}-end{i}', strip(P, n, [.95, 1.20, 1.40, 1.48, 1.50, 1.52, 1.56, 1.60, 1.64, 1.66], .06), w, end, loop=False, fine=.9, inside=(0, 0, 9))

def sunflower(m, at=(-.06, -.16, 14.52), name='sunflower', r=1.40):
    """A sunflower that he wears on his head. Its leaves bend down round the crown, where a helmet and a soft hat are equally high, and keeps clear of whatever is under the band."""
    n = unit(V(-.02, -.10, .98)); x = unit(np.cross(V(1, 0, .2), n)); y = np.cross(n, x); c = V(*at) + n * .20; k = 28; a = np.arange(k) * 2 * np.pi / k; tip = np.where(np.arange(k) % 2, .76, 1.) * r * (1 + .05 * np.sin(a * 5 + 1)); W = HEAD; at_ = lambda q, o: c + np.outer(np.cos(a) * q, x) + np.outer(np.sin(a) * q, y) + n * (np.broadcast_to(o, (k,)) - .19 * np.broadcast_to(q, (k,)) ** 2)[:, None]
    def leaves(c_):
        q = np.hypot((c_.P - c) @ x, (c_.P - c) @ y); c_.lay(c_.all, rgb(246, 190, 30), .9); c_.lay(1 - step(.40, .62, q), rgb(226, 140, 22), .9); c_.H += .03 * np.cos(c_.v * 2 * np.pi * 14); light(c_, .10); c_.open = .7
    def seeds(c_): q = c_.u; c_.lay(c_.all, rgb(66, 40, 24), .95); c_.H += .05 * noise(c_.P, 16., 3); c_.lay(.6 * band(.45, .75, q, .05), rgb(104, 64, 32))
    m.add(name + '-leaves', np.array([at_(.05, -.05), at_(.30 * r, .03), at_(.62 * r, .07), at_(tip, .0 + .07 * np.cos(a * 3))]), W, leaves, fine=1.1, inside=tuple(c - n)); m.add(name, np.array([at_(.44 * r, .0), at_(.42 * r, .09), at_(.25 * r, .15), at_(0, .16)]), W, seeds, fine=1., inside=tuple(c - n))
    for i, (u, v) in enumerate(((-.5, .75), (-.9, .15))): d = x * u + y * v; side = np.cross(n, d); m.add(f'{name}-leaf{i}', np.array([[c + d * t * r * 1.05 + side * w * s * r - n * (.04 + .24 * (t * r) ** 2) for s in (-1, 0, 1)] for t, w in ((.5, .10), (.85, .26), (1.15, .20), (1.45, .02))]), W, lambda c_: (c_.lay(c_.all, rgb(86, 138, 44), .9), c_.lay(1 - step(.01, .03, np.abs(c_.v - .5)), rgb(140, 176, 84))), loop=False, fine=.7, inside=tuple(c - n * 2))

def lei(m, which=REST, name='lei'):
    """Large white blossoms from home, from an island: one on each shoulder, then six, and then a whole garland round his neck."""
    a = np.arange(10) * 2 * np.pi / 10; petal = .5 + .5 * np.cos(a * 5)
    net = lambda i: np.array([np.stack([np.cos(a) * q * (1 - .42 * w * (1 - petal)), np.sin(a) * q * (1 - .42 * w * (1 - petal)), np.full(10, z)], 1) for q, w, z in ((.10, 0, -.10), (.66, 1, -.02), (.70, 1, .10), (.34, .6, .16), (.0, 0, .10))])
    def paint(c0, M):
        def bloom(c): q = np.hypot(*np.moveaxis((c.P - c0) @ M, -1, 0)[:2]); c.lay(c.all, rgb(252, 248, 238), .8); c.lay(1 - step(.13, .26, q), rgb(252, 196, 60), .8); c.H += .03 * np.cos(c.v * 2 * np.pi * 5); c.glow += .14; c.open = .7
        return bloom
    strung(m, f'{name}{which[0]}-', which, .56, .30, net, paint, size=1.32, turn=2.4)
def owl_feathers(m, which=REST, name='plume', count=12):
    """Long white feathers of an owl, tipped with dark, which he finds one by one on his ways: one on each shoulder, then six, and then a whole collar."""
    t = np.linspace(0, 1, 6); wide = np.array([.10, .24, .30, .30, .22, .02])
    net = lambda i: np.array([[((-1, 0, 1)[j]) * w, .55 - 1.75 * q, .10 * (j == 1) + .16 * q * (1 - q) + .06 * (i % 2)] for q, w in zip(t, wide) for j in range(3)]).reshape(6, 3, 3)
    at, out, along = round_shoulders(count, .8); P = at(.78, .34); P[[3, 9]] = at(.66, .10)[[3, 9]]
    for i in which:
        n = unit(out[i] * V(1, 2.4, .62)); x = unit(along[i] - n * (along[i] @ n)); y = np.cross(n, x); M = np.stack([x, y, n], 1)
        def vane(c): q = c.u; c.lay(c.all, rgb(248, 244, 232), .9); c.lay(band(.52, .60, q + .10 * np.abs(c.v - .5), .02) + step(.84, .88, q), rgb(66, 54, 46), .9); c.lay(1 - step(.02, .04, np.abs(c.v - .5)), rgb(206, 190, 158), .8); c.glow += .12 * (1 - step(.84, .88, q))[..., None]; c.open = .7
        m.add(f'{name}{which[0]}-{i}', net(i) * 1.45 @ M.T + P[i], stuck(W_COLLAR, P[i]), vane, loop=False, fine=.9, inside=tuple(P[i] - n), **({} if i == which[0] else {'like': f'{name}{which[0]}-{which[0]}'}))
def winged(m, name='wing', on='helmet'):
    """The crown of his flying helmet is painted in the army's colour, and at each side of it stands a golden wing. So one knows him when he climbs out of a tank and runs for the next."""
    shell = m.part(on); u = np.linspace(shell.ku[8], 1, 6); net = shell.at(u, np.linspace(0, 1, 18, endpoint=False)); mid = V(-.05, 0, 13.4); net = mid + (net - mid) * 1.035
    def crown(c): c.lay(c.all, ARMY, .4, team=True); light(c, .08); c.lay(1 - step(.05, .07, c.u * c.p.lu), rgb(255, 206, 50), .4)
    m.add(name + '-crown', net, HEAD, crown, fine=1., inside=tuple(mid))
    ahead = np.array([(.50, 1.12, 13.55), (.20, 1.46, 14.35), (-.50, 1.84, 14.95), (-1.40, 2.20, 15.12), (-2.30, 2.52, 14.95)]); behind = np.array([(-.35, 1.12, 13.05), (-.90, 1.36, 13.28), (-1.45, 1.68, 13.62), (-1.95, 2.04, 14.06), (-2.48, 2.48, 14.72)])          # swept back and outwards: upright they were a rabbit's ears
    for s in (1, -1):
        M = V(1, s, 1); rows = np.array([[a + (b - a) * q + V(0, .10 * math.sin(math.pi * q), 0) for q in (0, .33, .66, 1)] for a, b in zip(ahead, behind)]) * M
        def gold_(c): q, k = c.v, c.u * 5; feather = np.abs((q * 1.0 + 4.2 * c.u) % .2 - .1) / .1; c.lay(c.all, rgb(255, 206, 50), .4); light(c, .08); c.glow += .18 * rgb(255, 206, 50); c.lay(.75 * step(.80, .95, feather) * step(.18, .26, q), rgb(206, 138, 26), .5, -.02); c.H += .04 * np.cos(feather * np.pi)
        m.add(f'{name}-{"l" if s > 0 else "r"}', rows, HEAD, gold_, loop=False, fine=1., inside=(0, 0, 13.5), **({'like': f'{name}-l'} if s < 0 else {}))
def ribbons(m, rows, name='ribbons', at=(.62, 10.95)):
    """Small bars of cloth on the breast of an officer, in the army's colour and cream: so many rows."""
    def bars(c): x = (c.v * 3) % 1; n = np.floor(c.v * 3); c.lay(c.all, ARMY, .8, team=True); c.lay(band(.34 + .1 * (n % 2), .66 - .1 * (n % 2), x, .04), PALE, .8); c.lay(1 - step(.03, .05, np.minimum(x, 1 - x)), rgb(40, 40, 48), .8)
    for i in range(rows): p, n = m.body.near(V(2, at[0], at[1] - .30 * i)); m.add(f'{name}{i}', finds.patch(m.body, tuple(p), 1.05, .25, 2, 4, lambda x, y: .06), stuck(W_TRUNK, p), bars, loop=False, fine=1.3, inside=p - n)

def strokes(m, name='strokes', at=10.42, w=.30, h=1.02):
    """Four strokes and one across them, painted on the breast of his vest as broad as a finger of his glove: five times he has come back."""
    def chalk(c): c.lay(c.all, PALE, .9); c.glow += .08; c.col = c.col * (.93 + .10 * cloud(c.P, 3., 5, 2))[..., None]
    for i, (y, lean, long_) in enumerate([(.60, 3, 1.), (.22, -2, 1.05), (-.16, 2, .97), (-.54, -3, 1.02), (.03, 62, 1.42)]): m.add(f'{name}{i}', finds.patch(m.body, (2, y, at), .17, h * long_, 4, 2, lambda x, y_, o=.035 + .02 * (i == 4): o, lean=lean), W_TRUNK, chalk, loop=False, fine=1., inside=(0, 0, at))
def hearts(m, on='sleeve', name='heart', turn=138, y=2.52, size=.86):
    """A red heart with a cream border on each sleeve: somebody at home has sewn them on. turn: 90 is the outer side of his arm, 180 its back; between them it is seen from the side and from behind."""
    a = np.radians(np.arange(16) * 22.5); hx, hy = 16 * np.sin(a) ** 3 / 17, (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a) + 2) / 17; part = m.part(on); R = []
    for k, o in ((0, .07), (.45, .07), (.74, .065), (1., .04)): t = np.radians(turn) + hx * k * size / .66; Q, N = finds.surface(part, np.stack([-.05 + 1.1 * np.cos(t), y - hy * k * size, 11.45 + 1.1 * np.sin(t)], 1)); R.append(Q + N * o)
    def sewn(c): edge = step(c.row(2) - .01, c.row(2) + .02, c.u); c.lay(c.all, rgb(224, 30, 42), .8); c.lay(edge, PALE, .9); c.glow += .08 * edge[..., None]
    m.add(name, np.array(R), W_ARM, sewn, both=True, fine=1.2, inside=(-.05, y, 11.45), point=False)
def tally_marks(m, places=((0, 14.16), (180, 14.10)), name='marks', on='helmet'):
    """Broad dark strokes on his white flying helmet, four and one across them, for each five times that he came down alive. places: at which angle, 90 is his left, and how high."""
    part = m.part(on)
    def ink(c): c.lay(c.all, rgb(22, 52, 104), .7)
    for q, (at, high) in enumerate(places):
        for i, (off, lean, h) in enumerate([(-21, 2, .74), (-7, -2, .78), (7, 3, .72), (21, -2, .76), (0, 58, .80)]):
            up = np.linspace(-.5, .5, 5) * h; turn = at + off * (1.35 if high > 14 else 1) + np.array([[math.tan(math.radians(lean)) * u * 52 + w * 6.4 for w in (-1, 1)] for u in up]); m.add(f'{name}{q}{i}', shell(part, turn, high + np.repeat(up[:, None], 2, 1) * (.72 if high > 14 else 1), .09 + .03 * (i == 4)), HEAD, ink, loop=False, fine=1., inside=(0, 0, 13.3))

# ---------------------------------------------------------------- China
GOLD, CLEAR_GOLD, DEEP_GOLD, RED = rgb(226, 178, 66), rgb(255, 206, 50), rgb(255, 180, 20), rgb(196, 26, 34)          # the clear and the deep one for large fields: the first is too near to sand from afar, and beside red a pale one looked like a bandage
def medal(m, name, p, n, W, r, ribbon=True):
    """A disc of gold on a dark ground, on a short red ribbon with golden edges. No sign on it."""
    x = unit(np.cross(V(0, 0, 1), n)); up = np.cross(n, x); M = np.stack([n, x, up], 1)
    def cloth(c): c.lay(c.all, RED, .8); hem(c, 0, .07, CLEAR_GOLD)
    if ribbon: m.add(f'{name}-ribbon', np.array([[p + x * a * r * .72 + up * (b + r * .8) + n * .06 for a in (-1, 0, 1)] for b in (-.10, .46)]), W, cloth, loop=False, fine=1.3, inside=p - n)
    def disc(c): q = np.hypot((c.P - p) @ x, (c.P - p) @ up) / r; c.lay(c.all, rgb(44, 22, 20), .6); on = 1 - step(.90, .94, q); c.lay(on, CLEAR_GOLD, .25); c.glow += (.18 * on)[..., None] * CLEAR_GOLD; c.lay(band(.56, .66, q, .02), GOLD * .7, .5, -.02)
    m.add(name, turned([(.0, r * 1.14), (.06, r * 1.20), (.10, r * 1.06), (.14, r * .88), (.16, 0)], 12, tuple(p + n * .04), M), W, disc, flat=1.5, fine=1.3)
def medals(m, places, name='medals', r=.38, lift=.12):
    """Medals on his breast, one at each of the places (y, z)."""
    for i, (y, z) in enumerate(places): p, n = m.body.near(V(2, y, z)); n = unit(n * V(1, 1, .5)); medal(m, f'{name}{i}', p + n * lift, n, stuck(W_TRUNK, p), r)
def neck_medal(m, name='medal', r=.48, out=.30):
    """One large medal that hangs before him on a broad red ribbon with golden edges. The ribbon lies round his neck, so that one sees from behind as well that he has it."""
    def cloth(c): c.lay(c.all, RED, .8); light(c, .05); hem(c, 0, .17, CLEAR_GOLD); c.glow += (.16 * (1 - step(.17, .19, np.minimum(c.t, c.p.lv - c.t))))[..., None] * CLEAR_GOLD          # more gold than red, or a red army's man seems to have none
    p, n = m.body.near(V(2, 0, 10.72)); n = unit(n * V(1, 0, .5)); c0 = p + n * (out + .10)
    for s in (1, -1):
        P = np.array([V(-1.28, 0, 12.02), V(-1.10, s * .62, 12.26), V(-.55, s * 1.12, 12.50), V(.18, s * 1.20, 12.44), V(.86, s * .88, 12.02), (c0 + V(.0, s * .46, .72)), c0 + V(0, s * .10, .34)]); N = np.array([unit(V(*q)) for q in ((-1, 0, .7), (-.8, s * .4, .9), (-.3, s * .5, 1), (.2, s * .5, 1), (.7, s * .3, .8), (1, 0, .4), (1, 0, .3))]); m.add(f'{name}-band{s + 1}', strip(P, N, [.62, .62, .62, .62, .60, .54, .42], .04), W_TRUNK, cloth, loop=False, fine=.9, inside=(0, 0, 11.2))
    medal(m, name, c0, n, stuck(W_TRUNK, p), r, ribbon=False)
def helmet_cord(m, on='helmet', z=13.62, name='cord'):
    """A thick golden cord round his helmet: on his breast the launcher hides what he has."""
    a = np.arange(20) * 18.; P = shell(m.part(on), a, np.full(20, z) + .05 * np.cos(np.radians(a)), .03)
    def gold_(c): c.lay(c.all, CLEAR_GOLD, .35); c.glow += .20 * CLEAR_GOLD; light(c, .1); c.H += .03 * np.sin(c.s * 24 + c.v * 6.3)
    m.add(name, pipe([tuple(q) for q in np.r_[P, P[:1]]], [(.10, .15)] * 21, 5, close=(False, False)), HEAD, gold_, fine=.9)
def gold_rings(m, on='sleeve', at=(3.44, 4.02), name='ring'):
    """A broad golden ring round each of his dark sleeves, above the elbow, where it is seen from behind as well."""
    def gold_(c): c.lay(c.all, CLEAR_GOLD, .4); c.glow += .20 * CLEAR_GOLD; light(c, .1); c.lay(band(.42, .58, c.u, .03), CLEAR_GOLD * .55, .7)          # no red between gold: on a red sleeve that is a flag
    arm_band(m, on, *at, name, gold_)
def rosette(c0, n, r, high=2.1, k=18):
    """The large flower of folded silk: rings of petals one above the other, the wide one below. high: how far it stands up, 1 is flat."""
    n = unit(V(*n)); x = unit(np.cross(V(0, 0, 1), n)); y = np.cross(n, x); a = np.arange(k) * 2 * np.pi / k; R = []
    for i, (q, o, w) in enumerate([(.30, -.06, 0), (1., -.02, .16), (.92, .16, .12), (.62, .12, .10), (.74, .30, .14), (.46, .28, .10), (.50, .42, .12), (.22, .40, .05), (0, .44, 0)]): d = q * r * (1 + w * np.cos(a * 6 + i * 1.6)); R.append(V(*c0) + np.outer(np.cos(a) * d, x) + np.outer(np.sin(a) * d, y) + n * (o * r * high + .05 * r * np.sin(a * 6 + i))[:, None])
    return np.array(R), x, y, n
def red_flower(m, name='flower', at=(-.24, 2.44, 12.52), r=1.56, ribbons=1.30, low=6.5):
    """The large flower of red silk that a hero of China gets. He wears it on his left shoulder, where his head hides it from no side. From it a ribbon falls down his breast and two long ones down his back, in the army's colour with broad golden edges. The tips of its petals and its heart are gold, so that one sees it in a red army as well."""
    c0 = V(*at); net, x, y, n = rosette(c0, V(-.06, .46, .88), r, high=1.35); B = solid('pack')
    def silk_(c):
        q = np.hypot((c.P - c0) @ x, (c.P - c0) @ y) / r; petal = .5 + .5 * np.cos(c.v * 2 * np.pi * 18); c.lay(c.all, rgb(238, 22, 34), .55); light(c, .08); c.col = c.col * (.86 + .16 * step(.1, .9, q))[..., None]; c.glow += .10 * V(1, .10, .12); c.H += .03 * petal
        on = np.maximum(step(.72, .77, q + .06 * petal), 1 - step(.20, .24, q)); c.lay(on, GOLD, .5); c.lay(on, DEEP_GOLD, .5); c.glow += (.16 * on)[..., None] * DEEP_GOLD
    m.add(name, net, stuck(W_ARM, (0, 1.50, 11.9)), silk_, fine=1.3, inside=tuple(c0 - n))
    def ribbon(c): c.lay(c.all, ARMY, .6, team=True); light(c, .05); e = np.minimum(c.t, c.p.lv - c.t); on = np.maximum(1 - step(.32, .34, e), 1 - step(.34, .37, c.p.lu - c.s)); c.lay(on, DEEP_GOLD, .5); c.glow += (.16 * on)[..., None] * DEEP_GOLD; c.H += .03 * np.sin(c.t / c.p.lv * 12 + c.s)
    for i, (s, end) in enumerate(((1, low), (-1, low + .7))):
        P = np.array([V(*q) for q in ((-1.30, s * 1.05, 12.50), (-2.10, s * ribbons, 12.20), (-2.22, s * (ribbons + .06), 11.5), (-2.02, s * (ribbons + .08), 10.5), (-1.80, s * (ribbons + .08), 9.4), (-1.74, s * (ribbons + .08), 8.2), (-1.78, s * (ribbons + .10), 7.0), (-1.90, s * (ribbons + .12), end))]); N = np.array([unit(V(*q)) for q in ((-.3, 0, 1), (-.7, 0, .7), (-1, 0, .1), (-1, 0, -.1), (-1, 0, 0), (-1, 0, .1), (-1, 0, .15), (-1, 0, .2))])
        m.add(f'{name}-ribbon{i}', strip(P, N, [.70, 1.05, 1.22, 1.28, 1.30, 1.32, 1.34, 1.36], .04), B, ribbon, loop=False, fine=.9, inside=(0, 0, 9.5))
    for i, (s, long_) in enumerate(((1, 9.1), (-1, 9.7))): e = 1.02 if s > 0 else 1.16; P, N = lying(m, 2, [(s * e, 11.95), (s * e, 11.3), (s * e, 10.6), (s * e, 10.1), (s * e, long_)], .34); m.add(f'{name}-before{i}', strip(np.r_[[V(.10, s * 1.30, 12.42)], P], np.r_[[unit(V(.3, 0, 1))], N], [.70, .88, .96, .98, 1.0, 1.02], .04), W_TRUNK, ribbon, loop=False, fine=.9, inside=(0, 0, 10.5))
def shoulder_boards(m, name='board', cord=True):
    """Broad stiff golden boards that stand out over both shoulders, with a long fringe round their outer end, and a cord from the right one to his breast. They lie outside the straps of his pack, and the army's bands below them stay free."""
    W = stuck(W_ARM, (0, 1.42, 11.9)); c, out, along = V(-.08, 1.78, 12.28), unit(V(0, .14, .99)), unit(V(0, .99, -.14)); side = V(1, 0, 0)
    def board(c_): c_.lay(c_.all, CLEAR_GOLD, .3); light(c_, .14); c_.glow += .26 * CLEAR_GOLD; q = (c_.P - c) @ np.stack([side, along], 1); e = np.maximum(np.abs(q[..., 0]) - .75, np.abs(q[..., 1]) - .73); field = 1 - step(-.10, -.07, e); c_.lay(field, ARMY, .8, team=True); c_.glow *= (1 - field)[..., None]; c_.lay(band(-.10, -.05, e, .012), RED, .6)          # the gold lies where his sleeves show the army's colour, so the middle of each board gives it back
    m.add(name, pillow(tuple(c - out * .04), side, along, out, 1.74, 1.72, .22, .12, sink=.10), W, board, loop=False, flat=2, both=True, fine=1.)
    def fringe(c_): k = c_.v * 11; own = step(.24, .28, np.abs(k % 1 - .5)); c_.lay(c_.all, CLEAR_GOLD * V(1, .96, .84), .5); light(c_, .10); c_.glow += .20 * CLEAR_GOLD; c_.lay(own, ARMY, .8, team=True); c_.glow *= (1 - own)[..., None]; c_.H += .05 * np.sin(k * 4 * np.pi)          # every second strand has the army's colour: the boards lie where his sleeves show it
    a = np.radians(np.linspace(-90, 90, 9)); rim = lambda k, o, d: np.array([c + side * math.sin(t) * .87 * k + along * (.50 + math.cos(t) * .44 * k) + out * o - V(0, 0, 1) * d for t in a]); m.add(name + '-fringe', np.array([rim(.9, .09, 0), rim(1.1, .07, .02), rim(1.20, .0, .28), rim(1.18, -.02, .52)]), W, fringe, loop=False, both=True, fine=.9, inside=tuple(c - along))
    roll = next((p for p in m.parts if p.name == 'blanket'), None)
    if roll is not None:          # from behind the blanket hides half of the boards, so golden cords are wound round it, and their tassels hang down
        N = roll.net; at = N.mean(1); wide = at[:, 1].max() - .22; up = np.argsort(at[:, 1]); thick = np.abs(N - at[:, None]).max((1, 2)).max() + .05
        def cord_(c_): c_.lay(c_.all, CLEAR_GOLD, .35); light(c_, .1); c_.glow += .22 * CLEAR_GOLD; c_.H += .03 * np.sin(c_.v * 2 * np.pi * 8 + c_.s * 30)
        for i, y in enumerate((-wide, wide)):
            c = np.array([np.interp(y, at[up, 1], at[up, k]) for k in range(3)]); a = np.radians(np.arange(12) * 30.); o = np.stack([np.cos(a), 0 * a, np.sin(a)], 1); w = .20; m.add(f'{name}-round{i}', np.array([c + o * (thick - .12) + V(0, -w, 0), c + o * thick + V(0, -w * .8, 0), c + o * (thick + .04), c + o * thick + V(0, w * .8, 0), c + o * (thick - .12) + V(0, w, 0)]), solid('pack'), cord_, fine=.8)
            b = c + V(-thick * .9, 0, -.1); m.add(f'{name}-tassel{i}', pipe([tuple(b + V(0, 0, -t)) for t in (0, .18, .42, 1.15)], [.08, .17, .14, .25], 8, close=(True, True)), solid('pack'), cord_, fine=.7)
    if cord:
        for i, (low, y) in enumerate(((10.55, -.95), (10.85, -.80))): P, N = lying(m, 2, [(-1.20, 11.45), (y - .18, low + .25), (y + .16, low), (-.40, 10.75), (-.10, 11.22)], .11); m.add(f'{name}-cord{i}', pipe([tuple(q) for q in P], [.055] * 5, 5, close=(True, True)), W_TRUNK, lambda c_: (c_.lay(c_.all, GOLD, .35), light(c_, .08), setattr(c_, 'H', c_.H + .02 * np.sin(c_.s * 40))), fine=.7)
def honours(m):
    """All that a hero of China gets: the boards on both shoulders and the red flower with its ribbons. Either by itself was overlooked in a crowd, both together never."""
    shoulder_boards(m); red_flower(m)

# ---------------------------------------------------------------- the GLA
BRASS, SHINE, STEEL = rgb(255, 212, 92), rgb(255, 232, 140), rgb(226, 232, 238)
def bright_belt(m, name='belt-rounds', before=.50, behind=.26, width=.66):
    """A second belt, of heavy cartridges polished bright on dark leather, from his left shoulder across breast and back to the right hip, over all that he wears."""
    way = [(1.06, 11.90), (.86, 11.30), (.42, 10.60), (-.14, 9.92), (-.72, 9.26), (-1.26, 8.66)]
    def rounds(c): d = c.s % .34 - .17; on = (1 - step(.125, .140, np.abs(d))) * band(.12, .88, c.v, .03); c.lay(c.all, rgb(40, 27, 22), .8); c.lay(on, BRASS, .3, .07); c.glow += (on * (.16 + .20 * (1 - step(.02, .07, np.abs(d + .03)))))[..., None] * BRASS; c.lay(on * step(.72, .76, c.v), rgb(220, 128, 60), .4)
    for x, tag, o in ((2, '', before), (-2, '-back', behind)): P, N = lying(m, x, way, o); m.add(name + tag, strip(P, N, [width] * 6, .07), W_TRUNK, rounds, loop=False, fine=1.1, inside=(0, 0, 10.3))
    top = np.array([(.72, 1.08, 12.18), (.30, 1.14, 12.50), (-.10, 1.15, 12.58), (-.52, 1.14, 12.48), (-.94, 1.08, 12.08)]); m.add(name + '-top', strip(top, np.array([unit(V(*q)) for q in ((.6, .1, .8), (.2, .1, 1), (0, .1, 1), (-.2, .1, 1), (-.6, .1, .8))]), [width] * 5, .07), W_TRUNK, rounds, loop=False, fine=.9, inside=(-.1, 1.1, 11))
def pins(m, name='pins', count=3, low=1.25, k=.52, o=.14, off=.52):
    """The rings of hand grenades on a chain as thick as a finger, round neck and shoulders: he has kept each."""
    at, out, _ = round_shoulders(20, low); ahead = np.clip(np.cos(np.radians(round_(20))), 0, 1); P = at(k, o) + out * (off * ahead ** .6)[:, None]; W = W_COLLAR
    def links(c): c.lay(c.all, STEEL, .25); c.glow += .10; link = np.sin(c.s * 9.5) > -.35; c.col = c.col * (.30 + .74 * link)[..., None]; c.glow *= link[..., None]; c.H += .04 * np.sin(c.s * 9.5)
    m.add(name + '-chain', pipe([tuple(q) for q in np.r_[P, P[:1]]], [.15] * 21, 5, close=(False, False)), W, links, fine=.8); t = np.radians(np.arange(11) * 36.)
    for j, i in enumerate((8, 10, 12)[:count]):
        n = unit(out[i] * V(1, 1, .2)); x = unit(np.cross(V(0, 0, 1), n)); c = P[i] + V(0, 0, -.48) + n * .05; m.add(f'{name}{j}', pipe([tuple(c + x * math.cos(q) * .36 + V(0, 0, 1) * math.sin(q) * .42) for q in t], [.10] * 11, 5, close=(False, False)), stuck(W, P[i]), lambda c: (c.lay(c.all, BRASS, .25), setattr(c, 'glow', c.glow + .16 * BRASS)), fine=.5, **({} if not j else {'like': name + '0'}))
def arm_rounds(m, name='arm-rounds', at=(2.50, 3.04)):
    """Cartridges round both his upper arms, points down, below what shows the army's colour."""
    def rounds(c): d = (c.v * 12) % 1 - .5; on = (1 - step(.34, .40, np.abs(d))) * band(.10, .90, c.u, .03); c.lay(c.all, rgb(40, 27, 22), .8); c.lay(on, BRASS, .3, .07); c.glow += (on * .20)[..., None] * BRASS; c.lay(on * step(.72, .78, c.u), rgb(220, 128, 60), .4)
    arm_band(m, sleeves_of(m), *at, name, rounds, .12, 1.)
def hub_cap(m, name='hubcap', at=(-.10, -2.16, 12.10), r=1.50, out=(-.06, -.62, .78), bones=None, metal=rgb(240, 245, 250)):
    """The hub cap of a car of the other side, polished to a mirror, as a guard on his right shoulder. He has painted its middle in the army's colour."""
    n = unit(V(*out)); x = unit(np.cross(V(1, 0, 0) if abs(n[0]) < .5 else V(0, 1, 0), n)); M = np.stack([n, np.cross(x, n), x], 1); c0 = V(*at)
    def steel(c):
        q = (c.P - c0) @ M; d = np.hypot(q[..., 1], q[..., 2]) / r; a = np.arctan2(q[..., 2], q[..., 1]); c.lay(c.all, metal, .15); light(c, .14); c.H += .05 * band(.86, .95, d, .02); hole = band(.60, .82, d, .02) * (np.cos(a * 8) > .62); c.lay(hole, rgb(74, 80, 88), .4, -.04); c.lay(1 - step(.42, .45, d), ARMY, .5, .03, team=True)
        c.glow += ((1 - hole) * step(.45, .49, d) * (.16 + .30 * np.exp(-((a - 1.1) / .35) ** 2)))[..., None] * metal
    m.add(name, turned([(-.04, r * .96), (.02, r), (.10, r * .97), (.13, r * .82), (.20, r * .45), (.26, r * .33), (.33, r * .16), (.34, 0)], 20, tuple(c0), M), bones or finds_right(stuck(W_ARM, (0, 1.50, 11.9))), steel, flat=1.3, fine=1.1)
def finds_right(w): return lambda P: {k.replace('_l', '_r'): x for k, x in w(P * V(1, -1, 1)).items()}          # weights of his right side, out of those of his left
def guards(m, brass=False, **cap):
    """What he has taken guards both his shoulders: a helmet on the left, a hub cap on the right. brass: both are brass, for a man who has white on head or back already, among which pale ones were overlooked. cap: where the hub cap sits, if his launcher needs the room."""
    taken_helmet(m, **(dict(shell=BRASS) if brass else {})); hub_cap(m, **(dict(metal=BRASS) if brass else {}), **cap)
def taken_helmet(m, name='booty', at=(-.16, 2.36, 12.00), shell=None):
    """A helmet of America's soldiers that he has tied over his left shoulder as a guard, so that one knows whom he has met. Across it lies a broad strip of the army's cloth. It sits where his head hides it from no side."""
    h = Man(cover=(rgb(232, 234, 228), rgb(242, 243, 238), rgb(206, 210, 206)) if shell is None else (shell, shell * V(1, 1.03, 1.12), shell * .88), strap=rgb(70, 68, 66)); h.helmet(wide=1.12, front=1.21, back=1.33, top=14.56); B = stuck(W_ARM, (0, 1.42, 11.9)); M = about('x', -38) @ about('z', 90)
    for p in h.parts:
        if p.name == 'chinstrap': continue
        q = m.add(f'{name}-{p.name}', p.net, B, None, loop=p.loop, flat=p.flat, both=False, fine=.9 if p.name == 'helmet' else .6, inside=(0, 0, 13.4)); rest = q.net.copy()
        def paint(c, old=p.paint, rest=rest, q=q):          # painted as it lies on a head
            P, N = c.P, c.N; c.P = (c.P - V(*at)) @ M / 1.42 + V(0, 0, 13.5); c.y, was = c.P[..., 1], c.y; old(c); q.name.endswith('helmet') and (c.lay(band(-.20, .20, c.y, .02), ARMY, .9, .03, team=True), setattr(c, 'glow', c.glow + .14 * (1 - np.clip(c.team, 0, 1))[..., None])); c.P, c.N, c.y = P, N, was
        q.net = ((rest - V(0, 0, 13.5)) * 1.42) @ M.T + V(*at); q.paint = paint; finished(q, at)
    F, _ = lying(m, 2, [(-1.15, 9.5), (-.55, 10.2), (.20, 11.0), (.80, 11.7)], .30); G, _ = lying(m, -2, [(.80, 11.7), (.20, 11.0), (-.55, 10.2), (-1.15, 9.5)], .30); [m.add(f'{name}-cord{i}', pipe([tuple(q) for q in way], [.09] * 4, 4, close=(True, True)), W_TRUNK, plain(rgb(240, 236, 220), .8), fine=.5) for i, way in enumerate((F, G))]
def finished(p, inside):
    """After its net has been moved: how it lies to itself, and which side of it is outside."""
    fresh = Part(p.name, p.net, p.bones, p.paint, p.loop, p.flat, None, False, p.fine, p.point, p.only, inside, p.like); p.__dict__.update(fresh.__dict__)

def car_discs(m, which=REST, name='disc'):
    """The small polished caps of all the wheels that he has driven away on, strung on a wire round his neck and shoulders."""
    a = np.arange(12) * np.pi / 6; net = lambda i: np.array([np.stack([np.cos(a) * q, np.sin(a) * q, np.full(12, z)], 1) for q, z in ((.66, -.05), (.72, .02), (.64, .12), (.30, .20), (0, .22))])
    def paint(c0, M):
        def steel(c): q = np.hypot(*np.moveaxis((c.P - c0) @ M, -1, 0)[:2]); c.lay(c.all, rgb(240, 245, 250), .2); light(c, .12); c.glow += (.22 * step(.20, .24, q))[..., None]; c.lay(band(.40, .47, q, .015), rgb(96, 104, 114), .4); c.lay(1 - step(.20, .24, q), ARMY, .5, team=True); u_, v_ = np.moveaxis((c.P - c0) @ M, -1, 0)[:2]; c.lay(band(.27, .375, q, .01) * (np.cos(np.arctan2(v_, u_) * 6) > .30), rgb(44, 48, 56), .6, -.02); dark = step(.60, .635, q); c.lay(dark, rgb(34, 38, 46), .6); c.glow *= (1 - dark)[..., None]          # a tyre's black round them: his coat is pale; six slots, so that it is a wheel and not the mark of an air force
        return steel
    strung(m, f'{name}{which[0]}-', which, .74, .36, net, paint, size=1.18)
def bag_cap(m):
    """A large hub cap on the back of his bag, which hides from behind what he has round his neck."""
    hub_cap(m, at=(-2.42, 0, 10.30), r=1.42, out=(-1, 0, .22), bones=solid('pack'))
def insulators(m, which=REST, name='insulator'):
    """A string of white porcelain off the masts of a power plant, round his neck and shoulders: one bell for each line that is dead. On his black clothes nothing shines like it."""
    a = np.arange(8) * np.pi / 4; net = lambda i: np.array([np.stack([np.cos(a) * q, np.sin(a) * q, np.full(8, z)], 1) for q, z in ((.60, -.06), (.68, .04), (.36, .17), (.44, .28), (.20, .42), (0, .44))])
    def paint(c0, M):
        def glaze(c): h = ((c.P - c0) @ M)[..., 2] / 1.15; c.lay(c.all, rgb(250, 250, 244), .15); c.glow += .18; c.lay(band(.155, .215, h, .01), rgb(120, 128, 132), .5); c.lay(step(.40, .42, h), ARMY, .5, team=True)
        return glaze
    strung(m, f'{name}{which[0]}-', which, .60, .26, net, paint, size=1.15)

# ---------------------------------------------------------------- well again
def gauze(c, along, wound=.21):
    """Gauze that has been worn for weeks: its turns, a little grey, and a strip of plaster."""
    c.lay(c.all, rgb(222, 212, 192), .95); q = along / wound; f = q % 1; c.H += .035 * step(0, .25, f) * (1 - .6 * step(.3, 1, f)); c.col = c.col * (1 - .18 * np.exp(-((f - .02) / .10) ** 2))[..., None] * (.90 + .14 * cloud(c.P, 2.2, 7, 2))[..., None]; c.open = .2
def sleeve_of_all(m, on, axis, q, turns=12):
    """The widest outline that the parts `on` have at q along an arm (axis 1) or a leg (axis 2), as a ring: what lies there fits over each of them, whichever of them he wears."""
    o = [k for k in range(3) if k != axis]; rows = []
    for name in on:
        F = m.part(name).net; k = F[:, :, axis].mean(1); i = np.argsort(k); F, k = F[i], k[i]; i = np.clip(np.searchsorted(k, q) - 1, 0, len(k) - 2)
        if k[0] <= q <= k[-1]: rows.append(F[i] + (F[i + 1] - F[i]) * (q - k[i]) / max(k[i + 1] - k[i], 1e-6))
    assert rows, (on, q); c = np.mean([r.mean(0) for r in rows], 0); a = np.arange(turns) * 2 * np.pi / turns; far = 0
    for r in rows: d = (r - c)[:, o]; t = np.arctan2(d[:, 1], d[:, 0]) % (2 * np.pi); i = np.argsort(t); far = np.maximum(far, np.interp(a, t[i], np.hypot(*d.T)[i], period=2 * np.pi))
    P = np.zeros((turns, 3)); P[:, axis] = q; P[:, o[0]] = c[o[0]] + far * np.cos(a); P[:, o[1]] = c[o[1]] + far * np.sin(a); return P, c
def round_limb(m, on, axis, lo, hi, name, side, W, slant=.05):
    """Gauze round an arm (axis 1) or a leg (axis 2), over what is there, from lo to hi. on: a part, or all those of which he wears one."""
    on = [on] if isinstance(on, str) else list(on); R = []
    for t, o in ((0, -.16), (.03, .05), (.25, .08), (.5, .06), (.75, .08), (.97, .05), (1, -.16)):
        row, c = sleeve_of_all(m, on, axis, lo + (hi - lo) * t); d = row - c; d[:, axis] = 0; row = row + unit(d) * o; row[:, axis] += slant * np.sin(np.arange(len(row)) * 2 * np.pi / len(row)); R.append(row)
    side(m.add(name, np.array(R), W, lambda c: gauze(c, c.P[..., axis] - lo + .14 * c.v), fine=.9))
def round_head(m, name='healed-head', front=(.69, 13.63), back=(1.0, 12.92), wide=.85, tall=.27):
    """Gauze round his head, from the brow down to the nape, below what he wears on it. front, back: how far from the middle and how high."""
    a = np.array(round_(16)); cs = np.cos(np.radians(a)); mid = (front[1] + back[1]) / 2 + (front[1] - back[1]) / 2 * cs; R = []
    for t, o in ((-.5, -.10), (-.47, .0), (0, .03), (.47, .0), (.5, -.10)): P = ring((-.02, 0, 0), front[0] + o, back[0] + o, wide + o, wide + o, 2.2, a); P[:, 2] = mid + t * tall; R.append(P)
    m.add(name, np.array(R), HEAD, lambda c: gauze(c, (c.u - .5) * tall + .16 * c.v, .17), fine=1.)
HAND = dict(arm='palm', arm_at=(6.25, 6.8), arm_bones=solid('hand_l'))          # for whose sleeves are not alike, or show the army's colour: round the hand
GAUZE = True          # False leaves it out of every man, for a game that does not know `healed` in models/traits.json5: its check refuses a thing that nobody ever wears
def healed(m, arm='sleeve', arm_at=(4.6, 5.25), arm_bones=W_ARM, leg='trouser', leg_at=(5.55, 6.15), head={}):
    """Who was badly hurt and is well again: gauze on head, left arm or right leg, one of them by his number. The table says `healed` of the letter w and no rank, and it is for all men. Never on the army's colour. None: not there, as the head of who wears a mask."""
    if not GAUZE: return
    was = m.only; n = 0
    for what in (head is not None and (lambda: round_head(m, **head)), arm and (lambda: round_limb(m, arm, 1, *arm_at, 'healed-arm', finds.left, arm_bones)), leg and (lambda: round_limb(m, leg, 2, *leg_at, 'healed-leg', finds.right, W_LEG))):
        if what: n += 1; m.only = f'w:{n}/99'; what()
    m.only = was
HEALED = {'w': ('healed', 'gauze round his head', 'gauze round his left arm', 'gauze round his right thigh')} if GAUZE else {}          # for his CHOICES
