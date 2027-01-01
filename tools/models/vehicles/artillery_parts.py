# What China's two guns that reach far have in common, the Inferno cannon and the Nuke cannon: their paint, plates let into a wall, rows of slots, a barrel in pieces that one can count, and how all of it burns.
from vehicles import kit
from vehicles.kit import *
from vehicles.crusader_parts import CHAR, GLOWED, NAKED, Tank, rivets, star, worn
from vehicles.gattling_parts import PADS, shot, sunk, used

GREEN, PALE, DEEP = rgb(124, 141, 90), rgb(164, 180, 128), rgb(88, 103, 64)
TAN, STRAW, EARTH = rgb(178, 158, 120), rgb(206, 190, 152), rgb(138, 118, 84)
IRON, BRIGHT, BLACK = rgb(146, 148, 140), rgb(206, 206, 194), rgb(8, 8, 7)
main, dark = used(coat(GREEN, PALE, DEEP * .94, .12), PALE * 1.12, .7, .42, (.6, 1, 1)), used(coat(DEEP, GREEN * .9, DEEP * .85, .2), GREEN * 1.1, .6, .3, seed=7)
pale, tan = used(coat(PALE, PALE * 1.06, GREEN, .16), PALE * 1.15, .5, .25, seed=9), used(coat(TAN, STRAW, EARTH, .16, 8), STRAW * 1.1, .6, .4, (1, .6, 1), 12)

CREAM = rgb(218, 220, 188)
def joint(c, *ways, wide=.15, deep=.75, on=1., lip=.24):
    """Seams that one sees from where one plays: dark where one of these ways is 0, and beside that a light lip, so that plates are thick."""
    for d in ways: c.col = c.col * ((1 - deep * on * step(wide, wide * .4, np.abs(d))) * (1 + lip * on * np.exp(-((d - wide - .15) / .13) ** 2)))[:, None]

def framed(c, d, on, colour=None, wide=.3):
    """A raised plate painted on a wall: d is how far each place lies from its outline (inside below 0). A light upper edge, a dark one outside."""
    if colour is not None: c.lay(on * step(.05, -.05, d), colour)
    c.col = c.col * (1 + on * (.3 * np.exp(-((d + wide * .5) / (wide * .4)) ** 2) - .6 * np.exp(-((d - .08) / .1) ** 2)))[:, None]

def lifted(paint, much=.4):
    """A coat whose standing sides are painted brighter, since the toolbox darkens walls."""
    def skin(c): paint(c); c.col = c.col * (1 + much * step(.85, .3, np.abs(c.N[:, 2])))[:, None]
    return skin

def inlay(v, at, to, half, paint, flat=.06, deep=.14, **k):
    """A thin plate let into a wall: its middle, where it looks, half its width and height. In its own space b goes across and c up. Its narrow side is black, or it breaks up into dots from where one plays."""
    (w, h), coat = half, v.painter(paint)
    def skin(c): coat(c); c.lay((c.LN[:, 0] < .9) * 1., DARK * .7); c.bare = c.all
    M = along(at, V(*at) + V(*to)); v.box((-deep, flat), (-w, w), (-h, h), skin, w=.01, at=[M @ put(turn=k.pop('turn'))] if 'turn' in k else [M], **k)

def barred(n, frame, rim=.28, share=(.28, .82), lie='b', hole=BLACK, left=None):
    """Paint for an inlay: n black slots beside each other in a frame. lie: the axis along which they follow each other. left: how much of each bar between them a fire has left, 0 to 1."""
    def skin(c):
        q, other = (c.b, c.c) if lie == 'b' else (c.c, c.b); t = (q - q.min() - rim) / max(np.ptp(q) - 2 * rim, 1e-6) * n; inside = step(rim - .05, rim + .05, c.edge); bar = 1 - band(*share, t % 1, .07)
        if left is not None: g = np.array(left)[np.clip(t.astype(int), 0, n - 1)]; bar = bar * step(g + .05, g - .05, (other - other.min()) / max(np.ptp(other), 1e-6))
        c.lay(c.all, frame); c.lay(inside * (1 - bar), hole); c.lies -= inside; c.rough[:] = .9
    return skin

