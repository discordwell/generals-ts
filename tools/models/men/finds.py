# What only some of a kind have (docs/men.md, "No two quite alike"): small things of a man's own, each in a letter that one in so many wears, `c:1/12`. A man's page takes all of his with one line before its end: finds.wear(m, finds.RANGER).
# They change nobody's outline, lie on him and not in him, and say no word. Skin stays with the head, in its letter: cloth of a find may lie over it, and where a find shows more skin, the skin is there on everybody, below the cloth.
from typing import NamedTuple
from body import *

class Trait(NamedTuple):
    """One thing that only some have: one in `one_in`; its word in the file; what it is; who makes it, a function of the man. needs: a choice of another letter without which it is not there, `i:1`, as what lies on a helmet needs the helmet."""
    one_in: int; word: str; what: str; make: object; needs: str = ''
side_by_side = lambda traits: [(letter, t) for letter, ts in traits.items() for t in ([ts] if isinstance(ts, Trait) else ts)]
def wear(m, traits):
    """All that a kind of men has of it, by its letter; several in one letter exclude each other. Where everybody else has that letter in another form, as sleeves and helmet, the page has made that as 1 and the first rare one is 2."""
    m.needs = {**getattr(m, 'needs', {}), **{letter: t.needs for letter, t in side_by_side(traits) if t.needs}}
    for letter, t in side_by_side(traits): m.only = f'{letter}:{len({p.only for p in m.parts if p.only and p.only[:2] == letter + ":"}) + 1}/{t.one_in}'; t.make(m)
    m.only = None
def words(traits, usual):
    """His CHOICES: of each letter its word and what each form of it is. usual: the same of what everybody has."""
    out = dict(usual)
    for letter, t in side_by_side(traits): out[letter] = (*out.get(letter, (t.word,)), t.what)
    return out

# ---------------------------------------------------------------- to lay something on him
def surface(part, P):
    """The point of a part's surface nearest to each of P, and its normal there; Part.near goes by steps of a fifteenth of a unit, which is too coarse for the edge of a card."""
    u, v = np.linspace(0, 1, 120), np.linspace(0, 1, 120, endpoint=not part.loop); G = part.at(u, v); Q, N = [], []
    for p in np.asarray(P, float).reshape(-1, 3):
        i, j = np.unravel_index(((G - p) ** 2).sum(-1).argmin(), G.shape[:2]); a = np.clip(np.linspace(u[i] - .012, u[i] + .012, 41), 0, 1); b = np.linspace(v[j] - .012, v[j] + .012, 41); b = b % 1 if part.loop else np.clip(b, 0, 1)
        g = part.at(a, b); k, l = np.unravel_index(((g - p) ** 2).sum(-1).argmin(), g.shape[:2]); k, l = np.clip((k, l), 1, 39); Q.append(g[k, l]); n = np.cross(g[k, l + 1] - g[k, l - 1], g[k + 1, l] - g[k - 1, l]); N.append(unit(n) * part.sign)
    return np.array(Q), np.array(N)
def patch(part, at, w, h, rows, cols, lift, up=(0, 0, 1), lean=0.):
    """A net of rows by cols points that lies on a part of him: w wide and h high round the place nearest to `at`, leaning so many degrees to the right for who looks at it. lift(x, y): how far off the surface, x and y from -1 to 1. Its rows go from below upwards, its columns from left to right."""
    c, n = [q[0] for q in surface(part, [at])]; u = V(*up); u = unit(u - n * (u @ n)); r = np.cross(u, n); a = math.radians(lean); u, r = u * math.cos(a) + r * math.sin(a), r * math.cos(a) - u * math.sin(a)
    x, y = np.meshgrid(np.linspace(-1, 1, cols), np.linspace(-1, 1, rows)); q, n = surface(part, c + n.reshape(1, 3) * .3 + x.reshape(-1, 1) * r * w / 2 + y.reshape(-1, 1) * u * h / 2); return (q + n * np.array([lift(a, b) for a, b in zip(x.ravel(), y.ravel())])[:, None]).reshape(rows, cols, 3)
def tucked(part, turn, w, h, rows, cols, lift, lean=0., under=.05):
    """The same for paper whose foot is under the band round a helmet, so much of it; turn: 90 is his left side, -90 his right."""
    k = part.ku; u = k[4] + .5 * (k[5] - k[4]) + .010; v = np.linspace(0, 1, 400, endpoint=False); edge, above = part.at(np.array([u, u + .02]), v); j = np.abs((np.degrees(np.arctan2(edge[:, 1], edge[:, 0])) - turn + 180) % 360 - 180).argmin(); way = unit(above[j] - edge[j]); off = h / 2
    for _ in range(5): net = patch(part, edge[j] + way * off, w, h, rows, cols, lift, lean=lean); off += (edge[j] - net[0].mean(0)) @ way - under
    return net
def right(part):
    """What was made for his left side alone is on his right side alone."""
    M = V(1, -1, 1); bones, paint = part.bones, part.paint
    def painted(c): c.P, c.N, c.y = c.P * M, c.N * M, -c.y; paint(c); c.P, c.N, c.y = c.P * M, c.N * M, -c.y
    part.net = part.net * M; part.sign = -part.sign; part.bones = lambda P: {k.replace('_l', '_r'): w for k, w in bones(P * M).items()}; part.paint = painted; part.places = part.places[:1]; return part
def left(part): part.places = part.places[:1]; return part

# ---------------------------------------------------------------- paper
def worn(c, x, y, w, h, paper):
    """Paper that has been carried for months: its border rubbed brown, soft stains, and a crease across one corner."""
    d = np.minimum(w / 2 - np.abs(x), h / 2 - np.abs(y)); c.lay(c.all, paper, .6); c.col = c.col * (.93 + .09 * cloud(c.P, 4.5, 11, 2))[..., None]; c.lay(.55 * (1 - step(.0, .035, d + .02 * cloud(c.P, 9., 5, 2) - .01)), paper * V(.60, .52, .40))
    k = x * .8 + y * .6 - .30; c.H -= .02 * np.exp(-(k / .012) ** 2); c.lay(.45 * np.exp(-(k / .010) ** 2), paper * V(.70, .64, .54))
