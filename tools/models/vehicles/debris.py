# What flies and falls in every explosion, a line for each: chunks of wall, piers, beams, gun barrels, bent plates, car parts, wheels, scraps (docs/vehicles.md, "Chunks that fly"):
#
#   python3 tools/models/vehicles/debris.py FOLDER [NAME ...]
#
# makes FOLDER/NAME.glb for each, NAME being the game's model in whose place it stands, and FOLDER/debris.webp, the one picture that all of them have, with debris-bare.webp, which says that no snow and no sand lies on them. Needs numpy and Pillow.
#
# They turn in the air, so each is closed and painted on all sides. `Chunk` has its shapes; a shape takes its paint by the name of a field of the picture (TILES), and lies on it as large as it is, K points to a unit.
import json, os, struct, sys
if __name__ == '__main__': sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:1] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'men')]           # so `kit` is that of the men, and ours is `vehicles.kit`
import numpy as np
from vehicles.kit import V, along, area, cloud, face, inset, mix, rgb, step, turned, unit

SIZE, K = 256, 6.5
# x, y, width and height of each field, in points. What lies at its rim goes on into the next two points, so no field shines into its neighbour.
TILES = dict(plaster=(0, 0, 92, 72), wall=(92, 0, 92, 72), core=(184, 0, 72, 48), barrel=(184, 48, 72, 24), brick=(0, 72, 72, 64), road=(72, 72, 92, 64), hull=(164, 72, 92, 36), trim=(164, 108, 92, 8), gilt=(164, 116, 92, 20),
             car=(0, 136, 92, 36), rubble=(0, 172, 92, 12), flange=(92, 136, 92, 11), girder=(92, 147, 92, 37), front=(184, 136, 72, 26), rust=(184, 162, 72, 22),
             tin=(0, 184, 64, 72), door=(64, 184, 50, 60), lamp=(184, 136, 22, 18), scrap=(114, 184, 50, 50), shard=(114, 234, 50, 22), wheel=(164, 184, 48, 48), tread=(164, 232, 36, 12), soot=(200, 232, 12, 12), hem=(164, 244, 48, 12), drum=(212, 184, 44, 72))          # `lamp` is a piece of `front`
SOOT, ASH, STEEL = rgb(24, 21, 19), rgb(168, 157, 140), rgb(204, 200, 191)


# ---------------------------------------------------------------- the picture
class Field:
    """u to the right and v down, in points from the corner of the field. col is painted; hole: 1 where one sees through it."""
    def __init__(f, w, h, seed): f.w, f.h, f.seed = w, h, seed; f.v, f.u = np.mgrid[0:h, 0:w] + .5; f.col = np.zeros((h, w, 3)); f.hole = np.zeros((h, w))
    def soft(f, size, seed=0, n=2, stretch=(1, 1)): return cloud(np.stack([f.u * stretch[0], f.v * stretch[1], f.u * 0 + f.seed * 31 + seed * 7], -1).reshape(-1, 3), 1 / size, f.seed + seed, n).reshape(f.h, f.w)
    def lay(f, mask, colour): f.col = mix(f.col, colour, np.clip(mask, 0, 1))
    def fill(f, colour, much=.16, size=9): f.col = np.array(colour) * (1 + 2 * much * (f.soft(size, 1, 3) - .5))[..., None]
    def line(f, way, wide, dark): """dark < 1: a seam; > 1: a light edge. way: 0 on it."""; f.col = f.col * (1 + (dark - 1) * np.exp(-(way / wide) ** 2))[..., None]
    def punch(f, much): """More between its light and its dark, as bright as before."""; f.col = np.clip(f.col.mean((0, 1)) * (1 - much) + f.col * much, .05, 1)
    def patch(f, share, size, seed=0, edge=.3, stretch=(1, 1), way=None, n=2, rag=.5):
        """Ragged patches that cover this share of the field. edge: how soft their border is, .3 about two points; rag: how ragged. way: the side from which they come, as what burns does; else they lie all over."""
        q = f.soft(size, seed, n, stretch) + rag * (f.soft(size / 3.5, seed + 20, n, stretch) + .44 * f.soft(size / 9, seed + 40, 1, stretch)); q = (q - q.mean()) / q.std()
        if way: w = unit(V(*way, 0.)); q = q + 5 * ((f.u / f.w - .5) * w[0] + (f.v / f.h - .5) * w[1])
        at = np.quantile(q, 1 - share); return step(at - edge, at + edge, q)
    def rooted(f, mask):
        """Of a mask only what hangs together with the rim of the field, and no holes in it: a spot by itself in the middle looks like a stencil, since many pieces have it."""
        def grown(m):
            at = np.zeros_like(m); at[[0, -1]] = m[[0, -1]]; at[:, [0, -1]] = m[:, [0, -1]]
            while True:
                q = np.pad(at, 1); q = m & (q[1:-1, 1:-1] | q[2:, 1:-1] | q[:-2, 1:-1] | q[1:-1, 2:] | q[1:-1, :-2])
                if (q == at).all(): return at
                at = q
        return np.where(grown(mask < .98), mask * grown(mask > .02), 1)
    def scorch(f, share, way=None, seed=5, much=.88, size=22): """Black with a ragged edge, through which what it lies on can be guessed, and brown where it ends."""; f.lay(.5 * f.patch(min(share + .2, 1), size, seed, .7, way=way, rag=.3), rgb(58, 45, 37)); f.lay(much * f.patch(share, size, seed, .3, way=way, rag=.35), SOOT)
    def courses(f, row, long, seed=8):
        """Bricks or blocks. Out: a number from 0 to 1 for each of them, and where the joints are."""
        k = np.floor(f.v / row); u = f.u + long / 2 * (k % 2); n = np.floor(u / long); near = lambda q, size: step(1.25, .35, np.minimum(q % size, size - q % size)); return np.random.default_rng(seed).uniform(0, 1, (40, 40))[k.astype(int), n.astype(int)], np.maximum(near(f.v, row), near(u, long))

def bricks(f):
    """Each of another tone, a few nearly black, a few pale."""
    tone, joint = f.courses(8.6, 17); c = np.array(rgb(140, 92, 68)) * (.55 + .7 * tone)[..., None]; c = mix(c, rgb(50, 38, 33), (tone < .2) * 1.); c = mix(c, rgb(178, 148, 120), (tone > .84) * .85); return mix(c, rgb(94, 82, 71), .65 * joint) * (1 + .4 * (f.soft(5, 1, 3) - .5))[..., None]
def plaster(f):
    """Bricks look out at its upper left, soot comes from the right and from below; what lies between is bare, so that no piece wears a mark."""
    f.fill(rgb(134, 112, 91), .16, 12); f.lay(.5 * f.patch(.35, 16, 2, .5), rgb(104, 87, 72)); off = f.rooted(f.patch(.2, 15, 3, .12, way=(-1, -.55), rag=.45)); f.lay(step(.02, .5, f.soft(9, 31) * off) * .4, rgb(186, 166, 140)); f.col = mix(f.col, .84 * bricks(f), step(.25, .6, off))
    edge = np.hypot(*np.gradient(off)); f.lay(.55 * step(.12, .4, edge), rgb(60, 47, 39)); f.lay(.45 * f.patch(.45, 17, 15, .6, way=(.9, .7), rag=.3), rgb(66, 52, 42)); f.lay(.9 * f.rooted(f.patch(.36, 15, 5, .25, way=(.75, .75), rag=.4)), SOOT); f.punch(1.2)
def wall(f):
    tone, joint = f.courses(11, 21, 3); f.fill(rgb(104, 97, 87), .2, 6); f.col = f.col * (.5 + .86 * tone)[..., None]; f.lay(.65 * joint, rgb(42, 38, 34)); f.lay(.45 * f.patch(.2, 14, 6, .5, stretch=(1, .4)), ASH); f.scorch(.48, (-1, .5), 2); f.punch(1.3)
def stones(f, size, seed=0):
    """Which of the strewn places each point is nearest to, and how far its edge is."""
    g = np.random.default_rng(seed); n = int(f.w * f.h / size ** 2); p = np.c_[g.uniform(-2, f.w + 2, n), g.uniform(-2, f.h + 2, n)]; d = np.hypot(f.u[..., None] - p[:, 0], f.v[..., None] - p[:, 1]); o = np.argsort(d, -1)[..., :2]; a, b = (np.take_along_axis(d, o[..., i:i + 1], -1)[..., 0] for i in (0, 1)); return g.uniform(0, 1, n)[o[..., 0]], b - a
def core(f):
    """Where a wall is broken: pale, with stones in it and holes where stones were."""
    f.fill(rgb(142, 120, 97), .26, 7); who, edge = stones(f, 4.6, 4); inside = step(.1, 1.6, edge); f.line(edge, .8, .84); f.lay(.5 * (who > .88) * inside, rgb(138, 92, 70)); f.lay(.6 * (who < .1) * inside, rgb(66, 55, 46)); f.lay(.4 * (np.abs(who - .5) < .16) * inside, rgb(184, 167, 143)); f.lay(.5 * f.patch(.3, 16, 5, .6), rgb(74, 60, 50)); f.scorch(.24, (.5, .9), 7, .8, 14); f.punch(1.2)
def brick(f): f.col = bricks(f); f.lay(.45 * f.patch(.16, 14, 4, .4), rgb(150, 130, 110)); f.scorch(.36, (-.7, -.7), 4); f.punch(1.25)
def crack(f, path, wide, seed=1):
    """How near each point is to a crack through these places, which runs in jags and is widest in its middle."""
    g = np.random.default_rng(seed); p = V(*path); out = np.zeros((f.h, f.w)); d = np.diff(p, axis=0); k = np.linspace(0, 1, 5)[:-1]; q = np.concatenate([a + np.outer(k, b) + np.outer(g.uniform(-1, 1, 4) * (k > 0) * .14, (-b[1], b[0])) for a, b in zip(p, d)] + [p[-1:]])
    for i, (a, b) in enumerate(zip(q, q[1:])): t = np.clip(((f.u - a[0]) * (b - a)[0] + (f.v - a[1]) * (b - a)[1]) / ((b - a) ** 2).sum(), 0, 1); w = wide * (1.25 - abs(2 * (i + .5) / (len(q) - 1) - 1)) * g.uniform(.7, 1.2); out = np.maximum(out, step(w + .7, w - .3, np.hypot(f.u - a[0] - t * (b - a)[0], f.v - a[1] - t * (b - a)[1])))
    return out