def grate(c, u, v, across, along_, n, on, pale_=STRAW * 1.1, frame=.3, recess=0., share=(.26, .8), hole=BLACK):
    """n black slots painted into a plate of the hull. u, v: across them and along them, in units; across, along_: from, to. A pale frame round all of them, and round that a darker recess. Painted and not built, since thin frames break up into dots from where one plays."""
    d = np.maximum(np.abs(u - sum(across) / 2) - (across[1] - across[0]) / 2, np.abs(v - sum(along_) / 2) - (along_[1] - along_[0]) / 2)
    if recess: c.lay(on * step(recess + .06, recess - .06, d) * .8, DEEP * .62); c.lay(.5 * on * band(recess, recess + .3, d, .1), PALE)
    if frame: c.lay(on * step(frame + .05, frame - .05, d), pale_)
    inside = on * step(.04, -.04, d); c.lay(inside, hole); c.lay(inside * (1 - band(*share, (u - across[0]) / (across[1] - across[0]) * n % 1, .06)), pale_); c.lies -= inside

def washed(c, across, drop, long, colour, wide=.6, k=.6, seed=3, on=1., share=.5):
    """What rain has drawn down a wall: streaks of unlike length, .5 to .9 units wide, so that they are still seen from where one plays. across: along the edge from which they come, drop: how far below it, share: how many there are."""
    u = np.c_[across / wide, 0 * across + seed, 0 * across]; n = cloud(u + np.c_[0 * across, drop * .12, 0 * across], 1, seed, 2); far = long * (.35 + 1.1 * men.noise(u * V(.7, 1, 1), 1, seed + 3)); c.lay(k * on * step(.62 - .3 * share, .78 - .3 * share, n) * step(far, far * .15, drop) * (drop > -.1), colour)

def chipped(c, colour, wide=.34, k=.8, seed=41, on=1., share=.5):
    """An edge worn by hands and boots: a narrow field of paler paint with a ragged and rather sharp border, here and there, in place of a soft light all along it, which looks sprayed on."""
    c.lay(k * on * step(.06, -.06, c.edge - wide * (.75 + 1.3 * (cloud(c.P, .9, seed, 2) - .5))) * step(.58 - .2 * share, .66 - .2 * share, cloud(c.P, .33, seed + 7, 2)), colour)

def slit(c, u, v, half, on, frame=None, rim=.24):
    """A black slit painted into the plate itself. What is let in as a plate of its own has a narrow side that breaks up into dots. u, v: across and up from its middle, half: half its width and height, frame: the colour of a rim round it."""
    d = np.maximum(np.abs(u) - half[0], np.abs(v) - half[1])
    if frame is not None: c.lay(on * step(rim + .05, rim - .05, d), frame)
    hole = on * step(.05, -.05, d); c.lay(hole, BLACK); c.lay(.3 * hole * step(.3, .05, np.abs(u - v * .8 + half[0] * .45)), rgb(58, 66, 64)); c.lies -= hole; c.bare = np.maximum(c.bare, on * (d < rim)); c.rough = np.where(hole > .5, 1, c.rough)

def segments(coat, seams, tones=(.9, 1.12), wide=.16):
    """Paint for a barrel: pieces that are darker and lighter in turn, with a black joint between them and a light edge behind it, so that one counts them from above. seams: where, along it."""
    def skin(c):
        coat(c); c.col = c.col * np.array(tones)[np.searchsorted(seams, c.a) % 2][:, None]
        for s in seams: c.col = c.col * (1 + .25 * np.exp(-((c.a - s - wide * 2.4) / .16) ** 2) - .8 * np.exp(-((c.a - s) / wide) ** 4))[:, None]
    return skin

def metal(colour, pale_=None, seed=4):
    """Bare steel that is no one grey: lighter and browner streaks along it."""
    def skin(c): c.lay(c.all, colour, .5); c.lay(.5 * step(.44, .62, cloud(c.P * V(.25, 1.2, 1.2), .6, seed, 2)), pale_ if pale_ is not None else colour * 1.18); c.lay(.35 * step(.5, .66, cloud(c.P * V(.4, 1, 1), .5, seed + 3, 2)), RUST); c.bare = np.maximum(c.bare, .3)
    return skin

