# What the GLA's men carry, wear and look like besides their wardrobe (gla_finds.py), so that no two of them are alike: each is a piece by itself that sits right on every mixture (docs/men.md, "The GLA's people").
# The owner, 2027-01-02: every idea of the list gets in, and with the GLA he wants the most variety of all; "young and old, thin and stout".
from typing import NamedTuple
from gla_street_parts import *
import mob_parts as mob, people_parts as folk, gla_finds as gla

# ---------------------------------------------------------------- thin and stout
# All stand on one trunk. Whoever is stout or thin has a shirt of his own over it, the same piece of the picture on another form, and in that picture his straps and his sash (`strapped`): so nothing floats, nothing sinks in, and it costs a form and no paint.
class Build(NamedTuple):
    """ahead, aside, behind: how far each height of the trunk is pushed out there; down: how far it sinks with it before him, and half as far at the sides; arm, wrist: how thick his arms are through the usual ones, at the shoulder and at the wrist."""
    ahead: tuple; aside: tuple; behind: tuple; down: tuple; arm: float; wrist: float
HEIGHTS = (5.9, 6.6, 7.4, 8.0, 8.6, 9.0, 9.4, 9.8, 10.3, 10.8, 11.2, 11.6)          # of what they are on the usual trunk
STOUT = Build((.36, .38, .42, .44, .50, .68, .92, .92, .66, .34, .12, .0), (.40, .40, .42, .44, .47, .51, .52, .46, .31, .16, .05, .0), (.14, .16, .18, .18, .16, .14, .12, .10, .06, .02, .0, .0), (.0, .0, .1, .3, .62, .80, .86, .66, .36, .14, .04, .0), 1.16, 1.04)
THIN = Build((.18, .15, .10, -.04, -.22, -.25, -.25, -.24, -.20, -.14, -.08, -.02), (.24, .20, .10, -.08, -.40, -.50, -.50, -.47, -.40, -.28, -.16, -.04), (.16, .13, .08, -.04, -.18, -.20, -.20, -.20, -.18, -.14, -.08, -.02), (0.,) * 12, .74, .90)
def pushed(P, build):
    """Places on or near the trunk, where they are on a man of this build."""
    x, y, z = np.moveaxis(np.asarray(P, float), -1, 0); t = np.arctan2(y / 1.5, (x + .05) / 1.1); c, s = np.cos(t), np.sin(t); at = lambda q: np.interp(z, HEIGHTS, q); f, b = np.clip(c, 0, 1), np.clip(-c, 0, 1)
    near_ = np.clip(np.hypot(y / 1.5, (x + .05) / 1.1), 0, 1); return np.stack([x + near_ * (at(build.ahead) * f ** .8 - at(build.behind) * b), y + near_ * at(build.aside) * np.sign(s) * np.abs(s) ** 1.3, z - near_ * at(build.down) * (.5 + .5 * f - .5 * b)], -1)
def built(make, build, like):
    """What `make` puts on him above, for a man of this build. like: the choice whose picture it has, as 's1'."""
    def made(m):
        first, was = len(m.parts), m.body if hasattr(m, 'body') else None; make(m)
        for p in m.parts[first:]:          # its rows and columns keep their places in the picture, whatever the form does
            if p.name == 'arm': y = p.net[..., 1:2]; k = build.arm + (build.wrist - build.arm) * step(2., 5., y); c = V(-.05, 0, 11.45); p.net = (p.net - c) * np.concatenate([k, k * 0 + 1, k], -1) + c
            else: p.net = pushed(p.net, build)
            p.like = f'{p.name}-{like}'; p.name = {'trunk': 'torso', 'arm': 'limb'}.get(p.name, p.name)          # other names, so that what lies on everybody's trunk and arms is not laid on his
        m.body = was or m.body
    return made
def harness(m):
    """Straps, sash and pouches of whoever has the usual build."""
    gla.straps(m); m.part('mag1').net[..., 0] -= .11; gla.sash(m); m.pouch('side', (-.05, 2, 9.0), .8, .9, .34, colour=rgb(140, 120, 84))
def strapped(make):
    """What `make` puts on him above, and on its trunk the same straps and sash as paint. Under the real ones nobody sees them; a stout or thin man, who has his shirt's picture from there, wears them so."""
    def worn(c):
        y = np.abs(c.y); on = (1 - step(.19, .22, np.abs(y - .98 + .07 * np.clip(c.z - 10.2, 0, 2)))) * band(9.3, 11.55, c.z, .02) * (c.u < c.row(13)); c.H *= 1 - .5 * on; c.lay(on, gla.YELLOW, .8, .05)
        on = band(8.66, 9.34, c.z + .05 * np.sin(c.v * 12.6), .02); c.H *= 1 - on; c.lay(on, gla.BLACK_CLOTH, .9, .06); c.lay(band(8.70, 8.90, c.z + .05 * np.sin(c.v * 12.6 + 1), .015), rgb(207, 205, 46), .9, .02)
    return lambda m: (make(m), repaint(m.part('trunk'), worn))[0]

def thinner(m, carries, starts, most):
    """Fewer faces for what is worn by few and was added last: those whose choice begins so, together `most`."""
    parts = [p for p in m.parts if (p.only or '').split(':')[0] in starts]; only = [p.only for p in parts]; all_, m.parts = m.parts, parts
    for p in parts: p.only = None
    mob.lighter(m, carries, most); m.parts = all_
    for p, o in zip(parts, only): p.only = o