def spade(x, y, r):
    """Where the sign of spades is, r from its middle to its tip, which points up."""
    x, y = np.abs(x) / r, y / r; e = .05 / max(r / .16, 1); inside = lambda d: 1 - step(-e, e, d)
    t = np.clip((1 - y) / 1.18, 0, 1); leaf = np.where(y < 1, x - .74 * t ** 1.18, 9); leaf = np.where(y < -.18, 9, leaf); lobe = np.hypot(x - .37, y + .24) - .385; stem = np.where((y < -.1) & (y > -.98), x - .055 - .30 * np.clip((-y - .42) / .56, 0, 1) ** 2, 9)
    return np.maximum(np.maximum(inside(leaf), inside(lobe)), inside(stem))

# The owner, 2027-01-01: "one with an ace of spaces taped to his helmet". It is the first of them and stays.
def ace(m, on='helmet', w=1.18, h=1.34, tape=.16, over=.84, name='ace', turns=(66, -111)):
    """A playing card, the ace of spades, its sign alone and no letter on it, its foot at the band of his helmet; and another one. They are twice as large as life, and dark tape goes round each and from one to the other over the crown: so one reads them from where one plays. At one corner the tape has come off, and the card stands up there.
    turns: 90 is his left side, -90 his right. One sits ahead on the left and one behind on the right: whichever way he runs one sees a card nearly from before, where of two that sit straight on the sides one sees from ahead and from behind none. Between them is room for what others have under the band and at the back. over: how wide the strip over the crown is."""
    part = m.part(on); W_, H_ = w + 2 * tape, h + 2 * tape; lift = lambda x, y: .050 + .13 * max(0, .55 * x + .6 * y - .80) ** 1.4 + .012 * (1 - x * x) - .06 * step(-.85, -1, y); TAPE = rgb(34, 35, 38)
    def card(c):
        x, y = (c.v - .5) * W_, (c.u - .5) * H_; worn(c, x, y, w, h, rgb(250, 244, 226)); ink = rgb(14, 14, 18); c.lay(spade(x, y + .02, .56), ink, .5); [c.lay(spade(k * x + w / 2 - .105, k * y - h / 2 + .125, .062), ink, .5) for k in (1, -1)]
        d = np.maximum(np.abs(x) - w / 2, np.abs(y) - h / 2) + .012 * np.sin(23 * x + 17 * y); stuck_ = step(.10, .0, (x - w / 2) * .7 + (y - h / 2) * .7 + .17); on_ = step(-.045, -.030, d) * stuck_; c.lay(on_, TAPE, .85, .02); c.H += on_ * .010 * np.sin(31 * (x - y)); c.open = .8; c.glow += (.10 * (1 - on_) * (c.col.mean(-1) > .5))[..., None]
    def strip(c): c.lay(c.all, TAPE, .85); c.H += .012 * np.sin(c.s * 26 + 3 * c.t); c.col = c.col * (.9 + .2 * cloud(c.P, 5, 3, 2))[..., None]
    nets = [tucked(part, turn, W_, H_, 7, 6, lift, lean=6 if turn > 0 else -6) for turn in turns]; a, b = (net[-2].mean(0) for net in nets); side = unit(np.cross(V(0, 0, 1), (b - a) * V(1, 1, 0)))
    if over: q = np.array([[a + (b - a) * t + side * over / 2 * e for e in (-1, 0, 1)] for t in np.linspace(0, 1, 6)]); on_it, n = surface(part, q.reshape(-1, 3) * V(1, 1, 0) + V(0, 0, 15.2)); m.add(name + '-strip', (on_it + n * .045).reshape(q.shape), HEAD, strip, loop=False, fine=.8, inside=(0, 0, 13.2))
    for k, net in enumerate(nets): m.add(name + ('' if k == 0 else str(k + 1)), net, HEAD, card, loop=False, fine=2.0, inside=(0, 0, 13.2), **(dict(like=name) if k else {}))

def photograph(m, on='helmet', turn=-60, lean=-11, w=.74, h=.82, name='photo'):
    """A small photograph with a white border, tucked in beside the bracket: somebody at home before a pale sky, as small as that."""
    part = m.part(on); net = tucked(part, turn, w, h, 5, 4, lambda x, y: .045 - .075 * step(-.75, -1, y) + .10 * max(0, y - .2) ** 2 * (.5 - .5 * x), lean=lean)
    def picture(c):
        k = .56 / .74; x, y = (c.v - .5) * w * k, (c.u - .5) * h * k; worn(c, x / k, y / k, w, h, rgb(250, 248, 240)); a = np.maximum(np.abs(x) - w * k / 2 + .060, np.abs(y - .03) - h * k / 2 + .092); on_ = 1 - step(-.008, .008, a); c.lay(on_, mix(np.broadcast_to(rgb(150, 176, 190), c.P.shape), rgb(206, 204, 184), step(.22, -.12, y)), .4)
        c.lay(on_ * step(-.10, -.13, y), rgb(122, 136, 84)); body = np.maximum(np.abs(x + .015) - .125 + .12 * step(-.16, -.02, y), y + .01); c.lay(on_ * (1 - step(-.008, .008, body)), rgb(186, 62, 54)); q = np.hypot((x + .015) / .095, (y - .065) / .115)
        c.lay(on_ * (1 - step(.92, 1.08, q)), rgb(70, 46, 34)); c.lay(on_ * (1 - step(.88, 1.1, np.hypot((x + .015) / .058, (y - .050) / .075))), rgb(214, 164, 128)); c.open = .9; c.glow += .10 * (1 - on_)[..., None]
    m.add(name, net, HEAD, picture, loop=False, fine=2.1, inside=(0, 0, 13.2))

