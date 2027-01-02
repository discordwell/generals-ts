# What the Angry Mob's people have on and with them, so that among ten nobody stands there twice: pieces that go together in every mixture, as in the wardrobe of the GLA's soldiers (gla_finds.py), out of which their faces, caps and shoes come. What is made here is the street's: long shirts and old jackets, an apron, curtains turned into
# trousers, and what was at hand when everybody ran out: a broom, a pan, a placard with nothing on it, a loudhailer, the shopping.
# The owner, 2027-01-02: "we can aboslutely have a high baseline of variety for the GLA. Like the angry mob, or a worker in short shorts, some dudes with beards".
#
# Each of the five keeps what one knows him by, his build, what he throws or shoots with and where the army's colour is on him, in every mixture.
# The lead of art, 2027-01-02, after strangers had asked twice whose the mob was: from where one plays one sees heads and shoulders first, so in every mixture something broad on the head or the shoulders is in the army's colour (a cloth, a cap, a shawl, a neckerchief); the other one may have any colour. And no cloth is yellow, bright or mustard, which is a gold army's: linen, rust, brick and dull ochre instead. None is a clear red or green either.
# Choices of one letter that differ in nothing but their cloth are ONE SHAPE in several paints, and a file holds a shape once (docs of art: pieces/men/paint.md): so trousers are of one width, a waistcoat is painted onto the shirt, and faces of one build differ by what is painted on them.
import contextlib
from mob_parts import *
import gla_finds as gla, people_parts as folk
from gla_finds import with_, worn_as, words

@contextlib.contextmanager
def dressed(m, **look): was = m.look; m.look = {**was, **look}; yield; m.look = was
def three(c, light=1.14, dark=.80): return c, c * light, c * dark          # a cloth: itself, where it is paler, where it is darker
def put_on(m, table, keep):
    """Dresses him by his table and makes him light; then whatever one looks into from below gets its inside (lined): each piece says it with inside(). keep: as in lighter()."""
    m.linings = []; gla.dress(m, table); gla.lighter(m, *keep); rifle(m)
    for part, colour, k in m.linings:
        with only_as(m, part.only): lined(m, part, colour, **k)
@contextlib.contextmanager
def only_as(m, only): was = m.only; m.only = only; yield; m.only = was
def inside(m, part, colour, **k): m.linings.append((part, colour, k))
LINEN = three(rgb(222, 205, 172), 1.06, .88)          # undyed: for small things alone. Large pale pieces, a shirt, a blouse, an apron, trousers, were lost on snow: 16 to 18 points of 100 less found than brown ones
RUST, BRICK, OLIVE, BROWN, INK = (three(rgb(*c)) for c in ((158, 80, 34), (142, 64, 40), (104, 96, 46), (122, 76, 36), (38, 48, 78)))
def days_of_beard(m, colour=rgb(58, 46, 40)):
    """A beard of some days, on the head that has the moustache too."""
    folk.somebody(m, **gla.SHAVEN, shaven=1., beard=.35, mood=0, hair=colour); gla.crop_of(m, colour)
def yells(make): return lambda m: (make(m), shout(m, 'head'))[0]

# ---------------------------------------------------------------- above
def wound_round(part, lo=8.45, hi=9.25):
    """His sash goes round over this too."""
    def wound(c): q = c.z + .10 * np.sin(c.v * 2 * np.pi + 1); on = band(lo, hi, q, .025); c.H *= 1 - .8 * on; c.lay(on, ARMY, .9, .06, team=True); w = np.sin((q - lo) / (hi - lo) * 13 + 1.2 * np.sin(c.v * 4 * np.pi)); c.H += on * .022 * w; c.col = c.col * (1 - .05 * on * (1 + w))[..., None]
    return repaint(part, wound)
def stripes(colour, every=.30, wide=.05, strong=.8):
    """Narrow stripes down the cloth."""
    return lambda c: c.lay(strong * (1 - step(wide - .012, wide + .012, np.abs((c.y * (1 + .0 * c.z) + every / 2) % every - every / 2))) * (np.abs(c.LN[..., 0]) > .25), colour)