# ---------------------------------------------------------------- faces
WHITE = rgb(190, 186, 178), rgb(226, 222, 212), rgb(248, 245, 236)
W_BEARD = lambda P: (lambda k: {'head': 1 - k, 'chest': k})(.55 * step(12.5, 11.3, P[:, 2]))
def white_beard(m, skin=None):
    """The oldest of them: white hair, and a white beard down to his breast, which one sees from above."""
    gla.full_beard(m, rgb(150, 146, 140), WHITE, tint=rgb(214, 210, 200), skin=skin); R = []
    for z, x, w, d in ((12.78, .52, .50, .10), (12.55, .86, .60, .24), (12.15, 1.20, .60, .26), (11.70, 1.38, .50, .24), (11.25, 1.42, .32, .20), (10.90, 1.36, .05, .06)): t = np.linspace(-1, 1, 5); R.append(np.stack([x + d * (1 - t ** 2), w * t, z + .05 * np.cos(t * 7 + z * 3)], 1))
    def hair(c): folk.strands(c, WHITE[1], WHITE[2], 9, .03, .0, None, .9) if hasattr(folk, 'strands') else c.lay(c.all, WHITE[1], .9); c.open = .8
    m.add('beard', np.array(R), W_BEARD, hair, loop=False, fine=1.1, inside=(0, 0, 11.9))
@gla.in_daylight
def hardly_twenty(m, skin=None):
    """Hardly twenty: a smooth round face, red cheeks, fair hair that the sun has bleached."""
    hair = rgb(150, 112, 66); folk.somebody(m, **gla.SHAVEN, shaven=0., mood=.7, brows=.8, lips=1.05, hair=hair, skin_=skin); gla.crop_of(m, hair, tint=rgb(196, 156, 98))
    repaint(m.part('head'), lambda c: setattr(c, 'col', mix(c.col, c.col * V(1.10, .80, .74), .6 * np.exp(-((c.z - 13.06) / .16) ** 2 - ((np.abs(c.y) - .44) / .17) ** 2) * (c.x > .1))))
def half_shaved(m):
    """The order came while he was shaving: one cheek and half his chin are still thick with foam, and the rolled towel lies round his neck."""
    mob.face  # his head has the form of all that are shaven, so the foam lies on it as paint and as one lump
    import mob_finds; mob_finds.half_shaved(m); towel(m)
def towel(m, name='towel', cloth=rgb(236, 230, 214), line=rgb(44, 92, 128)):
    """A rolled towel round his neck, its two ends on his breast."""
    path = [(1.42, .98, 10.85), (1.40, 1.02, 11.35), (1.14, 1.10, 11.95), (.45, 1.16, 12.42), (-.55, .92, 12.62), (-1.14, 0, 12.66)]; path = path + [(x, -y, z) for x, y, z in path[-2::-1]]
    def rolled(c): c.lay(c.all, cloth, .95); c.H += .03 * np.sin(c.s * 9 + 4 * np.pi * c.v); far = np.minimum(c.s, c.p.lu - c.s); [c.lay(band(a, b, far, .01), line, .9) for a, b in ((.34, .46), (.54, .60))]; c.open = .7
    m.add(name, pipe(path, [(.20, .30)] + [(.20, .26)] * 9 + [(.20, .30)], 6, up=(1, 0, .2), close=(True, True)), chain(('chest',), ('neck', lambda P: P[:, 2] - .5 * np.abs(P[:, 1]), 11.7, 12.7)), rolled, fine=.9, inside=None)

# ---------------------------------------------------------------- below
STREET_FLOWERS = rgb(244, 120, 150), rgb(214, 118, 66), rgb(246, 236, 214)          # for the mob: nothing on it is yellow, which is a gold army's
def big_flowers(m, ground=rgb(24, 26, 34), colours=(rgb(244, 120, 150), rgb(250, 214, 92), rgb(246, 236, 214)), fringe=rgb(224, 190, 66), to=None, wide=1.):
    """Trousers that he has had sewn from a heavy curtain of the living room: enormous flowers, and at the hems the curtain's fringe, which swings as he walks."""
    spots = [(-1.1, 1.75, 2, 1.02), (1.05, 2.55, 0, 1.06), (-1.05, 3.85, 1, 1.02), (1.10, 4.70, 2, 1.02), (-1.05, 5.95, 0, 1.02), (1.05, 6.85, 1, 1.0), (1.15, .75, 1, .8), (-1.1, 7.9, 2, .9)]
    def printed(c):
        folk.cloth(c, ground, 7, .12); c.lay(1 - step(3.9, 4.0, c.z), fringe * V(.95, 1.08, .25), .95); a = (c.v - .5) * 4.3
        for i, (x, z, which, size) in enumerate(spots):
            u = (a - x + 2.15) % 4.3 - 2.15; w = c.z - z; r = np.hypot(u, w); t = np.arctan2(w, u) + i; edge = size * (.86 + .15 * np.cos(5 * t))
            leaf = (1 - step(.10, .14, np.abs(np.abs((t * 3 / (2 * np.pi)) % 1 - .5) - .0))) * (r < size * 1.28); c.lay(leaf * (r > size * .5), rgb(92, 148, 74), .95)
            on = 1 - step(edge - .025, edge + .025, r); c.lay(on, colours[which], .95); c.lay(on * step(.35, .95, np.cos(5 * t + np.pi)) * .45, colours[which] * .62); c.lay(1 - step(size * .24, size * .28, r), (rgb(120, 54, 60), rgb(150, 84, 30), rgb(236, 176, 50))[which], .95)
        low = step(3.6, 2.6, c.z); c.col = c.col * (1 + .25 * low)[..., None]; c.open = np.maximum(c.open, .7 * step(4.6, 3.4, c.z))
    leg = wide_legs(m, printed, wide=wide) if to is None else folk.trousers(m, printed, to=to); low = leg.net[..., 2].min(); hem_fringe(m, leg, low + .95, low - .62, fringe)