# ---------------------------------------------------------------- what he wears
def pushed_up(m, on='helmet', z=13.84, turn=180, name='shades', lens=rgb(16, 16, 20), gleam=rgb(46, 44, 50), frame=rgb(30, 30, 34)):
    """Sunglasses pushed up on what he wears on his head; turn 180: at its back, with the arms going forward."""
    part = m.part(on); a = np.linspace(-48, 48, 11); R = []; out = lambda phi, z_: V(math.cos(math.radians(turn + phi)) * 2.2, math.sin(math.radians(turn + phi)) * 2.2, z_)
    top = z + .25 - .07 * (a / 48) ** 2; low = z - .27 + .24 * np.exp(-(a / 8) ** 2) + .17 * np.abs(a / 48) ** 4
    for t, o in ((0, .05), (.04, .16), (.5, .22), (.96, .17), (1, .05)): q, n = surface(part, [out(p, l + (h - l) * t) for p, l, h in zip(a, low, top)]); R.append(q + n * o)
    def pane(c): c.lay(c.all, frame, .5); e = np.minimum(c.s, c.p.lu - c.s); b = np.abs(c.v - .5); on_ = step(.055, .075, e) * band(.035, .47, b, .01); q = (c.c - z) / .2; c.lay(on_, mix(np.broadcast_to(lens, c.P.shape), gleam, .8 * step(-.7, 1.1, q)), .2); c.glow += (on_ * band(-.035, .035, c.v - .70 - .05 * q, .012) * band(-.55, .75, q, .12) * .95)[..., None] * V(1, .98, .92); c.open = .6
    m.add(name, np.array(R), HEAD, pane, loop=False, fine=1.5, inside=(0, 0, 13.2))
    for s, side in ((1, ''), (-1, '2')):
        q, n = surface(part, [out(s * p, z_) for p, z_ in ((46, z + .10), (58, z + .07), (70, z + .03), (82, z - .02))]); m.add(name + '-arm' + side, pipe(q + n * .05, [(.04, .07)] * 4, 4, close=(False, True)), HEAD, plain(frame, .6), fine=.5)

def bandage(m, arm='forearm1', side='right', start=4.62, end=5.52, name='bandage'):
    """Gauze wound round a lower arm, its end held by a strip of plaster."""
    F = m.part(arm).net; k = F[:, :, 1].mean(1); mid = F.mean(1); rows = []
    for t, o in ((0, -.03), (.02, .045), (.25, .07), (.5, .055), (.75, .07), (.98, .045), (1, -.03)):
        y = start + (end - start) * t; i = np.clip(np.searchsorted(k, y) - 1, 0, len(k) - 2); q = (y - k[i]) / (k[i + 1] - k[i]); row = F[i] + (F[i + 1] - F[i]) * q; c = mid[i] + (mid[i + 1] - mid[i]) * q; rows.append(row + unit(row - c) * o)
    def gauze(c):
        c.lay(c.all, rgb(226, 218, 200), .95); q = (c.y - start + .16 * c.v) / .21; f = q % 1; c.H += .035 * step(0, .25, f) * (1 - .6 * step(.3, 1, f)); c.col = c.col * (1 - .16 * np.exp(-((f - .02) / .10) ** 2))[..., None] * (.94 + .1 * cloud(c.P, 2.6, 7, 2))[..., None]; c.open = .2
        d = np.maximum(np.abs(c.y - start - .47) - .13, np.abs(c.v - .5) * c.p.lv - .24); c.lay(1 - step(-.01, .01, d), rgb(206, 178, 146), .7, .02)
    p = m.add(name, np.array(rows), W_ARM, gauze, fine=.9); return right(p) if side == 'right' else left(p)

def tally(m, on='stock', at=(-2.05, .2, .52), count=5, w=.72, h=.40, name='tally', space='weapon', bones='weapon', up=(0, 0, 1), base=None, chalk=rgb(206, 202, 186), lean=0., both=False):
    """Strokes somebody scratched into the paint: four, and one across them."""
    part = m.part(on); base = m.look['gun'] * .88 if base is None else base; sides_ = ((name, V(1, 1, 1)),) + (((name + '-2', V(1, -1, 1)),) if both else ())
    def strokes(c):
        x, y = (c.v - .5) * w, (c.u - .5) * h; c.lay(c.all, base, .7)
        for k in range(min(count, 4)): x0 = (k - 1.5) * .135; d = np.maximum(np.abs(x - x0 - .05 * (k % 2 - .5) * y / h - .02 * np.sin(y * 20 + k)) - .021, np.abs(y - .012 * (k % 3 - 1)) - h * .36); c.lay(.92 * (1 - step(-.008, .010, d)), chalk, .9)
        if count > 4: d = np.maximum(np.abs(y - x * .42) - .021, np.abs(x) - w * .42); c.lay(.92 * (1 - step(-.008, .010, d)), chalk, .9)
    for n, M in sides_: m.add(n, patch(part, V(*at) * M, w, h, 2, 3, lambda x, y: .018, up=up, lean=lean), solid(bones), strokes, loop=False, space=space, fine=1.5, inside=V(*at) * V(1, 0, 1))

def soft_hat(m, cover=None, name='hat', band_=True):
    """A soft hat with a brim all round, in place of a helmet, in its cloth and with the army's band. It stays within what one sees of the helmet from above, but for the brim."""
    C = m.look['cover'] if cover is None else cover; a = np.array(m.DOME); t = np.radians(a); cs, sn = np.cos(t), np.sin(t); R = []
    for z, k, out in [(13.60, .90, 0), (13.56, 1.03, 0), (13.50, 1.50, 1), (13.545, 1.52, 1), (13.64, 1.10, .1), (13.68, 1.06, 0), (13.96, 1.05, 0), (14.28, 1.01, 0), (14.47, .84, 0), (14.55, .48, 0), (14.55, 0, 0)]:
        P = ring((-.05, 0, 0), 1.02 * k, (1.01 - .15 * out) * k, .93 * k, .93 * k, 2.1, m.DOME); P[:, 2] = z + .06 * cs * (z < 14.4) + out * (.13 * np.abs(sn) ** 3 - .10 * np.clip(cs, 0, 1) + .12 * np.clip(-cs, 0, 1) + .035 * np.sin(3 * t + .7)); R.append(P)          # its sides and its back are turned up a little, out of the way of what he has on his back; before his face it hangs
    def paint(c):
        c.lay(c.all, camo(c, *C, size=.85, seed=23, k=.8)); drape(c, .035, 1.5, (1, 1, 1)); brim = (c.u > c.row(2)) * (c.u < c.row(4)); [seam(c, np.where(brim, (c.u - c.row(3)) * c.p.lu - q, 9), .018, .012, .10) for q in (.10, .20, .30)]; c.col = c.col * (1 - .45 * (1 - step(c.row(2) - .01, c.row(2) + .01, c.u)))[..., None]
        on = band(c.row(5) - .002, c.row(6), c.u, .004); c.lay(on, ARMY if band_ else C[2], .9, .03, team=band_); loops = np.abs((c.v * 12) % 1 - .5) * c.p.lv / 12; c.lay(on * (1 - step(.035, .05, loops)), C[2] * .9, .9, .02)
    return m.add(name, np.array(R), HEAD, paint, fine=1.1)