def road(f):
    """Dark asphalt with its lines, and two long cracks that branch."""
    f.fill(rgb(80, 79, 76), .2, 6); f.lay(.4 * f.patch(.3, 20, 9, .6), rgb(46, 45, 43)); worn = .55 + .45 * f.soft(7, 12); f.lay(.85 * step(1.9, 1.1, np.abs(f.v - 13)) * worn, rgb(184, 180, 166)); [f.lay(.85 * step(1.4, .7, np.abs(f.v - y)) * worn, rgb(188, 152, 56)) for y in (42, 46.5)]
    for path, wide in (((-2, 24), (17, 30), (31, 21), (50, 31), (68, 27), (94, 36)), 1.1), (((31, 21), (37, 9), (48, -2)), .8), (((50, 31), (53, 46), (64, 66)), .9), (((17, 30), (14, 47), (4, 66)), .7), (((68, 27), (76, 14), (79, -2)), .7): c = crack(f, path, wide, len(path) + int(path[0][0])); f.lay(.3 * np.roll(c, 2, 0), rgb(122, 118, 110)); f.lay(.92 * c, rgb(18, 17, 16))
    f.scorch(.14, (-1, 1), 6, .6)
def rubble(f):
    """The broken side of a road: pale stones, black between them."""
    f.fill(rgb(196, 190, 177), .2, 5); who, edge = stones(f, 5, 9); f.col = f.col * (.62 + .6 * who)[..., None]; f.lay(.85 * step(1.3, .3, edge), rgb(30, 27, 25)); f.lay(.75 * f.patch(.2, 7, 4, .4), rgb(44, 39, 36))
def hull(f):
    """Armour out of a fire: black, brown where the heat ended, one seam, and bare steel in a few small scuffs."""
    f.fill(rgb(17, 13, 11), .25, 9); f.lay(.85 * f.patch(.3, 17, 2, .8, way=(0, .6), rag=.25), rgb(80, 51, 29)); f.line(f.v - 25 - .06 * f.u, .8, .35); f.line(f.v - 26.6 - .06 * f.u, .7, 1.5); f.line(f.u - 58, .7, .4); f.lay(.95 * f.patch(.24, 13, 11, .3) * f.patch(.36, 3, 12, .3, (.55, 1), rag=.15), STEEL)
def trim(f):
    """The edge of a plate, v across it: gold, a dark groove, a narrow band of brighter gold."""
    f.fill(rgb(168, 114, 38), .18, 10); f.lay(step(.6, .2, np.abs(f.v - 4.2) - .3), rgb(36, 25, 18)); f.lay(step(.9, .5, np.abs(f.v - 6)), rgb(228, 180, 80)); f.lay(.8 * f.patch(.14, 7, 3, stretch=(.5, 1)), rgb(40, 30, 24))
def gilt(f):
    """Ochre armour with a row of black slots, scorched from one end."""
    f.fill(rgb(150, 112, 46), .16, 9); f.lay(.5 * f.patch(.3, 12, 2, .6), rgb(98, 70, 36)); f.line(f.v - 2.6, .7, .4); f.line(f.v - 4, .6, 1.3); [f.lay(.92 * step(.5, -.3, np.maximum(np.abs(f.u - u) - 1.2, np.abs(f.v - 12.5) - 4.6)), rgb(22, 18, 16)) for u in (16, 20.5, 25, 29.5, 60, 64.5, 69)]; f.line(f.u - 45, .8, .35); f.lay(.85 * f.patch(.25, 11, 6, .3, way=(1, .2)), SOOT); f.lay(.8 * f.patch(.1, 5, 8, .3), SOOT)
def barrel(f):
    """All of a gun barrel, v around it, its muzzle at the right: gold along the side that faces up, with a long black slot, and the rest brown and burnt black."""
    f.fill(rgb(54, 37, 23), .22, 9); d = np.abs(f.v - 7 - 1.2 * (f.soft(14, 3) - .5)); f.lay(.95 * step(5.6, 2.6, d), rgb(164, 108, 32)); f.lay(.95 * step(3.4, .8, d), rgb(236, 180, 72)); f.lay(.6 * step(1.6, .4, d), rgb(255, 214, 116)); f.lay(.85 * step(6.5, 2.5, np.abs(f.v - 18.5)), SOOT); f.lay(.7 * f.patch(.16, 7, 3, .4, (.3, 1)) * step(1, 4, d), rgb(44, 30, 21))
    for a, b in ((48, 62), (17, 23)): f.lay(.95 * step(.5, -.4, np.maximum(np.abs(f.u - (a + b) / 2) - (b - a) / 2, np.abs(f.v - 7.6) - 1.7)), rgb(15, 12, 11))
    f.lay(.9 * step(1.6, 1, np.abs(f.u - 44)), rgb(24, 18, 14)); f.lay(.8 * step(11, 0, f.u + 7 * (f.soft(5, 7) - .5)), SOOT)
def metal(f):
    """The sheet of a burnt car: nearly black, rubbed paler in one direction, rust where its paint has gone."""
    f.fill(rgb(43, 42, 42), .16, 14); f.lay(.5 * f.patch(.3, 15, 3, .6, (.35, 1)), rgb(80, 78, 77)); f.lay(.4 * f.patch(.05, 9, 7, .4), rgb(92, 62, 46)); f.lay(.7 * f.patch(.26, 18, 9, .6), rgb(24, 23, 23))
def crease(f, way): f.line(way, 1, .55); f.line(way - 2, .9, 1.25)
def car(f): metal(f); [crease(f, q) for q in (f.v - 11, f.v - 29, f.u - 30 + .2 * f.v, f.u - 66)]
def front(f):
    """The face of a car: a lamp, and beside it the grille, over the bumper."""
    metal(f); x, y = f.u, f.v; f.lay(step(.6, -.6, np.maximum(np.abs(x - 47) - 23, np.abs(y - 10) - 7.5)), rgb(92, 90, 87)); f.lay(step(.6, -.6, np.maximum(np.abs(x - 47) - 21.4, np.abs(y - 10) - 6)), rgb(17, 16, 16)); [f.lay(.9 * step(.9, .3, np.abs(y - q)) * step(.5, -.5, np.abs(x - 47) - 21.4), rgb(80, 78, 75)) for q in (7, 10, 13)]
    r = np.hypot((x - 11) / 9, (y - 10) / 7.5); f.lay(step(1.05, .95, r), rgb(120, 117, 112)); f.lay(step(.84, .74, r), rgb(30, 29, 29)); f.lay(step(.7, .6, r) * step(-1, 1, x - y * .7 - 2), rgb(158, 157, 149)); f.lay(.8 * step(.5, -.5, np.abs(y - 21.5) - 2), rgb(82, 80, 78)); f.line(y - 18.6, .8, .4); f.lay(.8 * f.patch(.16, 15, 8), SOOT)
def rust(f): f.fill(rgb(60, 46, 38), .2, 9); f.lay(.7 * f.patch(.28, 11, 3, stretch=(.4, 1)), rgb(112, 68, 43)); f.lay(.6 * f.patch(.14, 8, 6, stretch=(.4, 1)), rgb(112, 107, 101)); f.lay(.8 * f.patch(.3, 16, 8), SOOT)
def flange(f): f.fill(rgb(150, 145, 134), .1, 12); f.line(f.v - 2, .9, .6); f.line(f.v - 9, .9, .6); f.lay(.55 * f.patch(.14, 9, 4, stretch=(.4, 1)), rgb(110, 76, 54)); f.lay(.6 * f.patch(.2, 14, 6), rgb(58, 54, 50))
def girder(f):
    """The web of a steel girder with a row of openings, each with light on its lower edge."""
    f.fill(rgb(196, 190, 176), .1, 12); x, y = np.abs(f.u % 13.14 - 6.57), np.abs(f.v - 15); d = np.maximum(x - 3.6, y - 6.5) + .35 * np.maximum(x + y - 8, 0); f.lay(step(2, 1, d), rgb(222, 216, 201)); f.lay(step(.4, -.4, d), rgb(20, 18, 17)); [f.line(f.v - q, 1, .5) for q in (1, 27, 36)]; f.line(f.v - 29, 1, 1.25)
    f.lay(.5 * f.patch(.16, 10, 4, stretch=(1, .35)), rgb(110, 76, 54)); f.lay(.7 * f.patch(.12, 15, 6), rgb(50, 46, 43))
def tin(f):
    """Bright corrugated sheet with a few shots through it, of which one has torn it open. Soot covers half of it and runs out over one edge; one corner has gone."""
    f.fill(rgb(196, 198, 200), .1, 12); f.lay(.45 * f.patch(.2, 10, 2, stretch=(1, .25)), rgb(232, 233, 232)); f.lay(.45 * f.patch(.1, 9, 3, stretch=(1, .3)), rgb(122, 84, 58)); f.lay(.6 * step(.5, 0, np.abs(f.v - 50) - .4), rgb(60, 56, 53))
    f.lay(.5 * f.patch(.62, 20, 5, .8, (1, .6), (.8, -.35), rag=.3), rgb(66, 58, 52)); f.lay(.84 * f.patch(.46, 20, 5, .7, (1, .6), (.7, -.3), rag=.45), rgb(33, 30, 28)); f.col = f.col * (.66 + .34 * np.cos(f.u / 3.55 * 2 * np.pi))[..., None]; rag = 3 * (f.soft(4, 4) - .5) + 4 * (f.soft(9, 14) - .5)
    for x, y, r, long in ((24, 41, 4.6, 1.5), (43, 30, 2.5, 1), (17, 20, 1.3, 1), (48, 52, 1.6, 1.2)): d = np.hypot(f.u - x, (f.v - y) / long) + rag * r / 3.4 - r; f.lay(.9 * step(.5 * r + .9, .25 * r + .4, d) * step(-r, 1, f.u - x + y - f.v), rgb(212, 210, 204)); f.hole = np.maximum(f.hole, step(.5, -.5, d))
    gone = f.u * .8 + (f.h - f.v) - 15 + 2.4 * rag + 2.4 * np.sin(f.u * .5 + 1) + 1.3 * np.sin(f.u * 1.3); f.lay(.85 * step(3, 1.6, gone), rgb(206, 204, 198)); f.hole = np.maximum(f.hole, step(.5, -.5, gone))
def drum(f):
    """Around the drum from above to below, its height from left to right: two hoops, yellow paint, rust where it has come off, and soot at its torn edge."""
    f.fill(rgb(186, 128, 44), .14, 9); f.lay(.8 * f.patch(.34, 13, 3, .3, (.6, 1)), rgb(92, 55, 33)); [(f.line(f.u - x, 1, .4), f.line(f.u - x - 2, .9, 1.45)) for x in (14, 29)]; f.lay(.9 * f.patch(.3, 12, 5, .3, (.6, 1), (.8, 0), rag=.4), SOOT); f.lay(.7 * f.patch(.06, 4, 8, .3), rgb(206, 190, 160))
def wheel(f):
    x, y = (f.u - 24) / 23, (f.v - 24) / 23; r, a = np.hypot(x, y), np.arctan2(y, x); f.fill(rgb(36, 34, 33), .12, 9); f.line(r - .93, .06, 1.35); f.line(r - .74, .03, .5); f.lay(step(.66, .62, r), rgb(160, 155, 147)); f.lay(step(.55, .51, r), rgb(15, 14, 14)); spoke = np.abs((a * 5 / 2 / np.pi) % 1 - .5) * 2
    f.lay(step(.58, .55, r) * step(.5, .3, spoke * np.maximum(r, .2) / .42), rgb(160, 155, 147)); f.lay(step(.2, .16, r), rgb(160, 155, 147)); f.lay(step(.1, .06, r), rgb(24, 23, 22)); f.lay(.55 * f.patch(.3, 14, 3, .3), SOOT)
