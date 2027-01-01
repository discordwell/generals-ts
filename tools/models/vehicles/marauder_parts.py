# What the Marauder needs beyond the toolbox: turrets of which one sees one at a time, and the things it is patched together from.
import numpy as np
import kit as men
from vehicles import kit
from vehicles.kit import *

class Sets(kit.Vehicle):
    """A vehicle with parts that are never seen together. sets: {name: (its parts, the axis about which its turret turns)}. Each set is shaded, and its hidden faces are taken away, as if the others were not there; the hull takes the mean shade of all.
    burns: (x, y, z, radius) where it has burnt, in place of `soot`, and holes: the same, where a shell has gone in: both leave the army's colour clean. singed: how much smoke lies over all the rest, 0 to 1."""
    def __init__(v, coat, sets): super().__init__(coat); v.sets, v.painted, v.burns, v.holes, v.singed = sets, [], [], [], 0.
    def set_of(v, piece): return next((k for k, (parts, _) in v.sets.items() if piece.part in parts), '')
    def only(v, name):
        """The vehicle as one sees it with this set."""
        one = kit.Vehicle(v.coat, v.sets[name][1] if name else (0, 0)); one.tracks = v.tracks; one.pieces = [p for p in v.pieces if v.set_of(p) in ('', name)]; return one
    def add(v, *a, spare=False, **k):
        """spare: the fire leaves it clean."""
        super().add(*a, **k); p = v.pieces[-1]; paint = p.paint
        def count(c): v.painted.append((p, len(c.P))); paint(c); burn(c, v.burns, v.holes, v.singed) if v.burns and not spare else None
        p.paint = count

class SetsSky:
    """`kit.Sky` for each set. The kit asks for all painted points in one go, one piece after the other; here each goes to the sky of its own set."""
    def __init__(s, v): s.v, s.skies = v, {name: sky(v.only(name)) for name in v.sets}
    def of(s, at, normal, turns):
        names = np.concatenate([np.full(n, s.v.set_of(p), 'U9') for p, n in s.v.painted if p.turns == turns]); out = np.zeros(len(at))
        for name, one in s.skies.items():
            for on, n, share in ((names == name, 90, 1), (names == '', 45, 1 / len(s.skies))):
                if on.any(): out[on] += one.of(at[on], normal[on], turns, n) * share
        return out

def drop_sets(v, _):
    one = {name: v.only(name) for name in ['', *v.sets]}; skies = {name: sky(q) for name, q in one.items()}; out = []
    for name, q in one.items(): q.pieces = [p for p in v.pieces if v.set_of(p) == name]; drop(q, skies[name]); out += q.pieces
    v.pieces = out

sky, drop = kit.Sky, kit.drop_hidden
kit.Sky = lambda v: SetsSky(v) if isinstance(v, Sets) else sky(v)
kit.drop_hidden = lambda v, s: drop_sets(v, s) if isinstance(v, Sets) else drop(v, s)

def barred(h, v):
    """The strip of the tracks: nearly black, with a pale raised bar across on each link, and nothing that runs along it. Like `kit.links`."""
    y, x = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE * v.look['links'], indexing='ij'); t = np.abs(x % 1 - .5) * 2; d = np.abs(y / kit.OUTSIDE[1] - .5) * 2; out, side = y < kit.OUTSIDE[1], y < kit.BESIDE[1]
    bar = step(.56, .44, t) * step(1.02, .9, d); lit = np.exp(-((x % 1 - .36) / .07) ** 2) * bar; k = np.where(out, .16 + 1.7 * bar + .4 * lit, np.where(side, .22 + .9 * step(.7, .5, t), .25 + .3 * step(.7, .5, t)))
    return np.array(v.look['track'])[None, None] * k[..., None], np.where(out, .9 - .9 * bar, np.where(side, .5 * step(.5, .7, t), .6))
links = kit.links
kit.links = lambda h, v: barred(h, v) if isinstance(v, Sets) else links(h, v)

RED, SCORCHED, IRONED = rgb(122, 62, 40), rgb(112, 76, 44), rgb(92, 84, 74)