def bear(m, at=(-1.74, -.04, 10.42), name='bear', fur=rgb(160, 104, 56), ribbon=rgb(196, 44, 48), bones=None):
    """A small stuffed bear that sits strapped to the back of his pack and looks at what they leave behind. at: the middle of its back."""
    c = V(*at); W = solid('pack') if bones is None else bones; up = about('y', -90); place_ = lambda net: net * V(1, 1, 1) + c; pale = mix(fur, rgb(232, 204, 160), .6)
    def plush(c_, k=1.): c_.lay(c_.all, fur * k, .95); c_.col = c_.col * (.90 + .18 * cloud(c_.P, 5., 4, 2))[..., None]; c_.H += .02 * noise(c_.P, 14., 3)
    def belly(c_): plush(c_); q = c_.P - c; c_.lay((1 - step(.13, .17, np.hypot(q[..., 1], (q[..., 2] + .16) * .85))) * (q[..., 0] < -.2), pale, .95, .02); c_.lay(band(.20, .27, q[..., 2], .01), ribbon, .8, .03)
    def face_(c_):
        plush(c_); q = c_.P - c; [c_.lay((1 - step(.026, .036, np.hypot(np.abs(q[..., 1]) - .095, q[..., 2] - .53))) * (q[..., 0] < -.3), rgb(20, 18, 18), .25)]
    def snout(c_): c_.lay(c_.all, pale, .95); q = c_.P - c; c_.lay(1 - step(.035, .045, np.hypot(q[..., 1], q[..., 2] - .475)), rgb(40, 28, 24), .4); c_.lay((np.abs(q[..., 1]) < .010) * (q[..., 2] < .46), rgb(60, 40, 32), .6)
    add = lambda part, net, paint, **k: m.add(f'{name}-{part}', place_(net), W, paint, **{**dict(fine=1.2), **k})
    add('body', turned([(-.42, 0), (-.40, .16), (-.22, .27), (.02, .25), (.20, .17), (.30, .12)], 8, (-.24, 0, 0), up), belly); add('head', turned([(-.25, 0), (-.20, .15), (-.04, .25), (.12, .22), (.22, .10), (.25, 0)], 8, (-.24, 0, .49), up), face_); add('snout', turned([(0, .115), (.07, .10), (.13, .05), (.14, 0)], 6, (-.44, 0, .44), about('y', 180)), snout, fine=1.4)
    for s, side in ((1, ''), (-1, '2')):
        add('ear' + side, turned([(-.05, .02), (-.04, .09), (.03, .09), (.05, 0)], 6, (-.24, s * .18, .72), about('y', 180)), lambda c_: (plush(c_), c_.lay((c_.u > c_.row(2) + .05) * 1., pale, .95)), fine=1.)
        add('arm' + side, pipe([(-.26, s * .17, .16), (-.38, s * .30, -.02), (-.46, s * .30, -.16)], [.075, .085, .075], 5), plush, fine=.8); add('leg' + side, pipe([(-.28, s * .14, -.32), (-.50, s * .20, -.37), (-.68, s * .23, -.36)], [.095, .10, .095], 5), lambda c_: (plush(c_), c_.lay((c_.u > c_.row(2) + .02) * 1., pale, .95)), fine=.8)
    def web(c_): c_.lay(c_.all, m.look['web'], .9); seam(c_, np.minimum(c_.t, c_.p.lv - c_.t) - .03, .012, .01, .1)
    a = np.radians(np.linspace(-95, 95, 9)); add('strap', np.array([[(-.20 - .315 * math.cos(x), .36 * math.sin(x), z) for z in (-.10, .01)] for x in a]), web, loop=False, fine=.7, inside=tuple(c))

def mug(m, at=(-.72, -1.1, 8.42), name='mug', enamel=rgb(226, 220, 200), rim=rgb(44, 66, 110)):
    """A tin mug with chipped enamel that hangs by its handle from his belt."""
    (q,), (n,) = surface(m.body, [at]); n = unit(n * V(1, 1, 0)); side = np.cross(V(0, 0, 1), n); M = np.stack([V(0, 0, 1), side, n], 1) @ about('y', 14); c = q + n * .27 + V(0, 0, -.06); W = stuck(W_TRUNK, q)
    def cup(c_): c_.lay(c_.all, enamel, .4); inner = step(c_.row(3) - .01, c_.row(3) + .01, c_.u); c_.col = c_.col * (1 - .25 * inner)[..., None]; c_.lay(np.maximum(band(c_.row(2) - .05, c_.row(3) + .02, c_.u, .01), step(.66, .72, noise(c_.P, 7., 6)) * (1 - inner) * .9), rim, .5)
    m.add(name, c + turned([(-.20, 0), (-.20, .17), (.20, .21), (.20, .18), (-.14, .14), (-.15, 0)], 9) @ M.T, W, cup, flat=2, fine=1.2); m.add(name + '-handle', c + np.array(pipe([(.13, .18, 0), (.14, .33, 0), (-.02, .36, 0), (-.13, .30, 0), (-.13, .16, 0)], [.03] * 5, 4, up=(0, 0, 1), close=(False, False))) @ M.T, W, plain(rim, .5), fine=.5)

def paperback(m, at=(.02, 1.76, 6.72), name='book', cover=rgb(206, 92, 40), pages=rgb(226, 214, 182)):
    """A paperback that looks out of the pocket on his thigh, read to pieces. No title."""
    R = about('x', -4) @ about('y', 9); c0 = V(.05, 1.62, 6.15)
    def paint(c): q = (c.P - V(*at)) @ R; c.lay(c.all, cover, .8); c.lay((np.abs(q[..., 1]) < .052) * ((q[..., 2] > .36) + (q[..., 0] > .25)), pages, .9); c.lay(band(.12, .26, q[..., 2], .006) * (np.abs(q[..., 1]) >= .052), rgb(236, 206, 120), .8); c.lay(.5 * step(.60, .70, noise(c.P, 8., 9)), pages)
    m.add(name, V(*at) + block([-.42, .42], -.29, .29, -.085, .085, .02) @ np.stack([V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)], 1).T @ R.T, stuck(W_LEG, c0), paint, flat=3, fine=1.1)