def tread(f): f.fill(rgb(54, 51, 49), .1, 8); f.lay(.85 * step(-.25, .25, np.sin(f.u / 4 * 2 * np.pi + 1.3 * np.sign(f.v - 6))), rgb(19, 18, 17)); f.line(f.v - 6, .8, .5)
def soot(f): f.fill(SOOT, .1, 5)
def hem(f): """The folded or cut edge of a car's sheet."""; f.fill(rgb(86, 84, 81), .16, 8); f.lay(.7 * f.patch(.3, 9, 3), rgb(40, 38, 37))
def door(f):
    metal(f); x, y = np.abs(f.u - 25), f.v; pane = step(18.6, 17.4, x + .28 * (26 - y)) * step(5, 6, y) * step(25.5, 24.5, y); f.line(np.maximum(x + .28 * (26 - y) - 19, np.maximum(5 - y, y - 26)), 1.1, 1.5); shard = step(4, 3, (f.u - 9) * .6 + (24 - y) * .7) + step(3.4, 2.6, np.abs(f.u - 31) * .8 + (24.5 - y))
    f.lay(pane, rgb(84, 92, 94)); f.hole = pane * (1 - np.clip(shard, 0, 1)); [f.line(f.u - q, .9, .5) for q in (4, 46)]; f.line(f.v - 56, .9, .5); crease(f, y - 41); f.lay(step(.9, .4, np.maximum(np.abs(f.u - 39) / 3.6, np.abs(f.v - 32) / 1.3)), rgb(142, 136, 127))
def scrap(f, share=.07):
    """Black, and bare steel along its torn border and in some long scratches."""
    f.fill(SOOT, .2, 8); f.lay(.5 * f.patch(.25, 12, 2), rgb(70, 56, 46)); d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); q = f.soft(9, 9, 2); q = (q - q.mean()) / q.std(); f.lay(step(1.2, -1.2, d - 1.8 - 6 * np.clip(q - .1, 0, 1.6)), rgb(208, 202, 188)); f.lay(.85 * f.patch(share, 10, 4, .4, (.35, 1), rag=.2), STEEL)
def shard(f): scrap(f, .1)

def picture(seed=5):
    """All fields side by side, and as alpha where one sees no hole."""
    out = np.zeros((SIZE, SIZE, 4))
    for i, (name, (x, y, w, h)) in enumerate(TILES.items()):
        if name == 'lamp': continue
        f = Field(w, h, seed + i); globals()[name](f); out[y:y + h, x:x + w] = np.dstack([np.clip(f.col, 0, 1), 1 - f.hole])
    return out


# ---------------------------------------------------------------- shapes
class Chunk:
    """Triangles with their places on the picture. Faces that meet at less than `round` degrees share the light between them. rough: how dull it is. spot: for the name of a field the place on it where faces lie, (u, v) from 0 to 1, and -1 as a third if mirrored; else any."""
    def __init__(c, seed=1, rough=.95, spot=()): c.g, c.rough, c.spot, c.at, c.uv, c.round = np.random.default_rng(seed), rough, dict(spot), [], [], []
    def take(c, at, uv, round_): c.at.append(at); c.uv.append(uv); c.round.append(np.full(len(at), round_))
    def lie(c, flat, tile, k=K, turn=None, whole=False):
        """Where a flat piece lies on its field: anywhere that it fits, and smaller if it does not. whole: it takes all of the field."""
        x, y, w, h = TILES[tile]; *at, mirror = (*c.spot.get(tile, c.g.uniform(0, 1, 2)), 1)[:3]; flat = flat * (mirror, 1); flat = flat[:, ::-1] if whole and turn else flat; lo, size = flat.min(0), np.maximum(np.ptp(flat, axis=0), 1e-6)
        if whole: return (V(x, y) + 1.2 + (flat - lo) / size * (V(w, h) - 2.4)) / SIZE
        turn = (size[0] < size[1]) != (w < h) if turn is None else turn
        if turn: flat, lo, size = flat[:, ::-1], lo[::-1], size[::-1]
        room = V(w, h) - 2.4; k = np.minimum(k, room / size); k = np.minimum(k, k.min() * 2); return (V(x, y) + 1.2 + (room - size * k) * at + (flat - lo) * k) / SIZE
    def flat(c, P, tile, **k):
        """One flat polygon, seen from where its corners go round against the clock."""
        P = np.array(P, float); n = unit(area(P - P[0])); s = face(P, n); c.take(P[s.tri], c.lie(s.flat * (1, -1), tile, **k)[s.tri], 20)
    def prism(c, plan, lo, hi, top='plaster', below='wall', sides='core', shrink=1., rough=0., shift=(0, 0)):
        """A body over a plan, (x, y) against the clock, from `lo` to `hi`, each one number or one for each corner. below: None if nobody can see it. sides: one paint, or one for each side. shrink, shift: its lower end is smaller and lies beside it, as where a wall breaks aslant. rough: its broken sides stand out halfway by up to so much."""
        o = np.array(plan, float); n = len(o); sides = [sides] * n if isinstance(sides, str) else sides; up = np.c_[o, np.broadcast_to(hi, n)]; down = np.c_[(o - o.mean(0)) * shrink + o.mean(0) + shift, np.broadcast_to(lo, n)]; near = np.roll(np.arange(n), -1)
        s = face(np.c_[o, 0 * o[:, :1]], V(0, 0, 1)); c.take(up[s.tri], c.lie(o, top)[s.tri], 20); below and c.take(down[s.tri[:, ::-1]], c.lie(o, below)[s.tri[:, ::-1]], 20); out = unit(np.c_[(np.roll(o, -1, 0) - np.roll(o, 1, 0))[:, 1], -(np.roll(o, -1, 0) - np.roll(o, 1, 0))[:, 0]])
        t = c.g.uniform(.3, .7, n)[:, None]; mid = up * t + down * (1 - t) + np.c_[out * (c.g.uniform(-.2, 1, n) * rough)[:, None], np.zeros(n)]
        for i, j in enumerate(near):
            for a, b in ((down, mid), (mid, up)) if rough and {sides[i], sides[i - 1], sides[j]} <= {'core', 'rubble'} else ((down, up),): q = np.array([a[i], a[j], b[j], b[i]]); w = np.r_[0, np.linalg.norm(q[1] - q[0])]; h = np.linalg.norm(q[3] - q[0]); uv = c.lie(np.array([(w[0], h), (w[1], h), (w[1], 0), (w[0], 0)]), sides[i]); c.take(q[[(0, 1, 2), (0, 2, 3)]], uv[[(0, 1, 2), (0, 2, 3)]], 20)
    def net(c, P, tile, back=None, thick=0., round_=40, rim=None, whole=False, k=K, turn=None):
        """Sheet metal through rows by columns of points, which lie in front of one from left to right and from below to above. back: the paint behind, `thick` away. rim: that of its narrow sides; without one they are open, which nobody sees of thin sheet."""
        P = np.array(P, float); r, n = P.shape[:2]; N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N = unit(N); way = lambda ax: np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=ax), axis=-1).mean(1 - ax))]
        flat = np.stack(np.meshgrid(way(1), -way(0)), -1).reshape(-1, 2); i = np.arange(r * n).reshape(r, n); a, b, d, e = (q.ravel() for q in (i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1])); tri = np.r_[np.c_[a, b, d], np.c_[a, d, e]]
        c.take(P.reshape(-1, 3)[tri], c.lie(flat, tile, k, turn, whole)[tri], round_)
        if back: Q = P - N * thick; c.take(Q.reshape(-1, 3)[tri[:, ::-1]], c.lie(flat, back, k, turn, whole)[tri[:, ::-1]], round_)
        if rim:
            ring = np.r_[i[0, :-1], i[:-1, -1], i[-1, :0:-1], i[:0:-1, 0]]; p, q = P.reshape(-1, 3), Q.reshape(-1, 3)
            for s, t in zip(ring, np.roll(ring, -1)): w = np.linalg.norm(p[t] - p[s]); uv = c.lie(np.array([(0, thick), (w, thick), (w, 0), (0, 0)]), rim); c.take(np.array([q[s], q[t], p[t], p[s]])[[(0, 1, 2), (0, 2, 3)]], uv[[(0, 1, 2), (0, 2, 3)]], 20)
    def tube(c, rings, tile, ends=('soot', 'soot'), round_=50, **k):
        """Round or square things: rings of equally many corners, each against the clock as one sees it from the end to which they go."""
        P = np.array(rings, float); c.net(np.concatenate([P, P[:, :1]], 1), tile, round_=round_, **k)
        for ring, end in ((P[0, ::-1], ends[0]), (P[-1], ends[1])):
            if end: uv = c.lie((ring - ring[0]) @ np.linalg.svd(ring - ring.mean(0))[2][:2].T, end); m = len(ring); t = np.array([(0, i, i + 1) for i in range(1, m - 1)]); c.take(ring[t], uv[t], 20)
    def lathe(c, a, b, profile, cols, tile, ends=('soot', 'soot'), start=0., torn=0., **k):
        """From a to b: (way from 0 to 1, radius). torn: its far end is ripped by so much of its length."""
        M = along(a, b); long = np.linalg.norm(V(*b) - V(*a)); w = np.radians(start + np.arange(cols) * 360 / cols); P = np.array([[(x * long, r * np.cos(t), r * np.sin(t)) for t in w] for x, r in profile]); P[-1, :, 0] -= c.g.uniform(0, torn, cols) * long; P[-1, :, 1:] *= 1 + np.sign(torn) * c.g.uniform(-.1, .35, cols)[:, None]; P = P @ M[:3, :3].T + M[:3, 3]; c.tube(P, tile, ends, **k); return P
    def rod(c, path, r=.16, tile='rust'):
        """An iron out of the concrete, bent: three sides."""
        p = np.array(path, float); d = unit(np.gradient(p, axis=0)); x = unit(np.cross(d, (.3, .2, 1))); y = np.cross(d, x); w = np.radians((90, 210, 330)); c.tube([p[i] + r * (np.cos(w)[:, None] * x[i] + np.sin(w)[:, None] * y[i]) for i in range(len(p))], tile, (None, tile), round_=80)
    def sheet(c, P, front, back, deep, rim, joined=(), **k):
        """A flat piece of sheet or plate, seen from where its corners go round against the clock. deep: how far its back lies behind each corner. joined: its sides, by their first corner, where the next piece goes on."""
        P = np.array(P, float); Q = P - deep; c.framed(P, [i for i in range(len(P)) if i not in joined][1]) if front == 'frame' else c.flat(P, front, **k); c.flat(Q[::-1], back)
        for i in range(len(P)):
            if i not in joined: j = (i + 1) % len(P); q = np.array([Q[i], Q[j], P[j], P[i]]); w, h = np.linalg.norm(P[j] - P[i]), np.linalg.norm(deep[i]); c.strip(q, rim) if rim == 'trim' else c.take(q[[(0, 1, 2), (0, 2, 3)]], c.lie(V((0, h), (w, h), (w, 0), (0, 0)), rim)[[(0, 1, 2), (0, 2, 3)]], 20)
    def strip(c, q, tile):
        """A narrow side, whose third and fourth corner have the upper edge of the field."""
        q = np.array(q, float); x, y, w, h = TILES[tile]; way = unit(q[1] - q[0]); u = (q - q[0]) @ way * K; u = u - u.min(); u = u * min(1, (w - 2.4) / u.max()); uv = (V(x, y) + 1.2 + np.c_[u + (w - 2.4 - u.max()) * c.g.uniform(), V(1, 1, 0, 0) * (h - 2.4)]) / SIZE; t = [(0, 1, 2), (0, 2, 3)]; c.take(q[t], uv[t], 20)
    def framed(c, P, torn, deep=.4):
        """A plate with an opening in it that is sunk in, black, and a frame of gold round it. torn: the side through which the break runs, so that the opening is cut off there."""
        n = unit(area(P - P[0])); m = np.cross(n, unit(np.roll(P, -1, 0) - P)); w = .95 * c.g.uniform(.75, 1.1, len(P)); w[torn] = 0; I = []
        for i, p in enumerate(P): a, b, k = m[i - 1], m[i], m[i - 1] @ m[i]; u, v = np.linalg.solve(V((1, k), (k, 1)), (w[i - 1], w[i])); I.append(p + a * u + b * v)
        I = np.array(I); mid = I.mean(0); D = mid + (I - mid) * .97 - n * deep; D[[torn, (torn + 1) % len(P)]] = I[[torn, (torn + 1) % len(P)]]
        for i in range(len(P)):
            if i != torn: j = (i + 1) % len(P); c.strip([P[i], P[j], I[j], I[i]], 'trim'); c.flat([I[i], I[j], D[j], D[i]], 'gilt')
        c.flat(D, 'soot')
    def turn(c, *turns): """All of it so far, in degrees."""; R = turned(*turns); c.at = [q @ R.T for q in c.at]; return c
    def fit(c, size, mid=(0, 0, 0)):
        """As large as it is to be along x, y and z."""
        P = np.concatenate(c.at).reshape(-1, 3); lo, hi = P.min(0), P.max(0); c.at = [(q - (lo + hi) / 2) * (V(*size) / np.maximum(hi - lo, 1e-6)) + V(*mid) for q in c.at]; return c
    def check(c):
        """A face that looks inwards is not drawn, and one sees through the piece: the tread of the car's wheels was so once. Two faces that meet run along their common edge in opposite directions, and what they enclose is more than nothing."""
        T = np.concatenate(c.at); _, i = np.unique(T.reshape(-1, 3).round(3), axis=0, return_inverse=True); i = i.reshape(-1, 3); i = i[(i != np.roll(i, 1, 1)).all(1)]; ways, often = np.unique(np.r_[i[:, :2], i[:, 1:], i[:, [2, 0]]], axis=0, return_counts=True); mid = T.reshape(-1, 3).mean(0); room = (np.cross(T[:, 0] - mid, T[:, 1] - mid) * (T[:, 2] - mid)).sum() / 6
        if (often > 1).any() or room <= 0: raise ValueError(f'{(often > 1).sum()} edges between faces of which one looks inwards, {room:.2f} enclosed')
        return c
    def done(c):
        """Corners that look, lie and are painted alike are one."""
        T, uv, lim = np.concatenate(c.at), np.concatenate(c.uv), np.cos(np.radians(np.concatenate(c.round))); g = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); big = np.linalg.norm(g, axis=1) > 1e-4; T, uv, lim, g = T[big], uv[big], lim[big], g[big]; n = unit(g); _, at = np.unique(T.reshape(-1, 3).round(3), axis=0, return_inverse=True); at = at.reshape(-1, 3); N = np.zeros((len(T), 3, 3))
        for t in range(len(T)):
            for i in range(3): on = (at == at[t, i]).any(1) & (n @ n[t] >= lim[t] - 1e-6); N[t, i] = unit(g[on].sum(0))
        rows = np.c_[T.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2)]; _, first, tri = np.unique(np.rint(rows * V(1e3, 1e3, 1e3, 100, 100, 100, 1e4, 1e4)), axis=0, return_index=True, return_inverse=True); return rows[first], tri.reshape(-1, 3)