def burn(c, spots, holes=(), singed=0.):
    """Burnt patches, black with a frayed but clear edge, scorched brown round it and ash in its middle, drawn out along the vehicle; where a shell has gone in, a hole in torn bright metal. What is darker already stays, and so does the army's colour."""
    free = 1 - c.team
    def sooty(colour, k): new = mix(c.col, colour, k * free); c.col = np.where((new.sum(1) < c.col.sum(1))[:, None], new, c.col)
    sooty(SOOT * 1.6, singed * step(.46, .62, cloud(c.P * V(.7, 1, 1), .34, 77, 3)))
    for *p, r in spots:
        d = np.linalg.norm((c.P - V(*p)) * V(.7, 1, 1), axis=1) / r + 1.5 * (cloud(c.P * V(.5, 1.1, 1), .42, 40, 2) - .5) + .5 * (cloud(c.P * V(.5, 1.2, 1), 1.9, 47, 2) - .5)
        sooty(SCORCHED, .8 * step(1.6, .95, d)); sooty(SOOT * .5, .96 * step(1.05, .84, d)); c.col = mix(c.col, rgb(74, 68, 60), .5 * (r > 2.5) * free * step(.55, .1, d) * step(.40, .60, cloud(c.P, .9, 52, 2)))
    for *p, r in holes: q = c.P - V(*p); d = np.linalg.norm(q, axis=1) / r + 1.3 * (cloud(c.P, 1.6, 9, 2) - .5); sooty(SOOT * .6, .8 * step(2.6, 1.2, d)); c.lay(step(1.4, 1.1, d) * step(.45, .6, cloud(c.P, 1.1, 19, 2)) * free, STEEL * 1.2); c.lay(step(1, .8, d) * free, DARK * .35)

def scorched(paint, a, b, seed, patch_=False):
    """Paint for something round along X, blackened from a on: soot that is drawn out and frays until b. patch_: a burnt patch between a and b on its upper side, brown round it."""
    def skin(c):
        paint(c); turn = np.arctan2(c.b, c.c); fray = cloud(np.stack([c.a * .22, np.cos(turn) * 1.1, np.sin(turn) * 1.1], 1), .9, seed, 2) - .5
        if patch_: d = np.hypot((c.a - (a + b) / 2) / ((b - a) / 2), (turn - .5) / 1.5) + 1.5 * fray; c.lay(.8 * step(1.35, .9, d), SCORCHED); c.lay(.95 * step(.98, .78, d), SOOT * .6)
        else: t = (c.a - a) / (b - a) + 1.9 * fray; c.lay(.55 * step(1.35, .9, t), SCORCHED * .8); c.lay(.93 * step(1.02, .72, t), SOOT * .75)
    return skin
def patch(c, where, colour, half):
    """A plate welded on, painted: `where` are its two coordinates from its middle, `half` its half sizes. A soft seam runs round it."""
    (a, b), (w, h) = where, half; d = np.maximum(np.abs(a) - w, np.abs(b) - h); c.lay(step(.12, -.12, d), colour); c.col = c.col * (1 - .28 * np.exp(-(d / .13) ** 2))[:, None]
def rusty(c, much=.5, size=.3, seed=11):
    """Calm rust: a few large soft fields."""
    c.lay(step(.60, .80, cloud(c.P, size, seed, 2)) * much, RUST)
def runs(c, top, long=2.6, much=.7, along_=None, seed=3):
    """Rust that has run down a wall from the height `top`, in a few broad soft streaks. along_: the way along the wall, for a round one."""
    u = (c.P * np.cross(V(0, 0, 1), c.N)).sum(1) + 9 * np.round(c.N[:, 0]) if along_ is None else along_; q = lambda k, s: cloud(np.stack([u * k, c.z * .09, 0 * u], 1), 1., s, 2); down = (top - c.z) / long
    c.lay(much * step(.50, .64, q(.62, seed)) * step(1.15, .25, down + 1.2 * (q(.9, seed + 5) - .5)) * (down > -.05) * (np.abs(c.N[:, 2]) < .8), RED)
def stained(c, top, foot, much=.5, **k):
    """An upright wall: browner towards its foot, in clouds, rust running down from its upper edge, and dark right under that."""
    side = np.abs(c.N[:, 2]) < .8; c.lay(side * much * step(.35, .62, cloud(c.P, .33, 31, 2) + .28 * (top - c.z) / (top - foot)), rgb(118, 84, 48)); runs(c, top, **k); c.lay(side * step(top - .42, top - .3, c.z), DARK)