def socks(m, at=(-1.2, .0, 8.70), name='sock', wool=rgb(226, 216, 192), stripes=(rgb(190, 52, 44), rgb(52, 122, 84))):
    """Two striped socks that are not a pair, hung over his belt behind to dry."""
    for i, (y, foot, stripe) in enumerate(((-.42, 1, stripes[0]), (.16, -1, stripes[1]))):
        (q,), (n,) = surface(m.body, [V(at[0], at[1] + y, at[2])]); n = unit(n * V(1, 1, 0)); side = np.cross(V(0, 0, 1), n) * foot; c = q + n * .10
        def knit(c_, stripe=stripe): c_.lay(c_.all, wool, .95); c_.lay((np.sin(c_.s * 30) > .1) * (c_.s < .62), stripe, .95); c_.lay(step(1.02, 1.06, c_.s) + (c_.s < .07), stripe, .95); c_.H += .008 * np.sin(c_.v * 60)
        m.add(f'{name}{i}', pipe([c + V(0, 0, .12), c + V(0, 0, -.2), c + V(0, 0, -.50), c + V(0, 0, -.72) + side * .10, c + V(0, 0, -.78) + side * .34], [(.135, .05), (.13, .05), (.125, .05), (.12, .055), (.10, .05)], 6, up=tuple(n)), stuck(W_TRUNK, q), knit, fine=1.)

def glove(m, at=(-.50, -1.42, 8.50), name='glove', leather=rgb(150, 84, 40), high=2.0):
    """A pitcher's old glove that hangs at his belt: a round pocket, four fat fingers and a thumb, and a web between."""
    (q,), (n,) = surface(m.body, [at]); n = unit(n * V(1, 1, 0) + V(0, 0, .12)); side = unit(np.cross(V(0, 0, 1), n)); up = -np.cross(n, side) * -1; k = high / 2.5; c = q + n * .16 - V(0, 0, 1.05 * k); t = np.arange(28) * 2 * np.pi / 28; W = stuck(W_TRUNK, q)
    finger = lambda a: 1.24 + .050 * np.cos((a - np.pi / 2) * 11.) - .10 * np.abs(a - np.pi / 2); thumb = lambda a: .98 + .20 * np.exp(-((a - .36) / .24) ** 2); a_ = (t + np.pi / 2) % (2 * np.pi) - np.pi / 2; far = np.where((a_ > .85) & (a_ < 2.75), finger(a_), np.where(a_ <= .85, thumb(a_), .92)); far = np.where(a_ < -.4, .78, far) * k
    rows = [(0, .02), (.45, .05), (.74, .24), (.92, .30), (1.01, .17), (.95, .0)]; net = np.array([[c + (side * math.cos(a) * .88 + V(0, 0, 1) * math.sin(a)) * r * f + n * h * (1 if r else 1) for a, r in zip(t, far)] for f, h in rows])
    def hide(c_):
        q_ = c_.P - c; x, z = (q_ @ side) / k / .88, q_[..., 2] / k; a, rad = np.arctan2(z, x), np.hypot(x, z); c_.lay(c_.all, leather, .75); c_.col = c_.col * (.86 + .24 * cloud(c_.P, 2.2, 5, 2))[..., None]; front = c_.u < c_.row(4)
        for g in np.pi / 2 + (np.arange(5) - 2) * .571: c_.lay(.85 * front * (1 - step(.015, .035, np.abs(a - g) * rad)) * step(.50, .62, rad) * (a > .7) * (a < 2.9), leather * .36, .9, -.03)
        c_.lay(.55 * front * np.exp(-(rad / .55) ** 4), leather * .62); web_ = front * band(.42, .86, a, .03) * step(.62, .66, rad); c_.lay(web_, leather * .55); c_.lay(web_ * (np.sin(a * 42) * np.sin(rad * 24) > .25), leather * 1.35); c_.lay(front * band(.90, .95, rad, .01) * (a < .2) * (np.sin(a * 46) > 0), rgb(226, 204, 160))
    m.add(name, net, W, hide, flat=1, fine=1., inside=tuple(c - n))

def cushion(m, at=(.12, -1.88, 11.88), lean=37, size=(2.45, 1.62), name='cushion', cord=rgb(232, 220, 186)):
    """A plump sofa cushion tied onto his right shoulder, for the tube to lie on: in the army's colour, with a cream cord along its seam and a tassel at each corner. Pressed flat where the tube lies, it bulges on both sides of it."""
    c = V(*at); out = about('x', lean) @ V(0, 0, 1); wide = about('x', lean) @ V(0, 1, 0); W = solid('shoulder_r'); L_, B = size[0] / 2, size[1] / 2; t = np.radians(np.arange(14) * 360 / 14); R = []
    for x in (-1, -.94, -.78, -.42, 0, .42, .78, .94, 1):
        e = abs(x) ** 3.2; b, h = B * (1 - .07 * (1 - x * x)), .50 * (1 - e) ** .6 + .02; row = []
        for a in t: y, z = math.copysign(abs(math.cos(a)) ** .9, math.cos(a)) * b, math.sin(a) * h * (1 - .35 * abs(math.cos(a)) ** 6); z -= (.34 * (1 - .6 * x * x) * math.exp(-((y + .42) / .34) ** 2)) * (z > 0); row.append(c + V(x * L_ * (1 + .05 * abs(math.cos(a)) ** 6), 0, 0) + wide * y + out * z)
        R.append(row)
    R = [[np.mean(R[0], 0)] * 14] + R + [[np.mean(R[-1], 0)] * 14]
    def cloth(c_):
        q = c_.P - c; x, y, z = q[..., 0], q @ wide, q @ out; c_.lay(c_.all, ARMY, .9, team=True); k = np.cos(x * 5.2) * np.cos(y * 5.2); c_.col = c_.col * (.90 + .13 * step(.1, .4, k))[..., None]; c_.H += .02 * step(.1, .4, k); drape(c_, .05, 1.3, (1, 1, 1)); edge = np.maximum(np.abs(x) / L_, np.abs(y) / B); c_.lay((1 - step(.03, .05, np.abs(z))) * step(.86, .92, edge), cord, .9, .04)
    m.add(name, np.array(R), W, cloth, fine=.9)
    for i, (x, y) in enumerate(((-1, -1), (-1, 1), (1, -1), (1, 1))): p = c + V(x * L_ * 1.02, 0, 0) + wide * y * B * .98; m.add(f'{name}-tassel{i}', pipe([p, p + V(x * .06, 0, -.09), p + V(x * .07, 0, -.20), p + V(x * .07, 0, -.44)], [.05, .10, .07, .12], 5, up=(0, 1, 0)), W, lambda c_: (c_.lay(c_.all, cord, .9), c_.lay(band(.16, .22, c_.s, .01), cord * .6)), fine=.6)