# ---------------------------------------------------------------- pieces of houses
def broken(g, w, h, whole='', most=.2, parts=2):
    """The outline of a piece of wall, against the clock from its lower left: a field w by h. whole: the sides that are not broken, of `brtl` (below, right, top, left). Between two broken sides the corner has gone as a rule, and here and there a side is bitten into."""
    c = V((-w, -h), (w, -h), (w, h), (-w, h)) / 2; out = []; deep = most * min(w, h)
    for i, side in enumerate('brtl'):
        a, b = c[i], c[(i + 1) % 4]; d = unit(b - a); n = V(-d[1], d[0]); back = unit(c[i - 1] - a); mine, last = side not in whole, 'brtl'[i - 1] not in whole; k = g.uniform(.5, 1.7, 2) * deep
        out += [a] if mine and last and g.uniform() < .4 else [a + back * k[0] + d * k[0] * g.uniform(0, .3), a + d * k[1]] if mine and last else [a + d * k[1] * .6] if last else [a + back * k[0] * .6] if mine else [a]
        if mine: t = np.sort(g.uniform(.3, .7, parts)); out += [a + (b - a) * q + n * g.choice([.1, .25, .8], p=[.4, .35, .25]) * deep for q in (t if parts < 2 or t[1] - t[0] > .15 else (.34, .66))]
    return np.array(out)
def peeled(g, o, keep=.66, teeth=3):
    """What is left of the plaster on a piece of wall with this outline: it runs out to the border everywhere but on one side, where it ends in a ragged line."""
    way = unit(g.normal(size=2)); far = o @ way; at = far.min() + keep * np.ptp(far); stays = far < at; first = np.nonzero(stays & ~np.roll(stays, 1))[0][0]; o, far, stays = (np.roll(q, -first, 0) for q in (o, far, stays)); out = []
    for i in range(len(o)):
        j = (i + 1) % len(o)
        if stays[i]: out.append(o[i])
        if stays[i] == stays[j]: continue
        x = o[i] + (o[j] - o[i]) * (at - far[i]) / (far[j] - far[i])
        if stays[i]: ends = x
        else: t = (np.arange(teeth) + g.uniform(.25, .75, teeth)) / teeth; deep = np.where(np.arange(teeth) % 2, .2, .02) * g.uniform(.6, 1.3, teeth) * np.ptp(far); out += [ends, *(ends + np.outer(t, x - ends) - np.outer(deep, way)), x]
    return np.array(out)
def chunk(w, h, thick, whole='', face_='plaster', behind='wall', seed=1, irons=0, coat=False, rough=.5, shrink=None, most=.1, turns=(), long=.7, r=.16, skew=.1, wedge=.2, spot=(), sides='core'):
    """A piece of wall: its face, what lies behind it, broken sides with what walls are made of inside, and irons that stick out, `long` and r thick. skew, wedge: by how much its sides lean at most, and by how much it is thinner at one end. coat: the plaster is a layer of its own, and a part of it has come off the bricks."""
    c = Chunk(seed, spot=spot); g = c.g; o = broken(g, w, h, whole, most, 2 if len(whole) > 1 and not coat else 1); side = [('wall' if coat else face_) if q in whole else sides for q in sides_of(o, w, h)]; o = o * (1 + 2 * g.uniform(-skew, skew, 2) * o[:, ::-1] / (h, w)); way = unit(g.normal(size=2)) * wedge * 2; up = lambda p: thick / 2 * (1 + p / (w, h) @ way)
    c.prism(o, -thick / 2, up(o), 'brick' if coat else face_, behind, side, shrink or g.uniform(.93, 1), 0. if coat else rough * thick, g.uniform(-.25, .25, 2) * thick)
    if coat: p = peeled(g, o); c.prism(p, up(p) - .05, up(p) + .34, 'plaster', None, 'plaster')
    for i in range(irons): y = h * (-.3 + .6 * (i + .5) / irons); x = w / 2 * g.uniform(.5, .7); far = long * g.uniform(.7, 1.3); c.rod([(x, y, 0), (w / 2 + far * .4, y + g.uniform(-.2, .2), .1), (w / 2 + far, y + g.uniform(-.6, .6), g.uniform(-.7, .7))], r)
    return c.turn(*turns)
def sides_of(o, w, h):
    """For each side of an outline: b, r, t or l if it lies on that side of the field, else -."""
    a, b = o, np.roll(o, -1, 0); on = lambda p, q, k, v: (np.abs(p[:, k] - v) < 1e-6) & (np.abs(q[:, k] - v) < 1e-6); out = np.full(len(o), '-')
    for s, k, v in (('b', 1, -h / 2), ('r', 0, w / 2), ('t', 1, h / 2), ('l', 0, -w / 2)): out[on(a, b, k, v)] = s
    return out
def pier(long, a, b, tile, seed=1, irons=0, spot=(), k=1.4 * K):
    """A pillar or a beam of stone, upright. Above it is broken off in a step, with one high corner, and the stone shows some way down two of its sides; what burns has blackened the lower half. Its bricks are small ones. Below it is cut off aslant."""
    c = Chunk(seed, spot=spot); g = c.g; x, y = a / 2, b / 2; s, t = g.uniform(-.3, 0) * a, g.uniform(-.1, .2) * a; z = lambda *q: (.5 - V(*q) * g.uniform(.85, 1.15, len(q))) * long
    lo = -z(0, .05, .16, .1)[[0, 1, 2, 3]]; l0, ls, lt, l3 = z(.32, .23, .22, .3); hs, h1, h2, ht = z(.1, .0, .1, .13); m0, m1, m2 = z(.24, .3, .26); B = [(-x, -y, lo[0]), (x, -y, lo[1]), (x, y, lo[2]), (-x, y, lo[3])]
    L0, LS, LT, L3, HS, H1, H2, HT = (-x, -y, l0), (s, -y, ls), (t, y, lt), (-x, y, l3), (s, -y, hs), (x, -y, h1), (x, y, h2), (t, y, ht); F, C, R = (s + (x - s) * .45, -y, m0), (x, -y, m1), (x, y * .1, m2)
    c.flat([B[0], B[1], C, F, LS, L0], tile, k=k, turn=False); c.flat([LS, F, C, H1, HS], 'core'); c.flat([B[1], B[2], H2, R, C], tile, k=k, turn=False); c.flat([C, R, H2, H1], 'core'); c.flat([B[2], B[3], L3, LT, HT, H2], tile, k=k, turn=False); c.flat([B[3], B[0], L0, L3], tile, k=k, turn=False)
    c.flat([L0, LS, LT, L3], 'soot'); c.flat([LT, LS, HS, HT], 'core'); c.flat([HS, H1, H2], 'core'); c.flat([HS, H2, HT], 'core'); c.flat([B[3], B[2], B[1]], 'core'); c.flat([B[3], B[1], B[0]], 'core')
    for i in range(irons): q = V(-x * (.35 + .25 * i), y * (.5 - i), l0); top = long * (.42 - .13 * i); c.rod([q - (0, 0, .2), (q[0], q[1], (q[2] + top) / 2), (q[0] - x * .45, q[1] * 1.1, top)], .1)
    return c