def hem_fringe(m, leg, high, low, colour, cols=14):
    """A fringe round both hems. Its ends go half with the foot, so they fly when it does."""
    v = np.arange(cols) / cols; u = [next(k for k in np.linspace(0, 1, 300) if leg.at(np.array([k]), np.array([0.]))[0, 0, 2] < z) for z in (high, high - .24)]; a, b = (leg.at(np.array([k]), v)[0] for k in u); mid = b.mean(0); out = unit((b - mid) * V(1, 1, 0)); jag = np.where(np.arange(cols) % 2, 0., .26)
    R = [a + out * .03, b + out * .13, b + out * (.24 + .05 * np.cos(v * 25))[:, None]]; R[0][:, 2] = high; R[1][:, 2] = high - .2; R[2][:, 2] = low + jag
    def cords(c): c.lay(c.all, colour, .9); top = c.u < c.row(1); k = np.sin(c.v * 2 * np.pi * 42); c.H += np.where(top, .0, .05 * k); c.col = c.col * np.where(top, 1.05, .84 + .24 * k)[..., None]; c.open = .8
    def w(P): k = .55 * step(high - .1, low, P[:, 2]); base = W_LEG(P); out = {n: x * (1 - k) for n, x in base.items()}; out['foot_l'] = out.get('foot_l', 0) + k; return out
    m.add('fringe', np.array(R), w, cords, both=True, fine=.8)
def pyjamas(m, cloth=rgb(244, 238, 218), stripe=rgb(50, 116, 190), line=rgb(28, 40, 72), form=None):
    """Called out of bed: above he is in full harness, below he has his pyjamas on, with stripes as wide as a hand."""
    def paint(c):
        folk.cloth(c, cloth, 7, .10); q = np.abs((c.v * 4) % 1 - .5) * 2; c.lay(1 - step(.30, .34, q), stripe, .95); c.lay(band(.30, .40, q, .02), line, .95); drape(c, .05, .8, (1, 1, .35)); c.open = np.maximum(c.open, .4)
    (form or wide_legs)(m, paint)

# ---------------------------------------------------------------- on his head
def leaf(m, colour=rgb(74, 134, 42), vein=rgb(176, 204, 112), name='leaf', at=(-.06, 0, 13.58), cols=18):
    """One large crinkled leaf under his cap, against the sun: its stalk looks out over the peak, its tip hangs down over his neck, and its sides over his ears like a brim. It nods as he walks."""
    a = np.array(round_(cols)); t = np.radians(a); cs = np.cos(t); back, side, ahead = np.clip(-cs, 0, 1), np.abs(np.sin(t)), np.clip(cs, 0, 1); rag = np.array([.0, .10, -.10, .06, -.06, .12, -.08, .04, -.02, .05, -.10, .08, -.05, .10, -.07, .03, -.09, .08])[:cols]; long_ = 1.42 * back ** 3 + .92 * side ** 1.5 + .30 * ahead + rag; R = []
    for q, h, rip in ((-.14, .03, 0), (.04, .02, 0), (.55, -.10, .05), (1., -.52, .09)):
        r = .95 + long_ * q; wave = np.cos(t * 9 + 1) * rip; R.append(np.stack([at[0] + cs * r * 1.02, np.sin(t) * r * .97, at[2] + .17 * cs * (1 - .5 * max(q, 0)) + .34 * max(q, 0) * ahead + h * (.10 + 1.2 * back ** 2 + .75 * side) + wave * (.6 + .6 * back)], 1))
    S = V(1.25, 0)
    def green(c):
        x, y = S[0] - c.x, c.y; r = np.hypot(x, y); w = np.degrees(np.arctan2(np.abs(y), x)); n = cloud(c.P, 1.5, 4, 2); c.lay(c.all, colour, .8); c.col = c.col * (.80 + .42 * n)[..., None]; c.H += .07 * (noise(c.P, 3., 6) - .5); ribs = np.minimum.reduce([np.abs(w - q) for q in (0, 17, 34, 52, 72)]) * np.pi / 180 * r
        c.lay(.9 * (1 - step(.045, .085, ribs - .05 * (w < 6))), vein, .8, .04); c.lay(.5 * step(.90, .99, c.u), colour * 1.45, .8); c.open = .55
    def w(P): k = .42 * step(-.7, -1.9, P[:, 0]) + .22 * step(.9, 1.7, np.abs(P[:, 1])); return {'head': 1 - k, 'chest': k}
    m.add(name, np.array(R), w, green, fine=1.1, inside=(0, 0, 12.6)); m.add(name + '-stalk', pipe([(1.05, .05, 13.78), (1.50, .10, 13.84), (1.95, .22, 14.02)], [.07, .06, .07], 4, close=(False, True)), HEAD, plain(vein, .8), fine=.5, inside=None)

# ---------------------------------------------------------------- across his breast, on his back
def checks(one, every=.62, pale=rgb(232, 220, 190)):
    """A bold check of undyed wool and the army's colour: one row of it light, where two cross it is dark."""
    def paint(c):
        a, b = (step(.24, .28, np.abs((q / every) % 1 - .5)) for q in (c.s, c.t)); c.lay(c.all, pale, .95); c.lay(np.maximum(a, b), ARMY * .98, .95, team=True); c.col = c.col * (1 - .46 * a * b)[..., None]; c.H += .012 * np.sin(c.s * 40)
    return paint