def bare_arms(m, name, skin, start=3.05):
    """Bare arms up to the gloves, for who has his sleeves rolled up: the right one from below the sleeve on, the left one from the shoulder on, since one in some pushes that sleeve up so far (`unlike_sleeves`). Both share one picture."""
    R = [(1.75, .53, .52, .54, .52), (2.25, .56, .54, .57, .55), (2.75, .53, .51, .55, .52), (3.25, .46, .46, .49, .47), (3.75, .42, .42, .43, .43), (4.35, .43, .42, .43, .47), (4.85, .42, .42, .44, .43), (5.35, .35, .36, .37, .36), (5.8, .29, .30, .33, .32), (6.12, .25, .26, .32, .31)]
    m.forearms(start, name, skin); paint = m.parts.pop().paint; net = limb([((-.05, y, 11.45), a, b, l, r, 2.) for y, a, b, l, r in R], round_(10), ((0, 0, 1), (1, 0, 0))); arm = m.add(name, net, W_ARM, paint, fine=.9); k = next(i for i, q in enumerate(R) if q[0] >= start); other = m.add(name + '-right', net[k:], W_ARM, paint, like=name); other.ku = arm.ku[k:]; right(other)
def unlike_sleeves(m, short=2.42, long=4.85, name='sleeve'):
    """His rolled sleeves, the left one pushed up as far as the shoulder and the other let down below the elbow, both crooked. They take the picture of the two that everybody else wears: `name`."""
    usual = m.part(name); net = usual.net; y = net[..., 1].mean(1); end = y.max() - .10; mid = net.mean(1, keepdims=True); wide = np.linalg.norm(net - mid, axis=-1).mean(1)          # its last five rows are the roll
    for until, side, tag, slant in ((short, left, '-left', .07), (long, right, '-right', -.09)):
        roll = np.arange(len(net)) >= len(net) - 5; top = min(2., until - 1.); to = np.where(roll, y + until - end, np.where(y > top, top + (y - top) * (until - .34 - top) / (y[~roll].max() - top), y)); size = np.interp(np.where(roll, until - .3, to), y[~roll], wide[~roll]) / np.interp(np.where(roll, end - .3, y), y[~roll], wide[~roll])          # as wide as a sleeve is there
        N = mid + (net - mid) * size[:, None, None]; N[..., 1] += (to - y)[:, None]; d = N - N.mean(1, keepdims=True); N[..., 1] += slant * np.sign(d[..., 2]) * np.abs(d[..., 2] / .6) * step(top + .2, until - .3, to)[:, None]; side(m.add(name + tag, N, W_ARM, usual.paint, like=name))

def face(m, name, skin, hair, lip=False, **k):
    """A head under a helmet or a hood with brows of its own colour. lip: a moustache of that colour."""
    look = m.look; m.look = {**look, 'hair': hair}; m.head(name, skin=skin, **k); m.look = look; p = m.part(name); old = p.paint
    def paint(c):
        old(c); y, z = np.abs(c.y), c.z; on = np.exp(-((z - 12.893 + y * .16 + .5 * y * y) / .042) ** 4) * (1 - step(.20, .28, y)) * step(.15, .55, c.x); c.lay(.72 * on, hair * (.9 + .25 * cloud(c.P * V(3, 6, 1), 2., 8, 2))[..., None]); c.H += .035 * on
    if lip: p.paint = paint
    return p

# ---------------------------------------------------------------- more of it
def toothbrush(m, on='helmet', turn=82, lean=24, name='brush', colour=rgb(96, 190, 168)):
    """A toothbrush under the band of his helmet: in the field one cleans everything with it."""
    part = m.part(on); k = part.ku; u = k[4] + .5 * (k[5] - k[4]); v = np.linspace(0, 1, 400, endpoint=False); G = part.at(np.array([u, u + .02]), v); j = np.abs(np.degrees(np.arctan2(G[0, :, 1], G[0, :, 0])) - turn).argmin(); p = G[0, j]; way = unit(G[1, j] - p); n = surface(part, [p])[1][0]; side = np.cross(way, n); a = math.radians(lean); way = way * math.cos(a) + side * math.sin(a)
    q, n = surface(part, [p + way * t for t in (-.10, .12, .40, .58, .66, .90)]); P = q + n * np.array([-.04, .04, .05, .06, .07, .10])[:, None]; m.add(name, pipe(P, [(.034, .022), (.034, .022), (.030, .022), (.026, .02), (.060, .024), (.056, .022)], 6, up=tuple(n[2]), close=(False, True)), HEAD, plain(colour, .5), fine=1.1)
    d = unit(P[5] - P[4]); m.add(name + '-hair', pillow((P[4] + P[5]) / 2 + n[5] * .01, np.cross(d, n[5]), d, n[5], .10, .22, .12, .02, sink=0), HEAD, lambda c: (c.lay(c.all, rgb(236, 232, 216), .9), c.lay(.5 * band(-.05, .05, np.abs(c.v - .5), .02), rgb(150, 190, 214))), loop=False, flat=3, fine=1.1)