def fan(low, top, high, turn, thick, seed=1, face_='brick', inner='core', parts=5, bite=.3, slope=.26, spot=()):
    """A piece out of the shell of a cooling tower, which leans inwards: radius below and above. Broad, with slanted ends. Its upper rim is torn, with one high corner, and slopes outwards, so that one sees from outside too how thick it is. bite, slope: how deep, in parts of its height."""
    c = Chunk(seed, spot=spot); g = c.g; a = np.radians(np.linspace(-turn / 2, turn / 2, parts + 1)); n = unit(V(high, top - low) * (1, -1)); tooth = lambda k, down=.5: (np.linspace(0, 1, parts + 1)[::g.choice((-1, 1))] * down + np.where(np.arange(parts + 1) % 2, 0, 1 - down) * g.uniform(.6, 1, parts + 1)) * k; b = a * g.uniform(.82, .95) + np.radians(turn * g.uniform(-.08, .08))
    at = lambda q, w, deep: np.c_[(low + (top - low) * q - n[0] * deep) * np.cos(w), (low + (top - low) * q - n[0] * deep) * np.sin(w), high * q - n[1] * deep]; lo, hi = tooth(.07, 0), 1 - tooth(bite, .7); wide = thick * g.uniform(.7, 1, parts + 1); out, in_ = ([at(lo, a, d), at(h, a + (b - a) * h, d)] for d, h in ((0, hi - g.uniform(.55, 1, parts + 1) * slope), (wide, hi)))
    c.net(out, face_, round_=14); c.net(in_[::-1], inner, round_=14); c.net([out[1], in_[1]], 'core', round_=10); c.net([in_[0], out[0]], 'core', round_=10)
    for i, s in ((0, 1), (-1, -1)): c.flat([out[0][i], out[1][i], in_[1][i], in_[0][i]][::s], 'core')
    return c
def corner(a, b, thick, high, seed=1, notch=0.):
    """Where two walls meet: plaster outside, bare inside, broken off above and below. notch: a window was beside it, so deep."""
    c = Chunk(seed); g = c.g; plan = V((0, 0), (a * .55, 0), (a, 0), (a, thick), (a * .5, thick), (thick, thick), (thick, b), (0, b), (0, b * .5)); n = len(plan); hi = high * (1 - g.uniform(0, .36, n)); lo = high * g.uniform(0, .22, n); hi[[0, 5]] = high; lo[0] = 0
    if notch: hi[[2, 3]] = high * (1 - notch)
    c.prism(plan, lo, hi, 'core', 'core', ['plaster', 'plaster', 'core', 'wall', 'wall', 'wall', 'core', 'plaster', 'plaster']); return c
def beam(long, high, wide, tile='rust', bent=12., seed=1, t=.24):
    """A piece of steel beam with its two flanges, upright, bent and twisted."""
    c = Chunk(seed, .7); h, w = high / 2, wide / 2; s = V((-h, -w), (-h + t, -w), (-h + t, -t / 2), (h - t, -t / 2), (h - t, -w), (h, -w), (h, w), (h - t, w), (h - t, t / 2), (-h + t, t / 2), (-h + t, w), (-h, w)); rings = []
    for k in (-1, 0, 1): R = turned(('z', 9 * k), ('y', bent * (k * k - .5) * k)); rings.append(np.c_[s, np.zeros(12)] @ R.T + V(.05 * bent * (k * k), 0, k * long / 2))
    P = np.array(rings); c.tube(P, tile, (None, None), 20)
    for ring, f in ((P[0], -1), (P[-1], 1)): [c.flat(ring[i][::f], tile) for i in ([0, 1, 10, 11], [2, 3, 8, 9], [4, 5, 6, 7])]
    return c


# ---------------------------------------------------------------- pieces of vehicles
def gun(long, r, profile, cols=7, torn=.08, block=None, seed=1, start=-50.):
    """A piece of a barrel, ripped off at its far end; at the near one is its muzzle with the bore. block: what it was fastened in, (from, to, half its width, half its height). start: how far it has turned about itself; its golden side looks to the right and up."""
    c = Chunk(seed, .7); ring = c.lathe((long / 2, 0, 0), (-long / 2, 0, 0), [(x, k * r) for x, k in profile], cols, 'barrel', (None, 'soot'), start, torn, whole=True, turn=True)[0]; near = np.roll(np.arange(cols), -1); mid = ring.mean(0); hole = mid + (ring - mid) * .62 - (.5 * r, 0, 0)
    for i, j in enumerate(near): c.flat([ring[j], ring[i], hole[i], hole[j]], 'trim')
    c.flat(hole[::-1], 'soot')
    if block: a, b, w, h = block; q = lambda x, k: [(x, w * k, -h * k), (x, w * k, h * k * .5), (x, w * k * .6, h * k), (x, -w * k * .6, h * k), (x, -w * k, h * k * .5), (x, -w * k, -h * k)]; A, B = q(a, .86), q(b, 1); c.flat(A[::-1], 'soot'); c.flat(B, 'hull'); [c.flat([A[i], A[i - 5], B[i - 5], B[i]], 'gilt' if i == 2 else 'hull') for i in range(6)]
    return c
def plate(shape, rows, cols, thick=.45, front='hull', back='rust', rim='rust', jag=.15, seed=1, round_=25, rough=.9, **k):
    """A sheet or a plate by what makes a place of each (s, t), both from -1 to 1. jag: how ragged its border is. rows, cols: how many, or at which."""
    c = Chunk(seed, rough); S, T = (np.linspace(-1, 1, n) if isinstance(n, int) else np.array(n, float) for n in (cols, rows)); P = np.zeros((len(T), len(S), 3))
    for i, t in enumerate(T):
        for j, s in enumerate(S): inner = V(0 < i < len(T) - 1, 0 < j < len(S) - 1); a, b = c.g.uniform(-jag, jag * .2, 2) * 2; P[i, j] = shape(s * (1 + (a if not inner[1] else a * .4)), t * (1 + (b if not inner[0] else b * .4)))
    c.net(P, front, back, thick, round_, rim, **k); return c
def panel(shape, rows, cols, **k): """Sheet of a car, bent in a curve."""; return plate(shape, rows, cols, **{**dict(thick=.2, front='car', back='car', rim='hem', jag=.03, round_=35), **k})
def folded(*pieces, seed=1, rough=.85, tile='car', thick=.18, rim='hem', spot=()):
    """Flat pieces of sheet or plate that meet at sharp folds: each its corners, against the clock as one sees it from outside, or (paint, corners) for one that has a field to itself. All of it is as thick at the folds as elsewhere. What is gilt or a frame has a golden edge."""
    c = Chunk(seed, rough, spot); pieces = [(p[0], np.array(p[1], float)) if isinstance(p[0], str) else ('', np.array(p, float)) for p in pieces]; side = lambda P: [(tuple(P[i]), tuple(P[(i + 1) % len(P)])) for i in range(len(P))]; all_ = {q for _, P in pieces for q in side(P)}; meet = {}
    for _, P in pieces: [meet.setdefault(tuple(p), []).append(unit(area(P - P[0]))) for p in P]
    deep = {p: np.linalg.lstsq(np.array(n), np.full(len(n), thick), .1)[0] for p, n in meet.items()}
    for name, P in pieces: gold = name in ('gilt', 'frame'); c.sheet(P, name or tile, tile, np.array([deep[tuple(p)] for p in P]), 'trim' if gold else rim, [i for i, (a, b) in enumerate(side(P)) if (b, a) in all_], **({} if gold else dict(whole=bool(name))))
    return c
def armoured(*pieces, seed=1, thick=.85, spot=()): """The corner of a hull: thick black plates."""; return folded(*pieces, seed=seed, tile='hull', thick=thick, rim='hull', rough=.9, spot=spot)
def rolled(r=1.5, wide=1.2, cols=10, flat=0., axle=0., seed=1, bare=False):
    """A burnt wheel, its axle along y, its rim sunk in on both sides. flat: its tyre has sunk in on one side. axle: so much of it has come along. bare: the tyre is gone."""
    c = Chunk(seed, .8); w = np.radians(np.arange(cols) * 360 / cols + 90); k = 1 - flat * step(-.3, -1, np.sin(w)); h = wide / 2; ring = lambda y, e: np.c_[np.cos(w) * r * e * (1 + flat * .2 * step(0, -1, np.sin(w)) * (e == 1)), np.full(cols, y), np.sin(w) * r * e * (k if e == 1 else 1)]; near = np.roll(np.arange(cols), -1)
    x, y, tw, th = TILES['tread']; u = np.arange(cols + 1) / cols; uv = lambda v: np.c_[x + 1.2 + u * (tw - 2.4), np.full(cols + 1, y + 1.2 + v * (th - 2.4))] / SIZE; P = np.array([np.r_[q, q[:1]] for q in (ring(-h, 1), ring(h, 1))]); U = np.array([uv(0), uv(1)])
    for i in range(cols): t = [((0, i), (1, i), (1, i + 1)), ((0, i), (1, i + 1), (0, i + 1))]; c.take(np.array([[P[a] for a in f] for f in t]), np.array([[U[a] for a in f] for f in t]), 50)
    x, y, tw, th = TILES['wheel']; disc = lambda e: (V(x, y) + 24 + np.c_[np.cos(w), -np.sin(w)] * 22.6 * (e if not bare else .74 * e)) / SIZE; inner = .64 if not bare else .8
    for at, s in ((h, -1), (-h, 1)):
        a, b = ring(at, 1), ring(at * .68, inner); q = np.array([a, a[near], b[near], b]); m = np.array([disc(1), disc(1)[near], disc(inner)[near], disc(inner)])
        for i in range(cols): t = V((0, 1, 2), (0, 2, 3)).astype(int)[:, ::s]; c.take(q[t, i], m[t, i], 50)
        t = np.array([(0, i, i + 1) for i in range(1, cols - 1)])[:, ::s]; c.take(b[t], disc(inner)[t], 20)
    if axle: c.lathe((0, -h * .6, 0), (0, -h - axle, 0), [(0, .32), (1, .26)], 4, 'rust', (None, 'rust'))
    return c