def rolled_blanket(m, name='blanket', body=None, off=.33, wide=.58, thick=.44):
    """A blanket in a bold check, rolled as thick as an arm, from his left shoulder across breast and back to the right hip, where its ends are tied together."""
    body = body or m.body; way = [(-1.34, 9.25), (-.80, 9.85), (-.16, 10.50), (.46, 11.15), (.92, 11.72)]; P, N = [], []
    for s in (2, -2):
        for y, z in (way if s > 0 else way[::-1]): p, n = body.near(V(s, y, z)); n = unit(n * V(1, 1, .5)); P.append(p + n * off); N.append(n)
        if s > 0: P += [V(.52, 1.20, 12.24), V(-.12, 1.26, 12.44), V(-.80, 1.20, 12.20)]; N += [unit(V(.6, .2, .8)), unit(V(0, .2, 1)), unit(V(-.6, .2, .8))]
    knot = V(-.10, -1.92, 8.78); P.append(knot); N.append(V(0, -1, .1)); P, N = np.array(P), unit(np.array(N)); T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)); S = unit(np.cross(T, N)); N = np.cross(S, T); a = np.arange(7) * 2 * np.pi / 7; k = np.ones(len(P)); k[-1] = .62
    net = np.array([p + np.outer(np.cos(a) * thick * q, n) + np.outer(np.sin(a) * wide * q, s) for p, n, s, q in zip(P, N, S, k)]); net = np.concatenate([net, net[:1]])
    def w(Q): out = W_SPINE(Q); g = .45 * step(.7, 1.3, Y(Q)) * step(11.2, 12.0, Z(Q)); out = {b: x * (1 - g) for b, x in out.items()}; out['shoulder_l'] = g; return out
    wool = checks(None); cord = rgb(70, 58, 44)
    def roll(c): wool(c); far = np.minimum(c.s, c.p.lu - c.s); c.lay(1 - step(.10, .14, np.abs(far - .0)), cord, .9); [c.lay(band(q - .012, q + .012, c.u, .003), cord, .9, .03) for q in (.13, .40, .66)]
    m.add(name, net, w, roll, fine=.8, inside=None)
    for i, d in enumerate((V(.62, -.18, -.62), V(-.66, -.14, -.58))): tip = knot + d * 1.25; m.add(f'{name}-end{i}', pipe([tuple(knot), tuple(knot + d * .6), tuple(tip)], [(.16, .18), (.30, .34), (.36, .40)], 7, close=(False, True)), stuck(W_TRUNK, knot), lambda c: (wool(c), c.lay(1 - step(.12, .2, c.s), cord, .9), c.lay(.6 * (c.u > c.row(2)) * (np.sin(c.s * 40) > 0), rgb(96, 84, 66), .9)), fine=.7, **({} if not i else {'like': f'{name}-end0'}))
ENAMEL = rgb(46, 104, 168)
def cooking_pot(m, name='pot', at=(-2.22, .12, 8.30), r=1.06, high=1.45, enamel=ENAMEL, bones=solid('pack')):
    """A big round pot of blue enamel with a black rim at the small of his back, its lid tied down with a cord. It hangs on the bone of a pack: it swings as he goes, and who falls on his back loses it."""
    c0 = V(*at); up = about('y', -90); h = high / 2; rim = rgb(30, 30, 36); cord = rgb(206, 186, 140)
    def blue(c):
        q = (c.P - c0); x = q[..., 2]; c.lay(c.all, enamel, .35); light(c, .22); c.lay((noise(c.P, 9., 3) > .83) * (x < h) * 1., rgb(214, 226, 236), .4); c.lay(c.rows(3, 5, .004), rim, .4); d = np.minimum(np.abs(q[..., 0]), np.abs(q[..., 1])); c.lay((x > h * .8) * (1 - step(.045, .075, d)) * 1., cord, .9, .03); c.lay((c.u > c.row(6)) * 1., rim, .4); c.lay(.75 * step(-h * .7, -h * 1.02, x), rgb(40, 38, 40), .8)
    m.add(name, turned([(-h, 0), (-h, r * .78), (-h * .55, r * .98), (h * .72, r), (h * .78, r * 1.10), (h * .98, r * 1.06), (h * 1.28, r * .24), (h * 1.58, r * .22), (h * 1.60, 0)], 10, tuple(c0), up), bones, blue, fine=1.)
    for i, s in enumerate((1, -1)):
        w = V(0, .09, 0); hi, lo = V(-1.24, s * .95, 10.55), c0 + V(.25, s * r * .96, h * .8); mid = (hi + lo) / 2 + V(-.06, 0, 0); m.add(f'{name}-cord{i}', np.array([[q - w, q + w] for q in (hi, mid, lo)]), bones, plain(cord, .95), loop=False, fine=.4, inside=(0, 0, 10), **({} if not i else {'like': f'{name}-cord0'}))
def gloves(m, colour=rgb(250, 222, 30), dark=rgb(36, 40, 50)):
    """A goalkeeper's gloves, huge and bright yellow."""
    import mob_finds; mob_finds.goalkeepers_gloves(m, colour, dark)

# ---------------------------------------------------------------- what gives each another outline from where one plays
# The lead, 2027-01-02, for the owner: "from where one plays they still look much alike": any six who stand together have six outlines. So these change form and large fields, and not a pattern: how long a coat is, how wide the trousers, whether his arms are bare, how high the cloth on his head.
def W_BELL(P):
    """A coat from the belt down: each side goes wholly with its leg, and below the knee half with the shin, so no knee comes out of it."""
    x, y, z = P.T; front = step(-.3, .6, x); d = step(8.6, 6.9, z); s = step(-.42, .42, y) * (1 - front) + step(-.17, .17, y) * front; k = .55 * step(5.5, 4.0, z); return {'hips': 1 - d, 'leg_l': d * s * (1 - k), 'leg_r': d * (1 - s) * (1 - k), 'shin_l': d * s * k, 'shin_r': d * (1 - s) * k}
def bell(m, paint, to=3.5, flare=(1.62, 1.90, 2.06), rows_=5, wave=.05, name='tails', lining=.34, off=0.):
    """What hangs below the sash, as far as `to`. flare: how far it reaches there before him, behind him and to each side. off: farther out at the top, for who has a shirt hanging below it."""
    a = np.array([-180, -150, -122, -95, -70, -46, -25, -7, 7, 25, 46, 70, 95, 122, 150.]); t = np.radians(a); R = []; top = (1.05 + off, 1.15 + off, 1.58 + off)          # two columns close together before him, one for each leg: so the fold between them is narrow, and no knee comes out beside it
    for i in range(rows_ + 1):
        u = i / rows_; f, b, w = (p + (q - p) * u ** .8 for p, q in zip(top, flare)); P = ring((0, 0, 8.74 + (to - 8.74) * u), f, b, w, w, 2.2, a); P[:, :2] *= (1 + wave * u * np.cos(t * 7 + .4))[:, None]; P[:, 2] -= .22 * u * np.cos(t) * (np.cos(t) > 0) - .05 * u * np.cos(t * 7); R.append(P)
    R += [R[-1] * V(.93, .93, 1) + V(0, 0, .05), R[-1] * V(.55, .62, 1) + V(0, 0, 1.3)]
    def cloth(c): paint(c); down = step(.05, .5, c.u); q = np.cos(c.v * 2 * np.pi * 7 + .4 - 7 * np.pi); c.H += .05 * down * q; c.col = c.col * (1 - .16 * down * step(.1, -1, q))[..., None]; seam(c, np.where((c.x > 0) & (c.u < c.row(rows_)), c.y, 9), .05, .05, .45); inside = step(c.row(rows_) + .002, c.row(rows_ + 1), c.u); c.team = c.team * (1 - inside); c.col = c.col * (1 - (1 - lining) * inside)[..., None]
    return m.add(name, np.array(R), W_BELL, cloth, fine=.8)