def bordered(c, in_=.62, much=.8, seed=4):
    """The flat top of a roof: a seam runs round it inside of its edge, and along that, here and there, it has rusted."""
    top = c.N[:, 2] > .95; d = c.edge - in_; c.lay(top * much * step(.50, .62, cloud(c.P, .33, seed, 2)) * step(-.15, .05, d) * step(1.15, .25, d), RED); c.col = c.col * (1 - .6 * top * np.exp(-(d / .1) ** 2))[:, None]

def turret(v, low, high, z, walls, roof, w=.26, **k):
    """A turret welded out of plates: walls that lean in from the outline `low` (x, y) at its foot to `high` under the roof, and the roof, a plate of its own that reaches a little over a dark seam. z: of the foot, of the seam, of the top. More words go to `stained`."""
    def ring(outline, out, height): o = np.c_[np.array(outline, float), np.zeros(len(outline))]; return inset(o, unit(area(o)), -out, False) + V(0, 0, height)
    def body(c): walls(c); stained(c, z[1], z[0], **k); c.lay(c.N[:, 2] > .8, DARK)
    v.add(solid([ring(low, -.5, z[0]), ring(low, 0, z[0] + .5), ring(high, 0, z[1])], .16), body, fine=.85); v.add(solid([ring(high, .14, z[1] + .1), ring(high, -.3, z[2])], w), roof)
def block(v, low, high, top, z, walls, shoulders, roof, seam_, lift={}, w=.26, **k):
    """A tall turret welded out of plates: walls that lean in from the outline `low` at the deck in one sweep to `high`, a dark seam, broad shoulders that slope up from there to `top`, and on them a flat roof plate with a hard edge. z: of the foot, the seam, the lower and the upper end of the shoulders.
    seam_: more paint for the dark groove round the roof plate, such as rust. lift: {corner: how far up its edge the foot is cut there, 0 to 1}. More words go to `stained`."""
    flat = lambda o, h: np.c_[np.array(o, float), np.full(len(o), h)]; foot, seam = flat(low, z[0]), flat(high, z[1]); foot = np.array([p + (q - p) * lift.get(i, 0) for i, (p, q) in enumerate(zip(foot, seam))])
    grown = lambda o, h, by: inset(flat(o, 0), unit(area(flat(o, 0))), -by, False) + V(0, 0, h)
    v.add(solid([foot, seam], .16), lambda c: (walls(c), stained(c, z[1], z[0], **k), c.lay(c.N[:, 2] > .8, DARK)), fine=.85)
    def groove(c): shoulders(c); other, on = c.col, c.N[:, 2:] > .99; c.col = other.copy(); c.lay(c.all, DARK); seam_(c); c.col = np.where(on, c.col, other)
    def plate(c): roof(c); c.lay(c.N[:, 2] < .9, DARK); c.bare = c.all
    v.add(solid([grown(high, z[1] + .1, .12), flat(high, z[2]), flat(top, z[3])], w), groove, fine=.9); v.add(solid([grown(top, z[3] - .05, -.3), grown(top, z[3] + .15, -.34)], .03), plate)
def against(low, high, z, i, t=.5, up=.5):
    """A place on the wall of such a turret that begins at the corner i of its outlines: Z out of it, Y up along it. t, up: how far along and how far up it is, 0 to 1."""
    a, b, d, e = (V(*o[j % len(o)], h) for o, h in ((low, z[0] + .5), (high, z[1])) for j in (i, i + 1)); foot, head = a + (b - a) * t, d + (e - d) * t; y = unit(head - foot); n = unit(np.cross(y, b - a)); mid = np.mean([*low], 0); at = foot + (head - foot) * up
    return put(at, np.stack([np.cross(y, n), y, n], 1)) if n[:2] @ (at[:2] - mid) > 0 else put(at, np.stack([np.cross(y, -n), y, -n], 1))