def flipped(c): """Mirrored about y, for the other side of a car."""; c.at = [q[:, ::-1] * (1, -1, 1) for q in c.at]; c.uv = [q[:, ::-1] for q in c.uv]; return c
def mouth(c, P, tile='hem', deep=1.2):
    """The open side of a box: its edge, and the hollow behind it. P: four corners."""
    P = np.array(P, float); n = unit(area(P - P[0])); I = P.mean(0) + (P - P.mean(0)) * .82; D = I - n * deep
    for A, B, t in ((P, I, tile), (I, D, 'soot')):
        for i in range(4): c.flat([A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]], t)
    c.flat(D, 'soot')
# X is ahead, Y to the left, Z up; the right side of the car
def corner_of_car(seed):
    """Its front corner: a lamp, half of the grille, the bumper, the arch of the wheel, a torn piece of the bonnet."""
    return folded([(-2.9, -1.7, 3.), (1.7, -1.8, 2.9), (1.9, 1.9, 3.1), (-.6, 1.5, 3.5), (-2.2, .2, 3.4)], ('front', [(2.5, -2, 1.1), (2.7, 1.7, 1.1), (1.9, 1.9, 3.1), (1.7, -1.8, 2.9)]), [(2.2, -2, 0), (2.4, 1.2, .1), (2.7, 1.7, 1.1), (2.5, -2, 1.1)],
                  [(-2.9, -2, 1.3), (-2.2, -2, 1.2), (-1.7, -2, 2), (-.6, -2, 2.4), (.5, -2, 2), (1, -2, 1), (1, -2, 0), (2.2, -2, 0), (2.5, -2, 1.1), (1.7, -1.8, 2.9), (-2.9, -1.7, 3)], seed=seed)
def bonnet(seed):
    """The bonnet, long and ripped off aslant, with the grille that hangs on it."""
    return folded([(-2.9, -2.4, 3.1), (1.6, -2.3, 2.6), (1.8, 1.6, 2.8), (.9, 2.7, 3), (-1.7, 3.7, 3.6), (-2.9, 1.6, 3.5)], ('front', [(2.5, -2.4, 1.2), (2.8, 1.3, 1.3), (1.8, 1.6, 2.8), (1.6, -2.3, 2.6)]), [(2, -2.4, 0), (2.3, .4, 0), (2.8, 1.3, 1.3), (2.5, -2.4, 1.2)],
                  [(-2.7, -2.5, 1.5), (-1.2, -2.5, 1.3), (-.6, -2.5, 1.9), (.1, -2.5, 1.9), (.8, -2.5, 1.2), (.9, -2.5, 0), (2, -2.4, 0), (2.5, -2.4, 1.2), (1.6, -2.3, 2.6), (-2.9, -2.4, 3.1)], seed=seed)
def lid(seed):
    """The lid of the boot with its edge bent down, on what is left of the side with the arch."""
    return folded([(-2.6, -1.6, .2), (-1.9, -1.6, .2), (-1.6, -1.6, 1.2), (-.6, -1.6, 1.7), (.5, -1.6, 1.2), (.9, -1.6, 0), (2.6, -1.6, .3), (2.2, -1.5, 2.2), (-2.4, -1.5, 2.3)], [(-2.4, -1.5, 2.3), (2.2, -1.5, 2.2), (1.5, 3.6, 3.4), (-.6, 4.4, 4), (-2.4, 2.9, 3.9)], [(-.6, 4.4, 4), (1.5, 3.6, 3.4), (1.3, 4, 2.2), (-.4, 4.9, 2.6)], seed=seed)
def pillar(seed):
    """Its rear wing: the whole arch, the post that held the roof, a piece of the deck, a lamp at the back."""
    return folded([(-3.5, -1.5, .4), (-2, -1.5, .2), (-1.7, -1.5, 1.2), (-.7, -1.5, 1.7), (.4, -1.5, 1.6), (1.2, -1.5, 1), (1.5, -1.5, 0), (3.4, -1.5, .5), (3.5, -1.4, 2.6), (.7, -1.3, 3.1), (-.2, -1, 5.3), (-2.9, -1, 5.4), (-3.4, -1.4, 2.9)], [(.7, -1.3, 3.1), (3.5, -1.4, 2.6), (3.2, 1.6, 2.8), (1.7, 2.7, 3), (.2, 2.3, 3.2)], ('lamp', [(3.4, -1.5, .5), (3.5, .9, .7), (3.2, 1.6, 2.8), (3.5, -1.4, 2.6)]), seed=seed)
def flap(seed): """A lid with its edge, and a long torn corner bent down."""; return folded([(-1.2, -2, 1.6), (3.4, -2.4, 1.3), (3.6, 2.2, 1.6), (-.6, 2.6, 2)], [(-1.2, -2, 1.6), (-.6, 2.6, 2), (-4.2, 3.4, .2)], [(3.6, 2.2, 1.6), (3.4, -2.4, 1.3), (3.8, -2.2, .3), (3.9, 1.8, .5)], seed=seed)
def top(seed): """A piece of the roof, with its gutter and the corner over the door."""; return folded([(-2.6, -3.2, 1.2), (2.4, -3.5, 1), (2.8, .8, 1.7), (.6, 2.4, 1.9), (-2.8, 1.6, 1.7)], [(-2.8, 1.6, 1.7), (.6, 2.4, 1.9), (-.4, 3.7, .4), (-2.2, 3.2, 0)], [(2.4, -3.5, 1), (-2.6, -3.2, 1.2), (-2.5, -3.6, .4), (2.2, -3.8, .3)], seed=seed)
def floor(seed):
    """A torn piece of the floor with a box on it that stands open."""
    c = folded([(-3.6, -3, .5), (3.4, -4.1, .2), (1.2, .6, .6), (-1, 4.1, .4)], seed=seed, thick=.4); a = V((-3.1, -2.5), (.3, -2.9), (.5, .4), (-2.7, .8)); lo, hi = np.c_[a, [.4] * 4], np.c_[a * .94 - (.1, 0), [3.6, 3.4, 3, 3.1]]; c.flat(hi, 'car')
    for i in (1, 2, 3): j = (i + 1) % 4; c.flat([lo[i], lo[j], hi[j], hi[i]], 'car')
    mouth(c, [lo[0], lo[1], hi[1], hi[0]]); return c


# ---------------------------------------------------------------- one line for each: what it is, and how large along x, y and z
UPRIGHT = (('x', 90),)                               # a wall is made lying on its back, face up
SIDE = (('x', 90), ('z', 90))
def bar(c, x0, x1, y, z, w, h, tile, slant=0.): q = lambda x, s: [(x + s, y - w, z - h), (x, y + w, z - h), (x, y + w, z + h), (x + s, y - w, z + h)]; c.tube([q(x0, slant), q(x1, -slant)], tile, (tile, tile), 20)
def crossed():
    """Three flat bars of steel, two beside each other and one that still holds both."""
    c = Chunk(3, .7); bar(c, -15, 14, -3.2, .0, .85, .2, 'rust', .9); c.turn(('z', 4)); bar(c, -13, 15, 2.6, .0, .8, .2, 'rust', -1.1); d = Chunk(4); bar(d, -6, 6, 0, .0, .95, .14, 'rust', .5); d.turn(('z', 82)); c.at += [q + V(1.5, 0, .3) for q in d.at]; c.uv += d.uv; c.round += d.round; return c
def span():
    """Eighty paces of a steel girder: two flanges, and between them a web with a row of openings. Cut at one end, torn off and bent at the other."""
    c = Chunk(5, .8); w, h, t = 3.1, 6, 1; s = V((-w, -h), (w, -h), (w, -h + t), (.5, -h + t), (.5, h - t), (w * .8, h - t), (w * .8, h), (-w * .8, h), (-w * .8, h - t), (-.5, h - t), (-.5, -h + t), (-w, -h + t)); torn = V(-1, -5, -5, -7, -2.5, 0, 0, -4, -4, -2.5, -7, -1)
    rings = [np.c_[np.full(12, x) + torn * (x == 40), s + (1.3, -1.6) * V(x == 40)] for x in (-40, -13, 14, 40)]; t = [(0, 1, 2), (0, 2, 3)]
    for k in range(12):
        web = k in (3, 9); j = (k + 1) % 12; wide = np.linalg.norm(s[j] - s[k])
        for a, b in ((0, 1), (1, 2), (2, 3)) if web else ((0, 2), (2, 3)): long = rings[b][k, 0] - rings[a][k, 0]; c.take(np.array([rings[a][k], rings[a][j], rings[b][j], rings[b][k]])[t], c.lie(V((0, wide), (0, 0), (long, 0), (long, wide)), 'girder' if web else 'flange', whole=web)[t], 20)
    for ring, f in ((rings[0], -1), (rings[-1], 1)): [c.flat(ring[i][::f], 'rust') for i in ([0, 1, 2, 11], [3, 4, 9, 10], [5, 6, 7, 8])]
    return c
def shard_of_road():
    """A flat splinter of a road, and three of its irons, bent, each of another length."""
    c = Chunk(4, spot=dict(road=(.9, 1))); g = c.g; c.prism(V((-3.4, -1.6), (-.6, -3.1), (2.7, -2), (3.3, .9), (.6, 2.1), (-1.2, 1.5), (-2.6, 2.9)), V(-.1, -.5, -.6, -.3, 0, -.1, .2) - .6, V(.5, .5, .1, .4, .9, .8, .7), 'road', 'wall', 'rubble', .84, .3)
    for path in ([(2.4, -.9, 0), (4, -1.2, .2), (5.6, -2.2, -.3)], [(2.2, .6, .2), (3.6, .9, .6), (4.4, .7, 1.5)], [(-2.6, .6, .1), (-4, .4, .1), (-5.4, 1.1, .7)]): c.rod(path, .2, 'flange')
    return c
def roof():
    """A sheet of a tin roof, buckled, shot through."""
    return plate(lambda s, t: (s * 10, t * 8.9, .5 * np.sin(s * 2.6 + .6) + .45 * t * s), 4, 6, .1, 'tin', 'tin', None, .03, 4, 60, rough=.55, whole=True)