def lid(v, at, r, high=.2, turn=None):
    """A flat round hatch with a hinge, its joint and four screws painted."""
    def skin(c): pale(c); q, a = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) * 2 / np.pi; top = c.LN[:, 0] > .9; c.col = c.col * (1 - .6 * top * np.exp(-((q - r * .78) / .08) ** 2) - .6 * top * step(.14, .08, np.hypot(q - r * .5, ((a + .5) % 1 - .5) * q * np.pi / 2)))[:, None]; c.lay((~top) * 1., DEEP * .5); c.bare = c.all
    M = put(at, turn); v.round([(-.1, r), (high, r), (high, 0)], M @ put(turn=UP), skin, 16, w=.05); v.box((-r - .25, -r + .3), (-.45, .45), (-.05, high + .12), dark, w=.08, at=[M])


def mouth(v, M, x, r, deep, down, cols=12):
    """The hole of a gun, for a barrel that ends with an open rim: black from wherever one looks. A black floor is a grey disc in the sun, since even what is black shines a little; so this one is deep and rough, and all of it looks ahead and `down` (degrees below the barrel), where no sun stands. M: the barrel, its X ahead; x: where its rim is; r: how wide."""
    def black(c): c.lay(c.all, V(0, 0, 0)); c.bare, c.spared = c.all, 1; c.lies -= 1; c.rough[:] = 1
    sheets = lathe([(x, r), (x - deep, r), (x - deep, 0)], cols, 0); a = np.radians(down)
    for sh in sheets: sh.normal = np.broadcast_to(V(np.cos(a), 0, -np.sin(a)), sh.normal.shape)
    v.add(sheets, black, M, fine=.3)

def toothed(h, v):
    """The strip of a track for a vehicle with `teeth` in its look, the colours of pad, lit edge and gap: narrow bright pads with deep black gaps, which stand out at its side as teeth, so that one counts them from where one plays. In place of `kit.links`."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE * v.look['links'] % 1, indexing='ij'); out, side = y < kit.OUTSIDE[1], y < kit.BESIDE[1]; across = y / kit.OUTSIDE[1]; pad_, edge, gap = (np.array(q)[None, None] for q in v.look['teeth'])
    pad = band(.27, .69, x, .05) * band(.03, .97, across, .04); hole = np.maximum(*(step(.28, .14, np.hypot((x - .46) * 1.6, (across - q) * 3.5)) for q in (.27, .73))); col = mix(np.broadcast_to(gap, (*x.shape, 3)), pad_, pad * (1 - .6 * hole)); col = mix(col, edge, .9 * np.exp(-((x - .62) / .07) ** 2) * pad)
    return np.where(out[..., None], col, mix(np.broadcast_to(gap, col.shape), pad_, np.where(side, .8, .12) * band(.27, .69, x, .06))), np.where(out, .6 * (1 - pad), .4)
def banded(strip, v):
    """The same strip, with a lower run that one sees: its narrow side is teeth nearly as bright as the pads, and the side on which the wheels roll a calm dusty brown, so that the weight rests on a belt and not on wheels. `band` in the look: how bright both are, in parts of a pad's."""
    col, lies = strip; h = len(col); y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE * v.look['links'] % 1, indexing='ij'); pad = np.array(v.look.get('teeth', v.look.get('brass'))[0])[None, None]; beside, inside = v.look['band']
    k = np.where(y < kit.BESIDE[1], beside * (.34 + .66 * band(.2, .78, x, .08)), inside * (.6 + .4 * band(.2, .78, x, .1))); return np.where((y < kit.OUTSIDE[1])[..., None], col, pad * k[..., None]), lies
links = kit.links
def strips(h, v): strip = toothed(h, v) if 'teeth' in v.look else links(h, v); return banded(strip, v) if 'band' in v.look else strip
kit.links = strips