def notched(v, at, r, z, deep, paint, wide=.68, inner=2.5, w=.13):
    """A flat round lid in which four notches are cut, each with a dark ground."""
    a0 = np.degrees(np.arcsin(wide / r)); p = []
    for q in range(4):
        for a in (a0, *((33, 57) if r > 3.5 else (45,)), 90 - a0): p.append((r * np.cos(np.radians(a + 90 * q)), r * np.sin(np.radians(a + 90 * q))))
        c_, s_ = np.cos(np.radians(90 * q + 90)), np.sin(np.radians(90 * q + 90)); p += [(inner * c_ + wide * s_, inner * s_ - wide * c_), (inner * c_ - wide * s_, inner * s_ + wide * c_)]
    def skin(c): v.painter(paint)(c); c.lay((c.N[:, 2] < .5) * (np.hypot(c.a, c.b) < r - .25), DARK)
    v.stack(p, [(z[0], 0), (z[1], deep)], skin, at=put((*at, 0)), w=w)

def wavy(net):
    """A sheet in waves that looks up."""
    P = np.array(net, float); n = men.normals(P, False); return [grid(P, n * np.where(n[..., 2:] < 0, -1, 1))]
def ribbed(v, x, y, z, ribs, paint=None, high=.13, at=None, lift=None, **k):
    """A sheet of corrugated iron, lying; its ribs go along X. lift: how far it is bent up at a place, f(x from 0 to 1, y from 0 to 1)."""
    q = np.linspace(0, ribs, ribs * 4 + 1); x = np.linspace(*x, 3) if lift else x; net = [[(a, y[0] + (y[1] - y[0]) * t / ribs, z + high * np.sin(t * 2 * np.pi) + (lift((a - x[0]) / (x[-1] - x[0]), t / ribs) if lift else 0)) for a in x] for t in q]
    v.add(wavy(net), paint, at, **k)
    if lift: below = np.array(net[::4], float) - V(0, 0, high + .05); v.add([grid(below, -men.normals(below, False))], IRONED, at, fine=.5)

def slats(v, M, wide, high, bars, frame, paint, sunk=.25):
    """A vent: a broad frame round a dark hole with bars, all bars one wavy sheet, dark in its valleys. M: its middle, Z out of the wall, Y along the bars. sunk: how far its frame reaches into the wall."""
    w, h = wide / 2, high / 2; coat_, f = v.painter(paint), .46
    def rim(c): v.painter(frame)(c); d = np.minimum(w - np.abs(c.a), h - np.abs(c.b)); c.lay((c.LN[:, 2] > .8) * step(f - .04, f + .04, d), DARK); c.lies -= .6; c.bare = c.all
    def bar(c): coat_(c); c.lay(step(.35, -.55, (c.c - .24) / .08), DARK); c.lies -= 1
    v.box((-w, w), (-h, h), (-sunk, .2), rim, at=[M], top=.05, w=.03, fine=.8)
    x = np.linspace(-w + f, w - f, bars * 4 + 1); net = [[(t, y, .24 + .08 * np.sin(i * np.pi / 2 - np.pi / 2)) for y in (f - h, h - f)] for i, t in enumerate(x)]; v.add(wavy(net), bar, M)
def wall(at, out):
    """A place on a wall that looks to `out`: Z out of it, Y up along it."""
    n = unit(V(*out)); x = unit(np.cross(V(0, 0, 1), n)); return put(at, np.stack([x, np.cross(n, x), n], 1))

def hatchbox(v, at, r, high, paint):
    """A commander's box: a black drum with slits to look through, and on it a flat pale plate with a hard edge and four deep notches."""
    x, y, z = at
    def drum(c): a = np.arctan2(c.b, c.c) / (2 * np.pi) * 6; c.lay(c.all, DARK); d = np.maximum(np.abs(a % 1 - .5) * 2 * np.pi * r / 6 - r * .27, np.abs(c.a - high * .45) - high * .15); c.lay(step(.06, -.06, d) * (c.LN[:, 0] < .5), GLASS * .7, .3)
    v.round([(-.1, r * .97), (high - .3, r * .97), (high - .3, 0)], put(at, UP), drum, 14, w=.05); notched(v, (x, y), r, (z + high - .32, z + high), .03, paint, r * .165, r * .66, 0)