def burst():
    """A steel drum that has burst: its side is split from top to bottom and bent apart into two halves, which hold together at the back. One sees into it. One half is torn off shorter, and the lid hangs on it, the floor on the other."""
    c = Chunk(7, .7, dict(drum=(.5, .5))); g = c.g; plan = V((1.7, -3), (1.6, -1.9), (3, -.9), (2.9, .9), (1.5, 1.8), (0, .1), (-1.3, 1.7), (-2.7, 1.2), (-3.1, -.4), (-1.9, -1.9), (-2.3, -2.8)); n = len(plan); torn = g.uniform(-1, 1, n); torn[5] = -2; rings = []
    for z, k, rag in ((0, .86, .15), (2.2, 1, .08), (4.3, 1.06, .35)): rings.append(np.c_[plan * k + (0, -.45 * (k - 1)) + g.uniform(-.1, .1, (n, 2)), (z + torn * rag) * (1 - .32 * np.maximum(np.arange(n) - 6, 0) / 4 * (z > 3))])
    c.net(rings, 'drum', None, 0, 45, whole=True, turn=True); up, down = rings[2], rings[0]; c.net([q * (.95, .95, 1) for q in (up, down)], 'rust', round_=45)
    for P in (np.array([up[7], up[8], up[8] + (-1, -.1, -1), up[8] + (-1.1, .9, -1.9), up[7] + (-1.2, .7, -1.6), up[7] + (-.6, .7, -.6)]), np.array([(-.3, -.9, .2), (-.5, .2, .1), down[4], down[3], down[2], down[1]])): d = unit(area(P - P[0])) * .1; c.flat(P, 'drum'); c.flat(P[::-1] - d, 'soot')
    return c.turn(('z', 185))
def shred(shape, rows, cols, tile='scrap', **k): """Thin metal with a torn border, which is bright in its picture too, so it has all of its field."""; return plate(shape, rows, cols, **{**dict(thick=.06, front=tile, back=tile, rim=None, jag=.1, round_=30, rough=.5, whole=True), **k})

CANNON = ((0, .72), (.09, 1.15), (.37, 1.15), (.4, .8), (1, .8))
ALL = {
    # Thrown by every house: lumps, slabs, piers, corners.
    'abpwrplant_d01': (lambda: chunk(5.4, 2.4, 2.4, 'b', 'brick', 'brick', 1, turns=SIDE), (2.5, 5.4, 2.4)),
    'abpwrplant_d02': (lambda: chunk(8, 5.6, 1.9, 'l', 'plaster', 'wall', 2, 1, turns=(('x', 90), ('z', 76)), spot=dict(plaster=(0, 0))), (4.1, 8.2, 5.7)),
    'abpwrplant_d03': (lambda: chunk(9, 11, 3, 'l', 'plaster', 'wall', 3, 1, True, turns=(('x', 90), ('z', 100))), (3.8, 9, 11.3)),
    'abpwrplant_d04': (lambda: chunk(6.6, 4.4, 1.7, 't', 'wall', 'wall', 4, 1, turns=SIDE), (2.1, 6.8, 4.5)),
    'abpwrplant_d05': (lambda: chunk(9, 6.4, 2., 'r', 'brick', 'plaster', 5, turns=SIDE), (2.4, 9.3, 6.5)),
    'abpwrplant_d06': (lambda: pier(5.2, 1.5, 1.3, 'plaster', 6, spot=dict(plaster=(.12, .1))), (1.7, 1.4, 5.2)),
    'abpwrplant_d07': (lambda: pier(5, 1.3, 1.3, 'wall', 7, 2, k=2 * K), (1.4, 1.4, 5.1)),
    'abpwrplant_d08': (lambda: chunk(4.2, 3.4, 3, 'bl', 'wall', 'core', 8, most=.05, wedge=.12, turns=UPRIGHT), (4.2, 3.6, 3.3)),
    'abpwrplant_d09': (lambda: pier(3.7, 1.4, 1.3, 'plaster', 9, spot=dict(plaster=(.3, 0, -1))), (1.5, 1.4, 3.7), (0, 0, .4)),
    'abpwrplant_d10': (lambda: pier(3.7, 1.8, 1.3, 'plaster', 10, 1).turn(('z', 180)), (2, 1.4, 3.7), (.2, 0, .4)),
    'abpwrplant_d11': (lambda: chunk(4.2, 3.6, 2.8, 't', 'plaster', 'core', 11, 1, most=.05, wedge=.12, turns=UPRIGHT), (4.2, 3.6, 3.7)),
    'abpwrplant_d12': (lambda: beam(5.1, 1.4, 1.2, 'rust', 10, 12), (1.5, 1.4, 5.1)),
    'abpwrplant_d13': (lambda: chunk(3, 5.2, 1.2, 'lr', 'brick', 'plaster', 13, turns=UPRIGHT), (3.1, 1.4, 5.3)),
    'abpwrplant_d14': (lambda: chunk(4.2, 3.6, 3.4, 'bl', 'plaster', 'wall', 14, most=.05, wedge=.12, turns=UPRIGHT), (4.2, 3.6, 3.7)),
    'abpwrplant_d15': (lambda: corner(6.6, 5.6, 1.5, 8, 15).turn(('z', 12)), (6.2, 4.4, 6.9)),
    'abpwrplant_d16': (lambda: chunk(9, 14, 2.6, 'r', 'plaster', 'wall', 16, 1, True, turns=(('x', 90), ('z', -14))), (9.5, 4.6, 14.4), (1.3, -.3, 0)),
    'abpwrplant_d17': (lambda: chunk(6.8, 4.6, 1.7, 'b', 'wall', 'wall', 17, turns=UPRIGHT), (6.8, 2.2, 4.6)),
    'abpwrplant_d18': (lambda: chunk(9, 6.2, 1.9, 'b', 'brick', 'plaster', 18, 1, turns=UPRIGHT), (9.4, 2.5, 6.3)),
    'abpwrplant_d19': (lambda: chunk(2.5, 1.5, .9, '', 'brick', 'core', 19, turns=UPRIGHT), (2.4, .7, 1.3), (0, -.3, .5)),
    'abpwrplant_d20': (lambda: chunk(8.6, 5.4, 2., 't', 'plaster', 'brick', 20, turns=(('x', 90), ('z', 76)), spot=dict(plaster=(1, 0, -1))), (4.1, 9, 5.7)),
    'abpwrplant_d21': (lambda: chunk(9, 8.6, 2.9, 'bl', 'wall', 'wall', 21, 3, long=.5, turns=(('x', 90), ('z', 94))), (3.4, 9, 8.7)),
    'abpwrplant_d22': (lambda: chunk(6.8, 4.6, 1.7, '', 'plaster', 'wall', 22, turns=SIDE, spot=dict(plaster=(0, .9))), (2.1, 6.8, 4.6)),
    'abpwrplant_d23': (lambda: chunk(9, 6.3, 1.2, 'lt', 'brick', 'wall', 23, turns=SIDE), (1.6, 9.1, 6.3), (-.5, 0, 0)),
    'abpwrplant_d24': (lambda: corner(8.4, 5.6, 1.6, 8, 24, .55).turn(('z', -8)), (9, 6, 8.2)),
    'abpwrplant_d25': (lambda: chunk(9, 8.6, 2.6, 't', 'plaster', 'wall', 25, 1, True, turns=(('x', 90), ('z', 8))), (9, 3.4, 8.7)),
    'abpwrplant_d26': (lambda: chunk(6.8, 4.6, 1.8, 'l', 'plaster', 'wall', 26, 1, turns=UPRIGHT), (6.8, 2.1, 4.6)),
    'abpwrplant_d27': (lambda: chunk(9, 6.3, 2., 'br', 'wall', 'plaster', 27, 2, long=.5, turns=UPRIGHT), (9.1, 2.4, 6.3)),
    'abpwrplant_d28': (lambda: fan(8.8, 6.4, 3, 62, 2.2, 31, 'brick', 'wall', bite=.07, slope=.06, spot=dict(brick=(.3, .5))).turn(('z', 180)), (3.1, 8.7, 3)),
    'abpwrplant_d29': (lambda: fan(6.6, 2.6, 3, 90, 2.4, 28, 'wall', 'brick', spot=dict(wall=(1, .6))).turn(('z', 50)), (7.6, 6.9, 2.9)),
    'abpwrplant_d30': (lambda: fan(5.4, 2.6, 3, 74, 2, 33, 'wall', 'brick', 4, spot=dict(wall=(1, 0))).turn(('z', 305)), (4.6, 5, 3)),
    # Thrown by tanks, guns, aircraft and bombs.
    'gxmammoth_d01': (lambda: gun(9.6, 1, CANNON, 7, seed=1), (9.6, 1.65, 1.8)),
    'gxmammoth_d02': (lambda: gun(9.7, .8, ((0, .9), (.5, .95), (1, 1)), 7, block=(-4.6, -1.2, 1.7, 1.15), seed=2), (9.7, 3.4, 2.4)),
    'gxmammoth_d03': (lambda: gun(5.5, .8, ((0, 1), (.5, 1), (.54, .62), (1, .5)), 7, seed=3), (5.5, 1.5, 1.5)),
    'gxmammoth_d04': (lambda: gun(8, .85, ((0, .9), (.5, 1), (1, .94)), 7, .14, seed=4).turn(('y', 5)), (8, 1.4, 2)),
    'gxmammoth_d05': (lambda: gun(6, .8, ((0, .8), (.6, .8), (1, .8)), 7, .1, (-3, .4, 1.7, 1), seed=5), (6, 3.4, 2)),
    'gxmammoth_d06': (lambda: flipped(armoured(('gilt', [(-1.6, -1.2, 2.8), (2.2, -1.4, 3), (3.2, 1.6, 2.6), (1.4, 4.6, 2), (-1, 2.2, 2.5)]), [(-3.4, -4.2, .3), (2.6, -4.6, 0), (2.2, -1.4, 3), (-1.6, -1.2, 2.8)], [(-3.5, 1.4, .6), (-3.4, -4.2, .3), (-1.6, -1.2, 2.8), (-1, 2.2, 2.5)], seed=6).turn(('z', 180))), (7.1, 9.3, 3)),
    'gxmammoth_d07': (lambda: flipped(armoured(('frame', [(-2.6, -1.2, 3.3), (.7, -1, 3.4), (1.1, 1.9, 3.5), (-1, 3.2, 3.6), (-2.9, 1.6, 3.5)]), [(-3.2, -3.5, .3), (1.9, -3.4, 0), (.7, -1, 3.4), (-2.6, -1.2, 3.3)], [(1.9, -3.4, 0), (3.3, 2.6, .5), (1.1, 1.9, 3.5), (.7, -1, 3.4)], seed=7).turn(('z', 90))), (6.5, 7.2, 3.6)),
    'gxmammoth_d08': (lambda: armoured(('frame', [(-3, -1.4, 3.7), (1.6, -1.5, 3.9), (2.9, .2, 3.8), (2.2, 2.2, 3.7), (-2.3, 2, 3.6)]), [(-4.3, -3.4, .4), (1.2, -3.6, 0), (1.6, -1.5, 3.9), (-3, -1.4, 3.7)], [(1.2, -3.6, 0), (4.2, -.4, .6), (2.9, .2, 3.8), (1.6, -1.5, 3.9)], [(4.2, -.4, .6), (3.9, 3.4, 1.5), (2.2, 2.2, 3.7), (2.9, .2, 3.8)], seed=8).turn(('z', 180)), (8.6, 7.2, 3.9)),
    'gxmammoth_d09': (lambda: flipped(armoured([(-3.6, -2.6, 1.6), (2.2, -3, 2.9), (2.8, 1.4, 3), (-3, 1.8, 2)], [(-4.9, -4.1, 0), (2.6, -4.5, .6), (2.2, -3, 2.9), (-3.6, -2.6, 1.6)], ('gilt', [(2.2, -3, 2.9), (5, -.6, 1.8), (4, 4.4, 1.9), (2.8, 1.4, 3)]), seed=9)), (10, 9, 3)),
    'gxmammoth_d10': (lambda: armoured(('gilt', [(-1, .2, 3), (1.2, 0, 2.9), (1.5, 1.7, 2.8), (-.6, 2.6, 2.9)]), [(-3.3, -2.6, 0), (2.4, -2.7, .2), (1.2, 0, 2.9), (-1, .2, 3)], [(2.4, -2.7, .2), (3.4, 2.2, .4), (1.5, 1.7, 2.8), (1.2, 0, 2.9)], seed=10, spot=dict(gilt=(.12, .5))).turn(('z', 90)), (6.7, 5.3, 3)),
    'gxmammoth_d11': (lambda: armoured(('gilt', [(-2.7, -1, 2.1), (2.6, -.9, 2.2), (2.9, .9, 2.1), (-2.4, 1, 2.2)]), [(-3.4, -1.2, .1), (3.3, -1.1, 0), (2.6, -.9, 2.2), (-2.7, -1, 2.1)], [(3.2, 1.2, .6), (-3.1, 1.15, .2), (-2.4, 1, 2.2), (2.9, .9, 2.1)], [(-3.1, 1.15, .2), (-3.4, -1.2, .1), (-2.7, -1, 2.1), (-2.4, 1, 2.2)], seed=11, thick=.3).turn(('z', 180)), (6.9, 2.3, 2.2)),
    'gxmammoth_d12': (lambda: hatch(), (3.5, 4.1, .6), (0, 0, .12)),
    # Cars, and towers that fall.
    'cvgeneric_x01': (lambda: corner_of_car(1), (5.8, 4, 3.6)),
    'cvgeneric_x02': (lambda: bonnet(2), (5.8, 6.2, 3.6), (0, .6, 0)),
    'cvgeneric_x03': (lambda: lid(3), (5.6, 6.8, 4.2), (.4, .6, 0)),
    'cvgeneric_x04': (lambda: rolled(seed=4), (3., 1.3, 3.), (0, 0, .2)),
    'cvgeneric_x05': (lambda: rolled(flat=.24, seed=5), (3.3, 1.3, 2.6)),
    'cvgeneric_x06': (lambda: rolled(r=1.15, wide=.9, cols=9, axle=.3, bare=True, seed=6), (2.9, 1.6, 2.8)),
    'cvgeneric_x07': (lambda: flipped(pillar(7)), (7, 4.2, 5.5)),
    'cvgeneric_x08': (lambda: rolled(flat=.1, seed=8), (3.1, 1.3, 2.9), (0, 0, .1)),
    'cvgeneric_x09': (lambda: panel(lambda s, t: (s * (3.7 - .8 * max(t, 0)) + .25 * t, -.9 * np.cos(t * 1.5 + .5) + .35 * s * s * (t < 0), t * 2.75), 4, 3, seed=9, front='door', back='door', whole=True, jag=.0), (7.4, 2.1, 5.5), (0, -.6, 0)),
    'cvgeneric_x10': (lambda: flap(10), (7.8, 7.3, 2.1), (-.8, 1, 0)),
    'cvgeneric_x11': (lambda: panel(lambda s, t: (s * 4.8 - .5 * t * (s > 0), -.3 * np.cos(2 * t) + .2 * np.sin(3 * s), t * 1.8), 3, 5, seed=11), (9.7, .8, 3.6)),
    'cvgeneric_x12': (lambda: top(12), (5.7, 7.3, 1.9), (.3, .3, -.8)),
    'cvgeneric_x13': (lambda: panel(lambda s, t: (1.2 * t * t - .5 + .55 * s, .9 * np.cos(s * 1.6) - .5 * t, t * 2.7), 5, 3, seed=13), (4, 2.1, 5.5), (-.7, -.6, 0)),
    'cvgeneric_x14': (lambda: floor(14), (7.3, 8.2, 3.6), (1.7, 1.9, .4)),
    # Scraps.
    'avscrap2': (lambda: shred(lambda s, t: (s * (2.4 - .8 * (t > 0)) + .5 * t, t * (2.4 - .6 * s), .5 * np.sin(2.6 * s + t)), 3, 4, seed=1), (4.8, 4.8, .78), (0, 0, .34)),
    'avscrap3': (lambda: shred(lambda s, t: (s * 3.7, t * .95 + .3 * np.sin(3 * s), .42 * np.sin(4.4 * s + .5 * t)), 2, 6, tile='shard', jag=.1, seed=2), (7.4, 1.9, 1), (-.3, .2, .4)),
    'avscrap4': (lambda: shred(lambda s, t: (s * 1.6, t * .9, .25 * np.cos(2 * s + t)), 2, 4, tile='shard', jag=.12, seed=3), (3.1, 1.8, .5)),
    'avscrap5': (lambda: shred(lambda s, t: (s * (3.2 - .9 * max(t, 0)) + .6 * t, 1.3 * np.sin(2.2 * s + 1.1 * t), t * (2.4 - .8 * max(-s, 0)) - .2 * s), 4, 5, seed=4), (6.5, 2.2, 4.9), (.5, 0, .1)),
    # Bridges, a tin roof, a drum.
    'cmtsingma_d01': (lambda: chunk(16, 16, 2.2, 'b', 'road', 'wall', 1, 2, most=.3, rough=.35, sides='rubble', wedge=.1), (16.5, 16, 3.2)),
    'cmtsingma_d02': (span, (80, 6.2, 11.9)),
    'cmtsingma_d03': (crossed, (30.5, 12.2, .8), (-.2, -1.1, .2)),
    'cmtsingma_d04': (lambda: shard_of_road(), (11.4, 6.6, 3.1), (0, -.2, -.4)),
    'cmtsingma_d05': (lambda: chunk(12, 10, 2.8, 'l', 'road', 'wall', 5, 1, most=.28, rough=.25, shrink=.8, sides='rubble', turns=(('y', 13), ('x', 6))), (11.4, 9.4, 5.6), (.1, -.3, .4)),
    'ubpwrplant_d2': (roof, (20, 17.8, .9), (0, 0, .42)),
    'pmbarrel01_d1': (burst, (6.3, 5.5, 4.7), (.1, .1, 2.4)),
}
def hatch():
    """The lid of a hatch, thick, with a raised plate on it and what is left of its hinge."""
    c = Chunk(12, .7); ring = lambda r, n: np.c_[np.cos(np.radians(np.arange(n) * 360 / n + 18)), np.sin(np.radians(np.arange(n) * 360 / n + 18))] * r; c.prism(ring(1.75, 10), -.2, .16, 'hull', 'hull', 'gilt', .96); c.prism(ring(1.05, 7) + (-.1, -.15), .1, .34, 'hull', None, 'gilt', 1.1); c.prism(V((-.5, 1.5), (.5, 1.5), (.5, 2.3), (-.5, 2.2)), -.15, .3, 'rust', 'rust', 'gilt'); return c
