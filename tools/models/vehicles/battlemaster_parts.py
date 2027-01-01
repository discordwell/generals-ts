# First made for the Battlemaster, for whoever wants them too: a vehicle that has burnt at few places and not in spots, a lamp, rings and a mouth for a gun; a dome of cast steel, a body bent out of one outline, a body drawn through ovals (each gives a list for `Vehicle.add`); and painted, a red star and a strap.
from vehicles.kit import *
from vehicles.crusader_parts import Tank, star

class Hit(Tank):
    """A Tank with few large burns, each with a source that one sees, and paint as bright as ever beside them. hits, set anew for what follows, so that a fire on the hull does not blacken the turret: (x, y, z, radius, way, long): where it burns, and the way into which its smoke is drawn, `long` times as far. holes: (x, y, z, radius), where a shell has gone in. smoke: how much darker the hull has become, and as much again low on its sides; its turret stays as it was, so that one goes on seeing that first. `c.smoked` says for a paint how much of that it takes. The army's colour stays clean, and so does the share `c.spared` of whatever a paint says."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.hits, v.smoke = [], 0.
    def add(v, sheets, paint=None, *a, **k):
        coat, hits, smoke = v.painter(paint), v.hits, 0 if v.turns else v.smoke
        def burnt(c): coat(c); c.col = c.col * (1 - smoke * getattr(c, 'smoked', 1) * (1 + step(5.6, 3, c.z)) * (1 - c.team) * (1 - getattr(c, 'spared', 0)))[:, None]; charred(c, hits); [torn(c, *h) for h in v.holes]
        super().add(sheets, burnt if hits else coat, *a, **k)

CHAR, BARE = rgb(11, 10, 9), rgb(214, 208, 182)          # what has burnt black, metal without paint
def charred(c, hits):
    """Black with a ragged edge, drawn out along its way, and beside it what makes black look black: metal scraped bare, most of all along edges, which stay pale within the black too."""
    on, heat, rim = (1 - c.team) * (1 - getattr(c, 'spared', 0)), np.full(len(c.P), -9.), np.exp(-(c.edge / .17) ** 2)
    for x, y, z, r, way, long in hits: q, w = c.P - V(x, y, z), unit(V(*way)); ahead = q @ w; off = np.linalg.norm(q - ahead[:, None] * w, axis=1); heat = np.maximum(heat, 1 - np.hypot(off, np.where(ahead > 0, ahead / long, ahead)) / r)
    k = heat + 1.5 * (cloud(c.P * V(.6, 1, 1), .42, 40, 3) - .5); rubbed = step(.4, .56, cloud(c.P, .55, 61, 2)); near = on * step(-.9, -.1, k)
    c.col = c.col * (1 - .4 * near)[:, None]; c.lay((.45 * step(.9, .5, c.N[:, 2])) * on * band(-.5, .02, k, .16) * step(.52, .62, cloud(c.P * V(.5, 1, 1), .5, 63, 2)), BARE)
    black = on * step(0, .3, k); c.lay(.97 * black, CHAR); c.lay(near * rim * rubbed * (.9 - .45 * step(.3, .8, k)), BARE); c.bare = np.maximum(c.bare, black)

def torn(c, x, y, z, r):
    """Where a shell has gone in: black, and round it a short, ragged collar of bare metal, brightest on its lower lip, which the light falls on, and so bright there that shade on a wall leaves it pale."""
    q = c.P - V(x, y, z); d = np.linalg.norm(q, axis=1) / r; n = c.N[d.argmin()]; across = unit(np.cross((0, 0, 1), n)) if abs(n[2]) < .95 else V(0, 1, 0); turn = np.arctan2(q @ np.cross(n, across), q @ across)
    tooth = np.abs((turn * 7 / 2 / np.pi) % 1 - .5) * 2; out = 1.2 + .36 * tooth * (.5 + .5 * np.sin(turn * 2 + .8)) + .1 * np.sin(turn + 4); on = (d < 3) * (1 - c.team) * (c.N @ n > .2); c.lay(.35 * on * step(2.2, 1.3, d), CHAR); c.lay(on * step(out + .09, out - .03, d), BARE * (1. + .95 * step(.35, -.7, np.sin(turn)))[:, None]); c.lay(on * step(1.06, .96, d), CHAR * .2)

def smeared(c, turn, top, low):
    """Soot has run down the walls of a round turret from its roof, each streak as far as it came, and between them rain has washed it bright. turn: the angle of each point; top, low: between which heights."""
    round_ = lambda fine, seed: cloud(np.stack([6 * np.cos(turn), 6 * np.sin(turn), c.z * .1], -1), fine, seed, 2); k = round_(1.15, 64); long = top - (top - low) * (.1 + 1.5 * (round_(.7, 65) - .2)); wall = step(top, top - .9, c.z)
    c.col = c.col * (1 + .3 * wall * step(.5, .36, k))[:, None]; c.lay(.68 * step(.51, .68, k) * step(long - .7, long + 1.1, c.z), SOOT * .8)


# ---------------------------------------------------------------- shapes
def lens(v, at, r, state='lit', white=V(3, 3, 2.9)):
    """A lamp's glass at these places, its X out of it: pure white from wherever one looks (shade cannot dim it), in a dark rim. state: `lit`, `dim` behind soot, `cracked` with a star of pale cracks, or `dead`; glass that is not whole does not shine in the sun."""
    def skin(c):
        q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); c.lay(c.all, DARK * .6); glass = {'lit': white, 'dim': rgb(214, 210, 192) * .8, 'cracked': rgb(96, 104, 104), 'dead': GLASS * .5}[state]; c.lay(step(r * .96, r * .8, q) * (c.LN[:, 0] > .3), glass)
        if state == 'cracked': c.lay(step(.06, .02, np.abs(np.sin(turn * 2.5 + .6)) * q) * step(r * .85, r * .7, q), rgb(190, 192, 184))
        c.bare = c.all; c.lies -= 1; c.rough[:] = .3 if state == 'lit' else .95
    v.round([(-.05, r), (.09, r), (.16, r * .7), (.19, 0)], at, skin, 10, w=.04, fine=1.8)