def lamps(v, M, y, lip, out=False):
    """What stands under the front end of a fender from y[0] to y[1]: a pale lip, and a black box whose face leans back, so that one sees its wide lamp and the small yellow one on each side of it from above too. out: they are broken, and the glass is gone."""
    mid = sum(y) / 2; v.box((12.7, 13.3), y, (5.0, 5.5), lip, at=[M], w=.24)
    def face(c): c.lay(c.all, DARK * .6); [c.lay(step(.31, .23, np.hypot(c.b - mid + k, c.c - 4.45)) * (c.LN[:, 0] > .5), rgb(236, 176, 70) * (1 - .7 * out)) for k in (-1.72, 1.62)]; c.bare = c.all; c.lies -= 1
    v.hull([(11.6, 4.4), (12.6, 4.35), (13.6, 3.75), (13.72, 3.95), (13.2, 5.08), (11.6, 5.08)], (y[0] + .45, y[1] - .25), face, at=M, w=.05)
    def lens(c): d = np.minimum(1.08 - np.abs(c.b), .44 - np.abs(c.c)); glass = step(.05, .12, d) * (c.LN[:, 0] > .5); c.lay(c.all, TIN_ * .8); c.lay(glass, GLASS * .4 if out else V(1.3, 1.26, 1.1)); c.lay(out * glass * step(.60, .64, cloud(c.P, 1.7, 5, 2)), TIN_ * .8); c.lay(glass * step(.1, .04, np.abs(c.b)), TIN_ * .5); c.bare = c.all; c.lies -= 1; c.rough[:] = .95 if out else .3
    v.box((-.05, .14), (-1.08, 1.08), (-.44, .44), lens, at=[M @ put((13.46, mid - .05, 4.52), turned(('y', -24.7)))], w=.05, fine=1.8)
TIN_ = rgb(150, 150, 146)

def pierced(c, r, rows, around, size, start, pitch):
    """Openings through the wall of a pipe along X, hard black, with light on the lower edge of each: rows of them, `around` in each. size: half of how long and of how wide they are."""
    a = np.arctan2(c.b, c.c) / (2 * np.pi) * around - .5; side = np.hypot(c.b, c.c) > r * .9; (long, wide), at = size, (np.round(a) + .5) * 2 * np.pi / around; off = (a - np.round(a)) * 2 * np.pi * r / around; low = np.sign(off * -np.sin(at)) * np.abs(off)
    for i in range(rows):
        t = c.a - start - i * pitch; d = np.hypot(np.maximum(np.abs(t) - long + wide, 0), off) - wide
        c.col = c.col * (1 + .8 * side * band(-.02, .17, d, .05) * step(-.1, -wide * .6, low))[:, None]; c.lay(step(.05, -.05, d) * side, DARK * .5)
    c.lies -= 1
def sleeve(v, a, b, r, rows, paint, around=4, dent=0):
    """A wide jacket round a barrel, pierced by a few large openings. dent: (how far along, 0 to 1, and at how many degrees from its top to the left) it has been struck in."""
    long = np.linalg.norm(V(*b) - V(*a)); coat_, pitch = v.painter(paint), (long - .5) / rows
    hit = [(long * np.clip(dent[0] + k, 0, .9), r * (1 - .0005 * j)) for j, k in enumerate((-.17, 0, .17))] if dent else []
    v.round([(0, r), *hit, (long - .25, r * (.998 if hit else 1)), (long, r * .86), (long, r * .5)], along(a, b), lambda c: (coat_(c), pierced(c, r, rows, around, (pitch * .36, r * .43), .2 + pitch * .5, pitch)), 12, w=.14, fine=1.4)
    if dent:          # the places of its middle ring go in, and those before and behind it look there
        sh = v.pieces[-1].sheets[0]; x, n = sh.at, sh.normal.copy(); turn = np.degrees(np.arctan2(x[:, 1], x[:, 2])); near = np.clip(1 - np.abs((turn - dent[1] + 180) % 360 - 180) / 62, 0, 1); far = x[:, 0] - long * dent[0]; on = np.abs(far) < .2 * long
        n[:, 0] -= np.sign(far) * (np.abs(far) > .01) * on * near * 1.1; sh.normal = unit(n); x[:, 1:] *= (1 - .42 * near * (np.abs(far) < .01))[:, None]