def yellow_hem(c, high=.62): low = c.p.net[..., 2].min(); c.lay(1 - step(low + high - .02, low + high + .02, c.z), gla.YELLOW, .9, .03)          # what a long one hides of his yellow shins it has at its edge
def long_coat(m, colour=rgb(32, 34, 44), to=3.6):
    """A heavy coat down to his shins, taken from a hook somewhere, its collar and shoulders in the army's colour."""
    cloth = gla.one_cloth(colour, k=.2)
    def front(c): on = step(10.62, 10.66, c.z + .10 * np.abs(c.y)) * c.rows(7, 20, .004); c.lay(on, ARMY * .97, .9, .05, team=True); seam(c, np.where(c.x > 0, c.y - .04, 9), .04, .03, .3); [c.lay((c.x > 0) * (1 - step(.07, .10, np.hypot(np.abs(c.y - .04) - .34, c.z - q))), rgb(206, 180, 104), .5, .04) for q in (9.6, 10.2)]
    m.trunk(vest=False, belt=False, over=lambda c: (cloth(c), drape(c, .03, 1.0, (1, 1, .5), 31), front(c))); bell(m, lambda c: (cloth(c), yellow_hem(c)), to); gla.dark_sleeves(m, colour, upper=lambda c: (gla.his_shoulders(c, 2.3), c.lay(band(4.95, 5.84, c.y, .02), ARMY * .97, .9, .05, team=True)), cuff=False)
def striped_robe(m, dark=rgb(28, 26, 34), to=3.6):
    """A long robe of his grandfather's in stripes as broad as a hand, the army's colour between black ones, and a yellow hem."""
    def stripes(q, c): c.lay(c.all, dark, .9); c.lay(step(.12, .20, np.cos(q)), ARMY * .97, .9, team=True)
    m.trunk(vest=False, belt=False, over=lambda c: (stripes(c.y * 3.1, c), drape(c, .03, 1.0, (1, 1, .5), 31))); bell(m, lambda c: (stripes(c.v * 2 * np.pi * 5, c), yellow_hem(c)), to); gla.sleeves(m, 5.8, lambda c: stripes(c.v * 2 * np.pi * 2, c), loose=1.12)
def long_shirt(m, colour=rgb(204, 208, 200), vest=True, to=3.6, line=None):
    """A long shirt of pale linen down over his knees, and the waistcoat in the army's colour over it."""
    cloth = gla.one_cloth(colour, k=.12)
    def linen(c): cloth(c); line is not None and c.lay(.9 * step(.80, .92, np.cos(c.y * 11 if c.p.name.startswith('trunk') else c.v * 2 * np.pi * 14)), line, .9)
    m.trunk(vest=False, belt=False, over=lambda c: (linen(c), drape(c, .03, 1.0, (1, 1, .5), 31), vest and gla.waistcoat_on(c))); bell(m, lambda c: (linen(c), yellow_hem(c)), to, lining=.5); gla.sleeves(m, 5.8, lambda c: (linen(c), mob.band_on(c, 2.0, 3.3)), loose=1.12)
def bare_armed(m, under, arm=None):
    """Short and without sleeves: his arms are bare, and below the sash a hand's breadth of his shirt in the army's colour looks out over the trousers. under(c): what is on his trunk; arm(c): more on his arms."""
    gla.hung_over(m, gla.one_cloth(gla.BLACK_CLOTH), 7.35, under); repaint(m.part('skirt'), lambda c: c.lay(c.all, ARMY * .97, .9, team=True))
    return bare_arms(m, lean=.92, paint=lambda c: (setattr(c, 'open', np.maximum(c.open, .5)), c.lay(step(4.18, 4.24, c.y + .08 * np.sin(c.v * 12.6)), gla.BLACK_CLOTH, .9, .05), c.lay(band(5.34, 5.84, c.y, .02), gla.YELLOW, .9, .03), arm and arm(c)))          # the lower arms wound in black cloth: skin is the colour of the ground
def waistcoat_alone(m):
    """The waistcoat in the army's colour, and nothing under it."""
    def breast(c): on = (c.x > 0) * step(-.02, .02, .52 + (c.z - 9.1) * .10 - np.abs(c.y)) * (c.z > 8.9); c.lay(c.rows(7, 15, .004), ARMY * .97, .9, team=True); c.H *= 1 - on; c.col = mix(c.col, mob.flesh(c, m.look['skin']), on); c.team = c.team * (1 - on); c.H -= .05 * on; y = np.abs(c.y); c.H += on * (.05 * np.exp(-((y - .5) / .4) ** 4 - ((c.z - 10.8) / .4) ** 4) - .04 * np.exp(-(y / .07) ** 2)); seam(c, np.where((c.x > 0) & (on < .5), np.abs(.52 + (c.z - 9.1) * .10 - y) - .12, 9), .025, .02, .14)
    bare_armed(m, breast, lambda c: mob.band_on(c, 2.15, 3.05))          # a strip of the same cloth round each arm