def long_shirt(m, colour, over=None, jacket=None, sleeves=None):
    """The long shirt down to his knees, the cloth in the army's colour round his waist and round each arm. jacket: what he has over it, as open_jacket makes it; sleeves: that has some, in its own cloth."""
    shirt(m, to=4.55, tails=.9, lean=.90, flare=1.06, open_=.35, fold=.45, colour=colour, over=over); inside(m, m.body, colour[2] * .62, off=.05); onto = []
    if jacket: onto = [jacket(m)]
    sash(m, 8.42, 9.28); [wound_round(p, 8.42, 9.28) for p in onto]
    with dressed(m, cloth=sleeves or colour): arms(m, lean=.88, loose=1.06 if sleeves else 1., over=lambda c: band_on(c, 2.05, 3.3), onto=onto)
def old_waistcoat(c, colour=rgb(62, 60, 66)):
    """An old waistcoat over the shirt, open before him. It is painted: so close to him nobody sees that it has no edge of its own."""
    y = np.abs(c.y); on = step(8.02, 8.06, c.z) * (1 - step(1.18, 1.24, y) * (c.z > 9.9)) * (1 - step(11.55, 11.62, c.z + .5 * (c.x > 0) * (y < .55))) * (1 - (c.x > 0) * (1 - step(.34, .38, y - .05 * (c.z - 9.)))); c.H *= 1 - .4 * on; c.lay(on, colour, .9, .06); c.col = c.col * (1 - .10 * on * (1 - cloud(c.P, 1.2, 6, 2)))[..., None]; seam(c, np.where(c.x > 0, np.abs(y - .05 * (c.z - 9.) - .44), 9) + 9 * (c.z < 8.05), .025, .02, .12)
def suit_jacket(m, colour=three(rgb(134, 84, 22))):
    """The jacket of a suit that was good once, over the long shirt, as old men wear it."""
    def worn(c): d = np.minimum(c.t, c.p.lv - c.t); c.lay((c.z > 9.9) * (1 - step(.30, .33, d - .10 * (c.z - 9.9))), colour[1] * 1.08, .9, .04); [c.lay((c.x > 0) * (1 - step(.05, .07, np.hypot(d - .16, c.z - q))), rgb(44, 40, 40), .6, .03) for q in (9.55, 8.1)]
    return open_jacket(m, colour, to=7.05, gap=26, off=.11, name='jacket', over=worn)
def over_undershirt(m, colour, to=5.7, vest=three(rgb(104, 116, 128), 1.15, .82), over=None, sleeve=None):
    """An open shirt over an undershirt, its fronts fly when he runs; the ends of its short sleeves are in the army's colour."""
    def scoop(c): x, y, z = on_faces(c); d = blur(z - np.where(x > 0, 11.05 + 1.5 * y * y, 11.9), 1.2); free = step(-.04, .04, d); c.H *= 1 - step(-.30, -.05, d); c.col = c.col * (1 - .16 * band(-.15, -.05, d, .035))[..., None]; c.col = mix(c.col, flesh(c, m.look['skin']), free)
    shirt(m, to=7.3, lean=.90, broad=.96, flare=1.02, buttons=False, collar=0, colour=vest, over=scoop); open_ = open_jacket(m, colour, to=to, gap=30, off=.10, wide=.16, collar=.34, pocket=False, name='shirt', over=over); N = m.body.net; back = step(.5, -.1, N[..., 0]); close = .25 * step(8.9, 8.2, N[..., 2]); N[..., 0] *= 1 - close * back; N[..., 1] *= 1 - close; N[..., 2] += np.maximum(8.25 - N[..., 2], 0) * .9 * back          # under the open shirt it is close, and behind it is short
    def ends(c): sleeve and sleeve(c); band_on(c, 2.16, 2.93, tilt=0, rise=.02)
    with dressed(m, cloth=colour): arms(m, hem=2.95, lean=.86, over=ends, onto=[open_], begin=.98)
    inside(m, open_, colour[2] * .55, upto=9.); inside(m, m.body, rgb(20, 24, 40))
def checked(one, other, every=.62):
    """A bold check, as of a shirt for the country."""
    def paint(c): a = step(.28, .30, np.abs((c.y + .1) % every / every - .5)); b = step(.28, .30, np.abs(c.z % every / every - .5)); c.lay(.60 * a, one); c.lay(.60 * b, other)
    return paint
def stout_shirt(m, colour, over=None, arm=None, hem=0):
    """The stout one's undershirt over his belly, a strip of the army's cloth round each arm."""
    shirt(m, to=7.15, lean=1.05, belly=.80, stout=.54, broad=.97, flare=1.0, collar=0, buttons=False, colour=colour, over=lambda c: (over and over(c), undershirt(m, c))); inside(m, m.body, rgb(44, 36, 18))
    arms(m, hem=hem, lean=1.06, shoulder=1.02, name='arm', over=lambda c: band_on(c, 2.45, 3.0), begin=.94)