def feather(m, on='hood', name='feather'):
    """The feather of a hawk, its quill between the rags of his hood."""
    part = m.part(on); way = np.array([(.46, 1.2, 13.30), (.30, 1.3, 13.56), (.06, 1.3, 13.88), (-.22, 1.25, 14.20), (-.46, 1.15, 14.44), (-.62, 1.05, 14.58)]); q, n = surface(part, way); P = q + n * np.array([.0, .07, .12, .16, .20, .22])[:, None]; d = unit(np.gradient(P, axis=0)); w = np.array([.02, .09, .15, .16, .11, .0])
    net = np.array([[p - np.cross(d_, n_) * k + n_ * .02, p + n_ * .035, p + np.cross(d_, n_) * k * .7 + n_ * .0] for p, d_, n_, k in zip(P, d, n, w)])
    def plume(c):
        s = c.u; c.lay(c.all, rgb(150, 108, 66), .8); c.lay(.9 * step(-.2, .25, np.sin((s + .10 * np.abs(c.v - .5)) * 34)) * step(.2, .3, s), rgb(62, 42, 30)); c.lay(1 - step(.16, .26, s), rgb(226, 216, 196)); c.lay(step(.90, .93, s), rgb(230, 222, 206)); c.lay(1 - step(.012, .022, np.abs(c.v - .5) * c.p.lv), rgb(220, 204, 170)); c.open = .6
    m.add(name, net, part.bones, plume, loop=False, fine=1.6, inside=(0, 0, 13.2))

def daisies(m, on='hood', name='daisy'):
    """Two daisies that he has put in his hood."""
    part = m.part(on)
    for i, (at, r) in enumerate((((.02, -1.25, 14.10), .19), ((-.08, -1.3, 13.74), .155))):
        (q,), (n,) = surface(part, [at]); x = unit(np.cross(n, V(0, 0, 1))); y = np.cross(x, n); a = np.arange(12) * np.pi / 6; k = np.where(np.arange(12) % 2, .66, 1.) * r
        net = np.array([np.repeat((q + n * .09)[None], 12, 0), q + n * .085 + np.outer(np.cos(a), x) * .05 + np.outer(np.sin(a), y) * .05, q + n * .075 + np.outer(np.cos(a) * k, x) + np.outer(np.sin(a) * k, y)])
        def bloom(c): c.lay(c.all, rgb(238, 236, 226), .9); c.lay(1 - step(.05, .065, c.s), rgb(232, 184, 46), .9, .03); c.open = .7
        m.add(f'{name}{i}', net, part.bones, bloom, fine=1.2, point=False, inside=tuple(q - n))

def spectacles(m, name='spectacles', wire=rgb(168, 132, 62)):
    """Round ones of thin gold wire. They keep clear of his brows."""
    a = np.radians(np.arange(12) * 30.)
    def ring_at(s): c = V(.70, s * .30, 13.325); right_ = unit(V(.20 * -s, 1, 0)); return np.array([c + np.outer(np.cos(a) * r, right_) + np.outer(np.sin(a) * r * .92, V(0, 0, 1)) + V(o, 0, 0) for r, o in ((.150, .0), (.172, .014), (.190, .0))])
    for s, side in ((1, ''), (-1, '2')):
        m.add(name + side, ring_at(s), HEAD, lambda c: (c.lay(c.all, wire, .4), setattr(c, 'open', .8)), fine=.6, inside=(0, 0, 13.3)); m.add(name + '-arm' + side, pipe([(.69, s * .48, 13.35), (.42, s * .70, 13.37), (.0, s * .80, 13.35), (-.18, s * .80, 13.26)], [.018] * 4, 3, close=(False, True)), HEAD, plain(wire, .4), fine=.4)
    m.add(name + '-bridge', pipe([(.715, -.125, 13.36), (.765, 0, 13.385), (.715, .125, 13.36)], [.016] * 3, 3, close=(False, False)), HEAD, plain(wire, .4), fine=.4)

def chart(m, name='chart', at=(.62, 1.32, 8.72)):
    """A map, rolled, that he has put under his belt."""
    (q,), (n,) = surface(m.part('belt'), [at]); n = unit(n * V(1, 1, 0)); d = unit(V(0, 0, 1) + np.cross(V(0, 0, 1), n) * .30); c = q + n * .05; r = .15
    def paper(c_):
        c_.lay(c_.all, rgb(226, 216, 188), .9); c_.col = c_.col * (.94 + .09 * cloud(c_.P, 2.2, 6, 2))[..., None]; seam(c_, np.where(c_.v < .5, (c_.v - .25) * c_.p.lv, 9), .02, .02, .25); end = np.maximum(step(c_.p.ku[-2] - .002, c_.p.ku[-2] + .002, c_.u), 1 - step(c_.p.ku[1] - .002, c_.p.ku[1] + .002, c_.u)); k = (c_.P - c) @ np.stack([n, np.cross(d, n)], 1); c_.lay(.7 * end * (np.sin(np.hypot(*np.moveaxis(k, -1, 0)) * 90 + np.arctan2(k[..., 1], k[..., 0])) > .2), rgb(130, 112, 84))
        z = (c_.P - c) @ d; c_.lay(band(.62, .72, z, .008), rgb(178, 44, 40), .8, .02)
    m.add(name, pipe([c + d * t for t in (-.86, -.3, .4, 1.06)], [r] * 4, 8, up=tuple(n), close=(True, True)), stuck(m.part('belt').bones, q), paper, flat=2, fine=1.)

def silk(m, name='silk', colour=rgb(232, 224, 200)):
    """A silk scarf wound close round his neck, inside the hose of his mask."""
    a = np.array(round_(12)); cs = np.cos(np.radians(a)); R = []
    for z, f, r, k in ((12.50, .58, .58, 0), (12.54, .68, .70, .1), (12.36, .78, .82, .3), (12.12, .80, .90, .5), (11.98, .74, .88, .5)): P = ring((-.05, 0, 0), f, r, r, r, 2., a); P[:, 2] = z - .14 * k * np.clip(cs, 0, 1) + .05 * np.sin(np.radians(a) * 2 + z * 4); R.append(P)
    def cloth(c): c.lay(c.all, colour, .6); folds(c, c.p.lu * .5, .4, 9, .05, .08, 1.3, (-.25, .25), seed=12); [c.lay(band(q - .05, q + .05, c.s + .05 * np.sin(c.v * 12.6), .01), rgb(150, 44, 46)) for q in (.34,)]
    m.add(name, np.array(R), W_NECK, cloth, fine=.9)