def undershirt_alone(m, colour=None):
    """An undershirt and nothing over it."""
    def vest(c):
        x, y, z = mob.on_faces(c); y = np.abs(y); low = np.where(x > 0, 11.05, 11.30); neck = np.where(z < low, z - low - .3 * y, .44 * np.sqrt(np.clip((z - low) / .75, 0, 1)) - y); arm = y - 1.24 + .10 * step(10.4, 11.5, z) - 5 * step(10.5, 9.9, z) + .22 * np.exp(-((z - 11.0) / .42) ** 2) * (z > 10)
        d = blur(np.maximum(neck, arm), 1.2); on = (1 - step(-.045, .045, d)) * (c.z > 8.6); skin = (1 - on) * (c.z > 8.6); c.H *= 1 - skin; c.col = mix(c.col, mob.flesh(c, m.look['skin']), skin); c.lay(on, ARMY * .97 if colour is None else colour, .9, .05, team=colour is None); c.lay(on * band(-.17, -.05, d, .03), (ARMY if colour is None else colour) * .7, .9, team=colour is None)
    bare_armed(m, vest)

def wide_legs(m, paint, to=.95, wide=1.):
    """Trousers as wide as a sack, of one form for everybody who has such. wide: less for who has something in his left hand that hangs beside his thigh."""
    R = [(0, 7.85, .84, .94, .70, .56), (.02, 7.1, .80, .88, .74, .67), (.04, 6.3, .82, .89, .80, .69), (.05, 5.5, 1.00, 1.08, 1.06, .73), (.05, 4.9, 1.05, 1.13, 1.16, .74), (.05, 4.1, 1.06, 1.18, 1.22, .74), (.02, 3.0, 1.08, 1.24, 1.26, .73), (-.02, 1.9, 1.06, 1.22, 1.20, .72), (-.03, to, .98, 1.10, 1.04, .70), (-.03, to + .06, .78, .88, .82, .60)]
    k = lambda z: 1 - (1 - wide) * step(6.6, 5.6, z); net = crumple(limb([((x, .8, z), f * k(z), b * k(z), l * k(z), w, 2.1) for x, z, f, b, l, w in R], round_(12), ((1, 0, 0), (0, 1, 0))), 2, [(1.6, 6.0, .035)], 5); m.leg = m.add('trouser', net, W_LEG, paint, both=True); return m.leg
def linen_trousers(m, colour=rgb(232, 222, 190), cuff=rgb(216, 214, 48)):
    """Wide trousers of undyed linen, from the knee down sewn on in yellow."""
    def paint(c): folk.cloth(c, colour, 7, .12); drape(c, .07, .8, (1, 1, .35)); folds(c, c.p.lu * .6, 1.6, 12, .07, .17, .9, (-.6, .6), None, 5); c.lay(1 - step(3.30, 3.34, c.z), cuff, .9, .03); c.open = np.maximum(c.open, .6)
    wide_legs(m, paint)
def dark_wide(m, colour=rgb(84, 24, 38), cuff=rgb(216, 214, 48)):
    """The same in a deep wine-red, with a broad yellow border."""
    def paint(c): folk.cloth(c, colour, 7, .14); drape(c, .07, .8, (1, 1, .35)); folds(c, c.p.lu * .6, 1.6, 12, .07, .17, .9, (-.6, .6), None, 5); c.lay(1 - step(3.05, 3.09, c.z), cuff, .9, .03); c.lay(band(3.30, 3.50, c.z, .02), cuff, .9, .02); c.open = np.maximum(c.open, .6 * step(3.5, 3.0, c.z))
    wide_legs(m, paint)
def rolled_up(m, colour=rgb(34, 40, 58), skin=None):
    """Trousers rolled up over the knee: a hand's breadth of bare knee, and below it long yellow football socks."""
    def paint(c):
        cloth_ = step(4.50, 4.54, c.z); skin_of(m, c); skin is not None and c.lay(c.all, skin * .96, .8); c.col = mix(c.col, rgb(232, 206, 160), .45 * (1 - cloth_) * (.6 + .6 * cloud(c.P, 1.6, 9, 2))); col, H = c.col, c.H; folk.cloth(c, colour, 7, .14); c.lay(band(4.5, 5.06, c.z, .015), gla.YELLOW, .9, .05); c.col = mix(col, c.col, cloth_); c.H = H + (c.H - H) * cloth_; on = 1 - step(3.58, 3.62, c.z); c.lay(on, gla.YELLOW, .95, .05); c.H += on * .015 * np.sin(c.v * 2 * np.pi * 24); c.lay(band(3.18, 3.34, c.z, .012), rgb(34, 34, 42), .95); c.open = np.maximum(c.open, .7 * (1 - cloth_))
    R = [(-.01, 7.9, .74, .84, .66, .52), (0, 7.2, .88, .95, .82, .71), (.03, 6.3, .82, .88, .80, .72), (.05, 5.06, .70, .74, .72, .68), (.05, 4.52, .73, .77, .75, .69), (.05, 4.50, .46, .44, .43, .43), (.07, 3.95, .43, .47, .44, .43), (.05, 3.72, .60, .70, .64, .60), (.02, 2.9, .62, .74, .66, .62), (-.03, 1.85, .54, .64, .58, .55), (-.05, 1.0, .50, .58, .54, .50)]
    m.leg = m.add('trouser', limb([((x, .8, z), f, b, l, w, 2.1) for x, z, f, b, l, w in R], round_(12), ((1, 0, 0), (0, 1, 0))), W_LEG, paint, both=True)

def high_turban(m, scarf=True, k=1.24, high=1.5):
    """Twice as much cloth as the others have wound about their heads, high and wide, with a pale band through it and a long end behind."""
    m.wrap(army=True); p = m.part('wrap'); c0 = V(-.10, 0, 13.50); N = p.net - c0; up = np.clip(N[..., 2], 0, None); N[..., :2] *= 1 + (k - 1) * step(-.05, .25, N[..., 2])[..., None]; N[..., 2] = np.where(N[..., 2] > 0, N[..., 2] * high, N[..., 2]); p.net = c0 + N
    def bands_(c): t = c.v * 2 * np.pi; q = c.z - 13.95 - .34 * np.sin(t + .7); c.lay(band(-.13, .13, q, .025), rgb(240, 230, 200), .9, .03)
    T = m.part('wrap-tail').net; T[..., 1] *= 1.25; T[..., 2] = 13.75 - (13.75 - T[..., 2]) * 1.42; T[..., 0] -= .12; repaint(p, bands_); scarf and gla.small_scarf(m)