def hoops(colour, every=.84):
    """Stripes round his body, a broad one and a narrow one by turns, since even ones are a flag's; over a belly they are no longer straight."""
    return lambda c: [c.lay(1 - step(w - .012, w + .012, np.abs((c.z - at + every / 2) % every - every / 2)), colour) for at, w in ((0, .17), (.42, .06))]
def apron(m, cloth=rgb(150, 98, 54)):
    """A baker's apron tied over his belly, with flour on it: he came out just as he was."""
    R = []; t = np.linspace(-62, 62, 9)
    for z, w, o in ((11.05, .42, .05), (10.9, .46, .08), (10.3, .62, .08), (9.7, .80, .08), (9.1, .98, .08), (8.5, 1., .09), (7.9, 1., .10), (7.3, .98, .12)):
        P = []
        for a in t * w: p, n = round_him([m.body], a, max(z, 7.35), 200); P.append(p + unit(n * V(1, 1, 0)) * (o - .07 * (abs(a) > 61.9 * w)) + V(0, 0, z - p[2]))
        R.append(P)
    low = np.array(R[-1]); [R.append(low + V(.07 * i, 0, -.45 * i)) for i in (1, 2, 3)]
    def paint(c): c.lay(c.all, cloth, .95); drape(c, .04, .9, (1, 1, .4), 6); folds(c, c.p.lu * .62, .5, 6, .05, .16, .9, (-.4, .4), seed=5); seam(c, edge_of(c) - .09, .03, .02, .14); n = cloud(c.P, 1.4, 5, 2); c.lay(.5 * step(.58, .72, n) * (c.z < 9.6), rgb(240, 234, 220)); q = c.z - 8.62; on = band(-.10, .10, q, .015); c.lay(on, cloth * .74, .9, .04)
    share = lies_on(m); m.add('apron', np.array(R), lambda P: (lambda a, b, on: {k: np.where(on, a.get(k, 0.), b.get(k, 0.)) for k in {*a, *b}})(share(np.stack([P[:, 0], P[:, 1], np.maximum(P[:, 2], 7.2)], 1)), W_SHIRT(P), P[:, 2] > 7.85), paint, loop=False, inside=(0, 0, 8.5))
def boys_jacket(m, colour, arm, linen=three(rgb(156, 140, 110), 1.1, .84), over=None, hem=5.85):
    """The boy's jacket with short sleeves, open over a shirt that hangs out. arm: how the sleeve that comes out of it is painted."""
    shirt(m, to=6.9, tails=.5, lean=.80, broad=.88, flare=1.06, collar=.15, buttons=False, colour=linen); inside(m, m.body, rgb(66, 48, 8)); jacket = open_jacket(m, colour, over=over)
    with dressed(m, cloth=linen): arms(m, hem=hem, lean=.70, loose=1.10, shoulder=.84, over=arm, onto=[jacket], begin=1.0)

# ---------------------------------------------------------------- below
# He stands in his own dark spot: what is dark below the knee is lost in it, so every pair of trousers is bright there.
def road_dust(m, colour=rgb(178, 126, 70), up_to=4.3):
    """The dust of the road, as far as his knees."""
    return repaint(m.part('trouser'), lambda c: setattr(c, 'col', mix(c.col, colour * (.90 + .2 * cloud(c.P, 2.2, 3, 2))[..., None], .92 * step(up_to + .5, up_to - .5, c.z + 1.4 * (cloud(c.P, 1.1, 9, 2) - .5)))))