def carried(v, parts, road, idler, drive, r, y, paint, deep=.85, lost=None):
    """Tracks of both sides with the wheels inside the belt: their faces lie `deep` behind its outer edge, so that one sees the belt run over them and under them. road: x of each, idler and drive: (x, z, radius), r: of the road wheels, y: of the belt, from and to, lost: the x of one that is gone on the right."""
    wide = y[1] - y[0] - deep - .25; mid = y[1] - deep - wide / 2; z = r + .46; v.on(v.part)                # they stand on the ground, also when the hull leans
    for at, both in (([x for x in road if x != lost], True), ([x for x in road if x == lost], False)):
        if at: wheels(v, [(x, mid, z) for x in at], r, wide, paint, .17, 12, both)
    wheels(v, [(idler[0], mid, idler[1])], idler[2], wide, paint, .17, 12); v.cog((drive[0], mid, drive[1]), drive[2], wide, teeth=9, paint=paint, cols=12, deep=.12); v.track(parts, [(x, z, r) for x in road] + [idler, drive], y, thick=.46)

WARNING = rgb(246, 214, 22)
def trefoil(c, u, v, r, on=1., lift=1.):
    """The sign of radiation: a yellow disc in a black ring, three black blades round a black spot. u, v: to its right and up from its middle; r: how large; lift: how much brighter, on a wall that stands in the shade."""
    q, turn = np.hypot(u, v), np.abs((np.arctan2(u, v) + np.pi) % (2 * np.pi / 3) - np.pi / 3); blade = band(.3 * r, .84 * r, q, .05) * step(.03, -.03, q * np.sin(np.clip(turn - np.pi / 6, -1.5, 1.5)))
    c.lay(on * step(r * 1.12 + .05, r * 1.12 - .05, q), BLACK); c.lay(on * step(r + .04, r - .04, q), WARNING * lift); c.lay(on * np.maximum(blade, step(.19 * r + .03, .19 * r - .03, q)), BLACK * 1.4); c.spared = np.maximum(getattr(c, 'spared', 0), .8 * on * (q < r * 1.15))

def warned(c, along_, turn, a, b, n, yellow=WARNING):
    """A band of slanting stripes, yellow and black, round a barrel from a to b. turn: round it, 0 to 1; n: how many stripes."""
    on = band(a, b, along_, .05); c.lay(on, yellow); c.lay(on * band(.26, .76, (turn * n + (along_ - a) * .5) % 1, .07), BLACK * 1.4)

def wheels(v, at, r, wide, paint, tyre=.2, cols=10, both=True, flat=False):
    """Wheels on both sides with few corners, for who has many: a dark tyre round a pale dish with its hub and holes painted. What rolls is black, or one sees a row of drums from above and not of wheels. flat: without a hollow, a third less of triangles."""
    rim = r * (1 - tyre); h = wide / 2
    def skin(c):
        q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) * 3 / np.pi; paint(c); c.lay(step(rim - .03, rim + .03, q), RUBBER * .8); c.lay((c.LN[:, 0] < .5) * 1., BLACK); c.bare = np.maximum(c.bare, c.LN[:, 0] < .5); holes = np.hypot(q - r * .54, ((turn + .5) % 1 - .5) * np.pi / 3 * q)
        c.col = c.col * (1 - .4 * np.exp(-((q - rim * .95) / .12) ** 2) + .25 * np.exp(-((q - rim * .8) / .09) ** 2) - .35 * np.exp(-((q - r * .3) / .1) ** 2) - .5 * step(r * .13, r * .08, holes))[:, None]
    v.round([(h - .7, r), (h - .04, r)] + [(h - .2, rim * .94)] * (not flat) + [(h - .08, 0)], [put(p, LEFT) for p in at], skin, cols, w=0, both=both)