PARTS = {'avscrap2': 'AVSCRAP2', 'avscrap3': 'AVSCRAP3', 'avscrap4': 'AVSCRAP3', 'avscrap5': 'CHASSIS'}          # the others have one part, with the name of the model
HOLES = ('tin', 'door')


# ---------------------------------------------------------------- the files
def write(path, name, rows, tri, rough, holes):
    """One mesh, whose picture lies beside it. glTF has Y up: (x, y, z) -> (x, z, -y)."""
    lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]; out, views, acc = bytearray(), [], []
    def put_(a, dtype, number, kind, most=0, **k):
        if most: w = np.zeros((len(a), 4 // np.dtype(dtype).itemsize), dtype); w[:, :a.shape[1]] = np.rint(a * most); a = w; k['normalized'] = True; views.append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes, byteStride=4))
        else: a = np.ascontiguousarray(a, dtype); views.append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes))
        out.extend(a.tobytes()); out.extend(bytes(-len(out) % 4)); acc.append(dict(bufferView=len(views) - 1, componentType=number, count=len(a), type=kind, **k)); return len(acc) - 1
    P = lay(rows[:, :3]).astype('<f4'); mesh = dict(attributes=dict(POSITION=put_(P, '<f4', 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=put_(lay(rows[:, 3:6]), 'i1', 5120, 'VEC3', 127), TEXCOORD_0=put_(rows[:, 6:8], '<u2', 5123, 'VEC2', 65535)), indices=put_(tri.ravel(), '<u2', 5123, 'SCALAR'), material=0)
    paint = dict(name='debris', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=1), metallicFactor=0, roughnessFactor=rough)) | (dict(alphaMode='MASK', alphaCutoff=.5) if holes else {})
    text = json.dumps(dict(asset=dict(version='2.0', generator='tools/models/vehicles'), scene=0, scenes=[dict(nodes=[0], extras=dict(replaces=name, lies='red'))], nodes=[dict(name=PARTS.get(name, name.upper()), mesh=0)], meshes=[dict(primitives=[mesh])], materials=[paint], textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in (0, 1)], images=[dict(uri=f'{q}.webp', mimeType='image/webp') for q in ('debris', 'debris-bare')],
                           extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp'], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))]), separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))

def make(name):
    """Out: its corners, its triangles, how dull it is, and whether one sees through it somewhere."""
    how, size, *mid = ALL[name]; c = how().fit(size, *mid).check(); rows, tri = c.done(); uv = rows[:, 6:8] * SIZE; return rows, tri, c.rough, any(((uv >= (x, y)) & (uv <= (x + w, y + h))).all(1).any() for x, y, w, h in (TILES[t] for t in HOLES))

if __name__ == '__main__':
    from PIL import Image
    folder, only = sys.argv[1], sys.argv[2:]; os.makedirs(folder, exist_ok=True); a = np.rint(picture() * 255); a[..., 3] = np.maximum(a[..., 3], 1); Image.fromarray(a.astype(np.uint8)).save(f'{folder}/debris.webp', quality=88, method=6); print('debris.webp', os.path.getsize(f'{folder}/debris.webp'), 'bytes')          # WebP forgets the colour of what has no alpha at all
    Image.new('RGB', (16, 16), (0, 255, 0)).save(f'{folder}/debris-bare.webp', lossless=True)          # red: what comes to lie on them, green: how dull they are, blue: metal
    for name in only or ALL: rows, tri, rough, holes = make(name); path = f'{folder}/{name}.glb'; write(path, name, rows, tri, rough, holes); print(f'{name}: {len(tri)} triangles, {len(rows)} corners, {" x ".join(f"{q:.1f}" for q in np.ptp(rows[:, :3], axis=0))}, {os.path.getsize(path)} bytes')