def dusty(m, colour, **k): trousers(m, colour, **k); road_dust(m)
def big_flowers(m, to=1.0, wide=.80, ground=rgb(92, 74, 40)):
    """Trousers sewn from the curtain of a living room: enormous flowers, and the curtain's fringe at the hems."""
    trousers(m, three(ground, 1.08, .88), to=to, wide=wide); g = np.random.default_rng(6); spots = [(g.uniform(-1.5, 1.5) * .9, z + g.uniform(-.2, .2), k % 2) for k, z in enumerate(np.linspace(1.9, 7.2, 8))]
    def printed(c):
        a = (c.v - .5) * 3.6; k = .9 + .25 * step(3., 7., c.z)
        for i, (x, z, which) in enumerate(spots):
            for side in (0, 1.85, -1.85):
                u, w = a - x - side, (c.z - z - .45 * (side > 0) + .35 * (side < 0)) * k; r = np.hypot(u, w); t = np.arctan2(w, u); petal = .50 + .13 * np.cos(5 * t + i); on = 1 - step(petal - .02, petal + .02, r); c.lay(.95 * on, (rgb(168, 84, 124), rgb(186, 100, 52))[which], .95); c.lay(on * step(.0, .5, np.cos(5 * t + i)) * (r > .2) * .35, rgb(226, 206, 186)); c.lay(1 - step(.13, .15, r), rgb(200, 170, 120)); leaf = (1 - step(.05, .09, np.abs(r - petal - .16))) * step(.80, .92, np.cos(3 * t - i)); c.lay(.9 * leaf, rgb(74, 96, 60))
    repaint(m.part('trouser'), printed); repaint(m.part('trouser'), lambda c: c.lay(band(to - .1, to + .34, c.z, .02) * (np.sin(c.v * 2 * np.pi * 26) > -.2), rgb(150, 112, 74), .9, .05))
def side_stripe(m, colour, stripe=rgb(52, 44, 48), **k):
    """Trousers with a dark stripe down each side, and a dark patch on one knee."""
    trousers(m, colour, **k); repaint(m.part('trouser'), lambda c: (c.lay(1 - step(.060, .070, np.abs(c.v - .75)), stripe, .9), c.lay(1 - step(-.02, .02, np.maximum(np.abs(c.y - .84) - .36, np.abs(c.z - 4.5) - .42) + 9 * (c.x < .2)), stripe * 1.3, .95, .03)))
def pyjamas(m, to=1.0, wide=.84):
    """Called out of bed: above he is as the others are, below he is in his pyjamas."""
    trousers(m, BROWN, to=to, wide=wide); repaint(m.part('trouser'), lambda c: c.lay(.95 * (1 - step(.20, .24, np.abs((c.v * 9) % 1 - .5) * 2)), rgb(44, 42, 54)))

# ---------------------------------------------------------------- on a head that is not in the army's colour: what one sees of that is on his arms and round his waist
def neutral(part, colour):
    """The same in undyed cloth: where the army's colour was it has this one, lighter and darker as before."""
    return repaint(part, lambda c: (setattr(c, 'col', mix(c.col, colour * np.clip(c.col.mean(-1, keepdims=True) / ARMY.mean(), .3, 1.2), np.clip(c.team, 0, 1))), setattr(c, 'team', 0 * c.team)))
def wool(m, colour=rgb(70, 48, 36)):
    """A hat knitted of the wool of a brown sheep."""
    gla.woollen_hat(m); m.parts = [p for p in m.parts if p.name != 'scarf']; neutral(m.part('woolly'), colour)
def with_scarf(make): return lambda m: (make(m), gla.small_scarf(m))[0]
def with_shawl(make, wide=.95): return lambda m: (shawl(m, gla.tops(m), wide=wide), make(m))[1]
def street_cap(m, colour=rgb(140, 118, 88)): flat_cap(m, army=False, colour=three(colour))

# ---------------------------------------------------------------- at his hands and on his face
def goalkeepers_gloves(m, colour=rgb(232, 228, 216), dark=rgb(48, 48, 54)):
    """Huge ones, as a goalkeeper has."""
    n = len(m.parts); look = m.look; m.look = {**look, 'glove': colour, 'palm': dark, 'web': dark}; m.hands(glove=True, fine=.9); m.look = look; c = V(-.05, 0, 11.40)
    for p in m.parts[n:]: p.net = c * V(1, 0, 1) + (p.net - c) * V(1.42, 1, 1.50) + V(0, .06, 0) * (p.net[..., 1:2] > 6.5); p.name = 'glove-' + p.name
def half_shaved(m):
    """Nobody waits until he has finished: one cheek and half his chin are still under the foam."""
    gla.stubble(m); p = m.part('head')
    def foam(c): jaw = 12.86 - .30 * np.clip(c.y, 0, 1); d = np.hypot((c.y - .36) / .46, (c.z - jaw) / .27); on = (1 - step(.78, 1.0, d + .55 * (cloud(c.P, 4.5, 5, 2) - .5))) * (c.x > -.25) * (1 - (1 - step(.05, .07, np.abs(c.z - 12.84))) * (np.abs(c.y) < .17)); c.H *= 1 - on; c.lay(on, rgb(252, 250, 244), .9, .14); c.H += .07 * on * cloud(c.P, 4., 9, 2); c.glow += (.16 * on)[..., None] * np.ones(3)
    repaint(p, foam)