# ---------------------------------------------------------------- hit
class Battery(Tank):
    """A Tank that has burnt at few places, each with a source that one sees. fires, set anew for what follows: ((x, y, z), radius, way, length): smoke and soot are drawn out that way from there. shots: (x, y, z, radius) of holes. grime: how much soot lies along the edges of all the rest. What stands at several places gets a picture of its own wherever a fire reaches it, or the left side burns with the right one."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.blazes, v.shots, v.grime, v.finals, v.whole = [], [], 0., None, False
    def on(v, *a, whole=False, **k): super().on(*a, **k); v.finals, v.whole = None, whole
    def track(v, parts, wheels, y, **k):
        """The toolbox's, with half as many corners round its wheels: each wheel is told as twelve points, which the belt goes round."""
        a = np.radians(np.arange(0, 360, 30)); super().track(parts, [(x + r * np.cos(t), z + r * np.sin(t), 0) for x, z, r in wheels for t in a], y, **k)
    def add(v, sheets, paint=None, at=None, both=False, fine=1.):
        coat, blazes, shots, grime = v.painter(paint), v.blazes, v.shots, v.grime; places = [np.eye(4)] if at is None else [at] if np.shape(at) == (4, 4) else list(at); places += [FLIP @ M for M in places if both]
        if not blazes: super().add(sheets, coat, places, False, fine); v.pieces[-1].finals, v.pieces[-1].whole = v.finals, v.whole or v.finals is not None; return
        def hurt(c): coat(c); blackened(c, blazes, grime); shot(c, shots)
        def reached(M):
            P = np.concatenate([sh.at for sh in sheets]) @ (v.lean @ M)[:3, :3].T + (v.lean @ M)[:3, 3]; d = lambda at, r, way, long: np.linalg.norm(P - V(*at) - unit(V(*way)) * np.clip((P - V(*at)) @ unit(V(*way)), 0, long)[:, None], axis=1).min() < r * 1.6; return any(d(*f) for f in blazes)
        burn = [M for M in places if len(places) > 1 and reached(M)]; rest = [M for M in places if not any(M is q for q in burn)]
        for some in [[M] for M in burn] + ([rest] if rest else []): super().add(sheets, hurt, some, False, fine); v.pieces[-1].finals, v.pieces[-1].whole = v.finals, v.whole or v.finals is not None

def blackened(c, fires, grime):
    """Soot that a fire has drawn out into streaks along its way. Smoke only darkens the paint, so the lines of the plates stay; the heart alone is black, rust lies beside it along edges, and within it some edges shine bare."""
    on = (1 - .75 * c.team) * (1 - getattr(c, 'spared', 0)); rim = np.exp(-(c.edge / .5) ** 2); k = np.full(len(c.x), -1.); c.col = c.col * (1 - grime * on * (.12 + .7 * rim * step(.42, .6, cloud(c.P * V(.3, 1, .6), .55, 81, 2))))[:, None]
    for at, r, way, long in fires:
        d = unit(V(*way)); q = c.P - V(*at); u = q @ d; w = q - np.outer(u, d); t = np.clip(u / long, 0, 1)
        k = np.maximum(k, 1 - np.hypot(np.linalg.norm(w, axis=1) / (r * (1 + .5 * t)), np.where(u > 0, u / long, u / r)) + (cloud(w * 1.3 + np.outer(u, d) * .13, .7, 71, 3) - .5) * (.5 + 1.1 * t) + .12 * rim)
    c.col = c.col * (1 - .78 * on * step(-.05, .4, k))[:, None]; c.lay(.45 * on * band(0, .34, k, .14) * (.2 + .8 * rim) * (1 - c.team), GLOWED * .8); black = on * step(.28, .5, k); new = mix(c.col, CHAR * 1.2, .95 * black); c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col); c.bare = np.maximum(c.bare, black)
    c.lay(.6 * black * np.exp(-(c.edge / .15) ** 2) * step(.42, .56, cloud(c.P, .6, 85, 2)) * (1 - c.team), NAKED * .7); c.rough = np.maximum(c.rough, .95 * black)

def torn(v, M, r, teeth, seed=2):
    """Where a shell has gone in: a black hole with a ragged edge in a plate, and pieces of it bent out. M: its middle, Z off the plate. teeth: (degrees round it, length, how far it stands up, in degrees)."""
    g = np.random.default_rng(seed); n = 11; a = (np.arange(n) + g.uniform(-.3, .3, n)) * 2 * np.pi / n; q = r * g.uniform(.72, 1.15, n)
    def pit(c): c.lay(c.all, BLACK * .6); c.lay(step(.22, .08, c.edge) * step(.1, -.7, (c.b - .6 * c.a) / r), NAKED * .95); c.bare, c.spared = c.all, 1; c.lies -= 1; c.rough[:] = 1
    def bent(c): far = c.a / max(np.ptp(c.a), 1e-6); c.lay(c.all, SOOT * .8); c.lay(step(.3, .6, far + .5 * (cloud(c.P, 1, 35, 2) - .5)), DEEP * 1.1); c.lay(.8 * step(.78, .95, far) * (c.LN[:, 2] > .5), NAKED * .8); c.bare, c.spared = c.all, .9
    v.stack(np.c_[q * np.cos(a), q * np.sin(a)], [(-.05, 0), (.07, 0)], pit, at=M, w=.01, fine=1.6)
    for turn, long, up in teeth:
        w = r * g.uniform(.4, .62); o = [(0, -w), (long * .7, -w * .8), (long, -w * .25), (long * .62, w * .75), (0, w)]; v.stack(o, [(0, 0), (.14, 0)], bent, w=0, at=M @ put(turn=about('z', turn)) @ put((r * .8, 0, 0), about('y', -up)))