def draped(m):
    """A large cloth that falls from his head onto both shoulders and far down his back, held by a yellow cord (a black one cost a twentieth), all of it in the army's colour as far as its edge: a check or a border there is mud from afar, and he was found a tenth less soon."""
    R = []
    for z, r_f, r_b, w, a0 in ((14.66, .10, .10, .10, 62), (14.56, .52, .56, .52, 62), (14.22, .92, 1.00, .88, 62), (13.72, 1.04, 1.16, 1.00, 60), (13.10, 1.0, 1.26, 1.10, 66), (12.50, 1.04, 1.36, 1.24, 66), (11.92, 1.18, 1.52, 1.62, 62), (11.30, 1.36, 1.62, 2.06, 66), (10.55, 1.40, 1.66, 2.20, 84), (9.75, 1.2, 1.62, 1.7, 118)):
        q = np.linspace(a0, 360 - a0, 13); t = np.radians(q); P = ring((-.06, 0, z), r_f, r_b, w, w, 2.1, q); P[:, :2] *= (1 + .045 * np.cos(t * 7 + .5) * (z < 13.4))[:, None]; P[:, 2] += .30 * np.abs(np.sin(t)) ** 2 * (z < 11.5) - .16 * np.clip(-np.cos(t), 0, 1) * (z < 13); R.append(P)
    def cloth(c): c.lay(c.all, ARMY * .97, .92, team=True); c.col = c.col * (.92 + .14 * cloud(c.P, 1.1, 4, 2))[..., None]; edge = np.minimum(c.p.lu - c.s, np.minimum(c.t, c.p.lv - c.t)); seam(c, edge - .14, .03, .02, .16); c.H += .03 * np.sin(c.v * 2 * np.pi * 6) * step(.4, .6, c.u); c.lay(band(c.row(2) + .010, c.row(2) + .075, c.u, .006), gla.YELLOW, .8, .07)
    m.add('draped', np.array(R), chain(('chest',), ('neck', Z, 11.6, 12.4), ('head', Z, 12.3, 13.1)), cloth, loop=False, fine=1.0, inside=(0, 0, 12.6))

# ---------------------------------------------------------------- music
def accordion(m, name='accordion', pearl=rgb(240, 236, 226), at=(-1.82, 0, 10.08)):
    """A big accordion, white as mother-of-pearl, closed on his back: one half on the bone `pack`, the other on `pet`, and the bellows between them go with both, so that they open when he plays (`plays` in moves_gla_rebels.py, which has the same numbers; both bones stay where all men have them, or the game refuses him)."""
    c0 = V(*at); d, h = .62, 1.30; dark = rgb(36, 32, 40); red = rgb(168, 34, 44)
    def box(s):
        """One half: a block with soft edges, its broad side outward."""
        R = []
        for y, k in ((.20, .90), (.20, 1.), (.84, 1.), (.98, .88), (.98, .0)): R.append([c0 + V(x * k * d, s * y, z * k * h) for x, z in ((-1, -.86), (-1, .86), (-.72, 1), (.72, 1), (1, .86), (1, -.86), (.72, -1), (-.72, -1))])
        return np.array(R)
    def shell(keys):
        def paint(c):
            q = c.P - c0; x, y, z = q[..., 0], np.abs(q[..., 1]), q[..., 2]; c.lay(c.all, pearl, .3); light(c, .12); c.col = c.col * (.93 + .12 * noise(c.P * V(1, 1, .6), 3.2, 4))[..., None]; c.glow += .05; c.lay(1 - step(.24, .27, y), dark, .6); c.lay(band(.78, .84, y, .01), rgb(206, 170, 84), .4, .02); back_ = x < -d * .8
            if keys: k = (z / 1.9 * 11) % 1; on = back_ * band(.40, .74, y, .01) * (np.abs(z) < 1.05); c.lay(on, rgb(252, 250, 244), .3, .05); c.lay(on * (1 - step(.05, .09, np.minimum(k, 1 - k))), dark, .6, -.05); c.lay(on * (np.abs(k - .0) < .28) * (y < .56) * ((np.floor(z / 1.9 * 11 + .5) % 7) != 2), dark, .5, .04)
            else: g = np.hypot((y % .15) - .075, (z % .22) - .11); c.lay(back_ * band(.36, .76, y, .01) * (np.abs(z) < .95) * (1 - step(.045, .065, g)), dark, .4, .05)
        return paint
    m.add(name, box(-1), solid('pack'), shell(True), flat=3, inside=tuple(c0 + V(0, -.6, 0))); m.add(name + '-left', box(1), solid('pet'), shell(False), flat=3, inside=tuple(c0 + V(0, .6, 0)))
    ys = np.linspace(-.24, .24, 9); R = [[c0 + V(x * (d - .05 - .09 * (i % 2)), y, z * (h - .08 - .09 * (i % 2))) for x, z in ((-1, -.9), (-1, .9), (-.8, 1), (.8, 1), (1, .9), (1, -.9), (.8, -1), (-.8, -1))] for i, y in enumerate(ys)]
    def folds_(c): c.lay(c.all, red, .8); k = np.abs((c.u * 4) % 1 - .5) * 2; c.col = c.col * (.45 + .75 * k)[..., None]; c.open = .5
    m.add(name + '-bellows', np.array(R), lambda P: (lambda k: {'pack': 1 - k, 'pet': k})(np.clip((P[:, 1] - c0[1] + .24) / .48, 0, 1)), folds_, flat=3, fine=.8, inside=tuple(c0))