# ---------------------------------------------------------------- what he has in his left hand, on the bone `bag` (`angry_aloft`, `angry_loud` of moves_mob.py): x ahead, z up, his fist at 0. Once he has a rifle it is on his back
HELD_UP = solid('bag'); UP = about('y', -90)
def on_bag(m, name, net, paint, **k): return m.add(name, net, HELD_UP, paint, space='bag', **k)
def stick(m, name, top, low=-3.6, thick=.115, colour=rgb(150, 112, 70)):
    def wood(c): c.lay(c.all, colour, .85); n = noise(c.L * V(5, 5, 1.1), 1.4, 3); c.col = c.col * (.86 + .24 * n)[..., None]
    on_bag(m, name, turned([(low, 0), (low, thick * 1.1), (top, thick), (top, 0)], 7, (0, 0, 0), UP), wood, flat=2, fine=.7)
def broom(m):
    """A broom, its twigs up, a strip of cloth in the army's colour round them."""
    stick(m, 'broom-stick', 3.2); a = np.array(round_(12)); g = np.random.default_rng(2); R = []
    for z, w, t in ((2.75, .0, .0), (2.75, .17, .17), (3.05, .30, .24), (3.45, .46, .28), (4.1, .82, .33), (4.85, 1.16, .36), (5.05, 1.10, .34), (4.95, .0, .0)): P = ring((0, 0, z), t, t, w, w, 2.4, a); P[:, 2] += (z > 4.5) * (w > 0) * g.uniform(-.16, .16, len(a)); R.append(P)
    def twigs(c):
        c.lay(c.all, rgb(186, 152, 100), .95); q = c.L[..., 1] / np.maximum(.22 + .36 * (c.L[..., 2] - 2.75), .1); n = noise(np.stack([q * 9, 0 * q, c.L[..., 2] * .5], -1), 1.2, 4); c.H += .07 * (n - .5); c.col = c.col * (.66 + .62 * n)[..., None]; on = band(3.12, 3.52, c.L[..., 2], .02); c.H *= 1 - .7 * on; c.lay(on, ARMY, .9, .05, team=True); [c.lay(band(q_ - .035, q_ + .035, c.L[..., 2], .01), rgb(96, 62, 36), .9, .03) for q_ in (3.86, 4.06)]
    on_bag(m, 'broom', np.array(R), twigs, fine=1.1)
def placard(m, board=rgb(228, 216, 190)):
    """A piece of cardboard nailed to a stick, and nothing is written on it: there was no time, or they could not agree. Somebody has drawn a broad brush across it once, up and down as it came, with paint in the army's colour. Once and not twice: two stripes on a pale ground are a flag."""
    stick(m, 'placard-stick', 2.9)
    def card(c):
        y, z = c.L[..., 1], c.L[..., 2] - 3.85; c.lay(c.all, board, .95); c.col = c.col * (.90 + .18 * cloud(c.L, .8, 4, 2))[..., None]; c.H += .012 * np.sin(y * 40); n = noise(np.stack([y * .8, z * 9, 0 * y], -1), 1., 6)
        q = z - .05 - .46 * np.sin(y * 2.1 + .6) - .10 * y; end = step(-.02, .25, y + 1.45 - .5 * (n - .5)); c.lay((1 - step(.42, .48, np.abs(q) / (1 + .25 * np.sin(y * 1.3 + 2)) + .12 * (n - .5))) * end, ARMY, .8, .02, team=True)
        [c.lay(1 - step(.06, .08, np.hypot(y, z - q)), rgb(80, 76, 72), .5, .03) for q in (-.95, .95)]
    corners = {(-1, -1): (-1.72, -1.22), (1, -1): (1.80, -1.34), (-1, 1): (-1.84, 1.20), (1, 1): (1.70, 1.32)}; t = np.linspace(0, 1, 5); edge = lambda s: np.outer(1 - t, corners[-1, s]) + np.outer(t, corners[1, s]); low, high = edge(-1), edge(1); bow = .16 * (2 * t - 1) ** 2
    front = lambda x: np.array([[(x + b, *(p + (q - p) * u + V(0, 3.85))) for p, q, b in zip(low, high, bow)] for u in (0, .33, .67, 1)])
    for name, x, s in (('placard', .17, 1), ('placard-back', .10, -1)): on_bag(m, name, front(x)[:, ::s], card, loop=False, inside=(x - s, 0, 3.85), fine=1.)