def rings(coat, dark, light, at, start):
    """Paint for a barrel: from `start` on it is dark, and from a to b of each pair in `at` it has a white ring."""
    def paint(c): c.lay(c.all, coat); c.lay(step(start - .05, start + .05, c.a), dark); [c.lay(band(a, b, c.a, .05), light) for a, b in at]
    return paint

def mouth(coat, long, light, deep=.3):
    """Paint for a barrel `long` units long with a pale rim round its mouth."""
    def paint(c): (coat if callable(coat) else men.plain(coat))(c); c.lay(step(long - deep - .05, long - deep + .05, c.a), light)
    return paint

def ring(n): return np.radians(np.linspace(-180, 180, n, endpoint=False))
def oval(a, half, full=2.):
    """Points round an oval at the angles a. half: its two half axes. full: 2 is an ellipse, more comes nearer to a rectangle."""
    c, s = np.cos(a), np.sin(a); r = (np.abs(c / half[0]) ** full + np.abs(s / half[1]) ** full) ** (-1 / full); return np.stack([r * c, r * s], -1)
def closed(at, normal): return grid(*(np.concatenate([q, q[:, :1]], 1) for q in (at, normal)))

def dome(plan, levels, cols=30, mid=(0, 0), dents=()):
    """Cast steel: round from above and round from the side. plan: f(angles) -> x and y of its widest outline. levels: (how wide, z), from below to above; 0 closes it. What is wide reaches out from `mid`. dents: (x, y, z, how wide, how deep)."""
    a, (k, z) = ring(cols), np.array(levels, float).T; fine = np.linspace(0, 1, len(k)); curve = lambda t: np.stack([np.interp(t, fine, k), np.interp(t, fine, z)], -1)
    def at(a, t): q = curve(t); p = plan(a) - V(*mid); return np.concatenate([p[None] * q[:, None, :1] + V(*mid), np.broadcast_to(q[:, None, 1:], (len(t), len(a), 1))], -1)
    P = at(a, fine); wide = at(a + .01, fine) - at(a - .01, fine); slope = np.gradient(curve(fine), axis=0); p = plan(a) - V(*mid)
    high = np.concatenate([p[None] * slope[:, None, :1], np.broadcast_to(slope[:, None, 1:], (len(k), cols, 1))], -1); n = np.cross(wide, high); flat = np.linalg.norm(n, axis=-1, keepdims=True) < 1e-6; n = unit(np.where(flat, V(0, 0, 1), n)); whole = P
    for *q, r, deep in dents: P = P - n * (deep * np.exp(-(np.linalg.norm(whole - V(*q), axis=-1, keepdims=True) / r) ** 2))
    if len(dents): m = men.normals(P, True); n = np.where(np.linalg.norm(P - whole, axis=-1, keepdims=True) > .02, m * np.sign((m * n).sum(-1, keepdims=True)), n)
    return [closed(P, n)]