def peeled(v, M, outline, open_=112, thick=.13):
    """A plate torn open from inside: a hole, and beside it the piece that stood there, of the same shape, folded out about the edge on which it still hangs by its whole length. M: the plate, its Z off it, its X along that edge, its Y into the hole. outline: from one end of the edge, (0, 0), round the hole to its other end (x, 0). open_: how far it is folded, 0 shut, 180 flat on the other side."""
    o = np.array(outline, float); end = o[-1, 0]
    def pit(c): c.lay(c.all, V(0, 0, 0)); c.lay(.8 * step(.2, .1, c.edge) * (c.b > .12) * step(.42, .5, cloud(c.P, .9, 5, 2)), GLOWED * .9); c.bare, c.spared = c.all, 1; c.lies -= 1; c.rough[:] = 1
    def flap(c):                                                         # its inner side, which one sees now: primer, black from the fire towards the root, bare along the tear
        k = cloud(c.P, .8, 37, 2) - .5; inner = c.LN[:, 2] < -.5; c.lay(c.all, GREEN * .9); c.lay(inner * 1., rgb(120, 82, 50)); c.lay(inner * .8 * step(-.05, .08, k), SOOT * 1.3); tear = (np.abs(c.LN[:, 2]) < .5) * (c.b > .1); c.lay(np.maximum(tear, .9 * inner * step(.17, .08, c.edge) * (c.b > .14)) * step(-.14, -.04, k), NAKED * .92); c.bare, c.spared = c.all, .9
    v.stack(o, [(-.04, 0), (.05, 0)], pit, at=M, w=.01, fine=1.6); v.stack(o, [(0, 0), (thick, 0)], flap, at=M @ put((0, .02, .03), about('x', open_)), w=.02, fine=1.6)

# ---------------------------------------------------------------- what moves far
def standing(v, pose, *finals, turns=False):
    """What follows is made, lit and painted in this pose (a matrix), and then stands where these of the game's parts have it at rest: (part, matrix), of the same space as `pose`. Several that look alike share one picture: a gun that the game has twice, packed and set up, or four legs. None of its faces is taken away as unseen, since in another pose one sees it. turns: it goes with the turret, so that its shade lies softly round it. Ends with the next `v.on`."""
    v.part, v.turns, v.lean, v.finals = finals[0][0], turns, pose, [(part, M @ np.linalg.inv(pose)) for part, M in finals]

Drop, Meshes = kit.drop_hidden, kit.meshes
def drop_hidden(v, sky):
    """As the toolbox's, but what rises or unfolds keeps all its faces (`whole`): a barrel that is raised shows its lower side."""
    order, whole = list(v.pieces), [(p, list(p.sheets), [sh.tri for sh in p.sheets]) for p in v.pieces if getattr(p, 'whole', False)]; Drop(v, sky); left = set(map(id, v.pieces)) | {id(p) for p, *_ in whole}
    for p, sheets, tris in whole:
        p.sheets = sheets
        for sh, tri in zip(sheets, tris): sh.tri = tri
    v.pieces = [p for p in order if id(p) in left]
def meshes(v):
    """As the toolbox's, with what stands elsewhere than it was painted."""
    own = v.pieces; v.pieces = [q for p in own for q in ([kit.Piece(part, p.turns, p.sheets, [M @ at for at in p.places], p.paint, p.fine) for part, M in p.finals] if getattr(p, 'finals', None) else [p])]; out = Meshes(v); v.pieces = own; return out
kit.drop_hidden, kit.meshes = drop_hidden, meshes

def about_(at, *turns):
    """All is turned about this place, which stays."""
    return put(at, turned(*turns)) @ put(-V(*at))