def pan(m, iron=rgb(56, 56, 60)):
    """The largest pan that hung in the kitchen."""
    def metal(c): c.lay(c.all, iron, .6); light(c, .22); r = np.hypot(c.L[..., 1], c.L[..., 2] - 2.75); c.lay((1 - step(.98, 1.02, r)) * (c.L[..., 0] < .1) * .6, rgb(104, 98, 92), .5); c.lay(band(1.16, 1.34, r, .02) * .5, rgb(150, 146, 140), .45)
    on_bag(m, 'pan', turned([(-.16, 0), (-.16, .92), (-.02, 1.06), (.26, 1.20), (.28, 1.27), (.20, 1.27), (-.10, 1.10), (-.26, .95), (-.26, 0)], 14, (0, 0, 2.75)), metal, flat=2, fine=.9)
    on_bag(m, 'pan-handle', pipe([(.0, 0, -.62), (.0, 0, .2), (.02, 0, 1.0), (.10, 0, 1.62)], [(.10, .17), (.10, .15), (.09, .12), (.09, .17)], 6, up=(0, 1, 0), close=(False, False)), lambda c: (c.lay(c.all, iron * .9, .6), light(c, .2)), flat=2, fine=.6)
LOUD = (lambda x, z: (lambda z, y: np.stack([np.cross(y, z), y, z], -1))(z, unit(np.cross(z, x))))(unit(V(-.35, .52, .77)), V(.45, -.62, .64))          # how the hand is turned that holds it before his mouth (`speaks` of moves_mob.py), in the space of his head
def loudhailer(m, body=rgb(224, 216, 196)):
    """He has the word. Its rim is in the army's colour."""
    x = unit(V(1, 0, .12)); R = LOUD.T @ np.stack([x, V(0, 1, 0), np.cross(x, V(0, 1, 0))], -1); at = R @ V(0, 0, .80); metal = lambda c: (c.lay(c.all, body, .6), light(c, .14))
    def horn(c): metal(c); c.lay(step(c.row(5), c.row(5) + .01, c.u) * (1 - step(c.row(7), c.row(7) + .01, c.u)), ARMY, .7, team=True); c.lay(step(c.row(8), c.row(8) + .01, c.u), rgb(70, 66, 62), .8); c.lay((1 - step(c.row(2), c.row(2) + .01, c.u)), rgb(60, 58, 58), .8)
    on_bag(m, 'loud', turned([(-.66, 0), (-.66, .24), (-.50, .20), (-.46, .33), (.70, .36), (1.35, .62), (2.25, 1.10), (2.34, 1.12), (2.28, 1.02), (1.30, .48), (.85, .20), (.85, 0)], 14, at, R), horn, fine=1.)
    on_bag(m, 'loud-grip', np.asarray(pipe([(.10, 0, .62), (.02, 0, .1), (-.06, 0, -.5)], [(.14, .19), (.13, .17), (.15, .19)], 7, up=(0, 1, 0))) @ R.T, plain(rgb(62, 60, 62), .8), fine=.6)