def taped(m, name='tape'):
    """Silver tape over two places where his suit was torn, on the thigh and on the other shin: one plain strip each, since a cross of two looks like a figure from above."""
    def silver(c): c.lay(c.all, rgb(172, 176, 176), .45); c.col = c.col * (.93 + .10 * cloud(c.P, 2, 3, 2))[..., None]
    leg = m.part('trouser'); lift = lambda o: lambda x, y: o - .03 * (abs(x) > .99)
    for i, (at, lean, o, side) in enumerate((((.9, 1.15, 6.05), 24, .035, left), ((.9, 1.3, 2.75), -10, .04, right))): side(m.add(f'{name}{i}', patch(leg, at, 1.05, .34, 2, 5, lift(o), lean=lean), W_LEG, silver, loop=False, fine=.9, inside=(0, .8, at[2])))

def duck(m, at=(1.2, -.62, 10.35), name='duck'):
    """A small yellow duck of rubber that hangs on the strap of his harness: whoever washes things all day needs one."""
    (q,), (n,) = surface(m.body, [at]); n = unit(n * V(1, 1, 0)); side = np.cross(V(0, 0, 1), n); c = q + n * .26; M = np.stack([side, n, V(0, 0, 1)], 1); W = stuck(W_TRUNK, q); yellow = rgb(250, 208, 34)
    def body(c_): c_.lay(c_.all, yellow, .4); light(c_, .05); c_.open = .4
    def head(c_):
        body(c_); x = (c_.P - c) @ M; d = np.hypot(x[..., 0] - .20, x[..., 2] - .285); c_.lay(1 - step(.020, .030, d), rgb(24, 22, 22), .3)
    m.add(name, c + turned([(-.27, 0), (-.25, .05), (-.16, .12), (0, .165), (.13, .13), (.20, .0)], 8) * V(1, .9, .82) @ M.T, W, body, flat=1, fine=.8)
    m.add(name + '-head', c + (turned([(-.115, 0), (-.08, .08), (0, .112), (.08, .08), (.115, 0)], 7) + V(.15, 0, .235)) @ M.T, W, head, fine=1.3); m.add(name + '-bill', c + (turned([(0, .05), (.06, .045), (.11, 0)], 5) * V(1, 1.1, .6) + V(.245, 0, .215)) @ M.T, W, plain(rgb(232, 112, 28), .5), fine=.8)
    m.add(name + '-cord', pipe([c + V(0, 0, .12), c + V(0, 0, .42) - n * .10, c + V(0, 0, .62) - n * .22], [.014] * 3, 3), W, plain(rgb(60, 60, 58)), fine=.4)

# ---------------------------------------------------------------- mended, and beads
def mended(m, on='trouser', at=(.9, .86, 4.85), w=.62, h=.66, colour=rgb(120, 92, 66), thread=rgb(206, 192, 156), lean=7, bones=W_LEG, side=left, name='mended', rough=1., up=(0, 0, 1)):
    """A piece of other cloth sewn on by hand, with stitches one can count. rough: how large and uneven they are."""
    part = m.part(on)
    def cloth(c):
        x, y = np.abs(c.v - .5) * w, np.abs(c.u - .5) * h; d = np.minimum(w / 2 - x, h / 2 - y); c.lay(c.all, colour, .95); c.col = c.col * (.90 + .16 * cloud(c.P, 2.4, 8, 2))[..., None]; drape(c, .03, 1.6); along = np.where(w / 2 - x < h / 2 - y, (c.u - .5) * h, (c.v - .5) * w); c.lay(band(.035, .10, d, .008) * (np.sin(along * 52 / max(rough, .6)) > .25), thread, .9, .02)
    return side(m.add(name, patch(part, at, w, h, 4, 4, lambda x, y: .035 - .03 * (max(abs(x), abs(y)) > .99), lean=lean, up=up), bones, cloth, loop=False, fine=1.1, inside=(0, .8, at[2]) if bones is W_LEG else (-.05, at[1], 11.45) if bones is W_ARM else (0, 0, at[2])))
neatly = lambda m, colour, **k: mended(m, **{**dict(w=.60, h=.56, colour=colour, thread=colour * .55, lean=0, rough=.6), **k})          # China mends with its own cloth, and straight
def patched_sleeve(m, on='sleeve', **k): mended(m, on, **{**dict(at=(-.05, 3.06, 12.2), w=.74, h=.64, bones=W_ARM, up=(0, -1, 0), side=left), **k})
def beads(m, on='sash', at=(.95, .78, 8.55), name='beads', colour=rgb(214, 132, 44), other=rgb(60, 104, 112)):
    """A string of beads that hangs out of his belt."""
    (q,), (n,) = surface(m.part(on), [at]); n = unit(n * V(1, 1, .0)); r = np.cross(V(0, 0, 1), n); t = np.arange(14) * 2 * np.pi / 14; c = q + n * .09 + V(0, 0, -.36); P = [c + r * math.sin(a) * .17 * (1 - .35 * math.cos(a)) + V(0, 0, 1) * math.cos(a) * .46 for a in t]
    d = [unit(P[(i + 1) % 14] - P[i - 1]) for i in range(14)]; k = np.radians([45, 135, 225, 315]); net = np.array([[p + (n * math.cos(a) + np.cross(d_, n) * math.sin(a)) * .052 for p, d_ in zip(P, d)] for a in np.r_[k, k[0]]])
    def string(c_): s = c_.v * 28; c_.lay(c_.all, np.where((np.floor(s) % 7 == 0)[..., None], other, colour), .4); gap = np.abs(s % 1 - .5) * 2; c_.col = c_.col * (1 - .6 * step(.72, 1, gap))[..., None]; c_.H += .03 * (1 - gap ** 2)
    m.add(name, net, stuck(W_TRUNK, q), string, fine=1.3, inside=tuple(c))

def neck(m, name, skin=None):
    """The neck goes with the head, in its letter: it has the colour of that face."""
    look = m.look; m.look = look if skin is None else {**look, 'skin': skin}; here = m.look['skin']; m.neck(name); m.look = look; p = m.part(name); p.paint = lambda c: (c.lay(c.all, here * .9, .7), setattr(c, 'open', .45))
neatly = lambda m, colour, **k: mended(m, **{**dict(w=.60, h=.56, colour=colour, thread=colour * .55, lean=0, rough=.6), **k})          # a patch of the same cloth, sewn on straight