def bent(outline, y, w=EDGE, bend=35):
    """A body out of its outline from the side, (x, z), like `hull`, but round wherever that turns by less than `bend` degrees: mudguards, drums, rolls of sheet. y: from, to."""
    p = np.array(outline, float); q = np.roll(p, -1, 0); p = p if (p[:, 0] * q[:, 1] - p[:, 1] * q[:, 0]).sum() < 0 else p[::-1]; d = np.roll(p, -1, 0) - p; long = np.linalg.norm(d, axis=1); t = d / long[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; rows, hard = [], []
    for i in range(len(p)):
        if n[i - 1] @ n[i] > np.cos(np.radians(bend)): rows.append((p[i], unit(n[i - 1] + n[i]))); continue
        hard.append(len(rows)); rows += [(p[i] - t[i - 1] * min(w, .4 * long[i - 1]), n[i - 1]), (p[i] + t[i] * min(w, .4 * long[i]), n[i])]
    hard += [len(rows)] if hard and hard[0] == 0 else []; rows.append(rows[0]); q, m = (np.array(r) for r in zip(*rows)); out = lambda a, y: np.c_[a[:, 0], np.full(len(a), y), a[:, 1]]; ins, side = q - m * w, np.broadcast_to(V(0, 1., 0), (len(q), 3))
    sheets = [grid(np.stack([out(ins, y[0]), out(q, y[0] + w), out(q, y[1] - w), out(ins, y[1])], 1), np.stack([-side, out(m, 0), out(m, 0), side], 1), ([h for h in hard if h < len(q) - 1], (0, 2)))]
    for k, s in ((0, -1), (1, 1)): f = out(ins[:-1], y[k]); f = f if area(f)[1] * s > 0 else f[::-1]; sheets.append(face(f, V(0, 1. * s, 0)))
    return sheets

def through(ovals, cols=16):
    """A soft body through ovals that stand across X: (x, y and z of its middle, half its width, half its height, `full` of `oval`), from back to front. Both ends are closed flatly by one of no size."""
    a = ring(cols); P = np.array([np.c_[np.full(cols, x), V(y, z) + oval(a, (b, c), f)] for x, y, z, b, c, f in ovals]); return [closed(P, men.normals(P, True) * (1 if ((P - P.mean((0, 1))) * men.normals(P, True)).sum() > 0 else -1))]


# ---------------------------------------------------------------- paint
RED, RIM = rgb(176, 38, 26), rgb(206, 196, 164)
def red_star(c, x, z, r):
    """China's vehicles wear it: a plain red star with a soft pale rim, on both sides of a vehicle, r from its middle to each point. Fire leaves it, since one reads the army by it."""
    on = np.abs(c.N[:, 1]) > .7; d = star(c.x - x, c.z - z, r); c.lay(on * step(.16, .06, d) * .8, RIM); c.lay(on * step(.03, -.05, d), RED); c.spared = .85 * on * step(.2, .1, d)

def straps(c, *ways, wide=.16):
    """Dark bands round a box, where one of these ways is 0, with a light edge on both sides."""
    for d in ways: c.col = c.col * (1 - .5 * step(wide, wide - .08, np.abs(d)) + .16 * band(wide, wide + .16, np.abs(d), .05))[:, None]