def fish(m):
    """Straight from the market: a silver fish as long as his arm, by its tail."""
    a = np.array(round_(12)); R = [ring((0, 0, z), x, x, y, y, 2., a) for z, x, y in ((-1.02, .0, .0), (-1.02, .04, .74), (-.50, .07, .34), (-.05, .12, .17), (.45, .18, .26), (1.3, .30, .50), (2.2, .36, .64), (3.0, .33, .58), (3.6, .22, .38), (3.92, .10, .16), (3.96, 0, 0))]
    def scales(c):
        y, z = c.L[..., 1], c.L[..., 2]; c.lay(c.all, rgb(176, 188, 198), .3); w = np.where(z < 2.9, 1, 0); c.H += w * .03 * np.sin(z * 22 + 3 * np.sin(y * 9)); c.col = c.col * (1 - .10 * w * (np.sin(z * 22 + 3 * np.sin(y * 9)) > .4))[..., None]; c.lay(.8 * step(.12, .30, y / np.maximum(np.interp(z, (-.05, 1.3, 2.2, 3.6, 3.96), (.17, .5, .64, .38, .1)), .1)), rgb(74, 92, 108), .35); c.lay(.5 * step(-.25, -.5, y), rgb(232, 232, 224), .3); side = np.abs(c.LN[..., 0]) > .4
        c.lay((1 - step(.085, .10, np.hypot(y - .10, z - 3.42))) * side, rgb(236, 228, 190), .3); c.lay((1 - step(.045, .06, np.hypot(y - .10, z - 3.42))) * side, rgb(24, 24, 26), .2); seam(c, np.where(side, z - 2.92 + .3 * y * y, 9), .05, .04, .35); c.lay((z < -.1) * .7, rgb(96, 108, 118), .5)
    on_bag(m, 'fish', np.array(R), scales, fine=1.1)
    on_bag(m, 'fish-fin', np.array([[(-.02, .46, 1.2), (.02, .46, 1.2)], [(-.02, .98, 1.5), (.02, .98, 1.5)], [(-.02, .92, 2.1), (.02, .92, 2.1)], [(-.02, .58, 2.5), (.02, .58, 2.5)]]), plain(rgb(84, 100, 114), .5), fine=.5)
def oranges(m):
    """The same with a net of oranges, heavy enough to be listened to."""
    a = np.array(round_(12)); R = [ring((0, 0, z), min(r, .62), min(r, .62), r, r, 2., a) for z, r in ((.34, .0), (.34, .12), (-.30, .10), (-.75, .22), (-1.15, .66), (-1.75, .98), (-2.40, 1.02), (-2.95, .72), (-3.15, .0))]; fruit = [(-1.35, 0, 5), (-1.95, .5, 6), (-2.60, 0, 5)]
    def net_(c):
        z, t = c.L[..., 2], np.arctan2(c.L[..., 1], c.L[..., 0]) / (2 * np.pi); c.lay(c.all, rgb(150, 72, 20), .9); near_ = np.full(z.shape, 9.)
        for q, off, n in fruit: near_ = np.minimum(near_, np.hypot(((t * n + off + .5) % 1 - .5) * 2 * np.pi * .95 / n, z - q))
        on = (z < -.95) * (1 - step(.34, .42, near_)); c.lay(on, rgb(222, 132, 40), .7); c.H += on * .30 * np.sqrt(np.clip(1 - (near_ / .42) ** 2, 0, 1)); k = np.minimum(np.abs(np.sin(np.pi * (t * 12 + z * 1.6))), np.abs(np.sin(np.pi * (t * 12 - z * 1.6)))); c.lay((1 - step(.10, .18, k)) * (z < -.5) * .8, rgb(196, 170, 96), .8, .02); c.lay((z > -.5) * 1., rgb(196, 170, 96), .9)
    on_bag(m, 'oranges', np.array(R), net_, fine=1.1)
def shoe(m, name='shoe', leather=rgb(112, 78, 50)):
    """His own shoe, to be thrown. It hangs on `weapon`, as the stone does."""
    R = []; a = np.array(round_(10)); W = solid('weapon')
    for x, w, lo, hi in ((-1.02, .0, -.1, .3), (-1.0, .30, -.30, .42), (-.72, .40, -.34, .52), (-.20, .38, -.30, .50), (.20, .40, -.30, .26), (.70, .46, -.34, .12), (1.12, .36, -.32, .0), (1.26, .0, -.2, -.1)): z, h = (lo + hi) / 2, (hi - lo) / 2; P = ring((0, 0, 0), h, h, w, w, 2.5, a, None, ((0, 0, 1), (0, 1, 0))); R.append(P + V(x, 0, z) + IN_PALM * V(1, 1, 1))
    def paint(c): q = c.L - IN_PALM; c.lay(c.all, leather, .7); light(c, .12); c.lay(1 - step(-.24, -.20, q[..., 2]), rgb(186, 160, 118), .9, .03); c.lay((1 - step(.20, .24, np.hypot(q[..., 1] * .9, (q[..., 0] + .58) * .62))) * (c.LN[..., 2] > .5), rgb(46, 34, 28), .95, -.06); [c.lay((1 - step(.03, .05, np.abs(q[..., 0] - x))) * (np.abs(q[..., 1]) < .2) * (c.LN[..., 2] > .3), rgb(214, 200, 170), .9, .03) for x in (.02, .18, .34)]
    m.add(name, np.array(R), W, paint, space='weapon', fine=1.)