# ---------------------------------------------------------------- against the fumes
def snorkel(m, skin=rgb(196, 140, 98), orange=rgb(255, 122, 24), rim=rgb(30, 62, 120), glass_=rgb(150, 214, 222)):
    """In place of his gas mask a round diving mask and a fat bright orange snorkel, which stands up beside his hat. He is quite sure that it helps."""
    folk.somebody(m, name='diver', **gla.SHAVEN, shaven=.5, mood=.6, hair=rgb(44, 36, 32), skin_=skin); m.neck(name='diver-neck'); m.part('diver-neck').paint = lambda c: (c.lay(c.all, skin * .9, .7), setattr(c, 'open', .45))
    a = np.array(round_(14)); t = np.radians(a); R = []; tilt = about('y', -6)
    for x, k in ((-.22, .96), (.06, 1.06), (.14, 1.0), (.12, .84), (.16, .5), (.17, 0)): P = np.stack([np.full(14, x) - .30 * np.abs(np.sin(t)) ** 2 * k, np.sin(t) * .66 * k, np.cos(t) * .43 * k], 1); R.append(P @ tilt.T + V(.74, 0, 13.26))
    def pane(c): c.lay(c.all, rim, .6); on = step(c.row(3) - .01, c.row(3) + .005, c.u); c.lay(on, glass_, .1); q = c.y * .9 + (c.z - 13.26) * .8; c.lay(on * band(.10, .24, q, .02) * .9, rgb(246, 252, 252), .1); c.open = .8
    m.add('diving-mask', np.array(R), HEAD, pane, fine=1.3, inside=(.4, 0, 13.26))
    way = [(.66, .02, 12.80), (.86, .20, 12.72), (.78, .74, 12.74), (.42, 1.16, 13.05), (.20, 1.32, 13.70), (.12, 1.34, 14.60), (.10, 1.32, 15.45)]
    def tube(c): c.lay(c.all, orange, .5); light(c, .2); c.lay(step(c.row(6) - .005, c.row(6), c.u) * (c.z > 15), rgb(40, 40, 44), .6); c.lay(band(14.92, 15.14, c.z, .015), rgb(250, 246, 236), .5); c.lay(1 - step(c.row(2) - .005, c.row(2) + .005, c.u), rgb(40, 40, 44), .7); c.open = .6; c.glow += .06 * orange
    m.add('snorkel', pipe(way, [.13, .15, .18, .20, .21, .21, .22], 7, close=(False, True)), HEAD, tube, fine=1., inside=None)

# ---------------------------------------------------------------- straight from the market
def leeks(m, at=(-1.12, -.62, 8.9), name='leek'):
    """Three leeks that he has stuck into his belt behind him: white below, and green tufts that stand out over his shoulder. Under his arm they would hang in the air as soon as he lifts it."""
    def leek(c): q = c.s / c.p.lu; c.lay(c.all, rgb(244, 242, 224), .7); c.lay(step(.34, .58, q + .05 * np.sin(c.v * 25)), rgb(112, 160, 62), .8); c.lay(step(.62, .86, q), rgb(44, 104, 48), .8); c.H += .03 * np.sin(c.v * 2 * np.pi * 7) * step(.3, .5, q); c.open = .5
    for i, (y, back_, out, long_) in enumerate(((0, -.42, -.16, 4.7), (-.34, -.34, -.34, 4.2), (.30, -.50, .06, 4.4))):
        o = V(*at) + V(0, y, 0); d = unit(V(back_, out, 1)); side = unit(np.cross(d, V(1, 0, 0))); P = [o + d * long_ * t + V(-.18 * t * t, 0, -.25 * max(t - .75, 0) * 4 * t) for t in (-.14, 0, .30, .58, .80, 1.)]; m.add(f'{name}{i}', pipe([tuple(p) for p in P], [.16, .21, .20, (.30, .20), (.50, .17), (.62, .06)], 6, up=(1, 0, 0), close=(True, True)), stuck(W_TRUNK, (-1., 0, 9.3)), leek, fine=.9, inside=None, **({} if not i else {'like': f'{name}0'}))
def from_the_market(make):
    """What somebody swings in his left hand, and the leeks that he has bought with it."""
    return lambda m: (make(m), leeks(m))[0]

def more_army(make, wide=.32, every=.50):
    """A pale checked cloth on his head whose lines in the army's colour are broader, for it is the palest of all."""
    def hat(m):
        first = len(m.parts); make(m)
        for p in m.parts[first:]:
            if p.name.startswith('kerchief'): repaint(p, lambda c: c.lay(np.maximum(band(.0, wide, c.s % every, .014), band(.0, wide, c.t % every, .014)), ARMY, .9, team=True))
    return hat
def longer_sleeve_bands(make):
    """Wider strips of the army's cloth round his arms."""
    return lambda m: (make(m), repaint(next(p for p in m.parts[::-1] if p.name == 'arm'), lambda c: c.lay(band(2.46, 4.15, c.y, .015), ARMY * .97, .9, .03, team=True)))[0]
def doctors_coat(m, colour=rgb(208, 214, 210), to=4.2):
    """What hangs below his belt of a white coat out of a hospital or a pharmacy, stained by what he works with."""
    cloth = gla.one_cloth(colour, k=.14)
    def stained(c): cloth(c); n = cloud(c.P, .9, 13, 2); c.lay(.75 * step(.60, .70, n) * step(7., 5., c.z), rgb(122, 168, 70), .9)
    bell(m, stained, to, flare=(1.66, 1.76, 2.08), lining=.5, off=.23)
def oilskin(m, colour=rgb(20, 52, 44), to=3.4):
    """What hangs below his belt of a long coat of green oilskin, as fishermen have them."""
    cloth = gla.one_cloth(colour, k=.10)
    def shiny(c): cloth(c); light(c, .25); c.rough[:] = .5; yellow_hem(c)
    bell(m, shiny, to, flare=(1.66, 1.80, 2.10), lining=.4, off=.23)