def brake(v, gun, start, r, holes, thick):
    """The coloured end of a barrel: a muzzle brake with a row of dark holes on both sides, high enough to be seen from above. gun: its root and where shots start; start: where the brake begins, 0 to 1; r: how wide it is there and at its end; thick: the barrel."""
    M = along(*gun); long = np.linalg.norm(V(*gun[1]) - V(*gun[0])); a = start * long; room = long - a; pitch = (room - .9) / holes; size = (pitch * .36, r[0] * .52); wide = lambda x: r[0] + (r[1] - r[0]) * (x - a) / room
    def skin(c):
        army(c); q = np.hypot(c.b, c.c); turn = np.abs(np.arctan2(c.b, c.c)); skin_ = q > wide(c.a) * .88
        for i in range(holes): d = np.hypot((c.a - a - .55 - pitch * (i + .5)) / size[0], (turn - 1.02) * wide(c.a) / size[1]); c.lay(step(1.08, .92, d) * skin_, DARK * .5)
        c.lay(step(r[1] * .5 + .06, r[1] * .5 - .02, q) * (c.a > long - 1), DARK); c.bare = np.maximum(c.bare, 1. * (c.a > long - 1)); c.lies -= 1
    v.round([(a, thick), (a + .05, r[0]), (long - .35, wide(long - .35)), (long, r[1] * .9), (long, r[1] * .5), (long - .6, 0)], M, skin, 10, w=.08, fine=1.5)

def lid(v, at, r, paint, open_=False, away=0):
    """A small round lid. open_: it is thrown back on its hinge, thick and black with smoke inside, and one looks into the dark. away: the hinge is behind, or so many degrees round."""
    hole = lambda c: (v.painter(paint)(c), c.lay(step(r * .84, r * .76, np.hypot(c.b, c.c)), DARK * .5))
    v.round([(-.15, r), (.2, r), (.2, 0)], put(at, UP), hole if open_ else paint, 9, w=.08)
    inside = lambda c: (c.lay(c.all, STEEL * .5), c.lay(step(r * .84, r * .76, np.hypot(c.b, c.c)) * step(.02, -.06, c.a), SOOT * .55))
    if open_:
        M = put(at, turned(('z', away))); v.round([(-.22, 0), (-.22, r), (.2, r), (.22, 0)], M @ put((-r * .98, 0, .34), turned(('y', -146))) @ put((r, 0, 0), UP), inside, 9, w=.08)
def disc(v, at, r, wide, paint, cols=9, bevel=.1, **k):
    """A plain wheel, for where a skirt or the track hides most of it: a tyre and a flat dish."""
    def skin(c): q = np.hypot(c.b, c.c); v.painter(paint)(c); c.lay(step(r * .77, r * .83, q), RUBBER); c.col = c.col * (1 - .35 * np.exp(-((q - r * .8) / .1) ** 2) - .25 * np.exp(-((q - r * .3) / .1) ** 2))[:, None]
    v.round([(0, r), (wide / 2, r * .96), (wide / 2 - .15, 0)], [put(p, LEFT) for p in at], skin, cols, w=bevel, both=True, **k)
def tilt(at, *turns):
    """All turned about a place."""
    return put(at, turned(*turns)) @ put(-V(*at))
def bedroll(v, a, b, r):
    """A rolled tarpaulin with two straps, in few faces."""
    long = np.linalg.norm(V(*b) - V(*a)); v.round([(0, 0), (.02, r * .9), (long - .02, r * .9), (long, 0)], along(a, b), lambda c: (cloth(c, CANVAS), [c.lay(band(t - .14, t + .14, c.a, .03), CANVAS * .5) for t in (long * .25, long * .75)]), 8, w=.12)

def cupola(v, at, r, high, paint=None, slits=6, cols=14):
    """A commander's box: a round tower, black all round under its pale lid, with slits to look through, and four dark periscopes that reach over the edge of its lid."""
    x, y, z = at; coat_ = v.painter(paint)
    def skin(c):
        coat_(c); q, a = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) / (2 * np.pi); side = c.LN[:, 0] < .5; d = np.maximum(np.abs(((a * slits) % 1) - .5) * 2 * np.pi * r / slits - r * .27, np.abs(c.a - high * .56) - high * .15)
        c.lay(side * step(high * .9, high * .84, c.a) * (.72 + .22 * step(.24, .1, d)), DARK); c.lay(step(.06, -.06, d) * side, GLASS * .7, .3)
        e = np.maximum(np.abs((a * 4) % 1 - .5) * np.pi / 2 * q - r * .17, r * .66 - q); c.lay(step(.07, -.07, e) * (c.a > high * .9), DARK, .4)
    v.round([(-.1, r), (high + .12, r), (high + .12, 0)], put(at, UP), skin, cols, w=.05)
